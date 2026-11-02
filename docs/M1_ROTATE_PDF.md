# Rotate PDF — local M1 slice

`/pdf/rotate/` accepts one PDF. The user turns every page, or a comma-separated
selection such as `1-3, 5`, by 90, 180, or 270 degrees clockwise. A page that is
already rotated moves by that amount again. Unselected pages stay as they are.
The result is one PDF. Nothing downloads until the user chooses Download rotated
PDF. The original file is not overwritten.

The operation uses the existing private page worker and `merge-pdf` offline pack.
pdf-lib sets the page rotation entry. It does not redraw the page, so the text
layer remains. Encrypted PDFs are refused. The page is noindex.

## Checks run on 2026-11-02

- `pnpm test`: 15 files, 111 tests passed. New cases cover range planning,
  selected-page rotation, additive rotation, crop-box retention, encrypted and
  corrupt input, an unsupported angle, cancellation, and the runner message.
- `pnpm typecheck` passed.
- `pnpm build` prerendered `/pdf/rotate`. Shared page worker: 449,756 bytes
  (was 447,867 before this slice). Studio worker and `pdfium.wasm` were unchanged.
  Offline shell `16ffc4bcade7a353`: 75 assets, 2,983,866 bytes.
- `pnpm check:export`: 82 files, 8,495,063 bytes. Largest file remains
  `pdfium.wasm` at 4,646,932 bytes.
- Chromium Playwright, 19 passed: five rotate tests plus route and workspace
  checks. The selected-page test confirmed pdf-lib angles `[0, 90, 0]`,
  `pdfinfo` page 2 rotation 90, and Poppler text for all three pages. The same
  run saw only same-origin GETs and no filename or page text in requests.
  A 180-degree turn of a page already at 90 degrees landed at 270. Invalid
  ranges, an encrypted file, and a corrupt file produced no download. Offline
  reload after shell install still opened the page and turned one page to 270.
  Cancelling discarded the delayed result, and the next rotation still offered
  a download. Axe found no violations on the rotate route.

## Still open

Firefox, WebKit, native Chrome/Edge, and physical Safari or mobile were not
re-run for this slice. Routing and license scans were not re-run. Six notices
and six review flags remain. qpdf encryption stays blocked. Rotation is not a
visual rewrite, a crop, or a secure sanitization. Document-level bookmarks,
attachments, form behavior, and signature validity are not rebuilt.

Next tool: Extract PDF pages.
