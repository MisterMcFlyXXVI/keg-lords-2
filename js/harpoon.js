/* Harpoon scene for the drifting-flotsam route event: canvas pixel art only, no image assets.
   extras.js owns the rules; this file owns the picture and its short-lived splash effects.
   Coordinates are the event's 480x320 playfield; `lv` says where that sits in the viewport. */
(function () {
  'use strict';
  var INK = '#14100d', BRASS = '#d4a84f', BONE = '#efe3c6', STEEL = '#9aa7b2';
  var BRASS_HI = '#f2d48a', BRASS_LO = '#8d6a2c', STEEL_LO = '#56616d', STEEL_HI = '#cfd8de';
  var WOOD = '#8a5530', WOOD_HI = '#b97f48', WOOD_LO = '#5c3620', WOOD_DK = '#3b2216';
  var PIVOT = { x: 96, y: 250 }, BARREL = 40;

  function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  /* scanline polygon: hard pixel edges, no anti-aliased fuzz */
  function poly(c, pts, col) {
    var i, y, lo = 1e9, hi = -1e9;
    for (i = 0; i < pts.length; i++) { lo = Math.min(lo, pts[i][1]); hi = Math.max(hi, pts[i][1]); }
    c.fillStyle = col;
    for (y = Math.floor(lo); y < Math.ceil(hi); y++) {
      var xs = [], m = y + 0.5;
      for (i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= m && b[1] > m) || (b[1] <= m && a[1] > m)) xs.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (i = 0; i + 1 < xs.length; i += 2) c.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
  function disc(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (var y = -ry; y <= ry; y++) {
      var w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.6))));
      c.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
    }
  }
  function line(c, x0, y0, x1, y1, col, th) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    c.fillStyle = col;
    for (var i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th || 1, th || 1);
  }
  function bands(c, y0, y1, cols, w) {
    var n = cols.length, h = (y1 - y0) / n;
    for (var i = 0; i < n; i++) {
      var a = Math.round(y0 + i * h), b = Math.round(y0 + (i + 1) * h);
      R(c, 0, a, w, b - a, cols[i]);
      if (i) for (var x = 0; x < w; x += 2) { R(c, x, a, 1, 1, cols[i - 1]); R(c, x + 1, a + 1, 1, 1, cols[i - 1]); R(c, x + 1, a - 1, 1, 1, cols[i]); }
    }
  }
  function night() { var h = new Date().getHours(); return h >= 19 || h < 6; }

  /* ---------------- floating cargo, baked once ---------------- */
  var SPR = {};
  function bake(name, w, h, fn) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    fn(cv.getContext('2d')); SPR[name] = cv; return cv;
  }
  function sprite(kind) {
    if (SPR[kind]) return SPR[kind];
    if (kind === 'crate') return bake('crate', 40, 36, function (c) {
      poly(c, [[3, 10], [11, 2], [38, 2], [38, 26], [30, 34], [3, 34]], INK);
      poly(c, [[5, 10], [12, 4], [36, 4], [29, 10]], WOOD_HI);
      poly(c, [[31, 11], [36, 6], [36, 25], [31, 31]], WOOD_LO);
      R(c, 5, 12, 24, 20, WOOD);
      R(c, 5, 18, 24, 1, WOOD_DK); R(c, 5, 25, 24, 1, WOOD_DK);
      line(c, 8, 29, 24, 14, WOOD_DK, 3); line(c, 8, 28, 24, 13, WOOD_HI, 1);
      R(c, 5, 12, 24, 3, WOOD_HI); R(c, 5, 29, 24, 3, WOOD_LO);
      [[5, 12], [24, 12], [5, 27], [24, 27]].forEach(function (p) { R(c, p[0], p[1], 5, 5, STEEL_LO); R(c, p[0] + 1, p[1] + 1, 2, 2, STEEL_HI); });
      R(c, 14, 19, 6, 5, BRASS_LO); R(c, 15, 20, 4, 2, BRASS_HI);
    });
    if (kind === 'bomb') return bake('bomb', 34, 40, function (c) {
      /* a powder keg with a burning-red band and a skull */
      poly(c, [[9, 6], [25, 6], [31, 14], [32, 26], [26, 39], [8, 39], [2, 26], [3, 14]], INK);
      poly(c, [[10, 8], [24, 8], [29, 15], [30, 26], [25, 37], [9, 37], [4, 26], [5, 15]], WOOD);
      R(c, 7, 14, 3, 20, WOOD_HI); R(c, 24, 14, 4, 20, WOOD_LO);
      R(c, 13, 9, 1, 27, WOOD_DK); R(c, 21, 9, 1, 27, WOOD_DK);
      R(c, 5, 13, 24, 3, STEEL_LO); R(c, 6, 13, 10, 1, STEEL_HI);
      R(c, 5, 31, 24, 3, STEEL_LO); R(c, 6, 31, 10, 1, STEEL_HI);
      R(c, 4, 18, 26, 11, '#9c2b22'); R(c, 5, 18, 24, 1, '#c4483a');
      R(c, 13, 19, 8, 6, BONE); R(c, 15, 25, 4, 3, BONE); R(c, 14, 21, 2, 2, INK); R(c, 18, 21, 2, 2, INK); R(c, 16, 26, 1, 2, INK);
      R(c, 16, 2, 2, 5, INK); R(c, 18, 1, 3, 2, BRASS_LO);
    });
    return bake('bottle', 24, 40, function (c) {
      poly(c, [[9, 1], [15, 1], [15, 11], [21, 18], [21, 36], [18, 39], [6, 39], [3, 36], [3, 18], [9, 11]], INK);
      poly(c, [[11, 9], [13, 9], [13, 12], [19, 19], [19, 35], [17, 37], [7, 37], [5, 35], [5, 19], [11, 12]], '#5f9a7a');
      R(c, 10, 2, 4, 6, WOOD_HI); R(c, 10, 2, 1, 6, BONE); R(c, 9, 8, 6, 2, BRASS);
      R(c, 7, 22, 11, 11, BONE); R(c, 7, 22, 11, 1, '#fff6dc'); R(c, 7, 27, 11, 2, '#9c2b22'); R(c, 11, 26, 3, 4, BRASS);
      R(c, 6, 20, 2, 14, '#b8dcc0'); R(c, 7, 18, 2, 2, '#b8dcc0');
    });
  }

  /* ---------------- backdrop: sky, far shore, sea ---------------- */
  function cloud(c, x, y, s, lit, shade) {
    disc(c, x, y, 26 * s, 6 * s, shade);
    disc(c, x - 8 * s, y - 5 * s, 13 * s, 8 * s, lit);
    disc(c, x + 9 * s, y - 3 * s, 11 * s, 6 * s, lit);
    R(c, x - 22 * s, y - 2, 44 * s, 4, lit);
  }
  function gull(c, x, y, f) {
    var lift = [-4, 0, 3, 0][f];
    line(c, x - 7, y + lift, x - 2, y, INK, 2); line(c, x + 2, y, x + 7, y + lift, INK, 2); R(c, x - 2, y, 5, 3, BONE);
  }
  function isle(c, x, y, w, col) {
    poly(c, [[x, y], [x + w * 0.18, y - w * 0.10], [x + w * 0.34, y - w * 0.22], [x + w * 0.5, y - w * 0.13], [x + w * 0.72, y - w * 0.17], [x + w, y]], col);
    var px = x + w * 0.66, py = y - w * 0.16;
    line(c, px, py, px + 4, py - 16, col, 2);
    [[-10, 3], [-7, -5], [2, -8], [11, -4], [10, 5]].forEach(function (d) { line(c, px + 4, py - 16, px + 4 + d[0], py - 16 + d[1], col, 2); });
  }
  function backdrop(c, lv, t, horizon) {
    var vw = lv.vw, hz = lv.oy + horizon, n = night();
    bands(c, 0, hz, n ? ['#0c1426', '#14213d', '#22325a', '#39446b', '#5d5577', '#8a6670']
      : ['#2f5f86', '#4a82a0', '#78a8b4', '#b6c6b0', '#e6cf9c', '#f0b877'], vw);
    var sx = Math.round(vw * 0.68), sy = hz - 26;
    if (n) { disc(c, sx, sy - 40, 15, 15, BONE); disc(c, sx + 6, sy - 44, 12, 12, '#22325a'); for (var st = 0; st < 40; st++) R(c, (st * 97) % vw, (st * 53) % Math.max(20, hz - 50), 1, 1, (st + Math.floor(t * 2)) % 7 ? BONE : BRASS); }
    else { disc(c, sx, sy, 30, 30, '#f7d38a'); disc(c, sx, sy, 24, 24, '#fbe6ae'); R(c, sx - 34, sy + 8, 68, 2, '#e6cf9c'); R(c, sx - 34, sy + 15, 68, 3, '#f0b877'); }
    var lit = n ? '#4b5478' : '#f7eacb', sh = n ? '#333c60' : '#d3b592', span = vw + 160;
    var rise = Math.max(30, hz - 40);
    for (var i = 0; i < 4; i++) cloud(c, Math.round((t * (3 + i) + i * 171) % span) - 80, Math.round(24 + (i * 0.23) * rise), i % 2 ? 0.8 : 1.2, lit, sh);
    isle(c, 14, hz, 120, n ? '#1b2946' : '#54788a');
    isle(c, vw - 118, hz, 84, n ? '#22325a' : '#6f909a');
    for (var g = 0; g < 3; g++) gull(c, Math.round((t * (14 + g * 5) + g * 190) % span) - 80, hz - 66 - g * 19 + Math.round(Math.sin(t * 1.6 + g) * 3), Math.floor(t * 6 + g) % 4);
    bands(c, hz, lv.vh, n ? ['#2b3f66', '#1f3357', '#172a4a', '#10213c', '#0b1a30'] : ['#4f93a0', '#327c91', '#216880', '#17556e', '#10425a'], vw);
    R(c, 0, hz, vw, 1, n ? '#8a6670' : '#fbe6ae');
    /* sun path on the water */
    for (var k = 0; k < 22; k++) {
      var yy = hz + 4 + k * k * 0.34, wd = 6 + k * 2.4, off = Math.sin(t * 2.2 + k * 1.7) * (3 + k * 0.6);
      if (yy > lv.vh) break;
      R(c, sx - wd / 2 + off, yy, wd * (0.45 + 0.4 * ((k * 7) % 3) / 3), 1, n ? '#9aa7b2' : '#fbe6ae');
    }
    /* swells: tighter and fainter toward the horizon */
    for (var r = 1; r < 16; r++) {
      var wy = hz + r * r * 1.25 + r * 3, len = 5 + r * 2, gap = 30 + r * 9;
      if (wy > lv.vh) break;
      for (var x = -gap; x < vw + gap; x += gap) {
        var wx = x + ((t * (4 + r * 2.2) + r * 37) % gap), yw = wy + Math.round(Math.sin(t * 1.8 + x * 0.07 + r) * 1.4);
        R(c, wx, yw, len, 1, r < 5 ? '#8fc0c0' : '#7fb8bd'); R(c, wx + len * 0.25, yw - 1, len * 0.5, 1, BONE);
        R(c, wx + 2, yw + 2, len, 1, n ? '#0b1a30' : '#10425a');
      }
    }
  }

  /* ---------------- cargo in the water ---------------- */
  function drawFloat(c, f, t) {
    var img = sprite(f.kind), bob = Math.sin(t * 2.1 + f.ph), x = Math.round(f.x), y = Math.round(f.y + bob * 2.5);
    /* nearer cargo draws larger */
    var z = 0.8 + 0.55 * f.d, iw = Math.round(img.width * z), ih = Math.round(img.height * z);
    var hw = iw / 2, hh = ih / 2, i;
    if (f.hit) {
      /* splinters fly, the wreckage goes under */
      var k = Math.min(1, f.sink);
      for (i = 0; i < 10; i++) {
        var a = i / 10 * Math.PI * 2 + f.ph, d = 8 + k * 30;
        if (k < 1) R(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - Math.sin(k * Math.PI) * 14 + k * 14, 4 - (i % 3), 3, i % 3 === 0 ? BONE : i % 3 === 1 ? WOOD_HI : WOOD_LO);
      }
      if (k >= 1) return;
      y += Math.round(k * 16);
    }
    disc(c, x + 2, y + hh - 4, Math.round(hw + 6), 5, 'rgba(8,24,36,.35)');
    var sink = f.hit ? Math.min(1, f.sink) : 0, vis = Math.max(1, Math.round((ih - 5) * (1 - sink * 0.7)));
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, img.width, Math.max(1, Math.round(vis / z)), x - hw, y - hh, iw, vis);
    /* waterline foam */
    var wl = y - hh + vis;
    for (i = -1; i <= 1; i++) R(c, x + i * (hw - 1) - 4 + Math.round(Math.sin(t * 4 + i + f.ph) * 2), wl + (i ? 0 : 2), 9, 2, BONE);
    R(c, x - hw, wl, iw, 1, STEEL_HI);
    if (!f.hit && f.kind === 'bomb') { var fl = Math.floor(t * 10) % 2; R(c, x + 2, y - hh - 4 - fl, 4, 4, fl ? '#f08a2b' : BRASS_HI); R(c, x + 3, y - hh - 3 - fl, 2, 2, '#fff3cf'); }
    if (!f.hit && Math.sin(t * 3 + f.ph * 2) > 0.86) { R(c, x + hw - 3, y - hh + 2, 1, 7, BONE); R(c, x + hw - 6, y - hh + 5, 7, 1, BONE); }
  }

  /* ---------------- the sloop's rail, gunner and harpoon gun ---------------- */
  function railY(x) { return 284 + Math.round(Math.pow((x - 200) / 300, 2) * 6); }
  function deck(c, lv) {
    var l = -lv.ox, r = lv.vw - lv.ox, bot = lv.vh - lv.oy, x, y;
    for (x = l; x < r; x += 4) R(c, x, railY(x) + 8, 4, bot - railY(x), WOOD_LO);
    /* bulwark stanchions and scuppers */
    for (x = Math.floor(l / 44) * 44; x < r; x += 44) { R(c, x, railY(x) + 8, 10, 24, INK); R(c, x + 2, railY(x) + 8, 6, 22, WOOD); R(c, x + 2, railY(x) + 8, 2, 22, WOOD_HI); }
    /* deck planks */
    var top = 320;
    R(c, l, top, r - l, bot - top, WOOD);
    for (y = top; y < bot; y += 18) {
      R(c, l, y, r - l, 2, WOOD_DK); R(c, l, y + 2, r - l, 1, WOOD_HI);
      for (x = l + ((y * 7) % 130); x < r; x += 130) { R(c, x, y + 2, 2, 16, WOOD_DK); R(c, x - 6, y + 8, 2, 2, STEEL_LO); R(c, x + 6, y + 8, 2, 2, STEEL_LO); }
    }
    /* cap rail */
    for (x = l; x < r; x += 4) {
      var yy = railY(x);
      R(c, x, yy - 2, 4, 2, INK); R(c, x, yy, 4, 3, WOOD_HI); R(c, x, yy + 3, 4, 5, WOOD); R(c, x, yy + 8, 4, 2, INK);
    }
    for (x = Math.floor(l / 44) * 44 + 22; x < r; x += 44) { R(c, x, railY(x) + 2, 4, 4, BRASS_LO); R(c, x + 1, railY(x) + 3, 2, 2, BRASS_HI); }
    /* portrait has a tall deck: dress it */
    if (bot > 400) { barrel(c, 404, 372); barrel(c, 440, 398); coil(c, 78, 392); hatch(c, 186, 370); }
  }
  function barrel(c, x, y) {
    disc(c, x + 4, y + 30, 24, 8, 'rgba(20,16,13,.45)');
    poly(c, [[x - 16, y - 24], [x + 16, y - 24], [x + 22, y], [x + 16, y + 28], [x - 16, y + 28], [x - 22, y]], INK);
    poly(c, [[x - 14, y - 22], [x + 14, y - 22], [x + 19, y], [x + 14, y + 26], [x - 14, y + 26], [x - 19, y]], WOOD_LO);
    R(c, x - 14, y - 20, 8, 44, WOOD_HI);
    R(c, x - 17, y - 12, 34, 4, STEEL_LO); R(c, x - 17, y + 14, 34, 4, STEEL_LO);
    disc(c, x, y - 24, 16, 5, INK); disc(c, x, y - 24, 13, 4, WOOD_HI);
  }
  function coil(c, x, y) {
    disc(c, x, y, 34, 17, INK); disc(c, x, y, 32, 15, BRASS_LO); disc(c, x, y, 25, 11, BRASS); disc(c, x, y, 20, 9, BRASS_LO); disc(c, x, y, 13, 6, BRASS); disc(c, x, y, 8, 3, INK);
  }
  function hatch(c, x, y) {
    R(c, x, y, 108, 58, INK); R(c, x + 3, y + 3, 102, 52, WOOD_LO);
    for (var i = 0; i < 6; i++) R(c, x + 8 + i * 17, y + 8, 9, 42, WOOD_DK);
    for (var j = 0; j < 3; j++) R(c, x + 6, y + 14 + j * 15, 96, 4, WOOD_HI);
  }
  function gun(c, ang, kick, loaded) {
    var cos = Math.cos(ang), sin = Math.sin(ang), px = PIVOT.x - cos * kick, py = PIVOT.y - sin * kick;
    function P(u, v) { return [px + cos * u - sin * v, py + sin * u + cos * v]; }
    function part(u0, u1, h0, h1, col) { poly(c, [P(u0, -h0), P(u1, -h1), P(u1, h1), P(u0, h0)], col); }
    /* post and yoke */
    R(c, PIVOT.x - 9, PIVOT.y, 18, 36, INK); R(c, PIVOT.x - 6, PIVOT.y, 12, 34, STEEL_LO); R(c, PIVOT.x - 6, PIVOT.y, 3, 34, STEEL);
    R(c, PIVOT.x - 14, PIVOT.y + 30, 28, 7, INK); R(c, PIVOT.x - 12, PIVOT.y + 31, 24, 4, BRASS_LO);
    /* barrel */
    part(-20, BARREL + 2, 11, 9, INK); part(-18, BARREL, 9, 7, BRASS);
    poly(c, [P(-18, -9), P(BARREL, -7), P(BARREL, -3), P(-18, -4)], BRASS_HI);
    poly(c, [P(-18, 4), P(BARREL, 3), P(BARREL, 7), P(-18, 9)], BRASS_LO);
    part(-8, -3, 10, 10, STEEL_LO); part(18, 23, 9, 9, STEEL_LO); part(BARREL - 5, BARREL + 2, 9, 9, STEEL);
    line(c, P(-18, 0)[0], P(-18, 0)[1], P(-30, 8)[0], P(-30, 8)[1], INK, 4);
    disc(c, P(-30, 8)[0], P(-30, 8)[1], 4, 4, WOOD_HI);
    disc(c, PIVOT.x, PIVOT.y, 7, 7, INK); disc(c, PIVOT.x, PIVOT.y, 5, 5, STEEL); disc(c, PIVOT.x - 1, PIVOT.y - 1, 2, 2, STEEL_HI);
    if (loaded) spear(c, P(BARREL + 12, 0)[0], P(BARREL + 12, 0)[1], ang);
  }
  /* the harpoon head: (x, y) is its tip */
  function spear(c, x, y, ang) {
    var cos = Math.cos(ang), sin = Math.sin(ang);
    function P(u, v) { return [x + cos * u - sin * v, y + sin * u + cos * v]; }
    poly(c, [P(-22, -3), P(-6, -3), P(-6, 3), P(-22, 3)], INK);
    poly(c, [P(-22, -1), P(-6, -1), P(-6, 1), P(-22, 1)], WOOD_HI);
    poly(c, [P(3, 0), P(-12, -8), P(-8, 0), P(-12, 8)], INK);
    poly(c, [P(1, 0), P(-10, -5), P(-7, 0)], STEEL_HI);
    poly(c, [P(1, 0), P(-7, 0), P(-10, 5)], STEEL);
  }

  function aimAt(x, y) { return Math.max(-1.35, Math.min(0.3, Math.atan2(y - PIVOT.y, x - PIVOT.x))); }

  function draw(c, s, t, lv) {
    s.items.forEach(function (f) { if (f.x > -30 && f.x < 520) drawFloat(c, f, t); });
    var h = s.harp, ang = aimAt(h ? h.x : s.rx, h ? h.y : s.ry);
    var mx = PIVOT.x + Math.cos(ang) * (BARREL + 4), my = PIVOT.y + Math.sin(ang) * (BARREL + 4);
    deck(c, lv);
    var pir = window.Art && Art.pirate;
    var fr = pir && pir.right && pir.right[0];
    if (fr) c.drawImage(fr, 0, 0, fr.width, fr.height, 36, 228, 48, 64);
    gun(c, ang, h && h.t < 0.16 ? (0.16 - h.t) * 50 : 0, !h);
    if (h) {
      var k = Math.min(1, h.t / 0.22), back = h.t > 0.34 ? Math.min(1, (h.t - 0.34) / 0.2) : 0;
      var u = k * (1 - back), hx = mx + (h.x - mx) * u, hy = my + (h.y - my) * u;
      var sag = 16 * Math.sin(u * Math.PI) * (back ? 1.6 : 0.6), px = mx, py = my;
      for (var i = 1; i <= 16; i++) {
        var q = i / 16, nx = mx + (hx - mx) * q, ny = my + (hy - my) * q + Math.sin(q * Math.PI) * sag;
        line(c, px, py + 1, nx, ny + 1, INK, 2); line(c, px, py, nx, ny, BONE, 1); px = nx; py = ny;
      }
      spear(c, hx, hy, Math.atan2(h.y - my, h.x - mx));
      if (h.t < 0.18) for (var p = 0; p < 6; p++) disc(c, mx + Math.cos(ang + (p - 2.5) * 0.25) * (8 + h.t * 90), my + Math.sin(ang + (p - 2.5) * 0.25) * (8 + h.t * 90), Math.round(6 - h.t * 26), Math.round(6 - h.t * 26), p % 2 ? BONE : STEEL_HI);
      if (h.done && !h.hit && h.t < 0.55) {
        var e = (h.t - 0.22) / 0.33;
        for (var d = -3; d <= 3; d++) R(c, h.x + d * (3 + e * 9), h.y - Math.sin(e * Math.PI) * (22 - Math.abs(d) * 5), 3, 5, d % 2 ? BONE : STEEL_HI);
        for (var a = 0; a < 16; a++) { var an = a / 16 * Math.PI * 2; R(c, h.x + Math.cos(an) * (6 + e * 24), h.y + 4 + Math.sin(an) * (2 + e * 7), 3, 1, BONE); }
      }
    }
    /* reticle */
    if (s.phase === 'play') {
      var rx = Math.round(s.rx), ry = Math.round(s.ry), g = 14 + Math.round(Math.sin(t * 6));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        R(c, rx + q[0] * g - (q[0] > 0 ? 7 : 0) - 1, ry + q[1] * g - 2, 9, 4, INK); R(c, rx + q[0] * g - 2, ry + q[1] * g - (q[1] > 0 ? 7 : 0) - 1, 4, 9, INK);
        R(c, rx + q[0] * g - (q[0] > 0 ? 7 : 0), ry + q[1] * g - 1, 7, 2, BRASS); R(c, rx + q[0] * g - 1, ry + q[1] * g - (q[1] > 0 ? 7 : 0), 2, 7, BRASS);
      });
      R(c, rx - 2, ry - 2, 4, 4, INK); R(c, rx - 1, ry - 1, 2, 2, BONE);
    }
  }

  window.Harpoon = { backdrop: backdrop, draw: draw };
})();
