import { describe, expect, it } from 'vitest';
import { defaultScreenshot, parseScreenshotDesign } from './screenshot-project';
import { analyzeScreenshotPixels, parseScreenshotAnalysis } from './screenshot-analysis';
import {
  screenshotLayout,
  compositionAssessment,
  matchScreenshotPalette,
  fitScreenshotCanvas,
} from './screenshot-composition';
import { screenshotLooks, applyScreenshotLook } from './screenshot-looks';

describe('screenshot composition and analysis', () => {
  it('all built-in looks are valid, and fitting a tiny source keeps padding within limits', () => {
    for (const l of screenshotLooks)
      expect(() =>
        parseScreenshotDesign(applyScreenshotLook(l.name, defaultScreenshot)),
      ).not.toThrow();
    const a = analyzeScreenshotPixels(new Uint8ClampedArray([20, 30, 40, 255]), 1, 1, 32, 16);
    expect(() => parseScreenshotDesign(fitScreenshotCanvas(a, defaultScreenshot))).not.toThrow();
    expect(() => parseScreenshotDesign({})).toThrow(/missing/);
  });
  it('loads legacy version-1 settings with neutral finishing defaults', () => {
    const legacy = {
      width: 400,
      height: 200,
      background: 'transparent',
      color: '#ffffff',
      secondary: '#000000',
      padding: 0,
      radius: 0,
      shadow: 0,
      frame: 'none',
      turn: 0,
      crop: { left: 0, top: 0, right: 0, bottom: 0 },
      annotations: [],
    };
    const d = parseScreenshotDesign(legacy);
    expect(d.tilt).toBe(0);
    expect(d.imageScale).toBe(1);
    expect(d.brightness).toBe(100);
    const l = screenshotLayout(d, 100, 50);
    expect(l.screenWidth).toBe(400);
    expect(l.screenHeight).toBe(200);
    expect(l.sourceScale).toBe(4);
  });
  it('derives a palette and transparency from bounded pixels without treating transparent RGB as color', () => {
    const a = analyzeScreenshotPixels(
      new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0]),
      2,
      2,
      1200,
      800,
    );
    expect(a.palette[0]).toBe('#ff0000');
    expect(a.palette).not.toContain('#00ff00');
    expect(a.transparency).toBe(25);
    expect(a.width).toBe(1200);
    expect(a.height).toBe(800);
    expect(parseScreenshotAnalysis(a)).toEqual(a);
    expect(() => parseScreenshotAnalysis({ ...a, palette: ['https://example.com'] })).toThrow();
    expect(() => analyzeScreenshotPixels(new Uint8ClampedArray(3), 1, 1, 10, 10)).toThrow();
  });
  it('fits rotated devices and reports enlargement/clipping from the same rendering geometry', () => {
    for (const frame of [
      'browser-dark',
      'desktop',
      'glass',
      'polaroid',
      'phone',
      'laptop',
    ] as const) {
      const d = parseScreenshotDesign({ ...defaultScreenshot, frame, tilt: 12 });
      const l = screenshotLayout(d, 1200, 800);
      expect(l.bounds.left).toBeGreaterThanOrEqual(d.padding - 1);
      expect(l.bounds.right).toBeLessThanOrEqual(d.width - d.padding + 1);
      expect(l.bounds.top).toBeGreaterThanOrEqual(d.padding - 1);
      expect(l.bounds.bottom).toBeLessThanOrEqual(d.height - d.padding + 1);
    }
    const analysis = analyzeScreenshotPixels(
      new Uint8ClampedArray([20, 30, 40, 255]),
      1,
      1,
      100,
      100,
    );
    expect(compositionAssessment(analysis, defaultScreenshot, 2).enlargement).toBeGreaterThan(1);
    expect(compositionAssessment(analysis, { ...defaultScreenshot, offsetX: 30 }, 1).clipped).toBe(
      true,
    );
    const matched = matchScreenshotPalette(analysis, defaultScreenshot);
    expect(matched.annotations).toEqual(defaultScreenshot.annotations);
    expect(() => parseScreenshotDesign(matched)).not.toThrow();
  });
  it('rejects unbounded filters, transforms, captions and texture values', () => {
    for (const changes of [
      { tilt: 90 },
      { brightness: Infinity },
      { imageScale: 10 },
      { texture: 'remote' },
      { frameTitle: 'x'.repeat(81) },
      { shadowOpacity: -1 },
    ])
      expect(() => parseScreenshotDesign({ ...defaultScreenshot, ...changes })).toThrow();
  });
});
