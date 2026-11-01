import { test } from '@playwright/test';
import { createTextPdf, pdfFile, studioFileInput } from './support';

test('debug studio', async ({ page }) => {
  page.on('console', (message) => console.log('console', message.type(), message.text().slice(0, 300)));
  page.on('pageerror', (error) => console.log('pageerror', error.message));
  page.on('worker', (worker) => console.log('worker', worker.url().slice(0, 80)));
  await page.goto('/pdf/studio/');
  const input = studioFileInput(page);
  await input.waitFor({ state: 'attached', timeout: 60_000 });
  await page.waitForTimeout(3000);
  await input.setInputFiles(pdfFile('x.pdf', await createTextPdf(['HELLO', 'WORLD'])));
  await page.waitForTimeout(8000);
  const html = await page.evaluate(() => document.querySelector('[aria-label="Page viewport"]')?.outerHTML.slice(0, 2500) ?? 'no viewport');
  console.log(html);
});
