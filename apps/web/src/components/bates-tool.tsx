'use client';

import { useState } from 'react';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { AdjustPreview } from './adjust-preview';
import { PdfSession } from './pdf-session';
import { PageScopeFields, pageIncluded, pageSelection } from './page-scope';

export function BatesTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [prefix, setPrefix] = useState('');
  const [start, setStart] = useState('1');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const startNumber = Number(start);
  const prefixOk = /^[A-Za-z0-9-]*$/.test(prefix) && prefix.length <= 12;
  const startOk = Number.isInteger(startNumber) && startNumber >= 1 && startNumber <= 999999;
  const problem = !pageCount
    ? null
    : !prefixOk
      ? 'Use up to 12 letters, numbers, or hyphens.'
      : !startOk
        ? 'Start at a whole number from 1 to 999999.'
        : pageSelection(pageCount, scope, ranges);

  return (
    <PdfSession
      limitations={limitations}
      action="Add Bates numbers"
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
        ) : pageCount ? (
          <p className="text-sm text-muted">
            Numbers sit at the bottom right and increase across the pages you choose.
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save(
          'bates',
          [file],
          { prefix, start: startNumber, pages: scope === 'all' ? 'all' : ranges },
          handlers,
        )
      }
    >
      <PageScopeFields
        name="Bates"
        pageCount={pageCount}
        scope={scope}
        ranges={ranges}
        rangeLabel="Pages to number"
        onScope={setScope}
        onRanges={setRanges}
      >
        <label className="tool-option-field">
          Prefix
          <input
            type="text"
            maxLength={12}
            value={prefix}
            onChange={(event) => setPrefix(event.target.value)}
          />
        </label>
        <label className="tool-option-field">
          Start at
          <input
            type="number"
            min={1}
            max={999999}
            step={1}
            value={start}
            onChange={(event) => setStart(event.target.value)}
          />
        </label>
      </PageScopeFields>
      {pageCount && startOk && prefixOk ? (
        <AdjustPreview
          pageCount={pageCount}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note="The number sits at the bottom right and increases with each chosen page."
          marksFor={(index) => {
            let place = index;
            if (scope === 'selected') {
              try {
                place = Math.max(0, parsePageSelection(pageCount, ranges).indexOf(index));
              } catch {
                place = 0;
              }
            }
            return [
              {
                text: `${prefix}${String(startNumber + place).padStart(6, '0')}`,
                anchor: 'bottom-right',
                size: 11,
                inset: 24,
                color: '#1f1f24',
              },
            ];
          }}
        />
      ) : null}
    </PdfSession>
  );
}
