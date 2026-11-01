import { toolsWithRoutes } from '@kitolune/tool-registry';
import { CommandPalette } from '@/components/command-palette';
import { ThemeToggle } from '@/components/theme-toggle';

export function SiteHeader() {
  const tools = toolsWithRoutes();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <a href="/" className="text-base font-semibold text-ink no-underline">
          Kitolune
        </a>
        <nav
          aria-label="Primary"
          className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 text-sm"
        >
          <a href="/">Home</a>
          {tools.map((tool) => (
            <a key={tool.id} href={tool.route}>
              {tool.title}
              {tool.status === 'spike' ? ' (experimental)' : ''}
            </a>
          ))}
          <a href="/offline/">Offline</a>
          <a href="/privacy/">Privacy</a>
        </nav>
        <ThemeToggle />
        <CommandPalette
          tools={tools.map((tool) => ({
            id: tool.id,
            title: tool.title,
            route: tool.route,
            status: tool.status,
          }))}
        />
      </div>
    </header>
  );
}
