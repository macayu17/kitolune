'use client';

import { useState } from 'react';
import { SheetPreview, usePageFrame } from './adjust-preview';
import { PdfSession, usePdfFile } from './pdf-session';
import { PageScopeFields, pageSelection } from './page-scope';

function NUpSheets({ slots, pageCount }: { slots: 2 | 4; pageCount: number }) {
  const { file } = usePdfFile();
  const sheets = Math.max(1, Math.ceil(pageCount / slots));
  const [sheet, setSheet] = useState(0);
  const start = Math.min(sheet, sheets - 1) * slots;
  const first = usePageFrame(file, start);
  const second = usePageFrame(file, start + 1 < pageCount ? start + 1 : -1);
  const third = usePageFrame(file, slots === 4 && start + 2 < pageCount ? start + 2 : -1);
  const fourth = usePageFrame(file, slots === 4 && start + 3 < pageCount ? start + 3 : -1);
  return (
    <div>
      <div className="adjust-toolbar">
        <button
          type="button"
          disabled={start === 0}
          onClick={() => setSheet(Math.min(sheet, sheets - 1) - 1)}
        >
          Previous sheet
        </button>
        <span>
          Sheet {Math.min(sheet, sheets - 1) + 1} of {sheets}
        </span>
        <button
          type="button"
          disabled={start + slots >= pageCount}
          onClick={() => setSheet(Math.min(sheet, sheets - 1) + 1)}
        >
          Next sheet
        </button>
      </div>
      <SheetPreview
        slots={slots}
        pages={(slots === 2 ? [first, second] : [first, second, third, fourth]).map(
          (preview) => preview.frame,
        )}
      />
      {[first, second, third, fourth].some((preview) => preview.status === 'unavailable') ? (
        <p className="workflow-help">
          Sheet preview is unavailable in this browser. Your PDF can still be processed locally.
        </p>
      ) : null}
    </div>
  );
}

export function NUpTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [slots, setSlots] = useState<2 | 4>(2);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const problem = pageSelection(pageCount, scope, ranges);

  return (
    <PdfSession
      limitations={limitations}
      action="Make sheets"
      cancelName="layout"
      downloadLabel="Download sheet PDF"
      confirmTitle="Remove the sheet PDF?"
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
            {slots === 2 ? 'Two pages sit side by side.' : 'Four pages sit in a grid.'} The text
            stays selectable.
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save('nup', [file], { slots, pages: scope === 'all' ? 'all' : ranges }, handlers)
      }
    >
      <PageScopeFields
        name="Sheets"
        pageCount={pageCount}
        scope={scope}
        ranges={ranges}
        rangeLabel="Pages to place"
        onScope={setScope}
        onRanges={setRanges}
      >
        <label>
          <input
            type="radio"
            name="sheet-slots"
            checked={slots === 2}
            onChange={() => setSlots(2)}
          />{' '}
          2 per sheet
        </label>
        <label>
          <input
            type="radio"
            name="sheet-slots"
            checked={slots === 4}
            onChange={() => setSlots(4)}
          />{' '}
          4 per sheet
        </label>
      </PageScopeFields>
      {pageCount ? <NUpSheets slots={slots} pageCount={pageCount} /> : null}
    </PdfSession>
  );
}
