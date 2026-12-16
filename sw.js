const VERSION = 'v62';
const CACHE = `billys-workout-${VERSION}`;
const ASSETS = [
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => 
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  // Only GETs are cacheable. Let POSTs (photo analysis, sync writes) go
  // straight to the network untouched.
  if (e.request.method !== 'GET') return;
  // Network-first for index.html so updates are always picked up
  if(e.request.url.endsWith('index.html') || e.request.mode === 'navigate'){
    e.respondWith(
      fetch(e.request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
          return response;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // v59: the Barlow fonts come from Google Fonts. Keep a copy the first time
  // they load so the app looks the same offline; without one, the page falls
  // back to the system font. Font files never change at a given URL.
  const host = new URL(e.request.url).hostname;
  if (host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com'){
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(response => {
        if (response.ok || response.type === 'opaque'){
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
        }
        return response;
      }))
    );
    return;
  }
  // Cache-first for static assets
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
