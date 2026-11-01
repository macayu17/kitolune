# Screen-by-Screen UX Specifications

## Global shell
Desktop: compact 224px sidebar (collapses to 64px icons), top bar with global search, theme selection, offline-status link, no forced sign-in. Content max-width ~1200–1400px for catalog pages; PDF Studio uses full viewport. Mobile: compact top row, navigation drawer, floating/action bottom bar only when it genuinely helps. All interactive elements have visible focus and minimum comfortable touch targets. Avoid horizontal scrolling on 360px devices.

## Screen S01 — Homepage `/`
**Purpose:** solve a task immediately. Hero with search and file-drop; category shortcuts, top tools, brief privacy explainer and working-tool directory. No ads/interstitials. Universal drop detects file type and offers appropriate tools *after* a local signature check. Empty drop includes simple text 'Drop a PDF or image, or choose a tool'. First-paint should be meaningful without loading WASM. If offline show installed-tool subset and prevent prompting remote-only tools as available.

## Screen S02 — Category page `/pdf/`, `/images/`, etc.
Header with actual released tool count (dynamic at build, not backlog), filters, search, compact cards and task grouping. Unreleased tools do not appear unless an explicitly separate, nonindexed public roadmap is approved. Each card indicates 'Offline after install' or 'Needs one-time download' only after tested. Popularity claims only with real data.

## Screen S03 — Standalone PDF tool `/pdf/merge/` etc.
1. H1, one-sentence description, status.
2. Drop/choose files with local previews, ordering list, filename/size/page count displayed only in the client.
3. Clear tool-specific settings with defaults and inline validation.
4. Action with measured progress; cancellable heavy jobs; no inaccessible spinner-only state.
5. Result panel with output size, preview, one-click Download, Change Settings and Reset.
6. Brief useful instructions, real limitations/FAQ, verified related tools.

### States
- Initial empty, hover/dropping, reading metadata, valid options, invalid source, encrypted source, engine loading, pack needed, processing, failed/retry, complete, cancellation, saving, browser quota/oom and offline without pack. No loss of original file from any state.

## Screen S04 — PDF Studio `/pdf/studio/`
Desktop main structure: collapsible sidebar containing page thumbnails/outline; main scrollable document canvas with virtual pages; collapsible right contextual inspector. Center toolbar: select/pan/highlight/ink/text/shapes, page edit, form, sign and export; security tools separately gated. Top row: document title (local only), undo/redo, zoom, original/dark preview, download, close. Page overview uses keyboard-reorder controls as an alternative to dragging.

### Mode separation
- Dark app UI doesn't change document.
- Dark preview is display-only with a visual distortion warning on image-heavy PDFs; original mode always available.
- Redact mode has explicit select → review → apply → export and irreversible confirmation; remains unavailable until independently validated.
- Visual signature is not PKI/digital signature; clear labeling.

## Screen S05 — Offline Manager `/offline/`
List installed packs with size/version and SHA verification status. Show browser storage estimate, cached routes and last successful offline test; buttons Download/Retry/Remove/Verify. Missing or corrupt pack state must not crash other tools. Optional storage persistence request contextualized; delete project files distinct from delete engine packs.

## Screen S06 — Workflow Builder `/workflows/`
Two modes: linear accessible step list, optional React Flow canvas. Step drawer by tool category, DAG validation and typed input/output badges. Preview execution order, resources/pack downloads before running. Progress per step and cancel entire flow. Import/export versioned workflow JSON with schema and size checking. No arbitrary JS or HTTP workflow node in private core.

## Screen S07 — Tool search/command palette
Keyboard shortcut Ctrl/Cmd+K, fuzzy matching and synonyms; category labels and offline availability. Works locally on registry; no private search terms sent to analytics. Accessible focus management and keyboard result navigation.

## Screen S08 — Privacy and Help
Explain actual data flow and unavoidable static download network requests, browser storage/extension caveats, pack privacy, option to delete local data, FAQ on offline setup and what qualifies as a local tool. Add transparent method of reporting a bug without attaching private files by default.

## Implementation acceptance
For each screen: desktop/mobile light/dark mock evidence, accessibility walkthrough, error state screenshot, reduced-motion test, network boundary and performance measurements. No glossy mockup-only release.
