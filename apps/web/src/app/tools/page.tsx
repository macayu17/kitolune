import { toolsWithRoutes } from '@kitolune/tool-registry';
import { ToolLinks } from '@/components/category-hub';
import { categoryNames, hubs } from '@/lib/categories';
import { informationMetadata } from '@/lib/seo-metadata';

export const metadata = informationMetadata(
  '/tools/',
  'Browse local tools | Kitolune',
  'Find Kitolune PDF, image, text, file, developer, data and business tools, with experimental features clearly marked.',
);
const categories = [...new Set(toolsWithRoutes().map((tool) => tool.category))];
export default function ToolsPage() {
  return (
    <main className="site-container tools-directory">
      <h1>Find a tool</h1>
      <p>
        Browse by task. Experimental tools are marked; each tool explains its limits and browser
        support.
      </p>
      <nav aria-label="Tool categories" className="directory-categories">
        {categories.map((category) => (
          <a key={category} href={category in hubs ? `/${category}/` : `#${category}`}>
            {categoryNames[category] ?? category}
          </a>
        ))}
      </nav>
      {categories.map((category) => (
        <section key={category} id={category} aria-labelledby={`directory-${category}`}>
          <h2 id={`directory-${category}`}>{categoryNames[category] ?? category}</h2>
          <ToolLinks category={category} compact />
        </section>
      ))}
    </main>
  );
}
