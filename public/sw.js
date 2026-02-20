// T-800 Vision Scanner - Service Worker
// Provides offline shell and installability on Android

const CACHE_NAME = 't800-vision-v2';
const SHELL_ASSETS = [
  '/',
  '/index.html',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Network-first for all requests (app needs live camera + API)
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
