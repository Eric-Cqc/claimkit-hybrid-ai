# ClaimKit Hosting release acceptance

The repository includes a Firebase Hosting configuration for the Vite production build. HTML, the worker script and its manifests revalidate, while fingerprinted JavaScript and CSS can use long-lived browser caching. Each production worker uses its build's content digest and rejects a mismatched manifest before touching its cache. A successful installation creates a new cache while keeping the active cache available until activation. `IndexedDB` holds case files and is independent of these shell updates.

## Reproduce locally

Use a temporary checkout or source copy with no local Firebase credentials. Build once using `npm ci --ignore-scripts`, `npm test` and `npm run build`. To exercise the upgrade, append ` – revision B` inside the HTML `<title>` in the copy and run `npm run build -- --outDir release-b`. Leave the original A build in `dist`.

In the temporary copy, start the official CLI emulator with a demo project ID and no cloud configuration.

```sh
npm exec --yes --package=firebase-tools@15.37.0 -- firebase emulators:start --only hosting --project demo-claimkit --non-interactive
```

Use Chrome Desktop and a Python environment containing Playwright to exercise the under-test site. The script copies B into the temporary `dist` directory and intentionally serves a mismatched manifest before repairing it.

```sh
python3 tests/hosting-release-browser.py --dist ./dist --release-b ./release-b
```

Stop the emulator after the test. The current configuration uses loopback address `127.0.0.1` and port `5083`.

## Observed result

35 local Node tests passed. In the official Firebase Hosting emulator 15.37.0, Chrome 158 received the expected cache headers and completed both releases. The intentionally inconsistent update became redundant while the existing release remained available offline. After the valid update, the browser reported the new build from its controlling worker and reloaded that build offline with the synthetic case title intact. The raw browser assertions are in [the evidence record](hosting-release-evidence-20261129.json). The run used macOS with Node 26.5.0. The CLI's `superstatic` dependency warns that Node 20, 22 and 24 are its declared versions. The local evidence covers the tested browser and configuration.

## Authorized preview and submission checks

The CLI supports deploying a temporary preview channel. Once a Firebase project and its Web app are configured, the operator can build locally, select the specific authorized project, then deploy its Hosting preview. Register the resulting HTTPS hostname with the chosen reCAPTCHA provider before validating that origin. Preview channels have an expiry, so confirm that any link submitted by the entrant stays accessible during judging. Confirm build contents, anonymous access, real cloud generation with enforced App Check, real device inference and an offline reload in the preview.

The earliest deadline in the existing contest list is 2026-12-01 06:00 Beijing time. The rules require a public repository with an open-source license, a public YouTube demo, and a no-cost path for judges to test the project. Hosting is strongly encouraged. The local emulator checks the deployment setup only. This machine had about 15 GiB available on the Chrome profile volume, below the stated 22 GB for first-time installation. A real supported Chrome device and an authorized Firebase project remain necessary for verifying required inference and attestation.

Official references: [contest rules](https://firebasehybridaihackathon.devpost.com/rules), [Firebase Hosting configuration](https://firebase.google.com/docs/hosting/full-config), [local and preview Hosting](https://firebase.google.com/docs/hosting/test-preview-deploy), and [Chrome Prompt API hardware requirements](https://developer.chrome.com/docs/ai/prompt-api#review_the_hardware_requirements).
