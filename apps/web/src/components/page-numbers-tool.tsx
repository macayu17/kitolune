'use client';

import { useState } from 'react';
import { PdfSession } from './pdf-session';

export function PageNumbersTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [position, setPosition] = useState<'bottom-center' | 'bottom-right' | 'top-right'>(
    'bottom-center',
  );
  const [format, setFormat] = useState<'n' | 'n-of-total' | 'page-n'>('page-n');
  const [start, setStart] = useState('1');
  const startNumber = Number(start);
  const problem =
    pageCount && (!Number.isSafeInteger(startNumber) || startNumber < 1 || startNumber > 9999)
      ? 'Start numbering at a whole number from 1 to 9999.'
      : null;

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
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save('number', [file], { position, format, start: startNumber }, handlers)
      }
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Page numbers</legend>
        {(
          [
            ['bottom-center', 'Bottom center'],
            ['bottom-right', 'Bottom right'],
            ['top-right', 'Top right'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="number-position"
              checked={position === value}
              onChange={() => setPosition(value)}
            />{' '}
            {label}
          </label>
        ))}
        {(
          [
            ['n', '1'],
            ['n-of-total', '1 / N'],
            ['page-n', 'Page 1'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="number-format"
              checked={format === value}
              onChange={() => setFormat(value)}
            />{' '}
            {label}
          </label>
        ))}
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
      </fieldset>
    </PdfSession>
  );
}
