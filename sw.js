/* Civitech Planning - service worker: riceve il planning condiviso da WhatsApp e tiene l'app disponibile anche senza internet */
var APP = 'civitech-app-v39', SHARE = 'civitech-share';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('civitech-app-') === 0 && k !== APP; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url);
  /* file condiviso da un'altra app (WhatsApp, Email, File): lo metto da parte e apro l'app */
  if (req.method === 'POST' && u.pathname.slice(-13) === '/share-target') {
    e.respondWith((async function () {
      try {
        var fd = await req.formData(), f = fd.get('planning');
        if (f && typeof f !== 'string') {
          var c = await caches.open(SHARE);
          await c.put('shared-file', new Response(f, { headers: { 'Content-Type': f.type || 'application/pdf', 'X-Name': encodeURIComponent(f.name || 'planning.pdf') } }));
        }
      } catch (x) {}
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  /* pagine e file dell'app: prima la rete (versione piu' nuova), se manca internet l'ultima salvata */
  if (u.origin === self.location.origin) {
    e.respondWith(fetch(req).then(function (r) { if (r && r.ok) { var cp = r.clone(); caches.open(APP).then(function (c) { c.put(req, cp); }); } return r; }).catch(function () { return caches.match(req).then(function (m) { return m || caches.match(new URL('./', self.registration.scope).href) || caches.match(new URL('./index.html', self.registration.scope).href); }); }));
    return;
  }
  /* librerie e caratteri da internet: salvati la prima volta, poi disponibili anche offline */
  if (/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.open(APP).then(function (c) { return c.match(req).then(function (m) { return m || fetch(req).then(function (r) { c.put(req, r.clone()); return r; }); }); }));
  }
});
