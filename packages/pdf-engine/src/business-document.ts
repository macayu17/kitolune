import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import {
  businessDocumentKinds,
  isQuantityOnlyDocument,
  hasDatedDocumentLines,
  JobError,
  validateBusinessDocumentForExport,
} from '@kitolune/processing-core';
import type { MergeProgress } from './merge';

export function wrapDocumentText(
  text: string,
  font: PDFFont,
  size: number,
  width: number,
): string[] {
  const output: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) {
    let line = '';
    for (const char of paragraph) {
      if (line && font.widthOfTextAtSize(line + char, size) > width) {
        const space = line.lastIndexOf(' ');
        if (space > line.length / 2) {
          output.push(line.slice(0, space));
          line = line.slice(space + 1);
        } else {
          output.push(line);
          line = '';
        }
      }
      line += char;
    }
    output.push(line);
  }
  return output;
}

export async function renderBusinessDocument(
  value: unknown,
  handlers: { signal?: AbortSignal; onProgress?: (progress: MergeProgress) => void } = {},
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const check = () => {
    if (handlers.signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
  };
  check();
  let result: ReturnType<typeof validateBusinessDocumentForExport>;
  try {
    result = validateBusinessDocumentForExport(value);
  } catch (error) {
    throw new JobError(
      'invalid-input',
      error instanceof Error ? error.message : 'Check the document fields.',
    );
  }
  const { document: doc, lines } = result;
  const kind = businessDocumentKinds[doc.kind];
  const pdf = await PDFDocument.create();
  pdf.setTitle(kind.title);
  pdf.setCreator('Kitolune');
  const regular = await pdf.embedFont(
    doc.font === 'serif' ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
  );
  const bold = await pdf.embedFont(
    doc.font === 'serif' ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
  );
  const allText = [
    doc.number,
    doc.reference,
    doc.payment,
    doc.sender,
    doc.senderDetails,
    doc.recipient,
    doc.recipientDetails,
    doc.quantityLabel,
    doc.taxLabel,
    doc.notes,
    doc.terms,
    ...lines.map((item) => item.description),
  ];
  try {
    for (const text of allText) regular.encodeText(text.replace(/[\r\n\t]/g, ' '));
  } catch {
    throw new JobError(
      'invalid-input',
      'The PDF fonts support Western European text. An unsupported character was found; nothing was removed. Use supported text before exporting.',
    );
  }
  const [width, height] = doc.paper === 'a4' ? [595.28, 841.89] : [612, 792];
  const margin = 44;
  const inner = width - margin * 2;
  const ink = rgb(0.13, 0.16, 0.2);
  const muted = rgb(0.38, 0.41, 0.45);
  const accent = rgb(
    ...([1, 3, 5].map(
      (offset) => Number.parseInt(doc.accent.slice(offset, offset + 2), 16) / 255,
    ) as [number, number, number]),
  );
  const lineHeight = 14;
  let page = pdf.addPage([width, height]);
  let y = height - margin;
  const nextPage = () => {
    check();
    if (pdf.getPageCount() >= 100)
      throw new JobError(
        'invalid-input',
        'The document exceeds 100 output pages. Reduce the text or item count.',
      );
    page = pdf.addPage([width, height]);
    y = height - margin;
    page.drawText(`${kind.title} - continued`, {
      x: margin,
      y,
      size: 10,
      font: bold,
      color: muted,
    });
    y -= 30;
  };
  const need = (space: number) => {
    if (y - space < 58) nextPage();
  };
  const draw = (text: string, x: number, at: number, size = 10, font = regular, color = ink) => {
    page.drawText(text, { x, y: at, size, font, color });
  };
  const write = (
    text: string,
    options: { size?: number; font?: PDFFont; width?: number; color?: ReturnType<typeof rgb> } = {},
  ) => {
    const size = options.size ?? 10;
    const leading = Math.max(lineHeight, size * 1.35);
    for (const line of wrapDocumentText(
      text,
      options.font ?? regular,
      size,
      options.width ?? inner,
    )) {
      need(leading);
      draw(line, margin, y, size, options.font, options.color);
      y -= leading;
    }
  };
  if (doc.template === 'classic')
    page.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: accent });
  write(kind.title.toUpperCase(), {
    size: doc.template === 'editorial' ? 32 : 26,
    font: bold,
    color: accent,
  });
  y -= 8;
  write(`${doc.number}  |  ${doc.date}`, { color: muted });
  if (doc.due && kind.due) write(`${kind.due}: ${doc.due}`, { color: muted });
  if (doc.reference) write(`Reference: ${doc.reference}`, { color: muted });
  if (doc.payment)
    write(`${doc.kind === 'delivery-note' ? 'Received by' : 'Payment method'}: ${doc.payment}`, {
      color: muted,
    });
  if (doc.kind === 'proforma-invoice')
    write('Preliminary estimate - not a tax invoice.', { color: muted });
  if (doc.kind === 'credit-note')
    write('Credit adjustment. Positive amounts show the credit issued.', { color: muted });
  y -= 20;
  for (const [label, name, details] of [
    [kind.from, doc.sender, doc.senderDetails],
    [kind.to, doc.recipient, doc.recipientDetails],
  ]) {
    need(42);
    write(label!.toUpperCase(), { font: bold, color: muted, size: 8 });
    write(name!, { font: bold });
    if (details) write(details);
    y -= 14;
  }
  const packed = isQuantityOnlyDocument(doc.kind);
  const dated = hasDatedDocumentLines(doc.kind);
  const descriptionX = margin + (dated ? 70 : 0);
  const quantityX = width - margin - (packed ? 70 : 250);
  const priceX = width - margin - 180;
  const totalX = width - margin - 100;
  const descriptionWidth = quantityX - descriptionX - 12;
  const tableHeader = () => {
    const quantityHeading = wrapDocumentText(doc.quantityLabel, bold, 8, 62);
    const headingHeight = Math.max(34, quantityHeading.length * 10 + 16);
    need(headingHeight + lineHeight);
    if (doc.template !== 'minimal')
      page.drawRectangle({
        x: margin,
        y: y - headingHeight + 16,
        width: inner,
        height: headingHeight - 2,
        color: rgb(0.94, 0.95, 0.96),
      });
    if (dated) draw('Date', margin + 4, y, 8, bold);
    draw('Description', descriptionX + 4, y, 8, bold);
    for (const [text, x, max] of [
      [doc.quantityLabel, quantityX, 62],
      ...(!packed
        ? [
            ['Unit price', priceX, 72],
            ['Amount', totalX, 98],
          ]
        : []),
    ] as [string, number, number][]) {
      const heading = wrapDocumentText(text, bold, 8, max);
      heading.forEach((line, index) => draw(line, x, y - index * 10, 8, bold));
    }
    y -= headingHeight;
  };
  tableHeader();
  for (let index = 0; index < lines.length; index++) {
    check();
    const item = lines[index]!;
    const wrapped = wrapDocumentText(item.description, regular, 9, descriptionWidth);
    if (y - lineHeight < 58) {
      nextPage();
      tableHeader();
    }
    if (dated) draw(item.date, margin + 4, y, 8);
    draw(
      item.quantity,
      quantityX,
      y,
      Math.min(8, 62 / regular.widthOfTextAtSize(item.quantity, 1)),
    );
    if (!packed) {
      draw(item.price, priceX, y, 8);
      draw(item.total, totalX, y, 8, bold);
    }
    for (const line of wrapped) {
      if (y - lineHeight < 58) {
        nextPage();
        tableHeader();
      }
      draw(line, descriptionX + 4, y, 9);
      y -= lineHeight;
    }
    y -= 9;
    page.drawLine({
      start: { x: margin, y: y + 4 },
      end: { x: width - margin, y: y + 4 },
      thickness: 0.4,
      color: rgb(0.84, 0.86, 0.88),
    });
    handlers.onProgress?.({ phase: 'processing', completed: index + 1, total: lines.length });
  }
  if (packed) {
    y -= 18;
    need(30);
    write(
      `${doc.kind === 'timesheet-generator' ? 'Total hours' : 'Total quantity'}: ${result.quantityTotal}`,
      { font: bold },
    );
  }
  if (!packed) {
    y -= 18;
    need(116);
    const summary = [
      ['Subtotal', result.subtotal],
      ['Discount', `-${result.discount}`],
      [`${doc.taxLabel || 'Tax'} (${doc.taxRate}%)`, result.tax],
      ['Shipping (not taxed)', result.shipping],
      [doc.kind === 'credit-note' ? 'Credit total' : 'Total', `${doc.currency} ${result.total}`],
    ];
    for (const [label, amount] of summary) {
      const isTotal = label === 'Total' || label === 'Credit total';
      for (const line of wrapDocumentText(label!, regular, 9, inner - 180)) {
        draw(line, margin, y, 9, isTotal ? bold : regular);
        y -= lineHeight;
      }
      draw(
        amount!,
        margin + inner - (isTotal ? bold : regular).widthOfTextAtSize(amount!, isTotal ? 13 : 10),
        y + lineHeight,
        isTotal ? 13 : 10,
        isTotal ? bold : regular,
        isTotal ? accent : ink,
      );
      y -= 6;
    }
    y -= 10;
    write('Discount applies before tax. Tax excludes shipping. Line amounts round before totals.', {
      size: 8,
      color: muted,
    });
  }
  for (const [label, value] of [
    ['Notes', doc.notes],
    [
      isQuantityOnlyDocument(doc.kind) ? 'Terms / acknowledgment' : 'Terms / payment details',
      doc.terms,
    ],
  ]) {
    if (!value) continue;
    y -= 18;
    need(42);
    write(label!, { font: bold, size: 10 });
    y -= 4;
    write(value);
  }
  check();
  const pages = pdf.getPages();
  for (let index = 0; index < pages.length; index++) {
    const target = pages[index]!;
    target.drawText(kind.title, { x: margin, y: 27, size: 8, font: regular, color: muted });
    target.drawText(`${index + 1} / ${pages.length}`, {
      x: width - margin - 50,
      y: 27,
      size: 8,
      font: regular,
      color: muted,
    });
  }
  handlers.onProgress?.({ phase: 'writing', completed: pages.length, total: pages.length });
  const bytes = await pdf.save();
  check();
  if (bytes.byteLength > 64 * 1024 * 1024)
    throw new JobError('invalid-input', 'The document exceeds the 64 MiB output limit.');
  return { bytes, pageCount: pages.length };
}

export async function renderPlainInvoice(
  value: Record<string, unknown>,
  handlers: { signal?: AbortSignal; onProgress?: (progress: MergeProgress) => void } = {},
) {
  if (
    typeof value.title !== 'string' ||
    !value.title.trim() ||
    value.title.length > 80 ||
    typeof value.body !== 'string' ||
    value.body.length > 32000
  )
    throw new JobError(
      'invalid-input',
      'Enter a title of up to 80 characters and at most 32,000 characters of invoice text.',
    );
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  try {
    font.encodeText(`${value.title} ${value.body}`.replace(/[\r\n\t]/g, ' '));
  } catch {
    throw new JobError(
      'invalid-input',
      'The PDF font supports Western European text. Unsupported characters were not removed; use supported text before exporting.',
    );
  }
  let page = pdf.addPage([612, 792]);
  let y = 730;
  for (const [text, size] of [
    [value.title, 22],
    [value.body, 12],
  ] as [string, number][]) {
    for (const line of wrapDocumentText(text, font, size, 468)) {
      if (handlers.signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
      if (y < 60) {
        if (pdf.getPageCount() >= 100)
          throw new JobError(
            'invalid-input',
            'The invoice exceeds 100 output pages. Reduce the text.',
          );
        page = pdf.addPage([612, 792]);
        y = 730;
      }
      page.drawText(line, { x: 72, y, size, font });
      y -= size * 1.5;
    }
    y -= 16;
  }
  handlers.onProgress?.({
    phase: 'writing',
    completed: pdf.getPageCount(),
    total: pdf.getPageCount(),
  });
  const bytes = await pdf.save();
  if (handlers.signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
  if (bytes.byteLength > 64 * 1024 * 1024)
    throw new JobError('invalid-input', 'The PDF exceeds 64 MiB.');
  return { bytes, pageCount: pdf.getPageCount() };
}
