'use client';
import { ResultPreview } from '@/components/page-strip';

import { useEffect, useState } from 'react';
import { Button } from '@kitolune/ui';
import type { FormField, FormValues } from '@kitolune/pdf-engine/forms';
import { FileDropzone } from '@/components/local-file-drop';

const forms = () => import('@kitolune/pdf-engine/forms');
const label = (name: string) => {
  const text = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_.\-[\]]+/g, ' ')
    .trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export function FillFormTool({ limitations }: { limitations: string[] }) {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<FormValues>({});
  const [flatten, setFlatten] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const set = (name: string, value: string | boolean) => {
    setValues((current) => ({ ...current, [name]: value }));
    setUrl(null);
  };

  async function open(chosen: File) {
    setError(null);
    setUrl(null);
    setFields([]);
    setBusy(true);
    try {
      const bytes = new Uint8Array(await chosen.arrayBuffer());
      const found = await (await forms()).readFormFields(bytes);
      if (!found.length) {
        setError(
          'This PDF has no fillable form fields. Use Sign PDF or Text to PDF to add text instead.',
        );
        return;
      }
      setFile({ name: chosen.name, bytes });
      setFields(found);
      setValues(Object.fromEntries(found.map((field) => [field.name, field.value])));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'This PDF could not be read.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await (await forms()).fillForm(file.bytes, values, flatten);
      setUrl(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' })));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The form could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF form"
        description="Fields are read and filled on this device."
        accept="application/pdf,.pdf"
        sampleFile="sample-form.pdf"
        onFiles={(files) => files[0] && void open(files[0])}
      />
      {fields.length ? (
        <fieldset className="tool-options form-fields" disabled={busy}>
          <legend>
            {fields.length} {fields.length === 1 ? 'field' : 'fields'} in {file?.name}
          </legend>
          {fields.map((field) => (
            <label
              key={field.name}
              className={field.kind === 'checkbox' ? 'form-check' : 'tool-option-field'}
            >
              {field.kind === 'checkbox' ? (
                <input
                  type="checkbox"
                  checked={values[field.name] === true}
                  onChange={(event) => set(field.name, event.target.checked)}
                />
              ) : null}
              {label(field.name)}
              {field.kind === 'text' && field.multiline ? (
                <textarea
                  rows={3}
                  maxLength={field.maxLength}
                  value={String(values[field.name] ?? '')}
                  onChange={(event) => set(field.name, event.target.value)}
                />
              ) : field.kind === 'text' ? (
                <input
                  type="text"
                  maxLength={field.maxLength}
                  value={String(values[field.name] ?? '')}
                  onChange={(event) => set(field.name, event.target.value)}
                />
              ) : field.kind === 'choice' ? (
                <select
                  value={String(values[field.name] ?? '')}
                  onChange={(event) => set(field.name, event.target.value)}
                >
                  <option value="">(none)</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : null}
            </label>
          ))}
          <label className="form-check">
            <input
              type="checkbox"
              checked={flatten}
              onChange={(event) => {
                setFlatten(event.target.checked);
                setUrl(null);
              }}
            />
            Flatten: make the answers part of the page so they can no longer be edited
          </label>
        </fieldset>
      ) : null}
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">
            {busy
              ? 'Working on this device…'
              : url
                ? 'Ready. Nothing downloads automatically.'
                : fields.length
                  ? 'Fill in the fields, then save the PDF.'
                  : 'Choose a PDF with fillable fields.'}
          </p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          {url ? (
            <>
              <ResultPreview url={url} name="filled.pdf" />
              <a
                className="download-button"
                href={url}
                download={`${file?.name.replace(/\.pdf$/i, '') ?? 'form'}-filled.pdf`}
              >
                Download filled PDF
              </a>
            </>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={!fields.length || busy} onClick={() => void save()}>
            Save filled PDF
          </Button>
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
