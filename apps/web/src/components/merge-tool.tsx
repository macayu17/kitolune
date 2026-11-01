'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import {
  JobError,
  createMergeRunner,
  type InspectOutcome,
  type MergeRunner,
} from '@kitolune/processing-core';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { Button, FileDropzone } from '@kitolune/ui';
import { createMergeWorker } from '@/lib/merge-worker';
import { takePdfFiles } from '@/lib/pending-files';

interface ListedFile {
  id: string;
  file: File;
  pageCount: number | null;
  problem: string | null;
}

export function MergeTool({ limitations }: { limitations: string[] }) {
  const runner = useRef<MergeRunner | null>(null);
  const resultRevoke = useRef<(() => void) | null>(null);
  const [files, setFiles] = useState<ListedFile[]>([]);
  const [status, setStatus] = useState('Add at least two PDFs.');
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [reading, setReading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [result, setResult] = useState<{
    url: string;
    pageCount: number;
    byteLength: number;
    name: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    runner.current = createMergeRunner(createMergeWorker);
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const staged = takePdfFiles();
      if (staged.length > 0) void addFiles(staged);
    });
    return () => {
      active = false;
      abortRef.current?.abort();
      resultRevoke.current?.();
      runner.current?.dispose();
    };
  }, []);

  const replaceResult = (next: typeof result, revoke?: () => void) => {
    resultRevoke.current?.();
    resultRevoke.current = revoke ?? null;
    setResult(next);
  };

  async function addFiles(incoming: File[]): Promise<void> {
    if (busy.current || !runner.current) return;
    if (incoming.length + files.length > MERGE_LIMITS.maxFiles) {
      setError('Choose up to 20 PDF files.');
      return;
    }
    if (incoming.some((file) => file.size > MERGE_LIMITS.maxFileBytes)) {
      setError('A file exceeds the 32 MB limit.');
      return;
    }
    if (
      [...files.map((item) => item.file), ...incoming].reduce((sum, file) => sum + file.size, 0) >
      MERGE_LIMITS.maxTotalBytes
    ) {
      setError('The selected files exceed 64 MB together.');
      return;
    }
    busy.current = true;
    setReading(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const accepted: ListedFile[] = [];
      for (const file of incoming) {
        const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        if (controller.signal.aborted) return;
        if (!isPdfBytes(header)) {
          setError('One file is not a PDF. It was left out of the list.');
          continue;
        }
        accepted.push({ id: crypto.randomUUID(), file, pageCount: null, problem: null });
      }
      if (accepted.length === 0) {
        return;
      }
      setStatus('Reading page counts.');
      const outcomes = await runner.current.inspect(
        accepted.map((item) => item.file),
        controller.signal,
      );
      setFiles((existing) => [
        ...existing,
        ...accepted.map((item, index) => decorate(item, outcomes[index])),
      ]);
      setStatus('Order the files, then merge.');
    } catch (caught) {
      setError(
        caught instanceof JobError ? caught.safeMessage : 'The page count could not be read.',
      );
    } finally {
      busy.current = false;
      abortRef.current = null;
      setReading(false);
    }
  }

  async function merge(): Promise<void> {
    const current = runner.current;
    if (busy.current || !current || files.length < 2 || files.some((item) => item.problem)) return;
    busy.current = true;
    setRunning(true);
    setError(null);
    replaceResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const merged = await current.merge(
        files.map((item) => item.file),
        {
          signal: controller.signal,
          onProgress(update) {
            if (update.phase === 'done') setStatus('Merged PDF is ready.');
            else setStatus(`Merging (${update.phase}).`);
          },
        },
      );
      replaceResult(
        {
          url: merged.url,
          pageCount: merged.pageCount,
          byteLength: merged.byteLength,
          name: merged.suggestedName,
        },
        merged.revoke,
      );
      setStatus(`Merged ${merged.pageCount} pages.`);
    } catch (caught) {
      const message = caught instanceof JobError ? caught.safeMessage : 'Merge failed.';
      setError(message);
      setStatus(message);
    } finally {
      busy.current = false;
      setRunning(false);
      abortRef.current = null;
    }
  }

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const next = files.slice();
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    setFiles(next);
  };

  const clear = () => {
    replaceResult(null);
    setFiles([]);
    setError(null);
    setStatus('Add at least two PDFs.');
    setConfirmClear(false);
  };

  const blocked = files.some((item) => item.problem);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
      <section aria-labelledby="merge-files">
        <h2 id="merge-files" className="text-xl font-semibold">
          Files
        </h2>
        <div className="mt-3">
          <FileDropzone
            label="Choose PDF files"
            description="PDF files only. You can add more than one. Dragging is optional; the button works the same way."
            accept="application/pdf,.pdf"
            multiple
            disabled={running || reading}
            onFiles={(picked) => void addFiles(picked)}
          />
        </div>
        {files.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No files yet. The original files are never changed.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {files.map((item, index) => (
              <li key={item.id} className="rounded-control border border-line bg-surface p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium break-all">{item.file.name}</p>
                    <p className="text-sm text-muted">
                      {formatBytes(item.file.size)}
                      {item.pageCount === null && !item.problem ? ' · counting pages' : ''}
                      {item.pageCount !== null
                        ? ` · ${item.pageCount} ${item.pageCount === 1 ? 'page' : 'pages'}`
                        : ''}
                    </p>
                    {item.problem ? (
                      <p className="text-sm text-danger" role="alert">
                        {item.problem}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="quiet"
                      disabled={running || reading || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      Move file {index + 1} up
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={running || reading || index === files.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      Move file {index + 1} down
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section
        className="rounded-control border border-line bg-surface p-4"
        aria-labelledby="merge-action"
      >
        <h2 id="merge-action" className="text-xl font-semibold">
          Result
        </h2>
        <p className="mt-2 text-sm text-muted" role="status">
          {status}
        </p>
        {error ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={running || reading || files.length < 2 || blocked}
            onClick={() => void merge()}
          >
            Merge PDFs
          </Button>
          {running || reading ? (
            <Button variant="danger" onClick={() => abortRef.current?.abort()}>
              {running ? 'Cancel merge' : 'Cancel reading'}
            </Button>
          ) : null}
          <Button
            variant="quiet"
            disabled={running || reading || (files.length === 0 && !result)}
            onClick={() => (result ? setConfirmClear(true) : clear())}
          >
            Remove from list
          </Button>
        </div>
        {result ? (
          <div className="mt-4">
            <p className="text-sm">
              {result.pageCount} pages · {formatBytes(result.byteLength)}
            </p>
            <a
              className="mt-3 inline-flex min-h-11 items-center font-medium"
              href={result.url}
              download={result.name}
            >
              Download merged PDF
            </a>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">
            The download appears here after a merge. Nothing is saved automatically.
          </p>
        )}
        <h3 className="mt-6 text-base font-semibold">Limits of this build</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <Dialog.Root open={confirmClear} onOpenChange={setConfirmClear}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40" />
          <Dialog.Content className="fixed left-1/2 top-24 w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 rounded-control border border-line bg-surface p-4">
            <Dialog.Title className="text-lg font-semibold">Remove the merged result?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">
              This forgets the download link in the page. It does not delete the original files.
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
    </div>
  );
}

function decorate(item: ListedFile, outcome: InspectOutcome | undefined): ListedFile {
  if (!outcome) return { ...item, problem: 'The page count could not be read.' };
  if (!outcome.ok) return { ...item, pageCount: null, problem: outcome.safeMessage };
  return { ...item, pageCount: outcome.pageCount, problem: null };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
