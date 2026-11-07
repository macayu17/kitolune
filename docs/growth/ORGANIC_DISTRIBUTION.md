# Organic distribution plan

Status: plan only. Nothing has been posted, submitted or sent. Day 1 is the day
you approve and deploy the first indexable release.

Rules throughout: disclose that you built Kitolune, follow each community's rules,
post only where the tool truly helps, and never buy links or engagement. Do not
claim rankings, user counts or benchmarks you have not measured.

**Labels:** `owner action`, `Codex can implement`, `requires external access`.
"Codex can implement" means any coding agent working in this repository.

## What is worth linking to

Kitolune's best asset is a claim people can check: many PDF sites process files on
a server, and PDF24 says so on its [merge page](https://tools.pdf24.org/en/merge-pdf).
Kitolune can show a browser network log with no document leaving the device. Several
small sites make the same claim, so proof matters more than the claim itself.

Assets to build, in order:

1. A reproducible "check it yourself" walkthrough with real screenshots.
2. A cross-browser merge benchmark with published fixtures and method.
3. A browser compatibility chart, built from real test runs.
4. Sample PDFs with no sensitive data, usable by other developers.

## Before day 1

| Action | Label |
| --- | --- |
| Choose the canonical host and set `NEXT_PUBLIC_SITE_URL` | owner action |
| Approve the first release set (see `docs/seo/TECHNICAL_SEO_IMPLEMENTATION.md`) | owner action |
| Decide what public name and contact go on an About page | owner action |
| Add About and Contact pages from those facts | Codex can implement |
| Add a public changelog from real releases | Done: `/changelog/` |
| Capture real screenshots for the released tools | Started: Merge, Split, JSON formatter |

## Days 1 to 30: be found and be correct

| Action | Label |
| --- | --- |
| Verify Search Console and Bing, submit the sitemap | requires external access |
| Inspect released URLs and fix any canonical or indexing mismatch | owner action |
| Publish the "check it yourself" walkthrough | Codex can implement |
| Share the walkthrough with a small group of real users and record what breaks | owner action |
| Fix what those users report before any public launch | Codex can implement |

## Days 31 to 60: earn attention

| Action | Label |
| --- | --- |
| Publish the merge benchmark, with method and fixtures | Codex can implement |
| Post a technical write-up on a developer community, if its rules allow | owner action |
| Show HN only when the release is stable, framed around the technical approach | owner action |
| Answer existing questions where the tool truly fits, with disclosure | owner action |
| Check whether any open source libraries accept "used by" or example listings | owner action |
| Review queries and pages after 4 to 8 weeks of data | owner action |

## Days 61 to 90: expand from evidence

| Action | Label |
| --- | --- |
| Add tools to the release set where Search Console shows real demand | Codex can implement |
| Launch on Product Hunt if there is enough product to show | owner action |
| Submit to relevant directories and privacy-tool lists where it belongs | owner action |
| Offer a replacement for clearly broken or outdated resources, politely | owner action |
| Rewrite titles and descriptions on pages with impressions but few clicks | Codex can implement |

## Signature demo

"Turn off your Wi-Fi and merge a PDF" is the brand's strongest proof. Record it as a
short unedited screen capture showing the connection going off and the merged file
opening. Use it on launch posts (owner action). Do not edit or simulate it.

## Monthly scorecard

Copy this table each month. Leave a cell blank when the data is missing. Do not
estimate.

| Metric | Source | Value |
| --- | --- | --- |
| Indexed URLs | Search Console | |
| Organic impressions, clicks, CTR | Search Console | |
| Top pages and queries | Search Console | |
| Field LCP, INP, CLS at p75 | Search Console, if data exists | |
| Referring domains worth keeping | Search Console Links | |
| Repeat use and conversion | Only if analytics is approved | |
| Revenue by source | Only if monetization is approved | |
| Releases and page changes this month | Git history | |
