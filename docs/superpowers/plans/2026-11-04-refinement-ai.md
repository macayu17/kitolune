# Workflow refinement and local AI continuation

Goal: continue the full refinement/AI objective in verified slices. No claim that
this pass completes the wider catalogue, AI suite or release gates.

1. Workflow canvas: retain zoom while nodes are added/edited; pan only when a new
   selected node is outside the visible canvas. Fit remains explicit, with an
   initial readable view. Add percentage selection, real graph counts, clearer
   visual grouping and a theme-aware minimap. Reuse React Flow and local artwork.
   Files: workflow-canvas.tsx, workflows.css, workflow-builder.tsx and its E2E test.
   Tracer: set 75% zoom, add nodes, edit an option and assert zoom remains 75%.
   Verify pointer/keyboard graph connections, output correctness, Axe, mobile and
   reduced motion in Chromium/WebKit; build, lint, types and export checks.
2. Investigate the WebKit crop-preview failure from the retained trace and shared
   page-preview/adjust-preview code. Preserve PDFium; fix the actual lifecycle or
   capability failure, with a regression and a useful fallback on failure.
3. AI: review the failed generator result and compare a grounded local candidate
   using synthetic browser inference, bounded model assets and network traps.
   Do not relabel string utilities as AI or ship fabricated Q&A. Ship shared
   model-pack/worker support and real AI tools only after quality, cancellation,
   offline, license and privacy gates pass. Summary/chat remain in the objective.
4. Record current support, failed gates and size evidence in the registry/docs.

The owner authorized autonomous continuation. Existing untracked owner scripts
and the Grok prompt stay untouched. GitHub/Vercel state is checked separately
from local tests. No private document or embedding leaves the browser.
