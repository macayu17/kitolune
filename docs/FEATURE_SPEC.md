# Feature Specifications and Acceptance Criteria

## Catalog system
The CSV in `data/tool_catalog.csv` is a *requested capability backlog* derived from product requirements and competitor observed pages; it does not assert competitor code quality or tool availability. P0 launch; P1 strong follow-up; P2 expansion; P3 advanced/experimental. Each tool must become a single registry entry with stable ID, category, slug, route, primary engine, constraints, capability tests, documented fidelity and support metadata. Tools can share one engine and internal operation, but each public page must add genuinely useful unique UX and content. Duplicates are aliases to canonicals rather than doorway pages.

## Shared tool shell
Top bar with tool title/description, privacy indicator, help and pack/offline availability; drop zone with file signature/type confirmation; file list with page counts/dimensions when relevant; options panel with validated fields; progress/errors/cancel; preview; explicit download; related tools links. Retain user inputs only while active; warning before clearing unsaved outputs; mobile responsive.

## P0 PDF functional definitions
| ID | Input | Action | Output and success criteria |
|---|---|---|---|
| merge-pdf | 2+ PDFs | user orders files/pages then merges | correct total page count, file order and content; no re-rasterization |
| split-pdf | 1 PDF | pages/ranges/every-N | independently valid outputs, unambiguous range syntax and ZIP for multiple results |
| rotate-pdf | 1 PDF | selected pages 90/180/270 | orientation correct, text selectable and page content preserved |
| reorder-pdf | 1 PDF | drag/keyboard ordered page thumbnails | all chosen pages in correct order, no page lost |
| extract-pdf-pages | 1 PDF | choose list/ranges | precise chosen pages and content preserved |
| delete-pdf-pages | 1 PDF | remove chosen pages | explicit preview, at least one page remains or clear error |
| pdf-to-images | PDF | select pages, DPI and PNG/JPEG | correct pixel dimensions, transparent/white backgrounds as documented |
| images-to-pdf | images | resize, reorder, margins, orientation | image aspect retained, proper PDF and filenames |
| watermark-pdf | PDF + text/image | apply to selected pages | positioning, rotation and alpha fidelity tests |
| page-numbers-pdf | PDF | position, format, start index | predictable numbering and readable placement |
| extract-pdf-text | PDF | extract text layer | preserves reading order where possible; explicit notice for scanned-only PDFs |
| pdf-viewer | PDF | render + search/text selection/navigation | measured render/scroll performance, keyboard navigation and no network content calls |

## P1 sensitive and professional definitions
- **Annotate PDF:** create/select/update/delete highlight, underline, ink, shapes, comments; export/save/reopen preserves appearance and text; history verified.
- **Sign PDF:** draw/type/upload visual signature with explicit notice this is an electronic appearance mark, not automatically a cryptographic digital signature. Do not claim PKI or legal certification.
- **Fill PDF Form:** detect and edit supported AcroForm fields, save and reopen; acknowledge unsupported XFA or dynamic forms where appropriate.
- **Redact PDF:** mark, apply, export; verify no hidden text/image/metadata/previous revisions leaking. High-risk gated.
- **Encrypt/Unlock PDF:** require appropriate credentials/authorization, AES behavior independently verified. High-risk gated.
- **Compress PDF:** offer lossless first; lossy image-aware only after quality tests; report actual bytes; never guarantee target reduction.
- **OCR:** selectable languages, image preprocessing, searchable result validated on sample scanned corpus and correct layer alignment; pack installed locally.
- **Remove Metadata:** remove selected standard/XMP fields/attachments where supported; independent check; don't promise elimination of document fingerprints.
- **Compare PDF:** visual diff plus optional text diff; handle misaligned pages, state limitations.
- **Crop/resize:** never crop out content without confirmation, page box vs raster trim semantics documented.

## P2/P3 broad utility families
- Images: resize, crop, rotate, optimize, convert, inspect/remove EXIF, batch, annotate, watermark, social sizing, color and SVG (sanitized).
- Data: CSV/JSON cleaning, formatting, validation, schema, diff, charts, table conversion. Check spreadsheet CSV formula injection on export.
- Developer: base64, URL encode/decode, regex sandbox with limits, UUID, hashes/HMAC, JWT inspect (explicit signature verification distinction), JSON/YAML/XML and SQL tools, code-to-image.
- Text: Markdown sanitized editor, word/character counts, case, extract, dedupe, sort, diff, text cleanup.
- Files: ZIP create/extract, hashing, hex view, metadata, duplicate finder and file-size analysis; archive resource limits.
- Design: palettes, contrast, SVG inspection, typography, gradients, CSS generators.
- Media: audio inspect/trimming, image-to-GIF, video frame extract; codec support varies, large engines optional.
- Business: invoices and local tax calculations with appropriate disclaimers; avoid making regulatory compliance claims without jurisdiction-specific validation.
- Workflows: versioned local graph and reusable operation runners. `docs/WORKFLOW_ENGINE.md`.
- Local AI: user-downloaded model; explicit quality/memory limits; no cloud fallback and citations to source document pages where possible.
- P2P: online-only separate service requiring consent and specific security review.

## File format caveats
Encrypted PDFs can't be passed to `pdf-lib` as if decoded. For new pages generated from SVG/HTML, sanitize and disable remote resources. Don't silently convert vector PDFs into full-page images during standard page operations. If Office layout conversion is approximate, mark output `best-effort` rather than `lossless`. `docs/CONVERSION_FIDELITY.md`.

## Tool template content contract
Each public released tool must include: unique H1 and concise value proposition, working tool, supported input/output formats, offline and privacy description, steps, limits/known issues, human-edited FAQ if useful, internal related-tool links, unique metadata/canonical, real schema markup only where appropriate. No placeholder pages or unverified % claims.

## Acceptance levels
`spike`: may be developer-only / noindex; `implemented`: functionality exists but not verified; `verified`: test matrix passes; `released`: published indexed with accurate content and monitoring. Changes in engine versions reset impacted `verified` state until regression tests rerun.
