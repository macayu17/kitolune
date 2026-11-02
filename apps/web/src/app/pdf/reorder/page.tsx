import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ReorderTool } from '@/components/reorder-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('reorder-pdf')!;

export const metadata: Metadata = {
  title: 'Reorder pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function ReorderPage() {
  return (
    <ToolPageFrame tool={tool} intro="Drag a page or move it with the keyboard. Every page stays.">
      <ReorderTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
