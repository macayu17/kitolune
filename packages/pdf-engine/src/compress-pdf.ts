import {
  PDFArray,
  PDFName,
  PDFNumber,
  PDFRawStream,
  type PDFDict,
  type PDFDocument,
} from 'pdf-lib';
import { decode, encode } from 'jpeg-js';
import { JobError } from '@kitolune/processing-core';

const LONGEST_EDGE = 1600;
const QUALITY = 60;
// Covers ordinary phone photos. Decoding needs roughly 10 bytes per pixel while one image is open.
const MAX_PIXELS = 25_000_000;
const MAX_EDGE = 8_000;
const MIN_STREAM_BYTES = 20_000;
const MAX_IMAGES = 60;

const START_OF_FRAME = new Set([
  0xffc0, 0xffc1, 0xffc2, 0xffc3, 0xffc5, 0xffc6, 0xffc7, 0xffc8, 0xffc9, 0xffca, 0xffcb, 0xffcc,
  0xffcd, 0xffce, 0xffcf,
]);

function cancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
}

function bare(name: PDFName): string {
  const text = name.asString();
  return text.startsWith('/') ? text.slice(1) : text;
}

function jpegInfo(bytes: Uint8Array): { width: number; height: number; channels: number } | null {
  if (bytes.length < 10 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = 2;
  while (position + 8 < bytes.length) {
    const marker = view.getUint16(position);
    position += 2;
    if (START_OF_FRAME.has(marker)) {
      const height = view.getUint16(position + 3);
      const width = view.getUint16(position + 5);
      const channels = view.getUint8(position + 7);
      if (width < 1 || height < 1 || channels < 1) return null;
      return { width, height, channels };
    }
    if ((marker >= 0xffd0 && marker <= 0xffd9) || marker === 0xffda) return null;
    if (position + 1 >= bytes.length) return null;
    const size = view.getUint16(position);
    if (size < 2) return null;
    position += size;
  }
  return null;
}

function fitted(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= LONGEST_EDGE) return { width, height };
  const scale = LONGEST_EDGE / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function resize(
  data: Uint8Array,
  width: number,
  height: number,
  targetWidth: number,
  targetHeight: number,
): Uint8Array {
  if (targetWidth === width && targetHeight === height) return data;
  const output = new Uint8Array(targetWidth * targetHeight * 4);
  for (let y = 0; y < targetHeight; y += 1) {
    const yStart = Math.floor((y * height) / targetHeight);
    const yEnd = Math.max(yStart + 1, Math.floor(((y + 1) * height) / targetHeight));
    for (let x = 0; x < targetWidth; x += 1) {
      const xStart = Math.floor((x * width) / targetWidth);
      const xEnd = Math.max(xStart + 1, Math.floor(((x + 1) * width) / targetWidth));
      let red = 0;
      let green = 0;
      let blue = 0;
      let alpha = 0;
      let count = 0;
      for (let sampleY = yStart; sampleY < yEnd; sampleY += 1) {
        for (let sampleX = xStart; sampleX < xEnd; sampleX += 1) {
          const index = (sampleY * width + sampleX) * 4;
          red += data[index] ?? 0;
          green += data[index + 1] ?? 0;
          blue += data[index + 2] ?? 0;
          alpha += data[index + 3] ?? 0;
          count += 1;
        }
      }
      const offset = (y * targetWidth + x) * 4;
      output[offset] = Math.round(red / count);
      output[offset + 1] = Math.round(green / count);
      output[offset + 2] = Math.round(blue / count);
      output[offset + 3] = Math.round(alpha / count);
    }
  }
  return output;
}

function ensureBuffer(): void {
  const scope = globalThis as unknown as {
    Buffer?: { from(values: ArrayLike<number> | Uint8Array): Uint8Array };
  };
  if (typeof scope.Buffer !== 'undefined') return;
  scope.Buffer = {
    from(values: ArrayLike<number> | Uint8Array) {
      return values instanceof Uint8Array ? values : Uint8Array.from(values);
    },
  };
}

function recompress(bytes: Uint8Array, width: number, height: number): Uint8Array | null {
  const decoded = decode(bytes, {
    useTArray: true,
    formatAsRGBA: true,
    maxResolutionInMP: 25,
    maxMemoryUsageInMB: 384,
  });
  if (decoded.width !== width || decoded.height !== height) return null;
  const target = fitted(width, height);
  const pixels = resize(decoded.data, width, height, target.width, target.height);
  ensureBuffer();
  const encoded = encode({ data: pixels, width: target.width, height: target.height }, QUALITY);
  const next = new Uint8Array(encoded.data);
  const info = jpegInfo(next);
  if (
    !info ||
    info.width !== target.width ||
    info.height !== target.height ||
    info.channels !== 3
  ) {
    return null;
  }
  if (next.byteLength + 2048 >= bytes.byteLength || next.byteLength >= bytes.byteLength * 0.95) {
    return null;
  }
  return next;
}

function filterNames(dict: PDFDict): string[] | null {
  const value = dict.lookup(PDFName.of('Filter'));
  if (value instanceof PDFName) return [bare(value)];
  if (!(value instanceof PDFArray)) return null;
  const names: string[] = [];
  for (let index = 0; index < value.size(); index += 1) {
    const item = value.lookup(index);
    if (!(item instanceof PDFName)) return null;
    names.push(bare(item));
  }
  return names;
}

function replaceable(
  stream: PDFRawStream,
): { bytes: Uint8Array; width: number; height: number } | null {
  const subtype = stream.dict.lookup(PDFName.of('Subtype'));
  if (!(subtype instanceof PDFName) || bare(subtype) !== 'Image') return null;
  if (
    stream.dict.has(PDFName.of('ImageMask')) ||
    stream.dict.has(PDFName.of('SMask')) ||
    stream.dict.has(PDFName.of('Mask')) ||
    stream.dict.has(PDFName.of('Decode')) ||
    stream.dict.has(PDFName.of('DecodeParms'))
  ) {
    return null;
  }
  const filters = filterNames(stream.dict);
  if (!filters || filters.length !== 1 || filters[0] !== 'DCTDecode') return null;
  const color = stream.dict.lookup(PDFName.of('ColorSpace'));
  if (
    !(color instanceof PDFName) ||
    (bare(color) !== 'DeviceRGB' && bare(color) !== 'DeviceGray')
  ) {
    return null;
  }
  const bits = stream.dict.lookup(PDFName.of('BitsPerComponent'));
  const widthObject = stream.dict.lookup(PDFName.of('Width'));
  const heightObject = stream.dict.lookup(PDFName.of('Height'));
  if (!(bits instanceof PDFNumber) || bits.asNumber() !== 8) return null;
  if (!(widthObject instanceof PDFNumber) || !(heightObject instanceof PDFNumber)) return null;
  const width = widthObject.asNumber();
  const height = heightObject.asNumber();
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > MAX_EDGE ||
    height > MAX_EDGE ||
    width * height > MAX_PIXELS
  ) {
    return null;
  }
  const bytes = stream.getContents();
  if (bytes.byteLength < MIN_STREAM_BYTES) return null;
  const info = jpegInfo(bytes);
  if (!info || info.width !== width || info.height !== height) return null;
  if (info.channels !== 1 && info.channels !== 3) return null;
  return { bytes, width, height };
}

export async function recompressJpegs(
  document: PDFDocument,
  signal?: AbortSignal,
): Promise<number> {
  let replaced = 0;
  for (const [ref, object] of document.context.enumerateIndirectObjects()) {
    cancelled(signal);
    if (replaced >= MAX_IMAGES || !(object instanceof PDFRawStream)) continue;
    const image = replaceable(object);
    if (!image) continue;
    let next: Uint8Array | null;
    try {
      next = recompress(image.bytes, image.width, image.height);
    } catch {
      continue;
    }
    if (!next) continue;
    const target = fitted(image.width, image.height);
    object.dict.set(PDFName.of('Width'), PDFNumber.of(target.width));
    object.dict.set(PDFName.of('Height'), PDFNumber.of(target.height));
    object.dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
    object.dict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
    object.dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
    document.context.assign(ref, PDFRawStream.of(object.dict, next));
    replaced += 1;
  }
  return replaced;
}
