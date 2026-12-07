/* Service worker do Aprisco: guarda o app no aparelho para abrir rápido e mesmo com internet fraca.
   Os DADOS da igreja não são guardados aqui: vêm sempre do banco (Supabase).
   - página: busca na rede primeiro (pega versões novas); sem rede, usa a cópia guardada
   - arquivos do app (/assets/, com nome que muda a cada versão): cópia guardada primeiro
   - fontes do Google: cópia guardada primeiro */
const CACHE = 'aprisco-v1';
const ESSENCIAL = ['/', '/manifest.webmanifest', '/icones/icone-192.png', '/icones/favicon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESSENCIAL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const guarda = async (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(CACHE); await c.put(req, res.clone()); } return res; };
const guardadoPrimeiro = async req => (await caches.match(req)) || guarda(req, await fetch(req));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      e.respondWith(fetch(req).then(r => guarda('/', r)).catch(async () => (await caches.match('/')) || Response.error()));
      return;
    }
    if (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/icones/')) { e.respondWith(guardadoPrimeiro(req)); return; }
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(guardadoPrimeiro(req));
});
