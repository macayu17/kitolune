'use client';

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  boxKinds,
  lineKinds,
  type Annotation,
  type ScreenshotDesign,
} from '@/lib/screenshot-project';

export type Tool = Annotation['kind'] | 'select';
type Point = [number, number];
type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'start' | 'end';
type Drag =
  | { type: 'draw'; start: Point; draft: Annotation }
  | { type: 'move'; start: Point; original: Annotation; draft: Annotation }
  | { type: 'resize'; handle: Handle; original: Annotation; draft: Annotation };

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const round = (v: number) => Math.round(v * 100) / 100;

// The area a layer covers, in canvas percent, for hit testing and handles.
export function annotationBounds(a: Annotation, d: ScreenshotDesign) {
  if (a.kind === 'pen' && a.points?.length) {
    const xs = a.points.filter((_, i) => i % 2 === 0),
      ys = a.points.filter((_, i) => i % 2 === 1);
    const left = Math.min(...xs),
      top = Math.min(...ys);
    return {
      left,
      top,
      width: Math.max(1, Math.max(...xs) - left),
      height: Math.max(1, Math.max(...ys) - top),
    };
  }
  if (lineKinds.includes(a.kind))
    return {
      left: Math.min(a.x, a.x + a.width),
      top: Math.min(a.y, a.y + a.height),
      width: Math.max(1, Math.abs(a.width)),
      height: Math.max(1, Math.abs(a.height)),
    };
  if (a.kind === 'text')
    return {
      left: a.x,
      top: a.y,
      width: Math.max(2, ((a.text.length || 4) * a.size * 0.56 * 100) / d.width),
      height: (a.size * 1.25 * 100) / d.height,
    };
  if (a.kind === 'step') {
    const rx = (a.size * 100) / d.width,
      ry = (a.size * 100) / d.height;
    return { left: a.x - rx, top: a.y - ry, width: rx * 2, height: ry * 2 };
  }
  return {
    left: Math.min(a.x, a.x + a.width),
    top: Math.min(a.y, a.y + a.height),
    width: Math.abs(a.width),
    height: Math.abs(a.height),
  };
}

export function ScreenshotCanvas({
  design: d,
  tool,
  selected,
  color,
  size,
  scale,
  onSelect,
  onChange,
  onCreate,
}: {
  design: ScreenshotDesign;
  tool: Tool;
  selected: string;
  color: string;
  size: number;
  // Screen pixels per canvas pixel, so outlines match the rendered stroke.
  scale: number;
  onSelect: (id: string) => void;
  onChange: (a: Annotation) => void;
  onCreate: (a: Annotation) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  function point(e: ReactPointerEvent): Point {
    const r = root.current!.getBoundingClientRect();
    return [
      round(clamp(((e.clientX - r.left) / r.width) * 100)),
      round(clamp(((e.clientY - r.top) / r.height) * 100)),
    ];
  }
  function capture(e: ReactPointerEvent) {
    root.current?.setPointerCapture(e.pointerId);
  }
  function fresh(kind: Annotation['kind'], [x, y]: Point): Annotation {
    return {
      id: crypto.randomUUID(),
      kind,
      x,
      y,
      width: 0,
      height: 0,
      text:
        kind === 'step'
          ? String(d.annotations.filter((a) => a.kind === 'step').length + 1)
          : kind === 'text'
            ? 'Your label'
            : '',
      color: kind === 'highlight' && color === '#ef4444' ? '#ffd43b' : color,
      size:
        kind === 'text' ? Math.max(28, size) : kind === 'blur' || kind === 'pixelate' ? 48 : size,
      ...(kind === 'pen' ? { points: [x, y] } : {}),
    };
  }
  // A click without a drag still makes a usable layer.
  function finish(a: Annotation): Annotation | null {
    if (a.kind === 'pen') {
      if ((a.points?.length ?? 0) < 4) return null;
      const b = annotationBounds(a, d);
      return { ...a, x: b.left, y: b.top, width: b.width, height: b.height };
    }
    if (a.kind === 'text' || a.kind === 'step') return { ...a, width: 20, height: 12 };
    const small = Math.abs(a.width) + Math.abs(a.height) < 1;
    if (lineKinds.includes(a.kind)) return small ? { ...a, width: 15, height: -10 } : a;
    if (small) return { ...a, width: 20, height: 12 };
    return {
      ...a,
      x: Math.min(a.x, a.x + a.width),
      y: Math.min(a.y, a.y + a.height),
      width: Math.max(0.5, Math.abs(a.width)),
      height: Math.max(0.5, Math.abs(a.height)),
    };
  }

  function down(e: ReactPointerEvent) {
    if (e.button !== 0) return;
    const p = point(e);
    if (tool === 'select') {
      onSelect('');
      return;
    }
    capture(e);
    setDrag({ type: 'draw', start: p, draft: fresh(tool, p) });
  }
  function grab(e: ReactPointerEvent, a: Annotation, handle?: Handle) {
    if (tool !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    capture(e);
    onSelect(a.id);
    setDrag(
      handle
        ? { type: 'resize', handle, original: a, draft: a }
        : { type: 'move', start: point(e), original: a, draft: a },
    );
  }
  function move(e: ReactPointerEvent) {
    if (!drag) return;
    const [x, y] = point(e);
    if (drag.type === 'draw') {
      const a = drag.draft;
      if (a.kind === 'pen') {
        const pts = a.points!;
        const [lx, ly] = [pts.at(-2)!, pts.at(-1)!];
        if (Math.hypot(x - lx, y - ly) < 0.4 || pts.length >= 998) return;
        setDrag({ ...drag, draft: { ...a, points: [...pts, x, y] } });
      } else if (a.kind !== 'text' && a.kind !== 'step')
        setDrag({ ...drag, draft: { ...a, width: round(x - a.x), height: round(y - a.y) } });
      return;
    }
    const o = drag.original;
    if (drag.type === 'move') {
      const dx = x - drag.start[0],
        dy = y - drag.start[1];
      setDrag({
        ...drag,
        draft:
          o.kind === 'pen'
            ? { ...o, points: o.points!.map((v, i) => round(clamp(v + (i % 2 ? dy : dx)))) }
            : { ...o, x: round(clamp(o.x + dx)), y: round(clamp(o.y + dy)) },
      });
      return;
    }
    const h = drag.handle;
    if (h === 'start')
      setDrag({
        ...drag,
        draft: { ...o, x, y, width: round(o.x + o.width - x), height: round(o.y + o.height - y) },
      });
    else if (h === 'end')
      setDrag({ ...drag, draft: { ...o, width: round(x - o.x), height: round(y - o.y) } });
    else {
      const left = h === 'nw' || h === 'sw' ? x : o.x,
        right = h === 'ne' || h === 'se' ? x : o.x + o.width,
        top = h === 'nw' || h === 'ne' ? y : o.y,
        bottom = h === 'sw' || h === 'se' ? y : o.y + o.height;
      setDrag({
        ...drag,
        draft: {
          ...o,
          x: round(Math.min(left, right)),
          y: round(Math.min(top, bottom)),
          width: round(Math.max(0.5, Math.abs(right - left))),
          height: round(Math.max(0.5, Math.abs(bottom - top))),
        },
      });
    }
  }
  function up() {
    if (!drag) return;
    if (drag.type === 'draw') {
      const a = finish(drag.draft);
      if (a) onCreate(a);
    } else if (drag.draft !== drag.original) {
      const a = drag.draft;
      onChange(
        lineKinds.includes(a.kind) && Math.abs(a.width) + Math.abs(a.height) < 0.5
          ? drag.original
          : a,
      );
    }
    setDrag(null);
  }

  const shown = drag?.draft;
  const placing = tool !== 'select';
  return (
    <div
      ref={root}
      className="shot-overlay"
      data-tool={tool}
      role={placing ? 'button' : undefined}
      tabIndex={placing ? 0 : undefined}
      aria-label={placing ? `Place ${tool} on canvas` : undefined}
      onKeyDown={(e) => {
        if (placing && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          const a = finish(fresh(tool, [40, 40]));
          if (a) onCreate(a);
        }
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
    >
      {tool === 'select'
        ? d.annotations.map((a) => {
            const b = annotationBounds(a, d);
            const active = a.id === selected;
            const line = lineKinds.includes(a.kind);
            return (
              <div
                key={a.id}
                className="shot-hit"
                data-selected={active || undefined}
                style={{
                  left: `${b.left}%`,
                  top: `${b.top}%`,
                  width: `${b.width}%`,
                  height: `${b.height}%`,
                }}
                onPointerDown={(e) => grab(e, a)}
              >
                {active && boxKinds.includes(a.kind)
                  ? (['nw', 'ne', 'sw', 'se'] as const).map((h) => (
                      <span
                        key={h}
                        className="shot-handle"
                        data-handle={h}
                        onPointerDown={(e) => grab(e, a, h)}
                      />
                    ))
                  : null}
                {active && line
                  ? (['start', 'end'] as const).map((h) => {
                      const px = h === 'start' ? a.x : a.x + a.width,
                        py = h === 'start' ? a.y : a.y + a.height;
                      return (
                        <span
                          key={h}
                          className="shot-handle"
                          style={{
                            left: `${((px - b.left) / b.width) * 100}%`,
                            top: `${((py - b.top) / b.height) * 100}%`,
                          }}
                          onPointerDown={(e) => grab(e, a, h)}
                        />
                      );
                    })
                  : null}
              </div>
            );
          })
        : null}
      {shown ? (
        <svg className="shot-draft" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <Shape a={shown} d={d} scale={scale} />
        </svg>
      ) : null}
    </div>
  );
}

function Shape({ a, d, scale }: { a: Annotation; d: ScreenshotDesign; scale: number }) {
  const stroke = {
    stroke: a.color,
    strokeWidth: Math.max(2, a.size / 8) * scale,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (a.kind === 'pen') return <polyline points={(a.points ?? []).join(' ')} {...stroke} />;
  if (a.kind === 'arrow' || a.kind === 'line')
    return <line x1={a.x} y1={a.y} x2={a.x + a.width} y2={a.y + a.height} {...stroke} />;
  const b = annotationBounds(a, d);
  const box = {
    x: b.left,
    y: b.top,
    width: Math.max(0.1, b.width),
    height: Math.max(0.1, b.height),
  };
  if (a.kind === 'ellipse')
    return (
      <ellipse
        cx={box.x + box.width / 2}
        cy={box.y + box.height / 2}
        rx={box.width / 2}
        ry={box.height / 2}
        {...stroke}
      />
    );
  if (a.kind === 'highlight') return <rect {...box} fill={a.color} opacity={0.38} />;
  if (a.kind === 'rectangle') return <rect {...box} {...stroke} />;
  return <rect {...box} className="shot-draft-zone" vectorEffect="non-scaling-stroke" />;
}
