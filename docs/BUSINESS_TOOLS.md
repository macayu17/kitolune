# Business tools — full reference scope

Owner instruction, 2026-11-05: implement the business tools from Hell Yeah PDF,
Jellykit and ihatepdf.cv, including their actual options and output workflows.
Adding names, cards or Coming soon routes does not complete this request.

The current target inventory has 35 distinct capabilities: 32 from
[Jellykit Business](https://jellykit.site/business/), plus GST Invoice, POS Billing
and GST Filing Prep shared by [Hell Yeah PDF Business](https://hellyeahpdf.vercel.app/tools/business)
and [ihatepdf.cv](https://www.ihatepdf.cv/). The catalogues were checked on
2026-11-05. `data/business-reference-inventory.json` preserves every target and
source URL; `data/business-reference-controls.json` preserves initial form-control
observations. Initial controls and source marketing claims are not output tests.

## Current implemented batch

Sixteen pricing/finance calculators share the string worker and registry form schema:

- Profit margin, markup, break-even and revenue projection
- Commission, salary and freelance-rate calculation
- ROI, ROAS, conversion rate, CTR, CPM and CPC
- VAT/sales-tax add/remove, mortgage amortization and amount in words

`packages/processing-core/src/business-math.ts` uses fixed-point integer money
for decimal inputs and cent rounding. Projection totals preserve rational
precision until display and include the current month in the selected period.
Mortgage payments use the standard fixed-rate end-of-month
[PMT formula](https://support.microsoft.com/en-US/Excel/pmt-function), followed by
cent-rounded monthly interest, optional extra payments and a final settling
payment. The schedule is displayed and downloadable as CSV. Annualized ROI uses
floating-point logarithms; it is not an IRR. Financial fees, variable rates and
jurisdiction-specific tax determination are excluded and stated in each tool.

Margin and markup use different denominators; see
[Shopify's explanation](https://www.shopify.com/blog/markup-vs-margin-whats-the-difference).
Conversion counts may exceed visitor counts because repeat events are allowed;
this behavior is consistent with [Google's conversion-rate definition](https://support.google.com/google-ads/answer/2684489).
The conversion rate is not a count of unique converting people.

Amount in words supports number and cheque modes, six currencies, international
and Indian numbering, optional British “and”, signed values and explicit decimal
limits. Yen does not silently discard fractional input. Currency selection
changes wording, not exchange rates.

Tool pages have grouped inputs, result cards, preserved inputs and explicit
report downloads. Input changes clear results and revoke report/CSV URLs. The
existing worker cancellation and network lockdown remain in place. Each new
tool has its own generated raster illustration, optimized to WebP and linked in
the artwork manifest. The original generated PNGs are retained outside the repo;
the actual referenced WebP assets are bundled locally.

### Campaign links and simple interest

The Business section also includes a seven-field UTM builder and an expanded
simple-interest calculator. UTM was previously only a planned catalogue row,
not a working developer tool. It now has a static `/business/utm-builder/` route,
its own generated WebP, explicit copy/download, HTTP(S) validation and six named
campaign parameters. Duplicate values of those campaign keys are replaced;
empty optional fields remove their corresponding old values. Other query values
and fragments survive URL normalization. The tool never visits the link.
Parameter naming follows [Google Analytics documentation](https://support.google.com/analytics/answer/10917952).

Simple interest remains at `/utilities/simple-interest/` to preserve existing
links and now appears in Business discovery. It reports total amount, interest
and yearly interest, with years/months/days, a stated 365-day year, nonnegative
inputs and fixed-point cent rounding. This is not compounding or a simulation
of repayments, lender fees or tax. Both reuse the network-disabled string worker;
inputs are not saved. Limits and validation apply inside the worker as well as UI.

Unit coverage: `tests/business-links-interest.test.ts`; browser evidence:
`e2e/business-links-interest.spec.ts`. The initial browser run caught an ambiguous
error locator that also matched Next's route announcer; the assertion is now
scoped to the actual tool panel. No application assertion was removed.

## Document designer checkpoint

Ten dedicated document designers now share a structured editor and local PDF
worker: invoice, quote, receipt, bill, hourly invoice, purchase order, proforma,
credit note, packing slip and expense report. They include fields and line items,
three templates, two standard PDF fonts, A4/Letter, 16 currencies, explicit JSON
projects, native print and multi-page PDF export. The legacy invoice URL opens
the same designer; its old text truncation has been removed. See
[BUSINESS_DOCUMENTS](BUSINESS_DOCUMENTS.md) for exact accounting rules, controls,
privacy boundaries, tests and character/browser limits.

The final Chromium/Windows WebKit run passes ten cases in
`.bench/business-documents-release/`, including actual PDF/project contents,
editing, light/dark Axe, mobile bounds, offline, 200-item cancellation/retry and
sidebar bounds. Independent PDF.js extraction checks all document types and
long output; the ten unique new WebPs total 151,584 bytes. No runtime dependency
was added. Core shell: 39,840,681 bytes; shared merge/string pack: 631,457 bytes;
export: 2,458 files / 107,893,665 bytes. These are build sizes, not peak memory.

## Business capability checkpoint

| Family | Required tools and behavior | State |
| --- | --- | --- |
| Codes | QR generator, vCard QR, barcode generator | Implemented/noindex; independent SVG/PNG decoding, styles, privacy/offline and two-browser checks. See BUSINESS_CODES. |
| Signature extraction | Signature extractor | Implemented/noindex; background controls, exact PNG/alpha tests, privacy/offline and two-browser checks. See SIGNATURE_EXTRACTION. |
| Quantity documents | Delivery note and dated timesheet | Implemented/noindex; receiver acknowledgment, exact hours, no monetary columns, JSON/PDF/print and independent output tests. See BUSINESS_DOCUMENTS. |
| GST Invoice | Supplier/buyer, GSTIN/PAN, invoice types, HSN/SAC, item tax split, bank/logo/signature, preview/PDF/templates | Remaining; format validation is not registration verification or a guarantee of legal compliance |
| POS Billing | Product catalogue/stock, cart, customer, discounts, payment details, held bills/history and thermal receipts | Remaining; persistence must be explicit opt-in, and finalizing a local bill must not pretend to process a payment |
| GST Filing Prep | Single/batch/annexure modes, attachment limits, labels, numbering, merge/split/compression, measured verification and ZIP export | Remaining; source portal-limit claims need authoritative validation or editable user-supplied limits |

Three reference capabilities remain. Of five owner-backlog tools, delivery notes
and timesheets plus tax split are implemented; attendance sheet and business card
remain. Across the reference union and owner backlog there are 40 named targets:
35 implemented and five open. No reference autosave behavior overrides explicit
local-save consent.

### Local code generators

QR, Contact QR and Barcode use a dedicated network-disabled worker with the
audited bwip-js generic distribution. The unused separately licensed OCR-A font
is excluded from the shipped bundle. Eight QR content types, four error-correction
levels, rounded modules, quiet zones, colors and five barcode formats have local
SVG/PNG exports. Separate ZXing decoding checks the actual generated outputs;
no redirect/tracking service or content persistence is involved. See
BUSINESS_CODES for tests, exact limits and font provenance. Each has its own WebP
illustration; the three files total 37,692 bytes.

## Verification and release boundaries

`data/business-calculator-cases.json` contains synthetic, independently specified
expected reports shared by unit/browser tests. Mortgage fixtures include a
separate Decimal-derived 12-payment schedule and accounting checks. Unit tests
cover every calculator, missing input, invalid denominators, amount/rate limits,
zero/loss cases, salary directions, tax inclusion, currency precision and Indian/
British wording. `e2e/business-tools.spec.ts` covers real worker calculations,
TXT/CSV downloads, preserved inputs, stale-result cleanup, no private-input
network/persistence, responsive forms, Axe, sidebar bounds/order and offline use.

Registry status remains implemented/noindex for the new calculators, not released.
The historical 496-entry verification ledger still has a different scope from
the newer live inventory. No blanket all-tools or financial-compliance claim is
made. Physical devices, real Safari, Firefox and full peak-memory profiling remain
open. The rest of the product, including remaining AI tools, is still unfinished.

Verification outcomes | The final current-build browser batch passes 16 cases
in Chromium and Windows WebKit: all calculator outputs/downloads/cleanup,
responsive light/dark Axe checks, both offline runs, sidebar bounds and four
preference/theme regressions per browser. The separate navigation-only batch
passes two additional cases at 1440/1024 widths. Unit tests pass 386 cases across
43 files. Strict typechecking, ESLint, static build/export and the registry ledger
checks pass. Screenshots and traces: `.bench/business-release-final/`; illustration
review: `.bench/business-artwork-review.png`.

Theme correction | The audit reproduced a stale body palette in WebKit after
navigation: the root had dark tokens while the body/panel retained light tokens.
Palette declarations now cover root and body together, with the same centralized
color values for explicit and system modes. A synchronous saved theme takes
precedence over older IndexedDB data; IndexedDB remains a legacy fallback when
no valid local preference exists. Selection is saved before the asynchronous
view-transition callback, so immediate navigation preserves it. Preference
reset still clears both stores. Wave animation and reduced-motion behavior are
retained; no accessibility assertion was disabled.

Performance/size measurements | Export: 2,356 files / 103,772,671 bytes. Core shell:
37,480,469 bytes; shared merge/string pack: 618,173 bytes; string worker: 67,866
bytes. PDF Studio and optional AI packs remain 5,026,988 and 39,434,449 bytes.
The 16 new WebP illustrations total 196,002 bytes (8,364–16,910 bytes each). No
runtime dependency was added. Peak-memory and physical-device latency remain
unmeasured. These figures describe this build, not full catalogue verification.

Campaign/interest slice verification | Full unit suite: 409 passed across 44
files; focused final calculation/artwork regression: 87 passed. Strict TypeScript
and full ESLint passed. Chromium and Windows WebKit both passed the two-tool
worker/output, required-field, privacy, mobile Axe and cold-offline test; sidebar
order and badge-bound tests also passed in both browsers. Screenshots/traces:
`.bench/business-links-interest-final/`; the final layout rerun also passes both
browsers in `.bench/business-links-interest-layout-final/`.
No private-marker URL was visited or stored in preferences. Export: 2,365 files / 104,106,134 bytes; core shell: 37,665,703 bytes;
shared merge/string pack: 619,715 bytes. The UTM illustration
is 11,978 bytes; the shared string worker is 69,408 bytes. No dependency was added.
Physical devices, Firefox, real Safari, peak memory and the remaining 17 business
capabilities are still open. This is implemented/noindex, not a release claim.


### Generic tax allocation - 2026-11-06

`/business/tax-split/` reuses the network-disabled string worker and calculator
form/result cards. It separates included or added tax and allocates the tax
between two distinct user-named components. Amounts use two decimal places;
rates/shares accept four. Included net rounds first; tax is the remainder.
Component A rounds half away from zero and B receives the remaining tax, so
there is no lost or created minor unit. Names are plain text, up to 40 characters
without colons/control characters; they stay ephemeral. Copy/TXT download is
explicit. This is generic allocation, not statutory GST determination or advice.
No tax jurisdiction, rate table, exchange rate or network lookup is inferred.

The 20 dedicated unit cases cover fractional and boundary shares, odd cents,
zero and large amounts, malformed inputs and real string-tool dispatch. Full
unit suite: 541 cases across 49 files. TypeScript, ESLint, static export and the
historical registry check pass. The new illustration is 6,388 bytes; core shell
is 41,306,320 bytes, shared tools pack 905,233 bytes; export 2,523 files /
110,752,617 bytes. No dependency was added. Four browser cases pass in Chromium and Windows WebKit: output/download,
validation, privacy, light/dark mobile Axe and cold offline reload. Screenshots
were inspected in `.bench/tax-browser-settled/`. The test waits for native theme
transitions to finish before resizing; resizing mid-transition crashed Windows
WebKit. Physical devices and peak memory remain unverified.
