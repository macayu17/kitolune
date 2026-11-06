# Signature extraction

The Business signature editor accepts one still PNG, JPEG or WebP, up to 8 MiB,
4 million processing pixels and 4,096 pixels per edge. SVG and animation are
refused through the existing screenshot header validator. That validator also
bounds native decoding to 16 million pixels before the stricter signature grid
check. Browser-native image decoding and the bounded pixel read happen on the
page; matching, connectivity, matting, cropping and PNG encoding run in the
existing network-disabled image worker. Originals and file metadata remain
ephemeral; this tool does not offer automatic persistence.

Controls include automatic edge-sample background detection, a keyboard-accessible
image picker and manual color, global/edge-connected/green removal, tolerance,
color-based softness, fringe removal, cropping/padding, foreground recoloring,
background replacement, original/result comparison, reset and explicit retry.
Changes debounce for 300 ms and cancel the previous worker. Input changes remove
stale exports. Object URLs are tracked through replacement, cancellation and
unmount, including URLs created before a state update commits. Crop padding is
clamped inside the original image; existing transparent RGB is zeroed in the
new visual output, without modifying the source file.

The [reference tool](https://jellykit.site/tools/signature-extractor/) was inspected
after a synthetic upload. It exposed global/edge/green methods, background picking,
tolerance, softness, fringe removal, replacement color and PNG/WebP exports.
Those observations informed capability coverage; they do not prove its output or
privacy claims. Our softness is a color-distance feather percentage, not a pixel
blur. Matching uses RGB distance; edge removal uses four-neighbor connectivity.
This is a plain-background visual editor, not semantic segmentation, a digital
signature, identity verification or a secure-redaction feature.

PNG uses the already-resolved MIT `@pdf-lib/upng` 1.0.1 encoder, now an explicit
dependency. No new resolved dependency package was added. Its default export
and `encode(..., 0)` path are verified in unit tests and the actual worker bundle.
The low-level `encodeLL` path failed because it references an undefined UZIP
helper and is not used. Named imports also differ between its declarations/CJS
and browser module; production uses the verified default-export API. PNG preserves
the refined RGBA values. Optional browser-native WebP uses quality 1 and can be
lossy or unavailable; the interface keeps PNG available and explains failure.

## Verification

- Full serial Vitest: 513 tests across 48 files passed. Sixteen extraction tests
  cover masks, alpha, preserved source bytes, connectivity, color replacement,
  crop bounds, invalid requests and exact independent PNG decoding, including
  more than 256 colors and partial transparency.
- Chromium and Windows WebKit pass editor controls, keyboard picking, original
  comparison, stale-output removal, PNG decoding, WebP export or its accurate
  unsupported message, JPEG/WebP inputs, empty/corrupt/oversized inputs,
  light/dark Axe, mobile bounds, privacy interception, URL cleanup, cold offline
  use, cancellation/retry and the four-million-pixel limit.
- The final shared-worker regression batch passes eight cases across the two
  browsers, including the existing Screenshot Studio contract. The existing
  image-compression test separately passes Chromium. Windows WebKit still lacks
  OffscreenCanvas and the old compressor reports that limitation; the unchanged
  baseline guard was checked against commit 5450016. Its failing exploratory
  regression is retained in `.bench/signature-final/`, not hidden by a skipped
  assertion. Screenshot Studio retains its existing unsupported-browser message.
- Evidence: `.bench/signature-verified/`, `.bench/signature-image-regression/`,
  `.bench/signature-limit-measured/`; final compact-layout run:
  `.bench/signature-release/`. Truncated-PNG refusal and temporary-URL cleanup
  pass both browsers in `.bench/signature-corrupt/`. Full typecheck and ESLint pass.

At four million synthetic pixels (23,708-byte source), end-to-end preview times
including debounce were 1,017 ms Chromium and 1,266 ms WebKit; edge-only updates
were 907 and 1,148 ms. These are individual observed runs, not performance
guarantees or peak-memory measurements. The worker grows from 36,143 to 111,815
bytes; the shared tools pack is 903,381 bytes. The distinct WebP illustration is
9,666 bytes. Final export: 2,496 files / 109,652,621 bytes; core shell:
40,693,186 bytes. PDF Studio and local AI packs remain unchanged.

Real Safari, physical scanners/phones/printers, peak memory and uneven-paper
photography quality remain unverified. Fine ink can be lost at high tolerance;
inspect the result. Status is implemented/noindex, not released.

Paste correction (2026-11-06): the advertised image-paste action now imports
files from an explicit native paste event. It never requests clipboard access
or reads clipboard text; text-only paste retains normal field behavior. The
listener is removed when leaving the tool and ignores modal dialogs/loading.
Chromium and Windows WebKit both pass pasted PNG export with independently
decoded transparency, text-only non-replacement and network-marker checks in
`.bench/signature-paste/`. Static build and focused ESLint pass.
