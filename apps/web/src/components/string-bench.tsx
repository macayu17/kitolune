'use client';

import { useEffect, useRef, useState } from 'react';
import { createOutputUrl, runStringJob, type OutputHandle } from '@kitolune/processing-core';
import { Button, useClientReady } from '@kitolune/ui';
import type { ToolDefinition } from '@kitolune/tool-registry';
import { createStringWorker, preloadLocalWorker } from '../lib/merge-worker';
import { takeWorkspaceFiles, rememberFiles } from '../lib/workspace-files';
import { csvExamples, delimitedOutputMime, readTextInputFile } from '../lib/csv-workbench';
import { toolExamples } from '../lib/tool-examples';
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
  // Results follow the input live once the user has typed, or at once when every field has a value.
  const [touched, setTouched] = useState(false);
  const setValue = (key: string, value: string) => {
    setTouched(true);
    setValues((previous) => ({ ...previous, [key]: value }));
  };
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [download, setDownload] = useState<OutputHandle | null>(null);
  const [importing, setImporting] = useState(false);
  const primaryText = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const files = takeWorkspaceFiles(pathname).slice(0, id === 'csv-merge' ? 2 : 1);
      if (!files.length) return;
      setImporting(true);
      void Promise.all(files.map(readTextInputFile))
        .then(([text, second]) => {
          if (!active) return;
          rememberFiles(files, pathname);
          setValues((previous) => ({
            ...previous,
            text: text!,
            ...(second === undefined ? {} : { second }),
          }));
        })
        .catch((caught: Error) => {
          if (active) setError(caught.message);
        })
        .finally(() => {
          if (active) setImporting(false);
        });
    });
    return () => {
      active = false;
    };
  }, [id, pathname]);
  const example = toolExamples[id];
  const acceptsCsv = Boolean(csvExamples[id]);
  const controlsDisabled = !ready || busy || importing;
  // Inputs stay editable during a run, so live results never steal focus while typing.
  const fieldsDisabled = !ready || importing;
  const liveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const resultMime = id === 'csv-delimiter-converter' ? delimitedOutputMime(values.to) : outputMime;
  const output = useRef<OutputHandle | null>(null);
  const extension =
    (
      {
        'application/json': 'json',
        'text/csv': 'csv',
        'text/tab-separated-values': 'tsv',
        'text/css': 'css',
      } as Record<string, string>
    )[resultMime] ?? 'txt';
  const filled = (key: string) => (values[key] ?? '').trim() !== '';
  const live =
    filled(fields[0]?.key ?? 'text') || (!fields.length && !touched)
      ? touched || fields.every((field) => filled(field.key))
      : false;
  useEffect(() => {
    // While results are live the previous one stays on screen until the next replaces it.
    if (!live) {
      setResult('');
      setError('');
    }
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
    // live is derived from values, which is already a dependency.
  }, [id, values]);
  const importFile = async (key: string, file: File) => {
    setImporting(true);
    setError('');
    try {
      const contents = await readTextInputFile(file);
      setValue(key, contents);
      rememberFiles([file], pathname);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'This file could not be read.');
    } finally {
      setImporting(false);
    }
  };
  const run = async () => {
    clearTimeout(liveTimer.current);
    if (controlsDisabled || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setMessage('Processing locally…');
    setDownload(null);
    output.current?.revoke();
    output.current = null;
    try {
      const value = await runStringJob(createStringWorker, { id, values }, controller.signal);
      if (controller.signal.aborted) return;
      setResult(value);
      const handle = createOutputUrl(new Blob([value], { type: `${resultMime};charset=utf-8` }));
      output.current = handle;
      setDownload(handle);
      setMessage('Result ready. Your input is unchanged.');
    } catch (caught) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setMessage('Cancelled. Your input is unchanged.');
      else {
        setResult('');
        setError(caught instanceof Error ? caught.message : 'This input could not be processed.');
        setMessage('');
      }
    } finally {
      if (pending.current === controller) pending.current = null;
      // An input change aborts the run and clears pending; the next run then owns busy.
      if (!pending.current) setBusy(false);
    }
  };
  useEffect(() => {
    if (!ready || importing || !live) return;
    liveTimer.current = setTimeout(() => void run(), 300);
    return () => clearTimeout(liveTimer.current);
    // Runs once per input change; run reads this render's values.
  }, [values, ready, importing]);
  const lines = result.split('\n');
  const stats =
    !calculation &&
    !business &&
    lines.length > 1 &&
    lines.length <= 16 &&
    lines.every((line) => /^[^:\n]{1,40}: \S/.test(line))
      ? lines.map((line) => [line.slice(0, line.indexOf(': ')), line.slice(line.indexOf(': ') + 2)])
      : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setMessage('Copied to the clipboard.');
    } catch {
      setError('Clipboard access is unavailable. Select the result or download it.');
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
              ref={field.key === 'text' ? primaryText : undefined}
              rows={field.key === 'text' ? 8 : 4}
              disabled={fieldsDisabled}
              value={values[field.key] ?? ''}
              onChange={(event) => setValue(field.key, event.target.value)}
            />
          ) : field.kind === 'select' ? (
            <select
              id={`${id}-${field.key}`}
              disabled={fieldsDisabled}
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
              disabled={fieldsDisabled}
              value={values[field.key] ?? ''}
              onChange={(event) => setValue(field.key, event.target.value)}
            />
          )}
          {acceptsCsv && field.kind === 'textarea' ? (
            <input
              type="file"
              aria-label={`Choose file for ${field.label}`}
              accept={id === 'csv-delimiter-converter' ? '.csv,.tsv,.txt' : '.csv,.txt,text/csv'}
              disabled={controlsDisabled}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void importFile(field.key, file);
              }}
            />
          ) : null}
        </div>
      ))}
      {id === 'case-converter' ? (
        <fieldset className="tool-options">
          <legend className="visually-hidden">Case</legend>
          {(['lower', 'upper', 'title'] as const).map((mode) => (
            <label key={mode}>
              <input
                disabled={fieldsDisabled}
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
          {importing || message ? (
            <p role="status">{importing ? 'Reading file…' : message}</p>
          ) : null}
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
          {example && !touched ? (
            <Button
              variant="quiet"
              disabled={controlsDisabled}
              onClick={() => {
                setTouched(true);
                setValues((previous) => ({ ...previous, ...example }));
                primaryText.current?.focus();
              }}
            >
              {acceptsCsv ? 'Try sample data' : 'Try an example'}
            </Button>
          ) : null}
          <Button disabled={controlsDisabled} onClick={() => void run()}>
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
        <>
          {stats ? (
            <dl className="business-metrics result-stats" aria-hidden="true">
              {stats.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className={value!.length > 14 ? 'long' : undefined}>{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <pre
            className={stats ? 'text-preview visually-hidden' : 'text-preview'}
            tabIndex={stats ? undefined : 0}
          >
            {result ||
              (id === 'utm-builder'
                ? 'Enter a website and campaign details, then choose Build link.'
                : calculation
                  ? 'Enter your values, then choose Calculate.'
                  : '')}
          </pre>
          {result && id !== 'utm-builder' ? (
            <div className="result-toolbar">
              <Button variant="quiet" onClick={() => void copy()}>
                Copy result
              </Button>
              {stats ? null : (
                <span>
                  {result.length.toLocaleString('en')} characters ·{' '}
                  {lines.length.toLocaleString('en')} {lines.length === 1 ? 'line' : 'lines'}
                </span>
              )}
            </div>
          ) : null}
        </>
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
