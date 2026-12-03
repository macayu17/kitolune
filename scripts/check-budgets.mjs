// Lab budget for what each landing template sends before any interaction, gzipped.
// Field Core Web Vitals still come from Search Console; this stops bundle creep in CI.
// Limits sit about 10% above the 2026-11-06 build. Lower them as the registry leaves the client.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const out = path.resolve('apps/web/out');
const KB = 1024;
const budgets = {
  'index.html': { html: 15, js: 265, css: 30 },
  'tools/index.html': { html: 20, js: 240, css: 30 },
  'students/index.html': { html: 6, js: 230, css: 30 },
  'pdf/index.html': { html: 10, js: 230, css: 30 },
  'pdf/merge/index.html': { html: 10, js: 430, css: 30 },
  'pdf/scans-to-pdf/index.html': { html: 7, js: 240, css: 30 },
  'pdf/ocr-pdf/index.html': { html: 7, js: 240, css: 30 },
  'developer/json-formatter/index.html': { html: 10, js: 530, css: 30 },
};

const gz = async (file) => gzipSync(await readFile(file)).length;
const assets = (html, pattern) =>
  [...new Set([...html.matchAll(pattern)].map((match) => match[1].split('?')[0]))].filter((url) =>
    url.startsWith('/'),
  );

let failed = false;
for (const [page, budget] of Object.entries(budgets)) {
  const file = path.join(out, page);
  const html = await readFile(file, 'utf8');
  const sizes = { html: await gz(file), js: 0, css: 0 };
  for (const url of assets(html, /<script[^>]+src="([^"]+)"/g))
    sizes.js += await gz(path.join(out, url));
  for (const url of assets(html, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g))
    sizes.css += await gz(path.join(out, url));
  const report = Object.entries(sizes).map(([kind, bytes]) => {
    const over = bytes > budget[kind] * KB;
    failed ||= over;
    return `${kind} ${(bytes / KB).toFixed(1)}/${budget[kind]} KB${over ? ' OVER' : ''}`;
  });
  console.log(`${page}: ${report.join(', ')}`);
}
if (failed) {
  console.error('Performance budget exceeded.');
  process.exit(1);
}
console.log('Performance budgets passed.');
