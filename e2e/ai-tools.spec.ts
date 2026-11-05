import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  createTextPdf,
  createEncryptedMarkerPdf,
  pdfFile,
  watchNetwork,
  installEgressTrap,
  readTrap,
  waitForOfflineCore,
} from './support';

async function prepare(page: Page, route = 'text-similarity') {
  await page.goto(`/ai/${route}/`);
  await page.getByRole('button', { name: 'Download local AI tools', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Local AI tools are ready.', {
    timeout: 60000,
  });
}

test.describe('real on-device semantic tools', () => {
  test.use({ serviceWorkers: 'block' });
  test('requires an explicit model download, computes real similarity, clears stale output and keeps inputs off the network', async ({
    page,
    context,
  }) => {
    const consoleProblems: string[] = [];
    page.on('console', (message) => {
      if (
        ['error', 'warning'].includes(message.type()) &&
        message.text() !== 'Service Worker registration blocked by Playwright'
      )
        consoleProblems.push(message.text());
    });
    page.on('pageerror', (error) => consoleProblems.push(error.message));
    const network = await watchNetwork(context);
    await installEgressTrap(context);
    await page.goto('/ai/text-similarity/');
    await expect(
      page.getByRole('button', { name: 'Download local AI tools', exact: true }),
    ).toBeEnabled();
    expect(
      network.requests.filter((request) =>
        /\/ai\/(models|runtime|transformers)/.test(
          typeof request === 'string' ? request : JSON.stringify(request),
        ),
      ),
    ).toEqual([]);
    await page
      .getByLabel('First text', { exact: true })
      .fill('PRIVATE_AI_LOCAL A cat is sleeping on a sofa.');
    await page.getByLabel('Second text', { exact: true }).fill('A feline rests on a couch.');
    await expect(page.getByRole('button', { name: 'Compare texts', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Download local AI tools', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Local AI tools are ready.', {
      timeout: 60000,
    });
    await page.getByRole('button', { name: 'Compare texts', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Comparison complete.', {
      timeout: 60000,
    });
    const related = Number(await page.locator('.semantic-score').innerText());
    expect(related).toBeGreaterThan(0.3);
    await page
      .getByLabel('Second text', { exact: true })
      .fill('The annual tax filing deadline is in April.');
    await expect(page.getByRole('region', { name: 'Similarity result' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Compare texts', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Comparison complete.', {
      timeout: 60000,
    });
    expect(Number(await page.locator('.semantic-score').innerText())).toBeLessThan(related - 0.2);
    await page.getByRole('button', { name: 'Remove AI model', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Local AI files removed.');
    await expect(page.getByLabel('First text', { exact: true })).toHaveValue(
      'PRIVATE_AI_LOCAL A cat is sleeping on a sofa.',
    );
    await expect(
      page.getByRole('button', { name: 'Download local AI tools', exact: true }),
    ).toBeEnabled();
    expect(consoleProblems).toEqual([]);
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_AI_LOCAL');
    expect(
      (await readTrap(page)).filter((event) => event.detail.includes('PRIVATE_AI_LOCAL')),
    ).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
      'PRIVATE_AI_LOCAL',
    );
    expect((await new AxeBuilder({ page }).include('.semantic-tool').analyze()).violations).toEqual(
      [],
    );
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
  test('returns original source passages, retains citations and refuses corrupt/empty/encrypted PDF inputs', async ({
    page,
    context,
  }) => {
    const network = await watchNetwork(context);
    await installEgressTrap(context);
    await prepare(page, 'document-search');
    const source =
      'PRIVATE_AI_SOURCE ' +
      'Staff may work from home on Tuesday and Thursday. '.repeat(20) +
      '\n\n' +
      'Purchases can be returned within thirty days for a full refund. A receipt is required. '.repeat(
        20,
      );
    await page.getByLabel('Source text', { exact: true }).fill(source);
    await page.getByLabel('Search query', { exact: true }).fill('How do I get my money back?');
    await page.getByRole('button', { name: 'Search document', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Search complete.', { timeout: 60000 });
    const first = await page.locator('.semantic-results blockquote').first().innerText();
    expect(source).toContain(first);
    expect(first).toContain('refund');
    await page
      .locator('.semantic-tool input[type=file]')
      .setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) });
    await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText('nonempty');
    await expect(page.getByRole('region', { name: 'Search results' })).toHaveCount(0);
    await page.locator('.semantic-tool input[type=file]').setInputFiles({
      name: 'bad.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from([255, 254, 0]),
    });
    await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText('UTF-8');
    await page.locator('.semantic-tool input[type=file]').setInputFiles({
      name: 'large.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(8 * 1024 * 1024 + 1, 32),
    });
    await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText('8 MiB');
    if (await page.evaluate(() => typeof OffscreenCanvas !== 'undefined')) {
      await page
        .locator('.semantic-tool input[type=file]')
        .setInputFiles(
          pdfFile(
            'PRIVATE_AI_PDF.pdf',
            await createTextPdf([
              'Staff work remotely on Tuesday.',
              'Purchases qualify for a full refund within thirty days. A receipt is required.',
            ]),
          ),
        );
      await expect(page.getByRole('status')).toContainText('2 PDF pages', { timeout: 30000 });
      await page.getByRole('button', { name: 'Search document', exact: true }).click();
      await expect(page.getByRole('status')).toContainText('Search complete.', { timeout: 60000 });
      await expect(page.locator('.semantic-citation strong').first()).toHaveText('Page 2');
      await expect(page.locator('.semantic-results blockquote').first()).toContainText('refund');
      await page.locator('.semantic-tool input[type=file]').setInputFiles({
        name: 'bad.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.7\ncorrupt'),
      });
      await expect(page.locator('.semantic-tool').getByRole('alert')).toBeVisible();
      await expect(page.getByRole('region', { name: 'Search results' })).toHaveCount(0);
      await page
        .locator('.semantic-tool input[type=file]')
        .setInputFiles(pdfFile('encrypted.pdf', await createEncryptedMarkerPdf()));
      await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText(
        /encrypted|password/i,
      );
    } else {
      await page
        .locator('.semantic-tool input[type=file]')
        .setInputFiles(pdfFile('unsupported.pdf', await createTextPdf(['An actual text layer.'])));
      await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText(
        'PDF text reading is unavailable',
      );
    }
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toMatch(/PRIVATE_AI_SOURCE|PRIVATE_AI_PDF/);
    expect(
      (await readTrap(page)).filter((event) =>
        /PRIVATE_AI_SOURCE|PRIVATE_AI_PDF/.test(event.detail),
      ),
    ).toEqual([]);
  });
  test('detects a corrupted model cache and offers explicit reinstall', async ({ page }) => {
    await prepare(page);
    await page.evaluate(async () => {
      const manifest = await (await fetch('/offline-manifest.json')).json();
      const pack = manifest.packs.find((pack: { id: string }) => pack.id === 'local-ai');
      const cache = await caches.open(`kitolune-pack-${pack.id}-${pack.version}`);
      await cache.put(
        '/ai/models/Xenova/all-MiniLM-L6-v2/onnx/model_quantized.onnx',
        new Response('corrupted synthetic model'),
      );
    });
    await page.getByLabel('First text', { exact: true }).fill('A cat sleeps.');
    await page.getByLabel('Second text', { exact: true }).fill('A dog runs.');
    await page.getByRole('button', { name: 'Compare texts', exact: true }).click();
    await expect(page.locator('.semantic-tool').getByRole('alert')).toContainText('reinstall');
    await expect(
      page.getByRole('button', { name: 'Download local AI tools', exact: true }),
    ).toBeEnabled();
    await expect(page.getByRole('region', { name: 'Similarity result' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Download local AI tools', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Local AI tools are ready.', {
      timeout: 60000,
    });
    await page.getByRole('button', { name: 'Compare texts', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Comparison complete.', {
      timeout: 60000,
    });
  });
  test('cancels a real AI job without publishing partial results and permits retry', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const NativeWorker = window.Worker;
      Object.defineProperty(window, 'Worker', {
        value: class extends NativeWorker {
          constructor(url: string | URL, options?: WorkerOptions) {
            super(url, options);
            this.addEventListener('message', ({ data }) => {
              if (data?.type === 'progress')
                (window as Window & { aiProgress?: boolean }).aiProgress = true;
            });
          }
        },
      });
    });
    await prepare(page, 'document-search');
    await page
      .getByLabel('Source text', { exact: true })
      .fill(
        'A local team meeting is scheduled on Monday. The budget review happens on Friday. '.repeat(
          700,
        ),
      );
    await page.getByLabel('Search query', { exact: true }).fill('When is the meeting?');
    await page.getByRole('button', { name: 'Search document', exact: true }).click();
    await page.waitForFunction(
      () => (window as Window & { aiProgress?: boolean }).aiProgress,
      undefined,
      { timeout: 60000 },
    );
    await page.getByRole('button', { name: 'Cancel AI action', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Cancelled.');
    await expect(page.getByRole('region', { name: 'Search results' })).toHaveCount(0);
    await page.getByLabel('Source text', { exact: true }).fill('The team meeting is on Monday.');
    await page.getByRole('button', { name: 'Search document', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Search complete.', { timeout: 60000 });
    await expect(page.locator('.semantic-results blockquote')).toContainText('Monday');
  });
});

test('an explicitly installed AI model runs after a cold offline page reload', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit service-worker offline behavior remains unsupported in this harness.',
  );
  await prepare(page);
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('status')).toContainText('Local AI tools are ready.', {
      timeout: 30000,
    });
    await page.getByLabel('First text', { exact: true }).fill('The cat sleeps on a couch.');
    await page.getByLabel('Second text', { exact: true }).fill('A feline rests on the sofa.');
    await page.getByRole('button', { name: 'Compare texts', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Comparison complete.', {
      timeout: 60000,
    });
    expect(Number(await page.locator('.semantic-score').innerText())).toBeGreaterThan(0.4);
  } finally {
    await context.setOffline(false);
  }
});
