import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { serveBenchmark } from './benchmark-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = path.resolve(
  process.argv[2] ??
    `benchmarks/results/${new Date().toISOString().replace(/[:.]/g, '-')}/fidelity`,
);
const site = path.join(root, '.bench/fidelity');
const require = createRequire(import.meta.url);
const webRequire = createRequire(path.join(root, 'apps/web/package.json'));
const pdfjs = path.dirname(require.resolve('pdfjs-dist/package.json'));
await mkdir(path.join(results, 'screenshots'), { recursive: true });
execFileSync(
  'python',
  [
    'scripts/fidelity-fixtures.py',
    'generate',
    results,
    '--fonts',
    path.join(pdfjs, 'standard_fonts'),
  ],
  { stdio: 'inherit', cwd: root },
);
const manifest = JSON.parse(await readFile(path.join(results, 'fixtures.json'), 'utf8'));
await mkdir(path.join(site, 'fixtures'), { recursive: true });
for (const fixture of manifest.fixtures)
  await copyFile(path.join(root, fixture.source), path.join(site, 'fixtures', `${fixture.id}.pdf`));
const assets = JSON.parse(await readFile(path.join(root, 'apps/web/out/engine-assets.json')));
await copyFile(
  path.join(root, 'apps/web/out', assets.studioWorker),
  path.join(site, 'studio.worker.js'),
);
await copyFile(webRequire.resolve('@embedpdf/pdfium/pdfium.wasm'), path.join(site, 'pdfium.wasm'));
await mkdir(path.join(site, 'pdfjs'), { recursive: true });
await copyFile(path.join(pdfjs, 'build/pdf.worker.mjs'), path.join(site, 'pdfjs/pdf.worker.mjs'));
for (const dir of ['standard_fonts', 'cmaps', 'wasm'])
  await cp(path.join(pdfjs, dir), path.join(site, 'pdfjs', dir), { recursive: true });
await build({
  entryPoints: [path.join(root, 'benchmarks/harness/viewers.js')],
  outfile: path.join(site, 'benchmark.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  nodePaths: [path.join(root, 'apps/web/node_modules')],
});
await writeFile(
  path.join(site, 'index.html'),
  '<!doctype html><html lang="en"><title>M0 fidelity test</title><body style="margin:0"><img alt="PDFium render" hidden><canvas aria-label="PDF.js render" hidden></canvas><script type="module" src="/benchmark.js"></script></body></html>',
);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const report = {
  date: new Date().toISOString(),
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  workingTreeModified: Boolean(
    execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim(),
  ),
  os: `${os.platform()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model,
  node: process.version,
  workerSha256: sha256(await readFile(path.join(site, 'studio.worker.js'))),
  wasmSha256: sha256(await readFile(path.join(site, 'pdfium.wasm'))),
  sourceSha256: {},
  versions: {
    pdfjs: JSON.parse(await readFile(path.join(pdfjs, 'package.json'))).version,
    embedpdf: JSON.parse(
      await readFile(path.join(root, 'apps/web/node_modules/@embedpdf/engines/package.json')),
    ).version,
  },
  pages: [],
  errors: [],
  externalRequests: [],
  limitations: [
    'Synthetic left-to-right Latin/Greek/Cyrillic only; no complex shaping, CJK, RTL or arbitrary fonts.',
    'Read-only appearance and extraction checks, not form editing or saving.',
    'One render per page/scale/browser/engine; no latency ranking or universal fidelity claim.',
    'Isolated same production worker and adapter; production UI/offline regressions run separately.',
  ],
};
for (const file of [
  'scripts/fidelity-fixtures.py',
  'scripts/render-fidelity.mjs',
  'benchmarks/harness/viewers.js',
  'apps/web/src/components/studio-viewer.tsx',
  'patches/@embedpdf__engines@2.15.1.patch',
])
  report.sourceSha256[file] = sha256(await readFile(path.join(root, file)));
const server = await serveBenchmark(site, 4185);
try {
  for (const [name, channel] of [
    ['chrome', 'chrome'],
    ['edge', 'msedge'],
  ]) {
    const browser = await chromium.launch({ channel });
    try {
      for (const engine of ['pdfium', 'pdfjs']) {
        const context = await browser.newContext({
          viewport: { width: 1800, height: 1800 },
          deviceScaleFactor: 1,
          serviceWorkers: 'block',
        });
        try {
          await context.route('**/*', async (route) => {
            const url = route.request().url();
            if (
              new URL(url).origin === server.origin ||
              url.startsWith('blob:') ||
              url.startsWith('data:')
            )
              await route.continue();
            else {
              report.externalRequests.push(url);
              await route.abort();
            }
          });
          const page = await context.newPage();
          page.setDefaultTimeout(30_000);
          page.on('pageerror', (error) =>
            report.errors.push({ browser: name, engine, message: error.message }),
          );
          page.on('console', (message) => {
            if (['warning', 'error'].includes(message.type()))
              report.errors.push({ browser: name, engine, message: message.text() });
          });
          await page.goto(server.origin);
          await page.waitForFunction(() => typeof window.start === 'function');
          await page.evaluate((engine) => window.start(engine), engine);
          for (const fixture of manifest.fixtures) {
            const opened = await page.evaluate((id) => window.run(id, false, true), fixture.id);
            assert.equal(opened.pageCount, fixture.pages.length);
            assert.equal(opened.firstPageMarker, !fixture.rasterOnly);
            for (let index = 0; index < fixture.pages.length; index++) {
              const text = await page.evaluate((index) => window.extractPage(index), index);
              const missing = fixture.pages[index].text.filter(
                (expected) => !text.includes(expected),
              );
              if (fixture.rasterOnly && text.trim())
                missing.push('Image-only page must have empty extracted text.');
              for (const scale of [1, 2]) {
                const dimensions = await page.evaluate(
                  ([index, scale]) => window.capturePage(index, scale),
                  [index, scale],
                );
                const image = `screenshots/${name}-${engine}-${fixture.id}-${index + 1}-${scale}.png`;
                await page
                  .locator(engine === 'pdfium' ? 'img' : 'canvas')
                  .screenshot({ path: path.join(results, image) });
                report.pages.push({
                  browser: name,
                  browserVersion: browser.version(),
                  engine,
                  fixture: fixture.id,
                  page: index + 1,
                  scale,
                  dimensions,
                  text,
                  missing,
                  image,
                });
              }
            }
            await page.evaluate(() => window.closeCurrent());
          }
          await page.evaluate(() => window.stop());
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
  await writeFile(path.join(results, 'renders.json'), JSON.stringify(report, null, 2) + '\n');
}
assert.equal(
  report.pages.length,
  manifest.fixtures.reduce((sum, fixture) => sum + fixture.pages.length * 8, 0),
);
execFileSync('python', ['scripts/fidelity-fixtures.py', 'verify', results], {
  stdio: 'inherit',
  cwd: root,
});
assert.deepEqual(
  report.pages.filter((page) => page.missing.length),
  [],
  'Expected page text is missing.',
);
assert.deepEqual(report.errors, [], 'Browser warnings/errors need investigation.');
assert.deepEqual(report.externalRequests, []);
console.log(`Fidelity results: ${results}`);
