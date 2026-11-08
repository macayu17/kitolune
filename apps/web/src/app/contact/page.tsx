import { FeedbackForm } from '@/components/feedback-form';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/contact/',
  'Contact and feedback | Kitolune',
  'Report a bug, suggest a tool or tell us what works. Send feedback straight from this page, with no account. Please do not include private documents.',
);

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Contact and feedback</h1>
      <p className="mt-4 text-lg">
        Found a bug, want a tool that is not here yet, or like something? Tell us below. Every
        message is read.
      </p>
      <section id="feedback" className="mt-8" aria-labelledby="feedback-heading">
        <h2 id="feedback-heading" className="text-2xl font-semibold">
          Send feedback
        </h2>
        <FeedbackForm />
      </section>
      <h2 className="mt-10 text-2xl font-semibold">What helps</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>The tool you were using and what you expected to happen.</li>
        <li>Your browser and device.</li>
        <li>The error message, if one appeared.</li>
      </ul>
      <h2 className="mt-8 text-2xl font-semibold">Keep your files private</h2>
      <p className="mt-3 text-muted">
        Kitolune never sees your documents, so please do not paste private text. If a problem
        depends on a file, describe it or use a harmless example instead. Feedback is separate from
        the tools.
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
