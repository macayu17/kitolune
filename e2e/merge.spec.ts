import { expect, test } from '@playwright/test';
import {
  addFilesToMerge,
  corruptPdf,
  createEncryptedMarkerPdf,
  createTextPdf,
  expectPageCounts,
  installEgressTrap,
  pdfFile,
  readPdfText,
  readTrap,
  watchNetwork,
} from './support';

test.describe('merge PDF', () => {
  test('keeps long filenames and actions readable on desktop and mobile', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/pdf/merge/');
    const names = Array.from(
      { length: 6 },
      (_, index) => `sample-document-with-a-long-readable-filename-number-${index + 1}.pdf`,
    );
    await addFilesToMerge(
      page,
      await Promise.all(names.map(async (name) => pdfFile(name, await createTextPdf([name])))),
    );
    await expectPageCounts(page, names.length);
    const panel = page.locator('.files-panel.has-files');
    await expect(panel).toHaveCSS('overflow-y', 'hidden');
    await expect(page.locator('.merge-file-list')).toHaveCSS('overflow-y', 'auto');
    for (const name of names) {
      const filename = page.locator('.file-name').filter({ hasText: name });
      await expect(filename).toHaveText(name);
      expect(await filename.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    const actions = page.getByRole('region', { name: 'Merge actions', exact: true });
    await expect(actions.getByRole('button', { name: 'Merge PDFs', exact: true })).toBeVisible();
    expect((await actions.boundingBox())!.y).toBeGreaterThan((await panel.boundingBox())!.y);
    if (await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))
      await expect(page.locator('.preview-sheet img')).toBeVisible({ timeout: 60_000 });
    await page.screenshot({ path: '.bench/merge-workspace-desktop.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const list = page.locator('.merge-file-list');
    await expect(list).toHaveCSS('overflow-y', 'visible');
    expect(await list.evaluate((node) => node.scrollHeight <= node.clientHeight)).toBe(true);
    const listBox = (await list.boundingBox())!;
    expect(
      (await page.locator('.files-panel .local-note').boundingBox())!.y,
    ).toBeGreaterThanOrEqual(listBox.y + listBox.height);
    await expect(panel).toHaveCSS('overflow-y', 'visible');
    await actions.scrollIntoViewIfNeeded();
    await page.screenshot({ path: '.bench/merge-workspace-mobile.png' });
    await actions.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
    const link = actions.getByRole('link', { name: 'Download merged PDF', exact: true });
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    expect(await readPdfText(await download.path())).toEqual(names);
  });

  test('accepts dropped files and preserves their page content in the download', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const violations: string[] = [];
      (window as unknown as { cspViolations: string[] }).cspViolations = violations;
      document.addEventListener('securitypolicyviolation', (event) => {
        violations.push(`${event.effectiveDirective}: ${event.blockedURI}`);
      });
    });
    await page.goto('/pdf/merge/');
    const files = [
      { name: 'dropped-a.pdf', bytes: [...(await createTextPdf(['DROPPED-A']))] },
      { name: 'dropped-b.pdf', bytes: [...(await createTextPdf(['DROPPED-B']))] },
    ];
    const transfer = await page.evaluateHandle((inputs) => {
      const data = new DataTransfer();
      for (const input of inputs)
        data.items.add(
          new File([new Uint8Array(input.bytes)], input.name, { type: 'application/pdf' }),
        );
      return data;
    }, files);
    await page
      .locator('label')
      .filter({ has: page.locator('input[type=file]') })
      .dispatchEvent('drop', { dataTransfer: transfer });
    await transfer.dispose();
    await expectPageCounts(page, 2);
    await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
    const link = page.getByRole('link', { name: 'Download merged PDF' });
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    expect(await readPdfText(await download.path())).toEqual(['DROPPED-A', 'DROPPED-B']);
    expect(
      await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations),
    ).toEqual([]);
  });

  test('reorders files, downloads one PDF, and the output reads back in the chosen order', async ({
    page,
    context,
  }) => {
    const network = await watchNetwork(context);
    await page.goto('/pdf/merge/');
    await addFilesToMerge(page, [
      pdfFile('first.pdf', await createTextPdf(['FIRST-PAGE-A', 'FIRST-PAGE-B'])),
      pdfFile('second.pdf', await createTextPdf(['SECOND-PAGE-A'])),
    ]);
    await expectPageCounts(page, 2);
    await page.getByRole('button', { name: 'Move file 2 up' }).click();
    await expect(page.locator('.merge-file-list li').first()).toContainText('second.pdf');
    const supported = await page.evaluate(() => typeof OffscreenCanvas !== 'undefined');
    if (supported) {
      const preview = page.locator('.merge-file-list li').first().locator('img');
      await expect(preview).toBeVisible();
      const pixels = await preview.evaluate((node) => {
        const image = node as HTMLImageElement;
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context || canvas.width < 8) return 0;
        context.drawImage(image, 0, 0);
        const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let ink = 0;
        for (let index = 0; index < data.length; index += 16) {
          const red = data[index] ?? 255;
          const green = data[index + 1] ?? 255;
          const blue = data[index + 2] ?? 255;
          if (red < 240 || green < 240 || blue < 240) ink += 1;
        }
        return ink;
      });
      expect(pixels).toBeGreaterThan(4);
      await expect(page.getByRole('region', { name: 'PDF preview' })).toBeVisible();
      const stage = page.getByRole('img', { name: /Page 1 of / });
      await expect(stage).toBeVisible();
    } else {
      await expect(page.getByText('Preview unavailable.', { exact: false })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Merge PDFs' }).click();
    const link = page.getByRole('link', { name: 'Download merged PDF' });
    await expect(link).toBeVisible();
    await expect(page.getByText('Merged 3 pages.')).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    expect(download.suggestedFilename()).toBe('kitolune-merged.pdf');
    const output = await download.path();
    expect(await readPdfText(output)).toEqual(['SECOND-PAGE-A', 'FIRST-PAGE-A', 'FIRST-PAGE-B']);
    const previewFetches = network.requests.filter(
      (request) => request.url.includes('/pdfium/') || request.url.includes('/workers/studio'),
    );
    if (supported) expect(previewFetches.length).toBeGreaterThan(0);
    else expect(previewFetches).toEqual([]);
    expect(
      previewFetches.every((request) => request.method === 'GET' && request.body === null),
    ).toBe(true);
    expect(network.external).toEqual([]);
  });

  test('flags a corrupt PDF and keeps merge disabled', async ({ page }) => {
    await page.goto('/pdf/merge/');
    const good = await createTextPdf(['GOOD']);
    await addFilesToMerge(page, [
      pdfFile('good.pdf', good),
      pdfFile('broken.pdf', corruptPdf(good).slice(0, 120)),
    ]);
    await expect(
      page.locator('ol li').filter({ hasText: 'broken.pdf' }).getByRole('alert'),
    ).toBeVisible();
    await expect(
      page.locator('ol li').filter({ hasText: 'good.pdf' }).getByRole('alert'),
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Merge PDFs' })).toBeDisabled();
  });

  test('refuses an encrypted PDF without trying to bypass it', async ({ page }) => {
    await page.goto('/pdf/merge/');
    await addFilesToMerge(page, [
      pdfFile('plain.pdf', await createTextPdf(['PLAIN'])),
      pdfFile('locked.pdf', createEncryptedMarkerPdf()),
    ]);
    await expect(page.getByRole('alert').filter({ hasText: 'encrypted' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Merge PDFs' })).toBeDisabled();
  });

  test('leaves a non-PDF out of the list', async ({ page }) => {
    await page.goto('/pdf/merge/');
    await page
      .locator('input[type="file"]')
      .setInputFiles([
        { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('plain text, not a PDF') },
      ]);
    await expect(page.getByRole('alert').filter({ hasText: 'not a PDF' })).toBeVisible();
    await expect(page.locator('input[type="file"]')).toBeEnabled();
  });

  test('privacy: file names and page text never reach the network', async ({ page, context }) => {
    const sentinel = `KITOLUNE-SENTINEL-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    await installEgressTrap(context);
    const network = await watchNetwork(context);
    await page.goto('/pdf/merge/');
    await addFilesToMerge(page, [
      pdfFile(`${sentinel}-a.pdf`, await createTextPdf([`${sentinel} secret page one`])),
      pdfFile(`${sentinel}-b.pdf`, await createTextPdf([`${sentinel} secret page two`])),
    ]);
    await expectPageCounts(page, 2);
    await page.getByRole('button', { name: 'Merge PDFs' }).click();
    const link = page.getByRole('link', { name: 'Download merged PDF' });
    await expect(link).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    expect((await readPdfText(await download.path())).join(' ')).toContain(sentinel);

    const trap = await readTrap(page);
    const variants = [
      sentinel,
      encodeURIComponent(sentinel),
      Buffer.from(sentinel).toString('base64'),
      Buffer.from(sentinel).toString('hex'),
    ];
    const leaks = [
      ...network.requests.filter((request) =>
        variants.some((marker) => JSON.stringify(request).includes(marker)),
      ),
      ...trap.filter((entry) => entry.detail.includes(sentinel)),
    ];
    expect(leaks).toEqual([]);
    expect(network.external).toEqual([]);
    expect(network.requests.filter((request) => request.method !== 'GET')).toEqual([]);
    expect(
      trap.filter((entry) =>
        ['beacon', 'websocket', 'eventsource', 'form', 'xhr-body'].includes(entry.kind),
      ),
    ).toEqual([]);
  });
});
