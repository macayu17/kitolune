import { describe, expect, it } from 'vitest';
import { cleanScan, highestQualityUnder, placeImage, uploadRules } from './size-target';

describe('highestQualityUnder', () => {
  const linear = async (quality: number) => Math.round(quality * 1000);
  it('returns the top quality when it already fits', async () => {
    expect(await highestQualityUnder(linear, 5000)).toBe(0.92);
  });
  it('finds a quality whose size fits, close to the limit', async () => {
    const quality = await highestQualityUnder(linear, 600);
    expect(quality).not.toBeNull();
    expect(await linear(quality!)).toBeLessThanOrEqual(600);
    expect(await linear(quality!)).toBeGreaterThan(580);
  });
  it('returns null when even the lowest quality is too big', async () => {
    expect(await highestQualityUnder(linear, 100)).toBeNull();
  });
});

describe('cleanScan', () => {
  it('turns grey paper white and keeps ink dark', () => {
    const pixels = new Uint8ClampedArray(100 * 4);
    for (let index = 0; index < 100; index += 1) {
      const value = index < 5 ? 40 : 170; // a little ink on shadowed paper
      pixels.set([value, value, value, 255], index * 4);
    }
    cleanScan(pixels);
    expect(pixels[0]).toBeLessThan(10);
    expect(pixels[50 * 4]).toBe(255);
    expect(pixels[50 * 4 + 3]).toBe(255);
  });
});

describe('placeImage', () => {
  it('covers by cropping and contains by padding, centered', () => {
    expect(placeImage(200, 100, 100, 100, 'cover')).toEqual({
      x: -50,
      y: 0,
      width: 200,
      height: 100,
    });
    expect(placeImage(200, 100, 100, 100, 'contain')).toEqual({
      x: 0,
      y: 25,
      width: 100,
      height: 50,
    });
  });
});

describe('uploadRules', () => {
  it('keeps every window valid', () => {
    for (const rule of uploadRules) expect(rule.minKb).toBeLessThan(rule.maxKb);
  });
});
