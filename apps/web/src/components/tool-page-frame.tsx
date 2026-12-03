import { FavoriteToggle } from '@/components/favorite-toggle';
import { JsonLd } from '@/components/json-ld';
import { ToolGuideSection, ToolInstructions } from '@/components/tool-guide';
import { ToolIllustration } from '@/components/tool-illustration';
import type { ReactNode } from 'react';
import { toolGuide, toolSeoName, tools, type ToolDefinition } from '@kitolune/tool-registry';
import { categoryNames, hubs } from '@/lib/categories';
import { toolStructuredData } from '@/lib/seo-metadata';
import { isAvailable, toolGroup } from '@/lib/tool-groups';
import { defaultToolSteps } from '@/lib/tool-steps';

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
  const instructions = (
    <ToolInstructions tool={tool} steps={guide?.steps ?? defaultToolSteps(tool)} />
  );
  const screenshotStudio = tool.id === 'screenshot-studio';
  return (
    <main className={`site-container tool-work-page ${className}`}>
      <div className={screenshotStudio ? 'visually-hidden' : 'tool-context-row'}>
        {screenshotStudio ? (
          <p>{intro}</p>
        ) : (
          <div className="tool-workspace-title">
            <ToolIllustration id={tool.id} category={tool.category} sizes="48px" />
            <div>
              <div className="tool-title-line">
                <h1>{toolSeoName(tool)}</h1>
                <FavoriteToggle id={tool.id} title={toolSeoName(tool)} />
              </div>
              <p>{intro}</p>
            </div>
          </div>
        )}
      </div>
      {!screenshotStudio && siblings.length > 1 ? (
        // Related tools stay in view, so the next task is one click away rather than a search.
        <nav className="workflow-switch tool-related-row" aria-label={group}>
          {tool.category in hubs ? (
            <a className="tool-related-hub" href={`/${tool.category}/`}>
              {categoryNames[tool.category]}
            </a>
          ) : null}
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
      ) : null}
      {screenshotStudio ? null : instructions}
      {children}
      {screenshotStudio ? instructions : null}
      {guide ? (
        <ToolGuideSection tool={tool} guide={guide} />
      ) : (
        <section className="tool-guide" aria-label={`About ${toolSeoName(tool)}`}>
          <div>
            <h2>What happens to your data</h2>
            <p>
              {toolSeoName(tool)} runs inside this browser tab, and the page&apos;s code comes from
              this site. There is no application server to receive your data, and the site&apos;s
              security policy limits connections to this site.
            </p>
            <p>
              <a href="/how-it-works/">How local processing works</a>
            </p>
          </div>
          {tool.limitations.length ? (
            <div>
              <h2>Good to know</h2>
              <ul>
                {tool.limitations.slice(0, 5).map((limit) => (
                  <li key={limit}>{limit}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      )}
      <JsonLd data={toolStructuredData(tool)} />
    </main>
  );
}
