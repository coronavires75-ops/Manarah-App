/* =================== MANARAH PWA OFFLINE SERVICE WORKER (iOS / Windows / macOS / Linux) =================== */
const CACHE_NAME = 'manarah-pwa-v9.3.5';
const CORE_ASSETS = [
  './',
  './index.html',
  './tasmee.html',
  './download.html',
  './manifest.json',
  './icon.png',
  './icon-192.png',
  './apple-touch-icon.png',
  './bundled_meta.js',
  './ota_boot.js',
  './islamic_sites_db.js',
  './books_db.js',
  './stories_db.js',
  './muslimuna_features.js',
  './app_core.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== 'manarah-offline-media-v1').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept OTA manifest/payload checks or streaming audio/API mutations
  if (url.pathname.endsWith('ota-manifest.json') || url.pathname.endsWith('ota-payload.json')) {
    return;
  }

  // Same-origin core app files: Network-First so new deployments arrive immediately, with instant Offline fallback!
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  // Cross-origin Google Fonts & Quran API pages: Cache-First with background refresh for fast offline reading
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com') || url.hostname.includes('api.alquran.cloud')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const netFetch = fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});
