> **Independent retest, 2026-11-28:** See [synthetic retest and outstanding gaps](docs/INDEPENDENT-SYNTHETIC-RETEST-20261128.md). Local evidence capture and export were retested with synthetic data; real Firebase/App Check, model inference, public judging access and eligibility are not verified.

# ClaimKit v4 — private-first disaster evidence notebook

ClaimKit is a Web/Chrome prototype for preserving resident-owned evidence after a home incident. It stores original selected files and user notes in this browser's IndexedDB, distinguishes user-reviewed descriptions from unreviewed material, and creates a local ZIP export with a structured manifest and SHA-256 hashes. Firebase AI Logic is optional and only invoked after an explicit user action.

> ClaimKit is not an insurer, adjuster, restoration platform, legal service, coverage opinion, valuation tool, or guarantee of reimbursement. A SHA-256 hash detects byte changes relative to the exported file; it does not prove when, where, or by whom a photo was captured.

## Product position — deliberately narrow

Established products such as Encircle already serve professional property-claims and restoration workflows. ClaimKit does not claim to replace them or to have proven a better workflow. Its hypothesis is a resident-controlled, no-account evidence handoff: local originals + provenance-aware notes + portable export, without silent cloud sync. This needs a fair, task-based comparison before it can be described as an advantage.

## Run locally

```bash
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8080` in Chrome. Load the production shell once with the server available and wait for `Offline availability: READY` before testing an offline reload. The Service Worker caches the explicit app shell only. Evidence resides in IndexedDB, and AI responses are never cached by the worker. Use `npm run dev` for development.

**Dependency update:** this independently retested package includes a lockfile generated separately from the symlinked local dependency directory. A clean extraction completed `npm ci --ignore-scripts`, `npm test`, and `npm run build` on the test machine. This does not prove Firebase service configuration or inference.

## Evidence storage, export and privacy

- Selected files are stored as original `Blob` objects in IndexedDB; thumbnails are temporary object URLs recreated from stored originals after reload.
- The app asks the browser for persistent storage where supported and displays an estimate/permission status. Browser quota, private mode, user clearing and eviction can still remove local data; this is not a backup.
- A failed save rolls back the newly selected files in the current UI and tells the user not to assume they were saved.
- Export includes original file bytes where present, a JSON manifest and SHA-256 hashes. Missing sample binaries are explicitly marked as missing; no fake binary is generated.
- Hashes do not establish authenticity, capture time or ownership. EXIF metadata may contain sensitive location/device details; inspect exported originals before sharing.
- Delete an incident from this browser using the incident deletion control. This cannot delete copies previously exported or shared.
- No automatic upload, account creation, background sync, insurer submission or remote evidence storage.

## Optional Firebase AI Logic setup

1. Create a Firebase project and register a Web app.
2. In Firebase Console → AI Services → AI Logic, enable a supported Gemini API provider and complete the guided setup.
3. Confirm App Check is enforced for Firebase AI Logic. Firebase automatically enforces it for projects as of 2026-11-02.
4. Supply the Firebase web-app configuration locally using the names in `.env.example`. For cloud inference, register a reCAPTCHA Enterprise provider for the Web app and use `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY`. For an already registered v3 app, use `VITE_RECAPTCHA_SITE_KEY`. The Enterprise setting takes precedence when both are set. Keep real local environment files and service credentials out of commits and archives.
5. Use an HTTPS domain allowed by the registered provider for live cloud tests. The public build uses site-key attestation. Keep any separate Firebase debug setup within an authorized local development environment.
6. Run `npm ci && npm run dev`. Without Firebase configuration, AI actions remain disabled with an explanatory status while capture and export remain available.
7. For on-device inference, use Chrome Desktop 139+ and follow Firebase's current Prompt API setup instructions. On-device model support requires the relevant Chrome capability and model availability; download may take several minutes.
8. `ONLY_ON_DEVICE` and `ONLY_IN_CLOUD` are separate model modes. There is no silent fallback. The local action can send the selected JPEG/PNG bytes to the on-device model; the cloud action sends only the selected filename and description after a confirmation naming both fields. It does not send photo bytes or incident notes.
9. Both routes ask Firebase AI Logic for the same structured output. The browser validates the four expected draft fields. Each result shows its requested mode and, if returned by the SDK, its inference source.

Firebase AI Logic calls are made from `src/firebase-ai.js` at runtime. After cloud consent, the cloud app checks App Check before sending the generation request. The device-only app initializes separately without loading reCAPTCHA. Authentication, Firestore, Storage and Remote Config are outside the current scope.

## Reproducible tests

```bash
node --check src/main.js
node --check src/firebase-ai.js
node --test
```

The deterministic suite covers evidence defaults, prompt restrictions, schema filtering, export manifest rules, original Blob integrity, Service Worker asset completeness/failure, cache exclusions, retry/readiness behavior, cloud consent disclosure, accessible review/selection controls, and graceful missing-Firebase configuration.

It does **not** establish successful Vite production build, Chrome Prompt API availability, live Firebase/App Check, actual cloud inference, actual on-device inference, real-camera/photo behavior across devices, browser quota durability, fully disconnected first-run, or user comprehension. Those require the manual test plan in `docs/VALIDATION_V4.md`.

## Competition integrity

- Existing code incorporated: ClaimKit v3 supplied by the entrant, including the existing app, local persistence, export, offline Service Worker and Firebase AI Logic integration points.
- New changes in this revision: accessible evidence review/selection, clearer upload/storage disclosure, storage-persistence status, save rollback, per-incident local deletion, safer export failure handling, SDK-reported inference-source handling, and updated validation/competition materials.
- Do not claim Firebase live inference, App Check validation, user research, competitor superiority, awards, deployment or judging outcomes unless independently completed and evidenced.

See `docs/` for the evaluation protocol, test plan, setup checklist and demo script.

For the static Firebase Hosting release and offline update check, see [Hosting acceptance](docs/HOSTING_ACCEPTANCE_20261129.md).


## Local integration check (2026-11-28)

The prior source already imported and invoked Firebase AI Logic and initialized App Check. This is source integration, not evidence of a configured Firebase project, functioning App Check, model download, or actual inference. The on-device model now uses `ONLY_ON_DEVICE`, declares text and image input, and requires an explicit initialization click before drafting. The optional cloud action remains separate and requires confirmation. In the current no-config Chrome local development test, all AI controls were disabled and an edited synthetic incident title persisted after reload. The development server reported its Service Worker preparation as failed; that does not verify production-build offline readiness. `npm test` passed 32 tests and `npm run build` completed with locally installed Firebase JS SDK 12.19.0. No real credentials, Firebase project, App Check attestation, cloud request, downloaded model, inference, offline AI or external deployment was tested.

Sources: [Firebase hybrid Web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started), [hybrid options](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options), [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api).

## System Architecture

![System Architecture](docs/architecture-diagram.png)
