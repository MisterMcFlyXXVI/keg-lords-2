/* Keg Lords — free-roam island life: foraging, wildlife hunting, and the 25-entry Field Journal
   (castaway journals, lantern-lit cave murals, cairns and playful easter eggs). Every island can be explored any time. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, rnd = U.rnd, ri = U.ri, wrapLines = U.wrapLines;
  var W = 480, H = 320, REGROW = 30 * 60000, RESPAWN = 20 * 60000;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  function now() { return Date.now(); }
  function night() { var h = new Date().getHours(); return h >= 19 || h < 6; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }
  function onIsle(g) { return g.mode === 'foot' ? World.islandAt(g.player.x, g.player.y) : null; }

  /* ------------------------------------------------------------ flora and fauna data */
  var FLORA = {
    banana: { name: 'BANANAS', val: 18, prov: 'hearty', col: '#ffd166' },
    coconut: { name: 'COCONUTS', val: 20, prov: 'hearty', col: '#8a5a30' },
    mango: { name: 'MANGOES', val: 24, prov: 'hearty', col: '#f08a1c' },
    pomegranate: { name: 'POMEGRANATES', val: 28, prov: 'reef', col: '#b3202e' },
    ember: { name: 'EMBER-PINEAPPLE', val: 40, prov: 'fire', col: '#ff7a1a' },
    mushroom: { name: 'STARLIGHT MUSHROOM', val: 90, prov: 'tempest', col: '#9ffcff', night: true }
  };
  var BY_REGION = { shore: ['banana', 'coconut', 'mango'], ancient: ['mango', 'pomegranate', 'coconut'], wilds: ['pomegranate', 'banana', 'coconut'], roar: ['ember', 'coconut'], sea: ['coconut', 'banana'] };
  var BEAST = {
    boar: { name: 'WILD BOAR', hp: 3, sp: 34, item: 'WILD BOAR HAUNCH', val: 70, prov: 'reef', xp: 'souls' },
    fowl: { name: 'PLUMED FOWL', hp: 1, sp: 46, item: 'PLUMED FOWL LEG', val: 40, prov: 'hearty', xp: 'souls' },
    viper: { name: 'SAND VIPER', hp: 2, sp: 30, item: 'SAND VIPER FILLET', val: 60, prov: 'fire', xp: 'souls' },
    crab: { name: 'ARMORED CRAB', hp: 3, sp: 22, item: 'ARMORED CRAB CLAW', val: 55, prov: 'reef', xp: 'souls' }
  };
  var BEAST_BY = { shore: ['crab', 'fowl', 'viper'], ancient: ['boar', 'fowl', 'crab'], wilds: ['boar', 'boar', 'crab', 'fowl'], roar: ['viper', 'crab', 'viper'], sea: ['crab', 'fowl'] };

  /* ------------------------------------------------------------ sprites (flat rects, 4-tone, dark outline) */
  var D = '#14100c';
  function plant(ctx, kind, x, y, t, ripe) {
    R(ctx, x - 6, y - 1, 13, 3, 'rgba(0,0,0,.25)');
    if (kind === 'mushroom') {
      var g = Math.sin(t * 3) > 0 ? '#caffff' : '#9ffcff'; [[-4, 0, 4], [1, -2, 5], [5, 1, 3]].forEach(function (m) { R(ctx, x + m[0] - 1, y + m[1] - 4, 3, 5, '#3a4a58'); R(ctx, x + m[0] - m[2], y + m[1] - 8, m[2] * 2 + 1, 4, D); R(ctx, x + m[0] - m[2] + 1, y + m[1] - 7, m[2] * 2 - 1, 3, ripe ? g : '#3a5a6a'); });
      if (ripe) for (var i = 0; i < 4; i++) R(ctx, x - 8 + i * 5, y - 14 - ((t * 8 + i * 5) % 8), 1, 1, '#caffff');
      return;
    }
    if (kind === 'ember') { for (var s = 0; s < 5; s++) R(ctx, x - 9 + s * 4, y - 12 - (s % 2) * 3, 2, 9, '#2b6b3a'); R(ctx, x - 5, y - 10, 10, 10, D); R(ctx, x - 4, y - 9, 8, 8, ripe ? '#e85d04' : '#6a3a1a'); R(ctx, x - 4, y - 9, 3, 8, ripe ? '#ff9a3a' : '#7a4a22'); R(ctx, x - 1, y - 6, 2, 2, ripe ? '#ffd166' : '#5a3a1a'); R(ctx, x - 3, y - 14, 6, 4, '#2b6b3a'); return; }
    var trunk = kind === 'pomegranate' ? 0 : 1;
    if (trunk) { R(ctx, x - 1, y - 18, 3, 18, '#4a2f1b'); R(ctx, x - 1, y - 18, 1, 18, '#7a5028'); }
    var c1 = '#1f6b3a', c2 = '#2f8f4e', c3 = '#5cc06a', top = kind === 'pomegranate' ? y - 14 : y - 26;
    R(ctx, x - 13, top + 4, 27, 9, D); R(ctx, x - 12, top + 5, 25, 7, c1); R(ctx, x - 9, top, 19, 6, D); R(ctx, x - 8, top + 1, 17, 5, c2); R(ctx, x - 7, top + 1, 8, 2, c3);
    if (ripe) { var f = FLORA[kind].col; [[-8, 8], [0, 10], [7, 7], [-3, 4]].forEach(function (o) { R(ctx, x + o[0], top + o[1], 3, 3, D); R(ctx, x + o[0], top + o[1], 2, 2, f); }); }
    if (kind === 'banana' && ripe) { R(ctx, x + 2, top + 12, 2, 5, '#ffd166'); R(ctx, x + 4, top + 12, 2, 4, '#f4b942'); }
  }
  function beast(ctx, b, t) {
    var x = Math.round(b.x), y = Math.round(b.y), f = b.dir < 0 ? -1 : 1, leg = Math.floor(t * 8 + b.ph) & 1, k = b.k;
    function rx(ox, w) { return f > 0 ? x + ox : x - ox - w + 1; }
    R(ctx, x - 7, y - 1, 15, 3, 'rgba(0,0,0,.25)');
    if (k === 'boar') {
      R(ctx, rx(-8, 17), y - 11, 17, 9, D); R(ctx, rx(-7, 15), y - 10, 15, 7, '#6b4a30'); R(ctx, rx(-7, 15), y - 10, 15, 2, '#8a6a48'); R(ctx, rx(-6, 11), y - 12, 9, 2, '#3a2418');
      R(ctx, rx(6, 6), y - 10, 6, 6, D); R(ctx, rx(7, 5), y - 9, 5, 4, '#7a5a3a'); R(ctx, rx(10, 3), y - 5, 3, 1, '#f4ecd8'); R(ctx, rx(9, 1), y - 8, 1, 1, '#14100c');
      R(ctx, rx(-6, 3), y - 3, 3, 3 + leg, D); R(ctx, rx(3, 3), y - 3, 3, 3 + (1 - leg), D);
      if (b.tele > 0 && Math.floor(t * 12) % 2) R(ctx, x - 2, y - 20, 3, 6, '#ff3a1a');
    } else if (k === 'fowl') {
      R(ctx, rx(-5, 11), y - 12, 11, 8, D); R(ctx, rx(-4, 9), y - 11, 9, 6, '#1f9aa8'); R(ctx, rx(-4, 5), y - 11, 5, 3, '#5cd6e0'); R(ctx, rx(-8, 5), y - 16, 4, 8, '#e85d04'); R(ctx, rx(-9, 3), y - 18, 3, 5, '#ffd166');
      R(ctx, rx(3, 4), y - 15, 4, 5, D); R(ctx, rx(4, 3), y - 14, 3, 3, '#e04a4a'); R(ctx, rx(7, 2), y - 13, 2, 1, '#f9c74f'); R(ctx, rx(-2, 1), y - 4, 1, 3 + leg, D); R(ctx, rx(1, 1), y - 4, 1, 3 + (1 - leg), D);
    } else if (k === 'viper') {
      var up = b.charmed ? 8 + Math.round(Math.sin(t * 3) * 2) : 0;
      for (var i = 0; i < 8; i++) { var sy = y - 3 + Math.round(Math.sin(t * 5 + i * 0.9) * 1.5); R(ctx, rx(-9 + i * 2, 3), sy - 1, 3, 4, D); R(ctx, rx(-9 + i * 2, 3) + 0, sy, 3, 2, i & 1 ? '#c9a24a' : '#8a6a2c'); }
      R(ctx, rx(7, 4), y - 5 - up, 4, 4 + up, D); R(ctx, rx(8, 2), y - 4 - up, 2, 3 + up, '#c9a24a'); R(ctx, rx(10, 2), y - 4 - up, 1, 1, '#e04a4a'); if (Math.floor(t * 4) & 1) R(ctx, rx(11, 3), y - 3 - up, 3, 1, '#e04a4a');
      if (b.charmed) for (var n = 0; n < 3; n++) R(ctx, x - 6 + n * 5, y - 20 - ((t * 10 + n * 4) % 8), 2, 3, '#caf0f8');
    } else {
      R(ctx, x - 7, y - 8, 15, 7, D); R(ctx, x - 6, y - 7, 13, 5, '#5a7388'); R(ctx, x - 6, y - 7, 13, 2, '#8aa6bc'); R(ctx, x - 2, y - 7, 1, 5, '#3a5266'); R(ctx, x + 2, y - 7, 1, 5, '#3a5266');
      R(ctx, x - 9, y - 10, 4, 4, D); R(ctx, x - 8, y - 9, 2, 2, '#c24a4a'); R(ctx, x + 6, y - 10, 4, 4, D); R(ctx, x + 7, y - 9, 2, 2, '#c24a4a'); R(ctx, x - 4, y - 10, 1, 3, D); R(ctx, x + 3, y - 10, 1, 3, D);
      for (var l = 0; l < 3; l++) { R(ctx, x - 6 + l * 5, y - 2, 1, 2 + leg, D); }
    }
    if (b.hit > 0) { R(ctx, x - 3, y - 22, 7, 5, '#fff3b0'); }
  }

  /* ------------------------------------------------------------ the 25 discoveries */
  var STORIES = [
    { title: 'LOG OF THE GRIM SALLY', pages: [
      'DAY 3. THE GRIM SALLY RIDES LOW WITH SALVAGED KEGS. THE CREW SINGS. I DO NOT TRUST A SONG THIS CHEERFUL.',
      'DAY 19. A CHART IN A BOTTLE SHOWS A CAVE WHERE THE WALLS WEEP LIGHT. MIDGE SAYS LIGHT IS NOT WET. MIDGE IS WRONG.',
      'DAY 31. WE RAISED A LANTERN BEFORE THE WALL AND THE SERPENT TURNED ITS HEAD. SOME MEN RAN. I STAYED AND COUNTED STARS.',
      'DAY 40. THE CACHE LIES BEHIND THE SERPENT EYE. THE TIDE TAKES THE LAST PAGE. IF YE READ THIS, DIG SOUTH OF THE RIBS.'] },
    { title: "THE TIDEWARDEN'S LETTERS", pages: [
      'TO WHOEVER KEEPS THE LIGHT AFTER ME: THE FLAME MUST NEVER GUTTER. THE FOUNDERS ASKED ONE THING OF US, AND IT WAS THIS.',
      'THE GRUMBLING KEG IN THE SHRINE IS NOT FOR DRINKING. IT IS FOR REMEMBERING. TOAST IT ONCE A YEAR AND KEEP THE CANDLES LIT.',
      'A SPECTRAL CAPTAIN SAILED PAST AT MIDNIGHT, TANKARD RAISED. HE CALLED OUT THAT GLORY OUTLASTS GOLD. THEN HE WAS MIST.',
      'MY LAST COIN IS BURIED BENEATH THE CAIRN. TAKE IT. RAISE A LANTERN. THE SEA REMEMBERS THOSE WHO ASK POLITELY.'] }
  ];
  var MURALS = ['THE DROWNED SERPENT', 'THE LONG WAKE', 'THE KEG STARS', 'THE ANCHOR LIGHTS', 'THE GHOST WHALE', 'THE BRASS GULL'];
  var EGGS = [
    { key: 'chess', title: 'THE ETERNAL GAME', text: 'TWO SKELETONS, ONE CLIFF, ONE CHESSBOARD. THE WHITE KING HAS NOT MOVED IN THREE CENTURIES. NEITHER HAS THE BLACK ONE. THEY ARE BOTH VERY POLITE ABOUT IT.' },
    { key: 'crab', title: 'THE TRICORN CRAB', text: 'A CRAB IN A TINY TRICORN TIPS ITS HAT TO YOU AND SCUTTLES OFF, CAPTAIN OF NOTHING AND PROUD OF IT.' },
    { key: 'banjo', title: 'FIREFLY BANJO', text: 'THE BANJO BY THE CAMPFIRE IS IN TUNE. WHEN YE PLAY, THE FIREFLIES COME OUT TO DANCE.' },
    { key: 'shrine', title: "FOUNDERS' BARREL SHRINE", text: 'A SMALL SHRINE, FOUR CANDLES AND ONE ANCIENT KEG. THE PLAQUE READS: FOR THOSE WHO SAILED BEFORE US.' },
    { key: 'turtle', title: 'THE SLEEPING ISLET', text: 'THE ISLET BREATHES. IT IS A TURTLE THE SIZE OF A CHAPEL, SLEEPING IN THE SUN. YE PAT ITS SHELL AND IT SIGHS.' },
    { key: 'bottletree', title: 'THE BOTTLE TREE', text: 'A PALM HUNG WITH A HUNDRED BOTTLES. PUT YER EAR TO ONE AND THE SEA WHISPERS: KEEP SAILING.' }
  ];
  var DEFS = [];
  STORIES.forEach(function (st, s) { st.pages.forEach(function (p, i) { DEFS.push({ id: 'j' + s + i, type: 'journal', title: st.title + ' ' + (i + 1) + '/4', text: p }); }); });
  MURALS.forEach(function (m, i) { DEFS.push({ id: 'm' + i, type: 'mural', title: 'MURAL: ' + m, serp: i % 2 === 0 }); });
  EGGS.forEach(function (e, i) { DEFS.push({ id: 'e' + i, type: 'egg', key: e.key, title: e.title, text: e.text }); });
  for (var ci = 0; ci < 5; ci++) DEFS.push({ id: 'c' + ci, type: 'cairn', title: 'STONE CAIRN ' + (ci + 1) });
  var PLACED = null;
  function place() {
    if (PLACED) return PLACED;
    if (!window.World || !World.islands || !World.islands.length) return null;
    var pool = World.islands.filter(function (i) { return !i.decor && i.parts && i.parts[0] && i.id !== 'seadog' && i.kind !== 'seaport'; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    var used = {}; PLACED = [];
    DEFS.forEach(function (d, n) {
      var k = (n * 7 + 3) % pool.length; while (used[k]) k = (k + 1) % pool.length; used[k] = 1;
      var is = pool[k], rng = mulberry(hash(d.id)), p = spotOn(is, rng);
      PLACED.push({ d: d, isl: is, x: p.x, y: p.y, litT: 0, hit: 0 });
    });
    return PLACED;
  }
  function spotOn(is, rng, notNear) {
    for (var i = 0; i < 30; i++) {
      var p = is.parts[Math.floor(rng() * is.parts.length)], x = p.x + (rng() * 2 - 1) * 110, y = p.y + (rng() * 2 - 1) * 80, w = World.findWalkable(x, y, 70), h = World.islandAt(w.x, w.y);
      if (h && h.id === is.id && World.surf(w.x, w.y) !== 'water' && !World.blocked(w.x, w.y)) return { x: Math.round(w.x), y: Math.round(w.y) };
    }
    var f = World.findWalkable(is.parts[0].x, is.parts[0].y, 90); return { x: Math.round(f.x), y: Math.round(f.y) };
  }
  function found(id) { return !!S().field.found[id]; }
  function count() { var n = 0; DEFS.forEach(function (d) { if (found(d.id)) n++; }); return n; }
  function discover(d) {
    if (found(d.id)) return false;
    S().field.found[d.id] = now(); Extras.stat('journal', 1); Extras.guildXp('merchant', 120);
    toast('FIELD JOURNAL ' + count() + '/25: ' + d.title.slice(0, 26), 'gold'); sfx('chest'); Extras.save(); return true;
  }

  /* ------------------------------------------------------------ per-island population */
  var POP = {};
  function pop(is) {
    if (POP[is.id]) return POP[is.id];
    var rng = mulberry(hash('pop' + is.id)), fl = [], bs = [], list = BY_REGION[is.region] || BY_REGION.sea, bl = BEAST_BY[is.region] || BEAST_BY.sea;
    var nf = is.kind === 'large' || is.kind === 'fort' ? 12 : 7, nb = is.kind === 'large' || is.kind === 'fort' ? 5 : 3;
    for (var i = 0; i < nf; i++) { var p = spotOn(is, rng), kind = rng() < 0.22 ? 'mushroom' : list[Math.floor(rng() * list.length)]; fl.push({ key: is.id + ':f' + i, k: kind, x: p.x, y: p.y }); }
    for (var j = 0; j < nb; j++) { var q = spotOn(is, rng), k = bl[Math.floor(rng() * bl.length)]; bs.push({ key: is.id + ':b' + j, k: k, hx: q.x, hy: q.y, x: q.x, y: q.y, tx: q.x, ty: q.y, dir: 1, ph: rng() * 6, hp: BEAST[k].hp, hit: 0, tele: 0, wait: 0, stun: 0, charmed: 0, dead: false }); }
    return (POP[is.id] = { fl: fl, bs: bs });
  }
  function takenFresh(key, span) { var ts = S().field.taken[key]; return !ts || now() - ts > span; }
  function ripe(f) { return takenFresh(f.key, REGROW) && (!FLORA[f.k].night || night()); }

  /* ------------------------------------------------------------ actions */
  function addFood(kind, name, id, val, prov) { if (Extras.addItem({ kind: kind, id: id, name: name, val: val, prov: prov, cook: 0 })) { sfx('pickup'); return true; } return false; }
  function pick(f) {
    var F = FLORA[f.k]; if (!addFood('fruit', F.name, f.k, F.val + ri(0, 6), F.prov)) return;
    S().field.taken[f.key] = now(); Extras.stat('forage', 1); Extras.guildXp('merchant', 30);
    if (!S().field.firsts[f.k]) { S().field.firsts[f.k] = 1; toast('FIRST ' + F.name + ' FOUND', 'teal'); }
    toast('+1 ' + F.name, 'green'); Extras.save();
  }
  function swing(b) {
    var g = G(), B = BEAST[b.k]; sfx('sword');
    if (b.k === 'viper' && !b.charmed && Math.random() < 0.35) { bite(b); return; }
    b.hp--; b.hit = 0.25; b.stun = 0.5; b.dir = g.player.x < b.x ? 1 : -1; b.x += (b.x - g.player.x) * 0.25;
    if (b.hp <= 0) {
      b.dead = true; S().field.taken[b.key] = now(); Extras.stat('hunt', 1); Extras.guildXp(B.xp, 45);
      addFood('meat', B.item, b.k, B.val + ri(0, 15), B.prov); toast('+1 ' + B.item + ' (RAW)', 'gold'); S().field.firsts[b.k] = 1; Extras.save();
    }
  }
  function bite(b) {
    var g = G(); g.shake = 3; sfx('error'); var l = Math.min(Crew.personal(), 20); if (l) Crew.addPersonal(-l);
    toast(b.k === 'viper' ? 'SNAKEBITE! -' + l + 'G. CHARM IT WITH AN INSTRUMENT [PLAY]' : 'GORED! -' + l + 'G', 'red'); b.stun = 1; g.player.x += (g.player.x - b.x) > 0 ? 14 : -14;
  }
  function updateBeasts(dt, g) {
    var isle = onIsle(g); if (!isle) return;
    var P = pop(isle), px = g.player.x, py = g.player.y;
    P.bs.forEach(function (b) {
      if (b.dead) return;
      if (!takenFresh(b.key, RESPAWN)) { b.dead = true; return; }
      b.hit = Math.max(0, b.hit - dt); b.stun = Math.max(0, b.stun - dt); b.wait -= dt;
      var d = Math.hypot(px - b.x, py - b.y), B = BEAST[b.k];
      if (b.k === 'viper') b.charmed = Extras.playing() && d < 80 ? 2 : Math.max(0, b.charmed - dt);
      if (b.stun > 0 || (b.k === 'viper' && b.charmed > 0)) return;
      var spd = B.sp;
      if (b.k === 'boar' && d < 80) { if (b.tele <= 0 && !b.dash) b.tele = 0.7; }
      if (b.tele > 0) { b.tele -= dt; if (b.tele <= 0) { b.dash = 0.5; b.tx = px; b.ty = py; } }
      else if (b.dash > 0) { b.dash -= dt; spd = 120; if (d < 14) { bite(b); b.dash = 0; } }
      else if (b.k === 'viper' && d < 36) { if (b.wait <= 0) { b.wait = 1.6; bite(b); } }
      else if (b.k === 'fowl' && d < 70) { b.tx = b.x + (b.x - px) * 2; b.ty = b.y + (b.y - py) * 2; spd = 70; }
      else if (b.wait <= 0 || Math.hypot(b.tx - b.x, b.ty - b.y) < 3) { b.tx = b.hx + rnd(-50, 50); b.ty = b.hy + rnd(-35, 35); b.wait = rnd(1.5, 4); if (Math.random() < 0.4) { b.tx = b.x; b.ty = b.y; } }
      var dx = b.tx - b.x, dy = b.ty - b.y, dd = Math.hypot(dx, dy);
      if (dd > 2) { var nx = b.x + dx / dd * spd * dt, ny = b.y + dy / dd * spd * dt; if (!World.blocked(nx, ny)) { b.x = nx; b.y = ny; b.dir = dx < 0 ? -1 : 1; } else b.tx = b.x; }
    });
  }

  /* ------------------------------------------------------------ secrets: actors and interaction */
  function drawSecret(ctx, p, t, g) {
    var x = p.x, y = p.y, d = p.d, got = found(d.id);
    R(ctx, x - 9, y - 1, 19, 3, 'rgba(0,0,0,.25)');
    if (d.type === 'journal') {
      R(ctx, x - 12, y - 12, 8, 12, '#3a2c1c'); R(ctx, x - 11, y - 12, 6, 2, '#6a5030'); R(ctx, x + 7, y - 3, 9, 3, '#2a2420'); R(ctx, x + 8, y - 5, 7, 2, '#4a4038');   /* cold camp: tent edge + dead fire */
      R(ctx, x - 5, y - 9, 11, 9, D); R(ctx, x - 4, y - 8, 9, 7, '#7a5028'); R(ctx, x - 4, y - 8, 4, 7, '#f4ecd8'); R(ctx, x, y - 8, 5, 7, '#e8e0cc'); R(ctx, x - 1, y - 8, 1, 7, '#8a6a42');
      if (!got && Math.floor(t * 2) % 2) R(ctx, x - 1, y - 18, 3, 5, '#ffd166');
    } else if (d.type === 'mural') {
      var lit = p.litT > 0 || got && Extras.lantern() > 0;
      R(ctx, x - 14, y - 34, 29, 35, D); R(ctx, x - 13, y - 33, 27, 33, '#4a4a54'); R(ctx, x - 13, y - 33, 27, 3, '#6a6a76'); R(ctx, x - 13, y - 33, 4, 33, '#5a5a66'); for (var i = 0; i < 8; i++) R(ctx, x - 12 + (i * 7) % 24, y - 28 + (i * 5) % 26, 2, 1, '#3a3a44');
      if (lit) {
        var gl = Math.floor(t * 4) & 1 ? '#7dffd1' : '#4fd8e6';
        if (d.serp) { for (var s = 0; s < 14; s++) R(ctx, x - 11 + s * 1.5 | 0, y - 20 + Math.round(Math.sin(s * 0.7 + t * 2) * 6), 3, 3, s % 3 ? gl : '#caffff'); R(ctx, x + 9, y - 24, 4, 4, '#fff275'); }
        else { [[-8, -28], [-2, -22], [4, -29], [9, -18], [-6, -12], [2, -8]].forEach(function (c, n) { R(ctx, x + c[0], y + c[1], 2, 2, n & 1 ? '#fff275' : '#ffd166'); }); R(ctx, x - 6, y - 25, 7, 1, '#4a5a70'); R(ctx, x - 1, y - 21, 6, 1, '#4a5a70'); }
        ctx.globalAlpha = 0.2; R(ctx, x - 16, y - 36, 33, 38, '#7dffd1'); ctx.globalAlpha = 1;
      }
    } else if (d.type === 'cairn') {
      R(ctx, x - 7, y - 5, 15, 6, D); R(ctx, x - 6, y - 4, 13, 4, '#7a7a84'); R(ctx, x - 5, y - 9, 11, 5, D); R(ctx, x - 4, y - 8, 9, 3, '#8a8a94'); R(ctx, x - 3, y - 12, 7, 4, D); R(ctx, x - 2, y - 11, 5, 2, '#9a9aa4');
      if (!got && Math.floor(t * 3) % 3 === 0) R(ctx, x, y - 16, 2, 2, '#fff275');
    } else drawEgg(ctx, p, t);
  }
  function drawEgg(ctx, p, t) {
    var x = p.x, y = p.y, k = p.d.key;
    if (k === 'chess') {
      R(ctx, x - 22, y - 3, 46, 5, D); R(ctx, x - 21, y - 2, 44, 3, '#6a6a76');
      R(ctx, x - 7, y - 10, 15, 8, D); for (var i = 0; i < 4; i++) for (var j = 0; j < 2; j++) R(ctx, x - 6 + i * 3 + (j & 1 ? 0 : 0), y - 9 + j * 3, 3, 3, (i + j) & 1 ? '#2a2420' : '#e8e0cc');
      [[-18, 1], [14, -1]].forEach(function (s) { R(ctx, x + s[0], y - 15, 8, 14, D); R(ctx, x + s[0] + 1, y - 14, 6, 12, '#d8d0b8'); R(ctx, x + s[0] + 2, y - 12, 2, 2, D); R(ctx, x + s[0] + 5, y - 12, 2, 2, D); R(ctx, x + s[0] + 2, y - 7, 4, 1, D); R(ctx, x + s[0] + 1, y - 3, 6, 3, '#6a5a48'); });
      if (Math.floor(t * 0.5) % 2) R(ctx, x - 10, y - 20, 3, 3, '#fff275');
    } else if (k === 'crab') {
      var cx = x + Math.round(Math.sin(t * 0.8) * 10); R(ctx, cx - 6, y - 7, 13, 6, D); R(ctx, cx - 5, y - 6, 11, 4, '#c24a4a'); R(ctx, cx - 5, y - 6, 11, 1, '#e87a7a'); R(ctx, cx - 8, y - 9, 3, 3, '#c24a4a'); R(ctx, cx + 6, y - 9, 3, 3, '#c24a4a');
      R(ctx, cx - 4, y - 11, 9, 3, D); R(ctx, cx - 3, y - 12, 7, 2, '#2b2f3a'); R(ctx, cx - 3, y - 14, 7, 2, D); R(ctx, cx - 1, y - 12, 3, 1, '#c9a227');
    } else if (k === 'banjo') {
      R(ctx, x - 9, y - 4, 19, 3, '#2a2420'); R(ctx, x - 7, y - 7, 5, 4, '#3a3a44'); R(ctx, x + 2, y - 7, 5, 4, '#3a3a44'); R(ctx, x - 5, y - 10, 11, 5, D); R(ctx, x - 4, y - 9, 9, 3, Extras.playing() ? '#ff9a3a' : '#e85d04'); R(ctx, x - 3, y - 11, 7, 2, Extras.playing() ? '#ffd166' : '#a8480f');
      R(ctx, x + 14, y - 12, 4, 10, D); R(ctx, x + 15, y - 11, 2, 8, '#a06a34'); R(ctx, x + 12, y - 4, 9, 4, D); R(ctx, x + 13, y - 3, 7, 2, '#e8e0cc'); R(ctx, x + 19, y - 15, 3, 4, '#6a4624');
      var n = (p.fire = Math.max(0, (p.fire || 0) - 0.016)); var fl = p.flies; if (fl || p.fire > 0) { for (var f = 0; f < 10; f++) { var a = t * 1.2 + f * 0.9; R(ctx, Math.round(x + Math.cos(a) * (14 + f * 3)), Math.round(y - 20 + Math.sin(a * 1.3) * 12 - f), 2, 2, Math.sin(t * 6 + f) > 0 ? '#fff275' : '#a8e63a'); } }
    } else if (k === 'shrine') {
      R(ctx, x - 14, y - 2, 29, 3, D); R(ctx, x - 13, y - 1, 27, 1, '#6a6a76'); R(ctx, x - 6, y - 16, 14, 14, D); R(ctx, x - 5, y - 15, 12, 12, '#7a5028'); R(ctx, x - 5, y - 15, 4, 12, '#a06a34'); R(ctx, x - 5, y - 11, 12, 1, '#c9a227'); R(ctx, x - 5, y - 6, 12, 1, '#c9a227'); R(ctx, x - 2, y - 14, 5, 2, '#f4ecd8');
      [-12, -9, 9, 12].forEach(function (cx, i) { R(ctx, x + cx, y - 8, 2, 6, '#f4ecd8'); R(ctx, x + cx, y - 11 - (Math.floor(t * 8 + i) & 1), 2, 3, '#ffd166'); });
    } else if (k === 'turtle') {
      var br = Math.round(Math.sin(t * 1.2) * 1); R(ctx, x - 26, y - 20 + br, 53, 21, D); R(ctx, x - 25, y - 19 + br, 51, 18, '#3a6b3a'); R(ctx, x - 25, y - 19 + br, 51, 4, '#5a9a4a'); R(ctx, x - 14, y - 17 + br, 10, 9, '#2a5a2a'); R(ctx, x + 2, y - 17 + br, 10, 9, '#2a5a2a'); R(ctx, x + 22, y - 12, 12, 8, D); R(ctx, x + 23, y - 11, 10, 6, '#7aaa6a'); R(ctx, x + 28, y - 10, 2, 1, D); R(ctx, x - 20, y - 2, 8, 4, D); R(ctx, x + 12, y - 2, 8, 4, D);
      if (Math.floor(t * 0.6) % 3 === 0) { R(ctx, x + 36, y - 20, 3, 1, '#caf0f8'); R(ctx, x + 39, y - 24, 3, 1, '#caf0f8'); }
    } else {
      R(ctx, x - 1, y - 32, 3, 32, '#4a2f1b'); R(ctx, x - 14, y - 40, 29, 10, D); R(ctx, x - 13, y - 39, 27, 8, '#2f8f4e'); R(ctx, x - 13, y - 39, 12, 3, '#5cc06a');
      for (var b = 0; b < 7; b++) { var bx = x - 13 + b * 4, sw = Math.round(Math.sin(t * 1.5 + b) * 1); R(ctx, bx + sw, y - 30, 1, 5, '#8a6a42'); R(ctx, bx - 1 + sw, y - 25, 3, 5, '#7dd6d0'); R(ctx, bx + sw, y - 25, 1, 3, '#caffff'); }
    }
  }
  function secretAt(g, r) {
    var pl = place(); if (!pl) return null;
    var best = null, bd = 1e9; pl.forEach(function (p) { var d = Math.hypot(p.x - g.player.x, p.y - g.player.y); if (d < (r || 30) && d < bd) { bd = d; best = p; } }); return best;
  }
  function secretAction(p, g) {
    var d = p.d, got = found(d.id);
    if (d.type === 'journal') return { label: '[A] READ CASTAWAY JOURNAL', run: function () { discover(d); LORE.t = d; Extras.open('lore'); } };
    if (d.type === 'cairn') return got ? null : { label: '[A] DIG UNDER THE CAIRN', run: function () { p.hit = (p.hit | 0) + 1; sfx('dig'); g.shake = 2; if (p.hit >= 3) { var gold = ri(70, 160); Crew.addPersonal(gold); toast('+' + gold + 'G BURIED UNDER THE CAIRN', 'gold'); discover(d); } } };
    if (d.type === 'mural') return { label: got ? '[B] LANTERN: LIGHT THE MURAL' : '[B] RAISE LANTERN TO THE WALL', run: function () { toast('RAISE YOUR LANTERN [B] BESIDE THE WALL', 'teal'); } };
    var k = d.key, lab = { chess: '[A] WATCH THE GAME', crab: '[A] GREET THE CRAB', banjo: '[A] PLAY THE BANJO', shrine: '[A] RAISE A TOAST', turtle: '[A] PAT THE SHELL', bottletree: '[A] LISTEN TO A BOTTLE' }[k];
    return { label: lab, run: function () {
      if (k === 'banjo') { p.fire = 6; p.flies = 1; ['D4', 'F4', 'A4', 'F4', 'D4', 'A3'].forEach(function (n, i) { setTimeout(function () { Chiptune.note(n, 'banjo', 0.2); }, i * 170); }); }
      if (k === 'shrine' && !got) Extras.guildXp('souls', 150);
      if (k === 'crab') sfx('pickup');
      if (discover(d) || true) { LORE.t = d; Extras.open('lore'); }
    } };
  }
  function lanternHook(px, py) {
    var claimed = false, pl = place(); if (!pl) return false;
    pl.forEach(function (p) {
      if (p.d.type !== 'mural' || Math.hypot(p.x - px, p.y - py) > 70) return;
      claimed = true; p.litT = 4;
      if (!found(p.d.id)) { var gold = ri(120, 220); Crew.addPersonal(gold); Extras.addItem({ kind: 'trinket', name: 'GLYPH-STONE TRINKET', id: 'glyph', val: 140, cook: 0 }); toast('HIDDEN STASH: +' + gold + 'G AND A GLYPH-STONE', 'gold'); discover(p.d); }
    });
    return claimed;
  }
  Extras.lanternHooks.push(lanternHook);

  /* lore reader */
  var LORE = { overWorld: false, t: null };
  LORE.open = function () { };
  LORE.A = function () { Extras.close(); }; LORE.back = function () { Extras.close(); };
  LORE.draw = function (ctx, g, hot) {
    var d = LORE.t; if (!d) return;
    ctx.fillStyle = 'rgba(6,10,16,.84)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 50, 40, 380, 230, 'parch');
    T(ctx, d.type === 'journal' ? 'CASTAWAY JOURNAL' : d.type === 'egg' ? 'A CURIOUS SIGHT' : 'FIELD NOTE', 240, 50, 'brown', 'center', null);
    T(ctx, d.title, 240, 64, 'ink', 'center', null); R(ctx, 80, 76, 320, 1, '#a9743f');
    wrapLines(d.text || '', 46).forEach(function (l, i) { T(ctx, l, 240, 88 + i * 12, 'ink', 'center', null); });
    T(ctx, 'FIELD JOURNAL ' + count() + '/25', 240, 232, 'brown', 'center', null);
    btn(hot, ctx, 190, 244, 100, 16, 'CLOSE', function () { Extras.close(); });
  };
  Extras.register('lore', LORE);

  /* ------------------------------------------------------------ journal tab */
  var JSORT = ['journal', 'mural', 'egg', 'cairn'], JNAME = { journal: 'JOURNAL', mural: 'MURAL', egg: 'EASTER EGG', cairn: 'CAIRN' };
  function drawJournal(ctx, g, hot, M) {
    var s = S(), pl = place(); var n = count();
    T(ctx, 'FIELD JOURNAL  ' + n + '/25 DISCOVERIES', 20, 40, 'teal');
    T(ctx, 'PATHFINDER ' + (s.path ? s.path + ' TRAILS' : 'NONE YET') + '   LETTERS ' + s.letters, 460, 40, 'gold', 'right');
    R(ctx, 20, 50, 440, 5, '#0c141c'); R(ctx, 21, 51, Math.round(438 * n / 25), 3, '#52b788');
    var list = []; JSORT.forEach(function (t) { DEFS.forEach(function (d) { if (d.type === t) list.push(d); }); });
    var per = 7, start = M.scroll || 0, y = 60;
    for (var i = start; i < Math.min(list.length, start + per); i++) {
      var d = list[i], got = found(d.id), p = pl && pl.filter(function (q) { return q.d.id === d.id; })[0];
      Art.panel(ctx, 20, y, 440, 26, got ? 'parch' : 'dark');
      T(ctx, JNAME[d.type], 28, y + 4, got ? 'brown' : 'grey', 'left', null);
      T(ctx, got ? d.title : '? ? ?  UNDISCOVERED', 28, y + 14, got ? 'ink' : 'grey', 'left', null);
      T(ctx, p ? (got ? p.isl.name : (World.REGION_NAME && World.REGION_NAME[p.isl.region] || '').toUpperCase()) : '', 452, y + 9, got ? 'brown' : 'grey', 'right', null);
      if (got && (d.type === 'journal' || d.type === 'egg')) hot.push({ x: 20, y: y, w: 440, h: 26, fn: (function (dd) { return function () { LORE.t = dd; Extras.open('lore'); }; })(d) });
      y += 29;
    }
    btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { M.scroll = Math.max(0, (M.scroll || 0) - per); }, { enabled: start > 0 });
    btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { M.scroll = Math.min(list.length - 1, (M.scroll || 0) + per); }, { enabled: start + per < list.length });
    T(ctx, 'TAP FOUND JOURNALS TO RE-READ', 204, 276, 'grey', 'left');
  }
  Extras.register('explore', { drawJournal: drawJournal });

  /* ------------------------------------------------------------ world module */
  Extras.world({
    update: function (dt, g) { if (g.state === 'play' && g.mode === 'foot') updateBeasts(dt, g); var pl = PLACED; if (pl) pl.forEach(function (p) { p.litT = Math.max(0, p.litT - dt); }); },
    actors: function (list, x0, y0, x1, y1) {
      var g = G(), pl = place(); if (!pl) return;
      function vis(x, y) { return x > x0 - 70 && x < x1 + 70 && y > y0 - 60 && y < y1 + 90; }
      pl.forEach(function (p) { if (vis(p.x, p.y)) list.push({ type: 'field', x: p.x, y: p.y, a: { draw: function (ctx, t) { drawSecret(ctx, p, t, g); } } }); });
      World.islands.forEach(function (is) {
        if (is.decor || !is.parts || !is.parts[0]) return;
        var c = is.parts[0], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (Math.hypot(c.x - cx, c.y - cy) > 560) return;
        var P = pop(is);
        P.fl.forEach(function (f) { if (vis(f.x, f.y) && (!FLORA[f.k].night || night())) list.push({ type: 'field', x: f.x, y: f.y, a: { draw: function (ctx, t) { plant(ctx, f.k, f.x, f.y, t, ripe(f)); } } }); });
        P.bs.forEach(function (b) { if (!b.dead && vis(b.x, b.y)) list.push({ type: 'field', x: b.x, y: b.y, a: { draw: function (ctx, t) { beast(ctx, b, t); } } }); });
      });
    },
    action: function () {
      var g = G(); if (g.mode !== 'foot' || g.carry) return null;
      var isle = onIsle(g), best = null, bd = 1e9;
      var sp = secretAt(g, 30); if (sp) { var a = secretAction(sp, g); if (a) return a; }
      if (!isle) return null;
      var P = pop(isle);
      P.bs.forEach(function (b) { if (b.dead) return; var d = Math.hypot(b.x - g.player.x, b.y - g.player.y); if (d < 32 && d < bd) { bd = d; best = { label: '[A] ' + (b.k === 'viper' && b.charmed ? 'TAKE THE CHARMED ' : 'SWING AT THE ') + BEAST[b.k].name, run: function () { swing(b); } }; } });
      if (best) return best;
      P.fl.forEach(function (f) { var d = Math.hypot(f.x - g.player.x, f.y - g.player.y); if (d < 26 && d < bd && ripe(f)) { bd = d; best = { label: '[A] PICK ' + FLORA[f.k].name, run: function () { pick(f); } }; } });
      return best;
    }
  });
  window.Explore = { DEFS: DEFS, count: count, place: place, FLORA: FLORA, BEAST: BEAST, pop: pop, discover: discover, plant: plant, beast: beast, dbg: function () { return { PLACED: PLACED, POP: POP }; } };
})();
