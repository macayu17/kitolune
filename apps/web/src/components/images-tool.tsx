'use client';
import { ResultPreview } from '@/components/page-strip';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunner,
  type MergeRunResult,
} from '@kitolune/processing-core';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { isJpegBytes, isPngBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from '@/lib/merge-worker';
import { ImageFitPreview } from './adjust-preview';
import { OrderMoves } from './order-moves';

type Listed = { id: string; file: File; url: string };

export function ImagesTool({ limitations }: { limitations: string[] }) {
  const runner = useRef<MergeRunner | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saved = useRef<MergeRunResult | null>(null);
  const files = useRef<Listed[]>([]);
  const alive = useRef(true);
  const [listed, setListed] = useState<Listed[]>([]);
  const [margin, setMargin] = useState<0 | 18 | 36>(0);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('fit');
  const [fit, setFit] = useState<'contain' | 'original'>('original');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Choose PNG or JPEG images.');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MergeRunResult | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  files.current = listed;

  useEffect(() => {
    alive.current = true;
    runner.current = createMergeRunner(createMergeWorker);
    return () => {
      alive.current = false;
      abort.current?.abort();
      runner.current?.dispose();
      saved.current?.revoke();
      for (const item of files.current) URL.revokeObjectURL(item.url);
    };
  }, []);

  function replace(next: Listed[]) {
    const keep = new Set(next.map((item) => item.url));
    for (const item of listed) if (!keep.has(item.url)) URL.revokeObjectURL(item.url);
    setListed(next);
    saved.current?.revoke();
    saved.current = null;
    setResult(null);
  }

  async function add(incoming: File[]) {
    if (busy || result) return;
    setError(null);
    if (listed.length + incoming.length > MERGE_LIMITS.maxFiles) {
      setError('This build accepts up to 20 images.');
      return;
    }
    const next = listed.slice();
    const created: Listed[] = [];
    for (const file of incoming) {
      if (file.size > MERGE_LIMITS.maxFileBytes) {
        for (const item of created) URL.revokeObjectURL(item.url);
        setError('Each image must be 32 MiB or smaller.');
        return;
      }
      const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
      if (!isPngBytes(header) && !isJpegBytes(header)) {
        for (const item of created) URL.revokeObjectURL(item.url);
        setError('Choose PNG or JPEG images.');
        return;
      }
      const item = { id: crypto.randomUUID(), file, url: URL.createObjectURL(file) };
      created.push(item);
      next.push(item);
    }
    replace(next);
    setStatus(`${next.length} ${next.length === 1 ? 'image' : 'images'} ready.`);
  }

  function move(index: number, target: number) {
    if (target < 0 || target >= listed.length) return;
    const next = listed.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    replace(next);
  }

  async function create() {
    if (busy || !runner.current || listed.length === 0) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    setStatus('Creating the PDF on this device.');
    try {
      const output = await runner.current.save(
        'images',
        listed.map((item) => item.file),
        { margin, pageSize, fit, orientation },
        {
          signal: controller.signal,
          onProgress(update) {
            if (alive.current)
              setStatus(
                update.phase === 'writing'
                  ? 'Preparing the download.'
                  : 'Creating the PDF on this device.',
              );
          },
        },
      );
      if (!alive.current || controller.signal.aborted) {
        output.revoke();
        return;
      }
      saved.current?.revoke();
      saved.current = output;
      setResult(output);
      setStatus(
        `Ready: ${output.pageCount} ${output.pageCount === 1 ? 'page' : 'pages'}. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (alive.current) {
        setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be created.');
        setStatus(
          controller.signal.aborted
            ? 'Image PDF cancelled. Your images are unchanged.'
            : 'Check the images and try again.',
        );
      }
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(false);
    }
  }

  function clear() {
    for (const item of listed) URL.revokeObjectURL(item.url);
    saved.current?.revoke();
    saved.current = null;
    setListed([]);
    setResult(null);
    setError(null);
    setConfirmClear(false);
    setStatus('Choose PNG or JPEG images.');
  }

  return (
    <>
      <div className="tool-work">
        <section className="tool-panel" aria-labelledby="image-source">
          <h2 id="image-source">Your images</h2>
          <FileDropzone
            label={listed.length ? 'Add images' : 'Choose images'}
            description="PNG or JPEG. Up to 20 images, 32 MiB each."
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            multiple
            disabled={busy || !!result}
            onFiles={(incoming) => void add(incoming)}
          />
          {listed.length ? (
            <ol aria-label="Image order" className="page-order">
              {listed.map((item, index) => (
                <li key={item.id}>
                  <img className="order-thumb" src={item.url} alt="" width={72} height={72} />
                  <span className="order-label">
                    <span className="file-name">{item.file.name}</span>
                    <span className="file-meta">{(item.file.size / 1024).toFixed(1)} KiB</span>
                  </span>
                  <OrderMoves
                    upLabel={`Move image ${index + 1} up`}
                    downLabel={`Move image ${index + 1} down`}
                    upDisabled={index === 0}
                    downDisabled={index === listed.length - 1}
                    disabled={busy}
                    onUp={() => move(index, index - 1)}
                    onDown={() => move(index, index + 1)}
                  />
                </li>
              ))}
            </ol>
          ) : null}
          <p className="local-note">Images stay on this device. Nothing is uploaded.</p>
        </section>
        <section className="tool-panel" aria-labelledby="image-options">
          <h2 id="image-options">Page setup</h2>
          <fieldset className="tool-options" disabled={busy || listed.length === 0}>
            <legend className="visually-hidden">Margin</legend>
            {(
              [
                [0, 'No margin'],
                [18, 'Narrow margin'],
                [36, 'Wide margin'],
              ] as const
            ).map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="image-margin"
                  checked={margin === value}
                  onChange={() => setMargin(value)}
                />{' '}
                {label}
              </label>
            ))}
            <label className="tool-option-field">
              Page size
              <select
                value={pageSize}
                onChange={(event) => setPageSize(event.target.value as 'fit' | 'a4' | 'letter')}
              >
                <option value="fit">Fit the image</option>
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </select>
            </label>
            <label className="tool-option-field">
              Placement
              <select
                value={fit}
                disabled={pageSize === 'fit'}
                onChange={(event) => setFit(event.target.value as 'contain' | 'original')}
              >
                <option value="original">Keep the original size</option>
                <option value="contain">Fill the page</option>
              </select>
            </label>
            <label className="tool-option-field">
              Direction
              <select
                value={orientation}
                disabled={pageSize === 'fit'}
                onChange={(event) =>
                  setOrientation(event.target.value as 'auto' | 'portrait' | 'landscape')
                }
              >
                <option value="auto">Match the image</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
          </fieldset>
          {listed[0] ? (
            <ImageFitPreview
              src={listed[0].url}
              margin={margin}
              pageSize={pageSize}
              fit={fit}
              orientation={orientation}
            />
          ) : null}
          <p className="text-sm text-muted">
            Each image keeps its shape. Fit the image uses a long edge of at most 11 inches. A4 and
            Letter use the direction and placement you choose.
          </p>
        </section>
        <div className="tool-action-bar">
          <div className="tool-action-copy">
            <p role="status">{status}</p>
            {error ? (
              <p role="alert" className="text-danger">
                {error}
              </p>
            ) : null}
            {result ? (
              <>
                <ResultPreview url={result.url} name={result.suggestedName} />
                <a className="download-button" href={result.url} download={result.suggestedName}>
                  Download image PDF
                </a>
              </>
            ) : null}
          </div>
          <div className="tool-actions">
            <Button disabled={busy || listed.length === 0} onClick={() => void create()}>
              Create PDF
            </Button>
            {busy ? (
              <Button variant="danger" onClick={() => abort.current?.abort()}>
                Cancel images
              </Button>
            ) : null}
            <Button
              variant="quiet"
              disabled={busy || (listed.length === 0 && !result)}
              onClick={() => (result ? setConfirmClear(true) : clear())}
            >
              Remove from list
            </Button>
          </div>
        </div>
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
            <Dialog.Title>Remove the image PDF?</Dialog.Title>
            <Dialog.Description>
              This forgets the download link. Save it first if you want to keep it. Your images are
              unchanged.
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
    </>
  );
}
