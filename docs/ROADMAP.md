# Roadmap and Execution Work Breakdown

## PDF catalogue before PDF Studio

The owner asked to complete the PDF tools before refining PDF Studio. Use the
PDF registry and `data/tool_verification.json` to track each capability. Tools
that share the same operation should share a route when callers can achieve the
same result without a duplicate page.

1. Complete scan, OCR, page ordering, splitting, and inspection with the
   existing workers. Verify real downloads and offline behavior before
   recording tool completion.
2. Verify visual exports, attachment extraction, and Office conversions.
   Establish document fidelity, supported formats, and license provenance
   for any new engine before adoption.
3. Complete document security operations after independent output inspection
   proves their guarantees. Keep insecure or unverified operations out of the
   live tool catalogue. Follow the relevant ADRs for qpdf and redaction.
4. Integrate the verified operations into PDF Studio. Verify the open, edit,
   undo, save, and reopen flow with real documents, including mobile layout,
   keyboard controls, cancellation, and preservation of the original PDF.

Current owner-authorized expansion checkpoint (2026-11-04): the local PDF
[workflow builder](WORKFLOW_ENGINE.md) is implemented over nine existing tools.
Two experimental [semantic AI tools](LOCAL_AI_TOOLS.md) pass local browser checks
with an optional on-device model pack. The first generative candidate failed
factual quality checks; summary/chat remain unavailable. Screenshot Studio has an implemented
[local editor checkpoint](SCREENSHOT_STUDIO.md); advanced composition remains. Continue in
bounded verified batches under TOOL_EXPANSION_PLAN; this does not close earlier
release gates or complete the remaining catalogue.

## Milestone structure

2026-11-06 business checkpoint: 17 calculators, a UTM builder and ten document
designers have local output, privacy, accessibility and offline checks in
Chromium/Windows WebKit. QR/contact/barcode and signature extraction add four
implemented capabilities. Delivery notes and timesheets add two owner tools.
Tax split adds a verified generic allocation calculator.
Three reference capabilities and two additional owner
backlog tools remain; full business scope is 40 named targets. See
[BUSINESS_TOOLS](BUSINESS_TOOLS.md); this does not complete M5 or the AI request.

**M0 / Gate G0–G3 — Foundation + spikes**
- pnpm monorepo, Next static export, UI tokens, registry schema, state and worker/job contracts, offline PWA skeleton, privacy harness.
- Working `/pdf/merge/` vertical slice; benchmark PDFium vs PDF.js; qpdf WASM proof; static route and offline smoke. No broad feature coding until results documented.
- Output: reproducible reports, ADRs, foundation tests, first working tool.
- Active checkpoint: [extended fidelity fixes](M0_EXTENDED_FIDELITY.md)
  verified locally after font/form, startup and cancellation fixes. Follow the
  [remaining-work tracker](M0_COMPLETION_TRACKER.md); broader rendering/support,
  notice and qpdf gates still precede M1.

**M1 / P0 — Complete essential PDF**
- Local development active after owner steering to deliver working tools:
  [Split PDF](M1_SPLIT_PDF.md), [Rotate PDF](M1_ROTATE_PDF.md), the
  [page tools](M1_PAGE_TOOLS.md), [PDF to images and text extraction](M1_EXPORT.md),
  and [crop and resize](M1_GEOMETRY.md) are implemented. M0 release gaps remain
  tracked; no public release or sensitive-tool approval is inferred. OCR,
  encryption, unlock, and redaction stay unpublished.
- Viewer + page thumbnail virtualization, merge/split/rotate/reorder/extract/delete/duplicate/reverse, PDF↔images, watermark, page numbers, text extraction, metadata viewer.
- Implement shared shell, preferences, downloads, local progress, mobile responsive interactions.
- Deliver unique indexable pages only for verified tools, first ten real guides, public privacy architecture.
- Exit: all released tools offline verified, no data egress, independently tested outputs.

**M2 / P1 — PDF Studio and trust-critical tools**
- Annotations, signatures (visual only), forms, thumbnails, UI history; evaluate secure redaction; test qpdf-backed encryption/unlock/structural changes and remove metadata.
- Compression stage A lossless then gated stage B lossy with image-aware engine; OCR language pack + searchable output.
- Exit: sensitive tools independently validated or excluded from release; no fake security claims.

**M3 / P1-P2 — Conversions, scan, analysis**
- Text/Markdown/HTML/CSV conversions, scanning and deskew, size analyzer, comparison, advanced page layout. Office conversion remains gate-driven and labeled best-effort if released.
- Exit: support matrix, visual diff/regression on representative corpus, documented unsupported cases.

**M4 / P2 — Shared utility ecosystem**
- Images, developer, data, text, files, design/security utility modules in batches: 5–15 coherent tools per PR, each with one shared engine and true page value.
- Local workflow runner first, React Flow graph editor second; no HTTP nodes.
- Exit: registry and SEO generated correctly; all tools real, offline pack support.

**M5 / P2-P3 — Media, business, advanced AI, online extras**
- Opt-in large media engine packs; calculators and local business templates; optional local on-device AI with memory/download warnings; online P2P isolated behind separate network consent and architecture.
- Exit: independent policy/license/UX review per area.

## Workstream and ownership contracts
Each milestone comprises: `design -> implementation -> test evidence -> benchmark -> privacy review -> SEO/editorial -> release`. Codex can work on parallel independent tool families only after interface and engine contracts are stable. Avoid multiple agents editing the same module concurrently without coordination.

## Feature priority rule
Priority order from user demand plus feasibility/security: P0 PDF essential, P1 trustworthy advanced PDF and top utilities, P2 wide backlog, P3 high-cost/uncertain AI/Office/collaboration. `data/tool_catalog.csv` is initial queue, updated after spike results.

## Release management
Staging through Cloudflare static assets, per-tool feature flags, manual approval, progressive launch. Rollback to previous static build on validation failure. Publish changelog and candid limitations. Configure CI on PR with no secrets; production credentials managed in Cloudflare after review.

## Document updates
Update `ADR_LOG.md` when engineering results change a choice; update catalog status only when tests executed; preserve provenance. Sources checked 2026-11-01; review upstream docs before implementing later milestones.
