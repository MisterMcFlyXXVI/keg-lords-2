/* Naval SOS defense — shared boss HP, live deck stations and crew ghosts */
(function () {
  'use strict';

  var W = 480, H = 320;
  var LANES = [96, 132, 168];
  var STATIONS = ['port', 'center', 'starboard'];
  var STATION_LABEL = { port: 'PORT', center: 'REPAIR', starboard: 'STARBOARD' };
  var STATION_X = { port: 58, center: 116, starboard: 174 };
  var BOSS_X = 352, BOSS_Y = 150;

  /* Tight top HUD grid in local 480x320 coordinates: three rows, 6px side margins and 6px gutters.
     Every panel lives inside x 6..474, y 4..100, so none can clip or touch the D-pad / A-B pads
     in either phone view; B.hudRects records what was drawn for the layout checks. */
  var HUD = {
    sos: { x: 6, y: 4, w: 240, h: 34 },
    boss: { x: 252, y: 4, w: 222, h: 34 },
    hull: { x: 6, y: 42, w: 156, h: 28 },
    counter: { x: 168, y: 42, w: 90, h: 28 },
    status: { x: 264, y: 42, w: 210, h: 28 },
    ammo: { x: 6, y: 74, w: 168, h: 26 },
    keg: { x: 264, y: 74, w: 210, h: 26 }
  };

  var B = {
    open: false, v: null, phase: 'intro', t: 0, done: false,
    station: 'port', aim: 1, reload: 0, repairCd: 0,
    braceT: 0, braceCd: 0, flash: 0, hitFlash: 0,
    bossCycle: 0, bossPhase: 'idle', bossT: 0, shotLeft: 0, shotT: 0,
    keg: null, tentacles: null, stun: 0, chargeT: 0, fuse: 0,
    shots: [], enemy: [], parts: [], floats: [],
    aiT: 0, aiRepairT: 0, resultT: 0, win: false, bossName: '', bossType: '',
    hotspots: [], shake: 0, banner: 0, hudRects: null, ribbon: null
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a) { return Math.random() * (a || 1); }
  function nowMs() { return Date.now(); }

  /* ---------------- lifecycle ---------------- */
  function open(voyageId) {
    var v = Crew.voyageById(voyageId);
    if (!v) return false;
    if (!v.boss && Crew.bossFor) v.boss = Crew.bossFor(v);
    if (!v.boss) v.boss = { type: (v.encounter && v.encounter.type) || 'skelly_sloop', hp: 130, maxHp: 130, sloopHp: 100, maxSloopHp: 100 };
    Crew.joinBattle(voyageId);
    B.v = v; B.open = true; B.done = false; B.phase = 'intro'; B.t = 0;
    B.station = 'port'; B.aim = 1; B.reload = 0; B.repairCd = 0;
    B.braceT = 0; B.braceCd = 0; B.flash = 0; B.hitFlash = 0; B.shake = 0;
    B.bossCycle = 0; B.bossPhase = 'idle'; B.bossT = 0; B.shotLeft = 0; B.shotT = 0;
    B.keg = null; B.tentacles = null; B.stun = 0; B.chargeT = 0; B.fuse = 0;
    B.mastSnap = 0; B.deckFire = 0; B.ammoCol = null;
    if (window.Ammo && Ammo.reset) Ammo.reset();
    B.shots = []; B.enemy = []; B.parts = []; B.floats = [];
    B.aiT = 0; B.aiRepairT = 0; B.resultT = 0; B.win = false;
    B.ribbon = null; B.hudRects = null;
    B.bossType = v.boss.type;
    B.captain = v.boss.captain || null;
    B.capLit = 0; B.litT = 0; B.capArmour = 0; B.fire = 0; B.fireT = 0;
    B.capRust = 0; B.waterCd = 0; B.lanternCd = 0; B.ashOpen = 0;
    if (B.captain) B.bossType = 'skelly_sloop';   /* captains sail a sloop hull */
    var bn = v.boss.name || (Crew.BOSSES[v.boss.type] || { name: 'MONSTER' }).name;
    if (v.boss.type === 'megalodon' && window.Bosses && Bosses.megName) bn = Bosses.megName(Bosses.megVariant(v));
    B.bossName = bn;
    Crew.setStation('port');
    try { Chiptune.sfx('clunk'); } catch (e) { }
    return true;
  }

  /* another phone resolved this battle first: end it here the same way (finish() is idempotent) */
  function syncResolved(voyageId, win) {
    if (B.open && B.v && B.v.id === voyageId && B.phase === 'fight') finish(win);
  }
  function close() { B.open = false; B.phase = 'idle'; }
  function isOpen() { return B.open; }

  /* ---------------- helpers ---------------- */
  function myId() { return (Crew.me && Crew.me().id) || ''; }
  function fresh(def) { return def && (nowMs() - (def.last || 0) < 25000); }
  function stationDefs() {
    var out = [], list = [], v = B.v;
    if (!v) return out;
    list = Crew.defendersOf(v.id) || [];
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.pid !== myId() && !fresh(d)) continue;
      if (d.pid === myId()) d.station = B.station;   /* local station is always authoritative */
      out.push(d);
    }
    if (!out.length) out.push({ pid: myId(), name: Crew.me().name, cosmetics: Crew.me().cosmetics, station: B.station, last: nowMs() });
    return out;
  }
  function myStation() { return B.station; }
  function cannonDamage() {
    var dmg = 12;
    var up = window.Game && Game.g ? Game.g.upgrades : null;
    if (up && up.cannon) dmg += 4;
    if (Crew.S.kit && Crew.S.kit.range) dmg += 2;
    return dmg;
  }
  function reloadTime() {
    var up = window.Game && Game.g ? Game.g.upgrades : null;
    var base = up && up.cannon ? 0.32 : 0.5;
    return base * (window.Extras ? Extras.reloadMul() : 1);
  }

  function floatText(x, y, text, color) {
    if (B.floats.length > 24) B.floats.shift();
    B.floats.push({ x: x, y: y, text: text, color: color || 'gold', life: 0.9, max: 0.9 });
  }
  function puff(x, y, color, n, spd) {
    var wet = /caf0f8|90e0ef|eafcff|9fd8e6|7fc4d8|a9e4f2/i.test(String(color));
    for (var i = 0; i < (n || 6); i++) {
      if (B.parts.length > 120) B.parts.shift();
      B.parts.push({
        x: x, y: y, vx: rnd(spd || 60) - (spd || 60) / 2, vy: -rnd(spd || 60) * 0.7,
        life: 0.35 + rnd(0.4), max: 0.75, color: color, size: 2, sp: wet ? 'splash' : 'smoke'
      });
    }
  }

  /* ---------------- combat ---------------- */
  function fireCannon() {
    if (B.phase !== 'fight' || B.reload > 0) return;
    if (myStation() === 'center') return; /* centre is the repair station */
    B.reload = reloadTime();
    var base = cannonDamage();
    var dmg = base, crit = false, label = '';
    if (B.bossType === 'skelly_sloop' && B.keg && B.keg.lane === B.aim) {
      dmg = base * 2; crit = true; label = 'KEG!'; B.keg = null; B.shake = 4;
      puff(BOSS_X - 10, LANES[B.aim] + 14, '#ffd166', 16, 120);
      try { Chiptune.sfx('chest'); } catch (e) { }
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'charge' && B.aim === 1) {
      dmg = Math.round(base * 1.5); crit = true; label = 'JAWS!';
      B.stun = 2.6; B.bossPhase = 'stunned'; B.bossT = 0; B.chargeT = 0; B.shake = 5;
      try { Chiptune.sfx('sword'); } catch (e) { }
    } else if (B.bossType === 'kraken' && B.tentacles) {
      var t = B.tentacles[B.aim];
      if (t && t.up > 0.3 && !t.down) {
        if (t.slam) {
          dmg = Math.round(base * 1.5); crit = true; label = 'SLICED!'; t.down = true; B.shake = 4;
          try { Chiptune.sfx('sword'); } catch (e) { }
        } else {
          dmg = base; label = 'HIT'; t.down = true;
        }
      } else {
        dmg = Math.round(base * 0.6); label = 'MISS';
      }
    } else {
      label = '';
    }
    if (B.captain === 'gilded') {
      if (B.capRust > 0) { dmg = Math.round(dmg * 1.6); label = 'RUSTED'; }
      else if (crit) { B.capArmour = 4; label = 'ARMOUR CRACKED!'; }
      else if (B.capArmour > 0) { dmg = Math.round(dmg * 1.6); label = 'CRACKED'; }
      else { dmg = Math.round(dmg * 0.5); label = 'BLUNT'; }
    } else if (B.captain === 'shadow') {
      if (B.capLit > 0) { dmg = Math.round(dmg * 1.8); label = (label ? label + ' ' : '') + 'LIT!'; }
      else { dmg = Math.round(dmg * 0.4); label = 'SHADOW'; }
    }
    /* specialised ammo: iron returns null and leaves every number exactly as before */
    var am = window.Ammo ? Ammo.resolve(dmg, crit) : null;
    if (am) {
      dmg = am.dmg; crit = am.crit || crit;
      label = (label ? label + ' ' : '') + am.label;
      B.ammoCol = am.color;
      if (am.bind) { B.mastSnap = am.bind; B.stun = Math.max(B.stun, 1.2); }
      if (am.interrupt) { B.bossPhase = 'idle'; B.chargeT = 0; B.shotLeft = 0; B.stun = Math.max(B.stun, 1.2); }
      if (am.burn) B.deckFire = am.burn;
    }
    /* impact weight: recoil, smoke ring and 40ms of hitstop on a hit */
    if (label !== 'MISS') {
      B.recoil = 0.14; B.ring = 0.24; B.ringX = STATION_X[myStation()] || 116; B.hitStop = 0.04;
    }
    Crew.damage(B.v.id, dmg);
    B.shots.push({ x: STATION_X[myStation()] || 116, y: 218, tx: BOSS_X - 12, ty: LANES[B.aim] + 8, t: 0, dur: 0.24, crit: crit, kind: am ? am.type : 'iron' });
    floatText(BOSS_X - 18, LANES[B.aim], '-' + dmg + (label ? ' ' + label : ''), crit ? 'gold' : 'white');
    puff(STATION_X[myStation()] || 116, 216, '#cfd8dc', 7, 50);
    try { Chiptune.sfx('clunk'); } catch (e) { }
  }

  function pressA() {
    if (!B.open || B.phase !== 'fight') return;
    if (myStation() === 'center') {
      if (B.repairCd > 0) return;
      B.repairCd = 0.4;
      if (B.captain === 'ashen' && B.ashOpen > 0) {   /* the fire is out: board and land the combo */
        B.ashOpen = 0;
        Crew.damage(B.v.id, 35);
        puff(BOSS_X - 12, LANES[1], '#ffd166', 14, 90);
        floatText(BOSS_X - 26, LANES[1] - 8, 'CUTLASS COMBO! -35', 'gold');
        B.shake = 5; try { Chiptune.sfx('sword'); } catch (e) { }
        return;
      }
      if (B.fire > 0) {   /* the ashen captain's fire: leave the guns and douse it */
        B.fire = 0; B.fireT = 0; B.ashOpen = 5;
        puff(116, 210, '#90e0ef', 12, 60); floatText(130, 196, 'DOUSED - BOARD!', 'teal');
        try { Chiptune.sfx('splash'); } catch (e) { }
        return;
      }
      Crew.repair(B.v.id, 6);
      puff(116, 210, '#90e0ef', 5, 30);
      floatText(130, 196, '+6 HULL', 'green');
      try { Chiptune.sfx('clunk'); } catch (e) { }
      return;
    }
    fireCannon();
  }

  function pressB() {
    if (!B.open || B.phase !== 'fight') return;
    /* the captain sets the counter: water rusts gold, a lantern burns shadow off the deck */
    if (B.captain === 'gilded') {
      if (B.waterCd > 0) { try { Chiptune.sfx('error'); } catch (e) { } return; }
      B.waterCd = 9; B.capRust = 5; B.capArmour = 0;
      puff(160, 196, '#90e0ef', 14, 80); floatText(150, 176, 'WATER! GOLD RUSTS', 'teal');
      try { Chiptune.sfx('splash'); } catch (e) { }
      return;
    }
    if (B.captain === 'shadow') {
      if (B.lanternCd > 0) { try { Chiptune.sfx('error'); } catch (e) { } return; }
      B.lanternCd = 8; B.capLit = 4;
      puff(160, 196, '#fff3b0', 12, 70); floatText(150, 176, 'LANTERN UP!', 'gold');
      try { Chiptune.sfx('map'); } catch (e) { }
      return;
    }
    if (B.braceCd > 0) { try { Chiptune.sfx('error'); } catch (e) { } return; }
    B.braceT = 1.0; B.braceCd = 3.0;
    try { Chiptune.sfx('sail'); } catch (e) { }
  }
  function pressBUp() { /* brace is a tap, the hold state is cosmetic */ }

  function setStation(st) {
    if (!B.open) return;
    B.station = st;
    /* every defender publishes their gun, on their own SOS or a crewmate's, so the server's
       active_defenders list (and the payout) knows who fought */
    if (B.v) Crew.setStation(st, B.v.id);
    try { Chiptune.sfx('ui'); } catch (e) { }
  }

  function move(dir) {
    if (!B.open || B.phase !== 'fight') return;
    if (dir === 'left') setStation(STATIONS[(STATIONS.indexOf(B.station) + 2) % 3]);
    else if (dir === 'right') setStation(STATIONS[(STATIONS.indexOf(B.station) + 1) % 3]);
    else if (dir === 'up') { B.aim = clamp(B.aim - 1, 0, 2); try { Chiptune.sfx('ui'); } catch (e) { } }
    else if (dir === 'down') { B.aim = clamp(B.aim + 1, 0, 2); try { Chiptune.sfx('ui'); } catch (e) { } }
  }

  function hurt(n) {
    if (!B.v || !B.v.boss || B.phase !== 'fight') return;
    if (B.braceT > 0) n = Math.round(n * 0.3);
    Crew.repair(B.v.id, -Math.max(1, Math.round(n)));
    if (window.Extras && Extras.cargoHit) Extras.cargoHit('rum');
    B.hitFlash = 0.4; B.shake = Math.max(B.shake, 4);
    puff(160, 210, '#caf0f8', 10, 70);
    floatText(170, 190, '-' + Math.max(1, Math.round(n)), 'red');
    try { Chiptune.sfx('splash'); } catch (e) { }
    if (B.v.boss.sloopHp <= 0) finish(false);
  }

  function finish(win) {
    if (B.phase === 'won' || B.phase === 'lost') return;
    B.phase = win ? 'won' : 'lost';
    B.win = win; B.resultT = 0;
    B.bossHpAtEnd = B.v.boss ? B.v.boss.hp : 0;
    if (win) {
      puff(BOSS_X, BOSS_Y, '#ffd166', 24, 120);
      try { Chiptune.sfx('chest'); } catch (e) { }
    } else {
      puff(160, 200, '#e85d04', 18, 100);
      try { Chiptune.sfx('burn'); } catch (e) { }
    }
    Crew.resolveBattle(B.v, win);
    if (win && window.Extras) Extras.onMonsterSlain(B.bossType);
    /* naval / raid loot: a won wreck sometimes yields a salvaged powder keg */
    if (win && window.Arc && Arc.addKeg && Math.random() < 0.35) {
      Arc.addKeg(1, 'SALVAGED A KEG FROM THE WRECK');
    }
    /* v167 commendation tracks: skeleton captains, naval wins, storm/kraken hazards, roar fire */
    if (win && window.Cmd && Cmd.bump) {
      if (B.captain) Cmd.bump('skellycap', 1);
      Cmd.bump('naval', 1);
      var cwr = window.Px && Px.weatherFor ? Px.weatherFor(B.v) : 'clear';
      if (cwr === 'storm' || B.bossType === 'kraken') Cmd.bump('hazard', 1);
      if (cwr === 'ember' || B.captain === 'ashen') Cmd.bump('roar', 1);
    }
    /* sinking under a flag snaps it; a win only fills the grade meter for the active flag's faction */
    if (window.Emissary) {
      var ef = B.v && B.v.faction;
      if (win) Emissary.addGrade(120, ef); else Emissary.sink(ef);
    }
  }

  /* ---------------- boss AI ---------------- */
  function bossAI(dt) {
    if (!B.v.boss) return;
    if (B.stun > 0) { B.stun -= dt; return; }
    /* chainshot holds the hulk's rigging: no boss actions while the bind runs */
    if (window.Ammo && Ammo.bound && Ammo.bound() > 0) return;
    B.bossT += dt;
    if (B.captain) {
      if (B.capArmour > 0) B.capArmour = Math.max(0, B.capArmour - dt);
      if (B.capRust > 0) B.capRust = Math.max(0, B.capRust - dt);
      if (B.waterCd > 0) B.waterCd = Math.max(0, B.waterCd - dt);
      if (B.lanternCd > 0) B.lanternCd = Math.max(0, B.lanternCd - dt);
      if (B.ashOpen > 0) B.ashOpen = Math.max(0, B.ashOpen - dt);
      if (B.captain === 'shadow') {
        if (B.capLit > 0) B.capLit = Math.max(0, B.capLit - dt);
        else { B.litT += dt; if (B.litT > 3.5) { B.litT = 0; B.capLit = 2; floatText(BOSS_X - 24, LANES[0] - 4, 'MOONLIGHT!', 'teal'); } }
      }
      if (B.captain === 'ashen') {
        B.fire = Math.min(100, B.fire + 4 * dt);
        B.fireT += dt;
        if (B.fireT > 2) { B.fireT = 0; if (B.fire > 1) { Crew.repair(B.v.id, -Math.max(1, Math.round(B.fire / 20))); B.hitFlash = 0.3; } }
      }
    }
    if (B.bossType === 'skelly_sloop') {
      if (B.bossPhase === 'idle' && B.bossT > 2.4) { B.bossPhase = 'fuse'; B.bossT = 0; B.fuse = 0; }
      else if (B.bossPhase === 'fuse') {
        B.fuse += dt;
        if (B.bossT > 1.2) { B.bossPhase = 'volley'; B.bossT = 0; B.shotLeft = 3; B.shotT = 0; }
      } else if (B.bossPhase === 'volley') {
        B.shotT += dt;
        if (B.shotLeft > 0 && B.shotT > 0.13) {
          B.shotT = 0; B.shotLeft--;
          B.enemy.push({ x: 330, y: 152, vx: -210, vy: 70 + rnd(20), life: 1.6 });
          puff(330, 152, '#ff9e00', 4, 40);
          try { Chiptune.sfx('clunk'); } catch (e) { }
        }
        if (B.shotLeft <= 0) { B.bossPhase = 'idle'; B.bossT = 0; }
      }
      if (!B.keg) {
        if (!B.kegT) B.kegT = 0;
        B.kegT += dt;
        if (B.kegT > 4.5) {
          B.kegT = 0;
          B.keg = { lane: Math.floor(rnd(3)), life: 5 };
          B.floats.push({ x: BOSS_X - 24, y: LANES[0] - 16, text: 'POWDER KEG!', color: 'green', life: 1.2, max: 1.2 });
        }
      } else {
        B.keg.life -= dt;
        if (B.keg.life <= 0) B.keg = null;
      }
    } else if (B.bossType === 'megalodon') {
      if (B.bossPhase === 'idle' || B.bossPhase === 'circle') {
        if (B.bossT > 2.6) { B.bossPhase = 'roar'; B.bossT = 0; try { Chiptune.sfx('geyser'); } catch (e) { } }
      } else if (B.bossPhase === 'roar') {
        if (B.bossT > 0.9) { B.bossPhase = 'charge'; B.bossT = 0; }
      } else if (B.bossPhase === 'charge') {
        B.chargeT += dt;
        if (B.bossT > 1.6) { B.bossPhase = 'idle'; B.bossT = 0; B.chargeT = 0; hurt(20); }
      } else if (B.bossPhase === 'stunned') {
        if (B.bossT > 2.6) { B.bossPhase = 'idle'; B.bossT = 0; }
      }
    } else if (B.bossType === 'kraken') {
      if (!B.tentacles) {
        if (B.bossT > 2.2) {
          var slamLane = Math.floor(rnd(3));
          B.tentacles = [
            { up: 0, slam: false, down: false },
            { up: 0, slam: false, down: false },
            { up: 0, slam: false, down: false }
          ];
          B.tentacles[slamLane].slam = true;
          B.bossPhase = 'raise'; B.bossT = 0;
          B.slamT = 0;
        }
      } else {
        for (var i = 0; i < 3; i++) {
          var t = B.tentacles[i];
          if (t.slamming !== undefined) {                     /* telegraphed slam: fold over, hit the rail, drag back under */
            t.slamming += dt;
            if (t.hurt && t.slamming >= 0.28) { t.hurt = false; B.shake = 7; hurt(10); try { Chiptune.sfx('clunk'); } catch (e) { } }
            if (t.slamming > 0.78) t.up = Math.max(0, t.up - dt * 2.2);
          } else if (t.down) t.up = Math.max(0, t.up - dt * 2.6);
          else t.up = Math.min(1, t.up + dt * 2.0);
        }
        B.slamT = (B.slamT || 0) + dt;
        var sl = false;
        for (var k = 0; k < 3; k++) if (B.tentacles[k].slam && B.tentacles[k].up > 0.35 && !B.tentacles[k].down) sl = true;
        if (B.slamT > 1.7 && sl) {
          var hitLane = -1;
          for (var q = 0; q < 3; q++) if (B.tentacles[q].slam && !B.tentacles[q].down) hitLane = q;
          if (hitLane >= 0) {
            B.tentacles[hitLane].down = true;
            B.tentacles[hitLane].slamming = 0; B.tentacles[hitLane].hurt = true;
            B.slamT = 0;
          }
        }
        if (B.bossT > 3.4) { B.tentacles = null; B.bossT = 0; B.bossPhase = 'idle'; }
      }
    }
  }

  function aiDefenders(dt) {
    var list = stationDefs();
    B.aiT += dt; B.aiRepairT += dt;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (!d.ai || d.pid === myId()) continue;
      if (B.aiT > 1.6) {
        var dmg = 8 + Math.floor(rnd(3));
        if (Crew.S.kit && Crew.S.kit.range) dmg += 2;
        Crew.damage(B.v.id, dmg);
        B.shots.push({ x: STATION_X[d.station] || 116, y: 218, tx: BOSS_X - 16, ty: LANES[1] + 10, t: 0, dur: 0.28, crit: false });
        puff(STATION_X[d.station] || 116, 216, '#cfd8dc', 4, 40);
        floatText(BOSS_X - 26, LANES[1] + 14, '-' + dmg, 'white');
      }
      if (B.aiRepairT > 1.2 && B.v.boss && B.v.boss.sloopHp / B.v.boss.maxSloopHp < 0.4) {
        Crew.repair(B.v.id, 5);
        puff(116, 210, '#90e0ef', 3, 20);
      }
    }
    if (B.aiT > 1.6) B.aiT = 0;
    if (B.aiRepairT > 1.2) B.aiRepairT = 0;
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    if (!B.open || !B.v) return;
    B.t += dt;
    B.banner += dt;
    /* 40ms hitstop: the whole fight holds still for a few frames after a solid hit */
    if (B.hitStop > 0) { B.hitStop = Math.max(0, B.hitStop - dt); return; }
    B.recoil = Math.max(0, (B.recoil || 0) - dt);
    B.ring = Math.max(0, (B.ring || 0) - dt);
    B.mastSnap = Math.max(0, (B.mastSnap || 0) - dt);
    B.deckFire = Math.max(0, (B.deckFire || 0) - dt);
    if (window.Ammo && B.phase === 'fight') {
      var burn = Ammo.tick(dt);
      if (burn > 0 && B.v.boss && B.v.boss.hp > 0) Crew.damage(B.v.id, burn);
    }
    B.shake = Math.max(0, B.shake - dt * 22);
    var camT = B.station === "port" ? -30 : B.station === "starboard" ? 30 : 0;
    B.camX = (B.camX || 0) + (camT - (B.camX || 0)) * Math.min(1, dt * 9);
    B.hitFlash = Math.max(0, B.hitFlash - dt * 2);
    B.flash = Math.max(0, B.flash - dt * 3);
    if (B.phase === 'intro') {
      if (B.t > 1.1) { B.phase = 'fight'; B.t = 0; B.bossT = 0; }
    } else if (B.phase === 'fight') {
      B.reload = Math.max(0, B.reload - dt);
      B.repairCd = Math.max(0, B.repairCd - dt);
      B.braceT = Math.max(0, B.braceT - dt);
      B.braceCd = Math.max(0, B.braceCd - dt);
      bossAI(dt);
      aiDefenders(dt);
      if (B.v.boss && B.v.boss.hp <= 0) finish(true);
      else if (B.v.boss && B.v.boss.sloopHp <= 0) finish(false);
    } else {
      /* the docked result ribbon stays until the player taps CONTINUE (or anywhere on the screen) */
      B.resultT += dt;
    }
    /* our cannonballs */
    for (var i = B.shots.length - 1; i >= 0; i--) {
      var p = B.shots[i];
      p.t += dt;
      if (p.t >= p.dur) B.shots.splice(i, 1);
    }
    /* enemy shots */
    for (var j = B.enemy.length - 1; j >= 0; j--) {
      var e = B.enemy[j];
      e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt;
      if (e.x < 230 || e.life <= 0) {
        B.enemy.splice(j, 1);
        if (e.x < 230) hurt(6);
      }
    }
    for (var k = B.parts.length - 1; k >= 0; k--) {
      var q = B.parts[k];
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 140 * dt;
      if (q.life <= 0) B.parts.splice(k, 1);
    }
    for (var f = B.floats.length - 1; f >= 0; f--) {
      var t = B.floats[f];
      t.life -= dt; t.y -= 16 * dt;
      if (t.life <= 0) B.floats.splice(f, 1);
    }
  }

  /* ---------------- drawing: 3/4 open-ocean encounter view ---------------- */
  var LANE_Y = [130, 150, 170];

  function sceneCam() {
    if (B.station === 'port') return -30;
    if (B.station === 'starboard') return 30;
    return 0;
  }
  function liveryNow() {
    var sp = window.Cosmetics ? Cosmetics.shipSpec() : null;
    return (window.Art && Art.LIVERIES && sp) ? (Art.LIVERIES[sp.livery] || Art.LIVERIES[0]) : null;
  }
  function specNow() { return window.Cosmetics ? Cosmetics.shipSpec() : {}; }
  function myCos() { return (Crew.me && Crew.me().cosmetics) || null; }

  function bossAnchor() {
    if (B.bossType === 'megalodon') return { x: 286 + Math.sin(B.t * 0.6) * 12, y: 136 };
    if (B.bossType === 'kraken') return { x: 322, y: 116 };
    return { x: 262, y: 92 };
  }

  /* monsters live between the horizon and the bow */
  function drawMonsters(ctx, cam) {
    var a = bossAnchor();
    var cx = a.x + cam * 0.55;
    if (B.bossType === 'skelly_sloop') {
      /* 3/4 open-ocean foe: a cursed 3-layer hull (skeleton sloop or ghost ship) sailing in from the east */
      var drewSkel = false, ex = Math.round(cx + 58), ey = a.y + 108 + Math.round(Math.sin(B.t * 1.8 + 1.3) * 2);
      if (window.ShipRaster && ShipRaster.drawHull) {
        var hullK = B.captain === 'shadow' ? 'ghost' : 'skeleton-sloop';
        /* hull-accurate waterline: ink shadow, foam wash and stern wake from the real hull footprint */
        var wlF = ShipRaster.water ? ShipRaster.water(ctx, null, ex, ey, 0.68, { hull: hullK, flip: false, wake: 1 }) : null;
        drewSkel = ShipRaster.drawHull(ctx, hullK, 'kraken', ex, ey, 0.68, { mode: 'sail', frame: ShipRaster.frame(B.t * 1.1), flip: false, pitch: Math.sin(B.t * 1.4 + 0.8) * 0.022 });
        /* live foam breaking along the cursed waterline, inside the same footprint */
        if (wlF) {
          for (var wf = 0; wf < 12; wf++) {
            var wfx = wlF.x - wlF.half + 2 + wf * ((wlF.half * 2 - 4) / 11) + Math.sin(B.t * 2.9 + wf * 1.3) * 2;
            var wfy = wlF.y - 1 - Math.abs(Math.sin(B.t * 2.2 + wf * 0.8)) * 2;
            PX(ctx, wf % 3 ? '#eafcff' : '#9fd8e6', wfx, wfy, 2, 1);
          }
        }
      }
      /* the captain's colour on the cursed sails, so the variant reads at a glance */
      if (B.captain) {
        var cc = (Crew.CAPTAINS && Crew.CAPTAINS[B.captain] && Crew.CAPTAINS[B.captain].col) || '#f9c74f';
        if (!drewSkel) blobDith(ctx, cx + 58, a.y + 66, 86, 34, cc, 4);
        for (var cf = 0; cf < 5; cf++) {
          var fx2 = ex + 22 + cf * 6, fy2 = ey - 74 + Math.round(Math.sin(B.t * 3 + cf) * 2);
          PX(ctx, cc, fx2, fy2, 2, 2);
        }
        Art.panel(ctx, ex - 40, ey - 84, 108, 12, 'dark');
        Art.text(ctx, Crew.CAPTAINS[B.captain].short, ex + 14, ey - 81, { color: 'gold', align: 'center', shadow: 'dark' });
      }
      if (!drewSkel) Px.skelly(ctx, B.t, cx, a.y, B.bossPhase === 'fuse' ? 'fuse' : '');
      if (B.bossPhase === 'volley') {
        for (var vs = 0; vs < 8; vs++) {
          var vx = cx + 40 + vs * 9, vy2 = a.y + 88 - (vs % 3) * 5;
          PX(ctx, vs % 2 ? '#eafcff' : '#9fd8e6', vx, vy2, 2, 2);
          if (vs % 2 === 0) DTH(ctx, '#7fc4d8', vx - 2, vy2 + 3, 5, 2, 3);
        }
      }
      if (B.bossPhase === 'fuse') {
        var on = Math.sin(B.t * 26) > 0;
        for (var i = 0; i < 4; i++) {
          ctx.fillStyle = on ? '#ffd166' : '#ff9e00';
          ctx.fillRect(Math.round(cx + 118 + i * 5), Math.round(a.y + 54 + (i % 2) * 3), 2, 2);
          ctx.fillStyle = on ? '#ffffff' : '#ffd166';
          ctx.fillRect(Math.round(cx + 120 + i * 5), Math.round(a.y + 50 + (i % 2) * 3), 1, 3);
        }
      }
    } else if (B.bossType === 'megalodon') {
      var pose = B.bossPhase === 'charge' ? 'charge' : B.bossPhase === 'stunned' ? 'stunned' : B.bossPhase === 'roar' ? 'roar' : 'swim';
      var mx = pose === 'charge' ? cx - Math.min(90, B.chargeT * 58) : cx;
      var my = pose === 'charge' ? a.y - 8 : a.y + Math.round(Math.sin(B.t * 1.9) * 2);
      var megVar = (window.Bosses && Bosses.megVariant) ? Bosses.megVariant(B.v) : null;
      Px.meg(ctx, B.t, pose, mx, my, megVar);
      /* the dorsal fin cuts a white wake; the tail throws spray on a charge */
      for (var mw = 0; mw < 26; mw += 2) {
        var mwy = my + 30 + Math.round(Math.sin(B.t * 3 + mw * 0.4) * 1);
        PX(ctx, mw % 4 ? '#9fd8e6' : '#eafcff', mx - 22 - mw * 2.2, mwy, 2, 1);
      }
      if (pose === 'charge') {
        for (var ms = 0; ms < 7; ms++) PX(ctx, ms % 2 ? '#eafcff' : '#7fc4d8', mx + 54 + (ms % 3) * 3, my + 20 + ms * 2, 2, 2);
      }
      /* spray thrown up around the Megalodon's back and tail */
      for (var sp = 0; sp < 9; sp++) {
        var spx = mx - 34 + sp * 9 + Math.sin(B.t * 3.1 + sp * 1.7) * 3;
        var spy = my + 30 - Math.abs(Math.sin(B.t * 2.6 + sp * 0.9)) * 9;
        PX(ctx, sp % 3 ? '#eafcff' : '#9fd8e6', spx, spy, 2, 1);
        if (sp % 2 === 0) PX(ctx, '#7fc4d8', spx + 1, spy + 2, 1, 1);
      }
      if (B.bossPhase === 'roar') {
        /* three dithered pressure rings, solid pixels only */
        for (var r = 0; r < 3; r++) {
          var rr = 12 + r * 8, cy = my + 30 - r * 2;
          for (var q2 = 0; q2 < 14; q2++) {
            var ang = -Math.PI + q2 / 13 * Math.PI;
            var px2 = Math.round(mx + Math.cos(ang) * rr), py2 = Math.round(cy + Math.sin(ang) * rr * 0.32);
            PX(ctx, q2 & 1 ? '#e8fbff' : '#9fd8e6', px2, py2);
            if (q2 % 3 === 0) DTH(ctx, '#7fc4d8', px2 - 1, py2 + 1, 3, 2, 3);
          }
        }
      }
    } else {
      /* organic ink pool under the Kraken: baked dithered ellipse, no rectangular dither box */
      if (window.Bosses && Bosses.krakenPool) Bosses.krakenPool(ctx, B.t, cx - 16, 168);
      if (window.Bosses) Bosses.krakenWater(ctx, B.t, cx);
      /* the Kraken's head rises from the ink: painted sheet first, baked head fallback */
      if (window.Bosses) {
        if (!Bosses.drawKrakenHead || !Bosses.drawKrakenHead(ctx, cx, 132, B.t)) ctx.drawImage(Bosses.khead(), Math.round(cx - 68), 86);
      }
      /* two more arms writhe in the deep: one far off in the haze, one mid-water */
      var bg = 0.72 + Math.sin(B.t * 0.7) * 0.12, mid = 0.8 + Math.sin(B.t * 0.9 + 2) * 0.1;
      if (window.Bosses) {
        Bosses.tentacle(ctx, B.t, bg, cx - 128, 150, 2, false, undefined, { k: 0.5, len: 210, deep: true, foam: true, ph: 1.1, lean: -0.1 });
        Bosses.tentacle(ctx, B.t, mid, cx + 112, 196, 0, false, undefined, { k: 0.74, len: 210, deep: true, foam: true, ph: 3.4, lean: 0.12 });
      }
      /* bioluminescent motes rising from the deep (solid pixels) */
      for (var e = 0; e < 7; e++) {
        var ex = cx - 120 + ((e * 43 + B.t * 22) % 240);
        var ey = 190 - ((B.t * 26 + e * 17) % 62);
        ctx.fillStyle = e % 2 ? '#4fd8e6' : '#7dffd1';
        ctx.fillRect(Math.round(ex), Math.round(ey), 1 + (e % 2), 1 + (e % 2));
      }
    }
    /* powder kegs floating in on the swell: baked barrel, iron hoops and lit fuse */
    if (B.keg) {
      ensureArt();
      var kx = 268 + Math.sin(B.t * 2) * 3, ky = LANE_Y[B.keg.lane] + 6;
      ctx.drawImage(SPR.flame[(B.t * 10 | 0) & 3], Math.round(kx + 2), Math.round(ky - 10));
      ctx.drawImage(SPR.keg, Math.round(kx - 4), Math.round(ky));
      DTH(ctx, '#0b2a3a', Math.round(kx - 6), Math.round(ky + 16), 20, 3, 4);
    }
  }

  /* tentacles coil out of the sea and over the rails: drawn in front of the deck */
  function drawTentacles(ctx, cam) {
    if (B.bossType !== 'kraken') return;
    for (var i = 0; i < 3; i++) {
      var t = B.tentacles && B.tentacles[i];
      var up = t ? t.up : 0;
      if (up <= 0.02) continue;
      var bx = [22, 216, 402][i] + cam;
      var slam = !!(t && t.slam);
      Px.tentacle(ctx, B.t, up, bx, 322, i, slam, t ? t.slamming : undefined, { k: 1.05, len: 252, foam: false, ph: i * 0.9 });
      /* spray thrown off the rail at the moment of the slam */
      if (t && t.slamming !== undefined && t.slamming < 0.42) {
        for (var s = 0; s < 9; s++) {
          ctx.fillStyle = s % 2 ? '#eafcff' : '#9fd8e6';
          ctx.fillRect(Math.round(bx + 2 + s * 5), Math.round(270 - (s % 3) * 6 - t.slamming * 20), 2, 2);
        }
      }
    }
  }

  /* ============================================================================
     BAKED GBA BATTLE ART — every frame below is painted once onto an integer
     offscreen canvas: 1px dark outline, 4-tone hue-shifted ramps, ordered dither,
     brass and iron fittings. Nothing here is a translucent box or an AA stroke.
     ============================================================================ */
  var OUT = '#140d0a', OUTB = '#10141f';
  var BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var SPR = { ready: false };

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function DTH(g, col, x, y, w, h, lvl) {
    g.fillStyle = col; x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAY[((y + j) & 3) * 4 + ((x + i) & 3)] < lvl) g.fillRect(x + i, y + j, 1, 1);
  }
  /* organic ellipse dither: coverage falls off toward the rim, so it never reads as a box */
  function blobDith(g, cx, cy, rx, ry, col, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var j = -ry; j <= ry; j++) for (var i = -rx; i <= rx; i++) {
      var q = (i * i) / (rx * rx) + (j * j) / (ry * ry);
      if (q > 1 || BAY[((cy + j) & 3) * 4 + ((cx + i) & 3)] >= lvl * (1 - q * 0.8)) continue;
      g.fillRect(cx + i, cy + j, 1, 1);
    }
  }
  function outline(c, col) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) add.push(x, y);
    g.fillStyle = col || OUTB; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  var RAMP = {
    green: ['#0c2f1a', '#1f7a40', '#3fae5c', '#96e09a'],
    gold: ['#4a3004', '#a8761a', '#e0a93a', '#ffe8a8'],
    orange: ['#3a1204', '#8a3208', '#d05a10', '#ffb060'],
    cyan: ['#062c3a', '#0f5a74', '#2a9dbf', '#9aeef4'],
    teal: ['#08282e', '#145a62', '#2a8a8a', '#86e0d0']
  };
  function segFill(w, h, key) {
    var cols = RAMP[key] || RAMP.gold, c = cv(w, h), g = c.getContext('2d');
    var x0 = 3, y0 = 3, y1 = h - 4;
    for (var y = y0; y <= y1; y++) {
      var t = (y - y0) / Math.max(1, y1 - y0);
      var col = t < 0.22 ? cols[3] : t < 0.42 ? cols[2] : t < 0.82 ? cols[1] : cols[0];
      R(g, col, x0, y, w - 6, 1);
      if (t >= 0.22 && t < 0.30) DTH(g, cols[2], x0, y, w - 6, 1, 6);
      if (t >= 0.42 && t < 0.50) DTH(g, cols[1], x0, y, w - 6, 1, 6);
      if (t >= 0.82) DTH(g, cols[0], x0, y, w - 6, 1, 5);
    }
    for (var x = x0 + 13; x < w - x0; x += 14) { R(g, cols[0], x, y0, 1, y1 - y0 + 1); R(g, cols[2], x + 1, y0, 1, 2); }
    DTH(g, cols[3], x0, y0, w - 6, 2, 5);
    return c;
  }
  function barFrame(w, h) {
    var c = cv(w, h), g = c.getContext('2d');
    R(g, OUT, 0, 0, w, h);
    R(g, '#4a2c17', 1, 1, w - 2, h - 2);
    R(g, '#a9743f', 1, 1, w - 2, 1); R(g, '#2b1a10', 1, h - 2, w - 2, 1);
    R(g, '#0a0c10', 3, 3, w - 6, h - 6);
    DTH(g, '#171d24', 3, 3, w - 6, h - 6, 7);
    /* brass end caps, riveted and beveled */
    [2, w - 6].forEach(function (x) {
      R(g, '#4a3004', x, 2, 4, h - 4); R(g, '#a8761a', x + 1, 3, 2, h - 5); R(g, '#ffe08a', x + 1, 3, 1, 1); PX(g, '#5a3d0a', x + 1, h - 4);
    });
    return c;
  }
  function barOverlay(w, h) {
    var c = cv(w, h), g = c.getContext('2d'), y0 = 3, hh = h - 6;
    for (var x = 3 + 14; x < w - 4; x += 14) { R(g, '#05070a', x, y0, 1, hh); R(g, '#59636b', x + 1, y0, 1, Math.max(1, (hh >> 1) - 1)); }
    DTH(g, '#ffffff', 4, y0, w - 9, 1, 3);
    for (x = 8; x < w - 8; x += 22) PX(g, '#fff3c0', x, y0);
    [[1, 1], [w - 3, 1], [1, h - 3], [w - 3, h - 3]].forEach(function (p) { R(g, '#2b1a10', p[0], p[1], 2, 2); PX(g, '#ffe08a', p[0], p[1]); });
    return c;
  }
  function plate(w, h, key) {
    var P = {
      sel: ['#2a0705', '#6a1a12', '#a02a1a', '#e0503a'],
      idle: ['#6b5a38', '#a8905e', '#cbb37c', '#f2e6c0'],
      fire: ['#2a0505', '#6a1410', '#a8301c', '#e0603a'],
      brace: ['#06222a', '#124a56', '#2a7a86', '#62b8c0']
    }[key] || RAMP.gold;
    var c = cv(w, h), g = c.getContext('2d');
    R(g, OUT, 0, 0, w, h);
    R(g, P[0], 1, 1, w - 2, h - 2);
    R(g, P[1], 1, 1, w - 2, h - 2);
    R(g, P[2], 2, 2, w - 4, h - 4);
    R(g, P[3], 2, 2, w - 4, 1); R(g, P[3], 2, 2, 1, h - 4);
    R(g, P[0], 2, h - 3, w - 4, 1); R(g, P[0], w - 3, 2, 1, h - 4);
    DTH(g, P[1], 3, 3, w - 6, h - 6, 3);
    DTH(g, P[3], 4, 3, w - 9, 1, 5);
    [[2, 2], [w - 5, 2], [2, h - 5], [w - 5, h - 5]].forEach(function (p) {
      R(g, '#2b1a10', p[0] - 1, p[1] - 1, 4, 4);
      PX(g, '#ffe08a', p[0], p[1]); PX(g, '#8a6512', p[0] + 1, p[1] + 1);
    });
    return c;
  }
  function bakeHatch() {
    var c = cv(108, 30), g = c.getContext('2d');
    R(g, OUT, 0, 0, 108, 30);
    for (var row = 0; row < 4; row++) {
      R(g, row & 1 ? '#8a5a30' : '#7a4a26', 2, 2 + row * 7, 104, 6);
      R(g, '#a9743f', 2, 2 + row * 7, 104, 1);
      DTH(g, '#5c3a21', 3, 3 + row * 7, 102, 4, 4);
      for (var j = 0; j < 5; j++) PX(g, '#4a2c17', 8 + j * 22 + row * 5, 5 + row * 7);
    }
    [10, 52, 96].forEach(function (x) {
      R(g, '#0a0c10', x, 1, 4, 28); R(g, '#4a4f57', x + 1, 2, 2, 26); R(g, '#8a949c', x + 1, 2, 1, 12);
      PX(g, '#e3eaec', x + 1, 3); PX(g, '#e3eaec', x + 1, 24);
    });
    R(g, '#14181e', 44, 11, 20, 10); R(g, '#4a3004', 45, 12, 18, 8); R(g, '#a8761a', 46, 13, 16, 6);
    R(g, '#ffe08a', 47, 13, 14, 1); R(g, '#10161c', 52, 13, 4, 6); PX(g, '#ffe08a', 53, 15);
    DTH(g, '#3a2412', 3, 26, 102, 2, 5);
    return c;
  }
  function bakeBucket() {
    var c = cv(20, 20), g = c.getContext('2d');
    R(g, OUT, 3, 6, 15, 13); R(g, '#6b4226', 4, 7, 13, 11); R(g, '#a9743f', 5, 8, 4, 10); R(g, '#4a2c17', 11, 8, 5, 10);
    DTH(g, '#3a2412', 5, 9, 11, 8, 4);
    R(g, '#4a4f57', 4, 9, 13, 1); R(g, '#4a4f57', 4, 14, 13, 1); PX(g, '#c8ccd2', 6, 9);
    R(g, '#90e0ef', 5, 7, 11, 2); R(g, '#e8fbff', 7, 7, 4, 1);
    R(g, '#3a2412', 7, 2, 7, 1); R(g, '#3a2412', 6, 3, 1, 4); R(g, '#3a2412', 14, 3, 1, 4);
    return c;
  }
  function bakeRack() {
    var c = cv(22, 28), g = c.getContext('2d');
    R(g, OUT, 0, 2, 22, 26);
    R(g, '#4a2c17', 1, 3, 20, 24); R(g, '#6b4226', 2, 4, 18, 22);
    for (var i = 0; i < 3; i++) { R(g, '#8a5a30', 2, 5 + i * 7, 18, 1); }
    for (var b = 0; b < 3; b++) {
      R(g, '#10161c', 5, 8 + b * 7, 6, 6); R(g, '#3a4048', 6, 9 + b * 7, 4, 4); PX(g, '#c8ccd2', 7, 9 + b * 7);
      R(g, '#10161c', 13, 8 + b * 7, 6, 6); R(g, '#3a4048', 14, 9 + b * 7, 4, 4); PX(g, '#c8ccd2', 15, 9 + b * 7);
    }
    R(g, '#8a6512', 9, 4, 3, 21); R(g, '#ffe08a', 10, 5, 1, 18);
    return c;
  }
  function bakeBarrel() {
    var c = cv(18, 24), g = c.getContext('2d');
    R(g, OUT, 1, 2, 16, 21);
    R(g, '#4a2c17', 2, 3, 14, 19); R(g, '#8a5a30', 3, 4, 5, 17); R(g, '#6b4226', 8, 4, 7, 17);
    DTH(g, '#3a2412', 4, 5, 11, 15, 5);
    R(g, '#a9743f', 4, 4, 2, 16); R(g, '#c8935a', 4, 6, 1, 3);
    R(g, '#2b2118', 2, 7, 14, 2); R(g, '#59636b', 2, 7, 14, 1);
    R(g, '#2b2118', 2, 16, 14, 2); R(g, '#59636b', 2, 16, 14, 1);
    R(g, '#3a2412', 4, 2, 10, 2); R(g, '#8a5a30', 5, 2, 8, 1);
    PX(g, '#c8935a', 9, 11); PX(g, '#3a2412', 10, 12); PX(g, '#3a2412', 8, 13);
    return c;
  }
  function bakePowderKeg() {
    var c = cv(18, 20), g = c.getContext('2d');
    R(g, OUT, 1, 2, 16, 17);
    R(g, '#4a6b2c', 2, 3, 14, 15); R(g, '#6ab04c', 3, 4, 5, 13); R(g, '#2b3f18', 12, 4, 3, 13);
    DTH(g, '#2b3f18', 4, 5, 10, 12, 4);
    R(g, '#4a4f57', 2, 5, 14, 2); R(g, '#8a949c', 2, 5, 14, 1);
    R(g, '#4a4f57', 2, 13, 14, 2); R(g, '#8a949c', 2, 13, 14, 1);
    R(g, '#e8d5a7', 6, 9, 6, 4); R(g, '#2b2118', 7, 10, 1, 2); PX(g, '#2b2118', 9, 10); PX(g, '#2b2118', 10, 10); R(g, '#2b2118', 8, 12, 3, 1);
    R(g, '#3a2412', 8, 1, 2, 3); R(g, '#a8761a', 8, 0, 2, 1);
    PX(g, '#ffd166', 9, 0); PX(g, '#ff6b35', 10, 0);
    return c;
  }
  function bakeMuzzle(f) {
    var c = cv(44, 44), g = c.getContext('2d');
    var ray = [16, 20, 13][f], core = [8, 10, 6][f];
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + f * 0.2;
      for (var r = 3; r < ray; r += 2) {
        var x = 22 + Math.cos(a) * r, y = 22 + Math.sin(a) * r;
        R(g, r < ray - 5 ? '#e0a93a' : '#ff9e00', x, y, 2, 2);
      }
    }
    R(g, '#4a3004', 22 - core - 2, 22 - core - 2, core * 2 + 4, core * 2 + 4);
    R(g, '#ffd166', 22 - core, 22 - core, core * 2, core * 2);
    R(g, '#fff6d8', 22 - core + 2, 22 - core + 2, core * 2 - 4, core * 2 - 4);
    R(g, '#ffffff', 20, 20, 4, 4);
    for (var s = 0; s < 10; s++) {
      var ax = (s * 37 + f * 11) % 40 + 2, ay = 6 + (s * 23 + f * 7) % 32;
      if (Math.abs(ax - 22) < 12 && Math.abs(ay - 22) < 12) continue;
      DTH(g, '#b9c4c9', ax, ay, 4, 3, 4);
    }
    return c;
  }
  function bakePuff(f) {
    var c = cv(12, 12), g = c.getContext('2d');
    var lv = 5 - f;
    DTH(g, '#59636b', 1 + f, 2 + f, 10 - f * 2, 8 - f * 2, lv + 2);
    DTH(g, '#b9c4c9', 2 + f, 2 + f, 7 - f, 5 - f, lv);
    DTH(g, '#e3eaec', 3 + f, 3 + f, 4 - f, 3, Math.max(1, lv - 2));
    return c;
  }
  function bakeSplash(f) {
    var c = cv(20, 16), g = c.getContext('2d');
    var hgt = [7, 11, 5][f], spread = [8, 6, 10][f];
    R(g, '#0b2a3a', 2, 13, 16, 2);
    for (var i = 0; i < spread; i++) {
      var x = 10 - spread + i * 2 + (i & 1);
      var hh = Math.max(1, Math.round(hgt * (1 - Math.abs(i - spread / 2) / spread)));
      R(g, i & 1 ? '#e8fbff' : '#9fd8e6', x, 12 - hh, 1, hh);
    }
    R(g, '#e8fbff', 3, 12, 14, 1);
    if (f === 1) { PX(g, '#ffffff', 2, 4); PX(g, '#ffffff', 17, 3); PX(g, '#9fd8e6', 4, 2); PX(g, '#9fd8e6', 15, 5); }
    if (f === 2) { DTH(g, '#9fd8e6', 2, 10, 16, 3, 5); }
    return c;
  }
  function bakeSpark(f) {
    var c = cv(7, 7), g = c.getContext('2d');
    var col = f ? '#fff6d8' : '#ffd166';
    R(g, col, 3, 0, 1, 7); R(g, col, 0, 3, 7, 1);
    PX(g, '#ffffff', 3, 3); PX(g, col, 1, 1); PX(g, col, 5, 1); PX(g, col, 1, 5); PX(g, col, 5, 5);
    if (!f) { PX(g, '#ff9e00', 3, 1); PX(g, '#ff9e00', 1, 3); }
    return c;
  }
  function bakeShot() {
    var c = cv(14, 14), g = c.getContext('2d');
    R(g, OUTB, 2, 2, 10, 10);
    R(g, '#0d1014', 3, 3, 8, 8); R(g, '#2b3036', 4, 4, 6, 6); R(g, '#4a4f57', 5, 4, 4, 4);
    R(g, '#8a949c', 5, 4, 2, 2); PX(g, '#e3eaec', 5, 4); PX(g, '#0d1014', 9, 8); PX(g, '#0d1014', 8, 9);
    return c;
  }
  function bakeCritShot() {
    var c = cv(14, 14), g = c.getContext('2d');
    R(g, OUTB, 1, 1, 12, 12);
    R(g, '#4a3004', 2, 2, 10, 10); R(g, '#a8761a', 3, 3, 8, 8); R(g, '#e0a93a', 4, 4, 6, 6); R(g, '#ffe08a', 5, 4, 3, 2);
    PX(g, '#ffffff', 5, 4); PX(g, '#8a6512', 9, 9);
    DTH(g, '#ffd166', 0, 0, 14, 2, 3); DTH(g, '#ffd166', 0, 12, 14, 2, 3);
    return c;
  }
  function bakeChainShot() {
    var c = cv(24, 12), g = c.getContext('2d');
    R(g, OUTB, 1, 2, 8, 8); R(g, '#2b3036', 2, 3, 6, 6); R(g, '#8a949c', 3, 3, 2, 2);
    R(g, OUTB, 15, 2, 8, 8); R(g, '#2b3036', 16, 3, 6, 6); R(g, '#8a949c', 17, 3, 2, 2);
    for (var i = 8; i < 15; i += 2) { PX(g, '#59636b', i, 5 + (i & 1)); PX(g, '#c8ccd2', i, 5 + (i & 1)); PX(g, '#59636b', i, 6 + (i & 1)); }
    return c;
  }
  function bakeFireBomb(kind) {
    var c = cv(16, 16), g = c.getContext('2d');
    R(g, OUT, 3, 4, 11, 11);
    R(g, kind === 'blunder' ? '#8a6512' : '#2b3036', 4, 5, 9, 9);
    R(g, kind === 'blunder' ? '#e0a93a' : '#4a4f57', 5, 5, 4, 6);
    R(g, kind === 'blunder' ? '#ffe08a' : '#8a949c', 5, 5, 2, 2);
    DTH(g, kind === 'blunder' ? '#a8761a' : '#0d1014', 7, 8, 6, 6, 5);
    R(g, '#10161c', 6, 3, 5, 3); R(g, '#a8761a', 7, 2, 3, 2);
    PX(g, '#ffd166', 8, 0); PX(g, '#ff6b35', 9, 1); PX(g, '#fff6d8', 8, 1);
    return c;
  }
  function bakeKeg() {
    var c = cv(18, 20), g = c.getContext('2d');
    R(g, OUT, 1, 2, 16, 17); R(g, '#4a6b2c', 2, 3, 14, 15); R(g, '#6ab04c', 3, 4, 5, 13); DTH(g, '#2b3f18', 4, 5, 10, 12, 4);
    R(g, '#4a4f57', 2, 5, 14, 2); R(g, '#8a949c', 2, 5, 14, 1); R(g, '#4a4f57', 2, 14, 14, 2); R(g, '#8a949c', 2, 14, 14, 1);
    R(g, '#e8d5a7', 6, 9, 6, 4); R(g, '#2b2118', 8, 10, 1, 2); PX(g, '#2b2118', 9, 10); R(g, '#2b2118', 8, 12, 3, 1);
    R(g, '#3a2412', 8, 1, 2, 3); PX(g, '#ffd166', 9, 0); PX(g, '#ff6b35', 10, 1);
    return c;
  }
  function bakeRings() {
    return [[26, 12], [40, 18], [56, 24]].map(function (sz) {
      var c = cv(sz[0], sz[1]), g = c.getContext('2d'), cx = sz[0] / 2, cy = sz[1] / 2;
      for (var a = 0; a < Math.PI * 2; a += 0.05) {
        var x = cx + Math.cos(a) * (sz[0] / 2 - 3), y = cy + Math.sin(a) * (sz[1] / 2 - 2);
        if (Math.abs(x - cx) > 2 || y > cy) PX(g, (a * 10 | 0) & 1 ? '#ffffff' : '#caf0f8', x, y);
      }
      DTH(g, '#e8fbff', cx - sz[0] / 4, cy - 1, sz[0] / 2, 2, 4);
      for (var s = 0; s < 6; s++) PX(g, '#ffffff', cx + Math.cos(s * 1.1) * sz[0] / 3, cy + Math.sin(s * 1.7) * sz[1] / 3);
      return c;
    });
  }
  function bakeReticle() {
    var c = cv(35, 35), g = c.getContext('2d');
    DTH(g, '#0b2a3a', 2, 2, 31, 31, 3);
    R(g, '#10161c', 0, 16, 35, 3); R(g, '#10161c', 16, 0, 3, 35);
    R(g, '#fff6d8', 0, 17, 11, 1); R(g, '#fff6d8', 24, 17, 11, 1);
    R(g, '#fff6d8', 17, 0, 1, 11); R(g, '#fff6d8', 17, 24, 1, 11);
    for (var i = 0; i < 16; i++) { PX(g, '#c9a227', i, 17); PX(g, '#c9a227', 34 - i, 17); }
    R(g, '#10161c', 12, 12, 11, 11); R(g, '#0b2a3a', 13, 13, 9, 9); R(g, '#fff6d8', 14, 15, 7, 1); R(g, '#fff6d8', 14, 19, 7, 1); R(g, '#fff6d8', 15, 14, 1, 7); R(g, '#fff6d8', 19, 14, 1, 7);
    R(g, '#ffe08a', 16, 16, 3, 3); PX(g, '#ffffff', 17, 16); PX(g, '#ffffff', 16, 17);
    [[0, 0], [31, 0], [0, 31], [31, 31]].forEach(function (p) { R(g, '#10161c', p[0], p[1], 4, 4); R(g, '#c9a227', p[0] + 1, p[1] + 1, 2, 2); });
    return c;
  }
  function bakeVignette(level) {
    var c = cv(W, H), g = c.getContext('2d');
    var band = level === 2 ? 34 : 22;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d >= band) continue;
      var lv = Math.round((1 - d / band) * 13) + (level === 2 ? 3 : 0);
      if (BAY[(y & 3) * 4 + (x & 3)] < lv) PX(g, d < band * 0.3 ? '#e8503a' : d < band * 0.6 ? '#a4161a' : '#6a0a0a', x, y);
    }
    var seed = 1234;
    for (var s = 0; s < 46; s++) { seed = (seed * 1664525 + 1013904223) >>> 0; var fx = seed % W; seed = (seed * 1664525 + 1013904223) >>> 0; var fy = seed % H; R(g, '#a4161a', fx, fy, 2 + (s & 1), 1); }
    return c;
  }
  function bakeBrace() {
    var c = cv(W, H), g = c.getContext('2d');
    var BRS = ['#4a3004', '#a8761a', '#e0a93a', '#ffe8a8'];
    function corner(x, y, sx, sy) {
      for (var i = 0; i < 22; i++) {
        R(g, BRS[1], x + (sx > 0 ? i : -i), y, 1, 3); R(g, BRS[1], x, y + (sy > 0 ? i : -i), 3, 1);
        if (i < 18) { R(g, BRS[3], x + (sx > 0 ? i + 4 : -i - 4), y, 1, 1); R(g, BRS[3], x, y + (sy > 0 ? i + 4 : -i - 4), 1, 1); }
      }
      R(g, BRS[0], x - 2, y - 2, 5, 5); PX(g, BRS[2], x, y); PX(g, BRS[3], x, y);
    }
    corner(3, 3, 1, 1); corner(W - 4, 3, -1, 1); corner(3, H - 4, 1, -1); corner(W - 4, H - 4, -1, -1);
    DTH(g, '#e0a93a', 0, 0, W, 2, 3); DTH(g, '#a8761a', 0, H - 2, W, 2, 3);
    DTH(g, '#e0a93a', 0, 0, 2, H, 3); DTH(g, '#a8761a', W - 2, 0, 2, H, 3);
    return c;
  }
  function ensureArt() {
    if (SPR.ready) return;
    SPR.ready = true;
    SPR.bar = { boss: barFrame(210, 14), hull: barFrame(144, 14), brace: barFrame(78, 14), fire: barFrame(198, 14) };
    SPR.over = { boss: barOverlay(210, 14), hull: barOverlay(144, 14), brace: barOverlay(78, 14), fire: barOverlay(198, 14) };
    SPR.fill = {};
    Object.keys(RAMP).forEach(function (k) {
      SPR.fill[k] = { boss: segFill(210, 14, k), hull: segFill(144, 14, k), brace: segFill(78, 14, k), fire: segFill(198, 14, k) };
    });
    SPR.plate = {};
    ['sel', 'idle', 'fire', 'brace'].forEach(function (k) { SPR.plate[k] = plate(98, 16, k); });
    SPR.smallPlate = {};
    ['fire', 'brace'].forEach(function (k) { SPR.smallPlate[k] = plate(68, 16, k); });
    SPR.hatch = bakeHatch(); SPR.bucket = bakeBucket(); SPR.rack = bakeRack(); SPR.powder = bakePowderKeg(); SPR.barrel = bakeBarrel();
    SPR.muzzle = [bakeMuzzle(0), bakeMuzzle(1), bakeMuzzle(2)];
    SPR.puff = [bakePuff(0), bakePuff(1), bakePuff(2), bakePuff(3)];
    SPR.splash = [bakeSplash(0), bakeSplash(1), bakeSplash(2)];
    SPR.spark = [bakeSpark(0), bakeSpark(1)];
    SPR.shot = bakeShot(); SPR.crit = bakeCritShot(); SPR.chain = bakeChainShot();
    SPR.fire = bakeFireBomb('fire'); SPR.blunder = bakeFireBomb('blunder');
    SPR.rings = bakeRings(); SPR.reticle = bakeReticle();
    SPR.flash = [null, bakeVignette(1), bakeVignette(2)]; SPR.brace = bakeBrace();
    SPR.keg = bakeKeg();
    SPR.flame = [bakeFlame(0), bakeFlame(1), bakeFlame(2), bakeFlame(3)];
  }
  function bakeFlame(f) {
    var c = cv(12, 12), g = c.getContext('2d');
    var hh = [7, 9, 6, 8][f];
    for (var i = 0; i < 6; i++) {
      var x = 3 + i, h = Math.max(1, hh - ((i > 2 ? i - 2 : 2 - i) * 2));
      R(g, i & 1 ? '#ff6b35' : '#f08a1c', x, 10 - h, 1, h);
      if (h > 3) R(g, '#ffd166', x, 10 - h + 1, 1, 2);
    }
    R(g, '#fff6d8', 5, 5, 2, 3); PX(g, '#ffffff', 6, 4);
    DTH(g, '#b9c4c9', 2, 2, 8, 4, 2);
    return c;
  }

  function drawStationGear(ctx, cam) {
    ensureArt();
    var st = myStation();
    var firing = B.reload > 0 && B.reload > 0.34;
    if (st === 'center') {
      /* iron-bound repair hatch, swab bucket and a powder keg on the planks */
      ctx.drawImage(SPR.hatch, 186 + cam, 236);
      ctx.drawImage(SPR.bucket, 226 + cam, 224);
      ctx.drawImage(SPR.powder, 278 + cam, 246);
      ctx.drawImage(SPR.barrel, 166 + cam, 242);
      ctx.drawImage(SPR.rack, 298 + cam, 244);
      /* water sloshing through the hatch seam, solid dithered pixels */
      var sl = Math.sin(B.t * 3) * 2;
      for (var w = 0; w < 8; w++) {
        var wx = 196 + cam + w * 11, wy = 266 + (w & 1) + (Math.sin(B.t * 4 + w) > 0 ? 1 : 0);
        R(ctx, w % 3 ? '#2a9dbf' : '#9aeef4', wx, wy, 4, 1);
      }
      R(ctx, '#9aeef4', 228 + cam + sl, 240, 2, 1);
    } else {
      /* the gun on the near rail: port points out to the left, starboard to the right.
         Scaled down and set on the planks so its carriage sits on the deck, with the
         barrel over the bulwark instead of hanging off the hull. */
      var left = st === 'port';
      var SC = 0.75;
      var x = (left ? 166 : 242) + (cam || 0);
      var y = 248;
      ctx.save();
      ctx.translate(x + (left ? 96 * SC : 0), y);
      ctx.scale(left ? -SC : SC, SC);
      /* two-frame barrel recoil: short on the first frame, long on the second */
      var rec = firing ? 4 : 0;
      if (B.recoil > 0) rec += (B.recoil > 0.07 ? 7 : 4);
      if (rec) ctx.translate(left ? -rec : rec, 0);
      ctx.drawImage(Px.cannon(), 0, 0);
      /* fuse burning in the touch hole */
      var spark = Math.sin(B.t * 30) > 0 ? '#ffd166' : '#ff6b35';
      ctx.fillStyle = spark;
      ctx.fillRect(left ? 84 : 10, 10, 2, 2);
      ctx.restore();
      /* baked muzzle star and grey smoke puffs in screen space so every pixel stays square */
      var mx = left ? 174 : 306, my = 263;
      if (firing) ctx.drawImage(SPR.muzzle[B.reload > 0.43 ? 0 : B.reload > 0.38 ? 1 : 2], mx - 22, my - 22);
      for (var s = 0; s < 5; s++) {
        var life = (B.t * 0.9 + s * 0.21) % 1;
        var sxp = mx + (left ? -1 : 1) * (8 + life * 28) + Math.sin(life * 5 + s) * 5;
        var syp = my - 6 - life * 36;
        ctx.drawImage(SPR.puff[(s + (B.t * 8 | 0)) & 3], Math.round(sxp - 6), Math.round(syp - 6));
      }
      /* deck props beside the carriage: shot rack and swab bucket, both grounded */
      ctx.drawImage(SPR.rack, (left ? 246 : 138) + cam, 242);
      ctx.drawImage(SPR.bucket, (left ? 142 : 238) + cam, 256);
      /* expanding baked smoke / spray ring at the muzzle */
      if (B.ring > 0) {
        var rk = Math.max(0, Math.min(0.999, 1 - B.ring / 0.24));
        var ri = rk < 0.34 ? 0 : rk < 0.72 ? 1 : 2;
        var ring = SPR.rings[ri];
        ctx.drawImage(ring, Math.round((B.ringX || 116) - ring.width / 2), Math.round(210 - ring.height / 2));
        ctx.fillStyle = B.ammoCol || '#cfd8dc';
        ctx.fillRect(Math.round((B.ringX || 116)) - 1, 209, 2, 2);
      }
    }
  }

  function drawCrewGhosts(ctx, cam) {
    var list = stationDefs();
    var sel = myStation();
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.pid === myId()) continue;      /* the captain at the wheel is you */
      var x = { port: 142, center: 240, starboard: 340 }[d.station] || 240;
      var bob = Math.round(Math.sin(B.t * 3 + i) * 1);
      var frames = null;
      try { frames = window.Cosmetics ? Cosmetics.artFor(d.cosmetics) : (window.Art ? Art.pirate : null); } catch (e) { frames = null; }
      var img = frames && frames.down && (frames.down[0] || frames.down[1]);
      ctx.save();
      ctx.globalAlpha = d.pid === myId() ? 1 : 0.72;
      if (img) ctx.drawImage(img, 0, 0, 48, 64, Math.round(x + cam - 16), Math.round(244 + bob), 32, 40);
      ctx.globalAlpha = 1;
      ctx.restore();
      var nm = String(d.name || 'PIRATE').slice(0, 12);
      var tw = Art.textWidth(nm);
      Art.panel(ctx, x + cam - tw / 2 - 5, 228 + bob, tw + 10, 13, d.station === sel ? 'parch' : 'dark');
      Art.text(ctx, nm, x + cam, 232 + bob, { color: d.station === sel ? 'ink' : 'teal', align: 'center', shadow: d.station === sel ? null : 'dark' });
    }
  }

  function drawAim(ctx, cam) {
    var bx = 240 + cam, y = LANE_Y[B.aim] + 6;
    ctx.drawImage(SPR.reticle, Math.round(bx - 17), Math.round(y - 17));
    /* a crisp sight line from the 3/4 ship's gunwale (solid pixels, no dots) */
    var sx0 = myStation() === 'port' ? 150 : myStation() === 'starboard' ? 186 : 166, sy0 = 226;
    for (var i = 0; i <= 120; i++) {
      var t = i / 120, px = sx0 + (bx - sx0) * t, py = sy0 + (y - sy0) * t;
      if (t > 0.86) break;
      ctx.fillStyle = '#14100c'; ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
    }
    for (var j = 0; j <= 120; j++) {
      var u = j / 120, qx = sx0 + (bx - sx0) * u, qy = sy0 + (y - sy0) * u;
      if (u > 0.86) break;
      ctx.fillStyle = j % 16 < 8 ? '#fff3b0' : '#f9c74f'; ctx.fillRect(Math.round(qx), Math.round(qy), 1, 1);
    }
  }

  /* Mobile command bar: never sits under the DOM D-pad / A-B pads. Landscape docks it in the gap
     between the two pads; portrait docks a two-row bar just above them, below the 480x320 action. */
  var STATION_SHORT = { port: 'PORT', center: 'REPAIR', starboard: 'STBD' };
  function touchPads() {
    if (!(window.Viewport && Viewport.mobile)) return null;
    var scr = document.getElementById('screen'); if (!scr) return null;
    var sr = scr.getBoundingClientRect(); if (!sr.width || !sr.height) return null;
    var sx = Viewport.w / sr.width, sy = Viewport.h / sr.height;
    function loc(id) {
      var el = document.getElementById(id); if (!el) return null;
      if (getComputedStyle(el).display === 'none') return null;
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return null;
      return { l: (r.left - sr.left) * sx - (B.ox || 0), r: (r.right - sr.left) * sx - (B.ox || 0), t: (r.top - sr.top) * sy - (B.oy || 0), b: (r.bottom - sr.top) * sy - (B.oy || 0) };
    }
    return { portrait: !!Viewport.portrait, dp: loc('dpad'), ab: loc('abtns') };
  }
  function braceLabel() { return B.captain === 'gilded' ? 'WATER [B]' : B.captain === 'shadow' ? 'LAMP [B]' : 'BRACE [B]'; }
  function commandHint(toes) {
    if (B.captain === 'gilded') return '[B] THROW WATER - RUSTS THE GOLD PLATING';
    if (B.captain === 'shadow') return '[B] RAISE THE LANTERN - BURNS THE SHADOW';
    if (B.captain === 'ashen') return B.ashOpen > 0 ? '[A] CENTRE: CUTLASS COMBO -35' : (B.fire > 1 ? '[A] CENTRE: DOUSE THE FIRE' : '[A] CENTRE: REPAIR HULL');
    return toes === 'center' ? 'BUCKET WATER OVER THE HULL  +6' : 'TRAIN THE GUN   [A] FIRE   [B] BRACE';
  }
  function commandBarLayout() {
    var tp = touchPads();
    if (!tp) return null;
    var toes = myStation();
    var fireCol = toes === 'center' ? 'REPAIR [A]' : 'FIRE [A]';
    var bLabel = braceLabel();
    if (tp.portrait) {
      var barW = W - 16, bx = 8, pad = 6, gap = 6, rowH = 50;
      var h = pad * 2 + rowH * 2 + gap;
      var bottom = (tp.dp ? tp.dp.t : (tp.ab ? tp.ab.t : 474)) - 8;
      var y = Math.round(bottom - h);
      if (y < 334) y = 334;
      var innerX = bx + pad, innerW = barW - pad * 2;
      var stW = Math.floor((innerW - gap * 2) / 3);
      var btns = [];
      for (var i = 0; i < 3; i++) {
        var st = STATIONS[i];
        btns.push({ label: STATION_LABEL[st], x: innerX + i * (stW + gap), y: y + pad, w: stW, h: rowH, act: 'station', index: i, sel: st === toes, scale: 2 });
      }
      var fw = Math.floor((innerW - gap) / 2);
      btns.push({ label: fireCol, x: innerX, y: y + pad + rowH + gap, w: fw, h: rowH, act: 'fire', scale: 2 });
      btns.push({ label: bLabel, x: innerX + fw + gap, y: y + pad + rowH + gap, w: innerW - fw - gap, h: rowH, act: 'brace', scale: 2 });
      return { portrait: true, x: bx, y: y, w: barW, h: h, buttons: btns, hint: null };
    }
    var left = tp.dp ? tp.dp.r + 6 : 6;
    var right = tp.ab ? tp.ab.l - 6 : W - 6;
    var bx2 = Math.round(left), bw = Math.max(160, Math.round(right - left));
    if (bw < 220) { bx2 = 6; bw = W - 12; }
    var pad2 = 4, gap2 = bw < 320 ? 2 : 4, bh = bw < 320 ? 34 : 36;
    var innerX2 = bx2 + pad2, innerW2 = bw - pad2 * 2;
    var fireW = Math.max(40, Math.min(58, Math.floor(bw * 0.145)));
    var stW2 = Math.floor((innerW2 - gap2 * 4 - fireW * 2) / 3);
    if (stW2 < 38) stW2 = 38;
    var y2 = bw < 320 ? 260 : 256;
    var h2 = 5 + bh + 14;
    var compact = stW2 < 62;
    var btns2 = [], cx = innerX2;
    for (var j = 0; j < 3; j++) {
      var st2 = STATIONS[j];
      btns2.push({ label: compact ? STATION_SHORT[st2] : STATION_LABEL[st2], x: cx, y: y2 + 5, w: stW2, h: bh, act: 'station', index: j, sel: st2 === toes, scale: 1 });
      cx += stW2 + gap2;
    }
    btns2.push({ label: compact ? (toes === 'center' ? 'FIX' : 'FIRE') : fireCol, x: cx, y: y2 + 5, w: fireW, h: bh, act: 'fire', scale: 1 });
    cx += fireW + gap2;
    var bwid = Math.max(40, innerX2 + innerW2 - cx);
    btns2.push({ label: compact ? (B.captain === 'gilded' ? 'WATER' : B.captain === 'shadow' ? 'LAMP' : 'BRACE') : bLabel, x: cx, y: y2 + 5, w: Math.min(70, bwid), h: bh, act: 'brace', scale: 1 });
    return { portrait: false, x: bx2, y: y2, w: bw, h: h2, buttons: btns2, hint: bw >= 330 ? commandHint(toes) : null };
  }
  function drawBarButton(ctx, b) {
    Art.panel(ctx, b.x, b.y, b.w, b.h, 'hud');
    if (b.sel) {
      ctx.fillStyle = '#d4a84f';
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 1); ctx.fillRect(b.x + 2, b.y + b.h - 3, b.w - 4, 1);
      ctx.fillRect(b.x + 2, b.y + 2, 1, b.h - 4); ctx.fillRect(b.x + b.w - 3, b.y + 2, 1, b.h - 4);
    }
    var sc = b.scale || 1;
    var ty = b.y + Math.round((b.h - (sc === 2 ? 14 : 8)) / 2);
    Art.text(ctx, b.label, b.x + Math.round(b.w / 2), ty, { color: b.sel ? 'brass' : (b.act === 'fire' || b.act === 'brace' ? '#fff6d8' : 'bone'), align: 'center', scale: sc, shadow: 'dark' });
  }
  function drawMobileCommandBar(ctx, L) {
    Art.panel(ctx, L.x, L.y, L.w, L.h, 'parch');
    for (var i = 0; i < L.buttons.length; i++) {
      var b = L.buttons[i];
      drawBarButton(ctx, b);
      B.barHits.push({ x: b.x, y: b.y - 2, w: b.w, h: b.h + (L.portrait ? 6 : 4), act: b.act, index: b.index });
    }
    if (L.hint) Art.text(ctx, L.hint, L.x + Math.round(L.w / 2), L.y + 5 + L.buttons[0].h + 3, { color: 'ink', align: 'center' });
  }

  function drawHUD(ctx) {
    ensureArt();
    var boss = B.v.boss || { hp: 0, maxHp: 1 };
    var frac = Math.max(0, Math.min(1, boss.hp / (boss.maxHp || 1)));
    var blink = Math.sin(B.banner * 9) > 0;
    B.hudRects = { sos: HUD.sos, boss: HUD.boss, hull: HUD.hull, counter: HUD.counter, status: null, ammo: HUD.ammo, keg: null };
    /* GBA SOS plaque, gold drop shadow on the numbers */
    Art.panel(ctx, HUD.sos.x, HUD.sos.y, HUD.sos.w, HUD.sos.h, 'parch');
    Art.text(ctx, '[!] CREW SOS', HUD.sos.x + 10, HUD.sos.y + 5, { color: blink ? 'red' : 'ink', shadow: null });
    Art.text(ctx, B.bossName, HUD.sos.x + 10, HUD.sos.y + 16, { color: 'brown', shadow: null });
    var defenders = Crew.defendersOf(B.v.id).length;
    Art.text(ctx, defenders + ' AT THE GUNS', HUD.sos.x + HUD.sos.w - 10, HUD.sos.y + 16, { color: 'ink', align: 'right', shadow: null });
    /* boss health in a dark frame */
    Art.panel(ctx, HUD.boss.x, HUD.boss.y, HUD.boss.w, HUD.boss.h, 'dark');
    Art.text(ctx, B.captain ? B.bossName : B.bossType === 'kraken' ? 'THE KRAKEN' : B.bossType === 'megalodon' ? B.bossName : 'SKELETON SLOOP', 260, 9, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, 466, 9, { color: 'gold', align: 'right', shadow: 'dark' });
    /* boss health: timber trough, textured four-tone fill, brass caps and segment ticks */
    var bbx = 258, bby = 20;
    ctx.drawImage(SPR.bar.boss, bbx, bby);
    var bfk = frac > 0.5 ? 'green' : frac > 0.22 ? 'gold' : 'orange';
    var bsw = Math.max(0, Math.round((210 - 6) * frac));
    if (bsw > 0) {
      ctx.drawImage(SPR.fill[bfk].boss, 3, 0, bsw, 14, bbx + 3, bby, bsw, 14);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(bbx + 3 + bsw - 1, bby + 4, 1, 6);
      ctx.fillStyle = '#2b1a10'; ctx.fillRect(bbx + 3 + bsw, bby + 4, 1, 6);
    }
    ctx.drawImage(SPR.over.boss, bbx, bby);

    /* our hull */
    var hull = boss.sloopHp || 0, maxHull = boss.maxSloopHp || 100;
    var hf = Math.max(0, Math.min(1, hull / maxHull));
    Art.panel(ctx, HUD.hull.x, HUD.hull.y, HUD.hull.w, HUD.hull.h, 'dark');
    Art.text(ctx, ((specNow().klass || 'sloop') + ' HULL').toUpperCase(), HUD.hull.x + 6, HUD.hull.y + 4, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, Math.max(0, Math.ceil(hull)) + '/' + maxHull, HUD.hull.x + HUD.hull.w - 6, HUD.hull.y + 4, { color: hf < 0.35 ? 'red' : 'white', align: 'right', shadow: 'dark' });
    ctx.drawImage(SPR.bar.hull, 12, 54);
    var hfk = hf > 0.5 ? 'cyan' : hf > 0.25 ? 'gold' : 'orange';
    var hsw = Math.max(0, Math.round((144 - 6) * hf));
    if (hsw > 0) {
      ctx.drawImage(SPR.fill[hfk].hull, 3, 0, hsw, 14, 15, 54, hsw, 14);
      ctx.fillStyle = '#f4fdff'; ctx.fillRect(15 + hsw - 1, 58, 1, 6);
    }
    ctx.drawImage(SPR.over.hull, 12, 54);

    /* counter meter: brace, water or lantern, one per captain */
    var bLabel = braceLabel();
    var bCd = B.captain === 'gilded' ? B.waterCd : B.captain === 'shadow' ? B.lanternCd : B.braceCd;
    var bMax = B.captain === 'gilded' ? 9 : B.captain === 'shadow' ? 8 : 3;
    Art.panel(ctx, HUD.counter.x, HUD.counter.y, HUD.counter.w, HUD.counter.h, 'dark');
    Art.text(ctx, bLabel, HUD.counter.x + 6, HUD.counter.y + 4, { color: bCd > 0 ? 'grey' : 'white', shadow: 'dark' });
    ctx.drawImage(SPR.bar.brace, 174, 54);
    var bf = bCd > 0 ? 1 - bCd / bMax : 1;
    var bfk2 = (B.braceT > 0 || B.capRust > 0 || B.capLit > 0) ? 'gold' : 'teal';
    var bsw2 = Math.max(0, Math.round((78 - 6) * Math.max(0, Math.min(1, bf))));
    if (bsw2 > 0) {
      ctx.drawImage(SPR.fill[bfk2].brace, 3, 0, bsw2, 14, 177, 54, bsw2, 14);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(177 + bsw2 - 1, 58, 1, 6);
    }
    ctx.drawImage(SPR.over.brace, 174, 54);

    /* status slot (row 2, right): ashen fire meter / gilded soak / shadow lantern / keg lane cue */
    var cue = null;
    if (B.captain === 'ashen') {
      if (B.fire > 0) cue = { label: 'FIRE!', col: blink ? 'red' : 'gold', right: Math.round(B.fire) + '%', bar: Math.min(1, B.fire / 100) };
      else cue = { label: B.ashOpen > 0 ? '[A] CUTLASS COMBO -35' : 'FIRE OUT', col: 'teal', right: B.ashOpen > 0 ? 'BOARD!' : 'DECK SAFE', bar: 0 };
    } else if (B.captain === 'gilded' && B.capRust > 0) {
      cue = { label: 'SOAKED - GOLD RUSTS', col: 'teal', right: Math.ceil(B.capRust) + 'S', bar: 0 };
    } else if (B.captain === 'shadow' && B.capLit > 0) {
      cue = { label: 'LANTERN LIT - SHADOW BURNS', col: 'gold', right: Math.ceil(B.capLit) + 'S', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'charge') {
      cue = { label: 'JAWS! AIM CENTRE LANE', col: 'gold', right: 'FIRE [A]', bar: 0 };
    } else if (B.bossType === 'kraken' && B.tentacles) {
      cue = { label: 'TENTACLES UP - AIM THE SLAM', col: 'teal', right: 'FIRE [A]', bar: 0 };
    } else if (B.keg) {
      cue = { label: 'KEG IN LANE ' + (B.keg.lane + 1), col: 'green', right: 'AIM + FIRE [A]', bar: 0 };
    }
    if (cue) {
      var sx0 = HUD.status.x, sy0 = HUD.status.y;
      B.hudRects.status = HUD.status;
      Art.panel(ctx, sx0, sy0, HUD.status.w, HUD.status.h, 'dark');
      Art.text(ctx, cue.label, sx0 + 6, sy0 + 5, { color: cue.col, shadow: 'dark' });
      Art.text(ctx, cue.right, sx0 + HUD.status.w - 6, sy0 + 5, { color: cue.col === 'teal' ? 'white' : 'gold', align: 'right', shadow: 'dark' });
      if (cue.bar > 0) {
        /* ashen fire: timber trough with a hot four-tone fill; FIRE! cue lives in this chip, not over the sea */
        ctx.drawImage(SPR.bar.fire, sx0 + 6, sy0 + 13);
        var fsw = Math.max(0, Math.round((198 - 6) * cue.bar));
        if (fsw > 0) {
          ctx.drawImage(SPR.fill.orange.fire, 3, 0, fsw, 14, sx0 + 9, sy0 + 13, fsw, 14);
          ctx.fillStyle = '#fff6d8'; ctx.fillRect(sx0 + 9 + fsw - 1, sy0 + 17, 1, 6);
        }
        ctx.drawImage(SPR.over.fire, sx0 + 6, sy0 + 13);
      }
    }

    /* crow's nest kegs: a live [K] action on row 3, aligned with the ammo strip */
    if (window.Arc && Arc.kegs() > 0) {
      var kx0 = HUD.keg.x, ky0 = HUD.keg.y;
      B.hudRects.keg = HUD.keg;
      Art.panel(ctx, kx0, ky0, HUD.keg.w, HUD.keg.h, 'parch');
      Art.text(ctx, '[K] FIRE KEG', kx0 + 6, ky0 + 6, { color: 'red', shadow: null });
      Art.text(ctx, (Arc.kegFmt ? Arc.kegFmt(Arc.kegs()) : String(Arc.kegs())) + ' IN NEST', kx0 + HUD.keg.w - 6, ky0 + 6, { color: 'brown', align: 'right', shadow: null });
      if (B.phase === 'fight') {
        /* invisible hit pad enlarged to at least 46 CSS px so touch screens can tap the chip */
        var kScr = document.getElementById('screen'), kRect = kScr ? kScr.getBoundingClientRect() : null;
        var kCss = (kRect && kRect.width && window.Viewport && Viewport.w) ? (kRect.width / Viewport.w) : 1;
        var kH = Math.max(HUD.keg.h, Math.ceil(46 / Math.max(0.2, kCss)));
        B.barHits.push({ x: kx0, y: Math.round(ky0 - (kH - HUD.keg.h) / 2), w: HUD.keg.w, h: kH, act: 'keg' });
      }
    }

    /* loaded shot and the three special drums, with a clickable [C] chip */
    if (window.Ammo) { try { Ammo.draw(ctx, HUD.ammo.x, HUD.ammo.y, B.barHits); } catch (e) { } }

    /* command bar: mobile uses the pad-safe layout; desktop keeps the aged parchment strip */
    var barLay = commandBarLayout();
    if (barLay) {
      drawMobileCommandBar(ctx, barLay);
    } else {
      Art.panel(ctx, 4, 278, 472, 38, 'parch');
      var toes = myStation();
      STATIONS.forEach(function (st, i) {
        var bx = 12 + i * 104, by = 284, selc = st === toes;
        ctx.drawImage(SPR.plate[selc ? 'sel' : 'idle'], bx, by);
        Art.text(ctx, STATION_LABEL[st], bx + 49, by + 5, { color: selc ? '#fff6d8' : 'ink', align: 'center', shadow: selc ? 'dark' : null });
        /* hit pad: 32 buffer px tall = 64 CSS px at the desktop 2x scale */
        B.barHits.push({ x: bx - 2, y: by - 8, w: 102, h: 32, act: 'station', index: i });
      });
      /* fire / repair and brace buttons: beveled brass-studded plates */
      var fireCol = toes === 'center' ? 'REPAIR [A]' : 'FIRE [A]';
      ctx.drawImage(SPR.smallPlate.fire, 324, 284);
      Art.text(ctx, fireCol, 358, 289, { color: 'white', align: 'center', shadow: 'dark' });
      B.barHits.push({ x: 322, y: 276, w: 72, h: 32, act: 'fire' });
      ctx.drawImage(SPR.smallPlate.brace, 398, 284);
      Art.text(ctx, bLabel, 432, 289, { color: 'white', align: 'center', shadow: 'dark' });
      B.barHits.push({ x: 396, y: 276, w: 72, h: 32, act: 'brace' });
      Art.text(ctx, commandHint(toes), 240, 303, { color: 'ink', align: 'center', shadow: null });
    }

    /* floating damage numbers */
    for (var i = 0; i < B.floats.length; i++) {
      var f = B.floats[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.max));
      Art.text(ctx, f.text, f.x, f.y, { color: f.color === 'white' ? '#fff6d8' : f.color, align: 'center', shadow: 'dark' });
      ctx.globalAlpha = 1;
    }
  }

  /* ---- top-docked SOS / result ribbons: the same compact ribbon grammar as the Group A horizon frays ---- */
  function drawRibbonAt(ctx, vw, vh, spec) {
    if (!(window.Horizon && Horizon.ribbon)) return null;
    var hot = [], ox = B.ox || 0, oy = B.oy || 0;
    var G = { vw: vw, vh: vh, port: !!(window.Viewport && Viewport.portrait) };
    ctx.save();
    ctx.translate(0, oy);
    var r = Horizon.ribbon(ctx, G, spec, hot);
    ctx.restore();
    /* ribbon hot rects arrive in band coordinates (y from the band top, translated by oy when drawn):
       handleTap already subtracts ox and oy, so only the x offset needs removing */
    for (var i = 0; i < hot.length; i++) { hot[i].x -= ox; B.hotspots.push(hot[i]); }
    if (r) { r.y += oy; for (var b = 0; b < (r.buttons || []).length; b++) r.buttons[b].y += oy; r.btn = (r.buttons && r.buttons[0]) || null; }
    return r;
  }
  function drawIntro(ctx, vw, vh) {
    var list = stationDefs();
    var hint = (window.Viewport && Viewport.hint) ? Viewport.hint('[<] [>] PICK A STATION   [A] FIRE', 'PICK A STATION   FIRE') : '[<] [>] PICK A STATION   [A] FIRE';
    return drawRibbonAt(ctx, vw, vh, {
      title: '[!] CREW SOS - ' + B.bossName,
      line2: 'THE CREW ANSWERS THE CALL',
      portLines: ['THE CREW ANSWERS THE CALL'],
      note: list.length + ' PIRATE' + (list.length === 1 ? '' : 'S') + ' AT THE STATIONS - ' + hint,
      buttons: []
    });
  }

  function drawResult(ctx, vw, vh) {
    var win = B.win;
    var spec;
    if (win) {
      spec = {
        title: 'SHIP SAVED!',
        line2: 'THE ' + B.bossName + ' FALLS BACK INTO THE DEEP',
        note: 'BONUS LOOT ON DECK - HEROISM GOLD AND REP FOR EVERY DEFENDER',
        buttons: [{ label: 'CONTINUE', primary: true, fn: function () { B.done = true; } }]
      };
    } else {
      spec = {
        title: 'SLOOP OVERRUN',
        line2: 'THE ' + B.bossName + ' TORE ONE PIECE OF CARGO FREE',
        note: 'THE ' + String(specNow().klass || 'sloop').toUpperCase() + ' LIMPS HOME AT HALF SPEED - THE VOYAGE IS NOT LOST',
        bad: true,
        buttons: [{ label: 'CONTINUE', primary: true, fn: function () { B.done = true; } }]
      };
    }
    return drawRibbonAt(ctx, vw, vh, spec);
  }

  function draw(ctx) {
    B.hotspots = []; B.barHits = [];
    if (!B.open) return B.hotspots;
    ctx.imageSmoothingEnabled = false;
    ensureArt();
    var cam = Math.round(B.camX || 0);
    var wr = window.Px ? Px.weatherFor(B.v) : 'clear';
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    var ox = Math.max(0, Math.round((vw - W) / 2)), oy = Math.max(0, Math.round((vh - H) / 2));
    B.ox = ox; B.oy = oy;
    var shake = B.shake > 0 ? Math.round(rnd(B.shake) - B.shake / 2) : 0;
    /* 3/4 OPEN-OCEAN ENCOUNTER: flat GBA sea fills the screen, player and foe ride it as 3-layer 3/4 ships */
    var storm = B.bossType === 'kraken' ? 'fleet' : (wr === 'storm' || wr === 'fog' || wr === 'ember') ? wr : null;
    if (window.ShipRaster && ShipRaster.seaScene) {
      ShipRaster.seaScene(ctx, B.t, { w: vw, h: vh, horizon: oy + 96, storm: storm, night: !!(window.Life && Life.night && Life.night()) });
    } else {
      ctx.fillStyle = '#184e77'; ctx.fillRect(0, 0, vw, vh);
    }
    ctx.save();
    ctx.translate(ox + shake, oy + Math.round(shake / 2));
    /* the 480x320 action band owns the scene: nothing leaks outside it into the portrait pad area */
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    if (window.ShipRaster && ShipRaster.gulls) ShipRaster.gulls(ctx, B.t, 96, W);
    drawMonsters(ctx, cam);
    var drewShipB = false;
    if (window.ShipRaster && window.Cosmetics) {
      var bobS = Math.round(Math.sin(B.t * 2.1) * 2), pitchS = Math.sin(B.t * 1.6) * 0.022, bSpec = specNow();
      /* per-hull waterline seat, foam wash and wake trailing off the stern (to port) */
      ShipRaster.water(ctx, bSpec, 150, 248 + bobS, 1.0, { flip: true, wake: 1 });
      /* the captain's 3-layer 3/4 ship, bow to starboard (right) toward the foe, captain in the helm */
      drewShipB = ShipRaster.draw(ctx, bSpec, 150, 248 + bobS, 1.0, { mode: 'sail', frame: ShipRaster.frame(B.t * 1.15), flip: true, pitch: pitchS, crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal(myCos()) : null });
      /* spray and foam breaking along our waterline */
      for (var ws = 0; ws < 12; ws++) {
        var wsx = 96 + ws * 10 + Math.sin(B.t * 2.8 + ws * 1.3) * 3;
        var wsy = 250 + bobS - Math.abs(Math.sin(B.t * 2.3 + ws * 0.8)) * 6;
        PX(ctx, ws % 3 ? '#eafcff' : '#9fd8e6', wsx, wsy, 2, 1);
        if (ws % 3 === 0) PX(ctx, '#7fc4d8', wsx + 2, wsy + 2, 1, 1);
      }
      /* warm stern lantern glow pool (hard-edged dithered amber) */
      var lgx = 104, lgy = 204 + bobS;
      for (var ly = -8; ly <= 8; ly++) for (var lx = -8; lx <= 8; lx++) {
        var lq = Math.abs(lx) + Math.abs(ly);
        if (lq > 8 || ((lx + ly + (Math.floor(B.t * 4) & 1)) & 1)) continue;
        ctx.fillStyle = lq < 4 ? 'rgba(255,196,96,.20)' : 'rgba(255,142,46,.10)';
        ctx.fillRect(lgx + lx, lgy + ly, 1, 1);
      }
      PX(ctx, '#ffe7a6', lgx, lgy, 2, 2);
    }
    if (drewShipB) {
      if (B.reload > 0.34 && myStation() !== 'center') {
        var mf = SPR.muzzle[B.reload > 0.43 ? 0 : B.reload > 0.38 ? 1 : 2];
        var mfx = myStation() === 'starboard' ? 206 : 170;
        /* warm muzzle flash glow around the gun */
        for (var my2 = -10; my2 <= 10; my2++) for (var mx2 = -10; mx2 <= 10; mx2++) {
          var mq = Math.abs(mx2) + Math.abs(my2);
          if (mq > 10 || ((mx2 + my2) & 1)) continue;
          ctx.fillStyle = mq < 5 ? 'rgba(255,214,120,.28)' : 'rgba(255,150,50,.14)';
          ctx.fillRect(mfx + mx2, 226 + my2, 1, 1);
        }
        ctx.drawImage(mf, mfx - 22, 226 - 22);
      }
      drawTentacles(ctx, cam);
      if (B.phase === 'fight') drawAim(ctx, cam);
    } else if (window.Px) {
      /* legacy first-person fallback until the raster sprites decode */
      Px.sky(ctx, B.t, wr, cam); Px.ocean(ctx, wr, cam); Px.crests(ctx, B.t, cam, 1);
      Px.deck(ctx, B.t, cam, liveryNow(), specNow(), { noBarrels: false });
      Px.sail(ctx, B.t, liveryNow(), specNow(), cam, { y: 54 });
      Px.helm(ctx, B.t, { cam: cam, cosmetics: myCos(), captain: true, mate: null });
      drawTentacles(ctx, cam);
      if (B.phase === 'fight') drawAim(ctx, cam);
    }
    /* our shot: baked shaded ball / chainshot / firebomb / blunderbomb with a 3-puff trail */
    for (var i = 0; i < B.shots.length; i++) {
      var p = B.shots[i], k = p.t / p.dur;
      var sx = Math.round(p.x + (p.tx - p.x) * k), sy = Math.round(p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 14);
      for (var tr = 3; tr >= 1; tr--) {
        var kk = Math.max(0, k - tr * 0.05);
        var px = Math.round(p.x + (p.tx - p.x) * kk), py = Math.round(p.y + (p.ty - p.y) * kk - Math.sin(kk * Math.PI) * 14);
        ctx.drawImage(SPR.puff[(tr + (B.t * 18 | 0)) & 3], px - 6, py - 6);
      }
      var img = p.kind === 'chain' ? SPR.chain : p.kind === 'fire' ? SPR.fire : p.kind === 'blunder' ? SPR.blunder : p.crit ? SPR.crit : SPR.shot;
      ctx.drawImage(img, sx - (img.width >> 1), sy - (img.height >> 1));
      if (p.kind === 'fire') ctx.drawImage(SPR.flame[(B.t * 12 | 0) & 3], sx - 2, sy - 12);
      if (p.kind === 'blunder') { PX(ctx, '#fff6d8', sx - 8, sy - 5); PX(ctx, '#ffd166', sx + 7, sy + 4); PX(ctx, '#ffd166', sx - 7, sy + 5); }
      if (p.crit && p.kind !== 'fire' && p.kind !== 'blunder') DTH(ctx, '#ffd166', sx - 3, sy - 12, 6, 2, 3);
    }
    /* incoming firebomb: baked pot, lit fuse, flame and smoke tail */
    for (var j = 0; j < B.enemy.length; j++) {
      var e = B.enemy[j];
      for (var et = 1; et <= 3; et++) {
        var ex2 = Math.round(e.x + 8 + et * 5), ey2 = Math.round(e.y + 2 + (et & 1));
        ctx.drawImage(SPR.flame[(et + (B.t * 14 | 0)) & 3], ex2 - 6, ey2 - 6);
        ctx.drawImage(SPR.puff[et & 3], ex2 + 3, ey2 - 7);
      }
      ctx.drawImage(SPR.fire, Math.round(e.x) - 4, Math.round(e.y) - 6);
      DTH(ctx, '#0b2a3a', Math.round(e.x) - 6, Math.round(e.y) + 8, 18, 3, 4);
    }
    /* baked splash / smoke / spark puffs; density falls with the particle's life */
    for (var q = 0; q < B.parts.length; q++) {
      var t = B.parts[q], lf = t.life / t.max;
      var ix = Math.round(t.x), iy = Math.round(t.y);
      if (t.sp === 'splash') {
        var sf = lf > 0.6 ? 0 : lf > 0.25 ? 1 : 2;
        ctx.drawImage(SPR.splash[sf], ix - 10, iy - 10);
      } else {
        var pf = lf > 0.7 ? 3 : lf > 0.45 ? 2 : lf > 0.2 ? 1 : 0;
        if (q & 1) ctx.drawImage(SPR.spark[lf > 0.4 ? 0 : 1], ix - 3, iy - 3);
        else ctx.drawImage(SPR.puff[pf], ix - 6, iy - 6);
      }
    }
    /* baked dithered edge vignette instead of a full-screen alpha wash */
    if (B.hitFlash > 0) ctx.drawImage(SPR.flash[B.hitFlash > 0.22 ? 2 : 1], 0, 0);
    if (B.braceT > 0) ctx.drawImage(SPR.brace, 0, 0);
    /* HUD stays inside the 480x320 band; the intro / result ribbons dock at the top of the buffer */
    if (B.phase === 'fight') drawHUD(ctx);
    ctx.restore();

    /* hotspots stay in local 480x320 coordinates; handleTap subtracts ox/oy once */
    B.ribbon = null;
    if (B.phase === 'intro') {
      B.ribbon = drawIntro(ctx, vw, vh);
      return B.hotspots;
    }
    if (B.phase === 'won' || B.phase === 'lost') {
      B.ribbon = drawResult(ctx, vw, vh);
      /* any tap returns, and the ribbon's CONTINUE plate is checked first */
      B.hotspots.push({ x: -(B.ox || 0), y: -(B.oy || 0), w: vw, h: vh, act: 'close' });
      return B.hotspots;
    }
    for (var bh = 0; bh < (B.barHits || []).length; bh++) B.hotspots.push(B.barHits[bh]);
    return B.hotspots;
  }

  function handleTap(x, y) {
    x -= (B.ox || 0); y -= (B.oy || 0);
    var hs = B.hotspots || [];
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (typeof h.fn === 'function') { h.fn(); return true; }
        if (h.act === 'close') { B.done = true; return true; }
        if (h.act === 'station') { setStation(STATIONS[h.index]); return true; }
        if (h.act === 'ammo') { if (window.Ammo) Ammo.cycle(); try { Chiptune.sfx('ui'); } catch (e) { } return true; }
        if (h.act === 'fire') { pressA(); return true; }
        if (h.act === 'brace') { pressB(); return true; }
        if (h.act === 'keg') { kegBlast(); return true; }
      }
    }
    return false;
  }

  /* [K] FIRE KEG: one crow's nest keg, 250 AoE on the boss */
  function kegBlast() {
    if (!B.open || !B.v || B.phase !== 'fight') return false;
    if (!window.Arc || Arc.kegs() <= 0) { if (window.Game && Game.toast) Game.toast("NO KEGS IN THE CROW'S NEST", 'grey'); return false; }
    var boss = B.v.boss;
    if (!boss || boss.hp <= 0) return false;
    if (!Arc.takeKeg()) return false;
    if (window.Cmd && Cmd.bump) Cmd.bump('keg', 1);
    boss.hp = Math.max(0, boss.hp - 250);
    B.hitFlash = 0.5; B.shake = 10;
    if (window.Game && Game.g) Game.g.shake = 10;
    /* AoE burst: knock incoming firebombs out of the air, then puff and float the damage over the boss */
    for (var i = 0; i < (B.enemy || []).length; i++) {
      var e = B.enemy[i];
      puff(e.x, e.y, '#ffb347', 6, 90); puff(e.x, e.y, '#e85d04', 5, 120);
    }
    B.enemy = [];
    puff(BOSS_X, BOSS_Y, '#ffb347', 26, 150); puff(BOSS_X - 12, BOSS_Y + 8, '#ffd166', 18, 110); puff(BOSS_X + 10, BOSS_Y - 8, '#e85d04', 16, 90);
    floatText(BOSS_X - 30, BOSS_Y - 34, 'KEG BLAST -250', 'gold');
    try { Chiptune.sfx('boom'); } catch (e2) { }
    if (window.Game && Game.toast) Game.toast('KEG DETONATED: 250 AoE DAMAGE', 'gold');
    if (boss.hp <= 0) finish(true);
    return true;
  }

  /* [C] cycles the loaded shot while the fight runs */
  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
    if (window.Game && Game.modalOpen && Game.modalOpen()) return;
    if (!B.open || B.phase !== 'fight' || e.repeat) return;
    if (e.code !== 'KeyC' || !window.Ammo) return;
    var t = Ammo.cycle();
    try { Chiptune.sfx('ui'); } catch (er) { }
    if (window.Game && Game.toast) Game.toast('LOADED: ' + t.name, 'gold');
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  window.Battle = {
    kegBlast: kegBlast,
    open: open, close: close, isOpen: isOpen, syncResolved: syncResolved,
    update: update, draw: draw,
    pressA: pressA, pressB: pressB, pressBUp: pressBUp,
    move: move, handleTap: handleTap,
    /* layout + phase snapshot for the visual checks (rects are scene-local 480x320 / ribbon buffer coords) */
    info: function () {
      return {
        phase: B.phase, win: B.win, bossType: B.bossType, captain: B.captain || null, bossName: B.bossName,
        bossPhase: B.bossPhase, fire: B.fire, ashOpen: B.ashOpen, capRust: B.capRust, capLit: B.capLit,
        ox: B.ox || 0, oy: B.oy || 0, vw: (window.Viewport && Viewport.w) || W, vh: (window.Viewport && Viewport.h) || H,
        hud: B.hudRects || null, ribbon: B.ribbon || null,
        barHits: (B.barHits || []).slice(), hotspots: (B.hotspots || []).slice()
      };
    },
    get done() { return B.done; },
    get phase() { return B.phase; },
    B: B
  };
})();
