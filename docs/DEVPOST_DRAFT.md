# ClaimKit — Evidence, in your hands

**Platform:** Web (Chrome)  
**Status:** Prototype. Live Firebase AI Logic, App Check, hosted deployment and real-user evaluation must be completed before claiming those capabilities.

## Problem and value proposition

After a home incident, residents need to preserve what they actually observed and retain the original files. ClaimKit explores a resident-controlled evidence notebook: local originals, user-authored notes, reviewable AI drafts and a portable ZIP handoff. It does not determine cause, value, liability, coverage or payout.

## What was built

The supplied v3 project pre-existed this revision. This revision adds accessible per-item selection and review controls, clearer local-storage and upload disclosures, browser persistence status, rollback after failed saves, per-incident deletion, safer export error handling and explicit SDK inference-source reporting. The existing v3 local evidence store, export flow, offline shell and Firebase AI Logic integration remain incorporated and must be disclosed as pre-existing work.

## Firebase AI Logic

The runtime integration imports Firebase AI Logic and makes distinct `ONLY_ON_DEVICE` and `ONLY_IN_CLOUD` requests. Local inference can accept JPEG/PNG image bytes on supported Chrome desktop configurations. Cloud inference is a separate, explicit-consent action and currently sends only the selected filename and description, not image bytes. No silent fallback is configured. The actual SDK-reported inference source is shown when available; otherwise the app labels it as not reported.

Firebase App Check is required. Do not claim a successful live request until a real Firebase project, enforced App Check and valid provider configuration have been tested.

## Privacy and limitations

Evidence remains in browser IndexedDB unless the user exports it or explicitly requests cloud AI. Browser storage may be evicted. A hash verifies byte integrity, not authenticity or capture provenance. No background sync, account, insurer submission or production deployment exists. Encircle is an established competitor; no superiority claim is made.

## What remains to verify

Chrome offline behavior with real photos, browser quota/eviction, App Check, on-device inference, cloud inference, accessibility with assistive technology, user comprehension and comparative usability.
