# M0 embedded-font and form fidelity plan — 2026-11-02

Keep UI, runtime dependencies, renderer choice and registry statuses unchanged.
Generate six embedded-font pages and three populated AcroForm pages with the
installed ReportLab and PDF.js's already-installed Liberation Sans test fonts.
Record versions, licenses, source hashes, generated PDF hashes and canonical
form values. This is left-to-right Latin/Greek/Cyrillic coverage, not RTL shaping.

Reuse the isolated renderer harness and production Studio worker. Add per-page
text extraction, render every page at 1×/2× in installed Chrome/Edge, and compare
the results with independent Poppler renders. Check text/form regions separately
so a mostly white page cannot hide omitted content. Before measuring, require
mean channel error below 20/255 and bidirectional dark-ink overlap of at least
90% with a one-pixel antialiasing tolerance scaled to resolution. An erased
region must fail the verifier. Preserve failures and report limits without
loosening thresholds to make engines pass.

Files: `scripts/fidelity-fixtures.py` (generation and independent verification),
`scripts/render-fidelity.mjs` (execution/evidence),
`benchmarks/harness/viewers.js` (shared page-text helper), fixture manifest and
M0 reports/ADR. First tracer: generate and independently inspect the fixtures;
then run the renderer comparison. Follow with lint/types/unit tests and focused
production-route/privacy/offline regressions. Native tool availability and
browser support remain explicit limitations. No M1 or security tools are added.

Execution found and fixed omitted form values via the SDK's supported withForms
option. Because this changes render initialization, also rerun the original
three-fixture cold/warm/retention benchmark and independent Poppler comparisons
in a fresh directory. See M0_FONT_FORM_FIDELITY.md for completed results.
