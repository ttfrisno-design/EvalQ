// Service worker : fonctionnement hors connexion (cache de l'application).
const VERSION = 'evalq-v17';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/referentiel.js',
  './js/charts.js',
  './js/pdf.js',
  './js/import.js',
  './js/util.js',
  './js/crypto.js',
  './js/lock.js',
  './js/sync.js',
  './js/atelier.js',
  './js/config.js',
  './js/media.js',
  './js/sigpad.js',
  './js/pfmp.js',
  './js/pfmp-ref.js',
  './js/pfmp-form.js',
  './js/pfmp-views.js',
  './js/pfmp-pdf.js',
  './js/export.js',
  './js/mail.js',
  './js/forms-ref.js',
  './js/forms-pdf.js',
  './js/forms-views.js',
  './js/rubriques.js',
  './js/bac.js',
  './eleve.html',
  './confidentialite.html',
  './vendor/chart.umd.min.js',
  './vendor/jspdf.umd.min.js',
  './vendor/jspdf.plugin.autotable.min.js',
  './vendor/xlsx.mini.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors connexion.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
