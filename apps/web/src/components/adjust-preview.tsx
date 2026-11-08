'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { PageFrame } from '@/lib/page-preview';
import { renderPageFrame } from '@/lib/page-preview';
import { usePdfFile } from './pdf-session';

export function usePageFrame(file: File | null, pageIndex: number, edge = 720) {
  const [preview, setPreview] = useState<{
    file: File | null;
    page: number;
    frame: PageFrame | null;
    status: 'idle' | 'loading' | 'ready' | 'unavailable';
  }>({ file: null, page: -1, frame: null, status: 'idle' });
  useEffect(() => {
    if (!file || pageIndex < 0) {
      setPreview({ file: null, page: -1, frame: null, status: 'idle' });
      return;
    }
    const controller = new AbortController();
    let url: string | null = null;
    setPreview({ file, page: pageIndex, frame: null, status: 'loading' });
    void renderPageFrame(file, pageIndex, controller.signal, edge).then((next) => {
      if (controller.signal.aborted) {
        if (next) URL.revokeObjectURL(next.url);
        return;
      }
      url = next?.url ?? null;
      setPreview({ file, page: pageIndex, frame: next, status: next ? 'ready' : 'unavailable' });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, pageIndex, edge]);
  if (!file || pageIndex < 0) return { frame: null, status: 'idle' as const };
  return preview.file === file && preview.page === pageIndex
    ? preview
    : { frame: null, status: 'loading' as const };
}

function useShownPage(pageCount: number): [number, (page: number) => void] {
  const [page, setPage] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [pageCount]);
  return [Math.min(page, Math.max(0, pageCount - 1)), setPage];
}

export function AdjustPreview({
  file,
  pageCount,
  active = true,
  previewEdge = 720,
  turn = 0,
  mirror,
  crop,
  cut,
  scale,
  fitPage,
  pad,
  filter,
  marksFor,
  included,
  note,
}: {
  file?: File | null;
  pageCount: number;
  active?: boolean;
  previewEdge?: number;
  turn?: 0 | 90 | 180 | 270;
  mirror?: 'horizontal' | 'vertical';
  crop?: number;
  cut?: 'vertical' | 'horizontal';
  scale?: number;
  fitPage?: { width: number; height: number };
  pad?: number;
  filter?: string;
  marksFor?: (pageIndex: number) => PreviewMark[];
  included?: (pageIndex: number) => boolean;
  note?: string;
}) {
  const session = usePdfFile();
  const source = file === undefined ? session.file : file;
  const [page, setPage] = useShownPage(pageCount);
  const { frame, status } = usePageFrame(source, pageCount ? page : -1, previewEdge);
  const pageActive = active && (included ? included(page) : true);
  const shownTurn = pageActive ? turn : 0;
  const shownMirror = pageActive ? mirror : undefined;
  const rotated = shownTurn === 90 || shownTurn === 270;
  const fitted =
    pageActive && fitPage && frame
      ? frame.width > frame.height
        ? {
            width: Math.max(fitPage.width, fitPage.height),
            height: Math.min(fitPage.width, fitPage.height),
          }
        : fitPage
      : pageActive && pad && frame
        ? { width: frame.width + pad * 2, height: frame.height + pad * 2 }
        : null;
  const tooSmall =
    pageActive &&
    !!frame &&
    crop !== undefined &&
    (frame.width - crop * 2 < 72 || frame.height - crop * 2 < 72);

  return (
    <figure className="adjust-preview" aria-label="Adjustment preview">
      <div className="adjust-toolbar">
        <button type="button" disabled={page <= 0} onClick={() => setPage(page - 1)}>
          Previous page
        </button>
        <span>
          Page {pageCount ? page + 1 : 0} of {pageCount}
        </span>
        <button type="button" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)}>
          Next page
        </button>
      </div>
      <div
        className="adjust-slot"
        style={
          frame
            ? {
                aspectRatio: fitted
                  ? `${fitted.width} / ${fitted.height}`
                  : rotated
                    ? `${frame.height} / ${frame.width}`
                    : `${frame.width} / ${frame.height}`,
              }
            : undefined
        }
      >
        {frame ? (
          <img
            src={frame.url}
            alt=""
            style={
              fitted
                ? {
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: '100%',
                    height: '100%',
                    transform: 'translate(-50%, -50%)',
                    objectFit: 'contain',
                    filter,
                  }
                : { ...imageStyle(frame, shownTurn, rotated, shownMirror), filter }
            }
          />
        ) : (
          <p className="adjust-waiting">
            {status === 'unavailable'
              ? 'Page preview is unavailable in this browser. Your PDF can still be processed locally.'
              : status === 'idle'
                ? 'Choose a PDF to preview its pages.'
                : 'Preparing the page preview.'}
          </p>
        )}
        {frame && pageActive && crop !== undefined && !tooSmall ? (
          <div
            className="adjust-crop"
            style={{
              left: `${(crop / frame.width) * 100}%`,
              right: `${(crop / frame.width) * 100}%`,
              top: `${(crop / frame.height) * 100}%`,
              bottom: `${(crop / frame.height) * 100}%`,
            }}
          />
        ) : null}
        {frame && pageActive && cut ? (
          <div className={cut === 'vertical' ? 'adjust-cut-v' : 'adjust-cut-h'} />
        ) : null}
        {frame && pageActive
          ? marksFor?.(page).map((mark) => (
              <span
                key={`${mark.anchor}-${mark.text}`}
                className="adjust-mark"
                style={markStyle(mark, frame)}
              >
                {mark.text}
              </span>
            ))
          : null}
      </div>
      <figcaption>
        {tooSmall
          ? 'That margin leaves this page too small.'
          : !pageActive
            ? 'This page stays as it is.'
            : note}
        {frame && pageActive && crop !== undefined && !tooSmall
          ? ` Keeping ${Math.round(frame.width - crop * 2)} by ${Math.round(frame.height - crop * 2)} points.`
          : ''}
        {frame && pageActive && scale
          ? ` Becomes ${Math.round(frame.width * scale)} by ${Math.round(frame.height * scale)} points.`
          : ''}
        {frame && pageActive && fitted && !pad
          ? ` Fits on ${Math.round(fitted.width)} by ${Math.round(fitted.height)} points.`
          : ''}
        {frame && pageActive && pad ? ` ${pad} points of margin on each edge.` : ''}
      </figcaption>
    </figure>
  );
}

export type PreviewMark = {
  text: string;
  anchor:
    | 'center'
    | 'top'
    | 'bottom'
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  size: number;
  inset?: number;
  opacity?: number;
  angle?: number;
  color?: string;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
};

function imageStyle(
  frame: PageFrame,
  turn: number,
  rotated: boolean,
  mirror: 'horizontal' | 'vertical' | undefined,
): CSSProperties {
  const flip = mirror === 'horizontal' ? 'scaleX(-1)' : mirror === 'vertical' ? 'scaleY(-1)' : '';
  return {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: rotated ? `${(frame.width / frame.height) * 100}%` : '100%',
    height: rotated ? `${(frame.height / frame.width) * 100}%` : '100%',
    transform: `translate(-50%, -50%) rotate(${turn}deg) ${flip}`,
    objectFit: 'fill',
  };
}

function markStyle(mark: PreviewMark, frame: PageFrame): CSSProperties {
  const inset = mark.inset ?? 24;
  const font = `calc(${mark.size} / ${frame.width} * 100cqw)`;
  const shared: CSSProperties = {
    position: 'absolute',
    fontSize: font,
    lineHeight: 1,
    opacity: mark.opacity ?? 1,
    color: mark.color ?? '#1f1f24',
    fontFamily: mark.fontFamily ?? 'Helvetica, Arial, sans-serif',
    fontWeight: mark.fontWeight ?? 400,
    fontStyle: mark.fontStyle ?? 'normal',
    whiteSpace: 'nowrap',
    transform: `rotate(${-(mark.angle ?? 0)}deg)`,
  };
  const x = `${(inset / frame.width) * 100}%`;
  const y = `${(inset / frame.height) * 100}%`;
  if (mark.anchor === 'center')
    return {
      ...shared,
      left: '50%',
      top: '50%',
      transform: `translate(-50%, -50%) rotate(${-(mark.angle ?? 0)}deg)`,
    };
  if (mark.anchor === 'top' || mark.anchor === 'top-center')
    return {
      ...shared,
      left: '50%',
      top: y,
      transform: `translateX(-50%) rotate(${-(mark.angle ?? 0)}deg)`,
    };
  if (mark.anchor === 'bottom' || mark.anchor === 'bottom-center')
    return {
      ...shared,
      left: '50%',
      bottom: y,
      transform: `translateX(-50%) rotate(${-(mark.angle ?? 0)}deg)`,
    };
  if (mark.anchor === 'top-left') return { ...shared, left: x, top: y };
  if (mark.anchor === 'top-right') return { ...shared, right: x, top: y };
  if (mark.anchor === 'bottom-left') return { ...shared, left: x, bottom: y };
  return { ...shared, right: x, bottom: y };
}

export function fontFamily(font: string): { fontFamily: string; fontWeight: number } {
  const bold = font.endsWith('bold');
  const face = font.startsWith('times')
    ? 'Times New Roman, Times, serif'
    : font.startsWith('courier')
      ? 'Courier New, Courier, monospace'
      : 'Helvetica, Arial, sans-serif';
  return { fontFamily: face, fontWeight: bold ? 700 : 400 };
}

export function SheetPreview({ slots, pages }: { slots: 2 | 4; pages: Array<PageFrame | null> }) {
  return (
    <figure className="adjust-preview" aria-label="Adjustment preview">
      <div className={slots === 2 ? 'sheet-grid sheet-two' : 'sheet-grid sheet-four'}>
        {Array.from({ length: slots }, (_, index) => {
          const frame = pages[index];
          return (
            <div key={index} className="sheet-cell">
              {frame ? <img src={frame.url} alt="" /> : <span>{index + 1}</span>}
            </div>
          );
        })}
      </div>
      <figcaption>
        {slots === 2 ? 'Two pages on a landscape sheet.' : 'Four pages on a portrait sheet.'}
      </figcaption>
    </figure>
  );
}

export function ImageFitPreview({
  src,
  margin,
  pageSize,
  fit,
  orientation,
}: {
  src: string;
  margin: 0 | 18 | 36;
  pageSize: 'fit' | 'a4' | 'letter';
  fit: 'contain' | 'original';
  orientation: 'auto' | 'portrait' | 'landscape';
}) {
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  const landscape =
    orientation === 'landscape' ||
    (orientation === 'auto' && !!image && image.width > image.height);
  const page =
    pageSize === 'fit'
      ? null
      : pageSize === 'a4'
        ? landscape
          ? { width: 841.89, height: 595.28 }
          : { width: 595.28, height: 841.89 }
        : landscape
          ? { width: 792, height: 612 }
          : { width: 612, height: 792 };
  let imageStyle: CSSProperties = { maxWidth: '100%', maxHeight: '100%' };
  if (page && image) {
    const innerW = page.width - margin * 2;
    const innerH = page.height - margin * 2;
    let scale = Math.min(innerW / image.width, innerH / image.height);
    if (fit === 'original') scale = Math.min(scale, 1);
    imageStyle = {
      width: `${((image.width * scale) / page.width) * 100}%`,
      height: 'auto',
    };
  }
  return (
    <figure className="adjust-preview" aria-label="Adjustment preview">
      <div
        className="image-sheet"
        style={page ? { aspectRatio: `${page.width} / ${page.height}` } : undefined}
      >
        <img
          src={src}
          alt=""
          style={imageStyle}
          onLoad={(event) =>
            setImage({
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            })
          }
        />
      </div>
      <figcaption>
        {pageSize === 'fit'
          ? 'The page wraps this image, with the margin you chose.'
          : 'The image stays centered on the page size you chose.'}
      </figcaption>
    </figure>
  );
}

export function TextPagePreview({ text }: { text: string }) {
  if (!text.trim()) return null;
  const sample = text.replace(/\r\n/g, '\n');
  return (
    <figure className="adjust-preview" aria-label="Adjustment preview">
      <div className="text-sheet">
        <p>{sample.slice(0, 1200)}</p>
      </div>
      <figcaption>Letter page. The download wraps lines that do not fit.</figcaption>
    </figure>
  );
}
