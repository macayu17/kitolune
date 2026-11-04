'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function PageHeader({ children }: { children: ReactNode }) {
  const path = usePathname();
  return path === '/' || path.replace(/\/$/, '') === '/workflows' ? null : children;
}
