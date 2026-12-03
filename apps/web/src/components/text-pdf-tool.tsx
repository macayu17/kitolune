'use client';
import { ResultPreview } from '@/components/page-strip';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunner,
  type MergeRunResult,
} from '@kitolune/processing-core';
import { createMergeWorker } from '@/lib/merge-worker';
import { TextPagePreview } from './adjust-preview';
import { documentToPlainText } from '@/lib/document-formats';

type Source = 'markdown' | 'html' | 'csv';
const sources: Record<Source, { name: string; accept: string; example: string }> = {
  markdown: {
    name: 'Markdown',
    accept: '.md,.markdown,text/markdown,text/plain',
    example:
      '# Meeting notes\n\n**Date:** 2 December 2026\n\n## Decisions\n\n- Ship the *new* pricing page\n- [x] Review the [launch plan](https://example.com/plan)\n- [ ] Book the venue\n\n> Keep it simple.',
  },
  html: {
    name: 'HTML',
    accept: '.html,.htm,text/html',
    example:
      '<h1>Product sheet</h1><p>Kitolune runs <strong>in your browser</strong>.</p><ul><li>Private</li><li>Free</li><li>Offline after setup</li></ul>',
  },
  csv: {
    name: 'CSV',
    accept: '.csv,text/csv,text/plain',
    example: 'Item,Quantity,Price\nNotebook,3,4.50\nPen,10,1.20\n"Desk lamp, LED",1,24.00',
  },
};

export function TextPdfTool({ limitations, source }: { limitations: string[]; source?: Source }) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<MergeRunResult | null>(null);
  const alive = useRef(true);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Enter the text to place on letter pages.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeRunResult | null>(null);
  const info = source ? sources[source] : null;
  const pdfText = source ? documentToPlainText(source, text) : text;
  const trimmed = pdfText.trim();
  const hidden = [...pdfText].some(
    (char) => char !== '\n' && char !== '\t' && char.charCodeAt(0) < 32,
  );
  const problem =
    trimmed.length < 1
      ? null
      : pdfText.length > 20_000
        ? 'Use 1 to 20,000 characters.'
        : hidden
          ? 'Remove hidden control characters.'
          : null;

  useEffect(() => {
    alive.current = true;
    runner.current = createMergeRunner(createMergeWorker);
    return () => {
      alive.current = false;
      abort.current?.abort();
      runner.current?.dispose();
      saved.current?.revoke();
    };
  }, []);

  async function start() {
    if (abort.current || !runner.current || problem || trimmed.length < 1) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    setStatus('Working on this device.');
    try {
      const output = await runner.current.save(
        'text',
        [],
        { text: pdfText, mono: source === 'csv' },
        {
          signal: controller.signal,
          onProgress(update) {
            if (alive.current && update.phase === 'writing') setStatus('Preparing the download.');
          },
        },
      );
      if (!alive.current || controller.signal.aborted) {
        output.revoke();
        return;
      }
      saved.current?.revoke();
      saved.current = output;
      setResult(output);
      setStatus(
        `Ready: ${output.pageCount} ${output.pageCount === 1 ? 'page' : 'pages'}. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (alive.current)
        setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be saved.');
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(false);
    }
  }

  function replaceText(value: string) {
    setText(value);
    saved.current?.revoke();
    saved.current = null;
    setResult(null);
  }

  return (
    <>
      <section className="tool-panel" aria-labelledby="text-source">
        <h2 id="text-source">{info ? `Your ${info.name}` : 'Your text'}</h2>
        {info ? (
          <p className="sample-file-row">
            <label>
              Open a {info.name} file{' '}
              <input
                type="file"
                accept={info.accept}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2_000_000) {
                    setError('Choose a file under 2 MB.');
                    return;
                  }
                  void file.text().then(replaceText);
                }}
              />
            </label>
            {text ? null : (
              <button type="button" onClick={() => replaceText(info.example)}>
                Try an example
              </button>
            )}
          </p>
        ) : null}
        <label className="tool-option-field">
          {info ? `${info.name} source` : 'Text'}
          <textarea
            value={text}
            maxLength={info ? 200_000 : 20000}
            rows={8}
            onChange={(event) => replaceText(event.target.value)}
          />
        </label>
        {problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : (
          <p className="text-sm text-muted">
            Letter pages, Helvetica, and ordinary line breaks. Up to 100 pages.
          </p>
        )}
        <TextPagePreview text={pdfText} />
        <div className="tool-action-bar">
          <div className="tool-action-copy">
            <p role="status">{status}</p>
            {error ? (
              <p role="alert" className="text-danger">
                {error}
              </p>
            ) : null}
            {result ? (
              <>
                <ResultPreview url={result.url} name={result.suggestedName} />
                <a className="download-button" href={result.url} download={result.suggestedName}>
                  Download text PDF
                </a>
              </>
            ) : null}
          </div>
          <div className="tool-actions">
            <Button
              disabled={busy || trimmed.length < 1 || Boolean(problem)}
              onClick={() => void start()}
            >
              Create PDF
            </Button>
            {busy ? (
              <Button variant="danger" onClick={() => abort.current?.abort()}>
                Cancel writing
              </Button>
            ) : null}
          </div>
        </div>
      </section>
      <details className="merge-notes">
        <summary>File limits and compatibility</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </>
  );
}
