# Official references and third-party attribution

- #BuildHybridAI official rules: https://firebasehybridaihackathon.devpost.com/rules
- Firebase AI Logic hybrid Web guide: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
- Firebase AI Logic hybrid configuration options: https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
- Firebase AI Logic general setup / App Check: https://firebase.google.com/docs/ai-logic/get-started
- Firebase JavaScript SDK package: https://www.npmjs.com/package/firebase
- JSZip: https://stuk.github.io/jszip/

The Firebase hybrid Web guide currently states that on-device inference requires Firebase AI Logic Web SDK v12.5.0+ and desktop Chrome 139+, uses Chrome's Prompt API, and supports single-turn text and text-plus-JPEG/PNG inputs. The guide requires `initializeDeviceModel()` following a user interaction and before requests. It documents `ONLY_ON_DEVICE` as an exception-raising mode when unavailable, and `ONLY_IN_CLOUD` as cloud-only. App Check is required for Firebase AI Logic; debug tokens must not be published.

The package references Firebase SDK with a compatible semver range (`^12.5.0`) and JSZip as external npm dependencies. No copied Encircle code, images or proprietary assets are included. Encircle is mentioned as a competitor only; current feature comparisons need first-party validation and a hands-on benchmark.


## v4 competition and Firebase documentation checked (2026-11-28)

- #BuildHybridAI official rules: https://firebasehybridaihackathon.devpost.com/rules
- #BuildHybridAI challenge page: https://firebasehybridaihackathon.devpost.com/
- Firebase AI Logic Web hybrid setup: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
- Firebase AI Logic Web hybrid configuration and inference source: https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
- Firebase AI Logic App Check: https://firebase.google.com/docs/ai-logic/app-check
- Firebase AI Logic SDK setup: https://firebase.google.com/docs/ai-logic/get-started
- Encircle official product, field documentation, help and export references are listed in `COMPETITOR_AND_EVALUATION.md`.

Official documentation is mutable. Recheck the rules and SDK pages immediately before submission. The project has not been configured against a Firebase project and no live model request has been made.
