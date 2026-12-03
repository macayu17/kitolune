'use client';

import { useState } from 'react';
import { AdjustPreview } from './adjust-preview';
import { PdfSession } from './pdf-session';
import { PageScopeFields, pageIncluded, pageSelection } from './page-scope';

export function HeaderTool({
  limitations,
  dateStamp = false,
}: {
  limitations: string[];
  dateStamp?: boolean;
}) {
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState(dateStamp ? '' : 'Draft');
  const [place, setPlace] = useState<'header' | 'footer' | 'both'>('header');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const trimmed = text.trim();
  const singleLine = [...trimmed].every((char) => char.charCodeAt(0) >= 32);
  const validText = dateStamp
    ? /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    : trimmed.length >= 1 && trimmed.length <= 80 && singleLine;
  const requiredText = dateStamp
    ? 'Choose a date to stamp.'
    : 'Use 1 to 80 characters on one line.';
  const textProblem = pageCount && !validText ? requiredText : null;
  const problem = textProblem ?? pageSelection(pageCount, scope, ranges);

  return (
    <PdfSession
      limitations={limitations}
      action={dateStamp ? 'Add date' : 'Add text'}
      cancelName="header"
      downloadLabel={dateStamp ? 'Download dated PDF' : 'Download labeled PDF'}
      confirmTitle="Remove the labeled PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save(
          'header',
          [file],
          { text: trimmed, place, pages: scope === 'all' ? 'all' : ranges },
          handlers,
        )
      }
    >
      <PageScopeFields
        name="Header"
        pageCount={pageCount}
        scope={scope}
        ranges={ranges}
        rangeLabel="Pages to label"
        onScope={setScope}
        onRanges={setRanges}
      >
        <label className="tool-option-field">
          {dateStamp ? 'Date to stamp' : 'Header or footer text'}
          <input
            type={dateStamp ? 'date' : 'text'}
            maxLength={dateStamp ? undefined : 80}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <label>
          <input
            type="radio"
            name="header-place"
            checked={place === 'header'}
            onChange={() => setPlace('header')}
          />{' '}
          Header
        </label>
        <label>
          <input
            type="radio"
            name="header-place"
            checked={place === 'footer'}
            onChange={() => setPlace('footer')}
          />{' '}
          Footer
        </label>
        <label>
          <input
            type="radio"
            name="header-place"
            checked={place === 'both'}
            onChange={() => setPlace('both')}
          />{' '}
          Both
        </label>
      </PageScopeFields>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          included={(index) => pageIncluded(pageCount, scope, ranges, index)}
          note="The line is centered on the pages you choose."
          marksFor={() => {
            const mark = {
              text: trimmed || (dateStamp ? 'YYYY-MM-DD' : 'Header'),
              size: 11,
              inset: 24,
              color: '#1f1f24',
            };
            if (place === 'both')
              return [
                { ...mark, anchor: 'top' as const },
                { ...mark, anchor: 'bottom' as const },
              ];
            return [
              { ...mark, anchor: place === 'header' ? ('top' as const) : ('bottom' as const) },
            ];
          }}
        />
      ) : null}
    </PdfSession>
  );
}
