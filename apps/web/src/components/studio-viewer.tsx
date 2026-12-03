'use client';

import { FileDropzone } from '@/components/local-file-drop';

import { createPluginRegistration } from '@embedpdf/core';
import { EmbedPDF, useDocumentPermissions } from '@embedpdf/core/react';
import {
  DocumentContent,
  DocumentManagerPluginPackage,
  useDocumentManagerCapability,
} from '@embedpdf/plugin-document-manager/react';
import {
  AnnotationLayer,
  AnnotationPluginPackage,
  useAnnotation,
  useAnnotationCapability,
} from '@embedpdf/plugin-annotation/react';
import { ExportPluginPackage, useExport } from '@embedpdf/plugin-export/react';
import { HistoryPluginPackage, useHistoryCapability } from '@embedpdf/plugin-history/react';
import {
  GlobalPointerProvider,
  InteractionManagerPluginPackage,
  PagePointerProvider,
} from '@embedpdf/plugin-interaction-manager/react';
import {
  SelectionLayer,
  SelectionPluginPackage,
  useSelectionCapability,
} from '@embedpdf/plugin-selection/react';
import { RenderLayer, RenderPluginPackage } from '@embedpdf/plugin-render/react';
import { Scroller, ScrollPluginPackage, useScroll } from '@embedpdf/plugin-scroll/react';
import { SearchLayer, SearchPluginPackage, useSearch } from '@embedpdf/plugin-search/react';
import { Viewport, ViewportPluginPackage } from '@embedpdf/plugin-viewport/react';
import { useZoom, ZoomMode, ZoomPluginPackage } from '@embedpdf/plugin-zoom/react';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Copy,
  Download,
  FileMinus,
  Highlighter,
  ImagePlus,
  MousePointer2,
  MoveHorizontal,
  MoveUpRight,
  PenLine,
  Redo2,
  RotateCw,
  Search,
  Square,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import type { MergeRunner } from '@kitolune/processing-core';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { Button } from '@kitolune/ui';
import { PdfAnnotationSubtype, PdfBlendMode } from '@embedpdf/models';
import { PackError, loadStudioWasm, type LoadedWasm } from '@/lib/studio-pack';
import { createStudioEngine, type StudioEngine } from '@/lib/studio-engine';

const MIB = 1024 * 1024;
// PDFium copies the file into WebAssembly memory; small-memory devices keep the lower limit.
function studioLimit(): number {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return memory !== undefined && memory <= 4 ? 64 * MIB : 128 * MIB;
}
const inkBehavior = { deactivateToolAfterCreate: false, commitDelay: 0 };

const plugins = [
  createPluginRegistration(DocumentManagerPluginPackage, { maxDocuments: 1 }),
  createPluginRegistration(ViewportPluginPackage, { viewportGap: 16 }),
  createPluginRegistration(ScrollPluginPackage),
  createPluginRegistration(RenderPluginPackage, { withForms: true, withAnnotations: false }),
  createPluginRegistration(ZoomPluginPackage, { defaultZoomLevel: ZoomMode.FitWidth }),
  createPluginRegistration(SearchPluginPackage),
  createPluginRegistration(InteractionManagerPluginPackage),
  createPluginRegistration(SelectionPluginPackage),
  createPluginRegistration(HistoryPluginPackage),
  createPluginRegistration(AnnotationPluginPackage, {
    autoCommit: false,
    autoOpenLinks: false,
    annotationAuthor: 'Kitolune',
    tools: [
      { id: 'ink', behavior: inkBehavior },
      // One click places one item; the next click should edit or deselect, not add another.
      ...['freeText', 'textComment', 'square', 'circle', 'lineArrow', 'stamp'].map((id) => ({
        id,
        behavior: { deactivateToolAfterCreate: true },
      })),
    ],
  }),
  createPluginRegistration(ExportPluginPackage),
];

export function StudioViewer() {
  const [wasm, setWasm] = useState<LoadedWasm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (typeof OffscreenCanvas === 'undefined') {
      setProblem(
        'PDF Studio requires worker canvas support (OffscreenCanvas). This browser cannot open Studio.',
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
        PDF Studio requires WebAssembly and worker canvas support. This browser could not start
        Studio.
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
  const [fileName, setFileName] = useState('');
  // Page changes reopen the edited copy; carry its unsaved state and place across.
  const [carry, setCarry] = useState<{ dirty: boolean; page: number }>({ dirty: false, page: 1 });
  const [reopening, setReopening] = useState(false);
  const openingRef = useRef(false);

  async function open(files: File[]): Promise<void> {
    const file = files[0];
    if (!file || !manager || openingRef.current || documentId) return;
    if (file.size > studioLimit()) {
      setMessage(`Choose a PDF up to ${studioLimit() / MIB} MiB.`);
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
      setFileName(file.name);
      setCarry({ dirty: false, page: 1 });
      await manager.openDocumentBuffer({ buffer, name: file.name }).toPromise();
      setMessage('PDF opened on this device.');
    } catch {
      setMessage('PDFium could not open this file. It may be corrupt or encrypted.');
    } finally {
      openingRef.current = false;
      setOpening(false);
    }
  }

  async function reopen(bytes: Uint8Array, page: number): Promise<void> {
    if (!manager) return;
    setReopening(true);
    try {
      setCarry({ dirty: true, page });
      await manager.closeAllDocuments().toPromise();
      const buffer = new Uint8Array(bytes).buffer;
      await manager.openDocumentBuffer({ buffer, name: fileName }).toPromise();
    } finally {
      setReopening(false);
    }
  }

  return (
    <div className="space-y-4">
      {!manager ? (
        <p className="text-sm text-muted" role="status">
          Preparing Studio controls.
        </p>
      ) : reopening ? (
        <p className="text-sm text-muted" role="status">
          Updating pages.
        </p>
      ) : !documentId || opening ? (
        <>
          <FileDropzone
            label="Open a PDF in Studio"
            description={`One PDF at a time, up to ${studioLimit() / MIB} MiB. Your file stays on this device.`}
            accept="application/pdf,.pdf"
            disabled={opening}
            onFiles={(files) => void open(files)}
          />
          <p className="text-sm text-muted" role="status">
            {message}
          </p>
        </>
      ) : null}
      {documentId ? (
        <DocumentContent documentId={documentId}>
          {({ isLoaded, isError, isLoading }) => {
            if (isError) {
              return (
                <div>
                  <p className="text-danger" role="alert">
                    PDFium could not open this file. It may be corrupt or need a password.
                  </p>
                  <Button
                    variant="quiet"
                    onClick={() => void manager?.closeAllDocuments().toPromise()}
                  >
                    Choose another PDF
                  </Button>
                </div>
              );
            }
            if (isLoading || !isLoaded) return <p className="text-muted">Loading pages.</p>;
            return (
              <LoadedDocument
                key={documentId}
                documentId={documentId}
                fileName={fileName}
                startDirty={carry.dirty}
                startPage={carry.page}
                reopen={reopen}
                close={() => manager?.closeAllDocuments().toPromise()}
              />
            );
          }}
        </DocumentContent>
      ) : null}
    </div>
  );
}

type ToolId =
  | null
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'ink'
  | 'freeText'
  | 'textComment'
  | 'square'
  | 'circle'
  | 'lineArrow'
  | 'stamp';

const EDIT_TOOLS: { id: ToolId; label: string; icon: LucideIcon; hint: string }[] = [
  {
    id: null,
    label: 'Select',
    icon: MousePointer2,
    hint: 'Drag over text to select it. Click a mark to change it.',
  },
  {
    id: 'highlight',
    label: 'Highlight',
    icon: Highlighter,
    hint: 'Drag over text to highlight it.',
  },
  {
    id: 'underline',
    label: 'Underline',
    icon: UnderlineIcon,
    hint: 'Drag over text to underline it.',
  },
  {
    id: 'strikeout',
    label: 'Strike out',
    icon: Strikethrough,
    hint: 'Drag over text to strike it out.',
  },
  { id: 'ink', label: 'Draw', icon: PenLine, hint: 'Draw on the page. Use it to sign, too.' },
  {
    id: 'freeText',
    label: 'Add text',
    icon: Type,
    hint: 'Click the page to place a text box, then type.',
  },
  { id: 'textComment', label: 'Add note', icon: StickyNote, hint: 'Click the page to pin a note.' },
  { id: 'square', label: 'Rectangle', icon: Square, hint: 'Drag on the page to draw a rectangle.' },
  { id: 'circle', label: 'Ellipse', icon: Circle, hint: 'Drag on the page to draw an ellipse.' },
  {
    id: 'lineArrow',
    label: 'Arrow',
    icon: MoveUpRight,
    hint: 'Drag on the page to draw an arrow.',
  },
  {
    id: 'stamp',
    label: 'Add image',
    icon: ImagePlus,
    hint: 'Click the page, then choose an image, such as a signature.',
  },
];

const COLOURS = [
  ['Yellow', '#FFCD45'],
  ['Green', '#3FBF6B'],
  ['Blue', '#2F80ED'],
  ['Red', '#E44234'],
  ['Purple', '#8E5BD9'],
  ['Black', '#1F1F1F'],
] as const;

const WIDTHS = [
  ['Thin', 2],
  ['Medium', 4],
  ['Thick', 8],
] as const;

const STROKED = new Set([
  PdfAnnotationSubtype.INK,
  PdfAnnotationSubtype.SQUARE,
  PdfAnnotationSubtype.CIRCLE,
  PdfAnnotationSubtype.LINE,
]);

function colourOf(object: { type: PdfAnnotationSubtype } & Record<string, unknown>): string {
  const value =
    object.type === PdfAnnotationSubtype.FREETEXT ? object.fontColor : object.strokeColor;
  return typeof value === 'string' ? value.toUpperCase() : '';
}

function colourPatch(type: PdfAnnotationSubtype, colour: string): Record<string, string> {
  if (type === PdfAnnotationSubtype.FREETEXT) return { fontColor: colour };
  if (type === PdfAnnotationSubtype.INK) return { strokeColor: colour, color: colour };
  return { strokeColor: colour };
}

function IconButton({
  label,
  icon: Icon,
  ...props
}: { label: string; icon: LucideIcon } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      variant="quiet"
      aria-label={label}
      title={label}
      className="studio-icon w-11 shrink-0"
      {...props}
    >
      <Icon aria-hidden size={18} />
    </Button>
  );
}

function LoadedDocument({
  documentId,
  fileName,
  startDirty,
  startPage,
  reopen,
  close,
}: {
  documentId: string;
  fileName: string;
  startDirty: boolean;
  startPage: number;
  reopen: (bytes: Uint8Array, page: number) => Promise<void>;
  close: () => Promise<unknown> | undefined;
}) {
  const { state: scrollState, provides: scroll } = useScroll(documentId);
  const { state: zoomState, provides: zoom } = useZoom(documentId);
  const { state: marks, provides: annotation } = useAnnotation(documentId);
  const { provides: annotationAll } = useAnnotationCapability();
  const { provides: history } = useHistoryCapability();
  const { provides: selection } = useSelectionCapability();
  const { provides: exporter } = useExport(documentId);
  const { canModifyAnnotations: canAnnotate, canCopyContents: canCopy } =
    useDocumentPermissions(documentId);
  const [revision, setRevision] = useState(startDirty ? 1 : 0);
  const [savedRevision, setSavedRevision] = useState(0);
  const [hasSelection, setHasSelection] = useState(false);
  const [jump, setJump] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [, setStyleRevision] = useState(0);
  const busy = useRef(false);
  const noteField = useRef<HTMLInputElement>(null);
  const lifetime = useRef<AbortController | null>(null);
  const historyScope = history?.forDocument(documentId);
  const dirty = revision !== savedRevision;
  const activeTool = (marks.activeToolId ?? null) as ToolId;
  const hint = EDIT_TOOLS.find(({ id }) => id === activeTool)?.hint;
  const selected =
    marks.selectedUids.length === 1 ? marks.byUid[marks.selectedUids[0]!]?.object : undefined;
  const toolDefaults = activeTool
    ? annotationAll?.getTools().find((tool) => tool.id === activeTool)?.defaults
    : undefined;
  const styleTarget = (activeTool ? toolDefaults : selected) as
    ({ type: PdfAnnotationSubtype } & Record<string, unknown>) | undefined;
  const styled =
    styleTarget &&
    styleTarget.type !== PdfAnnotationSubtype.STAMP &&
    styleTarget.type !== undefined;
  const currentColour = styleTarget ? colourOf(styleTarget) : '';
  const currentWidth = typeof styleTarget?.strokeWidth === 'number' ? styleTarget.strokeWidth : 0;
  const noteTarget =
    selected &&
    selected.type !== PdfAnnotationSubtype.FREETEXT &&
    selected.type !== PdfAnnotationSubtype.STAMP
      ? selected
      : undefined;

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!history) return;
    return history.forDocument(documentId).onHistoryChange(() => setRevision((value) => value + 1));
  }, [history, documentId]);
  useEffect(() => {
    if (!selection) return;
    return selection.forDocument(documentId).onSelectionChange((value) => setHasSelection(!!value));
  }, [selection, documentId]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // A freshly pinned note is empty: put the cursor in it once the page click has finished.
  const noteId = noteTarget?.id;
  const freshNote = noteTarget?.type === PdfAnnotationSubtype.TEXT && !noteTarget.contents;
  useEffect(() => {
    if (!noteId || !freshNote) return;
    const timer = setTimeout(() => noteField.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [noteId, freshNote]);
  const returned = useRef(false);
  useEffect(() => {
    if (returned.current || !scroll || scrollState.totalPages < 1) return;
    returned.current = true;
    const pageNumber = Math.min(startPage, scrollState.totalPages);
    if (pageNumber > 1)
      requestAnimationFrame(() => scroll.scrollToPage({ pageNumber, behavior: 'instant' }));
  }, [scroll, scrollState.totalPages, startPage]);

  async function editedBytes(): Promise<Uint8Array<ArrayBuffer>> {
    if (!annotation || !exporter) throw new Error('Studio is not ready.');
    await annotation.commit().toPromise();
    return new Uint8Array(await exporter.saveAsCopy().toPromise());
  }

  async function save() {
    if (busy.current) return;
    const signal = lifetime.current?.signal;
    busy.current = true;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const bytes = await editedBytes();
      if (signal?.aborted) return;
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName.replace(/\.pdf$/i, '') || 'document'}-edited.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setSavedRevision(revision);
      setNotice('PDF download started.');
    } catch {
      if (!signal?.aborted) setError('Studio could not save the PDF. Your edits are still here.');
    } finally {
      busy.current = false;
      if (!signal?.aborted) setSaving(false);
    }
  }

  async function changePage(kind: 'rotate' | 'delete') {
    if (busy.current) return;
    const pageNumber = scrollState.currentPage;
    if (kind === 'delete') {
      if (scrollState.totalPages < 2) {
        setError('A PDF needs at least one page.');
        return;
      }
      if (!window.confirm(`Delete page ${pageNumber}? Undo cannot bring it back.`)) return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    const signal = lifetime.current?.signal ?? new AbortController().signal;
    let runner: MergeRunner | undefined;
    try {
      const bytes = await editedBytes();
      if (bytes.byteLength > MERGE_LIMITS.maxFileBytes) {
        setError('Page changes work on PDFs up to 32 MiB.');
        return;
      }
      const { createMergeRunner } = await import('@kitolune/processing-core');
      const { createMergeWorker } = await import('@/lib/merge-worker');
      runner = createMergeRunner(createMergeWorker);
      const file = new File([bytes], fileName || 'document.pdf', { type: 'application/pdf' });
      const handlers = { signal, onProgress: () => undefined };
      const result =
        kind === 'rotate'
          ? await runner.rotate(file, { degrees: 90, pages: String(pageNumber) }, handlers)
          : await runner.save('delete', [file], { pages: String(pageNumber) }, handlers);
      const next = new Uint8Array(await result.blob.arrayBuffer());
      result.revoke();
      if (signal.aborted) return;
      await reopen(next, kind === 'delete' ? Math.max(1, pageNumber - 1) : pageNumber);
    } catch {
      if (!signal.aborted) setError('Studio could not change the page. Your edits are still here.');
    } finally {
      runner?.dispose();
      busy.current = false;
      if (!signal.aborted) setSaving(false);
    }
  }

  async function closePdf() {
    if (busy.current || (dirty && !window.confirm('Close this PDF and discard unsaved edits?')))
      return;
    setError('');
    try {
      await close();
    } catch {
      setError('Studio could not close the PDF.');
    }
  }

  function chooseTool(id: ToolId) {
    if (!annotation) return;
    if (id === 'highlight' || id === 'underline' || id === 'strikeout') {
      const scope = selection?.forDocument(documentId);
      const ranges = scope?.getFormattedSelection() ?? [];
      if (ranges.length) {
        const defaults = annotationAll?.getTools().find((tool) => tool.id === id)?.defaults;
        const type =
          id === 'highlight'
            ? PdfAnnotationSubtype.HIGHLIGHT
            : id === 'underline'
              ? PdfAnnotationSubtype.UNDERLINE
              : PdfAnnotationSubtype.STRIKEOUT;
        const colour = (defaults && colourOf(defaults as never)) || '#FFCD45';
        for (const { pageIndex, rect, segmentRects } of ranges) {
          annotation.createAnnotation(pageIndex, {
            type,
            strokeColor: colour,
            ...(id === 'highlight' ? { blendMode: PdfBlendMode.Multiply } : {}),
            id: crypto.randomUUID(),
            pageIndex,
            rect,
            segmentRects,
            created: new Date(),
            flags: ['print'],
            opacity: 1,
          } as never);
        }
        scope?.clear();
        return;
      }
    }
    // A new tool starts fresh: style buttons then style the tool, not a mark picked earlier.
    if (id) annotation.deselectAnnotation();
    annotation.setActiveTool(id);
  }

  function setColour(colour: string) {
    if (!activeTool && selected) {
      annotation?.updateAnnotation(
        selected.pageIndex,
        selected.id,
        colourPatch(selected.type, colour),
      );
    } else if (activeTool && toolDefaults?.type !== undefined) {
      annotationAll?.setToolDefaults(activeTool, colourPatch(toolDefaults.type, colour));
      setStyleRevision((value) => value + 1);
    }
  }

  function setWidth(width: number) {
    if (!activeTool && selected) {
      annotation?.updateAnnotation(selected.pageIndex, selected.id, { strokeWidth: width });
    } else if (activeTool) {
      annotationAll?.setToolDefaults(activeTool, { strokeWidth: width });
      setStyleRevision((value) => value + 1);
    }
  }

  function goToPage(event: FormEvent) {
    event.preventDefault();
    const pageNumber = Number(jump);
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > scrollState.totalPages)
      return;
    scroll?.scrollToPage({ pageNumber, behavior: 'instant' });
    setJump('');
  }

  const toolsLocked = !annotation || saving;
  return (
    <section
      aria-label="PDF pages"
      className="studio min-w-0 overflow-hidden rounded-control border border-line bg-surface"
    >
      <div className="flex items-center gap-2 border-b border-line p-2">
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate font-medium" title={fileName}>
            {fileName}
          </p>
          <p className="truncate text-sm text-muted" role="status">
            {saving
              ? 'Working…'
              : notice && !dirty
                ? notice
                : dirty
                  ? 'Unsaved changes'
                  : 'No changes yet'}
          </p>
        </div>
        <IconButton label="Close PDF" icon={X} disabled={saving} onClick={() => void closePdf()} />
        <Button
          className="shrink-0"
          disabled={!exporter || !annotation || saving}
          onClick={() => void save()}
        >
          <Download aria-hidden size={18} />
          Download PDF
        </Button>
      </div>
      {error ? (
        <p className="border-b border-line px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="studio-row" role="toolbar" aria-label="Editing tools">
        {EDIT_TOOLS.map(({ id, label, icon }) => (
          <IconButton
            key={label}
            label={label}
            icon={icon}
            aria-pressed={activeTool === id}
            disabled={toolsLocked || (id !== null && !canAnnotate)}
            onClick={() => chooseTool(id)}
          />
        ))}
        <span className="studio-divider" aria-hidden />
        <IconButton
          label="Undo"
          icon={Undo2}
          disabled={!historyScope?.canUndo() || saving}
          onClick={() => historyScope?.undo()}
        />
        <IconButton
          label="Redo"
          icon={Redo2}
          disabled={!historyScope?.canRedo() || saving}
          onClick={() => historyScope?.redo()}
        />
        <IconButton
          label="Remove mark"
          icon={Trash2}
          disabled={!canAnnotate || !selected || saving}
          onClick={() => selected && annotation?.deleteAnnotation(selected.pageIndex, selected.id)}
        />
        <IconButton
          label="Copy text"
          icon={Copy}
          disabled={!canCopy || !hasSelection || saving}
          onClick={() => {
            selection?.forDocument(documentId).copyToClipboard();
            setNotice('Text copied.');
          }}
        />
      </div>
      {styled || noteTarget || hint ? (
        <div className="studio-row studio-style">
          {styled ? (
            <>
              <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Colour">
                {COLOURS.map(([name, value]) => (
                  <button
                    key={name}
                    type="button"
                    className="studio-swatch"
                    style={{ backgroundColor: value }}
                    aria-label={name}
                    title={name}
                    aria-pressed={currentColour === value.toUpperCase()}
                    disabled={saving}
                    onClick={() => setColour(value)}
                  />
                ))}
              </div>
              {STROKED.has(styleTarget.type) ? (
                <div
                  className="flex shrink-0 items-center gap-1"
                  role="group"
                  aria-label="Thickness"
                >
                  {WIDTHS.map(([name, value]) => (
                    <button
                      key={name}
                      type="button"
                      className="studio-width"
                      aria-label={name}
                      title={name}
                      aria-pressed={currentWidth === value}
                      disabled={saving}
                      onClick={() => setWidth(value)}
                    >
                      <span style={{ height: value }} />
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
          {noteTarget ? (
            <label className="flex min-w-48 flex-1 items-center gap-2 text-sm">
              <span className="shrink-0 text-muted">Note</span>
              <input
                key={noteTarget.id}
                className="min-h-11 w-full rounded-control border border-line bg-page px-3"
                defaultValue={typeof noteTarget.contents === 'string' ? noteTarget.contents : ''}
                placeholder="Write a note on this mark"
                ref={noteField}
                disabled={!canAnnotate || saving}
                onChange={(event) =>
                  annotation?.updateAnnotation(noteTarget.pageIndex, noteTarget.id, {
                    contents: event.target.value,
                  })
                }
              />
            </label>
          ) : hint ? (
            <p className="truncate px-1 text-sm text-muted">
              {canAnnotate ? hint : 'This PDF restricts annotations.'}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="studio-row">
        <IconButton
          label="Zoom out"
          icon={ZoomOut}
          onClick={() => zoom?.zoomOut()}
          disabled={!zoom}
        />
        <span className="w-12 shrink-0 text-center text-sm tabular-nums" aria-live="polite">
          {Math.round(zoomState.currentZoomLevel * 100)}%
        </span>
        <IconButton label="Zoom in" icon={ZoomIn} onClick={() => zoom?.zoomIn()} disabled={!zoom} />
        <IconButton
          label="Fit width"
          icon={MoveHorizontal}
          onClick={() => zoom?.requestZoom(ZoomMode.FitWidth)}
          disabled={!zoom}
        />
        <span className="studio-divider" aria-hidden />
        <IconButton
          label="Previous page"
          icon={ChevronLeft}
          disabled={!scroll || scrollState.currentPage <= 1}
          onClick={() => scroll?.scrollToPreviousPage('instant')}
        />
        <form className="flex shrink-0 items-center gap-1" onSubmit={goToPage}>
          <label className="visually-hidden" htmlFor="studio-page-jump">
            Go to page number
          </label>
          <input
            id="studio-page-jump"
            className="min-h-11 w-14 rounded-control border border-line bg-page px-2 text-center text-sm"
            type="number"
            min={1}
            max={scrollState.totalPages}
            value={jump}
            placeholder={String(scrollState.currentPage)}
            required
            onChange={(event) => setJump(event.target.value)}
          />
          <span className="shrink-0 text-sm text-muted" data-testid="studio-page-status">
            <span className="visually-hidden">Page {scrollState.currentPage} </span>of{' '}
            {scrollState.totalPages}
          </span>
          <button type="submit" className="visually-hidden" disabled={!scroll || !jump}>
            Go to page
          </button>
        </form>
        <IconButton
          label="Next page"
          icon={ChevronRight}
          disabled={!scroll || scrollState.currentPage >= scrollState.totalPages}
          onClick={() => scroll?.scrollToNextPage('instant')}
        />
        <IconButton
          label="Rotate page"
          icon={RotateCw}
          disabled={saving}
          onClick={() => void changePage('rotate')}
        />
        <IconButton
          label="Delete page"
          icon={FileMinus}
          disabled={saving || scrollState.totalPages < 2}
          onClick={() => void changePage('delete')}
        />
        <span className="studio-divider" aria-hidden />
        <SearchBox documentId={documentId} />
      </div>
      <GlobalPointerProvider documentId={documentId} inert={saving}>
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
              <PagePointerProvider
                documentId={documentId}
                pageIndex={pageIndex}
                style={{ width, height, position: 'relative' }}
                data-page-index={pageIndex}
              >
                <RenderLayer
                  documentId={documentId}
                  pageIndex={pageIndex}
                  aria-label={`Page ${pageIndex + 1}`}
                  // Native image drag cancels the pointer stream, which drops pen strokes.
                  draggable={false}
                />
                <SearchLayer documentId={documentId} pageIndex={pageIndex} />
                <SelectionLayer documentId={documentId} pageIndex={pageIndex} />
                <AnnotationLayer
                  documentId={documentId}
                  pageIndex={pageIndex}
                  data-testid="studio-annotation-layer"
                />
              </PagePointerProvider>
            )}
          />
        </Viewport>
      </GlobalPointerProvider>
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
    <form className="flex shrink-0 items-center gap-1" role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor="studio-search">
        Search text in this PDF
      </label>
      <input
        id="studio-search"
        className="min-h-11 w-40 rounded-control border border-line bg-page px-3 text-sm"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search this PDF"
      />
      <IconButton label="Search" icon={Search} type="submit" disabled={!search} />
      <IconButton
        label="Previous"
        icon={ChevronUp}
        onClick={() => search?.previousResult()}
        disabled={!search || state.total === 0}
      />
      <IconButton
        label="Next"
        icon={ChevronDown}
        onClick={() => search?.nextResult()}
        disabled={!search || state.total === 0}
      />
      <span
        className="shrink-0 px-1 text-sm text-muted"
        aria-live="polite"
        data-testid="studio-search-count"
      >
        {state.loading ? 'Searching' : state.query ? `${state.total} matches` : ''}
      </span>
    </form>
  );
}
