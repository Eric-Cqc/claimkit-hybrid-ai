# ClaimKit Firebase SDK acceptance

Verified on November 28, 2026 with Firebase Web SDK 12.19.0 and Chrome 158. The app uses Firebase AI Logic. Cloud attestation and model output still require testing in an authorized Firebase project and on a supported device.

The device model uses `ONLY_ON_DEVICE` and supplies a JSON response constraint to Chrome’s Prompt API. The cloud model uses `ONLY_IN_CLOUD` with `gemini-3.5-flash-lite` and the same four response fields. Both routes validate the returned draft. The cloud path is initialized after per-request consent and calls App Check before it sends draft inputs. An App Check failure leaves the generation request unsent. The device model uses a separate Firebase app instance and does not load reCAPTCHA.

## Checks

1. Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. Capture and export should remain available without Firebase settings. The app should present three disabled AI controls.
2. To repeat the SDK wiring check with installed Chrome and Python Playwright, build a copy using only the synthetic credentials below. Run the test from this source directory. The included picture is synthetic.

   ```sh
   VITE_FIREBASE_API_KEY=test-firebase-web-config \
   VITE_FIREBASE_PROJECT_ID=claimkit-sdk-contract \
   VITE_FIREBASE_APP_ID=1:123:web:synthetic \
   VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=test-enterprise-site-key \
     npm run build -- --outDir ./dist-sdk-contract
   python3 tests/firebase-browser-contract.py --site ./dist-sdk-contract --fixture ./test-fixtures/staged-water-mark.png
   ```

   The test runs the real SDK through the app controls. It replaces the Chrome Prompt API and intercepts all external requests. It asserts that the requested device schema and decoded PNG reach the Prompt API boundary. It also checks zero external requests for device inference and cancelled consent, passing fixture attestation before a text-only cloud request, and no cloud model request after simulated attestation rejection. Neither account credentials nor actual provider requests are used.

## Live acceptance required

1. In the authorized Firebase project, enable Gemini Developer API through Firebase AI Logic and register the Web app. Register a reCAPTCHA Enterprise site key for the HTTPS demo origin and keep App Check enforced. Use the local `.env.example` names for setup.
2. On a supported Chrome Desktop device, verify installation of the on-device model. The November 29 native probe found Chrome reported text and image input unavailable, with 14.14 GB free on the profile volume. The [native acceptance guide](NATIVE_MODEL_GATE_20261129.md) includes a rerunnable check for a prepared test device.
3. Add the included synthetic image, initialize using the app button, run the device action and check SDK source `on_device` and the resulting JSON. With the site prepared and the model present, repeat after disconnecting. Inspect request origins and status only. Hide auth/App Check values and evidence fields from logs.
4. Restore connectivity. Reject consent and verify no verification or model traffic. Then accept a cloud request for the same synthetic file and check actual App Check metrics and source `in_cloud`. Confirm the app sends only the selected filename and description using synthetic data.
5. Confirm that judges can test the intended build at no cost, and prepare the public source and video links. The two captured route fixtures do not establish the live functionality required by the rules.

Official references are [the contest rules](https://firebasehybridaihackathon.devpost.com/rules), [the hybrid Web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started), [structured output configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output), [Firebase AI Logic App Check](https://firebase.google.com/docs/ai-logic/app-check), and [Chrome’s built-in model requirements](https://developer.chrome.com/docs/ai/get-started).
