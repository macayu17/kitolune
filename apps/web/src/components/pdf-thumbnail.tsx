'use client';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import { usePageFrame } from './adjust-preview';

export function PdfThumbnail({ file, pageCount }: { file: File; pageCount?: number }) {
  const [shown, setShown] = useState<File | null>(null);
  const open = shown === file;
  const allowed = file.size > 0 && file.size <= 32 * 1024 * 1024;
  const { frame, status } = usePageFrame(open && allowed ? file : null, 0, 180);
  return (
    <div className="pdf-thumbnail">
      <div className="pdf-thumbnail-face" aria-busy={status === 'loading'}>
        {frame ? (
          <img src={frame.url} width={72} height={96} alt="First page of the selected PDF" />
        ) : (
          <FileText size={28} aria-hidden="true" />
        )}
      </div>
      <div className="pdf-thumbnail-copy">
        <p className="file-name">{file.name}</p>
        <p className="file-meta">
          {pageCount === undefined ? '' : `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · `}
          {(file.size / 1024).toFixed(1)} KiB
        </p>
        <button
          type="button"
          className="pdf-thumbnail-toggle"
          disabled={!allowed}
          aria-expanded={open}
          onClick={() => setShown(open ? null : file)}
        >
          {open ? 'Hide document preview' : 'Show document preview'}
        </button>
        <p
          className="pdf-thumbnail-note"
          role={status === 'loading' || status === 'unavailable' ? 'status' : undefined}
        >
          {status === 'loading'
            ? 'Opening a small first-page preview…'
            : status === 'unavailable'
              ? 'Preview unavailable in this browser or for this file. Processing is independent of previews.'
              : frame
                ? 'First page · original unchanged.'
                : 'Preview is optional and stays on this device.'}
        </p>
      </div>
    </div>
  );
}
