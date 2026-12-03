import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, degrees } from 'pdf-lib';
import { createTextPdf, createEncryptedMarkerPdf } from '@kitolune/testing-fixtures';
import { splitPdfDocument } from './split';
import { planPdfSplit, splitRangesAtText } from './split-plan';

const require = createRequire(import.meta.url);
const standardFontDataUrl =
  path
    .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
    .split(path.sep)
    .join('/') + '/';
async function text(bytes: Uint8Array): Promise<string[]> {
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl });
  const pdf = await task.promise;
  try {
    const result = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      result.push(
        content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .trim(),
      );
    }
    return result;
  } finally {
    await task.destroy();
  }
}

describe('PDF splitting', () => {
  it('starts new sections at matching pages and retains the material before the first match', () => {
    const pages = ['Cover', 'CONTENTS', 'SECTION\nSTART', 'Body', 'section   start'];
    expect(splitRangesAtText(pages, ' section start ')).toBe('1-2, 3-4, 5');
    expect(() => splitRangesAtText(pages, 'Cover')).toThrow(/after page 1/);
    expect(() => splitRangesAtText(pages, ' ')).toThrow(/Enter text/);
  });
  it('plans one-based ranges as separate outputs and partitions every N pages', () => {
    expect(planPdfSplit(7, { mode: 'ranges', ranges: '1 - 3, 5, 6-7' })).toEqual([
      [0, 1, 2],
      [4],
      [5, 6],
    ]);
    expect(planPdfSplit(5, { mode: 'every', every: 2 })).toEqual([[0, 1], [2, 3], [4]]);
    expect(planPdfSplit(2, { mode: 'pages' })).toEqual([[0], [1]]);
  });
  it.each(['', '0', '1,,2', '3-1', '1-8', '1-3,3-4', '-1', '1.5', '1e2', '1;2'])(
    'rejects ambiguous/invalid range %s',
    (ranges) => {
      expect(() => planPdfSplit(7, { mode: 'ranges', ranges })).toThrow();
    },
  );
  it('bounds input, output count and every-N options', () => {
    expect(() => planPdfSplit(1001, { mode: 'pages' })).toThrow();
    expect(() => planPdfSplit(101, { mode: 'pages' })).toThrow(/100/);
    expect(() => planPdfSplit(5, { mode: 'every', every: 0 })).toThrow();
    expect(() => planPdfSplit(5, { mode: 'every', every: 1.5 })).toThrow();
  });
  it('produces independent PDFs with exact selected text, preserving original bytes', async () => {
    const input = await createTextPdf(['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE']);
    const before = input.slice();
    const result = await splitPdfDocument(input, { mode: 'ranges', ranges: '1-2,4-5' });
    expect(result.mime).toBe('application/zip');
    expect(result.outputCount).toBe(2);
    expect(result.pageCount).toBe(4);
    const files = Object.values(unzipSync(result.bytes));
    expect(await text(files[0]!)).toEqual(['ONE', 'TWO']);
    expect(await text(files[1]!)).toEqual(['FOUR', 'FIVE']);
    expect(input).toEqual(before);
  });
  it('returns a PDF directly for one group and preserves page rotation and crop boxes', async () => {
    const source = await PDFDocument.load(await createTextPdf(['ONE', 'TWO']));
    source.getPage(1).setCropBox(20, 30, 400, 730);
    source.getPage(1).setRotation(degrees(90));
    const input = await source.save();
    const result = await splitPdfDocument(input, { mode: 'ranges', ranges: '2' });
    expect(result.mime).toBe('application/pdf');
    expect(await text(result.bytes)).toEqual(['TWO']);
    const page = (await PDFDocument.load(result.bytes)).getPage(0);
    expect(page.getCropBox()).toEqual({ x: 20, y: 30, width: 400, height: 730 });
    expect(page.getRotation().angle).toBe(90);
  });
  it('rejects encrypted, corrupt and zero-page PDFs and cancels without partial output', async () => {
    await expect(
      splitPdfDocument(createEncryptedMarkerPdf(), { mode: 'pages' }),
    ).rejects.toMatchObject({ code: 'encrypted' });
    await expect(
      splitPdfDocument(new TextEncoder().encode('%PDF-1.7\ninvalid-structure'), { mode: 'pages' }),
    ).rejects.toMatchObject({
      code: 'invalid-input',
    });
    await expect(
      splitPdfDocument(await (await PDFDocument.create()).save({ addDefaultPage: false }), {
        mode: 'pages',
      }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    const controller = new AbortController();
    await expect(
      splitPdfDocument(
        await createTextPdf(['A', 'B']),
        { mode: 'pages' },
        { signal: controller.signal, onProgress: () => controller.abort() },
      ),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
