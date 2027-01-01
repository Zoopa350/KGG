// Service Worker: lädt mit Internet immer die neueste Fassung von GitHub, ohne Internet die zuletzt gespeicherte.
const CACHE = 'kgg-20270101-094422';
const FILES = ['./', './index.html', './uebungsbatterie.xlsx', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const WAIT = 5000; // ms, danach gespeicherte Fassung zeigen (schlechtes WLAN)

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kgg-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const nav = req.mode === 'navigate';
  const net = caches.open(CACHE).then(cache => fetch(nav ? req.url : req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); return cache.put(nav ? './index.html' : req, copy).then(() => res); }
    return res;
  }));
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = () => cache.match(nav ? './index.html' : req, { ignoreSearch: true });
    const late = new Promise(r => setTimeout(r, WAIT)).then(saved);
    try {
      const res = await Promise.race([net, late.then(hit => hit || net)]);
      if (res.ok) return res;
      return (await saved()) || res;
    } catch (err) {
      const hit = await saved();
      if (hit) return hit;
      throw err;
    }
  })());
});
