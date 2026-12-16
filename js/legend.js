/* Keg Lords — the Spectral Grotto and Legend Voyages (reachable once you are a Pirate Legend).
   A Legend Voyage chains three stages: a relic dig, a boss arena duel, and a cargo run, ending in the Chest of Legends. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, disc = U.disc, clamp = U.clamp, rnd = U.rnd, ri = U.ri;
  var W = 480, H = 320;
  var Z = null;

  function cols() { return ['#0b0f1f', '#141a33', '#1d2447', '#2a3566']; }
  function backdrop(ctx, t) {
    U.bands(ctx, 0, H, cols());
    for (var i = 0; i < 40; i++) { var sx = (i * 97) % W, sy = (i * 53) % 200; R(ctx, sx, sy, 1, 1, (i + Math.floor(t * 2)) % 4 ? '#6a4c93' : '#caf0f8'); }
    /* stalactites */
    for (var s = 0; s < 14; s++) { var x = s * 36 + 6, h = 18 + (s * 13) % 26; for (var y = 0; y < h; y++) R(ctx, x + Math.floor(y / 6), y, 14 - Math.floor(y / 3) * 1 > 2 ? 14 - Math.floor(y * 14 / h) : 2, 1, y % 5 === 0 ? '#3d2b5c' : '#2a1f45'); }
    /* ghost wisps */
    for (var w = 0; w < 6; w++) { var ph = (t * 0.4 + w / 6) % 1; R(ctx, (w * 83 + Math.sin(ph * 6 + w) * 12) % W, 260 - ph * 220, 2, 3, ph < 0.5 ? '#9ffcff' : '#4fd8e6'); }
  }
  function spectralChest(ctx, x, y, t, open) {
    R(ctx, x - 22, y - 4, 44, 26, '#1b110c'); R(ctx, x - 21, y - 3, 42, 24, '#3a1766'); R(ctx, x - 21, y - 3, 42, 3, '#7b4bc4');
    R(ctx, x - 21, y + 8, 42, 2, '#2a0f4a'); R(ctx, x - 4, y + 2, 8, 9, '#f9c74f'); R(ctx, x - 2, y + 5, 4, 3, '#1b110c');
    for (var i = -1; i <= 1; i += 2) R(ctx, x + i * 15 - 2, y - 3, 4, 26, '#c9a227');
    if (open) { R(ctx, x - 24, y - 20, 48, 16, '#1b110c'); R(ctx, x - 22, y - 18, 44, 12, '#5a2a8c'); for (var k = 0; k < 14; k++) R(ctx, x - 18 + (k * 7) % 36, y - 16 - Math.floor(Math.abs(Math.sin(t * 5 + k)) * 14), 2, 2, k % 2 ? '#fff275' : '#9ffcff'); }
  }

  var LEG = { overWorld: false };
  LEG.open = function () { Z = { stage: 'hub', t: 0, msg: '', done: false }; };

  /* ---- stage 1: relic dig (6x4 grid, 3 shards, 9 digs; numbers = steps to the nearest shard) ---- */
  function initDig() {
    Z.stage = 'dig'; Z.t = 0; Z.digs = 9; Z.found = 0; Z.cells = [];
    var shards = [];
    while (shards.length < 3) { var c = ri(0, 23); if (shards.indexOf(c) < 0) shards.push(c); }
    for (var i = 0; i < 24; i++) Z.cells.push({ shard: shards.indexOf(i) >= 0, dug: false });
    Z.msg = 'DIG FOR 3 RELIC SHARDS. NUMBERS SHOW THE DISTANCE TO THE NEAREST ONE.';
  }
  function cellDist(i) {
    var best = 99, x = i % 6, y = Math.floor(i / 6);
    for (var j = 0; j < 24; j++) if (Z.cells[j].shard && !Z.cells[j].dug) best = Math.min(best, Math.max(Math.abs(x - j % 6), Math.abs(y - Math.floor(j / 6))));
    return best;
  }
  function digAt(i) {
    var c = Z.cells[i]; if (c.dug || Z.digs <= 0) return;
    c.dug = true; Z.digs--; c.n = c.shard ? 0 : cellDist(i);
    if (c.shard) { Z.found++; sfx('chest'); Z.msg = 'A SPECTRAL RELIC SHARD!'; } else { sfx('ui'); Z.msg = c.n === 1 ? 'RIGHT NEXT TO IT...' : 'NOT HERE. ' + c.n + ' STEPS AWAY.'; }
    if (Z.found >= 3) { Z.stage = 'dig_won'; Z.t = 0; }
    else if (Z.digs <= 0) { Z.stage = 'dig_lost'; Z.t = 0; sfx('error'); }
  }

  /* ---- shared three-lane arena engine: the Spectral Quartermaster duel and the
     repeatable Glorious Sea Dog Arena both run on this state machine ---- */
  var LANE_Y = [150, 204, 258];
  var Arena = {
    LANE_Y: LANE_Y,
    init: function (z, o) {
      o = o || {};
      z._arena = {
        idle: o.idle === undefined ? 1.2 : o.idle,
        first: o.first === undefined ? 1.6 : o.first,
        warn: o.warn === undefined ? 0.9 : o.warn,
        stun: o.stun === undefined ? 1.6 : o.stun,
        dmgInv: o.dmgInv === undefined ? 1.2 : o.dmgInv,
        doubleAt: o.doubleAt === undefined ? 3 : o.doubleAt,
        doubleChance: o.doubleChance === undefined ? 0.5 : o.doubleChance
      };
      z.lane = o.lane === undefined ? 1 : o.lane;
      z.hp = o.hp === undefined ? 3 : o.hp; z.maxHp = z.hp;
      z.bhp = o.bhp === undefined ? 6 : o.bhp; z.maxBhp = z.bhp;
      z.inv = 0; z.state = 'idle'; z.st = z._arena.first;
      z.warn = []; z.hits = []; z.stun = 0; z.swing = 0; z.shots = [];
      return z;
    },
    update: function (z, dt) {
      var A = z._arena || (z._arena = { idle: 1.2, first: 1.6, warn: 0.9, stun: 1.6, dmgInv: 1.2, doubleAt: 3, doubleChance: 0.5 });
      z.inv = Math.max(0, z.inv - dt); z.swing = Math.max(0, z.swing - dt);
      if (z.stun > 0) { z.stun -= dt; if (z.stun <= 0) { z.state = 'idle'; z.st = A.idle; } }
      else if (z.state === 'idle') {
        z.st -= dt;
        if (z.st <= 0) {
          var two = z.bhp <= A.doubleAt && Math.random() < A.doubleChance, a = ri(0, 2), b = (a + ri(1, 2)) % 3;
          z.warn = two ? [{ lane: a, t: A.warn - 0.1 }, { lane: b, t: A.warn - 0.1 }] : [{ lane: a, t: A.warn }];
          z.state = 'warn';
        }
      } else if (z.state === 'warn') {
        var all = true;
        z.warn.forEach(function (w) { w.t -= dt; if (w.t > 0) all = false; });
        if (all) {
          z.warn.forEach(function (w) { z.hits.push({ lane: w.lane, t: 0.3 }); if (w.lane === z.lane && z.inv <= 0) { z.hp--; z.inv = A.dmgInv; sfx('burn'); } });
          z.warn = []; z.state = 'stunned'; z.stun = A.stun;
        }
      }
      z.hits.forEach(function (h) { h.t -= dt; }); z.hits = z.hits.filter(function (h) { return h.t > 0; });
      return z.hp <= 0 ? 'lost' : z.state;
    },
    /* strike lands only during the post-slam stun window; returns hit, kill or whiff */
    strike: function (z) {
      if (z && z.state === 'stunned' && z.stun > 0 && z.swing <= 0) {
        z.swing = 0.25; z.bhp--; z.stun = Math.max(z.stun, 0.2);
        return z.bhp <= 0 ? 'kill' : 'hit';
      }
      return 'whiff';
    },
    whiff: function (z) { if (z) z.swing = 0.25; },
    move: function (z, d) {
      if (!z) return;
      if (d === 'up') z.lane = Math.max(0, z.lane - 1);
      else if (d === 'down') z.lane = Math.min(2, z.lane + 1);
    },
    laneFor: function (y) { return y < 177 ? 0 : y < 231 ? 1 : 2; }
  };
  window.LegendArena = Arena;

  /* ---- stage 2: arena duel against the Spectral Quartermaster ---- */
  function initArena() {
    Z.stage = 'arena'; Z.t = 0; Z.shots = [];
    Arena.init(Z, { hp: 3, bhp: 6, first: 1.6, idle: 1.2, warn: 0.9, stun: 1.6, dmgInv: 1.2, doubleAt: 3, doubleChance: 0.5 });
    Z.msg = 'DODGE THE SLAMS. STRIKE WHEN HE IS STUNNED. UP/DOWN CHANGES LANE.';
  }
  function arenaUpdate(dt) {
    Arena.update(Z, dt);
    if (Z.hp <= 0 && Z.stage === 'arena') { Z.stage = 'arena_lost'; Z.t = 0; sfx('error'); }
  }

  /* ---- stage 3: cargo run (3 lanes, 22 seconds, ghost fire + coins) ---- */
  function initRun() {
    Z.stage = 'run'; Z.t = 0; Z.lane = 1; Z.hp = 3; Z.inv = 0; Z.obs = []; Z.spawn = 0.5; Z.dist = 0; Z.limit = 22; Z.coins = 0;
    Z.msg = 'CARRY THE CHEST THROUGH THE GHOST FIRE. UP/DOWN SWITCHES LANE.';
  }
  function runUpdate(dt) {
    Z.dist += dt; Z.inv = Math.max(0, Z.inv - dt); Z.spawn -= dt;
    if (Z.spawn <= 0) { Z.spawn = rnd(0.35, 0.8); var l = ri(0, 2); Z.obs.push({ lane: l, x: 500, coin: Math.random() < 0.28 }); if (Math.random() < 0.4) Z.obs.push({ lane: (l + ri(1, 2)) % 3, x: 520, coin: false }); }
    var sp = 190 + Z.dist * 4;
    Z.obs.forEach(function (o) {
      o.x -= sp * dt;
      if (!o.hit && Math.abs(o.x - 90) < 16 && o.lane === Z.lane) {
        o.hit = true;
        if (o.coin) { Z.coins++; sfx('coin'); } else if (Z.inv <= 0) { Z.hp--; Z.inv = 1; sfx('burn'); }
      }
    });
    Z.obs = Z.obs.filter(function (o) { return o.x > -30; });
    if (Z.hp <= 0) { Z.stage = 'run_lost'; Z.t = 0; sfx('error'); }
    else if (Z.dist >= Z.limit) { Z.stage = 'finale'; Z.t = 0; sfx('chest'); finish(); }
  }

  function finish() {
    var S = Extras.S(), first = !S.legend.done;
    S.legend.runs++; S.legend.done = true;
    var gold = 3000 + Z.coins * 100, hoard = 1500;
    Crew.addPersonal(gold); Crew.addHoard(hoard);
    Extras.GUILDS.forEach(function (g) { Extras.guildXp(g.id, 120); });
    Z.reward = { gold: gold, hoard: hoard, first: first };
    if (first) {
      Extras.grant(['co_spectral', 'ha_spectral', 'hull_5']);
      toast('SPECTRAL GHOST SHIP AND OUTFIT UNLOCKED', 'teal');
    }
    Crew.logLine('A LEGEND VOYAGE ENDED WITH THE CHEST OF LEGENDS: +' + gold + 'g PERSONAL, +' + hoard + 'g HOARD.');
    Extras.save();
  }

  function dirMove(d) {
    if (!Z) return;
    if (Z.stage === 'arena' || Z.stage === 'run') Arena.move(Z, d);
  }
  LEG.nav = dirMove;
  LEG.update = function (dt) {
    if (!Z) return; Z.t += dt;
    if (Z.stage === 'arena') arenaUpdate(dt); else if (Z.stage === 'run') runUpdate(dt);
  };
  LEG.A = function () {
    if (!Z) return;
    if (Z.stage === 'arena') {
      var r = Arena.strike(Z);
      if (r === 'hit') { sfx('clunk'); Z.msg = 'HIT!'; }
      else if (r === 'kill') { sfx('clunk'); Z.msg = 'HIT!'; Z.stage = 'arena_won'; Z.t = 0; sfx('chest'); }
      else Arena.whiff(Z);
    }
  };
  LEG.back = function () { if (Z && Z.stage !== 'hub') { Z.stage = 'hub'; Z.msg = ''; } else Extras.close(); };
  LEG.B = LEG.back;

  LEG.tap = function (x, y) {
    if (!Z) return;
    if (Z.stage === 'arena' || Z.stage === 'run') { if (x < 330) Z.lane = Arena.laneFor(y); else LEG.A(); }
    else if (Z.stage === 'dig') {
      var cx = Math.floor((x - 90) / 50), cy = Math.floor((y - 80) / 50);
      if (cx >= 0 && cx < 6 && cy >= 0 && cy < 4) digAt(cy * 6 + cx);
    }
  };

  function drawHeart(ctx, x, y, on) { R(ctx, x, y, 7, 6, on ? '#c1121f' : '#2a1f2f'); R(ctx, x + 1, y - 1, 2, 1, on ? '#c1121f' : '#2a1f2f'); R(ctx, x + 4, y - 1, 2, 1, on ? '#c1121f' : '#2a1f2f'); if (on) R(ctx, x + 1, y, 1, 1, '#ff8a8a'); }
  function hud(ctx, title) { Art.panel(ctx, 6, 6, 250, 30, 'dark'); T(ctx, 'LEGEND VOYAGE - ' + title, 14, 11, 'gold', 'left'); T(ctx, Z.msg || '', 14, 23, 'teal', 'left'); }

  LEG.draw = function (ctx, g, hot) {
    if (!Z) return;
    var t = Z.t + U.M.t * 0;
    backdrop(ctx, U.M.t);
    var S = Extras.S();
    if (Z.stage === 'hub') {
      Art.panel(ctx, 40, 20, 400, 280, 'parch');
      T(ctx, 'THE SPECTRAL GROTTO', 240, 30, 'ink', 'center', null);
      T(ctx, 'BELOW THE K-11 TAVERN, WHERE LEGENDS GO TO BE HAUNTED.', 240, 42, 'brown', 'center', null);
      spectralChest(ctx, 240, 80, U.M.t, S.legend.runs > 0);
      if (window.Portraits) { Portraits.drawBust(ctx, 'ramsey', 54, 56, U.M.t, 1); btn(hot, ctx, 48, 100, 104, 16, 'TALK: RAMSEY', function () { Portraits.talkRamsey(); }); }
      var lines = ["ATHENA'S FORTUNE VOYAGE  -  THREE TRIALS", '1  THE RELIC DIG   FIND 3 SHARDS IN 9 DIGS', '2  THE ARENA   DUEL THE SPECTRAL QUARTERMASTER', '3  THE CARGO RUN   CARRY THE CHEST THROUGH GHOST FIRE'];
      lines.forEach(function (l, i) { T(ctx, l, 240, 128 + i * 12, i ? 'ink' : 'brown', 'center', null); });
      T(ctx, 'REWARD: THE CHEST OF LEGENDS', 240, 178, 'ink', 'center', null);
      T(ctx, '3000G+ PERSONAL  1500G HOARD  +120 XP PER GUILD', 240, 190, 'ink', 'center', null);
      T(ctx, S.legend.done ? 'GHOST SHIP AND OUTFIT SET: UNLOCKED' : 'FIRST CLEAR: SPECTRAL GHOST SHIP AND OUTFIT SET', 240, 202, S.legend.done ? 'green' : 'brown', 'center', null);
      T(ctx, 'RUNS COMPLETED ' + S.legend.runs, 240, 214, 'ink', 'center', null);
      btn(hot, ctx, 150, 232, 180, 22, 'SET SAIL', function () { initDig(); sfx('sail'); }, { color: 'gold' });
      btn(hot, ctx, 150, 262, 180, 18, 'BACK UPSTAIRS', function () { Extras.close(); });
      return;
    }
    if (Z.stage === 'dig' || Z.stage === 'dig_won' || Z.stage === 'dig_lost') {
      hud(ctx, 'THE RELIC DIG');
      for (var i = 0; i < 24; i++) {
        var c = Z.cells[i], x = 90 + (i % 6) * 50, y = 80 + Math.floor(i / 6) * 50;
        R(ctx, x, y, 46, 46, '#0b0f1f'); R(ctx, x + 1, y + 1, 44, 44, c.dug ? '#2a2540' : '#3d2b5c');
        if (!c.dug) { for (var d = 0; d < 6; d++) R(ctx, x + 6 + (d * 7) % 30, y + 8 + (d * 11) % 26, 4, 2, '#5a4a7a'); R(ctx, x + 1, y + 1, 44, 2, '#6a4c93'); }
        else if (c.shard) { R(ctx, x + 18, y + 10, 10, 24, '#1b110c'); R(ctx, x + 19, y + 11, 8, 22, '#9ffcff'); R(ctx, x + 21, y + 13, 2, 14, '#fff'); }
        else T(ctx, String(c.n >= 99 ? '?' : c.n), x + 23, y + 18, c.n <= 1 ? 'red' : c.n === 2 ? 'gold' : 'teal', 'center');
      }
      T(ctx, 'DIGS LEFT ' + Z.digs + '   SHARDS ' + Z.found + '/3   TAP A MOUND', 240, 292, 'white', 'center');
      if (Z.stage === 'dig_won') { Art.panel(ctx, 120, 120, 240, 60, 'parch'); T(ctx, 'ALL SHARDS FOUND!', 240, 130, 'ink', 'center', null); btn(hot, ctx, 170, 150, 140, 18, 'TO THE ARENA', function () { initArena(); sfx('sail'); }); }
      if (Z.stage === 'dig_lost') { Art.panel(ctx, 120, 120, 240, 60, 'parch'); T(ctx, 'THE GROUND GIVES NO MORE.', 240, 130, 'ink', 'center', null); btn(hot, ctx, 170, 150, 140, 18, 'DIG AGAIN', function () { initDig(); }); }
      return;
    }
    if (Z.stage === 'arena' || Z.stage === 'arena_won' || Z.stage === 'arena_lost') {
      hud(ctx, 'THE ARENA');
      LANE_Y.forEach(function (ly, i) { R(ctx, 0, ly + 28, W, 2, '#2a3566'); if (i === Z.lane) R(ctx, 0, ly + 28, 60, 2, '#f9c74f'); });
      Z.warn.forEach(function (w) { ctx.globalAlpha = 0.55; R(ctx, 0, LANE_Y[w.lane] - 22, W, 48, Math.floor(w.t * 12) % 2 ? '#c1121f' : '#7a0c14'); ctx.globalAlpha = 1; });
      Z.hits.forEach(function (h) { R(ctx, 0, LANE_Y[h.lane] - 10, W, 24, '#fff275'); });
      /* boss: a hooded spectral quartermaster */
      var bx = 396, by = 210 + Math.round(Math.sin(U.M.t * 2) * 4);
      R(ctx, bx - 22, by - 52, 44, 76, '#1b110c'); R(ctx, bx - 20, by - 50, 40, 72, Z.stun > 0 ? '#6a8aa8' : '#3a1766'); R(ctx, bx - 20, by - 50, 40, 6, '#7b4bc4');
      R(ctx, bx - 12, by - 36, 24, 18, '#0b0f1f'); R(ctx, bx - 9, by - 31, 5, 5, '#9ffcff'); R(ctx, bx + 4, by - 31, 5, 5, '#9ffcff');
      for (var tt = 0; tt < 5; tt++) R(ctx, bx - 20 + tt * 9, by + 22 + Math.round(Math.sin(U.M.t * 5 + tt) * 3), 6, 8, '#3a1766');
      R(ctx, bx - 38, by - 8, 18, 4, '#adb5bd'); R(ctx, bx - 38, by - 10, 4, 8, '#c9a227');
      if (Z.stun > 0) T(ctx, '[A] STRIKE!', bx, by - 62, 'gold', 'center');
      /* player */
      var px = 90, py = LANE_Y[Z.lane];
      if (Z.inv <= 0 || Math.floor(U.M.t * 14) % 2) { var fr = Art.pirate.right || Art.pirate.down; ctx.drawImage(fr[Math.floor(U.M.t * 6) % 4] || fr[0], 0, 0, 48, 64, px - 16, py - 39, 32, 40); }
      if (Z.swing > 0) { R(ctx, px + 14, py - 18, 26, 3, '#f1f3f5'); R(ctx, px + 36, py - 20, 6, 2, '#fff'); }
      for (var h2 = 0; h2 < 3; h2++) drawHeart(ctx, 14 + h2 * 11, 44, h2 < Z.hp);
      T(ctx, 'QUARTERMASTER', 470, 44, 'teal', 'right'); R(ctx, 360, 56, 110, 8, '#0c141c'); R(ctx, 361, 57, Math.round(108 * Z.bhp / 6), 6, '#a259ff');
      if (Z.stage === 'arena_won') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'THE QUARTERMASTER FADES!', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'TO THE CARGO RUN', function () { initRun(); sfx('sail'); }); }
      if (Z.stage === 'arena_lost') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'YOU WERE SLAMMED DOWN.', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'REMATCH', function () { initArena(); }); }
      return;
    }
    if (Z.stage === 'run' || Z.stage === 'run_lost') {
      hud(ctx, 'THE CARGO RUN');
      LANE_Y.forEach(function (ly, i) { R(ctx, 0, ly + 28, W, 2, '#2a3566'); for (var s = 0; s < W; s += 40) R(ctx, (s - Math.floor(Z.dist * 120)) % W + (s - Math.floor(Z.dist * 120) < 0 ? W : 0), ly + 29, 14, 1, '#4a5a9a'); });
      Z.obs.forEach(function (o) {
        var oy = LANE_Y[o.lane];
        if (o.coin) { if (!o.hit) { disc(ctx, o.x, oy - 6, 6, '#8a5a0a'); disc(ctx, o.x, oy - 6, 4, '#f9c74f'); R(ctx, o.x - 1, oy - 8, 1, 3, '#fff3b0'); } }
        else { var fl = Math.floor(U.M.t * 10) % 2; R(ctx, o.x - 7, oy - 14, 14, 20, '#1b110c'); R(ctx, o.x - 5, oy - 12, 10, 16, fl ? '#4fd8e6' : '#27c3d6'); R(ctx, o.x - 2, oy - 18 - fl * 2, 4, 8, '#9ffcff'); R(ctx, o.x - 3, oy - 8, 2, 3, '#0b0f1f'); R(ctx, o.x + 1, oy - 8, 2, 3, '#0b0f1f'); }
      });
      var rx = 90, ry = LANE_Y[Z.lane];
      if (Z.inv <= 0 || Math.floor(U.M.t * 14) % 2) { var f2 = Art.pirate.right || Art.pirate.down; ctx.drawImage(f2[Math.floor(U.M.t * 8) % 4] || f2[0], 0, 0, 48, 64, rx - 16, ry - 39, 32, 40); spectralChest(ctx, rx, ry - 52, U.M.t, false); }
      for (var h3 = 0; h3 < 3; h3++) drawHeart(ctx, 14 + h3 * 11, 44, h3 < Z.hp);
      T(ctx, 'COINS ' + Z.coins, 470, 44, 'gold', 'right'); R(ctx, 360, 56, 110, 8, '#0c141c'); R(ctx, 361, 57, Math.round(108 * Z.dist / Z.limit), 6, '#4fd8e6');
      if (Z.stage === 'run_lost') { Art.panel(ctx, 120, 110, 240, 66, 'parch'); T(ctx, 'THE CHEST WAS DROPPED.', 240, 120, 'ink', 'center', null); btn(hot, ctx, 170, 144, 140, 18, 'RUN AGAIN', function () { initRun(); }); }
      return;
    }
    if (Z.stage === 'finale') {
      var o = Math.min(1, Z.t / 1.2);
      Art.panel(ctx, 60, 20, 360, 280, 'parch');
      T(ctx, 'THE CHEST OF LEGENDS', 240, 30, 'ink', 'center', null);
      spectralChest(ctx, 240, 100, Z.t, o > 0.4);
      var r = Z.reward || { gold: 0, hoard: 0 };
      T(ctx, '+' + r.gold + 'g PERSONAL   +' + r.hoard + 'g CREW HOARD', 240, 160, 'ink', 'center', null);
      T(ctx, '+120 XP IN EVERY GUILD', 240, 174, 'brown', 'center', null);
      if (r.first) { T(ctx, 'SPECTRAL GHOST SHIP LIVERY UNLOCKED', 240, 196, 'ink', 'center', null); T(ctx, 'SPECTRAL COAT AND HAT UNLOCKED', 240, 208, 'ink', 'center', null); T(ctx, 'FIND THEM AT THE SHIPWRIGHT AND CLOTHIER', 240, 222, 'brown', 'center', null); }
      btn(hot, ctx, 170, 262, 140, 20, 'LEGEND LIVES ON', function () { Z.stage = 'hub'; });
    }
  };
  Extras.register('legend', LEG);
  window.Legend = { dbg: function () { return Z; }, open: function () { Extras.open('legend'); } };
})();
