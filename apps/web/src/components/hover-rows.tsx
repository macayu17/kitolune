'use client';

import type { ReactNode } from 'react';
import { useSlidingHighlight } from '@/lib/use-sliding-highlight';

export function HoverRows({ children, changes = '' }: { children: ReactNode; changes?: string }) {
  const highlight = useSlidingHighlight<HTMLDivElement>(
    '[data-hover-row]',
    '[data-row-selected="true"]',
    changes,
  );
  return (
    <div className="hover-rows" {...highlight}>
      <span className="sliding-highlight" aria-hidden="true" />
      {children}
    </div>
  );
}
