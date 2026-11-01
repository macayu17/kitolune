'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useMemo, useState } from 'react';

export function CommandPalette({
  tools,
}: {
  tools: Array<{ id: string; title: string; route: string; status: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pages = [
      ...tools,
      { id: 'offline', title: 'Offline', route: '/offline/', status: 'info' },
      { id: 'privacy', title: 'Privacy', route: '/privacy/', status: 'info' },
    ];
    if (!needle) return pages;
    return pages.filter((page) => `${page.title} ${page.route}`.toLowerCase().includes(needle));
  }, [query, tools]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="inline-flex min-h-11 items-center rounded-control border border-line bg-page px-3 text-sm text-muted">
        Search
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-24 w-[min(32rem,calc(100%-2rem))] -translate-x-1/2 rounded-control border border-line bg-surface p-4 shadow-none">
          <Dialog.Title className="text-base font-semibold">Find a tool</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            Search stays in this browser. Only tools in this build are listed.
          </Dialog.Description>
          <input
            className="mt-4 min-h-11 w-full rounded-control border border-line bg-page px-3"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Merge, privacy, offline"
            aria-label="Search tools"
          />
          <ul className="mt-3 space-y-2">
            {matches.map((page) => (
              <li key={page.id}>
                <a href={page.route} onClick={() => setOpen(false)}>
                  {page.title}
                </a>
              </li>
            ))}
            {matches.length === 0 ? (
              <li className="text-sm text-muted">No matching tool.</li>
            ) : null}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
