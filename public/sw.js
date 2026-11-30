/* ClaimKit v4: atomic app-shell precache. Never cache private evidence or remote responses. */
const CACHE_PREFIX = 'claimkit-shell-';
const BASE_PATH = '/';
const RELEASE_ID = 'development';
const CACHE_NAME = `${CACHE_PREFIX}${RELEASE_ID}`;
const MANIFEST_URL = `${BASE_PATH}precache-manifest.json`;
const READY_KEY = `${BASE_PATH}__claimkit_offline_ready_v4__`;
const PRIVATE_OR_REMOTE_PATH = /\/(api|evidence|uploads?|storage|firestore|identitytoolkit|securetoken|v1beta|models|generativelanguage|firebaseinstallations|appcheck)(\/|$)/i;

async function readManifest() {
  const response = await fetch(MANIFEST_URL, { cache: 'no-store', credentials: 'same-origin' });
  if (!response.ok || response.type !== 'basic') throw new Error(`Precache manifest unavailable (${response.status})`);
  const manifest = await response.json();
  if (manifest?.schema !== 1 || !Array.isArray(manifest.assets) || !manifest.assets.length || typeof manifest.buildId !== 'string') {
    throw new Error('Precache manifest is malformed or empty');
  }
  if (RELEASE_ID !== 'development' && manifest.buildId !== RELEASE_ID) {
    throw new Error('The precache manifest does not match this release');
  }
  const assets = [...new Set(manifest.assets)];
  for (const path of assets) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') ||
        path.includes('..') || PRIVATE_OR_REMOTE_PATH.test(path) ||
        new URL(path, self.location.origin).origin !== self.location.origin) {
      throw new Error(`Unsafe or unsupported precache path: ${String(path)}`);
    }
  }
  if (!assets.includes(BASE_PATH) || !assets.includes(`${BASE_PATH}index.html`)) throw new Error(`Precache manifest must include ${BASE_PATH} and ${BASE_PATH}index.html`);
  return { ...manifest, assets };
}

async function verifyCache(cache, assets) {
  const missing = [];
  for (const path of assets) if (!(await cache.match(path))) missing.push(path);
  return missing;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // A fresh versioned cache is populated completely before it can activate.
    const manifest = await readManifest();
    // Discard any partial cache left by a failed prior installation attempt.
    await caches.delete(CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    for (const path of manifest.assets) {
      const response = await fetch(path, { cache: 'no-store', credentials: 'same-origin' });
      if (!response.ok || response.type !== 'basic') {
        throw new Error(`Required app-shell asset failed: ${path} (${response.status})`);
      }
      const responseUrl = new URL(response.url || path, self.location.origin);
      if (responseUrl.origin !== self.location.origin || PRIVATE_OR_REMOTE_PATH.test(responseUrl.pathname)) {
        throw new Error(`Refusing to cache non-local/private asset: ${path}`);
      }
      await cache.put(path, response);
    }
    const missing = await verifyCache(cache, manifest.assets);
    if (missing.length) throw new Error(`App shell incomplete: ${missing.join(', ')}`);
    await cache.put(READY_KEY, new Response(JSON.stringify({
      ready: true, buildId: manifest.buildId, assets: manifest.assets
    }), { headers: { 'Content-Type': 'application/json' } }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const marker = await cache.match(READY_KEY);
    if (!marker) throw new Error('Refusing activation: offline precache readiness marker is missing');
    const state = await marker.json();
    const missing = await verifyCache(cache, state.assets || []);
    if (!state.ready || missing.length) throw new Error(`Refusing activation: required assets missing (${missing.join(', ')})`);
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'CHECK_OFFLINE_READY') return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const marker = await cache.match(READY_KEY);
      if (!marker) throw new Error('Readiness marker missing');
      const state = await marker.json();
      const missing = await verifyCache(cache, state.assets || []);
      const ready = state.ready === true && missing.length === 0 && self.registration.active?.state === 'activated';
      event.ports?.[0]?.postMessage({
        type: 'OFFLINE_STATUS', ready, buildId: state.buildId,
        requiredAssets: (state.assets || []).length, missing
      });
    } catch (error) {
      event.ports?.[0]?.postMessage({ type: 'OFFLINE_STATUS', ready: false, error: error.message, missing: [] });
    }
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || PRIVATE_OR_REMOTE_PATH.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch {
        const cache = await caches.open(CACHE_NAME);
        const marker = await cache.match(READY_KEY);
        if (!marker) return Response.error();
        const state = await marker.json();
        const missing = await verifyCache(cache, state.assets || []);
        if (missing.length) return Response.error();
        return (await cache.match(`${BASE_PATH}index.html`)) || (await cache.match(BASE_PATH)) || Response.error();
      }
    })());
    return;
  }
  // Only exact manifest-listed assets are cache-first. Do not cache arbitrary GETs.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const marker = await cache.match(READY_KEY);
    if (!marker) return fetch(request);
    const state = await marker.json();
    if (!(state.assets || []).includes(url.pathname)) return fetch(request);
    return (await cache.match(url.pathname)) || fetch(request);
  })());
});
