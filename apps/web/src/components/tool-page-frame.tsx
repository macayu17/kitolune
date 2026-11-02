import type { ReactNode } from 'react';
import type { ToolDefinition } from '@kitolune/tool-registry';

export function ToolPageFrame({
  tool,
  intro,
  children,
}: {
  tool: ToolDefinition;
  intro: string;
  children: ReactNode;
}) {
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
        <a className="offline-label" href="/offline/">
          Offline after setup
        </a>
      </div>
      {children}
    </main>
  );
}
