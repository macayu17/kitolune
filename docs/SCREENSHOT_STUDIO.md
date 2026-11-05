# Screenshot Studio — local editor checkpoint

The `/images/screenshot-studio/` route replaces the former fixed screenshot frame.
It reuses the verified image-worker loader, the shared cancellable image-job runner,
network lockdown, image limits, registry, theme tokens and existing tool artwork.
No dependency or remote rendering service is added.

## Current behavior

- One still PNG, JPEG or WebP, up to 20 MiB / 16 million decoded pixels. Signature
  and header dimensions are checked before decoding; animated PNG/WebP and SVG
  are refused. Worker-side checks repeat the boundary validation.
- Composition presets and custom canvas dimensions, gradient/solid/transparent
  backgrounds, padding, rounded corners, shadows and an optional browser frame.
- Percent-based crop before quarter-turn rotation. Source alpha is preserved.
- Editable text, arrows, rectangles and numbered steps, up to 40 layers, with
  position/color/size controls, layer ordering and removal. Canvas placement has
  an equivalent visible add button and numeric positioning for keyboard use.
- Forty design undo states, redo, fit/50%/100% preview. Original image replacement
  and project opening validate first, so bad files leave the existing edit intact.
- PNG/JPEG/WebP export at 1× or 2×, capped at 16 million pixels. JPEG fills canvas
  transparency white; copying is an explicit PNG action with a download fallback.
- Explicit JSON project download/reopen. Projects include the original image and
  editable annotations. No automatic persistence, account, upload or cloud fallback.

The preview is debounced, rendered in the same worker as export at up to 1200
pixels on its longest edge, and cancelled when edits change. The shared runner
terminates cancelled/timed-out workers, and preview/download URLs are revoked.
The export surface is not a security/redaction tool. Text uses the system sans
font inside the worker; source text in an imported screenshot remains pixels.

## Verification and remaining scope

See `e2e/screenshot-studio.spec.ts` and `screenshot-project.test.ts` for synthetic
pixel/output, file/project boundary, privacy, offline, cancellation and UI checks.
Final focused browser run: 6 passed / 2 Windows WebKit skips. Chromium covers
output pixels, crop/rotation/alpha, 2× output, three formats, project reopening,
corrupt intake, size rejection, cancellation while loading the worker, clipboard
refusal, privacy and cold offline reload. WebKit covers the fail-fast unsupported
message and UI accessibility/layout; it does not validate raster output. The
shared image-job unit suite separately verifies worker termination on cancel.
The full unit suite passes 312 tests; lint, types, static build and export pass.
The existing Chromium image/text regression suite also passes all five tests
(`.bench/screenshot-studio-image-regression`).

Export: 2,197 files / 96,529,620 bytes. Core: 33,012,154 bytes. The image worker
is 27,661 bytes; the merge pack is 597,073 bytes, a 7,003-byte increase. The
optional AI pack stays unchanged at 39,434,449 bytes.

The file picker stays disabled until hydration, preventing an early file-selection
event from being lost before its client handler attaches. Real screenshots:
`.bench/screenshot-studio-desktop.png` (1280×720 viewport, full page) and
`.bench/screenshot-studio-mobile-chromium.png` (390×844, full page), captured on
`http://127.0.0.1:4183/images/screenshot-studio/`.

Desktop and mobile layouts have separate inspector/export arrangements. The
mobile export controls use a grid after a real screenshot exposed flex squeezing.
Windows WebKit without worker canvas receives a useful unsupported message; this
is not a page-thread rendering workaround. Real Safari, physical phones, Firefox,
peak-memory measurements and the broader device matrix remain open.

Further requested studio work remains: local photo backgrounds, multi-image
composition/device mockups, richer selection/drag handles and reusable saved
presets. The current editor does not claim those features. Project JSON parsing
is bounded to 29 MB; a large editable project can still cause brief main-thread
work. Cloud URL capture and secure redaction remain excluded by privacy gates.
