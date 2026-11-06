import { JsonLd } from '@/components/json-ld';
import { homeStructuredData, informationMetadata } from '@/lib/seo-metadata';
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

export const metadata: Metadata = informationMetadata(
  '/',
  'Kitolune – Private PDF and file tools that work offline',
  'Merge PDFs, compress images, format JSON and more on your own device. Free, no account, your files stay with you, and it works offline after setup.',
);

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
              Private by design. <span>Ready offline.</span>
            </h1>
            <p className="home-lede">
              PDF, image, text and file tools that run on your device, so your files stay with you.
              After a one-time <a href="/offline/">offline setup</a>, they work without internet.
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
          <p>
            Try it: finish <a href="/offline/">offline setup</a>, turn off your Wi-Fi, and merge a
            PDF.
          </p>
          <ul className="proof-points">
            <li>Runs on your device</li>
            <li>No document uploads</li>
            <li>No account</li>
            <li>Works offline after setup</li>
          </ul>
        </div>
        <a href="/how-it-works/">
          How it works <ArrowRight size={15} aria-hidden="true" />
        </a>
      </section>
      <JsonLd data={homeStructuredData()} />
    </main>
  );
}
