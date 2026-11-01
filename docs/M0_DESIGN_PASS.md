# M0 reference-based design pass

Milestone: **M0 only**. Homepage, Merge PDF and shared navigation were redesigned
after owner feedback. Reference observations and source URLs are in
[DESIGN.md](../DESIGN.md). No new tools, dependencies or processing engines were
adopted; registry and ADR engine decisions remain unchanged. ADR 020 records a
validator configuration correction discovered during the design audit.

## Changes

The shell now has a persistent desktop workspace rail, an accessible mobile
navigation dialog, keyboard search, theme controls and larger typography. The
homepage has a functional file picker and two illustrated task tiles generated
from the existing registry. Paper illustrations are original decorative CSS.
Merge has a file ordering panel, actual page/file totals, indeterminate progress,
cancellation and a manual download card. Inputs and worker validation are
preserved. Compatibility limits remain available in a disclosure.

No fake counts, unavailable tools, remote fonts, telemetry, uploads, accounts or
document persistence were introduced. Studio remains experimental and noindex.

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm test`: passed; 68 unit/integration tests.
- `pnpm build`: passed, all six routes export as static HTML.
- Chrome + Windows Playwright WebKit: **53 passed, 7 skipped, 0 failed**.
  Final report after the CSP correction:
  `benchmarks/results/2026-11-01/design-v3-e2e.json`.
- Edge focused route, merge, recovery and design checks: **21 passed**.
  Raw report: `benchmarks/results/2026-11-01/design-v3-edge.json`.
- Browser coverage includes real PDF merge and downloaded output text, malformed
  input, ordering, cancellation, privacy interception, keyboard/focus behavior,
  route Axe scans, responsive layouts, offline merge and cache recovery.
  The seven WebKit skips are its Windows service-worker automation limitation.
- Mobile drawer navigation, Escape/focus restoration, native theme selection,
  keyboard search and delayed-worker cancellation have dedicated browser checks.
- Static export audit: passed; six unique route titles, largest asset 4,646,932
  bytes. Local Workers routing and CSP headers passed, including negative routes.

The initial design iteration exposed an Axe accessible-name mismatch in the
search shortcut and an ambiguous cancellation-test alert selector. The shortcut
was separated from the button name and the selector narrowed to the cancellation
message. The current full Chrome/WebKit and focused Edge runs pass without
retries, including the new CSP assertion during a real merge/download.

## Measurements and visual evidence

Export: 69 files, **8,359,541 bytes** (baseline 8,215,172; +144,369 bytes).
Initial route JavaScript gzip totals: home 194,739 bytes (+3,323), merge 231,874
bytes (+4,549). These are summed route assets, not measured network transfers.
Merge worker remains 436,184 bytes; PDFium WASM remains 4,646,932 bytes.
No new memory benchmark was run for this presentation change.

Lighthouse 13.6.0 desktop lab audit on the final localhost export: home and
merge both scored **100 performance / 100 accessibility / 100 best practices**.
LCP was approximately 0.3s, TBT 0ms and CLS 0 in this single local run. SEO was
63 on both because M0 deliberately blocks indexing; noindex remains intact.
Unused/legacy JavaScript and render-blocking/dependency-tree suggestions remain;
these scores are not production field measurements or a complete accessibility
audit. Raw summary: `benchmarks/results/2026-11-01/design-lighthouse.json`.
The prior Merge best-practices score was 96 because of the CSP probe; its
pre-fix result is retained separately. Error reporting was explicitly disabled.

Real Chrome screenshots were captured and visually inspected in eight states:
home desktop/mobile/dark; merge empty/selected/result/mobile/dark. Desktop
viewport: 1440×1000; mobile: 390×844; DPR 1. Full-page captures can exceed the
viewport height. Layout overflow checks passed at 360, 390, 768, 1024 and 1440px.
Capture metadata: `benchmarks/results/2026-11-01/design-ui.json`.
Images: `benchmarks/results/2026-11-01/screenshots/design/` (ignored artifacts).
Synthetic PDFs only; screenshots were not composited or edited.

Preview command: `pnpm exec wrangler dev --ip 127.0.0.1 --port 4185 --log-level error`
with Node 24 and `WRANGLER_SEND_METRICS=false`. Home:
<http://127.0.0.1:4185/>; merge: <http://127.0.0.1:4185/pdf/merge/>.
Restart the preview after a rebuild so Wrangler reloads the generated CSP hashes.

## Privacy audit and remaining gates

Current browser privacy/offline regressions passed on the measured paths.
Workers, integrity checks, static CSP and ephemeral document handling remain
unchanged. Zod's caught dynamic-code capability probe caused a real CSP violation
on Merge. The new browser assertion failed before the fix (`script-src: eval`);
the installed library's `jitless` option now disables that probe and dynamic
compilation before protocol schemas are constructed. Validation remains enabled
and CSP was not relaxed. See ADR 020 and `design-csp-before.json` /
`design-csp-probe.json` for the observed failure and corrected navigation probe.
Screenshot fixtures contain no real private data.

Registry statuses/support labels are unchanged: Merge implemented, Studio spike.
Local commits separate the CSP correction from the workspace redesign and its
evidence; no dependencies or lockfile changes were required.

This pass does not close M0's existing release gates: intermittent Studio final
page rendering, Firefox compositor startup failure, real Safari/Android/iOS
coverage, incomplete PDF fidelity corpus, 19 dependency notice entries and qpdf
source-to-WASM reproducibility. See [M0_STABILIZATION.md](M0_STABILIZATION.md)
and [M0_REPORT.md](M0_REPORT.md). No security tools or M1 work was started.

Next action: owner reviews the local visual direction; technical gate work
continues only within M0. No remote push or deployment is part of this pass.
