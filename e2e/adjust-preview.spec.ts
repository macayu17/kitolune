import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile } from './support';

test('crop, watermark, and rotate show an adjustable page preview', async ({ page }) => {
  const supportsPreview = await page.evaluate(() => typeof OffscreenCanvas !== 'undefined');
  const file = pdfFile('preview.pdf', await createTextPdf(['PREVIEW_PAGE']));
  await page.goto('/pdf/crop-pdf/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  const crop = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(crop).toBeVisible();
  if (supportsPreview) await expect(crop).toContainText('540 by 720 points', { timeout: 20_000 });
  else await expect(crop).toContainText('Page preview is unavailable in this browser.');
  await page.getByRole('radio', { name: 'One inch' }).check();
  if (supportsPreview) await expect(crop).toContainText('468 by 648 points');

  await page.goto('/pdf/watermark/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  const mark = page.getByRole('figure', { name: 'Adjustment preview' });
  if (supportsPreview) await expect(mark.getByText('Draft')).toBeVisible();
  else await expect(mark).toContainText('Page preview is unavailable in this browser.');
  await page.getByLabel('Watermark text').fill('SHOW ME');
  if (supportsPreview) await expect(mark.getByText('SHOW ME')).toBeVisible();

  await page.goto('/pdf/rotate/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  await expect(page.getByRole('figure', { name: 'Adjustment preview' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show page preview', exact: true }).click();
  const turn = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(turn).toBeVisible();
  if (supportsPreview) await expect(turn.locator('img')).toBeVisible({ timeout: 20_000 });
  else await expect(turn).toContainText('Page preview is unavailable in this browser.');
});

test('unsupported previews settle with useful feedback instead of an endless preparation message', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined, configurable: true });
  });
  await page.goto('/pdf/crop-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('unsupported.pdf', await createTextPdf(['LOCAL_PREVIEW_FALLBACK'])));
  const preview = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(preview).toContainText('Page preview is unavailable in this browser.');
  await expect(preview).not.toContainText('Preparing the page preview.');
  await expect(page.getByRole('button', { name: 'Crop pages', exact: true })).toBeEnabled();
});
