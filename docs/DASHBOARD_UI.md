# Dashboard and local sessions — 2026-11-03

Continuation checkpoint — 2026-11-04: 185 additional tool-specific WebP assets
are saved and mapped, giving 191 distinct tool images including the original six;
35 of the 226 available tools still use fallback artwork. Twelve category assets
remain, including placeholders for unavailable tools. The 203 image files total
5,715,196 bytes. Image generation is stopped for the requested GitHub checkpoint.
Extract text, Extract pages and Delete pages now use distinct image files, with
a regression check for different paths and file hashes. The initial artwork
description below is historical. No runtime image service is used.

The merge workspace now gives filenames room to wrap, keeps one file-list scroll
region on desktop, and places job actions below the workspace. Mobile uses normal
page scrolling without an action panel covering the file list. Shared PDF panels
have roomier spacing and compact mobile headings. Explicit Merge session saving
uses the entire current file list in its selected order after additions/removals.
The shared text audit also corrected binary/hex byte preservation, strict UTF-8
decoding, short hex colors, JSON table/flatten data loss and random alphabet bias.
The audit of all existing tools is still incomplete; no registry status changed.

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
controls are separated: search stays in the sidebar; compact theme, Offline and
Privacy controls stay fixed at the viewport's top-right corner while scrolling.
Other tool pages keep their existing header. Theme changes use a circular native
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
