// 離線快取：App 本體先存起來，沒網路也能練習
var V = 'szp-v57';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'judge.js', 'lib/hanzi-writer.min.js', 'data/confusables.js', 'data/optzy.js', 'data/extras.js', 'data/focus.js', 'data/lessons.js', 'data/radicals.js', 'data/strokes.js', 'data/zhuyin.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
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
    if (r && (r.ok || r.type === 'opaque')) { var cp = r.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); }
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
