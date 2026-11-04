# Workflow node canvas

Owner request: connect operation components as in n8n or DaVinci Resolve.
Use the existing local WorkflowV1 runner with a lazily loaded React Flow editor
(ADR 014), rather than a second execution engine or a custom canvas framework.

Desktop opens Canvas view: an input node, operation cards with the existing
raster illustrations, labeled ports and directed connections, and a derived
download node for every terminal operation. Nodes drag; the viewport pans,
zooms and fits. Selecting an operation exposes its existing settings in the
adjacent inspector. A Steps view retains the current keyboard/mobile interface.
Both views share one draft and one run/cancel/download implementation.

Connections support fan-out and ordered fan-in. Reject self-links, cycles,
duplicates, nonexistent endpoints and outgoing split connections. Removing a
connection or node can leave an incomplete draft; Run and recipe saving remain
disabled/rejected until the strict execution schema accepts it. Never silently
reconnect or reorder inputs when deleting a graph edge. Show input order in the
inspector and allow keyboard connection creation/removal. A blank node receives
no implicit input. Automatic terminal download nodes are presentation only.

Reuse explicit recipe save/export for graph edges and operation settings. Canvas
positions are session-only and are arranged afresh when reopened; never save
documents or node positions automatically. Preserve existing recipe version and
checksums. Lock graph edits during preparation/execution. Selection and viewport
changes do not discard output; graph/options changes do.

Use Kitolune fonts, theme tokens, subtle grid, clear port labels, directional
edges and static state colors. No permanent animation, copied reference UI,
remote assets or telemetry. React Flow attribution remains visible. Full canvas
editing is optional on mobile; Steps and connection form remain available.

Acceptance: graph helper tests; real browser mouse connection/drag, keyboard
connection editing, invalid edge rejection, branching with independent PDF
output checks, recipe round trip, cancel/privacy/offline regressions, responsive
layout and Axe. Verify exact package version/licenses and build/static export.
No AI or additional PDF tools are added in this slice.
