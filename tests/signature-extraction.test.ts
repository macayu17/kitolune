import { describe, expect, it } from 'vitest';
import {
  defaultSignatureSettings,
  extractSignature,
  parseSignatureSettings,
  signatureGrid,
} from '../apps/web/src/lib/signature-extraction';
import { renderSignature } from '../apps/web/src/lib/signature-render';
import { rasterCode } from './support/code-decoder';

function fixture(width = 12, height = 10) {
  const pixels = new Uint8Array(width * height * 4).fill(255);
  const paint = (x: number, y: number, rgba = [20, 30, 50, 255]) =>
    pixels.set(rgba, (y * width + x) * 4);
  return { pixels, paint, width, height };
}
describe('signature extraction', () => {
  it('removes paper, preserves original bytes and crops with padding', () => {
    const f = fixture();
    f.paint(5, 4);
    f.paint(6, 4);
    const original = f.pixels.slice();
    const output = extractSignature(f.pixels, f.width, f.height, {
      ...defaultSignatureSettings,
      padding: 1,
    });
    expect(output.width).toBe(4);
    expect(output.height).toBe(3);
    expect(output.background).toBe('#ffffff');
    expect([...output.pixels.slice((1 * 4 + 1) * 4, (1 * 4 + 1) * 4 + 4)]).toEqual([
      20, 30, 50, 255,
    ]);
    expect([...output.pixels.slice(0, 4)]).toEqual([0, 0, 0, 0]);
    expect(f.pixels).toEqual(original);
  });
  it('preserves enclosed white areas with edge-only removal', () => {
    const f = fixture();
    for (let y = 2; y <= 7; y++)
      for (let x = 3; x <= 8; x++) if (x === 3 || x === 8 || y === 2 || y === 7) f.paint(x, y);
    const settings = { ...defaultSignatureSettings, trim: false };
    const all = extractSignature(f.pixels, f.width, f.height, settings);
    const edges = extractSignature(f.pixels, f.width, f.height, { ...settings, method: 'edges' });
    expect(all.pixels[(4 * 12 + 5) * 4 + 3]).toBe(0);
    expect(edges.pixels[(4 * 12 + 5) * 4 + 3]).toBe(255);
    expect(edges.pixels[3]).toBe(0);
  });
  it('supports green keying, recoloring and explicit replacement background', () => {
    const f = fixture();
    for (let p = 0; p < f.pixels.length; p += 4) f.pixels.set([0, 255, 0, 255], p);
    f.paint(5, 4, [255, 0, 0, 255]);
    const output = extractSignature(f.pixels, 12, 10, {
      ...defaultSignatureSettings,
      method: 'green',
      trim: false,
      ink: '#102030',
      replacement: '#eeeeee',
    });
    expect(output.background).toBe('#00ff00');
    expect([...output.pixels.slice(0, 4)]).toEqual([238, 238, 238, 255]);
    expect([...output.pixels.slice((4 * 12 + 5) * 4, (4 * 12 + 5) * 4 + 4)]).toEqual([
      16, 32, 48, 255,
    ]);
  });
  it('feathers near-matching colors and removes the paper fringe without changing alpha twice', () => {
    const f = fixture();
    f.paint(5, 4, [200, 200, 200, 128]);
    f.paint(6, 4);
    const settings = { ...defaultSignatureSettings, tolerance: 12, softness: 20, trim: false };
    const hard = extractSignature(f.pixels, 12, 10, { ...settings, softness: 0 });
    const soft = extractSignature(f.pixels, 12, 10, settings);
    const i = (4 * 12 + 5) * 4;
    expect(hard.pixels[i + 3]).toBe(128);
    expect(soft.pixels[i + 3]).toBeGreaterThan(0);
    expect(soft.pixels[i + 3]).toBeLessThan(128);
    expect(soft.pixels[i]!).toBeLessThan(200);
  });
  it('handles existing alpha, clamps crop padding and never exports an empty foreground', () => {
    const f = fixture();
    f.paint(0, 0);
    f.paint(6, 4, [30, 40, 50, 100]);
    f.paint(1, 0, [77, 88, 99, 0]);
    const output = extractSignature(f.pixels, 12, 10, {
      ...defaultSignatureSettings,
      background: '#ffffff',
      padding: 100,
    });
    expect(output.width).toBe(12);
    expect(output.height).toBe(10);
    expect(output.pixels[(4 * 12 + 6) * 4 + 3]).toBe(100);
    expect([...output.pixels.slice(4, 8)]).toEqual([0, 0, 0, 0]);
    expect(() =>
      extractSignature(new Uint8Array(400).fill(255), 10, 10, defaultSignatureSettings),
    ).toThrow('No foreground');
    expect(() => extractSignature(new Uint8Array(400), 10, 10, defaultSignatureSettings)).toThrow(
      'No foreground',
    );
  });
  it('independently decodes the lossless PNG export with exact refined RGBA pixels', async () => {
    const f = fixture();
    f.paint(5, 4);
    const options = { ...defaultSignatureSettings, padding: 1 };
    const expected = extractSignature(f.pixels, 12, 10, options);
    const output = renderSignature({
      kind: 'signature',
      width: 12,
      height: 10,
      files: [{ buffer: f.pixels.buffer }],
      options,
    });
    const { data, info } = await rasterCode(Buffer.from(output.shots[0]!.buffer), false);
    expect(info.width).toBe(expected.width);
    expect(info.height).toBe(expected.height);
    expect(new Uint8Array(data)).toEqual(expected.pixels);
  });
  it.each([
    null,
    {},
    { ...defaultSignatureSettings, tolerance: -1 },
    { ...defaultSignatureSettings, softness: Infinity },
    { ...defaultSignatureSettings, trim: 'yes' },
    { ...defaultSignatureSettings, background: 'red' },
    { ...defaultSignatureSettings, padding: 101 },
    { ...defaultSignatureSettings, extra: true },
  ])('rejects invalid settings %j', (settings) => {
    expect(() => parseSignatureSettings(settings)).toThrow();
  });
  it('preserves many colors and partial alpha through PNG encoding', async () => {
    const f = fixture(24, 24);
    for (let p = 0; p < 24 * 24; p++)
      f.pixels.set([p % 256, Math.floor(p / 256) * 70, (p * 17) % 256, 30 + (p % 226)], p * 4);
    const options = {
      ...defaultSignatureSettings,
      background: '#ffffff',
      tolerance: 1,
      softness: 0,
      trim: false,
    };
    const expected = extractSignature(f.pixels, 24, 24, options);
    const output = renderSignature({
      kind: 'signature',
      width: 24,
      height: 24,
      files: [{ buffer: f.pixels.buffer }],
      options,
    });
    const { data } = await rasterCode(Buffer.from(output.shots[0]!.buffer), false);
    expect(new Uint8Array(data)).toEqual(expected.pixels);
  });
  it('rejects corrupt request pixels and oversized grids before processing', () => {
    for (const size of [
      [0, 1],
      [4097, 1],
      [2001, 2000],
      [NaN, 10],
    ])
      expect(() => signatureGrid(size[0]!, size[1]!)).toThrow();
    expect(() => extractSignature(new Uint8Array(4), 12, 10, defaultSignatureSettings)).toThrow(
      'pixels',
    );
    expect(() =>
      renderSignature({
        kind: 'signature',
        width: 10,
        height: 10,
        files: [],
        options: defaultSignatureSettings,
      }),
    ).toThrow();
  });
});
