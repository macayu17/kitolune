import { informationMetadata } from '@/lib/seo-metadata';

const email = 'ayushhoff@gmail.com';

export const metadata = informationMetadata(
  '/contact/',
  'Contact Kitolune',
  'Report a bug, suggest a tool or ask a question about Kitolune by email. Please describe the problem, and do not attach private documents.',
);

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Contact</h1>
      <p className="mt-4 text-lg">
        Found a bug, or want a tool that is not here yet? Send an email to{' '}
        <a className="underline" href={`mailto:${email}`}>
          {email}
        </a>
        .
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What helps</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The tool you were using and what you expected to happen.</li>
        <li>Your browser and device.</li>
        <li>The error message, if one appeared.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">Keep your files private</h2>
      <p className="mt-3 text-muted">
        Kitolune never sees your documents, so please do not attach private files. If a problem
        depends on a file, describe it or share a harmless example instead. Email is separate from
        the tools, and anything you send is handled as ordinary email.
      </p>
      <p className="mt-8">
        <a className="underline" href="/how-it-works/">
          How local processing works
        </a>{' '}
        ·{' '}
        <a className="underline" href="/privacy/">
          Privacy
        </a>
      </p>
    </main>
  );
}
