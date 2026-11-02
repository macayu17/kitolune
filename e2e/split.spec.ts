import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Download, type TestInfo } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import {
  createTextPdf,
  createEncryptedMarkerPdf,
  pdfFile,
  readPdfText,
  waitForOfflineCore,
  watchNetwork,
} from './support';

const output = 'benchmarks/results/2026-11-02/split-pdf/artifacts';
async function checkZip(download: Download, expected: string[][], info: TestInfo, label: string) {
  const zip = await download.path();
  const raw = execFileSync(
    'python',
    [
      '-c',
      `import zipfile,json,base64,sys
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 print(json.dumps([{'name':i.filename,'bytes':base64.b64encode(z.read(i)).decode()} for i in z.infolist()]))`,
      zip!,
    ],
    { encoding: 'utf8', windowsHide: true },
  );
  const parts = JSON.parse(raw) as Array<{ name: string; bytes: string }>;
  expect(parts).toHaveLength(expected.length);
  const folder = path.join(output, info.project.name);
  await mkdir(folder, { recursive: true });
  await download.saveAs(path.join(folder, `${label}.zip`));
  for (const [index, part] of parts.entries()) {
    expect(part.name).toMatch(/^part-\d{3}-pages-\d+-\d+\.pdf$/);
    const file = path.join(folder, `${label}-${index + 1}.pdf`);
    await writeFile(file, Buffer.from(part.bytes, 'base64'));
    expect(await readPdfText(file)).toEqual(expected[index]);
    const metadata = execFileSync('pdfinfo', [file], { encoding: 'utf8', windowsHide: true });
    expect(metadata).toMatch(new RegExp(`Pages:\\s+${expected[index]!.length}\\b`));
    const text = execFileSync('pdftotext', [file, '-'], { encoding: 'utf8', windowsHide: true });
    for (const marker of expected[index]!) expect(text).toContain(marker);
  }
}

test('split ranges preserve exact pages in a standard ZIP without leaking input data', async ({
  page,
  context,
}, info) => {
  const network = await watchNetwork(context);
  await page.goto('/pdf/split/');
  await page
    .locator('input[type=file]')
    .setInputFiles(
      pdfFile(
        'PRIVATE_SPLIT_NAME.pdf',
        await createTextPdf([
          'PRIVATE_SPLIT_1',
          'PRIVATE_SPLIT_2',
          'PRIVATE_SPLIT_3',
          'PRIVATE_SPLIT_4',
          'PRIVATE_SPLIT_5',
        ]),
      ),
    );
  await expect(page.getByRole('status')).toContainText('5 pages ready');
  await page.getByRole('radio', { name: 'Custom ranges', exact: true }).check();
  await page.getByLabel('Page ranges', { exact: true }).fill('1-2,4-5');
  await expect(
    page.getByRole('list', { name: 'Planned outputs' }).getByRole('listitem'),
  ).toHaveCount(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download split ZIP' });
  await expect(link).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).not.toBe('hidden');
  expect(downloads).toBe(0);
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  await checkZip(
    download,
    [
      ['PRIVATE_SPLIT_1', 'PRIVATE_SPLIT_2'],
      ['PRIVATE_SPLIT_4', 'PRIVATE_SPLIT_5'],
    ],
    info,
    'ranges',
  );
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(link).toBeVisible();
  await page.getByRole('button', { name: 'Remove from list' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(link).toHaveCount(0);
  const requests = JSON.stringify(network.requests);
  expect(requests).not.toContain('PRIVATE_SPLIT');
  expect(network.external).toEqual([]);
  expect(network.requests.every((r) => r.method === 'GET')).toBe(true);
  expect(network.requests.some((r) => /\/pdfium\/|\/workers\/studio\./.test(r.url))).toBe(false);
});

test('every-N grouping, single-range PDF and individual pages work in repeated jobs', async ({
  page,
}, info) => {
  await page.goto('/pdf/split/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('four.pdf', await createTextPdf(['ONE', 'TWO', 'THREE', 'FOUR'])));
  await expect(page.getByRole('status')).toContainText('4 pages ready');
  await page.getByRole('radio', { name: 'Every N pages', exact: true }).check();
  await page.getByLabel('Pages per PDF', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  const [every] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download split ZIP' }).click(),
  ]);
  await checkZip(
    every,
    [
      ['ONE', 'TWO'],
      ['THREE', 'FOUR'],
    ],
    info,
    'every-two',
  );
  await page.getByRole('radio', { name: 'Custom ranges' }).check();
  await page.getByLabel('Page ranges', { exact: true }).fill('2-3');
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  const [single] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download split PDF' }).click(),
  ]);
  expect(await readPdfText((await single.path())!)).toEqual(['TWO', 'THREE']);
  await page.getByRole('radio', { name: 'Every page', exact: true }).check();
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  const [pages] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download split ZIP' }).click(),
  ]);
  await checkZip(pages, [['ONE'], ['TWO'], ['THREE'], ['FOUR']], info, 'individual');
});

test('invalid ranges and bad input fail clearly without producing a download', async ({ page }) => {
  await page.goto('/pdf/split/');
  const picker = page.locator('input[type=file]');
  await picker.setInputFiles(pdfFile('encrypted.pdf', createEncryptedMarkerPdf()));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('encrypted');
  await picker.setInputFiles(pdfFile('broken.pdf', new TextEncoder().encode('%PDF-1.7\nbroken')));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('corrupt');
  await picker.setInputFiles(
    pdfFile('empty.pdf', await (await PDFDocument.create()).save({ addDefaultPage: false })),
  );
  await expect(page.getByRole('main').getByRole('alert')).toContainText('no pages');
  await picker.setInputFiles(pdfFile('too-large.pdf', new Uint8Array(32 * 1024 * 1024 + 1)));
  await expect(page.getByRole('main').getByRole('alert')).toContainText('32 MiB');
  await picker.setInputFiles(pdfFile('ok.pdf', await createTextPdf(['ONE', 'TWO', 'THREE'])));
  await expect(page.getByRole('status')).toContainText('3 pages ready');
  await page.getByRole('radio', { name: 'Custom ranges' }).check();
  for (const invalid of ['0', '3-1', '1-4', '1-2,2-3', '']) {
    await page.getByLabel('Page ranges', { exact: true }).fill(invalid);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Split PDF', exact: true })).toBeDisabled();
  }
  await expect(page.getByRole('link', { name: /Download split/ })).toHaveCount(0);
});

test('split opens by deep link and downloads valid parts offline after setup', async ({
  page,
  context,
  browserName,
}, info) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit service-worker support is absent; offline is not claimed from this test.',
  );
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.goto('/pdf/split/');
    await page
      .locator('input[type=file]')
      .setInputFiles(pdfFile('offline.pdf', await createTextPdf(['OFFLINE_1', 'OFFLINE_2'])));
    await expect(page.getByRole('status')).toContainText('2 pages ready');
    await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download split ZIP' }).click(),
    ]);
    await checkZip(download, [['OFFLINE_1'], ['OFFLINE_2']], info, 'offline');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Split PDF', exact: true })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test('cancel discards a pending worker result and a new split still succeeds', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const wrapped = URL.createObjectURL(
          new Blob(
            [
              `import ${JSON.stringify(String(url))};
const send = self.postMessage.bind(self);
self.postMessage = (message, transfer) => message.type === 'split-result' ? setTimeout(() => send(message, transfer), 1200) : send(message, transfer);`,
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
  await page.goto('/pdf/split/');
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('cancel.pdf', await createTextPdf(['ONE', 'TWO'])));
  await expect(page.getByRole('status')).toContainText('2 pages ready');
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Preparing the download');
  await page.getByRole('button', { name: 'Cancel split' }).click();
  await expect(page.getByRole('status')).toContainText('Split cancelled');
  await expect(page.getByRole('link', { name: /Download split/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Split PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download split ZIP' })).toBeVisible();
});
