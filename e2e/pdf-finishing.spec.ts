import { readFile } from 'node:fs/promises';
import { degrees, PDFDocument } from 'pdf-lib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createTextPdf, pdfFile, readPdfText, waitForOfflineCore, watchNetwork } from './support';

const oddRoute = '/pdf/pdf-extract-odd-even/';
const dateRoute = '/pdf/pdf-add-date/';
const labels = Array.from({ length: 5 }, (_, i) => `FINISHING_PRIVATE_${i + 1}`);

async function selectPdf(page: Page, items: string[] = labels) {
  await page
    .locator('input[type="file"]')
    .setInputFiles(pdfFile('FINISHING_PRIVATE.pdf', await createTextPdf(items)));
  await expect(page.getByRole('status')).toContainText(
    items.length === 1 ? '1 page ready' : `${items.length} pages ready`,
  );
}

async function downloadedText(page: Page, label: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: label }).click(),
  ]);
  return readPdfText((await download.path())!);
}

test('extract odd and even pages in document order and reject an empty result', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto(oddRoute);
  await selectPdf(page);
  const extract = page.getByRole('button', { name: 'Extract pages', exact: true });
  const parity = page.getByLabel('Pages to keep');
  await expect(parity).toHaveValue('odd');
  await extract.click();
  await expect(page.getByRole('status')).toContainText('Ready: 3 pages');
  expect(await downloadedText(page, 'Download extracted PDF')).toEqual([
    labels[0],
    labels[2],
    labels[4],
  ]);

  await parity.focus();
  await parity.press('ArrowDown');
  await expect(parity).toHaveValue('even');
  await extract.click();
  await expect(page.getByRole('status')).toContainText('Ready: 2 pages');
  expect(await downloadedText(page, 'Download extracted PDF')).toEqual([labels[1], labels[3]]);
  expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);

  await page.reload();
  await selectPdf(page, [labels[0]!]);
  await parity.selectOption('even');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('no even-numbered pages');
  await expect(extract).toBeDisabled();
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('FINISHING_PRIVATE');
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('stamp the selected date on just the named pages without uploading', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto(dateRoute);
  await selectPdf(page, labels.slice(0, 3));
  const date = page.getByLabel('Date to stamp');
  const stamp = page.getByRole('button', { name: 'Add date', exact: true });
  await expect(stamp).toBeDisabled();
  await date.fill('2024-02-29');
  await page.getByRole('radio', { name: 'Footer', exact: true }).check();
  await page.getByRole('radio', { name: 'Selected pages' }).check();
  await page.getByLabel('Pages to label', { exact: true }).fill('2');
  await stamp.click();
  const [first, second, third] = await downloadedText(page, 'Download dated PDF');
  expect(first).toBe(labels[0]);
  expect(second).toContain(labels[1]);
  expect(second).toContain('2024-02-29');
  expect(third).toBe(labels[2]);
  expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/FINISHING_PRIVATE|2024-02-29/);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('both new PDF tools export usable files after offline setup', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  await page.goto(oddRoute);
  await selectPdf(page, labels.slice(0, 2));
  await page.getByRole('button', { name: 'Extract pages', exact: true }).click();
  expect(await downloadedText(page, 'Download extracted PDF')).toEqual([labels[0]]);

  await page.goto(dateRoute);
  await selectPdf(page, labels.slice(0, 1));
  await page.getByLabel('Date to stamp').fill('2024-02-29');
  await page.getByRole('button', { name: 'Add date', exact: true }).click();
  expect((await downloadedText(page, 'Download dated PDF'))[0]).toContain('2024-02-29');
});

test('organizes pages with touch-sized controls and preserves text and individual rotations', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const network = await watchNetwork(context);
  const input = await PDFDocument.load(await createTextPdf(labels.slice(0, 3)));
  input.getPage(0).setRotation(degrees(90));
  await page.goto('/pdf/pdf-organizer/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('organizer-private.pdf', await input.save()));
  const order = page.getByRole('list', { name: 'Output page order' });
  await expect(order.getByRole('listitem')).toHaveCount(3);
  await order.getByRole('button', { name: '2. Page 2', exact: true }).click();
  await page.getByRole('button', { name: 'Rotate', exact: true }).click();
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await expect(order.getByRole('listitem')).toHaveCount(4);
  await page.getByRole('button', { name: 'Rotate', exact: true }).click();
  await page.getByRole('button', { name: 'Move item 3 up' }).focus();
  await page.keyboard.press('Enter');
  await order.getByRole('button', { name: '4. Page 3' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(order.getByRole('listitem')).toHaveCount(4);
  await order.getByRole('button', { name: '4. Page 3' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Save organized PDF' }).click();
  const [output] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download organized PDF' }).click(),
  ]);
  const path = (await output.path())!;
  expect(await readPdfText(path)).toEqual([labels[0], labels[1], labels[1]]);
  const saved = await PDFDocument.load(await readFile(path));
  expect(saved.getPages().map((sheet) => sheet.getRotation().angle)).toEqual([90, 180, 90]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(361);
  expect((await new AxeBuilder({ page }).include('main').analyze()).violations).toEqual([]);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('organizer-private');
});

test('page organization and size reports export after offline setup', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  const input = pdfFile('offline-organize.pdf', await createTextPdf(['One', 'Two']));
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  await page.goto('/pdf/pdf-organizer/');
  await page.locator('input[type=file]').setInputFiles(input);
  await page.getByRole('button', { name: 'Move item 2 up' }).click();
  await page.getByRole('button', { name: 'Save organized PDF' }).click();
  expect(await downloadedText(page, 'Download organized PDF')).toEqual(['Two', 'One']);
  await page.goto('/pdf/pdf-size-analyzer/');
  await page.locator('input[type=file]').setInputFiles(input);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download size report' }).click(),
  ]);
  expect(await readFile((await download.path())!, 'utf8')).toContain('Pages: 2');
});
