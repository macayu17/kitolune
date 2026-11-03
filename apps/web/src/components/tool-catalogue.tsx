'use client';

import { useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { useClientReady } from '@kitolune/ui';
import { toolPresentation } from '@/lib/tool-presentation';
import { groupNames, isAvailable, toolGroup } from '@/lib/tool-groups';

export type CatalogueTool = {
  id: string;
  category: string;
  title: string;
  route: string;
  status: string;
  description: string;
};

const categories = [
  ['pdf', 'PDF tools'],
  ['images', 'Image tools'],
  ['text', 'Text tools'],
  ['files', 'File tools'],
  ['developer', 'Developer tools'],
  ['data', 'Data tools'],
  ['design', 'Design tools'],
  ['utilities', 'Utilities'],
  ['business', 'Business tools'],
  ['security', 'Security tools'],
  ['media', 'Audio & video'],
  ['social', 'Social tools'],
] as const;

export function ToolCatalogue({ tools }: { tools: CatalogueTool[] }) {
  const ready = useClientReady();
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('all');
  const needle = query.trim().toLowerCase();
  const matches = tools.filter(
    (tool) =>
      (category === 'all' || tool.category === category) &&
      (availability === 'all' || isAvailable(tool) === (availability === 'available')) &&
      `${tool.title} ${tool.description}`.toLowerCase().includes(needle),
  );

  return (
    <section className="tool-catalogue" aria-labelledby="catalogue-heading">
      <div className="catalogue-heading">
        <div>
          <h2 id="catalogue-heading">Find your next tool</h2>
          <p>Choose a category. Available tools open here; the rest are coming soon.</p>
        </div>
      </div>
      <div className="catalogue-controls">
        <label className="catalogue-search">
          <Search size={18} aria-hidden="true" />
          <span className="visually-hidden">Search the catalogue</span>
          <input
            disabled={!ready}
            type="search"
            placeholder="Search tools…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="catalogue-availability">
          <span className="visually-hidden">Availability</span>
          <select
            disabled={!ready}
            value={availability}
            onChange={(event) => setAvailability(event.target.value)}
          >
            <option value="all">All tools</option>
            <option value="available">Available now</option>
            <option value="soon">Coming soon</option>
          </select>
        </label>
      </div>
      <div className="category-filters" role="group" aria-label="Tool categories">
        <button
          type="button"
          disabled={!ready}
          aria-pressed={category === 'all'}
          onClick={() => setCategory('all')}
        >
          All categories
        </button>
        {categories
          .filter(([id]) => tools.some((tool) => tool.category === id))
          .map(([id, title]) => (
            <button
              key={id}
              type="button"
              disabled={!ready}
              aria-pressed={category === id}
              onClick={() => setCategory(id)}
            >
              {title}
            </button>
          ))}
      </div>
      <p className="catalogue-result-count" role="status">
        {matches.length} {matches.length === 1 ? 'tool' : 'tools'} shown
      </p>
      {categories.map(([id, title]) => {
        const section = matches.filter((tool) => tool.category === id);
        if (!section.length) return null;
        return (
          <section className="home-tools" key={id} aria-labelledby={`${id}-tools`}>
            <div className="section-heading">
              <h3 id={`${id}-tools`}>{title}</h3>
            </div>
            {groupNames(id).map((group) => {
              const grouped = section.filter((tool) => toolGroup(tool) === group);
              if (!grouped.length) return null;
              return (
                <div key={group}>
                  <h4 className="workflow-heading">{group}</h4>
                  <ul className="catalog-grid">
                    {grouped.map((tool) => {
                      const available = isAvailable(tool);
                      const Icon = toolPresentation[tool.id]?.icon ?? FileText;
                      const content = (
                        <>
                          <span className="tool-symbol" aria-hidden="true">
                            <Icon size={18} strokeWidth={1.75} />
                          </span>
                          <span className="tool-tile-copy">
                            <span className="tool-link-title">{tool.title}</span>
                            <span className="tool-link-description">{tool.description}</span>
                            {!available ? (
                              <span className="tool-status-badge">Coming soon</span>
                            ) : tool.status === 'spike' ? (
                              <span className="tool-status-badge">Experimental</span>
                            ) : null}
                          </span>
                        </>
                      );
                      return (
                        <li key={tool.id}>
                          {available ? (
                            <a
                              className="tool-tile compact-tile"
                              href={tool.route}
                              aria-label={tool.title}
                            >
                              {content}
                            </a>
                          ) : (
                            <article className="tool-tile compact-tile tool-coming-soon">
                              {content}
                            </article>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
      {!matches.length ? (
        <p className="catalogue-empty">No tools match. Try another search or category.</p>
      ) : null}
    </section>
  );
}
