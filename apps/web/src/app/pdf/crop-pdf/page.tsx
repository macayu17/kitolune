import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { CropTool } from '@/components/crop-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('crop-pdf')!;

export const metadata: Metadata = {
  title: 'Crop PDF privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function CropPage() {
  return (
    <ToolPageFrame tool={tool} intro="Trim an even margin from the pages you choose.">
      <CropTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
