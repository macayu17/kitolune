# Screenshot Studio — local editor checkpoint

The `/images/screenshot-studio/` route is a local composition editor. The expanded
presentation/analysis checkpoint builds on the original fixed-frame replacement.
It reuses the verified image-worker loader, the shared cancellable image-job runner,
network lockdown, image limits, registry, theme tokens and existing tool artwork.
No dependency or remote rendering service is added.

## Current behavior

- One still PNG, JPEG or WebP, up to 20 MiB / 16 million decoded pixels. Signature
  and header dimensions are checked before decoding; animated PNG/WebP and SVG
  are refused. Worker-side checks repeat the boundary validation.
- Six built-in looks and twelve background palettes. Solid, linear, radial and
  soft mesh backgrounds; optional fine grain, grids or dots, with controllable
  intensity and gradient direction. An optional demo screenshot uses a fresh,
  empty-session capture of Kitolune, not a user's document.
- Browser/desktop windows in light and dark, glass edge, paper, unbranded phone
  and laptop frames, or no frame. Device screens contain the original image
  without stretching it; mismatched aspect ratios leave space around it.
- Composition presets/custom canvas dimensions, padding, rounded corners, tilt,
  scale and position; colored shadows with opacity/distance and four presets.
- Brightness, contrast, saturation and grayscale affect the actual source raster
  in the worker. Frame captions appear on window/paper treatments. All effects
  use the same worker rendering path for preview and image export.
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

## Automatic source and canvas analysis

On import/reopen, the network-disabled worker samples up to 128 × 128 pixels.
The UI reports original dimensions, dominant colors and sampled transparency;
shared renderer geometry estimates export enlargement and whether the frame
crosses the canvas edge. "Match background" derives a palette; "Fit canvas to
screenshot" proposes bounded, device-aware dimensions/padding. Changes are
explicit and undoable; import does not silently apply a suggested style.
This is bounded color/geometry analysis, not OCR or a generative AI judgment.

The same small sample produces look-gallery PNG thumbnails, capped at 128
pixels on either edge and 128 KiB. The sidebar does not decode the full original
again just to populate six thumbnails. Source analysis, thumbnails, originals
and annotations remain ephemeral; saved projects are still explicit opt-in.
Legacy version-1 projects receive neutral defaults for the added style fields.

The preview is debounced, rendered in the same worker as export at up to 1200
pixels on its longest edge, and cancelled when edits change. The shared runner
terminates cancelled/timed-out workers, and preview/download URLs are revoked.
The export surface is not a security/redaction tool. Text uses the system sans
font inside the worker; source text in an imported screenshot remains pixels.

## Verification and remaining scope

See `e2e/screenshot-studio.spec.ts` and `screenshot-project.test.ts` for synthetic
pixel/output, file/project boundary, privacy, offline, cancellation and UI checks.
Current focused release run: 13 passed / 3 Windows WebKit skips
(`.bench/studio-enhancement-accessible-release`). Chromium covers all nine frame
options, six looks, actual exported color adjustment/texture effects, editable
project reopening, palette/canvas suggestions, source alpha, limits,
cancellation, privacy, cold offline export, the local demo and bounded thumbnails.
The Chromium regression batch also passes 16 cases covering merge ordering,
long names/mobile layout, corrupt/encrypted input refusal, PDF/text privacy,
split ZIP output, rotation, existing image/text tools, artwork and search motion
(`.bench/studio-enhancement-regression`). Both engines cover compact headers across eight representative routes, search
height/keyboard behavior, light/dark accessibility and mobile layout. WebKit
validates the unsupported-canvas message, not raster output. Unit cases separately verify legacy setting normalization. The shared image-job
units verify cancellation and reject malformed analysis/thumbnail payloads.

Commands: `pnpm lint`, `pnpm typecheck`, `pnpm test` (319 tests), `pnpm build`,
`pnpm check:export`, `pnpm check:tools`; focused Playwright specs are
`search-dialog`, `compact-tool-header`, `screenshot-studio-enhancements` and
`screenshot-studio`, run in Chromium and WebKit. The first release attempt found
Safari keyboard-inaccessible disabled inspector scrolling; focusable outer
regions corrected it, and the final run has no failed checks.

Current export: 2,199 files / 97,753,716 bytes; core: 33,877,646 bytes. Image worker:
36,143 bytes; merge pack: 605,555 bytes (8,482 bytes above the prior checkpoint).
The optional AI pack remains 39,434,449 bytes. These are artifact measurements,
not peak-memory or latency claims. The local demo PNG adds 121,980 bytes.

Real screenshot evidence is under `.bench/studio-enhanced-desktop.png` and
`.bench/studio-enhanced-mobile-chromium.png`, from
`http://127.0.0.1:4183/images/screenshot-studio/` at 1440×950 and 390×844 viewports
(full page). Synthetic colors in a test screenshot are deliberate output fixtures;
manual demo captures use a fresh Kitolune homepage with no private documents.

Desktop and mobile layouts have separate inspector/export arrangements. The
mobile export controls use a grid after a real screenshot exposed flex squeezing.
Windows WebKit without worker canvas receives a useful unsupported message; this
is not a page-thread rendering workaround. Real Safari, physical phones, Firefox,
peak-memory measurements and the broader device matrix remain open.

Further requested studio work remains: local photo backgrounds, multi-image
composition, branded device libraries, richer selection/drag handles and reusable
saved presets. Animation, 3D perspective and video export are also outside this checkpoint. Project JSON parsing
is bounded to 29 MB; a large editable project can still cause brief main-thread
work. Cloud URL capture and secure redaction remain excluded by privacy gates.

## Compact tool chrome and search follow-up

Tool names/artwork now occupy the slim global tool header, beside navigation,
search, offline/privacy links and theme controls. The shared tool frame and four
previously separate PDF pages no longer repeat a breadcrumb and large title.
Related tools use a bounded dropdown. Screenshot Studio begins immediately below
the bar, with its image actions and inspector/canvas workspace; the footer is
omitted on desktop to retain editing room. Informational privacy/offline pages
keep their normal page headings.

Search uses a viewport-bounded dialog with a separately scrollable, focusable
results region. Inspector scrolling belongs to focusable outer containers so it
still works when their fieldset controls are disabled. The canvas and layer list
also remain keyboard reachable, including at 100% zoom. These changes address
actual viewport/keyboard failures rather than hiding accessibility checks.

Reference: https://www.screenshot-studio.com/editor (inspected 2026-11-05).
The reference informed the general gallery/frame/finishing-control choices;
Kitolune uses original controls/rendering, retains its existing fonts and theme,
and adds no remote assets, fonts, compression endpoint or package dependency.

Manual final captures: `http://127.0.0.1:4186/images/screenshot-studio/`,
1600×1000 viewport, `.bench/studio-enhanced-nightdesk.png`; its actual worker
export is `.bench/studio-enhanced-nightdesk-export.png` (1600×1000 PNG). Mobile
capture: `.bench/studio-enhanced-final-mobile.png` at 390×844. Search proof:
`http://127.0.0.1:4186/`, 1280×720, `.bench/search-dialog-final.png`. Local server:
`pnpm exec wrangler dev --ip 127.0.0.1 --port 4186 --persist-to .bench/dashboard-preview-state --log-level warn`.
All were inspected as real browser/output images; no screenshot retouching.

## Compact workspace heading follow-up

The global bar now shows Kitolune branding and compact search/theme controls.
The editor toolbar carries its single Screenshot Studio H1 and illustration in
place of the generic On-device workspace label. On narrow screens, Open/Save
project keep accessible names and use compact icon buttons. Layout evidence
across the tool suite is recorded in DASHBOARD_UI.md; rendering, original-image
preservation, project serialization and worker behavior are unchanged.
