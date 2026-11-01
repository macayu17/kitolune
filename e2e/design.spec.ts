import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile } from './support';

test.use({ serviceWorkers: 'block' });

test('desktop rail expands by keyboard and preserves the current route indication', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const rail = page.getByRole('complementary', { name: 'Workspace', exact: true });
  const expand = rail.getByRole('button', { name: 'Expand sidebar', exact: true });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expand.focus();
  await page.keyboard.press('Enter');
  const collapse = rail.getByRole('button', { name: 'Collapse sidebar', exact: true });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await expect(rail.getByText('Merge PDF', { exact: true })).toBeVisible();
  const navigationBounds = await rail.boundingBox();
  const headingBounds = await page.getByRole('heading', { level: 1 }).boundingBox();
  expect(navigationBounds!.x + navigationBounds!.width).toBeLessThanOrEqual(headingBounds!.x);
  await page.keyboard.press('Escape');
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expect(expand).toBeFocused();
  await expand.click();
  await rail.getByRole('link', { name: 'Merge PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/pdf\/merge\/$/);
  await expect(rail.getByRole('link', { name: 'Merge PDF', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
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
