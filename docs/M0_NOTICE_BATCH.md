# M0 exact-version notice batch — 2026-11-02

Plan: review the remaining package metadata, retain complete notices only where
the exact published source can be verified, then scan, rebuild and test offline
availability. Reuse the existing retained-notice mechanism; no library upgrade,
UI change, processing code change, deployment or M1 work.

## Verified cases

| Package | Source evidence | Artifact check | Retained choice |
|---|---|---|---|
| `type-fest@2.19.0` | npm gitHead `d07df21f8b79e35ad8411cb9ceb8b5cb8f40f9d4`; source package.json also says 2.19.0 | Published SHA-512 matches the archive and lockfile; all 81 installed files match | MIT branch of the declared `(MIT OR CC0-1.0)` expression |
| `@esbuild/win32-x64@0.28.2` | npm gitHead `609683d892977362a0f99026cb74b96263d728a9`; source version.txt also says 0.28.2 | Published SHA-512 matches the archive and lockfile; all 3 installed files match | Declared MIT project notice |

Original copyright and complete grant/disclaimer are preserved verbatim in
`apps/web/src/licenses`. Exact versions, source URLs and text hashes are recorded
in `data/dependency_notices.json`. No build-time network fetching was added.
This is notice provenance, not a source rebuild or complete legal/transitive
binary clearance; the esbuild artifact's compiled-in third-party obligations
are not established by retaining its project MIT license alone.

Primary sources:

- [type-fest version metadata](https://registry.npmjs.org/type-fest/2.19.0)
- [type-fest pinned package.json](https://raw.githubusercontent.com/sindresorhus/type-fest/d07df21f8b79e35ad8411cb9ceb8b5cb8f40f9d4/package.json)
- [type-fest pinned MIT text](https://raw.githubusercontent.com/sindresorhus/type-fest/d07df21f8b79e35ad8411cb9ceb8b5cb8f40f9d4/license-mit)
- [esbuild platform package metadata](https://registry.npmjs.org/@esbuild/win32-x64/0.28.2)
- [esbuild pinned version](https://raw.githubusercontent.com/evanw/esbuild/609683d892977362a0f99026cb74b96263d728a9/version.txt)
- [esbuild pinned MIT text](https://raw.githubusercontent.com/evanw/esbuild/609683d892977362a0f99026cb74b96263d728a9/LICENSE.md)

## Unresolved cases

All 18 remaining npm version records were inspected. Seven initial pinned-file
license candidates were requested; only the two notices above were retained.
The checked roots for natural-compare, eastasianwidth and is-reference had no
license file. The locate-character GitLab candidate returned 404. Humanfs has
matching source version metadata, but the checked root/package LICENSE and
package NOTICE paths did not yield full texts. These observations do not prove
that no usable notice exists elsewhere; keep the cases unresolved and investigate
further before retaining anything. Several native/monorepo package records omit
gitHead and require a verified release-source link.

Raw metadata/source-probe ledger and exact archive/installed-file hashes are in
`benchmarks/results/2026-11-02/notice-batch/`. The prior single-package evidence
and license inventory remain unchanged in their original paths.

## Verification

- License scan and its existing integrity/path/license self-checks passed: 330
  packages, no declared AGPL/GPL, six review flags, 19 package-local omissions,
  three retained notices and **16 unresolved notices**.
- `pnpm lint`, root `tsc --noEmit`, formatting and diff checks passed;
  `pnpm test` passed all **68 tests**. Production static build passed.
- Focused Chrome merge/offline/privacy/Studio run: **14 passed**, no retries or
  skips. The disconnected reload now checks the two new retained notice entries
  as well as the first notice, fonts, merge/download and installed Studio pack.
  No unexpected document-bearing or external requests were observed in the
  tested flows. Invalid/encrypted input rejection and worker network denial pass.
- Export/CSP/local Workers routing passed, including real 404s and engine assets.
  Original historical reports were restored; new reports use this batch folder.
- The first diff check caught CRLF line endings in generated JSON. Those files
  were normalized to LF and the diff check passed; write generated JSON as LF
  explicitly on Windows to avoid repeating this formatting failure.

Commands (Node 24 and the existing local Playwright browser path):

```powershell
pnpm check:licenses benchmarks/results/2026-11-02/notice-batch
pnpm lint
pnpm test
pnpm build
pnpm exec tsc --noEmit -p tsconfig.json
pnpm format:check
pnpm check:export
pnpm check:routing
$env:WRANGLER_SEND_METRICS = 'false'
$env:PLAYWRIGHT_JSON_OUTPUT_NAME = 'benchmarks/results/2026-11-02/notice-batch/e2e.json'
pnpm exec playwright test e2e/merge.spec.ts e2e/offline.spec.ts e2e/privacy.spec.ts e2e/studio.spec.ts --project=chrome --reporter='list,json'
```

Raw scan, SBOM, export and browser results are in the batch evidence folder.
Export is **8,268,545 bytes** across 69 files; offline shell **2,776,717 bytes**
across 62 assets. Both grow **2,564 bytes** for the new notices. Home/merge route
JavaScript gzip sums remain 195,142 / 232,228 bytes; merge/Studio packs remain
436,184 / 5,026,014 bytes. No new memory, renderer or qpdf benchmark was run for
these notice-only changes.

## Gate report and next action

G0 notice coverage improves, but 16 cases, six review flags and broader native
binary/transitive review remain open. G1's intermittent Studio rendering and
Firefox/real Safari/mobile coverage are unchanged. G2 source reproducibility and
security verification remain blocked. G3 passes the fresh measured Chrome paths;
the full support matrix remains incomplete. Registry statuses remain unchanged.

The UI, Paper Mono/Doto fonts, processing code and lockfile were preserved.
No private fixtures, new engines, M1 tools, remote push or deployment were used.
The static preview is restarted on <http://127.0.0.1:4186/> with the current CSP
and offline manifest. Continue the unresolved source traces independently;
metadata declarations alone are not a substitute for retaining verified text.
