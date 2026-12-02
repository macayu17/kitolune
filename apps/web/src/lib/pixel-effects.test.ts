import { describe, expect, it } from 'vitest';
import { applyPixelEffect, pixelEffects } from './pixel-effects';

const pixel = (r: number, g: number, b: number) => ({
  data: new Uint8ClampedArray([r, g, b, 255]),
  width: 1,
  height: 1,
});
const run = (id: string, rgb: [number, number, number], amount?: number, color?: string) => {
  const image = pixel(...rgb);
  applyPixelEffect(id, image, amount, color);
  return [...image.data];
};

describe('pixel effects', () => {
  it('computes known values', () => {
    expect(run('invert-image', [10, 200, 255])).toEqual([245, 55, 0, 255]);
    expect(run('threshold-image', [200, 200, 200], 128)).toEqual([255, 255, 255, 255]);
    expect(run('threshold-image', [100, 100, 100], 128)).toEqual([0, 0, 0, 255]);
    expect(run('posterize-image', [100, 140, 250], 2)).toEqual([0, 255, 255, 255]);
    expect(run('solarize-image', [200, 50, 129], 128)).toEqual([55, 50, 126, 255]);
    expect(run('sepia-filter', [100, 100, 100], 0)).toEqual([100, 100, 100, 255]);
    expect(run('sepia-filter', [100, 100, 100], 100)).toEqual([135, 120, 94, 255]);
    expect(run('gamma-correction', [64, 128, 255], 1)).toEqual([64, 128, 255, 255]);
    expect(run('gamma-correction', [64, 128, 255], 2)[0]).toBe(128);
    expect(run('duotone-generator', [0, 0, 0], undefined, '#102030')).toEqual([16, 32, 48, 255]);
    expect(run('duotone-generator', [255, 255, 255], undefined, '#102030')).toEqual([
      255, 255, 255, 255,
    ]);
  });
  it('keeps gray under a hue shift and swaps primaries at 120 degrees', () => {
    expect(run('hue-shift', [90, 90, 90], 77)).toEqual([90, 90, 90, 255]);
    const [r, g, b] = run('hue-shift', [255, 0, 0], 120);
    expect(g).toBeGreaterThan(r!);
    expect(g).toBeGreaterThan(b!);
  });
  it('darkens corners more than the centre with a vignette', () => {
    const image = { data: new Uint8ClampedArray(9 * 9 * 4).fill(200), width: 9, height: 9 };
    applyPixelEffect('vignette-effect', image, 100);
    expect(image.data[0]).toBeLessThan(image.data[(4 * 9 + 4) * 4]!);
    expect(image.data[(4 * 9 + 4) * 4]).toBe(200);
  });
  it('outlines an edge and leaves flat areas white', () => {
    const image = { data: new Uint8ClampedArray(4 * 4 * 4), width: 4, height: 4 };
    for (let i = 0; i < 16; i += 1)
      image.data.set(i % 4 < 2 ? [0, 0, 0, 255] : [255, 255, 255, 255], i * 4);
    applyPixelEffect('edge-detection', image);
    expect(image.data[0]).toBe(255);
    expect(image.data[1 * 4]).toBe(0);
  });
  it('clamps amounts and rejects unknown effects', () => {
    expect(run('threshold-image', [10, 10, 10], -50)).toEqual([255, 255, 255, 255]);
    expect(() => run('nope', [0, 0, 0])).toThrow();
    expect(() => run('duotone-generator', [0, 0, 0], undefined, 'blue')).toThrow(/hex/);
    expect(Object.keys(pixelEffects)).toHaveLength(12);
  });
});
