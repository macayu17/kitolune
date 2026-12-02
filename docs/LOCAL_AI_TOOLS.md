# On-device semantic tools — 2026-11-05

Two experimental tools are available at `/ai/document-search/` and
`/ai/text-similarity/`. They run a real sentence-embedding model, rather than a
string-matching substitute or a cloud API. Registry status remains `spike`,
fidelity is experimental and both routes stay out of search indexes. These
checks do not finish the broader AI request or certify every browser/device.

## Behavior and limits

Semantic document search ranks up to 128 passages from 64,000 source characters,
with an 800-character query. PDF sources are limited to 25 pages / 8 MiB; text
and Markdown files must be UTF-8 and at most 256 KiB. Results quote source text
and retain PDF page numbers. Scanned pages need OCR, which is not provided.
PDF text reading currently needs the existing PDFium worker's canvas capability;
Windows WebKit can use pasted/TXT input but cannot read PDFs in this harness.

Text similarity compares two short passages of up to 800 characters each. The
English sentence model reads at most 256 tokens per passage. Scores are cosine
similarities, not confidence probabilities, factual agreement or correctness.
Opposite claims can share vocabulary and receive a high similarity score.

Inputs/results/embeddings are ephemeral. Saving an original file through the
existing Save session control is explicit; embeddings are never included.
Changing an input clears the previous output. Cancel terminates the worker and
drops partial vectors; retry starts a fresh worker. Every worker/blob URL is
released on success, error, cancellation or unmount. The model can be explicitly
removed without removing source inputs or saved documents.

## Model, runtime and privacy

- Model: `Xenova/all-MiniLM-L6-v2`, revision
  `751bff37182d3f1213fa05d7196b954e230abad9`, Apache-2.0 according to the
  [publisher's model card](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9).
  Five model/tokenizer assets total 23,685,172 bytes.
- Transformers.js 4.3.2 (Apache-2.0), ONNX Runtime Web/Common 1.31.1 (MIT).
  Official browser distributions are pinned by npm SHA-512 integrity; upstream
  runtime LICENSE and ThirdPartyNotices are retained in
  `scripts/notices/onnxruntime-1.31.1/`. The build checks their existing SHA-256
  pins and ships them with the model attribution in `/ai/THIRD_PARTY.txt`.
  The browser
  bundle avoids installing/importing the SDK's native Node runtime and sharp.
- `scripts/prepare-ai-runtime.mjs` and `prepare-ai-assets.mjs` verify every
  distribution/model before making public static assets. The original model
  files remain unchanged; BertTokenizer is constructed with an explicit
  256-token configuration. The benchmark verifies the actual encoded sequence
  length, because the convenience pipeline ignores a `max_length` call option.
- The `local-ai` pack is 39,434,449 bytes (37.6 MiB), downloaded only after the
  user chooses Download local AI tools. PDF search also prepares the existing
  PDF packs. AI assets are excluded from automatic shell precaching; AI page
  HTML remains in the shell so a prepared cold offline reload works.
- Parent code reads only verified cached assets, transfers model/WASM buffers,
  and creates verified SDK/runtime/worker blob URLs. The processing worker uses
  the existing frozen network lockdown. Model reads are served from in-memory
  Responses; runtime JS and WASM bytes are already verified. Private text is
  never used in a URL, request body or cache key. There is no cloud fallback.

Implementation: `semantic-tool.tsx` owns the two interfaces; `local-embeddings.ts`
loads/verifies/runs/cleans the worker; `embedding.worker.ts` performs inference;
`semantic-matching.ts` preserves source offsets and computes scores. The same
registry, static route generation, local file/session controls and offline
installation helpers are reused. No browser-only SDK executes during SSR.

## Evidence and open gates

`benchmarks/local-embeddings/` reproduces real browser inference with pinned
assets. All twelve retrieval queries rank the expected source first in both
Chromium and WebKit; the paraphrase score is 0.494384 and unrelated text scores
0.030975. Empty input is rejected, a warm worker runs offline, worker termination
drops unfinished output, and no external request/private marker or console
warning/error appears. The production tool has separate cold-offline/privacy
and cache-integrity checks in `e2e/ai-tools.spec.ts`.

The final combined local browser batch passes 34 tests with two existing Windows
WebKit offline skips (`.bench/local-ai-release-check`). It covers the two tools,
model opt-in/removal/reinstall, corrupted cache, PDF page citations, exact quotes,
UTF-8/empty/corrupt/encrypted/oversized intake, cancellation after inference has
started, retry, privacy traps, light/dark accessibility, mobile layout, sidebar
scroll tracking, workflow zoom/branching and preview fallback. The unit suite
passes 309 tests; lint, strict types, static build/export and registry checks pass.
A final PDF-search-specific privacy rerun also passes in both engines (two tests).
The static export contains 2,195 files / 96,481,779 bytes; the optional AI pack is
39,434,449 bytes, while the existing merge pack stays at 590,070 bytes.
The SDK benchmark is not a substitute for the production-tool checks.

Physical phones, real Safari, Firefox startup, full model peak-memory profiling
and the wider quality corpus remain open. Windows WebKit offline reload is not
certified. The earlier failing flan-t5-small generator stays rejected; these
semantic tools do not replace generative PDF summary/chat. A stronger grounded
model must pass its own quality, licensing, memory, cancellation and offline
checks before those routes become available. Screenshot Studio now has a separate implemented editor checkpoint in
SCREENSHOT_STUDIO.md, with its remaining scope recorded there.

## Categorization feasibility gate — 2026-11-05

A separate real-browser spike in `benchmarks/local-categorization/` rejects
MiniLM/cosine categorization (4/6 simple topic cases), and evaluates a pinned
DeBERTa NLI classifier instead. Exclusive category choice passes the same six
fixtures in Chromium and Windows WebKit, including warm offline inference and
termination after model load. This is not a published third AI tool: the 95.9 MB
model/tokenizer set needs a separate optional, integrity-checked chunked pack;
the 87.2 MB ONNX file exceeds the host per-file limit. Wider quality, cold offline,
peak-memory and device/UI gates remain open. Both failed approaches and observed
scores are retained. See the benchmark README and browser evidence for exact
limits; summary/chat remain separate unfinished work.
