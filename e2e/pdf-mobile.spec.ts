import { readFile } from 'node:fs/promises';
import { PDFArray, PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { devices, expect, test } from '@playwright/test';
import { readPdfText, watchNetwork } from './support';

test('OCR hands the searchable document to PDF Studio on a touch viewport', async ({
  browser,
  browserName,
  baseURL,
}) => {
  test.skip(browserName !== 'chromium', 'This touch scenario uses the Chromium Pixel profile.');
  const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
  const context = await browser.newContext({ ...phone, baseURL });
  try {
    await context.addInitScript(() => {
      localStorage.setItem('kitolune-analytics-notice-seen', '1');
      localStorage.setItem('kitolune-analytics-consent', 'denied');
    });
    const network = await watchNetwork(context);
    const page = await context.newPage();
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await page.goto('/pdf/ocr-pdf/');
    await page.getByRole('button', { name: 'Try a sample PDF' }).tap();
    await page.getByRole('button', { name: 'Recognize text' }).tap();
    await expect(page.getByRole('link', { name: 'Download searchable PDF' })).toBeVisible({
      timeout: 60_000,
    });
    expect(await fits()).toBe(true);
    await page.getByRole('button', { name: 'Open in PDF Studio' }).tap();
    const image = page.getByRole('img', { name: 'Page 1', exact: true });
    await expect(image).toBeVisible();
    expect(await fits()).toBe(true);
    const toolbar = page.getByRole('toolbar', { name: 'Editing tools' });
    await expect(toolbar).toBeVisible();
    const draw = toolbar.getByRole('button', { name: 'Draw', exact: true });
    await draw.tap();
    await expect(draw).toHaveAttribute('aria-pressed', 'true');
    const metrics = await toolbar.evaluate((element) => ({
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      smallest: Math.min(
        ...Array.from(element.querySelectorAll('button'), (button) =>
          Math.min(button.getBoundingClientRect().width, button.getBoundingClientRect().height),
        ),
      ),
    }));
    expect(metrics.scrollWidth).toBeGreaterThan(metrics.width);
    expect(metrics.smallest).toBeGreaterThanOrEqual(44);
    await image.scrollIntoViewIfNeeded();
    const box = (await image.boundingBox())!;
    const cdp = await context.newCDPSession(page);
    const x = Math.round(box.x + box.width * 0.22);
    const y = Math.round(box.y + box.height * 0.32);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 44, y: y + 24 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 86, y: y + 4 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download PDF', exact: true }).tap(),
    ]);
    const savedPath = (await download.path())!;
    expect((await readPdfText(savedPath))[0]).toContain('Harbour Road');
    const saved = await PDFDocument.load(await readFile(savedPath));
    const marks = saved.getPage(0).node.lookup(PDFName.of('Annots'), PDFArray);
    expect(
      marks
        .asArray()
        .map((ref) => saved.context.lookup(ref, PDFDict).get(PDFName.of('Subtype'))?.toString()),
    ).toContain('/Ink');
    expect(network.external).toEqual([]);
  } finally {
    await context.close();
  }
});
