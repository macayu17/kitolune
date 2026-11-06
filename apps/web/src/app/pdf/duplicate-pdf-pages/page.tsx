import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RangeTool } from '@/components/range-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('duplicate-pdf-pages')!;

export const metadata: Metadata = toolMetadata(tool);

export default function DuplicatePage() {
  return (
    <ToolPageFrame
      tool={tool}
      intro="Repeat the pages you name. The other pages stay where they are."
    >
      <RangeTool kind="duplicate" limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
