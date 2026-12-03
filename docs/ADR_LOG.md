# Architecture Decision Records (ADRs)

Status values: Accepted (design), Provisional (must pass gate), Deferred, Rejected. Every later revision records date, changed evidence, impact, and benchmark artifacts.

| ADR | Date | Status | Decision | Consequence / verification |
|---|---|---|---|---|
| 001 | 2026-11-01 | Accepted | Public React app uses Next.js App Router static export | Static HTML SEO; no Node runtime; G0/G4 verifies routes |
| 002 | 2026-11-01 | Accepted | Cloudflare Workers Static Assets, optional public R2 | Static asset limit; test 404/trailing slash/CORS |
| 003 | 2026-11-01 | Provisional | EmbedPDF stable v2 / PDFium as primary viewer/editor | Must beat threshold and pass G1 fidelity; v3 not production default |
| 004 | 2026-11-01 | Accepted | pdf-lib for standard nonencrypted page ops | Never use on encrypted files; independent output test |
| 005 | 2026-11-01 | Provisional | qpdf WASM for encryption / structural ops | Must prove reproducible browser build and AES interop; no feature release until G2 |
| 006 | 2026-11-01 | Accepted | No backend or server-side file processing in core | Online-only features require explicit new ADR |
| 007 | 2026-11-01 | Accepted | Storage ephemeral by default, opt-in saved local workspace | Privacy/control benefit; recovery from cache eviction required |
| 008 | 2026-11-01 | Accepted | Offline application with explicit on-demand packs | First load online; not all tools automatically offline |
| 009 | 2026-11-01 | Accepted | Index only verified working useful tool pages | Prevent thin/deceptive pages; content review gate |
| 010 | 2026-11-01 | Deferred | High-fidelity browser Office converter | Evaluate license/performance/fidelity; no arbitrary guarantee |
| 011 | 2026-11-01 | Rejected for MVP | AGPL Ghostscript/MuPDF as default engines | Licensing risk; reconsider after legal review / alternate licensing |
| 012 | 2026-11-01 | Accepted | App theme independent from document recoloring | Protect PDF fidelity and original file |
| 013 | 2026-11-01 | Accepted | No cloud AI fallback | Local models only if opted in and installed |
| 014 | 2026-11-01 | Accepted | React Flow only for later visual editor | Workflow core is independent, accessible linear fallback |

## Template for new ADR
Copy `templates/ADR_TEMPLATE.md`. If a provisional decision fails, log an ADR replacement; do not change this table silently.

## M0 execution decisions — 2026-11-01

### ADR 015 — Private, verified worker assets (Accepted)

Keep pdf-lib 1.17.1 page assembly and EmbedPDF 2.15.1 / PDFium in dedicated,
short-lived workers. The SDK default loader exposed network-capable initialization
and optional remote font paths. Replace that loader with the pinned SDK's
`WebWorkerEngine` / `EngineRunner`, local integrity-checked worker and WASM bytes,
and disabled network APIs. Supply `locateFile` explicitly: Emscripten otherwise
tries to resolve a relative URL against a blob worker URL. Do not add a second
renderer to evade this integration problem. PDF.js 6.4.299 remains benchmark-only.

The installed EmbedPDF package licenses are MIT; PDFium carries its own bundled
third-party notices. This corrects the earlier unverified Apache SDK assumption
in ENGINE_DECISIONS. Retain notices at `/licenses/NOTICE.txt` and record the
resolved dependency inventory in the M0 CycloneDX SBOM. The license scan found
no AGPL/GPL packages; weak-copyleft/build-only dependencies are recorded in the
report. This is an engineering inventory, not trademark or legal clearance.

### ADR 016 — Versioned offline installation and static CSP (Accepted)

Separate the shell, automatically installed merge worker, and opt-in Studio
worker/WASM pack. Generate content-addressed paths and SHA-256 manifests at
build time. Verify every asset before caching or executing it; delete incomplete
pack installations. A cache name alone never establishes availability.

The service worker may fetch only enumerated same-origin public GET assets,
without credentials, caller bodies, query strings or redirects. Next `_rsc`
navigation queries are normalized to the public path before network access.
Unknown routes retain a real 404. Use hashes for Next inline scripts and local
fonts; no runtime CDN. Do not force `skipWaiting` or delete an old version while
existing clients may depend on it. Storage eviction and corrupt packs require
explicit repair. See offline/recovery/privacy browser tests and M0_REPORT.

### ADR 017 — qpdf runtime feasibility does not authorize shipping (Blocked)

The dev-only `@mssio/qpdf-wasm` 1.1.0 distribution reports qpdf 12.4.2. Its
2,226,004-byte WASM is pinned to SHA-256
`b7530183edceab1471f3a36847f2b8a11736434d5ce4e107a93806f16f84b4ab`.
Distribution source commit: `f27b3f38dce148899e53efad03589060f8b15e1d`;
qpdf source submodule: `4eba95899886e851cc41d76886483b347612f2a8`.
Inspected build recipe: Emscripten 6.0.11 image digest
`sha256:cdefec943f04fd4b2b2fe23b0a1a346be9fc560ef5784a83faa27dd351381372`.

Browser AES-256 encrypt/decrypt, wrong-password rejection, malformed input,
worker cancellation and fresh offline reload passed on synthetic two-page input.
Native Poppler independently reopened the encrypted/decrypted outputs, rejected
the wrong password and verified preserved text. Docker's daemon is unavailable
and Emscripten is not installed, so source-to-binary reproducibility was not
established. The source inspection is not an independent binary audit. G2 remains
blocked: encryption, unlock, secure redaction and metadata sanitization have no
public implementation. Do not bypass passwords with pdf-lib `ignoreEncryption`.

### ADR 018 — Measured support and explicit capability failures (Provisional)

Keep Studio a read-only, noindex spike. Windows Playwright WebKit 27.2 lacks
OffscreenCanvas in its worker; show an unsupported-capability error before
downloading the engine pack. Do not introduce a main-thread rendering fallback.
Firefox 157 crashes at `browserContext.newPage()` even before an application
navigation; the exact crash cause is undiagnosed. Do not weaken browser sandbox
settings or mark those tests passed. Real macOS/iOS Safari and low-memory Android
remain untested. A minimal WebKit keyboard probe established that an explicit
`tabIndex=0` makes the skip link reachable; retain that accessible tab stop.

The three specified comparative fixtures and independent representative raster
checks are measured, but multilingual/embedded fonts, forms, annotations and the
full device corpus are incomplete. No universal renderer winner or M1 approval
follows from the measurements. See SUPPORT_MATRIX and benchmarks/results.

### ADR 019 — Stabilization evidence does not close an intermittent gate (Provisional)

Ten Chromium scroll repetitions and 18 Chrome/Edge viewer/privacy/offline checks
passed without reproducing the previous blank final page. Add test-only worker
error and geometry evidence, preserve per-run files, and keep Studio a spike;
there is no demonstrated product fix. Firefox's failure is now observed as
`RenderCompositorSWGL failed mapping default framebuffer, no dt` before page
navigation. A targeted graphics preference failed; no sandbox or OS workaround
is adopted. Real Safari/mobile require unavailable hardware or another host.

Retain complete README-embedded licenses for imurmurhash and esrecurse rather
than reporting them missing. Nineteen provenance entries remain unresolved,
including the browser-shipped react-remove-scroll-bar. Do not borrow a different
package's notice. See M0_STABILIZATION.md for evidence and remaining gates.

### ADR 020 — Disable protocol validator dynamic compilation under CSP

The design audit exposed Zod 4.6.7's caught `Function` capability probe on the
Merge route. It emitted `securitypolicyviolation` despite successful fallback
parsing. Configure protocol validation with `z.config({ jitless: true })` before
schema construction, using the installed package's supported configuration.
Keep strict script CSP and worker isolation unchanged. A browser regression
records violations from initial navigation through a real merge and download;
it failed before this change with `script-src: eval`. Validation is retained.

### ADR 021 — Owner-directed portfolio typography, locally bundled

The owner requested the fonts from their portfolio after rejecting the Geist
visual pass. Current `F:/Portfolio/src/index.css` uses Paper Mono for interface
text and Doto for display headings. Copy the original variable WOFF2 files and
their SIL OFL 1.1 notices into `apps/web/src/fonts`; load via `next/font/local`.
The generated notice includes both font licenses, and the static export's
integrity-checked offline shell includes the emitted font assets. No external
font service or network exception is introduced. Keep dotted display lettering
out of file names and core controls. Font use does not establish trademark or
domain clearance. See M0_PORTFOLIO_TYPE.md for validation and measurements.

### ADR 022 — Compact navigation adapted from component references

Owner feedback rejected the full-height sidebar and previous toolbar. Inspect
Aceternity's compact sidebar, shadcn sidebar-08 and Origin UI comp-580 source.
Adapt their rail/inset-header/brand-and-actions composition to existing React,
Radix Dialog and Lucide components. Retain shadcn/Origin MIT notices; do not run
remote registry installers or add Motion/Base UI providers for this small slice.
The rail starts at 64px, expands by explicit button/keyboard to 224px, and reserves
desktop content space when expanded. It does not rely on hover or persist state.
Mobile retains a labeled, focus-trapped drawer. Keep registry-derived real links,
current-route indication and keyboard search. Component references and observed
screenshots are documented in DESIGN.md; no sample accounts/counts are adopted.

### ADR 023 — Retained notice with verified distribution/source provenance

The `react-remove-scroll-bar@2.3.8` npm gitHead is unavailable. Verify both npm
archive integrities, the lockfile and installed files; 26 files are byte-identical
to 2.3.7 and only package version/dependency metadata differs. The 2.3.7 published
commit and the maintainer's later licensed commit differ only by the added
LICENSE. Retain that exact upstream text, preserving its original copyright.
Record the full chain and immutable source hashes in M0_NOTICE_PROVENANCE.md.
Do not substitute an unrelated package's license or infer that unknown source
changes are covered by this evidence.

Use exact package/version keys and checked local notice hashes. License mismatch,
path escape, incomplete text or tampering fails validation. Force retained text
to LF across platforms. Builds do not fetch notices. Keep 19 package-local
omissions distinct from 18 remaining unresolved notices, and keep the public
release gate open. This is notice retention evidence, not legal clearance.

The next batch applies this same mechanism to type-fest 2.19.0 (MIT branch of
its declared OR expression) and @esbuild/win32-x64 0.28.2. Their npm gitHeads,
source versions, complete notices and installed archive contents are verified.
Three retained notices leave 16 unresolved; native binary/transitive clearance
is not implied by a retained project notice. See M0_NOTICE_BATCH.md.

### ADR 024 — Forward Studio render cancellation at the public worker boundary

EmbedPDF 2.15.1's WorkerTask posts AbortRequest, but EngineRunner.handle only
dispatches ExecuteRequest. A deterministic real-worker test returned an image
after cancellation before the fix. Extend the public runner handler only for
renderPage tasks: retain pending tasks, forward abort, progress and terminal
responses, and release settled entries. Delegate all other operations unchanged.
Use public SDK methods and its existing models package, pinned to 2.15.1; do not
patch private handlers or introduce another engine. ready() already calls listen().

The corrected test reports an abort response; repeated Chrome/Edge scroll tests
also require a decoded final-page image with no genuine render errors. Already
executing native work/encoding may finish internally. This fixes ignored task
cancellation, not proven CPU interruption or the historical intermittent blank
page. Keep G1 provisional, Studio a non-indexed spike, and M1 gated. See
M0_STUDIO_CANCELLATION.md for before/after evidence, sizes and open gates.

### ADR 025 — Render populated form appearances in the read-only viewer

The embedded-font/form corpus independently compared with Poppler exposed
missing form values and checkmarks in PDFium. The SDK render plugin and native
render options both default withForms to false. Enable the supported option in
Studio's RenderPluginPackage configuration and match it in the isolated harness.
Do not flatten, edit or save the source document to make its preview look right.
Keep one renderer; PDF.js remains test-only. The actual Studio regression failed
with an empty populated-field interior before this change and passed afterward.
All 240 targeted visual regions pass unchanged thresholds, with erased-region
controls rejected. This does not verify form editing, selection, annotations,
complex shaping or all document types. Keep G1 provisional and Studio a spike.
See M0_FONT_FORM_FIDELITY.md for exact evidence and limitations.

### ADR 026 — Recover visibly from missing lazy viewer files

A preview left running across builds returned 404 for an existing newly emitted
viewer chunk. Keep the static export and lazy SDK boundary; do not move browser
WASM into server evaluation to avoid a local preview issue. Stop the preview's
full verified process tree and restart after each rebuild. Verify the real
preview route reaches an enabled picker, not only HTTP 200 or a fresh test server.
Wrap Studio's lazy component in a React error boundary with an explicit reload
action. Preserve document privacy and avoid automatic page reloads. The injected
404 regression failed before and recovers in Chrome/Edge/WebKit after the change.
This does not address indefinitely stalled requests or close other M0 gates.
See M0_STUDIO_STARTUP.md for evidence and limitations.

### ADR 027 — Preserve existing annotations and guard empty text decoding

The 116-page fidelity corpus exposed hidden annotations and stray text on
image-only scans. Enable the supported withAnnotations option in the read-only
render configuration. Do not flatten or edit the input to display its existing
appearance. No annotation-editing plugin is introduced.

The direct ESM SDK unconditionally decodes FPDFText_GetText buffers. Respect the
native API's written-unit count and bound UTF-16 reads by allocated capacity in
all four affected paths. Retain a pnpm patch against exactly 2.15.1 and verify
the production worker resolves it. The patch does not modify upstream CJS or
bundled-worker exports, which are unused in this integration; adopting either
requires renewed verification. No private API is monkey-patched at runtime and
no second engine is added. Remove the patch only after a verified upstream fix.

Validated baseline: 12 failed annotation regions and unexpected text on every
PDFium scan page. Corrected run: 928 renders, 2,784 passing regions, 348 rejected
erased controls, no text failures or browser errors. Full functional suite:
95 passed, 10 capability skips. Keep G1 provisional and security tools excluded;
see M0_EXTENDED_FIDELITY.md for scope, provenance and remaining gates.

### ADR 028 — qpdf source rebuild matches the pinned distribution

Start the available Docker daemon and use the upstream immutable Emscripten
6.0.11 image digest with qpdf 12.4.2 at submodule commit 4eba958. The v1.1.0
annotated tag f27b3f3 peels to source commit 5c774fe. Two fresh checkouts and
separate containers rebuild unmodified source without sharing CMake output.
WASM, generated glue and third-party notices match each other and the installed
1.1.0 distribution byte for byte. Keep raw hashed build logs and assert source
cleanliness, exact revisions and output identities in the proof collector.

Attach this checked artifact evidence to fresh online/offline AES runtime and
independent Poppler verification. Rebuilding successfully resolves the source
feasibility blocker; it does not authorize a production security feature. Keep
encrypt/unlock blocked pending the broader security and memory/cancellation
corpus. Redaction remains unimplemented. See M0_QPDF_REBUILD.md.

### ADR 029 — Preserve merge previews with explicit lifetime and fallback

Keep the stopped-agent handoff's existing layout and same verified PDFium pack.
Do not add a renderer or another engine initialization path. Bind preview state
to the selected source, cancel obsolete renders, guard startup ownership and
terminate/revoke on clear. An unavailable optional preview must fail finitely
and leave core merge/download usable. Retain native accessible controls and
scrollable file rows. Forty-page eager preview is a bounded M0 handoff limit,
not virtualization or proof of mobile memory safety. Registry claims describe
that cap and optional offline pack. Three 250-page cycles release tracked URLs
and workers; retained RSS remains an explicit limitation. See
M0_MERGE_PREVIEW_HANDOFF.md for regression and full-suite evidence.

### ADR 030 — Failed offline installs own only newly created caches

Content-addressed engine packs and unchanged shell versions can be shared by
active and installing workers. Snapshot cache names before install; after all
installer tasks settle, failure cleanup deletes only newly created caches.
Preserve existing caches and integrity validation. Two source-executing tests
reproduce the previous deletion; Chrome/Edge native lifecycle probes verify
the old shell/pack remain usable offline after a failed update. This does not
authorize automatic activation/reload or solve multi-tab version transitions.
See M0_OFFLINE_UPDATE.md; retain G3's remaining update/support requirements.

### ADR 031 — Announce waiting updates without changing open tabs' contracts

Expose installed waiting workers in a dismissible status with save/close-all/
reopen instructions. Observe waiting state on registration and state changes;
remove listeners on unmount. Do not force skipWaiting or reload document tabs.
Chrome/Edge native probes with changed pack URLs and real-app browser tests
verify waiting compatibility, failed-install recovery and offline reopening.
The one-click reload/update acceptance item remains incomplete: a client count
alone races new navigation, and a blob bridge cannot use the registration API
in the native probe. This verified workflow does not redefine that requirement
or close G3. Continue client/version protocol work before adding forced update.
See M0_OFFLINE_UPDATE.md for primary sources, measurements and residual gaps.

### ADR 032 — Bind retained release notices to package and source evidence

Retain ten missing notices from pinned Next, canvas, Rolldown and Cloudflare
source commits. Match lock/registry/archive SHA-512 and all published files
against installation; distinguish pnpm-created wrappers. Inspect retained SLSA
subject/repository/commit claims without claiming independent signature trust.
Check source license/version declarations and Git blob license bytes; record
workerd's generated published version explicitly. Retain included Chromium and
Rollup/esbuild terms, selecting MIT only where the package offers that option.
Extend the scanner to recognize complete Apache terms with a truncation control.
Do not waive the remaining six notices, six review flags, bundled native review,
browser/device gaps or security gates. See M0_RELEASE_NOTICES.md for evidence.

### ADR 033 — Advance local core tools with Split PDF while release gaps remain

Respond to owner steering to deliver working tools by implementing local M1
Split PDF. Preserve the M0 release inventory, noindex state and sensitive-feature
exclusions. Reuse the page worker/runner and verified merge pack; enumerate its
split capability rather than introducing another initialization path. Plan ranges
in a pure module shared by UI/worker, bound outputs, and package multiple PDFs
with exact fflate 0.8.3 ZIP STORE inside the worker. Verify actual parts with
independent ZIP/Poppler/PDF.js tools and selected-page pixel comparisons. Keep
document-level/form/signature/sanitization and physical-browser limits explicit.
Do not treat a full green suite as proof of all usability: screenshot evidence
exposed clipped desktop downloads; a new failing regression and scrolling page
fix address that gap. See M1_SPLIT_PDF.md for evidence, sizes and remaining gates.

### ADR 034 — Turn pages with the existing PDF worker

Rotate PDF reuses the merge/split worker, runner, and offline pack. pdf-lib
updates the page `/Rotate` entry by 90, 180, or 270 degrees clockwise and adds
that turn to any rotation already stored. Selected pages use the same one-based
range rules as split, without copying page streams into a new document, so text
and boxes stay in place. One result PDF is downloaded only when the user asks.
Encrypted files stay refused. This does not close M0 gates or publish a security
tool. See M1_ROTATE_PDF.md.

### ADR 035 — Keep page edits on the shared PDF worker

Extract, delete, reorder, reverse, duplicate, images-to-PDF, text watermark, and
page numbers share the merge worker and offline pack. Page selection stays
one-based and refuses overlaps. Copying tools use pdf-lib page copies so text
is not rasterized. Watermark and numbers draw onto the loaded document. Image
input is PNG or JPEG only, with aspect ratio kept. Downloads stay explicit.
This does not add image watermark, PDF-to-images, text extraction, or any
security tool, and it does not close M0 gates. See M1_PAGE_TOOLS.md.

### ADR 036 — Render and read with the existing studio engine

PDF to images and text extraction reuse the one PDFium worker already used for
previews. Rendering chooses 72, 150, or 300 DPI, PNG or JPEG, and an optional
transparent PNG background. Text extraction reads the text layer one page at a
time and labels a page with no text as a possible scan. Downloads stay explicit.
pdf.js stays out of the web bundle. This does not add OCR, image watermark, or
any security tool, and it does not close M0 gates.

### ADR 037 — Crop and resize on the shared PDF worker

Crop and resize share the merge worker. Crop sets an even inset on the existing
crop box. The media box and the page content stay in the file, so this is not
redaction. Resize either scales a page by 50, 75, 125, or 150 percent, or fits
it on Letter or A4 while keeping the aspect ratio and centering the content.
Text is not rasterized. Downloads stay explicit. This does not add OCR,
encryption, unlock, or redaction, and it does not close M0 gates. See
M1_GEOMETRY.md.

### ADR 038 — Show the backlog without publishing unfinished tool pages

Owner requested category-based discovery and Coming soon labels. Planned and
blocked tools are visible as non-interactive catalogue cards, searchable and
filterable alongside working pages, but excluded from route generation,
navigation and the command palette. Experimental Studio keeps an Experimental
badge. A route count is not an output-verification count. Inherited placeholders
and unverified security-sensitive operations are returned to planned status.
No new processing engine or remote service is introduced. See CATALOGUE_UI.md.

### ADR 039 — Keep static security headers bounded as routes grow

The expanded export generated a 23,864-character CSP rule. The local static
host ignored it because header-file lines are limited to 2000 characters, and
a browser privacy canary then navigated through a form that should have been
blocked. Preserve the CSP rather than weakening it: move generated executable
inline JavaScript into content-addressed same-origin static files, maintaining
parser order and original script bodies. Inert JSON data stays inline. The
offline manifest covers the new files, and the build refuses oversized header
rules. This introduces no runtime server or remote code. Browser hydration,
actual response headers, form blocking, privacy and offline behavior must all
pass before expansion resumes. See TOOL_FAILURES.md.

### ADR 040 — Recompress supported JPEG images inside the existing PDF worker

Owner evidence showed structural rewriting turning 507.3 KiB into 507.5 KiB.
Keep that result unpublished: `editMore('repack')` returns the original bytes
when the candidate is not smaller, and the page offers no download. For files
that do contain supported images, recompress plain DeviceRGB and DeviceGray
JPEG XObjects with jpeg-js 0.4.4 (BSD-3-Clause) in the same merge worker.
Long edges above 1600 pixels are reduced to 1600. Text, vectors, annotations,
and page boxes are not rewritten. Masked, CMYK, PNG, and other filters stay
byte-for-byte in the source object. A larger candidate is never offered as
compressed. This is not a second PDF renderer and does not rasterize pages.
M0 gates stay open.

### ADR 041 — Process images in the verified local-tools pack

Image decode, drawing, and ZIP packing ran on the page thread. Preview
addresses were not released when a new image replaced them, and JPEG output
was not tied to the advertised 80 percent quality. That work now runs in a
short-lived image worker shipped inside the existing `merge-pdf` pack, with
the same network lockdown and verified asset bytes. JPEG output uses 80
percent quality on a white background. Files over 20 MiB, edges over 8192
pixels, images over 16 million pixels, and GIFs with more than one frame are
refused. GIF first frame keeps the first frame and says so. Preview addresses
are revoked when the image is replaced or the page closes, and the job can be
cancelled. EXIF removal and image redaction stay unpublished. This is not a
second image engine, and image bytes are not sent off the device. M0 gates
stay open.

### ADR 041 — Process images in the verified local-tools pack

Image decode, drawing, and ZIP packing ran on the page thread. Preview
addresses were not released when a new image replaced them, and JPEG output
was not tied to the advertised 80 percent quality. That work now runs in a
short-lived image worker shipped inside the existing `merge-pdf` pack, with
the same network lockdown and verified asset bytes. JPEG output uses 80
percent quality on a white background. Files over 20 MiB, edges over 8192
pixels, images over 16 million pixels, and GIFs with more than one frame are
refused. GIF first frame keeps the first frame and says so. Preview addresses
are revoked when the image is replaced or the page closes, and the job can be
cancelled. EXIF removal and image redaction stay unpublished. This is not a
second image engine, and image bytes are not sent off the device. M0 gates
stay open.


### ADR 042 — Save original files locally only after an explicit action

The owner requested recent files that can be reopened hours later. Keep ephemeral
history by default; only the explicit “Save session on this device” action writes
original files and their names to IndexedDB. The separate session database is
bounded to five sessions and 64 MiB total, with restore and delete controls.
No password, extracted content, result history or tool options are persisted.
Favorites and sidebar preferences contain tool IDs/settings only. Saved files
are not encrypted by Kitolune, and the UI and privacy page say so. Quota failure
must leave the selected files usable and must not report a successful save.
See DASHBOARD_UI.md.

2026-11-04 compatibility correction: Windows WebKit rejects native IndexedDB
Blob/File writes (`UnknownError: Error preparing Blob/File data`). Explicit saves
now store bounded original ArrayBuffers with filename, MIME and modification
time, and reconstruct Files when restored. Readers retain support for older
File records; no database reset or automatic document save is introduced.

### ADR 043 — Serve the owner-requested static Vercel checkpoint

The owner explicitly requested Vercel hosting and a simple link. Ship only the
built static export; no runtime document server, source tree, credentials or
private fixture data are deployed. Translate the fully rendered `_headers`
policy into Vercel header rules, including worker network restrictions and
service-worker cache lifetime. Keep robots noindex and the preview toolbar off.
The new project is `kitolune` in the owner's existing Vercel team. The first CLI
deployment was automatically assigned to production by Vercel despite omitting
`--prod`; record that behavior rather than calling it a preview deployment.
Vercel assigned `kitolune.vercel.app`; this does not establish a registered brand
or approved canonical domain. Subsequent deployment targets are explicit. This
hosting checkpoint does not close the project's release or tool output gates.
See DEPLOYMENT_OPERATIONS.md and DASHBOARD_UI.md.

### ADR 044 — Process archives in the verified local-tools worker pack

ZIP packing and opening previously blocked the page thread, preventing useful
cancellation during synchronous library calls. Use the existing fflate dependency
inside a short-lived archive worker, shipped in the same integrity-checked
`merge-pdf` pack as the other local tool workers. Worker network access is locked
down before processing. Input File objects stay local; output buffers are
transferred back for explicit user downloads. Cancellation terminates the worker;
timeouts and failures release its listeners, object URL and buffers. Enforce
32 MiB per input, 64 MiB combined, 20 input files, and the existing 200-entry /
64 MiB expanded ZIP limits. This introduces no remote API or new dependency and
does not imply archive-integrity or full browser-matrix certification.

### ADR 045 — Reuse validated local PDF operations in bounded workflows

The owner requested repeatable workflows. Implement the independent WorkflowV1
DAG validator/runner and accessible linear editor before a visual canvas, as in
ADR 014. Reuse nine existing PDF operations and their verified local worker
pack. Split is terminal because it can produce ZIP output. Bound recipes,
files and retained intermediates; cancel terminates active work and discards
partial results. Retry uses preserved originals. Persist only explicitly saved
recipes; settings are disclosed and deletable. Do not introduce HTTP/code nodes,
security operations or cloud AI. Independent output, privacy and Chromium offline
tests pass; full browser/device and release gates remain open. See WORKFLOW_ENGINE.

### ADR 046 — Reject the first local generative model on output quality

A browser-only Transformers.js 4.3.2 / quantized flan-t5-small spike executes
without remote model requests, but only seven of eleven short factual questions
pass and one of two summaries invents unrelated content. Runtime feasibility is
not document correctness. Keep PDF summary/chat unavailable; do not ship this
candidate or substitute cloud processing (ADR 013). No model/runtime dependency
is added to the application. Retain reproducible scripts, pinned artifact hashes
and synthetic browser results in benchmarks/local-ai. A stronger local model must
pass the retained cases plus grounding, memory, cancel, offline, device, license
and static-pack integration gates before adoption. This is a failed candidate
gate, not evidence that local AI as a whole is infeasible.

### ADR 047 — Add a visual canvas over the existing workflow graph

The owner requested component connections as in n8n/DaVinci Resolve. Adopt
@xyflow/react 12.12.1 (MIT) as a lazily imported client editor, as anticipated
in ADR 014. Keep WorkflowV1 and the existing local runner as the execution
contract. React Flow coordinates are presentation state, not executable recipe
options. Canvas and Steps edit the same draft; node settings and keyboard
connection controls remain accessible. Explicit recipes preserve edges and
input ordering; coordinates reset when the canvas reopens. No automatic save
of documents, diagrams or preferences is introduced.

Reject cycles, duplicate/self links, unknown endpoints and split consumers.
Disconnected drafts remain editable but cannot execute or export as valid
recipes. A terminal download node is derived from each graph leaf; deleting
a real node/edge does not silently bypass it. Graph edits clear old output;
selection, pan, zoom and node movement do not. Lock graph edits during a job.
Existing worker isolation, cancellation, file limits and privacy rules apply.

The dependency scan finds no AGPL/GPL packages and no new unresolved notices;
six existing notice/review cases remain. Retain upstream license text verbatim,
including whitespace, in the generated notice bundle. Package, lockfile, full
notice output and license-scan evidence accompany the change. See WORKFLOW_ENGINE
for browser/size results and open platform gates.


### Local sentence-model pack — 2026-11-05 (Provisional)

Use the integrity-pinned all-MiniLM-L6-v2 model with Transformers.js 4.3.2 and
stable ONNX Runtime 1.31.1, packaged as optional static browser assets. The SDK
browser distribution and runtime notices are verified during build, without a
native Node inference dependency. Keep AI code/models out of automatic shell
precaching; retain AI route HTML in the shell. A network-disabled processing
worker receives only verified in-memory model/runtime buffers. Documents and
embeddings remain ephemeral, with no cloud fallback. The same offline pack and
registry contracts serve both semantic tools.

Evidence: LOCAL_AI_TOOLS.md and benchmarks/local-embeddings. This permits the
experimental sentence-matching spike, not generative summary/chat or sensitive
operations. Physical-device, wider quality and peak-memory gates remain open.

### Screenshot Studio projects — 2026-11-05

Extend the existing network-disabled image worker and cancellable image-job
contract for the local composition editor; no second renderer, library or cloud
service is introduced. Explicit version-1 JSON project downloads contain the
original raster image plus validated composition/layer data. They are not
silently stored in IndexedDB or localStorage. Only bounded still PNG/JPEG/WebP
payloads are accepted; arbitrary URLs and SVG are refused. Signature, intrinsic
size and design checks run before raster decoding and again at the worker
boundary. Windows WebKit without worker canvas gets an unsupported message.
Evidence, limitations and remaining editor scope: SCREENSHOT_STUDIO.md.

### Local screenshot analysis and finishing controls — 2026-11-05

Keep source analysis inside the existing network-disabled image worker. Bound
its pixel sample and thumbnails to 128 × 128, validate returned metadata/PNG
bounds, and use the renderer's own geometry for enlargement/clipping diagnostics.
No OCR, generative inference, upload or remote asset service is involved. Retain
version-1 project compatibility by normalizing absent finishing fields to neutral
defaults. Presets, palette matching and canvas fitting are explicit undoable edits;
source imports preserve selected presentation settings while resetting source-
specific crop/rotation/annotations. Generic frames use original canvas geometry.
The shared tool chrome now owns the visible H1; static-export checks continue to
require a real H1 for every audited route. See SCREENSHOT_STUDIO.md.

### Owner-supplied brand artwork — 2026-11-05

Use the owner's supplied light/dark PNG artwork as the source of truth. Local
palette-mask smoothing and MIT-licensed VTracer produce self-contained SVG paths;
no embedded bitmap, remote font or runtime tracing dependency is introduced.
Preserve the original PNGs. CSS selects the wordmark for explicit/system themes;
collapsed navigation and browser/install icons use only the cropped symbol.
Keep tool pages compact without restoring a duplicate brand/title row. This
artwork approval does not establish trademark or domain clearance. Asset details
and conversion parameters: apps/web/public/branding/README.md. Tool registry
capabilities and processing/privacy behavior are unchanged.

### Categorization model feasibility gate — 2026-11-05

Do not reuse sentence embeddings as a general classifier after the local
six-case probe failed both software examples. Keep the candidate NLI classifier
isolated under benchmarks/local-categorization until its optional chunked-pack,
privacy, input/output validation, cold-offline, memory and UI integration gates
are verified. The pinned Apache-2.0 upstream NLI model is a candidate, not an
approved production pack or a replacement for generative summary/chat.

### Business calculators and theme consistency — 2026-11-05

Reuse the network-disabled string worker, registry parameters, abort protocol
and explicit download lifecycle for the first 16 business calculators. Use
fixed-point decimal money and documented rounding; show mortgage schedules and
export CSV without silently dropping rows. Keep all routes noindex/implemented,
not released. Full business parity remains 35 reference capabilities and is
tracked in BUSINESS_TOOLS; this batch does not certify GST/POS or document editors.

Keep synchronous saved theme choices authoritative across navigation, with
IndexedDB fallback only when no valid synchronous preference exists. Persist the
choice before the view-transition callback. Scope palette declarations to root
and body together after the reproducible WebKit inherited-token failure; keep
the existing palette, wave animation and reduced-motion behavior. Browser
regressions cover explicit/system modes, immediate navigation, legacy preference
reads and conflicting saved preferences. No processing privacy policy changes.

### Campaign links and explicit interest units — 2026-11-05

Reuse the string-worker protocol for UTM URL construction. Never visit generated
links; reject credentials, non-HTTP(S) schemes, controls and oversized values.
Use URL/URLSearchParams for encoding and preserve unrelated query values/hash.
Keep the existing simple-interest URL while categorizing it under Business;
static route generation follows route prefixes so the old link remains exported.
Use shared fixed-point helpers for interest and state the 365-day convention.
Neither tool adds storage, a dependency, analytics or a new engine pack.

### Shared business documents — 2026-11-06

Reuse the existing PDF worker and invoice dispatch for ten structured document
kinds; preserve the old invoice URL and remove the old export truncation. Share
fixed-point accounting, validate imports again inside the worker, and reject
unsupported fields/characters rather than discarding them. Projects remain
explicit downloads, with no autosave. Keep UI theme separate from the white
exported document. Print rules apply only when a document paper is present and
use a named page so they cannot blank other tools. Native print and PDF export
are separate output paths. Request a bounded 1,080-edge document preview while
retaining the 720-edge default for existing page tools. Windows WebKit lacks the
required page-image canvas support; retain live layout and correct PDF downloads.
No second renderer, cloud service or runtime dependency was added. See
BUSINESS_DOCUMENTS for evidence and limits.

### Local codes — 2026-11-06

The isolated bwip-js/ZXing spike independently round-tripped QR, Unicode,
contacts and five barcode formats before SDK adoption. Use the generic MIT
distribution, six named encoders and a dedicated network-disabled worker;
reuse the integrity-checked tools pack and cancellation protocol. Keep ZXing
test-only. Retain both bwip-js and BWIPP copyright notices. No remote QR redirect
or visitor tracking, input persistence or generated HTML injection is added.
Reject invalid check digits, weak color contrast and insufficient PNG resolution.
See BUSINESS_CODES for limits and the distinction between ideal-grid decoding
and automatic finder detection. Physical scanner certification remains open.

### Signature extraction without worker-canvas dependence — 2026-11-06

Reuse the existing image job/worker contract. Bounded browser-native decoding
feeds RGBA to the worker; matching, edge connectivity, matting, crop and PNG
encoding stay there. This supports the tested Windows WebKit build without
OffscreenCanvas. Reuse the already-resolved MIT PNG encoder with its verified
default-export, lossless API; do not use its failing encodeLL path or introduce
a second rendering engine. Keep optional WebP an explicit browser-native export
with an accurate unsupported message. Originals stay unchanged and ephemeral.
See SIGNATURE_EXTRACTION for tests, limits and the separately preserved general
image-compressor limitation. No security-redaction or signature-validity claim.

### Quantity-only delivery and time documents — 2026-11-06

Extend the shared document schema/editor/renderer rather than copying a new
invoice engine. A shared quantity-only predicate excludes monetary columns and
totals; a dated-lines predicate covers expenses and timesheets. Validate each
timesheet date inside its selected period and sum daily decimal hours exactly,
with an explicit 24-hour recorded-day limit. Keep receiver acknowledgment as
plain text, without digital-signature or payroll claims. Existing hourly
invoices can still aggregate monthly hours. Preserve source JSON fields and
explicit save behavior. Preview description alignment applies to dated tables;
currency labels are omitted for quantity-only documents. No new engine or
dependency; see BUSINESS_DOCUMENTS for output and browser evidence.

### Generic tax split - 2026-11-06

Reuse fixed-point decimal helpers and the existing string worker. Allocate
rounded tax into two distinct plain-text components, with B as the exact
remainder after rounding A. Keep included and added tax explicit. Do not infer
GST rates or statutory component liability from this generic calculator; GST
invoice remains a separate capability. No new engine or dependency.

### Canonical domain kitolune.com — 2026-11-06

The owner bought `kitolune.com` and attached it to the Vercel project. It is the
canonical origin: use it for `NEXT_PUBLIC_SITE_URL`, and redirect
`kitolune.ayushh.in` and `kitolune.vercel.app` to it before indexing begins. `www`
and `http` already redirect to the apex. Preliminary WIPO screening found no exact
record and several near marks, including KITSUNE in India (classes 9, 35, 42).
That is not legal clearance: the IP India search, attorney review and social-handle
checks remain open, and no page claims name ownership. Indexing stays gated on
per-tool release approval.

### Owner release of the whole site — 2026-11-07

The owner chose to index every working tool before each one closes the full
Definition of Done, and set the public contact to an email address with no name.
Reviews record this as `owner-released`, separate from `passed`, so the registry
never claims test evidence it lacks. Experimental tools stay out of search. The
risk is many short pages at launch; expand thin pages from Search Console data.

### Consent-gated Microsoft Clarity on information pages — 2026-11-07

The owner chose Clarity after being told it conflicts with the rule against sending
private content to analytics. It is limited to About, How it works, Changelog and
guides, and loads only after a visitor selects Allow, because Clarity otherwise runs
in a no-cookie mode. Ad storage stays denied.

Tool pages, Workflows and Home are excluded. Home lists dropped and saved filenames,
so it stays out even though the owner offered it. The CSP is widened only for the
allowed routes, so it blocks Clarity everywhere else, and leaving an allowed page by
client navigation forces a reload to stop the recorder. The service worker passes
only Clarity's hosts. The owner should set Clarity's masking to Strict in its
dashboard. Disclosure and the
off switch live at `/analytics/`, and the Privacy page links there.
Widening this list requires a new decision here. Upgrade path: move to
cookieless first-party analytics if Clarity adds little.

### Feedback form through a Vercel Function and Resend — 2026-11-08

The owner wanted feedback by email without publishing their address. A form on
`/contact/` posts the visitor's message, chosen type, page path and optional reply
email to `/api/feedback`, a Vercel Function on the same origin. The function emails
the owner through Resend. The owner's address and the Resend key exist only as Vercel
environment variables (`RESEND_API_KEY`, `FEEDBACK_TO`, optional `FEEDBACK_FROM`).

This is the one place typed text leaves the browser, so it only happens when the
visitor presses Send feedback, the form says where the message goes, and the Privacy
page lists it. No tool page, file or document text is involved. The CSP stays
`connect-src 'self'`; the service worker passes only same-origin POSTs to that path.
The owner's email was removed from the Contact page and the Organization data.
Spam control is a hidden field plus Resend's 100-a-day free limit; add rate limiting
if abuse appears.

### Analytics on by default on information pages — 2026-11-10

Supersedes the consent gate in "Consent-gated Microsoft Clarity on information pages". The owner
chose opt-out after seeing no sessions under opt-in, and was told this is a legal exposure for EU
and UK visitors. Clarity, Vercel Web Analytics and Speed Insights now start on the same pages
(About, How it works, Changelog, guides) without a click. A one-time notice fades after eight
seconds, pauses while hovered or focused, and offers Turn off; `/analytics/` has the switch.

The page list, CSP and service-worker rules are unchanged, so tool pages, Workflows and Home
still never load them. No consent signal is sent to Clarity unless the visitor pressed Allow in
the old banner, so Clarity's consent mode keeps EEA, UK and Swiss visitors cookieless. Masking
should stay Strict in the Clarity dashboard. Upgrade path: a consent banner for EU visitors if
the exposure matters, or drop Clarity for cookieless counts only.

### Cookieless visit counts on every page — 2026-11-10

The owner asked for traffic numbers from tool pages and Home. Vercel Web Analytics now runs on
every page under the same off switch. It is same-origin and cookieless, and a `beforeSend` hook
drops the query and hash, so it sends only the path, referrer, device type and rough location,
never page content, filenames or typed text. Clarity and Speed Insights stay limited to the
information pages above, and the CSP is unchanged. The one-time notice now shows on whichever page
a visitor opens first. Upgrade path: drop the counter from tool pages if the owner wants the
strict "nothing leaves the tool page" promise back.

### Duplicate tool pages stay out of search — 2026-11-12

Search Console reported five tool pages as crawled but not indexed. One of them, JSON viewer,
runs the same transform as Format JSON, so no amount of copy makes it a different page. It is
removed from `toolSeoReviews`, which makes it noindex, drops it from the sitemap and removes its
structured data; the tool itself still works. The other four (JSON validator, HTML encode, Hex to
binary, Hex viewer) are distinct, so they got written guides and network-intercept cases instead.
Other pairs that share one code path (hash-generator/checksum-calculator,
unicode-converter/unicode-inspector) stay indexed until Google flags them or the owner decides.

### Document, OCR and media tools without new services — 2026-12-02

Closes the largest gaps against the reference catalogue while keeping every byte on the device.

- **OCR.** Tesseract.js 7.0.0 and tesseract.js-core 7.0.0 (Apache-2.0) with the English
  `tessdata_best` integer model from `@tesseract.js-data/eng` 1.0.0 (MIT packaging, Apache-2.0
  data). Transitive packages are MIT or Apache-2.0. Versions are pinned exactly. Only the three
  LSTM core builds and the model are copied to `/ocr/` by `scripts/prepare-ocr-assets.mjs`; the
  library's CDN defaults are overridden and `connect-src 'self'` blocks them regardless. The
  14.8 MB `ocr` pack is outside the core offline shell and can be cached like `local-ai`. The
  funding-banner postinstall script is disabled in `pnpm-workspace.yaml`. Output is text, not a
  searchable PDF. Upgrade path: more languages as separate model packs.
- **Office and web conversion.** PDF to Word writes a minimal Office Open XML package with fflate
  (already a dependency); PDF to HTML, PDF to Markdown and Summarize PDF read the text layer with
  PDFium. Markdown, HTML and CSV to PDF reuse the Text to PDF writer, which now replaces characters
  its standard font cannot encode instead of failing, and has a monospace mode for tables. Layout,
  images and tables are not rebuilt; each page says so. Word to PDF still needs a layout engine and
  stays planned.
- **Summaries.** Extractive only: sentences are scored by content-word frequency. No model, no
  generated text, so nothing can be invented.
- **Forms.** Fill PDF forms uses pdf-lib's AcroForm API on the main thread; XFA is not supported
  and encrypted files are refused.
- **Media.** A new `media` category decodes audio with the browser's Web Audio decoder and edits
  PCM with tested pure functions, writing 16-bit WAV. Video tools read frames through a `<video>`
  element. The CSP gains `media-src 'self' blob:` so local previews can play. Re-encoding video
  (trim, compress, convert) needs an encoder library and remains planned.

### Second tool batch: converters, clocks, image effects and HMAC tools — 2026-12-02

- **YAML.** `yaml` 2.9.1 (ISC, no runtime dependencies), pinned exactly, parses and writes YAML in
  the string worker. Alias expansion is capped at 100 to stop "billion laughs" input; merge keys
  (`<<`) are enabled. Comments are not round-tripped, and the tool pages say so.
- **Formatters without new packages.** SQL, CSS and XML formatting, curl conversion, JSON Schema
  inference and network calculators are small, unit-tested functions. The XML checker tests
  well-formedness only; it is not a schema validator.
- **TOTP and JWT.** WebCrypto HMAC in the network-locked string worker, verified against the RFC 6238
  test vectors and the published HS256 example. Secrets are not stored. Asymmetric JWT algorithms
  are out of scope.
- **Clocks and metronome.** Browser timers and the Web Audio clock (look-ahead scheduling); no time
  service is contacted. World clock offsets come from the browser's own time zone data.
- **Image effects and format pages.** Per-pixel effects are pure functions run in the image worker;
  format pages (JPG/PNG/WebP/AVIF/BMP) reuse the browser's decoder and encoders.

### Student kits: size targets, scans and exam photos — 2026-12-02

- **Size targets.** Scans to PDF, Make PDF fit a size limit and the exam photo resizer reach a byte
  limit by binary-searching JPEG quality on an OffscreenCanvas, then lowering resolution in steps.
  The search is a tested pure function (`lib/size-target.ts`). PDFs are built by the existing
  pdf-lib worker (`images`, `merge`, `number`), so no new dependency was added.
- **Rasterizing to fit.** Make PDF fit a size limit first recompresses photos and keeps text. Only
  when that is not enough does it redraw each page as a JPEG on A4. The result page says that text
  can no longer be selected, and the original is never changed.
- **Exam presets.** Only the NTA NEET (UG) 2026 Information Bulletin is used as a source (photo
  JPG 10–200 KB, signature JPG 10–100 KB). Third-party pages disagree about JEE limits, so no JEE
  preset is shipped; a Custom rule takes the numbers from the user's own notice. Pixel sizes are
  our choice for the stated 3.5 × 4.5 cm and 3.5 × 1.5 cm shapes.
- **Previews.** Page thumbnails of the input and of every PDF result are drawn with the existing
  PDFium preview engine, so people check the output before downloading. OCR output is shown as
  the page image with an invisible SVG text layer (`textLength` per line), so text can be selected
  on the page itself.
### Searchable scans and PDF export coverage — 2026-12-03

- The pinned Tesseract worker emits a searchable PDF for each rasterized page.
  PDFium supplies a 300 DPI image and the existing merge worker joins the
  per-page PDFs. This keeps an image of each page and searchable recognized text.
  It is a scan conversion and does not preserve interactive PDF features.
  Searchable export requires an unencrypted document of at most 20 pages. Larger
  documents keep the existing first-20-page text workflow with an explicit notice.
- OCR now has its own integrity-checked installer in Offline setup. PDF OCR also
  needs the PDF Studio rendering pack. No new package was added for OCR, WebP,
  or counting pages by displayed orientation.
- The ZetaOffice client-side PDF example is a plausible Office engine candidate.
  Its documented server configuration requires COOP and COEP. In the upstream
  demo on December 3, the default CDN exposed a 161,667,499-byte `soffice.wasm`
  and 99,520,604-byte `soffice.data` with identity encoding. Both exceed the
  project's 25 MiB per-file static asset limit. Adoption needs a pinned,
  license-reviewed distribution, integrity-checked self-hosting compatible with
  that limit, and a Word, spreadsheet, and presentation fidelity corpus.
  [ZetaOffice conversion example](https://github.com/allotropia/zetajs/blob/main/examples/convertpdf/README.md)

### OCR text layer over the original pages; Studio editing — 2026-12-03

- Supersedes the per-page Tesseract PDF above. Tesseract now returns word boxes
  only. The PDF worker (`ocr-layer`, pdf-lib) draws each recognized word as
  invisible text (render mode 3, Helvetica, horizontally scaled to the word box)
  over the original page. Original page content, images, links and form fields
  are kept; output size stays near the input size, which lifts the 20-page
  limit to the existing 1,000-page / 32 MiB PDF input limit. Words sharing a
  line share one font size so readers join them into one text run. Characters
  outside WinAnsi become "?" in the layer; the text download keeps them. A
  digital signature on the input no longer validates after the rewrite.
- PDF Studio uses the EmbedPDF annotation plugin's built-in tools; no new
  package. Rotate page and Delete page export the edited copy, run the existing
  rotate/delete worker operations and reopen the result, so marks survive and
  undo history restarts.

### PDF inspection, extraction and qpdf runtime rerun — 2026-12-03

The structure inspector uses the local PDF parser for unlocked documents and
reports only the PDF header and its encryption state for locked files. The
attachment extractor limits expanded data to 16 MiB and uses flattened ZIP
names. Embedded image extraction exports supported objects without rasterizing
whole PDF pages. The PDF TIFF mode uses the existing image worker to encode
uncompressed RGB with the requested DPI. [TIFF 6.0 specification](https://printtechnologies.org/standards/files/tiff-v6.pdf#page=24)

The temporary qpdf fixture worker claims its benchmark client, and the harness
waits for activation before navigating under service-worker control. The
production service worker still establishes control by navigation. The rerun
matched both pinned source rebuild artifacts and independently reopened the
authenticated output with Poppler. It exercises a synthetic AES-256 fixture and
leaves the wider production encryption and redaction verification gates open.
