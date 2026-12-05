import type { ScreenshotDesign } from './screenshot-project';
import type { screenshotLayout } from './screenshot-composition';
type Context = OffscreenCanvasRenderingContext2D;
type Layout = ReturnType<typeof screenshotLayout>;

type Source = CanvasImageSource & { width: number; height: number };

// Soft circular light, used by the aurora and streak backgrounds.
function glow(ctx: Context, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width * 4, ctx.canvas.height * 4);
}

export function paintScreenshotBackground(ctx: Context, d: ScreenshotDesign, source?: Source) {
  if (d.background === 'transparent') return;
  const { width: W, height: H } = d,
    big = Math.max(W, H);
  if (d.background === 'blurred' && source) {
    // Downscale twice and stretch back: a soft blur that also works where ctx.filter does not.
    const cover = Math.max(W / source.width, H / source.height);
    const tiny = new OffscreenCanvas(24, Math.max(1, Math.round((24 * H) / W)));
    const t = tiny.getContext('2d')!;
    t.imageSmoothingQuality = 'high';
    const dw = source.width * cover * (24 / W),
      dh = source.height * cover * (24 / W);
    t.drawImage(source, (tiny.width - dw) / 2, (tiny.height - dh) / 2, dw, dh);
    const mid = new OffscreenCanvas(96, Math.max(1, tiny.height * 4));
    const m = mid.getContext('2d')!;
    m.imageSmoothingQuality = 'high';
    m.drawImage(tiny, 0, 0, mid.width, mid.height);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mid, 2, 2, mid.width - 4, mid.height - 4, 0, 0, W, H);
    ctx.fillStyle = d.color + '40';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    paintTexture(ctx, d);
    return;
  }
  if (d.background === 'conic' && 'createConicGradient' in ctx) {
    const g = ctx.createConicGradient((d.gradientAngle * Math.PI) / 180, W / 2, H / 2);
    g.addColorStop(0, d.color);
    g.addColorStop(0.5, d.secondary);
    g.addColorStop(1, d.color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    paintTexture(ctx, d);
    return;
  }
  if (d.background === 'aurora') {
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    glow(ctx, W * 0.15, H * 0.2, big * 0.7, d.color + 'dd');
    glow(ctx, W * 0.9, H * 0.35, big * 0.65, d.secondary + 'dd');
    glow(ctx, W * 0.5, H * 1.05, big * 0.6, d.color + '99');
    glow(ctx, W * 0.6, H * 0.05, big * 0.35, '#ffffff33');
    ctx.restore();
    paintTexture(ctx, d);
    return;
  }
  if (d.background === 'streaks') {
    ctx.fillStyle = '#08090d';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(((d.gradientAngle - 90) * Math.PI) / 180);
    // Three bands with soft edges, brightest in the middle, like light through blinds.
    [
      [-0.55, 0.16, d.secondary, 'aa'],
      [-0.1, 0.3, d.color, 'ff'],
      [0.42, 0.14, d.secondary, '88'],
    ].forEach(([offset, size, c, a]) => {
      const y = (offset as number) * big,
        h = (size as number) * big;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, (c as string) + '00');
      g.addColorStop(0.5, (c as string) + (a as string));
      g.addColorStop(1, (c as string) + '00');
      ctx.fillStyle = g;
      ctx.fillRect(-big * 1.5, y, big * 3, h);
    });
    ctx.restore();
    paintTexture(ctx, d);
    return;
  }
  let fill: string | CanvasGradient = d.color;
  if (d.background === 'gradient') {
    const angle = ((d.gradientAngle - 90) * Math.PI) / 180,
      span = Math.abs(d.width * Math.cos(angle)) + Math.abs(d.height * Math.sin(angle));
    const dx = (Math.cos(angle) * span) / 2,
      dy = (Math.sin(angle) * span) / 2;
    fill = ctx.createLinearGradient(
      d.width / 2 - dx,
      d.height / 2 - dy,
      d.width / 2 + dx,
      d.height / 2 + dy,
    );
    fill.addColorStop(0, d.color);
    fill.addColorStop(1, d.secondary);
  } else if (d.background === 'radial') {
    fill = ctx.createRadialGradient(
      d.width * 0.3,
      d.height * 0.2,
      0,
      d.width * 0.5,
      d.height * 0.5,
      Math.max(d.width, d.height) * 0.8,
    );
    fill.addColorStop(0, d.color);
    fill.addColorStop(1, d.secondary);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, d.width, d.height);
  if (d.background === 'mesh') {
    const glow = ctx.createRadialGradient(
      d.width * 0.85,
      d.height * 0.15,
      0,
      d.width * 0.7,
      d.height * 0.3,
      Math.max(d.width, d.height),
    );
    glow.addColorStop(0, d.secondary);
    glow.addColorStop(1, d.secondary + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, d.width, d.height);
    const light = ctx.createRadialGradient(
      d.width * 0.1,
      d.height * 0.9,
      0,
      d.width * 0.2,
      d.height * 0.8,
      d.width * 0.75,
    );
    light.addColorStop(0, '#ffffff88');
    light.addColorStop(1, '#ffffff00');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, d.width, d.height);
  }
  paintTexture(ctx, d);
}

function paintTexture(ctx: Context, d: ScreenshotDesign) {
  if (d.texture === 'none' || !d.textureAmount) return;
  ctx.save();
  ctx.globalAlpha = d.textureAmount / 100;
  if (d.texture === 'grain') {
    const tile = new OffscreenCanvas(128, 128),
      g = tile.getContext('2d')!;
    const pixels = g.createImageData(128, 128);
    let seed = 12345;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = seed >>> 24;
      pixels.data[i] = v;
      pixels.data[i + 1] = v;
      pixels.data[i + 2] = v;
      pixels.data[i + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, d.width, d.height);
    }
  } else if (d.texture === 'lines') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    for (let x = -d.height; x < d.width; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, d.height);
      ctx.lineTo(x + d.height, 0);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (let x = 0; x < d.width; x += 32) {
      if (d.texture === 'grid') {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, d.height);
        ctx.stroke();
      } else
        for (let y = 0; y < d.height; y += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
    }
    if (d.texture === 'grid')
      for (let y = 0; y < d.height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(d.width, y);
        ctx.stroke();
      }
  }
  ctx.restore();
}

export function frameRadius(d: ScreenshotDesign, l: Layout) {
  return Math.min(
    d.frame === 'phone' ? 48 : d.frame === 'laptop' ? 18 : d.frame === 'tablet' ? 30 : d.radius,
    l.frameWidth / 2,
    l.frameHeight / 2,
  );
}
export function paintFrameBase(ctx: Context, d: ScreenshotDesign, l: Layout) {
  const { frameWidth: w, frameHeight: h } = l;
  if (d.frame === 'phone' || d.frame === 'laptop' || d.frame === 'tablet') {
    const metal = ctx.createLinearGradient(0, 0, w, h);
    metal.addColorStop(0, '#626d7a');
    metal.addColorStop(0.035, '#171c24');
    metal.addColorStop(0.55, '#090c12');
    metal.addColorStop(1, '#454d5a');
    ctx.fillStyle = metal;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff55';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, Math.max(1, frameRadius(d, l) - 2));
    ctx.stroke();
  }
  if (d.frame === 'glass' || d.frame === 'glass-dark') {
    const dark = d.frame === 'glass-dark';
    const glass = ctx.createLinearGradient(0, 0, w, h);
    glass.addColorStop(0, dark ? '#0b0e14cc' : '#ffffff99');
    glass.addColorStop(0.45, dark ? '#0b0e1466' : '#ffffff22');
    glass.addColorStop(1, dark ? '#0b0e14aa' : '#ffffff66');
    ctx.fillStyle = glass;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = dark ? '#ffffff33' : '#ffffffcc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, Math.max(0, frameRadius(d, l) - 1));
    ctx.stroke();
  }
  if (d.frame === 'polaroid' || d.frame === 'tape') {
    ctx.fillStyle = d.frame === 'tape' ? '#fbfaf7' : '#fffcf6';
    ctx.fillRect(0, 0, w, h);
  }
  if (d.frame === 'neon') {
    const ring = ctx.createLinearGradient(0, 0, w, h);
    ring.addColorStop(0, d.color);
    ring.addColorStop(1, d.secondary);
    ctx.fillStyle = ring;
    ctx.fillRect(0, 0, w, h);
  }
  if (d.frame === 'stack') {
    // Two cards peeking out above the screenshot.
    const r = Math.min(d.radius, 16);
    ctx.fillStyle = '#ffffff40';
    ctx.beginPath();
    ctx.roundRect(w * 0.1, 0, w * 0.8, h - 20, r);
    ctx.fill();
    ctx.fillStyle = '#ffffff73';
    ctx.beginPath();
    ctx.roundRect(w * 0.05, 13, w * 0.9, h - 30, r);
    ctx.fill();
  }
  if (d.frame === 'border' || d.frame === 'border-dark') {
    ctx.fillStyle = d.frame === 'border' ? '#ffffff' : '#171b22';
    ctx.fillRect(0, 0, w, h);
  }
}

export function paintFrameDetails(ctx: Context, d: ScreenshotDesign, l: Layout) {
  const { frameWidth: w, frameHeight: h, inset } = l;
  if (d.frame.startsWith('browser') || d.frame.startsWith('desktop') || d.frame === 'terminal') {
    const dark = d.frame.endsWith('dark') || d.frame === 'terminal';
    ctx.fillStyle = d.frame === 'terminal' ? '#16181d' : dark ? '#202630' : '#f2f3f5';
    ctx.fillRect(0, 0, w, inset.top);
    ctx.fillStyle = dark ? '#ffffff12' : '#00000012';
    ctx.fillRect(0, inset.top - 1, w, 1);
    ['#ee9394', '#e4c688', '#90bca5'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(18 + i * 16, inset.top / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    if (d.frameTitle && w > 120) {
      if (d.frame.startsWith('browser')) {
        ctx.fillStyle = dark ? '#353d49' : '#e2e5ea';
        ctx.beginPath();
        ctx.roundRect(80, 8, Math.max(1, w - 94), inset.top - 16, 5);
        ctx.fill();
      }
      ctx.fillStyle = dark ? '#d9e0ea' : '#596473';
      ctx.font = d.frame === 'terminal' ? '12px monospace' : '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.frameTitle, w / 2 + 25, inset.top / 2, Math.max(1, w - 110));
    }
  }
  if (d.frame === 'outline') {
    ctx.strokeStyle = '#ffffff8c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(1.5, 1.5, w - 3, h - 3, Math.max(0, frameRadius(d, l) - 1.5));
    ctx.stroke();
    ctx.strokeStyle = '#0000001f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(3.5, 3.5, w - 7, h - 7, Math.max(0, frameRadius(d, l) - 3.5));
    ctx.stroke();
  }
  if (d.frame === 'polaroid' && d.frameTitle) {
    ctx.fillStyle = '#404956';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.frameTitle, w / 2, h - inset.bottom / 2, Math.max(1, w - 32));
  }
  if (d.frame === 'tape') {
    // Two strips of masking tape over the top corners.
    for (const [x, turn] of [
      [Math.min(56, w * 0.18), -0.6],
      [w - Math.min(56, w * 0.18), 0.6],
    ] as const) {
      ctx.save();
      ctx.translate(x, 8);
      ctx.rotate(turn);
      ctx.fillStyle = '#f3e6b8cc';
      ctx.fillRect(-34, -10, 68, 20);
      ctx.restore();
    }
  }
  if (d.frame === 'tablet') {
    ctx.fillStyle = '#647386';
    ctx.beginPath();
    ctx.arc(w / 2, 11, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (d.frame === 'phone') {
    const notch = Math.min(68, w * 0.42),
      home = Math.min(64, w * 0.4);
    ctx.fillStyle = '#05070b';
    ctx.beginPath();
    ctx.roundRect(w / 2 - notch / 2, 15, notch, 11, 6);
    ctx.fill();
    ctx.fillStyle = '#647386';
    ctx.beginPath();
    ctx.arc(w / 2 + notch * 0.34, 20.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9dee988';
    ctx.beginPath();
    ctx.roundRect(w / 2 - home / 2, h - 13, home, 4, 2);
    ctx.fill();
  }
  if (d.frame === 'laptop') {
    ctx.fillStyle = '#74879c';
    ctx.beginPath();
    ctx.arc(w / 2, 14, 2, 0, Math.PI * 2);
    ctx.fill();
    const metal = ctx.createLinearGradient(0, h - 22, 0, h);
    metal.addColorStop(0, '#d9dee5');
    metal.addColorStop(0.25, '#9aa5b2');
    metal.addColorStop(1, '#4c5563');
    ctx.fillStyle = metal;
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = '#6d7785';
    ctx.beginPath();
    ctx.roundRect(w * 0.42, h - 22, w * 0.16, 5, [0, 0, 4, 4]);
    ctx.fill();
  }
}
