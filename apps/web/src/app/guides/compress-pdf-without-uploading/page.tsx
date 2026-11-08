import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/guides/compress-pdf-without-uploading/',
  'How to compress a PDF without uploading it | Kitolune',
  'Make a photo-heavy PDF smaller on your own device, see why some PDFs cannot shrink, and check that the file never left your browser.',
);

export default function CompressPdfWithoutUploadingGuide() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">How to compress a PDF without uploading it</h1>
      <p className="mt-4 text-lg">
        A scanned form or a report full of photos can be too big to email. Most online compressors
        upload the file to their server first. Kitolune makes the PDF smaller inside your browser,
        so the document stays on your device.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Compress on your device</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
        <li>
          Open{' '}
          <a className="underline" href="/pdf/compress-pdf/">
            Compress PDF
          </a>
          .
        </li>
        <li>Select Choose a PDF and pick the file.</li>
        <li>Select Compress PDF.</li>
        <li>
          If the result is smaller, download it. If it is not, no download is offered and your
          original stays as it was.
        </li>
      </ol>
      <h2 className="mt-8 text-2xl font-semibold">What gets smaller, and what does not</h2>
      <p className="mt-3 text-muted">
        Most of a large PDF&apos;s size is usually photos. Compress PDF looks for plain JPEG photos,
        scales any with a long edge above 1600 pixels down to 1600, and saves them again as JPEG.
        Text, vector drawings and page sizes are kept, so text stays selectable.
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>A PDF made mostly of text is often already compact and may not shrink.</li>
        <li>PNG, CMYK and masked images are left as they are.</li>
        <li>Up to 60 large photos are considered in one file.</li>
        <li>
          If a few pages hold most of the size, removing them with{' '}
          <a className="underline" href="/pdf/delete-pages/">
            Delete pages
          </a>{' '}
          can help more than compression.
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">Check it yourself</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <strong>Turn off your Wi-Fi.</strong> Finish{' '}
          <a className="underline" href="/offline/">
            offline setup
          </a>
          , disconnect, then compress. A tool that needed a server could not finish.
        </li>
        <li>
          <strong>Watch the Network tab.</strong> Open your browser&apos;s developer tools, go to
          Network, and run the compression. You should see the site&apos;s own files, and no request
          carrying your document.
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">Limits</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>One PDF at a time, up to 32 MiB and 1,000 pages.</li>
        <li>Encrypted PDFs are refused. The tool does not remove a password.</li>
        <li>Very large files can be slow or run out of memory on phones.</li>
      </ul>
      <p className="mt-8">
        <a className="underline" href="/pdf/compress-pdf/">
          Compress a PDF on your device
        </a>{' '}
        ·{' '}
        <a className="underline" href="/how-it-works/">
          How local processing works
        </a>
      </p>
    </main>
  );
}
