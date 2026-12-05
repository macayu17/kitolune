'use client';

import { Sparkles, ScanLine, Check } from 'lucide-react';
import type { ScreenshotDesign } from '@/lib/screenshot-project';
import type { ScreenshotAnalysis } from '@/lib/screenshot-analysis';
import {
  compositionAssessment,
  fitScreenshotCanvas,
  matchScreenshotPalette,
} from '@/lib/screenshot-composition';
import {
  applyScreenshotLook,
  screenshotBackgrounds,
  screenshotLooks,
} from '@/lib/screenshot-looks';

export function ScreenshotLooks({
  design,
  onChange,
  source,
}: {
  design: ScreenshotDesign;
  onChange: (d: ScreenshotDesign) => void;
  source: string;
}) {
  return (
    <details className="shot-section shot-look-section" open>
      <summary>
        Start with a look <span>{screenshotLooks.length} built in</span>
      </summary>
      <div className="shot-look-grid">
        {screenshotLooks.map((look) => {
          const bg = screenshotBackgrounds.find((b) => b.name === look.background)!;
          return (
            <button
              key={look.name}
              data-tooltip={look.description}
              onClick={() => onChange(applyScreenshotLook(look.name, design))}
              aria-label={`Apply ${look.name} look`}
            >
              <span
                className="shot-look-art"
                style={{ background: `linear-gradient(135deg,${bg.color},${bg.secondary})` }}
              >
                <span data-frame={look.frame} style={{ transform: `rotate(${look.tilt}deg)` }}>
                  {source ? (
                    <img src={source} alt="" draggable={false} />
                  ) : (
                    <span className="shot-mini-content" />
                  )}
                </span>
              </span>
              <span>{look.name}</span>
            </button>
          );
        })}
      </div>
    </details>
  );
}

export function ScreenshotInsight({
  analysis,
  design,
  scale,
  onChange,
}: {
  analysis: ScreenshotAnalysis | null;
  design: ScreenshotDesign;
  scale: number;
  onChange: (d: ScreenshotDesign) => void;
}) {
  const quality = analysis ? compositionAssessment(analysis, design, scale) : null;
  return (
    <section className="shot-insight" aria-label="Canvas analysis">
      <div className="shot-insight-heading">
        <ScanLine size={16} />
        <strong>Canvas check</strong>
        <span className="shot-local-dot">Local</span>
      </div>
      {analysis && quality ? (
        <>
          <dl>
            <div>
              <dt>Original</dt>
              <dd>
                {analysis.width} × {analysis.height}
              </dd>
            </div>
            <div>
              <dt>At export</dt>
              <dd>
                {quality.enlargement > 1.05
                  ? `${quality.enlargement.toFixed(2)}× enlarged`
                  : 'Original detail retained'}
              </dd>
            </div>
          </dl>
          <div className="shot-detected-palette" role="group" aria-label="Detected source colors">
            {analysis.palette.length ? (
              analysis.palette.map((c) => (
                <span
                  key={c}
                  role="img"
                  aria-label={`Source color ${c}`}
                  tabIndex={0}
                  data-tooltip={c}
                  style={{ background: c }}
                />
              ))
            ) : (
              <small>No opaque colors detected.</small>
            )}
          </div>
          {analysis.transparency > 0 ? (
            <p>{analysis.transparency}% of sampled pixels have transparency.</p>
          ) : null}
          <p
            className={
              quality.clipped || quality.exportTooLarge ? 'shot-quality-warning' : 'shot-quality-ok'
            }
          >
            {quality.clipped ? (
              'Part of the frame is outside the canvas. Recenter it to keep it whole.'
            ) : quality.exportTooLarge ? (
              'This export exceeds 16 million pixels. Choose 1× or a smaller canvas.'
            ) : (
              <>
                <Check size={13} /> Composition fits the canvas.
              </>
            )}
          </p>
          {quality.enlargement > 1.5 ? (
            <p>
              Exporting larger adds pixels, not original detail. A smaller canvas or 1× export can
              look sharper.
            </p>
          ) : null}
          <button onClick={() => onChange(matchScreenshotPalette(analysis, design))}>
            <Sparkles size={14} /> Match background
          </button>
          <button onClick={() => onChange(fitScreenshotCanvas(analysis, design))}>
            Fit canvas to screenshot
          </button>
          <small>
            Sampled colors and geometry; suggestions are applied only when you choose them.
          </small>
        </>
      ) : (
        <p>
          Import a screenshot for an automatic palette, resolution check and canvas suggestions.
          Analysis stays on this device.
        </p>
      )}
    </section>
  );
}

export function Range({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="shot-range">
      <span>
        {label}
        <span aria-hidden>
          {Math.round(value)}
          {unit}
        </span>
      </span>
      <input
        aria-label={label}
        type="range"
        value={value}
        min={min}
        max={max}
        step={1}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
