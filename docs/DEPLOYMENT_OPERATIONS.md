# Cloudflare Deployment, Delivery, and Costs

## Selected topology
A Next.js App Router build with `output:'export'` emits `/out` static HTML/assets. Deploy via Cloudflare **Workers Static Assets** with assets directory `./out` (or chosen build path). No Worker script necessary for the initial deployment. Cloudflare R2 is an optional public distribution bucket for large immutable WASM/OCR/AI model packs only; never store user docs.

## Required routing configuration
Prefer `trailingSlash: true` and host `html_handling: force-trailing-slash`, `not_found_handling: 404-page`; verify Cloudflare resolves each generated HTML file correctly and returns 404 for ungenerated slugs. Sample concept; Codex must check current Wrangler syntax, host setup and actual output before committing:
```json
{
  "name": "local-toolkit-static",
  "compatibility_date": "2026-10-31",
  "assets": {
    "directory": "./out",
    "html_handling": "force-trailing-slash",
    "not_found_handling": "404-page"
  }
}
```
Static export cannot generate dynamic SSR behavior, response headers, Server Actions, ISR or default Next image optimizer. Configure CDN HTTP headers for CSP, COOP/COEP, X-Content-Type-Options and caching separately via Cloudflare settings/rules or an explicitly approved lightweight Worker layer (not document processing).

## Asset constraints (as verified 2026-11-01)
Workers static assets: individual file <=25 MiB; 20k assets per version on free, 100k paid. R2 standard storage has zero egress fee but storage and Class A/B operations charged outside allowances. Costs and plan limits change: recheck docs before launch. R2 custom domain recommended for controlled caching; integration must validate CORS/CORP/COEP with any threaded WASM. Bundle analyzer should scan all output sizes in CI; block build if any static asset breaches limit.

## Domains and secrets
Choose brand/domain before final SEO launch, centralized `SITE_URL` at build time. Deploy canonical HTTPS domain; validate www/non-www handling and redirect once only; sitemap/canonical must reflect canonical host. No private API keys in static Next build. R2 public assets may need separate custom hostname; do not place secret keys client-side.

## Headers and cache lifetime
Versioned `_next/static/*` and pack assets: immutable long TTL with content hash; HTML and manifest: shorter freshness with safe offline fallback. Service worker script must update reliably (avoid immutable indefinite caching of worker). Model/WASM types `application/wasm` or appropriate; support streaming compile only when MIME/CORS correct. Set CSP carefully and verify next build output complies.

## CI/CD
- Pull request: lint, typecheck, unit, integration, browser/offline smoke, registry/SEO checks, bundle-size and static asset-size checks, license/dependency scan.
- Preview/staging: deploy static assets, smoke every released public route, test caching headers and offline prefetches, confirm no public R2 user-doc bucket.
- Production: owner-approved deploy with manifest checksums and version tag; automated monitoring of public route uptime (no user documents).
- Rollback: redeploy previous static build and related asset manifest; keep previous pack version available until users upgrade. No forced upgrade that strands offline users.

## Cost model (worksheet needed before launch)
Input: monthly users/visits, initial HTML+JS MB, optional pack take rate, average pack MB, CDN and R2 requests, R2 storage GB-month, paid Worker requests if used, build minutes, domain cost. Produce low/medium/high traffic scenarios; pricing to be sourced from Cloudflare on calculation date. Avoid citing 'free forever' or 'zero cost' while traffic is unknown.


## Owner-requested Vercel checkpoint (2026-11-03)

The static site is linked to the `kitolune` project in the owner's existing team.
Vercel assigned https://kitolune.vercel.app/ on its first deployment. Public
source is disabled; search indexing and toolbar feedback remain disabled.
This is a working checkpoint with open release gates, not release certification.

For a fresh artifact, stop the local preview, run `pnpm build`, then
`node scripts/prepare-vercel-preview.mjs`. The script prints a build-specific
staging directory containing only exported files plus translated security and
cache headers in `vercel.json`. Link that directory to the existing project and
use an explicit deployment target; do not deploy the repository root as a Node
application. The repository has no automatic push/deployment integration.
No source commit or push is required to deploy the tested export.

Local saved sessions belong to the exact browser origin. A session saved on
localhost is not migrated to Vercel, and a different deployment hostname cannot
read it. No automatic migration/upload is performed.
