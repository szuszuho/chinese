/* 自由寫判斷：把孩子寫的筆畫跟教育部筆順的中線比對
 * 先把整個字縮放置中（寫大寫小、偏左偏右都沒關係），再檢查：
 * 1. 筆畫數  2. 每一筆的位置與形狀  3. 筆順（第 n 筆要對到標準的第 n 筆）  4. 筆畫方向
 */
(function (root) {
  'use strict';
  var N = 12, BASE = 0.2, ORDER = 0.6, POS = 0.6;

  function dist(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }
  function resample(pts) {
    if (pts.length < 2) pts = [pts[0], pts[0]];
    var len = 0, i;
    for (i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    if (len === 0) { var o = []; for (i = 0; i < N; i++) o.push(pts[0].slice()); return o; }
    var step = len / (N - 1), out = [pts[0].slice()], acc = 0, prev = pts[0];
    for (i = 1; i < pts.length && out.length < N; i++) {
      var p = pts[i], d = dist(prev, p);
      while (acc + d >= step && out.length < N) {
        var t = (step - acc) / d;
        var q = [prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t];
        out.push(q); prev = q; d = dist(prev, p); acc = 0;
      }
      acc += d; prev = p;
    }
    while (out.length < N) out.push(pts[pts.length - 1].slice());
    return out;
  }
  function normalize(strokes) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    strokes.forEach(function (s) { s.forEach(function (p) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }); });
    // 長寬各自縮放（孩子常寫得偏扁或偏長），但很扁的字（如「一」）不拉伸
    var w = x1 - x0, h = y1 - y0, m = Math.max(w, h, 0.05);
    var sx = Math.max(w, m * 0.5), sy = Math.max(h, m * 0.5), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return strokes.map(function (s) { return s.map(function (p) { return [(p[0] - cx) / sx * (sx / m < 0.75 ? sx / m : 1) + 0.5, (p[1] - cy) / sy * (sy / m < 0.75 ? sy / m : 1) + 0.5]; }); });
  }
  function centroid(a) { var x = 0, y = 0; for (var i = 0; i < N; i++) { x += a[i][0]; y += a[i][1]; } return [x / N, y / N]; }
  // 一筆的差距＝形狀差（各自置中後比）＋位置差（打折，容許每一筆小小偏移）
  function meanDist(a, b) {
    var ca = centroid(a), cb = centroid(b), s = 0;
    for (var i = 0; i < N; i++) s += dist([a[i][0] - ca[0], a[i][1] - ca[1]], [b[i][0] - cb[0], b[i][1] - cb[1]]);
    return s / N + POS * dist(ca, cb);
  }

  function plen(s) { var l = 0; for (var i = 1; i < s.length; i++) l += dist(s[i - 1], s[i]); return l; }
  // 比對同樣筆數的兩組筆畫
  function compare(u, ref, T) {
    var bad = [], reason = '', worst = 0;
    for (var i = 0; i < ref.length; i++) {
      var d = meanDist(u[i], ref[i]), swapped = false;
      worst = Math.max(worst, d / T);
      // 筆順：這一筆明顯比較像另一筆，就算筆順錯
      for (var k = 0; k < ref.length; k++) if (k !== i && meanDist(u[i], ref[k]) < d * ORDER) swapped = true;
      if (d < T && !swapped) continue;
      bad.push(i);
      if (reason) continue;
      var rev = meanDist(u[i].slice().reverse(), ref[i]);
      var other = -1;
      for (var j = 0; j < ref.length; j++) if (j !== i && meanDist(u[i], ref[j]) < T) { other = j; break; }
      if (rev < T) reason = '第 ' + (i + 1) + ' 筆方向寫反了';
      else if (other >= 0) reason = '筆順不對（第 ' + (i + 1) + ' 筆應該先寫別的）';
      else reason = '第 ' + (i + 1) + ' 筆不太對';
    }
    return { bad: bad, reason: reason, worst: worst };
  }
  function gap(a, b) { return dist(a[a.length - 1], b[0]); }
  function merged(arr, k) { return arr.slice(0, k).concat([arr[k].concat(arr[k + 1])], arr.slice(k + 2)); }

  // medians：Hanzi Writer 格式（1024 方格、y 向上）；user：0~1 方格、y 向下
  // 寬鬆、一般：筆畫數只差一畫（多點到一下、兩筆連在一起、少寫一筆）時，照樣比對形狀，很像就算對但提醒
  function judge(user, medians, leniency) {
    leniency = leniency || 1.8;
    var T = BASE * leniency / 1.8;
    var refRaw = normalize(medians.map(function (m) { return m.map(function (p) { return [p[0] / 1024, (900 - p[1]) / 1024]; }); }));
    var ref = refRaw.map(resample);
    // 不小心點到的小點（幾乎沒有長度）不算一筆
    var kept = user.filter(function (s) { return plen(s) >= 0.012; });
    if (kept.length) user = kept;
    if (!user.length) return { ok: false, reason: '還沒寫', bad: [] };
    var uRaw = normalize(user), u = uRaw.map(resample);
    if (u.length === ref.length) {
      var r = compare(u, ref, T);
      return { ok: !r.bad.length, reason: r.reason, bad: r.bad, score: r.worst };
    }
    var countMsg = '筆畫數不對（寫了 ' + u.length + ' 畫，應該是 ' + ref.length + ' 畫）';
    if (Math.abs(u.length - ref.length) === 1 && leniency >= 1.8 && ref.length > 1) {
      var tries = [], k;
      if (u.length > ref.length) {
        for (k = 0; k < u.length; k++) if (plen(uRaw[k]) < 0.15) tries.push(u.slice(0, k).concat(u.slice(k + 1)));   // 多出來的短短一筆拿掉
        for (k = 0; k < u.length - 1; k++) if (gap(uRaw[k], uRaw[k + 1]) < 0.1) tries.push(merged(uRaw, k).map(resample));   // 一筆中途斷開
        tries = tries.map(function (c) { return [c, ref]; });
      } else {
        // 兩筆連在一起寫：只限前一筆的尾巴接近下一筆的開頭，而且這一筆夠長（不是漏寫一筆）
        for (k = 0; k < ref.length - 1; k++) {
          if (gap(refRaw[k], refRaw[k + 1]) > 0.15 || plen(uRaw[k]) < 0.8 * (plen(refRaw[k]) + plen(refRaw[k + 1]))) continue;
          tries.push([u, merged(refRaw, k).map(resample)]);
        }
      }
      var best = null;
      tries.forEach(function (t) {
        var r = compare(t[0], t[1], T);
        if (!r.bad.length && (!best || r.worst < best.worst)) best = r;
      });
      // 寬容比對要更像才算（門檻打 85 折）
      if (best && best.worst < 0.85) return { ok: true, reason: '', warn: '筆畫數要注意（寫了 ' + u.length + ' 畫，應該是 ' + ref.length + ' 畫）', bad: [], score: best.worst };
    }
    return { ok: false, reason: countMsg, bad: [], count: true };
  }

  // ---- 看字形（不管筆畫數、筆順、連筆）：把筆跡和標準字都描成點，互相找最近的點 ----
  var DIRW = 0.06; // 方向的權重：橫、豎、撇、捺方向不同就算比較遠
  function dense(strokes, step) {
    var out = [];
    strokes.forEach(function (s) {
      for (var i = 1; i < s.length; i++) {
        var a = s[i - 1], b = s[i], d = dist(a, b);
        if (d < 1e-6) continue;
        var ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 2, c = Math.cos(ang) * DIRW, sn = Math.sin(ang) * DIRW, n = Math.max(1, Math.ceil(d / step));
        for (var k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, c, sn]);
      }
    });
    if (!out.length && strokes.length) out.push([strokes[0][0][0], strokes[0][0][1], 0, 0]);
    return out;
  }
  function near(p, pts) {
    var m = Infinity;
    for (var i = 0; i < pts.length; i++) { var q = pts[i], dx = p[0] - q[0], dy = p[1] - q[1], dc = p[2] - q[2], ds = p[3] - q[3], d = dx * dx + dy * dy + dc * dc + ds * ds; if (d < m) m = d; }
    return Math.sqrt(m);
  }
  // 回傳 [寫的筆跡離標準字多遠, 標準字有多少地方沒寫到]
  function chamfer(A, B) {
    var a = 0, b = 0, i;
    for (i = 0; i < A.length; i++) a += near(A[i], B);
    for (i = 0; i < B.length; i++) b += near(B[i], A);
    return [a / A.length, b / B.length];
  }
  var refCache = {};
  function refPoints(medians, key, step) {
    step = step || 0.02;
    var ck = key ? key + '|' + step : null;
    if (ck && refCache[ck]) return refCache[ck];
    var r = dense(normalize(medians.map(function (m) { return m.map(function (p) { return [p[0] / 1024, (900 - p[1]) / 1024]; }); })), step);
    if (ck) refCache[ck] = r;
    return r;
  }
  var SHAPE_T = 0.08, RIVAL = 0.85;
  function shapeDist(u, medians, key, step) { var c = chamfer(u, refPoints(medians, key, step)); return Math.max(c[0], c[1]) * 0.7 + (c[0] + c[1]) / 2 * 0.3; }
  // rivals：{字: medians}，用來排除「其實寫成別的字」
  function judgeShape(user, medians, leniency, key, rivals) {
    var kept = user.filter(function (s) { return plen(s) >= 0.012; });
    if (kept.length) user = kept;
    if (!user.length) return { ok: false, reason: '還沒寫', bad: [] };
    var u = dense(normalize(user), 0.02), T = SHAPE_T * leniency / 1.8;
    var d = shapeDist(u, medians, key);
    if (d >= T) return { ok: false, reason: d >= T * 1.6 ? '跟正確的字差比較多' : '有些地方不太像', bad: [], score: d / T };
    // 跟其他字比的時候用粗一點的點，比較快
    var like = null, nu = normalize(user), uc = dense(nu, 0.05), dc = shapeDist(uc, medians, key, 0.05);
    Object.keys(rivals || {}).forEach(function (c) { if (c === key || like) return; if (shapeDist(uc, rivals[c], c, 0.05) < dc * RIVAL) like = c; });
    if (like) return { ok: false, reason: '比較像「' + like + '」', bad: [], score: d / T };
    return { ok: true, reason: '', bad: [], score: d / T };
  }

  root.FreeJudge = { set: function (b, o, p) { BASE = b; ORDER = o; if (p != null) POS = p; }, judge: judge, judgeShape: judgeShape, setShape: function (t, r, w) { SHAPE_T = t; if (r != null) RIVAL = r; if (w != null) DIRW = w; refCache = {}; }, normalize: normalize, resample: resample };
  if (typeof module !== 'undefined') module.exports = root.FreeJudge;
})(typeof window !== 'undefined' ? window : globalThis);
