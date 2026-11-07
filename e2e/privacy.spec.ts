import { expect, test } from '@playwright/test';
import {
  createTextPdf,
  expectPageCounts,
  installEgressTrap,
  pdfFile,
  readTrap,
  waitForOfflineCore,
  watchNetwork,
} from './support';

test('processing worker denies network APIs and reset releases document URLs', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const active = new Set<string>();
    (window as unknown as { activeDocumentUrls: Set<string> }).activeDocumentUrls = active;
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (value) => {
      const url = create(value);
      active.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      active.delete(url);
      revoke(url);
    };
  });
  const network = await watchNetwork(context);
  await page.goto('/pdf/merge/');
  const found = page.waitForEvent('worker');
  await page.evaluate(async () => {
    const manifest = await (await fetch('/offline-manifest.json')).json();
    const asset = manifest.packs.find((pack: { id: string }) => pack.id === 'merge-pdf').assets[0];
    const bytes = await (await fetch(asset.url)).arrayBuffer();
    const actual = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      (byte) => byte.toString(16).padStart(2, '0'),
    ).join('');
    if (actual !== asset.sha256) throw new Error('Worker integrity mismatch.');
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    (window as unknown as { proofWorker: Worker; proofUrl: string }).proofWorker = new Worker(url, {
      type: 'module',
    });
    (window as unknown as { proofUrl: string }).proofUrl = url;
  });
  const worker = await found;
  const guard = await worker.evaluate(() => {
    const record: Record<string, boolean> = {};
    for (const key of [
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'WebTransport',
      'importScripts',
      'Worker',
      'SharedWorker',
    ]) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
      record[key] = descriptor?.writable === false && descriptor.configurable === false;
    }
    return record;
  });
  expect(Object.values(guard).every(Boolean)).toBe(true);
  expect(
    await worker.evaluate(async () => {
      try {
        await fetch('/private-network-probe?filename=PRIVATE');
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
  await page.evaluate(() => {
    const proof = window as unknown as { proofWorker: Worker; proofUrl: string };
    proof.proofWorker.terminate();
    URL.revokeObjectURL(proof.proofUrl);
  });
  const first = await createTextPdf(['WORKER-PRIVATE-SENTINEL']);
  await page
    .locator('input[type=file]')
    .setInputFiles([pdfFile('one.pdf', first), pdfFile('two.pdf', first)]);
  await expectPageCounts(page, 2);
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download merged PDF' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { activeDocumentUrls: Set<string> }).activeDocumentUrls.size,
      ),
    )
    .toBe(0);
  expect(network.external).toEqual([]);
});

test('egress harness detects positive controls and service worker rejects outbound requests', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright WebKit on Windows has no service-worker implementation.',
  );
  await installEgressTrap(context);
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("form-action 'none'");
  await waitForOfflineCore(page);
  const sentinel = `CONTROL-${Date.now()}`;
  await page.evaluate(async (marker) => {
    await fetch(`/privacy-canary?name=${marker}`, { method: 'POST', body: marker }).catch(
      () => undefined,
    );
    navigator.sendBeacon(`/beacon-canary?name=${marker}`, marker);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/xhr-canary?name=${marker}`);
    xhr.send(marker);
    const form = document.createElement('form');
    form.action = `/form-canary?name=${marker}`;
    document.body.append(form);
    try {
      form.submit();
    } catch {
      /* CSP blocks form submission. */
    } finally {
      form.remove();
    }
    try {
      const socket = new WebSocket(`wss://example.invalid/${marker}`);
      socket.onerror = () => undefined;
    } catch {
      /* CSP blocks sockets. */
    }
  }, sentinel);
  const trap = await readTrap(page);
  for (const kind of ['fetch', 'beacon', 'xhr', 'xhr-body', 'form', 'websocket'])
    expect(trap.some((item) => item.kind === kind && item.detail.includes(sentinel))).toBe(true);
  // Playwright exposes service workers only in Chromium.
  if (browserName === 'firefox') return;
  const sw = context.serviceWorkers()[0];
  if (!sw) throw new Error('Expected the installed service worker.');
  const result = await sw.evaluate(async () => {
    const blocked = [];
    for (const url of [
      'https://example.invalid/private',
      '/offline-manifest.json?filename=PRIVATE',
    ]) {
      try {
        await fetch(url);
        blocked.push(false);
      } catch {
        blocked.push(true);
      }
    }
    try {
      await fetch('/offline-manifest.json', { method: 'POST', body: 'PRIVATE' });
      blocked.push(false);
    } catch {
      blocked.push(true);
    }
    return blocked;
  });
  expect(result).toEqual([true, true, true]);
});
