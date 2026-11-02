import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RotateTool } from '@/components/rotate-tool';

const tool = getTool('rotate-pdf')!;
export const metadata: Metadata = {
  title: 'Rotate PDF pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function RotatePage() {
  return (
    <main className="site-container rotate-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Rotate PDF</span>
      </nav>
      <div className="tool-page-heading">
        <div>
          <h1>Rotate PDF</h1>
          <p>Turn selected pages clockwise, on this device.</p>
        </div>
        <a className="offline-label" href="/offline/">
          Offline after setup
        </a>
      </div>
      <RotateTool limitations={tool.limitations} />
    </main>
  );
}
