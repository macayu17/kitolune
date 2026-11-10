'use client';

import { OfflineStatus } from '@/components/offline-status';
import { BrandLogo } from '@/components/brand-logo';
import { HoverRows } from './hover-rows';

import { useEffect, useState, type ReactNode } from 'react';
import { useSlidingHighlight } from '@/lib/use-sliding-highlight';
import {
  FileText,
  Search,
  Star,
  House,
  Clock,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  Image,
  CodeXml,
  Table2,
  Palette,
  Calculator,
  BriefcaseBusiness,
  ShieldCheck,
  ArrowRight,
  Workflow,
} from 'lucide-react';
import { useClientReady } from '@kitolune/ui';
import { toolPresentation, categoryIcons } from '@/lib/tool-presentation';
import { byCategoryOrder } from '@/lib/categories';
import { groupNames, isAvailable, toolGroup } from '@/lib/tool-groups';
import { HomeDrop } from './home-drop';
import { CommandPalette } from './command-palette';
import { FeedbackButton } from './feedback-button';
import { SearchPill } from './search-pill';
import { ThemeToggle } from './theme-toggle';
import { ToolIllustration } from './tool-illustration';

export type CatalogueTool = {
  id: string;
  category: string;
  title: string;
  route: string;
  status: string;
  description: string;
};

const homeCollections = [
  {
    category: 'images',
    title: 'Make images work for you',
    note: 'Resize, convert, and prepare pictures.',
    ids: ['image-compress', 'image-resize', 'image-convert', 'png-to-jpg'],
  },
  {
    category: 'pdf',
    title: 'Make documents easier',
    note: 'Bring pages together or take just what you need.',
    ids: ['merge-pdf', 'compress-pdf', 'split-pdf', 'rotate-pdf'],
  },
  {
    category: 'data',
    title: 'Put your data in order',
    note: 'Convert and check structured tables locally.',
    ids: ['csv-to-json', 'json-to-csv', 'csv-formatter', 'csv-validator'],
  },
  {
    category: 'text',
    title: 'A little help with words',
    note: 'Count, clean, and reshape your text.',
    ids: ['word-counter', 'text-cleaner', 'case-converter', 'find-replace'],
  },
  {
    category: 'developer',
    title: 'Data & code, tidied up',
    note: 'Useful checks for everyday development.',
    ids: ['json-formatter', 'json-validator', 'base64-encode', 'url-parser'],
  },
  {
    category: 'files',
    title: 'A closer look at your files',
    note: 'Inspect, compare, and organize local files.',
    ids: ['file-size-analyzer', 'file-type-detector', 'file-checksum', 'zip-creator'],
  },
  {
    category: 'utilities',
    title: 'Everyday calculations',
    note: 'Quick answers without a spreadsheet.',
    ids: ['percentage-calculator', 'age-calculator', 'length-converter', 'temperature-converter'],
  },
];

const categories = [
  ...([
    ['workflows', 'Workflows & AI', Workflow],
    ['pdf', 'PDF tools', categoryIcons.pdf!],
    ['images', 'Image tools', Image],
    ['text', 'Text tools', categoryIcons.text!],
    ['files', 'File tools', categoryIcons.files!],
    ['developer', 'Developer tools', CodeXml],
    ['data', 'Data tools', Table2],
    ['design', 'Design tools', Palette],
    ['utilities', 'Utilities', Calculator],
    ['business', 'Business tools', BriefcaseBusiness],
    ['security', 'Security tools', ShieldCheck],
    ['media', 'Audio & video', categoryIcons.media!],
    ['social', 'Social tools', categoryIcons.social!],
  ] as const),
].sort(([a], [b]) => byCategoryOrder(a, b));

export function ToolCatalogue({
  tools,
  featured,
  intro,
}: {
  tools: CatalogueTool[];
  featured?: ReactNode;
  intro?: ReactNode;
}) {
  const ready = useClientReady();
  const [category, setCategory] = useState('home');
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('available');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [scrollCategory, setScrollCategory] = useState('');
  const highlight = useSlidingHighlight<HTMLDivElement>(
    '.dashboard-views > button, .dashboard-views > a, .category-filters > button',
    category === 'all' && scrollCategory ? '[data-scroll-current="true"]' : '[aria-pressed="true"]',
    `${category}:${collapsed}:${scrollCategory}`,
  );
  useEffect(() => {
    if (category !== 'all') {
      setScrollCategory('');
      return;
    }
    const sections = [...document.querySelectorAll<HTMLElement>('[data-catalogue-category]')];
    const update = () => {
      const marker = innerHeight * 0.25;
      const current = sections
        .filter((section) => section.getBoundingClientRect().top <= marker)
        .at(-1);
      setScrollCategory(current?.dataset.catalogueCategory ?? '');
    };
    const observer = new IntersectionObserver(update, { rootMargin: '-25% 0px -74% 0px' });
    sections.forEach((section) => observer.observe(section));
    update();
    return () => observer.disconnect();
  }, [category, query, availability]);
  useEffect(() => {
    if (category !== 'all' || !scrollCategory) return;
    const root = highlight.ref.current;
    const row = root?.querySelector<HTMLElement>('[data-scroll-current="true"]');
    if (!root || !row || root.scrollHeight <= root.clientHeight) return;
    const bounds = root.getBoundingClientRect();
    const item = row.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom)
      root.scrollTo({
        top: root.scrollTop + item.top - bounds.top - root.clientHeight / 2 + item.height / 2,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
  }, [category, scrollCategory, highlight.ref]);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem('kitolune-sidebar-collapsed') === 'true');
      const stored: unknown = JSON.parse(localStorage.getItem('kitolune-favorites') ?? '[]');
      if (Array.isArray(stored))
        setFavorites(
          stored.filter(
            (id): id is string =>
              typeof id === 'string' && tools.some((tool) => tool.id === id && isAvailable(tool)),
          ),
        );
    } catch {
      setFavoriteError('Favorites cannot be saved in this browser.');
    }
  }, [tools]);
  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem('kitolune-favorites', JSON.stringify(next));
    } catch {
      setFavoriteError(
        'This favorite is available for this visit only. Browser storage is unavailable.',
      );
    }
  }
  function selectCategory(next: string) {
    setCategory(next);
    setQuery('');
    setAvailability(
      ['home', 'favorites', 'recent', 'all'].includes(next) ||
        tools.some((tool) => tool.category === next && isAvailable(tool))
        ? 'available'
        : 'soon',
    );
    window.scrollTo({ top: 0 });
  }
  const needle = query.trim().toLowerCase();
  const matches = tools.filter(
    (tool) =>
      (category === 'all' ||
        (category === 'favorites' ? favorites.includes(tool.id) : tool.category === category)) &&
      (availability === 'all' || isAvailable(tool) === (availability === 'available')) &&
      `${tool.title} ${tool.description}`.toLowerCase().includes(needle),
  );

  function renderTool(tool: CatalogueTool) {
    const available = isAvailable(tool);
    const Icon = toolPresentation[tool.id]?.icon ?? categoryIcons[tool.category] ?? FileText;
    const content = (
      <>
        <ToolIllustration id={tool.id} category={tool.category} />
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
      <li key={tool.id} className="catalogue-item">
        {available ? (
          <a className="tool-tile compact-tile" href={tool.route}>
            {content}
          </a>
        ) : (
          <article className="tool-tile compact-tile tool-coming-soon">{content}</article>
        )}
        {available ? (
          <button
            className="favorite-toggle"
            disabled={!ready}
            type="button"
            aria-pressed={favorites.includes(tool.id)}
            aria-label={`${favorites.includes(tool.id) ? 'Unpin' : 'Pin'} ${tool.title}`}
            onClick={() => toggleFavorite(tool.id)}
          >
            <Star
              size={16}
              fill={favorites.includes(tool.id) ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        ) : null}
      </li>
    );
  }

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar" aria-label="Browse toolkit" data-collapsed={collapsed}>
        <div className="dashboard-sidebar-heading">
          <a href="/" className="wordmark dashboard-wordmark" aria-label="Kitolune home">
            <span className="wordmark-full">
              <BrandLogo />
            </span>
            <span className="wordmark-short" aria-hidden="true">
              <BrandLogo compact />
            </span>
          </a>
          <button
            type="button"
            className="dashboard-collapse"
            disabled={!ready}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            data-tooltip={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => {
              setCollapsed(!collapsed);
              try {
                localStorage.setItem('kitolune-sidebar-collapsed', String(!collapsed));
              } catch {
                /* The sidebar still works without persistence. */
              }
            }}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        <SearchPill />
        <div className="dashboard-navigation-scroll" {...highlight}>
          <span className="sliding-highlight" aria-hidden="true" />
          <p className="nav-section-label">Your workspace</p>
          <div className="dashboard-views" role="group" aria-label="Workspace views">
            {(
              [
                ['home', 'Home', House],
                ['favorites', 'Favorites', Star],
                ['workflows', 'Workflows', Workflow],
                ['recent', 'Recent & saved', Clock],
              ] as const
            ).map(([id, title, Icon]) =>
              id === 'workflows' ? (
                <a
                  key={id}
                  className="dashboard-workflow-link"
                  href="/workflows/"
                  aria-label="Workflows"
                  data-tooltip="Workflow builder"
                >
                  <Icon size={17} aria-hidden="true" />
                  <span className="nav-button-label">{title}</span>
                </a>
              ) : (
                <button
                  type="button"
                  key={id}
                  disabled={!ready}
                  aria-label={title}
                  data-tooltip={title}
                  aria-pressed={category === id}
                  onClick={() => {
                    selectCategory(id);
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span className="nav-button-label">{title}</span>
                  {id === 'favorites' && favorites.length ? (
                    <span className="nav-count" aria-hidden="true">
                      {favorites.length}
                    </span>
                  ) : null}
                </button>
              ),
            )}
          </div>
          <p className="nav-section-label">Browse tools</p>
          <div className="category-filters" role="group" aria-label="Tool categories">
            <button
              type="button"
              disabled={!ready}
              aria-label="All categories"
              data-tooltip="All categories"
              aria-pressed={category === 'all'}
              onClick={() => {
                selectCategory('all');
              }}
            >
              <LayoutGrid size={17} aria-hidden="true" />
              <span className="nav-button-label">All categories</span>
            </button>
            {categories
              .filter(([id]) => tools.some((tool) => tool.category === id))
              .map(([id, title, Icon]) => {
                const count =
                  tools.filter((tool) => tool.category === id && isAvailable(tool)).length ||
                  'Soon';
                return (
                  <button
                    type="button"
                    key={id}
                    data-category={id}
                    disabled={!ready}
                    aria-label={title}
                    data-tooltip={title}
                    data-scroll-current={
                      category === 'all' && scrollCategory === id ? 'true' : undefined
                    }
                    aria-current={
                      category === 'all' && scrollCategory === id ? 'location' : undefined
                    }
                    aria-pressed={category === id}
                    onClick={() => {
                      selectCategory(id);
                    }}
                  >
                    <Icon className="category-icon" size={17} aria-hidden="true" />
                    <span className="nav-button-label">{title}</span>
                    <span className="nav-count" data-count={count} aria-hidden="true" />
                  </button>
                );
              })}
          </div>
        </div>
        <div className="dashboard-info">
          <OfflineStatus />
        </div>
      </aside>
      <div className="dashboard-main">
        <div className="dashboard-utilities" aria-label="Workspace settings">
          <CommandPalette tools={tools.filter(isAvailable)} />
          <FeedbackButton />
          <ThemeToggle />
        </div>
        {category === 'home' ? (
          <HomeDrop
            tools={tools}
            intro={intro}
            featured={featured}
            besideRecent={
              <section
                className="home-collection pinned-collection"
                aria-labelledby="pinned-heading"
              >
                <div className="collection-heading">
                  <div>
                    <span className="collection-eyebrow">Your workspace</span>
                    <h2 id="pinned-heading">Pinned for next time</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectCategory('favorites');
                    }}
                  >
                    All favorites <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
                {favorites.length ? (
                  <ul className="home-collection-grid">
                    {tools
                      .filter((tool) => favorites.includes(tool.id) && isAvailable(tool))
                      .slice(0, 4)
                      .map(renderTool)}
                  </ul>
                ) : (
                  <p className="pinned-empty">
                    <Star size={18} aria-hidden="true" />
                    Tap the star on any tool to keep it within reach.
                  </p>
                )}
              </section>
            }
            afterRecent={
              <>
                <section className="curated-tools" aria-labelledby="curated-heading">
                  <div>
                    <span className="collection-eyebrow">Hand-picked</span>
                    <h2 id="curated-heading">Good places to start</h2>
                    <p>A few useful tools, chosen by us. No usage tracking.</p>
                  </div>
                  <HoverRows>
                    {' '}
                    <ol>
                      {[
                        'merge-pdf',
                        'image-compress',
                        'split-pdf',
                        'json-formatter',
                        'word-counter',
                        'csv-to-json',
                        'image-resize',
                        'percentage-calculator',
                      ].flatMap((id, index) => {
                        const tool = tools.find((tool) => tool.id === id && isAvailable(tool));
                        return tool
                          ? [
                              <li data-hover-row key={id}>
                                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                                <a href={tool.route}>
                                  <ToolIllustration
                                    id={tool.id}
                                    category={tool.category}
                                    sizes="48px"
                                  />
                                  <span>
                                    <strong>{tool.title}</strong>
                                    <span>
                                      {categories.find(([id]) => id === tool.category)?.[1]}
                                    </span>
                                  </span>
                                  <ArrowRight size={16} aria-hidden="true" />
                                </a>
                              </li>,
                            ]
                          : [];
                      })}
                    </ol>
                  </HoverRows>
                </section>
                <div className="home-collections" aria-label="More tools">
                  {homeCollections.map((collection) => {
                    const entries = collection.ids.flatMap((id) => {
                      const tool = tools.find((tool) => tool.id === id && isAvailable(tool));
                      return tool ? [tool] : [];
                    });
                    if (!entries.length) return null;
                    return (
                      <section
                        className="home-collection"
                        key={collection.category}
                        aria-labelledby={`home-${collection.category}-heading`}
                      >
                        <div className="collection-heading">
                          <div>
                            <span className="collection-eyebrow">
                              {collection.category === 'developer'
                                ? 'Developer tools'
                                : `${collection.category} tools`}
                            </span>
                            <h2 id={`home-${collection.category}-heading`}>{collection.title}</h2>
                            <p>{collection.note}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              selectCategory(collection.category);
                            }}
                          >
                            Browse all <ArrowRight size={16} aria-hidden="true" />
                          </button>
                        </div>
                        <ul className="home-collection-grid">{entries.map(renderTool)}</ul>
                      </section>
                    );
                  })}
                </div>
              </>
            }
          />
        ) : null}
        {category === 'recent' ? <HomeDrop tools={tools} sessionsOnly /> : null}
        <section
          className="tool-catalogue"
          aria-labelledby="catalogue-heading"
          hidden={category === 'recent' || category === 'home'}
        >
          <div className="catalogue-heading">
            <div>
              <h2 id="catalogue-heading">
                {category === 'favorites' ? 'Your favorite tools' : 'Find your next tool'}
              </h2>
              <p>
                {category === 'favorites'
                  ? 'Pin a tool with its star to keep it here.'
                  : 'Pick a category from the sidebar, or search across the toolkit.'}
              </p>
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
                onChange={(event) => {
                  setQuery(event.target.value);
                  if (category === 'home') setCategory('all');
                }}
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
          <p className="catalogue-result-count" role="status">
            {category === 'home' ? 'Choose a category · ' : ''}
            {matches.length} {matches.length === 1 ? 'tool' : 'tools'} shown
          </p>
          {category !== 'home' &&
            categories.map(([id, title]) => {
              const section = matches.filter((tool) => tool.category === id);
              if (!section.length) return null;
              return (
                <section
                  className="home-tools"
                  key={id}
                  data-catalogue-category={id}
                  aria-labelledby={`${id}-tools`}
                >
                  <div className="section-heading">
                    <h3 id={`${id}-tools`}>{title}</h3>
                  </div>
                  {groupNames(id).map((group) => {
                    const grouped = section.filter((tool) => toolGroup(tool) === group);
                    if (!grouped.length) return null;
                    return (
                      <div key={group}>
                        <h4 className="workflow-heading">{group}</h4>
                        <ul className="catalog-grid">{grouped.map(renderTool)}</ul>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          {!matches.length && category !== 'home' ? (
            <p className="catalogue-empty">No tools match. Try another search or category.</p>
          ) : null}
          {category === 'home' ? (
            <p className="catalogue-empty">
              Choose a category to browse available tools. Planned tools are under the Coming soon
              filter.
            </p>
          ) : null}
          {favoriteError ? <p role="status">{favoriteError}</p> : null}
        </section>
      </div>
    </div>
  );
}
