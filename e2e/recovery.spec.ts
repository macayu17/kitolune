import { expect, test } from '@playwright/test';
import { createTextPdf, expectPageCounts, pdfFile, waitForOfflineCore } from './support';

test('home picker hands local files to merge offline where supported', async ({
  page,
  context,
  browserName,
}) => {
  await page.goto('/');
  if (browserName !== 'webkit') {
    await waitForOfflineCore(page);
    await context.setOffline(true);
  }
  await page
    .locator('input[type=file]')
    .setInputFiles([
      pdfFile('home-a.pdf', await createTextPdf(['HOME-A'])),
      pdfFile('home-b.pdf', await createTextPdf(['HOME-B'])),
    ]);
  await page
    .getByLabel('Suggested tools')
    .getByRole('button', { name: 'Merge PDF', exact: true })
    .click();
  await expect(page).toHaveURL(/\/pdf\/merge\/$/);
  await expectPageCounts(page, 2);
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download merged PDF' })).toBeVisible();
});

test('cache eviction is detected and the merge pack can be repaired', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright WebKit on Windows has no service-worker implementation.',
  );
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await page.evaluate(async () => {
    for (const name of await caches.keys())
      if (name.startsWith('kitolune-pack-merge-pdf-')) await caches.delete(name);
  });
  await page.getByRole('button', { name: 'Check again' }).click();
  const repair = page.getByRole('button', { name: 'Repair shell and PDF page tools' });
  await expect(repair).toBeEnabled();
  await repair.click();
  // Repair re-downloads every core asset, which takes Firefox over 20 seconds.
  await expect(page.getByText('Shell and PDF page tools verified on this device.')).toBeVisible({
    timeout: 60_000,
  });
});

test('corrupt Studio pack is refused offline and quota failure removes partial installation', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Playwright WebKit on Windows has no service-worker implementation.',
  );
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await page.evaluate(() => {
    const original = Cache.prototype.put;
    (window as unknown as { restoreCachePut: () => void }).restoreCachePut = () => {
      Cache.prototype.put = original;
    };
    Cache.prototype.put = function (request, response) {
      const url =
        typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;
      if (url.includes('/pdfium/'))
        return Promise.reject(new DOMException('Synthetic quota failure', 'QuotaExceededError'));
      return original.call(this, request, response);
    };
  });
  await page.getByRole('button', { name: 'Install PDF Studio pack' }).click();
  await expect(page.getByRole('status')).toContainText('storage is full');
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).some((name) => name.startsWith('kitolune-pack-pdf-studio-')),
    ),
  ).toBe(false);
  await page.evaluate(() =>
    (window as unknown as { restoreCachePut: () => void }).restoreCachePut(),
  );
  await page.getByRole('button', { name: 'Install PDF Studio pack' }).click();
  await expect(page.getByText('PDF Studio pack verified and saved on this device.')).toBeVisible();
  await page.evaluate(async () => {
    const manifest = await (await fetch('/offline-manifest.json')).json();
    const pack = manifest.packs.find((item: { id: string }) => item.id === 'pdf-studio');
    const cache = await caches.open(`kitolune-pack-${pack.id}-${pack.version}`);
    await cache.put(pack.assets[0].url, new Response(new Uint8Array([0, 1, 2])));
  });
  await context.setOffline(true);
  await page.goto('/pdf/studio/');
  await expect(page.getByRole('alert').filter({ hasText: 'pack not installed' })).toBeVisible();
});

test('mobile layout and theme keep document controls usable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/pdf/merge/');
  await page
    .locator('input[type=file]')
    .setInputFiles([
      pdfFile('touch-a.pdf', await createTextPdf(['A'])),
      pdfFile('touch-b.pdf', await createTextPdf(['B'])),
    ]);
  await expectPageCounts(page, 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const move = page.getByRole('button', { name: 'Move file 2 up' });
  await move.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.merge-file-list li').first()).toContainText('touch-b.pdf');
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download merged PDF' })).toBeVisible();
});
