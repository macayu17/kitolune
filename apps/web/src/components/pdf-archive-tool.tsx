'use client';

import { useState } from 'react';
import { createMergeRunner } from '@kitolune/processing-core';
import { createMergeWorker } from '@/lib/merge-worker';
import { StudioFileTool } from './studio-file-tool';

export function PdfArchiveTool({
  kind,
  limitations,
}: {
  kind: 'attachments' | 'embedded-images';
  limitations: string[];
}) {
  const label = kind === 'attachments' ? 'attachments' : 'images';
  const [ready, setReady] = useState(false);
  return (
    <StudioFileTool
      limitations={limitations}
      ready={ready}
      onFile={(count) => setReady(count > 0)}
      action={`Extract ${label}`}
      cancelName="extraction"
      confirmTitle={`Clear the ${label}?`}
      downloadLabel={
        kind === 'attachments' ? 'Download attachment ZIP' : 'Download embedded image ZIP'
      }
      run={async (file, signal) => {
        const runner = createMergeRunner(createMergeWorker);
        try {
          const result = await runner.save(kind, [file], undefined, {
            signal,
            onProgress() {},
          });
          result.revoke();
          return { blob: result.blob, name: result.suggestedName, detail: 'ZIP is ready.' };
        } finally {
          runner.dispose();
        }
      }}
    >
      <p className="text-sm text-muted">Embedded files are saved together in a ZIP.</p>
    </StudioFileTool>
  );
}
