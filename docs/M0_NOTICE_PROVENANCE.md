# M0 notice provenance follow-up — 2026-11-02

Plan: trace the browser-shipped `react-remove-scroll-bar@2.3.8` notice first.
Accept only a complete notice with a pinned source and documented connection to
the installed package. Retain it locally, validate its hash and exact package
version during notice generation, rebuild, then check offline/private processing.
No dependency upgrade, UI redesign, engine change, remote publish or M1 work.

The Conducty tools are unavailable in this session; this document records the
local plan, tracer, verification and remaining gate instead of writing a vault.

## Tracer evidence

The published 2.3.8 gitHead is unavailable (GitHub commit API returns 422).
Both official npm archives passed their published SHA-512 integrity checks;
2.3.8 also matches the lockfile integrity and all 27 installed files.

The 2.3.7 and 2.3.8 archives contain 26 byte-identical files, including every JS
and declaration file. Only package.json differs: version and the
react-style-singleton dependency range. The 2.3.7 npm gitHead is
`29e9fcd1eecf7d3b77a767941c4a57fe461fc1e4`.

The maintainer merged a license addition at
`8ca9ba5ea52de03308fe8ced94f7b159a44d28ff`. The upstream comparison from the
2.3.7 published commit changes **only LICENSE**. The new license is retained
verbatim with its original 2025 copyright, and both its Git blob hash and SHA-256
were checked. This provides a traceable notice for the identical published code;
it is not legal clearance or a source rebuild of the distribution.

Primary sources:

- [2.3.7 npm metadata](https://registry.npmjs.org/react-remove-scroll-bar/2.3.7)
- [2.3.8 npm metadata](https://registry.npmjs.org/react-remove-scroll-bar/2.3.8)
- [Source comparison](https://github.com/theKashey/react-remove-scroll-bar/compare/29e9fcd1eecf7d3b77a767941c4a57fe461fc1e4...8ca9ba5ea52de03308fe8ced94f7b159a44d28ff)
- [Pinned full license](https://raw.githubusercontent.com/theKashey/react-remove-scroll-bar/8ca9ba5ea52de03308fe8ced94f7b159a44d28ff/LICENSE)

Detailed file hashes, archive integrity and package metadata differences:
`benchmarks/results/2026-11-02/react-remove-scroll-bar-notice.json`.

## Implementation

`data/dependency_notices.json` binds the reviewed notice to exactly 2.3.8, its
declared MIT license, a safe local filename, pinned text hash and evidence file.
The scanner checks the text locally; builds do not fetch remote licenses. A new
package version cannot inherit this override. Missing, changed or mismatched
notice text fails validation. Root/package-local omissions are reported
separately from unresolved notices, preserving an accurate inventory.

License/SBOM reports accept an explicit output directory and otherwise use the
timestamped UTC directory, so repeated runs do not overwrite earlier evidence.

## Verification and measurements

- `pnpm check:licenses benchmarks/results/2026-11-02`: passed, including
  self-checks rejecting modified text, a different declared license and path
  escape. 330 packages scanned; no AGPL/GPL; six review flags unchanged.
  Nineteen package-local omissions, one verified retained notice, **18 unresolved**.
- `pnpm lint`, root `tsc --noEmit`, `pnpm format:check`, `git diff --check`:
  passed. `pnpm test`: all **68 tests passed**.
- `pnpm build`, `pnpm check:export`, `pnpm check:routing`: passed. Six static
  routes/titles, CSP present, real 404s and engine assets verified. The original
  November 1 export/SBOM/license snapshots are preserved.
- Focused Chrome merge/offline/privacy/Studio run: **14 passed**, no retries or
  skips. Actual merge downloads preserve chosen page text/order; corrupt and
  encrypted inputs are rejected. Fresh offline merge, portfolio font loading,
  cached complete notice and installed Studio rendering passed. Worker and
  service-worker egress rejection/positive-control checks passed.
- Initial browser CLI invocation failed before tests ran because PowerShell
  parsed an unquoted comma in `--reporter=list,json`. Quoting `'list,json'` fixed
  the harness invocation; this was not an application failure.

Raw evidence: `benchmarks/results/2026-11-02/{license-review,sbom,export,notices-e2e}.json`.
Command for the focused run (Node 24; local Playwright browser path as in README):

```powershell
$env:WRANGLER_SEND_METRICS = 'false'
$env:PLAYWRIGHT_JSON_OUTPUT_NAME = 'benchmarks/results/2026-11-02/notices-e2e.json'
pnpm exec playwright test e2e/merge.spec.ts e2e/offline.spec.ts e2e/privacy.spec.ts e2e/studio.spec.ts --project=chrome --reporter='list,json'
```

Export: **8,265,981 bytes**, 69 files; offline shell **2,774,153 bytes**, 62 assets.
Both grow by **1,296 bytes** for the retained notice. Initial route JavaScript
gzip sums stay at home 195,142 / merge 232,228 bytes. Merge pack remains 436,184
bytes; Studio pack 5,026,014; largest PDFium asset 4,646,932. No new renderer,
memory or qpdf feasibility benchmark was run for this notice-only change.

## Gate report, privacy and next action

| Gate | Result |
|---|---|
| G0 architecture/notices | Progress, still open: 18 unresolved notices and six review flags. |
| G1 viewer | Unchanged/provisional: intermittent final-page rendering and Firefox/real-device coverage remain open. |
| G2 security engine | Still blocked: qpdf source reproducibility/security requirements remain; security tools stay excluded. |
| G3 offline | Fresh Chrome offline/private processing and notice retention passed; broader browser/device matrix remains incomplete. |

No private fixtures were used. Tested document bytes/names/text did not reach
external requests. Only bundled public notice text was added to static assets;
browser processing code, registry, network restrictions, fonts and UI are
unchanged. The preview is kept on <http://127.0.0.1:4186/>. No push/deployment or
M1 work was performed.

Outcome: the tracer succeeded and the browser-shipped notice is retained with
reviewable provenance. For other missing notices, verify each source separately;
archive equivalence must not be assumed. Continue the remaining 18 notice cases
and arrange a working Firefox/real-device host and reproducible qpdf build before
public release. Keep Studio a spike until its intermittent failure is explained.
