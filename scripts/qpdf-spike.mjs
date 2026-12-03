import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { createQpdf, qpdfVersion } from '@mssio/qpdf-wasm';
import { serveBenchmark } from './benchmark-server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const here = path.join(root, '.bench/qpdf');
const site = path.join(here, 'site');
const results = path.resolve(
  process.argv[2] ??
    path.join(root, 'benchmarks/results', new Date().toISOString().replace(/[:.]/g, '-'), 'qpdf'),
);
const rebuildProofPath = process.argv[3] ? path.resolve(process.argv[3]) : null;
await mkdir(path.join(results, 'artifacts'), { recursive: true });
await mkdir(site, { recursive: true });
const require = createRequire(import.meta.url);
const packageRoot = path.dirname(require.resolve('@mssio/qpdf-wasm/package.json'));
const packageInfo = JSON.parse(await readFile(path.join(packageRoot, 'package.json')));
assert.equal(packageInfo.version, '1.1.0');
assert.equal(qpdfVersion, '12.4.2');
await cp(path.join(packageRoot, 'dist'), path.join(site, 'qpdf'), { recursive: true });
const wasm = await readFile(path.join(site, 'qpdf/wasm/qpdf.wasm'));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(wasm), 'b7530183edceab1471f3a36847f2b8a11736434d5ce4e107a93806f16f84b4ab');
const source = await PDFDocument.create();
source.addPage().drawText('KITOLUNE-QPDF-SYNTHETIC-SENTINEL');
source.addPage().drawText('KITOLUNE-QPDF-SYNTHETIC-SECOND-PAGE');
await writeFile(path.join(site, 'input.pdf'), await source.save());
await writeFile(
  path.join(site, 'index.html'),
  '<!doctype html><html lang="en"><title>Kitolune qpdf feasibility harness</title><body><h1>qpdf WASM feasibility test</h1><script type="module" src="/test.js"></script></body></html>',
);
await writeFile(
  path.join(site, 'test.js'),
  `
import { createQpdf, qpdfVersion } from '/qpdf/index.js';
window.runQpdf = async () => {
  const bytes = await (await fetch('/input.pdf')).arrayBuffer();
  const start = performance.now();
  const q = await createQpdf({ wasmUrl: new URL('/qpdf/wasm/qpdf.wasm', location.origin), workers: 1 });
  try {
    const initMs = performance.now() - start;
    const encrypted = await q.encrypt(bytes.slice(0), { userPassword: 'm0-fixture-user', ownerPassword: 'm0-fixture-owner', bits: 256 });
    let wrongPasswordRejected = false;
    try { await q.decrypt(encrypted.output.slice(), { password: 'wrong' }); } catch (e) { wrongPasswordRejected = e.code === 'INVALID_PASSWORD'; }
    const decrypted = await q.decrypt(encrypted.output.slice(), { password: 'm0-fixture-user' });
    const info = await q.info(decrypted.output.slice());
    const malformed = await q.run(['--check', 'broken.pdf'], { files: { 'broken.pdf': new TextEncoder().encode('%PDF-1.7\\nBROKEN') } });
    const toBase64 = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
    return { qpdfVersion, initMs, totalMs: performance.now()-start, wrongPasswordRejected, pages: info.pageCount, malformedRejected: malformed.exitCode === 2, encrypted: toBase64(encrypted.output), decrypted: toBase64(decrypted.output) };
  } finally { q.terminate(); }
};
window.cancelQpdf = async () => {
  const q = await createQpdf({ wasmUrl: new URL('/qpdf/wasm/qpdf.wasm', location.origin) });
  let percent = null;
  try {
    const input = await (await fetch('/input.pdf')).arrayBuffer();
    await q.encrypt(input, { userPassword:'m0-fixture-user', ownerPassword:'m0-fixture-owner', onProgress(value) { percent = value; q.terminate(); } });
    return { cancelled: false, percent };
  } catch (error) { return { cancelled: error.code === 'TERMINATED', percent }; }
  finally { q.terminate(); }
};
await navigator.serviceWorker.register('/sw.js');
`,
);
const assets = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (!file.endsWith('sw.js')) {
      const bytes = await readFile(file);
      const relative = path.relative(site, file).split(path.sep).join('/');
      assets.push({
        url: relative === 'index.html' ? '/' : `/${relative}`,
        bytes: bytes.length,
        sha256: digest(bytes),
        mime: file.endsWith('.wasm')
          ? 'application/wasm'
          : file.endsWith('.js') || file.endsWith('.mjs')
            ? 'text/javascript'
            : 'application/octet-stream',
      });
    }
  }
}
await walk(site);
const manifest = {
  appVersion: 'qpdf-spike-only',
  coreVersion: digest(JSON.stringify(assets)).slice(0, 16),
  coreAssets: assets,
  packs: [{ id: 'merge-pdf', version: 'spike', assets: [] }],
};
await writeFile(
  path.join(site, 'sw.js'),
  `const MANIFEST=${JSON.stringify(manifest)};\n${await readFile(path.join(root, 'packages/offline-manager/src/service-worker.js'), 'utf8')}\nself.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));`,
);
const server = await serveBenchmark(site, 4185);
const browser = await chromium.launch();
const report = {
  date: new Date().toISOString(),
  node: process.version,
  browser: browser.version(),
  package: packageInfo.version,
  qpdfVersion,
  sourceTagObject: 'f27b3f38dce148899e53efad03589060f8b15e1d',
  sourceCommit: '5c774fe36c5398e7472e63a6c7d3f965cd5d84a9',
  wasm: { bytes: wasm.length, sha256: digest(wasm) },
  runs: [],
  network: [],
  limitations: [],
};
const deadline = setTimeout(() => {
  console.error('qpdf feasibility deadline exceeded.');
  process.exit(1);
}, 180000);
try {
  const context = await browser.newContext();
  context.on('request', (request) =>
    report.network.push({ url: request.url(), method: request.method(), body: request.postData() }),
  );
  const page = await context.newPage();
  await page.goto(server.origin);
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return !!window.runQpdf && registration?.active?.state === 'activated';
  });
  await page.reload();
  await page.waitForFunction(() => !!window.runQpdf && !!navigator.serviceWorker.controller);
  for (const offline of [false, true]) {
    if (offline) {
      await context.setOffline(true);
      await page.reload();
      await page.waitForFunction(() => !!window.runQpdf);
    }
    const result = await page.evaluate(() => window.runQpdf());
    assert(result.wrongPasswordRejected && result.malformedRejected && result.pages === 2);
    const encrypted = path.join(
      results,
      'artifacts',
      `qpdf-${offline ? 'offline' : 'online'}-encrypted.pdf`,
    );
    const decrypted = path.join(
      results,
      'artifacts',
      `qpdf-${offline ? 'offline' : 'online'}-decrypted.pdf`,
    );
    await writeFile(encrypted, Buffer.from(result.encrypted, 'base64'));
    await writeFile(decrypted, Buffer.from(result.decrypted, 'base64'));
    const correct = spawnSync('pdfinfo', ['-upw', 'm0-fixture-user', encrypted], {
      encoding: 'utf8',
    });
    const wrong = spawnSync('pdfinfo', ['-upw', 'wrong', encrypted], { encoding: 'utf8' });
    const plain = spawnSync('pdfinfo', [decrypted], { encoding: 'utf8' });
    const text = spawnSync('pdftotext', ['-upw', 'm0-fixture-user', encrypted, '-'], {
      encoding: 'utf8',
    });
    assert.equal(correct.status, 0, correct.stderr);
    assert.match(correct.stdout, /algorithm:AES-256/);
    assert.notEqual(wrong.status, 0);
    assert.equal(plain.status, 0, plain.stderr);
    assert.match(plain.stdout, /Encrypted:\s+no/);
    assert.match(text.stdout, /KITOLUNE-QPDF-SYNTHETIC-SENTINEL/);
    const encryptedSha256 = digest(await readFile(encrypted));
    const decryptedSha256 = digest(await readFile(decrypted));
    if (!offline) {
      const relative = 'benchmarks/fixtures/generated/encrypted_aes256.pdf';
      await mkdir(path.dirname(path.join(root, relative)), { recursive: true });
      await cp(encrypted, path.join(root, relative));
      const manifestPath = path.join(root, 'benchmarks/fixtures_manifest.csv');
      const manifest = await readFile(manifestPath, 'utf8');
      await writeFile(
        manifestPath,
        manifest
          .split('\n')
          .map((line) => {
            if (!line.startsWith('encrypted_aes256,')) return line;
            const columns = line.trimEnd().split(',');
            columns.splice(-2, 2, encryptedSha256, relative);
            return columns.join(',');
          })
          .join('\n'),
      );
    }
    const { encrypted: _enc, decrypted: _dec, ...metrics } = result;
    report.runs.push({
      offline,
      ...metrics,
      encryptedSha256,
      decryptedSha256,
      independent: {
        reader: 'Poppler pdfinfo/pdftotext',
        aes256: true,
        wrongPasswordRejected: true,
        decryptedReopened: true,
        textPreserved: true,
      },
    });
  }
  report.cancellation = await page.evaluate(() => window.cancelQpdf());
  assert(report.cancellation.cancelled);
  assert(
    report.network.every(
      (request) =>
        request.method === 'GET' && new URL(request.url).origin === server.origin && !request.body,
    ),
  );
  report.sourceRebuild = {
    attempted: false,
    verified: false,
    reason: 'No source-rebuild proof was attached to this run.',
  };
  if (rebuildProofPath) {
    const proofBytes = await readFile(rebuildProofPath);
    const proof = JSON.parse(proofBytes);
    assert.equal(proof.schemaVersion, 1);
    assert.equal(proof.passed, true);
    assert.equal(proof.package, packageInfo.version);
    assert.equal(proof.sourceCommit, report.sourceCommit);
    assert.equal(proof.sourceTagObject, report.sourceTagObject);
    assert.equal(proof.rebuilds.length, 2);
    for (const rebuild of proof.rebuilds) {
      const bytes = await readFile(path.resolve(root, rebuild.directory, 'src/wasm/qpdf.wasm'));
      assert.equal(digest(bytes), digest(wasm));
      assert.equal(rebuild.files['qpdf.wasm'].sha256, digest(wasm));
    }
    report.sourceRebuild = {
      attempted: true,
      verified: true,
      rebuilds: 2,
      evidence: path.relative(root, rebuildProofPath),
      evidenceSha256: digest(proofBytes),
    };
  }
  report.gate = 'blocked-for-production';
  report.limitations = [
    report.sourceRebuild.verified
      ? 'Two clean builds match the selected binary; broader security release verification remains incomplete.'
      : 'This runtime run does not attach a source-to-binary rebuild proof.',
    'Only synthetic two-page AES-256 behavior checked. Complex/encrypted corpus and memory limits are not fully validated.',
    'Redaction is unimplemented and not independently verified.',
    'This harness is never included in the application export.',
  ];
} finally {
  clearTimeout(deadline);
  await browser.close();
  await server.close();
  await writeFile(path.join(results, 'qpdf.json'), `${JSON.stringify(report, null, 2)}\n`);
}
const nodeApi = await createQpdf({ inline: true });
try {
  report.nodeVersion = (await nodeApi.run(['--version'])).stdout.trim();
} finally {
  nodeApi.terminate();
}
await writeFile(path.join(results, 'qpdf.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      runs: report.runs,
      cancellation: report.cancellation,
      gate: report.gate,
      sourceRebuild: report.sourceRebuild,
    },
    null,
    2,
  ),
);
