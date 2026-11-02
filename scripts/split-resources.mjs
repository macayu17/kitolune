import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';
import { PDFDocument } from 'pdf-lib';
import { chromium } from '@playwright/test';
import { serveBenchmark } from './benchmark-server.mjs';

const temp = path.resolve('.bench/split-resources');
const output =
  process.argv[2] ??
  `benchmarks/results/${new Date().toISOString().replace(/[:.]/g, '-')}/split-resources`;
await mkdir(temp, { recursive: true });
await mkdir(output, { recursive: true });
await build({
  entryPoints: ['packages/testing-fixtures/src/synthetic-pdf.ts'],
  outfile: path.join(temp, 'fixtures.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
});
const { createLargeRasterPdf } = await import(pathToFileURL(path.join(temp, 'fixtures.mjs')).href);
const thousand = await PDFDocument.create();
for (let i = 1; i <= 1000; i++)
  thousand.addPage().drawText(`SPLIT-LIMIT-PAGE-${i}`, { x: 50, y: 700 });
const heavySource = await PDFDocument.load(await createLargeRasterPdf());
const heavy = await PDFDocument.create();
for (const page of await heavy.copyPages(heavySource, [0, 0, 0])) heavy.addPage(page);
const smallPath = path.join(temp, '1000-pages.pdf');
const heavyPath = path.join(temp, 'shared-image-three-pages.pdf');
await writeFile(smallPath, await thousand.save());
const heavyBytes = await heavy.save({ useObjectStreams: false });
assert(heavyBytes.length < 32 * 1024 * 1024 && heavyBytes.length > 31 * 1024 * 1024);
await writeFile(heavyPath, heavyBytes);
const server = await serveBenchmark('apps/web/out', 4191);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-precise-memory-info'],
});
const rssPath = path.join(temp, 'rss.json');
const monitor = spawn(
  'python',
  [
    '-c',
    `import psutil,time,json,sys,os
root=psutil.Process(int(sys.argv[1])); peak=0; count=0
while root.is_running():
 try:
  total=sum(p.memory_info().rss for p in root.children(recursive=True) if p.name().lower().startswith('chrome'))
  peak=max(peak,total); count+=1
  with open(sys.argv[2]+'.tmp','w') as f: json.dump({'peakAggregateChromeRssBytes':peak,'samples':count},f)
  os.replace(sys.argv[2]+'.tmp',sys.argv[2])
  if count==1: print('ready',flush=True)
  time.sleep(0.05)
 except (psutil.NoSuchProcess,psutil.AccessDenied): pass`,
    String(process.pid),
    rssPath,
  ],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
);
const report = {
  date: new Date().toISOString(),
  browser: browser.version(),
  heavyInputBytes: heavyBytes.length,
  cases: [],
  limitations: [
    'Windows desktop synthetic documents, not a mobile/worst-case bound.',
    'Aggregate process RSS counts shared pages repeatedly; 50 ms samples can miss transient peaks.',
    'JS heap excludes GPU/native memory. Forced GC is test instrumentation.',
    'Elapsed time includes downloads and independent validation; host workloads are not controlled.',
    'Benchmark server lacks production headers; Wrangler browser suite tests CSP and offline separately.',
  ],
};
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Memory sampler did not start.')), 10_000);
    monitor.stdout.once('data', () => {
      clearTimeout(timeout);
      resolve();
    });
    monitor.once('error', reject);
    monitor.once('exit', (code) => reject(new Error(`Sampler exited ${code}.`)));
  });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(() => {
    const urls = new Set();
    const create = URL.createObjectURL.bind(URL),
      revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      urls.delete(url);
      revoke(url);
    };
    const NativeWorker = window.Worker;
    let workers = 0;
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        super(url, options);
        workers++;
        let alive = true;
        const terminate = this.terminate.bind(this);
        this.terminate = () => {
          if (alive) workers--;
          alive = false;
          terminate();
        };
      }
    };
    window.splitResources = () => ({
      objectUrls: urls.size,
      workers,
      usedJSHeapBytes: performance.memory?.usedJSHeapSize ?? null,
    });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.goto(`${server.origin}/pdf/split/`);
  report.before = await page.evaluate(() => window.splitResources());
  for (const scenario of [
    { name: '1000-pages-100-outputs', file: smallPath, count: 1000, every: '10', outputs: 100 },
    { name: 'near-32-MiB-two-outputs', file: heavyPath, count: 3, ranges: '1,2', outputs: 2 },
    { name: 'output-cap-refusal', file: heavyPath, count: 3, fail: true },
  ]) {
    await page.locator('input[type=file]').setInputFiles(scenario.file);
    await page
      .getByRole('status')
      .filter({ hasText: `${scenario.count} pages ready` })
      .waitFor();
    if (scenario.every) {
      await page.getByRole('radio', { name: 'Every N pages', exact: true }).check();
      await page.getByLabel('Pages per PDF', { exact: true }).fill(scenario.every);
    }
    if (scenario.ranges) {
      await page.getByRole('radio', { name: 'Custom ranges', exact: true }).check();
      await page.getByLabel('Page ranges', { exact: true }).fill(scenario.ranges);
    }
    const list = page.getByRole('list', { name: 'Planned outputs' });
    await list.focus();
    await list.press('End');
    if (scenario.outputs === 100)
      await page.waitForFunction(() => {
        const list = document.querySelector('ol[aria-label="Planned outputs"]');
        return document.activeElement === list && list.scrollTop > 0;
      });
    const start = performance.now();
    await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
    let zipInfo = null;
    if (scenario.fail) {
      await page
        .getByRole('main')
        .getByRole('alert')
        .filter({ hasText: '64 MiB' })
        .waitFor({ timeout: 120_000 });
      assert.equal(await page.getByRole('link', { name: /Download split/ }).count(), 0);
    } else {
      const link = page.getByRole('link', { name: 'Download split ZIP' });
      await link.waitFor({ timeout: 120_000 });
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
      const zipPath = path.join(temp, `${scenario.name}.zip`);
      await download.saveAs(zipPath);
      const checked = spawnSync(
        'python',
        [
          '-c',
          `import zipfile,sys,json,subprocess,pathlib
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 names=z.namelist(); assert len(names)==int(sys.argv[2])
 details=[]
 for index in sorted(set([0,len(names)-1])):
  p=pathlib.Path(sys.argv[1]).with_suffix('.'+str(index)+'.pdf'); p.write_bytes(z.read(names[index]))
  info=subprocess.check_output(['pdfinfo',str(p)],text=True)
  text=subprocess.check_output(['pdftotext',str(p),'-'],text=True)
  assert ('SPLIT-LIMIT-PAGE-' in text) or ('KITOLUNE-LARGE-RASTER-SYNTHETIC' in text)
  details.append({'entry':names[index],'pdfinfo':info,'text':text})
 print(json.dumps({'entries':len(names),'bytes':pathlib.Path(sys.argv[1]).stat().st_size,'independentFirstLast':details}))`,
          zipPath,
          String(scenario.outputs),
        ],
        { encoding: 'utf8', windowsHide: true },
      );
      assert.equal(checked.status, 0, checked.stderr);
      zipInfo = JSON.parse(checked.stdout);
    }
    const elapsedMs = performance.now() - start;
    const ready = await page.evaluate(() => window.splitResources());
    assert.equal(ready.workers, 0);
    assert.equal(ready.objectUrls, scenario.fail ? 0 : 1);
    await page.getByRole('button', { name: 'Remove from list' }).click();
    if (!scenario.fail)
      await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await cdp.send('HeapProfiler.collectGarbage');
    const cleared = await page.evaluate(() => window.splitResources());
    assert.equal(cleared.workers, 0);
    assert.equal(cleared.objectUrls, 0);
    report.cases.push({ name: scenario.name, elapsedMs, ready, cleared, zipInfo });
  }
  report.memory = JSON.parse(await readFile(rssPath, 'utf8'));
  await writeFile(path.join(output, 'resources.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  monitor.kill();
  await browser.close();
  await server.close();
}
