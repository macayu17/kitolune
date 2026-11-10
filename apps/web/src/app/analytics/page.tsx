import { AnalyticsChoiceControl } from '@/components/analytics-choice';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/analytics/',
  'Analytics | Kitolune',
  'Kitolune uses Microsoft Clarity and Vercel analytics on a few information pages. They never run on tool pages, and you can turn them off here.',
);

export default function AnalyticsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Analytics</h1>
      <p className="mt-4 text-lg">
        A few information pages count visits and clicks so we can see what helps. Tool pages never
        do, so your files and documents are not tracked. You can turn this off at any time.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Where they can run</h2>
      <p className="mt-3 text-muted">
        Only on the About, How it works, Changelog and guide pages. There, Microsoft Clarity
        receives your clicks, scrolling, the page&apos;s text and basic device details, and can set
        cookies to connect your visits. For visitors from the EEA, the UK and Switzerland, Clarity
        sets no cookies unless they allowed them earlier. Vercel Web Analytics and Speed Insights
        receive the page you visited, where you came from, your device type, your rough location and
        how fast the page loaded. We use this to see which explanations help and which pages feel
        slow.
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
