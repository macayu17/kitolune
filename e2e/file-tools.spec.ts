import { expect, test } from '@playwright/test';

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
  await expect(page.getByRole('link', { name: 'Download', exact: true })).toBeVisible();

  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.zip',
    mimeType: 'application/zip',
    buffer: parentZip,
  });
  await expect(page.locator('.text-danger')).toContainText('This ZIP entry path is not supported.');
  await expect(page.getByRole('link', { name: 'Download', exact: true })).toHaveCount(0);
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
