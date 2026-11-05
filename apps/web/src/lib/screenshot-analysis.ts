export type ScreenshotAnalysis = {
  width: number;
  height: number;
  palette: string[];
  luminance: number;
  transparency: number;
};

export function analyzeScreenshotPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  sourceWidth: number,
  sourceHeight: number,
): ScreenshotAnalysis {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 16384 ||
    pixels.length !== width * height * 4
  )
    throw new Error('Invalid screenshot analysis sample.');
  const bins = new Map<number, { weight: number; r: number; g: number; b: number }>();
  let luminance = 0,
    weight = 0,
    transparent = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]!,
      g = pixels[i + 1]!,
      b = pixels[i + 2]!,
      alpha = pixels[i + 3]! / 255;
    if (alpha < 0.98) transparent++;
    if (alpha < 0.5) continue;
    luminance += (0.2126 * r + 0.7152 * g + 0.0722 * b) * alpha;
    weight += alpha;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
    bin.weight += alpha;
    bin.r += r * alpha;
    bin.g += g * alpha;
    bin.b += b * alpha;
    bins.set(key, bin);
  }
  const palette = [...bins.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4)
    .map(
      (bin) =>
        `#${[bin.r, bin.g, bin.b]
          .map((c) =>
            Math.round(c / bin.weight)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')}`,
    );
  return parseScreenshotAnalysis({
    width: sourceWidth,
    height: sourceHeight,
    palette,
    luminance: Math.round(weight ? (luminance / weight / 255) * 100 : 0),
    transparency: Math.round((transparent / (width * height)) * 100),
  });
}

export function parseScreenshotAnalysis(value: unknown): ScreenshotAnalysis {
  const a = value as ScreenshotAnalysis | null;
  if (
    !a ||
    !Number.isInteger(a.width) ||
    !Number.isInteger(a.height) ||
    a.width < 1 ||
    a.height < 1 ||
    a.width > 8192 ||
    a.height > 8192 ||
    a.width * a.height > 16_000_000 ||
    !Array.isArray(a.palette) ||
    a.palette.length > 4 ||
    a.palette.some((c) => typeof c !== 'string' || !/^#[\da-f]{6}$/i.test(c)) ||
    !Number.isFinite(a.luminance) ||
    a.luminance < 0 ||
    a.luminance > 100 ||
    !Number.isFinite(a.transparency) ||
    a.transparency < 0 ||
    a.transparency > 100
  )
    throw new Error('Invalid screenshot analysis result.');
  return {
    width: a.width,
    height: a.height,
    palette: [...a.palette],
    luminance: a.luminance,
    transparency: a.transparency,
  };
}
