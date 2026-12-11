/* px.js — GBA-era pixel renderer: baked 4-tone sprites, dithered skies,
   behind-the-helm deck perspective and multi-part sea monsters.
   Every sprite is baked once onto an integer-aligned offscreen canvas with
   a 1px dark outline. No gradients, no smooth arcs, no flat untextured fills. */
(function () {
  'use strict';

  var W = 480, H = 320;
  var HORIZON = 118;
  var OUT = '#141824', OUTW = '#1f140d';
  var BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  /* ---------------- low level ---------------- */
  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return c;
  }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }

  function hex2rgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    function q(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + q(r) + q(g) + q(b);
  }
  function mix(a, b, t) {
    var A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  /* hue-shifted 4-tone ramp: shadow -> base -> midtone -> specular */
  function ramp(base) {
    var d = mix(base, '#0a1024', 0.46), m = mix(base, '#fff6d8', 0.22), hi = mix(base, '#ffffff', 0.52);
    return { d: d, b: base, m: m, h: hi };
  }
  /* ordered Bayer dither: level 0..16 pixels of coverage */
  function dith(g, x, y, w, h, col, level) {
    g.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) {
        if (BAYER[(y + j) & 3][(x + i) & 3] < level) g.fillRect(x + i, y + j, 1, 1);
      }
    }
  }
  function checker(g, x, y, w, h, col, ph) {
    g.fillStyle = col;
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    th = th || 1;
    for (;;) {
      R(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function ring(g, cx, cy, rOut, rIn, col) {
    for (var y = -rOut; y <= rOut; y++) {
      var t = rOut * rOut - y * y;
      if (t < 0) continue;
      var w = Math.sqrt(t);
      var ti = rIn * rIn - y * y;
      var wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        R(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1);
        R(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1);
      } else {
        R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
      }
    }
  }
  function disc(g, cx, cy, r, col) {
    for (var y = -r; y <= r; y++) {
      var t = r * r - y * y;
      if (t < 0) continue;
      var w = Math.sqrt(t);
      R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function poly(g, pts, col) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(Math.round(pts[0][0]) + 0.5, Math.round(pts[0][1]) + 0.5);
    for (var i = 1; i < pts.length; i++) g.lineTo(Math.round(pts[i][0]) + 0.5, Math.round(pts[i][1]) + 0.5);
    g.closePath(); g.fill();
  }
  function rnd(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  /* bake a sprite, then wrap it in a 1px dark pixel outline */
  function outlined(w, h, col, fn) {
    var inner = cv(w, h);
    fn(gc(inner), w, h);
    var sil = cv(w, h), s = gc(sil);
    s.drawImage(inner, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = col || OUT;
    s.fillRect(0, 0, w, h);
    var out = cv(w, h), o = gc(out);
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (var i = 0; i < d.length; i++) o.drawImage(sil, d[i][0], d[i][1]);
    o.drawImage(inner, 0, 0);
    return out;
  }

  /* ---------------- palettes ---------------- */
  var SKY = {
    clear: ['#1a3f6b', '#26598a', '#357fae', '#59a7c9', '#8fcfe0', '#d6efe6'],
    storm: ['#132132', '#1c3145', '#27435a', '#365a70', '#487486', '#6b95a0'],
    roar: ['#170d14', '#2d141a', '#51201c', '#7f371d', '#b55521', '#e39438']
  };
  var SEA = {
    clear: ['#2f83ad', '#1e6091', '#184e77', '#123c5c'],
    storm: ['#2a4a5c', '#1d3646', '#152833', '#0e1c25'],
    roar: ['#5a2a22', '#3a1c1e', '#26121a', '#180c12']
  };
  var SKYNAMES = { clear: 'clear', storm: 'storm', roar: 'roar' };

  function weatherFor(v) {
    if (!v) return 'clear';
    if (v.boss && v.boss.type === 'kraken') return 'storm';
    if (v.encounter && v.encounter.type === 'kraken') return 'storm';
    var s = String(v.toName || v.id || '');
    var n = 0;
    for (var i = 0; i < s.length; i++) n = (n + s.charCodeAt(i) * (i + 3)) % 97;
    if (n < 20) return 'storm';
    if (n < 34) return 'roar';
    return 'clear';
  }

  /* ---------------- baked sky ---------------- */
  var B = { sky: {}, cloud: [], sun: {}, isle: [], crest: {}, star: null };

  function bakeSky(name) {
    var cols = SKY[name] || SKY.clear;
    var bands = 6, bandH = Math.ceil(HORIZON / bands);
    var c = cv(544, HORIZON), g = gc(c);
    for (var i = 0; i < bands; i++) {
      var y = i * bandH;
      R(g, cols[i], 0, y, 544, bandH);
      /* 2px checkerboard transition into the next band */
      if (i < bands - 1) {
        checker(g, 0, y + bandH - 1, 544, 1, cols[i + 1], 0);
        checker(g, 0, y + bandH - 2, 544, 1, cols[i + 1], 1);
      }
      /* faint grain so the band never reads as a flat block */
      dith(g, 0, y, 544, bandH - 2, mix(cols[i], '#ffffff', 0.10), 2);
    }
    return c;
  }

  function bakeCloud(seed, w, h, tint) {
    var R0 = ramp(tint || '#eef4f7'), r = rnd(seed);
    return outlined(w, h, mix(R0.d, '#20344a', 0.5), function (g) {
      var blobs = 5 + Math.floor(r() * 3);
      for (var i = 0; i < blobs; i++) {
        var bx = 8 + Math.floor(r() * (w - 16));
        var by = 8 + Math.floor(r() * (h - 20));
        var br = 4 + Math.floor(r() * 6);
        disc(g, bx, by + 3, br, R0.d);
        disc(g, bx, by + 1, br - 1, R0.b);
        disc(g, bx - 1, by, Math.max(2, br - 3), R0.m);
        R(g, R0.h, bx - 2, by - Math.max(2, br - 4), 3, 1);
      }
      /* flat dither base, darker belly */
      for (var x = 4; x < w - 4; x++) {
        var hh = 3 + Math.floor(r() * 3);
        R(g, R0.b, x, h - 6, 1, hh);
      }
      dith(g, 6, h - 8, w - 12, 3, R0.d, 8);
    });
  }

  function bakeSun(name) {
    var warm = name === 'roar' ? '#ffb347' : name === 'storm' ? '#c9dbe4' : '#ffe9a8';
    var r = ramp(warm);
    var c = cv(56, 56), g = gc(c);
    /* dithered halo rings */
    dith(g, 0, 0, 56, 56, mix(r.b, '#ffffff', 0.25), 2);
    ring(g, 28, 28, 26, 20, mix(r.b, '#ffffff', 0.15));
    dith(g, 2, 2, 52, 52, mix(r.b, '#ffffff', 0.3), 4);
    disc(g, 28, 28, 15, r.d);
    disc(g, 28, 28, 14, r.b);
    disc(g, 26, 26, 11, r.m);
    disc(g, 25, 24, 7, r.h);
    /* pixel scan gaps keep the disc from reading as vector */
    for (var y = -15; y <= 15; y += 4) {
      R(g, 'rgba(0,0,0,0)', 0, 0, 0, 0);
    }
    dith(g, 16, 14, 24, 24, r.h, 6);
    return c;
  }

  /* distant island + fort + spire silhouettes, crisp layered pixels */
  function bakeIsle(seed, kind) {
    var w = 220, h = 84, c = cv(w, h), g = gc(c);
    var r = rnd(seed);
    var far = '#2b4f63', mid = '#213f50', near = '#192f3d', lit = '#3e6a7b';
    function ridge(baseY, amp, col, spread) {
      var pts = [];
      var n = 7 + Math.floor(r() * 4);
      for (var i = 0; i <= n; i++) {
        pts.push([Math.round(i * w / n), Math.round(baseY - r() * amp)]);
      }
      pts.push([w, h]); pts.push([0, h]);
      poly(g, pts, col);
      for (var k = 1; k < pts.length - 2; k++) {
        line(g, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], mix(col, '#8fd0e0', 0.35), 1);
      }
    }
    ridge(h - 6, 16, far);
    ridge(h - 2, 12, mid);
    if (kind === 'fort') {
      R(g, near, 78, 20, 62, h - 20);
      R(g, lit, 80, 22, 58, 2);
      for (var m = 0; m < 5; m++) R(g, near, 78 + m * 13, 14, 8, 8);
      R(g, '#0d1a22', 100, 38, 18, 22);
      R(g, '#6b2c2c', 152, 8, 2, 26);
      R(g, '#a83030', 154, 8, 12, 8);
      R(g, '#0d1a22', 158, 11, 3, 2);
    } else if (kind === 'spire') {
      poly(g, [[96, h], [108, 6], [120, h]], near);
      poly(g, [[124, h], [140, 20], [152, h]], near);
      R(g, lit, 110, 10, 2, 22);
      R(g, lit, 130, 26, 2, 16);
    } else {
      /* palms on the crest */
      for (var p = 0; p < 7; p++) {
        var px = 20 + Math.floor(r() * (w - 40)), py = 28 + Math.floor(r() * 12);
        R(g, near, px, py - 12, 1, 12);
        R(g, near, px - 4, py - 13, 9, 2);
        R(g, near, px - 6, py - 11, 3, 1);
        R(g, near, px + 4, py - 11, 3, 1);
      }
    }
    /* surf collar at the waterline */
    dith(g, 0, h - 5, w, 4, '#9fd8e6', 6);
    checker(g, 0, h - 2, w, 2, '#e8fbff', 1);
    return c;
  }

  /* 4-frame pixel foam crests at three perspective sizes */
  function bakeCrest(size, frame) {
    var w = size === 0 ? 12 : size === 1 ? 18 : size === 2 ? 28 : 42;
    var h = size === 0 ? 3 : size === 1 ? 4 : size === 2 ? 6 : 9;
    var c = cv(w, h), g = gc(c);
    var dark = mix(SEA.clear[1], '#000000', 0.35);
    var f = frame % 4;
    for (var x = 0; x < w; x++) {
      var hump = Math.sin((x / w) * Math.PI);
      var top = Math.round((1 - hump) * (h - 1));
      var thick = 1 + ((x + f * 2) % 3 === 0 ? 1 : 0);
      R(g, '#f2fbff', x, top, 1, Math.max(1, thick));
      if (h > 3) R(g, '#a9e4f2', x, top + thick, 1, 1);
      if (x % 5 === f % 5) PX(g, '#ffffff', x, top - 1);
    }
    dith(g, 0, h - 1, w, 1, dark, 6);
    return c;
  }

  /* ---------------- deck (behind the helm) ---------------- */
  var DECK = { w: 544, y0: 186, bow: 196, img: null };
  var WOOD = ramp('#8a5a30');
  var RAIL = ramp('#6b4226');
  var BRASS = ramp('#c9a227');

  /* the deck narrows to a point at the bow, so the ship reads in perspective */
  function deckHalf(y) {
    var d = y - DECK.bow;
    if (d <= 0) return 0;
    return 0.0045 * d * d + 0.9 * d;
  }

  function bakeDeck() {
    var w = DECK.w, bow = DECK.bow, y0 = DECK.y0, h = H - y0;
    var c = cv(w, h), g = gc(c);
    var cx = w / 2;
    var bot = 330;
    /* --- planking: every seam fans out from the bow point --- */
    var seamBottom = [];
    for (var i = -9; i <= 9; i++) seamBottom.push(cx + i * 18.5);
    for (var y = bow; y < bot; y++) {
      var row = y - y0, half = deckHalf(y);
      if (half < 1) continue;
      var k = (y - bow) / (bot - bow);
      /* base plank fill, tone shifts per plank so the deck is not one brown slab */
      R(g, WOOD.b, cx - half, row, half * 2, 1);
      for (var s = 0; s < seamBottom.length; s++) {
        var sx = Math.round(cx + (seamBottom[s] - cx) * k);
        if (s < seamBottom.length - 1) {
          var sx2 = Math.round(cx + (seamBottom[s + 1] - cx) * k);
          var tone = (s % 3 === 0) ? WOOD.m : (s % 2 === 0) ? mix(WOOD.b, WOOD.d, 0.18) : WOOD.b;
          R(g, tone, sx + 1, row, Math.max(1, sx2 - sx - 1), 1);
          if (sx2 > sx + 5) dith(g, sx + 2, row, sx2 - sx - 3, 1, WOOD.d, 2);
        }
        R(g, OUTW, sx, row, 1, 1);
      }
      /* inner shadow under the raised bulwark, plus lit centreline */
      dith(g, cx - half, row, 7, 1, '#1f140d', 9);
      dith(g, cx + half - 7, row, 7, 1, '#1f140d', 9);
      dith(g, cx - half * 0.45, row, half * 0.9, 1, mix(WOOD.b, '#ffe6b0', 0.22), 3);
      /* cross-plank butt joints every so often */
      if (y === 232 || y === 268 || y === 302) {
        R(g, mix(WOOD.d, '#000000', 0.2), cx - half + 6, row, half * 2 - 12, 1);
      }
    }
    /* nails + grain */
    var gr = rnd(4711);
    for (var n = 0; n < 420; n++) {
      var gy = 214 + Math.floor(gr() * 106);
      var gh = deckHalf(gy);
      var gx = Math.round(cx + (gr() * 2 - 1) * gh * 0.94);
      PX(g, mix(WOOD.b, '#000000', 0.3), gx, gy - y0);
      if (gr() > 0.6) PX(g, WOOD.m, gx + 1, gy - y0);
      if (gr() > 0.85) PX(g, BRASS.d, gx, gy - y0 + 1);
    }
    for (var q = 0; q < 90; q++) {
      var qy = 206 + Math.floor(gr() * 116), qh = deckHalf(qy);
      var qx = Math.round(cx + (gr() * 2 - 1) * qh * 0.9);
      R(g, mix(WOOD.b, '#000000', 0.18), qx, qy - y0, 1 + (q % 3), 1);
    }
    /* --- raised oak gunwales, tracing the V of the bow --- */
    [-1, 1].forEach(function (dir) {
      for (var yy = bow + 1; yy < bot; yy++) {
        var row2 = yy - y0, hh = deckHalf(yy);
        var ex = Math.round(cx + dir * hh);
        function span(off, wdt, col) {
          var x0 = dir < 0 ? ex - off - wdt : ex + off;
          R(g, col, x0, row2, wdt, 1);
        }
        span(0, 1, OUTW);                 /* inner outline */
        span(1, 2, RAIL.d);               /* shadow face */
        span(3, 3, RAIL.b);               /* outer planking */
        span(6, 2, RAIL.m);               /* cap rail lit edge */
        span(8, 1, RAIL.d);
        span(9, 1, OUTW);                 /* outer outline */
        if (yy % 9 === 0) span(3, 4, mix(RAIL.b, '#000000', 0.28));
        if (yy % 37 === 0) {              /* brass cleat */
          span(2, 7, BRASS.d); span(3, 5, BRASS.b); span(4, 2, BRASS.h);
        }
      }
    });
    /* scuppers set into the deck near the rails */
    [250, 290].forEach(function (sy) {
      var sh = deckHalf(sy), sr = sy - y0;
      R(g, OUTW, Math.round(cx - sh + 5), sr, 5, 3);
      R(g, '#0c1118', Math.round(cx - sh + 6), sr + 1, 3, 1);
      R(g, OUTW, Math.round(cx + sh - 10), sr, 5, 3);
      R(g, '#0c1118', Math.round(cx + sh - 9), sr + 1, 3, 1);
    });
    /* bow plate + capstan at the point */
    var bw = deckHalf(bow + 26);
    R(g, OUTW, Math.round(cx - bw), bow + 20 - y0, Math.round(bw * 2), 3);
    R(g, RAIL.b, Math.round(cx - bw) + 1, bow + 21 - y0, Math.round(bw * 2) - 2, 1);
    R(g, OUTW, cx - 8, bow + 24 - y0, 16, 7);
    R(g, BRASS.b, cx - 7, bow + 25 - y0, 14, 5);
    R(g, BRASS.h, cx - 5, bow + 26 - y0, 4, 1);
    R(g, BRASS.d, cx - 7, bow + 29 - y0, 14, 1);
    /* bowsprit, short in perspective, pointing away over the swell */
    for (var b = 0; b < 22; b++) {
      var bwid = Math.max(1, 4 - Math.floor(b / 7));
      R(g, OUTW, cx - (bwid >> 1) - 1, bow - b - y0, bwid + 2, 1);
      R(g, b % 5 === 0 ? WOOD.m : WOOD.b, cx - (bwid >> 1), bow - b - y0, bwid, 1);
    }
    R(g, '#59636b', cx - 3, bow - 16 - y0, 7, 2);
    line(g, cx + 1, bow - 21 - y0, cx + 22, bow + 2 - y0, '#3b2a1c', 1);
    line(g, cx - 1, bow - 21 - y0, cx - 22, bow + 2 - y0, '#3b2a1c', 1);
    return c;
  }

  function bakeBarrel() {
    return outlined(26, 30, OUTW, function (g) {
      var w = ramp('#8a5a30');
      R(g, w.d, 4, 2, 18, 26);
      R(g, w.b, 5, 3, 16, 24);
      R(g, w.m, 6, 4, 5, 22);
      R(g, w.h, 8, 5, 2, 18);
      dith(g, 6, 4, 15, 22, w.d, 4);
      R(g, '#4a4f57', 3, 6, 20, 3); R(g, '#6c757d', 3, 7, 20, 1);
      R(g, '#4a4f57', 3, 21, 20, 3); R(g, '#6c757d', 3, 22, 20, 1);
      R(g, w.d, 4, 2, 18, 2);
      R(g, w.m, 5, 3, 16, 1);
      PX(g, '#343a40', 12, 14);
      PX(g, '#343a40', 14, 16);
    });
  }

  function bakeLantern() {
    return outlined(16, 24, OUTW, function (g) {
      var b = ramp('#c9a227');
      R(g, '#3b2a1c', 7, 0, 2, 5);
      R(g, b.d, 2, 5, 12, 3);
      R(g, b.b, 3, 6, 10, 1);
      R(g, b.d, 3, 8, 10, 10);
      R(g, b.b, 4, 9, 8, 8);
      R(g, '#fff6d8', 6, 10, 4, 6);
      R(g, '#ffd166', 7, 11, 2, 4);
      R(g, b.m, 4, 12, 1, 4);
      R(g, b.d, 2, 18, 12, 2);
      R(g, b.b, 3, 19, 10, 1);
      PX(g, '#ffffff', 8, 12);
    });
  }

  function bakeRope() {
    return outlined(30, 22, OUTW, function (g) {
      var r = ramp('#b08d57');
      for (var i = 0; i < 4; i++) {
        ring(g, 15, 11, 11 - i * 2, 9 - i * 2, i % 2 ? r.b : r.d);
      }
      ring(g, 15, 11, 9, 8, r.m);
      dith(g, 6, 4, 18, 14, r.d, 5);
      R(g, r.h, 9, 4, 4, 1);
      R(g, r.d, 18, 14, 6, 2);
      R(g, r.b, 18, 13, 5, 1);
    });
  }

  /* ---------------- overhead sail + rigging ---------------- */
  function bakeSail(livery, spec) {
    var L = livery || { sail: '#fdf6e3', shade: '#d9cbb0', edge: '#b9a98c', trim: '#f4d58d' };
    var w = 544, h = 104, c = cv(w, h), g = gc(c);
    var sr = ramp(L.sail), sh = ramp(L.shade);
    /* billowing canvas: a narrow belly overhead, sky stays visible at both sides */
    var HGT = 62;
    function inset(t) { return Math.round(118 + Math.pow(t, 1.6) * 58 + Math.sin(t * 3.0) * 4); }
    for (var y = 0; y < HGT; y++) {
      var t = y / HGT;
      var x0 = inset(t), x1 = w - inset(t);
      /* underside of the canvas is in shadow: bright at the yard, dark at the hem */
      var tone = t < 0.14 ? sr.m : t < 0.5 ? mix(sr.b, sr.m, 0.25) : t < 0.86 ? mix(sr.b, sr.d, 0.22) : mix(sr.b, sr.d, 0.42);
      R(g, tone, x0, y, x1 - x0, 1);
      if (t > 0.42) dith(g, x0, y, x1 - x0, 1, sr.d, 3);
      if (t > 0.6 && y % 3 === 0) dith(g, x0 + 6, y, x1 - x0 - 12, 1, sr.m, 4);
      if (y % 7 === 0) dith(g, x0, y, x1 - x0, 1, sr.d, 8);
      if (y > 44) dith(g, x0, y, (x1 - x0) >> 1, 1, sh.d, 5);
      R(g, OUTW, x0, y, 1, 1);
      R(g, OUTW, x1 - 1, y, 1, 1);
      if (y === 0) R(g, OUTW, x0, y, x1 - x0, 1);
    }
    /* stitched panel seams */
    for (var s = 1; s < 6; s++) {
      for (var y2 = 4; y2 < HGT; y2++) {
        var t2 = y2 / HGT;
        var fx = inset(t2) + Math.round((w - inset(t2) * 2) * s / 6);
        PX(g, sr.d, fx, y2);
        if (y2 % 6 === 0) PX(g, sr.m, fx + 1, y2);
      }
    }
    /* reef band near the hem */
    var ry = HGT - 9;
    for (var y3 = ry; y3 < ry + 4; y3++) {
      var t3 = y3 / HGT, in3 = inset(t3);
      R(g, sh.b, in3, y3, w - in3 * 2, 1);
    }
    R(g, OUTW, inset(ry / HGT), ry, w - inset(ry / HGT) * 2, 1);
    /* trim stripe and notched hem */
    var hi = inset(1), hx0 = inset(0.97);
    R(g, L.trim, hx0, HGT - 5, w - hx0 * 2, 2);
    R(g, OUTW, hx0, HGT - 6, w - hx0 * 2, 1);
    for (var nx = hx0; nx < w - hx0 - 6; nx += 14) { g.clearRect(nx + 5, HGT - 3, 4, 4); g.clearRect(nx + 6, HGT - 4, 2, 1); R(g, OUTW, nx + 4, HGT - 3, 1, 3); R(g, OUTW, nx + 9, HGT - 3, 1, 3); }
    /* crew emblem stitched on the canvas */
    var em = spec && spec.emblem;
    if (em && em !== 'none') {
      var ex = w / 2, ey = 34;
      if (em === 'skull') {
        R(g, OUTW, ex - 11, ey - 9, 22, 18);
        R(g, '#fdf6e3', ex - 9, ey - 7, 18, 14);
        R(g, '#c9b99a', ex - 9, ey + 3, 18, 3);
        R(g, '#0a141b', ex - 6, ey - 2, 4, 4); R(g, '#0a141b', ex + 2, ey - 2, 4, 4);
        R(g, '#0a141b', ex - 2, ey + 4, 4, 2);
      } else if (em === 'cutlass') {
        line(g, ex - 12, ey + 10, ex + 12, ey - 10, '#dbe6ea', 3);
        line(g, ex - 12, ey - 10, ex + 12, ey + 10, '#dbe6ea', 3);
        line(g, ex - 12, ey + 10, ex + 12, ey - 10, '#8fa0a7', 1);
        R(g, L.trim, ex - 14, ey + 8, 5, 4);
        R(g, L.trim, ex + 10, ey + 8, 5, 4);
      } else if (em === 'kraken') {
        R(g, '#1f6f66', ex - 8, ey - 10, 16, 12);
        R(g, '#2a9d8f', ex - 7, ey - 9, 14, 10);
        R(g, '#52b788', ex - 10, ey + 2, 5, 8); R(g, '#52b788', ex + 5, ey + 2, 5, 8);
        R(g, '#52b788', ex - 2, ey + 2, 5, 10);
        R(g, '#0a141b', ex - 4, ey - 5, 2, 2); R(g, '#0a141b', ex + 2, ey - 5, 2, 2);
      } else if (window.Px && Px.EMB && Px.EMB[em]) {
        Px.EMB[em](g, ex, ey, L);
      } else if (em === 'sun') {
        disc(g, ex, ey, 10, L.trim);
        disc(g, ex, ey, 6, '#ffe07a');
        for (var a = 0; a < 8; a++) {
          var ang = a * Math.PI / 4;
          line(g, ex + Math.cos(ang) * 12, ey + Math.sin(ang) * 12, ex + Math.cos(ang) * 17, ey + Math.sin(ang) * 17, L.trim, 2);
        }
      }
    }
    /* yard timber across the top of the frame */
    R(g, OUTW, 0, 0, w, 2);
    R(g, '#5c3a21', 6, 2, w - 12, 6);
    R(g, '#8a5a30', 8, 3, w - 16, 3);
    R(g, '#3d2412', 6, 8, w - 12, 1);
    dith(g, 8, 3, w - 16, 3, '#c8935a', 4);
    for (var bb = 0; bb < 9; bb++) R(g, BRASS.d, 30 + bb * 60, 2, 3, 6);
    /* two rigging shrouds angling down to the deck cleats, plus buntlines */
    var rig = [[104, 196], [440, 348], [212, 240], [332, 304]];
    for (var k = 0; k < rig.length; k++) {
      line(g, rig[k][0], 9, rig[k][1], h, '#2b2118', 2);
      line(g, rig[k][0] + 1, 9, rig[k][1] + 1, h, '#6b5334', 1);
      for (var kk = 0; kk < 3; kk++) {
        PX(g, '#c9b99a', rig[k][0] + Math.round((rig[k][1] - rig[k][0]) * (kk / 3)), 9 + Math.round((h - 9) * (kk / 3)));
      }
    }
    return c;
  }

  /* ---------------- ship's wheel + binnacle ---------------- */
  function bakeWheel(angle) {
    var w = 64, h = 64;
    return outlined(w, h, OUTW, function (g) {
      var cx = 32, cy = 32;
      ring(g, cx, cy, 23, 18, RAIL.d);
      ring(g, cx, cy, 22, 18, RAIL.b);
      ring(g, cx, cy, 21, 20, RAIL.m);
      dith(g, cx - 22, cy - 22, 44, 44, RAIL.h, 3);
      for (var i = 0; i < 8; i++) {
        var a = angle + i * Math.PI / 4;
        var ex = cx + Math.cos(a) * 21, ey = cy + Math.sin(a) * 21;
        line(g, cx, cy, ex, ey, RAIL.b, 3);
        line(g, cx, cy, ex, ey, RAIL.m, 1);
        /* handle knob */
        var kx = cx + Math.cos(a) * 27, ky = cy + Math.sin(a) * 27;
        ring(g, Math.round(kx), Math.round(ky), 4, 2, RAIL.d);
        disc(g, Math.round(kx), Math.round(ky), 3, RAIL.m);
        PX(g, RAIL.h, Math.round(kx) - 1, Math.round(ky) - 1);
      }
      ring(g, cx, cy, 7, 4, BRASS.d);
      disc(g, cx, cy, 5, BRASS.b);
      disc(g, cx - 1, cy - 1, 3, BRASS.m);
      PX(g, '#fff6d8', cx - 1, cy - 1);
    });
  }

  function bakeBinnacle() {
    return outlined(30, 24, OUTW, function (g) {
      var b = ramp('#b08d57'), br = BRASS;
      R(g, '#3b2a1c', 3, 16, 24, 6);
      R(g, b.b, 2, 4, 26, 13);
      R(g, b.m, 3, 5, 10, 11);
      R(g, b.d, 4, 15, 22, 2);
      R(g, br.d, 4, 1, 22, 4);
      R(g, br.b, 5, 2, 20, 2);
      R(g, br.h, 7, 2, 4, 1);
      ring(g, 15, 10, 5, 2, br.d);
      disc(g, 15, 10, 4, '#dff6ff');
      disc(g, 15, 10, 3, '#8fd7e6');
      R(g, '#0a141b', 15, 7, 1, 3);
      PX(g, '#0a141b', 15, 10);
    });
  }

  /* ---------------- deck heroes ---------------- */
  var HERO = { captain: {}, mate: {} };

  function bakeDeckCaptain(cosmetics) {
    var key = cosmetics ? ((cosmetics.coat || '') + '|' + (cosmetics.hat || '') + '|' + (cosmetics.patch || '')) : 'base';
    if (HERO.captain[key]) return HERO.captain[key];
    var pal = piratePal(cosmetics);
    var frames = [];
    for (var f = 0; f < 4; f++) {
      frames.push(outlined(48, 64, OUTW, function (g) {
        /* seen from behind at the helm: cloak, coat back, tricorn */
        var coat = ramp(mix(pal.coat, '#e0655c', 0.18)), trim = ramp(pal.trim);
        var cloak = ramp(mix(pal.coat, '#1b2937', 0.55));
        var skin = ramp(pal.skin), hat = ramp(mix(pal.hat, '#7f9bb8', 0.36)), boot = ramp('#2b2118');
        var sway = [0, -1, 0, 1][f];
        var hx = 6 + sway * 2;
        /* cloak thrown over the shoulders, billowing in the wind */
        for (var y = 16; y < 52; y++) {
          var t = (y - 16) / 36;
          var spread = 10 + Math.round(t * 8);
          var off = Math.round(Math.sin(t * 2.2 + f * 1.1) * 2);
          R(g, cloak.d, hx + 24 - spread + off, y, spread * 2, 1);
          if (y % 4 === 0) dith(g, hx + 24 - spread + off, y, spread * 2, 1, cloak.b, 7);
          R(g, cloak.b, hx + 24 - spread + off, y, 2, 1);
        }
        R(g, OUTW, hx + 14, 51, 20, 2);
        /* boots planted wide on the deck */
        R(g, '#1b140d', 15, 54, 8, 10); R(g, boot.b, 16, 55, 6, 8);
        R(g, '#3a2c1e', 16, 56, 2, 5);
        R(g, '#1b140d', 26, 54, 8, 10); R(g, boot.b, 27, 55, 6, 8);
        R(g, '#3a2c1e', 27, 56, 2, 5);
        R(g, OUTW, 14, 62, 10, 2); R(g, OUTW, 25, 62, 10, 2);
        /* coat back: shoulders, waist, split tails */
        R(g, coat.d, 12 + sway, 22, 24, 26);
        R(g, coat.b, 13 + sway, 23, 22, 24);
        R(g, coat.m, 14 + sway, 23, 6, 22);
        R(g, coat.h, 15 + sway, 24, 2, 16);
        R(g, OUTW, 23 + sway, 24, 2, 22);
        dith(g, 16 + sway, 30, 20, 14, coat.d, 3);
        /* gold trim bands and belt */
        R(g, trim.d, 13 + sway, 27, 22, 2);
        R(g, trim.b, 14 + sway, 27, 20, 1);
        R(g, '#2b2118', 13 + sway, 37, 22, 4);
        R(g, trim.b, 21 + sway, 37, 6, 4);
        R(g, trim.h, 23 + sway, 38, 2, 2);
        R(g, trim.d, 13 + sway, 43, 22, 1);
        /* tails flap with the roll of the deck */
        var tl = [0, 2, 0, -2][f];
        R(g, coat.d, 12 + sway + tl, 47, 10, 8);
        R(g, coat.b, 13 + sway + tl, 47, 8, 6);
        R(g, coat.d, 26 + sway - tl, 47, 10, 8);
        R(g, coat.b, 27 + sway - tl, 47, 8, 6);
        R(g, trim.d, 13 + sway + tl, 53, 7, 1);
        R(g, trim.d, 27 + sway - tl, 53, 7, 1);
        /* arms out to the wheel spokes, cuffs and hands */
        R(g, coat.m, 8 + sway, 25, 6, 15);
        R(g, coat.m, 34 + sway, 25, 6, 15);
        R(g, coat.d, 8 + sway, 25, 2, 14);
        R(g, coat.d, 38 + sway, 25, 2, 14);
        R(g, trim.b, 8 + sway, 36, 6, 2);
        R(g, trim.b, 34 + sway, 36, 6, 2);
        R(g, skin.b, 9 + sway, 39, 5, 4);
        R(g, skin.d, 9 + sway, 42, 5, 1);
        R(g, skin.b, 34 + sway, 39, 5, 4);
        R(g, skin.d, 34 + sway, 42, 5, 1);
        /* hacked hair below the hat brim */
        R(g, '#2b1a10', 17 + sway, 16, 14, 6);
        R(g, '#4a3020', 18 + sway, 16, 10, 3);
        R(g, '#6b4a2e', 19 + sway, 16, 6, 1);
        R(g, skin.d, 19 + sway, 20, 10, 3);
        /* tricorn from behind: upturned brim, low crown, gold edge */
        R(g, OUTW, 10 + sway, 9, 28, 2);
        R(g, hat.d, 11 + sway, 10, 26, 5);
        R(g, hat.b, 12 + sway, 8, 24, 4);
        R(g, hat.m, 15 + sway, 5, 18, 4);
        R(g, hat.h, 20 + sway, 5, 6, 1);
        R(g, OUTW, 10 + sway, 14, 28, 1);
        R(g, trim.b, 11 + sway, 13, 26, 1);
        R(g, trim.h, 32 + sway, 13, 4, 1);
        R(g, trim.b, 23 + sway, 6, 3, 1);
        /* feather */
        R(g, '#e3d5b8', 35 + sway, 4, 2, 5);
        PX(g, '#fdf6e3', 35 + sway, 3);
        /* belt buckle glints between the coat tails */
        PX(g, trim.h, 22 + sway, 44);
      }));
    }
    HERO.captain[key] = frames;
    return frames;
  }

  function bakeDeckMate(cosmetics) {
    var key = cosmetics ? ((cosmetics.coat || '') + '|' + (cosmetics.hat || '') + '|' + (cosmetics.patch || '')) : 'base';
    if (HERO.mate[key]) return HERO.mate[key];
    var pal = piratePal(cosmetics);
    var frames = [];
    for (var f = 0; f < 4; f++) {
      frames.push(outlined(40, 60, OUTW, function (g) {
        /* leaning on the port rail with a concertina */
        var coat = ramp(pal.coat), trim = ramp(pal.trim), skin = ramp(pal.skin), hat = ramp(pal.hat);
        var boot = ramp(pal.boot || '#2b2118');
        var breath = [0, -1, 0, 1][f];
        R(g, boot.d, 12, 48, 6, 10); R(g, boot.b, 13, 48, 5, 8);
        R(g, boot.d, 21, 48, 6, 10); R(g, boot.b, 22, 48, 5, 8);
        R(g, OUTW, 11, 57, 8, 2); R(g, OUTW, 20, 57, 8, 2);
        /* legs braced, thigh angled to the rail */
        R(g, coat.d, 10, 34 + breath, 17, 15);
        R(g, coat.b, 11, 35 + breath, 15, 13);
        R(g, coat.m, 12, 35 + breath, 4, 12);
        R(g, trim.b, 11, 38 + breath, 15, 1);
        R(g, '#2b2118', 11, 43 + breath, 16, 2);
        /* torso leaning left */
        R(g, coat.d, 9, 20 + breath, 18, 15);
        R(g, coat.b, 10, 21 + breath, 16, 13);
        R(g, trim.b, 16, 22 + breath, 2, 11);
        for (var b = 0; b < 3; b++) PX(g, trim.m, 12, 25 + b * 4 + breath);
        /* arms forward holding the instrument */
        R(g, coat.m, 25, 24 + breath, 7, 4);
        R(g, coat.m, 28, 30 + breath, 7, 4);
        R(g, skin.b, 33, 27 + breath, 3, 3);
        R(g, skin.b, 33, 32 + breath, 3, 3);
        /* head + tricorn in profile */
        R(g, skin.d, 13, 12 + breath, 10, 10);
        R(g, skin.b, 14, 13 + breath, 9, 8);
        R(g, skin.m, 15, 14 + breath, 4, 3);
        R(g, '#3a2318', 12, 11 + breath, 8, 5);
        R(g, '#0a141b', 20, 16 + breath, 2, 2);
        R(g, pal.patch || '#1b1b1b', 19, 15 + breath, 4, 2);
        R(g, '#2b1d14', 17, 19 + breath, 6, 2);
        R(g, OUTW, 10, 8 + breath, 18, 2);
        R(g, hat.d, 10, 5 + breath, 18, 4);
        R(g, hat.b, 12, 3 + breath, 14, 3);
        R(g, hat.m, 14, 2 + breath, 9, 2);
        R(g, trim.b, 11, 8 + breath, 16, 1);
        PX(g, trim.h, 22, 6 + breath);
        /* concertina between the hands */
        var cr = ramp('#e3d5b8');
        R(g, '#3b2a1c', 27, 28 + breath, 12, 10);
        R(g, cr.b, 28, 29 + breath, 10, 8);
        R(g, cr.m, 29, 30 + breath, 8, 3);
        R(g, cr.d, 33, 29 + breath, 1, 8);
        for (var k = 0; k < 4; k++) PX(g, '#8a7a5c', 30 + k, 33 + breath);
        R(g, BRASS.d, 27, 29 + breath, 1, 8); R(g, BRASS.d, 38, 29 + breath, 1, 8);
      }));
    }
    HERO.mate[key] = frames;
    return frames;
  }

  function piratePal(c) {
    c = c || {};
    return {
      coat: c.coat || '#a4161a', hat: c.hat || '#1b263b', trim: '#f9c74f',
      skin: c.skin || '#f1c9a5', boot: '#2b2118', patch: c.patch || '#1b1b1b'
    };
  }

  /* ---------------- sea monsters ---------------- */
  var MEG = [], SKELLY = null, TENT = [];

  function bakeMeg(pose) {
    /* 96x64 scarred slate-blue shark, snout left, waterline at y=46 */
    return outlined(96, 64, OUT, function (g) {
      var blue = ramp('#4f7382'), belly = ramp('#e6eef0'), fin = ramp('#3a5461');
      var scar = '#e0d9c2';
      /* back line and belly line of the body */
      function body(topFn, botFn, x0, x1) {
        for (var x = x0; x < x1; x++) {
          var t = (x - x0) / (x1 - x0);
          var top = Math.round(topFn(t, x));
          var bot = Math.round(botFn(t, x));
          var h = Math.max(2, bot - top);
          R(g, blue.d, x, top, 1, h);
          R(g, blue.b, x, top + 2, 1, Math.max(1, h - 4));
          R(g, blue.m, x, top + 3, 1, Math.max(1, Math.round(h * 0.3)));
          R(g, belly.b, x, bot - 5, 1, 3);
          R(g, belly.m, x, bot - 3, 1, 2);
          if (x % 9 === 0) PX(g, blue.h, x, top + 3);
          if (x % 14 === 0) dith(g, x, top + 6, 1, h - 12 > 0 ? h - 12 : 1, blue.d, 6);
        }
      }
      function tail() {
        poly(g, [[76, 34], [93, 12], [90, 30], [86, 36]], fin.b);
        poly(g, [[76, 36], [91, 55], [86, 40]], fin.d);
        poly(g, [[79, 34], [90, 20], [87, 34]], fin.m);
        line(g, 79, 34, 90, 20, fin.h, 1);
      }
      function dorsal(x, y) {
        poly(g, [[x, y], [x + 12, y - 22], [x + 22, y - 1]], fin.b);
        poly(g, [[x + 4, y - 2], [x + 12, y - 18], [x + 18, y - 2]], fin.m);
        line(g, x + 3, y - 2, x + 12, y - 19, fin.d, 1);
      }
      function pectoral(x, y) {
        poly(g, [[x, y], [x + 20, y + 10], [x + 4, y + 12]], fin.b);
        poly(g, [[x + 2, y + 1], [x + 16, y + 8], [x + 4, y + 9]], fin.m);
      }
      function gills(x, y) {
        for (var i = 0; i < 5; i++) line(g, x + i * 3, y - 8, x + i * 3 - 1, y + 8, blue.d, 1);
      }
      function eye(x, y, hot) {
        R(g, OUT, x - 1, y - 1, 6, 5);
        R(g, hot ? '#ffb347' : '#c9d6da', x, y, 4, 3);
        R(g, hot ? '#ff3b30' : '#141824', x + 1, y + 1, 2, 2);
        PX(g, '#ffffff', x + 1, y);
      }
      function scars(n) {
        for (var s = 0; s < n; s++) {
          var sx = 34 + s * 9, sy = 20 + (s % 3) * 6;
          line(g, sx, sy, sx + 5, sy + 5, scar, 1);
          line(g, sx + 5, sy, sx, sy + 6, scar, 1);
        }
      }
      if (pose === 'swim') {
        /* the arched back and the fin are all that break the surface */
        body(function (t) { return 36 - Math.sin(t * Math.PI) * 14 - t * 3; },
          function (t) { return 49 - Math.sin(t * Math.PI) * 6; }, 10, 80);
        /* snout, eye and gill slits */
        poly(g, [[2, 38], [12, 34], [12, 44], [4, 44]], blue.b);
        poly(g, [[4, 37], [11, 35], [11, 40], [5, 41]], blue.m);
        R(g, OUT, 6, 40, 5, 3);
        R(g, '#c9d6da', 7, 40, 3, 2);
        PX(g, '#141824', 8, 41);
        gills(26, 40);
        dorsal(34, 24);
        tail();
        scars(3);
        /* surface foam hugging the body, never a flat grid */
        for (var fx = 12; fx < 78; fx += 5) {
          var fh = Math.round(47 - Math.sin(((fx - 10) / 70) * Math.PI) * 6);
          R(g, '#eafcff', fx, fh, 3 + (fx % 3), 1);
          if (fx % 4 === 0) PX(g, '#ffffff', fx + 1, fh - 1);
          dith(g, fx, fh + 1, 4, 3, '#9fd8e6', 4);
        }
        dith(g, 6, 51, 84, 4, '#7fc4d8', 3);
      } else if (pose === 'charge') {
        /* breaching with jaws wide, teeth bared */
        body(function (t) { return 16 + t * 12; }, function (t) { return 44 - t * 4; }, 30, 80);
        tail(); dorsal(56, 20); pectoral(30, 34);
        gills(40, 30);
        scars(4);
        /* head with open jaws */
        poly(g, [[2, 18], [30, 14], [32, 26], [8, 26]], blue.b);
        poly(g, [[4, 20], [26, 17], [28, 23], [8, 23]], blue.m);
        poly(g, [[4, 34], [32, 28], [32, 40], [10, 42]], belly.b);
        poly(g, [[6, 36], [30, 31], [30, 37], [10, 39]], belly.m);
        /* throat + gullet */
        R(g, '#5a1018', 8, 26, 24, 8);
        R(g, '#7a1f1f', 10, 27, 20, 4);
        R(g, '#2b0a10', 12, 29, 16, 2);
        for (var tth = 0; tth < 8; tth++) {
          poly(g, [[8 + tth * 3, 25], [10 + tth * 3, 31], [12 + tth * 3, 25]], '#fdf6e3');
          poly(g, [[8 + tth * 3, 35], [10 + tth * 3, 29], [12 + tth * 3, 35]], '#e3eaec');
        }
        eye(14, 20, true);
        /* spray thrown up by the breach */
        for (var sp = 0; sp < 10; sp++) {
          var sx2 = 4 + sp * 9, sy2 = 8 + (sp % 3) * 4;
          R(g, '#eafcff', sx2, sy2, 2, 2);
          PX(g, '#ffffff', sx2 + 1, sy2 - 1);
        }
      } else {
        /* stunned: belly up, spirals over the eye */
        body(function () { return 30; }, function () { return 48; }, 10, 84);
        for (var x3 = 10; x3 < 84; x3++) {
          R(g, belly.b, x3, 30 + Math.round(Math.sin(x3 * 0.3) * 2), 1, 12);
          R(g, belly.m, x3, 32 + Math.round(Math.sin(x3 * 0.3) * 2), 1, 6);
        }
        R(g, OUT, 24, 32, 6, 5); R(g, '#adb5bd', 25, 33, 4, 3);
        for (var sp2 = 0; sp2 < 3; sp2++) {
          var qx = 42 + sp2 * 10, qy = 14 + sp2 * 3;
          line(g, qx, qy, qx + 4, qy - 4, '#ffd166', 1);
          line(g, qx + 4, qy - 4, qx + 8, qy, '#ffd166', 1);
        }
        tail();
        checker(g, 4, 46, 88, 2, '#eafcff', 1);
        dith(g, 2, 48, 92, 5, '#9fd8e6', 5);
      }
    });
  }

  function bakeSkellySloop() {
    return outlined(160, 124, OUT, function (g) {
      var dark = ramp('#243038'), sail = ramp('#2f4d43'), sail2 = '#0f1a18';
      var bone = ramp('#d6dde0'), curse = ramp('#6ab04c');
      /* hull, high stern, tapering bow */
      for (var y = 70; y < 108; y++) {
        var t = (y - 70) / 38;
        var x0 = Math.round(16 + t * 8), x1 = Math.round(148 - t * 20);
        R(g, dark.d, x0, y, x1 - x0, 1);
        R(g, dark.b, x0 + 1, y, x1 - x0 - 2, 1);
        if (y < 76) R(g, dark.m, x0 + 2, y, x1 - x0 - 4, 1);
        if (y === 96) R(g, '#59636b', x0 + 1, y, x1 - x0 - 2, 1);
      }
      /* deck rim + gun port row */
      R(g, '#101a20', 18, 68, 124, 4);
      R(g, dark.m, 20, 68, 120, 1);
      for (var p = 0; p < 6; p++) {
        R(g, '#0a0f14', 30 + p * 18, 88, 8, 7);
        R(g, '#ff9e00', 38 + p * 18, 90, 2, 3);
      }
      /* skeletal ribcage bowsprit */
      for (var rb = 0; rb < 5; rb++) {
        var ry = 64 - rb * 7, rw = 12 - rb;
        R(g, bone.d, 132 + rb * 4, ry, 2, 8);
        R(g, bone.b, 128 + rb * 4, ry + 1, 8, 2);
        R(g, bone.m, 129 + rb * 4, ry + 1, 3, 1);
      }
      R(g, bone.d, 126, 62, 4, 10);
      R(g, bone.b, 127, 63, 2, 8);
      /* skull figurehead */
      R(g, OUT, 136, 76, 14, 12);
      R(g, bone.b, 138, 78, 10, 8);
      R(g, bone.m, 139, 78, 6, 3);
      R(g, '#0a141b', 140, 81, 2, 3); R(g, '#0a141b', 145, 81, 2, 3);
      R(g, '#0a141b', 142, 86, 4, 1);
      /* tattered black-emerald sails: two masts, ragged hems, rotted holes */
      function tatter(x, y, w2, h2, emerald) {
        var sr = ramp(emerald ? '#3a7d5e' : '#39434c');
        for (var col = 0; col < w2; col++) {
          /* each column of canvas is torn to a different length */
          var bite = (col % 7 === 3) ? 7 : (col % 5 === 2 ? 3 : 0);
          var lean = Math.round(col * 0.12);
          var top = y + lean;
          var len = h2 - bite - (col % 4 === 0 ? 2 : 0);
          R(g, sr.d, x + col, top, 1, len);
          R(g, sr.b, x + col, top + 1, 1, Math.max(1, len - 2));
          if (col % 6 === 0) dith(g, x + col, top + 2, 1, len - 4, sr.m, 7);
        }
        /* frayed hem threads */
        for (var f = 0; f < w2; f += 4) {
          R(g, sr.d, x + f, y + lean0(f) + h2 - 6, 1, 3);
        }
        /* rot holes */
        R(g, sail2, x + Math.round(w2 * 0.42), y + Math.round(h2 * 0.5), 4, 4);
        R(g, sail2, x + Math.round(w2 * 0.62), y + Math.round(h2 * 0.2), 3, 5);
        R(g, sail2, x + Math.round(w2 * 0.2), y + Math.round(h2 * 0.68), 3, 3);
        /* mast + slanted yard */
        R(g, '#1b140d', x + (w2 >> 1), y - 8, 3, h2 + 14);
        R(g, '#5c3a21', x + (w2 >> 1), y - 6, 2, h2 + 10);
        R(g, '#1b140d', x - 4, y - 8, w2 + 8, 4);
        R(g, '#6b4226', x - 2, y - 7, w2 + 4, 2);
      }
      function lean0(col) { return Math.round(col * 0.12); }
      tatter(44, 14, 44, 54, false);
      tatter(92, 30, 36, 40, true);
      /* bone ribs showing through the hull planking */
      for (var rib = 0; rib < 7; rib++) {
        var rx = 26 + rib * 17;
        R(g, bone.d, rx, 74, 3, 22);
        R(g, bone.b, rx + 1, 75, 1, 20);
        PX(g, '#fdf6e3', rx + 1, 78);
      }
      R(g, bone.d, 20, 94, 128, 2);
      R(g, bone.b, 21, 94, 126, 1);
      /* green curse lanterns on the rails */
      [[24, 60], [138, 60], [82, 56]].forEach(function (lp) {
        R(g, '#1b2937', lp[0] - 1, lp[1], 4, 6);
        R(g, curse.b, lp[0], lp[1] + 1, 2, 4);
        dith(g, lp[0] - 4, lp[1] - 3, 10, 12, '#8ce07a', 4);
        PX(g, '#dfffd0', lp[0], lp[1] + 1);
      });
      /* curse glow spill on the water */
      checker(g, 10, 108, 140, 2, '#5a8f4c', 0);
      dith(g, 6, 110, 148, 6, '#2f4d43', 5);
    });
  }

  function bakeTentacle(seg, variant) {
    var w = 48, h = 146;
    return outlined(w, h, OUT, function (g) {
      var purple = ramp(variant ? '#8b2f52' : '#5f3d80');
      var suck = ramp('#e8d5c4');
      var body = purple;
      var cx = 24;
      for (var y = 0; y < h; y++) {
        var t = y / h;
        /* thick at the sea, tapering to a hooked tip that curls */
        var ww = Math.round(5 + Math.pow(t, 0.75) * 17);
        var off = Math.round(Math.sin(t * 5.2 + seg * 1.7) * (3 + t * 6));
        R(g, body.d, cx - ww + off, y, ww * 2, 1);
        R(g, body.b, cx - ww + 2 + off, y, ww * 2 - 4, 1);
        R(g, body.m, cx - ww + 3 + off, y, Math.max(1, ww - 2), 1);
        R(g, body.h, cx - ww + 3 + off, y, 3, 1);
        /* segmented rings */
        if (y % 16 === 0) {
          R(g, body.d, cx - ww + off, y, ww * 2, 2);
          R(g, body.b, cx - ww + 2 + off, y, ww * 2 - 4, 1);
        }
        /* double row of pale suckers down the inner face */
        if (y % 9 === 4 && y > 18 && ww > 6) {
          disc(g, cx + 2 + off, y, 3, suck.d);
          disc(g, cx + 2 + off, y, 2, suck.b);
          PX(g, '#fff6d8', cx + 1 + off, y - 1);
          if (ww > 13) {
            disc(g, cx - 7 + off, y + 4, 2, suck.d);
            PX(g, suck.b, cx - 7 + off, y + 4);
          }
        }
      }
      /* hooked tip with a claw and a rim of small suckers */
      poly(g, [[cx - 4, 4], [cx + 1, 0], [cx + 6, 3], [cx + 3, 10]], body.b);
      poly(g, [[cx + 1, 1], [cx + 5, 3], [cx + 2, 7]], body.m);
      disc(g, cx + 1, 8, 2, suck.d);
      PX(g, suck.b, cx + 1, 8);
    });
  }

  /* the kraken head: a rounded mass with brow ridges, slit eyes and a beak */
  function bakeKrakenHead() {
    return outlined(136, 92, OUT, function (g) {
      var p = ramp('#5f3d80'), dark = ramp('#3a2350'), suck = ramp('#e8d5c4');
      var cy = 40;
      for (var y = 2; y < 74; y++) {
        var t = (y - cy) / 40;
        var half = Math.round(56 * Math.sqrt(Math.max(0, 1 - t * t)));
        if (half < 2) continue;
        R(g, p.d, 68 - half, y, half * 2, 1);
        R(g, p.b, 68 - half + 2, y, half * 2 - 4, 1);
        R(g, p.m, 68 - half + 4, y, Math.max(1, half - 6), 1);
        if (y % 7 === 0) dith(g, 68 - half + 3, y, half * 2 - 6, 1, p.h, 6);
        if (y % 11 === 0) dith(g, 68 - half + 6, y, half * 2 - 12, 1, p.d, 7);
      }
      /* mantle ridges */
      for (var r = 0; r < 4; r++) {
        var ry = 14 + r * 12;
        PX(g, p.h, 68 - 40 + r * 18, ry);
        PX(g, p.m, 68 + 6 + r * 14, ry + 2);
      }
      /* brow ridges over the eyes */
      for (var b = 0; b < 2; b++) {
        var ex = b ? 92 : 44;
        R(g, dark.d, ex - 16, 26, 34, 4);
        R(g, dark.b, ex - 15, 27, 32, 2);
        /* socket */
        R(g, OUT, ex - 13, 32, 26, 16);
        R(g, '#2b1738', ex - 12, 33, 24, 14);
        R(g, '#ffb347', ex - 10, 35, 20, 10);
        R(g, '#ffe07a', ex - 8, 36, 16, 5);
        R(g, '#141824', ex - 2, 35, 4, 11);
        R(g, '#ffffff', ex - 8, 36, 3, 2);
      }
      /* beak and maw */
      R(g, OUT, 56, 56, 24, 18);
      R(g, '#2b1738', 58, 57, 20, 16);
      poly(g, [[62, 58], [74, 62], [76, 74], [60, 70]], '#0d0a14');
      poly(g, [[62, 58], [70, 60], [66, 66]], '#4a4f57');
      for (var tth = 0; tth < 4; tth++) {
        poly(g, [[60 + tth * 5, 60], [62 + tth * 5, 66], [64 + tth * 5, 60]], '#e3eaec');
      }
      /* small suckers at the waterline */
      [[26, 74], [104, 72], [66, 78]].forEach(function (s) {
        disc(g, s[0], s[1], 3, suck.b);
        PX(g, suck.d, s[0], s[1]);
      });
      /* foam where the head breaks the surface */
      for (var fx = 8; fx < 128; fx += 4) {
        R(g, '#eafcff', fx, 76 + (fx % 3), 3, 1);
        dith(g, fx, 78, 4, 3, '#9fd8e6', 5);
      }
    });
  }

  /* ---------------- cannon + reticle ---------------- */
  function bakeCannon() {
    return outlined(96, 56, OUT, function (g) {
      var iron = ramp('#4a4f57'), wood = ramp('#6b4226'), br = BRASS;
      /* carriage */
      R(g, wood.d, 14, 34, 62, 12);
      R(g, wood.b, 15, 35, 60, 10);
      for (var p = 0; p < 6; p++) dith(g, 16 + p * 10, 36, 9, 8, wood.d, 4);
      R(g, wood.m, 15, 35, 60, 1);
      /* wheels */
      [[24, 47], [64, 47]].forEach(function (wp) {
        ring(g, wp[0], wp[1], 8, 4, wood.d);
        disc(g, wp[0], wp[1], 4, iron.b);
        PX(g, br.b, wp[0], wp[1]);
      });
      /* barrel, tapering to the muzzle */
      for (var x = 10; x < 84; x++) {
        var t = x / 84;
        var thick = Math.round(15 - t * 7);
        var top = 20 - (thick >> 1);
        R(g, iron.d, x, top, 1, thick);
        R(g, iron.b, x, top + 2, 1, thick - 4);
        R(g, iron.m, x, top + 3, 1, 2);
      }
      /* reinforcing rings */
      [20, 44, 68].forEach(function (rx) {
        var t = rx / 84, thick = Math.round(15 - t * 7);
        var top = 20 - (thick >> 1);
        R(g, '#59636b', rx, top - 1, 3, thick + 2);
        R(g, iron.d, rx, top + thick, 3, 1);
      });
      /* muzzle mouth + bore */
      R(g, '#2b3036', 82, 13, 6, 14);
      R(g, '#0a0f14', 85, 15, 4, 10);
      R(g, br.b, 82, 13, 2, 14);
      /* cascabel + vent */
      R(g, br.d, 8, 16, 4, 8);
      R(g, br.b, 9, 17, 2, 6);
      R(g, '#2b2118', 40, 11, 3, 4);
    });
  }

  function bakeReticle() {
    var c = cv(31, 31), g = gc(c);
    var col = '#e8fbff', sh = '#1b2937';
    R(g, sh, 0, 14, 31, 3); R(g, sh, 14, 0, 3, 31);
    R(g, col, 0, 15, 10, 1); R(g, col, 21, 15, 10, 1);
    R(g, col, 15, 0, 1, 10); R(g, col, 15, 21, 1, 10);
    ring(g, 15, 15, 6, 4, sh);
    ring(g, 15, 15, 5, 4, col);
    PX(g, '#f9c74f', 15, 15);
    [[0, 15], [30, 15], [15, 0], [15, 30]].forEach(function (p) { PX(g, '#f9c74f', p[0], p[1]); });
    return c;
  }

  /* ---------------- init ---------------- */
  function init() {
    B.sky.clear = bakeSky('clear');
    B.sky.storm = bakeSky('storm');
    B.sky.roar = bakeSky('roar');
    B.cloud = [bakeCloud(11, 74, 30), bakeCloud(23, 54, 24), bakeCloud(37, 96, 34), bakeCloud(59, 40, 20)];
    B.sun.clear = bakeSun('clear');
    B.sun.storm = bakeSun('storm');
    B.sun.roar = bakeSun('roar');
    B.isle = [bakeIsle(5, 'palm'), bakeIsle(17, 'fort'), bakeIsle(29, 'spire')];
    for (var s = 0; s < 4; s++) B.crest[s] = [bakeCrest(s, 0), bakeCrest(s, 1), bakeCrest(s, 2), bakeCrest(s, 3)];
    DECK.img = bakeDeck();
    B.barrel = bakeBarrel();
    B.lantern = bakeLantern();
    B.rope = bakeRope();
    B.wheel = [bakeWheel(0), bakeWheel(0.12), bakeWheel(0), bakeWheel(-0.12)];
    B.binnacle = bakeBinnacle();
    B.cannon = bakeCannon();
    B.reticle = bakeReticle();
    MEG = [bakeMeg('swim'), bakeMeg('charge'), bakeMeg('stunned')];
    SKELLY = bakeSkellySloop();
    for (var t2 = 0; t2 < 3; t2++) TENT.push([bakeTentacle(t2, 0), bakeTentacle(t2, 1)]);
    B.meg = MEG; B.skelly = SKELLY; B.tent = TENT; B.khead = bakeKrakenHead();
    B.isle0 = B.isle[0]; B.isle1 = B.isle[1]; B.isle2 = B.isle[2];
    B.sunc = B.sun.clear;
    B.ready = true;
  }

  /* ---------------- scene layers ---------------- */
  function sky(ctx, t, weather, cam) {
    var w = B.sky[weather] || B.sky.clear;
    ctx.drawImage(w, -32 + (cam || 0) * 0.3, 0);
    /* clouds, crisp pixel cumulus at three depths */
    for (var i = 0; i < 4; i++) {
      var spr = B.cloud[i];
      var speed = 3 + i * 2.2;
      var span = W + 160;
      var x = ((i * 137 + t * speed) % span) - 80;
      var y = 8 + i * 18 + (i % 2) * 4;
      ctx.drawImage(spr, Math.round(x + (cam || 0) * (0.2 + i * 0.1)), Math.round(y));
    }
    var sun = B.sun[weather] || B.sun.clear;
    ctx.drawImage(sun, 74 + Math.round((cam || 0) * 0.15), 24 + Math.round(Math.sin(t * 0.4) * 1));
    if (weather === 'storm') {
      /* driving pixel rain */
      for (var r = 0; r < 46; r++) {
        var rx = ((r * 53 + t * 240) % (W + 40)) - 20;
        var ry = ((r * 29 + t * 420) % (HORIZON + 40));
        ctx.fillStyle = r % 3 ? 'rgba(190,220,235,.55)' : 'rgba(230,245,255,.8)';
        ctx.fillRect(Math.round(rx), Math.round(ry), 1, 4 + (r % 3));
      }
      if (Math.sin(t * 1.7) > 0.985) {
        ctx.fillStyle = 'rgba(220,240,255,.55)';
        ctx.fillRect(0, 0, W, HORIZON);
      }
    } else if (weather === 'roar') {
      for (var e = 0; e < 26; e++) {
        var ex = ((e * 71 + t * 30) % W);
        var ey = HORIZON - ((e * 37 + t * 46) % 108);
        ctx.fillStyle = e % 3 ? 'rgba(255,150,60,.65)' : 'rgba(255,220,120,.85)';
        ctx.fillRect(Math.round(ex), Math.round(ey), 1, 2);
      }
      for (var a = 0; a < 3; a++) {
        var ax = ((a * 190 + t * 12) % (W + 80)) - 40;
        dithOnMain(ctx, ax, 40 + a * 22, 90, 12, '#3a1c1e', 5);
      }
    }
  }

  function dithOnMain(ctx, x, y, w, h, col, level) {
    ctx.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) {
        if (BAYER[(y + j) & 3][(x + i) & 3] < level) ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  }

  function oceanBands(ctx, weather, cam) {
    var cols = SEA[weather] || SEA.clear;
    var rows = [118, 126, 136, 148, 162, 180, 204, 236, 276, 320];
    for (var i = 0; i < rows.length - 1; i++) {
      var y0 = rows[i], y1 = rows[i + 1];
      var ci = Math.min(3, Math.floor(i / 2));
      ctx.fillStyle = cols[ci];
      ctx.fillRect(0, y0, W, y1 - y0);
      /* 2px checkerboard between depth bands, never a smooth blend */
      checkerMain(ctx, 0, y1 - 2, W, 2, cols[Math.min(3, ci + 1)], i & 1);
      if (i > 4) dithOnMain(ctx, 0, y0 + 3, W, 4, cols[Math.min(3, ci + 1)], 3);
    }
    /* broken sun shimmer, narrow and fading at the horizon */
    var sx = 100 + Math.round((cam || 0) * 0.15);
    for (var y = 120; y < 236; y += 3) {
      var wid = 2 + ((y - 120) >> 5) * 2;
      var off = Math.round(Math.sin(y * 0.9) * 2);
      dithOnMain(ctx, sx - wid + off, y, wid * 2, 1, '#ffe9a8', 3);
      if ((y >> 2) % 3 === 0) dithOnMain(ctx, sx - wid - 8 + off, y, 6, 1, '#fff6d8', 2);
    }
  }
  function glowPool(ctx, cx, cy, rx, ry, col, level) {
    ctx.fillStyle = col;
    for (var y = -ry; y <= ry; y++) {
      for (var x = -rx; x <= rx; x++) {
        var d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (d > 1) continue;
        if (BAYER[(cy + y) & 3][(cx + x) & 3] < level * (1 - d * 0.6)) {
          ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
        }
      }
    }
  }

  function checkerMain(ctx, x, y, w, h, col, ph) {
    ctx.fillStyle = col;
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) ctx.fillRect(x + i, y + j, 1, 1);
    }
  }

  function crests(ctx, t, cam, speed) {
    var rows = [
      { y: 119, size: 0, spd: 4, gap: 22 },
      { y: 124, size: 0, spd: 7, gap: 30 },
      { y: 131, size: 1, spd: 11, gap: 40 },
      { y: 141, size: 1, spd: 16, gap: 52 },
      { y: 154, size: 2, spd: 24, gap: 68 },
      { y: 172, size: 2, spd: 33, gap: 88 },
      { y: 196, size: 3, spd: 46, gap: 116 },
      { y: 232, size: 3, spd: 62, gap: 150 },
      { y: 276, size: 3, spd: 84, gap: 190 }
    ];
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r], spr = B.crest[row.size];
      var span = W + 240;
      var shift = (t * row.spd + r * 37) % row.gap;
      for (var x = -120 + shift; x < span; x += row.gap) {
        var f = ((Math.floor(t * 4 + (x | 0) * 0.07 + r) % 4) + 4) % 4;
        ctx.drawImage(spr[f] || spr[0], Math.round(x + (cam || 0) * (0.25 + r * 0.06)), row.y);
        if (row.size >= 2) {
          ctx.fillStyle = 'rgba(190,240,250,.30)';
          ctx.fillRect(Math.round(x + 6), row.y + row.size * 2, 14 + row.size * 2, 1);
        }
      }
    }
  }

  function landmarks(ctx, t, cam) {
    var drift = (t * 3.2) % 1400;
    var base = HORIZON + 2 - 84;
    ctx.drawImage(B.isle[0], Math.round(20 - drift + (cam || 0) * 0.4), base + 20);
    ctx.drawImage(B.isle[1], Math.round(470 - (drift * 0.6) % 900 + (cam || 0) * 0.5), base + 26);
    ctx.drawImage(B.isle[2], Math.round(300 - (drift * 0.35) % 1200 + (cam || 0) * 0.6), base + 32);
    /* a passing crewmate sloop with coloured sails */
    drawFarSloop(ctx, Math.round(((t * 6) % 900) - 220), HORIZON - 16, '#a4161a', '#f4d58d');
    drawFarSloop(ctx, Math.round(560 - ((t * 4) % 1100)), HORIZON - 12, '#2a9d8f', '#caf0f8');
    /* waterline foam where sea meets sky */
    checkerMain(ctx, 0, HORIZON - 2, W, 2, '#c9eef7', 0);
    dithOnMain(ctx, 0, HORIZON, W, 3, '#e8fbff', 5);
  }

  function drawFarSloop(ctx, x, y, sail, trim) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#141824';
    ctx.fillRect(x - 1, y - 1, 34, 9);
    ctx.fillStyle = '#3b2a1c';
    ctx.fillRect(x, y, 32, 7);
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(x + 1, y + 1, 30, 4);
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(x + 1, y, 30, 1);
    /* mast + twin sails */
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(x + 10, y - 16, 2, 17);
    ctx.fillRect(x + 21, y - 12, 2, 13);
    ctx.fillStyle = '#141824';
    ctx.fillRect(x + 6, y - 17, 11, 13);
    ctx.fillRect(x + 18, y - 13, 10, 10);
    ctx.fillStyle = sail;
    ctx.fillRect(x + 7, y - 16, 9, 11);
    ctx.fillRect(x + 19, y - 12, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillRect(x + 8, y - 15, 2, 9);
    ctx.fillStyle = trim;
    ctx.fillRect(x, y + 3, 32, 1);
    ctx.fillStyle = '#caf0f8';
    ctx.fillRect(x - 4, y + 7, 8, 1);
  }

  function deck(ctx, t, cam, livery, spec, opts) {
    var img = DECK.img;
    opts = opts || {};
    ctx.drawImage(img, Math.round(-32 + (cam || 0)), DECK.y0);
    /* rope coils + barrels inside the bulwarks, sized to the deck at that row */
    ctx.drawImage(B.rope, Math.round(196 + (cam || 0)), 258);
    ctx.drawImage(B.rope, Math.round(280 + (cam || 0)), 264);
    if (!opts.noBarrels) {
      ctx.drawImage(B.barrel, Math.round(150 + (cam || 0)), 252 + Math.round(Math.sin(t * 1.4) * 1));
      ctx.drawImage(B.barrel, Math.round(316 + (cam || 0)), 256 + Math.round(Math.sin(t * 1.4 + 1) * 1));
    }
    /* deck lanterns on the rails + small dithered warm pools on the planks */
          var l0 = opts.noBarrels ? 150 : 176, l1 = opts.noBarrels ? 330 : 306;
      var lanterns = [[l0, 246], [l1, 242]];
    for (var i = 0; i < lanterns.length; i++) {
      var lx = lanterns[i][0] + (cam || 0), ly = lanterns[i][1];
      var flick = Math.sin(t * 6 + i * 2) > 0 ? 1 : 0;
      ctx.fillStyle = '#1f140d';
      ctx.fillRect(Math.round(lx + 6), Math.round(ly + 18), 4, 40);
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(Math.round(lx + 7), Math.round(ly + 18), 2, 38);
      /* glow pool, ordered dither shaped into an oval on the planks */
      glowPool(ctx, lx + 8, ly + 46, 26, 9, '#ffbe5a', 5);
      glowPool(ctx, lx + 8, ly + 45, 15, 6, '#ffd166', 6);
      ctx.drawImage(B.lantern, Math.round(lx) + flick, Math.round(ly) + flick);
    }
    /* bow spray: foam thrown off the stem as the sloop cuts the swell */
    for (var p = 0; p < 12; p++) {
      var pt = (t * 1.6 + p * 0.27) % 1;
      var px = 240 + Math.round(Math.sin(p * 2.1 + t * 2) * (14 + pt * 46)) + (cam || 0);
      var py = 198 - Math.round(pt * 18) + Math.round(Math.sin(p) * 3);
      ctx.fillStyle = pt > 0.6 ? 'rgba(232,251,255,.45)' : '#e8fbff';
      ctx.fillRect(px, py, 1 + (p % 2), 1 + (p % 2));
    }
  }

  function sail(ctx, t, livery, spec, cam, o) {
    var img = B.sailCache;
    if (!img || B.sailKey !== sailKey(livery, spec)) {
      img = bakeSail(livery, spec);
      B.sailCache = img; B.sailKey = sailKey(livery, spec);
    }
    var bob = Math.round(Math.sin(t * 1.3) * 2);
    if (window.Rigging) Rigging.drawSailImg(ctx, img, Math.round(-32 + (cam || 0) * 0.7), bob - 4, { livery: livery });
    else ctx.drawImage(img, Math.round(-32 + (cam || 0) * 0.7), bob - 4);
  }
  function sailKey(l, s) {
    return (l ? l.sail + l.shade + l.trim : '') + '|' + (s ? s.emblem || '' : '') + '|' + (l ? l.hem || '' : '');
  }

  /* the helm: wheel, binnacle, captain (back view) and optional mate */
  function helm(ctx, t, opts) {
    opts = opts || {};
    var cam = opts.cam || 0;
    var bob = Math.round(Math.sin(t * 1.5) * 2);
    var sway = Math.round(Math.sin(t * 0.7) * 1);
    /* binnacle beside the wheel, its compass face glinting */
    ctx.drawImage(B.binnacle, Math.round(288 + cam + sway), 268 + bob);
    for (var bi2 = 0; bi2 < 7; bi2++) dithOnMain(ctx, 292 + cam + sway + bi2 * 4, 263 + bob, 3, 5, '#ffd166', 3);
    /* captain, seen from behind, gripping the spokes */
    if (opts.captain !== false) {
      var frames = bakeDeckCaptain(opts.cosmetics);
      var f = Math.floor(t * 2.2) % 4;
      var spr = frames[f];
      ctx.drawImage(spr, Math.round(240 + cam - 24 + sway), 232 + bob);
    }
    /* the spoked wheel in front of him */
    var wf = Math.floor(t * 1.6) % 4;
    ctx.drawImage(B.wheel[wf], Math.round(240 + cam - 32 + sway), 264 + bob);
    /* mate on the port rail with the concertina */
    if (opts.mate) {
      var mf = bakeDeckMate(opts.mate.cosmetics);
      var mfi = Math.floor(t * 3) % 4;
      var mx = Math.round(136 + cam + Math.round(Math.sin(t * 1.1) * 1));
      var my = 254 + bob;
      ctx.drawImage(mf[mfi], mx, my);
      /* floating pixel music notes when playing */
      if (opts.playing) {
        for (var n = 0; n < 4; n++) {
          var life = (t * 0.8 + n * 0.25) % 1;
          var nx = mx + 34 + Math.round(Math.sin(life * 7 + n) * 10);
          var ny = my + 22 - Math.round(life * 52);
          ctx.fillStyle = life > 0.65 ? 'rgba(232,251,255,.5)' : '#e8fbff';
          ctx.fillRect(nx, ny, 2, 2);
          ctx.fillRect(nx + 2, ny - 4, 1, 5);
          if (life > 0.3) { ctx.fillStyle = '#90e0ef'; ctx.fillRect(nx + 2, ny - 4, 2, 1); }
        }
      }
    }
  }

  /* full scene used by both the deck cutscene and the battle backdrop */
  function scene(ctx, o) {
    o = o || {};
    var t = o.t || 0;
    var cam = o.cam || 0;
    ctx.imageSmoothingEnabled = false;
    sky(ctx, t, o.weather || 'clear', cam);
    oceanBands(ctx, o.weather || 'clear', cam);
    landmarks(ctx, t, cam);
    crests(ctx, t, cam, 1);
    if (window.Rigging) { Rigging.chop(ctx, t, cam, false); Rigging.wake(ctx, t, cam); }
    if (o.before) o.before(ctx);
    deck(ctx, t, cam, o.livery, o.spec, o);
    if (o.between) o.between(ctx);
    if (window.Rigging) Rigging.masts(ctx, t, o);
    sail(ctx, t, o.livery, o.spec, cam, o);
    helm(ctx, t, o);
    if (o.after) o.after(ctx);
  }

  /* ---------------- monsters on the water ---------------- */
  function meg(ctx, t, pose, x, y) {
    var img = pose === 'charge' ? MEG[1] : pose === 'stunned' ? MEG[2] : MEG[0];
    var bob = pose === 'swim' ? Math.round(Math.sin(t * 2.4) * 1) : 0;
    var wy = Math.round(y + bob + (pose === 'charge' ? 46 : 44));
    /* dark water shadow under the body so it sits in the sea, not on it */
    Px.dith(ctx, x + 4, wy - 4, 88, 12, '#0b2a3a', 6);
    Px.dith(ctx, x + 10, wy, 76, 8, '#123c50', 7);
    ctx.drawImage(img, Math.round(x), Math.round(y + bob));
    /* churn and spray along the waterline */
    for (var i = 0; i < 9; i++) {
      var fx = x + 6 + i * 10, fy = wy + (i % 3);
      ctx.fillStyle = i % 2 ? '#e8fbff' : '#9fd8e6';
      ctx.fillRect(Math.round(fx + Math.sin(t * 3 + i) * 3), Math.round(fy), 4 + (i % 3), 1);
      if (i % 2 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(fx + Math.sin(t * 3 + i) * 3), Math.round(fy - 1), 1, 1); }
    }
  }

  function skelly(ctx, t, x, y, state) {
    ctx.drawImage(SKELLY, Math.round(x), Math.round(y));
    if (state === 'fuse') {
      var on = Math.sin(t * 22) > 0;
      ctx.drawImage(B.reticle, 0, 0, 0, 0, 0, 0, 0, 0);
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = on ? '#ffd166' : '#ff9e00';
        ctx.fillRect(Math.round(x + 126 - i * 10), Math.round(y + 56 + i * 4), 2, 2);
      }
    }
  }

  function tentacle(ctx, t, up, x, baseY, variant, slam) {
    var spr = TENT[variant % 3][slam ? 1 : 0];
    var h = spr.height;
    var shown = Math.max(6, Math.round(h * Math.max(0, Math.min(1, up))));
    var srcY = h - shown;
    ctx.drawImage(spr, 0, srcY, spr.width, shown, Math.round(x), Math.round(baseY - shown), spr.width, shown);
  }

  window.Px = {
    W: W, H: H, HORIZON: HORIZON, DECK: DECK,
    init: init,
    ready: function () { return !!B.ready; },
    weatherFor: weatherFor,
    scene: scene, sky: sky, ocean: oceanBands, crests: crests, landmarks: landmarks,
    deck: deck, sail: sail, helm: helm,
    meg: meg, skelly: skelly, tentacle: tentacle,
    cannon: function () { return B.cannon; },
    reticle: function () { return B.reticle; },
    dith: dithOnMain, checker: checkerMain, R: R, line: line,
    bakeDeckCaptain: bakeDeckCaptain, bakeDeckMate: bakeDeckMate,
    B: B, EMB: {}
  };
})();
