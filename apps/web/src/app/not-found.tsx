import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This address is not part of the current Kitolune build.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <p className="text-sm font-medium text-muted">404</p>
      <h1 className="mt-2 text-4xl font-semibold">Page not found</h1>
      <p className="mt-4 text-muted">
        This address is not a tool in the current build. Unfinished tools stay unpublished.
      </p>
      <p className="mt-6">
        <a href="/">Back to home</a>
      </p>
    </main>
  );
}
