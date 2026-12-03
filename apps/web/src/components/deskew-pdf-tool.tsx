'use client';

import { useState } from 'react';
import { createMergeRunner, JobError } from '@kitolune/processing-core';
import { createImageWorker, createMergeWorker } from '@/lib/merge-worker';
import { runImageJob } from '@/lib/image-job';
import { renderPageImages } from '@/lib/page-preview';
import { usePageFrame } from './adjust-preview';
import { usePdfFile } from './pdf-session';
import { StudioFileTool } from './studio-file-tool';

function DeskewPreview({ page, angle }: { page: number; angle: number }) {
  const { file } = usePdfFile();
  const { frame, status } = usePageFrame(file, page);
  return (
    <div className="relative grid min-h-40 place-items-center overflow-hidden rounded-control border border-line bg-surface-2 p-7">
      {frame ? (
        <img
          src={frame.url}
          alt={`Straightening preview for page ${page + 1}`}
          className="max-h-80 max-w-full object-contain"
          style={{ transform: `rotate(${angle}deg)` }}
        />
      ) : (
        <p role="status" className="text-sm text-muted">
          {status === 'unavailable' ? 'Preview unavailable.' : 'Preparing the preview…'}
        </p>
      )}
      {frame ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 top-1/2 border-t border-dashed border-accent"
        />
      ) : null}
    </div>
  );
}

export function DeskewPdfTool({ limitations }: { limitations: string[] }) {
  const [angles, setAngles] = useState<number[]>([]);
  const [page, setPage] = useState(0);
  const [tooMany, setTooMany] = useState(false);
  const angle = angles[page] ?? 0;
  return (
    <StudioFileTool
      limitations={limitations}
      action="Save straightened PDF"
      cancelName="straightening"
      downloadLabel="Download straightened PDF"
      confirmTitle="Clear the straightened PDF?"
      ready={angles.some((value) => value !== 0)}
      onFile={(count) => {
        setTooMany(count > 12);
        setAngles(count > 12 ? [] : new Array<number>(count).fill(0));
        setPage(0);
      }}
      run={async (file, signal) => {
        const pages: File[] = [];
        let bytes = 0;
        for (const [index, correction] of angles.entries()) {
          const [rendered] =
            (await renderPageImages(file, {
              pages: [index],
              dpi: 150,
              format: 'image/png',
              transparent: false,
              signal,
            })) ?? [];
          if (!rendered) throw new Error('This browser could not render the scan.');
          const result = await runImageJob(
            createImageWorker,
            {
              kind: 'render',
              id: 'pdf-deskew',
              files: [
                { name: 'page.png', type: 'image/png', buffer: await rendered.blob.arrayBuffer() },
              ],
              options: {
                edge: 1,
                brightness: 0,
                turn: 0,
                text: '',
                color: '',
                straighten: correction,
                trim: 10,
                level: 245,
              },
            },
            signal,
          );
          const shot = result.shots[0];
          if (!shot) throw new Error('A page could not be straightened.');
          bytes += shot.buffer.byteLength;
          if (bytes > 48 * 1024 * 1024)
            throw new JobError(
              'invalid-input',
              'The exported images exceed 48 MiB. Try fewer pages.',
            );
          pages.push(new File([shot.buffer], `page-${index + 1}.jpg`, { type: shot.type }));
        }
        const runner = createMergeRunner(createMergeWorker);
        try {
          const saved = await runner.save(
            'images',
            pages,
            { margin: 0, pageSize: 'fit' },
            { signal, onProgress() {} },
          );
          saved.revoke();
          return {
            blob: saved.blob,
            name: 'straightened.pdf',
            detail: `${saved.pageCount} pages ready.`,
          };
        } finally {
          runner.dispose();
        }
      }}
    >
      {tooMany ? (
        <p role="alert" className="text-danger">
          Choose a scan with up to 12 pages.
        </p>
      ) : null}
      {angles.length ? (
        <div className="space-y-3">
          <label className="tool-option-field">
            Page to straighten
            <select value={page} onChange={(event) => setPage(Number(event.target.value))}>
              {angles.map((_, index) => (
                <option key={index} value={index}>
                  Page {index + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="tool-option-field">
            Correction angle ({angle}°)
            <input
              type="range"
              min="-15"
              max="15"
              step="0.5"
              value={angle}
              onChange={(event) => {
                const next = Number(event.target.value);
                setAngles((current) =>
                  current.map((value, index) => (index === page ? next : value)),
                );
              }}
            />
          </label>
          <DeskewPreview page={page} angle={angle} />
          <p className="text-sm text-muted">
            The exported copy contains page images. Use OCR PDF if you need selectable text.
          </p>
        </div>
      ) : null}
    </StudioFileTool>
  );
}
