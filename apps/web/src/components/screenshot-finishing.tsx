'use client';

import { Sparkles, ScanLine, Check, RotateCcw } from 'lucide-react';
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
        Start with a look <span>6 built in</span>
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

export function ScreenshotFinishing({
  design: d,
  onChange,
}: {
  design: ScreenshotDesign;
  onChange: (d: ScreenshotDesign) => void;
}) {
  function change(p: Partial<ScreenshotDesign>) {
    onChange({ ...d, ...p });
  }
  return (
    <>
      <details className="shot-section">
        <summary>Light &amp; texture</summary>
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
            onChange={(e) => change({ texture: e.target.value as ScreenshotDesign['texture'] })}
          >
            <option value="none">None</option>
            <option value="grain">Fine grain</option>
            <option value="grid">Grid</option>
            <option value="dots">Dots</option>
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
        <div className="shot-pair">
          <label>
            Shadow color
            <input
              type="color"
              value={d.shadowColor}
              onChange={(e) => change({ shadowColor: e.target.value })}
            />
          </label>
          <label>
            Frame caption
            <input
              maxLength={80}
              value={d.frameTitle}
              placeholder="Optional"
              onChange={(e) => change({ frameTitle: e.target.value })}
            />
          </label>
        </div>
        <small className="shot-caption-hint">Captions appear in window and paper frames.</small>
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
        <div className="shot-shadow-presets" role="group" aria-label="Shadow presets">
          {[
            { name: 'None', shadow: 0, shadowOpacity: 0, shadowOffset: 0 },
            { name: 'Close', shadow: 12, shadowOpacity: 28, shadowOffset: 5 },
            { name: 'Soft', shadow: 40, shadowOpacity: 22, shadowOffset: 14 },
            { name: 'Floating', shadow: 65, shadowOpacity: 30, shadowOffset: 32 },
          ].map(({ name, ...patch }) => (
            <button key={name} onClick={() => change(patch)}>
              {name}
            </button>
          ))}
        </div>
      </details>
      <details className="shot-section">
        <summary>Position &amp; angle</summary>
        <Range
          label="Image scale"
          value={Math.round(d.imageScale * 100)}
          min={50}
          max={100}
          unit="%"
          onChange={(v) => change({ imageScale: v / 100 })}
        />
        <Range
          label="Image tilt"
          value={d.tilt}
          min={-15}
          max={15}
          unit="°"
          onChange={(tilt) => change({ tilt })}
        />
        <Range
          label="Image horizontal position"
          value={d.offsetX}
          min={-30}
          max={30}
          unit="%"
          onChange={(offsetX) => change({ offsetX })}
        />
        <Range
          label="Image vertical position"
          value={d.offsetY}
          min={-30}
          max={30}
          unit="%"
          onChange={(offsetY) => change({ offsetY })}
        />
        <button onClick={() => change({ imageScale: 1, tilt: 0, offsetX: 0, offsetY: 0 })}>
          <RotateCcw size={14} /> Center &amp; straighten
        </button>
      </details>
      <details className="shot-section">
        <summary>Image adjustments</summary>
        <Range
          label="Image brightness"
          value={d.brightness}
          min={50}
          max={150}
          unit="%"
          onChange={(brightness) => change({ brightness })}
        />
        <Range
          label="Image contrast"
          value={d.contrast}
          min={50}
          max={150}
          unit="%"
          onChange={(contrast) => change({ contrast })}
        />
        <Range
          label="Image saturation"
          value={d.saturation}
          min={0}
          max={200}
          unit="%"
          onChange={(saturation) => change({ saturation })}
        />
        <Range
          label="Image grayscale"
          value={d.grayscale}
          min={0}
          max={100}
          unit="%"
          onChange={(grayscale) => change({ grayscale })}
        />
        <button
          onClick={() => change({ brightness: 100, contrast: 100, saturation: 100, grayscale: 0 })}
        >
          Reset image adjustments
        </button>
      </details>
    </>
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

function Range({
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
        <output>
          {Math.round(value)}
          {unit}
        </output>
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
