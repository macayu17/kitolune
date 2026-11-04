import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile } from './support';

test('crop, watermark, and rotate show an adjustable page preview', async ({ page }) => {
  const file = pdfFile('preview.pdf', await createTextPdf(['PREVIEW_PAGE']));
  await page.goto('/pdf/crop-pdf/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  const crop = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(crop).toBeVisible();
  await expect(crop).toContainText('540 by 720 points', { timeout: 20_000 });
  await page.getByRole('radio', { name: 'One inch' }).check();
  await expect(crop).toContainText('468 by 648 points');

  await page.goto('/pdf/watermark/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  const mark = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(mark.getByText('Draft')).toBeVisible();
  await page.getByLabel('Watermark text').fill('SHOW ME');
  await expect(mark.getByText('SHOW ME')).toBeVisible();

  await page.goto('/pdf/rotate/');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('status')).toContainText('1 page ready');
  await expect(page.getByRole('figure', { name: 'Adjustment preview' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show page preview', exact: true }).click();
  const turn = page.getByRole('figure', { name: 'Adjustment preview' });
  await expect(turn).toBeVisible();
  await expect(turn.locator('img')).toBeVisible({ timeout: 20_000 });
});
