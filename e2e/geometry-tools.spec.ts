import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { createTextPdf, pdfFile, watchNetwork } from './support';

test('crop changes the visible box and keeps the text', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/crop-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_CROP_NAME.pdf', await createTextPdf(['PRIVATE_CROP_MARK'])));
  await expect(page.getByRole('status')).toContainText('1 page ready');
  await expect(page.getByText('Content outside the margin stays in the file.')).toBeVisible();
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Crop pages', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download cropped PDF', exact: true });
  await expect(link).toBeVisible();
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('kitolune-cropped.pdf');
  const document = await PDFDocument.load(await readFile((await download.path())!));
  const cropped = document.getPage(0);
  expect(cropped.getMediaBox()).toMatchObject({ width: 612, height: 792 });
  expect(cropped.getCropBox()).toMatchObject({ x: 36, y: 36, width: 540, height: 720 });
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_CROP');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('resize scales one page and does not upload it', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/resize-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_RESIZE_NAME.pdf', await createTextPdf(['PRIVATE_RESIZE_MARK'])));
  await expect(page.getByRole('status')).toContainText('1 page ready');
  await page.getByRole('radio', { name: '50%', exact: true }).check();
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Resize pages', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download resized PDF', exact: true });
  await expect(link).toBeVisible();
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('kitolune-resized.pdf');
  const document = await PDFDocument.load(await readFile((await download.path())!));
  expect(document.getPage(0).getSize()).toEqual({ width: 306, height: 396 });
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_RESIZE');
  expect(network.external).toEqual([]);
});
