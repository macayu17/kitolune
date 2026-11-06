import type { MetadataRoute } from 'next';
import { publishedInformationPages, publishedToolPages } from '@kitolune/tool-registry';
import { site } from '@/lib/site';
export const dynamic = 'force-static';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    ...(site.publicOrigin && publishedToolPages.length + publishedInformationPages.length
      ? { sitemap: `${site.publicOrigin}/sitemap.xml` }
      : {}),
  };
}
