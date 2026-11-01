# Kitolune — Codex — Start Here (first task)

## Goal
Create a clean production-grade monorepo foundation and **three technical spikes**, not an entire tool catalog. Use `AGENTS.md` as the instruction root.

## Initial task — deliverables
1. Set up `pnpm` workspace with `apps/web` and packages `ui`, `tool-registry`, `processing-core`, `pdf-engine`, `local-storage`, `offline-manager`, `testing-fixtures` (empty package shells acceptable except the vertical slice).
2. Use Next.js App Router static export, React + TypeScript (strict), Tailwind CSS 4, accessible UI primitives, a local font, Vitest and Playwright. Implement homepage, `/pdf/merge/` working page, `/pdf/studio/` controlled experimental viewer, `/privacy/`, `/offline/`, and `/404` with a coherent design shell. Domain and brand are placeholders in centralized config.
3. Build typed `ToolDefinition` registry, `JobRequest/Progress/Result/Error`, lazy worker loader, abort protocol, output URL cleanup. P0 `merge-pdf` is complete end-to-end; viewer spike uses EmbedPDF **stable v2**, pin after testing.
4. Recreate the precise three PDFium vs PDF.js benchmark fixtures from `benchmarks/BENCHMARK_PROTOCOL.md` (cannot report winner without executing). Capture first-render latency, scroll/frame work, memory (where available), sizes and correctness. PDF.js is benchmark-only at this stage.
5. Produce a reproducible **qpdf WASM feasibility spike**: compile or use audited, pinned distribution, decrypt/encrypt/reopen test using an independent verifier. If it fails, document failure and mark encryption blocked, not implemented.
6. Implement offline shell and the *merge* tool pack, verify cold install + offline reload and deep-link access after installation; ensure no runtime CDNs.
7. Implement a privacy regression test that traps `fetch`, XHR, WebSocket, sendBeacon, form submit and service-worker outbound requests where possible. Test using unique synthetic content markers; scrutinize false negatives from browser internals.
8. Check the static-export HTML output and Cloudflare Workers Static Assets routing compatibility. Avoid deploying production or setting a real domain without owner approval.
9. Open a PR/commit set with a summary of measured results, cross-browser gaps and decision recommendations. Update `docs/ADR_LOG.md` and `data/tool_catalog.csv` status for working tools.

## Hard stop / approval gate
At completion of the initial task, **stop before writing complex editor or 500-tool expansion**. The owner should see G0/G1/G2/G3 results: rendering, PDF correctness, qpdf availability, and offline behavior. Any failed gate gets a clear mitigation ADR, not a workaround hidden in production.

## Acceptance
- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e` are documented and pass, or failures are explicitly called out with root cause.
- Export has real `/pdf/merge/` HTML, metadata and a proper 404; no server-only APIs.
- Merge works from file picker/drag-drop, order can change, result downloads, downloaded result independently validates.
- Tests prove local network behavior, offline reload and safe UX for invalid inputs.
- Tests are run; do not claim any simulated/test-only results as observed metrics.

## Start prompt
See `prompts/01_START_CODEX.md`; paste into Codex at the root of the new repository containing this package.
