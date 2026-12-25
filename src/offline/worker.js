// The build fills in the version and the list of files; see vite.config.ts.
const CACHE = 'imagecore-__VERSION__';
const FILES = [/* files */];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('imagecore-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

/** The page itself comes from the network when there is one, so updates show at once. */
async function page(request) {
  const kept = () => caches.match('./');
  const slow = new Promise((done) => setTimeout(done, 4000)).then(kept);
  const fresh = fetch(request).catch(kept);
  return (await Promise.race([fresh, slow])) ?? fresh;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(request.mode === 'navigate' ? page(request) : caches.match(request).then((kept) => kept ?? fetch(request)));
});
