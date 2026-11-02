# M1 local tools — Split PDF — 2026-11-02

## Milestone and changes

The owner reiterated that actual tools should follow the foundation work. Local
M1 development now proceeds with Split PDF; the M0 release inventory remains
open. No release, push, indexing or security-tool approval is inferred.

`/pdf/split/` accepts one PDF and offers individual pages, every-N grouping and
comma-separated page/range groups. Numbers are one-based; groups become separate
outputs in the entered order. Reject empty, reversed, out-of-bounds or overlapping
ranges. A single group downloads as PDF; multiple groups download together as
ZIP. Show the exact planned outputs before processing. Downloads are explicit,
previous successful results are identified, and clearing a download requires
confirmation. Originals are never overwritten or persisted by the application.

Reuse pdf-lib, the existing isolated page worker, shared job runner, abort and
object-URL lifetime handling, and the installed `merge-pdf` pack. Its public
capabilities now include merge/split. No second renderer or custom engine loader.
Keep the range planner separate from PDF/ZIP imports so option changes do not
load processing libraries into the main thread. The homepage, command palette,
navigation, registry, offline page, static-route audits and catalog include Split.

Add exact `fflate@0.8.3` for standard ZIP STORE output in the processing worker.
Registry/source docs and the distributed MIT license were reviewed; no runtime
dependencies or install scripts. The lockfile changes only for this dependency.
Its full license is included in the generated public/offline notices. ZIP uses
the synchronous API inside the existing worker, never fflate subworkers.

The shared PDF loader now forces catalog/page-count access inside its existing
safe error boundary. A malformed document previously raised a raw TypeError
after load; it now produces the useful corrupt-input error for both tools.

## Verification

Evidence: `benchmarks/results/2026-11-02/split-pdf/`.

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`: pass; **98 unit tests**.
  Fifteen split-engine/planner cases plus protocol and runner regressions verify
  range grammar, caps, text/order, immutable inputs, crop/rotation, PDF/ZIP output,
  empty/corrupt/encrypted input and cancellation/reuse. Initial failures caught
  missing implementation, a Windows test-font path, a crop fixture excluding its
  own text, malformed-catalog handling and a worker type-narrowing error; fixed.
- Full Chrome/Edge/Windows-WebKit suite before the final layout fix:
  **121 passed / 14 capability skips / zero failures** (`full-browser.json`).
- Screenshots revealed that copying Merge's page class clipped the desktop
  download controls. `layout-before.json` reproduces the hidden-body regression.
  Split now uses its own naturally scrolling page; the long output list is
  keyboard focusable. **Final Split/Merge/routes suite: 59 passed / one WebKit
  offline skip / zero failures** (`final-browser.json`). Includes full new-tool
  behavior, independent PDF/ZIP output, privacy and offline checks.
- The first focused run retained three ambiguous alert-selector failures
  (`browser-initial-selector.json`): Next's route announcer shares that role.
  Scope the assertion to main; the complete invalid-input flow passes afterward.
- Native Python `zipfile` verifies CRCs and entries; PDF.js independently reads
  exact selected text/order; Poppler `pdfinfo` and `pdftotext` validate output
  parts. Repeated jobs cover individual/every-N/ranges and direct-PDF download.
- Worker-result-delay cancellation proves termination/no partial download and
  successful retry. This is result-delivery cancellation, not a CPU timing claim.
- `node scripts/verify-split-fidelity.mjs <output-directory>`: exact Poppler
  72-DPI CropBox-aware pixel equality for selected page 2 of embedded fonts,
  populated forms, cropped/rotated pages, annotations and a scan. A real synthetic
  AES-256 fixture is refused. This is five selected-page appearances, not full
  corpus or interactive-form preservation. pdf-lib prints parser diagnostics
  before refusing that encrypted fixture; no warnings are suppressed. The clean
  console release gate remains open for that path.
- `pnpm check:export` passes: real Split HTML, unique metadata, seven titles and
  real unpublished-route 404s. Local Cloudflare routing/CSP checks pass before
  the final layout-only change; a final recheck is recorded with this checkpoint.
- Scanner: **331 package groups, 13 retained notices, six unresolved, six review
  flags, zero metadata-reported AGPL/GPL**. Existing notice/native review gates
  remain open; adding fflate does not waive them.

## Limits and resource measurements

One input **32 MiB / 1,000 pages**; at most **100 output PDFs / 64 MiB total PDF
payload**. ZIP adds bounded member headers. No arbitrary archive input/extraction.
Reject over-limit plans before creating outputs and over-limit PDF payload before
creating a ZIP. No partial download is published after failure/cancel.

`node scripts/split-resources.mjs <output-directory>` exercises the real built UI:

- 1,000 pages → 100 ten-page PDFs; ZIP CRC/count and first/last PDFs independently
  checked. The 100-row plan scrolls by keyboard. Complete split/download/native
  validation took about 3.36 seconds in the final sampled run.
- Shared-image three-page input: **33,468,857 bytes**. Two selected pages produce
  a **66,936,084-byte ZIP** containing two independently readable PDFs.
- Splitting all three exceeds the payload cap and returns a clear error without
  a download. All cases terminate their workers; clearing releases tracked URLs.
- Final sampled aggregate Chrome RSS peak: **785,125,376 bytes**. JS heap after
  forced GC/clear stays around 6.0–6.2 MB versus 3.94 MB before. These are synthetic
  desktop observations; process RSS counts shared pages repeatedly and 50-ms
  sampling may miss peaks. Timings include independent validation and uncontrolled
  host workloads. Forced GC is test instrumentation, not app behavior. No physical
  mobile/low-memory, private-memory or leak-free long-session claim.

Final export: **76 files / 8,411,052 bytes**, +95,024 bytes from the preceding
notice checkpoint. Shell: **69 assets / 2,903,893 bytes**. Shared page worker:
**447,867 bytes**, +11,683; fflate contributes 9,135 bundled bytes. Studio worker
380,056 / WASM 4,646,932 / Studio pack 5,026,988 bytes are unchanged. See the
export reports for route JS/gzip sums. No rendering engine upgrade.

## Privacy, interface evidence and remaining gates

All fixtures are synthetic. Browser network interception sees only public
same-origin static GETs, no synthetic filenames/text/body uploads or external
requests. Split loads no optional PDFium/Studio assets. Processing-worker network
lockdown and pack integrity are inherited and existing regressions pass. No new
document persistence, analytics, font CDN, remote API or automatic download.

Fresh Chrome on `http://127.0.0.1:4186/pdf/split/` verified actual ZIP output,
keyboard mode/run/reset, no horizontal overflow, and Axe at desktop light and
mobile dark settings (`localhost.json`). Unedited local screenshots were inspected:
`.bench/screenshots/split-1280-light.png` (1280×800) and
`.bench/screenshots/split-375-dark.png` (375×812 full-page capture). The preview
command is `pnpm exec wrangler dev --ip 127.0.0.1 --port 4186 --log-level error`.
Screenshots and generated PDF/ZIP artifacts stay local and ignored by Git.

Registry/catalog status is **implemented**, noindex and unreleased. Document-level
bookmarks, attachments, interactive form behavior and digital-signature validity
are not preserved as a complete workspace. Splitting is not secure redaction or
forensic sanitization. Firefox host startup, real Safari/mobile, broader hostile
input/rendering evidence, six notices/six flags and the update acceptance item
remain open. No sensitive tool was enabled. Next actual tool: Rotate PDF, then
extract/delete/reorder pages, image conversions, page numbers/watermarks and text.
