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
