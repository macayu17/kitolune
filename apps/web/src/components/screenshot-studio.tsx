'use client';

import { ToolIllustration } from '@/components/tool-illustration';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Undo2,
  Redo2,
  RotateCw,
  Trash2,
  Copy,
  ImagePlus,
  Layers,
  ArrowUp,
  ArrowDown,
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
  type Annotation,
  type ScreenshotDesign,
} from '@/lib/screenshot-project';
import './screenshot-studio.css';
import { ScreenshotLooks, ScreenshotFinishing, ScreenshotInsight } from './screenshot-finishing';
import { canvasPresets, screenshotBackgrounds } from '@/lib/screenshot-looks';
import type { ScreenshotAnalysis } from '@/lib/screenshot-analysis';

const kindLabels: Record<Annotation['kind'], string> = {
  text: 'Text',
  arrow: 'Arrow',
  rectangle: 'Box',
  ellipse: 'Circle',
  step: 'Number',
  highlight: 'Highlight',
  blur: 'Blur',
  pixelate: 'Pixelate',
};
const hides = (kind: Annotation['kind']) => kind === 'blur' || kind === 'pixelate';

type History = { past: ScreenshotDesign[]; current: ScreenshotDesign; future: ScreenshotDesign[] };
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
  const [mode, setMode] = useState<Annotation['kind'] | 'select'>('select');
  const [output, setOutput] = useState<{ url: string; name: string } | null>(null);
  const pending = useRef<AbortController | null>(null);
  const importRevision = useRef(0);
  const importer = useRef<HTMLInputElement>(null);
  const projectImporter = useRef<HTMLInputElement>(null);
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
    }, 200);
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
  function addAnnotation(kind: Annotation['kind'], x = 20, y = 20) {
    if (d.annotations.length >= 40) {
      setError('Use up to 40 annotation layers.');
      return;
    }
    const id = crypto.randomUUID();
    change({
      annotations: [
        ...d.annotations,
        {
          id,
          kind,
          x,
          y,
          width: 20,
          height: 12,
          text:
            kind === 'step'
              ? String(d.annotations.filter((a) => a.kind === 'step').length + 1)
              : kind === 'text'
                ? 'Your label'
                : '',
          color: kind === 'highlight' ? '#ffd43b' : '#324378',
          size: kind === 'text' ? 40 : hides(kind) ? 48 : 26,
        },
      ],
    });
    setSelected(id);
    setMode('select');
  }
  function dimensions(width: number, height: number) {
    change({
      width,
      height,
      padding: Math.min(d.padding, Math.floor(Math.min(width, height) * 0.25)),
    });
  }

  return (
    <section
      className="screenshot-studio"
      aria-label="Screenshot editor"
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
        <button
          onClick={() => importer.current?.click()}
          disabled={!mounted || busy}
          aria-label={image ? 'Replace image' : 'Add image'}
          data-tooltip={image ? 'Replace image' : 'Add image'}
        >
          <ImagePlus size={16} />{' '}
          <span className="shot-action-label">{image ? 'Replace image' : 'Add image'}</span>
        </button>
        <button onClick={undo} disabled={!history.past.length || busy} aria-label="Undo">
          <Undo2 size={16} />
        </button>
        <button onClick={redo} disabled={!history.future.length || busy} aria-label="Redo">
          <Redo2 size={16} />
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
      <div className="shot-workspace">
        <div
          className="shot-controls-pane"
          role="region"
          aria-label="Composition controls"
          tabIndex={0}
        >
          <fieldset className="shot-inspector" disabled={!mounted || busy}>
            <legend>Composition</legend>
            <ScreenshotLooks design={d} source={sourcePreview} onChange={commit} />
            <label>
              Canvas preset
              <select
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
                  Custom size
                </option>
                {canvasPresets.map(([size, name]) => (
                  <option key={size} value={size}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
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
                <option value="solid">Solid color</option>
                <option value="transparent">Transparent</option>
              </select>
            </label>
            <div className="shot-swatches">
              {screenshotBackgrounds.map(({ name, color, secondary, mode }) => (
                <button
                  key={name}
                  aria-label={`${name} background`}
                  aria-pressed={d.color === color && d.secondary === secondary}
                  style={{ background: `linear-gradient(135deg,${color},${secondary})` }}
                  onClick={() => change({ background: mode, color, secondary })}
                />
              ))}
            </div>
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
            <NumberField
              label="Padding"
              value={d.padding}
              min={0}
              max={Math.floor(Math.min(d.width, d.height) * 0.4)}
              onChange={(v) => change({ padding: v })}
            />
            <NumberField
              label="Corner radius"
              value={d.radius}
              min={0}
              max={120}
              onChange={(v) => change({ radius: v })}
            />
            <NumberField
              label="Shadow"
              value={d.shadow}
              min={0}
              max={100}
              onChange={(v) => change({ shadow: v })}
            />
            <label>
              Window frame
              <select
                value={d.frame}
                onChange={(e) => change({ frame: e.target.value as ScreenshotDesign['frame'] })}
              >
                <option value="browser">Browser window</option>
                <option value="browser-dark">Browser · dark</option>
                <option value="desktop">Desktop window</option>
                <option value="desktop-dark">Desktop · dark</option>
                <option value="glass">Glass edge</option>
                <option value="polaroid">Paper frame</option>
                <option value="phone">Phone mockup</option>
                <option value="laptop">Laptop mockup</option>
                <option value="none">No frame</option>
              </select>
            </label>
            <ScreenshotFinishing design={d} onChange={commit} />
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
              <button onClick={() => change({ crop: { left: 0, top: 0, right: 0, bottom: 0 } })}>
                Reset crop
              </button>
            </details>
          </fieldset>
        </div>
        <div className="shot-center">
          <div className="shot-canvas-controls">
            <span>
              {d.width} × {d.height} <span className="muted">· preview</span>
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
                  width:
                    zoom === 'fit'
                      ? stageSize.width && stageSize.height
                        ? `${Math.min(stageSize.width, (stageSize.height * d.width) / d.height)}px`
                        : '100%'
                      : `${d.width * Number(zoom)}px`,
                  maxWidth: zoom === 'fit' ? '100%' : 'none',
                  aspectRatio: `${d.width}/${d.height}`,
                }}
              >
                {preview ? (
                  <img src={preview} alt="Screenshot composition preview" draggable={false} />
                ) : (
                  <div className="shot-empty">Preparing local preview…</div>
                )}
                {mode !== 'select' ? (
                  <button
                    className="shot-placement"
                    aria-label={`Place ${mode} on canvas`}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      addAnnotation(
                        mode,
                        Math.min(90, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
                        Math.min(90, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
                      );
                    }}
                  >
                    Click to place {mode}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="shot-empty">
                <ImagePlus size={44} strokeWidth={1} />
                <h2>Give your screenshot a setting.</h2>
                <p>Drop a PNG, JPEG or WebP. You can also paste an image.</p>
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
                <small>Local editing · original preserved · up to 20 MiB</small>
              </div>
            )}
          </div>
          <div className="shot-caption">
            <span>
              {ready
                ? 'Preview matches the composition. Export uses your chosen resolution.'
                : 'Edits are processed in a private worker.'}
            </span>
            <span>{d.annotations.length} layers</span>
          </div>
        </div>
        <div
          className="shot-controls-pane shot-layers-pane"
          role="region"
          aria-label="Workspace controls"
          tabIndex={0}
        >
          <fieldset className="shot-inspector shot-layers" disabled={busy || !image}>
            <legend>
              <Layers size={16} /> Workspace
            </legend>
            <ScreenshotInsight analysis={analysis} design={d} scale={scale} onChange={commit} />
            <h2 className="shot-annotation-heading">Annotations</h2>
            <div className="shot-annotation-tools">
              {annotationKinds.map((kind) => (
                <button
                  key={kind}
                  aria-pressed={mode === kind}
                  onClick={() => {
                    setMode(mode === kind ? 'select' : kind);
                  }}
                >
                  {kindLabels[kind]}
                </button>
              ))}
            </div>
            <p>Pick a tool and click the canvas, or add at the default position.</p>
            {mode !== 'select' && hides(mode) ? (
              <p className="shot-layer-hint">
                Blur and pixelate hide details visually. They are not secure redaction: strong
                settings help, but do not rely on them for passwords or secrets.
              </p>
            ) : null}
            {mode !== 'select' ? (
              <button onClick={() => addAnnotation(mode)}>
                Add {kindLabels[mode].toLowerCase()} at center-left
              </button>
            ) : null}
            <div
              className="shot-layer-list"
              role="group"
              aria-label="Annotation layers"
              tabIndex={0}
            >
              {d.annotations.map((row, i) => (
                <button
                  key={row.id}
                  aria-pressed={selected === row.id}
                  onClick={() => setSelected(row.id)}
                >
                  <span>{String(i + 1).padStart(2, '0')}</span>{' '}
                  {row.kind === 'text' ? row.text || 'Text' : kindLabels[row.kind]}
                </button>
              ))}
            </div>
            {a ? (
              <div className="shot-layer-settings">
                <strong>Edit {kindLabels[a.kind].toLowerCase()}</strong>
                {a.kind === 'text' || a.kind === 'step' ? (
                  <label>
                    Annotation text
                    <input
                      value={a.text}
                      maxLength={a.kind === 'step' ? 3 : 200}
                      onChange={(e) => updateAnnotation({ text: e.target.value })}
                    />
                  </label>
                ) : null}
                {hides(a.kind) ? null : (
                  <label>
                    Annotation color
                    <input
                      type="color"
                      value={a.color}
                      onChange={(e) => updateAnnotation({ color: e.target.value })}
                    />
                  </label>
                )}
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
                {a.kind === 'highlight' ? null : (
                  <NumberField
                    label={hides(a.kind) ? `${kindLabels[a.kind]} strength` : 'Annotation size'}
                    value={a.size}
                    min={12}
                    max={120}
                    onChange={(v) => updateAnnotation({ size: v })}
                  />
                )}
                {boxKinds.includes(a.kind) ? (
                  <div className="shot-pair">
                    <NumberField
                      label="Width (%)"
                      value={a.width}
                      min={1}
                      max={100}
                      onChange={(v) => updateAnnotation({ width: v })}
                    />
                    <NumberField
                      label="Height (%)"
                      value={a.height}
                      min={1}
                      max={100}
                      onChange={(v) => updateAnnotation({ height: v })}
                    />
                  </div>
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
                  <button
                    onClick={() => {
                      change({ annotations: d.annotations.filter((row) => row.id !== a.id) });
                      setSelected('');
                    }}
                  >
                    <Trash2 size={16} /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <p className="shot-layer-hint">
                Select a layer to change its label, position, color and size. Layer order controls
                what appears on top.
              </p>
            )}
          </fieldset>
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
          to 4096 pixels; export up to 16 million pixels. Browser worker canvas support is required.
          No secure redaction, cloud capture or automatic saving. Text uses a system font in the
          export. Tested in desktop browsers.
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
