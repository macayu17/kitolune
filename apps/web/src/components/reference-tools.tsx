'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { createMergeRunner, JobError, type OutputHandle } from '@kitolune/processing-core';
import { isJpegBytes, isPngBytes } from '@kitolune/pdf-engine/signature';
import { extractPageText } from '@/lib/page-preview';
import { createMergeWorker } from '@/lib/merge-worker';
import { PdfToImagesTool } from './pdf-to-images-tool';
import { TextPagePreview } from './adjust-preview';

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
      {file ? (
        <p className="tool-file-info">
          <span className="file-name">{file.name}</span>
          <span className="file-meta">{(file.size / 1024).toFixed(1)} KiB</span>
        </p>
      ) : null}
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
            <a
              className="download-button"
              href={url}
              download={kind === 'repack' ? 'kitolune-compressed.pdf' : 'kitolune-repaired.pdf'}
            >
              Download PDF
            </a>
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

export function InfoTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [status, setStatus] = useState('Choose one PDF.');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="Info fields stay on this device."
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setUrl(null);
        }}
      />
      {(['Title', 'Author', 'Subject', 'Keywords'] as const).map((label) => {
        const value =
          label === 'Title'
            ? title
            : label === 'Author'
              ? author
              : label === 'Subject'
                ? subject
                : keywords;
        const set =
          label === 'Title'
            ? setTitle
            : label === 'Author'
              ? setAuthor
              : label === 'Subject'
                ? setSubject
                : setKeywords;
        return (
          <label key={label} className="tool-option-field">
            {label}
            <input value={value} maxLength={200} onChange={(event) => set(event.target.value)} />
          </label>
        );
      })}
      <pre className="text-preview">
        {[
          `Title: ${title || 'None'}`,
          `Author: ${author || 'None'}`,
          `Subject: ${subject || 'None'}`,
          `Keywords: ${keywords || 'None'}`,
        ].join('\n')}
      </pre>
      <Button
        disabled={!file}
        onClick={() => {
          if (!file) return;
          void (async () => {
            try {
              const output = await runner.save(
                'props',
                [file],
                { title, author, subject, keywords },
                { signal: new AbortController().signal, onProgress() {} },
              );
              setUrl(output.url);
              setStatus('Ready. Nothing downloads automatically.');
            } catch (caught) {
              setError(
                caught instanceof JobError ? caught.safeMessage : 'The info could not be saved.',
              );
            }
          })();
        }}
      >
        Save info
      </Button>
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <a className="download-button" href={url} download="kitolune-info.pdf">
          Download PDF
        </a>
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

export function MarkdownTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="The text layer is turned into Markdown."
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          const selected = files[0];
          if (!selected) return;
          void (async () => {
            setError(null);
            const signal = new AbortController().signal;
            const [inspected] = await runner.inspect([selected], signal);
            if (!inspected?.ok) {
              setError(inspected?.safeMessage ?? 'This PDF could not be read.');
              return;
            }
            const pages = Array.from(
              { length: Math.min(40, inspected.pageCount) },
              (_, index) => index,
            );
            const lines = await extractPageText(selected, pages, signal);
            if (!lines) {
              setError('This browser could not read the text layer.');
              return;
            }
            setText(
              lines
                .map(
                  (line, index) => `## Page ${index + 1}\n\n${line.trim() || '_No text layer._'}`,
                )
                .join('\n\n'),
            );
          })();
        }}
      />
      {text ? (
        <pre className="text-preview" tabIndex={0}>
          {text}
        </pre>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {text ? (
        <a
          className="download-button"
          href={URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))}
          download="kitolune-notes.md"
        >
          Download Markdown
        </a>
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
              setStatus(`Ready: ${output.pageCount} pages. Nothing downloads automatically.`);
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
        <a className="download-button" href={url} download="kitolune-images.pdf">
          Download PDF
        </a>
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

export function InvoiceTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [title, setTitle] = useState('Invoice');
  const [body, setBody] = useState('Design\t120\nHosting\t40');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <label className="tool-option-field">
        Title
        <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label className="tool-option-field">
        Lines
        <textarea rows={8} value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      <TextPagePreview text={`${title}\n\n${body}`} />
      <Button
        onClick={() => {
          void (async () => {
            setError(null);
            try {
              const output = await runner.save(
                'invoice',
                [],
                { title, body },
                { signal: new AbortController().signal, onProgress() {} },
              );
              setUrl(output.url);
            } catch (caught) {
              setError(
                caught instanceof JobError ? caught.safeMessage : 'The invoice could not be saved.',
              );
            }
          })();
        }}
      >
        Create invoice
      </Button>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <a className="download-button" href={url} download="kitolune-invoice.pdf">
          Download PDF
        </a>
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
