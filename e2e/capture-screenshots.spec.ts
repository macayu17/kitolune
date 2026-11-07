import { expect, test, type Page } from '@playwright/test';
import { addFilesToMerge, createTextPdf, expectPageCounts, pdfFile } from './support';

// Regenerates public/screenshots from the running app. Run with CAPTURE=1, then
// `python scripts/shrink-screenshots.py`.
const out = (name: string) => `.bench/screenshots/${name}.png`;
const pages = (...names: string[]) => names.map((name) => `Sample page: ${name}`);
const settle = (page: Page) => page.waitForTimeout(600);

test.describe('capture screenshots', () => {
  test.skip(!process.env.CAPTURE, 'Set CAPTURE=1 to regenerate the screenshots.');
  test.use({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });

  test('merge', async ({ page }) => {
    await page.goto('/pdf/merge/');
    await addFilesToMerge(page, [
      pdfFile('cover-letter.pdf', await createTextPdf(pages('cover letter'))),
      pdfFile('invoice.pdf', await createTextPdf(pages('invoice', 'terms'))),
      pdfFile('receipts.pdf', await createTextPdf(pages('receipts'))),
    ]);
    await expectPageCounts(page, 3);
    await expect(page.locator('.preview-sheet img')).toBeVisible({ timeout: 60_000 });
    await settle(page);
    await page.screenshot({ path: out('merge-pdf') });
    await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
    await expect(
      page.getByRole('link', { name: 'Download merged PDF', exact: true }),
    ).toBeVisible();
    await settle(page);
    await page.screenshot({ path: out('merge-pdf-done') });
  });

  test('split', async ({ page }) => {
    await page.goto('/pdf/split/');
    await page
      .locator('input[type=file]')
      .setInputFiles(
        pdfFile('report.pdf', await createTextPdf(pages('one', 'two', 'three', 'four', 'five'))),
      );
    await expect(page.getByRole('status')).toContainText('5 pages ready');
    await page.getByRole('radio', { name: 'Custom ranges', exact: true }).check();
    await page.getByLabel('Page ranges', { exact: true }).fill('1-2,4-5');
    await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Download split ZIP' })).toBeVisible();
    await settle(page);
    await page.screenshot({ path: out('split-pdf') });
  });

  test('json', async ({ page }) => {
    await page.goto('/developer/json-formatter/');
    await page
      .locator('main textarea')
      .first()
      .fill('{"name":"Kitolune","offline":true,"tools":["merge","split"],"account":null}');
    await page.getByRole('button', { name: 'Run tool' }).click();
    await expect(page.locator('main pre').first()).toContainText('"offline": true');
    await settle(page);
    await page.screenshot({ path: out('json-formatter') });
  });
});
