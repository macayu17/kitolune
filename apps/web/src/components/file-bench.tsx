'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import {
  dataUri,
  digestHex,
  duplicateGroups,
  FILE_READ_LIMIT,
  parseExpectedDigest,
} from '@/lib/file-tools';
import { runArchiveJob } from '@/lib/archive-job';
import { createArchiveWorker, preloadLocalWorker } from '@/lib/merge-worker';

async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function signature(bytes: Uint8Array): string {
  const hex = [...bytes.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (hex.startsWith('89504e47')) return 'PNG';
  if (hex.startsWith('ffd8ff')) return 'JPEG';
  if (hex.startsWith('25504446')) return 'PDF';
  if (hex.startsWith('504b0304')) return 'ZIP';
  if (hex.startsWith('3c737667') || hex.startsWith('3c3f786d')) return 'XML or SVG';
  return 'Unknown';
}

type SavedFile = { url: string; name: string; label: string };

export function FileBench({ id, limitations }: { id: string; limitations: string[] }) {
  useEffect(() => preloadLocalWorker('archive'), []);
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState('Choose a file.');
  const [error, setError] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<SavedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [expected, setExpected] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const runId = useRef(0);
  const alive = useRef(true);
  const downloadsRef = useRef(downloads);
  downloadsRef.current = downloads;
  const multiple = [
    'zip-creator',
    'file-size-analyzer',
    'batch-rename',
    'duplicate-file-finder',
    'file-compare',
    'folder-overview',
  ].includes(id);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abortRef.current?.abort();
      for (const item of downloadsRef.current) URL.revokeObjectURL(item.url);
    };
  }, []);
  function replaceDownloads(next: SavedFile[]) {
    setDownloads((current) => {
      for (const item of current) URL.revokeObjectURL(item.url);
      return next;
    });
  }

  async function run(next = files, wanted = expected) {
    const generation = ++runId.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const current = () => runId.current === generation;
    setBusy(true);
    setError(null);
    replaceDownloads([]);
    try {
      if (next.length > 20) throw new Error('Choose up to 20 files.');
      for (const item of next) {
        if (item.size > FILE_READ_LIMIT) throw new Error('A file exceeds 32 MiB.');
      }
      if (controller.signal.aborted) return;
      if (['zip-creator', 'zip-extractor', 'archive-browser'].includes(id)) {
        setNote('Preparing archive on this device…');
        const result = await runArchiveJob(
          createArchiveWorker,
          {
            operation:
              id === 'zip-creator' ? 'create' : id === 'zip-extractor' ? 'extract' : 'list',
            files: next,
          },
          controller.signal,
        );
        if (!current() || controller.signal.aborted || !alive.current) return;
        const prepared: SavedFile[] = [];
        try {
          for (const item of result.files)
            prepared.push({
              url: URL.createObjectURL(new Blob([item.buffer])),
              name: item.name,
              label: item.label,
            });
        } catch (caught) {
          for (const item of prepared) URL.revokeObjectURL(item.url);
          throw caught;
        }
        replaceDownloads(prepared);
        setNote(result.note);
        return;
      }
      const file = next[0];
      if (!file) return;
      if (id === 'hex-viewer') {
        const bytes = new Uint8Array(await file.slice(0, 256).arrayBuffer());
        setNote([...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' '));
        return;
      }
      if (id === 'file-integrity-checker') {
        const { hex, algorithm } = parseExpectedDigest(wanted);
        const actual = await digestHex(algorithm, await file.arrayBuffer());
        setNote(
          actual === hex
            ? `Match. The ${algorithm} checksum of ${file.name} is the one you expected:\n${actual}`
            : `No match. This file is not the one the checksum describes. Do not open it if it came from the internet.\nExpected ${hex}\nActual   ${actual}`,
        );
        return;
      }
      if (id === 'file-checksum') {
        setNote(await sha256(file));
        return;
      }
      if (id === 'file-type-detector') {
        setNote(signature(new Uint8Array(await file.slice(0, 8).arrayBuffer())));
        return;
      }
      if (id === 'file-to-data-uri') {
        setNote(dataUri(new Uint8Array(await file.arrayBuffer()), file.type));
        return;
      }
      if (id === 'duplicate-file-finder' || id === 'file-compare') {
        const rows = [];
        for (const item of next) {
          if (controller.signal.aborted) return;
          rows.push({ name: item.name, size: item.size, hash: await sha256(item) });
        }
        if (id === 'file-compare') {
          setNote(rows.map((row) => `${row.name} ${row.size} ${row.hash}`).join('\n'));
          return;
        }
        const groups = duplicateGroups(rows);
        setNote(
          groups.length
            ? groups.map((names) => names.join(' = ')).join('\n')
            : 'No duplicate files in this selection.',
        );
        return;
      }
      if (id === 'batch-rename') {
        setNote(
          [
            'Preview only. Files on disk are unchanged.',
            ...next.map(
              (item, index) => `${item.name} -> file-${String(index + 1).padStart(3, '0')}`,
            ),
          ].join('\n'),
        );
        return;
      }
      if (id === 'file-size-analyzer' || id === 'folder-overview') {
        const total = next.reduce((sum, item) => sum + item.size, 0);
        setNote(
          [
            `${next.length} files`,
            `${total} bytes`,
            `${(total / 1024).toFixed(1)} KiB`,
            ...next.map((item) => `${item.name}: ${item.size}`),
          ].join('\n'),
        );
        return;
      }
      setNote(
        [
          file.name,
          `${file.size} bytes`,
          file.type || 'unknown type',
          file.lastModified ? new Date(file.lastModified).toISOString() : '',
        ]
          .filter(Boolean)
          .join('\n'),
      );
    } catch (caught) {
      if (current() && !controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'The file could not be read.');
      }
    } finally {
      if (current() && alive.current) {
        if (abortRef.current === controller) abortRef.current = null;
        if (controller.signal.aborted) setNote('Cancelled. Your files are unchanged.');
        setBusy(false);
      }
    }
  }

  return (
    <section className="tool-panel">
      {id === 'file-integrity-checker' ? (
        <label className="tool-option-field" htmlFor="expected-checksum">
          Expected checksum (SHA-1, SHA-256, SHA-384 or SHA-512)
          <input
            id="expected-checksum"
            spellCheck={false}
            autoComplete="off"
            value={expected}
            disabled={busy}
            onChange={(event) => {
              setExpected(event.target.value);
              if (files[0]) void run(files, event.target.value);
            }}
          />
        </label>
      ) : null}
      <FileDropzone
        label={multiple ? 'Choose files' : 'Choose a file'}
        description="Files stay on this device."
        accept="*/*"
        multiple={multiple}
        disabled={busy}
        onFiles={(incoming) => {
          setFiles(incoming);
          void run(incoming);
        }}
      />
      {files.length || busy ? (
        <pre className="text-preview" tabIndex={0} aria-live="polite" aria-busy={busy}>
          {note}
        </pre>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <div className="tool-action-bar" hidden={!busy && files.length === 0}>
        <div className="tool-action-copy">
          {downloads.length ? (
            <div className="tool-downloads">
              {downloads.map((item) => (
                <a key={item.url} className="download-button" href={item.url} download={item.name}>
                  {item.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={busy || files.length === 0} onClick={() => void run()}>
            Update
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => abortRef.current?.abort()}>
              Cancel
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
