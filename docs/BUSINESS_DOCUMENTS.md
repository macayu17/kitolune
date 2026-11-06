# Business document designers

This implementation shares one structured editor and one local PDF worker
across invoice, quote, receipt, bill, hourly invoice, purchase order, proforma
invoice, credit note, packing slip, expense report, delivery note and timesheet.
It replaces the old
one-page invoice interface at `/pdf/invoice-pdf/` while preserving that URL.
The twelve dedicated routes live under `/business/`.

## Fields and output

Documents have editable parties, multiline addresses/contact details, document
number/date, applicable due/validity/delivery date, reference, receipt payment
method, quantity-column label, line items, notes and terms/payment details.
Expense and timesheet rows include dates. Packing slips and delivery notes omit
prices and show total quantity; timesheets show total hours.
Items can be added, duplicated, removed and reordered.

Sixteen currency choices match the observed reference editor controls. Currency
selection does not exchange money. Each line amount rounds half away from zero;
subtotal sums rounded lines. Percentage or fixed discount applies before tax.
Tax excludes shipping. JPY accepts whole-yen prices; other supported currencies
use two decimal places. These are editable calculations, not tax-compliance
certification. Credit notes show positive credit amounts; proformas are labeled
as preliminary estimates rather than tax invoices.

Three templates, two standard PDF fonts, editable accent color and A4/Letter
are supported. Live layout is explicitly an approximation; generated PDF pages
show the actual export where the browser supports the existing renderer. The
document preview requests a bounded 1,080-pixel edge; other page tools retain
their existing 720-pixel default. Fonts support Western European text. An
unsupported character produces an error without removing it from the draft.
PDF generation wraps long text, repeats item headers across pages and refuses
more than 100 output pages rather than truncating. Up to 200 items are allowed.

Print layout uses the browser's print engine and a named, document-only print
stylesheet. Editor controls are excluded even when the PDF page view is active.
Print-dialog paper settings are separate from the PDF export's selected size.
New document asks before replacing the current ephemeral draft.

## Persistence and boundaries

Nothing autosaves document content or metadata. Save project explicitly downloads
a version-1 JSON copy. Open project accepts a matching Kitolune document type,
valid UTF-8 JSON and at most 1 MiB. Unknown fields, unsupported versions, invalid
types, excess items/text, invalid colors and control characters are rejected;
invalid imports leave the current draft intact. Generated output is invalidated
and its object URL revoked when the draft changes. Cancellation and unmount
abort the existing worker job and release output URLs. Original project files
are never modified. Processing workers retain network lockdown.

## Reference evidence

`data/business-reference-controls.json` records the observed controls. The four
original full-DOM editor captures were supplemented on 2026-11-06 with bill,
hourly invoice, purchase order, proforma, packing slip and credit note. Reference
cache timestamps are retained; some public snapshots were cached on November 5.
Print/New, quantity labels, line-item controls, currency/paper choices, parties,
discount modes, shipping and notes/terms were inspected. Reference demos and
their automatic persistence were not copied into Kitolune's private drafts.

## Verification

- `packages/processing-core/src/business-documents.test.ts` checks accounting,
  all twelve kinds, project round trips, JPY, fractional quantities, input limits,
  unsupported fields and date validation.
- `packages/pdf-engine/src/business-document.test.ts` independently extracts
  PDF text with PDF.js, checks every kind and expected totals, all 200 row/end
  markers, long notes/terms, A4/Letter, both fonts, three templates, glyph errors,
  cancellation and legacy invoice text beyond the old 28-line/90-character cut.
- `e2e/business-documents.spec.ts` checks actual downloads and project contents,
  required/invalid/oversized input, reorder/duplicate/remove, design controls,
  stale output, light/dark Axe, mobile bounds, privacy markers, cold offline,
  200-item cancel/retry and Chromium print output.
- Ten unique generated WebP illustrations total 151,584 bytes. Source PNGs are
  retained outside the repository; the actual linked assets are bundled locally.

The original ten-designer browser run in `.bench/business-documents-release/` passed ten cases
across Chromium and Windows WebKit. It covers the ten-tool output loop, editing,
light/dark accessibility, responsive layout, cold offline, 200-item cancel/retry
and sidebar bounds in both browsers. Chromium also verifies native print output
and printing a different tool afterward. Screenshots were inspected, including
the WebKit dark-mode input controls and the actual Chromium PDF preview.
The full serial unit run passes 462 tests across 46 files. Strict TypeScript,
ESLint, static build/export and registry-ledger checks pass. Export size is
2,458 files / 107,893,665 bytes; the core shell is 39,840,681 bytes and the
shared merge/string pack is 631,457 bytes. No runtime dependency was added.
These tools remain implemented/noindex, not released.

## Delivery notes and timesheets

The owner-requested `/business/delivery-note/` and
`/business/timesheet-generator/` reuse the same editor, project schema, print
layout, PDF pagination and local worker. A shared quantity-only predicate governs
accounting, fields and output. Delivery notes include dispatch/delivery parties,
quantities, date/reference and an optional typed receiver acknowledgment. That
field is not a verified digital signature. Prices/tax/discount/shipping costs
are excluded from PDF and print output. Editable JSON projects retain their
source fields; use the PDF for a price-free document.

Timesheets record one person, client/organization, period start/end, task dates,
descriptions and decimal hours. Every entry needs a valid date within the period.
Daily recorded hours are limited to 24; totals use exact four-decimal quantities.
This is a manually entered timesheet, without payroll, overtime or labor-law
calculation. Existing hourly invoices still support aggregate monthly hours.

Both inherit 200 rows, three designs, two fonts, A4/Letter, explicit JSON
save/open and cancellation. They have distinct generated WebPs (21,570 bytes
together). No dependency or engine was added. Dates, description widths and
alignment now have proper quantity-only layouts; their previews omit currency.
The description alignment fix also applies to the existing expense table.

The expanded unit suite passes 521 cases across 48 files. Independent PDF.js
tests verify every dated row in a 200-entry multi-page timesheet, exact totals,
dates, omitted monetary columns and receiver text. The ten-case browser suite
passes all twelve designers' exports/project round trips and offline use,
existing invoice editing/styles/cancellation and the two new editing flows in
Chromium and Windows WebKit (`.bench/quantity-documents-browser/`). Strict
TypeScript and full ESLint pass. The final preview-alignment/invoice regression
passes four additional browser cases in `.bench/quantity-documents-release/`.
Screenshots were inspected. Export: 2,514 files / 110,398,843 bytes; core shell:
41,113,023 bytes; shared tools pack: 904,214 bytes. PDF Studio and local AI packs
are unchanged. Peak memory remains unmeasured. Release/platform limitations below apply.

## Known limitations

Windows WebKit in this environment exposes no `OffscreenCanvas`, independently
confirmed on a blank page. Live layout and PDF downloads work; page-image preview
is disabled with an explanation. Chromium renders the actual exported pages.
The installed Firefox build crashed while opening a blank page; this does not
prove or disprove the document tools' Firefox behavior. Physical phones, real
Safari, printer hardware, font coverage beyond the stated character set and
full peak-memory profiling remain unverified. No legal/GST filing guarantee is
made. GST/POS and the remaining business capabilities are separate unfinished
work, tracked in BUSINESS_TOOLS.
