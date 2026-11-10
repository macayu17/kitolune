import { informationMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';

export const metadata: Metadata = informationMetadata(
  '/privacy/',
  'Privacy | Kitolune',
  'How Kitolune handles files, local processing, downloaded assets and optional browser storage.',
);

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Privacy</h1>
      <p className="mt-4 text-lg">
        Kitolune tools run in your browser. Document contents, extracted text, and filenames are not
        sent to Kitolune or to an account service. There is no account service in this build.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What still uses the network</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The first visit downloads the application, font, and merge worker from this site.</li>
        <li>
          The optional on-device AI tools download a model pack from this site after you ask for it.
        </li>
        <li>
          Opening PDF Studio downloads the PDFium pack from this same site. It is not loaded for
          merge.
        </li>
        <li>A service worker stores those assets so a later visit can reload offline.</li>
        <li>
          If you use the feedback form, your message, the page you sent it from and your email, if
          you add one, go to this site and are emailed to the owner through Resend. Nothing is sent
          unless you press Send feedback.
        </li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">What is stored</h2>
      <p className="mt-3 text-muted">
        The host can log your IP address and the public asset paths requested by your browser. Page
        visits are counted without cookies, and a few information pages also record clicks. Your
        files and tool text are never sent, and you can turn analytics off.{' '}
        <a className="underline" href="/analytics/">
          About analytics
        </a>
      </p>
      <p className="mt-3 text-muted">
        Theme, pinned tool IDs, and the sidebar preference can be saved in this browser. Documents
        stay in memory unless you choose “Save session on this device.” That action stores the
        original files and their names in this browser’s IndexedDB, up to five sessions and 64 MiB
        total. Kitolune does not encrypt these saved files. Anyone with access to this browser
        profile may be able to read them. The browser may also clear its storage.
      </p>
      <p className="mt-3 text-muted">
        Reopen or delete saved files from Home → Recent &amp; saved. “Delete all saved sessions”
        removes saved documents without changing your downloaded results, preferences, or installed
        offline packs. A saved session contains original files, not tool settings or result history.
        Unsaved recent files disappear when the tab reloads or closes.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What this page does not claim</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>A browser extension or the device itself can still see open files.</li>
        <li>Encryption, redaction, and metadata removal are not shipped.</li>
      </ul>
      <p className="mt-6">
        <a href="/licenses/NOTICE.txt">Third-party engine and font notices</a>
      </p>
    </main>
  );
}
