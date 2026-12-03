import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  getTool,
  hasToolRoute,
  publishedInformationPages,
  publishedToolPages,
  relatedGuideTools,
  searchNamedRoutes,
  toolDefinitionSchema,
  toolGuides,
  toolPrivacyNote,
  toolSeoPage,
  toolSeoReviews,
  toolsWithRoutes,
  type ToolSeoReview,
} from '../packages/tool-registry/src';
import { parseSiteOrigin } from '../apps/web/src/lib/site-origin';
const merge = getTool('merge-pdf')!;
const approval: ToolSeoReview = {
  primaryIntent: 'Merge PDF files',
  summary: 'Synthetic reviewed test content.',
  modifiedOn: '2026-11-06',
  verification: { state: 'passed', evidence: ['e2e/merge.spec.ts'] },
  editorial: { state: 'approved', reviewedBy: 'test-reviewer' },
  release: {
    state: 'owner-approved',
    approvedOn: '2026-11-06',
    reference: 'synthetic-test-approval',
  },
  relatedToolIds: [],
};
describe('SEO publication is gated independently of registry switches', () => {
  it('publishes owner-released tools and keeps experimental and planned ones out', () => {
    expect(toolSeoPage(merge)).toMatchObject({
      seoEligible: true,
      lastSubstantialModification: '2026-11-07',
    });
    expect(publishedToolPages.every((page) => page.featureStatus === 'implemented')).toBe(true);
    expect(toolsWithRoutes().filter((tool) => tool.status === 'spike').length).toBeGreaterThan(0);
    for (const tool of toolsWithRoutes().filter((item) => item.status === 'spike'))
      expect(toolSeoPage(tool).seoEligible).toBe(false);
  });
  it('records an owner release as a decision, not as passed tests', () => {
    expect(toolSeoReviews['merge-pdf']!.verification.state).toBe('owner-released');
    expect(toolSeoReviews['merge-pdf']!.release.reference).toContain('Owner instruction');
    expect(toolSeoPage(merge).verification).toBe('owner-released');
  });
  it('uses the December release date for the student toolkit and its tools', () => {
    for (const id of ['pdf-size-limit', 'slides-to-notes', 'exam-photo-resizer']) {
      expect(toolSeoPage(getTool(id)!)).toMatchObject({
        seoEligible: true,
        lastSubstantialModification: '2026-12-02',
      });
    }
    for (const pathname of ['/students/', '/media/']) {
      expect(publishedInformationPages.find((page) => page.pathname === pathname)?.modifiedOn).toBe(
        '2026-12-02',
      );
    }
  });
  it('publishes the PDF finishing tools and updated directories with their December 3 date', () => {
    for (const id of [
      'pdf-extract-odd-even',
      'pdf-add-date',
      'scans-to-pdf',
      'deskew-pdf',
      'pdf-presentation',
      'pdf-screenshot',
      'pdf-to-csv',
    ]) {
      expect(toolSeoPage(getTool(id)!)).toMatchObject({
        seoEligible: true,
        lastSubstantialModification: '2026-12-03',
      });
    }
    for (const pathname of ['/tools/', '/pdf/']) {
      expect(publishedInformationPages.find((page) => page.pathname === pathname)?.modifiedOn).toBe(
        '2026-12-03',
      );
    }
  });
  it('rejects an indexable toggle even after status promotion without evidence and owner approval', () => {
    const promoted = toolDefinitionSchema.parse({ ...merge, status: 'released', indexable: true });
    expect(() => toolSeoPage(promoted)).toThrow('gates');
    expect(() =>
      toolSeoPage(promoted, { ...approval, verification: { state: 'passed', evidence: [] } }),
    ).toThrow('gates');
    expect(() =>
      toolSeoPage(promoted, { ...approval, release: { ...approval.release, reference: '' } }),
    ).toThrow('gates');
    expect(() => toolSeoPage(promoted, { ...approval, modifiedOn: '2026-02-30' })).toThrow('gates');
    expect(() => toolSeoPage(promoted, { ...approval, modifiedOn: '2026-99-01' })).toThrow('gates');
    expect(() =>
      toolSeoPage(promoted, {
        ...approval,
        verification: { state: 'passed', evidence: ['../private.txt'] },
      }),
    ).toThrow('gates');
    expect(toolSeoPage(promoted, approval)).toMatchObject({
      seoEligible: true,
      lastSubstantialModification: '2026-11-06',
    });
  });
  it.each(['implemented', 'verified', 'released', 'spike'] as const)(
    'preserves routes for %s tools',
    (status) => expect(hasToolRoute({ ...merge, status })).toBe(true),
  );
  it.each(['planned', 'blocked'] as const)('does not publish a %s destination', (status) =>
    expect(hasToolRoute({ ...merge, status })).toBe(false),
  );
  it('does not remove any currently available routes', () =>
    expect(toolsWithRoutes().some((t) => t.id === 'merge-pdf')).toBe(true));
});
describe('tool guides stay backed by real capability', () => {
  it.each(Object.entries(toolGuides))('%s has evidence-backed, truthful content', (id, guide) => {
    const tool = getTool(id)!;
    expect(hasToolRoute(tool)).toBe(true);
    expect(guide.steps.length).toBeGreaterThanOrEqual(3);
    expect(guide.steps.length).toBeLessThanOrEqual(5);
    expect(guide.questions?.length ?? 0).toBeLessThanOrEqual(5);
    expect(relatedGuideTools(guide).map((item) => item.id)).toEqual(guide.relatedToolIds);
    const spec = readFileSync(guide.networkEvidence, 'utf8');
    expect(spec).toContain('watchNetwork');
    expect(spec).toContain(tool.route);
    expect(JSON.stringify(guide) + toolPrivacyNote(tool)).not.toMatch(
      /100% (secure|private)|pixel[- ]perfect|\bunlimited\b/i,
    );
  });
  it('states the engine a tool really loads', () => {
    expect(toolPrivacyNote(getTool('pdf-to-images')!)).toContain('PDFium');
    expect(toolPrivacyNote(merge)).toContain('pdf-lib');
  });
  it('publishes the owner-approved information pages', () =>
    expect(publishedInformationPages.map((page) => page.pathname)).toContain('/how-it-works/'));
});
describe('search copy', () => {
  const pages = toolsWithRoutes().map((tool) => toolSeoPage(tool));

  it('keeps every title and description in range and unique', () => {
    for (const page of pages) {
      expect(page.title.length, page.title).toBeLessThanOrEqual(60);
      expect(page.description.length, page.description).toBeGreaterThanOrEqual(70);
      expect(page.description.length, page.description).toBeLessThanOrEqual(160);
    }
    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.description)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.h1)).size).toBe(pages.length);
  });

  it('names only routes that exist', () => {
    const routes = new Set(pages.map((page) => page.pathname));
    expect(searchNamedRoutes.filter((route) => !routes.has(route))).toEqual([]);
  });
});

describe('canonical origin configuration', () => {
  it('has no guessed fallback and normalizes a configured HTTPS origin', () => {
    expect(parseSiteOrigin(undefined)).toBeNull();
    expect(parseSiteOrigin('')).toBeNull();
    expect(parseSiteOrigin('https://kitolune.vercel.app/')).toBe('https://kitolune.vercel.app');
  });
  it.each([
    'example.com',
    'https://example.com',
    'https://www.example.net',
    'http://kitolune.vercel.app',
    'https://localhost',
    'https://127.0.0.1',
    'https://192.168.1.1',
    'https://[::1]',
    'https://demo.invalid',
    'https://demo.test',
    'https://host.local',
    'https://host.localhost',
    'https://site.org./',
    'https://site.org/path',
    'https://site.org/?x=1',
    'https://site.org/#fragment',
    'https://site.org/?',
    'https://site.org/#',
    'https://name:secret@site.org',
    'https://site.org:8443',
    ' https://site.org',
  ])('rejects unsafe/noncanonical config %s', (origin) =>
    expect(() => parseSiteOrigin(origin)).toThrow(),
  );
});
