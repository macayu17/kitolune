# Monetization options

Status: proposal for an owner decision. Nothing here is implemented. No ad tag,
analytics, billing or account has been added or activated.

**Recommendation:** add no monetization yet. Kitolune has no published pages, no
search data and no usage data, so any revenue estimate would be invented. Gather
evidence first, then test option C, then option A. Revisit option B only when
users ask for something that is truly worth paying for.

## What competitors show

Observed on 2026-11-06 from their own pages. Prices can differ by region and can
change.

| Competitor | Model | Observed |
| --- | --- | --- |
| [PDF24](https://tools.pdf24.org/en/merge-pdf) | Free, ad-funded | Says it is free "thanks to advertising" and shows advertisement blocks. Files are merged on its servers and deleted after one hour. |
| [Smallpdf](https://smallpdf.com/pricing) | Freemium | Free plan has limited downloads and a daily download limit on tools such as merge and split. The page showed Pro at $15.00 a month and Team at $12.00 a seat for 2 to 19 seats. It has a Yearly/Monthly switch, and the capture did not show which was selected. |
| [Sejda](https://www.sejda.com/en/upgrade) | Freemium | Free plan has page and hourly limits. A $5 week pass downgrades to free after 7 days. Annual shows $63 a year. The monthly price did not extract reliably, so check it before quoting. |

Takeaway: paid limits sit on usage volume and heavy features such as strong
compression, OCR and batch work. Those limits partly reflect server costs. Local
processing has low per-file cost, which supports a generous free tier and gives a
real difference from server-based tools.

## Option A: free tools with labeled ads or a direct sponsor

- **For:** no paywall, and competitors show this model is viable at scale.
- **Against:** ads add third-party requests to a product that sells privacy. The
  site currently makes no third-party requests, and the CSP blocks them. That is a
  strong, testable claim, and an ad network would end it. Ads earn little on low
  traffic, and they can hurt Core Web Vitals.
- **Requires:** approved publisher account, consent banner, Consent Mode defaults
  set before tags load, CSP changes, privacy page rewrite, fixed-size ad slots.
- **Rules that apply:** [AdSense placement policy](https://support.google.com/adsense/answer/1346295?hl=en)
  warns about ads near download and navigation buttons, because accidental clicks
  can draw a violation even when unintended. Google ads may only be labeled
  "Advertisements" or "Sponsored Links". Never place one near Merge, Download or a
  document preview.
- **Lower-risk version:** one direct sponsor shown as a first-party image and link.
  This adds no third-party script, so the no-tracking claim survives.

## Option B: paid power-user features

- **For:** matches user value, and leaves free tools intact.
- **Against:** no upgrade exists yet. The obvious paid features, OCR and strong
  compression, are not shipped in a state worth charging for. Batch runs and saved
  workflows are candidates only after demand is shown.
- **Requires:** an ADR. A frontend-only flag is not license enforcement, so real
  entitlements need a separate opt-in service, and that service must never receive
  documents. Also needs tax and invoicing review for launch markets, plus terms,
  refund and cancellation pages.
- Do not paywall basic merge. Do not degrade free output.

## Option C: donations, disclosed affiliates, B2B

- **For:** lowest risk, and can be added with no third-party script. A plain link
  to a donation page keeps the current privacy claims true.
- **Against:** usually small. Affiliate links must be relevant and disclosed.
- **B2B:** embedding or licensing is only worth exploring if a company asks.

## Comparison

| | A: ads | A: direct sponsor | B: paid features | C: donations |
| --- | --- | --- | --- | --- |
| Needs traffic first | Yes | Yes | Yes | Some |
| Keeps "no third-party requests" | No | Yes | Yes, if billing is off tool pages | Yes |
| Needs consent work | Yes | No | Depends on vendor | No |
| Needs new architecture | No | No | Yes, with ADR | No |
| Engineering effort | Medium | Low | High | Low |

## Measuring without collecting documents

No analytics is installed, and adding it needs your approval of a vendor and
privacy wording. Until then, Search Console and Bing cover search demand.

If approved later, send only aggregate events: landing view, tool started, success
or failure category, repeat use. Never send filenames, contents, hashes or
extracted text. Keep the test that fails when document markers leave the browser.

## 90-day experiment plan

These are experiments, not earnings forecasts. Replace each "decide" with real
numbers from that period.

| Days | Experiment | Evidence | Decide |
| --- | --- | --- | --- |
| 1 to 30 | Release a small tool set and collect search data | Search Console impressions, clicks, queries | Which intents are real |
| 31 to 60 | Add a plain "Support Kitolune" link, if you approve a provider | Referrals and donations from your provider dashboard | Whether people value it enough to pay |
| 61 to 90 | Add a "Tell us what you need" link, once a contact route exists | Count and type of requests | Whether any request justifies an option B ADR |

Do not model revenue until there is at least one full month of real traffic. Any
later scenario must label RPM, conversion and ARPU as assumptions and show a range.

## Decisions for you

1. Stay unmonetized through the first release? Recommended: yes.
2. Should "no third-party requests" be a permanent product promise? If yes, network
   ads are ruled out, and that should go in the ADR log.
3. Which donation provider, if any, and under which legal entity?
