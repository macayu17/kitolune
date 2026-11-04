'use client';

import { useState } from 'react';
import {
  JobError,
  type PageNumberFormat,
  type PageNumberPosition,
} from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { AdjustPreview, type PreviewMark } from './adjust-preview';
import { OptionBreak, pageIncluded } from './page-scope';
import { PdfSession } from './pdf-session';

const positions: Array<[PageNumberPosition, string]> = [
  ['bottom-left', 'Bottom left'],
  ['bottom-center', 'Bottom center'],
  ['bottom-right', 'Bottom right'],
  ['top-left', 'Top left'],
  ['top-center', 'Top center'],
  ['top-right', 'Top right'],
];

const formats: Array<[PageNumberFormat, string]> = [
  ['n', '1'],
  ['n-of-total', '1 / N'],
  ['page-n', 'Page 1'],
  ['roman', 'i, ii, iii'],
  ['roman-upper', 'I, II, III'],
  ['letter', 'a, b, c'],
  ['letter-upper', 'A, B, C'],
];

function roman(value: number, upper: boolean): string {
  const pairs: ReadonlyArray<readonly [number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = value;
  let text = '';
  for (const [amount, glyph] of pairs) {
    while (rest >= amount) {
      text += glyph;
      rest -= amount;
    }
  }
  return upper ? text : text.toLowerCase();
}

function letters(value: number, upper: boolean): string {
  let rest = value;
  let text = '';
  while (rest > 0) {
    rest -= 1;
    text = String.fromCharCode(65 + (rest % 26)) + text;
    rest = Math.floor(rest / 26);
  }
  return upper ? text : text.toLowerCase();
}

function pageMark(
  position: PageNumberPosition,
  format: PageNumberFormat,
  start: number,
  pageCount: number,
  scope: 'all' | 'selected',
  ranges: string,
  index: number,
): PreviewMark {
  let place = index;
  let total = pageCount;
  if (scope === 'selected') {
    try {
      const selected = parsePageSelection(pageCount, ranges);
      place = Math.max(0, selected.indexOf(index));
      total = selected.length;
    } catch {
      place = 0;
    }
  }
  const current = scope === 'all' ? start + index : start + place;
  const glyph =
    format === 'roman' || format === 'roman-upper'
      ? roman(current, format === 'roman-upper')
      : format === 'letter' || format === 'letter-upper'
        ? letters(current, format === 'letter-upper')
        : String(current);
  const totalGlyph = String(scope === 'all' ? pageCount : total);
  const text =
    format === 'page-n'
      ? `Page ${glyph}`
      : format === 'n-of-total'
        ? `${glyph} / ${totalGlyph}`
        : glyph;
  return { text, anchor: position, size: 11, inset: 24, color: '#1f1f24' };
}

export function PageNumbersTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [position, setPosition] = useState<PageNumberPosition>('bottom-center');
  const [format, setFormat] = useState<PageNumberFormat>('page-n');
  const [start, setStart] = useState('1');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const startNumber = Number(start);
  let problem: string | null =
    pageCount && (!Number.isSafeInteger(startNumber) || startNumber < 1 || startNumber > 9999)
      ? 'Start numbering at a whole number from 1 to 9999.'
      : null;
  if (pageCount && scope === 'selected' && !problem) {
    try {
      parsePageSelection(pageCount, ranges);
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }

  return (
    <PdfSession
      limitations={limitations}
      action="Add page numbers"
      cancelName="numbering"
      downloadLabel="Download numbered PDF"
      confirmTitle="Remove the numbered PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : (
          <p className="text-sm text-muted">
            {scope === 'all'
              ? 'Every page is numbered. The first page uses the starting value.'
              : 'Only the pages you name are numbered, starting at the value you choose.'}
          </p>
        )
      }
      run={(file, runner, handlers) =>
        runner.save(
          'number',
          [file],
          {
            position,
            format,
            start: startNumber,
            pages: scope === 'all' ? 'all' : ranges,
          },
          handlers,
        )
      }
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Page numbers</legend>
        <label className="tool-option-field">
          Position
          <select
            value={position}
            onChange={(event) => setPosition(event.target.value as PageNumberPosition)}
          >
            {positions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="tool-option-field">
          Number style
          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as PageNumberFormat)}
          >
            {formats.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="tool-option-field">
          Start at
          <input
            type="number"
            min={1}
            max={9999}
            step={1}
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
        <OptionBreak />
        <label>
          <input
            type="radio"
            name="number-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="number-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to number
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
      {pageCount && !problem ? (
        <AdjustPreview
          pageCount={pageCount}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note="The number is drawn on the page."
          marksFor={(index) => [
            pageMark(position, format, startNumber, pageCount, scope, ranges, index),
          ]}
        />
      ) : null}
    </PdfSession>
  );
}
