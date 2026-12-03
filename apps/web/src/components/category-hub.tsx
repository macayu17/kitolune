import { toolSeoName, toolsWithRoutes } from '@kitolune/tool-registry';
import { categoryNames, hubs, type HubCategory } from '@/lib/categories';
import { informationMetadata } from '@/lib/seo-metadata';

export function ToolLinks({ category, compact = false }: { category: string; compact?: boolean }) {
  return (
    <ul>
      {toolsWithRoutes()
        .filter((tool) => tool.category === category)
        .map((tool) => (
          <li key={tool.id}>
            <a href={tool.route}>
              <strong>{toolSeoName(tool)}</strong>
              {tool.status === 'spike' ? <span> · Experimental</span> : null}
              {compact ? null : <p>{tool.seo.description}</p>}
            </a>
          </li>
        ))}
    </ul>
  );
}

export function hubMetadata(category: HubCategory) {
  return informationMetadata(`/${category}/`, hubs[category].title, hubs[category].intro);
}

export function CategoryHub({ category }: { category: HubCategory }) {
  return (
    <main className="site-container tools-directory">
      <h1>{categoryNames[category]}</h1>
      <p>{hubs[category].intro}</p>
      <section aria-label={categoryNames[category]}>
        <ToolLinks category={category} />
      </section>
      <p>
        <a href="/tools/">Browse every tool</a>
      </p>
    </main>
  );
}
