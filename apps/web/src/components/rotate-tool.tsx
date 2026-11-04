'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunner,
  type MergeRunResult,
  type RotateOptions,
} from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { planPdfRotation } from '@kitolune/pdf-engine/rotate-plan';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from '@/lib/merge-worker';
import { AdjustPreview } from './adjust-preview';

const TURNS = [
  [90, '90 degrees clockwise'],
  [180, '180 degrees'],
  [270, '270 degrees clockwise'],
] as const;

export function RotateTool({ limitations }: { limitations: string[] }) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<MergeRunResult | null>(null);
  const alive = useRef(true);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [degrees, setDegrees] = useState<RotateOptions['degrees']>(90);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const [busy, setBusy] = useState<'reading' | 'rotating' | null>(null);
  const [status, setStatus] = useState('Choose one PDF to begin.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeRunResult | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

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

  const options: RotateOptions =
    scope === 'all' ? { degrees, pages: 'all' } : { degrees, pages: ranges };
  let selected: number[] = [];
  let rangeError: string | null = null;
  if (pageCount) {
    try {
      selected = planPdfRotation(pageCount, options);
    } catch (caught) {
      rangeError = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }
  const turn = TURNS.find(([value]) => value === degrees)?.[1] ?? 'the selected turn';

  async function open(files: File[]) {
    if (abort.current || !runner.current) return;
    setError(null);
    if (files.length !== 1) {
      setError('Choose one PDF at a time.');
      return;
    }
    const selectedFile = files[0]!;
    if (selectedFile.size > MERGE_LIMITS.maxFileBytes) {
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
      const header = new Uint8Array(await selectedFile.slice(0, 5).arrayBuffer());
      if (!alive.current) return;
      if (controller.signal.aborted) throw new JobError('cancelled', 'Reading cancelled.');
      if (!isPdfBytes(header)) throw new JobError('invalid-input', 'This file is not a PDF.');
      const [inspected] = await runner.current.inspect([selectedFile], controller.signal);
      if (!alive.current) return;
      if (controller.signal.aborted) throw new JobError('cancelled', 'Reading cancelled.');
      if (!inspected?.ok)
        throw new JobError(
          inspected?.code ?? 'invalid-input',
          inspected?.safeMessage ?? 'This PDF could not be read.',
        );
      setFile(selectedFile);
      setPageCount(inspected.pageCount);
      setRanges(`1-${inspected.pageCount}`);
      setStatus(
        `${inspected.pageCount} ${inspected.pageCount === 1 ? 'page' : 'pages'} ready. Choose which pages to turn.`,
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

  async function rotate() {
    if (abort.current || !file || !runner.current || rangeError) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy('rotating');
    setError(null);
    setStatus('Turning pages on this device.');
    try {
      const output = await runner.current.rotate(file, options, {
        signal: controller.signal,
        onProgress(update) {
          if (alive.current)
            setStatus(update.phase === 'writing' ? 'Preparing the download.' : 'Turning pages.');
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
        `Ready: ${selected.length} of ${output.pageCount} pages turned. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (alive.current) {
        setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be rotated.');
        setStatus(
          controller.signal.aborted
            ? 'Rotation cancelled. Your original is unchanged.'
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
    setError(null);
    setConfirmClear(false);
    setStatus('Choose one PDF to begin.');
  }

  return (
    <>
      <div className="rotate-grid">
        <section className="rotate-panel" aria-labelledby="rotate-source">
          <h2 id="rotate-source">Your PDF</h2>
          <FileDropzone
            label="Choose a PDF"
            description="Or drop one here. Up to 32 MiB and 1,000 pages."
            accept="application/pdf,.pdf"
            disabled={!!busy || !!result}
            onFiles={(files) => void open(files)}
          />
          {file ? (
            <p className="rotate-file-info">
              <span className="file-name">{file.name}</span>
              <span className="file-meta">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {(file.size / 1024).toFixed(1)}{' '}
                KiB
              </span>
            </p>
          ) : null}
          <p className="local-note">Your original stays on this device and is never overwritten.</p>
          {result ? (
            <p className="text-sm text-muted">
              Remove the current result before choosing another PDF.
            </p>
          ) : null}
        </section>
        <section className="rotate-panel" aria-labelledby="rotate-options">
          <h2 id="rotate-options">Which way should the pages turn?</h2>
          <fieldset className="rotate-options" disabled={!!busy || !file}>
            <legend className="visually-hidden">Rotation</legend>
            {TURNS.map(([value, title]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="rotate-degrees"
                  value={value}
                  checked={degrees === value}
                  onChange={() => setDegrees(value)}
                />{' '}
                {title}
              </label>
            ))}
          </fieldset>
          <fieldset className="rotate-options" disabled={!!busy || !file}>
            <legend className="visually-hidden">Pages to rotate</legend>
            <label>
              <input
                type="radio"
                name="rotate-scope"
                value="all"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
              />{' '}
              All pages
            </label>
            <label>
              <input
                type="radio"
                name="rotate-scope"
                value="selected"
                checked={scope === 'selected'}
                onChange={() => setScope('selected')}
              />{' '}
              Selected pages
            </label>
            {scope === 'selected' ? (
              <label className="rotate-option-field">
                Pages to rotate
                <input
                  type="text"
                  maxLength={2000}
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  aria-describedby="rotate-range-help"
                />
              </label>
            ) : null}
          </fieldset>
          <p id="rotate-range-help" className="text-sm text-muted">
            Pages start at 1. Example: 1-3, 5. Other pages stay as they are. A page that is already
            turned moves another {degrees} degrees clockwise.
          </p>
          {rangeError ? (
            <p role="alert" className="text-danger">
              {rangeError}
            </p>
          ) : null}
          {selected.length ? (
            <div className="rotate-summary">
              <h3>
                {selected.length} {selected.length === 1 ? 'page' : 'pages'} will turn
              </h3>
              <p>
                {turn}.{' '}
                {selected.length === pageCount
                  ? 'Every page in this PDF is included.'
                  : 'The pages you left out keep their current orientation.'}
              </p>
            </div>
          ) : null}
          {file && pageCount && showPreview ? (
            <AdjustPreview
              file={file}
              pageCount={pageCount}
              turn={degrees}
              included={(index) => selected.includes(index)}
              note={`${turn}.`}
            />
          ) : file && pageCount ? (
            <>
              <Button variant="quiet" onClick={() => setShowPreview(true)}>
                Show page preview
              </Button>
              <p className="text-sm text-muted">
                The preview uses the on-device page viewer. Turning the pages does not need it.
              </p>
            </>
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
                <p>Last result: {result.pageCount} pages.</p>
                <a className="download-button" href={result.url} download={result.suggestedName}>
                  Download rotated PDF
                </a>
              </>
            ) : null}
          </div>
          <div className="tool-actions">
            <Button disabled={!file || !!busy || !!rangeError} onClick={() => void rotate()}>
              Rotate PDF
            </Button>
            {busy ? (
              <Button variant="danger" onClick={() => abort.current?.abort()}>
                Cancel {busy === 'reading' ? 'reading' : 'rotate'}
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
            <Dialog.Title>Remove the rotated PDF?</Dialog.Title>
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
