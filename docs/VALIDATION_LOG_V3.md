# ClaimKit v3 validation log

## Executed
- `npm test`: 22 passed, 0 failed.
  - Missing required asset causes install rejection and no readiness marker.
  - Delayed required asset holds install pending; no activation/readiness before completion.
  - Successful complete cache produces readiness marker and activated-worker handshake.
  - Missing cache entry makes handshake return `ready: false`.
  - Inactive worker cannot confirm readiness.
  - Activation refuses incomplete cache and does not claim clients.
  - Unsafe manifest paths rejected before activation.
  - Build manifest plugin test confirms all emitted runtime assets plus HTML and PWA manifest are listed.
  - Existing v2 evidence integrity and privacy tests retained.
- JavaScript syntax checks: 6/6 passed (src/main.js, src/core.js, src/storage.js, src/firebase-ai.js, public/sw.js, vite.config.js).

## Not executed / not verified
- `npm run build`: exit 127; sh: 1: vite: Permission denied. This environment has no usable local Vite installation; no successful v3 production build is claimed.
- Real Chrome Service Worker install/activate, Cache Storage inspection, and stop-server/offline-reopen test: not run in a functioning browser in this environment.
- End-to-end verification that the deployed server atomically publishes `precache-manifest.json` and every referenced asset: not run.
- IndexedDB persistence, Firebase AI Logic, ONLY_ON_DEVICE and ONLY_IN_CLOUD: not part of this v3 readiness change and not re-tested here.

## Scope of passing tests
The Service Worker runtime tests execute the worker source in a Node VM with mocked Cache Storage, fetch and lifecycle events. They test installation ordering, missing resources, readiness handshake, activation gating, and cache exclusions. They do not replace a browser integration test.

No accounts created, no user evidence uploaded, no external service contacted intentionally, no payment or submission.
