/* Keg Lords — Gungeon-grade Captain Boss Arena (js/boss-arena.js).
   Bounded 2D arena (380x210 playable floor inside the 480x320 GBA buffer) with 4 biome skins,
   destructible cover, 8-way movement + corner slide, committed dodge-roll with i-frames,
   GunVariants gun cadence, cutlass slash/parry, elemental counters, telegraphed bullet grammar,
   3-phase boss archetypes (gilded / shadow / ashen) and a compact non-overlapping HUD.
   Owned by js/minigame-shell.js for kind 'duel' and by Extras overlays via Minigame.openBoss(). */
(function () {
  'use strict';

  var OUT = '#14100d', BONE = '#efe3c6', BRASS = '#d4a84f', STEEL = '#9aa7b2';
  var PAL = (window.Viewport && window.Viewport.PAL) || {
    ink: OUT, panel: '#1c2226', panelTop: '#252d33', line: '#343e45', steel: STEEL, steelDk: '#5f6b74',
    steelLt: '#c5d0d8', brass: BRASS, brassDk: '#8a6a22', brassLt: '#f0d089', bone: BONE, boneDk: '#b9ad94', red: '#b04a3c'
  };
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var AR = { X: 50, Y: 58, W: 380, H: 210 };   /* playable floor inside the 480x320 GBA buffer */

  /* ---------------------------------------------------------------- pixel helpers */
  function cv(w, h) {
    var c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c;
  }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) {
    if (!col || w <= 0 || h <= 0) return;
    g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function mix(a, b, t) {
    function h2(s) { return parseInt(s.slice(1), 16); }
    var A = h2(a), B = h2(b);
    var r = Math.round(((A >> 16) & 255) + (((B >> 16) & 255) - ((A >> 16) & 255)) * t);
    var gg = Math.round(((A >> 8) & 255) + (((B >> 8) & 255) - ((A >> 8) & 255)) * t);
    var bl = Math.round((A & 255) + ((B & 255) - (A & 255)) * t);
    return '#' + ((1 << 24) + (r << 16) + (gg << 8) + bl).toString(16).slice(1);
  }
  function ramp(base) { return { d: mix(base, '#1a0f08', 0.52), b: base, m: mix(base, '#fff6d8', 0.24), h: mix(base, '#ffffff', 0.62) }; }
  function dith(g, col, x, y, w, h, lvl) {
    g.fillStyle = col; x = Math.round(x); y = Math.round(y);
    var lv = lvl === undefined ? 8 : lvl;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (BAYER[(y + j + 400) & 3][(x + i + 400) & 3] < lv) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function checker(g, col, x, y, w, h, ph) {
    g.fillStyle = col; x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
  }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy; th = th || 1;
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
      var t = rOut * rOut - y * y; if (t < 0) continue;
      var w = Math.sqrt(t), ti = rIn * rIn - y * y, wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        R(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1);
        R(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1);
      } else R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function disc(g, cx, cy, r, col) {
    for (var y = -r; y <= r; y++) {
      var t = r * r - y * y; if (t < 0) continue;
      var w = Math.sqrt(t);
      R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function dithDisc(g, col, cx, cy, r, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      if (BAYER[(cy + y + 400) & 3][(cx + x + 400) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function dithEllipse(g, col, cx, cy, rx, ry, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -ry; y <= ry; y++) {
      var ww = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.001))));
      for (var x = -ww; x <= ww; x++) {
        if (BAYER[(cy + y + 400) & 3][(cx + x + 400) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
  function outlined(w, h, fn) {
    var inner = cv(w, h); fn(gc(inner), w, h);
    var sil = cv(w, h), s = gc(sil); s.drawImage(inner, 0, 0);
    s.globalCompositeOperation = 'source-in'; s.fillStyle = OUT; s.fillRect(0, 0, w, h);
    var out = cv(w, h), o = gc(out);
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (var i = 0; i < d.length; i++) o.drawImage(sil, d[i][0], d[i][1]);
    o.drawImage(inner, 0, 0);
    return out;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hsh(a, b) {
    var n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function angDiff(a, b) { return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); }
  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function text(ctx, s, x, y, o) { if (window.Art) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art) Art.panel(ctx, x, y, w, h, k || 'hud'); }
  function fit(s, maxPx, sc) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(String(s || '').toUpperCase(), maxPx, sc || 1) : String(s || '').toUpperCase(); }

  /* ---------------------------------------------------------------- biomes */
  var BIOMES = {
    plenty: {
      name: 'SUN-BLEACHED RUINS', floor: ['#d9b26a', '#c99a54', '#b8843f', '#e8cd8a'], grout: '#5a3d22', groutHi: '#8a6436',
      wall: ['#8a6a4a', '#5a4030', '#c9a878'], accent: '#b04a3c', glow: '#ffd166', detail: 'sand', braces: ['#6a4a2a', '#d4a84f', '#fff2b0']
    },
    ancient: {
      name: 'MOSSY TEMPLE', floor: ['#5a6a4a', '#49583c', '#3a4632', '#7a8a5c'], grout: '#1a2216', groutHi: '#35422c',
      wall: ['#5a5f52', '#3a3f36', '#8a8f7a'], accent: '#6a8a3a', glow: '#f0d089', detail: 'moss', braces: ['#3a4632', '#d4a84f', '#fff2b0']
    },
    roar: {
      name: 'MAGMA BASALT', floor: ['#4a3a38', '#3a2c2b', '#2c2120', '#5f4a45'], grout: '#120c0c', groutHi: '#3a2826',
      wall: ['#3a2c2a', '#241a18', '#6a4a40'], accent: '#ff8a1c', glow: '#ff8a1c', detail: 'magma', braces: ['#2c2120', '#ff8a1c', '#ffd166']
    },
    frost: {
      name: 'GLACIER DECK', floor: ['#7a98a8', '#64808f', '#4e6676', '#a8c8d4'], grout: '#1c2a34', groutHi: '#33485a',
      wall: ['#4a5a66', '#2e3a44', '#8aa4b0'], accent: '#d4f0ff', glow: '#9ffcff', detail: 'ice', braces: ['#2e3a44', '#d4f0ff', '#ffffff']
    }
  };
  function biomeOf(region) {
    if (region === 'ancient' || region === 'wilds') return 'ancient';
    if (region === 'roar') return 'roar';
    if (region === 'frost') return 'frost';
    return 'plenty';
  }
  function regionOf(biome, orig) {
    if (biome === 'plenty') return orig === 'wilds' ? 'wilds' : 'shore';
    return biome;
  }

  /* ---------------------------------------------------------------- prop layouts (2-4 cover props + keg per arena) */
  var PROP_LAYOUT = {
    plenty: [['barrel', 96, 118], ['crate', 296, 126], ['pillar', 156, 84], ['keg', 166, 154]],
    ancient: [['crate', 92, 98], ['barrel', 300, 106], ['pillar', 206, 66], ['keg', 190, 150]],
    roar: [['barrel', 104, 132], ['crate', 286, 114], ['pillar', 190, 72], ['keg', 300, 152]],
    frost: [['crate', 100, 106], ['barrel', 292, 138], ['pillar', 212, 72], ['keg', 170, 140]]
  };

  /* ---------------------------------------------------------------- baked background per biome */
  var ART = {};
  function arenaBackground(biome) {
    var key = 'bg_' + biome; if (ART[key]) return ART[key];
    var pal = BIOMES[biome] || BIOMES.plenty;
    var c = cv(480, 320), g = gc(c);
    R(g, '#0b0e11', 0, 0, 480, 320);
    dith(g, '#151b20', 0, 0, 480, 320, 5);
    /* top border band (behind the compact HUD) */
    for (var bx = 0; bx < 480; bx += 24) {
      R(g, OUT, bx, 0, 1, 46); R(g, pal.wall[1], bx + 1, 2, 22, 40);
      dith(g, pal.wall[0], bx + 2, 4, 20, 36, 5);
      R(g, pal.wall[2], bx + 2, 3, 20, 1);
    }
    R(g, OUT, 0, 46, 480, 2); R(g, pal.wall[2], 0, 48, 480, 1);
    /* arena wall frame */
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H;
    R(g, OUT, fx0 - 8, fy0 - 8, fw + 16, fh + 16);
    R(g, pal.wall[1], fx0 - 6, fy0 - 6, fw + 12, fh + 12);
    /* wall bricks around the floor */
    var wy, wx, bh = 6;
    for (wy = fy0 - 6; wy < fy0; wy += bh) {
      var off = (((wy - fy0) / bh) & 1) ? -9 : 0;
      for (wx = fx0 - 6 + off; wx < fx0 + fw + 6; wx += 18) {
        var q = hsh(wx + 7, wy + 13);
        var x1 = Math.min(fx0 + fw + 6, wx + 17), x0 = Math.max(fx0 - 6, wx);
        if (x1 - x0 < 2) continue;
        R(g, pal.wall[q < 0.4 ? 1 : q < 0.8 ? 0 : 2], x0, wy, x1 - x0, bh - 1);
        R(g, OUT, x0, wy + bh - 1, x1 - x0, 1); R(g, OUT, x0, wy, 1, bh - 1);
        if (q > 0.78) R(g, pal.wall[2], x0 + 1, wy, Math.max(2, (x1 - x0) - 2), 1);
      }
    }
    for (wy = fy0 + fh; wy < fy0 + fh + 6; wy += bh) {
      var off2 = (((wy - fy0 - fh) / bh) & 1) ? -9 : 0;
      for (wx = fx0 - 6 + off2; wx < fx0 + fw + 6; wx += 18) {
        var q2 = hsh(wx + 11, wy + 29);
        var x12 = Math.min(fx0 + fw + 6, wx + 17), x02 = Math.max(fx0 - 6, wx);
        if (x12 - x02 < 2) continue;
        R(g, pal.wall[q2 < 0.4 ? 1 : q2 < 0.8 ? 0 : 2], x02, wy, x12 - x02, bh - 1);
        R(g, OUT, x02, wy, x12 - x02, 1); R(g, OUT, x02, wy, 1, bh - 1);
      }
    }
    for (wx = fx0 - 6; wx < fx0; wx += 6) {
      for (wy = fy0; wy < fy0 + fh; wy += 12) {
        var q3 = hsh(wx + 3, wy + 17);
        R(g, pal.wall[q3 < 0.5 ? 1 : 0], wx, wy, 5, 11);
        R(g, OUT, wx, wy + 11, 6, 1); R(g, pal.wall[2], wx + 1, wy + 8, 4, 1);
      }
    }
    for (wx = fx0 + fw; wx < fx0 + fw + 6; wx += 6) {
      for (wy = fy0; wy < fy0 + fh; wy += 12) {
        var q4 = hsh(wx + 5, wy + 19);
        R(g, pal.wall[q4 < 0.5 ? 1 : 0], wx, wy, 5, 11);
        R(g, OUT, wx, wy + 11, 6, 1); R(g, pal.wall[2], wx + 1, wy + 8, 4, 1);
      }
    }
    /* flagstone floor: 10 x 7 tiles, 4-tone dithered ramp, ink grout */
    var cols = 10, rows = 7, tw = fw / cols, th = fh / rows;
    for (var ty = 0; ty < rows; ty++) {
      for (var tx = 0; tx < cols; tx++) {
        var x0 = fx0 + Math.round(tx * tw), y0 = fy0 + Math.round(ty * th);
        var xEnd = fx0 + Math.round((tx + 1) * tw), yEnd = fy0 + Math.round((ty + 1) * th);
        var w = xEnd - x0, h = yEnd - y0;
        var hh = hsh(tx * 13 + biome.length * 7, ty * 17 + 5);
        var ci = hh < 0.25 ? 0 : hh < 0.55 ? 1 : hh < 0.82 ? 2 : 3;
        R(g, pal.floor[ci], x0, y0, w, h);
        R(g, pal.floor[Math.min(3, ci + 1)], x0 + 1, y0 + 1, w - 2, 1);
        R(g, pal.floor[Math.max(0, ci - 1)], x0 + 1, y0 + h - 2, w - 2, 1);
        dith(g, pal.floor[ci > 0 ? ci - 1 : 0], x0 + 2, y0 + 2, w - 4, h - 4, 2 + ((hh * 9) | 0) % 3);
        if (hh > 0.70) {
          var c0x = x0 + 4 + Math.round(hh * 9), c0y = y0 + 4;
          line(g, c0x, c0y, c0x + 7, c0y + 8, pal.grout, 1);
          line(g, c0x + 7, c0y + 8, c0x + 3, c0y + 15, pal.grout, 1);
        }
        R(g, OUT, x0, y0, w, 1); R(g, OUT, x0, y0, 1, h);
        R(g, pal.groutHi, x0 + 1, y0 + 1, w - 2, 1); R(g, pal.groutHi, x0 + 1, y0 + 1, 1, h - 2);
      }
    }
    /* biome dressing (ancient is the only green biome; roar and frost stay green-free) */
    var i, j, px, py2, q5;
    if (pal.detail === 'sand') {
      for (i = 0; i < 16; i++) {
        px = fx0 + 10 + Math.round(hsh(i * 7 + 1, 3) * (fw - 20));
        py2 = fy0 + 8 + Math.round(hsh(i * 11 + 5, 9) * (fh - 16));
        dithEllipse(g, '#efe0aa', px, py2, 9 + (i % 3) * 3, 4, 5);
        checker(g, pal.floor[3], px - 6, py2 - 1, 12, 2, i & 1);
        if (i % 4 === 0) { PX(g, '#b04a3c', px + 3, py2 + 1); PX(g, '#fff6d8', px + 3, py2); }
      }
    } else if (pal.detail === 'moss') {
      for (i = 0; i < 18; i++) {
        px = fx0 + 8 + Math.round(hsh(i * 9 + 2, 7) * (fw - 16));
        py2 = fy0 + 8 + Math.round(hsh(i * 5 + 3, 11) * (fh - 16));
        dithEllipse(g, '#5f7a36', px, py2, 8 + (i % 4) * 3, 4, 5);
        dithEllipse(g, '#7a9a46', px - 2, py2 - 1, 4 + (i % 3) * 2, 2, 4);
        if (i % 3 === 0) { R(g, '#3d5a2a', px, py2, 1, 4); PX(g, '#9fbf62', px, py2 - 1); }
      }
    } else if (pal.detail === 'magma') {
      for (i = 0; i < 10; i++) {
        px = fx0 + 14 + Math.round(hsh(i * 7 + 4, 5) * (fw - 28));
        py2 = fy0 + 12 + Math.round(hsh(i * 13 + 1, 8) * (fh - 24));
        line(g, px - 12, py2, px, py2 + 5, '#c2451a', 2);
        line(g, px, py2 + 5, px + 13, py2 + 1, '#8a2a12', 2);
        line(g, px - 10, py2, px, py2 + 4, '#ff8a1c', 1);
        line(g, px + 1, py2 + 5, px + 11, py2 + 2, '#ffd166', 1);
        dithDisc(g, '#8a2a12', px, py2 + 3, 9, 3);
        dithDisc(g, '#ff8a1c', px, py2 + 3, 5, 3);
      }
      /* basalt rim chips, no green */
      for (i = 0; i < 24; i++) {
        px = fx0 + 6 + Math.round(hsh(i * 3 + 9, 2) * (fw - 12));
        py2 = fy0 + 6 + Math.round(hsh(i * 17 + 3, 4) * (fh - 12));
        R(g, '#241a18', px, py2, 2, 1); PX(g, '#6a4a40', px, py2);
      }
    } else if (pal.detail === 'ice') {
      for (i = 0; i < 12; i++) {
        px = fx0 + 14 + Math.round(hsh(i * 7 + 6, 3) * (fw - 28));
        py2 = fy0 + 12 + Math.round(hsh(i * 11 + 2, 7) * (fh - 24));
        line(g, px - 14, py2 - 4, px + 6, py2 + 2, '#cfeaf4', 1);
        line(g, px + 6, py2 + 2, px + 15, py2 - 3, '#9abccc', 1);
        line(g, px - 4, py2 + 5, px + 10, py2 + 9, '#3e5868', 1);
        dithEllipse(g, '#d4f0ff', px, py2, 8, 3, 4);
      }
    }
    /* grounded perimeter shadows inside the floor */
    dith(g, '#000000', fx0, fy0, fw, 8, 7);
    dith(g, '#000000', fx0, fy0 + fh - 6, fw, 6, 6);
    dith(g, '#000000', fx0, fy0, 5, fh, 6);
    dith(g, '#000000', fx0 + fw - 5, fy0, 5, fh, 6);
    /* corner brazier bowls (flames draw live) */
    var corners = [[12, 12], [AR.W - 12, 12], [12, AR.H - 12], [AR.W - 12, AR.H - 12]];
    for (i = 0; i < corners.length; i++) {
      var sx = fx0 + corners[i][0], sy = fy0 + corners[i][1];
      dithDisc(g, '#000000', sx, sy + 4, 11, 8);
      disc(g, sx, sy + 2, 8, OUT); disc(g, sx, sy + 1, 7, pal.wall[0]); disc(g, sx - 1, sy - 1, 5, pal.wall[2]);
      ring(g, sx, sy + 2, 8, 7, BRASS); ring(g, sx, sy + 2, 5, 4, '#8a6a22');
      R(g, OUT, sx - 3, sy - 5, 7, 3); R(g, '#5f6b74', sx - 2, sy - 4, 5, 2); PX(g, BRASS, sx - 1, sy - 4);
      R(g, OUT, sx - 4, sy + 8, 9, 3); R(g, '#3a2a1a', sx - 3, sy + 8, 7, 2);
    }
    ART[key] = c; return c;
  }

  /* ---------------------------------------------------------------- destructible cover sprites */
  function propSprite(type, biome, cracked) {
    var key = 'prop_' + type + '_' + biome + (cracked ? '_c' : '');
    if (ART[key]) return ART[key];
    var pal = BIOMES[biome] || BIOMES.plenty, c;
    if (type === 'pillar') {
      c = outlined(26, 42, function (g) {
        var st = [pal.wall[1], pal.wall[0], pal.wall[2], mix(pal.wall[2], '#ffffff', 0.35)];
        R(g, st[0], 4, 40, 18, 2);
        R(g, st[1], 3, 36, 20, 5); R(g, st[2], 4, 35, 18, 2); R(g, st[3], 5, 35, 8, 1);
        R(g, st[1], 6, 8, 14, 28); R(g, st[0], 6, 8, 3, 28); R(g, st[2], 16, 8, 4, 28); R(g, st[3], 17, 9, 2, 24);
        dith(g, st[0], 10, 12, 7, 22, 5);
        R(g, st[0], 3, 4, 20, 5); R(g, st[2], 4, 3, 18, 2); R(g, st[3], 5, 3, 9, 1);
        R(g, OUT, 6, 9, 14, 1);
        for (var k = 0; k < 5; k++) { R(g, st[0], 8 + (k % 3) * 3, 13 + k * 4, 2, 1); }
        if (cracked) {
          line(g, 9, 12, 14, 20, OUT, 1); line(g, 14, 20, 11, 29, OUT, 1); line(g, 14, 20, 18, 26, OUT, 1);
          line(g, 10, 13, 14, 19, '#fff6d8', 1); PX(g, pal.accent, 14, 21);
        }
      });
    } else if (type === 'barrel') {
      c = outlined(20, 28, function (g) {
        var wd = ['#24160c', '#4a2f1b', '#8a5a30', '#d2a26a'];
        for (var y = 2; y < 27; y++) {
          var t = (y - 2) / 25, half = Math.round(9 * (0.72 + 0.28 * Math.sin(Math.PI * t)));
          R(g, t < 0.35 ? wd[2] : t < 0.72 ? wd[1] : wd[0], 10 - half, y, half * 2, 1);
          if (y % 4 === 0) checker(g, wd[2], 10 - half + 1, y, half * 2 - 2, 1, (y >> 2) & 1);
        }
        for (var s = -1; s <= 1; s++) for (var yy = 4; yy < 26; yy += 2) R(g, wd[0], 10 + s * 5, yy, 1, 1);
        [[3, 6], [3, 21]].forEach(function (b) {
          R(g, OUT, 2, b[1] - 1, 16, 5); R(g, '#5f6b74', 3, b[1], 14, 3); R(g, '#c5d0d8', 4, b[1], 6, 1);
        });
        R(g, wd[3], 4, 3, 8, 1); R(g, wd[2], 12, 4, 3, 1);
      });
    } else if (type === 'crate') {
      c = outlined(24, 24, function (g) {
        var wd = ['#24160c', '#4a2f1b', '#8a5a30', '#d2a26a'];
        R(g, wd[1], 1, 2, 22, 21); R(g, wd[2], 2, 3, 20, 9); R(g, wd[0], 2, 13, 20, 9);
        for (var y = 4; y < 22; y += 5) { R(g, OUT, 2, y, 20, 1); R(g, wd[2], 3, y + 1, 18, 1); }
        R(g, OUT, 2, 2, 2, 21); R(g, wd[3], 3, 3, 1, 19); R(g, OUT, 20, 2, 2, 21); R(g, wd[2], 20, 3, 1, 19);
        line(g, 3, 4, 20, 21, OUT, 3); line(g, 3, 4, 20, 21, wd[2], 1);
        [[4, 4], [18, 4], [4, 19], [18, 19]].forEach(function (p) { R(g, STEEL, p[0], p[1], 2, 2); PX(g, BONE, p[0], p[1]); });
        dith(g, wd[0], 2, 18, 20, 5, 5);
      });
    } else if (type === 'keg') {
      c = outlined(22, 30, function (g) {
        var rd = ['#3a1216', '#8a2a2c', '#e0594a', '#ffc2b0'];
        for (var y = 3; y < 29; y++) {
          var t = (y - 3) / 25, half = Math.round(10 * (0.72 + 0.28 * Math.sin(Math.PI * t)));
          R(g, t < 0.35 ? rd[2] : t < 0.72 ? rd[1] : rd[0], 11 - half, y, half * 2, 1);
          if (y % 3 === 0) checker(g, rd[3], 11 - half + 2, y, half * 2 - 4, 1, (y >> 1) & 1);
          R(g, OUT, 11 - half, y, 1, 1); R(g, OUT, 11 + half - 1, y, 1, 1);
        }
        [[4, 7], [4, 22]].forEach(function (b) {
          R(g, OUT, 1, b[1] - 1, 20, 5); R(g, '#8a6a22', 2, b[1], 18, 3); R(g, BRASS, 3, b[1], 10, 1); PX(g, '#fff6d8', 4, b[1]);
        });
        disc(g, 11, 15, 4, OUT); disc(g, 11, 15, 3, BONE); R(g, OUT, 9, 14, 2, 2); R(g, OUT, 12, 14, 2, 2); R(g, OUT, 10, 17, 3, 1);
        R(g, '#5a2f12', 9, 2, 5, 2); R(g, '#2b2118', 10, 0, 3, 2);
      });
    } else if (type === 'coin') {
      c = outlined(9, 9, function (g) { disc(g, 4, 4, 3, '#c9a227'); disc(g, 4, 4, 2, '#ffd166'); PX(g, '#fff6d8', 3, 2); PX(g, '#8a6a22', 4, 5); });
    } else {
      c = outlined(10, 12, function (g) {
        R(g, '#5f6b74', 2, 2, 6, 9); R(g, '#9aa7b2', 3, 2, 3, 8); R(g, BONE, 3, 3, 2, 1);
        R(g, BRASS, 2, 1, 6, 2); R(g, '#fff6d8', 3, 1, 2, 1); R(g, '#8a6a22', 2, 9, 6, 2);
      });
    }
    ART[key] = c; return c;
  }

  /* ---------------------------------------------------------------- hero + boss sprites */
  function heroArt() {
    if (ART.hero) return ART.hero;
    var frames = [];
    for (var f = 0; f < 3; f++) {
      frames.push(outlined(28, 34, function (g) {
        var cx = 14, bob = f === 1 ? 1 : 0;
        R(g, '#2b2118', cx - 7, 24 + bob, 5, 8); R(g, '#3d2c1e', cx + 2, 24 + bob, 5, 8);
        R(g, '#14100d', cx - 8, 30, 7, 3); R(g, '#14100d', cx + 1, 30, 7, 3);
        if (f === 2) {
          /* tucked roll ball pose */
          R(g, '#7a2f2f', cx - 8, 14, 17, 14); R(g, '#a8433a', cx - 7, 15, 14, 8); R(g, '#c9604e', cx - 5, 16, 5, 4);
          dith(g, '#4a1c1e', cx - 8, 22, 17, 6, 6);
          R(g, '#2a2330', cx - 9, 10, 18, 5); R(g, '#3f3448', cx - 7, 8, 14, 3); R(g, BRASS, cx - 9, 14, 18, 1);
          R(g, '#c9936a', cx - 4, 14, 8, 5); PX(g, OUT, cx - 2, 16); PX(g, OUT, cx + 2, 16);
          R(g, '#c9d6da', cx + 6, 9, 3, 12); PX(g, '#ffffff', cx + 7, 11);
        } else {
          R(g, '#7a2f2f', cx - 8, 12 + bob, 16, 14); R(g, '#a8433a', cx - 7, 13 + bob, 14, 8); R(g, '#c9604e', cx - 5, 14 + bob, 4, 5);
          dith(g, '#4a1c1e', cx - 8, 20 + bob, 16, 6, 6);
          R(g, '#2b2118', cx - 8, 20 + bob, 16, 2); R(g, BRASS, cx - 2, 20 + bob, 4, 2); PX(g, '#fff6d8', cx - 1, 20 + bob);
          R(g, '#7a2f2f', cx - 11, 14 + bob, 3, 9); R(g, '#a8433a', cx - 11, 15 + bob, 1, 6);
          R(g, '#7a2f2f', cx + 8, 14 + bob, 3, 9); R(g, BONE, cx + 8, 23 + bob, 3, 3);
          R(g, '#c9936a', cx - 6, 4 + bob, 12, 9); R(g, '#e0b48a', cx - 5, 5 + bob, 9, 4); R(g, '#f0c9a4', cx - 4, 5 + bob, 3, 2);
          R(g, '#2b2118', cx - 6, 10 + bob, 12, 3);
          PX(g, OUT, cx - 3, 8 + bob); PX(g, OUT, cx + 2, 8 + bob);
          R(g, '#2a2330', cx - 10, 1 + bob, 20, 4); R(g, '#3f3448', cx - 8, -1 + bob, 16, 3); R(g, '#5a4a66', cx - 6, -1 + bob, 8, 1);
          R(g, BRASS, cx - 10, 3 + bob, 20, 1); PX(g, '#f0d089', cx, 0 + bob);
          R(g, '#3a2a1a', cx + 9, 18 + bob, 9, 3); R(g, '#5f6b74', cx + 13, 17 + bob, 7, 2); R(g, STEEL, cx + 16, 14 + bob, 2, 4); PX(g, '#fff6d8', cx + 17, 13 + bob);
        }
      }));
    }
    ART.hero = frames; return frames;
  }

  function bossArt(variant) {
    var key = 'boss_' + variant; if (ART[key]) return ART[key];
    var pal = variant === 'shadow' ? ['#1c1028', '#3a2456', '#6a3f8a', '#a97aca', '#e8d4ff']
      : variant === 'ashen' ? ['#2a100a', '#5a1c0e', '#c2451a', '#ff8a1c', '#ffd166']
        : ['#3a2808', '#6a4c14', '#e0a93a', '#ffd166', '#fff6d8'];
    function paint(g, f, flash) {
      function c(col, ink) { return flash ? (ink ? OUT : '#fff6d8') : col; }
      var cx = 26, lean = f === 1 ? 2 : f === 2 ? -3 : 0, bob = f === 1 ? -1 : 0;
      if (variant === 'gilded') {
        /* cape */
        if (f === 1) { R(g, c('#4a1420'), cx - 20, 18, 12, 36); dith(g, c('#8a2a2c'), cx - 19, 22, 10, 28, 5); }
        /* boots + legs */
        R(g, c('#24160c'), cx - 10, 46, 6, 12); R(g, c('#3a2415'), cx + 4, 46, 6, 12);
        R(g, c(OUT, true), cx - 12, 56, 10, 5); R(g, c('#2b2118'), cx - 11, 57, 8, 3);
        R(g, c(OUT, true), cx + 2, 56, 10, 5); R(g, c('#2b2118'), cx + 3, 57, 8, 3);
        /* coat body */
        R(g, c('#3a1820'), cx - 12, 26 + bob, 24, 22); R(g, c('#6a2a2e'), cx - 11, 27 + bob, 22, 14);
        R(g, c('#8a3a36'), cx - 9, 28 + bob, 7, 8); dith(g, c('#2a1018'), cx - 12, 40 + bob, 24, 8, 6);
        R(g, c(BRASS), cx - 12, 37 + bob, 24, 2); R(g, c('#fff6d8'), cx - 1, 37 + bob, 3, 2);
        /* ribs / chest */
        for (var rb = 0; rb < 4; rb++) {
          var ry = 28 + rb * 3 + bob, rw = 7 - Math.abs(rb - 1.5) * 1.5;
          R(g, c(BONE), cx - rw, ry, rw * 2, 2); R(g, c('#b9ad94'), cx - rw + 1, ry + 1, rw * 2 - 2, 1);
        }
        /* shoulder plates with gold trim */
        [-1, 1].forEach(function (s) {
          var sx = cx + s * 13;
          R(g, c(OUT, true), sx - 5, 22 + bob, 11, 9); R(g, c('#6a4c14'), sx - 4, 23 + bob, 9, 7);
          R(g, c('#e0a93a'), sx - 4, 23 + bob, 5, 2); R(g, c('#fff6d8'), sx - 3, 23 + bob, 2, 1);
          R(g, c('#3a1820'), cx + s * 12 - (s > 0 ? 0 : 4), 30 + bob, 5, 15);
        });
        /* skull + jaw */
        var hy = 6 + bob;
        R(g, c(OUT, true), cx - 9, hy, 18, 17); R(g, c(BONE), cx - 8, hy + 1, 16, 14);
        R(g, c('#fff6d8'), cx - 7, hy + 1, 8, 5); R(g, c('#b9ad94'), cx + 2, hy + 8, 6, 4);
        R(g, c('#141824', true), cx - 6, hy + 6, 4, 4); R(g, c('#141824', true), cx + 2, hy + 6, 4, 4);
        R(g, c('#ffd166'), cx - 5, hy + 7, 2, 2); R(g, c('#ffd166'), cx + 3, hy + 7, 2, 2);
        R(g, c(OUT, true), cx - 1, hy + 9, 3, 3);
        for (var tt = 0; tt < 5; tt++) R(g, c('#fff6d8'), cx - 5 + tt * 2, hy + 13, 1, 2);
        /* tricorn with gold crest */
        R(g, c(OUT, true), cx - 13, hy - 2, 26, 3); R(g, c('#241a20'), cx - 13, hy - 7, 26, 5);
        R(g, c('#3f2a34'), cx - 11, hy - 10, 22, 4); R(g, c('#e0a93a'), cx - 13, hy - 2, 26, 1);
        R(g, c('#6a3f20'), cx - 15, hy - 8, 4, 4); R(g, c('#6a3f20'), cx + 12, hy - 8, 4, 4);
        R(g, c(BRASS), cx - 3, hy - 13, 6, 4); R(g, c('#fff6d8'), cx - 1, hy - 14, 3, 2);
        /* cutlass arm */
        var ax = cx + 13, ay = 30 + bob, hx = ax + 3, hy2 = f === 1 ? ay + 2 : ay + 14;
        R(g, c(OUT, true), ax - 1, ay, 6, 14); R(g, c(BONE), ax, ay + 1, 4, 12);
        R(g, c(OUT, true), hx - 1, hy2 - 1, 6, 5); R(g, c(BONE), hx, hy2, 4, 3);
        var bx = hx + 2, by = hy2 + 1, tx = f === 1 ? bx + 13 : bx + 14, ty = f === 1 ? by - 26 : by + 12;
        line(g, bx, by, tx, ty, c(OUT, true), 4); line(g, bx, by, tx, ty, c('#d9e4e8'), 2); line(g, bx, by, tx, ty, c('#ffffff'), 1);
        R(g, c(OUT, true), bx - 2, by - 2, 5, 5); R(g, c('#e0a93a'), bx - 1, by - 1, 3, 3);
        if (f === 1 && !flash) {
          R(g, '#fff6d8', tx - 4, ty, 9, 1); R(g, '#fff6d8', tx, ty - 4, 1, 9); PX(g, '#ffffff', tx, ty);
        }
      } else if (variant === 'shadow') {
        /* hooded spectral captain with ink wisps and scythe */
        R(g, c('#1c1028'), cx - 15, 24 + bob, 30, 30);
        dith(g, c('#3a2456'), cx - 14, 28 + bob, 28, 22, 5);
        R(g, c('#6a3f8a'), cx - 9, 30 + bob, 6, 18);
        /* tattered hem */
        for (var hx2 = -14; hx2 < 14; hx2 += 4) { var hlen = 6 + Math.round(hsh(hx2 + 20, f) * 8); R(g, c('#1c1028'), cx + hx2, 52 + bob, 3, hlen); R(g, c('#3a2456'), cx + hx2, 52 + bob, 1, Math.max(2, hlen - 3)); }
        /* arms + claws */
        R(g, c('#3a2456'), cx - 18, 28 + bob, 8, 6); R(g, c('#6a3f8a'), cx - 19, 30 + bob, 4, 3);
        R(g, c('#3a2456'), cx + 11, 28 + bob, 8, 6); R(g, c('#6a3f8a'), cx + 13, 30 + bob, 4, 3);
        /* hood */
        var hy3 = 4 + bob;
        R(g, c('#1c1028'), cx - 13, hy3 + 2, 26, 22); R(g, c('#3a2456'), cx - 11, hy3 + 3, 22, 12); R(g, c('#6a3f8a'), cx - 8, hy3 + 4, 9, 5);
        R(g, c('#120a1c'), cx - 8, hy3 + 10, 16, 11);
        R(g, c('#e8b6ff'), cx - 5, hy3 + 13, 3, 3); R(g, c('#e8b6ff'), cx + 2, hy3 + 13, 3, 3);
        PX(g, c('#ffffff'), cx - 4, hy3 + 13); PX(g, c('#ffffff'), cx + 3, hy3 + 13);
        for (var tt2 = 0; tt2 < 4; tt2++) R(g, c('#a97aca'), cx - 4 + tt2 * 3, hy3 + 20, 1, 3);
        /* scythe */
        var sx0 = cx + 16, sy0 = f === 1 ? 14 : 22;
        line(g, sx0, sy0, sx0 + 2, sy0 + 36, c(OUT, true), 4); line(g, sx0, sy0, sx0 + 2, sy0 + 36, c('#5a4a3a'), 2);
        for (var bi = 0; bi < 14; bi++) {
          var ba = -0.5 + bi * 0.14, bx2 = sx0 + 2 + Math.cos(ba) * 15, by2 = sy0 + Math.sin(ba) * 9 - 1;
          R(g, c(OUT, true), Math.round(bx2) - 1, Math.round(by2) - 1, 3, 3);
          PX(g, c('#e8d4ff'), Math.round(bx2), Math.round(by2));
        }
        if (f === 1 && !flash) { PX(g, '#ffffff', sx0 + 16, sy0 - 2); R(g, '#e8d4ff', sx0 + 14, sy0, 5, 1); }
      } else {
        /* Ashen / Spectral Lord: horned burning skull crown, magma-cracked armor, ember core */
        R(g, c('#241410'), cx - 15, 24 + bob, 30, 30);
        dith(g, c('#5a1c0e'), cx - 14, 30 + bob, 28, 20, 5);
        for (var fm = 0; fm < 5; fm++) { var fx2 = cx - 12 + fm * 6, fh = 4 + ((fm * 3 + f) % 3) * 3; R(g, c('#c2451a'), fx2, 50 + bob, 3, fh); PX(g, c('#ffd166'), fx2 + 1, 51 + bob + fh); }
        /* shoulder spikes */
        [-1, 1].forEach(function (s) {
          var sx = cx + s * 14;
          R(g, c(OUT, true), sx - 5, 22 + bob, 11, 10); R(g, c('#5a1c0e'), sx - 4, 23 + bob, 9, 8);
          R(g, c('#c2451a'), sx - 3, 23 + bob, 5, 2);
          for (var sp = 0; sp < 3; sp++) R(g, c('#ff8a1c'), sx + s * (4 + sp) - 1, 20 + bob - sp * 2, 2, 5);
        });
        /* ribs with ember glow */
        for (var rb2 = 0; rb2 < 4; rb2++) {
          var ry2 = 28 + rb2 * 3 + bob, rw2 = 8 - Math.abs(rb2 - 1.5) * 1.5;
          R(g, c('#3a2a26'), cx - rw2, ry2, rw2 * 2, 2); R(g, c('#8a5a4a'), cx - rw2 + 1, ry2, rw2 * 2 - 2, 1);
          R(g, c('#ff8a1c'), cx - rw2 + 2, ry2, 2, 1); R(g, c('#ff8a1c'), cx + rw2 - 4, ry2, 2, 1);
        }
        /* skull + crown horns */
        var hy4 = 5 + bob;
        R(g, c(OUT, true), cx - 10, hy4, 20, 18); R(g, c(BONE), cx - 9, hy4 + 1, 18, 15);
        R(g, c('#d8cdb0'), cx + 2, hy4 + 7, 6, 6); R(g, c('#fff6d8'), cx - 8, hy4 + 1, 9, 5);
        R(g, c('#141824', true), cx - 7, hy4 + 6, 5, 4); R(g, c('#141824', true), cx + 2, hy4 + 6, 5, 4);
        R(g, c('#ff8a1c'), cx - 6, hy4 + 7, 3, 2); R(g, c('#ff8a1c'), cx + 3, hy4 + 7, 3, 2);
        R(g, c(OUT, true), cx - 1, hy4 + 10, 3, 3);
        for (var tt3 = 0; tt3 < 5; tt3++) R(g, c('#fff6d8'), cx - 5 + tt3 * 2, hy4 + 14, 1, 2);
        [[-11, 4, 8], [-5, 1, 11], [5, 1, 11], [11, 4, 8]].forEach(function (hr) {
          R(g, c(OUT, true), cx + hr[0] - 1, hy4 - hr[2], 3, hr[2] + 1); R(g, c('#8a5a4a'), cx + hr[0], hy4 - hr[2] + 1, 1, hr[2] - 1);
          PX(g, c('#ffd166'), cx + hr[0], hy4 - hr[2]);
        });
        R(g, c('#ff8a1c'), cx - 2, hy4 - 3, 4, 3); PX(g, c('#fff6d8'), cx, hy4 - 2);
        /* ember core in the chest */
        var coreY = 34 + bob, pulse = f === 1 ? 1 : 0;
        disc(g, cx, coreY, 6 + pulse, c(OUT, true)); disc(g, cx, coreY, 5 + pulse, c('#c2451a')); disc(g, cx - 1, coreY - 1, 3 + pulse, c('#ff8a1c'));
        PX(g, c('#ffd166'), cx, coreY - 1); PX(g, c('#fff6d8'), cx - 1, coreY - 2);
        if (!flash) { dithDisc(g, '#ff8a1c', cx, coreY, 11, 3); }
        /* molten blade arm */
        var ax3 = cx + 13, ay3 = 30 + bob, ty3 = f === 1 ? ay3 - 22 : ay3 + 14, tx3 = ax3 + (f === 1 ? 9 : 15);
        R(g, c(OUT, true), ax3 - 1, ay3, 6, 13); R(g, c('#4a3a32'), ax3, ay3 + 1, 4, 11);
        line(g, ax3 + 2, ay3 + 10, tx3, ty3, c(OUT, true), 4); line(g, ax3 + 2, ay3 + 10, tx3, ty3, c('#c2451a'), 2);
        line(g, ax3 + 2, ay3 + 10, tx3, ty3, c('#ffd166'), 1);
        if (f === 1 && !flash) { R(g, '#fff6d8', tx3 - 3, ty3, 7, 1); R(g, '#fff6d8', tx3, ty3 - 3, 1, 7); }
      }
    }
    var frames = [], flash = [];
    for (var f = 0; f < 3; f++) {
      (function (ff) {
        frames.push(outlined(54, 64, function (g) { paint(g, ff, false); }));
        flash.push(outlined(54, 64, function (g) { paint(g, ff, true); }));
      })(f);
    }
    ART[key] = { frames: frames, flash: flash }; return ART[key];
  }

  /* ---------------------------------------------------------------- state */
  var A = null, HOOKS = null;
  function noop() { }

  /* ---------------------------------------------------------------- layout / controls */
  function vpInfo() {
    var vp = window.Viewport || {};
    return { mobile: !!vp.mobile, portrait: !!vp.portrait, vw: vp.w || 480, vh: vp.h || 320 };
  }
  function frameOf() {
    var v = vpInfo();
    if (!v.mobile) return { mobile: false, portrait: false, vw: 480, vh: 320, ox: 0, oy: 0 };
    if (v.portrait) return { mobile: true, portrait: true, vw: v.vw, vh: v.vh, ox: 0, oy: 72 };
    return { mobile: true, portrait: false, vw: v.vw, vh: v.vh, ox: Math.round((v.vw - 480) / 2), oy: 0 };
  }
  /* touch controls in buffer coordinates; >=44 CSS px at 844x390 (scale ~1.22) and 390x844 (~0.81) */
  function controlsOf() {
    var f = frameOf();
    if (!f.mobile) return { mobile: false };
    if (f.portrait) return {
      mobile: true, portrait: true,
      stick: { x: 24, y: 604, w: 172, h: 172, cx: 110, cy: 690, r: 86 },
      roll: { x: 40, y: 820, w: 124, h: 74, cx: 102, cy: 857 },
      fire: { x: 286, y: 690, w: 152, h: 152, cx: 362, cy: 766, r: 76 },
      slash: { x: 280, y: 524, w: 156, h: 116, cx: 358, cy: 582, r: 64 }
    };
    return {
      mobile: true, portrait: false,
      stick: { x: 8, y: 164, w: 92, h: 96, cx: 54, cy: 212, r: 46 },
      roll: { x: 10, y: 106, w: 88, h: 50, cx: 54, cy: 131 },
      fire: { x: 610, y: 150, w: 78, h: 80, cx: 649, cy: 190 },
      slash: { x: 614, y: 84, w: 74, h: 56, cx: 651, cy: 112 }
    };
  }
  function hudRects() {
    return {
      player: { x: 6, y: 5, w: 140, h: 32 },
      boss: { x: 150, y: 5, w: 186, h: 32 },
      counter: { x: 342, y: 5, w: 132, h: 32 }
    };
  }
  function bufToScene(x, y) { var f = frameOf(); return { x: x - f.ox, y: y - f.oy }; }
  function bufToFloor(x, y) {
    var s = bufToScene(x, y);
    return { x: s.x - AR.X, y: s.y - AR.Y, inFloor: s.x >= AR.X && s.x <= AR.X + AR.W && s.y >= AR.Y && s.y <= AR.Y + AR.H };
  }

  /* ---------------------------------------------------------------- gun profiles (base + GunVariants cadence) */
  var GUNS = {
    flintlock: { name: 'FLINTLOCK', pellets: 1, dmg: 5, cd: 0.26, spd: 330, spread: 0.03, life: 1.1, reload: 0.55, ammo: 8, recoil: 2, col: ['#fff6d8', '#d4a84f', '#8a6a22'], kind: 'shot' },
    eye_of_reach: { name: 'EYE OF REACH', pellets: 1, dmg: 9, cd: 0.46, spd: 560, spread: 0.008, life: 1.3, reload: 0.8, ammo: 5, recoil: 4, col: ['#ffffff', '#9aa7b2', '#d4f0ff'], kind: 'beam' },
    blunderbuss: { name: 'BLUNDERBUSS', pellets: 6, dmg: 2, cd: 0.62, spd: 270, spread: 0.3, life: 0.42, reload: 1.05, ammo: 4, recoil: 5, col: ['#ffd166', '#ff8a1c', '#efe3c6'], kind: 'pellet' }
  };
  function makeGun(id) {
    var base = 'flintlock', vn = '', mods = {};
    if (window.GunVariants) {
      var r = GunVariants.resolve(id || 'flintlock');
      if (r && !r.fallback) { base = GUNS[r.base] ? r.base : 'flintlock'; if (r.variant) { vn = r.variant.short || r.variant.name || ''; mods = r.variant.mods || {}; } }
    } else if (GUNS[id]) base = id;
    var b = GUNS[base];
    var g = { base: base, variant: vn, name: vn || b.name, pellets: b.pellets, dmg: b.dmg, cd: +(b.cd * (mods.reloadMult || 1)).toFixed(3), spd: Math.round(b.spd * (mods.speedMult || 1)), spread: +(b.spread * (mods.spreadMult || 1)).toFixed(3), life: b.life, reload: b.reload, ammo: b.ammo, maxAmmo: b.ammo, recoil: b.recoil, col: b.col, kind: b.kind };
    if (mods.dmgMult) g.dmg = Math.max(1, Math.round(b.dmg * mods.dmgMult));
    if (mods.chokeFan || (mods.pelletsAdd)) { g.pellets += mods.pelletsAdd || 2; g.spread = +(g.spread * 1.25).toFixed(3); }
    g.ammo = g.maxAmmo;
    return g;
  }
  function readGun() {
    try { return makeGun((window.Extras && Extras.S && Extras.S().town && Extras.S().town.eq.gun) || 'flintlock'); }
    catch (e) { return makeGun('flintlock'); }
  }

  /* ---------------------------------------------------------------- state */
  var A = null, HOOKS = null, LIS = false;
  function RND() { if (!A) return Math.random(); A.rng = (Math.imul(A.rng || 1, 1664525) + 1013904223) >>> 0; return A.rng / 4294967296; }
  function addPart(x, y, vx, vy, o) {
    o = o || {};
    if (A.parts.length > 170) A.parts.splice(0, A.parts.length - 170);
    A.parts.push({ x: x, y: y, vx: vx || 0, vy: vy || 0, g: o.g === undefined ? 140 : o.g, l: (o.life || 0.4) * (0.75 + RND() * 0.5), m: 0.4, c: o.col || '#d9b26a', s: o.s || 1 });
    A.parts[A.parts.length - 1].m = A.parts[A.parts.length - 1].l;
  }
  function tag(x, y, txt, col) { if (!A) return; A.tags.push({ x: x, y: y, txt: String(txt), col: col || 'bone', t: 0, life: 0.85 }); if (A.tags.length > 14) A.tags.shift(); }

  function open(opts, hooks) {
    opts = opts || {}; HOOKS = hooks || {};
    var variant = opts.variant === 'shadow' || opts.variant === 'ashen' ? opts.variant : 'gilded';
    var region = opts.region || 'shore';
    var biome = opts.biome && BIOMES[opts.biome] ? opts.biome : biomeOf(region);
    var gun = readGun();
    A = {
      active: true, phase: 'in', t: 0, wipe: 0, wipeIn: true, doneT: 0, stop: 0, shake: 0, flash: 0, msg: '', msgT: 0,
      opts: opts, variant: variant, region: region, biome: biome, reward: opts.reward || 60, paid: 0, loot: 0,
      tier: opts.tier | 0, lord: !!opts.lord, hit: null, gun: gun, rng: 20261223,
      hero: { x: AR.X + AR.W / 2, y: AR.Y + AR.H - 46, r: 7, hp: 6, maxHp: 6, inv: 0, flash: 0, face: 1, walk: 0, moving: false, roll: 0, rollCd: 0, rollDX: 0, rollDY: 0, iframe: 0, kx: 0, ky: 0, slash: 0, slashCd: 0, slashAng: 0, slashHit: 0, counterCd: 0, gunCd: 0, reloading: 0, recoil: 0, muzzle: 0, firePose: 0, moveDx: 0, moveDy: 0, invPulse: 0 },
      boss: { x: AR.X + AR.W / 2, y: AR.Y + 54, homeX: AR.X + AR.W / 2, homeY: AR.Y + 54, r: 16, hp: 90, maxHp: 90, phase: 1, stagger: 0, stun: 0, stunMax: 1.8, state: 'idle', stT: 0, cd: 1.0, atk: '', follow: '', n: 0, flash: 0, face: 1, anim: 0, armor: 0, armorMax: 0, armorGlint: 0, weakT: 0, reveal: 0, core: 0, recover: 0, kx: 0, ky: 0, orbs: [], charge: null, homeT: 0 },
      bullets: [], tele: [], haz: [], props: [], parts: [], tags: [], pickups: [], blasts: [], trail: [],
      keys: {}, ptr: {}, stick: { active: false, id: -1, dx: 0, dy: 0 }, mouseAim: { on: false, x: 240, y: 150 },
      fireHeld: false, slashQueued: 0, lastTapT: 0, lastTapX: 0, lastTapY: 0,
      stats: { shots: 0, parries: 0, rolls: 0, kegs: 0, counters: 0, hits: 0, dealt: 0, hitsTaken: 0 }
    };
    A.boss.name = variant === 'gilded' ? 'THE GILDED CAPTAIN' : variant === 'shadow' ? 'THE SHADOW CAPTAIN' : 'THE ASHEN LORD';
    if (opts.name) A.boss.name = String(opts.name).toUpperCase();
    setupProps(biome);
    return A;
  }
  function setupProps(biome) {
    var list = PROP_LAYOUT[biome] || PROP_LAYOUT.plenty, out = [];
    for (var i = 0; i < list.length; i++) {
      var type = list[i][0], x = list[i][1], y = list[i][2];
      var p = { type: type, x: x, y: y, alive: true, solid: true, hp: 1, flash: 0, fuse: 0, fuseMax: 0.55, cracked: false, crackT: 0, absorbed: 0, hx: 7, hy: 5, w: 20, h: 28, shake: 0 };
      if (type === 'pillar') { p.hp = 3; p.hx = 8; p.hy = 5; p.w = 26; p.h = 42; }
      else if (type === 'barrel') { p.hp = 2; p.hx = 7; p.hy = 5; p.w = 20; p.h = 28; }
      else if (type === 'crate') { p.hp = 2; p.hx = 9; p.hy = 5; p.w = 24; p.h = 24; }
      else if (type === 'keg') { p.hp = 1; p.hx = 7; p.hy = 5; p.w = 22; p.h = 30; }
      out.push(p);
    }
    A.props = out;
  }
  function close() {
    if (!A) return;
    A.active = false; A.phase = 'closed'; A.bullets = []; A.tele = []; A.haz = [];
    if (A.ptr) A.ptr = {}; A.fireHeld = false; A.stick.active = false;
  }
  function finishClose() {
    if (!A) return;
    A.active = false; A.phase = 'closed';
    var cb = HOOKS && HOOKS.onClose; HOOKS = null;
    if (cb) { try { cb(); } catch (e) { } }
  }
  function dismiss() {
    if (!A || A.phase !== 'done') return;
    A.phase = 'out'; A.wipe = 0; A.wipeIn = false; sfx('ui');
  }
  function leave() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play' || A.phase === 'in') defeat('YOU WITHDRAW FROM THE DECK.');
  }
  function wave() { A.phase = 'play'; A.wipe = 1; }

  /* ---------------------------------------------------------------- input (window capture, owns input while active) */
  function bufPoint(e) {
    var cn = document.getElementById('screen') || document.querySelector('canvas');
    var r = cn ? cn.getBoundingClientRect() : null;
    var v = vpInfo();
    if (!r || !r.width || !r.height) return { x: 0, y: 0, ok: false };
    return { x: (e.clientX - r.left) / r.width * v.vw, y: (e.clientY - r.top) / r.height * v.vh, ok: true };
  }
  function inRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  function onKey(e) {
    if (!A || !A.active) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    var c = e.code, used = true;
    if (c === 'KeyW' || c === 'ArrowUp' || c === 'KeyS' || c === 'ArrowDown' || c === 'KeyA' || c === 'ArrowLeft' || c === 'KeyD' || c === 'ArrowRight') {
      if (A.phase === 'play') A.keys[c] = true;
    } else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else if (A.phase === 'play') { A.stick.active = false; rollNow(0, 0); } }
    } else if (c === 'KeyJ' || c === 'KeyZ') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else { A.fireHeld = true; tryShoot(); } }
    } else if (c === 'KeyK' || c === 'KeyX' || c === 'KeyE' || c === 'KeyC') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else slashPress(); }
    } else if (c === 'Enter') {
      if (!e.repeat && A.phase === 'done') dismiss();
    } else if (c === 'Escape') {
      if (!e.repeat) leave();
    } else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function onKeyUp(e) {
    if (!A || !A.active) return;
    var c = e.code;
    if (A.keys[c]) { delete A.keys[c]; e.preventDefault(); e.stopImmediatePropagation(); }
    if (c === 'KeyJ' || c === 'KeyZ') { A.fireHeld = false; }
  }
  function onPtrDown(e) {
    if (!A || !A.active) return;
    var tgt = e.target;
    if (!tgt || tgt.tagName !== 'CANVAS') return;   /* DOM A/B buttons keep their own handlers */
    var p = bufPoint(e); if (!p.ok) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { Chiptune.unlock(); } catch (er) { }
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase !== 'play') { A.ptr[e.pointerId] = { role: 'wait' }; return; }
    var ct = controlsOf();
    if (ct.mobile) {
      if (inRect(p, ct.stick)) {
        A.stick.active = true; A.stick.id = e.pointerId; A.ptr[e.pointerId] = { role: 'stick' };
        updateStick(p, ct); return;
      }
      if (inRect(p, ct.roll)) { A.ptr[e.pointerId] = { role: 'roll' }; rollNow(0, 0); return; }
      if (inRect(p, ct.slash)) { A.ptr[e.pointerId] = { role: 'slash' }; slashPress(); return; }
      if (inRect(p, ct.fire)) { A.ptr[e.pointerId] = { role: 'fire' }; A.fireHeld = true; tryShoot(); return; }
      A.ptr[e.pointerId] = { role: 'none' }; return;
    }
    var sc = bufToScene(p.x, p.y);
    var isMouse = e.pointerType === 'mouse' || e.pointerType === 'pen';
    A.ptr[e.pointerId] = { role: isMouse || e.button === 0 ? 'fire' : 'none', sx: sc.x, sy: sc.y, t: performance.now(), moved: 0, mouse: isMouse };
    if (isMouse) { A.mouseAim.on = true; A.mouseAim.x = sc.x; A.mouseAim.y = sc.y; }
    A.fireHeld = true; tryShoot();
  }
  function updateStick(p, ct) {
    var st = ct.stick, dx = p.x - st.cx, dy = p.y - st.cy, d = Math.hypot(dx, dy), lim = st.r * 0.72;
    if (d > lim) { dx = dx / d * lim; dy = dy / d * lim; d = lim; }
    A.stick.dx = dx / lim; A.stick.dy = dy / lim;
  }
  function onPtrMove(e) {
    if (!A || !A.active) return;
    var rec = A.ptr[e.pointerId]; if (!rec) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var p = bufPoint(e); if (!p.ok) return;
    if (rec.role === 'stick') { updateStick(p, controlsOf()); return; }
    if (rec.role === 'fire' && rec.mouse) {
      var sc = bufToScene(p.x, p.y);
      A.mouseAim.on = true; A.mouseAim.x = sc.x; A.mouseAim.y = sc.y;
    }
    if (A.phase === 'play') { var s2 = bufToScene(p.x, p.y); rec.moved += Math.abs(s2.x - rec.sx) + Math.abs(s2.y - rec.sy); rec.sx = s2.x; rec.sy = s2.y; }
  }
  function onPtrUp(e) {
    if (!A || !A.active) return;
    var rec = A.ptr[e.pointerId]; if (!rec) return;
    e.preventDefault(); e.stopImmediatePropagation();
    delete A.ptr[e.pointerId];
    if (rec.role === 'stick') { A.stick.active = false; A.stick.id = -1; A.stick.dx = 0; A.stick.dy = 0; return; }
    if (rec.role === 'fire') { A.fireHeld = false; if (rec.mouse) A.mouseAim.on = false; return; }
    if (rec.role !== 'fire') return;
    /* desktop click on the scene: double-click rolls in the tap direction, single click fires */
    if (A.phase !== 'play' || rec.moved > 22) return;
    var now = performance.now(), dx = rec.sx - A.hero.x, dy = rec.sy - A.hero.y;
    if (now - A.lastTapT < 300 && Math.hypot(dx, dy) > 6) { rollNow(dx, dy); A.lastTapT = 0; }
    else { A.lastTapT = now; A.lastTapX = rec.sx; A.lastTapY = rec.sy; }
  }
  function register() {
    if (LIS) return; LIS = true;
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('pointerdown', onPtrDown, true);
    window.addEventListener('pointermove', onPtrMove, true);
    window.addEventListener('pointerup', onPtrUp, true);
    window.addEventListener('pointercancel', onPtrUp, true);
  }
  register();

  /* ---------------------------------------------------------------- combat actions */
  function aimAngle() {
    var h = A.hero, b = A.boss;
    if (A.mouseAim.on) {
      var mx = A.mouseAim.x - h.x, my = A.mouseAim.y - (h.y - 14);
      if (Math.abs(mx) + Math.abs(my) > 2) return Math.atan2(my, mx);
    }
    return Math.atan2(b.y - h.y, b.x - h.x);
  }
  function addBullet(o) {
    if (A.bullets.length >= 96) {
      var cut = -1;
      for (var i = 0; i < A.bullets.length; i++) if (!A.bullets[i].friendly) { cut = i; break; }
      if (cut < 0) return false;
      A.bullets.splice(cut, 1);
    }
    A.bullets.push(o); return true;
  }
  function rollNow(dx, dy) {
    var h = A.hero, b = A.boss;
    if (!A || A.phase !== 'play' || h.roll > 0 || h.rollCd > 0) return false;
    var len = Math.hypot(dx, dy);
    if (len < 0.2) { dx = h.x - b.x; dy = h.y - b.y; len = Math.hypot(dx, dy) || 1; }
    dx /= len; dy /= len;
    h.roll = 0.22; h.rollCd = 0.42; h.rollDX = dx; h.rollDY = dy; h.iframe = 0.14; h.slash = 0;
    A.stats.rolls++; sfx('sail');
    for (var i = 0; i < 7; i++) addPart(h.x + (RND() - 0.5) * 8, h.y - 2, -dx * (16 + RND() * 26) + (RND() - 0.5) * 16, -RND() * 12, { col: i % 2 ? '#d9c8a0' : '#efe3c6', g: 30, life: 0.34, s: i % 2 ? 2 : 1 });
    return true;
  }
  function startReload() {
    var h = A.hero, g = A.gun;
    if (h.reloading > 0 || g.ammo >= g.maxAmmo) return;
    h.reloading = g.reload + 0.15; sfx('clunk');
  }
  function tryShoot() {
    if (!A || A.phase !== 'play') return false;
    var h = A.hero, g = A.gun;
    if (h.roll > 0 || h.gunCd > 0 || h.reloading > 0) return false;
    if (g.ammo <= 0) { startReload(); return false; }
    var ang = aimAngle(), ax = Math.cos(ang), ay = Math.sin(ang);
    for (var i = 0; i < g.pellets; i++) {
      var sp = g.pellets > 1 ? g.spread * ((i / (g.pellets - 1)) - 0.5) * 2 + (RND() - 0.5) * 0.07 : (RND() - 0.5) * 0.025;
      var a2 = ang + sp, spd = g.spd * (0.9 + RND() * 0.2);
      addBullet({ x: h.x + ax * 10, y: h.y - 14 + ay * 10, vx: Math.cos(a2) * spd, vy: Math.sin(a2) * spd, r: 2, life: g.life, dmg: g.dmg, friendly: true, kind: g.kind, col: g.col, rot: ang, spin: 0, curve: 0, delay: 0, age: 0 });
    }
    g.ammo--; h.gunCd = g.cd; h.muzzle = 0.07; h.recoil = g.recoil; h.firePose = 0.12;
    h.kx -= ax * g.recoil * 16; h.ky -= ay * g.recoil * 16;
    A.stats.shots++;
    var np = g.pellets > 1 ? 6 : 3;
    for (var k = 0; k < np; k++) addPart(h.x + ax * 12, h.y - 14 + ay * 12, ax * (40 + RND() * 70) + (RND() - 0.5) * 46, ay * (40 + RND() * 70) + (RND() - 0.5) * 46, { col: g.col[k % g.col.length], g: 70, life: 0.24, s: 2 });
    sfx('hit');
    if (g.ammo <= 0) startReload();
    return true;
  }
  function slashPress() {
    if (!A || A.phase !== 'play') return false;
    var h = A.hero, b = A.boss;
    if (h.roll > 0 || h.slashCd > 0) return false;
    var ang = aimAngle();
    h.slash = 0.26; h.slashCd = 0.4; h.slashAng = ang; h.slashHit = 0; h.face = Math.cos(ang) >= 0 ? 1 : -1;
    var cleared = 0;
    for (var i = A.bullets.length - 1; i >= 0; i--) {
      var bl = A.bullets[i]; if (bl.friendly) continue;
      var dx = bl.x - h.x, dy = bl.y - (h.y - 14), d = Math.hypot(dx, dy);
      if (d < 52 && (d < 18 || angDiff(Math.atan2(dy, dx), ang) < 1.05)) {
        addPart(bl.x, bl.y, (RND() - 0.5) * 70, -24 - RND() * 30, { col: '#fff6d8', g: 90, life: 0.3, s: 2 });
        A.bullets.splice(i, 1); cleared++;
      }
    }
    if (cleared) { A.stats.parries += cleared; A.boss.stagger = Math.min(100, A.boss.stagger + 6 * cleared); tag(h.x, h.y - 42, 'PARRY!', 'bone'); }
    var db = Math.hypot(b.x - h.x, b.y - h.y);
    var tell = (b.state === 'telegraph' || b.state === 'charge') && db < 80;
    if ((b.state === 'stagger' || b.state === 'recover' || tell) && h.counterCd <= 0) { counterStrike(ang, db); return true; }
    if (db < 54 && angDiff(Math.atan2(b.y - h.y, b.x - h.x), ang) < 1.15) damageBoss(4, { x: h.x, y: h.y, txt: '4', stag: 10, kb: 26 });
    for (var j = 0; j < A.props.length; j++) {
      var p = A.props[j]; if (!p.alive || p.type === 'pillar') continue;
      var pdx = p.x - h.x, pdy = p.y - h.y, pd = Math.hypot(pdx, pdy);
      if (pd < 44 && angDiff(Math.atan2(pdy, pdx), ang) < 1.15) hitProp(p, 1);
    }
    sfx('sword');
    return true;
  }
  function counterStrike(ang, db) {
    var h = A.hero, b = A.boss;
    h.counterCd = 0.7; A.stats.counters++;
    var tool = A.variant === 'gilded' ? 'WATER' : A.variant === 'shadow' ? 'LANTERN' : 'HEAVY COMBO';
    var dmg = 12, extra = '';
    if (A.variant === 'gilded') {
      if (b.armor > 0) { b.armor = 0; extra = 'ARMOR STRIPPED'; dmg = 11; } else dmg = 13;
    } else if (A.variant === 'shadow') {
      b.weakT = 4.5; b.reveal = 1; extra = 'REVEALED'; dmg = 12;
    } else {
      dmg = b.state === 'stagger' ? 18 : (b.core ? 15 : 13); extra = b.core ? 'CORE HIT' : '';
    }
    for (var i = A.bullets.length - 1; i >= 0; i--) {
      var bl = A.bullets[i];
      if (!bl.friendly && Math.hypot(bl.x - b.x, bl.y - b.y) < 76) { addPart(bl.x, bl.y, 0, -22, { col: '#fff6d8', g: 70, life: 0.26, s: 2 }); A.bullets.splice(i, 1); }
    }
    tag(b.x, b.y - 66, tool + ' COUNTER!', 'brass'); if (extra) tag(b.x, b.y - 78, extra, 'steel');
    A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); A.flash = Math.max(A.flash, 0.12);
    damageBoss(dmg, { x: h.x, y: h.y, txt: '' + dmg, stag: 30, kb: 22, big: true });
    var ccol = A.variant === 'gilded' ? '#9ffcff' : A.variant === 'shadow' ? '#e8d4ff' : '#ffd166';
    for (var k = 0; k < 16; k++) addPart(b.x, b.y - 26, (RND() - 0.5) * 190, (RND() - 0.5) * 170, { col: k % 2 ? ccol : '#fff6d8', g: 70, life: 0.45, s: 2 });
    sfx('chest');
  }
  /* ---------------------------------------------------------------- combat: props, boss, telegraphs */
  function hitProp(p, dmg) {
    if (!p.alive) return;
    p.flash = 0.08;
    if (p.type === 'pillar') {
      if (A.boss.phase >= 3) { p.cracked = true; p.hp -= dmg; if (p.hp <= 0) breakProp(p); }
      else { p.absorbed++; addPart(p.x + (RND() - 0.5) * 10, p.y - 26 - RND() * 10, (RND() - 0.5) * 40, -30, { col: '#efe3c6', g: 90, life: 0.24, s: 1 }); }
      return;
    }
    if (p.type === 'keg') { if (p.fuse <= 0) { p.fuse = p.fuseMax; sfx('clunk'); tag(p.x, p.y - 38, 'FUSE!', 'red'); } return; }
    p.hp -= dmg;
    if (p.hp <= 0) breakProp(p);
    else { addPart(p.x, p.y - 14, (RND() - 0.5) * 44, -30, { col: '#d2a26a', g: 130, life: 0.3, s: 2 }); sfx('clunk'); }
  }
  function breakProp(p, silent) {
    if (!p.alive) return;
    p.alive = false; p.solid = false; p.fuse = 0;
    var cols = p.type === 'pillar' ? ['#8a8f7a', '#c5d0d8', '#3a4632'] : ['#8a5a30', '#d2a26a', '#4a2f1b'];
    for (var i = 0; i < 16; i++) addPart(p.x + (RND() - 0.5) * 12, p.y - 6 - RND() * 18, (RND() - 0.5) * 140, -40 - RND() * 90, { col: cols[i % cols.length], g: 230, life: 0.5 + RND() * 0.3, s: i % 3 ? 1 : 2 });
    if (!silent) sfx('clunk');
    if (p.type === 'barrel' || p.type === 'crate') {
      for (var c = 0; c < 2; c++) A.pickups.push({ x: p.x, y: p.y - 8, vx: (RND() - 0.5) * 70, vy: -40 - RND() * 40, type: 'coin', val: 1, t: 0, settle: 0 });
      if (RND() < 0.75) A.pickups.push({ x: p.x, y: p.y - 8, vx: (RND() - 0.5) * 50, vy: -50 - RND() * 30, type: 'ammo', val: 2, t: 0, settle: 0 });
    }
  }
  function detonate(p) {
    if (!p || !p.alive) return false;
    p.alive = false; p.solid = false; p.fuse = 0;
    A.stats.kegs++;
    /* 40 ms hit-stop + 2px quantized shake + radial blast ring */
    A.stop = Math.max(A.stop, 2); A.shake = 2; A.flash = Math.max(A.flash, 0.1);
    A.blasts.push({ x: p.x, y: p.y - 10, t: 0, dur: 0.36, r: 84, col: '#ffd166' });
    for (var i = 0; i < 26; i++) addPart(p.x, p.y - 12, Math.cos(i / 26 * Math.PI * 2) * (60 + RND() * 90), Math.sin(i / 26 * Math.PI * 2) * (40 + RND() * 60) - 20, { col: i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#ff8a1c' : '#3a2a1a', g: 120, life: 0.45 + RND() * 0.3, s: i % 2 ? 2 : 1 });
    sfx('boom');
    var b = A.boss, h = A.hero;
    if (b.hp > 0 && Math.hypot(b.x - p.x, b.y - p.y) < 92) damageBoss(22, { x: p.x, y: p.y, txt: '22', stag: 46, kb: 16, big: true });
    if (A.phase === 'play' && Math.hypot(h.x - p.x, h.y - p.y) < 72 && h.iframe <= 0) hurtHero(2, Math.atan2(h.y - p.y, h.x - p.x), 'KEG BLAST');
    for (var j = 0; j < A.props.length; j++) {
      var o = A.props[j]; if (!o.alive || o === p) continue;
      var d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d > 62) continue;
      if (o.type === 'keg') o.fuse = 0.18;
      else if (o.type === 'barrel' || o.type === 'crate') breakProp(o, true);
    }
    if (A.phase === 'play') tag(p.x, p.y - 44, 'KEG BLAST!', 'brass');
    return true;
  }
  function DANGER() {
    return A.variant === 'gilded' ? { a: '#ffd166', b: '#b04a3c', bul: '#ffd166', bul2: '#fff6d8', ink: '#8a6a22' }
      : A.variant === 'shadow' ? { a: '#c79aff', b: '#6a3f8a', bul: '#c79aff', bul2: '#e8d4ff', ink: '#3a2456' }
        : { a: '#ff8a1c', b: '#c2451a', bul: '#ff8a1c', bul2: '#ffd166', ink: '#5a1c0e' };
  }
  var TELE_DUR = { tri: 0.42, fan: 0.5, charge: 0.6, twin: 0.4, blink: 0.38, scythe: 0.55, ring: 0.48, mortar: 0.62, burst: 0.42, curtain: 0.52, pulse: 0.58 };
  function pickAttack() {
    var b = A.boss, p = b.phase, n = b.n++, v = A.variant;
    if (v === 'gilded') {
      if (p === 1) return n % 2 ? 'tri' : 'fan';
      if (p === 2) return n % 4 === 3 ? 'fan' : 'tri';
      return n % 3 === 0 ? 'charge' : (n % 2 ? 'tri' : 'fan');
    }
    if (v === 'shadow') {
      if (p === 1) return n % 2 ? 'twin' : 'blink';
      if (p === 2) return n % 2 ? 'scythe' : 'twin';
      return n % 3 === 0 ? 'ring' : (n % 2 ? 'scythe' : 'twin');
    }
    if (p === 1) return n % 2 ? 'mortar' : 'burst';
    if (p === 2) return n % 2 ? 'curtain' : 'mortar';
    return n % 3 === 0 ? 'pulse' : (n % 2 ? 'curtain' : 'burst');
  }
  function startAttack(kind) {
    var b = A.boss, h = A.hero, d = DANGER();
    if (!TELE_DUR[kind]) kind = 'tri';
    b.state = 'telegraph'; b.atk = kind; b.stT = 0; b.teleDur = TELE_DUR[kind]; b.recover = 0;
    var aim = Math.atan2(h.y - b.y, h.x - b.x), cx = b.x, cy = b.y - 16;
    if (kind === 'tri' || kind === 'twin' || kind === 'burst') A.tele.push({ kind: 'chevron', x: cx, y: cy, ang: aim, len: kind === 'tri' ? 130 : 116, spread: kind === 'twin' ? 0.1 : 0.2, n: kind === 'twin' ? 2 : 3, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'fan') A.tele.push({ kind: 'fan', x: cx, y: cy, ang: aim, arc: 1.2, n: 7, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'charge') { b.charge = { ang: aim, spd: 300, t: 0.46, hit: false }; A.tele.push({ kind: 'lane', x: b.x, y: b.y - 6, ang: aim, len: 250, w: 22, t: 0, dur: b.teleDur, col: d.a }); tag(b.x, b.y - 70, 'CHARGE!', 'red'); }
    else if (kind === 'blink') { var side = RND() < 0.5 ? -1 : 1, tx = clamp(h.x + side * 150, AR.X + 42, AR.X + AR.W - 42), ty = clamp(h.y - 60, AR.Y + 46, AR.Y + AR.H - 72); b.blinkTo = { x: tx, y: ty }; A.tele.push({ kind: 'glint', x: tx, y: ty - 14, t: 0, dur: b.teleDur, col: d.a, tx: tx, ty: ty }); }
    else if (kind === 'scythe') A.tele.push({ kind: 'scythe', x: cx, y: cy, ang: aim, arc: 1.7, r0: 34, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'ring') A.tele.push({ kind: 'ring', x: b.x, y: b.y - 12, r: 42, t: 0, dur: b.teleDur, col: d.a, mag: 0 });
    else if (kind === 'mortar') {
      var pts = [{ x: h.x, y: h.y }];
      for (var i = 0; i < 2; i++) pts.push({ x: clamp(h.x + (RND() - 0.5) * 120 + (i ? 36 : -36), AR.X + 24, AR.X + AR.W - 24), y: clamp(h.y + (RND() - 0.5) * 90, AR.Y + 28, AR.Y + AR.H - 16) });
      for (var j = 0; j < pts.length; j++) A.tele.push({ kind: 'mortar', x: pts[j].x, y: pts[j].y, r: 26, t: 0, dur: b.teleDur, col: d.a });
    }
    else if (kind === 'curtain') { var mode = (b.n % 2) ? 'diag' : 'card'; A.tele.push({ kind: 'curtain', mode: mode, t: 0, dur: b.teleDur, col: d.a }); }
    else if (kind === 'pulse') A.tele.push({ kind: 'ring', x: b.x, y: b.y - 8, r: 54, t: 0, dur: b.teleDur, col: d.a, mag: 1, sx: b.x, sy: b.y });
    sfx('clunk');
  }
  function enemyShot(x, y, ang, spd, col, o) {
    o = o || {};
    return addBullet({ x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: o.r || 3, life: o.life || 3.2, dmg: o.dmg || 1, friendly: false, kind: o.coin ? 'coin' : 'orb', col: col, rot: ang, spin: o.coin ? 5 : 0, curve: o.curve || 0, delay: o.delay || 0, age: 0 });
  }
  function execTele(tl) {
    var b = A.boss, h = A.hero, d = DANGER();
    if (tl.kind === 'chevron') {
      if (A.variant === 'gilded') { for (var i = -1; i <= 1; i++) enemyShot(b.x, b.y - 14, tl.ang + i * 0.22, 105, d.bul); }
      else if (A.variant === 'shadow') {
        for (var k = 0; k < 2; k++) { var off = (k ? 1 : -1) * 8; enemyShot(b.x + Math.cos(tl.ang + Math.PI / 2) * off, b.y - 14 + Math.sin(tl.ang + Math.PI / 2) * off, tl.ang + (k ? 0.07 : -0.07), 122, d.bul); }
      } else { for (var m = -1; m <= 1; m++) enemyShot(b.x, b.y - 18, tl.ang + m * 0.2, 112, d.bul); }
      return;
    }
    if (tl.kind === 'fan') {
      var n = tl.n || 7;
      for (var f = 0; f < n; f++) enemyShot(b.x, b.y - 14, tl.ang + (f / (n - 1) - 0.5) * (tl.arc || 1.2), 88 + (f % 2) * 6, d.bul, { coin: true, r: 3 });
      return;
    }
    if (tl.kind === 'glint') {
      for (var w = 0; w < 12; w++) A.trail.push({ x: b.x + (RND() - 0.5) * 22, y: b.y - 12 - RND() * 34, t: 0, life: 0.55 + RND() * 0.25, c: w % 2 ? '#6a3f8a' : '#c79aff' });
      b.x = tl.tx; b.y = tl.ty; b.flash = 0.05;
      for (var w2 = 0; w2 < 12; w2++) A.trail.push({ x: b.x + (RND() - 0.5) * 20, y: b.y - 12 - RND() * 30, t: 0, life: 0.5, c: w2 % 2 ? '#6a3f8a' : '#c79aff' });
      startAttack('twin'); return;
    }
    if (tl.kind === 'scythe') {
      var n2 = 7;
      for (var s = 0; s < n2; s++) {
        var a3 = tl.ang + (s / (n2 - 1) - 0.5) * (tl.arc || 1.7);
        addBullet({ x: b.x + Math.cos(a3) * (tl.r0 || 34), y: b.y - 12 + Math.sin(a3) * (tl.r0 || 34), vx: Math.cos(a3) * 90, vy: Math.sin(a3) * 90, r: 4, life: 2.1, dmg: 1, friendly: false, kind: 'scythe', col: d.bul, rot: a3, spin: 0, curve: s < n2 / 2 ? 0.55 : -0.55, delay: 0 });
      }
      return;
    }
    if (tl.kind === 'ring') {
      if (tl.mag) {
        A.haz.push({ type: 'pulse', x: tl.sx || b.x, y: tl.sy || b.y, r: 16, rMax: 150, spd: 128, life: 1.5, hit: false, col: d.a, tick: 0 });
        b.core = 1; tag(b.x, b.y - 72, 'CORE EXPOSED', 'brass');
        for (var q = 0; q < 6; q++) enemyShot(b.x, b.y - 14, q / 6 * Math.PI * 2, 70, d.bul, { r: 3 });
      } else {
        var cnt = 12, off2 = tl.off || 0;
        for (var r = 0; r < cnt; r++) enemyShot(tl.x, tl.y + 12, off2 + r / cnt * Math.PI * 2, 96, d.bul, { r: 3 });
        if (!tl.second && A.variant === 'shadow' && b.phase >= 3) {
          A.tele.push({ kind: 'ring', x: tl.x, y: tl.y, r: 34, t: 0, dur: 0.42, col: d.a, off: Math.PI / 12, second: true, mag: 0 });
          b.recover = 1.35;
        }
      }
      return;
    }
    if (tl.kind === 'mortar') {
      A.haz.push({ type: 'pool', x: tl.x, y: tl.y, r: 22, life: 1.8, tick: 0.5, col: d.a, t: 0 });
      A.blasts.push({ x: tl.x, y: tl.y - 4, t: 0, dur: 0.3, r: 26, col: d.bul2 });
      for (var e = 0; e < 8; e++) addPart(tl.x, tl.y - 3, (RND() - 0.5) * 110, -50 - RND() * 70, { col: e % 2 ? '#ff8a1c' : '#ffd166', g: 170, life: 0.45, s: 2 });
      if (Math.hypot(h.x - tl.x, h.y - tl.y) < tl.r + 6 && h.iframe <= 0 && h.inv <= 0) { hurtHero(1, Math.atan2(h.y - tl.y, h.x - tl.x), 'MORTAR'); sfx('boom'); }
      return;
    }
    if (tl.kind === 'curtain') {
      var lanes = 5, mode = tl.mode;
      for (var c = 0; c < lanes; c++) {
        var u = (c + 0.5) / lanes;
        if (mode === 'card') {
          var lx = AR.X + 30 + u * (AR.W - 60);
          enemyShot(lx, AR.Y + 12, Math.PI / 2, 86, d.bul, { r: 3, delay: c * 0.04 });
          enemyShot(lx + 24, AR.Y + AR.H - 8, -Math.PI / 2, 86, d.bul, { r: 3, delay: 0.12 + c * 0.04 });
        } else {
          var ly = AR.Y + 26 + u * (AR.H - 64);
          enemyShot(AR.X + 12, ly, 0.12, 86, d.bul, { r: 3, delay: c * 0.04 });
          enemyShot(AR.X + AR.W - 12, ly + 20, Math.PI - 0.12, 86, d.bul, { r: 3, delay: 0.12 + c * 0.04 });
        }
      }
      return;
    }
  }

  /* ---------------------------------------------------------------- damage / phases / stagger */
  function damageBoss(n, o) {
    o = o || {};
    if (!A || A.phase !== 'play') return 0;
    var b = A.boss; if (b.hp <= 0) return 0;
    n = Math.max(1, Math.round(n || 1));
    var mult = 1;
    if (b.state === 'stagger') mult *= 1.75;
    else if (b.state === 'recover') mult *= 1.25;
    if (b.weakT > 0) mult *= 1.5;
    if (b.armor > 0) { b.armor = Math.max(0, b.armor - Math.max(1, Math.round(n * 0.5))); mult *= 0.5; }
    var dmg = Math.max(1, Math.round(n * mult));
    b.hp = Math.max(0, b.hp - dmg);
    b.flash = 0.04; A.stats.dealt += dmg;
    tag(b.x + (RND() - 0.5) * 14, b.y - 62, o.txt || ('' + dmg), b.state === 'stagger' || dmg >= 10 ? 'brass' : 'bone');
    if (o.big) { A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); }
    if (o.kb) { var dx = b.x - (o.x === undefined ? A.hero.x : o.x), dy = b.y - (o.y === undefined ? A.hero.y : o.y), dl = Math.hypot(dx, dy) || 1; b.kx += dx / dl * o.kb * 9; b.ky += dy / dl * o.kb * 4.5; }
    var gain = o.stag === undefined ? dmg * 1.4 + 2 : o.stag;
    if (b.core) gain *= 1.8;
    if (b.state !== 'stagger') { b.stagger = Math.min(100, b.stagger + gain); if (b.stagger >= 100) startStagger(); }
    sfx('hit');
    if (b.hp <= 0) { victory(); return dmg; }
    if (b.phase === 1 && b.hp <= b.maxHp * 0.66) enterPhase(2);
    else if (b.phase === 2 && b.hp <= b.maxHp * 0.33) enterPhase(3);
    return dmg;
  }
  function enterPhase(p) {
    var b = A.boss;
    b.phase = p; b.state = 'phase'; b.stT = 0; b.flash = 0.16; b.stagger = 0; b.charge = null;
    A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); A.flash = Math.max(A.flash, 0.16);
    A.tele.length = 0;
    for (var i = A.bullets.length - 1; i >= 0; i--) {
      var bl = A.bullets[i];
      if (!bl.friendly) { for (var k = 0; k < 2; k++) addPart(bl.x, bl.y, (RND() - 0.5) * 80, (RND() - 0.5) * 80, { col: DANGER().bul2, g: 60, life: 0.35, s: 2 }); A.bullets.splice(i, 1); }
    }
    tag(b.x, b.y - 76, 'PHASE ' + p, 'red');
    if (p === 2) {
      if (A.variant === 'gilded') {
        b.armorMax = 16; b.armor = 16;
        b.orbs = [{ ang: 0, cd: 1.5, x: b.x + 46, y: b.y - 14, glint: 0 }, { ang: Math.PI, cd: 2.3, x: b.x - 46, y: b.y - 14, glint: 0 }];
        tag(b.x, b.y - 88, 'BRASS ORBS', 'brass');
      }
    }
    if (p === 3) {
      /* low stone pillars crack and shatter in phase 3 */
      for (var pi = 0; pi < A.props.length; pi++) {
        var pr = A.props[pi];
        if (pr.alive && pr.type === 'pillar') { pr.cracked = true; pr.crackT = 0.5; pr.solid = false; pr.hp = 0; }
      }
      tag(b.x, b.y - 88, A.variant === 'gilded' ? 'CHARGE LANE' : A.variant === 'shadow' ? 'STAGGERED RING' : 'MAGMA PULSE', 'brass');
    }
  }
  function startStagger() {
    var b = A.boss;
    if (b.hp <= 0 || b.state === 'stagger') return;
    b.state = 'stagger'; b.stunMax = A.variant === 'ashen' ? 2.0 : 1.8; b.stun = b.stunMax; b.stagger = 100; b.stT = 0;
    A.tele.length = 0; b.charge = null;
    if (A.variant === 'ashen') b.core = 1;
    A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); A.flash = Math.max(A.flash, 0.14);
    tag(b.x, b.y - 80, 'STAGGER!', 'brass');
    sfx('clunk');
  }
  function hurtHero(dmg, ang, why) {
    var h = A.hero;
    if (!A || A.phase !== 'play' || h.iframe > 0 || h.inv > 0) return false;
    h.hp = Math.max(0, h.hp - dmg); h.inv = 1.05; h.flash = 0.25;
    h.kx += Math.cos(ang) * 108; h.ky += Math.sin(ang) * 108;
    A.stats.hitsTaken++; A.stats.hits++;
    A.shake = Math.max(A.shake, 2); A.stop = Math.max(A.stop, 2); A.flash = Math.max(A.flash, 0.08);
    tag(h.x, h.y - 44, '-' + dmg, 'red');
    for (var i = 0; i < 10; i++) addPart(h.x, h.y - 14, (RND() - 0.5) * 140, -30 - RND() * 80, { col: i % 2 ? '#b04a3c' : '#fff6d8', g: 160, life: 0.45, s: 2 });
    sfx('error');
    if (h.hp <= 0) { defeat(why === 'KEG BLAST' ? 'CAUGHT IN THE BLAST.' : 'THE CAPTAIN KEEPS THE DECK.'); return true; }
    return true;
  }
  function defeat(msg) {
    if (!A || A.phase === 'done' || A.phase === 'closed' || A.phase === 'out') return;
    A.phase = 'done'; A.hit = false; A.doneT = 0; A.msg = msg || 'YOU FALL.'; A.paid = 0;
    A.stop = Math.max(A.stop, 3); A.shake = 3;
    for (var i = A.bullets.length - 1; i >= 0; i--) { var bl = A.bullets[i]; if (!bl.friendly) { addPart(bl.x, bl.y, 0, -10, { col: '#5f6b74', g: 50, life: 0.3, s: 1 }); A.bullets.splice(i, 1); } }
    A.tele.length = 0; A.haz.length = 0;
    sfx('error');
    if (HOOKS && HOOKS.onLose) { try { HOOKS.onLose(A); } catch (e) { } }
  }
  function victory() {
    if (!A || A.phase !== 'play') return;
    A.phase = 'done'; A.hit = true; A.doneT = 0; A.msg = 'THE CAPTAIN FALLS.';
    A.stop = Math.max(A.stop, 3); A.shake = Math.max(A.shake, 2); A.flash = 0.2;
    A.tele.length = 0; A.haz.length = 0;
    for (var i = A.bullets.length - 1; i >= 0; i--) { var bl = A.bullets[i]; if (!bl.friendly) { addPart(bl.x, bl.y, (RND() - 0.5) * 50, -20, { col: '#ffd166', g: 60, life: 0.35, s: 2 }); A.bullets.splice(i, 1); } }
    var b = A.boss;
    for (var k = 0; k < 40; k++) addPart(b.x + (RND() - 0.5) * 26, b.y - 10 - RND() * 40, (RND() - 0.5) * 180, -40 - RND() * 150, { col: k % 3 === 0 ? '#ffd166' : k % 3 === 1 ? '#efe3c6' : DANGER().bul, g: 180, life: 0.8 + RND() * 0.6, s: k % 2 ? 2 : 1 });
    tag(b.x, b.y - 70, 'VICTORY!', 'brass');
    sfx('chest');
    var paid = 0;
    if (HOOKS && HOOKS.onWin) { try { paid = HOOKS.onWin(A) | 0; } catch (e) { paid = 0; } }
    A.paid = paid || A.reward;
  }

  /* ---------------------------------------------------------------- per-frame update */
  function slideMove(ent, dx, dy) {
    var hw = 7, hd = 5;
    function blocked(nx, ny) {
      if (nx < AR.X + 10 || nx > AR.X + AR.W - 10 || ny < AR.Y + 18 || ny > AR.Y + AR.H - 8) return true;
      for (var i = 0; i < A.props.length; i++) {
        var p = A.props[i]; if (!p.alive || !p.solid) continue;
        if (Math.abs(nx - p.x) < p.hx + hw && Math.abs(ny - p.y) < p.hy + hd) return true;
      }
      return false;
    }
    if (dx && !blocked(ent.x + dx, ent.y)) ent.x += dx;
    if (dy && !blocked(ent.x, ent.y + dy)) ent.y += dy;
  }
  function updateHero(dt) {
    var h = A.hero, g = A.gun;
    h.inv = Math.max(0, h.inv - dt); h.flash = Math.max(0, h.flash - dt);
    h.rollCd = Math.max(0, h.rollCd - dt); h.slashCd = Math.max(0, h.slashCd - dt);
    h.gunCd = Math.max(0, h.gunCd - dt); h.muzzle = Math.max(0, h.muzzle - dt);
    h.firePose = Math.max(0, h.firePose - dt); h.counterCd = Math.max(0, h.counterCd - dt);
    h.iframe = Math.max(0, h.iframe - dt); h.recoil = Math.max(0, h.recoil - dt * 30);
    if (h.slash > 0) h.slash = Math.max(0, h.slash - dt);
    if (h.reloading > 0) {
      h.reloading -= dt;
      if (h.reloading <= 0) { h.reloading = 0; g.ammo = g.maxAmmo; sfx('ui'); }
    }
    if (Math.abs(h.kx) + Math.abs(h.ky) > 1) {
      slideMove(h, h.kx * dt, h.ky * dt);
      var kf = Math.pow(0.0005, dt); h.kx *= kf; h.ky *= kf;
    } else { h.kx = 0; h.ky = 0; }
    if (h.roll > 0) {
      h.roll -= dt;
      slideMove(h, h.rollDX * 195 * dt, h.rollDY * 195 * dt);
      h.moving = true; h.face = h.rollDX >= 0 ? 1 : -1;
      if (Math.floor(A.t * 60) % 2 === 0) addPart(h.x + (RND() - 0.5) * 8, h.y - 1, -h.rollDX * 20, -RND() * 8, { col: '#d9c8a0', g: 20, life: 0.26, s: 1 });
      if (h.roll < 0) h.roll = 0;
    } else {
      var mx = 0, my = 0;
      if (A.keys.KeyW || A.keys.ArrowUp) my -= 1;
      if (A.keys.KeyS || A.keys.ArrowDown) my += 1;
      if (A.keys.KeyA || A.keys.ArrowLeft) mx -= 1;
      if (A.keys.KeyD || A.keys.ArrowRight) mx += 1;
      if (A.stick.active && Math.hypot(A.stick.dx, A.stick.dy) > 0.28) { mx += A.stick.dx; my += A.stick.dy; }
      var ml = Math.hypot(mx, my);
      h.moving = ml > 0.05;
      if (h.moving) {
        mx /= ml; my /= ml; h.moveDx = mx; h.moveDy = my;
        slideMove(h, mx * 88 * dt, my * 88 * dt);
        if (Math.abs(mx) > 0.2) h.face = mx > 0 ? 1 : -1;
        h.walk += dt;
      } else { h.moveDx = 0; h.moveDy = 0; }
      if (A.fireHeld) tryShoot();
    }
  }
  function updateBoss(dt) {
    var b = A.boss, h = A.hero, d = DANGER();
    b.flash = Math.max(0, b.flash - dt); b.weakT = Math.max(0, b.weakT - dt);
    if (b.reveal > 0) b.reveal = Math.max(0, b.reveal - dt * 0.4);
    b.anim += dt;
    if (Math.abs(b.kx) + Math.abs(b.ky) > 0.2) {
      b.x = clamp(b.x + b.kx * dt, AR.X + 26, AR.X + AR.W - 26);
      b.y = clamp(b.y + b.ky * dt, AR.Y + 28, AR.Y + AR.H - 46);
      var kd = Math.pow(0.001, dt); b.kx *= kd; b.ky *= kd;
    } else { b.kx = 0; b.ky = 0; }
    if (b.orbs && b.orbs.length) {
      for (var oi = 0; oi < b.orbs.length; oi++) {
        var orb = b.orbs[oi];
        orb.ang += dt * 1.15;
        orb.x = b.x + Math.cos(orb.ang) * 46; orb.y = b.y - 14 + Math.sin(orb.ang) * 30;
        orb.cd -= dt; orb.glint = Math.max(0, (orb.glint || 0) - dt);
        if (orb.cd <= 0 && b.state !== 'stagger' && b.state !== 'phase' && A.phase === 'play') {
          orb.cd = 2.5; orb.glint = 0.46;
          A.tele.push({ kind: 'ring', x: orb.x, y: orb.y, r: 24, t: 0, dur: 0.46, col: d.a, orb: oi });
        }
      }
    }
    if (b.state === 'phase') {
      b.stT += dt;
      if (b.stT > 0.9) { b.state = 'idle'; b.stT = 0; b.cd = 0.55; }
      return;
    }
    if (b.state === 'stagger') {
      b.stun -= dt;
      if (Math.floor(A.t * 30) % 2 === 0) addPart(b.x + (RND() - 0.5) * 30, b.y - 10 - RND() * 36, (RND() - 0.5) * 30, -30 - RND() * 20, { col: '#ffd166', g: 40, life: 0.3, s: 1 });
      if (b.stun <= 0) { b.state = 'idle'; b.stT = 0; b.stagger = 0; b.cd = 0.75; b.core = 0; }
      return;
    }
    if (b.state === 'telegraph') {
      b.stT += dt;
      if (b.stT >= b.teleDur) {
        var atk = b.atk;
        if (atk === 'charge') { b.state = 'charge'; b.stT = 0; sfx('boom'); }
        else { b.state = 'recover'; b.recover = atk === 'blink' ? 0.05 : 0.62; b.stT = 0; }
      }
      return;
    }
    if (b.state === 'charge') {
      b.stT += dt;
      var ch = b.charge; if (!ch) { b.state = 'idle'; b.cd = 0.6; return; }
      b.x = clamp(b.x + Math.cos(ch.ang) * ch.spd * dt, AR.X + 20, AR.X + AR.W - 20);
      b.y = clamp(b.y + Math.sin(ch.ang) * ch.spd * dt, AR.Y + 24, AR.Y + AR.H - 30);
      if (Math.floor(b.stT * 60) % 2 === 0) A.trail.push({ x: b.x + (RND() - 0.5) * 14, y: b.y - 8 - RND() * 18, t: 0, life: 0.35, c: d.b });
      if (!ch.hit && Math.hypot(h.x - b.x, h.y - b.y) < 20 && h.iframe <= 0 && h.inv <= 0) { ch.hit = true; hurtHero(2, ch.ang, 'CHARGE'); }
      for (var pi = 0; pi < A.props.length; pi++) {
        var pr = A.props[pi]; if (!pr.alive) continue;
        if (Math.abs(pr.x - b.x) < 18 + pr.hx && Math.abs(pr.y - b.y) < 16 + pr.hy) {
          if (pr.type === 'keg') detonate(pr);
          else if (pr.type === 'pillar') { if (b.phase >= 3) { pr.cracked = true; pr.hp--; if (pr.hp <= 0) breakProp(pr); } }
          else hitProp(pr, 3);
        }
      }
      if (b.stT >= (ch.t || 0.46) || b.x <= AR.X + 21 || b.x >= AR.X + AR.W - 21 || b.y <= AR.Y + 25 || b.y >= AR.Y + AR.H - 31) {
        b.state = 'recover'; b.stT = 0; b.recover = 1.05; b.charge = null;
        tag(b.x, b.y - 72, 'PUNISH!', 'brass'); A.shake = Math.max(A.shake, 1);
      }
      return;
    }
    if (b.state === 'recover') {
      b.stT += dt;
      if (b.stT >= b.recover) { b.state = 'idle'; b.stT = 0; b.cd = b.recover > 1 ? 0.7 : 0.45; b.recover = 0; }
      return;
    }
    /* idle: gentle stalk and pick the next telegraphed attack */
    b.homeT += dt;
    var wantX = clamp(h.x + Math.sin(b.homeT * 0.7) * 90, AR.X + 58, AR.X + AR.W - 58);
    var wantY = b.phase >= 3 ? AR.Y + 70 : AR.Y + 56;
    b.x += clamp(wantX - b.x, -26 * dt, 26 * dt);
    b.y += clamp(wantY - b.y, -20 * dt, 20 * dt);
    b.face = h.x >= b.x ? 1 : -1;
    if (A.tele.length === 0) { b.cd -= dt; if (b.cd <= 0) startAttack(pickAttack()); }
  }
  function updateTele(dt) {
    for (var i = A.tele.length - 1; i >= 0; i--) {
      var tl = A.tele[i]; tl.t += dt;
      if (tl.t >= tl.dur) { A.tele.splice(i, 1); execTele(tl); }
    }
  }
  function updateBullets(dt) {
    var h = A.hero, b = A.boss, list = A.bullets;
    for (var i = list.length - 1; i >= 0; i--) {
      var bl = list[i];
      if (bl.delay > 0) { bl.delay -= dt; continue; }
      bl.age = (bl.age || 0) + dt;
      if (bl.curve) { var ca = Math.cos(bl.curve * dt), sa = Math.sin(bl.curve * dt), nvx = bl.vx * ca - bl.vy * sa, nvy = bl.vx * sa + bl.vy * ca; bl.vx = nvx; bl.vy = nvy; }
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt; if (bl.spin) bl.rot += bl.spin * dt;
      if (bl.life <= 0 || bl.x < AR.X - 8 || bl.x > AR.X + AR.W + 8 || bl.y < AR.Y - 8 || bl.y > AR.Y + AR.H + 8) {
        if (bl.friendly) addPart(clamp(bl.x, AR.X, AR.X + AR.W), clamp(bl.y, AR.Y, AR.Y + AR.H), (RND() - 0.5) * 40, -20, { col: bl.col[1] || '#d4a84f', g: 90, life: 0.2, s: 1 });
        list.splice(i, 1); continue;
      }
      if (bl.friendly) {
        var hit = false;
        for (var pi = 0; pi < A.props.length && !hit; pi++) {
          var pr = A.props[pi]; if (!pr.alive || !pr.solid) continue;
          if (Math.abs(bl.x - pr.x) < pr.hx + 2 && Math.abs(bl.y - pr.y) < pr.hy + 8) {
            hitProp(pr, 1);
            addPart(bl.x, bl.y, (RND() - 0.5) * 50, -30, { col: pr.type === 'pillar' ? '#c5d0d8' : '#efe3c6', g: 90, life: 0.2, s: 1 });
            hit = true;
          }
        }
        if (hit) { list.splice(i, 1); continue; }
        if (b.hp > 0 && Math.abs(bl.x - b.x) < b.r + 4 && Math.abs(bl.y - (b.y - 22)) < 22) {
          damageBoss(bl.dmg, { x: bl.x - bl.vx * 0.02, y: bl.y, txt: '' + bl.dmg, stag: bl.kind === 'pellet' ? 3 : 6 });
          for (var sp = 0; sp < 3; sp++) addPart(bl.x, bl.y, (RND() - 0.5) * 70, (RND() - 0.5) * 70, { col: DANGER().bul2, g: 60, life: 0.24, s: 2 });
          list.splice(i, 1); continue;
        }
      } else {
        var dhero = Math.hypot(bl.x - h.x, bl.y - (h.y - 14));
        if (dhero < 9 + bl.r) {
          if (h.iframe > 0 || h.inv > 0) continue;
          hurtHero(bl.dmg || 1, Math.atan2(bl.vy, bl.vx), 'SHOT');
          list.splice(i, 1); continue;
        }
        var absorbed = false;
        /* enemy shots ignore cover for the first 160 ms so a shot never dies inside the captain's own feet */
        for (var pj = 0; pj < A.props.length && !absorbed && (bl.age || 0) > 0.16; pj++) {
          var po = A.props[pj]; if (!po.alive || !po.solid) continue;
          if (Math.abs(bl.x - po.x) < po.hx + bl.r && Math.abs(bl.y - po.y) < po.hy + 8) {
            if (po.type === 'pillar') { if (A.boss.phase < 3) po.absorbed++; else hitProp(po, 1); addPart(bl.x, bl.y, (RND() - 0.5) * 40, -24, { col: '#c5d0d8', g: 90, life: 0.2, s: 1 }); }
            else { hitProp(po, 1); addPart(bl.x, bl.y, (RND() - 0.5) * 50, -24, { col: '#efe3c6', g: 90, life: 0.2, s: 2 }); }
            absorbed = true;
          }
        }
        if (absorbed) { list.splice(i, 1); continue; }
      }
    }
  }
  function updateHaz(dt) {
    var h = A.hero;
    for (var i = A.haz.length - 1; i >= 0; i--) {
      var z = A.haz[i]; z.life -= dt;
      if (z.type === 'pool') {
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.5;
          if (Math.hypot(h.x - z.x, h.y - z.y) < z.r && h.iframe <= 0 && h.inv <= 0) hurtHero(1, Math.atan2(h.y - z.y, h.x - z.x), 'EMBER POOL');
          if (Math.floor(A.t * 30) % 3 === 0) addPart(z.x + (RND() - 0.5) * z.r * 1.6, z.y + (RND() - 0.5) * 10, (RND() - 0.5) * 20, -30, { col: '#ffd166', g: 80, life: 0.3, s: 1 });
        }
      } else if (z.type === 'pulse') {
        z.r += z.spd * dt; z.spd *= Math.pow(0.35, dt);
        if (!z.hit) {
          var d = Math.hypot(h.x - z.x, h.y - z.y);
          if (Math.abs(d - z.r) < 10) {
            if (h.iframe > 0) { /* rolling through the pulse */ }
            else if (h.inv <= 0) { z.hit = true; hurtHero(1, Math.atan2(h.y - z.y, h.x - z.x), 'MAGMA PULSE'); }
          }
        }
      }
      if (z.life <= 0 || (z.type === 'pulse' && z.r > z.rMax)) A.haz.splice(i, 1);
    }
  }
  function updateProps(dt) {
    for (var i = 0; i < A.props.length; i++) {
      var p = A.props[i]; p.flash = Math.max(0, p.flash - dt);
      if (!p.alive) continue;
      if (p.type === 'pillar' && p.crackT > 0) {
        p.crackT -= dt;
        if (p.crackT <= 0) { breakProp(p, true); A.shake = Math.max(A.shake, 1); tag(p.x, p.y - 44, 'SHATTERED', 'steel'); }
        continue;
      }
      if (p.type === 'keg' && p.fuse > 0) {
        p.fuse -= dt;
        if (Math.floor(A.t * 30) % 2 === 0) addPart(p.x + (RND() - 0.5) * 6, p.y - 30, (RND() - 0.5) * 20, -30 - RND() * 20, { col: '#ffd166', g: 90, life: 0.2, s: 1 });
        if (p.fuse <= 0) detonate(p);
      }
    }
  }
  function updatePickups(dt) {
    var h = A.hero;
    for (var i = A.pickups.length - 1; i >= 0; i--) {
      var pk = A.pickups[i]; pk.t += dt;
      if (pk.settle < 1) {
        pk.x += pk.vx * dt; pk.y += pk.vy * dt; pk.vy += 160 * dt; pk.vx *= Math.pow(0.02, dt);
        pk.x = clamp(pk.x, AR.X + 14, AR.X + AR.W - 14); pk.y = clamp(pk.y, AR.Y + 24, AR.Y + AR.H - 12);
        if (pk.t > 0.35) pk.settle = 1;
      }
      if (pk.t > 0.25 && Math.hypot(pk.x - h.x, pk.y - h.y) < 24) {
        if (pk.type === 'coin') { A.loot += pk.val; tag(h.x, h.y - 36, '+' + pk.val + 'G', 'brass'); }
        else { A.gun.ammo = Math.min(A.gun.maxAmmo, A.gun.ammo + pk.val); A.hero.reloading = 0; tag(h.x, h.y - 36, '+AMMO', 'steel'); }
        sfx('coin');
        A.pickups.splice(i, 1);
      } else if (pk.t > 14) A.pickups.splice(i, 1);
    }
  }
  function updateFx(dt) {
    for (var i = A.parts.length - 1; i >= 0; i--) {
      var p = A.parts[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      if (p.l <= 0) A.parts.splice(i, 1);
    }
    for (var j = A.tags.length - 1; j >= 0; j--) { var tg = A.tags[j]; tg.t += dt; tg.y -= 16 * dt; if (tg.t >= tg.life) A.tags.splice(j, 1); }
    for (var k = A.trail.length - 1; k >= 0; k--) { var tr = A.trail[k]; tr.t += dt; tr.y -= 6 * dt; if (tr.t >= tr.life) A.trail.splice(k, 1); }
    for (var m = A.blasts.length - 1; m >= 0; m--) { var bs = A.blasts[m]; bs.t += dt; if (bs.t >= bs.dur) A.blasts.splice(m, 1); }
  }
  function update(dt) {
    if (!A || !A.active) return;
    if (dt > 0.05) dt = 0.05; if (!(dt > 0)) dt = 0;
    if (A.stop > 0) { A.stop--; return; }
    A.t += dt;
    A.shake = Math.max(0, A.shake - dt * 32);
    A.flash = Math.max(0, A.flash - dt); A.msgT = Math.max(0, A.msgT - dt);
    if (A.phase === 'in') {
      A.wipe += dt / 0.22;
      if (A.wipe >= 1) { A.wipe = 1; A.phase = 'play'; A.boss.cd = 0.9; }
      updateFx(dt); return;
    }
    if (A.phase === 'out') {
      A.wipe += dt / 0.18;
      updateFx(dt);
      if (A.wipe >= 1) finishClose();
      return;
    }
    if (A.phase === 'done') { A.doneT += dt; updateFx(dt); return; }
    updateHero(dt); updateBoss(dt); updateTele(dt); updateBullets(dt); updateHaz(dt); updateProps(dt); updatePickups(dt); updateFx(dt);
  }

  /* ---------------------------------------------------------------- public input helpers (also used by shell/extras) */
  function pressA() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') tryShoot();
  }
  function pressB() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') rollNow(0, 0);
  }
  function pressSlash() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') slashPress();
  }
  function tap(x, y) {
    if (!A || !A.active) return false;
    if (A.phase === 'done') { dismiss(); return true; }
    if (A.phase !== 'play') return true;
    var sc = bufToScene(x, y);
    var now = performance.now(), dx = sc.x - A.hero.x, dy = sc.y - A.hero.y;
    if (!controlsOf().mobile) { A.mouseAim.on = true; A.mouseAim.x = sc.x; A.mouseAim.y = sc.y; }
    if (now - A.lastTapT < 300 && Math.hypot(dx, dy) > 6) { rollNow(dx, dy); A.lastTapT = 0; }
    else { A.lastTapT = now; A.lastTapX = sc.x; A.lastTapY = sc.y; tryShoot(); }
    return true;
  }
  /* ---------------------------------------------------------------- draw: telegraphs, world, HUD, touch controls */
  function dithRingAt(g, col, cx, cy, rOut, rIn, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -rOut; y <= rOut; y++) for (var x = -rOut; x <= rOut; x++) {
      var d2 = x * x + y * y;
      if (d2 > rOut * rOut || d2 < rIn * rIn) continue;
      if (BAYER[(cy + y + 400) & 3][(cx + x + 400) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function glint(ctx, x, y, prog, col) {
    var r = 4 + Math.round(clamp(prog, 0, 1) * 5), blink = Math.floor(A.t * 24) % 2;
    R(ctx, OUT, x - r - 1, y - 1, r * 2 + 2, 3); R(ctx, OUT, x - 1, y - r - 1, 3, r * 2 + 2);
    R(ctx, blink ? '#fff6d8' : col, x - r, y, r * 2, 1); R(ctx, blink ? '#fff6d8' : col, x, y - r, 1, r * 2);
    R(ctx, '#ffffff', x - 1, y - 1, 3, 3);
  }
  function drawChevron(ctx, x, y, ang, len, col, prog) {
    var ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux;
    var steps = Math.floor(len / 10);
    for (var i = 0; i < steps; i++) {
      var d = 12 + i * 10; if (d > len) break;
      var cx = x + ux * d, cy = y + uy * d, lit = (i / steps) <= prog;
      for (var k = -3; k <= 3; k++) {
        var qx = Math.round(cx + ux * (3 - Math.abs(k)) + px * k * 2.2), qy = Math.round(cy + uy * (3 - Math.abs(k)) + py * k * 2.2);
        R(ctx, OUT, qx - 1, qy - 1, 3, 3);
        R(ctx, lit ? (i % 2 ? '#fff6d8' : col) : col, qx, qy, 1, 1);
        if (!lit && (i & 1)) PX(ctx, '#5a3a1e', qx, qy);
      }
    }
  }
  function drawDangerRing(ctx, cx, cy, r, col, prog, hot) {
    ring(ctx, Math.round(cx), Math.round(cy), r + 1, r - 1, OUT);
    dithRingAt(ctx, col, cx, cy, r - 2, r - 5, 5 + Math.round(prog * 5));
    if (hot) dithDisc(ctx, col, cx, cy, Math.max(2, Math.round(r * prog * 0.65)), 5);
    /* tick marks around the ring */
    for (var i = 0; i < 8; i++) {
      var an = i / 8 * Math.PI * 2;
      R(ctx, OUT, Math.round(cx + Math.cos(an) * (r + 3)) - 1, Math.round(cy + Math.sin(an) * (r + 3)) - 1, 3, 3);
      R(ctx, col, Math.round(cx + Math.cos(an) * (r + 3)), Math.round(cy + Math.sin(an) * (r + 3)), 1, 1);
    }
  }
  function drawTele(ctx, tl) {
    var prog = clamp(tl.t / tl.dur, 0, 1), col = tl.col || '#ffd166';
    if (tl.kind === 'chevron') {
      var ex = tl.x + Math.cos(tl.ang) * tl.len, ey = tl.y + Math.sin(tl.ang) * tl.len;
      line(ctx, tl.x, tl.y, ex, ey, OUT, 2);
      for (var d = 8; d < tl.len; d += 6) PX(ctx, d / tl.len <= prog ? '#fff6d8' : col, tl.x + Math.cos(tl.ang) * d, tl.y + Math.sin(tl.ang) * d);
      drawChevron(ctx, tl.x, tl.y, tl.ang, tl.len, col, prog);
      glint(ctx, tl.x, tl.y - 22, prog, col);
      if (tl.n === 3) {
        var px = -Math.sin(tl.ang), py = Math.cos(tl.ang);
        line(ctx, tl.x + px * 10, tl.y + py * 10, ex + px * 46, ey + py * 46, OUT, 1);
        line(ctx, tl.x - px * 10, tl.y - py * 10, ex - px * 46, ey - py * 46, OUT, 1);
      }
      return;
    }
    if (tl.kind === 'fan') {
      var n = 7, arc = tl.arc || 1.2;
      for (var f = 0; f < n; f++) {
        var a = tl.ang + (f / (n - 1) - 0.5) * arc;
        for (var dd = 14; dd < 84; dd += 8) {
          var fx = Math.round(tl.x + Math.cos(a) * dd), fy = Math.round(tl.y + Math.sin(a) * dd);
          R(ctx, OUT, fx - 1, fy - 1, 3, 3);
          R(ctx, dd / 84 <= prog ? '#fff6d8' : (f % 2 ? col : '#f0d089'), fx, fy, 1, 1);
        }
      }
      /* fan arc rim: only the aimed sector lights up, never a full danger circle on the captain */
      for (var s = 0; s <= 48; s++) {
        var a2 = tl.ang - arc / 2 + (s / 48) * arc;
        for (var rr = 80; rr <= 83; rr++) {
          var ax = Math.round(tl.x + Math.cos(a2) * rr), ay = Math.round(tl.y + Math.sin(a2) * rr);
          if (rr === 80 || rr === 83) R(ctx, OUT, ax, ay, 1, 1);
          else if (s / 48 <= prog) R(ctx, s % 4 === 0 ? '#fff6d8' : col, ax, ay, 1, 1);
          else if (BAYER[(ay + 400) & 3][(ax + 400) & 3] < 6) R(ctx, col, ax, ay, 1, 1);
        }
      }
      glint(ctx, tl.x, tl.y - 22, prog, col);
      return;
    }
    if (tl.kind === 'lane') {
      var ux = Math.cos(tl.ang), uy = Math.sin(tl.ang), pxx = -uy, pyy = ux, hw = (tl.w || 22) / 2;
      for (var d2 = 6; d2 < tl.len; d2 += 5) {
        var cx = tl.x + ux * d2, cy = tl.y + uy * d2, lit = d2 / tl.len <= prog;
        for (var k = -hw; k <= hw; k++) {
          var sx = Math.round(cx + pxx * k), sy = Math.round(cy + pyy * k);
          if (((d2 + k) & 3) === 0) R(ctx, OUT, sx, sy, 1, 1);
          else if (lit) { if (((d2 + k) & 1) === 0) R(ctx, col, sx, sy, 1, 1); }
          else if (((d2 + k) & 3) === 0) R(ctx, '#6a4a22', sx, sy, 1, 1);
        }
      }
      line(ctx, tl.x + pxx * hw, tl.y + pyy * hw, tl.x + ux * tl.len + pxx * hw, tl.y + uy * tl.len + pyy * hw, OUT, 1);
      line(ctx, tl.x - pxx * hw, tl.y - pyy * hw, tl.x + ux * tl.len - pxx * hw, tl.y + uy * tl.len - pyy * hw, OUT, 1);
      line(ctx, tl.x - pxx * hw, tl.y - pyy * hw, tl.x + pxx * hw, tl.y + pyy * hw, col, 1);
      drawChevron(ctx, tl.x, tl.y, tl.ang, tl.len, col, prog);
      return;
    }
    if (tl.kind === 'ring') {
      drawDangerRing(ctx, tl.x, tl.y, tl.r, col, prog, !!tl.mag);
      if (tl.mag) { dithDisc(ctx, '#ff8a1c', tl.x, tl.y, Math.round(tl.r * prog), 5); glint(ctx, tl.x, tl.y + 6, prog, col); }
      else glint(ctx, tl.x, tl.y - 28, prog, col);
      return;
    }
    if (tl.kind === 'mortar') {
      drawDangerRing(ctx, tl.x, tl.y, tl.r, col, prog, false);
      dithDisc(ctx, '#ff8a1c', tl.x, tl.y, Math.max(2, Math.round(tl.r * prog)), 6);
      var drop = Math.round(prog * 10);
      R(ctx, OUT, tl.x - 1, tl.y - tl.r - 14 - drop, 3, 6); R(ctx, '#ffd166', tl.x, tl.y - tl.r - 13 - drop, 1, 4);
      line(ctx, tl.x - 5, tl.y, tl.x + 5, tl.y, OUT, 1); line(ctx, tl.x, tl.y - 5, tl.x, tl.y + 5, OUT, 1);
      return;
    }
    if (tl.kind === 'scythe') {
      var nn = 9;
      for (var s = 0; s < nn; s++) {
        var a2 = tl.ang + (s / (nn - 1) - 0.5) * tl.arc, rr = tl.r0 + (s % 2) * 14;
        var sx2 = Math.round(tl.x + Math.cos(a2) * rr), sy2 = Math.round(tl.y + Math.sin(a2) * rr);
        R(ctx, OUT, sx2 - 2, sy2 - 2, 5, 5);
        R(ctx, (s / nn) <= prog ? '#fff6d8' : col, sx2 - 1, sy2 - 1, 3, 3);
      }
      dithRingAt(ctx, col, tl.x, tl.y, tl.r0 + 18, tl.r0 + 12, 3 + Math.round(prog * 4));
      glint(ctx, tl.x, tl.y - 26, prog, col);
      return;
    }
    if (tl.kind === 'curtain') {
      var lanes = 5;
      for (var c = 0; c < lanes; c++) {
        var u = (c + 0.5) / lanes;
        if (tl.mode === 'card') {
          var lx = AR.X + 30 + u * (AR.W - 60);
          for (var yy = AR.Y + 10; yy < AR.Y + AR.H - 6; yy += 14) {
            var lit2 = (yy - AR.Y) / AR.H <= prog;
            R(ctx, OUT, lx - 2, yy, 5, 3); R(ctx, lit2 ? '#fff6d8' : col, lx - 1, yy, 3, 1);
            var yy2 = AR.Y + AR.H - (yy - AR.Y) - 12;
            R(ctx, OUT, lx + 22, yy2, 5, 3); R(ctx, lit2 ? '#fff6d8' : col, lx + 23, yy2, 3, 1);
          }
        } else {
          var ly = AR.Y + 26 + u * (AR.H - 64);
          drawChevron(ctx, AR.X + 8, ly, 0.12, 90, col, prog);
          drawChevron(ctx, AR.X + AR.W - 8, ly + 20, Math.PI - 0.12, 90, col, prog);
          glint(ctx, AR.X + 10, ly - 6, prog, col); glint(ctx, AR.X + AR.W - 10, ly + 14, prog, col);
        }
      }
      return;
    }
    if (tl.kind === 'glint') {
      glint(ctx, tl.x, tl.y, prog, col);
      dithDisc(ctx, col, tl.x, tl.y, 10 + Math.round(prog * 12), 4 + Math.round(prog * 4));
      dithRingAt(ctx, col, tl.x, tl.y + 22, 14, 11, 6);
      for (var w = 0; w < 5; w++) { var wa = A.t * 3 + w * 1.3; R(ctx, w % 2 ? '#6a3f8a' : '#c79aff', tl.x + Math.cos(wa) * (8 + prog * 10), tl.y + Math.sin(wa) * (5 + prog * 6), 2, 2); }
      return;
    }
  }
  function drawShadow(ctx, x, y, rx, ry) { dithEllipse(ctx, '#000000', x, y, rx, ry, 10); }
  function drawFlames(ctx, pal) {
    var corners = [[AR.X + 12, AR.Y + 12], [AR.X + AR.W - 12, AR.Y + 12], [AR.X + 12, AR.Y + AR.H - 12], [AR.X + AR.W - 12, AR.Y + AR.H - 12]];
    for (var i = 0; i < 4; i++) {
      var fx = corners[i][0], fy = corners[i][1], fr = Math.floor(A.t * 11 + i * 1.7) % 3, fh = 6 + fr * 2;
      dithDisc(ctx, pal.glow, fx, fy - 2, 12, 3);
      R(ctx, OUT, fx - 3, fy - 6 - fh, 7, fh + 2);
      R(ctx, '#c2451a', fx - 2, fy - 5 - fh, 5, fh); R(ctx, '#ff8a1c', fx - 2, fy - 3 - fh, 5, fh - 2); R(ctx, '#ffd166', fx - 1, fy - 2 - fh, 3, Math.max(2, fh - 4));
      R(ctx, '#fff6d8', fx, fy - fh + 1, 1, 3);
    }
  }
  function drawProp(ctx, p) {
    var img = propSprite(p.type, A.biome, p.type === 'pillar' && p.cracked);
    var shx = 0;
    if (p.flash > 0) shx = Math.floor(A.t * 60) % 2 ? 1 : -1;
    if (p.type === 'keg' && p.fuse > 0) shx = Math.floor(A.t * 40) % 2 ? 1 : -1;
    if (p.type === 'pillar' && p.crackT > 0) shx = Math.floor(A.t * 50) % 2 ? 1 : -1;
    drawShadow(ctx, p.x, p.y + 1, Math.max(8, p.w / 2 - 2), 4);
    ctx.drawImage(img, Math.round(p.x - p.w / 2) + shx, Math.round(p.y - p.h + 2));
    if ((p.type === 'barrel' || p.type === 'crate') && p.hp < 2) {
      var bw = 14;
      R(ctx, OUT, p.x - bw / 2 - 1, p.y - p.h - 4, bw + 2, 5);
      R(ctx, '#2a2014', p.x - bw / 2, p.y - p.h - 3, bw, 3); R(ctx, '#e0594a', p.x - bw / 2, p.y - p.h - 3, Math.round(bw * (p.hp / 2)), 3);
    }
    if (p.type === 'keg' && p.fuse > 0) {
      var pg = 1 - p.fuse / p.fuseMax;
      glint(ctx, p.x + 8, p.y - p.h, pg, '#ffd166');
      dithRingAt(ctx, '#ff8a1c', p.x, p.y - 6, 20, 17, 3 + Math.round(pg * 4));
    }
    if (p.type === 'pillar' && p.crackT > 0) { for (var i = 0; i < 5; i++) R(ctx, '#efe3c6', p.x + (i * 5 - 10), p.y - p.h + 8 + i * 5, 2, 2); }
  }
  function drawHeroSprite(ctx) {
    var h = A.hero, art = heroArt();
    var rolling = h.roll > 0;
    var frame = rolling ? 2 : (h.moving && Math.floor(h.walk * 9) % 2 === 1 ? 1 : 0);
    if (h.inv > 0 && Math.floor(A.t * 22) % 2 === 0 && !rolling) { drawShadow(ctx, h.x, h.y + 1, 8, 3); return; }
    drawShadow(ctx, h.x, h.y + 1, rolling ? 11 : 8, rolling ? 3 : 3);
    ctx.drawImage(art[frame], Math.round(h.x - 14), Math.round(h.y - (rolling ? 24 : 32)));
    if (h.muzzle > 0) {
      var ang = aimAngle(), mx = h.x + Math.cos(ang) * 16, my = h.y - 15 + Math.sin(ang) * 16, g = A.gun;
      dithDisc(ctx, g.col[0], mx, my, 8, 4);
      R(ctx, OUT, mx - 4, my - 1, 9, 3); R(ctx, OUT, mx - 1, my - 4, 3, 9);
      R(ctx, '#fff6d8', mx - 3, my, 7, 1); R(ctx, '#fff6d8', mx, my - 3, 1, 7); R(ctx, '#ffffff', mx - 1, my - 1, 3, 3);
    }
    /* dodge cooldown telegraph ring under the hero */
    if (h.rollCd > 0 && h.roll <= 0) {
      var rr = 13, n = 12, done = 1 - h.rollCd / 0.42;
      for (var k = 0; k < n; k++) {
        if (k / n < done) PX(ctx, '#f0d089', h.x + Math.cos(k / n * Math.PI * 2 - Math.PI / 2) * rr, h.y + 2 + Math.sin(k / n * Math.PI * 2 - Math.PI / 2) * rr * 0.42);
        else PX(ctx, '#3a444c', h.x + Math.cos(k / n * Math.PI * 2 - Math.PI / 2) * rr, h.y + 2 + Math.sin(k / n * Math.PI * 2 - Math.PI / 2) * rr * 0.42);
      }
    } else if (h.roll <= 0) dithRingAt(ctx, '#f0d089', h.x, h.y + 2, 14, 12, 3);
  }
  function drawBossSprite(ctx) {
    var b = A.boss, art = bossArt(A.variant), d = DANGER();
    var frame = b.state === 'telegraph' || b.state === 'charge' ? 1 : (Math.floor(b.anim * 2) % 2 === 0 ? 0 : 2);
    if (b.state === 'stagger' && Math.floor(A.t * 14) % 2) frame = 1;
    drawShadow(ctx, b.x, b.y + 2, b.state === 'stagger' ? 22 : 18, 6);
    var img = b.flash > 0 ? art.flash[frame] : art.frames[frame];
    ctx.drawImage(img, Math.round(b.x - 27), Math.round(b.y - 56));
    if (b.state === 'stagger') {
      for (var i = 0; i < 3; i++) {
        var an = A.t * 5 + i * 2.1, sx = Math.round(b.x + Math.cos(an) * 22), sy = Math.round(b.y - 66 + Math.sin(an) * 6);
        R(ctx, OUT, sx - 2, sy - 1, 5, 3); R(ctx, OUT, sx - 1, sy - 2, 3, 5);
        R(ctx, '#ffd166', sx - 1, sy, 3, 1); R(ctx, '#ffd166', sx, sy - 1, 1, 3);
      }
      dithRingAt(ctx, '#ffd166', b.x, b.y - 2, 26, 22, 4 + Math.floor(A.t * 8) % 3);
    }
    if (A.variant === 'gilded' && b.armor > 0) {
      dithRingAt(ctx, '#ffd166', b.x, b.y - 24, 27, 24, 5);
      var gl = Math.floor(A.t * 6) % 4;
      for (var a = 0; a < 4; a++) { var ga = gl * 0.5 + a * Math.PI / 2; R(ctx, '#fff6d8', Math.round(b.x + Math.cos(ga) * 24), Math.round(b.y - 24 + Math.sin(ga) * 22), 2, 2); }
    }
    if (b.orbs && b.orbs.length) {
      for (var oi = 0; oi < b.orbs.length; oi++) {
        var o = b.orbs[oi];
        dithDisc(ctx, '#ffd166', o.x, o.y, 12, 4);
        disc(ctx, Math.round(o.x), Math.round(o.y), 6, OUT); disc(ctx, Math.round(o.x), Math.round(o.y), 5, '#d4a84f'); disc(ctx, Math.round(o.x) - 1, Math.round(o.y) - 1, 3, '#ffd166');
        R(ctx, '#fff6d8', Math.round(o.x) - 1, Math.round(o.y) - 2, 2, 2); PX(ctx, '#8a6a22', o.x + 1, o.y + 1);
        if (o.glint > 0) glint(ctx, o.x, o.y, 1 - o.glint / 0.46, '#fff6d8');
      }
    }
    if (b.state === 'telegraph' && A.tele.length) {
      var tl = A.tele[0], pg = clamp(tl.t / tl.dur, 0, 1);
      glint(ctx, b.x + (b.face >= 0 ? 12 : -12), b.y - 46, pg, d.a);
    }
    if (A.variant === 'ashen' && b.core) {
      dithDisc(ctx, '#ff8a1c', b.x, b.y - 22, 16, 5);
      disc(ctx, Math.round(b.x), Math.round(b.y - 22), 5, OUT); disc(ctx, Math.round(b.x), Math.round(b.y - 22), 4, '#ff8a1c'); disc(ctx, Math.round(b.x) - 1, Math.round(b.y) - 23, 2, '#ffd166'); PX(ctx, '#ffffff', b.x - 1, b.y - 23);
    }
    if (A.variant === 'shadow' && (b.state === 'telegraph' || b.weakT > 0)) {
      for (var w = 0; w < 4; w++) { var wa = A.t * 2.4 + w * 1.6; R(ctx, w % 2 ? '#6a3f8a' : '#c79aff', Math.round(b.x - 20 + w * 13 + Math.sin(wa) * 3), Math.round(b.y - 58 + Math.cos(wa) * 4), 2, 2); }
    }
  }
  function drawHaz(ctx, z) {
    if (z.type === 'pool') {
      var fl = Math.floor(A.t * 12) % 2;
      dithRingAt(ctx, OUT, z.x, z.y, z.r + 1, z.r, 12);
      dithRingAt(ctx, '#ff8a1c', z.x, z.y, z.r, Math.max(2, z.r - 4), 7);
      dithDisc(ctx, '#c2451a', z.x, z.y, Math.max(2, z.r - 5), fl ? 5 : 7);
      dithDisc(ctx, '#ffd166', z.x, z.y, Math.max(2, z.r - 11), 3 + fl * 2);
      for (var i = 0; i < 4; i++) { var a = A.t * 3 + i * 1.6; R(ctx, '#ffd166', Math.round(z.x + Math.cos(a) * z.r * 0.55), Math.round(z.y + Math.sin(a) * z.r * 0.35), 2, 2); }
    } else if (z.type === 'pulse') {
      var r = Math.round(z.r);
      ring(ctx, Math.round(z.x), Math.round(z.y), r + 1, Math.max(0, r - 1), OUT);
      dithRingAt(ctx, z.col || '#ff8a1c', z.x, z.y, r + 3, Math.max(0, r - 3), 10);
      dithRingAt(ctx, '#ffd166', z.x, z.y, r + 1, Math.max(0, r - 1), 4);
    }
  }
  function drawBlast(ctx, bs) {
    var p = clamp(bs.t / bs.dur, 0, 1), r = Math.round(bs.r * (0.3 + p * 0.7));
    dithRingAt(ctx, OUT, bs.x, bs.y, r + 4, Math.max(0, r + 1), 12);
    dithRingAt(ctx, '#ffd166', bs.x, bs.y, r + 2, Math.max(0, r - 2), 10);
    dithRingAt(ctx, '#ff8a1c', bs.x, bs.y, r, Math.max(0, r - 4), 6);
    if (p < 0.5) dithDisc(ctx, '#fff6d8', bs.x, bs.y, Math.round(9 * (1 - p)), 6);
  }
  function drawBullets(ctx) {
    for (var i = 0; i < A.bullets.length; i++) {
      var b = A.bullets[i]; if (b.delay > 0) continue;
      if (b.friendly) {
        var sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, tail = b.kind === 'beam' ? 16 : b.kind === 'pellet' ? 7 : 9;
        for (var t = 2; t <= tail; t += 2) R(ctx, t < tail * 0.5 ? b.col[0] : b.col[1], Math.round(b.x - ux * t), Math.round(b.y - uy * t), t < 5 ? 2 : 1, t < 5 ? 2 : 1);
        R(ctx, OUT, Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6);
        R(ctx, b.col[1], Math.round(b.x) - 2, Math.round(b.y) - 2, 4, 4);
        R(ctx, b.col[0], Math.round(b.x) - 1, Math.round(b.y) - 2, 2, 2); PX(ctx, '#ffffff', b.x - 1, b.y - 1);
      } else if (b.kind === 'coin') {
        var cx = Math.round(b.x), cy = Math.round(b.y);
        disc(ctx, cx, cy, b.r + 1, OUT); disc(ctx, cx, cy, b.r, '#d4a84f');
        if (Math.abs(Math.sin(b.rot)) > 0.45) { disc(ctx, cx, cy, b.r - 1, '#ffd166'); PX(ctx, '#fff6d8', cx - 1, cy - 1); }
        else { R(ctx, '#8a6a22', cx, cy - b.r + 1, 1, b.r * 2 - 2); }
      } else if (b.kind === 'scythe') {
        var nx = Math.cos(b.rot + Math.PI / 2), ny = Math.sin(b.rot + Math.PI / 2), tx = Math.cos(b.rot), ty = Math.sin(b.rot);
        for (var k = -3; k <= 3; k++) {
          var sx = Math.round(b.x + nx * (k * 1.7) - tx * (k * k * 0.4)), sy = Math.round(b.y + ny * (k * 1.7) - ty * (k * k * 0.4));
          R(ctx, OUT, sx - 1, sy - 1, 3, 3);
          R(ctx, Math.abs(k) <= 1 ? '#e8d4ff' : b.col, sx, sy, 1, 1);
        }
        R(ctx, '#ffffff', Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
      } else {
        var rx = Math.round(b.x), ry = Math.round(b.y), rr = Math.round(b.r);
        dithDisc(ctx, b.col, rx, ry, rr + 3, 3);
        disc(ctx, rx, ry, rr + 1, OUT); disc(ctx, rx, ry, rr, b.col);
        PX(ctx, '#fff6d8', rx - 1, ry - 1); PX(ctx, DANGER().bul2, rx + 1, ry + 1);
      }
    }
  }
  function drawSlash(ctx) {
    var h = A.hero; if (!(h.slash > 0)) return;
    var p = 1 - h.slash / 0.26, a0 = h.slashAng - 1.05 + p * 0.5, aa = 1.9;
    for (var i = 0; i <= 30; i++) {
      var an = a0 + (i / 30) * aa, r = 30 + (i % 3 ? 0 : 3) + p * 6;
      var sx = Math.round(h.x + Math.cos(an) * r), sy = Math.round(h.y - 14 + Math.sin(an) * r * 0.9);
      R(ctx, OUT, sx - 1, sy - 1, 3, 3);
      R(ctx, i % 4 === 0 ? '#ffffff' : '#ffe08a', sx, sy, 1, 1);
    }
  }
  function drawWorld(ctx) {
    var pal = BIOMES[A.biome] || BIOMES.plenty;
    ctx.drawImage(arenaBackground(A.biome), 0, 0);
    drawFlames(ctx, pal);
    for (var i = 0; i < A.haz.length; i++) drawHaz(ctx, A.haz[i]);
    for (var j = 0; j < A.blasts.length; j++) drawBlast(ctx, A.blasts[j]);
    for (var k = 0; k < A.pickups.length; k++) {
      var pk = A.pickups[k];
      drawShadow(ctx, pk.x, pk.y + 2, 5, 2);
      ctx.drawImage(propSprite(pk.type === 'coin' ? 'coin' : 'ammo', A.biome, false), Math.round(pk.x - 5), Math.round(pk.y - 9 - Math.sin(pk.t * 6) * 2));
    }
    var ents = [];
    for (var pi = 0; pi < A.props.length; pi++) {
      var p = A.props[pi]; if (!p.alive) continue;
      (function (pp) { ents.push({ y: pp.y, fn: function () { drawProp(ctx, pp); } }); })(p);
    }
    ents.push({ y: A.boss.y, fn: function () { drawBossSprite(ctx); } });
    ents.push({ y: A.hero.y, fn: function () { drawHeroSprite(ctx); } });
    ents.sort(function (a, b) { return a.y - b.y; });
    for (var e = 0; e < ents.length; e++) ents[e].fn();
    for (var t = 0; t < A.trail.length; t++) { var tr = A.trail[t]; var al = 1 - tr.t / tr.life; R(ctx, tr.c, Math.round(tr.x), Math.round(tr.y), al > 0.6 ? 3 : 2, 2); }
    drawBullets(ctx);
    for (var tt = 0; tt < A.tele.length; tt++) drawTele(ctx, A.tele[tt]);
    drawSlash(ctx);
    for (var q = 0; q < A.parts.length; q++) { var pt = A.parts[q]; R(ctx, pt.c, Math.round(pt.x), Math.round(pt.y), pt.s, pt.s); }
    for (var g = 0; g < A.tags.length; g++) {
      var tg = A.tags[g];
      text(ctx, tg.txt, Math.round(tg.x), Math.round(tg.y), { color: tg.col || 'bone', align: 'center', shadow: 'dark' });
    }
  }
  function drawHud(ctx, ox, oy) {
    var hr = hudRects(), h = A.hero, b = A.boss, g = A.gun;
    ctx.save(); ctx.translate(ox, oy);
    panel(ctx, hr.player.x, hr.player.y, hr.player.w, hr.player.h, 'hud');
    R(ctx, PAL.brass, hr.player.x + 2, hr.player.y + 2, hr.player.w - 4, 1);
    text(ctx, 'YOU', hr.player.x + 7, hr.player.y + 5, { color: 'brass', shadow: 'dark' });
    for (var i = 0; i < h.maxHp; i++) {
      var px = hr.player.x + 44 + i * 13, py = hr.player.y + 5, on = i < h.hp;
      R(ctx, OUT, px - 1, py - 1, 10, 9); R(ctx, on ? '#b04a3c' : '#2a1a18', px, py, 8, 7);
      if (on) { R(ctx, '#e0594a', px, py, 8, 2); PX(ctx, '#ffc2b0', px + 1, py + 1); }
    }
    var ready = h.rollCd <= 0 && h.roll <= 0;
    R(ctx, OUT, hr.player.x + 5, hr.player.y + 19, 41, 9); R(ctx, ready ? '#d4a84f' : '#2a2f33', hr.player.x + 6, hr.player.y + 20, 39, 7);
    R(ctx, ready ? '#f0d089' : '#3a444c', hr.player.x + 6, hr.player.y + 20, 39, 2);
    text(ctx, ready ? fit('DODGE', 35, 1) : 'WAIT', hr.player.x + 8, hr.player.y + 22, { color: ready ? 'ink' : 'steel', shadow: null });
    var ax = hr.player.x + 50, ay = hr.player.y + 20;
    for (var a = 0; a < g.maxAmmo; a++) {
      var onA = a < g.ammo;
      R(ctx, OUT, ax + a * 7 - 1, ay - 1, 5, 9); R(ctx, onA ? '#d4a84f' : (h.reloading > 0 ? '#5f6b74' : '#2a2f33'), ax + a * 7, ay, 3, 7);
      if (onA) PX(ctx, '#fff6d8', ax + a * 7, ay);
    }
    if (h.reloading > 0) {
      var rw = Math.round(24 * (1 - h.reloading / (g.reload + 0.15)));
      R(ctx, OUT, hr.player.x + 50 + g.maxAmmo * 7, hr.player.y + 21, 28, 5);
      R(ctx, '#9aa7b2', hr.player.x + 51 + g.maxAmmo * 7, hr.player.y + 22, Math.max(0, Math.min(24, rw)), 3);
    }
    /* boss panel: name, phase, HP bar with phase notches, stagger meter, armor overlay */
    panel(ctx, hr.boss.x, hr.boss.y, hr.boss.w, hr.boss.h, 'hud');
    R(ctx, PAL.brass, hr.boss.x + 2, hr.boss.y + 2, hr.boss.w - 4, 1);
    text(ctx, fit(b.name, 124, 1), hr.boss.x + 6, hr.boss.y + 5, { color: b.state === 'stagger' ? 'brass' : 'bone', shadow: 'dark' });
    text(ctx, b.state === 'stagger' ? 'STAGGER!' : b.state === 'recover' ? 'PUNISH!' : 'P' + b.phase, hr.boss.x + hr.boss.w - 6, hr.boss.y + 5, { color: b.state === 'stagger' || b.state === 'recover' ? 'brass' : 'steel', align: 'right', shadow: 'dark' });
    var bx = hr.boss.x + 6, by = hr.boss.y + 14, bw = hr.boss.w - 12, bh = 7;
    R(ctx, OUT, bx - 1, by - 1, bw + 2, bh + 2); R(ctx, '#3a1418', bx, by, bw, bh);
    var fw = Math.round(bw * clamp(b.hp / b.maxHp, 0, 1));
    if (fw > 0) {
      R(ctx, '#b04a3c', bx, by, fw, bh); R(ctx, '#e0594a', bx, by, fw, 2); R(ctx, '#ffb0a0', bx, by, fw, 1);
      dith(ctx, '#8a2a2c', bx, by + 4, fw, 3, 5);
    }
    R(ctx, '#14100d', bx + Math.round(bw * 0.66), by, 1, bh); R(ctx, '#14100d', bx + Math.round(bw * 0.33), by, 1, bh);
    var sy = hr.boss.y + 23, sfw = Math.round(bw * clamp(b.stagger / 100, 0, 1));
    R(ctx, OUT, bx - 1, sy - 1, bw + 2, 6); R(ctx, '#2a2014', bx, sy, bw, 4);
    if (sfw > 0) { R(ctx, b.state === 'stagger' ? '#ffd166' : '#d4a84f', bx, sy, sfw, 4); R(ctx, '#fff6d8', bx, sy, sfw, 1); }
    if (b.armor > 0) {
      var aw = Math.round(bw * clamp(b.armor / Math.max(1, b.armorMax), 0, 1));
      R(ctx, OUT, bx - 1, sy + 4, bw + 2, 4); R(ctx, '#20262c', bx, sy + 4, bw, 2); R(ctx, '#9aa7b2', bx, sy + 4, aw, 2);
      if (aw > 0) PX(ctx, '#ffffff', bx + Math.min(aw - 1, bw - 1), sy + 4);
    }
    /* elemental counter chip */
    panel(ctx, hr.counter.x, hr.counter.y, hr.counter.w, hr.counter.h, 'hud');
    R(ctx, PAL.brass, hr.counter.x + 2, hr.counter.y + 2, hr.counter.w - 4, 1);
    var tool = A.variant === 'gilded' ? 'WATER' : A.variant === 'shadow' ? 'LANTERN' : 'HEAVY COMBO';
    var toolCol = A.variant === 'gilded' ? '#9fd8e6' : A.variant === 'shadow' ? '#e8d4ff' : '#ff8a1c';
    var cwin = (b.state === 'stagger' || b.state === 'recover' || (b.state === 'telegraph' && Math.hypot(b.x - h.x, b.y - h.y) < 80)) && h.counterCd <= 0;
    R(ctx, OUT, hr.counter.x + 6, hr.counter.y + 8, 14, 14); R(ctx, toolCol, hr.counter.x + 7, hr.counter.y + 9, 12, 12);
    R(ctx, '#ffffff', hr.counter.x + 8, hr.counter.y + 10, 3, 3); dith(ctx, '#14100d', hr.counter.x + 7, hr.counter.y + 16, 12, 5, 6);
    text(ctx, 'COUNTER', hr.counter.x + 24, hr.counter.y + 5, { color: 'steel', shadow: 'dark' });
    text(ctx, fit(tool, 92, 1), hr.counter.x + 24, hr.counter.y + 14, { color: cwin ? 'brass' : 'bone', shadow: 'dark' });
    if (cwin) text(ctx, 'WINDOW!', hr.counter.x + 24, hr.counter.y + 23, { color: 'brass', shadow: 'dark' });
    else if (A.variant === 'gilded' && b.armor > 0) text(ctx, 'ARMOR ' + b.armor, hr.counter.x + 24, hr.counter.y + 23, { color: 'steel', shadow: 'dark' });
    else text(ctx, 'READY', hr.counter.x + 24, hr.counter.y + 23, { color: 'steel', shadow: 'dark' });
    ctx.restore();
  }
  function drawControls(ctx, ct) {
    if (!ct.mobile) return;
    var h = A.hero, st = ct.stick;
    R(ctx, OUT, st.x, st.y, st.w, st.h); R(ctx, '#151a1d', st.x + 1, st.y + 1, st.w - 2, st.h - 2);
    dith(ctx, '#252d33', st.x + 2, st.y + 2, st.w - 4, st.h - 4, 4);
    R(ctx, PAL.brassDk, st.x + 2, st.y + 2, st.w - 4, 1);
    function tri(cx, cy, dir, on) {
      var col = on ? '#ffd166' : '#b8c2ca';
      for (var i = 0; i < 4; i++) {
        var len = 2 + i * 2;
        if (dir === 'up') { R(ctx, OUT, cx - len, cy - 4 + i * 2, len * 2, 2); R(ctx, col, cx - len + 1, cy - 4 + i * 2, len * 2 - 2, 1); }
        if (dir === 'down') { R(ctx, OUT, cx - len, cy + 3 - i * 2, len * 2, 2); R(ctx, col, cx - len + 1, cy + 3 - i * 2, len * 2 - 2, 1); }
        if (dir === 'left') { R(ctx, OUT, cx - 4 + i * 2, cy - len, 2, len * 2); R(ctx, col, cx - 4 + i * 2, cy - len + 1, 1, len * 2 - 2); }
        if (dir === 'right') { R(ctx, OUT, cx + 3 - i * 2, cy - len, 2, len * 2); R(ctx, col, cx + 3 - i * 2, cy - len + 1, 1, len * 2 - 2); }
      }
    }
    var off = Math.round(st.r * 0.56), sd = A.stick.dx, sy2 = A.stick.dy;
    tri(st.cx, st.cy - off, 'up', (A.stick.active && sy2 < -0.35) || A.keys.KeyW || A.keys.ArrowUp);
    tri(st.cx, st.cy + off, 'down', (A.stick.active && sy2 > 0.35) || A.keys.KeyS || A.keys.ArrowDown);
    tri(st.cx - off, st.cy, 'left', (A.stick.active && sd < -0.35) || A.keys.KeyA || A.keys.ArrowLeft);
    tri(st.cx + off, st.cy, 'right', (A.stick.active && sd > 0.35) || A.keys.KeyD || A.keys.ArrowRight);
    var kx = st.cx + Math.round(A.stick.dx * st.r * 0.5), ky = st.cy + Math.round(A.stick.dy * st.r * 0.5), kr = ct.portrait ? 18 : 11;
    disc(ctx, kx, ky, kr, OUT); disc(ctx, kx, ky, kr - 2, '#3a444c'); disc(ctx, kx, ky, kr - 5, '#5f6b74'); disc(ctx, kx - 2, ky - 2, kr - 8, '#9aa7b2'); PX(ctx, '#fff6d8', kx - 3, ky - 3);
    function plate(x, y, w, hh, down) {
      R(ctx, OUT, x - 2, y - 2, w + 4, hh + 4);
      R(ctx, down ? '#4a1410' : '#3a2414', x, y, w, hh);
      R(ctx, down ? '#a8433a' : '#6a4c14', x + 1, y + 1, w - 2, hh - 2);
      dith(ctx, down ? '#c9604e' : '#8a6a22', x + 1, y + 1, w - 2, Math.round(hh * 0.45), 5);
      R(ctx, down ? '#ffc2b0' : '#f0d089', x + 1, y + 1, w - 2, 2);
      R(ctx, OUT, x + 1, y + hh - 3, w - 2, 2); PX(ctx, '#fff6d8', x + 4, y + 4); PX(ctx, '#fff6d8', x + w - 5, y + 4);
      [[x + 7, y + hh - 8], [x + w - 9, y + hh - 8]].forEach(function (p) { R(ctx, OUT, p[0] - 1, p[1] - 1, 4, 4); R(ctx, PAL.brass, p[0], p[1], 2, 2); });
    }
    var rl = ct.roll, rdown = h.roll > 0, rcd = h.rollCd > 0 && !rdown;
    plate(rl.x, rl.y, rl.w, rl.h, rdown);
    if (rcd) { R(ctx, '#14100d', rl.x + 4, rl.y + rl.h - 7, rl.w - 8, 4); R(ctx, '#9aa7b2', rl.x + 5, rl.y + rl.h - 6, Math.round((rl.w - 10) * (1 - h.rollCd / 0.42)), 2); }
    text(ctx, fit('ROLL', rl.w - 16, 2), rl.cx, rl.y + Math.round(rl.h / 2) - (ct.portrait ? 10 : 8), { color: rdown ? 'white' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
    var sl = ct.slash, sdown = h.slash > 0;
    plate(sl.x, sl.y, sl.w, sl.h, sdown);
    text(ctx, 'SLASH', sl.cx, sl.y + Math.round(sl.h / 2) - (ct.portrait ? 10 : 8), { color: sdown ? 'white' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
    if (h.counterCd <= 0 && (A.boss.state === 'stagger' || A.boss.state === 'recover' || A.boss.state === 'telegraph')) {
      var cw2 = Math.floor(A.t * 10) % 2 ? '#ffd166' : '#fff6d8';
      R(ctx, cw2, sl.x - 2, sl.y - 2, sl.w + 4, 2); R(ctx, cw2, sl.x - 2, sl.y + sl.h, sl.w + 4, 2);
      R(ctx, cw2, sl.x - 2, sl.y - 2, 2, sl.h + 4); R(ctx, cw2, sl.x + sl.w, sl.y - 2, 2, sl.h + 4);
    }
    var fr = ct.fire, fdown = A.fireHeld;
    plate(fr.x, fr.y, fr.w, fr.h, fdown);
    var frr = Math.round(Math.min(fr.w, fr.h) * 0.28);
    disc(ctx, fr.cx, fr.y + Math.round(fr.h * 0.42), frr + 2, OUT); disc(ctx, fr.cx, fr.y + Math.round(fr.h * 0.42), frr, fdown ? '#a8433a' : '#8a2a2c'); disc(ctx, fr.cx - 1, fr.y + Math.round(fr.h * 0.42) - 1, Math.max(2, frr - 3), fdown ? '#e0594a' : '#c2451a'); PX(ctx, '#fff6d8', fr.cx - 3, fr.y + Math.round(fr.h * 0.42) - 4);
    text(ctx, 'FIRE', fr.cx, fr.y + 7, { color: 'bone', align: 'center', scale: ct.portrait ? 2 : 1, shadow: 'dark' });
    text(ctx, A.gun.ammo + '/' + A.gun.maxAmmo, fr.cx, fr.y + fr.h - (ct.portrait ? 24 : 14), { color: fdown ? 'white' : 'brass', align: 'center', scale: ct.portrait ? 2 : 1, shadow: 'dark' });
  }

  /* ---------------------------------------------------------------- result overlay, main draw, layout audit, API */
  function drawDeck(ctx, f) {
    R(ctx, '#0b0e11', 0, 0, f.vw, f.vh);
    dith(ctx, '#151b20', 0, 0, f.vw, f.vh, 5);
    if (f.portrait) {
      var y0 = f.oy + 320;
      R(ctx, OUT, 0, y0, f.vw, 2); R(ctx, PAL.brassDk, 0, y0 + 2, f.vw, 1);
      for (var y = y0 + 4; y < f.vh; y += 26) {
        R(ctx, '#15100c', 0, y, f.vw, 24); dith(ctx, '#241a12', 0, y, f.vw, 24, 4); R(ctx, '#2c2118', 0, y + 24, f.vw, 1);
        for (var x = ((y / 26) & 1) ? 30 : 0; x < f.vw; x += 96) R(ctx, '#1c1410', x, y, 1, 24);
      }
    } else if (f.ox > 0) {
      R(ctx, '#15100c', 0, 0, f.ox, f.vh); dith(ctx, '#241a12', 0, 0, Math.max(0, f.ox - 4), f.vh, 4);
      for (var ly = 0; ly < f.vh; ly += 26) R(ctx, '#1c1410', 0, ly, Math.max(0, f.ox - 4), 1);
      R(ctx, OUT, f.ox - 3, 0, 3, f.vh); R(ctx, PAL.brassDk, f.ox - 2, 0, 1, f.vh);
    }
    var rx = f.ox + 480;
    if (rx < f.vw) {
      var rw = f.vw - rx;
      R(ctx, '#15100c', rx, 0, rw, f.vh); dith(ctx, '#241a12', rx + 4, 0, Math.max(0, rw - 4), f.vh, 4);
      for (var ry = 0; ry < f.vh; ry += 26) R(ctx, '#1c1410', rx + 4, ry, Math.max(0, rw - 4), 1);
      R(ctx, OUT, rx, 0, 3, f.vh); R(ctx, PAL.brassDk, rx + 1, 0, 1, f.vh);
    }
  }
  function drawResult(ctx, f) {
    var vw = f.vw, vh = f.vh, win = !!A.hit;
    dith(ctx, '#05070a', 0, 0, vw, vh, 12);
    var cw = f.portrait ? vw - 48 : f.mobile ? Math.min(460, vw - 60) : 380;
    var cxx = Math.round((vw - cw) / 2), ch = f.portrait ? 268 : f.mobile ? 214 : 200;
    var cyy = f.mobile ? Math.max(10, Math.round((vh - ch) / 2)) : Math.round((320 - ch) / 2);
    panel(ctx, cxx, cyy, cw, ch, 'hud');
    R(ctx, PAL.brass, cxx + 2, cyy + 2, cw - 4, 2); R(ctx, PAL.brass, cxx + 2, cyy + ch - 4, cw - 4, 2);
    var bx = cxx + 12, bw = cw - 24, by = cyy + 12, bandH = f.portrait ? 54 : 42;
    R(ctx, OUT, bx - 2, by - 2, bw + 4, bandH + 4);
    R(ctx, win ? '#8a6a22' : '#6a1f1a', bx, by, bw, bandH);
    dith(ctx, win ? '#c9a227' : '#8f2a24', bx, by, bw, bandH, 4);
    dith(ctx, '#14100d', bx, by + bandH - 12, bw, 12, 6);
    R(ctx, win ? '#f0d089' : '#e07a5f', bx, by, bw, 2); R(ctx, '#14100d', bx, by + bandH - 1, bw, 1);
    [[bx + 4, by + 5], [bx + bw - 8, by + 5], [bx + 4, by + bandH - 9], [bx + bw - 8, by + bandH - 9]].forEach(function (p) {
      R(ctx, OUT, p[0] - 1, p[1] - 1, 6, 6); R(ctx, PAL.brass, p[0], p[1], 4, 4); PX(ctx, '#fff6d8', p[0], p[1]);
    });
    var tsc = f.portrait ? 3 : f.mobile ? 3 : 2;
    text(ctx, win ? 'VICTORY' : 'DEFEATED', cxx + Math.round(cw / 2), by + Math.round((bandH - 7 * tsc) / 2), { color: 'white', align: 'center', scale: tsc, shadow: 'dark' });
    var y = by + bandH + 12, lh = f.portrait ? 22 : 16, mid = cxx + Math.round(cw / 2);
    text(ctx, fit(A.boss.name, cw - 56, 1), mid, y, { color: 'steel', align: 'center', shadow: 'dark' }); y += lh;
    if (win) { text(ctx, '+' + (A.paid || A.reward) + ' GOLD', mid, y, { color: 'brass', align: 'center', scale: f.mobile ? 2 : 1, shadow: 'dark' }); y += lh + (f.mobile ? 6 : 4); }
    else { text(ctx, fit(A.msg || 'THE CAPTAIN KEEPS THE DECK.', cw - 56, 1), mid, y, { color: 'bone', align: 'center', shadow: 'dark' }); y += lh; }
    R(ctx, OUT, cxx + 34, y - 4, cw - 68, 2); R(ctx, PAL.brassDk, cxx + 38, y - 3, cw - 76, 1); y += 8;
    text(ctx, fit('KEGS ' + A.stats.kegs + '  COUNTERS ' + A.stats.counters + '  PARRY ' + A.stats.parries, cw - 56, 1), mid, y, { color: 'steel', align: 'center', shadow: 'dark' }); y += lh;
    text(ctx, fit(win ? (A.loot > 0 ? 'LOOT: ' + A.loot + 'G TO YOUR HOLD' : 'LOOT HANDED TO YOUR HOLD') : 'THE DECK FALLS SILENT.', cw - 56, 1), mid, y, { color: win ? 'bone' : 'steel', align: 'center', shadow: 'dark' });
    var btnH = f.portrait ? 64 : f.mobile ? 44 : 30, btnW = cw - 56, btnX = cxx + 28, btnY = cyy + ch - btnH - 16;
    panel(ctx, btnX, btnY, btnW, btnH, 'parch');
    R(ctx, '#fff6d8', btnX + 2, btnY + 2, btnW - 4, 1);
    text(ctx, 'TAP TO CLOSE', mid, btnY + Math.round((btnH - 14) / 2), { color: 'ink', align: 'center', scale: 2, shadow: null });
    if (Math.floor(A.t * 3) % 2) { R(ctx, PAL.brassDk, mid - 5, btnY - 8, 11, 2); PX(ctx, PAL.brassDk, mid - 1, btnY - 10); }
  }
  function draw(ctx) {
    if (!A || !A.active) return;
    var f = frameOf();
    ctx.imageSmoothingEnabled = false;
    drawDeck(ctx, f);
    var shx = A.shake > 0 ? Math.round(Math.sin(A.t * 92) * Math.min(2, A.shake)) : 0;
    var shy = A.shake > 0 ? Math.round(Math.cos(A.t * 71) * Math.min(2, A.shake)) : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(f.ox, f.oy, 480, 320); ctx.clip();
    ctx.translate(f.ox + shx, f.oy + shy);
    drawWorld(ctx);
    if (A.flash > 0) {
      var fw = A.flash > 0.1 ? 3 : 1;
      R(ctx, '#efe3c6', 0, 0, 480, fw); R(ctx, '#efe3c6', 0, 320 - fw, 480, fw); R(ctx, '#efe3c6', 0, 0, fw, 320); R(ctx, '#efe3c6', 480 - fw, 0, fw, 320);
    }
    if (A.phase === 'in' || A.phase === 'out') {
      var p = clamp(A.wipe, 0, 1), k = Math.round(p * 12) / 12, edge = f.ox + Math.round(480 * k);
      if (k < 1) { R(ctx, '#0b0e11', A.wipeIn ? edge : f.ox, f.oy, A.wipeIn ? f.ox + 480 - edge : edge - f.ox, 320); R(ctx, PAL.brass, A.wipeIn ? edge : edge - 2, f.oy, 2, 320); }
    }
    ctx.restore();
    R(ctx, OUT, f.ox - 2, f.oy - 2, 484, 2); R(ctx, OUT, f.ox - 2, f.oy + 320, 484, 2); R(ctx, OUT, f.ox - 2, f.oy, 2, 320); R(ctx, OUT, f.ox + 480, f.oy, 2, 320);
    drawHud(ctx, f.ox, f.oy);
    var ct = controlsOf();
    if (ct.mobile) drawControls(ctx, ct);
    if (A.phase === 'in' || A.phase === 'out') {
      var p2 = clamp(A.wipe, 0, 1), k2 = Math.round(p2 * 12) / 12;
      if (k2 < 1) { var edge2 = Math.round(f.vw * k2); R(ctx, '#0b0e11', A.wipeIn ? edge2 : 0, 0, A.wipeIn ? f.vw - edge2 : edge2, f.vh); R(ctx, PAL.brass, A.wipeIn ? edge2 : edge2 - 2, 0, 2, f.vh); }
    }
    if (A.phase === 'done') drawResult(ctx, f);
  }
  function aims() {
    var f = frameOf(), ct = controlsOf(), out = [];
    if (A && A.active) {
      if (A.phase === 'done') out.push({ x: 0, y: 0, w: f.vw, h: f.vh, act: 'close' });
      else if (ct.mobile) {
        out.push({ x: ct.stick.x, y: ct.stick.y, w: ct.stick.w, h: ct.stick.h, act: 'stick' });
        out.push({ x: ct.roll.x, y: ct.roll.y, w: ct.roll.w, h: ct.roll.h, act: 'roll' });
        out.push({ x: ct.slash.x, y: ct.slash.y, w: ct.slash.w, h: ct.slash.h, act: 'slash' });
        out.push({ x: ct.fire.x, y: ct.fire.y, w: ct.fire.w, h: ct.fire.h, act: 'fire' });
      } else out.push({ x: f.ox, y: f.oy, w: 480, h: 320, act: 'scene' });
    }
    return out;
  }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function layoutAudit() {
    var f = frameOf(), hr = hudRects(), ct = controlsOf(), errs = [], list = [], ctrl = [];
    var keys = ['player', 'boss', 'counter'], i, j;
    var floor = { k: 'floor', x: AR.X + f.ox, y: AR.Y + f.oy, w: AR.W, h: AR.H };
    for (i = 0; i < keys.length; i++) {
      var r = { k: keys[i], x: hr[keys[i]].x + f.ox, y: hr[keys[i]].y + f.oy, w: hr[keys[i]].w, h: hr[keys[i]].h };
      list.push(r);
      if (r.x < 0 || r.x + r.w > f.vw || r.y < 0 || r.y + r.h > f.vh) errs.push(keys[i] + ' outside buffer');
      if (overlap(r, floor)) errs.push(keys[i] + ' overlaps the arena floor');
    }
    for (i = 0; i < list.length; i++) for (j = i + 1; j < list.length; j++) if (overlap(list[i], list[j])) errs.push('hud overlap ' + list[i].k + '/' + list[j].k);
    if (ct.mobile) {
      var names = ['stick', 'roll', 'slash', 'fire'];
      var vp = window.Viewport || {};
      var sx = vp.scaleX || (vp.vw && vp.w ? vp.vw / vp.w : 1), sy = vp.scaleY || (vp.vh && vp.h ? vp.vh / vp.h : 1);
      for (i = 0; i < names.length; i++) {
        var c = ct[names[i]], cr = { k: names[i], x: c.x, y: c.y, w: c.w, h: c.h };
        ctrl.push(cr);
        if (cr.x < 0 || cr.y < 0 || cr.x + cr.w > f.vw || cr.y + cr.h > f.vh) errs.push(names[i] + ' outside buffer');
        for (j = 0; j < list.length; j++) if (overlap(cr, list[j])) errs.push(names[i] + ' overlaps hud ' + list[j].k);
        if (overlap(cr, floor)) errs.push(names[i] + ' overlaps the arena floor');
        var pw = cr.w * sx, ph = cr.h * sy;
        if (pw < 43.9 || ph < 43.9) errs.push(names[i] + ' under 44 CSS px: ' + pw.toFixed(1) + 'x' + ph.toFixed(1));
      }
      for (i = 0; i < ctrl.length; i++) for (j = i + 1; j < ctrl.length; j++) if (overlap(ctrl[i], ctrl[j])) errs.push('controls overlap ' + ctrl[i].k + '/' + ctrl[j].k);
    }
    return { errors: errs, ok: errs.length === 0, hud: list, controls: ctrl, floor: floor, frame: { x: f.ox, y: f.oy, w: 480, h: 320 }, view: { vw: f.vw, vh: f.vh, mobile: f.mobile, portrait: f.portrait } };
  }
  function info() {
    if (!A) return { active: false };
    var b = A.boss, h = A.hero;
    return {
      active: !!A.active, phase: A.phase, t: +A.t.toFixed(2), biome: A.biome, variant: A.variant, region: A.region,
      boss: { name: b.name, hp: b.hp, maxHp: b.maxHp, phase: b.phase, state: b.state, stun: +b.stun.toFixed(2), stag: Math.round(b.stagger), armor: b.armor, armorMax: b.armorMax, weak: +b.weakT.toFixed(2), core: !!b.core, orbs: b.orbs ? b.orbs.length : 0, x: Math.round(b.x), y: Math.round(b.y) },
      hero: { hp: h.hp, maxHp: h.maxHp, x: Math.round(h.x), y: Math.round(h.y), roll: +h.roll.toFixed(3), rollCd: +h.rollCd.toFixed(3), iframe: +h.iframe.toFixed(3), inv: +h.inv.toFixed(2), moving: !!h.moving, ammo: A.gun.ammo, reloading: +h.reloading.toFixed(2), gunCd: +h.gunCd.toFixed(3), muzzle: +h.muzzle.toFixed(2), slash: +h.slash.toFixed(2), slashCd: +h.slashCd.toFixed(2) },
      gun: { base: A.gun.base, name: A.gun.name, pellets: A.gun.pellets, dmg: A.gun.dmg, cd: A.gun.cd, spread: A.gun.spread, ammo: A.gun.ammo, maxAmmo: A.gun.maxAmmo },
      telegraphs: A.tele.map(function (tl) { return { kind: tl.kind, t: +tl.t.toFixed(2), dur: tl.dur, live: +Math.max(0, tl.dur - tl.t).toFixed(2), mode: tl.mode || '', mag: !!tl.mag }; }),
      bullets: A.bullets.length,
      enemyBullets: A.bullets.filter(function (x) { return !x.friendly; }).length,
      friendlyBullets: A.bullets.filter(function (x) { return x.friendly; }).length,
      hazards: A.haz.length, blasts: A.blasts.length,
      props: A.props.map(function (p) { return { type: p.type, x: p.x, y: p.y, alive: p.alive, hp: p.hp, cracked: !!p.cracked, absorbed: p.absorbed, fuse: +p.fuse.toFixed(2) }; }),
      kegs: A.props.filter(function (p) { return p.type === 'keg' && p.alive; }).length,
      pickups: A.pickups.length, loot: A.loot, stop: A.stop, shake: A.shake, stats: A.stats, paid: A.paid, reward: A.reward, hit: A.hit, msg: A.msg,
      result: (A.phase === 'done' || A.phase === 'out') ? { win: !!A.hit, paid: A.paid, loot: A.loot } : null,
      layout: layoutAudit()
    };
  }
  /* test hooks (never used by normal play) */
  /* deterministic phase script hook: exact damage, ignores armor/stagger multipliers */
  function arenaHit(n) {
    if (!A || A.phase !== 'play') return info();
    var b = A.boss; n = Math.max(1, Math.round(n || 10));
    b.hp = Math.max(0, b.hp - n); b.flash = 0.04; A.stats.dealt += n;
    tag(b.x + (RND() - 0.5) * 14, b.y - 62, '' + n, 'bone');
    if (b.hp <= 0) { victory(); return info(); }
    if (b.phase === 1 && b.hp <= b.maxHp * 0.66) enterPhase(2);
    else if (b.phase === 2 && b.hp <= b.maxHp * 0.33) enterPhase(3);
    return info();
  }
  function arenaKeg() {
    if (!A || A.phase !== 'play') return null;
    var best = null, bd = 1e9;
    for (var i = 0; i < A.props.length; i++) {
      var p = A.props[i];
      if (p.type === 'keg' && p.alive) { var d = Math.hypot(p.x - A.boss.x, p.y - A.boss.y); if (d < bd) { bd = d; best = p; } }
    }
    if (!best) return null;
    detonate(best);
    return info();
  }
  function arenaShot(kind) { if (!A || A.phase !== 'play') return null; A.tele.length = 0; startAttack(kind || pickAttack()); return info(); }
  function arenaStagger() { if (A && A.phase === 'play') startStagger(); return info(); }
  function arenaSetGun(id) { if (!A) return null; A.gun = makeGun(id); A.hero.reloading = 0; return info(); }
  function arenaRoll(dx, dy) { if (A && A.phase === 'play') rollNow(dx === undefined ? 0 : dx, dy === undefined ? 0 : dy); return info(); }
  function arenaBullet(x, y, ang, spd) { if (!A || A.phase !== 'play') return null; enemyShot(x === undefined ? A.hero.x : x, y === undefined ? A.hero.y - 14 : y, ang === undefined ? Math.PI : ang, spd || 90, DANGER().bul, {}); return info(); }
  function arenaSlash() { if (A && A.phase === 'play') slashPress(); return info(); }

  window.BossArena = {
    open: open, close: close, update: update, draw: draw, aims: aims, info: info,
    tap: tap, pressA: pressA, pressB: pressB, pressSlash: pressSlash, leave: leave, dismiss: dismiss,
    state: function () { return A; }, active: function () { return !!(A && A.active); },
    bufToScene: bufToScene, bufToFloor: bufToFloor, layoutAudit: layoutAudit, hudRects: hudRects, controlsOf: controlsOf, frameOf: frameOf,
    arenaInfo: info, arenaHit: arenaHit, arenaKeg: arenaKeg, arenaShot: arenaShot, arenaStagger: arenaStagger, arenaSetGun: arenaSetGun, arenaRoll: arenaRoll, arenaSlash: arenaSlash, arenaBullet: arenaBullet,
    GUNS: GUNS, BIOMES: BIOMES, ARENA: AR
  };
})();
