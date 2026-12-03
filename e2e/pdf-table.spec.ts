import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readZip } from '../apps/web/src/lib/file-tools';
import { pdfFile, watchNetwork } from './support';

const download = async (page: Page, name: string) => {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name }).click(),
  ]);
  return readFile((await file.path())!);
};

test('extracts aligned PDF cells into CSV and a formula-safe Excel workbook on a phone width', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.setViewportSize({ width: 390, height: 844 });
  const input = await PDFDocument.create();
  const sheet = input.addPage([612, 792]);
  sheet.drawText('Item', { x: 55, y: 735, size: 20 });
  sheet.drawText('Price', { x: 350, y: 735, size: 20 });
  sheet.drawText('Pencil', { x: 55, y: 694, size: 16 });
  sheet.drawText('2.90', { x: 350, y: 694, size: 16 });
  sheet.drawText('Private note', { x: 55, y: 663, size: 16 });
  sheet.drawText('=1+2', { x: 350, y: 663, size: 16 });
  await page.goto('/pdf/pdf-to-csv/');
  await expect(page.getByLabel(/Choose a PDF/)).toBeEnabled();
  await page
    .getByLabel(/Choose a PDF/)
    .setInputFiles(pdfFile('private-table.pdf', await input.save()));
  await page.getByRole('button', { name: 'Extract table' }).click();
  expect((await download(page, 'Download CSV')).toString()).toBe(
    '"Item","Price"\r\n"Pencil","2.90"\r\n"Private note","\'=1+2"\r\n',
  );
  await page.getByRole('combobox', { name: 'Format' }).selectOption('xlsx');
  await page.getByRole('button', { name: 'Extract table' }).click();
  const workbook = readZip(await download(page, 'Download Excel workbook'));
  const xml = new TextDecoder().decode(workbook['xl/worksheets/sheet1.xml']);
  expect(xml).toContain('<c r="B3" t="inlineStr"><is><t xml:space="preserve">=1+2</t>');
  expect(xml).toContain('<c r="B2" t="inlineStr"><is><t xml:space="preserve">2.90</t>');
  expect(xml).not.toMatch(/<f(?:>| )/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/private-table|Private note/);
});
