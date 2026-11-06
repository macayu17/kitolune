import { readFile } from 'node:fs/promises';
import { encode } from 'jpeg-js';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile, readPdfText, watchNetwork } from './support';

function minimalPdf(): Uint8Array {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 10 10] >>',
  ];
  let text = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, body] of objects.entries()) {
    offsets.push(Buffer.byteLength(text));
    text += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }
  const start = Buffer.byteLength(text);
  text += `xref\n0 4\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n${start}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(text));
}

test('compression keeps the original when structural repacking cannot reduce its size', async ({
  page,
}) => {
  const original = minimalPdf();
  expect((await PDFDocument.load(original)).getPageCount()).toBe(1);
  await page.goto('/pdf/compress-pdf/');
  await page.getByText('Related tools', { exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Repair & size' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Repair PDF', exact: true })).toBeVisible();
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles(pdfFile('tiny.pdf', original));
  await page.getByRole('button', { name: 'Compress PDF', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('No size reduction found.');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
  await expect(
    page.getByText('Supported JPEG photos are recompressed.', { exact: false }),
  ).toBeVisible();
});

test('a successful structural compression is actually smaller and preserves every page of text', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const pages = Array.from({ length: 8 }, (_, index) => `PRIVATE_COMPRESSION_PAGE_${index + 1}`);
  const document = await PDFDocument.load(await createTextPdf(pages));
  const original = await document.save({ useObjectStreams: false });
  await page.goto('/pdf/compress-pdf/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('PRIVATE_COMPRESSION_NAME.pdf', original));
  await page.getByRole('button', { name: 'Compress PDF', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download PDF', exact: true });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect((await readFile((await download.path())!)).byteLength).toBeLessThan(original.byteLength);
  expect(await readPdfText(await download.path())).toEqual(pages);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_COMPRESSION');
});

test('a JPEG photo becomes smaller while its text and page size stay', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const width = 1800;
  const height = 900;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      pixels[index] = Math.round((x / width) * 255);
      pixels[index + 1] = Math.round((y / height) * 255);
      pixels[index + 2] = (x + y) % 64;
      pixels[index + 3] = 255;
    }
  }
  const document = await PDFDocument.create();
  const image = await document.embedJpg(
    new Uint8Array(encode({ data: pixels, width, height }, 95).data),
  );
  const sheet = document.addPage([612, 792]);
  sheet.drawImage(image, { x: 72, y: 180, width: 468, height: 360 });
  sheet.drawText('PRIVATE_JPEG_TEXT', {
    x: 72,
    y: 700,
    size: 18,
    font: await document.embedFont(StandardFonts.Helvetica),
  });
  const original = await document.save({ useObjectStreams: false });
  await page.goto('/pdf/compress-pdf/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles(pdfFile('PRIVATE_JPEG_NAME.pdf', original));
  await page.getByRole('button', { name: 'Compress PDF', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download PDF', exact: true });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const output = await readFile((await download.path())!);
  expect(output.byteLength).toBeLessThan(original.byteLength);
  expect(await readPdfText(await download.path())).toContain('PRIVATE_JPEG_TEXT');
  const saved = await PDFDocument.load(output);
  expect(saved.getPage(0).getWidth()).toBeCloseTo(612, 0);
  expect(saved.getPage(0).getHeight()).toBeCloseTo(792, 0);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_JPEG');
});
