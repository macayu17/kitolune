import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium, webkit } from '@playwright/test';

const root = resolve(import.meta.dirname, '../../.bench/ai-feasibility/public');
const passages = [
  'Purchases can be returned within thirty days for a full refund. A receipt is required.',
  'Employees may work from home on Tuesday and Thursday. Office attendance is required on other weekdays.',
  'The invoice total is 237.45 euros. Payment is due on July 21 by bank transfer.',
  'The launch meeting moved from Friday to Monday. Maya will chair the meeting at 14:00.',
  'Parcels are delivered to France and Canada. Shipping to Japan is currently excluded.',
  'The board rejected the 5000 dollar proposal and approved a budget of 1200 dollars.',
  'Élodie manages the Lyon office. Rina supervises Omar, and Omar supervises Li.',
  'PRIVATE_EMBEDDING_TEST: Account recovery uses a one-time email link. Password reset links expire after fifteen minutes.',
];
const queries = [
  ['How do I get my money back?', 0],
  ['Which days can staff avoid commuting?', 1],
  ['How much must the customer pay?', 2],
  ['When is the launch discussion taking place?', 3],
  ['Can orders be sent to Japan?', 4],
  ['What spending was actually authorized?', 5],
  ['Who is responsible for the Lyon branch?', 6],
  ['How can I regain access to my login?', 7],
  ['When will the password recovery email stop working?', 7],
  ['What proof is needed for a returned purchase?', 0],
  ['Who directly manages Li?', 6],
  ['Which countries receive deliveries?', 4],
];
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') throw new Error('GET only');
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><title>Local embedding evaluation</title>');
      return;
    }
    const name = resolve(
      root,
      `.${decodeURIComponent(new URL(req.url, 'http://localhost').pathname)}`,
    );
    if (!name.startsWith(root + sep)) throw new Error('Invalid path');
    const size = (await stat(name)).size;
    res.setHeader(
      'Content-Type',
      {
        '.mjs': 'application/javascript',
        '.json': 'application/json',
        '.wasm': 'application/wasm',
      }[extname(name)] ?? 'application/octet-stream',
    );
    res.setHeader('Content-Length', size);
    res.end(await readFile(name));
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
});
await new Promise((done) => server.listen(4188, '127.0.0.1', done));
const evidence = {
  model: 'Xenova/all-MiniLM-L6-v2',
  runtime: { transformers: '4.3.2', onnxruntime: '1.31.1', tokenLimit: 256 },
  revision: '751bff37182d3f1213fa05d7196b954e230abad9',
  browsers: [],
};
try {
  for (const [name, engine] of Object.entries({ chromium, webkit })) {
    const browser = await engine.launch();
    const row = { name, requests: [], external: [], console: [], errors: [] };
    evidence.browsers.push(row);
    try {
      const context = await browser.newContext();
      await context.route('**/*', async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        row.requests.push({ url: request.url(), method: request.method() });
        if (url.origin !== 'http://127.0.0.1:4188' || request.method() !== 'GET' || url.search) {
          row.external.push(request.url());
          await route.abort();
        } else await route.continue();
      });
      const page = await context.newPage();
      page.on('pageerror', (e) => row.errors.push(e.message));
      page.on('console', (msg) => {
        if (['error', 'warning'].includes(msg.type())) row.console.push(msg.text());
      });
      await page.goto('http://127.0.0.1:4188/');
      const texts = [
        ...passages,
        ...queries.map(([query]) => query),
        'The cat is sleeping on the sofa.',
        'A feline rests on a couch.',
        'The annual tax filing deadline is April.',
      ];
      row.inference = await page.evaluate(async (texts) => {
        const worker = new Worker('/embedding-worker.mjs', { type: 'module' });
        window.embeddingWorker = worker;
        const messages = [];
        const run = (texts) =>
          new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Inference timed out')), 120000);
            worker.onmessage = ({ data }) => {
              messages.push(data);
              if (data.kind !== 'loaded') {
                clearTimeout(timeout);
                resolve(data);
              }
            };
            worker.postMessage({ id: 1, texts });
          });
        const result = await run(texts);
        const invalid = await run(['']);
        return { result, invalid, loaded: messages.find((data) => data.kind === 'loaded') };
      }, texts);
      const embeddings = row.inference.result.embeddings;
      if (
        !Array.isArray(embeddings) ||
        embeddings.length !== texts.length ||
        embeddings.some((v) => v.length !== 384 || v.some((n) => !Number.isFinite(n)))
      )
        throw new Error('Invalid model output');
      const cosine = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
      row.quality = queries.map(([query, expected], index) => {
        const scores = passages.map((_, i) =>
          cosine(embeddings[passages.length + index], embeddings[i]),
        );
        const actual = scores.indexOf(Math.max(...scores));
        return { query, expected, actual, score: scores[actual], pass: actual === expected };
      });
      const [a, b, c] = embeddings.slice(-3);
      row.similarity = { paraphrase: cosine(a, b), unrelated: cosine(a, c) };
      row.similarity.pass = row.similarity.paraphrase > row.similarity.unrelated + 0.2;
      await context.setOffline(true);
      row.warmOffline = await page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(
              () => reject(new Error('Warm offline inference timed out')),
              30000,
            );
            window.embeddingWorker.onmessage = ({ data }) => {
              if (data.kind !== 'loaded') {
                clearTimeout(timer);
                resolve({ kind: data.kind, dimensions: data.embeddings?.[0]?.length });
              }
            };
            window.embeddingWorker.postMessage({ id: 2, texts: ['A private local search query.'] });
          }),
      );
      await context.setOffline(false);
      row.terminated = await page.evaluate(async () => {
        const worker = window.embeddingWorker;
        let deliveries = 0;
        worker.onmessage = () => deliveries++;
        worker.postMessage({
          id: 3,
          texts: Array(32).fill('Cancellation must drop unfinished local inference.'),
        });
        worker.terminate();
        await new Promise((done) => setTimeout(done, 200));
        return deliveries === 0;
      });
      row.pass =
        row.quality.every((test) => test.pass) &&
        row.similarity.pass &&
        row.warmOffline.kind === 'result' &&
        row.terminated &&
        row.inference.invalid.kind === 'error' &&
        !row.external.length &&
        !row.errors.length &&
        !row.console.length &&
        !JSON.stringify(row.requests).includes('PRIVATE_EMBEDDING_TEST');
      delete row.inference.result.embeddings;
      console.log(
        JSON.stringify({
          browser: name,
          correct: row.quality.filter((test) => test.pass).length,
          total: queries.length,
          similarity: row.similarity,
          warmOffline: row.warmOffline,
          pass: row.pass,
        }),
      );
    } catch (error) {
      row.errors.push(String(error));
      row.pass = false;
      console.error(name, String(error));
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise((done) => server.close(done));
  await writeFile(
    resolve(import.meta.dirname, 'browser-evidence.json'),
    JSON.stringify(evidence, null, 2) + '\n',
  );
}
if (evidence.browsers.some((row) => !row.pass)) process.exitCode = 1;
