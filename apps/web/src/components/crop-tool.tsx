'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { AdjustPreview } from './adjust-preview';
import { pageIncluded } from './page-scope';
import { PdfSession } from './pdf-session';

const margins = [
  [18, 'Quarter inch'],
  [36, 'Half inch'],
  [72, 'One inch'],
] as const;

export function CropTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [margin, setMargin] = useState<(typeof margins)[number][0]>(36);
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
      action="Crop pages"
      cancelName="crop"
      downloadLabel="Download cropped PDF"
      confirmTitle="Remove the cropped PDF?"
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
            This changes the visible page. Content outside the margin stays in the file.
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save(
          'crop',
          [file],
          { margin, pages: scope === 'all' ? 'all' : ranges },
          handlers,
        )
      }
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Crop</legend>
        {margins.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="crop-margin"
              checked={margin === value}
              onChange={() => setMargin(value)}
            />{' '}
            {label}
          </label>
        ))}
        <label>
          <input
            type="radio"
            name="crop-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="crop-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to crop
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
          crop={margin}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note="The dimmed edge is hidden in viewers. It stays in the file."
        />
      ) : null}
    </PdfSession>
  );
}
