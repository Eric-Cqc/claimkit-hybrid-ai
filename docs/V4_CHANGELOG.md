# v4 changelog

- Replaced double-click-only description review with explicit keyboard-accessible Select, Review and Remove controls.
- Added explicit upload/storage disclosure and browser storage usage/persistence status.
- Requests persistent browser storage where supported; explains that eviction/clearing remains possible.
- Rolls back newly selected files in the current UI if the IndexedDB save fails.
- Restores local image previews from original IndexedDB Blobs after reload.
- Adds per-incident deletion from local IndexedDB.
- Makes export errors visible and avoids success logging when ZIP generation fails.
- Export README clarifies that hashes do not prove authenticity or capture provenance.
- AI responses now carry requested inference mode and SDK inferenceSource if present; missing SDK route attribution is explicitly reported as not-reported-by-sdk.
- Bumped Service Worker cache generation to v4.
- Added deterministic tests for the above source-level contracts.

Not validated in this environment: dependency installation/build, browser IndexedDB roundtrip with actual photos, fully disconnected first-visit behavior, live Firebase/App Check, on-device inference, cloud inference, screen-reader compatibility and real-user comparative outcomes.
