import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { degrees, PDFDocument } from 'pdf-lib';
import { readZip } from '../apps/web/src/lib/file-tools';
import { createTextPdf, pdfFile, waitForOfflineCore, watchNetwork } from './support';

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
  await page
    .locator('input[type=file]')
    .setInputFiles(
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

test('PDF pages export as real WebP files inside a ZIP', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-to-images/');
  await page
    .locator('input[type=file]')
    .setInputFiles(
      pdfFile(
        'PRIVATE_WEBP_NAME.pdf',
        await createTextPdf(['PRIVATE_WEBP_ONE', 'PRIVATE_WEBP_TWO']),
      ),
    );
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  await page.getByRole('radio', { name: 'WebP', exact: true }).check();
  await page.getByRole('button', { name: 'Create images', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download image ZIP' });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const files = readZip(await readFile((await download.path())!));
  expect(Object.keys(files)).toEqual(['page-001.webp', 'page-002.webp']);
  for (const bytes of Object.values(files)) {
    expect(Buffer.from(bytes.subarray(0, 4)).toString()).toBe('RIFF');
    expect(Buffer.from(bytes.subarray(8, 12)).toString()).toBe('WEBP');
    const dimensions = await page.evaluate(
      async (data) => {
        const image = await createImageBitmap(
          new Blob([new Uint8Array(data)], { type: 'image/webp' }),
        );
        const size = { width: image.width, height: image.height };
        image.close();
        return size;
      },
      [...bytes],
    );
    expect(dimensions).toEqual({ width: 612, height: 792 });
  }
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_WEBP');
});

test('PDF page count reports the displayed orientation and downloads the report', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const document = await PDFDocument.create();
  document.addPage([612, 792]);
  document.addPage([612, 792]).setRotation(degrees(90));
  document.addPage([400, 400]);
  await page.goto('/pdf/pdf-page-size/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_COUNT_NAME.pdf', await document.save()));
  const report = page.locator('pre.text-preview');
  await expect(report).toContainText('Pages: 3');
  await expect(report).toContainText('Portrait: 1 | Landscape: 1 | Square: 1');
  await expect(report).toContainText('rotated 90 degrees (landscape)');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download sizes' }).click(),
  ]);
  expect(await readFile((await download.path())!, 'utf8')).toBe(await report.textContent());
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_COUNT_NAME');
});

test('PDF size report counts a shared image once and works at phone width', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const network = await watchNetwork(context);
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+rEAAAAASUVORK5CYII=',
  );
  for (let index = 0; index < 2; index += 1) pdf.addPage().drawImage(image, { x: 30, y: 30 });
  await pdf.attach(new TextEncoder().encode('PRIVATE_ATTACHMENT_MARKER'), 'example.txt', {
    mimeType: 'text/plain',
  });
  await page.goto('/pdf/pdf-size-analyzer/');
  await page.locator('input[type=file]').setInputFiles(pdfFile('storage.pdf', await pdf.save()));
  const [output] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download size report' }).click(),
  ]);
  const report = await readFile((await output.path())!, 'utf8');
  expect(report).toMatch(/Images: [\d,]+ bytes across 1 streams/);
  expect(report).toMatch(/Attachments: [\d,]+ bytes across 1 streams/);
  expect(report).toContain('PDF header version: 1.7');
  expect(report).toContain('Pages: 2');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_ATTACHMENT_MARKER');
});

test('PDF to TIFF exports exact page dimensions and resolution in a mobile layout', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const network = await watchNetwork(context);
  await page.goto('/pdf/pdf-to-images/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('private-tiff.pdf', await createTextPdf(['TIFF first', 'TIFF second'])));
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  await page.getByRole('radio', { name: 'TIFF', exact: true }).check();
  await page.getByRole('button', { name: 'Create images' }).click();
  const [output] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download image ZIP' }).click(),
  ]);
  const entries = readZip(await readFile((await output.path())!));
  expect(Object.keys(entries)).toEqual(['page-001.tiff', 'page-002.tiff']);
  for (const [name, bytes] of Object.entries(entries)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(Array.from(bytes.subarray(0, 4))).toEqual([73, 73, 42, 0]);
    const directory = view.getUint32(4, true);
    const tags = new Map<number, number>();
    for (let index = 0; index < view.getUint16(directory, true); index += 1) {
      const offset = directory + 2 + 12 * index;
      tags.set(view.getUint16(offset, true), view.getUint32(offset + 8, true));
    }
    expect([tags.get(256), tags.get(257), tags.get(259), tags.get(277)]).toEqual([612, 792, 1, 3]);
    expect(view.getUint32(tags.get(282)!, true)).toBe(72);
    expect(tags.get(279)).toBe(612 * 792 * 3);
    await writeFile(info.outputPath(name), bytes);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('private-tiff');
});

test('PDF to TIFF downloads offline after installing the PDF Studio pack', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Verified with Chromium offline controls.');
  await page.goto('/offline/');
  await waitForOfflineCore(page);
  await page.getByRole('button', { name: 'Install PDF Studio pack', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('PDF Studio pack verified');
  await context.setOffline(true);
  await page.goto('/pdf/pdf-to-images/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('offline-tiff.pdf', await createTextPdf(['Offline TIFF'])));
  await page.getByRole('radio', { name: 'TIFF', exact: true }).check();
  await page.getByRole('button', { name: 'Create images' }).click();
  const [output] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download image', exact: true }).click(),
  ]);
  expect(output.suggestedFilename()).toBe('page-001.tiff');
  expect((await readFile((await output.path())!)).subarray(0, 4).toString('hex')).toBe('49492a00');
});
