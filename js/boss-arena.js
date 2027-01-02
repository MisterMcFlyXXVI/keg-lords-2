/* Keg Lords — Captain Boss Arena (js/boss-arena.js).
   Camera-panned 2D arenas with floor shapes from js/arena-floors.js, 4 biome skins,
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
  /* Playable floor in world coordinates. X/Y are the fixed wall margins (so the camera never leaves
     painted stone); W/H are set from the floor template each time an arena opens. */
  var AR = { X: 56, Y: 72, W: 520, H: 360 };
  var MARGIN_R = 56, MARGIN_B = 48;
  function worldW() { return AR.X + AR.W + MARGIN_R; }
  function worldH() { return AR.Y + AR.H + MARGIN_B; }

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
  /* Ordered dither as a cached 4x4 pattern tile: same pixels as per-pixel fillRect, one fill per span.
     The per-pixel version cost 300k+ fillRect calls a frame on a portrait phone. */
  var DPAT = {};
  function pat(g, col, lvl) {
    var k = col + '|' + lvl;
    if (DPAT[k]) return DPAT[k];
    var c = document.createElement('canvas'); c.width = 4; c.height = 4;
    var t = c.getContext('2d'); t.fillStyle = col;
    for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) if (BAYER[j][i] < lvl) t.fillRect(i, j, 1, 1);
    return (DPAT[k] = g.createPattern(c, 'repeat'));
  }
  function dith(g, col, x, y, w, h, lvl) {
    if (w <= 0 || h <= 0) return;
    g.fillStyle = pat(g, col, lvl === undefined ? 8 : lvl);
    g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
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
  function dithDisc(g, col, cx, cy, r, lvl) { dithEllipse(g, col, cx, cy, r, r, lvl); }
  function dithEllipse(g, col, cx, cy, rx, ry, lvl) {
    g.fillStyle = pat(g, col, lvl); cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -ry; y <= ry; y++) {
      var ww = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.001))));
      g.fillRect(cx - ww, cy + y, ww * 2 + 1, 1);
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

  /* ---------------------------------------------------------------- baked background per biome */
  var ART = {};
  /* worn battle-ring inlay painted in the centre of every arena floor */
  function drawInlay(g, pal, cx, cy) {
    dithRingAt(g, pal.floor[0], cx, cy, 62, 54, 7);
    ring(g, cx, cy, 63, 62, OUT); ring(g, cx, cy, 55, 54, OUT);
    dithRingAt(g, pal.floor[3], cx, cy, 61, 56, 4);
    ring(g, cx, cy, 58, 57, pal.grout);
    for (var i = 0; i < 16; i++) {
      var a = i / 16 * Math.PI * 2, sx = Math.round(cx + Math.cos(a) * 58.5), sy = Math.round(cy + Math.sin(a) * 58.5);
      R(g, OUT, sx - 1, sy - 1, 3, 3); R(g, BRASS, sx, sy, 1, 1);
      if (i % 2 === 0) PX(g, '#fff6d8', sx, sy);
    }
    dithDisc(g, pal.floor[1], cx, cy, 32, 5);
    ring(g, cx, cy, 33, 32, pal.grout);
    ring(g, cx, cy, 30, 29, pal.groutHi);
    for (var k = 0; k < 4; k++) {
      var ka = k * Math.PI / 2 + Math.PI / 4;
      for (var d = 4; d < 24; d++) PX(g, k % 2 ? pal.floor[3] : pal.floor[0], Math.round(cx + Math.cos(ka) * d), Math.round(cy + Math.sin(ka) * d * 0.92));
    }
    disc(g, cx, cy, 5, OUT); disc(g, cx, cy, 4, BRASS); disc(g, cx - 1, cy - 1, 2, '#f0d089'); PX(g, '#fff6d8', cx - 1, cy - 2);
  }
  /* biome rim architecture: recessed arches, pillars, crystal veins, magma gutters, icicles, snowdrifts */
  function paintBiomeRim(g, biome, pal) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, i, x, y;
    A.floor.exit.forEach(function (ex0) {
      var nx = fx0 + ex0;
      R(g, OUT, nx - 14, fy0 - 20, 29, 20);
      R(g, '#0b0e11', nx - 12, fy0 - 19, 25, 19);
      for (var a = 0; a < 8; a++) { var aw = Math.round(Math.sqrt(144 - a * a)); R(g, '#0b0e11', nx - aw, fy0 - 20 + a, aw * 2 + 1, 1); }
      R(g, pal.wall[2], nx - 14, fy0 - 21, 29, 2);
      R(g, pal.wall[0], nx - 14, fy0 - 19, 2, 19); R(g, pal.wall[2], nx + 13, fy0 - 19, 1, 19);
      R(g, pal.wall[2], nx - 2, fy0 - 23, 5, 3); PX(g, '#fff6d8', nx, fy0 - 23);
    });
    if (biome === 'plenty') {
      [[fx0 + 62, fy0 + 12], [fx0 + fw - 62, fy0 + 12]].forEach(function (c) {
        x = c[0]; y = c[1];
        R(g, OUT, x - 5, y, 11, 22); R(g, '#e8cd8a', x - 4, y + 1, 9, 20); R(g, '#c99a54', x - 4, y + 1, 3, 20);
        R(g, '#8a6a4a', x - 4, y + 6, 9, 1); R(g, '#8a6a4a', x - 4, y + 15, 9, 1); R(g, '#fff2b0', x + 2, y + 2, 2, 16);
        R(g, OUT, x - 7, y - 2, 15, 4); R(g, '#e8cd8a', x - 6, y - 1, 13, 2);
      });
      [[fx0 + 24, fy0 + fh - 16], [fx0 + fw - 26, fy0 + 20]].forEach(function (c) {
        for (var r = 0; r < 3; r++) { ring(g, c[0], c[1] + r, 7 - r, 5 - r, OUT); ring(g, c[0], c[1] + r, 6 - r, 5 - r, r === 1 ? '#d2a26a' : '#b8843f'); }
      });
      [[fx0 + 74, fy0 + fh - 12], [fx0 + fw - 80, fy0 + fh - 14]].forEach(function (c) {
        R(g, OUT, c[0] - 1, c[1] - 4, 3, 9); R(g, OUT, c[0] - 4, c[1] - 1, 9, 3);
        R(g, '#e08a3a', c[0], c[1] - 3, 1, 7); R(g, '#e08a3a', c[0] - 3, c[1], 7, 1); PX(g, '#fff6d8', c[0], c[1]);
      });
      line(g, fx0 + 14, fy0 + fh - 8, fx0 + 34, fy0 + fh - 14, OUT, 3); line(g, fx0 + 14, fy0 + fh - 8, fx0 + 34, fy0 + fh - 14, '#8a6a4a', 1);
      line(g, fx0 + 24, fy0 + fh - 11, fx0 + 29, fy0 + fh - 6, '#8a6a4a', 1);
      ring(g, fx0 + fw - 52, fy0 + fh - 10, 6, 4, OUT); ring(g, fx0 + fw - 52, fy0 + fh - 10, 5, 4, '#d2a26a');
    } else if (biome === 'ancient') {
      for (i = 0; i * 42 < fw - 20; i++) { x = fx0 + 12 + i * 42; R(g, '#3d5a2a', x, fy0 - 21, 14, 2); dith(g, '#5f7a36', x + 2, fy0 - 20, 10, 3, 5); PX(g, '#9fbf62', x + 3, fy0 - 21); }
      [[fx0 - 6, fy0 + 40], [fx0 - 6, fy0 + fh - 80], [fx0 + fw + 1, fy0 + 70], [fx0 + fw + 1, fy0 + fh - 50]].forEach(function (c) {
        var vx = c[0], vy = c[1];
        line(g, vx, vy, vx + 5, vy + 10, OUT, 3); line(g, vx, vy, vx + 5, vy + 10, '#2e9a6a', 2); line(g, vx, vy, vx + 4, vy + 9, '#8ff0c0', 1);
        line(g, vx + 5, vy + 10, vx + 2, vy + 22, '#1f6a4a', 1); PX(g, '#d0ffe8', vx + 2, vy + 3); PX(g, '#d0ffe8', vx + 4, vy + 8);
      });
    } else if (biome === 'roar') {
      for (i = 0; i * 30 < fw - 20; i++) { x = fx0 + 14 + i * 30; R(g, '#241a18', x, fy0 - 21, 9, 3); R(g, '#6a4a40', x + 1, fy0 - 21, 4, 1); if (i % 2) PX(g, '#c2451a', x + 6, fy0 - 20); }
      line(g, fx0 + 8, fy0 + 7, fx0 + fw - 8, fy0 + 7, OUT, 4); line(g, fx0 + 8, fy0 + 7, fx0 + fw - 8, fy0 + 7, '#c2451a', 2);
      line(g, fx0 + 12, fy0 + 7, fx0 + fw - 20, fy0 + 7, '#ff8a1c', 1);
      for (i = 0; i * 20 < fw - 20; i++) { x = fx0 + 16 + i * 20; if (i % 3 === 0) PX(g, '#ffd166', x, fy0 + 7); }
      line(g, fx0 + 8, fy0 + fh - 7, fx0 + fw - 8, fy0 + fh - 7, OUT, 4); line(g, fx0 + 8, fy0 + fh - 7, fx0 + fw - 8, fy0 + fh - 7, '#8a2a12', 2);
      line(g, fx0 + 16, fy0 + fh - 7, fx0 + fw - 28, fy0 + fh - 7, '#ff8a1c', 1);
      [fx0 + 70, fx0 + fw / 2 - 16, fx0 + fw - 100].forEach(function (gx) {
        R(g, OUT, gx - 1, fy0 + fh + 1, 32, 8); R(g, '#2a201e', gx, fy0 + fh + 2, 30, 6);
        for (var k = 0; k < 6; k++) R(g, '#6a5a54', gx + 2 + k * 5, fy0 + fh + 2, 2, 6);
        R(g, '#3a2c2b', gx, fy0 + fh + 4, 30, 1);
      });
      [[fx0 + 46, fy0 + 40], [fx0 + fw - 46, fy0 + fh - 46]].forEach(function (c) {
        for (var r = 0; r < 4; r++) { line(g, c[0] - 8 + r * 4, c[1] + 6, c[0] - 6 + r * 4, c[1] - 4, OUT, 3); line(g, c[0] - 8 + r * 4, c[1] + 6, c[0] - 6 + r * 4, c[1] - 4, '#5a3a30', 1); PX(g, '#c2451a', c[0] - 6 + r * 4, c[1] - 4); }
      });
    } else if (biome === 'frost') {
      for (i = 0; i * 12 < fw - 6; i++) { x = fx0 + 2 + i * 12; var ih = 4 + ((i * 5) % 6); R(g, OUT, x - 1, fy0 - 10, 4, ih + 1); R(g, '#d4f0ff', x, fy0 - 10, 2, ih); PX(g, '#ffffff', x, fy0 - 10 + ih - 1); }
      for (i = 0; i * 32 < fh - 20; i++) { var cy3 = fy0 + 16 + i * 32; line(g, fx0 - 7, cy3, fx0 - 1, cy3 + 8, '#9abccc', 1); line(g, fx0 + fw + 7, cy3 + 6, fx0 + fw + 1, cy3 + 14, '#9abccc', 1); }
      [[fx0 + 20, fy0 + fh - 4], [fx0 + fw - 20, fy0 + fh - 4], [fx0 + 20, fy0 + 4], [fx0 + fw - 20, fy0 + 4]].forEach(function (c) {
        dithEllipse(g, '#e8f6fc', c[0], c[1], 22, 7, 6); dithEllipse(g, '#ffffff', c[0] - 3, c[1] - 2, 12, 3, 5);
        dithEllipse(g, '#8aa4b0', c[0] + 2, c[1] + 3, 18, 3, 4);
      });
    }
  }
  /* corner bone + gold coin heaps tucked beside the braziers */
  function paintRim(g, biome, pal) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, i, x, y;
    var heaps = [[fx0 + 30, fy0 + 26], [fx0 + fw - 36, fy0 + 24], [fx0 + 32, fy0 + fh - 28], [fx0 + fw - 32, fy0 + fh - 26]];
    for (i = 0; i < heaps.length; i++) {
      x = heaps[i][0]; y = heaps[i][1];
      dithEllipse(g, '#000000', x, y + 4, 15, 5, 8);
      for (var c = 0; c < 9; c++) {
        var cx2 = x - 8 + ((c * 5 + i * 3) % 17), cy2 = y - ((c % 3 === 0) ? 3 : 1) + (c % 2);
        R(g, OUT, cx2 - 1, cy2 - 1, 6, 5); R(g, '#c9a227', cx2, cy2, 4, 3); R(g, '#ffd166', cx2, cy2, 3, 1); PX(g, '#fff6d8', cx2, cy2);
      }
      var bx2 = x + 6, by2 = y - 4;
      R(g, OUT, bx2 - 2, by2 - 1, 7, 5); R(g, BONE, bx2 - 1, by2, 5, 3); PX(g, OUT, bx2, by2 + 1); PX(g, OUT, bx2 + 2, by2 + 1);
      line(g, x - 11, y + 1, x - 4, y - 2, OUT, 2); line(g, x - 11, y + 1, x - 4, y - 2, BONE, 1);
    }
  }
  /* ---------------------------------------------------------------- floor styles + set dressing
     Everything here is baked into the world canvas once. Roar and frost colours stay free of green. */
  var SEAM = { plenty: ['#8a6a34', '#c2a45c'], ancient: ['#3d5a2a', '#6a8a3a'], roar: ['#4a3f3a', '#6a5a52'], frost: ['#a8c8d4', '#e8f6fc'] };
  var DUST = { plenty: '#efe0aa', ancient: '#8a9472', roar: '#7a6a62', frost: '#eaf6fc' };
  var TIMBER = {
    plenty: ['#3a2414', '#6a4628', '#80572f', '#a8804a'], ancient: ['#2a2014', '#4e3c24', '#63502e', '#8a7448'],
    roar: ['#160c0a', '#33201a', '#422a20', '#6a4636'], frost: ['#2a2c34', '#4e5460', '#626a76', '#98a4b0']
  };
  var WATER = {
    plenty: ['#14384e', '#2a6a8a', '#d4f0ff'], ancient: ['#123634', '#1f5a5a', '#c8e8d8'],
    roar: ['#1c1018', '#3a2430', '#c9a08a'], frost: ['#0e2438', '#2a4e78', '#ffffff']
  };
  function paintTemple(g, biome, pal) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, T = 26, x, y, i = 0;
    for (y = 0; y < fh; y += T) for (x = 0; x < fw; x += T, i++) {
      var w = Math.min(T, fw - x), h = Math.min(T, fh - y), px = fx0 + x, py = fy0 + y, q = hsh(x + 3, y + 7);
      var ci = q < 0.2 ? 0 : q < 0.62 ? 1 : 2;
      R(g, pal.floor[ci], px, py, w, h);
      R(g, OUT, px, py, w, 1); R(g, OUT, px, py, 1, h);
      R(g, pal.groutHi, px + 1, py + 1, w - 2, 1); R(g, pal.floor[3], px + 1, py + 2, 1, h - 4);
      R(g, pal.floor[2], px + 2, py + h - 2, w - 3, 1);
      dith(g, pal.floor[2], px + 3, py + 3, w - 6, h - 6, 2 + ((q * 17) | 0) % 4);
      var carved = (((x / T) | 0) + ((y / T) | 0)) % 4 === 0 && w === T && h === T;
      if (carved && q > 0.35) { ring(g, px + 13, py + 13, 7, 6, pal.grout); ring(g, px + 13, py + 12, 6, 5, pal.floor[3]); R(g, pal.grout, px + 12, py + 10, 3, 7); R(g, pal.grout, px + 10, py + 12, 7, 3); }
      if (q > 0.93) { R(g, OUT, px + 3, py + 3, w - 6, h - 6); R(g, pal.grout, px + 4, py + 5, w - 8, h - 9); dith(g, pal.floor[2], px + 4, py + h - 9, w - 8, 5, 6); }
      else if (q > 0.8) { line(g, px + 3, py + 4, px + 12, py + 13, pal.grout, 1); line(g, px + 12, py + 13, px + 9, py + h - 3, pal.grout, 1); }
    }
  }
  function paintPlanks(g, biome) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, t = TIMBER[biome] || TIMBER.plenty, y, row = 0;
    for (y = 0; y < fh; y += 14, row++) {
      var h = Math.min(14, fh - y), x = -((row * 47) % 90);
      while (x < fw) {
        var len = 66 + Math.round(hsh(row * 7 + 2, x + 500) * 70), x0 = Math.max(0, x), x1 = Math.min(fw, x + len);
        if (x1 - x0 > 1) {
          var px = fx0 + x0, py = fy0 + y, w = x1 - x0, q = hsh(x + 900, row);
          R(g, t[q < 0.3 ? 1 : 2], px, py, w, h);
          R(g, t[3], px + 1, py + 1, w - 2, 1); R(g, t[1], px, py + h - 3, w, 2);
          R(g, OUT, px, py + h - 1, w, 1); R(g, OUT, px, py, 1, h);
          for (var k = 0; k < w / 22; k++) { var gx = px + 4 + Math.floor(hsh(row + k * 13, x + 7) * Math.max(1, w - 18)); R(g, t[1], gx, py + 4 + (k % 3) * 2, 6 + (k % 4) * 3, 1); }
          if (w > 12) { PX(g, OUT, px + 4, py + 4); PX(g, t[3], px + 4, py + 3); PX(g, OUT, px + 4, py + h - 5); PX(g, OUT, px + w - 4, py + 4); }
          if (q > 0.84) dith(g, t[0], px + 2, py + 2, w - 4, h - 4, 7);
          if (q > 0.5 && q < 0.56) { ring(g, px + (w >> 1), py + 6, 3, 2, t[0]); PX(g, t[0], px + (w >> 1), py + 6); }
        }
        x += len;
      }
    }
    /* wet sheen in long soft bands */
    for (var i = 0; i < 22; i++) {
      var sx = fx0 + 20 + Math.floor(hsh(i * 7, 61) * (fw - 60)), sy = fy0 + 10 + Math.floor(hsh(i * 11, 67) * (fh - 20));
      dithEllipse(g, (WATER[biome] || WATER.plenty)[1], sx, sy, 14 + (i % 4) * 6, 3, 4);
      R(g, (WATER[biome] || WATER.plenty)[2], sx - 5, sy - 1, 7 + (i % 3) * 3, 1);
    }
  }
  /* small stone with ink outline and a 1-2px contact shadow */
  function stone(g, pal, x, y, r) {
    dithEllipse(g, '#000000', x + 1, y + Math.round(r * 0.6), r + 1, 2, 10);
    disc(g, x, y, r, OUT); disc(g, x, y, r - 1, pal.wall[0]); R(g, pal.wall[2], x - (r >> 1), y - (r >> 1), Math.max(1, r - 1), 1);
  }
  function lightPool(g, x, y, rx) {
    var ry = Math.round(rx * 0.55);
    dithEllipse(g, '#ff8a1c', x, y, rx, ry, 1); dithEllipse(g, '#ffb020', x, y, Math.round(rx * 0.7), Math.round(ry * 0.7), 2);
    dithEllipse(g, '#ffd166', x, y, Math.round(rx * 0.4), Math.round(ry * 0.4), 3);
  }
  var DRESS = {
    runner: function (g, d, x, y) {
      R(g, OUT, x - 1, y - 1, d.w + 2, d.h + 2); R(g, '#6a1f1a', x, y, d.w, d.h); R(g, '#8a2a2c', x + 6, y, d.w - 12, d.h);
      dith(g, '#4a1410', x + 6, y, d.w - 12, d.h, 3);
      [x + 2, x + d.w - 5].forEach(function (bx) { R(g, '#8a6a22', bx, y, 3, d.h); R(g, '#d4a84f', bx + 1, y, 1, d.h); });
      for (var dy = 22; dy < d.h - 20; dy += 46) {
        var cx = x + (d.w >> 1);
        for (var k = -9; k <= 9; k++) { var w = 9 - Math.abs(k); R(g, '#d4a84f', cx - w, y + dy + k, 1, 1); R(g, '#d4a84f', cx + w, y + dy + k, 1, 1); }
        R(g, '#4a1410', cx - 2, y + dy - 2, 5, 5); PX(g, '#f0d089', cx, y + dy);
      }
      /* bare patches and a torn end */
      for (var i = 0; i < 9; i++) dithEllipse(g, '#3a1410', x + 10 + Math.floor(hsh(i, 71) * (d.w - 20)), y + Math.floor(hsh(i * 3, 73) * d.h), 6 + (i % 3) * 3, 3 + (i % 2) * 2, 6);
      for (var f = 2; f < d.w - 2; f += 5) { R(g, '#d4a84f', x + f, y - 5, 1, 4); if (f % 15 !== 2) R(g, '#d4a84f', x + f, y + d.h + 1, 1, 3 + (f % 3)); }
    },
    coins: function (g, d, x, y) {
      for (var i = 0; i < d.n; i++) {
        var a = hsh(i * 5 + d.x, 83) * 6.283, rr = Math.sqrt(hsh(i * 9, d.y + 89)) * d.r;
        var cx = Math.round(x + Math.cos(a) * rr), cy = Math.round(y + Math.sin(a) * rr * 0.55);
        R(g, '#4a3410', cx - 1, cy + 1, 4, 2); R(g, OUT, cx - 1, cy - 1, 4, 3); R(g, i % 3 ? '#d4a84f' : '#f0d089', cx, cy - 1, 2, 2);
        if (i % 7 === 0) PX(g, '#fff6d8', cx, cy - 1);
      }
    },
    cracks: function (g, d, x, y, pal) {
      for (var b = 0; b < 4; b++) {
        var a = b * 1.57 + hsh(d.x, b) * 0.9, px = x, py = y;
        for (var k = 0; k < 3; k++) {
          var nx = px + Math.cos(a + (hsh(d.y + k, b) - 0.5) * 1.4) * d.r / 3, ny = py + Math.sin(a + (hsh(d.x + k, b) - 0.5) * 1.4) * d.r / 4;
          line(g, px, py, nx, ny, OUT, k === 0 ? 2 : 1); line(g, px, py + 1, nx, ny + 1, pal.floor[3], 1); line(g, px, py, nx, ny, OUT, 1);
          px = nx; py = ny;
        }
      }
      for (var c = 0; c < 5; c++) R(g, pal.grout, x - 8 + c * 4, y - 3 + (c * 7) % 7, 2, 2);
    },
    rubble: function (g, d, x, y, pal) {
      dithEllipse(g, pal.grout, x, y + 2, d.r, Math.round(d.r * 0.5), 6);
      for (var i = 0; i < d.n; i++) {
        var a = hsh(i + d.x, 97) * 6.283, rr = hsh(i, d.y + 101) * d.r;
        stone(g, pal, Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * 0.55), 2 + (i % 3 === 0 ? 2 : 0));
      }
    },
    table: function (g, d, x, y) {
      /* a collapsed table lies flat, so it reads as floor litter rather than cover */
      dithEllipse(g, '#000000', x + 2, y + 5, 28, 8, 8);
      for (var i = 0; i < 3; i++) { R(g, OUT, x - 24 + i * 2, y - 10 + i * 6, 44, 6); R(g, i % 2 ? '#6a4628' : '#80572f', x - 23 + i * 2, y - 9 + i * 6, 42, 4); R(g, '#a8804a', x - 22 + i * 2, y - 9 + i * 6, 30, 1); }
      line(g, x - 26, y + 9, x - 14, y + 16, OUT, 4); line(g, x - 25, y + 9, x - 14, y + 15, '#80572f', 2);
      line(g, x + 22, y - 12, x + 32, y - 4, OUT, 4); line(g, x + 22, y - 12, x + 31, y - 5, '#80572f', 2);
      ring(g, x + 30, y + 9, 4, 2, '#d4a84f'); R(g, OUT, x - 32, y - 2, 6, 5); R(g, '#9aa7b2', x - 31, y - 1, 4, 3);
    },
    drain: function (g, d, x, y, pal, biome) {
      var m = SEAM[biome] || SEAM.plenty;
      R(g, OUT, x, y, d.w, d.h); R(g, pal.wall[0], x + 1, y, 2, d.h); R(g, pal.wall[2], x + d.w - 2, y, 1, d.h);
      R(g, pal.grout, x + 3, y, d.w - 6, d.h); dith(g, '#000000', x + 3, y, d.w - 6, d.h, 8);
      for (var ry = 9; ry < d.h; ry += 19) R(g, (WATER[biome] || WATER.plenty)[1], x + 4, y + ry, 2, 5 + (ry % 7));
      /* a few iron grates, and breaks where the lining has slumped */
      for (var gy = 34; gy < d.h - 24; gy += 104) {
        R(g, OUT, x - 2, y + gy, d.w + 4, 20); R(g, pal.wall[2], x - 1, y + gy + 1, d.w + 2, 18);
        for (var bar = 3; bar < 17; bar += 4) R(g, OUT, x + 1, y + gy + bar, d.w - 2, 2);
      }
      for (var br = 80; br < d.h; br += 122) { R(g, pal.wall[0], x - 1, y + br, d.w + 2, 7); R(g, pal.wall[2], x - 1, y + br, d.w + 2, 1); R(g, OUT, x - 1, y + br + 7, d.w + 2, 1); }
      for (var i = 0; i < d.h / 16; i++) {
        var side = hsh(i, d.x) < 0.5 ? x - 1 : x + d.w, sy = y + Math.floor(hsh(i * 3, d.x + 5) * d.h);
        dithEllipse(g, m[0], side, sy, 4 + (i % 4), 3 + (i % 3), 10); dithEllipse(g, m[1], side, sy - 1, 2 + (i % 2), 2, 7);
      }
    },
    plinth: function (g, d, x, y, pal) {
      dithEllipse(g, '#000000', x + 2, y + 6, 19, 7, 10);
      R(g, OUT, x - 15, y - 7, 31, 15); R(g, pal.wall[1], x - 14, y + 2, 29, 5); R(g, pal.wall[0], x - 14, y - 6, 29, 8); R(g, pal.wall[2], x - 14, y - 6, 29, 1);
      disc(g, x - 1, y - 3, 8, OUT); disc(g, x - 1, y - 4, 7, pal.wall[2]); disc(g, x - 1, y - 4, 4, pal.wall[0]);
      line(g, x - 6, y - 8, x + 4, y - 1, OUT, 1); stone(g, pal, x + 18, y + 6, 4); stone(g, pal, x - 19, y + 3, 3); stone(g, pal, x + 12, y + 10, 2);
    },
    web: function (g, d, x, y, pal, biome) {
      var sx = d.x > AR.W / 2 ? -1 : 1, sy = d.y > AR.H / 2 ? -1 : 1, col = biome === 'frost' ? '#e8f6fc' : '#b9ad94';
      for (var i = 0; i <= 4; i++) {
        var a = i / 4 * Math.PI / 2, ex = x + sx * Math.cos(a) * d.r, ey = y + sy * Math.sin(a) * d.r * 0.8;
        for (var t = 0.05; t < 1; t += 0.035) if (((t * 60) | 0) % 3) PX(g, col, x + (ex - x) * t, y + (ey - y) * t);
      }
      for (var k = 1; k <= 3; k++) for (var j = 0; j <= 24; j++) {
        var b = j / 24 * Math.PI / 2, sag = 1 - 0.12 * Math.abs(Math.sin(b * 4));
        if (j % 3) PX(g, col, x + sx * Math.cos(b) * d.r * k / 4 * sag, y + sy * Math.sin(b) * d.r * 0.8 * k / 4 * sag);
      }
    },
    dust: function (g, d, x, y, pal, biome) {
      var col = DUST[biome] || DUST.plenty;
      dithEllipse(g, col, x, y, d.r, Math.round(d.r * 0.4), 2); dithEllipse(g, col, x + 6, y - 2, Math.round(d.r * 0.55), Math.round(d.r * 0.2), 3);
      for (var i = 0; i < d.r / 2; i++) PX(g, col, x - d.r + hsh(i, d.x) * d.r * 2, y - d.r * 0.4 + hsh(i, d.y) * d.r * 0.8);
    },
    scorch: function (g, d, x, y) {
      var ry = Math.round(d.r * 0.55);
      dithEllipse(g, '#120c0c', x, y, d.r, ry, 5); dithEllipse(g, '#120c0c', x - 5, y + 2, Math.round(d.r * 0.65), Math.round(ry * 0.65), 8);
      dithEllipse(g, '#6a5a54', x + 8, y - 3, Math.round(d.r * 0.4), Math.round(ry * 0.3), 4);
      for (var i = 0; i < d.r; i++) {
        var px = x - d.r + hsh(i, d.x + 3) * d.r * 2, py = y - ry + hsh(i, d.y + 9) * ry * 2;
        PX(g, i % 5 === 0 ? '#8a4a2a' : i % 2 ? '#8a7a72' : '#0c0808', px, py);
      }
    },
    /* decorative fissure: 1px, broken, dim and still, so it never reads as the live hazard */
    fissure: function (g, d, x, y, pal, biome) {
      var lit = biome === 'roar', px = x, py = y;
      for (var k = 1; k <= 6; k++) {
        var nx = x + d.w * k / 6, ny = y + d.h * k / 6 + (hsh(d.x, k) - 0.5) * 16;
        line(g, px, py + 1, nx, ny + 1, OUT, 2);
        if (k !== 3) line(g, px, py, nx, ny, lit ? '#8a2a12' : pal.grout, 1);
        if (lit && k % 2) PX(g, '#c2451a', (px + nx) >> 1, (py + ny) >> 1);
        if (k === 2 || k === 4) line(g, nx, ny, nx + 7, ny + (k === 2 ? 9 : -9), OUT, 1);
        px = nx; py = ny;
      }
    },
    bones: function (g, d, x, y) {
      var bone = '#b9ad94';
      dithEllipse(g, '#000000', x, y + 4, 17, 5, 8);
      for (var i = 0; i < 4; i++) { var rx = x - 12 + i * 6; line(g, rx, y - 5, rx + 3, y - 1, OUT, 3); line(g, rx + 3, y - 1, rx + 2, y + 4, OUT, 3); line(g, rx, y - 5, rx + 3, y - 1, bone, 1); line(g, rx + 3, y - 1, rx + 2, y + 4, bone, 1); }
      line(g, x - 15, y + 5, x + 12, y + 6, OUT, 3); line(g, x - 15, y + 5, x + 12, y + 6, bone, 1);
      disc(g, x + 17, y, 4, OUT); disc(g, x + 17, y - 1, 3, bone); PX(g, OUT, x + 16, y - 1); PX(g, OUT, x + 19, y - 1); PX(g, '#4a3a30', x + 14, y - 3);
    },
    sand: function (g, d, x, y, pal, biome) {
      var c = biome === 'roar' ? ['#4a3f3a', '#6a5a52'] : biome === 'frost' ? ['#cfeaf4', '#ffffff'] : ['#c2a060', '#e8cd8a'];
      var ry = Math.round(d.r * 0.34);
      /* a ragged drift: three soft lobes rather than one plate */
      [[0, 0, 1], [-0.55, 0.3, 0.55], [0.6, -0.25, 0.45]].forEach(function (l, n) {
        var lx = Math.round(x + l[0] * d.r), ly = Math.round(y + l[1] * ry), lr = Math.round(d.r * l[2]), lry = Math.max(3, Math.round(ry * l[2]));
        dithEllipse(g, c[0], lx, ly, lr, lry, 6); dithEllipse(g, c[1], lx - 3, ly - 2, Math.round(lr * 0.55), Math.max(2, Math.round(lry * 0.5)), n ? 4 : 7);
      });
      for (var i = 0; i < d.r; i++) PX(g, i % 2 ? c[1] : c[0], x - d.r - 8 + hsh(i, d.x) * (d.r * 2 + 16), y - ry - 5 + hsh(i, d.y) * (ry * 2 + 10));
    },
    net: function (g, d, x, y) {
      dithEllipse(g, '#000000', x + (d.w >> 1) + 2, y + (d.h >> 1) + 3, d.w >> 1, d.h >> 1, 5);
      for (var k = -d.h; k < d.w; k += 17) {
        var a0 = Math.max(0, -k), a1 = Math.min(d.h, d.w - k);
        if (a1 > a0) {
          line(g, x + k + a0, y + a0 + 1, x + k + a1, y + a1 + 1, OUT, 2); line(g, x + d.w - k - a0, y + a0 + 1, x + d.w - k - a1, y + a1 + 1, OUT, 2);
          line(g, x + k + a0, y + a0, x + k + a1, y + a1, '#d2a26a', 1); line(g, x + d.w - k - a0, y + a0, x + d.w - k - a1, y + a1, '#b8904f', 1);
        }
      }
      [[0, 0], [d.w, 0], [0, d.h], [d.w, d.h], [d.w >> 1, 0]].forEach(function (c) { disc(g, x + c[0], y + c[1], 4, OUT); disc(g, x + c[0], y + c[1], 3, '#9aa7b2'); PX(g, '#efe3c6', x + c[0] - 1, y + c[1] - 1); });
    },
    lantern: function (g, d, x, y) {
      lightPool(g, x, y + 6, 30);
      dithEllipse(g, '#000000', x + 1, y + 7, 7, 3, 10);
      R(g, OUT, x - 5, y - 9, 11, 16); R(g, '#8a6a22', x - 4, y - 8, 9, 14); R(g, '#ffd166', x - 3, y - 5, 7, 8); R(g, '#fff6d8', x - 1, y - 3, 3, 4);
      R(g, '#5a3d14', x, y - 5, 1, 8); R(g, '#d4a84f', x - 4, y - 8, 9, 2); ring(g, x, y - 11, 3, 2, OUT);
    },
    surf: function (g, d, x, y, pal, biome) {
      var c = WATER[biome] || WATER.plenty, left = d.side === 'left', len = left ? d.h : d.w, deep = left ? d.w : d.h;
      for (var i = 0; i < len; i++) {
        var reach = Math.round(deep * 0.72 + Math.sin((i + d.x) * 0.11) * deep * 0.16 + Math.sin(i * 0.31) * 2);
        var sx = left ? x : x + i, sy = left ? y + i : y + d.h - reach;
        dith(g, c[1], sx, sy, left ? reach : 1, left ? 1 : reach, 9);
        var near = Math.round(reach * 0.55);
        dith(g, c[0], sx, left ? sy : y + d.h - near, left ? near : 1, left ? 1 : near, 9);
        /* dark wet line on the timber just past the water */
        dith(g, '#000000', left ? x + reach : sx, left ? sy : sy - 3, left ? 3 : 1, left ? 1 : 3, 8);
      }
    }
  };
  function paintDress(g, biome, pal) {
    var list = A.floor.dress || [];
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.lair && A.hunt) continue;
      DRESS[d.k](g, d, AR.X + d.x, AR.Y + d.y, pal, biome);
    }
  }
  /* 4 foam frames for the cove waterline, baked once per biome and drawn over the still water */
  var FOAM = {};
  function drawFoam(ctx) {
    var list = A.floor.dress || [], frame = Math.floor(A.t * 4) % 4;
    for (var i = 0; i < list.length; i++) {
      var d = list[i]; if (d.k !== 'surf') continue;
      var key = A.biome + '_' + d.x + '_' + d.y + '_' + frame, c = FOAM[key];
      if (!c) {
        var col = (WATER[A.biome] || WATER.plenty)[2], left = d.side === 'left', len = left ? d.h : d.w, deep = left ? d.w : d.h;
        c = FOAM[key] = cv(d.w + 8, d.h + 8); var g = gc(c);
        var push = [0, 2, 3, 1][frame];
        for (var k = 0; k < len; k++) {
          var reach = Math.round(deep * 0.72 + Math.sin((k + d.x) * 0.11) * deep * 0.16 + Math.sin(k * 0.31) * 2) + push - 2;
          if ((k + frame * 3) % 17 < 12) PX(g, col, left ? reach : k, left ? k : d.h - reach);
          if ((k + frame * 5) % 23 < 5) PX(g, col, left ? reach - 7 : k, left ? k : d.h - reach + 7);
        }
      }
      ctx.drawImage(c, AR.X + d.x, AR.Y + d.y);
    }
  }
  /* 3/4 perimeter trim: cornice, buttresses, candle alcoves, lit lips and soft rim shade */
  function paintTrim(g, biome, pal) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, x, y, i;
    var hi = mix(pal.wall[2], '#ffffff', 0.3);
    /* rim shade on the floor, strongest under the north wall */
    dith(g, '#000000', fx0, fy0 + 8, fw, 8, 4); dith(g, '#000000', fx0, fy0 + 16, fw, 8, 1);
    dith(g, '#000000', fx0 + 5, fy0, 7, fh, 3); dith(g, '#000000', fx0 + fw - 12, fy0, 7, fh, 3);
    /* cornice over the north wall */
    R(g, OUT, fx0 - 14, fy0 - 29, fw + 28, 6); R(g, pal.wall[0], fx0 - 13, fy0 - 28, fw + 26, 4); R(g, hi, fx0 - 13, fy0 - 28, fw + 26, 1);
    for (x = 8; x < fw; x += 14) R(g, OUT, fx0 + x, fy0 - 24, 3, 3);
    function taken(cx) { return A.floor.exit.some(function (e) { return Math.abs(e - cx) < 34; }); }
    for (x = 36, i = 0; x < fw - 20; x += 72, i++) {
      if (taken(x)) continue;
      var px = fx0 + x;
      if (i % 2) {
        R(g, OUT, px - 8, fy0 - 20, 17, 17); R(g, '#0b0e11', px - 6, fy0 - 18, 13, 15); R(g, hi, px - 8, fy0 - 4, 17, 2);
        R(g, '#efe3c6', px - 1, fy0 - 9, 3, 5); R(g, '#ff8a1c', px - 1, fy0 - 13, 3, 4); PX(g, '#fff6d8', px, fy0 - 11);
        dithDisc(g, '#ffb020', px, fy0 - 11, 6, 3);
      } else {
        dith(g, '#000000', px + 7, fy0 - 22, 5, 30, 9);
        R(g, OUT, px - 8, fy0 - 26, 16, 34); R(g, pal.wall[0], px - 7, fy0 - 25, 14, 32); R(g, pal.wall[2], px - 7, fy0 - 25, 4, 32);
        dith(g, pal.wall[1], px + 1, fy0 - 25, 6, 32, 9); R(g, OUT, px - 9, fy0 - 2, 18, 1); R(g, hi, px - 8, fy0 - 1, 16, 2); R(g, hi, px - 7, fy0 - 25, 14, 1);
      }
    }
    /* side walls: lit inner bevel on the west, shaded on the east, with stepped buttresses */
    R(g, hi, fx0 - 2, fy0, 1, fh); R(g, OUT, fx0 - 1, fy0, 1, fh); R(g, OUT, fx0 + fw, fy0, 2, fh); R(g, pal.wall[1], fx0 + fw + 2, fy0, 2, fh);
    for (y = 54; y < fh - 40; y += 96) {
      [[fx0 - 14, 1], [fx0 + fw + 2, -1]].forEach(function (w) {
        var bx = w[0], by = fy0 + y;
        R(g, OUT, bx - 1, by - 1, 14, 30); R(g, pal.wall[0], bx, by, 12, 18); R(g, pal.wall[2], bx, by, 12, 2);
        R(g, pal.wall[1], bx, by + 18, 12, 10); R(g, OUT, bx, by + 17, 12, 1); dith(g, '#000000', bx, by + 29, 12, 4, 9);
      });
    }
    /* south lip catches the light */
    R(g, OUT, fx0 - 2, fy0 + fh, fw + 4, 2); R(g, hi, fx0 - 2, fy0 + fh + 2, fw + 4, 2); R(g, pal.wall[1], fx0 - 2, fy0 + fh + 4, fw + 4, 6); R(g, OUT, fx0 - 2, fy0 + fh + 10, fw + 4, 1);
    for (x = 20; x < fw; x += 34) R(g, OUT, fx0 + x, fy0 + fh + 4, 1, 6);
  }
  /* stone faces and bevels wherever a pit meets floor, so the cut reads as a stepped drop */
  function paintBevels(g, pal) {
    var hi = mix(pal.wall[2], '#ffffff', 0.3);
    function floorAt(x, y) { return x > 0 && x < AR.W && y > 0 && y < AR.H && !ArenaFloors.blockAt(A.floor, x, y, 0, 0, 0); }
    A.floor.blocks.forEach(function (b) {
      if (b.kind !== 'pit') return;
      var x = AR.X + b.x, y = AR.Y + b.y, k;
      for (k = 0; k < b.w; k += 4) {
        var w = Math.min(4, b.w - k);
        if (floorAt(b.x + k + 2, b.y - 2)) {
          R(g, hi, x + k, y - 3, w, 2); R(g, OUT, x + k, y - 1, w, 1); R(g, pal.wall[0], x + k, y, w, 6); R(g, pal.wall[1], x + k, y + 6, w, 5);
          R(g, OUT, x + k, y + 11, w, 1); dith(g, '#000000', x + k, y + 12, w, 4, 9); if ((b.x + k) % 16 === 0) R(g, OUT, x + k, y, 1, 11);
        }
        if (floorAt(b.x + k + 2, b.y + b.h + 2)) { R(g, OUT, x + k, y + b.h - 1, w, 1); R(g, hi, x + k, y + b.h, w, 2); }
      }
      for (k = 0; k < b.h; k += 4) {
        var h = Math.min(4, b.h - k);
        if (floorAt(b.x - 2, b.y + k + 2)) { R(g, hi, x - 3, y + k, 2, h); R(g, OUT, x - 1, y + k, 1, h); R(g, pal.wall[0], x, y + k, 4, h); R(g, OUT, x + 4, y + k, 1, h); }
        if (floorAt(b.x + b.w + 2, b.y + k + 2)) { R(g, OUT, x + b.w - 5, y + k, 1, h); R(g, pal.wall[1], x + b.w - 4, y + k, 4, h); R(g, OUT, x + b.w, y + k, 1, h); R(g, hi, x + b.w + 1, y + k, 2, h); }
      }
    });
  }

  var BG = [];   /* most recent world bakes, newest last */
  function arenaBackground(biome) {
    var key = biome + ':' + A.floorId + (A.hunt ? ':wild' : '');
    for (var bi = 0; bi < BG.length; bi++) if (BG[bi].key === key) return BG[bi].c;
    var pal = BIOMES[biome] || BIOMES.plenty;
    var ww = worldW(), wh = worldH();
    var c = cv(ww, wh), g = gc(c);
    /* solid rock courses out to the world edge, shaded back so the floor reads first */
    R(g, pal.wall[1], 0, 0, ww, wh);
    for (var ry = 0, row = 0; ry < wh; ry += 12, row++) {
      for (var bx = (row & 1) ? -11 : 0; bx < ww; bx += 22) {
        var rq = hsh(bx + 41, ry + 3);
        R(g, OUT, bx, ry, 1, 12); R(g, OUT, bx, ry + 11, 22, 1);
        R(g, pal.wall[rq < 0.5 ? 0 : 1], bx + 1, ry, 21, 11);
        if (rq > 0.7) R(g, pal.wall[2], bx + 2, ry + 1, 12, 1);
      }
    }
    dith(g, '#0b0e11', 0, 0, ww, wh, 9);
    R(g, OUT, AR.X - 16, AR.Y - 26, AR.W + 32, AR.H + 44);
    R(g, pal.wall[1], AR.X - 14, AR.Y - 24, AR.W + 28, 14); dith(g, pal.wall[0], AR.X - 14, AR.Y - 24, AR.W + 28, 14, 5);
    R(g, pal.wall[2], AR.X - 14, AR.Y - 24, AR.W + 28, 1);
    /* arena wall frame: chunky 3/4 wall with top face, side pillars and base trim */
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H;
    R(g, OUT, fx0 - 10, fy0 - 12, fw + 20, fh + 24);
    R(g, pal.wall[1], fx0 - 8, fy0 - 10, fw + 16, fh + 20);
    var wy, wx, bh = 5;
    for (wy = fy0 - 10; wy < fy0; wy += bh) {
      var off = (((wy - fy0) / bh) & 1) ? -9 : 0;
      for (wx = fx0 - 8 + off; wx < fx0 + fw + 8; wx += 18) {
        var q = hsh(wx + 7, wy + 13);
        var x1 = Math.min(fx0 + fw + 8, wx + 17), x0 = Math.max(fx0 - 8, wx);
        if (x1 - x0 < 2) continue;
        R(g, pal.wall[q < 0.4 ? 1 : q < 0.8 ? 0 : 2], x0, wy, x1 - x0, bh - 1);
        R(g, OUT, x0, wy + bh - 1, x1 - x0, 1); R(g, OUT, x0, wy, 1, bh - 1);
        if (q > 0.78) R(g, pal.wall[2], x0 + 1, wy, Math.max(2, (x1 - x0) - 2), 1);
      }
    }
    for (wy = fy0 + fh; wy < fy0 + fh + 10; wy += bh) {
      var off2 = (((wy - fy0 - fh) / bh) & 1) ? -9 : 0;
      for (wx = fx0 - 8 + off2; wx < fx0 + fw + 8; wx += 18) {
        var q2 = hsh(wx + 11, wy + 29);
        var x12 = Math.min(fx0 + fw + 8, wx + 17), x02 = Math.max(fx0 - 8, wx);
        if (x12 - x02 < 2) continue;
        R(g, pal.wall[q2 < 0.4 ? 1 : q2 < 0.8 ? 0 : 2], x02, wy, x12 - x02, bh - 1);
        R(g, OUT, x02, wy, x12 - x02, 1); R(g, OUT, x02, wy, 1, bh - 1);
      }
    }
    /* side pillars: lit inner face, ink joint, cap blocks */
    for (wx = fx0 - 8; wx < fx0; wx += 4) {
      R(g, pal.wall[wx % 8 ? 0 : 1], wx, fy0 - 2, 4, fh + 4);
    }
    for (wx = fx0 + fw; wx < fx0 + fw + 8; wx += 4) {
      R(g, pal.wall[wx % 8 ? 1 : 0], wx, fy0 - 2, 4, fh + 4);
    }
    for (wy = fy0; wy < fy0 + fh; wy += 14) {
      R(g, OUT, fx0 - 8, wy, 8, 1); R(g, pal.wall[2], fx0 - 7, wy + 1, 5, 1); R(g, pal.wall[2], fx0 - 3, wy + 1, 2, 1);
      R(g, OUT, fx0 + fw, wy + 3, 8, 1); R(g, pal.wall[2], fx0 + fw + 1, wy + 4, 5, 1);
    }
    R(g, pal.wall[2], fx0 - 8, fy0 - 10, fw + 16, 1); R(g, pal.wall[2], fx0 - 8, fy0 + fh + 9, fw + 16, 1);
    /* iron wall rings + hanging chains along the top wall face */
    for (var ci2 = 0; ci2 * 44 < fw - 60; ci2++) {
      var cx3 = fx0 + 38 + ci2 * 44, cy2 = fy0 - 5;
      if (ci2 % 3 === 2) continue;
      ring(g, cx3, cy2, 4, 3, OUT); ring(g, cx3, cy2, 3, 2, ci2 % 2 ? '#9aa7b2' : '#5f6b74');
      PX(g, '#c5d0d8', cx3 - 2, cy2 - 2); PX(g, OUT, cx3 + 1, cy2 + 3);
    }
    for (wx = 0; wx * 38 < fw - 80; wx++) {
      var chx = fx0 + 54 + wx * 38, chy = fy0 - 9;
      if (Math.abs(chx - (fx0 + fw / 2)) < 28) continue;
      for (var lk = 0; lk < 5; lk++) { PX(g, OUT, chx - 1, chy + lk * 2); PX(g, '#9aa7b2', chx, chy + lk * 2); PX(g, OUT, chx + 1, chy + lk * 2); }
    }
    var style = A.floor.style || 'flag';
    if (style === 'temple') paintTemple(g, biome, pal);
    else if (style === 'planks') paintPlanks(g, biome);
    else {
    /* hand-set flagstone floor: staggered courses, varied slab widths, cracks, bevels, ink grout */
    var heights = [], acc = 0, rows = [32, 29, 30, 31, 28, 31, 29];
    for (var hi = 0, left = fh; left > 0; hi++) {
      var step0 = rows[hi % rows.length];
      if (left - step0 < 16) step0 = left;
      heights.push(step0); left -= step0;
    }
    for (var ty = 0; ty < heights.length; ty++) {
      var y0 = fy0 + acc, hh2 = heights[ty], yEnd = y0 + hh2; acc += hh2;
      var seed = ty * 31 + biome.length * 7, xcur = fx0, slab = 0;
      while (xcur < fx0 + fw) {
        var rw = 30 + Math.round(hsh(seed + slab * 13, ty * 17 + 5) * 28);
        if (fx0 + fw - xcur - rw < 22) rw = fx0 + fw - xcur;
        var xEnd2 = Math.min(fx0 + fw, xcur + rw), w2 = xEnd2 - xcur;
        var hh3 = hsh(seed + slab * 7 + 3, ty * 11 + 9);
        var ci3 = hh3 < 0.22 ? 0 : hh3 < 0.52 ? 1 : hh3 < 0.8 ? 2 : 3;
        R(g, pal.floor[ci3], xcur, y0, w2, hh2);
        R(g, pal.floor[Math.min(3, ci3 + 1)], xcur + 1, y0 + 1, w2 - 2, 1);
        R(g, pal.floor[Math.min(3, ci3 + 1)], xcur + 1, y0 + 1, 1, hh2 - 2);
        R(g, pal.floor[Math.max(0, ci3 - 1)], xcur + 1, y0 + hh2 - 2, w2 - 2, 1);
        R(g, pal.floor[Math.max(0, ci3 - 1)], xcur + w2 - 2, y0 + 1, 1, hh2 - 2);
        dith(g, pal.floor[ci3 > 0 ? ci3 - 1 : 0], xcur + 2, y0 + 2, w2 - 4, hh2 - 4, 2 + ((hh3 * 9) | 0) % 3);
        if (hh3 > 0.35) { var chip = 1 + ((hh3 * 10) | 0) % 3; R(g, pal.floor[Math.max(0, ci3 - 1)], hh3 > 0.7 ? xEnd2 - chip - 1 : xcur + 1, y0 + 1, chip, 2); }
        if (hh3 > 0.58) {
          var cck = xcur + 4 + Math.round(hh3 * Math.max(2, w2 - 14)), cky = y0 + 4;
          line(g, cck, cky, cck + 6, cky + 6, pal.grout, 1);
          line(g, cck + 6, cky + 6, cck + 2, Math.min(yEnd - 2, cky + 12), pal.grout, 1);
          if (hh3 > 0.8) { line(g, cck + 6, cky + 6, cck + 12, cky + 9, pal.grout, 1); PX(g, pal.floor[3], cck + 1, cky + 1); }
        }
        R(g, OUT, xcur, y0, w2, 1); R(g, OUT, xcur, y0, 1, hh2);
        R(g, pal.groutHi, xcur + 1, y0 + 1, w2 - 2, 1);
        xcur = xEnd2; slab++;
      }
    }
    }
    /* irregular stone edge trim around the floor rim */
    for (var ex = 0; ex < fw; ex += 9) {
      var ew2 = Math.min(9, fw - ex), eh = 3 + Math.round(hsh(ex + 11, 41) * 2);
      R(g, pal.wall[2], fx0 + ex, fy0, ew2, eh); R(g, OUT, fx0 + ex, fy0 + eh, ew2, 1);
      if (((ex / 9) | 0) % 3 === 1) R(g, pal.wall[0], fx0 + ex + 2, fy0 + 1, 2, 2);
      R(g, pal.wall[1], fx0 + ex, fy0 + fh - eh, ew2, eh); R(g, OUT, fx0 + ex, fy0 + fh - eh - 1, ew2, 1);
      if (((ex / 9) | 0) % 4 === 2) R(g, pal.wall[2], fx0 + ex + 1, fy0 + fh - eh + 1, 3, 1);
    }
    for (var ey = 0; ey < fh; ey += 9) {
      var eh2 = Math.min(9, fh - ey), ew = 3 + Math.round(hsh(ey + 17, 53) * 2);
      R(g, pal.wall[2], fx0, fy0 + ey, ew, eh2); R(g, OUT, fx0 + ew, fy0 + ey, 1, eh2);
      R(g, pal.wall[1], fx0 + fw - ew, fy0 + ey, ew, eh2); R(g, OUT, fx0 + fw - ew - 1, fy0 + ey, 1, eh2);
    }
    /* worn battle-ring inlay in the centre of the flagstones */
    if (A.floor.inlay) drawInlay(g, pal, fx0 + fw / 2, fy0 + fh / 2);
    /* biome dressing (ancient is the only green biome; roar and frost stay green-free) */
    var i, j, px, py2, q5, dense = Math.max(1, Math.round(fw * fh / (380 * 210)));
    if (style === 'planks') { /* timber carries its own wear */ }
    else if (pal.detail === 'sand') {
      for (i = 0; i < 16 * dense; i++) {
        px = fx0 + 10 + Math.round(hsh(i * 7 + 1, 3) * (fw - 20));
        py2 = fy0 + 8 + Math.round(hsh(i * 11 + 5, 9) * (fh - 16));
        dithEllipse(g, '#efe0aa', px, py2, 9 + (i % 3) * 3, 4, 5);
        checker(g, pal.floor[3], px - 6, py2 - 1, 12, 2, i & 1);
        if (i % 4 === 0) { PX(g, '#b04a3c', px + 3, py2 + 1); PX(g, '#fff6d8', px + 3, py2); }
      }
    } else if (pal.detail === 'moss') {
      for (i = 0; i < 18 * dense; i++) {
        px = fx0 + 8 + Math.round(hsh(i * 9 + 2, 7) * (fw - 16));
        py2 = fy0 + 8 + Math.round(hsh(i * 5 + 3, 11) * (fh - 16));
        dithEllipse(g, '#5f7a36', px, py2, 8 + (i % 4) * 3, 4, 5);
        dithEllipse(g, '#7a9a46', px - 2, py2 - 1, 4 + (i % 3) * 2, 2, 4);
        if (i % 3 === 0) { R(g, '#3d5a2a', px, py2, 1, 4); PX(g, '#9fbf62', px, py2 - 1); }
      }
    } else if (pal.detail === 'magma') {
      for (i = 0; i < 10 * dense; i++) {
        px = fx0 + 14 + Math.round(hsh(i * 7 + 4, 5) * (fw - 28));
        py2 = fy0 + 12 + Math.round(hsh(i * 13 + 1, 8) * (fh - 24));
        line(g, px - 12, py2, px, py2 + 5, OUT, 1);
        line(g, px, py2 + 5, px + 13, py2 + 1, '#8a2a12', 1);
      }
      /* basalt rim chips, no green */
      for (i = 0; i < 24 * dense; i++) {
        px = fx0 + 6 + Math.round(hsh(i * 3 + 9, 2) * (fw - 12));
        py2 = fy0 + 6 + Math.round(hsh(i * 17 + 3, 4) * (fh - 12));
        R(g, '#241a18', px, py2, 2, 1); PX(g, '#6a4a40', px, py2);
      }
    } else if (pal.detail === 'ice') {
      for (i = 0; i < 12 * dense; i++) {
        px = fx0 + 14 + Math.round(hsh(i * 7 + 6, 3) * (fw - 28));
        py2 = fy0 + 12 + Math.round(hsh(i * 11 + 2, 7) * (fh - 24));
        line(g, px - 14, py2 - 4, px + 6, py2 + 2, '#cfeaf4', 1);
        line(g, px + 6, py2 + 2, px + 15, py2 - 3, '#9abccc', 1);
        line(g, px - 4, py2 + 5, px + 10, py2 + 9, '#3e5868', 1);
        dithEllipse(g, '#d4f0ff', px, py2, 8, 3, 4);
      }
    }
    /* biome rim architecture and corner coin/bone heaps */
    paintBiomeRim(g, biome, pal); if (!A.hunt) paintRim(g, biome, pal);
    paintTrim(g, biome, pal); paintDress(g, biome, pal);
    /* grounded perimeter shadows inside the floor */
    dith(g, '#000000', fx0, fy0, fw, 8, 7);
    dith(g, '#000000', fx0, fy0 + fh - 6, fw, 6, 6);
    dith(g, '#000000', fx0, fy0, 5, fh, 6);
    dith(g, '#000000', fx0 + fw - 5, fy0, 5, fh, 6);
    /* corner brazier bowls (flames draw live) */
    paintPits(g, pal); paintBevels(g, pal);
    var corners = A.floor.braziers;
    for (i = 0; i < corners.length; i++) {
      var sx = fx0 + corners[i][0], sy = fy0 + corners[i][1];
      /* warm pool under each brazier, chained back to the nearer side wall */
      lightPool(g, sx, sy + 6, 46);
      var toX = corners[i][0] < AR.W / 2 ? fx0 - 2 : fx0 + fw + 2;
      if (Math.abs(toX - sx) < 30) for (var lk = 0; lk <= 6; lk++) { var cx4 = Math.round(sx + (toX - sx) * lk / 6), cy4 = Math.round(sy + 2 - lk * 2 + Math.sin(lk / 6 * Math.PI) * 4); R(g, OUT, cx4 - 1, cy4 - 1, 4, 3); PX(g, '#9aa7b2', cx4, cy4); }
      dithDisc(g, '#000000', sx, sy + 4, 11, 8);
      disc(g, sx, sy + 2, 8, OUT); disc(g, sx, sy + 1, 7, pal.wall[0]); disc(g, sx - 1, sy - 1, 5, pal.wall[2]);
      ring(g, sx, sy + 2, 8, 7, BRASS); ring(g, sx, sy + 2, 5, 4, '#8a6a22');
      R(g, OUT, sx - 3, sy - 5, 7, 3); R(g, '#5f6b74', sx - 2, sy - 4, 5, 2); PX(g, BRASS, sx - 1, sy - 4);
      R(g, OUT, sx - 4, sy + 8, 9, 3); R(g, '#3a2a1a', sx - 3, sy + 8, 7, 2);
    }
    BG.push({ key: key, c: c }); if (BG.length > 3) BG.shift();
    return c;
  }
  /* Carved-away floor: sea in the sun-bleached and temple skins, lava under basalt, black water under ice. */
  var PIT = {
    plenty: ['#0e2230', '#1c3a4e', '#2e5a72', '#7ab0c4'], ancient: ['#0a1210', '#14241e', '#22382c', '#5a7a52'],
    roar: ['#2a0c06', '#8a2a12', '#c2451a', '#ffb020'], frost: ['#06101c', '#12243a', '#1e3a5a', '#d4f0ff']
  };
  function paintPits(g, pal) {
    var t = PIT[A.biome] || PIT.plenty, list = A.floor.blocks, i, x, y;
    var pits = list.filter(function (b) { return b.kind === 'pit'; });
    /* lip first, then the fill, so neighbouring steps merge into one basin */
    pits.forEach(function (b) { R(g, OUT, AR.X + b.x - 3, AR.Y + b.y - 3, b.w + 6, b.h + 6); R(g, pal.wall[2], AR.X + b.x - 2, AR.Y + b.y - 2, b.w + 4, b.h + 4); });
    for (i = 0; i < pits.length; i++) {
      var b = pits[i]; x = AR.X + b.x; y = AR.Y + b.y;
      R(g, t[1], x, y, b.w, b.h); dith(g, t[0], x, y, b.w, b.h, 6);
      for (var k = 0; k < Math.floor(b.w * b.h / 260); k++) {
        var px = x + 3 + Math.floor(hsh(k * 7 + i, 11) * Math.max(1, b.w - 14)), py = y + 3 + Math.floor(hsh(k * 13 + i, 5) * Math.max(1, b.h - 6));
        R(g, t[2], px, py, 8, 1); if (k % 3 === 0) R(g, t[3], px + 2, py, 3, 1);
      }
    }
    /* shadowed drop along every north lip */
    pits.forEach(function (b) {
      if (!ArenaFloors.blockAt(A.floor, b.x + b.w / 2, b.y - 1, 0, 0, 0)) dith(g, '#000000', AR.X + b.x, AR.Y + b.y, b.w, 7, 10);
    });
  }
  /* Cove rock: packed boulders over a strata face, corners cut in two steps, cargo lashed on top. */
  function paintCliff(g, pal, w, h) {
    var hi = mix(pal.wall[2], '#ffffff', 0.3), x, y, row = 0;
    R(g, OUT, 0, 0, w, h + LIFT); R(g, pal.wall[1], 1, 1, w - 2, h - 1);
    /* angular ledges of uneven size, each with a lit top edge, a shaded foot and clipped corners */
    for (y = 1; y < h; row++) {
      var rh = Math.min(h - y, 18 + ((hsh(row, w) * 16) | 0)); if (h - y - rh < 10) rh = h - y;
      for (x = 1; x < w - 1;) {
        var q = hsh(x + 3, y + w), rw = 24 + ((q * 38) | 0); if (w - 1 - x - rw < 18) rw = w - 1 - x;
        var tone = q < 0.33 ? pal.wall[0] : q < 0.66 ? mix(pal.wall[0], pal.wall[2], 0.5) : pal.wall[1];
        R(g, tone, x, y, rw, rh); R(g, hi, x + 3, y + 1, Math.max(2, rw - 9), 1); R(g, pal.wall[2], x + 1, y + 2, 2, Math.max(1, rh - 7));
        dith(g, pal.wall[1], x + (rw >> 1), y + 3, (rw >> 1) - 1, Math.max(1, rh - 6), 7); dith(g, '#000000', x, y + rh - 5, rw, 4, 6);
        R(g, OUT, x, y + rh - 1, rw, 1); R(g, OUT, x + rw - 1, y, 1, rh);
        R(g, OUT, x, y, 3, 2); R(g, OUT, x + rw - 4, y, 3, 3); R(g, OUT, x, y + rh - 4, 2, 3);
        if (q > 0.55 && rh > 14) { line(g, x + rw * 0.4, y + 3, x + rw * 0.55, y + rh * 0.6, OUT, 1); line(g, x + rw * 0.55, y + rh * 0.6, x + rw * 0.5, y + rh - 2, OUT, 1); }
        x += rw;
      }
      y += rh;
    }
    R(g, OUT, 0, h, w, 1); R(g, pal.wall[1], 1, h + 1, w - 2, LIFT - 2);
    for (x = 3; x < w - 6; x += 11) { var s2 = hsh(x, h); R(g, pal.wall[0], x, h + 2, 6, 3 + ((s2 * 5) | 0)); R(g, OUT, x + 7, h + 1, 1, LIFT - 3); R(g, pal.wall[2], x, h + 2, 6, 1); }
    dith(g, '#000000', 1, h + 8, w - 2, LIFT - 9, 7); dith(g, '#000000', 0, h + LIFT, w, 2, 9);
    if (w > 100) {
      var crate = propSprite('crate', A.biome, false), barrel = propSprite('barrel', A.biome, false);
      g.drawImage(crate, w - 62, h - 48); g.drawImage(crate, w - 40, h - 46); g.drawImage(crate, w - 52, h - 66); g.drawImage(barrel, 18, h - 44);
      DRESS.net(g, { w: 70, h: 44 }, w - 70, h - 62);
    }
    /* two-step notch on the free bottom corners */
    [[0, 1], [w, -1]].forEach(function (e) {
      for (var n = 0; n < 2; n++) { var nw = 8 - n * 4, ny = h + LIFT - (n + 1) * 5; g.clearRect(e[1] > 0 ? 0 : w - nw, ny, nw, 5 + 2); R(g, OUT, e[1] > 0 ? nw : w - nw - 1, ny, 1, 5); R(g, OUT, e[1] > 0 ? 0 : w - nw, ny - 1, nw, 1); }
    });
  }
  /* Raised masonry block: lit top face over a shaded front face, 1px ink, 1-2px contact shadow. */
  var LIFT = 14;
  function wallSprite(b) {
    var key = 'wall_' + A.biome + '_' + b.w + 'x' + b.h;
    if (ART[key]) return ART[key];
    var pal = BIOMES[A.biome] || BIOMES.plenty, c = cv(b.w, b.h + LIFT + 2), g = gc(c), x, y;
    var topH = b.h, faceY = topH;
    if (A.floor.style === 'planks') { paintCliff(g, pal, b.w, b.h); ART[key] = c; return c; }
    R(g, OUT, 0, 0, b.w, b.h + LIFT);
    R(g, pal.wall[0], 1, 1, b.w - 2, topH - 1);
    for (y = 1; y < topH; y += 16) for (x = ((y >> 4) & 1) ? -12 : 0; x < b.w; x += 26) {
      var x0 = Math.max(1, x), x1 = Math.min(b.w - 1, x + 25), h = Math.min(15, topH - y);
      R(g, hsh(x + 5, y) < 0.5 ? pal.wall[0] : pal.wall[2], x0, y, x1 - x0, h);
      dith(g, pal.wall[1], x0, y + (h >> 1), x1 - x0, h - (h >> 1), 6);
      R(g, OUT, x0, y + h, x1 - x0, 1); R(g, OUT, x1, y, 1, h);
    }
    R(g, mix(pal.wall[2], '#ffffff', 0.3), 1, 1, b.w - 2, 1);
    R(g, OUT, 0, faceY, b.w, 1);
    R(g, pal.wall[1], 1, faceY + 1, b.w - 2, LIFT - 2);
    dith(g, '#000000', 1, faceY + 7, b.w - 2, LIFT - 8, 6);
    for (x = 8; x < b.w - 4; x += 18) R(g, OUT, x, faceY + 1, 1, LIFT - 2);
    dith(g, '#000000', 0, b.h + LIFT, b.w, 2, 9);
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
    } else if (type === 'stack') {
      var cr = propSprite('crate', biome, false);
      c = cv(44, 46); var sg = gc(c);
      sg.drawImage(cr, 0, 20); sg.drawImage(cr, 19, 18); sg.drawImage(cr, 8, 0);
      dith(sg, '#000000', 9, 21, 22, 3, 8);
    } else if (type === 'barrels') {
      var br = propSprite('barrel', biome, false);
      c = cv(42, 40); var bg2 = gc(c);
      bg2.drawImage(br, 10, 0); bg2.drawImage(br, 0, 10); bg2.drawImage(br, 20, 9);
      R(bg2, OUT, 9, 26, 14, 4); R(bg2, '#a8804a', 10, 27, 12, 1);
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
  function heroPal() {
    var pal = null;
    try { if (window.Costume) { var look = Costume.resolveLook({}); pal = Costume.paletteFor(look.outfit || 'seadog-crimson'); } } catch (e) { }
    return pal || { coat: '#9c2226', trim: '#b58a3c', hat: '#4a2c1c', cloth: '#8a1c20', shirt: '#c8b68c', leather: '#4a2f1c', brass: '#c69a46', stud: '#e6c070', plume: '#f2e8cf' };
  }
  function heroArt() {
    var hp = heroPal();
    var key = 'hero_' + [hp.coat, hp.trim, hp.hat, hp.cloth, hp.shirt, hp.leather, hp.brass, hp.plume].join('_');
    if (ART[key]) return ART[key];
    var frames = [];
    for (var f = 0; f < 3; f++) {
      frames.push(outlined(28, 36, function (g) {
        var cx = 14, bob = f === 1 ? 1 : 0, skin = '#c9936a', skinLt = '#e0b48a', hl = '#f0c9a4';
        if (f === 2) {
          /* squash-and-stretch dive-roll: wide tucked ball with boots and hat */
          R(g, hp.coat, cx - 11, 13, 22, 14); R(g, hp.cloth, cx - 10, 14, 18, 9); R(g, hp.trim, cx - 11, 13, 22, 2);
          R(g, '#a8433a', cx - 8, 16, 9, 5); R(g, '#c9604e', cx - 6, 17, 4, 3);
          dith(g, OUT, cx - 11, 22, 22, 6, 5);
          R(g, hp.leather, cx - 12, 24, 24, 3); R(g, hp.brass, cx - 2, 24, 4, 3);
          R(g, OUT, cx + 8, 26, 8, 6); R(g, '#2b2118', cx + 9, 27, 6, 4); R(g, hp.trim, cx + 9, 30, 6, 1);
          R(g, skinLt, cx - 9, 12, 8, 6); PX(g, OUT, cx - 6, 15); PX(g, OUT, cx - 3, 15);
          R(g, hp.hat, cx - 14, 8, 23, 4); R(g, hp.hat, cx - 10, 4, 16, 4); R(g, hp.trim, cx - 14, 11, 23, 1); R(g, hp.plume || '#f2e8cf', cx - 7, 2, 4, 3);
          R(g, OUT, cx + 6, 12, 4, 12); R(g, '#c9d6da', cx + 7, 13, 2, 10); PX(g, '#ffffff', cx + 7, 15);
        } else {
          /* boots with a 2-frame run bob */
          var lx = cx - 7, rx = cx + 2, lo = f === 1 ? -1 : 0, ro = f === 1 ? 1 : 0;
          R(g, OUT, lx - 1, 29 + lo + bob, 6, 7); R(g, '#2b2118', lx, 30 + lo + bob, 4, 5); R(g, hp.leather, lx, 33 + lo + bob, 4, 2);
          R(g, OUT, rx - 1, 29 + ro + bob, 6, 7); R(g, '#2b2118', rx, 30 + ro + bob, 4, 5); R(g, hp.leather, rx, 33 + ro + bob, 4, 2);
          /* tapered coat: broad shoulders, cinched waist, split tails */
          R(g, hp.coat, cx - 8, 16 + bob, 16, 13); R(g, hp.cloth, cx - 6, 17 + bob, 12, 9);
          R(g, hp.coat, cx - 9, 20 + bob, 3, 9); R(g, hp.coat, cx + 6, 20 + bob, 3, 9);
          R(g, hp.coat, cx - 9, 28 + bob, 5, 4); R(g, hp.coat, cx + 4, 28 + bob, 5, 4);
          dith(g, OUT, cx - 8, 24 + bob, 16, 5, 5);
          R(g, hp.trim, cx - 8, 16 + bob, 4, 11); R(g, hp.trim, cx + 4, 16 + bob, 4, 2);
          R(g, hp.shirt, cx - 2, 17 + bob, 4, 5); PX(g, hp.brass, cx - 1, 19 + bob); PX(g, hp.brass, cx - 1, 22 + bob);
          R(g, hp.leather, cx - 8, 24 + bob, 16, 3); R(g, hp.brass, cx - 2, 24 + bob, 4, 3); PX(g, '#fff6d8', cx - 1, 24 + bob);
          /* arms: forward pistol arm and sword arm */
          R(g, hp.coat, cx - 11, 18 + bob, 3, 8); R(g, hp.trim, cx - 11, 18 + bob, 3, 2); R(g, skin, cx - 11, 26 + bob, 3, 3);
          R(g, hp.coat, cx + 8, 18 + bob, 3, 7); R(g, hp.leather, cx + 8, 25 + bob, 3, 3);
          /* head with jaw shadow and hair */
          R(g, skin, cx - 6, 7 + bob, 12, 10); R(g, skinLt, cx - 5, 8 + bob, 9, 4); R(g, hl, cx - 4, 8 + bob, 3, 2);
          R(g, '#2b2118', cx - 6, 13 + bob, 12, 2); R(g, '#5a3a24', cx - 6, 7 + bob, 3, 5);
          PX(g, OUT, cx - 3, 11 + bob); PX(g, OUT, cx + 2, 11 + bob);
          R(g, '#7a4a30', cx - 6, 14 + bob, 4, 1);
          /* hat from the equipped costume: brim, crown, trim band, plume/stud */
          R(g, OUT, cx - 11, 4 + bob, 22, 4); R(g, hp.hat, cx - 10, 3 + bob, 20, 4);
          R(g, hp.hat, cx - 7, -1 + bob, 14, 5); R(g, hp.trim, cx - 7, -1 + bob, 14, 1);
          R(g, hp.trim, cx - 10, 6 + bob, 20, 1); PX(g, hp.stud || '#fff6d8', cx, 2 + bob);
          R(g, hp.plume || '#f2e8cf', cx + 5, 1 + bob, 4, 3); PX(g, '#ffffff', cx + 6, 1 + bob);
        }
      }));
    }
    ART[key] = frames; return frames;
  }

  function bossArt(variant) {
    var eyeSafe = !!(A && (A.biome === 'roar' || A.biome === 'frost'));
    var key = 'boss2_' + variant + (eyeSafe ? '_ng' : '');
    if (ART[key]) return ART[key];
    function paint(g, f, flash) {
      function c(col, ink) { return flash ? (ink ? OUT : '#fff6d8') : col; }
      var cx = 28, lean = f === 1 ? 1 : f === 2 ? -1 : 0, bob = f === 1 ? -1 : 0;
      if (variant === 'gilded') {
        var eye = eyeSafe ? '#6fd8e8' : '#4fdc7a';
        /* tattered crimson-and-purple velvet royal cape, 2-frame sway */
        var sw = f === 1 ? 3 : f === 2 ? -2 : 0;
        for (var cy = 17; cy < 62; cy++) {
          var t2 = (cy - 17) / 45, flare = Math.round(t2 * (11 + (f === 1 ? 5 : 0)));
          var s2 = sw ? Math.round(sw * t2) : 0;
          var xl = 27 - 12 - flare + s2, xr = 29 + 12 + flare + s2;
          if (cy < 58) {
            R(g, c('#3a1020'), xl, cy, xr - xl, 1);
            R(g, c('#6a1630'), xl + 2, cy, Math.max(2, (xr - xl) - 8), 1);
            if ((cy & 3) < 2) R(g, c('#4a2460'), xl + 5 + ((cy >> 2) & 1) * 3, cy, 4, 1);
            R(g, c('#a02838'), xl + 1, cy, 2, 1);
            if (cy > 50) dith(g, c('#24101c'), xl + 2, cy, xr - xl - 4, 1, 6);
          } else {
            R(g, c('#3a1020'), xl + 2 + ((cy * 3 + f) % 6), cy, 4, 1);
            R(g, c('#6a1630'), xr - 8 - ((cy * 5 + f) % 5), cy, 4, 1);
          }
        }
        for (var ct2 = 0; ct2 < 6; ct2++) PX(g, c(BRASS), 15 - ct2 + sw, 20 + ct2 * 2);
        /* tapered riding boots with gold spurs */
        R(g, c('#20130a'), 19, 48 + bob, 6, 11); R(g, c('#3a2415'), 21, 49 + bob, 3, 8);
        R(g, c('#20130a'), 33, 48 + bob, 6, 11); R(g, c('#3a2415'), 35, 49 + bob, 3, 8);
        R(g, c(OUT, true), 17, 58 + bob, 11, 5); R(g, c('#2b2118'), 18, 59 + bob, 9, 3); R(g, c(BRASS), 18, 58 + bob, 8, 1);
        R(g, c(OUT, true), 31, 58 + bob, 11, 5); R(g, c('#2b2118'), 32, 59 + bob, 9, 3); R(g, c(BRASS), 32, 58 + bob, 8, 1);
        /* tapered velvet coat */
        for (var ty = 25; ty < 48; ty++) {
          var tw2 = Math.round(11 - (ty - 25) * 0.15);
          R(g, c(ty < 32 ? '#6a1e2a' : ty < 42 ? '#4a1420' : '#3a1020'), 28 - tw2 + lean, ty + bob, tw2 * 2, 1);
        }
        dith(g, c('#2a0c16'), 20 + lean, 41 + bob, 16, 7, 5);
        R(g, c(BRASS), 17 + lean, 38 + bob, 22, 2); R(g, c('#fff6d8'), 27 + lean, 38 + bob, 4, 2); PX(g, c('#b04a3c'), 28 + lean, 39 + bob);
        /* melted gold ribcage plates */
        for (var rb = 0; rb < 5; rb++) {
          var ry = 28 + rb * 3 + bob, rw = 7 - Math.abs(rb - 2) * 1.2, rx3 = Math.round(28 + lean - rw);
          R(g, c('#8a5a16'), rx3, ry, rw * 2, 3); R(g, c('#d4a84f'), rx3 + 1, ry, rw * 2 - 2, 2);
          R(g, c('#ffd166'), rx3 + 2, ry, Math.max(2, rw - 1), 1); PX(g, c('#fff6d8'), rx3 + 3, ry);
        }
        /* skull: sunken cheeks, brow shadow, glowing emerald eyes, jaw teeth */
        var hy = 9 + bob;
        R(g, c(OUT, true), 18 + lean, hy, 20, 19); R(g, c(BONE), 19 + lean, hy + 1, 18, 16);
        R(g, c('#fff6d8'), 20 + lean, hy + 1, 10, 5); R(g, c('#b9ad94'), 30 + lean, hy + 2, 6, 3);
        R(g, c('#b9ad94'), 20 + lean, hy + 9, 4, 6); R(g, c('#8f846e'), 22 + lean, hy + 11, 6, 3);
        R(g, c('#b9ad94'), 33 + lean, hy + 10, 4, 5);
        R(g, c('#120d0a', true), 21 + lean, hy + 7, 6, 5); R(g, c('#120d0a', true), 29 + lean, hy + 7, 6, 5);
        R(g, c(eye), 23 + lean, hy + 9, 3, 2); R(g, c(eye), 31 + lean, hy + 9, 3, 2);
        PX(g, c('#ffffff'), 23 + lean, hy + 9); PX(g, c('#ffffff'), 31 + lean, hy + 9);
        if (!flash) { PX(g, eye, 22 + lean, hy + 12); PX(g, eye, 34 + lean, hy + 12); }
        R(g, c(OUT, true), 27 + lean, hy + 11, 3, 4);
        for (var tt = 0; tt < 6; tt++) R(g, c(tt % 2 ? '#d8cdb0' : '#fff6d8'), 21 + lean + tt * 3, hy + 15, 2, 2);
        /* crooked jeweled golden crown */
        var cr = f === 2 ? 1 : 0;
        R(g, c(OUT, true), 17 + lean, hy - 3, 22, 6); R(g, c('#8a5a16'), 18 + lean, hy - 2, 20, 4); R(g, c('#d4a84f'), 19 + lean, hy - 2, 18, 2);
        R(g, c('#ffd166'), 19 + lean, hy - 3, 18, 1);
        [[19, 4], [24, 7], [29, 5], [34, 7]].forEach(function (sp, si) {
          var sx = sp[0] + lean, sh = sp[1] + (si === 3 ? cr : 0);
          R(g, c(OUT, true), sx - 1, hy - sh, 4, sh + 1); R(g, c('#d4a84f'), sx, hy - sh + 1, 2, sh - 1); PX(g, c('#fff6d8'), sx, hy - sh + 1);
          PX(g, c(si % 2 ? '#b04a3c' : '#5ab0c8'), sx, hy - 2);
        });
        R(g, c('#b04a3c'), 27 + lean, hy - 1, 3, 2); PX(g, c('#fff6d8'), 27 + lean, hy - 1);
        /* asymmetric shoulders: spiked left pauldron, golden claw gauntlet right */
        R(g, c(OUT, true), 7 + lean, 24 + bob, 12, 9); R(g, c('#8a5a16'), 8 + lean, 25 + bob, 10, 7); R(g, c('#d4a84f'), 9 + lean, 25 + bob, 6, 2); PX(g, c('#fff6d8'), 9 + lean, 25 + bob);
        R(g, c('#5a1e2a'), 12 + lean, 20 + bob, 3, 5); PX(g, c(BRASS), 12 + lean, 20 + bob);
        var gx = 38 + lean, gy = 28 + bob;
        R(g, c(OUT, true), gx, gy, 12, 11); R(g, c('#8a5a16'), gx + 1, gy + 1, 10, 9); R(g, c('#d4a84f'), gx + 2, gy + 1, 7, 4); R(g, c('#ffd166'), gx + 3, gy + 2, 4, 2); PX(g, c('#fff6d8'), gx + 3, gy + 2);
        [[gx + 1, gy + 9, 3, 6], [gx + 5, gy + 10, 3, 7], [gx + 9, gy + 9, 3, 6]].forEach(function (cl) { R(g, c(OUT, true), cl[0], cl[1], cl[2], cl[3]); R(g, c('#ffd166'), cl[0], cl[1], cl[2] - 1, cl[3] - 2); PX(g, c('#ffffff'), cl[0], cl[1]); });
        /* broad jeweled cutlass: lowered idle, raised in wind-up, swept frame 2 */
        var hx = gx + 5, hy2 = gy + 8;
        if (f === 1) {
          var tx = 44 + lean, ty2 = 2;
          line(g, hx, hy2, tx, ty2, c(OUT, true), 6); line(g, hx, hy2, tx, ty2, c('#d9e4e8'), 4); line(g, hx, hy2, tx, ty2, c('#ffffff'), 2);
          line(g, tx - 1, 10, tx + 8, 14, c(OUT, true), 5); line(g, tx - 1, 10, tx + 8, 14, c('#d4a84f'), 3); PX(g, c('#ffd166'), tx + 2, 11);
          PX(g, c('#b04a3c'), tx, 6); PX(g, c('#5ab0c8'), tx, 8);
          if (!flash) { R(g, '#fff6d8', 46, 0, 11, 1); R(g, '#fff6d8', 51, -3, 1, 8); PX(g, '#ffffff', 51, 0); }
        } else {
          var tx2 = 47 + lean + (f === 2 ? 5 : 0), ty3 = f === 2 ? 34 : 46;
          line(g, hx, hy2, tx2, ty3, c(OUT, true), 5); line(g, hx, hy2, tx2, ty3, c('#d9e4e8'), 3); line(g, hx, hy2, tx2, ty3, c('#ffffff'), 1);
          R(g, c(OUT, true), hx - 3, hy2 - 2, 7, 4); R(g, c('#d4a84f'), hx - 2, hy2 - 1, 5, 2); PX(g, c('#fff6d8'), hx - 1, hy2 - 1);
          PX(g, c('#b04a3c'), tx2 - 1, ty3 - 3); PX(g, c('#5ab0c8'), tx2, ty3 - 4);
        }
      } else if (variant === 'shadow') {
        var drift = f === 1 ? -3 : f === 2 ? 3 : 0;
        /* hunched ragged midnight cloak tapering into an ink-wisp hem */
        for (var sy2 = 18; sy2 < 58; sy2++) {
          var st = (sy2 - 18) / 40, hw2 = Math.round(9 + Math.sin(st * Math.PI) * 5 - st * 2);
          R(g, c('#140c22'), 28 - hw2 + lean + Math.round(st * 2), sy2 + bob, hw2 * 2 - Math.round(st * 4), 1);
          R(g, c('#2a1a44'), 30 - hw2 + lean + Math.round(st * 2), sy2 + bob, Math.max(2, hw2 - 4), 1);
          if (sy2 % 5 === 0) R(g, c('#4a2f74'), 31 - hw2 + lean, sy2 + bob, 4, 1);
        }
        /* 6 curling ink-wisp tendrils instead of boxy legs */
        for (var w2 = 0; w2 < 6; w2++) {
          var wx2 = 17 + w2 * 4 + lean, wl = 4 + ((w2 + f) % 3) * 2, wsw = (w2 % 2 ? drift : -drift);
          R(g, c('#140c22'), wx2 + wsw, 56 + bob, 3, wl);
          R(g, c('#4a2f74'), wx2 + wsw, 56 + bob, 1, Math.max(1, wl - 2));
          PX(g, c(w2 % 2 ? '#a97aca' : '#6a3f8a'), wx2 + wsw + 1, 56 + bob + wl);
        }
        /* ragged scarf streaming to the left */
        for (var sc2 = 0; sc2 < 24; sc2++) {
          var sx2 = 25 - sc2 + lean, sy3 = 19 + Math.round(Math.sin(sc2 * 0.45 + f * 2) * 3) + bob - Math.round(sc2 * 0.1);
          R(g, c('#241634'), sx2, sy3, 2, 4); R(g, c('#5a3a8a'), sx2, sy3, 1, 3); if (sc2 % 6 === 5) PX(g, c('#c79aff'), sx2, sy3 + 1);
        }
        /* twin curving shadow-sabres */
        function sabre(bx3, by3, dir, up) {
          for (var s3 = 0; s3 < 19; s3++) {
            var t3 = s3 / 18;
            var bx4 = bx3 + dir * (t3 * 15), by4 = by3 - (up ? t3 * 20 + Math.sin(t3 * 2.2) * 4 : -t3 * 20 + Math.sin(t3 * 2.4) * 6);
            R(g, c(OUT, true), Math.round(bx4) - 2, Math.max(0, Math.round(by4)) - 2, 4, 4);
          }
          for (var s4 = 0; s4 < 19; s4++) {
            var t4 = s4 / 18;
            var bx5 = bx3 + dir * (t4 * 15), by5 = by3 - (up ? t4 * 20 + Math.sin(t4 * 2.2) * 4 : -t4 * 20 + Math.sin(t4 * 2.4) * 6);
            R(g, c(s4 > 11 ? '#e8d4ff' : '#8a5fc0'), Math.round(bx5) - 1, Math.max(0, Math.round(by5)) - 1, 2, 2);
            if (s4 % 4 === 0) PX(g, c('#ffffff'), Math.round(bx5), Math.max(0, Math.round(by5)));
          }
        }
        /* arms with clawed wraps */
        R(g, c(OUT, true), 12 + lean, 26 + bob, 9, 6); R(g, c('#3a2456'), 13 + lean, 27 + bob, 7, 4); R(g, c('#a97aca'), 13 + lean, 29 + bob, 4, 1);
        R(g, c(OUT, true), 35 + lean, 25 + bob, 10, 6); R(g, c('#3a2456'), 36 + lean, 26 + bob, 8, 4); R(g, c('#a97aca'), 39 + lean, 28 + bob, 4, 1);
        if (f === 1) { sabre(13 + lean, 28 + bob, -1, 1); sabre(44 + lean, 27 + bob, 1, 1); }
        else if (f === 2) { sabre(14 + lean, 30 + bob, -1, 0); sabre(43 + lean, 30 + bob, 1, 0); }
        else { sabre(12 + lean, 32 + bob, -1, 0); sabre(45 + lean, 32 + bob, 1, 0); }
        /* ragged midnight tricorn with tears + hood */
        var hy5 = 6 + bob;
        R(g, c(OUT, true), 12 + lean, hy5 + 1, 32, 5); R(g, c('#140c22'), 13 + lean, hy5, 30, 5);
        R(g, c('#241634'), 17 + lean, hy5 - 4, 20, 6); R(g, c('#3a2456'), 19 + lean, hy5 - 5, 14, 4); R(g, c('#6a3f8a'), 20 + lean, hy5 - 5, 6, 2);
        R(g, c('#4a2f74'), 13 + lean, hy5, 30, 1); PX(g, c('#c79aff'), 28 + lean, hy5 - 5);
        R(g, c('#0b0814'), 16 + lean, hy5 + 3, 3, 2); R(g, c('#0b0814'), 36 + lean, hy5 + 2, 4, 3);
        /* shadow face with violet-white eyes */
        R(g, c(OUT, true), 19 + lean, hy5 + 4, 18, 15); R(g, c('#1a1028'), 20 + lean, hy5 + 5, 16, 13);
        dith(g, c('#2a1a44'), 21 + lean, hy5 + 12, 14, 5, 5);
        R(g, c('#e8b6ff'), 23 + lean, hy5 + 10, 4, 3); R(g, c('#e8b6ff'), 31 + lean, hy5 + 10, 4, 3);
        R(g, c('#ffffff'), 24 + lean, hy5 + 10, 2, 2); R(g, c('#ffffff'), 32 + lean, hy5 + 10, 2, 2);
        if (!flash) { R(g, '#c79aff', 22 + lean, hy5 + 13, 2, 1); R(g, '#c79aff', 33 + lean, hy5 + 13, 2, 1); }
        for (var tth = 0; tth < 4; tth++) R(g, c(tth % 2 ? '#a97aca' : '#6a3f8a'), 24 + lean + tth * 3, hy5 + 17, 1, 3);
      } else {
        var fl = f === 1 ? 2 : 0;
        /* charred obsidian lower body with a tattered ember skirt */
        for (var ay = 42; ay < 62; ay++) {
          var aw2 = Math.round(9 - (ay - 42) * 0.12);
          R(g, c('#241412'), 28 - aw2 + lean, ay + bob, aw2 * 2, 1);
          if (ay % 4 === 0) R(g, c('#5a1c0e'), 30 - aw2 + lean, ay + bob, 4, 1);
        }
        for (var fm = 0; fm < 5; fm++) { var fx3 = 18 + fm * 5 + lean, fh3 = 3 + ((fm * 3 + f) % 3) * 3; R(g, c('#c2451a'), fx3, 58 + bob, 3, fh3); PX(g, c('#ffd166'), fx3 + 1, 58 + bob + fh3 - 1); }
        /* cracked obsidian ribcage */
        for (var ty4 = 26; ty4 < 44; ty4++) { var tw4 = Math.round(10 - (ty4 - 26) * 0.14); R(g, c(ty4 < 32 ? '#3a2a26' : '#241a1a'), 28 - tw4 + lean, ty4 + bob, tw4 * 2, 1); }
        for (var rb2 = 0; rb2 < 5; rb2++) {
          var ry2 = 28 + rb2 * 3 + bob, rw2 = 8 - Math.abs(rb2 - 2) * 1.3, rx4 = Math.round(28 + lean - rw2);
          R(g, c(OUT, true), rx4, ry2, rw2 * 2, 2); R(g, c('#4a3a36'), rx4 + 1, ry2, rw2 * 2 - 2, 1);
          PX(g, c('#ff8a1c'), rx4 + 2, ry2); PX(g, c('#ff8a1c'), rx4 + rw2 * 2 - 3, ry2);
        }
        /* pulsing magma-orange inner core (drawn brighter live before mortar blasts) */
        disc(g, 28 + lean, 34 + bob, 6 + fl, c(OUT, true)); disc(g, 28 + lean, 34 + bob, 5 + fl, c('#c2451a'));
        disc(g, 27 + lean, 33 + bob, 3 + fl, c('#ff8a1c')); PX(g, c('#ffd166'), 28 + lean, 33 + bob); PX(g, c('#fff6d8'), 27 + lean, 32 + bob);
        if (!flash) { PX(g, '#ff8a1c', 21 + lean, 37); PX(g, '#ff8a1c', 35 + lean, 31); PX(g, '#ffd166', 33 + lean, 40); }
        /* floating charred pauldrons with molten spikes */
        [-1, 1].forEach(function (s) {
          var px2 = 28 + s * 18 + lean, py3 = 24 + bob + (f === 1 ? -2 : f === 2 ? 1 : 0);
          R(g, c(OUT, true), px2 - 6, py3, 13, 9); R(g, c('#241412'), px2 - 5, py3 + 1, 11, 7); R(g, c('#5a1c0e'), px2 - 4, py3 + 1, 7, 2);
          for (var sp2 = 0; sp2 < 3; sp2++) { R(g, c('#c2451a'), px2 + s * (4 + sp2) - 1, py3 - 3 - sp2, 2, 5); PX(g, c('#ffd166'), px2 + s * (4 + sp2) - 1, py3 - 3 - sp2); }
          R(g, c('#ff8a1c'), px2 - 2, py3 + 5, 5, 1); PX(g, c('#fff6d8'), px2 - 1, py3 + 5);
        });
        /* skull with molten eye sockets and jaw */
        var hy6 = 9 + bob;
        R(g, c(OUT, true), 18 + lean, hy6, 20, 19); R(g, c(BONE), 19 + lean, hy6 + 1, 18, 16);
        R(g, c('#d8cdb0'), 30 + lean, hy6 + 3, 6, 5); R(g, c('#b9ad94'), 20 + lean, hy6 + 10, 4, 5);
        R(g, c('#120d0a', true), 21 + lean, hy6 + 7, 6, 5); R(g, c('#120d0a', true), 29 + lean, hy6 + 7, 6, 5);
        R(g, c('#ff8a1c'), 23 + lean, hy6 + 9, 3, 2); R(g, c('#ff8a1c'), 31 + lean, hy6 + 9, 3, 2);
        PX(g, c('#fff6d8'), 23 + lean, hy6 + 9); PX(g, c('#fff6d8'), 31 + lean, hy6 + 9);
        R(g, c(OUT, true), 27 + lean, hy6 + 11, 3, 4);
        for (var tt4 = 0; tt4 < 6; tt4++) R(g, c(tt4 % 2 ? '#d8cdb0' : '#fff6d8'), 21 + lean + tt4 * 3, hy6 + 15, 2, 2);
        /* horned burning bone-crown */
        [[19, 5], [25, 9], [31, 9], [37, 5]].forEach(function (hr) {
          var hx2 = hr[0] + lean, hh = hr[1];
          R(g, c(OUT, true), hx2 - 2, hy6 + 1 - hh, 4, hh + 1); R(g, c('#d8cdb0'), hx2 - 1, hy6 + 2 - hh, 2, hh - 1);
          PX(g, c('#fff6d8'), hx2 - 1, hy6 + 2 - hh);
          if (hx2 < 25) { R(g, c('#ff8a1c'), hx2 - 3, hy6 + 2 - hh, 3, 2); PX(g, c('#ffd166'), hx2 - 2, hy6 + 2 - hh); }
          else if (hx2 > 31) { R(g, c('#ff8a1c'), hx2 + 1, hy6 + 2 - hh, 3, 2); PX(g, c('#ffd166'), hx2 + 2, hy6 + 2 - hh); }
        });
        R(g, c('#c2451a'), 26 + lean, hy6 - 2, 5, 3); PX(g, c('#ffd166'), 28 + lean, hy6 - 2); PX(g, c('#fff6d8'), 28 + lean, hy6 - 1);
        /* volcanic greatsword */
        if (f === 1) {
          var wxp = 44 + lean, wyp = 3;
          line(g, 39 + lean, 32 + bob, wxp, wyp, c(OUT, true), 6); line(g, 39 + lean, 32 + bob, wxp, wyp, c('#ff8a1c'), 4); line(g, 39 + lean, 32 + bob, wxp, wyp, c('#ffd166'), 2);
          line(g, wxp - 6, 10, wxp + 5, 13, c(OUT, true), 4); line(g, wxp - 5, 10, wxp + 4, 12, c('#5a1c0e'), 2);
          if (!flash) { R(g, '#fff6d8', 46, 1, 9, 1); R(g, '#fff6d8', 50, -3, 1, 8); PX(g, '#ffffff', 50, 1); }
        } else {
          var tx5 = 46 + lean + (f === 2 ? 5 : 0), ty5 = f === 2 ? 38 : 48;
          line(g, 39 + lean, 32 + bob, tx5, ty5, c(OUT, true), 6); line(g, 39 + lean, 32 + bob, tx5, ty5, c('#c2451a'), 4); line(g, 39 + lean, 32 + bob, tx5, ty5, c('#ffd166'), 1);
          R(g, c(OUT, true), 36 + lean, 30 + bob, 7, 4); R(g, c('#5a1c0e'), 37 + lean, 31 + bob, 5, 2); PX(g, c('#ffd166'), 38 + lean, 31 + bob);
        }
      }
    }
    var frames = [], flash = [];
    for (var f = 0; f < 3; f++) {
      (function (ff) {
        frames.push(outlined(56, 64, function (g) { paint(g, ff, false); }));
        flash.push(outlined(56, 64, function (g) { paint(g, ff, true); }));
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
  /* Landscape: each thumb gets its own column outside the combat view, inside the safe-area insets.
     Nothing is drawn over the view, so no shot can vanish under a button; the view narrows if it must. */
  function sideColumns(v) {
    var vp = window.Viewport || {}, si = vp.safe || {}, scale = vp.scaleY || 1.22;
    var l = si.left || 0, r = si.right || 0, min = Math.max(44, Math.ceil(60 / scale) + 4);
    var col = clamp(Math.floor((v.vw - l - r - 440) / 2), min, 84), free = v.vw - l - r - col * 2, w = Math.min(480, free);
    return { l: l, r: r, b: si.bottom || 0, col: col, w: w, ox: l + col + Math.round((free - w) / 2) };
  }
  /* Portrait frame: HUD header, the camera view, a one-line dismissible hint, then the thumb zones. */
  var PT = { hudH: 140, arenaY: 148, hintH: 56 };
  /* The view grows into whatever the thumb arc leaves free (SLASH is its highest button). */
  function portraitViewH(v) { var slashTop = v.vh - 12 - 298 - 52; return clamp(slashTop - PT.arenaY - PT.hintH - 12, 240, 480); }
  function ctl(cx, cy, r) { return { x: cx - r, y: cy - r, w: r * 2, h: r * 2, cx: cx, cy: cy, r: r }; }
  function stickZone(x, y, w, h, cx, cy, r) { return { x: x, y: y, w: w, h: h, cx: cx, cy: cy, r: r }; }
  /* Left: floating stick anywhere in its zone. Right: thumb arc with FIRE at the corner, ROLL beside
     it and SLASH above, so no action needs the left thumb. */
  function portraitLayout() {
    var v = vpInfo(), bot = v.vh - 12;
    return {
      vw: v.vw, vh: v.vh, arenaY: PT.arenaY,
      stick: stickZone(0, PT.arenaY + portraitViewH(v) + PT.hintH + 8, 216, bot - PT.arenaY - portraitViewH(v) - PT.hintH - 8, 108, bot - 160, 84),
      fire: ctl(400, bot - 160, 72),
      roll: ctl(276, bot - 80, 52),
      slash: ctl(300, bot - 298, 52)
    };
  }
  /* Landscape: the HUD plates get their own header strip, so the view starts below them and no bar
     sits on the fight. The top safe area is already outside the buffer (#stage applies it). */
  var LAND_HUD_H = 40;
  /* ox/oy/w/h is the camera view in buffer coordinates. */
  function frameOf() {
    var v = vpInfo();
    if (!v.mobile) return { mobile: false, portrait: false, vw: 480, vh: 320, ox: 0, oy: 0, w: 480, h: 320 };
    if (v.portrait) return { mobile: true, portrait: true, vw: v.vw, vh: v.vh, ox: 0, oy: PT.arenaY, w: 480, h: portraitViewH(v) };
    var sd = sideColumns(v);
    return { mobile: true, portrait: false, vw: v.vw, vh: v.vh, ox: sd.ox, oy: LAND_HUD_H, w: sd.w, h: 320 - LAND_HUD_H };
  }
  /* Part of the view no HUD panel or thumb button covers: the camera keeps the captain inside it. */
  function safeInsets(f) {
    if (f.portrait) return { l: 24, t: 24, r: 24, b: 24 };
    if (f.mobile) return { l: 56, t: 24, r: 56, b: 20 };
    return { l: 24, t: 44, r: 24, b: 20 };
  }
  /* Follow the captain, lean toward the aim, then clamp: captain stays safe, view stays inside the world. */
  function camGoal() {
    var f = frameOf(), s = safeInsets(f), h = A.hero, b = A.boss, lx, ly;
    if (A.aim.on || A.mouseAim.on) { var ang = aimAngle(); lx = Math.cos(ang) * 56; ly = Math.sin(ang) * 56; }
    else {
      /* auto-aim: frame the captain and the foe together when they are close enough */
      lx = clamp((b.x - h.x) * 0.5, -96, 96); ly = clamp((b.y - 24 - (h.y - 18)) * 0.6, -110, 110);
    }
    lx += h.moveDx * 18; ly += h.moveDy * 18;
    var cx = h.x + lx - f.w / 2, cy = h.y - 18 + ly - f.h / 2;
    cx = clamp(cx, h.x + 24 - (f.w - s.r), h.x - 24 - s.l);
    cy = clamp(cy, h.y + 12 - (f.h - s.b), h.y - 40 - s.t);
    return { x: clamp(cx, 0, Math.max(0, worldW() - f.w)), y: clamp(cy, 0, Math.max(0, worldH() - f.h)) };
  }
  function updateCam(dt) {
    var g = camGoal(), k = 1 - Math.pow(0.002, dt);
    A.cam.x += (g.x - A.cam.x) * k; A.cam.y += (g.y - A.cam.y) * k;
  }
  /* Whole-pixel view origin with 1-2px hit shake and gun recoil, never past the world edge. */
  function viewOrigin() {
    var f = frameOf(), x = A.cam.x, y = A.cam.y, h = A.hero;
    if (A.shake > 0) { x -= Math.round(Math.sin(A.t * 92) * Math.min(2, A.shake)); y -= Math.round(Math.cos(A.t * 71) * Math.min(2, A.shake)); }
    if (h.muzzle > 0) { var a = aimAngle(); x -= Math.round(Math.cos(a) * 1.4); y -= Math.round(Math.sin(a) * 1.4); }
    return { x: clamp(Math.round(x), 0, Math.max(0, worldW() - f.w)), y: clamp(Math.round(y), 0, Math.max(0, worldH() - f.h)) };
  }
  /* touch controls in buffer coordinates; >=44 CSS px at 844x390 (scale ~1.22) and 390x844 (~0.81) */
  function controlsOf() {
    var f = frameOf();
    if (!f.mobile) return { mobile: false };
    if (f.portrait) {
      var pl = portraitLayout();
      return { mobile: true, portrait: true, stick: pl.stick, roll: pl.roll, fire: pl.fire, slash: pl.slash };
    }
    /* right column, bottom up: ROLL, FIRE, SLASH. Left column: the floating stick. */
    var sd = sideColumns(vpInfo()), bottom = 320 - sd.b - 3;
    var rf = Math.min(40, Math.floor(sd.col / 2) - 2), rs = Math.min(30, rf), rx = f.vw - sd.r - Math.ceil(sd.col / 2);
    var roll = ctl(rx, bottom - rs, rs), fire = ctl(rx, roll.cy - rs - 6 - rf, rf), slash = ctl(rx, fire.cy - rf - 8 - rs, rs);
    var sr = Math.floor((sd.col - 1) / 2.2), minX = sd.l + sr + 1, maxX = f.ox - Math.ceil(sr * 1.2);
    var stick = stickZone(0, 56, f.ox - 1, 264, Math.round((minX + maxX) / 2), bottom - Math.ceil(sr * 1.2) - 8, sr);
    stick.minX = minX; stick.maxX = maxX;
    return { mobile: true, portrait: false, stick: stick, fire: fire, roll: roll, slash: slash };
  }
  function hudRects() {
    var f = frameOf();
    if (f.portrait) return {
      boss: { x: 8, y: 6, w: 464, h: 52 },
      player: { x: 8, y: 64, w: 262, h: 76 },
      counter: { x: 276, y: 64, w: 196, h: 76 }
    };
    return {
      player: { x: 6, y: 5, w: 140, h: 32 },
      boss: { x: 150, y: 5, w: 186, h: 32 },
      counter: { x: 342, y: 5, w: 132, h: 32 }
    };
  }
  function bufToView(x, y) { var f = frameOf(); return { x: x - f.ox, y: y - f.oy }; }
  /* scene = world coordinates, the space every entity lives in */
  function bufToScene(x, y) {
    var v = bufToView(x, y), c = A ? viewOrigin() : { x: 0, y: 0 };
    return { x: v.x + c.x, y: v.y + c.y };
  }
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
  var DEADZONE = 0.22, ROLL_CD = 0.42, BUFFER = 0.14, STEP = 1 / 60, MAX_STEPS = 5;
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
    var floorId = opts.floorId || ArenaFloors.pick(variant, opts.hunt, opts.layout), floor = ArenaFloors.get(floorId);
    AR.W = floor.w; AR.H = floor.h;
    A = {
      floorId: floorId, floor: floor, cam: { x: 0, y: 0 },
      active: true, phase: 'in', t: 0, wipe: 0, wipeIn: true, doneT: 0, stop: 0, shake: 0, flash: 0, msg: '', msgT: 0,
      opts: opts, variant: variant, region: region, biome: biome, reward: opts.reward || 60, paid: 0, loot: 0,
      tier: opts.tier | 0, lord: !!opts.lord, hit: null, gun: gun, rng: 20261223,
      hero: { x: AR.X + floor.hero[0], y: AR.Y + floor.hero[1], r: 7, hp: 6, maxHp: 6, inv: 0, flash: 0, face: 1, walk: 0, moving: false, roll: 0, rollCd: 0, rollDX: 0, rollDY: 0, iframe: 0, kx: 0, ky: 0, slash: 0, slashCd: 0, slashAng: 0, slashHit: 0, counterCd: 0, gunCd: 0, reloading: 0, recoil: 0, muzzle: 0, firePose: 0, moveDx: 0, moveDy: 0, invPulse: 0 },
      boss: { x: AR.X + floor.boss[0], y: AR.Y + floor.boss[1], r: 16, hp: 90, maxHp: 90, phase: 1, stagger: 0, stun: 0, stunMax: 1.8, state: 'idle', stT: 0, cd: 1.0, atk: '', follow: '', n: 0, flash: 0, face: 1, anim: 0, armor: 0, armorMax: 0, armorGlint: 0, weakT: 0, reveal: 0, core: 0, recover: 0, kx: 0, ky: 0, orbs: [], charge: null, homeT: 0 },
      bullets: [], tele: [], haz: [], props: [], parts: [], tags: [], pickups: [], blasts: [], trail: [], decals: [], ghosts: [],
      acc: 0, buf: { roll: 0, slash: 0 }, aim: { on: false, ang: 0 }, perf: { steps: 0, dropped: 0, warned: 0 },
      keys: {}, ptr: {}, stick: { active: false, id: -1, dx: 0, dy: 0, ox: 0, oy: 0 }, mouseAim: { on: false, x: 240, y: 150 },   /* view coordinates */
      fireHeld: false, slashQueued: 0, lastTapT: 0, lastTapX: 0, lastTapY: 0,
      stats: { shots: 0, parries: 0, rolls: 0, kegs: 0, counters: 0, hits: 0, dealt: 0, hitsTaken: 0 }
    };
    A.hunt = opts.hunt || null;
    A.boss.name = variant === 'gilded' ? 'THE GILDED CAPTAIN' : variant === 'shadow' ? 'THE SHADOW CAPTAIN' : 'THE ASHEN LORD';
    if (opts.name) A.boss.name = String(opts.name).toUpperCase();
    setupProps();
    if (A.hunt) {
      /* one beast, pillars and breakable clusters for cover: no powder kegs, no coin drops */
      A.boss.name = String(A.hunt.name).toUpperCase();
      A.boss.hp = A.boss.maxHp = 10 + (A.hunt.hp | 0) * 6; A.boss.r = 16;
      A.props = A.props.filter(function (p) { return p.type === 'pillar' || isWood(p.type); });
    }
    A.cam = camGoal();
    if (window.Coop) Coop.opened(A);
    return A;
  }
  function setupProps() {
    var list = A.floor.props, out = [];
    for (var i = 0; i < list.length; i++) {
      var type = list[i][0], x = AR.X + list[i][1], y = AR.Y + list[i][2];
      var p = { type: type, x: x, y: y, alive: true, solid: true, hp: 1, flash: 0, fuse: 0, fuseMax: 0.55, cracked: false, crackT: 0, absorbed: 0, hx: 7, hy: 5, w: 20, h: 28, shake: 0, fall: 0 };
      if (type === 'pillar') { p.hp = 3; p.hx = 8; p.hy = 5; p.w = 26; p.h = 42; }
      else if (type === 'barrel') { p.hp = 2; p.hx = 7; p.hy = 5; p.w = 20; p.h = 28; }
      else if (type === 'crate') { p.hp = 2; p.hx = 9; p.hy = 5; p.w = 24; p.h = 24; }
      else if (type === 'keg') { p.hp = 1; p.hx = 7; p.hy = 5; p.w = 22; p.h = 30; }
      else if (type === 'stack') { p.hp = 3; p.hx = 17; p.hy = 7; p.w = 44; p.h = 46; }
      else if (type === 'barrels') { p.hp = 3; p.hx = 15; p.hy = 6; p.w = 42; p.h = 40; }
      out.push(p);
    }
    A.props = out;
  }
  /* concise boss bar titles (long story names stay on the result card) */
  function barTitle() {
    if (!A) return '';
    if (A.hunt) return fit(A.boss.name, 120, 1);
    var nm = (A.boss && A.boss.name) || '';
    if (/BRINEWAKE/.test(nm)) return 'LORD BRINEWAKE';
    if (/FORT/.test(nm)) return 'FORT CAPTAIN';
    return A.variant === 'shadow' ? 'SHADOW CAPTAIN' : A.variant === 'ashen' ? 'ASHEN LORD' : 'GOLD HOARDER';
  }
  /* capped floor decals: scorch, splinters, ink, ember, brass shell casings */
  var DECAL_MAX = 28;
  function addDecal(type, x, y, o) {
    if (!A) return;
    o = o || {};
    if (type === 'shell') {
      var shells = 0;
      for (var s = 0; s < A.decals.length; s++) if (A.decals[s].type === 'shell') shells++;
      if (shells >= 12) { for (var s2 = 0; s2 < A.decals.length; s2++) if (A.decals[s2].type === 'shell') { A.decals.splice(s2, 1); break; } }
    } else if (A.decals.length >= DECAL_MAX) {
      var cut = -1;
      for (var i = 0; i < A.decals.length; i++) if (A.decals[i].type !== 'shell') { cut = i; break; }
      A.decals.splice(cut < 0 ? 0 : cut, 1);
    }
    A.decals.push({ type: type, x: x, y: y, r: o.r || 8, t: 0, dir: o.dir || 0, life: o.life || 0 });
  }
  function blockAt(x, y, side, above, below) { return ArenaFloors.blockAt(A.floor, x - AR.X, y - AR.Y, side, above, below); }
  /* can a figure stand here? m = [side, top, bottom] margins inside the perimeter */
  function onFloor(x, y, m) {
    if (x < AR.X + m[0] || x > AR.X + AR.W - m[0] || y < AR.Y + m[1] || y > AR.Y + AR.H - m[2]) return false;
    return !blockAt(x, y, m[0], 8, 18);
  }
  /* nearest standable point to a wanted one (blink targets, mortar marks, dropped loot) */
  function nudge(x, y, m) {
    x = clamp(x, AR.X + m[0], AR.X + AR.W - m[0]); y = clamp(y, AR.Y + m[1], AR.Y + AR.H - m[2]);
    for (var r = 0; r < 260; r += 8) for (var k = 0; k < 16; k++) {
      var a = k / 16 * Math.PI * 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      if (onFloor(nx, ny, m)) return { x: nx, y: ny };
    }
    return { x: AR.X + A.floor.hero[0], y: AR.Y + A.floor.hero[1] };
  }
  /* slide the boss or beast along walls; true when something stopped it */
  function stepFoe(b, dx, dy, m) {
    var stopped = false;
    if (dx) { if (onFloor(b.x + dx, b.y, m)) b.x += dx; else stopped = true; }
    if (dy) { if (onFloor(b.x, b.y + dy, m)) b.y += dy; else stopped = true; }
    return stopped;
  }
  /* phase 2: drop powder kegs on empty floor, telegraphed by a falling shadow (never on the player) */
  function dropKegs(n) {
    var h = A.hero, b = A.boss, placed = 0;
    function free(x, y) {
      if (!onFloor(x, y, [30, 34, 18])) return false;
      if (Math.hypot(x - h.x, y - h.y) < 66 || Math.hypot(x - h.x, y - h.y) > 210) return false;
      if (Math.hypot(x - b.x, y - b.y) < 44) return false;
      for (var i = 0; i < A.props.length; i++) { var p = A.props[i]; if (p.alive && Math.hypot(p.x - x, p.y - y) < 40) return false; }
      for (var j = 0; j < A.haz.length; j++) { var z = A.haz[j]; if (z.x !== undefined && Math.hypot(z.x - x, z.y - y) < 46) return false; }
      return true;
    }
    for (var t = 0; t < 200 && placed < n; t++) {
      var x = AR.X + 36 + RND() * (AR.W - 72), y = AR.Y + 40 + RND() * (AR.H - 64);
      if (!free(x, y)) continue;
      if (placed > 0) { var prev = A.props[A.props.length - 1]; if (Math.hypot(prev.x - x, prev.y - y) < 60) continue; }
      A.props.push({ type: 'keg', x: x, y: y, alive: true, solid: false, hp: 1, flash: 0, fuse: 0, fuseMax: 0.55, cracked: false, crackT: 0, absorbed: 0, hx: 7, hy: 5, w: 22, h: 30, shake: 0, fall: 0.95, fallMax: 0.95 });
      placed++;
    }
    return placed;
  }
  function close() {
    if (!A) return;
    A.active = false; A.phase = 'closed'; A.bullets = []; A.tele = []; A.haz = [];
    if (A.ptr) A.ptr = {}; A.fireHeld = false; A.stick.active = false; A.aim.on = false;
  }
  function finishClose() {
    if (!A) return;
    A.active = false; A.phase = 'closed';
    var cb = HOOKS && HOOKS.onClose; HOOKS = null;
    if (cb) { try { cb(); } catch (e) { hookFailed('onClose', e); } }
  }
  /* a broken reward or recap hook must not stall the fight, but it must not be silent either */
  function hookFailed(name, e) { try { console.error('[arena] ' + name + ' hook failed: ' + (e && e.stack || e)); } catch (e2) { } }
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
    if (!A || !A.active || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    var c = e.code, used = true;
    if (c === 'KeyW' || c === 'ArrowUp' || c === 'KeyS' || c === 'ArrowDown' || c === 'KeyA' || c === 'ArrowLeft' || c === 'KeyD' || c === 'ArrowRight') {
      if (A.phase === 'play') A.keys[c] = true;
    } else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else if (A.phase === 'play') { A.stick.active = false; pressRoll(); } }
    } else if (c === 'KeyJ' || c === 'KeyZ') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else { A.fireHeld = true; tryShoot(); } }
    } else if (c === 'KeyK' || c === 'KeyX' || c === 'KeyE' || c === 'KeyC') {
      if (!e.repeat) { if (A.phase === 'done') dismiss(); else pressCut(); }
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
    if (!A || !A.active || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    var tgt = e.target;
    if (!tgt || tgt.tagName !== 'CANVAS') return;   /* DOM A/B buttons keep their own handlers */
    var p = bufPoint(e); if (!p.ok) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { Chiptune.unlock(); } catch (er) { }
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase !== 'play') { A.ptr[e.pointerId] = { role: 'wait' }; return; }
    var ct = controlsOf();
    if (ct.mobile) {
      var hr = hintRect();
      if (hr && inRect(p, hr)) { dismissHint(); A.ptr[e.pointerId] = { role: 'none' }; return; }
      var role = hitButton(p, ct);
      if (role === 'roll') { A.ptr[e.pointerId] = { role: role }; pressRoll(); return; }
      if (role === 'slash') { A.ptr[e.pointerId] = { role: role }; pressCut(); return; }
      if (role === 'fire') { A.ptr[e.pointerId] = { role: role, ox: p.x, oy: p.y }; A.fireHeld = true; tryShoot(); return; }
      if (!A.stick.active && inRect(p, ct.stick)) {
        var r = ct.stick.r;
        A.stick.active = true; A.stick.id = e.pointerId; A.stick.dx = 0; A.stick.dy = 0;
        A.stick.ox = clamp(p.x, ct.stick.minX || ct.stick.x + r, ct.stick.maxX || ct.stick.x + ct.stick.w - r);
        A.stick.oy = clamp(p.y, ct.stick.y + r, ct.stick.y + ct.stick.h - r);
        A.ptr[e.pointerId] = { role: 'stick' };
        updateStick(p, ct); return;
      }
      A.ptr[e.pointerId] = { role: 'none' }; return;
    }
    var sc = bufToView(p.x, p.y);
    var isMouse = e.pointerType === 'mouse' || e.pointerType === 'pen';
    A.ptr[e.pointerId] = { role: isMouse || e.button === 0 ? 'fire' : 'none', sx: sc.x, sy: sc.y, t: performance.now(), moved: 0, mouse: isMouse };
    if (isMouse) { A.mouseAim.on = true; A.mouseAim.x = sc.x; A.mouseAim.y = sc.y; }
    A.fireHeld = true; tryShoot();
  }
  function updateStick(p, ct) {
    var r = ct.stick.r, dx = p.x - A.stick.ox, dy = p.y - A.stick.oy, d = Math.hypot(dx, dy), lim = r * 0.72;
    if (d > lim) { dx = dx / d * lim; dy = dy / d * lim; }
    A.stick.dx = dx / lim; A.stick.dy = dy / lim;
  }
  /* exact circle first, then the button's square, so a near miss still lands */
  function hitButton(p, ct) {
    var names = ['fire', 'roll', 'slash'], i, c;
    for (i = 0; i < 3; i++) { c = ct[names[i]]; if (Math.hypot(p.x - c.cx, p.y - c.cy) <= c.r) return names[i]; }
    for (i = 0; i < 3; i++) if (inRect(p, ct[names[i]])) return names[i];
    return '';
  }
  /* A press that lands during a roll or cooldown is held for a few frames instead of being lost. */
  function pressRoll() { if (!rollNow(0, 0) && A.phase === 'play') A.buf.roll = BUFFER; }
  function pressCut() { if (!slashPress() && A.phase === 'play') A.buf.slash = BUFFER; }
  function onPtrMove(e) {
    if (!A || !A.active) return;
    var rec = A.ptr[e.pointerId]; if (!rec) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var p = bufPoint(e); if (!p.ok) return;
    if (rec.role === 'stick') { updateStick(p, controlsOf()); return; }
    if (rec.role === 'fire' && rec.ox !== undefined) {
      var ax = p.x - rec.ox, ay = p.y - rec.oy;
      if (Math.hypot(ax, ay) > 20) { A.aim.on = true; A.aim.ang = Math.atan2(ay, ax); }
      return;
    }
    if (rec.role === 'fire' && rec.mouse) {
      var sc = bufToView(p.x, p.y);
      A.mouseAim.on = true; A.mouseAim.x = sc.x; A.mouseAim.y = sc.y;
    }
    if (A.phase === 'play') { var s2 = bufToView(p.x, p.y); rec.moved += Math.abs(s2.x - rec.sx) + Math.abs(s2.y - rec.sy); rec.sx = s2.x; rec.sy = s2.y; }
  }
  function onPtrUp(e) {
    if (!A || !A.active) return;
    var rec = A.ptr[e.pointerId]; if (!rec) return;
    e.preventDefault(); e.stopImmediatePropagation();
    delete A.ptr[e.pointerId];
    if (rec.role === 'stick') { A.stick.active = false; A.stick.id = -1; A.stick.dx = 0; A.stick.dy = 0; return; }
    if (rec.role === 'fire') {
      for (var id in A.ptr) if (A.ptr[id].role === 'fire') return;
      A.fireHeld = false; A.aim.on = false; if (rec.mouse) A.mouseAim.on = false; return;
    }
    if (rec.role !== 'fire') return;
    /* desktop click on the scene: double-click rolls in the tap direction, single click fires */
    if (A.phase !== 'play' || rec.moved > 22) return;
    var now = performance.now(), cam = viewOrigin(), dx = rec.sx + cam.x - A.hero.x, dy = rec.sy + cam.y - A.hero.y;
    if (now - A.lastTapT < 300 && Math.hypot(dx, dy) > 6) { rollNow(dx, dy); A.lastTapT = 0; }
    else { A.lastTapT = now; A.lastTapX = rec.sx; A.lastTapY = rec.sy; }
  }
  /* focus lost or a modal opened: nothing stays held */
  function releaseInput() {
    if (!A) return;
    A.keys = {}; A.ptr = {}; A.fireHeld = false; A.aim.on = false; A.mouseAim.on = false;
    A.stick.active = false; A.stick.id = -1; A.stick.dx = 0; A.stick.dy = 0;
    A.buf.roll = 0; A.buf.slash = 0;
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
    if (A.aim.on) return A.aim.ang;
    if (A.mouseAim.on) {
      var mx = A.mouseAim.x + A.cam.x - h.x, my = A.mouseAim.y + A.cam.y - (h.y - 14);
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
    if (A && A.hero.down) return false;
    if (!A || A.phase !== 'play') return false;
    var h = A.hero, b = A.boss;
    if (h.roll > 0 || h.rollCd > 0) return false;
    if (A.stick.active && Math.hypot(A.stick.dx, A.stick.dy) > DEADZONE && Math.hypot(dx, dy) < 0.2) { dx = A.stick.dx; dy = A.stick.dy; }
    var len = Math.hypot(dx, dy);
    if (len < 0.2) { dx = h.x - b.x; dy = h.y - b.y; len = Math.hypot(dx, dy) || 1; }
    dx /= len; dy /= len;
    h.roll = 0.22; h.rollCd = ROLL_CD; h.rollDX = dx; h.rollDY = dy; h.iframe = 0.14; h.slash = 0;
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
    if (A && A.hero.down) return false;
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
    addDecal('shell', h.x - ax * 6, h.y - 3, { r: 3, dir: RND() < 0.5 ? -1 : 1 });
    var np = g.pellets > 1 ? 6 : 3;
    for (var k = 0; k < np; k++) addPart(h.x + ax * 12, h.y - 14 + ay * 12, ax * (40 + RND() * 70) + (RND() - 0.5) * 46, ay * (40 + RND() * 70) + (RND() - 0.5) * 46, { col: g.col[k % g.col.length], g: 70, life: 0.24, s: 2 });
    sfx('hit');
    if (g.ammo <= 0) startReload();
    return true;
  }
  function slashPress() {
    if (A && A.hero.down) return false;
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
    var tool = A.hunt ? 'CUTLASS' : A.variant === 'gilded' ? 'WATER' : A.variant === 'shadow' ? 'LANTERN' : 'HEAVY COMBO';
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
  function isWood(t) { return t === 'barrel' || t === 'crate' || t === 'stack' || t === 'barrels'; }
  function breakProp(p, silent) {
    if (!p.alive) return;
    p.alive = false; p.solid = false; p.fuse = 0;
    var cols = p.type === 'pillar' ? ['#8a8f7a', '#c5d0d8', '#3a4632'] : ['#8a5a30', '#d2a26a', '#4a2f1b'];
    for (var i = 0; i < 16; i++) addPart(p.x + (RND() - 0.5) * 12, p.y - 6 - RND() * 18, (RND() - 0.5) * 140, -40 - RND() * 90, { col: cols[i % cols.length], g: 230, life: 0.5 + RND() * 0.3, s: i % 3 ? 1 : 2 });
    if (!silent) sfx('clunk');
    if (p.type === 'crate') addDecal('splinters', p.x, p.y - 2, { r: 13 });
    if (p.type === 'stack' || p.type === 'barrels') addDecal('splinters', p.x, p.y - 2, { r: 20 });
    if (p.type === 'barrel') addDecal('splinters', p.x, p.y - 2, { r: 11 });
    if (isWood(p.type)) {
      for (var c = 0; c < (A.hunt ? 0 : 2); c++) A.pickups.push({ x: p.x, y: p.y - 8, vx: (RND() - 0.5) * 70, vy: -40 - RND() * 40, type: 'coin', val: 1, t: 0, settle: 0 });
      if (RND() < 0.75) A.pickups.push({ x: p.x, y: p.y - 8, vx: (RND() - 0.5) * 50, vy: -50 - RND() * 30, type: 'ammo', val: 2, t: 0, settle: 0 });
    }
  }
  function detonate(p) {
    if (!p || !p.alive) return false;
    p.alive = false; p.solid = false; p.fuse = 0;
    A.stats.kegs++;
    /* 50 ms hit-stop (3 frames) + 3px quantized shake + stepped blast ring + persistent scorch decal */
    A.stop = Math.max(A.stop, 3); A.shake = 3; A.flash = Math.max(A.flash, 0.12);
    A.blasts.push({ x: p.x, y: p.y - 10, t: 0, dur: 0.46, r: 84, col: '#ffd166', stepped: true });
    addDecal('scorch', p.x, p.y - 4, { r: 27 });
    for (var i = 0; i < 30; i++) addPart(p.x, p.y - 12, Math.cos(i / 30 * Math.PI * 2) * (60 + RND() * 90), Math.sin(i / 30 * Math.PI * 2) * (40 + RND() * 60) - 20, { col: i % 4 === 0 ? '#ffd166' : i % 4 === 1 ? '#ff8a1c' : i % 4 === 2 ? '#fff6d8' : '#3a2a1a', g: 120, life: 0.45 + RND() * 0.3, s: i % 2 ? 2 : 1 });
    /* flying timber and iron staves */
    for (var st = 0; st < 8; st++) addPart(p.x + (RND() - 0.5) * 10, p.y - 14 - RND() * 8, (RND() - 0.5) * 190, -70 - RND() * 110, { col: st % 3 === 0 ? '#9aa7b2' : st % 3 === 1 ? '#8a5a30' : '#4a2f1b', g: 260, life: 0.6 + RND() * 0.3, s: st % 2 ? 2 : 1 });
    sfx('boom');
    var b = A.boss, h = A.hero;
    if (b.hp > 0 && Math.hypot(b.x - p.x, b.y - p.y) < 92) {
      damageBoss(22, { x: p.x, y: p.y, txt: '22', stag: 46, kb: 16, big: true });
      /* automatic stagger when the boss is caught inside the blast radius */
      if (b.hp > 0 && A.phase === 'play') startStagger();
    }
    if (A.phase === 'play' && Math.hypot(h.x - p.x, h.y - p.y) < 72 && h.iframe <= 0) hurtHero(2, Math.atan2(h.y - p.y, h.x - p.x), 'KEG BLAST');
    for (var j = 0; j < A.props.length; j++) {
      var o = A.props[j]; if (!o.alive || o === p || o.fall > 0) continue;
      var d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d > 62) continue;
      if (o.type === 'keg') o.fuse = 0.18;
      else if (isWood(o.type)) breakProp(o, true);
    }
    if (A.phase === 'play') tag(p.x, p.y - 44, 'KEG BLAST!', 'brass');
    return true;
  }
  function DANGER() {
    return A.variant === 'gilded' ? { a: '#ffd166', b: '#b04a3c', bul: '#ffb020', bul2: '#fff6d6', ink: '#8a6a22' }
      : A.variant === 'shadow' ? { a: '#c79aff', b: '#6a3f8a', bul: '#a45cff', bul2: '#fff6d6', ink: '#3a2456' }
        : { a: '#ff8a1c', b: '#c2451a', bul: '#ff7a1c', bul2: '#fff6d6', ink: '#5a1c0e' };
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
    var b = A.boss, h = foeTarget(), d = DANGER();
    if (!TELE_DUR[kind]) kind = 'tri';
    b.state = 'telegraph'; b.atk = kind; b.stT = 0; b.teleDur = TELE_DUR[kind]; b.recover = 0;
    var aim = Math.atan2(h.y - b.y, h.x - b.x), cx = b.x, cy = b.y - 16;
    if (kind === 'tri' || kind === 'twin' || kind === 'burst') A.tele.push({ kind: 'chevron', x: cx, y: cy, ang: aim, len: kind === 'tri' ? 130 : 116, spread: kind === 'twin' ? 0.1 : 0.2, n: kind === 'twin' ? 2 : 3, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'fan') A.tele.push({ kind: 'fan', x: cx, y: cy, ang: aim, arc: 1.2, n: 7, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'charge') { b.charge = { ang: aim, spd: 300, t: 0.46, hit: false }; A.tele.push({ kind: 'lane', x: b.x, y: b.y - 6, ang: aim, len: 250, w: 22, t: 0, dur: b.teleDur, col: d.a }); tag(b.x, b.y - 70, 'CHARGE!', 'red'); }
    else if (kind === 'blink') { var side = RND() < 0.5 ? -1 : 1, to = nudge(h.x + side * 150, h.y - 60, [42, 46, 72]), tx = to.x, ty = to.y; b.blinkTo = { x: tx, y: ty }; A.tele.push({ kind: 'glint', x: tx, y: ty - 14, t: 0, dur: b.teleDur, col: d.a, tx: tx, ty: ty }); }
    else if (kind === 'scythe') A.tele.push({ kind: 'scythe', x: cx, y: cy, ang: aim, arc: b.phase >= 2 ? 2.1 : 1.7, r0: 34, t: 0, dur: b.teleDur, col: d.a });
    else if (kind === 'ring') A.tele.push({ kind: 'ring', x: b.x, y: b.y - 12, r: 42, t: 0, dur: b.teleDur, col: d.a, mag: 0 });
    else if (kind === 'mortar') {
      var pts = [{ x: h.x, y: h.y }];
      for (var i = 0; i < 2; i++) pts.push(nudge(h.x + (RND() - 0.5) * 120 + (i ? 36 : -36), h.y + (RND() - 0.5) * 90, [24, 28, 16]));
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
      A.ghosts.push({ x: b.x, y: b.y, t: 0, life: 0.42 });
      A.ghosts.push({ x: tl.tx, y: tl.ty, t: 0, life: 0.32 });
      for (var w = 0; w < 14; w++) A.trail.push({ x: b.x + (RND() - 0.5) * 22, y: b.y - 12 - RND() * 34, t: 0, life: 0.55 + RND() * 0.25, c: w % 2 ? '#6a3f8a' : '#c79aff' });
      b.x = tl.tx; b.y = tl.ty; b.flash = 0.05;
      addDecal('ink', b.x, b.y + 2, { r: 15 });
      for (var w2 = 0; w2 < 14; w2++) A.trail.push({ x: b.x + (RND() - 0.5) * 20, y: b.y - 12 - RND() * 30, t: 0, life: 0.5, c: w2 % 2 ? '#6a3f8a' : '#c79aff' });
      if (A.coop !== 'guest') startAttack('twin');
      return;
    }
    if (tl.kind === 'scythe') {
      var n2 = A.variant === 'shadow' && b.phase >= 2 ? 9 : 7;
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
      addDecal('ember', tl.x, tl.y, { r: 20 });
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
          enemyShot(lx, AR.Y + 12, Math.PI / 2, 86, d.bul, { r: 3, delay: c * 0.04, life: 6 });
          enemyShot(lx + 24, AR.Y + AR.H - 8, -Math.PI / 2, 86, d.bul, { r: 3, delay: 0.12 + c * 0.04, life: 6 });
        } else {
          var ly = AR.Y + 26 + u * (AR.H - 64);
          enemyShot(AR.X + 12, ly, 0.12, 86, d.bul, { r: 3, delay: c * 0.04, life: 7 });
          enemyShot(AR.X + AR.W - 12, ly + 20, Math.PI - 0.12, 86, d.bul, { r: 3, delay: 0.12 + c * 0.04, life: 7 });
        }
      }
      return;
    }
  }

  /* ---------------------------------------------------------------- damage / phases / stagger */
  /* Lethal hits and phase changes can happen in the middle of a bullet, hazard or telegraph loop.
     Never shrink those arrays in place: swap in a new one, and each loop stops when its list is stale. */
  function dropHostileShots(puff) {
    A.bullets = A.bullets.filter(function (bl) { if (bl.friendly) return true; puff(bl); return false; });
  }
  function damageBoss(n, o) {
    o = o || {};
    if (!A || A.phase !== 'play') return 0;
    var b = A.boss; if (b.hp <= 0) return 0;
    n = Math.max(1, Math.round(n || 1));
    /* a joining pirate's hits are counted by whoever started the fight */
    if (A.coop === 'guest') { Coop.hit(n, o); b.flash = 0.04; A.stats.dealt += n; tag(b.x + (RND() - 0.5) * 14, b.y - 62, o.txt || ('' + n), 'bone'); sfx('hit'); return n; }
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
    if (A.hunt) return;
    b.phase = p; b.state = 'phase'; b.stT = 0; b.flash = 0.16; b.stagger = 0; b.charge = null;
    A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); A.flash = Math.max(A.flash, 0.16);
    A.tele = [];
    dropHostileShots(function (bl) { for (var k = 0; k < 2; k++) addPart(bl.x, bl.y, (RND() - 0.5) * 80, (RND() - 0.5) * 80, { col: DANGER().bul2, g: 60, life: 0.35, s: 2 }); });
    tag(b.x, b.y - 76, 'PHASE ' + p, 'red');
    if (p === 2) {
      /* arena transformation: flash, dust/debris burst, and 2 fresh kegs drop with a falling shadow */
      A.flash = Math.max(A.flash, 0.22);
      var dcols = [BIOMES[A.biome].floor[0], BIOMES[A.biome].floor[3], '#efe3c6', '#5a5046'];
      for (var d0 = 0; d0 < 22; d0++) {
        var da = d0 / 22 * Math.PI * 2, ds = 40 + RND() * 70;
        addPart(AR.X + AR.W / 2 + Math.cos(da) * 60 * RND(), AR.Y + AR.H / 2 + Math.sin(da) * 30 * RND(), Math.cos(da) * ds, Math.sin(da) * ds * 0.5 - 30, { col: dcols[d0 % dcols.length], g: 150, life: 0.5 + RND() * 0.3, s: d0 % 2 ? 2 : 1 });
      }
      var dropped = A.coop === 'guest' ? 0 : dropKegs(2);
      if (dropped) tag(b.x, b.y - 88, 'POWDER KEGS INCOMING', 'brass');
      if (A.variant === 'gilded') {
        b.armorMax = 16; b.armor = 16;
        b.orbs = [{ ang: 0, cd: 1.5, x: b.x + 46, y: b.y - 14, glint: 0 }, { ang: Math.PI, cd: 2.3, x: b.x - 46, y: b.y - 14, glint: 0 }];
        tag(b.x, b.y - 96, 'BRASS ORBS', 'brass');
      }
    }
    if (p === 3) {
      /* low stone pillars crack and shatter in phase 3 */
      for (var pi = 0; pi < A.props.length; pi++) {
        var pr = A.props[pi];
        if (pr.alive && pr.type === 'pillar') { pr.cracked = true; pr.crackT = 0.5; pr.solid = false; pr.hp = 0; }
      }
      /* boss-matched floor hazards ignite/crack across the arena */
      if (A.variant === 'gilded') {
        A.haz.push({ type: 'beam', y: AR.Y + AR.H * 0.3, x: AR.X + 40, dir: 1, w: 16, len: 64, spd: 104, tick: 0, t: 0, col: '#ffd166' });
        A.haz.push({ type: 'beam', y: AR.Y + AR.H * 0.7, x: AR.X + AR.W - 40, dir: -1, w: 16, len: 64, spd: 88, tick: 0, t: 0, col: '#ffd166' });
        tag(b.x, b.y - 92, 'COIN BEAMS', 'brass');
      } else if (A.variant === 'shadow') {
        A.haz.push({ type: 'ink', x: AR.X + AR.W * 0.27, y: AR.Y + AR.H * 0.56, rx: 54, ry: 20, life: 9999, tick: 0, t: 0, col: '#3a2456', slow: 0.55 });
        A.haz.push({ type: 'ink', x: AR.X + AR.W * 0.73, y: AR.Y + AR.H * 0.56, rx: 54, ry: 20, life: 9999, tick: 0, t: 0, col: '#3a2456', slow: 0.55 });
        tag(b.x, b.y - 92, 'INK CURTAINS', 'red');
      } else {
        A.haz.push({ type: 'fissure', x: AR.X + AR.W / 2, y: AR.Y + 34, w: 260, h: 9, life: 9999, tick: 0.5, t: 0, col: '#ff8a1c' });
        A.haz.push({ type: 'fissure', x: AR.X + AR.W / 2, y: AR.Y + AR.H - 30, w: 260, h: 9, life: 9999, tick: 1.1, t: 0, col: '#ff8a1c' });
        tag(b.x, b.y - 92, 'MAGMA FISSURES', 'red');
      }
    }
  }
  function startStagger() {
    var b = A.boss;
    if (b.hp <= 0 || b.state === 'stagger') return;
    b.state = 'stagger'; b.stunMax = A.variant === 'ashen' ? 2.0 : 1.8; b.stun = b.stunMax; b.stagger = 100; b.stT = 0;
    A.tele = []; b.charge = null;
    if (A.variant === 'ashen') b.core = 1;
    A.stop = Math.max(A.stop, 2); A.shake = Math.max(A.shake, 2); A.flash = Math.max(A.flash, 0.14);
    tag(b.x, b.y - 80, 'STAGGER!', 'brass');
    sfx('clunk');
  }
  function hurtHero(dmg, ang, why) {
    var h = A.hero;
    if (!A || A.phase !== 'play' || h.down || h.iframe > 0 || h.inv > 0) return false;
    h.hp = Math.max(0, h.hp - dmg); h.inv = 1.05; h.flash = 0.25;
    h.kx += Math.cos(ang) * 108; h.ky += Math.sin(ang) * 108;
    A.stats.hitsTaken++; A.stats.hits++;
    A.shake = Math.max(A.shake, 2); A.stop = Math.max(A.stop, 2); A.flash = Math.max(A.flash, 0.08);
    tag(h.x, h.y - 44, '-' + dmg, 'red');
    for (var i = 0; i < 10; i++) addPart(h.x, h.y - 14, (RND() - 0.5) * 140, -30 - RND() * 80, { col: i % 2 ? '#b04a3c' : '#fff6d8', g: 160, life: 0.45, s: 2 });
    sfx('error');
    if (h.hp <= 0 && window.Coop && Coop.fell(A)) { tag(h.x, h.y - 56, 'DOWN!', 'red'); return true; }
    if (h.hp <= 0) { defeat(why === 'KEG BLAST' ? 'CAUGHT IN THE BLAST.' : 'THE CAPTAIN KEEPS THE DECK.'); return true; }
    return true;
  }
  function defeat(msg) {
    if (!A || A.phase === 'done' || A.phase === 'closed' || A.phase === 'out') return;
    A.phase = 'done'; A.hit = false; A.doneT = 0; A.msg = msg || 'YOU FALL.'; A.paid = 0;
    if (A.hunt) A.msg = 'THE ' + A.boss.name + ' DRIVES YOU OFF.';
    A.stop = Math.max(A.stop, 3); A.shake = 3;
    dropHostileShots(function (bl) { addPart(bl.x, bl.y, 0, -10, { col: '#5f6b74', g: 50, life: 0.3, s: 1 }); });
    A.tele = []; A.haz = [];
    sfx('error');
    if (HOOKS && HOOKS.onLose) { try { HOOKS.onLose(A); } catch (e) { hookFailed('onLose', e); } }
  }
  function victory() {
    if (!A || A.phase !== 'play') return;
    A.phase = 'done'; A.hit = true; A.doneT = 0; A.msg = A.hunt ? 'THE HUNT IS DONE.' : 'THE CAPTAIN FALLS.';
    A.stop = Math.max(A.stop, 3); A.shake = Math.max(A.shake, 2); A.flash = 0.2;
    A.tele = []; A.haz = [];
    dropHostileShots(function (bl) { addPart(bl.x, bl.y, (RND() - 0.5) * 50, -20, { col: '#ffd166', g: 60, life: 0.35, s: 2 }); });
    var b = A.boss;
    for (var k = 0; k < 40; k++) addPart(b.x + (RND() - 0.5) * 26, b.y - 10 - RND() * 40, (RND() - 0.5) * 180, -40 - RND() * 150, { col: k % 3 === 0 ? '#ffd166' : k % 3 === 1 ? '#efe3c6' : DANGER().bul, g: 180, life: 0.8 + RND() * 0.6, s: k % 2 ? 2 : 1 });
    tag(b.x, b.y - 70, 'VICTORY!', 'brass');
    sfx('chest');
    var paid = 0;
    if (HOOKS && HOOKS.onWin) { try { paid = HOOKS.onWin(A) | 0; } catch (e) { paid = 0; hookFailed('onWin', e); } }
    A.paid = paid || A.reward;
  }

  /* ---------------------------------------------------------------- per-frame update */
  function slideMove(ent, dx, dy) {
    var hw = 7, hd = 5;
    function blocked(nx, ny) {
      if (!onFloor(nx, ny, [10, 18, 8])) return true;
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
    if (h.down) { h.moving = false; h.roll = 0; return; }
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
      if (A.stick.active && Math.hypot(A.stick.dx, A.stick.dy) > DEADZONE) { mx += A.stick.dx; my += A.stick.dy; }
      var ml = Math.hypot(mx, my);
      h.moving = ml > 0.05;
      if (h.moving) {
        mx /= ml; my /= ml; h.moveDx = mx; h.moveDy = my;
        /* shadow ink pools drag the hero down unless a Lantern counter lights them */
        var slow = 1;
        for (var si = 0; si < A.haz.length; si++) {
          var zz = A.haz[si];
          if (zz.type === 'ink' && A.boss.weakT <= 0 && Math.abs(h.x - zz.x) < zz.rx && Math.abs(h.y - zz.y) < zz.ry) slow = Math.min(slow, zz.slow || 0.55);
        }
        slideMove(h, mx * 88 * slow * dt, my * 88 * slow * dt);
        if (Math.abs(mx) > 0.2) h.face = mx > 0 ? 1 : -1;
        h.walk += dt;
      } else { h.moveDx = 0; h.moveDy = 0; }
      if (A.fireHeld) tryShoot();
    }
  }
  /* Hunt prey: stalk, mark a lane, charge along it, then stand winded (counter window). */
  function updateBeast(dt) {
    var b = A.boss, h = A.hero;
    b.flash = Math.max(0, b.flash - dt); b.anim += dt; b.stT += dt;
    function move(dx, dy) { return stepFoe(b, dx, dy, [26, 28, 12]); }
    if (Math.abs(b.kx) + Math.abs(b.ky) > 0.2) { move(b.kx * dt, b.ky * dt); var kd = Math.pow(0.001, dt); b.kx *= kd; b.ky *= kd; }
    var aim = foeTarget(), dx = aim.x - b.x, dy = aim.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (b.state !== 'charge') b.face = dx >= 0 ? 1 : -1;
    if (b.state === 'stagger') { b.stun -= dt; if (b.stun <= 0) { b.state = 'idle'; b.stagger = 0; b.stT = 0; b.cd = 0.5; } return; }
    if (b.state === 'idle') {
      b.cd -= dt;
      if (d > 70) move(dx / d * 40 * dt, dy / d * 40 * dt);
      if (b.cd <= 0) { b.state = 'telegraph'; b.stT = 0; b.charge = { x: dx / d, y: dy / d, hit: false }; sfx('clunk'); }
    } else if (b.state === 'telegraph') {
      if (b.stT >= 0.6) { b.state = 'charge'; b.stT = 0; }
    } else if (b.state === 'charge') {
      var wall = move(b.charge.x * 200 * dt, b.charge.y * 200 * dt);
      if (!b.charge.hit && Math.hypot(h.x - b.x, h.y - b.y) < 18 && h.iframe <= 0 && h.inv <= 0) { b.charge.hit = true; hurtHero(1, Math.atan2(b.charge.y, b.charge.x), 'CHARGE'); }
      if (wall || b.stT >= 0.55) { b.state = 'recover'; b.stT = 0; }
    } else if (b.stT >= 0.8) { b.state = 'idle'; b.stT = 0; b.cd = 0.9 + RND() * 0.7; }
  }
  function updateBoss(dt) {
    if (A.coop === 'guest') { A.boss.flash = Math.max(0, A.boss.flash - dt); A.boss.anim += dt; return; }
    if (A.hunt) { updateBeast(dt); return; }
    var b = A.boss, h = foeTarget(), d = DANGER();
    b.flash = Math.max(0, b.flash - dt); b.weakT = Math.max(0, b.weakT - dt);
    if (b.reveal > 0) b.reveal = Math.max(0, b.reveal - dt * 0.4);
    b.anim += dt;
    if (Math.abs(b.kx) + Math.abs(b.ky) > 0.2) {
      stepFoe(b, b.kx * dt, b.ky * dt, [26, 28, 46]);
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
      var slammed = stepFoe(b, Math.cos(ch.ang) * ch.spd * dt, Math.sin(ch.ang) * ch.spd * dt, [20, 24, 30]);
      if (Math.floor(b.stT * 60) % 2 === 0) A.trail.push({ x: b.x + (RND() - 0.5) * 14, y: b.y - 8 - RND() * 18, t: 0, life: 0.35, c: d.b });
      var own = A.hero; if (!ch.hit && Math.hypot(own.x - b.x, own.y - b.y) < 20 && own.iframe <= 0 && own.inv <= 0) { ch.hit = true; hurtHero(2, ch.ang, 'CHARGE'); }
      for (var pi = 0; pi < A.props.length; pi++) {
        var pr = A.props[pi]; if (!pr.alive) continue;
        if (Math.abs(pr.x - b.x) < 18 + pr.hx && Math.abs(pr.y - b.y) < 16 + pr.hy) {
          if (pr.type === 'keg') detonate(pr);
          else if (pr.type === 'pillar') { if (b.phase >= 3) { pr.cracked = true; pr.hp--; if (pr.hp <= 0) breakProp(pr); } }
          else hitProp(pr, 3);
        }
      }
      if (b.stT >= (ch.t || 0.46) || slammed) {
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
    /* stay north of the captain and near enough to share the screen */
    var wantX = clamp(h.x + Math.sin(b.homeT * 0.7) * 90, AR.X + 58, AR.X + AR.W - 58);
    var wantY = clamp(h.y - (b.phase >= 3 ? 110 : 130), AR.Y + 56, AR.Y + AR.H - 80);
    var far = Math.hypot(h.x - b.x, h.y - b.y) > 210 ? 2.2 : 1;
    stepFoe(b, clamp(wantX - b.x, -26 * far * dt, 26 * far * dt), 0, [26, 28, 46]);
    stepFoe(b, 0, clamp(wantY - b.y, -20 * far * dt, 20 * far * dt), [26, 28, 46]);
    b.face = h.x >= b.x ? 1 : -1;
    if (A.tele.length === 0) { b.cd -= dt; if (b.cd <= 0) startAttack(pickAttack()); }
  }
  function updateTele(dt) {
    var list = A.tele;
    for (var i = list.length - 1; i >= 0; i--) {
      var tl = list[i]; tl.t += dt;
      if (tl.t >= tl.dur) { list.splice(i, 1); execTele(tl); if (A.tele !== list) return; }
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
      if (bl.friendly || bl.age > 0.16) {
        var wl = blockAt(bl.x, bl.y + 10, 0, 0, 0);
        if (wl && wl.kind === 'wall') { addPart(bl.x, bl.y, (RND() - 0.5) * 50, -26, { col: '#c5d0d8', g: 90, life: 0.2, s: 1 }); list.splice(i, 1); continue; }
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
          list.splice(i, 1);
          damageBoss(bl.dmg, { x: bl.x - bl.vx * 0.02, y: bl.y, txt: '' + bl.dmg, stag: bl.kind === 'pellet' ? 3 : 6 });
          for (var sp = 0; sp < 3; sp++) addPart(bl.x, bl.y, (RND() - 0.5) * 70, (RND() - 0.5) * 70, { col: DANGER().bul2, g: 60, life: 0.24, s: 2 });
          if (A.bullets !== list) return;
          continue;
        }
      } else {
        var dhero = Math.hypot(bl.x - h.x, bl.y - (h.y - 14));
        if (dhero < 9 + bl.r) {
          if (h.iframe > 0 || h.inv > 0) continue;
          list.splice(i, 1);
          hurtHero(bl.dmg || 1, Math.atan2(bl.vy, bl.vx), 'SHOT');
          if (A.bullets !== list) return;
          continue;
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
    var h = A.hero, list = A.haz;
    for (var i = list.length - 1; i >= 0; i--) {
      var z = list[i]; z.life -= dt;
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
      } else if (z.type === 'beam') {
        /* Gilded phase 3: sweeping coin-beam lanes across the flagstones */
        z.x += z.dir * z.spd * dt;
        if (z.x > AR.X + AR.W - 34) { z.x = AR.X + AR.W - 34; z.dir = -1; }
        if (z.x < AR.X + 34) { z.x = AR.X + 34; z.dir = 1; }
        z.tick = Math.max(0, z.tick - dt);
        if (Math.floor(A.t * 40) % 2 === 0) addPart(z.x + (RND() - 0.5) * z.len, z.y + (RND() - 0.5) * z.w, 0, -20 - RND() * 30, { col: '#fff6d8', g: 30, life: 0.22, s: 1 });
        if (Math.abs(h.y - z.y) < z.w / 2 + 2 && Math.abs(h.x - z.x) < z.len / 2 - 4 && z.tick <= 0 && h.iframe <= 0 && h.inv <= 0) { z.tick = 0.85; hurtHero(1, z.dir > 0 ? 0 : Math.PI, 'COIN BEAM'); }
      } else if (z.type === 'ink') {
        /* Shadow phase 3: ink curtains slow the hero unless lit by a Lantern counter */
        z.t += dt; z.tick = Math.max(0, z.tick - dt);
        if (Math.floor(A.t * 24) % 4 === 0) addPart(z.x + (RND() - 0.5) * z.rx * 1.6, z.y + (RND() - 0.5) * z.ry, 0, -10, { col: A.boss.weakT > 0 ? '#e8d4ff' : '#6a3f8a', g: 20, life: 0.3, s: 1 });
      } else if (z.type === 'fissure') {
        /* Ashen phase 3: magma fissures across the outer ring erupt on a beat */
        z.t += dt; z.tick = Math.max(0, z.tick - dt);
        var erupt = (z.t % 1.6) < 0.36;
        if (erupt && Math.floor(A.t * 30) % 2 === 0) addPart(z.x + (RND() - 0.5) * z.w, z.y + (RND() - 0.5) * z.h, (RND() - 0.5) * 30, -40 - RND() * 50, { col: RND() < 0.5 ? '#ffd166' : '#ff8a1c', g: 120, life: 0.35, s: 2 });
        if (erupt && z.tick <= 0 && Math.abs(h.y - z.y) < z.h / 2 + 3 && Math.abs(h.x - z.x) < z.w / 2 && h.iframe <= 0 && h.inv <= 0) { z.tick = 0.9; hurtHero(1, h.y < z.y ? Math.PI / 2 : -Math.PI / 2, 'MAGMA FISSURE'); }
      }
      if (A.haz !== list) return;
      if (z.life <= 0 || (z.type === 'pulse' && z.r > z.rMax)) list.splice(i, 1);
    }
  }
  function updateProps(dt) {
    for (var i = 0; i < A.props.length; i++) {
      var p = A.props[i]; p.flash = Math.max(0, p.flash - dt);
      if (!p.alive) continue;
      if (p.fall > 0) {
        p.fall -= dt;
        if (p.fall <= 0) {
          p.fall = 0; p.solid = true;
          for (var fd = 0; fd < 8; fd++) addPart(p.x + (RND() - 0.5) * 14, p.y - 1, (RND() - 0.5) * 70, -20 - RND() * 40, { col: '#d9c8a0', g: 140, life: 0.3, s: 1 });
          tag(p.x, p.y - 36, 'KEG DROP!', 'red');
          A.shake = Math.max(A.shake, 1);
        }
        continue;
      }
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
        if (pk.t > 0.35) { pk.settle = 1; var rest = nudge(pk.x, pk.y, [14, 24, 12]); pk.x = rest.x; pk.y = rest.y; }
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
    for (var gh = A.ghosts.length - 1; gh >= 0; gh--) { var gs = A.ghosts[gh]; gs.t += dt; if (gs.t >= gs.life) A.ghosts.splice(gh, 1); }
    for (var dc = A.decals.length - 1; dc >= 0; dc--) { var dd = A.decals[dc]; if (dd.life > 0) { dd.t += dt; if (dd.t >= dd.life) A.decals.splice(dc, 1); } }
  }
  /* Combat runs in fixed 60 Hz steps, so a slow draw never slows the fight or stretches hit-stop.
     Backlog beyond MAX_STEPS is dropped (and logged) rather than replayed. */
  function update(dt) {
    if (!A || !A.active) return;
    var now = performance.now(), real = A.lastNow ? (now - A.lastNow) / 1000 : dt;
    A.lastNow = now;
    /* hosts that pass synthetic dt (tests, paused tabs) keep their own value */
    if (dt >= 0.049 && real > dt && real < 1) dt = real;
    if (!(dt > 0)) return;
    A.acc += dt;
    var n = 0;
    while (A.acc >= STEP - 0.001 && n < MAX_STEPS) { A.acc -= STEP; n++; step(STEP); if (!A || !A.active) return; }
    if (A.acc >= STEP) {
      A.perf.dropped += Math.floor(A.acc / STEP); A.acc = 0;
      if (now - A.perf.warned > 5000) { A.perf.warned = now; console.warn('[arena] slow frame: dropped ' + A.perf.dropped + ' combat steps (parts ' + A.parts.length + ', bullets ' + A.bullets.length + ')'); }
    }
    if (A.acc < 0) A.acc = 0;
    A.perf.steps += n;
  }
  function step(dt) {
    if (A.stop > 0) { A.stop--; return; }
    A.t += dt;
    A.shake = Math.max(0, A.shake - dt * 32);
    A.flash = Math.max(0, A.flash - dt); A.msgT = Math.max(0, A.msgT - dt);
    if (A.phase === 'in') {
      A.wipe += dt / 0.22;
      if (A.wipe >= 1) { A.wipe = 1; A.phase = 'play'; A.boss.cd = 0.9; }
      updateFx(dt); updateCam(dt); return;
    }
    if (A.phase === 'out') {
      A.wipe += dt / 0.18;
      updateFx(dt);
      if (A.wipe >= 1) finishClose();
      return;
    }
    if (A.phase === 'done') { A.doneT += dt; updateFx(dt); return; }
    if (A.buf.roll > 0) { A.buf.roll -= dt; if (rollNow(0, 0)) A.buf.roll = 0; }
    if (A.buf.slash > 0) { A.buf.slash -= dt; if (slashPress()) A.buf.slash = 0; }
    updateHero(dt); updateCam(dt); updateBoss(dt); updateTele(dt); updateBullets(dt); updateHaz(dt); updateProps(dt); updatePickups(dt); updateFx(dt);
    if (window.Coop) Coop.frame(A, dt);
    trim();
  }
  var LIMITS = { tele: 32, haz: 24, blasts: 12, pickups: 32, trail: 96, ghosts: 12 };
  function trim() { for (var k in LIMITS) if (A[k].length > LIMITS[k]) A[k].splice(0, A[k].length - LIMITS[k]); }

  /* ---------------------------------------------------------------- public input helpers (also used by shell/extras) */
  function pressA() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') tryShoot();
  }
  function pressB() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') pressRoll();
  }
  function pressSlash() {
    if (!A || !A.active) return;
    if (A.phase === 'done') { dismiss(); return; }
    if (A.phase === 'play') pressCut();
  }
  function tap(x, y) {
    if (!A || !A.active) return false;
    if (A.phase === 'done') { dismiss(); return true; }
    if (A.phase !== 'play') return true;
    var sc = bufToScene(x, y);
    var now = performance.now(), dx = sc.x - A.hero.x, dy = sc.y - A.hero.y;
    if (!controlsOf().mobile) { var vp2 = bufToView(x, y); A.mouseAim.on = true; A.mouseAim.x = vp2.x; A.mouseAim.y = vp2.y; }
    if (now - A.lastTapT < 300 && Math.hypot(dx, dy) > 6) { rollNow(dx, dy); A.lastTapT = 0; }
    else { A.lastTapT = now; A.lastTapX = sc.x; A.lastTapY = sc.y; tryShoot(); }
    return true;
  }
  /* ---------------------------------------------------------------- draw: telegraphs, world, HUD, touch controls */
  function dithRingAt(g, col, cx, cy, rOut, rIn, lvl) {
    g.fillStyle = pat(g, col, lvl); cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -rOut; y <= rOut; y++) {
      var o = rOut * rOut - y * y; if (o < 0) continue;
      var xo = Math.floor(Math.sqrt(o)), i2 = rIn * rIn - y * y;
      if (i2 <= 0) { g.fillRect(cx - xo, cy + y, xo * 2 + 1, 1); continue; }
      var xi = Math.ceil(Math.sqrt(i2));
      if (xo >= xi) { g.fillRect(cx - xo, cy + y, xo - xi + 1, 1); g.fillRect(cx + xi, cy + y, xo - xi + 1, 1); }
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
      glint(ctx, tl.x + ux * tl.len * prog, tl.y + uy * tl.len * prog, prog, col);
      return;
    }
    if (tl.kind === 'ring') {
      drawDangerRing(ctx, tl.x, tl.y, tl.r, col, prog, !!tl.mag);
      if (tl.mag) { dithDisc(ctx, '#ff8a1c', tl.x, tl.y, Math.round(tl.r * prog), 5); glint(ctx, tl.x, tl.y + 6, prog, col); }
      else glint(ctx, tl.x, tl.y - 28, prog, col);
      return;
    }
    if (tl.kind === 'mortar') {
      /* expanding molten target ring with a bubbling rim */
      var mr = Math.max(6, Math.round(tl.r * (0.35 + prog * 0.65)));
      ring(ctx, Math.round(tl.x), Math.round(tl.y), mr + 1, Math.max(0, mr - 1), OUT);
      dithRingAt(ctx, '#ff8a1c', tl.x, tl.y, mr, Math.max(0, mr - 4), 8);
      dithRingAt(ctx, '#ffd166', tl.x, tl.y, Math.max(2, mr - 5), Math.max(0, mr - 8), 5 + Math.round(prog * 5));
      dithDisc(ctx, '#ff8a1c', tl.x, tl.y, Math.max(2, Math.round(tl.r * prog * 0.8)), 6);
      for (var bub = 0; bub < 8; bub++) {
        var ba2 = bub / 8 * Math.PI * 2 + A.t * 2.2, br = mr + ((bub + Math.floor(A.t * 12)) % 2 ? 1 : 0);
        var bx6 = Math.round(tl.x + Math.cos(ba2) * br), by6 = Math.round(tl.y + Math.sin(ba2) * br * 0.95);
        R(ctx, OUT, bx6 - 1, by6 - 1, 3, 3); PX(ctx, bub % 2 ? '#ffd166' : '#fff6d8', bx6, by6);
      }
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
      /* shrinking ink-sigil portal ring before teleport arrival */
      var pr2 = Math.round(30 - prog * 20);
      dithRingAt(ctx, '#6a3f8a', tl.x, tl.y, pr2 + 4, Math.max(0, pr2 - 2), 6 + Math.round(prog * 4));
      ring(ctx, Math.round(tl.x), Math.round(tl.y), pr2 + 5, Math.max(0, pr2 + 4), OUT);
      ring(ctx, Math.round(tl.x), Math.round(tl.y), pr2, Math.max(0, pr2 - 1), '#c79aff');
      for (var sig = 0; sig < 6; sig++) {
        var sa = sig / 6 * Math.PI * 2 + A.t * 1.5;
        line(ctx, tl.x + Math.cos(sa) * (pr2 - 6), tl.y + Math.sin(sa) * (pr2 - 6), tl.x + Math.cos(sa + 0.5) * pr2, tl.y + Math.sin(sa + 0.5) * pr2, sig % 2 ? '#e8d4ff' : '#8a5fc0', 1);
        R(ctx, OUT, Math.round(tl.x + Math.cos(sa) * pr2) - 1, Math.round(tl.y + Math.sin(sa) * pr2) - 1, 3, 3);
        PX(ctx, '#ffffff', Math.round(tl.x + Math.cos(sa) * pr2), Math.round(tl.y + Math.sin(sa) * pr2));
      }
      glint(ctx, tl.x, tl.y, prog, col);
      dithDisc(ctx, '#3a2456', tl.x, tl.y, Math.round(pr2 * 0.55 * prog), 6);
      for (var w = 0; w < 5; w++) { var wa = A.t * 3 + w * 1.3; R(ctx, w % 2 ? '#6a3f8a' : '#c79aff', tl.x + Math.cos(wa) * (8 + prog * 10), tl.y + Math.sin(wa) * (5 + prog * 6), 2, 2); }
      return;
    }
  }
  function drawShadow(ctx, x, y, rx, ry) { dithEllipse(ctx, '#000000', x, y, rx, ry, 10); }
  /* heavier contact shadow for the fighters, so they lift off busy floors */
  function footShadow(ctx, x, y, rx, ry) { dithEllipse(ctx, '#000000', x, y, rx + 4, ry + 2, 5); dithEllipse(ctx, '#000000', x, y, rx, ry, 13); }
  /* soft 2px dark rim around a fighter sprite, baked once per image */
  var RIMS = new WeakMap();
  function silhouette(img, into) {
    var g = gc(into); g.clearRect(0, 0, into.width, into.height); g.globalCompositeOperation = 'source-over'; g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(12,7,5,0.55)'; g.fillRect(0, 0, into.width, into.height);
    g.globalCompositeOperation = 'source-over'; return into;
  }
  function rimmed(img) {
    var r = RIMS.get(img); if (r) return r;
    var sil = silhouette(img, cv(img.width, img.height));
    r = cv(img.width + 4, img.height + 4); var g = gc(r);
    [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { g.drawImage(sil, d[0] + 2, d[1] + 2); });
    g.drawImage(img, 2, 2); RIMS.set(img, r); return r;
  }
  function drawFlames(ctx, pal) {
    var spots = A.floor.braziers;
    for (var i = 0; i < spots.length; i++) {
      var fx = AR.X + spots[i][0], fy = AR.Y + spots[i][1], fr = Math.floor(A.t * 11 + i * 1.7) % 3, fh = 6 + fr * 2;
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
    if (p.fall > 0) {
      var fg = 1 - p.fall / (p.fallMax || 0.95);
      /* falling-keg telegraph: growing shadow marker on the landing tile, keg drops in from above */
      dithEllipse(ctx, '#000000', p.x, p.y + 1, Math.round(6 + fg * 11), Math.round(2 + fg * 4), 10);
      dithRingAt(ctx, '#ffd166', p.x, p.y + 1, Math.round(17 - fg * 7), Math.round(14 - fg * 7), 6);
      if (Math.floor(A.t * 16) % 2) { R(ctx, OUT, p.x - 6, p.y - 2, 13, 4); R(ctx, '#ffd166', p.x - 5, p.y - 1, 11, 2); PX(ctx, '#fff6d8', p.x, p.y - 1); }
      ctx.drawImage(img, Math.round(p.x - p.w / 2), Math.round(p.y - p.h + 2 - (1 - fg) * (1 - fg) * 120));
      return;
    }
    drawShadow(ctx, p.x, p.y + 1, Math.max(8, p.w / 2 - 2), 4);
    ctx.drawImage(img, Math.round(p.x - p.w / 2) + shx, Math.round(p.y - p.h + 2));
    var full = p.type === 'stack' || p.type === 'barrels' ? 3 : 2;
    if (isWood(p.type) && p.hp < full) {
      var bw = 14;
      R(ctx, OUT, p.x - bw / 2 - 1, p.y - p.h - 4, bw + 2, 5);
      R(ctx, '#2a2014', p.x - bw / 2, p.y - p.h - 3, bw, 3); R(ctx, '#e0594a', p.x - bw / 2, p.y - p.h - 3, Math.round(bw * (p.hp / full)), 3);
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
    if (h.inv > 0 && Math.floor(A.t * 22) % 2 === 0 && !rolling) { footShadow(ctx, h.x, h.y + 1, 9, 3); return; }
    footShadow(ctx, h.x, h.y + 1, rolling ? 12 : 9, 3);
    /* dynamic facing toward the aim cursor, roll direction or movement */
    var ang0 = aimAngle();
    var face = rolling ? (h.rollDX >= 0 ? 1 : -1) : (A.mouseAim.on ? (Math.cos(ang0) >= 0 ? 1 : -1) : (h.moving && Math.abs(h.moveDx) > 0.2 ? (h.moveDx > 0 ? 1 : -1) : h.face));
    if (rolling && h.rollDX < 0) { ctx.save(); ctx.translate(Math.round(h.x) * 2, 0); ctx.scale(-1, 1); ctx.drawImage(rimmed(art[frame]), Math.round(h.x - 16), Math.round(h.y - 36)); ctx.restore(); }
    else if (face < 0) { ctx.save(); ctx.translate(Math.round(h.x) * 2, 0); ctx.scale(-1, 1); ctx.drawImage(rimmed(art[frame]), Math.round(h.x - 16), Math.round(h.y - 36)); ctx.restore(); }
    else ctx.drawImage(rimmed(art[frame]), Math.round(h.x - 16), Math.round(h.y - 36));
    /* articulated pistol aimed toward the cursor / facing direction */
    if (!rolling) {
      var g0 = A.gun, gl = 10 + (h.recoil > 0 ? 3 : 0);
      var px0 = h.x + Math.cos(ang0) * 3, py0 = h.y - 17 + Math.sin(ang0) * 3;
      var px1 = h.x + Math.cos(ang0) * gl, py1 = h.y - 17 + Math.sin(ang0) * gl;
      line(ctx, px0, py0, px1, py1, OUT, 3); line(ctx, px0, py0, px1, py1, g0.base === 'eye_of_reach' ? '#c5d0d8' : '#9aa7b2', 1); PX(ctx, '#fff6d8', px1, py1);
    }
    if (h.muzzle > 0) {
      var ang = ang0, mx = h.x + Math.cos(ang) * 16, my = h.y - 17 + Math.sin(ang) * 16, g = A.gun;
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
  /* the island's own beast art, baked at 1x and doubled so it reads at arena size */
  var BEASTCV = null, BEASTSIL = null;
  function drawBeast(ctx) {
    var b = A.boss;
    if (!BEASTCV) BEASTCV = cv(48, 44);
    var g = gc(BEASTCV); g.clearRect(0, 0, 48, 44);
    if (b.state === 'telegraph') drawChevron(ctx, b.x, b.y - 8, Math.atan2(b.charge.y, b.charge.x), 110, '#e05252', b.stT / 0.6);
    if (window.Explore) Explore.beast(g, { k: A.hunt.kind, x: 24, y: 40, dir: b.face, ph: 0, hit: 0, tele: 0, charmed: 0 }, b.state === 'stagger' ? 0 : b.anim);
    var shake = b.flash > 0 ? 2 : 0;
    footShadow(ctx, b.x, b.y + 1, 24, 6);
    if (!BEASTSIL) BEASTSIL = cv(48, 44);
    silhouette(BEASTCV, BEASTSIL);
    [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(function (d) { ctx.drawImage(BEASTSIL, Math.round(b.x - 48 + shake) + d[0], Math.round(b.y - 80) + d[1], 96, 88); });
    ctx.drawImage(BEASTCV, Math.round(b.x - 48 + shake), Math.round(b.y - 80), 96, 88);
    if (b.state === 'stagger' || b.state === 'recover') glint(ctx, b.x, b.y - 52, 0.5, '#ffd166');
  }
  function drawBossSprite(ctx) {
    if (A.hunt) { drawBeast(ctx); return; }
    var b = A.boss, art = bossArt(A.variant), d = DANGER();
    var frame = b.state === 'telegraph' || b.state === 'charge' ? 1 : (Math.floor(b.anim * 2) % 2 === 0 ? 0 : 2);
    if (b.state === 'stagger' && Math.floor(A.t * 14) % 2) frame = 1;
    /* Ashen ember halo swirls behind the lord */
    if (A.variant === 'ashen') {
      for (var hc = 0; hc < 10; hc++) {
        var ha = A.t * 1.8 + hc * 0.63, hr = 26 + Math.sin(A.t * 2 + hc) * 3;
        var hx3 = Math.round(b.x + Math.cos(ha) * hr), hy3 = Math.round(b.y - 28 + Math.sin(ha) * hr * 0.5);
        PX(ctx, hc % 3 === 0 ? '#ffd166' : hc % 3 === 1 ? '#ff8a1c' : '#c2451a', hx3, hy3);
        if (hc % 4 === 0) PX(ctx, '#fff6d8', hx3, hy3 - 1);
      }
    }
    footShadow(ctx, b.x, b.y + 2, b.state === 'stagger' ? 24 : 20, 6);
    var img = b.flash > 0 ? art.flash[frame] : art.frames[frame];
    ctx.drawImage(rimmed(img), Math.round(b.x - 30), Math.round(b.y - 58));
    /* obsidian ribcage core flickers brighter before mortar blasts */
    if (A.variant === 'ashen') {
      var hot = b.state === 'telegraph' && b.atk === 'mortar';
      var cr2 = hot ? (Math.floor(A.t * 16) % 2 ? 9 : 12) : (Math.floor(b.anim * 3) % 2 ? 6 : 7);
      dithDisc(ctx, hot ? '#ffd166' : '#ff8a1c', b.x, b.y - 22, cr2 + 6, hot ? 5 : 3);
      disc(ctx, Math.round(b.x), Math.round(b.y - 22), hot ? 5 : 4, OUT);
      disc(ctx, Math.round(b.x), Math.round(b.y - 22), hot ? 4 : 3, hot ? '#ffd166' : '#ff8a1c');
      PX(ctx, '#fff6d8', b.x, b.y - 23);
    }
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
    } else if (z.type === 'ink') {
      /* shadow ink curtain: dark pool, glows bright when lit by a Lantern counter */
      var lit = A.boss.weakT > 0;
      dithEllipse(ctx, lit ? '#4a3470' : '#160e26', z.x, z.y, z.rx, z.ry, 9);
      dithEllipse(ctx, lit ? '#c79aff' : '#3a2456', z.x - 4, z.y - 2, Math.round(z.rx * 0.72), Math.round(z.ry * 0.66), lit ? 6 : 7);
      dithEllipse(ctx, lit ? '#fff6d6' : '#6a3f8a', z.x - 8, z.y - 4, Math.round(z.rx * 0.34), Math.round(z.ry * 0.34), 6);
      for (var k3 = 0; k3 < 3; k3++) { var ia = A.t * 1.4 + k3 * 2.1; PX(ctx, lit ? '#ffffff' : '#a97aca', Math.round(z.x + Math.cos(ia) * z.rx * 0.6), Math.round(z.y + Math.sin(ia) * z.ry * 0.6)); }
      if (!lit) PX(ctx, '#14100d', Math.round(z.x - 12), Math.round(z.y + 2));
    } else if (z.type === 'beam') {
      /* gilded sweeping coin-beam lane */
      var bx0 = Math.round(z.x - z.len / 2), by0 = Math.round(z.y - z.w / 2);
      R(ctx, OUT, bx0 - 1, by0 - 1, z.len + 2, z.w + 2);
      dith(ctx, '#ffd166', bx0, by0, z.len, z.w, 8);
      R(ctx, '#ff8a1c', bx0 + 3, by0 + 3, z.len - 6, z.w - 6);
      R(ctx, '#ffd166', bx0 + 6, by0 + 5, z.len - 12, z.w - 10);
      var cg = Math.floor(A.t * 18) % 8;
      for (var bi = 0; bi < 6; bi++) {
        var cbx = bx0 + ((bi * 14 + cg * 2) % (z.len - 10)) + 4, cby = by0 + (bi % 2 ? 3 : z.w - 9);
        R(ctx, OUT, cbx - 1, cby - 1, 7, 7); disc(ctx, cbx + 2, cby + 2, 2, '#ffd166'); PX(ctx, '#fff6d8', cbx + 1, cby + 1);
      }
      R(ctx, '#fff6d8', bx0 + 5, by0 + 1, z.len - 10, 1);
    } else if (z.type === 'fissure') {
      /* ashen magma fissure with an erupting beat */
      var ex0 = Math.round(z.x - z.w / 2), ey0 = Math.round(z.y), fh2 = Math.round(z.h / 2);
      var erupt2 = (z.t % 1.6) < 0.36;
      R(ctx, OUT, ex0, ey0 - fh2, z.w, z.h);
      R(ctx, erupt2 ? '#ffd166' : '#8a2a12', ex0 + 1, ey0 - fh2 + 1, z.w - 2, z.h - 2);
      R(ctx, erupt2 ? '#fff6d8' : '#ff8a1c', ex0 + 4, ey0 - 1, z.w - 8, 2);
      for (var fi = 0; fi < 9; fi++) {
        var fx4 = ex0 + 8 + fi * Math.round((z.w - 16) / 8), fj = (fi % 2 ? 1 : -1) * (erupt2 ? 3 : 5);
        line(ctx, fx4, ey0, fx4 + 5, ey0 + fj, OUT, 3); line(ctx, fx4, ey0, fx4 + 5, ey0 + fj, erupt2 ? '#ffd166' : '#ff8a1c', 1);
      }
      if (erupt2) dithEllipse(ctx, '#ff8a1c', z.x, ey0, Math.round(z.w / 2), z.h, 5);
    }
  }
  function drawBlast(ctx, bs) {
    var p = clamp(bs.t / bs.dur, 0, 1), step = Math.floor(p * 4) / 4, r = Math.round(bs.r * (0.28 + step * 0.72));
    /* stepped orange-gold-white pixel blast ring */
    dithRingAt(ctx, OUT, bs.x, bs.y, r + 6, Math.max(0, r + 3), 12);
    dithRingAt(ctx, '#ff8a1c', bs.x, bs.y, r + 4, Math.max(0, r - 2), 10);
    dithRingAt(ctx, '#ffd166', bs.x, bs.y, r + 2, Math.max(0, r - 4), 9);
    dithRingAt(ctx, '#fff6d8', bs.x, bs.y, r, Math.max(0, r - 7), p < 0.5 ? 10 : 5);
    if (p < 0.5) dithDisc(ctx, '#fff6d8', bs.x, bs.y, Math.round(10 * (1 - p)), 7);
    if (p < 0.34) disc(ctx, Math.round(bs.x), Math.round(bs.y), 3, '#ffffff');
  }
  function drawBullets(ctx) {
    for (var i = 0; i < A.bullets.length; i++) {
      var b = A.bullets[i]; if (b.delay > 0) continue;
      var sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
      if (b.friendly) {
        var tail = b.kind === 'beam' ? 16 : b.kind === 'pellet' ? 7 : 9;
        for (var t = 2; t <= tail; t += 2) R(ctx, t < tail * 0.5 ? b.col[0] : b.col[1], Math.round(b.x - ux * t), Math.round(b.y - uy * t), t < 5 ? 2 : 1, t < 5 ? 2 : 1);
        R(ctx, OUT, Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6);
        R(ctx, b.col[1], Math.round(b.x) - 2, Math.round(b.y) - 2, 4, 4);
        R(ctx, b.col[0], Math.round(b.x) - 1, Math.round(b.y) - 2, 2, 2); PX(ctx, '#ffffff', b.x - 1, b.y - 1);
      } else {
        var dd = DANGER(), rx = Math.round(b.x), ry = Math.round(b.y), rr = Math.max(2, Math.round(b.r));
        if (b.kind === 'coin') {
          /* hot-core coin: amber-gold ring, white core, 1px ink outline, 2-3px trailing spark tail */
          for (var tc = rr + 2; tc <= rr + 5; tc++) {
            if ((tc + Math.floor(A.t * 30)) % 2 === 0) PX(ctx, tc < rr + 4 ? '#ffd166' : dd.bul, Math.round(b.x - ux * tc), Math.round(b.y - uy * tc));
          }
          dithDisc(ctx, '#ffb020', rx, ry, rr + 4, 3);
          disc(ctx, rx, ry, rr + 1, OUT); disc(ctx, rx, ry, rr, '#ffb020');
          if (Math.abs(Math.sin(b.rot)) > 0.45) { disc(ctx, rx, ry, Math.max(1, rr - 1), '#ffd166'); R(ctx, '#fff6d6', rx - 1, ry - 1, 2, 2); PX(ctx, '#ffffff', rx - 1, ry - 1); }
          else { R(ctx, '#8a6a22', rx, ry - rr + 1, 1, rr * 2 - 2); PX(ctx, '#fff6d6', rx, ry); }
        } else if (b.kind === 'scythe') {
          var nx = Math.cos(b.rot + Math.PI / 2), ny = Math.sin(b.rot + Math.PI / 2), tx = Math.cos(b.rot), ty = Math.sin(b.rot);
          for (var sc = 4; sc <= 9; sc += 2) { if ((sc + Math.floor(A.t * 30)) % 4 === 0) PX(ctx, sc < 7 ? '#fff6d6' : '#a45cff', Math.round(b.x - tx * sc), Math.round(b.y - ty * sc)); }
          for (var k = -3; k <= 3; k++) {
            var sx = Math.round(b.x + nx * (k * 1.7) - tx * (k * k * 0.4)), sy = Math.round(b.y + ny * (k * 1.7) - ty * (k * k * 0.4));
            R(ctx, OUT, sx - 1, sy - 1, 3, 3);
            R(ctx, Math.abs(k) <= 1 ? '#fff6d6' : '#a45cff', sx, sy, 1, 1);
          }
          R(ctx, '#ffffff', rx - 1, ry - 1, 2, 2);
        } else {
          /* hot-core orb: 1px ink outline, saturated mid ring, bright core, trailing spark tail */
          for (var ts = rr + 2; ts <= rr + 5; ts++) {
            if ((ts + Math.floor(A.t * 34) + i) % 2 === 0) PX(ctx, ts < rr + 4 ? dd.bul2 : dd.bul, Math.round(b.x - ux * ts), Math.round(b.y - uy * ts));
          }
          dithDisc(ctx, dd.bul, rx, ry, rr + 4, 3);
          disc(ctx, rx, ry, rr + 1, OUT);
          disc(ctx, rx, ry, rr, dd.bul);
          disc(ctx, rx, ry, Math.max(1, rr - 1), dd.bul2);
          R(ctx, '#ffffff', rx - 1, ry - 1, 2, 2); PX(ctx, '#ffffff', rx, ry);
        }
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
  function drawDecals(ctx) {
    for (var i = 0; i < A.decals.length; i++) {
      var d = A.decals[i], x = Math.round(d.x), y = Math.round(d.y);
      if (d.type === 'scorch') {
        dithEllipse(ctx, '#120d0a', x, y, d.r, Math.round(d.r * 0.42), 8);
        dithEllipse(ctx, '#2a1a14', x, y, Math.round(d.r * 0.7), Math.round(d.r * 0.28), 6);
        var flick = Math.floor(A.t * 5) % 3;
        if (flick === 0) PX(ctx, '#ff8a1c', x - 5, y - 1); else if (flick === 1) PX(ctx, '#c2451a', x + 4, y + 2);
        for (var sc = 0; sc < 5; sc++) { var sa2 = sc * 1.3 + 0.4; PX(ctx, '#3a2a22', x + Math.round(Math.cos(sa2) * d.r * 0.8), y + Math.round(Math.sin(sa2) * d.r * 0.34)); }
      } else if (d.type === 'splinters') {
        for (var s = 0; s < 5; s++) {
          var sx4 = x - d.r + ((s * 7 + 3) % Math.max(1, d.r * 2)), sy4 = y - 4 + ((s * 5) % 8);
          R(ctx, OUT, sx4 - 1, sy4, 4, 2); R(ctx, s % 2 ? '#8a5a30' : '#d2a26a', sx4, sy4, 2, 1);
        }
      } else if (d.type === 'ink') {
        dithEllipse(ctx, '#1a1028', x, y, d.r, Math.round(d.r * 0.46), 9);
        dithEllipse(ctx, '#3a2456', x - 2, y - 1, Math.round(d.r * 0.6), Math.round(d.r * 0.24), 6);
        PX(ctx, '#6a3f8a', x + 3, y + 1);
      } else if (d.type === 'ember') {
        dithEllipse(ctx, '#3a1c12', x, y, d.r, Math.round(d.r * 0.4), 7);
        PX(ctx, '#ff8a1c', x - 3, y); PX(ctx, '#ffd166', x + 2, y - 1); PX(ctx, '#c2451a', x + 5, y + 1);
        if (Math.floor(A.t * 6 + i) % 3 === 0) PX(ctx, '#fff6d8', x, y);
      } else if (d.type === 'shell') {
        R(ctx, OUT, x - 1, y - 1, 4, 3); R(ctx, '#d4a84f', x, y, 2, 1); PX(ctx, '#fff6d8', x, y);
      }
    }
  }
  function drawGhosts(ctx) {
    for (var i = 0; i < A.ghosts.length; i++) {
      var g = A.ghosts[i], p = 1 - g.t / g.life, x = Math.round(g.x), y = Math.round(g.y);
      /* blink afterimage: violet silhouette echo of the captain */
      dithEllipse(ctx, '#6a3f8a', x, y - 22, 13, 22, Math.round(p * 8));
      dithEllipse(ctx, '#c79aff', x, y - 30, 8, 12, Math.round(p * 5));
      for (var k = 0; k < 5; k++) PX(ctx, p > 0.5 ? '#e8d4ff' : '#6a3f8a', x - 8 + k * 4, y - 6 - k * 4 + Math.round(g.t * 30));
    }
  }
  function drawBanners(ctx) {
    var xs = [AR.X + 20, AR.X + Math.round(AR.W * 0.36), AR.X + Math.round(AR.W * 0.64), AR.X + AR.W - 32], sway = Math.floor(A.t * 2.5) % 2;
    var main = A.biome === 'roar' ? '#6a1f1a' : A.biome === 'frost' ? '#3e5868' : A.biome === 'ancient' ? '#3a4a2c' : '#8a2a2c';
    var hi = A.biome === 'roar' ? '#c2451a' : A.biome === 'frost' ? '#8aa4b0' : A.biome === 'ancient' ? '#6a8a3a' : '#c9604e';
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i], y = AR.Y - 19, w = 12, h = 16, sw = (i % 2 ? sway : -sway);
      /* iron rod + tattered banner with a 1px wind sway */
      R(ctx, OUT, x - 2, y - 2, w + 4, 3); R(ctx, '#9aa7b2', x - 1, y - 1, w + 2, 1); PX(ctx, '#fff6d8', x - 1, y - 1);
      R(ctx, OUT, x - 1, y, w + 2, h + 1);
      R(ctx, main, x, y + 1, w, h); R(ctx, hi, x + 1, y + 1, 3, h - 2);
      dith(ctx, '#14100d', x + w - 4, y + 2, 4, h - 2, 6);
      if (A.biome !== 'frost' && A.biome !== 'roar') { R(ctx, BRASS, x + 4, y + 6, 4, 4); PX(ctx, '#fff6d8', x + 4, y + 6); }
      else { R(ctx, '#efe3c6', x + 5, y + 6, 2, 2); }
      for (var tx2 = 0; tx2 < w; tx2 += 3) {
        var tl = 1 + ((i + tx2) % 2) + (sway && (tx2 % 2) ? 1 : 0);
        R(ctx, main, x + tx2 + (sway ? 1 : 0), y + h, 2, tl);
      }
      PX(ctx, OUT, x + (sway ? 1 : 0) - 1, y + h + 1 + (i % 2));
    }
  }
  function drawBiomeLife(ctx) {
    var fx0 = AR.X, fy0 = AR.Y, fw = AR.W, fh = AR.H, i, x, y, ph, c, t = A.t;
    if (A.biome === 'plenty') {
      /* drifting warm dust motes */
      for (i = 0; i < 14; i++) {
        ph = hsh(i * 7 + 1, 19); x = fx0 + ((hsh(i * 13, 3) * fw + t * (6 + ph * 10)) % fw); y = fy0 + 10 + ((hsh(i * 5, 11) * (fh - 20) + Math.sin(t * 0.8 + i) * 6 + fh - 20) % (fh - 20));
        PX(ctx, i % 3 ? '#f0d089' : '#fff6d8', Math.round(x), Math.round(y));
        if (i % 4 === 0) PX(ctx, '#d4a84f', Math.round(x) + 1, Math.round(y));
      }
    } else if (A.biome === 'ancient') {
      /* rising glowing spores + hanging vine curtains */
      for (i = 0; i < 16; i++) {
        ph = hsh(i * 11 + 2, 23); x = fx0 + 14 + hsh(i * 5, 7) * (fw - 28); y = fy0 + fh - 8 - ((t * (10 + ph * 14) + ph * 200) % (fh - 16));
        dithDisc(ctx, i % 3 === 0 ? '#c8ff9a' : '#7ac04a', x, y, 1, 8);
        if (i % 2 === 0) PX(ctx, '#e8ffd0', Math.round(x), Math.round(y));
      }
      for (i = 0; i < 6; i++) {
        var vx = fx0 + 26 + i * Math.round((fw - 60) / 5), vl = 10 + ((i * 7) % 9);
        for (var vy2 = 0; vy2 < vl; vy2++) {
          var swayV = Math.round(Math.sin(t * 1.7 + i + vy2 * 0.4));
          R(ctx, vy2 < vl - 2 ? '#4a7a2e' : '#6a9a3e', vx + (vy2 > 4 ? swayV : 0), fy0 - 12 + vy2, 2, 1);
          if (vy2 % 4 === 2) PX(ctx, '#9fcf62', vx + (vy2 > 4 ? swayV : 0) + 1, fy0 - 12 + vy2);
        }
      }
    } else if (A.biome === 'roar') {
      /* rising orange embers, strictly zero green */
      for (i = 0; i < 18; i++) {
        ph = hsh(i * 9 + 3, 29); x = fx0 + 10 + hsh(i * 7, 5) * (fw - 20) + Math.sin(t * 1.6 + i) * 5; y = fy0 + fh - 4 - ((t * (22 + ph * 26) + ph * 240) % (fh + 6));
        c = i % 3 === 0 ? '#fff6d8' : i % 3 === 1 ? '#ffd166' : '#ff8a1c';
        R(ctx, c, Math.round(x), Math.round(y), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
      }
    } else if (A.biome === 'frost') {
      /* drifting frost crystals, cyan-white only */
      for (i = 0; i < 16; i++) {
        ph = hsh(i * 5 + 4, 31); x = fx0 + ((hsh(i * 11, 3) * fw + t * (4 + ph * 7)) % fw); y = fy0 + 8 + ((hsh(i * 7, 13) * (fh - 16) + t * (3 + ph * 6)) % (fh - 16));
        PX(ctx, i % 3 === 0 ? '#ffffff' : '#d4f0ff', Math.round(x), Math.round(y));
        if (i % 3 === 0) { PX(ctx, '#9ffcff', Math.round(x) - 1, Math.round(y)); PX(ctx, '#9ffcff', Math.round(x) + 1, Math.round(y)); }
      }
    }
  }
  /* brass arrow on the view edge toward a boss the camera has left behind */
  function drawFoePointer(ctx, cam, f) {
    var b = A.boss, x = b.x - cam.x, y = b.y - 24 - cam.y, s = safeInsets(f);
    if (A.phase !== 'play' || (x > -8 && x < f.w + 8 && y > -8 && y < f.h + 8)) return;
    var px = clamp(x, s.l, f.w - s.r), py = clamp(y, s.t, f.h - s.b), a = Math.atan2(y - py, x - px);
    for (var d = 0; d < 9; d++) for (var k = -d; k <= d; k += 1) {
      var qx = Math.round(px + Math.cos(a) * (8 - d) - Math.sin(a) * k * 0.8), qy = Math.round(py + Math.sin(a) * (8 - d) + Math.cos(a) * k * 0.8);
      R(ctx, Math.abs(k) === d || d === 8 ? OUT : BRASS, qx, qy, 2, 2);
    }
  }
  function drawWorld(ctx, cam, f) {
    var pal = BIOMES[A.biome] || BIOMES.plenty;
    ctx.drawImage(arenaBackground(A.biome), cam.x, cam.y, f.w, f.h, cam.x, cam.y, f.w, f.h);
    drawBanners(ctx);
    drawBiomeLife(ctx);
    drawFoam(ctx);
    drawFlames(ctx, pal);
    drawDecals(ctx);
    drawGhosts(ctx);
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
    /* raised walls sort by their back edge: a figure north of one is covered to the ankles only */
    A.floor.blocks.forEach(function (bk) {
      if (bk.kind === 'wall') ents.push({ y: AR.Y + bk.y + 1, fn: function () { ctx.drawImage(wallSprite(bk), AR.X + bk.x, AR.Y + bk.y - LIFT); } });
    });
    ents.push({ y: A.boss.y, fn: function () { drawBossSprite(ctx); } });
    ents.push({ y: A.hero.y, fn: function () { if (A.hero.down) drawDown(ctx, A.hero.x, A.hero.y, A.hero.revive); else drawHeroSprite(ctx); } });
    if (A.coop) Coop.allies().forEach(function (al) { ents.push({ y: al.y, fn: function () { drawAlly(ctx, al); } }); });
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
  function hudX(f) { return f.portrait ? 0 : f.mobile ? Math.round((f.vw - 480) / 2) : f.ox; }
  /* a fallen pirate: a brass ring to stand in, filling as the revive runs */
  function drawDown(ctx, x, y, prog) {
    ring(ctx, x, y - 2, 15, 13, '#d4a84f');
    R(ctx, OUT, x - 9, y - 8, 19, 8); R(ctx, '#b04a3c', x - 8, y - 7, 17, 6); R(ctx, '#efe3c6', x + 5, y - 7, 4, 6);
    if (prog > 0) { R(ctx, OUT, x - 11, y - 20, 22, 5); R(ctx, '#efe3c6', x - 10, y - 19, Math.min(20, prog * 10), 3); }
    text(ctx, 'DOWN', Math.round(x), Math.round(y - 32), { color: 'red', align: 'center', shadow: 'dark' });
  }
  function drawAlly(ctx, al) {
    if (al.down) { drawDown(ctx, al.x, al.y, 0); }
    else {
      var art = heroArt(), img = rimmed(art[al.roll ? 2 : 0]);
      footShadow(ctx, al.x, al.y + 1, 9, 3);
      if (al.face < 0) { ctx.save(); ctx.translate(Math.round(al.x) * 2, 0); ctx.scale(-1, 1); ctx.drawImage(img, Math.round(al.x - 16), Math.round(al.y - 36)); ctx.restore(); }
      else ctx.drawImage(img, Math.round(al.x - 16), Math.round(al.y - 36));
    }
    text(ctx, String(al.name).slice(0, 10), Math.round(al.x), Math.round(al.y - 46), { color: 'teal', align: 'center', shadow: 'dark' });
  }
  function foeTarget() { return window.Coop && A.coop ? Coop.target(A) : A.hero; }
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
    /* dodge pill: 10px inside around 7px type, sized from the measured label */
    var dl = ready ? 'DODGE' : 'WAIT', dw = window.Art && Art.textWidth ? Art.textWidth(dl, 1) : dl.length * 6 - 1;
    R(ctx, OUT, hr.player.x + 5, hr.player.y + 17, 41, 12); R(ctx, ready ? '#d4a84f' : '#2a2f33', hr.player.x + 6, hr.player.y + 18, 39, 10);
    R(ctx, ready ? '#f0d089' : '#3a444c', hr.player.x + 6, hr.player.y + 18, 39, 1);
    text(ctx, dl, hr.player.x + 6 + Math.floor((39 - dw) / 2), hr.player.y + 20, { color: ready ? 'ink' : 'steel', shadow: null });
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
    text(ctx, fit(barTitle(), 122, 1), hr.boss.x + 6, hr.boss.y + 5, { color: b.state === 'stagger' ? 'brass' : 'bone', shadow: 'dark' });
    /* concise phase pips: PHASE I / II / III */
    var pipW = [9, 13, 17], pipX = [0, 10, 24], pip0 = hr.boss.x + hr.boss.w - 45;
    if (!A.hunt) text(ctx, 'PHASE', pip0 - 3, hr.boss.y + 5, { color: 'steel', align: 'right', shadow: 'dark' });
    for (var pj = 0; pj < (A.hunt ? 0 : 3); pj++) {
      var pxq = pip0 + pipX[pj], pwq = pipW[pj], litp = b.phase >= pj + 1, curp = b.phase === pj + 1;
      R(ctx, OUT, pxq - 1, hr.boss.y + 3, pwq + 2, 11);
      R(ctx, curp ? (Math.floor(A.t * 8) % 2 ? '#ffd166' : '#f0d089') : litp ? '#8a6a22' : '#20262c', pxq, hr.boss.y + 4, pwq, 9);
      if (curp) R(ctx, '#fff6d8', pxq, hr.boss.y + 4, pwq, 1);
      text(ctx, ['I', 'II', 'III'][pj], pxq + Math.round(pwq / 2), hr.boss.y + 6, { color: curp ? 'ink' : litp ? 'bone' : 'steel', align: 'center', shadow: curp ? null : 'dark' });
    }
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
    if (b.state === 'stagger' || b.state === 'recover') {
      text(ctx, b.state === 'stagger' ? 'STAGGER!' : 'PUNISH!', bx + Math.round(bw / 2), by, { color: 'white', align: 'center', shadow: 'dark' });
    }
    /* elemental counter chip */
    panel(ctx, hr.counter.x, hr.counter.y, hr.counter.w, hr.counter.h, 'hud');
    R(ctx, PAL.brass, hr.counter.x + 2, hr.counter.y + 2, hr.counter.w - 4, 1);
    var tool = A.hunt ? 'CUTLASS' : A.variant === 'gilded' ? 'WATER' : A.variant === 'shadow' ? 'LANTERN' : 'HEAVY COMBO';
    var toolCol = A.hunt ? '#c5d0d8' : A.variant === 'gilded' ? '#9fd8e6' : A.variant === 'shadow' ? '#e8d4ff' : '#ff8a1c';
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
  /* Portrait HUD: 2x type on three opaque plates (boss / player / counter) so every label
     reads on a phone. Coordinates are absolute buffer units; hudRects() matches this layout. */
  function drawHudPortrait(ctx) {
    var h = A.hero, b = A.boss, g = A.gun;
    /* boss plate: title, phase, HP trough with phase notches, stagger and armor meters */
    panel(ctx, 8, 6, 464, 52, 'hud');
    R(ctx, PAL.brass, 10, 8, 460, 1);
    text(ctx, fit(barTitle(), 300, 2), 16, 11, { color: b.state === 'stagger' ? 'brass' : 'bone', scale: 2, shadow: 'dark' });
    text(ctx, A.hunt ? 'HUNT' : 'PHASE ' + ['I', 'II', 'III'][clamp(b.phase, 1, 3) - 1], 464, 11, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    var bx = 16, by = 28, bw = 448, bh = 10;
    R(ctx, OUT, bx - 1, by - 1, bw + 2, bh + 2); R(ctx, '#3a1418', bx, by, bw, bh);
    var fw = Math.round(bw * clamp(b.hp / b.maxHp, 0, 1));
    if (fw > 0) {
      R(ctx, '#b04a3c', bx, by, fw, bh); R(ctx, '#e0594a', bx, by, fw, 3); R(ctx, '#ffb0a0', bx, by, fw, 1);
      dith(ctx, '#8a2a2c', bx, by + 5, fw, 5, 5);
    }
    R(ctx, '#14100d', bx + Math.round(bw * 0.66), by, 2, bh); R(ctx, '#14100d', bx + Math.round(bw * 0.33), by, 2, bh);
    var sy = 42, sfw = Math.round(bw * clamp(b.stagger / 100, 0, 1));
    R(ctx, OUT, bx - 1, sy - 1, bw + 2, 7); R(ctx, '#2a2014', bx, sy, bw, 5);
    if (sfw > 0) { R(ctx, b.state === 'stagger' ? '#ffd166' : '#d4a84f', bx, sy, sfw, 5); R(ctx, '#fff6d8', bx, sy, sfw, 1); }
    if (b.armor > 0) {
      var aw = Math.round(bw * clamp(b.armor / Math.max(1, b.armorMax), 0, 1));
      R(ctx, OUT, bx - 1, sy + 6, bw + 2, 4); R(ctx, '#20262c', bx, sy + 6, bw, 2); R(ctx, '#9aa7b2', bx, sy + 6, aw, 2);
    }
    if (b.state === 'stagger' || b.state === 'recover') {
      text(ctx, b.state === 'stagger' ? 'STAGGER!' : 'PUNISH!', bx + Math.round(bw / 2), by + 1, { color: 'white', align: 'center', shadow: 'dark' });
    }
    /* player plate: hearts, dodge state, ammo pips and reload meter, all at 2x */
    panel(ctx, 8, 64, 262, 76, 'hud');
    R(ctx, PAL.brass, 10, 66, 258, 1);
    text(ctx, 'YOU', 16, 70, { color: 'brass', scale: 2, shadow: 'dark' });
    var ready = h.rollCd <= 0 && h.roll <= 0;
    text(ctx, ready ? 'DODGE READY' : 'DODGE WAIT', 262, 70, { color: ready ? 'brass' : 'steel', align: 'right', scale: 2, shadow: 'dark' });
    for (var i = 0; i < h.maxHp; i++) {
      var hx = 16 + i * 30, hy = 90, on = i < h.hp;
      R(ctx, OUT, hx - 2, hy - 2, 20, 18); R(ctx, on ? '#b04a3c' : '#2a1a18', hx, hy, 16, 14);
      if (on) { R(ctx, '#e0594a', hx, hy, 16, 4); R(ctx, '#ffc2b0', hx + 2, hy + 2, 4, 3); }
    }
    var step = Math.max(10, Math.min(16, Math.floor(136 / Math.max(1, g.maxAmmo))));
    var ax = 16, ay = 118;
    for (var a = 0; a < g.maxAmmo; a++) {
      var onA = a < g.ammo;
      R(ctx, OUT, ax + a * step - 1, ay - 1, 10, 16);
      R(ctx, onA ? '#d4a84f' : (h.reloading > 0 ? '#5f6b74' : '#2a2f33'), ax + a * step, ay, 8, 14);
      if (onA) R(ctx, '#fff6d8', ax + a * step, ay, 8, 2);
    }
    if (h.reloading > 0) {
      var rw = Math.round(100 * (1 - h.reloading / (g.reload + 0.15)));
      R(ctx, OUT, 150, ay + 3, 106, 9); R(ctx, '#2a2f33', 151, ay + 4, 104, 7);
      R(ctx, '#9aa7b2', 151, ay + 4, clamp(rw, 0, 104), 7);
    }
    /* counter plate: name, tool and window state */
    panel(ctx, 276, 64, 196, 76, 'hud');
    R(ctx, PAL.brass, 278, 66, 192, 1);
    var tool = A.hunt ? 'CUTLASS' : A.variant === 'gilded' ? 'WATER' : A.variant === 'shadow' ? 'LANTERN' : 'HEAVY COMBO';
    var toolCol = A.hunt ? '#c5d0d8' : A.variant === 'gilded' ? '#9fd8e6' : A.variant === 'shadow' ? '#e8d4ff' : '#ff8a1c';
    var cwin = (b.state === 'stagger' || b.state === 'recover' || (b.state === 'telegraph' && Math.hypot(b.x - h.x, b.y - h.y) < 80)) && h.counterCd <= 0;
    R(ctx, OUT, 446, 72, 18, 18); R(ctx, toolCol, 448, 74, 14, 14); R(ctx, '#ffffff', 450, 76, 4, 4); dith(ctx, '#14100d', 448, 82, 14, 5, 6);
    text(ctx, 'COUNTER', 284, 70, { color: 'steel', scale: 2, shadow: 'dark' });
    text(ctx, fit(tool, 150, 2), 284, 90, { color: cwin ? 'brass' : 'bone', scale: 2, shadow: 'dark' });
    if (cwin) text(ctx, 'WINDOW!', 284, 110, { color: 'brass', scale: 2, shadow: 'dark' });
    else if (A.variant === 'gilded' && b.armor > 0) text(ctx, 'ARMOR ' + b.armor, 284, 110, { color: 'steel', scale: 2, shadow: 'dark' });
    else text(ctx, 'READY', 284, 110, { color: 'steel', scale: 2, shadow: 'dark' });
  }
  /* One-line touch hint. Tap it once to dismiss; the choice is remembered. */
  var HINT_KEY = 'kl_arena_hint';
  var hintOff = false;
  try { hintOff = window.localStorage.getItem(HINT_KEY) === '1'; } catch (e) { }
  function hintRect() {
    var f = frameOf();
    if (hintOff || !f.portrait) return null;
    return { x: 16, y: f.oy + f.h + 4, w: 448, h: PT.hintH };
  }
  function dismissHint() {
    hintOff = true; sfx('ui');
    try { window.localStorage.setItem(HINT_KEY, '1'); } catch (e) { }
  }
  function drawHint(ctx) {
    var r = hintRect(); if (!r) return;
    var y = r.y + 14, h = 28;
    R(ctx, OUT, r.x, y, r.w, h); R(ctx, '#1c2226', r.x + 1, y + 1, r.w - 2, h - 2); R(ctx, PAL.brass, r.x + 2, y + 2, r.w - 4, 1);
    text(ctx, fit('HOLD FIRE, DRAG TO AIM', r.w - 48, 2), r.x + 10, y + 7, { color: 'bone', scale: 2, shadow: 'dark' });
    text(ctx, 'X', r.x + r.w - 20, y + 7, { color: 'brass', scale: 2, shadow: 'dark' });
  }
  /* Round buttons are baked once: 1px ink outline, 4-tone dithered ramp. */
  var BTN = {};
  var TONES = {
    fire: ['#4a1410', '#8a2a2c', '#b04a3c', '#e0594a'], roll: ['#2e363c', '#5f6b74', '#9aa7b2', '#c5d0d8'],
    slash: ['#4a3410', '#8a6a22', '#d4a84f', '#f0d089'], stick: ['#1c2226', '#343e45', '#5f6b74', '#9aa7b2']
  };
  function buttonSprite(kind, r, down) {
    var key = kind + r + (down ? 'd' : '');
    if (BTN[key]) return BTN[key];
    var t = TONES[kind], c = cv(r * 2 + 1, r * 2 + 1), g = gc(c);
    disc(g, r, r, r, OUT);
    disc(g, r, r, r - 1, down ? t[0] : t[1]);
    disc(g, r, r, r - 5, down ? t[1] : t[2]);
    dithDisc(g, down ? t[2] : t[3], r - (r >> 2), r - (r >> 2), r >> 1, 6);
    dithEllipse(g, down ? t[0] : t[1], r, r + (r >> 1), r - 10, r >> 2, 6);
    return (BTN[key] = c);
  }
  function button(ctx, kind, c, down) { ctx.drawImage(buttonSprite(kind, c.r, down), c.cx - c.r, c.cy - c.r); }
  /* clockwise meter from 12 o'clock, drawn as ink-backed pixel ticks around a button */
  function arc(ctx, cx, cy, r, frac, col, segs) {
    var n = segs || 40;
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + (i + 0.5) / n * Math.PI * 2;
      var x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      R(ctx, OUT, x - 3, y - 3, 6, 6);
      R(ctx, (i + 0.5) / n <= frac ? col : '#2a2f33', x - 2, y - 2, 4, 4);
    }
  }
  function drawControls(ctx, ct) {
    if (!ct.mobile) return;
    var h = A.hero, g = A.gun, st = A.stick, z = ct.stick;
    var sc = ct.portrait ? 2 : 1;
    function label(c, s, dy, col) { text(ctx, s, c.cx, c.cy + dy, { color: col || 'bone', align: 'center', scale: sc, shadow: 'dark' }); }
    /* floating stick: base sits where the thumb landed, dashed inner ring marks the deadzone */
    var bx = st.active ? st.ox : z.cx, by = st.active ? st.oy : z.cy;
    ring(ctx, bx, by, z.r + 1, z.r - 2, OUT); ring(ctx, bx, by, z.r, z.r - 1, st.active ? PAL.brass : PAL.steelDk);
    var dz = Math.round(z.r * DEADZONE);
    for (var i = 0; i < 16; i += 2) { var a = i / 16 * Math.PI * 2; R(ctx, PAL.steelDk, Math.round(bx + Math.cos(a) * dz) - 1, Math.round(by + Math.sin(a) * dz) - 1, 2, 2); }
    var kr = Math.round(z.r * 0.38);
    button(ctx, 'stick', { cx: Math.round(bx + st.dx * (z.r - kr * 0.5)), cy: Math.round(by + st.dy * (z.r - kr * 0.5)), r: kr }, st.active);
    var fr = ct.fire;
    button(ctx, 'fire', fr, A.fireHeld);
    if (h.reloading > 0) arc(ctx, fr.cx, fr.cy, fr.r - 5, clamp(1 - h.reloading / (g.reload + 0.15), 0, 1), '#efe3c6');
    else arc(ctx, fr.cx, fr.cy, fr.r - 5, g.ammo / Math.max(1, g.maxAmmo), '#d4a84f', g.maxAmmo * Math.max(1, Math.floor(40 / g.maxAmmo)));
    label(fr, h.reloading > 0 ? 'LOAD' : 'FIRE', -7 * sc);
    label(fr, g.ammo + '/' + g.maxAmmo, 2 * sc, 'brassLt');
    var rl = ct.roll;
    button(ctx, 'roll', rl, h.roll > 0);
    if (h.rollCd > 0) arc(ctx, rl.cx, rl.cy, rl.r - 5, 1 - h.rollCd / ROLL_CD, '#efe3c6', 28);
    label(rl, 'ROLL', -4 * sc, h.rollCd > 0 ? 'steel' : 'bone');
    var sl = ct.slash, b = A.boss;
    var counter = h.counterCd <= 0 && (b.state === 'stagger' || b.state === 'recover' || b.state === 'telegraph' || b.state === 'charge');
    button(ctx, 'slash', sl, h.slash > 0);
    if (counter) { var on = Math.floor(A.t * 10) % 2; ring(ctx, sl.cx, sl.cy, sl.r + 4, sl.r + 2, on ? '#ffd166' : '#fff6d8'); }
    label(sl, counter ? 'CNTR' : 'SLASH', -4 * sc, counter ? 'white' : 'bone');
    if (A.aim.on) {
      for (var d = 18; d <= 66; d += 8) { var fr2 = frameOf(), cam = viewOrigin(), px = Math.round(h.x + Math.cos(A.aim.ang) * d - cam.x + fr2.ox), py = Math.round(h.y - 14 + Math.sin(A.aim.ang) * d - cam.y + fr2.oy); if (px < fr2.ox + 2 || px > fr2.ox + fr2.w - 2 || py < fr2.oy + 2 || py > fr2.oy + fr2.h - 2) continue; R(ctx, OUT, px - 2, py - 2, 4, 4); R(ctx, '#efe3c6', px - 1, py - 1, 2, 2); }
    }
  }

  /* ---------------------------------------------------------------- result overlay, main draw, layout audit, API */
  var DECK = { key: '', c: null };
  function drawDeck(ctx, f) {
    var key = f.vw + 'x' + f.vh + ':' + f.w + ':' + f.h + ':' + f.ox + ':' + f.oy + ':' + (f.portrait ? 1 : 0);
    if (DECK.key !== key) { DECK.c = cv(f.vw, f.vh); paintDeck(gc(DECK.c), f); DECK.key = key; }
    ctx.drawImage(DECK.c, 0, 0);
  }
  function paintDeck(ctx, f) {
    R(ctx, '#0b0e11', 0, 0, f.vw, f.vh);
    dith(ctx, '#151b20', 0, 0, f.vw, f.vh, 5);
    if (f.portrait) {
      /* full-buffer carved plank deck + brass bezel around the centred 480x320 mode */
      R(ctx, OUT, 0, 0, f.vw, 3); R(ctx, PAL.brassDk, 0, 2, f.vw, 1);
      var y0 = 0;
      for (var y = y0 + 4; y < f.vh; y += 26) {
        R(ctx, '#15100c', 0, y, f.vw, 24); dith(ctx, '#241a12', 0, y, f.vw, 24, 4); R(ctx, '#2c2118', 0, y + 24, f.vw, 1);
        R(ctx, '#3a2c1e', 0, y + 23, f.vw, 1);
        for (var x = ((y / 26) & 1) ? 30 : 0; x < f.vw; x += 96) {
          R(ctx, '#1c1410', x, y, 1, 24); R(ctx, '#3a2a1a', x + 1, y + 2, 1, 20);
          PX(ctx, PAL.brassDk, x + 5, y + 4); PX(ctx, PAL.brassDk, x + 5, y + 20);
        }
      }
      [[14, f.oy - 6, 1, 1], [f.vw - 26, f.oy - 6, -1, 1], [14, f.oy + f.h - 6, 1, -1], [f.vw - 26, f.oy + f.h - 6, -1, -1]].forEach(function (b2) {
        for (var l = 0; l < 22; l++) {
          var bx3 = b2[0] + (b2[2] > 0 ? l : 21 - l), by3 = b2[1] + (b2[3] > 0 ? 0 : 21);
          R(ctx, b2[3] > 0 ? OUT : BRASS, bx3, by3, 1, b2[3] > 0 ? 2 : 1); R(ctx, b2[3] > 0 ? BRASS : OUT, bx3, by3 + 1, 1, 2);
          var vy4 = b2[1] + (b2[3] > 0 ? l : 21 - l), vx4 = b2[0] + (b2[2] > 0 ? 0 : 21);
          R(ctx, b2[2] > 0 ? OUT : BRASS, vx4, vy4, b2[2] > 0 ? 2 : 1, 1); R(ctx, b2[2] > 0 ? BRASS : OUT, vx4 + 1, vy4, 2, 1);
        }
        R(ctx, OUT, b2[2] > 0 ? b2[0] : b2[0] + 18, b2[3] > 0 ? b2[1] : b2[1] + 18, 4, 4);
        R(ctx, '#fff6d8', b2[2] > 0 ? b2[0] + 1 : b2[0] + 19, b2[3] > 0 ? b2[1] + 1 : b2[1] + 19, 2, 2);
      });
    } else if (f.ox > 0) {
      R(ctx, '#15100c', 0, 0, f.ox, f.vh); dith(ctx, '#241a12', 0, 0, Math.max(0, f.ox - 4), f.vh, 4);
      for (var ly = 0; ly < f.vh; ly += 26) R(ctx, '#1c1410', 0, ly, Math.max(0, f.ox - 4), 1);
      R(ctx, OUT, f.ox - 3, 0, 3, f.vh); R(ctx, PAL.brassDk, f.ox - 2, 0, 1, f.vh);
    }
    if (!f.portrait && f.oy > 0) {
      /* HUD header: one plank beam over the view, closed by a brass rail */
      R(ctx, '#15100c', f.ox, 0, f.w, f.oy); dith(ctx, '#241a12', f.ox, 0, f.w, f.oy - 3, 4);
      R(ctx, PAL.brassDk, f.ox, f.oy - 3, f.w, 1);
    }
    var rx = f.ox + f.w;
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
    var cxx = Math.round((vw - cw) / 2), ch = f.portrait ? 290 : f.mobile ? 224 : 208;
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
    if (win) { text(ctx, A.hunt ? A.hunt.prize || '+1 MEAT' : '+' + (A.paid || A.reward) + ' GOLD', mid, y, { color: 'brass', align: 'center', scale: f.mobile ? 2 : 1, shadow: 'dark' }); y += lh + (f.mobile ? 6 : 4); }
    else { text(ctx, fit(A.msg || 'THE CAPTAIN KEEPS THE DECK.', cw - 56, 1), mid, y, { color: 'bone', align: 'center', shadow: 'dark' }); y += lh; }
    R(ctx, OUT, cxx + 34, y - 4, cw - 68, 2); R(ctx, PAL.brassDk, cxx + 38, y - 3, cw - 76, 1); y += 8;
    /* stats pills: KEGS / COUNTERS / PARRIES on their own pill row */
    var pills = [['KEGS', A.stats.kegs], ['COUNTERS', A.stats.counters], ['PARRIES', A.stats.parries]];
    var pillGap = 6, pillH = f.portrait ? 24 : 18, rowW = cw - 56, pillW = Math.floor((rowW - pillGap * 2) / 3), pillY = y;
    for (var pl = 0; pl < 3; pl++) {
      var pxx = cxx + 28 + pl * (pillW + pillGap);
      R(ctx, OUT, pxx, pillY, pillW, pillH);
      R(ctx, '#20262c', pxx + 1, pillY + 1, pillW - 2, pillH - 2);
      dith(ctx, '#2e363c', pxx + 1, pillY + 1, pillW - 2, Math.round(pillH * 0.45), 5);
      R(ctx, PAL.brass, pxx + 1, pillY + 1, pillW - 2, 1);
      R(ctx, OUT, pxx + 2, pillY + pillH - 3, pillW - 4, 2);
      PX(ctx, '#fff6d8', pxx + 3, pillY + 3); PX(ctx, '#fff6d8', pxx + pillW - 4, pillY + 3);
      text(ctx, pills[pl][0] + ' ' + pills[pl][1], pxx + Math.round(pillW / 2), pillY + Math.round((pillH - 7) / 2), { color: 'bone', align: 'center', shadow: 'dark' });
    }
    y += pillH + 8;
    text(ctx, fit(win && A.hunt ? 'CHECK YOUR PROVISIONS.' : win ? (A.loot > 0 ? 'LOOT: ' + A.loot + 'G TO YOUR HOLD' : 'LOOT HANDED TO YOUR HOLD') : 'THE DECK FALLS SILENT.', cw - 56, 1), mid, y, { color: win ? 'bone' : 'steel', align: 'center', shadow: 'dark' });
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
    var cam = viewOrigin();
    ctx.save();
    ctx.beginPath(); ctx.rect(f.ox, f.oy, f.w, f.h); ctx.clip();
    ctx.translate(f.ox - cam.x, f.oy - cam.y);
    try { drawWorld(ctx, cam, f); } catch (e) { ctx.restore(); throw e; }
    ctx.translate(cam.x, cam.y);
    drawFoePointer(ctx, cam, f);
    if (A.flash > 0) {
      var fw = A.flash > 0.1 ? 3 : 1;
      R(ctx, '#efe3c6', 0, 0, f.w, fw); R(ctx, '#efe3c6', 0, f.h - fw, f.w, fw); R(ctx, '#efe3c6', 0, 0, fw, f.h); R(ctx, '#efe3c6', f.w - fw, 0, fw, f.h);
    }
    if (A.phase === 'in' || A.phase === 'out') {
      var p = clamp(A.wipe, 0, 1), k = Math.round(p * 12) / 12, edge = f.ox + Math.round(f.w * k);
      if (k < 1) { R(ctx, '#0b0e11', A.wipeIn ? edge : f.ox, f.oy, A.wipeIn ? f.ox + f.w - edge : edge - f.ox, f.h); R(ctx, PAL.brass, A.wipeIn ? edge : edge - 2, f.oy, 2, f.h); }
    }
    ctx.restore();
    R(ctx, OUT, f.ox - 2, f.oy - 2, f.w + 4, 2); R(ctx, OUT, f.ox - 2, f.oy + f.h, f.w + 4, 2); R(ctx, OUT, f.ox - 2, f.oy, 2, f.h); R(ctx, OUT, f.ox + f.w, f.oy, 2, f.h);
    if (f.portrait) { drawHudPortrait(ctx); drawHint(ctx); }
    else drawHud(ctx, hudX(f), 0);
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
        var hr = hintRect(); if (hr) out.push({ x: hr.x, y: hr.y, w: hr.w, h: hr.h, act: 'hint' });
      } else out.push({ x: f.ox, y: f.oy, w: 480, h: 320, act: 'scene' });
    }
    return out;
  }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function layoutAudit() {
    var f = frameOf(), hr = hudRects(), ct = controlsOf(), errs = [], list = [], ctrl = [];
    var keys = ['player', 'boss', 'counter'], i, j;
    var si = safeInsets(f);
    var view = { k: 'view', x: f.ox, y: f.oy, w: f.w, h: f.h };
    var safe = { k: 'safe', x: f.ox + si.l, y: f.oy + si.t, w: f.w - si.l - si.r, h: f.h - si.t - si.b };
    /* portrait HUD plates are placed in absolute buffer units (not mode-local) */
    var hox = hudX(f), hoy = 0;
    for (i = 0; i < keys.length; i++) {
      var r = { k: keys[i], x: hr[keys[i]].x + hox, y: hr[keys[i]].y + hoy, w: hr[keys[i]].w, h: hr[keys[i]].h };
      list.push(r);
      if (r.x < 0 || r.x + r.w > f.vw || r.y < 0 || r.y + r.h > f.vh) errs.push(keys[i] + ' outside buffer');
      if (overlap(r, safe)) errs.push(keys[i] + ' overlaps the camera safe area');
      /* 2px is the plate's own outline, drawn outside its rect */
      if (f.mobile && !f.portrait && r.y + r.h + 2 > f.oy) errs.push(keys[i] + ' overlaps the camera view');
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
        if (overlap(cr, safe)) errs.push(names[i] + ' overlaps the camera safe area');
        if (overlap(cr, view)) errs.push(names[i] + ' overlaps the camera view');
        var vs = vp.safe || {};
        if (!f.portrait && names[i] !== 'stick' && (cr.x < (vs.left || 0) || cr.x + cr.w > f.vw - (vs.right || 0) || cr.y + cr.h > f.vh - (vs.bottom || 0))) errs.push(names[i] + ' inside the safe-area inset');
        var pw = cr.w * sx, ph = cr.h * sy;
        if (pw < 43.9 || ph < 43.9) errs.push(names[i] + ' under 44 CSS px: ' + pw.toFixed(1) + 'x' + ph.toFixed(1));
      }
      var hint = hintRect();
      if (hint) for (i = 0; i < ctrl.length; i++) if (overlap(ctrl[i], hint)) errs.push(ctrl[i].k + ' overlaps the hint');
      for (i = 0; i < ctrl.length; i++) for (j = i + 1; j < ctrl.length; j++) if (overlap(ctrl[i], ctrl[j])) errs.push('controls overlap ' + ctrl[i].k + '/' + ctrl[j].k);
    }
    return { errors: errs, ok: errs.length === 0, hud: list, controls: ctrl, floor: { x: AR.X, y: AR.Y, w: AR.W, h: AR.H }, frame: view, safe: safe, world: { w: worldW(), h: worldH() }, view: { vw: f.vw, vh: f.vh, mobile: f.mobile, portrait: f.portrait } };
  }
  function info() {
    if (!A) return { active: false };
    var b = A.boss, h = A.hero;
    return {
      active: !!A.active, floorId: A.floorId, cam: A.active ? viewOrigin() : null, phase: A.phase, t: +A.t.toFixed(2), biome: A.biome, variant: A.variant, region: A.region, title: barTitle(),
      hazList: A.haz.map(function (z) { return z.type; }), scorch: A.decals.filter(function (dd) { return dd.type === 'scorch'; }).length, decals: A.decals.length,
      fallingKegs: A.props.filter(function (p) { return p.alive && p.type === 'keg' && p.fall > 0; }).length, ghosts: A.ghosts.length,
      boss: { name: b.name, hp: b.hp, maxHp: b.maxHp, phase: b.phase, state: b.state, stun: +b.stun.toFixed(2), stag: Math.round(b.stagger), armor: b.armor, armorMax: b.armorMax, weak: +b.weakT.toFixed(2), core: !!b.core, orbs: b.orbs ? b.orbs.length : 0, x: Math.round(b.x), y: Math.round(b.y) },
      hero: { hp: h.hp, maxHp: h.maxHp, x: Math.round(h.x), y: Math.round(h.y), roll: +h.roll.toFixed(3), rollCd: +h.rollCd.toFixed(3), iframe: +h.iframe.toFixed(3), inv: +h.inv.toFixed(2), moving: !!h.moving, ammo: A.gun.ammo, reloading: +h.reloading.toFixed(2), gunCd: +h.gunCd.toFixed(3), muzzle: +h.muzzle.toFixed(2), slash: +h.slash.toFixed(2), slashCd: +h.slashCd.toFixed(2) },
      gun: { base: A.gun.base, name: A.gun.name, pellets: A.gun.pellets, dmg: A.gun.dmg, cd: A.gun.cd, spread: A.gun.spread, ammo: A.gun.ammo, maxAmmo: A.gun.maxAmmo },
      telegraphs: A.tele.map(function (tl) { return { kind: tl.kind, t: +tl.t.toFixed(2), dur: tl.dur, live: +Math.max(0, tl.dur - tl.t).toFixed(2), mode: tl.mode || '', mag: !!tl.mag }; }),
      bullets: A.bullets.length,
      enemyBullets: A.bullets.filter(function (x) { return !x.friendly; }).length,
      friendlyBullets: A.bullets.filter(function (x) { return x.friendly; }).length,
      hazards: A.haz.length, blasts: A.blasts.length,
      props: A.props.map(function (p) { return { type: p.type, x: p.x, y: p.y, alive: p.alive, hp: p.hp, cracked: !!p.cracked, absorbed: p.absorbed, fuse: +p.fuse.toFixed(2), fall: +(p.fall || 0).toFixed(2) }; }),
      kegs: A.props.filter(function (p) { return p.type === 'keg' && p.alive && !(p.fall > 0); }).length,
      perf: { steps: A.perf.steps, dropped: A.perf.dropped }, aim: A.aim.on ? +A.aim.ang.toFixed(2) : null,
      pickups: A.pickups.length, loot: A.loot, stop: A.stop, shake: A.shake, stats: A.stats, paid: A.paid, reward: A.reward, hit: A.hit, msg: A.msg,
      result: (A.phase === 'done' || A.phase === 'out') ? { win: !!A.hit, paid: A.paid, loot: A.loot, stats: A.stats } : null,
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
    coop: { damage: damageBoss, phase: enterPhase, win: victory, lose: defeat, hurt: hurtHero },
    open: open, close: close, update: update, draw: draw, aims: aims, info: info,
    releaseInput: releaseInput, tap: tap, pressA: pressA, pressB: pressB, pressSlash: pressSlash, leave: leave, dismiss: dismiss,
    state: function () { return A; }, active: function () { return !!(A && A.active); },
    bufToScene: bufToScene, bufToFloor: bufToFloor, layoutAudit: layoutAudit, hudRects: hudRects, controlsOf: controlsOf, frameOf: frameOf,
    arenaInfo: info, arenaHit: arenaHit, arenaKeg: arenaKeg, arenaShot: arenaShot, arenaStagger: arenaStagger, arenaSetGun: arenaSetGun, arenaRoll: arenaRoll, arenaSlash: arenaSlash, arenaBullet: arenaBullet,
    GUNS: GUNS, BIOMES: BIOMES, ARENA: AR,
    worldCanvas: function () { return A ? arenaBackground(A.biome) : null; },
    standable: function (x, y) { return !!(A && onFloor(x, y, [10, 18, 8])); }
  };
})();
