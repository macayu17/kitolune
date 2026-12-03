import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, degrees, type PDFPage } from 'pdf-lib';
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

function box(page: PDFPage): { x: number; y: number; width: number; height: number } {
  const crop = page.getCropBox();
  return { x: crop.x, y: crop.y, width: crop.width, height: crop.height };
}

async function marks(bytes: Uint8Array): Promise<Array<{ text: string; x: number }>> {
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl });
  const pdf = await task.promise;
  try {
    const result = [];
    for (let page = 1; page <= pdf.numPages; page += 1) {
      const content = await (await pdf.getPage(page)).getTextContent();
      for (const item of content.items) {
        if ('str' in item && item.str.trim())
          result.push({ text: item.str, x: item.transform[4] ?? 0 });
      }
    }
    return result;
  } finally {
    await task.destroy();
  }
}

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
  it('maps odd and even physical pages without changing range handling for other operations', () => {
    expect(planExtract(5, 'odd')).toEqual([0, 2, 4]);
    expect(planExtract(5, 'even')).toEqual([1, 3]);
    expect(planExtract(1, 'odd')).toEqual([0]);
    expect(() => planExtract(1, 'even')).toThrow('no even-numbered pages');
    expect(planExtract(1000, 'even').at(-1)).toBe(999);
    expect(() => planDelete(5, 'odd')).toThrow(/comma-separated/);
  });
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
    const roman = await savePdf('number', [input], {
      position: 'bottom-center',
      format: 'roman-upper',
      start: 4,
      pages: '1',
    });
    const romanText = await text(roman.bytes);
    expect(romanText[0]).toContain('IV');
    expect(romanText[1]).toBe('TWO');
    const letters = await savePdf('number', [input], {
      position: 'top-left',
      format: 'letter-upper',
      start: 1,
      pages: '2',
    });
    const letterText = await text(letters.bytes);
    expect(letterText[0]).toBe('ONE');
    expect(letterText[1]).toContain('A');
    const styled = await savePdf('watermark', [input], {
      text: 'DRAFT',
      opacity: 0.4,
      position: 'center',
      angle: 0,
      pages: 'all',
      font: 'times-bold',
      size: 28,
      color: 'red',
    });
    expect((await text(styled.bytes))[0]).toContain('DRAFT');
  });

  it('places PNG images on separate pages and keeps their aspect ratio', async () => {
    const bytes = new Uint8Array(png);
    const result = await savePdf('images', [bytes, bytes], { margin: 18 });
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(0).getSize()).toEqual({ width: 37, height: 37 });
    const letter = await PDFDocument.load(
      (
        await savePdf('images', [bytes], {
          margin: 0,
          pageSize: 'letter',
          fit: 'original',
          orientation: 'portrait',
        })
      ).bytes,
    );
    expect(letter.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
  });

  it('crops the visible box and keeps the page content', async () => {
    const input = await createTextPdf(['ONE', 'TWO']);
    const before = input.slice();
    const cropped = await savePdf('crop', [input], { margin: 36, pages: '2' });
    const document = await PDFDocument.load(cropped.bytes);
    expect(box(document.getPage(0))).toEqual({ x: 0, y: 0, width: 612, height: 792 });
    expect(box(document.getPage(1))).toEqual({ x: 36, y: 36, width: 540, height: 720 });
    expect(document.getPage(1).getMediaBox()).toMatchObject({ width: 612, height: 792 });
    expect(await text(cropped.bytes)).toEqual(['ONE', 'TWO']);
    expect(input).toEqual(before);

    const turned = await PDFDocument.create();
    const page = turned.addPage([612, 792]);
    page.setRotation(degrees(90));
    const rotated = await savePdf('crop', [await turned.save()], { margin: 36, pages: 'all' });
    const rotatedPage = (await PDFDocument.load(rotated.bytes)).getPage(0);
    expect(rotatedPage.getRotation().angle).toBe(90);
    expect(box(rotatedPage)).toEqual({ x: 36, y: 36, width: 540, height: 720 });

    const tiny = await PDFDocument.create();
    tiny.addPage([100, 100]);
    await expect(
      savePdf('crop', [await tiny.save()], { margin: 36, pages: 'all' }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
  });

  it('resizes a page and keeps its text', async () => {
    const input = await createTextPdf(['ONE', 'TWO']);
    const half = await savePdf('resize', [input], { mode: '50', pages: '1' });
    const halved = await PDFDocument.load(half.bytes);
    expect(halved.getPage(0).getSize()).toEqual({ width: 306, height: 396 });
    expect(halved.getPage(1).getSize()).toEqual({ width: 612, height: 792 });
    expect(await text(half.bytes)).toEqual(['ONE', 'TWO']);

    const fitted = await savePdf('resize', [input], { mode: 'a4', pages: 'all' });
    const page = (await PDFDocument.load(fitted.bytes)).getPage(0);
    expect(page.getSize().width).toBeCloseTo(595.28, 2);
    expect(page.getSize().height).toBeCloseTo(841.89, 2);
    expect(await text(fitted.bytes)).toEqual(['ONE', 'TWO']);
  });

  it('flips, splits, imposes, labels, and writes text', async () => {
    const input = await createTextPdf(['ONE', 'TWO']);
    const flipped = await savePdf('flip', [input], { direction: 'horizontal', pages: '1' });
    expect((await marks(flipped.bytes))[0]?.x ?? 0).toBeGreaterThan(400);
    expect((await marks(flipped.bytes))[1]?.x ?? 0).toBeLessThan(100);

    const halves = await savePdf('half', [input], { cut: 'vertical', pages: '1' });
    const halfDoc = await PDFDocument.load(halves.bytes);
    expect(halfDoc.getPageCount()).toBe(3);
    expect(halfDoc.getPage(0).getSize().width).toBeCloseTo(306, 0);
    expect(halfDoc.getPage(2).getSize()).toEqual({ width: 612, height: 792 });

    const sheets = await savePdf('nup', [input], { slots: 2, pages: 'all' });
    const sheet = await PDFDocument.load(sheets.bytes);
    expect(sheet.getPageCount()).toBe(1);
    expect(sheet.getPage(0).getSize()).toEqual({ width: 792, height: 612 });
    expect((await text(sheets.bytes))[0]).toContain('ONE');
    expect((await text(sheets.bytes))[0]).toContain('TWO');

    const headed = await savePdf('header', [input], {
      text: 'DRAFT',
      place: 'header',
      pages: 'all',
    });
    expect((await text(headed.bytes))[0]).toContain('DRAFT');
    expect((await text(headed.bytes))[0]).toContain('ONE');

    const bates = await savePdf('bates', [input], { prefix: 'EX', start: 4, pages: '2' });
    expect((await text(bates.bytes))[0]).toBe('ONE');
    expect((await text(bates.bytes))[1]).toContain('EX000004');

    const written = await savePdf('text', [], { text: 'HELLO LAYOUT' });
    expect(await text(written.bytes)).toEqual(['HELLO LAYOUT']);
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
