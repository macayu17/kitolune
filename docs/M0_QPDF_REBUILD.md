# M0 qpdf source rebuild verification — 2026-11-02

## Milestone and changes

The source-rebuild blocker from the initial qpdf spike is resolved. Two fresh
source checkouts and separate Docker containers produced byte-identical WASM,
JavaScript glue and third-party notices, matching the pinned installed
`@mssio/qpdf-wasm@1.1.0` distribution. Encryption and other security tools remain
excluded from the product pending wider verification.

Evidence: `benchmarks/results/2026-11-02/qpdf-rebuild/`.

| Input | Verified identity |
| --- | --- |
| Release tag object | `f27b3f38dce148899e53efad03589060f8b15e1d` |
| Peeled source commit | `5c774fe36c5398e7472e63a6c7d3f965cd5d84a9` |
| qpdf submodule, v12.4.2 | `4eba95899886e851cc41d76886483b347612f2a8` |
| Emscripten version | `6.0.11` |
| Docker image digest | `sha256:cdefec943f04fd4b2b2fe23b0a1a346be9fc560ef5784a83faa27dd351381372` |

The earlier report called the annotated tag object a source commit. The fresh
report distinguishes the tag from its peeled commit. Both checkouts have clean
tracked source and submodule trees. Each began without a CMake output cache;
each container separately rebuilt its zlib/libjpeg ports. The upstream build
script ran unchanged, with two CPU cores and a 4 GiB container memory limit.
Docker data is on F:, with free space checked before downloading the 3.45 GB
toolchain image. No unrelated Docker data was deleted or pruned.

## Output verification

Both independent rebuilds and the installed distribution have:

| Output | Bytes | SHA-256 |
| --- | ---: | --- |
| `qpdf.wasm` | 2,226,004 | `b7530183edceab1471f3a36847f2b8a11736434d5ce4e107a93806f16f84b4ab` |
| `qpdf.mjs` | 62,155 | `28d5854f58b8830874756ed4fc5509c3eed24f6183725738aecdd55dd1704115` |

`THIRD_PARTY_NOTICES.md` also matches exactly. The proof collector verifies
source revisions, clean tracked trees, toolchain version/digest, successful
build-log markers and every output's size/hash against the installed package.
Build logs are retained verbatim and their hashes appear in `source-rebuild.json`.
`first-build.json` preserves the first measured comparison.

The runtime harness now accepts a fresh report directory and an optional rebuild
proof. It checks the referenced live rebuilt WASM files against the tested
distribution and binds the report to the proof file's hash. It no longer treats
Docker availability as proof of a rebuild or overwrites November 1 results by
default. Source-to-binary evidence and runtime behavior remain separate checks.

Fresh runtime verification passed online and offline:

- AES-256 encryption, correct-password opening and wrong-password rejection.
- Independent Poppler `pdfinfo`/`pdftotext` checks of encryption, page count,
  decrypted reopening and preservation of both synthetic page markers.
- Malformed input refusal, worker cancellation and a Node API version check.
- Only same-origin GET requests, without request bodies, in the browser harness.

The runtime report is `runtime/qpdf.json`. Cancellation was observed at progress
zero; this does not establish interruption during a deeply running native
operation. The corpus still consists of a synthetic two-page document, not a
complete security/fidelity or memory-exhaustion test suite. Timing from this run
is observational and is not a comparative performance claim.

## Reproduce

Use two fresh checkouts of the release commit, including its pinned submodule.
Do not reuse either checkout's `out/` tree. The audited upstream recipe is
`build/build.sh`; its image version/digest are in `build/emsdk-version` and
`build/emsdk-digest`. The recorded containers mounted each checkout at `/work`:

```powershell
docker run --rm --cpuset-cpus 0,1 --cpus 2 --memory 4g `
  --mount 'type=bind,source=F:/kitolune/.bench/qpdf-rebuild,target=/work' `
  emscripten/emsdk:6.0.11@sha256:cdefec943f04fd4b2b2fe23b0a1a346be9fc560ef5784a83faa27dd351381372 `
  bash /work/build/build.sh 2>&1 | Tee-Object .bench/qpdf-rebuild-1.log
```

Repeat with the independent `.bench/qpdf-rebuild-repeat` checkout and retain
`.bench/qpdf-rebuild-2.log`, then run from the repository root with Node 24:

```powershell
node scripts/check-qpdf-rebuild.mjs benchmarks/results/my-run/qpdf-rebuild
node scripts/qpdf-spike.mjs benchmarks/results/my-run/qpdf-runtime benchmarks/results/my-run/qpdf-rebuild/source-rebuild.json
```

Poppler and the Playwright Chromium installation must be available. The runtime
proof uses only controlled synthetic passwords and documents. No real private
input is sent to Docker, Node, the local server or an external service.

## Gate and registry result

G2's reproducible source-build feasibility evidence now passes for this exact
distribution. The broader production security gate remains blocked: large and
complex encrypted PDFs, malformed/hostile corpus, memory bounds, cancellation
during active native work, permission semantics and independent security review
are incomplete. Redaction remains unimplemented. No qpdf engine pack, encrypt or
unlock UI was added; registry statuses stay blocked. There is no application
bundle increase from these build-only tools, and no push/deployment occurred.

ADR 028 records this result. Continue the remaining M0 support, fidelity,
license and update/recovery gates in M0_COMPLETION_TRACKER.md.
