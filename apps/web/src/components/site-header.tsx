import { toolsWithRoutes } from '@kitolune/tool-registry';
import { CommandPalette } from '@/components/command-palette';
import { ThemeToggle } from '@/components/theme-toggle';
import { WorkspaceLocation, WorkspaceNavigation } from '@/components/workspace-navigation';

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
      <WorkspaceNavigation tools={navigationTools} />
      <header className="site-header">
        <div className="site-container header-inner">
          <div className="header-brand">
            <div className="mobile-brand">
              <WorkspaceNavigation mobile tools={navigationTools} />
            </div>
            <a href="/" className="wordmark">
              Kitolune
            </a>
            <WorkspaceLocation tools={navigationTools} />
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
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
