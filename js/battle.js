/* Naval SOS defense — shared boss HP, live deck stations and crew ghosts */
(function () {
  'use strict';

  var W = 480, H = 320;
  var LANES = [96, 132, 168];
  var STATIONS = ['port', 'center', 'starboard'];
  var STATION_LABEL = { port: 'PORT', center: 'REPAIR', starboard: 'STARBOARD' };
  var STATION_X = { port: 58, center: 116, starboard: 174 };
  var BOSS_X = 352, BOSS_Y = 150;
  /* Megalodon callout block: fixed clear water right of the tail fin, above the splash and the guide label */
  var MEG_CALL = { x: 414, y: 105, row: 11 };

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
    hotspots: [], barHits: [], barLay: null, ox: 0, oy: 0, shake: 0, banner: 0, hudRects: null, ribbon: null,
    /* tactical v2 state: reload sweet spot, boss telegraphs, guides and juice */
    reloadMax: 0, sweetCrit: false, sweetT: 0, jitter: 0, lastJitter: 0,
    megLane: 1, megWarnT: 0, bellyT: 0, volleyLane: 0, volleyCount: 0, mastSnap: 0,
    krakenInk: 0, slamT: 0, braceHot: 0, kegFx: 0, hitStop: 0, hitStopMax: 0,
    shakeDir: 0, shakeKickX: 0, shakeKickY: 0, guideInfo: null, telegraphInfo: null,
    sweetCount: 0, interruptCount: 0, jitterCount: 0, lastResult: null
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
    B.mastSnap = 0; B.deckFire = 0; B.ammoCol = null; B.kegT = 0;
    B.reloadMax = 0; B.sweetCrit = false; B.sweetT = 0; B.jitter = 0; B.lastJitter = 0;
    B.megLane = 1; B.megWarnT = 0; B.bellyT = 0; B.volleyLane = 0; B.volleyCount = 0;
    B.krakenInk = 0; B.slamT = 0; B.braceHot = 0; B.kegFx = 0; B.hitStop = 0; B.hitStopMax = 0;
    B.shakeDir = 0; B.shakeKickX = 0; B.shakeKickY = 0; B.guideInfo = null; B.telegraphInfo = null;
    B.sweetCount = 0; B.interruptCount = 0; B.jitterCount = 0; B.lastResult = null;
    if (window.Ammo && Ammo.reset) Ammo.reset();   /* clears fire DoT + chainshot bind, keeps stock */
    B.shots = []; B.enemy = []; B.parts = []; B.floats = [];
    B.aiT = 0; B.aiRepairT = 0; B.resultT = 0; B.win = false;
    B.ribbon = null; B.hudRects = null; B.barLay = null;
    /* every hotspot rect lives in scene-local 480x320 space; the buffer point is local + (ox, oy).
       ox is re-derived each draw (landscape 693-wide buffer: round((693-480)/2) = 107). */
    B.barHits = []; B.hotspots = [];
    B.ox = Math.max(0, Math.round((((window.Viewport && Viewport.w) || W) - W) / 2));
    B.oy = Math.max(0, Math.round((((window.Viewport && Viewport.h) || H) - H) / 2));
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

  /* ---------------- tactical helpers ---------------- */
  function laneName(i) { return ['PORT', 'STERN', 'STARBOARD'][i] || 'STERN'; }
  function ammoIdNow() { return (window.Ammo && Ammo.get) ? Ammo.get().id : 'iron'; }
  function ammoById(id) {
    if (!window.Ammo) return null;
    for (var ai = 0; ai < Ammo.TYPES.length; ai++) if (Ammo.TYPES[ai].id === id) return Ammo.set(ai);
    return Ammo.get();
  }
  /* Single source of truth for the firing origin of every station in 480x320 scene-local
     buffer coordinates. The station offset mirrors around the centreline (x=240) and the
     scene camera is added exactly once here; callers never add cam again. */
  function stationOrigin(st, cam) {
    st = st || myStation();
    cam = cam || 0;
    if (st === 'center') return { x: Math.round(240 + cam), y: 212, mirror: 0 };
    var mirror = st === 'port' ? -1 : 1;
    return { x: Math.round(240 + mirror * 66 + cam), y: 247, mirror: mirror };
  }
  function sweetFrac() { return B.reloadMax > 0 ? B.reload / B.reloadMax : 0; }
  function inSweetSpot() { var f = sweetFrac(); return B.reload > 0 && f >= 0.08 && f <= 0.34; }
  function jawWindow() { return B.bossType === 'megalodon' && B.bossPhase === 'charge'; }
  function krakenWindow() { return B.bossType === 'kraken' && B.tentacles && B.tentacles[B.aim] && B.tentacles[B.aim].slam && !B.tentacles[B.aim].down && B.tentacles[B.aim].up > 0.35; }
  function kickShake(dir, amt) { B.shakeDir = dir || 1; B.shakeKickX = (dir || 1) * (amt || 3); B.shake = Math.max(B.shake, amt || 4); }
  function pixelRing(ctx, cx, cy, r, col, phase, skip) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(2, Math.round(r));
    var steps = Math.max(16, Math.round(r * 4.2));
    ctx.fillStyle = col;
    for (var i = 0; i < steps; i++) {
      if (skip && ((i + (phase || 0)) % skip === 0)) continue;
      var ang = (i / steps) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r), 1, 1);
      if (i % 4 === 0) ctx.fillRect(Math.round(cx + Math.cos(ang) * (r + 1)), Math.round(cy + Math.sin(ang) * (r + 1)), 1, 1);
    }
  }
  function drawBracket(ctx, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    ctx.fillStyle = '#14100c'; ctx.fillRect(cx - r - 1, cy - r - 1, r + 2, 2); ctx.fillRect(cx - r - 1, cy - r - 1, 2, r + 2);
    ctx.fillRect(cx - 1, cy - r - 1, r + 2, 2); ctx.fillRect(cx - r - 1, cy - 1, 2, r + 2);
    ctx.fillRect(cx + 1, cy + r - 1, r + 1, 2); ctx.fillRect(cx + r - 1, cy + 1, 2, r);
    ctx.fillStyle = col;
    ctx.fillRect(cx - r, cy - r, r + 1, 1); ctx.fillRect(cx - r, cy - r, 1, r + 1);
    ctx.fillRect(cx, cy - r, r + 1, 1); ctx.fillRect(cx + r, cy - r, 1, r + 1);
    ctx.fillRect(cx, cy + r, r + 1, 1); ctx.fillRect(cx + r, cy, 1, r + 1);
  }

  /* ---------------- combat ---------------- */
  function fireCannon() {
    if (B.phase !== 'fight') return false;
    var st = myStation();
    if (st === 'center') return false; /* centre is the repair station */
    /* wave-heave / sweet-spot reload ring: clean timing snaps the reload and crits the
       waterline; mashing early adds reload jitter instead of rewarding spam */
    if (B.reload > 0) {
      var f = sweetFrac();
      if (f >= 0.08 && f <= 0.34) {
        B.reload = 0; B.reloadMax = 0; B.sweetCrit = true; B.sweetT = 0.75; B.sweetCount++;
        floatText(stationOrigin(st, 0).x, 214, 'SWEET!', 'gold');
        try { Chiptune.sfx('ui'); } catch (e) { }
      } else if (f > 0.34) {
        var add = 0.05 + rnd(0.09);
        B.reload = Math.min((B.reloadMax || reloadTime()) * 1.20, B.reload + add);
        B.jitter++; B.jitterCount++; B.lastJitter = add;
        floatText(stationOrigin(st, 0).x, 214, 'JITTER', 'grey');
        try { Chiptune.sfx('error'); } catch (e) { }
        return false;
      } else B.reload = 0;
    }
    B.reload = reloadTime(); B.reloadMax = B.reload;
    var base = cannonDamage();
    var dmg = base, crit = false, label = '';
    var ammoId = (window.Ammo && Ammo.get) ? Ammo.get().id : 'iron';
    var sweet = B.sweetCrit; B.sweetCrit = false;
    if (sweet) { dmg = Math.round(dmg * 1.35); crit = true; label = 'SWEET!'; }
    var origin = stationOrigin(st, 0);
    var hitStopMs = 0, interrupt = false, megInterrupt = false;
    if (B.bossType === 'skelly_sloop' && B.keg && B.keg.lane === B.aim) {
      dmg = Math.max(dmg, Math.round(base * 2)); crit = true; label = label ? label + ' KEG!' : 'KEG!';
      B.keg = null; B.shake = 4; hitStopMs = 36;
      puff(BOSS_X - 10, LANES[B.aim] + 14, '#ffd166', 16, 120);
      try { Chiptune.sfx('chest'); } catch (e) { }
    } else if (B.bossType === 'megalodon') {
      var onLane = B.aim === B.megLane;
      if (B.bossPhase === 'charge' && (onLane && (ammoId === 'iron' || ammoId === 'blunder') || ammoId === 'blunder')) {
        /* jaw interrupt: cannon shot or blunderbomb cancels the bite, staggers the beast,
           exposes the belly and burns a 40ms hitstop + directional shake */
        dmg = Math.round(base * (ammoId === 'blunder' ? 1.3 : 1.6)); crit = true;
        label = label ? label + (ammoId === 'blunder' ? ' BLUND JAW!' : ' JAW CRIT!') : (ammoId === 'blunder' ? 'BLUND JAW!' : 'JAW CRIT!');
        B.bossPhase = 'stunned'; B.bossT = 0; B.chargeT = 0; B.stun = Math.max(B.stun, 2.2); B.bellyT = 2.4;
        B.megWarnT = 0; B.interruptCount++; interrupt = true; hitStopMs = 40;
        puff(BOSS_X - 12, LANES[B.megLane] + 6, '#ffd166', 18, 130);
        puff(BOSS_X - 28, LANES[B.megLane], '#eafcff', 10, 80);
        megInterrupt = true;
        floatText(MEG_CALL.x, MEG_CALL.y, 'INTERRUPTED!', 'gold');
        try { Chiptune.sfx('sword'); } catch (e) { }
      } else if (B.bossPhase === 'charge' && ammoId === 'chain' && onLane) {
        dmg = Math.round(dmg * 0.6); crit = true;
        label = label ? label + ' CHAIN LOCK!' : 'CHAIN LOCK!';
        B.bossPhase = 'circle'; B.bossT = 0; B.chargeT = 0; B.megWarnT = 0; B.stun = Math.max(B.stun, 0.3);
        floatText(MEG_CALL.x, MEG_CALL.y, 'CHAIN LOCK!', 'teal');
      } else if (B.bossPhase === 'stunned') {
        dmg = Math.round(dmg * 1.5); crit = true; label = label ? label + ' BELLY!' : 'BELLY!';
      } else if (B.bossPhase === 'charge' && !onLane) {
        dmg = Math.round(dmg * 0.5); label = label ? label + ' MISS' : 'MISS';
      } else if (B.bossPhase === 'submerge') {
        if (ammoId === 'chain' && onLane) label = label ? label + ' LOCKED' : 'LOCKED';
        else { dmg = Math.round(dmg * 0.25); label = label ? label + ' SUBMERGED' : 'SUBMERGED'; }
      }
    } else if (B.bossType === 'kraken') {
      var tr = B.tentacles ? B.tentacles[B.aim] : null;
      if (tr && tr.up > 0.3 && !tr.down) {
        if (tr.slam && ammoId === 'chain') {
          /* chainshot pins the raised slam tentacle instead of severing it */
          dmg = Math.round(base * 0.6); crit = true; label = label ? label + ' CHAIN PIN!' : 'CHAIN PIN!';
          tr.pinned = true; B.pinShown = false; B.stun = Math.max(B.stun, 0.3);
          floatText(320, 214, 'PINNED!', 'teal');
        } else if (tr.slam) {
          /* severing the raised slam tentacle stuns the Kraken */
          dmg = Math.round(base * 1.5); crit = true; label = label ? label + ' SEVERED!' : 'SEVERED!';
          tr.down = true; tr.cut = true; tr.pinned = false; B.stun = Math.max(B.stun, 1.8);
          B.interruptCount++; interrupt = true; hitStopMs = 40; B.shake = 5;
          floatText(320, 214, 'SEVERED! STUNNED!', 'gold');
          try { Chiptune.sfx('sword'); } catch (e) { }
        } else if (ammoId === 'blunder') {
          dmg = Math.round(base * 0.9); crit = true; label = label ? label + ' BLUND!' : 'BLUND!';
          tr.down = true; B.stun = Math.max(B.stun, 1.0);
        } else {
          dmg = base; label = label ? label + (tr.pinned ? ' HIT PINNED' : ' HIT') : (tr.pinned ? 'PINNED' : 'HIT');
          tr.down = true;
        }
      } else {
        dmg = Math.round(base * (B.krakenInk > 0 ? 0.4 : 0.6));
        label = label ? label + ' ' + (B.krakenInk > 0 ? 'INK' : 'MISS') : (B.krakenInk > 0 ? 'INK' : 'MISS');
      }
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
      if (am.bind) {
        B.mastSnap = am.bind;
        if (B.bossType === 'skelly_sloop') {
          B.stun = Math.max(B.stun, 1.2); B.bossPhase = 'idle'; B.bossT = 0; B.shotLeft = 0;
          floatText(338, 162, 'MAST SNAG!', 'teal'); label += ' MAST SNAG!';
        } else B.stun = Math.max(B.stun, 0.8);
      }
      if (am.type === 'blunder') {
        if (B.bossType === 'skelly_sloop') {
          B.bossPhase = 'idle'; B.bossT = 0; B.shotLeft = 0; B.stun = Math.max(B.stun, 1.4);
          B.interruptCount++; interrupt = true; hitStopMs = 40;
          floatText(338, 148, 'GUNNERS DOWN!', 'gold'); label += ' GUNNERS DOWN!';
        }
        if (B.bossType === 'kraken' && B.tentacles) {
          B.stun = Math.max(B.stun, 1.0); B.interruptCount++; interrupt = true; hitStopMs = 40;
          for (var tk = 0; tk < B.tentacles.length; tk++) { if (B.tentacles[tk].up > 0.25) B.tentacles[tk].down = true; }
          floatText(320, 188, 'BLUND STAGGER!', 'gold');
        }
      }
      if (am.burn) B.deckFire = am.burn;
    }
    /* impact weight: recoil, smoke ring and a 35-40ms hitstop on a hit */
    if (label.indexOf('MISS') < 0) {
      B.recoil = 0.16; B.ring = 0.24; B.ringX = origin.x; B.ringY = origin.y - 18;
      B.hitStop = Math.max(B.hitStop || 0, (hitStopMs || 35) / 1000); B.hitStopMax = B.hitStop;
      var dxAim = (BOSS_X - 12) - origin.x;
      kickShake(dxAim >= 0 ? 1 : -1, interrupt ? 7 : 4);
      B.shakeKickX = (dxAim >= 0 ? -1 : 1) * (interrupt ? -4 : -2);
    }
    B.lastResult = { kind: label, crit: crit, sweet: sweet, ammo: am ? am.type : 'iron', dmg: dmg, interrupt: interrupt, hitStopMs: hitStopMs || 35 };
    Crew.damage(B.v.id, dmg);
    B.shots.push({ x: origin.x, y: origin.y - 16, tx: BOSS_X - 12, ty: LANES[B.aim] + 8, t: 0, dur: 0.24, crit: crit, kind: am ? am.type : 'iron' });
    if (B.bossType === 'megalodon') floatText(MEG_CALL.x, megInterrupt ? MEG_CALL.y + MEG_CALL.row : MEG_CALL.y, '-' + dmg + (label ? ' ' + label : ''), crit ? 'gold' : 'white');
    else floatText(BOSS_X - 18, LANES[B.aim], '-' + dmg + (label ? ' ' + label : ''), crit ? 'gold' : 'white');
    puff(origin.x, origin.y - 16, '#cfd8dc', 7, 50);
    try { Chiptune.sfx('clunk'); } catch (e) { }
    return true;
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
    B.braceT = 1.0; B.braceCd = 3.0; B.braceHot = 0.45;
    var incoming = B.bossType === 'megalodon' ? (B.bossPhase === 'submerge' || B.bossPhase === 'charge')
      : B.bossType === 'kraken' ? !!B.tentacles
      : (B.bossPhase === 'fuse' || B.bossPhase === 'volley');
    if (incoming) {
      floatText(stationOrigin(myStation(), 0).x, 208, 'BRACE!', 'teal');
      B.braceHot = 0.6;
    }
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
    var braced = B.braceT > 0;
    if (braced) n = Math.round(n * 0.5);   /* Brace / Helm Turn halves hull damage */
    Crew.repair(B.v.id, -Math.max(1, Math.round(n)));
    if (window.Extras && Extras.cargoHit) Extras.cargoHit('rum');
    if (braced) { floatText(150, 180, 'BRACE!', 'teal'); B.braceHot = 0.5; }
    B.hitFlash = 0.4; B.shake = Math.max(B.shake, 4); kickShake(braced ? -1 : 1, 5);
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
    else if (win && window.Ammo && Ammo.add) Ammo.add(1);   /* salvage a special shot even without Extras */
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
    /* chainshot holds the hulk's rigging: no boss actions while the bind runs.
       Kraken slam tentacles stay visibly pinned for the stated bind duration. */
    if (window.Ammo && Ammo.bound && Ammo.bound() > 0) {
      if (B.bossType === 'kraken' && B.tentacles) {
        var anyPin = false;
        for (var pi = 0; pi < B.tentacles.length; pi++) {
          var pt = B.tentacles[pi];
          if (pt && pt.slam && !pt.down && pt.up > 0.2) { pt.pinned = true; anyPin = true; }
        }
        if (anyPin && !B.pinShown) { B.pinShown = true; floatText(240, 192, 'PINNED!', 'teal'); }
      }
      return;
    } else {
      B.pinShown = false;
      if (B.tentacles) for (var pr = 0; pr < B.tentacles.length; pr++) { if (B.tentacles[pr]) B.tentacles[pr].pinned = false; }
    }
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
      /* alternating cannon volley telegraph: green muzzle flash fuse -> incoming arc lane */
      if (B.bossPhase === 'idle' && B.bossT > 2.2) {
        B.bossPhase = 'fuse'; B.bossT = 0; B.fuse = 0;
        B.volleyLane = B.volleyCount % 3 === 0 ? 0 : B.volleyCount % 3 === 1 ? 2 : 1;
        B.volleyCount++;
        try { Chiptune.sfx('ui'); } catch (e) { }
      } else if (B.bossPhase === 'fuse') {
        B.fuse += dt;
        if (B.bossT > 1.25) { B.bossPhase = 'volley'; B.bossT = 0; B.shotLeft = 3; B.shotT = 0; }
      } else if (B.bossPhase === 'volley') {
        B.shotT += dt;
        if (B.shotLeft > 0 && B.shotT > 0.13) {
          B.shotT = 0; B.shotLeft--;
          var ly = LANE_Y[B.volleyLane] + (B.shotLeft - 1) * 4;
          B.enemy.push({ x: 330, y: ly, vx: -210, vy: 70 + rnd(20), life: 1.6, lane: B.volleyLane });
          puff(330, ly, '#4ad6a0', 5, 44);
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
      /* 3-phase cycle: circle/fin probing -> submerge fin-lock telegraph (1.5s) -> breach charge */
      if (B.bossPhase === 'idle' || !B.bossPhase) { B.bossPhase = 'circle'; B.bossT = 0; }
      if (B.bossPhase === 'circle') {
        if (B.bossT > 2.6) {
          B.bossPhase = 'submerge'; B.bossT = 0; B.megWarnT = 1.5; B.megLane = Math.floor(rnd(3)); B.chargeT = 0;
          try { Chiptune.sfx('geyser'); } catch (e) { }
        }
      } else if (B.bossPhase === 'submerge') {
        B.megWarnT = Math.max(0, 1.5 - B.bossT);
        if (B.bossT >= 1.5) { B.bossPhase = 'charge'; B.bossT = 0; B.chargeT = 0; B.megWarnT = 0; }
      } else if (B.bossPhase === 'charge') {
        B.chargeT += dt;
        if (B.bossT > 1.15) {
          B.bossPhase = 'circle'; B.bossT = 0; B.chargeT = 0;
          hurt(20);   /* hurt() halves the breach to 10 while Brace / Helm Turn is active */
        }
      } else if (B.bossPhase === 'stunned') {
        if (B.bossT > 0.2) { B.bossPhase = 'circle'; B.bossT = 0; }
      } else if (B.bossPhase === 'roar') {
        if (B.bossT > 1.4) { B.bossPhase = 'submerge'; B.bossT = 0; B.megWarnT = 1.5; B.megLane = Math.floor(rnd(3)); B.chargeT = 0; }
      }
    } else if (B.bossType === 'kraken') {
      /* Wrap/curl telegraph -> Slam -> Ink cloud phases */
      if (!B.tentacles) {
        if (B.bossT > 1.4) {
          var slamLane = Math.floor(rnd(3));
          B.tentacles = [
            { up: 0, slam: false, down: false },
            { up: 0, slam: false, down: false },
            { up: 0, slam: false, down: false }
          ];
          B.tentacles[slamLane].slam = true;
          B.bossPhase = 'wrap'; B.bossT = 0; B.slamT = 0; B.krakenInk = 0;
        }
      } else {
        for (var i = 0; i < 3; i++) {
          var t = B.tentacles[i];
          if (!t) continue;
          if (t.pinned) { /* chainshot holds the raised tentacle still */ }
          else if (t.slamming !== undefined) {
            t.slamming += dt;
            if (t.hurt && t.slamming >= 0.28) { t.hurt = false; B.shake = 7; hurt(10); try { Chiptune.sfx('clunk'); } catch (e) { } }
            if (t.slamming > 0.78) t.up = Math.max(0, t.up - dt * 2.2);
          } else if (t.down) t.up = Math.max(0, t.up - dt * 2.6);
          else t.up = Math.min(1, t.up + dt * 2.0);
        }
        if (B.bossPhase === 'wrap') {
          B.slamT = (B.slamT || 0) + dt;
          var ready = false, cutSlam = false;
          for (var r = 0; r < 3; r++) {
            var tr = B.tentacles[r];
            if (!tr || !tr.slam) continue;
            if (tr.down || tr.cut) cutSlam = true;
            else if (tr.up > 0.55) ready = true;
          }
          if (cutSlam) {
            B.bossPhase = 'ink'; B.bossT = 0; B.krakenInk = 1.2;
            floatText(300, 150, 'INK CLOUD!', 'teal');
          } else if (ready && B.slamT > 1.05) {
            for (var k = 0; k < 3; k++) {
              var ts = B.tentacles[k];
              if (ts && ts.slam && !ts.down && ts.up > 0.55 && ts.slamming === undefined) { ts.slamming = 0; ts.pinned = false; }
            }
            B.bossPhase = 'slam'; B.slamT = 0;
            floatText(240, 196, 'SLAM!', 'red');
            try { Chiptune.sfx('clunk'); } catch (e) { }
          }
        } else if (B.bossPhase === 'slam') {
          var swinging = false;
          for (var w = 0; w < 3; w++) {
            var tw = B.tentacles[w];
            if (tw && tw.slamming !== undefined && tw.slamming <= 0.78) swinging = true;
          }
          if (!swinging) {
            B.bossPhase = 'ink'; B.bossT = 0; B.krakenInk = 1.2;
            floatText(300, 150, 'INK CLOUD!', 'teal');
          }
        } else if (B.bossPhase === 'ink') {
          if (B.bossT > 1.1) { B.bossPhase = 'idle'; B.bossT = 0; B.tentacles = null; }
        } else if (B.bossPhase === 'idle') {
          if (B.bossT > 0.8) { B.bossPhase = 'wrap'; B.bossT = 0; B.tentacles = null; }
        }
      }
    }
  }

  /* On a shared ship, an unmanned cannon or repair post is worked slowly by a deckhand.
     Only one phone runs them (the fighter first in line), so more phones do not mean more deckhands. */
  function autoGunners(list) {
    if (!B.v || !B.v.boss || !Crew.crewAboard || Crew.crewAboard(B.v) < 2) return;
    var people = list.filter(function (d) { return !d.ai; }), held = {}, lead = '';
    people.forEach(function (d) { held[d.station] = 1; if (!lead || String(d.pid) < lead) lead = String(d.pid); });
    if (lead && lead !== String(myId())) return;
    ['port', 'starboard'].forEach(function (st) {
      if (held[st]) return;
      Crew.damage(B.v.id, 3);
      B.shots.push({ x: STATION_X[st], y: 218, tx: BOSS_X - 16, ty: LANES[1] + 10, t: 0, dur: 0.28, crit: false });
      puff(STATION_X[st], 216, '#9aa7b2', 3, 30);
    });
    if (!held.center && B.v.boss.sloopHp / B.v.boss.maxSloopHp < 0.4) Crew.repair(B.v.id, 2);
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
    if (B.aiT > 1.6) { autoGunners(list); B.aiT = 0; }
    if (B.aiRepairT > 1.2) B.aiRepairT = 0;
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    if (!B.open || !B.v) return;
    if (B.debugFrozen && !B._stepping) return;
    B.t += dt;
    B.banner += dt;
    /* 40ms hitstop: the whole fight holds still for a few frames after a solid hit */
    if (B.hitStop > 0) { B.hitStop = Math.max(0, B.hitStop - dt); return; }
    B.recoil = Math.max(0, (B.recoil || 0) - dt);
    B.ring = Math.max(0, (B.ring || 0) - dt);
    B.mastSnap = Math.max(0, (B.mastSnap || 0) - dt);
    B.deckFire = Math.max(0, (B.deckFire || 0) - dt);
    B.sweetT = Math.max(0, (B.sweetT || 0) - dt);
    B.bellyT = Math.max(0, (B.bellyT || 0) - dt);
    B.braceHot = Math.max(0, (B.braceHot || 0) - dt);
    B.kegFx = Math.max(0, (B.kegFx || 0) - dt);
    var kd = Math.pow(0.0008, dt);
    B.shakeKickX = (B.shakeKickX || 0) * kd;
    B.shakeKickY = (B.shakeKickY || 0) * kd;
    if (Math.abs(B.shakeKickX) < 0.05) B.shakeKickX = 0;
    if (Math.abs(B.shakeKickY) < 0.05) B.shakeKickY = 0;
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
        /* glowing green muzzle flash warning before the alternating cannon volley */
        for (var i = 0; i < 7; i++) {
          ctx.fillStyle = on ? '#7dffd1' : '#1f7a5a';
          ctx.fillRect(Math.round(cx + 116 + i * 4), Math.round(a.y + 56 - (i % 2) * 3), 2, 2);
          ctx.fillStyle = on ? '#eafff7' : '#4ad6a0';
          ctx.fillRect(Math.round(cx + 118 + i * 4), Math.round(a.y + 52 - (i % 2) * 3), 1, 3);
          if (i % 2 === 0) DTH(ctx, '#1f7a5a', cx + 114 + i * 4, a.y + 60, 8, 2, 3);
        }
        var gly = LANE_Y[B.volleyLane] + 6;
        for (var ga = 0; ga <= 12; ga++) {
          var ak = ga / 12;
          var axx = Math.round(cx + 122 + (176 - (cx + 122)) * ak);
          var ayy = Math.round(a.y + 58 + (gly - (a.y + 58)) * ak - Math.sin(ak * Math.PI) * 16);
          if (ga % 2 === 0) PX(ctx, '#4ad6a0', axx, ayy, 2, 1);
          if (ga % 4 === 0) PX(ctx, '#c8fff0', axx, ayy - 1, 1, 1);
        }
      }
    } else if (B.bossType === 'megalodon') {
      var pose = B.bossPhase === 'charge' ? 'charge' : B.bossPhase === 'stunned' ? 'stunned' : (B.bossPhase === 'roar' || B.bossPhase === 'submerge') ? 'roar' : 'swim';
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
      if (B.bossPhase === 'roar' || B.bossPhase === 'submerge') {
        /* churning wake ring: three dithered pressure rings, solid pixels only */
        var ringC = B.bossPhase === 'submerge' ? '#ffd166' : '#e8fbff';
        var ringD = B.bossPhase === 'submerge' ? '#d4a84f' : '#9fd8e6';
        for (var r = 0; r < 3; r++) {
          var rr = 12 + r * 8 + ((Math.floor(B.t * 8) + r) & 1), cy = my + 30 - r * 2;
          for (var q2 = 0; q2 < 14; q2++) {
            var ang = -Math.PI + q2 / 13 * Math.PI;
            var px2 = Math.round(mx + Math.cos(ang) * rr), py2 = Math.round(cy + Math.sin(ang) * rr * 0.32);
            PX(ctx, q2 & 1 ? ringC : ringD, px2, py2);
            if (q2 % 3 === 0) DTH(ctx, ringD, px2 - 1, py2 + 1, 3, 2, 3);
          }
        }
        if (B.bossPhase === 'submerge') {
          var wy2 = LANE_Y[B.megLane] + 6;
          for (var wq = 0; wq < 26; wq++) {
            var wxp = 332 - wq * 7 + ((Math.floor(B.t * 12) + wq) & 3);
            if (wxp < 150) break;
            PX(ctx, wq % 3 ? '#eafcff' : '#9fd8e6', wxp, wy2 - 4 + (wq % 3), 2, 1);
            if (wq % 4 === 0) DTH(ctx, '#4a9ab8', wxp - 2, wy2 - 1, 5, 3, 3);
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
      /* Ink phase: dithered ink cloud rolls over the water and head */
      if (B.krakenInk > 0) {
        var ik = Math.min(1, B.krakenInk / 1.2);
        for (var ib = 0; ib < 9; ib++) {
          var ix = cx - 96 + ib * 26 + Math.round(Math.sin(B.t * 2.2 + ib) * 6);
          var iy = 148 + ((ib * 11) % 26) + Math.round(Math.cos(B.t * 1.8 + ib) * 3);
          blobDith(ctx, ix, iy, 18, 10, ib % 2 ? '#140d1c' : '#0d0913', Math.round(7 * ik + 2));
        }
        for (var ip = 0; ip < 12; ip++) PX(ctx, ip % 2 ? '#3d8a8a' : '#28586a', cx - 84 + ((ip * 31 + B.t * 16) % 168), 142 + ((ip * 13) % 34), 2, 1);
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
      /* curl telegraph: raised slam tentacle glows and a timing ring closes at its tip */
      if (slam && !t.down && t.slamming === undefined && up > 0.45) {
        var tipY = 322 - Math.round(up * 190);
        pixelRing(ctx, bx, tipY, 10 + (Math.floor(B.t * 10) & 1) * 2, Math.sin(B.t * 22) > 0 ? '#ffd166' : '#ff8a1c', Math.floor(B.t * 12) & 3, 0);
        pixelRing(ctx, bx, tipY, 5, '#fff6d8', Math.floor(B.t * 12) & 3, 0);
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(bx - 1, tipY - 1, 3, 3);
      }
      /* chainshot pin: iron bands lock the raised tentacle for the bind duration */
      if (t && t.pinned) {
        pixelRing(ctx, bx, 322 - Math.round(up * 190), 12, '#9aa7b0', 2, 0);
        for (var cb = 0; cb < 5; cb++) PX(ctx, cb % 2 ? '#9aa7b0' : '#e8f6ff', bx - 14 + cb * 7, 288 - Math.round(up * 44) - (cb % 2) * 4, 3, 2);
        for (var cb2 = 0; cb2 < 3; cb2++) PX(ctx, '#d4a84f', bx - 9 + cb2 * 9, 294 - Math.round(up * 44) + (cb2 % 2) * 5, 2, 2);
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
        ctx.drawImage(ring, Math.round((B.ringX || 116) - ring.width / 2), Math.round(((B.ringY || 200) - 10) - ring.height / 2));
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

  function computeGuide(cam) {
    cam = cam || 0;
    var st = myStation();
    var o = stationOrigin(st, cam);
    var tx = 240 + cam, ty = LANE_Y[B.aim] + 6;
    var am = (window.Ammo && Ammo.guide) ? Ammo.guide() : { id: 'iron', short: 'IRON', speed: 460, drop: 2, guide: 'HULL PIP', cool: '#cfd8dc' };
    var dx = tx - o.x, dy = ty - o.y, dist = Math.hypot(dx, dy) || 1;
    var flight = Math.min(0.6, dist / Math.max(80, am.speed || 400));
    var driftX = 0, driftY = 0;
    if (B.bossType === 'megalodon') { driftX = Math.cos(B.t * 0.6) * 9; driftY = Math.sin(B.t * 1.9) * 3; }
    else if (B.bossType === 'skelly_sloop') { driftY = Math.cos(B.t * 1.8 + 1.3) * 4; }
    else if (B.bossType === 'kraken') { driftX = Math.sin(B.t * 0.8) * 4; driftY = Math.cos(B.t * 1.4) * 2; }
    var leadX = Math.round(tx + driftX * flight);
    var leadY = Math.round(ty + driftY * flight + (am.drop || 0) * flight * flight * 40);
    leadX = Math.max(18, Math.min(462, leadX));
    leadY = Math.max(104, Math.min(232, leadY));
    var jaw = jawWindow(), kw = krakenWindow(), hot = jaw || kw;
    return {
      station: st, origin: { x: Math.round(o.x), y: Math.round(o.y) }, mirror: o.mirror,
      target: { x: Math.round(tx), y: Math.round(ty) }, lead: { x: leadX, y: leadY },
      ammo: am, flight: +flight.toFixed(3), drift: { x: +driftX.toFixed(2), y: +driftY.toFixed(2) },
      window: hot, jawWindow: jaw, krakenWindow: kw
    };
  }

  /* incoming-volley / charge lanes, countdown and BRACE sweet-spot cue drawn on the water/horizon */
  function drawTelegraphs(ctx, cam) {
    cam = cam || 0;
    var info = { type: null, lane: null, label: '', cue: '', warn: 0 };
    if (B.bossType === 'megalodon' && (B.bossPhase === 'submerge' || B.bossPhase === 'charge')) {
      var ly = LANE_Y[B.megLane] + 6, x0 = 144 + cam, x1 = 342 + cam;
      var pulse = Math.sin(B.t * 18) > 0;
      var col = B.bossPhase === 'charge' ? '#ff6b35' : '#ffd166';
      for (var i = 0; i < 24; i++) {
        var lx = Math.round(x1 - i * 8 + ((B.t * 40) % 8));
        if (lx < x0 || lx > x1) continue;
        if (((i + Math.floor(B.t * 12)) % 3) === 0) continue;
        PX(ctx, i % 2 ? col : '#fff6d8', lx, ly - 2, 2, 1);
        PX(ctx, col, lx + 2, ly, 2, 1);
        PX(ctx, col, lx, ly + 2, 2, 1);
        if (i % 4 === 0) DTH(ctx, '#4a9ab8', lx - 2, ly + 4, 6, 2, 3);
      }
      var a = bossAnchor(); var acx = a.x + cam * 0.55, acy = a.y + 34;
      pixelRing(ctx, acx, acy, 34 + ((Math.floor(B.t * 6)) & 1) * 2, col, Math.floor(B.t * 10) & 3, 0);
      pixelRing(ctx, acx, acy, 24, '#fff6d8', Math.floor(B.t * 10) & 3, 4);
      var label, cue, pw, px0, py0, prog;
      if (B.bossPhase === 'submerge') {
        var left = Math.max(0, 1.5 - B.bossT);
        label = 'FIN LOCK: ' + laneName(B.megLane) + ' LANE ' + left.toFixed(1) + 'S';
        cue = B.braceT > 0 ? 'BRACED' : 'BRACE [B]';
        prog = Math.min(1, B.bossT / 1.5);
        info = { type: 'meg-submerge', lane: B.megLane, label: label, cue: cue, warn: +left.toFixed(2), laneX: ly };
      } else {
        label = 'BREACH! JAW OPEN: ' + laneName(B.megLane);
        cue = (B.aim === B.megLane) ? 'FIRE [A] JAW CRIT!' : 'AIM ' + laneName(B.megLane);
        prog = 1;
        info = { type: 'meg-charge', lane: B.megLane, label: label, cue: cue, warn: +Math.max(0, 1.15 - B.chargeT).toFixed(2), laneX: ly };
      }
      pw = Math.max(Art.textWidth(label), Art.textWidth(cue)) + 14;
      px0 = Math.max(8, Math.min(472 - pw, 240 - Math.round(pw / 2)));
      py0 = Math.max(104, ly - 34);
      Art.panel(ctx, px0, py0, pw, 24, 'dark');
      Art.text(ctx, label, px0 + 6, py0 + 4, { color: col === '#ff6b35' ? 'red' : 'gold', shadow: 'dark' });
      Art.text(ctx, cue, px0 + 6, py0 + 13, { color: pulse ? '#fff6d8' : '#d4a84f', shadow: 'dark' });
      var barW = pw - 12, bx0 = px0 + 6, by0 = py0 + 21;
      ctx.fillStyle = '#14100c'; ctx.fillRect(bx0, by0, barW, 3);
      ctx.fillStyle = '#2a5a4a'; ctx.fillRect(bx0, by0, barW, 1);
      var sweetW = Math.max(4, Math.round(barW * 0.28)), sweetX = bx0 + barW - sweetW;
      ctx.fillStyle = B.braceT > 0 ? '#7dffd1' : '#d4a84f'; ctx.fillRect(sweetX, by0, sweetW, 1);
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(bx0 + Math.min(barW - 1, Math.round(barW * prog)), by0 - 1, 1, 3);
    } else if (B.bossType === 'skelly_sloop' && (B.bossPhase === 'fuse' || B.bossPhase === 'volley')) {
      var sly = LANE_Y[B.volleyLane] + 6;
      var green = Math.sin(B.t * 20) > 0 ? '#7dffd1' : '#1f7a5a';
      for (var q = 0; q < 32; q++) {
        var qx = 154 + q * 8 + cam;
        if (qx > 430) break;
        if ((q + Math.floor(B.t * 10)) % 3 === 0) continue;
        PX(ctx, q % 2 ? green : '#c8fff0', qx, sly - 1, 2, 1);
        if (q % 5 === 0) PX(ctx, green, qx, sly + 2, 2, 1);
      }
      var slabel = 'VOLLEY ' + laneName(B.volleyLane) + ' ' + (B.bossPhase === 'fuse' ? Math.max(0, 1.25 - B.fuse).toFixed(1) + 'S' : 'FIRE!');
      var scue = B.braceT > 0 ? 'BRACED' : (ammoIdNow() === 'chain' ? 'CHAIN SNAG [A] / BRACE [B]' : 'BRACE [B]');
      var spw = Math.max(Art.textWidth(slabel), Art.textWidth(scue)) + 14;
      var spx = Math.max(8, Math.min(472 - spw, 240 - Math.round(spw / 2))), spy = Math.max(104, sly - 34);
      Art.panel(ctx, spx, spy, spw, 24, 'dark');
      Art.text(ctx, slabel, spx + 6, spy + 4, { color: 'teal', shadow: 'dark' });
      Art.text(ctx, scue, spx + 6, spy + 13, { color: green, shadow: 'dark' });
      var sbarW = spw - 12;
      ctx.fillStyle = '#14100c'; ctx.fillRect(spx + 6, spy + 21, sbarW, 3); ctx.fillStyle = '#2a5a4a'; ctx.fillRect(spx + 6, spy + 21, sbarW, 1);
      var spr = B.bossPhase === 'fuse' ? Math.min(1, B.fuse / 1.25) : 1;
      ctx.fillStyle = '#7dffd1'; ctx.fillRect(spx + 6 + Math.min(sbarW - 1, Math.round(sbarW * spr)), spy + 20, 1, 3);
      info = { type: 'sloop-' + B.bossPhase, lane: B.volleyLane, label: slabel, cue: scue, warn: B.bossPhase === 'fuse' ? +(1.25 - B.fuse).toFixed(2) : 0, laneX: sly };
    } else if (B.bossType === 'kraken' && B.tentacles) {
      var pinned = !!(window.Ammo && Ammo.bound && Ammo.bound() > 0);
      var tx0 = [58, 216, 374];
      for (var t3 = 0; t3 < 3; t3++) {
        var tt = B.tentacles[t3]; if (!tt || tt.up <= 0.1 || !tt.slam) continue;
        if (tt.down) continue;
        var cx3 = tx0[t3] + cam, rr3 = 12 + Math.round(Math.sin(B.t * 10) * 2);
        pixelRing(ctx, cx3, 204, rr3, pinned ? '#9aa7b0' : (Math.sin(B.t * 22) > 0 ? '#ffd166' : '#ff8a1c'), Math.floor(B.t * 10) & 3, 0);
      }
      var klabel = pinned ? 'PINNED! CHAINSHOT HOLD ' + Math.ceil((window.Ammo ? Ammo.bound() : 0)) + 'S' : 'TENTACLE CURL: AIM ' + ['PORT', 'STERN', 'STARBOARD'][B.aim];
      var kcue = B.braceT > 0 ? 'BRACED' : 'CUT IT [A] / BRACE [B]';
      var kpw = Math.max(Art.textWidth(klabel), Art.textWidth(kcue)) + 14;
      var kpx = Math.max(8, Math.min(472 - kpw, 240 - Math.round(kpw / 2))), kpy = 162;
      Art.panel(ctx, kpx, kpy, kpw, 22, 'dark');
      Art.text(ctx, klabel, kpx + 6, kpy + 4, { color: pinned ? 'bone' : 'gold', shadow: 'dark' });
      Art.text(ctx, kcue, kpx + 6, kpy + 13, { color: pinned ? '#9aa7b2' : '#fff6d8', shadow: 'dark' });
      info = { type: pinned ? 'kraken-pinned' : 'kraken-' + (B.bossPhase || 'wrap'), lane: B.aim, label: klabel, cue: kcue, warn: 0, laneX: 204 };
    }
    B.telegraphInfo = info;
    return info;
  }

  function drawAim(ctx, cam) {
    ensureArt();
    var g = computeGuide(cam);
    B.guideInfo = g;
    var o = g.origin, lead = g.lead, st = g.station;
    var am = g.ammo, col = am.cool || '#cfd8dc';
    var hot = g.window;
    /* station origin anchor: 1px ink + brass corner ticks at the real muzzle / release point */
    ctx.fillStyle = '#14100c'; ctx.fillRect(o.x - 4, o.y - 4, 9, 9);
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(o.x - 3, o.y - 3, 7, 1); ctx.fillRect(o.x - 3, o.y - 3, 1, 7);
    ctx.fillRect(o.x - 3, o.y + 3, 7, 1); ctx.fillRect(o.x + 3, o.y - 3, 1, 7);
    ctx.fillStyle = hot ? '#fff6d8' : col; ctx.fillRect(o.x - 1, o.y - 1, 3, 3);
    /* segmented pixel lead-aim guide from the muzzle / release point to the ghosted impact pip */
    var dx = lead.x - o.x, dy = lead.y - o.y, dist = Math.hypot(dx, dy) || 1;
    var ux = dx / dist, uy = dy / dist;
    for (var d0 = 10; d0 < dist - 8; d0 += 12) {
      var px = o.x + ux * d0, py = o.y + uy * d0;
      var lean = (Math.floor(d0 / 12) % 2) ? '#fff6d8' : (hot ? '#ffd166' : col);
      ctx.fillStyle = '#14100c';
      ctx.fillRect(Math.round(px - uy * 2) - 1, Math.round(py + ux * 2) - 1, 3, 3);
      ctx.fillStyle = lean;
      ctx.fillRect(Math.round(px - uy * 2), Math.round(py + ux * 2), 1, 1);
      ctx.fillRect(Math.round(px + uy * 2), Math.round(py - ux * 2), 1, 1);
    }
    /* baked reticle at the aim lane + ammo-specific lead pip readout */
    ctx.drawImage(SPR.reticle, Math.round(g.target.x - 17), Math.round(g.target.y - 17));
    if (st !== 'center') {
      if (am.id === 'iron') {
        drawBracket(ctx, lead.x, lead.y, 7, hot ? '#ffd166' : '#efe3c6');
        ctx.fillStyle = hot ? '#ff8a1c' : '#d4a84f'; ctx.fillRect(lead.x - 1, lead.y - 1, 3, 3);
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(lead.x, lead.y - 1, 1, 1);
      } else if (am.id === 'chain') {
        for (var ct = -2; ct <= 2; ct++) {
          ctx.fillStyle = '#14100c'; ctx.fillRect(lead.x + ct * 5 - 1, lead.y - 9, 3, 19);
          ctx.fillStyle = ct % 2 ? '#9aa7b2' : '#e8f6ff'; ctx.fillRect(lead.x + ct * 5, lead.y - 8 + (Math.abs(ct) % 2) * 2, 1, 7);
          ctx.fillRect(lead.x + ct * 5, lead.y + 2, 1, 6);
        }
        ctx.fillStyle = '#f4f0dc'; ctx.fillRect(lead.x - 3, lead.y - 2, 7, 1); ctx.fillRect(lead.x - 3, lead.y + 2, 7, 1);
      } else if (am.id === 'fire') {
        pixelRing(ctx, lead.x, lead.y, 14, '#ff8a1c', Math.floor(B.t * 8) & 3, 0);
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(lead.x - 1, lead.y - 1, 3, 3);
      } else {
        var pulse = hot && Math.sin(B.t * 18) > 0;
        pixelRing(ctx, lead.x, lead.y, 18 + (pulse ? 1 : 0), pulse ? '#fff6d8' : '#ffd166', Math.floor(B.t * 10) & 3, 0);
        ctx.fillStyle = '#14100c'; ctx.fillRect(lead.x - 3, lead.y - 3, 7, 7);
        ctx.fillStyle = hot ? '#ffd166' : '#ff8a1c'; ctx.fillRect(lead.x - 2, lead.y - 2, 5, 5);
        ctx.fillStyle = '#fff6d8'; ctx.fillRect(lead.x - 1, lead.y - 1, 2, 2);
      }
    }
    /* One compact readout under the ghost pip. The loaded shot is already named in the ammo strip,
       so iron only labels the pip (HULL PIP) instead of repeating IRON HULL PIP over the sea. */
    var readout = st === 'center' ? 'REPAIR + KEG DROP'
      : (am.id === 'iron' ? am.guide
        : am.short + ' ' + am.guide + (am.id === 'blunder' && g.window ? (g.krakenWindow ? ' TENTACLE WINDOW!' : ' JAW WINDOW!') : ''));
    var rx = Math.max(84, Math.min(396, lead.x));
    var ry = Math.min(238, lead.y + (am.id === 'fire' ? 20 : 23));
    /* Megalodon: the splash crown and tail fin own the water above; park the readout on open water below the foam */
    if (B.bossType === 'megalodon') { ry = 212; rx = Math.max(150, Math.min(396, lead.x)); }
    var rw = Art.textWidth(readout) + 10;
    var rl = rx - Math.round(rw / 2);
    ctx.fillStyle = '#14100c'; ctx.fillRect(rl - 1, ry - 2, rw + 2, 12);
    ctx.fillStyle = '#9aa7b2'; ctx.fillRect(rl, ry - 1, rw, 1);
    ctx.fillStyle = '#1b2a34'; ctx.fillRect(rl, ry, rw, 9);
    ctx.fillStyle = '#0c141c'; ctx.fillRect(rl, ry + 8, rw, 1);
    Art.text(ctx, readout, rx, ry + 1, { color: hot && am.id === 'blunder' ? 'gold' : (am.id === 'iron' ? 'bone' : 'teal'), align: 'center', shadow: null });
    /* reload sweet-spot ring at the muzzle (cannon stations only) */
    if (st !== 'center' && B.reload > 0 && B.reloadMax > 0) {
      var frac = Math.max(0, Math.min(1, B.reload / B.reloadMax));
      var ringX = o.x + g.mirror * 10, ringY = o.y - 14;
      pixelRing(ctx, ringX, ringY, 11, '#14100c', 0, 0);
      var segs = 12;
      for (var si = 0; si < segs; si++) {
        var ang = (si / segs) * Math.PI * 2 - Math.PI / 2;
        var sx = Math.round(ringX + Math.cos(ang) * 11), sy = Math.round(ringY + Math.sin(ang) * 11);
        var txp = Math.round(ringX - Math.cos(ang) * 11), typ = Math.round(ringY - Math.sin(ang) * 11);
        ctx.fillStyle = si >= segs - 4 ? (inSweetSpot() ? '#fff6d8' : '#ffd166') : (frac < 0.5 ? '#2a9dbf' : '#d4a84f');
        ctx.fillRect(txp, typ, 2, 2);
      }
      if (inSweetSpot()) pixelRing(ctx, ringX, ringY, 13, Math.sin(B.t * 24) > 0 ? '#fff6d8' : '#ffd166', Math.floor(B.t * 14) & 3, 0);
      ctx.fillStyle = '#14100c'; ctx.fillRect(o.x, o.y - 20, 3, 3); ctx.fillStyle = '#ffd166'; ctx.fillRect(o.x + 1, o.y - 19, 1, 1);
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
  /* top of the taller touch pad in full-buffer units (before the scene-local ox/oy shift).
     draw() uses it to keep the 480x320 action band above the docked portrait command bar. */
  function padTopBuffer() {
    if (!(window.Viewport && Viewport.mobile)) return null;
    var scr = document.getElementById('screen'); if (!scr) return null;
    var sr = scr.getBoundingClientRect(); if (!sr.width || !sr.height) return null;
    var sy = Viewport.h / sr.height, top = 1e9;
    ['dpad', 'abtns'].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      if (getComputedStyle(el).display === 'none') return;
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      top = Math.min(top, (r.top - sr.top) * sy);
    });
    return isFinite(top) && top < 1e8 ? top : null;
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
      /* Portrait: 3 station plates over FIRE / BRACE. rowH 56 + 6 hit padding = 62 buffer px, which stays
         >= 44 CSS px down to 360x640. pad 6 / gap 8 give every plate a clear 15px+ label margin. The bar
         docks 6 buffer px above the taller pad. On short screens (375x667, 360x640) that puts the top edge
         inside the lower action band; never shove it down on top of the D-pad / A-B buttons. */
      var barW = W - 12, bx = 6, pad = 6, gap = 8, rowH = 56;
      var h = pad * 2 + rowH * 2 + gap;
      var padTop = Math.min(tp.dp ? tp.dp.t : 1e9, tp.ab ? tp.ab.t : 1e9);
      if (!isFinite(padTop)) padTop = H - 8;
      var bottom = Math.round(padTop - 6);
      var y = Math.max(104, bottom - h);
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
  /* every action plate keeps at least 10 buffer px of clear horizontal padding: step the label down to the
     compact plate text, then to scale 1, rather than letting a long word crowd the bevel */
  function barLabelFit(b) {
    var pad = 12, w = b.w - pad * 2, sc = b.scale || 1, lab = String(b.label || '');
    function tw(str, s) { return Art.textWidth ? Art.textWidth(str, s) : String(str).length * 6 * s; }
    var compact = lab;
    if (b.act === 'station') compact = STATION_SHORT[STATIONS[b.index]] || lab;
    else if (b.act === 'fire') compact = lab.replace(' [A]', '');
    else if (b.act === 'brace') compact = lab.replace(' [B]', '');
    if (tw(lab, sc) > w && compact && tw(compact, sc) <= w) lab = compact;
    if (tw(lab, sc) > w && sc > 1) sc = 1;
    if (tw(lab, sc) > w && compact && tw(compact, sc) <= w) lab = compact;
    if (tw(lab, sc) > w) lab = compact;
    return { label: lab, scale: sc };
  }
  function drawBarButton(ctx, b) {
    Art.panel(ctx, b.x, b.y, b.w, b.h, 'hud');
    if (b.sel) {
      ctx.fillStyle = '#d4a84f';
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 1); ctx.fillRect(b.x + 2, b.y + b.h - 3, b.w - 4, 1);
      ctx.fillRect(b.x + 2, b.y + 2, 1, b.h - 4); ctx.fillRect(b.x + b.w - 3, b.y + 2, 1, b.h - 4);
    }
    var fit = barLabelFit(b), sc = fit.scale;
    var ty = b.y + Math.round((b.h - (sc === 2 ? 14 : 8)) / 2);
    Art.text(ctx, fit.label, b.x + Math.round(b.w / 2), ty, { color: b.sel ? 'brass' : (b.act === 'fire' || b.act === 'brace' ? '#fff6d8' : 'bone'), align: 'center', scale: sc, shadow: 'dark' });
  }
  function drawMobileCommandBar(ctx, L) {
    Art.panel(ctx, L.x, L.y, L.w, L.h, 'parch');
    var fits = [];
    for (var i = 0; i < L.buttons.length; i++) {
      var b = L.buttons[i];
      drawBarButton(ctx, b);
      var fit = barLabelFit(b);
      fits.push({ act: b.act, index: b.index, x: b.x, y: b.y, w: b.w, h: b.h, label: fit.label, scale: fit.scale, margin: Math.floor((b.w - (Art.textWidth ? Art.textWidth(fit.label, fit.scale) : 0)) / 2) });
      B.barHits.push({ x: b.x, y: b.y - 2, w: b.w, h: b.h + (L.portrait ? 6 : 4), act: b.act, index: b.index });
    }
    if (L.hint) Art.text(ctx, L.hint, L.x + Math.round(L.w / 2), L.y + 5 + L.buttons[0].h + 3, { color: 'ink', align: 'center' });
    /* snapshot for layout checks: bar rect in scene-local space + fitted plate labels and side margins */
    B.barLay = { portrait: !!L.portrait, x: L.x, y: L.y, w: L.w, h: L.h, buttons: fits, hits: B.barHits.slice() };
  }

  /* Loaded shot strip: row 1 swatch + name + [C] hint, row 2 three padded drum chips. Drawn here (not by
     Ammo.draw) so the label rows never collide with the count chips at any viewport width. */
  function drawAmmoStrip(ctx, hot) {
    if (!window.Ammo) return;
    var x = HUD.ammo.x, y = HUD.ammo.y, w = HUD.ammo.w, h = HUD.ammo.h;
    var t = Ammo.get(), types = Ammo.TYPES;
    Art.panel(ctx, x, y, w, h, 'dark');
    /* loaded shot swatch with a 1px dark ink outline and brass top highlight */
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + 5, y + 4, 10, 10);
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(x + 6, y + 4, 8, 1);
    ctx.fillStyle = t.cool; ctx.fillRect(x + 6, y + 5, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 6, y + 5, 8, 1);
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + 8, y + 8, 4, 2);
    /* row 1: loaded shot name left, [C] chip in its own outlined slot right, wide gutter between.
       AMMO_INSET keeps the chip 4px clear of the panel's right ink rim in every view (incl. 844x390). */
    var AMMO_INSET = 4;
    Art.text(ctx, String(t.name || ''), x + 19, y + 4, { color: 'white', shadow: null });
    var cw = Art.textWidth ? Art.textWidth('[C]') : 17;
    var chipEnd = x + w - 1 - AMMO_INSET;              /* exclusive right edge: 4px gap to the panel ink rim */
    ctx.fillStyle = '#14100c'; ctx.fillRect(chipEnd - cw - 5, y + 3, cw + 5, 10);
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(chipEnd - cw - 4, y + 4, cw + 3, 1);
    Art.text(ctx, '[C]', chipEnd - 2, y + 4, { color: 'teal', align: 'right', shadow: null });
    /* row 2: three drum chips with clear inner padding; chip = 1px ink frame + top bevel + centred count */
    var chips = types.length - 1, innerX = x + 5, innerW = w - 10, gap = 3;
    var chipW = Math.floor((innerW - gap * Math.max(0, chips - 1)) / Math.max(1, chips));
    for (var i = 0; i < chips; i++) {
      var q = types[i + 1], n = (Ammo.stock ? (Ammo.stock(q.id) | 0) : 0), sel = (t.id === q.id);
      var cx = innerX + i * (chipW + gap), cy = y + 14;
      ctx.fillStyle = '#14100c'; ctx.fillRect(cx - 1, cy - 1, chipW + 2, 11);
      ctx.fillStyle = sel ? '#2f5566' : '#16242c'; ctx.fillRect(cx, cy, chipW, 9);
      if (sel) { ctx.fillStyle = '#d4a84f'; ctx.fillRect(cx, cy, chipW, 1); ctx.fillRect(cx, cy + 8, chipW, 1); }
      else { ctx.fillStyle = '#243844'; ctx.fillRect(cx, cy, chipW, 1); }
      Art.text(ctx, q.short + ' ' + n, cx + (chipW >> 1), cy + 1, { color: n > 0 ? (sel ? 'gold' : 'bone') : 'steel', align: 'center', shadow: null });
    }
    /* burn / rigging timers on their own outlined strips under the panel when active */
    var burn = (Ammo.burnLeft ? Ammo.burnLeft() : 0), bound = (Ammo.bound ? Ammo.bound() : 0);
    if (burn > 0) { Art.panel(ctx, x, y + h, 92, 12, 'dark'); Art.text(ctx, 'BURNING ' + Math.ceil(burn) + 'S', x + 5, y + h + 2, { color: 'gold', shadow: 'dark' }); }
    if (bound > 0) { Art.panel(ctx, x + 96, y + h, 92, 12, 'dark'); Art.text(ctx, 'RIGGING ' + Math.ceil(bound) + 'S', x + 100, y + h + 2, { color: 'teal', shadow: 'dark' }); }
    if (hot) {
      var hHit = 26;
      try {
        var scr = document.getElementById('screen'), rc = scr ? scr.getBoundingClientRect() : null;
        var cssY = (rc && rc.height && window.Viewport && Viewport.h) ? rc.height / Viewport.h : 1;
        if (cssY > 0) hHit = Math.max(26, Math.ceil(46 / cssY));
      } catch (e) { }
      hot.push({ x: x, y: Math.round(y - (hHit - 26) / 2), w: w, h: hHit, act: 'ammo' });
    }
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
    Art.text(ctx, B.captain ? B.bossName : B.bossType === 'kraken' ? 'THE KRAKEN' : B.bossType === 'megalodon' ? B.bossName : 'SKELETON SLOOP', 260, 9, { color: 'teal', shadow: null });
    Art.text(ctx, Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, 466, 9, { color: 'gold', align: 'right', shadow: null });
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
    Art.text(ctx, ((specNow().klass || 'sloop') + ' HULL').toUpperCase(), HUD.hull.x + 6, HUD.hull.y + 4, { color: 'teal', shadow: null });
    Art.text(ctx, Math.max(0, Math.ceil(hull)) + '/' + maxHull, HUD.hull.x + HUD.hull.w - 6, HUD.hull.y + 4, { color: hf < 0.35 ? 'red' : 'bone', align: 'right', shadow: null });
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
    Art.text(ctx, bLabel, HUD.counter.x + 6, HUD.counter.y + 4, { color: bCd > 0 ? 'grey' : 'white', shadow: null });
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
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'submerge') {
      cue = { label: 'FIN LOCK ' + laneName(B.megLane) + ' - BRACE [B]', short: 'FIN LOCK ' + laneName(B.megLane) + ' - BRACE', col: 'gold', right: Math.max(0, 1.5 - B.bossT).toFixed(1) + 'S', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'charge') {
      cue = { label: 'JAW OPEN! AIM ' + laneName(B.megLane), short: 'JAW OPEN ' + laneName(B.megLane), col: 'gold', right: 'FIRE [A]', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'stunned') {
      cue = { label: 'STAGGERED! BELLY OPEN', short: 'BELLY OPEN', col: 'gold', right: 'FIRE [A]', bar: 0 };
    } else if (B.bossType === 'kraken' && B.tentacles) {
      var pinNow = B.pinShown || !!(window.Ammo && Ammo.bound && Ammo.bound() > 0);
      cue = { label: pinNow ? 'PINNED! TENTACLE HELD' : 'TENTACLE CURL - CUT IT [A]', short: pinNow ? 'TENTACLE PINNED' : 'CUT TENTACLE [A]', col: pinNow ? 'bone' : 'teal', right: 'BRACE [B]', bar: 0 };
    } else if (B.bossType === 'skelly_sloop' && (B.bossPhase === 'fuse' || B.bossPhase === 'volley')) {
      cue = { label: 'VOLLEY ' + laneName(B.volleyLane) + ' INCOMING', short: 'VOLLEY ' + laneName(B.volleyLane) + '!', col: 'teal', right: B.braceT > 0 ? 'BRACED' : 'BRACE [B]', bar: 0 };
    } else if (B.keg) {
      cue = { label: 'KEG IN LANE ' + (B.keg.lane + 1), short: 'KEG LANE ' + (B.keg.lane + 1), col: 'green', right: 'AIM + FIRE [A]', bar: 0 };
    }
    if (cue) {
      var sx0 = HUD.status.x, sy0 = HUD.status.y;
      B.hudRects.status = HUD.status;
      Art.panel(ctx, sx0, sy0, HUD.status.w, HUD.status.h, 'dark');
      /* fit the left label beside the right readout: compact form first, ellipsis only as a last resort */
      var rtxt = String(cue.right || '');
      var rtw = Art.textWidth ? Art.textWidth(rtxt) : rtxt.length * 6;
      var avail = HUD.status.w - 12 - rtw - 6;
      var ltxt = String(cue.label || '');
      if (Art.textWidth && Art.textWidth(ltxt) > avail && cue.short) ltxt = cue.short;
      if (Art.textWidth && Art.textWidth(ltxt) > avail) ltxt = Viewport.clipText(ltxt, Math.max(6, Math.floor(avail / 6)));
      var ltw = Art.textWidth ? Art.textWidth(ltxt) : ltxt.length * 6;
      B.cueFit = { label: ltxt, right: rtxt, gap: (HUD.status.w - 12) - ltw - rtw };
      Art.text(ctx, ltxt, sx0 + 6, sy0 + 5, { color: cue.col, shadow: null });
      Art.text(ctx, rtxt, sx0 + HUD.status.w - 6, sy0 + 5, { color: cue.col === 'teal' ? 'white' : 'gold', align: 'right', shadow: null });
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

    else B.cueFit = null;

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
    if (window.Ammo) { try { drawAmmoStrip(ctx, B.barHits); } catch (e) { } }

    /* command bar: mobile uses the pad-safe layout; desktop keeps the aged parchment strip */
    var barLay = commandBarLayout();
    if (barLay) {
      /* portrait command bar is drawn after the 480x320 scene clip, in the pad strip below */
      if (!barLay.portrait) drawMobileCommandBar(ctx, barLay);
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

  /* Portrait battle HUD (390x844 and taller): 2x type on opaque plates that fill the dead sky
     above the centred 480x320 action band. Absolute buffer coordinates, recorded in B.hudRects. */
  var HUDP_H = 244;
  var HP = {
    sos: { x: 8, y: 6, w: 272, h: 46 },
    counter: { x: 286, y: 6, w: 186, h: 46 },
    boss: { x: 8, y: 56, w: 464, h: 40 },
    status: { x: 8, y: 100, w: 464, h: 36 },
    hull: { x: 8, y: 142, w: 224, h: 40 },
    keg: { x: 240, y: 142, w: 232, h: 40 },
    ammo: { x: 8, y: 188, w: 464, h: 56 }
  };
  function pTapH() {
    var cssY = 1;
    try {
      var scr = document.getElementById('screen'), rc = scr ? scr.getBoundingClientRect() : null;
      if (rc && rc.height && window.Viewport && Viewport.h) cssY = rc.height / Viewport.h;
    } catch (e) { }
    return Math.max(56, Math.ceil(46 / Math.max(0.2, cssY)));
  }
  function pBar(ctx, x, y, w, h, frac, col, hi) {
    ctx.fillStyle = '#14100d'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#231b14'; ctx.fillRect(x, y, w, h);
    var fw = Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac))));
    if (fw > 0) {
      ctx.fillStyle = col; ctx.fillRect(x, y, fw, h);
      ctx.fillStyle = hi; ctx.fillRect(x, y, fw, Math.min(2, h));
      ctx.fillStyle = '#14100d'; ctx.fillRect(x + fw, y, 1, h);
    }
  }
  function drawHudPortrait(ctx) {
    var boss = B.v.boss || { hp: 0, maxHp: 1 };
    var frac = Math.max(0, Math.min(1, boss.hp / (boss.maxHp || 1)));
    var blink = Math.sin(B.banner * 9) > 0;
    var fit = Viewport.fitText, toes = myStation();
    var tapH = pTapH();
    B.hudP = { sos: HP.sos, counter: HP.counter, boss: HP.boss, status: HP.status, hull: HP.hull, keg: HP.keg, ammo: HP.ammo };
    B.hudRects = B.hudP;
    /* SOS / boss name plate */
    Art.panel(ctx, HP.sos.x, HP.sos.y, HP.sos.w, HP.sos.h, 'parch');
    Art.text(ctx, fit('[!] CREW SOS', 142, 2), 16, 11, { color: blink ? 'red' : 'ink', scale: 2, shadow: null });
    var defenders = Crew.defendersOf(B.v.id).length;
    Art.text(ctx, fit(defenders + ' AT GUNS', 108, 2), 272, 11, { color: 'ink', align: 'right', scale: 2, shadow: null });
    Art.text(ctx, fit(B.bossName, 256, 2), 16, 29, { color: 'brown', scale: 2, shadow: null });
    /* counter plate: label, cooldown readout and charge bar */
    var bLabel = braceLabel();
    var bCd = B.captain === 'gilded' ? B.waterCd : B.captain === 'shadow' ? B.lanternCd : B.braceCd;
    var bMax = B.captain === 'gilded' ? 9 : B.captain === 'shadow' ? 8 : 3;
    Art.panel(ctx, HP.counter.x, HP.counter.y, HP.counter.w, HP.counter.h, 'dark');
    Art.text(ctx, fit(bLabel, 110, 2), 294, 11, { color: bCd > 0 ? 'grey' : 'white', scale: 2, shadow: null });
    Art.text(ctx, bCd > 0 ? Math.ceil(bCd) + 'S' : 'READY', 464, 11, { color: bCd > 0 ? 'steel' : 'brass', align: 'right', scale: 2, shadow: null });
    pBar(ctx, 294, 34, 170, 8, bCd > 0 ? 1 - bCd / bMax : 1, (B.braceT > 0 || B.capRust > 0 || B.capLit > 0) ? '#d4a84f' : '#2a9d8f', '#fff6d8');
    /* boss health plate */
    var bTitle = B.captain ? B.bossName : B.bossType === 'kraken' ? 'THE KRAKEN' : B.bossType === 'megalodon' ? B.bossName : 'SKELETON SLOOP';
    Art.panel(ctx, HP.boss.x, HP.boss.y, HP.boss.w, HP.boss.h, 'dark');
    Art.text(ctx, fit(bTitle, 286, 2), 16, 61, { color: 'teal', scale: 2, shadow: null });
    Art.text(ctx, Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, 464, 61, { color: 'gold', align: 'right', scale: 2, shadow: null });
    var bk = frac > 0.5 ? ['#5fae4a', '#b6e39a'] : frac > 0.22 ? ['#d4a84f', '#fff0b8'] : ['#e07a2a', '#ffd0a0'];
    pBar(ctx, 16, 80, 448, 10, frac, bk[0], bk[1]);
    /* status / cue plate: same cue grammar as the in-band HUD */
    var cue = null;
    if (B.captain === 'ashen') {
      if (B.fire > 0) cue = { label: 'FIRE!', col: blink ? 'red' : 'gold', right: Math.round(B.fire) + '%', bar: Math.min(1, B.fire / 100) };
      else cue = { label: B.ashOpen > 0 ? '[A] CUTLASS COMBO -35' : 'FIRE OUT', col: 'teal', right: B.ashOpen > 0 ? 'BOARD!' : 'DECK SAFE', bar: 0 };
    } else if (B.captain === 'gilded' && B.capRust > 0) {
      cue = { label: 'SOAKED - GOLD RUSTS', col: 'teal', right: Math.ceil(B.capRust) + 'S', bar: 0 };
    } else if (B.captain === 'shadow' && B.capLit > 0) {
      cue = { label: 'LANTERN LIT - SHADOW BURNS', col: 'gold', right: Math.ceil(B.capLit) + 'S', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'submerge') {
      cue = { label: 'FIN LOCK ' + laneName(B.megLane) + ' - BRACE [B]', col: 'gold', right: Math.max(0, 1.5 - B.bossT).toFixed(1) + 'S', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'charge') {
      cue = { label: 'JAW OPEN! AIM ' + laneName(B.megLane), col: 'gold', right: 'FIRE [A]', bar: 0 };
    } else if (B.bossType === 'megalodon' && B.bossPhase === 'stunned') {
      cue = { label: 'STAGGERED! BELLY OPEN', col: 'gold', right: 'FIRE [A]', bar: 0 };
    } else if (B.bossType === 'kraken' && B.tentacles) {
      var pinNow = B.pinShown || !!(window.Ammo && Ammo.bound && Ammo.bound() > 0);
      cue = { label: pinNow ? 'PINNED! TENTACLE HELD' : 'TENTACLE CURL - CUT IT [A]', col: pinNow ? 'bone' : 'teal', right: 'BRACE [B]', bar: 0 };
    } else if (B.bossType === 'skelly_sloop' && (B.bossPhase === 'fuse' || B.bossPhase === 'volley')) {
      cue = { label: 'VOLLEY ' + laneName(B.volleyLane) + ' INCOMING', col: 'teal', right: B.braceT > 0 ? 'BRACED' : 'BRACE [B]', bar: 0 };
    } else if (B.keg) {
      cue = { label: 'KEG IN LANE ' + (B.keg.lane + 1), col: 'green', right: 'AIM + FIRE [A]', bar: 0 };
    }
    Art.panel(ctx, HP.status.x, HP.status.y, HP.status.w, HP.status.h, 'dark');
    if (cue) {
      var rt = String(cue.right || ''), rtw = Art.textWidth ? Art.textWidth(rt, 2) : rt.length * 12;
      Art.text(ctx, fit(cue.label, 438 - rtw, 2), 16, 108, { color: cue.col, scale: 2, shadow: null });
      if (rt) Art.text(ctx, rt, 464, 108, { color: cue.col, align: 'right', scale: 2, shadow: null });
      if (cue.bar) pBar(ctx, 16, 126, 448, 5, cue.bar, '#e07a2a', '#ffd0a0');
    } else {
      Art.text(ctx, fit(toes === 'center' ? 'CENTRE: REPAIR THE HULL' : 'TAP PORT / CENTRE / STARBOARD TO AIM', 448, 2), 16, 111, { color: 'steel', scale: 2, shadow: null });
    }
    /* hull plate */
    var hull = boss.sloopHp || 0, maxHull = boss.maxSloopHp || 100;
    var hf = Math.max(0, Math.min(1, hull / maxHull));
    Art.panel(ctx, HP.hull.x, HP.hull.y, HP.hull.w, HP.hull.h, 'dark');
    Art.text(ctx, 'HULL', 16, 148, { color: 'teal', scale: 2, shadow: null });
    Art.text(ctx, Math.max(0, Math.ceil(hull)) + '/' + maxHull, 224, 148, { color: hf < 0.35 ? 'red' : 'bone', align: 'right', scale: 2, shadow: null });
    var hk = hf > 0.5 ? ['#3fb6cf', '#c8f6ff'] : hf > 0.25 ? ['#d4a84f', '#fff0b8'] : ['#e07a2a', '#ffd0a0'];
    pBar(ctx, 16, 168, 208, 8, hf, hk[0], hk[1]);
    /* keg chip: a live touch action (no keyboard token) whenever the crow's nest holds kegs */
    var kegs = window.Arc ? Arc.kegs() : 0;
    Art.panel(ctx, HP.keg.x, HP.keg.y, HP.keg.w, HP.keg.h, 'parch');
    if (kegs > 0) {
      Art.text(ctx, 'FIRE KEG', 248, 155, { color: 'red', scale: 2, shadow: null });
      Art.text(ctx, fit((Arc.kegFmt ? Arc.kegFmt(kegs) : String(kegs)) + ' IN NEST', 120, 2), 464, 155, { color: 'brown', align: 'right', scale: 2, shadow: null });
      B.barHits.push({ x: HP.keg.x - (B.ox || 0), y: (188 - tapH) - (B.oy || 0), w: HP.keg.w, h: tapH, act: 'keg' });
    } else {
      Art.text(ctx, 'KEG NEST', 248, 155, { color: 'brown', scale: 2, shadow: null });
      Art.text(ctx, 'EMPTY', 464, 155, { color: 'ink', align: 'right', scale: 2, shadow: null });
    }
    /* ammo plate: loaded shot + three drum chips at 2x; tap the plate to cycle the shot */
    Art.panel(ctx, HP.ammo.x, HP.ammo.y, HP.ammo.w, HP.ammo.h, 'dark');
    if (window.Ammo) {
      var t = Ammo.get(), types = Ammo.TYPES;
      ctx.fillStyle = '#14100c'; ctx.fillRect(15, 197, 16, 16);
      ctx.fillStyle = '#d4a84f'; ctx.fillRect(16, 197, 14, 2);
      ctx.fillStyle = t.cool; ctx.fillRect(16, 199, 14, 12);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(16, 199, 14, 2);
      Art.text(ctx, fit(t.name, 300, 2), 40, 197, { color: 'white', scale: 2, shadow: null });
      var burn = (Ammo.burnLeft ? Ammo.burnLeft() : 0), bound = (Ammo.bound ? Ammo.bound() : 0);
      var hintTxt = burn > 0 ? 'BURNING ' + Math.ceil(burn) + 'S' : bound > 0 ? 'RIGGED ' + Math.ceil(bound) + 'S' : 'TAP: SWAP';
      Art.text(ctx, hintTxt, 464, 197, { color: burn > 0 ? 'gold' : 'teal', align: 'right', scale: 2, shadow: null });
      var chips = types.length - 1, chipW = Math.floor((448 - 6 * Math.max(0, chips - 1)) / Math.max(1, chips));
      for (var i = 0; i < chips; i++) {
        var q = types[i + 1], n = (Ammo.stock ? (Ammo.stock(q.id) | 0) : 0), sel = (t.id === q.id);
        var cx = 16 + i * (chipW + 6), cy = 220;
        ctx.fillStyle = '#14100c'; ctx.fillRect(cx - 1, cy - 1, chipW + 2, 24);
        ctx.fillStyle = sel ? '#2f5566' : '#16242c'; ctx.fillRect(cx, cy, chipW, 22);
        if (sel) { ctx.fillStyle = '#d4a84f'; ctx.fillRect(cx, cy, chipW, 2); ctx.fillRect(cx, cy + 20, chipW, 2); }
        else { ctx.fillStyle = '#243844'; ctx.fillRect(cx, cy, chipW, 2); }
        Art.text(ctx, q.short + ' ' + n, cx + (chipW >> 1), cy + 4, { color: n > 0 ? (sel ? 'gold' : 'bone') : 'steel', align: 'center', scale: 2, shadow: null });
      }
    }
    B.barHits.push({ x: HP.ammo.x - (B.ox || 0), y: HP.ammo.y - (B.oy || 0), w: HP.ammo.w, h: Math.max(HP.ammo.h, tapH), act: 'ammo' });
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
    /* Portrait fights keep room under the 480x320 action band for the command bar: when the centred band
       would push the bar into the D-pad / A-B pads (375x667, 360x640, 390x844), raise the band just enough
       that the bar docks between the band and the pads instead of covering either one. */
    var portHud = false;
    if (B.phase === 'fight' && window.Viewport && Viewport.portrait) {
      var padTopB = padTopBuffer();
      if (padTopB != null) {
        var barTopB = padTopB - 6 - 132;                    /* 132 = portrait bar height (6+56+8+56+6) */
        var needOy = Math.floor(barTopB - 8 - H);
        if (needOy >= HUDP_H + 6) {
          /* the 2x portrait HUD fits above the band: centre the action between HUD and command bar */
          portHud = true;
          oy = Math.max(HUDP_H + 6, Math.min(needOy, Math.round((HUDP_H + barTopB - H) / 2)));
        } else if (needOy < oy) oy = Math.max(0, needOy);
      }
    }
    B.ox = ox; B.oy = oy;
    var shake = (B.shake > 0 ? Math.round(rnd(B.shake) - B.shake / 2) : 0) + Math.round(B.shakeKickX || 0);
    var shakeY = Math.round((B.shake > 0 ? (rnd(B.shake * 0.6) - B.shake * 0.3) : 0) + (B.shakeKickY || 0));
    /* 3/4 OPEN-OCEAN ENCOUNTER: flat GBA sea fills the screen, player and foe ride it as 3-layer 3/4 ships */
    var storm = B.bossType === 'kraken' ? 'fleet' : (wr === 'storm' || wr === 'fog' || wr === 'ember') ? wr : null;
    if (window.ShipRaster && ShipRaster.seaScene) {
      ShipRaster.seaScene(ctx, B.t, { w: vw, h: vh, horizon: oy + 96, storm: storm, night: !!(window.Life && Life.night && Life.night()) });
    } else {
      ctx.fillStyle = '#184e77'; ctx.fillRect(0, 0, vw, vh);
    }
    ctx.save();
    ctx.translate(ox + shake, oy + shakeY);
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
      if (B.phase === 'fight') { drawAim(ctx, cam); drawTelegraphs(ctx, cam); } else { B.guideInfo = null; B.telegraphInfo = null; }
    } else if (window.Px) {
      /* legacy first-person fallback until the raster sprites decode */
      Px.sky(ctx, B.t, wr, cam); Px.ocean(ctx, wr, cam); Px.crests(ctx, B.t, cam, 1);
      Px.deck(ctx, B.t, cam, liveryNow(), specNow(), { noBarrels: false });
      Px.sail(ctx, B.t, liveryNow(), specNow(), cam, { y: 54 });
      Px.helm(ctx, B.t, { cam: cam, cosmetics: myCos(), captain: true, mate: null });
      drawTentacles(ctx, cam);
      if (B.phase === 'fight') { drawAim(ctx, cam); drawTelegraphs(ctx, cam); } else { B.guideInfo = null; B.telegraphInfo = null; }
    }
    /* [K] keg blast ring: quantized expanding gold/white ring around the boss */
    if (B.kegFx > 0) {
      var kk = Math.min(0.999, 1 - B.kegFx / 0.6);
      var kr = 10 + Math.round(kk * 44);
      pixelRing(ctx, B.kegFxX || BOSS_X, B.kegFxY || BOSS_Y, kr, kk < 0.5 ? '#fff6d8' : '#ffd166', Math.floor(B.t * 14) & 3, 0);
      pixelRing(ctx, B.kegFxX || BOSS_X, B.kegFxY || BOSS_Y, Math.max(2, kr - 10), '#ff8a1c', Math.floor(B.t * 14) & 3, 3);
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
    if (B.phase === 'fight' && !portHud) drawHUD(ctx);
    ctx.restore();
    /* portrait HUD header fills the sky above the centred band (2x labels, touch chips only) */
    if (B.phase === 'fight' && portHud) drawHudPortrait(ctx);
    /* portrait touch command bar docks in the deck strip below the 480x320 action band */
    if (B.phase === 'fight' && window.Viewport && Viewport.mobile) {
      var pLay = commandBarLayout();
      if (pLay && pLay.portrait) {
        ctx.save();
        ctx.translate(ox, oy);
        drawMobileCommandBar(ctx, pLay);
        ctx.restore();
      }
    }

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

  /* Coordinate contract: draw() renders the 480x320 action band at +B.ox/+B.oy and stores every
     hotspot / bar hit rect in scene-local coordinates. Pointer taps arrive in full-buffer coordinates
     (e.g. 693x320 at 844x390 with ox = 107), so handleTap removes the offset exactly once. */
  function bufToScene(x, y) { return { x: x - (B.ox || 0), y: y - (B.oy || 0) }; }
  function handleTap(bx, by) {
    var p = bufToScene(bx, by), x = p.x, y = p.y;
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

  /* [K] FIRE KEG: one crow's nest keg, 250 AoE stagger burst on the boss.
     Cancels a Megalodon charge (stagger + belly exposed), stuns the Kraken,
     silences Skeleton Sloop gunners and clears incoming firebombs. */
  function kegBlast() {
    if (!B.open || !B.v || B.phase !== 'fight') return false;
    if (!window.Arc || Arc.kegs() <= 0) { if (window.Game && Game.toast) Game.toast("NO KEGS IN THE CROW'S NEST", 'grey'); return false; }
    var boss = B.v.boss;
    if (!boss || boss.hp <= 0) return false;
    if (!Arc.takeKeg()) return false;
    if (window.Cmd && Cmd.bump) Cmd.bump('keg', 1);
    boss.hp = Math.max(0, boss.hp - 250);
    B.hitFlash = 0.5; B.shake = 10; B.kegFx = 0.6; B.kegFxX = BOSS_X; B.kegFxY = BOSS_Y;
    B.hitStop = Math.max(B.hitStop || 0, 0.042); B.hitStopMax = B.hitStop;
    kickShake(-1, 8);
    if (B.bossType === 'megalodon') {
      B.bossPhase = 'stunned'; B.bossT = 0; B.chargeT = 0; B.megWarnT = 0; B.stun = Math.max(B.stun, 2.2); B.bellyT = 2.4;
      B.interruptCount++; B.lastResult = { kind: 'KEG BLAST STAGGER', crit: true, sweet: false, ammo: 'keg', dmg: 250, interrupt: true, hitStopMs: 42 };
      floatText(MEG_CALL.x, MEG_CALL.y, 'STAGGERED!', 'gold');
    } else if (B.bossType === 'kraken') {
      B.stun = Math.max(B.stun, 2.2); B.interruptCount++;
      if (B.tentacles) for (var kt = 0; kt < B.tentacles.length; kt++) { if (B.tentacles[kt].up > 0.2) B.tentacles[kt].down = true; }
      B.lastResult = { kind: 'KEG BLAST STAGGER', crit: true, sweet: false, ammo: 'keg', dmg: 250, interrupt: true, hitStopMs: 42 };
      floatText(320, 150, 'STAGGERED!', 'gold');
    } else {
      B.bossPhase = 'idle'; B.bossT = 0; B.shotLeft = 0; B.stun = Math.max(B.stun, 1.6); B.interruptCount++;
      B.lastResult = { kind: 'KEG BLAST STAGGER', crit: true, sweet: false, ammo: 'keg', dmg: 250, interrupt: true, hitStopMs: 42 };
      floatText(336, 150, 'GUNNERS STUNNED!', 'gold');
    }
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
    if (window.Game && Game.toast) Game.toast('KEG DETONATED: 250 AOE STAGGER', 'gold');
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
        hud: B.hudRects || null, ribbon: B.ribbon || null, cueFit: B.cueFit || null,
        barHits: (B.barHits || []).slice(), hotspots: (B.hotspots || []).slice(),
        barLay: B.barLay ? { portrait: !!B.barLay.portrait, x: B.barLay.x, y: B.barLay.y, w: B.barLay.w, h: B.barLay.h, buttons: (B.barLay.buttons || []).slice(), hits: (B.barLay.hits || []).slice() } : null,
        tapSpace: 'scene-local; buffer = local + (ox, oy)'
      };
    },
    /* tactical snapshot for checks and captions */
    dbg: function () {
      var am = (window.Ammo && Ammo.dbg) ? Ammo.dbg() : null;
      return {
        phase: B.phase, bossType: B.bossType, captain: B.captain || null, bossPhase: B.bossPhase, bossT: +B.bossT.toFixed(3),
        station: B.station, aim: B.aim, reload: +B.reload.toFixed(3), reloadMax: +B.reloadMax.toFixed(3),
        sweet: inSweetSpot(), sweetCrit: !!B.sweetCrit, sweetCount: B.sweetCount || 0, jitterCount: B.jitterCount || 0, lastJitter: +(B.lastJitter || 0).toFixed(3),
        megLane: B.megLane, megWarnT: +(B.megWarnT || 0).toFixed(2), bellyT: +(B.bellyT || 0).toFixed(2), volleyLane: B.volleyLane, volleyCount: B.volleyCount || 0,
        krakenInk: +(B.krakenInk || 0).toFixed(2), stun: +(B.stun || 0).toFixed(2), braceT: +(B.braceT || 0).toFixed(2), braceCd: +(B.braceCd || 0).toFixed(2),
        hitStop: +(B.hitStop || 0).toFixed(3), hitStopMs: Math.round((B.hitStopMax || 0) * 1000),
        shake: +(B.shake || 0).toFixed(2), shakeKickX: +(B.shakeKickX || 0).toFixed(2), recoil: +(B.recoil || 0).toFixed(2),
        interruptCount: B.interruptCount || 0, lastResult: B.lastResult || null,
        tentacles: B.tentacles ? B.tentacles.map(function (t) { return { up: +t.up.toFixed(2), slam: !!t.slam, down: !!t.down, pinned: !!t.pinned, slamming: t.slamming === undefined ? null : +t.slamming.toFixed(2) }; }) : null,
        guide: B.guideInfo || null, telegraph: B.telegraphInfo || null,
        ammo: am, bossHp: B.v && B.v.boss ? B.v.boss.hp : null, hullHp: B.v && B.v.boss ? B.v.boss.sloopHp : null
      };
    },
    /* test / capture hooks: force a real fight state without touching sailing systems */
    _debug: {
      start: function (bossType, opts) {
        opts = opts || {};
        bossType = bossType || 'megalodon';
        if (!window.Crew) return false;
        B.dbgSeq = (B.dbgSeq || 0) + 1;
        var id = 'dbg_battle_' + bossType + '_' + B.dbgSeq;
        var def = (Crew.BOSSES && (Crew.BOSSES[bossType] || Crew.BOSSES.cap_gilded)) || { name: bossType.toUpperCase(), hp: 180, sloop: 100 };
        /* fresh synthetic voyage per debug fight: never reuses a resolved boss object */
        Crew.S.voyage = {
          id: id, status: 'active', fromId: 'plunder', toId: 'crook', fromName: 'PLUNDER OUTPOST', toName: 'CROOKS HOLLOW',
          faction: 'hoarders', encounter: { type: bossType, at: 0, cleared: false },
          boss: { type: bossType, captain: opts.captain || null, name: opts.name || def.name, hp: opts.bossHp || def.hp || 180, maxHp: opts.bossHp || def.hp || 180, sloopHp: opts.hullHp || 100, maxSloopHp: 100 }
        };
        if (window.Game && Game.g) Game.g.state = 'battle';
        open(id);
        if (opts.captain) { B.captain = opts.captain; B.bossType = 'skelly_sloop'; }
        B.phase = 'fight'; B.t = 0; B.bossT = 0; B.debugFrozen = false; B._stepping = false;
        B.bossPhase = opts.bossPhase || (bossType === 'megalodon' ? 'circle' : bossType === 'kraken' ? 'idle' : 'idle');
        if (opts.ammo) ammoById(opts.ammo);
        if (opts.station) { B.station = opts.station; try { Crew.setStation(opts.station, id); } catch (e) { } }
        if (opts.aim !== undefined) B.aim = opts.aim;
        return true;
      },
      freeze: function (on) { B.debugFrozen = on !== false; B._stepping = false; return !!B.debugFrozen; },
      step: function (n, dt) {
        dt = dt || 1 / 60;
        var was = B.debugFrozen; B.debugFrozen = false; B._stepping = true;
        for (var i = 0; i < (n || 1); i++) update(dt);
        B._stepping = false; B.debugFrozen = was;
        return { phase: B.phase, bossPhase: B.bossPhase, t: +B.t.toFixed(3), hull: B.v && B.v.boss ? B.v.boss.sloopHp : null, hp: B.v && B.v.boss ? B.v.boss.hp : null };
      },
      pose: function (o) {
        o = o || {};
        if (o.bossPhase !== undefined) { B.bossPhase = o.bossPhase; B.bossT = o.bossT || 0; }
        if (o.bossT !== undefined) B.bossT = o.bossT;
        if (o.station) setStation(o.station);
        if (o.aim !== undefined) B.aim = o.aim;
        if (o.megLane !== undefined) B.megLane = o.megLane;
        if (o.volleyLane !== undefined) B.volleyLane = o.volleyLane;
        if (o.krakenInk !== undefined) B.krakenInk = o.krakenInk;
        if (o.ammo) ammoById(o.ammo);
        if (o.stun !== undefined) B.stun = o.stun;
        if (o.bellyT !== undefined) B.bellyT = o.bellyT;
        if (o.reload !== undefined) { B.reload = o.reload; B.reloadMax = o.reloadMax !== undefined ? o.reloadMax : Math.max(o.reload, reloadTime()); }
        if (o.sweetCrit !== undefined) B.sweetCrit = !!o.sweetCrit;
        if (o.braceT !== undefined) B.braceT = o.braceT;
        if (o.fuse !== undefined) B.fuse = o.fuse;
        if (o.tentacles) {
          B.tentacles = o.tentacles.map(function (t) { return { up: t.up === undefined ? 0.8 : t.up, slam: !!t.slam, down: !!t.down, slamming: t.slamming, pinned: !!t.pinned }; });
          if (o.bossPhase === undefined) B.bossPhase = 'wrap';
        }
        if (o.clearTimers) { B.shots = []; B.enemy = []; B.parts = []; B.floats = []; B.hitStop = 0; }
        return true;
      },
      fire: function () { return fireCannon(); },
      brace: function () { pressB(); return true; },
      ammo: function (id) { return ammoById(id); },
      keg: function (n) { try { if (window.Arc && Arc.addKeg) Arc.addKeg(n === undefined ? 1 : n); } catch (e) { } return Arc && Arc.kegs ? Arc.kegs() : 0; },
      guide: function () { return computeGuide(B.camX || 0); },
      origin: function (st) { return stationOrigin(st, B.camX || 0); },
      tap: function (bx, by) { return handleTap(bx, by); }
    },
    get done() { return B.done; },
    get phase() { return B.phase; },
    B: B
  };
})();
