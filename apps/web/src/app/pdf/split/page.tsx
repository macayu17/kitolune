import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { SplitTool } from '@/components/split-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('split-pdf')!;
export const metadata: Metadata = toolMetadata(tool);

export default function SplitPage() {
  return (
    <ToolPageFrame
      tool={tool}
      intro="Keep the pages you need, in separate files."
      className="split-page"
    >
      <SplitTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
