'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { FileDropzone } from '@kitolune/ui';
import { stagePdfFiles } from '@/lib/pending-files';

export function HomeDrop() {
  const router = useRouter();
  const [message, setMessage] = useState('Drop a PDF, or choose Merge PDF.');

  return (
    <div>
      <FileDropzone
        label="Drop a PDF to merge"
        description="The file is checked on this device. It is not uploaded. Images and other tools are not in this build."
        accept="application/pdf"
        multiple
        onFiles={(files) => {
          void (async () => {
            const pdfs: File[] = [];
            for (const file of files) {
              const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
              if (isPdfBytes(header)) pdfs.push(file);
            }
            if (pdfs.length === 0) {
              setMessage('That file does not start with a PDF signature.');
              return;
            }
            stagePdfFiles(pdfs);
            router.push('/pdf/merge/');
          })().catch(() => setMessage('Those files could not be read. Choose them again.'));
        }}
      />
      <p className="mt-3 text-sm text-muted" role="status">
        {message}
      </p>
    </div>
  );
}
