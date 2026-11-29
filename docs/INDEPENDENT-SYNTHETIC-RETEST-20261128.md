# Independent synthetic-data retest — 2026-11-28

This is a local prototype, not a verified Firebase AI Logic or App Check integration. No real incident data, credentials, production project, deployment or model request was used.

## Defect reproduced and fixed

A quick sequence of editing a case title and notes followed by importing files could lose the notes after refresh. The cause was an asynchronous save/load/render racing with edits. Typed changes now update the active record on input, writes are serialized from snapshots, and renders do not replace a focused text field. Export waits for pending saves. If a save fails, the activity log reports failure; instantaneous browser/process termination during an in-flight write is not guaranteed to preserve edits.

The export also omitted transient in-browser preview URLs from its manifest and fixed literal `\\n` characters in its readme and missing-binary placeholders, so those documents contain actual line breaks.

## Browser checks

A locally served production build in a dedicated browser test context received a synthetic 68-byte PNG and a 26-byte text file. Rapidly entered notes survived refresh and closing/reopening the page in the same browser context. After service-worker READY, Playwright's browser context was set offline, the page reloaded and an evidence ZIP was downloaded. Python inspection checked both original byte sequences, sizes, recorded SHA-256 hashes, notes, and absence of preview URLs. In a separate synthetic demo export, both absent originals had `fileIncluded: false`, null hashes and clearly marked text placeholders; text used real line breaks. A further immediate reload after typing retained the test note once; this is not a durability guarantee for all timing or failures.

With Firebase/App Check unconfigured, both online and browser-emulated offline views displayed AI unavailable, the on-device button was disabled, and the output read “No AI output. No AI request has been made.” No AI call was attempted.

## Reproduction

From a clean extraction, `npm ci --ignore-scripts --no-audit --no-fund`, `npm test`, and `npm run build` all completed successfully on this machine. The lockfile was generated separately from the project's symlinked dependency directory. Start the production preview on loopback, add non-sensitive synthetic evidence and notes, wait for the file-save activity and offline READY indication, then test reload/offline/export and inspect ZIP bytes and hashes. Do not use a private case for this experiment.

The observed checks are a single-browser local result, not exhaustive device/large-file/quota/crash testing; IndexedDB can be evicted. Offline app-shell availability is not offline AI. Real Firebase configuration, App Check verification, actual supported on-device inference, public judge access, video and contest eligibility remain unverified. Existing competing products also remain a substantial challenge.
