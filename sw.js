// 離線快取：App 本體先存起來，沒網路也能練習
var V = 'szp-v65';
// 與 index.html 的 ?v=65 一致，避免新舊版檔案混在一起
var FILES = ['./', 'index.html', 'style.css?v=65', 'app.js?v=65', 'judge.js?v=65',
  'lib/hanzi-writer.min.js', 'data/confusables.js?v=65', 'data/optzy.js?v=65',
  'data/extras.js?v=65', 'data/focus.js?v=65', 'data/lessons.js?v=65',
  'data/radicals.js?v=65', 'data/strokes.js?v=65', 'data/zhuyin.js?v=65',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', function (e) {
  // cache:'reload' 繞過 HTTP 快取，確保新版快取裡裝的是新版檔案
  e.waitUntil(caches.open(V).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('szp-') === 0 && k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// 先用網路拿最新版，失敗再用快取
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) {
    if (r && r.ok && new URL(e.request.url).origin === self.location.origin) {
      var cp = r.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); });
    }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      return hit || caches.match('index.html');
    });
  }));
});
