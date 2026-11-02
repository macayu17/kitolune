'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { House, Menu, PanelLeft, WifiOff, ShieldCheck, X } from 'lucide-react';
import { toolPresentation } from '@/lib/tool-presentation';

export function WorkspaceNavigation({
  mobile = false,
  tools,
}: {
  mobile?: boolean;
  tools: Array<{ id: string; route: string; title: string; status: string }>;
}) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const links = [
    { route: '/', title: 'Home', icon: House },
    ...tools.map((tool) => ({
      route: tool.route,
      title: tool.title,
      icon: toolPresentation[tool.id]?.icon ?? toolPresentation['pdf-studio']!.icon,
    })),
    { route: '/offline/', title: 'Offline setup', icon: WifiOff },
    { route: '/privacy/', title: 'Privacy', icon: ShieldCheck },
  ];
  const navigation = (
    <nav
      id={mobile ? 'mobile-workspace-navigation' : 'desktop-workspace-navigation'}
      aria-label="Primary"
      className="workspace-navigation"
    >
      {links.map(({ route, title, icon: Icon }, index) => (
        <div key={route}>
          {index === 1 ? (
            <p className="nav-section-label">PDF tools</p>
          ) : index === tools.length + 1 ? (
            <p className="nav-section-label">On this device</p>
          ) : null}
          <a
            href={route}
            aria-label={title}
            title={!mobile && !expanded ? title : undefined}
            aria-current={pathname === route || `${pathname}/` === route ? 'page' : undefined}
          >
            <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
            <span className="nav-link-label">{title}</span>
            {tools.find((tool) => tool.route === route)?.status === 'spike' ? (
              <span className="nav-preview" aria-hidden="true">
                Preview
              </span>
            ) : null}
          </a>
        </div>
      ))}
    </nav>
  );
  if (!mobile)
    return (
      <aside
        className="workspace-sidebar"
        aria-label="Workspace"
        data-expanded={expanded}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setExpanded(false);
        }}
      >
        <button
          type="button"
          className="sidebar-toggle"
          aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-expanded={expanded}
          aria-controls="desktop-workspace-navigation"
          onClick={() => setExpanded((open) => !open)}
        >
          <PanelLeft size={19} strokeWidth={1.6} aria-hidden="true" />
          <span>{expanded ? 'Collapse' : 'Expand'}</span>
        </button>
        {navigation}
      </aside>
    );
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

export function WorkspaceLocation({ tools }: { tools: Array<{ route: string; title: string }> }) {
  const pathname = usePathname();
  const page = tools.find((tool) => pathname === tool.route || `${pathname}/` === tool.route);
  const title =
    page?.title ??
    (pathname.startsWith('/offline')
      ? 'Offline setup'
      : pathname.startsWith('/privacy')
        ? 'Privacy'
        : 'Workspace');
  return <span className="workspace-location">{title}</span>;
}
