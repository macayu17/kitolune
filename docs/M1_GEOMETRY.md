# Crop and resize

Both tools use the private pdf-lib worker. The original file stays on the
device. Nothing downloads until the user chooses the link. Encrypted PDFs are
refused. Pages stay noindex.

| Tool | Route | What it does |
|---|---|---|
| Crop PDF | `/pdf/crop-pdf/` | Trims a quarter inch, half inch, or one inch from every edge of the chosen pages. |
| Resize PDF | `/pdf/resize-pdf/` | Scales chosen pages to 50, 75, 125, or 150 percent, or fits them on Letter or A4. |

Crop changes the visible crop box. The media box and the page content remain,
including anything outside the new edge. It does not redact or delete hidden
content. Resize keeps text selectable. Letter and A4 keep the page's shape,
center the content, and turn a wider page sideways. A resized edge stays
between 72 and 14,400 points.

## Checks on 2026-11-03

- `pnpm --filter @kitolune/web typecheck`, `@kitolune/pdf-engine`, and `@kitolune/processing-core` passed.
- `packages/pdf-engine/src/page-ops.test.ts` passed, including an even crop that leaves the media box at 612 by 792, a rotated page, a too-small page refusal, a 50 percent resize of one page, and an A4 fit.
- `packages/tool-registry/src/registry.test.ts`: 2 tests passed.
- `pnpm build` prerendered both routes. Offline shell `906a02633267540e`: 146 assets, 4,284,768 bytes. Merge pack `ad2ba055fe49f16f`: 460,336 bytes. PDF Studio pack `2736c63d13d8bc83`: 5,026,988 bytes. `pdfium.wasm` is unchanged.
- `pnpm check:export`: 153 files, 9,832,959 bytes, 20 unique titles.
- `pnpm check:routing` passed, including `/pdf/crop-pdf/` and `/pdf/resize-pdf/`. Encrypt stays 404.
- Chromium Playwright: `e2e/geometry-tools.spec.ts` 2 passed. A half-inch crop downloaded as `kitolune-cropped.pdf` with crop box 540 by 720 and the original media box intact. A 50 percent resize downloaded as `kitolune-resized.pdf` at 306 by 396. Nothing downloaded before the link, and the private markers were not requested. `e2e/routes.spec.ts` 22 passed, including Axe and noindex on both new pages.

Firefox, WebKit, native Chrome and Edge, physical phones, the full unit suite, and the license scan were not re-run. Selected-page crop and resize, A4, and the other scale steps were covered by the unit tests and not by the browser pass. Six notices and six review flags remain. qpdf encryption stays blocked.

## Still unpublished

OCR, encryption, unlock, and redaction are not part of this slice. M0 release
gates remain open.
