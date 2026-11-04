'use client';

import type { WorkflowStep } from '@kitolune/processing-core';

export function WorkflowStepOptions({
  step,
  onChange,
}: {
  step: WorkflowStep;
  onChange: (options: Record<string, unknown>) => void;
}) {
  const options = step.options as Record<string, unknown>;
  const set = (key: string, value: string | number) => onChange({ ...options, [key]: value });
  const field = (
    key: string,
    label: string,
    kind: 'text' | 'number' = 'text',
    bounds?: { min: number; max: number; step?: number },
  ) => (
    <label className="workflow-field" key={key}>
      {label}
      <input
        aria-label={label}
        type={kind}
        value={String(options[key] ?? '')}
        {...bounds}
        onChange={(event) =>
          set(key, kind === 'number' ? Number(event.target.value) : event.target.value)
        }
      />
    </label>
  );
  const select = (
    key: string,
    label: string,
    choices: Array<[string, string]>,
    numeric = false,
  ) => (
    <label className="workflow-field" key={key}>
      {label}
      <select
        aria-label={label}
        value={String(options[key] ?? '')}
        onChange={(event) => set(key, numeric ? Number(event.target.value) : event.target.value)}
      >
        {choices.map(([value, title]) => (
          <option value={value} key={value}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="workflow-step-options">
      {step.toolId === 'rotate-pdf' ? (
        <>
          {select(
            'degrees',
            'Rotation',
            [
              ['90', '90° clockwise'],
              ['180', '180°'],
              ['270', '270° clockwise'],
            ],
            true,
          )}
          {field('pages', 'Pages to rotate')}
        </>
      ) : null}
      {step.toolId === 'extract-pdf-pages' ? field('pages', 'Pages to keep') : null}
      {step.toolId === 'delete-pdf-pages' ? field('pages', 'Pages to remove') : null}
      {step.toolId === 'watermark-pdf' ? (
        <>
          {field('text', 'Watermark text')}
          {field('opacity', 'Opacity', 'number', { min: 0.05, max: 1, step: 0.05 })}
          {select('position', 'Watermark position', [
            ['center', 'Center'],
            ['top', 'Top'],
            ['bottom', 'Bottom'],
          ])}
          {select(
            'angle',
            'Watermark angle',
            [
              ['0', '0°'],
              ['30', '30°'],
              ['45', '45°'],
            ],
            true,
          )}
          {field('pages', 'Pages to watermark')}
        </>
      ) : null}
      {step.toolId === 'page-numbers-pdf' ? (
        <>
          {field('start', 'Starting number', 'number', { min: 1, max: 9999 })}
          {select('position', 'Number position', [
            ['bottom-right', 'Bottom right'],
            ['bottom-center', 'Bottom center'],
            ['bottom-left', 'Bottom left'],
            ['top-right', 'Top right'],
            ['top-center', 'Top center'],
            ['top-left', 'Top left'],
          ])}
          {select('format', 'Number style', [
            ['n', '1'],
            ['n-of-total', '1 / N'],
            ['page-n', 'Page 1'],
            ['roman', 'i, ii, iii'],
            ['roman-upper', 'I, II, III'],
            ['letter', 'a, b, c'],
            ['letter-upper', 'A, B, C'],
          ])}
          {field('pages', 'Pages to number')}
        </>
      ) : null}
      {step.toolId === 'split-pdf' ? (
        <>
          <label className="workflow-field">
            Split mode
            <select
              aria-label="Split mode"
              value={step.options.mode}
              onChange={(event) =>
                onChange(
                  event.target.value === 'pages'
                    ? { mode: 'pages' }
                    : event.target.value === 'ranges'
                      ? { mode: 'ranges', ranges: '1' }
                      : { mode: 'every', every: 1 },
                )
              }
            >
              <option value="every">Every N pages</option>
              <option value="pages">Every page</option>
              <option value="ranges">Page ranges</option>
            </select>
          </label>
          {step.options.mode === 'every'
            ? field('every', 'Pages per part', 'number', { min: 1, max: 1000 })
            : null}
          {step.options.mode === 'ranges' ? field('ranges', 'Split ranges') : null}
          <p className="workflow-step-note">
            Keep Split last. Multiple parts are returned as a ZIP.
          </p>
        </>
      ) : null}
      {['merge-pdf', 'reverse-pdf-pages', 'compress-pdf'].includes(step.toolId) ? (
        <p className="workflow-step-note">
          {step.toolId === 'merge-pdf'
            ? 'Combines incoming PDFs in their listed order.'
            : step.toolId === 'compress-pdf'
              ? 'Recompresses supported JPEG images. Keeps the previous file when the result is not smaller.'
              : 'Reverses every page in each incoming PDF.'}
        </p>
      ) : null}
      {'pages' in options ? (
        <p className="workflow-step-note">
          Page numbers refer to this step’s incoming PDF. Use a range such as 1-3, 5
          {['rotate-pdf', 'watermark-pdf', 'page-numbers-pdf'].includes(step.toolId)
            ? ', or all'
            : ''}
          .
        </p>
      ) : null}
    </div>
  );
}
