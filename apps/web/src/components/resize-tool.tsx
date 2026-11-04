'use client';

import { useState } from 'react';
import { JobError, type ResizeMode } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { AdjustPreview } from './adjust-preview';
import { OptionBreak, pageIncluded } from './page-scope';
import { PdfSession } from './pdf-session';

const modes = [
  ['letter', 'Letter'],
  ['a4', 'A4'],
  ['50', '50%'],
  ['75', '75%'],
  ['125', '125%'],
  ['150', '150%'],
] as const;

export function ResizeTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<ResizeMode>('letter');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  let problem: string | null = null;
  if (pageCount && scope === 'selected') {
    try {
      parsePageSelection(pageCount, ranges);
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }

  return (
    <PdfSession
      limitations={limitations}
      action="Resize pages"
      cancelName="resize"
      downloadLabel="Download resized PDF"
      confirmTitle="Remove the resized PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : pageCount ? (
          <p className="text-sm text-muted">
            The page keeps its shape and its text. Letter and A4 center the content.
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save('resize', [file], { mode, pages: scope === 'all' ? 'all' : ranges }, handlers)
      }
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Resize</legend>
        {modes.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="resize-mode"
              checked={mode === value}
              onChange={() => setMode(value)}
            />{' '}
            {label}
          </label>
        ))}
        <OptionBreak />
        <label>
          <input
            type="radio"
            name="resize-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="resize-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to resize
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          scale={
            mode === '50' || mode === '75' || mode === '125' || mode === '150'
              ? Number(mode) / 100
              : undefined
          }
          fitPage={
            mode === 'a4'
              ? { width: 595.28, height: 841.89 }
              : mode === 'letter'
                ? { width: 612, height: 792 }
                : undefined
          }
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note="The page keeps its shape. Letter and A4 center it on the new size."
        />
      ) : null}
    </PdfSession>
  );
}
