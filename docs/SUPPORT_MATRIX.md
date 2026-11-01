# Browser, Format, and Capability Support Matrix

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
