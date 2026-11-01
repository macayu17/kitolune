# M0 stabilization follow-up

Scope: existing Studio failure, Firefox startup and notice review. No M1,
new engine, sandbox weakening, push or deployment.

## Changes and tests

The scroll regression now records synthetic worker error responses, viewport
geometry and mounted page indices. Repetitions have separate JSON files so a
later pass cannot overwrite a failure. Production code is not instrumented.

Five baseline Chromium repetitions, five diagnostic repetitions and 18
Chrome/Edge viewer, scroll, offline and privacy checks passed. Diagnostic runs
reached page 250 with pages 246–250 mounted and no worker errors. Raw reports:
`benchmarks/results/2026-11-01/stabilization-*.json`.

**The intermittent rendering failure remains unexplained and unfixed.** It did
not recur; no speculative production change was applied. Original failed-suite
evidence is retained. G1 remains provisional.

The license scanner now accepts complete licenses embedded in README files,
requiring copyright, permission/redistribution grant and disclaimer. Self-checks
reject a bare MIT declaration and accept real installed MIT text. This resolves
two demonstrated false positives: imurmurhash 0.1.4 and esrecurse 4.3.0. The
refreshed scan covers 330 packages: no AGPL/GPL, six review flags, **19 unresolved
notice entries**. Full README text is retained verbatim. No dependency was added.

react-remove-scroll-bar 2.3.8 actually ships in a browser chunk, but its installed
README only declares MIT. Its pinned npm metadata identifies gitHead
`b3b1287aad81def2e2ae707274b74531b61ddbaf`; that exact GitHub tree lookup returned
404. Another package's license was not substituted. Full-text notice provenance
remains a public-release blocker.

## Browser evidence and limitations

Firefox 157.0 fails before navigation with
`RenderCompositorSWGL failed mapping default framebuffer, no dt`, followed by
`browser.newPage: Target crashed`. A targeted per-browser
`gfx.webrender.software.d3d11=false` probe failed identically. This establishes
a browser compositor failure; the precise faulty driver/component is unknown.
No sandbox or OS settings were changed. Re-run on a working Windows/Linux host.
The preference is documented in [Mozilla's source](https://raw.githubusercontent.com/mozilla-firefox/firefox/main/modules/libpref/init/StaticPrefList.yaml).

The host is Windows 11 Home Single Language, kernel 10.0.26300. No attached
Android/iPhone/iPad devices, adb/iOS tools or device-farm connector were found.
Unrelated WSL distributions were not started. Windows WebKit does not establish
real Safari support. Physical-device verification remains unavailable.

## Gate report and next action

G0 notice review remains open (19 entries). G1 remains provisional: unresolved
intermittent rendering, Firefox and real-device gaps. G2 remains blocked with
encryption/redaction excluded. Additional Chromium-family privacy/offline checks
passed; no processing engine or worker implementation changed. Original engine
benchmarks remain applicable. The offline shell grows by the additional notice
text; the updated export audit supplies exact sizes.

Verification: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`
(65 tests), `pnpm build`, `pnpm check:export` and the license self-check passed.
`stabilization-export.json` measures 8,225,194 bytes total, a 2,733,372-byte shell
across 62 assets, and unchanged 436,184-byte merge / 5,026,014-byte Studio packs.
The original export and engine benchmark snapshots are preserved.
Two fresh Chrome offline tests passed after rebuilding the expanded notice
inventory: disconnected merge and installed Studio rendering. Raw result:
`stabilization-final-offline.json`.

No private fixtures were used or sent over the network. Registry statuses stay
unchanged. Preserve the viewer failure as an open gate until a recurrence yields
diagnostic evidence. Finish notice provenance and verify Firefox/Safari/mobile
on suitable hosts before public release. M1 has not started.
