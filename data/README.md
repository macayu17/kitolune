# Tool and competitor research data

- `tool_catalog.csv` and `.json`: **418 unique requested feature/backlog entries** spanning 13 categories. M0 updates four rows: merge and offline manager `implemented`, Studio `spike`, encryption `blocked`. All remain `indexable=false`; the other entries remain planned. See `docs/M0_REPORT.md` for measured support and failed gates.
- `competitor_observations.csv`: **126 observed public routes** extracted from reference-site maps/categories. They do not prove every tool works, is truly offline or has faithful output. Re-check URLs and actual tool behavior before claiming parity.

The catalog intentionally includes specialized and future capabilities, many P2/P3. Codex must not blindly build or publish all entries at once. `docs/FEATURE_SPEC.md` and `docs/ROADMAP.md` control scope; gate status is authoritative. After implementation, consider migrating the CSV into the actual TypeScript `ToolDefinition` registry and auto-generating static routes/sitemap only from `released` entries.
