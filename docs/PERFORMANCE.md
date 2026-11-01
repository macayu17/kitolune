# Performance and Resource Budgets

## Principles
The frontend framework rarely determines total PDF throughput. File rendering, canvas count, wasm init, decoded raster memory, and copies dominate. Use native/worker processing and track measured regression baselines.

## Provisional performance budgets (hypotheses, not benchmarks)
- Public landing/tool page: target good CWV at 75th percentile (LCP <=2.5s; INP <=200ms; CLS <=0.1); lab target initial app JS ~150–200KB gzip for simple public routes excluding lazy engines; adjust after bundle analysis.
- 0 heavy PDF/OCR/media engines in initial homepage bundle. Render tool metadata, icon and instructions statically without waiting on WASM.
- Warm revisit: tool shell interactive quickly; fixed delays and full-page animations prohibited.
- Editor: virtualize pages and thumbnails; retain only visible pages plus small configurable buffer, recycle canvas bitmaps. Avoid unbounded DOM or RGBA pixel buffers.
- Heavy jobs: worker-based with progress, cancellation, timeout and recovery; no long main-thread tasks. Mobile concurrency <=1 heavy job by default, tune using benchmarks.
- Resource size: baseline compressed JS bundle, total initial network bytes, installed offline pack size, memory peaks and import graph per tool.

## Measurement protocol
Measure fresh browser profile cold cache vs warmed cache and installed offline, desktop midrange CPU and 4GB low-memory target Android where available. Benchmark on repeated corpus, 5 runs after warmup (or record cold separately), median/p95, hardware/OS/browser/commit SHA, engine versions. Include PDFium vs PDF.js in G1. Never report estimated numbers as benchmark results.

## Instrumentation
`performance.mark/measure`, Long Tasks / Event Timing API where available, Playwright trace, DevTools memory snapshots, bundle analyzer. Per job: input bytes, page count, first-page latency, total runtime, peak heap / JS heap where supported, worker time, output bytes, success/error; log locally, do not send raw file metadata off-device. Store sanitized non-sensitive test metrics in repository.

## Adaptation
Adaptive render DPI based on zoom/canvas area and DPR, max canvas pixels, pause background thumbnails, cancel stale pages and Jobs. Use transferable buffers; OPFS for file intermediate if useful and supported. Avoid CDN runtime imports; package public assets separately by tool pack.

## Performance gate examples
If first-render is materially slower than PDF.js on most fixture classes or UI drops frames under common scroll, investigate integration before locking PDFium. If mobile browser crashes with representative 50MB scanned documents, introduce tested input/resource limits, warnings, optional file-splitting, not arbitrary blanket unlimited file size.
