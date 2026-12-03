import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { StudioLoader } from '@/components/studio-loader';
import { getTool } from '@kitolune/tool-registry';
import { ToolPageFrame } from '@/components/tool-page-frame';

export const metadata: Metadata = toolMetadata(getTool('pdf-studio'));

export default function StudioPage() {
  return (
    <ToolPageFrame
      tool={getTool('pdf-studio')!}
      intro="Highlight text, draw, and add notes to a PDF on your device."
    >
      <StudioLoader />
    </ToolPageFrame>
  );
}
