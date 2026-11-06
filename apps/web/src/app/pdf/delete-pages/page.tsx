import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RangeTool } from '@/components/range-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('delete-pdf-pages')!;

export const metadata: Metadata = toolMetadata(tool);

export default function DeletePagesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Leave out the pages you name. At least one page stays.">
      <RangeTool kind="delete" limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
