'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { createMergeRunner, type MergeRunner } from '@kitolune/processing-core';
import { FileDropzone } from '@/components/local-file-drop';
import { PageStrip } from '@/components/page-strip';
import { createMergeWorker } from '@/lib/merge-worker';
import { extractPageText, renderPageImages } from '@/lib/page-preview';
import {
  cleanScan,
  formatBytes,
  highestQualityUnder,
  placeImage,
  uploadRules,
  type UploadRule,
} from '@/lib/size-target';

const IMAGES_PER_BATCH = 20; // the PDF worker builds at most 20 images into one PDF
const EDGES = [2000, 1600, 1280, 1000, 800, 640];

type Result = { blob: Blob; url: string; name: string; pages?: number };

function useRunner() {
  const runner = useRef<MergeRunner | null>(null);
  useEffect(() => {
    runner.current = createMergeRunner(createMergeWorker);
    return () => runner.current?.dispose();
  }, []);
  return runner;
}

function useResult() {
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);
  return [
    result,
    (blob: Blob | null, name = '', pages?: number) =>
      setResult(blob ? { blob, url: URL.createObjectURL(blob), name, pages } : null),
  ] as const;
}

const jpeg = (canvas: OffscreenCanvas, quality: number) =>
  canvas.convertToBlob({ type: 'image/jpeg', quality });

/** Draw an image at a shrinking size until a JPEG of it fits `budget` bytes. */
async function pageJpeg(
  source: ImageBitmap,
  budget: number,
  clean: boolean,
  degrees = 0,
): Promise<Blob> {
  const angle = (degrees * Math.PI) / 180;
  const width =
    Math.abs(Math.cos(angle)) * source.width + Math.abs(Math.sin(angle)) * source.height;
  const height =
    Math.abs(Math.sin(angle)) * source.width + Math.abs(Math.cos(angle)) * source.height;
  let last: Blob | null = null;
  for (const edge of EDGES) {
    const scale = Math.min(1, edge / Math.max(width, height));
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.ceil(width * scale)),
      Math.max(1, Math.ceil(height * scale)),
    );
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(angle);
    context.drawImage(
      source,
      (-source.width * scale) / 2,
      (-source.height * scale) / 2,
      source.width * scale,
      source.height * scale,
    );
    if (clean) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      cleanScan(pixels.data);
      context.putImageData(pixels, 0, 0);
    }
    const quality = await highestQualityUnder(async (q) => (await jpeg(canvas, q)).size, budget);
    if (quality !== null) return jpeg(canvas, quality);
    last = await jpeg(canvas, 0.3);
  }
  return last!;
}

/** Build an A4 PDF from JPEG pages, 20 at a time, then join the parts. */
async function jpegsToPdf(runner: MergeRunner, pages: Blob[], signal: AbortSignal): Promise<Blob> {
  const handlers = { signal, onProgress: () => undefined };
  const parts: File[] = [];
  for (let start = 0; start < pages.length; start += IMAGES_PER_BATCH) {
    const files = pages
      .slice(start, start + IMAGES_PER_BATCH)
      .map(
        (blob, index) => new File([blob], `page-${start + index + 1}.jpg`, { type: 'image/jpeg' }),
      );
    const output = await runner.save(
      'images',
      files,
      { pageSize: 'a4', margin: 18, fit: 'contain', orientation: 'auto' },
      handlers,
    );
    parts.push(
      new File([output.blob], `part-${parts.length + 1}.pdf`, { type: 'application/pdf' }),
    );
    output.revoke();
  }
  if (parts.length === 1) return parts[0]!;
  const merged = await runner.merge(parts, handlers);
  const blob = merged.blob;
  merged.revoke();
  return blob;
}

function SizeVerdict({ bytes, limit }: { bytes: number; limit: number }) {
  const fits = bytes <= limit;
  return (
    <p className={fits ? 'size-verdict size-verdict-ok' : 'size-verdict size-verdict-bad'}>
      {fits ? '✓' : '✕'} {formatBytes(bytes)} {fits ? 'fits under' : 'is still over'}{' '}
      {formatBytes(limit)}
    </p>
  );
}

function Limits({ items }: { items: string[] }) {
  return (
    <details className="merge-notes">
      <summary>Limits</summary>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}

function MbField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      Size limit (MB)
      <input
        type="number"
        inputMode="decimal"
        min="0.01"
        max="50"
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/* ---------- Scans to PDF ---------- */

export function ScansToPdfTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [files, setFiles] = useState<File[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [angles, setAngles] = useState<Map<File, number>>(new Map());
  const [selected, setSelected] = useState(0);
  const active = useRef<AbortController | null>(null);
  const [clean, setClean] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [limitMb, setLimitMb] = useState('2');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Add photos of your pages, in order.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useResult();
  const limit = Math.max(0.01, Number(limitMb) || 2) * 1024 * 1024;

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setThumbs(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => () => active.current?.abort(), []);

  function add(added: File[]) {
    if (active.current || !added.length) return;
    setFiles((current) => [...current, ...added].slice(0, 100));
    setResult(null);
    setError(null);
    setStatus('Put the pages in order, then select Make PDF.');
  }

  const currentPage = Math.min(selected, Math.max(0, files.length - 1));
  const angle = angles.get(files[currentPage]!) ?? 0;

  function move(index: number, by: number) {
    const next = [...files];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    setFiles(next);
    setResult(null);
  }

  async function run() {
    if (active.current || !runner.current || !files.length) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const controller = new AbortController();
    active.current = controller;
    try {
      // Leave room for the PDF's own structure, about 2 KB a page.
      const budget = (limit * 0.96 - files.length * 2048) / files.length;
      const pages: Blob[] = [];
      for (const [index, file] of files.entries()) {
        controller.signal.throwIfAborted();
        setStatus(`Preparing page ${index + 1} of ${files.length}…`);
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(
          () => {
            throw new Error(`${file.name} could not be opened. Use a JPEG, PNG or WebP photo.`);
          },
        );
        try {
          pages.push(await pageJpeg(bitmap, budget, clean, angles.get(file)));
        } finally {
          bitmap.close();
        }
      }
      controller.signal.throwIfAborted();
      setStatus('Building the PDF…');
      let pdf = await jpegsToPdf(runner.current, pages, controller.signal);
      if (numbers) {
        const numbered = await runner.current.save(
          'number',
          [new File([pdf], 'scans.pdf', { type: 'application/pdf' })],
          { position: 'bottom-right', format: 'n', start: 1, pages: 'all' },
          { signal: controller.signal, onProgress: () => undefined },
        );
        pdf = numbered.blob;
        numbered.revoke();
      }
      controller.signal.throwIfAborted();
      setResult(pdf, 'scanned-pages.pdf', files.length);
      setStatus('Done. Check the pages below, then download.');
    } catch (caught) {
      setStatus(controller.signal.aborted ? 'Scan creation cancelled.' : 'Stopped.');
      if (!controller.signal.aborted)
        setError(caught instanceof Error ? caught.message : 'The PDF could not be made.');
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel kit-tool">
      <ol className="kit-steps">
        <li>Add photos of your pages</li>
        <li>Put them in order</li>
        <li>Make the PDF and check it</li>
      </ol>
      <FileDropzone
        label={files.length ? 'Add more pages' : 'Choose page photos'}
        description="Photos from your phone camera or gallery. Nothing is uploaded."
        accept="image/jpeg,image/png,image/webp"
        multiple
        sampleFile="sample-scan.jpg"
        disabled={busy}
        onFiles={add}
      />
      <label className="file-drop file-drop-action min-h-11 cursor-pointer">
        Take a page photo
        <input
          className="visually-hidden"
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          onChange={(event) => {
            add(Array.from(event.currentTarget.files ?? []));
            event.currentTarget.value = '';
          }}
        />
      </label>
      {files.length ? (
        <ol className="kit-pages" aria-label="Pages in order">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`}>
              {thumbs[index] ? (
                <img src={thumbs[index]} alt={`Page ${index + 1}: ${file.name}`} />
              ) : null}
              <span className="page-strip-number">{index + 1}</span>
              <div className="kit-page-actions">
                <button
                  type="button"
                  aria-label={`Move page ${index + 1} earlier`}
                  disabled={busy || !index}
                  onClick={() => move(index, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label={`Move page ${index + 1} later`}
                  disabled={busy || index === files.length - 1}
                  onClick={() => move(index, 1)}
                >
                  →
                </button>
                <button
                  type="button"
                  aria-label={`Remove page ${index + 1}`}
                  disabled={busy}
                  onClick={() => {
                    setFiles(files.filter((_, item) => item !== index));
                    setAngles((current) => {
                      const next = new Map(current);
                      next.delete(file);
                      return next;
                    });
                    setResult(null);
                  }}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {files.length ? (
        <details className="merge-notes">
          <summary>Straighten a photo</summary>
          <div className="space-y-3">
            <label className="tool-option-field">
              Page to straighten
              <select
                value={currentPage}
                disabled={busy}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                {files.map((file, index) => (
                  <option key={`${file.name}-${index}`} value={index}>
                    Page {index + 1}
                  </option>
                ))}
              </select>
            </label>
            <label className="tool-option-field">
              Correction angle ({angle}°)
              <input
                type="range"
                min="-15"
                max="15"
                step="0.5"
                value={angle}
                disabled={busy}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setAngles((current) => new Map(current).set(files[currentPage]!, next));
                  setResult(null);
                }}
              />
            </label>
            {thumbs[currentPage] ? (
              <div className="grid min-h-28 place-items-center overflow-hidden rounded-control border border-line p-4">
                <img
                  src={thumbs[currentPage]}
                  alt={`Straightening preview for page ${currentPage + 1}`}
                  className="max-h-52 max-w-full object-contain"
                  style={{ transform: `rotate(${angle}deg)` }}
                />
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
      <div className="tool-options">
        <label className="kit-check">
          <input
            type="checkbox"
            disabled={busy}
            checked={clean}
            onChange={(event) => setClean(event.target.checked)}
          />
          Make it look scanned (white paper, dark ink)
        </label>
        <label className="kit-check">
          <input
            type="checkbox"
            disabled={busy}
            checked={numbers}
            onChange={(event) => setNumbers(event.target.checked)}
          />
          Add page numbers
        </label>
        <MbField value={limitMb} onChange={setLimitMb} />
      </div>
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
          <Button disabled={!files.length || busy} onClick={() => void run()}>
            Make PDF
          </Button>
          {files.length && !busy ? (
            <Button
              variant="quiet"
              onClick={() => {
                setFiles([]);
                setAngles(new Map());
                setSelected(0);
                setResult(null);
              }}
            >
              Start over
            </Button>
          ) : null}
          {busy ? (
            <Button variant="danger" onClick={() => active.current?.abort()}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      {result ? (
        <div className="kit-result">
          <SizeVerdict bytes={result.blob.size} limit={limit} />
          <PageStrip
            file={result.blob}
            label="Your PDF. This is exactly what downloads."
            pageCount={result.pages}
          />
          <a className="download-button" href={result.url} download={result.name}>
            Download PDF ({formatBytes(result.blob.size)})
          </a>
        </div>
      ) : null}
      <Limits items={limitations} />
    </section>
  );
}

/* ---------- PDF under a size limit ---------- */

export function PdfSizeLimitTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [limitMb, setLimitMb] = useState('2');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Choose the PDF the portal refused.');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useResult();
  const limit = Math.max(0.01, Number(limitMb) || 2) * 1024 * 1024;

  async function run() {
    if (!runner.current || !file) return;
    setBusy(true);
    setError(null);
    setNote(null);
    setResult(null);
    const controller = new AbortController();
    const handlers = { signal: controller.signal, onProgress: () => undefined };
    try {
      if (file.size <= limit) {
        setResult(file, file.name);
        setNote('This file already fits, so it is unchanged.');
        setStatus('Done.');
        return;
      }
      // First the gentle way: recompress photos and keep the text selectable.
      setStatus('Recompressing photos…');
      const repacked = await runner.current.save('repack', [file], { pages: 'all' }, handlers);
      const gentle = repacked.blob;
      repacked.revoke();
      if (gentle.size <= limit) {
        setResult(gentle, file.name.replace(/\.pdf$/i, '') + '-small.pdf');
        setNote('Photos were recompressed. Text stays selectable.');
        setStatus('Done. Check the pages below, then download.');
        return;
      }
      // Otherwise turn each page into a picture sized to fit. Text is no longer selectable.
      const [inspected] = await runner.current.inspect([file], controller.signal);
      if (!inspected?.ok) throw new Error(inspected?.safeMessage ?? 'This PDF could not be read.');
      const count = inspected.pageCount;
      if (count > 200) throw new Error('Use a PDF of up to 200 pages.');
      const budget = (limit * 0.96 - count * 2048) / count;
      const pages: Blob[] = [];
      for (let index = 0; index < count; index += 1) {
        setStatus(`Shrinking page ${index + 1} of ${count}…`);
        const [image] =
          (await renderPageImages(file, {
            pages: [index],
            dpi: 150,
            format: 'image/png',
            transparent: false,
            signal: controller.signal,
          })) ?? [];
        if (!image) throw new Error('This browser could not draw the PDF pages.');
        const bitmap = await createImageBitmap(image.blob);
        pages.push(await pageJpeg(bitmap, budget, false));
        bitmap.close();
      }
      setStatus('Building the PDF…');
      const pdf = await jpegsToPdf(runner.current, pages, controller.signal);
      setResult(pdf, file.name.replace(/\.pdf$/i, '') + '-small.pdf', count);
      setNote(
        'To reach this size each page was saved as a picture on A4, so text can no longer be selected or searched. Check that it is still readable.',
      );
      setStatus('Done. Check the pages below, then download.');
    } catch (caught) {
      setStatus('Stopped.');
      setError(caught instanceof Error ? caught.message : 'The PDF could not be made smaller.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel kit-tool">
      <ol className="kit-steps">
        <li>Choose your PDF</li>
        <li>Type the portal&apos;s limit</li>
        <li>Check the pages, then download</li>
      </ol>
      <FileDropzone
        label="Choose a PDF"
        description="It is shrunk on this device. Nothing is uploaded."
        accept="application/pdf,.pdf"
        sampleFile="sample-scan.pdf"
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setResult(null);
          setNote(null);
          if (files[0]) setStatus(`${files[0].name} is ${formatBytes(files[0].size)}.`);
        }}
      />
      {file ? (
        <PageStrip file={file} label={`${file.name} · ${formatBytes(file.size)}`} compact />
      ) : null}
      <div className="tool-options">
        <MbField value={limitMb} onChange={setLimitMb} />
      </div>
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
            Make it fit
          </Button>
        </div>
      </div>
      {result ? (
        <div className="kit-result">
          <SizeVerdict bytes={result.blob.size} limit={limit} />
          {note ? <p className="text-sm text-muted">{note}</p> : null}
          <PageStrip
            file={result.blob}
            label="Your PDF. This is exactly what downloads."
            pageCount={result.pages}
          />
          <a className="download-button" href={result.url} download={result.name}>
            Download PDF ({formatBytes(result.blob.size)})
          </a>
        </div>
      ) : null}
      <Limits items={limitations} />
    </section>
  );
}

/* ---------- Slides to notes ---------- */

export function SlidesToNotesTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Choose lecture slides saved as PDF.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useResult();
  const [textUrl, setTextUrl] = useState<string | null>(null);
  useEffect(() => () => void (textUrl && URL.revokeObjectURL(textUrl)), [textUrl]);

  async function read(chosen: File) {
    if (!runner.current) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const controller = new AbortController();
    try {
      setStatus('Reading the slides…');
      const [inspected] = await runner.current.inspect([chosen], controller.signal);
      if (!inspected?.ok) throw new Error(inspected?.safeMessage ?? 'This PDF could not be read.');
      const count = Math.min(inspected.pageCount, 300);
      const texts = await extractPageText(
        chosen,
        Array.from({ length: count }, (_, i) => i),
        controller.signal,
      );
      if (!texts) throw new Error('This browser could not read the slide text.');
      const body = texts
        .map((text, index) => {
          const lines = text
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
          return `Slide ${index + 1}\n${lines.length ? lines.map((line) => `• ${line}`).join('\n') : '(no text on this slide)'}`;
        })
        .join('\n\n');
      if (!texts.some((text) => text.trim()))
        throw new Error('These slides have no text layer (they are pictures). Run OCR PDF first.');
      setNotes(body);
      setStatus('Edit your notes below, then make the PDF.');
    } catch (caught) {
      setStatus('Stopped.');
      setError(caught instanceof Error ? caught.message : 'The slides could not be read.');
    } finally {
      setBusy(false);
    }
  }

  async function makePdf() {
    if (!runner.current || !notes.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const output = await runner.current.save(
        'text',
        [],
        { text: notes.slice(0, 20_000) },
        {
          signal: new AbortController().signal,
          onProgress: () => undefined,
        },
      );
      setResult(output.blob, `${file?.name.replace(/\.pdf$/i, '') ?? 'slides'}-notes.pdf`);
      output.revoke();
      setTextUrl(URL.createObjectURL(new Blob([notes], { type: 'text/plain;charset=utf-8' })));
      setStatus(
        notes.length > 20_000
          ? 'Done. The PDF holds the first 20,000 characters; the text file has everything.'
          : 'Done. Check the pages below, then download.',
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The notes PDF could not be made.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel kit-tool">
      <ol className="kit-steps">
        <li>Choose the slides PDF</li>
        <li>Edit the notes</li>
        <li>Download as PDF or text</li>
      </ol>
      <FileDropzone
        label="Choose slides (PDF)"
        description="Export PowerPoint or Google Slides as PDF first. Nothing is uploaded."
        accept="application/pdf,.pdf"
        sampleFile="sample.pdf"
        onFiles={(files) => {
          const chosen = files[0] ?? null;
          setFile(chosen);
          setNotes('');
          setResult(null);
          if (chosen) void read(chosen);
        }}
      />
      {file ? <PageStrip file={file} label="Your slides" compact /> : null}
      {notes ? (
        <label className="tool-option-field kit-notes">
          Your notes (edit anything)
          <textarea
            rows={14}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              setResult(null);
            }}
          />
        </label>
      ) : null}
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
          <Button disabled={!notes.trim() || busy} onClick={() => void makePdf()}>
            Make notes PDF
          </Button>
        </div>
      </div>
      {result ? (
        <div className="kit-result">
          <PageStrip file={result.blob} label="Your notes PDF. This is exactly what downloads." />
          <div className="kit-downloads">
            <a className="download-button" href={result.url} download={result.name}>
              Download PDF
            </a>
            {textUrl ? (
              <a
                className="download-button download-button-quiet"
                href={textUrl}
                download={result.name.replace(/\.pdf$/, '.txt')}
              >
                Download text
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
      <Limits items={limitations} />
    </section>
  );
}

/* ---------- Exam photo and signature ---------- */

async function fitUpload(file: File, rule: UploadRule): Promise<{ blob: Blob; scale: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('This image could not be opened. Use a JPEG, PNG or WebP.');
  });
  try {
    // Start at the rule's size; grow it only if the file must reach a minimum size.
    for (const scale of [1, 1.5, 2, 3]) {
      const canvas = new OffscreenCanvas(
        Math.round(rule.width * scale),
        Math.round(rule.height * scale),
      );
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      const box = placeImage(bitmap.width, bitmap.height, canvas.width, canvas.height, rule.fit);
      context.drawImage(bitmap, box.x, box.y, box.width, box.height);
      const max = rule.maxKb * 1024 - 512;
      const quality = await highestQualityUnder(
        async (q) => (await jpeg(canvas, q)).size,
        max,
        0.2,
        0.95,
      );
      if (quality === null)
        throw new Error('This image cannot get small enough. Try a simpler photo.');
      const blob = await jpeg(canvas, quality);
      if (blob.size >= rule.minKb * 1024) return { blob, scale };
    }
    throw new Error(`The file stays under ${rule.minKb} KB. Use a larger, sharper photo.`);
  } finally {
    bitmap.close();
  }
}

export function ExamPhotoTool({ limitations }: { limitations: string[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [ruleId, setRuleId] = useState(uploadRules[0]!.id);
  const [custom, setCustom] = useState({ width: '350', height: '450', minKb: '10', maxKb: '100' });
  const [fit, setFit] = useState<'cover' | 'contain' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useResult();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  const preset = uploadRules.find((rule) => rule.id === ruleId);
  const rule: UploadRule = preset
    ? { ...preset, fit: fit ?? preset.fit }
    : {
        id: 'custom',
        label: 'Custom',
        width: Math.min(4000, Math.max(20, Number(custom.width) || 350)),
        height: Math.min(4000, Math.max(20, Number(custom.height) || 450)),
        minKb: Math.max(0, Number(custom.minKb) || 0),
        maxKb: Math.max(2, Number(custom.maxKb) || 100),
        fit: fit ?? 'cover',
      };

  async function run(chosen = file, using = rule) {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      if (using.minKb >= using.maxKb)
        throw new Error('The minimum size must be below the maximum.');
      const { blob, scale } = await fitUpload(chosen, using);
      setSize({ width: Math.round(using.width * scale), height: Math.round(using.height * scale) });
      setResult(blob, `${chosen.name.replace(/\.[^.]+$/, '')}-${using.id}.jpg`);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof Error ? caught.message : 'The image could not be prepared.');
    } finally {
      setBusy(false);
    }
  }

  const ruleKey = JSON.stringify(rule);
  useEffect(() => {
    if (file) void run(file, JSON.parse(ruleKey) as UploadRule);
    // Re-run when the rule changes, so the preview always matches the chosen rule.
  }, [ruleKey]);

  const field = (key: keyof typeof custom, label: string) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        value={custom[key]}
        onChange={(event) => setCustom({ ...custom, [key]: event.target.value })}
      />
    </label>
  );

  return (
    <section className="tool-panel kit-tool">
      <ol className="kit-steps">
        <li>Choose your photo or signature</li>
        <li>Pick the form&apos;s rule</li>
        <li>Check the result, then download</li>
      </ol>
      <FileDropzone
        label="Choose a photo or signature"
        description="A clear photo on a plain background works best. Nothing is uploaded."
        accept="image/jpeg,image/png,image/webp"
        sampleFile="sample.jpg"
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setResult(null);
          if (files[0]) void run(files[0]);
        }}
      />
      <div className="tool-options">
        <label>
          Upload rule
          <select
            value={ruleId}
            onChange={(event) => {
              setRuleId(event.target.value);
              setFit(null);
              setResult(null);
            }}
          >
            {uploadRules.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
            <option value="custom">Custom: type the numbers from your form</option>
          </select>
        </label>
        <label>
          Framing
          <select
            value={rule.fit}
            onChange={(event) => {
              setFit(event.target.value as 'cover' | 'contain');
              setResult(null);
            }}
          >
            <option value="cover">Fill the frame (crop the edges)</option>
            <option value="contain">Show everything (white edges)</option>
          </select>
        </label>
        {ruleId === 'custom' ? (
          <>
            {field('width', 'Width (pixels)')}
            {field('height', 'Height (pixels)')}
            {field('minKb', 'Minimum KB')}
            {field('maxKb', 'Maximum KB')}
          </>
        ) : null}
      </div>
      <p className="text-sm text-muted">
        {rule.width} × {rule.height} px, JPEG, {rule.minKb ? `${rule.minKb}–` : 'up to '}
        {rule.maxKb} KB. {preset?.source ? `Source: ${preset.source}. ` : ''}Rules change every
        year, so check your form&apos;s current notice.
      </p>
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">
            {busy ? 'Preparing…' : file ? file.name : 'Choose an image to begin.'}
          </p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={!file || busy} onClick={() => void run()}>
            Make it fit
          </Button>
        </div>
      </div>
      {result && size ? (
        <div className="kit-result">
          <SizeVerdict bytes={result.blob.size} limit={rule.maxKb * 1024} />
          {rule.minKb ? (
            <p className="text-sm text-muted">
              Above the {rule.minKb} KB minimum. {size.width} × {size.height} px JPEG.
            </p>
          ) : (
            <p className="text-sm text-muted">
              {size.width} × {size.height} px JPEG.
            </p>
          )}
          <img
            className="kit-photo"
            src={result.url}
            alt="The prepared image, exactly as it downloads"
            width={size.width}
            height={size.height}
          />
          <a className="download-button" href={result.url} download={result.name}>
            Download JPEG ({formatBytes(result.blob.size)})
          </a>
        </div>
      ) : null}
      <Limits items={limitations} />
    </section>
  );
}
