/* Keg Lords — The Glorious Sea Dog Arena at K-11.
   A repeatable wave challenge built on the shared Legend arena engine.
   480x320 32-bit GBA pixel art: baked ring backdrop, 5 palette-swapped champion
   sheets, dithered slash/impact/dust sprites and outlined brass/bone indicators. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, sfx = U.sfx, toast = U.toast, clamp = U.clamp;
  var W = 480, H = 320;
  var BRASS = '#d4a84f', BONE = '#efe3c6', STEEL = '#9aa7b2', INK = '#14100d', DARK = '#24160e';
  var CHAMPS = [
    { name: 'THE DOCKYARD BRUISER', coat: '#5a3a1c', coat2: '#2a1a0c', skin: '#c98a5c', trim: BRASS },
    { name: 'THE RUM-SOAKED BRAWLER', coat: '#7a1f22', coat2: '#3a0f10', skin: '#a56a3f', trim: BONE },
    { name: 'THE TATTOOED CORSAIR', coat: '#1d6f8b', coat2: '#0e2e36', skin: '#d49a68', trim: BRASS },
    { name: 'THE SALT-STAINED VETERAN', coat: '#4a5366', coat2: '#222a36', skin: '#e0b088', trim: BONE },
    { name: 'THE GOLDEN SEA DOG', coat: '#c9973f', coat2: '#7a5a1e', skin: '#e0ac69', trim: '#fff3b0' }
  ];
  var A = null;
  var SEA = { overWorld: false };

  /* ------------------------------------------------------------ pixel bake kit */
  var SPR = {};
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hxc(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function mix(a, b, t) {
    var A0 = hxc(a), B0 = hxc(b);
    function q(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }
    return '#' + q(A0[0] + (B0[0] - A0[0]) * t) + q(A0[1] + (B0[1] - A0[1]) * t) + q(A0[2] + (B0[2] - A0[2]) * t);
  }
  function ramp(base) {
    return { d: mix(base, '#120b07', 0.60), s: mix(base, '#120b07', 0.30), m: base, l: mix(base, '#fff0d0', 0.32), h: mix(base, '#fff8ec', 0.64) };
  }
  function P(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function D(g, col, x, y, w, h, ph) {
    g.fillStyle = col; x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
  }
  function outline(c, col) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 120 && (a(x - 1, y) > 120 || a(x + 1, y) > 120 || a(x, y - 1) > 120 || a(x, y + 1) > 120)) add.push(x, y);
    g.fillStyle = col || INK; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function spr(key, w, h, fn, ol) {
    if (SPR[key]) return SPR[key];
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h);
    if (ol !== false) outline(c);
    SPR[key] = c; return c;
  }
  /* 4-tone shaded ellipse with dithered transition bands */
  function litEll(g, cx, cy, rx, ry, pal) {
    var cx0 = Math.round(cx), cy0 = Math.round(cy);
    for (var j = -ry; j <= ry; j++) {
      var half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
      for (var i = -half; i <= half; i++) {
        var u = i / Math.max(1, half), v = j / Math.max(1, ry), sh = u * 0.42 + v * 0.58, col;
        if (sh < -0.44) col = pal.h; else if (sh < -0.06) col = pal.l; else if (sh < 0.40) col = pal.m; else col = pal.s;
        if (((i + j) & 1) && Math.abs(sh + 0.06) < 0.10) col = pal.l;
        if (((i + j) & 1) && Math.abs(sh - 0.40) < 0.10) col = pal.m;
        if (((i + j) & 1) && Math.abs(sh - 0.70) < 0.10) col = pal.s;
        P(g, col, cx0 + i, cy0 + j);
      }
    }
  }
  /* 4-tone shaded rectangle with dither bands (top-left light, bottom-right dark) */
  function shaded(g, x, y, w, h, pal, ph) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var light = (1 - i / Math.max(1, w - 1)) * 0.58 + (1 - j / Math.max(1, h - 1)) * 0.42, col;
      if (light > 0.72) col = pal.l; else if (light > 0.44) col = pal.m; else if (light > 0.20) col = pal.s; else col = pal.d;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.44) < 0.09) col = pal.l;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.20) < 0.08) col = pal.m;
      P(g, col, x + i, y + j);
    }
  }
  function ellShadow(g, cx, y, rx, ry, col) {
    for (var j = 0; j < ry; j++) {
      var half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      if (j & 1) D(g, col, cx - half, y + j, half * 2 + 1, 1, j);
      else R(g, col, cx - half, y + j, half * 2 + 1, 1);
    }
  }

  /* ------------------------------------------------------------ ring backdrop (baked 480x320) */
  function hullPattern(g, x, y, w, h, pal, step, ph) {
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var col = pal.m;
      if (((i + (j >> 1) + (ph || 0)) % step) === 0) col = pal.d;
      else if ((i + (j >> 1) + (ph || 0)) % step === 1) col = pal.s;
      else if (((i * 3 + j) % 11) === 0) col = pal.d;
      else if (((i + j * 5) % 17) === 0) col = pal.l;
      P(g, col, x + i, y + j);
    }
  }
  function crest(g, cx, cy, cA, cB) {
    /* skull + crossed bones sea-dog crest */
    R(g, '#140c08', cx - 10, cy - 8, 20, 15); R(g, cA, cx - 8, cy - 7, 16, 12); R(g, cB, cx - 8, cy - 7, 16, 2);
    R(g, cA, cx - 5, cy + 5, 10, 4);
    R(g, '#140c08', cx - 5, cy - 3, 4, 4); R(g, '#140c08', cx + 1, cy - 3, 4, 4);
    R(g, '#140c08', cx - 1, cy + 1, 2, 3);
    R(g, '#140c08', cx - 4, cy + 7, 1, 2); R(g, '#140c08', cx, cy + 7, 1, 2); R(g, '#140c08', cx + 3, cy + 7, 1, 2);
    R(g, cB, cx - 13, cy + 9, 8, 2); R(g, cB, cx + 5, cy + 9, 8, 2);
    P(g, '#140c08', cx - 13, cy + 11); P(g, '#140c08', cx + 12, cy + 11);
  }
  function patron(g, x, y, i) {
    var coats = ['#3a2b26', '#4a2a22', '#2c3a44', '#42362a', '#33303f'];
    var skins = ['#c98a5c', '#a56a3f', '#e0b088', '#d49a68', '#8c5a3a'];
    var hats = ['#1a1310', '#5a1a18', '#2a3a4a', '#6a5a3a', '#1f2a20'];
    var co = ramp(coats[i % coats.length]), sk = ramp(skins[(i * 3) % skins.length]), ht = ramp(hats[(i * 2) % hats.length]);
    /* shoulders / coat */
    shaded(g, x + 2, y + 16, 18, 15, co);
    litEll(g, x + 11, y + 17, 10, 5, co);
    /* neck + head */
    R(g, sk.s, x + 8, y + 12, 6, 5);
    litEll(g, x + 11, y + 7, 6, 7, sk);
    /* eyes + brow */
    P(g, INK, x + 8, y + 6); P(g, INK, x + 13, y + 6);
    R(g, sk.d, x + 9, y + 10, 5, 1);
    /* hat variants */
    if (i % 3 === 0) { shaded(g, x + 3, y - 1, 16, 4, ht); litEll(g, x + 11, y + 1, 5, 4, ht); }        /* tricorn */
    else if (i % 3 === 1) { R(g, ht.m, x + 4, y + 1, 14, 4); R(g, ht.l, x + 5, y + 1, 12, 1); R(g, ht.d, x + 17, y + 4, 4, 3); }  /* bandana */
    else { litEll(g, x + 11, y + 1, 6, 4, ht); shaded(g, x + 2, y + 3, 18, 2, ht); }                /* cap */
    /* raised arm / mug on every fourth patron */
    if (i % 4 === 1) {
      shaded(g, x + 17, y + 6, 4, 12, co);
      litEll(g, x + 20, y + 4, 4, 4, sk);
      R(g, INK, x + 22, y - 4, 7, 8); R(g, '#c9973f', x + 23, y - 3, 5, 4); R(g, '#f4ecd8', x + 23, y - 5, 5, 2); P(g, INK, x + 23, y + 1, 1);
    }
    /* chest rim-light */
    R(g, co.h, x + 5, y + 18, 1, 8);
  }
  function banner(g, bx, by, col, i) {
    var cl = ramp(col), bw = 46, bh = 58;
    /* shadow and pole hooks */
    R(g, '#140c08', bx - 2, by - 2, bw + 4, bh + 4);
    R(g, '#3a2416', bx - 5, by - 5, bw + 10, 4); R(g, '#7a5028', bx - 4, by - 5, bw + 8, 1);
    for (var j = 0; j < bh; j++) for (var i2 = 0; i2 < bw; i2++) {
      var u = i2 / (bw - 1);
      var fold = Math.sin(u * Math.PI * 3.2 + (i * 0.7)) * 0.5 + 0.5;        /* cloth folds */
      var side = 1 - Math.abs(u - 0.42) * 1.15;                               /* lit left of centre */
      var light = fold * 0.45 + side * 0.55 - j / bh * 0.18;
      var c2 = light > 0.68 ? cl.l : light > 0.42 ? cl.m : light > 0.20 ? cl.s : cl.d;
      if (((i2 + j) & 1) && Math.abs(light - 0.42) < 0.07) c2 = cl.l;
      if (((i2 + j) & 1) && Math.abs(light - 0.20) < 0.06) c2 = cl.s;
      P(g, c2, bx + i2, by + j);
    }
    /* brass trim top and bottom, swallowtail notches */
    R(g, '#d4a84f', bx, by + 1, bw, 2); R(g, '#fff3b0', bx + 1, by + 1, bw - 2, 1);
    R(g, '#7a5a1e', bx, by + bh - 12, bw, 2); R(g, '#d4a84f', bx, by + bh - 13, bw, 1);
    for (var t = 0; t < 4; t++) { var nw = 46 - t * 11; if (nw > 4) shaded(g, bx + (bw - nw) / 2, by + bh + t * 2, nw, 2, cl); }
    /* crest medallion */
    litEll(g, bx + 23, by + 24, 15, 15, ramp('#f4ecd8'));
    litEll(g, bx + 23, by + 24, 12, 12, cl);
    crest(g, bx + 23, by + 24, '#f4ecd8', '#d4a84f');
  }
  function lantern(g, lx, ly, i) {
    /* dithered warm halo pooled on the wall */
    for (var r = 26; r >= 4; r -= 6) D(g, r > 16 ? 'rgba(255,207,107,.14)' : r > 8 ? 'rgba(255,207,107,.26)' : 'rgba(255,232,160,.40)', lx - r, ly + 8 - r * 0.8, r * 2, r * 1.6 + 6, r >> 1);
    /* chain + cap */
    R(g, '#9aa7b2', lx - 1, 0, 2, ly - 10); R(g, '#efe3c6', lx - 1, 0, 1, ly - 10);
    R(g, INK, lx - 8, ly - 12, 16, 4); R(g, '#6a4020', lx - 8, ly - 12, 16, 2);
    R(g, INK, lx - 7, ly - 8, 14, 18);
    R(g, '#c9973f', lx - 5, ly - 6, 10, 14); R(g, '#ffe08a', lx - 4, ly - 5, 8, 12);
    R(g, '#fffbe0', lx - 2, ly - 3 + (i & 1), 4, 7);
    R(g, '#d4a84f', lx - 6, ly + 8, 12, 3); R(g, '#7a5a1e', lx - 6, ly + 10, 12, 1);
    R(g, '#efe3c6', lx - 2, ly - 6, 1, 4);
  }
  function backdrops() {
    return spr('bg', W, H, function (g) {
      var wall = ramp('#3a2416'), beam = ramp('#4a2f1b'), sand = ramp('#b08a4f'), rail = ramp('#7a5028'), stone = ramp('#5a4a3e');
      /* --- timber ring wall --- */
      R(g, '#140c08', 0, 0, W, 132);
      R(g, wall.m, 0, 0, W, 132);
      for (var x = 0; x < W; x += 26) {
        hullPattern(g, x, 12, 25, 108, wall, 7, x);
        R(g, wall.d, x, 12, 1, 108); R(g, wall.s, x + 1, 12, 1, 108); R(g, wall.l, x + 2, 12, 1, 30);
        P(g, '#c9a35f', x + 5, 22); P(g, '#c9a35f', x + 20, 44); P(g, '#c9a35f', x + 9, 96);
      }
      /* top header beam + mid cross beam */
      hullPattern(g, 0, 0, W, 12, beam, 9, 2); D(g, beam.d, 0, 9, W, 3, 0); R(g, beam.h, 0, 0, W, 1);
      hullPattern(g, 0, 116, W, 14, beam, 8, 5); R(g, beam.h, 0, 116, W, 1); D(g, wall.d, 0, 130, W, 8, 1);
      for (var bx = 64; bx < W; bx += 116) { R(g, wall.d, bx, 12, 7, 104); R(g, wall.m, bx + 1, 12, 4, 104); R(g, wall.l, bx + 1, 12, 1, 104); P(g, '#c9a35f', bx + 3, 30); P(g, '#c9a35f', bx + 3, 92); }
      /* dithered shadow under the roof */
      D(g, 'rgba(10,7,5,.55)', 0, 12, W, 14, 0); D(g, 'rgba(10,7,5,.30)', 0, 26, W, 10, 1);
      /* --- hanging banners (6) --- */
      var bcols = ['#7a1f22', '#a8761a', '#2f5d6b', '#7a1f22', '#a8761a', '#2f5d6b'];
      for (var b = 0; b < 6; b++) banner(g, 24 + b * 76, 20, bcols[b], b);
      /* --- lantern row --- */
      for (var l = 0; l < 4; l++) lantern(g, 84 + l * 104, 24 + (l % 2) * 2, l);
      /* --- crowd behind the ropes (2 rows) --- */
      for (var row = 0; row < 2; row++) {
        var cy = 76 + row * 14;
        for (var c = 0; c < 16; c++) patron(g, 4 + c * 30 + (row ? 14 : 0), cy + ((c + row) % 3) * 1, c + row * 7);
      }
      /* rail covering the crowd's waists */
      hullPattern(g, 0, 110, W, 8, rail, 6, 3); R(g, rail.h, 0, 110, W, 1); D(g, rail.d, 0, 116, W, 2, 0);
      for (var rp = 20; rp < W; rp += 58) { R(g, INK, rp, 106, 7, 14); R(g, rail.m, rp + 1, 107, 5, 12); R(g, rail.l, rp + 1, 107, 2, 6); R(g, BRASS, rp, 108, 7, 2); }
      /* --- ring apron, posts, ropes --- */
      R(g, '#140c08', 0, 130, W, 20);
      hullPattern(g, 0, 132, W, 8, stone, 5, 1); R(g, stone.h, 0, 132, W, 1); R(g, stone.d, 0, 139, W, 2);
      for (var st = 6; st < W; st += 18) P(g, BRASS, st, 135);
      /* corner posts with rope wraps */
      [[4, '#3a2416'], [W - 16, '#3a2416']].forEach(function (pp) {
        var px = pp[0], pr = ramp(pp[1]);
        shaded(g, px, 126, 12, 160, pr); R(g, INK, px, 126, 12, 2); R(g, INK, px, 284, 12, 2);
        shaded(g, px - 3, 120, 18, 8, ramp('#a8761a')); R(g, INK, px - 3, 120, 18, 1); P(g, '#fff3b0', px - 1, 121);
        for (var rw = 0; rw < 3; rw++) { R(g, '#8a7448', px - 1, 150 + rw * 30, 14, 4); R(g, '#c9b99a', px - 1, 150 + rw * 30, 14, 1); R(g, '#5a4a2a', px - 1, 153 + rw * 30, 14, 1); }
        R(g, INK, px - 4, 282, 20, 6); R(g, '#3a2416', px - 3, 283, 18, 4); R(g, BRASS, px - 3, 283, 18, 1);
      });
      /* --- sand floor --- */
      R(g, '#140c08', 0, 142, 6, 178); R(g, '#140c08', W - 6, 142, 6, 178);
      for (var sy = 142; sy < 320; sy++) {
        var v = (sy - 142) / 178;
        var base = v < 0.18 ? sand.s : v < 0.55 ? sand.m : sand.l;
        R(g, base, 6, sy, W - 12, 1);
        if (sy % 5 < 2) D(g, v < 0.4 ? sand.m : sand.s, 6, sy, W - 12, 1, sy);
      }
      /* raked sand dither strokes + footprints + spill marks */
      for (var sw = 0; sw < 9; sw++) {
        var wy = 156 + sw * 18;
        for (var sx = 14; sx < W - 14; sx++) {
          if (((sx + sw * 17) % 46) < 20 && ((sx + wy) % 3) !== 0) P(g, sand.s, sx, wy + Math.round(Math.sin((sx + sw * 31) * 0.08) * 2));
          if (((sx + sw * 29) % 53) < 9) P(g, sand.l, sx, wy + 8);
        }
      }
      for (var fp = 0; fp < 22; fp++) {
        var fx = 24 + (fp * 67) % (W - 60), fy = 168 + (fp * 41) % 132;
        R(g, sand.s, fx, fy, 4, 2); R(g, sand.s, fx + 1, fy - 1, 2, 1); R(g, sand.d, fx + 3, fy + 1, 2, 1);
      }
      for (var sp = 0; sp < 16; sp++) { R(g, sand.d, 30 + (sp * 83) % 400, 176 + (sp * 47) % 120, 3, 1); }
      D(g, 'rgba(20,12,8,.45)', 6, 142, W - 12, 16, 0); D(g, 'rgba(20,12,8,.25)', 6, 158, W - 12, 12, 1);
      D(g, 'rgba(20,12,8,.30)', 6, 300, W - 12, 20, 1);
      /* --- lane grooves + lane pegs --- */
      var ly = lanes();
      ly.forEach(function (yy) {
        /* dithered shadow groove then highlight lip */
        for (var lx = 30; lx < W - 30; lx++) {
          if ((lx & 1) === 0) P(g, sand.d, lx, yy + 30);
          P(g, sand.s, lx, yy + 31);
          if ((lx % 4) === 0) P(g, sand.h, lx, yy + 32);
        }
        /* lane ropes and pegs on both sides */
        [12, W - 22].forEach(function (px2) {
          R(g, INK, px2, yy - 22, 8, 48); shaded(g, px2 + 1, yy - 21, 6, 46, ramp('#7a5028'));
          R(g, BRASS, px2, yy - 24, 8, 4); R(g, '#fff3b0', px2 + 1, yy - 24, 6, 1);
          R(g, '#8a7448', px2 + 3, yy - 18, 2, 2); R(g, '#8a7448', px2 + 3, yy + 8, 2, 2);
        });
        R(g, '#8a7448', 20, yy - 12, W - 40, 2); R(g, '#c9b99a', 20, yy - 12, W - 40, 1); D(g, '#5a4a2a', 20, yy - 10, W - 40, 2, 0);
      });
      /* brass corner studs on the floor frame */
      [[10, 146], [W - 14, 146], [10, 310], [W - 14, 310]].forEach(function (c2) { R(g, INK, c2[0], c2[1], 6, 6); R(g, BRASS, c2[0] + 1, c2[1] + 1, 4, 4); P(g, '#fff3b0', c2[0] + 1, c2[1] + 1); });
    }, false);
  }

  /* ------------------------------------------------------------ champion sheets */
  function champSprite(idx, frame) {
    var key = 'ch' + idx + '_' + frame;
    if (SPR[key]) return SPR[key];
    var ch = CHAMPS[idx] || CHAMPS[0];
    var coat = ramp(ch.coat), coat2 = ramp(ch.coat2), skin = ramp(ch.skin), trim = ramp(ch.trim), boot = ramp('#3a2416');
    var c = cv(68, 80), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var cx = 34, baseY = 74;
    if (frame === 'ko') {
      /* laid-out champion across the ring floor */
      shaded(g, 6, 58, 30, 12, coat2); shaded(g, 8, 68, 24, 7, boot); R(g, boot.d, 8, 74, 24, 1);
      litEll(g, 40, 60, 20, 12, coat); D(g, coat.d, 30, 64, 26, 8, 1);
      R(g, '#2a1a0e', 30, 60, 26, 4); R(g, trim.m, 40, 61, 6, 2);
      /* arm flopped out */
      shaded(g, 26, 48, 14, 8, coat2); litEll(g, 24, 52, 6, 5, skin);
      /* head with X eyes */
      litEll(g, 55, 54, 10, 11, skin); D(g, skin.d, 48, 60, 14, 4, 0);
      R(g, INK, 50, 51, 4, 1); P(g, INK, 51, 50); P(g, INK, 52, 52); R(g, INK, 56, 51, 4, 1); P(g, INK, 57, 50); P(g, INK, 58, 52);
      R(g, coat2.m, 46, 44, 22, 5); R(g, coat2.l, 47, 44, 16, 1); R(g, coat2.d, 64, 46, 5, 4);
      R(g, INK, 52, 58, 6, 1); P(g, trim.l, 54, 59);
      outline(c); SPR[key] = c; return c;
    }
    var bob = (frame === 'idle1' || frame === 'stun1') ? 1 : 0;
    var stun = frame === 'stun0' || frame === 'stun1';
    var drop = stun ? 4 : 0;
    var lean = frame === 'strike' ? -4 : frame === 'windup' ? 3 : frame === 'stun0' ? -1 : 0;
    var spread = frame === 'strike' ? 3 : 0;
    var topY = 26 + bob + drop;
    /* legs */
    shaded(g, cx - 14 - spread, 52 + drop, 11, 17, coat2);
    shaded(g, cx + 3 + spread, 52 + drop, 11, 17, coat2);
    D(g, coat2.d, cx - 14 - spread, 60 + drop, 11, 8, 0); D(g, coat2.d, cx + 3 + spread, 60 + drop, 11, 8, 1);
    R(g, coat2.l, cx - 13 - spread, 53 + drop, 1, 14); R(g, coat2.l, cx + 4 + spread, 53 + drop, 1, 14);
    /* boots */
    shaded(g, cx - 16 - spread, 66 + drop, 14, 7, boot);
    shaded(g, cx + 2 + spread, 66 + drop, 15, 7, boot);
    R(g, boot.d, cx - 16 - spread, 72 + drop, 14, 1); R(g, boot.d, cx + 2 + spread, 72 + drop, 15, 1);
    R(g, boot.h, cx - 14 - spread, 67 + drop, 3, 1); R(g, boot.h, cx + 4 + spread, 67 + drop, 3, 1);
    /* torso */
    var tx = cx - 17 + lean;
    shaded(g, tx, topY, 34, 28 - drop, coat);
    litEll(g, cx + lean, topY + 3, 18, 6, coat);
    D(g, coat.d, tx + 2, topY + 20 - drop, 30, 8 - drop, 1);
    /* coat opening, buttons, collar */
    R(g, coat2.m, cx - 2 + lean, topY + 2, 4, 24 - drop); R(g, coat.d, cx - 3 + lean, topY + 2, 1, 24 - drop); R(g, coat2.l, cx + 1 + lean, topY + 3, 1, 20 - drop);
    for (var b = 0; b < 3; b++) { P(g, trim.h, cx - 6 + lean, topY + 9 + b * 6); P(g, trim.d, cx - 6 + lean, topY + 10 + b * 6); }
    R(g, trim.m, tx + 4, topY, 26, 3); R(g, trim.h, tx + 5, topY, 22, 1); R(g, trim.d, tx + 4, topY + 2, 26, 1);
    /* belt and buckle */
    R(g, '#2a1a0e', tx, topY + 22 - drop, 34, 5); R(g, '#140c08', tx, topY + 27 - drop, 34, 1);
    R(g, trim.m, cx - 4 + lean, topY + 23 - drop, 8, 4); R(g, trim.h, cx - 3 + lean, topY + 23 - drop, 6, 1); P(g, trim.d, cx + 2 + lean, topY + 25 - drop);
    /* arms */
    function arm(ax, ay, aw, ah, fist) {
      shaded(g, ax, ay, aw, ah, coat2);
      R(g, coat2.l, ax + 1, ay + 1, 1, ah - 2);
      if (fist) {
        litEll(g, ax + aw / 2, ay + ah + 3, 6, 5, skin);
        R(g, skin.d, ax + aw / 2 - 5, ay + ah + 6, 10, 1);
        R(g, INK, ax + aw / 2 - 4, ay + ah + 1, 8, 1);
        R(g, trim.m, ax, ay + ah - 2, aw, 2);   /* cuff */
      }
    }
    if (frame === 'windup') {
      arm(cx - 26 + lean, topY - 12, 9, 24, true);
      arm(cx + 15 + lean, topY - 6, 9, 24, true);
    } else if (frame === 'strike') {
      arm(cx - 12 + lean, topY + 6, 32, 11, true);   /* full punch toward the player (left) */
      arm(cx + 17 + lean, topY + 5, 9, 23, true);
    } else if (stun) {
      arm(cx - 25 + lean, topY + 10, 9, 23, true);
      arm(cx + 16 + lean, topY + 11, 9, 23, true);
    } else {
      arm(cx - 25 + lean, topY + 5, 9, 23, true);
      arm(cx + 16 + lean, topY + 5, 9, 23, true);
    }
    /* neck + head */
    R(g, skin.s, cx - 5 + lean, topY - 4, 10, 6);
    var hx0 = cx - 11 + lean + (frame === 'strike' ? -3 : 0) + (stun ? 2 : 0);
    var hy0 = topY - 22 + drop + (frame === 'stun0' ? 1 : 0);
    litEll(g, hx0 + 11, hy0 + 11, 11, 12, skin);
    D(g, skin.d, hx0 + 4, hy0 + 16, 14, 5, 0);
    R(g, skin.h, hx0 + 5, hy0 + 4, 6, 2);
    if (stun) {
      R(g, INK, hx0 + 5, hy0 + 9, 4, 1); P(g, INK, hx0 + 6, hy0 + 10); P(g, INK, hx0 + 7, hy0 + 8);
      R(g, INK, hx0 + 12, hy0 + 9, 4, 1); P(g, INK, hx0 + 13, hy0 + 8); P(g, INK, hx0 + 14, hy0 + 10);
    } else {
      R(g, '#fdf6e3', hx0 + 5, hy0 + 8, 4, 3); R(g, '#fdf6e3', hx0 + 12, hy0 + 8, 4, 3);
      R(g, INK, hx0 + 7, hy0 + 9, 2, 2); R(g, INK, hx0 + 14, hy0 + 9, 2, 2);
      R(g, INK, hx0 + 4, hy0 + 6, 5, 1); R(g, INK, hx0 + 11, hy0 + 6, 5, 2);
    }
    R(g, skin.d, hx0 + 10, hy0 + 11, 2, 3); R(g, skin.l, hx0 + 10, hy0 + 10, 2, 1);
    R(g, INK, hx0 + 7, hy0 + 16, 8, 1); P(g, trim.l, hx0 + 10, hy0 + 17);
    /* headgear by champion */
    if (idx === 4) {
      var gd = ramp('#d4a84f');
      shaded(g, hx0 - 7, hy0 - 3, 36, 7, gd); shaded(g, hx0 + 3, hy0 - 11, 17, 9, gd);
      R(g, gd.d, hx0 - 5, hy0 + 3, 32, 2); R(g, gd.h, hx0 - 5, hy0 - 3, 32, 1);
      R(g, '#fff3b0', hx0 + 10, hy0 - 7, 3, 3); P(g, '#fffbe0', hx0 + 11, hy0 - 6);
    } else if (idx === 3) {
      var gr = ramp('#6a7280');
      shaded(g, hx0 - 6, hy0 - 1, 34, 6, gr); shaded(g, hx0 + 4, hy0 - 8, 16, 8, gr);
      R(g, gr.d, hx0 - 4, hy0 + 4, 30, 2); R(g, gr.h, hx0 - 4, hy0, 28, 1);
      shaded(g, hx0 + 6, hy0 + 15, 13, 9, ramp('#c9d6dc'));
      R(g, '#f4f7ff', hx0 + 7, hy0 + 17, 11, 2);
    } else if (idx === 1) {
      var rd = ramp('#b3302e');
      R(g, rd.m, hx0, hy0 + 1, 23, 4); R(g, rd.l, hx0 + 2, hy0 + 1, 18, 1); R(g, rd.d, hx0, hy0 + 4, 23, 1);
      R(g, rd.s, hx0 + 23, hy0 + 3, 5, 3); R(g, rd.d, hx0 + 27, hy0 + 5, 3, 5); P(g, rd.m, hx0 + 29, hy0 + 9);
      P(g, rd.h, hx0 + 8, hy0 + 2); P(g, '#fdf6e3', hx0 + 16, hy0 + 2);
      R(g, INK, hx0 + 6, hy0 + 14, 13, 2); P(g, skin.s, hx0 + 7, hy0 + 16); P(g, skin.s, hx0 + 17, hy0 + 16);
    } else if (idx === 2) {
      shaded(g, hx0 - 1, hy0 - 2, 25, 6, coat2); R(g, coat2.l, hx0 + 2, hy0 - 2, 14, 1);
      R(g, '#1a1210', hx0 + 2, hy0 + 4, 3, 11); R(g, '#1a1210', hx0 + 20, hy0 + 5, 2, 9);
      P(g, '#d4a84f', hx0 + 21, hy0 + 15); P(g, '#ffe08a', hx0 + 21, hy0 + 16);
    } else {
      var cp = ramp('#6b4226');
      shaded(g, hx0 - 2, hy0 - 1, 26, 6, cp); R(g, cp.d, hx0 - 4, hy0 + 4, 31, 2); R(g, cp.h, hx0 - 2, hy0, 22, 1);
      P(g, trim.m, hx0 + 11, hy0 + 1);
    }
    /* corsair tattoo marks */
    if (idx === 2) { for (var tk = 0; tk < 4; tk++) P(g, '#2fa4b8', cx - 13 + lean + tk * 2, topY + 7 + (tk & 1)); }
    outline(c); SPR[key] = c; return c;
  }
  function bossShadow() {
    return spr('bshadow', 64, 12, function (g) { ellShadow(g, 32, 0, 28, 11, 'rgba(16,10,6,.55)'); D(g, 'rgba(16,10,6,.35)', 10, 2, 44, 9, 0); }, false);
  }
  function starSprite(f) {
    return spr('star' + (f & 1), 11, 11, function (g) {
      var c2 = '#fff3b0', b = '#d4a84f';
      R(g, b, 5 - f, 1, 1 + f * 2, 9); R(g, b, 1, 5 - f, 9, 1 + f * 2);
      R(g, c2, 5, 3, 1, 5); R(g, c2, 3, 5, 5, 1); P(g, '#fffbe0', 5, 5);
    });
  }

  /* ------------------------------------------------------------ vfx + indicator sprites */
  function slashSprite(fr) {
    return spr('slash' + fr, 54, 44, function (g) {
      var pts = [], n = 34;
      for (var i = 0; i <= n; i++) {
        var a = -1.05 + (i / n) * 2.1, r = 30 - fr * 3;
        pts.push([32 - Math.cos(a) * r * 0.82, 22 + Math.sin(a) * 15]);
      }
      for (var k = 0; k < pts.length; k++) {
        var p = pts[k], u = k / n, w = Math.max(1, Math.round((1.5 + Math.sin(u * Math.PI) * (8 - fr * 2.4))));
        for (var j = 0; j < w; j++) {
          if (fr === 2 && ((k + j) & 1)) continue;
          var col = j === 0 ? '#fffbe8' : j < w - 2 ? '#efe3c6' : j === w - 2 ? '#d4a84f' : '#9aa7b2';
          P(g, col, p[0] - j, p[1] + j * 0.35);
        }
      }
      if (fr === 0) { P(g, '#fffbe8', pts[n][0] + 1, pts[n][1] - 1); P(g, '#fffbe8', pts[0][0] + 1, pts[0][1] + 1); }
    }, false);
  }
  function burstSprite(fr) {
    return spr('burst' + fr, 40, 40, function (g) {
      var cx = 20, cy = 20, n = 10, r0 = 4 + fr * 2, r1 = 10 + fr * 7;
      for (var k = 0; k < n; k++) {
        var a = k * 6.283 / n + fr * 0.3, len = r1 - (k % 2 ? 4 : 0);
        for (var r = r0; r < len; r++) {
          var col = r < len - 4 ? '#ffe08a' : r < len - 1 ? '#fff8e8' : '#d4a84f';
          P(g, col, cx + Math.floor(Math.cos(a) * r), cy + Math.floor(Math.sin(a) * r));
        }
      }
      if (fr < 2) litEll(g, cx, cy, 7 - fr * 2, 7 - fr * 2, ramp('#ffe08a'));
    }, false);
  }
  function dustSprite(fr) {
    return spr('dust' + fr, 22, 18, function (g) {
      var pts = [[6, 9, 3 + fr], [15, 11, 2 + fr], [10, 5, 2 + fr], [12, 13, 1 + fr]];
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], r = p[2];
        for (var j = -r; j <= r; j++) for (var k = -r; k <= r; k++) if (Math.abs(k) + Math.abs(j) <= r + 1 && ((k + j + i) & 1) === 0) P(g, i < 2 ? '#e0c48a' : '#c9a86a', p[0] + k, p[1] + j);
      }
    }, false);
  }
  function coinSprite(f) {
    return spr('coin' + (f & 1), 14, 14, function (g) {
      var gd = ramp('#e0a93a');
      litEll(g, 7, 7, 6, 6, gd);
      R(g, gd.d, 7, 3, 1, 8); R(g, gd.h, 6, 2, 1, 2);
      R(g, '#f4ecd8', 4, 6, 2, 2); P(g, '#fffbe0', 4 + (f & 1) * 4, 4);
      ellipseRing(g, 7, 7, 6, 6, gd.d);
    });
  }
  function ellipseRing(g, cx, cy, rx, ry, col) {
    for (var j = -ry; j <= ry; j++) {
      var half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
      P(g, col, cx - half, cy + j); P(g, col, cx + half, cy + j);
    }
  }
  function heartSprite(on) {
    return spr(on ? 'heart1' : 'heart0', 11, 10, function (g) {
      var r = on ? ramp('#c2351a') : ramp('#4a3a32');
      var map = ['011000110', '112101121', '112111111', '011111110', '001111100', '000111000', '000010000'];
      for (var j = 0; j < map.length; j++) for (var i = 0; i < map[j].length; i++) {
        if (map[j].charAt(i) === '1') {
          var col = (j < 2 && i < 4) ? r.l : (j > 4 ? r.s : r.m);
          if (on && i === 1 && j === 1) col = r.h;
          if (on && i === 7 && j === 3) col = r.s;
          P(g, col, i + 1, j + 1);
        }
      }
    });
  }
  function crestSprite() {
    return spr('crest', 26, 24, function (g) { crest(g, 13, 8, BONE, BRASS); });
  }

  /* ------------------------------------------------------------ state helpers */
  function lanes() { return (window.LegendArena && LegendArena.LANE_Y) || [150, 204, 258]; }
  function offset() {
    var V = window.Viewport;
    if (!V || !V.mobile) return { x: 0, y: 0 };
    return { x: Math.max(0, Math.round((V.w - W) / 2)), y: Math.max(0, Math.round((V.h - H) / 2)) };
  }
  function art(ctx, s, x, y, col, al, sc) {
    col = col || BONE;
    Art.text(ctx, s, x, y, {
      color: col, align: al || 'left', scale: sc || 1,
      shadow: (col === 'ink' || col === 'brown') ? null : 'dark'
    });
  }
  function button(ctx, hot, x, y, w, h, label, fn, col, kind) {
    Art.panel(ctx, x, y, w, h, kind || 'dark');
    art(ctx, label, x + Math.round(w / 2), y + Math.floor((h - 7) / 2), col || 'gold', 'center');
    var o = offset();
    hot.push({ x: x + o.x, y: y + o.y, w: w, h: h, fn: fn });
  }
  function rankFor(p) {
    return p >= 500 ? 'SEA DOG CHAMPION' : p >= 260 ? 'RING VETERAN' : p >= 100 ? 'SAND BRAWLER' : p >= 30 ? 'RING REGULAR' : 'FRESH CHALLENGER';
  }

  /* ------------------------------------------------------------ arena art */
  function backdrop(ctx, t) {
    ctx.drawImage(backdrops(), 0, 0);
    /* live touches over the baked ring: lantern sparkle + cheering mugs */
    for (var l = 0; l < 4; l++) {
      var lx = 84 + l * 104, ly = 24 + (l % 2) * 2;
      if (Math.sin(t * 3 + l * 1.3) > 0.55) { P(ctx, '#fffbe0', lx - 1, ly + 1); P(ctx, '#fffbe0', lx + 2, ly + 4); D(ctx, 'rgba(255,224,138,.30)', lx - 10, ly - 6, 20, 22, Math.floor(t * 2 + l) & 1); }
    }
    for (var c = 0; c < 5; c++) {
      var ph = Math.sin(t * 2.4 + c * 1.9);
      if (ph > 0.72) { var cx0 = 34 + c * 95, cy0 = 86 + (c % 2) * 12 - Math.floor((ph - 0.72) * 14); R(ctx, INK, cx0, cy0, 6, 8); R(ctx, BRASS, cx0 + 1, cy0 + 1, 4, 4); R(ctx, BONE, cx0 + 1, cy0 - 1, 4, 2); }
    }
  }

  var HEART = heartSprite(true), HEART_OFF = heartSprite(false);
  function heart(ctx, x, y, on) { ctx.drawImage(on ? HEART : HEART_OFF, x - 1, y - 1); }

  function drawBoss(ctx, x, y, t, ch, stunned, frame) {
    var idx = CHAMPS.indexOf(ch); if (idx < 0) idx = 0;
    var f = frame || (stunned ? 'stun' : 'idle');
    if (A && A.stage === 'fight') {
      if (A.state === 'warn' && !stunned) f = 'windup';
      else if (A.swing > 0) f = 'strike';
      else if (stunned) f = Math.floor(t * 7) % 2 ? 'stun0' : 'stun1';
    }
    var bob = f === 'idle' ? Math.round(Math.sin(t * 2.2) * 1.5) : f === 'stun' ? 0 : 0;
    var img;
    if (f === 'ko') img = champSprite(idx, 'ko');
    else if (f === 'stun0') img = champSprite(idx, 'stun0');
    else if (f === 'stun1') img = champSprite(idx, 'stun1');
    else if (f === 'windup' || f === 'strike') img = champSprite(idx, f);
    else img = champSprite(idx, Math.floor(t * 2.2) % 2 ? 'idle1' : 'idle0');
    ctx.drawImage(bossShadow(), Math.round(x - 32), Math.round(y + 14));
    if (f === 'ko') ctx.drawImage(img, Math.round(x - 34), Math.round(y - 18));
    else { ctx.drawImage(img, Math.round(x - 34), Math.round(y - 56 + bob)); }
    if (f === 'stun0' || f === 'stun1') {
      ctx.drawImage(starSprite(0), Math.round(x - 22), Math.round(y - 78 + Math.round(Math.sin(t * 6) * 2)));
      ctx.drawImage(starSprite(1), Math.round(x + 10), Math.round(y - 82 + Math.round(Math.cos(t * 6) * 2)));
    }
  }

  /* ------------------------------------------------------------ screens */
  function drawFight(ctx, hot) {
    backdrop(ctx, A.t);
    var ly = lanes();
    /* top band stays between the wave card (left) and the pause/mute buttons (right) */
    Art.panel(ctx, 6, 6, 206, 30, 'dark');
    ctx.drawImage(crestSprite(), 10, 11);
    art(ctx, 'WAVE ' + A.wave, 38, 11, 'gold');
    art(ctx, A.champ ? A.champ.name : 'ARENA BRAWLER', 38, 21, 'teal');
    for (var h = 0; h < 3; h++) heart(ctx, 176 + h * 13, 14, h < A.hp);
    art(ctx, 'BEST ' + Extras.seadog().best + '  PRESTIGE ' + Extras.seadog().prestige, 400, 15, 'bone', 'right');
    /* boss health sits below the top-right controls; the wave card already names the champion */
    Art.panel(ctx, 326, 44, 148, 14, 'dark');
    var maxB = A.maxBhp || 6;
    R(ctx, 332, 48, 136, 6, '#0c0a08');
    var bw = Math.max(0, Math.round(134 * Math.max(0, A.bhp) / maxB));
    R(ctx, 333, 49, bw, 4, A.state === 'stunned' ? '#ffcf6b' : '#c2351a');
    R(ctx, 333, 49, bw, 1, A.state === 'stunned' ? '#fff3b0' : '#e0594a');
    D(ctx, '#7a1d12', 333, 51, bw, 2, 0);
    button(ctx, hot, 6, 42, 78, 18, 'RETIRE', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');

    if (A.warn) A.warn.forEach(function (w) {
      if (ly[w.lane] === undefined) return;
      var wl = Math.floor(w.t * 12) % 2;
      D(ctx, wl ? '#c1121f' : '#7a0c14', 22, ly[w.lane] - 24, W - 44, 54, wl);
      R(ctx, wl ? '#ff6b5a' : '#c1121f', 22, ly[w.lane] - 24, W - 44, 2);
      R(ctx, wl ? '#ff6b5a' : '#c1121f', 22, ly[w.lane] + 28, W - 44, 2);
      art(ctx, '!', 240, ly[w.lane] - 14, '#fff3b0', 'center', 2);
    });
    if (A.hits) A.hits.forEach(function (hh) {
      if (ly[hh.lane] === undefined) return;
      var k = Math.max(0, Math.min(1, hh.t / 0.3));
      D(ctx, k > 0.5 ? '#fff275' : '#e0a93a', 22, ly[hh.lane] - 10, W - 44, 26, Math.floor(hh.t * 20) & 1);
      R(ctx, '#fffbe0', 22, ly[hh.lane] - 10, W - 44, 2); R(ctx, '#fffbe0', 22, ly[hh.lane] + 14, W - 44, 2);
      ctx.drawImage(dustSprite(k > 0.66 ? 0 : k > 0.33 ? 1 : 2), 100, ly[hh.lane] - 14);
      ctx.drawImage(dustSprite(k > 0.5 ? 1 : 2), 350, ly[hh.lane] - 6);
    });
    var laneY = ly[A.lane] === undefined ? ly[1] : ly[A.lane];
    var laneOn = A.lane === undefined ? 1 : A.lane;
    /* player lane marker: brass rail with dithered glow */
    R(ctx, 24, laneY + 27, W - 48, 3, 'rgba(20,14,8,.55)');
    R(ctx, 24, laneY + 26, W - 48, 2, 'rgba(212,168,79,.50)');
    R(ctx, 24, laneY + 26, 74, 3, BRASS); R(ctx, 24, laneY + 26, 74, 1, '#fff3b0');
    P(ctx, BRASS, 100, laneY + 27); P(ctx, BRASS, 108, laneY + 27); P(ctx, BRASS, 116, laneY + 27);
    /* lane pips on the left edge */
    for (var lp = 0; lp < 3; lp++) { R(ctx, INK, 8, ly[lp] + 24, 4, 8); R(ctx, lp === laneOn ? BRASS : '#5a4a3e', 9, ly[lp] + 25, 2, 6); if (lp === laneOn) P(ctx, '#fffbe0', 9, ly[lp] + 25); }

    ctx.drawImage(spr('pshadow', 44, 12, function (g) { ellShadow(g, 22, 0, 18, 10, 'rgba(16,10,6,.50)'); }, false), 66, laneY + 22);

    var bframe = null, bstun = A.stun > 0 && A.state === 'stunned';
    drawBoss(ctx, 392, 204, A.t, A.champ || CHAMPS[0], bstun, bframe);

    var px = 88, py = laneY;
    if (A.inv <= 0 || Math.floor(A.t * 14) % 2) {
      var fr = Art.pirate.right || Art.pirate.down;
      ctx.drawImage(fr[Math.floor(A.t * 7) % 4] || fr[0], 0, 0, 48, 64, px - 16, py - 39, 32, 40);
    }
    if (A.swing > 0) {
      var prog = 1 - Math.max(0, Math.min(1, A.swing / 0.25));
      var sf = prog < 0.34 ? 0 : prog < 0.68 ? 1 : 2;
      ctx.drawImage(slashSprite(sf), px + 6, py - 34);
      if (sf === 0) ctx.drawImage(burstSprite(0), px + 26, py - 30);
      else if (sf === 1) ctx.drawImage(burstSprite(1), px + 26, py - 30);
    }
    if (A.state === 'stunned' && A.stun > 0) {
      Art.panel(ctx, 318, 76, 132, 20, 'parch');
      art(ctx, '[A] STRIKE!', 384, 82, 'ink', 'center');
      var ay = 136 + Math.round(Math.sin(A.t * 6) * 2);
      R(ctx, INK, 392, ay, 6, 11); R(ctx, BRASS, 393, ay + 1, 4, 8); R(ctx, '#fff3b0', 394, ay + 2, 2, 3); R(ctx, INK, 388, ay + 10, 14, 4); R(ctx, BRASS, 389, ay + 11, 12, 2);
    }

    if (A.parts) A.parts.forEach(function (q) {
      var big = q.t < q.life * 0.45;
      R(ctx, INK, Math.round(q.x) - 1, Math.round(q.y) - 1, big ? 4 : 2, big ? 4 : 2);
      R(ctx, q.c, Math.round(q.x), Math.round(q.y), big ? 2 : 1, big ? 2 : 1);
      if (big) P(ctx, '#fffbe0', Math.round(q.x), Math.round(q.y));
    });
    if (A.flashT > 0) { ctx.globalAlpha = 0.25; D(ctx, '#c2351a', 0, 0, W, H, Math.floor(A.t * 30) & 1); ctx.globalAlpha = 1; }
    /* compact hint between the touch d-pad and action buttons */
    Art.panel(ctx, 148, 276, 184, 34, 'dark');
    art(ctx, '[A] STRIKE WHEN STUNNED', 240, 282, 'bone', 'center');
    art(ctx, 'UP/DOWN OR TAP A LANE', 240, 292, 'steel', 'center');
    art(ctx, 'TO DODGE', 240, 302, 'steel', 'center');
  }

  function drawWaveClear(ctx, hot) {
    backdrop(ctx, A.t);
    drawBoss(ctx, 392, 204, A.t, A.champ || CHAMPS[0], false, 'ko');
    Art.panel(ctx, 106, 62, 268, 192, 'parch');
    art(ctx, 'WAVE ' + A.wave + ' CLEARED', 240, 74, 'ink', 'center');
    art(ctx, (A.champ ? A.champ.name : 'BRAWLER') + ' IS DOWN', 240, 89, 'brown', 'center');
    ctx.drawImage(coinSprite(Math.floor(A.t * 3) & 1), 114, 102);
    art(ctx, '+' + (A.purseWave || 0) + ' GOLD', 148, 106, 'ink');
    art(ctx, '+' + (A.prestigeWave || 0) + ' SEA DOG PRESTIGE', 148, 121, 'ink');
    if (A.commendWave) art(ctx, '+1 SEA DOG COMMENDATION', 148, 136, 'brown');
    else art(ctx, 'COMMENDATION TOKEN EVERY 3RD WAVE', 148, 136, 'brown');
    R(ctx, 112, 152, 256, 1, '#8a7448');
    art(ctx, 'RUN PURSE ' + A.runGold + ' G   CAREER BEST WAVE ' + Extras.seadog().best, 240, 160, 'brown', 'center');
    art(ctx, 'NEXT WAVE HEALS 1 HEART. FALL AND YOU KEEP WHAT YOU WON.', 240, 174, 'brown', 'center');
    button(ctx, hot, 140, 188, 200, 26, 'NEXT WAVE  (WAVE ' + (A.wave + 1) + ')', function () { nextWave(); }, 'gold', 'wood');
    button(ctx, hot, 170, 222, 140, 20, 'LEAVE THE RING', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');
  }

  function drawBust(ctx, hot) {
    backdrop(ctx, A.t);
    drawBoss(ctx, 392, 204, A.t, A.champ || CHAMPS[0], false, 'idle');
    Art.panel(ctx, 112, 68, 256, 180, 'parch');
    art(ctx, 'KNOCKED FROM THE RING', 240, 82, 'ink', 'center');
    art(ctx, (A.champ ? A.champ.name : 'THE BRAWLER') + ' TAKES THE WAVE', 240, 97, 'brown', 'center');
    art(ctx, 'YOU REACHED WAVE ' + A.wave + ' - CAREER BEST ' + Extras.seadog().best, 240, 120, 'brown', 'center');
    art(ctx, 'YOU KEEP ' + A.runGold + ' GOLD FROM THIS RUN', 240, 138, 'ink', 'center');
    art(ctx, 'PRESTIGE AND COMMENDATIONS ARE ALREADY YOURS', 240, 154, 'brown', 'center');
    button(ctx, hot, 150, 180, 180, 24, 'REMATCH', function () { startRun(); }, 'gold', 'wood');
    button(ctx, hot, 170, 212, 140, 20, 'BACK TO THE RING', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');
  }

  function drawHub(ctx, hot) {
    backdrop(ctx, A.t);
    Art.panel(ctx, 68, 50, 344, 236, 'parch');
    ctx.drawImage(crestSprite(), 86, 58);
    art(ctx, 'GLORIOUS SEA DOG ARENA', 240, 60, 'ink', 'center', 2);
    art(ctx, 'K-11  -  THE OLD RING UNDER THE TAVERN', 240, 82, 'brown', 'center');
    R(ctx, 84, 96, 312, 1, '#8a7448');
    var sd = Extras.seadog();
    var rows = [
      ['BEST WAVE', String(sd.best)],
      ['WAVES CLEARED', String(sd.wave)],
      ['SEA DOG PRESTIGE', String(sd.prestige)],
      ['COMMENDATIONS', String(sd.commend)],
      ['ARENA GOLD EARNED', String(sd.gold)],
      ['RING RANK', rankFor(sd.prestige)]
    ];
    rows.forEach(function (row, i) {
      var yy = 104 + i * 11;
      art(ctx, row[0], 92, yy, 'brown');
      art(ctx, row[1], 388, yy, 'ink', 'right');
    });
    R(ctx, 84, 174, 312, 1, '#8a7448');
    art(ctx, 'EVERY WAVE PAYS GOLD, COMMENDATIONS AND SEA DOG PRESTIGE.', 240, 182, 'brown', 'center');
    art(ctx, 'FALL AND YOU KEEP WHAT YOU WON. THE BELL RESETS EVERY RUN.', 240, 194, 'brown', 'center');
    button(ctx, hot, 150, 208, 180, 26, 'ENTER THE RING', function () { startRun(); }, 'gold', 'wood');
    button(ctx, hot, 190, 244, 100, 18, 'LEAVE', function () { Extras.close(); }, 'gold');
  }

  /* ------------------------------------------------------------ run flow */
  function startRun() {
    if (!A) A = { stage: 'hub', t: 0, hp: 3, lane: 1, wave: 0, runGold: 0, runCommend: 0, _arena: null };
    var sd = Extras.seadog();
    sd.runs += 1;
    A.stage = 'fight'; A.wave = 0; A.runGold = 0; A.runCommend = 0; A.hp = 3; A.lane = 1;
    A.purseWave = 0; A.prestigeWave = 0; A.commendWave = 0;
    Extras.save();
    startWave(1);
    sfx('ui');
  }
  function startWave(n) {
    var ch = CHAMPS[(n - 1) % CHAMPS.length];
    var bhp = Math.min(12, 4 + Math.floor((n - 1) * 0.8));
    var idle = Math.max(0.65, 1.15 - n * 0.045);
    var first = Math.max(0.9, 1.45 - n * 0.04);
    var warnT = Math.max(0.55, 0.9 - n * 0.025);
    var stunT = Math.max(1.05, 1.6 - n * 0.04);
    A.champ = ch; A.wave = n; A.t = 0;
    A.hp = Math.min(3, A.hp + (n > 1 ? 1 : 0));
    LegendArena.init(A, {
      hp: A.hp, bhp: bhp, idle: idle, first: first, warn: warnT, stun: stunT,
      dmgInv: 1.2, doubleAt: Math.max(3, Math.floor(bhp * 0.5)), doubleChance: 0.5,
      lane: A.lane === undefined ? 1 : A.lane
    });
    A.maxBhp = bhp;
    A.stage = 'fight';
  }
  function nextWave() {
    if (!A) return;
    sfx('sail');
    startWave(A.wave + 1);
  }
  function clearWave() {
    var sd = Extras.seadog();
    var gold = 85 + A.wave * 45 + (A.wave % 5 === 0 ? 150 : 0);
    var prestige = 12 + A.wave * 4;
    var commend = A.wave % 3 === 0 ? 1 : 0;
    A.purseWave = gold; A.prestigeWave = prestige; A.commendWave = commend;
    A.runGold += gold; A.runCommend += commend;
    sd.wave += 1;
    if (A.wave > sd.best) {
      sd.best = A.wave;
      if (A.wave > 1 && window.Crew && Crew.logLine) Crew.logLine('K-11 LOGBOOK: NEW SEA DOG ARENA BEST, WAVE ' + A.wave + '.');
    }
    sd.prestige += prestige;
    sd.gold += gold;
    sd.commend += commend;
    sd.wins += 1;
    if (window.Crew && Crew.payout) Crew.payout(gold, 'arena'); else if (window.Crew && Crew.addPersonal) Crew.addPersonal(gold);
    if (window.Extras && Extras.stat) Extras.stat('arena', 1);
    if (window.Cmd && Cmd.bump) Cmd.bump('arena', 1);
    Extras.save();
    A.stage = 'wave_clear';
    sfx('chest');
    toast('WAVE ' + A.wave + ' CLEARED  +' + gold + ' GOLD', 'gold');
    if (commend) toast('SEA DOG COMMENDATION +1', 'teal');
  }
  function bust() {
    if (!A || A.stage !== 'fight') return;
    A.stage = 'bust';
    sfx('error');
    if (window.Crew && Crew.logLine && A.wave > 0) Crew.logLine('K-11 LOGBOOK: FELL AT WAVE ' + A.wave + ' IN THE RING. RUN PURSE ' + A.runGold + 'G.');
    Extras.save();
  }

  /* ------------------------------------------------------------ Extras mod API */
  SEA.open = function () {
    A = { stage: 'hub', t: 0, wave: 0, runGold: 0, runCommend: 0, hp: 3, lane: 1, champ: CHAMPS[0], _arena: null };
  };
  /* tactile feedback: 45 ms hit-stop, quantized 1-3 px shake and a small pool of sparks */
  function juice(kind) {
    var big = kind === 'kill' || kind === 'hurt';
    A.shakeF = big ? 10 : 6; A.shakeAmp = big ? 3 : 2; A.stopT = big ? 0.06 : 0.045;
    A.parts = A.parts || [];
    var n = kind === 'kill' ? 18 : kind === 'hurt' ? 10 : 8;
    var ox = kind === 'hurt' ? 88 : 380, oy = (lanes()[A.lane === undefined ? 1 : A.lane] || 204) - 14;
    for (var i = 0; i < n && A.parts.length < 48; i++) {
      var a = Math.random() * 6.283, sp = 40 + Math.random() * 90;
      A.parts.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, t: 0, life: 0.35 + Math.random() * 0.25, c: kind === 'hurt' ? '#c2351a' : (i % 2 ? BRASS : BONE) });
    }
    if (kind === 'hurt') A.flashT = 0.18;
  }
  SEA.update = function (dt) {
    if (!A) return;
    A.t += dt;
    if (A.shakeF > 0) A.shakeF--;
    if (A.flashT > 0) A.flashT -= dt;
    if (A.parts) {
      A.parts.forEach(function (q) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; });
      A.parts = A.parts.filter(function (q) { return q.t < q.life; });
    }
    if (A.stopT > 0) { A.stopT -= dt; return; }
    if (A.stage === 'fight') {
      var hp0 = A.hp;
      LegendArena.update(A, dt);
      if (A.hp < hp0) juice('hurt');
      if (A.hp <= 0) bust();
    }
  };
  SEA.draw = function (ctx, g, hot) {
    if (!A) SEA.open();
    var o = offset(), V = window.Viewport;
    if (V && V.mobile) R(ctx, 0, 0, V.w, V.h, '#0b0806');
    ctx.save(); ctx.translate(o.x, o.y);
    if (A.stage === 'fight' || A.stage === 'wave_clear') { var sh = A.shakeF > 0 ? (A.shakeF & 1 ? A.shakeAmp : -A.shakeAmp) : 0; if (sh) ctx.translate(sh, 0); }
    if (A.stage === 'fight') drawFight(ctx, hot);
    else if (A.stage === 'wave_clear') drawWaveClear(ctx, hot);
    else if (A.stage === 'bust') drawBust(ctx, hot);
    else drawHub(ctx, hot);
    ctx.restore();
  };
  SEA.A = function () {
    if (!A) return;
    if (A.stage === 'hub') { startRun(); return; }
    if (A.stage === 'wave_clear') { nextWave(); return; }
    if (A.stage === 'bust') { startRun(); return; }
    if (A.stage === 'fight') {
      var r = LegendArena.strike(A);
      if (r === 'hit') { sfx('clunk'); juice('hit'); }
      else if (r === 'kill') { sfx('clunk'); juice('kill'); clearWave(); }
      else LegendArena.whiff(A);
    }
  };
  SEA.back = function () {
    if (!A) { Extras.close(); return; }
    if (A.stage === 'fight' || A.stage === 'wave_clear' || A.stage === 'bust') { A.stage = 'hub'; sfx('ui'); }
    else Extras.close();
  };
  SEA.B = SEA.back;
  SEA.nav = function (d) {
    if (A && A.stage === 'fight' && (d === 'up' || d === 'down')) { LegendArena.move(A, d); sfx('ui'); }
  };
  SEA.tap = function (x, y) {
    if (!A || A.stage !== 'fight') return;
    var o = offset(); x -= o.x; y -= o.y;
    if (x < 330) {
      if (y > 140 && y < 292) { A.lane = LegendArena.laneFor(y); sfx('ui'); }
    } else SEA.A();
  };

  Extras.register('seadog_arena', SEA);
  window.SeaDogArena = {
    open: function () { Extras.open('seadog_arena'); },
    dbg: function () { return A; },
    CHAMPS: CHAMPS
  };
})();
