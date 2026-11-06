import { hasToolRoute, type ToolDefinition } from './schema';
import { toolSeoDescription, toolSeoName, toolSeoTitle } from './tool-seo-copy';
import { tools } from './tools';

export type ToolSeoReview = {
  primaryIntent: string;
  summary: string;
  modifiedOn: string;
  verification: { state: 'passed'; evidence: string[] };
  editorial: { state: 'approved'; reviewedBy: string };
  release: { state: 'owner-approved'; approvedOn: string; reference: string };
  relatedToolIds: string[];
};

// Add records only after the documented verification, editorial and owner gates.
// Registry status/indexable switches alone never grant publication approval.
export const toolSeoReviews: Readonly<Record<string, ToolSeoReview>> = {};

export type InformationPageApproval = {
  pathname: string;
  modifiedOn: string;
  release: { state: 'owner-approved'; approvedOn: string; reference: string };
};

// Home, hubs and trust pages have no tool to verify, but publishing them is still the owner's call.
export const publishedInformationPages: readonly InformationPageApproval[] = [];

function validDate(value: string): boolean {
  const date = new Date(value);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function toolSeoPage(tool: ToolDefinition, review = toolSeoReviews[tool.id]) {
  const reviewed = Boolean(
    review &&
    review.primaryIntent.trim() &&
    review.summary.trim() &&
    validDate(review.modifiedOn) &&
    review.verification.state === 'passed' &&
    review.verification.evidence.length &&
    review.verification.evidence.every(
      (path) => /^(tests|e2e|docs|packages|benchmarks)\//.test(path) && !path.includes('..'),
    ) &&
    review.editorial.state === 'approved' &&
    review.editorial.reviewedBy.trim() &&
    review.release.state === 'owner-approved' &&
    validDate(review.release.approvedOn) &&
    review.release.reference.trim(),
  );
  const eligible = tool.status === 'released' && tool.indexable && reviewed;
  if (tool.indexable && !eligible)
    throw new Error(`SEO publication gates are incomplete for ${tool.id}. Keep it noindex.`);
  return {
    id: tool.id,
    pathname: tool.route,
    category: tool.category,
    availability: hasToolRoute(tool) ? ('available' as const) : ('unavailable' as const),
    featureStatus: tool.status,
    verification: reviewed ? ('passed' as const) : ('release-not-verified' as const),
    seoEligible: eligible,
    primaryIntent: review?.primaryIntent ?? tool.title,
    title: toolSeoTitle(tool),
    description: toolSeoDescription(tool),
    h1: toolSeoName(tool),
    summary: review?.summary ?? toolSeoDescription(tool),
    lastSubstantialModification: reviewed ? review!.modifiedOn : null,
    ogImage: '/social.png',
    canonicalPath: tool.route,
    structuredDataEligible: eligible,
    relatedToolIds: review?.relatedToolIds ?? [],
  };
}

export const toolSeoPages = tools.map((tool) => toolSeoPage(tool));
export const publishedToolPages = toolSeoPages.filter((page) => page.seoEligible);
