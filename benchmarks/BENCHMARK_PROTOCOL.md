# Reproducible PDF Engine Benchmark Protocol — Gate G1

## Objective
Make a measured, falsifiable decision between EmbedPDF stable v2/PDFium and Mozilla PDF.js for core viewer tasks. Do not choose a winner based on reputation or simplistic synthetic render numbers alone.

## Fixtures
Use `fixtures_manifest.csv` to generate synthetic fixtures with visible page number/test sentences, embedded fonts, vectors, scans and forms. Never use private user documents. Fixtures must include source license/provenance and SHA-256 generated at execution. Do not embed real credentials.

## Environments
- Desktop midrange Windows Chrome/Edge and Firefox; macOS Safari where available.
- Representative low-memory Android Chrome and iOS Safari devices/emulation, clearly distinguish real hardware from emulation.
- Record CPU, memory, browser, OS, resolution/DPR, power settings, engine versions, build SHA, CDN/cold/warm status.

## Tasks and metrics
1. Cold download/build file sizes and WASM initialization.
2. First page render at 100% zoom (TTFP), then search and text selection correctness.
3. 20-page keyboard scroll and 250-page rapid scroll (frame timing, long tasks, canvas count).
4. Zoom 100→200→100%, rotations, thumbnails, page navigation; draw/move annotation if engine supports.
5. Open/close 10 documents sequentially and measure memory retention, cleanup.
6. SVG/vector, mixed fonts, scanned image and transparency visual output compared with independent reference renders.
7. Corrupt/encrypted case semantics, crash recovery and worker cancellation.

## Statistical reporting
At least 5 measured warm runs and 3 cold starts per representative fixture; report median, p95 when sample permits, raw run values, fail rate, build size, memory snapshots. For small N label p95 an estimate. Save benchmark report in `benchmarks/results/YYYY-MM-DD/`. Never fill with fabricated results.

## Decision rule
PDFium stays primary if it passes all required fidelity/security tests and presents acceptable responsiveness/memory on target browsers. If it fails, document exact failure and compare PDF.js fallback, package overhead and limitations. Keep one renderer unless a proven reason supports two.

## Additional G2 test
qpdf WASM: build reproducible locked version; confirm AES password/protection behavior with native qpdf, file integrity after load-save; wrong passwords, malformed/oversized PDFs, worker interruption and offline tests. Redaction must be independently verified after export.
