# Public SEO, Information Architecture, and Growth Plan

## Brand and site-name policy
Public site name is **Kitolune**; the website URL and canonical origin must be supplied through a single deployment configuration variable after domain ownership is confirmed. Page titles should combine real tool intent and brand, e.g. `Merge PDF Files Privately | Kitolune`. Do not use a placeholder domain in published canonical URLs or structured data. Brand does not replace user-task keywords in page headings.

## Strategy
Organic search is a primary acquisition channel but ranking is not guaranteed by Next.js or structured data. Our advantage: fast functional tools, transparent browser-local processing, useful pages and original expert documentation. Prioritize search intent matching actual working capability. Use a small initial content set and grow based on Search Console evidence.

## Technical indexing policy
- Next.js static export: build an HTML document for each released route and category; `generateStaticParams` enumerates tool slugs. Metadata generated from approved content manifest at build time.
- Real title/H1/meta description/canonical/OG; `sitemap.xml`, `robots.txt`, `404` with correct HTTP 404, canonical trailing-slash policy. Never canonicalize all pages to homepage.
- `noindex` for demo, unverified, experimental, and thin duplicate pages; avoid creating placeholder routes in published sitemap. Category pages indexable only when they contain useful content and functional links.
- Tool pages include usable interface above the fold, explanation, steps, input/output format info, actual tested limitations, relevant FAQ, crosslinks and contextual examples. Unique editorial value, not template spin.
- Schema: `WebApplication` or `SoftwareApplication` if accurate and eligible, breadcrumb markup on genuine breadcrumbs; no fabricated rating/review/price claims, no automatic guarantee of rich results.
- Static-host deep links must 200 only when real HTML exists; missing page must be 404 (Cloudflare not_found_handling=404-page). Review trailingSlash/HTML redirection for duplicates.

## Initial landing page clusters (research hypotheses, NOT measured volume/difficulty)
P0: merge PDF, split PDF, rotate PDF, extract pages, reorder PDF, PDF to images, images to PDF, add watermark, add page numbers, PDF text extraction.
Differentiation: merge PDF without upload, reorder PDF offline, remove PDF metadata locally, redact PDF securely (only after verified), OCR scanned PDF offline (only after verified), compress PDF without uploading (only after verified).
Expansion: image compression, WebP/JPEG conversion, EXIF removal, JSON formatter, CSV cleaner, PDF file size analysis, local ZIP viewer.
Avoid launching dozens of `compress-pdf-to-Xkb` near duplicates until there are substantively different tested capabilities and demonstrable user need; often use a single tool with size target selector.

## Keyword validation plan
Collect Google Search Console first-party impressions/queries/pages after launch; research a sample of 50 candidate intents using competitor SERPs and an optional licensed keyword tool. Record (term, locale, intent, search intent difficulty qualitative, SERP format, page type, competing authority, supporting evidence date). **No fabricated search-volume numbers**. Revisit every 4–8 weeks. India/global English first; localization only with reviewed language UI and high-quality original text.

## Content lifecycle
`draft -> technical-review -> tool-verified -> editorial-review -> published` and update when engine behavior changes. Copy must match actual tool. Avoid claims of "unlimited", "pixel-perfect", "100% secure", "70% reduction" and "offline from first visit". Name pages by user task rather than clever names. If a tool is unavailable, do not tease it in indexable results.

## Page template
1. Unique H1 + one concise sentence with accurate offline/privacy proposition.
2. Tool interface and support constraints.
3. 3–5 real usage steps, screenshots created from our own UI.
4. Input/output examples and limitations (text vs image PDF, annotations, password cases).
5. Optional 2–5 genuinely useful FAQs (no boilerplate stuffing).
6. Related tools tied to real workflow; clear privacy/model disclosure.
7. Verification date and honest feature status; related guides link to working tools.

## Performance for SEO
Prioritize HTML visibility, quick LCP and INP, minimal font/CSS, lazy-loaded WASM/media/engines, code-split editor. Robots shouldn't download WASM just to read instructions. Measure Core Web Vitals 75th percentile: LCP <=2.5s, INP <=200ms, CLS <=0.1. Optimize actual field traffic, not only synthetic scores.

## Distribution (ethical)
Public changelog, open-source components or audits if licensing allows, reproducible demos, genuinely useful technical posts, feedback from developer/student/design communities and privacy-oriented discussions. No spam backlinks, bulk low-quality forum posts, misleading comparison pages, keyword doorway localization, scraped competitor copy or fake testimonials.

## Pre-launch checklist
Inspect generated HTML without JS, metadata/sitemap/canonical/404/robots, internal links, mobile rendering, schema validity, Google URL Inspection after deployment, Bing Webmaster Tools verification, redirects consistency, privacy and security pages, metrics instruments. Submit sitemap; wait for actual impressions before conclusions.
