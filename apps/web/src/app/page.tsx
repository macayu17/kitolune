import type { Metadata } from 'next';
import {
  tools as registryTools,
  toolsWithRoutes,
  type ToolDefinition,
} from '@kitolune/tool-registry';
import { ToolCatalogue } from '@/components/tool-catalogue';
import { ToolIllustration } from '@/components/tool-illustration';
import { ArrowRight, FileText, ShieldCheck } from 'lucide-react';
import { toolPresentation, categoryIcons } from '@/lib/tool-presentation';

export const metadata: Metadata = {
  title: { absolute: 'Kitolune — All on your device' },
  description:
    'Merge, split, rearrange, and read PDFs on this device. Work locally, without an account or document uploads.',
  robots: { index: false, follow: false },
};

const popularIds = [
  'merge-pdf',
  'split-pdf',
  'compress-pdf',
  'images-to-pdf',
  'extract-pdf-pages',
  'rotate-pdf',
];

function ToolTile({ tool }: { tool: ToolDefinition }) {
  const presentation = toolPresentation[tool.id];
  const Icon = presentation?.icon ?? categoryIcons[tool.category] ?? FileText;
  return (
    <a
      className={`illustrated-tile ${tool.id === 'merge-pdf' ? 'illustrated-lead' : ''}`}
      href={tool.route}
    >
      <span className="tool-symbol" aria-hidden="true">
        <Icon size={18} strokeWidth={1.75} />
      </span>
      <ToolIllustration id={tool.id} />
      <span className="illustrated-copy">
        <span className="tool-link-title">{tool.title}</span>
        <span className="tool-link-description">
          {presentation?.description ?? tool.seo.description}
        </span>
      </span>
    </a>
  );
}

function ToolSection({
  id,
  title,
  note,
  tools,
  className,
}: {
  id: string;
  title: string;
  note: string;
  tools: ToolDefinition[];
  className: string;
}) {
  if (tools.length === 0) return null;
  return (
    <section className="home-tools" aria-labelledby={id}>
      <div className="section-heading">
        <h2 id={id}>{title}</h2>
        <span>{note}</span>
      </div>
      <ul className={className}>
        {tools.map((tool) => (
          <li key={tool.id}>
            <ToolTile tool={tool} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  const tools = toolsWithRoutes();
  const byId = new Map(tools.map((tool) => [tool.id, tool]));
  const popular = popularIds.flatMap((id) => {
    const tool = byId.get(id);
    return tool ? [tool] : [];
  });

  return (
    <main className="site-container home-page">
      <ToolCatalogue
        intro={
          <section className="home-hero" aria-labelledby="home-title">
            <h1 id="home-title">
              Everyday tools. <span>All on your device.</span>
            </h1>
            <p className="home-lede">
              PDFs, images, text and more. Find the tool you need, with your files kept local.
            </p>
          </section>
        }
        featured={
          <ToolSection
            id="popular-tools"
            title="Quick actions"
            note="Common PDF tasks"
            tools={popular}
            className="quick-actions-grid"
          />
        }
        tools={registryTools.map((tool) => ({
          id: tool.id,
          category: tool.category,
          title: tool.title,
          route: tool.route,
          status: tool.status,
          description: toolPresentation[tool.id]?.description ?? tool.seo.description,
        }))}
      />
      <section className="privacy-strip" aria-labelledby="privacy-title">
        <ShieldCheck size={24} strokeWidth={1.6} aria-hidden="true" />
        <div>
          <h2 id="privacy-title">Your files stay with you.</h2>
          <p>No document uploads. No account needed. Save your result when you are ready.</p>
        </div>
        <a href="/privacy/">
          How it works <ArrowRight size={15} aria-hidden="true" />
        </a>
      </section>
    </main>
  );
}
