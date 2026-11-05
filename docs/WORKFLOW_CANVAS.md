# Workflow canvas — 2026-11-04



## Viewport refinement — 2026-11-05

Node additions and settings changes retain the chosen zoom. A newly added node
outside the viewport is panned into view without changing scale. New recipes
open with a readable fitted view; Fit and Arrange provide explicit overviews.
The footer includes percentage selection, the canvas shows real graph counts,
and the minimap follows the active theme. The 75-percent regression adds nodes
and edits the recipe without resetting zoom in Chromium and WebKit. Connection
editing/branch output tests explicitly use Fit to reach offscreen nodes.

## Full workspace checkpoint

The workflow route now occupies the viewport: compact recipe/run/save/import/export
controls across the top, a searchable left operation palette, a central canvas
with zoom controls and minimap, and a scrollable right inspector. The global
page header/footer are omitted on this route. Inputs, selected-step settings and
saved recipes share the inspector. Prepare tools stays accessible in the toolbar;
output nodes explain the explicit downloads. Steps view remains available, with
stacked panels on narrow screens. No new processing operation or persistence is
introduced by the rearrangement.

The existing fitted overview still refits when nodes are added. The owner has
requested a closer default and preserved zoom, plus another visual refinement;
that follow-up is intentionally deferred until this checkpoint is pushed.

The combined six-spec browser batch completed with **63 passed, 1 failed and
2 skipped** across Chromium/WebKit. Workflow graph/engine, privacy, independent
PDF output, desktop/mobile layout, light/dark Axe, sessions and sliding highlights
passed. The failure is the WebKit adjustment-preview test: crop stayed at
“Preparing the page preview” beyond its 20-second assertion. Its later watermark
and rotate assertions were not reached. Chromium passed that same test. Both
skips are the existing Windows WebKit service-worker limitations. Evidence:
`.bench/workflow-workspace-final/`; this is not a fully green browser release.

After the final toolbar preparation/output-inspector corrections, the focused
canvas rerun passes four Chromium tests and three WebKit tests, with one WebKit
offline skip. The first WebKit rerun used the wrong browser cache path and could
not launch; the corrected run explicitly sets `PLAYWRIGHT_BROWSERS_PATH` to the
installed cache. Evidence: `.bench/workflow-workspace-last-checks/` (Chromium)
and `.bench/workflow-workspace-last-webkit/` (WebKit). The new checks exercise
the visible toolbar preparation control and output inspector as well as the
existing graph/output/privacy/accessibility behavior.

Final export: 2,164 files / 56,329,171 bytes. Offline core
`73439bf1b0c6a7ec`: 1,230 assets / 32,538,035 bytes. These include Cursor's
current work and all pending workflow/dashboard changes; they are artifact
sizes, not physical-device peak-memory measurements.

The unit suite passes 306 tests. Lint, workspace type checks, static build,
export/registry validation and changed-file formatting are checked separately.
The shared PDF tools pack remains 590,070 bytes. Real Safari/phones, the wider
tool matrix, Firefox startup, security operations and local AI quality gates
remain open. GitHub publication does not certify a deployment or close them.


Owner-requested node editing now uses a client-only React Flow canvas over the
existing private workflow engine. It is the desktop default; Steps view remains
available for keyboard and mobile use. Both views share the same recipe.

Choose a preset for a connected starting graph, or click an operation in the
searchable left palette to add an unconnected node. Connect a source's right port to an operation's left port. Selecting
an operation opens its settings and ordered inputs in the adjacent inspector.
The inspector's native input selector/Connect/Disconnect controls provide a
keyboard alternative to dragging. The input node opens the file inspector;
download nodes explain the explicit result actions in the bottom bar. Drag a node card to move
it. Zoom/fit controls and Arrange change only presentation.

Branches apply their operations to the incoming PDF collection. Multiple inputs
are concatenated in displayed connection order; Merge preserves that order.
Terminal nodes are the downloadable outputs. Split stays terminal because it
may produce a ZIP. Invalid links are refused. Deleting an edge/node can leave
a disconnected draft; connect it before running or saving/exporting a recipe.
Do not silently reinterpret a broken graph as a different operation sequence.

Saved recipes keep graph connections and options; canvas coordinates are
session-only and reset when reopened. The previous WorkflowV1 schema, checksum,
five-recipe storage limit and explicit-save behavior remain unchanged. Private
files and generated results remain ephemeral unless Save session is chosen.

Implementation: `workflow-canvas.tsx` presents the graph; `workflow-graph.ts`
handles topology edits/layout; `workflow-builder.tsx` owns execution, files,
recipes and both views. `@xyflow/react` is pinned to 12.12.1, with its MIT notice
and attribution retained. Styling follows local fonts/theme tokens and reduced
motion. The primary React Flow chunk is 187,631 bytes / 60,162 bytes gzip in
the measured build. Initial workflow scripts total 1,004,827 bytes / 308,505 gzip,
including shared scripts; these totals exclude subsequently imported chunks.
The existing PDF worker pack remains 590,070 bytes.

The new dependency scan covers 352 packages: zero AGPL/GPL, six existing review
flags and six existing unresolved notices. No new notice gate is introduced.
Raw SBOM/review artifacts are in `.bench/workflow-canvas-licenses/` and notices
ship in `/licenses/THIRD_PARTY.txt`. The license-bundle Git attribute preserves
upstream trailing whitespace rather than editing their grant text.

The earlier canvas checkpoint passed fifty combined workflow/home/workspace tests in
Chromium and WebKit, with two WebKit service-worker skips. The unit suite passes
306 cases; lint, type checks, static build/export, registry checks, focused
formatting and diff checks pass. The export has 2,163 files / 56,278,101 bytes;
the offline core has 1,229 assets / 32,485,411 bytes. These are local artifact
measurements, not a peak-memory or physical-device certification.

The initial browser checks reproduced and fixed three issues: fitting only the first node,
constructing an empty-input draft through the strict execution validator, and
ARIA port/button labels. Retain the pointer, keyboard, branching, recipe,
offline/privacy, mobile and Axe regressions in `e2e/workflow-canvas.spec.ts`.

Commands:

```powershell
pnpm exec playwright test e2e/workflow-canvas.spec.ts e2e/workflows.spec.ts e2e/workspace.spec.ts e2e/workspace-layout.spec.ts --project=chromium --project=webkit --output=.bench/workflow-canvas-final
pnpm exec playwright test e2e/workflow-canvas.spec.ts --project=chromium --project=webkit --output=.bench/workflow-canvas-complete
```

The second focused run checks final card-body dragging and keyboard connection
creation, light/dark Axe, mobile Steps layout, recipe save/reload, independent
branch PDF output and offline canvas loading against the final build. Explicit
dark-theme selection is used; System theme follows CSS media queries without
setting an HTML data-theme attribute.
Result: five pass and one WebKit offline skip, with no remaining failures.
Local preview is running at `http://127.0.0.1:4186/workflows/`; the route returns
HTTP 200 with the configured CSP. Deployment is separate from local preview and GitHub publication.

Firefox page creation crashes on this machine; real Safari and physical phones
remain unverified. Windows WebKit service-worker tests remain explicitly skipped.
No new AI/PDF operations or change to deployment/indexing policy is included.
