# Local QR, contact and barcode tools

The three Business editors share a network-disabled code worker and the existing
verified merge/tools pack loader. Encoding uses the pinned MIT-licensed
`@bwip-js/generic` 4.11.4 with six named encoders; its full BWIPP/MIT notice is
retained in source and the exported notices. The SDK is not imported by the
editor or evaluated during server rendering. The worker build removes the unused
embedded OCR-A font because its separate terms restrict for-profit distribution;
the transform refuses SDK upgrades unless its exact font initializer is reviewed.
The used OCR-B font has unrestricted use/modification/distribution permission
in [Schwarz's README](https://ctan.math.illinois.edu/fonts/ocr-b/README), retained
with the MIT library/BWIPP and stb_truetype notices. The conversion author's
[provenance notes](https://tsukurimashou.org/ocr.pdf) distinguish those font terms.
ZXing 0.23.0 is a test-only,
independent Apache-2.0 decoder. No API, account or redirect service is involved.

QR supports HTTP(S) links, text, Wi-Fi, email, phone, SMS, vCard 3.0 and geographic
coordinates. Contact lines escape separators and fold at 75 UTF-8 octets with
CRLF continuation. Fields reject control characters; URLs reject credentials
and non-HTTP(S) schemes. Content is bounded to 1,800 UTF-8 bytes; higher error
correction can impose a smaller actual capacity and returns the encoder error.
L/M/Q/H, rounded modules, dark-on-light colors and a minimum four-module quiet
zone are available. Open Wi-Fi exports omit a supplied password.

Barcodes support Code 128 printable ASCII, Code 39 uppercase alphabet, EAN-13,
EAN-8 and UPC-A. EAN/UPC require the complete valid check digit. Inputs are
bounded to 80 characters. Bar width, height, readable text and colors are
editable. Parsing of Code 128 function escapes is not enabled.

SVG downloads are generated locally; preview uses an object URL, without HTML
injection. PNG export is bounded to 2,048 pixels per side and refuses widths
that would give a bar/module fewer than two pixels. Small dense codes should
use a larger PNG or the SVG. Canvas performs only the bounded async PNG export;
encoding runs in the cancellable worker. Editing cancels pending work, clears
stale exports and revokes preview URLs. Inputs remain ephemeral. User-initiated
copying/downloading is explicit.

## Verification

The initial isolated dependency spike independently decoded eight outputs,
including Unicode and a contact card. Production tests independently decode all
eight QR payload types at four correction levels and all five barcode formats
with readable text on/off. They also verify escaping, folding, checksum errors,
contrast, controls, input limits and a colored rounded-module code.

ZXing automatic finder detection misses two synthetic square QR patterns at
their native SVG raster size. Those ideal-grid tests use its documented
PURE_BARCODE path to independently verify every encoded module. Automatic finder
detection is retained for the rounded-module case and browser SVG/PNG download
checks. Neither path proves physical camera or printer behavior. Test the final
export in its target scanner, app and print size.

Final verification on 2026-11-06: 497 unit tests across 47 files passed; the final
focused code run passes all 35 cases. Full ESLint, strict TypeScript, formatting
and static export passed. Chromium and Windows WebKit both pass actual SVG/PNG
decoding, stale-output removal, required fields, checksum errors, light/dark Axe,
mobile bounds, privacy interception and cold offline navigation across all three
tools. Screenshots were inspected. Evidence: `.bench/business-codes-verified/`.

The export contains 2,487 files / 109,188,518 bytes. Core shell: 40,470,961 bytes;
shared tools pack: 827,709 bytes; code worker: 196,252 bytes. PDF Studio and local
AI packs remain 5,026,988 and 39,434,449 bytes. The three new WebPs total 37,692
bytes. The build asserts that the excluded OCR-A font payload is absent.
The dependency scan found no AGPL/GPL; six pre-existing unresolved notice records
remain in the full build/test tree and are not introduced by these code packages.

Real Safari, physical scanners/printers and peak-memory profiling are unverified.
Status is implemented/noindex, not released. The other business tools remain
tracked in BUSINESS_TOOLS.
