'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode } from 'react';
import { Button } from '@kitolune/ui';

const LazyStudioViewer = dynamic(
  () => import('@/components/studio-viewer').then((mod) => mod.StudioViewer),
  {
    ssr: false,
    loading: () => <p className="mt-8 text-muted">Preparing the experimental viewer.</p>,
  },
);

class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="mt-8" role="alert">
          <p>PDF Studio could not load. A viewer file is missing or unavailable.</p>
          <p className="mt-2 text-sm text-muted">Reconnect and reload this page to try again.</p>
          <Button className="mt-3" onClick={() => window.location.reload()}>
            Reload viewer
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function StudioLoader() {
  return (
    <ViewerBoundary>
      <LazyStudioViewer />
    </ViewerBoundary>
  );
}
