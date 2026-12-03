'use client';
import { ResultPreview } from '@/components/page-strip';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { createMergeRunner, JobError, type OutputHandle } from '@kitolune/processing-core';
import { isJpegBytes, isPngBytes } from '@kitolune/pdf-engine/signature';
import { extractPageText } from '@/lib/page-preview';
import {
  keywords,
  pagesToDocx,
  pagesToHtml,
  paragraphs,
  summarize,
  type PageText,
} from '@/lib/document-formats';
import { createMergeWorker } from '@/lib/merge-worker';
import { PdfToImagesTool } from './pdf-to-images-tool';
import { PdfThumbnail } from './pdf-thumbnail';

function useRunner() {
  const [runner] = useState(() => createMergeRunner(createMergeWorker));
  useEffect(() => () => runner.dispose(), [runner]);
  return runner;
}

export function RepackTool({
  kind,
  action,
  limitations,
}: {
  kind: 'repack' | 'repair';
  action: string;
  limitations: string[];
}) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState('Choose one PDF.');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const outputHandle = useRef<OutputHandle | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
      outputHandle.current?.revoke();
    },
    [],
  );
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="The file stays on this device."
        accept="application/pdf,.pdf"
        disabled={busy}
        onFiles={(files) => {
          outputHandle.current?.revoke();
          outputHandle.current = null;
          setFile(files[0] ?? null);
          setError(null);
          setUrl(null);
          setStatus(files[0] ? 'Ready on this device.' : 'Choose one PDF.');
        }}
      />
      {file ? <PdfThumbnail file={file} key={file.name + file.lastModified} /> : null}
      <p className="text-sm text-muted">
        {kind === 'repack'
          ? 'Supported JPEG photos are recompressed. Text, vectors, and page size stay. If the file would not get smaller, your original is kept.'
          : 'Repair saves a fresh copy. A broken download cannot be rebuilt from missing bytes.'}
      </p>
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">{status}</p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          {url ? (
            <>
              <ResultPreview
                url={url}
                name={kind === 'repack' ? 'kitolune-compressed.pdf' : 'kitolune-repaired.pdf'}
              />
              <a
                className="download-button"
                href={url}
                download={kind === 'repack' ? 'kitolune-compressed.pdf' : 'kitolune-repaired.pdf'}
              >
                Download PDF
              </a>
            </>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button
            disabled={!file || busy}
            onClick={() => {
              if (!file || controller.current) return;
              const abort = new AbortController();
              controller.current = abort;
              setBusy(true);
              setUrl(null);
              outputHandle.current?.revoke();
              outputHandle.current = null;
              void (async () => {
                setError(null);
                setStatus('Working on this device.');
                try {
                  const output = await runner.save(
                    kind,
                    [file],
                    { pages: 'all' },
                    {
                      signal: abort.signal,
                      onProgress() {},
                    },
                  );
                  if (kind === 'repack' && output.byteLength >= file.size) {
                    output.revoke();
                    setStatus(
                      `No size reduction found. Original: ${(file.size / 1024).toFixed(1)} KiB. Your original is unchanged.`,
                    );
                    return;
                  }
                  outputHandle.current = output;
                  setUrl(output.url);
                  setStatus(
                    `Was ${(file.size / 1024).toFixed(1)} KiB. Now ${(output.byteLength / 1024).toFixed(1)} KiB. Nothing downloads automatically.`,
                  );
                } catch (caught) {
                  if (abort.signal.aborted) setStatus('Cancelled. Your original is unchanged.');
                  else {
                    setError(
                      caught instanceof JobError
                        ? caught.safeMessage
                        : 'The PDF could not be saved.',
                    );
                    setStatus('No output was created. Your original is unchanged.');
                  }
                } finally {
                  controller.current = null;
                  setBusy(false);
                }
              })();
            }}
          >
            {action}
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => controller.current?.abort()}>
              Cancel processing
            </Button>
          ) : null}
        </div>
      </div>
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

const infoLabels = {
  title: 'Title',
  author: 'Author',
  subject: 'Subject',
  keywords: 'Keywords',
} as const;
const infoKeys = ['title', 'author', 'subject', 'keywords'] as const;
type InfoFields = Record<(typeof infoKeys)[number], string>;
const emptyInfo: InfoFields = { title: '', author: '', subject: '', keywords: '' };

export function InfoTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [fields, setFields] = useState<InfoFields>(emptyInfo);
  const original = useRef<InfoFields>(emptyInfo);
  const [status, setStatus] = useState('Choose one PDF.');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const saved = useRef<OutputHandle | null>(null);
  useEffect(
    () => () => {
      const controller = pending.current;
      pending.current = null;
      controller?.abort();
      saved.current?.revoke();
    },
    [],
  );

  async function open(files: File[]) {
    if (pending.current) return;
    const selected = files[0];
    if (files.length !== 1 || !selected?.size || selected.size > 32 * 1024 * 1024) {
      setError('Choose one nonempty PDF up to 32 MiB.');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    setStatus('Reading PDF information on this device…');
    try {
      const report = await runner.report('info-fields', selected, controller.signal);
      if (pending.current !== controller || controller.signal.aborted) return;
      const values = JSON.parse(report) as InfoFields;
      if (!values || infoKeys.some((key) => typeof values[key] !== 'string'))
        throw new Error('Invalid information fields.');
      saved.current?.revoke();
      saved.current = null;
      setUrl(null);
      original.current = values;
      setFields(values);
      setFile(selected);
      setStatus('Ready. Edit the fields, then save a new copy.');
    } catch (caught) {
      if (pending.current !== controller) return;
      setStatus(file ? 'The previous PDF is still open.' : 'Choose one PDF.');
      if (!controller.signal.aborted)
        setError(
          caught instanceof JobError
            ? caught.safeMessage
            : 'The PDF information could not be read.',
        );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function edit(key: keyof InfoFields, value: string) {
    saved.current?.revoke();
    saved.current = null;
    setUrl(null);
    setError(null);
    setFields((current) => ({ ...current, [key]: value }));
    setStatus('Ready. Edit the fields, then save a new copy.');
  }

  async function save() {
    if (!file || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    setStatus('Saving PDF information on this device…');
    saved.current?.revoke();
    saved.current = null;
    setUrl(null);
    try {
      const output = await runner.save(
        'props',
        [file],
        Object.fromEntries(
          infoKeys
            .filter((key) => fields[key] !== original.current[key])
            .map((key) => [key, fields[key]]),
        ),
        { signal: controller.signal, onProgress() {} },
      );
      if (pending.current !== controller || controller.signal.aborted) {
        output.revoke();
        return;
      }
      saved.current = output;
      setUrl(output.url);
      setStatus('Ready. Nothing downloads automatically.');
    } catch (caught) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setStatus('Cancelled. Your original is unchanged.');
      else {
        setError(caught instanceof JobError ? caught.safeMessage : 'The info could not be saved.');
        setStatus('Check the PDF and try again.');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="Info fields stay on this device."
        accept="application/pdf,.pdf"
        disabled={busy}
        onFiles={(files) => void open(files)}
      />
      {file ? <PdfThumbnail file={file} /> : null}
      {infoKeys.map((key) => (
        <label key={key} className="tool-option-field">
          {infoLabels[key]}
          <input
            disabled={!file || busy}
            value={fields[key]}
            maxLength={200}
            onChange={(event) => edit(key, event.target.value)}
          />
        </label>
      ))}
      <Button disabled={!file || busy} onClick={() => void save()}>
        Save info
      </Button>
      {busy ? (
        <Button variant="danger" onClick={() => pending.current?.abort()}>
          Cancel
        </Button>
      ) : null}
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <>
          <ResultPreview url={url} name={'kitolune-info.pdf'} />
          <a className="download-button" href={url} download="kitolune-info.pdf">
            Download PDF
          </a>
        </>
      ) : null}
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

type ExportFormat = 'markdown' | 'html' | 'docx' | 'summary';
const exportFormats: Record<
  ExportFormat,
  { description: string; download: string; name: string; mime: string }
> = {
  markdown: {
    description: 'The text layer is turned into Markdown.',
    download: 'Download Markdown',
    name: 'kitolune-notes.md',
    mime: 'text/markdown',
  },
  html: {
    description: 'The text layer becomes a clean, readable HTML page.',
    download: 'Download HTML',
    name: 'kitolune-document.html',
    mime: 'text/html',
  },
  docx: {
    description: 'The text layer becomes an editable Word document.',
    download: 'Download Word document',
    name: 'kitolune-document.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  summary: {
    description: 'The key sentences are picked from the text layer on this device.',
    download: 'Download summary',
    name: 'kitolune-summary.txt',
    mime: 'text/plain',
  },
};

export function PdfTextExportTool({
  format,
  limitations,
}: {
  format: ExportFormat;
  limitations: string[];
}) {
  const runner = useRunner();
  const info = exportFormats[format];
  const [pages, setPages] = useState<PageText[] | null>(null);
  const [title, setTitle] = useState('Document');
  const [length, setLength] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const allText = pages?.map((page) => page.text).join('\n\n') ?? '';
  const readable = Boolean(allText.trim());
  const preview = !pages
    ? ''
    : format === 'summary'
      ? readable
        ? [
            ...summarize(allText, length).map((sentence) => `• ${sentence}`),
            '',
            `Key terms: ${keywords(allText).join(', ') || 'none found'}`,
          ].join('\n')
        : ''
      : format === 'markdown'
        ? pages
            .map(({ page, text }) => `## Page ${page}\n\n${text.trim() || '_No text layer._'}`)
            .join('\n\n')
        : pages
            .map(
              ({ page, text }) =>
                `Page ${page}\n${paragraphs(text).join('\n\n') || '(no text layer)'}`,
            )
            .join('\n\n');

  useEffect(() => {
    if (!pages || !readable) {
      setUrl(null);
      return;
    }
    const body =
      format === 'docx'
        ? pagesToDocx(pages, title)
        : format === 'html'
          ? pagesToHtml(pages, title)
          : preview;
    const next = URL.createObjectURL(new Blob([body as BlobPart], { type: info.mime }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [pages, readable, format, title, preview, info.mime]);

  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description={info.description}
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          const selected = files[0];
          if (!selected) return;
          void (async () => {
            setError(null);
            setPages(null);
            setBusy(true);
            try {
              const signal = new AbortController().signal;
              const [inspected] = await runner.inspect([selected], signal);
              if (!inspected?.ok) {
                setError(inspected?.safeMessage ?? 'This PDF could not be read.');
                return;
              }
              const indexes = Array.from(
                { length: Math.min(40, inspected.pageCount) },
                (_, index) => index,
              );
              const lines = await extractPageText(selected, indexes, signal);
              if (!lines) {
                setError('This browser could not read the text layer.');
                return;
              }
              const read = lines.map((text, index) => ({ page: index + 1, text }));
              if (!read.some((page) => page.text.trim()))
                setError('This PDF has no text layer. It may be a scan, which needs OCR first.');
              setTitle(selected.name.replace(/\.pdf$/i, '') || 'Document');
              setPages(read);
            } finally {
              setBusy(false);
            }
          })();
        }}
      />
      {busy ? <p role="status">Reading the PDF on this device…</p> : null}
      {format === 'summary' && pages && readable ? (
        <label className="tool-option-field">
          Sentences in the summary
          <select value={length} onChange={(event) => setLength(Number(event.target.value))}>
            {[3, 5, 8, 12].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {preview ? (
        <pre className="text-preview" tabIndex={0}>
          {preview}
        </pre>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <>
          <ResultPreview url={url} name={info.name} />
          <a className="download-button" href={url} download={info.name}>
            {info.download}
          </a>
        </>
      ) : null}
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

export function ImagePdfTool({
  accept,
  label,
  limitations,
  webp = false,
}: {
  accept: string;
  label: string;
  limitations: string[];
  webp?: boolean;
}) {
  const runner = useRunner();
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState(label);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function asPng(file: File): Promise<File> {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('This browser could not read that image.');
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.png', { type: 'image/png' });
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        label={label}
        description="Images stay on this device."
        accept={accept}
        multiple
        onFiles={(incoming) => {
          setFiles(incoming);
          setUrl(null);
          setStatus(`${incoming.length} image${incoming.length === 1 ? '' : 's'} ready.`);
        }}
      />
      {files[0] ? (
        <img className="bench-preview" alt="" src={URL.createObjectURL(files[0])} />
      ) : null}
      <Button
        disabled={files.length === 0}
        onClick={() => {
          void (async () => {
            setError(null);
            try {
              const prepared = [];
              for (const file of files) {
                if (webp) prepared.push(await asPng(file));
                else if (
                  isPngBytes(new Uint8Array(await file.slice(0, 8).arrayBuffer())) ||
                  isJpegBytes(new Uint8Array(await file.slice(0, 3).arrayBuffer()))
                )
                  prepared.push(file);
                else throw new Error('Choose a PNG or JPEG.');
              }
              const output = await runner.save(
                'images',
                prepared,
                { margin: 0, pageSize: 'fit', fit: 'original', orientation: 'auto' },
                { signal: new AbortController().signal, onProgress() {} },
              );
              setUrl(output.url);
              setStatus(
                `Ready: ${output.pageCount} ${output.pageCount === 1 ? 'page' : 'pages'}. Nothing downloads automatically.`,
              );
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'The PDF could not be created.');
            }
          })();
        }}
      >
        Create PDF
      </Button>
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <>
          <ResultPreview url={url} name={'kitolune-images.pdf'} />
          <a className="download-button" href={url} download="kitolune-images.pdf">
            Download PDF
          </a>
        </>
      ) : null}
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

export function FormatImagesTool({
  limitations,
  initialFormat,
}: {
  limitations: string[];
  initialFormat: 'image/png' | 'image/jpeg';
}) {
  return <PdfToImagesTool limitations={limitations} initialFormat={initialFormat} />;
}
