import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { CropTool } from '@/components/crop-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('crop-pdf')!;

export const metadata: Metadata = toolMetadata(tool);

export default function CropPage() {
  return (
    <ToolPageFrame tool={tool} intro="Trim an even margin from the pages you choose.">
      <CropTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
