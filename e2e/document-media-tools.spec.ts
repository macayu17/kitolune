import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { degrees, PDFDocument } from 'pdf-lib';
import { readZip } from '../apps/web/src/lib/file-tools';
import { createTextPdf, pdfFile, readPdfText, waitForOfflineCore, watchNetwork } from './support';

const MARK = 'PRIVATE_DOC_MARK';

async function download(page: Page, name: string) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name, exact: true }).click(),
  ]);
  return readFile((await file.path())!);
}

test('PDF to Word writes an editable document from the text layer, locally', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-to-word/');
  await page
    .locator('input[type=file]')
    .setInputFiles(
      pdfFile('PRIVATE_NAME.pdf', await createTextPdf([`${MARK} first page`, 'second'])),
    );
  const docx = readZip(new Uint8Array(await download(page, 'Download Word document')));
  expect(new TextDecoder().decode(docx['word/document.xml']!)).toContain(`${MARK} first page`);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE');
  expect(network.external).toEqual([]);
});

test('Summarize PDF quotes the document without a network service', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/summarize-pdf/');
  await page.getByRole('button', { name: /Try a sample PDF/ }).click();
  await expect(page.locator('pre.text-preview')).toContainText('Key terms:');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('Markdown to PDF lays out headings and lists as text', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/markdown-to-pdf/');
  await page.getByLabel('Markdown source').fill(`# ${MARK}\n\n- first item\n- second item`);
  await page.getByRole('button', { name: 'Create PDF', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download text PDF', exact: true }).click(),
  ]);
  const text = (await readPdfText((await file.path())!)).join(' ');
  expect(text).toContain(MARK);
  expect(text).toContain('first item');
  expect(JSON.stringify(network.requests)).not.toContain(MARK);
  expect(network.external).toEqual([]);
});

test('Fill PDF forms saves typed answers that read back', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/fill-pdf-form/');
  await page.getByRole('button', { name: /Try a sample PDF/ }).click();
  await page.getByLabel('Full name', { exact: true }).fill(MARK);
  await page.getByLabel('Ticket type').selectOption('VIP');
  await page.getByLabel(/^Flatten/).check();
  await page.getByRole('button', { name: 'Save filled PDF', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download filled PDF', exact: true }).click(),
  ]);
  expect((await readPdfText((await file.path())!)).join(' ')).toContain(MARK);
  expect(JSON.stringify(network.requests)).not.toContain(MARK);
  expect(network.external).toEqual([]);
});

test('OCR reads a scanned page with the self-hosted engine only', async ({ page, context }) => {
  test.setTimeout(180_000);
  const network = await watchNetwork(context);
  await page.goto('/pdf/ocr-pdf/');
  await page.getByRole('button', { name: /Try a sample PDF/ }).click();
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'On the page' })).toHaveAttribute(
    'aria-selected',
    'true',
    { timeout: 150_000 },
  );
  await expect(
    page.locator('.ocr-text-layer span').filter({ hasText: 'INVOICE' }).first(),
  ).toBeAttached();
  await page.getByRole('tab', { name: 'Plain text' }).click();
  const text = page.locator('pre.text-preview');
  await expect(text).toContainText('INVOICE');
  await expect(text).toContainText('37.50');
  const [searchable] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download searchable PDF' }).click(),
  ]);
  expect((await readPdfText((await searchable.path())!))[0]).toContain('Harbour Road');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  expect(network.requests.some((request) => request.url.includes('/ocr/lang/'))).toBe(true);
});

test('searchable PDF preserves all pages, their order, and page size', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const original = await PDFDocument.load(
    await readFile('apps/web/public/samples/sample-scan.pdf'),
  );
  const second = await PDFDocument.load(await createTextPdf(['SECOND PAGE PRIVATE SAMPLE']));
  const [next] = await original.copyPages(second, [0]);
  original.addPage(next!);
  const sizes = original.getPages().map((item) => item.getSize());
  await page.goto('/pdf/ocr-pdf/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_SCAN_NAME.pdf', await original.save()));
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download searchable PDF' });
  await expect(link).toBeVisible({ timeout: 90_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const path = (await download.path())!;
  const pages = await readPdfText(path);
  expect(pages).toHaveLength(2);
  expect(pages[0]).toContain('Harbour Road');
  expect(pages[1]!.replace(/\s+/g, ' ')).toContain('SECOND PAGE PRIVATE SAMPLE');
  const exported = await PDFDocument.load(await readFile(path));
  for (const [index, item] of exported.getPages().entries()) {
    expect(Math.abs(item.getWidth() - sizes[index]!.width)).toBeLessThan(1);
    expect(Math.abs(item.getHeight() - sizes[index]!.height)).toBeLessThan(1);
  }
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  expect(JSON.stringify(network.requests)).not.toMatch(/PRIVATE_SCAN_NAME|SECOND PAGE PRIVATE/);
});

test('a 25-page scan becomes searchable on every page and keeps the original scan', async ({
  page,
  context,
}) => {
  test.setTimeout(420_000);
  const network = await watchNetwork(context);
  const scan = await PDFDocument.load(await readFile('apps/web/public/samples/sample-scan.pdf'));
  const book = await PDFDocument.create();
  for (let index = 0; index < 25; index += 1) {
    if (index !== 21) {
      const [copy] = await book.copyPages(scan, [0]);
      book.addPage(copy!);
      continue;
    }
    // A scan stored sideways and shown upright by /Rotate: the text layer must follow it.
    const source = scan.getPage(0);
    const { width, height } = source.getSize();
    const sideways = book.addPage([height, width]);
    sideways.drawPage(await book.embedPage(source), { x: height, y: 0, rotate: degrees(90) });
    sideways.setRotation(degrees(90));
  }
  const input = await book.save();
  await page.goto('/pdf/ocr-pdf/');
  await page.locator('input[type=file]').setInputFiles(pdfFile('PRIVATE_BOOK.pdf', input));
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(/of 25/);
  const link = page.getByRole('link', { name: 'Download searchable PDF' });
  await expect(link).toBeVisible({ timeout: 400_000 });
  await expect(page.getByText('Showing the first 20 of 25 pages.', { exact: false })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const path = (await download.path())!;
  const pages = await readPdfText(path);
  expect(pages).toHaveLength(25);
  for (const text of pages) expect(text).toContain('INVOICE');
  const exported = await PDFDocument.load(await readFile(path));
  expect(exported.getPage(21).getRotation().angle).toBe(90);
  // Original pages are kept, not re-encoded: the output is only slightly larger than the input.
  expect((await readFile(path)).byteLength).toBeLessThan(input.byteLength * 1.5 + 200_000);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/PRIVATE_BOOK|Harbour/);
});

test('searchable PDF downloads offline after installing both verified engine packs', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await page.getByRole('button', { name: 'Install PDF Studio pack', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('PDF Studio pack verified');
  await page.getByRole('button', { name: 'Install OCR pack', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('OCR pack verified');
  await context.setOffline(true);
  await page.goto('/pdf/ocr-pdf/');
  await page.getByRole('button', { name: 'Try a sample PDF' }).click();
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download searchable PDF' }).click(),
  ]);
  expect((await readPdfText((await download.path())!))[0]).toContain('Harbour Road');
});

test('Image to text reads a photo of a page without uploading it', async ({ page, context }) => {
  test.setTimeout(180_000);
  const network = await watchNetwork(context);
  await page.goto('/images/image-to-text/');
  await page.getByRole('button', { name: /Try a sample image/ }).click();
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  const plainText = page.getByRole('tab', { name: 'Plain text' });
  await expect(plainText).toBeVisible({ timeout: 150_000 });
  await plainText.click();
  await expect(page.locator('pre.text-preview')).toContainText('Ada Lovelace');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('Audio tools trim and generate WAV files on the device', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/media/audio-trimmer/');
  await page.getByRole('button', { name: /Try a sample audio file/ }).click();
  await page.getByLabel('Start (seconds)').fill('1');
  await page.getByLabel('End (seconds)').fill('3');
  await page.getByRole('button', { name: 'Trim audio', exact: true }).click();
  await expect(page.locator('.result-stats')).toContainText('2.00 seconds');
  const wav = await download(page, 'Download WAV');
  expect(wav.subarray(0, 4).toString()).toBe('RIFF');
  expect(wav.readUInt32LE(24)).toBe(44_100);

  await page.goto('/media/dtmf-generator/');
  await page.getByLabel(/Keys/).fill('123#');
  await page.getByRole('button', { name: 'Generate tones', exact: true }).click();
  await expect(page.locator('.result-stats')).toContainText('1.04 seconds');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('OCR keeps existing selectable text once and adds text to the scanned page', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const keyword = 'Existing selectable text stays once';
  const input = await PDFDocument.load(await createTextPdf([keyword]));
  const scan = await PDFDocument.load(await readFile('apps/web/public/samples/sample-scan.pdf'));
  const [scannedPage] = await input.copyPages(scan, [0]);
  input.addPage(scannedPage!);
  await page.goto('/pdf/ocr-pdf/');
  await page
    .getByLabel('Choose a scanned PDF')
    .setInputFiles(pdfFile('mixed.pdf', await input.save()));
  await page.getByRole('button', { name: 'Recognize text' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download searchable PDF' }).click({ timeout: 90_000 }),
  ]);
  const text = await readPdfText((await download.path())!);
  expect(text[0]?.replace(/\s+/g, ' ')).toBe(keyword);
  expect(text[1]).toContain('Harbour Road');
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('Existing selectable text');
});

test('OCR returns an already searchable PDF byte for byte without starting recognition', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const input = await createTextPdf(['This page is already searchable', 'So is the second page']);
  await page.goto('/pdf/ocr-pdf/');
  await page
    .getByLabel('Choose a scanned PDF')
    .setInputFiles(pdfFile('already-searchable.pdf', input));
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download searchable PDF' }).click({ timeout: 90_000 }),
  ]);
  expect((await readFile((await download.path())!)).equals(Buffer.from(input))).toBe(true);
  expect(network.requests.some(({ url }) => new URL(url).pathname.startsWith('/ocr/'))).toBe(false);
  expect(network.external).toEqual([]);
});
