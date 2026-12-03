'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@kitolune/ui';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import type { MergeRunner, OcrLayerOptions } from '@kitolune/processing-core';
import { FileDropzone } from '@/components/local-file-drop';
import { extractPageText, renderPageImages } from '@/lib/page-preview';
import { stageWorkspaceFiles } from '@/lib/workspace-files';
import { INTAKE_LIMIT } from '@/lib/file-discovery';
import type { createWorker as createWorkerType } from 'tesseract.js';

type Worker = Awaited<ReturnType<typeof createWorkerType>>;

// Every engine file is served by this site: the library's CDN defaults are never used,
// and the page CSP (connect-src 'self') would block them anyway.
async function startEngine(onProgress: (text: string) => void): Promise<Worker> {
  const { createWorker, OEM } = await import('tesseract.js');
  return createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr/core',
    langPath: '/ocr/lang',
    gzip: true,
    workerBlobURL: false,
    logger: (message) => {
      if (message.status === 'recognizing text')
        onProgress(`Reading text… ${Math.round(message.progress * 100)}%`);
      else if (/loading|initializ/.test(message.status)) onProgress('Loading the OCR engine…');
    },
  });
}

const MAX_PAGES = MERGE_LIMITS.maxPages;
// Only the first pages keep a rendered preview; text and the searchable PDF cover every page.
const PREVIEW_PAGES = 20;
const DPI = 300;

/** Parallel OCR workers: each holds its own engine (~100 MB), so stay modest on small devices. */
function workerCount(pages: number): number {
  const cores = navigator.hardwareConcurrency || 2;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const limit =
    memory !== undefined && memory <= 4 ? 1 : Math.min(3, Math.max(1, Math.floor(cores / 2)));
  return Math.max(1, Math.min(limit, pages));
}

function remaining(seconds: number): string {
  if (seconds < 90) return 'under 2 minutes left';
  return `about ${Math.round(seconds / 60)} minutes left`;
}

type Box = { x0: number; y0: number; x1: number; y1: number };
type OcrPage = {
  pageNumber?: number;
  url: string;
  width: number;
  height: number;
  lines: { text: string; bbox: Box }[];
};

// Terminating Tesseract can leave its pending recognition promise unresolved.
async function untilCancelled<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  let stop: () => void = () => undefined;
  const cancelled = new Promise<never>((_, reject) => {
    stop = () => reject(new DOMException('OCR cancelled.', 'AbortError'));
    signal.addEventListener('abort', stop, { once: true });
    if (signal.aborted) stop();
  });
  try {
    return await Promise.race([work, cancelled]);
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

/** The page as an image, with the recognized lines laid over it as invisible, selectable text. */
function OcrPageView({ page, label }: { page: OcrPage; label: string }) {
  return (
    <figure className="ocr-page">
      <img src={page.url} alt={label} width={page.width} height={page.height} />
      <div className="ocr-text-layer" role="group" aria-label={`Recognized text, ${label}`}>
        {page.lines.map(({ text, bbox }, index) => {
          const lineWidth = ((bbox.x1 - bbox.x0) / page.width) * 100;
          const fontSize = ((bbox.y1 - bbox.y0) / page.width) * 100;
          return (
            <span
              key={index}
              style={{
                left: `${(bbox.x0 / page.width) * 100}%`,
                top: `${(bbox.y0 / page.height) * 100}%`,
                fontSize: `${fontSize}cqw`,
                letterSpacing: `calc(${lineWidth / Array.from(text).length}cqw - 1ch)`,
              }}
            >
              {text}
            </span>
          );
        })}
      </div>
    </figure>
  );
}

export function OcrTool({ kind, limitations }: { kind: 'image' | 'pdf'; limitations: string[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(
    kind === 'pdf' ? 'Choose a scanned PDF.' : 'Choose a photo or screenshot with text.',
  );
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const router = useRouter();
  const [searchablePdf, setSearchablePdf] = useState<{ file: File; url: string } | null>(null);
  const [pages, setPages] = useState<OcrPage[]>([]);
  const [pageTotal, setPageTotal] = useState(0);
  const [view, setView] = useState<'page' | 'text'>('page');
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      const controller = active.current;
      active.current = null;
      controller?.abort();
    },
    [],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  useEffect(
    () => () => void (searchablePdf && URL.revokeObjectURL(searchablePdf.url)),
    [searchablePdf],
  );
  useEffect(() => () => pages.forEach((page) => URL.revokeObjectURL(page.url)), [pages]);

  async function run() {
    if (!file || active.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setBusy(true);
    setError(null);
    setText('');
    setUrl(null);
    setSearchablePdf(null);
    setPages([]);
    setConfidence(null);
    const read: OcrPage[] = [];
    const engines: Worker[] = [];
    let committed = false;
    let runner: MergeRunner | undefined;
    try {
      const isPdf = kind === 'pdf';
      if (file.size > (isPdf ? MERGE_LIMITS.maxFileBytes : 50_000_000))
        throw new Error(isPdf ? 'Choose a PDF up to 32 MiB.' : 'Choose an image up to 50 MB.');
      let count = 1;
      if (isPdf) {
        const { createMergeRunner } = await import('@kitolune/processing-core');
        const { createMergeWorker } = await import('@/lib/merge-worker');
        runner = createMergeRunner(createMergeWorker);
        const [inspected] = await runner.inspect([file], signal);
        if (!inspected?.ok)
          throw new Error(inspected?.safeMessage ?? 'This PDF could not be read.');
        count = inspected.pageCount;
        if (count > MAX_PAGES)
          throw new Error(`Choose a PDF with up to ${MAX_PAGES.toLocaleString()} pages.`);
      }
      signal.throwIfAborted();
      const existing = isPdf
        ? await extractPageText(
            file,
            Array.from({ length: count }, (_, index) => index),
            signal,
          )
        : null;
      signal.throwIfAborted();
      if (isPdf && existing?.length !== count)
        throw new Error('This browser could not check the existing PDF text.');
      const nativeText = existing?.map((page) =>
        /[\p{L}\p{N}]/u.test(page) ? page.trim() : '',
      ) ?? [''];
      const needsOcr = nativeText.filter((page) => !page).length;
      const parallel = isPdf ? (needsOcr ? workerCount(needsOcr) : 0) : 1;
      for (let index = 0; index < parallel; index += 1) {
        const worker = await untilCancelled<Worker>(
          startEngine((message) => {
            if (!signal.aborted && count === 1) setStatus(message);
          }).then((worker) => {
            if (signal.aborted) void worker.terminate();
            return worker;
          }),
          signal,
        );
        engines.push(worker);
        if (isPdf)
          await untilCancelled(worker.setParameters({ user_defined_dpi: String(DPI) }), signal);
      }
      const texts: string[] = new Array<string>(count).fill('');
      const scores: number[] = [];
      const layers: OcrLayerOptions['pages'] = new Array(count);
      const previews: (OcrPage | undefined)[] = new Array(Math.min(count, PREVIEW_PAGES));
      let previewBytes = 0;
      let next = 0;
      let done = 0;
      const started = performance.now();
      const report = () => {
        if (signal.aborted || count === 1) return;
        const elapsed = (performance.now() - started) / 1000;
        const eta = done ? remaining((elapsed / done) * (count - done)) : 'estimating time';
        setStatus(`Reading page ${Math.min(done + 1, count)} of ${count}, ${eta}…`);
      };
      report();
      const readPage = async (worker: Worker | null, index: number) => {
        const knownText = nativeText[index];
        if (knownText) {
          texts[index] = knownText;
          layers[index] = { width: 1, height: 1, words: [] };
          if (index < PREVIEW_PAGES) {
            const result = await renderPageImages(file, {
              pages: [index],
              dpi: 72,
              format: 'image/png',
              transparent: false,
              signal,
            }).catch(() => null);
            const page = result?.[0];
            signal.throwIfAborted();
            if (page) {
              const view = {
                url: URL.createObjectURL(page.blob),
                width: page.width,
                height: page.height,
                pageNumber: index + 1,
                lines: [],
              };
              read.push(view);
              previews[index] = view;
            }
          }
          done += 1;
          report();
          return;
        }
        if (!worker) throw new Error('The OCR engine did not start.');
        let image: Blob = file;
        let width: number;
        let height: number;
        if (isPdf) {
          const [page] =
            (await renderPageImages(file, {
              pages: [index],
              dpi: DPI,
              format: 'image/png',
              transparent: false,
              signal,
            })) ?? [];
          signal.throwIfAborted();
          if (!page) throw new Error('This browser could not render the PDF pages.');
          ({ blob: image, width, height } = page);
        } else {
          const bitmap = await createImageBitmap(file);
          ({ width, height } = bitmap);
          bitmap.close();
        }
        const { data } = await untilCancelled(
          worker.recognize(image, {}, { text: true, blocks: true }),
          signal,
        );
        const lines = (data.blocks ?? []).flatMap((block) =>
          block.paragraphs.flatMap((paragraph) => paragraph.lines),
        );
        layers[index] = {
          width,
          height,
          words: lines.flatMap((line) =>
            line.words
              .map((word) => ({ text: word.text.trim(), ...word.bbox }))
              .filter((word) => word.text),
          ),
        };
        if (index < PREVIEW_PAGES) {
          previewBytes += image.size;
          if (previewBytes > MERGE_LIMITS.maxTotalBytes)
            throw new Error(
              'These pages exceed the 64 MiB preview limit. Split the PDF and try again.',
            );
          const preview: OcrPage = {
            pageNumber: index + 1,
            url: URL.createObjectURL(image),
            width,
            height,
            lines: lines
              .map((line) => ({ text: line.text.trim(), bbox: line.bbox }))
              .filter((line) => line.text),
          };
          read.push(preview);
          previews[index] = preview;
        }
        scores.push(data.confidence);
        texts[index] = data.text.trim();
        done += 1;
        report();
      };
      await Promise.all(
        (engines.length ? engines : [null]).map(async (worker) => {
          while (next < count) {
            signal.throwIfAborted();
            const index = next;
            next += 1;
            await readPage(worker, index);
          }
        }),
      );
      for (const worker of engines.splice(0)) void worker.terminate();
      if (!texts.some(Boolean))
        throw new Error('No text was found. Try a sharper, straighter image.');
      const output = (
        isPdf
          ? texts.map((pageText, index) => `Page ${index + 1}\n${pageText || '(no text found)'}`)
          : texts
      )
        .join('\n\n')
        .trim();
      let searchable: Blob | undefined = isPdf && !needsOcr ? file : undefined;
      let pdfProblem: string | null = null;
      if (isPdf && runner && needsOcr) {
        setStatus('Adding the text layer to your PDF…');
        try {
          const saved = await runner.save(
            'ocr-layer',
            [file],
            { pages: layers },
            {
              signal,
              onProgress: () => undefined,
            },
          );
          searchable = saved.blob;
          saved.revoke();
        } catch (caught) {
          signal.throwIfAborted();
          pdfProblem =
            caught instanceof Error
              ? `${caught.message} You can still download the text.`
              : 'The searchable PDF could not be saved. You can still download the text.';
        }
      }
      signal.throwIfAborted();
      setText(output);
      setPages(previews.filter((page): page is OcrPage => Boolean(page)));
      setPageTotal(count);
      committed = true;
      setView('page');
      setConfidence(
        scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      );
      setUrl(URL.createObjectURL(new Blob([output], { type: 'text/plain;charset=utf-8' })));
      if (searchable) {
        const name = `${file.name.replace(/\.pdf$/i, '')}-searchable.pdf`;
        const result = new File([searchable], name, { type: 'application/pdf' });
        setSearchablePdf({ file: result, url: URL.createObjectURL(result) });
      }
      setStatus(
        pdfProblem ??
          (isPdf && !needsOcr
            ? 'This PDF already has selectable text.'
            : 'Ready. Nothing downloads automatically.'),
      );
    } catch (caught) {
      if (active.current === controller) {
        setStatus(signal.aborted ? 'OCR cancelled.' : 'Stopped.');
        if (!signal.aborted)
          setError(caught instanceof Error ? caught.message : 'OCR failed in this browser.');
      }
    } finally {
      if (!committed) for (const page of read) URL.revokeObjectURL(page.url);
      for (const worker of engines) void worker.terminate();
      runner?.dispose();
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        disabled={busy}
        label={kind === 'pdf' ? 'Choose a scanned PDF' : 'Choose an image'}
        description="The text is recognized on this device. Nothing is uploaded."
        accept={
          kind === 'pdf' ? 'application/pdf,.pdf' : 'image/png,image/jpeg,image/webp,image/bmp'
        }
        sampleFile={kind === 'pdf' ? 'sample-scan.pdf' : 'sample-scan.jpg'}
        onFiles={(files) => {
          if (active.current) return;
          setFile(files[0] ?? null);
          setText('');
          setUrl(null);
          setSearchablePdf(null);
          setPages([]);
          setError(null);
          setStatus(files[0] ? `Select Recognize text to read ${files[0].name}.` : status);
        }}
      />
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">{status}</p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={!file || busy} onClick={() => void run()}>
            Recognize text
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => active.current?.abort()}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      {text ? (
        <>
          {confidence !== null ? (
            <p className="text-sm text-muted">
              Average OCR confidence {confidence}%. Check names and numbers.
            </p>
          ) : null}
          <div className="result-toolbar ocr-toolbar">
            <div role="tablist" aria-label="How to show the result" className="segmented">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'page'}
                onClick={() => setView('page')}
              >
                On the page
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'text'}
                onClick={() => setView('text')}
              >
                Plain text
              </button>
            </div>
            <button type="button" onClick={() => void navigator.clipboard.writeText(text)}>
              Copy all text
            </button>
          </div>
          {view === 'page' && pages.length ? (
            <>
              <p className="text-sm text-muted">
                {pageTotal > pages.length
                  ? `Showing the first ${pages.length} of ${pageTotal} pages. The text and searchable PDF include every page.`
                  : 'Drag over recognized words to select them. Use Plain text for existing PDF text.'}
              </p>
              <div className="ocr-pages">
                {pages.map((page, index) => (
                  <OcrPageView
                    key={page.url}
                    page={page}
                    label={kind === 'pdf' ? `Page ${page.pageNumber ?? index + 1}` : 'Your image'}
                  />
                ))}
              </div>
            </>
          ) : (
            <pre className="text-preview" tabIndex={0}>
              {text}
            </pre>
          )}
        </>
      ) : null}
      {url ? (
        <a
          className="download-button"
          href={url}
          download={`${file?.name.replace(/\.[^.]+$/, '') ?? 'ocr'}-text.txt`}
        >
          Download text
        </a>
      ) : null}
      {searchablePdf ? (
        <div className="flex flex-wrap items-center gap-2">
          <a
            className="download-button"
            href={searchablePdf.url}
            download={searchablePdf.file.name}
          >
            Download searchable PDF
          </a>
          {searchablePdf.file.size <= INTAKE_LIMIT ? (
            <Button
              variant="quiet"
              onClick={() => {
                stageWorkspaceFiles([searchablePdf.file], '/pdf/studio/');
                router.push('/pdf/studio/');
              }}
            >
              Open in PDF Studio
            </Button>
          ) : null}
        </div>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>
          <a href="/ocr/THIRD_PARTY.txt">OCR engine and model licenses</a>
        </p>
      </details>
    </section>
  );
}
