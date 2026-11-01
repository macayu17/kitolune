# Competitor Research — What Was Actually Verified

**As of:** 2026-11-01. This is a route- and publication-level audit, not a forensic inspection of competitor source code, network traffic, browser storage or finished outputs. See `data/competitor_observations.csv` for concrete observed pages.

## Sources and product positioning

### Hell Yeah PDF — https://hellyeahpdf.vercel.app/dashboard
- PDF-first dashboard and public tool listing. A sitemap/map discovery of a small number of pages surfaced merge, images-to-PDF, page organizing, categories for security, AI and sharing, POS billing and the workspace dashboard.
- The reference site's advertised aggregate tool count should **not** be treated as verified: dynamic client routes may not appear in crawlers, and a category tile is not proof that every tool works offline.
- Design lesson: consolidate related PDF tasks into a Studio with seamless transitions and reusable page thumbnails.

### ihatepdf — https://ihatepdf.cv
- Public routes include page operations, PDF conversions, OCR, compressed-size variants, annotation/redaction, privacy tools, workflow builder, online sharing, comparisons and business invoice utilities.
- The creator's technical blog describes use of PDF.js for rendering, pdf-lib for manipulations, workers and IndexedDB; a separate article describes an earlier Ghostscript-to-WASM compression strategy. Treat these as developer statements about a moving codebase, not current API warranties.
- Some pages imply processing is entirely local while features involving external AI or P2P necessarily require special disclosure. Our site should state whether *private data*, not just binary PDFs, ever leaves the device.
- SEO lesson: individual crawlable landing pages and specific search intent are important; avoid copying their copy or creating dozens of trivial target-size keyword clones.

### Jellykit — https://jellykit.site/
- The site has distinct category pages for PDF, images, developer, data, text, design, files, utilities, business, security, social and media.
- Public category pages display numerous individual tools with descriptive names and dedicated tool URLs. Category totals and homepage totals may differ; do not equate summing displayed filter counts with unique implemented tools.
- Architecture lesson: one searchable registry, shared engines, batch operations, favorites and reusable tool shell rather than hundreds of unrelated pages.

## Product gap summary
Our intended differentiators are a genuinely integrated PDF Studio; transparent, verified browser-local privacy; an installed/offline pack experience; documented fidelity/support and limitations; accessible workflows; and a calm high-performance interface. We will not claim superiority based on tool count alone.

## Evidence gaps and policy
- An exact X/Twitter thread allegedly about PDFium and dark mode was **not verified**; no exact quote is attributed.
- Parallel Search and Firecrawl used for discovery. No direct Claude review was available.
- No independent test was made of every competitor's output correctness, security, dark mode behavior or offline caching.
- No measurements of competitor SEO traffic, backlink scores or search demand are asserted.
- To complete a competitive functional audit later: select top 20 overlapping tools, run the same synthetic fixture on each product, capture output correctness/privacy/network traces/first-load behavior and record measured evidence. Do not upload sensitive real documents to competitors.

## Audit provenance
`data/competitor_observations.csv` includes the URL and discovery type; every observation is `verified_working=no` until an actual test proves otherwise. The 418 requested capabilities in `data/tool_catalog.csv` include our own planned scope and should not be misrepresented as 418 competitor-proven tools.
