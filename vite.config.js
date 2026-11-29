import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function offlinePrecacheManifest() {
  return {
    name: 'claimkit-offline-precache-manifest',
    generateBundle: {
      order: 'post', // Vite must emit index.html before we fingerprint it.
      handler(_options, bundle) {
        const assets = ['/', '/index.html', '/manifest.webmanifest'];
        const digest = createHash('sha256');
        const worker = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8');
        digest.update(worker);
        digest.update(readFileSync(new URL('./public/manifest.webmanifest', import.meta.url)));
        for (const filename of Object.keys(bundle).sort()) {
          const output = bundle[filename];
          const file = output.fileName;
          // Source maps and Vite metadata are excluded from the public release.
          if (!file || /\.map$/i.test(file) || file.startsWith('.vite/') || file === 'manifest.json' || file === 'precache-manifest.json') continue;
          assets.push('/' + file.replace(/^\/+/, ''));
          digest.update(JSON.stringify(file));
          digest.update(output.type === 'chunk' ? output.code ?? '' : output.source ?? '');
        }
        const unique = [...new Set(assets)].sort();
        const buildId = digest.digest('hex');
        this.emitFile({
          type: 'asset',
          fileName: 'precache-manifest.json',
          source: JSON.stringify({ schema: 1, buildId, assets: unique }, null, 2)
        });
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: worker.replace("const RELEASE_ID = 'development';", `const RELEASE_ID = '${buildId}';`)
        });
      }
    }
  };
}

export default {
  plugins: [offlinePrecacheManifest()],
  build: { manifest: true }
};
