import { describe, expect, it } from 'vitest';
import { encode } from 'jpeg-js';
import { canvasPresets } from './screenshot-looks';
import {
  annotationKinds,
  backgroundKinds,
  textureKinds,
  defaultScreenshot,
  frameKinds,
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
      { annotations: Array(101).fill({}) },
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
  it('accepts every annotation kind and rejects unknown ones', () => {
    const layer = {
      id: 'a',
      x: 10,
      y: 10,
      width: 20,
      height: 10,
      text: '',
      color: '#324378',
      size: 48,
    };
    for (const kind of annotationKinds)
      expect(
        parseScreenshotDesign({
          ...defaultScreenshot,
          annotations: [
            { ...layer, kind, ...(kind === 'pen' ? { points: [10, 10, 30, 20] } : {}) },
          ],
        }).annotations[0]!.kind,
      ).toBe(kind);
    expect(() =>
      parseScreenshotDesign({ ...defaultScreenshot, annotations: [{ ...layer, kind: 'redact' }] }),
    ).toThrow();
  });
  it('keeps every canvas preset valid with every frame', () => {
    for (const [size] of canvasPresets)
      for (const frame of frameKinds) {
        const [width, height] = size.split('x').map(Number) as [number, number];
        // Same padding cap the studio applies when a preset is chosen.
        const padding = Math.min(
          defaultScreenshot.padding,
          Math.floor(Math.min(width, height) * 0.25),
        );
        expect(() =>
          parseScreenshotDesign({ ...defaultScreenshot, width, height, frame, padding }),
        ).not.toThrow();
      }
  });
  it('accepts every background and texture and bounds headline text', () => {
    for (const background of backgroundKinds)
      for (const texture of textureKinds)
        expect(
          parseScreenshotDesign({ ...defaultScreenshot, background, texture }).background,
        ).toBe(background);
    expect(
      parseScreenshotDesign({ ...defaultScreenshot, headline: 'Hi', reflection: true }).reflection,
    ).toBe(true);
    expect(() =>
      parseScreenshotDesign({ ...defaultScreenshot, headline: 'x'.repeat(121) }),
    ).toThrow();
    expect(() =>
      parseScreenshotDesign({ ...defaultScreenshot, headlinePosition: 'left' }),
    ).toThrow();
    expect(() => parseScreenshotDesign({ ...defaultScreenshot, reflection: 'yes' })).toThrow();
  });
});
