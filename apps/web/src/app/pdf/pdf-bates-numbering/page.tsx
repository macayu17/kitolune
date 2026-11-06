import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { BatesTool } from '@/components/bates-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-bates-numbering')!;

export const metadata: Metadata = toolMetadata(tool);

export default function BatesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Preview the number at the bottom right before you download.">
      <BatesTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
