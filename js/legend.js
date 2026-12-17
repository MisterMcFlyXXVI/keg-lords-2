/* Keg Lords — the Spectral Grotto and Legend Voyages (reachable once you are a Pirate Legend).
   A Legend Voyage chains three stages: a relic dig, a boss arena duel, and a cargo run, ending in the Chest of Legends.
   Baked 480x320 pixel art: crypt backdrops per stage, outlined 4-tone sprites, dithered light and grounded shadows. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, disc = U.disc, clamp = U.clamp, rnd = U.rnd, ri = U.ri;
  var W = 480, H = 320;
  var Z = null;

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
    return { d: mix(base, '#080614', 0.62), s: mix(base, '#080614', 0.32), m: base, l: mix(base, '#e8f4ff', 0.28), h: mix(base, '#f4fbff', 0.58) };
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
    g.fillStyle = col || '#14100d'; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function spr(key, w, h, fn, ol) {
    if (SPR[key]) return SPR[key];
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h);
    if (ol !== false) outline(c);
    SPR[key] = c; return c;
  }
  function litEll(g, cx, cy, rx, ry, pal) {
    var cx0 = Math.round(cx), cy0 = Math.round(cy);
    for (var j = -ry; j <= ry; j++) {
      var half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
      for (var i = -half; i <= half; i++) {
        var u = i / Math.max(1, half), v = j / Math.max(1, ry), sh = u * 0.42 + v * 0.58, col;
        if (sh < -0.44) col = pal.h; else if (sh < -0.06) col = pal.l; else if (sh < 0.40) col = pal.m; else col = pal.s;
        if (((i + j) & 1) && Math.abs(sh + 0.06) < 0.10) col = pal.l;
        if (((i + j) & 1) && Math.abs(sh - 0.40) < 0.10) col = pal.m;
        P(g, col, cx0 + i, cy0 + j);
      }
    }
  }
  function shaded(g, x, y, w, h, pal, ph) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var light = (1 - i / Math.max(1, w - 1)) * 0.56 + (1 - j / Math.max(1, h - 1)) * 0.44, col;
      if (light > 0.72) col = pal.l; else if (light > 0.44) col = pal.m; else if (light > 0.20) col = pal.s; else col = pal.d;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.44) < 0.09) col = pal.l;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.20) < 0.08) col = pal.m;
      P(g, col, x + i, y + j);
    }
  }
  function ellShadow(g, cx, y, rx, ry, col) {
    for (var j = 0; j < ry; j++) {
      var half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      if (j & 1) D(g, col, cx - half, y + j, half * 2 + 1, 1, j); else R(g, col, cx - half, y + j, half * 2 + 1, 1);
    }
  }

  /* ------------------------------------------------------------ crypt backdrops */
  function bricks(g, y0, y1, pal, bw, bh) {
    for (var y = y0; y < y1; y += bh) {
      var row = (y - y0) / bh;
      for (var x = -((row & 1) * (bw >> 1)); x < W; x += bw) {
        var bx = x + 1, by = y + 1, w2 = bw - 2, h2 = bh - 2;
        var v = Math.sin((bx + row * 37) * 0.03) * 0.5 + 0.5;
        var base = v > 0.6 ? pal.m : v > 0.3 ? pal.s : pal.m;
        R(g, base, bx, by, w2, h2);
        R(g, pal.l, bx, by, w2, 1); P(g, pal.h, bx + 1, by + 1);
        R(g, pal.d, bx, by + h2 - 1, w2, 1);
        D(g, pal.s, bx + 3, by + 3, w2 - 6, h2 - 4, (bx >> 1) + row);
        if (((bx * 7 + row * 13) % 23) === 0) { P(g, pal.d, bx + 6, by + 4); P(g, pal.d, bx + 7, by + 5); P(g, pal.d, bx + 8, by + 6); }
      }
      R(g, pal.d, 0, y, W, 1);
    }
  }
  function stalactites(g, pal, seed) {
    for (var s = 0; s < 16; s++) {
      var x = s * 32 - 6 + ((seed * 7 + s * 5) % 9), hh = 16 + ((s * 13 + seed * 11) % 30), baseW = 16 + (s % 3) * 4;
      for (var y = 0; y < hh; y++) {
        var w = Math.max(1, Math.round(baseW * (1 - y / hh)));
        var x0 = x + Math.round((baseW - w) / 2);
        R(g, pal.s, x0, y, w, 1);
        if (w > 2) R(g, pal.l, x0 + 1, y, Math.min(2, w - 2), 1);
        if (w > 4) R(g, pal.d, x0 + w - 2, y, 2, 1);
        if (y & 1 && w > 3) P(g, pal.d, x0 + (y % w), y);
      }
    }
    R(g, pal.d, 0, 0, W, 2); D(g, pal.d, 0, 2, W, 5, 0);
  }
  function cryptBg(kind) {
    return spr('bg_' + kind, W, H, function (g) {
      var stone = ramp('#30264f'), deep = ramp('#1d1838'), floor = ramp('#2a2444'), wood = ramp('#5a4028');
      /* base wall */
      R(g, deep.d, 0, 0, W, H);
      bricks(g, 0, 244, stone, 40, 18);
      /* deep shadow gradient top -> mid, ghost light pool centre */
      var i, j;
      for (i = 0; i < W; i += 2) for (j = 8; j < 244; j += 2) {
        var dTop = j < 60 ? (60 - j) / 60 : 0;
        var glow = Math.max(0, 1 - Math.hypot((i - 240) / 200, (j - 150) / 120));
        if (dTop > 0.25 && ((i + j) & 2) === 0) P(g, deep.d, i, j);
        if (glow > 0.45 && ((i + j) & 2) === 0) P(g, '#3d3470', i + 1, j + 1);
        if (glow > 0.72 && ((i + j) & 4) === 0) P(g, '#4a4084', i, j);
      }
      /* dripping ghost-light shafts */
      if (kind === 'grotto' || kind === 'dig') {
        for (var sh = 0; sh < 3; sh++) {
          var sx = 90 + sh * 150, sw = 34 + sh * 10;
          for (var yy = 10; yy < 240; yy += 2) {
            var ww = Math.round(sw * (0.5 + yy / 460));
            D(g, sh === 1 ? 'rgba(159,252,255,.10)' : 'rgba(123,75,196,.12)', sx - ww / 2 + Math.sin(yy * 0.04 + sh) * 8, yy, ww, 2, (yy >> 1) & 1);
          }
        }
      }
      /* ceiling teeth */
      stalactites(g, deep, kind.length);
      /* hanging chains */
      if (kind === 'arena' || kind === 'run') {
        [64, 416].forEach(function (cx) {
          for (var yy2 = 0; yy2 < 70; yy2 += 6) { R(g, '#14101c', cx - 2, yy2, 4, 5); P(g, '#5a5470', cx - 1, yy2 + 1); P(g, '#8a84a0', cx - 1, yy2 + 2); }
          R(g, '#14101c', cx - 4, 70, 8, 7); R(g, '#6a4020', cx - 3, 71, 6, 5); R(g, '#c9973f', cx - 2, 73, 4, 2);
        });
      }
      /* pillars for the arena */
      if (kind === 'arena') {
        [16, W - 52].forEach(function (px) {
          shaded(g, px, 24, 36, 232, stone); R(g, '#14101c', px, 24, 36, 3); R(g, '#14101c', px, 254, 36, 3);
          for (var c = 0; c < 5; c++) { R(g, stone.d, px + 2, 44 + c * 44, 32, 2); R(g, stone.l, px + 3, 42 + c * 44, 30, 1); D(g, stone.s, px + 5, 50 + c * 44, 26, 30, c); }
          shaded(g, px - 6, 18, 48, 10, stone); shaded(g, px - 6, 250, 48, 12, stone);
          D(g, stone.d, px + 2, 60, 30, 180, 1);
        });
      }
      /* ---- floor ---- */
      R(g, '#100c20', 0, 244, W, 76);
      R(g, floor.m, 0, 246, W, 74);
      var rows = [246, 258, 272, 288, 306];
      for (var fr = 0; fr < rows.length; fr++) {
        var fy = rows[fr], fh = (rows[fr + 1] || 322) - fy;
        for (var fx = -((fr & 1) * 30); fx < W; fx += 60) {
          var tone = ((fx * 3 + fr * 7) % 11);
          var fc = tone < 3 ? floor.s : tone < 8 ? floor.m : floor.l;
          R(g, fc, fx + 1, fy, 58, fh - 1);
          R(g, floor.l, fx + 1, fy, 58, 1); R(g, floor.d, fx + 1, fy + fh - 2, 58, 1);
          if (tone === 5) { P(g, floor.d, fx + 12, fy + 3); P(g, floor.d, fx + 13, fy + 4); P(g, floor.d, fx + 14, fy + 5); }
        }
        R(g, floor.d, 0, fy, W, 1);
      }
      if (kind === 'run') {
        /* timber dock planks under the three cargo lanes with dark gaps */
        var laneY = (window.LegendArena && LegendArena.LANE_Y) || [150, 204, 258];
        laneY.forEach(function (ly, li) {
          var y0 = ly - 22, y1 = ly + 34;
          R(g, '#120d1c', 0, y0, W, y1 - y0);
          for (var yy3 = y0 + 2; yy3 < y1 - 1; yy3 += 7) {
            for (var xx = -((yy3 >> 3) & 1) * 28; xx < W; xx += 56) {
              shaded(g, xx + 1, yy3, 54, 5, wood, li + (xx >> 3));
              P(g, '#c9a35f', xx + 4, yy3 + 2); P(g, '#c9a35f', xx + 49, yy3 + 2);
              R(g, wood.d, xx + 28, yy3, 1, 5);
            }
          }
          R(g, '#14100c', 0, y0, W, 2); R(g, wood.h, 0, y0 + 2, W, 1);
          R(g, '#14100c', 0, y1 - 2, W, 2); D(g, '#0c0818', 0, y1, W, 8, 0);
          /* teal ghost-glow bollards along the dock edge */
          [30 + li * 20, W - 34 - li * 20].forEach(function (bx) {
            R(g, '#14100d', bx, y0 - 6, 10, 16); R(g, '#4a3a2a', bx + 1, y0 - 5, 8, 14); R(g, '#7a6040', bx + 1, y0 - 5, 2, 12); R(g, '#4fd8e6', bx + 1, y0 + 2, 8, 2);
          });
        });
      } else {
        /* flagstone cracks + dithered teal ghost pools */
        for (var pool = 0; pool < 3; pool++) {
          var px2 = 90 + pool * 150 + (kind === 'arena' ? 30 : 0), py2 = 276 + (pool % 2) * 14;
          for (var r = 26; r > 2; r -= 5) D(g, r > 14 ? 'rgba(79,216,230,.10)' : r > 7 ? 'rgba(79,216,230,.20)' : 'rgba(159,252,255,.30)', px2 - r, py2 - r * 0.4, r * 2, r * 0.8, r);
        }
        for (var cr = 0; cr < 14; cr++) {
          var cx2 = 20 + (cr * 73) % (W - 40), cy2 = 254 + (cr * 29) % 56;
          for (var q = 0; q < 7; q++) { P(g, floor.d, cx2 + q * 2, cy2 + ((q * 3 + cr) % 3)); }
        }
      }
      /* dirt/vignette edges + rubble props for the dig site */
      D(g, 'rgba(8,6,16,.55)', 0, 244, W, 10, 0); D(g, 'rgba(8,6,16,.32)', 0, 254, W, 10, 1);
      D(g, 'rgba(8,6,16,.40)', 0, 310, W, 10, 0);
      for (var rb = 0; rb < 16; rb++) {
        var rx = 14 + (rb * 67) % (W - 30), ry = 298 + (rb * 17) % 14;
        litEll(g, rx, ry, 5 + (rb % 3), 3, ramp('#3a3358'));
      }
      if (kind === 'dig') {
        for (var rb2 = 0; rb2 < 8; rb2++) {
          var bx2 = 24 + (rb2 * 89) % (W - 50), by2 = 250 + (rb2 * 31) % 48;
          litEll(g, bx2, by2, 8, 4, ramp('#4a3a5a')); R(g, '#d8cfb8', bx2 - 5, by2 - 1, 10, 2); P(g, '#14100c', bx2 - 3, by2); P(g, '#14100c', bx2 + 2, by2);
        }
      }
    }, false);
  }
  function backdrop(ctx, kind, t) {
    ctx.drawImage(cryptBg(kind), 0, 0);
    /* live ghost wisps + dust motes */
    for (var w = 0; w < 8; w++) {
      var ph = (t * 0.32 + w / 8) % 1;
      var wx = (w * 67 + Math.sin(ph * 6 + w) * 16 + W) % W, wy = 266 - ph * 230;
      if (((w + Math.floor(t * 6)) & 1) === 0) { R(ctx, ph < 0.5 ? '#9ffcff' : '#4fd8e6', wx, wy, 2, 3); P(ctx, '#e8ffff', wx, wy); }
      else P(ctx, '#63d8e6', wx, wy + 1);
      if (w < 4) D(ctx, 'rgba(159,252,255,.35)', wx - 2, wy + 2, 6, 2, 0);
    }
  }

  /* ------------------------------------------------------------ sprout: spectral chest */
  function chestSprite(frame) {
    return spr('sch_' + frame, 56, 50, function (g) {
      var body = ramp('#5a2a8c'), gold = ramp('#c9a227'), dark = ramp('#241040');
      var openLid = frame >= 2;
      /* ground halo when open */
      if (openLid) { D(g, 'rgba(159,252,255,.30)', 2, 40, 52, 8, 0); D(g, 'rgba(255,242,117,.25)', 8, 42, 40, 5, 1); }
      /* base body (3/4 view) */
      shaded(g, 6, 22, 44, 22, body);
      R(g, dark.d, 6, 40, 44, 4); D(g, body.d, 8, 32, 40, 8, 0);
      /* staves */
      for (var s = 0; s < 4; s++) R(g, body.d, 14 + s * 9, 24, 1, 18);
      /* gold bands */
      [-1, 1].forEach(function (side) { var bx = side < 0 ? 10 : 40; R(g, '#5a3d0a', bx, 22, 6, 22); R(g, gold.m, bx + 1, 23, 4, 20); R(g, gold.l, bx + 1, 23, 4, 2); P(g, gold.h, bx + 1, 26); P(g, gold.d, bx + 3, 40); });
      R(g, gold.m, 6, 22, 44, 3); R(g, gold.l, 6, 22, 44, 1); R(g, gold.d, 6, 25, 44, 1);
      /* lock plate */
      R(g, '#14100d', 25, 28, 8, 10); R(g, gold.m, 26, 29, 6, 8); R(g, gold.h, 26, 29, 6, 1); R(g, '#14100d', 28, 32, 2, 4); P(g, '#fffbe0', 27, 31);
      if (!openLid) {
        /* closed lid arch */
        for (var j = 0; j < 14; j++) {
          var half = Math.round(22 * Math.sqrt(Math.max(0, 1 - ((13 - j) / 15) * ((13 - j) / 15))));
          for (var i = -half; i <= half; i++) {
            var u = (i + half) / Math.max(1, half * 2), v = j / 13, sh = u * 0.45 + v * 0.55, col;
            if (sh < 0.18) col = body.l; else if (sh < 0.42) col = body.m; else if (sh < 0.72) col = body.s; else col = body.d;
            if (((i + j) & 1) && Math.abs(sh - 0.42) < 0.12) col = body.d;
            P(g, col, 28 + i, 10 + j);
          }
        }
        R(g, gold.m, 6, 20, 44, 3); R(g, gold.l, 6, 20, 44, 1);
        R(g, gold.m, 10, 12, 6, 10); R(g, gold.m, 40, 12, 6, 10); R(g, gold.l, 11, 13, 4, 2); R(g, gold.l, 41, 13, 4, 2);
        if (frame === 1) { P(g, '#fffbe0', 12, 16); P(g, '#fffbe0', 44, 14); P(g, '#9ffcff', 22, 18); }
      } else {
        /* raised lid + treasure glow */
        shaded(g, 8, 2, 40, 12, body);
        R(g, gold.m, 8, 11, 40, 3); R(g, gold.l, 8, 11, 40, 1); R(g, dark.d, 8, 2, 40, 2); D(g, body.s, 10, 4, 36, 6, 0);
        R(g, '#14100d', 12, 15, 32, 8); R(g, '#3a1766', 13, 16, 30, 6);
        for (var k = 0; k < 5; k++) { var kx = 15 + (k * 11) % 26, kh = 2 + (k % 3); R(g, gold.l, kx, 17 - kh, 4, 3 + kh); P(g, '#fffbe0', kx + 1, 18 - kh); }
        for (var sp = 0; sp < 6; sp++) {
          var a = (frame === 2 ? 0 : 3) + sp * 1.3, r = 14 + (sp % 2) * 5;
          P(g, sp % 2 ? '#9ffcff' : '#fff275', 28 + Math.cos(a) * r, 12 + Math.sin(a) * 6);
        }
      }
    });
  }
  function spectralChest(ctx, x, y, t, open) {
    var f = open ? (Math.floor(t * 5) % 2 ? 3 : 2) : (Math.floor(t * 2) % 4 === 0 ? 1 : 0);
    ctx.drawImage(chestSprite(f), Math.round(x - 28), Math.round(y - 22));
  }

  /* ------------------------------------------------------------ dig site sprites */
  function digMound() {
    return spr('mound', 46, 46, function (g) {
      var dirt = ramp('#4a3a66'), moss = ramp('#2f6a5a');
      for (var j = 2; j < 44; j++) {
        var inset = (j < 6 || j > 39) ? 3 : (j < 9 || j > 36) ? 1 : 0;
        for (var i = 2 + inset; i < 44 - inset; i++) {
          var d = Math.hypot((i - 23) / 21, (j - 24) / 19);
          var col = dirt.m;
          if (d < 0.45) col = dirt.s; else if (d < 0.62) col = (i + j) & 1 ? dirt.m : dirt.s;
          if (d > 0.86) col = dirt.d; else if (d > 0.74) col = (i + j) & 1 ? dirt.m : dirt.d;
          if (j < 16 && d < 0.8) col = col === dirt.m ? dirt.l : dirt.m;
          P(g, col, i, j);
        }
      }
      /* pebbles, specks and moss tufts */
      for (var p = 0; p < 10; p++) { var px = 8 + (p * 13) % 30, py = 8 + (p * 17) % 28; P(g, dirt.h, px, py); P(g, dirt.d, px + 1, py + 1); }
      for (var m = 0; m < 5; m++) { var mx = 6 + (m * 19) % 32, my = 34 + (m % 2) * 4; P(g, moss.m, mx, my); P(g, moss.l, mx + 1, my - 1); P(g, moss.l, mx + 2, my); P(g, moss.d, mx, my + 1); P(g, moss.d, mx + 2, my + 1); }
      /* top-light rim */
      R(g, dirt.l, 10, 4, 24, 1); P(g, dirt.h, 14, 5); P(g, dirt.h, 26, 5);
      D(g, dirt.d, 9, 36, 28, 6, 0);
    });
  }
  function digDug() {
    return spr('dug', 46, 46, function (g) {
      var dirt = ramp('#4a3a66'), pit = ramp('#15102a');
      for (var j = 2; j < 44; j++) {
        var inset = (j < 6 || j > 39) ? 3 : (j < 9 || j > 36) ? 1 : 0;
        for (var i = 2 + inset; i < 44 - inset; i++) {
          var d = Math.hypot((i - 23) / 20, (j - 23) / 18);
          var col;
          if (d < 0.62) col = pit.d; else if (d < 0.74) col = (i + j) & 1 ? pit.s : pit.d;
          else if (d < 0.84) col = j < 23 ? dirt.s : dirt.m;
          else col = j < 20 ? dirt.m : dirt.d;
          P(g, col, i, j);
        }
      }
      /* pit rim highlights + loose soil */
      for (var k = 0; k < 34; k++) { var a = Math.PI + k / 34 * Math.PI; P(g, dirt.h, 23 + Math.cos(a) * 16, 24 + Math.sin(a) * 14); P(g, dirt.m, 23 + Math.cos(a) * 17, 25 + Math.sin(a) * 14); }
      for (var p = 0; p < 8; p++) { P(g, dirt.l, 8 + (p * 11) % 28, 8 + (p * 7) % 26); }
      D(g, dirt.d, 8, 36, 30, 6, 1);
    });
  }
  function digShard() {
    return spr('shard', 22, 30, function (g) {
      var cr = ramp('#52d8e0'), gold = ramp('#c9a227');
      /* dithered glow halo */
      D(g, 'rgba(159,252,255,.35)', 1, 3, 20, 24, 0); D(g, 'rgba(159,252,255,.22)', 0, 5, 22, 20, 1);
      /* crystal shard facets */
      for (var j = 3; j < 27; j++) {
        var w = Math.round(2 + Math.sin((j - 3) / 24 * Math.PI) * 5);
        var lean = Math.round((j - 15) * 0.12);
        for (var i = -w; i <= w; i++) {
          var col = i < 0 ? cr.l : i === 0 ? cr.h : i < w - 1 ? cr.m : cr.s;
          if (j > 20) col = i < 0 ? cr.m : cr.s;
          P(g, col, 11 + lean + i, j);
        }
      }
      P(g, '#ffffff', 10, 8); P(g, '#ffffff', 10, 9); P(g, '#e8ffff', 9, 11); P(g, '#e8ffff', 9, 12);
      /* broken gold band at base */
      R(g, gold.m, 7, 25, 9, 3); R(g, gold.l, 8, 25, 6, 1); P(g, '#fffbe0', 9, 26);
      D(g, 'rgba(8,6,16,.45)', 6, 28, 12, 2, 0);
    });
  }

  /* ------------------------------------------------------------ arena sprites */
  function bossSprite(frame) {
    return spr('q_' + frame, 76, 88, function (g) {
      var clo = ramp(frame.indexOf('stun') === 0 ? '#5a7898' : '#4a2a86'), bone = ramp('#cfd8e0'), blade = ramp('#9aa7b2'), gold = ramp('#c9a227');
      var stunned = frame.indexOf('stun') === 0;
      var lean = frame === 'strike' ? -8 : frame === 'windup' ? 6 : 0;
      var drop = stunned ? 6 : 0;
      var cx = 42;
      /* tattered lower robe */
      for (var j = 0; j < 30; j++) {
        var y = 50 + j + drop, spread = Math.round(j * 0.55) + 14, taper = stunned ? 3 : 0;
        for (var i = -spread - taper; i <= spread + taper; i++) {
          var rag = Math.floor((i + 60) / 7);
          var ragLen = 1 + ((rag * 13) % 5) * 1.4;
          if (j > 26 - ragLen) continue;
          var u = (i + spread) / Math.max(1, spread * 2), sh = u * 0.5 + j / 30 * 0.5, col;
          if (sh < 0.26) col = clo.l; else if (sh < 0.5) col = clo.m; else if (sh < 0.76) col = clo.s; else col = clo.d;
          if (((i + j) & 1) && Math.abs(sh - 0.5) < 0.08) col = clo.s;
          if (((i + j) & 1) && Math.abs(sh - 0.26) < 0.08) col = clo.m;
          P(g, col, cx + lean + i, y);
        }
      }
      /* torso / mantle */
      shaded(g, cx - 22 + lean, 28 + drop, 44, 32 - drop, clo);
      D(g, clo.d, cx - 18 + lean, 48 + drop, 36, 10, 1);
      R(g, '#14100d', cx - 6 + lean, 28 + drop, 12, 26 - drop);
      D(g, clo.s, cx - 4 + lean, 34 + drop, 8, 16, 0);
      /* shoulder mantle with ragged edge */
      litEll(g, cx + lean, 30 + drop, 26, 9, clo);
      for (var m = 0; m < 9; m++) { var mx = cx - 24 + m * 6 + lean; R(g, m & 1 ? clo.m : clo.s, mx, 37 + drop + (m & 1), 5, 4); P(g, clo.l, mx + 1, 37 + drop); }
      /* gold clasp / chains */
      for (var c = 0; c < 5; c++) { R(g, gold.d, cx - 16 + c * 8 + lean, 44 + drop + (c & 1), 5, 3); P(g, gold.l, cx - 15 + c * 8 + lean, 44 + drop + (c & 1)); }
      R(g, gold.m, cx - 4 + lean, 40 + drop, 8, 6); R(g, gold.l, cx - 3 + lean, 41 + drop, 6, 2); P(g, '#9ffcff', cx + lean, 43 + drop);
      /* skeletal hands */
      function hand(hx, hy) { litEll(g, hx, hy, 6, 5, bone); R(g, '#14100d', hx - 4, hy + 2, 2, 2); R(g, '#14100d', hx, hy + 3, 2, 2); R(g, '#14100d', hx + 3, hy + 1, 2, 2); P(g, '#ffffff', hx - 1, hy - 2); }
      if (frame === 'windup') {
        hand(cx - 26, 24); hand(cx + 14, 34);
        /* raised anchor blade (right) */
        R(g, '#14100d', cx + 14, 2, 8, 34); shaded(g, cx + 15, 4, 6, 28, blade); R(g, gold.m, cx + 13, 26, 10, 4); R(g, gold.l, cx + 14, 26, 6, 1);
        for (var bl = 0; bl < 16; bl++) { var bxx = cx + 2 - bl; R(g, '#14100d', bxx, 0 + Math.round(bl * 0.4), 4, 4); R(g, blade.l, bxx + 1, 1 + Math.round(bl * 0.4), 2, 2); }
      } else if (frame === 'strike') {
        /* sweeping anchor blade toward the player */
        shaded(g, cx - 52, 38, 38, 7, blade); R(g, gold.m, cx - 16, 34, 10, 14); R(g, gold.l, cx - 15, 35, 8, 2);
        R(g, '#14100d', cx - 56, 36, 8, 12); R(g, blade.l, cx - 55, 38, 4, 8);
        hand(cx - 20, 44); hand(cx + 18, 42);
      } else if (stunned) {
        hand(cx - 26, 52); hand(cx + 20, 54);
        R(g, '#14100d', cx + 22, 46, 7, 26); shaded(g, cx + 23, 48, 5, 22, blade);
      } else {
        hand(cx - 26, 46); hand(cx + 20, 44);
        R(g, '#14100d', cx + 22, 50, 7, 32); shaded(g, cx + 23, 52, 5, 28, blade); R(g, '#14100d', cx + 18, 78, 15, 6); R(g, blade.m, cx + 19, 79, 13, 4);
      }
      /* hooded head */
      var hx0 = cx - 12 + lean + (stunned ? 3 : 0), hy0 = 4 + drop;
      litEll(g, hx0 + 12, hy0 + 15, 14, 15, clo);
      /* hood peak */
      for (var hp = 0; hp < 8; hp++) { var hw = 2 + hp; R(g, clo.s, hx0 + 12 - hw, hy0 + 4 - Math.floor(hp * 0.5), hw * 2, 2); R(g, clo.l, hx0 + 12 - hw + 1, hy0 + 4 - Math.floor(hp * 0.5), 2, 1); }
      /* dark hood opening */
      litEll(g, hx0 + 11, hy0 + 16, 9, 10, ramp('#0c0a1c'));
      /* glowing eyes */
      var eye = stunned ? '#c8d8e8' : '#9ffcff';
      R(g, '#14100d', hx0 + 6, hy0 + 13, 5, 4); R(g, '#14100d', hx0 + 12, hy0 + 13, 5, 4);
      R(g, eye, hx0 + 7, hy0 + 14, 3, 2); R(g, eye, hx0 + 13, hy0 + 14, 3, 2);
      P(g, '#ffffff', hx0 + 7, hy0 + 14); P(g, '#ffffff', hx0 + 13, hy0 + 14);
      if (frame === 'idle1') { P(g, eye, hx0 + 8, hy0 + 15); P(g, eye, hx0 + 14, hy0 + 15); }
      /* spectral drool / mist under hood */
      for (var ws = 0; ws < 3; ws++) P(g, clo.l, hx0 + 5 + ws * 6, hy0 + 27 + (ws & 1));
      /* cracks in stun */
      if (stunned) { P(g, '#14100d', cx - 10, 40 + drop); P(g, '#14100d', cx - 8, 42 + drop); P(g, '#14100d', cx - 6, 43 + drop); P(g, '#ffffff', cx + 4, 34 + drop); }
    });
  }
  function slashSprite(fr) {
    return spr('lslash' + fr, 58, 46, function (g) {
      var n = 34;
      for (var k = 0; k <= n; k++) {
        var u = k / n, a = -1.05 + u * 2.1, r = 32 - fr * 3;
        var x = 34 - Math.cos(a) * r * 0.84, y = 23 + Math.sin(a) * 16;
        var w = Math.max(1, Math.round(1.5 + Math.sin(u * Math.PI) * (9 - fr * 2.6)));
        for (var j = 0; j < w; j++) {
          if (fr === 2 && ((k + j) & 1)) continue;
          var col = j === 0 ? '#f4fbff' : j < w - 2 ? '#9ffcff' : j === w - 2 ? '#4fd8e6' : '#2a8fb0';
          P(g, col, x - j, y + j * 0.35);
        }
      }
    }, false);
  }
  function fireSprite(fr) {
    return spr('gf' + fr, 22, 30, function (g) {
      var fl = ramp('#27c3d6'), core = ramp('#9ffcff');
      /* ghost flame: stepped teardrop */
      for (var j = 0; j < 24; j++) {
        var v = j / 23, w = Math.round(Math.sin(Math.pow(v, 0.8) * Math.PI) * 8 * (0.7 + 0.3 * (1 - v)));
        var sway = Math.round(Math.sin((j + fr * 5) * 0.45) * (1 + v * 1.6));
        for (var i = -w; i <= w; i++) {
          var col = i < -w + 2 ? fl.l : i > w - 2 ? fl.s : fl.m;
          if (Math.abs(i + sway) < Math.max(1, w * 0.42) && j > 6) col = i < 0 ? core.m : core.l;
          if (j < 4 && ((i + j + fr) & 1)) continue;
          P(g, col, 10 + sway + i, 4 + j);
        }
      }
      /* dark mouth / eyes */
      R(g, '#0b1a24', 7 + fr % 2, 15, 2, 3); R(g, '#0b1a24', 12, 15, 2, 3); R(g, '#0b1a24', 9, 20, 4, 2);
      /* ember sparks */
      P(g, '#e8ffff', 4 + fr * 3, 2); P(g, '#9ffcff', 16 - fr * 2, 3 + fr);
      D(g, 'rgba(79,216,230,.35)', 1, 24, 20, 5, fr);
    }, false);
  }
  function coinSprite(f) {
    return spr('lcoin' + (f & 1), 16, 16, function (g) {
      var gd = ramp('#e0a93a');
      litEll(g, 8, 8, 7, 7, gd);
      R(g, gd.d, 8, 3, 1, 10); R(g, gd.d, 4, 8, 9, 1);
      R(g, '#fffbe0', 5 + (f & 1), 4, 2, 2); P(g, '#fffbe0', 11, 10);
    });
  }
  function heartSprite(on) {
    return spr(on ? 'lheart1' : 'lheart0', 11, 10, function (g) {
      var r = on ? ramp('#c2351a') : ramp('#4a3a52');
      var map = ['011000110', '112101121', '112111111', '011111110', '001111100', '000111000', '000010000'];
      for (var j = 0; j < map.length; j++) for (var i = 0; i < map[j].length; i++) if (map[j].charAt(i) === '1') {
        var col = (j < 2 && i < 4) ? r.l : (j > 4 ? r.s : r.m);
        if (on && i === 1 && j === 1) col = r.h;
        if (on && i === 7 && j === 3) col = r.s;
        P(g, col, i + 1, j + 1);
      }
    });
  }
  var HEART_ON = null, HEART_OFF = null;
  function drawHeart(ctx, x, y, on) {
    if (!HEART_ON) { HEART_ON = heartSprite(true); HEART_OFF = heartSprite(false); }
    ctx.drawImage(on ? HEART_ON : HEART_OFF, x - 1, y - 1);
  }
  function bossShadow() {
    return spr('qshadow', 72, 14, function (g) { ellShadow(g, 36, 0, 32, 12, 'rgba(6,4,14,.60)'); D(g, 'rgba(6,4,14,.35)', 10, 3, 52, 10, 0); }, false);
  }

  var LEG = { overWorld: false, frame: { title: 'LEGEND VOYAGE', head: 'THE SPECTRAL GROTTO', hint: 'WALK WITH THE PAD. A TO USE', walk: true } };
  LEG.open = function () { Z = { stage: 'hub', t: 0, msg: '', done: false }; };

  /* ---- stage 1: relic dig (6x4 grid, 3 shards, 9 digs; numbers = steps to the nearest shard) ---- */
  function initDig() {
    Z.stage = 'dig'; Z.t = 0; Z.digs = 9; Z.found = 0; Z.cells = [];
    var shards = [];
    while (shards.length < 3) { var c = ri(0, 23); if (shards.indexOf(c) < 0) shards.push(c); }
    for (var i = 0; i < 24; i++) Z.cells.push({ shard: shards.indexOf(i) >= 0, dug: false });
    Z.msg = 'DIG FOR 3 RELIC SHARDS. NUMBERS SHOW THE DISTANCE TO THE NEAREST ONE.';
  }
  function cellDist(i) {
    var best = 99, x = i % 6, y = Math.floor(i / 6);
    for (var j = 0; j < 24; j++) if (Z.cells[j].shard && !Z.cells[j].dug) best = Math.min(best, Math.max(Math.abs(x - j % 6), Math.abs(y - Math.floor(j / 6))));
    return best;
  }
  function digAt(i) {
    var c = Z.cells[i]; if (c.dug || Z.digs <= 0) return;
    c.dug = true; Z.digs--; c.n = c.shard ? 0 : cellDist(i);
    if (c.shard) { Z.found++; sfx('chest'); Z.msg = 'A SPECTRAL RELIC SHARD!'; } else { sfx('ui'); Z.msg = c.n === 1 ? 'RIGHT NEXT TO IT...' : 'NOT HERE. ' + c.n + ' STEPS AWAY.'; }
    if (Z.found >= 3) { Z.stage = 'dig_won'; Z.t = 0; }
    else if (Z.digs <= 0) { Z.stage = 'dig_lost'; Z.t = 0; sfx('error'); }
  }

  /* ---- shared three-lane arena engine for the Spectral Quartermaster duel
     and the cargo run in the Spectral Grotto Legend Voyage ---- */
  var LANE_Y = [150, 204, 258];
  var Arena = {
    LANE_Y: LANE_Y,
    init: function (z, o) {
      o = o || {};
      z._arena = {
        idle: o.idle === undefined ? 1.2 : o.idle,
        first: o.first === undefined ? 1.6 : o.first,
        warn: o.warn === undefined ? 0.9 : o.warn,
        stun: o.stun === undefined ? 1.6 : o.stun,
        dmgInv: o.dmgInv === undefined ? 1.2 : o.dmgInv,
        doubleAt: o.doubleAt === undefined ? 3 : o.doubleAt,
        doubleChance: o.doubleChance === undefined ? 0.5 : o.doubleChance
      };
      z.lane = o.lane === undefined ? 1 : o.lane;
      z.hp = o.hp === undefined ? 3 : o.hp; z.maxHp = z.hp;
      z.bhp = o.bhp === undefined ? 6 : o.bhp; z.maxBhp = z.bhp;
      z.inv = 0; z.state = 'idle'; z.st = z._arena.first;
      z.warn = []; z.hits = []; z.stun = 0; z.swing = 0; z.shots = [];
      return z;
    },
    update: function (z, dt) {
      var A = z._arena || (z._arena = { idle: 1.2, first: 1.6, warn: 0.9, stun: 1.6, dmgInv: 1.2, doubleAt: 3, doubleChance: 0.5 });
      z.inv = Math.max(0, z.inv - dt); z.swing = Math.max(0, z.swing - dt);
      if (z.stun > 0) { z.stun -= dt; if (z.stun <= 0) { z.state = 'idle'; z.st = A.idle; } }
      else if (z.state === 'idle') {
        z.st -= dt;
        if (z.st <= 0) {
          var two = z.bhp <= A.doubleAt && Math.random() < A.doubleChance, a = ri(0, 2), b = (a + ri(1, 2)) % 3;
          z.warn = two ? [{ lane: a, t: A.warn - 0.1 }, { lane: b, t: A.warn - 0.1 }] : [{ lane: a, t: A.warn }];
          z.state = 'warn';
        }
      } else if (z.state === 'warn') {
        var all = true;
        z.warn.forEach(function (w) { w.t -= dt; if (w.t > 0) all = false; });
        if (all) {
          z.warn.forEach(function (w) { z.hits.push({ lane: w.lane, t: 0.3 }); if (w.lane === z.lane && z.inv <= 0) { z.hp--; z.inv = A.dmgInv; sfx('burn'); } });
          z.warn = []; z.state = 'stunned'; z.stun = A.stun;
        }
      }
      z.hits.forEach(function (h) { h.t -= dt; }); z.hits = z.hits.filter(function (h) { return h.t > 0; });
      return z.hp <= 0 ? 'lost' : z.state;
    },
    /* strike lands only during the post-slam stun window; returns hit, kill or whiff */
    strike: function (z) {
      if (z && z.state === 'stunned' && z.stun > 0 && z.swing <= 0) {
        z.swing = 0.25; z.bhp--; z.stun = Math.max(z.stun, 0.2);
        return z.bhp <= 0 ? 'kill' : 'hit';
      }
      return 'whiff';
    },
    whiff: function (z) { if (z) z.swing = 0.25; },
    move: function (z, d) {
      if (!z) return;
      if (d === 'up') z.lane = Math.max(0, z.lane - 1);
      else if (d === 'down') z.lane = Math.min(2, z.lane + 1);
    },
    laneFor: function (y) { return y < 177 ? 0 : y < 231 ? 1 : 2; }
  };
  window.LegendArena = Arena;

  /* ---- stage 2: arena duel against the Spectral Quartermaster ---- */
  function initArena() {
    Z.stage = 'arena'; Z.t = 0; Z.shots = [];
    Arena.init(Z, { hp: 3, bhp: 6, first: 1.6, idle: 1.2, warn: 0.9, stun: 1.6, dmgInv: 1.2, doubleAt: 3, doubleChance: 0.5 });
    Z.msg = 'DODGE THE SLAMS. STRIKE WHEN HE IS STUNNED. UP/DOWN CHANGES LANE.';
  }
  function arenaUpdate(dt) {
    Arena.update(Z, dt);
    if (Z.hp <= 0 && Z.stage === 'arena') { Z.stage = 'arena_lost'; Z.t = 0; sfx('error'); }
  }

  /* ---- stage 3: cargo run (3 lanes, 22 seconds, ghost fire + coins) ---- */
  function initRun() {
    Z.stage = 'run'; Z.t = 0; Z.lane = 1; Z.hp = 3; Z.inv = 0; Z.obs = []; Z.spawn = 0.5; Z.dist = 0; Z.limit = 22; Z.coins = 0;
    Z.msg = 'CARRY THE CHEST THROUGH THE GHOST FIRE. UP/DOWN SWITCHES LANE.';
  }
  function runUpdate(dt) {
    Z.dist += dt; Z.inv = Math.max(0, Z.inv - dt); Z.spawn -= dt;
    if (Z.spawn <= 0) { Z.spawn = rnd(0.35, 0.8); var l = ri(0, 2); Z.obs.push({ lane: l, x: 500, coin: Math.random() < 0.28 }); if (Math.random() < 0.4) Z.obs.push({ lane: (l + ri(1, 2)) % 3, x: 520, coin: false }); }
    var sp = 190 + Z.dist * 4;
    Z.obs.forEach(function (o) {
      o.x -= sp * dt;
      if (!o.hit && Math.abs(o.x - 90) < 16 && o.lane === Z.lane) {
        o.hit = true;
        if (o.coin) { Z.coins++; sfx('coin'); } else if (Z.inv <= 0) { Z.hp--; Z.inv = 1; sfx('burn'); }
      }
    });
    Z.obs = Z.obs.filter(function (o) { return o.x > -30; });
    if (Z.hp <= 0) { Z.stage = 'run_lost'; Z.t = 0; sfx('error'); }
    else if (Z.dist >= Z.limit) { Z.stage = 'finale'; Z.t = 0; sfx('chest'); finish(); }
  }

  function finish() {
    var S = Extras.S(), first = !S.legend.done;
    S.legend.runs++; S.legend.done = true;
    var gold = 3000 + Z.coins * 100, hoard = 1500;
    Crew.addPersonal(gold); Crew.addHoard(hoard);
    Extras.GUILDS.forEach(function (g) { Extras.guildXp(g.id, 120); });
    Z.reward = { gold: gold, hoard: hoard, first: first };
    if (first) {
      Extras.grant(['co_spectral', 'ha_spectral', 'hull_5']);
      toast('SPECTRAL GHOST SHIP AND OUTFIT UNLOCKED', 'teal');
    }
    Crew.logLine('A LEGEND VOYAGE ENDED WITH THE CHEST OF LEGENDS: +' + gold + 'g PERSONAL, +' + hoard + 'g HOARD.');
    Extras.save();
  }

  function dirMove(d) {
    if (!Z) return;
    if (Z.stage === 'arena' || Z.stage === 'run') Arena.move(Z, d);
  }
  LEG.nav = dirMove;
  LEG.update = function (dt) {
    if (!Z) return; Z.t += dt;
    if (Z.stage === 'arena') arenaUpdate(dt); else if (Z.stage === 'run') runUpdate(dt);
  };
  LEG.A = function () {
    if (!Z) return;
    if (Z.stage === 'arena') {
      var r = Arena.strike(Z);
      if (r === 'hit') { sfx('clunk'); Z.msg = 'HIT!'; }
      else if (r === 'kill') { sfx('clunk'); Z.msg = 'HIT!'; Z.stage = 'arena_won'; Z.t = 0; sfx('chest'); }
      else Arena.whiff(Z);
    }
  };
  LEG.back = function () { if (Z && Z.stage !== 'hub') { Z.stage = 'hub'; Z.msg = ''; } else Extras.close(); };
  LEG.B = LEG.back;

  LEG.tap = function (x, y) {
    if (!Z) return;
    if (Z.stage === 'arena' || Z.stage === 'run') { if (x < 330) Z.lane = Arena.laneFor(y); else LEG.A(); }
    else if (Z.stage === 'dig') {
      var cx = Math.floor((x - 90) / 50), cy = Math.floor((y - 80) / 50);
      if (cx >= 0 && cx < 6 && cy >= 0 && cy < 4) digAt(cy * 6 + cx);
    }
  };

  function hud(ctx, title) {
    Art.panel(ctx, 6, 6, 250, 30, 'dark');
    ctx.drawImage(spr('hudskull', 16, 16, function (g) {
      var bn = ramp('#d8cfb8');
      litEll(g, 8, 7, 6, 6, bn); R(g, bn.m, 8, 11, 6, 4); R(g, bn.l, 8, 11, 6, 1);
      R(g, '#14100d', 5, 5, 3, 3); R(g, '#14100d', 9, 5, 3, 3); P(g, '#14100d', 8, 9); P(g, '#14100d', 9, 12); P(g, '#14100d', 11, 12);
    }), 10, 12);
    T(ctx, 'LEGEND VOYAGE - ' + title, 30, 11, 'gold', 'left');
    T(ctx, Z.msg || '', 30, 23, 'teal', 'left');
  }
  function bossName(ctx, txt, hp, max, col) {
    T(ctx, txt, 470, 44, 'teal', 'right');
    Art.panel(ctx, 356, 54, 118, 12, 'dark');
    R(ctx, 361, 58, 108, 5, '#0c141c');
    var w = Math.max(0, Math.round(106 * Math.max(0, hp) / max));
    R(ctx, 362, 59, w, 3, col); R(ctx, 362, 59, w, 1, '#e8ffff'); D(ctx, '#1a4a5a', 362, 61, w, 1, 0);
  }

  LEG.draw = function (ctx, g, hot) {
    if (!Z) return;
    var t = Z.t + U.M.t * 0;
    var bgKind = (Z.stage === 'dig' || Z.stage === 'dig_won' || Z.stage === 'dig_lost') ? 'dig'
      : (Z.stage === 'arena' || Z.stage === 'arena_won' || Z.stage === 'arena_lost') ? 'arena'
        : (Z.stage === 'run' || Z.stage === 'run_lost') ? 'run' : 'grotto';
    backdrop(ctx, bgKind, U.M.t);
    var S = Extras.S();
    if (Z.stage === 'hub') {
      Art.panel(ctx, 40, 20, 400, 280, 'parch');
      T(ctx, 'THE SPECTRAL GROTTO', 240, 30, 'ink', 'center', null);
      T(ctx, 'BELOW THE K-11 TAVERN, WHERE LEGENDS GO TO BE HAUNTED.', 240, 42, 'brown', 'center', null);
      spectralChest(ctx, 240, 80, U.M.t, S.legend.runs > 0);
      if (window.Portraits) { Portraits.drawBust(ctx, 'ramsey', 54, 56, U.M.t, 1); btn(hot, ctx, 48, 100, 104, 16, 'TALK: RAMSEY', function () { Portraits.talkRamsey(); }); }
      var lines = ["ATHENA'S FORTUNE VOYAGE  -  THREE TRIALS", '1  THE RELIC DIG   FIND 3 SHARDS IN 9 DIGS', '2  THE ARENA   DUEL THE SPECTRAL QUARTERMASTER', '3  THE CARGO RUN   CARRY THE CHEST THROUGH GHOST FIRE'];
      lines.forEach(function (l, i) { T(ctx, l, 240, 128 + i * 12, i ? 'ink' : 'brown', 'center', null); });
      T(ctx, 'REWARD: THE CHEST OF LEGENDS', 240, 178, 'ink', 'center', null);
      T(ctx, '3000G+ PERSONAL  1500G HOARD  +120 XP PER GUILD', 240, 190, 'ink', 'center', null);
      T(ctx, S.legend.done ? 'GHOST SHIP AND OUTFIT SET: UNLOCKED' : 'FIRST CLEAR: SPECTRAL GHOST SHIP AND OUTFIT SET', 240, 202, S.legend.done ? 'green' : 'brown', 'center', null);
      T(ctx, 'RUNS COMPLETED ' + S.legend.runs, 240, 214, 'ink', 'center', null);
      btn(hot, ctx, 150, 232, 180, 22, 'SET SAIL', function () { initDig(); sfx('sail'); }, { color: 'gold' });
      btn(hot, ctx, 150, 262, 180, 18, 'BACK UPSTAIRS', function () { Extras.close(); });
      return;
    }
    if (Z.stage === 'dig' || Z.stage === 'dig_won' || Z.stage === 'dig_lost') {
      hud(ctx, 'THE RELIC DIG');
      Art.panel(ctx, 82, 72, 316, 216, 'dark');
      var MND = digMound(), DUG = digDug(), SHD = digShard();
      for (var i = 0; i < 24; i++) {
        var c = Z.cells[i], x = 90 + (i % 6) * 50, y = 80 + Math.floor(i / 6) * 50;
        ctx.drawImage(c.dug ? DUG : MND, x, y);
        if (c.dug && c.shard) {
          ctx.drawImage(SHD, x + 12, y + 8 + Math.round(Math.sin(U.M.t * 4 + i) * 1));
          var tw = Math.floor(U.M.t * 6 + i) % 4;
          P(ctx, '#ffffff', x + 8 + tw * 3, y + 10 + (tw & 1) * 4); P(ctx, '#9ffcff', x + 34 - tw * 2, y + 16 + (tw & 1) * 2);
        } else if (c.dug) {
          R(ctx, '#14100d', x + 14, y + 15, 18, 16);
          R(ctx, '#1d1838', x + 15, y + 16, 16, 14);
          T(ctx, String(c.n >= 99 ? '?' : c.n), x + 23, y + 18, c.n <= 1 ? '#ff6b5a' : c.n === 2 ? '#ffd166' : '#9ffcff', 'center', 'dark');
        }
      }
      T(ctx, 'DIGS LEFT ' + Z.digs + '   SHARDS ' + Z.found + '/3   TAP A MOUND', 240, 292, 'white', 'center');
      if (Z.stage === 'dig_won') { Art.panel(ctx, 120, 120, 240, 60, 'parch'); T(ctx, 'ALL SHARDS FOUND!', 240, 130, 'ink', 'center', null); btn(hot, ctx, 170, 150, 140, 18, 'TO THE ARENA', function () { initArena(); sfx('sail'); }); }
      if (Z.stage === 'dig_lost') { Art.panel(ctx, 120, 120, 240, 60, 'parch'); T(ctx, 'THE GROUND GIVES NO MORE.', 240, 130, 'ink', 'center', null); btn(hot, ctx, 170, 150, 140, 18, 'DIG AGAIN', function () { initDig(); }); }
      return;
    }
    if (Z.stage === 'arena' || Z.stage === 'arena_won' || Z.stage === 'arena_lost') {
      hud(ctx, 'THE ARENA');
      var laneOn = Z.lane === undefined ? 1 : Z.lane;
      LANE_Y.forEach(function (ly, i) {
        /* dithered lane groove + brass lane pip */
        for (var lx = 0; lx < W; lx++) { P(ctx, '#120d24', lx, ly + 29); if ((lx & 1) === 0) P(ctx, '#3d3468', lx, ly + 30); if ((lx % 4) === 0) P(ctx, '#6a5aa8', lx, ly + 31); }
        if (i === laneOn) { R(ctx, '#14100d', 0, ly + 27, 78, 5); R(ctx, '#d4a84f', 1, ly + 28, 76, 3); R(ctx, '#fff3b0', 2, ly + 28, 72, 1); for (var k2 = 78; k2 < 96; k2 += 6) P(ctx, '#d4a84f', k2, ly + 29); }
        R(ctx, '#14100d', 8, ly + 23, 6, 10); R(ctx, i === laneOn ? '#d4a84f' : '#4a4468', 9, ly + 24, 4, 8); if (i === laneOn) P(ctx, '#fffbe0', 9, ly + 24);
      });
      Z.warn.forEach(function (w) {
        var wl = Math.floor(w.t * 12) % 2;
        D(ctx, wl ? '#c1121f' : '#7a0c14', 0, LANE_Y[w.lane] - 22, W, 48, wl);
        R(ctx, wl ? '#ff6b5a' : '#c1121f', 0, LANE_Y[w.lane] - 22, W, 2); R(ctx, wl ? '#ff6b5a' : '#c1121f', 0, LANE_Y[w.lane] + 24, W, 2);
        T(ctx, '!', 240, LANE_Y[w.lane] - 14, '#fff3b0', 'center', 'dark');
      });
      Z.hits.forEach(function (h) {
        var k3 = Math.max(0, Math.min(1, h.t / 0.3));
        D(ctx, k3 > 0.5 ? '#fff275' : '#e0a93a', 0, LANE_Y[h.lane] - 10, W, 24, Math.floor(h.t * 20) & 1);
        R(ctx, '#fffbe0', 0, LANE_Y[h.lane] - 10, W, 2); R(ctx, '#fffbe0', 0, LANE_Y[h.lane] + 12, W, 2);
      });
      /* boss: hooded spectral quartermaster, facing the player */
      var bx = 396, by = 210;
      var stunned = Z.stun > 0 && Z.state === 'stunned';
      var bf = 'idle';
      if (Z.state === 'warn') bf = 'windup';
      else if (stunned) bf = Math.floor(U.M.t * 7) % 2 ? 'stun0' : 'stun1';
      else if (Z.swing > 0) bf = 'strike';
      ctx.drawImage(bossShadow(), bx - 36, by + 20);
      ctx.drawImage(bossSprite(bf === 'idle' ? (Math.floor(U.M.t * 2.4) % 2 ? 'idle1' : 'idle0') : bf), bx - 42, by - 64 + (bf === 'idle' ? Math.round(Math.sin(U.M.t * 2.4) * 1.5) : 0));
      if (Z.stun > 0) T(ctx, '[A] STRIKE!', bx - 4, by - 72, 'gold', 'center', 'dark');
      /* player */
      var px = 90, py = LANE_Y[laneOn];
      ctx.drawImage(spr('pshadow', 44, 12, function (g) { ellShadow(g, 22, 0, 18, 10, 'rgba(6,4,14,.55)'); }, false), px - 22, py + 24);
      if (Z.inv <= 0 || Math.floor(U.M.t * 14) % 2) { var fr = Art.pirate.right || Art.pirate.down; ctx.drawImage(fr[Math.floor(U.M.t * 6) % 4] || fr[0], 0, 0, 48, 64, px - 16, py - 39, 32, 40); }
      if (Z.swing > 0) {
        var prog = 1 - Math.max(0, Math.min(1, Z.swing / 0.25));
        ctx.drawImage(slashSprite(prog < 0.34 ? 0 : prog < 0.68 ? 1 : 2), px + 6, py - 36);
      }
      for (var h2 = 0; h2 < 3; h2++) drawHeart(ctx, 16 + h2 * 12, 46, h2 < Z.hp);
      bossName(ctx, 'QUARTERMASTER', Z.bhp, 6, '#a259ff');
      if (Z.stage === 'arena_won') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'THE QUARTERMASTER FADES!', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'TO THE CARGO RUN', function () { initRun(); sfx('sail'); }); }
      if (Z.stage === 'arena_lost') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'YOU WERE SLAMMED DOWN.', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'REMATCH', function () { initArena(); }); }
      return;
    }
    if (Z.stage === 'run' || Z.stage === 'run_lost') {
      hud(ctx, 'THE CARGO RUN');
      var runOn = Z.lane === undefined ? 1 : Z.lane;
      LANE_Y.forEach(function (ly, i) {
        /* brass lane edge + scrolling plank highlight streaks */
        for (var s = 0; s < W; s += 40) { var sx = ((s - Math.floor(Z.dist * 120)) % W + W) % W; R(ctx, '#d4a84f', sx, ly + 33, 14, 1); P(ctx, '#fff3b0', sx + 12, ly + 33); }
        if (i === runOn) { R(ctx, '#14100d', 0, ly + 35, 64, 4); R(ctx, '#d4a84f', 1, ly + 36, 62, 2); P(ctx, '#fff3b0', 4, ly + 36); }
      });
      Z.obs.forEach(function (o) {
        var oy = LANE_Y[o.lane];
        if (o.coin) {
          if (!o.hit) {
            ctx.drawImage(coinSprite(Math.floor(U.M.t * 6) & 1), Math.round(o.x - 8), oy - 14 + Math.round(Math.sin(U.M.t * 5 + o.x * 0.1) * 2));
            D(ctx, 'rgba(255,224,138,.30)', o.x - 9, oy + 2, 18, 4, 0);
          }
        } else {
          ctx.drawImage(fireSprite(Math.floor(U.M.t * 10 + o.x * 0.05) % 3), Math.round(o.x - 11), oy - 20);
          D(ctx, 'rgba(79,216,230,.32)', o.x - 12, oy + 6, 24, 5, Math.floor(U.M.t * 12) & 1);
        }
      });
      var rx = 90, ry = LANE_Y[runOn];
      ctx.drawImage(spr('pshadow', 44, 12, function (g) { ellShadow(g, 22, 0, 18, 10, 'rgba(6,4,14,.55)'); }, false), rx - 22, ry + 24);
      if (Z.inv <= 0 || Math.floor(U.M.t * 14) % 2) {
        var f2 = Art.pirate.right || Art.pirate.down;
        ctx.drawImage(f2[Math.floor(U.M.t * 8) % 4] || f2[0], 0, 0, 48, 64, rx - 16, ry - 39, 32, 40);
        spectralChest(ctx, rx - 2, ry - 56 + Math.round(Math.sin(U.M.t * 8) * 1), U.M.t, false);
      }
      for (var h3 = 0; h3 < 3; h3++) drawHeart(ctx, 16 + h3 * 12, 46, h3 < Z.hp);
      T(ctx, 'COINS ' + Z.coins, 470, 44, 'gold', 'right');
      Art.panel(ctx, 356, 54, 118, 12, 'dark');
      R(ctx, 361, 58, 108, 5, '#0c141c');
      var dw = Math.max(0, Math.round(106 * Z.dist / Z.limit));
      R(ctx, 362, 59, dw, 3, '#4fd8e6'); R(ctx, 362, 59, dw, 1, '#e8ffff'); D(ctx, '#1a4a5a', 362, 61, dw, 1, 0);
      if (Z.stage === 'run_lost') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'THE CHEST WAS DROPPED.', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'RUN AGAIN', function () { initRun(); }); }
      return;
    }
    if (Z.stage === 'finale') {
      var o = Math.min(1, Z.t / 1.2);
      Art.panel(ctx, 60, 20, 360, 280, 'parch');
      T(ctx, 'THE CHEST OF LEGENDS', 240, 30, 'ink', 'center', null);
      spectralChest(ctx, 240, 100, Z.t, o > 0.4);
      var r = Z.reward || { gold: 0, hoard: 0 };
      T(ctx, '+' + r.gold + 'g PERSONAL   +' + r.hoard + 'g CREW HOARD', 240, 160, 'ink', 'center', null);
      T(ctx, '+120 XP IN EVERY GUILD', 240, 174, 'brown', 'center', null);
      if (r.first) { T(ctx, 'SPECTRAL GHOST SHIP LIVERY UNLOCKED', 240, 196, 'ink', 'center', null); T(ctx, 'SPECTRAL COAT AND HAT UNLOCKED', 240, 208, 'ink', 'center', null); T(ctx, 'FIND THEM AT THE SHIPWRIGHT AND CLOTHIER', 240, 222, 'brown', 'center', null); }
      btn(hot, ctx, 170, 262, 140, 20, 'LEGEND LIVES ON', function () { Z.stage = 'hub'; });
    }
  };
  Extras.register('legend', LEG);
  window.Legend = { dbg: function () { return Z; }, open: function () { Extras.open('legend'); } };
})();
