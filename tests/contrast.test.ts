import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../apps/web/src/app/globals.css'),
  'utf8',
);

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`Selector not found: ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT_PAIRS: Array<[string, string]> = [
  ['text', 'page'],
  ['text', 'surface'],
  ['text', 'surface-2'],
  ['text-muted', 'page'],
  ['text-muted', 'surface'],
  ['text-muted', 'surface-2'],
  ['accent-strong', 'page'],
  ['accent-strong', 'surface'],
  ['accent-strong', 'accent-soft'],
  ['on-accent', 'accent-strong'],
  ['danger', 'page'],
  ['danger', 'surface'],
  ['success', 'surface'],
];

const themes = {
  light: tokens(':root {'),
  dark: tokens("[data-theme='dark'] {"),
  'system dark': tokens(":root:not([data-theme='light']) {"),
};

describe('design token contrast (WCAG 2.2 AA)', () => {
  for (const [name, theme] of Object.entries(themes)) {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`${name}: ${fg} on ${bg} is at least 4.5:1`, () => {
        expect(theme[fg], `${fg} missing`).toBeDefined();
        expect(theme[bg], `${bg} missing`).toBeDefined();
        expect(ratio(theme[fg]!, theme[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${name}: focus outline (accent-strong) on surfaces is at least 3:1`, () => {
      expect(ratio(theme['accent-strong']!, theme.page!)).toBeGreaterThanOrEqual(3);
      expect(ratio(theme['accent-strong']!, theme['surface-2']!)).toBeGreaterThanOrEqual(3);
    });
  }

  it('dark override and system dark use identical tokens', () => {
    expect(themes.dark).toEqual(themes['system dark']);
  });
});
