import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { TextPdfTool } from '@/components/text-pdf-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('text-to-pdf')!;

export const metadata: Metadata = {
  title: 'Text to PDF privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function TextPdfPage() {
  return (
    <ToolPageFrame tool={tool} intro="See the letter page while you type, then download when it looks right.">
      <TextPdfTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
