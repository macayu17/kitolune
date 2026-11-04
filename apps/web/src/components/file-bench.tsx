'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useState } from 'react';
import { zipSync } from 'fflate';
import { Button } from '@kitolune/ui';
import { dataUri, duplicateGroups, FILE_READ_LIMIT, readZip } from '@/lib/file-tools';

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

export function FileBench({ id, limitations }: { id: string; limitations: string[] }) {
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState('Choose a file.');
  const [error, setError] = useState<string | null>(null);
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null);
  const multiple = [
    'zip-creator',
    'file-size-analyzer',
    'batch-rename',
    'duplicate-file-finder',
    'file-compare',
    'folder-overview',
  ].includes(id);
  useEffect(() => {
    return () => {
      if (download) URL.revokeObjectURL(download.url);
    };
  }, [download]);
  function replaceDownload(next: { url: string; name: string } | null) {
    setDownload((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return next;
    });
  }

  async function run(next = files) {
    setError(null);
    replaceDownload(null);
    try {
      if (next.length > 20) throw new Error('Choose up to 20 files.');
      for (const item of next) {
        if (item.size > FILE_READ_LIMIT) throw new Error('A file exceeds 32 MiB.');
      }
      if (id === 'zip-creator') {
        const packed: Record<string, Uint8Array> = {};
        for (const file of next) packed[file.name] = new Uint8Array(await file.arrayBuffer());
        const url = URL.createObjectURL(
          new Blob([zipSync(packed, { level: 0 })], { type: 'application/zip' }),
        );
        replaceDownload({ url, name: 'kitolune-files.zip' });
        setNote(`${next.length} files are packed.`);
        return;
      }
      const file = next[0];
      if (!file) return;
      if (id === 'zip-extractor' || id === 'archive-browser') {
        const entries = readZip(new Uint8Array(await file.arrayBuffer()));
        const names = Object.keys(entries);
        setNote(
          names.map((name) => `${name}: ${entries[name]!.byteLength} bytes`).join('\n') ||
            'The ZIP is empty.',
        );
        const first = names[0];
        if (first && id === 'zip-extractor') {
          const bytes = entries[first]!;
          const copy = new Uint8Array(bytes.byteLength);
          copy.set(bytes);
          const url = URL.createObjectURL(new Blob([copy]));
          replaceDownload({ url, name: first });
        }
        return;
      }
      if (id === 'hex-viewer') {
        const bytes = new Uint8Array(await file.slice(0, 256).arrayBuffer());
        setNote([...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' '));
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
        for (const item of next)
          rows.push({ name: item.name, size: item.size, hash: await sha256(item) });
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
      setError(caught instanceof Error ? caught.message : 'The file could not be read.');
    }
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        label={multiple ? 'Choose files' : 'Choose a file'}
        description="Files stay on this device."
        accept="*/*"
        multiple={multiple}
        onFiles={(incoming) => {
          setFiles(incoming);
          void run(incoming);
        }}
      />
      <Button disabled={files.length === 0} onClick={() => void run()}>
        Update
      </Button>
      <pre className="text-preview" tabIndex={0}>
        {note}
      </pre>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {download ? (
        <a className="download-button" href={download.url} download={download.name}>
          Download
        </a>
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
