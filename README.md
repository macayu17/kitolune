# Kitolune

Kitolune is a private toolkit that runs in the browser. PDF files are opened, edited, and saved on the device. The app does not upload documents, ask for an account, or send file contents to a server.

The public site is [kitolune.com](https://kitolune.com/). Tool pages enter the sitemap after passing the publishing checks.

## Tools

The homepage groups PDF, image, text, file and other tools by category, with
search and availability filters. Unavailable tools carry a **Coming soon**
badge and do not open a tool page. See [the catalogue update](docs/CATALOGUE_UI.md)
for the current scope and verification limits.

The dashboard has illustrated task shortcuts, category navigation, favorites,
and a universal file drop with format-based suggestions. “Save session on this
device” explicitly keeps original files in this browser so they can be reopened
later. Unsaved files stay ephemeral. See [dashboard behavior](docs/DASHBOARD_UI.md).

The workflow builder at `/workflows/` chains nine local PDF operations, with presets,
editable settings, cancellation and explicitly saved/imported JSON recipes.
Its [node canvas](docs/WORKFLOW_CANVAS.md) supports draggable operations, connected
branches in a full-height workspace, a searchable step palette and an adjacent
inspector, with a shared Steps view for keyboard/mobile use.
See [workflow support and checks](docs/WORKFLOW_ENGINE.md).
[Semantic document search](/ai/document-search/) and [text similarity](/ai/text-similarity/)
are experimental on-device AI tools with an explicit model download. They return
source passages/similarity scores; see [support and privacy checks](docs/LOCAL_AI_TOOLS.md).
AI summary/chat remain
unavailable while model quality is evaluated; the first candidate failed its
[browser quality test](benchmarks/local-ai/README.md).

The data tools can analyze a CSV, report empty cells by column, keep selected
columns, merge two tables with matching headers, or change delimiters. Open a
UTF-8 file, paste data, or try a built-in sample. These tools work offline after
the local pack is installed. See [current verification](docs/STATUS.md).

[Screenshot Studio](/images/screenshot-studio/) adds a local composition canvas,
annotation layers, editable projects and PNG/JPEG/WebP export. It includes built-in
looks/backgrounds, window/device frames and local source/canvas analysis. Tool
pages use a compact title bar and viewport-bounded search. See
[studio support and remaining work](docs/SCREENSHOT_STUDIO.md).

These page tools work locally:

- Merge PDF
- Split PDF
- Rotate PDF
- Extract pages
- Delete pages
- Reorder pages
- Reverse pages
- Duplicate pages
- Images to PDF
- Watermark PDF
- Page numbers

PDF Studio supports local annotation, text selection and edited PDF downloads. OCR PDF adds selectable text to scanned pages. See [project status](docs/STATUS.md) for the remaining tools and device checks.

## Privacy

Utility converters support metric and imperial unit choices, Celsius/Fahrenheit/
Kelvin, and decimal/binary storage units through a shared local worker interface.
See [supported conversions and verification limits](docs/UNIT_CONVERTERS.md).

Business tools include 17 local pricing, income, marketing and finance calculators
and a seven-field UTM link builder, with result cards, report downloads and mortgage
CSV schedules. Simple interest also supports months and days. Ten document designers add editable invoices, quotes, receipts and related
documents with multi-page PDFs, templates and explicit JSON projects. The remaining
GST/POS and code-generation scope is tracked in
[business tool coverage](docs/BUSINESS_TOOLS.md).

Processing stays in the browser. The site downloads its own code, fonts, and engine files. It does not receive the PDF, its text, or its filename. Downloads happen only when you choose Save. The original file is left unchanged.

## Run it locally

Use Node 24 and pnpm 11.22.0. Versions are pinned in the lockfile.

```powershell
pnpm install --frozen-lockfile
pnpm build
pnpm dev
```

`pnpm dev` rebuilds the static site and serves it at <http://127.0.0.1:4183>. It applies the offline cache and the response headers. It does not hot-reload. Stop the preview before the next build, then start it again. Otherwise the previous asset index can 404 a newly built file.

```powershell
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:export
pnpm check:licenses
pnpm check:routing
pnpm exec playwright install chromium firefox webkit
pnpm test:e2e
```

Chrome and Edge are separate Playwright channels. The [status and support matrix](docs/STATUS.md) record which browser checks have run and which devices still need coverage.

License and rendering checks can write local reports under `benchmarks/results/`. Generated fixtures, screenshots, and heavy artifacts stay out of Git.

## Hosting

The production build is a static export. There is no application server and no document API. `pnpm build` writes the site to `apps/web/out`.

Any static host can serve that folder, including Vercel. The browser still does the PDF work after the page loads. The host only delivers HTML, JavaScript, CSS, and the engine files.

Response headers are part of the product. The local preview uses `apps/web/public/_headers`. The Vercel configuration lives in `vercel.json` and applies its own content security, indexing, and cache rules.

## More detail

- [docs/STATUS.md](docs/STATUS.md) — what is done and what is still open
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — static export and worker boundaries
- [docs/PRIVACY_SECURITY.md](docs/PRIVACY_SECURITY.md) — privacy rules
- [docs/DEPLOYMENT_OPERATIONS.md](docs/DEPLOYMENT_OPERATIONS.md) — hosting, headers, and cache lifetime
- [AGENTS.md](AGENTS.md) — instructions for changing the code

Git pushes to `main` deploy the static export to the existing Vercel project. See
[deployment settings and update behavior](docs/VERCEL_DEPLOYMENT.md).
