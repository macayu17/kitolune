# Offline PWA Design and Storage Contract

## Promise
The app must work offline **after first online load and installation of the specific tools/packs**; offline support is never unconditional. A user can verify installed pack status, run a test while disconnected and recover from cache eviction. Browser data clearing or storage pressure may remove assets.

## Caching tiers
- Core precache: route HTML for released P0 pages, navigation shell, JS/CSS chunks, one local font, manifest/icon assets and modest PDF merge dependency files. Use hashed build output and versioned manifest.
- On-demand packs: PDF Studio renderer, qpdf (after gate), OCR language models, image/media utilities, optional local AI weights. Don't load by default.
- User documents: RAM by default; OPFS only after explicit local save or temporary working files with purge rules.
- Preferences and pack manifest: IndexedDB, with migration path/versioning.

## Offline Manager UI requirements
Pack list with versions, estimated download and storage, exact installed/current/outdated/broken status, progress, retry/cancel, clear, reverify and test-offline. If storage is near quota, show safe cleanup options. Check `navigator.storage.estimate()` and request `persist()` only after an explainable user action; persistence is not guaranteed.

## Cache policy
Static hashed assets `cache-first`/immutable; tool HTML/manifest versioned and use network-first with offline fallback where appropriate, but ensure offline deep-link works. Avoid caching opaque cross-origin responses without integrity. All packs include SHA-256 and byte-size manifest; validate before declaring available. Avoid blindly precaching huge WASM/models. Atomically switch app/packs where possible; old active tabs keep compatible packs until disposed.

## Functional flows
- First visit online: shell and P0 files loaded, service worker registered, user sees ready status only after cache install settles.
- User selects OCR: detect pack missing, show expected download & disk space, download from approved origin, integrity check, mark ready, then run.
- User opens offline without needed pack: route still loads and displays `Pack not installed. Reconnect to download`; never tries hidden network transfer or claims to be offline-ready.
- Eviction: detect manifest/assets disagreement; show recovery and allow document export if local content still available.
- Update: download new shell manifest and verify assets, prevent mixed incompatible engine versions, offer reload prompt and rollback on failed installation.

## iOS & mobile caveats
Safari/iOS support and install process differ from desktop. OPFS/Storage API support and quotas are not identical. Do not promise unlimited persistent storage, background jobs, and filesystem access on all browsers. Maintain feature-detection fallbacks, modest worker/memory caps, and a compatibility matrix.

## Test matrix
Fresh browser profile online -> install -> visit released tool page -> disconnect at OS/proxy -> reload deep link -> run PDF operation -> export. Repeat per P0 tool and core browsers; test stale tabs after update, interrupted pack downloads, forced quota errors, browser history back/forward, offline 404, privacy network instrumentation and user reset. Use test docs with synthetic strings.

## Deployment nuance
`output: export` must produce static route HTML; do not rely on server rewrite-only SPA fallback for all routes. Cloudflare Workers static assets `not_found_handling: 404-page` and consistent `html_handling` need a real smoke test. Service worker navigation cache may supplement released routes but must not hide 404s or generate false HTTP 200 pages for SEO.
