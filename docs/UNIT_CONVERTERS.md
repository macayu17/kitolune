# Multi-unit converters — 2026-11-05

Milestone | Refine existing utility tools. This is not completion of the full
reference catalogue or approval of the remaining AI tools.

Changes | Eight existing routes share a unit-selection interface: general units,
length, weight, temperature, speed, area, volume and data size. The seven
measurements contain 62 unit choices. Both directions, identity conversions and
cross-unit conversions are supported. The general converter can switch between
all seven measurements. Definitions and registry form options share
`packages/tool-registry/src/unit-converters.ts`.

Calculations use the existing network-disabled string worker. Input changes
cancel stale work, debounce for 200 ms and clear previous results/errors. Nothing
is persisted. The interface includes labeled selectors, keyboard-accessible
swapping, a selectable result, clipboard action and explanatory errors. Other
utility calculators reuse the existing form/worker with grouped inputs, a
readable result and a Calculate action. Their downloads are preserved.

Correctness | SI/international conversion definitions follow
[NIST SP 811](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9).
US and imperial gallons/fluid ounces are distinct. Decimal storage uses powers
of 1,000 and binary storage uses powers of 1,024; bits and fractional values are
supported. Weight units represent mass, not force. Temperatures are absolute
temperatures, not temperature differences; values below 0 K are rejected.
Nonfinite inputs, unsupported units, negative non-temperature measurements and
overflow/underflow are rejected. Results use floating-point arithmetic and are
rounded to 12 significant digits; this is not arbitrary-precision metrology.

Tests | `tests/unit-converters.test.ts` checks independently specified examples,
every unit pair and reverse conversion, invalid ranges, and registry options.
`tests/numeric-tools.test.ts` retains percentage, age, loan and other numeric
contracts. Browser evidence is in `e2e/unit-converters.spec.ts` and
`e2e/math-tools.spec.ts`, including actual worker results, downloads, URL cleanup,
mobile layouts, keyboard navigation, Axe, privacy and offline checks. Local real
screenshots are under `.bench/unit-converters-final/`.

Privacy audit | The only calculation inputs sent between contexts go to a
same-origin worker. No input is attached to network URLs, bodies or telemetry;
no persistence or new network permission is introduced. Clipboard copying is an
explicit user action. Existing worker cancellation and termination remain in
use. No dependencies were added.

Known limitations | The broader catalogue still requires tool-by-tool audits.
Physical phones, real Safari, Firefox and peak-memory measurements remain open.
Financial/medical tools retain their existing limitations. No security-sensitive
tool or AI model is promoted by these changes.

Registry/ADR updates | Existing converter descriptions and parameters now describe
the actual supported choices. Tools remain implemented/noindex, not released.
The verification ledger records partial browser evidence only for rows covered
by the tests; it is still based on the historical 496-entry reference snapshot.
The newer reference inventory and business-tool implementation are separate work.

Verification outcomes | 60 focused numeric/converter unit cases pass; the full
local unit run passes 355 cases, including six separate unpublished business
foundation cases. TypeScript, ESLint, production build, export audit and registry
ledger check pass. The 40 math/converter browser cases pass across Chromium and
Windows WebKit after focused keyboard reruns. The former WebKit offline skip was
removed after current-runtime service-worker support was observed; the complete
15-tool offline run passes in both engines. Chromium clipboard delivery was
checked against the actual clipboard. Initial failures were overly broad alert
selectors, an attempt to use desktop theme controls at mobile width, and a tab
order assertion that skipped the selectable output and native link behavior.
The corrected tests retain result, keyboard and offline assertions.

Performance/size measurements | Export: 2,212 files / 98,389,422 bytes. Core shell:
34,500,697 bytes; merge pack: 608,762 bytes; PDF Studio: 5,026,988 bytes; optional AI:
39,434,449 bytes. The string worker is 58,455 bytes. No new model, font or runtime
dependency was added. Peak memory and physical-device latency are unmeasured.

Related refinement | Generic route metadata uses absolute titles to prevent the
root title template from appending Kitolune twice. All 235 exported HTML files
were checked for exactly one brand mention in their title. This static check is
separate from claims about tool processing or release readiness.

Next action | Continue the remaining utility/reference audits and business/AI
work, retaining accurate per-tool verification rather than promoting the entire
catalogue from this subset of passing browser cases.
