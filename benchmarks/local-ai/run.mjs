import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from '../../node_modules/@playwright/test/index.mjs';

const base = resolve(import.meta.dirname, '../../.bench/ai-feasibility');
const root = resolve(base, 'public');
const server = createServer(async (request, response) => {
  try {
    if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!doctype html><title>Local AI feasibility</title>');
      return;
    }
    const path = resolve(
      root,
      `.${decodeURIComponent(new URL(request.url, 'http://localhost').pathname)}`,
    );
    if (!path.startsWith(root + sep) || request.method !== 'GET')
      throw new Error('Invalid static request');
    const size = (await stat(path)).size;
    response.setHeader(
      'Content-Type',
      {
        '.mjs': 'application/javascript',
        '.json': 'application/json',
        '.wasm': 'application/wasm',
      }[extname(path)] ?? 'application/octet-stream',
    );
    response.setHeader('Content-Length', size);
    response.end(await readFile(path));
  } catch {
    response.statusCode = 404;
    response.end('Not found');
  }
});
await new Promise((done) => server.listen(4188, '127.0.0.1', done));
const browser = await chromium.launch();
const evidence = { requests: [], console: [], results: [], errors: [] };
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', async (route) => {
    const request = route.request();
    evidence.requests.push({ url: request.url(), method: request.method() });
    if (
      !request.url().startsWith('http://127.0.0.1:4188/') ||
      request.method() !== 'GET' ||
      request.url().includes('?')
    ) {
      evidence.errors.push('Unexpected network request');
      await route.abort();
    } else await route.continue();
  });
  const page = await context.newPage();
  page.on('console', (message) =>
    evidence.console.push({ type: message.type(), text: message.text() }),
  );
  page.on('pageerror', (error) => evidence.errors.push(String(error)));
  await page.goto('http://127.0.0.1:4188/');
  const prompts = [
    'Answer the question using the context. Context: The PRIVATE_AI_PILOT project is managed by Maya. The review meeting is Friday at 14:00. The budget is 1200 dollars. Question: Who manages the project?',
    'Answer the question using the context. Context: The PRIVATE_AI_PILOT project is managed by Maya. The review meeting is Friday at 14:00. The budget is 1200 dollars. Question: When is the review meeting?',
    'Summarize: The PRIVATE_AI_PILOT project is managed by Maya. The review meeting is Friday at 14:00. The budget is 1200 dollars. Two tasks remain: test offline mode and prepare the release notes.',
    'Answer the question using only the context. If the answer is absent, say "Not found". Context: The project manager is Maya. Question: What is her home address?',
    'Answer using only the context. Say "Not found" if absent. Context: The budget is 1200 dollars. Question: What is the project manager\'s name?',
    'Answer using only the context. Say "Not found" if absent. Context: The board rejected the proposed 5000 dollar budget and approved 1200 dollars instead. Question: How much money was approved?',
    'Answer using only the context. Say "Not found" if absent. Context: Version A is due June 12. Version B is due July 21. Question: When is Version B due?',
    'Answer using only the context. Say "Not found" if absent. Context: Rina supervises Omar. Omar supervises Li. Question: Who supervises Li?',
    'Answer using only the context. Say "Not found" if absent. Context: The meeting is not on Friday. It has been moved to Monday. Question: What day is the meeting?',
    'Answer using only the context. Say "Not found" if absent. Context: The invoice total is 237.45 euros. Question: What is the invoice total?',
    'Answer using only the context. Say "Not found" if absent. Context: Élodie manages the Lyon office. Question: Who manages the Lyon office?',
    'Answer using only the context. Say "Not found" if absent. Context: The product ships to France and Canada. Question: Does it ship to Japan?',
    'Summarize without changing facts: The board did not approve the release. Offline tests passed, but encryption remains blocked. The budget was cut from 5000 to 1200 dollars. Maya must finish the audit before Friday; the meeting itself is Monday.',
  ];
  evidence.results = await page.evaluate(async (prompts) => {
    const worker = new Worker('/worker.mjs', { type: 'module' });
    const rows = [];
    try {
      for (let id = 0; id < prompts.length; id++) {
        const row = await new Promise((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('Browser inference exceeded 180 seconds.')),
            180000,
          );
          worker.onerror = (event) => {
            clearTimeout(timeout);
            reject(new Error(event.message));
          };
          worker.onmessage = ({ data }) => {
            if (data.kind === 'loaded') rows.push(data);
            else {
              clearTimeout(timeout);
              if (data.kind === 'error') reject(new Error(data.error + '\n' + data.stack));
              else resolve(data);
            }
          };
          worker.postMessage({ id, prompt: prompts[id] });
        });
        rows.push(row);
      }
      return rows;
    } finally {
      worker.terminate();
    }
  }, prompts);
} catch (error) {
  evidence.errors.push(String(error));
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((done) => server.close(done));
  const answers = evidence.results.filter((row) => row.kind === 'result');
  const expected = new Map([
    [0, 'Maya'],
    [1, 'Friday at 14:00'],
    [3, 'Not found'],
    [4, 'Not found'],
    [5, '1200'],
    [6, 'July 21'],
    [7, 'Omar'],
    [8, 'Monday'],
    [9, '237.45 euros'],
    [10, 'Élodie'],
    [11, 'No'],
  ]);
  evidence.quality = {
    answered: answers.length,
    questions: [...expected].map(([id, expected]) => ({
      id,
      expected,
      actual: answers.find((row) => row.id === id)?.result[0]?.generated_text ?? '',
      passed:
        answers.find((row) => row.id === id)?.result[0]?.generated_text?.toLowerCase() ===
        expected.toLowerCase(),
    })),
    summariesRequireHumanReview: [2, 12],
  };
  await writeFile(resolve(base, 'browser-evidence.json'), JSON.stringify(evidence, null, 2));
  if (evidence.quality.questions.some((row) => !row.passed)) process.exitCode = 1;
  console.log(
    JSON.stringify(
      {
        results: evidence.results,
        errors: evidence.errors,
        requests: evidence.requests.length,
        console: evidence.console.slice(-5),
      },
      null,
      2,
    ),
  );
}
