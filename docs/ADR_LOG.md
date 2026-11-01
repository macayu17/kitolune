# Architecture Decision Records (ADRs)

Status values: Accepted (design), Provisional (must pass gate), Deferred, Rejected. Every later revision records date, changed evidence, impact, and benchmark artifacts.

| ADR | Date | Status | Decision | Consequence / verification |
|---|---|---|---|---|
| 001 | 2026-11-01 | Accepted | Public React app uses Next.js App Router static export | Static HTML SEO; no Node runtime; G0/G4 verifies routes |
| 002 | 2026-11-01 | Accepted | Cloudflare Workers Static Assets, optional public R2 | Static asset limit; test 404/trailing slash/CORS |
| 003 | 2026-11-01 | Provisional | EmbedPDF stable v2 / PDFium as primary viewer/editor | Must beat threshold and pass G1 fidelity; v3 not production default |
| 004 | 2026-11-01 | Accepted | pdf-lib for standard nonencrypted page ops | Never use on encrypted files; independent output test |
| 005 | 2026-11-01 | Provisional | qpdf WASM for encryption / structural ops | Must prove reproducible browser build and AES interop; no feature release until G2 |
| 006 | 2026-11-01 | Accepted | No backend or server-side file processing in core | Online-only features require explicit new ADR |
| 007 | 2026-11-01 | Accepted | Storage ephemeral by default, opt-in saved local workspace | Privacy/control benefit; recovery from cache eviction required |
| 008 | 2026-11-01 | Accepted | Offline application with explicit on-demand packs | First load online; not all tools automatically offline |
| 009 | 2026-11-01 | Accepted | Index only verified working useful tool pages | Prevent thin/deceptive pages; content review gate |
| 010 | 2026-11-01 | Deferred | High-fidelity browser Office converter | Evaluate license/performance/fidelity; no arbitrary guarantee |
| 011 | 2026-11-01 | Rejected for MVP | AGPL Ghostscript/MuPDF as default engines | Licensing risk; reconsider after legal review / alternate licensing |
| 012 | 2026-11-01 | Accepted | App theme independent from document recoloring | Protect PDF fidelity and original file |
| 013 | 2026-11-01 | Accepted | No cloud AI fallback | Local models only if opted in and installed |
| 014 | 2026-11-01 | Accepted | React Flow only for later visual editor | Workflow core is independent, accessible linear fallback |

## Template for new ADR
Copy `templates/ADR_TEMPLATE.md`. If a provisional decision fails, log an ADR replacement; do not change this table silently.
