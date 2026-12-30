// Clinic edition offline cache. It contains no partner-card code or wording.
const VERSION = 'clearpath-clinic-v5';
const ASSETS = ['./', './index.html', './manifest.webmanifest', '../css/app.css', '../js/app.js', '../js/version.js', '../js/context.js', '../js/dom.js', '../js/logic.js',
  '../js/store.js', '../js/entries.js', '../js/today.js', '../js/history.js', '../js/care.js', '../js/settings.js',
  '../icon.svg', '../icon-192.png', '../apple-touch-icon.png', './privacy.html'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('message', event => { if (event.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('clearpath-clinic-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request, { cache: 'no-cache' }).catch(async () =>
    (await (await caches.open(VERSION)).match(request, { ignoreSearch: true })) || Response.error()));
});
