# Categorized catalogue — 2026-11-03

Milestone | Owner-authorized local catalogue and UI continuation; no public release.

Changes | Preserved Grok's working tree. The homepage now groups tools into PDF,
Images, Text, Files, Developer, Data, Design, Utilities, Business, Security,
Audio & video, and Social. Search, category buttons and an availability filter
work together. At the initial catalogue checkpoint the registry contained 276 entries: 211 available local
pages (including experimental Studio) and 65 unavailable entries. These are
registry counts, not 211 independently verified implementations.

Unavailable cards say **Coming soon**, accept no files and have no link. No
placeholder tool page is exported. Experimental Studio has its own badge.
Seven inherited drafts were moved back to planned: ULID generation, contrast,
palette generation, HTML/CSS minification, EXIF removal and image redaction.
Their draft behavior or verification does not justify the advertised operation.
Unknown string-tool dispatch now refuses the operation instead of returning
unchanged input. String operations were moved intact into a testable module.

The homepage is capped at 1080 CSS pixels, standard tool forms at 960, and the
merge workspace at 1160. Six quick-access cards use three desktop columns,
two tablet columns and one phone column. The upload area is shorter. Portfolio
fonts remain local. Removed a late light-color override that broke dark mode.
Mobile navigation groups available tools by category rather than calling every
utility a PDF tool.

Tests run + outcomes | Final results are recorded in STATUS.md. The added browser
checks cover filtering, empty search results, non-clickable future cards,
unpublished-route 404s, keyboard order, 1440/390-pixel layouts, both themes and
Axe. The offline regression also searches the catalogue after disconnecting.
The Studio installation test now checks the persistent verified-pack card;
its temporary success message could be replaced by a controller-change refresh
even though the pack was successfully installed. Offline rendering remains
part of that test.

Performance/size measurements | First catalogue build: 56,438,257 bytes in the
offline shell. Rendering the navigation list only when opened reduces the final
shell to 31,933,979 bytes / 483 assets. Merge HTML decreases from 193,102 to
80,162 bytes. Merge worker stays 473,373 bytes; Studio pack stays 5,026,988 bytes.
The expanded inherited catalogue still makes the offline shell large; this is
not a physical-mobile memory or storage guarantee.

Privacy audit | No new dependency, font service, analytics or document request
was added. Upcoming cards cannot start processing. Existing browser tests trap
private filename/content markers and exercise local PDF downloads and offline
processing. This pass does not certify every inherited image/file utility.

Known limitations at that checkpoint | Future cards were a curated relevant backlog, not a promise
of every competitor feature or a delivery date. Office conversion, OCR and
security operations retain their individual gates. Real devices, real Safari,
and the full expanded tool corpus remain unverified. Earlier M0 release gaps
remain open.

Registry/ADR updates | planned-tools.ts adds the relevant future capabilities;
tools.ts keeps planned/blocked tools out of toolsWithRoutes. The CSV marks the
seven drafts unavailable. ADR 038 records the catalogue policy.

Reference basis | Existing COMPETITOR_AUDIT.md and the saved Jellykit inventory
were consulted. The public ihatepdf.cv catalogue was readable on this date;
Jellykit and Hell Yeah PDF could not be refreshed through the web reader. No
claim is made that all competitor tools work or that their outputs were tested.

Next action | Continue implementing and verifying coherent local tool batches.
Replace a Coming soon badge only when the operation and its output gates pass.

The owner's subsequent full-expansion instruction is tracked in
[TOOL_EXPANSION_PLAN.md](TOOL_EXPANSION_PLAN.md). The registry now includes every
saved Jellykit capability, and `data/tool_verification.json` is the current
per-reference source for implementation, test evidence and retained defects.
The earlier counts and size measurements above are historical checkpoint data.
