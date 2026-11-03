import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { HalfTool } from '@/components/half-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('split-pdf-in-half')!;

export const metadata: Metadata = {
  title: 'Split PDF in half privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function HalfPage() {
  return (
    <ToolPageFrame tool={tool} intro="See the cut before each chosen page becomes two pages.">
      <HalfTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
