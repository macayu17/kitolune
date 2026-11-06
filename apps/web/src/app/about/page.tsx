import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/about/',
  'About Kitolune: private tools that work offline',
  'Kitolune is a free set of PDF, image, text and file tools that run on your device, keep your files with you, and work offline after setup.',
);

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">About Kitolune</h1>
      <p className="mt-4 text-lg">
        Kitolune is a set of everyday tools for PDFs, images, text and files that run on your own
        device. It is built on one idea: a small job should not mean handing your document to
        someone else&apos;s server.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What we promise</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>Your files are processed in your browser, and they stay with you.</li>
        <li>There is no account to create.</li>
        <li>After a one-time setup, the tools work without internet.</li>
        <li>Each tool states its limits, so you know what it cannot do.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">How to hold us to it</h2>
      <p className="mt-3 text-muted">
        You do not have to take our word for it. Turn off your Wi-Fi after setup and run a tool, or
        watch the Network tab in your browser&apos;s developer tools.{' '}
        <a className="underline" href="/how-it-works/">
          See how local processing works
        </a>
        , including what it cannot protect against.
      </p>
      <p className="mt-8">
        <a className="underline" href="/tools/">
          Browse every tool
        </a>{' '}
        ·{' '}
        <a className="underline" href="/privacy/">
          Privacy
        </a>{' '}
        ·{' '}
        <a className="underline" href="/contact/">
          Contact
        </a>
      </p>
      <p className="mt-8 text-sm text-muted">
        Moon artwork rendered from imagery by NASA&apos;s Scientific Visualization Studio.
      </p>
    </main>
  );
}
