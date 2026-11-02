import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { ToolPageFrame } from '@/components/tool-page-frame';
import { WatermarkTool } from '@/components/watermark-tool';

const tool = getTool('watermark-pdf')!;

export const metadata: Metadata = {
  title: 'Watermark PDF privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function WatermarkPage() {
  return (
    <ToolPageFrame tool={tool} intro="Draw a short line of text on the pages you choose.">
      <WatermarkTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
