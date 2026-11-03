import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { HeaderTool } from '@/components/header-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-headers-footers')!;

export const metadata: Metadata = {
  title: 'PDF headers and footers privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function HeaderPage() {
  return (
    <ToolPageFrame tool={tool} intro="Place one line at the top, the bottom, or both, and preview it first.">
      <HeaderTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
