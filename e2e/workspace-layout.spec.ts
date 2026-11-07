import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createTextPdf, pdfFile } from './support';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const pdfPages = [
  '/pdf/split/',
  '/pdf/compress-pdf/',
  '/pdf/rotate/',
  '/pdf/crop-pdf/',
  '/pdf/resize-pdf/',
  '/pdf/reorder/',
  '/pdf/extract/',
  '/pdf/delete-pages/',
  '/pdf/pdf-to-images/',
  '/pdf/extract-text/',
  '/pdf/insert-blank-pdf/',
  '/pdf/alternate-mix-pdf/',
  '/pdf/split-pdf-by-size/',
];

async function fits(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

async function nameFits(page: Page, name: string): Promise<void> {
  const filename = page.locator('.file-name').filter({ hasText: name });
  await expect(filename.first()).toBeVisible();
  expect(await filename.first().evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(
    true,
  );
}

test('tool workspaces keep names, actions, and downloads in view', async ({ page }) => {
  test.setTimeout(240_000);
  const longName = 'quarterly-report-with-a-long-readable-filename.pdf';
  const pdf = pdfFile(longName, await createTextPdf(['ONE', 'TWO']));

  for (const path of pdfPages) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    await page.locator('input[type=file]').setInputFiles(pdf);
    await expect(page.getByRole('status')).not.toHaveText('Choose one PDF to begin.');
    await nameFits(page, longName);
    const drop = page.locator('.file-drop').first();
    const bar = page.locator('.tool-action-bar');
    await expect(bar).toBeVisible();
    expect((await bar.boundingBox())!.y).toBeGreaterThanOrEqual(
      (await drop.boundingBox())!.y + (await drop.boundingBox())!.height - 1,
    );
    expect(await fits(page)).toBe(true);
    if (path === '/pdf/crop-pdf/' || path === '/pdf/resize-pdf/') {
      const setting = page.getByText(path === '/pdf/crop-pdf/' ? 'One inch' : '150%', {
        exact: true,
      });
      const scope = page.getByText('All pages', { exact: true });
      expect((await scope.boundingBox())!.y).toBeGreaterThan(
        (await setting.boundingBox())!.y + (await setting.boundingBox())!.height - 1,
      );
    }
    if (path === '/pdf/insert-blank-pdf/') {
      const where = page.getByRole('radio', { name: 'End', exact: true });
      const count = page.getByRole('radio', { name: '1', exact: true });
      expect((await count.boundingBox())!.y).toBeGreaterThan(
        (await where.boundingBox())!.y + (await where.boundingBox())!.height - 1,
      );
    }
    const slug = path.split('/').filter(Boolean).at(-1)!;
    await page.screenshot({ path: `.bench/workspace-${slug}-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await fits(page)).toBe(true);
    await bar.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.bench/workspace-${slug}-mobile.png`, fullPage: true });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pdf/reorder/');
  await page.locator('input[type=file]').setInputFiles(pdf);
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  const move = page.getByRole('button', { name: 'Move page 1 down', exact: true });
  await expect(move).toBeVisible();
  const box = (await move.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  // Rects at fractional page offsets can come back a hair under the CSS size.
  expect(box.height).toBeGreaterThanOrEqual(43.99);
  expect((await new AxeBuilder({ page }).include('.tool-work').analyze()).violations).toEqual([]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pdf/images-to-pdf/');
  const imageName = 'quarterly-photo-with-a-long-readable-filename.png';
  await page.locator('input[type=file]').setInputFiles([
    { name: imageName, mimeType: 'image/png', buffer: png },
    { name: 'second-photo.png', mimeType: 'image/png', buffer: png },
  ]);
  await expect(page.getByRole('status')).toContainText('2 images ready');
  await nameFits(page, imageName);
  const imageMove = page.getByRole('button', { name: 'Move image 1 down', exact: true });
  const imageBox = (await imageMove.boundingBox())!;
  expect(imageBox.width).toBeGreaterThanOrEqual(44);
  expect(imageBox.height).toBeGreaterThanOrEqual(44);
  expect(await fits(page)).toBe(true);
  await page.screenshot({ path: '.bench/workspace-images-to-pdf-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await fits(page)).toBe(true);
  await page.screenshot({ path: '.bench/workspace-images-to-pdf-mobile.png', fullPage: true });
  expect((await new AxeBuilder({ page }).include('.tool-work').analyze()).violations).toEqual([]);
});
