'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { planDelete, planDuplicate, planExtract } from '@kitolune/pdf-engine/page-plan';
import { PageFace, usePageThumbs } from './page-thumbs';
import { PdfSession, usePdfFile } from './pdf-session';

type Kind = 'extract' | 'delete' | 'duplicate';

const copy = {
  extract: {
    action: 'Extract pages',
    cancel: 'extract',
    download: 'Download extracted PDF',
    label: 'Pages to extract',
    confirm: 'Remove the extracted PDF?',
  },
  delete: {
    action: 'Remove pages',
    cancel: 'delete',
    download: 'Download trimmed PDF',
    label: 'Pages to remove',
    confirm: 'Remove the trimmed PDF?',
  },
  duplicate: {
    action: 'Duplicate pages',
    cancel: 'duplicate',
    download: 'Download duplicated PDF',
    label: 'Pages to duplicate',
    confirm: 'Remove the duplicated PDF?',
  },
} as const;

function ResultPages({ indexes }: { indexes: number[] }) {
  const { file, pageCount } = usePdfFile();
  const thumbs = usePageThumbs(
    file,
    Array.from({ length: Math.min(pageCount, 36) }, (_, index) => index),
  );
  return (
    <div className="tool-summary">
      <h3>Pages in the result</h3>
      <ol aria-label="Pages in the result" className="page-order" tabIndex={0}>
        {indexes.map((index, position) => (
          <li key={`${index}-${position}`}>
            <PageFace url={thumbs.get(index)} page={index + 1} />
            <span>Page {index + 1}</span>
          </li>
        ))}
      </ol>
      {pageCount > 36 ? (
        <p className="text-sm text-muted">Previews show the first 36 pages.</p>
      ) : null}
    </div>
  );
}

export function RangeTool({
  kind,
  limitations,
  alternating = false,
}: {
  kind: Kind;
  limitations: string[];
  alternating?: boolean;
}) {
  const [pageCount, setPageCount] = useState(0);
  const [ranges, setRanges] = useState('');
  const [copies, setCopies] = useState('1');
  const [parity, setParity] = useState('odd');
  const selection = alternating ? parity : ranges;
  const label = alternating ? 'Pages to keep' : copy[kind].label;
  const details = copy[kind];
  let indexes: number[] = [];
  let problem: string | null = null;
  if (pageCount) {
    try {
      indexes =
        kind === 'extract'
          ? planExtract(pageCount, selection)
          : kind === 'delete'
            ? planDelete(pageCount, ranges)
            : planDuplicate(pageCount, ranges, Number(copies));
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }

  return (
    <PdfSession
      limitations={limitations}
      action={details.action}
      cancelName={details.cancel}
      downloadLabel={details.download}
      confirmTitle={details.confirm}
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={(count) => {
        setPageCount(count);
        if (count > 0 && kind !== 'delete') setRanges((current) => current || '1');
        if (count === 0) setRanges('');
      }}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : indexes.length ? (
          <>
            <p className="text-sm text-muted">
              {kind === 'delete'
                ? `${pageCount - indexes.length} removed, ${indexes.length} remaining`
                : `${indexes.length} pages in the result`}
            </p>
            <ResultPages indexes={indexes} />
          </>
        ) : null
      }
      run={(file, runner, handlers) => {
        if (kind === 'extract')
          return runner.save('extract', [file], { pages: selection }, handlers);
        if (kind === 'delete') return runner.save('delete', [file], { pages: ranges }, handlers);
        return runner.save(
          'duplicate',
          [file],
          { pages: ranges, copies: Number(copies) },
          handlers,
        );
      }}
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">{label}</legend>
        <label className="tool-option-field">
          {label}
          {alternating ? (
            <select value={parity} onChange={(event) => setParity(event.target.value)}>
              <option value="odd">Odd pages</option>
              <option value="even">Even pages</option>
            </select>
          ) : (
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          )}
        </label>
        {kind === 'duplicate' ? (
          <label className="tool-option-field">
            Extra copies
            <input
              type="number"
              min={1}
              max={9}
              step={1}
              value={copies}
              onChange={(event) => setCopies(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
      {alternating ? null : (
        <p className="text-sm text-muted">
          Pages start at 1. Example: 1-3, 5. The result keeps that order and the original text.
        </p>
      )}
    </PdfSession>
  );
}
