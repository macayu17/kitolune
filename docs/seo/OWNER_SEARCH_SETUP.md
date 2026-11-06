# Owner search-platform setup

Nothing in this checklist has been performed on your behalf. No account,
advertising, tracking tag or billing integration has been activated. The final
canonical origin and deployment require owner approval.

## Before submitting anything

1. The production HTTPS origin is `https://kitolune.com` (see ADR_LOG). Configure
   it as `NEXT_PUBLIC_SITE_URL` in the hosting project's build environment and as
   the same GitHub Actions repository variable. Do not put credentials in this
   value. `kitolune.ayushh.in` and `kitolune.vercel.app` still serve the site and
   must redirect to it before indexing begins.
2. Complete tool verification, factual editorial review and public-release
   approval for a small initial set. `toolSeoReviews` requires dated evidence and
   an approval reference; status/indexable switches alone are rejected. Current
   pages remain noindex and the sitemap has no published URLs. **Do not submit
   the empty sitemap.**
3. Review a local production build with that exact origin. Run `pnpm build`,
   `pnpm check:export`, `pnpm check:seo`, the browser/privacy suite and routing
   checks. Verify the approved URLs, support statements and privacy notice.
4. Approve deployment separately. Configure alternate-host redirects in the
   actual host dashboard; keep one HTTPS host and trailing-slash style. Neither
   this work nor a Search Console verification changes DNS or Vercel settings.
5. After approved deployment, inspect raw page source and HTTP responses for
   self-referential canonicals, intended robots directives, genuine 404s and a
   nonempty sitemap containing only reviewed canonical 200 pages.

Local PowerShell configuration, after choosing the real value:

```powershell
$env:NEXT_PUBLIC_SITE_URL = 'https://YOUR-APPROVED-HOST'
pnpm build
pnpm check:export
pnpm check:seo
```

The capitalized host above is an instruction placeholder, never a production
default. `.env.example` is intentionally blank. A local Next environment file,
if used, belongs at `apps/web/.env.local`; pass the same value to audit commands.

## Google Search Console

1. Open [Search Console](https://search.google.com/search-console/) using your
   own account. Add a Domain property if you control DNS, or a URL-prefix
   property for the exact approved HTTPS origin.
2. Complete the verification method Google supplies. DNS TXT verification is
   usually appropriate for a domain property. Keep tokens and account details
   outside this repository; do not send them in chat.
3. Submit `https://YOUR-APPROVED-HOST/sitemap.xml` only after it is nonempty and
   passes the release checks. Submission does not guarantee indexing.
4. Use URL Inspection for the homepage/hub and a few approved tools. Compare
   fetched HTML, declared/Google-selected canonical, robots status, crawl status
   and rendered content. Investigate any discrepancy before expanding pages.
5. Check Page indexing, Sitemaps, HTTPS, manual actions/security issues and Core
   Web Vitals. A new or small site may have no field CWV data; do not substitute
   a Lighthouse score for real-user percentiles.
6. Every month, export query/page impressions, clicks and CTR by country/device.
   Record the reporting dates and release changes. Revisit intent/URL decisions
   every 4–8 weeks using observed data rather than promised rankings.

Reference: [Google's Search Console introduction](https://developers.google.com/search/docs/monitor-debug/search-console-start).

## Bing Webmaster Tools

1. Sign in at [Bing Webmaster Tools](https://www.bing.com/webmasters/).
2. Add the approved site and complete Bing's offered verification. Importing
   Search Console properties shares account data; use it only if you choose to.
3. Submit the same verified, nonempty sitemap. Review URL Inspection, crawl and
   indexing reports and compare canonical/HTTP behavior.
4. IndexNow is optional future work for real published changes. It is not a
   Google indexing submission mechanism, and no endpoint/key has been deployed.

## Decisions still requiring you

- Canonical host, alternate-host redirects and release/deployment approval.
- Search Console/Bing login and domain verification.
- Public maintainer/contact identity and any jurisdiction-specific terms.
- Whether to adopt analytics or monetization at all, and which lawful consent,
  vendor, terms and placement model to approve. No advertising or live payments
  are enabled by this SEO infrastructure.

## After each deploy with new pages

Run `node scripts/indexnow.mjs`. It notifies Bing and other IndexNow engines. Google
does not use IndexNow, so Google still depends on the Search Console sitemap.
