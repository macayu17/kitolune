import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { createTextPdf, pdfFile, readPdfText, waitForOfflineCore, watchNetwork } from './support';

const source = async () =>
  pdfFile('private-display.pdf', await createTextPdf(['Private first page', 'Second page']));

test('captures the exact selected PDF region as PNG at phone width', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pdf/pdf-screenshot/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await expect(page.getByRole('img', { name: 'Preview of page 1' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Resolution' }).selectOption('72');
  await page.getByRole('spinbutton', { name: 'left' }).fill('25');
  await page.getByRole('spinbutton', { name: 'right' }).fill('75');
  await page.getByRole('spinbutton', { name: 'bottom' }).fill('50');
  await page.getByRole('button', { name: 'Capture PNG' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download screenshot' }).click(),
  ]);
  const png = await readFile((await download.path())!);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([306, 396]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('private-display');
});

test('presents a PDF at phone width with keyboard and touch-size navigation', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-presentation/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByRole('button', { name: 'Start presentation' }).click();
  const presenter = page.getByRole('dialog', { name: 'PDF presentation' });
  await expect(presenter.getByRole('img', { name: 'Page 1 of 2' })).toBeVisible();
  const next = presenter.getByRole('button', { name: 'Next page' });
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('ArrowRight');
  await expect(presenter.getByRole('img', { name: 'Page 2 of 2' })).toBeVisible();
  await presenter.getByRole('button', { name: 'Previous page' }).click();
  await expect(presenter.getByRole('img', { name: 'Page 1 of 2' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.keyboard.press('Escape');
  await expect(presenter).not.toBeVisible();
  expect(network.external).toEqual([]);
});

test('presents, captures, deskews and extracts rows offline after installing the renderer', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await page.getByRole('button', { name: 'Install PDF Studio pack', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('PDF Studio pack verified');
  await context.setOffline(true);
  await page.goto('/pdf/pdf-presentation/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByRole('button', { name: 'Start presentation' }).click();
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Page 1 of 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit presentation' }).click();
  await page.goto('/pdf/pdf-screenshot/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByRole('button', { name: 'Capture PNG' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download screenshot' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('page-1-capture.png');

  await page.goto('/pdf/deskew-pdf/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByRole('slider', { name: /Correction angle/ }).press('ArrowRight');
  await page.getByRole('button', { name: 'Save straightened PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download straightened PDF' })).toBeVisible();

  await page.goto('/pdf/pdf-to-csv/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByRole('button', { name: 'Extract table' }).click();
  await expect(page.getByRole('link', { name: 'Download CSV' })).toBeVisible();
});

test('deskews selected scan pages and saves a raster PDF at phone width', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pdf/deskew-pdf/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page.getByLabel(/Choose a PDF/).setInputFiles(await source());
  await page.getByLabel('Page to straighten').selectOption('1');
  const angle = page.getByRole('slider', { name: /Correction angle/ });
  await angle.press('ArrowRight');
  await angle.press('ArrowRight');
  await angle.press('ArrowRight');
  await expect(angle).toHaveValue('1.5');
  await expect(page.getByRole('img', { name: 'Straightening preview for page 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Save straightened PDF' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download straightened PDF' }).click(),
  ]);
  const bytes = await readFile((await download.path())!);
  const output = await PDFDocument.load(bytes);
  expect(output.getPageCount()).toBe(2);
  const [first, second] = output.getPages();
  expect(second!.getWidth() / second!.getHeight()).toBeGreaterThan(
    first!.getWidth() / first!.getHeight(),
  );
  expect(await readPdfText((await download.path())!)).toEqual(['', '']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
});

test('draws a PDF screenshot region with a phone touch gesture', async ({
  browser,
  browserName,
  baseURL,
}) => {
  test.skip(browserName !== 'chromium', 'This touch scenario uses Chromium touch events.');
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await context.addInitScript(() => {
      localStorage.setItem('kitolune-analytics-notice-seen', '1');
      localStorage.setItem('kitolune-analytics-consent', 'denied');
    });
    const page = await context.newPage();
    await page.goto('/pdf/pdf-screenshot/');
    const picker = page.getByLabel(/Choose a PDF/);
    await expect(picker).toBeEnabled();
    await picker.setInputFiles(await source());
    await page.getByRole('button', { name: 'Draw capture area' }).tap();
    const preview = page.getByTestId('pdf-capture-preview');
    await preview.scrollIntoViewIfNeeded();
    const box = (await preview.boundingBox())!;
    const origin = { x: box.x + box.width * 0.25, y: box.y + box.height * 0.3 };
    const end = { x: box.x + box.width * 0.7, y: box.y + box.height * 0.65 };
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [origin] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    for (const [edge, percent] of [
      ['left', 25],
      ['right', 70],
      ['top', 30],
      ['bottom', 65],
    ] as const) {
      const value = Number(await page.getByRole('spinbutton', { name: edge }).inputValue());
      expect(Math.abs(value - percent)).toBeLessThan(1);
    }
  } finally {
    await context.close();
  }
});
