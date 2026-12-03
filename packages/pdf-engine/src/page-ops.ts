import { PDFDocument, StandardFonts, degrees, rgb, type PDFPage, type RGB } from 'pdf-lib';
import { JobError, isJobError, type PdfSaveKind } from '@kitolune/processing-core';
import { loadPdf, type MergeProgress } from './merge';
import { MERGE_LIMITS } from './limits';
import {
  PAGE_OUTPUT_LIMIT,
  invalidPages,
  parsePageSelection,
  planDelete,
  planDuplicate,
  planExtract,
  planReorder,
} from './page-plan';
import { isJpegBytes, isPngBytes } from './signature';

type Handlers = {
  signal?: AbortSignal;
  onProgress?: (progress: MergeProgress) => void;
};

function cancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function onePdf(input: Uint8Array | undefined): Promise<PDFDocument> {
  if (!input) invalidPages('Choose one PDF.');
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    invalidPages('The PDF exceeds the 32 MiB input limit.');
  return loadPdf(input);
}

async function assemble(
  source: PDFDocument,
  indexes: readonly number[],
  handlers: Handlers,
  turns?: readonly number[],
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'processing', completed: 0, total: indexes.length });
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, [...indexes]);
  for (const [index, page] of copied.entries()) {
    const turn = turns?.[index] ?? 0;
    if (turn) page.setRotation(degrees((page.getRotation().angle + turn * 90) % 360));
    output.addPage(page);
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: indexes.length, total: indexes.length });
  const bytes = await output.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  cancelled(handlers.signal);
  return { bytes, pageCount: output.getPageCount() };
}

function selectedPages(pageCount: number, pages: unknown): number[] {
  if (pages === 'all') return Array.from({ length: pageCount }, (_, index) => index);
  if (typeof pages !== 'string') invalidPages('Choose the pages to mark.');
  return parsePageSelection(pageCount, pages);
}

function watermarkText(value: unknown): string {
  if (typeof value !== 'string') invalidPages('Enter the watermark text.');
  const text = value.trim();
  const singleLine = [...text].every((char) => char.charCodeAt(0) >= 32);
  if (text.length < 1 || text.length > 80 || !singleLine)
    invalidPages('Use 1 to 80 characters on one line.');
  return text;
}

const watermarkFonts = {
  helvetica: StandardFonts.Helvetica,
  'helvetica-bold': StandardFonts.HelveticaBold,
  times: StandardFonts.TimesRoman,
  'times-bold': StandardFonts.TimesRomanBold,
  courier: StandardFonts.Courier,
  'courier-bold': StandardFonts.CourierBold,
} as const;

const watermarkColors = {
  ink: rgb(0.12, 0.12, 0.14),
  gray: rgb(0.35, 0.35, 0.38),
  red: rgb(0.55, 0.16, 0.16),
} as const;

function roman(value: number, upper: boolean): string {
  const pairs: ReadonlyArray<readonly [number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = value;
  let text = '';
  for (const [amount, glyph] of pairs) {
    while (rest >= amount) {
      text += glyph;
      rest -= amount;
    }
  }
  return upper ? text : text.toLowerCase();
}

function letters(value: number, upper: boolean): string {
  let rest = value;
  let text = '';
  while (rest > 0) {
    rest -= 1;
    text = String.fromCharCode(65 + (rest % 26)) + text;
    rest = Math.floor(rest / 26);
  }
  return upper ? text : text.toLowerCase();
}

function imageLayout(options: unknown): {
  margin: 0 | 18 | 36;
  pageSize: 'fit' | 'a4' | 'letter';
  fit: 'contain' | 'original';
  orientation: 'auto' | 'portrait' | 'landscape';
} {
  const record = isRecord(options) ? options : {};
  const margin = record.margin;
  const pageSize = record.pageSize ?? 'fit';
  const fit = record.fit ?? 'original';
  const orientation = record.orientation ?? 'auto';
  if (margin !== 0 && margin !== 18 && margin !== 36) invalidPages('Choose a page margin.');
  if (pageSize !== 'fit' && pageSize !== 'a4' && pageSize !== 'letter')
    invalidPages('Choose a page size.');
  if (fit !== 'contain' && fit !== 'original') invalidPages('Choose how the image fits.');
  if (orientation !== 'auto' && orientation !== 'portrait' && orientation !== 'landscape')
    invalidPages('Choose a page direction.');
  return { margin, pageSize, fit, orientation };
}

async function imagesToPdf(inputs: readonly Uint8Array[], options: unknown, handlers: Handlers) {
  if (inputs.length < 1 || inputs.length > MERGE_LIMITS.maxFiles)
    invalidPages('Choose 1 to 20 images.');
  const layout = imageLayout(options);
  cancelled(handlers.signal);
  const pdf = await PDFDocument.create();
  for (let index = 0; index < inputs.length; index += 1) {
    cancelled(handlers.signal);
    handlers.onProgress?.({ phase: 'processing', completed: index, total: inputs.length });
    const bytes = inputs[index]!;
    if (bytes.byteLength > MERGE_LIMITS.maxFileBytes)
      invalidPages('An image exceeds the 32 MiB limit.');
    const png = isPngBytes(bytes);
    const jpeg = isJpegBytes(bytes);
    if (!png && !jpeg) invalidPages('Choose PNG or JPEG images.');
    let image;
    try {
      image = png ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    } catch (error) {
      if (isJobError(error)) throw error;
      invalidPages('One image could not be read.');
    }
    const { margin } = layout;
    let pageWidth: number;
    let pageHeight: number;
    let scale: number;
    if (layout.pageSize === 'fit') {
      const longest = 792 - margin * 2;
      scale = Math.min(longest / image.width, longest / image.height, 1);
      pageWidth = image.width * scale + margin * 2;
      pageHeight = image.height * scale + margin * 2;
    } else {
      pageWidth = layout.pageSize === 'a4' ? 595.28 : 612;
      pageHeight = layout.pageSize === 'a4' ? 841.89 : 792;
      const landscape =
        layout.orientation === 'landscape' ||
        (layout.orientation === 'auto' && image.width > image.height);
      if (landscape) [pageWidth, pageHeight] = [pageHeight, pageWidth];
      const innerWidth = pageWidth - margin * 2;
      const innerHeight = pageHeight - margin * 2;
      scale = Math.min(innerWidth / image.width, innerHeight / image.height);
      if (layout.fit === 'original') scale = Math.min(scale, 1);
    }
    const width = image.width * scale;
    const height = image.height * scale;
    const page = pdf.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    });
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: inputs.length, total: inputs.length });
  const bytes = await pdf.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  cancelled(handlers.signal);
  return { bytes, pageCount: pdf.getPageCount() };
}

function lineText(value: unknown, label: string): string {
  if (typeof value !== 'string') invalidPages(label);
  const text = value.trim();
  const singleLine = [...text].every((char) => char.charCodeAt(0) >= 32);
  if (text.length < 1 || text.length > 80 || !singleLine) invalidPages(label);
  return text;
}

function flipPage(page: PDFPage, direction: 'horizontal' | 'vertical'): void {
  if (direction === 'horizontal') {
    page.scaleContent(-1, 1);
    page.translateContent(page.getWidth(), 0);
  } else {
    page.scaleContent(1, -1);
    page.translateContent(0, page.getHeight());
  }
}

async function imposePages(
  source: PDFDocument,
  indexes: readonly number[],
  slots: 2 | 4,
  handlers: Handlers,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const output = await PDFDocument.create();
  const columns = 2;
  const rows = slots === 2 ? 1 : 2;
  const sheetWidth = slots === 2 ? 792 : 612;
  const sheetHeight = slots === 2 ? 612 : 792;
  const margin = 18;
  const cellWidth = (sheetWidth - margin * (columns + 1)) / columns;
  const cellHeight = (sheetHeight - margin * (rows + 1)) / rows;
  const sheets = Math.ceil(indexes.length / slots);
  if (sheets < 1 || sheets > MERGE_LIMITS.maxPages) invalidPages('Choose at least one page.');
  for (let sheetIndex = 0; sheetIndex < sheets; sheetIndex += 1) {
    cancelled(handlers.signal);
    handlers.onProgress?.({ phase: 'processing', completed: sheetIndex, total: sheets });
    const sheet = output.addPage([sheetWidth, sheetHeight]);
    const group = indexes.slice(sheetIndex * slots, sheetIndex * slots + slots);
    const embedded = await output.embedPages(group.map((index) => source.getPage(index)));
    embedded.forEach((item, place) => {
      const column = place % columns;
      const row = Math.floor(place / columns);
      const scale = Math.min(cellWidth / item.width, cellHeight / item.height);
      const width = item.width * scale;
      const height = item.height * scale;
      const x = margin + column * (cellWidth + margin) + (cellWidth - width) / 2;
      const y =
        sheetHeight - margin - (row + 1) * cellHeight - row * margin + (cellHeight - height) / 2;
      sheet.drawPage(item, { x, y, width, height });
    });
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: sheets, total: sheets });
  const bytes = await output.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  return { bytes, pageCount: output.getPageCount() };
}

async function splitInHalf(
  source: PDFDocument,
  indexes: readonly number[],
  cut: 'vertical' | 'horizontal',
  handlers: Handlers,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const output = await PDFDocument.create();
  const chosen = new Set(indexes);
  const count = source.getPageCount();
  for (let index = 0; index < count; index += 1) {
    cancelled(handlers.signal);
    handlers.onProgress?.({ phase: 'processing', completed: index, total: count });
    const page = source.getPage(index);
    if (!chosen.has(index)) {
      const [copied] = await output.copyPages(source, [index]);
      output.addPage(copied);
      continue;
    }
    const box = page.getCropBox();
    if (box.width < 144 || box.height < 144)
      invalidPages(`Page ${index + 1} is too small to split in half.`);
    const middleX = box.x + box.width / 2;
    const middleY = box.y + box.height / 2;
    const halves =
      cut === 'vertical'
        ? [
            { left: box.x, bottom: box.y, right: middleX, top: box.y + box.height },
            { left: middleX, bottom: box.y, right: box.x + box.width, top: box.y + box.height },
          ]
        : [
            { left: box.x, bottom: middleY, right: box.x + box.width, top: box.y + box.height },
            { left: box.x, bottom: box.y, right: box.x + box.width, top: middleY },
          ];
    for (const bounds of halves) {
      const embedded = await output.embedPage(page, bounds);
      const sheet = output.addPage([embedded.width, embedded.height]);
      sheet.drawPage(embedded, { x: 0, y: 0 });
    }
    if (output.getPageCount() > MERGE_LIMITS.maxPages)
      invalidPages('The result would exceed 1,000 pages.');
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: count, total: count });
  const bytes = await output.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  return { bytes, pageCount: output.getPageCount() };
}

async function textToPdf(
  options: unknown,
  handlers: Handlers,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (!isRecord(options) || typeof options.text !== 'string') invalidPages('Enter the text.');
  const sourceText = options.text.replace(/\r\n/g, '\n');
  if (sourceText.trim().length < 1 || sourceText.length > 20_000)
    invalidPages('Use 1 to 20,000 characters.');
  if ([...sourceText].some((char) => char !== '\n' && char !== '\t' && char.charCodeAt(0) < 32))
    invalidPages('Remove hidden control characters.');
  cancelled(handlers.signal);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(
    options.mono === true ? StandardFonts.Courier : StandardFonts.Helvetica,
  );
  // Standard fonts encode WinAnsi only; anything else would make drawText throw.
  const known = new Set(font.getCharacterSet());
  const encodable = (line: string) =>
    [...line.replace(/\t/g, '    ')]
      .map((char) => (known.has(char.codePointAt(0)!) ? char : '?'))
      .join('');
  const size = options.mono === true ? 10 : 12;
  const leading = options.mono === true ? 13 : 16;
  const margin = 72;
  const maxWidth = 612 - margin * 2;
  const wrapped: string[] = [];
  for (const paragraph of sourceText.split('\n')) {
    let rest = encodable(paragraph);
    if (!rest) {
      wrapped.push('');
      continue;
    }
    while (rest) {
      if (font.widthOfTextAtSize(rest, size) <= maxWidth) {
        wrapped.push(rest);
        break;
      }
      let cut = rest.length;
      while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > maxWidth) cut -= 1;
      const space = rest.lastIndexOf(' ', cut);
      const next = space > 0 ? space : cut;
      wrapped.push(rest.slice(0, next).trimEnd());
      rest = rest.slice(next).trimStart();
    }
  }
  let page = pdf.addPage([612, 792]);
  let y = 792 - margin;
  for (let index = 0; index < wrapped.length; index += 1) {
    cancelled(handlers.signal);
    if (index % 40 === 0)
      handlers.onProgress?.({ phase: 'processing', completed: index, total: wrapped.length });
    if (y < margin) {
      if (pdf.getPageCount() >= 100) invalidPages('The text needs more than 100 pages.');
      page = pdf.addPage([612, 792]);
      y = 792 - margin;
    }
    const line = wrapped[index]!;
    if (line) page.drawText(line, { x: margin, y, size, font, color: rgb(0.1, 0.12, 0.16) });
    y -= leading;
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: wrapped.length, total: wrapped.length });
  const bytes = await pdf.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  return { bytes, pageCount: pdf.getPageCount() };
}

export async function savePdf(
  kind: PdfSaveKind,
  inputs: readonly Uint8Array[],
  options: unknown,
  handlers: Handlers = {},
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  try {
    cancelled(handlers.signal);
    if (kind === 'images') return await imagesToPdf(inputs, options, handlers);
    if (kind === 'text') return await textToPdf(options, handlers);
    const source = await onePdf(inputs[0]);
    const count = source.getPageCount();
    if (kind === 'reverse') {
      const order = Array.from({ length: count }, (_, index) => count - index - 1);
      return await assemble(source, order, handlers);
    }
    if (!isRecord(options)) invalidPages('Check the options and try again.');
    if (kind === 'extract')
      return await assemble(source, planExtract(count, String(options.pages)), handlers);
    if (kind === 'delete')
      return await assemble(source, planDelete(count, String(options.pages)), handlers);
    if (kind === 'duplicate') {
      return await assemble(
        source,
        planDuplicate(count, String(options.pages), Number(options.copies)),
        handlers,
      );
    }
    if (kind === 'organize') {
      if (
        !Array.isArray(options.pages) ||
        options.pages.length < 1 ||
        options.pages.length > MERGE_LIMITS.maxPages
      )
        invalidPages('Keep between 1 and 1,000 pages in the result.');
      const indexes: number[] = [];
      const turns: number[] = [];
      for (const row of options.pages) {
        if (
          !isRecord(row) ||
          typeof row.page !== 'number' ||
          !Number.isInteger(row.page) ||
          row.page < 1 ||
          row.page > count ||
          typeof row.turns !== 'number' ||
          !Number.isInteger(row.turns) ||
          row.turns < 0 ||
          row.turns > 3
        )
          invalidPages('Check the selected pages and rotations.');
        indexes.push(row.page - 1);
        turns.push(row.turns);
      }
      return await assemble(source, indexes, handlers, turns);
    }
    if (kind === 'reorder') {
      if (!Array.isArray(options.order)) invalidPages('The page list does not match this PDF.');
      return await assemble(source, planReorder(count, options.order as number[]), handlers);
    }
    if (kind === 'watermark') {
      const text = watermarkText(options.text);
      const opacity = options.opacity;
      const position = options.position;
      const angle = options.angle;
      if (typeof opacity !== 'number' || !Number.isFinite(opacity) || opacity < 0.15 || opacity > 1)
        invalidPages('Choose a watermark strength.');
      if (position !== 'center' && position !== 'top' && position !== 'bottom')
        invalidPages('Choose where to place the watermark.');
      if (angle !== 0 && angle !== 30 && angle !== 45) invalidPages('Choose a watermark angle.');
      const targets = selectedPages(count, options.pages);
      const fontName = options.font ?? 'helvetica';
      if (typeof fontName !== 'string' || !(fontName in watermarkFonts))
        invalidPages('Choose a watermark font.');
      const size = options.size ?? (position === 'center' ? 42 : 12);
      if (typeof size !== 'number' || !Number.isInteger(size) || size < 8 || size > 96)
        invalidPages('Choose a font size from 8 to 96.');
      const colorName = options.color ?? 'gray';
      if (typeof colorName !== 'string' || !(colorName in watermarkColors))
        invalidPages('Choose a watermark color.');
      const font = await source.embedFont(watermarkFonts[fontName as keyof typeof watermarkFonts]);
      const color: RGB = watermarkColors[colorName as keyof typeof watermarkColors];
      const width = font.widthOfTextAtSize(text, size);
      for (let index = 0; index < targets.length; index += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: index, total: targets.length });
        const page = source.getPage(targets[index]!);
        const box = page.getSize();
        const x = (box.width - width) / 2;
        let y = (box.height - size) / 2;
        if (position === 'top') y = box.height - size - 28;
        if (position === 'bottom') y = 28;
        page.drawText(text, {
          x: Math.max(12, x),
          y,
          size,
          font,
          color,
          opacity,
          rotate: degrees(angle),
        });
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'flip') {
      const direction = options.direction;
      if (direction !== 'horizontal' && direction !== 'vertical')
        invalidPages('Choose a horizontal or vertical flip.');
      const targets = selectedPages(count, options.pages);
      for (let place = 0; place < targets.length; place += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: place, total: targets.length });
        flipPage(source.getPage(targets[place]!), direction);
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'half') {
      const cut = options.cut;
      if (cut !== 'vertical' && cut !== 'horizontal') invalidPages('Choose how to split the page.');
      return await splitInHalf(source, selectedPages(count, options.pages), cut, handlers);
    }
    if (kind === 'nup') {
      const slots = options.slots;
      if (slots !== 2 && slots !== 4) invalidPages('Choose 2 or 4 pages per sheet.');
      return await imposePages(source, selectedPages(count, options.pages), slots, handlers);
    }
    if (kind === 'header') {
      const text = lineText(options.text, 'Use 1 to 80 characters on one line.');
      const place = options.place;
      if (place !== 'header' && place !== 'footer' && place !== 'both')
        invalidPages('Choose a header, a footer, or both.');
      const targets = selectedPages(count, options.pages);
      const font = await source.embedFont(StandardFonts.Helvetica);
      const size = 11;
      const width = font.widthOfTextAtSize(text, size);
      for (let placeIndex = 0; placeIndex < targets.length; placeIndex += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({
          phase: 'processing',
          completed: placeIndex,
          total: targets.length,
        });
        const page = source.getPage(targets[placeIndex]!);
        const box = page.getSize();
        const x = Math.max(24, (box.width - width) / 2);
        const color = rgb(0.12, 0.12, 0.14);
        if (place !== 'footer')
          page.drawText(text, { x, y: box.height - size - 24, size, font, color });
        if (place !== 'header') page.drawText(text, { x, y: 24, size, font, color });
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'bates') {
      const prefix = options.prefix;
      if (typeof prefix !== 'string' || prefix.length > 12 || !/^[A-Za-z0-9-]*$/.test(prefix))
        invalidPages('Use up to 12 letters, numbers, or hyphens.');
      const start = options.start;
      if (!Number.isSafeInteger(start) || typeof start !== 'number' || start < 1 || start > 999999)
        invalidPages('Start at a whole number from 1 to 999999.');
      const targets = selectedPages(count, options.pages);
      const font = await source.embedFont(StandardFonts.Helvetica);
      const size = 11;
      for (let place = 0; place < targets.length; place += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: place, total: targets.length });
        const label = `${prefix}${String(start + place).padStart(6, '0')}`;
        const page = source.getPage(targets[place]!);
        const box = page.getSize();
        const width = font.widthOfTextAtSize(label, size);
        page.drawText(label, {
          x: Math.max(12, box.width - width - 24),
          y: 24,
          size,
          font,
          color: rgb(0.12, 0.12, 0.14),
        });
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'crop') {
      const margin = options.margin;
      if (margin !== 18 && margin !== 36 && margin !== 72) invalidPages('Choose a crop margin.');
      const targets = selectedPages(count, options.pages);
      for (let place = 0; place < targets.length; place += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: place, total: targets.length });
        const page = source.getPage(targets[place]!);
        const box = page.getCropBox();
        const width = box.width - margin * 2;
        const height = box.height - margin * 2;
        if (width < 72 || height < 72)
          invalidPages(`Page ${targets[place]! + 1} is too small for that margin.`);
        page.setCropBox(box.x + margin, box.y + margin, width, height);
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'resize') {
      const mode = options.mode;
      const modes = ['a4', 'letter', '50', '75', '125', '150'];
      if (typeof mode !== 'string' || !modes.includes(mode)) invalidPages('Choose a page size.');
      const targets = selectedPages(count, options.pages);
      for (let place = 0; place < targets.length; place += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: place, total: targets.length });
        const page = source.getPage(targets[place]!);
        const current = page.getSize();
        if (current.width < 1 || current.height < 1)
          invalidPages(`Page ${targets[place]! + 1} has no usable size.`);
        if (mode === '50' || mode === '75' || mode === '125' || mode === '150') {
          const factor = Number(mode) / 100;
          const width = current.width * factor;
          const height = current.height * factor;
          if (width < 72 || height < 72 || width > 14400 || height > 14400)
            invalidPages(`Page ${targets[place]! + 1} would be too small or too large.`);
          page.scale(factor, factor);
          continue;
        }
        let width = mode === 'a4' ? 595.28 : 612;
        let height = mode === 'a4' ? 841.89 : 792;
        if (current.width > current.height) [width, height] = [height, width];
        const factor = Math.min(width / current.width, height / current.height);
        page.scale(factor, factor);
        const media = page.getMediaBox();
        page.setMediaBox(media.x, media.y, width, height);
        page.setCropBox(media.x, media.y, width, height);
        const dx = (width - media.width) / 2;
        const dy = (height - media.height) / 2;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) page.translateContent(dx, dy);
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: targets.length, total: targets.length });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    if (kind === 'number') {
      const position = options.position;
      const format = options.format;
      const start = options.start;
      const positions = [
        'bottom-left',
        'bottom-center',
        'bottom-right',
        'top-left',
        'top-center',
        'top-right',
      ];
      if (!positions.includes(String(position))) invalidPages('Choose where the page numbers go.');
      const formats = [
        'n',
        'n-of-total',
        'page-n',
        'roman',
        'roman-upper',
        'letter',
        'letter-upper',
      ];
      if (!formats.includes(String(format))) invalidPages('Choose a page number format.');
      if (!Number.isSafeInteger(start) || typeof start !== 'number' || start < 1 || start > 9999)
        invalidPages('Start numbering at a whole number from 1 to 9999.');
      const targets =
        options.pages === undefined
          ? selectedPages(count, 'all')
          : selectedPages(count, options.pages);
      const font = await source.embedFont(StandardFonts.Helvetica);
      const size = 11;
      for (let place = 0; place < targets.length; place += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: place, total: targets.length });
        const index = targets[place]!;
        const current =
          options.pages === undefined || options.pages === 'all' ? start + index : start + place;
        const glyph =
          format === 'roman' || format === 'roman-upper'
            ? roman(current, format === 'roman-upper')
            : format === 'letter' || format === 'letter-upper'
              ? letters(current, format === 'letter-upper')
              : String(current);
        const totalGlyph =
          format === 'roman' || format === 'roman-upper'
            ? roman(
                options.pages === undefined || options.pages === 'all' ? count : targets.length,
                format === 'roman-upper',
              )
            : format === 'letter' || format === 'letter-upper'
              ? letters(
                  options.pages === undefined || options.pages === 'all' ? count : targets.length,
                  format === 'letter-upper',
                )
              : String(
                  options.pages === undefined || options.pages === 'all' ? count : targets.length,
                );
        const label =
          format === 'page-n'
            ? `Page ${glyph}`
            : format === 'n-of-total'
              ? `${glyph} / ${totalGlyph}`
              : glyph;
        const page = source.getPage(index);
        const box = page.getSize();
        const width = font.widthOfTextAtSize(label, size);
        const centered = position === 'bottom-center' || position === 'top-center';
        const onLeft = position === 'bottom-left' || position === 'top-left';
        const x = centered ? (box.width - width) / 2 : onLeft ? 24 : box.width - width - 24;
        const y = String(position).startsWith('top') ? box.height - size - 24 : 24;
        page.drawText(label, {
          x: Math.max(12, x),
          y,
          size,
          font,
          color: rgb(0.12, 0.12, 0.14),
        });
      }
      cancelled(handlers.signal);
      handlers.onProgress?.({ phase: 'writing', completed: count, total: count });
      const bytes = await source.save();
      if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
      return { bytes, pageCount: source.getPageCount() };
    }
    invalidPages('Choose a supported PDF action.');
  } catch (error) {
    if (isJobError(error)) throw error;
    throw new JobError('engine-error', 'The PDF could not be saved.');
  }
}
