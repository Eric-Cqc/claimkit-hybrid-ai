# v3 change log

- Replaced HTML regex discovery with a Vite/Rollup build plugin that emits a complete `precache-manifest.json` from the actual build output.
- Service Worker v3 now validates the manifest, fetches every required asset with `no-store`, rejects any failed/non-basic/unsafe response, verifies the complete cache, writes a readiness marker, and only then calls `skipWaiting()`.
- Activation verifies the readiness marker and every listed resource before claiming clients and retiring old ClaimKit caches.
- Added a MessageChannel handshake. The UI transitions PREPARING → READY only when an activated worker confirms every required manifest entry exists; registration success is not readiness.
- Added FAILED state and retry button. Retry uses a fresh Service Worker script URL to trigger another install attempt.
- Offline navigation uses cached `index.html` only when the ready marker and complete manifest cache remain valid.
- Cache remains limited to build-manifest assets on the same origin. Private evidence, Firebase/API traffic, remote model responses, arbitrary same-origin requests and non-GET requests are not cached.
- Added runtime tests for missing required assets, install timing race, successful handshake, missing cache entries, inactive worker, unsafe paths, and generated build manifest completeness.
