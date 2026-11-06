# Kitolune — Brand Identity & Naming Rules

**Decision date:** 2026-11-01  
**Product name:** Kitolune  
**Brand architecture:** One product for PDFs, images, media, developer utilities, data, text, design, privacy/security and workflows.

## Naming conventions
- Public user-visible brand: **Kitolune** (title case). Use this exact spelling in navigation, website title, accessible names and documentation.
- Lowercase string `kitolune` for internal package prefixes, CSS namespaces and Git repository suggestions where appropriate.
- Product family: **Kitolune PDF Studio**, **Kitolune Images**, **Kitolune Developer Tools**, **Kitolune Workflows**. Page headings should normally prioritize the task (`Merge PDF`, `Compress Image`) instead of repeating the brand excessively.
- Avoid a PDF-only company name, as it would misrepresent the product's wider scope.
- The owner supplied light and dark logo artwork on 2026-11-05. SVG paths preserve its lettering and symbol; the favicon uses only the symbol. This does not establish domain, slogan, trademark or social-handle clearance.

## Positioning (owner decision, 2026-11-06)
Kitolune is the private, offline-ready toolkit. Lead with `Private by design. Ready offline.` and support it with the footer tagline below.

Privacy and offline are claims, so each needs proof:

- Say: "your files stay on your device", "runs on your device", "works offline after setup", "no account".
- Do not say: "100% secure", "unlimited", "offline from the first visit", or "no upload" for a tool without a passing network test.
- Show proof where people decide: the tool-page proof line, the live "Ready offline" sidebar status (real cache state only), and the Wi-Fi-off challenge.
- The home moon is always full, never a crescent beside a star, so it cannot be read as a religious symbol. It brightens only once the offline cache is verified.
- Offline always means after setup. `e2e/offline.spec.ts` must keep passing for every tool page.

## Tagline (provisional, not legally cleared)
`Your private digital toolkit.` Use sparingly and only as a conceptual placeholder until approved. The homepage should concretely state what the app does and its tested privacy scope. Avoid absolute claims such as `100% secure` or `never connects to the Internet`.

## Visual direction
Calm, minimalist, smooth, accessible, professional, friendly. Neutral ink/stone surfaces, a restrained desaturated periwinkle accent, excellent typography, subtle motion, consistent spacing and soft corners. Follow the design tokens and measurable requirements in `DESIGN_SYSTEM.md`. Do not copy competitor wordmarks, logos or pixel-identical UI.

## SEO and URLs
- User-task keywords live in route slugs, H1s and descriptive content, not necessarily the company name.
- Example (pattern, not a confirmed domain): `/pdf/merge/` with title `Merge PDF Files Privately | Kitolune`.
- Build canonical URLs only from an explicitly configured and verified public origin. No guessed `kitolune.*` address.
- Use `Kitolune` in Open Graph site name, organization schema only if accurate, sitemap/site-name metadata and UI.

## Brand clearance / launch gate
Before public launch, the owner must verify domain availability, obtain a domain they control, review relevant jurisdictional trademarks and product-name conflicts, and check major social handles. A preliminary search or absence of results does not establish clearance. Record the chosen domain, social handles, font license, and approved wordmark/logo assets in an ADR before release.

## Engineering acceptance
- Site header/footer, page metadata, legal placeholders and offline manifest use the approved brand without domain invention.
- Browser accessibility labels, manifest short_name/name, optional PWA install prompt and home-screen display are consistently branded.
- Generated content/marketing pages must not claim name ownership or trademark registration without documented evidence.

## Logo assets
Original PNGs and locally traced SVGs are in `apps/web/public/branding/`. Light/dark variants follow the site theme; collapsed navigation and favicon use the symbol alone. Icons include adaptive SVG, ICO, Apple 180px and PWA 192/512px PNGs. No external font or asset service is used.
