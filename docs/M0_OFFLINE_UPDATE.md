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

## Follow-up: waiting update notice and successful transition

`ServiceWorkerRegistration` now observes an already waiting worker and workers
that finish installing during the visit. A dismissible, accessible status tells
users to save downloads, close all Kitolune tabs and reopen. No forced activation,
reload, document reset or cross-tab instruction to discard work is sent.
Listeners are removed on unmount. Dismissal is in memory for that worker only.

`node scripts/offline-update-spike.mjs --successful` passes in native Chrome
and Edge: two tabs retain the old shell, manifest and old engine-pack URL while
a different shell and pack install. Closing one tab leaves the update waiting;
closing both activates it. Reopening offline loads the new shell, manifest and
new pack. This synthetic protocol probe changes pack bytes and URL, beyond the
real-app notice test's shell-version-only update.

Real-app regression in `e2e/offline-update.spec.ts` uses an ephemeral local proxy
to publish a second manifest/worker while forwarding the actual built assets
and Wrangler CSP. It proves the notice was absent before implementation
(`notice-before.json`), then checks both open tabs, unchanged manifest, merge
and independent PDF.js output read-back while waiting, dismissal, readiness on
the next visit, natural activation, and successful merge/download after offline
reopening. A failed update produces no ready notice and preserves the old app.
The proxy mutates no files in the exported application.

- Full suite: **104 passed / 13 capability skips / zero failures or flakes**
  (`notice-full-browser.json`). Includes original privacy, offline, output,
  annotation/form, cancel/recovery, routes and accessibility checks.
- Initial focused run found an invalid status role on an aside element
  (`notice-initial-axe.json`). A div with role=status fixes it. Four focused
  Chrome/Edge tests pass (`notice-focused.json`), followed by four more with
  keyboard dismissal and desktop/mobile bounds (`notice-keyboard-mobile.json`).
- 81 unit tests, lint, types, format, build, export and routing pass. Restarted
  Wrangler on port 4186; actual Studio picker/render and forty-page merge
  preview pass without page/HTTP errors (`notice-localhost.json`).
- Export: **70 files / 8,280,971 bytes**. Whole-export changes include generated
  build output and are not a feature-size saving claim. Initial route JS grows
  **849 bytes**; gzip home +262 / merge +203 bytes. Shell 63 assets / 2,787,634
  bytes; merge/Studio/WASM sizes unchanged. No new dependency or PDF operation.

Real browser screenshots were inspected, unedited and kept local:

| Browser / URL during capture | Viewport | Files |
| --- | --- | --- |
| Chrome, `http://127.0.0.1:56620/pdf/merge/` | 1280×720 and 375×812 | `.bench/screenshots/update-notice-chrome-{1280,375}.png` |
| Edge, `http://127.0.0.1:50215/pdf/merge/` | 1280×720 and 375×812 | `.bench/screenshots/update-notice-edge-{1280,375}.png` |

The mobile images are full-page 375×1741 captures of the stated viewport.
The proxy ports are test-only and now stopped; they forwarded the test server
started by `pnpm exec wrangler dev --ip 127.0.0.1 --port 4183 --log-level error`.
The normal preview remains `pnpm exec wrangler dev --ip 127.0.0.1 --port 4186
--log-level error`. No screenshot is committed.

Design sources: [W3C lifecycle](https://www.w3.org/TR/service-workers/),
[Chrome lifecycle guidance](https://web.dev/articles/service-worker-lifecycle).
The native probes verify the behavior locally rather than relying on the
documentation as runtime evidence.

## Privacy and remaining gate

No new runtime network requests or document handling. Probe inputs are
synthetic. No push/deploy. Registry support/status labels unchanged.

Failed-install cache ownership, the waiting notice and the natural two-tab
transition are verified on this host. **The requested one-click reload/update
action is not implemented or accepted as complete.** Ordinary reload retains
the old controller while clients remain; forcing skipWaiting can hand old
pages a different engine contract. A single-tab count alone races new tabs.
An experimental blob bridge could not access the registration API in Chrome
(`InvalidStateError: The document is in an invalid state`); it is not shipped.

Old version caches are retained; storage pressure/quota and interrupted installs
remain bounded only by existing checks. Do not declare G3 or the full matrix
complete. Firefox host startup and physical Safari/mobile gaps persist.

Next: continue notice provenance and broader G1 gates. Keep one-click activation
open until a client/version transition protocol is proven without unsafe
takeover or loss of open documents. The close-all/reopen workflow does not
substitute for that unresolved acceptance item.
