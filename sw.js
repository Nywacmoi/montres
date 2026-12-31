// Garde l'app (pas vos données) en cache pour qu'elle s'ouvre vite, même sans réseau.
// Vos montres et photos sont dans le stockage de l'app (IndexedDB), jamais dans ce cache.
const VERSION = 'montres-v9';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const shell = url.origin === location.origin || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com');
  if (!shell) return;
  // Réseau d'abord pour la page (pour recevoir les mises à jour), cache en secours ; cache d'abord pour le reste
  if (req.mode === 'navigate') {
    const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put('./index.html', c)); } return r; });
    const local = () => caches.match('./index.html');
    // Réseau trop lent (plus de 3 s) ou absent : on ouvre la version gardée sur le téléphone
    const lent = new Promise(ok => setTimeout(ok, 3000)).then(local).then(r => r || net);
    e.respondWith(Promise.race([net, lent]).catch(() => local().then(r => r || Response.error())));
  } else {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); }
      return r;
    })));
  }
});
