import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { NUpTool } from '@/components/nup-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('n-up-pdf')!;

export const metadata: Metadata = toolMetadata(tool);

export default function NUpPage() {
  return (
    <ToolPageFrame tool={tool} intro="See how 2 or 4 pages sit on a sheet before you download.">
      <NUpTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
