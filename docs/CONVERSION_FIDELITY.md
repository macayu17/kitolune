# Conversion and Fidelity Policy

## Vocabulary
- `structure-preserving`: valid PDF pages/content manipulated without page-wide rasterization, subject to supported PDF objects.
- `visually faithful`: images may be used, text selection/editability may be lost; disclose.
- `best-effort`: content preserved but complex layout/fonts/tables can differ.
- `experimental`: quality not validated sufficiently; no indexed public promise.
- `unsupported`: do not show as working.

## Tool policy
| Input -> output | Candidate implementation | Fidelity | Shipping rule |
|---|---|---|---|
| Images -> PDF | pdf-lib + image codecs | layout specified by user | P0 |
| PDF -> images | PDFium renderer | raster by design | P0 |
| Plain text -> PDF | embedded fonts + layout | accurate in declared limits | P1 |
| Markdown -> PDF | sanitized renderer/print pipeline | visually faithful | P1 |
| HTML -> PDF | sanitized local HTML renderer | best-effort; CSS/fonts differ | P1/P2 |
| CSV -> PDF | controlled table layout | accurate structured output | P1/P2 |
| DOCX -> PDF | evaluate browser-only parser/layout engine | best-effort | P2 gated |
| XLSX -> PDF | evaluate spreadsheet renderer/pagination | best-effort | P2 gated |
| PPTX -> PDF | evaluate explicit slide rendering engine | experimental | P3 |
| PDF -> DOCX | reconstruct paragraphs/positioning | best-effort/experimental | P3 |
| PDF -> XLSX | table detection/OCR | best-effort/experimental | P3 |
| PDF -> PPTX | reconstruct objects/slides | experimental | P3 |
| EPUB -> PDF | constrained offline EPUB renderer | best-effort | P2 |

## Constraints
- Missing fonts, complex column layouts, charts, RTL scripts, tracked changes, embedded objects, XFA forms and transparency can compromise fidelity.
- Never claim Microsoft Office-level pixel perfect fidelity based on HTML conversion alone. If adopting a commercial client-side engine, licensing, bundle and offline keying must pass due diligence and approved ADR.
- Need explicit tests: expected text, page count, visual diffs at fixed DPI, fonts, images, table values, formulas, links, accessibility and searchability. Compare with trusted reference output where legally permissible.
- Prevent spreadsheet injection when exporting CSV; sanitize scripts/URLs in HTML/SVG/Markdown; reject remote resources by default.
- Allow fallback to downloadable original and honest error; **never upload file to fix a conversion problem**.

## Office engine decision
There is no selected free, verified, exact-fidelity browser-only Office conversion engine. A commercial SDK (e.g., Nutrient Web SDK) is an option for a business evaluation, not part of default stack. Until proven otherwise, high-fidelity Office conversion remains deliberately gated.
