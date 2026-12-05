'use client';

import { ToolIllustration } from '@/components/tool-illustration';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Undo2,
  Redo2,
  Shuffle,
  RotateCw,
  RotateCcw,
  Trash2,
  Copy,
  ImagePlus,
  ArrowUp,
  ArrowDown,
  MousePointer2,
  MoveUpRight,
  Minus,
  Square,
  Circle,
  Highlighter,
  Droplets,
  Grid3x3,
  PenLine,
  Type,
  Hash,
  Palette,
  Layers,
  SlidersHorizontal,
} from 'lucide-react';
import { runImageJob } from '@/lib/image-job';
import { createImageWorker } from '@/lib/merge-worker';
import { assertImageFile } from '@/lib/image-guard';
import {
  defaultScreenshot,
  parseScreenshotDesign,
  parseScreenshotProject,
  screenshotMime,
  annotationKinds,
  boxKinds,
  lineKinds,
  type Annotation,
  type ScreenshotDesign,
} from '@/lib/screenshot-project';
import './screenshot-studio.css';
import { ScreenshotLooks, ScreenshotInsight, Range } from './screenshot-finishing';
import { ScreenshotCanvas, type Tool } from './screenshot-canvas';
import {
  canvasPresets,
  screenshotBackgrounds,
  screenshotFrames,
  screenshotLayouts,
  screenshotShadows,
  backgroundCss,
} from '@/lib/screenshot-looks';
import type { ScreenshotAnalysis } from '@/lib/screenshot-analysis';

type History = { past: ScreenshotDesign[]; current: ScreenshotDesign; future: ScreenshotDesign[] };

const kindLabels: Record<Annotation['kind'], string> = {
  arrow: 'Arrow',
  line: 'Line',
  rectangle: 'Box',
  ellipse: 'Circle',
  highlight: 'Highlight',
  blur: 'Blur',
  pixelate: 'Pixelate',
  pen: 'Pen',
  text: 'Text',
  step: 'Number',
};
const kindIcons: Record<Tool, typeof Square> = {
  select: MousePointer2,
  arrow: MoveUpRight,
  line: Minus,
  rectangle: Square,
  ellipse: Circle,
  highlight: Highlighter,
  blur: Droplets,
  pixelate: Grid3x3,
  pen: PenLine,
  text: Type,
  step: Hash,
};
const shortcuts: Record<string, Tool> = {
  v: 'select',
  a: 'arrow',
  l: 'line',
  r: 'rectangle',
  o: 'ellipse',
  h: 'highlight',
  b: 'blur',
  x: 'pixelate',
  p: 'pen',
  t: 'text',
  n: 'step',
};
const inkColors = [
  ['Red', '#ef4444'],
  ['Orange', '#f97316'],
  ['Yellow', '#facc15'],
  ['Green', '#22c55e'],
  ['Blue', '#3b82f6'],
  ['Violet', '#8b5cf6'],
  ['Ink', '#111827'],
  ['White', '#ffffff'],
] as const;
// Background for small previews; the blurred style uses the screenshot itself.
const stageCss = (d: ScreenshotDesign, source: string) =>
  d.background === 'blurred' && source
    ? `url(${source}) center / cover`
    : backgroundCss(
        { mode: d.background, color: d.color, secondary: d.secondary },
        d.gradientAngle,
      );
const hides = (kind: Annotation['kind']) => kind === 'blur' || kind === 'pixelate';
const initialHistory = (): History => ({
  past: [],
  current: structuredClone(defaultScreenshot),
  future: [],
});

export function ScreenshotStudio() {
  const [mounted, setMounted] = useState(false);
  const [history, setHistory] = useState<History>(initialHistory);
  const d = history.current;
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [sourcePreview, setSourcePreview] = useState('');
  const [sourceThumbnail, setSourceThumbnail] = useState<Blob | null>(null);
  const [analysis, setAnalysis] = useState<ScreenshotAnalysis | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Drop a screenshot to start. Nothing is uploaded.');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [scale, setScale] = useState(1);
  const [zoom, setZoom] = useState('fit');
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState<Tool>('select');
  const [panel, setPanel] = useState<'design' | 'background' | 'layers'>('design');
  const [frameGroup, setFrameGroup] = useState<'Image' | 'Browser' | 'Device'>('Browser');
  const [ink, setInk] = useState('#ef4444');
  const [stroke, setStroke] = useState(26);
  const [output, setOutput] = useState<{ url: string; name: string } | null>(null);
  const pending = useRef<AbortController | null>(null);
  const importRevision = useRef(0);
  const importer = useRef<HTMLInputElement>(null);
  const projectImporter = useRef<HTMLInputElement>(null);
  const textField = useRef<HTMLInputElement>(null);
  const focusText = useRef(false);
  // A new text layer opens with its label selected, ready to type over.
  useEffect(() => {
    if (focusText.current && textField.current) {
      focusText.current = false;
      textField.current.select();
    }
  });
  const stage = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const a = d.annotations.find((a) => a.id === selected);

  function commit(next: ScreenshotDesign) {
    try {
      const valid = parseScreenshotDesign(next);
      setHistory((h) => ({ past: [...h.past, h.current].slice(-40), current: valid, future: [] }));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid settings.');
    }
  }
  function change(patch: Partial<ScreenshotDesign>) {
    commit({ ...d, ...patch });
  }
  // One click to a random but tidy composition: background, frame, shadow and layout.
  function surprise() {
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
    const bg = pick(screenshotBackgrounds.filter((b) => b.mode !== 'solid'));
    const frame = pick(screenshotFrames);
    const { name: _shadow, ...shadow } = pick(screenshotShadows.slice(1));
    const { name: _layout, ...layout } = pick(screenshotLayouts.slice(0, 12));
    change({
      background: bg.mode,
      color: bg.color,
      secondary: bg.secondary,
      frame: frame.frame,
      ...shadow,
      ...layout,
      reflection: false,
      texture: Math.random() < 0.5 ? 'grain' : 'none',
      textureAmount: 10,
    });
    setFrameGroup(frame.group);
  }
  function undo() {
    setHistory((h) =>
      h.past.length
        ? { past: h.past.slice(0, -1), current: h.past.at(-1)!, future: [h.current, ...h.future] }
        : h,
    );
  }
  function redo() {
    setHistory((h) =>
      h.future.length
        ? { past: [...h.past, h.current], current: h.future[0]!, future: h.future.slice(1) }
        : h,
    );
  }
  function updateAnnotation(patch: Partial<Annotation>) {
    change({
      annotations: d.annotations.map((row) => (row.id === selected ? { ...row, ...patch } : row)),
    });
  }

  useEffect(() => {
    setMounted(true);
    return () => {
      pending.current?.abort();
      importRevision.current += 1;
    };
  }, []);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const resize = () => {
      const s = getComputedStyle(element);
      setStageSize({
        width: element.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
        height: element.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom),
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);
  useEffect(() => {
    return () => {
      if (output) URL.revokeObjectURL(output.url);
    };
  }, [output]);
  useEffect(() => {
    if (!sourceThumbnail) {
      setSourcePreview('');
      return;
    }
    const url = URL.createObjectURL(sourceThumbnail);
    setSourcePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [sourceThumbnail]);
  useEffect(() => {
    setOutput(null);
    setReady(false);
    if (!image) {
      setPreview('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void render(image, d, controller.signal, true, 'image/png', 1)
        .then((result) => {
          if (controller.signal.aborted) return;
          setPreview(
            URL.createObjectURL(new Blob([result.shots[0]!.buffer], { type: 'image/png' })),
          );
          setReady(true);
          setError('');
        })
        .catch((e) => {
          if (!controller.signal.aborted) {
            setPreview('');
            setError(e instanceof Error ? e.message : 'Preview failed.');
          }
        });
    }, 90);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [image, d]);

  async function load(file: File) {
    const revision = ++importRevision.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      assertImageFile(file.size);
      const mime = screenshotMime(new Uint8Array(await file.arrayBuffer()));
      const next = new File([file], file.name, { type: mime });
      const design = {
        ...d,
        crop: { left: 0, top: 0, right: 0, bottom: 0 },
        turn: 0,
        annotations: [],
      };
      const inspected = await render(next, design, controller.signal, true, 'image/png', 1, true);
      if (revision !== importRevision.current || controller.signal.aborted) return;
      setImage(next);
      setHistory({ past: [], current: design, future: [] });
      setAnalysis(inspected.analysis ?? null);
      setSourceThumbnail(
        inspected.thumbnail ? new Blob([inspected.thumbnail.buffer], { type: 'image/png' }) : null,
      );
      setSelected('');
      setError('');
      setMessage('Your original stays unchanged. Edits are kept only in this tab.');
    } catch (e) {
      if (revision === importRevision.current && !controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Choose an image.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  async function loadDemo() {
    const revision = importRevision.current;
    try {
      const response = await fetch('/studio/demo.png');
      if (!response.ok) throw new Error('Example unavailable. Choose your own screenshot instead.');
      const bytes = await response.blob();
      if (revision === importRevision.current)
        await load(new File([bytes], 'kitolune-demo.png', { type: 'image/png' }));
    } catch (e) {
      if (revision === importRevision.current)
        setError(
          e instanceof Error
            ? e.message
            : 'Example unavailable. Choose your own screenshot instead.',
        );
    }
  }

  async function exportImage(copy = false) {
    if (!image || busy) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setOutput(null);
    setMessage('Preparing your image…');
    try {
      const result = await render(
        image,
        d,
        controller.signal,
        false,
        copy ? 'image/png' : format,
        scale,
      );
      if (controller.signal.aborted) return;
      const shot = result.shots[0]!;
      const blob = new Blob([shot.buffer], { type: shot.type });
      if (copy) {
        if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined')
          throw new Error('Clipboard image copying is unavailable. Download PNG instead.');
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => {
          throw new Error('Clipboard access was refused. Download PNG instead.');
        });
        if (!controller.signal.aborted) setMessage('PNG copied to your clipboard.');
      } else {
        setOutput({ url: URL.createObjectURL(blob), name: shot.name });
        setMessage(result.note);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Export failed.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setMessage('Action cancelled. Your edits are unchanged.');
  }

  async function saveProject() {
    if (!image) return;
    try {
      const reader = new FileReader();
      const data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read the original image.'));
        reader.readAsDataURL(image);
      });
      download(
        new Blob([JSON.stringify({ version: 1, design: d, image: data })], {
          type: 'application/json',
        }),
        'kitolune-screenshot.kitolune.json',
      );
      setMessage(
        'Project downloaded. It contains your original screenshot and all editable annotations.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save project.');
    }
  }
  async function loadProject(file: File) {
    const revision = ++importRevision.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      if (file.size > 29_000_000) throw new Error('This project exceeds 29 MB.');
      const project = parseScreenshotProject(await file.text());
      const raw = atob(project.image.split(',')[1]!);
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      assertImageFile(bytes.length);
      const mime = screenshotMime(bytes);
      const next = new File([bytes], 'screenshot', { type: mime });
      const inspected = await render(
        next,
        project.design,
        controller.signal,
        true,
        'image/png',
        1,
        true,
      );
      if (revision !== importRevision.current || controller.signal.aborted) return;
      setImage(next);
      setAnalysis(inspected.analysis ?? null);
      setSourceThumbnail(
        inspected.thumbnail ? new Blob([inspected.thumbnail.buffer], { type: 'image/png' }) : null,
      );
      setHistory({ past: [], current: project.design, future: [] });
      setSelected('');
      setError('');
      setMessage('Project opened locally. Nothing was saved to browser storage.');
    } catch (e) {
      if (revision === importRevision.current && !controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Invalid project.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  function addAnnotation(next: Annotation) {
    if (d.annotations.length >= 100) {
      setError('Use up to 100 annotation layers.');
      return;
    }
    change({ annotations: [...d.annotations, next] });
    setSelected(next.id);
    setPanel('layers');
    if (next.kind !== 'pen') setMode('select');
    if (next.kind === 'text') focusText.current = true;
  }
  function addAtCenter(kind: Annotation['kind']) {
    const line = lineKinds.includes(kind);
    addAnnotation({
      id: crypto.randomUUID(),
      kind,
      x: 30,
      y: 40,
      width: line ? 15 : 20,
      height: line ? -10 : 12,
      text:
        kind === 'step'
          ? String(d.annotations.filter((a) => a.kind === 'step').length + 1)
          : kind === 'text'
            ? 'Your label'
            : '',
      color: kind === 'highlight' && ink === '#ef4444' ? '#ffd43b' : ink,
      size: kind === 'text' ? 40 : hides(kind) ? 48 : stroke,
      ...(kind === 'pen' ? { points: [30, 50, 40, 44, 50, 52, 60, 46] } : {}),
    });
  }
  function replaceAnnotation(next: Annotation) {
    change({ annotations: d.annotations.map((row) => (row.id === next.id ? next : row)) });
  }
  function removeSelected() {
    if (!a) return;
    change({ annotations: d.annotations.filter((row) => row.id !== a.id) });
    setSelected('');
  }
  // A drag on the tilt pad is one undo step: remember the start, then replace in place.
  function beginGesture() {
    setHistory((h) => ({
      past: [...h.past, h.current].slice(-40),
      current: h.current,
      future: [],
    }));
  }
  function live(patch: Partial<ScreenshotDesign>) {
    try {
      const valid = parseScreenshotDesign({ ...d, ...patch });
      setHistory((h) => ({ ...h, current: valid }));
    } catch {
      // Out-of-range values during a drag are skipped; the last valid one stays.
    }
  }
  function keys(e: KeyboardEvent<HTMLElement>) {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, textarea, [contenteditable]')) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod || e.altKey || !image) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && a) {
      e.preventDefault();
      removeSelected();
      return;
    }
    if (e.key === 'Escape') {
      setMode('select');
      setSelected('');
      return;
    }
    if (a && e.key.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 2 : 0.5;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
        dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      const clamp = (v: number) =>
        Math.min(100, Math.max(0, Math.round((v + Number.EPSILON) * 100) / 100));
      replaceAnnotation(
        a.kind === 'pen'
          ? { ...a, points: a.points!.map((v, i) => clamp(v + (i % 2 ? dy : dx))) }
          : { ...a, x: clamp(a.x + dx), y: clamp(a.y + dy) },
      );
      return;
    }
    const tool = shortcuts[e.key.toLowerCase()];
    if (tool && !(e.target as HTMLElement).closest('[role=tab]')) setMode(tool);
  }
  function pickInk(color: string) {
    setInk(color);
    if (a && !hides(a.kind)) updateAnnotation({ color });
  }
  function pickStroke(size: number) {
    setStroke(size);
    if (a && a.kind !== 'highlight') updateAnnotation({ size });
  }

  function dimensions(width: number, height: number) {
    change({
      width,
      height,
      padding: Math.min(d.padding, Math.floor(Math.min(width, height) * 0.25)),
    });
  }

  const fitWidth =
    stageSize.width && stageSize.height
      ? Math.min(stageSize.width, (stageSize.height * d.width) / d.height)
      : 0;
  const wrapWidth = zoom === 'fit' ? fitWidth : d.width * Number(zoom);
  const frames = screenshotFrames.filter((f) => f.group === frameGroup);
  const tabs = [
    ['design', 'Design', SlidersHorizontal],
    ['background', 'Background', Palette],
    ['layers', 'Layers', Layers],
  ] as const;

  return (
    <section
      className="screenshot-studio"
      aria-label="Screenshot editor"
      onKeyDown={keys}
      onPaste={(e) => {
        const file = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
        if (file && !busy) {
          e.preventDefault();
          void load(file);
        }
      }}
    >
      <input
        ref={importer}
        aria-label="Choose screenshot"
        disabled={!mounted || busy}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void load(f);
          e.target.value = '';
        }}
      />
      <input
        ref={projectImporter}
        aria-label="Open screenshot project"
        disabled={!mounted || busy}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadProject(f);
          e.target.value = '';
        }}
      />
      <div className="shot-toolbar">
        <div className="tool-workspace-title">
          <ToolIllustration id="screenshot-studio" category="images" />
          <h1>Screenshot Studio</h1>
        </div>
        <label className="shot-size-picker">
          <span className="visually-hidden">Canvas preset</span>
          <select
            aria-label="Canvas preset"
            value={
              canvasPresets.some(([size]) => size === `${d.width}x${d.height}`)
                ? `${d.width}x${d.height}`
                : ''
            }
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              dimensions(w!, h!);
            }}
          >
            <option value="" disabled>
              Custom · {d.width} × {d.height}
            </option>
            {canvasPresets.map(([size, name]) => (
              <option key={size} value={size}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="shot-toolbar-group">
          <button
            onClick={undo}
            disabled={!history.past.length || busy}
            aria-label="Undo"
            data-tooltip="Undo · Ctrl Z"
          >
            <Undo2 size={16} />
          </button>
          <button
            onClick={redo}
            disabled={!history.future.length || busy}
            aria-label="Redo"
            data-tooltip="Redo · Ctrl Shift Z"
          >
            <Redo2 size={16} />
          </button>
          <button
            onClick={surprise}
            disabled={!mounted || busy}
            aria-label="Surprise me"
            data-tooltip="Surprise me · random style"
          >
            <Shuffle size={16} /> <span className="shot-action-label">Surprise me</span>
          </button>
        </div>
        <div className="shot-toolbar-group">
          <button
            onClick={() => importer.current?.click()}
            disabled={!mounted || busy}
            aria-label={image ? 'Replace image' : 'Add image'}
            data-tooltip={image ? 'Replace image' : 'Add image'}
          >
            <ImagePlus size={16} />{' '}
            <span className="shot-action-label">{image ? 'Replace image' : 'Add image'}</span>
          </button>
          <button
            onClick={() => projectImporter.current?.click()}
            disabled={!mounted || busy}
            aria-label="Open project"
            data-tooltip="Open project"
          >
            <ArrowUpFromLine size={16} /> <span className="shot-action-label">Open project</span>
          </button>
          <button
            onClick={() => void saveProject()}
            disabled={!image || busy}
            aria-label="Save project"
            data-tooltip="Save project"
          >
            <ArrowDownToLine size={16} /> <span className="shot-action-label">Save project</span>
          </button>
        </div>
      </div>
      <div className="shot-workspace">
        <div
          className="shot-controls-pane"
          role="region"
          aria-label="Composition controls"
          tabIndex={0}
        >
          <div className="shot-tabs" role="tablist" aria-label="Editor panels">
            {tabs.map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                id={`shot-tab-${id}`}
                aria-selected={panel === id}
                aria-controls={`shot-panel-${id}`}
                tabIndex={panel === id ? 0 : -1}
                onClick={() => setPanel(id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                  const i = tabs.findIndex(([t]) => t === id);
                  const next =
                    tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]!;
                  setPanel(next[0]);
                  document.getElementById(`shot-tab-${next[0]}`)?.focus();
                }}
              >
                <Icon size={15} /> {label}
                {id === 'layers' && d.annotations.length ? (
                  <span className="shot-count">{d.annotations.length}</span>
                ) : null}
              </button>
            ))}
          </div>
          <div
            id="shot-panel-design"
            role="tabpanel"
            aria-labelledby="shot-tab-design"
            hidden={panel !== 'design'}
          >
            <fieldset className="shot-inspector" disabled={!mounted || busy}>
              <ScreenshotLooks design={d} source={sourcePreview} onChange={commit} />
              <section className="shot-section" aria-label="Frame">
                <h2>Frame</h2>
                <div className="shot-segmented" role="group" aria-label="Frame type">
                  {(['Image', 'Browser', 'Device'] as const).map((g) => (
                    <button
                      key={g}
                      aria-pressed={frameGroup === g}
                      onClick={() => setFrameGroup(g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <div className="shot-card-grid">
                  {frames.map(({ frame, name }) => (
                    <button
                      key={frame}
                      className="shot-card"
                      aria-label={`${name} frame`}
                      aria-pressed={d.frame === frame}
                      onClick={() => change({ frame })}
                    >
                      <span className="shot-frame-art" data-frame={frame}>
                        <span />
                      </span>
                      <span>{name}</span>
                    </button>
                  ))}
                </div>
                <label>
                  Frame caption
                  <input
                    maxLength={80}
                    value={d.frameTitle}
                    placeholder="e.g. kitolune.com"
                    onChange={(e) => change({ frameTitle: e.target.value })}
                  />
                </label>
              </section>
              <section className="shot-section" aria-label="Corners and spacing">
                <h2>Corners &amp; spacing</h2>
                <div className="shot-segmented" role="group" aria-label="Corner style">
                  {(
                    [
                      ['Sharp', 0],
                      ['Curved', 14],
                      ['Round', 32],
                    ] as const
                  ).map(([name, radius]) => (
                    <button
                      key={name}
                      aria-pressed={d.radius === radius}
                      onClick={() => change({ radius })}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <Range
                  label="Corner radius"
                  value={d.radius}
                  min={0}
                  max={120}
                  unit="px"
                  onChange={(radius) => change({ radius })}
                />
                <Range
                  label="Padding"
                  value={d.padding}
                  min={0}
                  max={Math.floor(Math.min(d.width, d.height) * 0.4)}
                  unit="px"
                  onChange={(padding) => change({ padding })}
                />
              </section>
              <section className="shot-section" aria-label="Shadow settings">
                <h2>Shadow</h2>
                <div className="shot-card-grid shot-shadow-grid">
                  {screenshotShadows.map(({ name, ...patch }) => (
                    <button
                      key={name}
                      className="shot-card"
                      aria-label={`${name} shadow`}
                      aria-pressed={
                        d.shadow === patch.shadow && d.shadowOffset === patch.shadowOffset
                      }
                      onClick={() => change(patch)}
                    >
                      <span className="shot-shadow-art" data-shadow={name.toLowerCase()}>
                        <span />
                      </span>
                      <span>{name}</span>
                    </button>
                  ))}
                </div>
                <Range
                  label="Shadow"
                  value={d.shadow}
                  min={0}
                  max={100}
                  unit="px"
                  onChange={(shadow) => change({ shadow })}
                />
                <Range
                  label="Shadow opacity"
                  value={d.shadowOpacity}
                  min={0}
                  max={60}
                  unit="%"
                  onChange={(shadowOpacity) => change({ shadowOpacity })}
                />
                <Range
                  label="Shadow distance"
                  value={d.shadowOffset}
                  min={0}
                  max={80}
                  unit="px"
                  onChange={(shadowOffset) => change({ shadowOffset })}
                />
                <label className="shot-inline-color">
                  Shadow color
                  <input
                    type="color"
                    value={d.shadowColor}
                    onChange={(e) => change({ shadowColor: e.target.value })}
                  />
                </label>
              </section>
              <section className="shot-section" aria-label="Image">
                <h2>Image</h2>
                <button onClick={() => change({ turn: (d.turn + 90) % 360 })}>
                  <RotateCw size={16} /> Rotate image · {d.turn}°
                </button>
                <details>
                  <summary>Crop original image</summary>
                  <p>Trim each edge by percent, before rotation.</p>
                  <div className="shot-pair">
                    {(['left', 'top', 'right', 'bottom'] as const).map((k) => (
                      <NumberField
                        key={k}
                        label={`Crop ${k}`}
                        value={d.crop[k]}
                        min={0}
                        max={90}
                        onChange={(v) => change({ crop: { ...d.crop, [k]: v } })}
                      />
                    ))}
                  </div>
                  <button
                    onClick={() => change({ crop: { left: 0, top: 0, right: 0, bottom: 0 } })}
                  >
                    Reset crop
                  </button>
                </details>
                <details>
                  <summary>Image adjustments</summary>
                  {(
                    [
                      ['Image brightness', 'brightness', 50, 150],
                      ['Image contrast', 'contrast', 50, 150],
                      ['Image saturation', 'saturation', 0, 200],
                      ['Image grayscale', 'grayscale', 0, 100],
                    ] as const
                  ).map(([label, key, min, max]) => (
                    <Range
                      key={key}
                      label={label}
                      value={d[key]}
                      min={min}
                      max={max}
                      unit="%"
                      onChange={(v) => change({ [key]: v })}
                    />
                  ))}
                  <button
                    onClick={() =>
                      change({ brightness: 100, contrast: 100, saturation: 100, grayscale: 0 })
                    }
                  >
                    Reset image adjustments
                  </button>
                </details>
              </section>
              <section className="shot-section" aria-label="Text">
                <h2>Text</h2>
                <label>
                  Headline
                  <input
                    maxLength={120}
                    value={d.headline}
                    placeholder="e.g. Your files never leave the browser"
                    onChange={(e) => change({ headline: e.target.value })}
                  />
                </label>
                <div className="shot-pair shot-inline-color">
                  <div className="shot-segmented" role="group" aria-label="Headline position">
                    {(['top', 'bottom'] as const).map((p) => (
                      <button
                        key={p}
                        aria-pressed={d.headlinePosition === p}
                        onClick={() => change({ headlinePosition: p })}
                      >
                        {p === 'top' ? 'Above' : 'Below'}
                      </button>
                    ))}
                  </div>
                  <input
                    type="color"
                    aria-label="Text color"
                    value={d.headlineColor}
                    onChange={(e) => change({ headlineColor: e.target.value })}
                  />
                </div>
                <label>
                  Watermark
                  <input
                    maxLength={60}
                    value={d.watermark}
                    placeholder="e.g. @yourhandle"
                    onChange={(e) => change({ watermark: e.target.value })}
                  />
                </label>
                <label className="shot-check">
                  <input
                    type="checkbox"
                    checked={d.reflection}
                    disabled={Boolean(d.rotateX || d.rotateY)}
                    onChange={(e) => change({ reflection: e.target.checked })}
                  />
                  Reflection{d.rotateX || d.rotateY ? ' (flat layouts only)' : ''}
                </label>
              </section>
              <section className="shot-section" aria-label="Canvas size">
                <h2>Canvas size</h2>
                <div className="shot-pair">
                  <NumberField
                    label="Canvas width"
                    value={d.width}
                    min={128}
                    max={4096}
                    onChange={(v) => dimensions(v, d.height)}
                  />
                  <NumberField
                    label="Canvas height"
                    value={d.height}
                    min={128}
                    max={4096}
                    onChange={(v) => dimensions(d.width, v)}
                  />
                </div>
              </section>
            </fieldset>
          </div>
          <div
            id="shot-panel-background"
            role="tabpanel"
            aria-labelledby="shot-tab-background"
            hidden={panel !== 'background'}
          >
            <fieldset className="shot-inspector" disabled={!mounted || busy}>
              <label>
                Background
                <select
                  value={d.background}
                  onChange={(e) =>
                    change({ background: e.target.value as ScreenshotDesign['background'] })
                  }
                >
                  <option value="gradient">Gradient</option>
                  <option value="radial">Radial glow</option>
                  <option value="mesh">Soft mesh</option>
                  <option value="conic">Color wheel</option>
                  <option value="aurora">Aurora</option>
                  <option value="streaks">Light streaks</option>
                  <option value="blurred">Blurred screenshot</option>
                  <option value="solid">Solid color</option>
                  <option value="transparent">Transparent</option>
                </select>
              </label>
              {(
                [
                  ['From your screenshot', 'blurred'],
                  ['Light streaks', 'streaks'],
                  ['Aurora', 'aurora'],
                  ['Gradients', 'gradient'],
                  ['Color wheels', 'conic'],
                  ['Glows', 'radial'],
                  ['Mesh', 'mesh'],
                  ['Solid', 'solid'],
                ] as const
              ).map(([title, mode]) => (
                <section key={mode} className="shot-section" aria-label={`${title} backgrounds`}>
                  <h2>{title}</h2>
                  <div className="shot-swatches">
                    {screenshotBackgrounds
                      .filter((b) => b.mode === mode)
                      .map(({ name, color, secondary }) => (
                        <button
                          key={name}
                          aria-label={`${name} background`}
                          data-tooltip={name}
                          aria-pressed={
                            d.background === mode && d.color === color && d.secondary === secondary
                          }
                          style={{
                            background:
                              mode === 'blurred' && sourcePreview
                                ? `url(${sourcePreview}) center / cover`
                                : backgroundCss({ mode, color, secondary }),
                            filter: mode === 'blurred' ? 'blur(3px)' : undefined,
                          }}
                          onClick={() => change({ background: mode, color, secondary })}
                        />
                      ))}
                  </div>
                </section>
              ))}
              <section className="shot-section" aria-label="Custom background">
                <h2>Custom</h2>
                <div className="shot-pair">
                  <label>
                    First color
                    <input
                      type="color"
                      value={d.color}
                      onChange={(e) => change({ color: e.target.value })}
                    />
                  </label>
                  <label>
                    Second color
                    <input
                      type="color"
                      value={d.secondary}
                      onChange={(e) => change({ secondary: e.target.value })}
                    />
                  </label>
                </div>
                <Range
                  label="Gradient direction"
                  value={d.gradientAngle}
                  min={0}
                  max={360}
                  unit="°"
                  onChange={(gradientAngle) => change({ gradientAngle })}
                />
                <label>
                  Surface texture
                  <select
                    value={d.texture}
                    onChange={(e) =>
                      change({ texture: e.target.value as ScreenshotDesign['texture'] })
                    }
                  >
                    <option value="none">None</option>
                    <option value="grain">Fine grain</option>
                    <option value="grid">Grid</option>
                    <option value="dots">Dots</option>
                    <option value="lines">Diagonal lines</option>
                  </select>
                </label>
                <Range
                  label="Texture strength"
                  value={d.textureAmount}
                  min={0}
                  max={40}
                  unit="%"
                  onChange={(textureAmount) => change({ textureAmount })}
                />
              </section>
            </fieldset>
          </div>
          <div
            id="shot-panel-layers"
            role="tabpanel"
            aria-labelledby="shot-tab-layers"
            hidden={panel !== 'layers'}
          >
            <fieldset className="shot-inspector shot-layers" disabled={busy || !image}>
              <p className="shot-layer-hint">
                Pick a tool under the canvas and drag on the image. Select a layer to move it, drag
                its handles, or nudge it with the arrow keys.
              </p>
              <div
                className="shot-layer-list"
                role="group"
                aria-label="Annotation layers"
                tabIndex={0}
              >
                {d.annotations.length ? (
                  [...d.annotations].reverse().map((row) => {
                    const Icon = kindIcons[row.kind];
                    return (
                      <button
                        key={row.id}
                        aria-pressed={selected === row.id}
                        onClick={() => {
                          setSelected(row.id);
                          setMode('select');
                        }}
                      >
                        <Icon size={14} />
                        <span>
                          {row.kind === 'text' ? row.text || 'Text' : kindLabels[row.kind]}
                        </span>
                        <span className="shot-layer-swatch" style={{ background: row.color }} />
                      </button>
                    );
                  })
                ) : (
                  <small>No layers yet.</small>
                )}
              </div>
              {a ? (
                <div className="shot-layer-settings">
                  <strong>Edit {kindLabels[a.kind].toLowerCase()}</strong>
                  {a.kind === 'text' || a.kind === 'step' ? (
                    <label>
                      Annotation text
                      <input
                        ref={textField}
                        value={a.text}
                        maxLength={a.kind === 'step' ? 3 : 200}
                        onChange={(e) => updateAnnotation({ text: e.target.value })}
                      />
                    </label>
                  ) : null}
                  {hides(a.kind) ? (
                    <div className="shot-segmented" role="group" aria-label="Hide style">
                      {(['blur', 'pixelate'] as const).map((kind) => (
                        <button
                          key={kind}
                          aria-pressed={a.kind === kind}
                          onClick={() => updateAnnotation({ kind })}
                        >
                          {kindLabels[kind]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <label className="shot-inline-color">
                      Annotation color
                      <input
                        type="color"
                        value={a.color}
                        onChange={(e) => updateAnnotation({ color: e.target.value })}
                      />
                    </label>
                  )}
                  {a.kind === 'highlight' ? null : (
                    <Range
                      label={
                        hides(a.kind)
                          ? `${kindLabels[a.kind]} strength`
                          : a.kind === 'text' || a.kind === 'step'
                            ? 'Annotation size'
                            : 'Stroke width'
                      }
                      value={a.size}
                      min={12}
                      max={120}
                      unit="px"
                      onChange={(size) => updateAnnotation({ size })}
                    />
                  )}
                  {a.kind === 'pen' ? null : (
                    <div className="shot-pair">
                      <NumberField
                        label="Position X (%)"
                        value={a.x}
                        min={0}
                        max={100}
                        onChange={(v) => updateAnnotation({ x: v })}
                      />
                      <NumberField
                        label="Position Y (%)"
                        value={a.y}
                        min={0}
                        max={100}
                        onChange={(v) => updateAnnotation({ y: v })}
                      />
                    </div>
                  )}
                  {boxKinds.includes(a.kind) || lineKinds.includes(a.kind) ? (
                    <div className="shot-pair">
                      <NumberField
                        label="Width (%)"
                        value={a.width}
                        min={lineKinds.includes(a.kind) ? -100 : 0.5}
                        max={100}
                        onChange={(v) => updateAnnotation({ width: v })}
                      />
                      <NumberField
                        label="Height (%)"
                        value={a.height}
                        min={lineKinds.includes(a.kind) ? -100 : 0.5}
                        max={100}
                        onChange={(v) => updateAnnotation({ height: v })}
                      />
                    </div>
                  ) : null}
                  {hides(a.kind) ? (
                    <small>
                      Blur and pixelate hide details visually. They are not secure redaction: use
                      strong settings, and do not rely on them for passwords or secrets.
                    </small>
                  ) : null}
                  <div className="shot-layer-actions">
                    <button
                      aria-label="Move layer down"
                      disabled={d.annotations[0]?.id === a.id}
                      onClick={() => {
                        const rows = [...d.annotations],
                          i = rows.findIndex((r) => r.id === a.id);
                        [rows[i - 1], rows[i]] = [rows[i]!, rows[i - 1]!];
                        change({ annotations: rows });
                      }}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      aria-label="Move layer up"
                      disabled={d.annotations.at(-1)?.id === a.id}
                      onClick={() => {
                        const rows = [...d.annotations],
                          i = rows.findIndex((r) => r.id === a.id);
                        [rows[i], rows[i + 1]] = [rows[i + 1]!, rows[i]!];
                        change({ annotations: rows });
                      }}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button onClick={removeSelected}>
                      <Trash2 size={16} /> Remove
                    </button>
                  </div>
                </div>
              ) : null}
            </fieldset>
          </div>
        </div>
        <div className="shot-center">
          <div className="shot-canvas-controls">
            <span>
              {d.width} × {d.height} <span className="muted">· live preview</span>
            </span>
            <label>
              Zoom
              <select value={zoom} onChange={(e) => setZoom(e.target.value)}>
                <option value="fit">Fit</option>
                <option value="0.5">50%</option>
                <option value="1">100%</option>
              </select>
            </label>
          </div>
          <div
            className="shot-stage"
            role="region"
            aria-label="Screenshot canvas"
            tabIndex={0}
            ref={stage}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f && !busy) void load(f);
            }}
          >
            {image ? (
              <div
                className="shot-preview-wrap"
                style={{
                  width: wrapWidth ? `${wrapWidth}px` : '100%',
                  maxWidth: zoom === 'fit' ? '100%' : 'none',
                  aspectRatio: `${d.width}/${d.height}`,
                }}
              >
                {preview ? (
                  <img src={preview} alt="Screenshot composition preview" draggable={false} />
                ) : (
                  <div className="shot-empty">Preparing local preview…</div>
                )}
                <ScreenshotCanvas
                  design={d}
                  tool={mode}
                  selected={selected}
                  color={ink}
                  size={stroke}
                  scale={wrapWidth ? wrapWidth / d.width : 1}
                  onSelect={setSelected}
                  onChange={replaceAnnotation}
                  onCreate={addAnnotation}
                />
              </div>
            ) : (
              <div
                className="shot-empty-canvas"
                style={{
                  aspectRatio: `${d.width}/${d.height}`,
                  width: `min(100%, calc((100dvh - 330px) * ${d.width / d.height}))`,
                  background: backgroundCss(
                    { mode: d.background, color: d.color, secondary: d.secondary },
                    d.gradientAngle,
                  ),
                }}
              >
                <div className="shot-empty">
                  <ImagePlus size={44} strokeWidth={1} />
                  <h2>Drop, paste or choose a screenshot.</h2>
                  <p>
                    PNG, JPEG or WebP. Press <kbd>Ctrl</kbd> <kbd>V</kbd> to paste. Nothing is
                    uploaded.
                  </p>
                  <button disabled={!mounted || busy} onClick={() => importer.current?.click()}>
                    Choose screenshot
                  </button>
                  <button
                    className="shot-demo-button"
                    disabled={!mounted || busy}
                    onClick={() => void loadDemo()}
                  >
                    Try a demo screenshot
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="shot-dock" role="toolbar" aria-label="Markup tools">
            <div className="shot-dock-tools">
              {(['select', ...annotationKinds] as const).map((kind) => {
                const Icon = kindIcons[kind];
                const label = kind === 'select' ? 'Select' : kindLabels[kind];
                const key = Object.entries(shortcuts).find(([, t]) => t === kind)?.[0];
                return (
                  <button
                    key={kind}
                    aria-label={label}
                    aria-pressed={mode === kind}
                    data-tooltip={`${label} · ${key?.toUpperCase()}`}
                    disabled={!image || busy}
                    onClick={() => setMode(kind)}
                  >
                    <Icon size={17} />
                  </button>
                );
              })}
            </div>
            <div className="shot-dock-inks" role="group" aria-label="Markup color">
              {inkColors.map(([name, color]) => (
                <button
                  key={color}
                  className="shot-ink"
                  aria-label={`${name} markup`}
                  aria-pressed={ink === color}
                  style={{ background: color }}
                  disabled={!image || busy}
                  onClick={() => pickInk(color)}
                />
              ))}
            </div>
            <label className="shot-dock-stroke">
              <span>Stroke</span>
              <input
                aria-label="Markup stroke"
                type="range"
                min={12}
                max={120}
                value={stroke}
                disabled={!image || busy}
                onChange={(e) => pickStroke(Number(e.target.value))}
              />
            </label>
            {mode !== 'select' ? (
              <button
                className="shot-dock-add"
                disabled={!image || busy}
                onClick={() => addAtCenter(mode)}
              >
                Add {kindLabels[mode].toLowerCase()} at center
              </button>
            ) : null}
          </div>
        </div>
        <div
          className="shot-controls-pane shot-layers-pane"
          role="region"
          aria-label="Workspace controls"
          tabIndex={0}
        >
          <fieldset className="shot-inspector" disabled={busy || !mounted}>
            <legend>3D &amp; position</legend>
            <TiltPad
              design={d}
              source={sourcePreview}
              onStart={beginGesture}
              onTilt={(rotateX, rotateY) => live({ rotateX, rotateY })}
            />
            {(
              [
                ['Rotate X', 'rotateX', -45, 45, '°'],
                ['Rotate Y', 'rotateY', -45, 45, '°'],
                ['Image tilt', 'tilt', -45, 45, '°'],
              ] as const
            ).map(([label, key, min, max, unit]) => (
              <Range
                key={key}
                label={label}
                value={d[key]}
                min={min}
                max={max}
                unit={unit}
                onChange={(v) => change({ [key]: v })}
              />
            ))}
            <Range
              label="Image scale"
              value={Math.round(d.imageScale * 100)}
              min={30}
              max={160}
              unit="%"
              onChange={(v) => change({ imageScale: v / 100 })}
            />
            <Range
              label="Image horizontal position"
              value={d.offsetX}
              min={-60}
              max={60}
              unit="%"
              onChange={(offsetX) => change({ offsetX })}
            />
            <Range
              label="Image vertical position"
              value={d.offsetY}
              min={-60}
              max={60}
              unit="%"
              onChange={(offsetY) => change({ offsetY })}
            />
            <button
              onClick={() =>
                change({ imageScale: 1, tilt: 0, rotateX: 0, rotateY: 0, offsetX: 0, offsetY: 0 })
              }
            >
              <RotateCcw size={14} /> Center &amp; straighten
            </button>
            <h2 className="shot-subheading">Layouts</h2>
            <div className="shot-layout-grid">
              {screenshotLayouts.map(({ name, ...patch }) => (
                <button
                  key={name}
                  className="shot-card"
                  aria-label={`${name} layout`}
                  aria-pressed={(Object.keys(patch) as (keyof typeof patch)[]).every(
                    (k) => d[k] === patch[k],
                  )}
                  onClick={() => change(patch)}
                >
                  <span
                    className="shot-layout-art"
                    style={{
                      background: stageCss(d, sourcePreview),
                    }}
                  >
                    <span
                      style={{
                        transform: `translate(${patch.offsetX}%, ${patch.offsetY}%) scale(${patch.imageScale * 0.62}) rotateY(${patch.rotateY}deg) rotateX(${patch.rotateX}deg) rotateZ(${patch.tilt}deg)`,
                      }}
                    >
                      {sourcePreview ? <img src={sourcePreview} alt="" draggable={false} /> : null}
                    </span>
                  </span>
                  <span>{name}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <ScreenshotInsight analysis={analysis} design={d} scale={scale} onChange={commit} />
        </div>
      </div>
      <div className="shot-export">
        <div>
          <p role="status">{message}</p>
          <small>Save project includes the original image. No automatic document storage.</small>
        </div>
        <label>
          Format
          <select
            value={format}
            disabled={busy}
            onChange={(e) => {
              setFormat(e.target.value as typeof format);
              setOutput(null);
            }}
          >
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>
        </label>
        <label>
          Resolution
          <select
            value={scale}
            disabled={busy}
            onChange={(e) => {
              setScale(Number(e.target.value));
              setOutput(null);
            }}
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={3}>3×</option>
            <option value={4}>4×</option>
          </select>
        </label>
        <button onClick={() => void exportImage(true)} disabled={!image || busy || !ready}>
          <Copy size={16} /> Copy PNG
        </button>
        {busy ? (
          <button onClick={cancel}>Cancel operation</button>
        ) : (
          <button
            className="shot-export-primary"
            onClick={() => void exportImage()}
            disabled={!image || !ready}
          >
            <ArrowDownToLine size={16} /> Prepare export
          </button>
        )}
        {output ? (
          <a className="download-button" href={output.url} download={output.name}>
            Download image
          </a>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="shot-error">
          {error}
        </p>
      ) : null}
      <details className="shot-limitations">
        <summary>Support and limits</summary>
        <p>
          One screenshot, up to 20 MiB / 16 million pixels. Still PNG, JPEG and WebP only. Canvas up
          to 4096 pixels; export up to 16 million pixels, so large canvases cannot use 3× or 4×.
          Browser worker canvas support is required. Blur and pixelate are visual cover, not secure
          redaction. No cloud capture or automatic saving. Text uses a system font in the export.
          Tested in desktop browsers.
        </p>
        <p>
          JPEG fills transparent backgrounds white. Project files contain the original image and
          annotations; share them only when intended. This tab’s edits disappear when you leave
          unless you save a project.
        </p>
      </details>
    </section>
  );
}

function TiltPad({
  design: d,
  source,
  onStart,
  onTilt,
}: {
  design: ScreenshotDesign;
  source: string;
  onStart: () => void;
  onTilt: (rotateX: number, rotateY: number) => void;
}) {
  const pad = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  function set(e: ReactPointerEvent) {
    const r = pad.current!.getBoundingClientRect();
    const u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      v = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    onTilt(Math.round((0.5 - v) * 90), Math.round((u - 0.5) * 90));
  }
  return (
    <div
      ref={pad}
      className="shot-tilt-pad"
      aria-hidden
      data-dragging={dragging || undefined}
      style={{ background: stageCss(d, source) }}
      onPointerDown={(e) => {
        pad.current?.setPointerCapture(e.pointerId);
        setDragging(true);
        onStart();
        set(e);
      }}
      onPointerMove={(e) => dragging && set(e)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <span
        className="shot-tilt-card"
        style={{
          transform: `rotateY(${d.rotateY}deg) rotateX(${d.rotateX}deg) rotateZ(${d.tilt}deg)`,
        }}
      >
        {source ? <img src={source} alt="" draggable={false} /> : null}
      </span>
      <span
        className="shot-tilt-dot"
        style={{ left: `${50 + (d.rotateY / 90) * 100}%`, top: `${50 - (d.rotateX / 90) * 100}%` }}
      />
      <small>Drag to tilt in 3D</small>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          if (e.target.value !== '' && e.target.validity.valid) onChange(Number(e.target.value));
        }}
      />
    </label>
  );
}
async function render(
  image: File,
  options: ScreenshotDesign,
  signal: AbortSignal,
  preview: boolean,
  format: 'image/png' | 'image/jpeg' | 'image/webp',
  scale: number,
  analyze = false,
) {
  if (typeof OffscreenCanvas === 'undefined')
    throw new Error(
      'Screenshot Studio needs worker canvas support. Try current Chrome, Edge or Firefox.',
    );
  const buffer = await image.arrayBuffer();
  return runImageJob(
    createImageWorker,
    {
      kind: 'screenshot',
      analyze,
      files: [{ name: 'screenshot', type: image.type, buffer }],
      options,
      preview,
      format,
      scale,
    },
    signal,
  );
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
