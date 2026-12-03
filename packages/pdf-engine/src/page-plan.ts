import { JobError } from '@kitolune/processing-core';
import { MERGE_LIMITS } from './limits';

export const PAGE_OUTPUT_LIMIT = 64 * 1024 * 1024;

export function invalidPages(message: string): never {
  throw new JobError('invalid-input', message);
}

export function assertPageCount(pageCount: number): void {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > MERGE_LIMITS.maxPages)
    invalidPages('Choose a PDF with 1 to 1,000 pages.');
}

/** One-based ranges in the order they were typed. Overlaps are refused. */
export function parsePageSelection(pageCount: number, spec: string): number[] {
  assertPageCount(pageCount);
  if (typeof spec !== 'string' || spec.length > 2000) invalidPages('Enter pages, such as 1-3, 5.');
  const used = new Set<number>();
  const pages: number[] = [];
  for (const token of spec.split(',')) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
    if (!match) invalidPages('Use comma-separated pages or ascending ranges, such as 1-3, 5.');
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (
      !Number.isSafeInteger(first) ||
      !Number.isSafeInteger(last) ||
      first < 1 ||
      last > pageCount ||
      first > last
    )
      invalidPages('Every range must be ascending and within the PDF page count.');
    for (let page = first; page <= last; page += 1) {
      if (used.has(page)) invalidPages('Ranges overlap. Include each page at most once.');
      used.add(page);
      pages.push(page - 1);
    }
  }
  if (pages.length === 0) invalidPages('Choose at least one page.');
  return pages;
}

export function planExtract(pageCount: number, spec: string): number[] {
  if (spec === 'odd' || spec === 'even') {
    assertPageCount(pageCount);
    const first = spec === 'odd' ? 0 : 1;
    if (first >= pageCount) invalidPages('This PDF has no even-numbered pages.');
    return Array.from({ length: Math.ceil((pageCount - first) / 2) }, (_, i) => first + i * 2);
  }
  return parsePageSelection(pageCount, spec);
}

export function planDelete(pageCount: number, spec: string): number[] {
  const remove = new Set(parsePageSelection(pageCount, spec));
  const keep = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => !remove.has(index),
  );
  if (keep.length === 0) invalidPages('Leave at least one page in the PDF.');
  return keep;
}

export function planDuplicate(pageCount: number, spec: string, copies: number): number[] {
  if (!Number.isSafeInteger(copies) || copies < 1 || copies > 9)
    invalidPages('Extra copies must be a whole number from 1 to 9.');
  const selected = new Set(parsePageSelection(pageCount, spec));
  const pages: number[] = [];
  for (let index = 0; index < pageCount; index += 1) {
    pages.push(index);
    if (!selected.has(index)) continue;
    for (let copy = 0; copy < copies; copy += 1) pages.push(index);
  }
  if (pages.length > MERGE_LIMITS.maxPages) invalidPages('The result would exceed 1,000 pages.');
  return pages;
}

export function planReorder(pageCount: number, order: readonly number[]): number[] {
  assertPageCount(pageCount);
  if (!Array.isArray(order) || order.length !== pageCount)
    invalidPages('The page list does not match this PDF.');
  const seen = new Set<number>();
  const indexes: number[] = [];
  for (const page of order) {
    if (!Number.isSafeInteger(page) || page < 1 || page > pageCount || seen.has(page))
      invalidPages('Include every page exactly once.');
    seen.add(page);
    indexes.push(page - 1);
  }
  return indexes;
}
