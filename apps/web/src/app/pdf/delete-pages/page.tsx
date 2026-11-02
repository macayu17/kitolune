import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RangeTool } from '@/components/range-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('delete-pdf-pages')!;

export const metadata: Metadata = {
  title: 'Delete pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function DeletePagesPage() {
  return (
    <ToolPageFrame tool={tool} intro="Leave out the pages you name. At least one page stays.">
      <RangeTool kind="delete" limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
