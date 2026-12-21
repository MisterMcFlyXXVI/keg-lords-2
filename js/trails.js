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
  var KIND = { small: 'LONE ISLET', large: 'BROAD ISLE', fort: 'ISLE CROWNED BY A STONE KEEP', seaport: 'ISLE OF LANTERNS AND BARGAINS', outpost: 'LAMPLIT OUTPOST', hideout: 'ISLE OF AN OLD STRONGHOLD' };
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

  /* ------------------------------------------------------------ expanded scroll pool (v178) */
  var LV = {
    totem: { name: 'CARVED TOTEM', pin: 'RAISE LANTERN', act: 'lantern',
      verse: ['A RIDGE OF CARVED TOTEMS KEEPS THE OLD WATCH.', 'RAISE YOUR LANTERN TO THE TOTEM FACE AND READ WHAT THE WOOD HID.'],
      local: ['FIND THE CARVED TOTEM ON THIS ISLE AND RAISE THY LANTERN [A] AT ITS CHART PIN.', 'THE FACE WILL SHOW WHAT THE WOOD HID.'] },
    ribcage: { name: 'BEACHED RIBCAGE', pin: 'DIG THE RIBCAGE', act: 'dig',
      verse: ['THE SAND REMEMBERS A BEAST THE SIZE OF A BRIG.', 'DIG BESIDE THE BEACHED RIBCAGE AND CLAIM WHAT THE TIDE LEFT.'],
      local: ['FIND THE BEACHED RIBCAGE ON THIS ISLE AND DIG [A] AT ITS CHART PIN.', 'THE SAND REMEMBERS.'] },
    arch: { name: 'STONE ARCH', pin: 'TRACE THE RUNES', act: 'lantern',
      verse: ['A STONE ARCH STANDS WHERE THE OLD ROAD FELL INTO THE SEA.', 'RAISE YOUR LANTERN TO ITS KEYSTONE AND TRACE THE RUNES.'],
      local: ['FIND THE BROKEN STONE ARCH ON THIS ISLE AND RAISE THY LANTERN [A] AT ITS CHART PIN.', 'THE KEYSTONE HOLDS A BRASS CIPHER.'] },
    vent: { name: 'VOLCANIC VENT', pin: 'DIG THE VENT', act: 'dig',
      verse: ['THE ROCK BREATHES FIRE THROUGH A VOLCANIC VENT.', 'COOL THE CRUST AND DIG WHAT THE EARTH KEPT.'],
      local: ['FIND THE VOLCANIC VENT ON THIS ISLE AND DIG [A] AT ITS CHART PIN.', 'ASH HIDES THE BRASS TUBE.'] },
    frozenship: { name: 'FROZEN WRECK', pin: 'DIG THE HULL', act: 'dig',
      verse: ['A FROZEN SHIPWRECK SLEEPS LOCKED IN PACK ICE.', 'DIG THE RIME FROM HER HOLD AND FREE THE CIPHER.'],
      local: ['FIND THE FROZEN SHIPWRECK ON THIS ISLE AND DIG [A] AT ITS CHART PIN.', 'THE RIME HOLDS AN OLD CREW\'S SECRET.'] }
  };
  var SCROLLS = [
    { id: 'short', name: 'THE SHORT TRAIL (3 LEGS)', desc: 'ISLAND RIDDLE, OPEN-SEA WRECK, HIDDEN CACHE. 2.5X GOLD.', legs: 3, mul: 1, regions: null, kinds: ['totem', 'ribcage'], curse: 0.55 },
    { id: 'long', name: 'THE LONG TRAIL (4 LEGS)', desc: 'TWO ISLAND CLUES, A WRECK AND A CACHE. 3.75X GOLD.', legs: 4, mul: 1.5, regions: null, kinds: ['totem', 'ribcage'], curse: 0.6 },
    { id: 'arches', name: 'THE STONE ARCH PILGRIMAGE', desc: 'FOUR LEGS THROUGH ANCIENT STONE ARCHES. 4.4X GOLD.', legs: 4, mul: 1.75, regions: ['shore', 'ancient'], kinds: ['arch', 'arch', 'ribcage'], curse: 0.68 },
    { id: 'ribs', name: 'THE BEACHED RIBCAGE RUN', desc: 'FOUR LEGS ALONG WILD SHORES AND RIBCAGES. 4.6X GOLD.', legs: 4, mul: 1.85, regions: ['shore', 'wilds', 'ancient'], kinds: ['ribcage', 'arch'], curse: 0.7 },
    { id: 'totems', name: 'THE TOTEM RIDGES', desc: 'FOUR LEGS OVER WILD AND ANCIENT TOTEM RIDGES. 4.8X GOLD.', legs: 4, mul: 1.95, regions: ['wilds', 'ancient'], kinds: ['totem', 'totem', 'ribcage'], curse: 0.72 },
    { id: 'vents', name: 'THE VOLCANIC VENTS', desc: 'FOUR LEGS ACROSS ROARING VENTS AND ASH. 5.2X GOLD.', legs: 4, mul: 2.1, regions: ['roar'], kinds: ['vent', 'arch', 'totem'], curse: 0.75 },
    { id: 'frozen', name: 'THE FROZEN FRONTIER LOG', desc: 'FOUR LEGS OVER FROZEN WRECKS AND ICE-FLOES. 5.6X GOLD.', legs: 4, mul: 2.3, regions: ['frost'], kinds: ['frozenship', 'frozenship', 'arch'], curse: 0.8 },
    { id: 'sovereign', name: "THE SOVEREIGN'S RIDDLE", desc: 'FOUR LEGS ACROSS ALL FIVE SEAS AND EVERY LANDMARK. 6X GOLD.', legs: 4, mul: 2.5, regions: null, kinds: ['arch', 'ribcage', 'totem', 'vent', 'frozenship'], curse: 0.85 }
  ];
  var SHORT = 0, LONG = 1;
  function scrollOf(v) { return SCROLLS[clamp(v | 0, 0, SCROLLS.length - 1)] || SCROLLS[0]; }
  function lv(k) { return LV[k] || LV.ribcage; }
  function makeLandmark(is, rng, pref) {
    var kind = LV[pref] ? pref : (rng() < 0.5 ? 'totem' : 'ribcage');
    var spot = spotOn(is, rng), leg = { t: 'landmark', isl: is.id, kind: kind, spot: spot, done: false, struck: 0 };
    leg.local = lv(kind).local.slice();
    return leg;
  }
  function makeTrail(variant, src) {
    var sc = scrollOf(variant), vi = SCROLLS.indexOf(sc);
    var rng = mulberry((Date.now() & 0xffffff) ^ (vi * 7919)), all = named();
    var pool = sc.regions ? all.filter(function (i) { return sc.regions.indexOf(i.region) >= 0; }) : all;
    if (pool.length < 4) pool = all;
    var legs = [];
    function pick(excl) { var l = pool.filter(function (i) { return !excl.some(function (e) { return e && e.id === i.id; }); }); if (!l.length) l = all; return l[Math.floor(rng() * l.length)]; }
    var A = pick([]), B = pick([A]), C = pick([A, B]);
    var lm1 = makeLandmark(A, rng, sc.kinds[0]); lm1.verse = lv(lm1.kind).verse.concat(islandRiddle(A)); legs.push(lm1);
    var sea = seaSpot(rng, ctr(B)), wreck = { t: 'wreck', x: sea.x, y: sea.y, done: false };
    wreck.verse = ['THE BRASS TUBE UNROLLS A SECOND VERSE:'].concat(seaRiddle(sea.x, sea.y));
    if (sc.legs <= 3) {
      var k2 = sc.kinds[1] || sc.kinds[0];
      wreck.after = ['THE LOGBOOK SPEAKS:'].concat(lv(k2).verse).concat(islandRiddle(B));
      var cache = { t: 'cache', isl: B.id, spot: spotOn(B, rng), done: false, struck: 0, verse: wreck.after, local: [] };
      legs.push(wreck, cache);
    } else {
      var lm2 = makeLandmark(B, rng, sc.kinds[1] || sc.kinds[0]); lm2.verse = ['THE LOGBOOK SPEAKS:'].concat(lv(lm2.kind).verse).concat(islandRiddle(B)); wreck.after = lm2.verse;
      var cache2 = { t: 'cache', isl: C.id, spot: spotOn(C, rng), done: false, struck: 0, verse: ['A SECOND TUBE, A LAST VERSE:'].concat(islandRiddle(C)), local: [] };
      legs.push(wreck, lm2, cache2);
    }
    legs.forEach(function (l) { if (l.t === 'cache') { var c = ctr(World.islandById(l.isl)); l.local = ['DIG WHERE THE ' + dir8(l.spot.x - c.x, l.spot.y - c.y) + ' SHORE CURLS. LAND ON THE ISLE AND TAP THE CACHE PIN.']; } });
    return { v: vi, i: 0, legs: legs, hint: 0, src: src || 'table', t0: now(), shown: -1, arrived: -1 };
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
    var t = trail(), leg = curLeg(); if (!t || !leg || leg.done) return;
    leg.done = true; Extras.stat('clue', 1); Extras.guildXp('hoarders', 120); sfx('chest');
    if (t.i >= t.legs.length - 1) { finish(); return; }
    t.i++; t.shown = -1; Extras.save();
    toast(msg || 'CLUE SOLVED. A NEW VERSE AWAITS', 'gold');
    setTimeout(function () { SC.local = false; Extras.open('scroll'); }, 400);
  }
  function finish() {
    if (!trail()) return;
    var t = trail(), g = G(), s = S(), sc = scrollOf(t.v), mul = sc.mul, pen = t.hint ? 0.8 : 1;
    var gold = Math.round(750 * 2.5 * mul * pen);
    var tpay = Crew.payout(gold + Math.round(gold / 3), 'trail'); gold = tpay.personal; Extras.guildXp('hoarders', Math.round(500 * mul)); Extras.guildXp('merchant', 200);
    var cursed = Math.random() < sc.curse, curse = cursed ? Extras.rollCurse(1) : null, prize;
    if (cursed && g && g.sloop && g.sloop.chests) {
      g.sloop.chests.push({ tier: 3, ashen: false, curse: curse });
      prize = Extras.curseName(curse) + ' LASHED TO YOUR DECK (3X GOLD AT TURN-IN)';
    } else if (cursed) {
      var payout = Math.round(750 * 3 * mul * pen);
      Crew.payout(payout, 'trail curse');
      prize = Extras.curseName(curse) + ' SOLD FOR +' + payout + 'G';
    } else { Extras.addItem({ kind: 'trinket', name: "COLLECTOR'S TRINKET", id: 'trinket', val: Math.round(360 * mul), cook: 0 }); prize = "A COLLECTOR'S TRINKET WORTH " + Math.round(360 * mul) + 'G (SELL AT A SEAPOST)'; }
    s.path++; s.trailDone++; s.letters++;
    var rank = s.path >= 5 ? 'III' : s.path >= 3 ? 'II' : s.path >= 1 ? 'I' : '';
    s.trail = null; Extras.save();
    if (window.Cmd && Cmd.check) Cmd.check();
    FIN = { gold: gold, hoard: tpay.hoard, prize: prize, path: s.path, rank: rank, name: sc.name };
    try { Crew.logLine('ANCIENT CACHE FOUND: +' + gold + 'g. PATHFINDER ' + rank + '.'); } catch (e) { }
    toast('PATHFINDER ' + rank + '! ANCIENT CACHE FOUND', 'gold');
    if (window.Game && Game.ensureLead) Game.ensureLead('A BOTTLED LEAD');
    setTimeout(function () { Extras.open('scroll'); }, 600);
  }
  var FIN = null;

  /* ------------------------------------------------------------ progress detection + diorama pins */
  var tick = 0;
  function dioramaCtx() {
    if (!window.IslandDiorama || !IslandDiorama.active || !IslandDiorama.active()) return null;
    var id = IslandDiorama.islandId ? IslandDiorama.islandId() : null, st = IslandDiorama.state ? IslandDiorama.state() : null;
    return id && st && st.data ? { islandId: id, data: st.data } : null;
  }
  function nearIsland(g, id) {
    if (!g || !window.World) return false;
    if (g.mode === 'diorama') return !!(window.IslandDiorama && IslandDiorama.active && IslandDiorama.active() && IslandDiorama.islandId && IslandDiorama.islandId() === id);
    if (!g.sloop) return false;
    var nl = World.nearestLand ? World.nearestLand(g.sloop.x, g.sloop.y, 300) : null;
    if (nl) { var h = World.islandAt ? World.islandAt(nl.x, nl.y) : null; if (h) return h.id === id; }
    var is = World.islandById(id); return !!(is && is.parts && is.parts[0] && Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y) < 260);
  }
  function update(dt, g) {
    var t = trail(); if (!t || g.state !== 'play') return;
    tick += dt; if (tick < 0.4) return; tick = 0;
    var leg = curLeg(); if (!leg) return;
    if ((leg.t === 'landmark' || leg.t === 'cache') && t.arrived !== t.i && nearIsland(g, leg.isl)) {
      t.arrived = t.i; Extras.save(); toast('YOU REACH THE ISLE. READ THE NEXT VERSE', 'teal');
      setTimeout(function () { SC.local = true; Extras.open('scroll'); }, 350);
    }
  }

  /* ------------------------------------------------------------ actions: lantern, dig, salvage */
  function pinUse(leg) {
    if (!leg || curLeg() !== leg || leg.done) return false;
    var g = G();
    if (leg.t === 'landmark' && lv(leg.kind).act === 'lantern') {
      if (leg.lit) return false;
      leg.lit = 1; sfx('pickup');
      toast('LANTERN RAISED. THE ' + lv(leg.kind).name + ' OPENS', 'gold');
      advance('THE ' + lv(leg.kind).name + ' OPENS: A BRASS CIPHER TUBE!');
      return true;
    }
    if (leg.t === 'landmark' || leg.t === 'cache') {
      leg.struck = (leg.struck | 0) + 1; sfx('dig'); if (g) g.shake = 2;
      setTimeout(function () { sfx('clunk'); }, 140);
      if (leg.t === 'cache') advance();
      else advance('A BRASS CIPHER TUBE! THE ' + lv(leg.kind).name + ' GAVE IT UP');
      return true;
    }
    return false;
  }
  function artPin(ctx, leg) {
    var data = ctx.data, is = window.World && World.islandById ? World.islandById(leg.isl) : null;
    var raw = leg.spot || { x: 0, y: 0 }, x = Math.round(raw.x - (is ? is.x0 : 0)), y = Math.round(raw.y - (is ? is.y0 : 0));
    if (!data) return { x: x, y: y };
    x = clamp(x, 28, (data.w || 1000) - 28); y = clamp(y, 34, (data.h || 1000) - 22);
    var obst = (data.hotspots || []).concat(data.secrets || []);
    var offs = [[0, 0], [34, -22], [-34, -22], [34, 22], [-34, 22], [0, -42], [0, 42], [58, 0], [-58, 0]];
    for (var o = 0; o < offs.length; o++) {
      var px = Math.round(x + offs[o][0]), py = Math.round(y + offs[o][1]);
      if (px < 26 || py < 30 || px > (data.w || 1000) - 26 || py > (data.h || 1000) - 20) continue;
      var ok = true;
      for (var i = 0; i < obst.length; i++) if (Math.hypot(obst[i].x - px, obst[i].y - py) < 54) { ok = false; break; }
      if (ok) return { x: px, y: py };
    }
    return { x: x, y: y };
  }
  function trailPins(ctx) {
    if (!ctx || !ctx.islandId || !ctx.data) return [];
    var t = trail(), leg = curLeg();
    if (!t || !leg || (leg.t !== 'landmark' && leg.t !== 'cache') || leg.isl !== ctx.islandId) return [];
    var pos = artPin(ctx, leg);
    var nm = leg.t === 'cache' ? 'ANCIENT CACHE' : lv(leg.kind).name;
    var primary = leg.t === 'cache' ? 'DIG THE CACHE' : lv(leg.kind).pin;
    return [{
      id: 'trail-pin', icon: leg.t === 'cache' ? 'chest' : 'skull', x: pos.x, y: pos.y,
      name: nm, sub: 'CARTOGRAPHER TRAIL - LEG ' + (t.i + 1) + ' OF ' + t.legs.length,
      blurb: (leg.local && leg.local[0]) || (leg.verse && leg.verse[0]) || 'AN OLD TRAIL MARKER WAITS ON THIS ISLE.',
      primary: primary, action: 'trail',
      run: function () { pinUse(leg); }
    }];
  }
  if (window.IslandDiorama && IslandDiorama.registerPins) IslandDiorama.registerPins(trailPins);
  var SALV = 0;
  function sail() {
    var g = G(), leg = curLeg();
    if (!leg || leg.t !== 'wreck' || g.mode !== 'sail') return null;
    if (Math.hypot(g.sloop.x - leg.x, g.sloop.y - leg.y) > 130) return null;
    return { label: '[A] SALVAGE WRECK', run: function () { if (SALV > 0) return; SALV = 1.4; g.sloop.sail = 0; g.sloop.speed = 0; sfx('anchor'); toast('DROPPING THE SALVAGE HOOK...', 'teal'); } };
  }
  function updateSalv(dt, g) {
    if (SALV <= 0) return; if (g && g.mode !== 'sail') return; SALV -= dt;
    if (SALV <= 0) {
      var leg = curLeg();
      if (leg && leg.t === 'wreck') {
        if (window.Cmd && Cmd.bump) Cmd.bump('wreck', 1);
        advance("A WATERLOGGED CAPTAIN'S LOGBOOK SURFACES!");
      }
    }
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
  function drawArch(ctx, x, y, t, lit) {
    R(ctx, x - 26, y - 1, 53, 4, 'rgba(0,0,0,.25)');
    function stone(sx, sy, sw, sh, top) {
      R(ctx, sx - 1, sy - 1, sw + 2, sh + 2, '#14100c');
      R(ctx, sx, sy, sw, sh, '#596a60'); R(ctx, sx, sy, sw, 2, top || '#7a8a7c'); R(ctx, sx, sy + sh - 2, sw, 2, '#3a4a44');
      if (sw > 8) R(ctx, sx + 2, sy + 3, sw - 4, 1, '#4a5a50');
    }
    stone(x - 24, y - 34, 10, 34); stone(x + 14, y - 34, 10, 34);
    for (var a = 0; a < 9; a++) {
      var ang = Math.PI + a * Math.PI / 8, ax = x + Math.cos(ang) * 21, ay = y - 34 + Math.sin(ang) * 18;
      stone(Math.round(ax) - 4, Math.round(ay) - 4, 8, 8, a === 4 ? '#8a9a8c' : '#7a8a7c');
    }
    stone(x - 5, y - 56, 10, 8, '#9aa79a');
    dith(ctx, '#2a5a3a', x - 23, y - 20, 8, 12, 3); dith(ctx, '#3f7a4a', x + 15, y - 12, 8, 8, 3);
    var rune = lit ? '#7dffd1' : '#2f5a52';
    R(ctx, x - 2, y - 54, 4, 4, '#14100c'); R(ctx, x - 1, y - 53, 2, 2, rune);
    if (lit) { for (var s = 0; s < 5; s++) { var q = (t * 1.4 + s / 5) % 1; R(ctx, x - 10 + s * 5, Math.round(y - 58 - q * 10), 1, 1, '#bff8ff'); } }
  }
  function drawVent(ctx, x, y, t, lit) {
    R(ctx, x - 22, y - 1, 45, 4, 'rgba(0,0,0,.25)');
    function rock(sx, sy, sw, sh, tone) { R(ctx, sx - 1, sy - 1, sw + 2, sh + 2, '#14100c'); R(ctx, sx, sy, sw, sh, tone || '#3a2a2a'); R(ctx, sx, sy, sw, 2, '#5a4a48'); R(ctx, sx, sy + sh - 2, sw, 2, '#24181a'); }
    rock(x - 20, y - 10, 16, 10); rock(x - 4, y - 18, 18, 18); rock(x + 10, y - 12, 14, 12);
    R(ctx, x - 2, y - 24, 12, 5, '#14100c'); R(ctx, x, y - 23, 8, 3, '#1a0f10');
    for (var i = 0; i < 4; i++) {
      var ph = (t * 1.3 + i * 0.25) % 1;
      R(ctx, x + 2 + Math.round(Math.sin(t * 3 + i) * 2), Math.round(y - 26 - ph * 18), 2, 2, ph < 0.4 ? '#ffe08a' : ph < 0.75 ? '#e85d04' : '#8a2a10');
    }
    var glow = lit ? '#ffd166' : (Math.floor(t * 3) & 1 ? '#e85d04' : '#c94a0a');
    R(ctx, x - 1, y - 10, 8, 2, glow); R(ctx, x + 2, y - 16, 2, 6, glow);
    R(ctx, x - 12, y - 16, 2, 2, lit ? '#ffd166' : '#8a4a1a');
  }
  function drawFrozenWreck(ctx, x, y, t, lit) {
    R(ctx, x - 28, y - 1, 57, 4, 'rgba(0,0,0,.25)');
    R(ctx, x - 26, y - 4, 50, 4, '#bfe3f0'); R(ctx, x - 24, y - 5, 44, 1, '#e8f8ff');
    for (var c = -22; c <= 20; c++) {
      var u = (c + 22) / 42, top = Math.round(y - 16 + u * 8), bot = Math.round(y - 3 + Math.abs(u - 0.45) * 6);
      R(ctx, x + c, top, 1, bot - top + 1, '#14100c');
      R(ctx, x + c, top + 1, 1, bot - top - 1, ((c + 30) % 8) < 1 ? '#2f5a6a' : (bot - top > 8 ? '#3a7a8a' : '#2a5a6a'));
      R(ctx, x + c, top + 1, 1, 1, '#bfe3f0');
    }
    R(ctx, x - 12, y - 36, 4, 22, '#14100c'); R(ctx, x - 11, y - 36, 2, 22, '#3a6a7a'); R(ctx, x - 13, y - 37, 6, 2, '#14100c');
    for (var cl = 0; cl < 8; cl++) { var dr = 5 + (cl % 3) * 2; R(ctx, x - 8 + cl, y - 32, 1, dr + 4, '#14100c'); R(ctx, x - 8 + cl, y - 32, 1, dr, cl & 1 ? '#f4ecd8' : '#c8d6e0'); }
    R(ctx, x - 2, y - 22, 9, 7, '#14100c'); R(ctx, x, y - 20, 5, 3, lit ? '#7dffd1' : '#1f4a5a');
    for (var f = 0; f < 5; f++) R(ctx, Math.round(x - 24 + f * 10 + Math.sin(t * 2 + f) * 2), y + 2, 6, 1, '#e8f8ff');
    if (lit) { for (var s = 0; s < 5; s++) { var q = (t * 1.5 + s / 5) % 1; R(ctx, x - 10 + s * 4, Math.round(y - 38 - q * 8), 1, 1, '#eaffff'); } }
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
    sail: sail,
    actors: function (list, x0, y0, x1, y1) {
      var leg = curLeg(), g = G(); if (!leg || leg.t !== 'wreck') return;
      if (!(leg.x > x0 - 60 && leg.x < x1 + 60 && leg.y > y0 - 30 && leg.y < y1 + 80)) return;
      list.push({ type: 'field', x: leg.x, y: leg.y, a: { draw: function (ctx, tt) { drawWreck(ctx, leg.x, leg.y, tt);
        if (SALV > 0) { var hx = g.sloop.x, hy = g.sloop.y; for (var k = 0; k < 10; k++) R(ctx, Math.round(hx + (leg.x - hx) * k / 9), Math.round(hy + (leg.y - hy) * k / 9 - Math.sin(k / 9 * Math.PI) * 10), 2, 2, '#9aa3ab'); }
      } } });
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
    }
  });

  /* ------------------------------------------------------------ the parchment scroll */
  var SC = { local: false, sel: 0, confirm: false }, SCROLL = { overWorld: false, frame: { title: "CARTOGRAPHER'S TRAILS", head: 'FIELD GUIDE', hint: 'TAP CLOSE WHEN READY', top: 200 } };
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
      T(ctx, 'THE ANCIENT CACHE', 240, 34, 'ink', 'center', null);
      T(ctx, FIN.name || "A CARTOGRAPHER'S TRAIL", 240, 46, 'brown', 'center', null);
      T(ctx, 'PATHFINDER ' + FIN.rank + '  (' + FIN.path + ' TRAILS)', 240, 60, 'brown', 'center', null);
      T(ctx, '+' + FIN.gold + ' PERSONAL   +' + FIN.hoard + ' HOARD', 240, 84, 'ink', 'center', null);
      T(ctx, '+500 GOLD HOARDERS XP   +200 MERCHANT ALLIANCE XP', 240, 98, 'brown', 'center', null);
      T(ctx, 'LETTER OF RECOMMENDATION EARNED', 240, 114, 'ink', 'center', null);
      wrapLines('YOUR FIND: ' + FIN.prize, 52).forEach(function (l, i) { T(ctx, l, 240, 138 + i * 11, 'ink', 'center', null); });
      sealDraw(ctx, 240, 214);
      btn(hot, ctx, 190, 262, 100, 18, 'CLOSE', function () { FIN = null; Extras.close(); });
      return;
    }
    if (!t) {
      T(ctx, "CARTOGRAPHER'S TRAILS", 240, 34, 'ink', 'center', null);
      T(ctx, 'DEDUCE THE DESTINATION. NO AUTO-PIN. EIGHT SCROLLS ACROSS THE FIVE SEAS.', 240, 48, 'brown', 'center', null);
      T(ctx, 'PATHFINDER TRAILS DONE ' + S().trailDone, 240, 59, 'brown', 'center', null);
      SCROLLS.forEach(function (o, i) {
        var col = i % 2, row = Math.floor(i / 2), x = 52 + col * 198, y = 70 + row * 45;
        Art.panel(ctx, x, y, 178, 42, 'dark');
        T(ctx, o.name, x + 7, y + 5, 'gold', 'left');
        wrapLines(o.desc, 27).slice(0, 2).forEach(function (l, k) { T(ctx, l, x + 7, y + 15 + k * 9, 'white', 'left'); });
        (function (v) { hot.push({ x: x, y: y, w: 178, h: 42, fn: function () { if (start(v, 'table')) { Extras.close(); setTimeout(function () { Extras.open('scroll'); }, 50); } } }); })(i);
      });
      T(ctx, 'GUARANTEED CURSED CHEST OR TRINKET + PATHFINDER SEAL', 240, 255, 'teal', 'center', null);
      btn(hot, ctx, 190, 266, 100, 18, 'CLOSE', function () { Extras.close(); });
      return;
    }
    var leg = curLeg();
    T(ctx, "CARTOGRAPHER'S TRAIL  -  LEG " + (t.i + 1) + ' OF ' + t.legs.length, 240, 34, 'ink', 'center', null);
    R(ctx, 70, 46, 340, 1, '#a9743f');
    var lines = (SC.local && leg.local && leg.local.length ? leg.local : leg.verse), y = 58;
    if (SC.local && leg.local && leg.local.length) { T(ctx, 'A SECOND VERSE, CARVED ON THE ISLE:', 240, 54, 'brown', 'center', null); y = 70; }
    lines.forEach(function (ln) { wrapLines(ln, 46).forEach(function (w) { T(ctx, w, 240, y, 'ink', 'center', null); y += 12; }); y += 2; });
    var wrapEnd = y;
    T(ctx, leg.t === 'wreck' ? 'GULLS CIRCLE A HULL. SAIL CLOSE AND PRESS [A].' : 'SAIL TO THE ISLE AND TAP THE MARKED PIN ON ITS CHART.', 240, Math.min(236, wrapEnd + 6), 'brown', 'center', null);
    if (t.hint) { var hp = leg.spot || leg; T(ctx, 'HINT: CHART SQUARE ' + cellOf(hp.x, hp.y) + '  (PAY -20%)', 240, 252, 'red', 'center', null); }
    sealDraw(ctx, 416, 62);
    btn(hot, ctx, 100, 266, 60, 18, 'CLOSE', function () { Extras.close(); });
    btn(hot, ctx, 166, 266, 120, 18, t.hint ? 'HINT SHOWN' : 'REVEAL SQUARE', function () { if (!t.hint) { t.hint = 1; Extras.save(); sfx('ui'); } }, { enabled: !t.hint });
    btn(hot, ctx, 292, 266, 90, 18, SC.confirm ? 'SURE? TAP' : 'ABANDON', function () { if (!SC.confirm) { SC.confirm = true; sfx('ui'); return; } S().trail = null; Extras.save(); toast('TRAIL ABANDONED', 'grey'); Extras.close(); }, { color: 'red' });
  };
  function sealDraw(ctx, x, y) { R(ctx, x - 9, y - 9, 18, 18, '#6a0e14'); R(ctx, x - 8, y - 8, 16, 16, '#a4161a'); R(ctx, x - 8, y - 8, 16, 3, '#e04a4a'); R(ctx, x - 3, y - 4, 2, 2, '#f4ecd8'); R(ctx, x + 1, y - 4, 2, 2, '#f4ecd8'); R(ctx, x - 2, y, 4, 2, '#f4ecd8'); R(ctx, x - 3, y + 3, 6, 1, '#f4ecd8'); }
  /* native full-bleed phone scroll: table, active leg and cache reward in the shared parchment grammar */
  SCROLL.mobileDraw = function (ctx, g, hot) {
    hot = hot || [];
    var Vp = PhoneUI.V(), port = Vp.port, vw = Vp.vw, vh = Vp.vh, R = PhoneUI.R;
    PhoneUI.bg(ctx, 'sea');
    var t = trail();
    function page(title, sub) {
      var top = PhoneUI.header(ctx, title, sub);
      var P = port ? { x: 8, y: top + 2, w: vw - 16, h: vh - 12 - (top + 2) } : { x: 8, y: top, w: vw - 16, h: vh - 8 - top };
      Art.panel(ctx, P.x, P.y, P.w, P.h, 'parch');
      return P;
    }
    function txt(s, x, y, col, opt) { Art.text(ctx, s, x, y, Object.assign({ color: col || 'ink', scale: 2, shadow: null }, opt || {})); }
    function fit(s, maxPx) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, maxPx, 2) : s; }
    if (FIN) {
      var P0 = page('THE ANCIENT CACHE', FIN.name || "A CARTOGRAPHER'S TRAIL");
      var cpl0 = Math.floor((P0.w - 48) / 12), y0 = P0.y + (port ? 22 : 12), cx0 = P0.x + P0.w / 2;
      txt('PATHFINDER ' + FIN.rank + '  (' + FIN.path + ' TRAILS)', cx0, y0, 'brown', { align: 'center' }); y0 += port ? 26 : 20;
      txt('+' + FIN.gold + ' PERSONAL   +' + FIN.hoard + ' HOARD', cx0, y0, 'ink', { align: 'center' }); y0 += port ? 26 : 20;
      PhoneUI.lines(ctx, '+500 GOLD HOARDERS XP   +200 MERCHANT ALLIANCE XP', cx0, y0, cpl0, { color: 'brown', align: 'center', lh: port ? 20 : 17, shadow: null }); y0 += port ? 26 : 20;
      txt('LETTER OF RECOMMENDATION EARNED', cx0, y0, 'ink', { align: 'center' }); y0 += port ? 34 : 24;
      y0 = PhoneUI.lines(ctx, 'YOUR FIND: ' + FIN.prize, cx0, y0, cpl0, { color: 'ink', align: 'center', lh: port ? 20 : 17, shadow: null });
      var by0 = P0.y + P0.h - (port ? 16 : 10) - (port ? 58 : 40);
      var sy0 = port ? Math.min(by0 - 46, y0 + 44) : y0 + 26;
      if (sy0 + 12 < by0) sealDraw(ctx, cx0, sy0);
      PhoneUI.btn(ctx, 'CLOSE', P0.x + 16, by0, P0.w - 32, port ? 58 : 40, { primary: true, fn: function () { FIN = null; Extras.close(); }, hot: hot });
      return hot;
    }
    if (!t) {
      var P1 = page("CARTOGRAPHER'S TRAILS", 'FIELD GUIDE'), px1 = P1.x + 14, cw1 = P1.w - 28;
      var cpl1 = Math.floor((cw1 - 24) / 12);
      if (port) {
        txt('DEDUCE THE DESTINATION. NO AUTO-PIN.', P1.x + 18, P1.y + 14, 'ink');
        txt(fit('PATHFINDER TRAILS DONE ' + S().trailDone + '/8', P1.w - 36), P1.x + 18, P1.y + 38, 'brown');
        var cy = P1.y + 64;
        SCROLLS.forEach(function (o, i) {
          Art.panel(ctx, px1, cy, cw1, 76, 'wood');
          txt(fit(o.name, cw1 - 24), px1 + 12, cy + 9, 'gold');
          wrapLines(o.desc, cpl1).slice(0, 2).forEach(function (l, k) { txt(l, px1 + 12, cy + 31 + k * 18, 'bone'); });
          (function (v) { hot.push({ x: px1, y: cy, w: cw1, h: 76, fn: function () { if (start(v, 'table')) { Extras.close(); setTimeout(function () { Extras.open('scroll'); }, 50); } } }); })(i);
          cy += 84;
        });
        PhoneUI.lines(ctx, 'GUARANTEED CURSED CHEST OR TRINKET + PATHFINDER SEAL', P1.x + P1.w / 2, cy + 4, cpl1, { color: 'brown', align: 'center', lh: 18, shadow: null, max: 2 });
        PhoneUI.btn(ctx, 'CLOSE', P1.x + 16, P1.y + P1.h - 16 - 58, P1.w - 32, 58, { fn: function () { Extras.close(); }, hot: hot });
      } else {
        var cw2 = Math.floor((P1.w - 24 - 8) / 2), cy2 = P1.y + 8;
        SCROLLS.forEach(function (o, i) {
          var col = i % 2, row = Math.floor(i / 2), cx2 = P1.x + 12 + col * (cw2 + 8), cyy = cy2 + row * 52;
          Art.panel(ctx, cx2, cyy, cw2, 48, 'wood');
          txt(fit(o.name, cw2 - 20), cx2 + 10, cyy + 5, 'gold');
          wrapLines(o.desc, Math.floor((cw2 - 20) / 6)).slice(0, 2).forEach(function (l, k) { Art.text(ctx, l, cx2 + 10, cyy + 24 + k * 10, { color: 'bone', scale: 1, shadow: 'dark' }); });
          (function (v) { hot.push({ x: cx2, y: cyy, w: cw2, h: 48, fn: function () { if (start(v, 'table')) { Extras.close(); setTimeout(function () { Extras.open('scroll'); }, 50); } } }); })(i);
        });
        PhoneUI.btn(ctx, 'CLOSE', P1.x + 16, P1.y + P1.h - 10 - 40, P1.w - 32, 40, { fn: function () { Extras.close(); }, hot: hot });
      }
      return hot;
    }
    var leg = curLeg(), P2 = page("CARTOGRAPHER'S TRAIL", 'LEG ' + (t.i + 1) + ' OF ' + t.legs.length);
    var localNote = SC.local && leg.local && leg.local.length;
    var lines = localNote ? leg.local : leg.verse;
    var instr = leg.t === 'wreck' ? 'GULLS CIRCLE A HULL. SAIL CLOSE AND TAP THE MARKED PIN.' : 'SAIL TO THE ISLE AND TAP THE MARKED PIN ON ITS CHART.';
    var hintTxt = t.hint ? 'HINT: CHART SQUARE ' + cellOf((leg.spot || leg).x, (leg.spot || leg).y) + '  (PAY -20%)' : 'NO HINT YET - REVEAL THE SQUARE FOR -20%';
    var cx2b = P2.x + P2.w / 2;
    if (port) {
      var cpl2 = Math.floor((P2.w - 48) / 12), by0 = P2.y + P2.h - 16 - 58;
      /* measure the whole riddle block, then centre it between the header and the button stack */
      var tall = 28 + (localNote ? PhoneUI.wrap('A SECOND VERSE, CARVED ON THE ISLE:', cpl2).length * 19 + 4 : 0), iL = PhoneUI.wrap(instr, cpl2).length, hL = PhoneUI.wrap(hintTxt, cpl2).length;
      lines.forEach(function (ln) { tall += PhoneUI.wrap(ln, cpl2).length * 19 + 4; });
      tall += 8 + iL * 19 + 8 + hL * 19;
      var y2 = P2.y + 12 + Math.max(0, Math.floor((by0 - 8 - 58 - 10 - (P2.y + 12) - tall) / 2));
      txt('LEG ' + (t.i + 1) + ' OF ' + t.legs.length, cx2b, y2, 'ink', { align: 'center' }); y2 += 28;
      if (localNote) { y2 = PhoneUI.lines(ctx, 'A SECOND VERSE, CARVED ON THE ISLE:', cx2b, y2, cpl2, { color: 'brown', align: 'center', lh: 19, shadow: null }); y2 += 4; }
      lines.forEach(function (ln) {
        PhoneUI.wrap(ln, cpl2).forEach(function (w) { txt(w, cx2b, y2, 'ink', { align: 'center' }); y2 += 19; });
        y2 += 4;
      });
      y2 += 8;
      y2 = PhoneUI.lines(ctx, instr, cx2b, y2, cpl2, { color: 'brown', align: 'center', lh: 19, shadow: null });
      y2 += 8;
      PhoneUI.lines(ctx, hintTxt, cx2b, y2, cpl2, { color: t.hint ? 'red' : 'brown', align: 'center', lh: 19, shadow: null, max: 2 });
      var by = P2.y + P2.h - 16 - 58, bw = Math.floor((P2.w - 32 - 10) / 2);
      PhoneUI.btn(ctx, t.hint ? 'HINT SHOWN' : 'REVEAL SQUARE', P2.x + 16, by - 8 - 58, P2.w - 32, 58, { primary: true, disabled: !!t.hint, fn: function () { if (!t.hint) { t.hint = 1; Extras.save(); sfx('ui'); } }, hot: hot });
      PhoneUI.btn(ctx, 'CLOSE', P2.x + 16, by, bw, 58, { fn: function () { Extras.close(); }, hot: hot });
      PhoneUI.btn(ctx, SC.confirm ? 'SURE? TAP' : 'ABANDON', P2.x + 16 + bw + 10, by, bw, 58, { color: 'red', fn: function () { if (!SC.confirm) { SC.confirm = true; sfx('ui'); return; } S().trail = null; Extras.save(); toast('TRAIL ABANDONED', 'grey'); Extras.close(); }, hot: hot });
    } else {
      /* landscape: compact full-width verse flow so long legs never run under the button row */
      var cplL = Math.floor((P2.w - 48) / 12), yl = P2.y + 6;
      if (localNote) { yl = PhoneUI.lines(ctx, 'A SECOND VERSE, CARVED ON THE ISLE:', cx2b, yl, cplL, { color: 'brown', align: 'center', lh: 15, shadow: null }); yl += 2; }
      lines.forEach(function (ln) {
        yl = PhoneUI.lines(ctx, ln, cx2b, yl, cplL, { color: 'ink', align: 'center', lh: 15, shadow: null });
        yl += 1;
      });
      yl += 3;
      yl = PhoneUI.lines(ctx, instr, cx2b, yl, cplL, { color: 'brown', align: 'center', lh: 15, shadow: null });
      yl += 2;
      PhoneUI.lines(ctx, hintTxt, cx2b, yl, cplL, { color: t.hint ? 'red' : 'brown', align: 'center', lh: 15, shadow: null, max: 2 });
      var by2 = P2.y + P2.h - 10 - 40;
      PhoneUI.btn(ctx, 'CLOSE', P2.x + 16, by2, 124, 40, { fn: function () { Extras.close(); }, hot: hot });
      PhoneUI.btn(ctx, t.hint ? 'HINT SHOWN' : 'REVEAL SQUARE', P2.x + 148, by2, 309, 40, { primary: true, disabled: !!t.hint, fn: function () { if (!t.hint) { t.hint = 1; Extras.save(); sfx('ui'); } }, hot: hot });
      PhoneUI.btn(ctx, SC.confirm ? 'SURE? TAP' : 'ABANDON', P2.x + 465, by2, P2.x + P2.w - 16 - (P2.x + 465), 40, { color: 'red', fn: function () { if (!SC.confirm) { SC.confirm = true; sfx('ui'); return; } S().trail = null; Extras.save(); toast('TRAIL ABANDONED', 'grey'); Extras.close(); }, hot: hot });
    }
    return hot;
  };
  Extras.register('scroll', SCROLL);

  /* bottles can carry a trail */
  Extras.bottleTrail = function () { if (trail() || Math.random() > 0.35) return false; return start(Math.random() < 0.5 ? SHORT : Math.floor(Math.random() * SCROLLS.length), 'bottle'); };
  window.Trails = { art: { totem: drawTotem, rib: drawRib, arch: drawArch, vent: drawVent, frozenship: drawFrozenWreck, wreck: drawWreck }, start: start, trail: trail, cur: curLeg, open: function () { SC.local = false; Extras.open('scroll'); }, cellOf: cellOf, dbg: function () { return { t: trail(), SC: SC, FIN: FIN, SCROLLS: SCROLLS }; }, advance: advance, pinUse: pinUse, nearIsland: nearIsland, pins: function () { var c = dioramaCtx(); return c ? trailPins(c) : []; }, scrolls: function () { return SCROLLS; } };
})();
