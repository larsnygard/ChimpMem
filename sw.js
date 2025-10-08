const CACHE_VERSION = 'v1';
const STATIC_CACHE = `chimp-static-${CACHE_VERSION}`;
const CORE_ASSETS = [
  'index.html',
  'style.css',
  'script.js',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(cache => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.startsWith('chimp-static-') && k !== STATIC_CACHE)
          .map(k => caches.delete(k))
    ))
  );
  self.clients.claim();
});

// Network-first for HTML, cache-first for others (with revalidation)
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(resp => {
        // Optionally update cache
        const copy = resp.clone();
        caches.open(STATIC_CACHE).then(c => c.put('index.html', copy));
        return resp;
      }).catch(() => caches.match('index.html'))
    );
    return;
  }

  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(req).then(cached => {
        const fetchPromise = fetch(req).then(networkResp => {
          if (networkResp.ok) {
            const clone = networkResp.clone();
            caches.open(STATIC_CACHE).then(c => c.put(req, clone));
          }
          return networkResp;
        }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
  }
});

