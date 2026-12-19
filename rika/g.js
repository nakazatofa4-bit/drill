/* 理科 集中トレーニング：新しい場所で動かすための下ごしらえ（sync.js より前に読む）
   - 写真は鍵付きで置いてあるので、Service Worker が開いて見せる（初めての端末では1回だけ読みなおす）
   - 理科の記録はいくつものキーに分かれているので、まとめて1つ（__rika_all）にして sync.js に渡す
   - サーバーやこれまでの記録から入った __rika_all は、開いたときに元のキーへ戻す */
(function () {
  'use strict';
  var P = 'rika-train-', VK = '__rika_all', XK = '__rika_exp', SKIP = { 'run': 1, '__t': 1 };
  var RN = Date.now.bind(Date), ST = window.setTimeout.bind(window), CT = window.clearTimeout.bind(window);
  var ls = null; try { ls = window.localStorage; } catch (e) {}
  var oSet = ls ? Storage.prototype.setItem : null;
  var raw = function (k, v) { try { oSet.call(window.localStorage, k, v); } catch (e) {} };
  var get = function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  var parse = function (s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };

  /* ---- 写真：Service Worker ---- */
  if ('serviceWorker' in navigator) {
    var sw = navigator.serviceWorker;
    if (!sw.controller) {
      var cover = function () {
        if (!document.body) return ST(cover, 50);
        var d = document.createElement('div');
        d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#101735;color:#fff;display:flex;align-items:center;justify-content:center;font:20px/1.7 -apple-system,BlinkMacSystemFont,"Hiragino Sans",sans-serif;text-align:center');
        d.textContent = '準備しています…';
        document.body.appendChild(d);
      };
      cover();
      var reloaded = false, go = function () { if (!reloaded) { reloaded = true; location.reload(); } };
      sw.addEventListener('controllerchange', go);
      sw.register('sw.js').then(function (r) { return sw.ready; }).then(function () { ST(function () { if (sw.controller) go(); }, 300); }).catch(function () {});
      ST(function () { if (sw.controller) go(); }, 4000);
    } else {
      sw.register('sw.js').catch(function () {}); /* 新しい版があれば入れかえる */
    }
  }
  if (!ls) return;

  /* ---- 開いたとき：まとめた記録（サーバーなどから入ったもの）を元のキーへ戻す ---- */
  var all = parse(get(VK));
  if (all && all.k && typeof all.at === 'number' && all.at > (Number(get(XK)) || 0)) {
    Object.keys(all.k).forEach(function (k) { if (typeof all.k[k] === 'string' && !SKIP[k]) raw(P + k, all.k[k]); });
    raw(XK, String(all.at));
  }

  /* ---- 保存されたら、まとめなおして __rika_all に入れる（sync.js がそれを送る） ---- */
  var PROG = /^(doc:state\/srs-|sessions$|stats$)/;
  var tm = null, bump = false;
  function build() {
    tm = null;
    var cur = parse(get(VK)) || {}, k = {}, n = 0;
    for (var i = 0; i < window.localStorage.length; i++) {
      var key = window.localStorage.key(i);
      if (!key || key.indexOf(P) !== 0) continue;
      var s = key.slice(P.length); if (SKIP[s]) continue;
      var v = get(key); if (v === null || v === 'null') continue;
      k[s] = v; n++;
    }
    var same = cur.k && JSON.stringify(cur.k) === JSON.stringify(k);
    if (same || !n) { bump = false; return; }
    var at = bump ? RN() : (cur.at || 0);
    bump = false;
    var o = JSON.stringify({ at: at, k: k });
    raw(XK, String(at));
    try { window.localStorage.setItem(VK, o); } catch (e) {}
  }
  Storage.prototype.setItem = function (key, v) {
    var r = oSet.call(this, key, v);
    try {
      if (this === window.localStorage && typeof key === 'string' && key.indexOf(P) === 0 && !SKIP[key.slice(P.length)]) {
        if (PROG.test(key.slice(P.length))) bump = true;
        CT(tm); tm = ST(build, 400);
      }
    } catch (e) {}
    return r;
  };

  /* ---- 問題の名前（スプレッドシートの「問題」の列） ---- */
  var nkey = function (s) { return String(s).normalize('NFKC').replace(/\s/g, ''); };
  window.__rikaLbl = function (id) {
    try {
      var p = String(id).split(':'), A = (window.TRAIN || []).filter(function (a) { return a.id === p[0]; })[0];
      if (!A) return String(id);
      var R = (A.rounds || []).filter(function (r) { return r.id + (r.ver ? 'v' + r.ver : '') === p[1]; })[0];
      if (!R) return A.name + ' ' + p.slice(1).join(' ');
      var Q = (R.qs || []).filter(function (q) { return nkey(q.no) === p[2]; })[0];
      var t = A.name + ' ' + (R.name || R.id) + (R.topic ? '（' + R.topic + '）' : '') + ' ' + (Q ? (/^\d+$/.test(nkey(Q.no)) ? '大問' + Q.no : Q.no) : p[2]);
      if (Q && p.length > 3) { var it = (Q.items || [])[Number(p[3])]; if (it && it.l) t += ' ' + it.l; }
      return t;
    } catch (e) { return String(id); }
  };
})();
