# M0 merge-preview handoff — 2026-11-02

## Changes

Preserved Grok's merge layout, thumbnails, selected-document/result preview,
navigation and zoom after the owner confirmed the other agent was stopped.
No new tools or dependencies. Earlier UI-freeze wording describes the previous
checkpoint; existing owner changes are retained without another redesign.

The built baseline reproduced a previous document's image under the next
filename, file rows collapsing beneath other controls, and an indefinite
preparation state after missing engine assets. Preview state now belongs to
the selected source; obsolete URLs disappear immediately. A finite unavailable
state permits core merge/download without the optional renderer. File rows
remain reachable by scrolling; native buttons and an explicit zoom label
preserve accessibility. Zoom changes actual image width.

Guard worker startup ownership, abort renders, revoke failed startup URLs and
avoid close requests to terminated workers. Unreadable files fail finitely.
Clear releases the engine. Previews use the same verified Studio/PDFium pack,
with forms and existing annotations enabled. Rendering is serialized, capped
at forty 960-pixel pages with 144-pixel file thumbnails. Registry limitations
describe the cap, canvas requirement and optional offline Studio pack. Status
and M0 gates are unchanged; this is read-only preview, not M1 editing.

## Tests and measurements

Evidence: `benchmarks/results/2026-11-02/merge-preview-handoff/`.

- Lint, typecheck and unit tests pass: **79 tests**, including seven meaningful
  startup/abort/disposal/read-failure cases. Initial four regressions failed
  against the inherited code before fixes.
- Build, static export and Cloudflare routing checks pass.
- Full Chrome/Edge/WebKit Playwright run: **100 passed, 11 capability skips,
  zero failures/flakes** (`full-browser.json`). Includes privacy interception,
  offline packs/reload, accessibility, output read-back and failure recovery.
  WebKit still exercises core merge and finite preview fallback; unavailable
  canvas cases are explicit skips, not rendering evidence.
- Retain `before.json` and `before-keyboard.json` failures. The initial focused
  follow-up had one ambiguous test label selector (`after-focused.json`);
  explicit accessible naming fixes the harness. `after-controls.json` has
  four Chrome/Edge passes; the subsequent full suite passes.
- `node scripts/merge-preview-resources.mjs`: three synthetic 250-page cycles
  assert exactly forty preview pages and zero tracked URLs/workers after clear.
  Loaded state has 42 URLs (pages, thumbnail and retained pack URL).
- Restarted Wrangler on `http://127.0.0.1:4186`; fresh Chrome verifies enabled
  Studio picker, actual PDF render, merge forty-page preview and clear, without
  page/HTTP errors (`localhost.json`). Screenshots remain local under `.bench/`.
- `pnpm audit --prod --json`: zero reported production advisories at this
  snapshot; this does not cover development packages or establish PDF security.

Export: **70 files / 8,283,871 bytes**, 13,656 bytes above the preceding
checkpoint. Shell: 63 assets / 2,790,703 bytes. Engine sizes unchanged: merge
worker 436,184; Studio worker 380,056; WASM 4,646,932; Studio pack 5,026,988 bytes.
The overwritten historical export report is preserved as `grok-export.json`,
and the original report restored to its checkpoint bytes.

Chrome 156 desktop, 845,181-byte fixture: complete load/clear/forced-GC cycles
took 1.82–1.94 seconds. Aggregate Chrome RSS snapshots: 665–747 MB loaded,
490 MB before, up to 636 MB after clear/GC. Shared process pages are counted
repeatedly; these are neither peak nor private-memory bounds. JS heap after
forced GC: 6.51–6.75 MB versus 5.62 MB before. Native/GPU/cache reclamation is
not established. Forced GC is measurement instrumentation, not app behavior.
Do not infer safe mobile/worst-case limits or leak-free long sessions.

## Privacy, limitations and next action

Synthetic files only. No server upload, remote fonts/renderers or telemetry
introduced; the full suite's network/privacy and offline checks pass. Resource
measurement uses the benchmark server; production headers are exercised by
the separate Wrangler browser suite. No physical devices or OS-level network
disconnect tested here. Firefox retains the documented host startup failure.
G0 notices, broader G1/support evidence, production security verification and
offline stale-tab/update behavior remain open. No push/deployment occurred.

Continue the remaining-work tracker. Do not expand the catalog or ship
security-sensitive operations on this evidence.
