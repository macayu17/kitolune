'use client';
import { PageStrip } from './page-strip';

/** The chosen PDF: its name and size, then every page, drawn on this device. */
export function PdfThumbnail({ file, pageCount }: { file: File; pageCount?: number }) {
  return (
    <div className="pdf-thumbnail">
      <p className="file-name">{file.name}</p>
      <p className="file-meta">
        {pageCount === undefined ? '' : `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · `}
        {(file.size / 1024).toFixed(1)} KiB · original unchanged
      </p>
      <PageStrip file={file} label="Pages in your PDF" pageCount={pageCount} compact />
    </div>
  );
}
