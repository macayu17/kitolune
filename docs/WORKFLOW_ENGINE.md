# Local Workflow / Batch Automation Engine

## Goal
Reuse validated operations, no network calls, no server-side execution. Flow editor is secondary to an established pipeline API; never make logic depend on UI graph shapes.

## Typed workflow model
```ts
type WorkflowV1 = {
  schemaVersion: 1;
  id: string;
  name: string;
  steps: Array<{
    id: string;
    toolId: string;
    options: Record<string, unknown>;
    inputFrom: string[]; // previous step IDs or explicit entrypoints
  }>;
};
```
Inputs and outputs must have declared file format capabilities; validate directed acyclic graph, optional fan-out, no implicit conversion/cycles. Keep schema migration for future versions. Use structured-clone-safe data across workers.

## Execution
1. Validate schema/step registry and file compatibility, reserve resource budgets.
2. Resolve engine packs, show offline readiness; if not installed, ask user, no silent network.
3. Produce DAG topological order and maintain per-step state (`waiting|running|done|failed|cancelled`).
4. Execute steps in limited concurrency; intermediate outputs temporary, memory cleanup on consumers finished.
5. Support explicit cancel, retry from safe checkpoint and human-readable per-stage errors. Save graphs as local JSON and import/export after schema validation.

## Initial template examples
- Merge multiple PDFs → add page numbers → download.
- Rotate selected pages → split into page ranges → download ZIP.
- Extract pages → watermark → reduce metadata → download (where engine gates passed).
- Images → resize → combine into PDF → download.
- OCR → compression requires independently checked output quality; do not offer prevalidated until both tasks verified.

## UI
React Flow is preferred for graph editor, lazy loaded. Provide linear step-list alternative for keyboard/mobile users. Graph-only editing is insufficient for accessibility. Edges highlight failure/progress without intensive perpetual animation. Templates and history local by default.

## Security
No custom code nodes or arbitrary JavaScript execution, no HTTP request nodes in private workflows, no external URLs, no shell access. Parsing imported workflow JSON requires size caps and schema validation. Operations comply with original tool's privacy/support contract.

## Acceptance
Deterministic results for deterministic operations; importing saved workflow preserves schema; cycle invalid; wrong file MIME rejected; offline execution after packs installed; cancellation and cleanup verified; no intermediate file egress.
