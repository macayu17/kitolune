import { readFile } from 'node:fs/promises';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFString } from 'pdf-lib';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createTextPdf, pdfFile, watchNetwork } from './support';

// A tall window keeps the toolbar and the whole page on screen, so clicking a tool never
// scrolls the page out from under the pointer.
test.use({ viewport: { width: 1280, height: 1800 } });

// createTextPdf draws 18pt text at x=72, baseline y=720 on a 612x792 page.
const LINE_Y = 726;

type Mark = { subtype: string; contents?: string; colour?: number[]; page: number };

async function marks(bytes: Uint8Array): Promise<Mark[]> {
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPages().flatMap((sheet, page) => {
    const list = sheet.node.lookupMaybe(PDFName.of('Annots'), PDFArray)?.asArray() ?? [];
    return list.map((ref) => {
      const dict = pdf.context.lookup(ref, PDFDict);
      const contents = dict.lookupMaybe(PDFName.of('Contents'), PDFString);
      const colour = dict.lookupMaybe(PDFName.of('C'), PDFArray);
      return {
        subtype: dict.get(PDFName.of('Subtype'))!.toString(),
        contents: contents?.decodeText(),
        colour: colour?.asArray().map((value) => (value as PDFNumber).asNumber()),
        page,
      };
    });
  });
}

async function open(page: Page, bytes: Uint8Array): Promise<Locator> {
  await page.goto('/pdf/studio/');
  await page.getByLabel('Open a PDF in Studio').setInputFiles(pdfFile('studio-private.pdf', bytes));
  const image = page.getByRole('img', { name: 'Page 1', exact: true });
  await expect(image).toBeVisible();
  return image;
}

/** Page point (PDF units, origin bottom-left) to a screen point on the rendered page. */
async function at(image: Locator, x: number, y: number): Promise<[number, number]> {
  const box = (await image.boundingBox())!;
  return [box.x + (x / 612) * box.width, box.y + ((792 - y) / 792) * box.height];
}

async function drag(page: Page, image: Locator, from: [number, number], to: [number, number]) {
  const start = await at(image, ...from);
  const end = await at(image, ...to);
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(...end, { steps: 10 });
  await page.mouse.up();
}

async function click(page: Page, image: Locator, x: number, y: number) {
  await page.mouse.click(...(await at(image, x, y)));
}

const tool = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function download(page: Page): Promise<Uint8Array> {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    tool(page, 'Download PDF').click(),
  ]);
  return readFile((await file.path())!);
}

test('colours, underline, strike-out, notes and removing a mark all save into the PDF', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  const image = await open(
    page,
    await createTextPdf(['Alpha beta gamma delta epsilon zeta eta theta']),
  );
  // Highlight in green: pick the tool and colour first, then drag over text.
  await tool(page, 'Highlight').click();
  await page.getByRole('button', { name: 'Green', exact: true }).click();
  await drag(page, image, [74, LINE_Y], [120, LINE_Y]);
  // Underline and strike out: select text first, then pick the tool.
  await tool(page, 'Select').click();
  await drag(page, image, [140, LINE_Y], [200, LINE_Y]);
  await tool(page, 'Underline').click();
  await drag(page, image, [220, LINE_Y], [280, LINE_Y]);
  await tool(page, 'Strike out').click();
  await drag(page, image, [300, LINE_Y], [360, LINE_Y]);
  await tool(page, 'Highlight').click();
  // Click the green highlight to select it, then attach a note.
  await tool(page, 'Select').click();
  await click(page, image, 95, LINE_Y);
  const note = page.getByRole('textbox', { name: 'Note' });
  await expect(note).toBeVisible();
  await note.fill('Check this figure');
  // Select the last highlight and remove it.
  await click(page, image, 330, LINE_Y);
  await expect(tool(page, 'Remove mark')).toBeEnabled();
  await tool(page, 'Remove mark').click();
  const saved = await marks(await download(page));
  const types = saved.map((mark) => mark.subtype).sort();
  expect(types).toEqual(['/Highlight', '/StrikeOut', '/Underline']);
  const highlight = saved.find((mark) => mark.subtype === '/Highlight')!;
  expect(highlight.contents).toBe('Check this figure');
  // Green #3FBF6B, not the default yellow.
  expect(highlight.colour![1]!).toBeGreaterThan(highlight.colour![0]!);
  expect(network.external).toEqual([]);
});

test('draws shapes, undoes a pen stroke, and sets pen thickness', async ({ page }) => {
  const image = await open(page, await createTextPdf(['Shape fixture']));
  await tool(page, 'Rectangle').click();
  await drag(page, image, [80, 600], [200, 520]);
  await tool(page, 'Ellipse').click();
  await drag(page, image, [260, 600], [380, 520]);
  await tool(page, 'Arrow').click();
  await drag(page, image, [80, 450], [300, 400]);
  await tool(page, 'Draw').click();
  await page.getByRole('button', { name: 'Thick', exact: true }).click();
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  await drag(page, image, [80, 300], [300, 250]);
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  // A second stroke, undone, must not be saved.
  await drag(page, image, [80, 200], [300, 150]);
  await tool(page, 'Undo').click();
  const saved = await marks(await download(page));
  expect(saved.map((mark) => mark.subtype).sort()).toEqual(['/Circle', '/Ink', '/Line', '/Square']);
  const pdf = await PDFDocument.load(await download(page));
  const ink = pdf
    .getPage(0)
    .node.lookup(PDFName.of('Annots'), PDFArray)
    .asArray()
    .map((ref) => pdf.context.lookup(ref, PDFDict))
    .find((dict) => dict.get(PDFName.of('Subtype'))!.toString() === '/Ink')!;
  const border = ink.lookupMaybe(PDFName.of('BS'), PDFDict);
  expect(border?.lookup(PDFName.of('W'), PDFNumber).asNumber()).toBe(8);
});

test('pins a note and places an image such as a signature', async ({ page }) => {
  const image = await open(page, await createTextPdf(['Note fixture']));
  await tool(page, 'Add note').click();
  await click(page, image, 400, 600);
  const note = page.getByRole('textbox', { name: 'Note' });
  await expect(note).toBeFocused();
  await note.fill('Reply by Friday');
  await tool(page, 'Add image').click();
  const chooser = page.waitForEvent('filechooser');
  await click(page, image, 200, 300);
  const signature = await readFile('apps/web/public/samples/sample-scan.jpg');
  await (
    await chooser
  ).setFiles({ name: 'signature.jpg', mimeType: 'image/jpeg', buffer: signature });
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  await expect
    .poll(async () => (await marks(await download(page))).map((mark) => mark.subtype).sort())
    .toEqual(['/Stamp', '/Text']);
  const saved = await marks(await download(page));
  expect(saved.find((mark) => mark.subtype === '/Text')?.contents).toBe('Reply by Friday');
});

test('removes a highlight that another app added', async ({ page }) => {
  const pdf = await PDFDocument.load(await createTextPdf(['Existing mark fixture']));
  const quad = [72, 740, 250, 740, 72, 715, 250, 715];
  const mark = pdf.context.obj({
    Type: 'Annot',
    Subtype: 'Highlight',
    Rect: [72, 715, 250, 740],
    QuadPoints: quad,
    C: [1, 0.8, 0.2],
    F: 4,
  });
  pdf.getPage(0).node.set(PDFName.of('Annots'), pdf.context.obj([pdf.context.register(mark)]));
  const image = await open(page, await pdf.save());
  await click(page, image, 150, 727);
  await expect(tool(page, 'Remove mark')).toBeEnabled();
  await tool(page, 'Remove mark').click();
  expect(await marks(await download(page))).toEqual([]);
});

test('rotates and deletes pages without losing marks', async ({ page }) => {
  const image = await open(page, await createTextPdf(['Page one', 'Page two', 'Page three']));
  await tool(page, 'Draw').click();
  await drag(page, image, [80, 500], [300, 450]);
  await tool(page, 'Select').click();
  await tool(page, 'Next page').click();
  await expect(page.getByTestId('studio-page-status')).toContainText('Page 2 of 3');
  page.once('dialog', (dialog) => void dialog.accept());
  await tool(page, 'Delete page').click();
  await expect(page.getByTestId('studio-page-status')).toContainText('of 2');
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  await tool(page, 'Rotate page').click();
  await expect(page.getByTestId('studio-page-status')).toContainText('of 2');
  const bytes = await download(page);
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBe(2);
  expect(pdf.getPages().map((sheet) => sheet.getRotation().angle)).toEqual([90, 0]);
  expect((await marks(bytes)).map((mark) => `${mark.subtype}@${mark.page}`)).toEqual(['/Ink@0']);
});

test('copies selected text to the clipboard', async ({ page, context, browserName }) => {
  test.skip(
    browserName !== 'chromium',
    'Clipboard read permission is Chromium-only in Playwright.',
  );
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const image = await open(page, await createTextPdf(['Clipboard sentence here']));
  await drag(page, image, [74, LINE_Y], [200, LINE_Y]);
  await tool(page, 'Copy text').click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('Clipboard');
});

test('opens a 100 MiB PDF', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const { randomBytes } = await import('node:crypto');
  const { writeFile } = await import('node:fs/promises');
  const pdf = await PDFDocument.load(await createTextPdf(['Large file fixture']));
  // Incompressible padding stands in for the big scanned images of a large real PDF.
  pdf.context.register(pdf.context.stream(randomBytes(100 * 1024 * 1024)));
  const path = testInfo.outputPath('large.pdf');
  await writeFile(path, await pdf.save());
  await page.goto('/pdf/studio/');
  await page.getByLabel('Open a PDF in Studio').setInputFiles(path);
  await expect(page.getByRole('img', { name: 'Page 1', exact: true })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.getByTestId('studio-page-status')).toContainText('of 1');
});
