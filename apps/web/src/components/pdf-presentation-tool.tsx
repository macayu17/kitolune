'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@kitolune/ui';
import { createMergeRunner, JobError } from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { createMergeWorker } from '@/lib/merge-worker';
import { FileDropzone } from './local-file-drop';
import { usePageFrame } from './adjust-preview';

export function PdfPresentationTool({ limitations }: { limitations: string[] }) {
  const [document, setDocument] = useState<{ file: File; count: number } | null>(null);
  const [page, setPage] = useState(1);
  const [opening, setOpening] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [error, setError] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
  const { frame, status } = usePageFrame(document?.file ?? null, page - 1, 1440);
  const max = document?.count ?? 1;
  useEffect(() => () => pending.current?.abort(), []);

  useEffect(() => {
    if (!document) return;
    const url = URL.createObjectURL(document.file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [document]);

  async function open(files: File[]) {
    const file = files[0];
    if (pending.current) return;
    if (!file || files.length !== 1 || file.size > MERGE_LIMITS.maxFileBytes) {
      setError('Choose one PDF up to 32 MiB.');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    const runner = createMergeRunner(createMergeWorker);
    setOpening(true);
    setError('');
    try {
      const [result] = await runner.inspect([file], controller.signal);
      if (!result?.ok)
        throw new JobError(
          result?.code ?? 'invalid-input',
          result?.safeMessage ?? 'The PDF could not be opened.',
        );
      if (controller.signal.aborted) return;
      setDocument({ file, count: result.pageCount });
      setPage(1);
    } catch (caught) {
      if (!controller.signal.aborted)
        setError(caught instanceof Error ? caught.message : 'The PDF could not be opened.');
    } finally {
      runner.dispose();
      pending.current = null;
      if (!controller.signal.aborted) setOpening(false);
    }
  }

  function move(next: number) {
    setPage(Math.min(max, Math.max(1, next)));
  }

  function navigate(event: KeyboardEvent<HTMLDialogElement>) {
    const key = event.key;
    if (key === 'Home' || key === 'End') move(key === 'Home' ? 1 : max);
    else if (
      key === 'ArrowLeft' ||
      key === 'ArrowUp' ||
      key === 'PageUp' ||
      (key === ' ' && event.shiftKey)
    )
      move(page - 1);
    else if (
      key === 'ArrowRight' ||
      key === 'ArrowDown' ||
      key === 'PageDown' ||
      (key === ' ' && event.target === event.currentTarget)
    )
      move(page + 1);
    else return;
    event.preventDefault();
  }

  function start() {
    const screen = dialog.current;
    if (!screen || screen.open) return;
    screen.showModal();
    screen.focus();
    setPresenting(true);
  }

  function close() {
    const screen = dialog.current;
    if (screen && window.document.fullscreenElement === screen)
      void window.document.exitFullscreen().catch(() => undefined);
    setPresenting(false);
  }

  const pageView = (full: boolean) => (
    <div
      className={
        full
          ? 'grid min-h-0 flex-1 place-items-center overflow-hidden bg-black'
          : 'grid min-h-44 place-items-center rounded-control border border-line bg-surface-2 p-2'
      }
    >
      {frame ? (
        <img
          src={frame.url}
          alt={`Page ${page} of ${max}`}
          draggable={false}
          className={
            full ? 'h-full w-full min-h-0 object-contain' : 'max-h-96 w-full object-contain'
          }
        />
      ) : (
        <p role="status" className="p-4 text-center">
          {status === 'unavailable' ? 'This page could not be rendered.' : 'Preparing the page…'}
        </p>
      )}
    </div>
  );

  const navigation = (
    <>
      <Button variant="quiet" disabled={page <= 1} onClick={() => move(page - 1)}>
        Previous page
      </Button>
      <span className="text-sm tabular-nums" aria-live="polite">
        Page {page} of {max}
      </span>
      <Button variant="quiet" disabled={page >= max} onClick={() => move(page + 1)}>
        Next page
      </Button>
    </>
  );

  return (
    <section className="tool-panel space-y-3">
      <FileDropzone
        label="Choose a PDF"
        description="Your document stays on this device."
        accept="application/pdf,.pdf"
        onFiles={(files) => void open(files)}
        disabled={opening}
      />
      {opening ? <p role="status">Reading PDF…</p> : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {document ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {navigation}
            <Button onClick={start}>Start presentation</Button>
            {fileUrl ? (
              <a className="download-button" href={fileUrl} download={document.file.name}>
                Download PDF
              </a>
            ) : null}
          </div>
          {!presenting ? pageView(false) : null}
        </>
      ) : null}
      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-label="PDF presentation"
        onKeyDown={navigate}
        onClose={close}
        className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none bg-black p-0 text-white"
      >
        {presenting ? (
          <div className="flex h-full min-h-0 flex-col">
            {pageView(true)}
            <div className="flex flex-wrap items-center justify-center gap-2 bg-surface p-2 text-ink">
              {navigation}
              {typeof window !== 'undefined' && window.document.fullscreenEnabled ? (
                <Button
                  variant="quiet"
                  onClick={() => void dialog.current?.requestFullscreen?.().catch(() => undefined)}
                >
                  Full screen
                </Button>
              ) : null}
              <Button variant="quiet" onClick={() => dialog.current?.close()}>
                Exit presentation
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
