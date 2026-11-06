# Existing-tool UX and SEO workstream

Owner goal, 2026-11-06: refine existing tools and their controls/tooltips, add
small uploaded-document previews where useful, then improve SEO for a product
intended for monetization. New attendance work is paused in a scoped Git stash;
it is excluded from this workstream and production builds.

## Completion requirements

- Inventory every implemented tool route, shared interface and input/output flow.
  Record browser errors, overflow, missing labels/hints and preview gaps; fix
  findings and run the relevant real processing/output/privacy regressions.
- Verify tooltip hover, keyboard focus, Escape, pointer travel, placement and
  cleanup. Keep essential instructions visible and preserve existing help.
- Use the existing PDF renderer for small previews, bounded/on demand, with
  cancellation, URL cleanup and an honest unsupported-browser state. Do not
  replace output verification with a thumbnail or silently add another engine.
- After the UX pass, audit crawlability, unique useful static page content,
  metadata, canonicals, sitemap/robots, internal links and performance. Index
  only genuinely ready tools under the registry/release policy. Do not invent
  reviews, usage, legal guarantees or structured-data claims. No private-file
  analytics or advertising scripts inside document processing.
- Verify the deployed build separately from local checks. Search traffic and
  ad-network acceptance are outcomes to measure, not promised test results.

## Shared tooltip checkpoint

Native-title hints on the sidebar, theme labels, merge filenames, workflow
controls and Screenshot Studio now use one shared fixed-position tooltip. Icon
buttons with accessible names also expose their names as hints. The bubble
supports keyboard focus, Escape/click dismissal, pointer travel, viewport
clamping and cleanup of its own aria-describedby token without deleting existing
help. It has no motion dependency and is removed for printing. Palette swatches
are named and keyboard focusable. Text is rendered as text, never HTML. No new
dependency or worker/network behavior.

Four Chromium/Windows WebKit checks pass in `.bench/tooltips-browser-final/`: all
six studio look hints, disabled Undo hint, sidebar focus/hover/Escape and pointer
travel, radio help preservation, mobile bounds and tooltip Axe. An initial test
accidentally clicked a homepage task link while trying to blur focus; this was
corrected to blur without navigation. No production bypass was added. The
existing full unit suite passes 541 cases across 49 files; strict typecheck and
ESLint pass. A real desktop screenshot was inspected at 1440x1000 against
http://127.0.0.1:4183/ (`.bench/tooltip-inspect.png`).

These are shared-component checks, not proof that every tool's processing works.
The route audit, complete interaction/output pass, preview integration and SEO
remain in progress. Real Safari/physical touch devices remain unverified.
