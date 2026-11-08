import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import {
  businessDocumentKinds,
  isQuantityOnlyDocument,
  emptyBusinessDocument,
  type BusinessDocumentKind,
} from '../packages/processing-core/src/business-documents';
import { installEgressTrap, readTrap, watchNetwork, waitForOfflineCore } from './support';

const fixture = (kind: BusinessDocumentKind = 'invoice-generator') => ({
  ...emptyBusinessDocument(kind, '2026-11-06'),
  number: 'SYNTHETIC-73192846',
  sender: 'PRIVATE_SELLER_73192846',
  senderDetails: 'One synthetic street\nExample city',
  recipient: 'PRIVATE_BUYER_73192846',
  recipientDetails: 'Two synthetic street',
  notes: 'FINAL_NOTE_73192846',
  terms: 'FINAL_TERMS_73192846',
  items: [
    { description: 'DESIGN_73192846', quantity: '2.5', price: '100.25', date: '2026-11-06' },
    { description: 'HOSTING_73192846', quantity: '1', price: '49.37', date: '2026-11-06' },
  ],
  taxRate: '18',
  discount: '10',
  shipping: '5.40',
});

async function importProject(page: Page, draft = fixture()) {
  await expect(page.getByRole('button', { name: 'Open project', exact: true })).toBeEnabled();
  await page.getByLabel('Open document project', { exact: true }).setInputFiles({
    name: 'synthetic-project.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(draft)),
  });
  await expect(page.locator('.document-status').getByRole('status')).toContainText(
    'Project opened on this device',
  );
}
async function textFromPdf(bytes: Uint8Array) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: bytes.slice(), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const content = await (await pdf.getPage(index)).getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

test('all registered document designers export real PDFs, preserve projects and keep private text local', async ({
  page,
  context,
  browserName,
}, testInfo) => {
  test.setTimeout(240000);
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  for (const kind of Object.keys(businessDocumentKinds) as BusinessDocumentKind[]) {
    await page.goto(`/business/${kind}/`);
    const source = fixture(kind);
    await importProject(page, source);
    await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
    if (await page.evaluate(() => typeof OffscreenCanvas !== 'undefined')) {
      await expect(page.locator('.adjust-slot img')).toBeVisible();
      expect(
        await page
          .locator('.adjust-slot img')
          .evaluate((image) => (image as HTMLImageElement).naturalHeight),
      ).toBeGreaterThan(1000);
    } else {
      await expect(page.getByRole('button', { name: 'PDF pages', exact: true })).toBeDisabled();
      await expect(
        page.getByRole('article', { name: 'Live document layout', exact: true }),
      ).toBeVisible();
      await expect(page.locator('.document-status')).toContainText('PDF download remain available');
    }
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download PDF', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`kitolune-${kind}.pdf`);
    const text = await textFromPdf(new Uint8Array(await readFile((await download.path())!)));
    for (const marker of [
      'SYNTHETIC-73192846',
      'PRIVATE_SELLER_73192846',
      'PRIVATE_BUYER_73192846',
      'DESIGN_73192846',
      'HOSTING_73192846',
      'FINAL_NOTE_73192846',
      'FINAL_TERMS_73192846',
    ])
      expect(text).toContain(marker);
    if (isQuantityOnlyDocument(kind)) {
      expect(text).not.toContain('100.25');
      expect(text).not.toContain('USD 324.00');
    } else expect(text).toContain('USD 324.00');
    await expect(
      page.getByLabel(`${businessDocumentKinds[kind].from} name`, { exact: true }),
    ).toHaveValue(source.sender);
    const [saved] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save project', exact: true }).click(),
    ]);
    expect(JSON.parse(await readFile((await saved.path())!, 'utf8'))).toEqual(source);
    expect(JSON.stringify(await readTrap(page))).not.toContain('73192846');
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('73192846');
    if (kind === 'invoice-generator' && browserName === 'chromium') {
      const printed = await textFromPdf(
        new Uint8Array(await page.pdf({ format: 'A4', printBackground: true })),
      );
      expect(printed).toContain('SYNTHETIC-73192846');
      expect(printed).toContain('USD 324.00');
      expect(printed).not.toContain('Document designer');
    }
    if (kind === 'invoice-generator')
      await page.screenshot({
        path: testInfo.outputPath('invoice-pdf-desktop.png'),
        fullPage: true,
      });
  }
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('73192846');
  expect(network.requests.filter((request) => request.method !== 'GET')).toEqual([]);
  if (browserName === 'chromium') {
    await page.goto('/utilities/length-converter/');
    const printed = await textFromPdf(new Uint8Array(await page.pdf({ format: 'A4' })));
    expect(printed).toContain('Length');
  }
});

test('invoice designer edits, orders items, styles, validates and discards stale output', async ({
  page,
}, testInfo) => {
  await page.goto('/business/invoice-generator/');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.locator('.document-status').getByRole('alert')).toBeVisible();
  await page.getByLabel('Invoice number', { exact: true }).fill('MANUAL-42');
  await page.getByLabel('From name', { exact: true }).fill('Seller');
  await page.getByLabel('Bill to name', { exact: true }).fill('Buyer');
  await page.getByLabel('Item 1 description', { exact: true }).fill('First');
  await page.getByLabel('Item 1 quantity', { exact: true }).fill('1.005');
  await page.getByLabel('Item 1 unit price', { exact: true }).fill('10');
  await expect(page.locator('.document-totals')).toContainText('10.05');
  await page.getByRole('button', { name: 'Add line item', exact: true }).click();
  await page.getByLabel('Item 2 description', { exact: true }).fill('Second');
  await page.getByLabel('Item 2 unit price', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Move item 2 up', exact: true }).click();
  await expect(page.getByLabel('Item 1 description', { exact: true })).toHaveValue('Second');
  await page.getByRole('button', { name: 'Remove item 1', exact: true }).click();
  await expect(page.getByLabel('Item 1 description', { exact: true })).toHaveValue('First');
  await page.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await page.getByLabel('Item 2 description', { exact: true }).fill('Independent duplicate');
  await expect(page.getByLabel('Item 1 description', { exact: true })).toHaveValue('First');
  await page.getByRole('button', { name: 'Remove item 2', exact: true }).click();
  await page.getByLabel('Currency', { exact: true }).selectOption('EUR');
  await page.getByLabel('Discount type', { exact: true }).selectOption('amount');
  await page.getByLabel('Discount amount', { exact: true }).fill('1');
  await expect(page.locator('.document-totals')).toContainText('EUR 9.05');
  await page.getByRole('button', { name: 'Design', exact: true }).click();
  await page.getByLabel('Template', { exact: true }).selectOption('editorial');
  await page.getByLabel('Paper size', { exact: true }).selectOption('letter');
  await page.getByLabel('Document font', { exact: true }).selectOption('serif');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Details & items', exact: true }).click();
  await page.getByLabel('From name', { exact: true }).fill('Changed seller');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'PDF pages', exact: true })).toBeDisabled();
  await page.getByLabel('Open document project', { exact: true }).setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{broken'),
  });
  await expect(page.locator('.document-status').getByRole('alert')).toContainText('valid UTF-8');
  await expect(page.getByLabel('From name', { exact: true })).toHaveValue('Changed seller');
  await page.getByLabel('Open document project', { exact: true }).setInputFiles({
    name: 'oversize.json',
    mimeType: 'application/json',
    buffer: Buffer.alloc(1024 * 1024 + 1, 32),
  });
  await expect(page.locator('.document-status').getByRole('alert')).toContainText('at most 1 MiB');
  await expect(page.getByLabel('From name', { exact: true })).toHaveValue('Changed seller');
  await page.getByLabel('From name', { exact: true }).fill('😀');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.locator('.document-status').getByRole('alert')).toContainText(
    'unsupported character',
  );
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
  await importProject(page);
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'light' ? 'Light' : 'Dark'} theme"]`)
      .click();
    await expect
      .poll(() =>
        page
          .locator('.document-toolbar .kit-button.text-ink')
          .evaluateAll((buttons) =>
            buttons.every(
              (button) => getComputedStyle(button).color === getComputedStyle(document.body).color,
            ),
          ),
      )
      .toBe(true);
    // Backgrounds fade between themes, and Axe must not measure them mid-fade.
    await page.evaluate(() =>
      Promise.allSettled(document.getAnimations().map((animation) => animation.finished)),
    );
    expect(
      (await new AxeBuilder({ page }).include('.document-designer').analyze()).violations,
    ).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`invoice-${theme}-desktop.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    expect(
      (await new AxeBuilder({ page }).include('.document-designer').analyze()).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`invoice-${theme}-mobile.png`),
      fullPage: true,
    });
  }
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'New document', exact: true }).click();
  await expect(page.getByLabel('From name', { exact: true })).toHaveValue(
    'PRIVATE_SELLER_73192846',
  );
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'New document', exact: true }).click();
  await expect(page.getByLabel('From name', { exact: true })).toHaveValue('');
});

test('all registered documents work on cold offline pages after installation and drafts reset on reload', async ({
  page,
  context,
}) => {
  test.setTimeout(240000);
  await page.goto('/business/invoice-generator/');
  await importProject(page);
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  await waitForOfflineCore(page);
  await context.setOffline(true);
  for (const kind of Object.keys(businessDocumentKinds) as BusinessDocumentKind[]) {
    await page.goto(`/business/${kind}/`);
    await importProject(page, fixture(kind));
    await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  }
  await page.reload();
  await expect(
    page.getByLabel(`${Object.values(businessDocumentKinds).at(-1)!.title} number`, {
      exact: true,
    }),
  ).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
});

test('a 200-item invoice cancels cleanly and can then export every row', async ({ page }) => {
  test.setTimeout(240000);
  const large = {
    ...fixture(),
    items: Array.from({ length: 200 }, (_, index) => ({
      description: `ROW_${String(index).padStart(3, '0')}_MARK ${'Long description words that must remain intact. '.repeat(8)}`,
      quantity: '1',
      price: '1',
      date: '2026-11-06',
    })),
    taxRate: '0',
    discount: '0',
    shipping: '0',
  };
  await page.goto('/business/invoice-generator/');
  await importProject(page, large);
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.document-status').getByRole('status')).toContainText('Cancelled');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Item 200 description', { exact: true })).toHaveValue(
    large.items[199]!.description,
  );
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download PDF', exact: true }).click(),
  ]);
  const text = await textFromPdf(new Uint8Array(await readFile((await download.path())!)));
  for (let index = 0; index < 200; index++)
    expect(text).toContain(`ROW_${String(index).padStart(3, '0')}_MARK`);
  expect(text).toContain('USD 200.00');
});

test('delivery acknowledgments and dated timesheets edit and export without prices', async ({
  page,
}, testInfo) => {
  await page.goto('/business/timesheet-generator/');
  await expect(page.getByRole('button', { name: 'Generate PDF', exact: true })).toBeEnabled();
  const initialDate = await page.getByLabel('Period start', { exact: true }).inputValue();
  await expect(page.getByLabel('Period end', { exact: true })).toHaveValue(initialDate);
  await importProject(page, fixture('timesheet-generator'));
  await expect(page.locator('.document-preview-toolbar')).not.toContainText('USD');
  expect(
    await page
      .locator('.document-paper .document-description')
      .first()
      .evaluate((node) => getComputedStyle(node).textAlign),
  ).toBe('left');
  await expect(page.getByLabel('Item 1 unit price', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Currency', { exact: true })).toHaveCount(0);
  await page.getByLabel('Item 1 quantity', { exact: true }).fill('20.25');
  await page.getByLabel('Item 2 quantity', { exact: true }).fill('4');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.locator('.document-status').getByRole('alert')).toContainText('24 hours');
  await expect(page.getByLabel('Item 1 quantity', { exact: true })).toHaveValue('20.25');
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toHaveCount(0);
  await page.getByLabel('Item 2 quantity', { exact: true }).fill('3.75');
  await page.getByLabel('Period end', { exact: true }).fill('2026-11-07');
  await page.getByLabel('Item 2 date', { exact: true }).fill('2026-11-07');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const event = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF', exact: true }).click();
  const text = await textFromPdf(new Uint8Array(await readFile((await (await event).path())!)));
  for (const expected of ['Timesheet', '2026-11-06', '2026-11-07', 'Total hours: 24'])
    expect(text).toContain(expected);
  expect(text).not.toContain('100.25');
  expect(text).not.toContain('Unit price');
  await page.getByLabel('Item 2 date', { exact: true }).fill('2026-11-08');
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.locator('.document-status').getByRole('alert')).toContainText(
    'within the selected period',
  );
  await page.getByLabel('Item 2 date', { exact: true }).fill('2026-11-07');
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(
    (await new AxeBuilder({ page }).include('.document-designer').analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('timesheet-desktop.png'), fullPage: true });

  await page.goto('/business/delivery-note/');
  await importProject(page, fixture('delivery-note'));
  await expect(page.locator('.document-preview-toolbar')).not.toContainText('USD');
  await page.getByLabel('Received by (optional)', { exact: true }).fill('RECEIVED_73192846');
  await expect(page.getByLabel('Item 1 unit price', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Generate PDF', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download PDF', exact: true })).toBeVisible();
  const deliveryEvent = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF', exact: true }).click();
  const delivery = await textFromPdf(
    new Uint8Array(await readFile((await (await deliveryEvent).path())!)),
  );
  expect(delivery).toContain('Received by: RECEIVED_73192846');
  expect(delivery).toContain('Total quantity: 3.5');
  expect(delivery).not.toContain('100.25');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(
    (await new AxeBuilder({ page }).include('.document-designer').analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('delivery-mobile.png'), fullPage: true });
  await page.goto('/business/expense-report/');
  await importProject(page, fixture('expense-report'));
  await expect(page.locator('.document-preview-toolbar')).toContainText('USD');
  expect(
    await page
      .locator('.document-paper .document-description')
      .first()
      .evaluate((node) => getComputedStyle(node).textAlign),
  ).toBe('left');
});
