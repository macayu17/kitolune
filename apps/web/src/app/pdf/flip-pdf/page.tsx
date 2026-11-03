import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { FlipTool } from '@/components/flip-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('flip-pdf')!;

export const metadata: Metadata = {
  title: 'Flip PDF privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function FlipPage() {
  return (
    <ToolPageFrame tool={tool} intro="Mirror the pages you choose, and see the result before you download.">
      <FlipTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
