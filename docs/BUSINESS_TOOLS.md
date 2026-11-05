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

Sixteen local calculators share the string worker and registry form schema:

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

## Remaining required work

| Family | Required tools and behavior | State |
| --- | --- | --- |
| Business documents | Invoice, quote, receipt, bill, hourly invoice, purchase order, proforma invoice, credit note, packing slip, expense report | Remaining: shared structured editor/rendering; full fields, line items, currency, A4/Letter, discounts, shipping, notes/terms, multipage output and independent PDF checks |
| Existing shared calculations | Simple interest | Existing utility route; complete reference options and Business discovery still need audit |
| Marketing | UTM builder | Existing developer route; full reference fields and Business discovery still need audit |
| Codes | QR generator, vCard QR, barcode generator | Remaining: inspect all modes, audited encoder and independent decode tests, output/style/format options |
| Signature extraction | Signature extractor | Remaining: image processing, background/transparency controls and decoded-output tests |
| GST Invoice | Supplier/buyer, GSTIN/PAN, invoice types, HSN/SAC, item tax split, bank/logo/signature, preview/PDF/templates | Remaining; format validation is not registration verification or a guarantee of legal compliance |
| POS Billing | Product catalogue/stock, cart, customer, discounts, payment details, held bills/history and thermal receipts | Remaining; persistence must be explicit opt-in, and finalizing a local bill must not pretend to process a payment |
| GST Filing Prep | Single/batch/annexure modes, attachment limits, labels, numbering, merge/split/compression, measured verification and ZIP export | Remaining; source portal-limit claims need authoritative validation or editable user-supplied limits |

This is 19 remaining feature audits/implementations, including the two inherited
shared tools. These are not redefined away by the 16 calculators. The simple
one-page `invoice-pdf` tool does not count as the full document editor: its
truncation/character support must be replaced or accurately gated before claiming
professional invoice parity. No reference document autosave behavior overrides
Kitolune's explicit local-save policy.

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
