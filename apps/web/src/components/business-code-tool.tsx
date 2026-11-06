'use client';

import { useEffect, useRef, useState } from 'react';
import { runStringJob } from '@kitolune/processing-core';
import { Button, useClientReady } from '@kitolune/ui';
import { createCodesWorker } from '../lib/merge-worker';

const modes = {
  url: 'Link',
  text: 'Text',
  wifi: 'Wi-Fi',
  email: 'Email',
  phone: 'Phone',
  sms: 'SMS',
  contact: 'Contact',
  location: 'Location',
};
const fieldsByMode: Record<string, [string, string][]> = {
  url: [['url', 'Website URL']],
  text: [['text', 'Text']],
  wifi: [
    ['ssid', 'Network name'],
    ['password', 'Network password'],
  ],
  email: [
    ['email', 'Email'],
    ['subject', 'Subject'],
    ['body', 'Message'],
  ],
  phone: [['phone', 'Phone']],
  sms: [
    ['phone', 'Phone'],
    ['body', 'Message'],
  ],
  contact: [
    ['first', 'First name'],
    ['last', 'Last name'],
    ['organization', 'Organization'],
    ['title', 'Job title'],
    ['phone', 'Phone'],
    ['email', 'Email'],
    ['website', 'Website'],
  ],
  location: [
    ['latitude', 'Latitude'],
    ['longitude', 'Longitude'],
  ],
  barcode: [['value', 'Value']],
};
type Result = { svg: string; content: string; width: number; height: number; bytes: number };

export function BusinessCodeTool({ id, limitations }: { id: string; limitations: string[] }) {
  const ready = useClientReady();
  const barcode = id === 'barcode-generator';
  const [mode, setMode] = useState(id === 'vcard-qr' ? 'contact' : 'url');
  const [fields, setFields] = useState<Record<string, string>>({ security: 'WPA' });
  const [options, setOptions] = useState<Record<string, string>>({
    format: 'code128',
    ecc: 'M',
    foreground: '#111111',
    background: '#ffffff',
    scale: '3',
    quiet: '4',
    height: '100',
    showtext: 'true',
    size: '1024',
    dots: 'false',
  });
  const [result, setResult] = useState<Result | null>(null);
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    setResult(null);
    setError('');
    setMessage('');
    setBusy(false);
    pending.current?.abort();
    pending.current = null;
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [mode, fields, options]);
  useEffect(() => {
    if (!result) {
      setImage('');
      return;
    }
    const url = URL.createObjectURL(new Blob([result.svg], { type: 'image/svg+xml' }));
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);
  function option(key: string, value: string) {
    setOptions((old) => ({ ...old, [key]: value }));
  }
  async function run() {
    if (!ready || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setMessage('Generating on this device…');
    setResult(null);
    try {
      const value = await runStringJob(
        createCodesWorker,
        { id, values: { ...options, mode, fields: JSON.stringify(fields) } },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setResult(JSON.parse(value) as Result);
      setMessage('Ready. Test the exported code with the scanner or app you intend to use.');
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'Generation failed.');
        setMessage('');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  async function png() {
    if (!result || !image || busy) return;
    const size = Number(options.size);
    if (![512, 1024, 2048].includes(size)) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const img = new Image();
      img.src = image;
      await img.decode();
      if (controller.signal.aborted) return;
      if (size < (result.width / Number(options.scale)) * 2)
        throw new Error(
          'Choose a larger PNG width so each bar or module has at least two pixels, or download SVG.',
        );
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = Math.max(1, Math.round((size * result.height) / result.width));
      if (canvas.height > 2048)
        throw new Error(
          'Choose a smaller PNG width or download SVG. PNG dimensions are limited to 2,048 pixels.',
        );
      const context = canvas.getContext('2d');
      if (!context)
        throw new Error('PNG export is unavailable in this browser. Download the SVG instead.');
      context.imageSmoothingEnabled = false;
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))),
          'image/png',
        ),
      );
      const url = URL.createObjectURL(blob);
      if (controller.signal.aborted) {
        URL.revokeObjectURL(url);
        return;
      }
      const link = document.createElement('a');
      link.href = url;
      link.download = `kitolune-${id}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      canvas.width = canvas.height = 0;
    } catch (caught) {
      if (!controller.signal.aborted)
        setError(caught instanceof Error ? caught.message : 'PNG export failed.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section className="tool-panel code-studio" aria-label="Code editor">
      <fieldset className="code-controls" disabled={!ready}>
        <legend className="sr-only">Code content and appearance</legend>
        {!barcode && (
          <div className="tool-option-field">
            <label htmlFor="code-mode">Content type</label>
            <select id="code-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              {Object.entries(modes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        {barcode && (
          <div className="tool-option-field">
            <label htmlFor="code-format">Barcode format</label>
            <select
              id="code-format"
              value={options.format}
              onChange={(e) => option('format', e.target.value)}
            >
              {['code128', 'ean13', 'upca', 'ean8', 'code39'].map((value) => (
                <option key={value} value={value}>
                  {
                    {
                      code128: 'Code 128',
                      ean13: 'EAN-13',
                      upca: 'UPC-A',
                      ean8: 'EAN-8',
                      code39: 'Code 39',
                    }[value]
                  }
                </option>
              ))}
            </select>
          </div>
        )}
        {(fieldsByMode[barcode ? 'barcode' : mode] ?? []).map(([key, label]) => (
          <div className="tool-option-field" key={key}>
            <label htmlFor={`code-${key}`}>{label}</label>
            {['text', 'body'].includes(key) ? (
              <textarea
                id={`code-${key}`}
                rows={4}
                maxLength={3000}
                value={fields[key] ?? ''}
                onChange={(e) => setFields((old) => ({ ...old, [key]: e.target.value }))}
              />
            ) : (
              <input
                id={`code-${key}`}
                type={key === 'password' ? 'password' : 'text'}
                maxLength={3000}
                autoComplete="off"
                value={fields[key] ?? ''}
                onChange={(e) => setFields((old) => ({ ...old, [key]: e.target.value }))}
              />
            )}
          </div>
        ))}
        {!barcode && mode === 'wifi' && (
          <>
            <label htmlFor="code-security">Wi-Fi security</label>
            <select
              id="code-security"
              value={fields.security}
              onChange={(e) => setFields((old) => ({ ...old, security: e.target.value }))}
            >
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP</option>
              <option value="nopass">Open network</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={fields.hidden === 'true'}
                onChange={(e) => setFields((old) => ({ ...old, hidden: String(e.target.checked) }))}
              />{' '}
              Hidden network
            </label>
          </>
        )}
        <details>
          <summary>Appearance & export</summary>
          <div className="code-appearance">
            {['foreground', 'background'].map((key) => (
              <div className="tool-option-field" key={key}>
                <label htmlFor={`code-${key}`}>
                  {key === 'foreground' ? 'Code color' : 'Background color'}
                </label>
                <input
                  id={`code-${key}`}
                  type="color"
                  value={options[key]}
                  onChange={(e) => option(key, e.target.value)}
                />
              </div>
            ))}
            {!barcode && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={options.dots === 'true'}
                    onChange={(e) => option('dots', String(e.target.checked))}
                  />{' '}
                  Rounded modules
                </label>
                <label htmlFor="code-ecc">Error correction</label>
                <select
                  id="code-ecc"
                  value={options.ecc}
                  onChange={(e) => option('ecc', e.target.value)}
                >
                  {['L', 'M', 'Q', 'H'].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
                <label htmlFor="code-quiet">Quiet zone (modules)</label>
                <input
                  id="code-quiet"
                  type="number"
                  min={4}
                  max={16}
                  value={options.quiet}
                  onChange={(e) => option('quiet', e.target.value)}
                />
              </>
            )}
            {barcode && (
              <>
                <label htmlFor="code-scale">Bar width</label>
                <input
                  id="code-scale"
                  type="number"
                  min={1}
                  max={6}
                  value={options.scale}
                  onChange={(e) => option('scale', e.target.value)}
                />
                <label htmlFor="code-height">Bar height</label>
                <input
                  id="code-height"
                  type="number"
                  min={40}
                  max={240}
                  value={options.height}
                  onChange={(e) => option('height', e.target.value)}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={options.showtext === 'true'}
                    onChange={(e) => option('showtext', String(e.target.checked))}
                  />{' '}
                  Show readable text
                </label>
              </>
            )}
            <label htmlFor="code-size">PNG width</label>
            <select
              id="code-size"
              value={options.size}
              onChange={(e) => option('size', e.target.value)}
            >
              {[512, 1024, 2048].map((value) => (
                <option key={value} value={value}>
                  {value} px
                </option>
              ))}
            </select>
          </div>
        </details>
        <div className="button-row">
          <Button disabled={!ready || busy} onClick={() => void run()}>
            Generate {barcode ? 'barcode' : 'QR code'}
          </Button>
          {busy && (
            <Button
              onClick={() => {
                pending.current?.abort();
                pending.current = null;
                setBusy(false);
                setMessage('Cancelled. Your input is unchanged.');
              }}
            >
              Cancel
            </Button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status">{message}</p>
      </fieldset>
      <div className="code-preview">
        <div className="code-paper">
          {image ? (
            <img src={image} alt={barcode ? 'Generated barcode' : 'Generated QR code'} />
          ) : (
            <p>
              Your code will appear here.
              <br />
              Add content, then generate.
            </p>
          )}
        </div>
        {result && image && (
          <>
            <p>
              {result.width} × {result.height} SVG · {result.bytes} encoded bytes
            </p>
            <div className="button-row">
              <a className="download-button" href={image} download={`kitolune-${id}.svg`}>
                Download SVG
              </a>
              <Button disabled={busy} onClick={() => void png()}>
                Download PNG
              </Button>
              <Button
                onClick={() =>
                  void navigator.clipboard
                    .writeText(result.content)
                    .then(() => setMessage('Encoded content copied.'))
                    .catch(() =>
                      setError(
                        'Clipboard access is unavailable. Select the encoded content to copy it.',
                      ),
                    )
                }
              >
                Copy content
              </Button>
            </div>
            <details>
              <summary>Encoded content</summary>
              <pre className="text-preview">{result.content}</pre>
            </details>
          </>
        )}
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
