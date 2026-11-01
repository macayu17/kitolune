# Final Technology Stack and Rationale

**Verified architecture choice / 2026-11-01**. Package versions must be checked, pinned and tested when Codex scaffolds the repository; these docs do **not** claim particular installed versions.

| Layer | Decision | Why | Qualification |
|---|---|---|---|
| Public pages + app | Next.js App Router static export | Search-crawlable HTML and React app in one project | No server actions, request-time routes, ISR or dynamic SSR |
| UI | React + TypeScript (strict) | Mature ecosystem for PDF editor and React Flow | Worker/WASM performance more important than framework microbenchmarks |
| CSS | Tailwind CSS 4, semantic theme tokens | Consistent minimalist interface | Tree-shaken, reduced motion, local fonts |
| Accessible primitives | Radix + selected shadcn/ui | Correct accessibility behavior without reinventing controls | Audit final keyboard and touch use |
| Local file rendering | EmbedPDF stable v2/PDFium WASM | Viewer/editor plugins with React headless customization | Benchmark G1, check pinned APIs/license |
| Reference renderer | Mozilla PDF.js | Strong independent renderer benchmark/fallback | Don't ship both unless evidence justifies |
| Page transformations | pdf-lib | Browser page assembly, annotation stamps | Not for encrypted PDFs |
| Structural/security engine | qpdf WASM | qpdf is an Apache-2.0 PDF transformer with encryption support | Browser WASM build **unverified until G2** |
| OCR | Tesseract.js | Local text recognition | On-demand language packs and quality tests |
| Image processing | Canvas/WebCodecs, targeted optional WASM | Browser capabilities with lazy specialized code | Feature detect codec and hardware support |
| Media | Browser WebCodecs then optional FFmpeg.wasm | Keep basic media fast without huge download | Encoder support and memory vary by browser |
| Background jobs | Dedicated Web Workers | Keep main thread responsive | Cancel, bounded memory and cleanup |
| Local persistence | IndexedDB + OPFS | Preferences, opt-in local projects | Eviction and quota are expected conditions |
| Offline | Service worker and versioned content-addressed packs | Reuse installed code disconnected | No automatic guarantee all packs installed |
| Search | Static tool HTML + published registry + original content | Useful discovery and robust crawling | Framework alone cannot guarantee rankings |
| Hosting | Cloudflare Workers Static Assets | Static CDN delivery, no app server required | 25 MiB per asset cap and routing constraints |
| Large public packs | Cloudflare R2 only as needed | Distribution of publicly downloadable models/binaries | Requests/storage billed; CORS/CORP/COEP |
| API backend | None for private core | Privacy, low cost, simpler deployment | Online-only modules need separate ADR |
| Optional AI | Local on-device inference only | Does not transmit extracted document content | Large models must be opt-in and benchmarked |

## Version and license approval workflow
1. Research current release, production stability, changelog and source-of-truth API docs.
2. Check SPDX/transitive notices, browser build size and offline runtime assets.
3. Run a proof with actual fixture tests, cross-browser smoke and packet/Network inspection.
4. Pin tested dependency version and commit lockfile; record ADR + supported limits.
5. Re-run regression on upgrades. Do not upgrade all engines blindly.

## What is explicitly *not* decided
Commercial Office conversion SDK, qpdf WASM distribution/version, PDF.js fallback need, image-aware lossless/lossy compressor engine, local LLM model provider, brand name and domain. Each has a gate, not a guess.
