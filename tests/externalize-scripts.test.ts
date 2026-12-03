import { describe, expect, it } from 'vitest';
import { externalizeScripts } from '../scripts/externalize-inline-scripts.mjs';

describe('static script externalization', () => {
  it('keeps inline scripts in place if publishing an asset fails and can retry', () => {
    const directory = mkdtempSync(join(tmpdir(), 'kitolune-export-'));
    try {
      const script = join(directory, 'scripts/externalize-inline-scripts.mjs');
      const output = join(directory, 'apps/web/out');
      mkdirSync(join(directory, 'scripts'));
      mkdirSync(output, { recursive: true });
      copyFileSync(new URL('../scripts/externalize-inline-scripts.mjs', import.meta.url), script);
      const html = '<script>first()</script>';
      const page = join(output, 'index.html');
      writeFileSync(page, html);
      let assetUrl = '';
      const expected = externalizeScripts(html, (url) => {
        assetUrl = url;
      });
      const asset = join(output, assetUrl.slice(1));
      mkdirSync(asset, { recursive: true });
      expect(spawnSync(process.execPath, [script]).status).not.toBe(0);
      expect(readFileSync(page, 'utf8')).toBe(html);
      rmdirSync(asset);
      expect(spawnSync(process.execPath, [script]).status).toBe(0);
      expect(readFileSync(asset, 'utf8')).toBe('first()');
      expect(readFileSync(page, 'utf8')).toBe(expected);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  it('preserves script bodies and parser order, sharing identical content', () => {
    const assets = new Map<string, string>();
    const html =
      '<script>first()</script><p>content</p><script async defer>second()</script><script>first()</script>';
    const result = externalizeScripts(html, (url: string, body: string) => assets.set(url, body));
    expect([...assets.values()]).toEqual(['first()', 'second()']);
    expect(result).not.toContain('async');
    expect(result).not.toContain('defer');
    expect(result.match(/src=/g)).toHaveLength(3);
    expect(result.indexOf([...assets.keys()][0]!)).toBeLessThan(
      result.indexOf([...assets.keys()][1]!),
    );
    expect(result).toContain('<p>content</p>');
  });
  it('leaves external scripts and inert JSON data intact', () => {
    const html =
      '<script async src="/app.js"></script><script type="application/ld+json">{"name":"Kitolune"}</script>';
    expect(
      externalizeScripts(html, () => {
        throw new Error('Unexpected asset.');
      }),
    ).toBe(html);
  });
  it('leaves module ordering and relative imports unchanged', () => {
    const html = '<script id="theme" type=module async>import("./lazy.js")</script>';
    expect(
      externalizeScripts(html, () => {
        throw new Error('Module relocation is unsupported.');
      }),
    ).toBe(html);
  });
});
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
