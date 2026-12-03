import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PDFDocument, degrees } from 'pdf-lib';
import {
  createEncryptedMarkerPdf,
  createTextPdf,
  pdfFile,
  waitForOfflineCore,
  watchNetwork,
} from './support';

async function rotationOf(file: string): Promise<number[]> {
  const document = await PDFDocument.load(await readFile(file));
  return document.getPages().map((page) => page.getRotation().angle);
}

test('selected pages turn clockwise and keep selectable text without uploading', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/rotate/');
  expect(
    network.requests.some((request) => /\/pdfium\/|\/workers\/studio\./.test(request.url)),
  ).toBe(false);
  await page
    .locator('input[type=file]')
    .setInputFiles(
      pdfFile(
        'PRIVATE_ROTATE_NAME.pdf',
        await createTextPdf(['PRIVATE_ROTATE_1', 'PRIVATE_ROTATE_2', 'PRIVATE_ROTATE_3']),
      ),
    );
  await expect(page.getByRole('status')).toContainText('3 pages ready');
  if (await page.evaluate(() => typeof OffscreenCanvas !== 'undefined')) {
    await expect(
      page.getByRole('figure', { name: 'Adjustment preview' }).locator('img'),
    ).toBeVisible();
  }
  await page.getByRole('radio', { name: '90 degrees clockwise', exact: true }).check();
  await page.getByRole('radio', { name: 'Selected pages', exact: true }).check();
  await page.getByLabel('Pages to rotate', { exact: true }).fill('2');
  await expect(page.getByRole('heading', { name: '1 page will turn' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Rotate PDF', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download rotated PDF' });
  await expect(link).toBeVisible();
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const file = (await download.path())!;
  expect(await rotationOf(file)).toEqual([0, 90, 0]);
  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '3', file], {
    encoding: 'utf8',
    windowsHide: true,
  });
  expect(info).toMatch(/Page\s+2 rot:\s+90/);
  const text = execFileSync('pdftotext', ['-layout', file, '-'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  expect(text).toContain('PRIVATE_ROTATE_1');
  expect(text).toContain('PRIVATE_ROTATE_2');
  expect(text).toContain('PRIVATE_ROTATE_3');
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(link).toBeVisible();
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(link).toHaveCount(0);
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_ROTATE');
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('every page can turn 180 degrees and an existing turn is added to', async ({ page }) => {
  const source = await PDFDocument.load(await createTextPdf(['UPRIGHT', 'ALREADY']));
  source.getPage(1).setRotation(degrees(90));
  await page.goto('/pdf/rotate/');
  await page.locator('input[type=file]').setInputFiles(pdfFile('half.pdf', await source.save()));
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  await page.getByRole('radio', { name: '180 degrees', exact: true }).check();
  await page.getByRole('button', { name: 'Rotate PDF', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download rotated PDF' }).click(),
  ]);
  expect(await rotationOf((await download.path())!)).toEqual([180, 270]);
  const text = execFileSync('pdftotext', [(await download.path())!, '-'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  expect(text).toContain('UPRIGHT');
  expect(text).toContain('ALREADY');
});

test('bad pages and unreadable PDFs do not create a download', async ({ page }) => {
  await page.goto('/pdf/rotate/');
  const picker = page.locator('input[type=file]');
  await picker.setInputFiles(pdfFile('encrypted.pdf', createEncryptedMarkerPdf()));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('encrypted');
  await picker.setInputFiles(pdfFile('broken.pdf', new TextEncoder().encode('%PDF-1.7\nbroken')));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('corrupt');
  await picker.setInputFiles(pdfFile('ok.pdf', await createTextPdf(['ONE', 'TWO', 'THREE'])));
  await expect(page.getByRole('status')).toContainText('3 pages ready');
  await page.getByRole('radio', { name: 'Selected pages', exact: true }).check();
  for (const invalid of ['0', '3-1', '1-4', '1-2,2-3', '']) {
    await page.getByLabel('Pages to rotate', { exact: true }).fill(invalid);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rotate PDF', exact: true })).toBeDisabled();
  }
  await expect(page.getByRole('link', { name: 'Download rotated PDF' })).toHaveCount(0);
});

test('rotate works offline after the shell is installed', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit service-worker support is absent; offline is not claimed from this test.',
  );
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.goto('/pdf/rotate/');
    await page
      .locator('input[type=file]')
      .setInputFiles(pdfFile('offline.pdf', await createTextPdf(['OFFLINE_TURN'])));
    await expect(page.getByRole('status')).toContainText('1 page ready');
    await page.getByRole('radio', { name: '270 degrees clockwise', exact: true }).check();
    await page.getByRole('button', { name: 'Rotate PDF', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download rotated PDF' }).click(),
    ]);
    expect(await rotationOf((await download.path())!)).toEqual([270]);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Rotate PDF', exact: true })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test('cancel discards a pending rotation and the next one still succeeds', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const wrapped = URL.createObjectURL(
          new Blob(
            [
              `import ${JSON.stringify(String(url))};
const send = self.postMessage.bind(self);
self.postMessage = (message, transfer) => message.type === 'result' ? setTimeout(() => send(message, transfer), 1200) : send(message, transfer);`,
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
  await page.goto('/pdf/rotate/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('cancel.pdf', await createTextPdf(['ONE', 'TWO'])));
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  await page.getByRole('button', { name: 'Rotate PDF', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Preparing the download');
  await page.getByRole('button', { name: 'Cancel rotate' }).click();
  await expect(page.getByRole('status')).toContainText('Rotation cancelled');
  await expect(page.getByRole('link', { name: 'Download rotated PDF' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rotate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download rotated PDF' })).toBeVisible();
});
