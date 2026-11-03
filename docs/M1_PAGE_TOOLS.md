# Local page tools

These tools share the private page worker and the `merge-pdf` offline pack.
Nothing downloads until the user chooses the download link. Encrypted PDFs are
refused. Pages stay noindex.

| Tool | Route | What it does |
|---|---|---|
| Extract pages | `/pdf/extract/` | Copies named pages into one PDF, in the order typed |
| Delete pages | `/pdf/delete-pages/` | Drops named pages and refuses to leave an empty file |
| Reorder pages | `/pdf/reorder/` | Drag or keyboard order; every page stays exactly once |
| Reverse pages | `/pdf/reverse-pdf-pages/` | Last page becomes first |
| Duplicate pages | `/pdf/duplicate-pdf-pages/` | Repeats selected pages 1 to 9 extra times |
| Images to PDF | `/pdf/images-to-pdf/` | One PNG or JPEG per page, aspect kept |
| Watermark PDF | `/pdf/watermark/` | One line of text, chosen pages, strength and angle |
| Page numbers | `/pdf/page-numbers/` | `1`, `1 / N`, or `Page N`, with a starting number |

Copy-based tools do not rasterize pages, so text stays selectable. They do not
rebuild bookmarks, attachments, form behavior, or signature validity, and they
are not secure deletion. The watermark is text only. Images do not accept HEIC,
WebP, or SVG. A long image edge is at most 11 inches; a smaller image stays
smaller.

## Checks on 2026-11-02

- `pnpm test`: 16 files, 117 tests passed.
- `pnpm typecheck` passed.
- `pnpm build` prerendered all eight routes. Shared page worker: 456,474 bytes.
  Studio worker and `pdfium.wasm` were unchanged. Offline shell
  `96032de75a98cf8c`: 121 assets, 3,708,801 bytes.
- `pnpm check:export`: 128 files, 9,243,782 bytes. Largest file remains
  `pdfium.wasm` at 4,646,932 bytes. 16 unique titles.
- Chromium Playwright, 22 passed: extract order and privacy, delete with an
  all-pages refusal, reorder, reverse, duplicate, watermark text, page numbers,
  two PNG pages, and Axe on every new route plus the home page.

Firefox, WebKit, native Chrome/Edge, physical phones, the routing scan, and the
license scan were not re-run. Six notices and six review flags remain. qpdf
encryption stays blocked.

PDF to images and text extraction are recorded in [M1_EXPORT.md](M1_EXPORT.md).
