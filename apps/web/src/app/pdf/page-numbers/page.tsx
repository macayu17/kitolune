import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { PageNumbersTool } from '@/components/page-numbers-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('page-numbers-pdf')!;

export const metadata: Metadata = toolMetadata(tool);

export default function PageNumbersPage() {
  return (
    <ToolPageFrame tool={tool} intro="Number every page, starting at the number you choose.">
      <PageNumbersTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
