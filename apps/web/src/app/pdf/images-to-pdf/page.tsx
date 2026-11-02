import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ImagesTool } from '@/components/images-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('images-to-pdf')!;

export const metadata: Metadata = {
  title: 'Images to PDF privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function ImagesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Put each PNG or JPEG on its own page, without stretching it.">
      <ImagesTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
