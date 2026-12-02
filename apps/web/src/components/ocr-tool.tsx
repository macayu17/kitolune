'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { FileDropzone } from '@/components/local-file-drop';
import { renderPageImages } from '@/lib/page-preview';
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

const MAX_PAGES = 20;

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
  const engine = useRef<Worker | null>(null);
  const cancelled = useRef(false);
  useEffect(() => () => void engine.current?.terminate(), []);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  async function run() {
    if (!file) return;
    cancelled.current = false;
    setBusy(true);
    setError(null);
    setText('');
    setUrl(null);
    setConfidence(null);
    try {
      engine.current ??= await startEngine(setStatus);
      const images: Array<{ label: string; image: Blob | File }> = [];
      if (kind === 'image') images.push({ label: '', image: file });
      else {
        const { createMergeRunner } = await import('@kitolune/processing-core');
        const { createMergeWorker } = await import('@/lib/merge-worker');
        const runner = createMergeRunner(createMergeWorker);
        try {
          const [inspected] = await runner.inspect([file], new AbortController().signal);
          if (!inspected?.ok)
            throw new Error(inspected?.safeMessage ?? 'This PDF could not be read.');
          const count = Math.min(MAX_PAGES, inspected.pageCount);
          for (let index = 0; index < count && !cancelled.current; index += 1) {
            setStatus(`Rendering page ${index + 1} of ${count}…`);
            const [page] =
              (await renderPageImages(file, {
                pages: [index],
                dpi: 300,
                format: 'image/png',
                transparent: false,
                signal: new AbortController().signal,
              })) ?? [];
            if (!page) throw new Error('This browser could not render the PDF pages.');
            images.push({ label: `Page ${index + 1}`, image: page.blob });
          }
        } finally {
          runner.dispose();
        }
      }
      const parts: string[] = [];
      const scores: number[] = [];
      for (const [index, { label, image }] of images.entries()) {
        if (cancelled.current) throw new Error('OCR cancelled.');
        if (images.length > 1) setStatus(`Reading page ${index + 1} of ${images.length}…`);
        const { data } = await engine.current.recognize(image);
        scores.push(data.confidence);
        parts.push(label ? `${label}\n${data.text.trim() || '(no text found)'}` : data.text.trim());
      }
      const output = parts.join('\n\n').trim();
      if (!output) throw new Error('No text was found. Try a sharper, straighter image.');
      setText(output);
      setConfidence(Math.round(scores.reduce((a, b) => a + b, 0) / scores.length));
      setUrl(URL.createObjectURL(new Blob([output], { type: 'text/plain;charset=utf-8' })));
      setStatus('Ready. Nothing downloads automatically.');
    } catch (caught) {
      setStatus('Stopped.');
      setError(caught instanceof Error ? caught.message : 'OCR failed in this browser.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        label={kind === 'pdf' ? 'Choose a scanned PDF' : 'Choose an image'}
        description="The text is recognized on this device. Nothing is uploaded."
        accept={
          kind === 'pdf' ? 'application/pdf,.pdf' : 'image/png,image/jpeg,image/webp,image/bmp'
        }
        sampleFile={kind === 'pdf' ? 'sample-scan.pdf' : 'sample-scan.jpg'}
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setText('');
          setUrl(null);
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
            <Button
              variant="danger"
              onClick={() => {
                cancelled.current = true;
                void engine.current?.terminate();
                engine.current = null;
              }}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      {text ? (
        <>
          <p className="text-sm text-muted">
            Average confidence {confidence}%. Check names and numbers before you rely on them.
          </p>
          <pre className="text-preview" tabIndex={0}>
            {text}
          </pre>
          <div className="result-toolbar">
            <button type="button" onClick={() => void navigator.clipboard.writeText(text)}>
              Copy text
            </button>
          </div>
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
