import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { readZip } from '../apps/web/src/lib/file-tools';
import { encode } from 'jpeg-js';
import { PDFBool, PDFDocument, PDFName } from 'pdf-lib';
import {
  createEncryptedMarkerPdf,
  createTextPdf,
  pdfFile,
  waitForOfflineCore,
  watchNetwork,
} from './support';

async function fixture() {
  const pdf = await PDFDocument.load(await createTextPdf(['PRIVATE_PDF_INSPECTION']));
  pdf.catalog.set(PDFName.of('Version'), PDFName.of('2.0'));
  pdf.catalog.set(PDFName.of('MarkInfo'), pdf.context.obj({ Marked: PDFBool.True }));
  const image = await pdf.embedPng(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+rEAAAAASUVORK5CYII=',
  );
  const sheet = pdf.getPage(0);
  sheet.drawImage(image, { x: 30, y: 30 });
  sheet.node.set(
    PDFName.of('Annots'),
    pdf.context.obj([
      pdf.context.register(
        pdf.context.obj({
          Type: 'Annot',
          Subtype: 'Text',
          Rect: [45, 45, 62, 62],
        }),
      ),
    ]),
  );
  await pdf.attach(new Uint8Array([0, 23, 254, 1]), '../../private.txt');
  await pdf.attach(new Uint8Array([9, 3]), 'private.txt');
  return pdfFile('private-inspection.pdf', await pdf.save());
}

async function download(page: Page, name: string) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name }).click(),
  ]);
  return readFile((await file.path())!);
}

test('structure report identifies PDF features and accepts encrypted headers at phone width', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-structure/');
  const input = page.locator('input[type=file]');
  await input.setInputFiles(await fixture());
  const report = (await download(page, 'Download structure report')).toString();
  expect(report).toContain('Catalog version: 2.0');
  expect(report).toContain('Tags declared: yes');
  expect(report).toContain('Embedded file entries: 2');
  expect(report).toMatch(/Image color spaces[\s\S]+DeviceRGB: 1/);
  expect(report).toContain('Page annotation types\nText: 1');
  expect(report).toContain('Helvetica');
  await input.setInputFiles(pdfFile('encrypted-marker.pdf', createEncryptedMarkerPdf()));
  await expect(page.locator('.text-preview')).toContainText('Encryption: present');
  expect((await download(page, 'Download structure report')).toString()).toContain(
    'PDF header version: 1.4',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/PRIVATE_PDF_INSPECTION|private-inspection/);
});

test('extracts exact attachment bytes as a safe ZIP and handles an empty document', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const network = await watchNetwork(context);
  await page.goto('/pdf/extract-pdf-attachments/');
  const input = page.locator('input[type=file]');
  const extract = page.getByRole('button', { name: 'Extract attachments', exact: true });
  await input.setInputFiles(pdfFile('empty.pdf', await createTextPdf(['Empty'])));
  await extract.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('No embedded attachments');
  await input.setInputFiles(await fixture());
  await extract.click();
  const entries = readZip(await download(page, 'Download attachment ZIP'));
  expect(Object.keys(entries)).toEqual(['001-private.txt', '002-private.txt']);
  expect(
    Object.values(entries)
      .map((bytes) => Array.from(bytes))
      .sort(),
  ).toEqual([
    [0, 23, 254, 1],
    [9, 3],
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/PRIVATE_PDF_INSPECTION|private-inspection/);
});

test('exports embedded JPEG bytes and a decoded PNG at phone width', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const network = await watchNetwork(context);
  const doc = await PDFDocument.create();
  const jpg = encode(
    { data: Buffer.from([20, 40, 80, 255, 200, 15, 7, 255]), width: 2, height: 1 },
    90,
  ).data;
  const jpeg = await doc.embedJpg(Uint8Array.from(jpg));
  const rgba = await doc.embedPng(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+rEAAAAASUVORK5CYII=',
  );
  for (let index = 0; index < 2; index += 1) {
    const sheet = doc.addPage();
    sheet.drawImage(jpeg);
    sheet.drawImage(rgba);
  }
  await page.goto('/pdf/extract-pdf-images/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('private-images.pdf', await doc.save()));
  await page.getByRole('button', { name: 'Extract images', exact: true }).click();
  const entries = Object.entries(readZip(await download(page, 'Download embedded image ZIP')));
  expect(entries).toHaveLength(2);
  expect(Buffer.from(entries.find(([name]) => name.endsWith('.jpg'))![1])).toEqual(jpg);
  const png = entries.find(([name]) => name.endsWith('.png'))![1];
  const dimensions = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(
      new Blob([Uint8Array.from(bytes)], { type: 'image/png' }),
    );
    const size = [bitmap.width, bitmap.height];
    bitmap.close();
    return size;
  }, Array.from(png));
  expect(dimensions).toEqual([1, 1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('private-images');
});

test('downloads PDF reports and attachments after offline setup', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  const pdf = await fixture();
  await page.goto('/pdf/pdf-structure/');
  await page.locator('input[type=file]').setInputFiles(pdf);
  expect((await download(page, 'Download structure report')).toString()).toContain(
    'Embedded file entries: 2',
  );
  await page.goto('/pdf/extract-pdf-attachments/');
  await page.locator('input[type=file]').setInputFiles(pdf);
  await page.getByRole('button', { name: 'Extract attachments' }).click();
  expect(Object.keys(readZip(await download(page, 'Download attachment ZIP')))).toHaveLength(2);
  await page.goto('/pdf/extract-pdf-images/');
  await page.locator('input[type=file]').setInputFiles(pdf);
  await page.getByRole('button', { name: 'Extract images' }).click();
  expect(Object.keys(readZip(await download(page, 'Download embedded image ZIP')))).toEqual([
    'image-001.png',
  ]);
});

test('metadata editor loads existing values and changes only the edited field', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const network = await watchNetwork(context);
  const doc = await PDFDocument.load(await createTextPdf(['Metadata sample page']));
  const subject = 'Private subject '.repeat(24).trimEnd();
  doc.setTitle('Before');
  doc.setAuthor('Original author');
  doc.setSubject(subject);
  doc.setKeywords(['one', 'two']);
  await page.goto('/pdf/edit-pdf-info/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('private-info.pdf', await doc.save()));
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Before');
  await expect(page.getByLabel('Subject', { exact: true })).toHaveValue(subject);
  await page.getByLabel('Title', { exact: true }).fill('After');
  await page.getByRole('button', { name: 'Save info' }).click();
  const result = await PDFDocument.load(await download(page, 'Download PDF'));
  expect(result.getTitle()).toBe('After');
  expect(result.getAuthor()).toBe('Original author');
  expect(result.getSubject()).toBe(subject);
  expect(result.getKeywords()).toBe('one two');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('Private subject');
});
