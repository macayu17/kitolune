import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PDFDocument, degrees } from 'pdf-lib';
import type { RotateOptions } from '@kitolune/processing-core';
import { createTextPdf, createEncryptedMarkerPdf } from '@kitolune/testing-fixtures';
import { rotatePdfDocument } from './rotate';
import { planPdfRotation } from './rotate-plan';

const require = createRequire(import.meta.url);
const standardFontDataUrl =
  path
    .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
    .split(path.sep)
    .join('/') + '/';

async function read(bytes: Uint8Array): Promise<Array<{ text: string; rotate: number }>> {
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl });
  const pdf = await task.promise;
  try {
    const result = [];
    for (let page = 1; page <= pdf.numPages; page += 1) {
      const opened = await pdf.getPage(page);
      const content = await opened.getTextContent();
      result.push({
        rotate: opened.rotate,
        text: content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .trim(),
      });
    }
    return result;
  } finally {
    await task.destroy();
  }
}

describe('PDF rotation', () => {
  it('plans every page or a unique ascending selection', () => {
    expect(planPdfRotation(4, { degrees: 90, pages: 'all' })).toEqual([0, 1, 2, 3]);
    expect(planPdfRotation(7, { degrees: 270, pages: '1 - 2, 5, 7' })).toEqual([0, 1, 4, 6]);
  });

  it.each(['', '0', '1,,2', '3-1', '1-8', '1-3,3-4', '1.5', '1;2'])(
    'rejects page selection %s',
    (pages) => {
      expect(() => planPdfRotation(7, { degrees: 90, pages })).toThrow();
    },
  );

  it('turns only the selected pages and keeps their text', async () => {
    const input = await createTextPdf(['ONE', 'TWO', 'THREE']);
    const before = input.slice();
    const result = await rotatePdfDocument(input, { degrees: 90, pages: '2' });
    expect(result.pageCount).toBe(3);
    expect(result.rotatedCount).toBe(1);
    expect(await read(result.bytes)).toEqual([
      { text: 'ONE', rotate: 0 },
      { text: 'TWO', rotate: 90 },
      { text: 'THREE', rotate: 0 },
    ]);
    expect(input).toEqual(before);
  });

  it('adds to an existing rotation and turns every page', async () => {
    const source = await PDFDocument.load(await createTextPdf(['ONE', 'TWO']));
    source.getPage(0).setRotation(degrees(90));
    source.getPage(1).setCropBox(20, 30, 400, 730);
    const result = await rotatePdfDocument(await source.save(), { degrees: 90, pages: 'all' });
    const output = await PDFDocument.load(result.bytes);
    expect(output.getPage(0).getRotation().angle).toBe(180);
    expect(output.getPage(1).getRotation().angle).toBe(90);
    expect(output.getPage(1).getCropBox()).toEqual({ x: 20, y: 30, width: 400, height: 730 });
    expect((await read(result.bytes)).map((page) => page.text)).toEqual(['ONE', 'TWO']);
  });

  it('rejects encrypted, corrupt, and unsupported turns, and cancels before writing', async () => {
    await expect(
      rotatePdfDocument(createEncryptedMarkerPdf(), { degrees: 180, pages: 'all' }),
    ).rejects.toMatchObject({ code: 'encrypted' });
    await expect(
      rotatePdfDocument(new TextEncoder().encode('%PDF-1.7\ninvalid-structure'), {
        degrees: 180,
        pages: 'all',
      }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(
      rotatePdfDocument(
        await createTextPdf(['ONE']),
        { degrees: 45, pages: 'all' } as unknown as RotateOptions,
      ),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    const controller = new AbortController();
    await expect(
      rotatePdfDocument(
        await createTextPdf(['A', 'B']),
        { degrees: 180, pages: 'all' },
        { signal: controller.signal, onProgress: () => controller.abort() },
      ),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
