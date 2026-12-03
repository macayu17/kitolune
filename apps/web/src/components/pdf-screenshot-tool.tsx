'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { Button } from '@kitolune/ui';
import { createImageWorker } from '@/lib/merge-worker';
import { runImageJob } from '@/lib/image-job';
import type { ImageRegion } from '@/lib/image-render';
import { renderPageImages } from '@/lib/page-preview';
import { usePageFrame } from './adjust-preview';
import { usePdfFile } from './pdf-session';
import { StudioFileTool } from './studio-file-tool';

const fullPage: ImageRegion = { left: 0, top: 0, right: 100, bottom: 100 };
const edges = ['left', 'top', 'right', 'bottom'] as const;
type Point = { x: number; y: number };

function coordinates(event: PointerEvent<HTMLDivElement>): Point {
  const bounds = event.currentTarget.getBoundingClientRect();
  const percent = (offset: number, length: number) =>
    Math.round(Math.min(100, Math.max(0, (offset / length) * 100)) * 10) / 10;
  return {
    x: percent(event.clientX - bounds.left, bounds.width),
    y: percent(event.clientY - bounds.top, bounds.height),
  };
}

function CapturePreview({
  page,
  region,
  onChange,
}: {
  page: number;
  region: ImageRegion | null;
  onChange: (region: ImageRegion) => void;
}) {
  const { file } = usePdfFile();
  const { frame, status } = usePageFrame(file, page - 1);
  const anchor = useRef<Point | null>(null);
  const [drawing, setDrawing] = useState(false);
  if (!frame)
    return (
      <p className="text-sm text-muted" role="status">
        {status === 'unavailable'
          ? 'Preview unavailable. Set the edges below to capture an area.'
          : 'Preparing the page preview…'}
      </p>
    );
  function select(event: PointerEvent<HTMLDivElement>) {
    if (!anchor.current) return;
    const end = coordinates(event);
    const start = anchor.current;
    if (Math.abs(start.x - end.x) < 1 || Math.abs(start.y - end.y) < 1) return;
    onChange({
      left: Math.min(start.x, end.x),
      right: Math.max(start.x, end.x),
      top: Math.min(start.y, end.y),
      bottom: Math.max(start.y, end.y),
    });
  }
  return (
    <figure className="min-w-0 space-y-2">
      <Button variant="quiet" aria-pressed={drawing} onClick={() => setDrawing(!drawing)}>
        Draw capture area
      </Button>
      <div
        className="relative mx-auto w-full max-w-md overflow-hidden rounded-control border border-line"
        style={{
          touchAction: drawing ? 'none' : undefined,
          cursor: drawing ? 'crosshair' : undefined,
        }}
        data-testid="pdf-capture-preview"
        onPointerDown={(event) => {
          if (!drawing || !event.isPrimary || event.button !== 0) return;
          anchor.current = coordinates(event);
          event.currentTarget.setPointerCapture(event.pointerId);
          event.preventDefault();
        }}
        onPointerMove={select}
        onPointerUp={(event) => {
          select(event);
          anchor.current = null;
        }}
        onLostPointerCapture={() => {
          anchor.current = null;
        }}
      >
        <img
          src={frame.url}
          alt={`Preview of page ${page}`}
          draggable={false}
          className="block h-auto w-full select-none"
        />
        {region ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute border-2 border-accent"
            style={{
              left: `${region.left}%`,
              top: `${region.top}%`,
              right: `${100 - region.right}%`,
              bottom: `${100 - region.bottom}%`,
              boxShadow: '0 0 0 999px rgb(0 0 0 / 0.35)',
            }}
          />
        ) : null}
      </div>
    </figure>
  );
}

export function PdfScreenshotTool({ limitations }: { limitations: string[] }) {
  const [page, setPage] = useState('1');
  const [count, setCount] = useState(0);
  const [dpi, setDpi] = useState<72 | 150 | 300>(150);
  const [values, setValues] = useState({ left: '0', top: '0', right: '100', bottom: '100' });
  const number = Number(page);
  const validPage = Number.isInteger(number) && number > 0 && number <= count;
  const candidate = {
    left: Number(values.left),
    top: Number(values.top),
    right: Number(values.right),
    bottom: Number(values.bottom),
  };
  const valid =
    edges.every(
      (edge) =>
        values[edge].trim() &&
        Number.isFinite(candidate[edge]) &&
        candidate[edge] >= 0 &&
        candidate[edge] <= 100,
    ) &&
    candidate.right > candidate.left &&
    candidate.bottom > candidate.top;
  const setRegion = (region: ImageRegion) =>
    setValues({
      left: String(region.left),
      top: String(region.top),
      right: String(region.right),
      bottom: String(region.bottom),
    });
  return (
    <StudioFileTool
      limitations={limitations}
      action="Capture PNG"
      cancelName="capture"
      downloadLabel="Download screenshot"
      confirmTitle="Clear the screenshot?"
      ready={validPage && valid}
      onFile={(next) => {
        setCount(next);
        setPage('1');
        setRegion(fullPage);
      }}
      run={async (file, signal) => {
        const [result] =
          (await renderPageImages(file, {
            pages: [number - 1],
            dpi,
            format: 'image/png',
            transparent: false,
            signal,
          })) ?? [];
        if (!result) throw new Error('This browser could not render the page.');
        const capture = await runImageJob(
          createImageWorker,
          {
            kind: 'render',
            id: 'pdf-screenshot',
            files: [
              { name: 'page.png', type: 'image/png', buffer: await result.blob.arrayBuffer() },
            ],
            options: {
              region: candidate,
              edge: 1,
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
        const shot = capture.shots[0];
        if (!shot) throw new Error('The screenshot could not be prepared.');
        return {
          blob: new Blob([shot.buffer], { type: shot.type }),
          name: `page-${number}-capture.png`,
          detail: capture.note,
        };
      }}
    >
      {count ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="tool-option-field">
              Page
              <input
                type="number"
                min="1"
                max={count}
                value={page}
                onChange={(event) => setPage(event.target.value)}
              />
            </label>
            <label className="tool-option-field">
              Resolution
              <select
                value={dpi}
                onChange={(event) => setDpi(Number(event.target.value) as typeof dpi)}
              >
                <option value="72">72 DPI</option>
                <option value="150">150 DPI</option>
                <option value="300">300 DPI</option>
              </select>
            </label>
          </div>
          {validPage ? (
            <CapturePreview page={number} region={valid ? candidate : null} onChange={setRegion} />
          ) : null}
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="text-sm font-medium">Capture edges (%)</legend>
            {edges.map((edge) => (
              <label key={edge} className="tool-option-field capitalize">
                {edge}
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={values[edge]}
                  onChange={(event) => setValues({ ...values, [edge]: event.target.value })}
                />
              </label>
            ))}
          </fieldset>
          <Button variant="quiet" onClick={() => setRegion(fullPage)}>
            Use whole page
          </Button>
          {!validPage || !valid ? (
            <p role="alert" className="text-danger">
              Choose a page and valid capture edges.
            </p>
          ) : null}
        </div>
      ) : null}
    </StudioFileTool>
  );
}
