import { createRequire } from 'node:module';
import path from 'node:path';
import { encode } from 'jpeg-js';
import { PDFDocument } from 'pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { createTextPdf, pdfFile, watchNetwork } from './support';

// Every tool with a written guide promises that a run sends nothing away. This test keeps that promise honest.
const require = createRequire(path.join(process.cwd(), 'apps/web/package.json'));
const { zipSync } = require('fflate') as {
  zipSync: (files: Record<string, Uint8Array>) => Uint8Array;
};

const MARKER = 'PRIVATE_GUIDE_73192846';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function jpeg(width = 1800, height = 900): Buffer {
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < pixels.length; index += 4) {
    const x = (index / 4) % width;
    pixels[index] = (x * 7) % 256;
    pixels[index + 1] = (index / 4 / width) % 256;
    pixels[index + 2] = (x * 3) % 256;
    pixels[index + 3] = 255;
  }
  return Buffer.from(encode({ data: pixels, width, height }, 95).data);
}

async function photoPdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const image = await document.embedJpg(jpeg());
  document.addPage([612, 792]).drawImage(image, { x: 72, y: 180, width: 468, height: 360 });
  return document.save({ useObjectStreams: false });
}

const file = (name: string, mimeType: string, buffer: Buffer | Uint8Array) => ({
  name: `${MARKER}-${name}`,
  mimeType,
  buffer: Buffer.from(buffer),
});

const download = (page: Page) =>
  expect(
    page
      .locator('main')
      .getByRole('link', { name: /^Download/ })
      .first(),
  ).toBeVisible({
    timeout: 60_000,
  });

async function runText(page: Page, input: string) {
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill(input);
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
}

const cases: Array<[string, (page: Page) => Promise<void>]> = [
  [
    '/pdf/compress-pdf/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(file('photo.pdf', 'application/pdf', await photoPdf()));
      await page.getByRole('button', { name: 'Compress PDF', exact: true }).click();
      await download(page);
    },
  ],
  [
    '/pdf/delete-pages/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(pdfFile(`${MARKER}.pdf`, await createTextPdf([MARKER, 'TWO'])));
      await page.getByLabel('Pages to remove', { exact: true }).fill('2');
      await page.getByRole('button', { name: 'Remove pages', exact: true }).click();
      await download(page);
    },
  ],
  [
    '/pdf/crop-pdf/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(pdfFile(`${MARKER}.pdf`, await createTextPdf([MARKER])));
      await page.getByRole('button', { name: 'Crop pages', exact: true }).click();
      await download(page);
    },
  ],
  [
    '/pdf/jpg-to-pdf/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(file('photo.jpg', 'image/jpeg', jpeg(64, 48)));
      await page.getByRole('button', { name: 'Create PDF', exact: true }).click();
      await download(page);
    },
  ],
  [
    '/pdf/pdf-to-jpg/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(pdfFile(`${MARKER}.pdf`, await createTextPdf([MARKER])));
      await page.getByRole('button', { name: 'Create images', exact: true }).click();
      await download(page);
    },
  ],
  ...[
    '/images/image-compress/',
    '/images/image-convert/',
    '/images/image-resize/',
    '/images/png-to-jpg/',
  ].map(
    (route) =>
      [
        route,
        async (page: Page) => {
          await page.locator('input[type=file]').setInputFiles(file('image.png', 'image/png', png));
          await download(page);
        },
      ] as [string, (page: Page) => Promise<void>],
  ),
  [
    '/images/jpg-to-png/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(file('photo.jpg', 'image/jpeg', jpeg(64, 48)));
      await download(page);
    },
  ],
  ['/text/word-counter/', (page) => runText(page, `${MARKER} two three`)],
  ['/text/case-converter/', (page) => runText(page, MARKER)],
  ['/developer/json-formatter/', (page) => runText(page, `{"secret":"${MARKER}"}`)],
  ['/developer/json-validator/', (page) => runText(page, `{"secret":"${MARKER}"}`)],
  ['/developer/html-encode/', (page) => runText(page, `<b>${MARKER}</b>`)],
  [
    '/developer/hex-to-binary/',
    (page) => runText(page, Buffer.from(MARKER).toString('hex').replace(/../g, '$& ')),
  ],
  [
    '/files/hex-viewer/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(file('note.bin', 'application/octet-stream', Buffer.from(MARKER)));
      await expect(page.locator('pre.text-preview')).toContainText('50 52 49 56');
    },
  ],
  ['/data/csv-to-json/', (page) => runText(page, `name\n${MARKER}`)],
  [
    '/developer/password-generator/',
    async (page) => {
      await page.getByRole('button', { name: 'Run tool', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
    },
  ],
  [
    '/files/zip-creator/',
    async (page) => {
      await page
        .locator('input[type=file]')
        .setInputFiles(file('note.txt', 'text/plain', Buffer.from(MARKER)));
      await download(page);
    },
  ],
  [
    '/files/zip-extractor/',
    async (page) => {
      const zip = zipSync({ [`notes/${MARKER}.txt`]: new TextEncoder().encode(MARKER) });
      await page
        .locator('input[type=file]')
        .setInputFiles(file('archive.zip', 'application/zip', zip));
      await download(page);
    },
  ],
  [
    '/utilities/percentage-calculator/',
    async (page) => {
      await page.getByLabel('Percentage', { exact: true }).fill('15');
      await page.getByLabel('Value', { exact: true }).fill('80');
      await page.getByRole('button', { name: 'Calculate', exact: true }).click();
      await expect(page.locator('pre.text-preview')).toHaveText('12');
    },
  ],
  [
    '/utilities/unit-converter/',
    async (page) => {
      await page.getByLabel('Measurement', { exact: true }).selectOption({ label: 'Length' });
      await page.getByLabel('From', { exact: true }).selectOption({ label: 'Meters (m)' });
      await page.getByLabel('To', { exact: true }).selectOption({ label: 'Centimeters (cm)' });
      await page.getByLabel('Value', { exact: true }).fill('2.5');
      await expect(page.locator('main')).toContainText('250');
    },
  ],
];

for (const [route, run] of cases) {
  test(`${route} runs with no outgoing data`, async ({ page, context }) => {
    test.setTimeout(120_000);
    const network = await watchNetwork(context);
    await page.goto(route);
    await run(page);
    await page.waitForLoadState('networkidle');
    expect(network.external).toEqual([]);
    expect(network.requests.filter((request) => request.method !== 'GET')).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain(MARKER);
  });
}
