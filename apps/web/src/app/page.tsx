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
import { ArrowRight, FileText, ShieldCheck, UserX, WifiOff } from 'lucide-react';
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
  'pdf-to-images',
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
      <ToolIllustration
        id={tool.id}
        sizes={`(max-width: 1000px) 36px, ${tool.id === 'merge-pdf' ? 150 : 72}px`}
      />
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
      {/* The moon is the desktop LCP, and a CSS background is otherwise found late. */}
      <link
        rel="preload"
        as="image"
        href="/moon/moon.webp"
        media="(min-width: 761px)"
        fetchPriority="high"
      />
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
            <ul className="hero-proof">
              <li>
                <ShieldCheck size={14} aria-hidden="true" /> Runs on your device
              </li>
              <li>
                <UserX size={14} aria-hidden="true" /> No account
              </li>
              <li>
                <WifiOff size={14} aria-hidden="true" /> Works offline after setup
              </li>
            </ul>
          </section>
        }
        featured={
          <>
            <ToolSection
              id="popular-tools"
              title="Quick actions"
              note="Common PDF tasks"
              tools={popular}
              className="quick-actions-grid"
            />
            <section className="offline-proof" aria-labelledby="offline-proof-title">
              <div>
                <h2 id="offline-proof-title">
                  Turn off your <span className="nowrap">Wi-Fi.</span> It keeps working.
                </h2>
                <p>
                  The work happens on your device, so you can check the promise yourself instead of
                  taking our word for it.
                </p>
                <div className="offline-proof-links">
                  <a href="/offline/">
                    Set up offline <ArrowRight size={14} aria-hidden="true" />
                  </a>
                  <a href="/how-it-works/">How it works</a>
                </div>
              </div>
              <ol>
                <li>
                  <strong>Open Kitolune once</strong>
                  <span>Setup finishes in the background.</span>
                </li>
                <li>
                  <strong>Disconnect</strong>
                  <span>Turn off Wi-Fi or mobile data.</span>
                </li>
                <li>
                  <strong>Keep working</strong>
                  <span>Merge a PDF with no connection.</span>
                </li>
              </ol>
            </section>
          </>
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
      <JsonLd data={homeStructuredData()} />
    </main>
  );
}
