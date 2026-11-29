# v2 changes

1. Added `public/sw.js` with versioned app-shell cache, precache of root/index and Vite JS/CSS assets, network-first navigation fallback, cache-first static assets, old-cache cleanup and immediate worker activation.
2. Cache policy is restricted to same-origin `/assets/` and `/src/` static resources plus the app shell. API/Firebase/model/evidence/upload/storage routes, cross-origin requests, non-GET requests and arbitrary image/document paths are excluded.
3. Added visible disclosure: first successful online visit required; HTTPS or localhost; Service Worker + IndexedDB support; private evidence remains in IndexedDB, not Cache Storage.
4. Cloud AI consent now quotes and discloses the exact selected description and original filename sent. It explicitly lists excluded photo/document bytes, incident notes and other evidence.
5. Removed Google Fonts import; all typography uses local system font stacks.
6. Export checks Blob existence and exact byte size, computes SHA-256, records digest/size/archive path in manifest, and sanitizes both ID and filename to prevent ZIP path traversal.
7. Hardened IndexedDB transaction completion/error/abort handling and closes database connections.
8. Added tests, browser smoke fixture, validation and build-attempt logs.
