import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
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
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'processing', completed: 0, total: indexes.length });
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, [...indexes]);
  for (const page of copied) output.addPage(page);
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

async function imagesToPdf(inputs: readonly Uint8Array[], margin: unknown, handlers: Handlers) {
  if (inputs.length < 1 || inputs.length > MERGE_LIMITS.maxFiles)
    invalidPages('Choose 1 to 20 images.');
  if (margin !== 0 && margin !== 18 && margin !== 36) invalidPages('Choose a page margin.');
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
    const longest = 792 - margin * 2;
    const scale = Math.min(longest / image.width, longest / image.height, 1);
    const width = image.width * scale;
    const height = image.height * scale;
    const page = pdf.addPage([width + margin * 2, height + margin * 2]);
    page.drawImage(image, { x: margin, y: margin, width, height });
  }
  cancelled(handlers.signal);
  handlers.onProgress?.({ phase: 'writing', completed: inputs.length, total: inputs.length });
  const bytes = await pdf.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalidPages('The PDF exceeds 64 MiB.');
  cancelled(handlers.signal);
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
    if (kind === 'images') {
      const margin = isRecord(options) ? options.margin : undefined;
      return await imagesToPdf(inputs, margin, handlers);
    }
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
      const font = await source.embedFont(StandardFonts.Helvetica);
      const size = position === 'center' ? 42 : 12;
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
          color: rgb(0.35, 0.35, 0.38),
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
    if (kind === 'number') {
      const position = options.position;
      const format = options.format;
      const start = options.start;
      if (position !== 'bottom-center' && position !== 'bottom-right' && position !== 'top-right')
        invalidPages('Choose where the page numbers go.');
      if (format !== 'n' && format !== 'n-of-total' && format !== 'page-n')
        invalidPages('Choose a page number format.');
      if (!Number.isSafeInteger(start) || typeof start !== 'number' || start < 1 || start > 9999)
        invalidPages('Start numbering at a whole number from 1 to 9999.');
      const font = await source.embedFont(StandardFonts.Helvetica);
      const size = 11;
      for (let index = 0; index < count; index += 1) {
        cancelled(handlers.signal);
        handlers.onProgress?.({ phase: 'processing', completed: index, total: count });
        const current = start + index;
        const label =
          format === 'n'
            ? String(current)
            : format === 'page-n'
              ? `Page ${current}`
              : `${current} / ${count}`;
        const page = source.getPage(index);
        const box = page.getSize();
        const width = font.widthOfTextAtSize(label, size);
        const x = position === 'bottom-center' ? (box.width - width) / 2 : box.width - width - 24;
        const y = position === 'top-right' ? box.height - size - 24 : 24;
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
