import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { PdfToImagesTool } from '@/components/pdf-to-images-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-to-images')!;

export const metadata: Metadata = toolMetadata(tool);

export default function PdfToImagesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Turn the pages you choose into PNG, JPEG, WebP, or TIFF images.">
      <PdfToImagesTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
