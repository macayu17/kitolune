import { BrandLogo } from '@/components/brand-logo';
import { toolsWithRoutes } from '@kitolune/tool-registry';
import { CommandPalette } from '@/components/command-palette';
import { FeedbackButton } from '@/components/feedback-button';
import { SearchPill } from '@/components/search-pill';
import { ThemeToggle } from '@/components/theme-toggle';
import { WorkspaceNavigation } from '@/components/workspace-navigation';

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
          </div>
          <CommandPalette tools={navigationTools} />
          <div className="header-actions">
            <FeedbackButton />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="search-pill-row site-container">
        <SearchPill />
      </div>
    </>
  );
}
