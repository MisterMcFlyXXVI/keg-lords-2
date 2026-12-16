/* Keg Lords — Gilded Sands opening arc, Trimmed Sails passive fishing and Crow's Nest kegs.
   480x320 rules: flat rects, 1px dark outlines, dithered ramps, 1-2px contact shadows. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var BK = '#14100c', GOLD = ['#7a5a1e', '#c9973f', '#f9c74f', '#fff3b0'];
  var RED = ['#5a0d10', '#8f1d10', '#c2351a', '#f08a1c'];
  var PARCH = ['#8a7448', '#c9b99a', '#e3d5b8', '#f4ecd8'];
  var IRON = ['#2a2a30', '#4a4a52', '#6e6e78'];

  function R(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, c, x, y) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, c, x, y, w, h, ph) {
    g.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }
  function G_() { return window.Game && Game.g ? Game.g : null; }
  var ARC_FLAGS = ['bottle', 'sloop', 'seadog', 'maiden', 'crew', 'xmap'];
  function isArcFlag(k) { return ARC_FLAGS.indexOf(k) >= 0 || /^tip_[a-z0-9_]+$/i.test(k); }
  function arcData() { try { return JSON.parse(localStorage.getItem('kl_arc_v1') || '{}') || {}; } catch (e) { return {}; } }
  function arcTimestamp(o) {
    var n = Number(o && o.updatedAt);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  function canonFlags(raw) {
    var flags = {}, keys = [], src = raw && typeof raw === 'object' ? (raw.flags && typeof raw.flags === 'object' ? raw.flags : raw) : {};
    for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k) && isArcFlag(k) && src[k]) keys.push(k);
    keys.sort();
    for (var i = 0; i < keys.length; i++) flags[keys[i]] = true;
    return flags;
  }
  function flagCount(flags) { var n = 0; for (var k in flags) if (Object.prototype.hasOwnProperty.call(flags, k) && flags[k]) n++; return n; }
  /* Canonical timestamped snapshot for cloud sync: only true one-time milestones and tips. */
  function exportSave() {
    var raw = arcData();
    var flags = canonFlags(raw);
    var ts = arcTimestamp(raw);
    if (!ts && flagCount(flags) > 0) {
      /* Migrate legacy kl_arc_v1 once so repeated collect() hashes stay stable. */
      ts = Date.now(); raw.updatedAt = ts;
      try { localStorage.setItem('kl_arc_v1', JSON.stringify(raw)); } catch (e) { }
    }
    return { v: 1, updatedAt: ts, flags: flags };
  }
  function normalizeSave(input) {
    if (!input || typeof input !== 'object') return null;
    var flags = canonFlags(input);
    return { v: 1, updatedAt: arcTimestamp(input), flags: flags };
  }
  /* Pure merge: true wins for every one-time flag, timestamp is the newest edit. */
  function mergeSave(a, b) {
    var A = normalizeSave(a) || { v: 1, updatedAt: 0, flags: {} };
    var B = normalizeSave(b) || { v: 1, updatedAt: 0, flags: {} };
    var flags = {}, keys = [];
    for (var k in A.flags) if (A.flags[k]) keys.push(k);
    for (var k2 in B.flags) if (B.flags[k2] && flags[k2] !== true && keys.indexOf(k2) < 0) keys.push(k2);
    keys.sort();
    for (var i = 0; i < keys.length; i++) flags[keys[i]] = true;
    var ts = Math.max(A.updatedAt, B.updatedAt);
    if (!ts && keys.length) ts = Date.now();
    return { v: 1, updatedAt: ts, flags: flags };
  }
  /* Restore/merge cloud story flags into kl_arc_v1; never clears a milestone already earned. */
  function importSave(payload) {
    var incoming = normalizeSave(payload);
    if (!incoming) return exportSave();
    var merged = mergeSave(exportSave(), incoming);
    var raw = arcData();
    for (var k in merged.flags) if (merged.flags[k]) raw[k] = true;
    raw.updatedAt = merged.updatedAt || Date.now();
    try { localStorage.setItem('kl_arc_v1', JSON.stringify(raw)); } catch (e) { }
    if (merged.flags.sloop) S.sloopBought = true;
    if (S.bottle && merged.flags.bottle) S.bottle.done = true;
    if (S.chest && merged.flags.crew) S.chest.done = true;
    return exportSave();
  }
  function store(k, v) {
    try {
      var o = arcData();
      if (v === undefined) return !!o[k];
      o[k] = v; o.updatedAt = Date.now();
      localStorage.setItem('kl_arc_v1', JSON.stringify(o));
    } catch (e) { }
    return false;
  }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }
  /* The opening sail from Golden Sands to K-11 is the calm learning run: no random
     encounters until the player reaches The Glorious Sea Dog or opens the old crew's chest. */
  function introCalm() { var a = arcData(); return !(a.seadog || a.maiden || a.crew); }
  function atSeadog(g) {
    if (!window.World || !World.islandAt || !g || g.mode !== 'sail') return false;
    var is = World.islandAt(g.sloop.x, g.sloop.y);
    if (is && is.id === 'seadog') return true;
    var nl = World.nearestLand ? World.nearestLand(g.sloop.x, g.sloop.y, 420) : null;
    if (nl) { var hit = World.islandAt(nl.x, nl.y); return !!(hit && hit.id === 'seadog'); }
    return false;
  }
  function endIntroCalm() {
    store('seadog', true);
    store('maiden', true);
    if (window.Extras) {
      var sx = Extras.S();
      if (!sx.we && (!sx.weNext || sx.weNext < Date.now() + 2 * 60000)) sx.weNext = Date.now() + 45 * 60000;
      Extras.save();
    }
  }

  var S = { bottle: null, chest: null, hold: [], kegs: 0, timer: 0, warn: 0, burned: 0, scroll: null, sloopBought: false };
  var lastPrompt = null;

  /* ---------------------------------------------------------------- opening */
  function islandNamed(re) {
    var list = (World.islands || []);
    for (var i = 0; i < list.length; i++) {
      var is = list[i], nm = String(is.name || is.label || '');
      if (re.test(nm)) return is;
    }
    return null;
  }
  /* the opening moors the sloop in open water: search out from the beach for a sailable tile */
  function waterNear(x, y) {
    for (var r = 12; r <= 700; r += 10) {
      for (var i = 0; i < 28; i++) {
        var a = i / 28 * Math.PI * 2;
        var nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (!World.blocked(nx, ny, true)) return { x: nx, y: ny };
      }
    }
    return { x: x, y: y };
  }
  /* Moor at the pier head, not somewhere out in the bay: the captain can walk the boards and
     step aboard without swimming, even on a 4x island. */
  function moorNear(is, wx, wy) {
    if (!is || !is.docks || !is.docks.length) return waterNear(wx + 70, wy + 90);
    var d = null, bd = 1e9;
    for (var i = 0; i < is.docks.length; i++) {
      var q = is.docks[i], qx = q.x + q.w / 2, qy = q.y + q.h / 2;
      var dd = Math.hypot(qx - wx, qy - wy);
      if (dd < bd) { bd = dd; d = q; }
    }
    var cx = is.parts[0].x, cy = is.parts[0].y;
    var mx = d.x + d.w / 2, my = d.y + d.h / 2;
    var ox = mx, oy = my;
    if (d.h > d.w) oy = my > cy ? d.y + d.h + 72 : d.y - 72;
    else ox = mx > cx ? d.x + d.w + 72 : d.x - 72;
    return waterNear(ox, oy, 480);
  }

  function landmarkOn(is) {
    if (!is) return null;
    var own = is.landmarks || [];
    for (var j = 0; j < own.length; j++) if (own[j] && (own[j].type === 'tavern' || own[j].type === 'tent' || own[j].type === 'keep')) return own[j];
    if (own.length) return own[0];
    var lms = World.landmarks || [];
    for (var i = 0; i < lms.length; i++) if (lms[i].island === is.id && (lms[i].type === 'tavern' || lms[i].type === 'tent')) return lms[i];
    return null;
  }
  function begin() {
    var g = G_(); if (!g || !window.World) return;
    S.sloopBought = store('sloop');
    S.kegs = 0; S.hold = []; S.timer = 0; S.warn = 0; S.burned = 0;
    var is = islandNamed(/GOLDEN SANDS/i) || islandNamed(/GILDED SANDS/i) || islandNamed(/SANDS/i);
    if (is) {
      var lm = landmarkOn(is);
      if (lm && window.World && World.findWalkable) {
        var start = is.startPoint || { x: lm.x + 30, y: lm.y + 46 };
        var wk = World.findWalkable(start.x, start.y, 180);
        if (wk && wk.x) {
          var sp = moorNear(is, wk.x, wk.y);
          g.sloop.x = (is.sx || sp.x); g.sloop.y = (is.sy || sp.y);
          g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
          /* the diorama opening owns the beach; the sloop stays moored below */
          S.bottle = { x: wk.x + 22, y: wk.y + 30, done: store('bottle') };
          S.chest = null;
        }
      }
    }
    if (!S.bottle) { S.bottle = { x: g.sloop.x + 22, y: g.sloop.y + 30, done: store('bottle') }; }
    g.mode = 'sail';
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y; g.camLock = null;
    var sd = islandNamed(/SEA DOG|K-11|SPIRE/i);
    if (sd) {
      var sl = landmarkOn(sd);
      if (sl) S.chest = { x: sl.x - 44, y: sl.y + 28, done: store('crew') };
    }
    /* the starter pouch: enough for a sloop and a drink */
    if (window.Crew && Crew.S) { Crew.S.personal = Math.max(Crew.S.personal | 0, 2500); Crew.save(); }
  }

  /* ---------------------------------------------------------------- world props */
  function drawWorld(ctx, t) {
    var g = G_(); if (!g) return;
    if (S.bottle && !S.bottle.done && near(S.bottle, 120)) bottle(ctx, S.bottle, t);
    if (S.chest && !S.chest.done && near(S.chest, 150)) chest(ctx, S.chest, t);
  }
  function near(p, r) {
    var g = G_(); if (!g || !g.sloop) return false;
    return Math.abs(p.x - g.sloop.x) < r && Math.abs(p.y - g.sloop.y) < r;
  }
  function bottle(ctx, b, t) {
    ctx.fillStyle = 'rgba(10,20,27,.34)'; ctx.fillRect(Math.round(b.x - 4), Math.round(b.y + 4), 12, 2);
    R(ctx, BK, b.x - 1, b.y - 2, 12, 7);
    R(ctx, '#2f6a4a', b.x, b.y - 1, 9, 5);
    R(ctx, '#4f9a6a', b.x + 1, b.y - 1, 7, 1);
    P(ctx, '#e8f4d8', b.x + 2, b.y + 1); P(ctx, '#fffbe0', b.x + 7, b.y);
    R(ctx, '#8a5a30', b.x + 9, b.y + 1, 3, 3);
    ctx.fillStyle = 'rgba(255,246,200,' + (0.30 + 0.28 * Math.sin(t * 3)).toFixed(2) + ')';
    ctx.fillRect(Math.round(b.x + 3), Math.round(b.y - 4), 2, 2);
    dith(ctx, 'rgba(60,44,26,.34)', b.x - 5, b.y + 5, 16, 3, 0);
  }
  function chest(ctx, c, t) {
    ctx.fillStyle = 'rgba(10,20,27,.36)'; ctx.fillRect(Math.round(c.x - 2), Math.round(c.y + 26), 26, 3);
    R(ctx, BK, c.x - 1, c.y - 1, 24, 22);
    R(ctx, '#5a3a1c', c.x, c.y, 22, 20);
    R(ctx, '#7a5028', c.x, c.y, 22, 3);
    R(ctx, '#8a5a30', c.x + 1, c.y + 4, 20, 1);
    for (var i = 0; i < 4; i++) R(ctx, '#3a2416', c.x + 2 + i * 5, c.y + 6, 1, 14);
    R(ctx, GOLD[1], c.x, c.y + 8, 22, 2); R(ctx, GOLD[2], c.x, c.y + 9, 22, 1);
    R(ctx, GOLD[2], c.x + 9, c.y + 7, 4, 4); P(ctx, BK, c.x + 10, c.y + 8);
    /* the old crew's journal leaning on the lid */
    R(ctx, BK, c.x + 24, c.y + 8, 9, 12); R(ctx, PARCH[2], c.x + 25, c.y + 9, 7, 10);
    R(ctx, PARCH[1], c.x + 25, c.y + 9, 7, 1); P(ctx, '#6a5a3a', c.x + 27, c.y + 12); P(ctx, '#6a5a3a', c.x + 27, c.y + 14);
    ctx.fillStyle = 'rgba(255,209,102,' + (0.20 + 0.2 * Math.sin(t * 2.6)).toFixed(2) + ')';
    ctx.fillRect(Math.round(c.x + 5), Math.round(c.y + 15), 3, 2);
  }

  /* ---------------------------------------------------------------- prompt + keys */
  function prompt() {
    var g = G_(); if (!g) return null;
    if (S.bottle && !S.bottle.done && near(S.bottle, 26)) return { t: '[A] THE BOTTLE IN THE SAND', fn: openBottle };
    if (S.chest && !S.chest.done && near(S.chest, 30)) return { t: "[A] THE OLD CREW'S BELONGINGS", fn: openCrew };
    return null;
  }

  function openBottle() {
    S.scroll = 'bottle'; S.bottle.done = true; store('bottle', true);
    var g = G_(); if (g) g.state = 'arcscroll';
    sfx('map');
  }
  function openCrew() {
    S.scroll = 'crew'; S.chest.done = true; store('crew', true); endIntroCalm();
    var g = G_(); if (g) g.state = 'arcscroll';
    /* the starter X map: pinned under the chest lid, straight onto the chart */
    if (g && window.Game && Game.randomMap && !store('xmap')) {
      var m = Game.randomMap();
      if (m) {
        g.maps.push(m);
        store('xmap', true);
        toast('STARTER X MAP ADDED TO YOUR CHART', 'gold');
        try { if (window.Crew) Crew.logLine('THE OLD CREW LEFT A STARTER X MAP FOR ' + m.islandName + ' ' + m.label + '. IT IS ON YOUR CHART.'); } catch (e) { }
        if (window.Game && Game.save) Game.save();
      }
    }
    sfx('chest');
  }
  function close() {
    var g = G_(); if (!g) return;
    g.state = 'play'; S.scroll = null;
    if (window.Game && Game.save) Game.save();
  }

  var BOTTLE = [
    'FIND OUR CAMP AT SEA DOGS.',
    "WE'VE GONE TO MELT THE GOLD HOARDER.",
    'THE SEAS ARE YOURS NOW.',
    '',
    '-- MISTER McFLY XXVI'
  ];
  var CREW = [
    'THE FIRE IS STILL WARM. THE CREW LEFT IN A HURRY.',
    'AN OLD CHART IS PINNED UNDER THE CHEST LID:',
    'AN X MARKS A SHALLOW OFF THE WEST SHORE.',
    '',
    'THE HIDEOUT LEDGER IS IN THE TAVERN.',
    'RESTORE THE CAMP AND THE CREW WILL COME BACK.'
  ];
  function drawScroll(ctx, t) {
    var hot = [];
    ctx.fillStyle = 'rgba(6,10,14,.62)'; ctx.fillRect(0, 0, W, H);
    R(ctx, BK, 48, 56, 384, 208);
    R(ctx, PARCH[1], 50, 58, 380, 204);
    R(ctx, PARCH[2], 50, 58, 380, 196);
    dith(ctx, PARCH[3], 52, 60, 376, 190, 0);
    R(ctx, PARCH[1], 50, 236, 380, 12);
    for (var d = 0; d < 9; d++) { P(ctx, '#8a7448', 58 + d * 40, 242); P(ctx, '#8a7448', 74 + d * 40, 242); }
    var lines = S.scroll === 'crew' ? CREW : BOTTLE;
    Art.text(ctx, S.scroll === 'crew' ? "THE OLD CREW'S JOURNAL" : 'A MESSAGE IN A BOTTLE', 240, 74, { color: 'ink', align: 'center', shadow: null });
    R(ctx, '#8a7448', 150, 86, 180, 1);
    for (var i = 0; i < lines.length; i++) {
      Art.text(ctx, lines[i], 240, 104 + i * 16, { color: i === lines.length - 1 ? 'brown' : 'ink', align: 'center', shadow: null });
    }
    var blink = Math.sin(t * 4) > -0.4;
    Art.panel(ctx, 176, 274, 128, 18, 'dark');
    Art.text(ctx, '[A] ROLL IT UP', 240, 279, { color: blink ? 'gold' : 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: H, fn: close, act: 'arcclose' });
    return hot;
  }

  /* ---------------------------------------------------------------- trimmed sails */
  function sailName(n) { return ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL', 'TRIMMED SAILS'][n] || 'SAILS'; }

  function catchFish() {
    var g = G_(); if (!g) return null;
    if (!window.Fishing || !Fishing.SPECIES) return null;
    var reg = window.World ? World.regionAt(g.sloop.x, g.sloop.y) : 'shore';
    var pool = Fishing.SPECIES.filter(function (s) { return s.region === reg || s.region === 'all'; });
    if (!pool.length) pool = Fishing.SPECIES;
    var s = pool[Math.floor(Math.random() * pool.length)];
    S.hold.push({ name: s.name, val: s.base, t: Date.now() });
    if (S.hold.length > 12) S.hold.shift();
    toast('CAUGHT: ' + s.name + '!', 'teal');
    sfx('chest');
    return s;
  }

  function tick(dt) {
    var g = G_(); if (!g) return;
    if (g.state !== 'play') return;
    /* passive fishing while trimmed */
    if (g.mode === 'sail' && g.sloop.sail === 3 && (g.sloop.speed | 0) > 8) {
      S.timer += dt;
      var wait = 20 + (Math.random() * 10);
      if (S.timer > wait) { S.timer = 0; catchFish(); }
    } else S.timer = Math.min(S.timer, 10);
    /* storm ignition risk while carrying kegs */
    if (S.kegs > 0 && g.mode === 'sail' && (g.sloop.speed | 0) > 20) {
      var w = g.atmoW || [];
      var stormy = (w[0] || 0) > 0.5;
      if (stormy && !S.warn && Math.random() < dt * 0.06) { S.warn = 2.2; toast('THE KEGS ARE SIZZLING IN THE MAST!', 'red'); }
      if (S.warn > 0) {
        S.warn -= dt;
        if (S.warn <= 0) {
          S.kegs = 0; g.shake = 14; S.burned = 20;
          g.sloop.sail = 1;
          toast('LIGHTNING HIT THE CROW\'S NEST — THE KEGS BLEW!', 'red');
          sfx('boom');
          if (window.Crew && Crew.S && Crew.S.voyage) Crew.S.voyage.hull = Math.max(1, (Crew.S.voyage.hull | 0) - 40);
        }
      }
    }
    if (S.burned > 0) S.burned -= dt;
    if (introCalm() && atSeadog(g)) endIntroCalm();
    maidenCheck(g);
    /* prompt for the bottle, the chest, and kegs at a fort */
    var p = prompt(), lab = p ? p.t : null;
    if (!lab && g.mode === 'sail' && fortNear()) lab = S.kegs >= 3 ? "[K] CROW'S NEST FULL (3/3)" : '[K] KEG UP (' + S.kegs + '/3)';
    if (lab) g.prompt = lab;
    else if (g.prompt === lastPrompt) g.prompt = null;
    lastPrompt = lab;
  }

  /* [A] on the bottle, [K] to keg up */
  function onKey(code) {
    var g = G_(); if (!g) return false;
    if (g.state === 'arcscroll' && (code === 'KeyZ' || code === 'Space' || code === 'KeyX' || code === 'Escape')) { close(); return true; }
    if (g.state !== 'play') return false;
    if ((code === 'KeyZ' || code === 'Space') && prompt()) { prompt().fn(); return true; }
    if (code === 'KeyK') {
      if (window.Battle && Battle.isOpen && Battle.isOpen() && Battle.kegBlast && Battle.kegBlast()) return true;
      if (kegUp()) return true;
    }
    return false;
  }

  /* ---------------------------------------------------------------- kegs */
  function fortNear() {
    var g = G_(); if (!g || !window.World) return null;
    var list = World.islands || [];
    for (var i = 0; i < list.length; i++) {
      var is = list[i];
      if (is.kind !== 'fort') continue;
      var own = is.landmarks || [], best = 1e9;
      for (var j = 0; j < own.length; j++) {
        if (!own[j]) continue;
        var d = Math.hypot(own[j].x - g.sloop.x, own[j].y - g.sloop.y);
        if (d < best) best = d;
      }
      if (best < 300) return is;
    }
    return null;
  }
  function kegUp() {
    var g = G_(); if (!g) return false;
    if (g.mode !== 'sail') return false;
    if (!fortNear()) { toast('MOOR AT A SEA FORT TO HAUL KEGS', 'grey'); return false; }
    if (S.kegs >= 3) { toast('THE CROW\'S NEST IS FULL: 3 KEGS', 'gold'); return false; }
    S.kegs++;
    toast('KEG HOISTED TO THE CROW\'S NEST (' + S.kegs + '/3)', 'gold');
    sfx('ui');
    return true;
  }
  function kegs() { return S.kegs; }
  function takeKeg() { if (S.kegs <= 0) return false; S.kegs--; return true; }
  function hold() { return S.hold; }
  function buySloop() {
    var g = G_(); if (!g) return false;
    if (S.sloopBought) { toast('YOUR SLOOP IS ALREADY AT THE PIER', 'grey'); return false; }
    if (window.Crew && Crew.S && (Crew.S.personal | 0) < 2000) { toast('THE POUCH IS SHORT: 2,000 G', 'red'); return false; }
    if (window.Crew && Crew.S) { Crew.S.personal -= 2000; Crew.save(); }
    S.sloopBought = true; store('sloop', true);
    /* the opening cast-off is live and owns the helm: no stale prompt toast there */
    if (!(window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState())) {
      toast('SLOOP BOUGHT. SET SAIL WITH [A] AT THE HELM', 'gold');
    }
    return true;
  }
  function sloopBought() { return S.sloopBought; }
  /* a New Voyage replays the beach opening: clear the one-shot bottle and sloop flags */
  function resetOpening() {
    S.sloopBought = false; S.bottle = null;
    try {
      var o = JSON.parse(localStorage.getItem('kl_arc_v1') || '{}');
      o.sloop = false; o.bottle = false; o.seadog = false; o.maiden = false; o.crew = false;
      o.updatedAt = Date.now();
      localStorage.setItem('kl_arc_v1', JSON.stringify(o));
    } catch (e) { }
  }

  /* ---- first-visit keeper tips ---- */
  var TIPS = {
    shipwright: 'I FIT HULLS AND SAILS. BUY THE NEXT CLASS AND YOUR SLOOP TAKES MORE PUNISHMENT.',
    merrick: 'I BUY FISH BY THE POUND. LAND THEM AT A SEAPOST AND I PAY IN GOLD.',
    hoarder: 'I TRADE TREASURE MAPS. DIG WHERE THE X SITS AND CARRY IT BACK TO ME.',
    hunter: 'I BUY SKELETON HEADS. BOUNTIES PAY BETTER WHEN THE ORDER IS ANGRY.',
    souls: 'THE ORDER BUYS BONES AND CURSED RELICS. CLEAR A BOUNTY AND I WRITE YOUR NAME DOWN.',
    merchant: 'CARGO CONTRACTS PAY ON DELIVERY. KEEP IT DRY AND KEEP IT ON TIME.',
    tailor: 'OUTFITS AND LIVERY. DRESS THE CAPTAIN FIRST, THEN PAINT THE SAILS.',
    outfitter: 'TOOLS, INSTRUMENTS AND A SHARPER SPYGLASS. CHECK THE RACK BEFORE YOU SAIL.',
    weaponsmith: 'EDGES AND POWDER. A CUTLASS THAT BITES IS WORTH THE GOLD.',
    tavern: 'ALE, RUMOURS AND A DRY BED. REST HERE AND THE VOYAGE SAVES.',
    seadog: 'THIS CAMP IS YOURS NOW. RESTORE IT AND THE CREW COMES BACK.'
  };
  function tipLine(key) {
    var k = String(key || '').toLowerCase();
    var line = TIPS[k];
    if (!line || store('tip_' + k)) return null;
    store('tip_' + k, true);
    return line;
  }

  /* ---- maiden voyage: one beginner skiff on the first sail from Golden Sands ---- */
  var maidenFrom = null;
  function maidenCheck(g) {
    if (!g || !sloopBought() || store('maiden') || introCalm()) return;
    if (g.mode !== 'sail' || (g.sloop.speed | 0) < 20) return;
    var v = window.Crew && Crew.voyage ? Crew.voyage() : null;
    if (!v || v.status !== 'sailing' || v.encounter) return;
    if (!maidenFrom) maidenFrom = { x: g.sloop.x, y: g.sloop.y };
    if (Math.hypot(g.sloop.x - maidenFrom.x, g.sloop.y - maidenFrom.y) < 520) return;
    store('maiden', true);
    v.encounter = { at: Date.now() + 1200, type: 'skelly_sloop', cleared: false, maiden: true };
    toast('A ROVING MARAUDER SKIFF! AIM WITH THE CANNONS, TRIM YOUR SAILS, PATCH THE HULL', 'red');
  }

  /* ---------------------------------------------------------------- deck overlay */
  function deck(ctx, G) {
    var g = G_() || G; if (!g) return;
    var t = g.time || 0;
    /* crow's nest: up the mast, above the yard */
    var nx = 240, ny = 96;
    R(ctx, BK, nx - 13, ny - 2, 26, 8);
    R(ctx, '#5a3a1c', nx - 12, ny - 1, 24, 6);
    R(ctx, '#7a5028', nx - 12, ny - 1, 24, 1);
    for (var i = 0; i < 6; i++) R(ctx, '#3a2416', nx - 11 + i * 4, ny + 1, 1, 4);
    for (var k = 0; k < S.kegs; k++) {
      var kx = nx - 10 + k * 8, ky = ny - 8;
      R(ctx, BK, kx - 1, ky - 1, 8, 10);
      R(ctx, RED[1], kx, ky, 6, 8);
      R(ctx, RED[2], kx, ky, 6, 1);
      R(ctx, IRON[1], kx, ky + 2, 6, 1); R(ctx, IRON[1], kx, ky + 5, 6, 1);
      P(ctx, IRON[2], kx + 1, ky + 3); P(ctx, IRON[2], kx + 4, ky + 6);
    }
    /* trailing fishing line when trimmed */
    if (g.sloop && g.sloop.sail === 3) {
      var rx = 300, ry = 268;
      R(ctx, '#3a2416', rx, ry - 14, 1, 15);
      R(ctx, '#8a5a30', rx - 2, ry - 15, 5, 2);
      R(ctx, BK, rx - 5, ry - 12, 4, 3); R(ctx, IRON[1], rx - 4, ry - 11, 2, 1);
      var wob = Math.round(Math.sin(t * 3) * 2);
      for (var l = 0; l < 10; l++) P(ctx, 'rgba(226,244,248,.75)', rx + 1 + l * 2, ry - 20 - Math.round(Math.sin(t * 2 + l * 0.4) * 1.2) + l);
      var bx = rx + 21, by = ry - 25 + wob;
      dith(ctx, 'rgba(202,240,248,.35)', bx - 4, by - 2, 9, 5, 0);
      R(ctx, BK, bx - 1, by - 1, 4, 4); R(ctx, '#e8f4d8', bx, by, 2, 2); P(ctx, '#ffffff', bx, by);
      if (Math.sin(t * 1.3) > 0.6) { P(ctx, '#caf0f8', bx + 6, by + 2); P(ctx, '#9fd8e6', bx + 8, by + 1); }
    }
  }

  /* ---------------------------------------------------------------- install */
  function install() {
    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (onKey(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    var realBegin = begin;
    /* new games call this from game.js */
    window.Arc = {
      begin: realBegin, tick: tick, drawWorld: drawWorld, drawScroll: drawScroll, prompt: prompt,
      close: close, sailName: sailName, kegUp: kegUp, kegs: kegs, hold: hold, buySloop: buySloop,
      sloopBought: sloopBought, resetOpening: resetOpening, introCalm: introCalm, atSeadog: atSeadog, note: function () { return BOTTLE.slice(); },
      exportSave: exportSave, importSave: importSave, mergeSave: mergeSave,
      deck: deck, catchFish: catchFish, fortNear: fortNear, takeKeg: takeKeg,
      tipLine: tipLine,
      bottlePos: function () { return S.bottle; },
      state: function () { return S; }
    };
  }
  install();
})();
