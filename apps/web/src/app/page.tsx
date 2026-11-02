import type { Metadata } from 'next';
import { toolsWithRoutes } from '@kitolune/tool-registry';
import { HomeDrop } from '@/components/home-drop';
import { ArrowRight, ArrowUpRight, Search, ShieldCheck } from 'lucide-react';
import { toolPresentation } from '@/lib/tool-presentation';

export const metadata: Metadata = {
  title: 'Local PDF tools',
  description:
    'Merge, split, rearrange, and read PDFs on this device. Work locally, without an account or document uploads.',
  robots: { index: false, follow: false },
};

export default function HomePage() {
  const tools = toolsWithRoutes();
  return (
    <main className="site-container home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div>
          <p className="eyebrow">The browser toolkit</p>
          <h1 id="home-title">
            Your PDFs. <span>Your workspace.</span>
          </h1>
          <div className="home-intro">
            <p className="home-description">
              Merge, split, turn, and rearrange pages. Read a document. Get things done without
              handing your files over.
            </p>
            <p className="hero-local">
              <ShieldCheck size={17} aria-hidden="true" /> On your device. On your terms.
            </p>
          </div>
        </div>
        <HomeDrop />
      </section>
      <section className="home-tools" aria-labelledby="ready-tools">
        <div className="section-heading">
          <h2 id="ready-tools">What are we working on?</h2>
          <span>Pick a tool and get started.</span>
        </div>
        <ul className="tool-list">
          {tools.map((tool) => {
            const presentation = toolPresentation[tool.id] ?? toolPresentation['pdf-studio']!;
            const Icon = presentation.icon;
            return (
              <li key={tool.id}>
                <a
                  className={`tool-tile ${tool.id === 'merge-pdf' ? 'merge-tile' : 'viewer-tile'}`}
                  href={tool.route}
                >
                  <span className="tool-tile-top">
                    <span className="tool-symbol" aria-hidden="true">
                      <Icon size={22} strokeWidth={1.7} />
                    </span>
                    {tool.status === 'spike' ? (
                      <span className="status-badge">Experimental</span>
                    ) : null}
                    <ArrowUpRight size={21} aria-hidden="true" />
                  </span>
                  {tool.id === 'merge-pdf' ? (
                    <span className="paper-art" aria-hidden="true">
                      <span className="paper-sheet sheet-back" />
                      <span className="paper-sheet sheet-front" />
                      <span className="paper-sheet sheet-result" />
                      <span className="paper-plus">+</span>
                    </span>
                  ) : (
                    <span className="viewer-art" aria-hidden="true">
                      <span className="viewer-page">
                        <span />
                      </span>
                      <span className="viewer-lens">
                        {tool.id === 'pdf-studio' ? (
                          <Search size={29} strokeWidth={1.4} />
                        ) : (
                          <Icon size={29} strokeWidth={1.4} />
                        )}
                      </span>
                    </span>
                  )}
                  <span className="tool-tile-copy">
                    <span className="tool-link-title">{tool.title}</span>
                    <span className="tool-link-description">{presentation.description}</span>
                    <span className="tool-tile-action">
                      {presentation.action}
                      <ArrowRight size={17} aria-hidden="true" />
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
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
