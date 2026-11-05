'use client';

import { BrandLogo } from '@/components/brand-logo';
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  Files,
  House,
  Menu,
  PanelLeft,
  ShieldCheck,
  WifiOff,
  Workflow,
  X,
  ArrowLeft,
} from 'lucide-react';
import { toolPresentation } from '@/lib/tool-presentation';
import { ToolIllustration } from './tool-illustration';

export function WorkspaceNavigation({
  mobile = false,
  tools,
}: {
  mobile?: boolean;
  tools: Array<{ id: string; route: string; title: string; status: string; category: string }>;
}) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const menuId = mobile ? 'mobile-pdf-tool-menu' : 'desktop-pdf-tool-menu';
  const current = (route: string) => pathname === route || `${pathname}/` === route;
  const categoryNames: Record<string, string> = {
    pdf: 'PDF tools',
    images: 'Image tools',
    text: 'Text tools',
    files: 'File tools',
    developer: 'Developer tools',
    data: 'Data tools',
    design: 'Design tools',
    utilities: 'Utilities',
    workflows: 'Workflows & AI',
  };
  const toolLinks = (
    <div id={menuId} className="nav-tool-list" hidden={!toolsOpen}>
      {toolsOpen &&
        [...new Set(tools.map((tool) => tool.category))].map((category) => (
          <div key={category}>
            <p className="nav-section-label">{categoryNames[category] ?? category}</p>
            {tools
              .filter((tool) => tool.category === category)
              .map((tool) => {
                const Icon =
                  toolPresentation[tool.id]?.icon ?? toolPresentation['pdf-studio']!.icon;
                return (
                  <a
                    key={tool.route}
                    href={tool.route}
                    aria-label={tool.title}
                    aria-current={current(tool.route) ? 'page' : undefined}
                  >
                    <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                    <span className="nav-link-label">{tool.title}</span>
                    {tool.status === 'spike' ? (
                      <span className="nav-preview" aria-hidden="true">
                        Preview
                      </span>
                    ) : null}
                  </a>
                );
              })}
          </div>
        ))}
    </div>
  );
  const navigation = (
    <nav
      id={mobile ? 'mobile-workspace-navigation' : 'desktop-workspace-navigation'}
      aria-label="Primary"
      className="workspace-navigation"
    >
      <a href="/" aria-label="Home" aria-current={current('/') ? 'page' : undefined}>
        <House size={18} strokeWidth={1.7} aria-hidden="true" />
        <span className="nav-link-label">Home</span>
      </a>
      <div className="nav-tools" data-open={toolsOpen}>
        <button
          type="button"
          className="nav-tools-button"
          aria-label="Tools"
          aria-expanded={toolsOpen}
          aria-controls={menuId}
          onClick={() => setToolsOpen((open) => !open)}
        >
          <Files size={18} strokeWidth={1.7} aria-hidden="true" />
          <span className="nav-link-label">Tools</span>
          <ChevronDown className="nav-tools-chevron" size={15} aria-hidden="true" />
        </button>
        {toolLinks}
      </div>
      <p className="nav-section-label">On this device</p>
      <a
        href="/workflows/"
        aria-label="Workflow builder"
        aria-current={current('/workflows/') ? 'page' : undefined}
      >
        <Workflow size={18} aria-hidden="true" />
        <span className="nav-link-label">Workflows</span>
      </a>
      <a
        href="/offline/"
        aria-label="Offline setup"
        aria-current={pathname.startsWith('/offline') ? 'page' : undefined}
      >
        <WifiOff size={18} strokeWidth={1.7} aria-hidden="true" />
        <span className="nav-link-label">Offline setup</span>
      </a>
      <a
        href="/privacy/"
        aria-label="Privacy"
        aria-current={pathname.startsWith('/privacy') ? 'page' : undefined}
      >
        <ShieldCheck size={18} strokeWidth={1.7} aria-hidden="true" />
        <span className="nav-link-label">Privacy</span>
      </a>
    </nav>
  );
  if (!mobile)
    return (
      <aside
        className="workspace-sidebar"
        aria-label="Workspace"
        data-expanded={expanded}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          if (toolsOpen) {
            setToolsOpen(false);
            return;
          }
          setExpanded(false);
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
          <Dialog.Title className="wordmark" aria-label="Kitolune">
            <BrandLogo />
          </Dialog.Title>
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

export function WorkspaceLocation({
  tools,
}: {
  tools: Array<{ id: string; category: string; route: string; title: string }>;
}) {
  const pathname = usePathname();
  const page = tools.find((tool) => pathname === tool.route || `${pathname}/` === tool.route);
  const title =
    page?.title ??
    (pathname.startsWith('/offline')
      ? 'Offline setup'
      : pathname.startsWith('/privacy')
        ? 'Privacy'
        : 'Workspace');
  if (page)
    return (
      <div className="workspace-location tool-location">
        <a href="/" aria-label="All tools" title="All tools">
          <ArrowLeft size={18} />
        </a>
        <ToolIllustration id={page.id} category={page.category} />
        <h1>{title}</h1>
      </div>
    );
  return <span className="workspace-location">{title}</span>;
}
