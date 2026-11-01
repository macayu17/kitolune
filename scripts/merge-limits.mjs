import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { serveBenchmark } from './benchmark-server.mjs';

const root = process.cwd();
const here = path.join(root, '.bench/limits');
const results = path.join(root, 'benchmarks/results/2026-11-01');
await mkdir(here, { recursive: true });
await mkdir(path.join(results, 'artifacts'), { recursive: true });
await build({
  entryPoints: ['packages/testing-fixtures/src/synthetic-pdf.ts'],
  outfile: path.join(here, 'fixtures.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});
const { createLargeRasterPdf } = await import(pathToFileURL(path.join(here, 'fixtures.mjs')).href);
const bytes = await createLargeRasterPdf();
assert(bytes.length < 32 * 1024 * 1024 && bytes.length > 31 * 1024 * 1024);
const inputA = path.join(here, 'large-a.pdf');
const inputB = path.join(here, 'large-b.pdf');
await writeFile(inputA, bytes);
await writeFile(inputB, bytes);
const server = await serveBenchmark(path.join(root, 'apps/web/out'), 4186);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-precise-memory-info'],
});
const report = {
  date: new Date().toISOString(),
  browser: browser.version(),
  fixture: 'One uncompressed 3340x3340 RGB raster and searchable text per input.',
  files: 2,
  inputBytesEach: bytes.length,
  totalInputBytes: bytes.length * 2,
  limitations: [
    'Desktop Windows, 16 GB RAM. No low-memory or physical mobile claim.',
    'Sampled sum of descendant Chrome process RSS counts shared pages per process; it is not a precise private-memory bound.',
  ],
};
const rssFile = path.join(here, 'rss.json');
const monitor = spawn(
  'python',
  [
    '-c',
    `import psutil,time,json,sys,os
root=psutil.Process(int(sys.argv[1])); peak=0; samples=0
while root.is_running():
 try:
  total=sum(p.memory_info().rss for p in root.children(recursive=True) if p.name().lower().startswith('chrome'))
  peak=max(peak,total); samples+=1
  with open(sys.argv[2]+'.tmp','w') as f: json.dump({'peakAggregateChromeRssBytes':peak,'samples':samples},f)
  os.replace(sys.argv[2]+'.tmp',sys.argv[2])
  if samples==1: print('ready',flush=True)
  time.sleep(0.05)
 except (psutil.NoSuchProcess,psutil.AccessDenied): pass
`,
    String(process.pid),
    rssFile,
  ],
  { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
);
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Memory sampler did not start.')), 10_000);
    monitor.stdout.once('data', () => {
      clearTimeout(timer);
      resolve();
    });
    monitor.once('error', reject);
    monitor.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Memory sampler exited ${code}.`));
    });
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${server.origin}/pdf/merge/`);
  const before = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
  const start = performance.now();
  await page.locator('input[type=file]').setInputFiles([inputA, inputB]);
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).waitFor();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('button')].some(
      (button) => button.textContent.trim() === 'Merge PDFs' && !button.disabled,
    ),
  );
  report.inspectAndTransferMs = performance.now() - start;
  const mergeStart = performance.now();
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download merged PDF' });
  await link.waitFor({ timeout: 120000 });
  report.mergeMs = performance.now() - mergeStart;
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const file = path.join(results, 'artifacts/large-merged.pdf');
  await download.saveAs(file);
  const info = spawnSync('pdfinfo', [file], { encoding: 'utf8' });
  const text = spawnSync('pdftotext', [file, '-'], { encoding: 'utf8' });
  assert.equal(info.status, 0, info.stderr);
  assert.match(info.stdout, /Pages:\s+2/);
  assert.equal(text.stdout.match(/KITOLUNE-LARGE-RASTER-SYNTHETIC/g)?.length, 2);
  report.outputBytes = (await readFile(file)).length;
  report.independentPageCount = Number(info.stdout.match(/Pages:\s+(\d+)/)[1]);
  report.textPreserved = true;
  report.mainThreadJsHeapBefore = before;
  report.mainThreadJsHeapAfter = await page.evaluate(
    () => performance.memory?.usedJSHeapSize ?? null,
  );
  report.memory = JSON.parse(await readFile(rssFile, 'utf8'));
  report.pass = true;
} finally {
  monitor.kill();
  await browser.close();
  await server.close();
  await writeFile(path.join(results, 'merge-limits.json'), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
