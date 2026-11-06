import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { HalfTool } from '@/components/half-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('split-pdf-in-half')!;

export const metadata: Metadata = toolMetadata(tool);

export default function HalfPage() {
  return (
    <ToolPageFrame tool={tool} intro="See the cut before each chosen page becomes two pages.">
      <HalfTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
