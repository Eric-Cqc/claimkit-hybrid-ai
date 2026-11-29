# Setup and acceptance checklist

## User setup still required
- [ ] A Google account and a Firebase project (not created by this package).
- [ ] Register a Firebase Web app; insert the web app config into `.env.local`.
- [ ] Enable Firebase AI Logic and choose Gemini Developer API or Agent Platform Gemini API.
- [ ] Configure and enforce Firebase App Check; register reCAPTCHA v3 for hosted use. For localhost, follow Firebase's debug-token instructions; keep token private and out of git.
- [ ] A desktop Chrome 139+ environment with the Prompt API multimodal flag enabled and model available/downloaded for on-device inference. Use a JPEG/PNG photo to validate the local multimodal path; PDF/HEIC and other types must fail closed. Cloud action currently sends text metadata only.
- [ ] Real device/browser testing, privacy review, and public hosting/repository setup before submission.

## Local build acceptance
- [ ] `npm install` succeeds.
- [ ] `npm test` passes.
- [ ] `npm run build` succeeds.
- [ ] Start app, load DEMO and verify every demo title/description explicitly says simulated.
- [ ] Add a non-sensitive JPEG and a text file; reload and verify records persist.
- [ ] Switch browser offline; add/edit evidence; reload; verify data remains accessible.
- [ ] Export ZIP and inspect manifest, original binary bytes and README.
- [ ] Confirm no network requests occur on initial load, capture, edit or export (browser DevTools Network panel).

## Firebase / hybrid acceptance (not yet validated)
- [ ] Confirm App Check is initialized and enforced; no debug token in public build.
- [ ] Click initialize on device only after explicit user action; capture SDK/model readiness or exact failure.
- [ ] With network disabled, run ONLY_ON_DEVICE; record the actual route and output. If unavailable, it must fail closed.
- [ ] Verify no cloud requests occur from ONLY_ON_DEVICE mode.
- [ ] Cloud action must show consent first; inspect request payload and verify it contains text only, not file bytes.
- [ ] Deny consent and verify no request occurs.
- [ ] Test cloud failure, quota failure and malformed model output; UI must preserve evidence and show a failure, not fabricate an answer.
- [ ] Verify AI draft is marked unverified and cannot silently overwrite a user description.

## Release / competition
- [ ] Add public GitHub/GitLab repository and Apache-2.0 license.
- [ ] Add hosted demo URL with no private secrets.
- [ ] Record a real English demo video no longer than 3 minutes; include English subtitles if needed.
- [ ] Verify all submission text is English and all screenshots/video match the actual build.
- [ ] Include summary of what was built during submission period.
- [ ] Review eligibility, geography, age, IP and device requirements against official rules; this package does not resolve personal eligibility.

## v2 offline/privacy/file-integrity acceptance
- [ ] Deploy on HTTPS (or run on localhost); open once online and wait for Service Worker activation.
- [ ] In DevTools > Application, confirm `/`, `/index.html`, and generated JS/CSS are in `claimkit-shell-v2`.
- [ ] Confirm no user evidence, Firebase/API/model request or AI response appears in Cache Storage.
- [ ] Close all app tabs, disable network, reopen the app, and verify shell loads. First visit without prior successful online load is expected to fail offline.
- [ ] Verify IndexedDB evidence records and original Blob bytes remain available after reload; test with a real binary and compare byte length/hash.
- [ ] Export ZIP; verify each original binary's SHA-256 and byte length against the manifest.
- [ ] Try filenames containing `../`, backslashes, control characters, Unicode and reserved punctuation; verify every archive entry stays under `evidence/` and is a flat filename.
- [ ] Trigger cloud AI and verify the consent dialog displays the exact description and original filename; cancel and confirm no request occurs; consent and verify only those two context fields are sent.
- [ ] Verify there are no Google Fonts network requests; typography uses system fonts.
