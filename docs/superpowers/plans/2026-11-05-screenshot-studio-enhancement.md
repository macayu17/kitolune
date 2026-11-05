# Screenshot Studio composition and analysis implementation plan

> Execution: use the executing-plans workflow locally, one verified slice; no delegation.

**Goal:** Improve the existing studio with built-in presentation options, realistic frames and local source/canvas analysis, inspired by https://www.screenshot-studio.com/editor without copying assets or code.

**Architecture:** Extend the existing image-worker request/result contract. Use one shared geometry helper for rendering and analysis, bounded sampled pixel analysis, and backwards-compatible defaults for version-1 projects. No new dependency, remote font, image upload, cloud inference or automatic document persistence.

**Tech stack:** Existing React/Next static export, TypeScript, OffscreenCanvas image worker, Vitest and Playwright.

- [x] Tracer: pure tests for old-project migration, geometry, palette/alpha extraction, scaling/clipping diagnostics and invalid settings. Run focused Vitest; expect new capabilities missing before implementation.
- [x] Extend screenshot-project.ts, add screenshot-composition.ts and screenshot-analysis.ts. Keep all geometry/filter/style settings bounded. Test malformed worker metadata.
- [x] Extend screenshot-render.ts and the shared image result reader: real browser/desktop/dark/glass/paper/phone/laptop frames; linear/radial/mesh backgrounds, textures, tilt/scale/position, shadow controls and image color adjustments. Analyze source pixels only on import, in the same network-disabled worker.
- [x] Improve screenshot-studio.tsx/css with a look gallery, palette gallery, grouped finish controls and source/canvas analysis card. Preserve preselected styles on import and original files on failed import. Keep keyboard controls, reduced motion and mobile layout.
- [x] Verify real decoded outputs, old/new editable projects, analysis-driven suggestions, cancellation, no private egress, cold offline behavior, accessibility and small screens. Recheck shared image tools for regressions. Run lint/types/units/build/export/registry checks; record measured size changes and unsupported platforms.
- [x] Inspect real browser screenshots, update studio docs/registry/ADR and prepare the verified checkpoint for publication. Preserve all owner scratch files. Production commit/runtime verification is reported after the push.

Not in this slice: video/3D animation engines, remote assets, SVG intake, security redaction, arbitrary URL capture, or cloud compression. Local photo/multi-image composition needs a separate bounded payload and project-format expansion.

Owner steering during implementation: fix the overflowing global search dialog
first; use the existing top bar for compact tool titles/artwork across all tool
pages. Implemented in command-palette/globals, SiteHeader/WorkspaceLocation,
ToolPageFrame/tool-workspace.css and Merge/Split/Rotate/PDF Studio. Added search
and compact-header browser checks. The final studio/UI batch passes 13 checks,
with three known WebKit skips; The PDF/image regression batch passes 16 more cases. Publication follows.
