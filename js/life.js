/* Keg Lords — ambient life, surface grain and sky weather.
   480x320 pixel rules: flat rects only, 1px dark outlines, dithered fades, no gradients.
   Every decal is placed from a hash of its cell, so nothing is stored and the cost stays
   proportional to the camera view. Roughly 400 hash tests and 60 tiny draws per frame. */
(function () {
  'use strict';
  var W = 480, H = 320;

  /* 4-tone ramps, hue shifted like the rest of the art */
  var SAND = ['#8b7454', '#c0a67e', '#e8d9b0', '#fff6de'];
  var GRASS = ['#1f3a1c', '#33612e', '#4f8c3e', '#7fbb56'];
  var FLOWER = ['#8a2a4a', '#c94f7c', '#f4d35e', '#f7f0d8'];
  var STONE = ['#2a2a30', '#4a4a52', '#6e6e78', '#9a9aa4'];
  var WOOD = ['#2a1a10', '#4a2f1b', '#7a5028', '#b27a3c'];
  var ICE = ['#3c6e8a', '#6fa8c4', '#b6dcf0', '#e8f7ff'];
  var ASH = ['#2a2622', '#453c34', '#63574a', '#8a7c6a'];
  var LAVA = ['#7a1a08', '#c2351a', '#f08a1c', '#ffd166'];
  var BONE = ['#8a8272', '#c4bca6', '#e8dfc0', '#fffdf2'];
  var SKY = ['#1a2a3a', '#2c4a63', '#5f8ba8', '#cfe8f2'];
  var BK = '#14100c';

  var forceNight = false;
  function hour() { var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function night() { return forceNight || hour() >= 19 || hour() < 6; }
  function dusk() { var h = hour(); return !forceNight && (h >= 17 && h < 19 || h >= 6 && h < 7.5); }

  /* integer hash, stable for a cell, no allocation */
  function h2(a, b) {
    var h = (a | 0) * 374761393 + (b | 0) * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    return (h ^ (h >> 16)) >>> 0;
  }
  function pick(a, b, n) { return h2(a, b) % n; }
  function r01(a, b, k) { return (h2(a + k * 977, b - k * 131) % 1000) / 1000; }

  function R(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, c, x, y) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, c, x, y, w, h, ph) {
    g.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }
  function line(g, c, x0, y0, x1, y1) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (var i = 0; i <= n; i++) P(g, c, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
  }

  /* 2x2 checker patterns, baked once and filled as a pattern: a dithered veil costs one fillRect */
  var pats = {};
  function pat(ctx, col, phase) {
    var key = col + '|' + phase;
    if (!pats[key]) {
      var c = document.createElement('canvas'); c.width = 2; c.height = 2;
      var g = c.getContext('2d');
      g.fillStyle = col;
      g.fillRect(phase ? 1 : 0, 0, 1, 1); g.fillRect(phase ? 0 : 1, 1, 1, 1);
      pats[key] = ctx.createPattern(c, 'repeat');
    }
    return pats[key];
  }
  function veil(ctx, col, phase, x, y, w, h) {
    var p = pat(ctx, col, phase);
    if (!p) return;
    ctx.fillStyle = p;
    ctx.fillRect(x, y, w, h);
  }

  function T() { return World.T; }
  function regionAt(wx, wy) { return World.REGION_KEYS[World.regionIndexAt(wx, wy)]; }
  function playerX() { return Game && Game.g && Game.g.sloop ? Game.g.sloop.x : -1e9; }
  function playerY() { return Game && Game.g && Game.g.sloop ? Game.g.sloop.y : -1e9; }

  /* ---------------------------------------------------------------- ground grain */
  /* One decal per 22px cell, keyed on the cell hash, so the ground never reads as a flat fill. */
  function ground(ctx, x0, y0, x1, y1, t, wind) {
    var Wd = World, TT = T();
    var step = 22;
    var cx0 = Math.floor(x0 / step) * step, cy0 = Math.floor(y0 / step) * step;
    var sway = Math.sin(t * 2.6) * (0.6 + Math.abs(Math.sin(wind)) * 1.6);
    for (var cy = cy0; cy <= y1; cy += step) {
      for (var cx = cx0; cx <= x1; cx += step) {
        var roll = h2(cx, cy) % 100;
        if (roll > 46) continue;                       /* a little over half the cells stay bare */
        var x = cx + (h2(cx + 3, cy + 7) % 16), y = cy + (h2(cx + 11, cy + 5) % 16);
        var tt = Wd.at(x, y), ev = pick(cx + 1, cy + 2, 5);
        var reg = regionAt(x, y);
        if (tt === TT.SAND) {
          if (reg === 'frost') {                        /* glittering crust */
            if (ev < 3) { P(ctx, ICE[3], x, y); P(ctx, ICE[2], x + 2, y + 1); }
            else { R(ctx, BONE[1], x, y + 2, 3, 1); R(ctx, BONE[2], x + 1, y + 1, 2, 1); }
          } else if (reg === 'roar') {                  /* black sand and warm grit */
            R(ctx, ASH[1], x, y, 2, 1); P(ctx, ASH[2], x + 3, y + 1);
            if (ev === 0) { P(ctx, LAVA[2], x + 1, y + 2); P(ctx, LAVA[3], x + 1, y + 2); }
          } else if (ev === 0) {                        /* seashell */
            R(ctx, SAND[3], x, y, 3, 2); P(ctx, SAND[1], x + 1, y + 1); P(ctx, BONE[2], x + 4, y + 1);
          } else if (ev === 1) {                        /* pebbles */
            P(ctx, STONE[2], x, y); P(ctx, STONE[3], x + 1, y); P(ctx, STONE[1], x + 3, y + 2); P(ctx, STONE[2], x + 4, y + 2);
          } else if (ev === 2) {                        /* bleached driftwood */
            R(ctx, BONE[1], x, y, 7, 1); R(ctx, BONE[2], x + 1, y - 1, 4, 1); P(ctx, BONE[0], x + 2, y + 1); P(ctx, BONE[0], x + 5, y + 1);
          } else if (ev === 3) {                        /* tide wrack: dark dashes of weed */
            R(ctx, GRASS[0], x, y, 4, 1); R(ctx, GRASS[1], x + 1, y + 1, 3, 1); P(ctx, GRASS[2], x + 2, y + 1);
          } else {                                      /* crab hole with sand lip */
            R(ctx, SAND[0], x, y, 3, 2); P(ctx, BK, x + 1, y + 1); R(ctx, SAND[3], x, y + 2, 4, 1);
          }
        } else if (tt === TT.GRASS || tt === TT.HIGH) {
          if (reg === 'frost') {
            if (ev < 2) { R(ctx, ICE[2], x, y, 4, 1); P(ctx, ICE[3], x + 1, y); }
            else if (ev < 4) {                          /* frost-rimed stone */
              R(ctx, STONE[1], x, y, 3, 2); P(ctx, ICE[3], x, y); P(ctx, ICE[2], x + 2, y + 1);
            } else { P(ctx, ICE[2], x, y); P(ctx, ICE[3], x + 1, y); }
          } else if (reg === 'roar') {
            if (ev < 3) { R(ctx, ASH[1], x, y, 3, 1); P(ctx, ASH[2], x + 1, y + 1); }
            else { R(ctx, BK, x, y, 2, 3); P(ctx, ASH[3], x + 1, y); P(ctx, LAVA[2], x + 2, y + 3); }
          } else if (ev === 0 || ev === 1) {            /* grass tuft, two tones, swaying */
            var sw = Math.round(sway * (roll % 3 === 0 ? 1 : -1));
            P(ctx, GRASS[2], x + sw, y); P(ctx, GRASS[1], x, y + 1); P(ctx, GRASS[1], x + 1, y + 1);
            P(ctx, GRASS[3], x + 1 + sw, y); P(ctx, GRASS[2], x + 2, y + 1); P(ctx, GRASS[0], x, y + 2); P(ctx, GRASS[0], x + 2, y + 2);
          } else if (ev === 2) {                        /* wildflower cluster */
            P(ctx, FLOWER[1], x, y); P(ctx, FLOWER[2], x + 2, y + 1); P(ctx, FLOWER[3], x + 3, y - 1);
            P(ctx, GRASS[2], x + 1, y + 1); P(ctx, GRASS[1], x + 2, y + 2); P(ctx, GRASS[1], x + 3, y + 1);
          } else if (ev === 3) {                        /* dappled canopy shadow */
            ctx.fillStyle = 'rgba(10,24,12,.18)';
            ctx.fillRect(x, y, 5, 1); ctx.fillRect(x + 1, y + 1, 5, 1); ctx.fillRect(x + 2, y + 2, 4, 1);
          } else {                                      /* mossy flagstone / root */
            R(ctx, STONE[1], x, y, 4, 2); P(ctx, STONE[2], x, y); P(ctx, GRASS[2], x + 3, y + 1); P(ctx, GRASS[1], x + 1, y + 1);
          }
        } else if (tt === TT.STONE || tt === TT.PATH || tt === TT.DOCK || tt === TT.BRIDGE || tt === TT.RAMP) {
          if (ev === 0) { P(ctx, GRASS[1], x, y); P(ctx, GRASS[2], x + 1, y); P(ctx, GRASS[1], x + 1, y + 1); }   /* moss in the joints */
          else if (ev === 1) { line(ctx, STONE[0], x, y, x + 3, y + 2); line(ctx, STONE[3], x, y - 1, x + 3, y + 1); } /* stone crack */
          else if (ev === 2 && (tt === TT.DOCK || tt === TT.BRIDGE)) { line(ctx, WOOD[3], x, y, x + 4, y); P(ctx, WOOD[1], x + 2, y + 1); }
          else if (ev === 3) { P(ctx, STONE[3], x, y); P(ctx, STONE[2], x + 2, y + 1); }
          else if (ev === 4) { dith(ctx, STONE[0], x, y, 3, 2, 1); }
        } else if (tt === TT.CLIFF) {
          if (ev < 3) { line(ctx, STONE[0], x, y, x + 2, y + 3); P(ctx, STONE[3], x, y); }
          else { P(ctx, GRASS[1], x, y); P(ctx, GRASS[2], x + 1, y); P(ctx, GRASS[1], x, y + 1); }
        } else if (tt === TT.LAVA) {
          ctx.fillStyle = LAVA[2]; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + x * 0.1);
          ctx.fillRect(Math.round(x), Math.round(y), 2, 1);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- shoreline wet sand */
  /* Dithered tide lines and foam shards on any sand tile that touches water. */
  function tide(ctx, x0, y0, x1, y1, t) {
    var Wd = World, TT = T();
    var step = 16;
    var cx0 = Math.floor(x0 / step) * step, cy0 = Math.floor(y0 / step) * step;
    var pulse = (t * 0.6) % 3;
    for (var cy = cy0; cy <= y1; cy += step) {
      for (var cx = cx0; cx <= x1; cx += step) {
        if (Wd.at(cx + 8, cy + 8) !== TT.SAND) continue;
        var wet = (Wd.at(cx + 8, cy) === TT.SHALLOW || Wd.at(cx, cy + 8) === TT.SHALLOW);
        if (!wet) continue;
        dith(ctx, 'rgba(60,44,26,.42)', cx, cy + 3, 16, 3, Math.round(pulse));
        if ((h2(cx, cy) % 3) === 0) {
          R(ctx, SAND[3], cx + 4, cy + 2, 6, 1);
          P(ctx, SAND[3], cx + 12, cy + 3);
        }
      }
    }
  }

  /* ---------------------------------------------------------------- water glints */
  function water(ctx, x0, y0, x1, y1, t) {
    var TT = T(), nightNow = night();
    var step = 34;
    var cx0 = Math.floor(x0 / step) * step, cy0 = Math.floor(y0 / step) * step;
    for (var cy = cy0; cy <= y1; cy += step) {
      for (var cx = cx0; cx <= x1; cx += step) {
        var tt = World.at(cx, cy);
        if (tt !== TT.DEEP && tt !== TT.SHALLOW) continue;
        var k = h2(cx, cy) % 6;
        if (k > 2) continue;
        var ph = ((t * 0.9 + (h2(cx + 9, cy + 4) % 100) / 100) % 1);
        var y = cy + Math.round(ph * 22);
        if (nightNow) { P(ctx, k === 0 ? '#9fb6d8' : '#6a86a8', cx + 4, y); P(ctx, '#dfeaff', cx + 6, y); }
        else if (dusk()) { P(ctx, '#ffb98a', cx + 4, y); P(ctx, '#ffe0b0', cx + 6, y); }
        else { P(ctx, '#caf0f8', cx + 4, y); P(ctx, '#8ec8e0', cx + 6, y); }
      }
    }
  }

  /* ---------------------------------------------------------------- fauna */
  function gull(g, x, y, t, seed, fly) {
    if (fly > 0) {                                              /* wing frames, climbing away */
      var f = Math.floor(t * 10 + seed) % 2;
      g.fillStyle = BONE[3]; g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y + 1, 2, 1);
      if (f) { P(g, BONE[2], x - 1, y - 1); P(g, BONE[2], x + 4, y - 1); }
      else { P(g, STONE[2], x - 1, y); P(g, STONE[2], x + 4, y); }
      P(g, GOLD3(), x + 3, y + 1);
      return;
    }
    var hop = pick(seed, 3, 2) === 0 && Math.sin(t * 1.6 + seed) > 0.92 ? -1 : 0;
    R(g, BK, x, y + 1 + hop, 5, 4);                              /* outline first, 1px */
    R(g, BONE[3], x + 1, y + 2 + hop, 3, 2);
    P(g, STONE[3], x + 1, y + 1 + hop); P(g, STONE[2], x + 2, y + 1 + hop);
    P(g, GOLD3(), x + 4, y + 2 + hop); P(g, BK, x + 3, y + 2 + hop);
    P(g, GOLD2(), x + 1, y + 4 + hop); P(g, GOLD2(), x + 3, y + 4 + hop);
    if (Math.sin(t * 1.1 + seed * 2.3) > 0.86) { R(g, BONE[3], x + 2, y + 1 + hop, 3, 1); P(g, BONE[2], x + 5, y + 1 + hop); }
  }
  function GOLD2() { return '#e0a93a'; }
  function GOLD3() { return '#ffd166'; }

  function crab(g, x, y, t, seed, hide) {
    if (hide) { R(g, SAND[0], x, y + 4, 3, 2); P(g, BK, x + 1, y + 5); return; }
    var dx = Math.round(Math.sin(t * 3.4 + seed) * 5);          /* side steps */
    var x2 = x + dx;
    R(g, BK, x2 - 1, y + 4, 8, 4);
    R(g, '#c2351a', x2, y + 5, 6, 2); P(g, '#f08a1c', x2 + 1, y + 5);
    P(g, '#f08a1c', x2 + 4, y + 5); P(g, BK, x2 + 1, y + 6); P(g, BK, x2 + 4, y + 6);
    R(g, '#8f1d10', x2 - 1, y + 5, 1, 3); R(g, '#8f1d10', x2 + 6, y + 5, 1, 3);
    P(g, '#f4ecd8', x2, y + 4); P(g, '#f4ecd8', x2 + 5, y + 4);
  }

  function butterfly(g, x, y, t, seed) {
    var f = Math.floor(t * 9 + seed) % 2;
    var cx = x + Math.round(Math.sin(t * 1.7 + seed) * 9), cy = y + Math.round(Math.cos(t * 2.1 + seed) * 5);
    P(g, FLOWER[1], cx, cy); P(g, FLOWER[2], cx + 2, cy);
    if (f) { P(g, FLOWER[3], cx + 1, cy - 1); P(g, FLOWER[1], cx + 1, cy + 1); }
    else { P(g, FLOWER[2], cx + 1, cy - 1); P(g, FLOWER[3], cx + 1, cy + 1); }
  }

  function fireflies(g, x, y, t, seed) {
    for (var i = 0; i < 3; i++) {
      var a = t * 0.55 + seed + i * 2.1;
      var fx = x + Math.round(Math.sin(a) * 9), fy = y - 4 - Math.round((Math.cos(a * 1.3) + 1) * 4);
      var blink = Math.sin(t * 2.4 + seed * 3 + i) > -0.35;
      if (!blink) continue;
      P(g, '#3a3a10', fx, fy);
      P(g, i & 1 ? '#d9e04a' : '#a8d84a', fx + (i & 1), fy);
    }
  }

  function pig(g, x, y, t, seed) {
    var bx = x + Math.round(Math.sin(t * 0.8 + seed) * 3);
    R(g, BK, bx, y + 2, 9, 5); R(g, '#c98d8d', bx + 1, y + 3, 7, 3);
    R(g, '#e0b0aa', bx + 1, y + 3, 7, 1); P(g, '#8f5d5d', bx + 6, y + 4); P(g, BK, bx + 6, y + 5);
    P(g, BK, bx + 1, y + 7); P(g, BK, bx + 7, y + 7);
    R(g, '#e0b0aa', bx - 1, y + 4, 1, 2);
  }

  function cat(g, x, y, t, seed) {
    var tw = Math.sin(t * 0.9 + seed * 4) > 0.97;
    R(g, BK, x, y + 3, 7, 3); R(g, '#3a2a22', x + 1, y + 4, 5, 1);
    P(g, '#3a2a22', x + 1, y + 2); P(g, '#3a2a22', x + 3, y + 2);
    if (tw) { P(g, GOLD3(), x + 2, y + 4); P(g, GOLD3(), x + 4, y + 4); }
    line(g, '#3a2a22', x + 6, y + 4, x + 8, y + 2 + Math.round(Math.sin(t * 2 + seed) * 1));
  }

  function dog(g, x, y, t, seed) {
    var wag = Math.round(Math.sin(t * 7 + seed) * 1);
    R(g, BK, x, y + 2, 8, 4); R(g, '#8a5a30', x + 1, y + 3, 5, 2);
    P(g, '#8a5a30', x + 6, y + 1); P(g, '#a8763f', x + 7, y + 2);
    P(g, BK, x + 1, y + 6); P(g, BK, x + 5, y + 6);
    P(g, '#8a5a30', x - 1, y + 1 + wag); P(g, '#a8763f', x - 2, y + wag);
  }

  /* ---------------------------------------------------------------- wildlife pass */
  /* A 78px grid decides where life sits. All of it reacts to the captain's distance. */
  function fauna(ctx, x0, y0, x1, y1, t, G) {
    var TT = T(), px = playerX(), py = playerY();
    var step = 78;
    var cx0 = Math.floor(x0 / step) * step, cy0 = Math.floor(y0 / step) * step;
    var nightNow = night();
    for (var cy = cy0; cy <= y1; cy += step) {
      for (var cx = cx0; cx <= x1; cx += step) {
        var k = h2(cx * 3, cy * 5) % 100;
        var x = cx + (h2(cx, cy + 1) % 44), y = cy + (h2(cx + 2, cy) % 40);
        var tt = World.at(x, y);
        var reg = regionAt(x, y);
        if (tt === TT.SAND || tt === TT.DOCK || tt === TT.STONE) {
          if (k < 16) {                                            /* gulls on the sand, docks and stone */
            var near = Math.abs(x - px) < 70 && Math.abs(y - py) < 70;
            gull(ctx, x, y - (near ? Math.round((1 - Math.abs(x - px) / 70) * 16) : 0), t, cx, near ? 1 : 0);
          } else if (k < 26 && tt === TT.SAND) {
            crab(ctx, x, y, t, cx * 0.7, Math.abs(x - px) < 42 && Math.abs(y - py) < 42);
          }
        } else if (tt === TT.GRASS || tt === TT.HIGH) {
          if (reg === 'frost') { if (k < 8) { P(ctx, ICE[3], x, y - 6); P(ctx, ICE[2], x + 1, y - 9); P(ctx, ICE[2], x + 2, y - 4); } }
          else if (nightNow) { if (k < 22) fireflies(ctx, x, y, t, cx * 0.31); }
          else if (k < 18) butterfly(ctx, x, y - 8, t, cx * 0.53);
          else if (k < 21) pig(ctx, x, y, t, cx * 0.9);
        } else if (tt === TT.DEEP && nightNow) {
          if (k < 26) {                                            /* bioluminescent specks */
            var a = (t * 0.4 + (h2(cx, cy) % 100) / 100) % 1;
            var sy = y + Math.round(Math.sin(a * 6.28) * 3);
            P(ctx, k & 1 ? '#7ff0d8' : '#b39cff', x + 3, sy);
            if (k < 9) P(ctx, '#eaffff', x + 4, sy);
          }
        }
      }
    }
    /* outpost animals on the walkable band near the camera: a little staged life */
    var lms = World.landmarks || [];
    for (var i = 0; i < lms.length; i++) {
      var lm = lms[i];
      if (lm.x < x0 - 120 || lm.x > x1 + 120 || lm.y < y0 - 120 || lm.y > y1 + 120) continue;
      if (lm.type === 'tavern') {
        cat(ctx, lm.x - 34, lm.y + 6, t, i * 1.7);
        dog(ctx, lm.x + 26, lm.y + 10 + Math.round(Math.sin(t * 1.2 + i) * 1), t, i * 2.3);
      }
      if (lm.type === 'tent' || lm.type === 'shipwright') pig(ctx, lm.x + 40, lm.y + 14, t, i * 3.1);
    }
  }

  /* ---------------------------------------------------------------- wind props */
  /* Pennants and hanging signs that answer the real G.wind angle. */
  function windProps(ctx, x0, y0, x1, y1, t, G) {
    var lms = World.landmarks || [], a = G.wind || 0;
    var amp = 1.2 + 1.6 * Math.abs(Math.sin(a));
    for (var i = 0; i < lms.length; i++) {
      var lm = lms[i];
      if (lm.x < x0 - 90 || lm.x > x1 + 90 || lm.y < y0 - 140 || lm.y > y1 + 60) continue;
      if (lm.type !== 'tavern' && lm.type !== 'beacon' && lm.type !== 'stone_arch' && lm.type !== 'tent') continue;
      var tipY = lm.type === 'beacon' ? lm.y - 120 : lm.y - (lm.type === 'tent' ? 54 : 74);
      var px0 = lm.x + (lm.type === 'tent' ? 12 : 22), sw = Math.sin(t * 2.4 + i) * amp;
      R(ctx, BK, px0 - 1, tipY, 1, 12);                         /* the halyard */
      for (var f = 0; f < 4; f++) {                             /* a 2px pennant walking the cloth */
        var fx = px0 + f * 2 + Math.round(sw * f * 0.6), fy = tipY + f;
        P(ctx, f < 2 ? GOLD2() : '#c2351a', fx, fy);
        P(ctx, f < 2 ? GOLD3() : '#8f1d10', fx, fy + 1);
      }
    }
  }

  /* ---------------------------------------------------------------- smoke and embers */
  function smoke(ctx, x0, y0, x1, y1, t, G) {
    var a = G.wind || 0, dx = Math.cos(a), dy = Math.sin(a);
    var lms = World.landmarks || [];
    for (var i = 0; i < lms.length; i++) {
      var lm = lms[i];
      if (lm.x < x0 - 80 || lm.x > x1 + 80 || lm.y < y0 - 160 || lm.y > y1 + 60) continue;
      var fire = lm.type === 'beacon' || lm.type === 'forge' || lm.type === 'tavern';
      if (!fire) continue;
      var bx = lm.x + (lm.type === 'beacon' ? 0 : 18), by = lm.y - (lm.type === 'beacon' ? 96 : 58);
      var n = lm.type === 'beacon' ? 6 : 4;
      for (var k = 0; k < n; k++) {
        var ph = ((t * 0.22 + k / n + i * 0.13) % 1);
        var sx = bx + dx * ph * 26 + Math.sin(t * 1.2 + k) * 2.2;
        var sy = by - ph * 30;
        var col = ph < 0.3 ? '#8a7c6a' : ph < 0.6 ? '#63574a' : '#453c34';
        P(ctx, col, sx, sy);
        if (ph > 0.25 && ph < 0.75) P(ctx, col, sx + 1, sy);
      }
      if (lm.type === 'beacon') {                               /* embers, brighter than the smoke */
        for (var e = 0; e < 3; e++) {
          var pe = ((t * 0.55 + e / 3) % 1);
          P(ctx, pe > 0.6 ? '#ffd166' : '#f08a1c', bx + dx * pe * 22 + Math.sin(t * 3 + e) * 1.6, by - 6 - pe * 22);
        }
      }
    }
  }

  /* ---------------------------------------------------------------- sea life */
  function sea(ctx, t, G) {
    if (!G || !G.sloop) return;
    var sx = G.sloop.x, sy = G.sloop.y, a = G.wind || 0;
    var cyc = (t * 0.34) % 1;                                    /* flying fish out ahead of the bow */
    if (G.mode === 'sail' && cyc < 0.34) {
      for (var i = 0; i < 4; i++) {
        var ph = cyc + i * 0.05;
        var fx = sx + Math.cos(a) * (44 + i * 13) + Math.sin(t * 2 + i) * 6;
        var fy = sy + Math.sin(a) * (44 + i * 13) - 4 - Math.sin(ph * 20) * 9;
        P(ctx, i & 1 ? '#dfeaff' : '#9fb6d8', fx, fy);
        P(ctx, '#caf0f8', fx - 1, fy + 1); P(ctx, '#8ec8e0', fx + 1, fy + 1);
      }
    }
    var dc = (t * 0.13) % 1;                                     /* dolphin in the wake */
    if (G.mode === 'sail' && dc < 0.09) {
      var k = Math.sin(dc / 0.09 * Math.PI);
      var dxp = sx - Math.cos(a) * 52, dyp = sy - Math.sin(a) * 52 - Math.round(k * 12);
      R(ctx, '#2c4a63', dxp, dyp + 2, 11, 2);
      R(ctx, '#456b86', dxp + 1, dyp + 1, 9, 2);
      P(ctx, '#9fb6d8', dxp + 2, dyp); P(ctx, '#caf0f8', dxp + 4, dyp);
      P(ctx, '#456b86', dxp + 5, dyp - 2); P(ctx, '#9fb6d8', dxp + 6, dyp - 1);
      P(ctx, '#dfeaff', dxp - 1, dyp + 3);
      dith(ctx, '#dfeaff', dxp - 3, dyp + 4, 16, 2, 1);
    }
  }

  /* ---------------------------------------------------------------- fog banks */
  function VW() { return window.Viewport ? Viewport.w : W; }
  function VH() { return window.Viewport ? Viewport.h : H; }
  function fog(ctx, t, w) {
    if (!(w > 0.05)) return;
    var a = Math.min(0.34, 0.34 * w);
    ctx.fillStyle = 'rgba(214,232,240,' + a.toFixed(3) + ')';
    for (var i = 0; i < 3; i++) {
      var y = VH() * 0.23 + i * 58 + Math.round(Math.sin(t * 0.25 + i) * 4);
      var x = ((t * (6 + i * 3)) % (VW() + 240)) - 120;
      for (var r = 0; r < 7; r++) {
        var rw = 120 - r * 10;
        ctx.fillRect(Math.round(x + r * 4), y + r, rw, 1);
      }
    }
  }

  /* ---------------------------------------------------------------- lightning */
  var flashAt = -99, nextFlash = 4 + Math.random() * 5;
  function storm(ctx, t, w) {
    if (!(w > 0.5)) return;
    if (t - flashAt > nextFlash) {
      if (Math.random() < 0.02) { flashAt = t; nextFlash = 5 + Math.random() * 7; }
    }
    var age = t - flashAt;
    if (age > 0 && age < 0.18) {
      ctx.fillStyle = 'rgba(226,240,255,' + (0.30 * (1 - age / 0.18)).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW(), VH());
    }
  }

  /* ---------------------------------------------------------------- open-sea life pass */
  /* Shared by the sailing world and the Watch Voyage backdrop. Every feature is placed
     from a hash of its cell, so it is periodic, deterministic, and culled to the view. */
  function isWater(x, y) {
    if (!window.World || !World.T) return true;
    var wt = World.at(x, y), T = World.T;
    return wt === T.DEEP || wt === T.SHALLOW;
  }
  function wakeRibbons(ctx, w, t) {
    if (!w || !(w.strength > 0.04)) return;
    var ax = w.ang === undefined ? (w.dir === -1 ? Math.PI : 0) : w.ang;
    var dx = -Math.cos(ax), dy = -Math.sin(ax), px = -dy, py = dx;
    var s = w.s || 1, len = (w.len || 64) * s, str = Math.max(0.25, Math.min(1, w.strength));
    var bx = w.x, by = w.y;
    /* two dithered foam ribbons peeling away from the stern */
    for (var i = 0; i < 9; i++) {
      var age = ((t * (0.36 + str * 0.18) + i / 9) % 1);
      var d = len * (0.10 + age * 0.9), spread = (5 + age * 25) * s;
      for (var side = 0; side < 2; side++) {
        var sg = side ? 1 : -1;
        var wob = Math.sin(t * 3.2 + i * 1.7 + side * 1.3) * 1.4 * s;
        var wx = bx + dx * d + px * spread * sg + wob;
        var wy = by + dy * d + py * spread * sg * 0.55 + Math.sin(t * 2.3 + i) * 0.7;
        var col = age < 0.28 ? '#f4ecd8' : age < 0.62 ? '#bfe8f3' : '#74b9d0';
        if (i % 3 === 1 && side) continue;
        R(ctx, col, wx, wy, age < 0.45 ? 2 : 1, 1);
        if (age < 0.3 && i % 2 === 0) P(ctx, '#ffffff', wx + (sg > 0 ? 1 : -1), wy - 1);
      }
      if (i % 2 === 0) P(ctx, i % 4 === 0 ? '#ffffff' : '#8fd0e2', bx + dx * d * 0.84 + Math.sin(t * 4 + i) * 1.2, by + dy * d * 0.84 + Math.sin(t * 3 + i) * 0.8);
    }
    /* churned foam right at the waterline */
    for (var f = -3; f <= 3; f++) {
      var fx = bx + dx * 3 * s + px * f * 3.1 * s + Math.sin(t * 3.4 + f) * 1.1;
      var fy = by + dy * 3 * s + py * f * 2.1 * s;
      P(ctx, f % 2 ? '#ffffff' : '#a9dfee', fx, fy);
    }
  }
  function sharkFin(ctx, x, y, dir, t, seed) {
    function F(c, dx, yy, w, h) { R(ctx, c, dir > 0 ? x + dx : x - dx - w + 1, yy, w, h); }
    var bob = Math.round(Math.sin(t * 2.2 + seed) * 1);
    y += bob;
    /* waterline foam ring around the fin */
    for (var fa = 0; fa < 12; fa++) {
      if (fa % 3 === 0) continue;
      var fang = fa / 12 * Math.PI * 2;
      P(ctx, fa % 2 ? '#bfe8f3' : '#e8fbff', x + Math.cos(fang) * 9, y + 4 + Math.sin(fang) * 2);
    }
    /* dark leading edge and 4-tone fin */
    F('#12384a', -6, y + 2, 15, 2);
    F('#9fe3f2', -4, y + 1, 4, 1); F('#d9f6ff', 4, y + 1, 3, 1);
    F('#14100c', -2, y - 6, 3, 2);
    F('#14100c', -3, y - 4, 5, 2);
    F('#14100c', -5, y - 2, 8, 2);
    F('#14100c', -6, y, 11, 3);
    F('#3b5c68', -2, y - 5, 2, 2);
    F('#5d8794', -3, y - 3, 3, 2);
    F('#5d8794', -4, y - 1, 5, 2);
    F('#9fc6d0', -1, y - 5, 1, 2); F('#cfeaf0', -3, y - 2, 1, 1);
    P(ctx, '#164b60', dir > 0 ? x + 7 : x - 8, y + 3);
  }
  function leapFish(ctx, x, y, dir, big) {
    var w = big ? 9 : 7, h = big ? 3 : 2, back = dir > 0 ? -1 : 1;
    /* dark silhouette */
    R(ctx, '#14100c', dir > 0 ? x - 1 : x - w, y - 1, w + 2, h + 2);
    R(ctx, '#14100c', dir > 0 ? x - 4 : x + w, y - (big ? 2 : 1), 4, big ? 3 : 2);
    R(ctx, '#dceff4', dir > 0 ? x : x - w + 1, y, w - 1, h);
    R(ctx, '#8fc2ce', dir > 0 ? x : x - w + 1, y + (big ? 1 : 0), w - 1, 1);
    P(ctx, '#ffffff', dir > 0 ? x + w - 3 : x - w + 3, y);
    P(ctx, '#e8fbff', dir > 0 ? x + 1 : x - 2, y - 2);
    P(ctx, '#bfe9f2', x + back * 5, y + 1);
  }
  function flotsam(ctx, x, y, kind, t, seed) {
    var bob = Math.round(Math.sin(t * 1.8 + seed) * 1);
    y += bob;
    var pulse = (t * 0.6 + seed * 0.17) % 1;
    /* waterline foam ring: broken ellipse of foam pixels around the floating hull */
    for (var a = 0; a < 18; a++) {
      if ((a + Math.floor(t * 2.2 + seed)) % 3 === 0) continue;
      var ang = a / 18 * Math.PI * 2;
      P(ctx, a % 4 === 0 ? '#ffffff' : (a % 2 ? '#bfe8f3' : '#9fe3f2'),
        x + 6 + Math.cos(ang) * (10 + pulse * 2), y + 4 + Math.sin(ang) * (3.2 + pulse * 0.8));
    }
    R(ctx, '#123e52', x - 5, y + 4, 22, 1);
    if (kind === 0) {                       /* floating keg: staves, iron hoops, bung */
      R(ctx, '#14100c', x + 1, y - 7, 12, 12);
      R(ctx, '#6b4226', x + 2, y - 6, 10, 10);
      R(ctx, '#a9743f', x + 3, y - 5, 3, 8); R(ctx, '#8a5a2b', x + 7, y - 5, 4, 8);
      R(ctx, '#4a2c17', x + 8, y - 4, 1, 6);
      R(ctx, '#14100c', x + 2, y - 3, 10, 1); R(ctx, '#14100c', x + 2, y + 1, 10, 1);
      R(ctx, '#9aa7b2', x + 3, y - 3, 3, 1); R(ctx, '#d4a84f', x + 8, y + 1, 3, 1);
      P(ctx, '#f0d089', x + 3, y - 2); P(ctx, '#c9d6e0', x + 9, y - 4);
    } else if (kind === 1) {                /* drifting crate: planks, iron corners, rope */
      R(ctx, '#14100c', x + 1, y - 6, 13, 11);
      R(ctx, '#8a5a2b', x + 2, y - 5, 11, 9);
      R(ctx, '#b07a42', x + 3, y - 4, 9, 2);
      R(ctx, '#5a3a1f', x + 3, y, 9, 1); R(ctx, '#5a3a1f', x + 7, y - 4, 1, 8);
      R(ctx, '#9aa7b2', x + 2, y - 5, 2, 2); R(ctx, '#9aa7b2', x + 11, y + 2, 2, 2);
      R(ctx, '#d4a84f', x + 4, y - 3, 2, 1); R(ctx, '#d4a84f', x + 9, y + 2, 2, 1);
      R(ctx, '#c9d6e0', x + 4, y - 6, 4, 1);
    } else {                                /* splintered planks: two broken boards, nails */
      R(ctx, '#14100c', x - 1, y - 2, 15, 4);
      R(ctx, '#7a5028', x, y - 1, 13, 2);
      R(ctx, '#b27a3c', x + 1, y - 1, 7, 1);
      R(ctx, '#14100c', x + 12, y - 3, 4, 3); R(ctx, '#8a5a2b', x + 13, y - 3, 2, 2);
      R(ctx, '#14100c', x + 2, y + 2, 9, 2); R(ctx, '#6b4226', x + 3, y + 2, 7, 1);
      P(ctx, '#c9d6e0', x + 5, y); P(ctx, '#c9d6e0', x + 6, y);
    }
  }
  function sirenRock(ctx, x, y, t, seed) {
    /* sea-stack with a perched siren, foam collar, and drifting song notes */
    var bob = Math.round(Math.sin(t * 0.9 + seed) * 1);
    var ry = y + bob;
    /* foam collar */
    var pulse = (t * 0.5 + seed * 0.13) % 1;
    for (var a = 0; a < 22; a++) {
      if ((a + Math.floor(t * 2)) % 2) continue;
      var ang = a / 22 * Math.PI * 2;
      P(ctx, a % 3 ? '#bfe8f3' : '#ffffff', x + Math.cos(ang) * (20 + pulse * 4), ry + Math.sin(ang) * (5 + pulse));
    }
    /* rock: 4-tone dither + dark outline, rising out of the sea */
    R(ctx, '#14100c', x - 17, ry - 12, 34, 13);
    R(ctx, '#14100c', x - 13, ry - 20, 25, 9);
    R(ctx, '#14100c', x - 7, ry - 25, 13, 6);
    R(ctx, '#4a4a52', x - 15, ry - 10, 30, 10);
    R(ctx, '#6e6e78', x - 11, ry - 18, 21, 9);
    R(ctx, '#3a3a42', x - 15, ry - 2, 30, 2);
    R(ctx, '#9a9aa4', x - 9, ry - 21, 11, 3);
    R(ctx, '#c9d6e0', x - 5, ry - 23, 5, 1);
    dith(ctx, '#5a5a64', x - 11, ry - 8, 21, 4, 0);
    R(ctx, '#14100c', x - 10, ry - 12, 6, 1); R(ctx, '#14100c', x + 4, ry - 14, 7, 1);
    for (var w = 0; w < 5; w++) {                    /* kelp strands */
      var kx = x - 14 + w * 7 + Math.sin(t * 1.7 + w + seed) * 2;
      R(ctx, w % 2 ? '#2f6a3a' : '#4f9a5a', kx, ry - 3, 1, 4 + (w % 2) * 2);
    }
    /* siren tail draped over the rock, 4-tone teal with dark outline */
    var sy = ry - 24;
    var tailSw = Math.round(Math.sin(t * 1.6 + seed) * 2);
    R(ctx, '#14100c', x - 2, sy + 2, 12, 9);
    R(ctx, '#14100c', x + 8, sy + 7, 7 + tailSw, 8);
    R(ctx, '#127a7e', x, sy + 3, 8, 7);
    R(ctx, '#52e6c0', x + 1, sy + 4, 3, 2);
    R(ctx, '#0b5a63', x + 6, sy + 6, 3, 4);
    R(ctx, '#2ab3c9', x + 10 + Math.max(0, tailSw), sy + 9, 5, 5);
    R(ctx, '#52e6c0', x + 9 + Math.max(0, tailSw), sy + 8, 5, 2);
    R(ctx, '#b8fff0', x + 12 + Math.max(0, tailSw), sy + 12, 2, 3);
    R(ctx, '#14100c', x + 15 + Math.max(0, tailSw), sy + 9, 2, 8);
    /* torso, arm, head and long teal hair */
    R(ctx, '#14100c', x - 6, sy - 5, 13, 11);
    R(ctx, '#14100c', x - 5, sy - 12, 11, 8);
    R(ctx, '#d49a68', x - 4, sy - 4, 9, 7);
    R(ctx, '#a56a3f', x + 1, sy - 1, 3, 4);
    R(ctx, '#1f6f76', x - 4, sy + 2, 9, 4);     /* shell bodice */
    R(ctx, '#52e6c0', x - 3, sy + 2, 3, 2);
    R(ctx, '#d49a68', x - 7, sy - 4, 3, 5);     /* arm */
    R(ctx, '#0b5a63', x - 5, sy - 11, 11, 4);   /* hair crown */
    R(ctx, '#127a7e', x - 6, sy - 8, 4, 10);
    R(ctx, '#2ab3c9', x + 3, sy - 9, 3, 9);
    R(ctx, '#52e6c0', x - 5, sy - 10, 3, 2);
    R(ctx, '#d49a68', x - 2, sy - 9, 6, 5);     /* face */
    P(ctx, '#14100c', x, sy - 7); P(ctx, '#14100c', x + 3, sy - 7);
    P(ctx, '#fdf6e3', x + 2, sy - 6);
    P(ctx, '#7a2a2a', x + 1, sy - 5);
    /* subtle cue: small rising song note pixels */
    for (var n = 0; n < 3; n++) {
      var np = (t * 0.38 + n / 3 + seed * 0.07) % 1;
      var nx = x + 8 + Math.sin(t * 2 + n * 2) * 2 + n * 3, ny = sy - 12 - Math.round(np * 16);
      if (np > 0.82) continue;
      P(ctx, n === 1 ? '#f0d089' : '#9ffcff', nx, ny); P(ctx, n === 1 ? '#f0d089' : '#9ffcff', nx, ny + 1);
      P(ctx, n === 1 ? '#f0d089' : '#9ffcff', nx + 1, ny + 2);
      if (np < 0.5) P(ctx, '#ffffff', nx - 1, ny + 2);
    }
  }
  function surfacingSiren(ctx, x, y, t, seed, k, s) {
    /* brief head-and-shoulders surfacing with a tail arc and ripple cues; s=2 is the near-lane 2x pose */
    var big = s === 2;
    if (big) { ctx.save(); ctx.translate(x, y); ctx.scale(2, 2); ctx.translate(-x, -y); }
    var rise = Math.max(0, Math.min(1, k));
    var yy = y + Math.round((1 - rise) * 12);
    var bob = Math.round(Math.sin(t * 3 + seed) * 1);
    /* tail arc slipping back under */
    R(ctx, '#14100c', x + 5, yy + 1, 12, 5);
    R(ctx, '#127a7e', x + 6, yy + 2, 9, 3);
    R(ctx, '#52e6c0', x + 8, yy + 1, 5, 2);
    R(ctx, '#2ab3c9', x + 15, yy - 1, 4, 5);
    R(ctx, '#b8fff0', x + 16, yy - 2, 2, 3);
    /* ring ripples */
    for (var a = 0; a < 20; a++) {
      if (a % 2) continue;
      var ang = a / 20 * Math.PI * 2;
      P(ctx, a % 4 ? '#bfe8f3' : '#ffffff', x + 2 + Math.cos(ang) * (15 + (1 - rise) * 9), y + 3 + Math.sin(ang) * 4);
    }
    /* head with dark outline, teal hair, pale face */
    R(ctx, '#14100c', x - 7, yy - 12 + bob, 15, 15);
    R(ctx, '#0b5a63', x - 6, yy - 11 + bob, 13, 7);
    R(ctx, '#127a7e', x - 6, yy - 5 + bob, 4, 7);
    R(ctx, '#2ab3c9', x + 3, yy - 7 + bob, 4, 8);
    R(ctx, '#52e6c0', x - 5, yy - 10 + bob, 5, 2);
    R(ctx, '#d49a68', x - 3, yy - 7 + bob, 8, 7);
    P(ctx, '#14100c', x - 1, yy - 4 + bob); P(ctx, '#14100c', x + 2, yy - 4 + bob);
    P(ctx, '#7a2a2a', x, yy - 2 + bob); P(ctx, '#fdf6e3', x + 1, yy - 3 + bob);
    R(ctx, '#d49a68', x - 5, yy + 3 + bob, 12, 4);
    R(ctx, '#1f6f76', x - 4, yy + 5 + bob, 10, 3);
    /* one clear note above the water */
    P(ctx, '#9ffcff', x + 9, yy - 16 + bob); R(ctx, '#9ffcff', x + 9, yy - 16 + bob, 1, 4); P(ctx, '#9ffcff', x + 11, yy - 13 + bob);
    if (big) ctx.restore();
  }

  /* Watch Voyage view: the sea streams left -> right past the bow (the ship faces left, wake trails right).
     Flotsam, siren rocks, surfacing mermaids, fish schools and a patrol fin live on endless virtual-x lanes so
     every item drifts across the view with depth parallax instead of sitting in a fixed screen cell. */
  function tripLife(ctx, x0, seaTop, x1, bottom, t, trav, wake, noSirens) {
    var spanY = Math.max(1, bottom - seaTop);
    var spanX = Math.max(1, x1 - x0);
    function depth(y) { return Math.max(0, Math.min(1, (y - seaTop) / spanY)); }
    function laneSpeed(y) { return trav * (0.42 + depth(y) * 0.88); }
    function foamTrail(x, y, t, seed, len) {
      for (var i = 0; i < len; i++) {
        var fx = x - 12 - i * 8 + Math.sin(t * 2.2 + seed + i) * 1.5;
        if (fx < x0 - 8 || fx > x1 + 8) continue;
        R(ctx, i % 2 ? '#9fe3f2' : '#e8fbff', fx, y + (i & 1), 4 + ((i + seed) % 3) * 2, 1);
        if (i % 2 === 0) R(ctx, '#bfe8f3', fx + 2, y + 1 - (i & 1), 2, 1);
      }
    }

    /* floating barrels, crates and splintered planks: one endless lane every 92px of depth */
    var laneStep = 92;
    for (var ly = seaTop + 24; ly < bottom - 10; ly += laneStep) {
      var rowSeed = h2(Math.round(ly), 41);
      var fy = Math.min(bottom - 8, ly + (rowSeed % 16));
      var df = laneSpeed(fy), sc = t * df;
      var gap = 240 + (h2(Math.round(ly), 53) % 150);
      var off = h2(Math.round(ly), 59) % gap;
      var k0 = Math.floor((x0 - sc - off) / gap) - 1, k1 = Math.ceil((x1 - sc - off) / gap) + 1;
      for (var k = k0; k <= k1; k++) {
        var iid = h2(k + 700, Math.round(ly) + 11);
        var bx = k * gap + off + (iid % 110) - 55 + sc + Math.sin(t * 1.2 + k * 1.3 + rowSeed) * 2.2;
        if (bx < x0 - 22 || bx > x1 + 22) continue;
        var by = fy + (iid % 10) + Math.sin(t * 1.9 + k * 1.1 + rowSeed) * 1.2;
        flotsam(ctx, Math.round(bx), Math.round(by), iid % 3, t, iid % 97);
      }
    }

    /* sea-stack sirens on two horizon-side lanes, singing while they stream past */
    if (!noSirens) {
      for (var rl = 0; rl < 2; rl++) {
        var ry = seaTop + spanY * (rl ? 0.56 : 0.32);
        if (ry > bottom - 24) ry = bottom - 24;
        var rseed = h2(rl + 91, 23);
        var rgap = (rl ? 590 : 470) + (rseed % 130);
        var roff = (rseed * 7) % rgap;
        var rsc = t * trav * (0.46 + rl * 0.12);
        var rk0 = Math.floor((x0 - rsc - roff) / rgap) - 1, rk1 = Math.ceil((x1 - rsc - roff) / rgap) + 1;
        for (var rk = rk0; rk <= rk1; rk++) {
          var rid = h2(rk + 400, rl + 7);
          var rx = rk * rgap + roff + rsc + Math.sin(t * 0.55 + rk * 1.7 + rl) * 6;
          if (rx < x0 - 44 || rx > x1 + 44) continue;
          var ryy = ry + Math.sin(t * 0.9 + rid) * 1.2;
          foamTrail(Math.round(rx) - 14, Math.round(ryy) + 2, t, rid, 4);
          sirenRock(ctx, Math.round(rx), Math.round(ryy), t, rid);
        }
      }
    }

    /* surfacing mermaids on three lanes; the nearest lane renders 2x with a longer wake */
    if (!noSirens) {
      var mLanes = [
        { f: 0.40, size: 1, gap: 330 },
        { f: 0.70, size: 1, gap: 410 },
        { f: 0.93, size: 2, gap: 640 }
      ];
      for (var ml = 0; ml < mLanes.length; ml++) {
        var L = mLanes[ml];
        var my = Math.min(bottom - 14, seaTop + spanY * L.f);
        var mseed = h2(ml + 51, 29);
        var mgap = L.gap + (mseed % 110);
        var moff = Math.round(mseed * 0.37) % mgap;
        var msc = t * laneSpeed(my);
        var mk0 = Math.floor((x0 - msc - moff) / mgap) - 1, mk1 = Math.ceil((x1 - msc - moff) / mgap) + 1;
        for (var mk = mk0; mk <= mk1; mk++) {
          var mid = h2(mk + 300, ml + 13);
          var mx = mk * mgap + moff + msc + Math.sin(t * 0.8 + mk + ml) * 3;
          if (mx < x0 - 36 || mx > x1 + 36) continue;
          var mper = (L.size === 2 ? 8.5 : 6.2) + (mid % 30) / 10;
          var mph = ((t + (mid % 100) / 100 * mper) % mper + mper) % mper / mper;
          if (mph > 0.44) continue;
          var mr = Math.sin(mph / 0.44 * Math.PI);
          if (mr < 0.10) continue;
          var mmy = my + (mid % 8) - 4;
          foamTrail(Math.round(mx) - (L.size === 2 ? 22 : 12), Math.round(mmy) + 3, t, mid, L.size === 2 ? 6 : 3);
          surfacingSiren(ctx, Math.round(mx), Math.round(mmy), t, mid, mr, L.size);
        }
      }
    }

    /* leaping fish school: one silver burst crossing every few seconds, riding the same current */
    var fper = 7.2;
    var fph = ((t % fper) + fper) % fper / fper;
    if (fph < 0.30) {
      var ft = fph / 0.30;
      var baseY = Math.min(bottom - 24, seaTop + spanY * 0.62);
      if (baseY > seaTop + 8) {
        var travelX = x0 - 26 + ft * (spanX + 52);
        for (var j = 0; j < 5; j++) {
          var u = ft + (j - 2) * 0.04;
          if (u < 0 || u > 1) continue;
          var lx = travelX - (j - 2) * 14;
          var arc = Math.sin(u * Math.PI);
          var ly2 = baseY + (j % 2) * 5 - Math.round(arc * (10 + (j % 2) * 5));
          if (arc < 0.32) {
            P(ctx, '#e8fbff', lx - 6, baseY + 2); P(ctx, '#bfe8f3', lx - 8, baseY + 1); P(ctx, '#ffffff', lx - 5, baseY + 3);
          }
          leapFish(ctx, lx, ly2, 1, j === 2);
          if (arc > 0.5 && j % 2 === 0) P(ctx, '#bfe8f3', lx - 2, ly2 + 3);
        }
      }
    }

    /* a patrolling shark fin in the middle distance */
    var sper = 13 + (h2(7, 9) % 5);
    var sph = ((t % sper) + sper) % sper / sper;
    if (sph < 0.7) {
      var sy = Math.min(bottom - 26, seaTop + spanY * 0.50) + Math.sin(t * 2.1 + 2) * 2;
      if (sy > seaTop + 12) {
        var sxf = x0 - 24 + (sph / 0.7) * (spanX + 48);
        sharkFin(ctx, sxf, sy, 1, t, 17);
        if (Math.floor(t * 3) % 3 === 0) { P(ctx, '#bfe8f3', sxf - 10, sy + 4); P(ctx, '#e8fbff', sxf - 14, sy + 3); }
      }
    }

    if (wake) wakeRibbons(ctx, wake, t);
  }

  /* mode 'world' uses world coordinates; 'view' uses the 480x320 / 480x1039 screen buffer. */
  function openSea(ctx, x0, y0, x1, y1, t, o) {
    o = o || {};
    var worldMode = o.mode === 'world';
    var horizon = o.horizon !== undefined ? o.horizon : y0;
    var seaTop = Math.max(y0, horizon);
    if (y1 <= seaTop + 4) { if (o.wake) wakeRibbons(ctx, o.wake, t); return; }
    var waterOk = o.waterOk || (worldMode ? isWater : null);
    var noSirens = !!o.noSirens || !!(window.Intro && Intro.castoffActive && Intro.castoffActive());
    function ok(x, y) { return !waterOk || waterOk(x, y); }

    /* layered GBA swell: multi-tone troughs, rolling whitecaps and drifting foam */
    var spanY = Math.max(1, y1 - seaTop);
    var rows = worldMode ? 6 : 7;
    for (var r = 0; r < rows; r++) {
      var depth = r / (rows - 1);
      var fy = seaTop + spanY * (0.08 + depth * 0.86) + Math.sin(t * 0.34 + r * 1.1) * (1.5 + depth * 1.5);
      var step = 46 + r * 13, speed = 5 + r * 2.6;
      var off = (t * speed + r * 19) % step;
      var len = 12 + r * 3.5;
      for (var gx = Math.floor(x0 / step) * step - step + off; gx < x1 + step; gx += step) {
        var wx = gx + ((r * 13) % 9);
        if (wx + len < x0 || wx > x1) continue;
        var crest = Math.round(fy + Math.sin(wx * 0.045 + t * 1.4 + r) * (1.2 + depth * 1.4));
        if (ok(wx + len / 2, crest) === false) continue;
        var hsh = h2(Math.floor(wx * 0.25), r * 31 + 7);
        var wl = len + (hsh % 9);
        R(ctx, r % 2 ? '#16465c' : '#123c50', wx + 2, crest + 2, wl, 1);
        R(ctx, r % 2 ? '#215f78' : '#1b5269', wx + 1, crest + 1, wl - 2, 1);
        R(ctx, r % 2 ? '#7fd0e4' : '#5fb5cf', wx + 2, crest, Math.max(4, wl - 6), 1);
        if (r >= 1 && (hsh % 3) !== 0) {
          var capX = wx + 3 + (hsh % Math.max(2, wl - 8));
          P(ctx, '#e8fbff', capX, crest - 1); P(ctx, '#e8fbff', capX + 1, crest - 1);
          P(ctx, '#bfe8f3', capX + 2, crest - 1);
          if (r >= 3 && (hsh % 2) === 0) P(ctx, '#ffffff', capX + 3, crest - 2);
        }
        if (r >= 2 && (hsh % 5) === 0) {
          R(ctx, '#9fe0d8', wx + Math.round(wl * 0.55), crest + 3, 5, 1);
          P(ctx, '#c8f1e6', wx + Math.round(wl * 0.55) + 1, crest + 3);
        }
      }
    }

    /* occasional soaring gulls crossing the open water */
    var gw = 420, gh = 190;
    for (var gy0 = Math.floor(seaTop / gh) * gh; gy0 <= y1 + gh; gy0 += gh) {
      for (var gx0 = Math.floor(x0 / gw) * gw; gx0 <= x1 + gw; gx0 += gw) {
        var gid = h2(gx0 * 5 + 2, gy0 * 7 + 3);
        if (gid % 3 !== 0) continue;
        var gper = 16 + r01(gx0, gy0, 11) * 9;
        var gph = (((t + r01(gx0, gy0, 12) * gper) % gper) + gper) % gper / gper;
        if (gph > 0.72) continue;
        var gdir = (gid & 4) ? 1 : -1, gk = gph / 0.72;
        var gx = gdir > 0 ? gx0 - 30 + gk * (gw + 60) : gx0 + gw + 30 - gk * (gw + 60);
        var gy = gy0 + 26 + (h2(gx0 + 1, gy0 + 1) % Math.max(16, gh - 52)) + Math.sin(t * 1.6 + gid) * 5;
        if (gx < x0 - 12 || gx > x1 + 12 || gy < seaTop + 8 || gy > y1 - 10) continue;
        var flap = Math.sin(t * 8 + gid) > 0 ? 1 : -1;
        R(ctx, '#f4ecd8', gx, gy, 3, 1);
        R(ctx, '#e9e6dd', gx - 2, gy - flap, 2, 1); R(ctx, '#e9e6dd', gx + 3, gy - flap, 2, 1);
        P(ctx, '#d4a84f', gx + 3, gy + 1);
      }
    }

    /* view mode (Watch Voyage + menu backdrop): stream the sea life past the ship on endless lanes */
    if (!worldMode) {
      var ib = o.itemBottom !== undefined ? Math.min(y1, Math.max(seaTop + 8, o.itemBottom)) : y1;
      tripLife(ctx, x0, seaTop, x1, ib, t, o.travel || 0, o.wake, noSirens);
      return;
    }

    /* shark fins cruising through open water */
    var sw = 196, sh = 118;
    for (var sy0 = Math.floor(seaTop / sh) * sh; sy0 <= y1 + sh; sy0 += sh) {
      for (var sx0 = Math.floor(x0 / sw) * sw; sx0 <= x1 + sw; sx0 += sw) {
        var sid = h2(sx0 * 3 + 1, sy0 * 5 + 2);
        if (sid % 2 !== 0) continue;
        var per = 6.5 + (r01(sx0, sy0, 1) * 4.5);
        var ph = (((t + r01(sx0, sy0, 2) * per) % per) + per) % per / per;
        if (ph > 0.55) continue;
        var dir = (sid & 4) ? 1 : -1, k = ph / 0.55;
        var fx = dir > 0 ? sx0 - 24 + k * (sw + 48) : sx0 + sw + 24 - k * (sw + 48);
        var fy = sy0 + 18 + (h2(sx0, sy0) % Math.max(14, sh - 40)) + Math.sin(t * 2.1 + sid) * 2;
        if (fx < x0 - 30 || fx > x1 + 30 || fy < seaTop + 10 || fy > y1 - 4) continue;
        if (!ok(fx, fy + 2)) continue;
        sharkFin(ctx, fx, fy, dir, t, sid);
      }
    }

    /* schools of leaping fish: a short silver burst every few seconds */
    var fw = 214, fh = 112;
    for (var fy0 = Math.floor(seaTop / fh) * fh; fy0 <= y1 + fh; fy0 += fh) {
      for (var fx0 = Math.floor(x0 / fw) * fw; fx0 <= x1 + fw; fx0 += fw) {
        var fid = h2(fx0 * 7 + 3, fy0 * 11 + 5);
        if (fid % 2 !== 1) continue;
        var fper = 8.5 + r01(fx0, fy0, 3) * 5;
        var fph = (((t + r01(fx0, fy0, 4) * fper) % fper) + fper) % fper / fper;
        if (fph > 0.34) continue;
        var fdir = (fid & 8) ? 1 : -1, travel = fph / 0.34;
        var baseX = fdir > 0 ? fx0 - 18 + travel * (fw + 24) : fx0 + fw + 18 - travel * (fw + 24);
        var baseY = fy0 + 28 + (h2(fx0 + 2, fy0) % Math.max(14, fh - 48));
        for (var j = 0; j < 5; j++) {
          var u = travel + (j - 2) * 0.045;
          if (u < 0 || u > 1) continue;
          var lx = baseX - fdir * (j - 2) * 13;
          var arc = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
          var ly = baseY + (j % 2) * 5 - Math.round(arc * (11 + (j % 2) * 5));
          if (lx < x0 - 10 || lx > x1 + 10 || ly < seaTop + 4 || ly > y1 - 8) continue;
          if (!ok(lx, baseY + 4)) continue;
          /* takeoff splash once, under the arc */
          if (arc < 0.35) {
            var spx = baseX - fdir * (j - 2) * 13 - fdir * 6;
            P(ctx, '#e8fbff', spx, baseY + 2); P(ctx, '#bfe8f3', spx - fdir * 2, baseY + 1); P(ctx, '#ffffff', spx + fdir, baseY + 3);
          }
          leapFish(ctx, lx, ly, fdir, j === 2);
          if (arc > 0.5 && j % 2 === 0) P(ctx, '#bfe8f3', lx - fdir * 2, ly + 3);
        }
      }
    }

    /* floating barrels, crates and splintered flotsam */
    var bw = 212, bh = 118;
    for (var by0 = Math.floor(seaTop / bh) * bh; by0 <= y1 + bh; by0 += bh) {
      for (var bx0 = Math.floor(x0 / bw) * bw; bx0 <= x1 + bw; bx0 += bw) {
        var bid = h2(bx0 * 13 + 4, by0 * 17 + 6);
        if (bid % 3 !== 0) continue;
        var bper = 15 + r01(bx0, by0, 5) * 7;
        var bph = (((t + r01(bx0, by0, 6) * bper) % bper) + bper) % bper / bper;
        if (bph > 0.34) continue;
        var bdir = (bid & 2) ? 1 : -1, btravel = bph / 0.34;
        var bx = bdir > 0 ? bx0 + 16 + btravel * (bw * 0.32) : bx0 + bw - 30 - btravel * (bw * 0.32);
        var by = by0 + 26 + (h2(bx0, by0 + 2) % Math.max(14, bh - 46));
        if (bx < x0 - 18 || bx > x1 + 18 || by < seaTop + 14 || by > y1 - 8) continue;
        if (!ok(bx + 8, by + 2)) continue;
        flotsam(ctx, Math.round(bx), Math.round(by), bid % 3, t, bid);
      }
    }

    /* sea-stack sirens: perched, combing their hair and trailing song notes */
    var rw = 330, rh = 188;
    if (!noSirens)
    for (var ry0 = Math.floor(seaTop / rh) * rh; ry0 <= y1 + rh; ry0 += rh) {
      for (var rx0 = Math.floor(x0 / rw) * rw; rx0 <= x1 + rw; rx0 += rw) {
        var rid = h2(rx0 * 19 + 7, ry0 * 23 + 9);
        if (rid % 4 !== 0) continue;
        var rper = 17 + r01(rx0, ry0, 7) * 8;
        var rph = (((t + r01(rx0, ry0, 8) * rper) % rper) + rper) % rper / rper;
        if (rph > 0.82) continue;
        var rx = rx0 + 38 + (rid % Math.max(36, rw - 92));
        var ry = ry0 + 62 + (h2(rx0 + 1, ry0 + 1) % Math.max(22, rh - 94));
        if (rx < x0 - 40 || rx > x1 + 40 || ry < seaTop + 34 || ry > y1 - 6) continue;
        if (!ok(rx, ry + 2) || !ok(rx - 15, ry + 2) || !ok(rx + 15, ry + 2)) continue;
        sirenRock(ctx, Math.round(rx), Math.round(ry), t, rid);
      }
    }

    /* surfacing sirens: brief rise, splash ring, and a single note */
    var uw = 250, uh = 122;
    if (!noSirens)
    for (var uy0 = Math.floor(seaTop / uh) * uh; uy0 <= y1 + uh; uy0 += uh) {
      for (var ux0 = Math.floor(x0 / uw) * uw; ux0 <= x1 + uw; ux0 += uw) {
        var uid = h2(ux0 * 29 + 11, uy0 * 31 + 13);
        if (uid % 3 !== 2) continue;
        var uper = 11 + r01(ux0, uy0, 9) * 6;
        var uph = (((t + r01(ux0, uy0, 10) * uper) % uper) + uper) % uper / uper;
        if (uph > 0.30) continue;
        var uk = uph / 0.30, urise = Math.sin(uk * Math.PI);
        if (urise < 0.12) continue;
        var ux = ux0 + 46 + (uid % Math.max(36, uw - 92));
        var uy = uy0 + 34 + (h2(ux0 + 3, uy0 + 2) % Math.max(18, uh - 58));
        if (ux < x0 - 24 || ux > x1 + 24 || uy < seaTop + 24 || uy > y1 - 12) continue;
        if (!ok(ux, uy + 4)) continue;
        surfacingSiren(ctx, Math.round(ux), Math.round(uy), t, uid, urise);
      }
    }

    if (o.wake) wakeRibbons(ctx, o.wake, t);
  }

  /* ---------------------------------------------------------------- public world pass */
  function world(ctx, x0, y0, x1, y1, G) {
    if (!window.World || !Game || !Game.g) return;
    var t = G.time || 0;
    /* open-sea glints only: island pixels belong to the committed raster paintings */
    water(ctx, x0, y0, x1, y1, t);
    /* warm lantern glow pools at dusk and night: hard-edged dithered amber diamonds */
    if (window.World.lanterns && (night() || dusk())) {
      var lr = 10;
      for (var li = 0; li < World.lanterns.length; li++) {
        var lp = World.lanterns[li];
        if (lp.x < x0 - 20 || lp.x > x1 + 20 || lp.y < y0 - 20 || lp.y > y1 + 20) continue;
        var lph = Math.floor(t * 3 + li) % 2;
        for (var ly = -lr; ly <= lr; ly++) for (var lx = -lr; lx <= lr; lx++) {
          var lq = Math.abs(lx) + Math.abs(ly);
          if (lq > lr || ((lx + ly + lph) & 1)) continue;
          P(ctx, lq < lr * 0.45 ? 'rgba(255,196,96,.18)' : 'rgba(255,142,46,.09)', lp.x + lx, lp.y - 6 + ly);
        }
      }
    }
    var sl = G.sloop;
    var wk = sl ? {
      x: sl.x, y: sl.y + 5, ang: sl.angle || 0, s: 1,
      len: 62, strength: Math.min(1, (sl.speed || 0) / 24)
    } : null;
    openSea(ctx, x0, y0, x1, y1, t, { mode: 'world', horizon: y0, wake: wk });
  }
  function actors(ctx, x0, y0, x1, y1, G) {
    if (!window.World || !Game || !Game.g) return;
    var t = G.time || 0;
    sea(ctx, t, G);
  }

  /* ---------------------------------------------------------------- time of day grade */
  /* Dithered veils only. Night is a deep indigo checker, dusk a warm band along the bottom. */
  function grade(ctx, t) {
    var vw = VW(), vh = VH();
    if (night()) {
      veil(ctx, 'rgba(12,16,44,.62)', 0, 0, 0, vw, vh);
      veil(ctx, 'rgba(20,26,66,.34)', 1, 0, 0, vw, vh);
      /* a few stars, twinkling in place: the veil and the silver water do the rest */
      for (var i = 0; i < 26; i++) {
        var sx = (h2(i, 7) % Math.max(1, vw - 10)) + 4, sy = (h2(i, 3) % Math.max(1, Math.round(vh * 0.45))) + 6;
        if (Math.sin(t * 2 + i * 1.7) < -0.2) continue;
        P(ctx, i % 5 === 0 ? '#dfeaff' : '#8ea6c8', sx, sy);
      }
    } else if (dusk()) {
      veil(ctx, 'rgba(255,160,96,.16)', 0, 0, 0, vw, vh);
      var band = 30;
      for (var r = 0; r < 6; r++) {
        var yy = vh - band + r * 6;
        veil(ctx, r < 3 ? 'rgba(255,196,120,.26)' : 'rgba(255,140,90,.18)', r & 1, 0, yy, vw, 6);
      }
    }
  }

  /* ---------------------------------------------------------------- screen-space weather */
  function sky(ctx, G) {
    if (!G) return;
    var t = G.time || 0, w = G.atmoW || [];
    grade(ctx, t);
    fog(ctx, t, w[2] > 0.5 ? 0.9 : (w[6] || 0));
    storm(ctx, t, w[0] || 0);
  }

  /* ---------------------------------------------------------------- deck life */
  function deck(ctx, G, v) {
    if (!G) return;
    var t = G.time || 0, a = G.wind || 0;
    var n = night();
    grade(ctx, t);
    /* rigging ropes that breathe with the wind, then two lanterns on the shrouds */
    for (var r = 0; r < 3; r++) {
      var rx = 66 + r * 118, sw = Math.round(Math.sin(t * 1.3 + r * 1.7) * (1 + Math.abs(Math.sin(a))));
      line(ctx, 'rgba(20,16,12,.55)', rx, 60, rx + sw, 116);
      line(ctx, '#2a1a10', rx + 1, 60, rx + 1 + sw, 116);
    }
    [[120, 266], [360, 260]].forEach(function (L, i) {
      var ox = Math.round(Math.sin(t * 1.7 + i * 2.2) * 2.5);
      var lx = L[0] + ox, ly = L[1];
      P(ctx, '#2a1a10', L[0], ly - 8); P(ctx, '#2a1a10', L[0], ly - 7);
      R(ctx, BK, lx - 3, ly - 2, 7, 8);
      R(ctx, '#7a5028', lx - 2, ly - 1, 5, 6);
      R(ctx, '#ffd166', lx - 1, ly, 3, 4);
      P(ctx, '#fff3b0', lx, ly + 1);
      P(ctx, '#e0a93a', lx - 2, ly + 5); P(ctx, '#e0a93a', lx + 2, ly + 5);
      if (n) {                                                  /* warm dithered pool on the planks */
        dith(ctx, 'rgba(255,209,102,.30)', lx - 14, ly + 8, 28, 10, 0);
        dith(ctx, 'rgba(255,209,102,.18)', lx - 20, ly + 12, 40, 8, 1);
      }
    });
    /* coil of rope and a bucket, quietly alive: they shift with the swell */
    var bob = Math.round(Math.sin((v && v.arrivalAt ? Math.sin(t) : t) * 1.4) * 0.6);
    R(ctx, BK, 232, 236 + bob, 14, 6); R(ctx, WOOD[2], 233, 237 + bob, 12, 4);
    R(ctx, '#c9b99a', 234, 237 + bob, 10, 1); P(ctx, '#8a8272', 238, 239 + bob);
    /* gulls following the sloop, two frames */
    for (var g2 = 0; g2 < 2; g2++) {
      var gx = 150 + g2 * 168 + Math.sin(t * 0.7 + g2) * 12;
      var gy = 44 + Math.sin(t * 1.1 + g2 * 2) * 4 + g2 * 8;
      var fl = Math.floor(t * 6 + g2) % 2;
      P(ctx, BONE[3], gx, gy); P(ctx, BONE[3], gx + 2, gy);
      P(ctx, BONE[2], gx + 1, gy + 1);
      if (fl) { P(ctx, BONE[2], gx - 1, gy - 1); P(ctx, BONE[2], gx + 3, gy - 1); }
      else { P(ctx, STONE[3], gx - 1, gy); P(ctx, STONE[3], gx + 3, gy); }
    }
  }

  /* ---------------------------------------------------------------- interior life */
  function room(ctx, t) {
    /* dust motes in the hearth light and a lazy spark now and then */
    for (var i = 0; i < 14; i++) {
      var x = 24 + ((i * 97 + Math.sin(t * 0.3 + i) * 14) % 432);
      var y = 40 + ((i * 53 + t * (3 + (i % 3))) % 150);
      if (y > 178) continue;
      P(ctx, i & 1 ? 'rgba(255,236,180,.35)' : 'rgba(220,200,150,.22)', x, y);
    }
    var sp = (t * 0.6) % 1;                                     /* hearth sparks rise on the draft */
    for (var s = 0; s < 3; s++) {
      var ph = (sp + s / 3) % 1;
      P(ctx, ph > 0.5 ? '#ffd166' : '#f08a1c', 344 + Math.sin(t * 2 + s * 2) * 10, 150 - ph * 26);
    }
  }

  /* counts of what the fauna pass would place in a view, for the headless check */
  function probe(x0, y0, x1, y1) {
    var TT = T(), out = { gull: 0, crab: 0, butterfly: 0, firefly: 0, plankton: 0 }, step = 78;
    var nightNow = night();
    var cx0 = Math.floor(x0 / step) * step, cy0 = Math.floor(y0 / step) * step;
    for (var cy = cy0; cy <= y1; cy += step) {
      for (var cx = cx0; cx <= x1; cx += step) {
        var k = h2(cx * 3, cy * 5) % 100;
        var x = cx + (h2(cx, cy + 1) % 44), y = cy + (h2(cx + 2, cy) % 40);
        var tt = World.at(x, y);
        if (tt === TT.SAND || tt === TT.DOCK || tt === TT.STONE) {
          if (k < 16) out.gull++;
          else if (k < 26 && tt === TT.SAND) out.crab++;
        } else if (tt === TT.GRASS || tt === TT.HIGH) {
          if (nightNow) { if (k < 22) out.firefly++; }
          else if (k < 18) out.butterfly++;
        } else if (tt === TT.DEEP && nightNow) { if (k < 26) out.plankton++; }
      }
    }
    return out;
  }

  window.Life = {
    world: world, actors: actors, sky: sky, deck: deck, room: room, openSea: openSea,
    night: night, dusk: dusk, forceNight: function (v) { forceNight = !!v; }, probe: probe
  };
})();
