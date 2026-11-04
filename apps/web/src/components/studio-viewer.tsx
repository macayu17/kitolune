'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { createPluginRegistration } from '@embedpdf/core';
import { EmbedPDF } from '@embedpdf/core/react';
import {
  DocumentContent,
  DocumentManagerPluginPackage,
  useDocumentManagerCapability,
} from '@embedpdf/plugin-document-manager/react';
import { RenderLayer, RenderPluginPackage } from '@embedpdf/plugin-render/react';
import { Scroller, ScrollPluginPackage, useScroll } from '@embedpdf/plugin-scroll/react';
import { SearchLayer, SearchPluginPackage, useSearch } from '@embedpdf/plugin-search/react';
import { Viewport, ViewportPluginPackage } from '@embedpdf/plugin-viewport/react';
import { useZoom, ZoomMode, ZoomPluginPackage } from '@embedpdf/plugin-zoom/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { Button } from '@kitolune/ui';
import { PackError, loadStudioWasm, type LoadedWasm } from '@/lib/studio-pack';
import { createStudioEngine, type StudioEngine } from '@/lib/studio-engine';

const MAX_STUDIO_BYTES = 64 * 1024 * 1024;

const plugins = [
  createPluginRegistration(DocumentManagerPluginPackage, { maxDocuments: 1 }),
  createPluginRegistration(ViewportPluginPackage, { viewportGap: 16 }),
  createPluginRegistration(ScrollPluginPackage),
  createPluginRegistration(RenderPluginPackage, { withForms: true, withAnnotations: true }),
  createPluginRegistration(ZoomPluginPackage, { defaultZoomLevel: ZoomMode.FitWidth }),
  createPluginRegistration(SearchPluginPackage),
];

export function StudioViewer() {
  const [wasm, setWasm] = useState<LoadedWasm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (typeof OffscreenCanvas === 'undefined') {
      setProblem(
        'PDF Studio requires worker canvas support (OffscreenCanvas). This browser cannot run the experimental viewer. Merge PDF is still available.',
      );
      return;
    }
    const controller = new AbortController();
    let loaded: LoadedWasm | null = null;
    let cancelled = false;
    loadStudioWasm(controller.signal)
      .then((result) => {
        if (cancelled) {
          result.revoke();
          return;
        }
        loaded = result;
        setWasm(result);
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setProblem(
            caught instanceof PackError
              ? caught.safeMessage
              : 'The PDFium engine could not be loaded.',
          );
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
      loaded?.revoke();
    };
  }, []);

  if (problem) {
    return (
      <p className="mt-8 text-danger" role="alert">
        {problem}
      </p>
    );
  }
  if (!wasm) {
    return (
      <p className="mt-8 text-muted" role="status">
        Checking the PDFium engine file.
      </p>
    );
  }
  return <EngineHost wasm={wasm} />;
}

function EngineHost({ wasm }: { wasm: LoadedWasm }) {
  const [session, setSession] = useState<StudioEngine | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let current: StudioEngine | undefined;
    void createStudioEngine(wasm, controller.signal)
      .then((next) => {
        current = next;
        if (controller.signal.aborted) next.dispose();
        else setSession(next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => {
      controller.abort();
      current?.dispose();
    };
  }, [wasm]);

  if (error) {
    return (
      <p className="mt-8 text-danger" role="alert">
        PDF Studio requires WebAssembly and worker canvas support. This browser could not start the
        experimental viewer.
      </p>
    );
  }
  if (!session) {
    return (
      <p className="mt-8 text-muted" role="status">
        Starting PDFium on this device.
      </p>
    );
  }
  return (
    <div className="mt-6" data-engine-source={wasm.source}>
      <EmbedPDF engine={session.engine} plugins={plugins}>
        {({ activeDocumentId }) => <StudioShell documentId={activeDocumentId} />}
      </EmbedPDF>
    </div>
  );
}

function StudioShell({ documentId }: { documentId: string | null }) {
  const { provides: manager } = useDocumentManagerCapability();
  const [message, setMessage] = useState(
    'Choose a PDF. It is opened from memory and not uploaded.',
  );
  const [opening, setOpening] = useState(false);
  const openingRef = useRef(false);

  async function open(files: File[]): Promise<void> {
    const file = files[0];
    if (!file || !manager || openingRef.current) return;
    if (file.size > MAX_STUDIO_BYTES) {
      setMessage('This experimental viewer opens files up to 64 MB.');
      return;
    }
    openingRef.current = true;
    setOpening(true);
    try {
      const buffer = await file.arrayBuffer();
      if (!isPdfBytes(new Uint8Array(buffer, 0, Math.min(5, buffer.byteLength)))) {
        setMessage('That file does not start with a PDF signature.');
        return;
      }
      await manager
        .closeAllDocuments()
        .toPromise()
        .catch(() => undefined);
      setMessage('Opening the PDF.');
      await manager.openDocumentBuffer({ buffer, name: file.name }).toPromise();
      setMessage('PDF opened on this device.');
    } catch {
      setMessage('PDFium could not open this file. It may be corrupt or encrypted.');
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  }

  return (
    <div className="space-y-4">
      <FileDropzone
        label="Open a PDF in Studio"
        description="One PDF at a time, up to 64 MB. Viewing only: nothing is edited or saved."
        accept="application/pdf,.pdf"
        disabled={!manager || opening}
        onFiles={(files) => void open(files)}
      />
      <p className="text-sm text-muted" role="status">
        {message}
      </p>
      {documentId ? (
        <Button variant="quiet" onClick={() => void manager?.closeAllDocuments().toPromise()}>
          Close PDF
        </Button>
      ) : null}
      {documentId ? (
        <DocumentContent documentId={documentId}>
          {({ isLoaded, isError, isLoading }) => {
            if (isError) {
              return (
                <p className="text-danger" role="alert">
                  PDFium could not open this file. It may be corrupt or need a password.
                </p>
              );
            }
            if (isLoading || !isLoaded) return <p className="text-muted">Loading pages.</p>;
            return <LoadedDocument documentId={documentId} />;
          }}
        </DocumentContent>
      ) : null}
    </div>
  );
}

function LoadedDocument({ documentId }: { documentId: string }) {
  const { state: scrollState } = useScroll(documentId);
  const { state: zoomState, provides: zoom } = useZoom(documentId);

  return (
    <section aria-label="PDF pages" className="rounded-control border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-2">
        <Button variant="quiet" onClick={() => zoom?.zoomOut()} disabled={!zoom}>
          Zoom out
        </Button>
        <span className="min-w-16 text-center text-sm" aria-live="polite">
          {Math.round(zoomState.currentZoomLevel * 100)}%
        </span>
        <Button variant="quiet" onClick={() => zoom?.zoomIn()} disabled={!zoom}>
          Zoom in
        </Button>
        <Button
          variant="quiet"
          onClick={() => zoom?.requestZoom(ZoomMode.FitWidth)}
          disabled={!zoom}
        >
          Fit width
        </Button>
        <span className="text-sm text-muted" data-testid="studio-page-status">
          Page {scrollState.currentPage} of {scrollState.totalPages}
        </span>
        <SearchBox documentId={documentId} />
      </div>
      <Viewport
        documentId={documentId}
        style={{ height: '70vh' }}
        className="bg-surface-2"
        tabIndex={0}
        aria-label="Page viewport"
      >
        <Scroller
          documentId={documentId}
          renderPage={({ width, height, pageIndex }) => (
            <div style={{ width, height, position: 'relative' }} data-page-index={pageIndex}>
              <RenderLayer
                documentId={documentId}
                pageIndex={pageIndex}
                aria-label={`Page ${pageIndex + 1}`}
              />
              <SearchLayer documentId={documentId} pageIndex={pageIndex} />
            </div>
          )}
        />
      </Viewport>
    </section>
  );
}

function SearchBox({ documentId }: { documentId: string }) {
  const { state, provides: search } = useSearch(documentId);
  const [query, setQuery] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!search) return;
    if (!query.trim()) {
      search.stopSearch();
      return;
    }
    search.searchAllPages(query.trim());
  };

  return (
    <form className="ml-auto flex flex-wrap items-center gap-2" role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor="studio-search">
        Search text in this PDF
      </label>
      <input
        id="studio-search"
        className="min-h-11 w-44 rounded-control border border-line bg-page px-3 text-sm"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search this PDF"
      />
      <Button variant="quiet" type="submit" disabled={!search}>
        Search
      </Button>
      <Button
        variant="quiet"
        onClick={() => search?.previousResult()}
        disabled={!search || state.total === 0}
      >
        Previous
      </Button>
      <Button
        variant="quiet"
        onClick={() => search?.nextResult()}
        disabled={!search || state.total === 0}
      >
        Next
      </Button>
      <span className="text-sm text-muted" aria-live="polite" data-testid="studio-search-count">
        {state.loading ? 'Searching' : state.query ? `${state.total} matches` : ''}
      </span>
    </form>
  );
}
