import { mkdir, writeFile } from 'node:fs/promises';
import { loadRegistry } from './load-registry.mjs';
const { tools, toolSeoPages, toolSeoReviews, publishedInformationPages } = await loadRegistry();
const entries = tools
  .filter((tool) => ['implemented', 'spike', 'verified', 'released'].includes(tool.status))
  .map(({ id, title, category, route, engineId, status, indexable }) => ({
    id,
    title,
    category,
    route,
    engineId,
    status,
    indexable,
  }));
await mkdir(new URL('../.bench/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../.bench/tool-ux-inventory.json', import.meta.url),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      tools: entries,
      allTools: tools,
      seoPages: toolSeoPages,
      seoReviews: toolSeoReviews,
      informationPages: publishedInformationPages,
    },
    null,
    2,
  ) + '\n',
);
console.log(`${entries.length} available tools inventoried for UX audit.`);
