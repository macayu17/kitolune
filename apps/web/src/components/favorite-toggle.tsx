'use client';

import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';

// Shares the home page's favorites list, so a star here shows up under Favorites there.
const KEY = 'kitolune-favorites';

function read(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function FavoriteToggle({ id, title }: { id: string; title: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => setOn(read().includes(id)), [id]);
  return (
    <button
      type="button"
      className="tool-favorite"
      aria-pressed={on ?? false}
      disabled={on === null}
      aria-label={on ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
      data-tooltip={on ? 'Remove from favorites' : 'Add to favorites'}
      onClick={() => {
        const list = read().filter((item) => item !== id);
        if (!on) list.push(id);
        try {
          localStorage.setItem(KEY, JSON.stringify(list));
        } catch {
          /* Without storage the star still reflects this visit. */
        }
        setOn(!on);
      }}
    >
      <Star size={18} aria-hidden="true" fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
