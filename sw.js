// Código do app: rede primeiro (atualiza sozinho), cópia local se não houver internet.
// MediaPipe e modelos: cópia local primeiro (são grandes e não mudam).
// Ao trocar a versão de vendor/ ou models/, mude o número de BIG.
const APP = 'app-v1', BIG = 'mediapipe-1.5.0';
const isBig = (url) => /\/(vendor|models)\//.test(new URL(url).pathname);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== APP && k !== BIG) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => e.waitUntil((async () => {
  let ok = true;
  for (const url of e.data.cache) {
    try {
      const c = await caches.open(isBig(url) ? BIG : APP);
      if (!(await c.match(url))) await c.add(url);
    } catch { ok = false; }
  }
  e.ports[0]?.postMessage(ok);
})()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;
  e.respondWith(isBig(request.url) ? cacheFirst(request) : networkFirst(request));
});

async function cacheFirst(request) {
  const c = await caches.open(BIG);
  const hit = await c.match(request.url);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.status === 200) await c.put(request.url, res.clone());
  return res;
}
async function networkFirst(request) {
  const c = await caches.open(APP);
  const key = request.url.split('?')[0];
  try {
    const res = await fetch(request, { signal: AbortSignal.timeout(4000) });
    if (res.status === 200) c.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = (await c.match(key)) ?? (request.mode === 'navigate' ? await c.match(new URL('./', self.registration.scope).href) : null);
    if (hit) return hit;
    throw err;
  }
}
