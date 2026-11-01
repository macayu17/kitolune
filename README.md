# Kitolune — Codex Handoff

**Status:** implementation specification, not a finished codebase. **Research freeze:** 2026-11-01. **Product name:** **Kitolune** (selected by project owner, 2026-11-01; domain and trademark clearance pending). **Audience:** Codex, engineering collaborators, and the project owner.

## Brand
**Public-facing name:** Kitolune. **Provisional tagline:** *Your private digital toolkit.* The name applies to the PDF workspace and all utility categories; do not use PDF-only branding. The exact domain remains undecided. See `docs/BRAND_IDENTITY.md`.

## Mission
Build a public, fast, minimal, accessible, SEO-discoverable web platform for PDF operations and other daily-use utilities. All private document processing runs on the device, remains available offline *after required application and tool assets are installed*, and never uploads private file bytes or derived content by default. The project must be a real usable product, not a demo, mockup, or programmatic SEO farm.

## Decisions (subject to measured integration gates)
- Next.js App Router + React + TypeScript; **`output: 'export'`** for static HTML and zero application server dependency.
- Tailwind CSS 4; accessible Radix primitives; restrained shadcn/ui usage; locally hosted font and Lucide icons.
- PDF Studio candidate: **EmbedPDF stable v2 with PDFium WASM**. Page assembly: **pdf-lib**. Security and structure: **qpdf compiled to WASM**, *not presumed production-ready until the exact build passes Gate G2*.
- Execution through worker-isolated, cancellable jobs; IndexedDB for preferences/job metadata; opt-in OPFS for larger local artifacts; service-worker precache + explicit offline packs.
- Cloudflare **Workers Static Assets** for statically exported site; **R2 optional for large public binary assets only**. No user-file storage.
- Dedicated indexable route only when the tool works, the page is useful, and the verification checklist passes. All claims must be tested.

## Start here, in order
1. **`AGENTS.md`** — binding instructions for Codex; read before writing code.
2. **`docs/CODEX_START_HERE.md`** — initial assignment and exact stopping point.
3. `docs/PRD.md`, `docs/BRAND_IDENTITY.md` and `docs/FEATURE_SPEC.md` — user needs, behavior and acceptance criteria.
4. `docs/ARCHITECTURE.md`, `docs/TECH_STACK.md`, `docs/ENGINE_DECISIONS.md`, `docs/PRIVACY_SECURITY.md`, `docs/OFFLINE_PWA.md` — technical constraints.
5. `docs/DESIGN_SYSTEM.md`, `docs/SEO_CONTENT.md`, `docs/TESTING_QA.md`, `docs/PERFORMANCE.md` — quality gates.
6. `docs/ROADMAP.md`, `docs/ADR_LOG.md`, `docs/COMPETITOR_AUDIT.md`, `docs/RESEARCH_SOURCES.md` — execution sequence, disputed choices and sources.
7. `data/tool_catalog.csv`, `data/competitor_observations.csv` — machine-readable backlog and provenance. **Not all catalog tools are in the initial release.**
8. `prompts/` — ready-to-paste Codex phase prompts.

## Folder index
- `docs/` — brand, product, architecture, design, security, SEO, testing, offline, release, conversion, accessibility, workflow and source documents.
- `data/` — initial normalized tool catalog and observed competitor routes (not independent verification that every competitor tool works).
- `benchmarks/` — fixture matrix and benchmark protocol.
- `templates/` — acceptance and ADR templates.
- `prompts/` — staged Codex prompts.

## What Codex must NOT do
- Do not build a backend, a cloud upload pipeline, authentication, subscriptions, or cloud AI without a new approved ADR.
- Do not install AGPL/other strong-copyleft engines by default or silently use unreviewed browser CDN scripts.
- Do not implement a dark PDF viewer using a CSS filter and call it semantic, artifact-preserving recoloring.
- Do not implement black-rectangle-over-text as secure redaction.
- Do not claim lossless universal compression, exact Office fidelity, unlimited file size, 100% security, or zero bandwidth cost.
- Do not publish unfinished/duplicate/fake tool landing pages to search engines.

## Definition of ready to ship
- Gate G0 architecture and threat boundaries; G1 viewer/render benchmarks; G2 structural encryption/redaction validation; G3 offline/disconnected tests; G4 SEO crawlability and metadata; G5 accessibility/performance/security; G6 production deployment + rollback.
- Only **P0** and independently verified P1 tools may ship at first; the rest stay disabled/invisible or on a clearly non-indexable roadmap.

## Important reality check
A static site and private processing do not mean the site makes zero requests: the app still downloads its code/assets and optional packs when online. An installed PWA may lose cached assets because of browser data deletion or eviction. Full Office fidelity and some advanced document features cannot yet be guaranteed. This package documents empirical validation that must happen before marking any such feature `verified`.

## Source pointers
`docs/RESEARCH_SOURCES.md` links official Next.js/Cloudflare/Google/EmbedPDF/pdf-lib/qpdf/MDN/Tesseract documentation and reference websites. Documentation here is an implementation plan; citations do not substitute for integration benchmarks.
