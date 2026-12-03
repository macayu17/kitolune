'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunHandlers,
  type MergeRunner,
  type MergeRunResult,
} from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from '@/lib/merge-worker';
import { PageStrip } from '@/components/page-strip';

export const PdfFileContext = createContext<{ file: File | null; pageCount: number }>({
  file: null,
  pageCount: 0,
});

export function usePdfFile(): { file: File | null; pageCount: number } {
  return useContext(PdfFileContext);
}

export function PdfSession({
  limitations,
  action,
  cancelName,
  downloadLabel,
  confirmTitle,
  confirmBody,
  ready,
  summary,
  onFile,
  run,
  children,
}: {
  limitations: string[];
  action: string;
  cancelName: string;
  downloadLabel: string;
  confirmTitle: string;
  confirmBody: string;
  ready: boolean;
  summary?: ReactNode;
  onFile: (pageCount: number) => void;
  run: (file: File, runner: MergeRunner, handlers: MergeRunHandlers) => Promise<MergeRunResult>;
  children?: ReactNode;
}) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<MergeRunResult | null>(null);
  const alive = useRef(true);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [busy, setBusy] = useState<'reading' | 'working' | null>(null);
  const [status, setStatus] = useState('Choose one PDF to begin.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeRunResult | null>(null);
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
    onFile(0);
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
      onFile(inspected.pageCount);
      setStatus(`${inspected.pageCount} ${inspected.pageCount === 1 ? 'page' : 'pages'} ready.`);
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

  async function start() {
    if (abort.current || !file || !runner.current || !ready) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy('working');
    setError(null);
    setStatus('Working on this device.');
    try {
      const output = await run(file, runner.current, {
        signal: controller.signal,
        onProgress(update) {
          if (alive.current)
            setStatus(
              update.phase === 'writing' ? 'Preparing the download.' : 'Working on this device.',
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
        `Ready: ${output.pageCount} ${output.pageCount === 1 ? 'page' : 'pages'}. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (alive.current) {
        setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be saved.');
        setStatus(
          controller.signal.aborted
            ? `${cancelName[0]?.toUpperCase()}${cancelName.slice(1)} cancelled. Your original is unchanged.`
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
    onFile(0);
    setError(null);
    setConfirmClear(false);
    setStatus('Choose one PDF to begin.');
  }

  return (
    <>
      <div className="tool-work">
        <section className="tool-panel" aria-labelledby="pdf-source">
          <h2 id="pdf-source">Your PDF</h2>
          <FileDropzone
            label="Choose a PDF"
            description="Or drop one here. Up to 32 MiB and 1,000 pages."
            accept="application/pdf,.pdf"
            disabled={!!busy || !!result}
            onFiles={(files) => void open(files)}
          />
          {file ? (
            <p className="tool-file-info">
              <span className="file-name">{file.name}</span>
              <span className="file-meta">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {(file.size / 1024).toFixed(1)}{' '}
                KiB
              </span>
            </p>
          ) : null}
          <PageStrip file={file} label="Pages in your PDF" pageCount={pageCount} compact />
          <p className="local-note">Your original stays on this device and is never overwritten.</p>
          {result ? (
            <p className="text-sm text-muted">
              Remove the current result before choosing another PDF.
            </p>
          ) : null}
        </section>
        <section className="tool-panel" aria-labelledby="pdf-options">
          <h2 id="pdf-options">Options</h2>
          <PdfFileContext.Provider value={{ file, pageCount }}>
            {children}
            {summary}
          </PdfFileContext.Provider>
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
                  {downloadLabel}
                </a>
              </>
            ) : null}
          </div>
          <div className="tool-actions">
            <Button disabled={!file || !!busy || !ready} onClick={() => void start()}>
              {action}
            </Button>
            {busy ? (
              <Button variant="danger" onClick={() => abort.current?.abort()}>
                Cancel {busy === 'reading' ? 'reading' : cancelName}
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
      {result ? (
        <PageStrip
          file={result.blob}
          label={`Result preview: ${result.pageCount} ${result.pageCount === 1 ? 'page' : 'pages'}. This is what downloads.`}
          pageCount={result.pageCount}
        />
      ) : null}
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
            <Dialog.Title>{confirmTitle}</Dialog.Title>
            <Dialog.Description>{confirmBody}</Dialog.Description>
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
