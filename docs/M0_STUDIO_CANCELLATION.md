# M0 Studio cancellation follow-up — 2026-11-02

## Milestone

M0 reliability work, with the owner's UI revision left unchanged. The owner
delegated selection of the next engineering task. `prompts/02_AFTER_SPIKES.md`
requires successful M0 gates before M1; those gates remain open. This slice fixes
a reproduced worker cancellation defect rather than starting another tool.

## Changes

EmbedPDF 2.15.1's client `WorkerTask.abort` sends `AbortRequest`, but its worker
`EngineRunner.handle` dispatches only `ExecuteRequest`. A pending page render
therefore returns an image even after cancellation. The installed source hashes
are recorded in `sdk-source.json` in the evidence directory below.

`StudioEngineRunner` retains pending `renderPage` tasks and forwards cancellation
to the task's public `abort` method. It forwards progress and terminal responses,
releases settled tasks, and returns a generic error for synchronous exceptions.
Other operations use the existing SDK runner. There is no private-method patch
or second renderer. Remove the extra `listen()` call because `ready()` already
registers the listener. Declare `@embedpdf/models@2.15.1` directly for its existing
task/error types; it was already transitive, so the 330-package graph is unchanged.

Four unit tests cover cancellation with late completion/repeated abort, progress
and success cleanup, safe synchronous failure, and delegation. A real-worker
browser test delays canvas encoding by 250 ms and submits render then abort.
This delay exists only in the test harness, not production. It provides a
deterministic protocol check, not a latency benchmark.

The scroll regression now requires page 250's image to be decoded with nonzero
dimensions, distinguishes expected abort replies from actual render errors, and
captures a viewport screenshot before closing the document. Each run writes to
a new directory instead of overwriting the historical stabilization evidence.

## Tests run and outcomes

Evidence: `benchmarks/results/2026-11-02/studio-cancellation/`.

| Check | Result |
| --- | --- |
| Before-fix real-worker cancellation | Failed: returned `result`/PNG after abort; `before-e2e.json` and `worker-cancellation-before.json` |
| Initial test selector | Failed before reaching cancellation; corrected ambiguous file-input selector, retained `selector-harness.json` |
| After-fix cancellation smoke | 1 Chrome pass; `after-e2e.json` |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Passed; 72 unit/integration tests, including 4 new runner tests |
| `pnpm build`, `pnpm check:export`, `pnpm check:routing` | Passed static build, HTML/metadata, real 404, worker and response-header checks |
| Full Chrome + Windows WebKit | 56 passed, 8 skipped, no failures/flaky tests; `full-e2e.json` |
| Focused Edge processing/viewer/privacy/offline | 20 passed; `edge-e2e.json` |
| Cancellation and scroll, 3 repeats per Chrome/Edge | 12 passed; `repeated-e2e.json` |
| Stronger decoded-image/error assertions, same repeats | 12 passed; `decoded-e2e.json` |
| `pnpm check:licenses benchmarks/results/2026-11-02/studio-cancellation` | Passed scanner; 330 packages, 6 review flags, 16 unresolved notices still block release |
| `pnpm format:check`, `git diff --check` | Passed |

The full run includes local merge/download with independent PDF.js read-back,
invalid inputs, privacy interception, cached-pack integrity, offline reload and
recovery, and accessibility regressions. Existing Poppler engine feasibility
results remain historical evidence; those native benchmark suites were not
rerun in this cancellation slice. PDF.js remains test/benchmark-only.

Seven WebKit skips concern unavailable service-worker automation; the eighth is
the new cancellation test because worker canvas is unavailable. The unsupported
viewer alert is checked before skipping. Windows WebKit is not physical Safari.
Firefox still fails before navigation on this host; physical Safari, Android
Chrome and iOS Safari are unverified.

## Performance and size measurements

The six stronger scroll runs decoded page 250 at 1086 × 1405 pixels, mounted at
most 5–6 images, and recorded zero actual render errors and zero main-thread long
tasks. Each observed 218–220 expected render cancellations. Observed frame p95
was 18.4–18.6 ms on this host. Chrome and Edge viewport screenshots were inspected
and show the synthetic page content. These runs do not establish a performance
improvement or measure native/worker memory.

The Studio worker is 379,784 bytes, **702 bytes larger**. Its worker/WASM pack is
5,026,716 bytes; PDFium WASM stays 4,646,932 bytes. The 69-file export is
8,269,247 bytes. Shell bytes (2,776,717), home initial JS gzip (195,142) and Merge
initial JS gzip (232,228) are unchanged. `export.json` records the new export;
historical November 1 reports are preserved. Content-addressed worker and pack
hashes changed and passed offline integrity/recovery tests.

## Privacy audit

Processing stays inside the network-disabled worker with verified local engine
bytes. No upload, remote font, telemetry or new persistence was added. Browser
privacy/offline tests passed. Diagnostic files contain synthetic fixture data
only; original user files and their ephemeral handling are unchanged.

## Known limitations and failed acceptance gates

- G0 remains open: 16 unresolved notices and 6 license-review flags.
- G1 remains provisional: the cancellation defect is demonstrated and fixed,
  but its relationship to the earlier intermittent blank final page is unproven.
  Repeated passing scroll tests do not establish that earlier defect's cause.
  Broader font/forms fidelity coverage and the remaining browser/device matrix
  are still required.
- Task cancellation suppresses late results and forwards abort through the SDK.
  Already executing PDFium work or canvas encoding may finish internally; this
  does not promise immediate CPU interruption or a memory reduction.
- G2 remains blocked on qpdf source/build provenance and security verification.
  The earlier independent AES runtime proof does not authorize security tools.
- G3's exercised offline/privacy paths pass; the complete device matrix is open.

## Registry and ADR updates

ADR 024 records the public worker cancellation bridge. Registry statuses and
support labels are unchanged: Studio remains a non-indexed spike. No M1 tool,
security-sensitive feature, push or deployment was included.

## Next action

Continue the M0 rendering-fidelity and browser-support gates, retaining per-run
evidence. Revisit the original blank-page failure if reproduced; do not assume
this cancellation fix closes it. Resolve license and qpdf provenance gates
before broadening release scope.
