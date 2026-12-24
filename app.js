/* 國語小幫手 — 主程式 */
(function () {
  'use strict';

  // ---------- 儲存 ----------
  var KEY = 'szp-v1';
  var store = { progress: {}, lists: [], best: {}, wrong: {}, tests: [], days: {}, quiz: {}, qlog: [], seeded: [], prac: {}, builtinBase: {}, exams: [] };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) { store.progress = saved.progress || {}; store.lists = saved.lists || []; store.best = saved.best || {}; store.wrong = saved.wrong || {}; store.tests = saved.tests || []; store.days = saved.days || {}; store.quiz = saved.quiz || {}; store.qlog = saved.qlog || []; store.seeded = saved.seeded || []; store.prac = saved.prac || {}; store.builtinBase = saved.builtinBase || {}; store.exams = saved.exams || []; store.since = saved.since; store.lastBackup = saved.lastBackup; }
  } catch (e) { /* 沒有儲存空間也能用 */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function prog(ch) { return store.progress[ch] || {}; }
  if (!store.since) { store.since = Date.now(); save(); }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  // 內建的老師補充第一次打開時複製成自己的清單，之後就能自由修改、刪除。
  // 之後內建內容有修正時，用上次同步的版本當基準三方合併：
  // 內建新增/刪除/改解釋會同步進來，自己改過或刪掉的不會被蓋掉。
  function builtinSnapshot(x) {
    var notes = {}, keys = [];
    x.items.forEach(function (it) {
      var n = {};
      if (it.mean) n.mean = it.mean;
      if (it.ex) n.ex = it.ex;
      if (it.zy) n.zy = it.zy;
      notes[it.w] = n;
      if (it.key) keys.push(it.key);
    });
    return { name: x.name, lesson: x.lesson, kind: x.kind, items: x.items.map(function (it) { return it.w; }), notes: notes, keys: keys };
  }
  function sameJSON(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function seedExtras() {
    var changed = false;
    store.seeded = store.seeded || [];
    store.builtinBase = store.builtinBase || {};
    (window.EXTRAS || []).forEach(function (x) {
      var snap = builtinSnapshot(x);
      var list = store.lists.filter(function (l) { return l.id === x.id; })[0];
      if (store.seeded.indexOf(x.id) < 0) {
        if (!list) store.lists.push(Object.assign({ id: x.id }, JSON.parse(JSON.stringify(snap))));
        store.seeded.push(x.id);
        store.builtinBase[x.id] = snap;
        changed = true;
        return;
      }
      var base = store.builtinBase[x.id];
      if (!base) { store.builtinBase[x.id] = snap; changed = true; return; }
      if (sameJSON(base, snap)) return;
      if (list) {
        ['name', 'lesson', 'kind'].forEach(function (k) { if (sameJSON(list[k], base[k])) list[k] = snap[k]; });
        var removed = base.items.filter(function (w) { return snap.items.indexOf(w) < 0; });
        var added = snap.items.filter(function (w) { return base.items.indexOf(w) < 0; });
        list.items = list.items.filter(function (w) { return removed.indexOf(w) < 0; });
        added.forEach(function (w) {
          if (list.items.indexOf(w) >= 0) return;
          var pos = snap.items.indexOf(w) === 0 ? 0 : list.items.length;
          for (var j = snap.items.indexOf(w) - 1; j >= 0; j--) {
            var p = list.items.indexOf(snap.items[j]);
            if (p >= 0) { pos = p + 1; break; }
          }
          list.items.splice(pos, 0, w);
        });
        list.notes = list.notes || {};
        Object.keys(snap.notes).forEach(function (w) {
          if (sameJSON(list.notes[w], base.notes[w])) list.notes[w] = snap.notes[w];
        });
        removed.forEach(function (w) { if (sameJSON(list.notes[w], base.notes[w])) delete list.notes[w]; });
        list.keys = (list.keys || []).filter(function (k) { return !(base.keys.indexOf(k) >= 0 && snap.keys.indexOf(k) < 0); });
        snap.keys.forEach(function (k) { if (list.keys.indexOf(k) < 0) list.keys.push(k); });
      }
      store.builtinBase[x.id] = snap;
      changed = true;
    });
    if (changed) save();
  }
  seedExtras();
  (function () {
    if (store.fix32) return;
    var RENAME = { '連出奇特的星座': '奇特的星座' };
    store.lists.forEach(function (x) { x.items = x.items.map(function (w) { return RENAME[w] || w; }); });
    store.fix32 = true; save();
  })();
  (function () {
    if (store.fix33) return;
    var RENAME = { '誤會嗎': '誤會' };
    store.lists.forEach(function (x) { x.items = x.items.map(function (w) { return RENAME[w] || w; }); });
    store.fix33 = true; save();
  })();
  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  // 顏色主題
  var THEMES = ['milk', 'blue'];
  function setTheme(t) {
    if (THEMES.indexOf(t) < 0) t = 'milk';
    document.documentElement.dataset.theme = t;
    lsSet('szp-theme', t);
    document.querySelectorAll('.th2').forEach(function (b) { var on = b.dataset.th === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = getComputedStyle(document.body).getPropertyValue('--paper').trim() || '#f7f3ee';
  }

  var $ = function (id) { return document.getElementById(id); };
  // 寫字判定寬鬆度（數字越大越寬鬆）
  var LEVELS = { loose: 2.4, normal: 1.8, strict: 1.1 };
  if (!lsGet('szp-lv2', '')) { if (lsGet('szp-level', 'normal') === 'normal') lsSet('szp-level', 'loose'); lsSet('szp-lv2', '1'); }
  var level = lsGet('szp-level', 'loose');
  function LEN() { return LEVELS[level] || 1.8; }
  // 一個字可以錯幾筆還算寫對（寬鬆 2、一般 1、嚴格 0）
  var ALLOW = { loose: 2, normal: 1, strict: 0 };
  function allow() { return ALLOW[level] == null ? 1 : ALLOW[level]; }
  // 很短的筆（手掌、手指不小心碰到）不算寫錯
  function realMiss(d) {
    var pts = d && d.drawnPath && d.drawnPath.points;
    if (!pts || pts.length < 2) return false;
    var len = 0;
    for (var i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return len >= 60;
  }
  // 有用 Apple Pencil 時，忽略手指／手掌碰到寫字格
  var penSeen = false;
  function onBoard(t) { return t && t.closest && t.closest('.board, .dict-board'); }
  document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'pen') penSeen = true; }, true);
  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    if (t && t.touchType === 'stylus') { penSeen = true; return; }
    if (penSeen && onBoard(e.target) && !e.target.closest('button') && Array.prototype.every.call(e.touches, function (x) { return x.touchType !== 'stylus'; })) { e.stopPropagation(); e.preventDefault(); }
  }, { capture: true, passive: false });
  // 寫字格裡的 touchmove 一律擋掉：避免 iPad 的「隨手寫」(Scribble)、捲動、放大搶走筆畫
  document.addEventListener('touchmove', function (e) { if (onBoard(e.target)) e.preventDefault(); }, { capture: true, passive: false });
  var HAN = /\p{Script=Han}/u;
  var chs = function (s) { return Array.from(s); };

  // ---------- 筆順資料 ----------
  // 內建（教育部標準）→ 本機快取 → 線上 g0v 教育部資料 → Hanzi Writer 資料（大陸筆順，標示「僅供參考」）
  var source = {}, pending = {};
  function convertTw(raw) {
    var r = function (v) { return Math.round(v * 10) / 10; };
    var P = function (x, y) { return r(x / 2) + ' ' + r(900 - y / 2); };
    var strokes = [], medians = [];
    raw.forEach(function (s) {
      strokes.push(s.outline.map(function (o) {
        if (o.type === 'M') return 'M ' + P(o.x, o.y);
        if (o.type === 'L') return 'L ' + P(o.x, o.y);
        return 'Q ' + P(o.begin.x, o.begin.y) + ' ' + P(o.end.x, o.end.y);
      }).join(' ') + ' Z');
      var t = s.track.map(function (q) { return [Math.round(q.x / 2), Math.round(900 - q.y / 2)]; });
      if (t.length === 1) t.push(t[0].slice());
      medians.push(t);
    });
    return { strokes: strokes, medians: medians };
  }
  function getCharData(ch) {
    if (window.TW_STROKES && TW_STROKES[ch]) { source[ch] = TW_STROKES[ch].cn ? 'cn' : 'tw'; return Promise.resolve(TW_STROKES[ch]); }
    try {
      var c = JSON.parse(lsGet('szp-c-' + ch, 'null'));
      if (c) { source[ch] = c.src; return Promise.resolve(c.data); }
    } catch (e) {}
    if (pending[ch]) return pending[ch];
    var hex = ch.codePointAt(0).toString(16);
    var keep = function (src, data) { source[ch] = src; lsSet('szp-c-' + ch, JSON.stringify({ src: src, data: data })); return data; };
    pending[ch] = fetch('https://cdn.jsdelivr.net/gh/g0v/zh-stroke-data@master/json/' + hex + '.json')
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (raw) { return keep('tw', convertTw(raw)); })
      .catch(function () {
        return fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/' + encodeURIComponent(ch) + '.json')
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(function (d) { return keep('cn', { strokes: d.strokes, medians: d.medians }); });
      })
      .finally(function () { delete pending[ch]; });
    return pending[ch];
  }
  function loader(ch, onLoad, onError) { getCharData(ch).then(onLoad, onError); }

  // ---------- 注音、部首 ----------
  // 內建 data/zhuyin.js；補充的字詞線上查萌典（教育部辭典），存在本機
  var moeMem = {};
  function moeCached(k) {
    if (moeMem[k]) return moeMem[k];
    try { var v = JSON.parse(lsGet('szp-m-' + k, 'null')); if (v) moeMem[k] = v; return v; } catch (e) { return null; }
  }
  function cleanZy(b) { return (b || '').replace(/（[^）]*）.*/, '').replace(/　/g, ' ').trim().split(/\s+/).filter(Boolean); }
  function fetchMoe(k) {
    if (moeCached(k)) return Promise.resolve(moeCached(k));
    return fetch('https://www.moedict.tw/uni/' + encodeURIComponent(k))
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        var v = { r: j.radical || '', s: j.stroke_count || '', zy: (j.heteronyms || []).map(function (h) { return cleanZy(h.bopomofo); }).filter(function (z) { return z.length; }) };
        moeMem[k] = v; lsSet('szp-m-' + k, JSON.stringify(v));
        return v;
      }).catch(function () { return null; });
  }
  function ensureMoe(items) {
    var keys = [];
    items.forEach(function (it) {
      if (!ZY.words[it] && chs(it).length > 1) keys.push(it);
      chs(it).forEach(function (c) { if (!ZY.chars[c] && keys.indexOf(c) < 0) keys.push(c); });
    });
    return Promise.all(keys.map(fetchMoe));
  }
  function charMeta(c) {
    var z = ZY.chars[c];
    if (z) return { r: z.r, s: z.s, zy: z.zy, main: z.main || z.zy[0] };
    var oz = window.OPTZY && OPTZY[c]; // 小測驗選項字（形近字、同音字）
    if (oz) return { r: oz.r, s: oz.s, zy: oz.zy, main: oz.zy[0] };
    var m = moeCached(c);
    if (m) return { r: m.r, s: m.s, zy: m.zy.map(function (a) { return a[0]; }), main: m.zy[0] && m.zy[0][0] };
    return { r: '', s: '', zy: [], main: '' };
  }
  var PAIRS = {};
  function wordZy(w) {
    if (PAIRS[w]) return PAIRS[w].reduce(function (a, x) { return a.concat(wordZy(x)); }, []);
    if (chs(w).length === 1) return [charMeta(w).main || ''];
    if (ZY.words[w]) return ZY.words[w];
    var zyHit = null;
    (window.EXTRAS || []).forEach(function (x) { x.items.forEach(function (it) { if (it.w === w && it.zy) zyHit = it.zy.split(/\s+/); }); });
    if (!zyHit) (store.lists || []).forEach(function (l) { if (l.notes && l.notes[w] && l.notes[w].zy) zyHit = l.notes[w].zy.split(/\s+/); });
    if (zyHit && zyHit.length === chs(w).length) return zyHit;
    var m = moeCached(w), n = chs(w).length;
    if (m) { var hit = m.zy.filter(function (z) { return z.length === n; })[0]; if (hit) return hit; }
    return chs(w).map(function (c) { return charMeta(c).main || ''; });
  }
  // 生字在這課語詞裡的讀音（破音字以課文為準）
  function readingIn(c, lesson) {
    if (ZY.chars[c] && ZY.chars[c].main) return ZY.chars[c].main;
    var ws = lesson ? lesson.words : [];
    for (var i = 0; i < ws.length; i++) {
      var k = chs(ws[i]).indexOf(c);
      if (k >= 0) { var z = wordZy(ws[i])[k]; if (z && z[0] !== '˙') return z; }
    }
    return charMeta(c).main || '';
  }
  function zyHTML(syl) {
    if (!syl) return '';
    var light = syl[0] === '˙'; if (light) syl = syl.slice(1);
    var tone = '', last = syl.slice(-1);
    if ('ˊˇˋ'.indexOf(last) >= 0) { tone = last; syl = syl.slice(0, -1); }
    var L = chs(syl);
    return '<span class="zy">' + (light ? '<i class="zl">˙</i>' : '') +
      L.map(function (c, i) { return '<b>' + c + (i === L.length - 1 && tone ? '<i class="zt">' + tone + '</i>' : '') + '</b>'; }).join('') +
      '</span>';
  }

  // ---------- 課次資料 ----------
  function kindOf(t) { if (PAIRS[t]) return 'more'; var n = chs(t).length; return n === 1 ? 'char' : n >= 4 ? 'idiom' : 'word'; }
  function isMore(x) { return x.kind === 'more' || /-more$/.test(x.id || ''); }
  function isCircle(x) { return x.kind === 'circle' || /-circle$/.test(x.id || ''); }
  function extraTagText(nIdiom, nWord) { return [nIdiom ? '成語 ' + nIdiom : '', nWord ? '圈詞 ' + nWord : ''].filter(Boolean).join('・'); }
  // 老師補充（內建的和自己加的）掛在哪一課，就併進那一課
  function attachedLists(id) { return extraLists().concat(store.lists).filter(function (x) { return x.lesson === id; }); }
  function bookLessons() {
    return BOOK.lessons.map(function (l) {
      var m = l.title.match(/^(第.+?課)：(.+)$/);
      var ex = attachedLists(l.id), extra = [], notes = {}, keys = [], circles = [], more = {}, moreWords = [];
      ex.forEach(function (x) { if (isCircle(x)) x.items.forEach(function (w) { if (chs(w).length > 1 && circles.indexOf(w) < 0) circles.push(w); }); });
      // 課堂補充：每個生字的補充語詞
      ex.forEach(function (x) { if (isMore(x)) x.items.forEach(function (w) {
        var c = chs(w).filter(function (z) { return l.chars.indexOf(z) >= 0; })[0];
        if (!c) return;
        (more[c] = more[c] || []); if (more[c].indexOf(w) < 0) more[c].push(w);
        if (moreWords.indexOf(w) < 0 && l.words.indexOf(w) < 0) moreWords.push(w);
      }); });
      Object.keys(more).forEach(function (c) { var ws = more[c].slice(0, 2); if (ws.length > 1) PAIRS[ws.join('')] = ws; });
      ex.forEach(function (x) {
        if (isMore(x)) { Object.keys(x.notes || {}).forEach(function (k) { notes[k] = x.notes[k]; }); return; }
        x.items.forEach(function (w) { if (extra.indexOf(w) < 0 && l.words.indexOf(w) < 0 && l.chars.indexOf(w) < 0) extra.push(w); });
        Object.keys(x.notes || {}).forEach(function (k) { notes[k] = x.notes[k]; });
        keys = keys.concat(x.keys || []);
      });
      var exWords = extra.filter(function (w) { return chs(w).length > 1; }), exChars = extra.filter(function (w) { return chs(w).length === 1; });
      var nIdiom = extra.filter(function (w) { return chs(w).length >= 4 && circles.indexOf(w) < 0; }).length;
      return { id: l.id, no: m ? m[1] : '', name: m ? m[2] : l.title, chars: l.chars, words: l.words.concat(exWords, moreWords.filter(function (w) { return exWords.indexOf(w) < 0; })), bookWords: l.words, more: more, idiomKeys: keys, ctx: l.ctx || {},
        pool: l.chars.concat(exChars, l.words, exWords), circles: circles, notes: notes, keys: keys, extras: ex, extraCount: extra.length + circles.filter(function (w) { return extra.indexOf(w) < 0; }).length, extraTag: extraTagText(nIdiom, circles.length + extra.filter(function (w) { return chs(w).length < 4 && circles.indexOf(w) < 0; }).length), custom: false };
    });
  }
  function customLesson(list) {
    var chars = [], words = [];
    list.items.forEach(function (it) {
      chs(it).forEach(function (c) { if (chars.indexOf(c) < 0) chars.push(c); });
      if (chs(it).length > 1) words.push(it);
    });
    return { id: list.id, no: '補充', name: list.name, chars: chars, words: words, pool: list.items.slice(),
      notes: list.notes || {}, keys: list.keys || [], custom: true, builtIn: !!list.builtIn, attach: list.lesson };
  }
  // 內建的老師補充（data/extras.js）
  function extraLists() {
    return (window.EXTRAS || []).filter(function (x) { return (store.seeded || []).indexOf(x.id) < 0; }).map(function (x) {
      var notes = {}, keys = [];
      x.items.forEach(function (it) { notes[it.w] = { mean: it.mean, ex: it.ex, zy: it.zy }; if (it.key) keys.push(it.key); });
      return { id: x.id, name: x.name, lesson: x.lesson, kind: x.kind, items: x.items.map(function (it) { return it.w; }), notes: notes, keys: keys, builtIn: true };
    });
  }
  function wrongLesson() {
    var cs = Object.keys(store.wrong);
    return { id: 'wrong', no: '還不熟的字', name: '還不熟的字', chars: cs, words: [], pool: cs.slice(), notes: {}, keys: [], custom: true, builtIn: true };
  }
  function allLessons() {
    return bookLessons().concat(extraLists().map(customLesson), store.lists.map(customLesson), [wrongLesson()]);
  }
  bookLessons(); // 先把兩個語詞合成的題目登記好（接續考到一半的考卷要用）
  function findLesson(id) { return allLessons().filter(function (l) { return l.id === id; })[0]; }
  function hanOnly(t) { return chs(t).filter(function (c) { return HAN.test(c); }).join(''); }
  function parseItems(text) {
    var out = [], notes = {};
    text.split(/\n+/).forEach(function (line) {
      if (/[:：]/.test(line)) {
        var parts = line.split(/[:：]/), w = hanOnly(parts[0]);
        if (!w) return;
        if (out.indexOf(w) < 0) out.push(w);
        notes[w] = { mean: (parts[1] || '').trim(), ex: parts.slice(2).join('：').trim() };
        return;
      }
      line.split(/[\s,，、；;。.／/]+/).forEach(function (tok) {
        var t = hanOnly(tok);
        if (t && out.indexOf(t) < 0) out.push(t);
      });
    });
    return { items: out, notes: notes };
  }
  function itemsToText(list) {
    var n = list.notes || {};
    return list.items.map(function (w) { return n[w] && (n[w].mean || n[w].ex) ? w + '：' + (n[w].mean || '') + '：' + (n[w].ex || '') : w; }).join('\n');
  }
  function wordsWith(ch, lesson) {
    var pool = (lesson ? lesson.words : []).concat(allLessons().reduce(function (a, l) { return a.concat(l.words); }, []));
    var r = pool.filter(function (w, i) { return w.indexOf(ch) >= 0 && w !== ch && pool.indexOf(w) === i; });
    if (!r.length && lesson && lesson.ctx && lesson.ctx[ch]) r.push(lesson.ctx[ch]);
    return r;
  }

  // ---------- 畫面切換 ----------
  var screens = ['papers', 'home', 'lesson', 'practice', 'dictation', 'paper', 'review', 'report', 'quiz', 'exam', 'examReview'];
  function show(id) { screens.forEach(function (s) { $(s).hidden = s !== id; }); window.scrollTo(0, 0); }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2400);
  }

  // ---------- 語音 ----------
  var voice = null;
  function pickVoice() {
    var vs = speechSynthesis.getVoices();
    voice = vs.filter(function (v) { return /zh[-_]TW/i.test(v.lang); })[0] || vs.filter(function (v) { return /^zh/i.test(v.lang); })[0] || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!('speechSynthesis' in window)) { toast('這台裝置不支援唸字'); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW'; u.rate = 0.75; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  function sayChar(ch, lesson) { var w = wordsWith(ch, lesson)[0]; speak(w ? ch + '，' + w + '的' + ch : ch); }

  // ---------- 首頁 ----------
  var HI = {
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v11"/><path d="M8.2 7.2L12 3.5l3.8 3.7"/><path d="M8 10.5H6.5v10h11v-10H16"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5l1-4.2L15.8 5a2.1 2.1 0 0 1 3 3L8.6 18.3z"/><path d="M13.8 7l3 3"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="M9.5 14.6l1.8 1.8 3.4-3.4"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="3.5" width="13" height="17" rx="2"/><path d="M9 3.5v17M12 8h4M12 11.5h4"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    chev: '<svg class="cv" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-8.5"/></svg>'
  };
  function hcard(card, k, icon, title, sub) {
    card.className = 'hcard ' + k;
    card.innerHTML = '<div class="h"><span class="ic"></span><span><b></b><small></small></span></div>';
    card.querySelector('.ic').innerHTML = HI[icon];
    card.querySelector('b').textContent = title; card.querySelector('small').textContent = sub;
    return card;
  }
  function hbtn(txt, primary) {
    var f = document.createElement('div'); f.className = 'ft';
    f.innerHTML = '<button type="button" class="hb' + (primary ? ' pr' : '') + '"></button>';
    f.firstChild.innerHTML = txt + HI.chev; return f;
  }
  function hchars(arr, max) {
    var d = document.createElement('div'); d.className = 'cs';
    arr.slice(0, max).forEach(function (c) { var s = document.createElement('span'); s.textContent = c; d.appendChild(s); });
    if (arr.length > max) { var m = document.createElement('em'); m.textContent = '還有 ' + (arr.length - max) + ' 個'; d.appendChild(m); }
    return d;
  }
  var mode = 'practice';
  function setMode(m) {
    mode = m; lsSet('szp-mode', m);
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    });
    $('modeTip').textContent = m === 'practice' ? '點一課開始練習' : m === 'dict' ? '點一課開始考圈詞，可以選要考單字、語詞還是成語' : '點一課開始小測驗：選部首、找同部首、哪個字對';
    document.body.dataset.mode = m;
    renderHome();
  }
  document.querySelectorAll('.mode-btn').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
  function setLevel(v) {
    level = v; lsSet('szp-level', v);
    document.querySelectorAll('.lv').forEach(function (b) { var on = b.dataset.lv === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  document.querySelectorAll('.lv').forEach(function (b) {
    b.addEventListener('click', function () { if (b.dataset.lv !== level) requireParent('改寫字判定', function () { setLevel(b.dataset.lv); }); });
  });
  setLevel(level);

  function md(t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function extraTags(x) {
    var mo = isMore(x), ni = isCircle(x) || mo ? 0 : x.items.filter(function (w) { return chs(w).length >= 4; }).length, nw = x.items.length - ni;
    return [[ni, '成語', 'tag-idiom'], [nw, mo ? '造詞' : '圈詞', mo ? 'tag-more' : 'tag-circle']].filter(function (t) { return t[0]; });
  }
  function lessonCard(l) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lesson-card';
    var n = l.chars.filter(function (c) { return prog(c).write; }).length;
    var pct = l.chars.length ? Math.round(n / l.chars.length * 100) : 0;
    var lastT = store.tests.filter(function (r) { return r.lesson === l.id; })[0], lts = lastT ? recScore(lastT) : null;
    var tested = !!lastT || store.qlog.some(function (r) { return r.lesson === l.id; });
    var count = (n && n < l.chars.length ? '練好 ' + n + ' / ' + l.chars.length : '') + (lastT ? (n && n < l.chars.length ? '・' : '') + md(lastT.t) + ' 圈詞對 ' + lts.ok + ' / ' + lts.n : '');
    b.innerHTML = '<span class="no"></span><span class="name"></span><span class="preview"></span>' +
      '<span class="bar"><i style="width:' + (mode === 'dict' ? 0 : pct) + '%"></i></span>' +
      '<span class="count"></span>' + (tested ? '<span class="lc-ok" aria-label="考過了">' + HI.check + '</span>' : '');
    b.querySelector('.no').textContent = l.no;
    b.querySelector('.name').textContent = l.name;
    var tw = document.createElement('span'); tw.className = 'tags';
    (l.extras || []).forEach(function (x) { extraTags(x).forEach(function (t) { var tg = document.createElement('span'); tg.className = 'tag-extra ' + t[2]; tg.textContent = t[1] + ' ' + t[0]; tw.appendChild(tg); }); });
    if (tw.children.length) b.querySelector('.count').before(tw);
    b.querySelector('.preview').textContent = mode === 'dict' ? l.words.join('、') || l.chars.join('') : l.chars.join('');
    b.querySelector('.count').hidden = true;
    if (mode !== 'practice') b.querySelector('.bar').style.visibility = 'hidden';
    b.addEventListener('click', function () { openLesson(l.id); });
    return b;
  }
  function renderHome() {
    $('bookName').textContent = BOOK.name;
    var g = $('lessonGrid'); g.innerHTML = '';
    var bl = bookLessons();
    bl.forEach(function (l) { g.appendChild(lessonCard(l)); });
    $('bookCount').textContent = bl.length + ' 課';
    var c = $('customGrid'); c.innerHTML = '';
    var bookIds = BOOK.lessons.map(function (x) { return x.id; });
    var loose = extraLists().concat(store.lists).filter(function (x) { return bookIds.indexOf(x.lesson) < 0; });
    loose.forEach(function (l) { c.appendChild(lessonCard(customLesson(l))); });
    $('customZone').hidden = !loose.length;
    var wr = wrongLesson(), ws = $('wrongWrap');
    ws.hidden = !wr.chars.length; ws.innerHTML = '';
    if (wr.chars.length) {
      var wcard = lessonCard(wr);
      hcard(ws, 'k3', 'note', '還不熟的字', '寫對兩次就過關！');
      ws.appendChild(hchars(wr.chars, 5));
      ws.appendChild(hbtn('練習')).querySelector('button').addEventListener('click', function () { wcard.click(); });
    }
    renderNotices();
    renderResume();
    renderToday();
    $('homeRow').hidden = $('resumeBar').hidden && $('todayCard').hidden && ws.hidden;
    var total = Object.keys(store.progress).filter(function (k) { return store.progress[k].write; }).length;
    $('totalStamp').textContent = total ? '已經寫會 ' + total + ' 個字' : '';
  }

  // ---------- 單課頁 ----------
  var cur = { lesson: null, idx: 0, mode: 'watch' };
  var tab = 'chars';
  function setTab(t) {
    tab = t;
    document.querySelectorAll('.tab').forEach(function (b) { var on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('tabChars').hidden = t !== 'chars'; $('tabRadicals').hidden = t !== 'radicals';
    sizeRad();
  }
  // 部首表的字格跟字卡一樣大：用字卡的排法（每格至少 118、間距 12；手機一排 3 格、間距 8）算出一格多寬
  function sizeRad() {
    var rg = $('radGrid'); if (!rg || $('tabRadicals').hidden) return;
    var W = rg.clientWidth; if (!W) return; // 頁面還沒顯示時量不到寬度，等 ResizeObserver 顯示後再算
    var ph = window.matchMedia('(max-width: 700px)').matches, gap = ph ? 8 : 12;
    var n = ph ? 3 : Math.max(1, Math.floor((W + gap) / (118 + gap)));
    rg.style.setProperty('--cw', ((W - (n - 1) * gap) / n) + 'px');
  }
  window.addEventListener('resize', sizeRad);
  if (window.ResizeObserver) new ResizeObserver(function () { sizeRad(); }).observe($('radGrid'));
  document.querySelectorAll('.tab').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.tab); }); });

  function openLesson(id) {
    var l = findLesson(id);
    if (!l) { show('home'); renderHome(); return; }
    cur.lesson = l;
    // 練寫字卡片：有練過就寫上次的結果
    var pr = store.prac[l.id];
    $('btnStartAll').querySelector('small').textContent = pr ? '上次寫對 ' + pr.ok + ' / ' + pr.n + ' 字' + (pr.bad.length ? '，' + pr.bad.length + ' 個不太會' : '') : '看筆順，一筆一筆跟著寫';
    $('lessonTitle').textContent = (l.custom ? '' : l.no + '　') + l.name;
    $('btnEditList').hidden = !l.custom || l.builtIn;
    $('keyLegend').hidden = true;
    $('keyLegend').textContent = l.custom ? '紅框的字是課本生字' : '紅框的字：老師補充的成語裡也有考';
    var g = $('charGrid'); g.innerHTML = '';
    var rg = $('radGrid'); rg.innerHTML = '';
    l.chars.forEach(function (ch, i) {
      var p = prog(ch), m = charMeta(ch), zy = readingIn(ch, l);
      // 字卡：字格＋注音
      var cc = document.createElement('button');
      cc.type = 'button'; cc.className = 'char-cell';
      cc.innerHTML = '<span class="cc-box"><span class="ch"></span>' + (p.write ? '<span class="ok">✓</span>' : '') + '</span><span class="cc-zy">' + zyHTML(zy) + '</span>';
      cc.querySelector('.ch').textContent = ch;
      cc.setAttribute('aria-label', '練習「' + ch + '」');
      cc.addEventListener('click', function () { openPractice(i); });
      g.appendChild(cc);
      // 部首表：卡片
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ccard' + (p.write ? ' done' : '');
      b.innerHTML = '<span class="cc-top"><span class="cc-box"><span class="ch"></span></span><span class="cc-zy">' + zyHTML(zy) + '</span>' + (p.write ? '<span class="ok" aria-label="練會了">✓</span>' : '') + '</span>' +
        '<span class="cc-meta"><span class="cc-r"><span class="rad-ch"></span>' + (m.r ? zyHTML(RADZY[m.r]) : '') + '</span><span class="cc-n"></span></span><span class="cc-words"></span>';
      b.querySelector('.ch').textContent = ch;
      b.querySelector('.rad-ch').textContent = m.r || '—';
      b.querySelector('.cc-n').textContent = m.s ? m.s + ' 畫' : '';
      b.querySelector('.cc-words').textContent = wordsWith(ch, l).slice(0, 2).join('、');
      b.setAttribute('aria-label', '練習「' + ch + '」');
      b.addEventListener('click', function () { openPractice(i); });
      rg.appendChild(b);
    });
    var wl = $('wordList'); wl.innerHTML = '';
    var bw = l.bookWords || l.words;
    $('wordsZone').hidden = !bw.length;
    bw.forEach(function (w) { var c = wordChip(w, null, null); c.classList.add('static'); wl.appendChild(c); });
    var xl = $('extraLinks'); xl.innerHTML = '';
    $('wordsZone').hidden = true;
    if (bw.length) {
      var bg = document.createElement('div'); bg.className = 'extra-group';
      bg.innerHTML = '<div class="eg-head"><b>課本語詞<small></small></b></div><div class="word-list"></div>';
      bg.querySelector('small').textContent = bw.length;
      bw.forEach(function (w) { var c = wordChip(w, l.chars, function () { openWordCard(w, l); }); bg.querySelector('.word-list').appendChild(c); });
      xl.appendChild(bg);
    }
    (l.extras || []).forEach(function (x) {
      var grp = document.createElement('div'); grp.className = 'extra-group';
      grp.innerHTML = '<div class="eg-head"><b></b></div><div class="word-list"></div>';
      grp.querySelector('b').textContent = x.name;
      {
        grp.querySelector('b').textContent = extraTags(x).map(function (t) { return t[1]; }).join('、');
        var sm = document.createElement('small'); sm.textContent = x.items.length; grp.querySelector('b').appendChild(sm);
      }
      if (false) extraTags(x).forEach(function (t) {
        var tg = document.createElement('span'); tg.className = 'tag-extra ' + t[2]; tg.textContent = t[1] + ' ' + t[0];
        grp.querySelector('b').before(tg);
      });
      if (!x.builtIn) {
        var eb = document.createElement('button'); eb.type = 'button'; eb.className = 'icon-btn eg-edit'; eb.setAttribute('aria-label', '修改或刪除這組');
        eb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5l1-4.2L15.8 5a2.1 2.1 0 0 1 3 3L8.6 18.3z"/><path d="M13.8 7l3 3"/></svg>';
        eb.addEventListener('click', function () { requireParent('修改補充', function () { openEditor(x); }); });
        grp.querySelector('.eg-head').appendChild(eb);
      }
      var list = grp.querySelector('.word-list');
      x.items.forEach(function (w) {
        list.appendChild(wordChip(w, l.chars, function () { openWordCard(w, l); }));
      });
      xl.appendChild(grp);
    });
    if (!l.custom) {
      var add = document.createElement('button'); add.type = 'button'; add.className = 'zone-link'; add.id = 'btnAddWords';
      add.textContent = '＋ 加語詞';
      add.addEventListener('click', function () { requireParent('新增補充', function () { openEditor(null, l.id); }); });
      var zh = $('extraZone').querySelector('.zone-head'), old = zh.querySelector('#btnAddWords'); if (old) old.remove();
      zh.appendChild(add);
    }
    $('extraZone').hidden = !xl.children.length;
    $('btnDictation').disabled = !l.pool.length;
    var lp = $('lessonPapers'); lp.innerHTML = '';
    var lts = store.tests.filter(function (r) { return r.lesson === l.id; }), lqs = store.qlog.filter(function (r) { return r.lesson === l.id; });
    lts.slice(0, 10).map(function (r) { return [r.t, testRow(r, 'lesson')]; }).concat(lqs.slice(0, 5).map(function (r) { return [r.t, quizRow(r, 'lesson')]; }))
      .sort(function (a, b) { return b[0] - a[0]; }).forEach(function (x) { lp.appendChild(x[1]); });
    $('lessonPapersZone').hidden = !lts.length && !lqs.length;
    renderFocus(l);
    setTab(tab);
    show('lesson');
  }
  // 重點整理（有資料的課才顯示）＋這一課的評量卷入口
  function renderFocus(l) {
    var f = window.FOCUS && FOCUS[l.id], zone = $('focusZone'), body = $('focusBody');
    zone.hidden = !f; body.innerHTML = '';
    if (!f) return;
    function row(label, text) {
      var d = document.createElement('div'); d.className = 'focus-row';
      d.innerHTML = '<b></b><p></p>';
      d.querySelector('b').textContent = label;
      d.querySelector('p').textContent = text;
      body.appendChild(d);
    }
    if (f.gist) row('課文大意', f.gist + (f.genre ? '（' + f.genre + '）' : ''));
    if (f.pairs && f.pairs.length) {
      var d = document.createElement('div'); d.className = 'focus-row';
      d.innerHTML = '<b>字形比較</b><p class="focus-pair"></p>';
      var fp = d.querySelector('.focus-pair');
      f.pairs.forEach(function (p) {
        var s = document.createElement('span');
        s.innerHTML = '<span class="fp-ch"></span> ';
        s.querySelector('.fp-ch').textContent = p.chars.join('／');
        s.appendChild(document.createTextNode(p.chars.map(function (c) {
          return (p.words[c] || []).slice(0, 2).join('、');
        }).join('；')));
        fp.appendChild(s);
      });
      body.appendChild(d);
    }
    (f.poly || []).forEach(function (p) {
      row('字音比較', '');
      body.lastChild.querySelector('p').innerHTML = p.readings.map(function (r) {
        return '<span class="fz"><span class="fz-ch">' + esc(p.ch) + zyHTML(r.zy) + '</span>' + esc(r.words.join('、')) + '</span>'; }).join('');
    });
    if (f.patterns && f.patterns.length) row('句型', f.patterns.join('；'));
    if (f.idioms && f.idioms.length)
      row('延伸成語', ''), body.lastChild.querySelector('p').innerHTML = f.idioms.map(function (it) { return '<span class="fi"><b>' + esc(it.w) + '</b>' + esc(it.mean) + '</span>'; }).join('');
  }
  $('btnLessonExam').addEventListener('click', function () {
    if (cur.lesson) openExamSetup(cur.lesson.id);
  });
  // 語詞：每個字右邊帶注音
  function wordChip(w, hl, onClick) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'word-chip';
    var zs = wordZy(w);
    chs(w).forEach(function (c, i) {
      var s = document.createElement('span'); s.className = 'wc' + (hl && (Array.isArray(hl) ? hl.indexOf(c) >= 0 : c === hl) ? ' hl' : '');
      s.innerHTML = '<span class="wc-ch"></span>' + zyHTML(zs[i]);
      s.querySelector('.wc-ch').textContent = c;
      b.appendChild(s);
    });
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  // 語詞卡：注音、解釋、例句
  function noteOf(w, l) {
    var all = [l].concat(allLessons());
    for (var i = 0; i < all.length; i++) if (all[i] && all[i].notes && all[i].notes[w]) return all[i].notes[w];
    return null;
  }
  var cardWord = '';
  function openWordCard(w, l) {
    cardWord = w;
    var n = noteOf(w, l) || {};
    var box = $('wcWord'); box.innerHTML = '';
    box.appendChild(wordChip(w, null, null));
    $('wcMean').textContent = n.mean || ''; $('wcMeanRow').hidden = !n.mean;
    $('wcEx').textContent = n.ex || ''; $('wcExRow').hidden = !n.ex;
    $('wordCard').hidden = false;
    var big = $('wcBig'); big.innerHTML = '';
    var cs = chs(w), zs = wordZy(w), lc = (l && l.chars) || [];
    var mx = Math.max(2, Math.min(4, Math.floor((big.clientWidth + 10) / 96))), rws = Math.ceil(cs.length / mx);
    big.style.setProperty('--cols', cs.length <= mx ? cs.length : Math.ceil(cs.length / Math.max(2, rws)));
    cs.forEach(function (c, k) {
      var cell = document.createElement('button'); cell.type = 'button'; cell.className = 'wc-cell' + (lc.indexOf(c) >= 0 ? ' mine' : '');
      cell.innerHTML = '<span class="wc-box"><span class="wc-w"></span><span class="play-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5"/><path d="M10 8.2v7.6l6-3.8z"/></svg></span></span><span class="wc-z">' + zyHTML(zs[k]) + '</span>';
      cell.setAttribute('aria-label', '看「' + c + '」的筆順');
      big.appendChild(cell);
      var wr = null, el = cell.querySelector('.wc-w');
      requestAnimationFrame(function () {
        try { wr = makeWriter(el, c, { showCharacter: true, showOutline: true, padding: 6 }); } catch (e) { el.textContent = c; }
      });
      cell.addEventListener('click', function () { if (wr) { cell.classList.add('playing'); wr.animateCharacter({ onComplete: function () { cell.classList.remove('playing'); } }); } });
    });
    speak(w);
  }
  $('wcSpeak').addEventListener('click', function () { var n = noteOf(cardWord, cur.lesson); speak(cardWord + (n && n.ex ? '。' + n.ex : '')); });

  // ---------- 練習頁 ----------
  var writer = null, stepIdx = 0, gridMi = lsGet('szp-grid', 'tian') === 'mi';

  function makeWriter(el, ch, opts) {
    el.innerHTML = '';
    var size = Math.floor(el.parentNode.getBoundingClientRect().width) || 300;
    var base = {
      width: size, height: size, padding: Math.round(size * 0.07),
      charDataLoader: loader,
      strokeColor: cssVar('--ink'), outlineColor: cssVar('--line'), drawingColor: cssVar('--ink'),
      highlightColor: cssVar('--gold'), drawingWidth: Math.max(5, Math.round(size / 34 * penF())),
      strokeAnimationSpeed: 0.8, delayBetweenStrokes: 350,
      showHintAfterMisses: 3, leniency: LEN(), highlightOnComplete: true, renderer: 'svg'
    };
    for (var k in opts) base[k] = opts[k];
    return HanziWriter.create(el, ch, base);
  }
  function setHint(t, cls) { var h = $('hint'); h.textContent = t || ''; h.className = 'hint' + (cls ? ' ' + cls : ''); }
  function applyGrid() {
    document.querySelectorAll('.board, .dict-board').forEach(function (b) { b.classList.toggle('mi', gridMi); });
    document.querySelectorAll('#gridSeg button').forEach(function (b) { b.classList.toggle('on', (b.dataset.g === 'mi') === gridMi); });
  }

  // 字格大小：橫放看高度、直放留空間給下面按鈕
  function sizeBig() {
    var wrap = document.querySelector('.board-wrap'), cell = document.querySelector('.big-cell');
    var stacked = window.matchMedia('(max-width: 900px), (orientation: portrait)').matches;
    var room = stacked ? window.innerWidth - 32 : window.innerWidth - 32 - 270;
    var w = Math.min(room, window.innerHeight - (stacked ? (window.innerWidth < 600 ? 415 : 520) : 310), stacked ? 560 : 530);
    w = Math.max(Math.floor(w), window.innerWidth < 600 ? 140 : 240);
    cell.style.width = w + 'px';
    document.querySelector('#practice .practice-body').style.setProperty('--bw', w + 'px');
    $('boardZy').style.fontSize = Math.round(w * 0.085) + 'px';
  }
  // 這一輪要練的字（預設整課；「不太會的再練習一下」只放錯的）＋每個字的結果
  var pracRun = null;
  function openPractice(i, keep) {
    if (!keep || !pracRun || pracRun.lid !== cur.lesson.id) pracRun = { lid: cur.lesson.id, list: cur.lesson.chars.map(function (_, k) { return k; }), res: {} };
    if (pracRun.list.indexOf(i) < 0) i = pracRun.list[0];
    cur.idx = i;
    $('pDone').hidden = true; $('pTitle').hidden = true;
    document.querySelector('#practice .practice-body').hidden = false; $('pDots').hidden = false;
    document.querySelector('#practice .topbar .pager').hidden = false; $('gridSeg').style.visibility = '';
    fix = null; $('practice').classList.remove('fixing'); $('btnPrev').textContent = '‹ 上一個字';
    if (findLesson(cur.lesson.id)) lsSet('szp-lastprac', JSON.stringify({ lid: cur.lesson.id, idx: i, t: Date.now() }));
    prac = null;
    show('practice');
    applyGrid();
    renderPracticeInfo();
    sizeBig();
    startMode();
  }
  function renderPracticeInfo() {
    var l = cur.lesson, ch = l.chars[cur.idx], m = charMeta(ch), zy = readingIn(ch, l);
    var pos = pracRun.list.indexOf(cur.idx), n = pracRun.list.length;
    $('btnPracticeBack').textContent = '‹ ' + (l.custom ? l.name : l.no);
    $('pIndex').textContent = '第 ' + (pos + 1) + ' / ' + n + ' 字';
    renderPDots();
    $('boardZy').innerHTML = zyHTML(zy);
    $('infoRad').innerHTML = m.r ? esc(m.r) + zyHTML((window.RADZY || {})[m.r] || '') : '—';
    $('infoStrokes').innerHTML = m.s ? m.s + '<small>畫</small>' : '—';
    $('infoWarn').hidden = true;
    getCharData(ch).then(function () {
      if (l.chars[cur.idx] === ch) $('infoWarn').hidden = source[ch] !== 'cn';
    }, function () { setHint('找不到這個字的筆順，請檢查網路', 'oops'); });
    var cw = $('ctxWords'); cw.innerHTML = '';
    wordsWith(ch, l).slice(0, 4).forEach(function (w) { cw.appendChild(wordChip(w, ch, function () { openWordCard(w, l); })); });
    $('btnPrev').disabled = pos === 0;
  }
  function renderPDots() {
    var ch = cur.lesson.chars;
    $('pDots').innerHTML = pracRun.list.map(function (k) {
      var r = pracRun.res[ch[k]];
      return '<i class="' + (r === 'ok' ? 'ok' : r === 'x' ? 'bad' : '') + (k === cur.idx ? ' now' : '') + '"></i>';
    }).join('');
  }
  // 練完：完成章＋每個字的結果
  function showPracDone() {
    stopWriter(writer);
    var ch = cur.lesson.chars, list = pracRun.list, ok = 0, bad = [];
    list.forEach(function (k) { var r = pracRun.res[ch[k]]; if (r === 'ok') ok++; if (r === 'x') bad.push(k); });
    // 存起來給課主頁看：整課練完就整筆換新；只練不太會的，就把練對的從不太會裡拿掉
    if (findLesson(cur.lesson.id) && (ok || bad.length)) {
      var full = list.length === ch.length, pr = store.prac[cur.lesson.id];
      if (full || !pr) store.prac[cur.lesson.id] = { ok: ok, n: list.length, bad: bad.map(function (k) { return ch[k]; }), t: Date.now() };
      else { list.forEach(function (k) { if (pracRun.res[ch[k]] === 'ok' && pr.bad.indexOf(ch[k]) >= 0) { pr.bad.splice(pr.bad.indexOf(ch[k]), 1); pr.ok = Math.min(pr.n, pr.ok + 1); } }); pr.t = Date.now(); }
      save();
    }
    $('pDone').innerHTML = '<div class="review-head"><div class="result-stamp small done">完成</div><div class="review-sum"><p class="review-score sl"><span>寫對<b>' + ok + '</b><i>/ ' + list.length + ' 字</i></span></p></div></div>' +
      '<div class="pd-grid">' + list.map(function (k) {
        var r = pracRun.res[ch[k]];
        return '<div class="pd-c ' + (r || 'no') + '">' + esc(ch[k]) + (r ? '<i>' + (r === 'ok' ? '✓' : '✗') + '</i>' : '') + '</div>';
      }).join('') + '</div>' +
      (bad.length ? '<div class="pd-nav"><button class="btn primary" type="button" id="btnPracAgain">不太會的再練習一下 ›</button></div>' : '');
    document.querySelector('#practice .practice-body').hidden = true; $('pDots').hidden = true;
    document.querySelector('#practice .topbar .pager').hidden = true; $('pTitle').hidden = false; $('gridSeg').style.visibility = 'hidden';
    $('pDone').hidden = false;
    var again = $('btnPracAgain');
    if (again) again.addEventListener('click', function () {
      pracRun.list = bad; bad.forEach(function (k) { delete pracRun.res[ch[k]]; });
      openPractice(bad[0], true);
    });
  }
  // 主按鈕：寫了還沒檢查 → 寫好了；其他 → 下一個字
  function updatePNext() {
    if (fix) { $('btnNext').textContent = prac && prac.checked && prac.ok ? (fix.i === fix.list.length - 1 ? '訂正完了 ✓' : '下一個字 ›') : '寫好了 ›'; return; }
    var last = pracRun.list.indexOf(cur.idx) === pracRun.list.length - 1;
    $('btnNext').textContent = prac && prac.strokes.length && !prac.checked ? '寫好了 ✓' : last ? '練完了 ✓' : '下一個字 ›';
  }
  function stamp(text) { var s = $('stamp'); s.hidden = true; void s.offsetWidth; s.textContent = text; s.hidden = false; }
  function stopWriter(w) { if (w && w.cancelQuiz) { try { w.cancelQuiz(); } catch (e) {} } }
  var prac = null;
  function pChar() { return fix ? fix.list[fix.i].c : cur.lesson.chars[cur.idx]; } // 訂正也用這個畫面
  function startMode() {
    var ch = pChar();
    if (!prac || prac.ch !== ch) prac = { ch: ch, strokes: [], checked: false };
    $('stamp').hidden = !prac.checked || $('stamp').hidden;
    stopWriter(writer);
    // 左邊：正確的字（點一下看筆順）
    writer = makeWriter($('refWriter'), ch, { showCharacter: true, showOutline: true });
    // 右邊：自己寫
    var old = $('pInk'), cv = old.cloneNode(false); old.parentNode.replaceChild(cv, old);
    setupInk(cv, prac.strokes, function () { updatePNext(); }, function () {
      if (!prac.checked) return;
      prac.strokes.length = 0; prac.checked = false; cv._redraw();
      $('stamp').hidden = true; setHint('');
    });
    if (!prac.checked) setHint('');
    updatePNext();
  }
  function checkPractice() {
    var ch = prac.ch, st = prac.strokes;
    getCharData(ch).then(function (d) {
      if (!prac || prac.ch !== ch) return;
      var r = level === 'strict' ? FreeJudge.judge(st, d.medians, FREE_LEN.strict) : FreeJudge.judgeShape(st, d.medians, FREE_LEN[level], ch, rivalMap());
      prac.checked = true;
      if (r.ok) { markDone('write'); setHint('寫對了！', 'good'); pracRun.res[ch] = 'ok'; } // 重寫寫對了就算會（看最後一次）
      else { setHint('再看一下！', 'oops'); pracRun.res[ch] = 'x'; }
      renderPDots();
      updatePNext();
    }, function () { setHint('找不到這個字的筆順，請檢查網路', 'oops'); });
  }
  function pracWhy(w) {
    var m = (w || '').match(/比較像「(.+)」/);
    if (m) return '好像寫成「' + m[1] + '」了，對照左邊再寫一次';
    if (/筆順/.test(w)) return w + '，點左邊的字可以看筆順';
    if (/筆/.test(w || '')) return w + '，對照左邊再寫一次';
    return '有些地方不太像，對照左邊再寫一次';
  }
  function quiz(hintAfter, done) {
    var miss = 0;
    writer.quiz({
      showHintAfterMisses: hintAfter, leniency: LEN(), markStrokeCorrectAfterMisses: level === 'loose' ? 4 : false,
      onMistake: function (d) { if (!realMiss(d)) return; miss++; setHint('第 ' + (d.strokeNum + 1) + ' 筆不太對，再試試看', 'oops'); },
      onCorrectStroke: function (d) { setHint('第 ' + (d.strokeNum + 1) + ' 筆 ✓', 'good'); },
      onComplete: function () { done(miss); }
    });
  }
  function markDone(m) {
    var ch = cur.lesson.chars[cur.idx];
    var was = (store.progress[ch] || {})[m];
    (store.progress[ch] = store.progress[ch] || {})[m] = true;
    if (m === 'write' && !was) logDay('w');
    save();
  }

  $('btnReplay').addEventListener('click', function () { if (!prac) return; prac.strokes.length = 0; prac.checked = false; $('pInk')._redraw(); $('stamp').hidden = true; setHint(''); updatePNext(); });
  $('btnPUndo').addEventListener('click', function () { if (!prac || !prac.strokes.length) return; prac.strokes.pop(); prac.checked = false; $('pInk')._redraw(); $('stamp').hidden = true; setHint(''); updatePNext(); });
  $('refCell').addEventListener('click', function () { if (writer) { stopWriter(writer); writer.animateCharacter(); } });
  $('btnSpeak').addEventListener('click', function () { if (fix) { var x = fix.list[fix.i]; speak(x.c + '，' + fixWordOf(x) + '的' + x.c); return; } sayChar(cur.lesson.chars[cur.idx], cur.lesson); });
  $('btnPrev').addEventListener('click', function () { if (fix) { fixNext(); return; } var p = pracRun.list.indexOf(cur.idx); if (p > 0) openPractice(pracRun.list[p - 1], true); });
  $('btnNext').addEventListener('click', function () {
    if (fix) {
      if (prac && prac.checked && prac.ok) fixNext();
      else if (prac && prac.strokes.length && !prac.checked) checkFix();
      else if (prac && prac.strokes.length) setHint('擦掉再寫一次', 'oops');
      else setHint('先寫寫看', 'oops');
      return;
    }
    if (prac && prac.strokes.length && !prac.checked) { checkPractice(); return; }
    var p = pracRun.list.indexOf(cur.idx);
    if (p < pracRun.list.length - 1) openPractice(pracRun.list[p + 1], true);
    else showPracDone();
  });
  $('btnPracticeBack').addEventListener('click', function () { stopWriter(writer); if (fix) { var rec = fix.rec; fix = null; $('practice').classList.remove('fixing'); if (rec.exam) openExamReview(rec.exam); else openReview(rec); return; } openLesson(cur.lesson.id); });
  document.querySelectorAll('#gridSeg button').forEach(function (b) { b.addEventListener('click', function () { gridMi = b.dataset.g === 'mi'; lsSet('szp-grid', gridMi ? 'mi' : 'tian'); applyGrid(); }); });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!$('practice').hidden && $('pDone').hidden) { sizeBig(); startMode(); }
      else if (!$('dictation').hidden && dict && !dict.done) renderDictItem(true);
      else if (!$('paper').hidden && paper) renderPaper(true);
    }, 300);
  });

  // ---------- 聽寫設定 ----------
  var kinds = JSON.parse(lsGet('szp-kinds', '["word","circle","idiom"]'));
  if (kinds.indexOf('word') >= 0 && kinds.indexOf('circle') < 0 && !lsGet('szp-kinds2', '')) { kinds.push('circle'); lsSet('szp-kinds2', '1'); }
  // 兩、三個字的：課本裡的算「課本語詞」，老師補充的算「老師圈詞」；四個字以上都算「成語」
  function poolByKind(l) {
    var o = { char: [], word: [], circle: [], idiom: [], more: [] }, bw = l.bookWords;
    Object.keys(l.more || {}).forEach(function (c) { l.more[c].forEach(function (w) { if (o.more.indexOf(w) < 0) o.more.push(w); }); });
    var cc = l.circles || [];
    // 課本語詞＝課本列的語詞；老師圈詞＝老師圈的全部（可以跟課本語詞重複，一起考時不會重複出題）；成語＝老師給的成語單
    l.pool.forEach(function (t) {
      var k = kindOf(t);
      if (k === 'char') { o.char.push(t); return; }
      if (bw && bw.indexOf(t) >= 0) { o.word.push(t); if (cc.indexOf(t) >= 0) o.circle.push(t); return; }
      if (cc.indexOf(t) >= 0 || (k === 'word' && bw)) { o.circle.push(t); return; }
      o[k].push(t);
    });
    return o;
  }
  var radAfter = null, quizReturn = null;
  // 考完部首回到成績單
  function backToReview() {
    var rec = quizReturn; quizReturn = null;
    if (quizSt && quizSt.res) {
      var done = quizSt.res.filter(function (r) { return r != null; }).length;
      if (done) rec.rad = { ok: quizSt.res.filter(Boolean).length, n: done, wrong: quizSt.qs.filter(function (_, i) { return quizSt.res[i] === false; }).map(function (q) { return q.ch + '（' + q.ans + '）'; }), qs: quizItems(quizSt) };
      save();
    }
    reviewFrom = 'test'; openReview(rec);
    var sc = recScore(rec); speak(sc.pct >= 0.7 ? '好棒！' : '寫完了！');
  }
  function openSetup() {
    var l = cur.lesson, p = poolByKind(l);
    $('setupTitle').textContent = '考圈詞';
    $('setupSub').textContent = l.custom ? l.name : l.no + ' ' + l.name;
    var avail = Object.keys(p).filter(function (k) { return p[k].length; });
    if (!kinds.some(function (k) { return p[k].length; })) kinds = avail.slice(0, 1);
    document.querySelectorAll('#kindChips .chip').forEach(function (b) {
      var k = b.dataset.kind, n = p[k].length;
      b.querySelector('small').textContent = n ? n + ' 題' : '這課沒有';
      b.disabled = !n;
      b.classList.toggle('on', n > 0 && kinds.indexOf(k) >= 0);
      b.setAttribute('aria-pressed', b.classList.contains('on'));
    });
    $('optSpeak').checked = lsGet('szp-autospeak', '1') === '1';
    $('optRad').checked = lsGet('szp-rad', '0') === '1';
    $('optIdk').checked = lsGet('szp-idkey', '0') === '1';
    $('optIdkRow').hidden = !p.idiom.length;
    setWay(lsGet('szp-way', 'paper'));
    $('tmodeWrap').hidden = !mockOK(l);
    setTmode(mockOK(l) ? tmode : 'all');
    $('dictSetup').hidden = false;
  }
  function selectedKinds() {
    return Array.prototype.filter.call(document.querySelectorAll('#kindChips .chip.on'), function () { return true; }).map(function (b) { return b.dataset.kind; });
  }
  function mockItems(l) {
    var p = poolByKind(l), out = [];
    function has(c) { return function (w) { return w.indexOf(c) >= 0; }; }
    l.chars.forEach(function (c) {
      var keyed = p.idiom.filter(function (w) { return has(c)(w) && (l.idiomKeys || []).indexOf(c) >= 0; });
      var pick = keyed[0] || p.idiom.filter(has(c))[0];
      if (!pick && l.more && l.more[c]) { var ws = l.more[c].slice(0, 2); pick = ws.join(''); }
      if (!pick) pick = p.circle.filter(has(c))[0] || (l.bookWords || []).filter(has(c))[0] || c;
      if (out.indexOf(pick) < 0) out.push(pick);
    });
    return out;
  }
  var tmode = lsGet('szp-tmode', 'mock');
  function setTmode(m) {
    tmode = m;
    document.querySelectorAll('#tmodeChips .chip').forEach(function (b) { var on = b.dataset.tm === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('kindWrap').hidden = m === 'mock' && mockOK(cur.lesson);
    $('mockWrap').hidden = !$('kindWrap').hidden;
    updateGo();
  }
  function mockOK(l) { return !l.custom; }
  function buildItems(l, ks) {
    var p = poolByKind(l), items = [];
    ks.forEach(function (k) { if (k !== 'char') p[k].forEach(function (t) { if (items.indexOf(t) < 0) items.push(t); }); });
    if (ks.indexOf('char') >= 0) {
      var joined = items.join('');
      items = items.concat(p.char.filter(function (c) { return joined.indexOf(c) < 0; }));
    }
    return items;
  }
  // 考幾題：全部／20／10。從每種裡照比例隨機抽，順序照原本的（課本）順序
  var cntPref = +lsGet('szp-cnt', '0') || 0;
  function effCnt(total) { return cntPref && total > cntPref ? cntPref : 0; }
  function buildGroups(l, ks) {
    var p = poolByKind(l), seen = [], g = [];
    ks.forEach(function (k) { if (k === 'char') return; var a = p[k].filter(function (t) { if (seen.indexOf(t) >= 0) return false; seen.push(t); return true; }); if (a.length) g.push(a); });
    if (ks.indexOf('char') >= 0) { var joined = seen.join(''), cs = p.char.filter(function (c) { return joined.indexOf(c) < 0; }); if (cs.length) g.push(cs); }
    return g;
  }
  function sampleItems(items, groups, n) {
    var total = items.length, q = groups.map(function (a) { return a.length * n / total; });
    var take = q.map(function (x, i) { return Math.min(groups[i].length, Math.max(1, Math.floor(x))); });
    var sum = function () { return take.reduce(function (s, x) { return s + x; }, 0); };
    while (sum() > n) { var mi = take.indexOf(Math.max.apply(null, take)); take[mi]--; }
    while (sum() < n) { var best = -1, bv = -1; q.forEach(function (x, i) { var r = x - take[i]; if (take[i] < groups[i].length && r > bv) { bv = r; best = i; } }); if (best < 0) break; take[best]++; }
    var pick = [];
    groups.forEach(function (a, i) { pick = pick.concat(shuffle(a).slice(0, take[i])); });
    return items.filter(function (t) { return pick.indexOf(t) >= 0; });
  }
  function setupItems() {
    if (tmode === 'mock' && mockOK(cur.lesson)) return mockItems(cur.lesson);
    var ks = selectedKinds(), items = buildItems(cur.lesson, ks), n = effCnt(items.length);
    return n ? sampleItems(items, buildGroups(cur.lesson, ks), n) : items;
  }
  function renderCnt(total) {
    var eff = effCnt(total);
    document.querySelectorAll('#cntSeg button').forEach(function (b) {
      var n = +b.dataset.n; b.disabled = n > 0 && total <= n;
      b.classList.toggle('on', n === eff); b.setAttribute('aria-pressed', n === eff);
    });
  }
  document.querySelectorAll('#cntSeg button').forEach(function (b) { b.addEventListener('click', function () { cntPref = +b.dataset.n; lsSet('szp-cnt', String(cntPref)); updateGo(); }); });
  function updateGo() {
    var mk = tmode === 'mock' && mockOK(cur.lesson), all = mk ? 0 : buildItems(cur.lesson, selectedKinds()).length;
    if (!mk) renderCnt(all);
    var n = mk ? mockItems(cur.lesson).length : effCnt(all) || all;
    if (tmode === 'mock' && mockOK(cur.lesson)) {
      var its = mockItems(cur.lesson), c = { idiom: 0, more: 0 }, other = 0;
      its.forEach(function (t) { var k = kindOf(t); if (c[k] != null) c[k]++; else other++; });
      // 隨堂考：跟「全部」一樣的卡片，只列會考的（勾好、不能點）
      $('mockKinds').innerHTML = [['成語', c.idiom], ['造詞', c.more], ['語詞', other]].filter(function (x) { return x[1]; })
        .map(function (x) { return '<span class="chip on"><b>' + x[0] + '</b><small>' + x[1] + ' 題</small></span>'; }).join('');
    }
    $('btnSetupGo').disabled = !n;
    $('btnSetupGo').textContent = n ? '開始考 ' + n + ' 題 ›' : '請選題型';
  }
  document.querySelectorAll('#kindChips .chip').forEach(function (b) {
    b.addEventListener('click', function () { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); updateGo(); });
  });
  function setWay(w) {
    document.querySelectorAll('#wayChips .chip').forEach(function (b) { var on = b.dataset.way === w; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  document.querySelectorAll('#wayChips .chip').forEach(function (b) { b.addEventListener('click', function () { setWay(b.dataset.way); }); });
  document.querySelectorAll('#tmodeChips .chip').forEach(function (b) { b.addEventListener('click', function () { setTmode(b.dataset.tm); if (mockOK(cur.lesson)) lsSet('szp-tmode', b.dataset.tm); }); });
  $('btnSetupCancel').addEventListener('click', function () { $('dictSetup').hidden = true; });
  $('btnSetupGo').addEventListener('click', function () {
    kinds = selectedKinds(); lsSet('szp-kinds', JSON.stringify(kinds));
    lsSet('szp-autospeak', $('optSpeak').checked ? '1' : '0');
    lsSet('szp-rad', $('optRad').checked ? '1' : '0');
    if (!$('optIdkRow').hidden) lsSet('szp-idkey', $('optIdk').checked ? '1' : '0');
    radAfter = $('optRad').checked ? cur.lesson : null;
    var mock = tmode === 'mock' && mockOK(cur.lesson), items = setupItems();
    $('dictSetup').hidden = true;
    lsSet('szp-way', 'paper');
    startPaper(items, mock);
  });

  // ---------- 聽寫 ----------
  var dict = null;
  var GRID_SVG = $('board').querySelector('.grid-lines').outerHTML;
  var KIND_NAME = { char: '單字', word: '語詞', circle: '圈詞', idiom: '成語', more: '造詞' };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function startDictation(items) {
    dict = { items: shuffle(items), all: items.slice(), i: 0, results: [], writers: [], done: false };
    saveDraft();
    show('dictation');
    $('dictResult').hidden = true;
    renderDictItem();
  }
  // 單字題：放在語詞裡，其他字印出來，只寫要考的那一格
  function ctxWord(item) { return chs(item).length === 1 ? wordsWith(item, cur.lesson)[0] || '' : ''; }
  function layoutCells(box, item, cw, fill) {
    var w = ctxWord(item), disp = chs(w || item), zs = wordZy(w || item), at = w ? disp.indexOf(item) : -1, cells = [];
    box.innerHTML = '';
    disp.forEach(function (ch, i) {
      var d = document.createElement('div'), given = at >= 0 && i !== at;
      d.className = 'cell dict-cell' + (given ? ' given' : '');
      d.style.width = cw + 'px';
      d.innerHTML = '<div class="dict-board' + (gridMi ? ' mi' : '') + '">' + GRID_SVG + (given ? '<span class="given-ch"></span>' : fill) + '</div><div class="zy-col" style="font-size:' + Math.round(cw * 0.085) + 'px">' + zyHTML(zs[i]) + '</div>';
      if (given) { var g = d.querySelector('.given-ch'); g.textContent = ch; g.style.fontSize = Math.round(cw * 0.6) + 'px'; }
      box.appendChild(d);
      if (!given) cells.push(d);
    });
    return cells;
  }
  function cellWidth(item, box, extra) {
    var n = chs(ctxWord(item) || item).length, W = box.clientWidth || window.innerWidth - 40, H = window.innerHeight;
    var gap = W < 500 ? 6 : 12, cw;
    box.classList.remove('two-col');
    if (H > W && W < 600) {
      // 手機直拿：固定兩欄（四字成語排 2×2，左上 1、右上 2、左下 3、右下 4），每一題格子一樣大
      var avail = H - 300 - 130;
      cw = Math.min(360, (W - gap) / 2, (avail - gap) / 2 / 0.83);
      box.style.maxWidth = n > 1 ? Math.ceil(2 * Math.floor(cw) + gap + 2) + 'px' : '';
      box.classList.toggle('two-col', n > 2);
    } else if (H > W) {
      // iPad 直拿：跟橫拿一樣排一排
      cw = Math.min(360, (W - 3 * gap) / 4);
      box.style.maxWidth = '';
    } else {
      // 橫拿：一排，照四個字的寬度算，每一題格子一樣大
      cw = Math.min(360, (W - 3 * gap) / 4, (H - extra) * 1.2);
      box.style.maxWidth = '';
    }
    // 兩個語詞：一個語詞一行，高度要放得下兩行
    if (PAIRS[item] && !(H > W && W < 600)) cw = Math.min(360, (W - 3 * gap) / 2, (H - 440 - gap) / 2 / 0.83);
    return Math.max(W < 500 ? 60 : 110, Math.floor(cw));
  }
  function promptText(item) {
    if (PAIRS[item]) return PAIRS[item].join('，');
    if (chs(item).length === 1) { var w = wordsWith(item, cur.lesson)[0]; return w ? item + '，' + w + '的' + item : item; }
    return item;
  }
  function renderDots() {
    var d = $('dictDots'); d.innerHTML = '';
    dict.items.forEach(function (_, i) {
      var s = document.createElement('i'), r = dict.results[i];
      s.className = i === dict.i ? 'now' : r ? (r.ok ? 'ok' : 'bad') : '';
      d.appendChild(s);
    });
  }
  function renderDictItem(keep) {
    var item = dict.items[dict.i], cs = chs(item), zs = wordZy(item);
    $('dIndex').textContent = '第 ' + (dict.i + 1) + ' / ' + dict.items.length + ' 題';
    $('dKind').textContent = KIND_NAME[kindOf(item)];
    $('btnDictNext').hidden = true;
    $('btnDictPeek').hidden = false; $('btnDictRedo').hidden = false;
    $('dictTip').textContent = ctxWord(item) ? '灰色的字已經寫好了，只要寫空白那一格' : '看右邊的注音，一格寫一個字';
    renderDots();
    var note = noteOf(item, cur.lesson);
    $('dictCtx').hidden = !(note && (note.ex || note.mean));
    if (note) {
      var blank = cs.map(function () { return '＿'; }).join('');
      var ex = note.ex && note.ex.indexOf(item) >= 0 ? note.ex.split(item).join('〔' + blank + '〕') : '';
      $('dictSentence').textContent = ex;
      $('dictSentence').hidden = !ex;
      $('dictMean').textContent = maskMean(note.mean, item);
      $('dictMean').hidden = !note.mean;
      $('btnMean').hidden = true;
    }
    var box = $('dictBoxes');
    var cw = cellWidth(item, box, 330);
    dict.writers.forEach(stopWriter);
    dict.writers = [];
    if (!keep) dict.cur = { item: item, k: 0, miss: cs.map(function () { return 0; }), peek: cs.map(function () { return false; }), skip: cs.map(function () { return false; }) };
    dict.cells = layoutCells(box, item, cw, '<div class="writer"></div>');
    requestAnimationFrame(function () {
      cs.forEach(function (ch, k) {
        dict.writers[k] = makeWriter(dict.cells[k].querySelector('.writer'), ch, { showCharacter: k < dict.cur.k, showOutline: false });
      });
      dictQuiz();
    });
    if (!keep && $('optSpeak').checked) speak(promptText(item));
  }
  function dictQuiz() {
    var c = dict.cur, cs = chs(c.item), cells = dict.cells;
    Array.prototype.forEach.call(cells, function (b, k) {
      b.classList.toggle('current', k === c.k);
      b.classList.toggle('waiting', k > c.k);
      var m = b.querySelector('.mark'); if (m) m.remove();
      var kb = b.querySelector('.know');
      if (k < c.k) {
        if (kb) kb.remove();
        var s = document.createElement('span'); s.className = 'mark';
        var good = c.miss[k] <= allow() && !c.peek[k];
        s.textContent = c.skip[k] ? '會' : good ? '✓' : '△'; if (good || c.skip[k]) s.className += ' ok'; b.querySelector('.dict-board').appendChild(s);
      } else if (!kb && dupMap(cs)[k] < 0) {
        kb = document.createElement('button'); kb.type = 'button'; kb.className = 'know'; kb.innerHTML = KNOW_SVG + '<span>我會</span>';
        kb.setAttribute('aria-label', '這個字我會，不用寫');
        b.querySelector('.dict-board').appendChild(kb);
        kb.addEventListener('click', function () {
          if (dict.cur !== c || k < c.k) return;
          c.skip[k] = true; kb.remove();
          if (k === c.k) { stopWriter(dict.writers[k]); dictQuiz(); } else b.classList.add('known');
        });
      }
    });
    if (c.k >= cs.length) {
      var dupOf = dupMap(cs);
      var res = cs.map(function (ch, k) { return c.skip[k] ? { ch: ch, ok: true, skip: true, dup: dupOf[k] >= 0 || undefined } : { ch: ch, ok: c.miss[k] <= allow() && !c.peek[k], dup: dupOf[k] >= 0 || undefined }; });
      dict.results[dict.i] = { item: c.item, chars: res, ok: res.every(function (r) { return r.ok; }) };
      // 錯字本：寫錯就記下，之後聽寫連續寫對兩次才移除
      res.forEach(function (r) {
        if (r.skip || r.dup) return;
        if (!r.ok) store.wrong[r.ch] = 2;
        else if (store.wrong[r.ch]) { store.wrong[r.ch]--; if (store.wrong[r.ch] <= 0) delete store.wrong[r.ch]; }
      });
      save(); saveDraft();
      renderDots();
      $('btnDictPeek').hidden = true; $('btnDictRedo').hidden = true;
      $('btnDictNext').hidden = false;
      $('btnDictNext').textContent = dict.i === dict.items.length - 1 ? '看成績 ›' : '下一題 ›';
      $('dictTip').textContent = dict.results[dict.i].ok ? '寫對了！' : '△ 是偷看過或筆畫錯比較多的字，等一下再練練看';
      return;
    }
    var dj = dupMap(cs)[c.k];
    if (dj >= 0) { c.miss[c.k] = c.miss[dj]; c.peek[c.k] = c.peek[dj]; c.skip[c.k] = c.skip[dj]; dict.writers[c.k].showCharacter(); c.k++; dictQuiz(); return; }
    if (c.skip[c.k]) { cells[c.k].classList.add('known'); c.k++; dictQuiz(); return; }
    dict.writers[c.k].quiz({
      showHintAfterMisses: 3, leniency: LEN(), markStrokeCorrectAfterMisses: level === 'loose' ? 4 : false,
      onMistake: function (d) { if (realMiss(d)) c.miss[c.k]++; },
      onComplete: function () { c.k++; dictQuiz(); }
    });
  }
  $('btnMean').addEventListener('click', function () { $('dictMean').hidden = false; $('btnMean').hidden = true; });
  $('btnDictSpeak').addEventListener('click', function () { if (dict) speak(promptText(dict.items[dict.i])); });
  $('btnDictPeek').addEventListener('click', function () {
    var c = dict.cur, w = dict.writers[c.k]; if (!w) return;
    c.peek[c.k] = true; stopWriter(w);
    w.showCharacter();
    setTimeout(function () { w.hideCharacter(); dictQuiz(); }, 1500);
  });
  $('btnDictRedo').addEventListener('click', function () {
    var c = dict.cur, w = dict.writers[c.k]; if (!w) return;
    stopWriter(w); dictQuiz();
  });
  $('btnDictNext').addEventListener('click', function () {
    if (dict.i < dict.items.length - 1) { dict.i++; renderDictItem(); } else showResult();
  });
  function showResult() {
    dict.done = true; clearDraft();
    var all = [].concat.apply([], dict.results.map(function (r) { return r.chars; })).filter(function (c) { return !c.skip && !c.dup; });
    var ok = all.filter(function (c) { return c.ok; }).length, pct = all.length ? ok / all.length : 0;
    saveTest({ id: 't' + Date.now(), t: Date.now(), lesson: cur.lesson.id, name: cur.lesson.custom ? cur.lesson.name : cur.lesson.no + ' ' + cur.lesson.name, way: 'step',
      items: dict.results.map(function (r) { return { w: r.item, chars: r.chars.map(function (c) { var o = { c: c.ch, ok: c.ok }; if (c.skip) o.skip = true; if (c.dup) o.dup = true; return o; }) }; }) });
    $('resultStamp').textContent = testStamp(store.tests[0]);
    var wrong = dict.results.filter(function (r) { return !r.ok; });
    $('resultText').textContent = '寫對 ' + ok + ' / ' + all.length + ' 個字' + (wrong.length ? '，紅色的再多練幾次' : '，全對！');
    var rl = $('resultList'); rl.innerHTML = '';
    dict.results.forEach(function (r) { var s = document.createElement('span'); s.textContent = r.item; if (!r.ok) s.className = 'miss'; rl.appendChild(s); });
    $('btnDictWrong').hidden = !wrong.length;
    $('btnDictFix').hidden = !wrong.length;
    $('btnDictRad').hidden = !radAfter;
    dict.wrong = wrong.map(function (r) { return r.item; });
    $('dictResult').hidden = false;
    speak(pct >= 0.7 ? '好棒！' : '寫完了！');
  }
  function endDictation() {
    if (dict) dict.writers.forEach(stopWriter);
    dict = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    leaveTest();
  }
  $('btnDictation').addEventListener('click', openSetup);
  $('btnLessonQuiz').addEventListener('click', openQuizSetup);
  $('btnDictBack').addEventListener('click', endDictation);
  $('btnDictDone').addEventListener('click', endDictation);
  $('btnDictAgain').addEventListener('click', function () { startDictation(dict.all); });
  $('btnDictWrong').addEventListener('click', function () { startDictation(dict.wrong); });
  $('btnStartAll').addEventListener('click', function () { openPractice(0); });

  // ---------- 補充清單編輯 ----------
  var editing = null;
  var editorFrom = '';
  function backToReport(lid) {
    editorFrom = ''; openReport(); setRepTab('lessons');
    var l = bookLessons().filter(function (x) { return x.id === lid; })[0]; if (l) openLessonRec(l);
  }
  function openEditor(list, lessonId, from) {
    editorFrom = from || '';
    editing = list || null;
    var sel = $('edLesson');
    if (!sel.options.length) {
      sel.add(new Option('不放進課本（自己一組）', ''));
      BOOK.lessons.forEach(function (x) { sel.add(new Option(x.title.replace('：', ' '), x.id)); });
    }
    sel.value = list ? (list.lesson || '') : (lessonId || '');
    $('editorTitle').textContent = list ? '編輯補充' : '新增一組補充';
    $('edName').value = list ? list.name : '';
    $('edItems').value = list ? itemsToText(list) : '';
    $('edKind').value = list && isCircle(list) ? 'circle' : '';
    $('btnDelList').hidden = !list;
    $('delConfirm').hidden = true;
    $('editor').hidden = false;
    setTimeout(function () { $('edName').focus(); }, 50);
  }
  $('btnNewList').addEventListener('click', function () { requireParent('新增補充', function () { openEditor(null); }); });
  $('btnEditList').addEventListener('click', function () { requireParent('修改補充', function () { openEditor(store.lists.filter(function (l) { return l.id === cur.lesson.id; })[0]); }); });
  $('editorForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('edName').value.trim(), parsed = parseItems($('edItems').value), items = parsed.items;
    if (!name) { toast('請幫這組取個名字'); return; }
    if (!items.length) { toast('請至少輸入一個國字'); return; }
    var lessonTo = $('edLesson').value || undefined;
    var kindTo = $('edKind').value || undefined;
    if (editing) { var oldNotes = editing.notes || {}; items.forEach(function (w) { if (oldNotes[w] && oldNotes[w].zy) { parsed.notes[w] = parsed.notes[w] || {}; parsed.notes[w].zy = oldNotes[w].zy; } }); editing.name = name; editing.items = items; editing.notes = parsed.notes; editing.lesson = lessonTo; editing.kind = kindTo; if (!kindTo && /-circle$/.test(editing.id)) editing.id += '-x'; }
    else { editing = { id: 'c-' + Date.now(), name: name, items: items, notes: parsed.notes, lesson: lessonTo, kind: kindTo }; store.lists.push(editing); }
    save();
    $('btnEdSave').disabled = true; $('btnEdSave').textContent = '查注音中…';
    var id = editing.id;
    items.join('').split('').forEach(function (c) { getCharData(c).catch(function () {}); });
    ensureMoe(items).then(function (r) {
      $('btnEdSave').disabled = false; $('btnEdSave').textContent = '儲存';
      $('editor').hidden = true;
      toast(r.some(function (x) { return !x; }) ? '已儲存，有些注音查不到（可能沒網路）' : '已儲存「' + name + '」');
      if (editorFrom === 'report') backToReport(lessonTo);
      else if (mode !== 'practice') { show('home'); renderHome(); } else openLesson(lessonTo || id);
    });
  });
  $('btnDelList').addEventListener('click', function () { $('delConfirm').hidden = false; });
  $('btnDelNo').addEventListener('click', function () { $('delConfirm').hidden = true; });
  $('btnDelYes').addEventListener('click', function () {
    store.lists = store.lists.filter(function (l) { return l !== editing; });
    save(); $('editor').hidden = true; toast('已刪除');
    if (editorFrom === 'report') { backToReport(editing.lesson); return; }
    if (editing.lesson && cur.lesson && cur.lesson.id === editing.lesson && !$('lesson').hidden) openLesson(editing.lesson); else { show('home'); renderHome(); }
  });
  document.querySelectorAll('[data-back="home"]').forEach(function (b) { b.addEventListener('click', function () { show('home'); renderHome(); }); });
  // 原本要家長密碼的動作，現在直接執行
  function requireParent(why, cb) { cb(); }

  // ---------- 提醒：加到主畫面、備份 ----------
  function isStandalone() { return navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  var DAY = 86400000;
  function notice(icon, title, text, btns) {
    var d = document.createElement('div'); d.className = 'notice';
    d.innerHTML = '<span class="n-icon" aria-hidden="true"></span><div class="n-body"><b></b><p></p></div><div class="n-btns"></div>';
    d.querySelector('.n-icon').textContent = icon;
    d.querySelector('b').textContent = title; d.querySelector('p').textContent = text;
    btns.forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (x[2] ? ' primary' : ''); b.textContent = x[0];
      b.addEventListener('click', x[1]); d.querySelector('.n-btns').appendChild(b);
    });
    return d;
  }
  function renderNotices() {
    var box = $('notices'); box.innerHTML = '';
    var now = Date.now();
    if (isIOS() && !isStandalone() && now > +lsGet('szp-hide-install', 0)) {
      var ins = document.createElement('div'); ins.className = 'ins-card';
      ins.innerHTML = '<span class="ic">' + HI.share + '</span><div class="t"><p class="t1"><b>加到主畫面</b><small>從桌面的圖示打開，練習紀錄才不會不見</small></p>' +
        '<p class="st"><span class="sp"><i>1</i>點網址列旁的 ' + HI.share + '</span><span class="ar">›</span><span class="sp"><i>2</i>選「加入主畫面」</span><span class="ar">›</span><span class="sp"><i>3</i>以後直接開 iPad 桌面上的「國語小幫手」圖示就可以用囉！</span></p></div>' +
        '<button type="button" class="rx" aria-label="先不要">' + HI.x + '</button>';
      ins.querySelector('.rx').addEventListener('click', function () { lsSet('szp-hide-install', String(now + 14 * DAY)); renderNotices(); });
      box.appendChild(ins);
    }
    var hasData = store.tests.length || store.qlog.length || Object.keys(store.progress).length;
    var last = store.lastBackup || store.since || now, days = Math.floor((now - last) / DAY);
    if (hasData && days >= 14 && now > +lsGet('szp-hide-backup', 0)) {
      box.appendChild(notice('💾', store.lastBackup ? '已經 ' + days + ' 天沒備份了' : '還沒備份過',
        '進度只存在這台 iPad 上，建議每兩週下載一次備份檔，存到「檔案」或雲端。',
        [['晚點', function () { lsSet('szp-hide-backup', String(now + 3 * DAY)); renderNotices(); }],
         ['現在備份', function () { requireParent('下載備份', doExport); }, true]]));
    }
    box.hidden = !box.children.length;
  }


  // ---------- 共用：紀錄 ----------
  function today(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function logDay(k, n) { var d = store.days[today()] = store.days[today()] || {}; d[k] = (d[k] || 0) + (n || 1); }
  function gradeOf(pct) { return pct >= 0.9 ? '甲上' : pct >= 0.7 ? '甲' : '好'; }
  var RANK = ['好', '甲', '甲上'];
  function recScore(rec) {
    // 「我會」跳過的字、疊字的第二個，不算分
    var all = [].concat.apply([], rec.items.map(function (it) { return it.chars; })).filter(function (c) { return !c.skip && !c.dup && !c.given; });
    var ok = all.filter(function (c) { return c.ok; }).length;
    return { ok: ok, n: all.length, pct: all.length ? ok / all.length : 0 };
  }
  // 錯字本：寫錯就記下，之後聽寫連續寫對兩次才移除
  function applyWrong(ch, ok) {
    if (!ok) store.wrong[ch] = 2;
    else if (store.wrong[ch]) { store.wrong[ch]--; if (store.wrong[ch] <= 0) delete store.wrong[ch]; }
  }
  function saveTest(rec) {
    store.tests.unshift(rec);
    // 只留最近 60 份；筆跡只留最近 20 份，避免存太多
    store.tests = store.tests.slice(0, 60);
    store.tests.forEach(function (r, i) { if (i >= 20) r.items.forEach(function (it) { it.chars.forEach(function (c) { delete c.s; }); }); });
    var sc = recScore(rec), g = gradeOf(sc.pct), prev = store.best[rec.lesson];
    if (rec.lesson !== 'wrong' && rec.lesson !== 'review' && (!prev || RANK.indexOf(g) > RANK.indexOf(prev))) store.best[rec.lesson] = g;
    logDay('t');
    if (rec.lesson === 'review') logDay('r');
    save();
  }
  // 確認視窗：大字只放問題，說明另一行，左邊「留下」右邊「做這件事」
  function hideKeyboard() { var el = document.activeElement; if (el && /^(TEXTAREA|INPUT)$/.test(el.tagName)) el.blur(); }
  function confirmBox(msg, note, no, yes, onYes) {
    hideKeyboard(); // iPad 鍵盤會擋住確認視窗
    document.querySelectorAll('.sheet.cf:not([id])').forEach(function (x) { x.remove(); });
    var s = document.createElement('div'); s.className = 'sheet cf';
    s.innerHTML = '<div class="sheet-card"><button class="sheet-x" type="button" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h2></h2><p class="cf-note"></p><div class="cf-nav"><button class="btn" type="button"></button><button class="btn primary" type="button"></button></div></div>';
    s.querySelector('h2').textContent = msg; s.querySelector('.cf-note').textContent = note;
    var bs = s.querySelectorAll('button');
    bs[1].textContent = no; bs[2].textContent = yes;
    bs[0].addEventListener('click', function () { s.remove(); });
    bs[1].addEventListener('click', function () { s.remove(); });
    s.addEventListener('click', function (e) { if (e.target === s) s.remove(); });
    bs[2].addEventListener('click', function () { s.remove(); onYes(); });
    document.body.appendChild(s);
  }

  // ---------- 考卷：整份寫完再對答案 ----------
  var FREE_LEN = { loose: 2.3, normal: 1.8, strict: 1.4 };
  var _rivals = null;
  function rivalMap() {
    if (!_rivals) { _rivals = {}; Object.keys(window.TW_STROKES || {}).forEach(function (c) { _rivals[c] = TW_STROKES[c].medians; }); }
    return _rivals;
  }
  var paper = null;
  var ERASE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21z"/><path d="M22 21H7"/><path d="m5.5 11.5 7 7"/></svg>';
  function startPaper(items, keepOrder) {
    paper = { items: keepOrder ? items.slice() : shuffle(items), all: items.slice(), i: 0, ans: [], skip: [], last: null, idk: lsGet('szp-idkey', '0') === '1' };
    paper.items.forEach(function (it, i) { paper.ans[i] = chs(it).map(function () { return []; }); paper.skip[i] = chs(it).map(function () { return false; }); });
    show('paper');
    renderPaper();
  }
  function boxSize(n, el) {
    var W = el.clientWidth || window.innerWidth - 40;
    return Math.max(120, Math.floor(Math.min(360, (window.innerHeight - 340) * 1.2, (W - (n - 1) * 12) / n)));
  }
  // 解釋裡出現答案的字，換成注音，才不會直接看到答案
  function maskMean(mean, item) {
    if (!mean) return '';
    var cs = chs(item), zs = wordZy(item);
    return chs(mean).map(function (c) { var k = cs.indexOf(c); return k >= 0 ? (zs[k] || '＿') : c; }).join('');
  }
  // 解釋裡的考題字：換成直排注音（跟格子旁邊一樣）
  function maskMeanHTML(mean, item) {
    if (!mean) return '';
    var cs = chs(item), zs = wordZy(item), esc = function (t) { return t.replace(/[&<>]/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]; }); };
    return chs(mean).map(function (c) { var k = cs.indexOf(c); return k >= 0 ? '<span class="mz">' + (zs[k] ? zyHTML(zs[k]) : '＿') + '</span>' : esc(c); }).join('');
  }
  function setCtx(prefix, item, cs) {
    var note = noteOf(item, cur.lesson);
    $(prefix + 'Ctx').hidden = !(note && (note.ex || note.mean));
    if (!note) return;
    var blank = cs.map(function () { return '＿'; }).join('');
    var ex = note.ex && note.ex.indexOf(item) >= 0 ? note.ex.split(item).join('〔' + blank + '〕') : '';
    $(prefix + 'Sentence').textContent = ex; $(prefix + 'Sentence').hidden = !ex;
    $(prefix + 'Mean').innerHTML = maskMeanHTML(note.mean, item); $(prefix + 'Mean').hidden = !note.mean;
  }
  // 這一格算不算寫好：有寫、或按了「我會」（疊字看第一個）
  function pSkip(i, k) { var j = dupMap(chs(paper.items[i]))[k]; return !!(paper.skip[i] || [])[j >= 0 ? j : k]; }
  function pFilled(i) { return paper.ans[i].every(function (s, k) { return s.length || pSkip(i, k) || pGiven(i, k); }); }
  // 成語只寫生字：本課以外的字直接印出來
  function givenMask(item) {
    var cs = chs(item), lc = (cur.lesson && cur.lesson.chars) || [];
    if (!paper || !paper.idk || PAIRS[item] || kindOf(item) !== 'idiom') return null;
    var m = cs.map(function (c) { return lc.indexOf(c) < 0; });
    return m.some(Boolean) && !m.every(Boolean) ? m : null;
  }
  function pGiven(i, k) { var m = givenMask(paper.items[i]); return !!(m && m[k]); }
  var KNOW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  function renderPaperDots() {
    var d = $('paperDots'); d.innerHTML = '';
    paper.items.forEach(function (_, i) {
      var b = document.createElement('button'); b.type = 'button';
      var filled = pFilled(i);
      b.className = i === paper.i ? 'now' : filled ? 'ok' : '';
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 題');
      b.addEventListener('click', function () { paper.i = i; renderPaper(); });
      d.appendChild(b);
    });
  }
  function renderPaper(keepSpeech) {
    $('btnSubmitYes').textContent = '交卷 ›';
    var item = paper.items[paper.i], cs = chs(item), zs = wordZy(item);
    $('pIdx').textContent = '第 ' + (paper.i + 1) + ' / ' + paper.items.length + ' 題';
    $('pKind').textContent = KIND_NAME[kindOf(item)];
    $('btnPaperPrev').disabled = paper.i === 0;
    $('btnPaperNext').textContent = paper.i === paper.items.length - 1 ? '寫完了，交卷 ›' : '下一題 ›';
    $('btnPaperMean').hidden = true;
    setCtx('paper', item, cs);
    $('paperTip').textContent = ctxWord(item) ? '灰色的字已經寫好了，只要寫空白那一格' : PAIRS[item] ? '兩個語詞，一樣的字只要寫一次' : '看注音寫，寫完按「下一題」';
    renderPaperDots();
    saveDraft();
    var box = $('paperBoxes');
    var cw = cellWidth(item, box, 340);
    var cells = layoutCells(box, item, cw, '<canvas class="ink"></canvas>'), dupOf = dupMap(cs);
    if (PAIRS[item]) { var at0 = 0; PAIRS[item].forEach(function (w, j) { if (j && cells[at0]) { cells[at0].classList.add('wstart'); if (!box.classList.contains('two-col')) cells[at0].insertAdjacentHTML('beforebegin', '<span class="row-break"></span>'); } at0 += chs(w).length; }); }
    var lc = (cur.lesson && cur.lesson.chars) || [], mine = cs.map(function (c) { return lc.indexOf(c) >= 0; });
    var markMine = !ctxWord(item) && cs.length > 1 && mine.some(Boolean) && !mine.every(Boolean);
    cells.forEach(function (d, k) { d.style.setProperty('--cw', cw + 'px'); if (markMine && mine[k]) d.classList.add('mine'); });
    cs.forEach(function (_, k) { if (dupOf[k] >= 0) paper.ans[paper.i][k] = paper.ans[paper.i][dupOf[k]]; });
    var cvs = [];
    var gm = givenMask(item);
    cells.forEach(function (d, k) {
      if (gm && gm[k]) {
        d.classList.add('given'); d.classList.remove('mine');
        var bd = d.querySelector('.dict-board'), cvg = bd.querySelector('canvas'); if (cvg) cvg.remove();
        var g = document.createElement('span'); g.className = 'given-ch'; g.textContent = cs[k]; g.style.fontSize = Math.round(cw * 0.6) + 'px'; bd.appendChild(g);
        return;
      }
      if (dupOf[k] >= 0) {
        d.classList.add('dup'); d.classList.toggle('known', pSkip(paper.i, k)); d.querySelector('.dict-board').insertAdjacentHTML('beforeend', '<span class="dup-tag">' + (PAIRS[item] ? '同上' : '疊字') + '</span>');
        cvs[k] = d.querySelector('canvas'); setupInk(cvs[k], paper.ans[paper.i][k], function () {});
        return;
      }
      d.querySelector('.zy-col').insertAdjacentHTML('beforeend', '<button type="button" class="erase" aria-label="這格擦掉重寫">' + ERASE_SVG + '</button>');
      var strokes = paper.ans[paper.i][k], cv = d.querySelector('canvas'), eb = d.querySelector('.erase');
      var ez = Math.max(24, Math.min(40, Math.round(cw * 0.17 * 0.82))); eb.style.width = eb.style.height = ez + 'px';
      function sync() { eb.hidden = !strokes.length; }
      function mirror() { cs.forEach(function (_, j) { if (dupOf[j] === k && cvs[j] && cvs[j]._redraw) { cvs[j]._redraw(); cells[j].classList.toggle('known', pSkip(paper.i, j)); } }); }
      var kb = document.createElement('button'); kb.type = 'button'; kb.className = 'know'; kb.innerHTML = KNOW_SVG;
      kb.setAttribute('aria-label', '這個字我會，不用寫');
      kb.style.width = kb.style.height = Math.round(ez * 0.8) + 'px';
      d.querySelector('.zy-col').appendChild(kb);
      d.classList.toggle('known', pSkip(paper.i, k));
      kb.addEventListener('click', function () {
        var sk = paper.skip[paper.i] = paper.skip[paper.i] || cs.map(function () { return false; });
        sk[k] = !sk[k]; d.classList.toggle('known', sk[k]); mirror(); renderPaperDots(); saveDraft();
      });
      setupInk(cv, strokes, function () { paper.last = k; sync(); renderPaperDots(); mirror(); saveDraft(); });
      eb.addEventListener('click', function () { strokes.length = 0; cv._redraw(); mirror(); sync(); renderPaperDots(); saveDraft(); });
      sync();
    });
    if (!keepSpeech && $('optSpeak').checked) speak(promptText(item));
  }
  // 手寫板：記錄每一筆（0~1 座標），有 Apple Pencil 時忽略手掌
  function setupInk(cv, strokes, onStroke, onStart) {
    var rect, ctx, cur = null, dpr = window.devicePixelRatio || 1;
    function fit() {
      rect = cv.getBoundingClientRect();
      cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
      ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = cssVar('--ink');
      ctx.lineWidth = Math.max(3, rect.width / 26 * penF());
      redraw();
    }
    function redraw() {
      ctx.clearRect(0, 0, rect.width, rect.height);
      strokes.forEach(function (s) { line(s); });
    }
    function line(s) {
      ctx.beginPath();
      s.forEach(function (p, i) { var x = p[0] * rect.width, y = p[1] * rect.height; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      if (s.length === 1) ctx.lineTo(s[0][0] * rect.width + 0.1, s[0][1] * rect.height);
      ctx.stroke();
    }
    function pt(e) { return [Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)), Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))]; }
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen') penSeen = true;
      if (penSeen && e.pointerType === 'touch') return;
      e.preventDefault();
      rect = cv.getBoundingClientRect();
      cv.setPointerCapture(e.pointerId);
      if (onStart) onStart();
      cur = [pt(e)]; strokes.push(cur); redraw();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return;
      var p = pt(e), q = cur[cur.length - 1];
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 0.004) return;
      cur.push(p);
      ctx.beginPath(); ctx.moveTo(q[0] * rect.width, q[1] * rect.height); ctx.lineTo(p[0] * rect.width, p[1] * rect.height); ctx.stroke();
    });
    function end() { if (!cur) return; cur = null; onStroke(); }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv._redraw = function () { redraw(); };
    requestAnimationFrame(fit);
  }
  $('btnPaperUndo').addEventListener('click', function () {
    var a = paper.ans[paper.i], k = paper.last != null && a[paper.last] && a[paper.last].length ? paper.last : -1;
    if (k < 0) for (var j = a.length - 1; j >= 0; j--) if (a[j].length) { k = j; break; }
    if (k < 0) return;
    a[k].pop();
    var cv = $('paperBoxes').querySelectorAll('canvas')[k];
    cv._redraw();
    cv.closest('.dict-cell').querySelector('.erase').hidden = !a[k].length;
    renderPaperDots();
  });
  $('btnPaperClear').addEventListener('click', function () {
    paper.ans[paper.i].forEach(function (s) { s.length = 0; });
    Array.prototype.forEach.call($('paperBoxes').querySelectorAll('canvas'), function (c) { c._redraw(); c.closest('.dict-cell').querySelector('.erase').hidden = true; });
    renderPaperDots();
  });
  $('btnPaperPrev').addEventListener('click', function () { if (paper.i > 0) { paper.i--; renderPaper(); } });
  $('btnPaperSpeak').addEventListener('click', function () { speak(promptText(paper.items[paper.i])); });
  $('btnPaperMean').addEventListener('click', function () { $('paperMean').hidden = false; $('btnPaperMean').hidden = true; });
  $('btnPaperNext').addEventListener('click', function () {
    if (paper.i < paper.items.length - 1) { paper.i++; renderPaper(); return; }
    var empty = paper.ans.filter(function (a, i) { return !pFilled(i); }).length;
    $('submitNote').textContent = (empty ? '還有 ' + empty + ' 題還沒寫喔！' : '全部都寫好了！') + (radAfter ? '交卷後接著考部首。' : '交卷後就能對答案。');
    $('btnSubmitGo').textContent = empty ? '回去寫' : '再檢查一下';
    $('submitConfirm').hidden = false;
  });
  $('btnSubmitYes').addEventListener('click', function () { $('submitConfirm').hidden = true; submitPaper(); });
  $('btnSubmitGo').addEventListener('click', function () {
    $('submitConfirm').hidden = true;
    for (var i = 0; i < paper.ans.length; i++) if (!pFilled(i)) { paper.i = i; renderPaper(); return; }
  });
  $('btnPaperBack').addEventListener('click', function () {
    confirmBox('先不考了嗎？', '寫好的會留著，回首頁按「繼續」就能接著寫。', '繼續考', '先離開', function () { paper = null; leaveTest(); });
  });
  // 疊字：同一題裡重複的字，指到第一次出現的位置（-1 = 要自己寫）
  function dupMap(cs) { return cs.map(function (c, k) { var j = cs.indexOf(c); return j < k ? j : -1; }); }
  function compact(s) {
    // 筆跡存檔前精簡：最多 24 點、小數 3 位
    var step = Math.max(1, Math.ceil(s.length / 24));
    return s.filter(function (_, i) { return i % step === 0 || i === s.length - 1; }).map(function (p) { return [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]; });
  }
  function submitPaper() {
    var items = paper.items.map(function (item, i) {
      var dupOf = dupMap(chs(item));
      return Promise.all(chs(item).map(function (ch, k) {
        var st = paper.ans[i][k], dup = dupOf[k] >= 0;
        if (pGiven(i, k)) return { c: ch, ok: true, given: true, s: [] };
        if (pSkip(i, k)) return { c: ch, ok: true, skip: true, dup: dup || undefined, s: [] };
        return Promise.race([getCharData(ch), new Promise(function (_, rej) {
          setTimeout(function () { rej(0); }, 4000);
        })]).then(function (d) {
          // 寬鬆、一般：只看字形像不像（連筆、筆畫數不同都沒關係）；嚴格：還要看筆畫數和筆順
          var r = level === 'strict' ? FreeJudge.judge(st, d.medians, FREE_LEN.strict) : FreeJudge.judgeShape(st, d.medians, FREE_LEN[level], ch, rivalMap());
          return { c: ch, ok: r.ok, auto: r.ok, why: r.reason, note: r.warn || '', dup: dup || undefined, s: st.map(compact) };
        }, function () { return { c: ch, ok: false, auto: false, why: '找不到筆順資料，請自己對', s: st.map(compact) }; });
      })).then(function (cs) { return { w: item, chars: cs }; });
    });
    Promise.all(items).then(function (its) {
      clearDraft();
      var rec = { id: 't' + Date.now(), t: Date.now(), lesson: cur.lesson.id, name: cur.lesson.custom ? cur.lesson.name : cur.lesson.no + ' ' + cur.lesson.name, way: 'paper', items: its };
      rec.items.forEach(function (it) { it.chars.forEach(function (c) { if (!c.skip && !c.dup && !c.given) applyWrong(c.c, c.ok); }); });
      saveTest(rec);
      reviewFrom = 'test';
      if (radAfter) { quizReturn = rec; radBreak(); return; }
      openReview(rec);
      var sc = recScore(rec);
      speak(sc.pct >= 0.7 ? '好棒！' : '寫完了！');
    });
  }

  // ---------- 整頁對答案 ----------
  var reviewRec = null, reviewFrom = 'test';
  function inkSVG(strokes) {
    return '<svg viewBox="0 0 100 100" class="ink-svg" aria-hidden="true">' + (strokes || []).map(function (s) {
      var d = s.map(function (p, i) { return (i ? 'L' : 'M') + (p[0] * 100).toFixed(1) + ' ' + (p[1] * 100).toFixed(1); }).join(' ');
      if (s.length === 1) d += ' l0.1 0';
      return '<path d="' + d + '"/>';
    }).join('') + '</svg>';
  }
  function openReview(rec) {
    reviewRec = rec;
    show('review');
    $('reviewTitle').textContent = '對答案';
    renderReview();
  }
  // 「有些地方不太像」這類說了等於沒說的就不顯示
  function whyText(w) {
    if (!w) return '';
    if (w === '還沒寫') return '沒寫';
    var m = w.match(/比較像「(.+)」/); if (m) return '寫成「' + m[1] + '」了';
    if (/筆畫數|筆順/.test(w)) return w;
    return '';
  }
  function renderReview() {
    var rec = reviewRec, sc = recScore(rec);
    $('reviewStamp').textContent = testStamp(rec); $('reviewStamp').classList.toggle('s3', $('reviewStamp').textContent.length > 2);
    var rr = rec.rad;
    $('reviewScore').innerHTML = '<span>圈詞<b>' + sc.ok + '</b><i>/ ' + sc.n + ' 字</i></span>' + (rr ? '<span class="bar"></span><span>部首<b>' + rr.ok + '</b><i>/ ' + rr.n + ' 題</i></span>' : '');
    var bl = reviewFrom === 'report' ? '學習紀錄' : reviewFrom === 'papers' ? '考卷夾' : (function () { var id = reviewFrom === 'lesson' ? reviewLesson : cur.lesson && cur.lesson.id, l = id && findLesson(id); return l ? (l.custom ? l.name : l.no) : '考卷夾'; })();
    $('btnReviewBack').textContent = '‹ ' + bl;
    $('reviewRad').hidden = true;
    var nf = needFix(rec), hasWrong = sc.ok < sc.n, rad = !!(radAfter && reviewFrom === 'test');
    var main = nf ? 'btnReviewFix' : rad ? 'btnReviewRad' : 'btnReviewDone';
    ['btnReviewFix', 'btnReviewRad', 'btnReviewDone'].forEach(function (id) { $(id).hidden = id !== main; });
    $('btnReviewWrong').hidden = true; // 錯的再考一次：拿掉（會多一張考卷；訂正＋還不熟的字已經在練）
    $('btnReviewAllFixed').hidden = !nf;
    $('reviewFixed').hidden = !(hasWrong && !nf);
    $('reviewFixed').textContent = '錯字都訂正好了';
    $('reviewSub').hidden = $('btnReviewWrong').hidden && $('btnReviewAllFixed').hidden && $('reviewFixed').hidden;
    var g = $('reviewGrid'); g.innerHTML = '';
    rec.items.forEach(function (it, i) {
      var card = document.createElement('div');
      var allOk = it.chars.every(function (c) { return c.ok; });
      card.className = 'rv-item' + (allOk ? '' : ' has-miss');
      var zs = wordZy(it.w);
      var head = document.createElement('div'); head.className = 'rv-head';
      var cw0 = ctxWord(it.w);
      head.textContent = (i + 1) + '.' + (cw0 ? '（' + cw0 + '的' + it.w + '）' : '');
      card.appendChild(head);
      var row = document.createElement('div'); row.className = 'rv-row';
      it.chars.forEach(function (c, k) {
        var b = document.createElement('button'); b.type = 'button';
        var miss = !c.given && !c.skip && !c.ok, hasInk = c.s && c.s.length;
        b.className = 'rv-cell ' + (c.given ? 'given' : c.skip ? 'ok skip' : c.ok ? 'ok' : 'miss') + (miss && c.fixed ? ' fixed' : '');
        b.innerHTML = '<span class="rv-bx"><span class="rv-box">' + (hasInk ? inkSVG(c.s) : '<span class="rv-plain"></span>') + (c.given ? '' : c.skip ? '<span class="rv-seal">會</span>' : '<span class="rv-mark">' + (c.ok ? '✓' : '✗') + '</span>') + '</span>' +
          '<span class="rv-zy">' + zyHTML(zs[k]) + '</span></span>' +
          '<span class="rv-ans"><span class="rv-ch"></span></span>' +
          (miss ? '<span class="rv-fx">' + (c.fixed ? (c.fs && c.fs.length ? inkSVG(c.fs) : '<small>訂正過</small>') : '') + '</span>' : '');
        // 沒寫的格子空著；「會」和題目印好的字才顯示標準字
        if (!hasInk) b.querySelector('.rv-plain').textContent = miss ? '' : c.c;
        b.querySelector('.rv-ch').textContent = c.c;
        b.setAttribute('aria-label', c.c + (c.ok ? ' 對，點一下改成錯' : ' 錯，點一下改成對'));
        if (c.skip) { b.disabled = true; b.setAttribute('aria-label', c.c + ' 說會寫，跳過'); }
        if (c.given) { b.disabled = true; b.setAttribute('aria-label', c.c + ' 題目已經印好的字'); }
        b.addEventListener('click', function () { requireParent('改對錯', function () {
          c.ok = !c.ok; c.manual = true;
          applyWrong(c.c, c.ok);
          var bs = recScore(rec), gg = gradeOf(bs.pct), prev = store.best[rec.lesson];
          if (rec.lesson !== 'wrong' && rec.lesson !== 'review' && (!prev || RANK.indexOf(gg) > RANK.indexOf(prev))) store.best[rec.lesson] = gg;
          save(); renderReview();
        }); });
        row.appendChild(b);
      });
      card.appendChild(row);
      var why = it.chars.filter(function (c) { return !c.ok && whyText(c.why); }).map(function (c) { return c.c + '：' + whyText(c.why); });
      if (why.length === it.chars.length && why.every(function (w) { return /：沒寫$/.test(w); })) why = ['這題沒寫'];
      why = [];
      var notes = it.chars.filter(function (c) { return c.ok && c.note; }).map(function (c) { return c.c + '：' + c.note; });
      if (notes.length) { var p2 = document.createElement('p'); p2.className = 'rv-note'; p2.textContent = notes.join('　'); card.appendChild(p2); }
      g.appendChild(card);
    });
    var old = document.querySelector('#review .rad-sec'); if (old) old.remove();
    if (rr) {
      var items = rr.qs || legacyItems(rr.wrong, null, 'rad');
      var sec = document.createElement('div'); sec.className = 'rad-sec';
      sec.innerHTML = items.length ? qcardGroups(items, rr.qs ? { title: '部首' } : { title: '部首', legacy: true }) : '<div class="qc-h">部首<span class="n">全對！</span></div>';
      g.after(sec);
    }
  }
  $('btnReviewWrong').addEventListener('click', function () {
    var items = reviewRec.items.filter(function (it) { return it.chars.some(function (c) { return !c.ok; }); }).map(function (it) { return it.w; });
    if (items.length) startPaper(items);
  });
  function leaveTest() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (cur.lesson && findLesson(cur.lesson.id)) openLesson(cur.lesson.id); else openPapers();
  }
  // 圈詞交卷後，先停一下再考部首（小孩才不會以為又重考一次）
  function radBreak() {
    var s = document.createElement('div'); s.className = 'sheet rad-break';
    s.innerHTML = '<div class="sheet-card"><div class="rb-ic">' + HI.check + '</div><h2>圈詞寫完了！</h2><p class="sheet-note">休息一下，接著考部首</p><div class="nav"><button class="btn primary big" type="button">開始考部首 ›</button></div></div>';
    s.querySelector('button').addEventListener('click', function () { s.remove(); goRad(); });
    document.body.appendChild(s);
  }
  function goRad() {
    var l = radAfter; radAfter = null;
    if (!l) return;
    if (dict) { (dict.writers || []).forEach(stopWriter); dict = null; }
    cur.lesson = l;
    var old = qkinds; qkinds = ['rad']; startQuiz(); qkinds = old;
  }
  $('btnReviewRad').addEventListener('click', goRad);
  $('btnReviewAllFixed').addEventListener('click', function () {
    confirmBox('錯的字都訂正好了嗎？', '這張考卷會標成「已訂正」。', '還沒', '都訂正好了', function () {
      reviewRec.items.forEach(function (it) { it.chars.forEach(function (c) { if (!c.ok) c.fixed = true; }); });
      save(); toast('都訂正好了！'); renderReview();
    });
  });
  $('btnDictRad').addEventListener('click', goRad);
  var reviewLesson = null;
  function reviewBack() {
    if (reviewFrom === 'report') openReport();
    else if (reviewFrom === 'papers') openPapers();
    else if (reviewFrom === 'lesson' && reviewLesson && findLesson(reviewLesson)) openLesson(reviewLesson);
    else leaveTest();
  }
  $('btnReviewDone').addEventListener('click', reviewBack);
  $('btnReviewBack').addEventListener('click', reviewBack);

  // ---------- 家長紀錄 ----------
  function charStats() {
    var st = {};
    store.tests.slice().reverse().forEach(function (r) {
      r.items.forEach(function (it) { it.chars.forEach(function (c) {
        var s = st[c.c] = st[c.c] || { n: 0, wrong: 0, hist: [] };
        s.n++; if (!c.ok) s.wrong++; s.hist.push(c.ok);
      }); });
    });
    return st;
  }
  function openReport() {
    show('report');
    var st = charStats(), keys = Object.keys(st);
    // 數字
    var d7 = 0, now = new Date();
    for (var i = 0; i < 7; i++) { var dd = new Date(now); dd.setDate(now.getDate() - i); if (store.days[today(dd)]) d7++; }
    var learned = Object.keys(store.progress).filter(function (k) { return store.progress[k].write; }).length;
    var recent = store.tests.slice(0, 10).map(recScore), avg = recent.length ? recent.reduce(function (a, s) { return a + s.pct; }, 0) / recent.length : null;
    var tiles = [['近 7 天有練習', d7 + ' 天'], ['練習寫會', learned + ' 字'], ['圈詞正確率', avg == null ? '—' : Math.round(avg * 100) + '%', '最近 10 次'], ['還不熟的字', Object.keys(store.wrong).length + ' 字']];
    $('repTiles').innerHTML = tiles.map(function (t) { return '<div class="tile"><span>' + t[0] + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</span><b>' + t[1] + '</b></div>'; }).join('');
    // 日曆（最近 28 天）
    var cal = $('repCal'); cal.innerHTML = ['一', '二', '三', '四', '五', '六', '日'].map(function (w) { return '<div class="cal-wd">' + w + '</div>'; }).join('');
    var dow = (now.getDay() + 6) % 7;
    for (var j = 21 + dow; j >= dow - 6; j--) {
      var day = new Date(now); day.setDate(now.getDate() - j);
      if (j < 0) { var f = document.createElement('div'); f.className = 'cal-day is-future'; f.innerHTML = '<span>' + (day.getMonth() + 1) + '/' + day.getDate() + '</span>'; cal.appendChild(f); continue; }
      var rec = store.days[today(day)] || {}, v = (rec.w || 0) + (rec.t || 0) * 3 + (rec.q || 0);
      var c = document.createElement('div');
      c.className = 'cal-day' + (v ? ' has' : '') + (j === 0 ? ' is-today' : '');
      c.innerHTML = '<span>' + (day.getMonth() + 1) + '/' + day.getDate() + '</span><small class="acts">' + (rec.w ? '<em>練<b>' + rec.w + '</b></em>' : '') + (rec.t ? '<em>聽<b>' + rec.t + '</b></em>' : '') + (rec.q ? '<em>測<b>' + rec.q + '</b></em>' : '') + '</small>';
      c.title = v ? [rec.w ? '練習 ' + rec.w + ' 字' : '', rec.t ? '圈詞 ' + rec.t + ' 次' : '', rec.q ? '測驗 ' + rec.q + ' 次' : ''].filter(Boolean).join('、') : '';
      cal.appendChild(c);
    }
    // 常錯
    var wrongs = keys.filter(function (k) { return st[k].wrong; }).sort(function (a, b) { return st[b].wrong - st[a].wrong || st[b].wrong / st[b].n - st[a].wrong / st[a].n; }).slice(0, 15);
    $('repWrong').innerHTML = wrongs.length ? '' : '<tr><td colspan="4" class="empty">還沒有寫錯的字（或還沒考過圈詞）</td></tr>';
    wrongs.forEach(function (k) {
      var s = st[k], tr = document.createElement('tr');
      tr.innerHTML = '<td class="rt-ch"></td><td>' + s.n + ' 次</td><td class="bad">' + s.wrong + ' 次</td><td class="hist">' + s.hist.slice(-6).map(function (o) { return '<i class="' + (o ? 'o' : 'x') + '"></i>'; }).join('') + '</td>';
      tr.querySelector('.rt-ch').textContent = k;
      $('repWrong').appendChild(tr);
    });
    var forget = keys.filter(function (k) { var h = st[k].hist; return h.length >= 2 && !h[h.length - 1] && h.slice(0, -1).some(Boolean); });
    $('repForget').innerHTML = forget.length ? '' : '<p class="empty">目前沒有</p>';
    forget.forEach(function (k) { var s = document.createElement('span'); s.textContent = k; $('repForget').appendChild(s); });
    var qs = Object.keys(store.quiz).filter(function (k) { return store.quiz[k].wrong; }).sort(function (a, b) { return store.quiz[b].wrong - store.quiz[a].wrong; }).slice(0, 20);
    $('repQuiz').innerHTML = qs.length ? '' : '<p class="empty">目前沒有</p>';
    qs.forEach(function (k) { var s = document.createElement('span'); s.textContent = k; s.title = '錯 ' + store.quiz[k].wrong + ' 次'; $('repQuiz').appendChild(s); });
    // 每一課
    var lr = $('repLessons'); lr.innerHTML = '<div class="lrow lr-head"><span></span><span>練習</span><span>圈詞</span><span>測驗</span><span></span></div>';
    bookLessons().forEach(function (l) {
      var n = l.chars.filter(function (c) { return prog(c).write; }).length;
      var lt = store.tests.filter(function (r) { return r.lesson === l.id; })[0], lq = store.qlog.filter(function (r) { return r.lesson === l.id; })[0];
      var row = document.createElement('button'); row.type = 'button'; row.className = 'lrow';
      row.innerHTML = '<span class="lr-name"><small></small><b></b></span>' +
        '<span class="lr-col"><span class="mini-bar"><i style="width:' + Math.round(n / l.chars.length * 100) + '%"></i></span><small class="lr-num">' + n + ' / ' + l.chars.length + '</small></span>' +
        '<span class="lr-col"><small class="lr-num">' + (lt ? '對 ' + recScore(lt).ok + ' / ' + recScore(lt).n : '') + '</small></span>' +
        '<span class="lr-col"><small class="lr-num">' + (lq ? '對 ' + lq.ok + ' / ' + lq.n : '') + '</small></span><span class="lr-go">›</span>';
      row.querySelector('.lr-name small').textContent = l.no;
      row.querySelector('.lr-name b').textContent = l.name;
      row.addEventListener('click', function () { openLessonRec(l); });
      lr.appendChild(row);
    });
    // 考試紀錄
    var tl = $('repTests'); tl.innerHTML = store.tests.length ? '' : '<p class="empty">還沒有考卷紀錄</p>';
    store.tests.forEach(function (r) { tl.appendChild(testRow(r)); });
    var el2 = $('repExams'); el2.innerHTML = (store.exams || []).length ? '' : '<p class="empty">還沒有評量卷紀錄</p>';
    (store.exams || []).forEach(function (r) { el2.appendChild(examRow(r, 'report')); });
    var ql = $('repQuizLog'); ql.innerHTML = store.qlog.length ? '' : '<p class="empty">還沒有小測驗紀錄</p>';
    store.qlog.slice(0, 30).forEach(function (r) { ql.appendChild(quizRow(r)); });
    setRepTab(repTab);
  }
  var papersFilter = 'all';
  function openPapers() {
    show('papers');
    var ids = [], f = $('papersFilter'); f.innerHTML = '';
    store.tests.forEach(function (r) { if (ids.indexOf(r.lesson) < 0) ids.push(r.lesson); });
    if (papersFilter !== 'all' && ids.indexOf(papersFilter) < 0) papersFilter = 'all';
    [['all', '全部']].concat(ids.map(function (id) { var r = store.tests.filter(function (x) { return x.lesson === id; })[0]; return [id, r.name.replace(/\s.*$/, '') || r.name]; })).forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (papersFilter === o[0] ? ' on' : ''); b.textContent = o[1];
      b.addEventListener('click', function () { papersFilter = o[0]; openPapers(); });
      f.appendChild(b);
    });
    f.hidden = ids.length < 2;
    var tl = $('papersList'), list = store.tests.filter(function (r) { return papersFilter === 'all' || r.lesson === papersFilter; });
    tl.innerHTML = list.length ? '' : '<p class="empty">還沒有考卷。到每一課按「考圈詞」，或上面的「合併考」</p>';
    list.forEach(function (r) { tl.appendChild(testRow(r, 'papers')); });
    var el = $('papersExam'), exams = store.exams || [];
    el.innerHTML = exams.length ? '' : '<p class="empty">還沒有評量卷。按上面的「評量卷」組一張吧</p>';
    exams.forEach(function (r) { el.appendChild(examRow(r, 'papers')); });
    var ql = $('papersQuiz'), qs = store.qlog.filter(function (r) { return papersFilter === 'all' || r.lesson === papersFilter; }).slice(0, 30);
    ql.innerHTML = qs.length ? '' : '<p class="empty">還沒有小測驗紀錄</p>';
    qs.forEach(function (r) { ql.appendChild(quizRow(r, 'papers')); });
  }
  $('btnPapers').addEventListener('click', openPapers);
  $('btnAddList').addEventListener('click', function () { $('btnNewList').click(); });
  // 合併考：選幾課，用模擬考的規則一起出題
  var mixPick = [];
  function openMix() {
    var g = $('mixLessons'); g.innerHTML = '';
    bookLessons().forEach(function (l) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (mixPick.indexOf(l.id) >= 0 ? ' on' : '');
      b.innerHTML = '<b></b><small></small>'; b.querySelector('b').textContent = l.no; b.querySelector('small').textContent = l.name;
      b.addEventListener('click', function () { var k = mixPick.indexOf(l.id); if (k >= 0) mixPick.splice(k, 1); else mixPick.push(l.id); b.classList.toggle('on', k < 0); updateMix(); });
      g.appendChild(b);
    });
    $('optMixRad').checked = lsGet('szp-rad', '0') === '1';
    $('optMixIdk').checked = lsGet('szp-idkey', '0') === '1';
    updateMix();
    $('mixSetup').hidden = false;
  }
  function mixLessons() { return bookLessons().filter(function (l) { return mixPick.indexOf(l.id) >= 0; }); }
  function mixItems(ls) { return ls.reduce(function (a, l) { return a.concat(mockItems(l)); }, []); }
  function updateMix() {
    var ls = mixLessons(), n = mixItems(ls).length;
    $('btnMixGo').disabled = ls.length < 1;
    $('btnMixGo').textContent = ls.length ? '開始考 ' + n + ' 題 ›' : '請選要考的課';
  }
  function mixLesson(ls) {
    var o = { id: 'mix-' + ls.map(function (l) { return l.id.slice(-2); }).join('-'), no: '合併考', custom: true, builtIn: true,
      name: ls.map(function (l) { return l.no; }).join('、').replace(/課、第/g, '、') + ' 合併考', chars: [], words: [], bookWords: [], pool: [], notes: {}, keys: [], more: {}, idiomKeys: [], extras: [], ctx: {} };
    ls.forEach(function (l) {
      l.chars.forEach(function (c) { if (o.chars.indexOf(c) < 0) o.chars.push(c); });
      o.words = o.words.concat(l.words); o.pool = o.pool.concat(l.pool); o.bookWords = o.bookWords.concat(l.bookWords || []);
      Object.keys(l.notes || {}).forEach(function (k) { o.notes[k] = l.notes[k]; });
      Object.keys(l.more || {}).forEach(function (k) { o.more[k] = l.more[k]; });
      o.keys = o.keys.concat(l.keys || []); o.idiomKeys = o.idiomKeys.concat(l.idiomKeys || []);
    });
    return o;
  }
  $('btnMix').addEventListener('click', openMix);
  $('btnMixCancel').addEventListener('click', function () { $('mixSetup').hidden = true; });
  $('btnMixGo').addEventListener('click', function () {
    var ls = mixLessons(); if (!ls.length) return;
    lsSet('szp-rad', $('optMixRad').checked ? '1' : '0'); lsSet('szp-idkey', $('optMixIdk').checked ? '1' : '0');
    var items = mixItems(ls), ml = mixLesson(ls);
    cur.lesson = ml; radAfter = $('optMixRad').checked ? ml : null;
    $('mixSetup').hidden = true;
    startPaper(items, true);
  });
  function hm(t) { var dt = new Date(t); return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2); }
  function delBtn(onDel) {
    var d = document.createElement('button'); d.type = 'button'; d.className = 'tr-del'; d.textContent = '刪除'; var arm = 0;
    d.addEventListener('click', function (e) {
      e.stopPropagation();
      if (Date.now() - arm > 3000) { arm = Date.now(); d.textContent = '確定刪除？'; d.classList.add('armed'); setTimeout(function () { if (Date.now() - arm >= 3000) { d.textContent = '刪除'; d.classList.remove('armed'); } }, 3100); return; }
      onDel();
    });
    return d;
  }
  function refreshAfterDel(lid) {
    var ts = store.tests.filter(function (r) { return r.lesson === lid; });
    delete store.best[lid];
    ts.forEach(function (r) { var g = gradeOf(recScore(r).pct); if (!store.best[lid] || RANK.indexOf(g) > RANK.indexOf(store.best[lid])) store.best[lid] = g; });
    save(); toast('這次的紀錄刪掉了');
    var l = findLesson(lid);
    if (!$('papers').hidden) openPapers();
    else if (!$('lesson').hidden && l) openLesson(lid);
    else if (!$('lessonRec').hidden && l) openLessonRec(l); else openReport();
  }
  // 考卷列：大章（超棒／很棒／有進步／完成）＋考什麼＋考了哪些＋再看看
  function stampF(pct, prev) { return pct >= 0.9 ? '超棒' : pct >= 0.7 ? '很棒' : prev != null && pct > prev ? '有進步' : '完成'; }
  function prevOf(list, r) { var same = list.filter(function (x) { return x.lesson === r.lesson; }), i = same.indexOf(r); return i < 0 ? same[0] : same[i + 1]; }
  function testStamp(r) { var pv = prevOf(store.tests, r); return stampF(recScore(r).pct, pv ? recScore(pv).pct : null); }
  function quizStamp(r) { var pv = prevOf(store.qlog, r); return stampF(r.ok / r.n, pv ? pv.ok / pv.n : null); }
  function againHtml(list) {
    if (!list.length) return '<span class="again">全對！</span>';
    var h = '<span class="again">還不熟：';
    list.slice(0, 5).forEach(function (w) { h += '<span>' + esc(w) + '</span>'; });
    if (list.length > 5) h += '<em>…還有 ' + (list.length - 5) + ' 個</em>';
    return h + '</span>';
  }
  function esc(t) { var d = document.createElement('i'); d.textContent = t; return d.innerHTML; }
  function prRow(o) {
    var b = document.createElement('div'); b.className = 'test-row pr' + (o.click ? '' : ' static');
    if (o.click) b.setAttribute('role', 'button');
    b.innerHTML = '<span class="stp' + (o.st.length === 3 ? ' s3' : '') + '">' + o.st + '</span>' +
      '<div class="m"><div class="l1"><b></b><span class="dt"></span>' + (o.pill || '') + '</div><div class="l2"></div><div class="l3">' + againHtml(o.again) + '</div></div>' +
      '<div class="sc"><b>' + o.ok + '</b><i> / ' + o.n + ' ' + o.unit + '</i></div>' +
      (o.click ? HI.chev : '');
    b.querySelector('.l1 b').textContent = o.title; var dp = o.dt.split(' '); b.querySelector('.dt').innerHTML = esc(dp[0]) + (dp[1] ? '<span class="tm"> ' + esc(dp[1]) + '</span>' : ''); b.querySelector('.l2').textContent = o.l2;
    if (o.click) b.addEventListener('click', o.click);
    if (o.del) b.appendChild(delBtn(o.del));
    return b;
  }
  function testRow(r, from) {
    var s = recScore(r), same = store.tests.filter(function (x) { return x.lesson === r.lesson; }), pv = same[same.indexOf(r) + 1];
    var all = [].concat.apply([], r.items.map(function (it) { return it.chars; })).filter(function (c) { return !c.skip && !c.dup && !c.given; });
    var wrong = []; all.forEach(function (c) { if (!c.ok && wrong.indexOf(c.c) < 0) wrong.push(c.c); });
    var inLesson = from === 'lesson', inPapers = from === 'papers';
    return prRow({ st: stampF(s.pct, pv ? recScore(pv).pct : null), title: inPapers ? r.name : '圈詞', dt: hm(r.t),
      l2: (inLesson || inPapers ? '' : r.name + ' ｜ ') + r.items.length + ' 題 ｜ ' + s.n + ' 個字' + (r.rad ? ' ｜ 加考部首' : ''),
      pill: s.ok < s.n ? (needFix(r) ? '<span class="pill todo">還沒訂正</span>' : '<span class="pill ok">已訂正</span>') : '',
      again: wrong, unit: '字', ok: s.ok, n: s.n,
      click: function () { $('lessonRec').hidden = true; reviewFrom = from || 'report'; if (inLesson) reviewLesson = cur.lesson && cur.lesson.id; openReview(r); },
      del: inLesson || inPapers ? null : function () { store.tests = store.tests.filter(function (x) { return x !== r; }); refreshAfterDel(r.lesson); } });
  }
  // 小測驗：點進去看錯了哪幾題

  // 小測驗／部首：每一題存成 {k 題型, c 題目字, a 正確答案, w 語詞(哪個字對), p 選成什麼(錯的才有), ok}
  function quizItems(st) {
    var out = [];
    st.qs.forEach(function (q, i) {
      if (st.res[i] == null) return;
      var it = { k: q.k, c: q.ch, a: q.ans, ok: !!st.res[i] };
      if (q.k === 'pick') it.w = q.w;
      if (!it.ok && st.pk && st.pk[i] != null) it.p = st.pk[i];
      out.push(it);
    });
    return out;
  }
  // 舊紀錄只存了錯的（「藏（艸）」或語詞），轉成同樣的格式
  function legacyItems(wrong, wk, kind) {
    return (wrong || []).map(function (s, i) {
      var k = (wk && wk[i]) || kind, m = s.match(/^(.)（(.+)）$/);
      if (m) return { k: k === 'pick' ? 'rad' : k, c: m[1], a: m[2], ok: false };
      return { k: 'pick', w: s, ok: false };
    });
  }
  function qzy(k, t) { return k === 'rad' ? RADZY[t] || '' : charMeta(t).main || ''; }
  // 一題一張小卡：左題目｜右答案＋注音，選錯的「選成 X」在最右邊
  function qcard(it) {
    var wd = it.k === 'pick';
    var h = '<div class="qc' + (it.ok ? '' : ' x') + (wd ? ' wd' : '') + '"><span class="mk">' + (it.ok ? '✓' : '✗') + '</span>' +
      '<span class="q">' + esc(wd ? it.w : it.c) + '</span><span class="ln"></span>' +
      (wd ? '<span class="qa"></span>' : '<span class="qa"><span class="rc">' + esc(it.a) + '</span>' + zyHTML(qzy(it.k, it.a)) + '</span>') +
      '<span class="qp">' + (!it.ok && it.p ? '<span class="pl">選成</span><span class="pc">' + esc(it.p) + '</span>' + zyHTML(it.k === 'rad' ? qzy('rad', it.p) : optZy(it.k, it.a, it.p)) : '') + '</span></div>';
    return h;
  }
  function qcardGroups(items, opts) {
    opts = opts || {};
    var html = '';
    ['rad', 'same', 'pick'].forEach(function (k) {
      var g = items.filter(function (it) { return it.k === k; });
      if (!g.length) return;
      var nok = g.filter(function (it) { return it.ok; }).length;
      html += '<div class="qc-h">' + (opts.title || QNAME[k]) + '<span class="n">' + (opts.legacy ? '答錯的' : '對 ' + nok + ' / ' + g.length + ' 題') + '</span></div><div class="qc-list">' + g.map(qcard).join('') + '</div>';
    });
    return html;
  }
  function quizSheet(r) {
    var s = document.createElement('div'); s.className = 'sheet qz-sheet';
    s.innerHTML = '<div class="sheet-card"><button class="sheet-x" type="button" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<h2>小測驗</h2><p class="qz-sum"></p><div class="qz-body"></div><div class="nav"><button class="btn primary big" type="button">再考一次小測驗 ›</button></div></div>';
    s.querySelector('.qz-sum').textContent = hm(r.t) + ' ｜ ' + (r.kinds || []).join('、') + ' ｜ 答對 ' + r.ok + ' / ' + r.n + ' 題';
    var body = s.querySelector('.qz-body'), w = r.wrong || [];
    var items = r.qs || legacyItems(w, r.wk, 'rad');
    if (!r.qs && !w.length) body.innerHTML = '<p class="qz-all">全對！好厲害</p>';
    else body.innerHTML = qcardGroups(items, r.qs ? {} : { legacy: true });
    var bs = s.querySelectorAll('button');
    bs[0].addEventListener('click', function () { s.remove(); });
    s.addEventListener('click', function (e) { if (e.target === s) s.remove(); });
    var l = BOOK.lessons.filter(function (x) { return x.id === r.lesson; })[0];
    if (!l || !cur.lesson || cur.lesson.id !== r.lesson) bs[1].parentNode.hidden = true;
    bs[1].addEventListener('click', function () { s.remove(); openQuizSetup(); });
    document.body.appendChild(s);
  }
  function quizRow(r, from) {
    var same = store.qlog.filter(function (x) { return x.lesson === r.lesson; }), pv = same[same.indexOf(r) + 1], inLesson = from === 'lesson', inPapers = from === 'papers';
    return prRow({ st: stampF(r.ok / r.n, pv ? pv.ok / pv.n : null), title: inPapers ? r.name : '小測驗', dt: hm(r.t),
      l2: (inLesson || inPapers ? '' : r.name + ' ｜ ') + (r.kinds || []).join('、') + ' ｜ ' + r.n + ' 題' + (r.total && r.n < r.total ? '（做到一半，共 ' + r.total + ' 題）' : ''),
      again: r.wrong || [], unit: '題', ok: r.ok, n: r.n, click: function () { quizSheet(r); },
      del: inLesson || inPapers ? null : function () { store.qlog = store.qlog.filter(function (x) { return x !== r; }); refreshAfterDel(r.lesson); } });
  }
  var repTab = 'overview';
  function setRepTab(t) {
    repTab = t;
    document.querySelectorAll('#repTabs button').forEach(function (b) { var on = b.dataset.rt === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    document.querySelectorAll('.rep-pane').forEach(function (p) { p.hidden = p.dataset.pane !== t; });
  }
  document.querySelectorAll('#repTabs button').forEach(function (b) { b.addEventListener('click', function () { setRepTab(b.dataset.rt); window.scrollTo(0, 0); }); });
  // 單課紀錄
  var lrLesson = null, lrArm = 0;
  function openLessonRec(l) {
    lrLesson = l; lrArm = 0;
    $('btnLrClear').textContent = '清除這一課的紀錄'; $('btnLrClear').classList.remove('armed');
    $('lrTitle').textContent = l.no + ' ' + l.name;
    var n = l.chars.filter(function (c) { return prog(c).write; }).length;
    var ts = store.tests.filter(function (r) { return r.lesson === l.id; }), qz = store.qlog.filter(function (r) { return r.lesson === l.id; });
    var wr = l.chars.filter(function (c) { return store.wrong[c]; });
    $('lrStats').innerHTML = '';
    [['練習', n + ' / ' + l.chars.length], ['圈詞', ts.length ? ts.length + ' 次' : '—'], ['測驗', qz.length ? qz.length + ' 次' : '—'], ['還不熟的字', wr.length ? wr.join(' ') : '—']].forEach(function (x) {
      var d = document.createElement('div'); d.className = 'tile'; d.innerHTML = '<span></span><b></b>';
      d.querySelector('span').textContent = x[0]; d.querySelector('b').textContent = x[1]; $('lrStats').appendChild(d);
    });
    var t1 = $('lrTests'); t1.innerHTML = ts.length ? '' : '<p class="empty">還沒有</p>'; ts.forEach(function (r) { t1.appendChild(testRow(r)); });
    var t2 = $('lrQuiz'); t2.innerHTML = qz.length ? '' : '<p class="empty">還沒有</p>'; qz.forEach(function (r) { t2.appendChild(quizRow(r)); });
    var le = $('lrExtras'); le.innerHTML = '';
    var groups = store.lists.filter(function (x) { return x.lesson === l.id; });
    if (!groups.length) le.innerHTML = '<p class="empty">還沒有</p>';
    groups.forEach(function (x) {
      var row = document.createElement('div'); row.className = 'lr-ex';
      row.innerHTML = '<span class="tag-extra"></span><span class="lx-main"><b></b><small></small></span><button type="button" class="btn sm">修改</button>';
      var ni = isCircle(x) ? 0 : x.items.filter(function (w) { return chs(w).length >= 4; }).length;
      var tgt = isMore(x) ? '補充 ' + x.items.length : isCircle(x) || !ni ? '圈詞 ' + x.items.length : ni === x.items.length ? '成語 ' + ni : '成語 ' + ni + '・圈詞 ' + (x.items.length - ni);
      row.querySelector('.tag-extra').textContent = tgt; row.querySelector('.tag-extra').classList.add(tgt.indexOf('成語') === 0 ? 'tag-idiom' : 'tag-circle');
      row.querySelector('b').textContent = x.name;
      row.querySelector('small').textContent = x.items.join('、');
      row.querySelector('button').addEventListener('click', function () { $('lessonRec').hidden = true; openEditor(x, null, 'report'); });
      le.appendChild(row);
    });
    $('lessonRec').hidden = false;
  }
  $('btnLrAdd').addEventListener('click', function () { $('lessonRec').hidden = true; openEditor(null, lrLesson.id, 'report'); });
  var cwArm = 0;
  $('btnClearWrong').addEventListener('click', function () {
    var b = $('btnClearWrong');
    if (!Object.keys(store.wrong).length) { toast('現在沒有還不熟的字'); return; }
    if (Date.now() - cwArm > 4000) { cwArm = Date.now(); b.textContent = '確定清空？再按一次'; b.classList.add('armed'); setTimeout(function () { if (cwArm && Date.now() - cwArm >= 4000) { b.textContent = '清空還不熟的字'; b.classList.remove('armed'); } }, 4100); return; }
    cwArm = 0; store.wrong = {}; save(); b.textContent = '清空還不熟的字'; b.classList.remove('armed'); toast('還不熟的字清空了'); openReport();
  });
  $('btnLrClose').addEventListener('click', function () { $('lessonRec').hidden = true; });
  $('lessonRec').addEventListener('click', function (e) { if (e.target === $('lessonRec')) $('lessonRec').hidden = true; });
  $('btnLrClear').addEventListener('click', function () {
    var b = $('btnLrClear'), l = lrLesson;
    if (!l) return;
    if (Date.now() - lrArm > 4000) {
      lrArm = Date.now(); b.textContent = '確定要清除？再按一次'; b.classList.add('armed');
      setTimeout(function () { if (lrArm && Date.now() - lrArm >= 4000) { b.textContent = '清除這一課的紀錄'; b.classList.remove('armed'); } }, 4100);
      return;
    }
    lrArm = 0;
    l.chars.forEach(function (c) { delete store.progress[c]; delete store.wrong[c]; delete store.quiz[c]; });
    store.tests = store.tests.filter(function (r) { return r.lesson !== l.id; });
    store.qlog = store.qlog.filter(function (r) { return r.lesson !== l.id; });
    delete store.best[l.id];
    save();
    $('lessonRec').hidden = true;
    toast(l.no + '的紀錄清除了');
    openReport();
  });
  $('btnReport').addEventListener('click', function () { requireParent('看紀錄', openReport); });

  // ---------- 備份 ----------
  function doExport() {
    var data = { app: 'shengzi-practice', v: 1, at: new Date().toISOString(), store: store,
      prefs: { mode: lsGet('szp-mode', ''), level: lsGet('szp-level', ''), grid: lsGet('szp-grid', ''), kinds: lsGet('szp-kinds', ''), way: lsGet('szp-way', '') } };
    var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '國語小幫手備份-' + today().replace(/-/g, '') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast('備份檔已下載，存到「檔案」App 或傳到雲端');
    store.lastBackup = Date.now(); save();
  }
  $('btnExport').addEventListener('click', doExport);
  var resetArm = 0;
  $('btnReset').addEventListener('click', function () {
    var b = $('btnReset');
    if (Date.now() - resetArm > 4000) {
      resetArm = Date.now(); b.textContent = '確定要清除？再按一次';  b.classList.add('armed');
      setTimeout(function () { if (Date.now() - resetArm >= 4000) { b.textContent = '清除所有紀錄'; b.classList.remove('armed'); } }, 4100);
      return;
    }
    resetArm = 0;
    ['progress', 'best', 'wrong', 'days', 'quiz'].forEach(function (k) { store[k] = {}; });
    store.tests = []; store.qlog = []; store.exams = []; store.since = Date.now();
    save();
    b.textContent = '清除所有紀錄'; b.classList.remove('armed');
    toast('紀錄清除了，重新開始！');
    openReport();
  });
  $('importFile').addEventListener('change', function () {
    var f = this.files[0]; this.value = '';
    if (!f) return;
    f.text().then(function (t) {
      var d = JSON.parse(t);
      if (!d || d.app !== 'shengzi-practice' || !d.store) throw 0;
      confirmBox('要從備份還原嗎？', '會用備份檔蓋掉這台 iPad 現在的進度。', '取消', '還原', function () {
        var s = d.store;
        ['progress', 'lists', 'best', 'wrong', 'tests', 'days', 'quiz', 'qlog', 'seeded', 'builtinBase', 'exams'].forEach(function (k) { store[k] = s[k] || (k === 'lists' || k === 'tests' || k === 'qlog' || k === 'seeded' ? [] : {}); });
        seedExtras();
        Object.keys(d.prefs || {}).forEach(function (k) { if (d.prefs[k]) lsSet('szp-' + k, d.prefs[k]); });
        save(); toast('已還原備份'); openReport();
      });
    }).catch(function () { toast('這個檔案不是國語小幫手的備份'); });
  });

  // ---------- 小測驗：選部首、找同部首、哪個字對 ----------
  var qkinds = JSON.parse(lsGet('szp-qkinds', '["rad","same","pick"]'));
  var quizSt = null;
  function openQuizSetup() {
    $('quizSetupTitle').textContent = '小測驗';
    $('quizSetupSub').textContent = cur.lesson.custom ? cur.lesson.name : cur.lesson.no + ' ' + cur.lesson.name;
    document.querySelectorAll('#quizKinds .chip').forEach(function (b) { b.classList.toggle('on', qkinds.indexOf(b.dataset.q) >= 0); b.setAttribute('aria-pressed', b.classList.contains('on')); });
    quizGoLabel();
    $('quizSetup').hidden = false;
  }
  // 按鈕寫出會考幾題（跟考圈詞一樣）
  function quizGoLabel() {
    var sel = Array.prototype.map.call(document.querySelectorAll('#quizKinds .chip.on'), function (b) { return b.dataset.q; });
    var n = 0;
    if (sel.length) { var old = qkinds; qkinds = sel; n = makeQuestions().length; qkinds = old; }
    $('btnQuizGo').disabled = !n;
    $('btnQuizGo').textContent = !sel.length ? '先選要考哪些' : n ? '開始考 ' + n + ' 題 ›' : '這課沒有這種題目';
  }
  document.querySelectorAll('#quizKinds .chip').forEach(function (b) {
    b.addEventListener('click', function () { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); quizGoLabel(); });
  });
  $('btnQuizCancel').addEventListener('click', function () { $('quizSetup').hidden = true; });
  $('btnQuizGo').addEventListener('click', function () {
    qkinds = Array.prototype.map.call(document.querySelectorAll('#quizKinds .chip.on'), function (b) { return b.dataset.q; });
    lsSet('szp-qkinds', JSON.stringify(qkinds));
    $('quizSetup').hidden = true;
    startQuiz();
  });
  function radPool() {
    var seen = {}, out = [];
    Object.keys(ZY.chars).forEach(function (c) { var r = ZY.chars[c].r; if (r && !seen[r]) { seen[r] = 1; out.push(r); } });
    return out;
  }
  function pickSome(arr, n, not) { return shuffle(arr.filter(function (x) { return not.indexOf(x) < 0; })).slice(0, n); }
  function makeQuestions() {
    var l = cur.lesson, qs = [], rads = radPool();
    var known = Object.keys(ZY.chars);
    shuffle(l.chars).forEach(function (ch) {
      var m = charMeta(ch);
      if (RADUNSURE.indexOf(ch) >= 0) m = { r: '', s: m.s, zy: m.zy, main: m.main };
      qkinds.forEach(function (k) {
        if (k === 'rad' && m.r && m.r !== ch) {
          var lessonRads = l.chars.map(function (c) { return charMeta(c).r; }).filter(Boolean);
          var parts = ((ZY.chars[ch] || {}).p || []).filter(function (x) { return x !== m.r; }), TRIV = '一丶丿丨亅乙二十八';
          var opts = shuffle(parts.filter(function (x) { return TRIV.indexOf(x) < 0; })).slice(0, 3);
          if (opts.length < 2) opts = opts.concat(shuffle(parts.filter(function (x) { return TRIV.indexOf(x) >= 0; })).slice(0, 2 - opts.length));
          opts = opts.concat(pickSome(lessonRads, 3 - opts.length, opts.concat([m.r])));
          opts = opts.concat(pickSome(rads, 3 - opts.length, opts.concat([m.r])));
          qs.push({ k: 'rad', ch: ch, ans: m.r, opts: shuffle(opts.concat([m.r])) });
        }
        if (k === 'same' && m.r) {
          var same = known.filter(function (c) { return c !== ch && ZY.chars[c].r === m.r; });
          if (!same.length) return;
          var good = same[Math.floor(Math.random() * same.length)];
          var others = pickSome(l.chars.concat(known.slice(0, 200)).filter(function (c) { return charMeta(c).r && charMeta(c).r !== m.r; }), 3, [ch]);
          qs.push({ k: 'same', ch: ch, ans: good, opts: shuffle(others.concat([good])) });
        }
        if (k === 'pick' && window.CONFUSE && CONFUSE[ch]) {
          var w = wordsWith(ch, l)[0];
          if (!w) return;
          // 同音字最多 2 個，其餘用形近字，湊滿 3 個錯的
          var inW = chs(w), homo = pickSome(chs((window.HOMO || {})[ch] || ''), 3, inW);
          var near = pickSome(chs(CONFUSE[ch]), 3, inW.concat(homo));
          var wrongs = homo.slice(0, near.length ? 2 : 3).concat(near).slice(0, 3);
          qs.push({ k: 'pick', ch: ch, w: w, ans: ch, opts: shuffle(wrongs.concat([ch])) });
        }
      });
    });
    // 題型輪流出，最多 15 題
    var by = {}; qs.forEach(function (q) { (by[q.k] = by[q.k] || []).push(q); });
    var out = [], ks = Object.keys(by);
    while (out.length < 15 && ks.some(function (k) { return by[k].length; })) ks.forEach(function (k) { if (by[k].length && out.length < 15) out.push(by[k].shift()); });
    return out;
  }
  var QNAME = { rad: '選部首', same: '找同部首', pick: '哪個字對' };
  // 部首說法不一、還沒跟課本確認的字先不考部首（凡：課本＝丶部，跟教育部辭典一樣，已確認）
  var RADUNSURE = '';
  // 選項的注音：部首用部首讀音；同音字不在字庫時，讀音就是答案的讀音
  function optZy(k, ans, o) {
    if (k === 'rad') return RADZY[o] || '';
    var z = charMeta(o).main;
    if (!z && ((window.HOMO || {})[ans] || '').indexOf(o) >= 0) z = charMeta(ans).main;
    return z || '';
  }
  function startQuiz() {
    var qs = makeQuestions();
    if (!qs.length) { toast('這組沒有可以出的題目'); return; }
    quizSt = { qs: qs, i: 0, res: [], saved: false };
    show('quiz');
    renderQuiz();
  }
  function renderQuiz() {
    var q = quizSt.qs[quizSt.i];
    $('qIdx').textContent = (quizReturn ? '部首　' : '') + '第 ' + (quizSt.i + 1) + ' / ' + quizSt.qs.length + ' 題';
    $('qKind').textContent = QNAME[q.k];
    $('qIdx').hidden = false; $('qTitle').hidden = true; $('quiz').classList.remove('qe');
    $('btnQuizBack').textContent = '‹ 先不考了';
    $('quizHint').textContent = ''; $('quizHint').className = 'hint';
    $('quizNav').hidden = false;
    $('btnQuizPrev').disabled = quizSt.i === 0;
    $('btnQuizNext').disabled = quizSt.res[quizSt.i] == null;
    $('btnQuizNext').textContent = quizSt.i === quizSt.qs.length - 1 ? '看成績 ›' : '下一題 ›';
    var dots = $('quizDots'); dots.innerHTML = '';
    quizSt.qs.forEach(function (_, i) { var s = document.createElement('i'); var r = quizSt.res[i]; s.className = i === quizSt.i ? 'now' : r == null ? '' : r ? 'ok' : 'bad'; dots.appendChild(s); });
    var main = $('quizMain'); main.innerHTML = '';
    if (q.k === 'pick') {
      $('quizQ').textContent = '框框裡要填哪一個字？';
      var zs = wordZy(q.w), wrap = document.createElement('div'); wrap.className = 'quiz-word';
      chs(q.w).forEach(function (c, i) {
        var s = document.createElement('span'); s.className = 'wc' + (c === q.ch ? ' blank' : '');
        s.innerHTML = '<span class="wc-ch"></span>' + zyHTML(zs[i]);
        s.querySelector('.wc-ch').textContent = c === q.ch ? '' : c;
        wrap.appendChild(s);
      });
      main.appendChild(wrap);
    } else {
      $('quizQ').textContent = q.k === 'rad' ? '這個字的部首是？' : '哪一個字跟它是同一個部首？';
      var big = document.createElement('div'); big.className = 'mini-cell quiz-char';
      big.innerHTML = '<span class="mc-ch"></span><span class="mc-zy">' + zyHTML(readingIn(q.ch, cur.lesson)) + '</span>';
      big.querySelector('.mc-ch').textContent = q.ch;
      main.appendChild(big);
    }
    var ob = $('quizOpts'); ob.innerHTML = ''; ob.classList.toggle('sm', q.k === 'same');
    q.opts.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'quiz-opt'; b.textContent = o;
      b.addEventListener('click', function () { answerQuiz(o); });
      ob.appendChild(b);
    });
    if (quizSt.res[quizSt.i] != null) paintQuizAns(); // 回到上一題：直接顯示當時的答案
  }
  function answerQuiz(o) {
    if (quizSt.res[quizSt.i] != null) return;
    var q = quizSt.qs[quizSt.i], ok = o === q.ans;
    quizSt.res[quizSt.i] = ok;
    (quizSt.pk = quizSt.pk || [])[quizSt.i] = o;
    var s = store.quiz[q.ch] = store.quiz[q.ch] || { n: 0, wrong: 0 };
    s.n++; if (!ok) s.wrong++;
    save();
    paintQuizAns();
    var d = $('quizDots').children[quizSt.i]; if (d) d.className = 'now';
    $('btnQuizNext').disabled = false;
  }
  // 把這題作答後的樣子畫出來（對的綠、選錯的紅、附注音）
  function paintQuizAns() {
    var q = quizSt.qs[quizSt.i], ok = quizSt.res[quizSt.i], o = quizSt.pk[quizSt.i];
    Array.prototype.forEach.call($('quizOpts').children, function (b, i) {
      b.disabled = true;
      if (q.opts[i] === q.ans) b.classList.add('right');
      else if (q.opts[i] === o) b.classList.add('wrong');
    });
    // 對的、選錯的都附注音；字本身的位置不動（注音是另外貼上去的）
    Array.prototype.forEach.call($('quizOpts').children, function (b, i) {
      var o2 = q.opts[i];
      if (b.classList.contains('right') || b.classList.contains('wrong')) { var z = optZy(q.k, q.ans, o2); if (z) b.insertAdjacentHTML('beforeend', zyHTML(z)); }
      // 找同部首：每個字下面標出它的部首
      if (q.k === 'same') { var r = charMeta(o2).r; if (r) b.insertAdjacentHTML('beforeend', '<span class="rtag"><i>' + esc(r) + '</i>' + zyHTML(RADZY[r] || '') + '</span>'); }
    });
    $('quizHint').textContent = ok ? '答對了！' : '再看一下！';
    $('quizHint').className = 'hint ' + (ok ? 'good' : 'oops');
    if (q.k === 'pick') { var bl = document.querySelector('.quiz-word .blank'); if (bl) { bl.classList.add('done'); bl.querySelector('.wc-ch').textContent = q.ans; } }
  }
  $('btnQuizPrev').addEventListener('click', function () { if (quizSt.i > 0) { quizSt.i--; renderQuiz(); } });
  $('btnQuizNext').addEventListener('click', function () {
    if (quizSt.res[quizSt.i] == null) return;
    if (quizSt.i < quizSt.qs.length - 1) { quizSt.i++; renderQuiz(); return; }
    var ok = quizSt.res.filter(Boolean).length, n = quizSt.qs.length, pct = ok / n;
    saveQuiz();
    var qst = store.qlog[0] ? quizStamp(store.qlog[0]) : stampF(pct, null);
    if (quizReturn) { backToReview(); return; }
    $('qIdx').hidden = true; $('qTitle').hidden = false; $('qKind').textContent = ''; $('quiz').classList.add('qe');
    var l = cur.lesson; $('btnQuizBack').textContent = '‹ ' + (l.custom ? l.name : l.no);
    $('quizQ').textContent = '';
    $('quizOpts').innerHTML = ''; $('quizHint').textContent = ''; $('quizNav').hidden = true;
    $('quizMain').innerHTML = '<div class="quiz-end"><div class="review-head"><div class="result-stamp small' + (qst.length > 2 ? ' s3' : '') + '">' + qst + '</div><div class="review-sum"><p class="review-score sl"><span>答對<b>' + ok + '</b><i>/ ' + n + ' 題</i></span></p></div></div>' +
      '<div class="qr">' + qcardGroups(quizItems(quizSt)) + '</div>' +
      '<div class="nav"><button class="btn" type="button" id="qAgain">再考一次</button><button class="btn primary" type="button" id="qDone">完成</button></div></div>';
    window.scrollTo(0, 0);
    $('qAgain').addEventListener('click', startQuiz);
    $('qDone').addEventListener('click', leaveTest);
    speak(pct >= 0.7 ? '好棒！' : '完成了！');
  });
  function saveQuiz() {
    if (!quizSt || quizSt.saved) return;
    var done = quizSt.res.filter(function (r) { return r != null; }).length;
    if (!done) return;
    quizSt.saved = true;
    var l = cur.lesson, kinds = [];
    quizSt.qs.forEach(function (q) { if (kinds.indexOf(QNAME[q.k]) < 0) kinds.push(QNAME[q.k]); });
    store.qlog.unshift({ t: Date.now(), lesson: l.id, name: l.custom ? l.name : l.no + ' ' + l.name, kinds: kinds,
      ok: quizSt.res.filter(Boolean).length, n: done, total: quizSt.qs.length,
      wrong: quizSt.qs.filter(function (_, i) { return quizSt.res[i] === false; }).map(function (q) { return q.k === 'pick' ? q.w : q.ch + '（' + q.ans + '）'; }),
      wk: quizSt.qs.filter(function (_, i) { return quizSt.res[i] === false; }).map(function (q) { return q.k; }),
      qs: quizItems(quizSt) });
    store.qlog = store.qlog.slice(0, 100);
    logDay('q'); save();
  }
  $('btnQuizBack').addEventListener('click', function () { saveQuiz(); if (quizReturn) backToReview(); else leaveTest(); });

  document.querySelectorAll('.th2').forEach(function (b) { b.addEventListener('click', function () { setTheme(b.dataset.th); renderHome(); }); });
  setTheme(lsGet('szp-theme', 'milk'));

  // ---------- 評量卷：選課別組一張完整卷子，交卷才對答案 ----------
  var EXAM_PRESETS = [
    { n: 15, min: 10, name: '小考', sub: '15 題・約 10 分鐘' },
    { n: 25, min: 20, name: '標準卷', sub: '25 題・約 20 分鐘' },
    { n: 40, min: 40, name: '期末模擬', sub: '40 題・約 40 分鐘' }
  ];
  var EXAM_SEC = {
    write: '一、寫出國字和注音', form: '二、字形比較・造詞', strokes: '三、筆畫數和造詞',
    fill: '四、選字填寫', choose: '五、選擇題', extra: '六、圈出多餘的字詞',
    antonym: '七、意思相近・相反', phrase: '八、短語・造句'
  };
  var examPick = JSON.parse(lsGet('szp-exam-lessons', '["n3a-07","n3a-08","n3a-09","n3a-10"]'));
  var examPreset = +lsGet('szp-exam-preset', '1') || 0;
  var exam = null, examTimer = null, examRec = null, examFrom = 'papers';

  function examLessons() { return bookLessons().filter(function (l) { return examPick.indexOf(l.id) >= 0; }); }
  function examPool(ls) {
    var words = [], idioms = [], chars = [];
    ls.forEach(function (l) {
      l.chars.forEach(function (c) { if (chars.indexOf(c) < 0) chars.push(c); });
      var p = poolByKind(l);
      p.word.concat(p.circle, p.more).forEach(function (w) {
        if (chs(w).length > 1 && !words.some(function (x) { return x.w === w; })) words.push({ w: w, lesson: l });
      });
      p.idiom.forEach(function (w) {
        var note = (l.notes || {})[w] || {};
        if (!idioms.some(function (x) { return x.w === w; })) idioms.push({ w: w, lesson: l, mean: note.mean || '', ex: note.ex || '' });
      });
    });
    return { words: words, idioms: idioms, chars: chars };
  }
  function takeSome(arr, n, used, keyFn, scoreFn) {
    var out = [], cand = shuffle(arr);
    if (scoreFn) cand.sort(function (a, b) { return scoreFn(b) - scoreFn(a); });
    cand.forEach(function (x) {
      var k = keyFn ? keyFn(x) : x;
      if (out.length < n && !used[k]) { used[k] = 1; out.push(x); }
    });
    return out;
  }
  function mutateZy(zs) {
    var tones = ['', 'ˊ', 'ˇ', 'ˋ'];
        var at = Math.floor(Math.random() * zs.length);
    return zs.map(function (z, i) {
      if (i !== at) return z;
      var light = z[0] === '˙', s = light ? z.slice(1) : z, tone = '';
      if ('ˊˇˋ'.indexOf(s.slice(-1)) >= 0) { tone = s.slice(-1); s = s.slice(0, -1); }
      var next = tones[(tones.indexOf(tone) + 1 + Math.floor(Math.random() * 3)) % 4];
      return (light ? '˙' : '') + s + next;
    }).join(' ');
  }
  function focusOf(ls) {
    var out = [];
    ls.forEach(function (l) { if (window.FOCUS && FOCUS[l.id]) out.push({ lesson: l, f: FOCUS[l.id] }); });
    return out;
  }
  var ANTONYM_PAIRS = [
    ['北極', '南極', '相反'], ['了解', '明白', '相近'], ['誤會', '誤解', '相近'],
    ['乾淨', '髒亂', '相反'], ['體無完膚', '完美無缺', '相反'], ['快樂', '難過', '相反'],
    ['開始', '結束', '相反'], ['簡單', '困難', '相反'], ['安全', '危險', '相反'],
    ['整齊', '凌亂', '相反'], ['勇敢', '膽小', '相反'], ['認真', '馬虎', '相反'],
    ['清楚', '模糊', '相反'], ['高興', '快樂', '相近'], ['漂亮', '美麗', '相近'],
    ['努力', '用功', '相近'], ['忽然', '突然', '相近'], ['馬上', '立刻', '相近'],
    ['喜歡', '喜愛', '相近'], ['朋友', '敵人', '相反']
  ];
  // 期末總複習加權：還不熟的字＋最近答錯的詞，組卷時優先選入（含這些字詞的題目排前面）
  function examBoost() {
    var chars = {}, words = {};
    Object.keys(store.wrong || {}).forEach(function (c) { chars[c] = 1; });
    (store.exams || []).slice(0, 5).forEach(function (r) {
      (r.qs || []).forEach(function (q) {
        if (q.ok !== false) return;
        if (q.word) words[q.word] = 1;
        if (q.ch) chars[q.ch] = 1;
        (q.chars || []).forEach(function (c) { if (!c.ok) chars[c.c] = 1; });
      });
    });
    (store.tests || []).slice(0, 10).forEach(function (r) {
      (r.items || []).forEach(function (it) {
        var bad = (it.chars || []).some(function (c) { return !c.ok && !c.skip; });
        if (bad && it.w) words[it.w] = 1;
      });
    });
    return { chars: chars, words: words };
  }
  function buildExam(ls, total, boost) {
    function bScore(text) {
      if (!boost || !text) return 0;
      var n = boost.words[text] ? 3 : 0;
      chs(text).forEach(function (c) { if (boost.chars[c]) n += 2; });
      return n;
    }
    var bWord = function (x) { return bScore(x.w); };
    var pool = examPool(ls), used = {}, qs = [], focus = focusOf(ls);
    var plan = total <= 15
      ? { write: 5, form: 3, strokes: 1, fill: 1, choose: 2, extra: 1, antonym: 1, phrase: 1 }
      : total <= 25
        ? { write: 10, form: 4, strokes: 1, fill: 2, choose: 3, extra: 1, antonym: 2, phrase: 2 }
        : { write: 16, form: 6, strokes: 2, fill: 3, choose: 5, extra: 2, antonym: 3, phrase: 3 };
    function add(q) { if (q) qs.push(q); }
    var idiomNotes = pool.idioms.filter(function (x) { return x.mean; });
    focus.forEach(function (x) {
      (x.f.idioms || []).forEach(function (it) {
        if (!idiomNotes.some(function (y) { return y.w === it.w; }))
          idiomNotes.push({ w: it.w, lesson: x.lesson, mean: it.mean, ex: it.ex });
      });
    });
    // 一、寫出國字和注音：句子裡給注音寫國字、給國字選注音，混著考
    var sentCand = idiomNotes.filter(function (x) { return x.ex && x.ex.indexOf(x.w) >= 0; });
    var nSent = Math.min(plan.write - 2, sentCand.length);
    takeSome(sentCand, Math.max(0, nSent), used, function (x) { return 'sw' + x.w; }, bWord).forEach(function (x, i) {
      used['w' + x.w] = 1;
      if (i % 3 === 2) {
        // 給國字，選注音（句中標出來的字）
        var cs = chs(x.w), at = Math.floor(Math.random() * cs.length), ans = wordZy(x.w)[at];
        if (!ans) return;
        var opts = [ans];
        for (var k = 0; k < 20 && opts.length < 4; k++) {
          var d = mutateZy([ans]); if (opts.indexOf(d) < 0) opts.push(d);
        }
        if (opts.length < 4) return;
        add({ sec: 'write', type: 'choice', word: x.w, ch: cs[at], lesson: x.lesson.id,
          prompt: x.ex, sub: '「' + x.w + '」裡的「' + cs[at] + '」注音是哪一個？',
          opts: shuffle(opts), ans: ans });
      } else {
        add({ sec: 'write', type: 'write', word: x.w, lesson: x.lesson.id,
          prompt: x.ex.split(x.w).join('＿＿＿＿'), sub: '看注音，把空格裡的字寫出來' });
      }
    });
    takeSome(pool.words.concat(pool.idioms), plan.write - qs.length, used, function (x) { return 'w' + x.w; }, bWord).forEach(function (x) {
      add({ sec: 'write', type: 'write', word: x.w, lesson: x.lesson.id, prompt: '看注音寫出來' });
    });
    // 二、字形比較：相同處＋造詞
    var pairCand = [];
    focus.forEach(function (x) { (x.f.pairs || []).forEach(function (p) { pairCand.push({ chars: p.chars, words: p.words, common: p.common, lesson: x.lesson }); }); });
    ls.forEach(function (l) {
      l.chars.forEach(function (c) {
        chs((window.CONFUSE || {})[c] || '').forEach(function (d) {
          if (pairCand.some(function (p) { return p.chars.indexOf(c) >= 0 && p.chars.indexOf(d) >= 0; })) return;
          pairCand.push({ chars: [c, d], words: null, lesson: l });
        });
      });
    });
    pairCand = pairCand.filter(function (p) {
      var wa = (p.words && p.words[p.chars[0]]) || wordsWith(p.chars[0], p.lesson)[0];
      var wb = (p.words && p.words[p.chars[1]]) || wordsWith(p.chars[1], p.lesson)[0];
      return p.common || (wa && wb);
    });
    // 兩個長得像的字各找一個兩字語詞，看注音自己寫；找不到的才用選的
    var allTwo = bookLessons().reduce(function (r, l) { var k = poolByKind(l); return r.concat(k.word, k.circle, k.more); }, []).filter(function (w) { return !PAIRS[w] && chs(w).length === 2; });
    function twoWord(p, c) { return ((p.words && p.words[c]) || []).concat(wordsWith(c, p.lesson), allTwo).filter(function (w) { return chs(w).length === 2 && w.indexOf(c) >= 0 && chs(w).every(function (x) { return TW_STROKES[x]; }); })[0]; }
    takeSome(pairCand, plan.form, used, function (p) { return 'pair' + p.chars.join(''); }, function (p) { return bScore(p.chars.join('')) + (twoWord(p, p.chars[0]) && twoWord(p, p.chars[1]) ? 100 : 0); }).forEach(function (p, i) {
      var a = p.chars[0], b = p.chars[1];
      if (i % 3 === 2 && p.common) {
        var ans = p.common;
        var others = pickSome(pool.chars.concat(['雨', '艮', '又', '意', '巛', '月', '心', '足', '木', '言']), 3, [ans, a, b]);
        add({ sec: 'form', type: 'choice', ch: a, lesson: p.lesson.id,
          prompt: '「' + a + '」和「' + b + '」相同的地方是哪一個？',
          opts: shuffle([ans].concat(others)),
          ans: ans, explain: a + '和' + b + '都有「' + ans + '」。' });
      } else {
        var pa = twoWord(p, a), pb = twoWord(p, b);
        if (pa && pb && pa !== pb) {
          add({ sec: 'form', type: 'write', word: pa + pb, pair: [pa, pb], lesson: p.lesson.id,
            prompt: '「' + a + '」和「' + b + '」長得很像，寫寫看', sub: '看注音，把兩個語詞寫出來' });
          return;
        }
        var wa = p.words && p.words[a] && p.words[a][0], wb = p.words && p.words[b] && p.words[b][0];
        if (!wa) wa = wordsWith(a, p.lesson)[0];
        if (!wb) wb = wordsWith(b, p.lesson)[0];
        if (!wa || !wb) return;
        var fakeA = wa.split(a).join(b), fakeB = wb.split(b).join(a);
        add({ sec: 'form', type: 'choice', ch: a, lesson: p.lesson.id,
          prompt: '哪一組造詞兩個都寫對了？',
          opts: shuffle([wa + '、' + wb, fakeA + '、' + wb, wa + '、' + fakeB, fakeA + '、' + fakeB]),
          ans: wa + '、' + wb, explain: '正確的是「' + wa + '」和「' + wb + '」。' });
      }
    });
    // 三、筆畫數和造詞
    takeSome(pool.chars.filter(function (c) { return charMeta(c).s; }), plan.strokes, used, function (c) { return 'st' + c; }, bScore).forEach(function (c) {
      var s = +charMeta(c).s, w = wordsWith(c, null)[0] || '';
      var opts = shuffle([s, s + 1, s - 1, s + 2].map(function (n) { return n + ' 畫'; }));
      add({ sec: 'strokes', type: 'choice', word: w, ch: c, lesson: '',
        prompt: '「' + c + '」一共有幾畫？' + (w ? '（例如「' + w + '」）' : ''),
        opts: opts, ans: s + ' 畫', explain: c + '一共 ' + s + ' 畫' + (w ? '，可以造詞「' + w + '」' : '') + '。' });
    });
    // 四、選字填寫：兩個空格，選一組形近字
    takeSome(pairCand, plan.fill, used, function (p) { return 'fill' + p.chars.join(''); }, function (p) { return bScore(p.chars.join('')); }).forEach(function (p) {
      var a = p.chars[0], b = p.chars[1];
      var wa = (p.words && p.words[a] && p.words[a][0]) || wordsWith(a, p.lesson)[0];
      var wb = (p.words && p.words[b] && p.words[b][0]) || wordsWith(b, p.lesson)[0];
      if (!wa || !wb) return;
      var opts = shuffle([a + '、' + b, b + '、' + a, a + '、' + a, b + '、' + b]);
      add({ sec: 'fill', type: 'choice', ch: a, lesson: p.lesson.id,
        prompt: '「' + wa.split(a).join('＿') + '」和「' + wb.split(b).join('＿') + '」，空格依序填哪兩個字？',
        opts: opts, ans: a + '、' + b, explain: '正確的是「' + wa + '」和「' + wb + '」。' });
    });
    // 五、選擇題：課文理解、詞義、成語用法、破音字
    var factCand = [];
    focus.forEach(function (x) { (x.f.facts || []).forEach(function (f) { factCand.push({ f: f, lesson: x.lesson }); }); });
    var nFact = Math.min(plan.choose, factCand.length, Math.max(1, Math.ceil(plan.choose / 2)));
    takeSome(factCand, nFact, used, function (x) { return 'fact' + x.f.q; }).forEach(function (x) {
      add({ sec: 'choose', type: 'choice', lesson: x.lesson.id, prompt: x.f.q.replace('這一課', x.lesson.no + '「' + x.lesson.name + '」'),
        opts: shuffle(x.f.opts.slice()), ans: x.f.ans, explain: x.f.explain });
    });
    takeSome(idiomNotes, plan.choose - qs.filter(function (q) { return q.sec === 'choose'; }).length, used, function (x) { return 'c' + x.w; }, bWord).forEach(function (x, i) {
      var others = pickSome(idiomNotes.map(function (y) { return y.w; }), 3, [x.w]);
      if (others.length < 3) return;
      if (i % 2 === 0 && x.ex && x.ex.indexOf(x.w) >= 0) {
        add({ sec: 'choose', type: 'choice', word: x.w, lesson: x.lesson.id,
          prompt: x.ex.split(x.w).join('＿＿＿＿'), sub: '空格裡填哪一個成語最適合？',
          opts: shuffle(others.concat([x.w])), ans: x.w, explain: x.w + '：' + x.mean });
      } else {
        add({ sec: 'choose', type: 'choice', word: x.w, lesson: x.lesson.id,
          prompt: '「' + x.mean + '」是哪一個成語的意思？',
          opts: shuffle(others.concat([x.w])), ans: x.w, explain: x.w + '：' + x.mean });
      }
    });
    // 破音字併入選擇題（重點整理有就優先）
    var polyCand = [];
    focus.forEach(function (x) {
      (x.f.poly || []).forEach(function (p) {
        p.readings.forEach(function (r) {
          r.words.forEach(function (w) { polyCand.push({ c: p.ch, w: w, ans: r.zy, lesson: x.lesson }); });
        });
      });
    });
    ls.forEach(function (l) {
      l.chars.forEach(function (c) {
        var m = charMeta(c); if (!m.zy || m.zy.length < 2) return;
        var w = l.words.filter(function (x) { return x.indexOf(c) >= 0; })[0];
        if (w) polyCand.push({ c: c, w: w, ans: wordZy(w)[chs(w).indexOf(c)], lesson: l });
      });
    });
    if (qs.filter(function (q) { return q.sec === 'choose'; }).length < plan.choose) {
      takeSome(polyCand, 1, used, function (x) { return 'p' + x.c + x.w; }, function (x) { return bScore(x.w); }).forEach(function (x) {
        var opts = shuffle([x.ans].concat(pickSome(charMeta(x.c).zy || [], 3, [x.ans])));
        for (var k = 0; k < 20 && opts.length < 4; k++) {
          var d = mutateZy([x.ans]); if (opts.indexOf(d) < 0) opts.push(d);
        }
        if (opts.length < 4 || !x.ans) return;
        add({ sec: 'choose', type: 'choice', word: x.w, ch: x.c, lesson: x.lesson.id,
          prompt: '「' + x.w + '」裡的「' + x.c + '」讀作哪一個？', opts: shuffle(opts), ans: x.ans });
      });
    }
    // 六、圈出多餘的字詞
    takeSome(sentCand, plan.extra, used, function (x) { return 'ex' + x.w; }, bWord).forEach(function (x) {
      var cs = chs(x.ex), at = x.ex.indexOf(x.w) + 1;
      var extraCh = pickSome(pool.chars, 1, cs.concat(['屁']))[0] || '的';
      var display = cs.slice(0, at).join('') + extraCh + cs.slice(at).join('');
      var opts = shuffle([extraCh].concat(pickSome(cs.filter(function (c, k, arr) { return HAN.test(c) && arr.indexOf(c) === k; }), 3, [extraCh])));
      if (opts.length < 4) return;
      add({ sec: 'extra', type: 'choice', word: x.w, lesson: x.lesson.id,
        prompt: display, sub: '這句話裡多了一個字，是哪一個？',
        opts: opts, ans: extraCh, explain: '把「' + extraCh + '」拿掉，句子就通順了。' });
    });
    // 七、意思相近／相反判斷
    takeSome(ANTONYM_PAIRS, plan.antonym, used, function (p) { return 'ant' + p[0]; }).forEach(function (p) {
      add({ sec: 'antonym', type: 'choice', word: p[0], lesson: '',
        prompt: '「' + p[0] + '」和「' + p[1] + '」的意思是相近還是相反？',
        opts: shuffle(['意思相近', '意思相反']), ans: '意思' + p[2],
        explain: p[0] + '和' + p[1] + '意思' + p[2] + '。' });
    });
    // 八、短語・造句
    var phraseQs = [
      { prompt: '說也說不完、看也看不完，哪一個也可以這樣說？',
        opts: ['吃也吃不完', '紅也紅不完', '書也書不完', '高也高不完'], ans: '吃也吃不完', explain: '說、看、吃都是動作，可以說「吃也吃不完」。' },
      { prompt: '一＿＿內容豐富的書', sub: '空格裡填哪一個字？',
        opts: ['本', '件', '位', '條'], ans: '本', explain: '書要說「一本書」。' },
      { prompt: '一＿＿色彩鮮豔的衣服', sub: '空格裡填哪一個字？',
        opts: ['件', '本', '位', '顆'], ans: '件', explain: '衣服要說「一件衣服」。' },
      { prompt: '一＿＿和藹可親的老師', sub: '空格裡填哪一個字？',
        opts: ['位', '本', '件', '隻'], ans: '位', explain: '老師要說「一位老師」。' }
    ];
    var nPhrase = Math.max(1, plan.phrase - 1);
    takeSome(phraseQs, nPhrase, used, function (q) { return 'ph' + q.prompt; }).forEach(function (q) {
      add({ sec: 'phrase', type: 'choice', lesson: '', prompt: q.prompt, sub: q.sub,
        opts: shuffle(q.opts.slice()), ans: q.ans, explain: q.explain });
    });
    var patterns = [];
    focus.forEach(function (x) { (x.f.patterns || []).forEach(function (p) { patterns.push(p); }); });
    if (!patterns.length) patterns = ['不是……而是……', '因為……所以……', '先……再……最後……'];
    takeSome(pool.idioms.concat(pool.words), plan.phrase - qs.filter(function (q) { return q.sec === 'phrase'; }).length, used, function (x) { return 's' + x.w; }, bWord).forEach(function (x, i) {
      add({ sec: 'phrase', type: 'text', word: x.w, lesson: x.lesson.id,
        prompt: '用「' + patterns[i % patterns.length] + '」寫一句話',
        sub: '句子裡要有「' + x.w + '」。交卷後請爸爸媽媽幫你看' });
    });
    // 題目不夠時，用看注音寫國字補滿
    if (qs.length < total) {
      takeSome(pool.words.concat(pool.idioms), total - qs.length, used, function (x) { return 'w' + x.w; }, bWord).forEach(function (x) {
        add({ sec: 'write', type: 'write', word: x.w, lesson: x.lesson.id, prompt: '看注音寫出來' });
      });
    }
    if (qs.length < total) {
      takeSome(pool.chars, total - qs.length, used, function (c) { return 'wc' + c; }, bScore).forEach(function (c) {
        add({ sec: 'write', type: 'write', word: c, lesson: '', prompt: '看注音寫出來' });
      });
    }
    if (qs.length < total) {
      shuffle(pool.words.concat(pool.idioms)).forEach(function (x) {
        if (qs.length < total) add({ sec: 'write', type: 'write', word: x.w, lesson: x.lesson.id, prompt: '看注音寫出來' });
      });
    }
    var order = Object.keys(EXAM_SEC);
    qs.sort(function (a, b) { return order.indexOf(a.sec) - order.indexOf(b.sec); });
    qs = qs.slice(0, total);
    var each = Math.floor(100 / Math.max(1, qs.length));
    qs.forEach(function (q, i) { q.points = each + (i === qs.length - 1 ? 100 - each * qs.length : 0); });
    return qs;
  }
  function openExamSetup(presetLesson) {
    if (presetLesson) examPick = [presetLesson];
    var g = $('examLessons'); g.innerHTML = '';
    bookLessons().forEach(function (l) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'chip' + (examPick.indexOf(l.id) >= 0 ? ' on' : '');
      b.innerHTML = '<b></b><small></small>';
      b.querySelector('b').textContent = l.no; b.querySelector('small').textContent = l.name;
      b.addEventListener('click', function () {
        var k = examPick.indexOf(l.id);
        if (k >= 0) examPick.splice(k, 1); else examPick.push(l.id);
        b.classList.toggle('on', k < 0); updateExamSetup();
      });
      g.appendChild(b);
    });
    var pg = $('examPresets'); pg.innerHTML = '';
    EXAM_PRESETS.forEach(function (p, i) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'chip' + (examPreset === i ? ' on' : '');
      b.innerHTML = '<b></b><small></small>';
      b.querySelector('b').textContent = p.name; b.querySelector('small').textContent = p.sub;
      b.addEventListener('click', function () { examPreset = i; openExamSetup(); });
      pg.appendChild(b);
    });
    var draft = loadExamDraft();
    $('btnExamResume').hidden = !draft;
    if (draft) $('btnExamResume').textContent = '繼續上次的評量卷（' + draft.done + ' / ' + draft.qs.length + ' 題）›';
    updateExamSetup();
    $('examSetup').hidden = false;
  }
  function updateExamSetup() {
    var ls = examLessons(), p = EXAM_PRESETS[examPreset];
    $('btnExamGo').disabled = !ls.length;
    $('btnExamGo').textContent = ls.length ? '開始考 ' + p.n + ' 題 ›' : '請選要考的課';
    $('examSetupSub').textContent = ls.length
      ? '寫完交卷才對答案' : '選好要考的課，會自動出一張考卷';
  }
  function examTitle(ls) {
    return ls.map(function (l) { return l.no; }).join('、').replace(/課、第/g, '、') + ' 評量卷';
  }
  var FINAL_LESSONS = ['n3a-07', 'n3a-08', 'n3a-09', 'n3a-10', 'n3a-11', 'n3a-12'];
  function startFinalExam() {
    if (!loadExamDraft()) { goFinalExam(); return; }
    confirmBox('上次的評量卷還沒寫完', '考新的，上次寫的就會不見喔！', '考新的', '接著寫', resumeExam);
    var no = document.querySelector('.sheet.cf:not([id]) .cf-nav .btn:not(.primary)');
    if (no) no.addEventListener('click', goFinalExam);
  }
  function goFinalExam() {
    examPick = FINAL_LESSONS.filter(function (id) {
      return bookLessons().some(function (l) { return l.id === id; });
    });
    examPreset = 1;
    startExam(true);
  }
  function startExam(finalMode) {
    var ls = examLessons(); if (!ls.length) return;
    lsSet('szp-exam-lessons', JSON.stringify(examPick));
    lsSet('szp-exam-preset', String(examPreset));
    var p = EXAM_PRESETS[examPreset], qs = buildExam(ls, p.n, finalMode ? examBoost() : null);
    if (!qs.length) { toast('這幾課還沒有足夠的題目'); return; }
    cur.lesson = mixLesson(ls);
    exam = { qs: qs, i: 0, ans: qs.map(function () { return {}; }), lessons: examPick.slice(),
      title: finalMode ? '期末總複習' : examTitle(ls),
      preset: finalMode ? '期末總複習・' + p.name : p.name,
      mode: finalMode ? 'final' : '', remain: p.min * 60, started: Date.now() };
    $('examSetup').hidden = true;
    show('exam'); renderExam(); startExamTimer(); saveExamDraft();
  }
  // 兩個語詞一題的：重新整理後也要認得
  function regPairs(qs) { qs.forEach(function (q) { if (q.pair) PAIRS[q.word] = q.pair; }); }
  var ZY_ONLY = /^[˙ˊˇˋ\u3105-\u3129]+$/;
  function examAnsHTML(o) { return ZY_ONLY.test(o) ? '<span class="exam-zy">' + zyHTML(o) + '</span>' : esc(o); }
  function examAnswered(i) {
    var q = exam.qs[i], a = exam.ans[i] || {};
    if (q.type === 'choice') return a.pick != null;
    if (q.type === 'text') return !!(a.text && a.text.trim());
    return (a.strokes || []).some(function (s) { return s && s.length; }) || (a.skip || []).some(Boolean);
  }
  function renderExam() {
    regPairs(exam.qs);
    var q = exam.qs[exam.i], a = exam.ans[exam.i] = exam.ans[exam.i] || {};
    $('examIdx').textContent = '第 ' + (exam.i + 1) + ' / ' + exam.qs.length + ' 題';
    $('examSec').textContent = EXAM_SEC[q.sec];
    $('exam').classList.toggle('q-text', q.type === 'text');
    $('btnExamPrev').disabled = exam.i === 0;
    $('btnExamNext').textContent = exam.i === exam.qs.length - 1 ? '寫完了，交卷 ›' : '下一題 ›';
    var dots = $('examDots'); dots.innerHTML = '';
    exam.qs.forEach(function (_, i) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = i === exam.i ? 'now' : examAnswered(i) ? 'ok' : '';
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 題');
      b.addEventListener('click', function () { exam.i = i; renderExam(); saveExamDraft(); });
      dots.appendChild(b);
    });
    var main = $('examMain'); main.innerHTML = '';
    var prompt = document.createElement('p'); prompt.className = 'exam-prompt'; prompt.textContent = q.prompt;
    main.appendChild(prompt);
    if (q.sub) { var sub = document.createElement('p'); sub.className = 'exam-sub'; sub.textContent = q.sub; main.appendChild(sub); }
    if (q.display) {
      var disp = document.createElement('p'); disp.className = 'exam-display';
      chs(q.display).forEach(function (c, i) {
        var s = document.createElement('span'); s.textContent = c;
        if (i === q.markAt) s.className = 'exam-mark';
        disp.appendChild(s);
      });
      main.appendChild(disp);
    }
    if (q.type === 'write') {
      var box = document.createElement('div'); box.className = 'dict-boxes exam-boxes';
      main.appendChild(box);
      if (!a.strokes || a.strokes.length !== chs(q.word).length) a.strokes = chs(q.word).map(function () { return []; });
      if (!a.skip || a.skip.length !== chs(q.word).length) a.skip = chs(q.word).map(function () { return false; });
      var cw = cellWidth(q.pair ? '一二三四' : q.word, box, 340) - (q.pair ? 6 : 0);
      var cells = layoutCells(box, q.word, cw, '<canvas class="ink"></canvas>'), last = -1;
      cells.forEach(function (d, k) {
        d.style.setProperty('--cw', cw + 'px');
        if (q.pair && k === chs(q.pair[0]).length) d.classList.add('pair2');
        var strokes = a.strokes[k], cv = d.querySelector('canvas');
        d.querySelector('.zy-col').insertAdjacentHTML('beforeend', '<button type="button" class="erase" aria-label="這格擦掉重寫">' + ERASE_SVG + '</button>');
        var eb = d.querySelector('.erase');
        var ez = Math.max(24, Math.min(40, Math.round(cw * 0.17 * 0.82))); eb.style.width = eb.style.height = ez + 'px';
        function sync() { eb.hidden = !strokes.length; }
        var kb = document.createElement('button'); kb.type = 'button'; kb.className = 'know'; kb.innerHTML = KNOW_SVG;
        kb.setAttribute('aria-label', '這個字我會，不用寫');
        kb.style.width = kb.style.height = Math.round(ez * 0.8) + 'px';
        d.querySelector('.zy-col').appendChild(kb);
        d.classList.toggle('known', !!a.skip[k]);
        kb.addEventListener('click', function () {
          a.skip[k] = !a.skip[k]; d.classList.toggle('known', a.skip[k]);
          renderExamDotsOnly(); saveExamDraft();
        });
        setupInk(cv, strokes, function () { last = k; sync(); renderExamDotsOnly(); saveExamDraft(); });
        eb.addEventListener('click', function () { strokes.length = 0; cv._redraw(); sync(); renderExamDotsOnly(); saveExamDraft(); });
        sync();
      });
      var tools = document.createElement('div'); tools.className = 'exam-tools';
      ['btnPaperUndo', 'btnPaperClear', 'btnPaperSpeak'].forEach(function (id) { var t = $(id).cloneNode(true); t.removeAttribute('id'); tools.appendChild(t); });
      var redrawAll = function () {
        cells.forEach(function (d, k) { d.querySelector('canvas')._redraw(); d.querySelector('.erase').hidden = !a.strokes[k].length; });
        renderExamDotsOnly(); saveExamDraft();
      };
      tools.children[0].addEventListener('click', function () {
        var k = last;
        if (k < 0 || !a.strokes[k].length) { k = -1; a.strokes.forEach(function (s, n) { if (s.length) k = n; }); }
        if (k < 0) return;
        a.strokes[k].pop(); redrawAll();
      });
      tools.children[1].addEventListener('click', function () { a.strokes.forEach(function (s) { s.length = 0; }); redrawAll(); });
      tools.children[2].addEventListener('click', function () { speak(q.pair ? q.pair.join('，') : q.word); });
      main.appendChild(tools);
    } else if (q.type === 'choice') {
      var opts = document.createElement('div');
      opts.className = 'exam-opts' + (q.opts.some(function (o) { return chs(o).length > 8; }) ? ' long' : '');
      q.opts.forEach(function (o) {
        var b = document.createElement('button'); b.type = 'button';
        b.className = 'exam-opt' + (a.pick === o ? ' on' : '');
        b.innerHTML = examAnsHTML(o);
        b.addEventListener('click', function () {
          a.pick = o;
          Array.prototype.forEach.call(opts.children, function (x) { x.classList.toggle('on', x === b); });
          renderExamDotsOnly(); saveExamDraft();
        });
        opts.appendChild(b);
      });
      main.appendChild(opts);
    } else {
      var ta = document.createElement('textarea');
      ta.className = 'exam-text'; ta.rows = 3; ta.placeholder = '在這裡寫句子……';
      ta.value = a.text || '';
      ta.addEventListener('input', function () { a.text = ta.value; renderExamDotsOnly(); saveExamDraft(); });
      main.appendChild(ta);
    }
    updateExamClock();
  }
  function renderExamDotsOnly() {
    Array.prototype.forEach.call($('examDots').children, function (b, i) {
      b.className = i === exam.i ? 'now' : examAnswered(i) ? 'ok' : '';
    });
  }
  function updateExamClock() {
    if (!exam) return;
    var m = Math.floor(exam.remain / 60), s = exam.remain % 60;
    $('examClock').textContent = '剩下 ' + m + ':' + ('0' + s).slice(-2);
    $('examClock').classList.toggle('low', exam.remain <= 60);
  }
  function startExamTimer() {
    clearInterval(examTimer);
    examTimer = setInterval(function () {
      if (!exam || $('exam').hidden) return;
      exam.remain--;
      updateExamClock();
      if (exam.remain === 60) toast('剩下 1 分鐘，檢查一下有沒有漏寫的');
      if (exam.remain % 15 === 0) saveExamDraft();
      if (exam.remain <= 0) { clearInterval(examTimer); toast('時間到了，自動交卷'); submitExam(); }
    }, 1000);
  }
  function saveExamDraft() {
    if (!exam) return;
    var o = { t: Date.now(), qs: exam.qs, i: exam.i, lessons: exam.lessons, title: exam.title,
      preset: exam.preset, mode: exam.mode || '', remain: exam.remain,
      ans: exam.ans.map(function (a) {
        return { pick: a.pick, text: a.text, skip: a.skip, strokes: (a.strokes || []).map(function (s) { return s.map(compact); }) };
      }) };
    o.done = exam.qs.filter(function (_, i) { return examAnswered(i); }).length;
    lsSet('szp-exam-draft', JSON.stringify(o));
  }
  function loadExamDraft() {
    try {
      var o = JSON.parse(localStorage.getItem('szp-exam-draft'));
      return o && o.qs && Date.now() - o.t < 14 * 864e5 ? o : null;
    } catch (e) { return null; }
  }
  function clearExamDraft() { try { localStorage.removeItem('szp-exam-draft'); } catch (e) {} }
  function resumeExam() {
    var o = loadExamDraft(); if (!o) return;
    examPick = o.lessons || examPick;
    var ls = examLessons();
    cur.lesson = ls.length ? mixLesson(ls) : cur.lesson;
    exam = { qs: o.qs, i: o.i || 0, ans: o.ans, lessons: o.lessons, title: o.title,
      preset: o.preset, mode: o.mode || '', remain: Math.max(60, o.remain || 600), started: Date.now() };
    $('examSetup').hidden = true;
    show('exam'); renderExam(); startExamTimer();
  }
  var examSubmitting = false;
  function submitExam() {
    if (!exam || examSubmitting) return;
    examSubmitting = true;
    clearInterval(examTimer);
    $('exam').classList.add('busy');
    // 一個字一個字對，畫面才不會卡住；哪個字對不出來就先算錯，不會害整張交不出去
    var todo = 0, done = 0;
    exam.qs.forEach(function (q, i) { if (q.type === 'write') ((exam.ans[i] || {}).strokes || []).forEach(function (st) { if (st && st.length) todo++; }); });
    function tick() { toast('正在對答案，等一下喔……' + (todo ? done + ' / ' + todo : '')); }
    tick();
    function judgeOne(ch, st) {
      return new Promise(function (res) { setTimeout(res, 0); }).then(function () {
        return Promise.race([getCharData(ch), new Promise(function (_, rej) { setTimeout(function () { rej(0); }, 4000); })]);
      }).then(function (d) {
        return (level === 'strict' ? FreeJudge.judge(st, d.medians, FREE_LEN.strict)
          : FreeJudge.judgeShape(st, d.medians, FREE_LEN[level], ch, rivalMap())).ok;
      }).catch(function () { return false; }).then(function (ok) { done++; tick(); return { c: ch, ok: ok, s: st.map(compact) }; });
    }
    var out = [];
    exam.qs.reduce(function (prev, q, i) {
      return prev.then(function () {
        var a = exam.ans[i] || {};
        if (q.type !== 'write') {
          var ok = q.type === 'text' ? null : a.pick === q.ans;
          out.push(Object.assign({}, q, { pick: a.pick, text: a.text, ok: ok, got: ok ? q.points : 0 }));
          return;
        }
        var cs = [];
        return chs(q.word).reduce(function (p2, ch, k) {
          return p2.then(function () {
            var st = (a.strokes || [])[k] || [];
            if (a.skip && a.skip[k]) { cs.push({ c: ch, ok: true, skip: true, s: [] }); return; }
            if (!st.length) { cs.push({ c: ch, ok: false, s: [] }); return; }
            return judgeOne(ch, st).then(function (r) { cs.push(r); });
          });
        }, Promise.resolve()).then(function () {
          var okN = cs.filter(function (c) { return c.ok; }).length;
          out.push(Object.assign({}, q, { chars: cs, ok: okN === cs.length, got: Math.round(q.points * okN / Math.max(1, cs.length)) }));
        });
      });
    }, Promise.resolve()).then(function () { return out; }).then(function (qs) {
      var rec = { id: 'e' + Date.now(), t: Date.now(), title: exam.title, preset: exam.preset, mode: exam.mode || '',
        lessons: exam.lessons, qs: qs };
      qs.forEach(function (q) {
        if (q.type === 'write') q.chars.forEach(function (c) { applyWrong(c.c, c.ok); });
        else if (q.ok === false && q.ch) applyWrong(q.ch, false);
        else if (q.ok === false && q.word && q.sec === 'choose') {
          var key = chs(q.word).filter(function (c) { return (cur.lesson.chars || []).indexOf(c) >= 0; })[0];
          if (key) applyWrong(key, false);
        }
      });
      store.exams = store.exams || [];
      store.exams.unshift(rec);
      store.exams = store.exams.slice(0, 60);
      logDay('t'); save();
      clearExamDraft();
      exam = null;
      examFrom = 'test';
      $('toast').hidden = true;
      openExamReview(rec);
      speak(examScore(rec).pct >= 0.7 ? '好棒！' : '寫完了！');
    }).catch(function () { toast('剛剛沒有交出去，寫好的都還在，再按一次「交卷」'); })
      .then(function () { examSubmitting = false; $('exam').classList.remove('busy'); });
  }
  function examScore(rec) {
    var got = rec.qs.reduce(function (a, q) { return a + (q.got || 0); }, 0);
    var pending = rec.qs.filter(function (q) { return q.ok == null; }).length;
    return { got: got, pending: pending, pct: got / 100 };
  }
  function openExamReview(rec) {
    examRec = rec;
    show('examReview');
    renderExamReview();
  }
  function renderExamReview() {
    var rec = examRec, sc = examScore(rec);
    regPairs(rec.qs);
    var same = (store.exams || []).filter(function (x) { return x.title === rec.title; }), pv = same[same.indexOf(rec) + 1];
    $('examReviewTitle').textContent = rec.title;
    $('examReviewStamp').textContent = stampF(sc.pct, pv ? examScore(pv).pct : null);
    $('examReviewStamp').classList.toggle('s3', $('examReviewStamp').textContent.length > 2);
    $('examReviewScore').innerHTML = '<span><b>' + sc.got + '</b><i> / 100 分</i></span>' +
      (sc.pending ? '<span class="exam-pending">還有 ' + sc.pending + ' 題造句等爸爸媽媽看</span>' : '');
    $('btnExamReviewBack').textContent = '‹ ' + (examFrom === 'report' ? '學習紀錄' : examFrom === 'test' ? '考卷夾' : '考卷夾');
    var wrongWrite = rec.qs.some(function (q) { return q.type === 'write' && q.chars.some(function (c) { return !c.ok && !c.fixed; }); });
    $('btnExamFix').hidden = !wrongWrite;
    var g = $('examReviewList'); g.innerHTML = '';
    var lastSec = '', grid = null;
    rec.qs.forEach(function (q, i) {
      if (q.sec !== lastSec) {
        lastSec = q.sec;
        var secQs = rec.qs.filter(function (x) { return x.sec === q.sec; });
        var h = document.createElement('h3'); h.className = 'exam-sec-h';
        h.textContent = EXAM_SEC[q.sec] + '（' + secQs.reduce(function (a, x) { return a + (x.got || 0); }, 0) +
          ' / ' + secQs.reduce(function (a, x) { return a + x.points; }, 0) + ' 分）';
        g.appendChild(h);
        grid = document.createElement('div'); grid.className = 'review-grid'; g.appendChild(grid);
      }
      var card = document.createElement('div');
      card.className = 'exam-card' + (q.ok === true ? ' ok' : q.ok === false ? ' miss' : ' pending');
      var head = document.createElement('div'); head.className = 'exam-card-head';
      head.innerHTML = '<b></b><span class="exam-pts"></span>';
      head.querySelector('b').textContent = (i + 1) + '. ' + q.prompt + (q.type === 'choice' && q.sub && /裡的/.test(q.sub) ? '　' + q.sub : '');
      head.querySelector('.exam-pts').textContent = (q.ok == null ? '還沒看' : (q.got || 0) + ' / ' + q.points + ' 分');
      card.appendChild(head);
      if (q.display) {
        var disp = document.createElement('p'); disp.className = 'exam-display small';
        chs(q.display).forEach(function (c, k) {
          var s = document.createElement('span'); s.textContent = c;
          if (k === q.markAt) s.className = 'exam-mark';
          disp.appendChild(s);
        });
        card.appendChild(disp);
      }
      var body = document.createElement('div'); body.className = 'exam-card-body';
      if (q.type === 'write') {
        var row = document.createElement('div'); row.className = 'rv-row'; var zs = wordZy(q.word);
        q.chars.forEach(function (c, k) {
          var b = document.createElement('button'); b.type = 'button';
          var miss = !c.skip && !c.ok, ink = c.s && c.s.length;
          b.className = 'rv-cell ' + (c.skip ? 'ok skip' : c.ok ? 'ok' : 'miss') + (miss && c.fixed ? ' fixed' : '');
          b.innerHTML = '<span class="rv-bx"><span class="rv-box">' + (ink ? inkSVG(c.s) : '<span class="rv-plain"></span>') +
            (c.skip ? '<span class="rv-seal">會</span>' : '<span class="rv-mark">' + (c.ok ? '✓' : '✗') + '</span>') + '</span>' +
            '<span class="rv-zy">' + zyHTML(zs[k]) + '</span></span><span class="rv-ans"><span class="rv-ch"></span></span>' +
            (miss ? '<span class="rv-fx">' + (c.fixed ? (c.fs && c.fs.length ? inkSVG(c.fs) : '<small>訂正過</small>') : '') + '</span>' : '');
          if (!ink) b.querySelector('.rv-plain').textContent = miss ? '' : c.c;
          b.querySelector('.rv-ch').textContent = c.c;
          b.setAttribute('aria-label', c.c + (c.ok ? ' 對，點一下改成錯' : ' 錯，點一下改成對'));
          if (c.skip) b.disabled = true;
          b.addEventListener('click', function () {
            c.ok = !c.ok;
            applyWrong(c.c, c.ok);
            var okN = q.chars.filter(function (x) { return x.ok; }).length;
            q.ok = okN === q.chars.length;
            q.got = Math.round(q.points * okN / q.chars.length);
            save(); renderExamReview();
          });
          row.appendChild(b);
        });
        body.appendChild(row);
      } else if (q.type === 'text') {
        var mine = document.createElement('p'); mine.className = 'exam-mine';
        mine.textContent = q.text && q.text.trim() ? q.text : '（沒寫）';
        body.appendChild(mine);
        var grade = document.createElement('div'); grade.className = 'exam-grade';
        [['寫得很好', true], ['再改一下', false]].forEach(function (o) {
          var b = document.createElement('button'); b.type = 'button';
          b.className = 'btn sm' + (q.ok === o[1] ? ' primary' : '');
          b.textContent = o[0];
          b.addEventListener('click', function () {
            q.ok = o[1]; q.got = o[1] ? q.points : 0;
            save(); renderExamReview();
          });
          grade.appendChild(b);
        });
        body.appendChild(grade);
      } else {
        var ans = document.createElement('p'); ans.className = 'exam-ans';
        ans.innerHTML = '<span class="ea ' + (q.ok ? 'ok' : 'miss') + '"><i>' + (q.ok ? '✓' : '✗') + '</i>' + (q.pick ? examAnsHTML(q.pick) : '沒選') + '</span>' + (q.ok ? '' : '<span class="ea right"><small>答案</small>' + examAnsHTML(q.ans) + '</span>');
        body.appendChild(ans);
        if (q.explain) {
          var ex = document.createElement('p'); ex.className = 'exam-note'; ex.textContent = q.explain;
          body.appendChild(ex);
        }
      }
      card.appendChild(body);
      grid.appendChild(card);
    });
  }
  function examRow(r, from) {
    var sc = examScore(r);
    return prRow({ st: stampF(sc.pct, null), title: r.title, dt: hm(r.t),
      l2: (r.preset || '評量卷') + '・' + r.qs.length + ' 題' + (sc.pending ? '・' + sc.pending + ' 題造句還沒看' : ''),
      again: r.qs.filter(function (q) { return q.ok === false && q.word; }).map(function (q) { return q.pair ? q.pair.join('、') : q.word; })
        .filter(function (w, i, a) { return a.indexOf(w) === i; }),
      ok: sc.got, n: 100, unit: '分',
      click: function () { examFrom = from || 'papers'; openExamReview(r); },
      del: function () {
        store.exams = store.exams.filter(function (x) { return x !== r; });
        save(); toast('這份評量卷刪掉了');
        if (!$('papers').hidden) openPapers(); else openReport();
      } });
  }
  $('btnExam').addEventListener('click', function () { openExamSetup(); });
  $('btnExamHome').addEventListener('click', function () { openExamSetup(); });
  $('btnExamCancel').addEventListener('click', function () { $('examSetup').hidden = true; });
  $('btnExamGo').addEventListener('click', function () { startExam(false); });
  $('btnFinalExam').addEventListener('click', startFinalExam);
  $('btnFinalHome').addEventListener('click', startFinalExam);
  $('btnExamResume').addEventListener('click', resumeExam);
  $('btnExamPrev').addEventListener('click', function () { if (exam && exam.i > 0) { exam.i--; renderExam(); saveExamDraft(); } });
  $('btnExamNext').addEventListener('click', function () {
    if (!exam) return;
    hideKeyboard();
    if (exam.i < exam.qs.length - 1) { exam.i++; renderExam(); saveExamDraft(); return; }
    var empty = exam.qs.filter(function (_, i) { return !examAnswered(i); }).length;
    confirmBox('要交卷了嗎？', empty ? '還有 ' + empty + ' 題還沒寫喔！' : '全部都寫好了！交卷後就能對答案。',
      empty ? '回去寫' : '再檢查一下', '交卷', submitExam);
  });
  $('btnExamBack').addEventListener('click', function () {
    if (!exam) { openPapers(); return; }
    confirmBox('先不考了嗎？', '寫好的會留著，下次按「評量卷」可以繼續。', '繼續考', '先離開', function () {
      saveExamDraft(); clearInterval(examTimer); exam = null; openPapers();
    });
  });
  $('btnExamReviewBack').addEventListener('click', function () {
    if (examFrom === 'report') openReport(); else openPapers();
  });
  $('btnExamAgain').addEventListener('click', function () { openExamSetup(); });
  $('btnExamFix').addEventListener('click', function () {
    var items = examRec.qs.filter(function (q) { return q.type === 'write'; })
      .map(function (q) { return { w: q.word, chars: q.chars }; });
    if (!cur.lesson) cur.lesson = mixLesson(bookLessons().filter(function (l) { return examRec.lessons.indexOf(l.id) >= 0; }));
    startFix({ items: items, exam: examRec });
  });

  // ---------- 訂正：用練寫字的畫面，左邊看正確的字＋考試寫的，每個錯字寫對一次 ----------
  var fix = null;
  function wrongList(rec) {
    var list = [];
    rec.items.forEach(function (it) { it.chars.forEach(function (c) { if (!c.ok && !list.some(function (x) { return x.c === c.c; })) list.push({ c: c.c, w: it.w }); }); });
    return list;
  }
  function needFix(rec) { return rec.items.some(function (it) { return it.chars.some(function (c) { return !c.ok && !c.fixed; }); }); }
  function startFix(rec) {
    var list = wrongList(rec).filter(function (x) {
      return rec.items.some(function (it) { return it.chars.some(function (c) { return c.c === x.c && !c.ok && !c.fixed; }); });
    });
    if (!list.length) return;
    fix = { rec: rec, list: list, i: 0, res: {} };
    openFixChar();
  }
  function fixWordOf(x) { if (PAIRS[x.w]) return PAIRS[x.w].filter(function (w) { return w.indexOf(x.c) >= 0; })[0] || x.w; return chs(x.w).length > 1 ? x.w : (wordsWith(x.c, cur.lesson)[0] || x.c); }
  function fixInk(ch) { var s = null; fix.rec.items.forEach(function (it) { it.chars.forEach(function (c) { if (!s && c.c === ch && !c.ok && c.s && c.s.length) s = c.s; }); }); return s; }
  function renderFixDots() { $('pDots').innerHTML = fix.list.map(function (x, k) { var r = fix.res[x.c]; return '<i class="' + (r === 'ok' ? 'ok' : '') + (k === fix.i ? ' now' : '') + '"></i>'; }).join(''); }
  function openFixChar() {
    var x = fix.list[fix.i], w = fixWordOf(x), zs = wordZy(w), at = chs(w).indexOf(x.c);
    prac = null;
    show('practice'); $('practice').classList.add('fixing');
    $('pDone').hidden = true; $('pTitle').hidden = true;
    document.querySelector('#practice .practice-body').hidden = false; $('pDots').hidden = false;
    document.querySelector('#practice .topbar .pager').hidden = false; $('gridSeg').style.visibility = '';
    $('btnPracticeBack').textContent = '‹ 先不訂正了';
    $('pIndex').textContent = '第 ' + (fix.i + 1) + ' / ' + fix.list.length + ' 個字';
    renderFixDots();
    $('boardZy').innerHTML = zyHTML(at >= 0 ? zs[at] : (ZY.chars[x.c] || {}).main);
    $('fxWord').innerHTML = chs(w).map(function (c) { return c === x.c ? '<em>' + esc(c) + '</em>' : esc(c); }).join('');
    var ink = fixInk(x.c); $('fxMine').innerHTML = ink ? inkSVG(ink) : '<span class="fx-blank">沒寫</span>';
    $('btnPrev').disabled = false; $('btnPrev').textContent = '先跳過';
    setHint('');
    applyGrid(); sizeBig(); startMode();
    speak(x.c + '，' + w + '的' + x.c);
  }
  function checkFix() {
    var ch = prac.ch, st = prac.strokes;
    getCharData(ch).then(function (d) {
      if (!fix || !prac || prac.ch !== ch) return;
      // 訂正用最寬鬆的標準，只看字形
      var r = FreeJudge.judgeShape(st, d.medians, FREE_LEN.loose * 1.3, ch, null);
      prac.checked = true; prac.ok = r.ok;
      if (r.ok) {
        fix.res[ch] = 'ok'; setHint('寫對了！', 'good');
        fix.rec.items.forEach(function (it) { it.chars.forEach(function (c) { if (c.c === ch && !c.ok) { c.fixed = true; c.fs = st.map(function (s2) { return s2.slice(); }); } }); });
        save();
      } else {
        setHint('有些地方不太像，看一下左邊', 'oops');
        if (writer) { stopWriter(writer); writer.animateCharacter(); }
      }
      renderFixDots(); updatePNext();
    }, function () { setHint('找不到這個字的筆順，請檢查網路', 'oops'); });
  }
  function fixNext() {
    if (fix.i < fix.list.length - 1) { fix.i++; openFixChar(); return; }
    stopWriter(writer); $('practice').classList.remove('fixing');
    var rec = fix.rec; fix = null;
    if (needFix(rec)) toast('有跳過的字，等一下再訂正'); else { speak('訂正完成，好棒！'); toast('訂正完成！'); }
    if (rec.exam) { save(); openExamReview(rec.exam); return; }
    openReview(rec);
  }
  $('btnReviewFix').addEventListener('click', function () { startFix(reviewRec); });
  $('btnDictFix').addEventListener('click', function () { var rec = store.tests[0]; if (dict) dict.writers.forEach(stopWriter); dict = null; reviewFrom = 'test'; startFix(rec); });

  // ---------- 今天的複習：錯字本、容易忘、該複習的字，每天挑 5 個 ----------
  var GAPS = [1, 2, 4, 7, 14, 30];
  function charHistory() {
    var h = {};
    store.tests.slice().reverse().forEach(function (r) {
      r.items.forEach(function (it) { it.chars.forEach(function (c) {
        var x = h[c.c] = h[c.c] || { last: 0, streak: 0, everOk: false, w: it.w };
        x.last = r.t;
        if (c.ok) { x.streak++; x.everOk = true; } else { x.streak = 0; x.w = it.w; }
      }); });
    });
    return h;
  }
  function todayPicks() {
    var h = charHistory(), now = Date.now(), td = today(), cand = [];
    Object.keys(h).forEach(function (c) {
      var x = h[c];
      if (today(new Date(x.last)) === td) return; // 今天剛考過的先不排
      var due = x.last + GAPS[Math.min(x.streak, GAPS.length - 1)] * DAY, score = 0;
      if (store.wrong[c]) score += 100;
      if (!x.streak && x.everOk) score += 40;
      if (now >= due) score += 30 + Math.min(30, (now - due) / DAY);
      if (score) cand.push({ c: c, w: x.w, score: score });
    });
    Object.keys(store.progress).forEach(function (c) { if (store.progress[c].write && !h[c] && HAN.test(c)) cand.push({ c: c, w: null, score: 20 }); });
    cand.sort(function (a, b) { return b.score - a.score; });
    return cand.slice(0, 5);
  }
  function renderToday() {
    var card = $('todayCard'), done = (store.days[today()] || {}).r, picks = done ? [] : todayPicks();
    card.innerHTML = '';
    if (done) {
      hcard(card, 'k2 done', 'cal', '今天的複習完成了', '明天再來，會再挑新的字');
      card.hidden = false; return;
    }
    if (!picks.length) { card.hidden = true; return; }
    hcard(card, 'k2', 'cal', '今天的複習', picks.length + ' 個字・約 ' + Math.max(2, Math.ceil(picks.length * 0.6)) + ' 分鐘');
    card.appendChild(hchars(picks.map(function (x) { return x.c; }), 5));
    card.appendChild(hbtn('開始', true)).querySelector('button').addEventListener('click', function () {
      var chars = picks.map(function (x) { return x.c; });
      cur.lesson = { id: 'review', no: '今天的複習', name: '今天的複習', custom: true, builtIn: true, chars: chars,
        words: picks.map(function (x) { return x.w; }).filter(function (w) { return w && chs(w).length > 1; }), pool: chars, notes: {}, keys: [] };
      startPaper(chars);
    });
    card.hidden = false;
  }
  // ---------- 中途離開可以繼續：寫到一半的考卷另外存一份 ----------
  var DRAFT = 'szp-draft';
  function lessonSnap(l) { return { id: l.id, no: l.no, name: l.name, custom: true, builtIn: true, chars: l.chars, words: l.words, pool: l.pool, notes: l.notes || {}, keys: l.keys || [] }; }
  function saveDraft() {
    var o = null;
    if (paper) o = { type: 'paper', items: paper.items, all: paper.all, i: paper.i, skip: paper.skip, idk: paper.idk, ans: paper.ans.map(function (a) { return a.map(function (st) { return st.map(compact); }); }) };
    else if (dict && !dict.done) o = { type: 'step', items: dict.items, all: dict.all, results: dict.results };
    if (!o || !cur.lesson) return;
    o.t = Date.now(); o.lid = cur.lesson.id; o.snap = findLesson(cur.lesson.id) ? null : lessonSnap(cur.lesson); o.rad = !!radAfter;
    lsSet(DRAFT, JSON.stringify(o));
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT); } catch (e) {} }
  function loadDraft() {
    try { var o = JSON.parse(localStorage.getItem(DRAFT)); return o && o.items && Date.now() - o.t < 14 * 864e5 ? o : null; } catch (e) { return null; }
  }
  function draftDone(o) { return o.type === 'paper' ? o.ans.filter(function (a) { return a.some(function (s) { return s.length; }); }).length : (o.results || []).filter(Boolean).length; }
  function resumeDraft(o) {
    var l = findLesson(o.lid) || o.snap;
    if (!l) { clearDraft(); renderHome(); return; }
    cur.lesson = l; radAfter = o.rad ? l : null;
    if (o.type === 'paper') { paper = { items: o.items, all: o.all, i: o.i || 0, ans: o.ans, idk: !!o.idk, skip: o.skip || o.items.map(function (it) { return chs(it).map(function () { return false; }); }), last: null }; show('paper'); renderPaper(); return; }
    dict = { items: o.items, all: o.all, i: 0, results: o.results || [], writers: [], done: false };
    dict.i = dict.results.filter(Boolean).length;
    show('dictation'); $('dictResult').hidden = true;
    if (dict.i >= dict.items.length) { dict.i = dict.items.length - 1; showResult(); } else renderDictItem();
  }
  function renderResume() {
    var bar = $('resumeBar'), o = loadDraft(), info = null, go = null;
    if (o) {
      var l = findLesson(o.lid) || o.snap;
      if (l) {
        info = ['圈詞還沒考完', l.custom ? l.name : l.no, '寫了 ' + draftDone(o) + ' / ' + o.items.length + ' 題，接著寫完吧'];
        go = function () { resumeDraft(o); };
      }
    } else if (mode === 'practice') {
      try { var p = JSON.parse(lsGet('szp-lastprac', 'null')); } catch (e) { p = null; }
      var pl = p && Date.now() - p.t < 3 * 864e5 && findLesson(p.lid);
      if (pl && pl.chars.some(function (c) { return !prog(c).write; })) {
        info = ['上次練到一半', pl.custom ? pl.name : pl.no, '練到第 ' + (p.idx + 1) + ' 個字「' + pl.chars[p.idx] + '」'];
        go = function () { cur.lesson = pl; openPractice(Math.min(p.idx, pl.chars.length - 1)); };
      }
    }
    bar.hidden = !go; bar.innerHTML = '';
    if (!go) return;
    hcard(bar, 'k1', 'pencil', info[0], info[1]);
    var inf = document.createElement('div'); inf.className = 'info'; inf.textContent = info[2]; bar.appendChild(inf);
    bar.appendChild(hbtn('繼續')).querySelector('button').addEventListener('click', go);
    bar.insertAdjacentHTML('afterbegin', '<button type="button" class="rx" aria-label="不用了">' + HI.x + '</button>');
    bar.querySelector('.rx').addEventListener('click', function () {
      if (o) confirmBox('不寫這份了嗎？', '寫好的會清掉，不能復原。', '留著', '清掉', function () { clearDraft(); renderResume(); });
      else { try { localStorage.removeItem('szp-lastprac'); } catch (e) {} renderResume(); }
    });
  }
  // 訂正方式
  // 等第改成甲上／甲／好：舊的最好成績重算一次
  if (!lsGet('szp-g2', '')) {
    store.best = {};
    store.tests.forEach(function (r) { if (r.lesson === 'wrong' || r.lesson === 'review') return; var g = gradeOf(recScore(r).pct); if (!store.best[r.lesson] || RANK.indexOf(g) > RANK.indexOf(store.best[r.lesson])) store.best[r.lesson] = g; });
    save(); lsSet('szp-g2', '1');
  }
  // 按鈕上的 ‹ › 改成畫的箭頭（字元的箭頭太小、偏下）。按鈕文字之後被程式改掉時也會自動換
  var ARR_L = '<svg class="arr l" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', ARR_R = '<svg class="arr r" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function arrowize(b) {
    var n = b.firstChild;
    if (n && n.nodeType === 3 && /^\s*‹\s*/.test(n.nodeValue)) { n.nodeValue = n.nodeValue.replace(/^\s*‹\s*/, ''); b.insertAdjacentHTML('afterbegin', ARR_L); }
    n = b.lastChild;
    if (n && n.nodeType === 3 && /\s*›\s*$/.test(n.nodeValue)) { n.nodeValue = n.nodeValue.replace(/\s*›\s*$/, ''); b.insertAdjacentHTML('beforeend', ARR_R); }
  }
  document.querySelectorAll('button').forEach(arrowize);
  if (window.MutationObserver) new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var t = m.target.nodeType === 3 ? m.target.parentNode : m.target;
      if (t && t.tagName === 'BUTTON') arrowize(t);
      Array.prototype.forEach.call(m.addedNodes || [], function (x) { if (x.nodeType !== 1) return; if (x.tagName === 'BUTTON') arrowize(x); else x.querySelectorAll && x.querySelectorAll('button').forEach(arrowize); });
    });
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
  window.__szpDebug = function () { return { paper: paper, fix: fix, qcards: qcardGroups, quiz: quizSt, zy: zyHTML }; }; // 自動測試用
  // ---------- 筆畫粗細 ----------
  var PEN = { thin: 0.7, mid: 1, thick: 1.4 };
  function penF() { return PEN[lsGet('szp-pen', 'mid')] || 1; }
  function setPen(v) {
    lsSet('szp-pen', v);
    document.documentElement.style.setProperty('--pen', PEN[v] || 1);
    document.querySelectorAll('.pv[data-pen]').forEach(function (b) { var on = b.dataset.pen === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  document.querySelectorAll('.pv[data-pen]').forEach(function (b) { b.addEventListener('click', function () { setPen(b.dataset.pen); }); });
  setPen(lsGet('szp-pen', 'mid'));
  // 點視窗外面就關掉（設定、語詞卡）
  ['dictSetup', 'quizSetup', 'wordCard'].forEach(function (id) {
    $(id).addEventListener('click', function (e) { if (e.target === $(id)) $(id).hidden = true; });
  });
  // 所有跳出視窗：右上角 ✕、點外面就關
  document.querySelectorAll('.sheet').forEach(function (sh) {
    var card = sh.querySelector('.sheet-card');
    if (card && !card.querySelector('.sheet-x')) {
      card.insertAdjacentHTML('afterbegin', '<button class="sheet-x" type="button" aria-label="關閉"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>');
      card.querySelector('.sheet-x').addEventListener('click', function () { sh.hidden = true; });
    }
    sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
  });
  // ---------- 啟動 ----------
  setMode(mode);
  show('home');
  // 補充清單若有沒查到的注音，背景補查
  store.lists.forEach(function (l) { ensureMoe(l.items); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    var hadController = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) reg.update().catch(function () {});
      });
    }).catch(function () {});
  }
})();
