import type { ScreenshotDesign } from './screenshot-project';
import type { screenshotLayout } from './screenshot-composition';
type Context = OffscreenCanvasRenderingContext2D;
type Layout = ReturnType<typeof screenshotLayout>;

export function paintScreenshotBackground(ctx: Context, d: ScreenshotDesign) {
  if (d.background === 'transparent') return;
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
    d.frame === 'phone' ? 48 : d.frame === 'laptop' ? 18 : d.radius,
    l.frameWidth / 2,
    l.frameHeight / 2,
  );
}
export function paintFrameBase(ctx: Context, d: ScreenshotDesign, l: Layout) {
  const { frameWidth: w, frameHeight: h } = l;
  if (d.frame === 'phone' || d.frame === 'laptop') {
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
  if (d.frame === 'polaroid') {
    ctx.fillStyle = '#fffcf6';
    ctx.fillRect(0, 0, w, h);
  }
  if (d.frame === 'border' || d.frame === 'border-dark') {
    ctx.fillStyle = d.frame === 'border' ? '#ffffff' : '#171b22';
    ctx.fillRect(0, 0, w, h);
  }
}

export function paintFrameDetails(ctx: Context, d: ScreenshotDesign, l: Layout) {
  const { frameWidth: w, frameHeight: h, inset } = l;
  if (d.frame.startsWith('browser') || d.frame.startsWith('desktop')) {
    const dark = d.frame.endsWith('dark');
    ctx.fillStyle = dark ? '#202630' : '#f2f3f5';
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
      ctx.font = '12px sans-serif';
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
