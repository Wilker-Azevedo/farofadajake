/* Service worker da Farofa da Jake.
   Ao publicar uma nova versão do index.html, aumente o número em VERSAO. */
const VERSAO = 'v46';
const CACHE = 'farofa-da-jake-' + VERSAO;
// O que há de novo nesta versão: aparece no aviso de atualização do app.
const NOVIDADES = [
  'O aviso de atualização volta a aparecer também no aplicativo Android',
  'Cartão fidelidade de cliente sem telefone: no aplicativo, abre o WhatsApp com a imagem anexada para escolher o contato',
  'A tela de carregamento mostra em que etapa está e o rodapé mostra quanto tempo o sistema levou para abrir'
];
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './icons/logo-192.png',
  './icons/logo-512.png',
  './icons/logo-maskable-512.png',
  './icons/logo-apple-180.png',
  './icons/logo-favicon-64.png'
];

self.addEventListener('install', e => {
  // Na primeira instalação ativa na hora. Nas atualizações, espera a pessoa tocar em
  // "Instalar atualização" no aviso do app (mensagem 'atualizar').
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => { if (!self.registration.active) return self.skipWaiting(); }));
});

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.tipo === 'atualizar') self.skipWaiting();
  if (d.tipo === 'versao' && e.ports && e.ports[0]) e.ports[0].postMessage({ versao:VERSAO, novidades:NOVIDADES });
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
  // E a fonte do nome (Google Fonts), para o nome não mudar de letra sem internet.
  const fonte = url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com';
  if (url.origin !== self.location.origin && !sdk && !fonte) return;

  // Páginas: abre na hora com a cópia guardada e busca a versão nova em segundo
  // plano. Versões novas chegam pela troca de VERSAO (o app recarrega sozinho).
  // Só vale para o endereço do app (pasta ou index.html); abrir outro arquivo do
  // site (um ícone, o sw.js) vai direto para a rede e nunca é guardado como app.
  const raiz = new URL('./', self.location).pathname;
  const ehApp = url.origin === self.location.origin && (url.pathname === raiz || url.pathname === raiz + 'index.html');
  const ehHtml = res => (res.headers.get('content-type') || '').includes('text/html');
  if (req.mode === 'navigate') {
    if (!ehApp) return;
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const rede = fetch(req);
      // Guardar a cópia nova só termina depois de gravada (o navegador espera).
      const guardar = rede.then(res => res.ok && ehHtml(res) ? cache.put('./index.html', res.clone()) : null).catch(() => {});
      e.waitUntil(guardar);
      const salvo = await cache.match('./index.html');
      // Cópia guardada estragada (não é a página do app): ignora e usa a rede.
      if (salvo && ehHtml(salvo)) return salvo;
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
