# Local sentence-embedding feasibility

Synthetic browser inference for the semantic-search/similarity candidate.
Run from the repository root after frozen pnpm install:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='F:\kitolune-m0\.bench\browsers' # adjust for your browser cache
node benchmarks/local-embeddings/prepare.mjs
node benchmarks/local-embeddings/run.mjs
```

Preparation downloads pinned public npm/model artifacts and verifies integrity.
Node 24, tar, esbuild and the repository Playwright browsers are required. The
local HTTP fixture server binds to 127.0.0.1:4188 and closes after the run.
No private documents are used. The model and browser runtime live in ignored
`.bench/` folders; committed evidence contains synthetic questions and metrics,
not vectors or owner documents.

The committed evidence records Transformers.js 4.3.2 and stable ONNX Runtime
1.31.1, with model revision 751bff37182d3f1213fa05d7196b954e230abad9.
Twelve out of twelve semantic retrieval cases pass in Chromium and WebKit.
The actual long encoded sequence is capped at 256 tokens. A paraphrase scores
0.494384 versus unrelated text at 0.030975. Empty-input rejection, warm in-memory
offline inference and termination are checked. These are bounded tests, not a
claim of general answer accuracy, physical-device support or peak-memory proof.
The runner exits nonzero for any failed quality/privacy check.

Production integration is documented in docs/LOCAL_AI_TOOLS.md. Its worker has
all network APIs frozen and receives verified model bytes in memory; the spike
server's allowlisted local GETs are not the production networking policy.
Production cold-offline, file handling, cancellation, cache repair and privacy
checks run in e2e/ai-tools.spec.ts.
