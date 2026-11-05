> 2026-11-05 owner-requested header revision: Kitolune branding stays in a slim
> global bar; each tool's one H1 and artwork belong inside its workspace.
> Screenshot Studio uses the existing editor toolbar for that title. Homepage
> search now sits beside the compact theme control at the fixed top-right,
> without duplicated Offline/Privacy controls. Those destinations remain in
> navigation, footer and search. Category icons are distinct and lightly tinted;
> unconfigured tool-card icons use their own category instead of a PDF fallback.
> Search retains a viewport-bounded, keyboard-accessible results list.

# Dashboard and local sessions — 2026-11-03



2026-11-05: All categories now tracks the section at the reading position.
The matching sidebar category gains aria-current=location while All categories
remains the selected filter. Its row is scrolled into the sidebar's own visible
area without scrolling the main document or taking focus. Direct category clicks
still filter normally. Both Chromium and WebKit regressions pass, including
scrolling down to Utilities and back to PDF. Hover/keyboard highlights and
reduced motion retain their earlier behavior.

OSS row-motion extension — 2026-11-04: the same moving background now follows
rows in curated tools, recent/saved files, the command palette, saved workflow
recipes and the workflow step palette. It fades outside these lists; sidebar and
theme groups still restore their selection. Content stays still and keyboard
focus remains visible. Reduced motion disables the movement. The recording was
inspected locally, without upload. `hover-rows.tsx` reuses the shared hook and
keeps native list semantics, including conditionally mounted search dialogs.
The combined browser checkpoint passes 63 checks with two WebKit offline skips;
one unrelated WebKit crop-preview assertion fails, recorded in WORKFLOW_CANVAS.

Highlight continuation — 2026-11-04: theme choices and the visible dashboard
sidebar now share a moving background within each control group. Hover moves
the highlight without changing the theme/category; leaving restores the focused
keyboard target or selected option. Sidebar text/icons stay still. Geometry
tracks scrolling, resize and collapsed navigation; mobile rows remain clipped
to their scroll area. Reduced motion removes the transition.

Pointer clicks no longer leave the theme label's old focus-within outline.
Keyboard focus stays visible, including WebKit radio-arrow navigation, which
does not consistently report `:focus-visible`. The shared hook tracks keyboard
and pointer interaction locally and clears the keyboard outline on pointer
presses. No dependency, network call or preference persistence path is added.
The owner's recording was inspected locally; no recording data was uploaded.

Cursor's additional PDF tool/page-scope/layout edits are retained. This pass
changes the theme/sidebar components, their styles and a shared highlight hook;
it does not claim independent verification of every Cursor feature.
Verification: 306 unit tests and all thirty combined highlight/workspace tests
pass in Chromium/WebKit. These cover hover/selection behavior, pointer versus
keyboard focus, reduced motion, collapsed/mobile layout and the existing file,
session and theme flows. Lint, build TypeScript, static export, focused formatting
and diff checks pass. The export is 2,163 files / 56,312,179 bytes; core
`f7fbe2daace58aee` is 32,519,477 bytes. The PDF tools pack remains 590,070 bytes.
These artifact totals include the current Cursor worktree, not just this UI
change. Registry statuses and architecture decisions are unchanged. Full
physical-device/real Safari and older release gates remain open.

```powershell
pnpm exec playwright test e2e/sliding-highlight.spec.ts e2e/workspace.spec.ts --project=chromium --project=webkit --output=.bench/sliding-highlight-final
```

Latest continuation — 2026-11-04: all 226 available tools now have distinct
tool-specific raster illustrations. The mapping contains 220 generated overrides
and six original task images; twelve category fallbacks remain for unavailable
tools. The 238 WebP files total 6,677,004 bytes. The remaining 35 images were
generated with the built-in image tool in the existing ivory/periwinkle/sage
miniature style, with subjects drawn from each registry operation. Two calculator
images were regenerated after visual review caught misleading sample results;
their final artwork uses symbols instead. PDF-to-images and the read-only Studio
have their own images on catalogue cards and tool headers. A regression checks
unique image paths and content hashes for every available tool.

ZIP creation, extraction and browsing now run in a short-lived, network-disabled
worker loaded from the existing integrity-checked local-tools pack. Cancellation
terminates the worker, and errors/timeouts release it. Duplicate names, empty
files and every downloadable extracted file are preserved; directory records are
listed without offering folder downloads. Requests are bounded to 20 files,
32 MiB each / 64 MiB combined; extraction retains the 200-entry / 64 MiB expanded
bound. No dependency or remote processing service was added. This does not close
the wider archive-integrity, full-tool or physical-device audit.

The source preserves Grok's shared workspace refinements. Earlier checkpoint
counts and results below are historical.

Current verification: lint and TypeScript checks, 284 unit tests, the static
build, export checks and registry consistency checks pass. Twenty-nine Chromium
data/archive/image/rotation/workspace cases pass. Two additional Chromium/WebKit
checks verify the new PDF card and page-header image sources and decoded images.
Five WebKit archive cases also pass; its offline case is explicitly skipped
because Windows WebKit lacks service-worker support.
ZIP output content and CRCs are independently checked with Python zipfile;
browser cases cover cancellation/retry, offline round-trip and private markers.
The standalone archive worker is 15,487 bytes. Local-tools pack
`72fcd7b88f0f5ea9` is 590,070 bytes; core `15ae8625146c2bea` contains 1,215 assets /
32,020,226 bytes. The complete export is 2,145 files / 55,675,717 bytes, with the
largest file still the 4,646,932-byte PDFium WASM. These checks cover this slice;
all-tool, imported-archive integrity and physical-device gates remain open.
No new Vercel deployment was made.

Continuation checkpoint — 2026-11-04: 185 additional tool-specific WebP assets
are saved and mapped, giving 191 distinct tool images including the original six;
35 of the 226 available tools still use fallback artwork. Twelve category assets
remain, including placeholders for unavailable tools. The 203 image files total
5,715,196 bytes. Image generation is stopped for the requested GitHub checkpoint.
Extract text, Extract pages and Delete pages now use distinct image files, with
a regression check for different paths and file hashes. The initial artwork
description below is historical. No runtime image service is used.

PDF workspaces other than Merge now use the same kind of room: a file column and an
options column on wide screens, one column below 900px, and the progress, cancel,
and download controls in a bar under both. Page and image lists keep about ten
rows visible before they scroll. Move controls are icon buttons with the same
accessible names. Option fields stack their label above the control.

The 35 tools previously identified for new illustrations, now completed, were:
dpi-calculator, speed-converter, area-converter, prime-checker, gcd-lcm,
factorial-calculator, exponent-calculator, logarithm-calculator, modulo-calculator,
quadratic-solver, fraction-calculator, weighted-average, proportion-calculator,
unit-price, resolution-calculator, duration-calculator, working-days, add-days,
tsv-to-csv, csv-to-tsv, csv-duplicate-rows, csv-sort-filter, statistics-calculator,
standard-deviation, json-flatten, json-to-table, color-picker, gradient-generator,
box-shadow-generator, border-radius-generator, type-scale, clamp-generator,
spacing-calculator, pdf-to-images, and pdf-studio.

The merge workspace now gives filenames room to wrap, keeps one file-list scroll
region on desktop, and places job actions below the workspace. Mobile uses normal
page scrolling without an action panel covering the file list. Shared PDF panels
have roomier spacing and compact mobile headings. Explicit Merge session saving
uses the entire current file list in its selected order after additions/removals.
The shared text audit also corrected binary/hex byte preservation, strict UTF-8
decoding, short hex colors, JSON table/flatten data loss and random alphabet bias.
The audit of all existing tools is still incomplete; no registry status changed.
This workspace build exports 2,115 files / 54,975,982 bytes. Offline shell
`906380ee240bca48` has 1,180 assets / 31,054,448 bytes. The merge pack remains
`ccff47754f7607cc` at 574,583 bytes. These figures do not prove the other tools.

Checkpoint verification: lint, workspace/root TypeScript, 271 unit tests and
the static build pass. Twenty-one Chromium catalogue/workspace/merge tests pass,
including independent PDF text/order checks, privacy interception, responsive
layouts, explicit-save/offline restore and the current Merge session file order.
Three WebKit catalogue/theme checks also pass; this is not real Safari or a
physical-device validation.
Export checks pass: 2,114 files / 54,930,695 bytes; the largest file is the
4,646,932-byte PDFium WASM. Offline core `26ee949f78321b7c` contains 1,180 assets /
31,029,909 bytes; merge pack `ae360924b9c90bba` is 574,587 bytes. These measurements
do not prove all 226 tools work. The Vercel aliases still serve earlier builds;
this checkpoint is prepared for GitHub, without a new deployment.

Milestone | Owner-authorized dashboard discovery and local session slice. This
does not close PDF, licensing, browser support, or release gates.

Changes | The dashboard opens with a two-column introduction and universal drop, followed by quick actions, recent files beside pinned tools, an explicitly hand-picked list, and seven category collections. The entire backlog stays behind category navigation. Categories, Home, Favorites, and Recent & saved live
in a viewport-edge sidebar. The dashboard header is removed; search and theme
controls stay together: search and a compact theme switch remain fixed at the
viewport's top-right corner while scrolling. Tool pages use the same compact
controls in their branded header; their title is inside the workspace. Theme changes use a circular native
view transition when supported, with immediate switching for reduced motion.
The sidebar collapses on desktop and becomes horizontal navigation on phones. It has distinct fixed header/footer regions, a scrollable category region, active/hover/press feedback, and 180–220 ms transitions that honor reduced motion. Category switches return to the top and select Coming soon automatically when no tool in that family is available.
Available counts come from registry status, not analytics or verification counts.
The catalogue defaults to available tools, with Coming soon selectable.

Card alignment | Removed inherited `margin-top: auto` from compact card text;
the title line is aligned with the icon center. Featured cards use raster
illustrations. Every catalogue entry also has raster artwork alongside its small
interface icon.

Images | The initial eighteen transparent illustrations were generated with the built-in
image generation tool and optimized with the already-installed Sharp dependency.
Six task assets and twelve category assets ship in `apps/web/public/illustrations/`, 614,344 bytes total. `tool-artwork.ts` maps every tool ID to a task-specific or category image; this is not a claim of unique artwork per tool. All catalogue cards, including unavailable cards, show an image, and shared tool-page headings reuse the same assets. No external image service is used by
the application. No competitor artwork is copied. Prompt set: tactile ivory
paper, soft gray printed lines, dusty periwinkle and sage accents, slight
isometric depth, transparent background, no text/branding/percentage claims;
subjects are three documents becoming one, thick document becoming thinner,
one document separating into three pages, landscape prints becoming a PDF,
one page pulled from a stack, and a sideways page becoming upright.

File intake | At most 20 files, 32 MiB each, 64 MiB combined. The dashboard
reads at most 8192 bytes per file to identify common PDF, image, text/data,
archive and media formats. A signature is a suggestion, not validation of the
full structure. Compatible actions are looked up by ID in the current registry;
planned/blocked operations are never suggested. Mixed and unsupported formats
fall back to file inspection. No conversion runs until a tool is selected.
Files are transferred through memory into existing tool inputs. Text files
have an additional 1 MiB boundary. All existing worker validation still applies.

Sessions | Default recent history is in memory, bounded to five entries and
64 MiB. Explicit Save writes original files, names, selection order, timestamp,
and origin route to a separate IndexedDB database, `kitolune-sessions`.
Five saved sessions / 64 MiB total is a hard cap; older saves are never silently
evicted. Save resolves only after transaction commit. Quota/read errors leave
the selected input usable. Restore returns to file suggestions; tool settings,
passwords and exported results are not saved. Per-session Forget and Delete all
saved sessions remove saved documents; installed engine caches are independent.
Browser storage is not encrypted by Kitolune and may be cleared by the browser.
Favorites persist tool IDs only; they contain no filenames or document content.

Reference basis | Public content at https://hellyeahpdf.vercel.app/dashboard,
https://www.ihatepdf.cv/ and https://jellykit.site/ was retrieved through Firecrawl
on this date. Tool placement and discovery informed this work, not claims about
their processing correctness, compression ratios or private storage behavior.

Tests run + outcomes | Final results are appended below. The initial final-dashboard run passed all 12 targeted Chromium cases. A wider 19-case run passed 18 and retained the inherited rotate test failure: the selected-page output/text checks passed, but its no-PDFium-download assertion conflicts with the AdjustPreview already present at baseline HEAD f3b27ae. No test expectation was weakened. Seven non-service-worker WebKit cases passed before the final arrangement revision.

Known limitations | Saved sessions are original-file collections, not editor
checkpoints. Only a curated compatible subset is suggested per format. Format
recognition does not add missing Office/OCR/media engines. Physical mobile,
real Safari and the full inherited tool corpus are separate open gates.

Registry/ADR updates | No tool status promoted; ADR 042 records local opt-in
file persistence. ADR 043 records the owner-requested Vercel hosting checkpoint.


Additional sidebar references: the official shadcn sidebar anatomy at
https://ui.shadcn.com/docs/components/base/sidebar and Mantine AppShell at
https://mantine.dev/core/app-shell/ informed separated header/scroll/footer
regions and responsive collapse behavior. No component library was added or
competitor markup copied. Dashboard styles are consolidated in `dashboard.css`.

The stable short preview alias is https://kitolune-preview.vercel.app/.
The earlier https://kitolune.vercel.app/ address is a separate checkpoint;
preview updates must not be described as production promotion.

## Compact branded controls — 2026-11-05

The global bar shows the owner's Kitolune logo; tool titles/artwork live inside
workspaces, with Screenshot Studio using its existing editor toolbar. Homepage
search moved from the sidebar to the left of the fixed theme switch. Repeated
Offline/Privacy links were removed from those bars; navigation, footer and
search retain access. Desktop theme targets are 28px, with 44px coarse-pointer
targets. Category icons now have distinct shapes and restrained accents, and
uncustomized tool cards use their category's icon. Sliding highlights and
reduced-motion handling are preserved. Mobile editor project actions use
labeled icon buttons to avoid an extra toolbar row.

Verification: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm check:export`
and 325 unit tests pass (six additional exact-decimal business foundation tests
are local work, not published business tools). The final targeted browser batch
passes 10 tests in Chromium and Windows WebKit. Its route audit visits all 229
exported tool pages at 1440px and 390px in both engines: one workspace H1, no
page overflow, no repeated header utility links, maximum header height 49px.
This is layout evidence, not a claim that every tool's processing was tested.
Measurements and real screenshots: `.bench/compact-header-final/`.

Static export: 2,212 files / 98,184,828 bytes; core shell 34,369,368 bytes.
The merge, PDF Studio and optional AI packs are unchanged. No new runtime
dependency or document processing/persistence path is introduced by this slice.
Physical-device and real Safari checks remain open.

## Search shortcut alignment — 2026-11-05

The search shortcut badge is vertically centered against its control instead of
using a fixed 13px offset, so it aligns in both the compact homepage bar and the
tool header. After hydration, Apple platforms show `⌘ K`; Windows/Linux show
`Ctrl K`. Both modifiers open search, which focuses its input immediately. No
platform value or search text is sent or persisted.

`e2e/search-shortcut.spec.ts` passes six Chromium/Windows WebKit cases with
Windows, Linux and macOS platform values simulated before hydration. It checks
badge centers within 1px, no label overlap, actual keyboard opening/input focus,
Escape, and the mobile search button/hidden badge. Real macOS hardware is not
verified. Real screenshots are in `.bench/search-shortcut/`. Lint, strict
typechecking, the static build and export checks pass; no engine pack or registry
status changes. Export: 2,212 files / 98,388,236 bytes; core shell 34,499,511 bytes.

## Workspace order and category badges — 2026-11-05

Workspace navigation is Home, Favorites, Workflows, Recent & saved. Status badges
do not shrink or wrap; labels can ellipsize within their available width. This
keeps Soon and numeric counts inside the row at narrower sidebar widths. The
focused `e2e/sidebar-layout.spec.ts` protects order and badge bounds. Business
engines require separate feature/output checks; this navigation change does not
promote their status.
