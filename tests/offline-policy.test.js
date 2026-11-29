import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');

test('service worker limits cache to first-party shell/static assets and excludes private/API routes', () => {
  for (const text of ['url.origin !== self.location.origin', 'PRIVATE_OR_REMOTE_PATH', "request.method !== 'GET'", 'PRIVATE_OR_REMOTE_PATH', 'READY_KEY', 'precache-manifest.json', "CACHE_PREFIX = 'claimkit-shell-'", 'skipWaiting', 'clients.claim', 'caches.delete']) assert.ok(sw.includes(text), text);
});
test('no Google Fonts external import remains', () => {
  assert.ok(!css.includes('fonts.googleapis.com'));
  assert.ok(!css.includes('fonts.gstatic.com'));
  assert.ok(css.includes('system-ui'));
});
test('cloud consent explicitly names both values sent', () => {
  assert.ok(main.includes('Item description: ${JSON.stringify(description)}'));
  assert.ok(main.includes('Original filename: ${JSON.stringify(filename)}'));
  assert.ok(main.includes('Do you explicitly agree to send these TWO fields'));
});
test('offline prerequisites are disclosed in the visible application', () => {
  assert.ok(main.includes('HTTPS or localhost'));
  assert.ok(main.includes('HTTPS or localhost'));
  assert.ok(main.includes('IndexedDB'));
});


test('UI never equates registration with readiness and only shows READY after worker handshake', () => {
  const prepare = main.indexOf('const result=await askWorkerForReadiness(worker);');
  const ready = main.indexOf("offlineUi('READY'");
  assert.ok(prepare >= 0 && ready > prepare);
  assert.ok(main.includes("offlineUi('PREPARING'"));
  assert.ok(main.includes("offlineUi('FAILED'"));
  assert.ok(main.includes('Retry offline preparation'));
  assert.ok(!main.includes("log('OFFLINE SHELL','Service worker registered"));
});

test('evidence review and selection are accessible without double-click-only interaction', () => {
  assert.ok(main.includes('data-review='));
  assert.ok(main.includes('data-select='));
  assert.ok(main.includes('aria-pressed='));
  assert.ok(!main.includes("ondblclick="));
});
test('upload disclosure warns about browser storage eviction and no automatic upload', () => {
  assert.ok(main.includes('Storage can be cleared or evicted by the browser'));
  assert.ok(main.includes('No automatic upload'));
  assert.ok(main.includes('navigator.storage?.persist?.()'));
  assert.ok(main.includes('navigator.storage?.estimate?.()'));
});
test('AI output distinguishes requested Firebase mode from SDK-reported inference source', async () => {
  const ai = await readFile(new URL('../src/firebase-ai.js', import.meta.url), 'utf8');
  assert.ok(ai.includes("requestedMode: 'ONLY_ON_DEVICE'"));
  assert.ok(ai.includes("requestedMode: 'ONLY_IN_CLOUD'"));
  assert.ok(ai.includes('const { inferenceSource } = result.response'));
  assert.ok(ai.includes("inferenceSource: inferenceSource || 'not-reported-by-sdk'"));
});
test('AI is unavailable without Firebase configuration and cloud call remains explicit', async () => {
  const ai = await readFile(new URL('../src/firebase-ai.js', import.meta.url), 'utf8');
  assert.ok(ai.includes('Firebase is not configured'));
  assert.ok(ai.includes('ONLY_IN_CLOUD'));
  assert.ok(main.includes('EXACT FIELDS SENT'));
});

test('AI UI presents requested mode and SDK inference source metadata', () => {
  assert.ok(main.includes('requestedMode:result.requestedMode'));
  assert.ok(main.includes('inferenceSource:result.inferenceSource'));
});
test('cloud AI readiness requires Firebase and App Check; the device toggle is independent', async () => {
  const ai = await readFile(new URL('../src/firebase-ai.js', import.meta.url), 'utf8');
  assert.ok(ai.includes('firebaseReady() && Boolean(enterpriseKey || v3Key)'));
  assert.ok(main.includes("$('#init-device').disabled=!aiConfigured"));
  assert.ok(main.includes("$('#cloud-ai').disabled=!cloudConfigured"));
});
