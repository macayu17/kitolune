import { BrandLogo } from '@/components/brand-logo';
import { toolsWithRoutes } from '@kitolune/tool-registry';
import { CommandPalette } from '@/components/command-palette';
import { ThemeToggle } from '@/components/theme-toggle';
import { WorkspaceLocation, WorkspaceNavigation } from '@/components/workspace-navigation';
import { WifiOff, ShieldCheck } from 'lucide-react';

export function SiteHeader() {
  const tools = toolsWithRoutes();
  const navigationTools = tools.map(({ id, route, title, status, category }) => ({
    id,
    route,
    title,
    status,
    category,
  }));
  return (
    <>
      <WorkspaceNavigation tools={navigationTools} />
      <header className="site-header">
        <div className="site-container header-inner">
          <div className="header-brand">
            <div className="mobile-brand">
              <WorkspaceNavigation mobile tools={navigationTools} />
            </div>
            <a href="/" className="wordmark" aria-label="Kitolune home">
              <BrandLogo />
            </a>
            <WorkspaceLocation tools={navigationTools} />
          </div>
          <CommandPalette tools={navigationTools} />
          <div className="header-actions">
            <a className="header-utility" href="/offline/" title="Offline setup">
              <WifiOff size={15} />
              <span>Offline</span>
            </a>
            <a className="header-utility" href="/privacy/" title="Privacy">
              <ShieldCheck size={15} />
              <span>Privacy</span>
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
