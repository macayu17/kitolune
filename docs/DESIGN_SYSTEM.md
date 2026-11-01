# UI/UX Design System — Calm, Fast, Minimal

## Product identity
The product is **Kitolune**. Use the wordmark `Kitolune` in visible UI, titles, and accessible names; use consistent casing. Visual identity is an original calm/minimal toolkit rather than a PDF-only brand. The tagline `Your private digital toolkit.` is provisional and must not displace functional SEO descriptions. See `BRAND_IDENTITY.md`.

## Design intent
Quiet professional tool, not a crowded SaaS template. The first two interactions should communicate trust and simplicity. Think high-density desktop workbench, but generous whitespace and comfortable mobile controls. Avoid heavy glassmorphism, neon gradients, 3D hero graphics, fireworks and distracting motion. Design original—not a pixel copy of Linear/Raycast/competitors.

## Visual tokens (starting hypotheses; validate contrast)
```css
/* semantic tokens; dark follows system or explicit selection */
:root { --page:#F7F8FA; --surface:#FFFFFF; --surface-2:#F0F2F6; --text:#222733; --text-muted:#667080; --border:#DDE1E7; --accent:#687DB5; --success:#28765A; --danger:#C34B54; --radius:12px; }
[data-theme='dark'] { --page:#111319; --surface:#1B1E25; --surface-2:#252932; --text:#EDEFF5; --text-muted:#A4AAB8; --border:#343946; --accent:#9AABDB; --success:#6CC69D; --danger:#E58E97; }
```
Use semantic tokens, not raw hex in components. Contrast requirement WCAG 2.2 AA for text and controls; adjust proposed colors as needed. Owner-directed typography (ADR 021): locally bundled Paper Mono for the interface and Doto for display headings/wordmark, matching the portfolio. Preserve their SIL OFL notices. Keep file names, controls and explanatory text in Paper Mono; reserve dotted Doto lettering for large display text. Sizes must remain readable and reflow at mobile widths. Crisp icons 16–20 px, no oversized icon forests.

## Information architecture
Desktop: understated collapsible left nav (Home, PDF, Images, Developer, Data, All Tools, Workflows, Favorites, Offline), compact sticky top bar (search, theme, offline state). Mobile: narrow header and bottom/flyout navigation, full-width file picker, gestures supplemented with visible controls. Core tools must be accessible without signing in.

## Homepage
Hero with simple one-line message and universal file drop/search. Show 6–8 primary tools; recently used tool IDs only if user opts to record that local preference. Feature categories below. Do not display 500 cards above fold. Privacy statement links to audit page; tool counts derived from *released* registry only.

## Tool page
H1, short plain-language description, prominent functional drop zone; options/preview/results in a shallow two-column desktop layout, vertical mobile layout. Intentional empty-state illustrations should be minimal SVG and not block paint. Show offline status of this particular tool. File picker uses clear MIME + signature validation and helpful errors. Use skeleton only when content genuinely loads, not for an instantaneous local function.

## PDF Studio
App-style three-pane arrangement: left thumbnails/bookmarks (collapsible), center virtualized pages (fit width/page, zoom, pan, search), right contextual tool controls (collapsed by default). Stable header with filename/status/undo/export; toolbar grouped by task (View, Annotate, Pages, Forms, Sign, Redact). Keyboard shortcuts and focused tool hints. Reduced mobile tool set with overflow—not microscopic desktop toolbar.

## Motion spec
Hover 100–150ms; popover 120–180ms; modal 180–220ms; avoid page-route transitions that delay interaction. Primarily CSS opacity/transform; no arbitrary smooth-scroll intercept for PDF pages; virtualized rendering and pointer-responsive drag operations take precedence. Honor `prefers-reduced-motion` globally. Loading/processing always communicates real state, not fake timer progress. Target 60fps on midrange hardware for common UI, not guaranteed at all file sizes.

## Empty, error and edge states
No file; unsupported MIME; encrypted PDF; scanned PDF with no text layer; worker OOM; pack not downloaded; network offline; quota full; file changed mid-job; lost browser storage; corrupt PDF; failed export. Every state offers a safe action (retry, clear, install pack, save existing result, learn more) and never erases source.

## Component inventory
Button, icon-button, input, select, segmented control, dialog, tooltip, toast, file-drop zone, file-list, page-tile, page-thumbnail, zoom bar, progress row, mini offline-pack card, result/preview, tool-card, format badge, disclosure accordion, keyboard hint, banner, comparison slider, search command palette, accessible drag handle, error boundary, screen-reader status announcer.

## Responsive & accessibility
360/390/768/1024/1440 px baselines; 44x44 touch target where feasible; high-contrast focus ring, no hover-only affordances, screen reader alerts with `aria-live`, visible labels and alt texts, correct HTML headings, focus restore on dialog close, tab traversal through page thumbnails. OS dark mode and PDF preview mode are separate. Test zoom 200% and large text.

## UX acceptance evidence
Screen captures of desktop and mobile, Lighthouse field/lab audits, keyboard walkthrough, forced-colors/dark/light checks, empty/error states and actual worker cancel behavior. No design is done until real documents pass through it.
