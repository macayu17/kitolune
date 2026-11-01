'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Upload } from 'lucide-react';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { FileDropzone } from '@kitolune/ui';
import { stagePdfFiles } from '@/lib/pending-files';

export function HomeDrop() {
  const router = useRouter();
  const [message, setMessage] = useState('Choose two or more PDFs to get started.');

  return (
    <div className="home-drop-panel">
      <h2 className="home-picker-heading">
        Start with your files <span>PDF / LOCAL</span>
      </h2>
      <FileDropzone
        label="Choose PDF files"
        description="Drop your PDFs here to start a merge"
        icon={<Upload size={24} strokeWidth={1.6} />}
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
      <p className="home-drop-status" role="status">
        {message}
      </p>
    </div>
  );
}
