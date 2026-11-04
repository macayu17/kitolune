'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { planReorder } from '@kitolune/pdf-engine/page-plan';
import { OrderMoves } from './order-moves';
import { PageFace, usePageThumbs } from './page-thumbs';
import { PdfSession, usePdfFile } from './pdf-session';

function ReorderPages({
  order,
  dragFrom,
  setDragFrom,
  move,
}: {
  order: number[];
  dragFrom: number | null;
  setDragFrom: (index: number | null) => void;
  move: (index: number, target: number) => void;
}) {
  const { file, pageCount } = usePdfFile();
  const thumbs = usePageThumbs(
    file,
    Array.from({ length: Math.min(pageCount, 36) }, (_, index) => index),
  );
  if (!order.length) {
    return (
      <p className="text-sm text-muted">Choose a PDF, then drag a page or use the move buttons.</p>
    );
  }
  return (
    <>
      <ol aria-label="Page order" className="page-order">
        {order.map((page, index) => (
          <li
            key={`${page}-${index}`}
            draggable
            onDragStart={() => setDragFrom(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (dragFrom !== null) move(dragFrom, index);
              setDragFrom(null);
            }}
          >
            <PageFace url={thumbs.get(page - 1)} page={page} />
            <span className="order-label">Page {page}</span>
            <OrderMoves
              upLabel={`Move page ${page} up`}
              downLabel={`Move page ${page} down`}
              upDisabled={index === 0}
              downDisabled={index === order.length - 1}
              onUp={() => move(index, index - 1)}
              onDown={() => move(index, index + 1)}
            />
          </li>
        ))}
      </ol>
      {pageCount > 36 ? (
        <p className="text-sm text-muted">Previews show the first 36 pages.</p>
      ) : null}
    </>
  );
}

export function ReorderTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  let problem: string | null = null;
  if (pageCount) {
    try {
      planReorder(pageCount, order);
    } catch (caught) {
      problem = caught instanceof JobError ? caught.safeMessage : 'Check the page order.';
    }
  }

  function move(index: number, target: number) {
    if (target < 0 || target >= order.length || target === index) return;
    const next = order.slice();
    const [page] = next.splice(index, 1);
    next.splice(target, 0, page!);
    setOrder(next);
  }

  return (
    <PdfSession
      limitations={limitations}
      action="Reorder pages"
      cancelName="reorder"
      downloadLabel="Download reordered PDF"
      confirmTitle="Remove the reordered PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready={Boolean(pageCount) && !problem}
      onFile={(count) => {
        setPageCount(count);
        setOrder(Array.from({ length: count }, (_, index) => index + 1));
      }}
      summary={
        problem ? (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        ) : null
      }
      run={(file, runner, handlers) => runner.save('reorder', [file], { order }, handlers)}
    >
      <ReorderPages order={order} dragFrom={dragFrom} setDragFrom={setDragFrom} move={move} />
    </PdfSession>
  );
}
