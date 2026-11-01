import type { Metadata } from 'next';
import { toolsWithRoutes } from '@kitolune/tool-registry';
import { HomeDrop } from '@/components/home-drop';

export const metadata: Metadata = {
  title: 'Local PDF tools',
  description:
    'Merge a PDF on this device. Kitolune does not upload files, and this build does not publish unfinished tools.',
  robots: { index: false, follow: false },
};

export default function HomePage() {
  const tools = toolsWithRoutes();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="text-sm font-medium text-muted">Kitolune</p>
      <h1 className="mt-2 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
        PDF tools that stay on this device
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Your private digital toolkit. This build can merge PDFs locally. Files, page text, and
        filenames are not uploaded.
      </p>
      <div className="mt-8">
        <HomeDrop />
      </div>
      <section className="mt-10" aria-labelledby="ready-tools">
        <h2 id="ready-tools" className="text-xl font-semibold">
          Ready in this build
        </h2>
        <p className="mt-1 text-sm text-muted">
          {tools.length} visible tools. None are indexed for search yet. The backlog is not
          published as empty pages.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {tools.map((tool) => (
            <li key={tool.id} className="rounded-control border border-line bg-surface p-4">
              <h3 className="text-lg font-medium">
                <a href={tool.route}>{tool.title}</a>
              </h3>
              <p className="mt-1 text-sm text-muted">{tool.seo.description}</p>
              <p className="mt-3 text-xs font-medium uppercase tracking-wide text-muted">
                {tool.status === 'spike' ? 'Experimental' : 'Working'} ·{' '}
                {tool.offlineAfterInstall ? 'Offline after install' : 'Online assets may be required'}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
