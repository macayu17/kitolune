# Local workflows and AI expansion

The owner authorized implementing the remaining toolkit, including repeatable
workflows and AI. Existing privacy, correctness and static-export rules apply.
Implement in coherent batches; this first subsystem establishes the workflow
runner and accessible builder. AI feasibility proceeds independently and does
not permit a cloud fallback or simulated summaries.

## Workflow behavior

Provide `/workflows/` with an ordered step editor, presets, PDF inputs, individual
step settings, progress, cancellation and explicit downloads. Reuse the existing
PDF operations. Initial operations are merge, rotate, reverse, extract, delete,
watermark, page numbers, compress and split. Split is terminal because its output
may be a ZIP. Apply single-document operations independently to a batch; merge
combines the selected incoming files. Preserve source documents.

Use the WorkflowV1 graph in WORKFLOW_ENGINE.md, with `$input` as the entrypoint.
Validate unique IDs, references, cycles, tool/options schemas and output/input
compatibility before processing. The runner supports fan-out/fan-in even though
the initial editor presents a linear chain. Execute one heavy job at a time.
Bound recipes to 64 KiB and twelve steps, inputs to twenty PDFs / 32 MiB each /
64 MiB total, and retained intermediate files to 128 MiB. Release intermediates
after their final consumer; stop immediately on failure/cancellation. Do not
publish partial results as a completed workflow.

Show required pack size/readiness before Run. Existing installed verified packs
are reused; missing packs require an explicit Prepare action. No HTTP or custom
code nodes, external input URLs, remote file processing, encryption or redaction.

Recipe export/import uses a versioned, SHA-256-checked envelope. Recipes contain
only names, tool IDs, options and graph edges. Saving on this device is explicit;
files, generated results and document metadata are never saved in a recipe.
Imports fail closed for unknown versions, invalid checksums, excessive sizes,
unknown tools, cycles, invalid options and injected fields. Users can delete
saved recipes. Run again retries from the preserved original inputs.

## Acceptance

Unit tests cover graph validation, option bounds, checksummed round trips,
deterministic ordering, branch retention, memory limits, failure and cancellation.
Browser tests cover recipe editing and import/export, independent PDF output
text/order/rotation checks, original preservation, cleanup, network interception,
offline execution after installation and keyboard/mobile accessibility.

The optional React Flow canvas follows the functioning runner and accessible
editor (ADR 014); it cannot replace the keyboard/mobile step list.

## AI and remaining tools

PDF summary and grounded Q&A require real browser inference, explicitly installed
model assets, supported-device checks, local extraction and source-page citations.
No API-key text upload. Verify model/runtime licenses, pinned artifacts, integrity,
network isolation, download size, memory, cancellation, offline reuse and output
quality before promoting a tool. Keep unsupported models/features unavailable.
Continue the reference-tool ledger and operation-specific tests in later batches.

## Reference observations

Public pages retrieved 2026-11-04: Hell Yeah PDF's workflow page exposes an input →
merge → compress → download graph; its dashboard marks AI tools Soon. iHatePDF's
workflow describes configurable ordered steps, presets and batching. Its chat
page explicitly sends extracted text to Gemini, and its summarizer content has
conflicting local/cloud claims. These observations inform capabilities and do
not establish competitor processing correctness or justify changing Kitolune's
privacy boundary. Sources: https://hellyeahpdf.vercel.app/tools/workflow-builder,
https://hellyeahpdf.vercel.app/dashboard, https://www.ihatepdf.cv/workflow,
https://www.ihatepdf.cv/chat-with-pdf, https://www.ihatepdf.cv/summarize-pdf.
