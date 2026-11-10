import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/how-it-works/',
  'How local processing works | Kitolune',
  'How Kitolune processes files inside your browser, what still uses the network, and what local processing cannot protect against.',
);

export default function HowItWorksPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">How local processing works</h1>
      <p className="mt-4 text-lg">
        A Kitolune page is a set of static files. Your browser downloads them, and the tool then
        runs on your device. There is no application server that receives your document and no
        account to sign in to.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What happens when you choose a file</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
        <li>Your browser reads the file into memory. Nothing is sent when you choose it.</li>
        <li>
          PDF work runs in a Web Worker, a background thread in the same tab. Worker files are
          served with a policy that blocks their network connections.
        </li>
        <li>
          The result is created in the browser and stays there until you select Download. The
          original file is not changed.
        </li>
      </ol>
      <h2 className="mt-8 text-2xl font-semibold">What still uses the network</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The first visit downloads the application from this site.</li>
        <li>
          Some tools need a larger engine, such as the PDF Studio pack or the optional on-device AI
          model. These download from this site when needed. They are files coming to you, not
          documents leaving you.
        </li>
        <li>The host can log your IP address and the public file paths your browser requests.</li>
        <li>
          Page visits are counted without cookies, and on information pages such as this one
          Microsoft Clarity records your visit, unless you turn analytics off. Your files and tool
          text are never sent.{' '}
          <a className="underline" href="/analytics/">
            About analytics
          </a>
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">How to check this yourself</h2>
      <p className="mt-3 text-muted">
        Finish{' '}
        <a className="underline" href="/offline/">
          offline setup
        </a>
        , turn off your Wi-Fi, and run a tool. It keeps working, because the work happens on your
        device.
      </p>
      <p className="mt-3 text-muted">
        Open your browser&apos;s developer tools, go to the Network tab, and run a tool. You will
        see downloads of the site&apos;s own files and, unless analytics are off, one small visit
        count sent to this site. You should not see a request carrying your document.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What local processing cannot protect against</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          Anything else with access to your device or browser, such as an extension or malware, may
          be able to see an open file.
        </li>
        <li>
          Files you choose to save with “Save session on this device” are stored unencrypted in this
          browser profile.
        </li>
        <li>
          Splitting or extracting pages does not sanitize a document. Hidden data in copied pages
          can remain.
        </li>
        <li>Limits differ by device. Large files can run out of browser memory.</li>
      </ul>
      <p className="mt-8">
        <a className="underline" href="/guides/merge-pdf-without-uploading/">
          How to merge PDFs without uploading them
        </a>{' '}
        ·{' '}
        <a className="underline" href="/guides/compress-pdf-without-uploading/">
          How to compress a PDF without uploading it
        </a>{' '}
        ·{' '}
        <a className="underline" href="/guides/compress-images-without-uploading/">
          How to compress images without uploading them
        </a>{' '}
        ·{' '}
        <a className="underline" href="/guides/upload-vs-in-browser-file-tools/">
          Upload-based vs in-browser tools
        </a>{' '}
        ·{' '}
        <a className="underline" href="/privacy/">
          Read the privacy page
        </a>{' '}
        ·{' '}
        <a className="underline" href="/offline/">
          Offline setup
        </a>
      </p>
    </main>
  );
}
