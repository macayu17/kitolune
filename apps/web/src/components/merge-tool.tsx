'use client';

import { FileDropzone, SaveLocalFiles } from '@/components/local-file-drop';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Upload,
  Download,
  LockKeyhole,
  LoaderCircle,
  X,
} from 'lucide-react';
import {
  JobError,
  createMergeRunner,
  type InspectOutcome,
  type MergeRunner,
} from '@kitolune/processing-core';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { Button } from '@kitolune/ui';
import { createMergeWorker } from '@/lib/merge-worker';
import { releasePagePreviews, renderDocumentPages, renderFirstPage } from '@/lib/page-preview';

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
    blob: Blob;
    pageCount: number;
    byteLength: number;
    name: string;
  } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewResult, setViewResult] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState<'fit' | '100' | '150' | '200'>('fit');
  const stage = useRef<string[]>([]);
  const [stagePreview, setStagePreview] = useState<{
    key: string;
    status: 'loading' | 'ready' | 'unavailable';
    urls: string[];
  }>({ key: '', status: 'loading', urls: [] });
  const abortRef = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const previews = useRef<Record<string, string | null>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string | null>>({});

  useEffect(() => {
    runner.current = createMergeRunner(createMergeWorker);
    return () => {
      abortRef.current?.abort();
      resultRevoke.current?.();
      runner.current?.dispose();
      for (const url of Object.values(previews.current)) if (url) URL.revokeObjectURL(url);
      for (const url of stage.current) URL.revokeObjectURL(url);
      previews.current = {};
      stage.current = [];
      releasePagePreviews();
    };
  }, []);

  useEffect(() => {
    const ready = files.filter((item) => item.pageCount !== null && !item.problem);
    const ids = new Set(ready.map((item) => item.id));
    let dropped = false;
    for (const [id, url] of Object.entries(previews.current)) {
      if (ids.has(id)) continue;
      if (url) URL.revokeObjectURL(url);
      delete previews.current[id];
      dropped = true;
    }
    if (dropped) setPreviewUrls({ ...previews.current });
    const missing = ready.filter((item) => !Object.hasOwn(previews.current, item.id));
    if (missing.length === 0) return;
    const controller = new AbortController();
    void (async () => {
      for (const item of missing) {
        const url = await renderFirstPage(item.file, controller.signal);
        if (controller.signal.aborted) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (Object.hasOwn(previews.current, item.id)) {
          if (url) URL.revokeObjectURL(url);
          continue;
        }
        previews.current[item.id] = url;
        setPreviewUrls({ ...previews.current });
      }
    })();
    return () => controller.abort();
  }, [files]);

  useEffect(() => {
    if (selectedId && files.some((item) => item.id === selectedId)) return;
    setSelectedId(files.find((item) => !item.problem)?.id ?? null);
    setPageIndex(0);
  }, [files, selectedId]);

  const selected = files.find((item) => item.id === selectedId) ?? null;
  const stageKey =
    viewResult && result
      ? `result:${result.url}`
      : selected && !selected.problem
        ? `file:${selected.id}:${selected.pageCount ?? 0}`
        : '';
  const stageUrls = stagePreview.key === stageKey ? stagePreview.urls : [];
  const previewPending = stagePreview.key !== stageKey || stagePreview.status === 'loading';

  useEffect(() => {
    const controller = new AbortController();
    for (const url of stage.current) URL.revokeObjectURL(url);
    stage.current = [];
    setStagePreview({ key: stageKey, status: 'loading', urls: [] });
    const source =
      viewResult && result
        ? new File([result.blob], result.name, { type: 'application/pdf' })
        : selected && !selected.problem && selected.pageCount
          ? selected.file
          : null;
    if (!source) {
      setStagePreview({ key: stageKey, status: 'unavailable', urls: [] });
      if (files.length === 0) releasePagePreviews();
      return;
    }
    void (async () => {
      const urls = await renderDocumentPages(source, {
        edge: 960,
        maxPages: 40,
        signal: controller.signal,
      });
      if (controller.signal.aborted) {
        urls?.forEach((url) => URL.revokeObjectURL(url));
        return;
      }
      for (const url of stage.current) URL.revokeObjectURL(url);
      stage.current = urls ?? [];
      setStagePreview({
        key: stageKey,
        status: stage.current.length ? 'ready' : 'unavailable',
        urls: stage.current,
      });
      setPageIndex(0);
    })();
    return () => controller.abort();
  }, [stageKey]);

  const replaceResult = (next: typeof result, revoke?: () => void) => {
    resultRevoke.current?.();
    resultRevoke.current = revoke ?? null;
    setResult(next);
    setViewResult(Boolean(next));
    setPageIndex(0);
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
    replaceResult(null);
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
          blob: merged.blob,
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
    replaceResult(null);
  };

  const removeFile = (id: string) => {
    setFiles((existing) => existing.filter((item) => item.id !== id));
    replaceResult(null);
  };

  const clear = () => {
    releasePagePreviews();
    replaceResult(null);
    setFiles([]);
    setError(null);
    setStatus('Add at least two PDFs.');
    setConfirmClear(false);
  };

  const blocked = files.some((item) => item.problem);
  const totalPages = files.reduce((sum, item) => sum + (item.pageCount ?? 0), 0);
  const totalBytes = files.reduce((sum, item) => sum + item.file.size, 0);
  const previewName = viewResult && result ? result.name : (selected?.file.name ?? '');
  const safePage = stageUrls.length === 0 ? 0 : Math.min(pageIndex, stageUrls.length - 1);
  const activePage = stageUrls[safePage] ?? null;
  const picker = (
    <FileDropzone
      allowSave={false}
      label={files.length > 0 ? 'Add PDFs' : 'Choose PDF files'}
      description={files.length > 0 ? 'Drop more files' : 'or drag and drop them here'}
      icon={<Upload size={24} strokeWidth={1.6} />}
      accept="application/pdf,.pdf"
      multiple
      disabled={running || reading}
      onFiles={(picked) => void addFiles(picked)}
    />
  );
  const controls = (
    <div className="merge-controls">
      <div className="merge-job-summary">
        <p className="merge-lead">
          {files.length > 0
            ? `${totalPages} pages · ${formatBytes(totalBytes)}`
            : 'Add at least two PDFs.'}
        </p>
        <p className="file-order-hint">
          {files.length > 0
            ? 'Files merge from top to bottom. Changing the list clears the previous download.'
            : 'The preview opens on the right after you add a PDF.'}
        </p>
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
      </div>
      <div className="merge-action-buttons">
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
          Merge PDFs
          {!running && !reading ? <ArrowRight size={17} aria-hidden="true" /> : null}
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
            : 'Nothing is saved automatically.'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <div className={`merge-workspace ${files.length === 0 ? 'is-empty' : 'has-files'}`}>
        <section
          className={`files-panel ${files.length > 0 ? 'has-files' : ''}`}
          aria-labelledby="merge-files"
        >
          <div className="files-heading">
            <div>
              <h2 id="merge-files">Your files</h2>
              {files.length > 0 ? (
                <p className="files-sub">
                  {files.length} {files.length === 1 ? 'file' : 'files'} · {formatBytes(totalBytes)}
                </p>
              ) : (
                <p className="files-sub">Add two or more PDFs, then arrange them.</p>
              )}
            </div>
            {files.length > 0 ? picker : null}
          </div>
          {files.length === 0 ? picker : null}
          {files.length === 0 ? (
            <p className="file-limits">
              Up to 20 files · 32 MiB per file · 64 MiB total · 1,000 pages
            </p>
          ) : (
            <ol className="merge-file-list">
              {files.map((item, index) => {
                const viewing = !viewResult && item.id === selectedId;
                return (
                  <li key={item.id} className={viewing ? 'is-viewing' : ''}>
                    <button
                      type="button"
                      className="file-open"
                      data-tooltip={item.file.name}
                      aria-pressed={viewing}
                      onClick={() => {
                        setSelectedId(item.id);
                        setViewResult(false);
                        setPageIndex(0);
                      }}
                    >
                      <span className="file-order-number" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span
                        className="file-preview"
                        aria-busy={
                          item.pageCount !== null &&
                          !item.problem &&
                          !Object.hasOwn(previewUrls, item.id)
                        }
                      >
                        {previewUrls[item.id] ? (
                          <img src={previewUrls[item.id] ?? undefined} alt="" />
                        ) : (
                          <span className="file-preview-sheet" />
                        )}
                      </span>
                      <span className="file-info">
                        <span className="file-name">{item.file.name}</span>
                        <span className="file-meta">
                          {formatBytes(item.file.size)}
                          {item.pageCount === null && !item.problem ? ' · counting pages' : ''}
                          {item.pageCount !== null
                            ? ` · ${item.pageCount} ${item.pageCount === 1 ? 'page' : 'pages'}`
                            : ''}
                        </span>
                        <span className="file-view-state">
                          {item.problem ? '' : viewing ? 'Viewing' : 'Open preview'}
                        </span>
                      </span>
                    </button>
                    {item.problem ? (
                      <p className="file-problem" role="alert">
                        {item.problem}
                      </p>
                    ) : null}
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
                      <Button
                        variant="quiet"
                        className="file-order-button"
                        aria-label={`Remove file ${index + 1}`}
                        disabled={running || reading}
                        onClick={() => removeFile(item.id)}
                      >
                        <X size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="local-note">
            <LockKeyhole size={14} aria-hidden="true" /> Local processing. Your originals stay
            untouched.
          </p>
        </section>
        {files.length === 0 ? (
          <section className="merge-result" aria-labelledby="merge-action">
            <div className="result-heading">
              <h2 id="merge-action">Combine</h2>
            </div>
            {controls}
          </section>
        ) : (
          <section className="preview-panel" aria-labelledby="merge-preview">
            <div className="preview-heading">
              <div>
                <h2 id="merge-preview">PDF preview</h2>
                <p>
                  {viewResult && result
                    ? `Merged result · ${result.pageCount} pages`
                    : previewName
                      ? previewName
                      : 'Select a file to inspect its pages.'}
                </p>
              </div>
              <div className="preview-toolbar">
                <Button
                  variant="quiet"
                  className="file-order-button"
                  aria-label="Previous page"
                  disabled={safePage === 0}
                  onClick={() => setPageIndex(safePage - 1)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </Button>
                <p className="preview-page-count">
                  {stageUrls.length === 0 ? 'Page' : `Page ${safePage + 1} of ${stageUrls.length}`}
                </p>
                <Button
                  variant="quiet"
                  className="file-order-button"
                  aria-label="Next page"
                  disabled={stageUrls.length === 0 || safePage >= stageUrls.length - 1}
                  onClick={() => setPageIndex(safePage + 1)}
                >
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
                <label className="preview-zoom">
                  Zoom
                  <select
                    aria-label="Preview zoom"
                    value={zoom}
                    onChange={(event) =>
                      setZoom(event.target.value as 'fit' | '100' | '150' | '200')
                    }
                  >
                    <option value="fit">Fit</option>
                    <option value="100">100%</option>
                    <option value="150">150%</option>
                    <option value="200">200%</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="preview-stage">
              <div className="preview-rail" role="group" aria-label="Pages">
                {stageUrls.map((url, index) => (
                  <button
                    key={url}
                    type="button"
                    className={`preview-rail-page ${index === safePage ? 'is-current' : ''}`}
                    aria-label={`Page ${index + 1}`}
                    aria-current={index === safePage}
                    onClick={() => setPageIndex(index)}
                  >
                    <img src={url} alt="" />
                  </button>
                ))}
              </div>
              <div className="preview-sheet" data-zoom={zoom}>
                {activePage ? (
                  <img
                    src={activePage}
                    alt={`Page ${safePage + 1} of ${previewName}`}
                    style={zoom === 'fit' ? undefined : { width: `${zoom}%` }}
                  />
                ) : (
                  <p className="preview-waiting" role="status">
                    {selected?.problem
                      ? 'This PDF cannot be previewed.'
                      : previewPending
                        ? 'Preparing the page preview.'
                        : 'Preview unavailable. Merging and downloading still work. Preview requires browser canvas support and the PDF Studio download when offline.'}
                  </p>
                )}
              </div>
            </div>
            <p className="preview-caption">
              Read-only page preview. Original files stay on this device.
              {!previewPending &&
              stageUrls.length > 0 &&
              (viewResult ? (result?.pageCount ?? 0) : (selected?.pageCount ?? 0)) >
                stageUrls.length
                ? ` Showing the first ${stageUrls.length} pages.`
                : ''}
            </p>
          </section>
        )}
      </div>
      {files.length > 0 ? (
        <section className="merge-action-bar" aria-label="Merge actions">
          {controls}
          <SaveLocalFiles files={files.map((item) => item.file)} disabled={running || reading} />
        </section>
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
