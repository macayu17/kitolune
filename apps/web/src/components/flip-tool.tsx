'use client';

import { useState } from 'react';
import { AdjustPreview } from './adjust-preview';
import { PdfSession } from './pdf-session';
import { PageScopeFields, pageIncluded, pageSelection } from './page-scope';

export function FlipTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [direction, setDirection] = useState<'horizontal' | 'vertical'>('horizontal');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const problem = pageSelection(pageCount, scope, ranges);

  return (
    <PdfSession
      limitations={limitations}
      action="Flip pages"
      cancelName="flip"
      downloadLabel="Download flipped PDF"
      confirmTitle="Remove the flipped PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : pageCount ? (
          <p className="text-sm text-muted">The page turns over. The text stays selectable.</p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save(
          'flip',
          [file],
          { direction, pages: scope === 'all' ? 'all' : ranges },
          handlers,
        )
      }
    >
      <PageScopeFields
        name="Flip"
        pageCount={pageCount}
        scope={scope}
        ranges={ranges}
        rangeLabel="Pages to flip"
        onScope={setScope}
        onRanges={setRanges}
      >
        <label>
          <input
            type="radio"
            name="flip-direction"
            checked={direction === 'horizontal'}
            onChange={() => setDirection('horizontal')}
          />{' '}
          Left to right
        </label>
        <label>
          <input
            type="radio"
            name="flip-direction"
            checked={direction === 'vertical'}
            onChange={() => setDirection('vertical')}
          />{' '}
          Top to bottom
        </label>
      </PageScopeFields>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          mirror={direction}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note={direction === 'horizontal' ? 'Mirrored left to right.' : 'Mirrored top to bottom.'}
        />
      ) : null}
    </PdfSession>
  );
}
