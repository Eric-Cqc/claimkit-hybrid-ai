# ClaimKit v3 — offline readiness protocol

## Why v2 could fail
v2 treated successful Service Worker registration as an offline-ready signal and attempted to discover JS/CSS from the current HTML shell. Installation swallowed individual asset fetch failures. In a first-visit race, the page could finish loading while the worker had not yet cached the actual build assets.

## v3 protocol
1. Vite's `offlinePrecacheManifest` build plugin emits `precache-manifest.json` from the completed Rollup bundle. It lists `/`, `/index.html`, `/manifest.webmanifest`, and every emitted runtime asset (JS, CSS, fonts, icons, images, etc.; source maps and Vite metadata are excluded).
2. Service Worker installation fetches the manifest with `no-store`, validates its schema and every path, deletes any partial v3 cache from a failed prior attempt, then fetches every required asset one by one with `no-store`.
3. Any failed/non-2xx/non-basic/unsafe asset aborts installation. The worker does not call `skipWaiting()` and does not write its readiness marker until all assets have been written and verified in Cache Storage.
4. Activation re-verifies the readiness marker and every required cached entry before it claims clients or removes old ClaimKit caches.
5. The page shows **PREPARING** while registration/installation/activation runs. It then sends `CHECK_OFFLINE_READY` to the activated worker over `MessageChannel`. The UI shows **READY** only after that worker checks every manifest entry exists and confirms its own state is `activated`. Registration success alone is never treated as readiness.
6. A failed install or failed handshake shows **FAILED**, explains that offline readiness is not established, and exposes a retry button. Retry registers a fresh versioned query URL so a failed identical script can be fetched/installed again. Users should restore the server/network and retry.

## Cache privacy policy
- Cache only the explicit build manifest's same-origin app-shell assets.
- Do not cache user evidence, IndexedDB records, uploads, API responses, Firebase traffic, remote model responses, or arbitrary same-origin GET requests.
- The Service Worker bypasses cross-origin requests, non-GET requests and known evidence/storage/Firebase/model routes.
- Offline navigation falls back to `/index.html` only after the readiness marker and every listed asset have been verified.

## User instructions
- First successful visit must be online, on HTTPS or `localhost`; `file://` is unsupported.
- Keep the page open until UI reports **Offline availability: READY**. Do not infer readiness from “registered” or from the incident workspace loading.
- If **FAILED**, do not stop the server. Restore online access and select **Retry offline preparation**.
- After **READY**, close the tab, stop the local server, then reopen the app URL to test offline navigation. The app's private case records remain in IndexedDB and are not included in Cache Storage.
- Browser storage eviction, clearing site data, private browsing restrictions, deployment under a non-root base path, and unsupported browsers can still prevent offline use. Export important evidence independently.

## Release maintenance
When changing the app, keep the Vite manifest plugin in the build config. Bump `CACHE_NAME` in `public/sw.js` for each release. Deploy the complete build output atomically; do not upload `index.html` before its referenced assets and generated `precache-manifest.json` are available.
