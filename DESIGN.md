# Kitolune visual direction

Owner steering: the first airy landing-page pass was rejected. Use ihatepdf,
Hell Yeah PDF, Jellykit and Smallpdf as quality references. Keep M0 features and
privacy boundaries; do not copy branding, counts, unsupported tools or claims.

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

Use existing local Geist, original periwinkle/ink accents, warm neutral surfaces,
and a darker counterpart. Desktop rail is 224px; a real accessible navigation
dialog replaces it on small screens. Main type is larger than the rejected
pass: 16px explanatory copy, 15px navigation, 40px tool heading and a responsive
56–68px home heading. Keep secondary text readable at 13–14px.

Home is a tool workspace: concise introduction, direct file action and two
illustrated task tiles. Decorative paper shapes are original CSS artwork, not
fake document previews. Merge retains file ordering, real progress/cancel,
manual download and safe clearing. Preserve semantic controls, local processing,
registry statuses, noindex and keyboard/reduced-motion behavior.

No invented categories, fake history, usage numbers, uploads, cloud features,
new tool implementations, external fonts or new libraries. Physical devices and
the existing Studio/qpdf release gates remain outside this visual pass.
