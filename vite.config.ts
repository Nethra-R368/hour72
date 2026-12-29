import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

/** Writes sw.js after the build, with the names of the files that were really made, so the app opens without a network. */
const offline = (): Plugin => ({
  name: 'offline',
  generateBundle(_, bundle) {
    const files = ['./', './icon.svg', ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `./${f}`)];
    const version = Object.keys(bundle).join().split('').reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const NAME = 'hour72-${version}';
const FILES = ${JSON.stringify(files)};
addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('hour72-') && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
// The page itself comes from the network when there is one, so a new version shows at once. Files with a hash in their name never change.
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit ?? fetch(e.request));
  e.respondWith(e.request.mode === 'navigate' ? fetch(e.request).catch(() => caches.match('./')) : saved());
});
` });
  },
});
export default defineConfig({ base: './', plugins: [offline()], build: { target: 'es2023', modulePreload: { polyfill: false } } });
