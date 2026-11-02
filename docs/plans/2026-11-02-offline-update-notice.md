# Offline update notice implementation plan

Goal: expose an installed waiting update without discarding documents or
forcing new engine contracts onto old tabs. Owner already authorized autonomous
continuation; no new approval checkpoint or redesign is introduced.

Design: preserve the browser's natural waiting lifecycle. A dismissible status
notice explains saving outputs, closing all Kitolune tabs and reopening. Do not
offer a reload button that cannot activate while clients remain, and do not use
skipWaiting. The source-executing failed-install tests and native successful
two-tab probe already verify cache ownership and natural activation. One-click
activation remains an explicit unsolved part of the update/reload requirement;
this notice does not close that gate by changing its meaning.

Alternatives considered: unconditional skipWaiting changes the handler under
old clients; a one-tab count check races new navigation; a blob bridge cannot
use the registration API in the native Chrome probe. No such path ships.
Sources: W3C Service Workers lifecycle and Chrome's lifecycle documentation.

- [x] Trace actual failed and successful waiting-worker lifecycles in Chrome/Edge.
- [x] Add a real-app browser regression with a local update-serving proxy;
  prove that the missing notice fails before implementation.
- [x] Update ServiceWorkerRegistration only: waiting/updatefound/statechange
  observation, unmount listener cleanup, dismissible accessible status. Use
  existing Button and surface styles; preserve installed documents.
- [x] Verify registration.waiting on a later visit and installation completing
  during the current visit; failed installation must not announce readiness.
- [x] Run focused update/offline/privacy tests, unit/types/lint/build/export and
  full browser regressions if the shared registration change warrants them.
- [x] Record sizes, privacy limitations and unchanged gates in M0_OFFLINE_UPDATE,
  ADR/status/tracker. Preserve owner artifacts and restart/verify port 4186.

File impact: apps/web/src/components/service-worker-registration.tsx,
apps/web/src/app/globals.css (small status surface only),
e2e/offline-update.spec.ts, scripts/offline-update-spike.mjs and evidence/docs.
No engine, dependency, registry status, document persistence or deployment change.
