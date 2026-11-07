import { AnalyticsChoiceControl } from '@/components/analytics-choice';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/analytics/',
  'Optional analytics | Kitolune',
  'Kitolune can use Microsoft Clarity on a few information pages, only if you allow it. It never runs on tool pages, and you can turn it off at any time.',
);

export default function AnalyticsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Optional analytics</h1>
      <p className="mt-4 text-lg">
        Kitolune asks before recording anything, and most of the site never asks at all. Clarity
        does not load until you choose Allow.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Where it can run</h2>
      <p className="mt-3 text-muted">
        Only on the About, How it works, Changelog and guide pages. If you allow it, Microsoft
        Clarity receives your clicks, scrolling, the page&apos;s text and basic device details, and
        sets cookies to connect your visits. We use this to see which explanations help.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Where it never runs</h2>
      <p className="mt-3 text-muted">
        It never runs on tool pages, Workflows or Home. On those pages the site&apos;s security
        policy blocks connections to Clarity, so your files, filenames and tool results are not
        recorded.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Your choice</h2>
      <AnalyticsChoiceControl />
    </main>
  );
}
