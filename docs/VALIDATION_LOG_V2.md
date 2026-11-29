# ClaimKit v2 validation record

## Executed successfully
- `npm test`: **12 passed, 0 failed**.
  - Existing 5 core tests.
  - ZIP path traversal and filename sanitization tests.
  - Blob structured-clone byte equality, expected-size validation, and SHA-256 tests.
  - Missing-binary rejection.
  - Service Worker cache policy invariants.
  - Google Fonts removal.
  - Exact cloud consent disclosure for description and original filename.
  - Visible offline prerequisites.
- `node --check`: **5/5 PASS** — `src/main.js`, `src/core.js`, `src/storage.js`, `src/firebase-ai.js`, `public/sw.js`.

## Attempted but not completed
- `npm run build`: failed with `vite: Permission denied` (exit 127).
- `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=10000`: failed with `EAI_AGAIN` resolving `registry.npmjs.org`; dependencies could not be installed.
- Actual browser IndexedDB smoke test: attempted using the available system Chromium against a local HTTP server. Chromium exited with a GPU-process fatal error (`GPU process isn't usable`) on the first attempt; a single-process retry timed out. No browser IndexedDB pass is claimed. A reusable `tests/idb-browser-smoke.html` is included for a supported browser.
- Service Worker install/activation and offline close/reopen test: not run in a functioning browser.
- JSZip export archive round-trip with real binary evidence: not run in this environment because app dependencies/build could not be completed.
- Firebase, App Check, ONLY_ON_DEVICE and ONLY_IN_CLOUD: not run; no account/configuration or network requests were made.

## Interpretation
The passing Node tests establish pure helper behavior and source-level policy checks. Blob `structuredClone` byte equality models the structured-clone behavior used by IndexedDB, but is not a substitute for a real browser IndexedDB persistence test. The Service Worker implementation is syntax-checked and policy-tested but not browser-executed. Production build and live Firebase remain unverified.

No account was created, no external service was contacted intentionally, no evidence was uploaded, no payment was made, and no submission was sent.
