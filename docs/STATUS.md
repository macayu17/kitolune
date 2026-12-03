## 2026-12-03 PDF capture, presentation, scan cleanup and tables

- PDF Screenshot captures an entire PDF page or a selected region as PNG at
  72, 150 or 300 DPI. The region can be set by pointer drag or numeric input.
- PDF Presentation Mode renders one page at a time with keyboard navigation
  and touch-sized controls. Native full screen depends on browser support.
- Scans to PDF accepts camera photos on supported mobile devices and can
  straighten each photo before export. The 100-photo limit stays in place.
- Deskew Scanned PDF straightens up to 12 pages using per-page controls and a
  live preview. The export contains raster pages. OCR PDF can add selectable
  text afterwards.
- PDF Tables to CSV or Excel groups selectable text using user-set column
  dividers. It handles up to 10 upright pages and writes spreadsheet text
  as literals. It does not reconstruct merged cells, borders or formulas.
- OCR PDF keeps pages that already have selectable text. It recognizes pages
  that have no usable text layer. A page with both a text layer and scanned
  content is kept as provided. An entirely searchable input downloads as the
  original PDF without running recognition.

Chromium and Firefox verified the new workflows at phone widths and checked
downloads and request privacy. WebKit passed screenshot, presentation,
deskew and table exports at phone widths. Chromium also verified selecting a
crop with a touch gesture. It exercised screenshot, presentation,
deskew and table export offline after installing the PDF Studio pack. All 69
implemented PDF routes and four entry pages fit at 360, 390 and 430 CSS pixels.
The Merge PDF stylesheets loaded and applied at 390 and 1,440 pixels.
An independent openpyxl round trip read Unicode and formula-like text as
spreadsheet strings. The build passed typecheck, 1,011 unit tests, static
export, asset budgets, SEO, registry and routing checks. The sitemap
contains 500 URLs.

A Chromium run at a 390-pixel viewport completed OCR on all 234 pages of a
public-domain book scan rebuilt without the source OCR layer. The input was
15.0 MiB and the searchable output was 16.0 MiB. Poppler extracted words
from 211 pages and rendered pages 21, 100 and 200 pixel-identically to
the input. No file contents left the browser.
[Maastricht University Library scan](https://commons.wikimedia.org/wiki/File%3AMU_KPB_050_Alice%27s_adventures_in_Wonderland_-_by_Lewis_Carroll.pdf)

The local PDF registry contains 69 implemented tools, 14 planned and one
blocked. The remaining conversion work is Word to PDF, Excel to PDF,
PowerPoint to PDF, PDF to PowerPoint, PDF to EPUB and EPUB to PDF. Native
PDF text editing is still planned. The remaining security work covers secure
redaction, redaction checking, password removal and changes, restrictions,
metadata removal, privacy scanning and the blocked Encrypt PDF. The Office
runtime needs to fit the static asset budget and meet conversion fidelity
requirements. Security features need independent output verification.
Physical Android and iPhone testing and Safari on Apple hardware remain
open. The changes are local and uncommitted.

## 2026-12-03 PDF inspection and extraction

- PDF Structure Inspector reports the header and catalog version, encryption and
  tagging declarations, fast web view marker, fonts, embedded file counts,
  declared image color spaces and page annotation types. A locked file exposes
  its header and encryption status without opening its contents.
- Extract PDF Attachments collects the document attachment list, associated
  files, and attachment annotations. It saves a ZIP with flattened names and
  original asset bytes, with limits of 100 files and 16 MiB of decoded data.
- Extract PDF Images copies embedded JPEG bytes and writes supported 8-bit RGB
  and grayscale images as PNG. It deduplicates shared image objects and gives a
  skipped-image report for unsupported objects when other images are saved.
- View and edit PDF metadata loads the stored fields and writes only changes.
  Existing values in untouched fields are preserved, including long values.
- PDF to Images exports uncompressed RGB TIFF with the selected DPI. One TIFF
  downloads directly. Multiple TIFFs are grouped in a ZIP without changing page
  order.

Chromium and Firefox verified reports, attachment and image bytes, and metadata
round trips at phone widths. Chromium completed the inspection and extraction
flow offline after the app shell installed. TIFF exported in both browsers and
also worked offline in Chromium. ImageMagick independently opened the TIFF
files and agreed on their dimensions, DPI and the RGB test pixels. Typecheck,
1,007 unit tests, static export, asset budgets and SEO checks passed. The
sitemap contains 496 URLs.

The PDF catalogue has 65 implemented entries, 20 planned entries and one
blocked encryption entry. The changes are local and uncommitted. Apple Safari
and physical mobile devices remain unverified for this batch.

The qpdf harness passed synthetic
AES-256 operations online and offline, including password rejection,
cancellation, and independent Poppler readback. Both existing source rebuild
artifacts matched the runtime WASM. The qpdf proof remains gated for production
while representative document and memory checks are incomplete.

## 2026-12-03 PDF workflow tools and phone checks

- Organize PDF Pages reorders, rotates, duplicates and removes pages in one
  workspace. The up and down controls work with touch and keyboard. Undo is
  available before exporting a new PDF. A duplicate can rotate independently.
- Split PDF now uses bookmarks as section boundaries. It keeps front matter,
  combines duplicate boundaries and can include nested bookmarks. Its public URL
  stays `/pdf/split/`.
- PDF Size Analyzer reports stored bytes for images, font programs, page content,
  embedded files and other streams. Shared streams count once. The report also
  shows the PDF header version. Existing annotation functionality is tracked
  under PDF Studio.

All 62 implemented PDF routes and four entry pages passed page-level overflow
checks at 360, 390 and 430 CSS pixels. The Chromium Pixel test took a scan from
OCR to PDF Studio, drew on the page with a touch gesture, and downloaded a PDF
with selectable text and a native ink annotation. Chromium and Firefox verified
bookmark splits, organizer exports and the size report. Both also verified the
25-page OCR fixture and saving and reopening a highlighted OCR PDF.

The reported mobile recovery test was targeting the first list in the guide.
It now targets the merge file list. The offline merge test validates the
retained license notices present in the generated build. Offline merge,
business links, text-based splitting, organizer exports and size reports passed
on the local static server. The build, SEO, export, routing, asset budgets and
1,002 unit tests passed.

The PDF registry has 62 implemented entries, 28 planned, and encryption blocked.
Remaining work includes attachment and image extraction, scan tools, Office
conversions, additional inspection and document security. Refer to the roadmap
and ADR for the Office asset limit and the independent security checks. OCR
still needs duplicate-layer handling for pages with selectable text. Physical
phones and Safari on Apple devices remain unverified. The changes are local.

## 2026-12-03 whole-book OCR and a full PDF Studio editor

**OCR PDF reads whole books.** Scans up to 1,000 pages and 32 MiB are read
page by page with up to three OCR workers in parallel (one on devices with
4 GB of memory or less). The progress line shows the page and time left.
The searchable PDF now keeps the original pages untouched and adds an
invisible text layer (new `ocr-layer` operation in the PDF worker,
`packages/pdf-engine/src/ocr-layer.ts`). Words are grouped by line, so
copied or searched text reads "14 Harbour Road," with single spaces, and
rotated pages are handled. Output stays close to the input size instead of
re-embedding every page image. The on-page preview shows the first 20 pages.
Characters Helvetica cannot encode are written as "?" in the PDF layer only.

**PDF Studio is a real editor.** One icon toolbar: select, highlight,
underline, strike out, draw (also for signing), text box, note, rectangle,
ellipse, arrow, image (for a signature image), undo, redo, remove mark, copy
text. Six colours and three pen thicknesses apply to the active tool, or to a
selected mark when no tool is active. Any mark can carry a note. Rotate page
and Delete page rebuild the edited copy through the PDF worker (up to
32 MiB) and keep every mark. Studio opens PDFs up to 128 MiB (64 MiB on
small-memory devices). Rows scroll sideways on phones instead of wrapping.

Fixes found while testing:
- Pen strokes were dropped: the browser started a native drag of the page
  image. The image is no longer draggable.
- Text boxes, notes, shapes and images return to Select after one is placed.
- Colour and thickness used to restyle a mark picked earlier instead of the
  chosen tool. Picking a tool now deselects the previous mark.
- A new note now receives keyboard focus.
- Screenshot Studio: Cancel and Prepare export now have separate identities, so a fast click
  cannot start a second export. Its cancel test held a worker request that
  is no longer made (worker code is cached in memory) and now holds the job
  message instead; the cold-offline test follows the Chromium-only offline
  rule used by the other offline specs.
- Removed the unused `geist` dependency. `THIRD_PARTY.txt` was regenerated
  and now lists the new EmbedPDF plugins (generated on Linux, so two
  build-only packages appear as their Linux builds; regenerate on Windows
  with `pnpm check:licenses` if preferred).

Verification: typecheck, 1,000 Vitest cases (4 new for the text layer),
build, check:export, check:budgets, check:tools, check:routing, check:seo,
targeted lint and Prettier passed. New `e2e/studio-editing.spec.ts` covers
colours, underline, strike-out, notes, remove mark, shapes, pen thickness,
undo, notes, images, removing another app's highlight, rotate/delete pages,
clipboard copy and a 100 MiB PDF. A new OCR test turns a 25-page scan with a
sideways page into a searchable PDF (about 45 s in Chromium). Studio and OCR
specs pass in Chromium, Firefox and WebKit (WebKit in the Playwright Docker
image, because this host lacks WebKit libraries). Full Chromium suite after the
PDF capture, table and deskew work: 312 passed, 4 skipped, 0 failed.

Not deployed. Not checked: physical phones and tablets, real book scans
supplied by the owner, Safari on macOS or iOS.

## 2026-12-03 searchable PDF and document exports

- OCR PDF downloads a searchable copy of an English scan up to 20 pages. The
  download uses page images plus a text layer. Longer inputs can still extract
  text from the first 20 pages. The OCR engine can be installed for offline use.
- PDF to Images exports WebP alongside PNG and JPEG. PDF Page Size reports
  total page count, orientation counts, dimensions, and rotation.
- Split PDF can split at pages containing a literal phrase. It preserves pages
  before the first match, accepts up to 100 pages and requires a text layer.
- The current PDF registry has 59 implemented routes or tools, 32 planned
  entries, one spike and one blocked entry. New export modes use the existing
  public URLs. The static sitemap has 490 entries and all four routes carry a
  December 3 update date.

The build, export, typecheck, targeted lint, SEO and size budget checks passed,
as did 996 unit tests. The targeted Chromium and Firefox checks produced 20
passes and two Firefox skips for offline scenarios. Chromium verified offline
searchable PDF and text-based splitting after the appropriate packs were
installed. Browser checks read the downloads and checked for private data egress.

The changes are in the Windows working tree and await deployment. PDF Studio
editing is covered in the section above. The roadmap tracks the remaining standalone
operations and the Office and document security gates.

## 2026-12-03 PDF page selection and date stamping

Extract odd or even PDF pages copies the selected set in document order and
keeps its text selectable. Add date to PDF stamps an ISO date at the top,
bottom, or both on all or selected pages. Both use the existing local PDF
worker and existing tool controls. No dependency was added.

The registry now has 467 implemented tools. Of 496 saved Jellykit entries,
388 map to implemented tools. The static export has 497 HTML routes and 490
indexable pages. Both new routes have unique static metadata, a December 3
sitemap date, and a guide. The initial-load budgets still pass.

The build, static export, routing, SEO checks, and 993 Vitest cases passed.
Chromium and Firefox verified downloaded page order, selected-page date stamps,
keyboard selection, accessibility, and no outgoing private content. Chromium
also exported from both routes after reloading offline. Browser evidence is
recorded in the verification ledger.
The working-tree changes are in the Windows checkout.

## 2026-12-02 decluttered layout, one-line labels

Owner direction: match the clean button arrangement of Jellykit and ihatepdf.cv, with no wrapped labels and no unneeded text. Layout and copy only; no tool behavior changed.

- Tool pages (shared frame): removed the three trust links under the intro and the stale in-page product screenshot. The related-tools chip row now starts with a link to the category hub, hides its scrollbar and fades at the overflow edge.
- Merge PDF: when empty, it is one full-width drop zone. The side panel appears only while reading or on an error. Removed the helper, limit and save notes; limits remain under "File limits and compatibility".
- Home: removed the three hero proof pills and shortened the intro. Quick-action tiles place the picture above a one-line label.
- Buttons, chips, tile titles and nav labels no longer wrap. On phones, home card titles use 13px.
- Verification: a script measured text lines of buttons, chips, tile titles and nav labels on 65 routes at 1440 and 390px. It found none wrapped or clipped. typecheck, 989 Vitest, build, check:export/budgets/seo/tools/routing and targeted lint passed. Playwright Chromium passed merge, merge-preview, workspace, privacy and seo on the static preview. The merge reorder test now targets `.merge-file-list li`, because `ol li` matched the instructions list first.
- Interface font returned to Paper Mono at the owner's request; Geist is no longer loaded (the `geist` package stays in package.json, unused). The home headline is sized to stay on one line from 1120 to 1920px, and phone home cards give the title the icon's column. Design and offline tests now expect Paper Mono.
- Not deployed. Not checked: Firefox/WebKit, physical devices.

## 2026-12-02 student toolkit and expanded catalogue

The offline worker now lets navigation establish control. A worker finishing
installation used to take over pages already open and could reject their
stylesheets during a release change. The new worker can read immutable
stylesheets, scripts, and fonts from a previous verified core cache when a
document still references them. That fallback stays on the device.

The release is live on `kitolune.com` through Vercel. Production checks verified
the 488 canonical sitemap URLs, redirects from the alternate hosts, a true 404,
and content hashes for two offline pages. Vercel reported no error or fatal
runtime logs in the first checked window. Three unaliased deployments were
removed. The previous production build is available for rollback.

The student toolkit gathers four local tools for making PDFs from scans, fitting
a PDF under a size limit, making editable notes from slides, and preparing an
exam photo or signature. PDF tools can preview up to 40 pages per strip. OCR
offers a selectable page view and a plain text view.

The shared tool pages put their instructions beside the controls in a native
disclosure. The instructions are available in static HTML and work with the
keyboard. Screenshot Studio keeps its compact toolbar and places the disclosure
after the editor.

The static export has 495 HTML routes and 488 indexable pages. The full directory
lists every available tool with crawlable links. Category pages retain the tool
descriptions. Gzipped directory HTML fell from 22.4 KB to 11.5 KB and its initial
JavaScript fell from 243.2 KB to 227.5 KB. Both are within the existing budgets.
The student hub, Scans to PDF, and PDF OCR have landing-page size budgets. The
browser checks verify that these pages do not fetch engines before interaction.
All 488 indexable pages are reachable within two static links from the home
page. The sitemap records December 2 for the four new student tools and the
student hub, tools directory, and media category pages they changed.

The static build, export, size budgets, SEO checks, and 988 Vitest tests passed.
Chromium passed the desktop and mobile tool inventory, the Split and Rotate PDF
output checks, and the offline setup and update reruns. The final export passed
27 focused SEO, OCR, and student-tool browser checks across Chromium, Firefox,
and WebKit. The OCR preview uses an HTML text layer for drag selection across
all three engines. WebKit ran in the Playwright container.

The registry has 465 implemented, 133 planned, three experimental, and one
blocked entry. Of the 496 saved reference entries, 386 map to implemented tools.
The [verification ledger](../data/tool_verification.json) tracks the reference
inventory and verification gaps. Preview coverage for other output types,
Word-to-PDF conversion, and video re-encoding remain open.

## 2026-12-02 CSV tools and clean build

Five local tools now have working pages. CSV Analyzer counts rows, columns,
empty cells, and repeated rows. Missing Value Analyzer reports the empty cells
per column. CSV Column Picker keeps columns in the requested order. Merge CSV
Files joins two tables with the same header. CSV Delimiter Converter supports
commas, tabs, semicolons, and pipes. All five accept UTF-8 files or pasted input
and offer a built-in sample. The home file picker can send two CSVs to the merge
tool in selection order. Processing uses the existing network-restricted worker.

Clean builds use retained ONNX Runtime notices with their original SHA-256
checks. Next.js is pinned to 16.4.6 and the lockfile resolves patched versions of
the affected development dependencies. `pnpm audit` reports no known
vulnerabilities. See the [Next.js security release](https://github.com/vercel/next.js/releases/tag/v16.4.5).

The frozen install, lint, type checking, 656 Vitest cases, and the tool ledger
check passed on Linux. Chromium passed 36 browser checks for CSV, Merge PDF,
privacy, recovery, and SEO. That run verified exact CSV downloads, error
recovery, offline processing, keyboard operation, and a 360-pixel-wide layout.
The 19 online data checks also passed in Firefox and WebKit. WebKit's independent
CSV read-back passed on rerun after the test was corrected to invoke `python3`
on Linux. Offline CSV coverage in this checkpoint comes from Chromium.
The final export produced 4,004 files and 295 HTML routes. The SEO, local
routing, and performance budget checks passed. All 288 indexable pages are
reachable in two static links or fewer from the home page. The five CSV pages
appear in the generated sitemap with their December 2 modification date.
The final build passed 33 Chromium route and SEO checks, including the updated
homepage, JavaScript-free discovery, and real 404 responses.
The string worker grew from 72,091 to 73,896 bytes. The five illustrations and
their thumbnails add 94,948 bytes before HTTP compression.

The registry has 267 implemented, 330 planned, three experimental, and one
blocked entry. The [expansion plan](TOOL_EXPANSION_PLAN.md) and the [saved
Jellykit verification ledger](../data/tool_verification.json) track the rest.
Main gaps include advanced PDF editing, OCR and Office conversion, media and
data tools, GST/POS workflows, and local AI summaries and chat. Physical Safari
and phone coverage, the full offline and tool-output matrix, and search and
traffic verification remain open. The Linux license scan found 13 unresolved
notices, six review flags, and zero GPL/AGPL packages. These changes are in the
local checkout.

| Category | Implemented | Planned | Experimental | Blocked |
| --- | ---: | ---: | ---: | ---: |
| PDF | 46 | 44 | 1 | 1 |
| Images | 52 | 64 | 0 | 0 |
| Text | 21 | 31 | 0 | 0 |
| Files | 14 | 3 | 0 | 0 |
| Developer | 35 | 75 | 0 | 0 |
| Utilities | 37 | 27 | 0 | 0 |
| Business | 35 | 2 | 0 | 0 |
| Data | 17 | 19 | 0 | 0 |
| Design | 9 | 9 | 0 | 0 |
| Workflows and AI | 1 | 2 | 2 | 0 |
| Security | 0 | 8 | 0 | 0 |
| Media | 0 | 35 | 0 | 0 |
| Social | 0 | 11 | 0 | 0 |
| Total | 267 | 330 | 3 | 1 |

> 2026-11-05 studio enhancement / compact chrome checkpoint: six looks, twelve
> background palettes, nine frame options, finishing controls and automatic local
> source/canvas analysis are implemented. Shared tool pages use the slim title
> bar; duplicate breadcrumbs/title blocks are removed. Search results scroll
> inside the viewport. Final focused browsers: 13 passed / 3 Windows WebKit skips;
> no failed checks in the final run; 16 Chromium PDF/image regressions also pass.
> Lint/types, 319 units, build/export and registry
> checks pass. Image worker: 36,143 bytes. Export: 97,753,716 bytes. See
> [scope, evidence and remaining gates](SCREENSHOT_STUDIO.md).
>
> 2026-11-05 Screenshot Studio checkpoint: the former fixed screenshot frame now
> has a local composition/annotation editor, editable projects and three image
> export formats. See [scope and evidence](SCREENSHOT_STUDIO.md). Focused browsers:
> 6 passed, 2 Windows WebKit skips; no failed checks in the final run. Actual
> WebKit raster support is unavailable. Units: 312 passed. Static export:
> 2,197 files / 96,529,620 bytes; merge pack increases by 7,003 bytes. No new
> dependency, upload path or automatic document persistence. Stronger generative
> AI and the advanced Screenshot Studio backlog remain unfinished.
>
> 2026-11-05 AI / refinement checkpoint: two real, experimental on-device tools
> now use an explicitly installed sentence model: [semantic search and text
> similarity](LOCAL_AI_TOOLS.md). The model/runtime pack is 39,434,449 bytes and
> stays outside automatic shell precaching. Registry status is spike, not released.
> The final combined Chromium/WebKit batch passes 34 checks with two Windows
> WebKit offline skips. Units: 309 passed. Lint, types, build/export and registry
> validation pass. Summary/chat, Screenshot Studio, memory/device gates and the
> remaining catalogue are unfinished. Sidebar scroll tracking and preserved
> workflow zoom are implemented. WebKit's endless preview message now settles
> to an honest unsupported-preview message; actual rendering remains unsupported.
>
> Full workflow workspace / OSS row motion, 2026-11-04: see
> [WORKFLOW_CANVAS.md](WORKFLOW_CANVAS.md) and [DASHBOARD_UI.md](DASHBOARD_UI.md).
> A viewport-height palette/canvas/inspector replaces the conventional tool-page
> layout. The broader browser batch: 63 passed, one WebKit crop-preview failure,
> two WebKit offline skips. Unit suite: 306 passed. The preview failure is retained
> as an open gate; this does not certify every tool or physical browser/device.
> Zoom preservation and the next visual refinement follow the owner-requested push.
>
> Highlight continuation: [DASHBOARD_UI.md](DASHBOARD_UI.md) records the sliding
> theme/sidebar backgrounds and keyboard-focus correction. All thirty focused
> Chromium/WebKit highlight/workspace checks and 306 unit tests pass. Cursor's
> PDF tool edits are preserved; broader feature/release work remains unfinished.
>
> Visual workflow continuation: [WORKFLOW_CANVAS.md](WORKFLOW_CANVAS.md) adds
> connected nodes, branching, an inspector and a shared Steps view over the
> existing local processing engine. No new AI or PDF operation is promoted.
> Canvas checkpoint: 306 unit cases and fifty combined Chromium/WebKit browser
> checks pass, with two WebKit offline skips. Existing release gates remain open.
>
> Workflow checkpoint, 2026-11-04: [WORKFLOW_ENGINE.md](WORKFLOW_ENGINE.md)
> describes the implemented local PDF builder and current tests. The first real
> browser AI candidate failed factual quality checks and is not shipped; see
> [the reproducible evidence](../benchmarks/local-ai/README.md). The full-tool
> expansion request and release gates remain unfinished.
> Rebuilt checks: 302 units and 45 Chromium/WebKit workflow/workspace tests pass,
> with one WebKit offline skip; six focused Chrome/Edge workflow checks pass.
> Types, lint, static build/export and registry checks pass. Global formatting
> still reports thirty pre-existing files; changed-file formatting passes.
> A focused Firefox attempt crashes creating a page before app navigation.
> Firefox, real Safari/phones and the wider tool matrix remain open gates.
>
> Dashboard continuation, 2026-11-03: see [DASHBOARD_UI.md](DASHBOARD_UI.md)
> for the current interface, raster assets, explicit local sessions and browser
> verification. Earlier tool counts and test totals below are historical.
> No new tool status is promoted by the dashboard work.

# M0 status — 2026-11-03

Full expansion is now explicitly owner-authorized: see
[TOOL_EXPANSION_PLAN.md](TOOL_EXPANSION_PLAN.md). All 496 saved Jellykit reference
entries have registry mappings and a persistent verification ledger in
`data/tool_verification.json`. Mapping a capability is not implementing it.
`pnpm check:tools` detects reference/registry drift without discarding evidence.
The first audit reproduced 12 CSV correctness failures, now fixed in unit tests;
the shared private text worker adds cancellation, timeout and bounded messages.
Current unit suite: 150 passing tests. Browser verification for this new slice
is in progress. Earlier catalogue UI checks passed 20 Chromium tests and four
Chrome/Edge checks; WebKit revealed a saved-theme race, now addressed with a
regression test awaiting its rerun. This does not close release gates.

Local M1 development: crop and resize now run on the private pdf-lib worker.
Crop changes the visible box and leaves the rest of the page in the file. See
[M1_GEOMETRY.md](M1_GEOMETRY.md). PDF to images and text extraction remain on
the PDFium preview engine. No release or gate waiver. Encrypt, unlock,
redaction, and OCR stay unpublished. Earlier notes remain in
[M1_ROTATE_PDF.md](M1_ROTATE_PDF.md) and [M1_SPLIT_PDF.md](M1_SPLIT_PDF.md).
M0 details below remain historical.

Release-notice follow-up: [M0_RELEASE_NOTICES.md](M0_RELEASE_NOTICES.md).
Ten exact-version notice cases are retained with archive/installed/source proof;
235 published files match, with 24 pnpm wrappers explicitly excluded. Unresolved
notices drop from 16 to 6; retained notices rise to 13. Six review flags remain.
81 unit tests, 32 Chrome/Edge browser checks, build/types/lint/export/routing
pass; complete new notice text is verified offline. No runtime engine or package
version changes. Source claims are inspected, not independently signature-verified.

Waiting-update follow-up: the app now shows a dismissible ready notice with
save/close-all/reopen instructions. Native Chrome/Edge and real-app tests prove
old tabs retain their manifest/pack and offline reopening uses the new version.
Full suite: 104 passes / 13 capability skips; four additional keyboard/mobile
update checks pass. 81 unit tests, types/lint/build/export/routing pass. See
[M0_OFFLINE_UPDATE.md](M0_OFFLINE_UPDATE.md). One-click activation remains an
explicit incomplete acceptance item; no forced reload or gate closure.

Offline rollback follow-up: [M0_OFFLINE_UPDATE.md](M0_OFFLINE_UPDATE.md).
Failed installs preserve caches already used by the active worker. Two tests
failed before and pass after; real Chrome/Edge failed-update/offline probes
pass. 81 unit tests, 12 affected browser checks and build/types/lint/export/
routing pass. Successful update prompt and stale-tab transitions remain open.

Grok preview continuation: [M0_MERGE_PREVIEW_HANDOFF.md](M0_MERGE_PREVIEW_HANDOFF.md).
Preserved the existing UI and fixed stale images, inaccessible file rows, zoom,
failed startup and worker/URL cleanup. 79 unit tests and 100 browser tests pass
(11 capability skips), including privacy/offline/export/routing checks. Three
250-page load/clear cycles release tracked URLs/workers; retained process memory
and physical-device limits remain explicit. Port 4186 renders real synthetic
PDFs after restart. M0 gates remain open.

qpdf source feasibility follow-up: [M0_QPDF_REBUILD.md](M0_QPDF_REBUILD.md).
Two clean builds match the pinned WASM, glue and notices exactly. Fresh online
and offline AES-256, wrong-password, malformed-input, cancellation and independent
Poppler read-back checks passed, with the runtime report bound to the rebuild
proof. G2's source-rebuild blocker is resolved; production encryption/unlock
remain blocked on wider security verification. Other M0 gates remain open.

Latest extended checks: [M0_EXTENDED_FIDELITY.md](M0_EXTENDED_FIDELITY.md)
fixes hidden annotation appearances and the SDK's uninitialized empty-text
decoding. All 116 pages pass across 928 renders and 2,784 independent visual
regions; 348 erased controls fail as required. Full browser suite: 95 passed,
10 capability skips. Frozen offline install, 72 unit tests, types/lint/build,
export/routing and privacy/offline checks pass. The patched 2.15.1 direct ESM
engine remains the sole renderer. Studio is still a spike; the active remaining
work is tracked in [M0_COMPLETION_TRACKER.md](M0_COMPLETION_TRACKER.md). Docker
now runs for qpdf rebuild work; no M0 release gate is declared fully closed.

Latest startup fix: [M0_STUDIO_STARTUP.md](M0_STUDIO_STARTUP.md) resolves a stale
preview asset index returning 404 for the lazy viewer script. Port 4186 was
restarted and directly verified with an enabled picker and no request/errors.
Missing-script/reload regressions pass in Chrome/Edge/WebKit; 9 Chrome
viewer/privacy/offline checks and 72 unit tests pass. Build/type/lint/export and
format checks pass. The lazy viewer now reports failure with a reload action;
M0 release gates and registry statuses remain unchanged.

Latest correctness fix: [M0_FONT_FORM_FIDELITY.md](M0_FONT_FORM_FIDELITY.md)
enables the SDK's supported read-only form appearance rendering. Before the fix,
populated values/checkmarks were missing. Now all 240 independent Poppler visual
regions pass across 72 Chrome/Edge PDFium/PDF.js renders, alongside Unicode text
and canonical form checks. Full browser suite: 90 passed, 9 WebKit capability
skips; 72 unit tests and build/type/lint/export/routing/privacy/offline checks
passed. Export grows 15 bytes; runtime dependencies, UI design and registry
statuses are unchanged. G1 and other M0 release gates remain open.

Latest reliability fix: [M0_STUDIO_CANCELLATION.md](M0_STUDIO_CANCELLATION.md)
repairs the pinned SDK worker's ignored page-render cancellation. The real-worker
regression failed before the fix and passed afterward. Verification: 72 unit
tests, 56 Chrome/WebKit passes (8 capability skips), 20 focused Edge passes and
two sets of 12 repeated cancellation/scroll checks passed, alongside build,
type/lint/export/routing/privacy/offline checks. Worker size increases 702 bytes;
UI and registry statuses are unchanged. M0 remains active: the historical blank
page cause, browser/device matrix, 16 notices and qpdf build gate remain open.

Latest notice batch: [M0_NOTICE_BATCH.md](M0_NOTICE_BATCH.md) retains exact-version
MIT notices for type-fest and the Windows esbuild package. There are now three
verified retained notices and **16 unresolved notices**; 19 packages still omit
package-local texts. The six review flags and all other M0 release gates remain
open. Dependencies, PDF engines, design and registry statuses are unchanged.
Scan/self-checks, 68 unit tests, lint/type checks, build/export/routing and 14
focused Chrome offline/private processing checks passed for this batch.

Previous gate work: [M0_NOTICE_PROVENANCE.md](M0_NOTICE_PROVENANCE.md) retains the
browser-shipped react-remove-scroll-bar notice after archive/source provenance
verification. Nineteen packages still omit package-local license text; one now
has a verified retained upstream notice, leaving **18 unresolved notices**.
No dependency, renderer, tool status or visual design changed in this slice.
License scan/self-checks, lint/type checks, 68 unit tests, build/export/routing and
14 focused Chrome processing/privacy/offline checks passed. Other M0 gates remain
open; no M1 work or deployment was started.

Latest visual revision: [M0_PORTFOLIO_TYPE.md](M0_PORTFOLIO_TYPE.md), using the
owner's Paper Mono/Doto portfolio fonts and component-referenced navigation.
Final checks: 55 Chrome/WebKit passes, 7 WebKit service-worker skips, 18 focused
Edge passes, 68 unit tests, static build/export/routing and privacy/offline checks
passed. This supersedes the previous Geist visual pass; M0 release gates remain
open.

Previous UI work: [M0_DESIGN_PASS.md](M0_DESIGN_PASS.md). Reference-based home and
Merge workspace, mobile navigation and theme controls are available locally.
Chrome/WebKit regression run: 53 passed, 7 service-worker skips, no failures;
21 focused Edge checks passed. This presentation work does not close the release
gates below or start M1.

Latest investigation: [M0_STABILIZATION.md](M0_STABILIZATION.md). Ten repeated
Chromium scroll runs and 18 Chrome/Edge checks passed; the intermittent viewer
failure remains unresolved. Firefox fails in compositor startup, real-device
testing is unavailable, and 19 dependency notice entries remain open.

M0 implementation and technical spikes exist locally on `m0/foundation`.
The owner-provided Cursor foundation is preserved in commit `a6d6b9b`; subsequent
commits contain verified worker isolation, offline recovery, tests and reports.
Private GitHub repository: <https://github.com/macayu17/kitolune>. No application
code has been pushed or deployed by this session.

Implemented: static Next export; accessible local-font shell; typed registry;
cancellable private worker jobs; real PDF merge; verified offline shell and packs;
privacy regression harness. Studio is a read-only EmbedPDF stable-v2 spike.
PDF.js is benchmark-only. qpdf AES-256 runtime feasibility passed independent
output checks, while reproducible-build/security release requirements remain
blocked. No encrypt/unlock/redaction/compression/Office tools are published.

Read [M0_REPORT.md](M0_REPORT.md) for commands, raw evidence, G0–G3 findings,
browser failures, support limitations and the proposed next action. M1 has not
started. Owner review of these findings is the next milestone gate.
