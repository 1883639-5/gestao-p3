/* Service worker do Sistema P/3 — permite instalar como aplicativo.
   Estratégia: sempre busca na rede (dados sempre atuais); se estiver sem internet,
   usa a última cópia das telas do site. Dados do sistema (banco e arquivos) NUNCA são guardados. */
const CACHE = 'p3-v6.7.0';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    fetch(req).then(resp => {
      if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return resp;
    }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(r => r || caches.match('./index.html', { ignoreSearch: true })))
  );
});
