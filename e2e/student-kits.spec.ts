import { expect, test } from '@playwright/test';
import { watchNetwork } from './support';

test('scans to PDF and PDF size limit meet the limit and preview the result', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/scans-to-pdf/');
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await expect(page.locator('.kit-pages li')).toHaveCount(2);
  await page.getByLabel('Size limit (MB)').fill('0.2');
  await page.getByRole('button', { name: 'Make PDF' }).click();
  await expect(page.locator('.size-verdict')).toContainText('fits under', { timeout: 60_000 });
  await expect(page.locator('.kit-result .page-strip img')).toHaveCount(2, { timeout: 30_000 });

  await page.goto('/pdf/pdf-size-limit/');
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await page.getByLabel('Size limit (MB)').fill('0.02');
  await page.getByRole('button', { name: 'Make it fit' }).click();
  await expect(page.locator('.size-verdict')).toContainText('fits under', { timeout: 90_000 });
  await expect(
    page.locator('.kit-result').getByText('text can no longer be selected'),
  ).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: /Download PDF/ }).click(),
  ]);
  const path = await download.path();
  const { statSync } = await import('node:fs');
  expect(statSync(path!).size).toBeLessThanOrEqual(0.02 * 1024 * 1024);
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('slides to notes and exam photo resizer work on the device', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/slides-to-notes/');
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await expect(page.locator('.kit-notes textarea')).toHaveValue(/^Slide 1\n• Kitolune sample/, {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: 'Make notes PDF' }).click();
  await expect(page.locator('.kit-result .page-strip img').first()).toBeVisible({
    timeout: 30_000,
  });

  await page.goto('/images/exam-photo-resizer/');
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await expect(page.locator('.size-verdict')).toContainText('fits under 200 KB', {
    timeout: 30_000,
  });
  await page.getByLabel('Upload rule').selectOption('neet-signature');
  await expect(page.locator('.size-verdict')).toContainText('fits under 100 KB');
  await expect(page.locator('.kit-photo')).toHaveJSProperty('naturalWidth', 350);
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('OCR shows the page with selectable recognized text', async ({ page }) => {
  await page.goto('/pdf/ocr-pdf/');
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await page.getByRole('button', { name: 'Recognize text' }).click();
  const line = page.locator('.ocr-text-layer span').filter({ hasText: 'Harbour Road' });
  await expect(line).toBeAttached({ timeout: 120_000 });
  await line.scrollIntoViewIfNeeded();
  const box = (await line.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toContain('Harbour Road');
});

test('scans to PDF accepts a camera photo and straightens it at phone width', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pdf/scans-to-pdf/');
  const camera = page.getByLabel('Take a page photo');
  await expect(camera).toHaveAttribute('capture', 'environment');
  await camera.setInputFiles('apps/web/public/samples/sample-scan.jpg');
  await expect(
    page.getByRole('list', { name: 'Pages in order' }).getByRole('listitem'),
  ).toHaveCount(1);
  await page.getByText('Straighten a photo', { exact: true }).click();
  const angle = page.getByRole('slider', { name: /Correction angle/ });
  await angle.press('ArrowLeft');
  await expect(angle).toHaveValue('-0.5');
  await expect(page.getByRole('img', { name: 'Straightening preview for page 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Make PDF' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('scanned-pages.pdf');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
});
