# Kitolune visual direction

Owner steering: the first airy landing-page pass was rejected. Use ihatepdf,
Hell Yeah PDF, Jellykit and Smallpdf as quality references. Keep M0 features and
privacy boundaries; do not copy branding, counts, unsupported tools or claims.

Further owner feedback rejected the subsequent Geist workspace as too plain.
Use the owner's portfolio fonts: Paper Mono for the interface, Doto for display
type. These are verified against the current source in `F:/Portfolio`, not
inferred from the old CSS variable names (both `--font-geist` and
`--font-jetbrains` there resolve to Paper Mono).

## Inspected live references

Firecrawl screenshot and branding captures inspected at desktop 1920×1080.
Local reference captures: `.bench/references/` (not shipped or committed).

| Source                                   | Observed pattern                                                          | Kitolune application                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| https://www.ihatepdf.cv/                 | Persistent left navigation, warm neutral workspace, strong task catalogue | Compact functional rail, clear active route                                       |
| https://hellyeahpdf.vercel.app/dashboard | Strong headline, illustrated task tiles, varied tile emphasis             | Original lightweight paper illustrations and meaningful primary tool emphasis     |
| https://jellykit.site/                   | Large typography, decisive contrast and colored file action               | Readable type, a confident tinted picker; avoid copying its yellow/black identity |
| https://smallpdf.com/                    | Readable hierarchy and visually distinguished tool actions                | Clear labels and one primary action per state                                     |
| https://smallpdf.com/merge-pdf           | Large colored upload canvas and obvious file action                       | Merge canvas with generous picker, adjacent output controls                       |
| https://www.ihatepdf.cv/merge-pdf        | Workspace navigation persists into tool pages                             | Same shell on home and merge                                                      |
| https://www.ilovepdf.com/                | Scannable task tiles with short descriptions                              | Only working merge and experimental viewer tiles                                  |
| https://www.sejda.com/                   | Task-first tool navigation and short action descriptions                  | Functional copy rather than decorative feature claims                             |

Measured reference values include ihatepdf's 48px heading / 15.5px body and
Smallpdf's merge-page 42px heading / 18px body. Branding extraction is automated
evidence; layout observations above also use actual screenshot pixels. Reference
typography, logos, illustrations and color identities are not imported.

## Implementation choices

Use local Paper Mono variable (100–800) for the interface and Doto variable
(100–900) for the display line and typographic wordmark. Keep Doto out of file
names and processing controls. Both fonts are copied unmodified with SIL OFL
notices and bundled through `next/font/local`; no runtime font provider.
Use stronger ink rules, warm paper surfaces, periwinkle actions, tighter corners
and small offset shadows. The desktop rail is 64px, expandable to 224px; accessible mobile navigation
and theme controls remain. Typographic sizes are responsive and verified at
360/390/768/1024/1440px; monospaced file names can wrap safely.

Home is an asymmetric workspace: display typography and concise introduction
beside a framed file action, followed by two illustrated task tiles. Decorative
paper shapes are original CSS artwork, not fake document previews. Merge retains
file ordering, real progress/cancel,
manual download and safe clearing. Preserve semantic controls, local processing,
registry statuses, noindex and keyboard/reduced-motion behavior.

No invented categories, fake history, usage numbers, uploads, cloud features,
new tool implementations, external fonts or new libraries. Physical devices and
the existing Studio/qpdf release gates remain outside this visual pass.

## Navigation component references

Owner steering also rejected the full-height sidebar and wide search toolbar.
Inspected actual screenshots and source registries on 2026-11-01:

- [Aceternity sidebar](https://ui.aceternity.com/components/sidebar): compact rail,
  expandable labels, separate mobile presentation. Adapt the compact layout;
  use explicit click/keyboard expansion rather than hover-only navigation.
- [shadcn sidebar blocks](https://ui.shadcn.com/blocks/sidebar), especially
  [sidebar-08 source](https://ui.shadcn.com/r/styles/new-york-v4/sidebar-08.json):
  separate navigation groups and inset content/header composition.
- [Origin UI navbar examples](https://coss.com/origin/navbar),
  [comp-580 source](https://coss.com/origin/r/comp-580.json): brand/current context
  on the left, compact search and controls on the right, mobile menu trigger.

Existing Radix Dialog supplies the mobile drawer and command palette. No remote
registry command is executed and no framework/provider is added. Source patterns
are adapted into the existing components; shadcn and Origin MIT notices are
retained in `apps/web/src/licenses` and the generated public notice. No sample
accounts, placeholder destinations or decorative notification counts are used.

## Motion and shared interaction

`apps/web/src/app/motion.css` loads last and holds the shared layer, so one rule
reaches every tool. Motion reports state and stays within 120 to 240ms on an
ease-out curve, with no bounce and no page-load sequences.

- The result moment is the signature: Download arrives with a single ring.
- Every keyframe starts from a state the element reaches without animation, so
  content is never hidden behind one. `prefers-reduced-motion` removes the
  decoration, and the theme wave stays scoped by `data-theme-wave`.
- Tool links are real page loads, so page crossfades use `@view-transition` with no
  router. Browsers without support navigate normally.
- One primary action per state. Once a result exists, Download leads and the run
  button steps back.
- The action bar sticks only when something can run, so an idle bar never covers a
  form. It releases at the end of the tool.
- Each set of radio options needs a visible label stating what it controls.
