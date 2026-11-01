import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { MergeTool } from '@/components/merge-tool';

const tool = getTool('merge-pdf');

export const metadata: Metadata = {
  title: 'Merge PDF files privately',
  description: tool?.seo.description,
  robots: { index: false, follow: false },
};

export default function MergePage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="text-sm font-medium text-muted">PDF · On this device</p>
      <h1 className="mt-2 text-4xl font-semibold">Merge PDF</h1>
      <p className="mt-3 max-w-2xl text-lg">
        Add two or more PDFs, put them in the order you want, and download one PDF. The originals
        stay where they are.
      </p>
      <div className="mt-8">
        <MergeTool limitations={tool?.limitations ?? []} />
      </div>
    </main>
  );
}
