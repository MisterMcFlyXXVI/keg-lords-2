/* Naval SOS defense — shared boss HP, live deck stations and crew ghosts */
(function () {
  'use strict';

  var W = 480, H = 320;
  var LANES = [96, 132, 168];
  var STATIONS = ['port', 'center', 'starboard'];
  var STATION_LABEL = { port: 'PORT', center: 'REPAIR', starboard: 'STARBOARD' };
  var STATION_X = { port: 58, center: 116, starboard: 174 };
  var BOSS_X = 352, BOSS_Y = 150;

  var B = {
    open: false, v: null, phase: 'intro', t: 0, done: false,
    station: 'port', aim: 1, reload: 0, repairCd: 0,
    braceT: 0, braceCd: 0, flash: 0, hitFlash: 0,
    bossCycle: 0, bossPhase: 'idle', bossT: 0, shotLeft: 0, shotT: 0,
    keg: null, tentacles: null, stun: 0, chargeT: 0, fuse: 0,
    shots: [], enemy: [], parts: [], floats: [],
    aiT: 0, aiRepairT: 0, resultT: 0, win: false, bossName: '', bossType: '',
    hotspots: [], shake: 0, banner: 0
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
    B.shots = []; B.enemy = []; B.parts = []; B.floats = [];
    B.aiT = 0; B.aiRepairT = 0; B.resultT = 0; B.win = false;
    B.bossType = v.boss.type;
    B.captain = v.boss.captain || null;
    B.capLit = 0; B.litT = 0; B.capArmour = 0; B.fire = 0; B.fireT = 0;
    if (B.captain) B.bossType = 'skelly_sloop';   /* captains sail a sloop hull */
    B.bossName = v.boss.name || (Crew.BOSSES[v.boss.type] || { name: 'MONSTER' }).name;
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
    for (var i = 0; i < (n || 6); i++) {
      if (B.parts.length > 120) B.parts.shift();
      B.parts.push({
        x: x, y: y, vx: rnd(spd || 60) - (spd || 60) / 2, vy: -rnd(spd || 60) * 0.7,
        life: 0.35 + rnd(0.4), max: 0.75, color: color, size: 2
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
      if (crit) { B.capArmour = 4; label = 'ARMOUR CRACKED!'; }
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
    B.shots.push({ x: STATION_X[myStation()] || 116, y: 218, tx: BOSS_X - 12, ty: LANES[B.aim] + 8, t: 0, dur: 0.24, crit: crit });
    floatText(BOSS_X - 18, LANES[B.aim], '-' + dmg + (label ? ' ' + label : ''), crit ? 'gold' : 'white');
    puff(STATION_X[myStation()] || 116, 216, '#cfd8dc', 7, 50);
    try { Chiptune.sfx('clunk'); } catch (e) { }
  }

  function pressA() {
    if (!B.open || B.phase !== 'fight') return;
    if (myStation() === 'center') {
      if (B.repairCd > 0) return;
      B.repairCd = 0.4;
      if (B.fire > 0) {   /* the ashen captain's fire: leave the guns and douse it */
        B.fire = 0; B.fireT = 0;
        puff(116, 210, '#90e0ef', 12, 60); floatText(130, 196, 'DOUSED', 'teal');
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
    /* sinking under a flag snaps it; a win fills the grade meter */
    if (window.Emissary) { if (win) Emissary.addGrade(120); else Emissary.sink(); }
  }

  /* ---------------- boss AI ---------------- */
  function bossAI(dt) {
    if (!B.v.boss) return;
    if (B.stun > 0) { B.stun -= dt; return; }
    B.bossT += dt;
    if (B.captain) {
      if (B.capArmour > 0) B.capArmour = Math.max(0, B.capArmour - dt);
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
    if (window.Ammo) {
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
      B.resultT += dt;
      if (B.resultT > 2.4) B.done = true;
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

  /* ---------------- drawing: behind-the-helm deck view ---------------- */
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
      Px.skelly(ctx, B.t, cx, a.y, B.bossPhase === 'fuse' ? 'fuse' : '');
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
      var pose = B.bossPhase === 'charge' ? 'charge' : B.bossPhase === 'stunned' ? 'stunned' : 'swim';
      var mx = pose === 'charge' ? cx - Math.min(90, B.chargeT * 58) : cx;
      var my = pose === 'charge' ? a.y - 8 : a.y;
      Px.meg(ctx, B.t, pose, mx, my);
      if (B.bossPhase === 'roar') {
        for (var r = 0; r < 3; r++) {
          ctx.fillStyle = 'rgba(232,251,255,' + (0.5 - r * 0.14).toFixed(2) + ')';
          ctx.fillRect(Math.round(mx - 14 - r * 6), Math.round(my + 24 - r * 8), 10 + r * 4, 2);
        }
      }
    } else {
      /* ink-black water spreading around the sloop */
      Px.dith(ctx, 0, 120, 480, 92, '#0d0913', 4);
      Px.dith(ctx, cx - 150, 132, 300, 76, '#140d1c', 6);
      Px.dith(ctx, cx - 110, 150, 220, 58, '#1c1022', 7);
      Px.dith(ctx, cx - 150, 186, 300, 20, '#0d0913', 5);
      if (window.Bosses) Bosses.krakenWater(ctx, B.t, cx);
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
    /* powder kegs floating in on the swell */
    if (B.keg) {
      var kx = 268 + Math.sin(B.t * 2) * 3, ky = LANE_Y[B.keg.lane] + 8;
      ctx.fillStyle = '#141824';
      ctx.fillRect(Math.round(kx - 1), Math.round(ky - 1), 14, 16);
      ctx.fillStyle = '#4a6b2c';
      ctx.fillRect(Math.round(kx), Math.round(ky), 12, 14);
      ctx.fillStyle = '#6ab04c';
      ctx.fillRect(Math.round(kx + 1), Math.round(ky + 1), 10, 4);
      ctx.fillStyle = '#2b2118';
      ctx.fillRect(Math.round(kx), Math.round(ky + 6), 12, 2);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(kx + 5), Math.round(ky - 4), 2, 4);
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
      if (false) {
        /* spray thrown off the rail where it lands */
        for (var s = 0; s < 7; s++) {
          ctx.fillStyle = s % 2 ? '#eafcff' : '#9fd8e6';
          ctx.fillRect(Math.round(bx + 8 + s * 5), Math.round(268 - (s % 3) * 5), 2, 2);
        }
      }
    }
  }

  function drawStationGear(ctx, cam) {
    var st = myStation();
    var firing = B.reload > 0 && B.reload > 0.34;
    if (st === 'center') {
      /* the repair hatch: planks, bucket and a splash of water */
      ctx.fillStyle = '#1f140d';
      ctx.fillRect(186 + cam, 236, 108, 30);
      ctx.fillStyle = '#8a5a30';
      ctx.fillRect(188 + cam, 238, 104, 26);
      for (var p = 0; p < 5; p++) {
        ctx.fillStyle = p % 2 ? '#a9743f' : '#7a4a26';
        ctx.fillRect(189 + cam, 240 + p * 5, 102, 4);
      }
      ctx.fillStyle = '#c8935a';
      ctx.fillRect(189 + cam, 239, 102, 1);
      Px.dith(ctx, 190 + cam, 240, 100, 22, '#5c3a21', 3);
      /* bucket */
      ctx.fillStyle = '#1f140d';
      ctx.fillRect(228 + cam, 226, 18, 14);
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(229 + cam, 227, 16, 12);
      ctx.fillStyle = '#4a4f57';
      ctx.fillRect(229 + cam, 229, 16, 1);
      ctx.fillRect(229 + cam, 235, 16, 1);
      ctx.fillStyle = '#90e0ef';
      ctx.fillRect(231 + cam, 224, 12, 3);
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
      if (firing) {
        var mx = left ? 4 : 92;
        var my = 20;
        for (var f = 0; f < 4; f++) {
          var fr = [7, 12, 9, 5][f];
          ctx.fillStyle = f % 2 ? '#ffd166' : '#fff6d8';
          ctx.fillRect(Math.round(mx - fr), my - 1, fr * 2, 2);
          ctx.fillRect(Math.round(mx - 1), my - fr, 2, fr * 2);
          ctx.fillStyle = '#ff6b35';
          ctx.fillRect(Math.round(mx - fr + 3), my + 1, fr, 1);
          ctx.fillRect(Math.round(mx + 1), my + 2, 1, fr);
        }
        /* billowing grey smoke rings drifting up */
        for (var s = 0; s < 5; s++) {
          var life = (B.t * 1.6 + s * 0.22) % 1;
          var sxp = mx + (left ? -1 : 1) * (10 + life * 26) + Math.sin(life * 5 + s) * 6;
          Px.dith(ctx, sxp - 12, my - 6 - life * 34, 24, 10, '#b9c4c9', 4);
          Px.dith(ctx, sxp - 7, my - 4 - life * 30, 12, 6, '#e3eaec', 3);
        }
      }
      ctx.restore();
      /* two-frame expanding white smoke ring at the muzzle */
      if (B.ring > 0) {
        var rk = 1 - B.ring / 0.24;
        var rw = Math.round(6 + rk * 30), rh = Math.round(3 + rk * 12);
        var rx = Math.round((B.ringX || 116) - rw / 2), ry = Math.round(210 - rh / 2);
        ctx.fillStyle = rk < 0.5 ? '#ffffff' : 'rgba(227,234,236,.75)';
        ctx.fillRect(rx, ry, rw, 1); ctx.fillRect(rx, ry + rh, rw, 1);
        ctx.fillRect(rx, ry, 1, rh); ctx.fillRect(rx + rw, ry, 1, rh);
        ctx.fillStyle = B.ammoCol || '#cfd8dc';
        ctx.fillRect(rx + Math.round(rw / 2) - 1, ry + Math.round(rh / 2), 2, 2);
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
      if (img) ctx.drawImage(img, Math.round(x + cam - 16), Math.round(244 + bob));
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
    var ret = Px.reticle();
    ctx.drawImage(ret, Math.round(bx - 15), Math.round(y - 15));
    /* a crisp sight line from the near gunwale (solid pixels, no dots) */
    var sx0 = bx + (myStation() === 'port' ? -170 : myStation() === 'starboard' ? 170 : 0), sy0 = y + 42;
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

  function drawHUD(ctx) {
    var boss = B.v.boss || { hp: 0, maxHp: 1 };
    var frac = Math.max(0, Math.min(1, boss.hp / (boss.maxHp || 1)));
    var blink = Math.sin(B.banner * 9) > 0;
    /* GBA SOS plaque, gold drop shadow on the numbers */
    Art.panel(ctx, 6, 4, 240, 34, 'parch');
    Art.text(ctx, '[!] CREW SOS', 16, 9, { color: blink ? 'red' : 'ink', shadow: null });
    Art.text(ctx, B.bossName, 16, 20, { color: 'brown', shadow: null });
    var defenders = Crew.defendersOf(B.v.id).length;
    Art.text(ctx, defenders + ' AT THE GUNS', 236, 20, { color: 'ink', align: 'right', shadow: null });
    /* boss health in a dark frame */
    Art.panel(ctx, 252, 4, 222, 34, 'dark');
    Art.text(ctx, B.captain ? B.bossName : B.bossType === 'kraken' ? 'THE KRAKEN' : B.bossType === 'megalodon' ? 'THE MEGALODON' : 'SKELETON SLOOP', 260, 9, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, 466, 9, { color: 'gold', align: 'right', shadow: 'dark' });
    Art.panel(ctx, 258, 20, 210, 12, 'dark');
    if (B.fire > 0) {   /* ashen captain: the deck is burning */
      ctx.fillStyle = '#2a1206'; ctx.fillRect(260, 34, 206, 5);
      ctx.fillStyle = '#f08a1c'; ctx.fillRect(260, 34, Math.round(206 * Math.min(1, B.fire / 100)), 5);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(260, 34, Math.round(206 * Math.min(1, B.fire / 100)), 2);
      Art.text(ctx, 'FIRE!', 466, 41, { color: 'gold', align: 'right', shadow: 'dark' });
    }
    ctx.fillStyle = '#2b1a12';
    ctx.fillRect(260, 22, 206, 8);
    ctx.fillStyle = frac > 0.5 ? '#7bd88f' : frac > 0.22 ? '#f9c74f' : '#e85d04';
    ctx.fillRect(260, 22, Math.round(206 * frac), 8);
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.fillRect(260, 22, Math.round(206 * frac), 1);

    /* our hull */
    var hull = boss.sloopHp || 0, maxHull = boss.maxSloopHp || 100;
    var hf = Math.max(0, Math.min(1, hull / maxHull));
    Art.panel(ctx, 6, 40, 156, 30, 'dark');
    Art.text(ctx, ((specNow().klass || 'sloop') + ' HULL').toUpperCase(), 12, 45, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, Math.max(0, Math.ceil(hull)) + '/' + maxHull, 156, 45, { color: hf < 0.35 ? 'red' : 'white', align: 'right', shadow: 'dark' });
    ctx.fillStyle = '#2b1a12';
    ctx.fillRect(12, 57, 144, 8);
    ctx.fillStyle = hf > 0.5 ? '#48cae4' : hf > 0.25 ? '#f9c74f' : '#e85d04';
    ctx.fillRect(12, 57, Math.round(144 * hf), 8);

    /* loaded shot and the three special drums, with a clickable [C] chip */
    if (window.Ammo) { try { Ammo.draw(ctx, 6, 74, B.hotspots); } catch (e) { } }

    /* crow's nest kegs: a live [K] action while the fight runs */
    if (window.Arc && Arc.kegs() > 0) {
      Art.panel(ctx, 172, 42, 96, 20, 'parch');
      Art.text(ctx, '[K] FIRE KEG', 180, 47, { color: 'red', shadow: null });
      Art.text(ctx, Arc.kegs() + ' IN THE NEST', 260, 47, { color: 'brown', align: 'right', shadow: null });
    }

    /* brace meter */
    Art.panel(ctx, 168, 40, 90, 30, 'dark');
    Art.text(ctx, 'BRACE [B]', 174, 45, { color: B.braceCd > 0 ? 'grey' : 'white', shadow: 'dark' });
    ctx.fillStyle = '#2b1a12';
    ctx.fillRect(174, 57, 78, 8);
    var bf = B.braceCd > 0 ? 1 - B.braceCd / 3 : 1;
    ctx.fillStyle = B.braceT > 0 ? '#f9c74f' : '#37657a';
    ctx.fillRect(174, 57, Math.round(78 * Math.max(0, Math.min(1, bf))), 8);

    /* command bar in aged parchment */
    Art.panel(ctx, 4, 278, 472, 38, 'parch');
    var toes = myStation();
    STATIONS.forEach(function (st, i) {
      var bx = 12 + i * 104, by = 284, selc = st === toes;
      if (selc) {
        ctx.fillStyle = '#7a2b1e';
        ctx.fillRect(bx, by, 98, 16);
        ctx.fillStyle = '#a8482c';
        ctx.fillRect(bx + 1, by + 1, 96, 3);
      } else {
        ctx.fillStyle = '#cbb37c';
        ctx.fillRect(bx, by, 98, 16);
        ctx.fillStyle = '#a8905e';
        ctx.fillRect(bx, by + 15, 98, 1);
      }
      Art.text(ctx, STATION_LABEL[st], bx + 49, by + 5, { color: selc ? '#fff6d8' : 'ink', align: 'center', shadow: selc ? 'dark' : null });
    });
    /* fire / repair and brace buttons */
    var fireCol = toes === 'center' ? 'REPAIR [A]' : 'FIRE [A]';
    ctx.fillStyle = '#7a2b1e';
    ctx.fillRect(324, 284, 68, 16);
    ctx.fillStyle = '#a8482c';
    ctx.fillRect(325, 285, 66, 3);
    Art.text(ctx, fireCol, 358, 289, { color: 'white', align: 'center', shadow: 'dark' });
    ctx.fillStyle = '#2a4a52';
    ctx.fillRect(398, 284, 68, 16);
    ctx.fillStyle = '#3f6f80';
    ctx.fillRect(399, 285, 66, 3);
    Art.text(ctx, 'BRACE [B]', 432, 289, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, toes === 'center' ? 'BUCKET WATER OVER THE HULL  +6' : 'TRAIN THE GUN   [A] FIRE   [B] BRACE', 240, 303, { color: 'ink', align: 'center', shadow: null });

    /* floating damage numbers */
    for (var i = 0; i < B.floats.length; i++) {
      var f = B.floats[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.max));
      Art.text(ctx, f.text, f.x, f.y, { color: f.color === 'white' ? '#fff6d8' : f.color, align: 'center', shadow: 'dark' });
      ctx.globalAlpha = 1;
    }
  }

  function drawIntro(ctx) {
    Art.panel(ctx, 52, 92, 376, 116, 'parch');
    Art.text(ctx, '[!] CREW SOS', 240, 102, { color: 'red', align: 'center', scale: 2, shadow: null });
    Art.text(ctx, B.bossName + ' IS COMING ALONGSIDE', 240, 132, { color: 'ink', align: 'center', shadow: null });
    Art.text(ctx, 'THE CREW ANSWERS THE CALL', 240, 146, { color: 'brown', align: 'center', shadow: null });
    var list = stationDefs();
    Art.text(ctx, list.length + ' PIRATE' + (list.length === 1 ? '' : 'S') + ' AT THE STATIONS', 240, 168, { color: 'ink', align: 'center', shadow: null });
    Art.text(ctx, '[<] [>] PICK A STATION    [A] FIRE', 240, 186, { color: 'brown', align: 'center', shadow: null });
  }

  function drawResult(ctx) {
    var win = B.win;
    Art.panel(ctx, 56, 80, 368, 152, 'parch');
    Art.text(ctx, win ? 'SHIP SAVED!' : 'SLOOP OVERRUN', 240, 92, { color: win ? 'ink' : 'red', align: 'center', scale: 2, shadow: null });
    var lines = win
      ? ['THE ' + B.bossName + ' FALLS BACK INTO THE DEEP.', 'BONUS LOOT IS ON THE DECK.', 'HEROISM GOLD AND REP FOR EVERY DEFENDER.', 'THE TAVERN LOGBOOK HAS THE TALE.']
      : ['THE ' + B.bossName + ' TORE ONE PIECE OF CARGO FREE.', 'THE ' + ((specNow().klass || 'sloop') + '').toUpperCase() + ' LIMPS HOME AT HALF SPEED.', 'THE VOYAGE IS NOT LOST.', 'THE CREW CAN STILL TURN IN THE REST.'];
    for (var i = 0; i < lines.length; i++) {
      Art.text(ctx, lines[i], 240, 122 + i * 13, { color: win ? 'ink' : 'brown', align: 'center', shadow: null });
    }
    Art.text(ctx, B.resultT > 0.5 ? 'TAP TO RETURN' : '', 240, 200, { color: 'red', align: 'center', shadow: null });
    if (B.resultT > 0.5) B.done = true;
  }

  function draw(ctx) {
    B.hotspots = [];
    if (!B.open) return B.hotspots;
    ctx.imageSmoothingEnabled = false;
    var cam = Math.round(B.camX || 0);
    var wr = window.Px ? Px.weatherFor(B.v) : 'clear';
    var shake = B.shake > 0 ? Math.round(rnd(B.shake) - B.shake / 2) : 0;
    ctx.save();
    if (shake) ctx.translate(shake, Math.round(shake / 2));
    if (window.Px) {
      Px.sky(ctx, B.t, wr, cam);
      Px.ocean(ctx, wr, cam);
      Px.landmarks(ctx, B.t, cam);
      Px.crests(ctx, B.t, cam, 1);
      drawMonsters(ctx, cam);
      Px.deck(ctx, B.t, cam, liveryNow(), specNow(), { noBarrels: false });
      /* mast, shrouds and crow's nest, then the main sail dropped below the SOS panels */
      if (window.Rigging) Rigging.masts(ctx, B.t, { cam: cam, livery: liveryNow(), spec: specNow() });
      Px.sail(ctx, B.t, liveryNow(), specNow(), cam, { y: 54 });
      Px.helm(ctx, B.t, { cam: cam, cosmetics: myCos(), captain: true, mate: null });
      drawTentacles(ctx, cam);
      if (B.phase === 'fight' || B.phase === 'intro') drawStationGear(ctx, cam);
      drawCrewGhosts(ctx, cam);
      if (B.phase === 'fight') drawAim(ctx, cam);
    }
    /* our cannonballs: pixel arcs with smoke trails */
    for (var i = 0; i < B.shots.length; i++) {
      var p = B.shots[i], k = p.t / p.dur;
      var sx = p.x + (p.tx - p.x) * k, sy = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 14;
      ctx.fillStyle = '#141824';
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, p.crit ? 6 : 4, p.crit ? 6 : 4);
      ctx.fillStyle = p.crit ? '#ffd166' : '#59636b';
      ctx.fillRect(Math.round(sx), Math.round(sy), p.crit ? 4 : 2, p.crit ? 4 : 2);
      ctx.fillStyle = 'rgba(185,196,201,.5)';
      ctx.fillRect(Math.round(sx - 6), Math.round(sy + 2), 4, 1);
    }
    /* incoming enemy shot with a burning trail */
    for (var j = 0; j < B.enemy.length; j++) {
      var e = B.enemy[j];
      ctx.fillStyle = '#141824';
      ctx.fillRect(Math.round(e.x) - 1, Math.round(e.y) - 1, 6, 6);
      ctx.fillStyle = '#2b3036';
      ctx.fillRect(Math.round(e.x), Math.round(e.y), 4, 4);
      ctx.fillStyle = '#ff9e00';
      ctx.fillRect(Math.round(e.x) + 5, Math.round(e.y) + 1, 3, 1);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(e.x) + 8, Math.round(e.y) + 1, 1, 1);
    }
    /* splashes and debris, square pixels only */
    for (var q = 0; q < B.parts.length; q++) {
      var t = B.parts[q];
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life / t.max));
      ctx.fillStyle = t.color;
      ctx.fillRect(Math.round(t.x), Math.round(t.y), t.size, t.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (B.hitFlash > 0) {
      ctx.fillStyle = 'rgba(164,22,26,' + Math.min(0.35, B.hitFlash).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(232,251,255,.10)';
      for (var d = 0; d < 8; d++) ctx.fillRect((d * 61 + B.t * 90) % W, (d * 37) % H, 3, 1);
    }
    if (B.braceT > 0) {
      ctx.fillStyle = 'rgba(249,199,79,.55)';
      ctx.fillRect(2, 2, W - 4, 1); ctx.fillRect(2, H - 3, W - 4, 1);
      ctx.fillRect(2, 2, 1, H - 4); ctx.fillRect(W - 3, 2, 1, H - 4);
    }
    if (B.phase === 'intro') drawIntro(ctx);
    else drawHUD(ctx);
    if (B.phase === 'won' || B.phase === 'lost') drawResult(ctx);

    if (B.phase === 'won' || B.phase === 'lost') {
      B.hotspots.push({ x: 0, y: 0, w: W, h: H, act: 'close' });
      return B.hotspots;
    }
    for (var s2 = 0; s2 < 3; s2++) {
      B.hotspots.push({ x: 12 + s2 * 104, y: 284, w: 98, h: 16, act: 'station', index: s2 });
    }
    B.hotspots.push({ x: 324, y: 284, w: 68, h: 16, act: 'fire' });
    B.hotspots.push({ x: 398, y: 284, w: 68, h: 16, act: 'brace' });
    return B.hotspots;
  }

  function handleTap(x, y) {
    var hs = B.hotspots || [];
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.act === 'close') { B.done = true; return true; }
        if (h.act === 'station') { setStation(STATIONS[h.index]); return true; }
        if (h.act === 'ammo') { if (window.Ammo) Ammo.cycle(); try { Chiptune.sfx('ui'); } catch (e) { } return true; }
        if (h.act === 'fire') { pressA(); return true; }
        if (h.act === 'brace') { pressB(); return true; }
      }
    }
    return false;
  }

  /* [K] FIRE KEG: one crow's nest keg, 250 AoE on the boss */
  function kegBlast() {
    if (!B.open || !B.v) return false;
    if (!window.Arc || Arc.kegs() <= 0) return false;
    var boss = B.v.boss;
    if (!boss || boss.hp <= 0) return false;
    Arc.takeKeg();
    if (window.Cmd) Cmd.bump('keg', 1);
    boss.hp = Math.max(0, boss.hp - 250);
    B.hitFlash = 0.5; B.shake = 10;
    if (window.Game && Game.g) Game.g.shake = 10;
    try { Chiptune.sfx('boom'); } catch (e) { }
    if (window.Game && Game.toast) Game.toast('KEG DETONATED: 250 DAMAGE', 'gold');
    return true;
  }

  /* [C] cycles the loaded shot while the fight runs */
  window.addEventListener('keydown', function (e) {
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
    get done() { return B.done; },
    get phase() { return B.phase; },
    B: B
  };
})();
