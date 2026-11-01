# M0 portfolio typography and navigation revision

Milestone: **M0 only**. Owner feedback requested the portfolio's fonts and a
stronger visual direction, then specifically rejected the navbar/sidebar and
asked for component-library research. This revision covers those requests.

## Changes

Current portfolio source (`F:/Portfolio/src/index.css`) identifies Paper Mono
as the interface font and Doto as the dotted display font. The old portfolio
variable names `--font-geist` and `--font-jetbrains` both resolve to Paper Mono.
Unmodified variable WOFF2 files and their SIL OFL notices are copied into
`apps/web/src/fonts`. `next/font/local` bundles and preloads them. Doto is reserved
for the display line and typographic wordmark; file names and controls use
Paper Mono. No external font service is used.

The homepage now pairs its headline with a framed file action, stronger ink
rules, warm paper surfaces, tighter corners and offset shadows. Merge preserves
its working file validation, ordering, progress/cancel and manual download flow.

Navigation references were researched with actual screenshots and source
registry inspection: [Aceternity sidebar](https://ui.aceternity.com/components/sidebar),
[shadcn sidebar blocks](https://ui.shadcn.com/blocks/sidebar) and
[Origin UI navbars](https://coss.com/origin/navbar). See DESIGN.md for exact source
URLs and adaptations. Existing components now provide a compact expandable
desktop rail and inset top bar with brand, current page, search and theme.
Expanded navigation reserves content space instead of covering the heading.
Mobile retains Radix's focus-trapped drawer. MIT notices are retained and
included in the generated public notice; no new runtime library is installed.

## Verification and measurements

The initial typography/layout run passed 68 unit tests, 53 Chrome/WebKit browser
checks with 7 WebKit service-worker skips, and 17 focused Edge checks. This
precedes the navigation revision; raw files use the `portfolio-type-` prefix.

Font payloads total **58,640 bytes** before bundling: Paper Mono 53,276; Doto 5,364.
The font-only export was 8,285,152 bytes versus 8,359,541 before this revision.
Final navigation measurements and browser results are recorded separately below.
PDF engine/worker assets and registry statuses are unchanged. No new process
memory benchmark or renderer/qpdf comparison is claimed for this UI change.

Final validation:

- Lint, strict workspace type checks, root test type checks, formatting, 68 unit
  tests and production static build passed.
- Chrome + Windows Playwright WebKit: **55 passed, 7 skipped, 0 failures**, no
  retries. All seven skips are the existing WebKit service-worker limitation.
  Raw report: `portfolio-nav-e2e.json`.
- Edge route/merge/design checks: **18 passed**, no retries.
  Raw report: `portfolio-nav-edge.json`.
- Keyboard expansion/collapse, heading clearance, active route, mobile drawer
  focus restoration, theme, search, loaded font faces, Axe, merge/download, input
  errors, cancellation, privacy interception, offline fonts/merge and cache
  recovery passed on their measured browser paths.
- Export audit and local Workers routing/CSP checks passed. Six unique titles,
  no placeholder routes, largest asset 4,646,932 bytes. Generated historical
  baseline reports were restored; current evidence has a separate prefix.

Final export: **8,264,685 bytes**, 69 files, **94,856 bytes smaller** than the
previous committed visual pass. Initial JavaScript gzip asset sums: home 195,142
bytes (+403), merge 232,228 (+354). These are route asset sums, not network transfer
measurements. Merge worker remains 436,184 bytes; Studio pack 5,026,014 bytes.
See `portfolio-nav-export.json`. `portfolio-fonts.json` records font source
paths, lengths, SHA-256 and verified unmodified copies.

Lighthouse 13.6.0, one localhost desktop lab run per route: home and merge scored
**100 performance / 100 accessibility / 100 best practices**, with no run
warnings. LCP was approximately 0.45s / 0.63s, TBT 34ms / 8ms and CLS 0 / 0.0004.
SEO was 63 because M0 intentionally retains noindex. JavaScript/render-blocking
audit suggestions remain; these are local lab results, not field performance or
complete accessibility certification. Error reporting was explicitly disabled.
Summary: `portfolio-nav-lighthouse.json`.

Real Chrome captures use synthetic PDFs, DPR 1, desktop 1440×1000 and mobile
390×844 viewports. Full-page image height can exceed the viewport; drawer
captures use the visible viewport. Capture metadata and final evidence use the
`portfolio-nav-` prefix in `benchmarks/results/2026-11-01/`. Screenshot artifacts
are ignored under `screenshots/portfolio-nav/`; no compositing or image editing.
Responsive overflow is checked at 360/390/768/1024/1440px. The desktop keyboard
test also checks expansion, Escape/focus, route indication and heading clearance.
Font tests inspect actual loaded faces, including after a disconnected reload.

Preview: `pnpm exec wrangler dev --ip 127.0.0.1 --port 4186 --log-level error`,
Node 24, `WRANGLER_SEND_METRICS=false`. Home: <http://127.0.0.1:4186/>;
merge: <http://127.0.0.1:4186/pdf/merge/>. Restart after rebuilding to reload CSP.

## Privacy, registry and remaining gates

No input bytes, names or text are uploaded. Fonts, licenses, CSS and application
code are same-origin static assets in the integrity-checked offline shell.
Processing workers, outbound restrictions, CSP, manual save and ephemeral file
handling remain intact. No tools, accounts or document persistence were added.
Registry labels remain Merge implemented / Studio spike; ADRs 021 and 022 record
the font provenance and navigation decision.

Real Safari/Android/iOS coverage, Firefox compositor startup, intermittent Studio
rendering, broader PDF fidelity, 19 dependency notice entries and qpdf source
reproducibility remain open M0 release gates. See M0_STABILIZATION.md and
M0_REPORT.md. No M1 implementation, remote push or deployment is included.

Next action: owner reviews this local visual revision. Further work remains
inside the existing M0 technical gates.
