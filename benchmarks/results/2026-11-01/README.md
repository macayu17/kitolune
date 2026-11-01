# M0 measured evidence — 2026-11-01

App/worker source base: `35750f6d3fa678784c82d8473be370cddc08f1e3`.
`viewers.json` records source hashes and the dirty-tree flag: benchmark scripts
and documentation were still being finalized. No deployed measurement is claimed.

Environment: Windows 10.0.26300 x64, AMD Ryzen 5 4600H, 16,495,681,536 bytes RAM,
Balanced power plan, Node 24.16.0, pnpm 11.22.0. Renderer benchmark: Playwright
Chromium 156.0.8078.4, 1280×900, DPR 1, 612×792 page raster at 100%. AC/thermal
state, OS file cache and unrelated desktop activity were not controlled.

## Reproduce

From the repository root, after frozen installation and a production build:

```powershell
pnpm bench
python scripts/verify-rendering.py
pnpm spike:qpdf
node scripts/merge-limits.mjs
pnpm check:export
pnpm check:licenses
pnpm check:routing
```

Use the Playwright browser cache configured for your machine. Native Poppler,
Python/Pillow and psutil are required for independent rendering/output and
process-memory checks. Synthetic PDFs, screenshots and large output files are
generated locally, ignored by Git and never taken from private documents.

## Renderer comparison

EmbedPDF/PDFium **2.15.1**, using the same custom worker and engine factory as
Studio, versus PDF.js **6.4.299**. Both run one reused worker in warm tests.
Three fresh browser contexts (HTTP no-store) and five measured warm runs after
one warm-up per engine/fixture. Fresh contexts are not cold OS caches. All 48
measured opens/renders preserved the first-page sentinel and expected page count.
Ten additional open/close cycles per engine/fixture record retention snapshots.

Milliseconds, median / estimated p95; with N=3 or N=5, p95 is just the largest
sample, not a reliable population percentile. "Open → paint" starts after
fixture fetch and engine initialization and includes document opening and first
page rendering. It does not include the full page/application download.

| Fixture | PDFium cold open → paint | PDF.js cold open → paint | PDFium warm | PDF.js warm |
|---|---:|---:|---:|---:|
| 1-page text/vector | 64.7 / 1078.1 | 89.1 / 1184.5 | 28.8 / 42.6 | 40.0 / 51.8 |
| 20-page text/vector/raster | 63.6 / 64.8 | 86.7 / 91.1 | 32.5 / 37.3 | 39.5 / 51.9 |
| 250-page mixed | 82.8 / 152.6 | 106.4 / 111.0 | 46.9 / 84.8 | 62.4 / 75.8 |

Both engines' first cold one-page sample exceeded one second; those samples are
retained. Median cold initialization + open/paint, respectively PDFium/PDF.js:
132.4/177.2 ms, 127.7/172.0 ms, 147.0/199.2 ms. This still excludes harness/API
download and fixture fetch, so it is not a total web-page load metric.

| Fixture | PDFium serial page-navigation median | PDF.js serial page-navigation median | PDFium zoom 100→200→100 | PDF.js zoom |
|---|---:|---:|---:|---:|
| 1 page | 32.1 ms | 30.2 ms | 62.6 ms | 35.8 ms |
| 20 pages | 547.3 ms | 663.7 ms | 56.5 ms | 34.9 ms |
| 250 pages | 8296.8 ms | 8329.4 ms | 76.7 ms | 35.6 ms |

Serial navigation is an engine workload, not finished-viewer FPS. The separate
Studio scroll tests use its actual virtual scroller. Focused runs mounted at
most 6/6/7 images in Chromium/Chrome/Edge. Observed frame p95 was
16.8/18.3/18.5 ms; largest gaps 66.7/33.5/213.5 ms. The earlier full Chromium run
failed to render page 250 after rapid scrolling, despite its correct page
counter. A subsequent pass does not resolve that intermittent G1 failure.

Raw JS heap snapshots exclude complete WASM/native/GPU memory and do not force
GC. Across ten 250-page open/close cycles, PDFium's first-before/last-after-close
snapshots were 6,439,836/11,526,046 bytes; PDF.js 13,693,202/17,262,650 bytes.
These are observations, not a no-leak or maximum-memory proof.

Measured individual files (raw / gzip bytes): PDFium WASM 4,646,932/2,150,224;
production Studio worker 379,082/86,129; PDF.js worker 2,229,713/478,728. The
457,655-byte harness includes both API implementations; it is not a product
bundle comparison. PDF.js font/cmap/decoder assets are served locally in the
harness and are not included in that worker-only size comparison.

Independent Poppler 72-DPI raster comparisons passed for one representative
page per fixture, for both engines (six checks). All were 612×792 with visible
content. Mean channel error was 1.72–1.87 for PDFium and 2.87–3.02 for PDF.js
against Poppler. The mixed-page PDFium/reference images were also visually
inspected. Different font rasterization is visible; these coarse checks do not
validate every page, embedded Unicode fonts, RTL, forms or annotations.

No universal winner is selected. PDFium had lower median first-render times in
these runs; PDF.js zoomed faster and had a better 250-page warm tail sample.
The unresolved viewer stress case and incomplete device/fidelity matrix keep
G1 provisional. PDF.js is not shipped as a fallback.

## qpdf and merge correctness

`qpdf.json`: dev-only @mssio/qpdf-wasm 1.1.0, qpdf 12.4.2, pinned binary hash.
Two-page online/offline AES-256 encryption/decryption, wrong password, malformed
input and worker interruption passed. Native Poppler reopened both outputs,
rejected the wrong password, confirmed AES-256 and verified preserved text.
Online total was 146.7 ms; fresh offline-reload total 152.9 ms in the recorded
run. **G2 stays blocked:** no source-to-binary rebuild, full security corpus or
independent redaction verification. See ADR 017.

`merge-limits.json`: two 33,468,351-byte raster/text inputs, total 66,936,702;
66,935,148-byte, two-page output; native Poppler text/page verification passed.
Inspection/transfer 231.2 ms, merge 367.7 ms in installed Chrome 156.0.8078.74.
Sampled descendant-process aggregate Chrome RSS peaked at 841,129,984 bytes;
shared pages may be double-counted. This single 16-GB desktop run does not
establish a safe mobile or malicious-document memory limit.

## Browser, offline, privacy and release evidence

- `e2e.json`: four-project full suite, 99 passed / 7 support skips / 2 failed.
  Chrome's offline Studio test filled a disabled input; final test waits for
  readiness. Chromium's final-page render failure remains unexplained.
- `e2e-focused.json`: all nine targeted offline/Studio/scroll checks passed
  after the readiness correction; earlier errors remain in the full report.
- `e2e-handoff.json`: offline home-picker handoff tested where service workers
  are available; all four checks passed. WebKit verifies the normal online
  handoff instead.
- `ui-proof.json`: actual application desktop/narrow-viewport screenshots,
  source URL, browser, time and viewport metadata. These are desktop automation,
  not physical mobile measurements.
- Firefox 157 crashed on `newPage()` before navigation, including a blank-page
  probe. Windows WebKit 27.2 lacks OffscreenCanvas and usable service-worker
  automation here. Those outcomes do not establish real Safari support.
- `export.json`: static route/metadata/asset audit and HTML-referenced initial
  JS sizes. Merge's 227,325 gzip bytes exceed the provisional 150–200 KB goal.
- `sbom.json`, `license-review.json`, `dependency-audit.json`: pinned inventory,
  no strong-copyleft packages, six attribution/weak-copyleft flags, 21 missing
  root license files and zero reported production advisories at execution.

Public traffic capture, physical mobile/Safari, installed-OS PWA behavior,
screen readers, reproducible qpdf source build and production deployment remain
unchecked. See `docs/M0_REPORT.md` for G0–G3 decisions and privacy blind spots.
