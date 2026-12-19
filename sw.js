// Offline cache. release.mjs bumps VERSION and checks FILES.
const VERSION = 'shoulder-v4';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.json', 'icon-180.png', 'icon-512.png',
  'app.js', 'body.bin', 'body.js', 'care.js', 'content.js', 'figure.js', 'logic.js', 'plan.js', 'player.js', 'poses.js',
  'progress.js', 'props.js', 'sound.js', 'start.js', 'store.js', 'today.js', 'ui.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'fonts/host-grotesk-latin-wght-normal.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Only clear this app's old caches: every GitHub Pages app on this account shares one origin.
    const old = (await caches.keys()).filter((k) => k.startsWith('shoulder-') && k !== VERSION);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    // Versions 1 to 3 can stay on screen after an update, so reload them from here. A workout in progress is saved.
    if (!old.some((k) => /^shoulder-v[123]$/.test(k))) return;
    for (const c of await self.clients.matchAll({ type: 'window' })) if (c.url.startsWith(self.registration.scope)) c.navigate(c.url).catch(() => {});
  })());
});
// Cache first, from this version only, so files from two versions never mix.
// A new version arrives whole, through the install above.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
