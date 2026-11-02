import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RangeTool } from '@/components/range-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('extract-pdf-pages')!;

export const metadata: Metadata = {
  title: 'Extract pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function ExtractPage() {
  return (
    <ToolPageFrame tool={tool} intro="Copy the pages you name into one new PDF.">
      <RangeTool kind="extract" limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
