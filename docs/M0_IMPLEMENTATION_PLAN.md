# M0 implementation plan

Scope: `prompts/01_START_CODEX.md`; stop at the G0–G3 review. No M1 tools,
production deployment, domain, account system, telemetry or security-tool UI.

1. Preserve the supplied specifications in Git. Create a pinned pnpm workspace,
   strict TypeScript, lint/format/unit/browser checks, and static Next routes.
   Impact: root configuration, `apps/web`, seven specified `packages`.
2. Prove one private worker round-trip, then complete merge: validation, page
   counts, ordering, cancellation, safe errors, download and cleanup. Use a
   shared registry and protocol. Impact: processing-core, pdf-engine, UI, tests.
3. Add an explicitly experimental, noindex EmbedPDF stable-v2 viewer. Generate
   synthetic, hashed fixtures. Run PDFium/PDF.js comparative rendering in a
   separate benchmark build; PDF.js is never a shipped fallback.
4. Audit a pinned qpdf WASM candidate and execute encryption/decryption/reopen
   tests with an independent native verifier. A failed feasibility or provenance
   gate leaves encryption blocked. Impact: benchmark scripts, evidence and ADR.
5. Generate content-addressed local packs, integrity-check installation, and
   test offline cold install, reload, deep links, cancellation and eviction.
   Impact: offline-manager, build scripts, Offline page, service worker tests.
6. Execute frozen install, lint, typecheck, Vitest, export, Playwright, privacy,
   accessibility, independent PDF verification, benchmark and local Cloudflare
   routing checks. Record actual outcomes, sizes, raw runs and browser gaps.
   Update registry/catalog, STATUS, support matrix, ADRs and M0 report.

Commit boundaries: supplied specification; foundation and worker merge;
viewer/feasibility/benchmark evidence; offline/privacy verification and gate
report. Each implementation commit follows its applicable checks. The private
GitHub repository is created first; these instructions authorize the local
commit set, not a production deployment.

Design: retain the supplied semantic tokens (adjust contrast when measured),
local Geist, Radix where a primitive is useful, Lucide, minimal motion. Only
working M0 functionality is discoverable in navigation. No guessed canonical
origin; M0 pages remain noindex until public release review.

Risks to test: document egress, active PDF content, memory amplification,
cancel races, output URL lifetime, stale service-worker versions, partial or
evicted packs, renderer/font assets, invalid/encrypted input and false 404s.

Evidence must distinguish local browser emulation from physical devices and
Cloudflare local runtime from deployed service behavior. Unmeasured is not zero.
