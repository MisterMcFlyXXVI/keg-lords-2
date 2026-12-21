/* Keg Lords - Enter the Gungeon-style procedural island room crawler (js/dungeon.js).
   Island quests run through crisp top-down combat rooms scaled by island tier:
     Tier 1 small cays: 1-2 rooms. Tier 2 medium islands: 4-6 rooms + loot alcove.
     Tier 3 strongholds: 8-10 rooms, locked grates, hazards, campfire shrine, Vault at max graph depth.
   All gameplay renders into an internal 480x320 GBA buffer (imageSmoothingEnabled=false,
   1 px #14100d outlines, 4-tone Bayer-dithered ramps, 1-2 px contact shadows, textured tiles).
   The expedition runs as Extras mode 'dungeon' and exits back to G.state='play'. */
(function () {
  'use strict';

  var W = 480, H = 320, OUT = '#14100d';
  var BRASS = '#d4a84f', BRASS_D = '#8a6a22', BRASS_L = '#f0d089';
  var BONE = '#efe3c6', BONE_D = '#b9ad94', STEEL = '#9aa7B2', STEEL_D = '#5f6b74', STEEL_L = '#c5d0d8';
  var PARCH = '#d9c18a', PARCH_D = '#b99a64', PARCH_L = '#efe0b4';
  var IN_X0 = 16, IN_Y0 = 32, IN_X1 = 464, IN_Y1 = 304;      /* interior floor rect of a room */
  var MINIMAP = { x: 398, y: 4, w: 76, h: 72 };
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var DIRS = {
    N: { dx: 0, dy: -1, opp: 'S' }, E: { dx: 1, dy: 0, opp: 'W' },
    S: { dx: 0, dy: 1, opp: 'N' }, W: { dx: -1, dy: 0, opp: 'E' }
  };
  var DIR_LIST = ['N', 'E', 'S', 'W'];
  var ARRIVE = { N: [240, 56], S: [240, 280], W: [40, 176], E: [440, 176] };
  var KEYDIR = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  /* ------------------------------------------------------------ pixel kit */
  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    return c;
  }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) {
    if (!col || w <= 0 || h <= 0) return;
    g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function hexv(s) { return parseInt(s.slice(1), 16); }
  function mix(a, b, t) {
    var A = hexv(a), B = hexv(b);
    var r = Math.round(((A >> 16) & 255) + (((B >> 16) & 255) - ((A >> 16) & 255)) * t);
    var gg = Math.round(((A >> 8) & 255) + (((B >> 8) & 255) - ((A >> 8) & 255)) * t);
    var bl = Math.round((A & 255) + ((B & 255) - (A & 255)) * t);
    return '#' + ((1 << 24) + (r << 16) + (gg << 8) + bl).toString(16).slice(1);
  }
  /* 4-tone ramp: shadow -> base -> midtone -> specular */
  function ramp(base) {
    return { d: mix(base, '#1a120c', 0.55), b: base, m: mix(base, '#fff2cc', 0.28), h: mix(base, '#ffffff', 0.65) };
  }
  function dith(g, col, x, y, w, h, lvl) {
    g.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    var lv = lvl === undefined ? 8 : lvl;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (BAYER[(y + j) & 3][(x + i) & 3] < lv) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    th = th || 1;
    for (;;) {
      R(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function disc(g, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) {
      var t = r * r - y * y; if (t < 0) continue;
      var w = Math.sqrt(t);
      R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function ring(g, cx, cy, rOut, rIn, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -rOut; y <= rOut; y++) {
      var t = rOut * rOut - y * y; if (t < 0) continue;
      var w = Math.sqrt(t), ti = rIn * rIn - y * y, wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        R(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1);
        R(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1);
      } else R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function dithDisc(g, col, cx, cy, r, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      if (BAYER[(cy + y) & 3][(cx + x) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  /* 1 px #14100d outline around any drawn sprite */
  function outlined(w, h, fn) {
    var inner = cv(w, h); fn(gc(inner), w, h);
    var sil = cv(w, h), s = gc(sil);
    s.drawImage(inner, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = OUT; s.fillRect(0, 0, w, h);
    var out = cv(w, h), o = gc(out);
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (var i = 0; i < d.length; i++) o.drawImage(sil, d[i][0], d[i][1]);
    o.drawImage(inner, 0, 0);
    return out;
  }
  function tileCanvas(fn) { var c = cv(16, 16); fn(gc(c)); return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function hashStr(s) {
    var h = 2166136261 >>> 0; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

  function sfx(n) { try { if (window.Chiptune && Chiptune.sfx) Chiptune.sfx(n); } catch (e) { } }
  function text(ctx, s, x, y, o) { if (window.Art && Art.text) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art && Art.panel) Art.panel(ctx, x, y, w, h, k || 'hud'); }
  function toast(t, c) { try { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); } catch (e) { } }

  /* ------------------------------------------------------------ biome palettes */
  var BIOMES = {
    plenty: {
      name: 'SHORES OF PLENTY', backdrop: '#26352f',
      floor: ['#d9c89b', '#d2c091', '#c9b685', '#d6c596'], seam: '#a08c60', floorHi: '#efe2ba', floorDk: '#8a774f',
      wallCap: '#8f7a52', wallCapHi: '#c2ab7c', wallCapDk: '#5f4e33',
      wallFace: '#b8a273', wallFaceHi: '#d8c79a', wallFaceDk: '#7d6a44', trim: '#6f9a4a', trimHi: '#94bf62',
      pillar: ramp('#c7b385'), hazard: { kind: 'water', deep: '#1f6a78', base: '#2f96a2', hi: '#7fe0d8', glow: '#b8f4ec', rim: '#8a774f' },
      wood: '#8a5a30', woodHi: '#c8935a', woodDk: '#4a2c14',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#6f9a4a', '#94bf62', '#4d7336'], decal: '#b09a6a',
      flame: ['#ff7a1c', '#ffd166', '#fff2b0']
    },
    ancient: {
      name: 'THE ANCIENT ISLES', backdrop: '#1c2822',
      floor: ['#8f9a78', '#879270', '#7e8a68', '#96a27f'], seam: '#586347', floorHi: '#bcc8a0', floorDk: '#4c573c',
      wallCap: '#4f5e3e', wallCapHi: '#8a9a6c', wallCapDk: '#2f3a26',
      wallFace: '#78855f', wallFaceHi: '#a5b184', wallFaceDk: '#4a5538', trim: '#c9973a', trimHi: '#f0c86a',
      pillar: ramp('#8a9878'), hazard: { kind: 'lagoon', deep: '#1e4f5a', base: '#2f7f86', hi: '#7fd0c4', glow: '#c8f0e0', rim: '#4a5538' },
      wood: '#7a5228', woodHi: '#b58448', woodDk: '#3e2812',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#4f8a3a', '#7ab85a', '#365f2a'], decal: '#6c7858',
      flame: ['#ff8a1c', '#ffc04a', '#ffe9a0']
    },
    roar: {
      name: "THE DEVIL'S ROAR", backdrop: '#1c0f0e',
      floor: ['#3a2f2c', '#332926', '#2c2321', '#413531'], seam: '#1a1412', floorHi: '#5a4a44', floorDk: '#1b1513',
      wallCap: '#241c1a', wallCapHi: '#4a3a36', wallCapDk: '#120d0c',
      wallFace: '#3b2e2a', wallFaceHi: '#5c4842', wallFaceDk: '#1e1715', trim: '#ff6a1c', trimHi: '#ffb347',
      pillar: ramp('#3a3148'), hazard: { kind: 'magma', deep: '#3a1208', base: '#c2451a', hi: '#ff8a1c', glow: '#ffe066', rim: '#241c1a' },
      wood: '#4a3428', woodHi: '#7a5a44', woodDk: '#22160f',
      metal: '#6a6468', metalHi: '#a39aa0', metalDk: '#3a3438', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#5a1010', b: '#a02020', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#c2451a', '#ff8a1c', '#7a2a14'], decal: '#5a4a44',
      flame: ['#ff5a1a', '#ffb347', '#fff2b0']
    },
    frost: {
      name: 'THE FROZEN FRONTIER', backdrop: '#101c26',
      floor: ['#eef6fa', '#e4f0f6', '#d8e8f0', '#f4fbff'], seam: '#8ea6b8', floorHi: '#ffffff', floorDk: '#b8cddb',
      wallCap: '#2f3d4a', wallCapHi: '#6a8496', wallCapDk: '#1a242e',
      wallFace: '#44586a', wallFaceHi: '#7694a8', wallFaceDk: '#283642', trim: '#8ecae6', trimHi: '#d6f2ff',
      pillar: ramp('#7c98ac'), hazard: { kind: 'ice', deep: '#162a3a', base: '#2f5f7a', hi: '#8ecae6', glow: '#d6f2ff', rim: '#44586a' },
      wood: '#6a7a86', woodHi: '#a9bcc8', woodDk: '#39454e',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#cfe4ee', '#eef6fa', '#8ecae6'], decal: '#a9c2d4',
      flame: ['#4fd8e6', '#9ffcff', '#e8ffff']
    }
  };

  /* ------------------------------------------------------------ biome tile pack */
  function bakeFloor(p, v) {
    return tileCanvas(function (g) {
      R(g, p.floor[v % p.floor.length], 0, 0, 16, 16);
      R(g, p.seam, 0, 15, 16, 1); R(g, p.seam, 15, 0, 1, 16);
      dith(g, p.seam, 0, 13, 16, 2, 4); dith(g, p.floorDk, 0, 15, 16, 1, 8);
      R(g, p.floorHi, 1, 0, 14, 1); dith(g, p.floorHi, 0, 1, 1, 14, 6);
      if (v === 0) { R(g, p.seam, 0, 0, 2, 2); PX(g, p.floorHi, 3, 1); PX(g, p.floorDk, 9, 8); }
      else if (v === 1) { line(g, 4, 3, 7, 6, p.floorDk, 1); line(g, 7, 6, 8, 10, p.floorDk, 1); PX(g, p.floorHi, 3, 4); PX(g, p.floorHi, 9, 11); PX(g, p.floorDk, 12, 5); PX(g, p.floorDk, 2, 12); }
      else if (v === 2) { dith(g, p.moss[0], 2, 8, 8, 5, 8); PX(g, p.moss[1], 3, 9); PX(g, p.moss[1], 6, 10); PX(g, p.moss[2], 5, 12); PX(g, p.moss[1], 8, 11); PX(g, p.floorHi, 11, 4); PX(g, p.floorDk, 4, 4); }
      else { R(g, p.floorHi, 3, 4, 3, 1); PX(g, p.floorDk, 4, 5); R(g, p.floorDk, 9, 10, 3, 1); PX(g, p.floorHi, 10, 9); PX(g, p.decal, 12, 3); PX(g, p.decal, 2, 12); }
    });
  }
  function bakeWallCap(p) {
    return tileCanvas(function (g) {
      R(g, p.wallCapDk, 0, 0, 16, 16);
      R(g, OUT, 0, 0, 16, 2); R(g, p.wallCapHi, 0, 2, 16, 1);
      for (var r = 0; r < 2; r++) {
        var y = 3 + r * 6, off = (r & 1) ? -4 : 0;
        for (var x = 0; x < 16; x += 8) {
          var bx = x + off;
          R(g, p.wallCap, bx, y, 7, 5); R(g, p.wallCapHi, bx + 1, y, 5, 1); R(g, p.wallCapDk, bx + 1, y + 4, 6, 1); R(g, OUT, bx + 7, y, 1, 5);
        }
        R(g, OUT, 0, y + 5, 16, 1);
      }
      dith(g, p.wallCapDk, 0, 12, 16, 3, 6); R(g, p.wallCapHi, 0, 11, 16, 1); R(g, OUT, 0, 15, 16, 1);
    });
  }
  function bakeWallFace(p) {
    return tileCanvas(function (g) {
      R(g, p.wallFace, 0, 0, 16, 16);
      for (var r = 0; r < 2; r++) {
        var y = r * 6, off = (r & 1) ? -4 : 0;
        for (var x = 0; x < 16; x += 8) {
          var bx = x + off;
          R(g, p.wallFace, bx, y, 8, 6); R(g, p.wallFaceHi, bx + 1, y, 6, 1); R(g, p.wallFaceDk, bx + 1, y + 4, 6, 2); R(g, OUT, bx + 7, y, 1, 6);
          if (((x / 8) + r) % 2 === 0) PX(g, p.wallFaceDk, bx + 3, y + 2);
        }
        R(g, OUT, 0, y + 5, 16, 1);
      }
      R(g, p.wallFaceDk, 0, 12, 16, 4); R(g, p.trim, 0, 12, 16, 1); R(g, p.trimHi, 0, 13, 16, 1);
      for (var t = 2; t < 16; t += 4) PX(g, p.wallFaceDk, t, 13);
      R(g, OUT, 0, 14, 16, 2);
    });
  }
  function bakeWallSide(p) {
    return tileCanvas(function (g) {
      R(g, p.wallFaceDk, 0, 0, 16, 16);
      for (var r = 0; r < 4; r++) {
        var y = r * 4, off = (r & 1) ? -4 : 0;
        for (var x = 0; x < 16; x += 8) {
          var bx = x + off;
          R(g, p.wallFace, bx, y, 7, 3); R(g, p.wallFaceHi, bx + 1, y, 4, 1); R(g, OUT, bx + 7, y, 1, 4);
        }
      }
      R(g, p.wallFaceDk, 0, 0, 2, 16); R(g, p.wallFaceHi, 0, 0, 16, 1); R(g, OUT, 15, 0, 1, 16); dith(g, p.wallFaceDk, 2, 0, 3, 16, 5);
    });
  }
  function bakeWallBottom(p) {
    return tileCanvas(function (g) {
      R(g, p.wallCapDk, 0, 0, 16, 16);
      R(g, p.wallCapHi, 0, 0, 16, 2); R(g, p.wallCap, 0, 2, 16, 3); R(g, OUT, 0, 4, 16, 1);
      for (var x = 0; x < 16; x += 8) { R(g, p.wallCap, x + 1, 6, 6, 4); R(g, p.wallCapDk, x + 1, 9, 6, 1); R(g, OUT, x + 7, 6, 1, 4); PX(g, p.wallCapHi, x + 2, 6); }
      R(g, p.wallCapHi, 0, 10, 16, 1); dith(g, p.wallCapDk, 0, 11, 16, 4, 6); R(g, OUT, 0, 15, 16, 1);
    });
  }
  function bakePillar(p) {
    return outlined(18, 22, function (g) {
      var c = p.pillar;
      R(g, c.d, 3, 2, 12, 4); R(g, c.b, 4, 1, 10, 4); R(g, c.m, 5, 2, 6, 1); R(g, c.h, 5, 1, 4, 1);
      R(g, c.d, 4, 6, 10, 11); R(g, c.b, 5, 6, 8, 11); dith(g, c.d, 10, 6, 3, 11, 8); R(g, c.m, 6, 7, 1, 8);
      R(g, c.d, 2, 16, 14, 4); R(g, c.b, 3, 17, 12, 2); R(g, c.m, 4, 17, 6, 1); R(g, c.d, 3, 19, 12, 1);
      PX(g, c.d, 7, 9); PX(g, c.d, 7, 12); PX(g, c.d, 9, 10);
    });
  }
  function bakeHazard(p, f) {
    return tileCanvas(function (g) {
      var hz = p.hazard;
      R(g, hz.deep, 0, 0, 16, 16);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var wv = Math.sin((x + f * 3) * 0.82 + (y + f * 2) * 0.55) + Math.sin((x - f * 2) * 0.45 - y * 0.7) * 0.6;
        if (wv > 0.55) PX(g, hz.base, x, y);
        if (wv > 1.15) PX(g, hz.hi, x, y);
        if (wv > 1.45) PX(g, hz.glow, x, y);
      }
      if (hz.kind === 'magma') {
        var cr = f ? [[2, 3], [3, 4], [4, 5], [5, 6], [9, 10], [10, 11], [11, 12]] : [[2, 4], [3, 5], [4, 6], [5, 7], [9, 11], [10, 12], [11, 13]];
        for (var i = 0; i < cr.length; i++) { PX(g, hz.hi, cr[i][0], cr[i][1]); PX(g, hz.glow, cr[i][0], cr[i][1] - 1 > 0 ? cr[i][1] - 1 : 1); }
        PX(g, hz.base, 13, 3); PX(g, hz.glow, 6, 12);
      } else if (hz.kind === 'ice') {
        for (var k = 0; k < 5; k++) { var ix = (k * 5 + 2 + f * 2) % 13, iy = (k * 7 + 3 + f) % 13; R(g, hz.hi, ix, iy, 2, 1); PX(g, hz.glow, ix, iy); }
      } else {
        R(g, hz.hi, (3 + f * 4) % 11, 4, 4, 1); R(g, hz.hi, (9 - f * 3 + 12) % 11, 11, 3, 1); PX(g, hz.glow, (5 + f * 5) % 14, 8);
      }
      R(g, hz.rim, 0, 0, 16, 1); R(g, hz.rim, 0, 15, 16, 1); R(g, hz.rim, 0, 0, 1, 16); R(g, hz.rim, 15, 0, 1, 16);
    });
  }
  function bakeBridge(p) {
    return tileCanvas(function (g) {
      for (var y = 0; y < 16; y += 4) {
        R(g, OUT, 0, y, 16, 1); R(g, p.woodDk, 0, y + 1, 16, 3); R(g, p.wood, 0, y + 1, 16, 2); R(g, p.woodHi, 1, y + 1, 14, 1);
        PX(g, p.metalHi, 2 + ((y * 3) % 10), y + 2); PX(g, p.metalHi, 11 - ((y * 2) % 8), y + 2); R(g, p.woodDk, (y * 5 + 3) % 11, y + 2, 3, 1);
      }
      R(g, OUT, 0, 0, 1, 16); R(g, OUT, 15, 0, 1, 16); R(g, p.woodHi, 1, 0, 1, 16); R(g, p.woodDk, 14, 0, 1, 16);
    });
  }
  function bakeGrate(horizontal) {
    return tileCanvas(function (g) {
      function bar(x, y, w, h) {
        R(g, OUT, x - 1, y - 1, w + 2, h + 2);
        R(g, '#4a525a', x, y, w, h);
        R(g, '#9aa7b2', x, y + 1, Math.min(1, w), Math.max(1, h - 2));
      }
      if (!horizontal) {
        bar(2, 0, 3, 16); bar(7, 0, 2, 16); bar(12, 0, 2, 16);
        R(g, OUT, 0, 7, 16, 4); R(g, '#5f6b74', 0, 8, 16, 2); R(g, '#c5d0d8', 1, 8, 14, 1); PX(g, BRASS, 2, 8); PX(g, BRASS, 13, 9);
        PX(g, '#c5d0d8', 3, 2); PX(g, '#c5d0d8', 8, 12); PX(g, '#c5d0d8', 13, 4);
      } else {
        bar(0, 2, 16, 3); bar(0, 7, 16, 2); bar(0, 12, 16, 2);
        R(g, OUT, 7, 0, 4, 16); R(g, '#5f6b74', 8, 0, 2, 16); R(g, '#c5d0d8', 8, 1, 1, 14); PX(g, BRASS, 9, 2); PX(g, BRASS, 8, 13);
        PX(g, '#c5d0d8', 2, 3); PX(g, '#c5d0d8', 13, 8); PX(g, '#c5d0d8', 4, 13);
      }
    });
  }
  function bakeBrazier(p, f) {
    return outlined(16, 24, function (g) {
      R(g, p.metalDk, 6, 19, 4, 3); R(g, p.metal, 1, 14, 14, 5); R(g, p.metalHi, 2, 14, 12, 2); R(g, p.metalDk, 2, 18, 12, 1);
      PX(g, p.metalHi, 2, 16); PX(g, p.metalHi, 13, 16);
      var fl = p.flame;
      R(g, fl[0], 4, 7, 8, 7); R(g, fl[0], 5, 4, 6, 9); R(g, fl[0], 6, 2, 4, 3);
      if (f) { PX(g, fl[0], 4, 5); PX(g, fl[0], 11, 6); R(g, fl[1], 5, 8, 6, 6); R(g, fl[1], 6, 4, 4, 7); R(g, fl[2], 7, 7, 2, 5); PX(g, fl[2], 7, 5); }
      else { PX(g, fl[0], 11, 4); PX(g, fl[0], 3, 8); R(g, fl[1], 6, 8, 5, 6); R(g, fl[1], 7, 4, 3, 6); R(g, fl[2], 7, 8, 2, 4); PX(g, fl[2], 8, 5); }
      PX(g, fl[2], 6, 6 + f); PX(g, fl[1], 10, 3 + f * 2);
    });
  }
  function bakeCrate(p) {
    return outlined(18, 18, function (g) {
      R(g, p.woodDk, 1, 3, 16, 14); R(g, p.wood, 2, 3, 14, 13);
      R(g, p.woodHi, 2, 3, 14, 2); R(g, p.woodDk, 2, 14, 14, 2);
      R(g, p.woodDk, 2, 9, 14, 1); R(g, p.woodDk, 9, 4, 1, 10);
      line(g, 3, 4, 14, 14, p.woodHi, 1); line(g, 14, 4, 3, 14, p.woodDk, 1);
      PX(g, p.metalHi, 3, 5); PX(g, p.metalHi, 14, 5); PX(g, p.metalHi, 3, 13); PX(g, p.metalHi, 14, 13);
      dith(g, p.woodDk, 11, 10, 4, 3, 6);
    });
  }
  function bakeBarrel(p) {
    return outlined(16, 18, function (g) {
      R(g, p.woodDk, 2, 2, 12, 14); R(g, p.wood, 3, 2, 10, 14); R(g, p.woodHi, 3, 3, 10, 2);
      R(g, p.metalDk, 2, 5, 12, 2); R(g, p.metal, 3, 5, 10, 1); R(g, p.metalDk, 2, 12, 12, 2); R(g, p.metal, 3, 12, 10, 1);
      R(g, p.woodDk, 5, 3, 1, 12); R(g, p.woodDk, 10, 3, 1, 12); dith(g, p.woodDk, 11, 8, 3, 4, 7);
      PX(g, p.metalHi, 3, 5); PX(g, p.metalHi, 12, 12);
    });
  }
  function bakeKeg(p) {
    return outlined(16, 20, function (g) {
      var k = p.keg;
      R(g, k.d, 2, 3, 12, 14); R(g, k.b, 3, 3, 10, 14); R(g, k.m, 3, 4, 10, 2); R(g, k.h, 4, 4, 4, 1);
      R(g, k.d, 4, 8, 8, 3); R(g, p.brass, 2, 6, 12, 2); R(g, p.brassHi, 3, 6, 10, 1); R(g, p.brass, 2, 13, 12, 2); R(g, p.brassHi, 3, 13, 10, 1);
      R(g, p.brassDk, 2, 7, 12, 1); R(g, p.brassDk, 2, 14, 12, 1);
      PX(g, k.h, 4, 10); PX(g, k.h, 10, 10); PX(g, k.d, 8, 11); PX(g, k.d, 9, 10); PX(g, k.d, 7, 10);
      R(g, OUT, 7, 1, 2, 3); R(g, '#d9c18a', 7, 1, 2, 2);
    });
  }
  var TILE_CACHE = {};
  function tiles() {
    var key = S.biome || 'ancient';
    if (!TILE_CACHE[key]) {
      var p = BIOMES[key] || BIOMES.ancient, T = {
        floor: [bakeFloor(p, 0), bakeFloor(p, 1), bakeFloor(p, 2), bakeFloor(p, 3)],
        wallCap: bakeWallCap(p), wallFace: bakeWallFace(p), wallSide: bakeWallSide(p), wallBottom: bakeWallBottom(p),
        pillar: bakePillar(p), hazard: [bakeHazard(p, 0), bakeHazard(p, 1)], bridge: bakeBridge(p),
        grateV: bakeGrate(false), grateH: bakeGrate(true), brazier: [bakeBrazier(p, 0), bakeBrazier(p, 1)],
        crate: bakeCrate(p), barrel: bakeBarrel(p), keg: bakeKeg(p)
      };
      TILE_CACHE[key] = T;
    }
    return TILE_CACHE[key];
  }
  function propSprite(type) {
    var T = tiles();
    return type === 'crate' ? T.crate : type === 'barrel' ? T.barrel : T.keg;
  }

  /* ------------------------------------------------------------ character sprites (baked with 1 px outlines) */
  var ART = {};
  function heroSpr() {
    if (ART.hero) return ART.hero;
    ART.hero = outlined(16, 21, function (g) {
      R(g, '#2b2118', 3, 16, 5, 4); R(g, '#2b2118', 8, 16, 5, 4); PX(g, '#5a4632', 4, 16); PX(g, '#5a4632', 9, 16);
      R(g, '#5a1f1a', 3, 9, 10, 8); R(g, '#8a2c24', 4, 9, 8, 5); R(g, '#c2351a', 4, 9, 8, 1);
      R(g, BRASS, 7, 10, 1, 1); R(g, BRASS, 7, 12, 1, 1);
      R(g, '#3a1410', 3, 15, 10, 2); R(g, '#2b2118', 3, 12, 10, 1); PX(g, BRASS, 8, 12);
      R(g, '#6b231d', 1, 10, 3, 5); R(g, '#8a2c24', 11, 10, 3, 5);
      R(g, '#d8a878', 5, 4, 7, 6); R(g, '#f0c898', 6, 4, 5, 2); R(g, '#2b2118', 9, 7, 2, 1); PX(g, '#fff6d8', 10, 7);
      R(g, '#7a4a2a', 4, 8, 8, 2);
      R(g, '#2b2118', 2, 3, 13, 3); R(g, '#4a3a2a', 4, 1, 8, 3); R(g, BRASS, 5, 3, 7, 1); PX(g, '#c1121f', 5, 1); PX(g, '#c1121f', 4, 2);
      R(g, '#a0a8b0', 11, 13, 3, 2); R(g, BRASS, 10, 13, 1, 3); PX(g, '#fff6d8', 13, 12);
    });
    ART.roll = outlined(14, 12, function (g) {
      R(g, '#8a2c24', 1, 2, 11, 8); R(g, '#c2351a', 2, 2, 9, 2); R(g, '#5a1f1a', 2, 7, 9, 2);
      R(g, '#2b2118', 3, 1, 7, 2); PX(g, BRASS, 5, 4); PX(g, '#f0c898', 9, 5); R(g, BRASS, 1, 5, 2, 1);
    });
    ART.chest = outlined(22, 18, function (g) {
      R(g, '#4a3020', 1, 3, 20, 13); R(g, '#8a5a30', 2, 3, 18, 12); R(g, '#c8935a', 2, 3, 18, 2); R(g, '#4a3020', 2, 8, 18, 1);
      R(g, '#8a5a30', 2, 9, 18, 6); R(g, '#a0a8b0', 4, 3, 2, 12); R(g, '#a0a8b0', 16, 3, 2, 12);
      R(g, OUT, 10, 7, 3, 4); R(g, BRASS, 10, 8, 3, 2); PX(g, BRASS_L, 11, 8);
    });
    ART.chestOpen = outlined(22, 18, function (g) {
      R(g, '#141824', 1, 1, 20, 3); R(g, '#f9c74f', 6, 1, 10, 2); R(g, '#3b2a1c', 1, 4, 20, 4);
      R(g, '#6b4a2e', 2, 7, 18, 9); R(g, '#8a6a3a', 2, 7, 18, 1); PX(g, BRASS, 5, 10); PX(g, BRASS, 16, 10); R(g, '#a0a8b0', 4, 8, 2, 8); R(g, '#a0a8b0', 16, 8, 2, 8);
    });
    return ART.hero;
  }
  function enemySpr(kind, variant, wind) {
    var key = kind + '|' + variant + '|' + (wind ? 1 : 0);
    if (ART[key]) return ART[key];
    var big = kind === 'captain', w = big ? 22 : 18, h = big ? 26 : 22;
    ART[key] = outlined(w, h, function (g) {
      var B = { d: '#9a927c', b: '#ded7be', m: '#f4efdc', h: '#fffbe8' }, cx = Math.floor(w / 2) - 1;
      var acc = variant === 'gilded' ? { d: '#8a6a22', b: '#e0a93a', m: '#ffd166', h: '#fff6d8' } : variant === 'shadow' ? { d: '#2a1738', b: '#6a3f8a', m: '#a97aca', h: '#e8d4ff' } : { d: '#2b2118', b: '#4a3a2a', m: '#6a5a44', h: '#8a7a5a' };
      var legY = big ? 19 : 15, hyp = big ? 15 : 12, hipX = big ? 9 : 8;
      R(g, B.d, cx - 5, legY, 3, 6); R(g, B.b, cx - 4, legY, 2, 5);
      R(g, B.d, cx + 2, legY, 3, 6); R(g, B.b, cx + 3, legY, 2, 5);
      R(g, B.d, cx - 4, hyp, hipX, 4); R(g, B.b, cx - 3, hyp, hipX - 2, 3);
      R(g, B.d, cx - 1, big ? 8 : 7, 2, big ? 8 : 6);
      for (var r = 0; r < (big ? 4 : 3); r++) { var ry = (big ? 9 : 8) + r * 2, rw = (big ? 5 : 4) - (r === 0 ? 1 : 0); R(g, B.b, cx - rw, ry, rw * 2, 1); R(g, B.m, cx - rw + 1, ry, 2, 1); }
      if (kind === 'captain') {
        R(g, acc.d, cx - 6, 9, 4, 4); R(g, acc.b, cx - 5, 9, 3, 3); PX(g, acc.m, cx - 4, 9);
        R(g, acc.d, cx + 3, 9, 4, 4); R(g, acc.b, cx + 4, 9, 3, 3);
        R(g, acc.d, cx - 5, 12, 3, 7); R(g, acc.b, cx - 4, 12, 2, 6); R(g, acc.d, cx + 2, 12, 3, 7); R(g, acc.b, cx + 3, 12, 2, 6);
      } else if (variant === 'gilded') { R(g, acc.d, cx + 2, 7, 5, 4); R(g, acc.b, cx + 3, 7, 4, 3); R(g, acc.m, cx + 3, 7, 2, 1); }
      else if (variant === 'shadow') { R(g, acc.d, cx - 6, 6, 12, 5); R(g, acc.b, cx - 5, 5, 10, 3); R(g, acc.h, cx - 4, 9, 8, 1); }
      var hy = wind ? 3 : 2;
      R(g, B.d, cx - 5, hy, 10, 8); R(g, B.b, cx - 4, hy, 8, 6); R(g, B.m, cx - 3, hy, 5, 2);
      R(g, '#141824', cx - 3, hy + 3, 2, 2); R(g, '#141824', cx + 1, hy + 3, 2, 2);
      var eye = variant === 'shadow' ? '#c8a0ff' : variant === 'gilded' ? '#ffd166' : '#ff6b3a';
      PX(g, eye, cx - 2, hy + 3); PX(g, eye, cx + 2, hy + 3);
      R(g, B.d, cx - 2, hy + 5, 5, 1);
      if (kind === 'marksman') { R(g, acc.d, cx - 6, hy - 1, 12, 2); R(g, acc.b, cx - 4, hy - 3, 8, 2); R(g, acc.m, cx - 2, hy - 3, 4, 1); }
      else if (kind === 'runner') { R(g, acc.d, cx - 6, hy - 1, 12, 2); PX(g, acc.b, cx - 3, hy - 1); PX(g, acc.b, cx + 2, hy - 1); }
      else if (kind === 'captain') { R(g, acc.d, cx - 8, hy - 1, 15, 2); R(g, acc.b, cx - 5, hy - 4, 10, 3); R(g, acc.m, cx - 3, hy - 4, 6, 1); PX(g, acc.h, cx + 1, hy - 5); PX(g, acc.h, cx + 2, hy - 4); }
      else { R(g, acc.d, cx - 6, hy - 1, 12, 2); R(g, acc.b, cx - 4, hy - 2, 6, 1); }
      if (kind === 'marksman') {
        R(g, '#2b2118', cx + 4, 11, 7, 2); R(g, '#a0a8b0', cx + 9, 11, 3, 2); PX(g, BRASS, cx + 7, 13); PX(g, BRASS, cx + 8, 10);
      } else if (kind === 'runner') {
        R(g, '#7a1f1a', cx - 7, 8, 6, 7); R(g, '#c2351a', cx - 6, 9, 4, 5); R(g, BRASS, cx - 7, 10, 6, 1); R(g, BRASS, cx - 7, 13, 6, 1); PX(g, '#ffd166', cx - 5, 7);
      } else if (kind === 'captain') {
        R(g, acc.d, cx + 6, 12, 2, 7); PX(g, '#ffd166', cx + 7, 19); PX(g, '#fff6d8', cx + 7, 18);
        line(g, cx + 4, 15, cx + 9, 9, OUT, 3); line(g, cx + 4, 15, cx + 9, 9, '#d9e4e8', 1);
      } else {
        line(g, cx + 4, 13, cx + 8, 9, OUT, 3); line(g, cx + 4, 13, cx + 8, 9, '#d9e4e8', 1); PX(g, BRASS, cx + 4, 13);
      }
      if (wind) { PX(g, '#ffd166', cx + 5, 6); PX(g, '#ff8a1c', cx + 7, 5); PX(g, '#fff6d8', cx + 6, 7); }
    });
    return ART[key];
  }
  /* ------------------------------------------------------------ expedition config (3 pilot islands + any island via World) */
  var QUEST_TITLE = { dig: 'X-MARKS-THE-SPOT', bounty: 'BOUNTY CAPTAIN', riddle: 'BRASS CIPHER', trail: 'ANCIENT CACHE' };
  var PILOTS = {
    chicken: { islandId: 'chicken', islandName: 'CHICKEN ISLE', tier: 1, biome: 'plenty', quest: 'dig', questName: 'X-MARKS-THE-SPOT', seed: 'i16-chicken-isle', sub: 'SMALL CAY - 1-2 ROOMS' },
    snake: { islandId: 'snake', islandName: 'SNAKE ISLAND', tier: 2, biome: 'ancient', quest: 'riddle', questName: 'BRASS CIPHER', seed: 'k16-snake-island', sub: 'MEDIUM ISLAND - 4-6 ROOMS' },
    thieves: { islandId: 'thieves', islandName: "THIEVES' HAVEN", tier: 3, biome: 'ancient', quest: 'bounty', questName: 'CAPTAIN DUEL', seed: 'l20-thieves-haven', sub: 'LARGE STRONGHOLD - 8-10 ROOMS' }
  };
  function biomeForRegion(r) { return r === 'shore' ? 'plenty' : r === 'roar' ? 'roar' : r === 'frost' ? 'frost' : 'ancient'; }
  function islandConfig(islandId, opts) {
    opts = opts || {};
    var base = PILOTS[islandId] ? { islandId: PILOTS[islandId].islandId, islandName: PILOTS[islandId].islandName, tier: PILOTS[islandId].tier, biome: PILOTS[islandId].biome, quest: PILOTS[islandId].quest, questName: PILOTS[islandId].questName, seed: PILOTS[islandId].seed, sub: PILOTS[islandId].sub } : null;
    if (!base) {
      var isl = (window.World && World.islandById) ? World.islandById(islandId) : null;
      if (isl) {
        var tier = (isl.kind === 'small' || isl.kind === 'seaport') ? 1 : (isl.kind === 'outpost' || isl.kind === 'fort') ? 2 : 3;
        var names = ['dig', 'riddle', 'bounty', 'trail'];
        var quest = names[hashStr(String(islandId)) % 4];
        base = { islandId: islandId, islandName: isl.name, tier: tier, biome: biomeForRegion(isl.region), quest: quest, questName: QUEST_TITLE[quest], seed: islandId + '-expedition' };
      }
    }
    if (!base && (opts.islandId || opts.islandName || opts.tier || opts.biome)) {
      base = { islandId: opts.islandId || 'uncharted', islandName: opts.islandName || 'UNCHARTED ISLE', tier: 2, biome: 'ancient', quest: 'dig', questName: QUEST_TITLE.dig, seed: (opts.islandId || 'uncharted') + '-expedition' };
    }
    if (!base) return null;
    if (opts.tier) base.tier = clamp(opts.tier | 0, 1, 3);
    if (opts.biome && BIOMES[opts.biome]) base.biome = opts.biome;
    if (opts.quest && QUEST_TITLE[opts.quest]) { base.quest = opts.quest; base.questName = opts.questName || QUEST_TITLE[opts.quest]; }
    if (opts.questName) base.questName = opts.questName;
    if (opts.islandName) base.islandName = opts.islandName;
    if (opts.seed) base.seed = opts.seed;
    base.sub = opts.sub || base.sub || ('TIER ' + base.tier + ' - ' + (base.tier === 1 ? '1-2' : base.tier === 2 ? '4-6' : '8-10') + ' ROOMS');
    base.blurb = 'ROOMS SCALED TO THE ISLE. CLEAR EACH ROOM TO OPEN THE GRATES AND CLAIM THE DEEP PRIZE.';
    return base;
  }

  /* ------------------------------------------------------------ procedural graph generator */
  function setLock(nodes, childId, parentId, need) {
    var ch = nodes[childId], pa = nodes[parentId];
    if (!ch || !pa) return;
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i];
      if (ch.doors[d] === pa.id && pa.doors[DIRS[d].opp] === ch.id) {
        ch.lock = ch.lock || {}; pa.lock = pa.lock || {};
        ch.lock[d] = need; pa.lock[DIRS[d].opp] = need;
      }
    }
  }
  function tryGraph(rng, cols, rows, count, tier, force) {
    var byKey = {}, nodes = [], edges = [];
    function nodeAt(gx, gy) { return byKey[gx + ',' + gy]; }
    function addNode(gx, gy) { var n = { id: nodes.length, gx: gx, gy: gy, doors: {}, depth: 0, type: 'combat' }; nodes.push(n); byKey[gx + ',' + gy] = n; return n; }
    function link(a, b, dir) { a.doors[dir] = b.id; b.doors[DIRS[dir].opp] = a.id; edges.push([a.id, b.id]); }
    var sx = Math.floor((cols - 1) / 2), sy = Math.floor((rows - 1) / 2);
    var entry = addNode(sx, sy);
    while (nodes.length < count) {
      var cand = [];
      nodes.forEach(function (n) {
        DIR_LIST.forEach(function (d) {
          var nx = n.gx + DIRS[d].dx, ny = n.gy + DIRS[d].dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
          if (nodeAt(nx, ny)) return;
          cand.push({ n: n, d: d, nx: nx, ny: ny });
        });
      });
      if (!cand.length) return null;
      var pick = cand[Math.floor(rng() * cand.length)];
      var nn = addNode(pick.nx, pick.ny); link(pick.n, nn, pick.d);
    }
    /* BFS from entry: depth = shortest path in rooms; graph is a tree so every node is reachable */
    var depths = [0], parents = [-1], q = [0];
    for (var qi = 0; qi < q.length; qi++) {
      var cur = nodes[q[qi]];
      DIR_LIST.forEach(function (d) {
        var id = cur.doors[d]; if (id === undefined) return;
        if (depths[id] === undefined) { depths[id] = depths[cur.id] + 1; parents[id] = cur.id; q.push(id); }
      });
    }
    if (q.length !== count) return null;
    nodes.forEach(function (n) { n.depth = depths[n.id]; n.parent = parents[n.id]; });
    var maxDepth = 0; nodes.forEach(function (n) { if (n.depth > maxDepth) maxDepth = n.depth; });
    var degrees = {}; nodes.forEach(function (n) { degrees[n.id] = Object.keys(n.doors).length; });
    var leaves = nodes.filter(function (n) { return n.id !== 0 && degrees[n.id] === 1; });
    if (tier >= 2 && leaves.length < 2 && !force) return null;
    if (tier >= 3 && maxDepth < 3 && !force) return null;
    var far = nodes.filter(function (n) { return n.depth === maxDepth; });
    var target = far[Math.floor(rng() * far.length)];
    var shrineId = -1, alcoveId = -1, hazardIds = [];
    if (tier >= 3) {
      /* Vault / Captain Room is strictly a node at the maximum shortest-path distance from entry */
      target.type = 'vault';
      var path = [], c = target.id;
      while (c !== -1 && c !== undefined) { path.unshift(c); c = parents[c]; }
      shrineId = path[Math.max(1, Math.min(path.length - 2, Math.floor(path.length / 2)))];
      if (shrineId === target.id || shrineId === 0) shrineId = path.length >= 4 ? path[path.length - 2] : -1;
      if (shrineId > 0 && shrineId !== target.id) nodes[shrineId].type = 'shrine';
      var cands = nodes.filter(function (n) { return n.id !== 0 && n !== target && n.type === 'combat' && n.depth >= 1; });
      cands.sort(function (a, b) { return b.depth - a.depth; });
      for (var hi = 0; hi < cands.length && hazardIds.length < 2; hi++) {
        cands[hi].type = 'hazard'; cands[hi].hazard = true; hazardIds.push(cands[hi].id);
      }
      var vNeed = clamp(maxDepth - 2, 3, 6);
      setLock(nodes, target.id, parents[target.id], vNeed);
      var midId = -1;
      for (var pi = 0; pi < path.length; pi++) { if (nodes[path[pi]].depth === 2 && path[pi] !== target.id) { midId = path[pi]; break; } }
      if (midId > 0 && midId !== target.id) setLock(nodes, midId, parents[midId], 2);
    } else if (tier === 2) {
      if (leaves.length >= 2) {
        target.type = 'vault';
        var other = leaves.filter(function (n) { return n.id !== target.id; }).sort(function (a, b) { return b.depth - a.depth; });
        if (other.length) { other[0].type = 'alcove'; alcoveId = other[0].id; }
      } else {
        var al = leaves[0];
        if (al) {
          var pt = (al.parent > 0) ? nodes[al.parent] : target;
          if (pt === al) pt = target;
          if (pt !== al) { pt.type = 'vault'; al.type = 'alcove'; target = pt; alcoveId = al.id; }
          else { target.type = 'vault'; }
        } else target.type = 'vault';
      }
    } else {
      target.type = 'vault';
    }
    entry.type = (entry === target) ? 'vault' : 'entry';
    var pathOut = [], cc = target.id; while (cc !== -1 && cc !== undefined) { pathOut.unshift(cc); cc = parents[cc]; }
    return {
      tier: tier, count: count, grid: cols, rows: rows, nodes: nodes, edges: edges, entryId: 0,
      targetId: target.id, vaultId: target.type === 'vault' ? target.id : -1, shrineId: shrineId, alcoveId: alcoveId,
      hazardIds: hazardIds, maxDepth: maxDepth, path: pathOut
    };
  }
  function generateGraph(seedStr, tier) {
    tier = clamp(tier | 0, 1, 3);
    var base = hashStr(seedStr);
    var rng = makeRng(base);
    var count = tier >= 3 ? 8 + ri(rng, 0, 2) : tier === 2 ? 4 + ri(rng, 0, 2) : 1 + ri(rng, 0, 1);
    var cols = tier >= 3 ? 5 : 4, rows = cols;
    for (var attempt = 0; attempt < 80; attempt++) {
      var g = tryGraph(makeRng((base + attempt * 7919) >>> 0), cols, rows, count, tier, false);
      if (g) return g;
    }
    return tryGraph(makeRng(base), cols, rows, count, tier, true);
  }

  /* ------------------------------------------------------------ room templates & content */
  var ENEMY_DEFS = {
    grunt: { hp: 2, spd: 40, r: 6 },
    marksman: { hp: 2, spd: 27, r: 6 },
    runner: { hp: 2, spd: 72, r: 6 },
    captain: { hp: 9, spd: 32, r: 8 }
  };
  function tPillar(room, P, x, y) { var p = P(x, y); room.solids.push({ type: 'pillar', x: p[0], y: p[1] }); }
  function tProp(room, P, type, x, y) {
    var p = P(x, y);
    room.props.push({ type: type, x: p[0], y: p[1], hp: type === 'keg' ? 1 : 2, maxHp: type === 'keg' ? 1 : 2, solid: true, dead: false, fuse: 0, hitT: 0, drops: [] });
  }
  function tSpawn(room, P, x, y) { var p = P(x, y); room.spawnDefs.push(p); }
  function tHaz(room, tx, ty, tw, th) {
    for (var j = 0; j < th; j++) for (var i = 0; i < tw; i++) {
      room.hazardTiles.push({ tx: tx + i, ty: ty + j, x: 16 + (tx + i) * 16, y: 32 + (ty + j) * 16 });
      room.hazardSet[(tx + i) + ',' + (ty + j)] = 1;
    }
  }
  function tBri(room, tx, ty, tw, th) {
    for (var j = 0; j < th; j++) for (var i = 0; i < tw; i++) {
      room.bridgeTiles.push({ tx: tx + i, ty: ty + j, x: 16 + (tx + i) * 16, y: 32 + (ty + j) * 16 });
      room.bridgeSet[(tx + i) + ',' + (ty + j)] = 1;
    }
  }
  /* 6 hand-crafted room templates. Every pillar and prop keeps |x-240| >= 28 and |y-176| >= 28 so
     the four door lanes (a clear cross to the room centre) survive every mirror
     (x -> 480-x, y -> 352-y); props stay inside x 104..376, y 112..228, clear of HUD/minimap. */
  var TEMPLATES = [
    { id: 'pillar', build: function (room, P) {
      tPillar(room, P, 144, 120); tPillar(room, P, 336, 120); tPillar(room, P, 144, 216); tPillar(room, P, 336, 216);
      tProp(room, P, 'crate', 104, 136); tProp(room, P, 'crate', 376, 136);
      tProp(room, P, 'keg', 200, 140); tProp(room, P, 'keg', 280, 140);
      tSpawn(room, P, 240, 112); tSpawn(room, P, 240, 224); tSpawn(room, P, 176, 168); tSpawn(room, P, 304, 168); tSpawn(room, P, 120, 120); tSpawn(room, P, 360, 216);
    } },
    { id: 'bridge', build: function (room, P) {
      tHaz(room, 6, 7, 16, 3); tBri(room, 13, 7, 2, 3);
      tPillar(room, P, 128, 112); tPillar(room, P, 352, 112); tPillar(room, P, 128, 224); tPillar(room, P, 352, 224);
      tProp(room, P, 'crate', 104, 120); tProp(room, P, 'crate', 376, 216); tProp(room, P, 'keg', 104, 216); tProp(room, P, 'keg', 376, 120);
      tSpawn(room, P, 176, 112); tSpawn(room, P, 304, 112); tSpawn(room, P, 176, 224); tSpawn(room, P, 304, 224); tSpawn(room, P, 144, 116); tSpawn(room, P, 336, 220);
    } },
    { id: 'barricade', build: function (room, P) {
      tPillar(room, P, 112, 112); tPillar(room, P, 368, 112); tPillar(room, P, 112, 224); tPillar(room, P, 368, 224);
      tProp(room, P, 'crate', 192, 128); tProp(room, P, 'crate', 208, 128); tProp(room, P, 'crate', 192, 144); tProp(room, P, 'crate', 208, 144);
      tProp(room, P, 'crate', 272, 204); tProp(room, P, 'crate', 288, 204); tProp(room, P, 'crate', 272, 220); tProp(room, P, 'crate', 288, 220);
      tProp(room, P, 'barrel', 104, 144); tProp(room, P, 'barrel', 376, 144);
      tProp(room, P, 'keg', 168, 136); tProp(room, P, 'keg', 312, 136);
      tSpawn(room, P, 144, 112); tSpawn(room, P, 336, 112); tSpawn(room, P, 144, 224); tSpawn(room, P, 336, 224); tSpawn(room, P, 240, 112); tSpawn(room, P, 120, 168); tSpawn(room, P, 360, 168);
    } },
    { id: 'shrine', build: function (room, P) {
      tPillar(room, P, 128, 116); tPillar(room, P, 352, 116); tPillar(room, P, 128, 220); tPillar(room, P, 352, 220);
      tProp(room, P, 'crate', 104, 136); tProp(room, P, 'crate', 376, 136);
      tProp(room, P, 'barrel', 192, 116); tProp(room, P, 'barrel', 288, 116);
      tProp(room, P, 'keg', 136, 136); tProp(room, P, 'keg', 344, 136);
      tSpawn(room, P, 240, 132); tSpawn(room, P, 240, 204); tSpawn(room, P, 176, 116); tSpawn(room, P, 304, 116); tSpawn(room, P, 176, 220); tSpawn(room, P, 304, 220);
    } },
    { id: 'alcoves', build: function (room, P) {
      tPillar(room, P, 164, 120); tPillar(room, P, 164, 216); tPillar(room, P, 316, 120); tPillar(room, P, 316, 216);
      tProp(room, P, 'crate', 108, 136); tProp(room, P, 'crate', 372, 136);
      tProp(room, P, 'barrel', 108, 120); tProp(room, P, 'barrel', 372, 224);
      tProp(room, P, 'keg', 140, 220); tProp(room, P, 'keg', 340, 220);
      tSpawn(room, P, 240, 136); tSpawn(room, P, 240, 200); tSpawn(room, P, 132, 124); tSpawn(room, P, 348, 220); tSpawn(room, P, 200, 168); tSpawn(room, P, 280, 168);
    } },
    { id: 'kegring', build: function (room, P) {
      /* diamond keg ring: four diagonal clusters leave the centre cross lanes open */
      tPillar(room, P, 128, 120); tPillar(room, P, 352, 120); tPillar(room, P, 128, 216); tPillar(room, P, 352, 216);
      tProp(room, P, 'keg', 200, 136); tProp(room, P, 'keg', 280, 136); tProp(room, P, 'keg', 200, 216); tProp(room, P, 'keg', 280, 216);
      tProp(room, P, 'keg', 189, 125); tProp(room, P, 'keg', 291, 125); tProp(room, P, 'keg', 189, 227); tProp(room, P, 'keg', 291, 227);
      tProp(room, P, 'crate', 104, 136); tProp(room, P, 'crate', 376, 136);
      tSpawn(room, P, 176, 112); tSpawn(room, P, 304, 112); tSpawn(room, P, 176, 224); tSpawn(room, P, 304, 224); tSpawn(room, P, 136, 136); tSpawn(room, P, 344, 220);
    } },
    { id: 'lanes', build: function (room, P) {
      tPillar(room, P, 192, 120); tPillar(room, P, 288, 120); tPillar(room, P, 192, 216); tPillar(room, P, 288, 216);
      tProp(room, P, 'crate', 280, 136); tProp(room, P, 'crate', 204, 136);
      tProp(room, P, 'barrel', 108, 120); tProp(room, P, 'barrel', 372, 120); tProp(room, P, 'barrel', 108, 216); tProp(room, P, 'barrel', 372, 216);
      tProp(room, P, 'keg', 144, 132); tProp(room, P, 'keg', 336, 220);
      tSpawn(room, P, 240, 112); tSpawn(room, P, 240, 224); tSpawn(room, P, 108, 168); tSpawn(room, P, 372, 168); tSpawn(room, P, 156, 116); tSpawn(room, P, 324, 116);
    } }
  ];
  function enemyCount(room, rng, tier) {
    if (room.type === 'entry' || room.type === 'shrine' || room.type === 'alcove') return 0;
    if (room.type === 'vault') return tier === 1 ? 2 + (rng() < 0.5 ? 1 : 0) : tier === 2 ? 3 + Math.floor(rng() * 2) + (room.depth >= 2 ? 1 : 0) : 4 + Math.floor(rng() * 2);
    if (tier === 1) return 2 + (rng() < 0.4 ? 1 : 0);
    if (tier === 2) return Math.min(5, 2 + room.depth + (rng() < 0.4 ? 1 : 0));
    return Math.min(6, 3 + Math.floor(room.depth / 2) + (rng() < 0.4 ? 1 : 0));
  }
  function pickKind(room, rng, ei, tier) {
    if (room.type === 'vault' && ei === 1) return 'marksman';
    var r = rng();
    if (tier <= 1) return r < 0.68 ? 'grunt' : r < 0.86 ? 'runner' : 'marksman';
    if (tier === 2) return r < 0.44 ? 'grunt' : r < 0.70 ? 'marksman' : 'runner';
    return r < 0.38 ? 'grunt' : r < 0.68 ? 'marksman' : 'runner';
  }
  function makeEnemy(kind, variant, x, y, rng) {
    var def = ENEMY_DEFS[kind] || ENEMY_DEFS.grunt;
    var hp = def.hp + (variant === 'gilded' ? 1 : 0);
    return {
      kind: kind, variant: variant, x: Math.round(x), y: Math.round(y), hp: hp, maxHp: hp, r: def.r,
      spd: def.spd * (variant === 'shadow' ? 1.15 : 1), dead: false, deadT: 0, spawnT: 0, hitT: 0, kx: 0, ky: 0,
      state: 'spawn', stT: 0, tx: 1, ty: 0, lx: 0, ly: 0, cd: 0.6, fuse: 2.8, face: 1, bob: rng() * 6,
      dropCoin: variant === 'gilded' || rng() < 0.35
    };
  }
  function buildRooms(graph, seedNum, tier, quest) {
    var rooms = [], prevT = -1;
    for (var id = 0; id < graph.count; id++) {
      var n = graph.nodes[id];
      var rng = makeRng((seedNum ^ Math.imul(id + 1, 2654435761)) >>> 0);
      var room = {
        id: id, gx: n.gx, gy: n.gy, depth: n.depth, doors: n.doors, lock: n.lock ? Object.assign({}, n.lock) : {},
        type: n.type, hazard: !!n.hazard, cleared: false, visited: false, active: false, gates: false, wasLocked: false,
        solids: [], props: [], hazardTiles: [], hazardSet: {}, bridgeTiles: [], bridgeSet: {}, spawnDefs: [], enemies: [], pickups: [],
        shrine: null, payoff: null, bg: null, template: '', flipX: rng() < 0.5, flipY: rng() < 0.35
      };
      var fx = room.flipX, fy = room.flipY;
      var P = function (x, y) { return [fx ? 480 - x : x, fy ? 352 - y : y]; };
      var idx = Math.floor(rng() * TEMPLATES.length);
      if (room.type === 'shrine') idx = 3;
      else if (room.type === 'hazard') idx = 1;
      else if (idx === 1) idx = [0, 3, 4, 5, 6][Math.floor(rng() * 5)];
      if (room.type === 'entry') idx = [0, 3, 4, 5, 6][Math.floor(rng() * 5)];
      if (room.type === 'alcove') idx = [0, 3, 5][Math.floor(rng() * 3)];
      if (idx === prevT) idx = (idx + 1) % TEMPLATES.length;
      prevT = idx; room.template = TEMPLATES[idx].id;
      TEMPLATES[idx].build(room, P);
      if (room.type === 'shrine') room.shrine = { x: 240, y: 168, used: false };
      var crates = room.props.filter(function (p) { return p.type === 'crate'; });
      crates.forEach(function (c, i) {
        if (i === 0) c.drops = ['ammo'];
        else if (i === 1) c.drops = [rng() < 0.55 ? 'fruit' : 'coin'];
        else c.drops = [rng() < 0.7 ? 'coin' : null];
      });
      room.props.filter(function (p) { return p.type === 'barrel'; }).forEach(function (b) {
        var q = rng(); b.drops = [q < 0.55 ? 'coin' : q < 0.72 ? 'fruit' : q < 0.86 ? 'ammo' : null];
      });
      var count = enemyCount(room, rng, tier);
      var defs = room.spawnDefs.slice();
      for (var s = defs.length - 1; s > 0; s--) { var k = Math.floor(rng() * (s + 1)), tmp = defs[s]; defs[s] = defs[k]; defs[k] = tmp; }
      for (var ei = 0; ei < count; ei++) {
        var base = defs[ei % defs.length] || [150 + (ei * 53) % 180, 120 + (ei * 37) % 80];
        var ex = clamp(base[0] + (rng() * 12 - 6), 44, 436), ey = clamp(base[1] + (rng() * 12 - 6), 60, 284);
        var kind = pickKind(room, rng, ei, tier);
        var variant = 'plain', vr = rng();
        if (tier >= 2) { if (vr < 0.22) variant = 'gilded'; else if (vr < 0.40) variant = 'shadow'; }
        if (tier >= 3) { if (vr < 0.28) variant = 'gilded'; else if (vr < 0.52) variant = 'shadow'; }
        room.enemies.push(makeEnemy(kind, variant, ex, ey, rng));
      }
      if (room.type === 'vault' && quest === 'bounty') room.enemies.push(makeEnemy('captain', 'gilded', 240, 116, rng));
      if (room.type === 'alcove') {
        room.pickups.push({ type: 'fruit', x: 240, y: 150, t: 0 });
        room.pickups.push({ type: 'coin', val: 2, x: 220, y: 182, t: 0 });
        room.pickups.push({ type: 'coin', val: 2, x: 260, y: 182, t: 0 });
        room.pickups.push({ type: 'ammo', val: 3, x: 240, y: 204, t: 0 });
      }
      rooms.push(room);
    }
    return rooms;
  }
  /* ------------------------------------------------------------ runtime state */
  var S = {
    open: false, phase: 'closed', t: 0, rt: 0, biome: 'ancient', tier: 1, islandId: '', islandName: '', quest: 'dig', questName: '', seed: '', seedNum: 0,
    graph: null, rooms: null, roomId: -1, room: null, P: null, gold: 0, clearedCount: 0, result: null,
    keys: {}, touch: {}, hnav: {}, ptr: {}, touchBtn: { a: false, b: false },
    parts: [], rings: [], slashes: [], pb: [], eb: [], timers: [],
    hitstop: 0, shake: 0, flash: 0, wipe: 0, banner: '', bannerT: 0, msg: '', msgT: 0, lockMsgT: 0,
    lastA: 0, lastDirTap: null, pendingDoor: null, opts: {}
  };
  var gba = null, gctx = null;
  function gbaCanvas() {
    if (!gba) { gba = cv(W, H); gctx = gc(gba); }
    return gba;
  }

  function emit(x, y, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      if (S.parts.length > 170) S.parts.splice(0, S.parts.length - 170);
      var a = o.angle === undefined ? Math.random() * Math.PI * 2 : o.angle + (Math.random() - 0.5) * (o.spread || 1.4);
      var sp = (o.speed || 40) * (0.45 + Math.random());
      var l = (o.life || 0.5) * (0.7 + Math.random() * 0.6);
      S.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        g: o.g === undefined ? 180 : o.g, l: l, m: l,
        c: o.cols ? o.cols[(Math.random() * o.cols.length) | 0] : '#d9b26a', s: o.big ? 2 : 1
      });
    }
  }
  function updateParts(dt) {
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.l -= dt;
      if (p.l <= 0) { S.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.g > 0) p.vx *= 0.96;
    }
  }
  function updateRings(dt) {
    for (var i = S.rings.length - 1; i >= 0; i--) {
      var r = S.rings[i]; r.t += dt; if (r.t >= r.dur) S.rings.splice(i, 1);
    }
  }
  function setMsg(m, t) { S.msg = m; S.msgT = t || 1.6; }
  function delay(t, fn) { S.timers.push({ t: t, fn: fn }); }

  function countCleared() { if (!S.rooms) return 0; var n = 0; for (var i = 0; i < S.rooms.length; i++) if (S.rooms[i].cleared) n++; return n; }
  function aliveEnemies(room) { var n = 0; if (!room) return 0; for (var i = 0; i < room.enemies.length; i++) if (!room.enemies[i].dead) n++; return n; }
  function doorGate(room, dir) {
    if (!room || !room.doors || room.doors[dir] === undefined) return 'none';
    if (room.gates) return 'gates';
    if (room.lock && room.lock[dir] > 0 && S.clearedCount < room.lock[dir]) return 'locked';
    return 'open';
  }
  function inHazard(room, x, y) {
    if (!room || !room.hazardTiles.length) return false;
    var tx = Math.floor((x - 16) / 16), ty = Math.floor((y - 32) / 16), k = tx + ',' + ty;
    return !!(room.hazardSet[k] && !room.bridgeSet[k]);
  }
  function bumpLock(room, dir) {
    if (S.lockMsgT > 0) return;
    var need = (room.lock && room.lock[dir]) || 0, left = Math.max(1, need - S.clearedCount);
    setMsg('SEALED BY A BRASS LOCK - CLEAR ' + left + ' MORE ROOM' + (left === 1 ? '' : 'S'));
    S.lockMsgT = 1.4; sfx('error');
  }
  function bumpGates(room, dir) {
    if (S.lockMsgT > 0) return;
    setMsg('GRATES SEALED - CLEAR THE ROOM'); S.lockMsgT = 1.2;
  }
  function roomTitle(room) {
    if (room.type === 'vault') return S.quest === 'bounty' ? "CAPTAIN'S VAULT" : S.quest === 'dig' ? 'BURIED VAULT' : S.quest === 'riddle' ? 'CIPHER VAULT' : 'ANCIENT VAULT';
    if (room.type === 'shrine') return 'CAMPFIRE SHRINE';
    if (room.type === 'alcove') return 'LOOT ALCOVE';
    if (room.type === 'hazard') return 'HAZARD HALL';
    if (room.type === 'entry') return 'LANDING HALL';
    return 'SKELETON HALL';
  }
  function ensurePayoff(room, fx) {
    if (!room || room.type !== 'vault') return;
    if (!room.payoff) {
      room.payoff = { x: 240, y: 172, kind: S.quest, revealed: true, claimed: false, t: 0 };
      if (fx) { sfx('map'); S.flash = Math.max(S.flash, 0.08); emit(room.payoff.x, room.payoff.y, 16, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 60, up: 30, g: 40, life: 0.7 }); }
    } else room.payoff.revealed = true;
  }
  function hideDom() {
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = 'none';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = 'none';
    var tr = document.getElementById('topRight'); if (tr) tr.style.display = 'none';
  }
  function restoreChromeNow() {
    var g = (window.Game && Game.g) ? Game.g : null;
    var dio = !!(g && g.mode === 'diorama' && window.IslandDiorama && IslandDiorama.active && IslandDiorama.active());
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = dio ? 'none' : '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = dio ? 'none' : '';
    var tr = document.getElementById('topRight'); if (tr) tr.style.display = dio ? 'none' : '';
    if (window.IslandDiorama && IslandDiorama.chrome) { try { IslandDiorama.chrome(); } catch (e) { } }
  }

  /* ------------------------------------------------------------ run lifecycle */
  function startRun(opts) {
    opts = opts || {};
    var cfg = islandConfig(opts.islandId || '', opts);
    if (!cfg) cfg = islandConfig('chicken', opts);
    S.opts = opts;
    S.tier = clamp(cfg.tier | 0, 1, 3);
    S.biome = BIOMES[cfg.biome] ? cfg.biome : 'ancient';
    S.islandId = cfg.islandId; S.islandName = cfg.islandName;
    S.quest = cfg.quest || 'dig'; S.questName = cfg.questName || QUEST_TITLE[S.quest] || 'EXPEDITION';
    S.seed = String(cfg.seed || S.islandId) + '|' + S.quest;
    S.seedNum = hashStr(S.seed);
    S.graph = generateGraph(S.seed, S.tier);
    S.rooms = buildRooms(S.graph, S.seedNum, S.tier, S.quest);
    S.t = 0; S.rt = 0; S.phase = 'play'; S.hitstop = 0; S.shake = 0; S.flash = 0; S.wipe = 0.12;
    S.parts = []; S.rings = []; S.slashes = []; S.pb = []; S.eb = []; S.timers = [];
    S.keys = {}; S.touch = {}; S.hnav = {}; S.ptr = {}; S.touchBtn = { a: false, b: false };
    S.lastA = 0; S.lastDirTap = null; S.pendingDoor = null; S.lockMsgT = 0;
    S.gold = 0; S.clearedCount = 0; S.result = null;
    S.banner = S.islandName; S.bannerT = 1.5; S.msg = ''; S.msgT = 0;
    S.P = {
      x: 240, y: 198, fx: 0, fy: 1, face: 1, hearts: 4, maxHp: 4, ammo: 8, maxAmmo: 12,
      inv: 0.5, roll: 0, rollDir: { x: 0, y: 1 }, rollCd: 0, atk: 0, atkDur: 0.2, atkCd: 0, combo: 0, comboT: 0,
      walk: 0, shootCd: 0, digT: 0, kx: 0, ky: 0, safeX: 240, safeY: 198
    };
    S.open = true;
    hideDom();
    S.roomId = -1; S.room = null;
    enterRoom(S.graph.entryId, null);
  }
  function cleanup() {
    S.open = false; S.phase = 'closed'; S.room = null; S.roomId = -1; S.result = null;
    S.parts = []; S.rings = []; S.slashes = []; S.pb = []; S.eb = []; S.timers = [];
    S.keys = {}; S.touch = {}; S.hnav = {}; S.ptr = {}; S.touchBtn = { a: false, b: false };
  }
  function restartRun() { startRun(S.opts || {}); }
  function leaveToIsland() {
    if (window.Extras && Extras.active && Extras.active() && Extras.current && Extras.current() === 'dungeon') Extras.close('play');
    else { cleanup(); restoreChromeNow(); }
  }
  function slamDust(room) {
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i]; if (room.doors[d] === undefined) continue;
      var pos = DOOR_GRATE[d];
      var cx = pos.x + pos.w / 2, cy = pos.y + pos.h / 2;
      emit(cx, Math.max(36, Math.min(290, cy)), 8, { cols: ['#c8b89a', '#8a7a62', '#efe3c6'], speed: 34, up: 8, g: 60, life: 0.45 });
    }
  }
  var DOOR_GRATE = {
    N: { x: 224, y: 0, w: 32, h: 32 }, S: { x: 224, y: 304, w: 32, h: 16 },
    W: { x: 0, y: 160, w: 16, h: 32 }, E: { x: 464, y: 160, w: 16, h: 32 }
  };
  var DOOR_SPOT = { N: [240, 34], S: [240, 292], W: [26, 176], E: [454, 176] };

  function enterRoom(id, fromDir, preCleared) {
    var room = S.rooms[id]; if (!room) return;
    var P = S.P;
    S.roomId = id; S.room = room; room.visited = true;
    S.pendingDoor = null; S.pb = []; S.eb = []; S.slashes = []; S.rings = [];
    if (fromDir) { var pos = ARRIVE[fromDir]; P.x = pos[0]; P.y = pos[1]; }
    else { P.x = 240; P.y = preCleared ? 210 : 198; }
    P.safeX = P.x; P.safeY = P.y; P.kx = 0; P.ky = 0; P.roll = 0;
    if (preCleared) {
      room.cleared = true; room.gates = false; room.active = false;
      for (var e0 = 0; e0 < room.enemies.length; e0++) room.enemies[e0].dead = true;
      if (room.type === 'vault') ensurePayoff(room, false);
    }
    if (!room.cleared && room.enemies.length && aliveEnemies(room) > 0) {
      room.gates = true; room.active = true;
      var idx = 0;
      for (var i = 0; i < room.enemies.length; i++) {
        var e = room.enemies[i]; if (e.dead) continue;
        e.spawnT = 0.72 + idx * 0.09; e.state = 'spawn'; e.stT = 0;
        e.cd = e.kind === 'marksman' ? 0.85 + (idx % 3) * 0.22 : e.kind === 'runner' ? 0.5 : 0.45;
        e.fuse = 2.8; e.kx = 0; e.ky = 0; e.hitT = 0; idx++;
      }
      if (!room.wasLocked) {
        room.wasLocked = true; S.shake = Math.max(S.shake, 4);
        sfx('boom'); delay(0.05, function () { sfx('clunk'); });
        slamDust(room); setMsg('GRATES SEALED - CLEAR THE ROOM', 1.9);
      }
    } else if (!room.cleared) {
      room.cleared = true; room.gates = false; room.active = false;
      if (room.type === 'vault') ensurePayoff(room, false);
    } else {
      room.gates = false;
      if (room.type === 'vault') ensurePayoff(room, false);
    }
    S.clearedCount = countCleared();
    S.banner = roomTitle(room); S.bannerT = 1.45;
  }

  function dropClearLoot(room) {
    var n = 2 + S.tier + (room.type === 'vault' ? 2 : 0);
    for (var i = 0; i < n; i++) {
      var x = 240, y = 184, ok = false;
      for (var t = 0; t < 8; t++) {
        x = 240 + (Math.random() * 2 - 1) * 46; y = 176 + (Math.random() * 2 - 1) * 34;
        if (!inHazard(room, x, y) && !solidAt(room, x, y, 10)) { ok = true; break; }
      }
      if (!ok) { x = 240; y = 192; }
      room.pickups.push({ type: 'coin', val: 1 + ((Math.random() * 2) | 0), x: x, y: y, t: 0 });
    }
    if (Math.random() < (room.type === 'vault' ? 0.9 : 0.4)) room.pickups.push({ type: 'fruit', x: 220, y: 196, t: 0 });
    if (Math.random() < (room.type === 'vault' ? 0.9 : 0.4)) room.pickups.push({ type: 'ammo', val: 3, x: 262, y: 196, t: 0 });
  }
  function solidAt(room, x, y, pad) {
    pad = pad || 0;
    for (var i = 0; i < room.solids.length; i++) { var s = room.solids[i]; if (Math.abs(x - s.x) < 8 + pad && Math.abs(y - s.y) < 8 + pad) return true; }
    for (var j = 0; j < room.props.length; j++) { var p = room.props[j]; if (!p.dead && p.solid && Math.abs(x - p.x) < 7 + pad && Math.abs(y - p.y) < 7 + pad) return true; }
    return false;
  }
  function roomCleared(room) {
    if (!room || room.cleared) return;
    room.cleared = true; room.gates = false; room.active = false;
    S.clearedCount = countCleared();
    sfx('chest'); delay(0.12, function () { sfx('coin'); });
    setMsg('ROOM CLEARED', 1.5);
    S.flash = Math.max(S.flash, 0.07);
    dropClearLoot(room);
    if (room.type === 'vault') ensurePayoff(room, true);
    checkUnlocks();
  }
  function checkUnlocks() {
    for (var i = 0; i < S.rooms.length; i++) {
      var r = S.rooms[i]; if (!r.lock) continue;
      for (var k in r.lock) {
        if (!r.lock.hasOwnProperty(k)) continue;
        var need = r.lock[k]; if (S.clearedCount < need) continue;
        var nid = r.doors[k]; delete r.lock[k];
        if (nid !== undefined) { var nb = S.rooms[nid], od = DIRS[k].opp; if (nb && nb.lock) delete nb.lock[od];
          var sp = DOOR_GRATE[k]; if (r === S.room) { emit(sp.x + sp.w / 2, sp.y + sp.h / 2, 8, { cols: ['#d4a84f', '#fff6d8'], speed: 40, up: 10, g: 80, life: 0.45 }); } }
        if (r === S.room) { setMsg('BRASS LOCK RELEASED', 1.6); sfx('clunk'); }
      }
    }
  }
  function checkRoomClear(room) {
    if (!room || room.cleared || !room.active) return;
    if (room.enemies.length && aliveEnemies(room) === 0) roomCleared(room);
  }
  function payLine() {
    if (S.quest === 'dig') return 'X-MARKS-THE-SPOT CLAIMED';
    if (S.quest === 'bounty') return 'CAPTAIN DEFEATED - BOUNTY CLAIMED';
    if (S.quest === 'riddle') return 'BRASS CIPHER SOLVED';
    return 'ANCIENT CACHE OPENED';
  }
  function finishClaim() {
    var room = S.room, po = room && room.payoff; if (!po || po.claimed) return;
    po.claimed = true;
    var base = S.tier === 1 ? 90 : S.tier === 2 ? 160 : 280;
    var total = base + S.gold + (S.quest === 'bounty' ? 40 : 0);
    S.result = {
      kind: 'complete', title: 'EXPEDITION COMPLETE', reward: total,
      lines: [payLine(), 'ROOMS CLEARED ' + countCleared() + '/' + S.graph.count]
    };
    S.phase = 'result'; S.rt = 0; S.flash = 0.14; S.shake = 3;
    sfx('chest'); delay(0.14, function () { sfx('coin'); });
    emit(po.x, po.y - 8, 26, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 95, up: 40, g: 120, life: 0.8, big: true });
    try {
      if (window.Crew && Crew.addPersonal) Crew.addPersonal(total);
      else if (window.Game && Game.g) Game.g.gold += total;
      if (window.Extras) { Extras.guildXp(S.quest === 'bounty' ? 'souls' : 'hoarders', 45 + S.tier * 20); Extras.stat('journal', 1); }
      if (window.Ammo && Ammo.add) Ammo.add(1);
      if (S.quest === 'dig' && window.Game && Game.completeMapAt) Game.completeMapAt(S.islandId);
    } catch (e) { }
    toast('EXPEDITION COMPLETE  +' + total + ' GOLD', 'gold');
  }
  function defeat() {
    if (S.phase !== 'play') return;
    S.phase = 'defeat'; S.rt = 0; S.shake = 5;
    S.result = { kind: 'defeat', title: 'YOU FELL', lines: ['ROOMS CLEARED ' + countCleared() + '/' + S.graph.count, 'THE DEEP KEEPS ITS GOLD...'], reward: 0 };
    sfx('error');
  }

  /* ------------------------------------------------------------ collision & movement */
  function collideSolids(o, dx, dy, r, hy) {
    var room = S.room; if (!room) return;
    var i, s, rx, ry, rw, rh;
    for (i = 0; i < room.solids.length; i++) {
      s = room.solids[i]; if (s.type !== 'pillar') continue;
      rx = s.x - 7; ry = s.y - 7; rw = 14; rh = 14;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
    for (i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead || !p.solid) continue;
      rx = p.x - 6; ry = p.y - 6; rw = 12; rh = 12;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
    if (room.shrine) {
      rx = room.shrine.x - 6; ry = room.shrine.y - 4; rw = 12; rh = 8;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
  }
  function movePlayer(dx, dy) {
    var P = S.P, room = S.room, r = 6, hy = 5, g;
    if (dx) {
      var nx = P.x + dx;
      if (nx - r < IN_X0) {
        g = doorGate(room, 'W');
        if (g === 'open' && P.y > 167 && P.y < 185) { if (nx < 8) { S.pendingDoor = 'W'; P.x = 8; } else P.x = nx; }
        else { if (g === 'locked') bumpLock(room, 'W'); else if (g === 'gates') bumpGates(room, 'W'); P.x = IN_X0 + r; }
      } else if (nx + r > IN_X1) {
        g = doorGate(room, 'E');
        if (g === 'open' && P.y > 167 && P.y < 185) { if (nx > 472) { S.pendingDoor = 'E'; P.x = 472; } else P.x = nx; }
        else { if (g === 'locked') bumpLock(room, 'E'); else if (g === 'gates') bumpGates(room, 'E'); P.x = IN_X1 - r; }
      } else P.x = nx;
      if (!S.pendingDoor) collideSolids(P, dx, 0, r, hy);
    }
    if (dy && !S.pendingDoor) {
      var ny = P.y + dy;
      if (ny - hy < IN_Y0) {
        g = doorGate(room, 'N');
        if (g === 'open' && P.x > 229 && P.x < 251) { if (ny < 10) { S.pendingDoor = 'N'; P.y = 10; } else P.y = ny; }
        else { if (g === 'locked') bumpLock(room, 'N'); else if (g === 'gates') bumpGates(room, 'N'); P.y = IN_Y0 + hy; }
      } else if (ny + hy > IN_Y1) {
        g = doorGate(room, 'S');
        if (g === 'open' && P.x > 229 && P.x < 251) { if (ny > 312) { S.pendingDoor = 'S'; P.y = 312; } else P.y = ny; }
        else { if (g === 'locked') bumpLock(room, 'S'); else if (g === 'gates') bumpGates(room, 'S'); P.y = IN_Y1 - hy; }
      } else P.y = ny;
      if (!S.pendingDoor) collideSolids(P, 0, dy, r, hy);
    }
    if (!S.pendingDoor) {
      /* pocket pinning: a player standing in a doorway alcove cannot slide into wall tiles */
      if (P.x < IN_X0 + r && !(P.y > 166 && P.y < 186) && !(P.x < IN_X0)) P.x = IN_X0 + r;
      if (P.x > IN_X1 - r && !(P.y > 166 && P.y < 186) && !(P.x > IN_X1)) P.x = IN_X1 - r;
      if (P.y < IN_Y0 + hy && !(P.x > 229 && P.x < 251) && !(P.y < IN_Y0)) P.y = IN_Y0 + hy;
      if (P.y > IN_Y1 - hy && !(P.x > 229 && P.x < 251) && !(P.y > IN_Y1)) P.y = IN_Y1 - hy;
    }
  }
  function moveMob(e, dx, dy) {
    var room = S.room; if (!room) return;
    if (dx) { var ox = e.x; e.x = clamp(e.x + dx, IN_X0 + 6, IN_X1 - 6); collideSolids(e, dx, 0, 5, 5); if (inHazard(room, e.x, e.y)) e.x = ox; }
    if (dy) { var oy = e.y; e.y = clamp(e.y + dy, IN_Y0 + 6, IN_Y1 - 6); collideSolids(e, 0, dy, 5, 5); if (inHazard(room, e.x, e.y)) e.y = oy; }
  }
  function key(s) { return !!S.keys[s]; }
  function moveVec() {
    var l = (S.touch.left || S.hnav.left > 0 || key('KeyA') || key('ArrowLeft')) ? 1 : 0;
    var r = (S.touch.right || S.hnav.right > 0 || key('KeyD') || key('ArrowRight')) ? 1 : 0;
    var u = (S.touch.up || S.hnav.up > 0 || key('KeyW') || key('ArrowUp')) ? 1 : 0;
    var d = (S.touch.down || S.hnav.down > 0 || key('KeyS') || key('ArrowDown')) ? 1 : 0;
    var x = r - l, y = d - u, len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x: x, y: y, len: len };
  }
  /* ------------------------------------------------------------ combat & props */
  function roomPickup(type, x, y, val) {
    if (!S.room) return;
    var ox = (Math.random() * 2 - 1) * 8, oy = (Math.random() * 2 - 1) * 6;
    S.room.pickups.push({ type: type, val: val || 0, x: clamp(x + ox, 30, 450), y: clamp(y + oy, 48, 292), t: 0 });
  }
  function startRoll(dirOrVec) {
    var P = S.P; if (!P || P.roll > 0 || P.rollCd > 0 || S.phase !== 'play' || P.digT > 0) return;
    var x = 0, y = 0;
    if (typeof dirOrVec === 'string') {
      var m = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, v = m[dirOrVec]; if (!v) return; x = v[0]; y = v[1];
    } else if (dirOrVec && dirOrVec.len) { x = dirOrVec.x; y = dirOrVec.y; }
    if (!x && !y) { x = P.fx; y = P.fy; }
    if (!x && !y) { y = 1; }
    P.roll = 0.27; P.rollDir = { x: x, y: y }; P.rollCd = 0.62; P.fx = x; P.fy = y; if (Math.abs(x) > 0.2) P.face = x > 0 ? 1 : -1; P.atk = 0;
    emit(P.x, P.y + 4, 8, { cols: ['#e8dcc0', '#bfb090', '#d9c89b'], speed: 36, up: 6, g: 0, life: 0.4, big: true });
    sfx('step_sand');
  }
  function trySlash() {
    var P = S.P; if (!P || P.roll > 0 || P.atkCd > 0 || P.digT > 0 || S.phase !== 'play') return;
    P.combo = P.comboT > 0 ? (P.combo % 3) + 1 : 1; P.comboT = 0.58; P.atk = 0.2; P.atkDur = 0.2; P.atkCd = 0.3;
    var room = S.room, fx = P.fx, fy = P.fy, dmg = P.combo >= 3 ? 3 : 2, kb = P.combo >= 3 ? 155 : 95, i;
    S.slashes.push({ x: P.x, y: P.y - 4, dx: fx, dy: fy, t: 0.16, dur: 0.16, combo: P.combo });
    sfx('sword');
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var dx = e.x - P.x, dy = (e.y - 6) - P.y, d = Math.hypot(dx, dy) || 1;
      if (d < 42 + e.r && (d < 18 || (dx * fx + dy * fy) / d > 0.32)) damageEnemy(e, dmg, dx / d, dy / d, kb);
    }
    for (i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead) continue;
      var pdx = p.x - P.x, pdy = (p.y - 2) - P.y, pd = Math.hypot(pdx, pdy) || 1;
      if (pd < 38 && (pd < 16 || (pdx * fx + pdy * fy) / pd > 0.3)) damageProp(p, dmg, pdx / pd, pdy / pd);
    }
    for (i = S.eb.length - 1; i >= 0; i--) {
      var b = S.eb[i], bdx = b.x - P.x, bdy = b.y - P.y, bd = Math.hypot(bdx, bdy) || 1;
      if (bd < 40 && (bd < 14 || (bdx * fx + bdy * fy) / bd > 0.3)) { emit(b.x, b.y, 4, { cols: ['#fff6d8', '#ffd166'], speed: 40, g: 0, life: 0.3 }); S.eb.splice(i, 1); }
    }
    S.shake = Math.max(S.shake, 1.2);
  }
  function tryShoot() {
    var P = S.P; if (!P || P.roll > 0 || P.shootCd > 0 || P.digT > 0 || S.phase !== 'play') return;
    if (P.ammo <= 0) { setMsg('OUT OF AMMO - BREAK CRATES', 1.3); sfx('error'); return; }
    P.ammo--; P.shootCd = 0.28;
    var pal = BIOMES[S.biome] || BIOMES.ancient, col = pal.flame[1];
    var bx = P.x + P.fx * 10, by = P.y - 4 + P.fy * 10;
    S.pb.push({ x: bx, y: by, vx: P.fx * 285, vy: P.fy * 285, life: 0.85, dmg: 2, col: col });
    emit(bx, by, 4, { cols: [col, '#fff6d8'], speed: 36, angle: Math.atan2(P.fy, P.fx), spread: 0.9, g: 0, life: 0.18 });
    S.shake = Math.max(S.shake, 1.4); sfx('clunk');
  }
  function damageEnemy(e, dmg, ux, uy, kb) {
    if (!e || e.dead || e.spawnT > 0) return;
    e.hp -= dmg; e.hitT = 0.14; e.kx += (ux || 0) * (kb || 0); e.ky += (uy || 0) * (kb || 0);
    if (e.state === 'lunge') e.state = 'idle';
    emit(e.x, e.y - 6, 5, { cols: ['#ded7be', '#9a927c', '#fff6d8'], speed: 60, up: 20, g: 140, life: 0.35 });
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; e.hitT = 0; sfx('clunk');
      emit(e.x, e.y - 4, 12, { cols: ['#ded7be', '#9a927c', '#fffbe8'], speed: 80, up: 26, g: 160, life: 0.5, big: true });
      if (e.variant === 'gilded') roomPickup('coin', e.x, e.y, 2);
      else if (e.dropCoin) roomPickup('coin', e.x, e.y, 1);
      S.shake = Math.max(S.shake, 2);
      checkRoomClear(S.room);
    } else { S.hitstop = Math.max(S.hitstop, 0.03); sfx('sword'); }
  }
  function destroyProp(p) {
    p.dead = true; p.solid = false; p.hitT = 0.15;
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    emit(p.x, p.y - 4, 12, { cols: [pal.wood, pal.woodHi, pal.woodDk, '#d9c18a'], speed: 80, up: 26, g: 180, life: 0.55, big: true });
    S.shake = Math.max(S.shake, 1.5); sfx('clunk');
    for (var i = 0; i < p.drops.length; i++) {
      var d = p.drops[i]; if (!d) continue;
      if (d === 'coin') roomPickup('coin', p.x, p.y, 1 + ((Math.random() * 2) | 0));
      else if (d === 'ammo') { roomPickup('ammo', p.x, p.y, 3); roomPickup('coin', p.x, p.y, 1); }
      else roomPickup(d, p.x, p.y, 0);
    }
  }
  function damageProp(p, dmg, ux, uy) {
    if (!p || p.dead || S.phase !== 'play') return;
    p.hitT = 0.14;
    if (p.type === 'keg') { if (p.fuse <= 0) { p.fuse = 0.16; sfx('burn'); } return; }
    p.hp -= dmg;
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    emit(p.x, p.y - 4, 5, { cols: [pal.wood, pal.woodHi, pal.woodDk], speed: 55, up: 20, g: 160, life: 0.4 });
    if (p.hp <= 0) destroyProp(p);
    else { sfx('clunk'); S.shake = Math.max(S.shake, 1); }
  }
  function explodeKeg(keg, room) {
    if (keg.dead) return;
    keg.dead = true; keg.solid = false; keg.fuse = 0;
    S.hitstop = Math.max(S.hitstop, 0.04); S.shake = Math.max(S.shake, 5); S.flash = Math.max(S.flash, 0.1);
    S.rings.push({ x: keg.x, y: keg.y, r: 8, max: 48, t: 0, dur: 0.3, col: '#ffd166' });
    S.rings.push({ x: keg.x, y: keg.y, r: 3, max: 30, t: 0, dur: 0.2, col: '#fff2b0' });
    emit(keg.x, keg.y, 24, { cols: ['#ff7a1c', '#ffd166', '#fff2b0', '#3a2a24'], speed: 130, up: 30, g: 120, life: 0.55, big: true });
    sfx('boom');
    var i;
    for (i = S.eb.length - 1; i >= 0; i--) if (dist(S.eb[i].x, S.eb[i].y, keg.x, keg.y) < 48) S.eb.splice(i, 1);
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var ed = dist(e.x, e.y, keg.x, keg.y);
      if (ed < 48) damageEnemy(e, 4, (e.x - keg.x) / (ed || 1), (e.y - keg.y) / (ed || 1), 150);
    }
    var P = S.P, pd = dist(P.x, P.y, keg.x, keg.y);
    if (pd < 46 && P.inv <= 0 && P.roll <= 0 && S.phase === 'play') hurtPlayer(1, keg.x, keg.y);
    for (i = 0; i < room.props.length; i++) {
      var q = room.props[i]; if (q === keg || q.dead) continue;
      var qd = dist(q.x, q.y, keg.x, keg.y);
      if (qd < 46) {
        if (q.type === 'keg') { if (q.fuse <= 0) q.fuse = 0.11; }
        else damageProp(q, 2, (q.x - keg.x) / (qd || 1), (q.y - keg.y) / (qd || 1));
      }
    }
    checkRoomClear(room);
  }
  function runnerBlast(e) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0; var room = S.room;
    S.hitstop = Math.max(S.hitstop, 0.03); S.shake = Math.max(S.shake, 4);
    S.rings.push({ x: e.x, y: e.y, r: 6, max: 36, t: 0, dur: 0.26, col: '#ffb347' });
    emit(e.x, e.y - 4, 16, { cols: ['#ff7a1c', '#ffd166', '#ded7be'], speed: 95, up: 24, g: 140, life: 0.45, big: true });
    sfx('boom');
    var P = S.P, pd = dist(P.x, P.y, e.x, e.y);
    if (pd < 36 && P.inv <= 0 && P.roll <= 0 && S.phase === 'play') hurtPlayer(1, e.x, e.y);
    var i;
    for (i = 0; i < room.enemies.length; i++) { var o = room.enemies[i]; if (o === e || o.dead || o.spawnT > 0) continue; var od = dist(o.x, o.y, e.x, e.y); if (od < 34) damageEnemy(o, 2, (o.x - e.x) / (od || 1), (o.y - e.y) / (od || 1), 110); }
    for (i = 0; i < room.props.length; i++) {
      var q = room.props[i]; if (q.dead) continue; var qd = dist(q.x, q.y, e.x, e.y);
      if (qd < 32) { if (q.type === 'keg') { if (q.fuse <= 0) q.fuse = 0.12; } else damageProp(q, 2, (q.x - e.x) / (qd || 1), (q.y - e.y) / (qd || 1)); }
    }
    checkRoomClear(room);
  }
  function hurtPlayer(dmg, sx, sy, hazard) {
    var P = S.P; if (!P || P.inv > 0 || P.roll > 0 || S.phase !== 'play') return;
    P.hearts = Math.max(0, P.hearts - dmg); P.inv = 1.15; S.shake = Math.max(S.shake, 4); S.flash = Math.max(S.flash, 0.12);
    sfx('burn'); emit(P.x, P.y - 4, 10, { cols: ['#c1121f', '#ff6b6b', '#efe3c6'], speed: 70, up: 20, g: 120, life: 0.45 });
    if (hazard) { setMsg('THE HAZARD BURNS!', 1.2); P.x = P.safeX; P.y = P.safeY; }
    else { var d = dist(P.x, P.y, sx, sy) || 1; P.kx = (P.x - sx) / d * 150; P.ky = (P.y - sy) / d * 150; }
    if (P.hearts <= 0) defeat();
  }
  function collectPickups(room) {
    var P = S.P;
    for (var i = room.pickups.length - 1; i >= 0; i--) {
      var p = room.pickups[i];
      var dx = P.x - p.x, dy = (P.y - 2) - p.y, d = Math.hypot(dx, dy);
      if (d < 34 && d > 0.5) { p.x += dx / d * 96 * 0.016; p.y += dy / d * 96 * 0.016; }
      if (d < 12) {
        room.pickups.splice(i, 1);
        if (p.type === 'coin') { S.gold += (p.val || 1); sfx('coin'); emit(p.x, p.y, 4, { cols: ['#ffd166', '#fff6d8'], speed: 30, up: 16, g: 60, life: 0.3 }); }
        else if (p.type === 'ammo') { var a = p.val || 3; P.ammo = Math.min(P.maxAmmo, P.ammo + a); sfx('pickup'); setMsg('FLINTLOCK AMMO +' + a, 1.0); }
        else if (p.type === 'fruit') {
          if (P.hearts < P.maxHp) { P.hearts++; setMsg('FRUIT +1 HEART', 1.2); } else S.gold += 2;
          sfx('pickup'); emit(p.x, p.y, 6, { cols: ['#c1121f', '#ffd166', '#efe3c6'], speed: 36, up: 16, g: 60, life: 0.35 });
        }
      }
    }
  }
  function interactTarget() {
    var room = S.room, P = S.P; if (!room) return null;
    if (room.payoff && room.payoff.revealed && !room.payoff.claimed && dist(P.x, P.y, room.payoff.x, room.payoff.y) < 36) {
      var lbl = S.quest === 'dig' ? 'DIG THE X' : S.quest === 'bounty' ? 'CLAIM THE BOUNTY' : S.quest === 'riddle' ? 'TURN THE BRASS CIPHER' : 'OPEN THE ANCIENT CACHE';
      return { type: 'payoff', label: lbl };
    }
    if (room.shrine && dist(P.x, P.y, room.shrine.x, room.shrine.y) < 38) return { type: 'shrine', label: room.shrine.used ? 'EMBERS COLD' : 'REST AT CAMPFIRE' };
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i]; if (doorGate(room, d) !== 'locked') continue;
      var sp = DOOR_SPOT[d]; if (dist(P.x, P.y, sp[0], sp[1]) < 32) return { type: 'door', dir: d, label: 'BRASS LOCKED' };
    }
    return null;
  }
  function doInteract(it) {
    if (!it) return;
    if (it.type === 'payoff') { S.P.digT = S.quest === 'dig' ? 0.8 : 0.55; sfx(S.quest === 'dig' ? 'dig' : 'clunk'); setMsg(it.label + '...', 0.9); }
    else if (it.type === 'shrine') {
      var sh = S.room.shrine;
      if (sh.used) { setMsg('THE EMBERS ARE COLD', 1.1); sfx('ui'); }
      else {
        sh.used = true; S.P.hearts = S.P.maxHp; sfx('chest'); S.flash = Math.max(S.flash, 0.08);
        emit(sh.x, sh.y - 8, 22, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 60, up: 36, g: 30, life: 0.8, big: true });
        setMsg('RESTED - HEARTS RESTORED', 1.6);
      }
    } else if (it.type === 'door') { S.lockMsgT = 0; bumpLock(S.room, it.dir); }
  }

  /* ------------------------------------------------------------ per-frame simulation */
  function updateEnemies(room, dt) {
    var P = S.P, list = room.enemies, i, e;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e.dead) { e.deadT += dt; continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.spawnT > 0) {
        e.spawnT -= dt;
        if (e.spawnT <= 0) { e.spawnT = 0; e.state = 'idle'; emit(e.x, e.y - 4, 8, { cols: ['#ded7be', '#9a927c', '#e8dcc0'], speed: 48, up: 18, g: 120, life: 0.4 }); }
        else if (Math.random() < dt * 14) emit(e.x + (Math.random() * 10 - 5), e.y + 4, 1, { cols: ['#e8dcc0', '#b8ad94'], speed: 16, up: 10, g: 0, life: 0.4 });
        continue;
      }
      if (e.kx || e.ky) { moveMob(e, e.kx * dt, e.ky * dt); e.kx *= Math.pow(0.0005, dt); e.ky *= Math.pow(0.0005, dt); if (Math.abs(e.kx) < 4) e.kx = 0; if (Math.abs(e.ky) < 4) e.ky = 0; }
      if (e.hitT > 0) continue;
      var dx = P.x - e.x, dy = (P.y - 2) - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      e.face = dx >= 0 ? 1 : -1;
      if (e.kind === 'grunt' || e.kind === 'captain') {
        if (e.state === 'wind') {
          e.stT -= dt;
          if (e.stT <= 0) { e.state = 'lunge'; e.stT = 0.2; e.lx = e.tx; e.ly = e.ty; sfx('step_stone'); }
        } else if (e.state === 'lunge') {
          e.stT -= dt; moveMob(e, e.lx * 195 * dt, e.ly * 195 * dt);
          if (e.stT <= 0) { e.state = 'idle'; e.cd = e.kind === 'captain' ? 1.1 : 0.95; }
        } else if (e.state === 'fan') {
          e.stT -= dt;
          if (e.stT > 0.16) { e.tx = ux; e.ty = uy; }
          if (e.stT <= 0) {
            e.state = 'idle'; e.cd = 2.1;
            var base = Math.atan2(e.ty, e.tx);
            for (var k = -1; k <= 1; k++) {
              var a = base + k * 0.28;
              S.eb.push({ x: e.x + Math.cos(a) * 8, y: e.y - 4 + Math.sin(a) * 8, vx: Math.cos(a) * 92, vy: Math.sin(a) * 92, life: 2.4, col: '#ffd166' });
            }
            sfx('clunk');
          }
        } else {
          e.cd -= dt;
          if (e.kind === 'captain' && e.cd <= 0 && d > 48) { e.state = 'fan'; e.stT = 0.55; e.tx = ux; e.ty = uy; e.cd = 2.1; }
          else {
            if (d > e.r + 12) moveMob(e, ux * e.spd * dt, uy * e.spd * dt);
            if (d < (e.kind === 'captain' ? 34 : 28) && e.cd <= 0) { e.state = 'wind'; e.stT = e.kind === 'captain' ? 0.5 : 0.42; e.tx = ux; e.ty = uy; }
          }
        }
        if (P.inv <= 0 && P.roll <= 0 && d < e.r + 8) hurtPlayer(1, e.x, e.y);
      } else if (e.kind === 'marksman') {
        if (e.state === 'aim') {
          e.stT -= dt;
          if (e.stT > 0.25) { e.tx = ux; e.ty = uy; }
          if (e.stT <= 0) {
            e.state = 'idle'; e.cd = 1.55 + (e.bob % 0.5);
            var a2 = Math.atan2(e.ty, e.tx);
            S.eb.push({ x: e.x + e.tx * 9, y: e.y - 4 + e.ty * 9, vx: Math.cos(a2) * 96, vy: Math.sin(a2) * 96, life: 2.6, col: e.variant === 'shadow' ? '#c8a0ff' : '#fff2b0' });
            sfx('clunk');
          }
        } else {
          e.cd -= dt;
          if (e.cd <= 0) { e.state = 'aim'; e.stT = 0.8; e.tx = ux; e.ty = uy; }
          else if (d < 86) moveMob(e, -ux * e.spd * dt, -uy * e.spd * dt);
          else if (d > 150) moveMob(e, ux * e.spd * dt, uy * e.spd * dt);
          else { var sgn = (Math.floor(e.bob) & 1) ? 1 : -1; moveMob(e, -uy * sgn * e.spd * 0.7 * dt, ux * sgn * e.spd * 0.7 * dt); }
        }
        if (P.inv <= 0 && P.roll <= 0 && d < e.r + 7) hurtPlayer(1, e.x, e.y);
      } else if (e.kind === 'runner') {
        e.fuse -= dt;
        if (Math.random() < dt * 18) emit(e.x + (Math.random() * 8 - 4), e.y - 12, 1, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 20, up: 26, g: 60, life: 0.3 });
        moveMob(e, ux * e.spd * dt, uy * e.spd * dt);
        if (e.fuse <= 0 || d < 20) runnerBlast(e);
      }
    }
    /* soft separation so packs never stack into one sprite */
    for (i = 0; i < list.length; i++) {
      e = list[i]; if (e.dead || e.spawnT > 0) continue;
      for (var j = i + 1; j < list.length; j++) {
        var o = list[j]; if (o.dead || o.spawnT > 0) continue;
        var ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy);
        if (od > 0.01 && od < 12) { var push = (12 - od) * 0.5; e.x += ox / od * push; e.y += oy / od * push; o.x -= ox / od * push; o.y -= oy / od * push; }
      }
    }
    checkRoomClear(room);
  }
  function pointPillar(room, x, y) {
    for (var i = 0; i < room.solids.length; i++) { var s = room.solids[i]; if (s.type === 'pillar' && Math.abs(x - s.x) < 8 && Math.abs(y - s.y) < 8) return true; }
    return false;
  }
  function updateBullets(room, dt) {
    var P = S.P, i, b;
    for (i = S.pb.length - 1; i >= 0; i--) {
      b = S.pb[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var gone = b.life <= 0 || b.x < IN_X0 || b.x > IN_X1 || b.y < IN_Y0 || b.y > IN_Y1 || pointPillar(room, b.x, b.y);
      if (!gone) {
        for (var e = 0; e < room.enemies.length; e++) { var en = room.enemies[e]; if (en.dead || en.spawnT > 0) continue; if (dist(b.x, b.y, en.x, en.y - 5) < en.r + 5) { damageEnemy(en, b.dmg, b.vx > 0 ? 1 : -1, 0, 90); gone = true; break; } }
      }
      if (!gone) { for (var p = 0; p < room.props.length; p++) { var pr = room.props[p]; if (pr.dead) continue; if (Math.abs(b.x - pr.x) < 9 && Math.abs(b.y - (pr.y - 3)) < 10) { damageProp(pr, 1, b.vx > 0 ? 1 : -1, 0); gone = true; break; } } }
      if (gone) { emit(b.x, b.y, 3, { cols: [b.col || '#ffd166', '#fff6d8'], speed: 36, g: 0, life: 0.22 }); S.pb.splice(i, 1); }
    }
    for (i = S.eb.length - 1; i >= 0; i--) {
      b = S.eb[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var dead = b.life <= 0 || b.x < IN_X0 + 2 || b.x > IN_X1 - 2 || b.y < IN_Y0 + 2 || b.y > IN_Y1 - 2;
      if (!dead && P.inv <= 0 && P.roll <= 0 && dist(b.x, b.y, P.x, P.y - 3) < 9) { hurtPlayer(1, b.x, b.y); dead = true; }
      if (!dead && pointPillar(room, b.x, b.y)) dead = true;
      if (!dead) { for (var q = 0; q < room.props.length; q++) { var pp = room.props[q]; if (pp.dead) continue; if (Math.abs(b.x - pp.x) < 8 && Math.abs(b.y - (pp.y - 3)) < 9) { damageProp(pp, 1, b.vx > 0 ? 1 : -1, 0); dead = true; break; } } }
      if (dead) { emit(b.x, b.y, 3, { cols: [b.col || '#fff2b0', '#fff6d8'], speed: 28, g: 0, life: 0.22 }); S.eb.splice(i, 1); }
    }
  }
  function updateProps(room, dt) {
    for (var i = 0; i < room.props.length; i++) {
      var p = room.props[i]; p.hitT = Math.max(0, p.hitT - dt);
      if (p.dead) continue;
      if (p.type === 'keg' && p.fuse > 0) {
        p.fuse -= dt;
        if (Math.random() < dt * 30) emit(p.x + (Math.random() * 6 - 3), p.y - 8, 1, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 24, up: 26, g: 60, life: 0.3 });
        if (p.fuse <= 0) explodeKeg(p, room);
      }
    }
  }
  function updateSlashes(dt) {
    for (var i = S.slashes.length - 1; i >= 0; i--) { S.slashes[i].t -= dt; if (S.slashes[i].t <= 0) S.slashes.splice(i, 1); }
  }
  function updateAmbient(dt) {
    var room = S.room; if (!room) return;
    if (room.shrine && !room.shrine.used && Math.random() < dt * 10) emit(room.shrine.x + (Math.random() * 8 - 4), room.shrine.y - 10, 1, { cols: ['#ffd166', '#ff8a1c', '#fff2b0'], speed: 12, up: 30, g: -10, life: 0.7 });
    if (room.payoff && room.payoff.revealed && !room.payoff.claimed && Math.random() < dt * 9) emit(room.payoff.x + (Math.random() * 30 - 15), room.payoff.y - 10 + (Math.random() * 6 - 3), 1, { cols: ['#ffd166', '#fff6d8', '#f0d089'], speed: 8, up: 18, g: -6, life: 0.7 });
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    if (room.hazardTiles.length && Math.random() < dt * 6) { var t = room.hazardTiles[(Math.random() * room.hazardTiles.length) | 0]; if (!room.bridgeSet[t.tx + ',' + t.ty]) emit(t.x + 8 + (Math.random() * 10 - 5), t.y + 8, 1, { cols: [pal.hazard.hi, pal.hazard.glow], speed: 8, up: 16, g: 20, life: 0.5 }); }
    if (room.payoff && room.payoff.claimed && Math.random() < dt * 6) emit(room.payoff.x, room.payoff.y - 6, 1, { cols: ['#ffd166', '#fff6d8'], speed: 10, up: 20, g: -10, life: 0.6 });
  }
  function update(dt) {
    if (!S.open) return;
    dt = Math.min(0.05, dt || 0.016);
    S.t += dt; S.rt += dt;
    S.shake = Math.max(0, S.shake - dt * 24); S.flash = Math.max(0, S.flash - dt);
    if (S.wipe > 0) S.wipe = Math.max(0, S.wipe - dt);
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - dt);
    if (S.lockMsgT > 0) S.lockMsgT = Math.max(0, S.lockMsgT - dt);
    updateParts(dt); updateRings(dt); updateSlashes(dt);
    for (var hd in S.hnav) if (S.hnav[hd] > 0) S.hnav[hd] = Math.max(0, S.hnav[hd] - dt);
    for (var ti = S.timers.length - 1; ti >= 0; ti--) {
      S.timers[ti].t -= dt;
      if (S.timers[ti].t <= 0) { var fn = S.timers[ti].fn; S.timers.splice(ti, 1); try { fn(); } catch (e) { } }
    }
    if (S.phase === 'result' || S.phase === 'defeat') { updateAmbient(dt); return; }
    if (S.hitstop > 0) { S.hitstop -= dt; return; }
    var room = S.room, P = S.P; if (!room || !P) return;
    P.inv = Math.max(0, P.inv - dt); P.rollCd = Math.max(0, P.rollCd - dt); P.atkCd = Math.max(0, P.atkCd - dt); P.shootCd = Math.max(0, P.shootCd - dt);
    if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.combo = 0; }
    if (P.atk > 0) P.atk = Math.max(0, P.atk - dt);
    if (P.digT > 0) {
      P.digT -= dt;
      if (Math.random() < dt * 24) emit(P.x + (Math.random() * 10 - 5), P.y + 4, 1, { cols: ['#8a5a30', '#c8935a', '#efe3c6'], speed: 30, up: 30, g: 160, life: 0.4 });
      if (P.digT <= 0) { finishClaim(); return; }
    } else {
      var mv = moveVec();
      if (P.roll > 0) {
        P.roll -= dt; var rd = P.rollDir;
        movePlayer(rd.x * 236 * dt, rd.y * 236 * dt);
        if (Math.random() < dt * 44) emit(P.x, P.y + 5, 1, { cols: ['#e8dcc0', '#bfb090', '#d9c89b'], speed: 14, up: 8, g: 0, life: 0.38 });
      } else {
        if (mv.len) {
          P.fx = mv.x; P.fy = mv.y; if (Math.abs(mv.x) > 0.2) P.face = mv.x > 0 ? 1 : -1;
          P.walk += dt * 10; movePlayer(mv.x * 108 * dt, mv.y * 108 * dt);
        } else P.walk = 0;
      }
      if (!S.pendingDoor && (P.kx || P.ky)) {
        movePlayer(P.kx * dt, P.ky * dt);
        P.kx *= Math.pow(0.0008, dt); P.ky *= Math.pow(0.0008, dt);
        if (Math.abs(P.kx) < 4) P.kx = 0; if (Math.abs(P.ky) < 4) P.ky = 0;
      }
      if (S.pendingDoor) {
        var d = S.pendingDoor; S.pendingDoor = null;
        var nid = room.doors[d];
        if (nid !== undefined) { enterRoom(nid, DIRS[d].opp); return; }
      }
      if (inHazard(room, P.x, P.y)) { if (P.inv <= 0 && P.roll <= 0) hurtPlayer(1, P.x, P.y, true); }
      else { P.safeX = P.x; P.safeY = P.y; }
      collectPickups(room);
      updateProps(room, dt);
      updateEnemies(room, dt);
      updateBullets(room, dt);
      checkUnlocks();
      checkRoomClear(room);
    }
    updateAmbient(dt);
    S.clearedCount = countCleared();
  }
  /* ------------------------------------------------------------ GBA buffer drawing */
  function shadow(g, x, y, rx, ry) {
    g.fillStyle = 'rgba(12,9,7,0.34)';
    x = Math.round(x); y = Math.round(y);
    for (var j = -ry; j <= ry; j++) {
      var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01))));
      if (w > 0) g.fillRect(x - w, y + j, w * 2 + 1, 1);
    }
  }
  function heartIcon(g, x, y, full) {
    var pat = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
    for (var j = 0; j < pat.length; j++) for (var i = 0; i < pat[j].length; i++) {
      if (pat[j].charAt(i) !== '#') continue;
      R(g, full ? OUT : '#3a2a22', x + i - 1, y + j * 1.4 - 1, 1, 1);
    }
    for (var j2 = 0; j2 < pat.length; j2++) for (var i2 = 0; i2 < pat[j2].length; i2++) {
      if (pat[j2].charAt(i2) !== '#') continue;
      R(g, full ? (j2 < 2 ? '#ff7a6a' : '#c1121f') : '#4a342c', x + i2, y + Math.round(j2 * 1.4), 1, 1);
    }
    if (full) { PX(g, '#ffd0c0', x + 1, y + 1); PX(g, '#ffd0c0', x + 2, y + 1); }
  }
  function coinIcon(g, x, y) {
    R(g, OUT, x - 1, y - 1, 9, 9); R(g, BRASS_D, x, y, 7, 7); R(g, BRASS, x + 1, y + 1, 5, 5); R(g, BRASS_L, x + 1, y + 1, 3, 2); PX(g, '#fff6d8', x + 2, y + 1); PX(g, BRASS_D, x + 3, y + 3);
  }
  function cutDoor(g, dir, T, pal) {
    if (dir === 'N') {
      R(g, '#0c0a08', 224, 0, 32, 32);
      g.drawImage(T.floor[0], 224, 16); g.drawImage(T.floor[1], 240, 16); g.drawImage(T.floor[2], 224, 0); g.drawImage(T.floor[3], 240, 0);
      dith(g, '#0c0a08', 224, 0, 32, 9, 6); dith(g, '#0c0a08', 224, 9, 32, 5, 3);
      R(g, pal.metalDk, 224, 0, 2, 32); R(g, pal.metalDk, 254, 0, 2, 32);
    } else if (dir === 'S') {
      R(g, '#0c0a08', 224, 304, 32, 16);
      g.drawImage(T.floor[0], 224, 304); g.drawImage(T.floor[1], 240, 304);
      R(g, OUT, 224, 304, 32, 3); dith(g, '#0c0a08', 224, 307, 32, 5, 5);
      R(g, pal.metalDk, 224, 304, 2, 16); R(g, pal.metalDk, 254, 304, 2, 16);
    } else if (dir === 'W') {
      R(g, '#0c0a08', 0, 160, 16, 32);
      g.drawImage(T.floor[1], 0, 160); g.drawImage(T.floor[2], 0, 176);
      dith(g, '#0c0a08', 0, 160, 8, 32, 6);
      R(g, pal.metalDk, 0, 160, 16, 2); R(g, pal.metalDk, 0, 190, 16, 2);
    } else {
      R(g, '#0c0a08', 464, 160, 16, 32);
      g.drawImage(T.floor[1], 464, 160); g.drawImage(T.floor[2], 464, 176);
      dith(g, '#0c0a08', 472, 160, 8, 32, 6);
      R(g, pal.metalDk, 464, 160, 16, 2); R(g, pal.metalDk, 464, 190, 16, 2);
    }
  }
  function bakeRoomBg(room, pal) {
    var T = tiles(), c = cv(W, H), g = gc(c), x, y, i;
    for (y = 0; y < H; y += 16) for (x = 0; x < W; x += 16) {
      if (x >= 16 && x < 464 && y >= 32 && y < 304) continue;
      if (y === 0) g.drawImage(T.wallCap, x, y);
      else if (y === 16) g.drawImage((x === 0 || x === 464) ? T.wallCap : T.wallFace, x, y);
      else if (y === 304) g.drawImage(T.wallBottom, x, y);
      else g.drawImage((x === 0 || x === 464) ? T.wallSide : T.wallCap, x, y);
    }
    for (var ty = 2; ty <= 18; ty++) for (var tx = 1; tx <= 28; tx++) {
      var v = (tx * 7 + ty * 13 + ((tx * ty) % 5) + room.id * 3) & 3;
      g.drawImage(T.floor[v], tx * 16, ty * 16);
    }
    /* contact shadow under the north wall face and side walls */
    R(g, OUT, 16, 32, 448, 1); dith(g, pal.floorDk, 16, 33, 448, 3, 5);
    dith(g, pal.floorDk, 16, 33, 3, 270, 4); dith(g, pal.floorDk, 461, 33, 3, 270, 4);
    R(g, OUT, 15, 32, 1, 272); R(g, OUT, 464, 32, 1, 272); R(g, OUT, 16, 303, 448, 1);
    for (i = 0; i < DIR_LIST.length; i++) { var d = DIR_LIST[i]; if (room.doors[d] !== undefined) cutDoor(g, d, T, pal); }
    /* hazard tiles (frame 0 baked, frame 1 alternates live) */
    if (room.hazardTiles.length) {
      R(g, '#0c0a08', 112, 143, 258, 50);
      dith(g, pal.hazard.deep, 112, 140, 258, 4, 8); dith(g, pal.hazard.deep, 112, 192, 258, 4, 8);
      for (i = 0; i < room.hazardTiles.length; i++) { var hz = room.hazardTiles[i]; g.drawImage(T.hazard[0], hz.x, hz.y); }
    }
    /* bridge planks over hazard */
    for (i = 0; i < room.bridgeTiles.length; i++) {
      var bt = room.bridgeTiles[i];
      g.globalAlpha = 0.45; R(g, '#060504', bt.x, bt.y + 14, 16, 3); g.globalAlpha = 1;
      g.drawImage(T.bridge, bt.x, bt.y);
      R(g, OUT, bt.x, bt.y, 1, 16); R(g, OUT, bt.x + 15, bt.y, 1, 16);
      R(g, OUT, bt.x, bt.y, 16, 1); R(g, OUT, bt.x, bt.y + 15, 16, 1);
    }
    /* doorway threshold strips & brass studs */
    if (room.doors.N !== undefined) { R(g, pal.metalDk, 226, 32, 28, 3); R(g, pal.metalHi, 226, 32, 28, 1); R(g, pal.brass, 234, 35, 12, 1); }
    if (room.doors.S !== undefined) { R(g, pal.metalDk, 226, 301, 28, 3); R(g, pal.metalHi, 226, 301, 28, 1); R(g, pal.brass, 234, 300, 12, 1); }
    if (room.doors.W !== undefined) { R(g, pal.metalDk, 16, 162, 3, 28); R(g, pal.metalHi, 16, 162, 1, 28); R(g, pal.brass, 19, 170, 1, 12); }
    if (room.doors.E !== undefined) { R(g, pal.metalDk, 461, 162, 3, 28); R(g, pal.metalHi, 461, 162, 1, 28); R(g, pal.brass, 460, 170, 1, 12); }
    /* buried X pedestal plate in the vault room */
    if (room.payoff) {
      var cx = room.payoff.x, cy = room.payoff.y;
      R(g, OUT, cx - 18, cy - 5, 36, 18);
      dith(g, pal.floorDk, cx - 20, cy + 4, 40, 6, 6);
      R(g, pal.wallFaceDk, cx - 17, cy - 4, 34, 15); R(g, pal.wallFace, cx - 16, cy - 5, 32, 7); R(g, pal.wallFaceHi, cx - 15, cy - 6, 30, 2);
      R(g, pal.wallFaceDk, cx - 13, cy + 8, 26, 4); R(g, pal.wallFace, cx - 12, cy + 8, 24, 2); dith(g, pal.wallFaceDk, cx - 12, cy + 2, 24, 5, 5);
      line(g, cx - 7, cy - 2, cx + 7, cy + 6, OUT, 3); line(g, cx + 7, cy - 2, cx - 7, cy + 6, OUT, 3);
      line(g, cx - 7, cy - 2, cx + 7, cy + 6, pal.brass, 2); line(g, cx + 7, cy - 2, cx - 7, cy + 6, pal.brass, 2);
      PX(g, pal.brassHi, cx - 5, cy - 2); PX(g, pal.brassHi, cx + 4, cy - 2); PX(g, pal.brassHi, cx, cy + 2);
    }
    return c;
  }

  function drawGate(g, room, dir, pal) {
    var gate = doorGate(room, dir); if (gate === 'none') return;
    var T = tiles(), pos = DOOR_GRATE[dir], vert = dir === 'W' || dir === 'E';
    if (gate === 'gates' || gate === 'locked') {
      var sp = vert ? T.grateV : T.grateH, k;
      if (vert) { for (k = pos.y; k < pos.y + pos.h; k += 16) g.drawImage(sp, pos.x, k); }
      else { for (k = pos.x; k < pos.x + pos.w; k += 16) g.drawImage(sp, k, pos.y); }
      /* iron frame lip */
      if (!vert) { R(g, OUT, pos.x, dir === 'N' ? 29 : pos.y, pos.w, 2); R(g, pal.metalDk, pos.x, dir === 'N' ? 29 : pos.y, pos.w, 1); }
      else { R(g, OUT, dir === 'W' ? 13 : pos.x, pos.y, 2, pos.h); }
      if (gate === 'locked') {
        var lx = pos.x + pos.w / 2, ly = pos.y + pos.h / 2;
        if (dir === 'N') ly = pos.y + 21; else if (dir === 'S') ly = pos.y + 6; else if (dir === 'W') lx = pos.x + 6; else lx = pos.x + pos.w - 6;
        R(g, OUT, lx - 6, ly - 6, 12, 12); R(g, pal.brassDk, lx - 5, ly - 5, 10, 10); R(g, pal.brass, lx - 4, ly - 4, 8, 8); R(g, pal.brassHi, lx - 3, ly - 4, 5, 2);
        R(g, OUT, lx - 2, ly - 1, 4, 4); PX(g, '#1a1410', lx - 1, ly); PX(g, pal.brassHi, lx - 4, ly + 3);
      }
    } else {
      /* open: raised lintel grooves */
      if (!vert) { R(g, pal.metalDk, pos.x, dir === 'N' ? 1 : pos.y + 1, pos.w, 2); R(g, pal.metalHi, pos.x, dir === 'N' ? 3 : pos.y + 3, pos.w, 1); }
      else { R(g, pal.metalDk, dir === 'W' ? 1 : pos.x + 1, pos.y, 2, pos.h); R(g, pal.metalHi, dir === 'W' ? 3 : pos.x + 3, pos.y, 1, pos.h); }
    }
  }
  function drawMinimap(g) {
    var mx = MINIMAP.x, my = MINIMAP.y, mw = MINIMAP.w, mh = MINIMAP.h;
    R(g, OUT, mx - 2, my - 2, mw + 4, mh + 4);
    R(g, PARCH_D, mx - 1, my - 1, mw + 2, mh + 2);
    R(g, PARCH, mx, my, mw, mh);
    dith(g, PARCH_D, mx, my, mw, mh, 4); dith(g, PARCH_L, mx + 8, my + 10, mw - 16, 18, 4);
    R(g, '#6a4a2a', mx, my, 3, 3); R(g, '#6a4a2a', mx + mw - 3, my, 3, 3); R(g, '#6a4a2a', mx, my + mh - 3, 3, 3); R(g, '#6a4a2a', mx + mw - 3, my + mh - 3, 3, 3);
    R(g, BRASS_D, mx + 2, my + 11, mw - 4, 1); R(g, PARCH_D, mx + 2, my + 12, mw - 4, 1);
    text(g, 'MAP', mx + mw / 2, my + 2, { align: 'center', color: 'ink', shadow: null });
    var gr = S.graph; if (!gr) return;
    var vis = {}, minX = 99, maxX = -1, minY = 99, maxY = -1, i;
    for (i = 0; i < gr.nodes.length; i++) {
      var n = gr.nodes[i]; if (!S.rooms[i].visited) continue;
      vis[i] = 1; if (n.gx < minX) minX = n.gx; if (n.gx > maxX) maxX = n.gx; if (n.gy < minY) minY = n.gy; if (n.gy > maxY) maxY = n.gy;
    }
    if (!vis[S.roomId]) { vis[S.roomId] = 1; minX = maxX = gr.nodes[S.roomId].gx; minY = maxY = gr.nodes[S.roomId].gy; }
    var gw = maxX - minX + 1, gh = maxY - minY + 1;
    var cell = Math.min(Math.floor((mw - 12) / gw), Math.floor((mh - 26) / gh), 13);
    if (cell < 7) cell = 7;
    var size = Math.max(5, cell - 3);
    var ox = mx + Math.round((mw - gw * cell) / 2) + Math.round(cell / 2);
    var oy = my + 15 + Math.round(((mh - 17) - gh * cell) / 2) + Math.round(cell / 2);
    function pp(n) { return [ox + (n.gx - minX) * cell, oy + (n.gy - minY) * cell]; }
    /* doorway links */
    for (i = 0; i < gr.nodes.length; i++) {
      if (!vis[i]) continue;
      var na = gr.nodes[i], pa = pp(na);
      for (var di = 0; di < DIR_LIST.length; di++) {
        var nid = na.doors[DIR_LIST[di]]; if (nid === undefined || !vis[nid] || nid < i) continue;
        var pb = pp(gr.nodes[nid]);
        line(g, pa[0], pa[1], pb[0], pb[1], '#3a2a16', 3); line(g, pa[0], pa[1], pb[0], pb[1], '#d9c18a', 1);
      }
    }
    /* room cells */
    for (i = 0; i < gr.nodes.length; i++) {
      if (!vis[i]) continue;
      var r = S.rooms[i], p = pp(gr.nodes[i]), hs = Math.floor(size / 2);
      var x0 = p[0] - hs, y0 = p[1] - hs;
      R(g, OUT, x0 - 1, y0 - 1, size + 2, size + 2);
      R(g, r.cleared ? (i === S.roomId ? '#e6c777' : '#d9bd82') : '#a98e5c', x0, y0, size, size);
      R(g, r.cleared ? '#f4e4b4' : '#c4ab78', x0, y0, size, 2);
      dith(g, '#8a6a3a', x0, y0 + Math.floor(size / 2), size, Math.ceil(size / 2), 5);
      if (r.cleared && i !== gr.targetId) {
        line(g, x0 + 1, y0 + hs, x0 + hs, y0 + size - 2, '#3f6a2a', 2); line(g, x0 + hs, y0 + size - 2, x0 + size - 2, y0 + 1, '#3f6a2a', 2);
      }
      if (r.type === 'shrine') { PX(g, '#ff8a1c', x0 + hs, y0 + hs - 1); PX(g, '#ffd166', x0 + hs, y0 + hs); PX(g, '#ff8a1c', x0 + hs - 1, y0 + hs + 1); PX(g, '#ff8a1c', x0 + hs + 1, y0 + hs + 1); }
      if (r.type === 'alcove') { PX(g, BRASS, x0 + hs, y0 + hs); R(g, BRASS, x0 + hs - 2, y0 + hs - 2, 5, 1); R(g, BRASS, x0 + hs - 2, y0 + hs + 2, 5, 1); }
      /* target deep room: red X / skull mark */
      if (i === gr.targetId) {
        var cx = x0 + hs, cy = y0 + hs;
        line(g, cx - 3, cy - 3, cx + 3, cy + 3, OUT, 3); line(g, cx + 3, cy - 3, cx - 3, cy + 3, OUT, 3);
        line(g, cx - 3, cy - 3, cx + 3, cy + 3, '#b3241a', 1); line(g, cx + 3, cy - 3, cx - 3, cy + 3, '#b3241a', 1);
        if (r.cleared) { R(g, '#fff6d8', cx - 2, cy - 2, 2, 2); R(g, '#fff6d8', cx + 1, cy - 2, 2, 2); }
      }
      /* locked door notch */
      if (r.lock) { for (var lk in r.lock) if (r.lock.hasOwnProperty(lk) && r.lock[lk] > S.clearedCount) { PX(g, '#c9a13a', p[0], p[1] - hs - 2); PX(g, '#f0d089', p[0] + 1, p[1] - hs - 2); PX(g, '#c9a13a', p[0], p[1] + hs + 2); PX(g, '#c9a13a', p[0] + hs + 2, p[1]); PX(g, '#c9a13a', p[0] - hs - 2, p[1]); } }
    }
    /* current room dot */
    var cn = gr.nodes[S.roomId]; if (cn && vis[S.roomId]) {
      var cp = pp(cn);
      R(g, OUT, cp[0] - 3, cp[1] - 3, 6, 6); R(g, '#c1121f', cp[0] - 2, cp[1] - 2, 4, 4); PX(g, '#ffb0a0', cp[0] - 1, cp[1] - 2);
    }
  }
  function drawResult(g) {
    var r = S.result; if (!r) return;
    var u = ui();
    g.fillStyle = 'rgba(10,8,7,0.58)'; g.fillRect(0, 0, W, H);
    var bw = 150, bh = Math.max(28, Math.min(56, u)), gap = 8;
    var w = 316, h = 128 + bh + 10, x = (W - w) / 2, y = Math.round((H - h) / 2) - 6;
    S.panel = { x: x - 2, y: y - 2, w: w + 4, h: h + 4 };
    R(g, OUT, x - 2, y - 2, w + 4, h + 4); R(g, '#2b2119', x, y, w, h);
    R(g, BRASS_D, x, y, w, 2); R(g, BRASS, x, y + 2, w, 1); R(g, BRASS_D, x, y + h - 3, w, 3);
    for (var sx2 = x + 3; sx2 < x + w - 3; sx2 += 12) { PX(g, BRASS_L, sx2, y + 4); PX(g, BRASS_D, sx2 + 1, y + 5); }
    dith(g, '#3a2d20', x + 2, y + 6, w - 4, 14, 5);
    text(g, r.title, 240, y + 12, { align: 'center', color: r.kind === 'complete' ? 'brass' : 'red', scale: 2, shadow: 'dark' });
    R(g, BRASS_D, x + 40, y + 36, w - 80, 1); R(g, BRASS_L, x + 60, y + 37, w - 120, 1);
    for (var i = 0; i < r.lines.length; i++) {
      text(g, r.lines[i], 240, y + 46 + i * 15, { align: 'center', color: i === 0 ? (r.kind === 'complete' ? 'gold' : 'bone') : 'steel', shadow: 'dark' });
    }
    if (r.kind === 'complete' && r.reward > 0) { coinIcon(g, 204, y + 96); text(g, 'REWARD  +' + r.reward + ' GOLD', 216, y + 96, { color: 'gold', shadow: 'dark' }); }
    var by = y + h - bh - 10;
    if (r.kind === 'complete') {
      S.btnLeave = { x: 240 - bw / 2, y: by, w: bw, h: bh, label: 'LEAVE EXPEDITION' };
      drawBtn(g, S.btnLeave, true);
      S.btnRetry = null;
    } else {
      S.btnRetry = { x: 240 - bw - gap / 2, y: by, w: bw, h: bh, label: 'RETRY' };
      S.btnLeave = { x: 240 + gap / 2, y: by, w: bw, h: bh, label: 'LEAVE' };
      drawBtn(g, S.btnRetry, true); drawBtn(g, S.btnLeave, false);
    }
  }
  function drawBtn(g, b, primary) {
    R(g, OUT, b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    R(g, primary ? BRASS_D : '#4a525a', b.x, b.y, b.w, b.h);
    R(g, primary ? BRASS : '#7a8792', b.x, b.y, b.w, b.h - 4);
    R(g, primary ? BRASS_L : STEEL_L, b.x + 1, b.y + 1, b.w - 2, 2);
    dith(g, primary ? BRASS_D : '#3a444c', b.x, b.y + b.h - 8, b.w, 5, 6);
    R(g, primary ? '#6a4e18' : '#2f363c', b.x, b.y + b.h - 3, b.w, 3);
    PX(g, primary ? '#fff6d8' : STEEL_L, b.x + 3, b.y + 3); PX(g, primary ? '#fff6d8' : STEEL_L, b.x + b.w - 4, b.y + 3);
    var ty = b.y + Math.round((b.h - 10) / 2) - (b.h > 40 ? 1 : 0);
    text(g, b.label, b.x + b.w / 2, ty, { align: 'center', color: primary ? 'ink' : 'bone', shadow: primary ? null : 'dark' });
  }
  function cssScaleNow() {
    try {
      var vw = (window.Viewport && Viewport.w) || W;
      var cn = document.getElementById('screen') || document.querySelector('canvas');
      if (!cn) return 1;
      var r = cn.getBoundingClientRect(); if (!r.width) return 1;
      return r.width / vw;
    } catch (e) { return 1; }
  }
  function ui() { var sc = cssScaleNow(); return Math.max(28, Math.min(56, Math.ceil(44 / (sc || 1)))); }

  function drawGBA() {
    var g = gctx; if (!g) return;
    var room = S.room, P = S.P, pal = BIOMES[S.biome] || BIOMES.ancient, T = tiles(), i, j;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = pal.backdrop; g.fillRect(0, 0, W, H);
    var sx = 0, sy = 0;
    if (S.shake > 0.25) { sx = Math.round((Math.random() * 2 - 1) * S.shake); sy = Math.round((Math.random() * 2 - 1) * S.shake); }
    g.save(); g.translate(sx, sy);
    if (!room || !P) { g.restore(); return; }
    if (!room.bg) room.bg = bakeRoomBg(room, pal);
    g.drawImage(room.bg, 0, 0);
    /* animated hazard frame */
    if (room.hazardTiles.length && (Math.floor(S.t * 3) & 1)) {
      for (i = 0; i < room.hazardTiles.length; i++) { var ht = room.hazardTiles[i]; if (room.bridgeSet[ht.tx + ',' + ht.ty]) continue; g.drawImage(T.hazard[1], ht.x, ht.y); }
    }
    /* wall braziers (2-frame flicker) */
    var bf = (Math.floor(S.t * 7) & 1);
    var bx = [48, 172, 296];
    for (i = 0; i < bx.length; i++) g.drawImage(T.brazier[bf], bx[i] - 8, 7);
    /* contact shadows */
    for (i = 0; i < room.solids.length; i++) { var s = room.solids[i]; if (s.type === 'pillar') shadow(g, s.x, s.y + 9, 11, 4); }
    for (i = 0; i < room.props.length; i++) { var pr = room.props[i]; if (!pr.dead) shadow(g, pr.x, pr.y + 6, 9, 3); }
    if (room.shrine) shadow(g, room.shrine.x, room.shrine.y + 7, 13, 4);
    /* pillars */
    for (i = 0; i < room.solids.length; i++) { var sp = room.solids[i]; if (sp.type === 'pillar') g.drawImage(T.pillar, sp.x - 9, sp.y - 13); }
    /* shrine campfire */
    if (room.shrine) {
      var sh = room.shrine, bx0 = sh.x, by0 = sh.y;
      R(g, OUT, bx0 - 10, by0 - 2, 20, 9); R(g, pal.wallFaceDk, bx0 - 9, by0 - 1, 18, 7); R(g, pal.wallFaceHi, bx0 - 8, by0 - 2, 16, 2);
      line(g, bx0 - 7, by0 + 4, bx0 + 6, by0 - 3, OUT, 4); line(g, bx0 + 7, by0 + 4, bx0 - 6, by0 - 3, OUT, 4);
      line(g, bx0 - 7, by0 + 4, bx0 + 6, by0 - 3, pal.wood, 2); line(g, bx0 + 7, by0 + 4, bx0 - 6, by0 - 3, pal.woodHi, 2);
      if (!sh.used) {
        var fl = pal.flame, f2 = Math.floor(S.t * 9) % 3;
        R(g, fl[0], bx0 - 6, by0 - 12, 12, 10); R(g, fl[0], bx0 - 4, by0 - 17 - f2, 8, 7); R(g, fl[0], bx0 - 2, by0 - 21 - f2, 4, 5);
        PX(g, fl[0], bx0 - 8, by0 - 14); PX(g, fl[0], bx0 + 7, by0 - 13);
        R(g, fl[1], bx0 - 4, by0 - 12, 8, 8); R(g, fl[1], bx0 - 2, by0 - 17 - f2, 4, 7);
        R(g, fl[2], bx0 - 2, by0 - 10, 4, 6); R(g, fl[2], bx0 - 1, by0 - 15 - f2, 2, 5);
        dithDisc(g, fl[1], bx0, by0 - 14, 26, 4);
      } else { R(g, '#3a2a22', bx0 - 5, by0 - 4, 10, 3); PX(g, '#c1121f', bx0 - 3, by0 - 3); PX(g, '#c1121f', bx0 + 2, by0 - 2); }
    }
    /* props */
    for (i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead) continue;
      if (p.type === 'keg' && p.fuse > 0) {
        var pul = (Math.floor(S.t * 30) & 1);
        dithDisc(g, pul ? '#fff2b0' : '#ff7a1c', p.x, p.y - 2, 12 + pul * 2, 8);
        g.globalAlpha = 0.5; g.drawImage(T.keg, p.x - 8 - (pul ? 1 : 0), p.y - 16); g.globalAlpha = 1;
      }
      g.drawImage(propSprite(p.type), p.x - 8 - (p.hitT > 0 ? 1 : 0), p.y - 14 - (p.hitT > 0 ? 1 : 0));
      if (p.hitT > 0) { R(g, 'rgba(255,255,255,0.55)', p.x - 5, p.y - 10, 8, 2); }
    }
    /* pickups */
    for (i = 0; i < room.pickups.length; i++) {
      var pk = room.pickups[i], bob = Math.round(Math.sin(S.t * 5 + pk.x) * 1.5), py = pk.y - 4 + bob;
      shadow(g, pk.x, pk.y + 3, 5, 2);
      if (pk.type === 'coin') { R(g, OUT, pk.x - 4, py - 4, 8, 8); R(g, BRASS_D, pk.x - 3, py - 3, 6, 6); R(g, BRASS, pk.x - 2, py - 2, 4, 4); R(g, BRASS_L, pk.x - 2, py - 2, 2, 2); }
      else if (pk.type === 'ammo') { R(g, OUT, pk.x - 5, py - 4, 10, 8); R(g, '#4a525a', pk.x - 4, py - 3, 8, 6); R(g, '#9aa7b2', pk.x - 3, py - 2, 4, 2); R(g, BRASS, pk.x - 1, py, 3, 2); PX(g, BRASS_L, pk.x, py); }
      else { R(g, OUT, pk.x - 4, py - 4, 8, 8); R(g, '#c1121f', pk.x - 3, py - 3, 6, 6); R(g, '#e2443a', pk.x - 2, py - 2, 2, 2); R(g, '#6f9a4a', pk.x, py - 5, 2, 2); PX(g, '#ffd166', pk.x - 1, py - 3); }
    }
    /* vault payoff: glowing X / chest / cipher */
    if (room.payoff && room.payoff.revealed) {
      var po = room.payoff, gl = (Math.floor(S.t * 6) & 1);
      if (!po.claimed) {
        dithDisc(g, '#ffd166', po.x, po.y - 2, 26 + gl * 3, 5); ring(g, po.x, po.y - 2, 18 + gl * 2, 16 + gl * 2, BRASS_L);
      }
      if (S.quest === 'riddle' && !po.claimed) {
        var cy2 = po.y - 16;
        shadow(g, po.x, po.y - 6, 10, 3);
        disc(g, po.x, cy2, 10, OUT); disc(g, po.x, cy2, 9, BRASS_D); disc(g, po.x, cy2, 7, BRASS); disc(g, po.x, cy2, 4, BRASS_D);
        PX(g, BRASS_L, po.x - 5, cy2 - 5); PX(g, BRASS_L, po.x - 4, cy2 - 6); R(g, '#fff6d8', po.x - 1, cy2 - 1, 2, 2);
        for (j = 0; j < 4; j++) { var ra = j * Math.PI / 2 + S.t; PX(g, '#3a2a16', po.x + Math.round(Math.cos(ra) * 7), cy2 + Math.round(Math.sin(ra) * 7)); }
      } else {
        g.drawImage(po.claimed ? ART.chestOpen : ART.chest, po.x - 11, po.y - 22 + (po.claimed ? 0 : gl));
        if (!po.claimed && gl) { PX(g, '#fff6d8', po.x - 2, po.y - 18); PX(g, '#fff6d8', po.x + 4, po.y - 9); }
      }
    }
    /* gates / locks */
    for (i = 0; i < DIR_LIST.length; i++) { var gd = DIR_LIST[i]; if (room.doors[gd] !== undefined) drawGate(g, room, gd, pal); }
    /* enemy telegraphs */
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead) continue;
      if (e.spawnT > 0) {
        var tt = 1 - e.spawnT / 0.72; tt = clamp(tt, 0, 1);
        var rr = Math.round(4 + (1 - tt) * 9);
        ring(g, e.x, e.y, rr + 2, rr, OUT); ring(g, e.x, e.y, rr, rr - 2, e.variant === 'shadow' ? '#a97aca' : e.variant === 'gilded' ? '#ffd166' : '#d9b26a');
        dithDisc(g, e.variant === 'shadow' ? '#6a3f8a' : '#d9b26a', e.x, e.y, 8, 4 + Math.floor(tt * 5));
        R(g, '#ded7be', e.x - 3, e.y - 1, 5, 2); R(g, '#9a927c', e.x + 1, e.y - 2, 4, 2);
        continue;
      }
      if (e.state === 'wind') {
        line(g, e.x, e.y - 28, e.x + e.tx * 24, e.y - 28 + e.ty * 24, OUT, 3); line(g, e.x, e.y - 28, e.x + e.tx * 24, e.y - 28 + e.ty * 24, '#ffd166', 1);
      }
      if (e.kind === 'marksman' && e.state === 'aim') {
        var acol = e.variant === 'shadow' ? '#c8a0ff' : '#ff5a4a';
        for (var k = 12; k < 150; k += 7) {
          var lx = e.x + e.tx * k, ly = e.y - 4 + e.ty * k;
          if (lx < IN_X0 || lx > IN_X1 || ly < IN_Y0 || ly > IN_Y1 || pointPillar(room, lx, ly)) break;
          R(g, acol, lx - 1, ly - 1, 3, 3); PX(g, '#fff6d8', lx, ly);
        }
        dithDisc(g, acol, e.x + e.tx * 8, e.y - 4 + e.ty * 8, 5, 8);
      }
    }
    /* dead enemy fade */
    for (i = 0; i < room.enemies.length; i++) {
      var de = room.enemies[i]; if (!de.dead || de.deadT > 0.3) continue;
      var dspr = enemySpr(de.kind, de.variant, false);
      g.globalAlpha = Math.max(0, 1 - de.deadT / 0.3) * 0.7;
      g.drawImage(dspr, Math.round(de.x - dspr.width / 2), Math.round(de.y - dspr.height + 2 + de.deadT * 20));
      g.globalAlpha = 1;
    }
    /* live enemies */
    for (i = 0; i < room.enemies.length; i++) {
      var en = room.enemies[i]; if (en.dead || en.spawnT > 0) continue;
      shadow(g, en.x, en.y + 3, en.kind === 'captain' ? 10 : 8, 3);
      var wind = en.state === 'wind' || en.state === 'fan' || (en.kind === 'runner' && en.fuse < 1.0) || (en.state === 'aim' && en.stT < 0.3);
      var es = enemySpr(en.kind, en.variant, wind);
      var bob2 = Math.round(Math.sin(S.t * 6 + en.bob) * 1);
      var ex = Math.round(en.x - es.width / 2), ey = Math.round(en.y - es.height + 1 + bob2);
      if (en.state === 'lunge') ey += 1;
      if (en.hitT > 0) { g.globalAlpha = 0.85; g.drawImage(es, ex, ey - 1); g.globalAlpha = 1; R(g, 'rgba(255,255,255,0.6)', ex + 4, ey + 3, es.width - 8, 3); }
      else g.drawImage(es, ex, ey);
      if (en.state === 'wind' || en.state === 'fan') { R(g, OUT, en.x - 4, en.y - es.height - 12, 8, 13); R(g, '#ffd166', en.x - 2, en.y - es.height - 10, 4, 6); R(g, '#ffd166', en.x - 2, en.y - es.height - 3, 4, 3); }
      if (en.maxHp > 2 && en.hp < en.maxHp) {
        var bw2 = en.kind === 'captain' ? 26 : 16, bx2 = Math.round(en.x - bw2 / 2), by2 = en.y - es.height - 5;
        R(g, OUT, bx2 - 1, by2 - 1, bw2 + 2, 4); R(g, '#3a1512', bx2, by2, bw2, 2); R(g, '#e2443a', bx2, by2, Math.max(1, Math.round(bw2 * en.hp / en.maxHp)), 2);
      }
    }
    /* player */
    var rolling = P.roll > 0;
    shadow(g, P.x, P.y + 5, rolling ? 9 : 8, 3);
    var blink = P.inv > 0 && !rolling && (Math.floor(S.t * 22) & 1);
    if (!blink) {
      if (rolling) { g.drawImage(ART.roll, Math.round(P.x - 7), Math.round(P.y - 8)); }
      else {
        var hs = heroSpr(), hb = (moveVec().len && Math.floor(S.t * 10) & 1) ? 1 : 0;
        if (P.face < 0) { g.save(); g.translate(Math.round(P.x), 0); g.scale(-1, 1); g.drawImage(hs, -8, Math.round(P.y - 20 + hb)); g.restore(); }
        else g.drawImage(hs, Math.round(P.x - 8), Math.round(P.y - 20 + hb));
      }
    }
    /* bullets */
    for (i = 0; i < S.pb.length; i++) {
      var b = S.pb[i];
      dithDisc(g, b.col || '#ffd166', b.x - b.vx * 0.02, b.y - b.vy * 0.02, 4, 6);
      R(g, OUT, Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6); R(g, b.col || '#ffd166', Math.round(b.x) - 2, Math.round(b.y) - 2, 4, 4); R(g, '#fff6d8', Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
    }
    for (i = 0; i < S.eb.length; i++) {
      var eb = S.eb[i];
      dithDisc(g, eb.col || '#fff2b0', eb.x, eb.y, 6, 9);
      R(g, OUT, Math.round(eb.x) - 3, Math.round(eb.y) - 3, 6, 6); R(g, eb.col || '#fff2b0', Math.round(eb.x) - 2, Math.round(eb.y) - 2, 4, 4); R(g, '#ffffff', Math.round(eb.x) - 1, Math.round(eb.y) - 1, 2, 2);
    }
    /* sword arcs */
    for (i = 0; i < S.slashes.length; i++) {
      var sl = S.slashes[i], sp2 = 1 - sl.t / sl.dur, ang = Math.atan2(sl.dy, sl.dx), R0 = 44 - (1 - sp2) * 6, a0 = ang - 1.15 + sp2 * 0.5, a1 = ang + 1.15 - sp2 * 0.5;
      for (var ri = 0; ri < 3; ri++) {
        var rr2 = R0 - ri * 6 - (1 - sp2) * 9;
        if (rr2 < 8) continue;
        var col = ri === 0 ? OUT : ri === 1 ? (sl.combo === 3 ? '#ffe28a' : '#fff6d8') : (sl.combo === 3 ? '#ffd166' : '#c5d0d8');
        for (var kk = 0; kk <= 12; kk++) {
          var aa = a0 + (a1 - a0) * kk / 12, ax = sl.x + Math.cos(aa) * rr2, ay = sl.y + Math.sin(aa) * rr2;
          if (ri === 0) R(g, OUT, ax - 2, ay - 2, 4, 4); else R(g, col, ax - 1, ay - 1, 2, 2);
        }
      }
    }
    /* particles */
    for (i = 0; i < S.parts.length; i++) {
      var pt = S.parts[i], ps = pt.l < pt.m * 0.35 ? 1 : pt.s;
      R(g, pt.c, Math.round(pt.x), Math.round(pt.y), ps, ps);
    }
    /* blast rings */
    for (i = 0; i < S.rings.length; i++) {
      var rg = S.rings[i], rk = rg.t / rg.dur, rad = Math.round(rg.r + (rg.max - rg.r) * rk);
      if (rad < 2) continue;
      ring(g, rg.x, rg.y, rad, Math.max(0, rad - 4), '#fff6d8');
      if (rad > 4) ring(g, rg.x, rg.y, rad - 1, Math.max(0, rad - 3), rg.col);
    }
    g.restore();
    /* ---- HUD (no shake) ---- */
    R(g, OUT, 6, 4, 136, 32); R(g, '#2b2119', 7, 5, 134, 30); R(g, BRASS_D, 7, 5, 134, 1); R(g, BRASS, 7, 6, 134, 1); R(g, '#5a4520', 7, 34, 134, 1);
    PX(g, BRASS_L, 9, 7); PX(g, BRASS_L, 138, 7);
    for (i = 0; i < P.maxHp; i++) heartIcon(g, 13 + i * 13, 9, i < P.hearts);
    /* ammo pips */
    for (i = 0; i < P.maxAmmo; i++) {
      var ax2 = 13 + (i % 6) * 9, ay2 = 21 + Math.floor(i / 6) * 7;
      if (i < P.ammo) { R(g, OUT, ax2 - 1, ay2 - 1, 7, 6); R(g, BRASS, ax2, ay2, 5, 4); R(g, BRASS_L, ax2, ay2, 3, 2); PX(g, '#fff6d8', ax2 + 1, ay2 + 1); }
      else { R(g, '#3a2e24', ax2, ay2 + 1, 5, 3); PX(g, '#1e1712', ax2 + 1, ay2 + 2); }
    }
    coinIcon(g, 76, 22); text(g, 'x' + S.gold, 86, 22, { color: 'gold', shadow: 'dark' });
    if (P.ammo <= 2 && (Math.floor(S.t * 4) & 1)) text(g, 'LOW AMMO', 108, 22, { color: 'red', shadow: 'dark' });
    drawMinimap(g);
    /* room counter under minimap */
    R(g, OUT, MINIMAP.x - 2, MINIMAP.y + MINIMAP.h + 4, MINIMAP.w + 4, 13); R(g, '#2b2119', MINIMAP.x - 1, MINIMAP.y + MINIMAP.h + 5, MINIMAP.w + 2, 11);
    text(g, 'ROOM ' + countCleared() + '/' + S.graph.count, MINIMAP.x + MINIMAP.w / 2, MINIMAP.y + MINIMAP.h + 7, { align: 'center', color: 'bone', shadow: 'dark' });
    /* interaction prompt above the player */
    var it = interactTarget();
    if (it && S.phase === 'play') {
      var lbl = '[B] ' + it.label, pw = lbl.length * 6 + 14, px2 = Math.round(clamp(P.x - pw / 2, 24, W - 24 - pw)), py2 = Math.round(clamp(P.y - 42, 42, 286));
      R(g, OUT, px2 - 2, py2 - 2, pw + 4, 17); R(g, '#2b2119', px2 - 1, py2 - 1, pw + 2, 15); R(g, BRASS, px2 - 1, py2 - 1, pw + 2, 1); R(g, '#5a4520', px2 - 1, py2 + 13, pw + 2, 1);
      text(g, lbl, px2 + pw / 2, py2 + 2, { align: 'center', color: 'gold', shadow: 'dark' });
    }
    /* message feed */
    if (S.msgT > 0 && S.msg) {
      var mw2 = S.msg.length * 6 + 16, mx2 = Math.round((W - mw2) / 2);
      R(g, OUT, mx2 - 2, 46, mw2 + 4, 17); R(g, '#2b2119', mx2 - 1, 47, mw2 + 2, 15); R(g, BRASS_D, mx2 - 1, 47, mw2 + 2, 1);
      text(g, S.msg, W / 2, 51, { align: 'center', color: 'bone', shadow: 'dark' });
    }
    /* room title banner */
    if (S.bannerT > 0 && S.banner) {
      var al = Math.min(1, S.bannerT / 0.35);
      g.globalAlpha = al * 0.85; R(g, 'rgba(12,9,7,0.65)', 100, 74, 280, 24); g.globalAlpha = 1;
      R(g, BRASS_D, 140, 75, 200, 1); R(g, BRASS_D, 140, 96, 200, 1);
      text(g, S.banner, W / 2, 79, { align: 'center', color: 'gold', scale: 2, shadow: 'dark' });
    }
    if (S.phase === 'result' || S.phase === 'defeat') drawResult(g);
    /* screen flash */
    if (S.flash > 0) { g.fillStyle = 'rgba(255,246,224,' + Math.min(0.75, S.flash * 1.4) + ')'; g.fillRect(0, 0, W, H); }
    /* opening wipe bars */
    if (S.wipe > 0) {
      var ww = Math.round(W * (S.wipe / 0.12));
      R(g, '#14100d', 0, 0, Math.round(ww / 2), H); R(g, '#14100d', W - Math.round(ww / 2), 0, Math.round(ww / 2), H);
    }
  }
  /* ------------------------------------------------------------ outer layout, touch deck & chrome */
  function layout() {
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    var L = { vw: vw, vh: vh, ox: 0, oy: 0, gs: 1, mode: 'desktop', dpad: null, a: null, b: null, leave: null };
    if (vw >= 688 && vh <= 500) {
      L.mode = 'rail';
      L.ox = Math.max(114, Math.round((vw - W) / 2) + 8); L.oy = Math.max(0, Math.round((vh - H) / 2));
      var lw = L.ox, rw = vw - (L.ox + W), cy = Math.round(vh * 0.5);
      var cell = clamp(Math.floor((lw - 2) / 3), 37, 48);
      if (cell * 3 > lw) cell = Math.floor(lw / 3);
      var ox = Math.max(0, Math.round((lw - cell * 3) / 2));
      L.dpad = { x: ox, y: Math.round(cy - cell * 1.5), cell: cell };
      var Rr = clamp(Math.round(Math.min(rw, vh) * 0.115), 22, 30);
      var rcx = L.ox + W + rw / 2;
      L.a = { x: Math.round(clamp(rcx + 2, L.ox + W + Rr + 2, vw - Rr - 2)), y: Math.round(cy + 22), r: Rr };
      L.b = { x: Math.round(clamp(rcx - 26, L.ox + W + Rr + 2, vw - Rr - 2)), y: Math.round(cy - 20), r: Rr };
      L.leave = { x: L.ox + W + 4, y: 6, w: Math.max(56, vw - (L.ox + W) - 8), h: 40 };
    } else if (vw > W) {
      L.mode = 'compact';
      var u = ui(), panel = Math.max(190, Math.min(vw - 300, 240)), gs = Math.min((vw - panel) / W, vh / H);
      L.gs = gs; L.ox = Math.round(((vw - panel) - W * gs) / 2); L.oy = Math.round((vh - H * gs) / 2);
      var px0 = vw - panel, pcy = Math.round(vh * 0.5), cell2 = clamp(Math.ceil(u), 37, 60);
      if (cell2 * 3 > panel - 4) cell2 = Math.floor((panel - 4) / 3);
      L.dpad = { x: px0 + Math.round((panel - cell2 * 3) / 2), y: Math.round(pcy - cell2 * 3 - 8), cell: cell2 };
      var Rr2 = clamp(Math.ceil(u * 0.5), 24, 34);
      L.a = { x: px0 + panel - Rr2 - 8, y: Math.round(pcy + 18), r: Rr2 };
      L.b = { x: L.a.x - Rr2 * 2 - 12, y: Math.round(pcy + 18 - Rr2 * 2 - 8), r: Rr2 };
      L.leave = { x: px0 + Math.round((panel - 108) / 2), y: 8, w: 108, h: Math.max(44, Math.ceil(u)) };
    } else if (vh > H + 60) {
      L.mode = 'portrait';
      var u2 = ui(), cellP = clamp(Math.ceil(u2), 48, 60), Rp = clamp(Math.ceil(u2 * 0.5), 24, 32);
      L.ox = 0; L.oy = 60;
      L.leave = { x: vw - 122, y: 1, w: 112, h: 58 };
      var oyP = Math.round(L.oy + H + (vh - L.oy - H) * 0.16);
      L.dpad = { x: 14, y: oyP, cell: cellP };
      L.a = { x: vw - Rp - 18, y: oyP + cellP * 2 + Math.round(cellP * 0.1), r: Rp };
      L.b = { x: vw - Rp - 18 - Rp * 2 - 16, y: oyP + cellP + Math.round(cellP * 0.2), r: Rp };
    } else {
      L.mode = 'desktop';
      L.ox = Math.round((vw - W) / 2); L.oy = Math.round((vh - H) / 2);
    }
    return L;
  }
  function dpadDirAt(L, x, y) {
    var dp = L.dpad; if (!dp) return null;
    var col = Math.floor((x - dp.x) / dp.cell), row = Math.floor((y - dp.y) / dp.cell);
    if (col < 0 || col > 2 || row < 0 || row > 2) return null;
    if (row === 0 && col === 1) return 'up'; if (row === 2 && col === 1) return 'down';
    if (row === 1 && col === 0) return 'left'; if (row === 1 && col === 2) return 'right';
    return null;
  }
  function hitControl(x, y) {
    var L = layout();
    if (L.leave && x >= L.leave.x && x <= L.leave.x + L.leave.w && y >= L.leave.y && y <= L.leave.y + L.leave.h) return { type: 'leave' };
    var d = dpadDirAt(L, x, y); if (d) return { type: 'dpad', dir: d };
    if (L.a && Math.hypot(x - L.a.x, y - L.a.y) <= L.a.r + 6) return { type: 'a' };
    if (L.b && Math.hypot(x - L.b.x, y - L.b.y) <= L.b.r + 6) return { type: 'b' };
    return null;
  }
  function btnPlate(ctx, r, label, primary, down) {
    var y = r.y + (down ? 1 : 0);
    R(ctx, OUT, r.x - 2, y - 2, r.w + 4, r.h + 4);
    R(ctx, primary ? BRASS_D : '#4a525a', r.x, y, r.w, r.h);
    R(ctx, primary ? BRASS : '#7a8792', r.x, y, r.w, r.h - 4);
    R(ctx, primary ? BRASS_L : STEEL_L, r.x + 1, y + 1, r.w - 2, 2);
    dith(ctx, primary ? BRASS_D : '#3a444c', r.x, y + r.h - 8, r.w, 5, 6);
    R(ctx, primary ? '#6a4e18' : '#2f363c', r.x, y + r.h - 3, r.w, 3);
    PX(ctx, primary ? '#fff6d8' : STEEL_L, r.x + 3, y + 3); PX(ctx, primary ? '#fff6d8' : STEEL_L, r.x + r.w - 4, y + 3);
    var sc = r.h >= 50 ? 2 : 1;
    text(ctx, label, r.x + r.w / 2, y + Math.round((r.h - 7 * sc) / 2) - 1, { align: 'center', color: primary ? 'ink' : 'bone', scale: sc, shadow: primary ? null : 'dark' });
  }
  function arrowIcon(ctx, cx, cy, dir, s, on) {
    var colD = OUT, colM = on ? '#fff6d8' : BRASS_L, colS = on ? '#ffd166' : BRASS_D, i, w;
    if (dir === 'up' || dir === 'down') {
      for (i = 0; i < s; i++) {
        w = Math.min(i, Math.floor(s / 2));
        var yy = dir === 'up' ? cy - s + 1 + i : cy + s - 1 - i;
        R(ctx, colD, cx - w - 1, yy - 1, w * 2 + 3, 3);
        R(ctx, colM, cx - w, yy, w * 2 + 1, 1);
        R(ctx, colS, cx - w, yy, w * 2 + 1, 1);
      }
    } else {
      for (i = 0; i < s; i++) {
        w = Math.min(i, Math.floor(s / 2));
        var xx = dir === 'left' ? cx - s + 1 + i : cx + s - 1 - i;
        R(ctx, colD, xx - 1, cy - w - 1, 3, w * 2 + 3);
        R(ctx, colM, xx, cy - w, 1, w * 2 + 1);
        R(ctx, colS, xx, cy - w, 1, w * 2 + 1);
      }
    }
  }
  function circBtn(ctx, b, label, down) {
    var r = b.r, x = Math.round(b.x), y = Math.round(b.y + (down ? 1 : 0));
    disc(ctx, x, y, r + 2, OUT);
    disc(ctx, x, y, r, down ? '#4a1410' : '#6a1c16');
    disc(ctx, x, y, r - 2, down ? '#7a221a' : '#a8301f');
    disc(ctx, x - 1, y - 2, r - 5, down ? '#93281c' : '#c2351a');
    ring(ctx, x, y, r - 4, r - 6, BRASS_D); ring(ctx, x, y, r - 8, r - 9, BRASS_D);
    R(ctx, BRASS_L, x - Math.round(r * 0.45), y - Math.round(r * 0.6), 3, 2);
    text(ctx, label, x, y - 7, { align: 'center', color: 'bone', scale: 2, shadow: 'dark' });
  }
  function drawTouch(ctx, L) {
    if (S.phase === 'result' || S.phase === 'defeat') return;
    if (L.leave) btnPlate(ctx, L.leave, 'LEAVE', true, false);
    var dp = L.dpad;
    if (dp) {
      var c = dp.cell, x = dp.x, y = dp.y, ins = Math.max(3, Math.round(c * 0.08));
      R(ctx, OUT, x + c + ins - 2, y + ins - 2, c - 2 * ins + 4, 3 * c - 2 * ins + 4);
      R(ctx, OUT, x + ins - 2, y + c + ins - 2, 3 * c - 2 * ins + 4, c - 2 * ins + 4);
      R(ctx, '#3b2f24', x + c + ins, y + ins, c - 2 * ins, 3 * c - 2 * ins);
      R(ctx, '#3b2f24', x + ins, y + c + ins, 3 * c - 2 * ins, c - 2 * ins);
      R(ctx, '#6a563c', x + c + ins, y + ins, c - 2 * ins, 2); R(ctx, '#6a563c', x + ins, y + c + ins, 3 * c - 2 * ins, 2);
      R(ctx, '#221a13', x + c + ins, y + 3 * c - ins - 2, c - 2 * ins, 2); R(ctx, '#221a13', x + ins, y + 2 * c - ins - 2, 3 * c - 2 * ins, 2);
      dith(ctx, '#221a13', x + c + ins, y + 3 * c - ins - 8, c - 2 * ins, 6, 4);
      var dirs = [['up', 1, 0], ['down', 1, 2], ['left', 0, 1], ['right', 2, 1]];
      for (var i = 0; i < 4; i++) {
        var nm = dirs[i][0], col = dirs[i][1], row = dirs[i][2];
        if (S.touch[nm]) { R(ctx, 'rgba(255,214,120,0.22)', x + col * c + ins, y + row * c + ins, c - 2 * ins, c - 2 * ins); }
        arrowIcon(ctx, x + col * c + Math.round(c / 2), y + row * c + Math.round(c / 2), nm, Math.round(c * 0.26), !!S.touch[nm]);
      }
      var mx2 = x + Math.round(c * 1.5), my2 = y + Math.round(c * 1.5);
      R(ctx, OUT, mx2 - 6, my2 - 6, 12, 12); R(ctx, BRASS_D, mx2 - 5, my2 - 5, 10, 10); R(ctx, BRASS, mx2 - 4, my2 - 4, 8, 8); R(ctx, BRASS_L, mx2 - 3, my2 - 4, 4, 2);
    }
    if (L.a) circBtn(ctx, L.a, 'A', S.touchBtn.a);
    if (L.b) circBtn(ctx, L.b, 'B', S.touchBtn.b);
  }
  function drawOuter(ctx) {
    var L = layout(), vw = L.vw, vh = L.vh, pal = BIOMES[S.biome] || BIOMES.ancient, x;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.backdrop; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (var y = 0; y < vh; y += 8) if (((y / 8) | 0) & 1) ctx.fillRect(0, y, vw, 8);
    if (S.biome === 'roar') { ctx.fillStyle = 'rgba(255,106,28,0.07)'; for (x = 0; x < vw; x += 16) ctx.fillRect(x, vh - 12 - ((x * 7) % 16), 8, 2); ctx.fillStyle = 'rgba(255,190,60,0.05)'; for (x = 8; x < vw; x += 32) ctx.fillRect(x, 14 + ((x * 5) % 18), 3, 3); }
    if (S.biome === 'frost') { ctx.fillStyle = 'rgba(238,246,250,0.10)'; for (x = 0; x < vw; x += 24) ctx.fillRect(x + 4, 6 + ((x * 3) % 8), 10, 2); ctx.fillStyle = 'rgba(142,202,230,0.08)'; for (x = 12; x < vw; x += 40) ctx.fillRect(x, vh - 16 - ((x * 7) % 12), 16, 2); }
    var g = gbaCanvas();
    drawGBA();
    var dx = Math.round(L.ox), dy = Math.round(L.oy), dw = Math.round(W * L.gs), dh = Math.round(H * L.gs);
    R(ctx, OUT, dx - 2, dy - 2, dw + 4, 2); R(ctx, OUT, dx - 2, dy + dh, dw + 4, 2);
    R(ctx, OUT, dx - 2, dy, 2, dh); R(ctx, OUT, dx + dw, dy, 2, dh);
    ctx.drawImage(g, 0, 0, W, H, dx, dy, dw, dh);
    if (L.mode === 'rail') {
      var lw = L.ox, rcx = L.ox + W + (vw - L.ox - W) / 2;
      text(ctx, 'EXPEDITION', Math.round(lw / 2), 8, { align: 'center', color: 'brass', shadow: 'dark' });
      text(ctx, 'TIER ' + S.tier, Math.round(lw / 2), 20, { align: 'center', color: 'bone', shadow: 'dark' });
      text(ctx, S.room ? S.room.template.toUpperCase() : '', Math.round(lw / 2), Math.round(L.oy + H - 16), { align: 'center', color: 'steel', shadow: 'dark' });
      text(ctx, 'A SLASH', Math.round(rcx), vh - 46, { align: 'center', color: 'bone', shadow: 'dark' });
      text(ctx, 'B SHOOT / USE', Math.round(rcx), vh - 34, { align: 'center', color: 'bone', shadow: 'dark' });
      text(ctx, 'WASD / ARROWS', Math.round(rcx), vh - 22, { align: 'center', color: 'steel', shadow: 'dark' });
    } else if (L.mode === 'portrait') {
      text(ctx, 'EXPEDITION', 10, 14, { color: 'brass', shadow: 'dark', scale: 2 });
      text(ctx, S.islandName.slice(0, 24), 10, 34, { color: 'bone', shadow: 'dark' });
      text(ctx, (S.questName + ' - TIER ' + S.tier).slice(0, 26), 10, 45, { color: 'steel', shadow: 'dark' });
    } else if (L.mode === 'compact') {
      var px0c = vw - Math.max(190, Math.min(vw - 300, 240)), pcx = px0c + Math.max(190, Math.min(vw - 300, 240)) / 2;
      text(ctx, 'TIER ' + S.tier, Math.round(pcx), 58, { align: 'center', color: 'brass', shadow: 'dark' });
    }
    drawTouch(ctx, L);
  }

  /* ------------------------------------------------------------ input (capture-phase while open) */
  function evtPos(e) {
    var cn = document.getElementById('screen') || document.querySelector('canvas');
    var r = cn.getBoundingClientRect();
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    return { x: (e.clientX - r.left) / r.width * vw, y: (e.clientY - r.top) / r.height * vh };
  }
  function inBtn(p, b) {
    if (!b) return false;
    var L = layout(), gx = (p.x - L.ox) / L.gs, gy = (p.y - L.oy) / L.gs;
    return gx >= b.x - 3 && gx <= b.x + b.w + 3 && gy >= b.y - 3 && gy <= b.y + b.h + 3;
  }
  function onDown(e) {
    if (!S.open) return;
    e.stopPropagation(); e.preventDefault();
    var id = e.pointerId, p = evtPos(e);
    try { if (e.currentTarget && e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(id); } catch (er) { }
    S.ptr[id] = { x: p.x, y: p.y, role: 'idle', dir: null, btn: null };
    if (S.phase === 'result' || S.phase === 'defeat') {
      if (S.btnLeave && inBtn(p, S.btnLeave)) S.ptr[id].btn = 'leave';
      else if (S.btnRetry && inBtn(p, S.btnRetry)) S.ptr[id].btn = 'retry';
      return;
    }
    if (S.phase !== 'play') return;
    var hit = hitControl(p.x, p.y);
    if (!hit) { S.ptr[id].role = 'none'; return; }
    if (hit.type === 'leave') { S.ptr[id].role = 'leave'; return; }
    if (hit.type === 'a' || hit.type === 'b') {
      S.ptr[id].role = hit.type;
      if (hit.type === 'a') { S.touchBtn.a = true; pressA(); } else { S.touchBtn.b = true; pressB(); }
    } else if (hit.type === 'dpad') {
      S.ptr[id].role = 'dpad'; S.ptr[id].dir = hit.dir; S.touch[hit.dir] = true;
    }
  }
  function onMove(e) {
    if (!S.open) return;
    var rec = S.ptr[e.pointerId]; if (!rec) return;
    e.stopPropagation(); e.preventDefault();
    var p = evtPos(e); rec.x = p.x; rec.y = p.y;
    if (rec.role === 'dpad') {
      var L = layout(), dir = dpadDirAt(L, p.x, p.y);
      if (dir !== rec.dir) { if (rec.dir) S.touch[rec.dir] = false; rec.dir = dir; if (dir) S.touch[dir] = true; }
    }
  }
  function onUp(e) {
    if (!S.open) return;
    var rec = S.ptr[e.pointerId]; if (!rec) return;
    e.stopPropagation(); e.preventDefault();
    if (rec.role === 'dpad' && rec.dir) S.touch[rec.dir] = false;
    if (rec.role === 'a') S.touchBtn.a = false;
    if (rec.role === 'b') S.touchBtn.b = false;
    delete S.ptr[e.pointerId];
    if (rec.role === 'leave') { leaveToIsland(); return; }
    if (rec.btn === 'leave' && inBtn(evtPos(e), S.btnLeave)) { leaveToIsland(); return; }
    if (rec.btn === 'retry' && inBtn(evtPos(e), S.btnRetry)) { restartRun(); return; }
  }
  function onKeyDown(e) {
    if (!S.open) return;
    var code = e.code;
    if (KEYDIR[code]) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) { S.keys[code] = true; return; }
      S.keys[code] = true;
      var d = KEYDIR[code], now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (S.lastDirTap && S.lastDirTap.d === d && now - S.lastDirTap.t < 280) { startRoll(d); S.lastDirTap = null; }
      else S.lastDirTap = { d: d, t: now };
    } else if (code === 'KeyZ' || code === 'Space' || code === 'KeyJ') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pressA();
    } else if (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pressB();
    } else if (code === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation(); leaveToIsland();
    } else if (code === 'Enter') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (S.phase === 'defeat') restartRun(); else if (S.phase === 'result') leaveToIsland();
    }
  }
  function onKeyUp(e) {
    if (!S.open) return;
    if (KEYDIR[e.code]) { delete S.keys[e.code]; e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function pressA() {
    if (!S.open) return;
    if (S.phase === 'result' || S.phase === 'defeat') { leaveToIsland(); return; }
    if (S.phase !== 'play') return;
    var P = S.P; if (!P || P.roll > 0) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (now - S.lastA < 270) { S.lastA = 0; startRoll(moveVec()); return; }
    S.lastA = now;
    if (P.digT > 0) return;
    var mv = moveVec();
    if (mv.len) { P.fx = mv.x; P.fy = mv.y; if (Math.abs(mv.x) > 0.2) P.face = mv.x > 0 ? 1 : -1; }
    trySlash();
  }
  function pressB() {
    if (!S.open) return;
    if (S.phase === 'result' || S.phase === 'defeat') return;
    if (S.phase !== 'play') return;
    var it = interactTarget();
    if (it) { doInteract(it); return; }
    tryShoot();
  }

  /* ------------------------------------------------------------ Extras mode registration & public API */
  var FR = {
    overWorld: false,
    open: function (opt) { startRun(opt || {}); },
    close: function () { cleanup(); setTimeout(restoreChromeNow, 0); },
    update: function (dt) { update(dt); },
    draw: function (ctx) { drawOuter(ctx); return []; },
    A: pressA, B: pressB,
    Aup: function () { S.touchBtn.a = false; }, Bup: function () { S.touchBtn.b = false; },
    back: leaveToIsland,
    nav: function (d) { if (S.open) S.hnav[d] = 0.22; }
  };
  if (window.Extras && Extras.register) Extras.register('dungeon', FR);

  function info() {
    if (!S.open) return null;
    var L = layout(), P = S.P, r = S.room;
    return {
      open: S.open, phase: S.phase, tier: S.tier, biome: S.biome, islandId: S.islandId, islandName: S.islandName, quest: S.quest, questName: S.questName, seed: S.seed,
      rooms: S.graph ? S.graph.count : 0, cleared: S.clearedCount, roomId: S.roomId, roomType: r ? r.type : '', roomTemplate: r ? r.template : '', gates: r ? !!r.gates : false,
      roomCleared: r ? !!r.cleared : false, enemies: r ? aliveEnemies(r) : 0, props: r ? r.props.filter(function (p) { return !p.dead; }).length : 0,
      kegs: r ? r.props.filter(function (p) { return !p.dead && p.type === 'keg'; }).length : 0, crates: r ? r.props.filter(function (p) { return !p.dead && p.type === 'crate'; }).length : 0,
      hp: P ? P.hearts : 0, maxHp: P ? P.maxHp : 0, ammo: P ? P.ammo : 0, gold: S.gold, roll: P ? +P.roll.toFixed(2) : 0, inv: P ? +P.inv.toFixed(2) : 0, digT: P ? +P.digT.toFixed(2) : 0,
      player: P ? { x: Math.round(P.x), y: Math.round(P.y) } : null,
      payoff: r && r.payoff ? { revealed: !!r.payoff.revealed, claimed: !!r.payoff.claimed, x: r.payoff.x, y: r.payoff.y } : null,
      shrine: r && r.shrine ? { used: !!r.shrine.used } : null,
      nodes: S.graph ? S.graph.nodes.map(function (n, i) {
        var rm = S.rooms[i];
        return { id: i, gx: n.gx, gy: n.gy, depth: n.depth, type: rm.type, doors: Object.keys(rm.doors), lock: rm.lock || null, visited: rm.visited, cleared: rm.cleared, template: rm.template, hazard: !!rm.hazard };
      }) : [],
      edges: S.graph ? S.graph.edges : [], targetId: S.graph ? S.graph.targetId : -1, maxDepth: S.graph ? S.graph.maxDepth : 0, path: S.graph ? S.graph.path : [],
      minimap: { x: L.ox + MINIMAP.x * L.gs, y: L.oy + MINIMAP.y * L.gs, w: MINIMAP.w * L.gs, h: MINIMAP.h * L.gs },
      screen: { x: L.ox, y: L.oy, w: W * L.gs, h: H * L.gs },
      layout: { mode: L.mode, vw: L.vw, vh: L.vh, ox: L.ox, oy: L.oy, gs: L.gs, dpad: L.dpad, a: L.a, b: L.b, leave: L.leave },
      result: S.result
    };
  }
  function warp(id, clear) {
    if (!S.open || !S.rooms || !S.rooms[id]) return false;
    if (clear) {
      for (var i = 0; i < S.rooms.length; i++) {
        var r = S.rooms[i];
        for (var j = 0; j < r.enemies.length; j++) r.enemies[j].dead = true;
        r.cleared = true; r.gates = false; r.lock = null; r.wasLocked = true;
        if (r.type === 'vault') ensurePayoff(r, false);
      }
      S.clearedCount = countCleared();
    }
    if (S.P) { S.P.hearts = S.P.maxHp; S.P.inv = 0; S.P.roll = 0; }
    enterRoom(id, null);
    return true;
  }
  function reveal() {
    if (!S.rooms) return false;
    for (var i = 0; i < S.rooms.length; i++) S.rooms[i].visited = true;
    return true;
  }
  function leaveToIsland() {
    if (window.Extras && Extras.active && Extras.active() && Extras.current && Extras.current() === 'dungeon') Extras.close('play');
    else { cleanup(); restoreChromeNow(); }
  }
  window.Dungeon = {
    open: function (o) { if (window.Extras && Extras.open) Extras.open('dungeon', o || {}); else { startRun(o || {}); } },
    close: leaveToIsland,
    active: function () { return !!S.open; },
    info: info, warp: warp, reveal: reveal,
    configFor: function (id, o) { return islandConfig(id, o); },
    pilots: function () { return Object.keys(PILOTS); }
  };

  function init() {
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
