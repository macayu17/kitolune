'use client';
import { ResultPreview } from '@/components/page-strip';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@kitolune/ui';
import { createMergeRunner, JobError, type MergeRunner } from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from '@/lib/merge-worker';
import { PdfFileContext } from './pdf-session';
import { PdfThumbnail } from './pdf-thumbnail';

export type StudioResult = { blob: Blob; name: string; detail: string };

export function StudioFileTool({
  limitations,
  action,
  cancelName,
  downloadLabel,
  confirmTitle,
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
  ready: boolean;
  summary?: ReactNode;
  onFile: (pageCount: number) => void;
  run: (file: File, signal: AbortSignal) => Promise<StudioResult>;
  children?: ReactNode;
}) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<string | null>(null);
  const alive = useRef(true);
  const [mounted, setMounted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [busy, setBusy] = useState<'reading' | 'working' | null>(null);
  const [status, setStatus] = useState('Choose one PDF to begin.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(StudioResult & { url: string }) | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    alive.current = true;
    runner.current = createMergeRunner(createMergeWorker);
    setMounted(true);
    return () => {
      alive.current = false;
      abort.current?.abort();
      runner.current?.dispose();
      if (saved.current) URL.revokeObjectURL(saved.current);
    };
  }, []);

  function remember(next: (StudioResult & { url: string }) | null) {
    if (saved.current) URL.revokeObjectURL(saved.current);
    saved.current = next?.url ?? null;
    setResult(next);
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
    if (abort.current || !file || !ready) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy('working');
    setError(null);
    setStatus('Working on this device.');
    try {
      const output = await run(file, controller.signal);
      if (!alive.current || controller.signal.aborted) return;
      const url = URL.createObjectURL(output.blob);
      remember({ ...output, url });
      setStatus(output.detail);
    } catch (caught) {
      if (!alive.current) return;
      setError(caught instanceof Error ? caught.message : 'The PDF could not be read.');
      setStatus(
        controller.signal.aborted
          ? `${cancelName[0]?.toUpperCase()}${cancelName.slice(1)} cancelled. Your original is unchanged.`
          : 'Check the options and try again.',
      );
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(null);
    }
  }

  function clear() {
    remember(null);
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
            disabled={!mounted || !!busy || !!result}
            onFiles={(files) => void open(files)}
          />
          {file ? <PdfThumbnail file={file} pageCount={pageCount} /> : null}
          <p className="local-note">Your original stays on this device and is never overwritten.</p>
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
                <ResultPreview url={result.url} name={result.name} />
                <a className="download-button" href={result.url} download={result.name}>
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
