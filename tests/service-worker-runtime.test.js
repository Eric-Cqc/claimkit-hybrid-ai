import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');

function createHarness({ missing = [], delayPath = null, manifestAssets = ['/', '/index.html', '/assets/app.js', '/assets/app.css'] } = {}) {
  const listeners = {};
  const cacheData = new Map();
  let releaseDelayed;
  const delayed = delayPath ? new Promise(resolve => { releaseDelayed = resolve; }) : null;
  const cache = {
    async put(key, value) { cacheData.set(key, value); },
    async match(key) { return cacheData.get(typeof key === 'string' ? key : key.url); },
    async delete(key) { return cacheData.delete(key); }
  };
  const cacheStore = new Map();
  const caches = {
    async open(name) { cacheStore.set(name, cache); return cache; },
    async keys() { return [...cacheStore.keys()]; },
    async delete(name) { return cacheStore.delete(name); }
  };
  const manifest = { schema: 1, buildId: 'test-build', assets: manifestAssets };
  let skipWaitingCalls = 0;
  let claimCalls = 0;
  const self = {
    location: { origin: 'https://claimkit.test' },
    registration: { active: { state: 'activated' } },
    clients: { async claim() { claimCalls++; } },
    async skipWaiting() { skipWaitingCalls++; },
    addEventListener(type, fn) { listeners[type] = fn; }
  };
  async function fetchMock(url) {
    const path = new URL(url, self.location.origin).pathname;
    const fakeResponse = (body, status, responsePath) => ({
      ok: status >= 200 && status < 300, status, type: 'basic',
      url: new URL(responsePath, self.location.origin).href,
      async json() { return JSON.parse(body); },
      async text() { return body; },
      async clone() { return fakeResponse(body, status, responsePath); }
    });
    if (path === '/precache-manifest.json') return fakeResponse(JSON.stringify(manifest), 200, path);
    if (delayPath === path && delayed) await delayed;
    if (missing.includes(path)) return fakeResponse('missing', 404, path);
    return fakeResponse(`asset:${path}`, 200, path);
  }
  class FakeResponse {
    constructor(body, options={}) { this.body=body; this.status=options.status||200; this.ok=this.status>=200&&this.status<300; this.type='basic'; this.headers=options.headers||{}; }
    async json() { return JSON.parse(this.body); }
    async text() { return this.body; }
  }
  const context = { self, caches, fetch: fetchMock, URL, Response: FakeResponse, Promise, Set, Array, Error, JSON, console };
  vm.runInNewContext(source, context, { filename: 'sw.js' });
  return {
    listeners, cacheData, cacheStore, manifest, releaseDelayed,
    get skipWaitingCalls() { return skipWaitingCalls; },
    get claimCalls() { return claimCalls; },
    setWorkerState(state) { self.registration.active.state = state; },
    async dispatch(type, extra = {}) {
      let pending;
      const event = { ...extra, waitUntil(p) { pending = p; } };
      listeners[type](event);
      if (pending) await pending;
    },
    async install() { return this.dispatch('install'); }
  };
}

test('missing required build asset fails install and never declares cache ready', async () => {
  const h = createHarness({ missing: ['/assets/app.css'] });
  await assert.rejects(() => h.install(), /Required app-shell asset failed: \/assets\/app.css/);
  assert.equal(h.skipWaitingCalls, 0, 'skipWaiting must not run after partial precache');
  const cache = h.cacheStore.get('claimkit-shell-development');
  assert.ok(cache);
  assert.equal(await cache.match('/__claimkit_offline_ready_v4__'), undefined, 'no readiness marker on failure');
});

test('readiness is not declared while any required asset fetch is still pending', async () => {
  const h = createHarness({ delayPath: '/assets/app.js' });
  let settled = false;
  const installing = h.install().then(() => { settled = true; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled, false, 'install must still be pending while required asset is delayed');
  assert.equal(h.skipWaitingCalls, 0, 'worker must not activate before all assets finish');
  h.releaseDelayed();
  await installing;
  assert.equal(h.skipWaitingCalls, 1);
  const cache = h.cacheStore.get('claimkit-shell-development');
  const marker = await cache.match('/__claimkit_offline_ready_v4__');
  assert.ok(marker, 'readiness marker is written only after complete precache');
  const state = await marker.json();
  assert.equal(state.ready, true);
  assert.deepEqual(state.assets, h.manifest.assets);
});

test('worker readiness message reports ready only after complete cache verification', async () => {
  const h = createHarness();
  await h.install();
  let response;
  const port = { postMessage(value) { response = value; } };
  await h.dispatch('message', { data: { type: 'CHECK_OFFLINE_READY' }, ports: [port] });
  assert.equal(response.type, 'OFFLINE_STATUS');
  assert.equal(response.ready, true);
  assert.equal(response.requiredAssets, 4);
});

test('tampered or incomplete cache is reported not ready by handshake', async () => {
  const h = createHarness();
  await h.install();
  const cache = h.cacheStore.get('claimkit-shell-development');
  await cache.delete('/assets/app.js');
  let response;
  await h.dispatch('message', { data: { type: 'CHECK_OFFLINE_READY' }, ports: [{ postMessage(v) { response = v; } }] });
  assert.equal(response.ready, false);
  assert.equal(Array.from(response.missing).join(','), '/assets/app.js');
});

test('private evidence and remote origins are excluded from fetch interception', async () => {
  const h = createHarness();
  await h.install();
  const calls = [];
  h.listeners.fetch({
    request: { method: 'GET', url: 'https://claimkit.test/evidence/private.jpg', mode: 'cors' },
    respondWith(p) { calls.push(p); }
  });
  h.listeners.fetch({
    request: { method: 'GET', url: 'https://firebase.google.com/model-response', mode: 'cors' },
    respondWith(p) { calls.push(p); }
  });
  assert.equal(calls.length, 0, 'private evidence and cross-origin model response must not be cached/intercepted');
});


test('unsafe paths in the build manifest are rejected before activation', async () => {
  const h = createHarness({ manifestAssets: ['/', '/index.html', '/../private/evidence.jpg'] });
  await assert.rejects(() => h.install(), /Unsafe or unsupported precache path/);
  assert.equal(h.skipWaitingCalls, 0);
});


test('readiness handshake refuses a worker that is not activated', async () => {
  const h = createHarness();
  await h.install();
  // The harness exposes a worker registration state setter.
  h.setWorkerState('installing');
  let response;
  await h.dispatch('message', { data: { type: 'CHECK_OFFLINE_READY' }, ports: [{ postMessage(v) { response = v; } }] });
  assert.equal(response.ready, false);
});


test('activation refuses an incomplete cache and does not claim clients', async () => {
  const h = createHarness();
  await h.install();
  const cache = h.cacheStore.get('claimkit-shell-development');
  await cache.delete('/assets/app.css');
  await assert.rejects(() => h.dispatch('activate'), /Refusing activation: required assets missing/);
  assert.equal(h.claimCalls, 0);
});
