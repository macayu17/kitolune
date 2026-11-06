import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ResizeTool } from '@/components/resize-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('resize-pdf')!;

export const metadata: Metadata = toolMetadata(tool);

export default function ResizePage() {
  return (
    <ToolPageFrame tool={tool} intro="Scale pages, or fit them onto Letter or A4.">
      <ResizeTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
