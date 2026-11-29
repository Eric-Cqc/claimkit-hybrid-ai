import test from 'node:test';
import assert from 'node:assert/strict';
import { offlinePrecacheManifest } from '../vite.config.js';

test('build manifest contains every emitted runtime asset plus HTML and PWA manifest', () => {
  const plugin = offlinePrecacheManifest();
  const emitted = new Map();
  plugin.generateBundle.handler.call({
    emitFile(asset) { emitted.set(asset.fileName, asset.source); }
  }, {}, {
    'index.html': { type: 'asset', fileName: 'index.html' },
    'entry.js': { type: 'chunk', fileName: 'assets/app-abc.js' },
    'style.css': { type: 'asset', fileName: 'assets/style-def.css' },
    'icon.svg': { type: 'asset', fileName: 'assets/icon.svg' },
    'font.woff2': { type: 'asset', fileName: 'assets/font.woff2' },
    'metadata.json': { type: 'asset', fileName: 'manifest.json' },
    '.vite/manifest.json': { type: 'asset', fileName: '.vite/manifest.json' },
    'map': { type: 'asset', fileName: 'assets/app.js.map' }
  });
  const manifest = JSON.parse(emitted.get('precache-manifest.json'));
  for (const asset of ['/', '/index.html', '/manifest.webmanifest', '/assets/app-abc.js', '/assets/style-def.css', '/assets/icon.svg', '/assets/font.woff2']) {
    assert.ok(manifest.assets.includes(asset), `manifest missing ${asset}`);
  }
  assert.ok(!manifest.assets.includes('/manifest.json'));
  assert.ok(!manifest.assets.includes('/.vite/manifest.json'));
  assert.ok(!manifest.assets.includes('/assets/app.js.map'));
  assert.match(manifest.buildId, /^[a-f0-9]{64}$/);
  assert.ok(emitted.get('sw.js').includes(`const RELEASE_ID = '${manifest.buildId}'`));
});

test('a change to HTML with the same filename issues a different worker release', () => {
  const plugin = offlinePrecacheManifest();
  function makeBuild(title) {
    const emitted = new Map();
    plugin.generateBundle.handler.call({ emitFile(asset) { emitted.set(asset.fileName, asset.source); } }, {}, {
      'index.html': { type: 'asset', fileName: 'index.html', source: `<title>${title}</title>` }
    });
    return emitted.get('sw.js');
  }
  assert.notEqual(makeBuild('Original'), makeBuild('Updated'));
  assert.equal(makeBuild('Updated'), makeBuild('Updated'));
});
