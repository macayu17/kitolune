import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { waitForOfflineCore, watchNetwork, installEgressTrap, readTrap } from './support';

const require = createRequire(path.join(process.cwd(), 'apps/web/package.json'));
const { unzipSync, zipSync } = require('fflate') as {
  unzipSync: (data: Uint8Array) => Record<string, Uint8Array>;
  zipSync: (files: Record<string, Uint8Array>) => Uint8Array;
};

const goodZip = Buffer.from(
  'UEsDBBQAAAAIABKQY12Qcjl7CwAAAAkAAAAPAAAAbm90ZXMvaGVsbG8udHh083D18fGPj/IMAABQSwECFAAUAAAACAASkGNdkHI5ewsAAAAJAAAADwAAAAAAAAAAAAAAAAAAAAAAbm90ZXMvaGVsbG8udHh0UEsFBgAAAAABAAEAPQAAADgAAAAAAA==',
  'base64',
);
const parentZip = Buffer.from(
  'UEsDBBQAAAAIABKQY10QP9GrBgAAAAQAAAANAAAALi4vc2VjcmV0LnR4dMvLL0gFAFBLAQIUABQAAAAIABKQY10QP9GrBgAAAAQAAAANAAAAAAAAAAAAAAAAAAAAAAAuLi9zZWNyZXQudHh0UEsFBgAAAAABAAEAOwAAADEAAAAAAA==',
  'base64',
);

test('ZIP extraction shows the entry and refuses a parent path', async ({ page }) => {
  await page.goto('/files/zip-extractor/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'notes.zip',
    mimeType: 'application/zip',
    buffer: goodZip,
  });
  await expect(page.locator('.text-preview')).toContainText('notes/hello.txt: 9 bytes');
  await expect(
    page.getByRole('link', { name: 'Download notes/hello.txt', exact: true }),
  ).toBeVisible();

  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.zip',
    mimeType: 'application/zip',
    buffer: parentZip,
  });
  await expect(page.locator('.text-danger')).toContainText('This ZIP entry path is not supported.');
  await expect(page.getByRole('link', { name: /^Download / })).toHaveCount(0);
});

test('ZIP extraction offers every accepted file', async ({ page }) => {
  const archive = zipSync({
    'notes/hello.txt': new TextEncoder().encode('HELLO_ZIP'),
    'notes/again.txt': new TextEncoder().encode('AGAIN'),
  });
  await page.goto('/files/zip-extractor/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'notes.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(archive),
  });
  await expect(page.locator('.text-preview')).toContainText('notes/hello.txt: 9 bytes');
  await expect(page.locator('.text-preview')).toContainText('notes/again.txt: 5 bytes');
  await expect(page.getByRole('link', { name: 'Download notes/hello.txt' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download notes/again.txt' })).toBeVisible();
  for (const [name, content] of [
    ['notes/hello.txt', 'HELLO_ZIP'],
    ['notes/again.txt', 'AGAIN'],
  ]) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: `Download ${name}`, exact: true }).click(),
    ]);
    expect(await readFile((await download.path())!, 'utf8')).toBe(content);
  }
});

test('ZIP creation keeps both files when the names match', async ({ page }) => {
  await page.goto('/files/zip-creator/');
  await page.locator('input[type=file]').setInputFiles([
    { name: 'report.pdf', mimeType: 'application/pdf', buffer: Buffer.from('ONE') },
    { name: 'report.pdf', mimeType: 'application/pdf', buffer: Buffer.from('TWO') },
  ]);
  await expect(page.locator('.text-preview')).toContainText('Matching names were numbered');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download ZIP', exact: true }).click(),
  ]);
  const entries = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(new TextDecoder().decode(entries['report.pdf']!)).toBe('ONE');
  expect(new TextDecoder().decode(entries['report (2).pdf']!)).toBe('TWO');
  const verification = execFileSync(
    'python',
    [
      '-c',
      'import io,sys,zipfile; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); assert z.testzip() is None; assert z.read("report.pdf")==b"ONE"; assert z.read("report (2).pdf")==b"TWO"; print("verified")',
    ],
    { input: await readFile((await download.path())!), encoding: 'utf8', windowsHide: true },
  );
  expect(verification.trim()).toBe('verified');
});

test.describe('archive pack loading', () => {
  test.use({ serviceWorkers: 'block' });
  test('ZIP cancellation during pack loading leaves no download and can be retried', async ({
    page,
  }) => {
    await page.goto('/files/zip-creator/');
    let release!: () => void;
    let requested!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const waiting = new Promise<void>((resolve) => {
      requested = resolve;
    });
    await page.route(/\/workers\/archive\.[^/]+\.worker\.js/, async (route) => {
      requested();
      await gate;
      await route.continue().catch(() => undefined);
    });
    try {
      await page
        .locator('input[type=file]')
        .setInputFiles({
          name: 'sample.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('UNCHANGED'),
        });
      await waiting;
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(page.locator('.text-preview')).toContainText(
        'Cancelled. Your files are unchanged.',
        { timeout: 5000 },
      );
      await expect(page.getByRole('link', { name: 'Download ZIP' })).toHaveCount(0);
    } finally {
      release();
    }
    await page.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Download ZIP', exact: true })).toBeVisible();
  });
});

test('archives work offline with no private file data sent to the network', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Windows WebKit has no service-worker support.');
  await installEgressTrap(context);
  const network = await watchNetwork(context);
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.goto('/files/zip-creator/');
    await page
      .locator('input[type=file]')
      .setInputFiles({
        name: 'PRIVATE_ARCHIVE_SENTINEL.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('PRIVATE_ARCHIVE_CONTENT'),
      });
    const [created] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download ZIP', exact: true }).click(),
    ]);
    const archive = await readFile((await created.path())!);
    await page.goto('/files/zip-extractor/');
    await page
      .locator('input[type=file]')
      .setInputFiles({
        name: 'PRIVATE_ARCHIVE_SENTINEL.zip',
        mimeType: 'application/zip',
        buffer: archive,
      });
    const [extracted] = await Promise.all([
      page.waitForEvent('download'),
      page
        .getByRole('link', { name: 'Download PRIVATE_ARCHIVE_SENTINEL.txt', exact: true })
        .click(),
    ]);
    expect(await readFile((await extracted.path())!, 'utf8')).toBe('PRIVATE_ARCHIVE_CONTENT');
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_ARCHIVE');
    expect(network.external).toEqual([]);
    expect(
      (await readTrap(page)).filter((event) => event.detail.includes('PRIVATE_ARCHIVE')),
    ).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
});

test('a short file becomes a complete data URI', async ({ page }) => {
  await page.goto('/files/file-to-data-uri/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'hi.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hi'),
  });
  await expect(page.locator('.text-preview')).toContainText('data:text/plain;base64,aGk=');
});
