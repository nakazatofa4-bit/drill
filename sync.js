/* ドリル共通：記録をスプレッドシートへ自動で送る（ドリル本体の動きは変えない）
   ページの <head> の最初で読み込む。設定は window.__GS_CFG = {d:ドリルID, n:ドリル名, sk:記録のキー, ad:読み取り方}
   - 子どもは URL の ?u=shunta / ?u=mai で決まる（一度開けば端末が覚える）
   - ドリルが記録を保存するたびに、1問1行の記録と記録まるごとを送る（ボタン不要）
   - 送れなかった分は端末に取っておき、あとで送る
   - 別の端末で進んだ記録がサーバーにあれば、開いたときにこの端末へ入れて1回だけ読みなおす */
(function () {
  'use strict';
  var C = window.__GS_CFG, EP = window.__GS_EP;
  if (!C || !C.sk || !EP) return;
  var SK = C.sk, D = C.d, LK = C.lk || null, ATK = C.atk || 'at', ready = false;
  var RN = Date.now.bind(Date), now = function () { return RN(); };
  var ST = window.setTimeout.bind(window), SI = window.setInterval.bind(window), CT = window.clearTimeout.bind(window);
  var parse = function (s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
  var atOf = function (raw) { var o = parse(raw); return o && typeof o[ATK] === 'number' ? o[ATK] : 0; };
  var MK = '__gs_at_' + D;
  /* 記録に時刻が入っていないドリルは、この端末で最後に保存した時刻を使う */
  var atLocal = function (raw) { var a = atOf(raw); if (a) return a; var m = Number(lsGet(MK)) || 0; return raw ? m : 0; };

  /* ---- 端末の保存場所（使えないときは、ページを開いている間だけのメモリで代用） ---- */
  var ls = null;
  try { ls = window.localStorage; ls.setItem('__gs_t', '1'); ls.removeItem('__gs_t'); } catch (e) { ls = null; }
  var origSet;
  if (ls) {
    if (!Storage.prototype.__gsOrigSet) Storage.prototype.__gsOrigSet = Storage.prototype.setItem;
    origSet = function (k, v) { return Storage.prototype.__gsOrigSet.call(window.localStorage, k, v); };
    Storage.prototype.setItem = function (k, v) {
      var err = null;
      try { Storage.prototype.__gsOrigSet.call(this, k, v); } catch (e) { err = e; }
      try { if (this === window.localStorage && k === SK) onSave(String(v)); else if (this === window.localStorage && LK && k === LK) onLog(String(v)); } catch (e) {}
      if (err) throw err;
    };
  } else {
    var mem = {};
    var poly = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
      setItem: function (k, v) { mem[k] = String(v); if (k === SK) { try { onSave(String(v)); } catch (e) {} } else if (LK && k === LK) { try { onLog(String(v)); } catch (e) {} } },
      removeItem: function (k) { delete mem[k]; },
      clear: function () { mem = {}; },
      key: function (i) { return Object.keys(mem)[i] || null; }
    };
    Object.defineProperty(poly, 'length', { get: function () { return Object.keys(mem).length; } });
    try { Object.defineProperty(window, 'localStorage', { value: poly, configurable: true }); } catch (e) {}
    ls = poly;
    origSet = function (k, v) { mem[k] = String(v); };
  }
  var lsGet = function (k) { try { return ls.getItem(k); } catch (e) { return null; } };
  var lsPut = function (k, v) { try { origSet(k, v); } catch (e) {} };

  /* ---- 子ども（URL の ?u= を端末が覚える） ---- */
  var KIDS = { shunta: 1, mai: 1 };
  var u = null;
  try { u = new URLSearchParams(location.search).get('u'); } catch (e) {}
  if (u && KIDS[u]) lsPut('__gs_kid', u); else u = lsGet('__gs_kid');
  if (!u || !KIDS[u]) return; /* 子どもが分からないときは送らない（ドリルはそのまま使える） */


  /* ---- 駿太：ドリルから離れたら止める（音・時間・問題）。離れた時刻と長さを記録 ---- */
  var GUARD = (u === 'shunta' && C.guard !== false);
  var away = false, awayWhy = '', awayAt = 0, offset = 0, hadFs = false, held = [], heldId = {}, medias = [], ctxs = [], resumeMedia = [];
  var vnow = function () { return away ? awayAt - offset : RN() - offset; };
  if (GUARD) {
    /* 時計：離れているあいだは進まない */
    try { Date.now = function () { return vnow(); }; } catch (e) {}
    try { var pn = performance.now.bind(performance), p0 = pn() - RN(); performance.now = function () { return vnow() + p0; }; } catch (e) {}
    /* タイマー：離れているあいだは動かさない（もどったら続きから） */
    var oST = window.setTimeout, oSI = window.setInterval, oCT = window.clearTimeout, oCI = window.clearInterval, oRAF = window.requestAnimationFrame;
    window.setTimeout = function (fn, ms) {
      if (typeof fn !== 'function') return oST.apply(window, arguments);
      var a = Array.prototype.slice.call(arguments, 2), id = 0;
      id = oST.call(window, function () { if (away) { heldId[id] = 1; held.push({ id: id, f: function () { fn.apply(window, a); } }); } else fn.apply(window, a); }, ms);
      return id;
    };
    window.clearTimeout = function (id) { if (heldId[id]) { delete heldId[id]; held = held.filter(function (h) { return h.id !== id; }); } return oCT.call(window, id); };
    window.setInterval = function (fn, ms) {
      if (typeof fn !== 'function') return oSI.apply(window, arguments);
      var a = Array.prototype.slice.call(arguments, 2);
      return oSI.call(window, function () { if (!away) fn.apply(window, a); }, ms);
    };
    window.clearInterval = function (id) { return oCI.call(window, id); };
    if (oRAF) window.requestAnimationFrame = function (fn) { return oRAF.call(window, function (t) { if (away) held.push({ id: -1, f: function () { window.requestAnimationFrame(fn); } }); else fn(t); }); };
    /* 音：見つけた音はすべて止める */
    try {
      var MP = HTMLMediaElement.prototype, oPlay = MP.play;
      MP.play = function () { if (medias.indexOf(this) < 0) medias.push(this); if (away) { if (resumeMedia.indexOf(this) < 0) resumeMedia.push(this); return Promise.resolve(); } return oPlay.apply(this, arguments); };
      ['AudioContext', 'webkitAudioContext'].forEach(function (nm) {
        var A = window[nm]; if (!A) return;
        var W = function () { var c = new (Function.prototype.bind.apply(A, [null].concat(Array.prototype.slice.call(arguments))))(); ctxs.push(c); if (away) { try { c.suspend(); } catch (e) {} } return c; };
        W.prototype = A.prototype; window[nm] = W;
        var oRes = A.prototype.resume; A.prototype.resume = function () { if (away) return Promise.resolve(); return oRes.apply(this, arguments); };
      });
    } catch (e) {}
  }
  var fsCap = function () { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); };
  var fsOn = function () { return !!(document.fullscreenElement || document.webkitFullscreenElement); };
  function whyAway() {
    if (document.hidden) return 'タブ・アプリ切りかえ';
    if (fsCap() && hadFs && !fsOn()) return '全画面を解除';
    if (document.hasFocus && !document.hasFocus()) return '別のウインドウを操作';
    return '';
  }
  var ov = null;
  function overlay(show) {
    if (!document.body) return;
    if (!ov) {
      ov = document.createElement('div');
      ov.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:rgba(16,23,53,.96);color:#fff;display:none;align-items:center;justify-content:center;text-align:center;font:18px/1.7 -apple-system,BlinkMacSystemFont,"Hiragino Sans",sans-serif;padding:24px');
      ov.innerHTML = '<div><div style="font-size:30px;font-weight:800;margin-bottom:8px">止まっています</div><div style="opacity:.85;margin-bottom:24px">ドリルから離れたので、音楽も問題も止めました。<br>離れた時間は記録されています。</div><button type="button" style="font:inherit;font-size:22px;font-weight:800;padding:18px 34px;border:0;border-radius:18px;background:#ffb400;color:#101735;cursor:pointer">全画面でつづける</button></div>';
      ov.querySelector('button').addEventListener('click', function () {
        var el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fsCap() && !fsOn() && f) { try { var r = f.call(el); if (r && r.then) r.then(check, check); } catch (e) {} } else { try { window.focus(); } catch (e) {} }
        ST(check, 300);
      });
      document.body.appendChild(ov);
    }
    ov.style.display = show ? 'flex' : 'none';
  }
  function fmtDur(ms) { var s = Math.round(ms / 1000), m = Math.floor(s / 60); return m ? m + '分' + (s % 60) + '秒' : s + '秒'; }
  function goAway(why) {
    away = true; awayWhy = why; awayAt = RN();
    medias.forEach(function (m) { try { if (!m.paused) { resumeMedia.push(m); m.pause(); } } catch (e) {} });
    ctxs.forEach(function (c) { try { if (c.state === 'running') c.suspend(); } catch (e) {} });
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    overlay(true);
  }
  function comeBack() {
    var dur = RN() - awayAt;
    offset += dur; away = false;
    overlay(false);
    ctxs.forEach(function (c) { try { if (c.state === 'suspended') c.resume(); } catch (e) {} });
    var rm = resumeMedia; resumeMedia = [];
    rm.forEach(function (m) { try { var r = m.play(); if (r && r.catch) r.catch(function () {}); } catch (e) {} });
    var h = held; held = []; heldId = {};
    h.forEach(function (x) { try { x.f(); } catch (e) {} });
    if (dur >= 3000) awayLog(awayAt, dur, awayWhy);
  }
  /* もどったと見なすのは、画面が見えていて、全画面で、このページを操作できるとき（ボタンを押したとき） */
  function check() {
    if (!GUARD) return;
    if (fsOn()) hadFs = true;
    var w = whyAway();
    if (w && !away) goAway(w);
    else if (!w && away && ov && ov.__ok) { ov.__ok = false; comeBack(); }
  }
  if (GUARD) {
    ['visibilitychange', 'fullscreenchange', 'webkitfullscreenchange'].forEach(function (e) { document.addEventListener(e, function () { check(); }); });
    window.addEventListener('blur', function () { ST(check, 400); });
    window.addEventListener('focus', function () { ST(check, 100); });
    SI(check, 1000);
    document.addEventListener('click', function (e) { if (ov && ov.contains(e.target)) ov.__ok = true; }, true);
  }

  /* ---- 駿太：全画面でないとき（はじめの画面など）に「ドリル一覧」へのボタンを出す ---- */
  if (u === 'shunta') {
    var mb = null;
    var menuBtn = function () {
      if (!document.body) return;
      if (!mb) {
        mb = document.createElement('a');
        mb.href = (C.menu || './') + '?u=' + u; mb.textContent = '◀ ドリル一覧';
        mb.setAttribute('style', 'position:fixed;left:14px;bottom:14px;z-index:2147483646;padding:10px 16px;border-radius:999px;background:#24305f;color:#fff;font:600 15px/1.2 -apple-system,BlinkMacSystemFont,"Hiragino Sans",sans-serif;text-decoration:none;box-shadow:0 2px 8px rgba(0,0,0,.25)');
        document.body.appendChild(mb);
      }
      mb.style.display = (fsOn() || (ov && ov.style.display === 'flex')) ? 'none' : 'block';
    };
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (e) { document.addEventListener(e, function () { ST(menuBtn, 50); }); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menuBtn); else menuBtn();
    SI(menuBtn, 1500);
  }

  /* ---- 端末ID ---- */
  var dev = lsGet('__gs_dev');
  if (!dev || !/^[a-z0-9]{6,24}$/.test(dev)) { dev = Math.random().toString(36).slice(2, 10) + now().toString(36).slice(-4); lsPut('__gs_dev', dev); }

  /* ---- ドリルごとの読み取り方 ---- */
  var qStart = null;
  var ADAPTERS = {
    /* 語彙力ドリル①：S.w[問題キー] = {c:正解数, w:不正解数, to:時間切れ数, m:習得, t:最後に答えた時刻} */
    goi: {
      qsel: 'button.op,button.cdflip',
      rows: function (a, b) {
        if (!b || !b.w || typeof b.w !== 'object') return [];
        var aw = (a && a.w) || {}, out = [];
        var keys = Object.keys(b.w).filter(function (k) { var x = aw[k] || {}, y = b.w[k] || {}; return (y.t || 0) !== (x.t || 0); });
        /* 単語カード：S.k[問題キー] = {c:言えた数, w:言えなかった数, m:習得, t:時刻} */
        var ak = (a && a.k) || {}, bk = b.k || {};
        var kk = Object.keys(bk).filter(function (k) { return ((bk[k] || {}).t || 0) !== ((ak[k] || {}).t || 0); });
        if (keys.length === 0 && kk.length >= 1 && kk.length <= 2) {
          kk.forEach(function (k) {
            var x = ak[k] || {}, y = bk[k] || {}, ok = (y.c || 0) > (x.c || 0);
            if (!ok && !((y.w || 0) > (x.w || 0))) return;
            out.push({ t: y.t || now(), q: 'カード：' + (typeof window.__goiWord === 'function' ? window.__goiWord(k) : k), r: ok ? '○' : '×', memo: (y.m && !x.m) ? 'カード・習得' : 'カード' });
          });
          return out;
        }
        /* Step2・3 は本体の言葉も同時に更新するので、問題のほうだけを1行にする */
        keys = keys.filter(function (k) { return k.indexOf(':') >= 0 || !(keys.indexOf(k + ':1') >= 0 || keys.indexOf(k + ':2') >= 0 || keys.indexOf(k + ':3') >= 0); });
        if (keys.length === 0 || keys.length > 2) return []; /* 3語以上いっぺんに変わったのは記録の読み込みなので、解答には数えない */
        keys.forEach(function (k) {
          var x = aw[k] || {}, y = b.w[k] || {};
          var dc = (y.c || 0) - (x.c || 0), dw = (y.w || 0) - (x.w || 0), dto = (y.to || 0) - (x.to || 0);
          var r = dto > 0 ? '時間切れ' : dw > 0 ? '×' : dc > 0 ? '○' : null;
          if (!r) return;
          out.push({ t: y.t || now(), q: k, r: r, memo: (y.m && !x.m) ? '習得' : (x.m && !y.m ? '習得取り消し' : '') });
        });
        return out;
      },
      label: function () {
        var el = document.querySelector('#fbw .fb .w');
        if (!el) return '';
        var t = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : el.textContent;
        return (t || '').trim();
      }
    }
    /* FACTBOOK（古文単語・論表）：1問ごとの記録 LOG[日付] = [[問題ID, 正誤, ミリ秒, 理由, モード, 時刻], ...] */
    ,fb: {
      log: true,
      label: function (id) {
        try {
          var F = window.__FB || {}; var it = F.ITEMS ? F.ITEMS[id] : null;
          if (!it) return id;
          if (typeof WORDS !== 'undefined' && it.w) {
            var w = null; for (var i = 0; i < WORDS.length; i++) if (WORDS[i].n === it.w) { w = WORDS[i]; break; }
            if (w) return w.w + (it.ty === 'cf' ? '（活用）' : it.ty === 'k2m' ? '（意味を選ぶ）' : '（意味を書く）');
          }
          var ty = (F.TYN && F.TYN[it.ty]) ? F.TYN[it.ty] : (it.ty || '');
          var tx = it.ja || it.q || it.s || (it.v && it.v.b) || '';
          return ('第' + it.u + '回 ' + ty + (tx ? '：' + String(tx).slice(0, 40) : '')).trim();
        } catch (e) { return id; }
      },
      memo: function (why, mode) {
        var W = (window.__FB && window.__FB.WHY) || {};
        if (why === 'hint') return 'ヒントあり';
        return (why && W[why]) ? W[why] : (why || '');
      }
    }
  };
  var getp = function (o, path) { if (!o) return null; var x = o; String(path).split('.').forEach(function (k) { x = (x && typeof x === 'object') ? x[k] : null; }); return x; };
  var lblOf = function (id, e) {
    try { if (C.ra && C.ra.lbl && typeof window[C.ra.lbl] === 'function') { var l = window[C.ra.lbl](id, e); if (l) return String(l); } } catch (er) {}
    return String(id);
  };
  /* 問題ごとの回数が増えたら1行（社会・公中検・政治など） */
  ADAPTERS.cnt = {
    rows: function (a, b) {
      var R = C.ra || {}, out = [];
      if (R.m) {
        var am = getp(a, R.m) || {}, bm = getp(b, R.m) || {};
        var keys = Object.keys(bm).filter(function (k) { var x = am[k] || {}, y = bm[k] || {}; return (y[R.n] || 0) > (x[R.n] || 0); });
        if (!keys.length || keys.length > 3) return [];
        keys.forEach(function (k) {
          var x = am[k] || {}, y = bm[k] || {};
          var ok = R.c ? (y[R.c] || 0) > (x[R.c] || 0) : !((y[R.w] || 0) > (x[R.w] || 0));
          out.push({ t: (R.t && y[R.t]) || now(), q: lblOf(k, y), r: ok ? '○' : '×', memo: '' });
        });
        return out;
      }
      var ac = getp(a, R.cm) || {}, bc = getp(b, R.cm) || {}, aw = getp(a, R.wm) || {}, bw = getp(b, R.wm) || {};
      var ks = {}; Object.keys(bc).forEach(function (k) { if ((bc[k] || 0) > (ac[k] || 0)) ks[k] = '○'; });
      Object.keys(bw).forEach(function (k) { if ((bw[k] || 0) > (aw[k] || 0) && !ks[k]) ks[k] = '×'; });
      var kk = Object.keys(ks); if (!kk.length || kk.length > 3) return [];
      kk.forEach(function (k) { out.push({ t: now(), q: lblOf(k), r: ks[k], memo: '' }); });
      return out;
    }
  };
  /* 解いた履歴の配列が増えたら1行（算数・場合の数・国語読解） */
  ADAPTERS.hist = {
    rows: function (a, b) {
      var R = C.ra || {}, aa = getp(a, R.a), bb = getp(b, R.a);
      if (!Array.isArray(bb)) return [];
      var na = Array.isArray(aa) ? aa.length : 0, n = bb.length - na;
      if (n < 1 || n > 5) return [];
      return bb.slice(-n).map(function (e) {
        var r = R.sc ? (e[R.sc] + '/' + e[R.tot]) : (e[R.ok] ? '○' : '×');
        var memo = R.memo ? String(e[R.memo] || '') : '';
        return { t: Number(e[R.t]) || now(), q: lblOf(e[R.id], e), r: r, memo: memo, s: R.s && e[R.s] > 0 ? Math.round(e[R.s]) : undefined };
      });
    }
  };
  /* 理科 集中トレーニング：まとめた記録 {at, k:{sessions:"[...]", ...}} の、セッションの出来事が増えたら1行ずつ */
  ADAPTERS.rika = {
    rows: function (a, b) {
      var KS = { ok: ['○', ''], selfok: ['○', '自分で採点'], hintok: ['○', 'ヒントあり'], ng: ['×', ''], selfng: ['×', '自分で採点'], giveup: ['×', 'わからない'], rapid: ['×', '3秒未満で答えた'] };
      var ss = function (o) { var v = o && o.k && o.k.sessions; v = typeof v === 'string' ? parse(v) : v; return Array.isArray(v) ? v : []; };
      var seen = {}, out = [];
      ss(a).forEach(function (S) { (S.events || []).forEach(function (e) { seen[S.id + '|' + e.t + '|' + e.k] = 1; }); });
      ss(b).forEach(function (S) {
        var prev = S.start || 0;
        (S.events || []).forEach(function (e) {
          var m = KS[e.k], key = S.id + '|' + e.t + '|' + e.k;
          if (m && !seen[key]) {
            var id = String(e.d || '').split('\uff5c')[0], sec = prev ? Math.round((e.t - prev) / 1000) : null;
            var lb = id; try { if (typeof window.__rikaLbl === 'function') lb = window.__rikaLbl(id); } catch (er) {}
            out.push({ t: Number(e.t) || now(), q: lb, r: m[0], memo: m[1], s: sec !== null && sec >= 0 && sec <= 600 ? sec : null });
          }
          prev = e.t;
        });
      });
      return out.length > 5 ? [] : out;
    }
  };
  var AD = ADAPTERS[C.ad] || null;

  /* ---- 送る待ち行列（端末に取っておく） ---- */
  var QK = '__gs_q_' + D;
  var q = parse(lsGet(QK));
  if (!q || !Array.isArray(q.rows) || !Array.isArray(q.ev)) q = { rows: [], ev: [] };
  if (!Array.isArray(q.aw)) q.aw = [];
  var saveQ = function () { lsPut(QK, JSON.stringify({ rows: q.rows.slice(-2000), ev: q.ev.slice(-500), aw: q.aw.slice(-200) })); };
  var localRaw = lsGet(SK), lastRaw = localRaw, answeredSinceOpen = false;
  var pendingState = null, srvAt = null, busy = false, timer = null, fails = 0, inflight = { rows: 0, ev: 0 };

  function body(rows, ev, st) {
    return JSON.stringify({ u: u, d: D, n: C.n || D, dev: dev, at: st ? atLocal(st) : 0, state: st, rows: rows, ev: ev });
  }
  function schedule(ms) { CT(timer); timer = ST(send, ms); }
  function send() {
    if (busy || srvAt === null) { if (!busy) schedule(3000); return; }
    if (!q.rows.length && !q.ev.length && !pendingState) return;
    var rows = q.rows.slice(0, 200), ev = q.ev.slice(0, 100), st = pendingState;
    busy = true; inflight = { rows: rows.length, ev: ev.length };
    fetch(EP, { method: 'POST', body: body(rows, ev, st), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error('not ok');
        busy = false; fails = 0; inflight = { rows: 0, ev: 0 };
        q.rows.splice(0, rows.length); q.ev.splice(0, ev.length);
        if (pendingState === st) pendingState = null;
        saveQ();
        if (q.rows.length || q.ev.length || pendingState) schedule(300);
      })
      .catch(function () { busy = false; inflight = { rows: 0, ev: 0 }; fails++; schedule(Math.min(60000, 3000 * fails)); });
  }
  /* 閉じるときは、返事を待たずに送る（送り中の分は除く） */
  function beacon() {
    if (srvAt === null) return;
    var rows = q.rows.slice(inflight.rows, inflight.rows + 200), ev = q.ev.slice(inflight.ev, inflight.ev + 100);
    var st = busy ? null : pendingState;
    if (!rows.length && !ev.length && !st) return;
    var b = body(rows, ev, st);
    var ok = false;
    try { ok = !!(navigator.sendBeacon && navigator.sendBeacon(EP, new Blob([b], { type: 'text/plain' }))); } catch (e) {}
    if (!ok) { try { fetch(EP, { method: 'POST', body: b, keepalive: true }); ok = true; } catch (e) {} }
    if (ok) {
      q.rows.splice(inflight.rows, rows.length); q.ev.splice(inflight.ev, ev.length);
      if (st && pendingState === st) pendingState = null;
      saveQ();
    }
  }

  function onSave(raw) {
    if (!ready || raw === lastRaw) return;
    if (!atOf(raw)) lsPut(MK, String(now()));
    var a = parse(lastRaw), b = parse(raw);
    lastRaw = raw;
    if (!b) return;
    pendingState = raw;
    var rows = [];
    if (AD && AD.rows) { try { rows = AD.rows(a, b) || []; } catch (e) { rows = []; } }
    if (rows.length) {
      answeredSinceOpen = true; lsPut('__gs_ans_' + D, '1');
      var sec = qStart ? Math.round((vnow() - qStart) / 1000) : null;
      if (sec !== null && (sec < 0 || sec > 600)) sec = null;
      qStart = null;
      rows.forEach(function (r) { if (r.s === undefined) r.s = sec; if (GUARD) r.t = now(); });
      ST(function () {
        if (rows.length === 1 && AD.label) { try { var l = AD.label(); if (l) rows[0].q = l; } catch (e) {} }
        rows.forEach(function (r) { q.rows.push(r); });
        saveQ(); schedule(1200);
      }, 0);
    } else {
      schedule(1500);
    }
  }

  /* 1問ごとの記録（FACTBOOK）：増えた分だけ1行ずつ送る */
  var lastLog = LK ? lsGet(LK) : null;
  function onLog(raw) {
    if (!ready || raw === lastLog) return;
    var a = parse(lastLog) || {}, b = parse(raw) || {};
    lastLog = raw;
    if (!AD || !AD.log) return;
    Object.keys(b).forEach(function (day) {
      var na = Array.isArray(a[day]) ? a[day].length : 0, nb = Array.isArray(b[day]) ? b[day] : [];
      if (nb.length - na > 5) return; /* いっぺんに増えたのは記録の読み込みなので数えない */
      for (var i = na; i < nb.length; i++) {
        var e = nb[i]; if (!Array.isArray(e)) continue;
        var why = e[3] || '', ok = !!e[1];
        q.rows.push({ t: Number(e[5]) || now(), q: AD.label(String(e[0])), r: ok ? '○' : (why === 'timeout' ? '時間切れ' : '×'),
          s: e[2] > 0 && e[2] < 600000 ? Math.round(e[2] / 1000) : null, memo: AD.memo(why, e[4]) });
        answeredSinceOpen = true; lsPut('__gs_ans_' + D, '1');
      }
    });
    saveQ(); schedule(1200);
  }

  /* ---- 前のドリル（claude.ai）から持ってきた記録：URL の #gsimp= ---- */
  var impP = (function () {
    var h = location.hash || '', m = h.match(/[#&]gsimp=([A-Za-z0-9_\-]+)(?:&|$)/), f = h.match(/[#&]gsf=([zj])/);
    if (!m) return Promise.resolve(null);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var b64 = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b64.length % 4) b64 += '=';
    var bin; try { bin = atob(b64); } catch (e) { return Promise.resolve(null); }
    var bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var asText = function (u8) { try { return new TextDecoder().decode(u8); } catch (e) { return null; } };
    if (f && f[1] === 'j') return Promise.resolve(parse(asText(bytes)));
    if (typeof DecompressionStream === 'undefined') return Promise.resolve(null);
    try {
      var ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(ds).text().then(parse).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  })();
  /* 語彙力ドリル①：同じ語は新しいほう、履歴は両方を合わせる */
  function mergeGoi(srv, imp) {
    var a = parse(srv), b = parse(imp); if (!a) return imp; if (!b) return srv;
    var w = Object.assign({}, a.w || {}); Object.keys(b.w || {}).forEach(function (k) { if (!w[k] || ((b.w[k].t || 0) > (w[k].t || 0))) w[k] = b.w[k]; });
    var seen = {}, h = [];
    (a.h || []).concat(b.h || []).forEach(function (x) { var k = (x && x.t) + '|' + (x && x.l); if (!seen[k]) { seen[k] = 1; h.push(x); } });
    h.sort(function (x, y) { return (y.t || 0) - (x.t || 0); });
    var o = Object.assign({}, b, a); o.w = w; o.h = h; o.at = Math.max(a.at || 0, b.at || 0);
    return JSON.stringify(o);
  }

  /* ---- 開いたとき：サーバーの記録と比べる ---- */
  function pull() {
    Promise.all([
      fetch(EP + '?a=state&u=' + encodeURIComponent(u) + '&d=' + encodeURIComponent(D), { redirect: 'follow' }).then(function (r) { return r.json(); }),
      impP
    ])
      .then(function (arr) {
        var res = arr[0], imp = arr[1];
        var st = res && res.ok && res.st && typeof res.st.json === 'string' ? res.st : null;
        srvAt = st ? (Number(st.at) || atOf(st.json)) : 0;
        var iv = imp && imp.k && typeof imp.k[SK] === 'string' ? imp.k[SK] : null;
        if (iv) {
          /* 前のドリルの記録：新しいページでまだ解いていなければ、そのまま使う */
          var take = null;
          if (C.merge === 'goi') take = st ? mergeGoi(st.json, iv) : iv;
          else if (!st || srvAt <= (C.seedAt || 0) || !lsGet('__gs_ans_' + D)) take = iv;
          if (take) {
            Object.keys(imp.k).forEach(function (k) { if (k !== SK && (k === LK || (C.ik || []).indexOf(k) >= 0)) lsPut(k, imp.k[k]); });
            lsPut(SK, take); lsPut(MK, String(now()));
            lastRaw = take; pendingState = take; srvAt = Math.max(srvAt, 0);
            ev('import'); send();
            ST(function () { location.reload(); }, 1800);
            return;
          }
        }
        var cur = lsGet(SK), curAt = atLocal(cur);
        if (st && srvAt > curAt && !answeredSinceOpen) {
          /* 別の端末で進んでいた：その記録をこの端末に入れて、1回だけ読みなおす */
          var rk = '__gs_reload_' + D;
          var done = null; try { done = sessionStorage.getItem(rk); } catch (e) {}
          if (done !== String(srvAt)) {
            lsPut(SK, st.json); lsPut(MK, String(srvAt));
            try { sessionStorage.setItem(rk, String(srvAt)); } catch (e) {}
            beacon();
            location.reload();
            return;
          }
        }
        if (!st && C.seed && !lsGet('__gs_ans_' + D) && !lsGet('__gs_seeded_' + D)) {
          /* 新しい場所で初めて開いた：これまでの記録（引き継ぎ用）を入れて1回だけ読みなおす */
          fetch(C.seed).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
            if (!t || lsGet('__gs_ans_' + D)) { schedule(500); return; }
            lsPut('__gs_seeded_' + D, '1'); lsPut(SK, t); lsPut(MK, String(C.seedAt || 1)); lastRaw = t; pendingState = t; send();
            ST(function () { location.reload(); }, 1500);
          }).catch(function () { schedule(500); });
          return;
        }
        if (cur && curAt > srvAt) pendingState = cur;
        schedule(500);
      })
      .catch(function () { srvAt = 0; if (lsGet(SK)) pendingState = lsGet(SK); schedule(5000); });
  }

  ready = true;

  /* ---- 離れた記録：「開いた記録」に、離れた時刻（閉じた）ともどった時刻を、理由と長さつきで残す ---- */
  function awayLog(at, dur, why) { q.aw.push({ t: at, d: dur, w: why }); saveQ(); sendAway(); }
  var awBusy = false;
  function sendAway() {
    if (awBusy || !q.aw.length) return;
    var a = q.aw[0]; awBusy = true;
    var b = JSON.stringify({ u: u, d: D, n: (C.n || D) + '（離れた ' + fmtDur(a.d) + '：' + a.w + '）', dev: dev, at: 0, rows: [],
      ev: [{ t: a.t, k: 'hide' }, { t: a.t + a.d, k: 'show' }] });
    fetch(EP, { method: 'POST', body: b, redirect: 'follow' }).then(function (r) { return r.json(); }).then(function (res) {
      awBusy = false; if (!res || !res.ok) throw 0; q.aw.shift(); saveQ(); if (q.aw.length) ST(sendAway, 300);
    }).catch(function () { awBusy = false; ST(sendAway, 15000); });
  }
  if (q.aw.length) ST(sendAway, 4000);

  /* ---- 開いた・閉じた ---- */
  function ev(k) { q.ev.push({ t: now(), k: k }); saveQ(); }
  ev('open');
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (!GUARD) ev('hide'); beacon(); } else { if (!GUARD) ev('show'); schedule(1500); }
  });

  /* ---- 1問ごとの時間（問題が出た時刻） ---- */
  function watch() {
    if (!AD || !AD.qsel || !window.MutationObserver) return;
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var n = ms[i].addedNodes;
        for (var j = 0; j < n.length; j++) {
          var x = n[j];
          if (x.nodeType === 1 && ((x.matches && x.matches(AD.qsel)) || (x.querySelector && x.querySelector(AD.qsel)))) {
            var bt = document.querySelector(AD.qsel);
            if (bt && !bt.disabled) { qStart = vnow(); return; }
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  pull();
  SI(function () { if (q.rows.length || q.ev.length || pendingState) send(); }, 20000);
})();
