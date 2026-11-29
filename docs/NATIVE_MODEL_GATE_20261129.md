# ClaimKit native model acceptance

At the November 29, 2026 check, real windowed Chrome 158.0.8127.37 reported `unavailable` for both the English text and English text-plus-image inputs in a new signed-out profile. The 14.14 GB available on its profile volume was below Chrome’s 22 GB first-install requirement. The API probe created no model session and initiated no download. The current Mac has 18 GiB memory and 11 logical cores. No separate mounted external volume was found. [Probe output](nano-native-probe-20261129.json) · [Chrome requirements and native availability API](https://developer.chrome.com/docs/ai/prompt-api#review_the_hardware_requirements)

The same Mac’s actual Apple `SystemLanguageModel.default.availability` returned `unavailable(.deviceNotEligible)`. This observation is limited to macOS. The contest’s Apple path requires an iOS app with Firebase AI Logic and Apple Foundation Models. ClaimKit is a Web app. Google’s Android Gemini Nano path requires the native Android SDK and AICore. No installed Android Studio or `adb` was found during this check. The lowest-change verified path remains the existing Web build on an authorized Chrome Desktop device with Gemini Nano installed. [Contest rules §6](https://firebasehybridaihackathon.devpost.com/rules) · [Firebase Apple guide](https://firebase.google.com/docs/ai-logic/hybrid/ios/get-started) · [Android AICore guide](https://developer.android.com/ai/gemini-nano)

## Reproduce on Chrome Desktop

Use Python with Playwright and installed Chrome. Run from the ClaimKit source directory with the prebuilt static site. The browser exposes the real Prompt API and the script logs only its statuses and attempted external page hostnames. It exits with status `2` when the image-capable native model is unavailable or still needs downloading.

```bash
python3 tests/nano-browser-live.py --headed --site ./dist
```

For a real inference check, prepare a dedicated signed-out Chrome user-data directory using the official multimodal model steps on a supported device. Confirm the model is already installed before closing that Chrome window and reusing the directory. Build a clean source copy with the synthetic device-only settings below. No cloud attestation key is needed for the native probe.

```bash
VITE_FIREBASE_API_KEY=test-firebase-web-config \
VITE_FIREBASE_PROJECT_ID=claimkit-sdk-contract \
VITE_FIREBASE_APP_ID=1:123:web:synthetic \
  npm run build -- --outDir ./dist-native-check
python3 tests/nano-browser-live.py --headed --site ./dist-native-check \
  --test-profile /absolute/path/to/dedicated-unsigned-chrome-profile \
  --fixture ./test-fixtures/staged-water-mark.png
```

Once the native API reports `available`, the check prepares ClaimKit’s cached shell, attaches the included synthetic image, simulates offline at the browser context, and clicks the actual Firebase SDK interface controls. Success requires an SDK `on_device` source, complete structured fields, and zero attempted external page hosts. The inference branch is awaiting a device with the required model. Use an authorized Firebase project to verify real App Check, actual cloud inference, and judge access separately. [Firebase Web guide and model preparation](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [Full Firebase verification](FIREBASE_SDK_ACCEPTANCE_20261128.md)
