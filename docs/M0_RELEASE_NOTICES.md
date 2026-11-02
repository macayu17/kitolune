# M0 release-notice provenance — 2026-11-02

## Milestone and changes

M0 / G0 remains active. Resolve ten missing package-local notices by retaining
the full upstream texts at pinned commits. No dependency, engine, tool status,
UI or document-processing change. The scanner moves from **16 unresolved / 3
retained** to **6 unresolved / 13 retained**, across the same 330 package groups.
The original 19 package-local omissions remain visible; retained notices do not
pretend those upstream packages contain files they omitted.

| Packages | Pinned upstream source | Selected terms |
| --- | --- | --- |
| `@next/env@16.4.3`, `@next/swc-win32-x64-msvc@16.4.3` | next.js `29bbeab`, `license.md` | MIT |
| `@napi-rs/canvas-win32-x64-msvc@1.1.0` | canvas `5246bbf`, `LICENSE` | Full MIT and included Chromium BSD terms |
| `@rolldown/binding-win32-x64-msvc@1.2.16` | rolldown `de6facf`, `LICENSE`, `THIRD-PARTY-LICENSE` | Full MIT, Rollup and esbuild terms |
| `miniflare@5.20261023.3-beta`, `wrangler@4.156.0` | workers-sdk `b1ced56`, `LICENSE-MIT` | MIT |
| `@cloudflare/kv-asset-handler@0.5.0` | workers-sdk `47cf644`, `LICENSE-MIT` | MIT option of declared dual license |
| `@cloudflare/unenv-preset@2.16.2` | workers-sdk `6e77127`, `LICENSE-MIT` | MIT option of declared dual license |
| `@cloudflare/workerd-windows-64@1.20261023.1`, `workerd@1.20261023.1` | workerd `7caf6de`, `LICENSE` | Apache-2.0 |

Full hashes, source URLs and package-specific evidence are bound in
`data/dependency_notices.json` and
`benchmarks/results/2026-11-02/notice-release/provenance/`. Texts remain verbatim;
only Rolldown's two separately retained texts are joined by an explicit separator.
No copyright holder, date or grant is reconstructed.

## Proof and reproduction

Run from the repository root with Python's standard library:

```powershell
python scripts/verify-release-notices.py benchmarks/results/my-run/notice-provenance
pnpm check:licenses benchmarks/results/my-run/license-review
```

The collector defaults to a fresh timestamped directory. It downloads public
metadata/archives only and never executes npm packages or extracts archives.
It targets the checked Windows installation; missing optional Windows packages
on another host cause a stop rather than a claim about uninstalled binaries.
For each exact version it checks registry SHA-512 against both the archive and
lockfile, compares **235 published files** with their installed counterparts,
and rejects unexplained installed files. It explicitly records **24 pnpm-created
`.bin` wrappers** outside those published payloads. Peer-hashed pnpm directories
are resolved by package identity/version, not guessed from truncated names.
Archive members have size/path bounds, duplicate rejection and resolved local
path containment. Changed-archive and unsafe-path negative controls pass.

Registry SLSA records are retained and inspected: subject name/digest, repository
and source commit match the collected package. These records are **publisher
provenance claims; independent Sigstore signature verification is not performed**.
Do not call this a native source rebuild or verified signing-chain evidence.
The raw license bytes also match GitHub's Git blob identity/content at the
pinned commit. Published/source package license and version declarations are
checked before a notice is accepted.

Workerd's npm source keeps version template `1.20220926.0`. The collector checks
that exact template, the published gitHead/claim pointing to `7caf6de`, and the
pinned release workflow's version-stamping step; it records the difference
rather than falsely claiming the source template says `1.20261023.1`.

The prior scanner rejected workerd's complete upstream Apache text because its
full-text detector recognized only MIT/BSD grants. `apache-before.log` preserves
the reproduced failure. Recognition now requires all nine Apache sections,
the version/URL and end marker; an actual full-text positive control and a
truncated-text negative control execute on every scan. Hash, exact-version,
declared-license and unsafe-filename checks remain in place.

## Tests and measurements

- `pnpm check:licenses`: pass; **330 groups, 13 retained notices, 6 unresolved,
  6 review flags, zero metadata-reported AGPL/GPL** (`before/`, `after/`).
  Native bundled licenses are not exhaustively detected by npm metadata.
- Collector: all ten cases pass, including archive/installed/source comparisons
  and negative controls. Raw registry records and individual file hashes retained.
- All **347 prior notice blocks** remain verbatim in the regenerated text;
  `prior-notice-preservation.json` binds the comparison to commit `73c53c2` and
  both file hashes. Repeated Apache sections can make the textual diff appear
  to remove headers; the independent block check confirms nothing was dropped.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`: pass; **81 unit tests**.
- `pnpm check:export`, `pnpm check:routing`: pass; real static routes, metadata,
  404, engine URLs and CSP checked. Historical November 1 export evidence restored.
- Chrome/Edge targeted merge, offline, privacy, update and Studio suite:
  **32 passed**, zero skips/failures/flakes (`browser.json`). The cold-install
  offline test checks headers and complete retained text for every new notice,
  then merges/downloads PDFs with independent PDF.js read-back. Existing privacy
  positive controls, outbound denial and optional Studio pack behavior pass.
- Restarted `pnpm exec wrangler dev --ip 127.0.0.1 --port 4186 --log-level error`;
  real Chrome confirms enabled Studio picker/render and forty-page merge preview
  without page/HTTP errors (`localhost.json`).

`THIRD_PARTY.txt`: 969,385 → **1,004,440 bytes** (+35,055). Offline shell:
**2,822,689 bytes**, 63 assets (+35,055). Export: **8,316,028 bytes**, 70 files
(+35,057, including manifest size fields). Initial route JS and PDF engine pack
contents are unchanged. Merge worker 436,184 bytes; Studio worker 380,056;
WASM 4,646,932; Studio pack 5,026,988. No new render/memory benchmark was needed
for this static-text change; prior preview memory/device limits still apply.

## Privacy, limitations and next action

Public source retrieval is developer-only. Builds and browser processing do not
fetch third-party notice sites. Only synthetic PDFs were used; no documents,
filenames or text were sent to external requests in the browser checks. No
push/deploy or registry/support-status promotion. An automatic review rejected
the combined generated-bytecode cleanup/verification command. No deletion from
it occurred; the harmless cache remains ignored and verification ran separately.

G0 stays open. Remaining notices: `client-only`, `eastasianwidth`, `is-reference`,
`locate-character`, `natural-compare` and `@humanfs/types` at the scanner's pinned
versions. Six weak-copyleft/attribution findings and native bundled dependency
coverage still need explicit scope/disposition review. No inference of legal
clearance or production-security readiness from these notice checks.

Next: trace those six cases separately. For example, natural-compare's pinned
README links its author's full-license URL, and current upstream now has a
LICENSE file; compare the licensed source history before retaining a later
notice. Do not substitute another project's notice or fabricate missing terms.
Continue broader G1/device evidence and the remaining update acceptance item.
