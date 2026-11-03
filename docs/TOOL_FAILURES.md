# Tool audit findings

Persistent tracker for the owner's full-tool request. Reference-by-reference
state and evidence live in `data/tool_verification.json`; keep a resolved issue
in its history after fixing it. A passing route or dispatch check is not a
passing output test.

| Finding | State | Evidence / next gate |
| --- | --- | --- |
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
| File data URI silently kept only the first 100,000 bytes; ZIP extraction had no expansion bound; duplicate finder listed hashes instead of groups | Bounds and grouping fixed; Chromium checked the ZIP and data URI pages | `apps/web/src/lib/file-tools.test.ts` passed. Chromium `e2e/file-tools.spec.ts` passed: `notes/hello.txt` lists 9 bytes, `../secret.txt` is refused with no download, and `hi` encodes to `data:text/plain;base64,aGk=`. File work still runs on the main thread without cancellation. |
| Structural PDF rewrite grew 507.3 KiB to 507.5 KiB and was offered as compression | Image recompression added; non-smaller results stay unpublished | Chromium `e2e/compression.spec.ts` 3 passed after rebuild: tiny PDF offers no download; text PDF shrinks and keeps every page of text; 1800×900 JPEG shrinks, keeps `PRIVATE_JPEG_TEXT` and the 612×792 page. Unit test requires at least 15% reduction and skips DeviceCMYK. Masked, PNG, and non-JPEG images are still untouched. Firefox, WebKit, and phones not rerun. |
| Image work ran on the page thread; JPEG quality was not locked to the advertised 80 percent; Base64 was cut at 80,000 bytes; animated GIFs were not refused; replacing an image did not release the previous preview address | Shared image bench now uses the verified image worker | `image-guard.test.ts` 3 passed and `image-job.test.ts` 5 passed. Chromium `e2e/image-text.spec.ts` 5 passed. A 32×24 PNG downloads as a same-size JPEG whose bytes match this browser's 80 percent encode and not its 15 percent encode. Replacing the image revokes the preview address. `PRIVATE_COLOR` is not requested. An animated GIF and a corrupt file offer no download. GIF first frame downloads a PNG. Compare reports a 32×32 sample. Image Base64 round-trips, and a 256 KiB + 1 byte file is refused. Unicode Base64, JWT header plus payload, and order-independent JSON diff passed in the same run. Cancel is covered by the worker unit test, not a timed browser click. Firefox, WebKit, and phones were not rerun. EXIF removal and image redaction stay Coming soon. |
| Base64 rejected Unicode, JWT showed only the payload, and JSON diff treated different key order as a difference | UTF-8 Base64, both JWT parts, and order-independent JSON comparison | `string-codec.test.ts` 3 passed. Chromium encodes and decodes `héllo ☺`, shows JWT header `alg: none` and payload `name: héllo ☺` with the signature unchecked, and matches reordered JSON keys. Firefox, WebKit, and phones were not rerun. |

Test-infrastructure corrections are separate from product defects: browser
textareas normalize CRLF to LF, so preservation checks compare their normalized
input value; application error locators exclude Next's empty route announcer.
The offline pack check asserts the persistent verified-pack state rather than
a temporary status message that a controller refresh can replace.
