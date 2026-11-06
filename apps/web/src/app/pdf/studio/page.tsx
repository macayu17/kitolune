import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { StudioLoader } from '@/components/studio-loader';
import { getTool } from '@kitolune/tool-registry';
import { ToolPageFrame } from '@/components/tool-page-frame';

export const metadata: Metadata = toolMetadata(getTool('pdf-studio'));

export default function StudioPage() {
  return (
    <ToolPageFrame tool={getTool('pdf-studio')!} intro="Experimental viewer · read only">
      <p className="mt-3 max-w-2xl">
        Open a PDF on this device. Navigate pages, zoom, and search its text without changing the
        original. Editing, forms, redaction, and encryption are unavailable.
      </p>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        This experimental viewer requires worker canvas support. Selecting and copying page text is
        not available; complex fonts and encrypted PDFs have limited support.
      </p>
      <StudioLoader />
    </ToolPageFrame>
  );
}
