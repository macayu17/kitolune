'use client';

import { FileDropzone } from '@/components/local-file-drop';
import { PageStrip } from '@/components/page-strip';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunner,
  type SplitOptions,
  type SplitRunResult,
} from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import {
  planPdfSplit,
  splitRangesAtPages,
  splitRangesAtText,
} from '@kitolune/pdf-engine/split-plan';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from '@/lib/merge-worker';
import { bookmarkPages, extractPageText } from '@/lib/page-preview';

const TEXT_SCAN_LIMIT = 100;

export function SplitTool({ limitations }: { limitations: string[] }) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<SplitRunResult | null>(null);
  const alive = useRef(true);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<SplitOptions['mode'] | 'text' | 'bookmarks'>('pages');
  const [ranges, setRanges] = useState('1');
  const [marker, setMarker] = useState('');
  const [includeNested, setIncludeNested] = useState(false);
  const [every, setEvery] = useState('2');
  const [busy, setBusy] = useState<'reading' | 'splitting' | null>(null);
  const [status, setStatus] = useState('Choose one PDF to begin.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SplitRunResult | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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

  const options: SplitOptions | null =
    mode === 'text' || mode === 'bookmarks'
      ? null
      : mode === 'ranges'
        ? { mode, ranges }
        : mode === 'every'
          ? { mode, every: Number(every) }
          : { mode };
  let groups: number[][] = [];
  let rangeError: string | null = null;
  if (pageCount && options) {
    try {
      groups = planPdfSplit(pageCount, options);
    } catch (caught) {
      rangeError = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  } else if (pageCount > TEXT_SCAN_LIMIT && mode === 'text') {
    rangeError = `Split by text accepts documents up to ${TEXT_SCAN_LIMIT} pages. Use a custom range for longer PDFs.`;
  }

  async function open(files: File[]) {
    if (abort.current || !runner.current) return;
    setError(null);
    if (files.length !== 1) {
      setError('Choose one PDF at a time.');
      return;
    }
    const selected = files[0]!;
    if (selected.size > MERGE_LIMITS.maxFileBytes) {
      setError('This build accepts PDFs up to 32 MiB.');
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setBusy('reading');
    setStatus('Reading page count on this device.');
    setFile(null);
    setPageCount(0);
    try {
      const header = new Uint8Array(await selected.slice(0, 5).arrayBuffer());
      if (!alive.current) return;
      if (controller.signal.aborted) throw new JobError('cancelled', 'Reading cancelled.');
      if (!isPdfBytes(header)) throw new JobError('invalid-input', 'This file is not a PDF.');
      const [inspected] = await runner.current.inspect([selected], controller.signal);
      if (!alive.current) return;
      if (controller.signal.aborted) throw new JobError('cancelled', 'Reading cancelled.');
      if (!inspected?.ok)
        throw new JobError(
          inspected?.code ?? 'invalid-input',
          inspected?.safeMessage ?? 'This PDF could not be read.',
        );
      setFile(selected);
      setPageCount(inspected.pageCount);
      setMode(inspected.pageCount > 100 ? 'every' : 'pages');
      setEvery(String(Math.max(2, Math.ceil(inspected.pageCount / 100))));
      setRanges(`1-${inspected.pageCount}`);
      setStatus(
        `${inspected.pageCount} ${inspected.pageCount === 1 ? 'page' : 'pages'} ready. Choose how to split.`,
      );
    } catch (caught) {
      if (alive.current) {
        setError(caught instanceof JobError ? caught.safeMessage : 'This PDF could not be read.');
        setStatus(controller.signal.aborted ? 'Reading cancelled.' : 'Choose another PDF.');
      }
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(null);
    }
  }

  async function split() {
    if (
      abort.current ||
      !file ||
      !runner.current ||
      rangeError ||
      (mode === 'text' && !marker.trim())
    )
      return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy('splitting');
    setError(null);
    setStatus('Splitting pages on this device.');
    try {
      let selected = options;
      if (mode === 'bookmarks') {
        setStatus('Reading PDF bookmarks on this device…');
        const starts = await bookmarkPages(file, includeNested, controller.signal);
        controller.signal.throwIfAborted();
        if (!starts)
          throw new JobError('engine-error', 'This browser could not read the PDF bookmarks.');
        selected = { mode: 'ranges', ranges: splitRangesAtPages(pageCount, starts) };
      }
      if (!selected) {
        setStatus('Finding matching pages on this device…');
        const indexes = Array.from({ length: pageCount }, (_, index) => index);
        const pages = await extractPageText(file, indexes, controller.signal);
        controller.signal.throwIfAborted();
        if (pages?.length !== pageCount)
          throw new JobError('engine-error', 'This browser could not read the PDF text layer.');
        selected = { mode: 'ranges', ranges: splitRangesAtText(pages, marker) };
      }
      const output = await runner.current.split(file, selected, {
        signal: controller.signal,
        onProgress(update) {
          if (alive.current)
            setStatus(
              update.phase === 'writing'
                ? 'Preparing the download.'
                : update.total
                  ? `Creating PDF ${Math.min((update.completed ?? 0) + 1, update.total)} of ${update.total}.`
                  : 'Loading the page tools.',
            );
        },
      });
      if (!alive.current || controller.signal.aborted) {
        output.revoke();
        return;
      }
      saved.current?.revoke();
      saved.current = output;
      setResult(output);
      setStatus(
        `Ready: ${output.outputCount} ${output.outputCount === 1 ? 'PDF' : 'PDFs'}, ${output.pageCount} pages. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (alive.current) {
        setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be split.');
        setStatus(
          controller.signal.aborted
            ? 'Split cancelled. Your original is unchanged.'
            : 'Check the options and try again.',
        );
      }
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(null);
    }
  }

  function clear() {
    saved.current?.revoke();
    saved.current = null;
    setResult(null);
    setFile(null);
    setPageCount(0);
    setMarker('');
    setIncludeNested(false);
    setError(null);
    setConfirmClear(false);
    setStatus('Choose one PDF to begin.');
  }

  return (
    <>
      <div className="split-grid">
        <section className="split-panel" aria-labelledby="split-source">
          <h2 id="split-source">Your PDF</h2>
          <FileDropzone
            label="Choose a PDF"
            description="Or drop one here. Up to 32 MiB and 1,000 pages."
            accept="application/pdf,.pdf"
            disabled={!!busy || !!result}
            onFiles={(files) => void open(files)}
          />
          {file ? (
            <p className="split-file-info">
              <span className="file-name">{file.name}</span>
              <span className="file-meta">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {(file.size / 1024).toFixed(1)}{' '}
                KiB
              </span>
            </p>
          ) : null}
          <PageStrip
            file={file}
            label={
              !options ? 'Your PDF pages' : 'Your pages, marked with the PDF each one goes into'
            }
            pageCount={pageCount}
            compact
            mark={
              !options
                ? undefined
                : (index) => {
                    const group = groups.findIndex((pages) => pages.includes(index));
                    return group < 0 ? 'Left out' : `PDF ${group + 1}`;
                  }
            }
          />
          <p className="local-note">Your original stays on this device and is never overwritten.</p>
          {result ? (
            <p className="text-sm text-muted">
              Remove the current result before choosing another PDF.
            </p>
          ) : null}
        </section>
        <section className="split-panel" aria-labelledby="split-options">
          <h2 id="split-options">How should we split it?</h2>
          <fieldset className="split-options" disabled={!!busy || !file}>
            <legend className="visually-hidden">Split mode</legend>
            {(
              [
                ['pages', 'Every page'],
                ['every', 'Every N pages'],
                ['ranges', 'Custom ranges'],
                ['text', 'By text'],
                ['bookmarks', 'By bookmarks'],
              ] as const
            ).map(([value, title]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="split-mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => setMode(value)}
                />{' '}
                {title}
              </label>
            ))}
            {mode === 'every' ? (
              <label className="split-option-field">
                Pages per PDF
                <input
                  type="number"
                  min="1"
                  max={pageCount || 1000}
                  step="1"
                  value={every}
                  onChange={(event) => setEvery(event.target.value)}
                />
              </label>
            ) : null}
            {mode === 'ranges' ? (
              <label className="split-option-field">
                Page ranges
                <input
                  type="text"
                  maxLength={2000}
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  aria-describedby="range-help"
                />
              </label>
            ) : null}
            {mode === 'text' ? (
              <label className="split-option-field">
                Text that starts a new PDF
                <input
                  value={marker}
                  maxLength={160}
                  onChange={(event) => setMarker(event.target.value)}
                />
              </label>
            ) : null}
            {mode === 'bookmarks' ? (
              <label>
                <input
                  type="checkbox"
                  checked={includeNested}
                  onChange={(event) => setIncludeNested(event.target.checked)}
                />{' '}
                Include nested bookmarks
              </label>
            ) : null}
          </fieldset>
          <p id="range-help" className="text-sm text-muted">
            {mode === 'text'
              ? 'Each matching page starts a new file. Pages before the first match stay together. Scans need searchable text first.'
              : mode === 'bookmarks'
                ? 'Each bookmarked page starts a new file. Pages before the first bookmark stay together.'
                : 'Pages start at 1. Each comma-separated group creates one PDF. Example: 1-3, 5, 7-9. Overlapping ranges are refused.'}
          </p>
          {rangeError ? (
            <p role="alert" className="text-danger">
              {rangeError}
            </p>
          ) : null}
          {groups.length ? (
            <div className="split-summary">
              <h3>
                {groups.length} output {groups.length === 1 ? 'PDF' : 'PDFs'}
              </h3>
              <ol aria-label="Planned outputs" tabIndex={0}>
                {groups.map((pages, index) => (
                  <li key={index}>
                    PDF {index + 1}:{' '}
                    {pages.length === 1
                      ? `page ${pages[0]! + 1}`
                      : `pages ${pages[0]! + 1}–${pages.at(-1)! + 1}`}
                  </li>
                ))}
              </ol>
              <p>
                {groups.length === 1
                  ? 'Downloads as one PDF.'
                  : 'Downloads together in a ZIP file.'}
              </p>
            </div>
          ) : null}
        </section>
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
                <p>
                  Last result: {result.outputCount} {result.outputCount === 1 ? 'PDF' : 'PDFs'},{' '}
                  {result.pageCount} pages.
                </p>
                <a className="download-button" href={result.url} download={result.suggestedName}>
                  Download {result.mime === 'application/zip' ? 'split ZIP' : 'split PDF'}
                </a>
              </>
            ) : null}
          </div>
          <div className="tool-actions">
            <Button
              disabled={!file || !!busy || !!rangeError || (mode === 'text' && !marker.trim())}
              onClick={() => void split()}
            >
              Split PDF
            </Button>
            {busy ? (
              <Button variant="danger" onClick={() => abort.current?.abort()}>
                Cancel {busy === 'reading' ? 'reading' : 'split'}
              </Button>
            ) : null}
            <Button
              variant="quiet"
              disabled={!!busy || (!file && !result)}
              onClick={() => (result ? setConfirmClear(true) : clear())}
            >
              Remove from list
            </Button>
          </div>
        </div>
      </div>
      <details className="merge-notes">
        <summary>File limits and compatibility</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
      <Dialog.Root open={confirmClear} onOpenChange={setConfirmClear}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <Dialog.Title>Remove the split result?</Dialog.Title>
            <Dialog.Description>
              This forgets the download link. Save it first if you want to keep it. Your original
              PDF is unchanged.
            </Dialog.Description>
            <div className="mt-4 flex gap-2">
              <Button variant="danger" onClick={clear}>
                Remove
              </Button>
              <Button variant="quiet" onClick={() => setConfirmClear(false)}>
                Keep
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
