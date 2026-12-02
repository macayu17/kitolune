'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, useClientReady } from '@kitolune/ui';
import { FileDropzone } from './local-file-drop';
import { screenshotMime } from '../lib/screenshot-project';
import { createImageWorker } from '../lib/merge-worker';
import { runImageJob } from '../lib/image-job';
import {
  defaultSignatureSettings,
  signatureGrid,
  type SignatureSettings,
} from '../lib/signature-extraction';

type Source = { url: string; width: number; height: number; pixels: Uint8Array<ArrayBuffer> };
export function SignatureTool({ limitations }: { limitations: string[] }) {
  const ready = useClientReady();
  const [source, setSource] = useState<Source | null>(null);
  const [settings, setSettings] = useState(defaultSignatureSettings);
  const [result, setResult] = useState<{ url: string; note: string } | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [original, setOriginal] = useState(false);
  const [picking, setPicking] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const importFiles = useRef(load);
  importFiles.current = load;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urls = useRef(new Set<string>());
  function ownUrl(blob: Blob) {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  }
  function releaseUrl(url: string) {
    URL.revokeObjectURL(url);
    urls.current.delete(url);
  }
  useEffect(
    () => () => {
      pending.current?.abort();
      if (timer.current) clearTimeout(timer.current);
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current.clear();
    },
    [],
  );
  useEffect(
    () => () => {
      if (source) releaseUrl(source.url);
    },
    [source],
  );
  useEffect(
    () => () => {
      if (result) releaseUrl(result.url);
    },
    [result],
  );
  useEffect(() => {
    if (!ready || loading) return;
    const paste = (event: ClipboardEvent) => {
      if (event.target instanceof Element && event.target.closest('[role="dialog"]')) return;
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      void importFiles.current(files);
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [ready, loading]);

  async function load(files: File[]) {
    pending.current?.abort();
    if (timer.current) clearTimeout(timer.current);
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError('');
    setResult(null);
    setMessage('Opening image on this device…');
    let url = '';
    try {
      const file = files[0];
      if (!file || files.length !== 1) throw new Error('Choose one image.');
      if (!file.size || file.size > 8 * 1024 * 1024)
        throw new Error('Choose a nonempty image up to 8 MiB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = screenshotMime(bytes);
      url = ownUrl(new Blob([bytes], { type: mime }));
      const image = new Image();
      image.src = url;
      controller.signal.addEventListener(
        'abort',
        () => {
          image.src = '';
        },
        { once: true },
      );
      await image.decode();
      if (controller.signal.aborted) return;
      const width = image.naturalWidth,
        height = image.naturalHeight;
      signatureGrid(width, height);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('This browser cannot read image pixels.');
      context.drawImage(image, 0, 0);
      const pixels = new Uint8Array(context.getImageData(0, 0, width, height).data);
      canvas.width = canvas.height = 0;
      if (controller.signal.aborted) return;
      setSource({ url, width, height, pixels });
      url = '';
      setSettings({ ...defaultSignatureSettings });
      setOriginal(false);
      setPicking(false);
      setMessage('');
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'The image could not be opened.');
        setMessage('');
      }
    } finally {
      if (url) releaseUrl(url);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }
  function change<K extends keyof SignatureSettings>(key: K, value: SignatureSettings[K]) {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setResult(null);
    setError('');
    setSettings((s) => ({ ...s, [key]: value }));
  }
  async function run(current: Source, options: SignatureSettings) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setMessage('Refining in the local worker…');
    try {
      const output = await runImageJob(
        createImageWorker,
        {
          kind: 'signature',
          width: current.width,
          height: current.height,
          files: [
            {
              name: 'signature.rgba',
              type: 'application/octet-stream',
              buffer: current.pixels.slice().buffer,
            },
          ],
          options,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const shot = output.shots[0];
      if (!shot || shot.type !== 'image/png' || shot.buffer.byteLength > 32 * 1024 * 1024)
        throw new Error('The worker returned an invalid signature.');
      setResult({
        url: ownUrl(new Blob([shot.buffer], { type: 'image/png' })),
        note: output.note,
      });
      setMessage('Preview ready. Download when you are happy with it.');
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'Extraction failed.');
        setMessage('');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    setResult(null);
    setError('');
    if (!source) return;
    timer.current = setTimeout(() => void run(source, settings), 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      pending.current?.abort();
      pending.current = null;
      setBusy(false);
    };
  }, [source, settings]);
  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setLoading(false);
    setMessage('Cancelled. Your original image is unchanged.');
  }
  async function webp() {
    if (!result || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const img = new Image();
      img.src = result.url;
      await img.decode();
      if (controller.signal.aborted) return;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Use the PNG download in this browser.');
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) =>
            b && b.type === 'image/webp'
              ? resolve(b)
              : reject(new Error('WebP export is unavailable. Use PNG.')),
          'image/webp',
          1,
        ),
      );
      canvas.width = canvas.height = 0;
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = 'kitolune-signature.webp';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      if (!controller.signal.aborted)
        setError(caught instanceof Error ? caught.message : 'WebP export failed.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section className="tool-panel signature-studio" aria-label="Signature editor">
      <div className="signature-toolbar">
        <FileDropzone
          allowSample={false}
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          multiple={false}
          disabled={!ready || loading}
          allowSave={false}
          label={source ? 'Replace image' : 'Choose signature image'}
          description={
            source
              ? 'Drop a replacement or paste an image.'
              : 'Drop or paste a still PNG, JPEG or WebP. Processing stays on this device.'
          }
          onFiles={(files) => void load(files)}
        />
        {(busy || loading) && (
          <Button variant="quiet" onClick={cancel}>
            Cancel
          </Button>
        )}
      </div>
      {source && (
        <>
          <fieldset className="signature-controls" disabled={!ready || loading}>
            <legend className="sr-only">Extraction settings</legend>
            <div className="tool-option-field">
              <label htmlFor="signature-method">Removal method</label>
              <select
                id="signature-method"
                value={settings.method}
                onChange={(e) => change('method', e.target.value as SignatureSettings['method'])}
              >
                <option value="all">Every matching area</option>
                <option value="edges">Connected to image edges</option>
                <option value="green">Green screen</option>
              </select>
            </div>
            <label>
              <input
                type="checkbox"
                checked={settings.background === 'auto'}
                onChange={(e) => change('background', e.target.checked ? 'auto' : '#ffffff')}
              />{' '}
              Detect background automatically
            </label>
            {settings.background !== 'auto' && (
              <div className="tool-option-field">
                <label htmlFor="signature-background">Background color</label>
                <input
                  id="signature-background"
                  type="color"
                  value={settings.background}
                  onChange={(e) => change('background', e.target.value)}
                />
              </div>
            )}
            <Button
              variant="quiet"
              onClick={() => {
                setPicking(true);
                setOriginal(true);
              }}
            >
              Pick from image
            </Button>
            <div className="tool-option-field">
              <label htmlFor="signature-tolerance">Tolerance: {settings.tolerance}%</label>
              <input
                id="signature-tolerance"
                type="range"
                min={1}
                max={60}
                value={settings.tolerance}
                onChange={(e) => change('tolerance', Number(e.target.value))}
              />
            </div>
            <div className="tool-option-field">
              <label htmlFor="signature-softness">Edge softness: {settings.softness}%</label>
              <input
                id="signature-softness"
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={settings.softness}
                onChange={(e) => change('softness', Number(e.target.value))}
              />
            </div>
            <label>
              <input
                type="checkbox"
                checked={settings.defringe}
                onChange={(e) => change('defringe', e.target.checked)}
              />{' '}
              Remove background color fringe
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.trim}
                onChange={(e) => change('trim', e.target.checked)}
              />{' '}
              Crop empty margins
            </label>
            {settings.trim && (
              <div className="tool-option-field">
                <label htmlFor="signature-padding">Crop padding (pixels)</label>
                <input
                  id="signature-padding"
                  type="number"
                  min={0}
                  max={100}
                  value={settings.padding}
                  onChange={(e) => change('padding', Number(e.target.value))}
                />
              </div>
            )}
            {(['ink', 'replacement'] as const).map((key) => (
              <div key={key}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!settings[key]}
                    onChange={(e) =>
                      change(key, e.target.checked ? (key === 'ink' ? '#172033' : '#ffffff') : '')
                    }
                  />{' '}
                  {key === 'ink' ? 'Recolor foreground' : 'Replace with a background color'}
                </label>
                {settings[key] && (
                  <div className="tool-option-field">
                    <label htmlFor={`signature-${key}`}>
                      {key === 'ink' ? 'Ink color' : 'Replacement background'}
                    </label>
                    <input
                      id={`signature-${key}`}
                      type="color"
                      value={settings[key]}
                      onChange={(e) => change(key, e.target.value)}
                    />
                  </div>
                )}
              </div>
            ))}
            <Button
              variant="quiet"
              onClick={() => {
                setSettings({ ...defaultSignatureSettings });
                setResult(null);
              }}
            >
              Reset adjustments
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (timer.current) clearTimeout(timer.current);
                void run(source, settings);
              }}
            >
              Update preview
            </Button>
          </fieldset>
          <div className="signature-preview">
            <div className="button-row">
              <Button
                variant="quiet"
                onClick={() => {
                  setOriginal((v) => !v);
                  setPicking(false);
                }}
              >
                {original ? 'Show result' : 'Show original'}
              </Button>
              <span>
                {source.width} × {source.height} original
              </span>
            </div>
            {picking && (
              <p>
                Click a plain background area. Keyboard activation samples the center; you can also
                enter a background color.
              </p>
            )}
            <div className="signature-checker">
              {picking ? (
                <button
                  className="signature-pick"
                  aria-label="Pick background from original image"
                  onClick={(e) => {
                    const img = e.currentTarget.querySelector('img')!,
                      box = img.getBoundingClientRect();
                    const x = Math.max(
                        0,
                        Math.min(
                          source.width - 1,
                          Math.floor(
                            (e.detail ? (e.clientX - box.left) / box.width : 0.5) * source.width,
                          ),
                        ),
                      ),
                      y = Math.max(
                        0,
                        Math.min(
                          source.height - 1,
                          Math.floor(
                            (e.detail ? (e.clientY - box.top) / box.height : 0.5) * source.height,
                          ),
                        ),
                      );
                    const i = (y * source.width + x) * 4;
                    change(
                      'background',
                      '#' +
                        [...source.pixels.slice(i, i + 3)]
                          .map((c) => c.toString(16).padStart(2, '0'))
                          .join(''),
                    );
                    setPicking(false);
                    setOriginal(false);
                  }}
                >
                  <img src={source.url} alt="Original signature for background sampling" />
                </button>
              ) : original || !result ? (
                <img src={source.url} alt="Original signature image" />
              ) : (
                <img src={result.url} alt="Extracted signature preview" />
              )}
            </div>
            {result && (
              <>
                <p>{result.note}</p>
                <div className="button-row">
                  <a
                    className="download-button"
                    href={result.url}
                    download="kitolune-signature.png"
                  >
                    Download PNG
                  </a>
                  <Button disabled={busy} onClick={() => void webp()}>
                    Download WebP
                  </Button>
                </div>
              </>
            )}
            <p>
              PNG preserves the refined pixels. WebP uses the browser’s highest quality setting and
              may change pixels. Background removal is a visual edit; check fine strokes before
              using the result.
            </p>
          </div>
        </>
      )}
      <div className="signature-status">
        <p role="status">
          {message ||
            'Photograph dark ink on plain paper in even light. PNG, JPEG or still WebP; up to 8 MiB and 4 million pixels.'}
        </p>
        {error && <p role="alert">{error}</p>}
        <details>
          <summary>Limits & compatibility</summary>
          {limitations.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </details>
      </div>
    </section>
  );
}
