# Tool audit findings

2026-11-05 resolution: the Windows WebKit preview failure was traced to missing
OffscreenCanvas. The shared hook now distinguishes loading, unavailable and
ready, hides an old frame when the source changes, and releases its old URL/file
reference. Unsupported preview/sheet UI gives useful feedback instead of an
endless preparation message. This fixes the UX failure, not missing rendering
support. The capability-aware browser regression still requires real images and
geometry in Chromium; it requires honest fallback in unsupported WebKit. No
second PDF renderer or page-thread rendering workaround was introduced.


2026-11-04 browser checkpoint: `e2e/adjust-preview.spec.ts` fails in Windows
WebKit because crop remains on “Preparing the page preview” beyond 20 seconds.
The same test passes in Chromium. Root cause is not established; watermark and
rotate assertions after crop are not reached in that WebKit run. Retained trace:
`.bench/workflow-workspace-final/adjust-preview-crop-waterm-e725d--an-adjustable-page-preview-webkit/`.
Workflow execution/output/privacy and the separate workspace layout tests pass
in both engines. Do not treat this as full WebKit preview support.


Persistent tracker for the owner's full-tool request. Reference-by-reference
state and evidence live in `data/tool_verification.json`; keep a resolved issue
in its history after fixing it. A passing route or dispatch check is not a
passing output test.

| Finding | State | Evidence / next gate |
| --- | --- | --- |
| WebKit saved-session writes fail because IndexedDB cannot store Blob/File in the Windows test runtime | Fixed with ArrayBuffer persistence; all three failing save/restore regressions pass | Native probe reproduces `UnknownError` for Blob/File and succeeds for ArrayBuffer. Byte/metadata round-trip and older-record unit checks pass. The rebuilt Chromium/WebKit suite passes 45 tests with one offline skip; WebKit session reload/restore/delete remains online in this harness. No database reset or automatic persistence. |
| Resizing a desktop dashboard to mobile briefly leaves 280px left padding and a shrinking desktop sidebar, causing horizontal overflow | Fixed by disabling desktop transitions at mobile breakpoints; existing regression passes | Native WebKit probe records 530px document width at 390px viewport during transition, then 390px after completion. Original assertion retained and passes after rebuild. |
| First local generative PDF AI candidate gives false answers and unrelated summaries | Candidate rejected; AI remains unavailable | `benchmarks/local-ai/run.mjs` executes real Chromium WASM inference: 7/11 exact Q&A cases pass; rejected budget returned as approved; one summary invents a fax machine and bank. Retained results and model/runtime hashes in `benchmarks/local-ai/`. Stronger model plus grounding, memory, cancel, offline, device and pack gates required. |
| WebKit accepted input before React attached, then ran with empty state; early theme clicks could also be lost | Shared client-readiness guard added; browser rerun pending | Slow-chunk hydration regression plus original failing WebKit cases |
| Calculator audit: unsimplified ratios, zero-interest loan NaN, missing input checks and invalid-date normalization | 13 failures reproduced; 30 unit cases now pass | `tests/numeric-tools.test.ts`; per-tool browser checks pending |
| Expanded global script-hash CSP exceeded the static host's 2000-character line limit; the host discarded the CSP entirely | Build fix under verification; expansion paused at privacy gate | Wrangler warning and actual response/trace lacked CSP; externalize generated inline scripts and enforce header limit at build |
| CSV quoting/newlines were split as raw commas/lines; formatter removed meaningful spaces | Fixed in parser; browser output checks running | `tests/data-tools.test.ts`, `e2e/data-tools.spec.ts` |
| JSON to CSV silently omitted keys appearing after the first object | Fixed in parser; browser output checks running | Explicit union-of-keys fixture and independent Python CSV reader |
| Duplicate CSV headers overwrote JSON properties; malformed/oversized input was accepted | Fixed in parser; browser checks running | Duplicate-name, unterminated-quote, row-width and size fixtures |
| Expensive text/regex work ran during render and could freeze the interface | Moved to private worker; cancellation observed in Chromium | `string-runner.test.ts`, expensive-regex browser case; full matrix pending |
| Color preview accepted arbitrary background CSS, including URL syntax | Restricted to hex colors | Cross-browser outbound-request regression still required |
| Delayed preferences could override a new theme choice in WebKit | Shared-state fix; deterministic Chromium regression passes | `e2e/design.spec.ts`; WebKit rerun pending |
| ULID output was not a ULID; contrast and palette outputs were placeholders | Kept Coming soon | Implement real operations and output tests before restoring routes |
| HTML/CSS minifiers collapsed whitespace without parsing syntax | Kept Coming soon | Use tested syntax-aware transformations |
| EXIF removal and image redaction lacked independent output verification | Kept Coming soon | Metadata/pixel/output corpus and independent checks |
| Many inherited numeric, encoding, image and file operations lack per-tool output evidence | Open audit | Record each reproduction and add regression fixtures before marking verified |
| File data URI silently kept only the first 100,000 bytes; ZIP extraction had no expansion bound; duplicate finder listed hashes instead of groups; synchronous ZIP calls blocked cancellation | Bounds, grouping, duplicate ZIP names and full extraction are fixed. Archive work now runs in a cancellable verified worker | Four file-helper cases and eleven archive worker/processor cases pass. The 29-case Chromium continuation passed ZIP downloads, path rejection, duplicate names, cancellation/retry and offline private processing alongside data, image, rotation and workspace regressions. Created ZIP content and CRCs were independently checked with Python zipfile. Empty files survive create/extract; directory records do not produce folder downloads. No registry status was promoted. |
| Full ZIP input-integrity and compatibility corpus | Open audit | CRC validation of arbitrary imported archives, duplicate central-directory names, special filenames, ZIP64, split archives and encrypted ZIP behavior are not comprehensively verified. The worker migration and valid-output checks do not close this gate. |
| Structural PDF rewrite grew 507.3 KiB to 507.5 KiB and was offered as compression | Image recompression added; non-smaller results stay unpublished | Chromium `e2e/compression.spec.ts` 3 passed after rebuild: tiny PDF offers no download; text PDF shrinks and keeps every page of text; 1800×900 JPEG shrinks, keeps `PRIVATE_JPEG_TEXT` and the 612×792 page. Unit test requires at least 15% reduction and skips DeviceCMYK. Masked, PNG, and non-JPEG images are still untouched. Firefox, WebKit, and phones not rerun. |
| Image work ran on the page thread; JPEG quality was not locked to the advertised 80 percent; Base64 was cut at 80,000 bytes; animated GIFs were not refused; replacing an image did not release the previous preview address | Shared image bench now uses the verified image worker | `image-guard.test.ts` 3 passed and `image-job.test.ts` 5 passed. Chromium `e2e/image-text.spec.ts` 5 passed. A 32×24 PNG downloads as a same-size JPEG whose bytes match this browser's 80 percent encode and not its 15 percent encode. Replacing the image revokes the preview address. `PRIVATE_COLOR` is not requested. An animated GIF and a corrupt file offer no download. GIF first frame downloads a PNG. Compare reports a 32×32 sample. Image Base64 round-trips, and a 256 KiB + 1 byte file is refused. Unicode Base64, JWT header plus payload, and order-independent JSON diff passed in the same run. Cancel is covered by the worker unit test, not a timed browser click. Firefox, WebKit, and phones were not rerun. EXIF removal and image redaction stay Coming soon. |
| Base64 rejected Unicode, JWT showed only the payload, and JSON diff treated different key order as a difference | UTF-8 Base64, both JWT parts, and order-independent JSON comparison | `string-codec.test.ts` 3 passed. Chromium encodes and decodes `héllo ☺`, shows JWT header `alg: none` and payload `name: héllo ☺` with the signature unchecked, and matches reordered JSON keys. Firefox, WebKit, and phones were not rerun. |
| Rotate browser test expects no PDFium or studio-worker request, while the page preview loads that engine as soon as a PDF is chosen | Fixed for the default rotate flow. The test is the policy: turning pages uses the merge worker and must not download the studio pack | Chromium `e2e/rotate.spec.ts` first failed only the engine assertion (`received true`). The page viewer now loads after Show page preview. Rerun passed 5 tests: selected pages turn to 90 degrees and keep their text, no `/pdfium/` or `/workers/studio.` request, no upload, offline rotate, and cancel. Crop, resize, and the other page previews still load that viewer immediately. |

Test-infrastructure corrections are separate from product defects: browser
textareas normalize CRLF to LF, so preservation checks compare their normalized
input value; application error locators exclude Next's empty route announcer.
The offline pack check asserts the persistent verified-pack state rather than
a temporary status message that a controller refresh can replace.
