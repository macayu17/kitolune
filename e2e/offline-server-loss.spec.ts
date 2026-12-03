import { execSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import {
  addFilesToMerge,
  createTextPdf,
  expectPageCounts,
  pdfFile,
  waitForOfflineCore,
} from './support';

// Kills the local server, so it runs alone: SERVER_LOSS=1 playwright test e2e/offline-server-loss.spec.ts
// Firefox needs this: Playwright's setOffline also blocks its service-worker navigations.
test('tools keep working after the server disappears', async ({ page }) => {
  test.skip(
    !process.env.SERVER_LOSS || Boolean(process.env.KITOLUNE_TEST_ORIGIN),
    'Set SERVER_LOSS=1 and run this alone with the managed preview.',
  );
  test.setTimeout(300_000);
  await page.goto('/');
  await waitForOfflineCore(page);
  await page.reload();
  execSync('powershell -NoProfile -Command "Stop-Process -Name workerd -Force"');
  const down = await fetch('http://127.0.0.1:4183/').then(
    (r) => `UP ${r.status}`,
    () => 'server down',
  );
  expect(down).toBe('server down');
  for (const route of [
    '/',
    '/pdf/merge/',
    '/pdf/split/',
    '/images/',
    '/changelog/',
    '/developer/json-formatter/',
  ]) {
    expect((await page.goto(route))?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
  }
  await page.locator('main textarea').first().fill('{"a":1}');
  await page.getByRole('button', { name: 'Run tool' }).click();
  await expect(page.locator('main pre').first()).toContainText('"a": 1');
  await page.goto('/pdf/merge/');
  await addFilesToMerge(page, [
    pdfFile('a.pdf', await createTextPdf(['A'])),
    pdfFile('b.pdf', await createTextPdf(['B'])),
  ]);
  await expectPageCounts(page, 2);
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download merged PDF', exact: true })).toBeVisible();
});
