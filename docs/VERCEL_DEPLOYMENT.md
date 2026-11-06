# Vercel Git deployments

The project `kitolune` uses the existing `kitolune.vercel.app` domain and the
`main` production branch of `macayu17/kitolune`. The canonical domain has since
been set to `kitolune.com`; see ADR_LOG.

On 2026-11-04 the site served a manual redeployment of `f3b27ae`, while GitHub
contained `5469dfc`. The project API showed `createDeployments: disabled`,
repository-dispatch events disabled, and no build/install/output configuration.
The GitHub commit had no Vercel check or status. Redeploying that old deployment
reused the old source rather than following the latest Git commit.

Git deployment creation is now enabled, dispatch events are enabled, and commit
statuses are enabled. Project settings and the committed root `vercel.json` use
Node 24, frozen pnpm installation, `pnpm build && pnpm check:export`, and
`apps/web/out` as output. The framework preset is Other/null: the result is the
existing static export, without a Node runtime, Server Actions or server uploads.

The committed Vercel response headers match the exported `_headers` exactly,
including the document CSP, network-disabled processing-worker CSP, no-cache
service worker/manifest and immutable versioned worker assets. Export validation
fails if these policies diverge. Keep both hosts aligned when changing headers.

Check the deployment commit and build state before calling a version live. A
successful GitHub push is not deployment proof. For an already open application,
the service-worker update waits for old tabs to close; save desired downloads,
close Kitolune tabs and reopen to activate it. Do not automatically reload and
lose unsaved work or delete browser storage to force an update.

Known feature gates (including Windows WebKit crop preview and local AI model
quality) remain documented in STATUS and TOOL_FAILURES. A deployment does not
close them.
