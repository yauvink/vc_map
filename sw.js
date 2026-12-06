// Service worker VC Map: офлайн-работа приложения и кэш просмотренных тайлов карты.
// VERSION синхронизирована с js/version.js — меняйте через tools/bump-version.sh
const VERSION = '1.8.0';
const CACHE_STATIC = `vcmap-static-${VERSION}`;
const CACHE_DATA = 'vcmap-data';
const CACHE_TILES = 'vcmap-tiles-v1';
const MAX_TILES = 4000;

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './css/app.css',
  './js/version.js',
  './js/app.js',
  './js/util.js',
  './js/storage.js',
  './js/progress.js',
  './js/sprite-layer.js',
  './js/ui/card.js',
  './js/ui/checklist.js',
  './js/ui/trophies.js',
  './js/ui/dialogs.js',
  './data/category-hints.js',
  './vendor/leaflet.css',
  './vendor/leaflet.js',
  './assets/atlas.png',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];
const DATA_FILES = ['./data/map-data.json', './data/progress-data.json'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const st = await caches.open(CACHE_STATIC);
    await st.addAll(STATIC_ASSETS);
    const dt = await caches.open(CACHE_DATA);
    await dt.addAll(DATA_FILES);
  })());
  // Новая версия активируется сразу (прогресс в localStorage не зависит от версии),
  // страница перезагрузится сама — не нужно ловить тост «Обновить»
  self.skipWaiting();
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => ![CACHE_STATIC, CACHE_DATA, CACHE_TILES].includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

let tilePuts = 0;
async function trimTiles() {
  const cache = await caches.open(CACHE_TILES);
  const keys = await cache.keys();
  const extra = keys.length - MAX_TILES;
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Тайлы mapgenie: cache-first, просмотренные районы доступны офлайн
  if (url.hostname === 'tiles.mapgenie.io') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_TILES);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const res = await fetch(request);
        if (res.ok || res.type === 'opaque') {
          cache.put(request, res.clone());
          if (++tilePuts % 200 === 0) trimTiles();
        }
        return res;
      } catch {
        return new Response('', { status: 504 });
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Данные: сначала сеть (чтобы обновления данных доезжали), без сети — кэш
  if (url.pathname.endsWith('.json') && url.pathname.includes('/data/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_DATA);
      try {
        const res = await fetch(request, { cache: 'no-cache' });
        if (res.ok) cache.put(request, res.clone());
        return res;
      } catch {
        return (await cache.match(request, { ignoreSearch: true })) || new Response('{}', { status: 503 });
      }
    })());
    return;
  }

  // Статика: из кэша текущей версии, иначе сеть
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_STATIC);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch {
      if (request.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
