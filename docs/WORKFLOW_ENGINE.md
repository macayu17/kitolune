# Local Workflow / Batch Automation Engine

Latest checkpoint: [the visual canvas](WORKFLOW_CANVAS.md) adds connected node
editing over the same runner and recipe schema. The linear-only editor notes
below describe the earlier foundation; they are superseded for graph editing.

## Implemented checkpoint — 2026-11-04

`/workflows/` now offers the connected canvas in WORKFLOW_CANVAS.md, with the
earlier linear Steps view kept for keyboard and mobile use. Both views share
three presets, file and step ordering, individual settings, explicit engine
preparation, per-step progress, cancellation, retry from originals and explicit
downloads. Nine existing local operations are supported: merge, rotate, reverse,
extract, delete, watermark, page numbers, compress and terminal split. Imported
validated DAGs preserve their edges and can run from either view.

The core API is in `packages/processing-core/src/workflow.ts` and
`workflow-runner.ts`; the PDF adapter is `apps/web/src/lib/workflow-pdf.ts`.
Execution is sequential over the existing private, integrity-checked merge
worker pack. No new production dependency or second PDF renderer is added.
Sources are preserved. Compression retains the input when rewriting cannot make
it smaller; copied-page operations retain their existing fidelity limitations.

Recipes use a strict versioned SHA-256 envelope, not an authenticity signature.
Import is limited to 64 KiB, twelve steps and known options/edges. Files are
limited to twenty PDFs, 32 MiB each / 64 MiB combined, with 128 MiB retained
intermediates; individual worker limits also apply. Results are published only
when the entire workflow succeeds. Saving is explicit, bounded to five local
recipes and deletable. Recipe settings include user-entered names/watermarks;
PDF files, source filenames, passwords and processing results are excluded.

Observed checks: 302 unit tests passed. The final rebuilt combined workflow,
homepage and workspace suite passed 45 Chromium/WebKit tests with one WebKit
offline skip. These cover all nine operations, independent Poppler PDF
text/order checks and Python ZIP checks, malformed/encrypted input, recipe
mutation, cancellation/retry, output URL cleanup, mobile layout, keyboard,
Axe and local network behavior. Chromium verified a prepared offline reload
and reselected original files. WebKit saved-session restore was verified online;
this Windows harness cannot certify its service-worker behavior. This is not
real Safari or phone proof.

Six additional installed Chrome/Edge checks pass: keyboard editing, independent
merge/reverse/number output with privacy interception, and prepared offline
reload in each browser. These are focused checks, not the entire tool matrix.
One focused Firefox attempt fails at `browserContext.newPage: Target crashed`,
before application navigation. Firefox, physical phones and real Safari remain
open support gates; this run does not diagnose the Firefox crash's root cause.

The broader first run found four WebKit failures: native IndexedDB Blob/File
writes broke three save/restore flows, and desktop-to-mobile CSS transitions
briefly overflowed the viewport. Saved sessions now serialize bounded original
bytes and metadata as ArrayBuffers, retain older File-record support, and remain
strictly opt-in. Mobile breakpoints disable the desktop transitions. All four
retained regressions pass in the rebuilt run; no database is reset.

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:export`,
`pnpm check:tools`, focused formatting and `git diff --check` pass. Repository-wide
`pnpm format:check` fails on thirty pre-existing files, including two owner temp
scripts; those files were not reformatted. The application exports 2,157 files /
56,325,292 bytes, with a 32,537,128-byte offline core. Workflow initial script
assets total 994,796 bytes / 305,392 bytes gzip (sum of individually compressed
scripts, including shared scripts). The merge pack is unchanged at 590,070 bytes;
no AI runtime/model ships in it. The workflow illustration is 22,076 bytes.

Reproduction commands for the final browser batches:

```powershell
pnpm exec playwright test e2e/workflows.spec.ts e2e/workspace.spec.ts e2e/workspace-layout.spec.ts --project=chromium --project=webkit --output=.bench/workflows-rechecked
pnpm exec playwright test e2e/workflows.spec.ts --project=chrome --project=edge --grep 'merges, reverses|keyboard|offline reload' --output=.bench/workflows-chrome-edge
pnpm exec playwright test e2e/workflows.spec.ts --project=firefox --grep 'keyboard' --output=.bench/workflows-firefox
```

The Firefox command fails as described above. Browser caches/environment setup
remain as documented in the repository; stop preview servers before rebuilding.
Local preview is `http://127.0.0.1:4186/workflows/`. This checkpoint is uncommitted
and has not been pushed or deployed; the prior remote baseline remains unchanged.

AI is still unavailable: the real browser model spike failed quality checks;
see [the retained evidence](../benchmarks/local-ai/README.md). Broader remaining
tools and M0 release gates remain open. No workflow security operations ship.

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
