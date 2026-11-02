import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile, cp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { serveBenchmark } from './benchmark-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const here = path.join(root, '.bench/viewers');
const site = path.join(here, 'site');
const results = path.resolve(
  process.argv[2] ??
    path.join(
      root,
      'benchmarks/results',
      new Date().toISOString().replace(/[:.]/g, '-'),
      'viewers',
    ),
);
await mkdir(path.join(results, 'screenshots'), { recursive: true });
const webRequire = createRequire(path.join(root, 'apps/web/package.json'));
const require = createRequire(import.meta.url);
await mkdir(path.join(site, 'fixtures'), { recursive: true });
await build({
  entryPoints: [path.join(root, 'packages/testing-fixtures/src/benchmark-pdf.ts')],
  outfile: path.join(here, 'fixtures.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});
const { createBenchmarkPdf } = await import(pathToFileURL(path.join(here, 'fixtures.mjs')).href);
const fixtures = [
  { id: 'simple_one_page', pages: 1 },
  { id: 'mixed_20_pages', pages: 20, imageEvery: 2 },
  { id: 'large_250_pages', pages: 250, imageEvery: 3 },
];
for (const fixture of fixtures) {
  const bytes = await createBenchmarkPdf(fixture);
  await writeFile(path.join(site, 'fixtures', `${fixture.id}.pdf`), bytes);
  fixture.bytes = bytes.length;
  fixture.sha256 = createHash('sha256').update(bytes).digest('hex');
}
await copyFile(webRequire.resolve('@embedpdf/pdfium/pdfium.wasm'), path.join(site, 'pdfium.wasm'));
const productionAssets = JSON.parse(
  await readFile(path.join(root, 'apps/web/out/engine-assets.json')),
);
await copyFile(
  path.join(root, 'apps/web/out', productionAssets.studioWorker),
  path.join(site, 'studio.worker.js'),
);
const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
await mkdir(path.join(site, 'pdfjs'), { recursive: true });
await copyFile(
  path.join(pdfjsRoot, 'build/pdf.worker.mjs'),
  path.join(site, 'pdfjs/pdf.worker.mjs'),
);
for (const dir of ['standard_fonts', 'cmaps', 'wasm'])
  await cp(path.join(pdfjsRoot, dir), path.join(site, 'pdfjs', dir), { recursive: true });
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
  '<!doctype html><html lang="en"><title>M0 isolated renderer benchmark</title><body><img alt="PDFium render" hidden><canvas aria-label="PDF.js render" hidden></canvas><script type="module" src="/benchmark.js"></script></body></html>',
);
const server = await serveBenchmark(site, 4184);
const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const deadline = setTimeout(() => {
  console.error('Benchmark deadline exceeded.');
  process.exit(1);
}, 600_000);
const report = {
  date: new Date().toISOString(),
  node: process.version,
  browser: browser.version(),
  os: `${os.platform()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model,
  ramBytes: os.totalmem(),
  resolution: '1280x900 DPR 1',
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  workingTreeModified: Boolean(
    execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim(),
  ),
  sourceSha256: Object.fromEntries(
    await Promise.all(
      [
        'benchmarks/harness/viewers.js',
        'apps/web/src/lib/studio-engine.ts',
        'apps/web/src/workers/studio.worker.ts',
        'apps/web/src/workers/studio-engine-runner.ts',
      ].map(async (file) => [
        file,
        createHash('sha256')
          .update(await readFile(path.join(root, file)))
          .digest('hex'),
      ]),
    ),
  ),
  power: 'Windows Balanced; AC/thermal state not controlled.',
  fixtures,
  runs: [],
};
const summarize = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: sorted[Math.floor(sorted.length / 2)],
    p95Estimate: sorted[Math.ceil(sorted.length * 0.95) - 1],
    raw: values,
  };
};
try {
  for (const engine of ['pdfium', 'pdfjs']) {
    for (const fixture of fixtures) {
      for (let index = 0; index < 3; index++) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 900 },
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();
        await page.goto(server.origin);
        await page.waitForFunction(() => typeof window.start === 'function');
        const init = await page.evaluate((name) => window.start(name), engine);
        const result = await page.evaluate((id) => window.run(id), fixture.id);
        assert.equal(result.pageCount, fixture.pages);
        assert.equal(result.firstPageMarker, true);
        report.runs.push({
          engine,
          fixture: fixture.id,
          cache: 'cold-browser-context',
          index,
          ...init,
          ...result,
        });
        await context.close();
      }
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      await page.goto(server.origin);
      await page.waitForFunction(() => typeof window.start === 'function');
      await page.evaluate((name) => window.start(name), engine);
      await page.evaluate((id) => window.run(id), fixture.id);
      for (let index = 0; index < 5; index++) {
        const result = await page.evaluate((id) => window.run(id, true), fixture.id);
        assert.equal(result.pageCount, fixture.pages);
        assert.equal(result.firstPageMarker, true);
        report.runs.push({ engine, fixture: fixture.id, cache: 'warm-engine', index, ...result });
      }
      await page.evaluate((id) => window.run(id, false, true), fixture.id);
      const imagePage = fixture.imageEvery ? fixture.imageEvery - 1 : 0;
      await page.evaluate((index) => window.capturePage(index), imagePage);
      await page
        .locator(engine === 'pdfium' ? 'img' : 'canvas')
        .screenshot({ path: path.join(results, 'screenshots', `${engine}-${fixture.id}.png`) });
      await page.evaluate(() => window.closeCurrent());
      const retention = [];
      for (let index = 0; index < 10; index++)
        retention.push(await page.evaluate((id) => window.run(id), fixture.id));
      report.runs.push({ engine, fixture: fixture.id, cache: 'ten-open-close-cycles', retention });
      await context.close();
      await writeFile(path.join(results, 'viewers.json'), `${JSON.stringify(report, null, 2)}\n`);
      const runs = report.runs.filter(
        (r) =>
          r.engine === engine && r.fixture === fixture.id && r.cache !== 'ten-open-close-cycles',
      );
      console.log(
        JSON.stringify({
          engine,
          fixture: fixture.id,
          cold: summarize(
            runs.filter((r) => r.cache.startsWith('cold')).map((r) => r.firstRenderMs),
          ),
          warm: summarize(
            runs.filter((r) => r.cache === 'warm-engine').map((r) => r.firstRenderMs),
          ),
        }),
      );
    }
  }
  report.sizes = {};
  for (const file of ['benchmark.js', 'pdfium.wasm', 'studio.worker.js', 'pdfjs/pdf.worker.mjs']) {
    const bytes = await readFile(path.join(site, file));
    report.sizes[file] = { bytes: bytes.length, gzipBytes: gzipSync(bytes).length };
  }
  report.versions = {
    pdfium: JSON.parse(
      await readFile(path.join(root, 'apps/web/node_modules/@embedpdf/pdfium/package.json')),
    ).version,
    pdfjs: JSON.parse(await readFile(require.resolve('pdfjs-dist/package.json'))).version,
  };
  report.limitations = [
    'Fresh browser contexts with HTTP no-store, not a cold OS cache.',
    'Serial page navigation is an engine workload, not an end-user scroll FPS claim.',
    'JS heap snapshots exclude a complete measurement of native/WASM/GPU memory.',
    'Three cold and five warm samples yield only a rough p95 estimate.',
    'No renderer winner is established without the remaining fidelity and physical-device matrix.',
  ];
  await writeFile(path.join(results, 'viewers.json'), `${JSON.stringify(report, null, 2)}\n`);
  const manifestFile = path.join(root, 'benchmarks/fixtures_manifest.csv');
  let manifest = await readFile(manifestFile, 'utf8');
  manifest = manifest
    .split('\n')
    .map((line) => {
      const fixture = fixtures.find((item) => line.startsWith(`${item.id},`));
      if (!fixture) return line;
      const columns = line.trimEnd().split(',');
      columns.splice(-2, 2, fixture.sha256, `benchmarks/fixtures/generated/${fixture.id}.pdf`);
      return columns.join(',');
    })
    .join('\n');
  await writeFile(manifestFile, manifest);
  await mkdir(path.join(root, 'benchmarks/fixtures/generated'), { recursive: true });
  for (const fixture of fixtures)
    await copyFile(
      path.join(site, 'fixtures', `${fixture.id}.pdf`),
      path.join(root, 'benchmarks/fixtures/generated', `${fixture.id}.pdf`),
    );
} finally {
  clearTimeout(deadline);
  await browser.close();
  await server.close();
}
