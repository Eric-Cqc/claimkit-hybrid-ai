# ClaimKit v4 validation plan and results

## Automated tests run in this environment

- `node --check src/main.js` — passed.
- `node --check src/firebase-ai.js` — passed.
- `node --test` — 29 tests after v4 additions; record the actual terminal result in the release notes.
- The original 22 tests passed before the v4 additions. The v4 suite adds checks for accessible review/selection controls, storage disclosure/persistence request, SDK route attribution, and missing Firebase behavior.

## Manual acceptance matrix (not run here)

| Test | Procedure | Pass condition |
|---|---|---|
| Original photo persistence | Add a consented test JPEG, reload the page, inspect original in IndexedDB and preview | Original Blob bytes/size unchanged; preview returns |
| Export integrity | Export; unzip; recompute SHA-256 for each included original | Hash and byte size match manifest |
| Export failure | Simulate storage read failure or corrupt Blob before export | No success message; explicit failure shown |
| Save quota failure | Use browser storage test profile with quota failure | Newly added items rolled back in UI; no saved claim |
| Offline shell | First visit online; wait for READY; disable network; reload | Shell loads; private evidence remains local and readable |
| Offline first visit | Clear site data; disable network; open URL | Readiness FAILED/not established; no false READY |
| App Check | Configure Firebase debug token and enforce AI Logic; make a request | Valid request accepted; invalid/unregistered token rejected |
| Cloud consent | Inspect confirmation and browser network panel | Only filename + description leave browser; no photo bytes or incident notes |
| On-device | Chrome Desktop 139+, supported Prompt API and downloaded model | ONLY_ON_DEVICE call succeeds or explicit failure; no cloud fallback |
| Accessibility | Keyboard-only navigation, visible focus, screen-reader labels, 200% zoom | Controls reachable, named and usable without double-click |
| Privacy comprehension | Ask test participants what is stored/sent/deleted | Participants correctly identify local evidence, cloud text fields, browser eviction and export-sharing risk |

## Limits

No Firebase project credentials, App Check token, production attestation, real personal photos, real claims, or browser automation environment were supplied. Therefore no live Firebase, real-photo device roundtrip, full offline test, quota stress test, screen-reader audit, or end-to-end ZIP download test is claimed. No hosted deployment was created.
