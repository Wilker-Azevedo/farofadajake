/* Service worker da Farofa da Jake.
   Ao publicar uma nova versão do index.html, aumente o número em VERSAO. */
const VERSAO = 'v13';
const CACHE = 'farofa-da-jake-' + VERSAO;
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './icons/pote-192.png',
  './icons/pote-512.png',
  './icons/pote-maskable-512.png',
  './icons/pote-apple-180.png',
  './icons/pote-favicon-64.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('farofa-da-jake-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Guarda também a biblioteca do Firebase, para o app abrir sem internet.
  const sdk = url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (url.origin !== self.location.origin && !sdk) return;

  // Páginas: abre na hora com a cópia guardada e busca a versão nova em segundo
  // plano. Versões novas chegam pela troca de VERSAO (o app recarrega sozinho).
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const rede = fetch(req).then(res => {
        if (res.ok) cache.put('./index.html', res.clone());
        return res;
      });
      const salvo = await cache.match('./index.html');
      if (salvo) { e.waitUntil(rede.catch(() => {})); return salvo; }
      return rede;
    })());
    return;
  }

  // Demais arquivos: cache primeiro, rede como reserva.
  e.respondWith(
    caches.match(req).then(m => m || fetch(req).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    }))
  );
});
