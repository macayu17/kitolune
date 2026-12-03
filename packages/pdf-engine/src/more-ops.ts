import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFString,
  PDFStream,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import { zipSync } from 'fflate';
import { JobError, type ReportKind } from '@kitolune/processing-core';
import { reportPdfStructure } from './pdf-structure';
import { recompressJpegs } from './compress-pdf';
import { loadPdf, type MergeProgress } from './merge';
import { MERGE_LIMITS } from './limits';
import { PAGE_OUTPUT_LIMIT } from './page-plan';
import { renderBusinessDocument, renderPlainInvoice } from './business-document';

type Handlers = {
  signal?: AbortSignal;
  onProgress?: (progress: MergeProgress) => void;
};

function invalid(message: string): never {
  throw new JobError('invalid-input', message);
}

function cancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
}

async function onePdf(input: Uint8Array | undefined): Promise<PDFDocument> {
  if (!input) invalid('Choose one PDF.');
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    invalid('The PDF exceeds the 32 MiB input limit.');
  return loadPdf(input);
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) invalid('Check the options and try again.');
  return value as Record<string, unknown>;
}

function pdfText(value: unknown): string {
  if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText();
  return '';
}

function shown(value: string | undefined): string {
  const text = value?.trim();
  return text ? text : 'None';
}

function sizeReport(source: PDFDocument, input: Uint8Array): string {
  const streamKinds = {
    images: 'Images',
    fonts: 'Embedded fonts',
    pages: 'Page content',
    attachments: 'Attachments',
    other: 'Other streams',
  } as const;
  const totals = { images: 0, fonts: 0, pages: 0, attachments: 0, other: 0 };
  const counts = { images: 0, fonts: 0, pages: 0, attachments: 0, other: 0 };
  const names = Object.keys(totals) as (keyof typeof totals)[];
  const known = new Map<PDFStream, keyof typeof totals>();
  const objects = source.context.enumerateIndirectObjects();
  for (const page of source.getPages()) {
    const contents = page.node.Contents();
    const parts = contents instanceof PDFArray ? contents.asArray() : [contents];
    for (const part of parts) {
      const stream = source.context.lookup(part);
      if (stream instanceof PDFStream) known.set(stream, 'pages');
    }
  }
  for (const [, object] of objects) {
    if (
      !(object instanceof PDFDict) ||
      object.get(PDFName.of('Type')) !== PDFName.of('FontDescriptor')
    )
      continue;
    for (const key of ['FontFile', 'FontFile2', 'FontFile3']) {
      const stream = object.lookup(PDFName.of(key));
      if (stream instanceof PDFStream) known.set(stream, 'fonts');
    }
  }
  for (const [, stream] of objects) {
    if (!(stream instanceof PDFStream)) continue;
    const type = stream.dict.get(PDFName.of('Type'));
    const subtype = stream.dict.get(PDFName.of('Subtype'));
    const kind =
      type === PDFName.of('EmbeddedFile')
        ? 'attachments'
        : subtype === PDFName.of('Image')
          ? 'images'
          : (known.get(stream) ?? 'other');
    counts[kind] += 1;
    totals[kind] += stream.getContentsSize();
  }
  const header = /%PDF-(\d\.\d)/.exec(new TextDecoder().decode(input.subarray(0, 1024)))?.[1];
  const catalog = source.catalog.get(PDFName.of('Version'));
  return [
    `File size: ${input.byteLength.toLocaleString('en-US')} bytes`,
    `Pages: ${source.getPageCount()}`,
    `PDF header version: ${header ?? 'Unknown'}`,
    ...(catalog instanceof PDFName ? [`Catalog version: ${catalog.decodeText()}`] : []),
    '',
    'Stream data (stored bytes, shared objects counted once)',
    ...names
      .sort((first, second) => totals[second] - totals[first])
      .map(
        (kind) =>
          `${streamKinds[kind]}: ${totals[kind].toLocaleString('en-US')} bytes across ${counts[kind]} streams`,
      ),
    '',
    'Inline images are included in page content. Object headers, indexes and older revisions are outside this breakdown.',
  ].join('\n');
}

export async function reportPdf(kind: ReportKind, input: Uint8Array): Promise<string> {
  if (kind === 'structure') return reportPdfStructure(input);
  const source = await onePdf(input);
  if (kind === 'storage') return sizeReport(source, input);
  if (kind === 'info-fields')
    return JSON.stringify({
      title: source.getTitle() ?? '',
      author: source.getAuthor() ?? '',
      subject: source.getSubject() ?? '',
      keywords: source.getKeywords() ?? '',
    });
  if (kind === 'meta') {
    const created = source.getCreationDate();
    const modified = source.getModificationDate();
    return [
      `Pages: ${source.getPageCount()}`,
      `Title: ${shown(source.getTitle())}`,
      `Author: ${shown(source.getAuthor())}`,
      `Subject: ${shown(source.getSubject())}`,
      `Keywords: ${shown(source.getKeywords())}`,
      `Creator: ${shown(source.getCreator())}`,
      `Producer: ${shown(source.getProducer())}`,
      `Created: ${created ? created.toISOString() : 'None'}`,
      `Modified: ${modified ? modified.toISOString() : 'None'}`,
    ].join('\n');
  }
  if (kind === 'sizes') {
    const counts = { portrait: 0, landscape: 0, square: 0 };
    const pages = source.getPages().map((page, index) => {
      const size = page.getSize();
      const rotation = page.getRotation().angle;
      const quarterTurn = Math.abs(rotation % 180) === 90;
      const width = quarterTurn ? size.height : size.width;
      const height = quarterTurn ? size.width : size.height;
      const orientation =
        Math.abs(width - height) < 0.01 ? 'square' : width > height ? 'landscape' : 'portrait';
      counts[orientation] += 1;
      return `Page ${index + 1}: ${Math.round(size.width)} by ${Math.round(size.height)} points, rotated ${rotation} degrees (${orientation})`;
    });
    return [
      `Pages: ${pages.length}`,
      `Portrait: ${counts.portrait} | Landscape: ${counts.landscape} | Square: ${counts.square}`,
      '',
      ...pages,
    ].join('\n');
  }
  if (kind === 'fonts') {
    const names = new Set<string>();
    for (const page of source.getPages()) {
      const resources = page.node.Resources();
      const fonts = resources?.lookup(PDFName.of('Font'));
      if (!(fonts instanceof PDFDict)) continue;
      for (const [key, value] of fonts.entries()) {
        const font =
          fonts.lookupMaybe(key, PDFDict) ?? (value instanceof PDFDict ? value : undefined);
        const base = font?.get(PDFName.of('BaseFont'));
        names.add(pdfText(base) || key.toString().replace(/^\//, ''));
      }
    }
    return names.size ? [...names].sort().join('\n') : 'No fonts were listed.';
  }
  const outlines = source.catalog.lookup(PDFName.of('Outlines'));
  if (!(outlines instanceof PDFDict)) return 'This PDF has no outline.';
  const lines: string[] = [];
  let node = outlines.lookup(PDFName.of('First'));
  for (let guard = 0; node instanceof PDFDict && guard < 200; guard += 1) {
    const title = pdfText(node.lookup(PDFName.of('Title')));
    lines.push(title || 'Untitled');
    node = node.lookup(PDFName.of('Next'));
  }
  return lines.length ? lines.join('\n') : 'This PDF has no outline.';
}

async function finish(document: PDFDocument, handlers: Handlers) {
  cancelled(handlers.signal);
  handlers.onProgress?.({
    phase: 'writing',
    completed: document.getPageCount(),
    total: document.getPageCount(),
  });
  const bytes = await document.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalid('The PDF exceeds 64 MiB.');
  return { bytes, pageCount: document.getPageCount() };
}

export async function editMore(
  kind:
    | 'margin'
    | 'booklet'
    | 'mix'
    | 'sign'
    | 'flatten'
    | 'insert'
    | 'repack'
    | 'repair'
    | 'props'
    | 'invoice',
  inputs: readonly Uint8Array[],
  options: unknown,
  handlers: Handlers = {},
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  cancelled(handlers.signal);
  const settings = record(options);
  if (kind === 'invoice') {
    return settings.document === undefined
      ? renderPlainInvoice(settings, handlers)
      : renderBusinessDocument(settings.document, handlers);
  }
  if (kind === 'mix') {
    if (inputs.length !== 2) invalid('Choose two PDFs.');
    const first = await onePdf(inputs[0]);
    const second = await onePdf(inputs[1]);
    const output = await PDFDocument.create();
    const left = first.getPageCount();
    const right = second.getPageCount();
    const total = left + right;
    if (total > MERGE_LIMITS.maxPages) invalid('The result would exceed 1,000 pages.');
    for (let index = 0; index < Math.max(left, right); index += 1) {
      cancelled(handlers.signal);
      if (index < left) {
        const [page] = await output.copyPages(first, [index]);
        output.addPage(page);
      }
      if (index < right) {
        const [page] = await output.copyPages(second, [index]);
        output.addPage(page);
      }
    }
    return finish(output, handlers);
  }
  const source = await onePdf(inputs[0]);
  const count = source.getPageCount();
  if (kind === 'repack' || kind === 'repair') {
    cancelled(handlers.signal);
    if (kind === 'repack') await recompressJpegs(source, handlers.signal);
    const candidate = await source.save({ useObjectStreams: true });
    const bytes =
      kind === 'repack' && candidate.byteLength >= inputs[0]!.byteLength ? inputs[0]! : candidate;
    if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalid('The PDF exceeds 64 MiB.');
    return { bytes, pageCount: count };
  }
  if (kind === 'props') {
    const clip = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 200) : '');
    if (typeof settings.title === 'string') source.setTitle(clip(settings.title));
    if (typeof settings.author === 'string') source.setAuthor(clip(settings.author));
    if (typeof settings.subject === 'string') source.setSubject(clip(settings.subject));
    if (typeof settings.keywords === 'string')
      source.setKeywords([clip(settings.keywords)].filter(Boolean));
    return finish(source, handlers);
  }
  if (kind === 'margin') {
    const margin = settings.margin;
    if (margin !== 18 && margin !== 36 && margin !== 72) invalid('Choose a margin.');
    source.getPages().forEach((page) => {
      page.setSize(page.getWidth() + margin * 2, page.getHeight() + margin * 2);
      page.translateContent(margin, margin);
    });
    return finish(source, handlers);
  }
  if (kind === 'sign') {
    const text = typeof settings.text === 'string' ? settings.text.trim() : '';
    if (text.length < 1 || text.length > 40 || [...text].some((char) => char.charCodeAt(0) < 32))
      invalid('Use 1 to 40 characters on one line.');
    const align =
      settings.align === 'left' || settings.align === 'center' ? settings.align : 'right';
    const size = [14, 18, 24].includes(Number(settings.size)) ? Number(settings.size) : 18;
    const font = await source.embedFont(
      settings.style === 'plain' ? StandardFonts.Helvetica : StandardFonts.TimesRomanItalic,
    );
    const width = font.widthOfTextAtSize(text, size);
    const color = rgb(0.12, 0.16, 0.38);
    const pages = source.getPages();
    // A signature usually goes once, on the last page; every page is an explicit choice.
    for (const page of settings.where === 'all' ? pages : pages.slice(-1)) {
      const box = page.getSize();
      const wanted =
        align === 'left'
          ? 48
          : align === 'center'
            ? (box.width - width) / 2
            : box.width - 48 - width;
      const x = Math.max(24, Math.min(wanted, box.width - 24 - width));
      page.drawText(text, { x, y: 48, size, font, color });
      page.drawLine({
        start: { x, y: 42 },
        end: { x: x + width, y: 42 },
        thickness: 0.6,
        color,
      });
    }
    return finish(source, handlers);
  }
  if (kind === 'flatten') {
    const form = source.getForm();
    if (form.getFields().length < 1) invalid('This PDF has no form fields.');
    form.flatten();
    return finish(source, handlers);
  }
  if (kind === 'insert') {
    const where = settings.where;
    const copies = settings.count;
    if (where !== 'start' && where !== 'end') invalid('Choose where the blank pages go.');
    if (copies !== 1 && copies !== 2 && copies !== 3) invalid('Choose 1, 2, or 3 blank pages.');
    if (count + copies > MERGE_LIMITS.maxPages) invalid('The result would exceed 1,000 pages.');
    const output = await PDFDocument.create();
    const sample = source.getPage(0).getSize();
    const addBlank = () => output.addPage([sample.width, sample.height]);
    if (where === 'start') for (let index = 0; index < copies; index += 1) addBlank();
    const copied = await output.copyPages(
      source,
      source.getPages().map((_, index) => index),
    );
    for (const page of copied) output.addPage(page);
    if (where === 'end') for (let index = 0; index < copies; index += 1) addBlank();
    return finish(output, handlers);
  }
  const total = Math.ceil(count / 4) * 4;
  if (total / 2 > MERGE_LIMITS.maxPages) invalid('The booklet would exceed 1,000 pages.');
  const slots: number[] = [];
  for (let index = 0; index < total / 2; index += 1) {
    const opposite = total - 1 - index;
    if (index % 2 === 0) slots.push(opposite, index);
    else slots.push(index, opposite);
  }
  const output = await PDFDocument.create();
  for (let index = 0; index < slots.length; index += 2) {
    cancelled(handlers.signal);
    handlers.onProgress?.({ phase: 'processing', completed: index / 2, total: slots.length / 2 });
    const sheet = output.addPage([792, 612]);
    for (const [place, sourceIndex] of [slots[index], slots[index + 1]].entries()) {
      if (sourceIndex === undefined || sourceIndex >= count) continue;
      const embedded = await output.embedPage(source.getPage(sourceIndex));
      const scale = Math.min(360 / embedded.width, 560 / embedded.height);
      const width = embedded.width * scale;
      const height = embedded.height * scale;
      sheet.drawPage(embedded, {
        x: (place === 0 ? 18 : 396) + (378 - width) / 2,
        y: (612 - height) / 2,
        width,
        height,
      });
    }
  }
  return finish(output, handlers);
}

async function partBytes(source: PDFDocument, pages: number[]): Promise<Uint8Array> {
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, pages);
  for (const page of copied) output.addPage(page);
  return output.save();
}

export async function splitPdfBySize(
  input: Uint8Array,
  maxKiB: number,
  handlers: Handlers = {},
): Promise<{
  bytes: Uint8Array;
  mime: 'application/pdf' | 'application/zip';
  pageCount: number;
  outputCount: number;
}> {
  cancelled(handlers.signal);
  if (!Number.isInteger(maxKiB) || maxKiB < 2 || maxKiB > 2048) invalid('Choose a part size.');
  const source = await onePdf(input);
  const count = source.getPageCount();
  if (count > 200) invalid('This split accepts up to 200 pages.');
  const maxBytes = maxKiB * 1024;
  const groups: number[][] = [];
  let start = 0;
  while (start < count) {
    cancelled(handlers.signal);
    let low = start + 1;
    let high = count;
    let best = start + 1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const pages = Array.from({ length: mid - start }, (_, index) => start + index);
      const bytes = await partBytes(source, pages);
      if (bytes.byteLength <= maxBytes || mid === start + 1) {
        best = mid;
        low = mid + 1;
      } else high = mid - 1;
    }
    groups.push(Array.from({ length: best - start }, (_, index) => start + index));
    start = best;
    if (groups.length > 100) invalid('That size would make more than 100 PDFs.');
  }
  const files: Record<string, Uint8Array> = {};
  let totalBytes = 0;
  for (let index = 0; index < groups.length; index += 1) {
    cancelled(handlers.signal);
    handlers.onProgress?.({ phase: 'processing', completed: index, total: groups.length });
    const pages = groups[index]!;
    const bytes = await partBytes(source, pages);
    totalBytes += bytes.byteLength;
    if (totalBytes > PAGE_OUTPUT_LIMIT) invalid('The split outputs exceed 64 MiB.');
    files[`part-${String(index + 1).padStart(3, '0')}.pdf`] = bytes;
  }
  const bytes = groups.length === 1 ? Object.values(files)[0]! : zipSync(files, { level: 0 });
  return {
    bytes,
    mime: groups.length === 1 ? 'application/pdf' : 'application/zip',
    pageCount: count,
    outputCount: groups.length,
  };
}
