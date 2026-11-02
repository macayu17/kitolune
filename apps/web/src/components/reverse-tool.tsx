'use client';

import { PdfSession } from './pdf-session';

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
      summary={<p>The last page becomes the first. Every page stays in the file.</p>}
      run={(file, runner, handlers) => runner.save('reverse', [file], { pages: 'all' }, handlers)}
    />
  );
}
