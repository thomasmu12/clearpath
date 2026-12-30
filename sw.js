// Network first, cache as fallback. Bump VERSION on every release.
const VERSION = 'clearpath-app-v23';
const ASSETS = ['./', './index.html', './css/app.css', './js/app.js', './js/version.js', './js/context.js', './js/dom.js', './js/logic.js', './js/store.js',
  './js/entries.js', './js/today.js', './js/history.js', './js/care.js', './js/settings.js', './js/extras.js', './js/cards.js', './js/cards-data.js',
  './js/render.js', './js/open-card.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './apple-touch-icon.png', './assets/icon-neutral.png',
  './assets/roses.jpg', './assets/sunset.jpg', './assets/after-dark.jpg', './privacy.html', './partner.html', './js/partner.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('message', event => { if (event.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', event => {
  // Only this app's own caches: other sites can share the same origin.
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => /^clearpath-(app|static)-/.test(k) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request, { cache: 'no-cache' }).catch(async () => {
    const cache = await caches.open(VERSION);
    return await cache.match(request, { ignoreSearch: true })
      || (request.mode === 'navigate' && !new URL(request.url).pathname.includes('/clinic/') ? cache.match('./index.html') : Response.error());
  }));
});
