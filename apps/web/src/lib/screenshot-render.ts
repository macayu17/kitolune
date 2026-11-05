import { assertImageFile, assertImageGrid } from './image-guard';
import { parseScreenshotDesign, screenshotMime, type ScreenshotDesign } from './screenshot-project';
import type { ImageFile, ImageResult } from './image-render';

export type ScreenshotRequest = {
  kind: 'screenshot';
  files: ImageFile[];
  options: ScreenshotDesign;
  format: 'image/png' | 'image/jpeg' | 'image/webp';
  scale: number;
  preview: boolean;
};

export async function renderScreenshot(value: unknown): Promise<ImageResult> {
  if (typeof OffscreenCanvas === 'undefined')
    throw new Error(
      'Screenshot Studio needs worker canvas support. Try current Chrome, Edge or Firefox.',
    );
  const request = value as ScreenshotRequest | null;
  if (
    !request ||
    request.kind !== 'screenshot' ||
    !Array.isArray(request.files) ||
    request.files.length !== 1 ||
    !['image/png', 'image/jpeg', 'image/webp'].includes(request.format) ||
    ![1, 2].includes(request.scale) ||
    typeof request.preview !== 'boolean'
  )
    throw new Error('Invalid studio export request.');
  const d = parseScreenshotDesign(request.options);
  const file = request.files[0];
  if (!file || !(file.buffer instanceof ArrayBuffer)) throw new Error('Choose an image.');
  assertImageFile(file.buffer.byteLength);
  const mime = screenshotMime(new Uint8Array(file.buffer));
  const scale = request.preview ? Math.min(1, 1200 / Math.max(d.width, d.height)) : request.scale;
  const width = Math.round(d.width * scale),
    height = Math.round(d.height * scale);
  assertImageGrid(width, height);
  if (width * height > 16_000_000)
    throw new Error('The export exceeds 16 million pixels. Choose 1× or a smaller canvas.');
  const bitmap = await createImageBitmap(new Blob([file.buffer], { type: mime })).catch(() => {
    throw new Error('This image could not be decoded.');
  });
  try {
    assertImageGrid(bitmap.width, bitmap.height);
    const canvas = new OffscreenCanvas(width, height),
      ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser could not draw the screenshot.');
    ctx.scale(scale, scale);
    if (d.background === 'transparent' && request.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, d.width, d.height);
    } else if (d.background !== 'transparent') {
      let fill: string | CanvasGradient = d.color;
      if (d.background === 'gradient') {
        fill = ctx.createLinearGradient(0, 0, d.width, d.height);
        fill.addColorStop(0, d.color);
        fill.addColorStop(1, d.secondary);
      }
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, d.width, d.height);
    }
    const crop = d.crop;
    const sx = (bitmap.width * crop.left) / 100,
      sy = (bitmap.height * crop.top) / 100;
    const sw = (bitmap.width * (100 - crop.left - crop.right)) / 100,
      sh = (bitmap.height * (100 - crop.top - crop.bottom)) / 100;
    const quarter = d.turn === 90 || d.turn === 270;
    const iw = quarter ? sh : sw,
      ih = quarter ? sw : sh;
    const bar = d.frame === 'browser' ? 40 : 0;
    const fit = Math.min((d.width - 2 * d.padding) / iw, (d.height - 2 * d.padding - bar) / ih);
    const w = iw * fit,
      h = ih * fit,
      x = (d.width - w) / 2,
      y = (d.height - h - bar) / 2;
    const radius = Math.min(d.radius, w / 2, (h + bar) / 2);
    const layer = new OffscreenCanvas(
      Math.max(1, Math.ceil(w * scale)),
      Math.max(1, Math.ceil((h + bar) * scale)),
    );
    const content = layer.getContext('2d');
    if (!content) throw new Error('This browser could not draw the screenshot frame.');
    content.scale(scale, scale);
    content.beginPath();
    content.roundRect(0, 0, w, h + bar, radius);
    content.clip();
    if (bar) {
      content.fillStyle = '#f2f3f5';
      content.fillRect(0, 0, w, bar);
      ['#e58e97', '#d8bd7b', '#89b4a0'].forEach((c, i) => {
        content.fillStyle = c;
        content.beginPath();
        content.arc(18 + i * 16, 20, 4, 0, Math.PI * 2);
        content.fill();
      });
    }
    content.translate(w / 2, bar + h / 2);
    content.rotate((d.turn * Math.PI) / 180);
    content.drawImage(bitmap, sx, sy, sw, sh, (-sw * fit) / 2, (-sh * fit) / 2, sw * fit, sh * fit);
    ctx.save();
    ctx.shadowColor = d.shadow ? '#00000044' : 'transparent';
    ctx.shadowBlur = d.shadow * scale;
    ctx.shadowOffsetY = (d.shadow * scale) / 3;
    ctx.drawImage(layer, 0, 0, layer.width, layer.height, x, y, w, h + bar);
    ctx.restore();
    for (const a of d.annotations) {
      const ax = (d.width * a.x) / 100,
        ay = (d.height * a.y) / 100,
        aw = (d.width * a.width) / 100,
        ah = (d.height * a.height) / 100;
      ctx.save();
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = Math.max(2, a.size / 8);
      ctx.lineCap = 'round';
      if (a.kind === 'rectangle') {
        ctx.strokeRect(ax, ay, aw, ah);
      }
      if (a.kind === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + aw, ay + ah);
        ctx.stroke();
        const angle = Math.atan2(ah, aw),
          head = a.size;
        ctx.beginPath();
        ctx.moveTo(ax + aw, ay + ah);
        ctx.lineTo(
          ax + aw - head * Math.cos(angle - 0.45),
          ay + ah - head * Math.sin(angle - 0.45),
        );
        ctx.moveTo(ax + aw, ay + ah);
        ctx.lineTo(
          ax + aw - head * Math.cos(angle + 0.45),
          ay + ah - head * Math.sin(angle + 0.45),
        );
        ctx.stroke();
      }
      ctx.font = `600 ${a.size}px sans-serif`;
      ctx.textBaseline = 'top';
      if (a.kind === 'text') ctx.fillText(a.text, ax, ay, Math.max(1, d.width - ax));
      if (a.kind === 'step') {
        ctx.beginPath();
        ctx.arc(ax, ay, a.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `600 ${a.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(a.text.slice(0, 3), ax, ay, a.size * 1.6);
      }
      ctx.restore();
    }
    const format = request.preview ? 'image/png' : request.format;
    const blob = await canvas.convertToBlob({ type: format, quality: 0.92 });
    if (blob.type !== format)
      throw new Error('This browser cannot export that format. Choose PNG.');
    const extension = format === 'image/jpeg' ? 'jpg' : format.split('/')[1];
    return {
      note: `${width} × ${height} pixels. Original image unchanged.`,
      shots: [
        {
          name: `kitolune-screenshot.${extension}`,
          type: format,
          buffer: await blob.arrayBuffer(),
        },
      ],
    };
  } finally {
    bitmap.close();
  }
}
