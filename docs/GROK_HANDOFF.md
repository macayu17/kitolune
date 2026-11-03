# Kitolune — Cursor / Grok handoff

## Stop point

The owner asked Codex to stop and hand over. **Resume in `F:\kitolune`.**
Observed branch: `main`; HEAD: `ed35065` (`docs: describe Kitolune for the people using it`).
The worktree is very dirty and includes substantial inherited Grok/Cursor work.
No commit, push, deployment or cleanup was performed in this continuation.
Preserve all tracked and untracked owner work. Do not reset, regenerate the app,
or treat all uncommitted changes as Codex changes.

**Latest source is not the same as the running preview.** The last build predates
the final form-label fix and compression guard. Those final source changes pass
unit tests, lint and typecheck, but have not been rebuilt or browser-verified.

## Owner's current priorities

1. Finish real, useful tools from Jellykit (called Jellycat by the owner),
   Hell Yeah PDF and I Hate PDF. Test every operation and retain failures.
2. Fix genuine PDF compression. The owner observed **507.3 KiB becoming
   507.5 KiB**. Structural rewriting alone is not satisfactory compression.
3. Follow **the tool placement, grouping and availability** at
   <https://hellyeahpdf.vercel.app/dashboard>. This is a UX request, not a request
   to copy its visual styling. Preserve the local portfolio fonts.
4. Keep unavailable tools visibly tagged **Coming soon**, without fake working
   pages. Complete coherent batches quickly and verify actual outputs.

Owner explicitly authorized expansion beyond the original M0-only prompt.
Privacy, document correctness, static export and security gates still apply.
Read AGENTS.md, README.md, docs/CODEX_START_HERE.md, ADR_LOG.md and ROADMAP.md.

## Counts — distinguish inventory from verified functionality

Observed current source registry:

| Scope | Count |
| --- | ---: |
| Saved Jellykit reference entries | 496 |
| Reference entries mapped to implemented code | 180 |
| Reference entries mapped to experimental code | 3 |
| Reference entries still planned | 312 |
| Reference entries blocked | 1 |
| Entire Kitolune registry, including extra existing/planned capabilities | 582 |
| Registry entries marked implemented | 224 |
| Registry entries marked experimental (`spike`) | 2 |
| Registry planned / blocked | 355 / 1 |

**Implemented is not independently verified.** Many inherited tools remain
untested or incomplete. Reference aliases can share one canonical implementation;
the two scopes above must not be added together or presented as completed tools.
Compression is now experimental; Studio is the other experimental local route.

`data/tool_verification.json` tracks every saved reference entry, its canonical
ID, implementation state, verification evidence and retained issues. Its evidence
is incomplete: new math browser results and later audit findings still need
reconciliation. Do not convert not-run rows to passing based on route existence.

Commands:

```powershell
pnpm update:tools  # reconciles registry mappings while retaining evidence/issues
pnpm check:tools   # detects mapping/status drift
```

`data/jellykit-tools.json` is the saved 496-entry reference snapshot.
`data/tool_reference_aliases.json` maps known alternate names.
`data/tool_catalog.csv` is a separate, older 418-row backlog and is not fully
synchronized with the expanded registry. Do not use it as a completed-tool count.

## What changed in this continuation

- Narrower homepage/forms, compact upload area, six quick-access cards, category
  and availability filters, search, non-clickable Coming soon cards and an
  Experimental badge. No remote fonts; Paper Mono and Doto were preserved.
- Added the full reference inventory to planned registry coverage. Unknown text
  operations now fail instead of returning unchanged input as a fake result.
- Corrected CSV parsing/serialization for quoted commas, quotes, multiline cells,
  union-of-keys JSON export, duplicate headers, malformed input and limits.
- Added a shared private text/data worker, cancellation, 15-second timeout,
  bounded named fields and outputs, correct download MIME/extensions and cleanup.
- Fixed 13 numeric audit failures, including ratio simplification, zero-interest
  loans, invalid/empty numbers and dates. Added specific field labels.
- Added 15 math utilities: prime/factorization/next-prime, GCD/LCM, factorial,
  powers/roots, logarithms, modulo/remainder, real/complex quadratic roots,
  exact fractions, weighted average, proportions, two-pack unit-price comparison,
  resolution/PPI, duration totals/ISO output, working days with supplied holidays,
  and date addition/subtraction. These have unit contracts and browser tests.
- Added a shared client-readiness guard after WebKit showed pre-hydration input
  loss. Added a separate guard against delayed preferences replacing a newer
  theme selection. Latest cross-browser retest remains outstanding.
- Fixed a serious CSP scaling defect: the global inline-script hash list grew
  beyond the static host's 2000-character header-line limit and was discarded.
  Build now externalizes generated classic scripts into hashed local assets,
  preserves modules inline with hashes, excludes inert JSON from CSP hashes,
  and refuses oversized header rules. Privacy/form blocking passed afterward.
- Reused the same compact header tool array for navigation and command search,
  reducing repeated serialized metadata.
- Final source compression guard: `editMore('repack')` retains original bytes
  when rewriting is not smaller; RepackTool suppresses a non-reducing download,
  adds busy/cancel/output cleanup and describes the limited lossless method.
  **Genuine image compression has not been implemented.**

## Exact validation state

Latest source checks: **232 unit tests passed; lint passed; typecheck passed.**

Earlier protected build: **24 Chromium browser tests passed** across CSV output,
Python CSV validation, cancellation, privacy, restored CSP, offline merge,
offline text processing, Studio installation/rendering, catalogue and navigation.
Local static routing and actual CSP response-header checks passed.

Latest broad browser run, BEFORE the final label/compression source fixes:
**45 passed / 7 failed**, output `.bench/expansion/math-browser/`.

Failures:

- Exponent and fraction tools: exact label lookup could not find the operation
  select because the wrapping label included option text.
- Weighted average, durations and working days: label lookup changed after
  textarea values changed.
- The all-math mobile/keyboard and all-math offline tests consequently failed.

Final source fix gives fields separate `<label htmlFor>` and stable control IDs.
**It has not yet been rebuilt or rerun in a browser.** Do not claim these failures
are resolved until the rerun passes.

An earlier WebKit subset had **4 passes / 8 failures** involving input readiness,
theme selection and a CRLF preservation assertion. Readiness and test assertions
were subsequently corrected, but there has been no fresh WebKit pass proving all
of those fixes. Windows WebKit also lacks service-worker/worker-canvas coverage;
it is not real Safari. Firefox historically crashes before navigation on this
host. Physical phones and real Safari remain unverified.

New `e2e/compression.spec.ts` has two actual-output checks (no larger result;
successful smaller result preserves text), **not run yet**.

Latest successful build before the final edits:

- 231 generated Next pages; 232 processed HTML files including fallback output.
- Offline shell `315aede97d04bd9b`: 976 assets, 24,506,431 bytes.
- Shared processing pack `f38503a063e92436`: 526,853 bytes.
- Studio pack: 5,026,988 bytes. PDFium WASM: 4,646,932 bytes.
- These hashes/sizes are historical after the final source changes.

## Immediate next actions

1. Stop the preview before rebuilding; verify final labels and compression guard.
   Run math, data, compression, privacy and offline browser tests. Fix real
   failures without weakening assertions or mocking processing results.
2. Implement genuine compression. Current route only rewrites PDF structure.
   A bounded feasibility path is recompressing/downsampling supported embedded
   JPEG images while retaining text/vectors/page geometry. Inspect pdf-lib APIs
   and PDF filters/colorspaces first; benchmark before adopting a new engine.
   Unsupported color/mask/filter cases must be preserved or explicitly refused.
   Do not silently rasterize a whole document and lose text, forms or annotations.
   Never offer a larger output as compressed. Measure actual reduction and
   independently verify text, structure and visual fidelity.
3. Implement the requested dashboard organization, then continue tool batches.
   Use the reference observations below; avoid another font/color redesign.
4. Audit inherited file/image/text engines before treating their registry flags
   as complete. Maintain per-tool good/bad/large/cancel/privacy/offline/output
   evidence and accurate browser support.

## Dashboard UX reference observed live

Firecrawl successfully read the supplied dashboard; the normal web reader could
not. The dashboard has search at the top, a prominent quick-start tool area,
then workflow filters and clearly separated sections:

- Scan & Workflow
- Page Management
- Edit & Annotate
- Convert to PDF
- Convert to Other
- Security & Privacy
- AI Tools
- Business
- Collaborate & Share

Unavailable reference features use Soon labels. Its advertised aggregate count
and privacy/output claims were not independently tested. Do not copy fake size
reduction percentages or claim feature parity based on titles.

The compression page describes recompressing photos/scans while keeping text
and drawings sharp. Kitolune currently does not do that.

Kitolune still groups PDFs largely as one flat list; desktop sidebar/location
are hidden by CSS and tool pages mainly expose Home/search for switching.
Requested workflow grouping and persistent tool access **are not implemented**.
Adapt the structure for Kitolune's PDF/Image/Text/etc. families, with honest
availability, clear active tool and useful transitions. Reuse existing private
PDF session context where appropriate; no server uploads or document persistence.

## Known inherited defects / risk areas

- `file-bench.tsx`: data URI encoding silently slices to 100,000 bytes; ZIP
  decompression has no preflight expansion bound; file operations run on the
  main thread without cancellation; output URLs lack cleanup. Duplicate finder
  lists hashes rather than grouping; batch rename prepares names only.
- `image-bench.tsx`: main-thread decoding/canvas and ZIP work, weak input/pixel
  bounds and incomplete cleanup/cancel behavior. Compression passes quality 0.15
  while registry copy describes 80 percent. Audit actual pixels/alpha/formats.
- `string-tools.ts`: inherited Base64 uses btoa/atob without full Unicode
  handling; JWT decoder does not fulfill its header-and-payload description;
  JSON diff is serialization/order dependent; Markdown support is minimal.
- Seven drafts stay Coming soon: ULID, contrast, palette generation, HTML/CSS
  minifiers, EXIF removal and image redaction. Do not restore merely by deleting
  a status override.
- Security tools remain gated. Encrypt is blocked; secure redaction, metadata
  wiping, OCR and Office conversion require their own output/engine checks.
- Six original unresolved license notices/review concerns and broader M0 gates
  were not resolved in this continuation. `entities@9.0.0` is newly explicit in
  web/registry (BSD-2-Clause, no dependencies, Node >=20.19); full license scan
  has not been rerun after this addition.
- Dynamic utility pages currently filter status `implemented`; moving a tool
  to verified/released may require correcting route generation. Test export
  coverage against the registry, not just the old 26-route export check.

See `docs/TOOL_FAILURES.md` for retained findings. Update it and the JSON ledger
with actual results rather than erasing failures after a fix.

## Important files

| Area | Files |
| --- | --- |
| Plan / evidence | `docs/TOOL_EXPANSION_PLAN.md`, `docs/TOOL_FAILURES.md`, `data/tool_verification.json` |
| Registry / controls | `packages/tool-registry/src/{tools,local-tools,planned-tools,more-tools,schema,string-parameters}.ts` |
| Reference mapping | `data/jellykit-tools.json`, `data/tool_reference_aliases.json`, `scripts/sync-tool-verification.mjs` |
| Shared text engine | `apps/web/src/lib/{string-tools,data-tools,numeric-tools,math-tools}.ts` |
| Worker contracts | `packages/processing-core/src/{string-request,string-runner}.ts`, `apps/web/src/workers/string.worker.ts` |
| UI / readiness | `string-bench.tsx`, `tool-body.tsx`, `theme-toggle.tsx`, `packages/ui/src/use-client-ready.ts` |
| Compression | `reference-tools.tsx` RepackTool, `packages/pdf-engine/src/more-ops.ts` editMore, `e2e/compression.spec.ts` |
| Discovery UX | `app/page.tsx`, `tool-catalogue.tsx`, `site-header.tsx`, `workspace-navigation.tsx`, `tool-page-frame.tsx`, globals.css |
| Build / privacy | `scripts/{externalize-inline-scripts,bundle-worker,write-service-worker,check-cloudflare-routing}.mjs`, ADR 038/039 |
| New tests | `tests/{data-tools,numeric-tools,math-tools,externalize-scripts}.test.ts`, core string tests, `e2e/{data-tools,math-tools,catalogue,compression}.spec.ts` |

## Windows commands and preview

```powershell
$env:Path = 'D:\nvm\v24.16.0;' + $env:Path
$env:PLAYWRIGHT_BROWSERS_PATH = 'F:\kitolune-m0\.bench\browsers'
$env:WRANGLER_SEND_METRICS = 'false'
pnpm test
pnpm lint
pnpm typecheck
pnpm update:tools
pnpm check:tools
pnpm build
pnpm exec playwright test e2e/math-tools.spec.ts e2e/data-tools.spec.ts e2e/compression.spec.ts e2e/privacy.spec.ts e2e/offline.spec.ts --project=chromium
```

Preview was left running at **http://127.0.0.1:4186/**, with isolated state
`.bench/preview-state`. It serves the last build, not final unbuilt source fixes.
At handoff its pnpm root PID was 8792; **verify the current command line before
stopping any PID**. Never kill unrelated Node/Cursor processes.

Stop this preview before the next build: Wrangler snapshots an asset index and
can otherwise serve stale/404 hashed assets. Restart after building:

```powershell
pnpm exec wrangler dev --ip 127.0.0.1 --port 4186 --persist-to .bench/preview-state --log-level warn
```

Playwright uses 4183 and manages its own server. Routing checks use 8798 with
isolated `.bench/routing-state` to avoid SQLite state locks. Do not run multiple
Wrangler instances against the same persistence directory.

`F:\kitolune-m0` is an older worktree still holding browser binaries; it is not
the active product directory. Do not delete it during this handoff. Do not build
while a browser suite or preview is using the export. Heavy traces/screenshots
are ignored under `.bench/`; original owner benchmark directories were retained.

The owner requested the pause. No further Codex edits or test jobs should be
started after this handoff; leave the preview available for inspection.
