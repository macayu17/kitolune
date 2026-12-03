import { expect, test } from '@playwright/test';
import { createTextPdf, installEgressTrap, pdfFile, readTrap, watchNetwork } from './support';

test.describe('PDF Studio', () => {
  test('renders privately when supported or explains the missing browser capability', async ({
    page,
    context,
  }) => {
    const sentinel = `STUDIO-SENTINEL-${Math.random().toString(36).slice(2, 10)}`;
    await installEgressTrap(context);
    const network = await watchNetwork(context);
    await page.goto('/pdf/studio/');
    if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
      test.info().annotations.push({
        type: 'unsupported-capability',
        description: 'OffscreenCanvas is absent; this verifies the error state, not PDF rendering.',
      });
      await expect(
        page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
      ).toBeVisible();
      expect(network.requests.filter((request) => request.url.endsWith('.wasm'))).toEqual([]);
      return;
    }
    await expect(page.getByText('Highlight text, draw, and add notes to a PDF on your device.')).toBeVisible();
    const input = page.locator('label input[type="file"]');
    await expect(input).toBeEnabled({ timeout: 60_000 });
    await input.setInputFiles(
      pdfFile(`${sentinel}.pdf`, await createTextPdf([`${sentinel} first`, 'second page'])),
    );
    await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('studio-page-status')).toContainText('of 2');

    await page.getByLabel('Search text in this PDF').fill(sentinel);
    await page.getByRole('search').getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByTestId('studio-search-count')).toHaveText('1 matches', {
      timeout: 30_000,
    });

    await page.getByRole('button', { name: 'Zoom in' }).click();

    const wasmRequests = network.requests.filter((request) => request.url.endsWith('.wasm'));
    expect(wasmRequests.length).toBeGreaterThanOrEqual(1);
    expect(
      wasmRequests.every((request) =>
        /^\/pdfium\/pdfium\.[a-f0-9]+\.wasm$/.test(new URL(request.url).pathname),
      ),
    ).toBe(true);
    expect(network.external).toEqual([]);
    expect(network.requests.filter((request) => request.url.includes(sentinel))).toEqual([]);
    expect((await readTrap(page)).filter((entry) => entry.detail.includes(sentinel))).toEqual([]);
  });

  test('shows an error for a corrupt file instead of rendering', async ({ page }) => {
    await page.goto('/pdf/studio/');
    if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
      await expect(
        page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
      ).toBeVisible();
      return;
    }
    const input = page.locator('label input[type="file"]');
    await expect(input).toBeEnabled({ timeout: 60_000 });
    const good = await createTextPdf(['GOOD']);
    await input.setInputFiles(pdfFile('broken.pdf', good.slice(0, 200)));
    await expect(page.getByText(/could not open this file/).first()).toBeVisible({
      timeout: 30_000,
    });
  });
});
