# Local text categorization feasibility — 2026-11-05

This is an isolated synthetic-data benchmark, not a shipped tool or an additional
production model pack. The production application still exposes two experimental
semantic tools. The failed embedding-based categorizer route was removed before
publication; its development patch/test remain under the ignored `.bench/`.

## Reproduce

From the repository root with the normal frozen pnpm install and Node 24:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='F:\kitolune-m0\.bench\browsers' # or your installed browser cache
node benchmarks/local-categorization/prepare.mjs
node benchmarks/local-categorization/run.mjs
```

Preparation reuses `scripts/prepare-ai-runtime.mjs` to verify the pinned browser
SDK/runtime (Transformers.js 4.3.2, Apache-2.0; ONNX Runtime 1.31.1, MIT). It
downloads the pinned model to `.bench/category-nli/public`, validates all five
asset lengths and SHA-256 values, and copies the benchmark worker. The ONNX
weight hash matches upstream LFS metadata. Small-file hashes pin the measured
revision bytes; no upstream signature verification is claimed. No Python,
native inference or additional npm dependency is needed. Normal application
builds do not download or include this candidate.

The runner binds only 127.0.0.1:4188 and closes its server and browsers afterward.
It evaluates real one-thread WASM/q8 inference in Chromium and Windows WebKit.
All requests must be same-origin static GETs without query strings. The worker
permits only local model/runtime fetches, disables remote models and blocks
XHR/WebSocket. Only synthetic fixtures contain the private-marker string;
requests must not contain it. This is a bounded benchmark privacy observation,
not production pack/network certification.

## Observed results and rejected approaches

- Existing MiniLM sentence embeddings plus cosine label matching correctly
  rank only **4/6** marker-prefixed examples. Both software examples rank travel
  first. Adding a sentence template does not fix them. All original diagnostic
  scores are in `rejected-embedding-results.json`; do not ship this approach as
  a classifier or change the expected answers to match it.
- Candidate: `Xenova/nli-deberta-v3-xsmall`, revision
  `2a4f614a701367a02d51389039afc998faeda637`, exported from
  `cross-encoder/nli-deberta-v3-xsmall`. The upstream model card declares
  **Apache-2.0**. It is an English NLI model, not a generator.
- Independent multi-label scoring ranks only **5/6** examples correctly; those
  unmodified results are retained in `independent-label-results.json`.
- For the requested choice among categories, exclusive classification
  (`multi_label: false`, hypothesis `This text is about {}.`) ranks **6/6**
  correctly in both browsers. The cooking example involving pasta has a small
  lead (approximately 0.386 versus 0.357); these scores depend on the category
  set and are not calibrated confidence. The tool must allow human review and
  must not automatically apply labels or claim to reject unrelated topics.
- Latest `browser-evidence.json`: model loading about **1.61s Chromium / 1.68s
  WebKit** from localhost; warm inference for three categories about **160–255ms**
  across the six examples. Empty and oversized texts are refused. Termination
  after the model-load event drops unfinished inference; an already-loaded
  worker completes another real classification with browser networking offline.
  Both browsers record no warning/error or unexpected/private-marker request.
  This does not prove cold offline loading, production cancellation UX, peak
  memory, real Safari or physical-device support.

## Integration gate

Five model/tokenizer assets total **95,904,733 bytes**; the ONNX file alone is
**87,246,587 bytes**. It exceeds the production host's 25 MiB per-file limit.
Before creating a public route, implement and test integrity-checked static
chunks, explicit optional install/remove controls, bounded worker input/output,
cleanup/cancellation, cold offline reload, a wider domain/ambiguity corpus,
accessible responsive UI and accurate registry/support labels. Reuse the
existing browser AI runtime and pack contracts; do not silently add a cloud
fallback. Peak memory and physical-device testing remain open.

This candidate cannot summarize or chat about PDFs. The failed flan-t5-small
summary/chat gate remains unchanged. A generative model requires its own pinned,
grounded quality and device/memory feasibility evidence.

Primary sources:
[upstream model card](https://huggingface.co/cross-encoder/nli-deberta-v3-xsmall),
[pinned ONNX export](https://huggingface.co/Xenova/nli-deberta-v3-xsmall/tree/2a4f614a701367a02d51389039afc998faeda637),
[Transformers.js](https://github.com/huggingface/transformers.js).
