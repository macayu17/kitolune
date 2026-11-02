'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { PdfSession } from './pdf-session';

const strengths = [
  [0.3, 'Light'],
  [0.55, 'Medium'],
  [0.85, 'Strong'],
] as const;

export function WatermarkTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('Draft');
  const [opacity, setOpacity] = useState<(typeof strengths)[number][0]>(0.3);
  const [position, setPosition] = useState<'center' | 'top' | 'bottom'>('center');
  const [angle, setAngle] = useState<0 | 30 | 45>(45);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [ranges, setRanges] = useState('1');
  const trimmed = text.trim();
  let problem: string | null = null;
  const singleLine = [...trimmed].every((char) => char.charCodeAt(0) >= 32);
  if (pageCount && (trimmed.length < 1 || trimmed.length > 80 || !singleLine))
    problem = 'Use 1 to 80 characters on one line.';
  if (pageCount && scope === 'selected' && !problem) {
    try {
      parsePageSelection(pageCount, ranges);
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the selected pages.';
    }
  }

  return (
    <PdfSession
      limitations={limitations}
      action="Add watermark"
      cancelName="watermark"
      downloadLabel="Download watermarked PDF"
      confirmTitle="Remove the watermarked PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null
      }
      run={(file, runner, handlers) =>
        runner.save(
          'watermark',
          [file],
          { text: trimmed, opacity, position, angle, pages: scope === 'all' ? 'all' : ranges },
          handlers,
        )
      }
    >
      <fieldset className="tool-options" disabled={pageCount === 0}>
        <legend className="visually-hidden">Watermark</legend>
        <label className="tool-option-field">
          Watermark text
          <input
            type="text"
            maxLength={80}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {strengths.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="watermark-strength"
              checked={opacity === value}
              onChange={() => setOpacity(value)}
            />{' '}
            {label}
          </label>
        ))}
        {(
          [
            ['center', 'Center'],
            ['top', 'Top'],
            ['bottom', 'Bottom'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="watermark-position"
              checked={position === value}
              onChange={() => setPosition(value)}
            />{' '}
            {label}
          </label>
        ))}
        {(
          [
            [0, 'Horizontal'],
            [30, '30 degrees'],
            [45, '45 degrees'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="watermark-angle"
              checked={angle === value}
              onChange={() => setAngle(value)}
            />{' '}
            {label}
          </label>
        ))}
        <label>
          <input
            type="radio"
            name="watermark-scope"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />{' '}
          All pages
        </label>
        <label>
          <input
            type="radio"
            name="watermark-scope"
            checked={scope === 'selected'}
            onChange={() => setScope('selected')}
          />{' '}
          Selected pages
        </label>
        {scope === 'selected' ? (
          <label className="tool-option-field">
            Pages to mark
            <input
              type="text"
              maxLength={2000}
              value={ranges}
              onChange={(event) => setRanges(event.target.value)}
            />
          </label>
        ) : null}
      </fieldset>
    </PdfSession>
  );
}
