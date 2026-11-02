import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { serveBenchmark } from './benchmark-server.mjs';

const output = 'benchmarks/results/2026-11-02/merge-preview-handoff';
const fixture = 'benchmarks/fixtures/generated/large_250_pages.pdf';
const bytes = await readFile(fixture);
await mkdir(output, { recursive: true });
const server = await serveBenchmark('apps/web/out', 4186);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-precise-memory-info'],
});
const report = {
  date: new Date().toISOString(),
  browser: browser.version(),
  fixture,
  inputBytes: bytes.length,
  cycles: [],
  limitations: [
    'Synthetic 250-page desktop input; not a low-memory/mobile or worst-case document bound.',
    'RSS snapshots sum descendant Chrome processes and count shared pages repeatedly; not peak or private memory.',
    'JS heap excludes native WASM, GPU resources and decoded image memory; reclamation need not be immediate.',
    'Benchmark server has no production headers; full browser tests separately exercise Wrangler headers and offline behavior.',
  ],
};
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.addInitScript(() => {
    const urls = new Set();
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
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
        workers += 1;
        let alive = true;
        const terminate = this.terminate.bind(this);
        this.terminate = () => {
          if (alive) workers -= 1;
          alive = false;
          terminate();
        };
      }
    };
    window.previewResources = () => ({
      activeObjectUrls: urls.size,
      activeWorkers: workers,
      usedJSHeapBytes: performance.memory?.usedJSHeapSize ?? null,
    });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.goto(`${server.origin}/pdf/merge/`);
  const snapshot = async () => {
    const rss = spawnSync(
      'python',
      [
        '-c',
        'import psutil,sys; print(sum(p.memory_info().rss for p in psutil.Process(int(sys.argv[1])).children(recursive=True) if p.name().lower().startswith("chrome")))',
        String(process.pid),
      ],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(rss.status, 0, rss.stderr);
    return {
      ...(await page.evaluate(() => window.previewResources())),
      aggregateChromeRssBytes: Number(rss.stdout),
    };
  };
  report.before = await snapshot();
  for (let cycle = 0; cycle < 3; cycle += 1) {
    const start = performance.now();
    await page.locator('input[type=file]').setInputFiles(fixture);
    await page.getByText('Page 1 of 40', { exact: true }).waitFor({ timeout: 120_000 });
    await page.locator('.file-preview img').waitFor();
    const loaded = await snapshot();
    assert(loaded.activeObjectUrls >= 41, 'Expected forty preview pages plus a thumbnail.');
    assert.equal(
      await page.getByRole('group', { name: 'Pages', exact: true }).getByRole('button').count(),
      40,
    );
    if (cycle === 0)
      await page.screenshot({ path: '.bench/merge-preview-250.png', fullPage: true });
    await page.getByRole('button', { name: 'Remove from list', exact: true }).click();
    await page.waitForFunction(() => {
      const resources = window.previewResources();
      return resources.activeObjectUrls === 0 && resources.activeWorkers === 0;
    });
    const cleared = await snapshot();
    await cdp.send('HeapProfiler.collectGarbage');
    const afterForcedGC = await snapshot();
    report.cycles.push({
      cycle: cycle + 1,
      elapsedMs: performance.now() - start,
      loaded,
      cleared,
      afterForcedGC,
    });
  }
  await writeFile(`${output}/resources.json`, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await server.close();
}
