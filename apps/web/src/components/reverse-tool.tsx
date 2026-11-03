'use client';

import { PageFace, usePageThumbs } from './page-thumbs';
import { PdfSession, usePdfFile } from './pdf-session';

function ReversePreview() {
  const { file, pageCount } = usePdfFile();
  const start = Math.max(0, pageCount - 36);
  const pages = Array.from(
    { length: Math.max(0, pageCount - start) },
    (_, index) => pageCount - 1 - index,
  );
  const thumbs = usePageThumbs(file, pages);
  if (!pageCount) return <p>The last page becomes the first. Every page stays in the file.</p>;
  return (
    <div className="tool-summary">
      <h3>Result order</h3>
      <ol className="page-order" aria-label="Pages in the result">
        {pages.map((index) => (
          <li key={index}>
            <PageFace url={thumbs.get(index)} page={index + 1} />
            <span>Page {index + 1}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">
        {pageCount > 36
          ? 'Showing the 36 pages that move to the front.'
          : 'The last page becomes the first.'}
      </p>
    </div>
  );
}

export function ReverseTool({ limitations }: { limitations: string[] }) {
  return (
    <PdfSession
      limitations={limitations}
      action="Reverse pages"
      cancelName="reverse"
      downloadLabel="Download reversed PDF"
      confirmTitle="Remove the reversed PDF?"
      confirmBody="This forgets the download link. Save it first if you want to keep it. Your original PDF is unchanged."
      ready
      onFile={() => undefined}
      summary={<ReversePreview />}
      run={(file, runner, handlers) => runner.save('reverse', [file], { pages: 'all' }, handlers)}
    />
  );
}
