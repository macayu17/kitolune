import { toolsWithRoutes } from '@kitolune/tool-registry';
import { CommandPalette } from '@/components/command-palette';
import { ThemeToggle } from '@/components/theme-toggle';
import { WorkspaceNavigation } from '@/components/workspace-navigation';
import { LockKeyhole } from 'lucide-react';

export function SiteHeader() {
  const tools = toolsWithRoutes();
  const navigationTools = tools.map(({ id, route, title, status }) => ({
    id,
    route,
    title,
    status,
  }));
  return (
    <>
      <aside className="workspace-sidebar">
        <a href="/" className="wordmark">
          Kitolune<span className="wordmark-caption">Your private digital toolkit.</span>
        </a>
        <WorkspaceNavigation tools={navigationTools} />
        <div className="sidebar-note">
          <LockKeyhole size={18} strokeWidth={1.6} aria-hidden="true" />
          <p>
            Yours stays yours.<span>Documents are processed on this device.</span>
          </p>
        </div>
      </aside>
      <header className="site-header">
        <div className="site-container header-inner">
          <div className="mobile-brand">
            <WorkspaceNavigation mobile tools={navigationTools} />
            <a href="/" className="wordmark">
              Kitolune
            </a>
          </div>
          <CommandPalette
            tools={tools.map((tool) => ({
              id: tool.id,
              title: tool.title,
              route: tool.route,
              status: tool.status,
            }))}
          />
          <div className="header-actions">
            <span className="header-local">
              <LockKeyhole size={14} aria-hidden="true" /> On-device
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
