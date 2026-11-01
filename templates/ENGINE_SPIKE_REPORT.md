# Engine Spike Evidence Report — [Engine/Version]

## Context
Date, owner, branch/commit, browser/OS/hardware, exact pinned source version, license and why evaluated.

## Build evidence
Commands, reproducible binary artifacts, `sha256`, JS/WASM compressed/uncompressed bytes, sourcemaps/third-party notices, bundling method, any Emscripten flags and shared-memory COOP/COEP requirements.

## Fixtures and correctness
See benchmark fixture manifest; expected result, actual result, output independent validation, known gaps. Attach logs/screenshots using non-private fixtures.

## Performance
Cold init, warm init, first render/job time, median/p95 runs, peak memory where available, long tasks, app main-thread interaction, worker cancellation and cleanup. Explicitly distinguish unmeasured from zero.

## Security and privacy
Network interceptions, pack fetching, memory limits, malformed files, password handling if relevant, license review and CSP.

## Decision
Pass / Conditional / Fail; precise reason, mitigations, unresolved risks, recommended follow-up ADR, owner approval.
