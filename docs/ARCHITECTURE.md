# Technical Architecture

## 1. Constraints
Static Next.js App Router export; no runtime Node APIs, server actions, cookies, ISR, request-derived metadata, server-driven image optimization, or dynamic slugs outside `generateStaticParams`. The build emits HTML/JS/CSS. Cloudflare serves static assets only. Use Next.js `output: 'export'`; route convention `trailingSlash: true` and Cloudflare `html_handling: force-trailing-slash` must agree (validate actual behavior in integration test). `not_found_handling: 404-page` avoids accidental SPA fallbacks that return 200 for missing URLs.

## 2. Dependency diagram
```text
Search crawler ──> static HTML / metadata (Cloudflare CDN)
Human ──> HTML / React client ──> tool registry + UI state
                             ├── worker/job scheduler ──> engine adapters
                             │      ├── EmbedPDF/PDFium viewer/edit adapter
                             │      ├── pdf-lib page-ops adapter
                             │      ├── qpdf WASM structural adapter (gated)
                             │      ├── Tesseract OCR adapter (gated)
                             │      └── browser codecs / specialized adapters
                             ├── Cache Storage (immutable app + pack assets)
                             ├── IndexedDB (preferences, manifests, opt-in metadata)
                             └── OPFS (opt-in working files and large temporary blobs)
Public binary R2 -> explicitly initiated versioned pack download -> browser cache
```
No branch routes document bytes to Cloudflare.

## 3. Monorepo
```text
apps/web/             Next App Router static pages; client UI, accessibility, metadata
packages/ui/          shared tokens, tool shell, file picker, dialogs, icons
packages/tool-registry/ schema, categories, registration, feature flags
packages/processing-core/ job protocol, queue, cancellation, memory budgets, output abstraction
packages/pdf-engine/    engine adapters and version mapping
packages/local-storage/ volatile + opt-in OPFS/IndexedDB, cleanup
packages/offline-manager/ service worker manifest, downloads, diagnostics
packages/testing-fixtures/ synthetic fixture creator/manifest
content/              original tool page guides/MDX, reviewed editorial metadata
public/               local icons/fonts/manifest; only modest core assets
workers/              isolated worker entrypoints; engine packs not imported globally
```
Codex may adapt workspace placement; preserve boundaries and map changes in ADR.

## 4. Tool registry contract
One versioned schema for ID, route, category, priority, status (`planned|spike|implemented|verified|released|blocked`), requirements (`file_types`, `max_tested_input`, `engine`, `pack`, `requires_network`, `offline_after_install`, `estimated_memory_mb`), `fidelity`, SEO policy (`indexable` only when verified), and tests. `data/tool_catalog.csv` is initial backlog. Runtime registry should be TypeScript or generated JSON validated at build; CSV is not a source of truth after migration. Compile-time generation of static routes and sitemap from released registry entries.

## 5. Processing protocol
Every tool provides `validateInput`, `estimateResources`, `execute(inputRefs, options, context)`, `cancel`, `dispose`. API input references can be Blob/File handles, ArrayBuffer Transferables, or OPFS paths, never remote URLs for private document tools. Result is a Blob/stream/OPFS reference plus metadata; UI owns download. Use `AbortSignal` at orchestration boundary; if engine doesn't cancel cooperatively, terminate isolated worker and release references. Maintain job IDs, generation IDs, monotonically increasing progress, timeout and error classes (`unsupported`, `invalid-input`, `encrypted`, `oom-risk`, `cancelled`, `engine-failure`, `offline-pack-missing`, `quota`). No secret names/errors in telemetry.

## 6. Memory & concurrency
Do not load every document into two mutable ArrayBuffers. Prefer streams/transfers where supported. Use one heavy PDF job at a time on typical mobile and limited worker pools on desktop, benchmark. Virtualize thumbnails/canvas surfaces and release offscreen bitmaps. Estimate decoded-image and raster memory, not just compressed file size. Cancel stale renders when scrolling. Recycle/terminate workers with explicit lifecycle and bounded cache. Do not use `navigator.deviceMemory` as a universal supported metric.

## 7. PDF Studio model
`DocumentSession` tracks id, source file reference, page metadata, presentation state, annotation/redaction state, edited operations and exported version. Keep display layer separate from persisted document changes. Undo/redo applies to reversible operations, but committed redaction is treated as destructive; user must acknowledge, export and then independently verify. Avoid merging edits from different engines in one mutable object without save/reopen checkpoints.

## 8. Network boundaries
Only shell, static JS/CSS/fonts/WASM/language packs and explicitly enabled online-only services can make network requests. Workers should use an allowlisted pack loader outside the document-processing core. Configure CSP `connect-src` only to approved own origins and optional pack hostname. Account for R2 cross-origin CORS/CORP and COEP if thread-enabled WASM is used. Static fetches are permitted; private data egress is not.

## 9. Offline & upgrades
Service worker version `appVersion`, packs have explicit semver/build/hash, atomic activation where possible, update rollback, storage estimation, integrity/hash validation, and safe incompatible-cache cleanup. No service-worker claiming that all 500 tools are installed. See OFFLINE_PWA.md.

## 10. Observability
Use local debug overlay for worker timing, input size, allocated canvases, pack versions, output diagnostics. Aggregate public page CWV via privacy-safe measurement only after review; no filename, PDF text, path containing private data, query strings, thumbnails or job input bytes.

## 11. Architecture review triggers
Document engine failure on 5%+ representative fixture categories, mobile OOM, license incompatibility, inability to cache needed pack, performance deficit versus simpler alternative, or static export breakage. New dependencies require license + performance + offline + privacy review.
