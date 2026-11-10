import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/changelog/',
  'Changelog | Kitolune',
  'What changed in Kitolune: new tools, offline and privacy improvements, and design updates, listed by date.',
);

const entries = [
  {
    date: '2026-11-10',
    title: 'Feedback and analytics',
    changes: [
      'Send feedback, report a bug or suggest a tool from the Feedback button on every page.',
      'Tool pages that answer common questions now share them with search engines too.',
      'Analytics are now on by default, with a short notice and an off switch. Every page counts visits without cookies; only information pages record clicks. Files and tool text are never sent.',
    ],
  },
  {
    date: '2026-11-07',
    title: 'Public launch on kitolune.com',
    changes: [
      'Home redesigned around privacy and offline use.',
      'Drag steps onto the workflow canvas, and right-click to edit, duplicate or delete them.',
      'Tighter phone layouts across every tool.',
      'Every tool page now opens offline after setup, checked by an automated browser test.',
      'Tool pages now say how your data is handled and list each tool’s limits.',
      'Added the contact page and this changelog.',
      'Added optional usage recording with Microsoft Clarity on information pages, only if you allow it. It never runs on tool pages.',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Changelog</h1>
      <p className="mt-4 text-lg">What changed in Kitolune, newest first.</p>
      {entries.map((entry) => (
        <section key={entry.date}>
          <h2 className="mt-8 text-2xl font-semibold">{entry.title}</h2>
          <p className="mt-1 text-sm text-muted">
            <time dateTime={entry.date}>{entry.date}</time>
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
            {entry.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
