# Copy this into Codex at the repo root

Build **Kitolune** (not a PDF-only brand). Read `AGENTS.md`, `README.md`, `docs/BRAND_IDENTITY.md`, `docs/CODEX_START_HERE.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/ENGINE_DECISIONS.md`, `docs/OFFLINE_PWA.md`, `docs/TESTING_QA.md`, and the other referenced documents before coding. This repository initially contains architecture specifications, not application code.

Your task is **Milestone M0 only**. Build the smallest production-quality vertical slice: pnpm monorepo, Next.js App Router static export, React/TypeScript/Tailwind UI shell, typed tool registry, private Web Worker job runner, real merge PDF tool, candidate EmbedPDF stable-v2 PDF Studio viewer spike, PDF.js benchmark comparison, qpdf WASM feasibility spike, PWA offline shell, privacy test harness and accurate prerendered routes. Use design tokens in docs. Keep Cloudflare static-compatible; no runtime server.

Treat the research decisions as hypotheses until validated by running a representative PDF corpus. Do not falsely mark qpdf WASM, compression, secure redaction, Office converters or all 500 tools complete. Do not publish placeholder/SEO-only tool pages. Respect no-upload privacy invariant. Do not add cloud AI, account auth, external telemetry or AGPL packages. If a constraint cannot be met, record an ADR with facts and stop that feature rather than hiding a workaround.

Produce a concise implementation plan, execute the work in logically separated commits, run and report lint/typecheck/unit/e2e/build + actual browser offline tests. Include a benchmark/results report and a table of findings versus acceptance gates G0/G1/G2/G3. At completion stop and summarize the recommendation for M1; do not continue expansion without owner's approval.
