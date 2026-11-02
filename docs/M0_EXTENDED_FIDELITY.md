# M0 extended fidelity and empty-text correction — 2026-11-02

## Milestone and changes

Continue the owner's active “complete the rest” goal through the remaining M0
gates. UI design stays unchanged. The existing independent comparison now covers
116 pages: six embedded-font pages, three forms, four CropBox/rotation cases,
three annotation cases and a 100-page image-only scan. All pages render at 1×/2×
in Chrome/Edge, in both PDFium and the test-only PDF.js engine.

Two real defects were demonstrated and fixed:

1. Existing annotations were hidden because the SDK's `withAnnotations` option
   defaults to false. Enable it alongside the already enabled `withForms`
   option in the read-only viewer and match it in the isolated harness.
2. The pinned SDK's direct ESM implementation decodes a text buffer regardless
   of how many UTF-16 units PDFium writes. Empty scan pages returned stray
   characters from uninitialized memory. The public PDFium API reports the
   number of units written, including the terminator; the patch checks that
   result and bounds decoding to both the written count and allocated capacity.
   See the [official PDFium text API](https://pdfium.googlesource.com/pdfium/+/main/public/fpdf_text.h).

Retain a small pnpm patch against `@embedpdf/engines@2.15.1` rather than changing
renderers or copying its text implementation into the app. It guards all four
affected direct-ESM paths: extraction, slices, text runs and search context.
The custom production worker resolves this ESM artifact; real WASM/browser
tests verify the selected path. Upstream CJS and bundled-worker exports are
unchanged and are not covered by this patch. Switching integration or package
version requires another audit; remove the patch only after an upstream fix
passes these tests. Patch bytes are SHA-256 pinned in the lockfile and LF-pinned
in Git attributes. Significant diff-context whitespace is preserved.

The modified source carries a prominent Kitolune change notice, retained in
the minified worker's legal footer. Adding that notice changed only comments:
`code-equivalence.json` proves identical normalized executable code between the
928-render worker and the final packed worker. Their raw hashes and the final
patch hash are recorded separately. Twenty focused Chrome/Edge checks passed
against the final pack after the footer change (`final-pack-e2e.json`).

No runtime dependency version, PDFium WASM binary, document-editing feature,
encryption/redaction tool, network permission or renderer was added. The
patched direct ESM engine is still the sole production renderer.

## Fixtures and independent checks

Evidence: `benchmarks/results/2026-11-02/extended-fidelity/`.

Fixtures are synthetic, generated from checked-in code. Four pages combine the
same nonzero CropBox with rotations 0/90/180/270 and inside/outside content.
Pixel regions are transformed from PDF coordinates into rotated crop coordinates;
Poppler uses `-cropbox`. Annotation cases are FreeText, Highlight and an internal
Link, each with an explicit normal appearance so differing appearance synthesis
does not define the reference. Structural inspection checks types and nonempty
appearance streams. The scan has 100 distinct raster pages and no text layer;
both independent pypdf and browser extraction verify the absence of OCR text.

The initial fixture tracer caught an unescaped annotation DA string, which was
corrected before the validated baseline and strict parsing. An initial production
test fixture also used the wrong pdf-lib stream constructor; its failure is
retained as `annotation-harness.json`, separate from the product regression.
The corrected production regression failed with zero visible annotation text
before the supported option was enabled (`annotation-before.json`).

`validated-before/` contains the valid full baseline: **928 renders**, **12
failing annotation regions** out of **2,784**, and unexpected extracted text in
all **400 PDFium scan-render records** (two scales share each page extraction).
PDF.js returned empty scan text. Cropped rotations, fonts and form appearances
passed. The earlier `before/` tracer is incomplete and is not the full baseline.

`after/` contains the corrected comparison: **928 renders, 2,784 passing visual
regions, 348 erased-region controls rejected, zero text failures, zero page or
console errors, zero external requests**. Every page/scale/engine/browser is
accounted for from fixture metadata; adding fixtures cannot silently retain the
old fixed check counts. The guard is proved by real WASM extraction on all scan
pages, not by matching source strings.

Thresholds are unchanged from the font/form slice: mean channel error below
20/255, ink precision/recall at least 90%, tolerance one pixel per 72 DPI.
Observed maximum mean error is 12.890; minimum precision 99.01%, recall 93.30%.
This is representative coverage, not proof for every possible PDF or annotation.
Generated files carry hashes in the fixture manifest. Font terms/provenance are
unchanged from M0_FONT_FORM_FIDELITY.md, including the test-only Liberation font
embedding exception. Generated PDFs/PNGs remain ignored; no private documents
are used. Reproduce with `pnpm build` then `node scripts/render-fidelity.mjs`.

## Tests run and outcomes

- `pnpm install --offline --frozen-lockfile --ignore-scripts`: passed with the
  pinned dependency patch. An earlier concurrent automatic install caused
  Windows link errors; a serialized install repaired and verified the graph.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: passed; **72 unit tests**.
- `pnpm format:check` and `git diff --check`: passed.
- `pnpm build`, `pnpm check:export`, `pnpm check:routing`: passed, including the
  new content-addressed Studio worker and strict response headers.
- Full Chrome/Edge/Windows-WebKit suite: **95 passed, 10 skipped**, no failures
  or flakes (`browser-e2e.json`). Each Chromium browser passed 35 cases; WebKit
  passed 25. Seven service-worker and three worker-canvas skips remain capability
  gaps. Unsupported alerts are checked; this does not validate physical Safari.
- `pnpm check:licenses benchmarks/results/2026-11-02/extended-fidelity`: 330
  packages, no declared AGPL/GPL packages, six review flags, three retained
  notices and **16 unresolved notices**. Scanner success is not clearance.
- Direct real-browser verification on the restarted port 4186 decoded the
  annotation fixture, with an enabled picker and no page errors
  (`local-preview.json`). The synthetic screenshot is retained locally.

## Size, performance and privacy

Final export: 69 files, **8,270,215 bytes**, +289 bytes from the startup checkpoint.
Offline shell: 2,777,413 bytes, +17. Studio worker: **380,056 bytes**, +272;
Studio pack: **5,026,988 bytes**. `export-final.json` records the final pack;
`export.json` preserves the preceding pre-notice measurement. PDFium WASM and
Merge pack remain unchanged.
The benchmark corpus ran concurrently with functional E2E checks; its wall time
is not a performance ranking. No native/WASM/GPU memory claim is made.

Full browser regressions pass private input/name egress interception, worker
network denial, integrity checks, offline installation/deep links, cache eviction,
quota/corruption recovery, real merge download/read-back, cancellation and
decoded final-page scroll checks. Engine files remain verified local assets.
No input upload, telemetry, new persistence or automatic document export exists.

## Registry/ADR updates and remaining work

ADR 027 records the patch and read-only annotation option. Fixture rows have
real hashes/paths. Studio stays a noindex spike; tool statuses and supported
browser claims are unchanged. No push/deployment or M1 tool is included.

G1 still needs complex shaping/RTL/CJK, wider annotation/scan variants, physical
Safari/mobile, functioning Firefox and resolution of the original intermittent
blank-page cause. Repeated passing scrolls are not a causal fix. G0's unresolved
notices remain; G2 needs reproducible qpdf build/security evidence, and G3's full
device matrix is open. Docker now runs and the first qpdf source build matches
the published WASM, JavaScript glue and notices byte for byte; a clean repeat
and refreshed runtime proof continue after this checkpoint.
The active goal remains incomplete. Follow M0_COMPLETION_TRACKER.md.
