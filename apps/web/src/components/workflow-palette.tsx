'use client';

import { useState } from 'react';
import type { WorkflowToolId } from '@kitolune/processing-core';
import { workflowTools, workflowToolTitle } from '@/lib/workflow-templates';
import { artworkThumb, toolArtwork } from '@/lib/tool-artwork';
import { HoverRows } from './hover-rows';

const descriptions: Record<WorkflowToolId, string> = {
  'merge-pdf': 'Combine connected PDFs in input order.',
  'rotate-pdf': 'Turn all or selected pages.',
  'reverse-pdf-pages': 'Reverse the page order.',
  'extract-pdf-pages': 'Keep the pages you choose.',
  'delete-pdf-pages': 'Leave out selected pages.',
  'watermark-pdf': 'Add a text watermark.',
  'page-numbers-pdf': 'Number the pages.',
  'compress-pdf': 'Reduce supported images when possible.',
  'split-pdf': 'Finish with separate PDFs or a ZIP.',
};

export function WorkflowPalette({
  disabled,
  onAdd,
  onInput,
}: {
  disabled: boolean;
  onAdd: (id: WorkflowToolId) => void;
  onInput: () => void;
}) {
  const [query, setQuery] = useState('');
  const matches = workflowTools.filter((id) =>
    `${workflowToolTitle(id)} ${descriptions[id]}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <aside className="workflow-palette" aria-label="Step palette">
      <label className="workflow-field">
        <span className="sr-only">Search steps</span>
        <input
          type="search"
          placeholder="Search steps…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p className="collection-eyebrow">Input</p>
      <button className="workflow-palette-input" type="button" onClick={onInput}>
        Your PDFs <small>Choose and order original files</small>
      </button>
      <p className="collection-eyebrow">PDF operations · {matches.length}</p>
      <HoverRows changes={matches.join()}>
        <ul>
          {matches.map((id) => (
            <li
              key={id}
              draggable={!disabled}
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-kitolune-step', id);
                event.dataTransfer.effectAllowed = 'copy';
              }}
            >
              <button
                data-hover-row
                type="button"
                disabled={disabled}
                data-tooltip={`Add ${workflowToolTitle(id)}`}
                onClick={() => onAdd(id)}
              >
                <img
                  src={artworkThumb(toolArtwork(id))}
                  alt=""
                  width={30}
                  height={26}
                  draggable={false}
                />
                <span>
                  <strong>{workflowToolTitle(id)}</strong>
                  <small>{descriptions[id]}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </HoverRows>
      {!matches.length ? <p className="workflow-help">No matching step.</p> : null}
      <p className="workflow-palette-note">
        Drag a step onto the canvas or click to add it. Right-click the canvas for more options.
      </p>
      <a href="/privacy/">Files stay on this device</a>
    </aside>
  );
}
