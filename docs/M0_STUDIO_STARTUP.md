# M0 Studio startup recovery — 2026-11-02

The owner reported a permanent “Preparing the experimental viewer” message.
Fresh Chrome contexts reproduced it on both localhost:4186 and 127.0.0.1:4186.
The requested `/_next/static/chunks/3j0fq-3y9q05q.js` returned 404 even though
the file existed in the current export. This is the lazy component-loading
stage, before PDFium/worker startup or document selection.

## Cause and changes

The preview had been left running across separate static rebuilds. Wrangler's
running static-asset index did not serve the new chunk. Previous browser suites
started fresh test servers on port 4183, so their successes did not prove the
long-running preview on port 4186 was usable. Stopping only the Wrangler child
also allowed the original pnpm process to restart it; stop the verified preview
process tree and start one current-build instance instead.

Restarted the preview after the completed build. Direct browser verification on
port 4186 now finds the enabled PDF picker, zero preparing messages and no failed
requests, console errors or page errors (`local-preview.json`). The screenshot
is retained locally under the ignored screenshots directory.

Wrap the lazy viewer in a small React error boundary. A failed script load now
shows an accessible failure message and an explicit Reload viewer button.
Reload is user initiated; documents are not cleared automatically. README now
requires stopping the preview before rebuilding and restarting it afterward.
No engine, dependency, persistence, network permission or tool status changed.

## Verification

Evidence: `benchmarks/results/2026-11-02/studio-startup/`.

- New regression deliberately returns 404 for the emitted viewer chunk. It
  failed before the change (`before.json`); after the fix it shows the error,
  removes the loading message, and recovers after restoring the asset and
  clicking Reload viewer. Chrome, Edge and Windows WebKit: **3 passed**
  (`after.json`). WebKit checks its existing unsupported-canvas message after
  reload; this is not proof of PDFium rendering there.
- Chrome Studio, form-preview, offline and privacy regressions: **9 passed**
  (`regression.json`), including real rendering, local output processing,
  cached-pack integrity and network-denial checks.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (**72 passed**), `pnpm build`,
  `pnpm check:export`, `pnpm format:check` and `git diff --check` passed.
  Strict TypeScript required explicit override modifiers on the boundary;
  these were corrected before the successful build.
- Export: 69 files, **8,269,926 bytes**, +664 bytes. Offline shell:
  2,777,396 bytes, also +664. Studio worker/pack/WASM sizes are unchanged.

## Remaining gates

This fixes the reproduced missing-chunk loading failure and its error UX. It
does not add a timeout for indefinitely stalled HTTP requests or automatically
restart a preview when a separate build runs. The operational restart rule
still applies. No document-processing performance or memory benchmark was
rerun for this loader-only change. Firefox, physical Safari/mobile and the
previous G0/G1/G2 release blockers remain open. Registry statuses are unchanged;
Studio remains a noindex spike. No push or deployment was performed.

Next action: continue M0 gate work and verify the actual user-facing preview
after every rebuild, rather than checking only HTTP 200 or a separate test server.
