'use client';

import { useState } from 'react';
import { AdjustPreview } from './adjust-preview';
import { PdfSession } from './pdf-session';
import { PageScopeFields, pageIncluded, pageSelection } from './page-scope';

export function HalfTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [cut, setCut] = useState<'vertical' | 'horizontal'>('vertical');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const problem = pageSelection(pageCount, scope, ranges);

  return (
    <PdfSession
      limitations={limitations}
      action="Split pages"
      cancelName="split"
      downloadLabel="Download split PDF"
      confirmTitle="Remove the split PDF?"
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
            Each chosen page becomes two pages. This does not erase the other half from the file.
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save('half', [file], { cut, pages: scope === 'all' ? 'all' : ranges }, handlers)
      }
    >
      <PageScopeFields
        name="Half"
        pageCount={pageCount}
        scope={scope}
        ranges={ranges}
        rangeLabel="Pages to split"
        onScope={setScope}
        onRanges={setRanges}
      >
        <label>
          <input
            type="radio"
            name="half-cut"
            checked={cut === 'vertical'}
            onChange={() => setCut('vertical')}
          />{' '}
          Left and right
        </label>
        <label>
          <input
            type="radio"
            name="half-cut"
            checked={cut === 'horizontal'}
            onChange={() => setCut('horizontal')}
          />{' '}
          Top and bottom
        </label>
      </PageScopeFields>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          cut={cut}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note={
            cut === 'vertical'
              ? 'The line is where the page splits into left and right.'
              : 'The line is where the page splits into top and bottom.'
          }
        />
      ) : null}
    </PdfSession>
  );
}
