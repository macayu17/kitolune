import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ReverseTool } from '@/components/reverse-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('reverse-pdf-pages')!;

export const metadata: Metadata = {
  title: 'Reverse pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function ReversePage() {
  return (
    <ToolPageFrame tool={tool} intro="Put the last page first and keep the rest in reverse order.">
      <ReverseTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
