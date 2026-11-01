# Browser, Format, and Capability Support Matrix

Latest follow-up: [M0_STABILIZATION.md](M0_STABILIZATION.md). Additional passing
viewer runs do not close the intermittent G1 failure. Firefox startup now shows
a SWGL framebuffer mapping failure before navigation; real-device gaps remain.

## M0 measured support — 2026-11-01

Windows 10.0.26300 x64; Ryzen 5 4600H; 16 GB RAM. Exact suite results and
versions are recorded in `benchmarks/results/2026-11-01/` and `M0_REPORT.md`.

| Environment | Merge / output | Studio | Offline / packs | Accessibility / UI |
|---|---|---|---|---|
| Playwright Chromium 156.0.8078.4 | Tested, independently read back | Basic rendering/search/zoom passed; intermittent 250-page rapid-scroll failure | Tested | Axe, keyboard, 360px layout, reduced motion tested |
| Installed Windows Chrome 156.0.8078.74 | Tested, independently read back | Basic viewer and 250-page scroll passed; spike remains provisional | Merge passed; Studio passed after fixing the input-readiness test | Axe, keyboard, 360px layout, reduced motion tested |
| Installed Windows Edge 156.0.4314.58 | Tested, independently read back | All 27 tests passed, plus focused scroll rerun; spike remains provisional | Merge and Studio passed | Axe, keyboard, 360px layout, reduced motion tested |
| Windows Playwright WebKit 27.2 | Tested, independently read back | Unsupported: no OffscreenCanvas in worker; explicit error tested | Seven service-worker-dependent tests unavailable in this automation port | Axe, keyboard and narrow layout tested |
| Windows Playwright Firefox 157.0 | Blocked before navigation | Blocked before navigation | Blocked before navigation | Blank `newPage()` crashes; exact environmental cause unknown |
| macOS Safari | Not tested | Not tested | Not tested | Windows WebKit does not establish Safari support |
| Android Chrome / iOS Safari hardware | Not tested | Not tested | Not tested | Narrow desktop viewport is not device verification |

Merge's tested desktop input envelope is 20 files, 32 MiB per file, 64 MiB
combined, and 1,000 pages. A real 66,936,702-byte input merge passed in Chrome;
this is not a bound on decoded image memory or a mobile guarantee. Corrupt,
non-PDF, encrypted, zero-page and excessive-page inputs are rejected. Page text
and ordering are independently checked. Document-level forms, attachments,
bookmarks and signature validity are not preserved as a complete workspace.

Studio has no text selection/copy layer, editing, forms, annotations, redaction,
encryption or export editing. Unicode/embedded-font/complex-image fidelity and
the full scan corpus remain unverified. Security tools stay blocked. All routes
remain noindex. The policy baseline below is a target, not additional evidence.

This document defines support *policy*, not measured outcomes. Codex must replace `unverified` with tested results and include dated environment/version details. Browser API availability and file format behavior vary with browser and memory.

## Browser test baseline
| Platform | UI | Core PDF merge | Viewer | OPFS | Offline PWA | Security / OCR | Status |
|---|---|---|---|---|---|---|---|
| Windows Chrome | target | target | target | feature detect | target | gated | unverified |
| Windows Edge | target | target | target | feature detect | target | gated | unverified |
| Windows Firefox | target | target | target | feature detect | target | gated | unverified |
| macOS Safari | target | target | target | feature detect | target | gated | unverified |
| Android Chrome | target | resource-limited | target | feature detect | target | gated | unverified |
| iOS Safari | target | resource-limited | target | feature detect | install caveats | gated | unverified |

## File support baseline
- Core PDF: valid unencrypted PDFs with mainstream objects; malformed/secured PDFs are error-tested and routed to compatible worker where supported.
- Images: PNG and JPEG at launch, add WebP/AVIF/GIF/TIFF only after checking codec and animation/alpha semantics in each browser.
- OCR: scanned image PDFs require separate local language pack; no guarantee of perfect recognition or preserved original font style.
- Encrypted PDFs: qpdf WASM proof required; document permissions are not guaranteed strong DRM.
- Office files: no pixel-perfect promise, excluded from P0/P1; support conditional after representative fidelity testing.
- Media: actual encoder support varies by browser and platform; only advertise formats validated for that browser.
- Massive files: support limit depends on browser memory and engine; determine empirically, show measured rather than blanket maximum.

## How to update
For each browser/API, record `pass|partial|fail|not-tested`, exact version, hardware profile, fixture and report path. New major engine releases invalidate impacted support claims until regression tests pass. Display known limitations to users without a marketing overclaim.
