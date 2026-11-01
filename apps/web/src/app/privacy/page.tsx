import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy',
  description:
    'How this Kitolune build handles files: local PDF assembly and viewing, same-origin assets, and no document upload.',
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Privacy</h1>
      <p className="mt-4 text-lg">
        Merge and the experimental viewer run in your browser. The PDF bytes, extracted text, and
        filenames are not sent to Kitolune or to an account service. There is no account service in
        this build.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What still uses the network</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The first visit downloads the application, font, and merge worker from this site.</li>
        <li>
          Opening PDF Studio downloads the PDFium pack from this same site. It is not loaded for
          merge.
        </li>
        <li>A service worker stores those assets so a later visit can reload offline.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">What is stored</h2>
      <p className="mt-3 text-muted">
        The host can log your IP address and the public asset paths requested by your browser. No
        analytics are enabled.
      </p>
      <p className="mt-3 text-muted">
        The theme choice can be saved in IndexedDB and mirrored to local storage so the next page
        can paint before JavaScript starts. Documents are not saved. Closing or resetting the merge
        tool drops the result from memory. Browser storage can also be cleared from the offline
        page.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What this page does not claim</h2>
      <p className="mt-3">
        <a href="/licenses/NOTICE.txt">Third-party engine and font notices</a>
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>A browser extension or the device itself can still see open files.</li>
        <li>Encryption, redaction, and metadata removal are not shipped.</li>
        <li>No public web address is configured, so pages ask crawlers not to index this build.</li>
      </ul>
    </main>
  );
}
