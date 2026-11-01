import { expect, test } from '@playwright/test';
import { createTextPdf, installEgressTrap, pdfFile, readTrap, studioFileInput, watchNetwork } from './support';

test.describe('experimental PDF Studio', () => {
  test('renders a local PDF with same-origin PDFium and no CDN requests', async ({ page, context }) => {
    const sentinel = `STUDIO-SENTINEL-${Math.random().toString(36).slice(2, 10)}`;
    await installEgressTrap(context);
    const network = await watchNetwork(context);
    await page.goto('/pdf/studio/');
    await expect(page.getByText('Experimental · not a release · noindex')).toBeVisible();
    const input = studioFileInput(page);
    await expect(input).toBeEnabled({ timeout: 60_000 });
    await input.setInputFiles(pdfFile(`${sentinel}.pdf`, await createTextPdf([`${sentinel} first`, 'second page'])));
    await expect(page.getByRole('img', { name: 'Page 1' })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('studio-page-status')).toContainText('of 2');

    await page.getByLabel('Search text in this PDF').fill(sentinel);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.getByTestId('studio-search-count')).toHaveText('1 matches', { timeout: 30_000 });

    await page.getByRole('button', { name: 'Zoom in' }).click();

    const wasmRequests = network.requests.filter((request) => request.url.endsWith('.wasm'));
    expect(wasmRequests.map((request) => new URL(request.url).pathname)).toEqual(['/pdfium/pdfium.wasm']);
    expect(network.external).toEqual([]);
    expect(network.requests.filter((request) => request.url.includes(sentinel))).toEqual([]);
    expect((await readTrap(page)).filter((entry) => entry.detail.includes(sentinel))).toEqual([]);
  });

  test('shows an error for a corrupt file instead of rendering', async ({ page }) => {
    await page.goto('/pdf/studio/');
    const input = studioFileInput(page);
    await expect(input).toBeEnabled({ timeout: 60_000 });
    const good = await createTextPdf(['GOOD']);
    await input.setInputFiles(pdfFile('broken.pdf', good.slice(0, 200)));
    await expect(page.getByText(/could not open this file/).first()).toBeVisible({ timeout: 30_000 });
  });
});
