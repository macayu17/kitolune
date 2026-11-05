import { describe, expect, it } from 'vitest';
import { encode } from 'jpeg-js';
import {
  defaultScreenshot,
  parseScreenshotDesign,
  parseScreenshotProject,
  screenshotMime,
} from './screenshot-project';

describe('screenshot projects', () => {
  it('checks JPEG dimensions and rejects animation or oversized headers before decoding', () => {
    const jpeg = encode({ width: 2, height: 2, data: Buffer.alloc(16, 255) }, 90).data;
    expect(screenshotMime(jpeg)).toBe('image/jpeg');
    const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...Array(16).fill(0)]);
    new DataView(png.buffer).setUint32(16, 9000);
    new DataView(png.buffer).setUint32(20, 1);
    expect(() => screenshotMime(png)).toThrow(/exceeds/);
    const webp = new Uint8Array(30);
    webp.set(new TextEncoder().encode('RIFF'), 0);
    webp.set(new TextEncoder().encode('WEBPVP8X'), 8);
    new DataView(webp.buffer).setUint32(16, 10, true);
    webp[20] = 2;
    expect(() => screenshotMime(webp)).toThrow(/Animated WebP/);
  });
  it('accepts a bounded design and rejects unsafe dimensions, colors, crop and layers', () => {
    expect(parseScreenshotDesign(defaultScreenshot)).toEqual(defaultScreenshot);
    for (const changes of [
      { width: 9000 },
      { width: 4096, height: 4096 },
      { color: 'url(https://example.com)' },
      { crop: { left: 50, right: 50, top: 0, bottom: 0 } },
      { annotations: Array(41).fill({}) },
    ]) {
      expect(() => parseScreenshotDesign({ ...defaultScreenshot, ...changes })).toThrow();
    }
  });
  it('rejects remote/SVG images, oversized projects and unknown versions', () => {
    expect(() => parseScreenshotProject('PRIVATE_INVALID_JSON')).toThrow(
      'Choose a valid Kitolune Screenshot Studio JSON project.',
    );
    for (const image of ['https://example.com/private.png', 'data:image/svg+xml;base64,PHN2Zz4='])
      expect(() =>
        parseScreenshotProject(JSON.stringify({ version: 1, design: defaultScreenshot, image })),
      ).toThrow();
    expect(() => parseScreenshotProject(JSON.stringify({ version: 2 }))).toThrow();
    expect(() => screenshotMime(new TextEncoder().encode('<svg/>'))).toThrow();
  });
});
