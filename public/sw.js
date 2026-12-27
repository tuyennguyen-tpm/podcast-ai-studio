// Service worker tối giản cho PWA — ưu tiên mạng để luôn nhận bản cập nhật mới nhất
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.url.includes('/api/')) return;
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
