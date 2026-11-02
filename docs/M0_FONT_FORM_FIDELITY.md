# M0 embedded-font and form fidelity — 2026-11-02

## Milestone and changes

M0 G1 correctness follow-up. The owner authorized continued engineering work;
the UI stays unchanged. Six synthetic embedded-font pages and three populated
AcroForm pages exposed a real read-only preview defect: the SDK defaults
`withForms` to false, and Studio accepted that default. Values, selected choices
and checkmarks disappeared even though field backgrounds and page text rendered.

Enable the supported `RenderPluginPackage` configuration `{ withForms: true }`.
The isolated PDFium harness now uses the same option. No engine, dependency,
worker protocol, document mutation or form-editing feature was added. PDF.js
remains test/benchmark-only. The production change is one configuration option.

## Tests run and outcomes

Evidence: `benchmarks/results/2026-11-02/font-form-fidelity/`.

- Before the fix, the new production-route `studio-forms.spec.ts` failed with
  zero dark pixels inside a populated field (`ui-before.json`). The isolated
  comparison failed **36 of 240 visual regions**, all PDFium form values or
  checkmarks (`visual-correctness.json`). PDF.js and Poppler agreed on those
  populated appearances. These failures are preserved.
- Final isolated comparison: **72 page renders**, covering 9 pages × 2 scales
  (72/144 DPI) × 2 engines × Chrome/Edge; **240 regions passed**. All expected
  page text and Unicode strings extracted in both engines. No browser warnings,
  page errors or external requests were observed. See `verified/renders.json`
  and `verified/visual-correctness.json`; `after/` preserves the first passing run.
- Thirty deliberately erased regions failed comparison as required. Thresholds
  were fixed before measuring: channel error below 20/255, ink precision/recall
  at least 90%, one-pixel antialiasing tolerance per 72 DPI. Final maximum mean
  channel error was 5.495; minimum precision 99.01%, minimum recall 99.65%.
  Region checks prevent mostly white pages from masking missing field content.
- Reran the original three-fixture feasibility benchmark with form rendering
  enabled: **48 measured cold/warm runs**, plus **60 retention-cycle opens**,
  completed with correct page counts/text markers. All six independent Poppler
  representative-page comparisons passed (mean error 1.719–3.021/255). See
  `benchmark/viewers.json` and `benchmark/visual-correctness.json`. Historical
  November 1 reports are preserved; the benchmark now accepts an output path
  and defaults to a new timestamped directory. Its source hashes also include
  the cancellation runner. The Poppler verifier accepts the matching run path.
- Poppler `pdftotext` independently found all expected text. `pdffonts` confirmed
  embedded Unicode font subsets; pypdf confirmed all nine canonical form values,
  corresponding widget values and nonempty normal appearances. Synthetic fonts
  use installed PDF.js Liberation Sans regular/bold/italic/bold-italic assets;
  hashes and their original license are retained. No new font is shipped.
  These installed Liberation files carry GPL v2 with an explicit document-font
  embedding exception, not the package's Apache license. They are used only in
  ignored synthetic PDFs and the test harness; the exception permits embedding
  without making the resulting document GPL solely because of the font. The
  complete original terms are retained in `LICENSE_LIBERATION.txt`. This is
  distinct from the unresolved production dependency/engine notice review.
- Full production browser suite: **90 passed, 9 skipped**, no failed or flaky
  tests (`browser-e2e.json`). All 33 cases passed in each of Chrome and Edge,
  including the new actual-image form regression. Windows WebKit passed 24;
  seven service-worker cases and two worker-canvas cases were skipped, with the
  unsupported viewer alert checked. This is not physical Safari validation.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (**72 passed**), `pnpm build`,
  `pnpm check:export`, `pnpm check:routing`, `pnpm format:check`, root TypeScript
  and `git diff --check` passed. A test-local PDFDocument/global-document naming
  collision found by TypeScript was corrected before the passing checks.

Rendered Chrome form and Edge Greek-font pages were inspected visually. The
comparison measures read-only appearances and text extraction, not interactive
selection, form edits, field saving, arbitrary font fidelity or complex shaping.

## Reproduce

Use the repository's Node 24/pnpm environment, installed Chrome/Edge and a
Python environment with ReportLab, Pillow and pypdf, plus Poppler on PATH:

```powershell
pnpm build
node scripts/render-fidelity.mjs
pnpm exec playwright test e2e/studio-forms.spec.ts --project=chrome --project=edge
node scripts/benchmark-viewers.mjs benchmarks/results/my-run/viewers
python scripts/verify-rendering.py benchmarks/results/my-run/viewers
```

The comparison defaults to a new timestamped result directory; an explicit
directory can be supplied as its first argument. It generates synthetic PDFs
under the ignored `benchmarks/fixtures/generated/`, retains font and PDF hashes,
and uses the exact production worker/WASM with the shared engine adapter.
Generated images stay in ignored screenshots/artifacts folders. Measured tools:
ReportLab 5.0.0, Pillow 12.3.0, pypdf 6.14.2; exact browser and Poppler versions
and source/worker hashes appear in the reports. These Python tools are test-only
environment prerequisites, not application dependencies.

## Performance and size measurements

Export: **8,269,262 bytes**, 69 files, **15 bytes larger** than the cancellation
checkpoint. Offline shell: 2,776,732 bytes, also +15. Initial route JS/gzip sizes
are unchanged; home gzip 195,142 and Merge 232,228 bytes. Studio worker remains
379,784 bytes, its pack 5,026,716 bytes, PDFium WASM 4,646,932 bytes.

Both production 250-page stress runs decoded page 250, mounted at most five
images, recorded zero actual render errors and zero main-thread long tasks.
Observed frame p95: Chrome 18.3 ms, Edge 18.5 ms. This is one run per browser,
not a comparative performance improvement claim. Native/WASM/GPU memory and
the added form-initialization cost on large form-heavy PDFs are unmeasured.

Fresh isolated first-render medians in milliseconds (cold N=3, warm N=5):

| Fixture | PDFium cold / warm | PDF.js cold / warm |
| --- | --- | --- |
| One page | 58.0 / 24.5 | 96.8 / 40.3 |
| Twenty mixed pages | 50.4 / 34.3 | 83.3 / 40.1 |
| 250 mixed pages | 84.9 / 48.9 | 94.0 / 63.7 |

First cold samples included 908.8 ms PDFium and 761.6 ms PDF.js outliers; raw
values and rough p95 estimates remain in the report. Power/thermal state and OS
caches were not controlled. These results do not establish a universal renderer
winner or isolate the form option's performance cost. Warm serial page work is
not UI scroll FPS; JS heap snapshots exclude complete worker/WASM/GPU memory.

## Privacy audit

Full production regressions passed file-content/name egress interception,
worker network denial, manual merge download with independent PDF.js read-back,
offline deep-link processing, verified Studio pack reload, corrupt cache/quota
and eviction recovery. The isolated harness blocked all off-origin requests.
No real private data, upload, network exception, font download or document
persistence was introduced. Source PDFs remain unchanged and preview-only.

## Known limitations and open gates

G1 remains provisional. This closes a demonstrated missing-form-appearance
defect and adds left-to-right Latin/Greek/Cyrillic coverage, not universal Unicode
support. RTL shaping, CJK, rotations/crop boxes, annotation coverage, large scans,
physical Safari/mobile and Firefox rendering remain outside this slice. The
original intermittent blank final page still has no proven cause; two passing
stress runs do not resolve it. Form editing/saving and annotation fidelity are
not advertised as verified.

G0 still has 16 unresolved notices and 6 review flags from the preceding scan;
the dependency graph/lockfile is unchanged, and license clearance was not rerun
or claimed here. G2 still needs qpdf reproducible-build/security verification;
its earlier AES runtime proof was not rerun. G3 passes on exercised Chromium
offline paths, with the complete device matrix open. No M1/security tools,
push or deployment was included.

## Registry/ADR updates and next action

ADR 025 records the read-only form configuration. Fixture manifest rows now
include generated hashes/paths for `embedded_fonts` and `acroform`; tool registry
statuses and support claims are unchanged. Studio remains a noindex spike.
Continue G1 with rotated/cropped and annotated fixtures, then remaining language,
scan and physical-browser coverage. Keep the original failure evidence intact.
