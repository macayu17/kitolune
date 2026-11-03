import { describe, expect, it } from 'vitest';
import {
  IMAGE_EDGE_LIMIT,
  IMAGE_FILE_LIMIT,
  IMAGE_PIXEL_LIMIT,
  JPEG_QUALITY,
  assertGifUse,
  assertImageFile,
  assertImageGrid,
  gifFrameCount,
} from './image-guard';

const oneFrame = Uint8Array.from(
  Buffer.from(
    '47494638396101000100800000ffffff00000021f90400000000002c00000000010001000002024401003b',
    'hex',
  ),
);
const twoFrames = Uint8Array.from(
  Buffer.from(
    '47494638396101000100800000ffffff00000021f90400000000002c000000000100010000020244010021f90401000000002c00000000010001000002024401003b',
    'hex',
  ),
);

describe('image input guards', () => {
  it('keeps JPEG output at 80 percent', () => {
    expect(JPEG_QUALITY).toBe(0.8);
  });

  it('refuses empty, oversized, and huge pixel grids', () => {
    expect(() => assertImageFile(0)).toThrow(/image/i);
    expect(() => assertImageFile(IMAGE_FILE_LIMIT)).not.toThrow();
    expect(() => assertImageFile(IMAGE_FILE_LIMIT + 1)).toThrow(/20 MiB/);
    expect(() => assertImageGrid(IMAGE_EDGE_LIMIT, 1)).not.toThrow();
    expect(() => assertImageGrid(IMAGE_EDGE_LIMIT + 1, 1)).toThrow(/8192/);
    expect(() => assertImageGrid(4000, 4000)).not.toThrow();
    expect(4000 * 4000).toBe(IMAGE_PIXEL_LIMIT);
    expect(() => assertImageGrid(4000, 4001)).toThrow(/16 million/);
  });

  it('counts GIF frames and refuses animation outside GIF first frame', () => {
    expect(gifFrameCount(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBe(0);
    expect(gifFrameCount(oneFrame)).toBe(1);
    expect(gifFrameCount(twoFrames)).toBe(2);
    expect(() => assertGifUse('image-compress', oneFrame)).not.toThrow();
    expect(() => assertGifUse('gif-split', twoFrames)).not.toThrow();
    expect(() => assertGifUse('image-compress', twoFrames)).toThrow(/Animated GIFs are refused/);
  });
});
