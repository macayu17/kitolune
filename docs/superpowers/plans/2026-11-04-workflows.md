# Local Workflows Implementation Plan

> For agentic workers: implement inline or use subagent-driven development with
> isolated ownership and review. Preserve owner files and existing tool behavior.

**Goal:** Run reusable, private PDF workflows with validated recipes and real outputs.

**Architecture:** A UI-independent WorkflowV1 validator/runner in processing-core
calls an app adapter over the existing MergeRunner. The accessible builder owns
ephemeral inputs/results and explicit recipe persistence. No new engine or CDN.

**Tech Stack:** Existing TypeScript, Zod, React, pdf-lib worker, Cache Storage,
Web Crypto, Vitest and Playwright. No new dependency for the initial editor.

## Task 1 — Graph, recipes and sequential runner

- [x] Create `packages/processing-core/src/workflow.ts` and
  `workflow.test.ts`; export the API from `index.ts`.
- [x] Export WorkflowV1/WorkflowStep types and `parseWorkflow`,
  `workflowExecutionOrder`, `exportWorkflowRecipe`, `importWorkflowRecipe`.
  Strictly validate all nine operation options, IDs, edges and terminal split.
- [x] Export `runWorkflow(workflow, files, {signal, execute, onStep})` with
  adapter signature `execute(step, files, signal): Promise<File[]>`. Emit
  waiting/running/done/failed/cancelled states, execute topological order,
  retain terminal outputs and release consumed intermediates. Enforce bounds.
- [x] Verify checksum mutation, cycle/unknown/extra-field rejection, deterministic
  order, batching/branching, memory bounds and cancellation with concrete fixtures:
  `input → rotate → reverse`, and two input branches → merge. No later execute
  callback starts after cancellation. Do not use private documents.
- [x] Run `pnpm exec vitest run packages/processing-core/src/workflow.test.ts`
  and processing-core TypeScript checks. Review spec compliance then code quality.

## Task 2 — Adapter, builder, persistence and discovery

- [x] Create app `lib/workflow-pdf.ts`, `lib/workflow-templates.ts`,
  `components/workflow-builder.tsx`, `app/workflows/page.tsx` and workflow CSS.
- [x] Map supported registry IDs to MergeRunner operations. Release each
  temporary output URL immediately after creating its next-step File; dispose
  the runner in finally. Validate registry availability and actual PDF signatures.
- [x] Add presets, step settings/reordering/removal, file ordering, pack
  readiness/explicit preparation, progress/cancel, error recovery and download
  links. No files or results in persistent recipe storage.
- [x] Implement explicit local recipe save/delete and bounded JSON import/export
  through the checksummed core API. Handle corrupt/quota/unavailable storage.
- [x] Register the workflow route, add sidebar navigation and command discovery;
  generate its own raster illustration and update the artwork manifest.

## Task 3 — Integration verification

- [x] Add `e2e/workflows.spec.ts`: merge two marker PDFs → reverse → number,
  independently verify text/order and page count; rotate → split and inspect ZIP
  outputs; recipe export/import; malformed recipe; corrupt/encrypted input;
  cancellation/retry; offline; no private network markers; keyboard/mobile/Axe.
- [x] Run lint, TypeScript, units, static build/export and appropriate browser
  regressions. Stop the local preview before rebuilding and restart it afterward.
- [x] Measure worker/core sizes and output limits. Update WORKFLOW_ENGINE.md,
  registry/verification ledger and ADRs with actual results and open gates.

## Task 4 — Local AI feasibility, then further feature batches

- [x] Independently investigate pinned, licensed browser inference with synthetic
  summary/Q&A examples. Keep spikes under `.bench/ai-feasibility`; no tracked
  dependency/model changes until evidence and integration design are reviewed.
- [x] Preserve the complete remaining-tool scope in TOOL_EXPANSION_PLAN.md and
  the reference ledger. Passing workflows does not complete AI or the backlog.

## Observed outcome

Workflow code and discovery are implemented. The core suite passes; browser
verification and limits are recorded in WORKFLOW_ENGINE.md. The first broader
regression reproduced mobile sidebar transition overflow and WebKit IndexedDB
Blob/File write failures. Mobile breakpoint transitions are disabled; explicit
saved sessions now store original bytes/metadata as ArrayBuffers while reading
older File records. The rebuilt combined suite passes 45 Chromium/WebKit tests,
with one WebKit offline skip. All four original failures pass after the fixes.
The unit suite passes 302 cases; lint, types, static build/export and registry
checks pass. WORKFLOW_ENGINE.md retains measured sizes and privacy limitations.
Six focused installed Chrome/Edge workflow checks also pass. A Firefox attempt
crashes creating a page before application navigation; that gate remains open.

The AI feasibility investigation is complete for this candidate, not the AI
features. Retained scripts and synthetic outputs live in `benchmarks/local-ai/`;
downloaded packages/models remain ignored in `.bench/ai-feasibility`. Eleven
short factual questions yield seven correct answers; the candidate is rejected.
No model dependency or AI route ships. The full remaining-tool scope stays open.

Repository-wide formatting fails on 30 pre-existing files, including owner temp
scripts left untouched. Focused changed-file formatting passes. Independent
subagent review was unavailable because the agent service reached its usage
limit; source review and actual checks were performed in this thread.
