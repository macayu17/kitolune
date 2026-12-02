import { FavoriteToggle } from '@/components/favorite-toggle';
import { JsonLd } from '@/components/json-ld';
import { ToolGuideSection } from '@/components/tool-guide';
import { ToolIllustration } from '@/components/tool-illustration';
import type { ReactNode } from 'react';
import { toolGuide, toolSeoName, tools, type ToolDefinition } from '@kitolune/tool-registry';
import { categoryNames, hubs } from '@/lib/categories';
import { toolStructuredData } from '@/lib/seo-metadata';
import { screenshotSize, toolScreenshots } from '@/lib/tool-screenshots';
import { isAvailable, toolGroup } from '@/lib/tool-groups';
import { toolCheckNote } from '@/lib/tool-checks';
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
  const screenshot = toolScreenshots[tool.id];
  return (
    <main className={`site-container tool-work-page ${className}`}>
      <div className={tool.id === 'screenshot-studio' ? 'visually-hidden' : 'tool-context-row'}>
        {tool.id === 'screenshot-studio' ? (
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
      </div>
      {tool.id !== 'screenshot-studio' && siblings.length > 1 ? (
        // Related tools stay in view, so the next task is one click away rather than a search.
        <nav className="workflow-switch tool-related-row" aria-label={group}>
          <span aria-hidden="true">{group}</span>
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
      {children}
      {screenshot ? (
        <figure className="tool-screenshot">
          <img src={screenshot.src} alt={screenshot.alt} {...screenshotSize} loading="lazy" />
          <figcaption>{screenshot.caption}</figcaption>
        </figure>
      ) : null}
      {guide ? (
        <ToolGuideSection tool={tool} guide={guide} />
      ) : (
        <section className="tool-guide" aria-label={`About ${toolSeoName(tool)}`}>
          <div>
            <h2>How to use {toolSeoName(tool)}</h2>
            <ol>
              {defaultToolSteps(tool).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {toolCheckNote(tool.id) ? <p className="tool-check">{toolCheckNote(tool.id)}</p> : null}
          </div>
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
