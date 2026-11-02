# M0 offline update rollback — 2026-11-02

## Problem and change

A failed service-worker installation deleted both its shell cache and the
merge-pack cache unconditionally. An unchanged content-addressed pack may
already belong to the active worker. A service-worker-only update may also
reuse its shell version. Deleting either breaks the previously installed
offline app even though the new worker never activates.

Snapshot existing cache names before installation. On failure, delete only
new caches from this attempt, after all parallel installers settle. Preserve
preexisting caches. Hash/size verification, four-worker concurrency, network
allowlist and lifecycle behavior are unchanged. No skipWaiting, automatic
reload or eviction of old versions is introduced. No document storage changes.

## Evidence

Results: `benchmarks/results/2026-11-02/offline-update/`.

- Two new unit regressions execute the actual service-worker source: a new
  shell with an unchanged pack, and an unchanged shell/pack. Both failed before
  the fix because the shared pack was deleted; both pass afterward. Check
  original shell and pack bytes as well as cache names, and partial-new-shell
  deletion. Full unit suite: **81 pass**.
- `node scripts/offline-update-spike.mjs`: real Chrome 156 and Edge 156
  service-worker lifecycle with a synthetic shell/pack. A new shell's required
  asset returns 503. The new worker becomes redundant, the active controller
  remains unchanged, no waiting worker survives, partial cache is removed,
  and original shell/pack still load after disconnect/reload. Both pass.
  This is a synthetic lifecycle spike, not a production deployment test.
- Lint, types, build, static export and local Cloudflare routing checks pass.
- Chrome/Edge affected offline/privacy suite: **12 passed**, zero failures or
  skips. Actual app deep-link merge/export, optional renderer installed/missing
  states, offline Studio rendering, real 404, URL cleanup and egress controls.
- Export: 70 files / **8,284,042 bytes**, +171 bytes versus the preceding
  merge-preview checkpoint. Shell assets and all engine pack sizes unchanged.
  The historical export report is preserved, not overwritten with current data.

## Privacy and remaining gate

No new runtime network requests or document handling. Probe inputs are
synthetic. No push/deploy. Registry support/status labels unchanged.

This fixes failed-install cache ownership only. The required user-facing
update prompt, successful multi-tab transition and mixed-version/stale-tab
engine behavior still need design and native-browser evidence. Old version
caches are retained; storage pressure/quota and interrupted installs remain
bounded only by existing checks. Do not declare G3 or the full device/browser
matrix complete. Firefox host startup and physical Safari/mobile gaps persist.

Next: prove the successful waiting-worker transition without silently discarding
open documents or changing another tab's engine contract, then implement the
smallest safe update UI. Continue notice provenance and broader G1 gates.
