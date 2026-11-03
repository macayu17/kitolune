import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { PdfToImagesTool } from '@/components/pdf-to-images-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-to-images')!;

export const metadata: Metadata = {
  title: 'PDF to images privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function PdfToImagesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Turn the pages you choose into PNG or JPEG images.">
      <PdfToImagesTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
