import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { createTextPdf, pdfFile, watchNetwork } from './support';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function pagesOf(file: string): Promise<number> {
  return (await PDFDocument.load(await readFile(file))).getPageCount();
}

function popplerText(file: string): string {
  return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', windowsHide: true });
}

async function openPdf(page: Page, path: string, name: string, labels: string[]) {
  await page.goto(path);
  await page.locator('input[type=file]').setInputFiles(pdfFile(name, await createTextPdf(labels)));
  await expect(page.getByRole('status')).toContainText(`${labels.length} pages ready`);
}

test('extract keeps typed order and does not upload the file', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await openPdf(page, '/pdf/extract/', 'PRIVATE_EXTRACT_NAME.pdf', [
    'PRIVATE_EXTRACT_1',
    'PRIVATE_EXTRACT_2',
    'PRIVATE_EXTRACT_3',
  ]);
  await page.getByLabel('Pages to extract', { exact: true }).fill('3, 1');
  await expect(
    page.getByRole('list', { name: 'Pages in the result' }).getByRole('listitem'),
  ).toHaveCount(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Extract pages', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download extracted PDF' });
  await expect(link).toBeVisible();
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const text = popplerText((await download.path())!);
  expect(text.indexOf('PRIVATE_EXTRACT_3')).toBeGreaterThanOrEqual(0);
  expect(text.indexOf('PRIVATE_EXTRACT_3')).toBeLessThan(text.indexOf('PRIVATE_EXTRACT_1'));
  expect(text).not.toContain('PRIVATE_EXTRACT_2');
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_EXTRACT');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('delete, reorder, reverse, and duplicate keep the right pages', async ({ page }) => {
  await openPdf(page, '/pdf/delete-pages/', 'delete.pdf', ['ONE', 'TWO', 'THREE']);
  await page.getByLabel('Pages to remove', { exact: true }).fill('1-3');
  await expect(page.getByRole('button', { name: 'Remove pages', exact: true })).toBeDisabled();
  await page.getByLabel('Pages to remove', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Remove pages', exact: true }).click();
  const [deleted] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download trimmed PDF' }).click(),
  ]);
  const deletedText = popplerText((await deleted.path())!);
  expect(deletedText).toContain('ONE');
  expect(deletedText).toContain('THREE');
  expect(deletedText).not.toContain('TWO');

  await openPdf(page, '/pdf/reorder/', 'order.pdf', ['ONE', 'TWO', 'THREE']);
  await page.getByRole('button', { name: 'Move page 1 down', exact: true }).click();
  await page.getByRole('button', { name: 'Reorder pages', exact: true }).click();
  const [reordered] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download reordered PDF' }).click(),
  ]);
  const orderText = popplerText((await reordered.path())!);
  expect(orderText.indexOf('TWO')).toBeLessThan(orderText.indexOf('ONE'));
  expect(orderText).toContain('THREE');

  await openPdf(page, '/pdf/reverse-pdf-pages/', 'reverse.pdf', ['ONE', 'TWO', 'THREE']);
  await page.getByRole('button', { name: 'Reverse pages', exact: true }).click();
  const [reversed] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download reversed PDF' }).click(),
  ]);
  const reverseText = popplerText((await reversed.path())!);
  expect(reverseText.indexOf('THREE')).toBeLessThan(reverseText.indexOf('TWO'));
  expect(reverseText.indexOf('TWO')).toBeLessThan(reverseText.indexOf('ONE'));

  await openPdf(page, '/pdf/duplicate-pdf-pages/', 'copy.pdf', ['ONE', 'TWO', 'THREE']);
  await page.getByLabel('Pages to duplicate', { exact: true }).fill('2');
  await page.getByLabel('Extra copies', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Duplicate pages', exact: true }).click();
  const [copied] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download duplicated PDF' }).click(),
  ]);
  expect(await pagesOf((await copied.path())!)).toBe(4);
  const copyText = popplerText((await copied.path())!);
  expect(copyText.match(/TWO/g)?.length).toBe(2);
});

test('watermark and page numbers stay with the original text', async ({ page }) => {
  await openPdf(page, '/pdf/watermark/', 'mark.pdf', ['ONE', 'TWO']);
  await page.getByLabel('Watermark text', { exact: true }).fill('DRAFTMARK');
  await page.getByRole('radio', { name: 'Bottom', exact: true }).check();
  await page.getByRole('radio', { name: 'Horizontal', exact: true }).check();
  await page.getByRole('button', { name: 'Add watermark', exact: true }).click();
  const [marked] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download watermarked PDF' }).click(),
  ]);
  const markedText = popplerText((await marked.path())!);
  expect(markedText).toContain('ONE');
  expect(markedText).toContain('DRAFTMARK');
  expect(markedText).toContain('TWO');

  await openPdf(page, '/pdf/page-numbers/', 'numbers.pdf', ['ONE', 'TWO']);
  await page.getByLabel('Start at', { exact: true }).fill('4');
  await page.getByRole('button', { name: 'Add page numbers', exact: true }).click();
  const [numbered] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download numbered PDF' }).click(),
  ]);
  const numberedText = popplerText((await numbered.path())!);
  expect(numberedText).toContain('ONE');
  expect(numberedText).toContain('Page 4');
  expect(numberedText).toContain('Page 5');
});

test('reorder, watermark, page numbers and images do not send document data', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await openPdf(page, '/pdf/reorder/', 'PRIVATE_ORDER_NAME.pdf', ['PRIVATE_ORDER_1', 'TWO']);
  await page.getByRole('button', { name: 'Reorder pages', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download reordered PDF' })).toBeVisible();
  await openPdf(page, '/pdf/watermark/', 'PRIVATE_MARK_NAME.pdf', ['PRIVATE_MARK_1', 'TWO']);
  await page.getByLabel('Watermark text', { exact: true }).fill('PRIVATE_MARK_TEXT');
  await page.getByRole('button', { name: 'Add watermark', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download watermarked PDF' })).toBeVisible();
  await openPdf(page, '/pdf/page-numbers/', 'PRIVATE_NUMBER_NAME.pdf', ['PRIVATE_NUMBER_1', 'TWO']);
  await page.getByRole('button', { name: 'Add page numbers', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download numbered PDF' })).toBeVisible();
  await page.goto('/pdf/images-to-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles([{ name: 'PRIVATE_IMAGE_NAME.png', mimeType: 'image/png', buffer: png }]);
  await expect(page.getByRole('status')).toContainText('1 image');
  await page.getByRole('button', { name: 'Create PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download image PDF' })).toBeVisible();
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('png images become one page each', async ({ page }) => {
  await page.goto('/pdf/images-to-pdf/');
  await page.locator('input[type=file]').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: png },
    { name: 'b.png', mimeType: 'image/png', buffer: png },
  ]);
  await expect(page.getByRole('status')).toContainText('2 images ready');
  await page.getByRole('button', { name: 'Create PDF', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download image PDF' }).click(),
  ]);
  expect(await pagesOf((await download.path())!)).toBe(2);
});
