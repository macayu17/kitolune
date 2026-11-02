import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { SplitTool } from '@/components/split-tool';

const tool = getTool('split-pdf')!;
export const metadata: Metadata = {
  title: 'Split PDF into pages or ranges privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function SplitPage() {
  return (
    <main className="site-container split-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Split PDF</span>
      </nav>
      <div className="tool-page-heading">
        <div>
          <h1>Split PDF</h1>
          <p>Keep the pages you need, in separate files.</p>
        </div>
        <a className="offline-label" href="/offline/">
          Offline after setup
        </a>
      </div>
      <SplitTool limitations={tool.limitations} />
    </main>
  );
}
