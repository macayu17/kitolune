import { AnalyticsChoiceControl } from '@/components/analytics-choice';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/analytics/',
  'Analytics | Kitolune',
  'Kitolune counts page visits without cookies, and records clicks on a few information pages. Your files and tool text are never sent, and you can turn it off.',
);

export default function AnalyticsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Analytics</h1>
      <p className="mt-4 text-lg">
        Kitolune counts page visits so we can see which tools people use. Your files, filenames and
        what you type into tools are never sent. You can turn this off at any time.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">On every page: visit counts</h2>
      <p className="mt-3 text-muted">
        Vercel Web Analytics receives the page address without anything after it, where you came
        from, your device type and your rough location. It sets no cookies and does not see what is
        on the page.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">On a few information pages: clicks and speed</h2>
      <p className="mt-3 text-muted">
        Only on the About, How it works, Changelog and guide pages. There, Microsoft Clarity
        receives your clicks, scrolling, the page&apos;s text and basic device details, and can set
        cookies to connect your visits. For visitors from the EEA, the UK and Switzerland, Clarity
        sets no cookies unless they allowed them earlier. Vercel Speed Insights receives how fast
        the page loaded. We use this to see which explanations help and which pages feel slow.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">What is never sent</h2>
      <p className="mt-3 text-muted">
        Clarity and Speed Insights never run on tool pages, Workflows or Home, and the site&apos;s
        security policy blocks Clarity there. No analytics tool receives your files, filenames,
        typed text or tool results.
      </p>
      <h2 className="mt-8 text-2xl font-semibold">Your choice</h2>
      <AnalyticsChoiceControl />
    </main>
  );
}
