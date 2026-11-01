# PDF Engines, Dark Mode, and Licensing — Evaluation Record

## Decision E1: EmbedPDF stable v2 / PDFium as **lead candidate**, not benchmarked winner
Why: mature PDFium rendering core, React headless UI, annotation and redaction APIs, virtualized reading, Apache-2.0 SDK packages. Repository's `main` notes v3 under active development and v2 is current stable. Pin tested production package versions/branch; do not guess API signatures based on v3 docs. CloudPDF server is a separate **not selected** differently licensed product.

## Alternatives
| Engine | Role | Benefits | Risks / decision |
|---|---|---|---|
| EmbedPDF v2 / PDFium WASM | primary Studio and rendering | integrated editor/plugin approach, PDF rendering | adapter stability, size, memory, feature fidelity; **G1 mandatory** |
| Mozilla PDF.js | reference/fallback candidate | proven browser viewer, mature text layer, Apache-2.0 | advanced mutation not primary strength; hold as benchmark, not ship both by default |
| pdf-lib | page transformations and stamps | easy browser page assembly, MIT | **does not decrypt or support encrypted PDFs**; never `ignoreEncryption` as a workaround |
| qpdf | structure, encryption, repair, lossless optimization | Apache-2.0 native project | browser WASM target not assumed maintained; **G2 proof required** |
| MuPDF.js | powerful alternate | strong WASM document API | AGPL-3.0 or commercial licensing; approval required |
| Ghostscript WASM | compressor/rewriter option | strong re-encoding | AGPL or commercial; high implementation/license risk, exclude for MVP |
| Tesseract.js | OCR | on-device OCR with language packs | memory/time/accuracy, searchable PDF integration needs validation |
| Browser Image APIs | raster operations | lightweight and fast | encoding/browser support varies, color/EXIF behavior needs tests |

## G1 rendering comparative benchmark
Use representative synthetic corpus: 1 page vector, 20-page text, 250-page mixed, 100-page scans, encrypted/rotated/embedded font/annotation/form, broken file; see `benchmarks/BENCHMARK_PROTOCOL.md`. Compare actual pinned PDFium and PDF.js implementations: load, first-page render, zoom, thumbnail scroll, extraction, CPU, memory (where instrumentable), build size, keyboard/text-selection behavior. Repeat warm/cold runs, report median and p95, document hardware/browser and errors. Decision: retain PDFium when feature coverage and responsiveness meet P0 acceptance; consider PDF.js fallback only for demonstrated blocker, plus license and bundle implications.

## G2 qpdf WASM proof
Native qpdf licensing is known; a specific **browser-compatible, audited, reproducible** qpdf WASM binary is **not yet selected**. Test compile from pinned qpdf source to Emscripten or audited upstream distribution. Require: encrypted document can open with correct password and fails with wrong password; AES-256 as expected; password removal with authority; PDF structure validation; malformed files; worker cancellation/time/memory; fresh offline reload; independent verification via native qpdf or another reader. Do not advertise protection/change password until success. Do not use `pdf-lib ignoreEncryption`.

## Dark mode: three separate features
1. UI dark/light/system: app theme only; guaranteed from start.
2. PDF display modes: original preview; optional **display-only** invert/filter prototype, with warning that photos and scanned pages may look wrong; test PDFium color-scheme APIs if exposed in pinned integration; they should not be equated with perfect semantic recoloring.
3. Permanent recolored exported PDF: separate high-risk operation and fidelity tests; deferred. **Never mutate source when user toggles viewing theme.**

## Text editing and redaction
Existing text editing in arbitrary PDFs is difficult due to glyph positioning, custom fonts, streams, ligatures and overlap. Ship overlay text / annotation tools first; label actual in-place text editing experimental until validated on representative files. Redaction must remove content, not just draw opaque rectangles. Verify text extraction, copy-paste, alt text/images, search, metadata, hidden layers and incremental PDF revisions after export with independent tools.

## Compression
Stage A: qpdf stream/structural lossless optimization, honest limited gains; avoid promising 70% shrink on precompressed sources. Stage B: image-aware downsampling/re-encoding with image-object rewriting, preserving text/vector content wherever practical; measure output size, readability, font fidelity, transparency and color accuracy. Never call a total-page rasterization 'lossless' and never silently remove searchable text.

## License protocol
Pin package and transitive versions; retain LICENSE/NOTICE, SPDX and SBOM; verify commercial/public deployment terms of SDK, fonts and embedded WASM. Open-source PDFium fork may include third-party notices. Obtain legal review if selecting AGPL/GPL/commercial SDK; do not assume the site being public equals license compliance. Record approvals in ADR.

## Evidence vs assumptions
Official docs establish advertised API and licensing, not empirical rendering speed, security guarantees or exact compatibility. The ihatepdf technical blog describes a PDF.js/pdf-lib implementation and an earlier Ghostscript WASM compression approach; these are competitor statements, not audited source code. The exact X post about PDFium/dark mode was not independently verified. See `RESEARCH_SOURCES.md`.
