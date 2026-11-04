'use client';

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

export function TextPdfTool({ limitations }: { limitations: string[] }) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<MergeRunResult | null>(null);
  const alive = useRef(true);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Enter the text to place on letter pages.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeRunResult | null>(null);
  const trimmed = text.trim();
  const hidden = [...text].some(
    (char) => char !== '\n' && char !== '\t' && char.charCodeAt(0) < 32,
  );
  const problem =
    trimmed.length < 1
      ? null
      : text.length > 20_000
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
        { text },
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

  return (
    <>
      <section className="tool-panel" aria-labelledby="text-source">
        <h2 id="text-source">Your text</h2>
        <label className="tool-option-field">
          Text
          <textarea
            value={text}
            maxLength={20000}
            rows={8}
            onChange={(event) => {
              setText(event.target.value);
              saved.current?.revoke();
              saved.current = null;
              setResult(null);
            }}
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
        <TextPagePreview text={text} />
        <div className="tool-action-bar">
          <div className="tool-action-copy">
            <p role="status">{status}</p>
            {error ? (
              <p role="alert" className="text-danger">
                {error}
              </p>
            ) : null}
            {result ? (
              <a className="download-button" href={result.url} download={result.suggestedName}>
                Download text PDF
              </a>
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
