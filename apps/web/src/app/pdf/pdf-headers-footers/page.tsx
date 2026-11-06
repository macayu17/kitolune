import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { HeaderTool } from '@/components/header-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-headers-footers')!;

export const metadata: Metadata = toolMetadata(tool);

export default function HeaderPage() {
  return (
    <ToolPageFrame
      tool={tool}
      intro="Place one line at the top, the bottom, or both, and preview it first."
    >
      <HeaderTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
