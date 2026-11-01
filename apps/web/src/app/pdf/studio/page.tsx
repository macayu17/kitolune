import type { Metadata } from 'next';
import { StudioLoader } from '@/components/studio-loader';

export const metadata: Metadata = {
  title: 'Experimental PDF Studio',
  description:
    'Open a PDF with the experimental on-device PDFium viewer. Editing, redaction, and encryption are not part of this spike.',
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <p className="text-sm font-medium text-danger">Experimental · not a release · noindex</p>
      <h1 className="mt-2 text-4xl font-semibold">PDF Studio</h1>
      <p className="mt-3 max-w-2xl">
        This spike opens a local PDF with EmbedPDF stable v2 and PDFium. It does not fall back to
        PDF.js. Annotation, redaction, forms, and encryption are absent on purpose.
      </p>
      <StudioLoader />
    </main>
  );
}
