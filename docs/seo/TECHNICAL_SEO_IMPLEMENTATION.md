# Technical SEO implementation

## 2026-12-02 crawl and content checks

The live homepage, Merge PDF, data hub, and JSON Formatter returned 200 with one
H1, a self-referential canonical, and `index, follow`. The live sitemap contained
283 URLs. The `www`, `kitolune.ayushh.in`, and `kitolune.vercel.app` homepage
requests returned 308 to the apex. An unknown path returned 404. These checks
covered representative routes and the public sitemap. [Live homepage](https://kitolune.com/)
· [Live sitemap](https://kitolune.com/sitemap.xml)

The local homepage H1 now names the PDF and file tools. The data hub describes
the actual CSV preparation and conversion tasks, and the five new CSV pages
answer common questions about their operation and output. Their sitemap dates
reflect the reviewed changes. [Google Search Essentials](https://developers.google.com/search/docs/essentials)

`pnpm check:seo` follows static HTML links from `/` and requires a reachable path
to every indexable page. Links inside templates and links marked `nofollow` do
not establish reachability. `pnpm test:seo` covers disconnected groups of pages
and absolute links to the canonical origin. The route inventory reports the
shortest link path from the home page. [Google’s guidance on crawlable links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable)

Search Console indexing, impressions, and field Core Web Vitals remain
unverified. The anonymous PageSpeed Insights request hit its quota, so the build
budget results remain the current performance evidence.

Status on 2026-11-07: the owner released the site for indexing at
`https://kitolune.com`. Implemented tools and information pages are published.
Experimental (`spike`) and planned tools stay `noindex` or unpublished.

Most tools have not closed every gate under "Definition of Done for every tool".
Their reviews use `verification.state: 'owner-released'`, which records the owner's
decision and is not evidence of passed tests.

## How publishing works

A tool page needs a review record with evidence references, an editorial reviewer,
and an owner approval reference. A review that records `passed` requires a
`released` tool with `indexable: true`. The November 7 owner release permits
working `implemented` tools to enter the sitemap with the `owner-released`
verification state. Duplicate routes such as the JSON viewer are excluded from
that release. An unsupported `indexable` flag fails the build.

Home, hubs and trust pages use `publishedInformationPages`. The tool reviews
and information-page approvals drive robots directives, sitemap entries and
structured data eligibility.

## To publish a tool

1. Close its gates in `AGENTS.md` under "Definition of Done for every tool".
2. Set the status and `indexable` flag, and add the review record.
3. Add `/`, `/tools/`, the hub, `/how-it-works/`, `/about/`, `/offline/`, `/privacy/`
   and any guide to `publishedInformationPages`.
4. Set `NEXT_PUBLIC_SITE_URL=https://kitolune.com` in Vercel and in the GitHub
   repository variables, and redirect the other hosts to it.
5. Run `pnpm build`, `pnpm check:export`, `pnpm check:seo` and the browser suite.
6. Follow `OWNER_SEARCH_SETUP.md` to verify the result on the live domain.

## What was added

| Area | Implementation |
| --- | --- |
| Canonical host | `NEXT_PUBLIC_SITE_URL`, validated in `apps/web/src/lib/site-origin.ts`; no fallback domain |
| Metadata | `apps/web/src/lib/seo-metadata.ts` |
| Publishing gates | `packages/tool-registry/src/published-pages.ts` |
| Search copy | `packages/tool-registry/src/tool-seo-copy.ts` sets each tool's searchable name, heading, title and description; interface labels stay short |
| Social image | `apps/web/public/social.png`, 1200 by 630, used by every page |
| Host redirects | `vercel.json` sends `kitolune.ayushh.in` and `kitolune.vercel.app` to `https://kitolune.com` |
| Landing content | `packages/tool-registry/src/tool-guides.ts`, rendered by `tool-guide.tsx` for 10 PDF tools |
| Privacy wording | `toolPrivacyNote` derives the engine from registry data |
| Hubs | `/pdf/`, `/images/`, `/text/`, `/files/`, `/developer/`, `/data/`, `/design/`, `/utilities/`, `/business/` |
| Directory and trust | `/tools/`, `/how-it-works/`, `/about/`, `/offline/` |
| Original guide | `/guides/merge-pdf-without-uploading/`, linked from the merge guide |
| Internal links | Each tool page links to its hub, `/how-it-works/` and `/offline/` |
| Lab budgets | `scripts/check-budgets.mjs`, `pnpm check:budgets`, run in CI |
| Structured data | `WebSite` and `Organization` on home; `WebApplication` on approved tools |
| Quality gates | `scripts/check-budgets.mjs`, `scripts/check-seo.py`, `scripts/check-export.mjs`, `tests/seo/`, `tests/seo-publishing.test.ts`, `e2e/seo.spec.ts` |
| CI | `.github/workflows/quality.yml` |

## Decisions

- **Static export stays.** Each route is real HTML with crawlable links.
- **Trailing slashes everywhere.** Next, Vercel and Wrangler agree.
- **No software rich results claimed.** Google's software app markup requires
  `aggregateRating` or `review`, and Kitolune has neither. `WebApplication` markup
  describes the page truthfully, without any eligibility claim.
- **FAQ schema follows visible tool guides.** Only questions and answers on the
  page are included, with regular search results as the expected outcome.
- **No `BreadcrumbList`.** The visible breadcrumbs were removed in the compact tool
  chrome, and markup should match what is visible. A hub link in each tool's proof
  line carries the internal link instead.
- **Crawler discovery uses HTML links and the sitemap.** `llms.txt` is a separate
  reference for readers and tools that choose to consume it.
- **Merge page scrolls.** Its desktop layout used to lock the page to the viewport.
  The tool stage stays one screen tall, with the guide and footer below it.
- **Privacy claims need a test.** Each guide names a browser test, and a unit test
  fails if that file stops covering the route.

## Verification on 2026-11-06

Run on Windows under Node 24.16.0 with
`NEXT_PUBLIC_SITE_URL=https://kitolune.ayushh.in`, used as a test value only. Run
builds from PowerShell. In Git Bash, GNU `tar` reads `F:\` as a remote host and the
asset step fails.

| Check | Result |
| --- | --- |
| `pnpm typecheck`, `pnpm lint` | Pass |
| Vitest | 584 passed |
| `pnpm test:seo` | 10 passed |
| `pnpm build`, `pnpm check:export` | Pass |
| `pnpm check:seo` | 280 routes, 0 failures |
| `pnpm check:routing`, `pnpm check:tools` | Pass |
| Publish dry run | Pass: home and merge indexable, in sitemap and robots, correct JSON-LD; split stayed `noindex`; 0 failures |
| Chromium, final focused set | 49 passed, 1 failed |

On 2026-11-07, after the search copy, branding, phone layout and Workflow changes,
two targeted Chromium runs passed 43 tests each, including every tool page opening offline,
`workflows`, `workflow-canvas`, `workspace-layout`, `merge`, `split`, `rotate`,
`page-tools`, `routes`, `seo` and `design`. A phone audit of all 263 tools found no
horizontal overflow. These were not one complete suite run, and the final Workflow
phone toolbar CSS was changed after them. Business, catalogue, compression,
recovery, sliding-highlight and the remaining specs were not rerun after those
changes. `pnpm check:budgets` passed on the last completed build.

## Remaining gaps

- No tool has reached `verified` or `released`. Firefox, real Safari and physical
  phones are not covered.
- These changes are not deployed. A 2026-11-06 probe of the older production build
  found `www` and `http` redirecting to `https://kitolune.com/`, a real 404, and
  trailing-slash redirects working. `kitolune.ayushh.in` and `kitolune.vercel.app`
  returned 200 instead of redirecting, and that build still sends a site-wide
  `X-Robots-Tag: noindex`, which the current code removes.
- CI builds with no origin unless the repository variable is set, so the
  origin-dependent paths are not exercised there until then.
- Not built: a feedback route. Real screenshots cover Merge PDF, Split PDF and the
  JSON formatter; regenerate them with `CAPTURE=1` and `e2e/capture-screenshots.spec.ts`.
- Browser results on 2026-11-07. Chromium: full suite passed in one run. Firefox: core,
  tool, Studio and layout specs passed, except tests using Playwright `setOffline`, which
  also blocks Firefox service-worker navigation; `SERVER_LOSS=1` runs
  `e2e/offline-server-loss.spec.ts`, which kills the server, and that passes in Firefox.
  Not run: Firefox `ai-tools` and `offline-update`. Windows WebKit: core, tool and Studio
  specs passed except six image and PDF-text tests, because that build has no
  `OffscreenCanvas`; those tools show a clear refusal there. Real Safari needs its own
  check, including Workflow drag, which Windows WebKit cannot test.
- Home's simulated Lighthouse LCP (3.0-5.2s) overstates the wait. On localhost the
  scripts finish before first paint, so the simulation counts them as blocking. With
  real throttling (`--throttling-method=devtools`) LCP is 1.8-2.2s and the LCP element
  is the lede paragraph. Real-user data from Search Console should replace both.
- The tool registry ships to the browser on tool pages, about 58 KB gzipped. Moving it
  out of client components would lower every tool page's first load.
- Search results for rotate, watermark, page numbers and extract text were reviewed on
  2026-11-06. Established PDF suites hold them, so expect slow ranking on these terms.
- Converter pages: `/pdf/pdf-to-jpg/`, `/pdf/jpg-to-pdf/` and `/pdf/png-to-pdf/` target
  their exact format queries, and `/pdf/pdf-to-images/` and `/pdf/images-to-pdf/` target
  the general ones. Each needs its own guide before release.
- Field Core Web Vitals, indexing and traffic do not exist yet. Measure them in
  Search Console after launch.
