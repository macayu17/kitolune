import type { ReactNode } from 'react';
import { tools, type ToolDefinition } from '@kitolune/tool-registry';
import { isAvailable, toolGroup } from '@/lib/tool-groups';
import { ToolIllustration } from './tool-illustration';

export function ToolPageFrame({
  tool,
  intro,
  children,
}: {
  tool: ToolDefinition;
  intro: string;
  children: ReactNode;
}) {
  const group = toolGroup(tool);
  const siblings = tools.filter(
    (item) => item.category === tool.category && toolGroup(item) === group && isAvailable(item),
  );
  return (
    <main className="site-container tool-work-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{tool.title}</span>
      </nav>
      <div className="tool-page-heading">
        <div>
          <h1>{tool.title}</h1>
          <p>{intro}</p>
        </div>
        <ToolIllustration id={tool.id} category={tool.category} />
        <a className="offline-label" href="/offline/">
          Offline after setup
        </a>
      </div>
      {tool.id !== 'screenshot-studio' ? (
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
      ) : null}
      {children}
    </main>
  );
}
