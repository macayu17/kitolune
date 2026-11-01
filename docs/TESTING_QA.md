# Quality Assurance and Test Plan

## Layers
1. Unit: registry schema, page ranges, option validation, file signatures, resource estimates, job protocol, error mapping, URL/canonical helpers.
2. Integration: worker-to-engine round-trip, core transforms, file cleanup and import/export. Check output using **independent parser** rather than only same library.
3. Browser E2E: Chromium, Firefox, WebKit (Playwright), plus manual/real Android Chrome and iOS Safari. Tool route navigation, actual files, offline and focus behavior.
4. Security: PDF fuzz corpus, malformed objects, zip bombs, XSS input, unauthorized network calls, CSP enforcement, malicious URL links, encryption/redaction assertions.
5. Visual: document rendering golden images by engine/browser/scale; tolerance for antialiasing, compare expected text and semantic structure separately.
6. SEO: direct static HTML crawl/no-JS check, metadata/structured data/schema, sitemap, robots, 404 codes, duplicate canonical detection.
7. Performance: median/p95, worker time, memory and browser long tasks; specific environment and commit evidence.
8. Accessibility: Axe + manual keyboard and SR checks; reduced motion, zoom, high contrast and touch.

## Test fixtures
Create **only synthetic** files: blank/one-page, multipage with numbered visible text, rotated/cropped A4/Letter, multi-font embedding, multilingual/RTL, vector drawings, image-heavy scans, forms/annotations, known password encrypted, hidden layers, redact sentinel text/image, malformed PDFs, unusually high page count, huge image and CSV payload, ambiguous filenames and nested ZIP. See `benchmarks/fixtures_manifest.csv`.

## PDF output validation
- `merge`: source pages retain count/selected visible content/order and searchable text.
- `split`/`extract`: ranges 1-based documented; no off-by-one, duplicates handling explicit.
- `rotate`: orientation preserved after reopen and print.
- `redact`: unique test sentinel **not** extractable by text/index or present in PDF streams/embedded files/metadata after export; verify visual output and independent parser. No redaction ready until G2 passes.
- `encrypt`: correct password unlocks, wrong password fails, encryption algorithm/permissions checked with native qpdf.
- `remove metadata`: XMP/doc info/attachments checked independently; disclaim incomplete forensic sanitization if unsupported.
- `compress`: document opens, text/vector searchable if promised, image quality measured, output size reported truthfully even if larger.
- `OCR`: benchmark character/word accuracy, positions and searchable text layer on test scans.

## Offline test sequence
Start fresh browser profile online; install shell/P0 pack; ensure service worker control; offline network via browser context and network proxy; reload `/pdf/merge/` deep-link; merge; download; close/reopen; repeat on mobile where supported. Deliberately clear Cache Storage, IndexedDB, OPFS independently to test graceful recovery. Verify 404 while online doesn't return 200 for missing paths.

## Privacy tests
Sendinelized fixture contents and filenames, intercept all network; assert only allowed static asset URLs and no uploaded file bytes/plaintext/surrogates. Test fetch/XHR, Beacon, WebSocket, forms, service worker + worker initiated requests, browser resource loads and URL query leak. Document instrumentation blind spots; manual DevTools check for every release.

## Acceptance gates
| Gate | Blocking evidence |
|---|---|
| G0 | Static export + core architecture, license review, threat model, tool registry design |
| G1 | PDFium/PDF.js comparative benchmark, PDF Studio minimum viewer correctness, worker and mobile behavior |
| G2 | qpdf WASM reproducible encryption tests + redaction independently verified, or blocked feature clearly excluded |
| G3 | Offline PWA install/reload + deep links + pack integrity + storage pressure response |
| G4 | SEO generated HTML, unique page content, metadata, canonical/sitemap/404 validated |
| G5 | Core E2E, accessibility, privacy, performance and security regression pass |
| G6 | Cloudflare staging deployed, routing/caching/headers/CORS/rollback verified, production owner approval |

## Required CI commands
`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`, `pnpm audit --prod` or alternative dependency scan. Include actual tool names where scripts differ; never mark tests passed without execution. Include Playwright headless and visual fixtures in pipeline.
