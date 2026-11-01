# Research Ledger and Verification Status

**Checked:** 2026-11-01. References are links to public sources; always re-check version-specific APIs, licensing terms and pricing at implementation time. Some competitor statements are unverified marketing claims, not independent functionality tests. No public search-volume or PDF engine benchmark numbers are asserted here.

## Primary technical sources
- Next.js static export / unsupported features: https://nextjs.org/docs/app/guides/static-exports
- Next.js metadata: https://nextjs.org/docs/app/getting-started/metadata-and-og-images
- Next.js PWA guide: https://nextjs.org/docs/app/guides/progressive-web-apps
- Cloudflare Workers static assets: https://developers.cloudflare.com/workers/static-assets/
- Cloudflare static SSG routing: https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/
- Cloudflare HTML handling: https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Google JavaScript SEO basics: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Google Search Essentials: https://developers.google.com/search/docs/essentials
- Google spam/doorway/scaled content policy: https://developers.google.com/search/docs/essentials/spam-policies
- EmbedPDF repository stability/licensing: https://github.com/embedpdf/embed-pdf-viewer
- EmbedPDF package licensing detail: https://github.com/embedpdf/embed-pdf-viewer/blob/main/LICENSING.md
- EmbedPDF redaction plugin: https://www.embedpdf.com/docs/react/headless/plugins/plugin-redaction
- EmbedPDF annotation plugin: https://www.embedpdf.com/docs/react/headless/plugins/plugin-annotation
- EmbedPDF headless developer docs: https://www.embedpdf.com/docs
- Mozilla PDF.js: https://mozilla.github.io/pdf.js/getting_started/
- pdf-lib encrypted PDF limitation: https://github.com/Hopding/pdf-lib#encryption-handling
- qpdf project and license: https://github.com/qpdf/qpdf
- qpdf encryption docs: https://qpdf.readthedocs.io/en/stable/encryption.html
- Tesseract.js performance: https://github.com/naptha/tesseract.js/blob/master/docs/performance.md
- MDN storage quota/eviction: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MuPDF.js licensing: https://github.com/ArtifexSoftware/mupdf.js
- Ghostscript licensing: https://ghostscript.com/licensing/

## Reference competitor sites
- Hell Yeah PDF: https://hellyeahpdf.vercel.app/dashboard (PDF tool inventory/workflows)
- ihatepdf: https://ihatepdf.cv (PDF and conversion breadth)
- ihatepdf technical blog (creator claims; not audited code): https://www.ihatepdf.cv/technical-blog
- ihatepdf creator Ghostscript WASM article: https://dev.to/pranav_mailarpawar_7039f2/i-ran-ghostscript-inside-a-browser-tab-to-build-a-free-pdf-compressor-2hd9
- Jellykit: https://jellykit.site/ and category pages `/pdf`, `/images`, `/data`, `/developer`, `/text`, `/design`, `/files`, `/utilities`, `/business`, `/security`, `/media`, `/social`.

## Source trust levels
A (official spec/docs/repository): framework, hosting APIs, license and browser features. B (vendor SDK description): claimed functions, verify in code. C (competitor marketing/developer blog): inspirations and architecture hypotheses only. D (forum/social anecdote): leads for testing, not factual proof.

## Unverified research leads
- Exact X/Twitter developer thread concerning PDFium and dark mode **not independently retrieved**. Do not cite exact quote or attribute design decisions to it.
- No reproducible PDFium vs PDF.js benchmark run has yet been executed. G1 remains outstanding.
- No pinned, audited qpdf WASM browser implementation is approved yet. G2 remains outstanding.
- Full route-by-route functional tests of all competitor tools were not run. `data/competitor_observations.csv` is feature provenance, not an audit of operational correctness.
- Quantitative keyword volume, difficulty, backlink authority and traffic metrics are not measured. SEO topics are hypotheses until researched.
- Claude was not directly available in the research tool set used to prepare this package. Parallel Search and Firecrawl helped with public-source discovery, but no independent Claude review is claimed.

## Re-review triggers
Upstream major versions, new licensing terms, Cloudflare pricing/limits, SEO policy changes, engine crashes, test failures, user requests to add cloud features, or final brand/domain selection.
