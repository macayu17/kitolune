import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium, webkit } from '@playwright/test';
const origin = 'http://127.0.0.1:4188';
const root = resolve(import.meta.dirname, '../../.bench/category-nli/public');
const fixtures = JSON.parse(await readFile(new URL('./fixtures.json', import.meta.url)));
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' || req.url.includes('?')) throw Error('Static GET only');
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><title>Local classification feasibility</title>');
      return;
    }
    const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, origin).pathname));
    if (!file.startsWith(root + sep)) throw Error('Invalid path');
    res.setHeader(
      'Content-Type',
      { '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' }[
        extname(file)
      ] ?? 'application/octet-stream',
    );
    res.setHeader('Content-Length', (await stat(file)).size);
    res.end(await readFile(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((done) => server.listen(4188, '127.0.0.1', done));
const evidence = {
  model: 'Xenova/nli-deberta-v3-xsmall',
  revision: '2a4f614a701367a02d51389039afc998faeda637',
  runtime: { transformers: '4.3.2', onnxruntime: '1.31.1' },
  browsers: [],
};
try {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    const browser = await engine.launch();
    const result = { name, requests: [], console: [], errors: [], results: [] };
    evidence.browsers.push(result);
    try {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        result.requests.push({ url: request.url(), method: request.method() });
        if (url.origin !== origin || request.method() !== 'GET' || url.search) {
          result.errors.push('Unexpected network request');
          await route.abort();
        } else await route.continue();
      });
      const page = await context.newPage();
      page.on('console', (m) => {
        if (['warning', 'error'].includes(m.type()))
          result.console.push({ type: m.type(), text: m.text() });
      });
      page.on('pageerror', (error) => result.errors.push(String(error)));
      await page.goto(origin);
      const output = await page.evaluate(async (fixtures) => {
        let worker = new Worker('/worker.mjs', { type: 'module' });
        const rows = [];
        let loadMs;
        const request = (target, data) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              target.terminate();
              reject(Error('Inference exceeded 120 seconds'));
            }, 120000);
            target.onerror = (event) => {
              clearTimeout(timer);
              reject(Error(event.message));
            };
            target.onmessage = ({ data }) => {
              if (data.kind === 'loaded') {
                loadMs = data.ms;
                return;
              }
              clearTimeout(timer);
              resolve(data);
            };
            target.postMessage(data);
          });
        try {
          for (const row of fixtures.cases) {
            const actual = await request(worker, {
              text: 'PRIVATE_CATEGORY_MARKER ' + row.text,
              labels: fixtures.labels,
            });
            rows.push({ ...row, ...actual });
          }
          const empty = await request(worker, { text: '', labels: fixtures.labels });
          const oversized = await request(worker, {
            text: 'x'.repeat(801),
            labels: fixtures.labels,
          });
          window.categoryWorker = worker;
          window.categoryRequest = (data) => request(worker, data);
          return { rows, empty, oversized, loadMs };
        } catch (error) {
          worker.terminate();
          throw error;
        }
      }, fixtures);
      result.results = output.rows;
      result.modelLoadMs = output.loadMs;
      assert.equal(output.empty.kind, 'error');
      assert.equal(output.oversized.kind, 'error');
      for (const row of output.rows) {
        assert.equal(row.kind, 'result');
        assert.equal(row.result.labels[0], row.expected);
        assert(
          row.result.scores.every((score) => Number.isFinite(score) && score >= 0 && score <= 1),
        );
      }
      const cancelled = await page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const worker = new Worker('/worker.mjs', { type: 'module' });
            const timeout = setTimeout(() => {
              worker.terminate();
              reject(Error('Cancellation load timeout'));
            }, 120000);
            let sawResult = false;
            worker.onerror = (event) => {
              clearTimeout(timeout);
              worker.terminate();
              reject(Error(event.message));
            };
            worker.onmessage = ({ data }) => {
              if (data.kind === 'loaded') {
                clearTimeout(timeout);
                worker.terminate();
                setTimeout(() => resolve(!sawResult), 250);
              } else if (data.kind === 'result') sawResult = true;
              else if (data.kind === 'error') {
                clearTimeout(timeout);
                worker.terminate();
                reject(Error(data.error));
              }
            };
            worker.postMessage({
              text: 'PRIVATE_CATEGORY_MARKER We booked a flight for our vacation.',
              labels: ['Travel', 'Software'],
            });
          }),
      );
      result.cancelAfterModelLoad = cancelled;
      assert(cancelled);
      await context.setOffline(true);
      const offline = await page.evaluate(async () => {
        try {
          return await window.categoryRequest({
            text: 'PRIVATE_CATEGORY_MARKER We booked a flight for our vacation.',
            labels: ['Travel', 'Software'],
          });
        } finally {
          window.categoryWorker.terminate();
          delete window.categoryWorker;
          delete window.categoryRequest;
        }
      });
      result.warmOffline = offline;
      assert.equal(offline.kind, 'result');
      assert.equal(offline.result.labels[0], 'Travel');
      assert.deepEqual(result.errors, []);
      assert.deepEqual(result.console, []);
      assert(!JSON.stringify(result.requests).includes('PRIVATE_CATEGORY_MARKER'));
    } catch (error) {
      result.errors.push(String(error));
      process.exitCode = 1;
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise((done) => server.close(done));
  await writeFile(
    new URL('./browser-evidence.json', import.meta.url),
    JSON.stringify(evidence, null, 2) + '\n',
  );
  console.log(
    JSON.stringify(
      evidence.browsers.map((b) => ({
        name: b.name,
        correct: b.results.filter((r) => r.result?.labels?.[0] === r.expected).length,
        total: b.results.length,
        loadMs: b.modelLoadMs,
        inferenceMs: b.results.map((r) => r.ms),
        errors: b.errors,
        console: b.console,
      })),
      null,
      2,
    ),
  );
}
