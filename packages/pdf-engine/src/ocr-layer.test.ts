import { describe, expect, it } from 'vitest';
import { degrees, PDFDocument } from 'pdf-lib';
import { addOcrTextLayer } from './ocr-layer';

type Item = { str: string; x: number; y: number };

/** Text items with their position in displayed page points (origin top-left). */
async function items(bytes: Uint8Array): Promise<Item[][]> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: bytes.slice() });
  const pdf = await task.promise;
  try {
    const pages: Item[][] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      pages.push(
        content.items.flatMap((item) => {
          if (!('str' in item) || !item.str.trim()) return [];
          const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
          return [{ str: item.str.trim(), x, y }];
        }),
      );
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

// A 612x792 page rendered at 300 DPI is 2550x3300 pixels.
const word = (text: string, x0: number, y0: number) => ({
  text,
  x0,
  y0,
  x1: x0 + 400,
  y1: y0 + 100,
});

async function blank(rotation = 0): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.addPage([612, 792]).setRotation(degrees(rotation));
  return pdf.save();
}

describe('addOcrTextLayer', () => {
  it('places selectable words where they appear on upright and rotated pages', async () => {
    for (const rotation of [0, 90, 180, 270]) {
      const turned = rotation % 180 !== 0;
      const size = turned ? { width: 3300, height: 2550 } : { width: 2550, height: 3300 };
      const { bytes } = await addOcrTextLayer(await blank(rotation), {
        pages: [{ ...size, words: [word('Harbour', 1000, 1000)] }],
      });
      const [page] = await items(bytes);
      const found = page!.find((item) => item.str === 'Harbour');
      expect(found, `rotation ${rotation}`).toBeDefined();
      // Left edge 1000px = 240pt; box bottom 1100px = 264pt, baseline 0.21 x 24pt above it.
      expect(found!.x).toBeCloseTo(240, 0);
      expect(Math.abs(found!.y - 259)).toBeLessThan(1);
    }
  }, 20_000);

  it('keeps the original page content and replaces characters Helvetica cannot encode', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]).drawText('Original scan words', { x: 50, y: 700 });
    const { bytes, pageCount } = await addOcrTextLayer(await pdf.save(), {
      pages: [
        { width: 2550, height: 3300, words: [word('ﬁne', 200, 300), word('世界', 200, 600)] },
      ],
    });
    expect(pageCount).toBe(1);
    const text = (await items(bytes))[0]!.map((item) => item.str).join(' ');
    expect(text).toContain('Original scan words');
    expect(text).toContain('fine');
    expect(text).toContain('??');
  });

  it('extracts a line as words separated by single spaces', async () => {
    const line = [
      { text: '14', x0: 300, y0: 500, x1: 360, y1: 560 },
      { text: 'Harbour', x0: 390, y0: 495, x1: 640, y1: 565 },
      { text: 'Road,', x0: 670, y0: 500, x1: 820, y1: 570 },
    ];
    const { bytes } = await addOcrTextLayer(await blank(), {
      pages: [{ width: 2550, height: 3300, words: line }],
    });
    // pdf.js reads the whole line as one run of text with single spaces.
    expect((await items(bytes))[0]!.map((item) => item.str)).toEqual(['14 Harbour Road,']);
  });

  it('rejects word data that does not fit the PDF', async () => {
    const input = await blank();
    await expect(addOcrTextLayer(input, { pages: [] })).rejects.toThrow();
    await expect(
      addOcrTextLayer(input, {
        pages: [
          { width: 10, height: 10, words: [] },
          { width: 10, height: 10, words: [] },
        ],
      }),
    ).rejects.toThrow();
    await expect(
      addOcrTextLayer(input, {
        pages: [
          { width: 10, height: 10, words: [{ text: 'x', x0: Number.NaN, y0: 0, x1: 1, y1: 1 }] },
        ],
      }),
    ).rejects.toThrow();
  });
});
