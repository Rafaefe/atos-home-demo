// Service worker: guarda la app para que funcione sin internet.
// Estrategia "red primero": si el servidor local responde, usa la versión más nueva;
// si no hay red, responde desde la caché.

const CACHE = 'atos-home-demo-v2';
const ASSETS = [
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/state.js',
  'js/rules.js',
  'js/hub.js',
  'js/ui.js',
  'js/panel.js',
  'js/familyApp.js',
  'js/simulator.js',
  'escenas.html',
  'css/escenas.css',
  'js/escenas.js',
  'js/escenas-casa.js',
  'js/escenas-guion.js',
  'js/escenas-reloj.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const c = list[0];
      return c ? c.focus() : self.clients.openWindow('./#familia');
    }),
  );
});
