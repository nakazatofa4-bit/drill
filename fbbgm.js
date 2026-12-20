/* BGM：グーグルドライブから読み込み、この端末に保存して2回目からはすぐ鳴らす */
(function () {
  var CN = 'fb-bgm-v1';
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  window.__bgmFetch = function (url) {
    var m = /(?:^|\/)bgm\/(bgm\d+|rika_[ab])\.mp3$/.exec(String(url || ''));
    var EP = window.__GS_EP;
    if (!m || !EP) return fetch(url);
    var key = new URL('../media/bgm/' + m[1] + '.mp3', location.href).href;
    var get = function () {
      return fetch(EP + '?a=img&p=' + encodeURIComponent('bgm/' + m[1] + '.mp3'))
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok || !j.b) throw new Error('none');
          var res = new Response(b64(j.b), { headers: { 'Content-Type': 'audio/mpeg' } });
          var cp = res.clone();
          if (window.caches) caches.open(CN).then(function (c) { return c.put(key, cp); }).catch(function () {});
          return res;
        });
    };
    if (!window.caches) return get();
    return caches.open(CN).then(function (c) { return c.match(key); })
      .then(function (r) { return r || get(); }, get);
  };
})();
