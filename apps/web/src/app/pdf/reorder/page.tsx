import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ReorderTool } from '@/components/reorder-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('reorder-pdf')!;

export const metadata: Metadata = toolMetadata(tool);

export default function ReorderPage() {
  return (
    <ToolPageFrame tool={tool} intro="Drag a page or move it with the keyboard. Every page stays.">
      <ReorderTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
