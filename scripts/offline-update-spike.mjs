/* global MANIFEST */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';

const template = await readFile('packages/offline-manager/src/service-worker.js', 'utf8');
const successful = process.argv.includes('--successful');
const content = new Map([
  ['/probe.html', '<!doctype html><title>Synthetic offline update probe</title>ACTIVE-SHELL'],
  ['/merge.js', 'SYNTHETIC-SHARED-PACK'],
  ['/merge-v2.js', 'SYNTHETIC-UPDATED-PACK'],
]);
const asset = (url) => {
  const bytes = Buffer.from(content.get(url));
  return { url, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
};
const manifest = {
  coreVersion: 'a'.repeat(16),
  coreAssets: [asset('/probe.html')],
  packs: [{ id: 'merge-pdf', version: 'c'.repeat(16), assets: [asset('/merge.js')] }],
};
let failing = false;
const server = createServer((request, response) => {
  response.setHeader('cache-control', 'no-store');
  if (request.url === '/sw.js') {
    const next = failing
      ? successful
        ? {
            ...manifest,
            coreVersion: 'b'.repeat(16),
            coreAssets: [asset('/probe.html')],
            packs: [{ id: 'merge-pdf', version: 'd'.repeat(16), assets: [asset('/merge-v2.js')] }],
          }
        : {
            ...manifest,
            coreVersion: 'b'.repeat(16),
            coreAssets: [...manifest.coreAssets, { ...asset('/probe.html'), url: '/missing.js' }],
          }
      : manifest;
    response.setHeader('content-type', 'text/javascript');
    response.end(`const MANIFEST=${JSON.stringify(next)};\n${template}`);
  } else if (content.has(request.url)) {
    response.setHeader(
      'content-type',
      request.url.endsWith('.html') ? 'text/html' : 'text/javascript',
    );
    response.end(content.get(request.url));
  } else {
    response.writeHead(503);
    response.end('Synthetic interrupted update');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const report = {
  date: new Date().toISOString(),
  scenario: successful
    ? 'Successful waiting-worker update with two old tabs, changed shell/pack and offline reopening.'
    : 'Real service-worker lifecycle with synthetic shell/pack and a 503 update asset.',
  serviceWorkerSourceSha256: createHash('sha256').update(template).digest('hex'),
  browsers: [],
};
try {
  for (const channel of ['chrome', 'msedge']) {
    failing = false;
    content.set(
      '/probe.html',
      '<!doctype html><title>Synthetic offline update probe</title>ACTIVE-SHELL',
    );
    const browser = await chromium.launch({ channel });
    try {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto(`${origin}/probe.html`);
      await page.evaluate(async () => {
        await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        await navigator.serviceWorker.ready;
      });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      if (successful) {
        const second = await context.newPage();
        await second.goto(`${origin}/probe.html`);
        content.set(
          '/probe.html',
          '<!doctype html><title>Updated synthetic offline probe</title>UPDATED-SHELL',
        );
        failing = true;
        const newWorker = context.waitForEvent('serviceworker');
        await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
        const waiting = await newWorker;
        await page.waitForFunction(
          async () => !!(await navigator.serviceWorker.getRegistration()).waiting,
        );
        for (const tab of [page, second]) {
          assert.match(await tab.content(), /ACTIVE-SHELL/);
          assert.equal(
            await tab.evaluate(
              async () => (await (await fetch('/offline-manifest.json')).json()).coreVersion,
            ),
            'a'.repeat(16),
          );
          assert.equal(
            await tab.evaluate(async () => (await fetch('/merge.js')).text()),
            'SYNTHETIC-SHARED-PACK',
          );
        }
        assert.equal(await waiting.evaluate(() => MANIFEST.coreVersion), 'b'.repeat(16));
        const activated = waiting.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const timeout = setTimeout(
                () => reject(new Error('Waiting worker did not activate.')),
                30_000,
              );
              self.addEventListener(
                'activate',
                () => {
                  clearTimeout(timeout);
                  resolve(true);
                },
                { once: true },
              );
            }),
        );
        await page.close();
        assert(
          await second.evaluate(
            async () => !!(await navigator.serviceWorker.getRegistration()).waiting,
          ),
        );
        await second.close();
        await activated;
        await context.setOffline(true);
        const reopened = await context.newPage();
        await reopened.goto(`${origin}/probe.html`);
        assert.match(await reopened.content(), /UPDATED-SHELL/);
        assert.equal(
          await reopened.evaluate(
            async () => (await (await fetch('/offline-manifest.json')).json()).coreVersion,
          ),
          'b'.repeat(16),
        );
        assert.equal(
          await reopened.evaluate(async () => (await fetch('/merge-v2.js')).text()),
          'SYNTHETIC-UPDATED-PACK',
        );
        report.browsers.push({
          channel,
          version: browser.version(),
          oldTabsKeepOldManifestAndPack: true,
          remainsWaitingWithOneOldTab: true,
          activatedAfterBothClosed: true,
          reopenedOfflineWithNewShellAndPack: true,
        });
        continue;
      }
      failing = true;
      const state = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        const controller = navigator.serviceWorker.controller;
        const failed = new Promise((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('Update did not fail within 30 seconds.')),
            30_000,
          );
          registration.addEventListener(
            'updatefound',
            () => {
              const worker = registration.installing;
              worker.addEventListener('statechange', () => {
                if (worker.state === 'redundant') {
                  clearTimeout(timeout);
                  resolve(true);
                }
              });
            },
            { once: true },
          );
        });
        await registration.update();
        await failed;
        return {
          caches: await caches.keys(),
          controllerUnchanged: navigator.serviceWorker.controller === controller,
          waiting: !!registration.waiting,
        };
      });
      assert(state.controllerUnchanged);
      assert.equal(state.waiting, false);
      assert.deepEqual(
        state.caches.sort(),
        [`kitolune-core-${'a'.repeat(16)}`, `kitolune-pack-merge-pdf-${'c'.repeat(16)}`].sort(),
      );
      await context.setOffline(true);
      await page.reload();
      assert.match(await page.content(), /ACTIVE-SHELL/);
      assert.equal(
        await page.evaluate(async () => (await fetch('/merge.js')).text()),
        'SYNTHETIC-SHARED-PACK',
      );
      report.browsers.push({
        channel,
        version: browser.version(),
        ...state,
        offlineShellPreserved: true,
        offlineSharedPackPreserved: true,
      });
    } finally {
      await browser.close();
    }
  }
  const output = 'benchmarks/results/2026-11-02/offline-update';
  await mkdir(output, { recursive: true });
  await writeFile(
    `${output}/${successful ? 'successful-waiting' : 'failed-install'}.json`,
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report));
} finally {
  await new Promise((resolve) => server.close(resolve));
}
