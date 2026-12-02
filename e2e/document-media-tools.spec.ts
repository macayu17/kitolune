import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { readZip } from '../apps/web/src/lib/file-tools';
import { createTextPdf, pdfFile, readPdfText, watchNetwork } from './support';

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
  const text = page.locator('pre.text-preview');
  await expect(text).toContainText('INVOICE', { timeout: 150_000 });
  await expect(text).toContainText('37.50');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  expect(network.requests.some((request) => request.url.includes('/ocr/lang/'))).toBe(true);
});

test('Image to text reads a photo of a page without uploading it', async ({ page, context }) => {
  test.setTimeout(180_000);
  const network = await watchNetwork(context);
  await page.goto('/images/image-to-text/');
  await page.getByRole('button', { name: /Try a sample image/ }).click();
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  await expect(page.locator('pre.text-preview')).toContainText('Ada Lovelace', {
    timeout: 150_000,
  });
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
