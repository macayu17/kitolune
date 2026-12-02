'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { usePathname } from 'next/navigation';
import { FileDropzone as Dropzone } from '@kitolune/ui';
import { saveLocalSession, type LocalSession } from '@kitolune/local-storage';
import { rememberFiles, takeWorkspaceFiles } from '@/lib/workspace-files';

export function FileDropzone({
  allowSave = true,
  allowSample = true,
  sampleFile,
  ...props
}: ComponentProps<typeof Dropzone> & {
  allowSave?: boolean;
  allowSample?: boolean;
  sampleFile?: string;
}) {
  const pathname = usePathname();
  const latest = useRef(props);
  latest.current = props;
  const [session, setSession] = useState<LocalSession | null>(null);
  const accept = (files: File[]) => {
    try {
      setSession(rememberFiles(files, pathname));
    } catch {
      setSession(null);
    }
    latest.current.onFiles(files);
  };
  const acceptRef = useRef(accept);
  acceptRef.current = accept;
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const files = takeWorkspaceFiles(pathname);
      if (files.length) acceptRef.current(files);
    });
    return () => {
      active = false;
    };
  }, [pathname]);
  const sample = allowSample ? (sampleFile ?? sampleFor(props.accept)) : null;
  const [sampleError, setSampleError] = useState('');
  const trySample = async () => {
    setSampleError('');
    try {
      const response = await fetch(`/samples/${sample}`);
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const files = (props.multiple ? [sample, `second-${sample}`] : [sample]).map(
        (name) => new File([blob], name!, { type: blob.type }),
      );
      // Samples skip the recent-files list; they are not the user's work.
      latest.current.onFiles(files);
    } catch {
      setSampleError('The sample file could not be loaded. Choose your own file instead.');
    }
  };
  return (
    <>
      <Dropzone {...props} onFiles={accept} />
      {sample ? (
        <p className="sample-file-row">
          No file handy?{' '}
          <button type="button" disabled={props.disabled} onClick={() => void trySample()}>
            Try a sample{' '}
            {/\.pdf$/.test(sample)
              ? 'PDF'
              : sample.endsWith('.mp3')
                ? 'audio file'
                : sample.endsWith('.webm')
                  ? 'video'
                  : 'image'}
          </button>
          {sampleError ? <span role="alert">{sampleError}</span> : null}
        </p>
      ) : null}
      {allowSave && session ? (
        <SaveLocalFiles files={session.files} disabled={props.disabled} />
      ) : null}
    </>
  );
}

export function SaveLocalFiles({ files, disabled = false }: { files: File[]; disabled?: boolean }) {
  const route = usePathname();
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<{ files: File[]; message: string; saved: boolean } | null>(
    null,
  );
  const current =
    outcome?.files.length === files.length &&
    outcome.files.every((file, index) => file === files[index]);
  if (!files.length) return null;
  return (
    <div className="local-save-control">
      <button
        type="button"
        disabled={disabled || saving || (current && outcome.saved)}
        onClick={() => {
          setSaving(true);
          const session = { id: crypto.randomUUID(), createdAt: Date.now(), route, files };
          void saveLocalSession(session)
            .then(() => setOutcome({ files, message: 'Saved on this device.', saved: true }))
            .catch((error: unknown) =>
              setOutcome({
                files,
                message: error instanceof Error ? error.message : 'Could not save locally.',
                saved: false,
              }),
            )
            .finally(() => setSaving(false));
        }}
      >
        {saving ? 'Saving…' : 'Save session on this device'}
      </button>
      <span>
        Stores original files in this browser until deleted. Shared device? Leave unsaved.
      </span>
      <span aria-live="polite">{current ? outcome.message : ''}</span>
    </div>
  );
}

// One small sample per input type, served from this site, so a tool can be tried before choosing a file.
function sampleFor(accept: string): string | null {
  if (/pdf/.test(accept)) return 'sample.pdf';
  if (/video/.test(accept)) return 'sample.webm';
  if (/audio/.test(accept)) return 'sample.mp3';
  if (!/image/.test(accept)) return null;
  if (!/jpe?g|image\/\*/.test(accept)) return /webp/.test(accept) ? 'sample.webp' : 'sample.png';
  return 'sample.jpg';
}
