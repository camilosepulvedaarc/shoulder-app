// Offline cache. release.mjs bumps VERSION and checks FILES.
const VERSION = 'shoulder-v3';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.json', 'icon-180.png', 'icon-512.png',
  'app.js', 'body.bin', 'body.js', 'care.js', 'content.js', 'figure.js', 'logic.js', 'plan.js', 'player.js', 'poses.js',
  'progress.js', 'props.js', 'sound.js', 'start.js', 'store.js', 'today.js', 'ui.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'fonts/host-grotesk-latin-wght-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  // Only clear this app's old caches: every GitHub Pages app on this account shares one origin.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('shoulder-') && k !== VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});
// Cache first, from this version only, so files from two versions never mix.
// A new version arrives whole, through the install above.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
