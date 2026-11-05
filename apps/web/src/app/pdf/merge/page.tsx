import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { MergeTool } from '@/components/merge-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('merge-pdf');

export const metadata: Metadata = {
  title: 'Merge PDF files privately',
  description: tool?.seo.description,
  robots: { index: false, follow: false },
};

export default function MergePage() {
  return (
    <ToolPageFrame
      tool={tool!}
      intro="Bring your PDFs together, in the order that works for you."
      className="merge-page"
    >
      <div className="merge-stage">
        <MergeTool limitations={tool?.limitations ?? []} />
      </div>
    </ToolPageFrame>
  );
}
