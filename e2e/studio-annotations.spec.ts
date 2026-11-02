import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { expect, test } from '@playwright/test';
import { countLetterPageInk, createTextPdf, pdfFile, watchNetwork } from './support';

test('read-only Studio includes an existing annotation appearance', async ({ page, context }) => {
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
  expect(
    await countLetterPageInk(image, [78, 610, 280, 24]),
    'Annotation text must be visible.',
  ).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await expect(page.getByLabel('PDF pages')).toHaveCount(0);
  expect(network.external).toEqual([]);
});
