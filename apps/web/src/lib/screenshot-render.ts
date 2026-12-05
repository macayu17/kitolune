import { assertImageFile, assertImageGrid } from './image-guard';
import { parseScreenshotDesign, screenshotMime, type ScreenshotDesign } from './screenshot-project';
import type { ImageFile, ImageResult } from './image-render';
import { analyzeScreenshotPixels } from './screenshot-analysis';
import { headlineBand, screenshotLayout } from './screenshot-composition';
import {
  paintScreenshotBackground,
  paintFrameBase,
  paintFrameDetails,
  frameRadius,
} from './screenshot-paint';

export type ScreenshotRequest = {
  kind: 'screenshot';
  files: ImageFile[];
  options: ScreenshotDesign;
  format: 'image/png' | 'image/jpeg' | 'image/webp';
  scale: number;
  preview: boolean;
  analyze?: boolean;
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
    ![1, 2, 3, 4].includes(request.scale) ||
    typeof request.preview !== 'boolean' ||
    (request.analyze !== undefined && typeof request.analyze !== 'boolean')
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
    let analysis: ImageResult['analysis'];
    let thumbnail: ImageResult['thumbnail'];
    if (request.analyze) {
      const factor = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height));
      const sample = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * factor)),
        Math.max(1, Math.round(bitmap.height * factor)),
      );
      const sampleContext = sample.getContext('2d');
      if (!sampleContext) throw new Error('Screenshot analysis is unavailable.');
      sampleContext.drawImage(bitmap, 0, 0, sample.width, sample.height);
      analysis = analyzeScreenshotPixels(
        sampleContext.getImageData(0, 0, sample.width, sample.height).data,
        sample.width,
        sample.height,
        bitmap.width,
        bitmap.height,
      );
      const blob = await sample.convertToBlob({ type: 'image/png' });
      thumbnail = {
        name: 'source-thumbnail.png',
        type: 'image/png',
        buffer: await blob.arrayBuffer(),
      };
    }
    const canvas = new OffscreenCanvas(width, height),
      ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser could not draw the screenshot.');
    ctx.scale(scale, scale);
    if (d.background === 'transparent' && request.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, d.width, d.height);
    } else paintScreenshotBackground(ctx, d, bitmap);
    const crop = d.crop;
    const sx = (bitmap.width * crop.left) / 100,
      sy = (bitmap.height * crop.top) / 100;
    const sw = (bitmap.width * (100 - crop.left - crop.right)) / 100,
      sh = (bitmap.height * (100 - crop.top - crop.bottom)) / 100;
    const layout = screenshotLayout(d, bitmap.width, bitmap.height);
    const {
      frameWidth: w,
      frameHeight: h,
      screenWidth,
      screenHeight,
      sourceScale: fit,
      inset,
    } = layout;
    const layer = new OffscreenCanvas(
      Math.max(1, Math.ceil(w * scale)),
      Math.max(1, Math.ceil(h * scale)),
    );
    const content = layer.getContext('2d');
    if (!content) throw new Error('This browser could not draw the screenshot frame.');
    content.scale(scale, scale);
    content.beginPath();
    content.roundRect(0, 0, w, h, frameRadius(d, layout));
    content.clip();
    paintFrameBase(content, d, layout);
    content.save();
    content.beginPath();
    content.roundRect(
      inset.side,
      inset.top,
      screenWidth,
      screenHeight,
      d.frame === 'phone'
        ? 22
        : d.frame === 'tablet'
          ? 10
          : ['glass', 'glass-dark', 'border', 'border-dark', 'neon', 'stack'].includes(d.frame)
            ? Math.max(0, frameRadius(d, layout) - inset.side)
            : 0,
    );
    content.clip();
    content.translate(inset.side + screenWidth / 2, inset.top + screenHeight / 2);
    content.rotate((d.turn * Math.PI) / 180);
    content.filter = `brightness(${d.brightness}%) contrast(${d.contrast}%) saturate(${d.saturation}%) grayscale(${d.grayscale}%)`;
    content.drawImage(bitmap, sx, sy, sw, sh, (-sw * fit) / 2, (-sh * fit) / 2, sw * fit, sh * fit);
    content.restore();
    paintFrameDetails(content, d, layout);
    const shadowColor = d.shadow
      ? d.shadowColor +
        Math.round((d.shadowOpacity / 100) * 255)
          .toString(16)
          .padStart(2, '0')
      : 'transparent';
    ctx.save();
    if (d.rotateX || d.rotateY) {
      // Perspective cannot be drawn with a 2D transform, so warp the frame onto a mesh first.
      const warped = new OffscreenCanvas(width, height);
      const target = warped.getContext('2d');
      if (!target) throw new Error('This browser could not draw the 3D view.');
      warpLayer(target, layer, (u, v) => {
        const [px, py] = layout.project(u * w - w / 2, v * h - h / 2);
        return [
          (layout.centerX + (px + layout.shiftX) * layout.factor) * scale,
          (layout.centerY + (py + layout.shiftY) * layout.factor) * scale,
        ];
      });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = d.shadow * scale;
      ctx.shadowOffsetY = d.shadowOffset * scale;
      ctx.drawImage(warped, 0, 0);
    } else {
      ctx.translate(layout.centerX, layout.centerY);
      ctx.rotate((d.tilt * Math.PI) / 180);
      ctx.scale(layout.factor, layout.factor);
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = d.shadow * scale;
      ctx.shadowOffsetY = d.shadowOffset * scale;
      ctx.drawImage(layer, 0, 0, layer.width, layer.height, -w / 2, -h / 2, w, h);
      if (d.reflection) {
        // A mirrored copy that fades out below the frame, as if standing on glass.
        const mirror = new OffscreenCanvas(layer.width, layer.height);
        const m = mirror.getContext('2d');
        if (m) {
          m.translate(0, layer.height);
          m.scale(1, -1);
          m.drawImage(layer, 0, 0);
          m.setTransform(1, 0, 0, 1, 0, 0);
          m.globalCompositeOperation = 'destination-in';
          const fade = m.createLinearGradient(0, 0, 0, layer.height * 0.45);
          fade.addColorStop(0, '#0000004d');
          fade.addColorStop(1, '#00000000');
          m.fillStyle = fade;
          m.fillRect(0, 0, mirror.width, mirror.height);
          ctx.shadowColor = 'transparent';
          ctx.drawImage(mirror, 0, 0, mirror.width, mirror.height, -w / 2, h / 2 + 6, w, h);
        }
      }
    }
    ctx.restore();
    paintHeadline(ctx, d);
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
      ctx.lineJoin = 'round';
      if (a.kind === 'rectangle') {
        ctx.beginPath();
        ctx.roundRect(ax, ay, aw, ah, Math.min(10, Math.abs(aw) / 2, Math.abs(ah) / 2));
        ctx.stroke();
      }
      if (a.kind === 'line') {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + aw, ay + ah);
        ctx.stroke();
      }
      if (a.kind === 'pen' && a.points) {
        ctx.beginPath();
        for (let i = 0; i < a.points.length; i += 2) {
          const px = (d.width * a.points[i]!) / 100,
            py = (d.height * a.points[i + 1]!) / 100;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      if (a.kind === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(ax + aw / 2, ay + ah / 2, aw / 2, ah / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (a.kind === 'highlight') {
        ctx.globalAlpha = 0.38;
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillRect(ax, ay, aw, ah);
      }
      if (a.kind === 'blur' || a.kind === 'pixelate')
        obscure(
          canvas,
          ctx,
          ax * scale,
          ay * scale,
          aw * scale,
          ah * scale,
          a.size * scale,
          a.kind,
        );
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
      ...(analysis ? { analysis } : {}),
      ...(thumbnail ? { thumbnail } : {}),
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

function paintHeadline(ctx: OffscreenCanvasRenderingContext2D, d: ScreenshotDesign) {
  const band = headlineBand(d);
  ctx.save();
  ctx.fillStyle = d.headlineColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (band) {
    const size = Math.max(16, Math.min(band * 0.3, d.width / 14));
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    // Greedy wrap into at most two lines.
    const lines: string[] = [];
    let line = '';
    for (const word of d.headline.trim().split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > d.width * 0.86) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    const shown = lines.slice(0, 2);
    if (lines.length > 2) shown[1] += '…';
    const center =
      d.headlinePosition === 'top'
        ? d.padding * 0.6 + band / 2
        : d.height - d.padding * 0.6 - band / 2;
    shown.forEach((text, i) =>
      ctx.fillText(
        text,
        d.width / 2,
        center + (i - (shown.length - 1) / 2) * size * 1.18,
        d.width * 0.9,
      ),
    );
  }
  if (d.watermark.trim()) {
    const size = Math.max(12, d.height * 0.022);
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.globalAlpha = 0.75;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(d.watermark.trim(), d.width - size * 1.2, d.height - size, d.width * 0.5);
  }
  ctx.restore();
}

// Hides a region of what is already drawn. Built from scaling, not ctx.filter, so it cannot
// silently do nothing in a browser without canvas filters.
export function obscure(
  canvas: OffscreenCanvas,
  ctx: OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  strength: number,
  kind: 'blur' | 'pixelate',
) {
  const left = Math.max(0, Math.floor(x)),
    top = Math.max(0, Math.floor(y));
  const w = Math.min(canvas.width, Math.ceil(x + width)) - left,
    h = Math.min(canvas.height, Math.ceil(y + height)) - top;
  if (w < 1 || h < 1) return;
  const block = Math.max(2, Math.round(kind === 'blur' ? strength / 3 : strength / 2));
  const small = new OffscreenCanvas(
    Math.max(1, Math.round(w / block)),
    Math.max(1, Math.round(h / block)),
  );
  const s = small.getContext('2d');
  if (!s) throw new Error('This browser could not hide that area.');
  s.imageSmoothingEnabled = true;
  s.imageSmoothingQuality = 'high';
  s.drawImage(canvas, left, top, w, h, 0, 0, small.width, small.height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = kind === 'blur';
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(left, top, w, h);
  ctx.drawImage(small, 0, 0, small.width, small.height, left, top, w, h);
  ctx.restore();
}

// Draws a source canvas onto a curved mesh. map takes 0-1 source coordinates to device pixels.
export function warpLayer(
  ctx: OffscreenCanvasRenderingContext2D,
  source: OffscreenCanvas,
  map: (u: number, v: number) => [number, number],
  cells = 18,
) {
  const grid: [number, number][][] = [];
  for (let i = 0; i <= cells; i++) {
    grid[i] = [];
    for (let j = 0; j <= cells; j++) grid[i]![j] = map(i / cells, j / cells);
  }
  const sw = source.width / cells,
    sh = source.height / cells;
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      const s00: [number, number] = [i * sw, j * sh],
        s10: [number, number] = [(i + 1) * sw, j * sh],
        s01: [number, number] = [i * sw, (j + 1) * sh],
        s11: [number, number] = [(i + 1) * sw, (j + 1) * sh];
      const d00 = grid[i]![j]!,
        d10 = grid[i + 1]![j]!,
        d01 = grid[i]![j + 1]!,
        d11 = grid[i + 1]![j + 1]!;
      triangle(ctx, source, [s00, s10, s01], [d00, d10, d01]);
      triangle(ctx, source, [s10, s11, s01], [d10, d11, d01]);
    }
}

type Point = [number, number];
function triangle(
  ctx: OffscreenCanvasRenderingContext2D,
  source: OffscreenCanvas,
  [[x0, y0], [x1, y1], [x2, y2]]: [Point, Point, Point],
  dest: [Point, Point, Point],
) {
  const [[u0, v0], [u1, v1], [u2, v2]] = dest;
  const denom = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (!denom) return;
  const a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / denom,
    c = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / denom,
    b = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / denom,
    d = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / denom;
  // Grow each triangle slightly from its center so neighbours overlap and no seams show.
  const cx = (u0 + u1 + u2) / 3,
    cy = (v0 + v1 + v2) / 3;
  const grow = ([u, v]: Point): Point => {
    const dx = u - cx,
      dy = v - cy,
      length = Math.hypot(dx, dy) || 1;
    return [u + (dx / length) * 0.8, v + (dy / length) * 0.8];
  };
  ctx.save();
  ctx.beginPath();
  const [p0, p1, p2] = dest.map(grow) as [Point, Point, Point];
  ctx.moveTo(...p0);
  ctx.lineTo(...p1);
  ctx.lineTo(...p2);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(a, b, c, d, u0 - a * x0 - c * y0, v0 - b * x0 - d * y0);
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}
