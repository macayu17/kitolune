'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { usePathname } from 'next/navigation';
import { FileDropzone as Dropzone } from '@kitolune/ui';
import { saveLocalSession, type LocalSession } from '@kitolune/local-storage';
import { rememberFiles, takeWorkspaceFiles } from '@/lib/workspace-files';

export function FileDropzone({
  allowSave = true,
  ...props
}: ComponentProps<typeof Dropzone> & { allowSave?: boolean }) {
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
  return (
    <>
      <Dropzone {...props} onFiles={accept} />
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
