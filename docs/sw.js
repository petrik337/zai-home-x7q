// Service worker: отдаёт файлы игры из памяти телефона, чтобы всё работало без интернета.
// Сами файлы скачивает main.js (с процентами на экране загрузки).
const CACHE = 'zai-game';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.cache === 'reload' || req.cache === 'no-store') return; // скачивание новой версии — напрямую из сети
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    let r = await c.match(req, { ignoreSearch: true });
    if (!r && req.mode === 'navigate') r = await c.match(new URL('./index.html', self.registration.scope).href);
    if (r) return r;
    try { return await fetch(req); } catch (err) { return new Response('offline', { status: 503 }); }
  })());
});
