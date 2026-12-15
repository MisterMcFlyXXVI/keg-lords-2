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

  /* ---------------------------------------------------------------- public world pass */
  function world(ctx, x0, y0, x1, y1, G) {
    if (!window.World || !Game || !Game.g) return;
    var t = G.time || 0;
    /* open-sea glints only: island pixels belong to the committed raster paintings */
    water(ctx, x0, y0, x1, y1, t);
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
    world: world, actors: actors, sky: sky, deck: deck, room: room,
    night: night, dusk: dusk, forceNight: function (v) { forceNight = !!v; }, probe: probe
  };
})();
