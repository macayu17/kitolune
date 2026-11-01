# M0 handoff — 2026-11-01

**Historical snapshot, superseded by [M0_REPORT.md](M0_REPORT.md).** The Kitolune
Cursor agent and its descendants were stopped with owner authorization. Its
foundation is preserved in `a6d6b9b`; tested continuation is in `F:\kitolune` on
`m0/foundation`. The private repository exists, but the remote `main` ref was
empty when checked; the old "local and remote" assertion below was not verified.
Do not treat the old process warning or test status as current.

Snapshot taken at 12:57 IST from the working tree on `F:\kitolune`. A background Opus agent
was still writing files at that time. **Stop it before you start, then re-run `git status`**:
anything newer than 12:57 is not described here.

Seen after the snapshot (13:02), not reviewed or run: `packages/pdf-engine/src/merge.test.ts`,
`tests/contrast.test.ts`, `packages/testing-fixtures/src/benchmark-pdf.ts` (and an updated
`testing-fixtures/src/index.ts`). `.wrangler/` local state from a `wrangler dev` run also appeared
at 12:57, so the routing check was probably run; its result is unknown.

Session report format from `AGENTS.md`: Milestone | Changes | Tests run + outcomes |
Performance/size measurements | Privacy audit | Known limitations | Registry/ADR updates | Next action.

## Milestone

M0 only (`prompts/01_START_CODEX.md`, `docs/CODEX_START_HERE.md`). Foundation and part of the
vertical slice exist. No gate (G0–G3) has evidence yet. Do not start M1.

## Repository state

- Private GitHub repo: <https://github.com/macayu17/kitolune> (`origin`, visibility PRIVATE).
- Only commit, local and remote: `589f549 docs: preserve Kitolune specification and M0 plan`.
- Everything below is **uncommitted on `main`**. No branch, no PR, nothing pushed.
- Only tracked file changed: `.gitignore` (adds `apps/web/public/pdfium/`,
  `apps/web/public/workers/`, `benchmarks/tools/`, `benchmarks/harness/out/`).
- `pnpm-lock.yaml` exists and is untracked; commit it with the code.

## Environment observed

| Item | Value |
|---|---|
| Node on PATH for pnpm | v22.22.3 (an earlier shell showed v24.22.1). `engines.node >=24` only warns. |
| pnpm | 11.22.0 |
| Docker | 29.9.2 |
| Native qpdf | not installed |
| Emscripten (`emcc`) | not installed |
| Official qpdf release seen | v12.4.2, includes `qpdf-12.4.2-msvc64.zip` and `qpdf-12.4.2.sha256` |

## Install fix (done)

pnpm 11 ignores `package.json#pnpm`. The first install timed out fetching `@embedpdf/engines`.
The second stopped with `ERR_PNPM_IGNORED_BUILDS` for `esbuild@0.28.2` and `workerd@1.20261023.1`.
Fixed with `allowBuilds` in `pnpm-workspace.yaml` (`esbuild`, `workerd`, `sharp`: true). The
obsolete `pnpm` field was removed from `package.json`, which now also has `"type": "module"`.

## Pinned versions

next 16.4.3, react/react-dom 19.3.1, typescript 5.9.3 (not 7: typescript-eslint 8.72.1 needs
<6.1), tailwindcss + @tailwindcss/postcss 4.3.3, pdf-lib 1.17.1, zod 4.6.7, geist 1.9.0,
@radix-ui/react-dialog 1.3.1, lucide-react 1.66.0 (installed, currently unused),
@embedpdf/{core,engines,pdfium,plugin-document-manager,plugin-render,plugin-scroll,plugin-search,
plugin-viewport,plugin-zoom} 2.15.1 (stable v2; **not** `@embedpdf/react` 3.0.0-next),
vitest 5.0.5, @playwright/test 1.64.1, @axe-core/playwright 4.14.0, eslint 9.39.5 (deprecated
upstream) + @eslint/js 9.39.5, typescript-eslint 8.72.1, prettier 3.9.10, esbuild 0.28.2,
serve 14.2.6, wrangler 4.156.0, pdfjs-dist 6.4.299 (dev/benchmark only),
@mssio/qpdf-wasm 1.1.0 (dev/spike only; Apache-2.0; bundles qpdf 12.4.2; not an official qpdf build).

## Changes — packages

| Package | Contents |
|---|---|
| `processing-core` | `JobError` + 8 error codes; zod `JobMessage` schemas (`safeMessage` max 300 chars); strict `parseWorkerOutbound`; `createOutputUrl` (revoke once); `createMergeRunner`: one job at a time, transfers ArrayBuffers, ignores stale job IDs, cancel terminates the worker and the next job makes a new one, 120 s timeout. |
| `pdf-engine` | `isPdfBytes` (`%PDF-` magic, also at `@kitolune/pdf-engine/signature`), `MERGE_LIMITS` (20 files, 32 MB each, 64 MB total, 1,000 pages), `inspectPdf`, `mergePdfDocuments` (pdf-lib `copyPages`, `ignoreEncryption: false`, encrypted → `encrypted` error, corrupt → `invalid-input`, progress, cooperative cancel). |
| `tool-registry` | zod `ToolDefinition` (refines: indexable requires `released`; requiresNetwork excludes offlineAfterInstall). Entries: `merge-pdf` implemented, `pdf-studio` spike, `encrypt-pdf` blocked with no route. All `indexable: false`. |
| `local-storage` | IndexedDB theme preference (`kitolune` DB), `normalizePreferences` drops unknown fields. |
| `offline-manager` | `OfflineManifest` / `OfflinePack` types, `sha256Hex`, constant-time `hashesMatch`, `APP_VERSION = 0.1.0-m0`. |
| `testing-fixtures` | `createTextPdf(pageTexts)`, `corruptPdf`. Not yet used by tests. |
| `ui` | `Button` (44 px min height), `FileDropzone` (label + hidden input; drag is optional). |

## Changes — `apps/web`

- `next.config.ts`: `output: 'export'`, `trailingSlash: true`, unoptimized images, Turbopack alias that
  replaces `@embedpdf/engines/pdfium-direct-engine` with `src/lib/no-direct-engine.ts` so a second
  `pdfium.wasm` is not emitted.
- Routes: `/` (home + PDF drop that hands files to merge in memory), `/pdf/merge/`, `/pdf/studio/`
  (experimental banner), `/privacy/`, `/offline/`, `not-found` (404). Every page has its own title and
  description and `robots: noindex, nofollow`. No canonical URL.
- Shell: header nav built from the registry, theme radios (system/light/dark → IndexedDB +
  `localStorage` mirror, applied pre-paint by `public/theme-init.js`), Radix Ctrl/Cmd+K local search,
  skip link, footer, service worker registration.
- `globals.css`: design tokens with adjusted contrast. Measured WCAG ratios: muted text
  `#3E4C5E` on `#F7F8FA` 8.23; dark muted `#B7C0D0` on `#111319` 10.14; accent button text white on
  `#243356` 12.48; danger `#8F2430` on white 8.53. Reduced motion is honored globally. No contrast
  test exists yet.
- Merge UI (`merge-tool.tsx`): magic-byte check, page counts through the worker, move up/down
  buttons, merge, cancel, download link, a confirmation dialog before dropping a result, limits list,
  `role=status` / `role=alert`. Object URL revoked on replace and unmount.
- Merge worker (`src/workers/merge.worker.ts`): imports `network-lockdown.ts`, which overwrites
  `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`. Bundled by esbuild to
  `public/workers/merge.worker.js` and loaded with `new Worker(..., { type: 'module' })`.
- Studio (`studio-viewer.tsx`, loaded via `studio-loader.tsx` with `ssr: false`): EmbedPDF 2.15.1
  with document manager (max 1 doc), viewport, scroll, render, zoom (FitWidth, in/out), search
  (all pages, previous/next, count). `usePdfiumEngine({ wasmUrl: blobUrl, worker: true,
  fontFallback: null })`. The wasm comes from `lib/studio-pack.ts`: Cache Storage first, otherwise
  same-origin fetch; verified against the manifest size + SHA-256 before use; blob URL revoked on
  unmount. Files open with `openDocumentBuffer`; 64 MB cap; magic-byte check. No PDF.js fallback.
- Offline page (`offline-panel.tsx`): manifest read, SW state, storage estimate, Studio pack
  install (hash-verified into `kitolune-pack-pdf-studio-<version>`), installed check, delete saved preference.
- `public/`: `_headers` (CSP, `no-referrer`, nosniff, Permissions-Policy, COOP, `X-Robots-Tag: noindex`,
  worker CSP `default-src 'none'`, cache rules), `manifest.webmanifest`, `icons/icon.svg`,
  `robots.txt` (`Allow: /`; pages carry noindex).
- `wrangler.jsonc` (root): assets `./apps/web/out`, `not_found_handling: 404-page`,
  `html_handling: auto-trailing-slash`. No route, zone, or domain. Note:
  `docs/DEPLOYMENT_OPERATIONS.md` prefers `force-trailing-slash`; record the choice in an ADR.

## Changes — scripts

| Script | Purpose | Run? |
|---|---|---|
| `scripts/prepare-assets.mjs` | copy `@embedpdf/pdfium/pdfium.wasm` to `public/pdfium/`, print size + SHA-256 | yes, via build |
| `scripts/bundle-worker.mjs` | esbuild the merge worker, print size by package | yes, via build |
| `scripts/write-service-worker.mjs` | after `next build`: hash `out/`, write `offline-manifest.json` and `sw.js`. Core precache is integrity-checked; a failed install deletes the cache. Navigation is network-first, falling back to cache, otherwise the cached 404 page **with status 404**. Assets are cache-first. The Studio wasm is a separate pack and is not precached. | yes, via build |
| `scripts/check-export.mjs` | routes, titles/descriptions unique, noindex, `<h1>` in static HTML, no canonical, no external `src/href`, 25 MiB per file, no PDF.js markers, encrypt/viewer routes absent, list external host strings | **not run** |
| `scripts/check-licenses.mjs` | `pnpm licenses list --json`; fail on AGPL/GPL, list LGPL/MPL/EPL/CDDL/CC-BY | **not run** |
| `scripts/check-cloudflare-routing.mjs` | `wrangler dev` on 8788; checks 200s, `/pdf/merge` → 307/308, real 404 for `/pdf/encrypt-pdf/` and unknown paths, content types, CSP present | **not run** |
| `scripts/benchmark-viewers.mjs`, `scripts/qpdf-spike.mjs` | referenced in `package.json` | **missing** |

## Tests run + outcomes (run by me at 12:56–12:57 IST)

| Command | Outcome |
|---|---|
| `pnpm install` | Two failures (timeout; ignored builds), fixed; lockfile written. `--frozen-lockfile` not yet run. |
| `pnpm test` | **Pass**: 6 files, 10 tests (runner success/cancel/malformed, protocol, output URL, registry, preferences, hash vs `node:crypto`). |
| `pnpm typecheck` | **Pass**: all 8 workspace projects. |
| `pnpm lint` | **Fail**: 1 error, `apps/web/public/theme-init.js:5` unused `error` in `catch (error)`. Fix: use `catch {`. |
| `pnpm build` | Output exists (`out/sw.js` written 12:51:59), so the full chain completed once. I did not watch that run; warnings unknown. Re-run. |
| `pnpm test:e2e` | **Not run.** No `e2e/` directory exists. |
| check-export / licenses / routing / bench / qpdf | **Not run.** |

## Performance and size (from the built `out/`, not runtime metrics)

- Offline core: 61 files, 2,881,268 bytes, `coreVersion f97b6b9dd41c3a40`.
- Studio pack `pdfium/pdfium.wasm`: 4,646,932 bytes, SHA-256
  `5e4cd023c3dad4a895b3571ca573d3fc51bac6de48360d95283134385b954eaa`.
- `workers/merge.worker.js`: 435,413 bytes. Largest JS chunk: 724,852 bytes. Every file is below 25 MiB.
- No render, scroll, memory, or merge-time measurement exists. Unmeasured is not zero.

## Privacy audit (static only)

- No PDF.js marker in the export (0 matches). pdf-lib is only in the merge worker, not in `_next` chunks.
- **Finding to resolve:** shipped JS still contains EmbedPDF's default CDN URLs:
  `cdn.jsdelivr.net/npm/@embedpdf/pdfium@2.15.1/dist/pdfium.wasm` and
  `cdn.jsdelivr.net/npm/@embedpdf/fonts-{jp,kr,sc,...}@${version}/fonts`. The code overrides
  `wasmUrl` and sets `fontFallback: null`, so they *should* never be requested. That is unproven
  until a browser network test opens Studio with a CJK/missing-font fixture and records zero
  third-party requests.
- CSP `connect-src 'self' blob:` would also block those hosts once `_headers` is served (Cloudflare
  or `wrangler dev`; `serve` ignores `_headers`).
- CSP keeps `script-src 'unsafe-inline'` because Next's static export emits inline scripts; it is
  documented here, not resolved.
- No runtime request-trap test exists yet.

## Known limitations and things I noticed in review

- `merge-tool.tsx` `addFiles` builds the next list from the `files` value captured in its closure,
  then re-inspects all files and maps results by index. If two adds overlap, the list can be stale.
  Adds are disabled while `reading`, which limits it but does not remove it.
- The worker's cancel is cooperative between files only; the runner terminates the worker anyway.
- The theme is mirrored to `localStorage` for pre-paint; the privacy page says so.
- `robots.txt` allows crawling while pages are noindex. That is intentional: a crawler must fetch
  a page to see noindex.
- No independent output check yet: merge output has not been re-read with a different parser (PDF.js),
  and the encrypted-input rejection is untested.
- `testing-fixtures` is unused; `docs/`, `data/`, and `benchmarks/` are unchanged.

## Registry / ADR updates

None written. `docs/ADR_LOG.md`, `docs/STATUS.md`, `data/tool_catalog.csv`/`.json`,
`docs/SUPPORT_MATRIX.md` are untouched. Do not change catalog status until tests have run.

## Next actions, in order

1. Stop the background agent. Re-run `git status` and diff anything newer than this note.
2. Fix the lint error. Run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`,
   `pnpm test`, `pnpm build`, then `pnpm check:export`, `pnpm check:licenses`, `pnpm check:routing`.
3. Unit tests: merge output re-read with `pdfjs-dist` (page count, order, per-page text sentinel);
   corrupt, non-PDF, single-file, over-limit, and encrypted inputs (make the encrypted fixture with
   the qpdf spike or native qpdf, never with a pdf-lib workaround); a contrast test against `globals.css`.
4. `e2e/` with Playwright against `serve apps/web/out`: picker + drag-drop merge, reorder, download
   then independent re-read, invalid and corrupt files, request trap with a unique sentinel
   (fetch/XHR/WebSocket/sendBeacon/form, plus `page.on('request')` host allowlist), SW install →
   `context.setOffline(true)` → reload `/pdf/merge/` → merge works, offline unknown path returns the
   404 page, Studio opens a fixture and makes zero third-party requests, axe on every route.
   Chromium required; run Firefox/WebKit and record gaps.
5. G1: write `scripts/benchmark-viewers.mjs` plus a harness outside the app bundle. Generate the
   three fixtures (`simple_one_page`, `mixed_20_pages`, `large_250_pages`), record SHA-256 in
   `benchmarks/fixtures_manifest.csv`, run PDFium vs PDF.js (≥5 warm, ≥3 cold), save raw runs to
   `benchmarks/results/2026-11-01/`.
6. G2: write `scripts/qpdf-spike.mjs`. Use `@mssio/qpdf-wasm` in Node: AES-256 encrypt, correct /
   wrong password, decrypt, malformed input. Verify independently with the official
   `qpdf-12.4.2-msvc64.zip` (`gh release download v12.4.2 -R qpdf/qpdf` into `benchmarks/tools/`,
   check `qpdf-12.4.2.sha256`). Try reproducing the wasm from `github.com/mssio/qpdf-wasm`
   (`npm run build:wasm`, Docker). If provenance is not reproduced, encryption stays `blocked`; write the ADR.
7. Update the ADRs (EmbedPDF pin, qpdf result, trailing-slash choice, CSP `unsafe-inline`), `STATUS.md`,
   the catalog rows for merge-pdf / pdf-studio / encrypt-pdf, and the support matrix. Write
   `docs/M0_REPORT.md` with the G0–G3 table and an M1 recommendation.
8. Logical commits: foundation + merge; viewer/benchmark/qpdf evidence; offline/privacy + report.
   Push a branch and open a PR. Do not force-push `main`. Stop for owner review.
