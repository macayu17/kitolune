'use client';

import { Search } from 'lucide-react';
import { useClientReady } from '@kitolune/ui';

/** Phone-only search bar under the top row. It opens the header's search dialog. */
export function SearchPill() {
  const ready = useClientReady();
  return (
    <button
      type="button"
      className="search-pill"
      disabled={!ready}
      onClick={(event) =>
        window.dispatchEvent(
          new CustomEvent('kitolune:open-search', { detail: event.currentTarget }),
        )
      }
    >
      <Search size={17} aria-hidden="true" />
      <span>Search tools</span>
    </button>
  );
}
