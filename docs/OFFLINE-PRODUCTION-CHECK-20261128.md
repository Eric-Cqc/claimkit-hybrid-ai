# Production-build manual offline check — 2026-11-28

Scope: synthetic incident, no real personal photo, no Firebase config or AI inference. Node/Vite production build was served locally with:

```sh
npm run build
./node_modules/.bin/vite preview --host 127.0.0.1 --port 19242 --strictPort
```

`npm run preview` is not a package script and initially returned “Missing script”; calling the installed Vite binary above worked. Server was stopped after testing.

On a local Chromium 158 browser, the production app reported `Offline availability: READY` after its service-worker handshake. Playwright `page.context().setOffline(true)` then simulated the browser being disconnected; this did not disconnect the Mac or simulate a power loss. The already loaded production URL was refreshed with the context offline; it loaded successfully. While still offline, the test created a new incident, set its title and notes, added a synthetic text file, refreshed the page, and observed the same title, notes and file entry. On-device AI remained disabled because Firebase/App Check was not configured. Offline export produced a 1,759-byte ZIP (PK signature); independent `zipfile.testzip()` passed, the file's exported bytes matched the synthetic input, and manifest contained the expected title and notes. Browser connectivity was restored after testing. This confirms this tested local Chrome production-build manual path with a primed Service Worker; it does not prove first-visit offline support, storage durability under eviction, other browsers, real photos, no app-level edge cases, model availability, Firebase/App Check, or offline AI inference.

32 Node tests and Vite build passed as recorded in the updated README. Original Vite development-server experiment failed Service Worker preparation because the production precache manifest is build-generated; this production-preview check is separate and reached READY. No cloud project, credentials, external service, real customer data, or public deployment was used.
