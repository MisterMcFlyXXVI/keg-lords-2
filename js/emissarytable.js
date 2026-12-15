/* Keg Lords — Carved Oak Emissary Tables in the outposts and on K-11.
   Each faction table stands beside its own guild structure: a velvet runner, a miniature
   model ship and a glowing voting dagger. The Reaper keeps a bone cage and crimson altar
   on the headland, and K-11 has a Master Voting Table beside the Guild Envoy Desk.
   window.EmissaryTable: spots(), draw(ctx,x,y,kind,faction,t), open(), roomDraw, roomAct.
   Self-contained; only reads World/Emissary/Restoration. */
(function () {
  'use strict';
  var OUT = '#141824';
  var OAK = ['#241608', '#4a2f1b', '#7a5028', '#b27a3c'];
  var GOLD = ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'];
  var STONE = ['#22222a', '#3a3a46', '#5a5a68', '#8a8a98'];
  var BONE = ['#4a4436', '#8a8068', '#cfc4a4', '#f0e8cf'];
  var VEL = {
    hoarders: { d: '#0e3a24', m: '#1f6a3a', l: '#38b06a', t: '#f9c74f', sail: '#f2e6b8', hull: '#6a4a12' },
    souls: { d: '#241038', m: '#452060', l: '#9a6ae0', t: '#c9a0ff', sail: '#efe6ff', hull: '#3a2a52' },
    merchant: { d: '#0e2138', m: '#1b3a5c', l: '#5aa8d8', t: '#eafaff', sail: '#f4f7ff', hull: '#24384a' },
    anglers: { d: '#0e3a26', m: '#1f6a48', l: '#38b06a', t: '#b8f5d0', sail: '#e8fff2', hull: '#2a4a30' },
    reaper: { d: '#3a0407', m: '#7a0d12', l: '#c2351a', t: '#f4ecd8', sail: '#d8c8b0', hull: '#2a1410' }
  };

  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); }
  function dith(ctx, c, x, y, w, h, phase) {
    ctx.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (phase || 0)) & 1) === 0) ctx.fillRect((x + i) | 0, (y + j) | 0, 1, 1);
  }
  function time(g) { try { return (g && g.time) || 0; } catch (e) { return 0; } }

  /* ---------------------------------------------------------------- table art */
  /* a hidden rect grid: put(colour, dx, dy, w, h) from the table's ground point */
  function pair(ctx, x, y) {
    return function (c, dx, dy, w, h) { R(ctx, x + dx, y + dy, w, h, c); };
  }
  function shadow(ctx, x, y, w) {
    R(ctx, x - (w >> 1), y - 2, w, 2, '#0f1a22');
    R(ctx, x - (w >> 1) + 2, y - 3, w - 4, 1, 'rgba(15,26,34,.45)');
  }

  /* oak frame shared by the guild and master tables: four legs, panelled apron, lit top */
  function oakFrame(p, w) {
    var hw = w >> 1;
    /* legs, with a stretcher bar between them */
    p(OUT, -hw + 2, -13, 5, 13); p(OAK[1], -hw + 3, -12, 3, 11); p(OAK[3], -hw + 3, -12, 1, 9);
    p(OUT, hw - 7, -13, 5, 13); p(OAK[1], hw - 6, -12, 3, 11); p(OAK[3], hw - 6, -12, 1, 9);
    p(OAK[2], -hw + 6, -6, w - 12, 2); p(OAK[0], -hw + 6, -5, w - 12, 1);
    /* panelled front apron */
    p(OUT, -hw, -21, w, 9);
    p(OAK[2], -hw + 1, -20, w - 2, 7);
    p(OAK[1], -hw + 1, -16, w - 2, 3);
    p(OAK[3], -hw + 1, -20, w - 2, 1);
    p(OAK[0], -hw + 3, -18, 9, 4); p(OAK[0], hw - 12, -18, 9, 4);
    p(OUT, -hw + 3, -18, 1, 4); p(OUT, hw - 4, -18, 1, 4);
    /* top: dark back edge, bright surface, dark front lip */
    p(OUT, -hw - 1, -26, w + 2, 1);
    p(OAK[3], -hw, -25, w, 2);
    p(OAK[2], -hw, -23, w, 2);
    p(OUT, -hw - 1, -21, w + 2, 1);
  }

  /* velvet runner: over the top and down the front, gold edge and fringe */
  function runner(p, f, hw) {
    p(f.t, -7, -26, 14, 1);
    p(f.l, -6, -25, 12, 1);
    p(f.m, -6, -24, 12, 3);
    p(f.d, -6, -21, 12, 5);
    p(f.m, -5, -20, 10, 1);
    p(f.d, -4, -18, 8, 1);
    p(f.l, -5, -16, 10, 1);
    p(f.t, -7, -15, 14, 1);
  }

  /* miniature model ship: dark hull, one mast, a square sail; 12 px of headroom */
  function miniship(ctx, bx, by, f, kind) {
    /* a nine-pixel hull on a stand, one mast, one clear sail */
    R(ctx, bx - 4, by - 3, 9, 4, OUT);
    R(ctx, bx - 3, by - 2, 7, 2, f.hull);
    R(ctx, bx - 3, by - 2, 7, 1, f.l);
    R(ctx, bx - 1, by - 1, 1, 1, OUT); R(ctx, bx + 1, by - 1, 1, 1, OUT);
    R(ctx, bx, by - 9, 1, 6, OUT);
    if (kind === 'sloop') {
      R(ctx, bx + 1, by - 9, 5, 5, OUT); R(ctx, bx + 1, by - 8, 4, 3, f.sail); R(ctx, bx + 1, by - 8, 4, 1, '#ffffff');
    } else if (kind === 'brig') {
      R(ctx, bx - 5, by - 9, 7, 5, OUT); R(ctx, bx - 4, by - 8, 5, 3, f.sail); R(ctx, bx - 4, by - 8, 5, 1, '#ffffff');
      R(ctx, bx - 1, by - 9, 1, 1, OUT);
    } else {
      R(ctx, bx + 1, by - 10, 4, 6, OUT); R(ctx, bx + 1, by - 9, 3, 4, f.sail); R(ctx, bx + 1, by - 9, 3, 1, '#ffffff');
    }
  }

  /* the voting dagger: bright blade standing in the tabletop, with a flat glow halo */
  function dagger(ctx, x, y, t, hot) {
    var pulse = 0.16 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4));
    ctx.globalAlpha = hot ? Math.min(0.55, pulse + 0.14) : pulse;
    R(ctx, x - 4, y - 13, 9, 13, '#ffe9a8');
    R(ctx, x - 2, y - 15, 5, 2, '#fff6d0');
    ctx.globalAlpha = 1;
    R(ctx, x - 1, y - 13, 4, 8, OUT);
    R(ctx, x, y - 12, 2, 5, '#dfe8f2');
    R(ctx, x, y - 12, 1, 4, '#ffffff');
    R(ctx, x, y - 14, 2, 1, OUT);
    R(ctx, x - 2, y - 5, 6, 1, OUT);
    R(ctx, x - 1, y - 5, 4, 1, GOLD[2]);
    R(ctx, x - 1, y - 4, 4, 2, OUT);
    R(ctx, x, y - 4, 2, 1, '#8a5a2c');
  }

  function drawGuild(ctx, x, y, faction, t) {
    var f = VEL[faction] || VEL.hoarders, hot = isFlying(faction);
    x = Math.round(x); y = Math.round(y);
    shadow(ctx, x, y, 38);
    var p = pair(ctx, x, y);
    oakFrame(p, 36);
    runner(p, f);
    /* the miniature model ship on the left of the top deck */
    miniship(ctx, x - 11, y - 21, f, faction === 'souls' ? 'sloop' : 'brig');
    /* a tiny skull lashed to the Order of Souls sloop's bow */
    if (faction === 'souls') { R(ctx, x - 16, y - 24, 3, 3, OUT); R(ctx, x - 15, y - 23, 2, 1, '#e8e0cc'); }
    /* the voting dagger in its brass socket at the right end of the top */
    dagger(ctx, x + 12, y - 21, t, hot);
    /* brass plaque on the apron carries the faction mark */
    R(ctx, x - 5, y - 19, 11, 6, OUT);
    R(ctx, x - 4, y - 18, 9, 4, GOLD[1]);
    R(ctx, x - 4, y - 18, 9, 1, GOLD[2]);
    if (faction === 'hoarders') { R(ctx, x - 2, y - 17, 5, 1, GOLD[3]); R(ctx, x - 1, y - 16, 1, 2, GOLD[3]); R(ctx, x + 1, y - 16, 1, 2, GOLD[3]); }
    else if (faction === 'merchant') { R(ctx, x - 2, y - 17, 1, 3, f.t); R(ctx, x - 4, y - 16, 5, 1, f.t); }
    else if (faction === 'anglers') { R(ctx, x - 2, y - 17, 1, 3, f.t); R(ctx, x - 3, y - 17, 1, 1, f.t); R(ctx, x - 1, y - 17, 1, 1, f.t); }
    else { R(ctx, x - 2, y - 17, 3, 2, '#e8e0cc'); R(ctx, x - 2, y - 16, 1, 1, OUT); R(ctx, x, y - 16, 1, 1, OUT); }
  }

  /* weathered bone cage on a crimson altar: the Reaper's table */
  function drawReaper(ctx, x, y, t) {
    var f = VEL.reaper, hot = isFlying('reaper');
    x = Math.round(x); y = Math.round(y);
    shadow(ctx, x, y, 40);
    var p = pair(ctx, x, y);
    /* stepped stone altar */
    p(OUT, -18, -12, 36, 12);
    p(STONE[1], -17, -11, 34, 9);
    p(STONE[2], -17, -11, 34, 1);
    p(STONE[0], -16, -4, 32, 4);
    p(STONE[0], -18, -6, 36, 1);
    /* crimson cloth over the slab, fringed in gold */
    p(f.m, -8, -13, 16, 6);
    p(f.l, -8, -13, 16, 1);
    dith(ctx, f.d, x - 7, y - 11, 14, 4, 1);
    p(f.t, -8, -7, 16, 1);
    /* the bone cage */
    p(OUT, -13, -31, 27, 19);
    p(STONE[0], -12, -30, 25, 17);
    for (var i = 0; i < 5; i++) { p(BONE[2], -12 + i * 6, -30, 1, 17); p(BONE[3], -12 + i * 6, -30, 1, 2); }
    p(BONE[2], -12, -30, 25, 1);
    p(OUT, -13, -23, 27, 1); p(BONE[1], -12, -23, 25, 1);
    p(OUT, -13, -15, 27, 1); p(BONE[1], -12, -15, 25, 1);
    /* a skull hangs inside the cage */
    R(ctx, x - 4, y - 28, 8, 8, OUT);
    R(ctx, x - 3, y - 27, 6, 5, BONE[3]);
    R(ctx, x - 3, y - 27, 6, 1, '#ffffff');
    R(ctx, x - 2, y - 25, 2, 2, OUT); R(ctx, x + 1, y - 25, 2, 2, OUT);
    R(ctx, x - 3, y - 22, 6, 1, BONE[2]); R(ctx, x - 2, y - 21, 4, 1, BONE[2]);
    R(ctx, x - 4, y - 29, 1, 1, BONE[2]); R(ctx, x + 3, y - 29, 1, 1, BONE[2]);
    /* votive embers above the cage, brighter when the flag flies */
    var n = hot ? 4 : 2;
    for (var e = 0; e < n; e++) {
      var ph = (t * 0.7 + e * 0.31) % 1;
      ctx.fillStyle = e & 1 ? '#ff7a3a' : '#c2351a';
      ctx.fillRect(Math.round(x - 8 + e * 5 + Math.sin(t * 2 + e) * 2), Math.round(y - 31 - ph * 10), 1, 1);
    }
    /* tallow candles on the altar ends */
    R(ctx, x - 16, y - 19, 3, 8, OUT); R(ctx, x - 15, y - 18, 1, 6, BONE[3]);
    R(ctx, x + 14, y - 19, 3, 8, OUT); R(ctx, x + 15, y - 18, 1, 6, BONE[3]);
    R(ctx, x - 16, y - 21, 1, 2, Math.floor(t * 6) & 1 ? '#ffd166' : '#ff8a3a');
    R(ctx, x + 15, y - 21, 1, 2, Math.floor(t * 6) & 1 ? '#ff8a3a' : '#ffd166');
  }

  /* the K-11 Master Voting Table: the five pennants, a chart scroll and a brass gavel */
  function drawMaster(ctx, x, y, t) {
    var hot = !!window.Emissary && !!Emissary.active();
    x = Math.round(x); y = Math.round(y);
    shadow(ctx, x, y, 46);
    var p = pair(ctx, x, y);
    oakFrame(p, 44);
    /* five tiny faction pennants on the back rail */
    var ids = ['hoarders', 'souls', 'merchant', 'anglers', 'reaper'];
    for (var k = 0; k < 5; k++) {
      var fv = VEL[ids[k]], fx = -18 + k * 8;
      var flap = Math.round(Math.sin(t * 3 + k) * 0.6);
      p(OUT, fx, -34, 9, 10);
      p(OAK[1], fx, -34, 1, 10);
      p(OAK[3], fx, -34, 1, 1);
      p(fv.m, fx + 1 + flap, -33, 6, 4);
      p(fv.l, fx + 1 + flap, -33, 6, 1);
      p(fv.t, fx + 1 + flap, -30, 6, 1);
    }
    /* the chart scroll unrolled across the top */
    p(OUT, -16, -25, 30, 6);
    p('#e8dcc0', -15, -24, 28, 4);
    p('#c9b99a', -15, -22, 28, 1);
    for (var i = 0; i < 4; i++) p('#8a7a58', -12 + i * 8, -23 + (i & 1), 3, 1);
    p(GOLD[2], -17, -26, 1, 8); p(GOLD[2], 15, -26, 1, 8);
    /* brass gavel resting on the scroll */
    p(OUT, 1, -27, 10, 3); p('#8a6a20', 2, -26, 8, 1); p(GOLD[2], 3, -26, 3, 1);
    p(OAK[1], 2, -26, 6, 1);
    /* the voting dagger, bright when a flag is up */
    dagger(ctx, x + 18, y - 21, t, hot);
  }

  function draw(ctx, x, y, kind, faction, t) {
    if (kind === 'reaper') drawReaper(ctx, x, y, t);
    else if (kind === 'master') drawMaster(ctx, x, y, t);
    else drawGuild(ctx, x, y, faction, t);
  }

  function isFlying(faction) {
    try { return window.Emissary && Emissary.active() === faction; } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------- placement */
  var HW = 34, HH = 22;                    /* building collider half-box, world px (bottom on the ground) */
  var CACHE = { key: '', list: [] };

  function walkable(x, y) {
    try { return window.World && World.isWalkable(x, y); } catch (e) { return false; }
  }
  function landmarkBox(l) {
    /* the real walls of a town building: half of its baked width, standing on the ground line */
    var f = (window.World && World.TOWN_FOOT && World.TOWN_FOOT[l.type]) || 0;
    if (f) return { x: l.x, y: l.y - Math.round(f * 0.26), hw: Math.round(f * 0.45), hh: Math.round(f * 0.26) };
    var bar = l.type === 'grogbarrel';
    var hw = bar ? 14 : HW, hh = bar ? 12 : HH;
    return { x: l.x, y: l.y - (bar ? 6 : HH), hw: hw, hh: hh };   /* body stands on the ground line */
  }
  /* the free space around a proposed spot, in pixels: negative means a building or a table overlaps it */
  function gapOf(x, y, landmarks, placed, own) {
    if (!walkable(x, y) || isWater(x, y)) return -1e9;
    var tw = 18, th = 13, best = 1e9;
    for (var i = 0; i < landmarks.length; i++) {
      if (landmarks[i] === own) continue;
      var b = landmarkBox(landmarks[i]);
      var g = Math.max(Math.abs(x - b.x) - (tw + b.hw), Math.abs(y - b.y) - (th + b.hh));
      if (g < best) best = g;
    }
    for (var j = 0; j < placed.length; j++) {
      var q = Math.max(Math.abs(x - placed[j].x) - 30, Math.abs(y - placed[j].y) - 24);
      if (q < best) best = q;
    }
    /* the tent the table belongs to keeps its own frontage: a little closer, never touching */
    if (own) {
      var ob = landmarkBox(own);
      var og = Math.max(Math.abs(x - ob.x) - (tw + ob.hw), Math.abs(y - ob.y) - (th + ob.hh));
      best = Math.min(best, og + 8);
    }
    return best;
  }
  /* a table needs a full 3 tiles of open path on every side, so nothing crowds the vote */
  var CLEAR = 50;
  function clearOf(x, y, landmarks, placed, own) { return gapOf(x, y, landmarks, placed, own) >= CLEAR; }
  /* the pier rail: the landward corners of the dock, where the angler can cast from the table */
  function railSpots(is, lms, placed) {
    var d = is && is.docks && is.docks[0];
    if (!d) return [];
    var vertical = d.h > d.w, out = [];
    var step = 22;
    if (vertical) {
      for (var y = d.y; y <= d.y + d.h; y += step) {
        out.push({ x: d.x - 26, y: y }, { x: d.x + d.w + 26, y: y });
      }
    } else {
      for (var x = d.x; x <= d.x + d.w; x += step) {
        out.push({ x: x, y: d.y - 26 }, { x: x, y: d.y + d.h + 26 });
      }
    }
    return out.filter(function (p) { return !isWater(p.x, p.y) && walkable(p.x, p.y) && coastal(p.x, p.y) && clearOf(p.x, p.y, lms, placed); });
  }
  function snap(x, y, landmarks, placed, own) {
    if (clearOf(x, y, landmarks, placed, own)) return { x: Math.round(x), y: Math.round(y) };
    /* spiral out, keeping the same side of the building, until a clean patch of ground */
    for (var r = 8; r <= 320; r += 8) {
      for (var a = 0; a < 32; a++) {
        var ang = a * Math.PI / 16, px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r * 0.9;
        if (clearOf(px, py, landmarks, placed, own)) return { x: Math.round(px), y: Math.round(py) };
      }
    }
    /* no clean ring left: take the widest patch of dry ground within reach */
    var best = null, bestG = -1e9;
    for (var gy = -280; gy <= 280; gy += 16) {
      for (var gx = -280; gx <= 280; gx += 16) {
        var g = gapOf(x + gx, y + gy, landmarks, placed, own);
        if (g > bestG) { bestG = g; best = { x: Math.round(x + gx), y: Math.round(y + gy) }; }
      }
    }
    if (best && bestG > -1e8) return best;
    var w = window.World ? World.findWalkable(x, y, 200) : { x: x, y: y };
    return { x: Math.round(w.x), y: Math.round(w.y) };
  }
  function isWater(x, y) {
    try {
      var t = World.at(x, y), T = World.T;
      return t === T.SHALLOW || t === T.DEEP || t === T.SANDBAR;
    } catch (e) { return false; }
  }
  /* the table has to stand on the same walkable land as its own tent or harbour: a spot across a
     creek, behind a cliff or on a split islet looks fine and can never be reached on foot */
  function sameLand(x, y, refX, refY) {
    try {
      if (!window.World || !World.compOf || refX === undefined) return true;
      var a = World.compOf(x, y), b = World.compOf(refX, refY);
      return a < 0 || b < 0 || a === b;
    } catch (e) { return true; }
  }
  /* a table must stand on open ground: if a spot is not walkable, hop to the nearest dry tile */
  function seat(t, refX, refY) {
    if (walkable(t.x, t.y) && !isWater(t.x, t.y) && sameLand(t.x, t.y, refX, refY)) return t;
    for (var r = 0; r <= 260; r += 8) {
      for (var a = 0; a < 16; a++) {
        var x = t.x + Math.cos(a * Math.PI / 8) * r, y = t.y + Math.sin(a * Math.PI / 8) * r;
        if (walkable(x, y) && !isWater(x, y) && sameLand(x, y, refX, refY)) { t.x = Math.round(x); t.y = Math.round(y); return t; }
      }
    }
    var w = window.World ? World.findWalkable(t.x, t.y, 260) : t;
    t.x = Math.round(w.x); t.y = Math.round(w.y);
    return t;
  }
  function coastal(x, y) {
    return isWater(x + 20, y) || isWater(x - 20, y) || isWater(x, y + 16) || isWater(x, y - 16)
      || isWater(x + 14, y + 14) || isWater(x - 14, y + 14) || isWater(x + 14, y - 14) || isWater(x - 14, y - 14);
  }

  /* the whole set of tables: guild tents, angler pier rail, reaper headland, K-11 envoy desk */
  function spots() {
    var lms = (window.World && World.landmarks) || [];
    var key = lms.length + ':' + (window.Restoration ? Restoration.stage() : 0) + ':' + (window.Restoration ? !!Restoration.shopOwned('envoy') : 0);
    if (CACHE.key === key && CACHE.list.length) return CACHE.list;
    var out = [], placed = [];
    var GUILD = { tent_treasure: 'hoarders', tent_skull: 'souls', tent_trade: 'merchant' };
    var byIsland = {};
    lms.forEach(function (l) {
      var f = GUILD[l.type];
      if (!f) return;
      /* in the guild forecourt, a full 3 tiles clear of the tent wall, left of the door: the guild
         master holds the right of the entrance, so the table stays out of his talk spot */
      var cand = [[-46, 80], [46, 80], [-60, 76], [60, 76], [-32, 88], [32, 88], [-74, 82], [74, 82], [-54, 64], [54, 64]];
      var spot = null, bestGap = CLEAR;
      for (var i = 0; i < cand.length; i++) {
        var x = l.x + cand[i][0], y = l.y + cand[i][1];
        var g = gapOf(x, y, lms, placed, l);
        if (g > bestGap && sameLand(x, y, l.x, l.y + 40)) { bestGap = g; spot = { x: Math.round(x), y: Math.round(y) }; break; }
      }
      if (!spot) spot = snap(l.x - 56, l.y + 82, lms, placed, l);
      var t = seat({ kind: 'oak', faction: f, x: spot.x, y: spot.y, island: l.island, name: 'EMISSARY TABLE' }, l.x, l.y + 40);
      placed.push(spot); out.push(t);
      (byIsland[l.island] || (byIsland[l.island] = [])).push(l);
    });
    /* one angler table and one reaper altar per trading outpost, at the water line and the far headland */
    Object.keys(byIsland).forEach(function (isl) {
      var group = byIsland[isl], cx = 0, cy = 0;
      group.forEach(function (l) { cx += l.x; cy += l.y; });
      cx /= group.length; cy /= group.length;
      var pier = null, head = null, bestPier = 1e9, bestHead = -1;
      for (var r = 40; r <= 380; r += 10) {
        for (var a = 0; a < 24; a++) {
          var ang = a * Math.PI / 12;
          var x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.9;
          if (isWater(x, y) || !coastal(x, y) || !clearOf(x, y, lms, placed)) continue;
          if (r < bestPier) { bestPier = r; pier = { x: x, y: y }; }
          if (r > bestHead) { bestHead = r; head = { x: x, y: y }; }
        }
      }
      /* the angler table goes on the pier rail when the harbour has one, else at the nearest water line */
      var rails = railSpots(World.islandById(isl), lms, placed);
      if (rails.length) {
        var rp = null, rd = 1e9;
        rails.forEach(function (q2) {
          var d2 = Math.hypot(q2.x - cx, q2.y - cy);
          if (d2 < rd) { rd = d2; rp = q2; }
        });
        pier = rp;
      }
      if (pier) {
        var q = snap(pier.x, pier.y, lms, placed);
        placed.push(q); out.push(seat({ kind: 'oak', faction: 'anglers', x: q.x, y: q.y, island: isl, name: 'EMISSARY TABLE' }, cx, cy));
      }
      if (head && (!pier || Math.hypot(head.x - pier.x, head.y - pier.y) > 90)) {
        var h2 = snap(head.x, head.y, lms, placed);
        placed.push(h2); out.push(seat({ kind: 'reaper', faction: 'reaper', x: h2.x, y: h2.y, island: isl, name: "REAPER'S ALTAR" }, cx, cy));
      }
    });
    /* K-11: the Master Voting Table stands right beside the Guild Envoy Desk on the dock platform */
    var k11 = null;
    for (var i = 0; i < lms.length; i++) if (lms[i].type === 'tavern' && lms[i].island === 'seadog') { k11 = lms[i]; break; }
    if (k11 && window.Restoration && Restoration.shopOwned('envoy')) {
      var ex = k11.x + 8, ey = k11.y + 196;
      var env = window.World ? World.findWalkable(ex, ey, 70) : { x: ex, y: ey };
      /* the desk itself is a restoration stall, not a landmark: give it a body so the table clears it */
      var obs = lms.concat([{ type: 'stall', x: env.x, y: env.y + 10 }]);
      var mk = null;
      for (var r2 = 44; r2 <= 150 && !mk; r2 += 6) {
        for (var a2 = 0; a2 < 24 && !mk; a2++) {
          /* start at the left of the desk and sweep round, so the table lands beside it */
          var ang2 = Math.PI + a2 * Math.PI / 12;
          var px2 = env.x + Math.cos(ang2) * r2, py2 = env.y + Math.sin(ang2) * r2 * 0.8;
          if (gapOf(px2, py2, obs, placed) >= 3) mk = { x: Math.round(px2), y: Math.round(py2) };
        }
      }
      if (!mk) mk = snap(env.x - 56, env.y, obs, placed);
      placed.push(mk);
      out.push({ kind: 'master', faction: (window.Emissary && Emissary.active()) || 'hoarders', x: mk.x, y: mk.y, island: 'seadog', name: 'MASTER EMISSARY TABLE', desk: { x: Math.round(env.x), y: Math.round(env.y) } });
    }
    CACHE = { key: key, list: out };
    return out;
  }

  function near(g, r) {
    if (!g || !g.player) return null;
    var list = spots(), best = null, bd = r || 34;
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      var d = Math.hypot(t.x - g.player.x, (t.y - g.player.y) * 1.15);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  function open(t) {
    try {
      if (window.Emissary) { Emissary.open(); return true; }
    } catch (e) { }
    return false;
  }

  /* ---------------------------------------------------------------- K-11 tavern room */
  var ROOM = { x: 352, y: 248, w: 44, h: 30 };
  function roomDraw(ctx, t) {
    draw(ctx, ROOM.x, ROOM.y, 'master', null, t || 0);
  }
  function roomAct(nearFn) {
    if (!nearFn || !nearFn(ROOM.x, ROOM.y - 6, 42)) return null;
    return { label: '[A] EMISSARY VOTING TABLE', fn: function () { if (!open()) return; } };
  }

  /* ---------------------------------------------------------------- hooks */
  function register() {
    if (!window.Extras || !window.Extras.world) return false;
    window.Extras.world({
      actors: function (list, x0, y0, x1, y1) {
        var all = spots();
        for (var i = 0; i < all.length; i++) {
          var t = all[i];
          if (t.x < x0 - 90 || t.x > x1 + 90 || t.y < y0 - 70 || t.y > y1 + 70) continue;
          if (window.Intro && Intro.quiet && Intro.quiet(t.x, t.y)) continue;
          (function (q) {
            list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, tt) { draw(ctx, q.x, q.y, q.kind, q.faction, tt); } } });
          })(t);
        }
      },
      action: function () {
        var g = window.Game && Game.g;
        if (!g || g.mode !== 'foot' || g.state !== 'play') return null;
        var t = near(g, 34);
        if (!t) return null;
        return {
          label: '[A] ' + (t.kind === 'reaper' ? "REAPER'S ALTAR" : t.kind === 'master' ? 'MASTER EMISSARY TABLE' : 'EMISSARY TABLE'),
          run: function () { open(t); }
        };
      }
    });
    return true;
  }
  register();

  window.EmissaryTable = {
    spots: spots, draw: draw, open: open, near: near,
    room: ROOM, roomDraw: roomDraw, roomAct: roomAct,
    refresh: function () { CACHE = { key: '', list: [] }; }
  };
})();
