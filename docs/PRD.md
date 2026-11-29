# Product requirements — ClaimKit

## Product thesis
When a household discovers a leak or other home incident, the first job is preserving what the resident actually observed—not diagnosing the cause or estimating reimbursement. ClaimKit is a private-first, offline-capable evidence notebook that helps a resident collect original media, time-stamped descriptions and unresolved questions, then create a portable pack after review.

## Target user and moment
A resident has discovered water damage, may have poor connectivity or be under stress, and needs to capture evidence without making unsupported statements. The prototype does not assume the user has an insurer, policy, contractor, adjuster or claim number.

## Jobs to be done
- Capture photos/documents and factual notes while offline.
- Keep originals and evidence metadata together.
- Distinguish resident-confirmed facts from unreviewed AI suggestions.
- Export a portable bundle only when the user decides it is ready.
- Optionally use hybrid AI to structure the user's own text without turning guesses into facts.

## Non-goals
No leak diagnosis, source/cause attribution, brand/model recognition, valuation, repair estimate, coverage interpretation, policy advice, fraud scoring, insurer submission, contractor recommendation, guaranteed claim outcome, silent sync or automatic cloud backup.

## UX and states
1. Landing: plain-language privacy and purpose; local status.
2. Incident workspace: editable title, notes, original media register.
3. Evidence review: user can edit/confirm each description; original binary remains unchanged.
4. AI assist: user-triggered; ONLY_ON_DEVICE option fails closed; cloud action is separate and consent-gated. Draft output marked unverified.
5. Export: review before download; local ZIP includes manifest and original file bytes when present.
6. Failure: no Firebase config/model/offline? Core capture and ZIP export remain usable; log exact failure; no automatic cloud fallback.

## Data model
Incident: id, title, createdAt, updatedAt, status, notes, items[]. Evidence: id, name, MIME type, byte size, capturedAt, description, userConfirmed, blob. Manifest schemaVersion, export timestamp, classification, incident metadata, explicit disclaimer. Sample fixtures are marked DEMO and contain no purported real-world facts.

## Privacy and security
IndexedDB is the default store. No account or remote database is used. AI is not invoked at startup. The prototype sends only the selected text metadata to cloud AI after explicit confirmation; no photo bytes. Do not include secrets in the browser. Production requires App Check attestation, strict Firestore/Storage rules if sync is introduced, data minimization, deletion/export controls, retention policy, threat model and privacy review.

## Success metrics to validate
- Time to add first evidence item and complete a reviewable pack.
- Percentage of evidence records with explicit user review.
- Export success and integrity (file hashes/byte counts in a future version).
- Offline task completion without data loss across refresh/reopen.
- User comprehension of local/cloud status and consent.
- AI unsupported-claim rate in a blinded evaluation; target zero for prohibited claims, with human rejection rate measured.

## Risks
Browser storage quota/eviction; unsupported file formats; device incompatibility with Prompt API; slow first model download; ambiguous image interpretation; cloud consent fatigue; users treating drafts as authoritative; insurer-specific evidence requirements vary. Mitigations: export reminders, visible state, explicit review, no auto-submission, and conservative wording.
