import { describe, expect, it } from 'vitest';
import {
  businessDocumentKinds,
  isQuantityOnlyDocument,
  calculateBusinessDocument,
  emptyBusinessDocument,
  parseBusinessDocument,
  validateBusinessDocumentForExport,
  type BusinessDocumentKind,
} from './business-documents';

const fixture = (kind: BusinessDocumentKind = 'invoice-generator') => ({
  ...emptyBusinessDocument(kind, '2026-11-06'),
  number: 'DOC-42',
  sender: 'Synthetic supplier',
  recipient: 'Synthetic buyer',
  items: [
    { description: 'Design', quantity: '2.5', price: '100.25', date: '2026-11-06' },
    { description: 'Hosting', quantity: '1', price: '49.37', date: '2026-11-06' },
  ],
  taxRate: '18',
  discount: '10',
  shipping: '5.40',
});

describe('shared business document accounting and project boundary', () => {
  it('validates timesheet periods and exact daily hours without payroll calculations', () => {
    const draft = {
      ...fixture('timesheet-generator'),
      due: '2026-11-07',
      items: [
        { description: 'Morning', quantity: '12.25', price: '777.55', date: '2026-11-06' },
        { description: 'Evening', quantity: '11.75', price: '777.55', date: '2026-11-06' },
        { description: 'Next day', quantity: '0.0001', price: '777.55', date: '2026-11-07' },
      ],
    };
    const result = validateBusinessDocumentForExport(draft);
    expect(result.quantityTotal).toBe('24.0001');
    expect(result.total).toBe('0.00');
    expect(() => validateBusinessDocumentForExport({ ...draft, due: '' })).toThrow('period end');
    expect(() =>
      validateBusinessDocumentForExport({
        ...draft,
        items: draft.items.map((item, index) =>
          index === 1 ? { ...item, quantity: '11.7501' } : item,
        ),
      }),
    ).toThrow('24 hours');
    for (const date of ['2026-11-05', '2026-11-08', '2026-02-30', 'bad'])
      expect(() =>
        validateBusinessDocumentForExport({ ...draft, items: [{ ...draft.items[0]!, date }] }),
      ).toThrow();
    expect(
      validateBusinessDocumentForExport({
        ...fixture('invoice-hours'),
        items: [{ description: 'Monthly hours', quantity: '160', price: '10', date: '' }],
      }).quantityTotal,
    ).toBe('160');
  });
  it('preserves delivery acknowledgments while excluding all pricing data', () => {
    const draft = { ...fixture('delivery-note'), payment: 'RECEIVER_MARK' };
    const result = validateBusinessDocumentForExport(draft);
    expect(result.document.payment).toBe('RECEIVER_MARK');
    expect(result.quantityTotal).toBe('3.5');
    expect(result).toMatchObject({
      subtotal: '0.00',
      total: '0.00',
      tax: '0.00',
      shipping: '0.00',
    });
  });
  it.each(Object.keys(businessDocumentKinds) as BusinessDocumentKind[])(
    '%s preserves fields and validates independently specified money',
    (kind) => {
      const input = fixture(kind);
      const original = JSON.stringify(input);
      const result = validateBusinessDocumentForExport(input);
      expect(result.document).toEqual(input);
      if (isQuantityOnlyDocument(kind)) {
        expect(result.total).toBe('0.00');
        expect(result.quantityTotal).toBe('3.5');
      } else
        expect(result).toMatchObject({
          subtotal: '300.00',
          discount: '30.00',
          tax: '48.60',
          shipping: '5.40',
          total: '324.00',
        });
      expect(JSON.stringify(input)).toBe(original);
      expect(parseBusinessDocument(JSON.parse(original))).toEqual(input);
    },
  );
  it('handles fixed discounts, zero-priced lines and fractional quantities without binary money drift', () => {
    const result = calculateBusinessDocument({
      ...fixture(),
      discountMode: 'amount',
      discount: '10.01',
      taxRate: '0',
      shipping: '0',
      items: [
        { description: 'One', quantity: '1.005', price: '10', date: '' },
        { description: 'Free', quantity: '1', price: '0', date: '' },
      ],
    });
    expect(result).toMatchObject({ subtotal: '10.05', total: '0.04' });
    expect(calculateBusinessDocument({ ...fixture(), discount: '100', shipping: '0' }).total).toBe(
      '0.00',
    );
  });
  it('uses whole yen and rejects fractional yen rather than dropping it', () => {
    const draft = {
      ...fixture(),
      currency: 'JPY',
      items: [{ description: 'Half', quantity: '0.5', price: '1', date: '' }],
      taxRate: '0',
      discount: '0',
      shipping: '0',
    };
    expect(calculateBusinessDocument(draft).total).toBe('1');
    expect(() => calculateBusinessDocument({ ...draft, shipping: '0.01' })).toThrow();
    expect(() =>
      calculateBusinessDocument({ ...draft, items: [{ ...draft.items[0]!, price: '1.25' }] }),
    ).toThrow();
  });
  it('normalizes printed numeric values without changing the editable inputs', () => {
    const input = {
      ...fixture(),
      items: [
        { description: 'Normalized', quantity: '000000001.5000', price: ' 00100.25 ', date: '' },
      ],
    };
    const result = calculateBusinessDocument(input);
    expect(result.lines[0]).toMatchObject({ quantity: '1.5', price: '100.25', total: '150.38' });
    expect(result.document.items[0]!.price).toBe(' 00100.25 ');
    expect(result.quantityTotal).toBe('1.5');
  });
  it.each([
    { version: 2 },
    { logo: 'unsupported future field' },
    { sender: 'One\nTwo' },
    { kind: '__proto__' },
    { currency: 'XXX' },
    { accent: 'url(https://example.test)' },
    { items: [] },
    { items: new Array(201).fill({}) },
    { sender: 'x'.repeat(201) },
    { sender: 'text\u0000control' },
    { paper: 'unbounded' },
    { taxRate: '101' },
    { discount: '101' },
    { discountMode: 'amount', discount: '301' },
    { shipping: '-1' },
  ])('rejects invalid imported project fields', (change) => {
    expect(() => calculateBusinessDocument({ ...fixture(), ...change })).toThrow();
  });
  it.each([
    { date: '2026-02-30' },
    { date: '0000-01-01' },
    { due: '2026-11-05' },
    { sender: '' },
    { recipient: '' },
    { number: '' },
    { items: [{ description: '', quantity: '1', price: '1', date: '' }] },
    { items: [{ description: 'Item', quantity: '0', price: '1', date: '' }] },
  ])('requires a meaningful export without substituting demo data', (change) => {
    expect(() => validateBusinessDocumentForExport({ ...fixture(), ...change })).toThrow();
  });
  it('requires dates on expense rows and bounds amounts before rendering', () => {
    expect(() =>
      validateBusinessDocumentForExport({
        ...fixture('expense-report'),
        items: [{ description: 'Taxi', quantity: '1', price: '5', date: 'bad' }],
      }),
    ).toThrow();
    expect(() =>
      calculateBusinessDocument({
        ...fixture(),
        items: [
          {
            description: 'Too large',
            quantity: '999999999999',
            price: '999999999999.99',
            date: '',
          },
        ],
      }),
    ).toThrow();
  });
});
