'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Upload,
  FileText,
  Files,
  FileCheck2,
  Download,
  LockKeyhole,
  LoaderCircle,
  Check,
} from 'lucide-react';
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
            else
              setStatus(
                update.phase === 'validating'
                  ? 'Checking your PDFs.'
                  : update.phase === 'writing'
                    ? 'Preparing your download.'
                    : 'Bringing your pages together.',
              );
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
  const totalPages = files.reduce((sum, item) => sum + (item.pageCount ?? 0), 0);

  return (
    <>
      <div className="merge-workspace">
        <section className="files-panel" aria-labelledby="merge-files">
          <div className="files-heading">
            <h2 id="merge-files">Your files</h2>
            {files.length > 0 ? <span>{files.length} selected</span> : null}
          </div>
          <FileDropzone
            label="Choose PDF files"
            description="or drag and drop them here"
            icon={<Upload size={24} strokeWidth={1.6} />}
            accept="application/pdf,.pdf"
            multiple
            disabled={running || reading}
            onFiles={(picked) => void addFiles(picked)}
          />
          <p className="file-limits">
            Up to 20 files · 32 MiB per file · 64 MiB total · 1,000 pages
          </p>
          {files.length === 0 ? (
            <div className="files-empty">
              <Files size={20} strokeWidth={1.5} aria-hidden="true" />
              <p>
                Start with two or more PDFs.<span>They’ll appear here, ready to put in order.</span>
              </p>
            </div>
          ) : (
            <>
              <p className="file-order-hint">Top to bottom is the order in your new PDF.</p>
              <ol className="merge-file-list">
                {files.map((item, index) => (
                  <li key={item.id}>
                    <span className="file-order-number" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="file-type-symbol" aria-hidden="true">
                      <FileText size={21} strokeWidth={1.5} />
                    </span>
                    <div className="file-info">
                      <p className="file-name">{item.file.name}</p>
                      <p className="file-meta">
                        {formatBytes(item.file.size)}
                        {item.pageCount === null && !item.problem ? ' · counting pages' : ''}
                        {item.pageCount !== null
                          ? ` · ${item.pageCount} ${item.pageCount === 1 ? 'page' : 'pages'}`
                          : ''}
                      </p>
                      {item.problem ? (
                        <p className="file-problem" role="alert">
                          {item.problem}
                        </p>
                      ) : null}
                    </div>
                    <div className="file-order-controls">
                      <Button
                        variant="quiet"
                        className="file-order-button"
                        aria-label={`Move file ${index + 1} up`}
                        disabled={running || reading || index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={16} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="quiet"
                        className="file-order-button"
                        aria-label={`Move file ${index + 1} down`}
                        disabled={running || reading || index === files.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="local-note">
            <LockKeyhole size={14} aria-hidden="true" /> Local processing. Your originals stay
            untouched.
          </p>
        </section>
        <section
          className={`merge-result ${result ? 'merge-result-ready' : ''}`}
          aria-labelledby="merge-action"
        >
          <div className="result-heading">
            <h2 id="merge-action">{result ? 'Ready to download' : 'Your merged PDF'}</h2>
            {result ? <Check size={18} aria-hidden="true" /> : null}
          </div>
          {result ? (
            <div className="result-file">
              <span className="result-file-symbol">
                <FileCheck2 size={32} strokeWidth={1.4} aria-hidden="true" />
              </span>
              <p>
                {result.name}
                <span>
                  {result.pageCount} pages · {formatBytes(result.byteLength)}
                </span>
              </p>
            </div>
          ) : (
            <div className="result-empty">
              <Files size={33} strokeWidth={1.2} aria-hidden="true" />
              <p>One PDF. Everything in order.</p>
              <span>Choose your files, then merge them here.</span>
            </div>
          )}
          {files.length > 0 ? (
            <dl className="merge-summary">
              <div>
                <dt>Files</dt>
                <dd>{files.length}</dd>
              </div>
              <div>
                <dt>Pages</dt>
                <dd>{totalPages}</dd>
              </div>
            </dl>
          ) : null}
          <p className="merge-status" role="status">
            {status}
          </p>
          {error ? (
            <p className="merge-error" role="alert">
              {error}
            </p>
          ) : null}
          {reading || running ? (
            <progress
              className="merge-progress"
              aria-label={running ? 'Merging PDFs' : 'Reading PDFs'}
            />
          ) : null}
          {result ? (
            <a className="download-button" href={result.url} download={result.name}>
              <Download size={17} aria-hidden="true" /> Download merged PDF
            </a>
          ) : null}
          <Button
            className="merge-submit"
            variant={result ? 'quiet' : 'primary'}
            disabled={running || reading || files.length < 2 || blocked}
            onClick={() => void merge()}
          >
            {running || reading ? (
              <LoaderCircle size={17} className="processing-spinner" aria-hidden="true" />
            ) : null}
            Merge PDFs{!running && !reading ? <ArrowRight size={17} aria-hidden="true" /> : null}
          </Button>
          {running || reading ? (
            <Button
              variant="danger"
              className="merge-submit"
              onClick={() => abortRef.current?.abort()}
            >
              {running ? 'Cancel merge' : 'Cancel reading'}
            </Button>
          ) : null}
          <Button
            variant="quiet"
            className="clear-files"
            disabled={running || reading || (files.length === 0 && !result)}
            onClick={() => (result ? setConfirmClear(true) : clear())}
          >
            Remove from list
          </Button>
          <p className="save-note">
            {result
              ? 'Save when you’re ready. Nothing downloads automatically.'
              : 'Your download will appear here. Nothing is saved automatically.'}
          </p>
        </section>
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
            <Dialog.Title className="text-lg font-semibold">Remove the merged result?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">
              This forgets the download link in the page. It does not delete the original files.
            </Dialog.Description>
            <div className="mt-5 flex gap-2">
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

function decorate(item: ListedFile, outcome: InspectOutcome | undefined): ListedFile {
  if (!outcome) return { ...item, problem: 'The page count could not be read.' };
  if (!outcome.ok) return { ...item, pageCount: null, problem: outcome.safeMessage };
  return { ...item, pageCount: outcome.pageCount, problem: null };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}
