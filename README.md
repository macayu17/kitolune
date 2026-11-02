# Kitolune — Codex Handoff

**Status:** M0 foundation/spikes plus local M1 split, rotate, and page tools; release gates remain open. Read [the current status](docs/STATUS.md) and [page tools](docs/M1_PAGE_TOOLS.md) before continuing. **Research freeze:** 2026-11-01. **Product name:** **Kitolune** (selected by project owner, 2026-11-01; domain and trademark clearance pending).

## Run the M0 foundation

Use Node 24 (verified with 24.16.0) and pnpm 11.22.0. Versions are pinned in the
lockfile; the system Node setting need not change. In Windows PowerShell:

```powershell
$env:Path = 'D:\nvm\v24.16.0;' + $env:Path # if this is your local Node installation
pnpm install --frozen-lockfile
pnpm build
pnpm dev
```

`pnpm dev` rebuilds the static export and serves it with local Wrangler on port
4183, including offline assets and response headers. Source changes need a
rebuild; this command does not provide Next hot reload. No Cloudflare account or
deployment is required. Core processing stays in the browser.

Stop a running preview before rebuilding, then restart it after the build.
Wrangler can retain the previous static-asset index across a separate build;
newly generated JavaScript files may otherwise return 404 despite existing on
disk, leaving a lazy-loaded tool unavailable.

```powershell
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:export
pnpm check:licenses
pnpm check:routing
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
```

The E2E configuration also includes installed Chrome and Edge channels. Install
those browsers separately where absent. This machine's test run used a local
`PLAYWRIGHT_BROWSERS_PATH`; see the report. Firefox currently crashes before
navigation on this host; WebKit lacks worker canvas and service-worker test
support here. These are recorded gaps, not skipped release requirements.

License scans write timestamped report directories by default. For a named run,
use `pnpm check:licenses benchmarks/results/2026-11-02`. Reviewed supplemental
notices are bound to exact versions and text hashes in
`data/dependency_notices.json`; their provenance and remaining release blockers
are documented in `docs/M0_NOTICE_PROVENANCE.md`.

`python scripts/verify-release-notices.py benchmarks/results/my-run/notices`
collects the pinned release/archive/source proofs used for ten further notices.
This developer-only command fetches public sources; builds use retained local
text. Registry provenance claims are inspected, not independently signature-verified.
See `docs/M0_RELEASE_NOTICES.md` for scope and the six remaining notice cases.

`pnpm bench`, `pnpm spike:qpdf`, `node scripts/merge-limits.mjs` and
`python scripts/verify-rendering.py` reproduce the isolated engine/output checks.
The independent checks need native Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`),
Python with Pillow, and psutil for process-memory sampling. All fixtures are
synthetic. Heavy benchmark files and screenshots are generated locally and
excluded from Git. Formatting preserves the original research documents.

The viewer benchmark now writes a fresh timestamped directory by default. To
pair a named run with its independent raster check, use
`node scripts/benchmark-viewers.mjs benchmarks/results/my-run/viewers` followed by
`python scripts/verify-rendering.py benchmarks/results/my-run/viewers`.
`node scripts/render-fidelity.mjs` checks embedded Unicode fonts, populated
forms, rotated/cropped pages, existing annotations and a 100-page image-only
scan. See [M0_EXTENDED_FIDELITY.md](docs/M0_EXTENDED_FIDELITY.md) for measured
coverage and the inherited Python prerequisites.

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
