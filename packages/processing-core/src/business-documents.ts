import { formatFixedDecimal, readFixedDecimal, roundedDivision } from './business-math';

export const businessDocumentKinds = {
  'invoice-generator': { title: 'Invoice', from: 'From', to: 'Bill to', due: 'Due date' },
  'quote-generator': { title: 'Quote', from: 'From', to: 'Prepared for', due: 'Valid until' },
  'receipt-generator': { title: 'Receipt', from: 'Received by', to: 'Received from', due: '' },
  'bill-generator': { title: 'Bill', from: 'Supplier', to: 'Bill to', due: 'Due date' },
  'invoice-hours': { title: 'Hourly invoice', from: 'From', to: 'Bill to', due: 'Due date' },
  'purchase-order': {
    title: 'Purchase order',
    from: 'Buyer',
    to: 'Supplier',
    due: 'Delivery date',
  },
  'proforma-invoice': {
    title: 'Proforma invoice',
    from: 'From',
    to: 'Prepared for',
    due: 'Valid until',
  },
  'credit-note': { title: 'Credit note', from: 'From', to: 'Credit to', due: '' },
  'packing-slip': { title: 'Packing slip', from: 'Ship from', to: 'Ship to', due: 'Delivery date' },
  'expense-report': { title: 'Expense report', from: 'Employee', to: 'Organization', due: '' },
  'delivery-note': {
    title: 'Delivery note',
    from: 'Dispatch from',
    to: 'Deliver to',
    due: 'Delivery date',
  },
  'timesheet-generator': {
    title: 'Timesheet',
    from: 'Employee / contractor',
    to: 'Client / organization',
    due: 'Period end',
  },
} as const;
export type BusinessDocumentKind = keyof typeof businessDocumentKinds;
export const isQuantityOnlyDocument = (kind: BusinessDocumentKind) =>
  ['packing-slip', 'delivery-note', 'timesheet-generator'].includes(kind);
export const hasDatedDocumentLines = (kind: BusinessDocumentKind) =>
  ['expense-report', 'timesheet-generator'].includes(kind);
export const businessCurrencies = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'JPY',
  'CAD',
  'AUD',
  'CHF',
  'CNY',
  'SGD',
  'AED',
  'BRL',
  'MXN',
  'ZAR',
  'SEK',
  'NZD',
] as const;
export type BusinessDocument = {
  version: 1;
  kind: BusinessDocumentKind;
  number: string;
  date: string;
  due: string;
  reference: string;
  payment: string;
  currency: string;
  sender: string;
  senderDetails: string;
  recipient: string;
  recipientDetails: string;
  quantityLabel: string;
  items: { description: string; quantity: string; price: string; date: string }[];
  taxLabel: string;
  taxRate: string;
  discountMode: 'percent' | 'amount';
  discount: string;
  shipping: string;
  notes: string;
  terms: string;
  paper: 'a4' | 'letter';
  template: 'classic' | 'minimal' | 'editorial';
  accent: string;
  font: 'sans' | 'serif';
};

export function emptyBusinessDocument(kind: BusinessDocumentKind, date: string): BusinessDocument {
  return {
    version: 1,
    kind,
    number: '',
    date,
    due: kind === 'timesheet-generator' ? date : '',
    reference: '',
    payment: '',
    currency: 'USD',
    sender: '',
    senderDetails: '',
    recipient: '',
    recipientDetails: '',
    quantityLabel: ['invoice-hours', 'timesheet-generator'].includes(kind) ? 'Hours' : 'Qty',
    items: [{ description: '', quantity: '1', price: '', date }],
    taxLabel: 'Tax',
    taxRate: '0',
    discountMode: 'percent',
    discount: '0',
    shipping: '0',
    notes: '',
    terms: '',
    paper: 'a4',
    template: 'classic',
    accent: '#526584',
    font: 'sans',
  };
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Choose a valid document project.');
  return value as Record<string, unknown>;
}

// Projects are untrusted imports; validate every field again inside the PDF worker.
export function parseBusinessDocument(value: unknown): BusinessDocument {
  const source = record(value);
  const fields = [
    'version',
    'kind',
    'number',
    'date',
    'due',
    'reference',
    'payment',
    'currency',
    'sender',
    'senderDetails',
    'recipient',
    'recipientDetails',
    'quantityLabel',
    'items',
    'taxLabel',
    'taxRate',
    'discountMode',
    'discount',
    'shipping',
    'notes',
    'terms',
    'paper',
    'template',
    'accent',
    'font',
  ];
  if (Object.keys(source).some((key) => !fields.includes(key)))
    throw new Error(
      'This project contains unsupported document fields. The draft was not changed.',
    );
  if (
    source.version !== 1 ||
    typeof source.kind !== 'string' ||
    !Object.hasOwn(businessDocumentKinds, source.kind)
  )
    throw new Error('This document project version or type is unsupported.');
  const text = (key: string, limit: number, multiline = false) => {
    const field = source[key];
    if (
      typeof field !== 'string' ||
      field.length > limit ||
      [...field].some((char) => {
        const code = char.charCodeAt(0);
        return (code < 32 && !(multiline && [9, 10, 13].includes(code))) || code === 127;
      })
    )
      throw new Error(`Check ${key}; it is missing, too long or contains unsupported controls.`);
    return field.replace(/\r\n?/g, '\n');
  };
  const choice = <T extends string>(key: string, choices: readonly T[]): T => {
    const field = source[key];
    if (typeof field !== 'string' || !choices.includes(field as T))
      throw new Error(`Choose a supported ${key}.`);
    return field as T;
  };
  if (!Array.isArray(source.items) || source.items.length < 1 || source.items.length > 200)
    throw new Error('Use between 1 and 200 line items.');
  const items = source.items.map((item) => {
    const row = record(item);
    if (Object.keys(row).some((key) => !['description', 'quantity', 'price', 'date'].includes(key)))
      throw new Error('A line item contains unsupported project fields.');
    const field = (key: string, limit: number) => {
      const value = row[key];
      if (
        typeof value !== 'string' ||
        value.length > limit ||
        [...value].some((char) => {
          const code = char.charCodeAt(0);
          return (
            (code < 32 && !(key === 'description' && [9, 10, 13].includes(code))) || code === 127
          );
        })
      )
        throw new Error('Check the line item text and numeric limits.');
      return value.replace(/\r\n?/g, '\n');
    };
    return {
      description: field('description', 2000),
      quantity: field('quantity', 32),
      price: field('price', 32),
      date: field('date', 10),
    };
  });
  const accent = text('accent', 7);
  if (!/^#[a-f0-9]{6}$/i.test(accent)) throw new Error('Choose a six-digit accent color.');
  return {
    version: 1,
    kind: source.kind as BusinessDocumentKind,
    number: text('number', 64),
    date: text('date', 10),
    due: text('due', 10),
    reference: text('reference', 200),
    payment: text('payment', 200),
    currency: choice('currency', businessCurrencies),
    sender: text('sender', 200),
    senderDetails: text('senderDetails', 4000, true),
    recipient: text('recipient', 200),
    recipientDetails: text('recipientDetails', 4000, true),
    quantityLabel: text('quantityLabel', 32),
    items,
    taxLabel: text('taxLabel', 64),
    taxRate: text('taxRate', 32),
    discountMode: choice('discountMode', ['percent', 'amount']),
    discount: text('discount', 32),
    shipping: text('shipping', 32),
    notes: text('notes', 8000, true),
    terms: text('terms', 8000, true),
    paper: choice('paper', ['a4', 'letter']),
    template: choice('template', ['classic', 'minimal', 'editorial']),
    accent,
    font: choice('font', ['sans', 'serif']),
  };
}

export function calculateBusinessDocument(value: unknown) {
  const document = parseBusinessDocument(value);
  const places = document.currency === 'JPY' ? 0 : 2;
  const money = (amount: bigint) => formatFixedDecimal(amount, places);
  const positive = (value: string, places: number, label: string) => {
    const amount = readFixedDecimal(value, places, label);
    if (amount < 0n) throw new Error(`${label} cannot be negative.`);
    return amount;
  };
  const packed = isQuantityOnlyDocument(document.kind);
  let quantityTotal = 0n;
  const quantityText = (value: bigint) => formatFixedDecimal(value, 4).replace(/\.?0+$/, '');
  const lines = document.items.map((item, index) => {
    const quantity = positive(item.quantity, 4, `Item ${index + 1} quantity`);
    const price = packed ? 0n : positive(item.price, places, `Item ${index + 1} price`);
    if (quantity === 0n) throw new Error(`Item ${index + 1} quantity must be greater than zero.`);
    quantityTotal += quantity;
    const total = roundedDivision(quantity * price, 10000n);
    if (total > 1000000000000000000n) throw new Error('A line amount exceeds the supported limit.');
    return {
      ...item,
      quantity: quantityText(quantity),
      price: money(price),
      total: money(total),
      minor: total,
    };
  });
  const subtotal = lines.reduce((sum, item) => sum + item.minor, 0n);
  const discountValue = packed
    ? 0n
    : positive(document.discount, document.discountMode === 'percent' ? 4 : places, 'Discount');
  if (document.discountMode === 'percent' && discountValue > 1000000n)
    throw new Error('Percentage discount cannot exceed 100%.');
  const discount =
    document.discountMode === 'percent'
      ? roundedDivision(subtotal * discountValue, 1000000n)
      : discountValue;
  if (discount > subtotal) throw new Error('Discount cannot exceed the subtotal.');
  const rate = packed ? 0n : positive(document.taxRate, 4, 'Tax rate');
  if (rate > 1000000n) throw new Error('Tax rate must be between 0% and 100%.');
  const tax = roundedDivision((subtotal - discount) * rate, 1000000n);
  const shipping = packed ? 0n : positive(document.shipping, places, 'Shipping');
  const total = subtotal - discount + tax + shipping;
  if (total > 1000000000000000000n)
    throw new Error('The document total exceeds the supported limit.');
  return {
    document,
    lines,
    subtotal: money(subtotal),
    discount: money(discount),
    tax: money(tax),
    shipping: money(shipping),
    total: money(total),
    places,
    quantityTotal: quantityText(quantityTotal),
  };
}

export function validateBusinessDocumentForExport(value: unknown) {
  const result = calculateBusinessDocument(value);
  const doc = result.document;
  if (!doc.sender.trim() || !doc.recipient.trim() || !doc.number.trim())
    throw new Error('Enter both parties and a document number before exporting.');
  const date = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value &&
    !value.startsWith('0000');
  if (!date(doc.date) || (doc.due && (!date(doc.due) || doc.due < doc.date)))
    throw new Error(
      'Use valid document and due dates; the due date cannot precede the document date.',
    );
  if (!doc.quantityLabel.trim() || result.lines.some((item) => !item.description.trim()))
    throw new Error('Enter a quantity label and a description for every item.');
  if (hasDatedDocumentLines(doc.kind) && result.lines.some((item) => !date(item.date)))
    throw new Error('Enter a valid date for every item.');
  if (doc.kind === 'timesheet-generator') {
    if (!doc.due) throw new Error('Choose the timesheet period end.');
    const daily = new Map<string, bigint>();
    for (const item of result.lines) {
      if (item.date < doc.date || item.date > doc.due)
        throw new Error('Every timesheet entry must fall within the selected period.');
      const hours = (daily.get(item.date) ?? 0n) + readFixedDecimal(item.quantity, 4, 'Hours');
      if (hours > 240000n)
        throw new Error(
          'Daily entries are limited to 24 hours. Split multi-day work into dated entries.',
        );
      daily.set(item.date, hours);
    }
  }
  return result;
}
