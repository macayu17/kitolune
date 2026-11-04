# Workflow Canvas Implementation Plan

> Implement inline using executing-plans. Preserve the existing dirty worktree.

**Goal:** Edit and run real connected PDF workflows on a node canvas.
**Architecture:** React Flow presents WorkflowV1; pure graph helpers edit edges,
validate draft topology and calculate a bounded initial layout. The current
builder owns files, recipes, settings, execution and cleanup.
**Tech Stack:** React/TypeScript, @xyflow/react 12.12.1 (MIT), existing worker,
Vitest and Playwright. No second processing engine.

- [x] Add graph helper tests for valid/invalid edges, disconnection/deletion,
  deterministic layout and preserving merge input order; implement helpers in
  `apps/web/src/lib/workflow-graph.ts`.
- [x] Build `components/workflow-canvas.tsx`, lazy loaded from the existing
  builder; custom nodes, ports, state colors, viewport controls and selection.
- [x] Integrate Canvas/Steps views, selected-node inspector and accessible
  connection controls in `workflow-builder.tsx`; style the route without
  changing unrelated tools. Import React Flow CSS after Tailwind globally.
- [x] Test actual pointer/keyboard connections, branching PDF output, recipe
  edges, offline/privacy/cancellation and mobile/Axe. Preserve existing list tests.
- [x] Review new licenses, run lint/types/units/build/export and browser checks,
  measure size changes, update workflow docs/ADR/registry support notes and
  restart the local preview. Report failed/unverified gates accurately.

Result: 306 unit cases, fifty combined Chromium/WebKit regression checks
(two offline skips), and five final canvas checks (one offline skip) pass.
Final canvas checks include light/dark Axe, card-body drag, keyboard connections,
saved branches and independent PDF outputs. Lint, types, build/export, registry,
focused formatting and diff checks pass. The new dependency scan introduces no
AGPL/GPL or unresolved notices. See WORKFLOW_CANVAS.md for sizes and retained
Firefox, real Safari/phone, peak-memory and existing release limitations.
