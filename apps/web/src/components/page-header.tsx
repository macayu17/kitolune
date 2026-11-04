'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function PageHeader({ children }: { children: ReactNode }) {
  return usePathname() === '/' ? null : children;
}
