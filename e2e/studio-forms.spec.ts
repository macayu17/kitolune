import { PDFDocument, rgb } from 'pdf-lib';
import { expect, test } from '@playwright/test';
import {
  countLetterPageInk,
  createTextPdf,
  installEgressTrap,
  pdfFile,
  readTrap,
  watchNetwork,
} from './support';

test('read-only Studio preview includes the populated form value', async ({ page, context }) => {
  await installEgressTrap(context);
  const network = await watchNetwork(context);
  await page.goto('/pdf/studio/');
  if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
    await expect(
      page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
    ).toBeVisible();
    test.skip(true, 'Worker canvas is unavailable; form appearance cannot be tested.');
  }
  const pdf = await PDFDocument.load(await createTextPdf(['Synthetic form preview']));
  const field = pdf.getForm().createTextField('synthetic-value');
  field.setText('SYNTHETIC VALUE');
  field.addToPage(pdf.getPage(0), {
    x: 72,
    y: 600,
    width: 300,
    height: 40,
    borderWidth: 0,
    backgroundColor: rgb(1, 1, 1),
    textColor: rgb(0, 0, 0),
  });
  field.setFontSize(18);
  const input = page.locator('label input[type=file]');
  await expect(input).toBeEnabled();
  await input.setInputFiles(pdfFile('synthetic-filled-form.pdf', await pdf.save()));
  const image = page.getByRole('img', { name: 'Page 1', exact: true });
  await expect(image).toBeVisible();
  const inkPixels = await countLetterPageInk(image, [78, 610, 280, 24]);
  expect(
    inkPixels,
    'The field interior must contain visible text, not a blank rectangle.',
  ).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await expect(page.getByLabel('PDF pages')).toHaveCount(0);
  expect(network.external).toEqual([]);
  expect(
    (await readTrap(page)).filter((entry) => entry.detail.includes('SYNTHETIC VALUE')),
  ).toEqual([]);
});
