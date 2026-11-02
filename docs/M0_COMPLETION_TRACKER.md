# Remaining-work tracker — 2026-11-02

Owner goal: “complete the rest.” Keep remaining M0 release work in scope while
advancing local essential PDF tools after the owner's repeated steering to
deliver the rest of the tools. M1 Split PDF is implemented; see M1_SPLIT_PDF.md.
This does not waive release or security gates. Do not count missing physical-browser evidence or unresolved
provenance as passing. Preserve existing owner UI work without a new redesign.
No push/deployment is included.

## Completion evidence required

- G0: resolve the six outstanding package notices, review the six scanner flags
  and browser/native engine notices, rerun the scanner and preserve provenance.
- G1: independently validate rotated/cropped pages, annotations, the 100-page
  scan, Unicode/complex-script limits, cancellation, repeated scroll and cleanup;
  resolve or explicitly retain the original blank-page and support-matrix gaps.
- G2: investigate reproducible qpdf build/provenance and independently verify
  the exact binary/output, or preserve the blocked result and excluded security
  tools per the original M0 spike requirement. Never label a runtime AES proof
  as source reproducibility or a shipping security feature.
- G3 and regressions: offline cold install/reload/deep links, pack integrity,
  cancellation/recovery, private-network interception, accessible controls,
  static HTML/export/routing and required lint/types/unit/browser checks.
- Real Safari/mobile and functioning Firefox evidence remain required for the
  full browser matrix. Emulation and unsupported-state checks do not replace it.
- Update registry/support labels/ADRs/report from actual results. Audit every
  requirement before closing the goal; essential M1 tools remain gated.

## Current bounded slice

Ten release-notice cases resolved with 235 published files matched and retained
upstream texts: M0_RELEASE_NOTICES.md. Current G0 inventory is six unresolved /
13 retained / six review flags across 330 groups. 81 unit tests and 32 affected
Chrome/Edge browser checks pass, including complete offline notice text. The
collector's publisher claims are not independently signature-verified. Next:
remaining six notices, explicit flag/native scope review, then broader G1.

Waiting-update notice and natural two-tab transition verified; see
M0_OFFLINE_UPDATE.md. Full suite: 104 passes / 13 capability skips, 81 unit
tests; keyboard/mobile notice checks pass. Save/close-all/reopen is implemented;
one-click reload/update remains incomplete and must not be counted as done.
Continue G0 notices (16 unresolved / six scanner flags) and remaining G1 work.
Exact-release Next/canvas/rolldown notice metadata was fetched under
`.bench/notice-research/`; no new notices were adopted or counts reduced yet.

Failed-update cache ownership is fixed (M0_OFFLINE_UPDATE.md): preexisting shell
and shared merge packs survive failed installs. 81 unit tests and 12 affected
offline/privacy browser cases pass, plus two native-browser lifecycle probes.
Next: successful waiting-worker/multi-tab transition and safe reload UI; do not
claim all G3 requirements complete from the failed-install proof.

Grok's stopped-agent merge preview is preserved and hardened; see
M0_MERGE_PREVIEW_HANDOFF.md. Current suite: 79 unit tests and 100 browser passes /
11 capability skips, zero failures. Three 250-page cycles release all tracked
URLs/workers after clear; retained RSS and mobile limits remain open. Port 4186
was restarted and actual Studio/merge rendering verified. Continue offline
stale-tab/update behavior and outstanding provenance/support gates.

Verified checkpoint: extended corpus **928 renders / 2,784 visual regions /
348 erased controls**, full browser suite **95 passes / 10 capability skips**,
72 unit tests and build/type/lint/export/routing/privacy/offline checks passed.
The final modification-notice pack also passed 20 focused Chrome/Edge checks;
normalized executable code is identical to the full-corpus worker.
Annotation rendering and zero-write text-buffer decoding are fixed; see
M0_EXTENDED_FIDELITY.md. The frozen offline patched install passes. Docker now
reports server 29.9.2. The first qpdf build matches the published WASM, glue and
notices exactly (`qpdf-rebuild/first-build.json`). The source tag object f27b3f3
peels to commit 5c774fe; qpdf submodule is 4eba958 (12.4.2), Emscripten image
6.0.11 is digest-pinned. A second clean checkout under `.bench/qpdf-rebuild-repeat` matches the first
build and the published WASM, glue, and notices. `scripts/check-qpdf-rebuild.mjs`
reconfirmed that on 2026-11-02 (`qpdf-rebuild/source-rebuild.json`). Encryption
stays out of the product: the runtime corpus is still the synthetic AES-256
spike, so G2 remains blocked for production. Notice investigations continue.
No full-goal completion claim is made.

Extend `fidelity-fixtures.py` / `render-fidelity.mjs`, reusing the existing harness:
six font pages, three forms, four cropped rotations, three explicit annotation
appearances and 100 scanned pages. Render every page at 1×/2× in Chrome/Edge with
both engines, compare targeted regions against Poppler, and reject erased
regions. Keep thresholds fixed. Inspect generated PDFs before trusting results.

The first generation exposed an incorrectly escaped annotation DA attribute;
corrected it and added strict parsing. The validated baseline completed 928
renders: 12 annotation regions failed out of 2,784; all 400 PDFium scan renders
had unexpected extracted characters. PDF.js returned empty scan text. The SDK
unconditionally decodes FPDFText_GetText output even when no characters were
written. Prepare a narrow pinned ESM dependency patch for all four affected text
paths, including bounded decoding; prove it using the real WASM, not string
matching. Check selected import paths, lockfile installation and reproducibility.

Also reproduce missing annotations through the production UI before enabling
the supported render option. Test existing annotation appearances only; do not
add annotation editing, saving, redaction or a second renderer.

After the change: stop the actual port-4186 preview process tree before building,
then restart and verify an enabled file picker on that same port. Run the full
corpus, unit/type/lint/build/export, offline/privacy/browser regressions, size and
license scans. Retain baseline failures, update the manifest and publish only
local reports/commits. Continue the remaining checklist afterward.
