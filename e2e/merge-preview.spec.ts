import { expect, test } from '@playwright/test';
import {
  addFilesToMerge,
  createTextPdf,
  expectPageCounts,
  pdfFile,
  readPdfText,
  watchNetwork,
} from './support';

test.use({ serviceWorkers: 'block', actionTimeout: 15_000 });

test('missing optional preview assets show a finite fallback and do not block merge', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.route('**/pdfium/*', (route) =>
    route.fulfill({ status: 503, body: 'Synthetic missing pack' }),
  );
  await page.goto('/pdf/merge/');
  await addFilesToMerge(page, [
    pdfFile('first.pdf', await createTextPdf(['FIRST'])),
    pdfFile('second.pdf', await createTextPdf(['SECOND'])),
  ]);
  await expectPageCounts(page, 2);
  await expect(page.getByText('Preview unavailable.', { exact: false })).toBeVisible();
  await expect(page.getByText('Preparing the page preview.', { exact: true })).toHaveCount(0);
  await expect(page.locator('.file-preview.is-loading')).toHaveCount(0);
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download merged PDF' }).click(),
  ]);
  expect(await readPdfText(await download.path())).toEqual(['FIRST', 'SECOND']);
  expect(network.external).toEqual([]);
});

test('changing the selected PDF never labels the previous page image as the new file', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const wrapped = URL.createObjectURL(
          new Blob(
            [
              `import ${JSON.stringify(String(url))};
          const encode = OffscreenCanvas.prototype.convertToBlob;
          OffscreenCanvas.prototype.convertToBlob = function(options) {
            return encode.call(this, options).then(blob => new Promise(resolve => setTimeout(() => resolve(blob), 500)));
          };`,
            ],
            { type: 'text/javascript' },
          ),
        );
        super(wrapped, options);
        const terminate = this.terminate.bind(this);
        this.terminate = () => {
          URL.revokeObjectURL(wrapped);
          terminate();
        };
      }
    };
  });
  await page.goto('/pdf/merge/');
  test.skip(
    !(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined')),
    'No worker canvas; preview rendering is unavailable.',
  );
  await addFilesToMerge(page, [
    pdfFile('first.pdf', await createTextPdf(['FIRST'])),
    pdfFile('second.pdf', await createTextPdf(['SECOND'])),
  ]);
  await expectPageCounts(page, 2);
  const first = page.getByRole('img', { name: 'Page 1 of first.pdf', exact: true });
  await expect(first).toBeVisible();
  const original = await first.getAttribute('src');
  const second = page.getByRole('button', { name: /second.pdf/ });
  await second.focus();
  await second.press('Enter');
  const shown = await page.evaluate(
    () => document.querySelector('.preview-sheet img')?.getAttribute('src') ?? null,
  );
  expect(
    shown,
    'The previous document image must disappear before the next document is ready.',
  ).not.toBe(original);
  await expect(page.getByRole('img', { name: 'Page 1 of second.pdf', exact: true })).toBeVisible();
  const selectedPage = page.getByRole('img', { name: 'Page 1 of second.pdf', exact: true });
  await page.getByRole('combobox', { name: 'Preview zoom', exact: true }).selectOption('100');
  const normalWidth = await selectedPage.evaluate((image) => image.getBoundingClientRect().width);
  await page.getByRole('combobox', { name: 'Preview zoom', exact: true }).selectOption('200');
  await expect
    .poll(() => selectedPage.evaluate((image) => image.getBoundingClientRect().width))
    .toBeGreaterThan(normalWidth * 1.8);
  const unclipped = await selectedPage.evaluate((image) => {
    const stage = image.closest('.preview-sheet')!;
    return image.getBoundingClientRect().left >= stage.getBoundingClientRect().left;
  });
  expect(unclipped, 'Zoomed page content must remain reachable from the left edge.').toBe(true);
});
