'use client';

import type { ReactNode } from 'react';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { PageFace, usePageThumbs } from './page-thumbs';
import { usePdfFile } from './pdf-session';

export function pageIncluded(
  pageCount: number,
  scope: 'all' | 'selected',
  ranges: string,
  pageIndex: number,
): boolean {
  if (!pageCount || scope === 'all') return true;
  try {
    return parsePageSelection(pageCount, ranges).includes(pageIndex);
  } catch {
    return false;
  }
}

export function pageSelection(
  pageCount: number,
  scope: 'all' | 'selected',
  ranges: string,
): string | null {
  if (!pageCount || scope === 'all') return null;
  try {
    parsePageSelection(pageCount, ranges);
    return null;
  } catch (caught) {
    return caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
  }
}

export function OptionBreak() {
  return <span className="tool-option-break" aria-hidden="true" />;
}

export function PageScopeFields({
  name,
  pageCount,
  scope,
  ranges,
  rangeLabel,
  onScope,
  onRanges,
  children,
}: {
  name: string;
  pageCount: number;
  scope: 'all' | 'selected';
  ranges: string;
  rangeLabel: string;
  onScope: (scope: 'all' | 'selected') => void;
  onRanges: (ranges: string) => void;
  children?: ReactNode;
}) {
  return (
    <fieldset className="tool-options" disabled={pageCount === 0}>
      <legend className="visually-hidden">{name}</legend>
      {children}
      {children ? <OptionBreak /> : null}
      <label>
        <input
          type="radio"
          name={`${name}-scope`}
          checked={scope === 'all'}
          onChange={() => onScope('all')}
        />{' '}
        All pages
      </label>
      <label>
        <input
          type="radio"
          name={`${name}-scope`}
          checked={scope === 'selected'}
          onChange={() => onScope('selected')}
        />{' '}
        Selected pages
      </label>
      {scope === 'selected' ? (
        <label className="tool-option-field">
          {rangeLabel}
          <input
            type="text"
            maxLength={2000}
            value={ranges}
            onChange={(event) => onRanges(event.target.value)}
          />
        </label>
      ) : null}
    </fieldset>
  );
}

export function ChangedPages({
  pageCount,
  scope,
  ranges,
}: {
  pageCount: number;
  scope: 'all' | 'selected';
  ranges: string;
}) {
  const { file } = usePdfFile();
  let indexes: number[] = [];
  if (pageCount && scope === 'all') {
    indexes = Array.from({ length: Math.min(pageCount, 36) }, (_, index) => index);
  } else if (pageCount) {
    try {
      indexes = parsePageSelection(pageCount, ranges).slice(0, 36);
    } catch {
      indexes = [];
    }
  }
  const thumbs = usePageThumbs(file, indexes);
  if (!indexes.length) return null;
  return (
    <ol className="page-order" aria-label="Pages that change">
      {indexes.map((index) => (
        <li key={index}>
          <PageFace url={thumbs.get(index)} page={index + 1} />
          <span>Page {index + 1}</span>
        </li>
      ))}
    </ol>
  );
}
