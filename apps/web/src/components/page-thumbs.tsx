'use client';

import { useEffect, useState } from 'react';
import { renderChosenPages } from '@/lib/page-preview';

const PREVIEW_LIMIT = 36;

export function usePageThumbs(file: File | null, pages: number[]): ReadonlyMap<number, string> {
  const key = pages.slice(0, PREVIEW_LIMIT).join(',');
  const [thumbs, setThumbs] = useState<ReadonlyMap<number, string>>(new Map());

  useEffect(() => {
    if (!file || key.length === 0) {
      setThumbs(new Map());
      return;
    }
    const wanted = key.split(',').map(Number);
    const controller = new AbortController();
    let created: Array<string | null> = [];
    void renderChosenPages(file, { edge: 96, pages: wanted, signal: controller.signal }).then(
      (next) => {
        if (!next || controller.signal.aborted) {
          next?.forEach((url) => {
            if (url) URL.revokeObjectURL(url);
          });
          return;
        }
        created = next;
        const mapped = new Map<number, string>();
        wanted.forEach((page, index) => {
          const url = next[index];
          if (url) mapped.set(page, url);
        });
        setThumbs(mapped);
      },
    );
    return () => {
      controller.abort();
      for (const url of created) if (url) URL.revokeObjectURL(url);
    };
  }, [file, key]);

  return thumbs;
}

export function PageFace({ url, page }: { url: string | undefined; page: number }) {
  return url ? (
    <img src={url} alt="" width={72} height={96} />
  ) : (
    <span className="page-face" aria-hidden="true">
      {page}
    </span>
  );
}
