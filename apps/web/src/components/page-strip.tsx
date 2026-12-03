'use client';

import { useEffect, useState } from 'react';
import { renderDocumentPages } from '@/lib/page-preview';

const MAX_PAGES = 40;

/**
 * The first pages of a PDF as thumbnails, drawn on this device as soon as a file is chosen,
 * so people can see what they are working on (and what they will download) without opening it elsewhere.
 */
export function PageStrip({
  file,
  label,
  pageCount,
  mark,
  compact = false,
}: {
  /** A PDF, or the blob: URL of one (as made for a download link). */
  file: Blob | string | null;
  label: string;
  pageCount?: number;
  /** Optional badge per page (0-based index), such as "PDF 2" or "↻ 90°". */
  mark?: (index: number) => string | undefined;
  compact?: boolean;
}) {
  const [pages, setPages] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');

  useEffect(() => {
    if (
      !file ||
      (typeof file === 'string' ? !file.startsWith('blob:') : file.size > 64 * 1024 * 1024)
    ) {
      setPages([]);
      setState(file ? 'unavailable' : 'idle');
      return;
    }
    const controller = new AbortController();
    let urls: string[] = [];
    setPages([]);
    setState('loading');
    const blob =
      typeof file === 'string'
        ? fetch(file, { signal: controller.signal }).then((response) => {
            if (!response.ok) throw new Error('The local PDF preview could not be opened.');
            return response.blob();
          })
        : Promise.resolve(file);
    void blob
      .then((loaded) =>
        renderDocumentPages(
          loaded instanceof File
            ? loaded
            : new File([loaded], 'result.pdf', { type: 'application/pdf' }),
          { edge: compact ? 120 : 180, maxPages: MAX_PAGES, signal: controller.signal },
        ),
      )
      .catch(() => null)
      .then((result) => {
        if (controller.signal.aborted) {
          for (const url of result ?? []) URL.revokeObjectURL(url);
          return;
        }
        urls = result ?? [];
        setPages(urls);
        setState(result?.length ? 'ready' : 'unavailable');
      });
    return () => {
      controller.abort();
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [file, compact]);

  if (state === 'idle' || state === 'unavailable') return null;
  const more = (pageCount ?? 0) - pages.length;
  return (
    <figure
      className={`page-strip${compact ? ' page-strip-compact' : ''}`}
      aria-busy={state === 'loading'}
    >
      <figcaption>
        {label}
        {state === 'loading' ? <span> · drawing pages…</span> : null}
      </figcaption>
      <ol aria-label="Page thumbnails" tabIndex={pages.length ? 0 : undefined}>
        {pages.map((url, index) => (
          <li key={url}>
            <img src={url} alt={`Page ${index + 1}`} loading="lazy" />
            <span className="page-strip-number">{index + 1}</span>
            {mark?.(index) ? <span className="page-strip-mark">{mark(index)}</span> : null}
          </li>
        ))}
        {more > 0 && state === 'ready' ? (
          <li className="page-strip-more">
            +{more} more {more === 1 ? 'page' : 'pages'}
          </li>
        ) : state === 'ready' && pageCount === undefined && pages.length === MAX_PAGES ? (
          <li className="page-strip-more">Preview shows up to {MAX_PAGES} pages</li>
        ) : null}
      </ol>
    </figure>
  );
}

/** The pages of a PDF download, shown above its link so people can check it first. */
export function ResultPreview({ url, name }: { url: string | null; name: string }) {
  if (!url || !/\.pdf$/i.test(name)) return null;
  return <PageStrip file={url} label="Result preview. This is exactly what downloads." />;
}
