import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFArray, PDFDict, PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createTextPdf, pdfFile, readPdfText, watchNetwork } from './support';

test('Studio includes an existing annotation appearance', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/studio/');
  if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
    await expect(
      page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
    ).toBeVisible();
    test.skip(true, 'Worker canvas is unavailable; annotation appearance cannot be tested.');
  }
  const pdf = await PDFDocument.load(await createTextPdf(['Synthetic annotation preview']));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const appearance = pdf.context.flateStream('BT /F1 18 Tf 0 g 6 12 Td (ANNOTATION VALUE) Tj ET', {
    Type: 'XObject',
    Subtype: 'Form',
    BBox: [0, 0, 300, 40],
    Resources: { Font: { F1: font.ref } },
  });
  const annotation = pdf.context.obj({
    Type: 'Annot',
    Subtype: 'FreeText',
    Rect: [72, 600, 372, 640],
    AP: { N: pdf.context.register(appearance) },
    F: 4,
  });
  pdf
    .getPage(0)
    .node.set(PDFName.of('Annots'), pdf.context.obj([pdf.context.register(annotation)]));
  const input = page.locator('label input[type=file]');
  await expect(input).toBeEnabled();
  await input.setInputFiles(pdfFile('synthetic-annotation.pdf', await pdf.save()));
  const image = page.getByRole('img', { name: 'Page 1', exact: true });
  await expect(image).toBeVisible();
  const mark = page.getByTestId('studio-annotation-layer').locator('img');
  await expect(mark).toBeVisible();
  const pixels = await mark.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    const canvas = document.createElement('canvas');
    canvas.width = element.naturalWidth;
    canvas.height = element.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(element, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let ink = 0;
    for (let index = 0; index < data.length; index += 4)
      if (data[index]! < 180 && data[index + 3]! > 160) ink += 1;
    return ink;
  });
  expect(pixels).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await expect(page.getByLabel('PDF pages')).toHaveCount(0);
  expect(network.external).toEqual([]);
});

async function markTypes(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  const marks = pdf.getPage(0).node.lookupMaybe(PDFName.of('Annots'), PDFArray);
  return (
    marks
      ?.asArray()
      .map((ref) => pdf.context.lookup(ref, PDFDict).get(PDFName.of('Subtype'))?.toString()) ?? []
  );
}

async function openInStudio(page: Page, bytes: Uint8Array) {
  await page.goto('/pdf/studio/');
  await page.getByLabel('Open a PDF in Studio').setInputFiles(pdfFile('studio-private.pdf', bytes));
  const image = page.getByRole('img', { name: 'Page 1', exact: true });
  await expect(image).toBeVisible();
  await showTop(image);
  return image;
}

async function downloadEdit(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF', exact: true }).click(),
  ]);
  return (await download.path())!;
}

test('selects and highlights a scan after OCR, then downloads and reopens the annotated PDF', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const source = 'apps/web/public/samples/sample-scan.pdf';
  expect(await readPdfText(source)).toEqual(['']);
  await page.goto('/pdf/ocr-pdf/');
  await page.locator('input[type=file]').setInputFiles(source);
  await page.getByRole('button', { name: 'Recognize text', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download searchable PDF' }).click({ timeout: 120_000 }),
  ]);
  const bytes = await readFile((await download.path())!);
  const reader = getDocument({ data: new Uint8Array(bytes) });
  const pdf = await reader.promise;
  const sheet = await pdf.getPage(1);
  const viewport = sheet.getViewport({ scale: 1 });
  const { items } = await sheet.getTextContent();
  const word = items.find((item) => 'str' in item && item.str.includes('INVOICE'));
  expect(word).toBeDefined();
  if (!word || !('str' in word)) throw new Error('No OCR text coordinates.');
  const [x0, y] = viewport.convertToViewportPoint(
    word.transform[4],
    word.transform[5] + word.height / 2,
  );
  const [x1] = viewport.convertToViewportPoint(word.transform[4] + word.width, word.transform[5]);
  await reader.destroy();

  await page.getByRole('button', { name: 'Open in PDF Studio' }).click();
  await expect(page).toHaveURL(/\/pdf\/studio\//);
  const image = page.getByRole('img', { name: 'Page 1', exact: true });
  await expect(image).toBeVisible();
  await showTop(image);
  async function dragWord() {
    const rect = (await image.boundingBox())!;
    await page.mouse.move(
      rect.x + ((x0 + 2) / viewport.width) * rect.width,
      rect.y + (y / viewport.height) * rect.height,
    );
    await page.mouse.down();
    await page.mouse.move(
      rect.x + ((x1 - 2) / viewport.width) * rect.width,
      rect.y + (y / viewport.height) * rect.height,
      { steps: 9 },
    );
    await page.mouse.up();
  }
  await dragWord();
  await expect(page.getByRole('button', { name: 'Copy text' })).toBeEnabled();
  await page.getByRole('button', { name: 'Highlight', exact: true }).click();
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  await expect(undo).toBeEnabled();
  await undo.click();
  const redo = page.getByRole('button', { name: 'Redo', exact: true });
  await expect(redo).toBeEnabled();
  await redo.click();
  const result = await downloadEdit(page);
  expect(await markTypes(await readFile(result))).toContain('/Highlight');
  expect((await readPdfText(result))[0]).toContain('INVOICE');
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await page.getByLabel('Open a PDF in Studio').setInputFiles(result);
  await expect(page.getByRole('img', { name: 'Page 1', exact: true })).toBeVisible();
  expect(await markTypes(await readFile(await downloadEdit(page)))).toContain('/Highlight');
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toMatch(/studio-private|Harbour Road/);
});

test('draws on a page and saves ink without changing the original text', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const image = await openInStudio(page, await createTextPdf(['Studio ink fixture']));
  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  await showTop(image);
  const box = (await image.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 85);
  await page.mouse.down();
  await page.mouse.move(box.x + 180, box.y + 125, { steps: 12 });
  await page.mouse.move(box.x + 220, box.y + 82, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  const path = await downloadEdit(page);
  expect(await markTypes(await readFile(path))).toContain('/Ink');
  expect((await readPdfText(path))[0]).toContain('Studio ink fixture');
  expect(network.external).toEqual([]);
});

test('places one text note and saves it as a FreeText annotation', async ({ page, context }) => {
  const network = await watchNetwork(context);
  const image = await openInStudio(page, await createTextPdf(['Studio note fixture']));
  await page.getByRole('button', { name: 'Add text', exact: true }).click();
  await showTop(image);
  const box = (await image.boundingBox())!;
  await page.mouse.click(box.x + 120, box.y + 200);
  await page.keyboard.type('Private margin note');
  await page.mouse.click(box.x + 600, box.y + 500);
  await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const pdf = await PDFDocument.load(await readFile(await downloadEdit(page)));
  const marks = pdf.getPage(0).node.lookupMaybe(PDFName.of('Annots'), PDFArray)?.asArray() ?? [];
  const notes = marks.map((ref) => pdf.context.lookup(ref, PDFDict).get(PDFName.of('Contents')));
  expect(notes.map(String)).toEqual(['(Private margin note)']);
  expect(network.external).toEqual([]);
});

// Browsers differ on how far scrollIntoViewIfNeeded scrolls a tall page; pin its top edge.
async function showTop(image: Locator) {
  await image.evaluate((element) => element.scrollIntoView({ block: 'start' }));
}
