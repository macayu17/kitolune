import type { ReactNode } from 'react';
import { tools, type ToolDefinition } from '@kitolune/tool-registry';
import { isAvailable, toolGroup } from '@/lib/tool-groups';

export function ToolPageFrame({
  tool,
  intro,
  children,
  className = '',
}: {
  tool: ToolDefinition;
  intro: string;
  children: ReactNode;
  className?: string;
}) {
  const group = toolGroup(tool);
  const siblings = tools.filter(
    (item) => item.category === tool.category && toolGroup(item) === group && isAvailable(item),
  );
  return (
    <main className={`site-container tool-work-page ${className}`}>
      <div className={tool.id === 'screenshot-studio' ? 'visually-hidden' : 'tool-context-row'}>
        <p>{intro}</p>
        {tool.id !== 'screenshot-studio' ? (
          <details className="tool-related-menu">
            <summary>Related tools</summary>
            <nav className="workflow-switch" aria-label={group}>
              {siblings.map((item) => (
                <a
                  key={item.id}
                  href={item.route}
                  aria-current={item.id === tool.id ? 'page' : undefined}
                >
                  {item.title}
                </a>
              ))}
            </nav>
          </details>
        ) : null}
      </div>
      {children}
    </main>
  );
}
