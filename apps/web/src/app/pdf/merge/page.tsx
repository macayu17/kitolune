import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { MergeTool } from '@/components/merge-tool';
import { ToolIllustration } from '@/components/tool-illustration';
import { ChevronRight, Laptop } from 'lucide-react';

const tool = getTool('merge-pdf');

export const metadata: Metadata = {
  title: 'Merge PDF files privately',
  description: tool?.seo.description,
  robots: { index: false, follow: false },
};

export default function MergePage() {
  return (
    <main className="site-container merge-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">Merge PDF</span>
      </nav>
      <div className="tool-page-heading">
        <div>
          <h1>Merge PDF</h1>
          <p>Bring your PDFs together, in the order that works for you.</p>
        </div>
        <ToolIllustration id="merge-pdf" />
        <a className="offline-label" href="/offline/">
          <Laptop size={15} aria-hidden="true" /> Offline after setup
        </a>
      </div>
      <div className="merge-stage">
        <MergeTool limitations={tool?.limitations ?? []} />
      </div>
    </main>
  );
}
