// Serves apps/web/out with the local Workers static-assets runtime (wrangler dev) and checks routing.
// This is local runtime evidence, not deployed Cloudflare behavior.
import { spawn, execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8798;
const base = `http://127.0.0.1:${PORT}`;
const engineAssets = JSON.parse(await readFile(path.join(root, 'apps/web/out/engine-assets.json')));

const child = spawn(
  `pnpm exec wrangler dev --ip 127.0.0.1 --port ${PORT} --persist-to .bench/routing-state --log-level warn`,
  {
    cwd: root,
    shell: true,
    // A separate process group lets stop() reach wrangler, not only the shell around it.
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' },
  },
);
let log = '';
child.stdout.on('data', (chunk) => (log += chunk));
child.stderr.on('data', (chunk) => (log += chunk));

function stop() {
  if (process.platform === 'win32') {
    try {
      execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' });
    } catch {
      // already exited
    }
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // already exited
    }
  }
}

async function waitForServer() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`wrangler dev did not start:\n${log}`);
}

const checks = [
  { path: '/', status: 200, type: 'text/html' },
  { path: '/pdf/merge/', status: 200, type: 'text/html', body: 'Merge PDF' },
  { path: '/pdf/merge', status: [307, 308], location: '/pdf/merge/' },
  { path: '/pdf/studio/', status: 200, type: 'text/html' },
  { path: '/pdf/split/', status: 200, type: 'text/html', body: 'Split PDF' },
  { path: '/pdf/rotate/', status: 200, type: 'text/html', body: 'Rotate PDF' },
  { path: '/pdf/extract/', status: 200, type: 'text/html', body: 'Extract pages' },
  { path: '/pdf/delete-pages/', status: 200, type: 'text/html', body: 'Delete pages' },
  { path: '/pdf/reorder/', status: 200, type: 'text/html', body: 'Reorder pages' },
  { path: '/pdf/reverse-pdf-pages/', status: 200, type: 'text/html', body: 'Reverse pages' },
  { path: '/pdf/duplicate-pdf-pages/', status: 200, type: 'text/html', body: 'Duplicate pages' },
  { path: '/pdf/images-to-pdf/', status: 200, type: 'text/html', body: 'Images to PDF' },
  { path: '/pdf/watermark/', status: 200, type: 'text/html', body: 'Watermark PDF' },
  { path: '/pdf/page-numbers/', status: 200, type: 'text/html', body: 'Page numbers' },
  { path: '/pdf/pdf-to-images/', status: 200, type: 'text/html', body: 'PDF to images' },
  { path: '/pdf/extract-text/', status: 200, type: 'text/html', body: 'Extract text' },
  { path: '/pdf/crop-pdf/', status: 200, type: 'text/html', body: 'Crop PDF' },
  { path: '/pdf/resize-pdf/', status: 200, type: 'text/html', body: 'Resize PDF' },
  { path: '/pdf/flip-pdf/', status: 200, type: 'text/html', body: 'Flip PDF' },
  { path: '/pdf/split-pdf-in-half/', status: 200, type: 'text/html', body: 'Split in half' },
  { path: '/pdf/n-up-pdf/', status: 200, type: 'text/html', body: 'Pages per sheet' },
  {
    path: '/pdf/pdf-headers-footers/',
    status: 200,
    type: 'text/html',
    body: 'Headers and footers',
  },
  { path: '/pdf/pdf-bates-numbering/', status: 200, type: 'text/html', body: 'Bates numbering' },
  { path: '/pdf/text-to-pdf/', status: 200, type: 'text/html', body: 'Text to PDF' },
  { path: '/privacy/', status: 200, type: 'text/html' },
  { path: '/offline/', status: 200, type: 'text/html' },
  { path: '/pdf/encrypt-pdf/', status: 404, body: 'Page not found' },
  { path: '/does-not-exist/', status: 404, body: 'Page not found' },
  { path: '/sw.js', status: 200, type: 'javascript' },
  {
    path: engineAssets.mergeWorker,
    status: 200,
    type: 'javascript',
    header: 'content-security-policy',
  },
  {
    path: engineAssets.studioWorker,
    status: 200,
    type: 'javascript',
    header: 'content-security-policy',
  },
  { path: engineAssets.wasm, status: 200, type: 'application/wasm' },
  { path: '/offline-manifest.json', status: 200, type: 'application/json' },
];

const results = [];
try {
  await waitForServer();
  for (const check of checks) {
    const response = await fetch(`${base}${check.path}`, { redirect: 'manual' });
    const text = check.body ? await response.text() : '';
    const expected = Array.isArray(check.status) ? check.status : [check.status];
    const problems = [];
    if (!expected.includes(response.status))
      problems.push(`status ${response.status}, expected ${expected.join('/')}`);
    if (check.type && !(response.headers.get('content-type') ?? '').includes(check.type)) {
      problems.push(`content-type ${response.headers.get('content-type')}`);
    }
    if (check.location && !(response.headers.get('location') ?? '').endsWith(check.location)) {
      problems.push(`location ${response.headers.get('location')}`);
    }
    if (check.body && !text.includes(check.body)) problems.push(`body lacks "${check.body}"`);
    if (check.header && !response.headers.get(check.header))
      problems.push(`missing ${check.header} header`);
    results.push({
      path: check.path,
      status: response.status,
      ok: problems.length === 0,
      problems,
    });
  }
  const csp = (await fetch(`${base}/`)).headers.get('content-security-policy');
  const protectedScripts =
    Boolean(csp?.includes("form-action 'none'")) &&
    !/script-src[^;]*'unsafe-inline'/.test(csp ?? '');
  results.push({
    path: '/ (CSP from _headers)',
    status: csp ? 'present' : 'absent',
    ok: protectedScripts,
    problems: protectedScripts ? [] : ['missing form protection or unsafe inline script policy'],
  });
} finally {
  stop();
}

for (const result of results) {
  console.log(
    `${result.ok ? 'PASS' : 'FAIL'} ${result.path} -> ${result.status}${result.problems.length ? ` (${result.problems.join('; ')})` : ''}`,
  );
}
if (results.some((result) => !result.ok)) process.exit(1);
console.log('Local Workers static-assets routing check passed.');
process.exit(0);
