import { JsonLd } from '@/components/json-ld';
import { ToolGuideSection } from '@/components/tool-guide';
import { ToolIllustration } from '@/components/tool-illustration';
import type { ReactNode } from 'react';
import { toolGuide, toolSeoName, tools, type ToolDefinition } from '@kitolune/tool-registry';
import { categoryNames, hubs } from '@/lib/categories';
import { toolStructuredData } from '@/lib/seo-metadata';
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
  const guide = toolGuide(tool.id);
  return (
    <main className={`site-container tool-work-page ${className}`}>
      <div className={tool.id === 'screenshot-studio' ? 'visually-hidden' : 'tool-context-row'}>
        {tool.id === 'screenshot-studio' ? (
          <p>{intro}</p>
        ) : (
          <div className="tool-workspace-title">
            <ToolIllustration id={tool.id} category={tool.category} />
            <div>
              <h1>{toolSeoName(tool)}</h1>
              <p>{intro}</p>
              <p className="tool-trust">
                <a href="/how-it-works/">Runs on your device</a>
                {tool.offlineAfterInstall ? (
                  <a href="/offline/">Works offline after setup</a>
                ) : null}
                {tool.category in hubs ? (
                  <a href={`/${tool.category}/`}>All {categoryNames[tool.category]}</a>
                ) : null}
              </p>
            </div>
          </div>
        )}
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
      {guide ? <ToolGuideSection tool={tool} guide={guide} /> : null}
      <JsonLd data={toolStructuredData(tool)} />
    </main>
  );
}
