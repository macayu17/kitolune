import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('a missing viewer script explains the failure and reload recovers', async ({ page }) => {
  const directory = path.resolve('apps/web/out/_next/static/chunks');
  const scripts = await Promise.all(
    (await readdir(directory))
      .filter((file) => file.endsWith('.js'))
      .map(async (file) => ({
        file,
        text: await readFile(path.join(directory, file), 'utf8'),
      })),
  );
  const viewer = scripts.filter((script) =>
    script.text.includes('Checking the PDFium engine file.'),
  );
  expect(viewer).toHaveLength(1);
  const url = `**/_next/static/chunks/${viewer[0]!.file}`;
  await page.route(url, (route) => route.fulfill({ status: 404, body: 'Missing test asset' }));
  await page.goto('/pdf/studio/');
  await expect(
    page.getByRole('alert').filter({ hasText: 'PDF Studio could not load.' }),
  ).toBeVisible();
  await expect(page.getByText('Preparing the experimental viewer.')).toHaveCount(0);
  await page.unroute(url);
  await page.getByRole('button', { name: 'Reload Studio', exact: true }).click();
  if (await page.evaluate(() => typeof OffscreenCanvas !== 'undefined')) {
    await expect(page.locator('label input[type=file]')).toBeEnabled();
  } else {
    await expect(
      page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
    ).toBeVisible();
  }
});
