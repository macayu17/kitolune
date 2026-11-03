# PDF to images and text extraction

Both tools use the existing PDFium worker. The PDF stays in the browser. Nothing
downloads until the user chooses the link. Encrypted PDFs are refused. Pages
stay noindex. pdf.js is not part of the web bundle.

| Tool | Route | What it does |
|---|---|---|
| PDF to images | `/pdf/pdf-to-images/` | PNG or JPEG at 72, 150, or 300 DPI. One image downloads directly. Several become a ZIP. |
| Extract text | `/pdf/extract-text/` | Reads the text layer. A page with no text is labeled as a possible scan. |

A page edge cannot exceed 4096 pixels, and one image export stays under 12
million pixels. Text extraction is not OCR. Reading order follows the PDF text
layer.

## Checks on 2026-11-02

- `pnpm --filter @kitolune/web typecheck` passed. Next.js also typechecked during the build.
- `pnpm exec vitest run packages/tool-registry/src/registry.test.ts`: 2 tests passed.
- `pnpm build` prerendered both routes. Offline shell `00cfa2667e6a7153`: 134 assets, 4,051,708 bytes. Merge pack `12dc50c816afa0f4`: 458,649 bytes. PDF Studio pack `2736c63d13d8bc83`: 5,026,988 bytes. `pdfium.wasm` is unchanged: 4,646,932 bytes, sha256 `5e4cd023c3dad4a895b3571ca573d3fc51bac6de48360d95283134385b954eaa`.
- `pnpm check:export`: 141 files, 9,593,830 bytes, 18 unique titles. No `pdfjs` string in the shipped HTML, CSS, or JavaScript.
- `pnpm check:routing` passed, including `/pdf/pdf-to-images/` and `/pdf/extract-text/`. Encrypt stays 404.
- Chromium Playwright: `e2e/export-tools.spec.ts` 2 passed. A letter page at 72 DPI downloaded as `page-001.png` at 612 by 792 pixels, and nothing downloaded until the link was chosen. A two-page file kept `PRIVATE_TEXT_MARK` under `Page 1` and labeled the empty page as a possible scan. `e2e/routes.spec.ts` 20 passed, including Axe, noindex, and no external requests on both new pages.

Firefox, WebKit, native Chrome and Edge, physical phones, the full unit suite, and the license scan were not re-run. JPEG, transparent PNG, selected pages, and a multi-image ZIP were not exercised in the browser this pass. Six notices and six review flags remain. qpdf encryption stays blocked.

## Still unpublished

Crop, resize, OCR, encryption, unlock, and redaction are not part of this slice.
M0 release gates remain open.
