// Keeps the app's own files on the phone, so it opens at once and without signal.
// Change VERSION with every release: phones then fetch the new files and use them the next time the app opens.
const VERSION = 'fieldcol-7';
const FILES = ['./', 'app.css', 'app.js', 'config.js', 'icon.svg', 'icon-192.png', 'manifest.webmanifest', 'fonts/anek-latin-latin-wght-normal.woff2', 'fonts/anek-latin-latin-ext-wght-normal.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Other apps share this web address, so remove only this app's old files.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('fieldcol-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
