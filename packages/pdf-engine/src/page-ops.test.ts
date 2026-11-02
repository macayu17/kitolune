import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, degrees } from 'pdf-lib';
import { createEncryptedMarkerPdf, createTextPdf } from '@kitolune/testing-fixtures';
import { savePdf } from './page-ops';
import { planDelete, planDuplicate, planExtract, planReorder } from './page-plan';

const require = createRequire(import.meta.url);
const standardFontDataUrl = `${path
  .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
  .split(path.sep)
  .join('/')}/`;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function text(bytes: Uint8Array): Promise<string[]> {
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl });
  const pdf = await task.promise;
  try {
    const result = [];
    for (let page = 1; page <= pdf.numPages; page += 1) {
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

describe('page plans', () => {
  it('keeps typed order, refuses overlaps, and always leaves a page when deleting', () => {
    expect(planExtract(5, '5, 1-2')).toEqual([4, 0, 1]);
    expect(() => planExtract(5, '1-2, 2')).toThrow(/overlap/i);
    expect(planDelete(4, '2, 4')).toEqual([0, 2]);
    expect(() => planDelete(2, '1-2')).toThrow(/at least one page/i);
    expect(planDuplicate(3, '2', 1)).toEqual([0, 1, 1, 2]);
    expect(planReorder(3, [2, 3, 1])).toEqual([1, 2, 0]);
    expect(() => planReorder(3, [1, 1, 2])).toThrow(/exactly once/i);
  });
});

describe('page operations', () => {
  it('extracts, deletes, reorders, reverses, and duplicates the chosen pages', async () => {
    const input = await createTextPdf(['ONE', 'TWO', 'THREE']);
    const before = input.slice();
    expect(await text((await savePdf('extract', [input], { pages: '3, 1' })).bytes)).toEqual([
      'THREE',
      'ONE',
    ]);
    expect(await text((await savePdf('delete', [input], { pages: '2' })).bytes)).toEqual([
      'ONE',
      'THREE',
    ]);
    expect(await text((await savePdf('reorder', [input], { order: [2, 1, 3] })).bytes)).toEqual([
      'TWO',
      'ONE',
      'THREE',
    ]);
    expect(await text((await savePdf('reverse', [input], { pages: 'all' })).bytes)).toEqual([
      'THREE',
      'TWO',
      'ONE',
    ]);
    expect(
      await text((await savePdf('duplicate', [input], { pages: '2', copies: 1 })).bytes),
    ).toEqual(['ONE', 'TWO', 'TWO', 'THREE']);
    expect(input).toEqual(before);
  });

  it('keeps an existing rotation when a page is extracted', async () => {
    const source = await PDFDocument.load(await createTextPdf(['ONE', 'TWO']));
    source.getPage(1).setRotation(degrees(90));
    const result = await savePdf('extract', [await source.save()], { pages: '2' });
    expect((await PDFDocument.load(result.bytes)).getPage(0).getRotation().angle).toBe(90);
    expect(await text(result.bytes)).toEqual(['TWO']);
  });

  it('draws a watermark and page numbers without removing the original text', async () => {
    const input = await createTextPdf(['ONE', 'TWO']);
    const marked = await savePdf('watermark', [input], {
      text: 'DRAFT',
      opacity: 0.4,
      position: 'bottom',
      angle: 0,
      pages: '1',
    });
    const markedText = await text(marked.bytes);
    expect(markedText[0]).toContain('ONE');
    expect(markedText[0]).toContain('DRAFT');
    expect(markedText[1]).toBe('TWO');
    const numbered = await savePdf('number', [input], {
      position: 'bottom-center',
      format: 'page-n',
      start: 4,
    });
    const numbers = await text(numbered.bytes);
    expect(numbers[0]).toContain('ONE');
    expect(numbers[0]).toContain('Page 4');
    expect(numbers[1]).toContain('Page 5');
  });

  it('places PNG images on separate pages and keeps their aspect ratio', async () => {
    const bytes = new Uint8Array(png);
    const result = await savePdf('images', [bytes, bytes], { margin: 18 });
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 37, height: 37 });
  });

  it('rejects encrypted files, bad selections, and unreadable images', async () => {
    const input = await createTextPdf(['ONE']);
    await expect(
      savePdf('extract', [createEncryptedMarkerPdf()], { pages: '1' }),
    ).rejects.toMatchObject({ code: 'encrypted' });
    await expect(savePdf('delete', [input], { pages: '1' })).rejects.toMatchObject({
      code: 'invalid-input',
    });
    await expect(
      savePdf('images', [new Uint8Array([1, 2, 3])], { margin: 0 }),
    ).rejects.toMatchObject({
      code: 'invalid-input',
    });
    const controller = new AbortController();
    await expect(
      savePdf(
        'reverse',
        [await createTextPdf(['A', 'B'])],
        { pages: 'all' },
        {
          signal: controller.signal,
          onProgress: () => controller.abort(),
        },
      ),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
