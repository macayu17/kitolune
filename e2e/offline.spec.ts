import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  addFilesToMerge,
  createTextPdf,
  expectPageCounts,
  pdfFile,
  readPdfText,
  waitForOfflineCore,
  watchNetwork,
} from './support';

test.describe('offline shell', () => {
  test('after one online visit, a deep link to merge opens and merges offline', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Playwright WebKit on Windows does not run service workers; recorded as a gap.',
    );
    await page.goto('/');
    const coreVersion = await waitForOfflineCore(page);
    expect(coreVersion).toMatch(/^[0-9a-f]{16}$/);

    await context.setOffline(true);
    try {
      await page.goto('/pdf/merge/');
      await expect(page.getByRole('heading', { level: 1, name: 'Merge PDF' })).toBeVisible();
      const offlineFonts = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts]
          .filter((font) => font.status === 'loaded')
          .map((font) => font.family);
      });
      expect(offlineFonts.some((family) => /paperMono/i.test(family))).toBe(true);
      expect(offlineFonts.some((family) => /doto/i.test(family))).toBe(true);
      const notice = await page.evaluate(async () => {
        const response = await fetch('/licenses/THIRD_PARTY.txt');
        return { status: response.status, text: await response.text() };
      });
      expect(notice.status).toBe(200);
      expect(notice.text).toContain(
        'react-remove-scroll-bar@2.3.8 (MIT) — retained upstream notice',
      );
      expect(notice.text).toContain('Copyright (c) 2025 Anton Korzunov');
      expect(notice.text).toContain('@esbuild/win32-x64@0.28.2 (MIT) — retained upstream notice');
      expect(notice.text).toContain(
        'type-fest@2.19.0 ((MIT OR CC0-1.0)) — retained upstream notice',
      );
      const retained = JSON.parse(await readFile('data/dependency_notices.json', 'utf8'));
      for (const id of [
        '@next/env@16.4.3',
        '@next/swc-win32-x64-msvc@16.4.3',
        '@napi-rs/canvas-win32-x64-msvc@1.1.0',
        '@rolldown/binding-win32-x64-msvc@1.2.16',
        'miniflare@5.20261023.3-beta',
        'wrangler@4.156.0',
        '@cloudflare/kv-asset-handler@0.5.0',
        '@cloudflare/unenv-preset@2.16.2',
        '@cloudflare/workerd-windows-64@1.20261023.1',
        'workerd@1.20261023.1',
      ]) {
        expect(retained[id], `Missing retained notice for ${id}`).toBeTruthy();
        expect(notice.text).toContain(`${id} (${retained[id].license}) — retained upstream notice`);
        expect(notice.text).toContain(
          await readFile(`apps/web/src/licenses/${retained[id].file}`, 'utf8'),
        );
      }
      await addFilesToMerge(page, [
        pdfFile('one.pdf', await createTextPdf(['OFFLINE-ONE'])),
        pdfFile('two.pdf', await createTextPdf(['OFFLINE-TWO'])),
      ]);
      await expectPageCounts(page, 2);
      await page.getByRole('button', { name: 'Merge PDFs' }).click();
      const link = page.getByRole('link', { name: 'Download merged PDF' });
      await expect(link).toBeVisible();
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
      expect(await readPdfText(await download.path())).toEqual(['OFFLINE-ONE', 'OFFLINE-TWO']);

      await page.reload();
      await expect(page.getByRole('heading', { level: 1, name: 'Merge PDF' })).toBeVisible();

      await page.goto('/');
      const catalogue = page.getByRole('region', { name: 'Find your next tool' });
      await catalogue.getByRole('button', { name: 'PDF tools', exact: true }).click();
      await catalogue.getByRole('searchbox', { name: 'Search the catalogue' }).fill('Word to PDF');
      await expect(catalogue.getByRole('article')).toContainText('Coming soon');
      await expect(catalogue.getByRole('link')).toHaveCount(0);

      const missing = await page.goto('/not-a-real-tool/');
      expect(missing?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });

  test('online navigation with an active service worker keeps real 404 status', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Playwright WebKit on Windows does not run service workers; recorded as a gap.',
    );
    await page.goto('/');
    await waitForOfflineCore(page);
    const response = await page.goto('/pdf/encrypt-pdf/');
    expect(response?.status()).toBe(404);
    expect(response?.fromServiceWorker()).toBe(true);
  });

  test('studio offline without the pack says so instead of fetching', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Playwright WebKit on Windows does not run service workers; recorded as a gap.',
    );
    const network = await watchNetwork(context);
    await page.goto('/');
    await waitForOfflineCore(page);
    await context.setOffline(true);
    try {
      await page.goto('/pdf/studio/');
      await expect(
        page.getByRole('alert').filter({ hasText: 'PDF Studio pack not installed' }),
      ).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
    expect(network.external).toEqual([]);
  });

  test('installed studio pack is hash-verified and renders offline', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Playwright WebKit on Windows does not run service workers; recorded as a gap.',
    );
    await page.goto('/offline/');
    await waitForOfflineCore(page);
    await page.getByRole('button', { name: 'Install PDF Studio pack' }).click();
    const studioPack = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'PDF Studio pack', exact: true }) });
    await expect(studioPack.getByText(/^Verified on this device\. Version/)).toBeVisible({
      timeout: 60_000,
    });

    await context.setOffline(true);
    try {
      await page.goto('/pdf/studio/');
      const input = page.locator('label input[type="file"]');
      await expect(input).toBeEnabled({ timeout: 60_000 });
      await input.setInputFiles(
        pdfFile('offline-studio.pdf', await createTextPdf(['STUDIO-OFFLINE'])),
      );
      await expect(page.locator('[data-engine-source="device"]')).toBeVisible({ timeout: 60_000 });
      await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible({ timeout: 60_000 });
    } finally {
      await context.setOffline(false);
    }
  });
});
