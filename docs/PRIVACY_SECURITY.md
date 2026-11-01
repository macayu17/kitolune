# Privacy, Security, and Trust Requirements

## Threat model
Assets: raw PDF/Office/image/media files, filenames, extracted text, metadata, passwords, signature marks, OCR output, local projects, cached models. Adversaries/risks: malicious documents exploiting parser bugs, malicious dependencies/CDNs, accidental telemetry, XSS via HTML/Markdown/SVG, resource exhaustion/zip bombs, service-worker cache poisoning, local shared-device access, browser extensions and third-party scripts.

## Trust boundaries
- Browser UI receives file through File API; processing worker receives transferable file data; no document payload to network.
- Static CDN serves code/data packs only; its logs may still record IPs/assets fetched. No user-file data.
- Local persistence is explicit; browser storage is not encrypted by default at rest. Device access, malicious extensions and browser compromise are outside the app's complete control. Never promise absolute security.
- Optional online sharing is isolated, off by default, and separate consent + threat model.

## Privacy invariants
1. No `fetch`/XHR/WebSocket/sendBeacon/form submit carrying document bytes, fingerprints, text, OCR, images, filename, file path, metadata, or derived embeddings from private tools.
2. Runtime dependencies loaded from audited pinned same-origin assets; optional R2 public static pack downloads allowed, but no customer content uploaded.
3. Local history off by default, file bytes discarded after session unless explicit Save Locally; clear workspace includes OPFS, IDB, cache pack controls independently.
4. External hyperlinks in PDFs may navigate the browser only via user-initiated action with safe scheme check; don't prefetch external document resources.
5. Disable any third-party chat widget/analytics that can read DOM or input; never call remote AI from private core.
6. File metadata and error stack can reveal data; no logging filenames/inputs to remote service; scrub console output in production.

## Input hardening
- Validate actual magic bytes and parsed format, not extension alone; cap page counts, decompression ratio, image pixel count, text length and worker memory based on measured limits.
- Reject or sanitize HTML, SVG and Markdown before DOM insertion; use textContent by default, safe URL schemes, Trusted Types where compatible.
- Treat PDFs and archive contents as hostile. No automatic JavaScript in PDF documents, no execution of embedded commands, no network-linked PDF resources, no arbitrary remote URL PDF loader.
- Defend against zip-slip path traversal, deeply nested archives and decompression bombs; block suspicious protocols in exported HTML.
- Use Web Crypto for supported generic hashing/encryption but **standards-compliant qpdf** for PDF security, not custom crypto.

## Redaction workflow
- UI clearly distinguishes mark → apply → export. Overlay is *not* redaction.
- Before claiming secure redaction, independent verifier extracts text, image objects and annotations from final PDF, checks hidden layers, search, metadata, cross-reference history/incremental revisions and page images. Include multi-page and overlapping objects fixtures.
- If cannot verify a feature, disable it or label non-security 'cover up' with strong warning (prefer not shipping it at all).

## Encryption workflow
- Require user's password when needed, display reversible/nonreversible consequences, never store password. Confirm encryption after write and wrong password failure using independent tool.
- Permissions are **not DRM**; don't market as unbreakable. Avoid bypassing passwords or restrictions without authorization.

## Network regression
Playwright network recorder plus proxy/network-deny tests with unique input sentinels. Assert no request payload includes sentinel, base64/hex encodings, filenames or extracted text; test all hooks and service worker. Network blocked after essential assets cached; local operations still finish. Use synthetic test docs only. Runtime allowlist from config, auto-reject any unexpected outbound domain. Note this is not a formal proof against all exfiltration; regularly review dependencies.

## Headers and cross-origin
CSP with restrictive `default-src`, `script-src` and `connect-src`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors`; avoid `unsafe-eval` (test WASM compiler exceptions appropriately). Referrer-Policy, nosniff, secure cookies if optional online service, cross-origin isolation only if required by threaded WASM. COOP/COEP/CORP and cross-origin R2 fonts/WASM packs require integration testing. Next static export cannot emit dynamic HTTP headers: configure at Cloudflare host layer.

## Dependencies, releases and incidents
Security audit and SBOM per release, update cadence, pinned lockfile and reproducible asset checksums. Document vulnerability response and rollback. Public responsible disclosure contact. Privacy policy must accurately describe necessary request logs, storage retention, pack downloads and optional analytics.
