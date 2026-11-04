# Browser AI feasibility — 2026-11-04

This is a synthetic-data spike, not a shipped AI tool. It does not change the
application dependency graph, offline packs or production routes.

Run from the repository root after the normal frozen pnpm install:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='F:\kitolune-m0\.bench\browsers' # existing local test cache; adjust on another machine
node benchmarks/local-ai/prepare.mjs
node benchmarks/local-ai/run.mjs
```

Node 24, the repository's esbuild/Playwright, a Chromium installation and `tar`
are required. Preparation downloads pinned public artifacts to the ignored
`.bench/ai-feasibility` directory. It verifies npm SHA-512 archive integrity and
all six model-file SHA-256 values before bundling the browser-only runtime.
The source ONNX weights also match their upstream LFS hashes. The manifest's
small-file hashes were measured from the pinned model revision; no upstream
signature verification is claimed. No private documents are used.

The isolated HTTP server listens only on 127.0.0.1:4188 for the test, then closes.
The browser uses a real module worker, WASM/q8, one thread and disabled remote
models. Worker fetch and SDK env.fetch allow only same-origin static model and
runtime GETs; browser interception rejects other origins, methods and query
strings. It terminates the worker after the run. This is a source/network
observation, not a full production pack integrity or offline certification.

The runner deliberately exits **1** when an exact expected Q&A answer fails;
results remain in `.bench/ai-feasibility/browser-evidence.json`. Two summaries
need human review. Committed `browser-evidence.json` retains the observed result,
including the failed quality checks, rather than substituting fixture answers.

## Candidate and result

- Transformers.js 4.3.2, Apache-2.0; ONNX Runtime Web
  1.31.0-dev.20260914-8d85527a0 and Common
  1.31.0-dev.20260911-2a43ec07e, MIT. These prerelease runtime dependencies and
  transitive notices still need review before application adoption.
- `Xenova/flan-t5-small`, revision
  `311454e83bc784267fd7eef5940ee854144abbec`, upstream model card Apache-2.0.
  Six model assets total 97,524,650 bytes; runtime WASM is 14,264,838 bytes.
  Localhost timings exclude internet download and are not mobile performance.
- Real browser generation succeeds. The observed 11 short Q&A cases yield
  **7 correct and 4 incorrect** answers. The second summary invents a fax machine
  and bank despite neither appearing in its source. The candidate fails the
  document-correctness gate and is **not selected** for production.
- No external request, private-marker URL, POST or browser console warning/error
  was observed in this bounded run. Offline reuse, cancellation during inference,
  peak memory, long PDFs, source-page grounding and the full browser/device
  matrix remain unverified.

An initial ordinary SDK install timed out downloading the unused Node runtime.
The reproducer avoids that dependency by verifying and extracting only official
browser package artifacts. Explicit tokenizer/model construction and a relative
`/models/` path avoid SDK metadata discovery treating a local HTTP path as remote.
No patched library code or fabricated model output is used.

Next gate: evaluate a stronger maintained local model against these same failures,
then design explicit install/delete controls, chunked static assets below the
host's 25 MiB file limit, integrity-checked worker loading, page-grounded answers,
memory limits, cancellation and offline tests. Do not replace this with cloud AI.

Primary sources: [Transformers.js](https://github.com/huggingface/transformers.js),
[model revision](https://huggingface.co/Xenova/flan-t5-small/tree/311454e83bc784267fd7eef5940ee854144abbec),
[ONNX Runtime](https://github.com/microsoft/onnxruntime).
