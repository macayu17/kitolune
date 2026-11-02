# M0 implementation and gate report — 2026-11-01

The [release-notice follow-up](M0_RELEASE_NOTICES.md) reduces unresolved notices
from 16 to 6 using exact-version archive/installed/source checks. 13 notices are
now retained; six review flags remain. 81 unit tests and 32 affected browser
checks pass, including full notice delivery offline. G0 stays open.

The [waiting-update follow-up](M0_OFFLINE_UPDATE.md) adds a ready notice and
proves the natural two-tab transition, including different engine-pack URLs and
offline reopening. Full suite: 104 passes / 13 capability skips. One-click
activation remains incomplete; old tabs are not forcibly reloaded or upgraded.

The [offline rollback follow-up](M0_OFFLINE_UPDATE.md) fixes failed updates
deleting caches still needed by the active app. 81 unit tests, 12 affected
browser cases and two real-browser lifecycle probes pass. Successful update
and stale-tab requirements remain open.

The [merge-preview handoff](M0_MERGE_PREVIEW_HANDOFF.md) preserves Grok's work
and fixes reproduced stale-image, startup, interaction and cleanup failures.
Current verification: 79 unit tests, 100 browser passes / 11 capability skips,
unchanged engine pack and measured repeated preview/clear cycles.

The [qpdf rebuild follow-up](M0_QPDF_REBUILD.md) resolves the source-build
feasibility blocker with two byte-identical rebuilds and fresh runtime/Poppler
verification. Historical failures below remain preserved; production security
features are still excluded pending wider verification.

The [extended fidelity follow-up](M0_EXTENDED_FIDELITY.md) covers 116 pages,
repairs missing annotations and empty-page text decoding, and records 2,784
passing independent visual regions plus 95 browser passes/10 capability skips.
The owner’s remaining-work goal is active; wider support/provenance gates remain.

The [font/form fidelity follow-up](M0_FONT_FORM_FIDELITY.md) reproduces and fixes
missing populated form appearances. All 240 independent visual regions and 90
browser cases pass (9 capability skips); broader G1 coverage remains open.

The [Studio cancellation follow-up](M0_STUDIO_CANCELLATION.md) fixes a reproduced
ignored abort request and records current browser/output/offline regressions.
It does not establish the historical blank-page failure's cause or close M0.

Follow-up: [M0_STABILIZATION.md](M0_STABILIZATION.md) records further tests,
the Firefox compositor diagnosis and notice review reduced to 19 entries.
Original failed-suite results below remain historical evidence.

The [2026-11-02 notice follow-up](M0_NOTICE_PROVENANCE.md) retains one verified
browser dependency notice, leaving 18 unresolved, and records 14 passing Chrome
processing/privacy/offline checks. Earlier counts below are historical snapshots.

The [next exact-version notice batch](M0_NOTICE_BATCH.md) retains two more source
notices, leaving 16 unresolved. It does not close the public-release gate.

## Milestone

M0 only: `prompts/01_START_CODEX.md` and `CODEX_START_HERE.md`. Implementation
is in `F:\kitolune`, branch `m0/foundation`. The private repository is
<https://github.com/macayu17/kitolune>; code has not been pushed or deployed.
The owner's Cursor work is preserved in `a6d6b9b`. Its Kitolune writer and
descendants were stopped with permission; unrelated workspace agents were left
running. An isolated worktree was used before reconciling the tested source.

## Changes

- Pinned pnpm monorepo, strict TypeScript, ESLint, Prettier, Vitest and Playwright;
  static Next App Router export, local Geist, supplied semantic tokens and typed
  registry. Dedicated HTML: home, merge, experimental Studio, privacy, offline,
  and real 404. No domain/canonical/sitemap or indexable placeholder pages.
- Real private-worker merge: picker/drop, signature/structure/limit checks,
  page counts, file ordering, progress, abort/dispose/timeout, manual download,
  confirmed clearing and output URL cleanup. Original buffers remain unchanged.
- EmbedPDF 2.15.1 viewer spike with PDFium in a network-disabled worker. Local
  verified WASM, virtualized pages, zoom and search. Missing capabilities fail
  visibly. PDF.js 6.4.299 is isolated to tests/benchmarks.
- SHA-256-verified, content-addressed shell/merge/Studio assets; opt-in Studio
  pack; cancellation, quota/corruption/eviction recovery. Waiting service-worker
  updates preserve existing clients. Static CSP hashes, denied worker network,
  local fonts and no telemetry/account/backend.
- qpdf WASM spike and independent PDF verification; synthetic, hashed benchmark
  fixtures; SBOM, license notices, static routing/export audits and evidence.

## Tests run and outcomes

Commands ran with Node 24.16.0 and pnpm 11.22.0 in PowerShell. The system Node
installation was left unchanged. Playwright used
`PLAYWRIGHT_BROWSERS_PATH=F:\kitolune-m0\.bench\browsers`; browser setup binaries
are local test infrastructure, not application dependencies.

| Command / check | Outcome |
|---|---|
| `pnpm install --frozen-lockfile` | Passed in the reconciled workspace |
| `pnpm format:check` | Passed for source/config; supplied research formatting preserved |
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed, all eight workspace packages plus root tests |
| `pnpm test` | 65 tests passed, 10 files |
| `pnpm build` | Passed; six static public HTML routes including 404 |
| `pnpm check:export` | Passed: unique metadata/H1, noindex, no canonical, no PDF.js, no external resource tags, asset limits |
| `pnpm check:routing` | Passed local Workers Static Assets: 200, slash 307, real 404, CSP and JS/WASM MIME |
| `pnpm check:licenses` | 330 packages scanned; no AGPL/GPL; SBOM and notices generated |
| `pnpm audit --prod --json` | Zero reported advisories at execution time |
| Four-project Playwright suite | 99 passed, 7 WebKit support skips, 2 failed; raw `e2e.json` retained |
| Focused rerun after input-readiness correction | All 9 passed across Chromium/Chrome/Edge: offline merge, installed Studio offline render, 250-page scroll; raw `e2e-focused.json` |
| Offline home-picker handoff | 4 passed; Chromium/Chrome/Edge disconnected, WebKit online; raw `e2e-handoff.json` |
| Final-export smoke checks | 3 Chrome offline/handoff tests passed; refreshed UI had no console errors and retained its theme after reload |
| Firefox Playwright run | Failed before application navigation: all 25 then-existing tests hit `browserContext.newPage: Target crashed`; standalone blank page reproduced |
| `pnpm bench` | Raw three-cold/five-warm renderer measurements; see benchmark report |
| `python scripts/verify-rendering.py` | Six representative comparisons against independent Poppler |
| `pnpm spike:qpdf` | Browser online/offline AES-256, wrong password, malformed input, cancellation and independent Poppler checks passed; source rebuild blocked |
| `node scripts/merge-limits.mjs` | Near-limit merge passed native Poppler page/text checks; sampled process memory recorded |

`pnpm test:e2e` includes Firefox and cannot be called green on this host. The
four runnable projects are Chromium, installed Chrome, installed Edge and
Windows WebKit. The WebKit capability branches test honest failure messages,
not PDF rendering. Its service-worker-dependent skips are support gaps.

The browser harness exercises picker/drop, reordered downloaded content,
invalid/encrypted input, home-to-merge handoff, worker denial, URL cleanup,
fresh online installation followed by disconnected reload/deep links/merge,
optional Studio installation/offline rendering, corrupt/evicted/quota-failed
packs, true 404s, Axe, keyboard controls and a 360px reduced-motion layout.
Disconnection uses Playwright's browser-context network setting; physical device
installation, OS network disconnection/proxy capture and screen-reader review
were not performed.

The full-run Chrome offline failure selected a file before the input became
enabled; the final snapshot showed the initial "Choose a PDF" state. Waiting
for the existing enabled control fixed this harness error. The Chromium stress
failure reached "Page 250 of 250" without rendering that page's image. It passed
the focused rerun, but no product fix established a root cause. That intermittent
rendering failure remains an open G1 concern. Local traces and snapshots are
retained under the ignored `artifacts/` directory; the JSON report retains errors.

## Performance and size measurements

Raw evidence: `benchmarks/results/2026-11-01/`. Hardware: Ryzen 5 4600H,
16,495,681,536 bytes RAM, Windows 10.0.26300 x64; Balanced power plan.
AC/thermal state and unrelated desktop activity were not controlled.

- Current asset and route gzip measurements are in `export.json`. The export is
  8,215,172 bytes including the dependency notice inventory; largest asset is
  the 4,646,932-byte PDFium WASM, below Cloudflare's 25 MiB file limit.
- Offline shell is 2,723,350 bytes across 62 assets, including license texts.
  Merge worker is 436,184 bytes. Optional Studio pack is 5,026,014 bytes. The
  shell downloads neither the PDFium WASM nor the Studio worker automatically.
- Initial HTML-referenced JS measured 191,416 gzip bytes on home and 227,325 on
  merge. Merge exceeds the provisional 150–200 KB target. These sums are local
  file gzip measurements, not measured HTTP transfer size or Core Web Vitals.
- A 66,936,702-byte input (two 33,468,351-byte synthetic image PDFs) merged to
  66,935,148 bytes in 367.7 ms after 231.2 ms inspection/transfer on installed
  Chrome 156.0.8078.74. Poppler read two pages and both text markers. This is one
  observed run, not a throughput promise.
- Sampled aggregate descendant Chrome RSS peaked at 841,129,984 bytes. Shared
  pages may be counted in multiple processes; this is not a private-memory bound.
  Main-thread JS heap changed from 4,219,337 to 72,580,326 bytes. WASM/GPU totals
  and low-memory/mobile behavior are not established.
- Renderer raw runs distinguish initialization, first render, zoom, serial page
  navigation, frame intervals, long tasks and ten open/close cycles. Fresh
  contexts with HTTP no-store are not cold OS caches. Small-sample p95 is an
  estimate. Representative raster checks do not establish full document fidelity.

## Privacy audit

Processing-worker network APIs are replaced by immutable throwing functions.
Workers execute only bundled, integrity-checked code; Studio's remote-document
fetcher is disabled. The service worker permits only enumerated same-origin
public GET assets, stripping credentials, referrers, bodies and caller headers.
Next navigation queries are normalized before public asset fetching.

The browser tests record requests, headers and bodies and trap page fetch, XHR,
WebSocket, EventSource, Beacon and form submit before application scripts run.
Unique synthetic filenames/text are checked in clear, URI, base64 and hex forms.
Positive controls prove the hooks can detect deliberate calls; a real processing
worker denies a canary request and immutable API descriptors are checked.
Chromium service-worker evaluation independently rejects foreign URLs,
content-bearing queries and POST bodies. No unexpected external requests or
document sentinels were observed during normal tested operations.

Limits: context routing does not intercept every service-worker/browser-internal
request; page monkey-patches cannot prove absence of every encoded/covert
channel. Worker inspection and offline execution supplement those hooks. Browser
extensions, compromised browser/OS, host IP/static-asset logs, malicious future
dependency changes and OS-level traffic capture are outside this proof. The
application stores preferences and public engine assets, not document bytes or
document metadata. No real private fixtures were used.

## Gate findings and known limitations

| Gate | Finding | Evidence / mitigation |
|---|---|---|
| G0 architecture | Architecture checks pass; notice review open | Static export, typed registry, private workers, CSP, noindex, lockfile/SBOM, threat boundaries and routing checks passed. Twenty-one dependency packages lack a root license file; resolve their applicable notices before public release. No deployment claimed. |
| G1 viewer | **Partial / failed promotion gate** | Three required benchmark fixtures executed; basic viewer works. Rapid 250-page scroll can leave the final image missing. Windows WebKit lacks worker canvas; Firefox crashes before navigation. Full Unicode/embedded-font/forms/annotations/scans and physical device corpus incomplete. Keep Studio `spike`; do not select a universal renderer winner. |
| G2 security engine | **Blocked** | Synthetic AES-256 runtime and independent verifier passed, but Docker/Emscripten source rebuild and wider security corpus remain unavailable. Redaction not implemented. Encryption/unlock/security tools excluded. |
| G3 offline | Pass on measured Chromium-family paths; matrix incomplete | Cold installation, disconnected deep-link reload/merge/download and installed Studio rendering plus integrity/eviction/quota recovery tested. WebKit service workers unavailable in this port; Firefox and real devices unverified. |

Other limits: whole-document page assembly does not preserve document-level
bookmarks, form workflows, attachments or digital signature validity as a complete
workspace. Studio has no selection/copy layer or editing. Native qpdf is absent;
Poppler is the independent verifier. No reproducible source-to-WASM proof,
security/fuzz audit, CWV field data, production routing, deployment rollback,
real Safari, Android/iOS or manual screen-reader verification is claimed.

The license scan flags Axe/MPL (test), Lightning CSS/MPL (build), sharp native
Apache/LGPL (build-only in static export) and caniuse-lite/CC-BY (build). None is
a selected browser PDF engine. License metadata scanning is not legal clearance;
review retained notices and the SBOM before public release. `license-review.json`
lists all six review flags and 21 packages without a root license file. Most are
build/test dependencies, but the list includes `react-remove-scroll-bar`; do not
treat generated notices as a completed public-release license review.

## Registry and ADR updates

Runtime: merge `implemented`, Studio `spike`, encryption `blocked`; no released
or indexable entries. CSV/JSON catalog: exactly those three rows plus offline
manager `implemented` changed; 418 backlog rows retained. ADRs 015–018 record
worker initialization, verified offline assets, qpdf blocking and measured
browser support. STATUS, SUPPORT_MATRIX, README and historical handoff updated.

## Next action

Stop at M0. Owner review should decide whether to accept the limited viewer
candidate for further investigation. Before promoting it, reproduce/fix the
rapid-scroll blank-page case, repair the Firefox test environment, validate real
Safari/mobile and expand fidelity coverage. Rebuild qpdf from its pinned source
in a working Emscripten environment before any security-feature proposal. M1
implementation, remote pushes and production deployment were not started.
