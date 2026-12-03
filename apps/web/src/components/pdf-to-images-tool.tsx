'use client';

import { useState } from 'react';
import { zipSync } from 'fflate';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { runImageJob } from '@/lib/image-job';
import { createImageWorker } from '@/lib/merge-worker';
import { renderPageImages, type PdfRasterFormat } from '@/lib/page-preview';
import { AdjustPreview } from './adjust-preview';
import { OptionBreak } from './page-scope';
import { StudioFileTool } from './studio-file-tool';

function pad(page: number): string {
  return String(page).padStart(3, '0');
}

export function PdfToImagesTool({
  limitations,
  initialFormat = 'image/png',
}: {
  limitations: string[];
  initialFormat?: 'image/png' | 'image/jpeg';
}) {
  const [pageCount, setPageCount] = useState(0);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const [dpi, setDpi] = useState<72 | 150 | 300>(72);
  const [format, setFormat] = useState<PdfRasterFormat | 'image/tiff'>(initialFormat);
  const [transparent, setTransparent] = useState(false);
  let indexes: number[] = [];
  let problem: string | null = null;
  if (pageCount) {
    try {
      indexes =
        scope === 'all'
          ? Array.from({ length: pageCount }, (_, index) => index)
          : parsePageSelection(pageCount, ranges);
      if (indexes.length > 24) problem = 'Choose up to 24 pages.';
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }
  const extension = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/tiff': 'tiff',
  }[format];

  return (
    <StudioFileTool
      limitations={limitations}
      action="Create images"
      cancelName="export"
      downloadLabel={indexes.length > 1 ? 'Download image ZIP' : 'Download image'}
      confirmTitle="Remove the images?"
      ready={Boolean(pageCount) && !problem}
      onFile={(count) => {
        setPageCount(count);
        if (count > 0) setRanges((current) => current || '1');
      }}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : indexes.length ? (
          <p className="text-sm text-muted">
            {indexes.length} {indexes.length === 1 ? 'page' : 'pages'} at {dpi} DPI as {extension}.
            One image downloads directly. More than one downloads as a ZIP.
          </p>
        ) : null
      }
      run={async (file, signal) => {
        const images = await renderPageImages(file, {
          pages: indexes,
          dpi,
          format: format === 'image/tiff' ? 'image/png' : format,
          transparent: format === 'image/png' && transparent,
          signal,
        });
        if (signal.aborted) throw new Error('Export cancelled.');
        if (!images?.length) throw new Error('This browser could not render the PDF.');
        if (format === 'image/tiff') {
          if (
            images.reduce((sum, image) => sum + image.width * image.height * 3, 0) >
            32 * 1024 * 1024
          )
            throw new JobError(
              'invalid-input',
              'The TIFF images exceed 32 MiB. Choose fewer pages or a lower DPI.',
            );
          for (const image of images) {
            const result = await runImageJob(
              createImageWorker,
              {
                kind: 'render',
                id: 'pdf-to-tiff',
                files: [
                  { name: 'page.png', type: 'image/png', buffer: await image.blob.arrayBuffer() },
                ],
                options: {
                  edge: 1,
                  dpi,
                  brightness: 0,
                  turn: 0,
                  text: '',
                  color: '',
                  straighten: 0,
                  trim: 10,
                  level: 245,
                },
              },
              signal,
            );
            if (!result.shots[0])
              throw new JobError('engine-error', 'The TIFF could not be encoded.');
            image.blob = new Blob([result.shots[0].buffer], { type: 'image/tiff' });
          }
        }

        if (images.length === 1) {
          const image = images[0]!;
          return {
            blob: image.blob,
            name: `page-${pad(image.page)}.${extension}`,
            detail: `Ready: ${image.width} by ${image.height} pixels. Nothing downloads automatically.`,
          };
        }
        const files: Record<string, Uint8Array> = {};
        for (const image of images) {
          files[`page-${pad(image.page)}.${extension}`] = new Uint8Array(
            await image.blob.arrayBuffer(),
          );
        }
        const zipped = zipSync(files, { level: 0 });
        return {
          blob: new Blob([zipped], { type: 'application/zip' }),
          name: 'kitolune-images.zip',
          detail: `Ready: ${images.length} images. Nothing downloads automatically.`,
        };
      }}
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Image export</legend>
        {(
          [
            [72, '72 DPI'],
            [150, '150 DPI'],
            [300, '300 DPI'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="image-dpi"
              checked={dpi === value}
              onChange={() => setDpi(value)}
            />{' '}
            {label}
          </label>
        ))}
        <OptionBreak />
        <label>
          <input
            type="radio"
            name="image-format"
            checked={format === 'image/png'}
            onChange={() => setFormat('image/png')}
          />{' '}
          PNG
        </label>
        <label>
          <input
            type="radio"
            name="image-format"
            checked={format === 'image/jpeg'}
            onChange={() => setFormat('image/jpeg')}
          />{' '}
          JPEG
        </label>
        <label>
          <input
            type="radio"
            name="image-format"
            checked={format === 'image/webp'}
            onChange={() => setFormat('image/webp')}
          />{' '}
          WebP
        </label>
        <label>
          <input
            type="radio"
            name="image-format"
            checked={format === 'image/tiff'}
            onChange={() => setFormat('image/tiff')}
          />{' '}
          TIFF
        </label>
        <label>
          <input
            type="checkbox"
            checked={transparent}
            disabled={format !== 'image/png'}
            onChange={(event) => setTransparent(event.target.checked)}
          />{' '}
          Transparent background
        </label>
        <OptionBreak />
        <label>
          <input
            type="radio"
            name="image-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="image-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to export
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          included={(index) => indexes.includes(index)}
          note={`${dpi} DPI ${extension.toUpperCase()} preview of the page that will be saved.`}
        />
      ) : null}
    </StudioFileTool>
  );
}
