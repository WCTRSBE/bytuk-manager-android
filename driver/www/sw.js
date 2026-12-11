/* BY TUK Driver — service worker: instala a app, abre sem rede e trata os toques nas notificações */
const CACHE = 'bytuk-driver-v28';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './vendor/supabase.js', './assets/3d/bell.webp', './assets/3d/driver-ok.webp', './assets/3d/driver-rain.webp', './assets/3d/driver-cold.webp', './assets/3d/driver-hot.webp', './assets/3d/coin.webp', './assets/3d/star.webp', './assets/3d/pin.webp', './assets/3d/tuktuk.webp', './assets/3d/calendar.webp', './assets/3d/clock.webp', './assets/3d/check.webp', './vendor/maplibre-gl-csp.js', './vendor/maplibre-gl-csp-worker.js', './vendor/maplibre-gl.css', './vendor/btmap.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-64.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Dados em tempo real (Supabase, tempo, rotas, moradas): nunca guardar em cache
  if (/supabase\.co|open-meteo|project-osrm|nominatim/.test(url.hostname)) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // Ficheiros da app, fontes e mosaicos do mapa: cache primeiro, atualiza em segundo plano
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com|basemaps\.cartocdn\.com|tiles\.openfreemap\.org/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});

// Toque na notificação de novo pedido: abre/foca a app e passa o pedido
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.id;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list[0];
    if (c) { c.postMessage({ type: 'notif', id, action: e.action || 'open' }); return c.focus(); }
    return self.clients.openWindow('./');
  }));
});

// Notificação push (servidor → telemóvel), também com a app fechada
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'BY TUK', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '🔔 Novo pedido BY TUK', {
    body: d.body || 'Tem um novo pedido à espera.',
    tag: d.id ? 'req-' + d.id : 'bytuk',   // mesma etiqueta da notificação da app → nunca duplica
    renotify: true, requireInteraction: true,
    vibrate: [500, 180, 500, 180, 700],
    icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png',
    data: { id: d.id || null, code: d.code || null },
  }));
});
