'use client';

import { useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';
import { OrderMoves } from './order-moves';
import { PageFace, usePageThumbs } from './page-thumbs';
import { PdfSession, usePdfFile } from './pdf-session';

type PageEdit = { id: number; page: number; turns: number };

function OrganizePages({
  pages,
  selected,
  select,
  move,
  controls,
}: {
  pages: PageEdit[];
  selected?: number;
  select: (id: number) => void;
  move: (from: number, to: number) => void;
  controls: React.ReactNode;
}) {
  const { file, pageCount } = usePdfFile();
  const thumbs = usePageThumbs(
    file,
    Array.from({ length: Math.min(pageCount, 36) }, (_, i) => i),
  );
  const drag = useRef<number | null>(null);
  if (!pages.length) return null;
  return (
    <>
      {controls}
      <ol aria-label="Output page order" className="page-order">
        {pages.map(({ id, page, turns }, position) => (
          <li
            key={id}
            draggable
            onDragStart={() => (drag.current = position)}
            onDragOver={(event) => event.preventDefault()}
            onDragEnd={() => (drag.current = null)}
            onDrop={(event) => {
              event.preventDefault();
              if (drag.current !== null) move(drag.current, position);
              drag.current = null;
            }}
          >
            <span className="grid h-16 w-14 place-items-center overflow-hidden" aria-hidden="true">
              <span style={{ transform: `rotate(${turns * 90}deg)`, width: turns % 2 ? 42 : 56 }}>
                <PageFace url={thumbs.get(page - 1)} page={page} />
              </span>
            </span>
            <Button
              variant="quiet"
              aria-pressed={id === selected}
              className="min-w-0 justify-start whitespace-normal px-2 text-left aria-pressed:underline"
              onClick={() => select(id)}
            >
              {position + 1}. Page {page}
              {turns ? ` · ${turns * 90}°` : ''}
            </Button>
            <OrderMoves
              upLabel={`Move item ${position + 1} up`}
              downLabel={`Move item ${position + 1} down`}
              upDisabled={position === 0}
              downDisabled={position === pages.length - 1}
              onUp={() => move(position, position - 1)}
              onDown={() => move(position, position + 1)}
            />
          </li>
        ))}
      </ol>
    </>
  );
}

export function OrganizeTool({ limitations }: { limitations: string[] }) {
  const [pages, setPages] = useState<PageEdit[]>([]);
  const [history, setHistory] = useState<PageEdit[][]>([]);
  const [selected, setSelected] = useState(1);
  const nextId = useRef(1);
  const active = pages.find((row) => row.id === selected) ?? pages[0];

  function update(next: PageEdit[]) {
    setHistory((past) => [...past.slice(-39), pages]);
    setPages(next);
  }

  function move(from: number, to: number) {
    if (from === to || !pages[from] || !pages[to]) return;
    const next = pages.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    update(next);
  }

  function duplicate() {
    if (!active || pages.length >= MERGE_LIMITS.maxPages) return;
    const copy = { ...active, id: nextId.current++ };
    const next = pages.slice();
    next.splice(pages.indexOf(active) + 1, 0, copy);
    update(next);
    setSelected(copy.id);
  }

  return (
    <PdfSession
      limitations={limitations}
      action="Save organized PDF"
      cancelName="organization"
      downloadLabel="Download organized PDF"
      confirmTitle="Clear the organizer?"
      confirmBody="Download the edited copy before clearing the workspace if you want to keep it."
      ready={pages.length > 0}
      onFile={(count) => {
        setPages(
          Array.from({ length: count }, (_, index) => ({
            id: index + 1,
            page: index + 1,
            turns: 0,
          })),
        );
        setSelected(1);
        nextId.current = count + 1;
        setHistory([]);
      }}
      run={(file, runner, handlers) =>
        runner.save(
          'organize',
          [file],
          {
            pages: pages.map(({ page, turns }) => ({ page, turns })),
          },
          handlers,
        )
      }
    >
      <OrganizePages
        pages={pages}
        selected={active?.id}
        select={setSelected}
        move={move}
        controls={
          active ? (
            <div
              className="flex flex-wrap items-center gap-2"
              aria-label="Page actions"
              role="group"
            >
              <p className="w-full text-sm text-muted" role="status">
                Item {pages.indexOf(active) + 1} of {pages.length} · Page {active.page}
              </p>
              <Button
                variant="quiet"
                onClick={() =>
                  update(
                    pages.map((row) =>
                      row.id === active.id ? { ...row, turns: (row.turns + 1) % 4 } : row,
                    ),
                  )
                }
              >
                Rotate
              </Button>
              <Button
                variant="quiet"
                onClick={duplicate}
                disabled={pages.length >= MERGE_LIMITS.maxPages}
              >
                Duplicate
              </Button>
              <Button
                variant="quiet"
                onClick={() => update(pages.filter((row) => row.id !== active.id))}
                disabled={pages.length === 1}
              >
                Remove
              </Button>
              <Button
                variant="quiet"
                disabled={!history.length}
                onClick={() => {
                  if (!history.length) return;
                  setPages(history.at(-1)!);
                  setHistory(history.slice(0, -1));
                }}
              >
                Undo
              </Button>
            </div>
          ) : null
        }
      />
    </PdfSession>
  );
}
