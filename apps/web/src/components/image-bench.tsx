'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import { isJobError } from '@kitolune/processing-core';
import { Button } from '@kitolune/ui';
import { decodeBase64 } from '../lib/binary-codec';
import { runImageJob } from '../lib/image-job';
import {
  IMAGE_COUNT_LIMIT,
  IMAGE_FILE_LIMIT,
  assertImageCount,
  assertImageFile,
} from '../lib/image-guard';
import type { ImageFile, ImageOptions, ImageShot } from '../lib/image-render';
import { pixelEffects } from '../lib/pixel-effects';
import { createImageWorker, preloadLocalWorker } from '../lib/merge-worker';

type Preview = { name: string; url: string; type: string };

const limits = `Up to ${IMAGE_COUNT_LIMIT} images, 20 MiB each, 8192 pixels on an edge, and 16 million pixels.`;

export function ImageBench({ id, limitations }: { id: string; limitations: string[] }) {
  useEffect(() => preloadLocalWorker('image'), []);
  const [files, setFiles] = useState<File[]>([]);
  const [shots, setShots] = useState<Preview[]>([]);
  const [zip, setZip] = useState<Preview | null>(null);
  const [note, setNote] = useState('Choose an image.');
  const [error, setError] = useState<string | null>(null);
  const [base64, setBase64] = useState('');
  const [edge, setEdge] = useState('1200');
  const [text, setText] = useState('Draft');
  const [color, setColor] = useState('#1f6b4e');
  const [trim, setTrim] = useState('10');
  const [level, setLevel] = useState('245');
  const effect = pixelEffects[id];
  const [amount, setAmount] = useState(String(effect?.value ?? ''));
  const [busy, setBusy] = useState(false);
  const [textReady, setTextReady] = useState(false);
  const urls = useRef<string[]>([]);
  const pending = useRef<AbortController | null>(null);
  const batch =
    id.startsWith('batch-') ||
    id === 'image-combine' ||
    id === 'image-contact-sheet' ||
    id === 'image-compare';

  useEffect(
    () => () => {
      pending.current?.abort();
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current = [];
    },
    [],
  );

  function remember(next: Preview[], packed: Preview | null) {
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current = [...next.map((shot) => shot.url), ...(packed ? [packed.url] : [])];
    setShots(next);
    setZip(packed);
  }

  function options(): ImageOptions {
    return {
      edge: Number(edge) || 1200,
      brightness: id === 'image-adjust' ? 0.15 : 0,
      turn: 90,
      text,
      color,
      straighten: 2,
      trim: Number(trim) || 10,
      level: Number(level) || 245,
      amount: amount === '' ? undefined : Number(amount),
    };
  }

  async function run(next = files) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    setTextReady(false);
    try {
      const payload = id === 'base64-to-image' ? [decodedImage(base64)] : await readFiles(next);
      if (controller.signal.aborted || pending.current !== controller) return;
      const rendered = await runImageJob(
        createImageWorker,
        {
          kind: 'render',
          id: id === 'base64-to-image' ? 'image-convert' : id,
          files: payload,
          options: options(),
        },
        controller.signal,
      );
      if (controller.signal.aborted || pending.current !== controller) return;
      const previews = rendered.shots.map(previewOf);
      const packed = rendered.zip ? previewOf(rendered.zip) : null;
      remember(previews, packed);
      setNote(rendered.note);
      setTextReady(previews.length === 0);
    } catch (caught) {
      if (pending.current !== controller) return;
      remember([], null);
      if (controller.signal.aborted || (isJobError(caught) && caught.code === 'cancelled')) {
        setNote('Cancelled. Your image is unchanged.');
        setError(null);
      } else {
        setNote('');
        setError(caught instanceof Error ? caught.message : 'The image could not be prepared.');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  function downloadText() {
    const blob = new Blob([note], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kitolune-image.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  const preview = shots.find((shot) => shot.type.startsWith('image/'));

  const idle = !busy && files.length === 0 && id !== 'base64-to-image';
  return (
    <section aria-busy={busy} className="tool-panel">
      {id === 'base64-to-image' ? (
        <label className="tool-option-field" htmlFor={`${id}-base64`}>
          Base64
          <textarea
            id={`${id}-base64`}
            disabled={busy}
            rows={6}
            value={base64}
            onChange={(event) => setBase64(event.target.value)}
          />
        </label>
      ) : (
        <FileDropzone
          label={batch ? 'Choose images' : 'Choose an image'}
          description="The image stays on this device."
          accept="image/*,.svg"
          multiple={batch}
          onFiles={(incoming) => {
            setFiles(incoming);
            void run(incoming);
          }}
        />
      )}
      {id === 'image-resize' || id === 'batch-image-resize' ? (
        <label className="tool-option-field" htmlFor={`${id}-edge`}>
          Long edge in pixels
          <input
            id={`${id}-edge`}
            disabled={busy}
            value={edge}
            onChange={(event) => setEdge(event.target.value)}
          />
        </label>
      ) : null}
      {id === 'image-crop' ? (
        <label className="tool-option-field" htmlFor={`${id}-trim`}>
          Trim from each edge (%)
          <input
            id={`${id}-trim`}
            type="number"
            min={1}
            max={40}
            disabled={busy}
            value={trim}
            onChange={(event) => setTrim(event.target.value)}
          />
        </label>
      ) : null}
      {id === 'image-background-remove' || id === 'image-background-replace' ? (
        <label className="tool-option-field" htmlFor={`${id}-level`}>
          Lightness cut-off (180 to 254)
          <input
            id={`${id}-level`}
            type="number"
            min={180}
            max={254}
            disabled={busy}
            value={level}
            onChange={(event) => setLevel(event.target.value)}
          />
        </label>
      ) : null}
      {id === 'image-watermark' ? (
        <label className="tool-option-field" htmlFor={`${id}-watermark`}>
          Watermark
          <input
            id={`${id}-watermark`}
            disabled={busy}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      ) : null}
      {effect ? (
        <label className="tool-option-field" htmlFor={`${id}-amount`}>
          {effect.label}
          <input
            id={`${id}-amount`}
            type="number"
            min={effect.min}
            max={effect.max}
            step={effect.max <= 3 ? 0.1 : 1}
            disabled={busy}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
      ) : null}
      {id === 'image-background-replace' || id === 'duotone-generator' ? (
        <label className="tool-option-field" htmlFor={`${id}-color`}>
          Replacement color
          <input
            id={`${id}-color`}
            disabled={busy}
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
      ) : null}
      {preview ? <img className="bench-preview" src={preview.url} alt="Result preview" /> : null}
      {note && note !== 'Choose an image.' ? <pre className="text-preview">{note}</pre> : null}
      <div className="tool-action-bar" hidden={idle && !error}>
        <div className="tool-action-copy">
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          {shots.length === 1 ? (
            <a className="download-button" href={shots[0]?.url} download={shots[0]?.name}>
              Download
            </a>
          ) : null}
          {zip ? (
            <a className="download-button" href={zip.url} download={zip.name}>
              Download ZIP
            </a>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button
            disabled={
              busy || (id === 'base64-to-image' ? base64.trim().length < 16 : files.length === 0)
            }
            onClick={() => void run()}
          >
            Update preview
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => pending.current?.abort()}>
              Cancel processing
            </Button>
          ) : null}
          {textReady ? (
            <Button onClick={downloadText} disabled={!note.trim()}>
              Download
            </Button>
          ) : null}
        </div>
      </div>
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          <li>
            {id === 'gif-split'
              ? `${limits} Only the first animation frame is saved.`
              : `${limits} Animated GIFs are refused.`}
          </li>
          <li>JPEG output uses 80 percent quality. Transparency becomes white.</li>
          <li>
            Processing runs away from the page and can be cancelled. Preview addresses are released
            when you leave or replace the image.
          </li>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function decodedImage(value: string): ImageFile {
  if (value.length > IMAGE_FILE_LIMIT * 2) throw new Error('The image exceeds 20 MiB.');
  const bytes = decodeBase64(value);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  assertImageFile(copy.byteLength);
  return { name: 'decoded-image', type: 'application/octet-stream', buffer: copy.buffer };
}

async function readFiles(files: File[]): Promise<ImageFile[]> {
  assertImageCount(files.length);
  for (const file of files) assertImageFile(file.size);
  return Promise.all(
    files.map(async (file) => {
      const copy = new Uint8Array(file.size);
      copy.set(new Uint8Array(await file.arrayBuffer()));
      return { name: file.name, type: file.type, buffer: copy.buffer };
    }),
  );
}

function previewOf(shot: ImageShot): Preview {
  const blob = new Blob([shot.buffer], { type: shot.type });
  return { name: shot.name, url: URL.createObjectURL(blob), type: shot.type };
}
