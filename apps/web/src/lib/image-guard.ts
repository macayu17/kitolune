export const JPEG_QUALITY = 0.8;
export const IMAGE_FILE_LIMIT = 20 * 1024 * 1024;
export const IMAGE_EDGE_LIMIT = 8192;
export const IMAGE_PIXEL_LIMIT = 16_000_000;
export const IMAGE_COUNT_LIMIT = 20;

export function assertImageFile(size: number): void {
  if (!Number.isFinite(size) || size < 1) throw new Error('Choose an image.');
  if (size > IMAGE_FILE_LIMIT) throw new Error('The image exceeds 20 MiB.');
}

export function assertImageCount(count: number): void {
  if (count < 1) throw new Error('Choose an image.');
  if (count > IMAGE_COUNT_LIMIT) throw new Error('Up to 20 images can be processed.');
}

export function assertImageGrid(width: number, height: number): void {
  if (width < 1 || height < 1) throw new Error('This image has no pixels.');
  if (width > IMAGE_EDGE_LIMIT || height > IMAGE_EDGE_LIMIT || width * height > IMAGE_PIXEL_LIMIT) {
    throw new Error('The image is larger than 8192 pixels on an edge or 16 million pixels.');
  }
}

export function gifFrameCount(bytes: Uint8Array): number {
  if (bytes.length < 13 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) return 0;
  let offset = 13;
  const packed = bytes[10] ?? 0;
  if (packed & 0x80) offset += 3 * 2 ** ((packed & 7) + 1);
  let frames = 0;
  while (offset < bytes.length) {
    const marker = bytes[offset];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      offset += 2;
      offset = skipSubBlocks(bytes, offset);
      continue;
    }
    if (marker === 0x2c) {
      frames += 1;
      if (offset + 10 > bytes.length) break;
      const local = bytes[offset + 9] ?? 0;
      offset += 10;
      if (local & 0x80) offset += 3 * 2 ** ((local & 7) + 1);
      offset += 1;
      offset = skipSubBlocks(bytes, offset);
      continue;
    }
    break;
  }
  return frames;
}

export function assertGifUse(id: string, bytes: Uint8Array): void {
  if (gifFrameCount(bytes) > 1 && id !== 'gif-split') {
    throw new Error('Animated GIFs are refused. GIF first frame keeps only the first frame.');
  }
}

function skipSubBlocks(bytes: Uint8Array, offset: number): number {
  while (offset < bytes.length) {
    const size = bytes[offset] ?? 0;
    offset += 1 + size;
    if (size === 0) break;
  }
  return offset;
}
