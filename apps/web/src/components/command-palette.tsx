'use client';

import { HoverRows } from './hover-rows';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useClientReady } from '@kitolune/ui';

export function CommandPalette({
  tools,
}: {
  tools: Array<{ id: string; title: string; route: string; status: string }>;
}) {
  const ready = useClientReady();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [shortcut, setShortcut] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  // The phone search pill opens this same dialog, so there is one search and one Ctrl K.
  useEffect(() => {
    const onOpen = (event: Event) => {
      opener.current = (event as CustomEvent<HTMLElement | undefined>).detail ?? null;
      setOpen(true);
    };
    window.addEventListener('kitolune:open-search', onOpen);
    return () => window.removeEventListener('kitolune:open-search', onOpen);
  }, []);

  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad|iPod/i.test(navigator.platform) ? '⌘ K' : 'Ctrl K');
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
      <div className="search-control">
        <Dialog.Trigger
          disabled={!ready}
          className="search-trigger"
          aria-label="Search tools"
          aria-keyshortcuts="Control+k Meta+k"
        >
          <Search size={17} aria-hidden="true" />
          <span>Search tools</span>
        </Dialog.Trigger>
        <kbd aria-hidden="true">{shortcut}</kbd>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog-content search-dialog"
          onCloseAutoFocus={(event) => {
            // The header trigger is hidden on phones, so return focus to the pill that opened it.
            if (!opener.current) return;
            event.preventDefault();
            opener.current.focus();
            opener.current = null;
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            input.current?.focus();
          }}
        >
          <Dialog.Title className="text-base font-semibold">Find a tool</Dialog.Title>
          <Dialog.Close className="dialog-close" aria-label="Close search">
            <X size={18} aria-hidden="true" />
          </Dialog.Close>
          <Dialog.Description className="mt-1 text-sm text-muted">
            Find a tool or a page. Your search stays on this device.
          </Dialog.Description>
          <input
            ref={input}
            className="mt-4 min-h-11 w-full rounded-control border border-line bg-page px-3"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Merge, privacy, offline"
            aria-label="Search tools"
          />
          <div
            className="search-results-scroll"
            role="region"
            aria-label="Matching tools"
            tabIndex={0}
          >
            <HoverRows>
              <ul className="mt-3 space-y-2">
                {matches.map((page) => (
                  <li data-hover-row key={page.id}>
                    <a className="search-result" href={page.route} onClick={() => setOpen(false)}>
                      {page.title}
                    </a>
                  </li>
                ))}
                {matches.length === 0 ? (
                  <li className="text-sm text-muted">No matching tool.</li>
                ) : null}
              </ul>
            </HoverRows>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
