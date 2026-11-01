'use client';

import dynamic from 'next/dynamic';

export const StudioLoader = dynamic(
  () => import('@/components/studio-viewer').then((mod) => mod.StudioViewer),
  {
    ssr: false,
    loading: () => <p className="mt-8 text-muted">Preparing the experimental viewer.</p>,
  },
);
