import type { Metadata } from 'next';
import {
  publishedInformationPages,
  toolGuide,
  toolSeoPage,
  type ToolDefinition,
} from '@kitolune/tool-registry';
import { categoryNames, hubs } from './categories';
import { site } from './site';
import { toolScreenshots } from './tool-screenshots';

function socialImage() {
  return {
    url: new URL('/social.png', site.publicOrigin!).href,
    width: 1200,
    height: 630,
    alt: 'Kitolune: 260+ private tools that run on your device, shown beside its dashboard',
  };
}

export function informationMetadata(
  pathname: string,
  title: string,
  description: string,
): Metadata {
  const canonical = site.publicOrigin ? new URL(pathname, site.publicOrigin).href : undefined;
  return {
    title: { absolute: title },
    description,
    robots: {
      index: publishedInformationPages.some((page) => page.pathname === pathname),
      follow: true,
    },
    ...(canonical
      ? {
          alternates: { canonical },
          openGraph: {
            type: 'website',
            siteName: site.name,
            title,
            description,
            url: canonical,
            images: [socialImage()],
          },
          twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [socialImage().url],
          },
        }
      : {}),
  };
}

export function toolMetadata(tool: ToolDefinition | undefined): Metadata {
  if (!tool) return { title: 'Page not found | Kitolune', robots: { index: false, follow: false } };
  const page = toolSeoPage(tool);
  if (page.seoEligible && !site.publicOrigin)
    throw new Error('Set the approved NEXT_PUBLIC_SITE_URL before publishing indexable tools.');
  const canonical = site.publicOrigin
    ? new URL(page.canonicalPath, site.publicOrigin).href
    : undefined;
  return {
    title: { absolute: page.title },
    description: page.description,
    robots: { index: page.seoEligible, follow: true },
    ...(canonical
      ? {
          alternates: { canonical },
          openGraph: {
            type: 'website',
            siteName: site.name,
            title: page.title,
            description: page.description,
            url: canonical,
            images: [socialImage()],
          },
          twitter: {
            card: 'summary_large_image',
            title: page.title,
            description: page.description,
            images: [socialImage().url],
          },
        }
      : {}),
  };
}

/** Truthful app markup for released tools only. No ratings, so no software rich result is claimed. */
export function toolStructuredData(tool: ToolDefinition) {
  const page = toolSeoPage(tool);
  if (!page.seoEligible || !site.publicOrigin) return null;
  const screenshot = toolScreenshots[tool.id];
  const url = new URL(page.canonicalPath, site.publicOrigin).href;
  const questions = toolGuide(tool.id)?.questions ?? [];
  const trail = [
    { name: site.name, url: `${site.publicOrigin}/` },
    ...(tool.category in hubs
      ? [
          {
            name: categoryNames[tool.category]!,
            url: new URL(`/${tool.category}/`, site.publicOrigin).href,
          },
        ]
      : []),
    { name: page.h1, url },
  ];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: page.h1,
      description: page.description,
      url,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web browser',
      browserRequirements: 'Requires JavaScript and WebAssembly.',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      ...(screenshot ? { screenshot: new URL(screenshot.src, site.publicOrigin).href } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: trail.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    },
    // Mirrors the visible "Common questions" section word for word.
    ...(questions.length
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: questions.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: { '@type': 'Answer', text: item.answer },
            })),
          },
        ]
      : []),
  ];
}

export function homeStructuredData() {
  if (!site.publicOrigin) return null;
  const url = `${site.publicOrigin}/`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: site.name,
      url,
      description: 'Private PDF, image and file tools that run on your device.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: site.name,
      url,
      logo: new URL('/icons/icon-512.png', site.publicOrigin).href,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        url: new URL('/contact/', site.publicOrigin).href,
      },
    },
  ];
}
