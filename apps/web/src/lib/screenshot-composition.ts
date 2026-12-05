import type { ScreenshotAnalysis } from './screenshot-analysis';
import type { ScreenshotDesign } from './screenshot-project';

export function frameInsets(frame: ScreenshotDesign['frame']) {
  if (frame === 'phone') return { side: 16, top: 48, bottom: 24 };
  if (frame === 'laptop') return { side: 12, top: 28, bottom: 32 };
  if (frame === 'glass' || frame === 'glass-dark') return { side: 14, top: 14, bottom: 14 };
  if (frame === 'border' || frame === 'border-dark') return { side: 12, top: 12, bottom: 12 };
  if (frame === 'polaroid') return { side: 18, top: 18, bottom: 58 };
  if (frame === 'tablet') return { side: 22, top: 22, bottom: 22 };
  if (frame === 'terminal') return { side: 0, top: 34, bottom: 0 };
  if (frame === 'stack') return { side: 0, top: 26, bottom: 0 };
  if (frame === 'neon') return { side: 6, top: 6, bottom: 6 };
  if (frame === 'tape') return { side: 16, top: 16, bottom: 16 };
  if (frame.startsWith('desktop')) return { side: 0, top: 34, bottom: 0 };
  return { side: 0, top: frame.startsWith('browser') ? 40 : 0, bottom: 0 };
}

// Height reserved for the headline text; none when the headline is empty.
export function headlineBand(d: ScreenshotDesign) {
  return d.headline.trim() ? Math.round(d.height * 0.2) : 0;
}

export function screenshotLayout(d: ScreenshotDesign, width: number, height: number) {
  const sw = (width * (100 - d.crop.left - d.crop.right)) / 100,
    sh = (height * (100 - d.crop.top - d.crop.bottom)) / 100;
  const quarter = d.turn === 90 || d.turn === 270,
    iw = quarter ? sh : sw,
    ih = quarter ? sw : sh;
  const band = headlineBand(d),
    inset = frameInsets(d.frame),
    availableWidth = d.width - 2 * d.padding,
    availableHeight = Math.max(1, d.height - 2 * d.padding - band);
  const ratio =
    d.frame === 'phone'
      ? 9 / 19.5
      : d.frame === 'laptop'
        ? 16 / 10
        : d.frame === 'tablet'
          ? 4 / 3
          : iw / ih;
  const screenHeight = Math.max(
    1,
    Math.min(availableHeight - inset.top - inset.bottom, (availableWidth - 2 * inset.side) / ratio),
  );
  const screenWidth = screenHeight * ratio,
    frameWidth = screenWidth + 2 * inset.side,
    frameHeight = screenHeight + inset.top + inset.bottom;
  const project = projector(d, frameWidth, frameHeight);
  const corners = [
    project(-frameWidth / 2, -frameHeight / 2),
    project(frameWidth / 2, -frameHeight / 2),
    project(frameWidth / 2, frameHeight / 2),
    project(-frameWidth / 2, frameHeight / 2),
  ];
  const xs = corners.map((p) => p[0]),
    ys = corners.map((p) => p[1]);
  const rotatedWidth = Math.max(...xs) - Math.min(...xs),
    rotatedHeight = Math.max(...ys) - Math.min(...ys);
  // Perspective makes the projected box off-center; shift it so the frame stays centered.
  const shiftX = -(Math.max(...xs) + Math.min(...xs)) / 2,
    shiftY = -(Math.max(...ys) + Math.min(...ys)) / 2;
  const factor =
    Math.min(1, availableWidth / rotatedWidth, availableHeight / rotatedHeight) * d.imageScale;
  const centerX = d.width / 2 + (d.width * d.offsetX) / 100,
    centerY =
      d.height / 2 +
      (d.height * d.offsetY) / 100 +
      (d.headlinePosition === 'top' ? band / 2 : -band / 2);
  const sourceScale = Math.min(screenWidth / iw, screenHeight / ih);
  return {
    screenWidth,
    screenHeight,
    frameWidth,
    frameHeight,
    sourceScale,
    factor,
    centerX,
    centerY,
    inset,
    project,
    shiftX,
    shiftY,
    bounds: {
      left: centerX - (rotatedWidth * factor) / 2,
      right: centerX + (rotatedWidth * factor) / 2,
      top: centerY - (rotatedHeight * factor) / 2,
      bottom: centerY + (rotatedHeight * factor) / 2,
    },
  };
}

// Maps a point on the frame (relative to its center) through tilt, 3D rotation and perspective.
export function projector(d: ScreenshotDesign, frameWidth: number, frameHeight: number) {
  const z = (d.tilt * Math.PI) / 180,
    x = (d.rotateX * Math.PI) / 180,
    y = (d.rotateY * Math.PI) / 180;
  const depth = 2.2 * Math.max(frameWidth, frameHeight);
  return (px: number, py: number): [number, number] => {
    const ax = px * Math.cos(z) - py * Math.sin(z),
      ay = px * Math.sin(z) + py * Math.cos(z);
    const by = ay * Math.cos(x),
      bz = ay * Math.sin(x);
    const cx = ax * Math.cos(y) + bz * Math.sin(y),
      cz = -ax * Math.sin(y) + bz * Math.cos(y);
    // Same axes as CSS 3D transforms (z toward the viewer), so thumbnails match exports.
    const k = depth / (depth - cz);
    return [cx * k, by * k];
  };
}

export function compositionAssessment(a: ScreenshotAnalysis, d: ScreenshotDesign, scale: number) {
  const l = screenshotLayout(d, a.width, a.height),
    b = l.bounds;
  return {
    enlargement: Math.round(l.sourceScale * l.factor * scale * 100) / 100,
    clipped: b.left < -0.5 || b.top < -0.5 || b.right > d.width + 0.5 || b.bottom > d.height + 0.5,
    exportTooLarge: d.width * d.height * scale * scale > 16_000_000,
  };
}

function mix(hex: string, target: number, amount: number) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (
    '#' +
    rgb
      .map((c) =>
        Math.round(c * (1 - amount) + target * amount)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
export function matchScreenshotPalette(
  a: ScreenshotAnalysis,
  d: ScreenshotDesign,
): ScreenshotDesign {
  const accent =
    a.palette.find(
      (c) =>
        Math.max(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) -
          Math.min(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))) >
        30,
    ) ??
    a.palette[0] ??
    '#687db5';
  return {
    ...d,
    background: 'mesh',
    color: mix(accent, a.luminance < 45 ? 230 : 245, 0.85),
    secondary: mix(accent, a.luminance < 45 ? 180 : 205, 0.65),
    texture: 'grain',
    textureAmount: 8,
  };
}

export function fitScreenshotCanvas(a: ScreenshotAnalysis, d: ScreenshotDesign): ScreenshotDesign {
  const inset = frameInsets(d.frame);
  const screenWidth = d.frame === 'laptop' ? Math.max(a.width, a.height * 1.6) : a.width;
  const screenHeight =
    d.frame === 'phone'
      ? Math.max(a.height, (a.width * 19.5) / 9)
      : d.frame === 'laptop'
        ? screenWidth / 1.6
        : a.height;
  const factor = Math.min(1, 1440 / Math.max(screenWidth, screenHeight));
  const padding = Math.min(
    d.padding,
    120,
    2 * Math.min(screenWidth * factor, screenHeight * factor),
  );
  return {
    ...d,
    width: Math.max(128, Math.round(screenWidth * factor + 2 * padding + 2 * inset.side)),
    height: Math.max(
      128,
      Math.round(screenHeight * factor + 2 * padding + inset.top + inset.bottom),
    ),
    padding,
    offsetX: 0,
    offsetY: 0,
    imageScale: 1,
    tilt: 0,
    rotateX: 0,
    rotateY: 0,
    crop: { left: 0, top: 0, right: 0, bottom: 0 },
    turn: 0,
  };
}
