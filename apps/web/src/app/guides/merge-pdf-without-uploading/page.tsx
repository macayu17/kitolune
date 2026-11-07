import { informationMetadata } from '@/lib/seo-metadata';
import { screenshotSize } from '@/lib/tool-screenshots';

export const metadata = informationMetadata(
  '/guides/merge-pdf-without-uploading/',
  'How to merge PDFs without uploading them | Kitolune',
  'Merge confidential PDFs on your own device, check that nothing left your browser, and learn what local merging does not protect against.',
);

export default function MergeWithoutUploadingGuide() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">How to merge PDFs without uploading them</h1>
      <p className="mt-4 text-lg">
        Most online PDF tools send your file to a server, do the work there, and send a result back.
        For a contract, a medical form or a bank statement, you may prefer that the file stays with
        you. A browser can do this work itself.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Merge on your device</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
        <li>
          Open{' '}
          <a className="underline" href="/pdf/merge/">
            Merge PDF
          </a>
          .
        </li>
        <li>Select Choose PDF files and pick two or more PDFs from this device.</li>
        <li>Put the files in the order you want.</li>
        <li>Select Merge PDFs, check the result, then select Download merged PDF.</li>
      </ol>
      <p className="mt-3 text-muted">
        The files are assembled by a worker inside your browser tab, and the originals are not
        changed.
      </p>
      <figure className="tool-screenshot">
        <img
          src="/screenshots/merge-pdf.webp"
          alt="Merge PDF with three sample files in the list and a preview of the first page."
          {...screenshotSize}
          loading="lazy"
        />
        <figcaption>Three sample PDFs in order, previewed before merging.</figcaption>
      </figure>
      <h2 className="mt-8 text-2xl font-semibold">Check it yourself</h2>
      <p className="mt-3 text-muted">
        Two checks take a minute, and neither needs you to trust a privacy page.
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <strong>Turn off your Wi-Fi.</strong> Finish{' '}
          <a className="underline" href="/offline/">
            offline setup
          </a>
          , disconnect, then merge. A tool that needed a server could not finish.
        </li>
        <li>
          <strong>Watch the Network tab.</strong> Open your browser&apos;s developer tools, go to
          Network, and run the merge. You should see the site&apos;s own files, and no request
          carrying your document.
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">What local merging does not do</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          It does not clean the document. Hidden data in the pages you merge can remain in the
          result.
        </li>
        <li>Encrypted PDFs are refused. The tool does not remove or bypass a password.</li>
        <li>
          This build accepts up to 20 files, 32 MB each, 64 MB together, and 1,000 pages. Very large
          files can run out of browser memory.
        </li>
        <li>
          It cannot protect a file from something else on your device, such as a malicious browser
          extension.
        </li>
      </ul>
      <p className="mt-8">
        <a className="underline" href="/pdf/merge/">
          Merge PDFs on your device
        </a>{' '}
        ·{' '}
        <a className="underline" href="/how-it-works/">
          How local processing works
        </a>
      </p>
    </main>
  );
}
