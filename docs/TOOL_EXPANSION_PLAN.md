# Full tool expansion and verification

On 2026-12-02 the registry had 601 entries, with 267 implemented, 330 planned,
three experimental, and one blocked. The saved Jellykit inventory has 496
entries. Of those, 202 map to implemented tools, 291 are planned, two are
experimental, and one is blocked. The new CSV tools and their evidence are in
[the current status](STATUS.md).

Owner instruction, 2026-11-03: implement the full saved Jellykit catalogue,
test each operation, retain failures, and keep expansion smooth. This supersedes
the earlier catalogue-only slice. The saved inventory has 496 reference entries;
the 276-entry local registry is a different count and must not be presented as
full reference coverage.

2026-11-04 checkpoint: the live registry has 585 capabilities: 226 implemented,
357 planned, one experimental viewer and one blocked encryption capability.
The new `/workflows/` builder composes nine existing PDF operations; it does not
complete the remaining catalogue. AI summary/chat remain unavailable after the
first real browser candidate failed factual quality checks. See WORKFLOW_ENGINE
and `benchmarks/local-ai/README.md`. The older 276-entry count above is historical.

Keep one implementation per capability. Map reference aliases explicitly;
do not generate duplicate engines or pretend an approximate operation is a
complete studio. The existing processing, registry and static-export boundaries
remain in force. No remote processing, public deployment or security waiver.

- [x] Establish `data/tool_verification.json`, one row per reference tool, with
  canonical registry ID, implementation state, verification state, evidence and
  known defects. Preserve failed findings after fixes as regression evidence.
- [x] Complete the first shared-engine audit tracer: quoted
  CSV and JSON/CSV round trips. Files: `apps/web/src/lib/string-tools.ts`,
  `apps/web/src/lib/data-tools.ts`, `tests/data-tools.test.ts`. Require fixed
  expectations for quoted commas, newlines, escaped quotes, missing columns,
  malformed input, empty input and limits. No silent truncation of values.
- [x] Move expensive text/data operations into one cancelable private worker;
  bound requests, preserve originals, and expose explicit run/error/results.
  Files: `apps/web/src/components/string-bench.tsx`,
  `apps/web/src/workers/string.worker.ts`, shared worker asset/manifest loaders.
  Prove cancellation with an intentionally expensive regex and verify offline
  operation and private synthetic input never entering network requests.
- [ ] Extend and test text, data, developer, design and calculator engines in
  cohesive batches, with operation-specific labels and examples. Every new
  registry capability needs positive, negative and boundary expectations;
  a dispatcher test alone is insufficient proof of correctness.
- [ ] Audit and extend the image engine with decoded-output tests for geometry,
  alpha and pixel transforms, plus signature/size/animation limits and cleanup.
- [ ] Audit and extend PDF operations using independent text/structure/visual
  checks. OCR, Office conversion and security require engine-specific feasibility
  evidence before their Coming soon status changes.
- [ ] Implement local file, business, social and media workflows using shared
  engines and truthful support labels. Verify generated files independently;
  record unsupported browser codecs and device permissions per operation.
- [ ] Run the full registry/output/privacy/offline/accessibility/browser matrix;
  measure shell/engine sizes and resource cleanup, reconcile the ledger and
  report every remaining failed or unrun gate.

Cross-cutting regression found during catalogue checks: an outstanding IndexedDB
theme read can overwrite a newer user selection in WebKit. Fix at ThemeToggle's
shared state boundary and retain a browser regression before continuing.

Commands: `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`,
`pnpm check:export`, focused Playwright output/privacy/offline tests followed by
the broader matrix. Stop the preview before rebuilding; do not mutate the
export while a browser suite is running.
