import {
  StandardFonts,
  TextRenderingMode,
  beginText,
  endText,
  rotateAndSkewTextDegreesAndTranslate,
  setCharacterSqueeze,
  setFontAndSize,
  setTextRenderingMode,
  showText,
  type PDFFont,
} from 'pdf-lib';
import { JobError } from '@kitolune/processing-core';
import { loadPdf, type MergeProgress } from './merge';
import { MERGE_LIMITS } from './limits';
import { PAGE_OUTPUT_LIMIT } from './page-plan';

/** One recognized word, in pixels of the rendered page image (origin top-left, as displayed). */
export type OcrWord = { text: string; x0: number; y0: number; x1: number; y1: number };
/** Words for one page plus the size of the image they were measured on. */
export type OcrPageWords = { width: number; height: number; words: OcrWord[] };
// Words keep reading order; a word whose `line` differs from the previous one starts a new line.
export type OcrLayerOptions = { pages: OcrPageWords[] };

const MAX_WORDS_PER_PAGE = 20_000;
const MAX_WORD_LENGTH = 200;

function invalid(message: string): never {
  throw new JobError('invalid-input', message);
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function checkPages(value: unknown, pageCount: number): OcrPageWords[] {
  const pages = (value as { pages?: unknown } | null)?.pages;
  if (!Array.isArray(pages) || pages.length < 1 || pages.length > pageCount)
    invalid('The recognized text does not match this PDF.');
  for (const page of pages as OcrPageWords[]) {
    if (!page || !finite(page.width) || !finite(page.height) || page.width < 1 || page.height < 1)
      invalid('The recognized text does not match this PDF.');
    if (!Array.isArray(page.words) || page.words.length > MAX_WORDS_PER_PAGE)
      invalid('A page has too much recognized text.');
    for (const word of page.words) {
      if (
        typeof word?.text !== 'string' ||
        word.text.length > MAX_WORD_LENGTH ||
        ![word.x0, word.y0, word.x1, word.y1].every(finite)
      )
        invalid('The recognized text does not match this PDF.');
    }
  }
  return pages as OcrPageWords[];
}

/** Standard Helvetica only encodes WinAnsi; unencodable characters become '?'. */
function encodable(font: PDFFont, cache: Map<string, boolean>, text: string): string {
  let out = '';
  for (const char of text.normalize('NFKC')) {
    let ok = cache.get(char);
    if (ok === undefined) {
      try {
        font.encodeText(char);
        ok = true;
      } catch {
        ok = false;
      }
      cache.set(char, ok);
    }
    out += ok ? char : '?';
  }
  return out;
}

/**
 * Adds invisible, selectable OCR text over each page of the original PDF.
 * The page content is untouched: the scan stays as it was, and only text is added.
 */
export async function addOcrTextLayer(
  input: Uint8Array,
  options: unknown,
  handlers: { signal?: AbortSignal; onProgress?: (progress: MergeProgress) => void } = {},
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    invalid('The PDF exceeds the 32 MiB input limit.');
  const document = await loadPdf(input);
  const pageCount = document.getPageCount();
  const pages = checkPages(options, pageCount);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const cache = new Map<string, boolean>();
  for (const [index, words] of pages.entries()) {
    if (handlers.signal?.aborted) throw new JobError('cancelled', 'The action was cancelled.');
    handlers.onProgress?.({ phase: 'processing', completed: index, total: pages.length });
    if (!words.words.length) continue;
    const page = document.getPage(index);
    const box = page.getCropBox();
    const turn = (((page.getRotation().angle % 360) + 360) % 360) as 0 | 90 | 180 | 270;
    const quarter = turn === 90 || turn === 270;
    // Image pixels -> points of the page as displayed.
    const sx = (quarter ? box.height : box.width) / words.width;
    const sy = (quarter ? box.width : box.height) / words.height;
    // Displayed point (u from left, v from top) -> unrotated page space.
    const place = (u: number, v: number): [number, number] => {
      if (turn === 90) return [box.x + v, box.y + u];
      if (turn === 180) return [box.x + box.width - u, box.y + v];
      if (turn === 270) return [box.x + box.width - v, box.y + box.height - u];
      return [box.x + u, box.y + box.height - v];
    };
    const fontKey = page.node.newFontDictionary(font.name, font.ref);
    const operators = [beginText(), setTextRenderingMode(TextRenderingMode.Invisible)];
    // One font size per line lets PDF readers join its words into one run of text.
    const lines: OcrWord[][] = [];
    for (const word of words.words) {
      const last = lines.at(-1)?.at(-1);
      const sameLine = last && word.x0 >= last.x0 && word.y0 < last.y1 && word.y1 > last.y0;
      if (sameLine) lines.at(-1)!.push(word);
      else lines.push([word]);
    }
    for (const line of lines) {
      const top = Math.min(...line.map((word) => word.y0));
      const bottom = Math.max(...line.map((word) => word.y1));
      const size = (bottom - top) * sy;
      if (size <= 0) continue;
      const baseline = bottom * sy - size * 0.21;
      for (const [index, word] of line.entries()) {
        const text = encodable(font, cache, word.text.trim());
        // Trailing space spans the gap to the next word, so copied text keeps word breaks.
        const nextX = line[index + 1]?.x0;
        const span = ((nextX !== undefined && nextX > word.x1 ? nextX : word.x1) - word.x0) * sx;
        if (!text || span <= 0) continue;
        const shown = nextX !== undefined ? `${text} ` : text;
        const natural = font.widthOfTextAtSize(shown, size);
        if (natural <= 0) continue;
        const [x, y] = place(word.x0 * sx, baseline);
        operators.push(
          setFontAndSize(fontKey, size),
          setCharacterSqueeze((span / natural) * 100),
          rotateAndSkewTextDegreesAndTranslate(turn, 0, 0, x, y),
          showText(font.encodeText(shown)),
        );
      }
    }
    operators.push(endText());
    page.pushOperators(...operators);
  }
  handlers.onProgress?.({ phase: 'writing', completed: pageCount, total: pageCount });
  const bytes = await document.save();
  if (bytes.byteLength > PAGE_OUTPUT_LIMIT) invalid('The searchable PDF exceeds 64 MiB.');
  return { bytes, pageCount };
}
