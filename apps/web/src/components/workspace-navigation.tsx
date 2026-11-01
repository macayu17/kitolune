'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { usePathname } from 'next/navigation';
import { BookOpen, Files, House, Menu, WifiOff, ShieldCheck, X } from 'lucide-react';

export function WorkspaceNavigation({
  mobile = false,
  tools,
}: {
  mobile?: boolean;
  tools: Array<{ id: string; route: string; title: string; status: string }>;
}) {
  const pathname = usePathname();
  const links = [
    { route: '/', title: 'Home', icon: House },
    ...tools.map((tool) => ({
      route: tool.route,
      title: tool.title,
      icon: tool.id === 'merge-pdf' ? Files : BookOpen,
    })),
    { route: '/offline/', title: 'Offline setup', icon: WifiOff },
    { route: '/privacy/', title: 'Privacy', icon: ShieldCheck },
  ];
  const navigation = (
    <nav aria-label="Primary" className="workspace-navigation">
      {links.map(({ route, title, icon: Icon }, index) => (
        <div key={route}>
          {index === 1 ? (
            <p className="nav-section-label">PDF tools</p>
          ) : index === 3 ? (
            <p className="nav-section-label">On this device</p>
          ) : null}
          <a
            href={route}
            aria-current={pathname === route || `${pathname}/` === route ? 'page' : undefined}
          >
            <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            <span>{title}</span>
            {route === '/pdf/studio/' ? <span className="nav-preview">Preview</span> : null}
          </a>
        </div>
      ))}
    </nav>
  );
  if (!mobile) return navigation;
  return (
    <Dialog.Root>
      <Dialog.Trigger className="mobile-menu-button" aria-label="Open navigation">
        <Menu size={21} aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="navigation-dialog">
          <Dialog.Title className="wordmark">Kitolune</Dialog.Title>
          <Dialog.Description className="visually-hidden">
            Navigate your local document workspace.
          </Dialog.Description>
          <Dialog.Close className="dialog-close" aria-label="Close navigation">
            <X size={20} aria-hidden="true" />
          </Dialog.Close>
          {navigation}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
