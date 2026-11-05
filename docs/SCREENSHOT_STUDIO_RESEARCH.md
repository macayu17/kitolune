> Follow-up 2026-11-05: the first local editor is implemented and tested;
> see [current scope and remaining work](SCREENSHOT_STUDIO.md). This research
> remains the broader requested scope, not a claim that every item below ships.

# Screenshot Studio research — 2026-11-04

Owner request: a refined, feature-rich Screenshot Studio, integrated into the
local toolkit. This document records research and the build scope; it does not
claim that an editor is already implemented.

## Primary references

- Pika: https://pika.style/templates/screenshot-editor — background, browser
  frame, corner/padding/shadow controls, canvas presets, annotations and export.
- Shots: https://shots.so/ — device mockups and composition/layout choices.
- CleanShot: https://cleanshot.com/features?xs=1 — crop, annotations, numbered
  steps, multiple image composition and editable projects.
- Screely: https://screely.app/ — quick local editing with frames/backgrounds.

Use these interaction patterns as inspiration. Keep Kitolune's own artwork,
fonts, colors and composition; do not copy branding, assets or proprietary code.

## Requested editor scope

A dedicated workspace: large central preview, compact top import/export/undo
controls, left editing tools and a right inspector. Support file drop and paste,
background presets and custom colors/gradients/local images, canvas ratios and
custom dimensions, padding, image scaling, corners, shadows and frame controls.
Add crop/rotate, arrows, text, shapes/highlights and numbered steps, selectable
layers, undo/redo, explicit saved presets/projects, and preview zoom/fit.

Export PNG/JPEG/WebP at chosen resolution with transparent PNG where applicable,
plus an explicit clipboard action. Enforce tested pixel/memory/input limits;
keep rendering/export work in a worker with cancellation. Preserve originals,
revoke obsolete preview/output URLs and expose keyboard/mobile controls.

Do not advertise a secure redaction tool until independent pixel-level export
checks prove covered source pixels cannot be recovered. Editable projects can
contain original images and annotations, so saving must be explicit and clearly
explained. Blur is a visual effect rather than a privacy guarantee.

## Local-first boundaries and verification

Image import, edits and exports stay in the browser, with no account or upload.
Arbitrary website-URL capture and cloud sharing are separate network features
and are outside this local editor. Screen/tab capture, if added, must use an
explicit browser permission prompt and stop/release its media stream.

Verify decoded image pixels, export dimensions, composition/crop transforms,
undo/redo and project validation using synthetic fixtures. Browser checks cover
privacy/network traps, cancellation, keyboard/touch, clipboard failure handling,
offline reload and light/dark accessibility. Do not mark the registry implemented
or replace Coming soon until the actual editor passes its gates.
