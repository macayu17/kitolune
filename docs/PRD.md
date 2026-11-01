# Product Requirements Document (PRD)

**Version:** 1.0 research baseline — 2026-11-01. **Release philosophy:** small, correct, privacy-first tools before breadth. **Product name:** Kitolune (domain/trademark clearance pending).

## 1. Product statement
A beautiful, fast, no-sign-up PDF workspace plus general utility collection. Every core tool executes in the user's browser; installable PWA, discoverable organic-search landing pages, meaningful performance on ordinary laptops and phones. No watermark imposed by this site. Public launch must be usable on real documents and explain limitations.

## 2. Audiences and jobs to be done
- Students and professionals: combine, reorder, sign, compress and redact sensitive PDFs without uploading.
- Office administrators/accountants: scan/OCR, organize, secure, extract and batch transform local documents.
- Designers/creators: local image cropping, conversion, palette and social asset tools.
- Developers: JSON/CSV/text/encoding/security calculators, offline.
- Privacy-sensitive users: local processing, network transparency, easy wipe/reset and offline packs.

## 3. Goals and success measures
- P0 functions correct across desktop Chrome, Edge, Firefox and Safari. Core offline after essential assets are installed.
- Google/Bing can crawl individual working tool HTML; relevant content, titles, canonical and metadata correct; no indexing of unfinished tools.
- Privacy regression suite verifies no file/filename/extracted text transmission by core functionality. Clear policy on analytics and errors.
- Target good Core Web Vitals (75th percentile): LCP <=2.5s, INP <=200ms, CLS <=0.1 on public pages; benchmark against reference hardware, not claimed unmeasured.
- Usability: accessible keyboard, drag/drop and touch. Progress/cancel, understandable outputs and recoverable errors.
- Analytics only opt-in or privacy-preserving aggregate **without any document or filename content**, and only after privacy review.

## 4. Scope & phasing
**M0** foundations and gate spikes. **M1 / P0** PDF viewing (at least read-only), merge, split, reorder, rotate, extract/delete pages, images-to-PDF, PDF-to-images, watermark, page numbers, text extraction, file inspection. **M2 / P1** PDF Studio annotations, signatures, forms, metadata, secure redaction, encryption, real compression, OCR. **M3 / P1-P2** conversions by documented fidelity; size analysis, page layouts and batch mode. **M4 / P2** workflow builder; expanded image/developer/data/text tools. **M5 / P2-P3** remaining design/social/business/media, AI optional and online sharing explicitly segregated.

## 5. Primary user journeys
### Merge
Open `/pdf/merge/` from search or dashboard → select or drop 2+ PDFs → inspect detected file types/page counts → change document order → merge in worker → see progress (if measurable), cancel if supported → download result. No upload. Result retains pages and order. Protect original files. Validation for corrupt/protected files.

### PDF Studio
Open `/pdf/studio/` → choose local PDF → navigate virtualized thumbnails/pages → select tool → preview edits without altering originals → undo/redo where supported → save/download explicit export → reopen output to confirm. If encrypted, require password or give honest unsupported warning; no bypass.

### Offline
Install app/visit while connected → open Offline Manager → download pack(s) with integrity checks and storage estimates → disconnect → load previously cached tool routes and process a test PDF → missing pack prompts non-deceptively instead of crashing → online later for updates. State that caches can be evicted/deleted.

### Search user
Search result links to working `/pdf/rotate/` page with useful initial HTML and real tool; user finishes job without account, watermark, SEO interstitial or reupload. Content near tool is original, factual, concise and helpful.

## 6. Functional requirements
**FR-01** Tools have immutable IDs, category, route, supported input/output types, dependency pack, offline capability, engine, feature flag, fidelity level, privacy class, test evidence.
**FR-02** Input picker, drag/drop, paste where appropriate, file-signature validation, size/memory preview, safe error messages.
**FR-03** Engine initialization is shared and lazy; worker jobs are progress-reporting, cancellable where possible, bounded and cleanable.
**FR-04** Studio navigation supports thumbnails, zoom, search, pagination, multiple documents when supported, selection, state persistence only by opt-in.
**FR-05** Download outputs with readable names, correct MIME types, and no unwanted hidden processing or network calls.
**FR-06** Reliable offline use after install and required packs cached; explicit pack manager and eviction recovery.
**FR-07** UI provides system/light/dark mode and reduced motion; PDF display color mode is independent of app color mode.
**FR-08** Browser and locale variations handled; display support matrix, not blanket cross-browser promises.
**FR-09** Automatic sitemap, metadata and canonical generation exclusively for released useful pages.
**FR-10** No mandatory accounts, paywalls, or app-wide file history; explicit local save and deletion.
**FR-11** Error handling provides retry, cancellation, and meaningful recovery after worker crash/oom.
**FR-12** High-risk functions independently validated for semantic redaction, encryption and metadata removal.

## 7. Non-functional requirements
- Confidentiality: no document payload egress by default; no third-party runtime calls on private workflows.
- Integrity: preserve data and page structure wherever possible; warn before rasterizing or reducing fidelity.
- Availability: static CDN failure only affects first/uncached load; installed cached tools continue if storage retained.
- Resource governance: concurrency/buffer budget tailored to device; no unbounded canvases or eager model downloads.
- Maintainability: feature registry, typed interface, strict boundaries, reproducible tests, documented ADRs.
- Security: CSP, sanitized untrusted files and HTML/SVG, protocol/scheme restrictions, sandboxed renderers, dependency review.
- Accessibility: WCAG 2.2 AA target, keyboard/focus/touch; document canvas needs textual navigational affordances.

## 8. Explicit non-goals for initial launch
- Perfect Office conversion, native-like editing of arbitrary existing PDF text, cloud sync, cloud AI, real-time multi-user editing, protected-content restriction bypass, 500 tool pages, API backend, paid plans.

## 9. Release gate
A feature becomes `released` only if behavior, compatibility, security/privacy, visual/functional accessibility, offline behavior and relevant marketing copy are checked. `experimental` or `blocked` functions must not appear as completed indexable tools.
