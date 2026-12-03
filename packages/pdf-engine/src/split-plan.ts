import { JobError, type SplitOptions } from '@kitolune/processing-core';
import { MERGE_LIMITS } from './limits';

export const SPLIT_LIMITS = { maxOutputs: 100, maxOutputBytes: 64 * 1024 * 1024 } as const;
export function invalidSplit(message: string): never {
  throw new JobError('invalid-input', message);
}

export function splitRangesAtText(pages: readonly string[], marker: string): string {
  const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
  const search = normalize(marker);
  if (!search) invalidSplit('Enter text to start a new section.');
  const starts = [1];
  for (let index = 1; index < pages.length; index += 1) {
    if (normalize(pages[index]!).includes(search)) starts.push(index + 1);
  }
  if (starts.length === 1)
    invalidSplit('No matching page after page 1. Check the text or try OCR for scanned pages.');
  return splitRangesAtPages(pages.length, starts);
}

export function splitRangesAtPages(pageCount: number, starts: readonly number[]): string {
  const ordered = [
    ...new Set([
      1,
      ...starts.filter((page) => Number.isInteger(page) && page > 1 && page <= pageCount),
    ]),
  ].sort((first, second) => first - second);
  if (ordered.length < 2) invalidSplit('No bookmark points to a page after page 1.');
  if (ordered.length > SPLIT_LIMITS.maxOutputs)
    invalidSplit(
      'This build creates at most 100 output PDFs. Try top-level bookmarks or custom ranges.',
    );
  return ordered
    .map((start, index) => {
      const end = (ordered[index + 1] ?? pageCount + 1) - 1;
      return end === start ? String(start) : `${start}-${end}`;
    })
    .join(', ');
}

export function planPdfSplit(pageCount: number, options: SplitOptions): number[][] {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MERGE_LIMITS.maxPages)
    invalidSplit('Choose a PDF with 1 to 1,000 pages.');
  if (!options || typeof options !== 'object') invalidSplit('Choose how to split the PDF.');
  const groups: number[][] = [];
  if (options.mode === 'pages' || options.mode === 'every') {
    const step = options.mode === 'pages' ? 1 : options.every;
    if (!Number.isSafeInteger(step) || step < 1 || step > pageCount)
      invalidSplit('Pages per file must be a whole number between 1 and the page count.');
    if (Math.ceil(pageCount / step) > SPLIT_LIMITS.maxOutputs)
      invalidSplit('This build creates at most 100 output PDFs. Use larger groups.');
    for (let start = 0; start < pageCount; start += step)
      groups.push(Array.from({ length: Math.min(step, pageCount - start) }, (_, i) => start + i));
  } else if (options.mode === 'ranges') {
    if (typeof options.ranges !== 'string' || options.ranges.length > 2000)
      invalidSplit('Enter page ranges, such as 1-3, 5, 7-9.');
    const tokens = options.ranges.split(',');
    if (tokens.length > SPLIT_LIMITS.maxOutputs)
      invalidSplit('This build creates at most 100 output PDFs.');
    const used = new Set<number>();
    for (const token of tokens) {
      const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
      if (!match) invalidSplit('Use comma-separated pages or ascending ranges, such as 1-3, 5.');
      const first = Number(match[1]);
      const last = Number(match[2] ?? match[1]);
      if (
        !Number.isSafeInteger(first) ||
        !Number.isSafeInteger(last) ||
        first < 1 ||
        last > pageCount ||
        first > last
      )
        invalidSplit('Every range must be ascending and within the PDF page count.');
      const pages = [];
      for (let page = first; page <= last; page++) {
        if (used.has(page)) invalidSplit('Ranges overlap. Include each page at most once.');
        used.add(page);
        pages.push(page - 1);
      }
      groups.push(pages);
    }
  } else invalidSplit('Choose a supported split mode.');
  return groups;
}
