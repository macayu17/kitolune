import type { Metadata } from 'next';
import { getTool } from '@kitolune/tool-registry';
import { RotateTool } from '@/components/rotate-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('rotate-pdf')!;
export const metadata: Metadata = {
  title: 'Rotate PDF pages privately',
  description: tool.seo.description,
  robots: { index: false, follow: false },
};

export default function RotatePage() {
  return (
    <ToolPageFrame
      tool={tool}
      intro="Turn selected pages clockwise, on this device."
      className="rotate-page"
    >
      <RotateTool limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
