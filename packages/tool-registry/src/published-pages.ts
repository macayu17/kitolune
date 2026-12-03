import { hasToolRoute, type ToolDefinition } from './schema';
import { toolSeoDescription, toolSeoName, toolSeoTitle } from './tool-seo-copy';
import { tools } from './tools';

export type ToolSeoReview = {
  primaryIntent: string;
  summary: string;
  modifiedOn: string;
  verification: { state: 'passed' | 'owner-released'; evidence: string[] };
  editorial: { state: 'approved'; reviewedBy: string };
  release: { state: 'owner-approved'; approvedOn: string; reference: string };
  relatedToolIds: string[];
};

// Add records only after the documented verification, editorial and owner gates.
// Registry status/indexable switches alone never grant publication approval.
const ownerRelease = {
  state: 'owner-approved',
  approvedOn: '2026-11-07',
  reference: 'Owner instruction, 2026-11-07: index the whole site',
} as const;

// 'owner-released' records the owner's decision to publish every working tool. It is not a
// claim that each one passed the full tool checklist. Experimental tools stay out of search.
// Pages that run the same code as another page. Google reported json-viewer as crawled but not
// indexed on 2026-11-11; it stays usable but out of search so it doesn't compete with json-formatter.
const searchDuplicates = new Set(['json-viewer']);
const decemberReleaseDate = '2026-12-02';
const pdfFinishingDate = '2026-12-03';
const pdfFinishingTools = new Map([
  ['pdf-add-date', 'e2e/pdf-finishing.spec.ts'],
  ['pdf-extract-odd-even', 'e2e/pdf-finishing.spec.ts'],
  ['ocr-pdf', 'e2e/document-media-tools.spec.ts'],
  ['pdf-to-images', 'e2e/export-tools.spec.ts'],
  ['pdf-page-size', 'e2e/export-tools.spec.ts'],
  ['pdf-size-analyzer', 'e2e/export-tools.spec.ts'],
  ['pdf-structure', 'e2e/pdf-inspection.spec.ts'],
  ['pdf-screenshot', 'e2e/pdf-display.spec.ts'],
  ['deskew-pdf', 'e2e/pdf-display.spec.ts'],
  ['pdf-to-csv', 'e2e/pdf-table.spec.ts'],
  ['scans-to-pdf', 'e2e/student-kits.spec.ts'],
  ['pdf-presentation', 'e2e/pdf-display.spec.ts'],
  ['edit-pdf-info', 'e2e/pdf-inspection.spec.ts'],
  ['extract-pdf-attachments', 'e2e/pdf-inspection.spec.ts'],
  ['extract-pdf-images', 'e2e/pdf-inspection.spec.ts'],
  ['pdf-organizer', 'e2e/pdf-finishing.spec.ts'],
  ['pdf-studio', 'e2e/studio-editing.spec.ts'],
  ['split-pdf', 'e2e/split.spec.ts'],
]);
const csvPreparationTools = new Set([
  'csv-analyzer',
  'csv-missing',
  'csv-column-picker',
  'csv-merge',
  'csv-delimiter-converter',
]);
const studentTools = new Set([
  'scans-to-pdf',
  'pdf-size-limit',
  'slides-to-notes',
  'exam-photo-resizer',
]);
const revisedInformationPages = new Set(['/', '/data/', '/tools/', '/media/', '/students/']);

export const toolSeoReviews: Readonly<Record<string, ToolSeoReview>> = Object.fromEntries(
  tools
    .filter(
      (tool) =>
        tool.status === 'implemented' && hasToolRoute(tool) && !searchDuplicates.has(tool.id),
    )
    .map((tool) => [
      tool.id,
      {
        primaryIntent: toolSeoName(tool),
        summary: toolSeoDescription(tool),
        modifiedOn: pdfFinishingTools.has(tool.id)
          ? pdfFinishingDate
          : csvPreparationTools.has(tool.id) || studentTools.has(tool.id)
            ? decemberReleaseDate
            : ownerRelease.approvedOn,
        verification: {
          state: 'owner-released',
          evidence: csvPreparationTools.has(tool.id)
            ? ['tests/data-tools.test.ts', 'e2e/data-tools.spec.ts']
            : [pdfFinishingTools.get(tool.id) ?? 'docs/seo/TECHNICAL_SEO_IMPLEMENTATION.md'],
        },
        editorial: { state: 'approved', reviewedBy: 'Project owner' },
        release: ownerRelease,
        relatedToolIds: [],
      },
    ]),
);

export type InformationPageApproval = {
  pathname: string;
  modifiedOn: string;
  release: { state: 'owner-approved'; approvedOn: string; reference: string };
};

// Home, hubs and trust pages have no tool to verify, but publishing them is still the owner's call.
export const publishedInformationPages: readonly InformationPageApproval[] = [
  '/',
  '/tools/',
  '/pdf/',
  '/images/',
  '/text/',
  '/files/',
  '/developer/',
  '/data/',
  '/design/',
  '/utilities/',
  '/business/',
  '/media/',
  '/how-it-works/',
  '/students/',
  '/guides/merge-pdf-without-uploading/',
  '/guides/compress-pdf-without-uploading/',
  '/guides/compress-images-without-uploading/',
  '/guides/upload-vs-in-browser-file-tools/',
  '/about/',
  '/contact/',
  '/changelog/',
  '/analytics/',
  '/offline/',
  '/privacy/',
].map((pathname) => ({
  pathname,
  modifiedOn:
    pathname === '/pdf/' || pathname === '/tools/'
      ? pdfFinishingDate
      : revisedInformationPages.has(pathname)
        ? decemberReleaseDate
        : ownerRelease.approvedOn,
  release: ownerRelease,
}));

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
    ['passed', 'owner-released'].includes(review.verification.state) &&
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
  const ownerReleased = review?.verification.state === 'owner-released';
  const eligible =
    reviewed &&
    (ownerReleased
      ? tool.status === 'implemented' && hasToolRoute(tool)
      : tool.status === 'released' && tool.indexable);
  if (tool.indexable && !eligible)
    throw new Error(`SEO publication gates are incomplete for ${tool.id}. Keep it noindex.`);
  return {
    id: tool.id,
    pathname: tool.route,
    category: tool.category,
    availability: hasToolRoute(tool) ? ('available' as const) : ('unavailable' as const),
    featureStatus: tool.status,
    verification: reviewed ? review!.verification.state : ('release-not-verified' as const),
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
