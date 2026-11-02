import { JobError, type RotateOptions } from '@kitolune/processing-core';
import { MERGE_LIMITS } from './limits';

export const ROTATE_LIMITS = { maxOutputBytes: 64 * 1024 * 1024 } as const;

export function invalidRotate(message: string): never {
  throw new JobError('invalid-input', message);
}

export function planPdfRotation(pageCount: number, options: RotateOptions): number[] {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MERGE_LIMITS.maxPages)
    invalidRotate('Choose a PDF with 1 to 1,000 pages.');
  if (
    !options ||
    typeof options !== 'object' ||
    (options.degrees !== 90 && options.degrees !== 180 && options.degrees !== 270)
  )
    invalidRotate('Choose a clockwise turn of 90, 180, or 270 degrees.');
  if (options.pages === 'all') return Array.from({ length: pageCount }, (_, index) => index);
  if (typeof options.pages !== 'string' || options.pages.length > 2000)
    invalidRotate('Enter pages to rotate, such as 1-3, 5.');
  const used = new Set<number>();
  const pages: number[] = [];
  for (const token of options.pages.split(',')) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
    if (!match) invalidRotate('Use comma-separated pages or ascending ranges, such as 1-3, 5.');
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (
      !Number.isSafeInteger(first) ||
      !Number.isSafeInteger(last) ||
      first < 1 ||
      last > pageCount ||
      first > last
    )
      invalidRotate('Every range must be ascending and within the PDF page count.');
    for (let page = first; page <= last; page += 1) {
      if (used.has(page)) invalidRotate('Ranges overlap. Include each page at most once.');
      used.add(page);
      pages.push(page - 1);
    }
  }
  if (pages.length === 0) invalidRotate('Choose at least one page to rotate.');
  return pages;
}
