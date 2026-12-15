/* Keg Lords — Cartographer's Trails: multi-leg riddle voyages with no auto-pin.
   Leg 1 is a Sea Chart deduction, then local landmark clues (lantern or dig), open-ocean wreck salvage and a hidden Ancient Cache. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, rnd = U.rnd, ri = U.ri, wrapLines = U.wrapLines;
  var W = 480, H = 320, CELL = 320, PACE = 10;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  function now() { return Date.now(); }
  function RN() { return (window.Fishing && Fishing.REGION_NAME) || {}; }
  function rname(r) { return RN()[r] || (World.REGION_NAME && World.REGION_NAME[r]) || 'THE ISLES'; }
  function cellOf(x, y) { return String.fromCharCode(65 + clamp(Math.floor(x / CELL), 0, 25)) + '-' + (clamp(Math.floor(y / CELL), 0, 25) + 1); }
  function dir8(dx, dy) { var a = Math.atan2(dy, dx), n = ['EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST', 'NORTH', 'NORTHEAST']; return n[(Math.round(a / (Math.PI / 4)) + 8) % 8]; }
  function ctr(is) { return { x: is.parts[0].x, y: is.parts[0].y }; }
  function named() { return World.islands.filter(function (i) { return !i.decor && i.parts && i.parts[0] && i.id !== 'seadog'; }); }

  /* ------------------------------------------------------------ riddle writing */
  var KIND = { small: 'LONE ISLET', large: 'BROAD ISLE', fort: 'ISLE CROWNED BY A STONE KEEP', seaport: 'ISLE OF LANTERNS AND BARGAINS', outpost: 'LAMPLIT OUTPOST', hideout: 'ISLE OF AN OLD ARENA' };
  var FLAVOR = { shore: 'WHERE CORAL BLEACHES THE SHALLOWS', ancient: 'WHERE VINES CLIMB OLD STONE', wilds: 'UNDER BROODING CRAG AND PINE', roar: 'WHERE ASH FALLS LIKE SNOW', sea: 'IN LONELY WATER' };
  var SPECIAL = {
    crescent: ['SAIL TO THE CRESCENT-SHAPED ISLE IN THE CORAL SHALLOWS,', 'WHOSE NORTHERN COVE SHELTERS A LONE SEA-STACK.'],
    lonecove: ['A COVE SO QUIET THE GULLS FORGET TO SCREAM.', 'IT SITS IN THE CORAL SHALLOWS UNDER THE NAME OF LONE.'],
    shipwreckbay: ['WHERE THE WILDS KEEP THEIR DEAD SHIPS,', 'AN ISLE ALL BROKEN MASTS AND SALT.'],
    brimstone: ['A ROCK THAT STINKS OF DEVILS IN THE VOLCANIC CALDERA,', 'WHERE THE SEA IS WARM AS BLOOD.']
  };
  function anchorFor(is) {
    var c = ctr(is), best = null, bd = 1e9;
    named().forEach(function (o) { if (o.id === is.id) return; var p = ctr(o), d = Math.hypot(p.x - c.x, p.y - c.y); if (d > 600 && d < 1700 && d < bd) { bd = d; best = o; } });
    return best || World.islandById('seadog');
  }
  function relPhrase(x, y, anchor) {
    var a = ctr(anchor), dx = x - a.x, dy = y - a.y, n = Math.max(1, Math.round(Math.hypot(dx, dy) / CELL));
    return n + ' GRID SQUARE' + (n > 1 ? 'S ' : ' ') + dir8(dx, dy) + ' OF ' + anchor.name;
  }
  function islandRiddle(is) {
    var c = ctr(is), an = anchorFor(is), lines = [];
    if (SPECIAL[is.id]) lines = SPECIAL[is.id].slice(); else lines = ['A ' + (KIND[is.kind] || 'LONELY ISLE') + ' ' + (FLAVOR[is.region] || '') + ',', 'IN ' + rname(is.region) + '.'];
    lines.push('IT LIES ' + relPhrase(c.x, c.y, an) + '.');
    lines.push('ITS NAME BEGINS WITH THE LETTER ' + is.name.replace(/^THE /, '').charAt(0) + '.');
    return lines;
  }
  function seaRiddle(x, y) {
    var an = anchorFor({ id: '-', parts: [{ x: x, y: y }] });
    return ['SEARCH THE OPEN SEA ' + relPhrase(x, y, an) + ',', 'WHERE GULLS CIRCLE A SUNKEN HULL.', 'RAISE THE HOOK. THE DEAD KEEP LOGS.'];
  }

  /* ------------------------------------------------------------ placing things in the world */
  function spotOn(is, rng, notNear) {
    for (var i = 0; i < 40; i++) {
      var p = is.parts[Math.floor(rng() * is.parts.length)], x = p.x + (rng() * 2 - 1) * 90, y = p.y + (rng() * 2 - 1) * 70;
      var w = World.findWalkable(x, y, 70);
      var here = World.islandAt(w.x, w.y);
      if (here && here.id === is.id && World.surf(w.x, w.y) !== 'water' && (!notNear || Math.hypot(w.x - notNear.x, w.y - notNear.y) > 80)) return { x: Math.round(w.x), y: Math.round(w.y) };
    }
    var f = World.findWalkable(ctr(is).x, ctr(is).y, 90); return { x: Math.round(f.x), y: Math.round(f.y) };
  }
  function seaSpot(rng, near) {
    for (var i = 0; i < 80; i++) {
      var a = rng() * Math.PI * 2, d = 500 + rng() * 2400, x = clamp(near.x + Math.cos(a) * d, 300, World.SIZE - 300), y = clamp(near.y + Math.sin(a) * d, 300, World.SIZE - 300);
      if (!World.blocked(x, y, true) && !World.nearestLand(x, y, 150)) return { x: Math.round(x), y: Math.round(y) };
    }
    return { x: Math.round(near.x + 700), y: Math.round(near.y) };
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function makeLandmark(is, rng) {
    var kind = rng() < 0.5 ? 'totem' : 'ribcage', spot = spotOn(is, rng), leg = { t: 'landmark', isl: is.id, kind: kind, spot: spot, done: false, struck: 0 };
    if (kind === 'totem') leg.local = ['STAND BENEATH THE CARVED TOTEM ON THE ISLE, AND RAISE THY LANTERN [B].', 'THE FACE WILL SHOW WHAT THE WOOD HID.'];
    else {
      var paces = 0;
      for (var p = 8; p >= 4; p--) { var ty = spot.y + p * PACE; if (!World.blocked(spot.x, ty) && World.surf(spot.x, ty) !== 'water') { paces = p; break; } }
      if (!paces) { leg.kind = 'totem'; leg.local = ['STAND BENEATH THE CARVED TOTEM ON THE ISLE, AND RAISE THY LANTERN [B].', 'THE FACE WILL SHOW WHAT THE WOOD HID.']; }
      else { leg.paces = paces; leg.tgt = { x: spot.x, y: spot.y + paces * PACE }; leg.local = ['WALK ' + paces + ' PACES SOUTH FROM THE BEACHED RIBCAGE,', 'AND DIG [A]. THE SAND REMEMBERS.']; }
    }
    return leg;
  }
  var SHORT = 0, LONG = 1;
  function makeTrail(variant, src) {
    var rng = mulberry((Date.now() & 0xffffff) ^ (variant * 7919)), pool = named(), legs = [];
    function pick(excl) { var l = pool.filter(function (i) { return !excl.some(function (e) { return e && e.id === i.id; }); }); return l[Math.floor(rng() * l.length)]; }
    var A = pick([]), B = pick([A]), C = pick([A, B]);
    var lm1 = makeLandmark(A, rng); lm1.verse = islandRiddle(A); legs.push(lm1);
    var sea = seaSpot(rng, ctr(B)), wreck = { t: 'wreck', x: sea.x, y: sea.y, done: false };
    if (variant === SHORT) {
      wreck.verse = ['THE BRASS TUBE UNROLLS A SECOND VERSE:'].concat(seaRiddle(sea.x, sea.y));
      wreck.after = ['THE LOGBOOK SPEAKS:'].concat(islandRiddle(B));
      var cache = { t: 'cache', isl: B.id, spot: spotOn(B, rng), done: false, struck: 0, verse: wreck.after, local: ['THE CACHE SLEEPS WHERE THE ' + dir8(0, 0) + ' BEACH BITES.'] };
      legs.push(wreck, cache);
    } else {
      wreck.verse = ['THE BRASS TUBE UNROLLS A SECOND VERSE:'].concat(seaRiddle(sea.x, sea.y));
      var lm2 = makeLandmark(B, rng); lm2.verse = ['THE LOGBOOK SPEAKS:'].concat(islandRiddle(B)); wreck.after = lm2.verse;
      var cache2 = { t: 'cache', isl: C.id, spot: spotOn(C, rng), done: false, struck: 0, verse: ['A SECOND TUBE, A LAST VERSE:'].concat(islandRiddle(C)), local: [] };
      legs.push(wreck, lm2, cache2);
    }
    legs.forEach(function (l) { if (l.t === 'cache') { var c = ctr(World.islandById(l.isl)); l.local = ['DIG WHERE THE ' + dir8(l.spot.x - c.x, l.spot.y - c.y) + ' SHORE CURLS. TRINKETS GLINT TO THOSE WHO WALK CLOSE.']; } });
    return { v: variant, i: 0, legs: legs, hint: 0, src: src || 'table', t0: now(), shown: -1, arrived: -1 };
  }
  function trail() { return S().trail; }
  function curLeg() { var t = trail(); return t ? t.legs[t.i] : null; }

  function start(variant, src) {
    if (trail()) return false;
    if (!World.islands || !World.islands.length) return false;
    S().trail = makeTrail(variant === undefined ? (Math.random() < 0.7 ? SHORT : LONG) : variant, src);
    Extras.save(); toast('A CARTOGRAPHER\'S TRAIL BEGINS', 'gold'); sfx('map');
    try { Crew.logLine('A CARTOGRAPHER\'S TRAIL: ' + S().trail.legs.length + ' LEGS OF RIDDLES. NO AUTO-PIN.'); } catch (e) { }
    return true;
  }
  function advance(msg) {
    var t = trail(), leg = curLeg(); if (!t || !leg) return;
    leg.done = true; Extras.stat('clue', 1); Extras.guildXp('hoarders', 120); sfx('chest');
    if (t.i >= t.legs.length - 1) { finish(); return; }
    t.i++; t.shown = -1; Extras.save();
    toast(msg || 'CLUE SOLVED. A NEW VERSE AWAITS', 'gold');
    setTimeout(function () { SC.local = false; Extras.open('scroll'); }, 400);
  }
  function finish() {
    var t = trail(), g = G(), s = S(), last = t.legs[t.legs.length - 1], mul = t.v === LONG ? 1.5 : 1, pen = t.hint ? 0.8 : 1;
    var gold = Math.round(750 * 2.5 * mul * pen);
    Crew.addPersonal(gold); Crew.addHoard(Math.round(gold / 3)); Extras.guildXp('hoarders', Math.round(500 * mul)); Extras.guildXp('merchant', 200);
    var cursed = Math.random() < 0.55, curse = cursed ? Extras.rollCurse(1) : null, prize;
    if (cursed) { g.groundChest = { x: last.spot.x, y: last.spot.y, tier: 3, ashen: false, curse: curse }; prize = Extras.curseName(curse) + ' (TAKE IT, 3X GOLD)'; }
    else { Extras.addItem({ kind: 'trinket', name: "COLLECTOR'S TRINKET", id: 'trinket', val: 360, cook: 0 }); prize = "A COLLECTOR'S TRINKET (SELL AT A SEAPOST)"; }
    s.path++; s.trailDone++; s.letters++;
    var rank = s.path >= 5 ? 'III' : s.path >= 3 ? 'II' : s.path >= 1 ? 'I' : '';
    s.trail = null; Extras.save();
    FIN = { gold: gold, hoard: Math.round(gold / 3), prize: prize, path: s.path, rank: rank };
    try { Crew.logLine('ANCIENT CACHE FOUND: +' + gold + 'g. PATHFINDER ' + rank + '.'); } catch (e) { }
    toast('PATHFINDER ' + rank + '! ANCIENT CACHE FOUND', 'gold');
    setTimeout(function () { Extras.open('scroll'); }, 600);
  }
  var FIN = null;

  /* ------------------------------------------------------------ progress detection */
  var tick = 0;
  function nearIsland(g, id) {
    var is = World.islandById(id); if (!is) return false;
    if (g.mode === 'foot') { var h = World.islandAt(g.player.x, g.player.y); return !!(h && h.id === id); }
    var best = 1e9; is.parts.forEach(function (p) { best = Math.min(best, Math.hypot(p.x - g.sloop.x, p.y - g.sloop.y)); });
    return best < 260;
  }
  function update(dt, g) {
    var t = trail(); if (!t || g.state !== 'play') return;
    tick += dt; if (tick < 0.4) return; tick = 0;
    var leg = curLeg(); if (!leg) return;
    if ((leg.t === 'landmark' || leg.t === 'cache') && g.mode === 'foot' && t.arrived !== t.i && nearIsland(g, leg.isl)) {
      t.arrived = t.i; Extras.save(); toast('YOU REACH THE ISLE. READ THE NEXT VERSE', 'teal');
      setTimeout(function () { SC.local = true; Extras.open('scroll'); }, 350);
    }
    if (leg.t === 'landmark' && leg.kind === 'ribcage' && leg.tgt && g.mode === 'foot' && nearIsland(g, leg.isl)) { /* pace counter lives in hudDraw */ }
  }

  /* ------------------------------------------------------------ actions: lantern, dig, salvage */
  function footDig() {
    var g = G(), leg = curLeg(); if (!leg || g.mode !== 'foot' || g.carry) return null;
    if (leg.t === 'landmark' && leg.kind === 'ribcage' && leg.tgt && Math.hypot(g.player.x - leg.tgt.x, g.player.y - leg.tgt.y) < 20 && nearIsland(g, leg.isl)) {
      return { label: '[A] DIG THE SAND', run: function () { strike(leg); } };
    }
    if (leg.t === 'cache' && Math.hypot(g.player.x - leg.spot.x, g.player.y - leg.spot.y) < 26 && nearIsland(g, leg.isl)) {
      return { label: '[A] DIG FOR THE ANCIENT CACHE', run: function () { strike(leg); } };
    }
    return null;
  }
  function strike(leg) {
    var g = G(); leg.struck = (leg.struck | 0) + 1; sfx('dig'); g.shake = 2;
    for (var i = 0; i < 8; i++) Rituals.fx(g.player.x + rnd(-6, 6), g.player.y, rnd(-30, 30), rnd(-70, -20), '#e09f3e', 0.5, 220);
    var need = leg.t === 'cache' ? 5 : 3;
    if (leg.struck >= need) {
      sfx('clunk'); setTimeout(function () { sfx('chest'); }, 160);
      if (leg.t === 'cache') advance(); else advance('A BRASS CIPHER TUBE! THE SAND GAVE IT UP');
    }
  }
  function lanternHook(px, py) {
    var leg = curLeg(); if (!leg || leg.t !== 'landmark' || leg.kind !== 'totem') return false;
    var g = G(); if (!nearIsland(g, leg.isl)) return false;
    var d = Math.hypot(px - leg.spot.x, py - leg.spot.y); if (d > 64) return false;
    if (!leg.lit) { leg.lit = 1; setTimeout(function () { if (curLeg() === leg) advance('THE TOTEM FACE OPENS: A BRASS CIPHER TUBE!'); }, 900); }
    return true;
  }
  Extras.lanternHooks.push(lanternHook);
  var SALV = 0;
  function sail() {
    var g = G(), leg = curLeg();
    if (!leg || leg.t !== 'wreck' || g.mode !== 'sail') return null;
    if (Math.hypot(g.sloop.x - leg.x, g.sloop.y - leg.y) > 130) return null;
    return { label: '[A] SALVAGE WRECK', run: function () { if (SALV > 0) return; SALV = 1.4; g.sloop.sail = 0; g.sloop.speed = 0; sfx('anchor'); toast('DROPPING THE SALVAGE HOOK...', 'teal'); } };
  }
  function updateSalv(dt, g) {
    if (SALV <= 0) return; SALV -= dt;
    if (SALV <= 0) { var leg = curLeg(); if (leg && leg.t === 'wreck') advance("A WATERLOGGED CAPTAIN'S LOGBOOK SURFACES!"); }
  }

  /* ------------------------------------------------------------ world art: totem, ribcage, wreck + gulls, sparkles */
  function drawTotem(ctx, x, y, t, lit) {
    R(ctx, x - 10, y - 1, 21, 4, 'rgba(0,0,0,.3)'); R(ctx, x - 9, y - 4, 19, 4, '#14100c'); R(ctx, x - 8, y - 3, 17, 2, '#6a6a76'); R(ctx, x - 8, y - 3, 17, 1, '#8a8a94');
    var W = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];
    function seg(yy, h, hw) { R(ctx, x - hw - 1, yy, hw * 2 + 3, h, W[0]); R(ctx, x - hw, yy + 1, hw * 2 + 1, h - 2, W[2]); R(ctx, x - hw, yy + 1, 3, h - 2, W[3]); R(ctx, x + hw - 2, yy + 1, 3, h - 2, W[1]); for (var g = 0; g < h - 3; g += 4) R(ctx, x - hw + 4, yy + 3 + g, hw, 1, W[1]); }
    seg(y - 16, 12, 6);
    /* middle: a grinning beast mask with fangs */
    seg(y - 30, 14, 6); R(ctx, x - 4, y - 25, 9, 4, W[0]); for (var f = 0; f < 4; f++) R(ctx, x - 3 + f * 2, y - 25, 1, 3, '#f4ecd8'); R(ctx, x - 5, y - 28, 11, 1, '#c9a227');
    /* top: face with brow, eyes, beak nose */
    seg(y - 46, 16, 7); R(ctx, x - 6, y - 41, 13, 2, W[0]); R(ctx, x - 1, y - 39, 3, 5, W[1]); R(ctx, x - 1, y - 35, 3, 1, W[0]);
    var eye = lit ? '#fff275' : '#14100c'; R(ctx, x - 5, y - 40, 4, 3, eye); R(ctx, x + 2, y - 40, 4, 3, eye); if (lit) { R(ctx, x - 4, y - 39, 2, 1, '#fff'); R(ctx, x + 3, y - 39, 2, 1, '#fff'); }
    /* carved wings + crest + feathers */
    R(ctx, x - 14, y - 40, 7, 3, W[0]); R(ctx, x - 13, y - 39, 5, 1, '#1f9aa8'); R(ctx, x - 12, y - 37, 4, 3, W[0]); R(ctx, x - 11, y - 37, 2, 2, '#e85d04');
    R(ctx, x + 8, y - 40, 7, 3, W[0]); R(ctx, x + 8, y - 39, 5, 1, '#1f9aa8'); R(ctx, x + 8, y - 37, 4, 3, W[0]); R(ctx, x + 9, y - 37, 2, 2, '#e85d04');
    R(ctx, x - 4, y - 52, 9, 6, W[0]); R(ctx, x - 3, y - 51, 7, 4, '#c9a227'); R(ctx, x - 3, y - 51, 7, 1, '#ffe08a'); R(ctx, x - 1, y - 55, 3, 4, '#e85d04');
    if (lit) { ctx.globalAlpha = 0.18; R(ctx, x - 16, y - 58, 33, 60, '#fff275'); ctx.globalAlpha = 1; for (var s = 0; s < 7; s++) { var q = (t * 1.5 + s / 7) % 1; R(ctx, x - 9 + s * 3, Math.round(y - 52 - q * 14), 1, 1, '#fff275'); } }
  }
  function drawRib(ctx, x, y) {
    R(ctx, x - 22, y - 1, 45, 4, 'rgba(0,0,0,.25)');
    /* sand drift over the spine */
    R(ctx, x - 22, y - 5, 40, 5, '#b49a62'); R(ctx, x - 20, y - 6, 36, 2, '#d8c48a'); R(ctx, x - 20, y - 6, 36, 1, '#efe0a8');
    /* spine vertebrae */
    for (var v = 0; v < 8; v++) { R(ctx, x - 20 + v * 5, y - 9, 4, 4, '#14100c'); R(ctx, x - 19 + v * 5, y - 8, 2, 2, v & 1 ? '#e8e0cc' : '#f4ecd8'); }
    /* curved ribs: each an arc rising from the spine, wider in the middle */
    for (var i = 0; i < 6; i++) {
      var rx = x - 17 + i * 6, h = [8, 12, 15, 15, 12, 8][i];
      for (var k = 0; k < h; k++) { var bow = Math.round(Math.sin(k / h * 1.7) * 4); R(ctx, rx + bow - 1, y - 9 - k, 3, 1, '#14100c'); }
      for (var k2 = 0; k2 < h; k2++) { var bow2 = Math.round(Math.sin(k2 / h * 1.7) * 4); R(ctx, rx + bow2, y - 9 - k2, 1, 1, '#f4ecd8'); R(ctx, rx + bow2 + 1, y - 9 - k2, 1, 1, k2 & 1 ? '#c9bda4' : '#b0a488'); }
    }
    /* skull at the head end */
    R(ctx, x + 14, y - 14, 12, 12, '#14100c'); R(ctx, x + 15, y - 13, 10, 8, '#e8e0cc'); R(ctx, x + 15, y - 13, 10, 2, '#f4ecd8'); R(ctx, x + 22, y - 12, 2, 7, '#b0a488'); R(ctx, x + 16, y - 10, 3, 3, '#14100c'); R(ctx, x + 21, y - 10, 3, 3, '#14100c'); R(ctx, x + 19, y - 7, 2, 1, '#14100c');
    R(ctx, x + 16, y - 5, 8, 3, '#d8d0b8'); for (var t = 0; t < 4; t++) R(ctx, x + 17 + t * 2, y - 5, 1, 2, '#14100c');
  }
  function drawWreck(ctx, x, y, t) {
    var bob = Math.round(Math.sin(t * 1.4) * 1), W = ['#14100c', '#3a2412', '#5a3a1e', '#8a5a2c'];
    /* tilted hull: stern up on the left, bow low and broken on the right */
    ctx.globalAlpha = 0.35; R(ctx, x - 30, y + 3 + bob, 62, 5, '#06101c'); ctx.globalAlpha = 1;
    for (var c = -28; c <= 28; c++) {
      var u = (c + 28) / 56, top = Math.round(y - 14 + u * 9 + bob), bot = Math.round(y + 3 - Math.pow(Math.abs(u - 0.4) * 1.7, 2) * 4 + bob);
      R(ctx, x + c, top, 1, bot - top + 1, W[0]);
      R(ctx, x + c, top + 1, 1, bot - top - 1, ((c + 40) % 9) < 1 ? W[1] : (bot - top > 8 ? W[2] : W[1]));
      for (var pl = top + 3; pl < bot - 1; pl += 4) R(ctx, x + c, pl, 1, 1, W[1]);
      R(ctx, x + c, top + 1, 1, 1, W[3]);
    }
    /* broken ribs and a gaping hole in the hull */
    for (var r = 0; r < 5; r++) { var rxx = x - 16 + r * 9, th = 4 + (r * 5) % 6; R(ctx, rxx, Math.round(y - 4 + bob - th), 2, th, W[0]); R(ctx, rxx, Math.round(y - 4 + bob - th), 1, th, W[3]); }
    R(ctx, x + 6, Math.round(y - 5 + bob), 9, 6, '#06101c'); R(ctx, x + 7, Math.round(y - 4 + bob), 7, 4, '#0c2236');
    /* broken mast with torn sail and rope */
    R(ctx, x - 11, y - 34 + bob, 4, 24, W[0]); R(ctx, x - 10, y - 34 + bob, 2, 24, W[2]); R(ctx, x - 10, y - 34 + bob, 1, 24, W[3]); R(ctx, x - 12, y - 35 + bob, 6, 2, W[0]);
    R(ctx, x - 8, y - 33 + bob, 12, 3, W[0]); R(ctx, x - 7, y - 32 + bob, 11, 1, W[3]);
    for (var cl = 0; cl < 11; cl++) { var drop = 6 + Math.round(Math.sin(cl * 1.3) * 2) + (cl % 3) * 2 + Math.round(Math.sin(t * 2 + cl) * 1); R(ctx, x - 7 + cl, y - 30 + bob, 1, drop + 1, '#14100c'); R(ctx, x - 7 + cl, y - 30 + bob, 1, drop, cl & 1 ? '#d8d0b8' : '#b0a488'); }
    R(ctx, x + 3, y - 29 + bob, 1, 12, '#9a8e76');
    /* tattered flag */
    R(ctx, x - 9, y - 38 + bob, 6, 3, W[0]); R(ctx, x - 8, y - 37 + bob, 4, 1, '#e8e0cc'); R(ctx, x - 8, y - 38 + bob, 2, 1, '#14100c');
    /* foam around hull and drifting planks */
    for (var f = 0; f < 6; f++) R(ctx, Math.round(x - 28 + f * 11 + Math.sin(t * 2 + f) * 2), y + 5 + bob + (f & 1), 6, 1, '#caf0f8');
    R(ctx, Math.round(x + 34 + Math.sin(t) * 2), y + 4, 7, 2, W[0]); R(ctx, Math.round(x + 35 + Math.sin(t) * 2), y + 4, 5, 1, W[2]);
    for (var gl = 0; gl < 5; gl++) { var a = t * 1.1 + gl * 1.26, gx = x + Math.cos(a) * 38, gy = y - 34 + Math.sin(a) * 12 - gl % 2 * 4, fl = Math.floor(t * 6 + gl) & 1; R(ctx, Math.round(gx), Math.round(gy), 3, 1, '#f4ecd8'); R(ctx, Math.round(gx) - 1, Math.round(gy) - 1 + fl, 1, 1, '#f4ecd8'); R(ctx, Math.round(gx) + 3, Math.round(gy) - 1 + fl, 1, 1, '#f4ecd8'); }
  }

  Extras.world({
    update: function (dt, g) { update(dt, g); updateSalv(dt, g); },
    action: footDig, sail: sail,
    actors: function (list, x0, y0, x1, y1) {
      var t = trail(), leg = curLeg(), g = G(); if (!t || !leg) return;
      function ok(x, y) { return x > x0 - 60 && x < x1 + 60 && y > y0 - 30 && y < y1 + 80; }
      if (leg.t === 'landmark' && ok(leg.spot.x, leg.spot.y)) {
        list.push({ type: 'field', x: leg.spot.x, y: leg.spot.y, a: { draw: function (ctx, tt) { if (leg.kind === 'totem') drawTotem(ctx, leg.spot.x, leg.spot.y, tt, leg.lit || Extras.lantern() > 0 && Math.hypot(g.player.x - leg.spot.x, g.player.y - leg.spot.y) < 64); else drawRib(ctx, leg.spot.x, leg.spot.y); } } });
      }
      if (leg.t === 'wreck' && ok(leg.x, leg.y)) list.push({ type: 'field', x: leg.x, y: leg.y, a: { draw: function (ctx, tt) { drawWreck(ctx, leg.x, leg.y, tt);
        if (SALV > 0) { var hx = g.sloop.x, hy = g.sloop.y; for (var k = 0; k < 10; k++) R(ctx, Math.round(hx + (leg.x - hx) * k / 9), Math.round(hy + (leg.y - hy) * k / 9 - Math.sin(k / 9 * Math.PI) * 10), 2, 2, '#9aa3ab'); }
      } } });
      if (leg.t === 'cache' && g.mode === 'foot' && ok(leg.spot.x, leg.spot.y) && Math.hypot(g.player.x - leg.spot.x, g.player.y - leg.spot.y) < 80 && nearIsland(g, leg.isl)) {
        list.push({ type: 'field', x: leg.spot.x, y: leg.spot.y - 2, a: { draw: function (ctx, tt) { var f = Math.floor(tt * 4) % 4; R(ctx, leg.spot.x - 1, leg.spot.y - 6 - f, 2, 5, '#fff275'); R(ctx, leg.spot.x - 4, leg.spot.y - 4 - f, 8, 2, '#ffd166'); R(ctx, leg.spot.x - 6, leg.spot.y + 1, 12, 2, 'rgba(0,0,0,.2)'); } } });
      }
    },
    chart: function (ctx, g, x, y, sz) {
      var t = trail(); if (!t) return;
      var cell = sz / 26;
      for (var i = 0; i < 26; i += 2) { T(ctx, String.fromCharCode(65 + i), Math.round(x + i * cell + cell / 2), y + 1, 'dark', 'center', null); T(ctx, String(i + 1), x + 2, Math.round(y + i * cell + 2), 'dark', 'left', null); }
      var hl = curLeg();
      if (t.hint && hl) { var hp = hl.spot || hl, hcx = Math.floor(hp.x / CELL), hcy = Math.floor(hp.y / CELL); if (hp.x !== undefined) { ctx.fillStyle = Math.floor(g.time * 3) % 2 ? '#fff275' : '#ffd166'; var cw = Math.round(cell); ctx.fillRect(Math.round(x + hcx * cell), Math.round(y + hcy * cell), cw, 1); ctx.fillRect(Math.round(x + hcx * cell), Math.round(y + (hcy + 1) * cell), cw + 1, 1); ctx.fillRect(Math.round(x + hcx * cell), Math.round(y + hcy * cell), 1, cw); ctx.fillRect(Math.round(x + (hcx + 1) * cell), Math.round(y + hcy * cell), 1, cw); } }
      T(ctx, 'TRAIL ACTIVE: ' + (t.i + 1) + '/' + t.legs.length + '  READ THE CHART GRID', x + sz / 2, y + sz - 10, 'dark', 'center', null);
    },
    hud: function (b, g) {
      var t = trail();
      if (t) b('[TRAIL]', 'trail', 'gold', function () { SC.local = false; Extras.open('scroll'); });
    },
    hudDraw: function (ctx, g) {
      var leg = curLeg(); if (!leg || g.state !== 'play' || g.mode !== 'foot') return;
      if (leg.t === 'landmark' && leg.kind === 'ribcage' && nearIsland(g, leg.isl)) {
        var dy = Math.round((g.player.y - leg.spot.y) / PACE), dx = Math.round(Math.abs(g.player.x - leg.spot.x) / PACE);
        Art.panel(ctx, 140, 28, 200, 16, 'dark'); T(ctx, 'RIBCAGE: ' + (dy >= 0 ? dy + ' PACES SOUTH' : Math.abs(dy) + ' PACES NORTH') + (dx > 0 ? ' ' + dx + ' OFF' : ''), 240, 33, 'gold', 'center');
      }
    }
  });

  /* ------------------------------------------------------------ the parchment scroll */
  var SC = { local: false, sel: 0, confirm: false }, SCROLL = { overWorld: false };
  SCROLL.open = function () { SC.t = 0; SC.confirm = false; };
  SCROLL.update = function (dt) { SC.t = (SC.t || 0) + dt; };
  SCROLL.back = function () { Extras.close(); }; SCROLL.A = function () { Extras.close(); };
  function roll(ctx, y) { R(ctx, 36, y, 408, 12, '#3a2412'); R(ctx, 38, y + 1, 404, 10, '#7a5028'); R(ctx, 38, y + 1, 404, 2, '#a06a34'); R(ctx, 38, y + 8, 404, 2, '#5a3a1e'); for (var x = 40; x < 440; x += 4) R(ctx, x, y + 4 + (x >> 2 & 1), 2, 1, '#9a6a35'); R(ctx, 30, y - 1, 8, 14, '#c9a227'); R(ctx, 442, y - 1, 8, 14, '#c9a227'); }
  SCROLL.draw = function (ctx, g, hot) {
    R(ctx, 0, 0, W, H, '#0a0f18'); U.bands(ctx, 0, H, ['#0a0f18', '#0c1420', '#0f1a2a', '#0c1420']);
    var t = trail();
    roll(ctx, 14); roll(ctx, 292);
    Art.panel(ctx, 40, 26, 400, 266, 'parch');
    if (FIN) {
      T(ctx, 'THE ANCIENT CACHE', 240, 36, 'ink', 'center', null);
      T(ctx, 'PATHFINDER ' + FIN.rank + '  (' + FIN.path + ' TRAILS)', 240, 52, 'brown', 'center', null);
      T(ctx, '+' + FIN.gold + ' PERSONAL   +' + FIN.hoard + ' HOARD', 240, 80, 'ink', 'center', null);
      T(ctx, '+500 GOLD HOARDERS XP   +200 MERCHANT ALLIANCE XP', 240, 94, 'brown', 'center', null);
      T(ctx, 'LETTER OF RECOMMENDATION EARNED', 240, 112, 'ink', 'center', null);
      wrapLines('YOUR FIND: ' + FIN.prize, 52).forEach(function (l, i) { T(ctx, l, 240, 136 + i * 11, 'ink', 'center', null); });
      sealDraw(ctx, 240, 214);
      btn(hot, ctx, 190, 262, 100, 18, 'CLOSE', function () { FIN = null; Extras.close(); });
      return;
    }
    if (!t) {
      T(ctx, "CARTOGRAPHER'S TRAILS", 240, 34, 'ink', 'center', null);
      T(ctx, 'DEDUCE THE DESTINATION. NO AUTO-PIN. THE SEA CHART GRID IS YOUR TOOL.', 240, 50, 'brown', 'center', null);
      T(ctx, 'PATHFINDER TRAILS DONE ' + S().trailDone, 240, 62, 'brown', 'center', null);
      [['THE SHORT TRAIL  (3 LEGS)', 'ISLAND RIDDLE, OPEN-SEA WRECK, HIDDEN CACHE. 2.5X GOLD.', SHORT], ['THE LONG TRAIL  (4 LEGS)', 'TWO ISLAND CLUES, A WRECK AND A CACHE. 3.75X GOLD.', LONG]].forEach(function (o, i) {
        var y = 84 + i * 70; Art.panel(ctx, 60, y, 360, 58, 'dark'); T(ctx, o[0], 70, y + 8, 'gold', 'left'); wrapLines(o[1], 54).forEach(function (l, k) { T(ctx, l, 70, y + 22 + k * 10, 'white', 'left'); });
        T(ctx, 'GUARANTEED CURSED CHEST OR COLLECTOR\'S TRINKET + PATHFINDER', 70, y + 44, 'teal', 'left');
        (function (v) { hot.push({ x: 60, y: y, w: 360, h: 58, fn: function () { if (start(v, 'table')) { Extras.close(); setTimeout(function () { Extras.open('scroll'); }, 50); } } }); })(o[2]);
      });
      btn(hot, ctx, 190, 262, 100, 18, 'CLOSE', function () { Extras.close(); });
      return;
    }
    var leg = curLeg();
    T(ctx, "CARTOGRAPHER'S TRAIL  -  LEG " + (t.i + 1) + ' OF ' + t.legs.length, 240, 34, 'ink', 'center', null);
    R(ctx, 70, 46, 340, 1, '#a9743f');
    var lines = (SC.local && leg.local && leg.local.length ? leg.local : leg.verse), y = 58;
    if (SC.local && leg.local && leg.local.length) { T(ctx, 'A SECOND VERSE, CARVED ON THE ISLE:', 240, 54, 'brown', 'center', null); y = 70; }
    lines.forEach(function (ln) { wrapLines(ln, 46).forEach(function (w) { T(ctx, w, 240, y, 'ink', 'center', null); y += 12; }); y += 2; });
    var wrapEnd = y;
    T(ctx, leg.t === 'wreck' ? 'GULLS CIRCLE A HULL. SAIL CLOSE AND PRESS [A].' : leg.t === 'cache' ? 'READ THE CHART. SAIL THERE. THEN WALK THE SHORE.' : 'READ THE CHART. SAIL THERE. THEN WALK THE ISLE.', 240, Math.min(236, wrapEnd + 6), 'brown', 'center', null);
    if (t.hint) { var hp = leg.spot || leg; T(ctx, 'HINT: CHART SQUARE ' + cellOf(hp.x, hp.y) + '  (PAY -20%)', 240, 252, 'red', 'center', null); }
    sealDraw(ctx, 416, 62);
    btn(hot, ctx, 100, 266, 60, 18, 'CLOSE', function () { Extras.close(); });
    btn(hot, ctx, 166, 266, 120, 18, t.hint ? 'HINT SHOWN' : 'REVEAL SQUARE', function () { if (!t.hint) { t.hint = 1; Extras.save(); sfx('ui'); } }, { enabled: !t.hint });
    btn(hot, ctx, 292, 266, 90, 18, SC.confirm ? 'SURE? TAP' : 'ABANDON', function () { if (!SC.confirm) { SC.confirm = true; sfx('ui'); return; } S().trail = null; Extras.save(); toast('TRAIL ABANDONED', 'grey'); Extras.close(); }, { color: 'red' });
  };
  function sealDraw(ctx, x, y) { R(ctx, x - 9, y - 9, 18, 18, '#6a0e14'); R(ctx, x - 8, y - 8, 16, 16, '#a4161a'); R(ctx, x - 8, y - 8, 16, 3, '#e04a4a'); R(ctx, x - 3, y - 4, 2, 2, '#f4ecd8'); R(ctx, x + 1, y - 4, 2, 2, '#f4ecd8'); R(ctx, x - 2, y, 4, 2, '#f4ecd8'); R(ctx, x - 3, y + 3, 6, 1, '#f4ecd8'); }
  Extras.register('scroll', SCROLL);

  /* bottles can carry a trail */
  Extras.bottleTrail = function () { if (trail() || Math.random() > 0.35) return false; return start(Math.random() < 0.8 ? SHORT : LONG, 'bottle'); };
  window.Trails = { art: { totem: drawTotem, rib: drawRib, wreck: drawWreck }, start: start, trail: trail, cur: curLeg, open: function () { SC.local = false; Extras.open('scroll'); }, cellOf: cellOf, dbg: function () { return { t: trail(), SC: SC, FIN: FIN }; }, advance: advance };
})();
