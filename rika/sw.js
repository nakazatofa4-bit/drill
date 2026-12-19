/* 理科 集中トレーニング：写真はドライブにあるので、記録の受け取り口（Apps Script）から取ってきて見せる。
   一度見た写真はこの端末にとっておき、次からはすぐ出す */
var window = self;
importScripts('../config.js');
var EP = self.__GS_EP, IMG = 'rika-img-v1', BASE = new URL(self.registration.scope).pathname;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

var inflight = {};
function photo(url, rel) {
  return caches.open(IMG).then(function (c) {
    return c.match(url).then(function (hit) {
      if (hit) return hit;
      if (!inflight[url]) {
        inflight[url] = fetch(EP + '?a=img&p=' + encodeURIComponent('rika/' + rel), { redirect: 'follow' })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (!j || !j.ok || !j.b) return new Response('', { status: 404 });
            var s = atob(j.b), b = new Uint8Array(s.length);
            for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
            var res = new Response(b, { headers: { 'Content-Type': j.t || 'image/jpeg' } });
            return c.put(url, res.clone()).then(function () { return res; }, function () { return res; });
          })
          .then(function (r) { delete inflight[url]; return r; }, function (e) { delete inflight[url]; throw e; });
      }
      return inflight[url].then(function (r) { return r.clone(); });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin !== location.origin || u.pathname.indexOf(BASE) !== 0) return;
  if (!/\.(jpe?g|png)$/i.test(u.pathname)) return;
  var rel = decodeURIComponent(u.pathname.slice(BASE.length));
  e.respondWith(photo(u.origin + u.pathname, rel).catch(function () { return new Response('', { status: 503 }); }));
});
