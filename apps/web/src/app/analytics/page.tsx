import { AnalyticsChoiceControl } from '@/components/analytics-choice';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/analytics/',
  'Optional analytics | Kitolune',
  'Kitolune can use Microsoft Clarity and Vercel analytics on a few information pages, only if you allow it. They never run on tool pages, and you can turn them off at any time.',
);

export default function AnalyticsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Optional analytics</h1>
      <p className="mt-4 text-lg">
        Kitolune asks before recording anything, and most of the site never asks at all. Nothing
        below loads until you choose Allow.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Where they can run</h2>
      <p className="mt-3 text-muted">
        Only on the About, How it works, Changelog and guide pages. If you allow it, Microsoft
        Clarity receives your clicks, scrolling, the page&apos;s text and basic device details, and
        sets cookies to connect your visits. Vercel Web Analytics and Speed Insights receive the
        page you visited, where you came from, your device type, your rough location and how fast
        the page loaded. We use this to see which explanations help and which pages feel slow.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Where they never run</h2>
      <p className="mt-3 text-muted">
        None of them run on tool pages, Workflows or Home, so your files, filenames and tool results
        are not recorded. On those pages the site&apos;s security policy also blocks connections to
        Clarity.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Your choice</h2>
      <AnalyticsChoiceControl />
    </main>
  );
}
