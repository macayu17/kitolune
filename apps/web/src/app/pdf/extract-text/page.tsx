import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ExtractTextTool } from '@/components/extract-text-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('extract-pdf-text')!;

export const metadata: Metadata = {
  title: 'Extract text privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function ExtractTextPage() {
  return (
    <ToolPageFrame tool={tool} intro="Read the text layer and save it when you are ready.">
      <ExtractTextTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
