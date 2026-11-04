import type { Metadata } from 'next';
import { StudioLoader } from '@/components/studio-loader';
import { ToolIllustration } from '@/components/tool-illustration';

export const metadata: Metadata = {
  title: 'Experimental PDF Studio',
  description:
    'Open a PDF with the experimental on-device PDFium viewer. Editing, redaction, and encryption are not part of this spike.',
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="tool-page-heading">
        <div>
          <p className="text-sm font-medium text-danger">Experimental viewer · read only</p>
          <h1 className="mt-2 text-4xl font-semibold">PDF Studio</h1>
        </div>
        <ToolIllustration id="pdf-studio" />
      </div>
      <p className="mt-3 max-w-2xl">
        Open a PDF on this device. Navigate pages, zoom, and search its text without changing the
        original. Editing, forms, redaction, and encryption are unavailable.
      </p>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        This experimental viewer requires worker canvas support. Selecting and copying page text is
        not available; complex fonts and encrypted PDFs have limited support.
      </p>
      <StudioLoader />
    </main>
  );
}
