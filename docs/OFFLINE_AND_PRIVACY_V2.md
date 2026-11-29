# ClaimKit v2 — offline and privacy behavior

## App-shell offline strategy
- `public/sw.js` is the Service Worker. Vite copies it to `/sw.js` in production.
- The worker registers after the page's first successful load. Its install step caches `/` and `/index.html`, then parses that shell for same-origin generated JavaScript and CSS assets and pre-caches them.
- Static first-party app assets use cache-first behavior. Navigations are network-first and fall back to the cached app shell. A new worker uses a versioned cache (`claimkit-shell-v2`), calls `skipWaiting()` and `clients.claim()`, and removes older ClaimKit shell caches on activation.
- Only same-origin GET app-shell assets are eligible. Requests to external origins, non-GET requests, Firebase/model/API-like routes, evidence/upload/storage paths, and non-static response types are not cached. User evidence lives in IndexedDB, not Cache Storage. Firebase AI responses are not cached.
- This is an app-shell cache, not a background sync or evidence backup system.

## First-use and browser prerequisites
1. The user must first open the deployed app successfully while online so the Service Worker can install and cache the app shell.
2. Service Workers require a secure context: HTTPS in deployment, or `http://localhost` for local development. `file://` is not supported.
3. Use a modern browser with Service Worker, Cache Storage, and IndexedDB support (current Chrome/Edge, Firefox, and Safari releases). Browser private modes, enterprise policy, storage pressure, or user-cleared site data may limit persistence.
4. After registration, allow the worker to activate before testing a full offline close/reopen. The very first visit cannot be guaranteed to work offline.
5. IndexedDB can be evicted or cleared by the browser/OS. Export and independently back up important evidence; the app does not promise permanent storage.

## Explicit cache exclusions
No photos, original documents, filenames/notes as standalone records, incident data, IndexedDB records, Firebase requests, cloud model responses, or AI outputs are written to the Service Worker cache. Cache entries are limited to app shell HTML and same-origin static JS/CSS assets (plus the root shell).

## Cloud AI disclosure
A cloud AI request requires a browser confirmation displaying the exact selected evidence description and original filename as JSON-quoted values. Those are the two fields passed to `draftCloudWithConsent`; original photo/document bytes, incident notes, and other evidence are not passed. The action is one-time; there is no automatic sync.

## File integrity and ZIP paths
- Original Blob/File objects are stored directly in IndexedDB.
- Export verifies the stored Blob exists and its byte size matches the recorded size.
- Export computes SHA-256 over the original bytes and records size, hash, and sanitized archive path in `manifest.json`.
- Archive filenames are normalized and flattened to a single path component. Slash/backslash traversal, control characters, leading/trailing dots, and unsupported characters are removed/replaced. Evidence IDs are also sanitized.
- Metadata-only sample entries remain clearly marked and do not pretend an original binary exists.

## Validation boundary
Node tests validate Blob structured-clone byte preservation, SHA-256/size checks, path traversal handling, cache policy source invariants, font policy and cloud disclosure. They do not constitute an actual browser IndexedDB persistence or Service Worker offline-reopen test. Those require the deployment/browser acceptance steps in `ACCEPTANCE_CHECKLIST.md`.
\nRelease note: bump the `v2` suffix in `public/sw.js`'s `CACHE_NAME` for each app-shell release so a newly deployed worker gets a fresh cache namespace and old shell caches are retired.\n