/* حساباتي — Service Worker: يشتغل أوفلاين ويجيب التحديثات أول ما تكون متصلة */
const CACHE = 'hisabat-v1.2.1';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/styles.css?v=1.2.0',
  './assets/js/format.js?v=1.2.0',
  './assets/js/store.js?v=1.2.0',
  './assets/js/ui.js?v=1.2.0',
  './assets/js/access.js?v=1.2.0',
  './assets/js/lock.js?v=1.2.0',
  './assets/js/views-invoices.js?v=1.2.0',
  './assets/js/views-more.js?v=1.2.0',
  './assets/js/export.js?v=1.2.0',
  './assets/js/app.js?v=1.2.0',
  './assets/fonts/cairo-arabic.woff2',
  './assets/fonts/cairo-latin.woff2',
  './assets/icons/favicon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // access.json لازم يكون طازة دايمًا — مفيش كاش ولا تخزين
  if (url.pathname.endsWith('/access.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // صفحات التنقل: الشبكة الأول (عشان التحديث يوصل فورًا) والكاش احتياطي أوفلاين
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // الملفات الثابتة: الكاش الأول مع تحديث في الخلفية
  event.respondWith(
    caches.match(request).then((hit) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
