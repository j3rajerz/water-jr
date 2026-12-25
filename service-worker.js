/* Change VERSION on every release so users get the update notice. */
const VERSION = 'jr-1.5.0';
const SHELL = ['./', 'index.html', 'manifest.json', 'data/locations.json',
  'css/main.css', 'css/mobile.css', 'css/desktop.css', 'css/animations.css',
  ...['storage', 'calendar', 'weather-api', 'weather-models', 'forecast', 'notifications', 'location', 'charts', 'map', 'blend', 'observations', 'voice', 'verify', 'extras', 'fallback', 'app'].map(n => `js/${n}.js`),
  'assets/logo/jr-logo.png', 'assets/images/hero-yazd.jpg', 'assets/icons/icon-192.png'];
const CDN = ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js', 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css', 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(async c => {
  await c.addAll(SHELL);
  await Promise.allSettled(CDN.map(u => c.add(u)));
})));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('jr-') && x !== VERSION).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const isStatic = u.origin === location.origin || u.hostname === 'cdn.jsdelivr.net';
  // Weather APIs and map tiles go straight to the network; forecasts are cached (with timestamp) by the app.
  if (e.request.method !== 'GET' || !isStatic) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: u.origin === location.origin }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow('./')); });
