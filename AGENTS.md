# AGENTS.md — Kitolune Codex Operating Instructions

The product name is **Kitolune**. This is a **public production product**. Follow `docs/BRAND_IDENTITY.md` for naming; never invent a domain or claim trademark clearance. Priority order: **privacy / document correctness / user safety > reliability > performance > usability & accessibility > SEO > feature count**. Never trade private content for convenience.

## Before every coding session
1. Read `README.md`, this file, `docs/CODEX_START_HERE.md`, and relevant domain docs.
2. Check `docs/ADR_LOG.md` and `docs/ROADMAP.md` for decisions and active milestone.
3. Inspect existing repository and versions; do not overwrite owner changes, generate conflicting scaffolds, or guess package APIs.
4. State concise plan and file-level impact, then implement one bounded slice. If implementation of a dependency is uncertain, make a spike/proof, record evidence, and stop at the gate.
5. When done, run verification; report commands, outcomes, limitations, and follow-up tasks; update registry and docs.

## Invariants (MUST)
- Private input files, plaintext passwords, extracted text, OCR output and document embeddings **never leave the browser** during core processing. Never use server upload or analytics payload for them. Block network access from processing workers unless fetching explicitly permitted, integrity-checked static engine packs.
- Browser-visible tool executions are local. No hidden AI API, remote font, runtime untrusted CDN, or telemetry of filenames/text/contents. Exceptions require approved ADR, explicit consent and prominent online-only labeling.
- Server/build code must not import browser-only WASM APIs at module evaluation time. Use client boundaries, dynamic imports, worker loaders and feature detection.
- All routes intended for indexing produce nonempty static HTML with unique metadata and a working tool. Dynamic tool slugs must be enumerated using `generateStaticParams` or dedicated static routes. No client-only content shell used as a substitute for SEO.
- The production build must support static export (`output: 'export'`), no runtime Node server, no Server Actions, no dynamic request/cookie-dependent route behavior, no default Next image optimization service.
- Shipping code must be free of warnings, hardcoded credentials, hidden paywalls, fake counts or test-only shortcuts.
- Keep expensive operations in Web Workers; support cancel and cleanup. Use bounded concurrency, on-demand engine loading and release object URLs/buffers.
- Validate file signatures, input limits (based on tested browser memory), and PDF structure; show useful errors without leaking file data.
- Security-sensitive features (secure redaction, encryption, remove metadata) default to *not shipped* until independent verification confirms output behavior.
- Preserve the original file. User chooses Save/Download; operations are undoable when feasible, with clear confirmation for destructive export.
- Default persistence: preferences allowed; documents and their metadata are ephemeral unless explicit local Save Workspace opt-in.
- Respect `prefers-reduced-motion`, keyboard controls, focus, color contrast, screen-reader support and touch targets.
- All tool code uses the registry schema; no copied one-off engine initialization across pages.

## Build constraints
- Package manager: `pnpm` with lockfile committed; strict TypeScript, ESLint and formatting; choose currently maintained stable package versions **at implementation time**, pin exact versions after verification; avoid setting unverifiable version numbers in docs.
- Tests: Vitest for unit/integration, Playwright for browser/PWA/offline, Axe or equivalent for accessibility, independent PDF tools for output verification. Keep representative fixtures, no real private data.
- Browser test matrix: current Chrome/Edge/Firefox/Safari desktop, Android Chrome and iOS Safari; document limitations per device.
- Do not choose a second PDF engine simply to work around an integration issue without benchmark data and ADR. One renderer is preferred unless justified.
- Avoid custom cryptography. Use mature tools and Web Crypto only for suitable general-purpose operations; document formats require standards-compliant libraries.
- Licenses and transitive dependencies must be reviewed before adoption, particularly AGPL/GPL and paid SDKs.
- Dark UI theme is separate from dark PDF *preview*. Neither is a permanent dark PDF export.

## Definition of Done for every tool
- Registry row says `implemented` and specifies accurate offline/support labels; route outputs HTML and includes accessible interface.
- Handles good, empty, corrupt, large, encrypted (where applicable), and cancellation cases.
- Privacy network-intercept test; accurate text/visual/output tests; unit/integration tests; mobile/keyboard verification.
- No other tool regresses; bundle and memory effects measured; full offline behavior tested if advertised.
- User-facing description states limitations; SEO indexing only after working and useful.

## Decision escalation
If an invariant cannot be satisfied, STOP the feature, document the trade-off in ADR, and ask project owner to choose. Do not silently widen scope or publish unsafe partial functionality. For noncritical ambiguity, choose the least risky reversible implementation and log the decision.

## Session report format
`Milestone | Changes | Tests run + outcomes | Performance/size measurements | Privacy audit | Known limitations | Registry/ADR updates | Next action`

## First action
Follow `docs/CODEX_START_HERE.md` exactly. **Do not begin implementing 500 tools in parallel.**
