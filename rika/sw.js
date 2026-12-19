/* 理科 集中トレーニング：鍵付きの写真を開いて見せる（開いたものはこの端末にとっておく） */
var window = self;
importScripts('../config.js');
var EP = self.__GS_EP, IMG = 'rika-img-v1', KEYC = 'rika-key-v1', KEYURL = self.registration.scope + '__key';
var keyP = null;

function getKey() {
  if (keyP) return keyP;
  keyP = caches.open(KEYC).then(function (c) {
    return c.match(KEYURL).then(function (r) {
      if (r) return r.text();
      return fetch(EP + '?a=state&u=shunta&d=rkey', { redirect: 'follow' }).then(function (x) { return x.json(); }).then(function (j) {
        var h = j && j.ok && j.st && j.st.json;
        if (!h || !/^[0-9a-f]{64}$/.test(h)) throw new Error('no key');
        return c.put(KEYURL, new Response(h)).then(function () { return h; });
      });
    });
  }).then(function (h) {
    var b = new Uint8Array(32); for (var i = 0; i < 32; i++) b[i] = parseInt(h.substr(i * 2, 2), 16);
    return crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['decrypt']);
  });
  keyP.catch(function () { keyP = null; });
  return keyP;
}

self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim().then(function () { return getKey().catch(function () {}); })); });

function photo(req) {
  var url = req.url.split('#')[0].split('?')[0];
  return caches.open(IMG).then(function (c) {
    return c.match(url).then(function (hit) {
      if (hit) return hit;
      return Promise.all([getKey(), fetch(url + '.enc')]).then(function (a) {
        var key = a[0], r = a[1];
        if (!r.ok) return new Response('', { status: 404 });
        return r.arrayBuffer().then(function (buf) {
          return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 0, 12) }, key, new Uint8Array(buf, 12));
        }).then(function (pt) {
          var res = new Response(pt, { headers: { 'Content-Type': /\.png$/i.test(url) ? 'image/png' : 'image/jpeg', 'Cache-Control': 'max-age=31536000' } });
          c.put(url, res.clone()).catch(function () {});
          return res;
        });
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin !== location.origin || u.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;
  if (!/\.(jpe?g|png)$/i.test(u.pathname)) return;
  e.respondWith(photo(req).catch(function () { return new Response('', { status: 503 }); }));
});
