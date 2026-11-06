import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  businessDocumentKinds,
  isQuantityOnlyDocument,
  emptyBusinessDocument,
  type BusinessDocumentKind,
} from '@kitolune/processing-core';
import { editMore } from './more-ops';
import { renderBusinessDocument } from './business-document';

async function extracted(bytes: Uint8Array) {
  const task = getDocument({ data: bytes.slice(), useSystemFonts: true });
  try {
    const document = await task.promise;
    const pages = [];
    for (let index = 1; index <= document.numPages; index++) {
      const page = await document.getPage(index);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}
const fixture = (kind: BusinessDocumentKind = 'invoice-generator') => ({
  ...emptyBusinessDocument(kind, '2026-11-06'),
  number: 'INV-42',
  sender: 'SYNTHETIC_SELLER',
  senderDetails: 'Street 1\nExample city',
  recipient: 'SYNTHETIC_BUYER',
  recipientDetails: 'Street 2',
  notes: 'FINAL_NOTE_MARK',
  terms: 'FINAL_TERMS_MARK',
  items: [
    { description: 'DESIGN_MARK', quantity: '2.5', price: '100.25', date: '2026-11-06' },
    { description: 'HOST_MARK', quantity: '1', price: '49.37', date: '2026-11-06' },
  ],
  taxRate: '18',
  discount: '10',
  shipping: '5.40',
});

describe('business document PDF outputs', () => {
  it('exports every dated timesheet row across page breaks', async () => {
    const source = {
      ...fixture('timesheet-generator'),
      date: '2026-01-01',
      due: '2026-12-31',
      items: Array.from({ length: 200 }, (_, index) => ({
        description: `TASK_${String(index).padStart(3, '0')}_MARK`,
        date: new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10),
        quantity: '1',
        price: '',
      })),
    };
    const result = await renderBusinessDocument(source);
    expect(result.pageCount).toBeGreaterThan(1);
    const text = await extracted(result.bytes);
    for (let index = 0; index < 200; index++)
      expect(text).toContain(`TASK_${String(index).padStart(3, '0')}_MARK`);
    expect(text).toContain('Total hours: 200');
    expect(text).not.toContain('Unit price');
  });
  it('prints dated timesheet hours and a delivery acknowledgment without monetary columns', async () => {
    const timesheet = fixture('timesheet-generator');
    const text = await extracted((await renderBusinessDocument(timesheet)).bytes);
    expect(text).toContain('Timesheet');
    expect(text).toContain('Hours');
    expect(text).toContain('2026-11-06');
    expect(text).toContain('Total hours: 3.5');
    expect(text).not.toContain('Unit price');
    expect(text).not.toContain('100.25');
    const delivery = await extracted(
      (await renderBusinessDocument({ ...fixture('delivery-note'), payment: 'RECEIVER_MARK' }))
        .bytes,
    );
    expect(delivery).toContain('Delivery note');
    expect(delivery).toContain('Received by: RECEIVER_MARK');
    expect(delivery).toContain('Total quantity: 3.5');
    expect(delivery).not.toContain('Unit price');
  });
  it.each(Object.keys(businessDocumentKinds) as BusinessDocumentKind[])(
    '%s exports every party, item and note with independently specified totals',
    async (kind) => {
      const source = fixture(kind);
      const original = JSON.stringify(source);
      const result = await renderBusinessDocument(source);
      const text = await extracted(result.bytes);
      for (const marker of [
        'INV-42',
        'SYNTHETIC_SELLER',
        'SYNTHETIC_BUYER',
        'DESIGN_MARK',
        'HOST_MARK',
        'FINAL_NOTE_MARK',
        'FINAL_TERMS_MARK',
      ])
        expect(text).toContain(marker);
      if (!isQuantityOnlyDocument(kind))
        for (const amount of ['300.00', '-30.00', '48.60', '5.40', 'USD 324.00'])
          expect(text).toContain(amount);
      else {
        expect(text).not.toContain('324.00');
        expect(text).not.toContain('100.25');
      }
      expect(JSON.stringify(source)).toBe(original);
      const parsed = await PDFDocument.load(result.bytes);
      expect(parsed.getPageCount()).toBe(result.pageCount);
      expect(parsed.getPage(0).getWidth()).toBeCloseTo(595.28);
    },
  );
  it('preserves all 200 items, long descriptions, notes and terms across repeated page headers', async () => {
    const source = {
      ...fixture(),
      paper: 'letter' as const,
      quantityLabel: 'Long chargeable working hours',
      items: Array.from({ length: 200 }, (_, index) => ({
        description: `ROW_${String(index).padStart(3, '0')}_MARK ${'A long description that must wrap without dropping words. '.repeat(4)}END_${index}_MARK`,
        quantity: '1',
        price: '1',
        date: '2026-11-06',
      })),
      notes: `${'Long note text '.repeat(250)}END_NOTES`,
      terms: `${'Long terms text '.repeat(250)}END_TERMS`,
    };
    const result = await renderBusinessDocument(source);
    expect(result.pageCount).toBeGreaterThan(5);
    const text = await extracted(result.bytes);
    for (let index = 0; index < 200; index++) {
      expect(text).toContain(`ROW_${String(index).padStart(3, '0')}_MARK`);
      expect(text).toContain(`END_${index}_MARK`);
    }
    expect(text).toContain('END_NOTES');
    expect(text).toContain('END_TERMS');
    expect((await PDFDocument.load(result.bytes)).getPage(0).getWidth()).toBe(612);
  });
  it.each(['classic', 'minimal', 'editorial'] as const)(
    'renders %s with both fonts and preserves accented Latin',
    async (template) => {
      for (const font of ['sans', 'serif'] as const) {
        const result = await renderBusinessDocument({
          ...fixture(),
          template,
          font,
          sender: 'Café Müller',
        });
        expect(await extracted(result.bytes)).toContain('Café Müller');
      }
    },
  );
  it('rejects unsupported glyphs and cancelled jobs without returning a lossy document', async () => {
    await expect(renderBusinessDocument({ ...fixture(), sender: 'हिन्दी' })).rejects.toThrow(
      /unsupported character/i,
    );
    await expect(
      renderBusinessDocument(fixture(), { signal: AbortSignal.abort() }),
    ).rejects.toThrow(/cancelled/i);
    await expect(renderBusinessDocument({ ...fixture(), items: [] })).rejects.toThrow(
      /line items/i,
    );
  });
  it('repairs the legacy invoice truncation instead of silently losing long text', async () => {
    const body =
      Array.from({ length: 70 }, (_, index) => `LINE_${index}_MARK ${'word '.repeat(30)}`).join(
        '\n',
      ) + '\nLAST_INVOICE_MARK Café';
    const result = await editMore('invoice', [], { title: 'Synthetic invoice', body });
    expect(result.pageCount).toBeGreaterThan(1);
    const text = await extracted(result.bytes);
    expect(text).toContain('LINE_69_MARK');
    expect(text).toContain('LAST_INVOICE_MARK Café');
    await expect(editMore('invoice', [], { title: 'Invoice', body: '😀' })).rejects.toThrow(
      /unsupported/i,
    );
    await expect(editMore('invoice', [], { title: 'x'.repeat(81), body: 'text' })).rejects.toThrow(
      /80/,
    );
    await expect(
      editMore('invoice', [], { title: 'Invoice', body: '\n'.repeat(4000) }),
    ).rejects.toThrow(/100 output pages/);
  });
});
