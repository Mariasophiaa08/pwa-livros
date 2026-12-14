// Guarda as telas do app; os dados sempre vêm da API
const CACHE = 'estante-v1';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'config.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS))));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const doApp = ARQUIVOS.some((a) => new URL(a, self.location).pathname === url.pathname);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !doApp) return;
  // Rede primeiro; sem internet, usa o cache
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, copia));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
