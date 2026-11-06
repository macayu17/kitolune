import type { MetadataRoute } from 'next';
import { publishedInformationPages, publishedToolPages } from '@kitolune/tool-registry';
import { site } from '@/lib/site';
export const dynamic = 'force-static';
export default function sitemap(): MetadataRoute.Sitemap {
  if (!site.publicOrigin) {
    if (publishedToolPages.length || publishedInformationPages.length)
      throw new Error('Published pages require an approved NEXT_PUBLIC_SITE_URL.');
    return [];
  }
  return [
    ...publishedInformationPages.map((page) => ({
      url: new URL(page.pathname, site.publicOrigin!).href,
      lastModified: page.modifiedOn,
    })),
    ...publishedToolPages.map((page) => ({
      url: new URL(page.canonicalPath, site.publicOrigin!).href,
      ...(page.lastSubstantialModification
        ? { lastModified: page.lastSubstantialModification }
        : {}),
    })),
  ];
}
