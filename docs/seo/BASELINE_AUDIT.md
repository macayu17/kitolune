# SEO baseline — 2026-11-06

This audit follows the owner-supplied SEO Growth Master Prompt, read in full.
It describes observed state, not ranking, indexing or revenue forecasts. No
deployment, advertising, analytics or payment integration is authorized.

## Repository and actual feature scope

Next.js App Router exports static HTML with trailing slashes. React/TypeScript,
local fonts, Web Workers, pdf-lib and the on-demand EmbedPDF/PDFium renderer are
already installed. Wrangler serves static assets with `404-page` and
`force-trailing-slash`; Vercel serves the same export. Private core operations
remain browser-local. The architecture does not need SSR for SEO.

The current authoritative registry contains **601 capabilities: 260 implemented,
3 spikes, 337 planned and 1 blocked**. None is released or marked indexable.
These counts differ from the historical 496-reference verification ledger.
Implemented is not evidence that every release criterion or browser has passed.
The machine-readable inventory records feature state and behavior evidence
separately; it does not promote partial checks to full verification.

The paused attendance draft is preserved in a scoped Git stash. Existing preview
and PDF-information UX work remains uncommitted and is not reset by this audit.
The tested tooltip change is local commit `5e6d8ca`; it has not been pushed.

## Raw static output, before changes

Commands: `node scripts/tool-ux-inventory.mjs`; `python scripts/seo-inventory.py`.
The parser uses Python's standard HTML/XML parsers and does not execute JavaScript.
Output: `docs/seo/ROUTE_INVENTORY.json`.

- 269 HTML routes, including three not-found representations.
- 260 real-but-limited tool pages; 3 experimental pages; 338 planned/blocked
  destinations without published HTML; three information/navigation pages.
- Zero indexable HTML routes and zero sitemap URLs. No canonical links exist.
- No broken internal anchor destinations in the parsed export.
- Two static-link orphans: `/images/image-compare/` and `/text/text-compare/`.
- The only duplicate titles/descriptions belong to the three not-found outputs;
  these are error representations, not three useful landing pages.
- Every implemented tool has one H1 and no observed document-wide horizontal
  overflow or JavaScript exception at 1440/390px in the preliminary Chromium
  audit: 520 visits, `.bench/tool-ui-baseline/`. This is an empty-state/layout
  check, not a complete processing, tooltip or accessibility certification.

## Priorities

| Priority | Observed issue | Required correction |
| --- | --- | --- |
| P0 launch gate | Root/page robots and both hosts' X-Robots-Tag block indexing | Keep unverified tools blocked; implement a release/evidence/editorial/owner-approval publishing policy before selectively enabling indexing |
| P0 | `site.publicOrigin` is null, without a validated deployment setting | Add a single validated HTTPS origin setting; no guessed or placeholder canonical domain |
| P0 | Static robots.txt exists, but no publishing-aware sitemap | Generate from the same publishing policy; never submit planned, unverified, noindex or noncanonical pages |
| P0 | Existing export audit rejects every canonical unconditionally | Make the audit configuration-aware while continuing to reject unapproved indexing |
| P0 | `toolsWithRoutes` omits `released`; many slug enumerators accept only `implemented` | Fix the shared route-availability predicate before any release promotion can remove a working route |
| P0 | No committed CI workflow or comprehensive raw-HTML SEO check | Add production-output metadata/link/publishing-policy validation and CI |
| P1 | Category navigation relies on client buttons; two orphan tool pages | Add a useful static directory/hub and contextual plain links, retaining existing URLs |
| P1 | Task explanations, social previews and truthful schema are incomplete | Add reviewed, evidence-backed content to a small initial set; keep unreleased drafts noindex |
| P2 | No verified search/traffic/revenue baseline | Owner Search Console/Bing setup and a measurement plan; no invented numbers |

## Search-intent observations

Public web-search snapshots on 2026-11-06 covered merge, split, reorder, PDF/JPG
conversion, metadata removal, local merge and offline editing. Search location,
personalization and exact Google SERP equivalence were not established. These
are qualitative discovery observations, not stable rankings or volume estimates.

Broad task queries returned official Adobe, iLovePDF, Smallpdf and PDF24 tool
pages. Local/offline queries also returned discussions and explanatory material,
suggesting a need for clear mechanism/limitations as well as a working tool.
This does not prove low competition or demand. Metadata removal stays gated;
search interest does not override the independent security-verification rule.
Detailed evidence and URL decisions belong in KEYWORD_OPPORTUNITIES.csv.

## Source and policy checks

- [Google canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): keep canonical, redirect, sitemap and internal-link signals consistent.
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): use intended canonical URLs and accurate significant-change dates.
- [Next.js static export](https://nextjs.org/docs/app/guides/static-exports): retain export and static route enumeration.
- [Cloudflare HTML routing](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/): preserve trailing-slash consistency and verify missing-route behavior.

No Search Console/Bing owner access, Google indexing data, field Core Web Vitals,
backlinks, ad-network approval, conversions or paid demand has been verified.
Local checks and deployed observations are distinct. After-change measurements
will be recorded only after code and production-build checks have run.


Deployed baseline: read-only HEAD checks of all 266 non-error HTML routes on
https://kitolune.ayushh.in returned 200. GET probes of root and merge confirmed
no canonical plus noindex HTML/header. Two nonexistent root/nested routes
returned 404; robots.txt returned 200 and sitemap.xml 404. This proves current
Vercel routing, not a Cloudflare production deployment. Source host observations
are in `.bench/seo-live-observations.json`; route HTTP columns preserve the
observed statuses, not assumptions from local files.

## After changes, 2026-11-06

Measured from a local production export. The live site was not changed or re-probed.
Commands and limits are in `TECHNICAL_SEO_IMPLEMENTATION.md`.

| Measure | Before | After |
| --- | --- | --- |
| HTML routes | 269 | 280 |
| Static-link orphans | 2 | 0 |
| Broken internal links | 0 | 0 |
| Canonicals with a configured origin | None | Self-referential on every route |
| Indexable routes | 0 | 0, by policy until owner approval |
| Sitemap URLs | 0 | 0, by policy until owner approval |
| Tools with a landing guide | 0 | 10 |

Found and fixed during verification:

- P0: `check:export` rejected canonical links, so setting the origin would have
  failed every Vercel deploy.
- P0: `check-seo.py` crashed on approved information pages.
- P1: Home, hubs and trust pages could never become indexable.
- P1: four guide tools had no network test behind their privacy claim.
- P2: `pdf-thumbnail` marked a static note as a live status.

The approved publish path was exercised with a temporary merge and home approval,
which was then reverted. Keyword evidence is in `KEYWORD_OPPORTUNITIES.csv`.

## After owner release, 2026-11-07

Measured on the live site and the matching production export. Field Core Web Vitals,
indexed URL counts and traffic do not exist yet and are not estimated here.

| Measure | 2026-11-06 | 2026-11-07 |
| --- | --- | --- |
| HTML routes | 280 | 283 |
| Indexable routes | 0 | 277 |
| Sitemap URLs | 0 | 277 |
| Static-link orphans | 0 | 0 |
| Canonical host | Not set | `https://kitolune.com` |
| Alternate hosts | Served 200 | 308 to `kitolune.com` |
| Site-wide `X-Robots-Tag: noindex` | Present live | Removed |

Experimental tools stay `noindex`. Most published tools are `owner-released`, which
records the owner's decision and is not evidence that the full tool checklist passed.
