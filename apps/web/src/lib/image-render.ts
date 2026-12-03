import { applyPixelEffect, pixelEffects } from './pixel-effects';
import { zipSync } from 'fflate';
import { encodeTiff } from './tiff';
import { dataUri } from './file-tools';
import type { ScreenshotAnalysis } from './screenshot-analysis';
import {
  JPEG_QUALITY,
  assertGifUse,
  assertImageCount,
  assertImageFile,
  assertImageGrid,
} from './image-guard';

export type ImageFile = { name: string; type: string; buffer: ArrayBuffer };
export type ImageRegion = { left: number; top: number; right: number; bottom: number };
export type ImageOptions = {
  edge: number;
  dpi?: 72 | 150 | 300;
  region?: ImageRegion;
  brightness: number;
  turn: number;
  text: string;
  color: string;
  straighten: number;
  /** Percent of the shorter side trimmed from every edge by Image crop. */
  trim: number;
  /** Pixels with every channel above this count as background. */
  level: number;
  /** Strength for the per-pixel effects, in the range pixelEffects gives. */
  amount?: number;
};
export type ImageShot = { name: string; type: string; buffer: ArrayBuffer };
export type ImageResult = {
  note: string;
  shots: ImageShot[];
  zip?: ImageShot;
  analysis?: ScreenshotAnalysis;
  thumbnail?: ImageShot;
};
export type ImageRequest = {
  kind: 'render';
  id: string;
  files: ImageFile[];
  options: ImageOptions;
};

const socialFrames: Record<string, [number, number]> = {
  'instagram-post': [1080, 1080],
  'instagram-story': [1080, 1920],
  'x-post': [1600, 900],
  'x-header': [1500, 500],
  'linkedin-post': [1200, 627],
  'linkedin-banner': [1584, 396],
  'youtube-thumbnail': [1280, 720],
  'open-graph': [1200, 630],
};

export async function renderImageBytes(
  id: string,
  files: ImageFile[],
  options: ImageOptions,
): Promise<ImageResult> {
  if (typeof OffscreenCanvas === 'undefined') {
    throw new Error('This browser cannot process images away from the page.');
  }
  assertImageCount(files.length);
  for (const file of files) assertImageFile(file.buffer.byteLength);
  const firstFile = files[0];
  if (!firstFile) throw new Error('Choose an image.');
  if (id === 'image-to-base64') {
    return finish(
      dataUri(new Uint8Array(firstFile.buffer), firstFile.type || 'application/octet-stream'),
      [],
    );
  }
  if (id === 'image-format-inspector') return finish(formatNote(firstFile), []);
  if (id === 'image-combine' && files.length > 8) throw new Error('Choose up to 8 images.');
  for (const file of files) assertGifUse(id, new Uint8Array(file.buffer));

  const bitmaps: ImageBitmap[] = [];
  try {
    for (const file of files) {
      const bitmap = await bitmapOf(file);
      try {
        assertImageGrid(bitmap.width, bitmap.height);
      } catch (error) {
        bitmap.close();
        throw error;
      }
      bitmaps.push(bitmap);
    }
    const first = bitmaps[0];
    if (!first) throw new Error('Choose an image.');
    if (id === 'pdf-screenshot') {
      const region = options.region;
      if (!region) throw new Error('Choose the area to capture.');
      const x = Math.floor((region.left / 100) * first.width);
      const y = Math.floor((region.top / 100) * first.height);
      const width = Math.ceil((region.right / 100) * first.width) - x;
      const height = Math.ceil((region.bottom / 100) * first.height) - y;
      const canvas = canvasOf(width, height);
      contextOf(canvas).drawImage(first, x, y, width, height, 0, 0, width, height);
      return finish(`${width} by ${height} pixels.`, [
        await shotOf(canvas, 'pdf-screenshot.png', 'image/png'),
      ]);
    }
    if (id === 'pdf-deskew') {
      const angle = (options.straighten * Math.PI) / 180;
      const cos = Math.abs(Math.cos(angle));
      const sin = Math.abs(Math.sin(angle));
      const width = Math.ceil(first.width * cos + first.height * sin);
      const height = Math.ceil(first.height * cos + first.width * sin);
      const canvas = canvasOf(width, height);
      const context = contextOf(canvas);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate(angle);
      context.drawImage(first, -first.width / 2, -first.height / 2);
      return finish('Straightened page is ready.', [
        await shotOf(canvas, 'page.jpg', 'image/jpeg', 0.92),
      ]);
    }
    if (id === 'pdf-to-tiff') {
      const { width, height } = first;
      const canvas = canvasOf(width, height);
      const context = contextOf(canvas);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(first, 0, 0);
      return finish('TIFF page is ready.', [
        {
          name: 'page.tiff',
          type: 'image/tiff',
          buffer: encodeTiff(context.getImageData(0, 0, width, height), options.dpi ?? 72),
        },
      ]);
    }
    const frameSize = socialFrames[id];
    if (frameSize) {
      const [width, height] = frameSize;
      const canvas = canvasOf(width, height);
      const context = contextOf(canvas);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      const scale = Math.max(width / first.width, height / first.height);
      const w = first.width * scale;
      const h = first.height * scale;
      context.drawImage(first, (width - w) / 2, (height - h) / 2, w, h);
      return finish(`${width} by ${height} pixels. The image is cropped to fill the frame.`, [
        await shotOf(canvas, `${id}.png`, 'image/png'),
      ]);
    }
    if (describeIds.has(id)) return finish(await describeImage(id, files, bitmaps), []);
    if (id === 'gif-split') {
      return finish('First frame only. Later animation frames are not exported.', [
        await shotOf(canvasFrom(first), 'frame-1.png', 'image/png'),
      ]);
    }
    if (id === 'image-split') {
      const half = Math.floor(first.width / 2);
      const left = canvasOf(half, first.height);
      contextOf(left).drawImage(first, 0, 0, half, first.height, 0, 0, half, first.height);
      const right = canvasOf(first.width - half, first.height);
      contextOf(right).drawImage(
        first,
        half,
        0,
        right.width,
        first.height,
        0,
        0,
        right.width,
        right.height,
      );
      return finish('Two halves are ready.', [
        await shotOf(left, 'left.png', 'image/png'),
        await shotOf(right, 'right.png', 'image/png'),
      ]);
    }
    if (id === 'image-combine' || id === 'image-contact-sheet') {
      const canvas =
        id === 'image-combine'
          ? canvasOf(
              bitmaps.reduce(
                (sum, bitmap) => sum + Math.round(bitmap.width * (first.height / bitmap.height)),
                0,
              ),
              first.height,
            )
          : canvasOf(240 * 3, 240 * Math.ceil(Math.min(bitmaps.length, 12) / 3));
      if (id === 'image-combine') {
        let x = 0;
        const context = contextOf(canvas);
        for (const bitmap of bitmaps) {
          const w = Math.round(bitmap.width * (first.height / bitmap.height));
          context.drawImage(bitmap, x, 0, w, first.height);
          x += w;
        }
      } else {
        const used = bitmaps.slice(0, 12);
        const cell = 240;
        const columns = 3;
        used.forEach((bitmap, index) => {
          const scale = Math.min(cell / bitmap.width, cell / bitmap.height);
          const w = bitmap.width * scale;
          const h = bitmap.height * scale;
          const column = index % columns;
          const row = Math.floor(index / columns);
          contextOf(canvas).drawImage(
            bitmap,
            column * cell + (cell - w) / 2,
            row * cell + (cell - h) / 2,
            w,
            h,
          );
        });
      }
      const extra =
        id === 'image-contact-sheet' && bitmaps.length > 12
          ? ' The first 12 images are in the sheet.'
          : '';
      return finish(`The sheet is ready.${extra}`, [
        await shotOf(canvas, 'sheet.png', 'image/png'),
      ]);
    }

    const shots: ImageShot[] = [];
    const batch = id.startsWith('batch-');
    const targets = batch ? bitmaps : [first];
    for (let index = 0; index < targets.length; index += 1) {
      const bitmap = targets[index];
      const source = files[index] ?? firstFile;
      if (!bitmap) throw new Error('Choose an image.');
      let canvas = canvasFrom(bitmap);
      const context = contextOf(canvas);
      if (id === 'image-resize' || id === 'batch-image-resize' || id === 'image-optimizer') {
        canvas = fit(bitmap, id === 'image-optimizer' ? 2000 : options.edge);
      } else if (id === 'image-crop') {
        const trim = Math.round((Math.min(bitmap.width, bitmap.height) * options.trim) / 100);
        canvas = canvasOf(bitmap.width - trim * 2, bitmap.height - trim * 2);
        contextOf(canvas).drawImage(
          bitmap,
          trim,
          trim,
          canvas.width,
          canvas.height,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      } else if (id === 'image-rotate' || id === 'photo-editor') {
        const turn = (options.turn * Math.PI) / 180;
        const portrait = options.turn % 180 !== 0;
        canvas = canvasOf(
          portrait ? bitmap.height : bitmap.width,
          portrait ? bitmap.width : bitmap.height,
        );
        const next = contextOf(canvas);
        next.translate(canvas.width / 2, canvas.height / 2);
        next.rotate(turn);
        next.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
      } else if (id === 'image-flip') {
        canvas = canvasFrom(bitmap);
        const flip = contextOf(canvas);
        flip.setTransform(-1, 0, 0, 1, canvas.width, 0);
        flip.drawImage(bitmap, 0, 0);
      } else if (id === 'image-straighten') {
        const angle = (options.straighten * Math.PI) / 180;
        canvas = canvasOf(bitmap.width, bitmap.height);
        const next = contextOf(canvas);
        next.translate(canvas.width / 2, canvas.height / 2);
        next.rotate(angle);
        next.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
      } else if (id === 'blur-image') {
        context.filter = 'blur(6px)';
        context.drawImage(bitmap, 0, 0);
      } else if (id === 'pixelate-image') {
        const small = fit(bitmap, 48);
        context.imageSmoothingEnabled = false;
        context.drawImage(small, 0, 0, canvas.width, canvas.height);
      } else if (id === 'redact-image') {
        context.fillStyle = '#111';
        context.fillRect(0, canvas.height * 0.4, canvas.width, canvas.height * 0.2);
      } else if (id === 'image-watermark') {
        context.fillStyle = 'rgba(20,20,20,0.72)';
        context.font = `${Math.max(18, canvas.width / 20)}px sans-serif`;
        context.fillText(options.text || 'Draft', 24, canvas.height - 32);
      } else if (id === 'image-filters') {
        context.filter = 'contrast(1.3)';
        context.drawImage(bitmap, 0, 0);
      } else if (Object.hasOwn(pixelEffects, id)) {
        context.drawImage(bitmap, 0, 0);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        applyPixelEffect(id, image, options.amount, options.color);
        context.putImageData(image, 0, 0);
      } else if (id === 'image-adjust') {
        context.filter = `brightness(${1 + options.brightness})`;
        context.drawImage(bitmap, 0, 0);
      } else if (id === 'image-grayscale') {
        context.filter = 'grayscale(1)';
        context.drawImage(bitmap, 0, 0);
      } else if (id === 'image-sharpen') {
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const copy = new Uint8ClampedArray(image.data);
        const w = canvas.width;
        for (let y = 1; y < canvas.height - 1; y += 1) {
          for (let x = 1; x < w - 1; x += 1) {
            const i = (y * w + x) * 4;
            for (let channel = 0; channel < 3; channel += 1) {
              const value =
                copy[i + channel]! * 5 -
                copy[i - 4 + channel]! -
                copy[i + 4 + channel]! -
                copy[i - w * 4 + channel]! -
                copy[i + w * 4 + channel]!;
              image.data[i + channel] = Math.max(0, Math.min(255, value));
            }
          }
        }
        context.putImageData(image, 0, 0);
      } else if (id === 'image-background-remove' || id === 'image-background-replace') {
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const fill = hex(options.color);
        for (let pixel = 0; pixel < image.data.length; pixel += 4) {
          if (
            image.data[pixel]! > options.level &&
            image.data[pixel + 1]! > options.level &&
            image.data[pixel + 2]! > options.level
          ) {
            if (id === 'image-background-remove') image.data[pixel + 3] = 0;
            else {
              image.data[pixel] = fill[0];
              image.data[pixel + 1] = fill[1];
              image.data[pixel + 2] = fill[2];
            }
          }
        }
        context.putImageData(image, 0, 0);
      } else if (
        id === 'screenshot-border' ||
        id === 'image-border' ||
        id === 'screenshot-studio' ||
        id === 'image-shadow' ||
        id === 'image-rounded-corners'
      ) {
        const pad = id === 'image-border' ? 24 : 32;
        canvas = canvasOf(bitmap.width + pad * 2, bitmap.height + pad * 2);
        const next = contextOf(canvas);
        if (id === 'image-shadow') {
          next.fillStyle = '#fff';
          next.fillRect(0, 0, canvas.width, canvas.height);
          next.shadowColor = 'rgba(0,0,0,0.35)';
          next.shadowBlur = 18;
        }
        if (id === 'image-rounded-corners') {
          next.beginPath();
          next.roundRect(0, 0, canvas.width, canvas.height, 28);
          next.clip();
        }
        next.drawImage(bitmap, pad, pad);
        if (id === 'screenshot-border' || id === 'image-border') {
          next.strokeStyle = '#222';
          next.lineWidth = 8;
          next.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
        }
      } else if (id === 'image-upscale') {
        canvas = canvasFrom(bitmap, bitmap.width * 2, bitmap.height * 2);
      }
      const jpeg = id.includes('compress') || id.endsWith('-to-jpg') || id === 'image-optimizer';
      const webp = id === 'webp-convert' || id.endsWith('-to-webp');
      if (jpeg) canvas = flattenWhite(canvas);
      const type = jpeg ? 'image/jpeg' : webp ? 'image/webp' : 'image/png';
      const extension = jpeg ? 'jpg' : webp ? 'webp' : 'png';
      const name = `${source.name.replace(/\.\w+$/, '') || 'image'}.${extension}`;
      shots.push(await shotOf(canvas, name, type, jpeg ? JPEG_QUALITY : undefined));
    }
    return finish(
      shots.length > 1
        ? `${shots.length} images are ready.`
        : 'The preview is the image that will download.',
      shots,
    );
  } finally {
    for (const bitmap of bitmaps) bitmap.close();
  }
}

const describeIds = new Set([
  'image-metadata',
  'image-dimensions',
  'alpha-inspector',
  'image-color-extractor',
  'palette-from-image',
  'image-compare',
]);

async function bitmapOf(file: ImageFile): Promise<ImageBitmap> {
  const copy = new Uint8Array(file.buffer.byteLength);
  copy.set(new Uint8Array(file.buffer));
  try {
    const bitmap = await createImageBitmap(
      new Blob([copy], { type: file.type || 'application/octet-stream' }),
    );
    if (bitmap.width < 1 || bitmap.height < 1) {
      bitmap.close();
      throw new Error('This image has no pixels.');
    }
    return bitmap;
  } catch (error) {
    if (error instanceof Error && error.message === 'This image has no pixels.') throw error;
    throw new Error('This image could not be decoded.', { cause: error });
  }
}

function canvasOf(width: number, height: number): OffscreenCanvas {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  assertImageGrid(safeWidth, safeHeight);
  return new OffscreenCanvas(safeWidth, safeHeight);
}

function contextOf(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not draw the image.');
  return context;
}

function canvasFrom(
  bitmap: ImageBitmap,
  width = bitmap.width,
  height = bitmap.height,
): OffscreenCanvas {
  const canvas = canvasOf(width, height);
  contextOf(canvas).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function fit(bitmap: ImageBitmap, edge: number): OffscreenCanvas {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  return canvasFrom(bitmap, bitmap.width * scale, bitmap.height * scale);
}

function flattenWhite(source: OffscreenCanvas): OffscreenCanvas {
  const canvas = new OffscreenCanvas(source.width, source.height);
  const context = contextOf(canvas);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0);
  return canvas;
}

async function shotOf(
  canvas: OffscreenCanvas,
  name: string,
  type: string,
  quality?: number,
): Promise<ImageShot> {
  const blob = await canvas.convertToBlob(quality === undefined ? { type } : { type, quality });
  return { name: safeName(name, 'image.png'), type, buffer: await blob.arrayBuffer() };
}

async function describeImage(
  id: string,
  files: ImageFile[],
  bitmaps: ImageBitmap[],
): Promise<string> {
  const file = files[0];
  const bitmap = bitmaps[0];
  if (!file || !bitmap) throw new Error('Choose an image.');
  if (id === 'image-color-extractor' || id === 'palette-from-image') {
    const canvas = canvasFrom(bitmap, 5, 1);
    const data = contextOf(canvas).getImageData(0, 0, 5, 1).data;
    const colors = [];
    for (let index = 0; index < 5; index += 1) {
      const offset = index * 4;
      colors.push(
        `#${[data[offset], data[offset + 1], data[offset + 2]]
          .map((value) => (value ?? 0).toString(16).padStart(2, '0'))
          .join('')}`,
      );
    }
    return colors.join('\n');
  }
  if (id === 'alpha-inspector') {
    const canvas = fit(bitmap, 32);
    const data = contextOf(canvas).getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0;
    let total = 0;
    for (let index = 3; index < data.length; index += 4) {
      total += 1;
      if ((data[index] ?? 255) < 250) clear += 1;
    }
    return `${clear} of ${total} sampled pixels are partly transparent.`;
  }
  if (id === 'image-compare') {
    const other = bitmaps[1];
    if (!other) throw new Error('Choose two images.');
    const size = 32;
    const left = contextOf(canvasFrom(bitmap, size, size)).getImageData(0, 0, size, size).data;
    const right = contextOf(canvasFrom(other, size, size)).getImageData(0, 0, size, size).data;
    let differ = 0;
    for (let index = 0; index < left.length; index += 4) {
      const distance =
        Math.abs(left[index]! - right[index]!) +
        Math.abs(left[index + 1]! - right[index + 1]!) +
        Math.abs(left[index + 2]! - right[index + 2]!) +
        Math.abs(left[index + 3]! - right[index + 3]!);
      if (distance > 24) differ += 1;
    }
    return `32 by 32 sample. ${differ} cells differ.`;
  }
  return `${bitmap.width} by ${bitmap.height} pixels\n${file.buffer.byteLength} bytes\n${file.type || 'unknown type'}`;
}

function formatNote(file: ImageFile): string {
  const bytes = new Uint8Array(file.buffer, 0, Math.min(12, file.buffer.byteLength));
  const hexBytes = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
  return `Name: ${file.name}\nType: ${file.type || 'unknown'}\nFirst bytes: ${hexBytes}`;
}

function finish(note: string, shots: ImageShot[]): ImageResult {
  return { note, shots, zip: shots.length > 1 ? zipShots(shots) : undefined };
}

function zipShots(shots: ImageShot[]): ImageShot {
  const entries: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  shots.forEach((shot, index) => {
    const name = uniqueName(safeName(shot.name, `image-${index + 1}.png`), used);
    const copy = new Uint8Array(shot.buffer.byteLength);
    copy.set(new Uint8Array(shot.buffer));
    entries[name] = copy;
  });
  const zipped = zipSync(entries, { level: 0 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  return { name: 'kitolune-images.zip', type: 'application/zip', buffer: copy.buffer };
}

function safeName(name: string, fallback: string): string {
  const base =
    name
      .split(/[/\\]/)
      .pop()
      ?.replace(/[^\w.\- ]+/g, '') ?? '';
  return base && base !== '.' && base !== '..' ? base.slice(0, 120) : fallback;
}

function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let number = 2;
  while (used.has(`${stem}-${number}${extension}`)) number += 1;
  const next = `${stem}-${number}${extension}`;
  used.add(next);
  return next;
}

function hex(value: string): [number, number, number] {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (!match?.[1]) return [255, 255, 255];
  const number = Number.parseInt(match[1], 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}
