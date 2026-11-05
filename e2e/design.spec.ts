import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile } from './support';

test.use({ serviceWorkers: 'block' });

test('a delayed saved preference cannot replace a newer theme selection', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'dark', exact: true })).toBeEnabled();
  await page.getByTitle('Dark theme', { exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open('kitolune', 1);
            open.onsuccess = () => {
              const database = open.result;
              const request = database
                .transaction('preferences')
                .objectStore('preferences')
                .get('settings');
              request.onsuccess = () => {
                resolve(request.result?.theme);
                database.close();
              };
            };
          }),
      ),
    )
    .toBe('dark');
  await page.addInitScript(() => {
    // Exercise legacy IndexedDB fallback when no synchronous theme preference exists.
    localStorage.removeItem('kitolune.theme');
    const original = IDBObjectStore.prototype.get;
    let held = false;
    IDBObjectStore.prototype.get = function (key) {
      const request = original.call(this, key);
      if (!held && this.name === 'preferences' && key === 'settings') {
        held = true;
        request.addEventListener(
          'success',
          (event) => {
            event.stopImmediatePropagation();
            Object.defineProperty(window, 'releaseThemeRead', {
              value: () => request.dispatchEvent(new Event('success')),
            });
          },
          { once: true },
        );
      }
      return request;
    };
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => 'releaseThemeRead' in window)).toBe(true);
  await expect(page.getByRole('radio', { name: 'light', exact: true })).toBeEnabled();
  await page.getByTitle('Light theme', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.evaluate(() => {
    (window as unknown as { releaseThemeRead: () => void }).releaseThemeRead();
    return new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the header stays short and the catalogue has a bounded reading width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const header = page.locator('.site-header');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(page.getByRole('link', { name: 'Kitolune', exact: true })).toBeVisible();
  const headerBox = await header.boundingBox();
  const headingBox = await heading.boundingBox();
  expect(headerBox!.height).toBeLessThanOrEqual(72);
  expect(headingBox!.x).toBeGreaterThanOrEqual(180);
  expect((await page.locator('main').boundingBox())!.width).toBeLessThanOrEqual(1080);
  expect(
    await page
      .locator('.most-used-grid')
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length),
  ).toBe(3);
  expect((await page.locator('.home-drop-panel').boundingBox())!.height).toBeLessThan(180);
  await expect(page.getByRole('link', { name: 'Resize image', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('mobile navigation restores focus and the theme control remains usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const opener = page.getByRole('button', { name: 'Open navigation', exact: true });
  await opener.click();
  const navigation = page.getByRole('dialog', { name: 'Kitolune', exact: true });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.keyboard.press('Escape');
  await expect(navigation).toHaveCount(0);
  await expect(opener).toBeFocused();
  await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await opener.click();
  await navigation.getByRole('button', { name: 'Tools', exact: true }).click();
  await navigation.getByRole('link', { name: 'Merge PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/pdf\/merge\/$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Merge PDF', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the workspace search is keyboard accessible and opens a working tool', async ({ page }) => {
  await page.goto('/');
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      body: getComputedStyle(document.body).fontFamily,
      display: getComputedStyle(document.querySelector('#home-title span')!).fontFamily,
      loaded: [...document.fonts]
        .filter((font) => font.status === 'loaded')
        .map((font) => font.family),
    };
  });
  expect(fonts.body).toMatch(/paperMono/i);
  expect(fonts.display).toMatch(/doto/i);
  expect(fonts.loaded.some((family) => /paperMono/i.test(family))).toBe(true);
  expect(fonts.loaded.some((family) => /doto/i.test(family))).toBe(true);
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Find a tool', exact: true });
  await expect(search).toBeVisible();
  await search.getByRole('textbox', { name: 'Search tools', exact: true }).fill('merge');
  await search.getByRole('link', { name: 'Merge PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/pdf\/merge\/$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Merge PDF', exact: true }),
  ).toBeVisible();
});

test('reading shows real progress and can be cancelled while the local worker loads', async ({
  page,
}) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const workerUrl = /\/workers\/merge\.[a-f0-9]+\.worker\.js$/;
  await page.route(workerUrl, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  try {
    await page.goto('/pdf/merge/');
    const requested = page.waitForRequest(workerUrl);
    await page
      .locator('input[type=file]')
      .setInputFiles([
        pdfFile('cancel-check.pdf', await createTextPdf(['SYNTHETIC CANCEL CHECK'])),
      ]);
    await requested;
    await expect(page.getByRole('progressbar', { name: 'Reading PDFs' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel reading', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await expect(page.locator('input[type=file]')).toBeEnabled();
    await expect(page.getByRole('alert').filter({ hasText: /cancelled/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download merged PDF' })).toHaveCount(0);
  } finally {
    release();
  }
});
