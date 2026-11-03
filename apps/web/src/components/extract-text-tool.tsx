'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { extractPageText } from '@/lib/page-preview';
import { StudioFileTool } from './studio-file-tool';

const EMPTY = 'This page has no text layer. It may be a scan.';

function documentText(pages: Array<{ page: number; text: string }>): string {
  return pages
    .map((item) => `Page ${item.page}\n${item.text.trim() ? item.text.trim() : EMPTY}`)
    .join('\n\n');
}

export function ExtractTextTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const [preview, setPreview] = useState('');
  let indexes: number[] = [];
  let problem: string | null = null;
  if (pageCount) {
    try {
      indexes =
        scope === 'all'
          ? Array.from({ length: pageCount }, (_, index) => index)
          : parsePageSelection(pageCount, ranges);
      if (indexes.length > 100) problem = 'Choose up to 100 pages.';
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }

  return (
    <StudioFileTool
      limitations={limitations}
      action="Extract text"
      cancelName="extract"
      downloadLabel="Download text"
      confirmTitle="Remove the extracted text?"
      ready={Boolean(pageCount) && !problem}
      onFile={(count) => {
        setPageCount(count);
        setPreview('');
        if (count > 0) setRanges((current) => current || '1');
      }}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : preview ? (
          <pre className="text-preview" tabIndex={0}>
            {preview}
          </pre>
        ) : indexes.length ? (
          <p className="text-sm text-muted">
            {indexes.length} {indexes.length === 1 ? 'page' : 'pages'} will be read from the text
            layer. A scanned page is labeled when it has no text.
          </p>
        ) : null
      }
      run={async (file, signal) => {
        const lines = await extractPageText(file, indexes, signal);
        if (signal.aborted) throw new Error('Extract cancelled.');
        if (!lines) throw new Error('This browser could not read the PDF text.');
        const text = documentText(indexes.map((index, place) => ({ page: index + 1, text: lines[place] ?? '' })));
        setPreview(text);
        return {
          blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
          name: 'kitolune-text.txt',
          detail: 'Ready. Nothing downloads automatically.',
        };
      }}
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Text extraction</legend>
        <label>
          <input
            type="radio"
            name="text-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="text-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to read
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
    </StudioFileTool>
  );
}
