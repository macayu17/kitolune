'use client';

import { useEffect, useRef, useState } from 'react';
import { createOutputUrl, runStringJob, type OutputHandle } from '@kitolune/processing-core';
import { Button, useClientReady } from '@kitolune/ui';
import type { ToolDefinition } from '@kitolune/tool-registry';
import { createStringWorker, preloadLocalWorker } from '../lib/merge-worker';
import { takeWorkspaceFiles, rememberFiles } from '../lib/workspace-files';
import { usePathname } from 'next/navigation';
import { BusinessResults } from './business-results';

export function StringBench({
  id,
  limitations,
  outputMime,
  parameters,
  calculation = false,
  business = false,
}: {
  id: string;
  limitations: string[];
  outputMime: string;
  parameters?: ToolDefinition['parameters'];
  calculation?: boolean;
  business?: boolean;
}) {
  const ready = useClientReady();
  useEffect(() => preloadLocalWorker('string'), []);
  const pathname = usePathname();
  const fields: NonNullable<ToolDefinition['parameters']> = parameters ?? [
    { key: 'text', label: 'Input', kind: 'textarea' },
  ];
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.map((field) => [field.key, field.defaultValue ?? field.options?.[0]?.value ?? '']),
    ),
  );
  const text = values.text ?? '';
  const extra = values.extra ?? '';
  const setValue = (key: string, value: string) =>
    setValues((previous) => ({ ...previous, [key]: value }));
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [download, setDownload] = useState<OutputHandle | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const files = takeWorkspaceFiles(pathname);
      const file = files[0];
      if (!file) return;
      if (file.size > 1024 * 1024) {
        setError('Text tools accept files up to 1 MiB.');
        return;
      }
      void file
        .arrayBuffer()
        .then((buffer) => {
          const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
          if (!active) return;
          rememberFiles(files, pathname);
          setValues((previous) => ({ ...previous, text }));
        })
        .catch(() => {
          if (active) setError('This file could not be read.');
        });
    });
    return () => {
      active = false;
    };
  }, [pathname]);
  const output = useRef<OutputHandle | null>(null);
  const extension =
    (
      {
        'application/json': 'json',
        'text/csv': 'csv',
        'text/tab-separated-values': 'tsv',
        'text/css': 'css',
      } as Record<string, string>
    )[outputMime] ?? 'txt';
  useEffect(() => {
    setResult('');
    setError('');
    setMessage('');
    setDownload(null);
    output.current?.revoke();
    output.current = null;
    return () => {
      const controller = pending.current;
      pending.current = null;
      controller?.abort();
      output.current?.revoke();
    };
  }, [id, values]);
  const run = async () => {
    if (!ready || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setResult('');
    setMessage('Processing locally…');
    setDownload(null);
    output.current?.revoke();
    output.current = null;
    try {
      const value = await runStringJob(createStringWorker, { id, values }, controller.signal);
      if (controller.signal.aborted) return;
      setResult(value);
      const handle = createOutputUrl(new Blob([value], { type: `${outputMime};charset=utf-8` }));
      output.current = handle;
      setDownload(handle);
      setMessage('Result ready. Your input is unchanged.');
    } catch (caught) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setMessage('Cancelled. Your input is unchanged.');
      else {
        setError(caught instanceof Error ? caught.message : 'This input could not be processed.');
        setMessage('');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };
  const previewStyle =
    id === 'color-picker'
      ? { background: /^#[a-f0-9]{6}$/i.test(text) ? text : undefined }
      : id === 'gradient-generator'
        ? {
            background: /^linear-gradient\(90deg, #[a-f0-9]{6}, #[a-f0-9]{6}\)$/i.test(result)
              ? result
              : undefined,
          }
        : id === 'box-shadow-generator'
          ? { boxShadow: result.match(/^box-shadow: (.+);$/)?.[1] }
          : id === 'border-radius-generator'
            ? { borderRadius: result.match(/^border-radius: (.+);$/)?.[1] }
            : id === 'contrast-checker'
              ? {
                  background: result ? values.extra : undefined,
                  color: result ? values.text : undefined,
                }
              : undefined;
  const tints =
    id === 'palette-generator'
      ? result
          .split('\n')
          .map((line) => line.slice(0, 7))
          .filter((color) => /^#[0-9a-f]{6}$/i.test(color))
      : [];

  // An empty preview box says nothing, so each one waits for a value to show.
  const swatch = previewStyle && Object.values(previewStyle).some(Boolean);

  return (
    <section
      className={`tool-panel${calculation || id === 'utm-builder' ? ' calculation-bench' : fields.filter((field) => field.kind !== 'textarea').length > 1 ? ' field-grid' : ''}${business ? ' business-bench' : ''}${id === 'utm-builder' ? ' utm-bench' : ''}`}
    >
      {fields.map((field) => (
        <div className="tool-option-field" key={field.key}>
          <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
          {field.kind === 'textarea' ? (
            <textarea
              id={`${id}-${field.key}`}
              rows={field.key === 'text' ? 8 : 4}
              disabled={busy || !ready}
              value={values[field.key] ?? ''}
              onChange={(event) => setValue(field.key, event.target.value)}
            />
          ) : field.kind === 'select' ? (
            <select
              id={`${id}-${field.key}`}
              disabled={busy || !ready}
              value={values[field.key] ?? ''}
              onChange={(event) => setValue(field.key, event.target.value)}
            >
              {field.options?.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`${id}-${field.key}`}
              type={field.kind}
              step={field.kind === 'number' ? 'any' : undefined}
              placeholder={/hex/i.test(field.label) ? '#7c6aef' : undefined}
              disabled={busy || !ready}
              value={values[field.key] ?? ''}
              onChange={(event) => setValue(field.key, event.target.value)}
            />
          )}
        </div>
      ))}
      {id === 'case-converter' ? (
        <fieldset className="tool-options">
          <legend className="visually-hidden">Case</legend>
          {(['lower', 'upper', 'title'] as const).map((mode) => (
            <label key={mode}>
              <input
                disabled={busy || !ready}
                type="radio"
                name="case"
                checked={extra === mode || (!extra && mode === 'lower')}
                onChange={() => setValue('extra', mode)}
              />{' '}
              {mode}
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          {id === 'utm-builder' && result ? (
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result);
                  setMessage('Link copied.');
                } catch {
                  setError(
                    'Clipboard access is unavailable. Select the link or download the result.',
                  );
                }
              }}
            >
              Copy link
            </Button>
          ) : null}
          {message ? <p role="status">{message}</p> : null}
          {error ? <p role="alert">{error}</p> : null}
          {download ? (
            <a
              className="download-button"
              href={download.url}
              download={`kitolune-${id}.${extension}`}
            >
              Download result
            </a>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={busy || !ready} onClick={() => void run()}>
            {id === 'utm-builder' ? 'Build link' : calculation ? 'Calculate' : 'Run tool'}
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => pending.current?.abort()}>
              Cancel processing
            </Button>
          ) : null}
        </div>
      </div>
      {business ? (
        <BusinessResults result={result} />
      ) : id === 'markdown-preview' || id === 'markdown-editor' ? (
        <div className="text-preview" dangerouslySetInnerHTML={{ __html: result }} />
      ) : (
        <pre className="text-preview" tabIndex={0}>
          {result ||
            (id === 'utm-builder'
              ? 'Enter a website and campaign details, then choose Build link.'
              : calculation
                ? 'Enter your values, then choose Calculate.'
                : '')}
        </pre>
      )}
      {swatch ? (
        <div className="bench-swatch" style={previewStyle}>
          {id === 'contrast-checker' ? (
            <p className="contrast-sample">
              <span>Normal text at 16 pixels</span>
              <strong>Large text</strong>
            </p>
          ) : null}
        </div>
      ) : null}
      {tints.length ? (
        <div className="bench-palette" aria-label="Palette preview" role="img">
          {tints.map((color) => (
            <span key={color} style={{ background: color }} title={color} />
          ))}
        </div>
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
