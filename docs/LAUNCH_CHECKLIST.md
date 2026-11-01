# Public Launch Readiness Checklist

## Build and infrastructure
- [ ] Stable versions pinned; licenses and third-party notices recorded.
- [ ] Next static output is correct and all released routes return true 200 with HTML; nonexistent routes return true 404.
- [ ] CSP, MIME types, COOP/COEP if applicable, service worker scope, caching and R2 assets verified.
- [ ] HTTPS, canonical domain, robots, sitemap, valid structured data, Search Console/Bing verified.
- [ ] Versioned build, reproducible release, rollback test, asset-size checks (<25 MiB static asset file).

## Product correctness
- [ ] Every indexed tool is actually working, including private, offline and mobile behavior advertised.
- [ ] Independent PDF tests for encryption/redaction; blocked tools invisible or labeled experimental (noindex).
- [ ] Dark UI and original PDF visual integrity; no permanent transforms from theme toggle.
- [ ] Full error/cancel/cleanup/invalid-file experience tested with real browsers.

## Security/privacy
- [ ] Network egress instrumentation passes synthetic sentinel PDF cases.
- [ ] Privacy text accurately distinguishes static asset requests from file processing; local storage defaults tested.
- [ ] No runtime external scripts or production debug output containing document metadata.
- [ ] Dependency audit, incident contact, browser CSP and malicious fixture test pass.

## Design/performance/accessibility
- [ ] Real desktop/mobile screen review for light/dark/high-contrast and reduced motion.
- [ ] Keyboard and screen reader workflows complete; WCAG 2.2 AA target reviewed.
- [ ] CWV/JS/engine lazy load/resource budgets observed and documented; regression alerts in place.

## Operations/growth
- [ ] Privacy, FAQ, About, Terms, Contact and bug-report routes present, accurate and not borrowed from competitors.
- [ ] Publish limited set of original guides and tool screenshots.
- [ ] Support/feedback process and changelog established; release approved by owner.
- [ ] After release: watch error reports, quality feedback, indexing/impressions/clicks; evaluate user demand before expanding tools.
