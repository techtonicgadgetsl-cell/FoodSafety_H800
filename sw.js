/* H800 service worker: offline app shell.
   Bump CACHE when pages change so phones pick up the new version. */
const CACHE = 'h800-v1';
const SHELL = [
  './', 'index.html', 'inspection.html', 'map.html', 'pmap.html', 'q.html',
  'qrsheet.html', 'report.html', 'setup.html', 'shop.html',
  'common.js', 'theme.js', 'style.css', 'firebase-config.js', 'geo-data.js',
  'manifest.json', 'icon.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Never cache Firebase/Auth/Firestore or map tiles: live data only.
  if (/googleapis\.com|firebaseio\.com|firestore|tile|arcgisonline|openstreetmap|cartocdn|nominatim/.test(url.hostname + url.pathname)) return;

  if (url.origin === location.origin) {
    // Network first for our pages/code so updates arrive, cache as offline fallback.
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request, {ignoreSearch: true})
          .then(hit => hit || caches.match('index.html')))
    );
    return;
  }

  // CDN libraries (Tailwind, Leaflet, Chart.js, Firebase compat): cache first.
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }))
  );
});
