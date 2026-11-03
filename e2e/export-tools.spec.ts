import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile, watchNetwork } from './support';

function pngSize(buffer: Buffer): { width: number; height: number } {
  expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test('pdf to images renders a letter page and does not upload it', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-to-images/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_IMAGE_NAME.pdf', await createTextPdf(['PRIVATE_IMAGE_MARK'])));
  await expect(page.getByRole('status')).toContainText('1 page ready');
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Create images', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download image', exact: true });
  await expect(link).toBeVisible();
  await expect(page.getByRole('status')).toContainText('612 by 792 pixels');
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('page-001.png');
  expect(pngSize(await readFile((await download.path())!))).toEqual({ width: 612, height: 792 });
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_IMAGE');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('extract text keeps the text layer and labels an empty page', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/extract-text/');
  await page.locator('input[type=file]').setInputFiles(
    pdfFile('PRIVATE_TEXT_NAME.pdf', await createTextPdf(['PRIVATE_TEXT_MARK', ''])),
  );
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Extract text', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download text', exact: true });
  await expect(link).toBeVisible();
  await expect(page.getByText('PRIVATE_TEXT_MARK')).toBeVisible();
  await expect(page.getByText('This page has no text layer. It may be a scan.')).toBeVisible();
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(download.suggestedFilename()).toBe('kitolune-text.txt');
  const text = await readFile((await download.path())!, 'utf8');
  expect(text.indexOf('PRIVATE_TEXT_MARK')).toBeGreaterThanOrEqual(0);
  expect(text.indexOf('Page 1')).toBeLessThan(text.indexOf('PRIVATE_TEXT_MARK'));
  expect(text).toContain('This page has no text layer. It may be a scan.');
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_TEXT');
  expect(network.external).toEqual([]);
});
