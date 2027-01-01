/* Keg Lords - procedural island room crawler (js/dungeon.js).
   Island quests run through hand-built, asymmetrical pixel-art chamber archetypes scaled by tier:
     Tier 1 small cays: 1-2 rooms. Tier 2 medium islands: 4-6 rooms + loot alcove.
     Tier 3 strongholds: 8-10 rooms, locked grates, hazards, campfire shrine, Vault at max graph depth.
   All gameplay renders into an internal 480x320 GBA buffer (imageSmoothingEnabled=false,
   1 px #14100d outlines, 4-tone Bayer-dithered ramps, 1-2 px contact shadows, 3/4 wall facades
   drawn in a Y-sorted queue, dithered light pools). Floors are baked offscreen with continuous
   pixel noise (zero 16x16 tile seams); outlines only sit on geometry breaks (cliffs, docks, rims).
   Twin-stick 360 degree play: WASD/arrows or floating thumbstick move, mouse or drag-pad aim,
   [ROLL] dive-roll with i-frames, [B] flips tables/barricades upright as bullet-blocking cover.
   The expedition runs as Extras mode 'dungeon' and exits back to G.state='play'. */
(function () {
  'use strict';

  var W = 480, H = 320, OUT = '#14100d', TILE = 16, GW = 30, GH = 20;
  var BRASS = '#d4a84f', BRASS_D = '#8a6a22', BRASS_L = '#f0d089';
  var BONE = '#efe3c6', BONE_D = '#b9ad94', STEEL = '#9aa7B2', STEEL_D = '#5f6b74', STEEL_L = '#c5d0d8';
  var PARCH = '#d9c18a', PARCH_D = '#b99a64', PARCH_L = '#efe0b4';
  var MINIMAP = { x: 378, y: 4, w: 96, h: 82 };
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var HUD = { x: 6, y: 4, w: 194, h: 74 };
  var ARSENAL_ORDER = ['flintlock', 'eye_of_reach', 'blunderbuss'];
  var ARSENAL = {
    flintlock: {
      id: 'flintlock', name: 'FLINTLOCK', num: 1, slot: 'w_flint',
      cooldown: 0.24, speed: 300, dmg: 2, pellets: 1, spread: 0, life: 0.85, kb: 100, propDmg: 1,
      muzzle: 0.08, kick: 1.2, shake: 1.4, sight: 0, cost: 1,
      desc: 'BALANCED SIDEARM - SNAPPY RELOAD, CRISP KNOCKBACK'
    },
    eye_of_reach: {
      id: 'eye_of_reach', name: 'EYE OF REACH', num: 2, slot: 'w_eye',
      cooldown: 0.44, speed: 540, dmg: 4, pellets: 1, spread: 0.006, life: 1.15, kb: 165, propDmg: 2,
      muzzle: 0.10, kick: 2.2, shake: 2.0, sight: 1, cost: 1,
      desc: 'LONG-RANGE PRECISION - HEAVY BOLT, SLOW RELOAD'
    },
    blunderbuss: {
      id: 'blunderbuss', name: 'BLUNDERBUSS', num: 3, slot: 'w_blunder',
      cooldown: 0.58, speed: 265, dmg: 1, pellets: 6, spread: 0.40, life: 0.30, kb: 110, propDmg: 2,
      muzzle: 0.10, kick: 3.0, shake: 3.0, sight: 0, cost: 1,
      desc: 'CLOSE SCATTER - SIX PELLETS, HEAVY KNOCKBACK, SHORT FALLOFF'
    }
  };
  function normGunId(v) {
    if (window.GunVariants) { var r0 = GunVariants.resolve(v); return r0.fallback ? '' : r0.base; }
    var g = String(v || '').toLowerCase();
    if (g === 'flint' || g === 'pistol' || g === 'w_flint' || g === 'flintlock') return 'flintlock';
    if (g === 'eye' || g === 'reach' || g === 'w_eye' || g === 'eye_of_reach' || g === 'eye-of-reach' || g === 'eyeofreach') return 'eye_of_reach';
    if (g === 'blunder' || g === 'w_blunder' || g === 'blunderbuss' || g === 'blunderbus') return 'blunderbuss';
    return '';
  }
  /* equipped id: exact variant id when known, else base gun; unknown / legacy ids fall back to flintlock */
  function eqGunId(v) {
    if (window.GunVariants) { var r = GunVariants.resolve(v); return r.variant ? r.variant.id : r.base; }
    return normGunId(v) || 'flintlock';
  }
  function savedTownEq() {
    try { var s = window.Extras && Extras.S ? Extras.S() : null; return (s && s.town && s.town.eq) || {}; } catch (e) { return {}; }
  }
  /* older saves carry no town/gun fields at all: fall back to the flintlock sidearm */
  function gunFromSave() { return eqGunId(savedTownEq().gun) || 'flintlock'; }
  function gunSpec(id) {
    var eq = eqGunId(id), baseId = 'flintlock', v = null;
    if (window.GunVariants) { var r = GunVariants.resolve(eq); baseId = r.base; v = r.variant || null; }
    var b = ARSENAL[baseId] || ARSENAL.flintlock, spec = {};
    for (var k in b) spec[k] = b[k];
    spec.base = baseId; spec.id = baseId;
    spec.variant = v ? v.id : '';
    spec.short = v ? v.short : b.name;
    spec.family = 'baseline'; spec.familyTag = 'BASELINE'; spec.mechanic = ''; spec.mods = {}; spec.behavior = {};
    spec.baseStats = { cooldown: b.cooldown, speed: b.speed, dmg: b.dmg, pellets: b.pellets, spread: b.spread, life: b.life, kb: b.kb, propDmg: b.propDmg };
    if (v) {
      spec.name = v.name; spec.desc = v.desc; spec.ramp = v.ramp.slice(); spec.accent = v.accent; spec.accent2 = v.accent2;
      spec.pattern = v.pattern; spec.palette = v.palette; spec.shop = !!v.shop; spec.price = v.price || 0;
      spec.family = v.family || 'baseline'; spec.familyTag = window.GunVariants ? GunVariants.familyTag(v) : String(spec.family).toUpperCase();
      spec.mechanic = v.mechanic || ''; spec.mods = v.mods || {}; spec.behavior = v.behavior || {};
      var md = v.mods || {}, bh = v.behavior || {};
      spec.cooldown = +(b.cooldown * (md.reloadMult || 1)).toFixed(4);
      spec.speed = Math.round(b.speed * (md.speedMult || 1));
      spec.dmg = +(b.dmg * (md.dmgMult || 1)).toFixed(3);
      spec.spread = +(b.spread * (md.spreadMult || 1)).toFixed(4);
      spec.pellets = b.pellets; spec.kb = b.kb; spec.life = b.life; spec.propDmg = b.propDmg;
      if (bh.chokeFan) { spec.pellets = b.pellets + (bh.chokeFan.pelletsAdd || 0); spec.spread = +(b.spread * (md.spreadMult || 1) * (bh.chokeFan.spreadMult || 1)).toFixed(4); }
      if (bh.slugCollapse) { spec.pellets = 1; spec.dmg = +(b.dmg * (md.dmgMult || 1) * (bh.slugCollapse.dmgMult || 2.3)).toFixed(3); spec.speed = Math.round(b.speed * (md.speedMult || 1) * (bh.slugCollapse.speedMult || 1.45)); }
      if (bh.selfImpulse || bh.knockbackMult || bh.wallSlamBonus) spec.kb = Math.round(b.kb * (bh.knockbackMult || 1));
    } else {
      spec.familyTag = 'BASE'; spec.mechanic = b.desc;
    }
    return spec;
  }
  /* ---- variant state hygiene: temporary timers, heat gauges, streaks and world fx live in S.gv / S.gvFx ---- */
  function resetGunState() {
    S.gv = { heat: 0, overheatT: 0, streak: 0, streakMax: 0, burst: null, refunded: false, lastRefund: false, cleared: 0, lastClear: null, bounces: 0, pierceHits: 0, burstShots: 0, rails: 0, overheatCount: 0, refundCount: 0,
      sinceShot: 99, stillT: 0, lastPX: null, lastPY: null, crits: 0, fastDraws: 0, charges: 0, weakSpots: 0, douseCombos: 0, wallSlams: 0, shockwaves: 0, pelletPatches: 0, coinBonus: 0, tricks: 0 };
    S.gvFx = [];
    /* per-gun / per-room temporary statuses never survive a swap, room entry or new run */
    if (S.room && S.room.enemies) for (var i = 0; i < S.room.enemies.length; i++) {
      var e = S.room.enemies[i];
      e.burnT = 0; e.burnDps = 0; e.burnTick = 0; e.chillT = 0; e.chillSlow = 0; e.soakedT = 0; e.tarT = 0; e.tarSlow = 0; e.oilT = 0; e.dazeT = 0; e.markT = 0; e.markMult = 0; e.armorShred = 0; e.wallSlamCd = 0;
    }
  }
  function gunVariantNow() { return (window.GunVariants && S.gun) ? GunVariants.get(S.gun) : null; }
  function variantBeh() { var v = gunVariantNow(); return (v && v.behavior) || {}; }

  /* ---------------- sword catalog + co-primary melee specs (mirrors the gun variant pipeline) ---------------- */
  var SWORD_ORDER = ['cutlass', 'saber', 'cleaver'];
  var SWORD_ARSENAL = {
    cutlass: { id: 'cutlass', name: 'CUTLASS', num: 1, slot: 'w_cut', role: 'BALANCED DECK BLADE', dmg: 2, finDmg: 3, reach: 42, arc: 0.32, cd: 0.30, atkDur: 0.20, kb: 95, finKb: 155, parryWindow: 0.20, riposteWindow: 0.90, riposteMult: 1.8, guardBreak: 1.0, propMult: 1.0, cleaveTargets: 1, cleaveFalloff: 1.0, detonateMult: 1.5 },
    saber: { id: 'saber', name: 'SABER', num: 2, slot: 'w_sab', role: 'FAST RIPOSTE BLADE', dmg: 2, finDmg: 3, reach: 48, arc: 0.50, cd: 0.23, atkDur: 0.16, kb: 85, finKb: 135, parryWindow: 0.28, riposteWindow: 1.05, riposteMult: 1.9, guardBreak: 0.9, propMult: 0.9, cleaveTargets: 1, cleaveFalloff: 1.0, detonateMult: 1.45 },
    cleaver: { id: 'cleaver', name: 'BOARDING CLEAVER', num: 3, slot: 'w_clv', role: 'HEAVY GUARD-BREAK BLADE', dmg: 3, finDmg: 4, reach: 38, arc: 0.08, cd: 0.42, atkDur: 0.24, kb: 130, finKb: 190, parryWindow: 0.16, riposteWindow: 0.80, riposteMult: 1.8, guardBreak: 1.5, propMult: 1.3, cleaveTargets: 2, cleaveFalloff: 0.85, detonateMult: 1.6 }
  };
  function eqSwordId(v) {
    if (window.SwordVariants) { var r = SwordVariants.resolve(v); return r.variant ? r.variant.id : r.base; }
    var s = String(v || '').toLowerCase().trim().replace(/^sword_/, '');
    return SWORD_ARSENAL[s] ? s : 'cutlass';
  }
  function swordFromSave() { return eqSwordId(savedTownEq().sword) || 'cutlass'; }
  function swordSpec(id) {
    var eq = eqSwordId(id), baseId = 'cutlass', v = null;
    if (window.SwordVariants) { var r = SwordVariants.resolve(eq); baseId = r.base; v = r.variant || null; }
    var b = SWORD_ARSENAL[baseId] || SWORD_ARSENAL.cutlass, spec = {}, k;
    for (k in b) spec[k] = b[k];
    spec.base = baseId; spec.id = baseId; spec.variant = v ? v.id : '';
    spec.short = v ? v.short : b.name;
    spec.family = 'baseline'; spec.familyTag = 'BASE'; spec.mechanic = b.role; spec.mods = {}; spec.behavior = {};
    spec.baseStats = { dmg: b.dmg, finDmg: b.finDmg, reach: b.reach, arc: b.arc, cd: b.cd, kb: b.kb, parryWindow: b.parryWindow };
    if (v) {
      spec.name = v.name; spec.desc = v.desc; spec.ramp = v.ramp.slice(); spec.accent = v.accent; spec.accent2 = v.accent2;
      spec.pattern = v.pattern; spec.palette = v.palette; spec.shop = !!v.shop; spec.price = v.price || 0;
      spec.family = v.family || 'baseline'; spec.familyTag = window.SwordVariants ? SwordVariants.familyTag(v) : String(spec.family).toUpperCase();
      spec.mechanic = v.mechanic || ''; spec.mods = v.mods || {}; spec.behavior = v.behavior || {};
      var md = spec.mods, bh = spec.behavior;
      spec.dmg = +(b.dmg * (md.dmgMult || 1)).toFixed(3); spec.finDmg = +(b.finDmg * (md.dmgMult || 1)).toFixed(3);
      spec.reach = Math.round(b.reach * (md.reachMult || 1));
      spec.cd = +(b.cd * (md.speedMult || 1)).toFixed(4);
      spec.atkDur = +(b.atkDur * Math.max(0.75, Math.min(1, md.speedMult || 1))).toFixed(4);
      spec.parryWindow = +((bh.parryWindowSec !== undefined ? bh.parryWindowSec : b.parryWindow) * (md.parryMult || 1)).toFixed(4);
      spec.riposteWindow = +(bh.riposteWindowSec !== undefined ? bh.riposteWindowSec : b.riposteWindow).toFixed(3);
      spec.riposteMult = +(bh.riposteMult !== undefined ? bh.riposteMult : b.riposteMult).toFixed(3);
      spec.guardBreak = +(bh.guardBreak !== undefined ? bh.guardBreak : b.guardBreak).toFixed(3);
      spec.propMult = +(bh.propMult !== undefined ? bh.propMult : (b.propMult || 1)).toFixed(3);
      spec.kbMult = +(bh.kbMult !== undefined ? bh.kbMult : 1).toFixed(3);
      spec.cleaveTargets = bh.cleaveTargets !== undefined ? (bh.cleaveTargets | 0) : b.cleaveTargets;
      spec.cleaveFalloff = bh.cleaveFalloff !== undefined ? bh.cleaveFalloff : b.cleaveFalloff;
      if (bh.cleaveArc !== undefined) spec.arc = bh.cleaveArc;
      spec.detonateMult = +(bh.primeMult !== undefined ? bh.primeMult : b.detonateMult).toFixed(3);
      spec.primeRadius = bh.primeRadius || 38;
      spec.primeBurnSec = bh.primeBurnSec || 0;
      spec.lungeDist = bh.lungeDist || 0; spec.lungePierce = bh.lungePierce || 0;
      spec.parryShock = bh.parryShock || null;
      spec.finisherMult = +(bh.finisherMult !== undefined ? bh.finisherMult : 1).toFixed(3);
      spec.comboWindow = +(bh.comboWindowSec !== undefined ? bh.comboWindowSec : 0.58).toFixed(3);
    } else { spec.familyTag = 'BASE'; spec.mechanic = b.role; }
    return spec;
  }
  function swordVariantNow() { return (window.SwordVariants && S.sword) ? SwordVariants.get(S.sword) : null; }
  function resetSwordState() {
    S.sw = { riposteT: 0, quickT: 0, tandem: 0, tandemMax: 4, last: '', chain: 0, parries: 0, parryRewarded: false, riposteHits: 0, primes: 0, detonations: 0, quickShots: 0, tandemFinishers: 0, cleaveHits: 0, lungeHits: 0, guardBreaks: 0, lastCue: '', cueT: 0, lastParry: null };
  }
  function weaveTouch(weapon) {
    if (!S.sw) resetSwordState();
    var sw = S.sw;
    if (sw.last !== weapon) {
      sw.chain = Math.min(sw.tandemMax, (sw.chain || 0) + 1);
      sw.tandem = Math.min(sw.tandemMax, Math.max(sw.tandem || 0, sw.chain));
      if ((sw.tandem || 0) >= 2) { sw.cueT = 0.7; sw.lastCue = 'TANDEM x' + sw.tandem; }
    }
    sw.last = weapon;
  }
  function weaveClearTandem() { if (!S.sw) return; S.sw.tandem = 0; S.sw.chain = 0; S.sw.last = ''; S.sw.lastCue = ''; S.sw.cueT = 0; }
  function weaveClearHeavy() { weaveClearTandem(); if (S.sw) { S.sw.quickT = 0; S.sw.riposteT = 0; } if (S.P) S.P.parryT = 0; }
  function tandemMult() { return 1 + 0.15 * ((S.sw && S.sw.tandem) || 0); }
  function swordSkinRamp(id) {
    var sp = swordSpec(id);
    if (sp.variant && window.SwordVariants) {
      var v = SwordVariants.get(sp.variant);
      if (v) return { d: v.ramp[1], b: v.ramp[2], h: v.ramp[3], l: v.ramp[0], skin: v.palette, variant: v.id, accent: v.accent, accent2: v.accent2, pattern: v.pattern };
    }
    var sk = savedTownEq()[sp.slot] || 'sailor', list = (window.Town && Town.WSK) || null, c = null;
    if (list) for (var i = 0; i < list.length; i++) if (list[i].id === sk) { c = list[i].c; break; }
    if (!c) c = {
      sailor: ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0'], admiral: ['#0e1a30', '#2a4a8a', '#4a7ac0', '#cfe0ff'],
      sovereign: ['#2a1060', '#5a2aa0', '#8a5ae0', '#f9c74f'], seadog: ['#3a0f10', '#7a1f22', '#b3302e', '#e8c2a0'],
      kraken: ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'], ashen: ['#1a0a06', '#6a2a0a', '#e85d04', '#ffd166'],
      gilded: ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'], obsidian: ['#0a0810', '#241a34', '#4a2a6a', '#b88ae6'],
      spectral: ['#0e3a44', '#2f7a88', '#7ad7d7', '#e8ffff']
    }[sk] || ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0'];
    return { d: c[1], b: c[2], h: c[3], l: c[0], skin: sk };
  }
  /* Timed sword parry: while P.parryT is live, an incoming orb or lunging foe is deflected instead of hitting.
     Reward: riposte window, trimmed gun reload, one refunded shell (or a refreshed variant burst round). */
  function doParry(x, y, orb, foe) {
    var P = S.P; if (!P || !S.sw || P.parryT <= 0) return false;
    var sp = swordSpec(S.sword), sw = S.sw;
    /* the parry window stays live for its full duration so a simultaneous orb fan is fully deflected */
    sw.parries = (sw.parries || 0) + 1;
    sw.riposteT = sp.riposteWindow;
    var vobj = window.GunVariants ? GunVariants.get(S.gun) : null, bh = (vobj && vobj.behavior) || {};
    /* one reload trim / shell refund / burst refresh per swing, even when the parry window eats a whole orb fan */
    if (!sw.parryRewarded) {
      sw.parryRewarded = true;
      var cdBefore = P.shootCd || 0, ammoBefore = P.ammo;
      P.shootCd = Math.max(0, cdBefore - 0.12);
      if (P.ammo < P.maxAmmo) P.ammo = Math.min(P.maxAmmo, P.ammo + 1);
      var burstGranted = false;
      if (bh.burst && bh.burst.count > 1 && S.gv && !S.gv.burst) { S.gv.burst = { left: (bh.burst.count | 0) - 1, t: bh.burst.intervalSec || 0.08, interval: bh.burst.intervalSec || 0.08, gun: S.gun }; burstGranted = true; }
      sw.lastParry = { cdBefore: +cdBefore.toFixed(3), cdAfter: +P.shootCd.toFixed(3), trim: +(cdBefore - P.shootCd).toFixed(3), ammoBefore: ammoBefore, ammoAfter: P.ammo, refund: P.ammo - ammoBefore, burstGranted: burstGranted, riposteT: +sw.riposteT.toFixed(3) };
    }
    sw.cueT = 0.85; sw.lastCue = 'PARRY! RIPOSTE';
    S.hitstop = Math.max(S.hitstop, 0.03); S.shake = Math.max(S.shake, 2);
    S.rings.push({ x: P.x, y: P.y - 4, r: 8, max: sp.parryShock ? sp.parryShock.radiusPx : 34, t: 0, dur: 0.24, col: '#fff6d8' });
    emit(x, y, 10, { cols: ['#fff6d8', '#ffd166', '#d4a84f'], speed: 74, g: 20, life: 0.34, big: true });
    sfx('clunk');
    if (foe) {
      foe.dazeT = Math.max(foe.dazeT || 0, 0.55); foe.hitT = 0.14;
      foe.state = 'idle'; foe.cd = Math.max(foe.cd || 0, 0.9);
      var fd = dist(P.x, P.y, foe.x, foe.y) || 1; foe.kx += (foe.x - P.x) / fd * 120; foe.ky += (foe.y - P.y) / fd * 120;
    }
    if (sp.parryShock) {
      var ps = sp.parryShock;
      for (var i = 0; i < S.room.enemies.length; i++) {
        var e = S.room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
        if (dist(P.x, P.y, e.x, e.y) <= ps.radiusPx + e.r) {
          var ed = dist(P.x, P.y, e.x, e.y) || 1;
          damageEnemy(e, ps.dmg, (e.x - P.x) / ed, (e.y - P.y) / ed, 110);
          if (!e.dead) e.dazeT = Math.max(e.dazeT || 0, ps.dazeSec || 0.35);
        }
      }
      emit(P.x, P.y - 4, 14, { cols: ['#bfe8fb', '#fff6d8', '#d4a84f'], speed: 92, g: 0, life: 0.36 });
    }
    if (orb) emit(orb.x, orb.y, 4, { cols: ['#fff6d8', '#ffd166'], speed: 40, g: 0, life: 0.3 });
    return true;
  }
  /* Sword hit: parry-riposte bonus, guard-break vs armoured foes, prime & detonate on gun-applied statuses,
     tandem finisher bonus, and alternating-weapon flux for the shared tandem meter. */
  function swordHitEnemy(e, dmg, ux, uy, kb, sp, o) {
    if (!e || e.dead || e.spawnT > 0) return 0;
    o = o || {};
    if (!S.sw) resetSwordState();
    var sw = S.sw, real = dmg, tags = [];
    weaveTouch('sword');
    if (sw.riposteT > 0) { real *= (sp.riposteMult || 1.8); sw.riposteHits = (sw.riposteHits || 0) + 1; sw.riposteT = 0; tags.push('RIPOSTE'); if (!e.dead) e.dazeT = Math.max(e.dazeT || 0, 0.5); }
    var det = false, detTag = '';
    if (e.burnT > 0) { real *= (sp.detonateMult || 1.5); detTag = 'THERMAL SHATTER'; e.burnT = 0; e.burnDps = 0; det = true; }
    else if (e.chillT > 0) { real *= Math.max(1.4, (sp.detonateMult || 1.5) - 0.1); detTag = 'FROST SHATTER'; e.chillT = 0; det = true; }
    else if (e.soakedT > 0) { real *= 1.45; detTag = 'WASH BURST'; e.soakedT = 0; det = true; }
    else if (e.tarT > 0) { real *= 1.4; detTag = 'TAR FLARE'; e.tarT = 0; det = true; if (!e.dead) { e.burnT = Math.max(e.burnT || 0, 1.8); e.burnDps = Math.max(e.burnDps || 0, 0.6); } }
    if (e.markT > 0) { real *= Math.max(1.3, e.markMult || 1.3); detTag = detTag ? detTag + ' + MARK' : 'MARK BROKEN'; e.markT = 0; e.markMult = 0; det = true; }
    if (isArmored(e) && sp.guardBreak > 1) { real *= sp.guardBreak; e.armorShred = Math.max(e.armorShred || 0, 0.35); sw.guardBreaks = (sw.guardBreaks || 0) + 1; tags.push('GUARD BREAK'); }
    if (o.fin && sw.tandem > 0) { real *= tandemMult(); sw.tandemFinishers = (sw.tandemFinishers || 0) + 1; sw.lastCue = 'TANDEM FINISH x' + tandemMult().toFixed(2); sw.cueT = Math.max(sw.cueT || 0, 0.8); }
    if (sp.finisherMult > 1 && o.fin) real *= sp.finisherMult;
    damageEnemy(e, real, ux, uy, (kb || 0) * (e.kegCarrier ? 1.3 : 1));
    if (det && S.room) {
      sw.primes++; sw.detonations = (sw.detonations || 0) + 1;
      var rad = sp.primeRadius || 38, isFrost = detTag.indexOf('FROST') === 0, isWash = detTag.indexOf('WASH') === 0, isTar = detTag.indexOf('TAR') === 0;
      S.rings.push({ x: e.x, y: e.y - 4, r: 6, max: rad, t: 0, dur: 0.26, col: isFrost ? '#bfe8fb' : isWash ? '#8ae0ea' : isTar ? '#8a5a30' : '#ffd166' });
      emit(e.x, e.y - 6, 16, { cols: isFrost ? ['#bfe8fb', '#fff6d8', '#8ae0ea'] : isWash ? ['#8ae0ea', '#fff6d8', '#bfe8fb'] : ['#ff8a1c', '#ffd166', '#fff6d8'], speed: 92, up: 26, g: 90, life: 0.45, big: true });
      S.shake = Math.max(S.shake, 2.6);
      addDecal(S.room, 'impact', clamp(e.x, 14, W - 14), clamp(e.y, 30, H - 14), 3);
      sw.lastCue = detTag; sw.cueT = 0.95;
      for (var q = 0; q < S.room.enemies.length; q++) {
        var o2 = S.room.enemies[q]; if (o2 === e || o2.dead || o2.spawnT > 0) continue;
        var od = dist(e.x, e.y, o2.x, o2.y);
        if (od <= rad + o2.r) {
          damageEnemy(o2, Math.max(1, real * 0.45), (o2.x - e.x) / (od || 1), (o2.y - e.y) / (od || 1), 70);
          if (!o2.dead && isFrost) o2.dazeT = Math.max(o2.dazeT || 0, 0.35);
          if (!o2.dead && isWash) o2.chillT = Math.max(o2.chillT || 0, 0.5);
        }
      }
      if (isWash) clearEnemyShots(e.x, e.y, rad);
    }
    if (tags.length) { sw.lastCue = tags.join(' '); sw.cueT = Math.max(sw.cueT || 0, 0.7); }
    return real;
  }
  function pullLoot(radius, strength) {
    var room = S.room, P = S.P; if (!room || !P) return 0;
    var moved = 0;
    for (var i = 0; i < room.pickups.length; i++) {
      var pk = room.pickups[i]; if (pk.type === 'gun') continue;
      var dx = P.x - pk.x, dy = (P.y - 2) - pk.y, d = Math.hypot(dx, dy);
      if (d > 0.6 && d < radius) { var step = Math.min(d - 2, (strength || 120) * 0.02); pk.x += dx / d * step; pk.y += dy / d * step; moved++; }
    }
    if (moved) S.lootPulled = (S.lootPulled || 0) + moved;
    return moved;
  }
  function clearEnemyShots(x, y, radius) {
    var n = 0;
    for (var i = S.eb.length - 1; i >= 0; i--) {
      var b = S.eb[i];
      if (dist(b.x, b.y, x, y) <= radius) { emit(b.x, b.y, 4, { cols: ['#fff6d8', '#bfe8fb'], speed: 40, g: 0, life: 0.28 }); S.eb.splice(i, 1); n++; }
    }
    return n;
  }
  function isArmored(e) { return !!e && (e.variant === 'gilded' || e.kind === 'captain' || (e.kind === 'grunt' && e.maxHp >= 4)); }
  function addGvPatch(def, x, y) {
    if (!S.gvFx || !def) return;
    var kind = def.kind || 'tar', r = def.radiusPx || 20, dur = def.durSec || 1.8;
    for (var i = S.gvFx.length - 1; i >= 0; i--) {
      var f = S.gvFx[i];
      if (f.type === 'patch' && f.kind === kind && dist(x, y, f.x, f.y) < 12) { f.t = Math.max(f.t, dur); return; }
    }
    if (S.gvFx.length > 40) return;
    S.gvFx.push({ type: 'patch', kind: kind, x: x, y: y - 2, r: r, t: dur, dur: dur, slow: def.slow || 0.75, dps: def.dps || 0 });
    if (S.gv) S.gv.pelletPatches = (S.gv.pelletPatches || 0) + 1;
  }
  /* variant hit hook: executes mark/armor/streak/execute multipliers, then elemental/arc/magnet riders */
  function hitEnemy(e, dmg, ux, uy, kb, gun, vobj) {
    if (!e || e.dead || e.spawnT > 0) return 0;
    var bh = (vobj && vobj.behavior) || {}, real = dmg;
    if (bh.lowHpThreshold && e.maxHp > 0 && (e.hp / e.maxHp) <= bh.lowHpThreshold) real *= (bh.executeMult || 1);
    if (bh.armorBonus && isArmored(e)) { real *= bh.armorBonus; if (bh.armorShred !== undefined) e.armorShred = bh.armorShred; }
    if (bh.streakStepDmg && S.gv) { var tier = Math.min(S.gv.streak || 0, bh.streakMaxTier || 0); real *= 1 + bh.streakStepDmg * tier; S.gv.streakMax = bh.streakMaxTier || 0; }
    if (bh.weakSpotMult && e.maxHp >= (bh.weakSpotMinHp || 8)) { real *= bh.weakSpotMult; if (S.gv) S.gv.weakSpots = (S.gv.weakSpots || 0) + 1; emit(e.x, e.y - 8, 5, { cols: ['#fff6d8', '#ffd166'], speed: 46, up: 18, g: 20, life: 0.28 }); }
    if (bh.markMult && e.markT > 0) real *= bh.markMult;
    if (bh.soakedSec && e.burnT > 0 && bh.douseCombo) { real *= bh.douseCombo; if (S.gv) S.gv.douseCombos = (S.gv.douseCombos || 0) + 1; emit(e.x, e.y - 8, 10, { cols: ['#fff6d8', '#bfe8fb', '#9fd8e6'], speed: 54, up: 20, g: 40, life: 0.36 }); }
    if (bh.burnDps && bh.popVsSlowed && (e.chillT > 0 || e.tarT > 0 || e.oilT > 0)) real *= bh.popVsSlowed;
    var extraKb = bh.soakedSec ? (bh.splashKb || 0) : 0;
    damageEnemy(e, real, ux, uy, (kb || 0) + extraKb);
    if (real > 0) weaveTouch('gun');
    if (e.dead) return real;
    if (bh.burnDps) { e.burnT = Math.max(e.burnT || 0, bh.burnSec || 2); e.burnDps = bh.burnDps; }
    if (bh.burnDps && bh.oilSec) e.oilT = Math.max(e.oilT || 0, bh.oilSec);
    if (bh.chillSlow) { e.chillT = Math.max(e.chillT || 0, bh.chillSec || 2); e.chillSlow = bh.chillSlow; }
    if (bh.soakedSec) { e.soakedT = Math.max(e.soakedT || 0, bh.soakedSec); e.burnT = 0; e.burnDps = 0; e.tarT = 0; e.chillT = 0; e.dazeT = 0; }
    if (bh.tarPatch) {
      e.tarT = Math.max(e.tarT || 0, bh.tarSec || 1.6); e.tarSlow = bh.tarPatch.slow || 0.5;
      if (S.gvFx) S.gvFx.push({ type: 'tar', x: e.x, y: e.y - 2, r: bh.tarPatch.radiusPx || 28, t: bh.tarPatch.durSec || 2.2, dur: bh.tarPatch.durSec || 2.2, slow: bh.tarPatch.slow || 0.5 });
    }
    if (bh.markMult) { e.markT = bh.markSec || 3; e.markMult = bh.markMult; }
    if (bh.chainArc) {
      var ca = bh.chainArc, hitList = [e], src = e, used = 0;
      for (var j = 0; j < (ca.jumps || 0); j++) {
        var best = null, bd = ca.radiusPx || 70;
        for (var q = 0; q < S.room.enemies.length; q++) {
          var o = S.room.enemies[q]; if (o.dead || o.spawnT > 0 || hitList.indexOf(o) >= 0) continue;
          var od = dist(src.x, src.y, o.x, o.y); if (od < bd) { bd = od; best = o; }
        }
        if (!best) break;
        var bonus = (best.soakedT > 0 || best.chillT > 0) ? (bh.chainWetBonus || 1.5) : 1;
        S.gvFx.push({ type: 'arc', x1: src.x, y1: src.y - 5, x2: best.x, y2: best.y - 5, t: 0.18, dur: 0.18 });
        damageEnemy(best, dmg * (ca.dmgRatio || 0.5) * bonus, 0, -1, 30);
        if (!best.dead) best.dazeT = Math.max(best.dazeT || 0, ca.dazeSec || 0.3);
        hitList.push(best); src = best; used++;
      }
      if (used) emit(e.x, e.y - 6, 8, { cols: ['#bfe8fb', '#8ae0ea', '#fff6d8'], speed: 60, g: 0, life: 0.32 });
    }
    if (bh.pullLootRadius) pullLoot(bh.pullLootRadius, bh.pullStrength || 120);
    return real;
  }
  /* spawn one volley for the current gun; burst follow-ups call this with no ammo cost */
  function fireGunVolley(gun, vobj, bh, followup, dmgMul, opts) {
    var P = S.P; if (!P || !S.room) return 0;
    var vm = dmgMul || 1, kbMul = (opts && opts.kbMult) || 1, spreadMul = (opts && opts.spreadMult) || 1;
    var room = S.room, pal = BIOMES[S.biome] || BIOMES.ancient, col = gun.id === 'eye_of_reach' ? '#bfe8fb' : gun.id === 'blunderbuss' ? mix(pal.flame[1], '#fff6d8', 0.25) : pal.flame[1];
    var ax = P.ax, ay = P.ay, base = Math.atan2(ay, ax), mlen = gun.id === 'eye_of_reach' ? 16 : gun.id === 'blunderbuss' ? 13 : 11;
    var bx = P.x + ax * mlen, by = P.y - 4 + ay * mlen, i;
    if (bh.railBeam) {
      var range = 220 * (bh.railBeam.rangeMult || 1.5), endx = bx, endy = by, hits = 0;
      for (var d0 = 0; d0 <= range; d0 += 3) {
        var qx = bx + ax * d0, qy = by + ay * d0;
        if (qx < 4 || qx > W - 4 || qy < 4 || qy > H - 4 || pointWall(room, qx, qy)) break;
        endx = qx; endy = qy;
      }
      var hw2 = (bh.railBeam.widthPx || 5) * 0.5 + 2;
      for (var e0 = 0; e0 < room.enemies.length; e0++) {
        var en = room.enemies[e0]; if (en.dead || en.spawnT > 0) continue;
        var ex = en.x - bx, ey = (en.y - 5) - by, proj = ex * ax + ey * ay, perp = Math.abs(ex * ay - ey * ax);
        if (proj >= 0 && proj <= range && perp <= hw2 + en.r) {
          var fall = Math.pow(bh.pierceFalloff || 0.9, hits);
          hitEnemy(en, gun.dmg * fall * vm, ax, ay, gun.kb * (bh.railBeam.knockbackMult || 1) * kbMul, gun, vobj);
          hits++;
        }
      }
      S.gvFx.push({ type: 'beam', x1: bx, y1: by, x2: endx, y2: endy, w: bh.railBeam.widthPx || 5, t: 0.16, dur: 0.16, col: col });
      if (S.gv) S.gv.rails = (S.gv.rails || 0) + 1;
      emit(endx, endy, 8, { cols: [col, '#fff6d8', '#ffd166'], speed: 60, angle: base + Math.PI, spread: 0.8, g: 20, life: 0.28 });
    } else {
      var n = gun.pellets | 0, spr = gun.spread * spreadMul;
      for (i = 0; i < n; i++) {
        var off = n > 1 ? ((i / (n - 1)) - 0.5) * 2 * spr + (Math.random() - 0.5) * 0.06 : (Math.random() - 0.5) * spr;
        var ang = base + off, spd = gun.speed * (n > 1 ? 0.88 + Math.random() * 0.24 : 1);
        var b0 = { x: bx, y: by, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: gun.life, dmg: gun.dmg * vm, kb: gun.kb * kbMul, pdmg: Math.max(1, Math.round(gun.propDmg * vm)), gun: gun.id, col: vm > 1.05 ? '#fff6d8' : col, crit: vm > 1.05 };
        if (gun.variant) {
          b0.vid = gun.variant; b0.bounces = bh.bounces || 0; b0.bounceDmgMult = bh.bounceDmgMult || 1; b0.postBounceSnapRad = bh.postBounceSnapRad || 0;
          b0.trickBankBonus = bh.trickBankBonus || 0; b0.crit = b0.crit || false;
          b0.pierce = bh.pierce || 0; b0.pierceFalloff = bh.pierceFalloff || 1; b0.hitIds = []; b0.hitProps = [];
        }
        S.pb.push(b0);
      }
    }
    if (gun.id === 'blunderbuss') emit(bx, by, 9, { cols: [col, '#fff6d8', '#ffd166', '#c8b89a'], speed: 64, angle: base, spread: gun.spread * 1.1, g: 20, life: 0.24 });
    else emit(bx, by, gun.id === 'eye_of_reach' ? 4 : 5, { cols: [col, '#fff6d8', '#ffd166'], speed: 46, angle: base, spread: gun.id === 'eye_of_reach' ? 0.25 : 0.9, g: 0, life: 0.2 });
    var ejA = base + (Math.random() < 0.5 ? 1.75 : -1.75) + (Math.random() - 0.5) * 0.4;
    emit(bx, by, gun.id === 'blunderbuss' ? 4 : 2, { cols: [BRASS, BRASS_L, '#fff6d8'], speed: 66, angle: ejA, spread: 0.45, g: 190, life: 0.42 });
    emit(bx, by, gun.id === 'blunderbuss' ? 7 : 3, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 76, angle: base, spread: gun.id === 'blunderbuss' ? 0.85 : 0.36, g: 24, life: 0.22 });
    addDecal(room, 'casing', P.x - ax * 1 + (Math.random() * 6 - 3), P.y + 2 + Math.random() * 2, 0);
    addDecal(room, 'casing', P.x - ax * 6 + (Math.random() * 8 - 4), P.y + 4 + Math.random() * 3, 0);
    if (bh.clearsEnemyShotsRadius) {
      var cleared = clearEnemyShots(P.x, P.y - 2, bh.clearsEnemyShotsRadius);
      S.gv.cleared = cleared; S.gv.lastClear = { t: S.t, n: cleared, r: bh.clearsEnemyShotsRadius };
      if (cleared) S.rings.push({ x: P.x, y: P.y - 2, r: 6, max: bh.clearsEnemyShotsRadius, t: 0, dur: 0.22, col: '#bfe8fb' });
    }
    if (bh.shockwaveKb) {
      var swr = bh.shockwaveRadius || 40;
      for (var sw = 0; sw < room.enemies.length; sw++) {
        var swe = room.enemies[sw]; if (swe.dead || swe.spawnT > 0) continue;
        var sdx = swe.x - P.x, sdy = swe.y - P.y, sdd = Math.hypot(sdx, sdy) || 1;
        if (sdd <= swr + swe.r) {
          hitEnemy(swe, Math.max(1, gun.dmg * 0.5), sdx / sdd, sdy / sdd, bh.shockwaveKb, gun, vobj);
          if (bh.shockwaveStun && !swe.dead) swe.dazeT = Math.max(swe.dazeT || 0, bh.shockwaveStun);
        }
      }
      S.rings.push({ x: P.x, y: P.y - 2, r: 6, max: swr, t: 0, dur: 0.22, col: '#bfe8fb' });
      if (S.gv) S.gv.shockwaves = (S.gv.shockwaves || 0) + 1;
    }
    if (bh.selfImpulse) {
      P.kx -= ax * bh.selfImpulse; P.ky -= ay * bh.selfImpulse;
      var br = bh.blastRing || { radiusPx: 36, dmg: 1.5 };
      S.rings.push({ x: P.x, y: P.y - 2, r: 6, max: br.radiusPx || 36, t: 0, dur: 0.22, col: '#ffd166' });
      for (var eb = 0; eb < room.enemies.length; eb++) {
        var ee = room.enemies[eb]; if (ee.dead || ee.spawnT > 0) continue;
        var ddx = ee.x - P.x, ddy = ee.y - P.y, dd = Math.hypot(ddx, ddy) || 1;
        if (dd <= (br.radiusPx || 36) + ee.r) damageEnemy(ee, br.dmg || 1.5, ddx / dd, ddy / dd, 120 * (bh.knockbackMult || 2));
      }
    }
    return 1;
  }
  function updateGvFx(dt) {
    if (!S.gvFx) return;
    for (var i = S.gvFx.length - 1; i >= 0; i--) { S.gvFx[i].t -= dt; if (S.gvFx[i].t <= 0) S.gvFx.splice(i, 1); }
  }
  function tickGunVariant(dt) {
    if (!S.gv) resetGunState();
    var gv = S.gv, vb = variantBeh();
    if (gv.overheatT > 0) gv.overheatT = Math.max(0, gv.overheatT - dt);
    else if (gv.heat > 0) gv.heat = Math.max(0, gv.heat - (vb.ventRate || 0.35) * dt);
    gv.sinceShot = (gv.sinceShot === undefined ? 99 : gv.sinceShot) + dt;
    if (S.P) {
      if (gv.lastPX === null || gv.lastPX === undefined) { gv.lastPX = S.P.x; gv.lastPY = S.P.y; }
      var pmv = Math.hypot(S.P.x - gv.lastPX, S.P.y - gv.lastPY);
      if (S.P.roll > 0 || pmv > 0.2) gv.stillT = 0; else gv.stillT = (gv.stillT || 0) + dt;
      gv.lastPX = S.P.x; gv.lastPY = S.P.y;
    }
    if (gv.burst && S.P && S.phase === 'play') {
      if (gv.burst.gun !== S.gun) gv.burst = null;
      else {
        gv.burst.t -= dt;
        if (gv.burst.t <= 0) {
          gv.burst.left--; gv.burst.t = gv.burst.interval; gv.burstShots = (gv.burstShots || 0) + 1;
          var gun = gunSpec(S.gun), v = gunVariantNow(), bh = (v && v.behavior) || {};
          if (gv.burst.left > 0) gv.burst = { left: gv.burst.left, t: gun.cooldown < gv.burst.interval ? gun.cooldown : gv.burst.interval, interval: gv.burst.interval, gun: S.gun };
          else gv.burst = null;
          fireGunVolley(gun, v, bh, true);
        }
      }
    }
  }
  function gunSkinRamp(id) {
    var sp = gunSpec(id);
    if (sp.variant && window.GunVariants) {
      var v = GunVariants.get(sp.variant);
      if (v) return { d: v.ramp[1], b: v.ramp[2], h: v.ramp[3], l: v.ramp[0], skin: v.palette, variant: v.id, accent: v.accent, accent2: v.accent2, pattern: v.pattern };
    }
    var sk = savedTownEq()[sp.slot] || 'sailor', list = (window.Town && Town.WSK) || null, c = null;
    if (list) for (var i = 0; i < list.length; i++) if (list[i].id === sk) { c = list[i].c; break; }
    if (!c) c = {
      sailor: ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0'], admiral: ['#0e1a30', '#2a4a8a', '#4a7ac0', '#cfe0ff'],
      sovereign: ['#2a1060', '#5a2aa0', '#8a5ae0', '#f9c74f'], seadog: ['#3a0f10', '#7a1f22', '#b3302e', '#e8c2a0'],
      kraken: ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'], ashen: ['#1a0a06', '#6a2a0a', '#e85d04', '#ffd166'],
      gilded: ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'], obsidian: ['#0a0810', '#241a34', '#4a2a6a', '#b88ae6'],
      spectral: ['#0e3a44', '#2f7a88', '#7ad7d7', '#e8ffff']
    }[sk] || ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0'];
    return { d: c[1], b: c[2], h: c[3], l: c[0], skin: sk };
  }
  /* three recognizable 18x10 firearm silhouettes facing right: [colour index, x, y, w, h]
     0 ink, 1/2/3 skin ramp (dark / body / highlight), 4/5/6 wood, 7/8 brass, 9 lens, 10 iron, 11 steel highlight */
  var GUN_SPR = {
    flintlock: [
      [0, 0, 3, 4, 6], [5, 1, 4, 2, 4], [6, 1, 4, 2, 1], [4, 2, 7, 1, 1],
      [0, 4, 2, 14, 4], [2, 5, 3, 12, 2], [3, 5, 3, 12, 1], [1, 5, 4, 12, 1],
      [0, 15, 1, 3, 5], [7, 15, 2, 3, 3], [8, 15, 2, 2, 1],
      [0, 5, 0, 4, 3], [2, 6, 0, 2, 2], [3, 6, 0, 1, 1],
      [0, 5, 3, 4, 2], [7, 5, 3, 3, 2], [8, 5, 3, 2, 1],
      [0, 7, 5, 5, 4], [4, 8, 6, 3, 2], [7, 8, 6, 1, 2],
      [3, 14, 1, 1, 1]
    ],
    eye_of_reach: [
      [0, 0, 3, 7, 6], [5, 1, 4, 5, 4], [6, 1, 4, 4, 1], [4, 2, 7, 3, 1],
      [0, 0, 3, 2, 4], [7, 1, 4, 1, 2], [8, 1, 4, 1, 1],
      [0, 5, 2, 13, 4], [2, 6, 3, 11, 2], [3, 6, 3, 11, 1], [1, 6, 4, 11, 1],
      [0, 6, 0, 8, 4], [10, 7, 1, 6, 1], [3, 7, 2, 6, 1], [7, 7, 1, 2, 1], [9, 11, 1, 1, 1], [7, 12, 1, 2, 1],
      [0, 5, 2, 2, 2], [7, 5, 3, 2, 1],
      [0, 8, 6, 4, 3], [4, 9, 7, 2, 1], [7, 9, 7, 1, 1],
      [8, 15, 1, 1, 1]
    ],
    blunderbuss: [
      [0, 1, 3, 6, 5], [5, 2, 4, 4, 3], [6, 2, 4, 4, 1], [4, 2, 7, 4, 1],
      [0, 6, 2, 7, 5], [2, 7, 3, 4, 3], [3, 7, 3, 4, 1], [1, 7, 5, 4, 1],
      [0, 11, 1, 7, 7], [2, 12, 2, 4, 4], [3, 12, 2, 4, 2], [1, 12, 5, 4, 1],
      [7, 15, 1, 2, 7], [8, 15, 1, 1, 1],
      [7, 10, 2, 2, 5], [8, 10, 2, 2, 1], [7, 6, 2, 2, 5], [8, 6, 2, 2, 1],
      [0, 5, 0, 4, 3], [2, 6, 0, 2, 2], [3, 6, 0, 1, 1],
      [0, 5, 3, 4, 2], [7, 5, 3, 3, 2], [8, 5, 3, 2, 1],
      [0, 8, 6, 5, 4], [4, 9, 7, 3, 2], [7, 9, 7, 2, 1],
      [8, 13, 1, 1, 1]
    ]
  };
  function drawGunSprite(g, id, ramp, x, y, flip) {
    if (window.GunVariants && GunVariants.draw) {
      GunVariants.draw(g, id, x, y, 1, { flip: !!flip, ramp: [ramp.l, ramp.d, ramp.b, ramp.h] });
      return;
    }
    var baseId = window.GunVariants ? GunVariants.baseOf(id) : (ARSENAL[id] ? id : 'flintlock');
    var list = GUN_SPR[baseId] || GUN_SPR.flintlock;
    var cols = [OUT, ramp.d, ramp.b, ramp.h, '#3a2416', '#7a5028', '#b27a3c', BRASS, BRASS_L, '#8ae0ea', '#2b2119', STEEL_L];
    x = Math.round(x); y = Math.round(y);
    for (var i = 0; i < list.length; i++) {
      var r = list[i], rx = flip ? 18 - r[1] - r[3] : r[1];
      R(g, cols[r[0]], x + rx, y + r[2], r[3], r[4]);
    }
  }
  function drawHeroGun(g, P) {
    var id = S.gun || 'flintlock', ramp = gunSkinRamp(id), ax = P.ax || 0, ay = P.ay || 0;
    var kick = P.gunKick > 0 ? (P.gunKick / 0.09) * 2.4 : 0, flip, gx, gy;
    flip = Math.abs(ax) >= Math.abs(ay) * 0.7 ? ax < 0 : P.face < 0;
    gx = flip ? P.x - 15 : P.x + 1;
    gy = P.y - 12 + (Math.abs(ax) >= Math.abs(ay) * 0.7 ? Math.round(ay * 2) : (ay < 0 ? -3 : 3));
    drawGunSprite(g, id, ramp, Math.round(gx - ax * kick), Math.round(gy - ay * kick), flip);
  }
  function persistGun(id) {
    try {
      if (!(window.Extras && Extras.S && Extras.save)) return;
      var s = Extras.S();
      if (!s.town) s.town = { owned: {}, eq: {} };
      if (!s.town.eq) s.town.eq = {};
      s.town.eq.gun = id; Extras.save();
    } catch (e) { }
  }
  function setGun(id, quiet) {
    var g = eqGunId(id);
    if (!g) return false;
    S.gun = g;
    var sp = gunSpec(g);
    if (S.P) { S.P.gun = g; S.P.gunFlash = 0.45; S.P.gunKick = 0; S.P.shootCd = Math.min(S.P.shootCd || 0, 0.04); }
    S.muzzleGun = sp.id;
    resetGunState();
    persistGun(g);
    if (!quiet) { setMsg(sp.name + ' READY', 0.9); sfx('pickup'); }
    return true;
  }
  function cycleGun(dir) {
    var curBase = gunSpec(S.gun).id;
    var i = ARSENAL_ORDER.indexOf(curBase); if (i < 0) i = 0;
    i = (i + (dir || 1) + ARSENAL_ORDER.length) % ARSENAL_ORDER.length;
    return setGun(ARSENAL_ORDER[i]);
  }
  var DIRS = {
    N: { dx: 0, dy: -1, opp: 'S' }, E: { dx: 1, dy: 0, opp: 'W' },
    S: { dx: 0, dy: 1, opp: 'N' }, W: { dx: -1, dy: 0, opp: 'E' }
  };
  var DIR_LIST = ['N', 'E', 'S', 'W'];
  var ARRIVE = { N: [240, 64], S: [240, 274], W: [46, 176], E: [434, 176] };
  var KEYDIR = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  /* ------------------------------------------------------------ pixel kit */
  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    return c;
  }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) {
    if (!col || w <= 0 || h <= 0) return;
    g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function hexv(s) { return parseInt(s.slice(1), 16); }
  function mix(a, b, t) {
    var A = hexv(a), B = hexv(b);
    var r = Math.round(((A >> 16) & 255) + (((B >> 16) & 255) - ((A >> 16) & 255)) * t);
    var gg = Math.round(((A >> 8) & 255) + (((B >> 8) & 255) - ((A >> 8) & 255)) * t);
    var bl = Math.round((A & 255) + ((B & 255) - (A & 255)) * t);
    return '#' + ((1 << 24) + (r << 16) + (gg << 8) + bl).toString(16).slice(1);
  }
  /* 4-tone ramp: shadow -> base -> midtone -> specular */
  function ramp(base) {
    return { d: mix(base, '#1a120c', 0.55), b: base, m: mix(base, '#fff2cc', 0.28), h: mix(base, '#ffffff', 0.65) };
  }
  function dith(g, col, x, y, w, h, lvl) {
    g.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    var lv = lvl === undefined ? 8 : lvl;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (BAYER[(y + j) & 3][(x + i) & 3] < lv) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    th = th || 1;
    for (;;) {
      R(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function disc(g, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) {
      var t = r * r - y * y; if (t < 0) continue;
      var w = Math.sqrt(t);
      R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function ring(g, cx, cy, rOut, rIn, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -rOut; y <= rOut; y++) {
      var t = rOut * rOut - y * y; if (t < 0) continue;
      var w = Math.sqrt(t), ti = rIn * rIn - y * y, wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        R(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1);
        R(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1);
      } else R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function dithDiscA(g, col, cx, cy, r, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      if (BAYER[(cy + y) & 3][(cx + x) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function dithDisc(g, col, cx, cy, r, lvl) { dithDiscA(g, col, cx, cy, r, lvl); }
  /* 1 px #14100d outline around any drawn sprite */
  function outlined(w, h, fn) {
    var inner = cv(w, h); fn(gc(inner), w, h);
    var sil = cv(w, h), s = gc(sil);
    s.drawImage(inner, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = OUT; s.fillRect(0, 0, w, h);
    var out = cv(w, h), o = gc(out);
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (var i = 0; i < d.length; i++) o.drawImage(sil, d[i][0], d[i][1]);
    o.drawImage(inner, 0, 0);
    return out;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function hashStr(s) {
    var h = 2166136261 >>> 0; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function hash2(ix, iy, seed) {
    var h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, seed, oct) {
    var v = 0, amp = 0.5, f = 1, norm = 0;
    for (var i = 0; i < oct; i++) { v += vnoise(x * f, y * f, seed + i * 131) * amp; norm += amp; f *= 2.07; amp *= 0.5; }
    return v / norm;
  }

  function sfx(n) { try { if (window.Chiptune && Chiptune.sfx) Chiptune.sfx(n); } catch (e) { } }
  function text(ctx, s, x, y, o) { if (window.Art && Art.text) Art.text(ctx, s, x, y, o || {}); }
  function toast(t, c) { try { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); } catch (e) { } }

  /* ------------------------------------------------------------ biome palettes */
  var BIOMES = {
    plenty: {
      name: 'SHORES OF PLENTY', backdrop: '#16242a', kind: 'sand', ambient: 0.05, light: '#ffd48a', ember: '#ffe9b8',
      deck: ['#3a2c1f', '#4b3927', '#2a1f15', '#64503a'],
      floor: ['#dccb9d', '#d4c293', '#cbb888', '#e2d2a6'], seam: '#a89263', floorHi: '#f5e9c2', floorDk: '#8f7a50',
      wallCap: '#9a8358', wallCapHi: '#cbb383', wallCapDk: '#63512f',
      wallFace: '#b39b6b', wallFaceHi: '#dcc896', wallFaceDk: '#7a6640', trim: '#7aa64e', trimHi: '#a8d06e',
      pillar: ramp('#c9b587'), rock: ramp('#a8946c'),
      hazard: { kind: 'water', deep: '#0f5064', base: '#1c8194', hi: '#5fd0c8', glow: '#c8f6ee', foam: '#eefcf6' },
      shallow: { deep: '#1c7f8c', base: '#3fb0ae', hi: '#9fe8dc', glow: '#e6fff8' },
      wood: '#8a5a30', woodHi: '#c8935a', woodDk: '#4a2c14', rope: '#d2b070',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#6f9a4a', '#94bf62', '#4d7336'], frond: ['#4f8a3a', '#7ab85a', '#2f5a26'], decal: '#b09a6a',
      flame: ['#ff7a1c', '#ffd166', '#fff2b0']
    },
    ancient: {
      name: 'THE ANCIENT ISLES', backdrop: '#101b18', kind: 'stone', ambient: 0.08, light: '#ffd48a', ember: '#f4e6b8',
      deck: ['#2c2a20', '#3a3728', '#1e1c15', '#514a36'],
      floor: ['#8f9a78', '#879270', '#7e8a68', '#96a27f'], seam: '#565f45', floorHi: '#bfcba4', floorDk: '#4c573c',
      wallCap: '#4f5e3e', wallCapHi: '#8d9c70', wallCapDk: '#2f3a26',
      wallFace: '#78855f', wallFaceHi: '#a9b588', wallFaceDk: '#4a5538', trim: '#c9973a', trimHi: '#f0c86a',
      pillar: ramp('#8e9c80'), rock: ramp('#7c8a70'),
      hazard: { kind: 'lagoon', deep: '#123f4d', base: '#23727c', hi: '#74cbbd', glow: '#c4eede', foam: '#defaf0' },
      shallow: { deep: '#1c5860', base: '#2f8f8a', hi: '#8cdcc8', glow: '#dcfbf0' },
      wood: '#7a5228', woodHi: '#b58448', woodDk: '#3e2812', rope: '#c8a868',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#4f8a3a', '#7ab85a', '#365f2a'], frond: ['#3f7a36', '#66a84c', '#27501f'], decal: '#6c7858',
      flame: ['#ff8a1c', '#ffc04a', '#ffe9a0']
    },
    roar: {
      name: "THE DEVIL'S ROAR", backdrop: '#140a09', kind: 'basalt', ambient: 0.34, light: '#ff9a3c', ember: '#ffb347',
      deck: ['#2a1a16', '#3a2420', '#180d0b', '#50302a'],
      floor: ['#3d322e', '#372c29', '#312622', '#443834'], seam: '#1a1311', floorHi: '#63534b', floorDk: '#15100e',
      wallCap: '#2a211e', wallCapHi: '#54423b', wallCapDk: '#120d0c',
      wallFace: '#3d302c', wallFaceHi: '#6a534a', wallFaceDk: '#1e1715', trim: '#ff6a1c', trimHi: '#ffb347',
      pillar: ramp('#3a3148'), rock: ramp('#3a2f38'),
      hazard: { kind: 'magma', deep: '#3a1007', base: '#b83c14', hi: '#ff7a1c', glow: '#ffe066', foam: '#ffcf5a' },
      shallow: { deep: '#5a1c0c', base: '#c85a1e', hi: '#ffb347', glow: '#fff0a8' },
      wood: '#3e2a20', woodHi: '#6e4c38', woodDk: '#1c1210', rope: '#8a6a48',
      metal: '#6a6468', metalHi: '#a39aa0', metalDk: '#3a3438', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#5a1010', b: '#a02020', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#5a2418', '#8a3a20', '#3a1a12'], frond: ['#5a2418', '#8a3a20', '#3a1a12'], decal: '#5a4a44',
      flame: ['#ff5a1a', '#ffb347', '#fff2b0']
    },
    frost: {
      name: 'THE FROZEN FRONTIER', backdrop: '#0a141d', kind: 'snow', ambient: 0.14, light: '#bfe8ff', ember: '#eaf8ff',
      deck: ['#1c2834', '#283848', '#121c26', '#3a4e60'],
      floor: ['#eef6fa', '#e4f0f6', '#d8e8f0', '#f4fbff'], seam: '#8ea6b8', floorHi: '#ffffff', floorDk: '#b8cddb',
      wallCap: '#2f3d4a', wallCapHi: '#6f8a9c', wallCapDk: '#1a242e',
      wallFace: '#44586a', wallFaceHi: '#7d9cb0', wallFaceDk: '#283642', trim: '#8ecae6', trimHi: '#e2f6ff',
      pillar: ramp('#7c98ac'), rock: ramp('#5f7c92'), pine: ['#2e5a6e', '#5a8ea6', '#1e3e50'], snow: '#f2faff', ice: ['#3f7fa6', '#8ed4f0', '#e6fbff'],
      hazard: { kind: 'ice', deep: '#0e2c44', base: '#21607e', hi: '#5fb8d8', glow: '#cff2ff', foam: '#eafcff' },
      shallow: { deep: '#1b4c66', base: '#2f7f9c', hi: '#7fd0e8', glow: '#d8f6ff' },
      wood: '#5a6a78', woodHi: '#9ab0c0', woodDk: '#2e3a44', rope: '#b8c8d4',
      metal: '#8a9299', metalHi: '#c5d0d8', metalDk: '#4a525a', brass: BRASS, brassHi: BRASS_L, brassDk: BRASS_D,
      keg: { d: '#6a1414', b: '#b02424', m: '#d94a3a', h: '#ff8a6a' },
      moss: ['#cfe4ee', '#eef6fa', '#8ecae6'], frond: ['#2e5a6e', '#5a8ea6', '#1e3e50'], decal: '#a9c2d4',
      flame: ['#4fd8e6', '#9ffcff', '#e8ffff'], iceShard: ['#bfe8fb', '#e8fbff', '#6fb4d8']
    }
  };
  /* Room scene archetypes: 4 tropical/coastal, 2 for the Devil's Roar, 2 for the Frozen Frontier. */
  var ARCH = {
    coastal_cove: { label: 'COASTAL COVE', biomes: ['plenty', 'ancient'], ambient: 0.06, hazardRoom: false, bridgeSpine: false },
    broken_dock: { label: 'BROKEN DOCK', biomes: ['plenty', 'ancient'], ambient: 0.10, hazardRoom: true, bridgeSpine: true },
    hillside: { label: 'TROPICAL CLEARING', biomes: ['plenty', 'ancient'], ambient: 0.05, hazardRoom: false, bridgeSpine: false },
    sea_cave: { label: 'SEA CAVE', biomes: ['plenty', 'ancient'], ambient: 0.40, hazardRoom: true, bridgeSpine: false },
    magma_cavern: { label: 'MAGMA-SPLIT CAVERN', biomes: ['roar'], ambient: 0.30, hazardRoom: true, bridgeSpine: true },
    ash_dock: { label: 'ASH DOCK RIDGE', biomes: ['roar'], ambient: 0.26, hazardRoom: true, bridgeSpine: true },
    ice_shelf: { label: 'FRACTURED ICE SHELF', biomes: ['frost'], ambient: 0.12, hazardRoom: true, bridgeSpine: false },
    glacial_cave: { label: 'GLACIAL SEA-CAVE', biomes: ['frost'], ambient: 0.34, hazardRoom: true, bridgeSpine: false }
  };
  function archPool(biome) {
    if (biome === 'roar') return ['magma_cavern', 'ash_dock'];
    if (biome === 'frost') return ['ice_shelf', 'glacial_cave'];
    return ['coastal_cove', 'broken_dock', 'hillside', 'sea_cave'];
  }
  function archLabel(id) { return (ARCH[id] && ARCH[id].label) || 'CHAMBER'; }
  /* ------------------------------------------------------------ biome tile pack & prop sprites */
  /* Seamless offscreen floor bake: continuous pixel noise, wind ripples, shell / pebble / bone / grass
     flecks and Bayer-dithered terrain transitions (wet sand -> dry sand, snow -> blue ice, ash -> basalt).
     No 16x16 tile edges are ever drawn on natural floor terrain. */
  function hexRgb(s) { var v = hexv(s); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
  function mixRgb(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function tileDist(room, codes) {
    var d = new Int16Array(GW * GH), q = [], i, tx, ty, cx, cy, cd, ox, oy, nx, ny;
    for (i = 0; i < d.length; i++) d[i] = 99;
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      var c = room.tiles[ty * GW + tx];
      for (i = 0; i < codes.length; i++) if (c === codes[i]) { d[ty * GW + tx] = 0; q.push(tx, ty); }
    }
    for (var qi = 0; qi < q.length; qi += 2) {
      cx = q[qi]; cy = q[qi + 1]; cd = d[cy * GW + cx];
      if (cd >= 5) continue;
      for (oy = -1; oy <= 1; oy++) for (ox = -1; ox <= 1; ox++) {
        nx = cx + ox; ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        if (d[ny * GW + nx] > cd + 1) { d[ny * GW + nx] = cd + 1; q.push(nx, ny); }
      }
    }
    return d;
  }
  var FLOOR_RAMPS = {};
  function floorRamps(biome) {
    if (FLOOR_RAMPS[biome]) return FLOOR_RAMPS[biome];
    var p = BIOMES[biome] || BIOMES.ancient, f = p.floor;
    var core = [mixRgb(hexRgb(f[2]), hexRgb(p.floorDk), 0.55), hexRgb(f[2]), hexRgb(f[1]), hexRgb(f[0]), mixRgb(hexRgb(f[0]), hexRgb(p.floorHi), 0.72)];
    var wet = [mixRgb(hexRgb(p.floorDk), hexRgb(p.shallow.deep), 0.62), mixRgb(hexRgb(f[2]), hexRgb(p.shallow.deep), 0.5), mixRgb(hexRgb(f[1]), hexRgb(p.shallow.base), 0.4), mixRgb(hexRgb(f[0]), hexRgb(p.shallow.hi), 0.42)];
    var turf = biome === 'roar' || biome === 'frost' ? null : [mixRgb(hexRgb(p.moss[2]), [20, 16, 13], 0.3), hexRgb(p.moss[2]), hexRgb(p.moss[0]), hexRgb(p.moss[1])];
    var ash = [mixRgb([30, 24, 22], hexRgb(p.floorDk), 0.4), [30, 24, 22], hexRgb(p.floorDk), mixRgb(hexRgb(p.floorDk), [90, 74, 68], 0.55)];
    FLOOR_RAMPS[biome] = { p: p, kind: p.kind, core: core, wet: wet, turf: turf, ash: ash };
    return FLOOR_RAMPS[biome];
  }
  function bakeFloorLayer(room, biome, seedNum) {
    var c = cv(W, H), cg = gc(c), img = cg.createImageData(W, H), d = img.data;
    var F = floorRamps(biome), core = F.core, wet = F.wet, turf = F.turf, ash = F.ash, kind = F.kind;
    var seed = (seedNum ^ Math.imul(room.id + 11, 2654435761)) >>> 0;
    var wetD = tileDist(room, [2]), solD = tileDist(room, [0]);
    var wx0 = room.id * 41.7, wy0 = room.id * 73.3, y, x, tx, ty, row, col, o;
    for (y = 0; y < H; y++) {
      ty = y >> 4; row = ty * GW;
      for (x = 0; x < W; x++) {
        tx = x >> 4;
        if (room.tiles[row + tx] !== 1) continue;
        var wx = x + wx0, wy = y + wy0;
        var n = fbm(wx * 0.011, wy * 0.015, seed, 3);
        var fine = vnoise(wx * 0.075, wy * 0.075, seed + 17) - 0.5;
        var tone = n + fine * 0.09;
        if (kind === 'sand' || kind === 'stone') {
          var rip = Math.sin(wy * 0.115 + Math.sin(wx * 0.026 + n * 5.2) * 2.1 + fbm(wx * 0.008, wy * 0.01, seed + 51, 2) * 6.0);
          tone += rip * 0.075 + (kind === 'stone' ? (fbm(wx * 0.02 + 3.1, wy * 0.02 + 8.7, seed + 9, 2) - 0.5) * 0.22 : 0);
        } else if (kind === 'basalt') {
          tone += (fbm(wx * 0.03, wy * 0.045, seed + 5, 2) - 0.5) * 0.34 + (vnoise(wx * 0.1, wy * 0.09, seed + 7) - 0.5) * 0.12;
        } else {
          var drift = Math.sin(wx * 0.028 + Math.sin(wy * 0.02 + n * 4.0) * 1.8 + fbm(wx * 0.006, wy * 0.008, seed + 13, 2) * 5.0);
          tone += drift * 0.07 + fine * 0.05;
        }
        var b = BAYER[y & 3][x & 3] / 16;
        col = null;
        if (turf) {
          var gf = clamp((fbm(wx * 0.009 + 17.3, wy * 0.012 + 5.9, seed + 77, 2) - 0.52) / 0.16, 0, 1);
          if (gf > 0.02 && b < gf) col = turf[clamp(Math.floor((n * 0.5 + 0.25 + fine * 0.5) * 4), 0, 3)];
        }
        var wt = wetD[row + tx];
        var wf = wt <= 0 ? 0 : clamp((2.35 - wt + (n - 0.5) * 1.1) / 1.5, 0, 1);
        if (wf > 0.02 && b < wf * 0.9) col = wet[clamp(Math.floor((tone + 0.5) * 3.2), 0, 3)];
        if (!col) {
          var sd = solD[row + tx];
          if (kind === 'basalt' && sd <= 2 && b < (2.6 - sd) * 0.38) col = ash[clamp(Math.floor((n + fine) * 4), 0, 3)];
          else col = core[clamp(Math.floor(tone * 4.6 + (b - 0.47) * 0.95), 0, 4)];
        }
        o = (y * W + x) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    cg.putImageData(img, 0, 0);
    return c;
  }
  function scatterFloorFlecks(room, biome, g, rng) {
    var p = BIOMES[biome] || BIOMES.ancient, i, tries = 0, made = 0, n = 190;
    while (made < n && tries < n * 12) {
      tries++;
      var x = 18 + Math.floor(rng() * (W - 36)), y = 36 + Math.floor(rng() * (H - 56));
      var tx = x >> 4, ty = y >> 4;
      if (tget(room, tx, ty) !== 1) continue;
      if (tget(room, tx - 1, ty) !== 1 || tget(room, tx + 1, ty) !== 1) continue;
      var r = rng();
      made++;
      if (biome === 'roar') {
        if (r < 0.30) { PX(g, '#c2451a', x, y); PX(g, '#ff8a1c', x + 1, y); if (rng() < 0.4) PX(g, '#ffe066', x + 1, y - 1); }
        else if (r < 0.62) { R(g, '#4a3e3a', x, y, 2 + ((rng() * 2) | 0), 1); PX(g, '#6a5a54', x, y); PX(g, '#241e1c', x + 2, y + 1); }
        else if (r < 0.80) { R(g, '#efe6cc', x, y, 3, 1); PX(g, '#c8bca0', x + 3, y); PX(g, '#efe6cc', x, y + 1); }
        else { dith(g, '#1e1715', x, y, 3, 2, 3); PX(g, '#8a7a72', x + 1, y); }
      } else if (biome === 'frost') {
        if (r < 0.34) { R(g, '#ffffff', x, y, 2, 1); PX(g, '#eafcff', x + 2, y); PX(g, '#bfe8fb', x + 1, y + 1); }
        else if (r < 0.62) { line(g, x, y, x + 3, y + ((rng() * 3) | 0) - 1, p.shallow.base, 1); PX(g, '#ffffff', x + 1, y); }
        else if (r < 0.84) { R(g, '#9fb8c8', x, y, 2, 1); PX(g, '#5f7c92', x + 1, y + 1); }
        else { dith(g, '#bfe0f0', x, y, 4, 2, 4); PX(g, '#ffffff', x + 1, y); }
      } else if (biome === 'plenty') {
        if (r < 0.26) { R(g, p.floorDk, x, y, 2, 1); PX(g, p.floorHi, x, y); PX(g, p.floorDk, x + 2, y + 1); }
        else if (r < 0.46) { R(g, '#f4e8d0', x, y, 3, 2); PX(g, '#d9c8a8', x + 1, y); PX(g, '#ffffff', x, y); }
        else if (r < 0.60) { R(g, '#efe3c6', x, y, 3, 1); PX(g, '#c8bca0', x + 3, y); }
        else if (r < 0.86) { line(g, x, y + 1, x, y - 1, p.moss[2], 1); line(g, x + 1, y + 2, x + 2, y - 1, p.moss[0], 1); PX(g, p.moss[1], x + 1, y); if (rng() < 0.5) PX(g, p.moss[1], x + 2, y + 1); }
        else { PX(g, p.decal, x, y); PX(g, p.floorDk, x + 1, y + 1); }
      } else {
        if (r < 0.26) { R(g, p.floorDk, x, y, 2, 1); PX(g, p.floorHi, x, y); PX(g, p.seam, x + 2, y + 1); }
        else if (r < 0.52) { line(g, x, y, x + 2, y + 1, p.seam, 1); PX(g, p.floorHi, x + 1, y); PX(g, p.floorDk, x + 3, y + 1); }
        else if (r < 0.80) { line(g, x, y + 1, x, y - 1, p.moss[2], 1); line(g, x + 1, y + 2, x + 1, y, p.moss[0], 1); PX(g, p.moss[1], x + 2, y); }
        else { R(g, '#efe6cc', x, y, 3, 1); PX(g, '#c8bca0', x + 3, y); if (rng() < 0.5) PX(g, '#efe6cc', x + 1, y + 1); }
      }
    }
  }
  function bakeTable(p, up) {
    if (up) return outlined(24, 20, function (g) {
      R(g, p.woodDk, 2, 4, 20, 4); R(g, p.wood, 3, 4, 18, 2); R(g, p.woodHi, 4, 4, 12, 1);
      R(g, p.woodDk, 3, 8, 4, 10); R(g, p.wood, 4, 8, 2, 9); R(g, p.woodDk, 17, 8, 4, 10); R(g, p.wood, 18, 8, 2, 9);
      R(g, p.woodDk, 7, 9, 10, 6); R(g, p.wood, 8, 10, 8, 4); R(g, p.woodHi, 8, 10, 6, 1);
      R(g, p.metalHi, 9, 11, 1, 1); PX(g, p.metalHi, 14, 11); R(g, p.metalDk, 3, 17, 18, 2); dith(g, p.woodDk, 15, 12, 4, 3, 6);
    });
    return outlined(26, 13, function (g) {
      R(g, p.woodDk, 2, 6, 22, 5); R(g, p.wood, 3, 5, 20, 4); R(g, p.woodHi, 5, 5, 11, 1);
      R(g, p.woodDk, 5, 9, 16, 2); PX(g, p.woodDk, 8, 8); PX(g, p.woodDk, 16, 8); R(g, p.metalHi, 12, 6, 2, 1); PX(g, p.metalHi, 19, 7);
      line(g, 4, 8, 22, 8, p.woodDk, 1); PX(g, p.woodHi, 9, 6);
    });
  }
  function bakeBarricade(p, up) {
    if (up) return outlined(24, 20, function (g) {
      for (var i = 0; i < 3; i++) { var y = 3 + i * 5; R(g, p.woodDk, 2 + (i & 1), y, 20, 5); R(g, p.wood, 3 + (i & 1), y, 18, 3); R(g, p.woodHi, 5 + (i & 1), y, 10, 1); PX(g, p.metalHi, 5 + (i & 1), y + 1); PX(g, p.metalHi, 19, y + 1); }
      R(g, p.woodDk, 4, 2, 3, 17); R(g, p.wood, 5, 2, 1, 17); R(g, p.woodDk, 17, 2, 3, 17); R(g, p.wood, 18, 2, 1, 17);
      line(g, 6, 5, 19, 16, p.woodDk, 2); line(g, 6, 5, 19, 16, p.wood, 1);
    });
    return outlined(26, 12, function (g) {
      R(g, p.woodDk, 3, 6, 18, 3); R(g, p.wood, 4, 5, 16, 3); R(g, p.woodHi, 5, 5, 9, 1);
      R(g, p.woodDk, 7, 8, 12, 2); R(g, p.wood, 8, 8, 9, 1); PX(g, p.metalHi, 10, 6); PX(g, p.metalHi, 17, 6); R(g, p.woodDk, 11, 4, 2, 2);
    });
  }
  function bakeCap(p, v) {
    var c = cv(16, 16), g = gc(c);
    R(g, p.wallCap, 0, 0, 16, 16);
    /* crisp top-edge highlight + recessed lower shadow band */
    R(g, p.wallCapHi, 0, 0, 16, 1); R(g, p.wallCapHi, 1, 1, 9, 1);
    dith(g, p.wallCapDk, 0, 10, 16, 6, 7); R(g, p.wallCapDk, 0, 13, 16, 1);
    dith(g, p.wallCapHi, 1, 2, 14, 3, 4);
    if (p.kind === 'basalt' || p.kind === 'snow') {
      if (v === 0) { line(g, 2, 3, 7, 8, p.wallCapDk, 1); line(g, 7, 8, 12, 7, p.wallCapHi, 1); line(g, 7, 8, 6, 13, p.wallCapDk, 1); }
      else if (v === 1) { R(g, p.wallCapHi, 3, 4, 8, 1); R(g, p.wallCapDk, 4, 10, 7, 1); PX(g, p.wallCapHi, 12, 12); }
      else { dith(g, p.wallCapHi, 4, 3, 8, 5, 4); PX(g, p.wallCapDk, 3, 12); PX(g, p.wallCapDk, 11, 6); }
      R(g, p.wallCap, 3, 4, 1, 1);
    } else {
      for (var r = 0; r < 2; r++) {
        var y = 2 + r * 7, off = (r & 1) ? -4 : 0;
        for (var x = 0; x < 16; x += 8) {
          var bx = x + off;
          R(g, p.wallCap, bx, y, 7, 5); R(g, p.wallCapHi, bx + 1, y, 5, 1); R(g, p.wallCapDk, bx + 1, y + 4, 6, 1); R(g, p.wallCapDk, bx + 7, y, 1, 5);
          /* carved chisel groove on every stone */
          PX(g, p.wallCapDk, bx + 3, y + 2); PX(g, p.wallCapDk, bx + 4, y + 2);
        }
        R(g, p.wallCapDk, 0, y + 5, 16, 1);
      }
      if (v === 1) dith(g, p.moss[0], 2, 4, 8, 5, 5);
      if (v === 2) { PX(g, p.wallCapHi, 4, 5); PX(g, p.wallCapHi, 11, 11); }
    }
    R(g, OUT, 0, 15, 16, 1);
    return c;
  }
  function bakeFace(p, v) {
    /* 3/4 front-facing facade block: crisp sunlit lip, recessed mortar band, carved bevelled bricks, ink footing + trim */
    var c = cv(16, 16), g = gc(c), r, x, bx, y, off;
    R(g, p.wallFace, 0, 0, 16, 16);
    if (p.kind === 'basalt') {
      R(g, p.wallFaceHi, 0, 0, 16, 2); R(g, p.wallFaceHi, 1, 2, 12, 1); R(g, p.wallFaceDk, 0, 3, 16, 1);
      for (var i = 0; i < 3; i++) { line(g, 2 + i * 4, 4 + (i & 1), 5 + i * 3, 9 - i, p.wallFaceDk, 1); line(g, 4 + i * 4, 3, 6 + i * 4, 6, p.wallFaceHi, 1); }
      dith(g, p.wallFaceDk, 0, 9, 16, 3, 7);
      if (v === 1) { PX(g, '#c2451a', 3, 8); PX(g, '#ff8a1c', 4, 8); PX(g, '#ff8a1c', 4, 7); }
      R(g, OUT, 0, 11, 16, 1); R(g, p.trim, 0, 12, 16, 2); R(g, p.trimHi, 0, 12, 16, 1); R(g, OUT, 0, 14, 16, 1); R(g, p.wallFaceDk, 0, 15, 16, 1);
    } else if (p.kind === 'snow') {
      R(g, '#dff2fb', 0, 0, 16, 3); R(g, '#ffffff', 1, 0, 12, 1); R(g, '#bfe0f0', 0, 3, 16, 1);
      dith(g, p.wallFaceHi, 2, 5, 6, 6, 4);
      line(g, 3, 4, 6, 10, p.wallFaceDk, 1); line(g, 9, 4, 12, 9, p.wallFaceDk, 1); line(g, 11, 5, 13, 5, '#e6fbff', 1); line(g, 4, 6, 5, 9, '#bfe8fb', 1);
      if (v === 1) dith(g, p.wallFaceDk, 8, 8, 7, 3, 6);
      if (v === 2) { R(g, '#e6fbff', 5, 6, 2, 3); PX(g, '#ffffff', 6, 5); }
      R(g, OUT, 0, 11, 16, 1); R(g, p.trim, 0, 12, 16, 2); R(g, p.trimHi, 0, 12, 16, 1); R(g, OUT, 0, 14, 16, 1); R(g, p.wallFaceDk, 0, 15, 16, 1);
    } else {
      R(g, p.wallFaceHi, 0, 0, 16, 1); R(g, p.wallFaceHi, 1, 1, 13, 1);
      R(g, p.wallFaceDk, 0, 2, 16, 1); R(g, '#3a2a1e', 0, 3, 16, 1);
      for (r = 0; r < 2; r++) {
        y = 4 + r * 4; off = (r & 1) ? -4 : 0;
        for (x = 0; x < 16; x += 8) {
          bx = x + off;
          R(g, p.wallFace, bx, y, 7, 4); R(g, p.wallFaceHi, bx + 1, y, 5, 1); R(g, p.wallFaceDk, bx + 7, y, 1, 4); R(g, p.wallFaceDk, bx + 1, y + 3, 6, 1);
          if (v === 0) PX(g, p.wallFaceDk, bx + 3, y + 2);
          else if (v === 2) R(g, p.wallFaceDk, bx + 2, y + 2, 3, 1);
        }
      }
      if (v === 1) dith(g, p.moss[0], 2, 8, 9, 3, 5);
      if (v === 2) { R(g, p.wallFaceDk, 5, 5, 5, 1); PX(g, p.wallFaceDk, 7, 6); }
      R(g, OUT, 0, 11, 16, 1); R(g, p.trim, 0, 12, 16, 2); R(g, p.trimHi, 0, 12, 16, 1); R(g, OUT, 0, 14, 16, 1); R(g, p.wallFaceDk, 0, 15, 16, 1);
    }
    R(g, OUT, 0, 0, 16, 1); R(g, OUT, 0, 15, 16, 1);
    return c;
  }
  function bakeSide(p) {
    var c = cv(16, 16), g = gc(c);
    R(g, p.wallFaceDk, 0, 0, 16, 16);
    if (p.kind === 'basalt' || p.kind === 'snow') {
      for (var i = 0; i < 5; i++) { R(g, p.wallFace, 2 + (i & 1) * 3, i * 3, 11, 3); R(g, p.wallFaceHi, 3, i * 3, 5, 1); line(g, 6, i * 3, 9 + (i & 1) * 2, i * 3 + 2, p.wallFaceDk, 1); }
    } else {
      for (var r = 0; r < 4; r++) {
        var y = r * 4, off = (r & 1) ? -4 : 0;
        for (var x = 0; x < 16; x += 8) {
          var bx = x + off;
          R(g, p.wallFace, bx, y, 7, 3); R(g, p.wallFaceHi, bx + 1, y, 4, 1); R(g, p.wallFaceDk, bx + 7, y, 1, 4);
        }
      }
    }
    R(g, p.wallFaceDk, 0, 0, 2, 16); R(g, p.wallFaceHi, 2, 0, 14, 1); R(g, p.wallFaceHi, 2, 1, 12, 1); R(g, OUT, 15, 0, 1, 16); R(g, OUT, 0, 15, 16, 1); dith(g, p.wallFaceDk, 3, 0, 4, 16, 5);
    return c;
  }
  function bakeHazard(p, f) {
    var c = cv(16, 16), g = gc(c), hz = p.hazard;
    R(g, hz.deep, 0, 0, 16, 16);
    if (hz.kind === 'magma') {
      /* flowing lava: sinuous bright bands, bubbles, dark crust chunks; 3 frames */
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var wv = Math.sin((x + f * 2.2) * 0.62 + Math.sin((y + f) * 0.55) * 1.3) + Math.sin((y - f * 1.6) * 0.5 - x * 0.22) * 0.7;
        if (wv > 0.1) PX(g, hz.base, x, y);
        if (wv > 0.72) PX(g, hz.hi, x, y);
        if (wv > 1.25) PX(g, hz.glow, x, y);
      }
      R(g, hz.deep, 1, 2 + f, 4, 2); R(g, '#2a0d07', 10, 10 - f, 4, 2); PX(g, hz.glow, 6 + f * 2, 5 + f); PX(g, hz.foam, 12, 6 + f);
    } else if (hz.kind === 'ice') {
      R(g, hz.deep, 0, 0, 16, 16);
      for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
        var w2 = Math.sin((i + f * 3) * 0.7 + (j + f) * 0.45) + Math.sin((i - f * 2) * 0.4 - j * 0.6) * 0.6;
        if (w2 > 0.7) PX(g, hz.base, i, j);
        if (w2 > 1.2) PX(g, hz.hi, i, j);
        if (w2 > 1.5) PX(g, hz.glow, i, j);
      }
      R(g, hz.hi, (2 + f * 5) % 12, 3, 4, 1); R(g, hz.glow, (8 + f * 3) % 11, 11, 3, 1); PX(g, '#ffffff', (5 + f * 4) % 15, (7 + f * 2) % 15);
    } else {
      for (var y3 = 0; y3 < 16; y3++) for (var x3 = 0; x3 < 16; x3++) {
        var w3 = Math.sin((x3 + f * 3) * 0.82 + (y3 + f * 2) * 0.55) + Math.sin((x3 - f * 2) * 0.45 - y3 * 0.7) * 0.6;
        if (w3 > 0.55) PX(g, hz.base, x3, y3);
        if (w3 > 1.15) PX(g, hz.hi, x3, y3);
        if (w3 > 1.45) PX(g, hz.glow, x3, y3);
      }
      R(g, hz.hi, (3 + f * 4) % 11, 4, 5, 1); R(g, hz.hi, (9 - f * 3 + 12) % 11, 11, 4, 1); PX(g, hz.glow, (5 + f * 5) % 14, 8); PX(g, hz.foam, (2 + f * 6) % 15, 13);
    }
    return c;
  }
  function bakeShallow(p, f) {
    var c = cv(16, 16), g = gc(c), s = p.shallow;
    R(g, s.deep, 0, 0, 16, 16);
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var wv = Math.sin((x + f * 4) * 0.9 + y * 0.6) + Math.sin((y - f * 3) * 0.5 - x * 0.3) * 0.6;
      if (wv > 0.5) PX(g, s.base, x, y);
      if (wv > 1.2) PX(g, s.hi, x, y);
      if (wv > 1.55) PX(g, s.glow, x, y);
    }
    return c;
  }
  function bakeBridge(p) {
    var c = cv(16, 16), g = gc(c);
    for (var y = 0; y < 16; y += 4) {
      R(g, OUT, 0, y, 16, 1); R(g, p.woodDk, 0, y + 1, 16, 3); R(g, p.wood, 0, y + 1, 16, 2); R(g, p.woodHi, 1, y + 1, 14, 1);
      PX(g, p.metalHi, 2 + ((y * 3) % 10), y + 2); PX(g, p.metalHi, 11 - ((y * 2) % 8), y + 2); R(g, p.woodDk, (y * 5 + 3) % 11, y + 2, 3, 1);
    }
    R(g, OUT, 0, 0, 1, 16); R(g, OUT, 15, 0, 1, 16); R(g, p.woodHi, 1, 0, 1, 16); R(g, p.woodDk, 14, 0, 1, 16);
    return c;
  }
  function bakeGrate(horizontal) {
    var c = cv(16, 16), g = gc(c);
    function bar(x, y, w, h) {
      R(g, OUT, x - 1, y - 1, w + 2, h + 2);
      R(g, '#4a525a', x, y, w, h);
      R(g, '#9aa7b2', x, Math.min(y + 1, y + h - 1), Math.min(1, w), Math.max(1, h - 2));
    }
    if (!horizontal) {
      bar(2, 0, 3, 16); bar(7, 0, 2, 16); bar(12, 0, 2, 16);
      R(g, OUT, 0, 7, 16, 4); R(g, '#5f6b74', 0, 8, 16, 2); R(g, '#c5d0d8', 1, 8, 14, 1); PX(g, BRASS, 2, 8); PX(g, BRASS, 13, 9);
      PX(g, '#c5d0d8', 3, 2); PX(g, '#c5d0d8', 8, 12); PX(g, '#c5d0d8', 13, 4);
    } else {
      bar(0, 2, 16, 3); bar(0, 7, 16, 2); bar(0, 12, 16, 2);
      R(g, OUT, 7, 0, 4, 16); R(g, '#5f6b74', 8, 0, 2, 16); R(g, '#c5d0d8', 8, 1, 1, 14); PX(g, BRASS, 9, 2); PX(g, BRASS, 8, 13);
      PX(g, '#c5d0d8', 2, 3); PX(g, '#c5d0d8', 13, 8); PX(g, '#c5d0d8', 4, 13);
    }
    return c;
  }
  function bakeBrazier(p, f) {
    return outlined(16, 24, function (g) {
      R(g, p.metalDk, 6, 19, 4, 3); R(g, p.metal, 1, 14, 14, 5); R(g, p.metalHi, 2, 14, 12, 2); R(g, p.metalDk, 2, 18, 12, 1);
      PX(g, p.metalHi, 2, 16); PX(g, p.metalHi, 13, 16);
      var fl = p.flame;
      R(g, fl[0], 4, 7, 8, 7); R(g, fl[0], 5, 4, 6, 9); R(g, fl[0], 6, 2, 4, 3);
      if (f) { PX(g, fl[0], 4, 5); PX(g, fl[0], 11, 6); R(g, fl[1], 5, 8, 6, 6); R(g, fl[1], 6, 4, 4, 7); R(g, fl[2], 7, 7, 2, 5); PX(g, fl[2], 7, 5); }
      else { PX(g, fl[0], 11, 4); PX(g, fl[0], 3, 8); R(g, fl[1], 6, 8, 5, 6); R(g, fl[1], 7, 4, 3, 6); R(g, fl[2], 7, 8, 2, 4); PX(g, fl[2], 8, 5); }
      PX(g, fl[2], 6, 6 + f); PX(g, fl[1], 10, 3 + f * 2);
    });
  }
  function bakeCrate(p) {
    return outlined(18, 18, function (g) {
      R(g, p.woodDk, 1, 3, 16, 14); R(g, p.wood, 2, 3, 14, 13);
      R(g, p.woodHi, 2, 3, 14, 2); R(g, p.woodDk, 2, 14, 14, 2);
      R(g, p.woodDk, 2, 9, 14, 1); R(g, p.woodDk, 9, 4, 1, 10);
      line(g, 3, 4, 14, 14, p.woodHi, 1); line(g, 14, 4, 3, 14, p.woodDk, 1);
      PX(g, p.metalHi, 3, 5); PX(g, p.metalHi, 14, 5); PX(g, p.metalHi, 3, 13); PX(g, p.metalHi, 14, 13);
      dith(g, p.woodDk, 11, 10, 4, 3, 6);
    });
  }
  function bakeBarrel(p) {
    return outlined(16, 18, function (g) {
      R(g, p.woodDk, 2, 2, 12, 14); R(g, p.wood, 3, 2, 10, 14); R(g, p.woodHi, 3, 3, 10, 2);
      R(g, p.metalDk, 2, 5, 12, 2); R(g, p.metal, 3, 5, 10, 1); R(g, p.metalDk, 2, 12, 12, 2); R(g, p.metal, 3, 12, 10, 1);
      R(g, p.woodDk, 5, 3, 1, 12); R(g, p.woodDk, 10, 3, 1, 12); dith(g, p.woodDk, 11, 8, 3, 4, 7);
      PX(g, p.metalHi, 3, 5); PX(g, p.metalHi, 12, 12);
    });
  }
  function bakeKeg(p) {
    return outlined(16, 20, function (g) {
      var k = p.keg;
      R(g, k.d, 2, 3, 12, 14); R(g, k.b, 3, 3, 10, 14); R(g, k.m, 3, 4, 10, 2); R(g, k.h, 4, 4, 4, 1);
      R(g, k.d, 4, 8, 8, 3); R(g, p.brass, 2, 6, 12, 2); R(g, p.brassHi, 3, 6, 10, 1); R(g, p.brass, 2, 13, 12, 2); R(g, p.brassHi, 3, 13, 10, 1);
      R(g, p.brassDk, 2, 7, 12, 1); R(g, p.brassDk, 2, 14, 12, 1);
      PX(g, k.h, 4, 10); PX(g, k.h, 10, 10); PX(g, k.d, 8, 11); PX(g, k.d, 9, 10); PX(g, k.d, 7, 10);
      R(g, OUT, 7, 1, 2, 3); R(g, '#d9c18a', 7, 1, 2, 2);
    });
  }
  function bakeRuinPillar(p) {
    return outlined(18, 26, function (g) {
      var c = p.pillar;
      R(g, c.d, 3, 3, 12, 4); R(g, c.b, 4, 2, 10, 4); R(g, c.m, 5, 2, 6, 1); R(g, c.h, 5, 2, 4, 1);
      R(g, c.d, 4, 7, 10, 12); R(g, c.b, 5, 7, 8, 12); dith(g, c.d, 10, 7, 3, 12, 8); R(g, c.m, 6, 8, 1, 9);
      R(g, p.moss[0], 4, 6, 10, 2); PX(g, p.moss[1], 5, 6); PX(g, p.moss[2], 10, 7); PX(g, p.moss[1], 7, 8);
      R(g, c.d, 2, 19, 14, 5); R(g, c.b, 3, 20, 12, 3); R(g, c.m, 4, 20, 6, 1); R(g, c.d, 3, 23, 12, 1);
      PX(g, c.d, 7, 11); PX(g, c.d, 7, 14); PX(g, c.d, 9, 12);
    });
  }
  /* Coastal palm kit: curved articulated trunks with bark joints, serrated fronds laid in three layers with a dark
     underside rim between them, and a wind-swayed crown. Shared by the in-room palm (3-frame strip) and the edge cluster. */
  function palmFrond(g, tx0, ty0, ang, len, lift, col, hi, rim, sw, side, maxY) {
    var k, u, u2, fx, fy, ix, iy, dx = Math.cos(ang), dy = Math.sin(ang);
    for (k = 0; k <= len; k++) {
      u = k / len; u2 = u * u;
      fx = tx0 + dx * k + sw * u2 * 1.35 + side * u2 * 1.5;
      fy = Math.min(maxY, ty0 + dy * k * 0.72 - lift * Math.sin(u * Math.PI) * 0.55 + u2 * lift * 0.78);
      ix = Math.round(fx); iy = Math.round(fy);
      R(g, rim, ix - 1, iy + 2, k > len * 0.55 ? 2 : 3, 1);
      R(g, k > len * 0.74 ? hi : col, ix, iy, k < len * 0.5 ? 2 : 1, 1);
      if (k > 1 && k < len - 1) {
        if ((k & 1) === 0) {
          PX(g, hi, ix + 1, iy - 1); PX(g, col, ix + 2, iy - 2); PX(g, rim, ix + 2, iy - 1);
          PX(g, col, ix - 1, iy + 1); PX(g, rim, ix - 2, iy + 2);
        } else {
          PX(g, col, ix + 1, iy + 1); PX(g, rim, ix + 2, iy + 2);
          PX(g, hi, ix - 1, iy - 1); PX(g, col, ix - 2, iy - 2); PX(g, rim, ix - 2, iy - 1);
        }
      }
    }
    PX(g, hi, Math.round(fx), Math.round(fy));
  }
  function palmTrunk(g, bx, by, h, lean, sw, p) {
    var w = p.wood, wh = p.woodHi, wd = p.woodDk, rim = '#1a0f08';
    var cx = bx + lean * 0.15, topx = bx + lean + sw * 1.05, i, u, iu, tx, ty, half;
    for (i = 0; i <= h; i++) {
      u = i / h; iu = 1 - u;
      tx = Math.round(iu * iu * bx + 2 * iu * u * cx + u * u * topx);
      ty = by - i; half = i < 3 ? 3 : 2;
      R(g, rim, tx - half - 1, ty, half * 2 + 3, 1);
      R(g, wd, tx - half, ty, half * 2 + 1, 1);
      R(g, w, tx - half + 1, ty, half * 2 - 1, 1);
      R(g, wh, tx - half + 1, ty, 1, 1);
      if (i > 2 && i % 3 === 0) { R(g, wd, tx - half + 1, ty, half * 2 - 1, 1); PX(g, wh, tx - half + 2, ty); }
      else if (i > 2 && i % 3 === 1) PX(g, wd, tx + half - 1, ty);
    }
    return [Math.round(topx), by - h];
  }
  function palmCrown(g, p, rim, tx0, ty0, sw, defs, maxY) {
    var f = p.frond, pass, q, d, col, hi;
    for (pass = 0; pass < 3; pass++) for (q = 0; q < defs.length; q++) {
      d = defs[q]; if (d[3] !== pass) continue;
      col = pass === 0 ? f[2] : pass === 1 ? f[0] : f[1];
      hi = pass === 0 ? f[0] : f[1];
      palmFrond(g, tx0, ty0, d[0], d[1], d[2], col, hi, rim, sw, d[0] < -1.6 ? 1 : -1, maxY);
    }
    R(g, f[2], tx0 - 2, ty0 - 1, 5, 3); R(g, rim, tx0 - 2, ty0 + 2, 5, 1); R(g, p.woodDk, tx0 - 1, ty0, 3, 2); PX(g, p.wood, tx0, ty0);
  }
  function bakePalm(p, sw) {
    sw = sw || 0;
    var f = p.frond, rim = mix(f[2], OUT, 0.42);
    return outlined(28, 40, function (g) {
      var top = palmTrunk(g, 15, 37, 24, -3, sw, p);
      var tx0 = top[0], ty0 = top[1];
      R(g, OUT, tx0 - 1, ty0 + 2, 3, 3); R(g, p.wood, tx0, ty0 + 2, 2, 2); PX(g, p.woodHi, tx0, ty0 + 2);
      palmCrown(g, p, rim, tx0, ty0, sw, [
        [-2.5, 11, 5, 0], [-0.55, 10, 4, 0],
        [-2.1, 14, 7, 1], [-0.95, 13, 6, 1], [0.05, 10, 4, 1],
        [-1.62, 14, 5, 2], [-1.32, 11, 3, 2]
      ], 37);
      R(g, p.moss[2], 10, 37, 10, 2); PX(g, p.moss[1], 12, 37); PX(g, p.moss[0], 17, 38);
    });
  }
  function bakeFern(p, sw) {
    sw = sw || 0;
    var f = p.frond, rim = mix(f[2], OUT, 0.42);
    return outlined(18, 16, function (g) {
      var bx = 9, by = 14, q, k, angs = [-2.5, -1.95, -1.45, -0.95, -0.42], lens = [7, 10, 11, 9, 6];
      for (q = 0; q < angs.length; q++) {
        var a = angs[q], L = lens[q];
        for (k = 0; k <= L; k++) {
          var u = k / L, fx = Math.round(bx + Math.cos(a) * k + sw * u * u * 0.7), fy = Math.round(by + Math.sin(a) * k * 0.72 - Math.sin(u * Math.PI) * 3.0);
          R(g, rim, fx, Math.min(14, fy + 1), 2, 1);
          PX(g, k > L * 0.72 ? f[1] : (q & 1 ? f[0] : f[2]), fx, Math.max(1, fy));
          if (k > 1 && k < L && (k & 1) === 0) { PX(g, f[1], fx + 1, Math.max(1, fy - 1)); PX(g, rim, fx + 2, fy); PX(g, f[0], fx - 1, Math.min(14, fy + 1)); PX(g, rim, fx - 1, Math.min(14, fy + 2)); }
        }
      }
      R(g, p.moss[2], bx - 2, by, 5, 2); PX(g, p.moss[1], bx, by - 1); PX(g, f[1], bx + 1, by);
    });
  }
  function bakeDrift(p) {
    return outlined(28, 12, function (g) {
      R(g, p.woodDk, 2, 5, 24, 4); R(g, p.wood, 3, 5, 22, 2); R(g, p.woodHi, 5, 5, 12, 1);
      R(g, p.woodDk, 8, 4, 2, 6); R(g, p.woodDk, 18, 4, 2, 6); PX(g, p.woodHi, 20, 6); PX(g, p.woodDk, 6, 8); PX(g, p.woodDk, 14, 8);
      line(g, 23, 5, 26, 3, p.wood, 2);
    });
  }
  function bakeRibs(p) {
    /* beached rowboat ribs / curved keel */
    return outlined(34, 18, function (g) {
      for (var i = 0; i < 4; i++) {
        var rx = 3 + i * 8;
        line(g, rx, 15, rx + 2, 6 + (i === 0 || i === 3 ? 3 : 0), p.woodDk, 3); line(g, rx, 15, rx + 2, 6, p.wood, 2); PX(g, p.woodHi, rx + 1, 8);
        line(g, rx + 2, 6, rx + 7, 5, p.woodDk, 2);
      }
      R(g, p.woodDk, 2, 12, 30, 3); R(g, p.wood, 3, 12, 28, 1); PX(g, p.woodHi, 6, 12); PX(g, p.woodHi, 24, 12);
    });
  }
  function bakePiling(p) {
    return outlined(12, 22, function (g) {
      R(g, p.woodDk, 4, 2, 5, 19); R(g, p.wood, 4, 2, 3, 19); R(g, p.woodHi, 4, 2, 2, 6);
      R(g, p.rope, 3, 7, 7, 2); R(g, p.woodDk, 3, 8, 7, 1); R(g, p.rope, 3, 13, 7, 2); PX(g, p.woodDk, 5, 3); PX(g, p.woodDk, 6, 16);
      R(g, p.hazard.foam, 2, 19, 9, 2); PX(g, p.hazard.hi, 1, 20); PX(g, p.hazard.foam, 10, 18);
    });
  }
  function bakeBollard(p) {
    return outlined(12, 14, function (g) {
      R(g, OUT, 2, 4, 9, 3); R(g, p.metal, 3, 4, 7, 2); R(g, p.metalHi, 4, 4, 4, 1);
      R(g, p.metalDk, 4, 6, 5, 7); R(g, p.metal, 5, 6, 3, 7); R(g, p.metalHi, 5, 6, 1, 4);
      R(g, p.rope, 3, 9, 7, 2); R(g, p.woodDk, 3, 10, 7, 1); PX(g, p.metalHi, 8, 7);
    });
  }
  function bakeNet(p) {
    return outlined(22, 12, function (g) {
      R(g, p.rope, 2, 6, 18, 2); R(g, p.woodDk, 2, 7, 18, 1);
      for (var i = 0; i < 5; i++) { PX(g, p.rope, 3 + i * 4, 5); PX(g, p.rope, 5 + i * 4, 8); PX(g, p.rope, 4 + i * 4, 9); }
      R(g, p.rope, 3, 4, 2, 5); R(g, p.rope, 17, 4, 2, 5); PX(g, p.hazard.foam, 6, 10); PX(g, p.hazard.foam, 14, 10);
    });
  }
  function bakeStalag(p) {
    return outlined(16, 26, function (g) {
      var c = p.rock;
      R(g, c.d, 5, 12, 7, 13); R(g, c.b, 6, 8, 5, 17); R(g, c.m, 7, 5, 3, 8); R(g, c.h, 8, 3, 1, 5);
      R(g, c.b, 3, 20, 11, 5); R(g, c.d, 2, 24, 13, 2); dith(g, c.d, 9, 12, 3, 10, 6);
      if (p.kind === 'snow') { R(g, '#ffffff', 7, 17, 4, 2); R(g, '#dff2fb', 6, 19, 6, 1); PX(g, '#ffffff', 8, 14); }
      else if (p.kind === 'basalt') { PX(g, '#c2451a', 7, 18); PX(g, '#ff8a1c', 8, 17); dith(g, '#1a1210', 8, 12, 3, 8, 6); }
      else { dith(g, p.moss[0], 6, 18, 6, 4, 6); PX(g, p.moss[1], 7, 19); PX(g, p.moss[2], 9, 21); }
      PX(g, c.h, 7, 9); PX(g, c.d, 8, 14); PX(g, c.d, 9, 19);
    });
  }
  function bakeRock(p) {
    return outlined(24, 20, function (g) {
      var c = p.rock;
      R(g, c.d, 4, 9, 16, 10); R(g, c.b, 5, 7, 14, 12); R(g, c.d, 2, 13, 20, 6); R(g, c.b, 3, 14, 18, 4);
      R(g, c.m, 7, 5, 9, 3); R(g, c.h, 9, 4, 5, 2);
      line(g, 9, 8, 7, 14, c.d, 1); line(g, 14, 7, 17, 13, c.d, 1); dith(g, c.d, 15, 12, 6, 6, 7);
      if (p.kind === 'snow') { R(g, '#ffffff', 7, 3, 11, 3); R(g, '#dff2fb', 5, 6, 14, 1); PX(g, '#ffffff', 15, 2); }
      else if (p.kind === 'basalt') { PX(g, '#c2451a', 8, 12); PX(g, '#ff8a1c', 9, 12); R(g, '#1a1210', 14, 9, 4, 2); }
      else { dith(g, p.moss[0], 6, 15, 9, 4, 6); PX(g, p.moss[1], 7, 16); PX(g, p.moss[2], 11, 17); PX(g, '#e6dcc0', 17, 16); }
    });
  }
  function bakeCart(p) {
    return outlined(28, 18, function (g) {
      R(g, p.metalDk, 3, 6, 22, 9); R(g, p.wood, 4, 6, 20, 7); R(g, p.woodHi, 5, 6, 18, 2);
      R(g, p.woodDk, 4, 11, 20, 2); R(g, p.woodDk, 9, 7, 1, 5); R(g, p.woodDk, 16, 7, 1, 5); R(g, p.metal, 4, 9, 20, 1);
      disc(g, 8, 15, 3, p.metalDk); disc(g, 8, 15, 2, p.metal); PX(g, p.metalHi, 7, 14);
      disc(g, 20, 15, 3, p.metalDk); disc(g, 20, 15, 2, p.metal); PX(g, p.metalHi, 19, 14);
      R(g, '#d9c18a', 10, 4, 8, 3); PX(g, '#efe3c6', 12, 3); PX(g, '#8a774f', 15, 5); PX(g, BRASS, 6, 8);
    });
  }
  function bakePine(p) {
    return outlined(22, 34, function (g) {
      var c = p.pine || p.frond, sn = p.snow || '#dff2fb';
      R(g, p.woodDk, 9, 27, 4, 7); R(g, p.wood, 10, 27, 2, 7);
      for (var i = 0; i < 5; i++) {
        var y = 22 - i * 5, w = 9 - i;
        R(g, c[2], 11 - w, y, w * 2, 4); R(g, c[0], 11 - w + 1, y, w * 2 - 2, 3); R(g, c[1], 11 - w + 2, y, w, 1);
        R(g, sn, 11 - w + 1, y - 1, w * 2 - 3, 2); PX(g, '#ffffff', 10 - (i & 1), y);
        PX(g, c[2], 11 - w, y + 2); PX(g, c[2], 11 + w - 1, y + 2);
      }
      R(g, c[1], 9, 2, 4, 3); R(g, sn, 9, 1, 5, 2);
    });
  }
  function bakeIceShard(p) {
    var c = p.iceShard || ['#bfe8fb', '#e8fbff', '#6fb4d8'], dark = mix(c[2], OUT, 0.36), deep = mix(c[2], '#1e4a66', 0.48);
    return outlined(16, 26, function (g) {
      /* three faceted ice spires: shadow plane, lit plane, fracture seams, frost foot */
      R(g, deep, 3, 13, 5, 11); R(g, c[2], 4, 10, 4, 13); R(g, c[0], 5, 6, 2, 17); R(g, c[1], 5, 5, 1, 10); PX(g, '#ffffff', 5, 5);
      R(g, deep, 9, 8, 4, 15); R(g, c[2], 9, 6, 3, 16); R(g, c[0], 10, 3, 2, 18); R(g, c[1], 10, 3, 1, 11); PX(g, '#ffffff', 10, 2);
      R(g, deep, 6, 16, 5, 9); R(g, c[2], 7, 13, 3, 11); R(g, c[0], 7, 11, 1, 12); PX(g, '#ffffff', 8, 12);
      line(g, 11, 6, 10, 19, dark, 1); line(g, 6, 10, 8, 22, dark, 1); line(g, 8, 17, 13, 15, c[1], 1); PX(g, c[1], 12, 10);
      R(g, '#dff2fb', 2, 22, 12, 2); PX(g, '#ffffff', 3, 22); PX(g, c[2], 12, 23); PX(g, deep, 7, 24); PX(g, dark, 4, 19);
    });
  }
  function bakeCrystal(p) {
    return outlined(14, 20, function (g) {
      var c = p.flame;
      R(g, c[0], 5, 7, 5, 12); R(g, c[0], 2, 12, 4, 7); R(g, c[0], 8, 10, 4, 9);
      R(g, c[1], 6, 4, 3, 14); R(g, c[1], 3, 11, 2, 6); R(g, c[1], 9, 9, 2, 8);
      R(g, c[2], 6, 5, 1, 9); PX(g, '#ffffff', 7, 3);
    });
  }
  function bakeVent(p, f) {
    return outlined(20, 12, function (g) {
      var hz = p.hazard;
      R(g, OUT, 2, 5, 16, 5); R(g, '#241c1a', 3, 6, 14, 3); R(g, hz.base, 4, 6, 12, 1); R(g, hz.hi, 6 + f * 2, 6, 5, 1); PX(g, hz.glow, 8 + f, 6); PX(g, hz.glow, 10 - f, 6);
      PX(g, hz.hi, 2, 4); PX(g, hz.hi, 17, 5);
    });
  }
  function bakeSmugglerPlank(p) {
    return outlined(26, 10, function (g) {
      R(g, p.woodDk, 2, 4, 22, 4); R(g, p.wood, 3, 4, 20, 2); R(g, p.woodHi, 4, 4, 9, 1);
      PX(g, p.woodDk, 8, 6); PX(g, p.woodDk, 9, 6); PX(g, p.woodDk, 16, 4); PX(g, p.metalHi, 12, 5); PX(g, p.metalHi, 20, 5);
    });
  }
  function bakeSnowPile(p) {
    return outlined(22, 10, function (g) {
      R(g, '#dff2fb', 3, 5, 16, 4); R(g, '#ffffff', 5, 3, 11, 3); R(g, '#bfe0f0', 3, 8, 16, 1); PX(g, '#ffffff', 8, 2); PX(g, '#ffffff', 14, 4);
    });
  }
  function bakeFloe(p) {
    return outlined(28, 14, function (g) {
      R(g, '#bfe8fb', 3, 5, 22, 7); R(g, '#eafcff', 4, 3, 19, 5); R(g, '#8ed4f0', 5, 10, 18, 2); R(g, '#ffffff', 8, 2, 8, 2);
      PX(g, '#8ed4f0', 7, 6); PX(g, '#8ed4f0', 17, 7); PX(g, '#ffffff', 13, 4);
    });
  }
  function bakeSeaStack(p) {
    return outlined(26, 30, function (g) {
      var c = p.rock;
      R(g, c.d, 6, 8, 14, 21); R(g, c.b, 7, 4, 12, 25); R(g, c.m, 9, 2, 8, 5); R(g, c.h, 11, 2, 4, 2);
      R(g, c.d, 3, 18, 20, 11); R(g, c.b, 4, 19, 18, 8); R(g, c.d, 1, 26, 24, 3);
      line(g, 11, 7, 9, 18, c.d, 1); line(g, 16, 8, 19, 20, c.d, 1); dith(g, c.d, 16, 20, 7, 8, 6); PX(g, p.hazard.foam, 4, 28); PX(g, p.hazard.foam, 21, 28);
    });
  }
  /* ------------------------------------------------------------ edge scenery sprites (perimeter framing per biome family) */
  /* Plenty / Ancient foliage. 3-frame sway strips share one master bounding box; hang items anchor at top. */
  function bakePalmCluster(p, sw) {
    var f = p.frond, rim = mix(f[2], OUT, 0.42);
    return outlined(50, 48, function (g) {
      /* back palm (short, left) then tall front palm; each has a curved articulated trunk and a 3-layer crown */
      var t1 = palmTrunk(g, 13, 45, 18, -2, sw * 0.8, p);
      palmCrown(g, p, rim, t1[0], t1[1], sw * 0.8, [
        [-2.4, 8, 3, 0], [-0.55, 8, 3, 0],
        [-1.95, 11, 5, 1], [-1.05, 10, 5, 1], [0.05, 7, 3, 1],
        [-1.5, 10, 4, 2]
      ], 45);
      var t2 = palmTrunk(g, 33, 45, 30, 1, sw, p);
      palmCrown(g, p, rim, t2[0], t2[1], sw, [
        [-2.55, 12, 4, 0], [-0.35, 10, 3, 0],
        [-2.15, 15, 7, 1], [-0.85, 10, 5, 1], [0.02, 9, 3, 1],
        [-1.72, 16, 7, 2], [-1.2, 13, 4, 2]
      ], 45);
      R(g, p.moss[2], 7, 43, 12, 2); PX(g, p.moss[1], 10, 43); PX(g, p.moss[0], 16, 44);
      R(g, p.moss[2], 27, 43, 13, 2); PX(g, p.moss[1], 31, 43); PX(g, p.moss[0], 37, 44);
      R(g, p.moss[1], 9, 42, 2, 2); R(g, p.moss[1], 30, 42, 2, 2); R(g, p.moss[2], 40, 42, 3, 2);
    });
  }
  function bakeFernClump(p, sw) {
    var f = p.frond, rim = mix(f[2], OUT, 0.42);
    return outlined(32, 18, function (g) {
      dith(g, p.moss[2], 5, 14, 22, 3, 5);
      function tuft(bx, by, sc, ph) {
        var angs = [-2.5, -1.95, -1.45, -0.95, -0.42], q, k;
        for (q = 0; q < angs.length; q++) {
          var a = angs[q] + ph, L = Math.round((q === 2 ? 9 : 7) * sc);
          for (k = 0; k <= L; k++) {
            var u = k / L, fx = Math.round(bx + Math.cos(a) * k * 1.18 + sw * (0.4 + ph * 4) * u * u * 1.5), fy = Math.round(by + Math.sin(a) * k * 0.62 - Math.sin(u * Math.PI) * 2.6);
            R(g, rim, fx, Math.min(16, fy + 1), 2, 1);
            PX(g, k > L * 0.72 ? f[1] : (q & 1 ? f[0] : f[2]), fx, Math.max(1, fy));
            if (k > 1 && k < L - 1 && (k & 1) === 0) { PX(g, f[1], fx + 1, Math.max(1, fy - 1)); PX(g, rim, fx + 2, Math.max(1, fy)); PX(g, f[0], fx - 1, Math.min(16, fy + 1)); }
          }
        }
        R(g, p.moss[2], bx - 2, by, 5, 2); PX(g, p.moss[1], bx, by - 1); PX(g, f[1], bx + 1, by);
      }
      tuft(7, 16, 0.8, 0.04); tuft(23, 16, 0.82, 0.05); tuft(15, 16, 1.0, 0.03);
    });
  }
  function bakeShrub(p) {
    var f = p.frond, rim = mix(f[2], OUT, 0.42);
    return outlined(32, 22, function (g) {
      /* layered leaf lobes with a dark rim between clumps, leaf cuts and blossoms */
      disc(g, 8, 13, 5, rim); disc(g, 16, 11, 6, rim); disc(g, 24, 13, 5, rim); R(g, rim, 3, 12, 26, 8);
      disc(g, 8, 13, 4, f[2]); disc(g, 16, 11, 5, f[2]); disc(g, 24, 13, 4, f[2]); R(g, f[2], 4, 13, 24, 6);
      disc(g, 10, 10, 4, f[0]); disc(g, 16, 8, 5, f[0]); disc(g, 22, 10, 4, f[0]); R(g, f[0], 6, 13, 20, 5);
      disc(g, 11, 8, 2, f[1]); disc(g, 16, 6, 3, f[1]); disc(g, 21, 8, 2, f[1]); R(g, f[1], 9, 11, 5, 2); R(g, f[1], 18, 10, 4, 2);
      line(g, 9, 14, 12, 17, rim, 1); line(g, 15, 12, 16, 16, rim, 1); line(g, 20, 14, 23, 17, rim, 1);
      line(g, 12, 7, 15, 5, f[1], 1); line(g, 18, 6, 21, 5, f[1], 1); PX(g, rim, 6, 17); PX(g, rim, 26, 17);
      PX(g, f[1], 8, 11); PX(g, f[1], 24, 11); PX(g, f[0], 14, 15); PX(g, f[1], 19, 15);
      R(g, '#efe3c6', 8, 8, 2, 2); PX(g, BRASS, 9, 8); PX(g, '#efe3c6', 22, 6); PX(g, BRASS, 23, 6); R(g, BRASS, 15, 10, 2, 1); PX(g, '#fff6d8', 15, 10);
      R(g, p.woodDk, 14, 18, 4, 3); R(g, p.wood, 15, 18, 2, 2);
    });
  }
  function bakeDriftCluster(p) {
    return outlined(40, 18, function (g) {
      R(g, p.woodDk, 2, 9, 20, 4); R(g, p.wood, 3, 9, 18, 2); R(g, p.woodHi, 5, 9, 10, 1); R(g, p.woodDk, 8, 7, 2, 7); R(g, p.woodDk, 16, 8, 2, 6);
      line(g, 21, 10, 26, 6, p.wood, 2); PX(g, p.woodDk, 24, 7);
      R(g, p.woodDk, 28, 7, 9, 8); R(g, p.wood, 29, 8, 7, 6); R(g, p.woodHi, 29, 8, 5, 1); line(g, 29, 8, 35, 13, p.woodDk, 1); line(g, 35, 8, 29, 13, p.woodDk, 1);
      R(g, '#f4e8d0', 5, 14, 5, 2); PX(g, '#d9c8a8', 7, 14); PX(g, '#ffffff', 6, 14);
      R(g, '#efe3c6', 21, 13, 4, 2); PX(g, '#d4a84f', 22, 13); PX(g, '#d9c8a8', 25, 14);
    });
  }
  function bakeMossTrim(p) {
    var c = p.wallFace;
    return outlined(26, 14, function (g) {
      R(g, p.wallFaceDk, 4, 6, 18, 5); R(g, c, 5, 5, 16, 4); R(g, p.wallFaceHi, 6, 5, 9, 1); PX(g, OUT, 10, 8); PX(g, p.wallFaceDk, 16, 7);
      R(g, p.moss[2], 5, 4, 7, 2); R(g, p.moss[0], 6, 3, 5, 2); PX(g, p.moss[1], 7, 3); PX(g, p.moss[1], 10, 4);
      R(g, p.moss[2], 16, 4, 5, 2); PX(g, p.moss[0], 18, 3); PX(g, p.moss[1], 17, 4);
    });
  }
  function bakeVineCurtain(p, sw) {
    var f = p.frond, m = p.moss;
    return outlined(24, 32, function (g) {
      R(g, m[2], 2, 0, 20, 2); R(g, m[0], 4, 0, 12, 1);
      var xs = [4, 8, 12, 16, 20], lens = [16, 28, 12, 25, 15], q, k;
      for (q = 0; q < xs.length; q++) {
        var x0 = xs[q], L = lens[q], bend = (q & 1 ? 1 : -1);
        for (k = 0; k < L; k++) {
          var u = k / L, xx = x0 + Math.round(bend * u * u * 2 + sw * u * 1.6);
          PX(g, k % 5 === 4 ? m[1] : m[2], xx, 2 + k);
          if (k > 1 && k % 4 === (q & 1 ? 1 : 2)) {
            R(g, (k + q) & 1 ? f[0] : f[1], xx - 2, 2 + k, 2, 1); R(g, f[2], xx - 1, 3 + k, 2, 1);
            if (k % 8 === 2) PX(g, f[1], xx + 1, 2 + k);
          }
        }
      }
      dith(g, m[2], 3, 1, 18, 3, 5);
    });
  }
  function bakeIvyDrape(p, fr) {
    var f = p.frond, m = p.moss;
    return outlined(32, 22, function (g) {
      var q, k, s;
      for (q = 0; q < 9; q++) {
        var x = 3 + q * 3, y = 1 + ((q * 3) % 4);
        R(g, q % 2 ? f[0] : m[0], x, y, 4, 3); R(g, f[2], x + 1, y + 2, 2, 2); PX(g, f[1], x + 1, y);
      }
      for (s = 0; s < 5; s++) {
        var sx = 6 + s * 5 + (fr ? 1 : 0), L = 8 + ((s * 5) % 7);
        for (k = 0; k < L; k++) PX(g, k % 3 ? m[2] : m[0], sx, 4 + k);
        PX(g, f[1], sx, 5 + L); PX(g, f[0], sx + (s & 1 ? 1 : -1), 8 + Math.round(L * 0.6));
      }
    });
  }
  function bakeRimDamp(p) {
    var c = cv(28, 8), g = gc(c), hz = p.shallow;
    dith(g, p.floorDk, 2, 4, 24, 3, 4);
    R(g, hz.hi, 4, 3, 8, 1); PX(g, hz.glow, 9, 3); R(g, hz.base, 14, 4, 7, 1); PX(g, hz.hi, 22, 4); PX(g, hz.glow, 5, 4); PX(g, hz.hi, 19, 5); PX(g, hz.hi, 2, 5);
    return c;
  }
  function bakeJamb(p) {
    var c = p.wallFace;
    return outlined(26, 18, function (g) {
      /* two carved jamb blocks: crisp top-edge highlight, chiselled seam, recessed underside shadow */
      R(g, p.wallFaceDk, 3, 7, 10, 9); R(g, c, 4, 6, 8, 8); R(g, p.wallFaceHi, 5, 6, 6, 1); R(g, OUT, 4, 11, 8, 1); R(g, p.wallFaceHi, 5, 12, 5, 1);
      R(g, p.wallFaceDk, 13, 9, 9, 7); R(g, c, 14, 8, 7, 7); R(g, p.wallFaceHi, 15, 8, 5, 1); R(g, OUT, 14, 12, 7, 1); R(g, p.wallFaceHi, 15, 13, 4, 1);
      R(g, OUT, 12, 6, 1, 10);
      R(g, p.moss[2], 4, 5, 8, 2); R(g, p.moss[0], 5, 4, 5, 1); PX(g, p.moss[1], 8, 4);
      R(g, p.moss[2], 14, 7, 7, 2); PX(g, p.moss[1], 15, 7); PX(g, p.moss[0], 19, 7);
      PX(g, p.wallFaceDk, 8, 11); PX(g, p.wallFaceDk, 17, 12);
    });
  }
  /* Devil's Roar edge dressing: charred deadwood with ember tips, basalt crags, glowing fissures, ash ledges, steaming vents.
     Palette is strictly char / basalt / ember (the boar and frost palettes carry no green). */
  function bakeDeadwood(p, gl) {
    var wd = p.woodDk, w = p.wood, wh = p.woodHi;
    return outlined(34, 36, function (g) {
      R(g, wd, 14, 16, 6, 18); R(g, w, 15, 16, 3, 18); R(g, wh, 15, 18, 1, 8); dith(g, wd, 18, 20, 3, 11, 6);
      line(g, 16, 33, 6, 33, wd, 2); line(g, 16, 34, 9, 31, w, 1); line(g, 19, 33, 27, 33, wd, 2); line(g, 18, 34, 24, 31, w, 1);
      line(g, 16, 18, 7, 9, wd, 2); line(g, 16, 17, 7, 9, w, 1); line(g, 17, 16, 12, 5, wd, 2); line(g, 17, 15, 12, 5, w, 1);
      line(g, 19, 16, 26, 8, wd, 2); line(g, 19, 15, 26, 8, w, 1); line(g, 18, 14, 23, 4, wd, 2);
      var e1 = gl ? '#ffd166' : '#ff8a1c', e0 = gl ? '#ff8a1c' : '#c2451a';
      PX(g, e1, 12, 4); PX(g, e0, 11, 5); PX(g, e1, 23, 3); PX(g, e0, 22, 4); PX(g, e1, 26, 7); PX(g, e0, 27, 6);
      PX(g, e0, 7, 8); PX(g, e1, 6, 9); PX(g, e1, 8, 32); PX(g, e0, 26, 32); PX(g, e0, 30, 29); PX(g, e1, 29, 30);
    });
  }
  function bakeCrag(p) {
    var c = p.rock, hz = p.hazard, deep = mix(c.d, OUT, 0.42), lit = mix(c.h, '#ffffff', 0.24), seam = mix(c.d, OUT, 0.5);
    return outlined(28, 34, function (g) {
      /* shattered basalt crag: angular columns, sharp planar facets, strata seams and an ember fissure */
      R(g, deep, 9, 8, 13, 24); R(g, c.b, 10, 6, 11, 25); R(g, c.m, 11, 4, 7, 8); R(g, c.h, 13, 3, 4, 3); PX(g, lit, 14, 3);
      R(g, deep, 3, 18, 22, 14); R(g, c.b, 4, 20, 16, 11); R(g, c.m, 6, 19, 9, 6); R(g, c.d, 19, 21, 5, 10);
      R(g, deep, 1, 29, 26, 4); R(g, c.b, 3, 30, 18, 2);
      line(g, 12, 6, 9, 19, seam, 1); line(g, 12, 6, 14, 16, c.m, 1); line(g, 16, 6, 21, 17, seam, 1); line(g, 14, 16, 13, 30, seam, 1);
      line(g, 6, 24, 12, 21, deep, 1); line(g, 16, 22, 21, 24, deep, 1); line(g, 9, 28, 15, 26, c.h, 1); line(g, 18, 27, 24, 29, deep, 1);
      R(g, deep, 5, 11, 3, 3); PX(g, c.b, 6, 11); R(g, deep, 21, 10, 3, 4); PX(g, c.m, 21, 11);
      line(g, 8, 25, 12, 23, '#c2451a', 1); line(g, 12, 23, 17, 26, '#ff8a1c', 1); PX(g, '#ffd166', 12, 23); PX(g, hz.hi, 20, 27);
      PX(g, '#3a2a24', 7, 14); PX(g, '#3a2a24', 19, 20); PX(g, c.h, 17, 9); PX(g, c.h, 7, 22);
    });
  }
  function bakeFissure(p, gl) {
    var hz = p.hazard, c = cv(34, 10), g = gc(c);
    line(g, 3, 5, 10, 3 + gl, '#3a1208', 3); line(g, 10, 3 + gl, 19, 6 - gl, '#3a1208', 3); line(g, 19, 6 - gl, 31, 4, '#3a1208', 2);
    line(g, 3, 5, 10, 3 + gl, '#c2451a', 1); line(g, 10, 3 + gl, 19, 6 - gl, gl ? '#ffd166' : '#ff8a1c', 1); line(g, 19, 6 - gl, 31, 4, '#c2451a', 1);
    PX(g, '#ffe066', 12, 4); PX(g, '#ff8a1c', 21, 5 - gl); PX(g, hz.glow, 27, 4); PX(g, '#3a1208', 7, 8); PX(g, '#3a1208', 24, 2);
    return c;
  }
  function bakeAshLedge(p) {
    return outlined(34, 14, function (g) {
      R(g, '#4a403c', 3, 7, 28, 4); R(g, '#6a5c54', 6, 5, 22, 4); R(g, '#8a7a70', 10, 4, 12, 2); R(g, '#3a302c', 5, 10, 24, 2);
      dith(g, '#241e1c', 19, 7, 11, 4, 6); PX(g, '#2a2220', 13, 6); PX(g, '#2a2220', 24, 5);
      PX(g, '#c2451a', 7, 8); PX(g, '#ff8a1c', 8, 8); PX(g, '#5a4a44', 28, 6);
    });
  }
  function bakeEdgeVent(p) {
    var hz = p.hazard, c = p.rock;
    return outlined(24, 14, function (g) {
      R(g, c.d, 3, 6, 18, 5); R(g, c.b, 5, 4, 14, 4); R(g, c.m, 8, 4, 6, 1);
      R(g, '#241c1a', 6, 8, 12, 3); R(g, hz.base, 7, 9, 10, 1); R(g, hz.hi, 9, 9, 4, 1); PX(g, hz.glow, 11, 9);
      PX(g, hz.hi, 4, 5); PX(g, hz.base, 19, 6); PX(g, '#3a302c', 8, 6);
    });
  }
  /* Frozen Frontier edge dressing: frost-rimed pine clusters, icicle curtains, snow-packed shelves, drift-ice rims, faceted crags. */
  function bakePineCluster(p, gl) {
    var c = p.pine || p.frond, sn = p.snow || '#dff2fb';
    return outlined(44, 44, function (g) {
      function tree(bx, by, h, w0) {
        R(g, p.woodDk, bx - 2, by - 5, 4, 6); R(g, p.wood, bx - 1, by - 5, 2, 6);
        var tiers = 4, i;
        for (i = 0; i < tiers; i++) {
          var y = by - 6 - i * Math.round(h / 5.4), w = Math.round(w0 * (1 - i / (tiers + 0.5)));
          R(g, c[2], bx - w, y - 5, w * 2, 6); R(g, c[0], bx - w + 1, y - 5, w * 2 - 2, 5); R(g, c[1], bx - Math.round(w * 0.55), y - 4, Math.round(w * 0.6), 2);
          R(g, sn, bx - w + 1, y - 6, w * 2 - 3, 2); PX(g, '#ffffff', bx - (i & 1 ? 1 : 2), y - 6);
          PX(g, c[2], bx - w, y); PX(g, c[2], bx + w - 1, y);
        }
        R(g, c[1], bx - 2, by - h, 4, 4); R(g, sn, bx - 2, by - h - 1, 5, 2);
        PX(g, '#e6fbff', bx - w0 + 2, by - h - 2);
        if (gl) PX(g, '#ffffff', bx + 3, by - h + 2);
      }
      tree(15, 41, 20, 9);
      tree(30, 41, 30, 12);
      R(g, sn, 6, 40, 32, 2); PX(g, '#bfe0f0', 10, 42); PX(g, '#ffffff', 21, 40); PX(g, '#ffffff', 32, 41);
    });
  }
  function bakeIcicleCurtain(p, gl) {
    var ice = p.ice || ['#3f7fa6', '#8ed4f0', '#e6fbff'], c = p.rock;
    return outlined(30, 26, function (g) {
      R(g, c.d, 2, 2, 26, 4); R(g, c.b, 3, 2, 24, 2); R(g, p.snow || '#f2faff', 3, 1, 22, 2);
      var xs = [4, 8, 12, 16, 20, 24], lens = [13, 21, 11, 22, 14, 10], q, k;
      for (q = 0; q < xs.length; q++) {
        var x0 = xs[q], L = lens[q];
        for (k = 0; k < L; k++) {
          var w = k < L * 0.45 ? 3 : (k < L * 0.78 ? 2 : 1);
          R(g, ice[2], x0 - (w >> 1), 5 + k, w, 1);
          PX(g, ice[1], x0 - (w >> 1), 5 + k);
          if (k > 2 && k % 5 === 0) PX(g, '#ffffff', x0, 5 + k);
        }
        if (gl) PX(g, '#ffffff', x0 + 1, 6 + ((q * 3) % L));
      }
    });
  }
  function bakeSnowShelf(p) {
    var c = p.rock;
    return outlined(34, 15, function (g) {
      R(g, c.d, 3, 8, 29, 4); R(g, c.b, 5, 6, 25, 4); R(g, '#bfe0f0', 4, 4, 27, 4); R(g, '#ffffff', 7, 3, 19, 3); R(g, '#e6fbff', 8, 2, 11, 2);
      dith(g, '#bfe0f0', 21, 7, 9, 3, 5); PX(g, '#ffffff', 12, 3); PX(g, c.b, 9, 9); PX(g, c.b, 22, 9);
    });
  }
  function bakeDriftIce(p, fr) {
    return outlined(34, 14, function (g) {
      R(g, '#8ed4f0', 3, 6, 27, 5); R(g, '#bfe8fb', 4, 4, 24, 5); R(g, '#eafcff', 6, 3, 16, 3); R(g, '#ffffff', 9, 2, 9, 2);
      R(g, '#3f7fa6', 5, 10, 23, 1); PX(g, '#8ed4f0', 8, 7); PX(g, '#8ed4f0', 19, 6); PX(g, '#ffffff', 12 + fr, 2); PX(g, '#bfe8fb', 25, 5);
      R(g, '#bfe8fb', 28, 7, 4, 3); PX(g, '#eafcff', 29, 6);
    });
  }
  function bakeFrostCrag(p) {
    var c = p.rock, deep = mix(c.d, OUT, 0.4), seam = mix(c.d, OUT, 0.5);
    return outlined(28, 32, function (g) {
      /* faceted frost crag with a wind-packed snow cap and sharp ice seams */
      R(g, deep, 7, 8, 15, 22); R(g, c.b, 8, 5, 13, 25); R(g, c.m, 10, 3, 8, 6); R(g, c.h, 12, 3, 4, 2);
      R(g, deep, 2, 17, 24, 13); R(g, c.b, 4, 18, 19, 10); R(g, c.m, 6, 18, 8, 5); R(g, c.d, 21, 20, 4, 9);
      R(g, deep, 1, 28, 26, 3); R(g, c.b, 3, 29, 17, 2);
      line(g, 12, 8, 10, 17, seam, 1); line(g, 17, 8, 21, 17, seam, 1); line(g, 14, 18, 13, 29, seam, 1); line(g, 7, 23, 12, 21, deep, 1); line(g, 17, 22, 23, 25, deep, 1);
      R(g, '#eafcff', 9, 4, 12, 3); R(g, '#ffffff', 11, 3, 7, 2); R(g, '#bfe8fb', 5, 17, 9, 2); PX(g, '#ffffff', 15, 5); PX(g, '#8ed4f0', 21, 21);
      PX(g, c.h, 7, 20); PX(g, c.h, 19, 12); PX(g, seam, 20, 9); PX(g, '#8ed4f0', 8, 24);
    });
  }
  function bakeEdgeSprites(p) {
    return {
      palmCluster: [bakePalmCluster(p, -1), bakePalmCluster(p, 0), bakePalmCluster(p, 1)],
      fernClump: [bakeFernClump(p, -1), bakeFernClump(p, 0), bakeFernClump(p, 1)],
      shrub: [bakeShrub(p)], driftCluster: [bakeDriftCluster(p)], mossTrim: [bakeMossTrim(p)],
      vineCurtain: [bakeVineCurtain(p, -1), bakeVineCurtain(p, 0), bakeVineCurtain(p, 1)],
      ivyDrape: [bakeIvyDrape(p, 0), bakeIvyDrape(p, 1)], rimDamp: [bakeRimDamp(p)], jamb: [bakeJamb(p)],
      deadwood: [bakeDeadwood(p, 0), bakeDeadwood(p, 1)], crag: [bakeCrag(p)],
      fissure: [bakeFissure(p, 0), bakeFissure(p, 1)], ashLedge: [bakeAshLedge(p)], edgeVent: [bakeEdgeVent(p)],
      pineCluster: [bakePineCluster(p, 0), bakePineCluster(p, 1)], icicleCurtain: [bakeIcicleCurtain(p, 0), bakeIcicleCurtain(p, 1)],
      snowShelf: [bakeSnowShelf(p)], driftIce: [bakeDriftIce(p, 0), bakeDriftIce(p, 1)], frostCrag: [bakeFrostCrag(p)]
    };
  }
  /* Flat ground decals are baked into the room background. */
  function bakeDecal(type, p, v) {
    var c = cv(16, 16), g = gc(c);
    if (type === 'pebbles') { R(g, p.floorDk, 3, 6, 3, 2); R(g, p.floorHi, 3, 6, 2, 1); R(g, p.floorDk, 9, 10, 2, 2); PX(g, p.decal, 11, 5); PX(g, p.floorDk, 6, 12); }
    else if (type === 'shell') { R(g, '#f4e8d0', 5, 6, 5, 4); R(g, '#d9c8a8', 7, 6, 2, 4); PX(g, '#ffffff', 6, 6); PX(g, p.floorDk, 10, 10); }
    else if (type === 'crack') { line(g, 2, 4, 7, 8, OUT, 1); line(g, 7, 8, 6, 12, OUT, 1); line(g, 7, 8, 12, 7, OUT, 1); PX(g, p.floorHi, 8, 9); }
    else if (type === 'puddle') { dithDiscA(g, p.shallow.base, 8, 8, 6, 9); dithDiscA(g, p.shallow.hi, 7, 7, 4, 5); PX(g, p.shallow.glow, 6, 6); PX(g, p.shallow.glow, 9, 6); }
    else if (type === 'moss') { dith(g, p.moss[0], 2, 3, 11, 9, 5); PX(g, p.moss[1], 4, 5); PX(g, p.moss[1], 8, 8); PX(g, p.moss[2], 6, 10); PX(g, p.moss[1], 11, 4); }
    else if (type === 'bones') { R(g, '#efe6cc', 3, 7, 9, 2); PX(g, '#c8bca0', 11, 7); R(g, '#efe6cc', 4, 5, 2, 6); PX(g, '#c8bca0', 4, 5); PX(g, '#c8bca0', 5, 10); PX(g, '#8a7a5a', 8, 10); }
    else if (type === 'splinters') { R(g, p.woodDk, 3, 6, 4, 1); R(g, p.wood, 4, 7, 4, 1); R(g, p.woodDk, 9, 10, 3, 1); PX(g, p.woodHi, 10, 9); PX(g, p.woodDk, 6, 12); }
    else if (type === 'ember') { dithDiscA(g, '#3a1208', 8, 8, 6, 6); PX(g, '#c2451a', 6, 7); PX(g, '#ff8a1c', 7, 7); PX(g, '#ffe066', 8, 8); PX(g, '#c2451a', 10, 9); }
    else if (type === 'snowpile') { dithDiscA(g, '#ffffff', 8, 8, 6, 8); dith(g, '#dff2fb', 3, 8, 11, 4, 6); PX(g, '#ffffff', 6, 5); PX(g, '#bfe0f0', 10, 11); }
    else if (type === 'icecrack') { line(g, 3, 3, 8, 7, p.shallow.base, 1); line(g, 8, 7, 13, 6, p.shallow.base, 1); line(g, 8, 7, 7, 12, p.shallow.hi, 1); PX(g, '#ffffff', 9, 5); }
    else if (type === 'ash') { dithDiscA(g, '#211a18', 8, 8, 6, 6); PX(g, '#5a4a44', 6, 6); PX(g, '#c2451a', 9, 9); PX(g, '#5a4a44', 10, 6); }
    else if (type === 'seaweed') { line(g, 3, 9, 6, 5, p.frond[0], 2); line(g, 7, 11, 9, 6, p.frond[2], 2); PX(g, p.frond[1], 5, 6); PX(g, p.frond[1], 9, 8); }
    return c;
  }

  var TILE_CACHE = {};
  function tiles() {
    var key = S.biome || 'ancient';
    if (!TILE_CACHE[key]) {
      var p = BIOMES[key] || BIOMES.ancient, T = {
        cap: [bakeCap(p, 0), bakeCap(p, 1), bakeCap(p, 2)],
        tableUp: bakeTable(p, true), tableDn: bakeTable(p, false), barrUp: bakeBarricade(p, true), barrDn: bakeBarricade(p, false),
        face: [bakeFace(p, 0), bakeFace(p, 1), bakeFace(p, 2)], side: bakeSide(p),
        hazard: [bakeHazard(p, 0), bakeHazard(p, 1), bakeHazard(p, 2)],
        shallow: [bakeShallow(p, 0), bakeShallow(p, 1)], bridge: bakeBridge(p),
        grateV: bakeGrate(false), grateH: bakeGrate(true), brazier: [bakeBrazier(p, 0), bakeBrazier(p, 1)],
        crate: bakeCrate(p), barrel: bakeBarrel(p), keg: bakeKeg(p), ruin: bakeRuinPillar(p),
        palm: [bakePalm(p, -1), bakePalm(p, 0), bakePalm(p, 1)], fern: [bakeFern(p, -1), bakeFern(p, 0), bakeFern(p, 1)], drift: bakeDrift(p), ribs: bakeRibs(p), piling: bakePiling(p),
        bollard: bakeBollard(p), net: bakeNet(p), stalag: bakeStalag(p), rock: bakeRock(p), cart: bakeCart(p),
        pine: bakePine(p), iceshard: bakeIceShard(p), crystal: bakeCrystal(p), vent: [bakeVent(p, 0), bakeVent(p, 1)],
        plank: bakeSmugglerPlank(p), snowpile: bakeSnowPile(p), floe: bakeFloe(p), seastack: bakeSeaStack(p), edge: bakeEdgeSprites(p),
        decals: {}
      };
      ['pebbles', 'shell', 'crack', 'puddle', 'moss', 'bones', 'splinters', 'ember', 'snowpile', 'icecrack', 'ash', 'seaweed'].forEach(function (d) {
        T.decals[d] = [bakeDecal(d, p, 0), bakeDecal(d, p, 1)];
      });
      TILE_CACHE[key] = T;
    }
    return TILE_CACHE[key];
  }
  function propSprite(type) {
    var T = tiles();
    return type === 'crate' ? T.crate : type === 'barrel' ? T.barrel : T.keg;
  }
  function coverSprite(T, p) {
    if (p.type === 'table') return p.upright ? T.tableUp : T.tableDn;
    return p.upright ? T.barrUp : T.barrDn;
  }
  /* ------------------------------------------------------------ character sprites (baked with 1 px outlines) */
  var ART = {};
  function heroSpr() {
    if (ART.hero) return ART.hero;
    ART.hero = outlined(16, 21, function (g) {
      R(g, '#2b2118', 3, 16, 5, 4); R(g, '#2b2118', 8, 16, 5, 4); PX(g, '#5a4632', 4, 16); PX(g, '#5a4632', 9, 16);
      R(g, '#5a1f1a', 3, 9, 10, 8); R(g, '#8a2c24', 4, 9, 8, 5); R(g, '#c2351a', 4, 9, 8, 1);
      R(g, BRASS, 7, 10, 1, 1); R(g, BRASS, 7, 12, 1, 1);
      R(g, '#3a1410', 3, 15, 10, 2); R(g, '#2b2118', 3, 12, 10, 1); PX(g, BRASS, 8, 12);
      R(g, '#6b231d', 1, 10, 3, 5); R(g, '#8a2c24', 11, 10, 3, 5);
      R(g, '#d8a878', 5, 4, 7, 6); R(g, '#f0c898', 6, 4, 5, 2); R(g, '#2b2118', 9, 7, 2, 1); PX(g, '#fff6d8', 10, 7);
      R(g, '#7a4a2a', 4, 8, 8, 2);
      R(g, '#2b2118', 2, 3, 13, 3); R(g, '#4a3a2a', 4, 1, 8, 3); R(g, BRASS, 5, 3, 7, 1); PX(g, '#c1121f', 5, 1); PX(g, '#c1121f', 4, 2);
      R(g, '#a0a8b0', 11, 13, 3, 2); R(g, BRASS, 10, 13, 1, 3); PX(g, '#fff6d8', 13, 12);
    });
    ART.roll = outlined(14, 12, function (g) {
      R(g, '#8a2c24', 1, 2, 11, 8); R(g, '#c2351a', 2, 2, 9, 2); R(g, '#5a1f1a', 2, 7, 9, 2);
      R(g, '#2b2118', 3, 1, 7, 2); PX(g, BRASS, 5, 4); PX(g, '#f0c898', 9, 5); R(g, BRASS, 1, 5, 2, 1);
    });
    ART.chest = outlined(22, 18, function (g) {
      R(g, '#4a3020', 1, 3, 20, 13); R(g, '#8a5a30', 2, 3, 18, 12); R(g, '#c8935a', 2, 3, 18, 2); R(g, '#4a3020', 2, 8, 18, 1);
      R(g, '#8a5a30', 2, 9, 18, 6); R(g, '#a0a8b0', 4, 3, 2, 12); R(g, '#a0a8b0', 16, 3, 2, 12);
      R(g, OUT, 10, 7, 3, 4); R(g, BRASS, 10, 8, 3, 2); PX(g, BRASS_L, 11, 8);
    });
    ART.chestOpen = outlined(22, 18, function (g) {
      R(g, '#141824', 1, 1, 20, 3); R(g, '#f9c74f', 6, 1, 10, 2); R(g, '#3b2a1c', 1, 4, 20, 4);
      R(g, '#6b4a2e', 2, 7, 18, 9); R(g, '#8a6a3a', 2, 7, 18, 1); PX(g, BRASS, 5, 10); PX(g, BRASS, 16, 10); R(g, '#a0a8b0', 4, 8, 2, 8); R(g, '#a0a8b0', 16, 8, 2, 8);
    });
    return ART.hero;
  }
  /* 1-frame white/ink hit-flash derived from a baked enemy sprite: ink lines stay ink, every lit plane turns bone white. */
  function hitFlashSprite(src) {
    var c = cv(src.width, src.height), g = gc(c);
    g.drawImage(src, 0, 0);
    var img = g.getImageData(0, 0, c.width, c.height), d = img.data, i, r, gg, b;
    for (i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      r = d[i]; gg = d[i + 1]; b = d[i + 2];
      if (r < 46 && gg < 42 && b < 40) { d[i] = 20; d[i + 1] = 16; d[i + 2] = 13; }
      else { d[i] = 255; d[i + 1] = 246; d[i + 2] = 224; }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function enemySpr(kind, variant, wind, flash) {
    var key = kind + '|' + variant + '|' + (wind ? 1 : 0);
    if (!ART[key]) {
      var big = kind === 'captain', w = big ? 24 : 18, h = big ? 28 : 22;
      ART[key] = outlined(w, h, function (g) {
        var cx = Math.floor(w / 2);
        var B = { d: '#7d7665', b: '#cfc6ab', m: '#efe7d0', h: '#fffbe8' };
        var acc = variant === 'gilded' ? { d: '#8a641a', b: '#d9a032', m: '#ffd166', h: '#fff6d8', rim: '#3a2a10' }
          : variant === 'shadow' ? { d: '#2a1738', b: '#5a3478', m: '#8a5ab0', h: '#d8bcff', rim: '#140b1c' }
            : { d: '#3a2517', b: '#6a4426', m: '#94663a', h: '#c8965a', rim: '#1c130c' };
        var eye = variant === 'shadow' ? '#d4b0ff' : variant === 'gilded' ? '#ffd166' : '#ff7a3a';
        var headTop = big ? 4 : 2, headW = big ? 10 : 8, headH = big ? 8 : 6;
        var torTop = big ? 12 : 8, torH = big ? 11 : 8, tw = big ? 6 : 5;
        var legTop = big ? 22 : 15, legH = big ? 3 : 4, bootTop = big ? 24 : 18;
        var hx = cx - Math.floor(headW / 2), hy = Math.max(1, headTop + (wind ? 1 : 0));
        /* shadow variant: cloak behind the body widens the silhouette */
        if (variant === 'shadow') {
          R(g, acc.rim, cx - tw - 2, torTop, 4, torH + 2); R(g, acc.d, cx - tw - 1, torTop + 1, 3, torH + 1);
          R(g, acc.rim, cx + tw - 1, torTop + 1, 3, torH + 1); PX(g, acc.b, cx - tw - 2, torTop + torH + 1); PX(g, acc.b, cx + tw + 1, torTop + torH + 1);
        }
        /* runner: powder keg strapped on the back, fuse lit */
        if (kind === 'runner') {
          var kx0 = cx - tw - (big ? 4 : 3), kw = big ? 5 : 4, ky0 = torTop;
          R(g, OUT, kx0, ky0, kw, torH + 2);
          R(g, '#7a1f1a', kx0 + 1, ky0 + 1, kw - 2, torH);
          R(g, '#c2351a', kx0 + 1, ky0 + 2, kw - 3, torH - 3); R(g, '#e2443a', kx0 + 2, ky0 + 2, 1, torH - 5);
          R(g, BRASS, kx0 + 1, ky0 + 3, kw - 2, 1); R(g, BRASS, kx0 + 1, ky0 + torH - 2, kw - 2, 1); PX(g, BRASS_L, kx0 + 1, ky0 + 3);
          R(g, '#d9c18a', kx0 + 1, ky0 - 3, 2, 4); PX(g, '#ffd166', kx0 + 1, ky0 - 4); PX(g, '#ff8a1c', kx0 + (wind ? 2 : 0), ky0 - 5);
        }
        /* legs: bone shanks with dark boots */
        R(g, acc.d, cx - (big ? 5 : 4), legTop, big ? 4 : 3, legH + 1); R(g, B.b, cx - (big ? 4 : 3), legTop, 2, legH); PX(g, B.h, cx - (big ? 4 : 3), legTop);
        R(g, OUT, cx - (big ? 5 : 4), bootTop + 1, big ? 5 : 4, 2); R(g, acc.b, cx - (big ? 4 : 3), bootTop + 1, big ? 4 : 3, 1);
        R(g, acc.d, cx + (big ? 1 : 0), legTop, big ? 4 : 3, legH + 1); R(g, B.b, cx + (big ? 2 : 1), legTop, 2, legH); PX(g, B.h, cx + (big ? 2 : 1), legTop);
        R(g, OUT, cx + (big ? 1 : 0), bootTop + 1, big ? 5 : 4, 2); R(g, acc.b, cx + (big ? 2 : 1), bootTop + 1, big ? 4 : 3, 1);
        /* torso: ink-packed coat silhouette, pale rib panel, belt + brass buckle */
        R(g, OUT, cx - tw - 1, torTop, tw * 2 + 2, torH + 1);
        R(g, acc.d, cx - tw, torTop + 1, tw * 2, torH);
        R(g, acc.b, cx - tw + 1, torTop + 1, tw * 2 - 2, torH - 2);
        R(g, acc.m, cx - tw + 1, torTop + 1, tw - 1, 2); R(g, acc.h, cx - tw + 2, torTop + 1, 2, 1);
        R(g, B.d, cx - tw + 2, torTop + 3, tw * 2 - 4, torH - 5);
        R(g, B.b, cx - tw + 3, torTop + 3, tw * 2 - 6, torH - 6);
        for (var rr = 0; rr < (big ? 3 : 2); rr++) { R(g, B.m, cx - tw + 3, torTop + 4 + rr * 2, tw * 2 - 6, 1); PX(g, OUT, cx - tw + 4, torTop + 4 + rr * 2); }
        R(g, OUT, cx - tw - 1, torTop + torH - 2, tw * 2 + 2, 3); R(g, acc.d, cx - tw, torTop + torH - 2, tw * 2, 1); R(g, BRASS, cx - 1, torTop + torH - 2, 2, 2); PX(g, BRASS_L, cx, torTop + torH - 2);
        if (variant === 'gilded') { R(g, acc.m, cx - tw - 1, torTop + 1, 3, 3); R(g, acc.m, cx + tw - 2, torTop + 1, 3, 3); PX(g, acc.h, cx - tw, torTop + 1); PX(g, acc.h, cx + tw - 1, torTop + 1); PX(g, BRASS_L, cx - tw + 3, torTop + 2); }
        /* left arm / buckler shield */
        if (kind === 'grunt') {
          disc(g, cx - tw - 1, torTop + 6, big ? 4 : 3, OUT); disc(g, cx - tw - 1, torTop + 6, big ? 3 : 2, acc.b); PX(g, acc.m, cx - tw - 2, torTop + 5); PX(g, BRASS, cx - tw - 1, torTop + 6);
        } else {
          R(g, OUT, cx - tw - 3, torTop + 2, 4, big ? 6 : 5); R(g, B.b, cx - tw - 2, torTop + 3, 2, big ? 4 : 3); PX(g, B.h, cx - tw - 2, torTop + 3);
        }
        /* head: skull with glowing eye sockets, role headgear */
        R(g, OUT, hx - 1, hy, headW + 2, headH + 1);
        R(g, B.d, hx, hy + 1, headW, headH - 1); R(g, B.b, hx + 1, hy + 1, headW - 2, headH - 2); R(g, B.m, hx + 1, hy + 1, headW - 4, 2);
        var ey = hy + Math.floor(headH / 2) - 1;
        R(g, OUT, hx + 1, ey, headW - 2, 2);
        PX(g, eye, hx + 2, ey); PX(g, eye, hx + headW - 3, ey); PX(g, '#fff6d8', hx + 2, ey); PX(g, eye, hx + 2, ey + 1); PX(g, eye, hx + headW - 3, ey + 1);
        R(g, OUT, hx + 2, hy + headH - 2, headW - 4, 1); PX(g, B.m, hx + 2, hy + headH - 2); PX(g, B.m, hx + headW - 3, hy + headH - 2);
        if (kind === 'marksman') {
          R(g, OUT, hx - (big ? 3 : 2), hy - 1, headW + (big ? 6 : 4), 3);
          R(g, acc.d, hx - (big ? 2 : 1), hy, headW + (big ? 4 : 2), 1); R(g, acc.b, hx + 1, hy - 1, headW - 2, 2); R(g, acc.m, hx + 2, hy - 1, headW - 5, 1);
          PX(g, BRASS_L, hx + 2, hy - 2); PX(g, acc.h, hx + 3, hy - 2); PX(g, BRASS, hx + headW - 3, hy);
        } else if (kind === 'runner') {
          R(g, OUT, hx - 1, hy - 1, headW + 2, 3); R(g, '#8a2c24', hx, hy, headW, 2); R(g, '#c2351a', hx + 1, hy, headW - 3, 1);
          R(g, OUT, hx - 4, hy + 1, 4, 2); R(g, '#8a2c24', hx - 3, hy + 1, 3, 1); PX(g, '#c2351a', hx - 4, hy + 2);
        } else if (kind === 'captain') {
          R(g, OUT, hx - 3, hy - 1, headW + 6, 3); R(g, OUT, hx - 1, hy - 3, headW + 2, 3);
          R(g, acc.d, hx - 2, hy, headW + 4, 1); R(g, acc.b, hx, hy - 2, headW, 2); R(g, acc.m, hx + 2, hy - 2, headW - 4, 1);
          PX(g, BRASS, hx - 1, hy); PX(g, BRASS_L, hx + headW - 2, hy); R(g, '#c1121f', hx + headW + 1, hy - 3, 2, 4); PX(g, '#ffd166', hx + headW + 2, hy - 3);
        } else {
          R(g, OUT, hx - 1, hy - 1, headW + 2, 3); R(g, acc.d, hx, hy - 1, headW, 2); R(g, acc.b, hx + 1, hy - 1, headW - 2, 1); PX(g, acc.h, hx + 2, hy - 1); PX(g, BRASS, hx + headW - 2, hy);
        }
        /* right arm + readable role weapon */
        if (kind === 'marksman') {
          R(g, B.b, cx + tw - 2, torTop + 3, 2, 4); R(g, OUT, cx - tw + 1, torTop + 4, tw + 4, 4);
          R(g, '#4a3018', cx - tw + 2, torTop + 5, tw - 1, 2); R(g, '#8a5a30', cx - tw + 3, torTop + 5, tw - 3, 1);
          R(g, '#9aa7b2', cx + 1, torTop + 5, tw + 1, 2); R(g, '#e6eef2', cx + 2, torTop + 5, tw - 1, 1);
          R(g, OUT, cx, torTop + 2, big ? 7 : 6, 3); R(g, BRASS, cx + 1, torTop + 3, big ? 5 : 4, 1); PX(g, '#bfe8fb', cx + 2, torTop + 3); PX(g, BRASS_L, cx + (big ? 5 : 4), torTop + 3);
          R(g, OUT, cx + tw + 1, torTop + 4, 2, 4); R(g, BRASS, cx + tw + 1, torTop + 5, 1, 2);
          R(g, B.m, cx + tw - 1, torTop + 6, 2, 2);
        } else if (kind === 'runner') {
          R(g, OUT, cx + tw - 2, torTop + 3, 6, 5); R(g, B.b, cx + tw - 1, torTop + 4, 4, 2); PX(g, B.h, cx + tw, torTop + 4);
          R(g, '#d9c18a', cx + tw + 2, torTop + 2, 2, 3); PX(g, '#ffd166', cx + tw + 2, torTop + 1); PX(g, '#ff8a1c', cx + tw + (wind ? 3 : 1), torTop);
          PX(g, '#fff6d8', cx + tw + 2, torTop + 2);
        } else if (kind === 'captain') {
          R(g, B.b, cx + tw - 2, torTop + 4, 2, 5); R(g, OUT, cx - tw + 1, torTop + 5, tw + 5, 5);
          R(g, '#4a3018', cx - tw + 2, torTop + 7, tw - 1, 2); R(g, '#8a5a30', cx - tw + 3, torTop + 7, tw - 3, 1);
          R(g, '#9aa7b2', cx + 1, torTop + 7, tw + 1, 2); R(g, '#e6eef2', cx + 2, torTop + 7, tw - 1, 1);
          R(g, OUT, cx + tw, torTop + 4, 5, 6); R(g, BRASS, cx + tw + 1, torTop + 5, 3, 4); R(g, BRASS_L, cx + tw + 1, torTop + 5, 3, 1); PX(g, OUT, cx + tw + 2, torTop + 7); PX(g, '#3a2a10', cx + tw + 2, torTop + 8);
          R(g, B.m, cx + tw - 1, torTop + 9, 2, 2);
        } else {
          R(g, B.b, cx + tw - 2, torTop + 3, 3, 4); R(g, OUT, cx + tw, torTop + 3, 2, 4); PX(g, B.m, cx + tw + 1, torTop + 4);
          line(g, cx + tw + 1, torTop + 2, cx + tw + 2, torTop - 3, OUT, 2); line(g, cx + tw + 1, torTop + 2, cx + tw + 2, torTop - 3, '#d9e4e8', 1);
          PX(g, BRASS, cx + tw, torTop + 2); PX(g, BRASS_L, cx + tw + 1, torTop + 2); PX(g, '#fff6d8', cx + tw + 2, torTop - 4);
        }
        if (wind) {
          PX(g, '#ffd166', cx - tw - 3, torTop + 2); PX(g, '#ff8a1c', cx - tw - 4, torTop + 4); PX(g, '#fff6d8', cx - tw - 2, torTop + 5);
          PX(g, '#ffd166', cx + tw + 3, torTop - 4); PX(g, '#ff8a1c', cx + tw + 4, torTop - 2);
        }
      });
    }
    if (flash) {
      if (!ART[key + '|F']) ART[key + '|F'] = hitFlashSprite(ART[key]);
      return ART[key + '|F'];
    }
    return ART[key];
  }

  /* ------------------------------------------------------------ expedition config (3 pilot islands + any island via World) */
  var QUEST_TITLE = { dig: 'X-MARKS-THE-SPOT', bounty: 'BOUNTY CAPTAIN', riddle: 'BRASS CIPHER', trail: 'ANCIENT CACHE' };
  var PILOTS = {
    chicken: { islandId: 'chicken', islandName: 'CHICKEN ISLE', tier: 1, biome: 'plenty', quest: 'dig', questName: 'X-MARKS-THE-SPOT', seed: 'i16-chicken-isle', sub: 'SMALL CAY - 1-2 ROOMS' },
    snake: { islandId: 'snake', islandName: 'SNAKE ISLAND', tier: 2, biome: 'ancient', quest: 'riddle', questName: 'BRASS CIPHER', seed: 'k16-snake-island', sub: 'MEDIUM ISLAND - 4-6 ROOMS' },
    thieves: { islandId: 'thieves', islandName: "THIEVES' HAVEN", tier: 3, biome: 'ancient', quest: 'bounty', questName: 'CAPTAIN DUEL', seed: 'l20-thieves-haven', sub: 'LARGE STRONGHOLD - 8-10 ROOMS' }
  };
  function biomeForRegion(r) { return r === 'shore' ? 'plenty' : r === 'roar' ? 'roar' : r === 'frost' ? 'frost' : 'ancient'; }
  function islandConfig(islandId, opts) {
    opts = opts || {};
    var base = PILOTS[islandId] ? { islandId: PILOTS[islandId].islandId, islandName: PILOTS[islandId].islandName, tier: PILOTS[islandId].tier, biome: PILOTS[islandId].biome, quest: PILOTS[islandId].quest, questName: PILOTS[islandId].questName, seed: PILOTS[islandId].seed, sub: PILOTS[islandId].sub } : null;
    if (!base) {
      var isl = (window.World && World.islandById) ? World.islandById(islandId) : null;
      if (isl) {
        var tier = (isl.kind === 'small' || isl.kind === 'seaport') ? 1 : (isl.kind === 'outpost' || isl.kind === 'fort') ? 2 : 3;
        var names = ['dig', 'riddle', 'bounty', 'trail'];
        var quest = names[hashStr(String(islandId)) % 4];
        base = { islandId: islandId, islandName: isl.name, tier: tier, biome: biomeForRegion(isl.region), quest: quest, questName: QUEST_TITLE[quest], seed: islandId + '-expedition' };
      }
    }
    if (!base && (opts.islandId || opts.islandName || opts.tier || opts.biome)) {
      base = { islandId: opts.islandId || 'uncharted', islandName: opts.islandName || 'UNCHARTED ISLE', tier: 2, biome: 'ancient', quest: 'dig', questName: QUEST_TITLE.dig, seed: (opts.islandId || 'uncharted') + '-expedition' };
    }
    if (!base) return null;
    if (opts.tier) base.tier = clamp(opts.tier | 0, 1, 3);
    if (opts.biome && BIOMES[opts.biome]) base.biome = opts.biome;
    if (opts.quest && QUEST_TITLE[opts.quest]) { base.quest = opts.quest; base.questName = opts.questName || QUEST_TITLE[opts.quest]; }
    if (opts.questName) base.questName = opts.questName;
    if (opts.islandName) base.islandName = opts.islandName;
    if (opts.seed) base.seed = opts.seed;
    if (opts.scenic && ARCH[opts.scenic]) base.scenic = opts.scenic;
    base.sub = opts.sub || base.sub || ('TIER ' + base.tier + ' - ' + (base.tier === 1 ? '1-2' : base.tier === 2 ? '4-6' : '8-10') + ' ROOMS');
    base.blurb = 'ROOMS SCALED TO THE ISLE. CLEAR EACH ROOM TO OPEN THE GRATES AND CLAIM THE DEEP PRIZE.';
    return base;
  }

  /* ------------------------------------------------------------ procedural graph generator (seeded, tree graph) */
  function setLock(nodes, childId, parentId, need) {
    var ch = nodes[childId], pa = nodes[parentId];
    if (!ch || !pa) return;
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i];
      if (ch.doors[d] === pa.id && pa.doors[DIRS[d].opp] === ch.id) {
        ch.lock = ch.lock || {}; pa.lock = pa.lock || {};
        ch.lock[d] = need; pa.lock[DIRS[d].opp] = need;
      }
    }
  }
  function tryGraph(rng, cols, rows, count, tier, force) {
    var byKey = {}, nodes = [], edges = [];
    function nodeAt(gx, gy) { return byKey[gx + ',' + gy]; }
    function addNode(gx, gy) { var n = { id: nodes.length, gx: gx, gy: gy, doors: {}, depth: 0, type: 'combat' }; nodes.push(n); byKey[gx + ',' + gy] = n; return n; }
    function link(a, b, dir) { a.doors[dir] = b.id; b.doors[DIRS[dir].opp] = a.id; edges.push([a.id, b.id]); }
    var sx = Math.floor((cols - 1) / 2), sy = Math.floor((rows - 1) / 2);
    var entry = addNode(sx, sy);
    while (nodes.length < count) {
      var cand = [];
      nodes.forEach(function (n) {
        DIR_LIST.forEach(function (d) {
          var nx = n.gx + DIRS[d].dx, ny = n.gy + DIRS[d].dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
          if (nodeAt(nx, ny)) return;
          cand.push({ n: n, d: d, nx: nx, ny: ny });
        });
      });
      if (!cand.length) return null;
      var pick = cand[Math.floor(rng() * cand.length)];
      var nn = addNode(pick.nx, pick.ny); link(pick.n, nn, pick.d);
    }
    var depths = [0], parents = [-1], q = [0];
    for (var qi = 0; qi < q.length; qi++) {
      var cur = nodes[q[qi]];
      DIR_LIST.forEach(function (d) {
        var id = cur.doors[d]; if (id === undefined) return;
        if (depths[id] === undefined) { depths[id] = depths[cur.id] + 1; parents[id] = cur.id; q.push(id); }
      });
    }
    if (q.length !== count) return null;
    nodes.forEach(function (n) { n.depth = depths[n.id]; n.parent = parents[n.id]; });
    var maxDepth = 0; nodes.forEach(function (n) { if (n.depth > maxDepth) maxDepth = n.depth; });
    var degrees = {}; nodes.forEach(function (n) { degrees[n.id] = Object.keys(n.doors).length; });
    var leaves = nodes.filter(function (n) { return n.id !== 0 && degrees[n.id] === 1; });
    if (tier >= 2 && leaves.length < 2 && !force) return null;
    if (tier >= 3 && maxDepth < 3 && !force) return null;
    var far = nodes.filter(function (n) { return n.depth === maxDepth; });
    var target = far[Math.floor(rng() * far.length)];
    var shrineId = -1, alcoveId = -1, hazardIds = [];
    if (tier >= 3) {
      /* Vault / Captain Room is strictly a node at the maximum shortest-path distance from entry */
      target.type = 'vault';
      var path = [], c = target.id;
      while (c !== -1 && c !== undefined) { path.unshift(c); c = parents[c]; }
      shrineId = path[Math.max(1, Math.min(path.length - 2, Math.floor(path.length / 2)))];
      if (shrineId === target.id || shrineId === 0) shrineId = path.length >= 4 ? path[path.length - 2] : -1;
      if (shrineId > 0 && shrineId !== target.id) nodes[shrineId].type = 'shrine';
      var cands = nodes.filter(function (n) { return n.id !== 0 && n !== target && n.type === 'combat' && n.depth >= 1; });
      cands.sort(function (a, b) { return b.depth - a.depth; });
      for (var hi = 0; hi < cands.length && hazardIds.length < 2; hi++) {
        cands[hi].type = 'hazard'; cands[hi].hazard = true; hazardIds.push(cands[hi].id);
      }
      var vNeed = clamp(maxDepth - 2, 3, 6);
      setLock(nodes, target.id, parents[target.id], vNeed);
      var midId = -1;
      for (var pi = 0; pi < path.length; pi++) { if (nodes[path[pi]].depth === 2 && path[pi] !== target.id) { midId = path[pi]; break; } }
      if (midId > 0 && midId !== target.id) setLock(nodes, midId, parents[midId], 2);
    } else if (tier === 2) {
      if (leaves.length >= 2) {
        target.type = 'vault';
        var other = leaves.filter(function (n) { return n.id !== target.id; }).sort(function (a, b) { return b.depth - a.depth; });
        if (other.length) { other[0].type = 'alcove'; alcoveId = other[0].id; }
      } else {
        var al = leaves[0];
        if (al) {
          var pt = (al.parent > 0) ? nodes[al.parent] : target;
          if (pt === al) pt = target;
          if (pt !== al) { pt.type = 'vault'; al.type = 'alcove'; target = pt; alcoveId = al.id; }
          else { target.type = 'vault'; }
        } else target.type = 'vault';
      }
    } else {
      target.type = 'vault';
    }
    entry.type = (entry === target) ? 'vault' : 'entry';
    var pathOut = [], cc = target.id; while (cc !== -1 && cc !== undefined) { pathOut.unshift(cc); cc = parents[cc]; }
    return {
      tier: tier, count: count, grid: cols, rows: rows, nodes: nodes, edges: edges, entryId: 0,
      targetId: target.id, vaultId: target.type === 'vault' ? target.id : -1, shrineId: shrineId, alcoveId: alcoveId,
      hazardIds: hazardIds, maxDepth: maxDepth, path: pathOut
    };
  }
  function generateGraph(seedStr, tier) {
    tier = clamp(tier | 0, 1, 3);
    var base = hashStr(seedStr);
    var rng = makeRng(base);
    var count = tier >= 3 ? 8 + ri(rng, 0, 2) : tier === 2 ? 4 + ri(rng, 0, 2) : 1 + ri(rng, 0, 1);
    var cols = tier >= 3 ? 5 : 4, rows = cols;
    for (var attempt = 0; attempt < 80; attempt++) {
      var g = tryGraph(makeRng((base + attempt * 7919) >>> 0), cols, rows, count, tier, false);
      if (g) return g;
    }
    return tryGraph(makeRng(base), cols, rows, count, tier, true);
  }
  /* ------------------------------------------------------------ room grid helpers */
  function tget(room, tx, ty) { if (tx < 0 || ty < 0 || tx >= GW || ty >= GH) return 0; return room.tiles[ty * GW + tx]; }
  function tset(room, tx, ty, c) { if (tx < 0 || ty < 0 || tx >= GW || ty >= GH) return; room.tiles[ty * GW + tx] = c; }
  function onSpine(tx, ty) { return tx === 14 || tx === 15 || ty === 10 || ty === 11; }
  function paint(room, tx0, ty0, tx1, ty1, fn, code) {
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) if (!fn || fn(tx, ty)) tset(room, tx, ty, code);
  }
  function inGrid(tx, ty) { return tx >= 1 && tx <= 28 && ty >= 2 && ty <= 18; }
  function carveBase(room) {
    var tx, ty, i;
    for (i = 0; i < GW * GH; i++) room.tiles[i] = 1;
    for (tx = 0; tx < GW; tx++) { room.tiles[tx] = 0; room.tiles[GW + tx] = 0; room.tiles[(GH - 1) * GW + tx] = 0; }
    for (ty = 0; ty < GH; ty++) { room.tiles[ty * GW] = 0; room.tiles[ty * GW + GW - 1] = 0; }
    for (i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i]; if (room.doors[d] === undefined) continue;
      if (d === 'N') { tset(room, 14, 0, 1); tset(room, 15, 0, 1); tset(room, 14, 1, 1); tset(room, 15, 1, 1); }
      else if (d === 'S') { tset(room, 14, 19, 1); tset(room, 15, 19, 1); }
      else if (d === 'W') { tset(room, 0, 10, 1); tset(room, 0, 11, 1); }
      else { tset(room, 29, 10, 1); tset(room, 29, 11, 1); }
    }
  }
  function addSolid(room, type, x, y, hw, hh) {
    var s = { type: type, x: Math.round(x), y: Math.round(y), hw: hw || 8, hh: hh || 6 };
    room.solids.push(s);
    var tx = Math.floor(s.x / 16), ty = Math.floor(s.y / 16);
    if (tx >= 0 && ty >= 0 && tx < GW && ty < GH) room.occ[ty * GW + tx] = 1;
  }
  function addDecor(room, type, x, y, o) {
    var d = { type: type, x: Math.round(x), y: Math.round(y) };
    if (o) for (var k in o) if (o.hasOwnProperty(k)) d[k] = o[k];
    room.decor.push(d);
    return d;
  }
  function addLight(room, x, y, r, col) { room.lights.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r), col: col || null }); }
  function scatterGround(room, rng, type, n, code) {
    code = code === undefined ? 1 : code;
    var tries = 0;
    while (n > 0 && tries < n * 14) {
      tries++;
      var tx = ri(rng, 1, 28), ty = ri(rng, 2, 18);
      if (tget(room, tx, ty) !== code) continue;
      if (room.occ[ty * GW + tx]) continue;
      room.ground.push({ t: type, x: tx * 16 + ri(rng, -3, 3), y: ty * 16 + ri(rng, -3, 3), v: rng() < 0.5 ? 1 : 0 });
      n--;
    }
  }
  function scatterDecor(room, rng, type, n, code) {
    code = code === undefined ? 1 : code;
    var tries = 0;
    while (n > 0 && tries < n * 16) {
      tries++;
      var tx = ri(rng, 2, 27), ty = ri(rng, 3, 17);
      if (tget(room, tx, ty) !== code) continue;
      if (room.occ[ty * GW + tx]) continue;
      if (onSpine(tx, ty)) continue;
      room.occ[ty * GW + tx] = 2;
      addDecor(room, type, tx * 16 + ri(rng, 0, 12), ty * 16 + ri(rng, 4, 14));
      n--;
    }
  }
  function isFace(room, tx, ty) {
    if (tget(room, tx, ty) !== 0) return false;
    if (ty + 1 >= GH) return true;
    return tget(room, tx, ty + 1) !== 0;
  }
  function ensureDoorAprons(room) {
    var i, d, tx, ty;
    for (i = 0; i < DIR_LIST.length; i++) {
      d = DIR_LIST[i]; if (room.doors[d] === undefined) continue;
      if (d === 'N') { for (ty = 2; ty <= 4; ty++) for (tx = 13; tx <= 16; tx++) tset(room, tx, ty, 1); tset(room, 14, 0, 1); tset(room, 15, 0, 1); tset(room, 14, 1, 1); tset(room, 15, 1, 1); }
      else if (d === 'S') { for (ty = 15; ty <= 18; ty++) for (tx = 13; tx <= 16; tx++) tset(room, tx, ty, 1); tset(room, 14, 19, 1); tset(room, 15, 19, 1); }
      else if (d === 'W') { for (ty = 9; ty <= 12; ty++) for (tx = 1; tx <= 4; tx++) tset(room, tx, ty, 1); tset(room, 0, 10, 1); tset(room, 0, 11, 1); }
      else { for (ty = 9; ty <= 12; ty++) for (tx = 25; tx <= 28; tx++) tset(room, tx, ty, 1); tset(room, 29, 10, 1); tset(room, 29, 11, 1); }
    }
  }
  function finalizeRoom(room) {
    var tx, ty;
    /* guaranteed clear spine: the four door lanes plus the centre. Solid tiles open into floor and hazards
       under the spine become plank bridges, so no doorway or spawn point can strand the player in water or lava. */
    var laneH = room.doors.W !== undefined || room.doors.E !== undefined;
    var laneV = room.doors.N !== undefined || room.doors.S !== undefined;
    for (tx = 1; tx <= 28; tx++) {
      var h10 = tget(room, tx, 10), h11 = tget(room, tx, 11);
      if (h10 === 0) tset(room, tx, 10, 1); else if (h10 === 2 && laneH) tset(room, tx, 10, 3);
      if (h11 === 0) tset(room, tx, 11, 1); else if (h11 === 2 && laneH) tset(room, tx, 11, 3);
    }
    for (ty = 2; ty <= 18; ty++) {
      var v14 = tget(room, 14, ty), v15 = tget(room, 15, ty), vLane = laneV || ty === 12 || ty === 13;
      if (v14 === 0) tset(room, 14, ty, 1); else if (v14 === 2 && vLane) tset(room, 14, ty, 3);
      if (v15 === 0) tset(room, 15, ty, 1); else if (v15 === 2 && vLane) tset(room, 15, ty, 3);
    }
    ensureDoorAprons(room);
    /* hazard & bridge lists */
    room.hazardTiles = []; room.bridgeTiles = []; room.hazardSet = {}; room.bridgeSet = {};
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      var c = tget(room, tx, ty), k = tx + ',' + ty;
      if (c === 2) { room.hazardTiles.push({ tx: tx, ty: ty, x: tx * 16, y: ty * 16 }); room.hazardSet[k] = 1; }
      else if (c === 3) { room.bridgeTiles.push({ tx: tx, ty: ty, x: tx * 16, y: ty * 16 }); room.bridgeSet[k] = 1; room.hazardSet[k] = 1; room.hazardTiles.push({ tx: tx, ty: ty, x: tx * 16, y: ty * 16 }); }
    }
    /* sanity: solids on solid tiles are dropped; solids and decor sitting on the door spine are removed so every doorway stays walkable from the centre */
    room.solids = room.solids.filter(function (s) { return tget(room, Math.floor(s.x / 16), Math.floor(s.y / 16)) !== 0 && !onSpine(Math.floor(s.x / 16), Math.floor(s.y / 16)); });
    room.decor = room.decor.filter(function (d) { return !onSpine(Math.floor(d.x / 16), Math.floor(d.y / 16)); });
  }
  function clearOcc(room, tx0, ty0, tx1, ty1) { for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) room.occ[ty * GW + tx] = 0; }

  /* ------------------------------------------------------------ 8 hand-built chamber archetypes (asymmetric, no mirroring) */
  function buildCoastalCove(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* rocky headland top-left + bottom-left corner (diagonal cuts break the box) */
    paint(room, 0, 0, 12, 12, function (x, y) { return (x - 1) * 1.0 + (y - 2) * 0.9 <= 3.6 + Math.sin(x * 0.8 + ph) * 0.5; }, 0);
    paint(room, 0, 0, 8, 19, function (x, y) { return (x - 1) + (18 - y) * 1.0 <= 1.8; }, 0);
    /* wavy turquoise bay cutting down the right side */
    var shore = [];
    for (ty = 2; ty <= 18; ty++) {
      var edge = 22 + Math.round(Math.sin((ty + ph) * 0.62) * 1.5 + (ty > 12 ? 2 : 0));
      edge = clamp(edge, 19, 26);
      shore[ty] = edge;
      for (tx = edge; tx <= 28; tx++) tset(room, tx, ty, 2);
      if (edge - 1 >= 1) tset(room, edge - 1, ty, 4);
      if (edge - 2 >= 1 && (ty & 1)) tset(room, edge - 2, ty, 4);
    }
    /* sandbar tip poking into the bay */
    paint(room, 18, 12, 24, 15, function (x, y) { return (x - 19) * 0.7 + Math.abs(y - 13.5) * 1.4 <= 3.4; }, 1);
    /* tide rocks / sea stacks sitting in the surf */
    var rk = [[23, 5], [26, 9], [24, 16], [21, 8]];
    for (var i = 0; i < rk.length; i++) {
      var rx = rk[i][0] * 16 + 8, ry = rk[i][1] * 16 + 10;
      if (tget(room, rk[i][0], rk[i][1]) === 2 || tget(room, rk[i][0], rk[i][1]) === 4) addSolid(room, i === 1 ? 'seastack' : 'rock', rx, ry, i === 1 ? 11 : 10, i === 1 ? 8 : 7);
    }
    /* palms on the sand casting long shadows, rowboat ribs, driftwood, net, pilings */
    addDecor(room, 'palm', 4 * 16 + 4, 6 * 16 + 8);
    addDecor(room, 'palm', 7 * 16 + 2, 4 * 16 + 4);
    addDecor(room, 'palm', 2 * 16 + 10, 13 * 16 + 6);
    addSolid(room, 'palm', 4 * 16 + 4, 6 * 16 + 8, 4, 3);
    addSolid(room, 'palm', 7 * 16 + 2, 4 * 16 + 4, 4, 3);
    addSolid(room, 'palm', 2 * 16 + 10, 13 * 16 + 6, 4, 3);
    addDecor(room, 'ribs', 10 * 16, 8 * 16 + 10);
    addDecor(room, 'drift', 12 * 16, 6 * 16 + 8);
    addDecor(room, 'drift', 6 * 16, 9 * 16 + 8);
    addDecor(room, 'net', 16 * 16, 5 * 16 + 10);
    addDecor(room, 'piling', 21 * 16 + 6, 13 * 16 + 4);
    addDecor(room, 'piling', 24 * 16 + 2, 12 * 16 + 2);
    addDecor(room, 'fern', 5 * 16, 11 * 16 + 8);
    addDecor(room, 'fern', 14 * 16 + 8, 16 * 16 + 4);
    addLight(room, 5 * 16, 7 * 16, 58, p.light); addLight(room, 18 * 16, 6 * 16, 66, p.light);
    scatterGround(room, rng, 'shell', 16, 1); scatterGround(room, rng, 'pebbles', 14, 1);
    scatterGround(room, rng, 'seaweed', 7, 1); scatterGround(room, rng, 'seaweed', 6, 4);
    scatterGround(room, rng, 'crack', 4, 1);
  }
  function buildBrokenDock(room, rng, p, T) {
    var tx, ty;
    /* sandy shore on the top third; the sea takes the rest */
    for (ty = 9; ty <= 18; ty++) for (tx = 1; tx <= 28; tx++) tset(room, tx, ty, 2);
    for (tx = 1; tx <= 28; tx++) if ((tx & 1) || tx % 3 === 0) tset(room, tx, 9, 4);
    /* long plank pier spine: horizontal walkway rows 10-11, vertical pier to the S door */
    for (tx = 1; tx <= 28; tx++) { tset(room, tx, 10, 3); tset(room, tx, 11, 3); }
    for (ty = 9; ty <= 18; ty++) { tset(room, 14, ty, 3); tset(room, 15, ty, 3); }
    /* wide central deck and a spur platform with a missing-plank gap */
    paint(room, 12, 9, 17, 12, null, 3);
    paint(room, 18, 12, 25, 14, null, 3);
    tset(room, 23, 13, 2); tset(room, 24, 13, 2);
    /* second shooting deck off the vertical pier */
    paint(room, 10, 14, 13, 16, null, 3);
    tset(room, 11, 15, 2);
    /* broken pier stubs that end in open water (dead ends with loot bait) */
    paint(room, 3, 10, 4, 14, null, 3); tset(room, 3, 14, 2); tset(room, 4, 13, 2);
    paint(room, 24, 10, 25, 12, null, 3);
    tset(room, 25, 12, 2);
    /* top-left rocky corner + shoreline crates */
    paint(room, 0, 0, 10, 10, function (x, y) { return (x - 1) + (y - 2) <= 2.4; }, 0);
    /* pilings with white foam rings around the piers, bollards, nets, ropes */
    var pil = [[13, 9], [16, 9], [12, 12], [17, 12], [13, 14], [16, 14], [18, 14], [25, 14], [13, 17], [16, 17], [1, 9], [4, 9]];
    for (var i = 0; i < pil.length; i++) {
      var pt = pil[i], px = pt[0] * 16 + (pt[0] < 14 ? 2 : 12), py = pt[1] * 16 + 12;
      addDecor(room, 'piling', px, py);
      if (i < 6) addLight(room, px, py - 10, 52, p.light);
    }
    addDecor(room, 'bollard', 13 * 16 + 5, 12 * 16 + 2); addDecor(room, 'bollard', 17 * 16 + 1, 12 * 16 + 2);
    addDecor(room, 'bollard', 14 * 16 - 2, 17 * 16 + 2); addDecor(room, 'bollard', 16 * 16 + 2, 9 * 16 + 2);
    addDecor(room, 'net', 6 * 16, 8 * 16 + 8); addDecor(room, 'net', 21 * 16, 13 * 16 + 10);
    addDecor(room, 'drift', 8 * 16, 7 * 16 + 8); addDecor(room, 'ribs', 20 * 16, 6 * 16 + 12);
    addDecor(room, 'palm', 3 * 16, 5 * 16 + 4); addSolid(room, 'palm', 3 * 16, 5 * 16 + 4, 4, 3);
    addLight(room, 15 * 16, 11 * 16, 80, p.light);
    scatterGround(room, rng, 'shell', 10, 1); scatterGround(room, rng, 'splinters', 9, 1); scatterGround(room, rng, 'pebbles', 8, 1);
  }
  function buildHillside(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* raised limestone/turf terrace wrapping the top-left (irregular cliff line) */
    for (tx = 1; tx <= 15; tx++) {
      var h = 4 + Math.round(3.2 * Math.sin(tx * 0.42 + ph) + (tx < 7 ? 2.2 : 0));
      h = clamp(h, 3, 8);
      for (ty = 2; ty <= h; ty++) tset(room, tx, ty, 0);
    }
    /* stone stair notch carved into the cliff face at cols 9-10 */
    for (ty = 6; ty <= 9; ty++) { tset(room, 9, ty, 1); tset(room, 10, ty, 1); }
    for (ty = 6; ty <= 9; ty++) room.steps.push({ tx: ty === 9 ? 9 : 9, ty: ty, w: 2 });
    /* a second stepped outcrop bottom-right and a loose boulder top-right */
    paint(room, 19, 13, 28, 18, function (x, y) { return ((x - 23) * (x - 23)) / 26 + ((y - 16) * (y - 16)) / 7 <= 1.05; }, 0);
    paint(room, 24, 2, 28, 6, function (x, y) { return ((x - 26) * (x - 26)) / 7 + ((y - 4) * (y - 4)) / 5 <= 1.0; }, 0);
    /* ruin pillars (solids) + rope barricades + palms + ferns */
    var ru = [[5, 10, 1], [12, 9, 0], [22, 9, 1], [18, 14, 0]];
    for (var i = 0; i < ru.length; i++) {
      var ux = ru[i][0] * 16 + 8, uy = ru[i][1] * 16 + 12;
      if (tget(room, ru[i][0], ru[i][1]) === 1) addSolid(room, 'ruin', ux, uy, 7, 6);
    }
    var posts = [[7, 12], [11, 13], [8, 6], [20, 5], [25, 10]];
    for (var k = 0; k < posts.length; k++) {
      var px = posts[k][0] * 16 + 6, py = posts[k][1] * 16 + 10;
      if (tget(room, posts[k][0], posts[k][1]) === 1) { addDecor(room, 'bollard', px, py); addSolid(room, 'bollard', px, py, 5, 4); }
    }
    addDecor(room, 'palm', 3 * 16, 11 * 16 + 6); addSolid(room, 'palm', 3 * 16, 11 * 16 + 6, 4, 3);
    addDecor(room, 'palm', 15 * 16 + 8, 16 * 16 + 6); addSolid(room, 'palm', 15 * 16 + 8, 16 * 16 + 6, 4, 3);
    addDecor(room, 'palm', 26 * 16, 11 * 16 + 4); addSolid(room, 'palm', 26 * 16, 11 * 16 + 4, 4, 3);
    addDecor(room, 'cart', 17 * 16, 6 * 16 + 12);
    addDecor(room, 'fern', 4 * 16, 13 * 16); addDecor(room, 'fern', 13 * 16, 12 * 16); addDecor(room, 'fern', 8 * 16, 15 * 16);
    addDecor(room, 'fern', 21 * 16, 6 * 16); addDecor(room, 'fern', 24 * 16, 12 * 16); addDecor(room, 'fern', 16 * 16, 8 * 16 + 8);
    addLight(room, 5 * 16, 12 * 16, 62, p.light); addLight(room, 22 * 16, 8 * 16, 66, p.light);
    scatterGround(room, rng, 'moss', 16, 1); scatterGround(room, rng, 'pebbles', 12, 1);
    scatterGround(room, rng, 'crack', 6, 1); scatterGround(room, rng, 'puddle', 4, 1); scatterGround(room, rng, 'shell', 5, 1);
  }
  function buildSeaCave(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* huge irregular rock lobes from the corners; the playfield becomes a cavern */
    paint(room, 0, 0, 13, 11, function (x, y) { return (x / 9.5) * (x / 9.5) + (y / 6.2) * (y / 6.2) + Math.sin(x * 0.9 + ph) * 0.16 <= 1.0; }, 0);
    paint(room, 16, 10, 29, 19, function (x, y) { return ((x - 24) / 8.6) * ((x - 24) / 8.6) + ((y - 15.5) / 5.4) * ((y - 15.5) / 5.4) + Math.cos(y * 0.8 + ph) * 0.14 <= 1.0; }, 0);
    paint(room, 19, 0, 29, 12, function (x, y) { return ((x - 26.5) / 5.2) * ((x - 26.5) / 5.2) + ((y - 3.2) / 4.4) * ((y - 3.2) / 4.4) <= 1.0; }, 0);
    paint(room, 0, 12, 7, 19, function (x, y) { return ((x - 1.4) / 5.2) * ((x - 1.4) / 5.2) + ((y - 17.6) / 4.2) * ((y - 17.6) / 4.2) <= 1.0; }, 0);
    /* subterranean tide pool (bottom-mid) with smuggler planks across it */
    paint(room, 9, 12, 16, 18, function (x, y) { return ((x - 12.5) / 4.2) * ((x - 12.5) / 4.2) + ((y - 15) / 3.2) * ((y - 15) / 3.2) <= 1.0; }, 2);
    for (ty = 12; ty <= 18; ty++) { tset(room, 12, ty, 3); tset(room, 13, ty, 3); }
    /* stalagmites, boulders, minecart, smuggler crates, lanterns */
    var st = [[8, 5], [18, 4], [22, 9], [5, 8], [8, 10]];
    for (var i = 0; i < st.length; i++) {
      var sx = st[i][0] * 16 + 8, sy = st[i][1] * 16 + 12;
      if (tget(room, st[i][0], st[i][1]) === 1) addSolid(room, 'stalag', sx, sy, 6, 5);
    }
    addDecor(room, 'cart', 19 * 16 + 4, 6 * 16 + 12);
    addDecor(room, 'plank', 8 * 16, 14 * 16 + 10); addDecor(room, 'plank', 16 * 16, 17 * 16 + 8);
    addDecor(room, 'plank', 21 * 16, 10 * 16 + 12);
    /* braziers on stone feet around the chamber (light pools) */
    var br = [[10, 5], [19, 9 + 1], [5, 13], [22, 7]];
    for (var b = 0; b < br.length; b++) {
      var bx = br[b][0] * 16 + 8, by = br[b][1] * 16 + 10;
      if (tget(room, br[b][0], br[b][1]) === 1 && !room.occ[br[b][1] * GW + br[b][0]]) {
        addDecor(room, 'brazier', bx, by); addSolid(room, 'brazier', bx, by, 5, 4);
        addLight(room, bx, by - 12, 70, p.light);
      }
    }
    addLight(room, 12 * 16, 15 * 16, 56, '#7fd8d0');
    scatterGround(room, rng, 'bones', 8, 1); scatterGround(room, rng, 'pebbles', 12, 1);
    scatterGround(room, rng, 'crack', 6, 1); scatterGround(room, rng, 'puddle', 5, 1); scatterGround(room, rng, 'splinters', 5, 1);
  }
  function buildMagmaCavern(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* jagged obsidian lobes */
    paint(room, 0, 0, 8, 8, function (x, y) { return (x - 1) + (y - 2) * 0.9 <= 3.4 + Math.sin(y * 1.3 + ph) * 0.6; }, 0);
    paint(room, 22, 13, 29, 19, function (x, y) { return (28 - x) + (18 - y) * 0.9 <= 3.2 + Math.cos(x * 1.1 + ph) * 0.6; }, 0);
    paint(room, 24, 0, 29, 6, function (x, y) { return ((x - 27) * (x - 27)) / 5.2 + ((y - 3) * (y - 3)) / 4.2 <= 1.0; }, 0);
    paint(room, 0, 15, 4, 19, function (x, y) { return (x - 1) * 0.8 + (18 - y) * 1.1 <= 2.3; }, 0);
    /* glowing lava river winding top-to-bottom through the middle */
    for (ty = 5; ty <= 15; ty++) {
      var cxr = 15 + Math.round(2.3 * Math.sin(ty * 0.45 + ph));
      for (tx = cxr - 2; tx <= cxr + 3; tx++) tset(room, tx, ty, 2);
    }
    /* charred stone bridge on the centre lane (rows 10-11) and a second crossing to the north */
    for (ty = 10; ty <= 11; ty++) {
      var c1 = 15 + Math.round(2.3 * Math.sin(ty * 0.45 + ph));
      for (tx = c1 - 4; tx <= c1 + 5; tx++) if (tget(room, tx, ty) === 2) tset(room, tx, ty, 3);
    }
    for (ty = 6; ty <= 7; ty++) {
      var c2 = 15 + Math.round(2.3 * Math.sin(ty * 0.45 + ph));
      for (tx = c2 - 4; tx <= c2 + 4; tx++) if (tget(room, tx, ty) === 2) tset(room, tx, ty, 3);
    }
    /* lava-bubble vents and glowing cracks */
    var vt = [[9, 8], [21, 9], [8, 13], [22, 5]];
    for (var i = 0; i < vt.length; i++) {
      var vx = vt[i][0] * 16 + 8, vy = vt[i][1] * 16 + 12;
      if (tget(room, vt[i][0], vt[i][1]) === 1 && !room.occ[vt[i][1] * GW + vt[i][0]]) {
        addDecor(room, 'vent', vx, vy); addSolid(room, 'vent', vx, vy, 8, 3);
        addLight(room, vx, vy - 4, 62, '#ff8a3c');
      }
    }
    addDecor(room, 'stalag', 6 * 16 + 8, 6 * 16 + 12); addSolid(room, 'stalag', 6 * 16 + 8, 6 * 16 + 12, 6, 5);
    addDecor(room, 'stalag', 20 * 16 + 8, 13 * 16 + 12); addSolid(room, 'stalag', 20 * 16 + 8, 13 * 16 + 12, 6, 5);
    addDecor(room, 'brazier', 22 * 16 + 6, 11 * 16 + 10); addLight(room, 22 * 16 + 6, 10 * 16, 64, p.light);
    addLight(room, 15 * 16, 10 * 16, 92, '#ff9a3c');
    scatterGround(room, rng, 'ember', 16, 1); scatterGround(room, rng, 'ash', 14, 1);
    scatterGround(room, rng, 'bones', 8, 1); scatterGround(room, rng, 'crack', 8, 1);
  }
  function buildAshDock(room, rng, p, T) {
    var tx, ty;
    /* black-ash shore rows 2-11, boiling ochre shallows rows 12-18 */
    for (ty = 12; ty <= 18; ty++) for (tx = 1; tx <= 28; tx++) tset(room, tx, ty, 2);
    for (tx = 1; tx <= 28; tx++) if (tx % 3 === 1) tset(room, tx, 12, 4);
    /* charred pier to the S door + a cross platform with fallen-through gaps */
    for (ty = 12; ty <= 19; ty++) { tset(room, 14, ty, 3); tset(room, 15, ty, 3); }
    paint(room, 8, 15, 21, 16, null, 3);
    tset(room, 11, 15, 2); tset(room, 19, 16, 2); tset(room, 10, 16, 2);
    paint(room, 8, 12, 9, 14, null, 3); tset(room, 8, 13, 2);
    paint(room, 20, 12, 21, 14, null, 3);
    /* splintered charred beams ending in the shallows */
    paint(room, 4, 13, 5, 14, null, 3);
    /* basalt sea-stacks rising from the melt */
    var st = [[12, 14], [23, 14], [3, 17], [25, 17], [7, 17]];
    for (var i = 0; i < st.length; i++) {
      var sx = st[i][0] * 16 + 8, sy = st[i][1] * 16 + 12;
      if (tget(room, st[i][0], st[i][1]) === 2 || tget(room, st[i][0], st[i][1]) === 3) addSolid(room, 'seastack', sx, sy, 11, 8);
    }
    /* top-left obsidian corner + steaming fissures on the ash */
    paint(room, 0, 0, 9, 12, function (x, y) { return (x - 1) + (y - 2) <= 2.6 + Math.sin(y * 1.4) * 0.5; }, 0);
    var vt = [[7, 6], [13, 8], [21, 6], [9, 10], [19, 10]];
    for (var k = 0; k < vt.length; k++) {
      var vx = vt[k][0] * 16 + 8, vy = vt[k][1] * 16 + 12;
      if (tget(room, vt[k][0], vt[k][1]) === 1 && !room.occ[vt[k][1] * GW + vt[k][0]]) {
        addDecor(room, 'vent', vx, vy); addSolid(room, 'vent', vx, vy, 8, 3);
        addLight(room, vx, vy - 6, 60, '#ff8a3c');
      }
    }
    addDecor(room, 'piling', 13 * 16 + 4, 14 * 16 + 8); addDecor(room, 'piling', 16 * 16 + 10, 17 * 16 + 6);
    addDecor(room, 'drift', 6 * 16, 9 * 16 + 6); addDecor(room, 'net', 22 * 16, 9 * 16 + 10);
    addDecor(room, 'brazier', 24 * 16, 8 * 16 + 10); addLight(room, 24 * 16, 8 * 16, 66, p.light);
    addLight(room, 15 * 16, 14 * 16, 86, '#ff8a3c');
    scatterGround(room, rng, 'ash', 18, 1); scatterGround(room, rng, 'ember', 12, 1);
    scatterGround(room, rng, 'bones', 8, 1); scatterGround(room, rng, 'splinters', 8, 1);
  }
  function buildIceShelf(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* faceted blue-ice cliffs: top-left shelf, bottom-right shelf, top-right bluff */
    paint(room, 0, 0, 12, 10, function (x, y) { return ((x - 3.2) / 6.4) * ((x - 3.2) / 6.4) + ((y - 2.2) / 4.4) * ((y - 2.2) / 4.4) + Math.sin(x * 1.1 + ph) * 0.1 <= 1.0; }, 0);
    paint(room, 17, 14, 29, 19, function (x, y) { return ((x - 27.4) / 5.6) * ((x - 27.4) / 5.6) + ((y - 18.2) / 3.2) * ((y - 18.2) / 3.2) <= 1.0; }, 0);
    paint(room, 23, 0, 29, 7, function (x, y) { return ((x - 27.6) / 4.4) * ((x - 27.6) / 4.4) + ((y - 2.4) / 3.6) * ((y - 2.4) / 3.6) <= 1.0; }, 0);
    /* frigid turquoise water channel cutting across the lower room */
    for (ty = 12; ty <= 14; ty++) for (tx = 1; tx <= 28; tx++) if (tget(room, tx, ty) !== 0) tset(room, tx, ty, 2);
    /* three frost-rimed plank bridges over the channel; the centre one lines up with the spine */
    var br = [14, 7, 22];
    for (var b = 0; b < br.length; b++) for (ty = 12; ty <= 14; ty++) { tset(room, br[b], ty, 3); tset(room, br[b] + 1, ty, 3); }
    tset(room, 22, 13, 2); /* missing plank on the far bridge */
    tset(room, 8, 13, 2);
    /* drifting floes in open water + snow-laden pines and ice shards on the snowfield */
    var fl = [[10, 13], [18, 13], [4, 13], [26, 13]];
    for (var f = 0; f < fl.length; f++) if (tget(room, fl[f][0], fl[f][1]) === 2) addDecor(room, 'floe', fl[f][0] * 16 + 8, fl[f][1] * 16 + 12);
    var pn = [[9, 6], [17, 5], [20, 8], [5, 9 + 1]];
    for (var i = 0; i < pn.length; i++) {
      var px = pn[i][0] * 16 + 8, py = pn[i][1] * 16 + 12;
      if (tget(room, pn[i][0], pn[i][1]) === 1) { addDecor(room, 'pine', px, py); addSolid(room, 'pine', px, py, 5, 4); }
    }
    var ic = [[12, 8], [19, 13 - 1], [6, 6]];
    for (var k = 0; k < ic.length; k++) {
      var ix = ic[k][0] * 16 + 8, iy = ic[k][1] * 16 + 12;
      if (tget(room, ic[k][0], ic[k][1]) === 1) { addDecor(room, 'iceshard', ix, iy); addSolid(room, 'iceshard', ix, iy, 6, 4); }
    }
    addDecor(room, 'snowpile', 15 * 16, 7 * 16 + 10); addDecor(room, 'snowpile', 21 * 16, 10 * 16 + 8); addDecor(room, 'snowpile', 4 * 16, 11 * 16 + 6);
    addDecor(room, 'crystal', 11 * 16 + 8, 10 * 16 + 10); addLight(room, 11 * 16 + 8, 10 * 16, 60, '#bfe8ff');
    addLight(room, 15 * 16, 13 * 16, 74, '#9fe0ff');
    addLight(room, 7 * 16, 5 * 16, 56, '#d8f4ff');
    scatterGround(room, rng, 'snowpile', 12, 1); scatterGround(room, rng, 'icecrack', 10, 1);
    scatterGround(room, rng, 'pebbles', 6, 1);
  }
  function buildGlacialCave(room, rng, p, T) {
    var tx, ty, ph = rng() * 6.28;
    /* translucent blue-ice lobes closing in from the edges */
    paint(room, 0, 0, 12, 9, function (x, y) { return ((x - 2.4) / 7.2) * ((x - 2.4) / 7.2) + ((y - 2.6) / 4.8) * ((y - 2.6) / 4.8) + Math.sin(y * 1.2 + ph) * 0.1 <= 1.0; }, 0);
    paint(room, 18, 11, 29, 19, function (x, y) { return ((x - 25.8) / 6.4) * ((x - 25.8) / 6.4) + ((y - 16.4) / 4.8) * ((y - 16.4) / 4.8) <= 1.0; }, 0);
    paint(room, 0, 13, 8, 19, function (x, y) { return ((x - 1.6) / 5.4) * ((x - 1.6) / 5.4) + ((y - 17.8) / 3.8) * ((y - 17.8) / 3.8) <= 1.0; }, 0);
    paint(room, 24, 0, 29, 6, function (x, y) { return ((x - 28) / 4.2) * ((x - 28) / 4.2) + ((y - 2.4) / 3.4) * ((y - 2.4) / 3.4) <= 1.0; }, 0);
    /* steaming slate spring (walkable shallow pool) in the left-centre */
    for (ty = 2; ty <= 18; ty++) for (tx = 1; tx <= 28; tx++) {
      var dx = tx - 9.5, dy = ty - 13.5, d = Math.sqrt(dx * dx + dy * dy * 1.25);
      if (d <= 3.1 && (tget(room, tx, ty) === 1 || tget(room, tx, ty) === 0) && !onSpine(tx, ty)) tset(room, tx, ty, 4);
      else if (d <= 4.1 && tget(room, tx, ty) === 0 && !onSpine(tx, ty)) tset(room, tx, ty, 1);
    }
    room.spring = { x: 9.5 * 16, y: 13.5 * 16, r: 52 };
    addLight(room, room.spring.x, room.spring.y, 76, '#ffd9a0');
    /* ruined lighthouse brazier (tall stone torch) + ice shards + snow pines */
    var br = [[21, 8], [6, 7], [22, 4]];
    for (var i = 0; i < br.length; i++) {
      var bx = br[i][0] * 16 + 8, by = br[i][1] * 16 + 10;
      if (tget(room, br[i][0], br[i][1]) === 1 && !room.occ[br[i][1] * GW + br[i][0]]) {
        addDecor(room, 'brazier', bx, by); addSolid(room, 'brazier', bx, by, 5, 4);
        addLight(room, bx, by - 12, 78, p.light);
      }
    }
    var pn = [[4, 5], [16, 5], [23, 11]];
    for (var k = 0; k < pn.length; k++) {
      var px = pn[k][0] * 16 + 8, py = pn[k][1] * 16 + 12;
      if (tget(room, pn[k][0], pn[k][1]) === 1) { addDecor(room, 'pine', px, py); addSolid(room, 'pine', px, py, 5, 4); }
    }
    var ic = [[13, 8], [18, 6], [16, 15], [12, 17]];
    for (var m = 0; m < ic.length; m++) {
      var ix = ic[m][0] * 16 + 8, iy = ic[m][1] * 16 + 12;
      if (tget(room, ic[m][0], ic[m][1]) === 1) { addDecor(room, 'iceshard', ix, iy); addSolid(room, 'iceshard', ix, iy, 6, 4); }
    }
    addDecor(room, 'snowpile', 14 * 16, 16 * 16 + 6); addDecor(room, 'snowpile', 20 * 16, 6 * 16 + 8);
    addDecor(room, 'crystal', 19 * 16, 12 * 16 + 10); addLight(room, 19 * 16, 12 * 16, 58, '#9fe0ff');
    scatterGround(room, rng, 'snowpile', 10, 1); scatterGround(room, rng, 'icecrack', 8, 1);
    scatterGround(room, rng, 'bones', 5, 1); scatterGround(room, rng, 'pebbles', 6, 1);
  }
  var BUILDERS = {
    coastal_cove: buildCoastalCove, broken_dock: buildBrokenDock, hillside: buildHillside, sea_cave: buildSeaCave,
    magma_cavern: buildMagmaCavern, ash_dock: buildAshDock, ice_shelf: buildIceShelf, glacial_cave: buildGlacialCave
  };

  /* ------------------------------------------------------------ props, spawns, enemies, room construction */
  var ENEMY_DEFS = {
    grunt: { hp: 2, spd: 48, r: 6 },
    marksman: { hp: 2, spd: 34, r: 6 },
    runner: { hp: 2, spd: 86, r: 6 },
    captain: { hp: 9, spd: 38, r: 8 }
  };
  function enemyCount(room, rng, tier) {
    if (room.type === 'entry' || room.type === 'shrine' || room.type === 'alcove') return 0;
    if (room.type === 'vault') return tier === 1 ? 2 + (rng() < 0.5 ? 1 : 0) : tier === 2 ? 3 + Math.floor(rng() * 2) + (room.depth >= 2 ? 1 : 0) : 4 + Math.floor(rng() * 2);
    if (tier === 1) return 2 + (rng() < 0.4 ? 1 : 0);
    if (tier === 2) return Math.min(5, 2 + room.depth + (rng() < 0.4 ? 1 : 0));
    return Math.min(6, 3 + Math.floor(room.depth / 2) + (rng() < 0.4 ? 1 : 0));
  }
  function pickKind(room, rng, ei, tier) {
    if (room.type === 'vault' && ei === 1) return 'marksman';
    var r = rng();
    if (tier <= 1) return r < 0.68 ? 'grunt' : r < 0.86 ? 'runner' : 'marksman';
    if (tier === 2) return r < 0.44 ? 'grunt' : r < 0.70 ? 'marksman' : 'runner';
    return r < 0.38 ? 'grunt' : r < 0.68 ? 'marksman' : 'runner';
  }
  function makeEnemy(kind, variant, x, y, rng) {
    var def = ENEMY_DEFS[kind] || ENEMY_DEFS.grunt;
    var hp = def.hp + (variant === 'gilded' ? 1 : 0) + (kind === 'captain' ? S.tier : 0);
    return {
      kind: kind, variant: variant, x: Math.round(x), y: Math.round(y), hp: hp, maxHp: hp, r: def.r,
      spd: def.spd * (variant === 'shadow' ? 1.15 : 1), kegCarrier: kind === 'runner', dead: false, deadT: 0, spawnT: 0, hitT: 0, flashT: 0, kx: 0, ky: 0,
      state: 'spawn', stT: 0, tx: 1, ty: 0, lx: 0, ly: 0, cd: 0.6, fuse: 2.8, face: 1, bob: rng() * 6,
      dropCoin: variant === 'gilded' || rng() < 0.35
    };
  }
  function validCoverTile(room, tx, ty) {
    if (tx < 3 || tx > 26 || ty < 4 || ty > 16) return false;
    if (onSpine(tx, ty)) return false;
    if (tget(room, tx, ty) !== 1) return false;
    if (room.occ[ty * GW + tx]) return false;
    return true;
  }
  function addProp(room, rng, type, tx, ty) {
    if (!validCoverTile(room, tx, ty)) return false;
    var x = tx * 16 + 8, y = ty * 16 + 12;
    room.props.push({ type: type, cover: false, upright: false, x: x, y: y, hp: type === 'keg' ? 1 : 2, maxHp: type === 'keg' ? 1 : 2, solid: true, dead: false, fuse: 0, hitT: 0, drops: [], bob: rng() * 5 });
    room.occ[ty * GW + tx] = 3;
    return true;
  }
  function placeProps(room, rng, p) {
    var patterns = [
      ['crate', 'crate', 'barrel', 'keg'], ['keg', 'keg', 'keg', 'crate'], ['barrel', 'barrel', 'crate', 'crate'],
      ['crate', 'keg', 'barrel'], ['keg', 'keg', 'crate', 'crate', 'barrel']
    ];
    var clusters = 2 + (rng() < 0.6 ? 1 : 0) + (room.type === 'vault' ? 1 : 0);
    var made = 0, tries = 0;
    while (made < clusters && tries < 90) {
      tries++;
      var cx = ri(rng, 4, 25), cy = ri(rng, 4, 15);
      if (!validCoverTile(room, cx, cy)) continue;
      var pat = patterns[Math.floor(rng() * patterns.length)], placed = 0;
      var offs = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [2, 0], [0, 2]];
      var flip = rng() < 0.5 ? 1 : -1;
      for (var i = 0; i < pat.length && i < offs.length; i++) {
        var ox = offs[i][0] * flip, oy = offs[i][1];
        if (addProp(room, rng, pat[i], cx + ox, cy + oy)) placed++;
      }
      if (placed) made++;
    }
    var crates = room.props.filter(function (q) { return q.type === 'crate'; });
    crates.forEach(function (c, i) {
      if (i === 0) c.drops = ['ammo'];
      else if (i === 1) c.drops = [rng() < 0.55 ? 'fruit' : 'coin'];
      else c.drops = [rng() < 0.7 ? 'coin' : null];
    });
    room.props.filter(function (q) { return q.type === 'barrel'; }).forEach(function (b) {
      var q = rng(); b.drops = [q < 0.55 ? 'coin' : q < 0.72 ? 'fruit' : q < 0.86 ? 'ammo' : null];
    });
  }
  /* Flippable cover: tables and wooden barricades start knocked over (low, non-blocking); a [B] press
     flips them upright into a solid shield that blocks enemy bullets and splinters under fire. */
  function addCover(room, rng, type, tx, ty) {
    if (!validCoverTile(room, tx, ty)) return false;
    var x = tx * 16 + 8, y = ty * 16 + 12;
    room.props.push({
      type: type, cover: true, upright: false, x: x, y: y, hw: type === 'table' ? 10 : 9, hh: type === 'table' ? 6 : 5,
      hp: 3, maxHp: 3, solid: false, dead: false, fuse: 0, hitT: 0, drops: [], bob: rng() * 5
    });
    room.occ[ty * GW + tx] = 3;
    return true;
  }
  function placeCover(room, rng) {
    var spots = [[13, 12], [16, 12], [13, 9], [16, 9], [12, 8], [17, 8], [12, 13], [17, 13], [11, 9], [18, 9], [11, 14], [18, 14], [9, 12], [20, 12], [9, 8], [20, 8]];
    var made = 0, want = 2 + (rng() < 0.5 ? 1 : 0) + (room.type === 'vault' ? 1 : 0), i, tx, ty;
    for (i = 0; i < spots.length && made < want; i++) {
      if (addCover(room, rng, (room.id + i) % 2 ? 'barricade' : 'table', spots[i][0], spots[i][1])) made++;
    }
    if (!made) {
      for (tx = 4; tx <= 25 && made < 1; tx += 3) for (ty = 5; ty <= 15 && made < 1; ty += 3) if (addCover(room, rng, 'table', tx, ty)) made++;
    }
  }
  /* Edge scenery: deterministic perimeter dressing (palms, ferns, shrubs, driftwood, moss trims, hanging vine curtains,
     ivy drapes, damp rims, corridor jambs — or charred deadwood, crags, fissures, ash ledges, vents on the Roar; frost-rimed
     pines, icicles, snow shelves, drift-ice rims, crags on the Frost). Non-blocking, outside the door lanes and spine. */
  function buildEdgeScenery(room, rng, biome, p) {
    room.edge = [];
    var isR = biome === 'roar', isF = biome === 'frost', tx, ty, i;
    if (!room.edge) room.edge = [];
    function used(x, y) {
      for (var q = 0; q < room.edge.length; q++) if (Math.abs(room.edge[q].x - x) < 11 && Math.abs(room.edge[q].y - y) < 9) return true;
      return false;
    }
    function doorLane(tx, ty) {
      if (room.doors.W !== undefined && tx <= 4 && ty >= 9 && ty <= 12) return true;
      if (room.doors.E !== undefined && tx >= 25 && ty >= 9 && ty <= 12) return true;
      if (room.doors.N !== undefined && ty <= 4 && tx >= 13 && tx <= 16) return true;
      if (room.doors.S !== undefined && ty >= 15 && tx >= 13 && tx <= 16) return true;
      return false;
    }
    function push(type, x, y, o, force) {
      o = o || {};
      x = Math.round(x); y = Math.round(y);
      if (!force && used(x, y)) return null;
      var e = { t: type, x: x, y: y, sy: o.sy !== undefined ? Math.round(o.sy) : y, ph: +(rng() * 6.28).toFixed(3), hang: !!o.hang, flat: !!o.flat, shadow: o.shadow || 0 };
      room.edge.push(e);
      return e;
    }
    function freeFloor(tx, ty) {
      return tx >= 1 && tx <= 28 && ty >= 2 && ty <= 18 && tget(room, tx, ty) === 1 && !room.occ[ty * GW + tx] && !onSpine(tx, ty) && !doorLane(tx, ty);
    }
    function shuffle(a) { for (var s = a.length - 1; s > 0; s--) { var j = Math.floor(rng() * (s + 1)), t = a[s]; a[s] = a[j]; a[j] = t; } return a; }
    var caps = [], faces = [], fringe = [], wet = [], bases = [];
    for (ty = 2; ty <= 18; ty++) for (tx = 1; tx <= 28; tx++) {
      var c = tget(room, tx, ty);
      if (c === 0) {
        if (tx === 1 || tx === 28) continue;
        if (isFaceTile(room, tx, ty)) {
          faces.push([tx, ty]);
          if (tget(room, tx, ty + 1) === 1 && ty + 1 <= 18) bases.push([tx, ty + 1]);
        } else caps.push([tx, ty]);
      } else if (c === 1) {
        if (!freeFloor(tx, ty)) continue;
        var up = tget(room, tx, ty - 1), dn = tget(room, tx, ty + 1), lf = tget(room, tx - 1, ty), rt = tget(room, tx + 1, ty);
        if (up === 0 || dn === 0 || lf === 0 || rt === 0 || tx <= 2 || tx >= 27 || ty <= 3 || ty >= 17) fringe.push([tx, ty]);
        if (up === 2 || up === 4 || dn === 2 || dn === 4 || lf === 2 || rt === 2 || lf === 4 || rt === 4) wet.push([tx, ty]);
      }
    }
    shuffle(caps); shuffle(faces); shuffle(fringe); shuffle(wet); shuffle(bases);
    function pick(arr) { return arr[Math.floor(rng() * arr.length)]; }
    function countT(type) { var c2 = 0; for (var q = 0; q < room.edge.length; q++) if (room.edge[q].t === type) c2++; return c2; }
    function ensure(type, list, o) {
      if (countT(type) > 0) return;
      o = o || {};
      var tries = list.concat(o.alt || []);
      for (var q = 0; q < tries.length; q++) {
        var tt = tries[q], px = tt[0] * 16 + 8, py = tt[1] * 16 + 12;
        if (o.hang) { if (push(type, px, tt[1] * 16 - 1, { hang: true, sy: (tt[1] + 1) * 16 + 1 }, true)) return; }
        else if (o.flat) { if (push(type, px, py, { flat: true, sy: 2 }, true)) return; }
        else if (tget(room, tt[0], tt[1]) === 0 || freeFloor(tt[0], tt[1])) {
          if (push(type, px, py, { shadow: o.shadow || 0 }, true)) { if (tget(room, tt[0], tt[1]) === 1) room.occ[tt[1] * GW + tt[0]] = 5; return; }
        }
      }
    }
    var n, t, x, y;
    if (!isR && !isF) {
      /* Plenty / Ancient: palm clusters + ferns + shrubs + driftwood + mossy trims on the perimeter, vine curtains and ivy drapes on cliffs and ruins, damp rims over tide pools, stone jambs at corridor mouths. */
      for (i = 0, n = 0; i < caps.length && n < 10; i++) {
        tx = caps[i][0]; ty = caps[i][1]; x = tx * 16 + 8 + Math.round(rng() * 4 - 2); y = ty * 16 + 12;
        var r = rng();
        t = r < 0.24 ? 'palmCluster' : r < 0.48 ? 'shrub' : r < 0.66 ? 'fernClump' : r < 0.80 ? 'driftCluster' : 'mossTrim';
        if (push(t, x, y, { shadow: t === 'palmCluster' ? 13 : t === 'shrub' ? 10 : t === 'fernClump' ? 8 : t === 'driftCluster' ? 9 : 7 })) n++;
      }
      for (i = 0, n = 0; i < fringe.length && n < 8; i++) {
        tx = fringe[i][0]; ty = fringe[i][1]; x = tx * 16 + 8 + Math.round(rng() * 6 - 3); y = ty * 16 + 12;
        var r2 = rng();
        t = r2 < 0.30 ? 'fernClump' : r2 < 0.46 ? 'shrub' : r2 < 0.66 ? 'mossTrim' : r2 < 0.84 ? 'driftCluster' : 'palmCluster';
        if (push(t, x, y, { shadow: t === 'palmCluster' ? 12 : t === 'shrub' ? 10 : t === 'fernClump' ? 8 : t === 'driftCluster' ? 9 : 6 })) { room.occ[ty * GW + tx] = 5; n++; }
      }
      for (i = 0, n = 0; i < faces.length && n < 9; i++) {
        tx = faces[i][0]; ty = faces[i][1]; x = tx * 16 + 8 + Math.round(rng() * 4 - 2);
        t = rng() < 0.55 ? 'vineCurtain' : 'ivyDrape';
        if (push(t, x, ty * 16 - 1, { hang: true, sy: (ty + 1) * 16 + 1 })) n++;
      }
      for (i = 0, n = 0; i < wet.length && n < 5; i++) {
        tx = wet[i][0]; ty = wet[i][1];
        if (push('rimDamp', tx * 16 + 8, ty * 16 + 5, { flat: true, sy: 1 })) n++;
      }
      /* corridor-mouth shoulder stones (two flanking jambs per doorway, interior tiles only) */
      var fl = { N: [[12, 4], [17, 4], [12, 2], [17, 2]], S: [[12, 16], [17, 16]], W: [[2, 8], [2, 13], [4, 8], [4, 13]], E: [[27, 8], [27, 13], [25, 8], [25, 13]] };
      var dk = ['N', 'S', 'W', 'E'];
      for (var d0 = 0; d0 < dk.length; d0++) {
        if (room.doors[dk[d0]] === undefined) continue;
        var fp = fl[dk[d0]], made = 0;
        for (i = 0; i < fp.length && made < 2; i++) {
          tx = fp[i][0]; ty = fp[i][1];
          if (!freeFloor(tx, ty)) continue;
          if (push('mossTrim', tx * 16 + 8, ty * 16 + 12, { shadow: 6 })) { room.occ[ty * GW + tx] = 5; made++; }
        }
      }
      ensure('palmCluster', caps, { shadow: 13, alt: fringe }); ensure('shrub', caps, { shadow: 10, alt: fringe }); ensure('mossTrim', caps, { shadow: 7, alt: fringe });
      ensure('fernClump', fringe, { shadow: 8, alt: caps }); ensure('driftCluster', fringe, { shadow: 9, alt: caps });
      ensure('vineCurtain', faces, { hang: true }); ensure('ivyDrape', faces, { hang: true });
      ensure('rimDamp', wet, { flat: true });
    } else if (isR) {
      /* Devil's Roar: basalt crags, ember-tipped deadwood, ash-draped ledges, steaming vents on the ledges and dead roots at cliff feet; glowing fissures on the margin floor. No green. */
      for (i = 0, n = 0; i < caps.length && n < 9; i++) {
        tx = caps[i][0]; ty = caps[i][1]; x = tx * 16 + 8 + Math.round(rng() * 4 - 2); y = ty * 16 + 12;
        var rr = rng();
        t = rr < 0.42 ? 'crag' : rr < 0.76 ? 'deadwood' : 'ashLedge';
        if (push(t, x, y, { shadow: t === 'crag' ? 12 : t === 'deadwood' ? 10 : 11 })) n++;
      }
      for (i = 0, n = 0; i < fringe.length && n < 8; i++) {
        tx = fringe[i][0]; ty = fringe[i][1]; x = tx * 16 + 8 + Math.round(rng() * 6 - 3); y = ty * 16 + 12;
        var rr2 = rng();
        t = rr2 < 0.34 ? 'ashLedge' : rr2 < 0.56 ? 'deadwood' : rr2 < 0.76 ? 'edgeVent' : 'crag';
        if (push(t, x, y, { shadow: t === 'deadwood' ? 10 : t === 'crag' ? 11 : t === 'ashLedge' ? 11 : 0 })) {
          if (t !== 'edgeVent') { room.occ[ty * GW + tx] = 5; n++; }
        }
      }
      for (i = 0, n = 0; i < bases.length && n < 4; i++) {
        tx = bases[i][0]; ty = bases[i][1];
        if (!freeFloor(tx, ty)) continue;
        if (push('deadwood', tx * 16 + 8, ty * 16 + 14, { shadow: 10 })) { room.occ[ty * GW + tx] = 5; n++; }
      }
      for (i = 0, n = 0; i < fringe.length && n < 5; i++) {
        tx = fringe[i][0]; ty = fringe[i][1];
        if (push('fissure', tx * 16 + 8 + Math.round(rng() * 6 - 3), ty * 16 + 12, { flat: true, sy: 2 })) n++;
      }
      ensure('crag', caps, { shadow: 12, alt: fringe }); ensure('deadwood', caps, { shadow: 10, alt: fringe }); ensure('ashLedge', caps, { shadow: 11, alt: fringe });
      ensure('edgeVent', fringe, { shadow: 0, alt: caps }); ensure('fissure', fringe, { flat: true, alt: caps });
    } else {
      /* Frozen Frontier: frost-rimed pine clusters, snow-packed rock shelves and faceted crags on the ledges; icicle curtains on overhangs; drift-ice rims along channel edges. No green. */
      for (i = 0, n = 0; i < caps.length && n < 9; i++) {
        tx = caps[i][0]; ty = caps[i][1]; x = tx * 16 + 8 + Math.round(rng() * 4 - 2); y = ty * 16 + 12;
        var rf = rng();
        t = rf < 0.42 ? 'pineCluster' : rf < 0.76 ? 'frostCrag' : 'snowShelf';
        if (push(t, x, y, { shadow: t === 'pineCluster' ? 12 : t === 'frostCrag' ? 11 : 12 })) n++;
      }
      for (i = 0, n = 0; i < faces.length && n < 9; i++) {
        tx = faces[i][0]; ty = faces[i][1]; x = tx * 16 + 8 + Math.round(rng() * 4 - 2);
        if (push('icicleCurtain', x, ty * 16 - 1, { hang: true, sy: (ty + 1) * 16 + 1 })) n++;
      }
      for (i = 0, n = 0; i < fringe.length && n < 8; i++) {
        tx = fringe[i][0]; ty = fringe[i][1]; x = tx * 16 + 8 + Math.round(rng() * 6 - 3); y = ty * 16 + 12;
        var rf2 = rng();
        t = rf2 < 0.34 ? 'snowShelf' : rf2 < 0.58 ? 'driftIce' : rf2 < 0.78 ? 'frostCrag' : 'pineCluster';
        if (push(t, x, y, { shadow: t === 'pineCluster' ? 12 : t === 'frostCrag' ? 11 : 12 })) { room.occ[ty * GW + tx] = 5; n++; }
      }
      for (i = 0, n = 0; i < wet.length && n < 4; i++) {
        tx = wet[i][0]; ty = wet[i][1];
        if (push('driftIce', tx * 16 + 8, ty * 16 + 12, { shadow: 0 })) n++;
      }
      ensure('pineCluster', caps, { shadow: 12, alt: fringe }); ensure('frostCrag', caps, { shadow: 11, alt: fringe }); ensure('snowShelf', caps, { shadow: 12, alt: fringe });
      ensure('icicleCurtain', faces, { hang: true }); ensure('driftIce', wet, { shadow: 0, alt: fringe });
    }
  }
  function pickSpawns(room, rng, n) {
    var cands = [];
    for (var ty = 4; ty <= 16; ty++) for (var tx = 3; tx <= 26; tx++) {
      if (tget(room, tx, ty) !== 1) continue;
      if (room.occ[ty * GW + tx]) continue;
      var dxc = tx - 14.5, dyc = ty - 10.5;
      if (dxc * dxc + dyc * dyc < 12) continue;
      cands.push([tx, ty]);
    }
    for (var s = cands.length - 1; s > 0; s--) { var k = Math.floor(rng() * (s + 1)), tmp = cands[s]; cands[s] = cands[k]; cands[k] = tmp; }
    var out = [];
    for (var i = 0; i < cands.length && out.length < n; i++) {
      var c = cands[i], ok = true;
      for (var j = 0; j < out.length; j++) if (Math.abs(c[0] - out[j].tx) < 3 && Math.abs(c[1] - out[j].ty) < 3) { ok = false; break; }
      if (ok) out.push({ tx: c[0], ty: c[1], x: c[0] * 16 + 8 + (rng() * 6 - 3), y: c[1] * 16 + 10 + (rng() * 4 - 2) });
    }
    return out;
  }
  function shrineSpot(room) {
    var cand = [[17, 8], [12, 7], [17, 13], [12, 13], [8, 8], [21, 8], [8, 13], [21, 13], [10, 12], [19, 12], [6, 7], [22, 7]];
    for (var i = 0; i < cand.length; i++) {
      var tx = cand[i][0], ty = cand[i][1];
      if (tget(room, tx, ty) !== 1 || room.occ[ty * GW + tx]) continue;
      return { x: tx * 16 + 8, y: ty * 16 + 11, tx: tx, ty: ty };
    }
    return { x: 17 * 16 + 8, y: 8 * 16 + 11, tx: 17, ty: 8 };
  }
  function buildRooms(graph, seedNum, tier, quest, biome, scenic) {
    var rooms = [], prevArch = '';
    for (var id = 0; id < graph.count; id++) {
      var n = graph.nodes[id];
      var rng = makeRng((seedNum ^ Math.imul(id + 1, 2654435761)) >>> 0);
      var room = {
        id: id, gx: n.gx, gy: n.gy, depth: n.depth, doors: n.doors, lock: n.lock ? Object.assign({}, n.lock) : {},
        type: n.type, hazard: !!n.hazard, cleared: false, visited: false, active: false, gates: false, wasLocked: false,
        tiles: new Uint8Array(GW * GH), occ: new Uint8Array(GW * GH),
        solids: [], decor: [], ground: [], steps: [], lights: [], props: [], enemies: [], pickups: [],
        hazardTiles: [], hazardSet: {}, bridgeTiles: [], bridgeSet: {}, spawnDefs: [],
        shrine: null, payoff: null, payoffPos: null, spring: null, bg: null, light: null, template: '', title: '',
        faceSet: null, decals: [], edge: []
      };
      var pal = BIOMES[biome] || BIOMES.ancient;
      var arch;
      if (scenic && ARCH[scenic]) arch = scenic;
      else {
        var pool = archPool(biome);
        if (room.type === 'hazard') {
          var hz = pool.filter(function (a) { return ARCH[a].hazardRoom; });
          arch = hz[Math.floor(rng() * hz.length)] || pool[0];
        } else {
          var opts = pool.filter(function (a) { return a !== prevArch; });
          if (!opts.length) opts = pool;
          arch = opts[Math.floor(rng() * opts.length)];
          if (room.type === 'shrine' && biome === 'frost') arch = 'glacial_cave';
          if (room.type === 'shrine' && biome !== 'roar' && biome !== 'frost' && rng() < 0.5) arch = 'hillside';
        }
        if (ARCH[arch].biomes.indexOf(biome) < 0) arch = pool[0];
      }
      room.template = arch; room.title = archLabel(arch); prevArch = arch;
      carveBase(room);
      (BUILDERS[arch] || buildCoastalCove)(room, rng, pal, tiles());
      if (room.type === 'shrine') {
        var sp = shrineSpot(room);
        room.shrine = { x: sp.x, y: sp.y, used: false };
        room.occ[sp.ty * GW + sp.tx] = 4;
      }
      finalizeRoom(room);
      placeProps(room, rng, pal);
      placeCover(room, rng);
      buildEdgeScenery(room, rng, biome, pal);
      if (room.type === 'vault') {
        room.payoffPos = { x: 240, y: 172 };
        if (tget(room, 15, 10) === 0) room.payoffPos = null;
      }
      /* enemy spawns */
      room.spawnDefs = pickSpawns(room, rng, 6);
      var count = enemyCount(room, rng, tier);
      for (var ei = 0; ei < count; ei++) {
        var base = room.spawnDefs[ei % room.spawnDefs.length] || { x: 100 + (ei * 53) % 180, y: 120 + (ei * 37) % 80 };
        var ex = clamp(base.x + (rng() * 12 - 6), 40, 440), ey = clamp(base.y + (rng() * 12 - 6), 56, 286);
        var kind = pickKind(room, rng, ei, tier);
        var variant = 'plain', vr = rng();
        if (tier >= 2) { if (vr < 0.22) variant = 'gilded'; else if (vr < 0.40) variant = 'shadow'; }
        if (tier >= 3) { if (vr < 0.28) variant = 'gilded'; else if (vr < 0.52) variant = 'shadow'; }
        room.enemies.push(makeEnemy(kind, variant, ex, ey, rng));
      }
      if (room.type === 'vault' && quest === 'bounty') room.enemies.push(makeEnemy('captain', 'gilded', 240, 112, rng));
      if (room.type === 'alcove') {
        room.pickups.push({ type: 'fruit', x: 240, y: 150, t: 0 });
        room.pickups.push({ type: 'coin', val: 2, x: 220, y: 182, t: 0 });
        room.pickups.push({ type: 'coin', val: 2, x: 260, y: 182, t: 0 });
        room.pickups.push({ type: 'ammo', val: 3, x: 240, y: 204, t: 0 });
      }
      rooms.push(room);
    }
    return rooms;
  }
  /* ------------------------------------------------------------ runtime state */
  var S = {
    open: false, phase: 'closed', t: 0, rt: 0, biome: 'ancient', tier: 1, islandId: '', islandName: '', quest: 'dig', questName: '', seed: '', seedNum: 0,
    graph: null, rooms: null, roomId: -1, room: null, P: null, gold: 0, clearedCount: 0, result: null,
    keys: {}, hnav: {}, ptr: {}, touchBtn: { a: false, b: false, roll: false },
    stick: { x: 0, y: 0, active: false, ox: 0, oy: 0, tx: 0, ty: 0, id: -1, r: 38 },
    aim: { x: 0, y: 0, drag: false, hold: false, auto: false, id: -1, ox: 0, oy: 0 },
    mouse: { x: 240, y: 176, ok: false }, aimMode: 'move', fireKey: false, mouseFire: false, coverBlocks: 0,
    parts: [], rings: [], slashes: [], pb: [], eb: [], timers: [],
    hitstop: 0, shake: 0, flash: 0, wipe: 0, toast: '', toastT: 0, toastDur: 1.8, msg: '', msgT: 0, lockMsgT: 0,
    muzzle: 0, camX: 240, lastA: 0, pendingDoor: null, opts: {}, mode: 'rail', scenic: '',
    gv: null, gvFx: [], lootPulled: 0
  };
  var gba = null, gctx = null, hudCv = null, hctx2 = null, viewCv = null, vctx = null, deckCv = null;
  function gbaCanvas() {
    if (!gba) { gba = cv(W, H); gctx = gc(gba); }
    return gba;
  }
  function hudCanvas() {
    if (!hudCv) { hudCv = cv(W, H); hctx2 = gc(hudCv); }
    return hudCv;
  }
  function viewCanvas() {
    if (!viewCv) { viewCv = cv(480, 704); vctx = gc(viewCv); }
    return viewCv;
  }

  function emit(x, y, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      if (S.parts.length > 190) S.parts.splice(0, S.parts.length - 190);
      var a = o.angle === undefined ? Math.random() * Math.PI * 2 : o.angle + (Math.random() - 0.5) * (o.spread || 1.4);
      var sp = (o.speed || 40) * (0.45 + Math.random());
      var l = (o.life || 0.5) * (0.7 + Math.random() * 0.6);
      S.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        g: o.g === undefined ? 180 : o.g, l: l, m: l,
        c: o.cols ? o.cols[(Math.random() * o.cols.length) | 0] : '#d9b26a', s: o.big ? 2 : 1
      });
    }
  }
  function updateParts(dt) {
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.l -= dt;
      if (p.l <= 0) { S.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.g > 0) p.vx *= 0.96;
    }
  }
  function updateRings(dt) {
    for (var i = S.rings.length - 1; i >= 0; i--) {
      var r = S.rings[i]; r.t += dt; if (r.t >= r.dur) S.rings.splice(i, 1);
    }
  }
  function setMsg(m, t) { S.msg = m; S.msgT = t || 1.6; }
  function setToast(m, t) { S.toast = m; S.toastDur = t || 1.9; S.toastT = S.toastDur; }
  function delay(t, fn) { S.timers.push({ t: t, fn: fn }); }
  function addDecal(room, type, x, y, v) {
    if (!room) return;
    if (!room.decals) room.decals = [];
    if (room.decals.length > 90) room.decals.shift();
    room.decals.push({ t: type, x: Math.round(x), y: Math.round(y), v: v || 0 });
  }

  function countCleared() { if (!S.rooms) return 0; var n = 0; for (var i = 0; i < S.rooms.length; i++) if (S.rooms[i].cleared) n++; return n; }
  function aliveEnemies(room) { var n = 0; if (!room) return 0; for (var i = 0; i < room.enemies.length; i++) if (!room.enemies[i].dead) n++; return n; }
  function doorGate(room, dir) {
    if (!room || !room.doors || room.doors[dir] === undefined) return 'none';
    if (room.gates) return 'gates';
    if (room.lock && room.lock[dir] > 0 && S.clearedCount < room.lock[dir]) return 'locked';
    return 'open';
  }
  function inHazard(room, x, y) {
    if (!room) return false;
    var tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    if (tx < 0 || ty < 0 || tx >= GW || ty >= GH) return false;
    return room.tiles[ty * GW + tx] === 2;
  }
  function bumpLock(room, dir) {
    if (S.lockMsgT > 0) return;
    var need = (room.lock && room.lock[dir]) || 0, left = Math.max(1, need - S.clearedCount);
    setMsg('SEALED BY A BRASS LOCK - CLEAR ' + left + ' MORE ROOM' + (left === 1 ? '' : 'S'));
    S.lockMsgT = 1.4; sfx('error');
  }
  function bumpGates(room, dir) {
    if (S.lockMsgT > 0) return;
    setMsg('GRATES SEALED - CLEAR THE ROOM'); S.lockMsgT = 1.2;
  }
  function roomTitle(room) {
    if (room.type === 'vault') return S.quest === 'bounty' ? "CAPTAIN'S VAULT" : S.quest === 'dig' ? 'BURIED VAULT' : S.quest === 'riddle' ? 'CIPHER VAULT' : 'ANCIENT VAULT';
    if (room.type === 'shrine') return 'CAMPFIRE SHRINE';
    if (room.type === 'alcove') return 'LOOT ALCOVE';
    return archLabel(room.template);
  }
  function ensurePayoff(room, fx) {
    if (!room || room.type !== 'vault') return;
    if (!room.payoff) {
      var pp = room.payoffPos || { x: 240, y: 172 };
      room.payoff = { x: pp.x, y: pp.y, kind: S.quest, revealed: true, claimed: false, t: 0 };
      if (fx) { sfx('map'); S.flash = Math.max(S.flash, 0.08); emit(room.payoff.x, room.payoff.y, 16, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 60, up: 30, g: 40, life: 0.7 }); }
    } else room.payoff.revealed = true;
  }
  function hideDom() {
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = 'none';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = 'none';
    var tr = document.getElementById('topRight'); if (tr) tr.style.display = 'none';
  }
  function restoreChromeNow() {
    var g = (window.Game && Game.g) ? Game.g : null;
    var dio = !!(g && g.mode === 'diorama' && window.IslandDiorama && IslandDiorama.active && IslandDiorama.active());
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = dio ? 'none' : '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = dio ? 'none' : '';
    var tr = document.getElementById('topRight'); if (tr) tr.style.display = dio ? 'none' : '';
    if (window.IslandDiorama && IslandDiorama.chrome) { try { IslandDiorama.chrome(); } catch (e) { } }
  }

  /* ------------------------------------------------------------ run lifecycle */
  function startRun(opts) {
    opts = opts || {};
    var cfg = islandConfig(opts.islandId || '', opts);
    if (!cfg) cfg = islandConfig('chicken', opts);
    S.opts = opts;
    S.tier = clamp(cfg.tier | 0, 1, 3);
    S.biome = BIOMES[cfg.biome] ? cfg.biome : 'ancient';
    S.islandId = cfg.islandId; S.islandName = cfg.islandName;
    S.quest = cfg.quest || 'dig'; S.questName = cfg.questName || QUEST_TITLE[S.quest] || 'EXPEDITION';
    S.scenic = (opts.scenic && ARCH[opts.scenic]) ? opts.scenic : '';
    S.seed = String(cfg.seed || S.islandId) + '|' + S.quest;
    S.seedNum = hashStr(S.seed);
    S.graph = generateGraph(S.seed, S.tier);
    S.rooms = buildRooms(S.graph, S.seedNum, S.tier, S.quest, S.biome, S.scenic);
    S.t = 0; S.rt = 0; S.phase = 'play'; S.hitstop = 0; S.shake = 0; S.flash = 0; S.wipe = 0.12;
    S.parts = []; S.rings = []; S.slashes = []; S.pb = []; S.eb = []; S.timers = [];
    S.keys = {}; S.hnav = {}; S.ptr = {}; S.touchBtn = { a: false, b: false, roll: false };
    S.stick = { x: 0, y: 0, active: false, ox: 0, oy: 0, tx: 0, ty: 0, id: -1, r: 38 };
    S.aim = { x: 0, y: 0, drag: false, hold: false, auto: false, id: -1, ox: 0, oy: 0 };
    S.mouse = { x: 240, y: 176, ok: false }; S.aimMode = 'move'; S.fireKey = false; S.mouseFire = false; S.coverBlocks = 0;
    S.lastA = 0; S.pendingDoor = null; S.lockMsgT = 0; S.muzzle = 0;
    S.gun = gunFromSave(); S.muzzleGun = gunSpec(S.gun).id;
    S.sword = swordFromSave(); resetSwordState();
    S.swordFindsPending = {}; S.swordVaultFind = null; S.lastSwordDrop = null;
    resetGunState(); S.lootPulled = 0;
    S.gunFindsPending = {}; S.vaultFind = null; S.vaultFindPicked = false; S.lastDrop = null;
    S.gold = 0; S.clearedCount = 0; S.result = null; S.camX = 240;
    S.toast = S.islandName; S.toastT = 1.8; S.toastDur = 1.8; S.msg = ''; S.msgT = 0;
    S.P = {
      x: 240, y: 198, fx: 0, fy: 1, ax: 0, ay: 1, face: 1, hearts: 4, maxHp: 4, ammo: 8, maxAmmo: 12,
      inv: 0.5, roll: 0, rollDir: { x: 0, y: 1 }, rollCd: 0, iframe: 0, rec: 0, rollCount: 0, iframeSaves: 0, trail: [],
      atk: 0, atkDur: 0.2, atkCd: 0, combo: 0, comboT: 0,
      walk: 0, shootCd: 0, digT: 0, kx: 0, ky: 0, safeX: 240, safeY: 198, gun: S.gun, gunKick: 0, gunFlash: 0.45, sightT: 0, parryT: 0, sword: S.sword
    };
    try { var cnv = document.getElementById('screen'); if (cnv) cnv.style.cursor = 'crosshair'; } catch (e0) { }
    S.open = true;
    hideDom();
    S.roomId = -1; S.room = null;
    enterRoom(S.graph.entryId, null);
  }
  function cleanup() {
    S.open = false; S.phase = 'closed'; S.room = null; S.roomId = -1; S.result = null; S.arenaOn = 0; S.arenaWin = 0;
    S.parts = []; S.rings = []; S.slashes = []; S.pb = []; S.eb = []; S.timers = [];
    S.keys = {}; S.hnav = {}; S.ptr = {}; S.touchBtn = { a: false, b: false, roll: false };
    S.stick = { x: 0, y: 0, active: false, ox: 0, oy: 0, tx: 0, ty: 0, id: -1, r: 38 };
    S.aim = { x: 0, y: 0, drag: false, hold: false, auto: false, id: -1, ox: 0, oy: 0 };
    S.fireKey = false; S.mouseFire = false;
    try { var cnv = document.getElementById('screen'); if (cnv) cnv.style.cursor = ''; } catch (e0) { }
  }
  function restartRun() { startRun(S.opts || {}); }
  function leaveToIsland() {
    if (window.Extras && Extras.active && Extras.active() && Extras.current && Extras.current() === 'dungeon') Extras.close('play');
    else { cleanup(); restoreChromeNow(); }
  }
  var DOOR_GRATE = {
    N: { x: 224, y: 0, w: 32, h: 32 }, S: { x: 224, y: 304, w: 32, h: 16 },
    W: { x: 0, y: 160, w: 16, h: 32 }, E: { x: 464, y: 160, w: 16, h: 32 }
  };
  var DOOR_SPOT = { N: [240, 40], S: [240, 290], W: [30, 176], E: [450, 176] };
  function slamDust(room) {
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i]; if (room.doors[d] === undefined) continue;
      var pos = DOOR_GRATE[d];
      var cx = pos.x + pos.w / 2, cy = pos.y + pos.h / 2;
      emit(cx, Math.max(36, Math.min(290, cy)), 8, { cols: ['#c8b89a', '#8a7a62', '#efe3c6'], speed: 34, up: 8, g: 60, life: 0.45 });
    }
  }
  function enterRoom(id, fromDir, preCleared) {
    var room = S.rooms[id]; if (!room) return;
    var P = S.P;
    S.roomId = id; S.room = room; room.visited = true;
    S.pendingDoor = null; S.pb = []; S.eb = []; S.slashes = []; S.rings = [];
    resetGunState(); resetSwordState();
    /* melee timers and combo state never cross a room boundary */
    P.parryT = 0; P.combo = 0; P.comboT = 0;
    if (fromDir) { var pos = ARRIVE[fromDir]; P.x = pos[0]; P.y = pos[1]; }
    else { P.x = 240; P.y = 198; }
    P.safeX = P.x; P.safeY = P.y; P.kx = 0; P.ky = 0; P.roll = 0; P.iframe = 0; P.rec = 0; P.trail = [];
    S.camX = clamp(P.x, 120, 360);
    if (preCleared) {
      room.cleared = true; room.gates = false; room.active = false;
      for (var e0 = 0; e0 < room.enemies.length; e0++) room.enemies[e0].dead = true;
      if (room.type === 'vault') ensurePayoff(room, false);
    }
    if (!room.cleared && room.enemies.length && aliveEnemies(room) > 0) {
      room.gates = true; room.active = true;
      var idx = 0;
      for (var i = 0; i < room.enemies.length; i++) {
        var e = room.enemies[i]; if (e.dead) continue;
        e.spawnT = 0.72 + idx * 0.09; e.state = 'spawn'; e.stT = 0;
        e.cd = e.kind === 'marksman' ? 0.85 + (idx % 3) * 0.22 : e.kind === 'runner' ? 0.5 : 0.45;
        e.fuse = 2.4; e.kx = 0; e.ky = 0; e.hitT = 0; e.flashT = 0; idx++;
      }
      if (!room.wasLocked) {
        room.wasLocked = true; S.shake = Math.max(S.shake, 4);
        sfx('boom'); delay(0.05, function () { sfx('clunk'); });
        slamDust(room); setMsg('GRATES SEALED - CLEAR THE ROOM', 1.9);
      }
    } else if (!room.cleared) {
      room.cleared = true; room.gates = false; room.active = false;
      if (room.type === 'vault') ensurePayoff(room, false);
    } else {
      room.gates = false;
      if (room.type === 'vault') ensurePayoff(room, false);
    }
    S.clearedCount = countCleared();
    setToast(roomTitle(room), 1.9);
    /* on-foot room entry: a live bounty captain opens the boss arena; warp() (fromDir falsy) never triggers */
    if (fromDir && S.phase === 'play' && !room.cleared && window.Minigame && Minigame.openBoss) {
      for (var ca = 0; ca < room.enemies.length; ca++) {
        var ce = room.enemies[ca];
        if (!ce.dead && ce.kind === 'captain') { startCaptainArena(room, ce); break; }
      }
    }
  }
  function startCaptainArena(room, cap) {
    S.arenaOn = 1; S.arenaWin = 0;
    var variant = cap.variant === 'shadow' || cap.variant === 'ashen' ? cap.variant : 'gilded';
    var biome = BIOMES[S.biome] ? S.biome : 'ancient';
    var reward = 80 + (S.tier | 0) * 40;
    try {
      Minigame.openBoss({
        variant: variant, region: S.biome, biome: biome, name: 'THE DUNGEON CAPTAIN', reward: reward,
        onWin: function () { S.arenaWin = 1; return reward; },
        onLose: function () { S.arenaWin = 0; },
        onClose: function () {
          S.arenaOn = 0;
          if (!S.open || !S.room) return;
          if (S.arenaWin) {
            S.arenaWin = 0;
            var r = S.room;
            for (var i = 0; i < r.enemies.length; i++) { var e = r.enemies[i]; if (!e.dead) { e.dead = true; e.hp = 0; } }
            if (window.Crew && Crew.addPersonal) { try { Crew.addPersonal(reward); } catch (e0) { } }
            if (window.Extras && Extras.guildXp) { try { Extras.guildXp('souls', 80); } catch (e1) { } }
            roomCleared(r);
          } else {
            S.arenaWin = 0;
            defeat();
          }
        }
      });
    } catch (e) { S.arenaOn = 0; }
  }
  function dropClearLoot(room) {
    var n = 2 + S.tier + (room.type === 'vault' ? 2 : 0);
    for (var i = 0; i < n; i++) {
      var x = 240, y = 190, ok = false;
      for (var t = 0; t < 14; t++) {
        x = 240 + (Math.random() * 2 - 1) * 52; y = 180 + (Math.random() * 2 - 1) * 38;
        if (!inHazard(room, x, y) && !tileSolid(room, x, y) && !solidAt(room, x, y, 10)) { ok = true; break; }
      }
      if (!ok) { x = 240; y = 192; }
      room.pickups.push({ type: 'coin', val: 1 + ((Math.random() * 2) | 0), x: x, y: y, t: 0 });
    }
    if (Math.random() < (room.type === 'vault' ? 0.9 : 0.4)) room.pickups.push({ type: 'fruit', x: 220, y: 196, t: 0 });
    if (Math.random() < (room.type === 'vault' ? 0.9 : 0.4)) room.pickups.push({ type: 'ammo', val: 3, x: 262, y: 196, t: 0 });
  }
  function solidAt(room, x, y, pad) {
    pad = pad || 0;
    for (var i = 0; i < room.solids.length; i++) { var s = room.solids[i]; var hw = (s.hw || 7) + pad, hh = (s.hh || 7) + pad; if (Math.abs(x - s.x) < hw && Math.abs(y - s.y) < hh) return true; }
    for (var j = 0; j < room.props.length; j++) { var p = room.props[j]; if (!p.dead && p.solid && Math.abs(x - p.x) < 7 + pad && Math.abs(y - p.y) < 7 + pad) return true; }
    return false;
  }
  function roomCleared(room) {
    if (!room || room.cleared) return;
    room.cleared = true; room.gates = false; room.active = false;
    S.clearedCount = countCleared();
    weaveClearTandem();
    sfx('chest'); delay(0.12, function () { sfx('coin'); });
    setMsg('ROOM CLEARED', 1.5);
    S.flash = Math.max(S.flash, 0.07);
    dropClearLoot(room);
    if (room.type === 'vault') {
      ensurePayoff(room, true);
      if (!room.vaultFindId) {
        var vf = findDrop('vault', room.payoff ? room.payoff.x - 30 : 210, room.payoff ? room.payoff.y + 14 : 186);
        if (vf) { room.vaultFindId = vf.id; S.vaultFind = vf.id; }
      }
      if (!room.swordFindId) {
        var vsf = findSwordDrop('vault', room.payoff ? room.payoff.x + 30 : 270, room.payoff ? room.payoff.y + 14 : 186);
        if (vsf) { room.swordFindId = vsf.id; S.swordVaultFind = vsf.id; }
      }
    }
    checkUnlocks();
  }
  function checkUnlocks() {
    for (var i = 0; i < S.rooms.length; i++) {
      var r = S.rooms[i]; if (!r.lock) continue;
      for (var k in r.lock) {
        if (!r.lock.hasOwnProperty(k)) continue;
        var need = r.lock[k]; if (S.clearedCount < need) continue;
        var nid = r.doors[k]; delete r.lock[k];
        if (nid !== undefined) {
          var nb = S.rooms[nid], od = DIRS[k].opp; if (nb && nb.lock) delete nb.lock[od];
          var sp = DOOR_GRATE[k]; if (r === S.room) { emit(sp.x + sp.w / 2, sp.y + sp.h / 2, 8, { cols: ['#d4a84f', '#fff6d8'], speed: 40, up: 10, g: 80, life: 0.45 }); }
        }
        if (r === S.room) { setMsg('BRASS LOCK RELEASED', 1.6); sfx('clunk'); }
      }
    }
  }
  function checkRoomClear(room) {
    if (!room || room.cleared || !room.active) return;
    if (room.enemies.length && aliveEnemies(room) === 0) roomCleared(room);
  }
  function payLine() {
    if (S.quest === 'dig') return 'X-MARKS-THE-SPOT CLAIMED';
    if (S.quest === 'bounty') return 'CAPTAIN DEFEATED - BOUNTY CLAIMED';
    if (S.quest === 'riddle') return 'BRASS CIPHER SOLVED';
    return 'ANCIENT CACHE OPENED';
  }
  function finishClaim() {
    var room = S.room, po = room && room.payoff; if (!po || po.claimed) return;
    po.claimed = true;
    var base = S.tier === 1 ? 90 : S.tier === 2 ? 160 : 280;
    var total = base + S.gold + (S.quest === 'bounty' ? 40 : 0);
    S.result = {
      kind: 'complete', title: 'EXPEDITION COMPLETE', reward: total,
      lines: [payLine(), 'ROOMS CLEARED ' + countCleared() + '/' + S.graph.count]
    };
    if (S.vaultFind && window.GunVariants) {
      var vfind = GunVariants.get(S.vaultFind);
      if (vfind) {
        if (!GunVariants.isOwned(vfind.id)) { GunVariants.addOwned(vfind.id); GunVariants.noteFind(); }
        S.result.vaultFind = vfind.id;
        S.result.lines.push('VAULT FIND: ' + vfind.name);
        toast('VAULT FIND: ' + vfind.name, 'gold');
      }
    } else if (window.GunVariants && Math.random() < 0.35) {
      /* ordinary payoff chests can also hide a gun variant find (goes straight into the ledger) */
      var cfind = GunVariants.grantFind('chest', S.tier | 0);
      if (cfind) { S.result.chestFind = cfind.id; S.result.lines.push('CHEST FIND: ' + cfind.name); }
    }
    if (S.swordVaultFind && window.SwordVariants) {
      var sfind = SwordVariants.get(S.swordVaultFind);
      if (sfind) {
        if (!SwordVariants.isOwned(sfind.id)) { SwordVariants.addOwned(sfind.id); SwordVariants.noteFind(); }
        S.result.vaultSwordFind = sfind.id;
        S.result.lines.push('VAULT BLADE: ' + sfind.name);
        toast('VAULT BLADE: ' + sfind.name, 'gold');
      }
    } else if (window.SwordVariants && Math.random() < 0.35) {
      var csf = SwordVariants.grantFind('chest', S.tier | 0);
      if (csf) { S.result.chestSwordFind = csf.id; S.result.lines.push('CHEST BLADE: ' + csf.name); }
    }
    S.phase = 'result'; S.rt = 0; S.flash = 0.14; S.shake = 3;
    sfx('chest'); delay(0.14, function () { sfx('coin'); });
    emit(po.x, po.y - 8, 26, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 95, up: 40, g: 120, life: 0.8, big: true });
    try {
      if (window.Crew && Crew.addPersonal) Crew.addPersonal(total);
      else if (window.Game && Game.g) Game.g.gold += total;
      if (window.Extras) { Extras.guildXp(S.quest === 'bounty' ? 'souls' : 'hoarders', 45 + S.tier * 20); Extras.stat('journal', 1); }
      if (window.Ammo && Ammo.add) Ammo.add(1);
      if (S.quest === 'dig' && window.Game && Game.completeMapAt) Game.completeMapAt(S.islandId);
    } catch (e) { }
    toast('EXPEDITION COMPLETE  +' + total + ' GOLD', 'gold');
  }
  function defeat() {
    if (S.phase !== 'play') return;
    S.phase = 'defeat'; S.rt = 0; S.shake = 5;
    S.result = { kind: 'defeat', title: 'YOU FELL', lines: ['ROOMS CLEARED ' + countCleared() + '/' + S.graph.count, 'THE DEEP KEEPS ITS GOLD...'], reward: 0 };
    sfx('error');
  }

  /* ------------------------------------------------------------ tile collision & movement */
  function tileSolid(room, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return true;
    return room.tiles[Math.floor(y / 16) * GW + Math.floor(x / 16)] === 0;
  }
  function hitsWall(room, x, y, r, hy) {
    return tileSolid(room, x - r, y - hy) || tileSolid(room, x + r, y - hy) || tileSolid(room, x - r, y + hy) || tileSolid(room, x + r, y + hy) ||
      tileSolid(room, x, y - hy) || tileSolid(room, x, y + hy) || tileSolid(room, x - r, y) || tileSolid(room, x + r, y);
  }
  function collideSolids(o, dx, dy, r, hy) {
    var room = S.room; if (!room) return;
    var i, s, rx, ry, rw, rh;
    for (i = 0; i < room.solids.length; i++) {
      s = room.solids[i];
      var hw = s.hw || 7, hh = s.hh || 7;
      rx = s.x - hw; ry = s.y - hh; rw = hw * 2; rh = hh * 2;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
    for (i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead || !p.solid) continue;
      rx = p.x - 6; ry = p.y - 6; rw = 12; rh = 12;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
    if (room.shrine) {
      rx = room.shrine.x - 8; ry = room.shrine.y - 5; rw = 16; rh = 10;
      if (o.x + r > rx && o.x - r < rx + rw && o.y + hy > ry && o.y - hy < ry + rh) {
        if (dx > 0) o.x = rx - r; else if (dx < 0) o.x = rx + rw + r;
        if (dy > 0) o.y = ry - hy; else if (dy < 0) o.y = ry + rh + hy;
      }
    }
  }
  function movePlayer(dx, dy) {
    var P = S.P, room = S.room, r = 6, hy = 5, g, ox, oy;
    if (dx) {
      ox = P.x; var nx = P.x + dx;
      if (nx - r < 16) {
        g = doorGate(room, 'W');
        if (g === 'open' && P.y > 164 && P.y < 188) { if (nx < 8) { S.pendingDoor = 'W'; P.x = 8; } else P.x = nx; }
        else { if (g === 'locked') bumpLock(room, 'W'); else if (g === 'gates') bumpGates(room, 'W'); P.x = 16 + r; }
      } else if (nx + r > 464) {
        g = doorGate(room, 'E');
        if (g === 'open' && P.y > 164 && P.y < 188) { if (nx > 472) { S.pendingDoor = 'E'; P.x = 472; } else P.x = nx; }
        else { if (g === 'locked') bumpLock(room, 'E'); else if (g === 'gates') bumpGates(room, 'E'); P.x = 464 - r; }
      } else P.x = nx;
      if (!S.pendingDoor) { if (hitsWall(room, P.x, P.y, r, hy)) P.x = ox; else collideSolids(P, dx, 0, r, hy); }
    }
    if (dy && !S.pendingDoor) {
      oy = P.y; var ny = P.y + dy;
      if (ny - hy < 32) {
        g = doorGate(room, 'N');
        if (g === 'open' && P.x > 229 && P.x < 251) { if (ny < 12) { S.pendingDoor = 'N'; P.y = 12; } else P.y = ny; }
        else { if (g === 'locked') bumpLock(room, 'N'); else if (g === 'gates') bumpGates(room, 'N'); P.y = 32 + hy; }
      } else if (ny + hy > 304) {
        g = doorGate(room, 'S');
        if (g === 'open' && P.x > 229 && P.x < 251) { if (ny > 308) { S.pendingDoor = 'S'; P.y = 308; } else P.y = ny; }
        else { if (g === 'locked') bumpLock(room, 'S'); else if (g === 'gates') bumpGates(room, 'S'); P.y = 304 - hy; }
      } else P.y = ny;
      if (!S.pendingDoor) { if (hitsWall(room, P.x, P.y, r, hy)) P.y = oy; else collideSolids(P, 0, dy, r, hy); }
    }
  }
  function moveMob(e, dx, dy) {
    var room = S.room; if (!room) return;
    if (dx) { var ox = e.x; e.x = e.x + dx; if (hitsWall(room, e.x, e.y, 5, 5)) e.x = ox; else collideSolids(e, dx, 0, 5, 5); if (inHazard(room, e.x, e.y)) e.x = ox; }
    if (dy) { var oy = e.y; e.y = e.y + dy; if (hitsWall(room, e.x, e.y, 5, 5)) e.y = oy; else collideSolids(e, 0, dy, 5, 5); if (inHazard(room, e.x, e.y)) e.y = oy; }
  }
  function key(s) { return !!S.keys[s]; }
  function keyAxis() {
    var x = ((key('KeyD') || key('ArrowRight')) ? 1 : 0) - ((key('KeyA') || key('ArrowLeft')) ? 1 : 0);
    var y = ((key('KeyS') || key('ArrowDown')) ? 1 : 0) - ((key('KeyW') || key('ArrowUp')) ? 1 : 0);
    x += (S.hnav.right > 0 ? 1 : 0) - (S.hnav.left > 0 ? 1 : 0);
    y += (S.hnav.down > 0 ? 1 : 0) - (S.hnav.up > 0 ? 1 : 0);
    return { x: x, y: y };
  }
  /* 360-degree movement: floating thumbstick vector or 8-way keyboard vector (normalized). */
  function moveVec() {
    var st = S.stick;
    if (st.active) {
      var sl = Math.hypot(st.x, st.y);
      if (sl > 0.16) { var k = Math.min(1, sl); return { x: st.x / sl * k, y: st.y / sl * k, len: k }; }
      return { x: 0, y: 0, len: 0 };
    }
    var ka = keyAxis(), x = ka.x, y = ka.y, len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x: x, y: y, len: len > 0 ? 1 : 0 };
  }
  function nearestEnemy(room) {
    var P = S.P, best = null, bd = 1e9;
    if (!room || !P) return null;
    for (var i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var d = Math.hypot(e.x - P.x, e.y - 4 - (P.y - 4));
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  /* Decoupled aim: mouse cursor > drag-to-aim pad > auto-lock > last move vector. Also runs held fire. */
  function updateAim(room) {
    var P = S.P; if (!P) return;
    var ax = P.ax, ay = P.ay, set = false;
    if (S.aim.hold && S.aim.drag && Math.hypot(S.aim.x, S.aim.y) > 0.2) {
      var dl = Math.hypot(S.aim.x, S.aim.y); ax = S.aim.x / dl; ay = S.aim.y / dl; set = true; S.aimMode = 'touch';
    } else if (S.aim.hold && S.aim.auto) {
      var ne = nearestEnemy(room);
      if (ne) { var nd = Math.hypot(ne.x - P.x, ne.y - (P.y - 4)) || 1; ax = (ne.x - P.x) / nd; ay = ((ne.y - 4) - (P.y - 4)) / nd; set = true; S.aimMode = 'touch'; }
    }
    if (!set && S.aimMode === 'mouse' && S.mouse.ok) {
      var dx = S.mouse.x - P.x, dy = S.mouse.y - (P.y - 4), d2 = Math.hypot(dx, dy);
      if (d2 > 1.5) { ax = dx / d2; ay = dy / d2; set = true; }
    }
    if (!set) { var mv = moveVec(); if (mv.len) { ax = mv.x; ay = mv.y; } }
    var al = Math.hypot(ax, ay);
    if (al < 0.01) { ax = P.fx || 0; ay = P.fy || 1; al = Math.hypot(ax, ay) || 1; }
    P.ax = ax / al; P.ay = ay / al;
    if (Math.abs(P.ax) > 0.25) P.face = P.ax > 0 ? 1 : -1;
    if ((S.aim.hold || S.mouseFire || S.fireKey) && S.phase === 'play' && P.roll <= 0 && P.rec <= 0 && P.digT <= 0) tryShoot();
  }
  /* ------------------------------------------------------------ combat & props */
  function roomPickup(type, x, y, val) {
    if (!S.room) return;
    var ox = (Math.random() * 2 - 1) * 8, oy = (Math.random() * 2 - 1) * 6;
    S.room.pickups.push({ type: type, val: val || 0, x: clamp(x + ox, 30, 450), y: clamp(y + oy, 48, 292), t: 0 });
  }
  /* Ground gun pickup: variant swaps equip immediately and leave the displaced gun behind on this spot. */
  function gunPickupAt(id, x, y, opts) {
    if (!S.room) return null;
    opts = opts || {};
    var eq = eqGunId(id);
    var p = {
      type: 'gun', gun: eq, x: clamp(x, 22, W - 22), y: clamp(y, 48, H - 26), t: 0,
      cd: opts.cd || 0, armed: !opts.dropped, dropped: !!opts.dropped, source: opts.source || '', find: !!opts.find
    };
    S.room.pickups.push(p);
    return p;
  }
  /* Spawn a find on the floor from a chest, shrine, vault or test source. Unlock happens on pickup. */
  function findDrop(source, x, y) {
    if (!S.room || !S.P || !window.GunVariants) return null;
    S.gunFindsPending = S.gunFindsPending || {};
    var v = GunVariants.pickFind(source, S.gunFindsPending);
    if (!v) return null;
    S.gunFindsPending[v.id] = 1;
    var px = x === undefined ? S.P.x + 28 : x, py = y === undefined ? S.P.y + 2 : y;
    var pk = gunPickupAt(v.id, px, py, { cd: 0.15, source: source || 'find', find: true });
    return { id: v.id, name: v.name, x: Math.round(pk.x), y: Math.round(pk.y) };
  }
  function pickGunPickup(room, p) {
    var incoming = eqGunId(p.gun), old = S.gun;
    if (incoming === old) { setMsg(gunSpec(old).name + ' ALREADY IN HAND', 0.9); sfx('ui'); return; }
    setGun(incoming, true);
    if (window.GunVariants) {
      var v = GunVariants.get(incoming);
      if (v) { GunVariants.addOwned(v.id); if (S.gunFindsPending) delete S.gunFindsPending[v.id]; }
    }
    if (p.source === 'vault') { S.vaultFindPicked = true; S.vaultFind = incoming; }
    /* swap and leave behind: displaced gun drops here, armed only after the player walks away */
    room.pickups.push({ type: 'gun', gun: old, x: p.x, y: p.y, t: 0, cd: 0.25, armed: false, dropped: true, source: 'drop' });
    S.lastDrop = { gun: old, name: gunSpec(old).name, x: Math.round(p.x), y: Math.round(p.y), incoming: incoming, fromSource: p.source || '' };
    setMsg('PICKED UP ' + gunSpec(incoming).name + ' - ' + gunSpec(old).name + ' DROPPED', 1.5);
    sfx('pickup');
    emit(p.x, p.y - 4, 10, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 46, up: 22, g: 80, life: 0.4 });
  }
  /* Ground blade pickup: variant swaps equip immediately and leave the displaced sword on this spot. */
  function swordPickupAt(id, x, y, opts) {
    if (!S.room) return null;
    opts = opts || {};
    var eq = eqSwordId(id);
    var p = {
      type: 'sword', sword: eq, x: clamp(x, 22, W - 22), y: clamp(y, 48, H - 26), t: 0,
      cd: opts.cd || 0, armed: !opts.dropped, dropped: !!opts.dropped, source: opts.source || '', find: !!opts.find
    };
    S.room.pickups.push(p);
    return p;
  }
  /* Spawn a blade find on the floor from a chest, shrine, vault or test source. Unlock happens on pickup. */
  function findSwordDrop(source, x, y) {
    if (!S.room || !S.P || !window.SwordVariants) return null;
    S.swordFindsPending = S.swordFindsPending || {};
    var v = SwordVariants.pickFind(source, S.swordFindsPending);
    if (!v) return null;
    S.swordFindsPending[v.id] = 1;
    var px = x === undefined ? S.P.x + 28 : x, py = y === undefined ? S.P.y + 2 : y;
    var pk = swordPickupAt(v.id, px, py, { cd: 0.15, source: source || 'find', find: true });
    return { id: v.id, name: v.name, x: Math.round(pk.x), y: Math.round(pk.y) };
  }
  function pickSwordPickup(room, p) {
    var incoming = eqSwordId(p.sword), old = S.sword;
    if (incoming === old) { setMsg(swordSpec(old).name + ' ALREADY IN HAND', 0.9); sfx('ui'); return; }
    setSword(incoming, true);
    if (window.SwordVariants) {
      var v = SwordVariants.get(incoming);
      if (v) { SwordVariants.addOwned(v.id); if (S.swordFindsPending) delete S.swordFindsPending[v.id]; }
    }
    if (p.source === 'vault') { S.swordVaultFindPicked = true; S.swordVaultFind = incoming; }
    /* swap and leave behind: displaced blade drops here, armed only after the player walks away */
    room.pickups.push({ type: 'sword', sword: old, x: p.x, y: p.y, t: 0, cd: 0.25, armed: false, dropped: true, source: 'drop' });
    S.lastSwordDrop = { sword: old, name: swordSpec(old).name, x: Math.round(p.x), y: Math.round(p.y), incoming: incoming, fromSource: p.source || '' };
    setMsg('PICKED UP ' + swordSpec(incoming).name + ' - ' + swordSpec(old).name + ' DROPPED', 1.5);
    sfx('pickup');
    emit(p.x, p.y - 4, 10, { cols: ['#ffd166', '#fff6d8', '#d4a84f'], speed: 46, up: 22, g: 80, life: 0.4 });
  }
  function persistSword(id) {
    try {
      if (!(window.Extras && Extras.S && Extras.save)) return;
      var s = Extras.S();
      if (!s.town) s.town = { owned: {}, eq: {} };
      if (!s.town.eq) s.town.eq = {};
      s.town.eq.sword = id; Extras.save();
    } catch (e) { }
  }
  function setSword(id, quiet) {
    var sw = eqSwordId(id);
    if (!sw) return false;
    S.sword = sw;
    var sp = swordSpec(sw);
    if (S.P) { S.P.sword = sw; S.P.combo = 0; S.P.comboT = 0; S.P.parryT = 0; }
    resetSwordState();
    persistSword(sw);
    if (!quiet) { setMsg(sp.name + ' READY', 0.9); sfx('pickup'); }
    return true;
  }
  function cycleSword(dir) {
    var curBase = swordSpec(S.sword).id;
    var i = SWORD_ORDER.indexOf(curBase); if (i < 0) i = 0;
    i = (i + (dir || 1) + SWORD_ORDER.length) % SWORD_ORDER.length;
    return setSword(SWORD_ORDER[i]);
  }
  /* Signature dive-roll: committed 360-degree dash with true i-frames (P.iframe), takeoff/landing
     dust puffs and a short recovery window (P.rec) after the tuck ends. */
  function startRoll(dirOrVec) {
    var P = S.P; if (!P || P.roll > 0 || P.rollCd > 0 || P.rec > 0 || S.phase !== 'play' || P.digT > 0) return;
    var x = 0, y = 0;
    if (typeof dirOrVec === 'string') {
      var m = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, v = m[dirOrVec]; if (!v) return; x = v[0]; y = v[1];
    } else if (dirOrVec && dirOrVec.len) { x = dirOrVec.x; y = dirOrVec.y; }
    if (!x && !y) { var mv = moveVec(); if (mv.len) { x = mv.x; y = mv.y; } }
    if (!x && !y) { x = P.ax || P.fx; y = P.ay || P.fy; }
    if (!x && !y) { y = 1; }
    var l = Math.hypot(x, y) || 1; x /= l; y /= l;
    P.roll = 0.30; P.iframe = 0.30; P.rec = 0; P.rollDir = { x: x, y: y }; P.rollCd = 0.62; P.atk = 0; P.trail = []; P.rollCount++;
    if (Math.abs(x) > 0.2) P.face = x > 0 ? 1 : -1;
    emit(P.x, P.y + 4, 12, { cols: ['#efe3c6', '#c8b89a', '#9a8a6c'], speed: 48, up: 10, g: 0, life: 0.36, big: true });
    S.rings.push({ x: P.x, y: P.y + 4, r: 3, max: 16, t: 0, dur: 0.22, col: '#efe3c6' });
    S.shake = Math.max(S.shake, 1.3);
    sfx('step_sand');
  }
  function trySlash() {
    var P = S.P; if (!P || P.roll > 0 || P.atkCd > 0 || P.digT > 0 || S.phase !== 'play') return;
    if (!S.sw) resetSwordState();
    var sp = swordSpec(S.sword), room = S.room, i;
    P.combo = P.comboT > 0 ? (P.combo % 3) + 1 : 1; P.comboT = sp.comboWindow || 0.58;
    P.atk = sp.atkDur; P.atkDur = sp.atkDur; P.atkCd = sp.cd;
    P.parryT = sp.parryWindow; S.sw.parryRewarded = false;
    var fin = P.combo >= 3, fx = P.ax, fy = P.ay, dmg = fin ? sp.finDmg : sp.dmg, kb = (fin ? sp.finKb : sp.kb) * (sp.kbMult || 1);
    var arc = sp.arc - (fin ? 0.05 : 0); if (arc < -0.1) arc = -0.1;
    S.slashes.push({ x: P.x, y: P.y - 4, dx: fx, dy: fy, t: 0.16, dur: 0.16, combo: P.combo, reach: sp.reach, arc: arc, heavy: fin });
    sfx('sword');
    /* cleave arc: up to cleaveTargets enemies in the swing cone, nearest first, splash at cleaveFalloff */
    var cands = [];
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var dx = e.x - P.x, dy = (e.y - 6) - P.y, d = Math.hypot(dx, dy) || 1;
      if (d < sp.reach + e.r && (d < 18 || (dx * fx + dy * fy) / d > arc)) cands.push({ e: e, d: d, ux: dx / d, uy: dy / d });
    }
    cands.sort(function (a, b) { return a.d - b.d; });
    var cap = Math.max(1, sp.cleaveTargets || 1), hits = 0, hitList = [];
    for (i = 0; i < cands.length && hits < cap; i++) {
      var h = cands[i], mult = hits === 0 ? 1 : (sp.cleaveFalloff || 0.8);
      swordHitEnemy(h.e, dmg * mult, h.ux, h.uy, kb, sp, { fin: fin, cleave: hits > 0 });
      hitList.push(h.e); hits++;
    }
    if (hits > 1 && S.sw) S.sw.cleaveHits = (S.sw.cleaveHits || 0) + (hits - 1);
    /* lunge on the combo finisher: committed dash along the aim vector that pierces a line of foes */
    if (fin && sp.lungeDist) {
      var lx = P.x, ly = P.y;
      movePlayer(fx * sp.lungeDist, fy * sp.lungeDist);
      var moved = Math.hypot(P.x - lx, P.y - ly), lhits = 0, pierced = [];
      for (i = 0; i < room.enemies.length; i++) {
        var le = room.enemies[i]; if (le.dead || le.spawnT > 0 || pierced.indexOf(le) >= 0 || hitList.indexOf(le) >= 0) continue;
        var ax = le.x - lx, ay = (le.y - 6) - ly, proj = ax * fx + ay * fy, perp = Math.abs(ax * fy - ay * fx);
        if (proj >= -le.r && proj <= moved + le.r + 10 && perp <= 16 + le.r && lhits < (sp.lungePierce || 1)) {
          swordHitEnemy(le, dmg * 1.15, fx, fy, kb, sp, { fin: true, lunge: true });
          pierced.push(le); lhits++;
        }
      }
      if (moved > 2) {
        if (S.sw) S.sw.lungeHits = (S.sw.lungeHits || 0) + Math.max(1, lhits);
        emit(P.x, P.y + 4, 8, { cols: ['#efe3c6', '#c8b89a', '#9a8a6c'], speed: 40, up: 8, g: 30, life: 0.3 });
      }
    }
    for (i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead) continue;
      var pdx = p.x - P.x, pdy = (p.y - 2) - P.y, pd = Math.hypot(pdx, pdy) || 1;
      if (pd < sp.reach - 4 && (pd < 16 || (pdx * fx + pdy * fy) / pd > arc + 0.02)) damageProp(p, dmg * (sp.propMult || 1), pdx / pd, pdy / pd);
    }
    /* cleave -> snap-shot: a combo finisher opens a brief quick-draw (tight-bore, bonus crit) window */
    if (fin && S.sw) { S.sw.quickT = 1.2; S.sw.cueT = 0.8; S.sw.lastCue = 'QUICK-DRAW'; }
    S.shake = Math.max(S.shake, fin ? 2.0 : 1.2);
  }
  function tryShoot() {
    var P = S.P; if (!P || P.roll > 0 || P.rec > 0 || P.shootCd > 0 || P.digT > 0 || S.phase !== 'play') return;
    if (!S.gv) resetGunState();
    var gun = gunSpec(S.gun), vobj = window.GunVariants ? GunVariants.get(S.gun) : null, bh = (vobj && vobj.behavior) || {};
    if (bh.heatPerShot && S.gv.overheatT > 0) { if (S.msgT <= 0.15) { setMsg('OVERHEAT - VENTING', 0.9); sfx('error'); } return; }
    if (P.ammo <= 0) { if (S.msgT <= 0.15) { setMsg('OUT OF AMMO - BREAK CRATES', 1.3); sfx('error'); } return; }
    var free = !!(bh.refundChance && Math.random() < bh.refundChance);
    S.gv.refunded = free; if (bh.refundChance) { S.gv.lastRefund = free; if (free) S.gv.refundCount = (S.gv.refundCount || 0) + 1; }
    if (!free) P.ammo--;
    /* fast-draw / streak crits and scoped stillness charge */
    var dmgMul = 1, crit = false;
    if (bh.fastDrawCritChance && S.gv.sinceShot >= (bh.fastDrawWindowSec || 0.3) && Math.random() < bh.fastDrawCritChance) { dmgMul = Math.max(dmgMul, bh.fastDrawCritMult || 1.5); crit = true; S.gv.fastDraws = (S.gv.fastDraws || 0) + 1; }
    if (bh.streakCritChance) { var ctier = Math.min(S.gv.streak || 0, bh.streakMaxTier || 0); if (ctier > 0 && Math.random() < bh.streakCritChance * ctier) { dmgMul = Math.max(dmgMul, bh.streakCritMult || 1.6); crit = true; } }
    if (bh.scopedChargeMult && S.gv.stillT >= (bh.stillnessSec || 0.4)) { dmgMul *= bh.scopedChargeMult; S.gv.charges = (S.gv.charges || 0) + 1; S.gv.stillT = 0; }
    if (crit) { S.gv.crits = (S.gv.crits || 0) + 1; S.rings.push({ x: P.x, y: P.y - 6, r: 4, max: 20, t: 0, dur: 0.2, col: '#fff6d8' }); }
    /* tandem finisher: an alternating sword+gun meter boosts execute / charged / slug / crit shots */
    if (S.sw && S.sw.tandem > 0) {
      var tfin = crit || !!bh.slugCollapse || !!bh.lowHpThreshold || (!!bh.scopedChargeMult && S.gv.charges > 0);
      if (tfin) { dmgMul *= tandemMult(); S.sw.tandemFinishers = (S.sw.tandemFinishers || 0) + 1; S.sw.cueT = 0.8; S.sw.lastCue = 'TANDEM FINISH x' + tandemMult().toFixed(2); }
    }
    /* cleave -> quick-draw window: faster, tighter, heavier next shot */
    var fopts = null;
    if (S.sw && S.sw.quickT > 0) {
      fopts = { spreadMult: 0.55, kbMult: 1.3 };
      dmgMul *= 1.25; S.sw.quickShots = (S.sw.quickShots || 0) + 1; S.sw.quickT = 0; S.sw.cueT = 0.7; S.sw.lastCue = 'QUICK-DRAW SHOT';
    }
    S.gv.sinceShot = 0;
    P.shootCd = gun.cooldown;
    fireGunVolley(gun, vobj, bh, false, dmgMul, fopts);
    if (bh.burst && bh.burst.count > 1) S.gv.burst = { left: (bh.burst.count | 0) - 1, t: bh.burst.intervalSec || 0.08, interval: bh.burst.intervalSec || 0.08, gun: S.gun };
    if (bh.heatPerShot) {
      S.gv.heat += bh.heatPerShot;
      if (S.gv.heat >= 0.999) { S.gv.heat = 0; S.gv.overheatT = bh.overheatLockSec || 1.2; S.gv.overheatCount = (S.gv.overheatCount || 0) + 1; setMsg('OVERHEAT - VENTING', 1.0); }
    }
    S.muzzle = gun.muzzle; S.muzzleGun = gun.id;
    P.gunKick = 0.09; P.gunFlash = 0.2; if (gun.sight) P.sightT = 0.35;
    S.shake = Math.max(S.shake, gun.shake); sfx('clunk');
  }
  function damageEnemy(e, dmg, ux, uy, kb) {
    if (!e || e.dead || e.spawnT > 0) return;
    e.hp -= dmg; e.hitT = 0.14; e.flashT = 0.06; e.kx += (ux || 0) * (kb || 0); e.ky += (uy || 0) * (kb || 0);
    if (e.state === 'lunge') e.state = 'idle';
    /* directional hit recoil: bone chips and ember sparks fly along the shot vector, away from the impact */
    emit(e.x + (ux || 0) * 4, e.y - 6 + (uy || 0) * 4, 6, { cols: ['#fff6d8', '#ffd166', '#ded7be', '#9a927c'], speed: 88, angle: Math.atan2(uy || -1, ux || 0), spread: 0.9, g: 140, life: 0.32 });
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; e.hitT = 0; e.flashT = 0; sfx('clunk');
      emit(e.x, e.y - 4, 12, { cols: ['#ded7be', '#9a927c', '#fffbe8'], speed: 80, up: 26, g: 160, life: 0.5, big: true });
      addDecal(S.room, 'splinters', e.x, e.y + 2, 1);
      if (e.variant === 'gilded') roomPickup('coin', e.x, e.y, 2);
      else if (e.dropCoin) roomPickup('coin', e.x, e.y, 1);
      /* kill hooks: streak tier climbs, reload-refund vents the next shot */
      var kbh = variantBeh();
      if (S.gv && kbh.streakStepDmg) { S.gv.streakMax = kbh.streakMaxTier || 0; S.gv.streak = Math.min(S.gv.streakMax, (S.gv.streak || 0) + 1); }
      if (kbh.onKillReloadReduceSec && S.P) { S.P.shootCd = Math.max(0, S.P.shootCd - kbh.onKillReloadReduceSec); if (S.gv) S.gv.heat = Math.max(0, S.gv.heat - (kbh.ventRate || 0.35) * 0.5); }
      if (kbh.pullLootRadius) pullLoot(kbh.pullLootRadius, kbh.pullStrength || 120);
      S.shake = Math.max(S.shake, 2);
      checkRoomClear(S.room);
      S.hitstop = Math.max(S.hitstop, 0.04);
    } else { S.hitstop = Math.max(S.hitstop, 0.04); sfx('sword'); }
  }
  function destroyProp(p) {
    p.dead = true; p.solid = false; p.hitT = 0.15;
    var pal = BIOMES[S.biome] || BIOMES.ancient, room = S.room;
    emit(p.x, p.y - 4, 12, { cols: [pal.wood, pal.woodHi, pal.woodDk, '#d9c18a'], speed: 80, up: 26, g: 180, life: 0.55, big: true });
    if (room) { addDecal(room, 'splinters', p.x - 8, p.y + 2, p.type === 'crate' ? 0 : 1); addDecal(room, 'splinters', p.x + 9, p.y + 4, 0); }
    S.shake = Math.max(S.shake, 1.5); sfx('clunk');
    for (var i = 0; i < p.drops.length; i++) {
      var d = p.drops[i]; if (!d) continue;
      if (d === 'coin') roomPickup('coin', p.x, p.y, 1 + ((Math.random() * 2) | 0));
      else if (d === 'ammo') { roomPickup('ammo', p.x, p.y, 3); roomPickup('coin', p.x, p.y, 1); }
      else roomPickup(d, p.x, p.y, 0);
    }
  }
  function damageProp(p, dmg, ux, uy) {
    if (!p || p.dead || S.phase !== 'play') return;
    p.hitT = 0.14;
    if (p.type === 'keg') { if (p.fuse <= 0) { p.fuse = 0.16; sfx('burn'); } return; }
    p.hp -= dmg;
    var pal = BIOMES[S.biome] || BIOMES.ancient, pux = ux || 0, puy = uy || 0;
    emit(p.x + pux * 4, p.y - 4, 6, { cols: [pal.woodHi, pal.wood, '#ffe9b8', '#fff6d8'], speed: 72, angle: Math.atan2(puy || -0.2, pux || 1), spread: 0.8, g: 150, life: 0.34 });
    if (S.room) addDecal(S.room, 'impact', clamp(p.x + pux * 7, 14, W - 14), clamp(p.y + 2 + puy * 3, 30, H - 14), 3);
    if (p.hp <= 0) destroyProp(p);
    else { sfx('clunk'); S.shake = Math.max(S.shake, 1); }
  }
  function explodeKeg(keg, room) {
    if (keg.dead) return;
    keg.dead = true; keg.solid = false; keg.fuse = 0;
    S.hitstop = Math.max(S.hitstop, 0.04); S.shake = Math.max(S.shake, 5); S.flash = Math.max(S.flash, 0.1);
    S.rings.push({ x: keg.x, y: keg.y, r: 8, max: 48, t: 0, dur: 0.3, col: '#ffd166' });
    S.rings.push({ x: keg.x, y: keg.y, r: 3, max: 30, t: 0, dur: 0.2, col: '#fff2b0' });
    emit(keg.x, keg.y, 26, { cols: ['#ff7a1c', '#ffd166', '#fff2b0', '#3a2a24'], speed: 130, up: 30, g: 120, life: 0.55, big: true });
    addDecal(room, 'scorch', keg.x, keg.y + 2, 0); addDecal(room, 'splinters', keg.x - 10, keg.y + 6, 0); addDecal(room, 'splinters', keg.x + 11, keg.y + 3, 1);
    sfx('boom');
    var i;
    for (i = S.eb.length - 1; i >= 0; i--) if (dist(S.eb[i].x, S.eb[i].y, keg.x, keg.y) < 48) S.eb.splice(i, 1);
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var ed = dist(e.x, e.y, keg.x, keg.y);
      if (ed < 48) damageEnemy(e, 4, (e.x - keg.x) / (ed || 1), (e.y - keg.y) / (ed || 1), 150);
    }
    var P = S.P, pd = dist(P.x, P.y, keg.x, keg.y);
    if (pd < 46 && P.inv <= 0 && P.iframe <= 0 && S.phase === 'play') hurtPlayer(1, keg.x, keg.y);
    for (i = 0; i < room.props.length; i++) {
      var q = room.props[i]; if (q === keg || q.dead) continue;
      var qd = dist(q.x, q.y, keg.x, keg.y);
      if (qd < 46) {
        if (q.type === 'keg') { if (q.fuse <= 0) q.fuse = 0.11; }
        else damageProp(q, 2, (q.x - keg.x) / (qd || 1), (q.y - keg.y) / (qd || 1));
      }
    }
    checkRoomClear(room);
  }
  function runnerBlast(e) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0; var room = S.room;
    S.hitstop = Math.max(S.hitstop, 0.03); S.shake = Math.max(S.shake, 4);
    S.rings.push({ x: e.x, y: e.y, r: 6, max: 36, t: 0, dur: 0.26, col: '#ffb347' });
    emit(e.x, e.y - 4, 16, { cols: ['#ff7a1c', '#ffd166', '#ded7be'], speed: 95, up: 24, g: 140, life: 0.45, big: true });
    addDecal(room, 'scorch', e.x, e.y + 2, 1);
    sfx('boom');
    var P = S.P, pd = dist(P.x, P.y, e.x, e.y);
    if (pd < 36 && P.inv <= 0 && P.iframe <= 0 && S.phase === 'play') hurtPlayer(1, e.x, e.y);
    var i;
    for (i = 0; i < room.enemies.length; i++) { var o = room.enemies[i]; if (o === e || o.dead || o.spawnT > 0) continue; var od = dist(o.x, o.y, e.x, e.y); if (od < 34) damageEnemy(o, 2, (o.x - e.x) / (od || 1), (o.y - e.y) / (od || 1), 110); }
    for (i = 0; i < room.props.length; i++) {
      var q = room.props[i]; if (q.dead) continue; var qd = dist(q.x, q.y, e.x, e.y);
      if (qd < 32) { if (q.type === 'keg') { if (q.fuse <= 0) q.fuse = 0.12; } else damageProp(q, 2, (q.x - e.x) / (qd || 1), (q.y - e.y) / (qd || 1)); }
    }
    checkRoomClear(room);
  }
  function hurtPlayer(dmg, sx, sy, hazard) {
    var P = S.P; if (!P || P.inv > 0 || P.iframe > 0 || S.phase !== 'play') return;
    P.hearts = Math.max(0, P.hearts - dmg); P.inv = 1.15; S.shake = Math.max(S.shake, 4); S.flash = Math.max(S.flash, 0.12);
    if (S.gv) S.gv.streak = 0;
    weaveClearHeavy();
    sfx('burn'); emit(P.x, P.y - 4, 10, { cols: ['#c1121f', '#ff6b6b', '#efe3c6'], speed: 70, up: 20, g: 120, life: 0.45 });
    if (hazard) { setMsg('THE HAZARD BURNS!', 1.2); P.x = P.safeX; P.y = P.safeY; }
    else { var d = dist(P.x, P.y, sx, sy) || 1; P.kx = (P.x - sx) / d * 150; P.ky = (P.y - sy) / d * 150; }
    if (P.hearts <= 0) defeat();
  }
  function collectPickups(room) {
    var P = S.P, tick = 1 / 60;
    var gvb = variantBeh();
    if (gvb.pullLootRadius) pullLoot(gvb.pullLootRadius, gvb.pullStrength || 120);
    for (var i = room.pickups.length - 1; i >= 0; i--) {
      var p = room.pickups[i];
      if (p.type === 'gun') {
        if (p.cd > 0) p.cd = Math.max(0, p.cd - tick);
        var gdx = P.x - p.x, gdy = (P.y - 2) - p.y, gd = Math.hypot(gdx, gdy);
        if (p.armed === false) { if (gd > 26) p.armed = true; else continue; }
        if (p.cd > 0) continue;
        if (gd < 34 && gd > 0.5) { p.x += gdx / gd * 86 * tick; p.y += gdy / gd * 86 * tick; }
        if (gd < 13) { room.pickups.splice(i, 1); pickGunPickup(room, p); }
        continue;
      }
      if (p.type === 'sword') {
        if (p.cd > 0) p.cd = Math.max(0, p.cd - tick);
        var sdx = P.x - p.x, sdy = (P.y - 2) - p.y, sd = Math.hypot(sdx, sdy);
        if (p.armed === false) { if (sd > 26) p.armed = true; else continue; }
        if (p.cd > 0) continue;
        if (sd < 34 && sd > 0.5) { p.x += sdx / sd * 86 * tick; p.y += sdy / sd * 86 * tick; }
        if (sd < 13) { room.pickups.splice(i, 1); pickSwordPickup(room, p); }
        continue;
      }
      var dx = P.x - p.x, dy = (P.y - 2) - p.y, d = Math.hypot(dx, dy);
      if (d < 34 && d > 0.5) { p.x += dx / d * 96 * 0.016; p.y += dy / d * 96 * 0.016; }
      if (d < 12) {
        room.pickups.splice(i, 1);
        if (p.type === 'coin') { var cg = (p.val || 1) + (gvb.coinBonus || 0); S.gold += cg; if (gvb.coinBonus && S.gv) S.gv.coinBonus = (S.gv.coinBonus || 0) + gvb.coinBonus; sfx('coin'); emit(p.x, p.y, 4, { cols: ['#ffd166', '#fff6d8'], speed: 30, up: 16, g: 60, life: 0.3 }); }
        else if (p.type === 'ammo') { var a = p.val || 3; P.ammo = Math.min(P.maxAmmo, P.ammo + a); sfx('pickup'); setMsg('GUN AMMO +' + a, 1.0); }
        else if (p.type === 'fruit') {
          if (P.hearts < P.maxHp) { P.hearts++; setMsg('FRUIT +1 HEART', 1.2); } else S.gold += 2;
          sfx('pickup'); emit(p.x, p.y, 6, { cols: ['#c1121f', '#ffd166', '#efe3c6'], speed: 36, up: 16, g: 60, life: 0.35 });
        }
      }
    }
  }
  function interactTarget() {
    var room = S.room, P = S.P; if (!room) return null;
    if (room.payoff && room.payoff.revealed && !room.payoff.claimed && dist(P.x, P.y, room.payoff.x, room.payoff.y) < 38) {
      var lbl = S.quest === 'dig' ? 'DIG THE X' : S.quest === 'bounty' ? 'CLAIM THE BOUNTY' : S.quest === 'riddle' ? 'TURN THE BRASS CIPHER' : 'OPEN THE ANCIENT CACHE';
      return { type: 'payoff', label: lbl };
    }
    if (room.shrine && dist(P.x, P.y, room.shrine.x, room.shrine.y) < 40) return { type: 'shrine', label: room.shrine.used ? 'EMBERS COLD' : 'REST AT CAMPFIRE' };
    for (var ci = 0; ci < room.props.length; ci++) {
      var cp = room.props[ci];
      if (cp.cover && !cp.dead && !cp.upright && dist(P.x, P.y, cp.x, cp.y) < 34) return { type: 'cover', prop: cp, label: 'FLIP COVER' };
    }
    for (var i = 0; i < DIR_LIST.length; i++) {
      var d = DIR_LIST[i]; if (doorGate(room, d) !== 'locked') continue;
      var sp = DOOR_SPOT[d]; if (dist(P.x, P.y, sp[0], sp[1]) < 36) return { type: 'door', dir: d, label: 'BRASS LOCKED' };
    }
    return null;
  }
  function doInteract(it) {
    if (!it) return;
    if (it.type === 'payoff') { S.P.digT = S.quest === 'dig' ? 0.8 : 0.55; sfx(S.quest === 'dig' ? 'dig' : 'clunk'); setMsg(it.label + '...', 0.9); }
    else if (it.type === 'shrine') {
      var sh = S.room.shrine;
      if (sh.used) { setMsg('THE EMBERS ARE COLD', 1.1); sfx('ui'); }
      else {
        sh.used = true; S.P.hearts = S.P.maxHp; sfx('chest'); S.flash = Math.max(S.flash, 0.08);
        emit(sh.x, sh.y - 8, 22, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 60, up: 36, g: 30, life: 0.8, big: true });
        var sf = findDrop('shrine', sh.x + 26, sh.y + 12);
        var ssf = findSwordDrop('shrine', sh.x - 26, sh.y + 12);
        setMsg(sf ? 'RESTED - A GUN FOUND: ' + sf.name : ssf ? 'RESTED - A BLADE FOUND: ' + ssf.name : 'RESTED - HEARTS RESTORED', 1.9);
      }
    } else if (it.type === 'door') { S.lockMsgT = 0; bumpLock(S.room, it.dir); }
    else if (it.type === 'cover') flipCover(it.prop);
  }
  function flipCover(p) {
    if (!p || p.dead || p.upright) return false;
    p.upright = true; p.solid = true; p.hp = Math.max(p.hp, 2); p.hitT = 0.14;
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    emit(p.x, p.y - 2, 12, { cols: [pal.wood, pal.woodHi, pal.woodDk, '#efe3c6'], speed: 70, up: 30, g: 180, life: 0.45, big: true });
    S.rings.push({ x: p.x, y: p.y - 4, r: 4, max: 18, t: 0, dur: 0.2, col: '#d4a84f' });
    S.shake = Math.max(S.shake, 2); sfx('clunk');
    return true;
  }

  /* ------------------------------------------------------------ per-frame simulation */
  function updateEnemies(room, dt) {
    var P = S.P, list = room.enemies, i, e;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      if (e.dead) { e.deadT += dt; continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.flashT > 0) e.flashT = Math.max(0, e.flashT - dt);
      /* variant statuses: burn dot, chill/tar slow, daze stun, hunter mark, armor shred */
      if (e.markT > 0) e.markT = Math.max(0, e.markT - dt);
      if (e.chillT > 0) e.chillT = Math.max(0, e.chillT - dt);
      if (e.soakedT > 0) e.soakedT = Math.max(0, e.soakedT - dt);
      if (e.tarT > 0) e.tarT = Math.max(0, e.tarT - dt);
      if (e.oilT > 0) e.oilT = Math.max(0, e.oilT - dt);
      if (e.dazeT > 0) e.dazeT = Math.max(0, e.dazeT - dt);
      if (e.armorShred > 0) e.armorShred = Math.max(0, e.armorShred - dt);
      if (e.burnT > 0) {
        e.burnT = Math.max(0, e.burnT - dt); e.burnTick = (e.burnTick || 0) + dt;
        if (e.burnTick >= 0.25) { e.burnTick -= 0.25; damageEnemy(e, (e.burnDps || 0.5) * 0.25, 0, -1, 0); if (e.dead) continue; }
        if (Math.random() < dt * 9) emit(e.x + (Math.random() * 8 - 4), e.y - 10, 1, { cols: ['#ff8a1c', '#ffd166', '#fff6d8'], speed: 16, up: 26, g: 20, life: 0.3 });
      }
      if (e.spawnT > 0) {
        e.spawnT -= dt;
        if (e.spawnT <= 0) { e.spawnT = 0; e.state = 'idle'; emit(e.x, e.y - 4, 8, { cols: ['#ded7be', '#9a927c', '#e8dcc0'], speed: 48, up: 18, g: 120, life: 0.4 }); }
        else if (Math.random() < dt * 14) emit(e.x + (Math.random() * 10 - 5), e.y + 4, 1, { cols: ['#e8dcc0', '#b8ad94'], speed: 16, up: 10, g: 0, life: 0.4 });
        continue;
      }
      if (e.wallSlamCd > 0) e.wallSlamCd = Math.max(0, e.wallSlamCd - dt);
      if (e.kx || e.ky) {
        var wx0 = e.x, wy0 = e.y, wexp = Math.hypot(e.kx, e.ky) * dt;
        moveMob(e, e.kx * dt, e.ky * dt);
        var wmoved = Math.hypot(e.x - wx0, e.y - wy0);
        if (wexp > 0.5 && wmoved < wexp * 0.35 && !e.wallSlamCd) {
          var wv = gunVariantNow(), wbh = (wv && wv.behavior) || {};
          if (wbh.wallSlamBonus) {
            e.wallSlamCd = 0.4; damageEnemy(e, 1.4 * wbh.wallSlamBonus, 0, -1, 0);
            if (S.gv) S.gv.wallSlams = (S.gv.wallSlams || 0) + 1;
            S.shake = Math.max(S.shake, 2); emit(wx0, wy0 - 4, 10, { cols: ['#fff6d8', '#ffd166', '#ded7be'], speed: 70, up: 18, g: 120, life: 0.36 });
            if (e.dead) continue;
          }
        }
        e.kx *= Math.pow(0.0005, dt); e.ky *= Math.pow(0.0005, dt); if (Math.abs(e.kx) < 4) e.kx = 0; if (Math.abs(e.ky) < 4) e.ky = 0;
      }
      if (e.hitT > 0) continue;
      if (e.dazeT > 0) { if (Math.random() < dt * 10) emit(e.x, e.y - 14, 1, { cols: ['#bfe8fb', '#fff6d8'], speed: 16, up: 8, g: 0, life: 0.2 }); continue; }
      var slowF = 1;
      if (e.chillT > 0) slowF *= (e.chillSlow || 0.6);
      if (e.tarT > 0) slowF *= (e.tarSlow || 0.5);
      if (e.oilT > 0) slowF *= 0.8;
      for (var tf = 0; tf < S.gvFx.length; tf++) {
        var tfx = S.gvFx[tf];
        if (dist(e.x, e.y, tfx.x, tfx.y) > (tfx.r || 0)) continue;
        if (tfx.type === 'tar') slowF *= (tfx.slow || 0.5);
        else if (tfx.type === 'patch') {
          if (tfx.kind === 'ember') { e.burnT = Math.max(e.burnT || 0, 0.3); if (tfx.dps) e.burnDps = Math.max(e.burnDps || 0, tfx.dps); }
          else if (tfx.kind === 'frost') { e.chillT = Math.max(e.chillT || 0, 0.3); e.chillSlow = Math.min(e.chillSlow || 1, tfx.slow || 0.6); }
          else slowF *= (tfx.slow || 0.5);
        }
      }
      var eSpd = e.spd * slowF;
      var dx = P.x - e.x, dy = (P.y - 2) - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      e.face = dx >= 0 ? 1 : -1;
      if (e.kind === 'grunt' || e.kind === 'captain') {
        if (e.state === 'wind') {
          e.stT -= dt;
          if (e.stT <= 0) { e.state = 'lunge'; e.stT = 0.18; e.lx = e.tx; e.ly = e.ty; sfx('step_stone'); }
        } else if (e.state === 'lunge') {
          e.stT -= dt; moveMob(e, e.lx * 228 * slowF * dt, e.ly * 228 * slowF * dt);
          if (e.stT <= 0) { e.state = 'idle'; e.cd = e.kind === 'captain' ? 0.9 : 0.75; }
        } else if (e.state === 'fan') {
          e.stT -= dt;
          if (e.stT > 0.16) { e.tx = ux; e.ty = uy; }
          if (e.stT <= 0) {
            e.state = 'idle'; e.cd = 1.7;
            var base = Math.atan2(e.ty, e.tx), wide = e.hp * 2 <= e.maxHp;
            for (var k = wide ? -2 : -1; k <= (wide ? 2 : 1); k++) {
              var a = base + k * 0.24;
              S.eb.push({ x: e.x + Math.cos(a) * 8, y: e.y - 4 + Math.sin(a) * 8, vx: Math.cos(a) * 108, vy: Math.sin(a) * 108, life: 2.6, col: '#ffd166' });
            }
            sfx('clunk');
          }
        } else if (e.state === 'aim') {
          e.stT -= dt;
          if (e.stT > 0.15) { e.tx = ux; e.ty = uy; }
          if (e.stT <= 0) {
            e.state = 'idle'; e.cd = e.kind === 'captain' ? 1.45 : 1.3;
            var ga = Math.atan2(e.ty, e.tx), gsp = e.kind === 'captain' ? 116 : 108;
            S.eb.push({ x: e.x + e.tx * 9, y: e.y - 4 + e.ty * 9, vx: Math.cos(ga) * gsp, vy: Math.sin(ga) * gsp, life: 2.6, col: e.variant === 'shadow' ? '#c8a0ff' : '#ffd166' });
            sfx('clunk');
          }
        } else {
          e.cd -= dt;
          if (e.kind === 'captain' && e.cd <= 0 && d > 48) { e.state = 'fan'; e.stT = 0.48; e.tx = ux; e.ty = uy; }
          else if (e.kind === 'grunt' && e.cd <= 0 && d > 44 && d < 165 && (e.bob * 13 + S.t) % 1.9 < 0.75) { e.state = 'aim'; e.stT = 0.38; e.tx = ux; e.ty = uy; e.cd = 1.6; }
          else {
            if (d > e.r + 10) moveMob(e, ux * eSpd * dt, uy * eSpd * dt);
            if (d < (e.kind === 'captain' ? 34 : 28) && e.cd <= 0) { e.state = 'wind'; e.stT = e.kind === 'captain' ? 0.42 : 0.34; e.tx = ux; e.ty = uy; }
          }
        }
        if (P.inv <= 0 && P.iframe <= 0 && d < e.r + 8) {
          if (!(P.parryT > 0 && (e.state === 'lunge' || e.state === 'wind') && doParry(e.x, e.y, null, e))) hurtPlayer(1, e.x, e.y);
        }
      } else if (e.kind === 'marksman') {
        if (e.state === 'aim') {
          e.stT -= dt;
          if (e.stT > 0.2) { e.tx = ux; e.ty = uy; }
          if (e.stT <= 0) {
            e.state = 'idle'; e.cd = 1.25 + (e.bob % 0.4);
            var a2 = Math.atan2(e.ty, e.tx);
            S.eb.push({ x: e.x + e.tx * 9, y: e.y - 4 + e.ty * 9, vx: Math.cos(a2) * 124, vy: Math.sin(a2) * 124, life: 2.8, col: e.variant === 'shadow' ? '#c8a0ff' : '#fff2b0' });
            sfx('clunk');
          }
        } else {
          e.cd -= dt;
          if (e.cd <= 0) { e.state = 'aim'; e.stT = 0.62; e.tx = ux; e.ty = uy; }
          else if (d < 90) moveMob(e, -ux * eSpd * dt, -uy * eSpd * dt);
          else if (d > 156) moveMob(e, ux * eSpd * dt, uy * eSpd * dt);
          else { var sgn = (Math.floor(e.bob) & 1) ? 1 : -1; moveMob(e, -uy * sgn * eSpd * 0.95 * dt, ux * sgn * eSpd * 0.95 * dt); }
        }
        if (P.inv <= 0 && P.iframe <= 0 && d < e.r + 7) {
          if (!(P.parryT > 0 && (e.state === 'lunge' || e.state === 'wind') && doParry(e.x, e.y, null, e))) hurtPlayer(1, e.x, e.y);
        }
      } else if (e.kind === 'runner') {
        e.fuse -= dt;
        if (Math.random() < dt * 20) emit(e.x + (Math.random() * 8 - 4), e.y - 14, 1, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 22, up: 28, g: 60, life: 0.3 });
        moveMob(e, ux * eSpd * dt, uy * eSpd * dt);
        if (e.fuse <= 0 || d < 20) runnerBlast(e);
      }
    }
    /* soft separation so packs never stack into one sprite */
    for (i = 0; i < list.length; i++) {
      e = list[i]; if (e.dead || e.spawnT > 0) continue;
      for (var j = i + 1; j < list.length; j++) {
        var o = list[j]; if (o.dead || o.spawnT > 0) continue;
        var ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy);
        if (od > 0.01 && od < 12) { var push = (12 - od) * 0.5; e.x += ox / od * push; e.y += oy / od * push; o.x -= ox / od * push; o.y -= oy / od * push; }
      }
    }
    checkRoomClear(room);
  }
  function pointWall(room, x, y) {
    if (tileSolid(room, x, y)) return true;
    for (var i = 0; i < room.solids.length; i++) {
      var s = room.solids[i], hw = s.hw || 7, hh = s.hh || 7;
      if (Math.abs(x - s.x) < hw && Math.abs(y - (s.y - 2)) < hh) return true;
    }
    return false;
  }
  function updateBullets(room, dt) {
    var P = S.P, i, b;
    for (i = S.pb.length - 1; i >= 0; i--) {
      b = S.pb[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var oob = b.x < 4 || b.x > W - 4 || b.y < 4 || b.y > H - 4;
      var wallHit = !oob && pointWall(room, b.x, b.y);
      var gone = b.life <= 0, hitActor = false;
      if (wallHit && b.bounces > 0) {
        /* ricochet: reflect on the blocked axis and keep flying */
        var backX = b.x - b.vx * dt, backY = b.y - b.vy * dt;
        var hitX = pointWall(room, backX, b.y), hitY = pointWall(room, b.x, backY);
        if (hitX && !hitY) b.vx = -b.vx; else if (hitY && !hitX) b.vy = -b.vy; else { b.vx = -b.vx; b.vy = -b.vy; }
        b.x = backX; b.y = backY; b.bounces--; b.hitIds = []; b.hitProps = []; if (S.gv) S.gv.bounces = (S.gv.bounces || 0) + 1;
        b.pdmg = Math.max(1, Math.round((b.pdmg || 1) * (b.bounceDmgMult || 1)));
        b.dmg *= (b.bounceDmgMult || 1);
        if (b.trickBankBonus) { b.dmg *= (1 + b.trickBankBonus); b.pdmg = Math.max(1, Math.round((b.pdmg || 1) * (1 + b.trickBankBonus))); if (S.gv) S.gv.tricks = (S.gv.tricks || 0) + 1; }
        if (b.postBounceSnapRad > 0) {
          var snapE = null, snapD = b.postBounceSnapRad;
          for (var se = 0; se < room.enemies.length; se++) { var sn = room.enemies[se]; if (sn.dead || sn.spawnT > 0) continue; var sd = dist(b.x, b.y, sn.x, sn.y - 5); if (sd < snapD) { snapD = sd; snapE = sn; } }
          if (snapE) { var sv = Math.hypot(b.vx, b.vy) || 1, sa = Math.atan2((snapE.y - 5) - b.y, snapE.x - b.x); b.vx = Math.cos(sa) * sv; b.vy = Math.sin(sa) * sv; b.snapped = true; }
        }
        emit(b.x, b.y, 5, { cols: [b.col || '#ffd166', '#fff6d8', '#d4a84f'], speed: 52, g: 0, life: 0.24 });
      } else if (b.life <= 0 || oob || wallHit) {
        gone = true;
      }
      if (!gone) {
        for (var e = 0; e < room.enemies.length; e++) {
          var en = room.enemies[e]; if (en.dead || en.spawnT > 0) continue;
          if (b.hitIds && b.hitIds.indexOf(en) >= 0) continue;
          if (dist(b.x, b.y, en.x, en.y - 5) < en.r + 5) {
            var bv = Math.hypot(b.vx, b.vy) || 1;
            var vg = b.vid && window.GunVariants ? GunVariants.get(b.vid) : null;
            if (vg) hitEnemy(en, b.dmg, b.vx / bv, b.vy / bv, b.kb || 90, null, vg);
            else damageEnemy(en, b.dmg, b.vx / bv, b.vy / bv, b.kb || 90);
            if (vg && vg.behavior && vg.behavior.pelletPatch) addGvPatch(vg.behavior.pelletPatch, en.x, en.y);
            if (b.gun === 'blunderbuss') S.hitstop = Math.max(S.hitstop, 0.02);
            if (b.pierce > 0) {
              b.pierce--; b.dmg *= (b.pierceFalloff || 1); b.pdmg = Math.max(1, (b.pdmg || 1) * (b.pierceFalloff || 1));
              if (S.gv) S.gv.pierceHits = (S.gv.pierceHits || 0) + 1;
              if (!b.hitIds) b.hitIds = []; b.hitIds.push(en);
              emit(b.x, b.y, 4, { cols: [b.col || '#ffd166', '#fff6d8'], speed: 42, g: 0, life: 0.2 });
            } else { gone = true; hitActor = true; }
            break;
          }
        }
      }
      /* player shot flies over flippable cover; crates, barrels and kegs still take the hit */
      if (!gone) {
        for (var p = 0; p < room.props.length; p++) {
          var pr = room.props[p]; if (pr.dead || pr.cover) continue;
          if (b.hitProps && b.hitProps.indexOf(pr) >= 0) continue;
          if (Math.abs(b.x - pr.x) < 9 && Math.abs(b.y - (pr.y - 3)) < 10) {
            var pv2 = Math.hypot(b.vx, b.vy) || 1;
            damageProp(pr, b.pdmg || 1, b.vx / pv2, b.vy / pv2);
            if (b.pierce > 0) { b.pierce--; b.pdmg = Math.max(1, (b.pdmg || 1) * (b.pierceFalloff || 1)); if (S.gv) S.gv.pierceHits = (S.gv.pierceHits || 0) + 1; if (!b.hitProps) b.hitProps = []; b.hitProps.push(pr); }
            else { gone = true; hitActor = true; }
            break;
          }
        }
      }
      if (gone) {
        if (!hitActor) {
          /* clean impact decal where the round lands or strikes the stone, plus a directional ricochet spray */
          addDecal(S.room, 'impact', clamp(b.x, 14, W - 14), clamp(b.y, 30, H - 14), b.gun === 'eye_of_reach' ? 1 : b.gun === 'blunderbuss' ? 2 : 0);
          emit(b.x, b.y, 4, { cols: [b.col || '#ffd166', '#fff6d8', '#efe3c6'], speed: 58, angle: Math.atan2(-b.vy, -b.vx), spread: 1.0, g: 30, life: 0.22 });
        } else emit(b.x, b.y, 3, { cols: [b.col || '#ffd166', '#fff6d8'], speed: 36, g: 0, life: 0.22 });
        S.pb.splice(i, 1);
      }
    }
    for (i = S.eb.length - 1; i >= 0; i--) {
      b = S.eb[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      var dead = b.life <= 0 || b.x < 6 || b.x > W - 6 || b.y < 6 || b.y > H - 6;
      if (!dead) {
        var db = dist(b.x, b.y, P.x, P.y - 3);
        if (db < 9) {
          if (P.parryT > 0 && doParry(b.x, b.y, b, null)) { dead = true; }
          else if (P.iframe > 0) {
            /* dive-roll i-frames: the orb passes straight through the tuck */
            if (P.iframeSavesV !== b) { P.iframeSaves++; P.iframeSavesV = b; emit(b.x, b.y, 5, { cols: ['#fff6d8', '#bfe8fb', '#d4a84f'], speed: 44, g: 0, life: 0.24 }); }
          } else if (P.inv <= 0) { hurtPlayer(1, b.x, b.y); dead = true; }
        }
      }
      if (!dead && pointWall(room, b.x, b.y)) dead = true;
      if (!dead) {
        for (var q = 0; q < room.props.length; q++) {
          var pp = room.props[q];
          if (pp.cover) {
            /* knocked-over cover is low: orbs fly over it. Upright cover blocks and splinters. */
            if (!pp.upright || pp.dead) continue;
            if (Math.abs(b.x - pp.x) < (pp.hw || 9) + 2 && Math.abs(b.y - (pp.y - 6)) < (pp.hh || 5) + 6) { blockingCover(pp, b); dead = true; break; }
          } else if (!pp.dead && Math.abs(b.x - pp.x) < 8 && Math.abs(b.y - (pp.y - 3)) < 9) { damageProp(pp, 1, b.vx > 0 ? 1 : -1, 0); dead = true; break; }
        }
      }
      if (dead) { emit(b.x, b.y, 4, { cols: [b.col || '#fff2b0', '#fff6d8'], speed: 30, g: 0, life: 0.24 }); S.eb.splice(i, 1); }
    }
  }
  function blockingCover(p, b) {
    p.hp -= 1; p.hitT = 0.16; S.coverBlocks++;
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    emit(b.x, b.y, 6, { cols: [pal.wood, pal.woodHi, '#efe3c6', '#fff6d8'], speed: 60, up: 24, g: 160, life: 0.4 });
    if (p.hp <= 0) {
      p.dead = true; p.solid = false; p.upright = false;
      emit(p.x, p.y - 6, 14, { cols: [pal.wood, pal.woodHi, pal.woodDk, '#efe3c6'], speed: 85, up: 30, g: 180, life: 0.5, big: true });
      addDecal(S.room, 'splinters', p.x - 6, p.y + 2, 0); addDecal(S.room, 'splinters', p.x + 7, p.y + 3, 1);
      sfx('clunk'); S.shake = Math.max(S.shake, 2);
    } else { sfx('clunk'); S.shake = Math.max(S.shake, 1); }
  }
  function updateProps(room, dt) {
    for (var i = 0; i < room.props.length; i++) {
      var p = room.props[i]; p.hitT = Math.max(0, p.hitT - dt);
      if (p.dead) continue;
      if (p.type === 'keg' && p.fuse > 0) {
        p.fuse -= dt;
        if (Math.random() < dt * 34) emit(p.x + (Math.random() * 6 - 3), p.y - 8, 1, { cols: ['#ffd166', '#ff8a1c', '#fff6d8'], speed: 24, up: 26, g: 60, life: 0.3 });
        if (p.fuse <= 0) explodeKeg(p, room);
      }
    }
  }
  function updateSlashes(dt) {
    for (var i = S.slashes.length - 1; i >= 0; i--) { S.slashes[i].t -= dt; if (S.slashes[i].t <= 0) S.slashes.splice(i, 1); }
  }
  function updateAmbient(dt) {
    var room = S.room; if (!room) return;
    var pal = BIOMES[S.biome] || BIOMES.ancient;
    if (room.shrine && !room.shrine.used && Math.random() < dt * 10) emit(room.shrine.x + (Math.random() * 8 - 4), room.shrine.y - 12, 1, { cols: ['#ffd166', '#ff8a1c', '#fff2b0'], speed: 12, up: 30, g: -10, life: 0.7 });
    if (room.payoff && room.payoff.revealed && !room.payoff.claimed && Math.random() < dt * 9) emit(room.payoff.x + (Math.random() * 30 - 15), room.payoff.y - 10 + (Math.random() * 6 - 3), 1, { cols: ['#ffd166', '#fff6d8', '#f0d089'], speed: 8, up: 18, g: -6, life: 0.7 });
    /* biome atmosphere: drifting dust, embers, snow, steam */
    if (S.biome === 'roar') {
      if (Math.random() < dt * 14) emit(Math.random() * W, H - 10, 1, { cols: ['#ffb347', '#ff8a1c', '#ffe066'], speed: 10, up: 22 + Math.random() * 18, g: -6, life: 1.5 });
    } else if (S.biome === 'frost') {
      if (Math.random() < dt * 16) emit(Math.random() * W, -4 + Math.random() * 30, 1, { cols: ['#ffffff', '#dff2fb', '#bfe8fb'], speed: 10, up: -4, g: 16, life: 2.2 });
    } else {
      if (Math.random() < dt * 7) emit(Math.random() * W, 40 + Math.random() * 200, 1, { cols: ['#fff2c8', '#f4e6b8', '#efe3c6'], speed: 6, up: 6, g: -2, life: 1.8 });
    }
    if (room.spring && Math.random() < dt * 12) emit(room.spring.x + (Math.random() * 50 - 25), room.spring.y + (Math.random() * 16 - 8), 1, { cols: ['#ffffff', '#dff6ff', '#bfe8fb'], speed: 6, up: 20, g: -8, life: 1.1 });
    for (var i = 0; i < room.decor.length; i++) {
      var d = room.decor[i];
      if (d.type === 'vent' && Math.random() < dt * 4) emit(d.x + (Math.random() * 8 - 4), d.y - 4, 1, { cols: ['#ffb347', '#ff8a1c', '#ffe066', '#c2451a'], speed: 10, up: 24, g: -8, life: 0.9 });
      if (d.type === 'brazier' && Math.random() < dt * 6) emit(d.x + (Math.random() * 6 - 3), d.y - 18, 1, { cols: pal.flame, speed: 8, up: 26, g: -10, life: 0.6 });
    }
    if (room.edge) for (var ee = 0; ee < room.edge.length; ee++) {
      var eo = room.edge[ee];
      if (eo.t === 'deadwood' && Math.random() < dt * 1.8) emit(eo.x + (Math.random() * 8 - 4), eo.y - 28 - Math.random() * 4, 1, { cols: ['#ffb347', '#ff8a1c', '#ffe066'], speed: 8, up: 22, g: -8, life: 0.9 });
      else if (eo.t === 'edgeVent' && Math.random() < dt * 3.4) emit(eo.x + (Math.random() * 6 - 3), eo.y - 6, 1, { cols: ['#8a7a72', '#c8b8ac', '#ffb347'], speed: 8, up: 18, g: -6, life: 1.0 });
      else if (eo.t === 'fissure' && Math.random() < dt * 1.2) emit(eo.x + (Math.random() * 14 - 7), eo.y + 2, 1, { cols: ['#ffb347', '#ff8a1c', '#ffe066'], speed: 6, up: 16, g: -6, life: 0.7 });
      else if (eo.t === 'pineCluster' && Math.random() < dt * 0.9) emit(eo.x + (Math.random() * 18 - 9), eo.y - 24 - Math.random() * 10, 1, { cols: ['#ffffff', '#dff2fb'], speed: 5, up: -2, g: 14, life: 1.2 });
    }
    if (room.hazardTiles.length && Math.random() < dt * 7) {
      var t = room.hazardTiles[(Math.random() * room.hazardTiles.length) | 0];
      if (tget(room, t.tx, t.ty) === 2) emit(t.x + 8 + (Math.random() * 10 - 5), t.y + 8, 1, { cols: [pal.hazard.hi, pal.hazard.glow], speed: 8, up: 16, g: 20, life: 0.5 });
    }
    if (room.payoff && room.payoff.claimed && Math.random() < dt * 6) emit(room.payoff.x, room.payoff.y - 6, 1, { cols: ['#ffd166', '#fff6d8'], speed: 10, up: 20, g: -10, life: 0.6 });
  }
  function update(dt) {
    if (!S.open) return;
    dt = Math.min(0.05, dt || 0.016);
    S.t += dt; S.rt += dt;
    S.shake = Math.max(0, S.shake - dt * 24); S.flash = Math.max(0, S.flash - dt);
    if (S.wipe > 0) S.wipe = Math.max(0, S.wipe - dt);
    if (S.msgT > 0) S.msgT = Math.max(0, S.msgT - dt);
    if (S.toastT > 0) S.toastT = Math.max(0, S.toastT - dt);
    if (S.muzzle > 0) S.muzzle = Math.max(0, S.muzzle - dt);
    if (S.lockMsgT > 0) S.lockMsgT = Math.max(0, S.lockMsgT - dt);
    updateParts(dt); updateRings(dt); updateSlashes(dt); updateGvFx(dt);
    for (var hd in S.hnav) if (S.hnav[hd] > 0) S.hnav[hd] = Math.max(0, S.hnav[hd] - dt);
    for (var ti = S.timers.length - 1; ti >= 0; ti--) {
      S.timers[ti].t -= dt;
      if (S.timers[ti].t <= 0) { var fn = S.timers[ti].fn; S.timers.splice(ti, 1); try { fn(); } catch (e) { } }
    }
    if (S.phase === 'result' || S.phase === 'defeat') { updateAmbient(dt); return; }
    if (S.hitstop > 0) { S.hitstop -= dt; return; }
    var room = S.room, P = S.P; if (!room || !P) return;
    P.inv = Math.max(0, P.inv - dt); P.rollCd = Math.max(0, P.rollCd - dt); P.rec = Math.max(0, P.rec - dt); P.atkCd = Math.max(0, P.atkCd - dt); P.shootCd = Math.max(0, P.shootCd - dt);
    if (P.iframe > 0) P.iframe = Math.max(0, P.iframe - dt);
    if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.combo = 0; }
    if (P.atk > 0) P.atk = Math.max(0, P.atk - dt);
    if (P.gunKick > 0) P.gunKick = Math.max(0, P.gunKick - dt);
    if (P.gunFlash > 0) P.gunFlash = Math.max(0, P.gunFlash - dt);
    if (P.sightT > 0) P.sightT = Math.max(0, P.sightT - dt);
    if (P.parryT > 0) P.parryT = Math.max(0, P.parryT - dt);
    if (!S.sw) resetSwordState();
    if (S.sw.riposteT > 0) S.sw.riposteT = Math.max(0, S.sw.riposteT - dt);
    if (S.sw.quickT > 0) S.sw.quickT = Math.max(0, S.sw.quickT - dt);
    if (S.sw.cueT > 0) S.sw.cueT = Math.max(0, S.sw.cueT - dt);
    tickGunVariant(dt);
    for (var tr = P.trail.length - 1; tr >= 0; tr--) { P.trail[tr].t -= dt; if (P.trail[tr].t <= 0) P.trail.splice(tr, 1); }
    if (P.digT > 0) {
      P.digT -= dt;
      if (Math.random() < dt * 24) emit(P.x + (Math.random() * 10 - 5), P.y + 4, 1, { cols: ['#8a5a30', '#c8935a', '#efe3c6'], speed: 30, up: 30, g: 160, life: 0.4 });
      if (P.digT <= 0) { finishClaim(); return; }
    } else {
      updateAim(room);
      var mv = moveVec();
      if (P.roll > 0) {
        P.roll -= dt; var rd = P.rollDir;
        P.trail.push({ x: P.x, y: P.y, t: 0.26 });
        if (P.trail.length > 9) P.trail.shift();
        movePlayer(rd.x * 250 * dt, rd.y * 250 * dt);
        if (Math.random() < dt * 60) emit(P.x, P.y + 5, 1, { cols: ['#efe3c6', '#c8b89a', '#9a8a6c'], speed: 14, up: 8, g: 0, life: 0.36 });
        if (P.roll <= 0) {
          P.rec = 0.15;
          emit(P.x, P.y + 5, 10, { cols: ['#efe3c6', '#c8b89a', '#9a8a6c'], speed: 38, up: 6, g: 40, life: 0.32, big: true });
          S.rings.push({ x: P.x, y: P.y + 4, r: 2, max: 14, t: 0, dur: 0.2, col: '#c8b89a' });
        }
      } else {
        if (mv.len) {
          P.fx = mv.x; P.fy = mv.y;
          var pspd = 112 * (P.rec > 0 ? 0.45 : 1);
          P.walk += dt * 10; movePlayer(mv.x * pspd * dt, mv.y * pspd * dt);
        } else P.walk = 0;
      }
      if (!S.pendingDoor && (P.kx || P.ky)) {
        movePlayer(P.kx * dt, P.ky * dt);
        P.kx *= Math.pow(0.0008, dt); P.ky *= Math.pow(0.0008, dt);
        if (Math.abs(P.kx) < 4) P.kx = 0; if (Math.abs(P.ky) < 4) P.ky = 0;
      }
      if (S.pendingDoor) {
        var d = S.pendingDoor; S.pendingDoor = null;
        var nid = room.doors[d];
        if (nid !== undefined) { enterRoom(nid, DIRS[d].opp); return; }
      }
      if (inHazard(room, P.x, P.y)) { if (P.inv <= 0 && P.iframe <= 0) hurtPlayer(1, P.x, P.y, true); }
      else { P.safeX = P.x; P.safeY = P.y; }
      collectPickups(room);
      updateProps(room, dt);
      updateEnemies(room, dt);
      updateBullets(room, dt);
      checkUnlocks();
      checkRoomClear(room);
    }
    updateAmbient(dt);
    S.clearedCount = countCleared();
    S.camX += (clamp(P.x, 120, 360) - S.camX) * Math.min(1, dt * 6);
  }
  /* ------------------------------------------------------------ room baking (background + lighting) */
  function rgba(col, a) { var v = hexv(col); return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')'; }
  function isFaceTile(room, tx, ty) { return tget(room, tx, ty) === 0 && (ty + 1 >= GH || tget(room, tx, ty + 1) !== 0); }
  function bakeRoomBg(room, pal) {
    var T = tiles(), c = cv(W, H), g = gc(c), tx, ty, i, x, y, code;
    /* seamless baked floor (continuous pixel noise, no 16x16 tile seams) + scattered flecks */
    g.drawImage(bakeFloorLayer(room, S.biome, S.seedNum), 0, 0);
    scatterFloorFlecks(room, S.biome, g, makeRng((S.seedNum ^ Math.imul(room.id + 3, 40503)) >>> 0));
    /* hazards, shallows, bridges */
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      code = tget(room, tx, ty); x = tx * 16; y = ty * 16;
      if (code === 2) g.drawImage(T.hazard[0], x, y);
      else if (code === 4) g.drawImage(T.shallow[(tx + ty) & 1], x, y);
    }
    for (i = 0; i < room.bridgeTiles.length; i++) { var bt = room.bridgeTiles[i]; g.drawImage(T.hazard[0], bt.x, bt.y); g.drawImage(T.bridge, bt.x, bt.y); }
    /* shoreline rims, foam, wall ambient occlusion */
    for (ty = 2; ty <= 18; ty++) for (tx = 1; tx <= 28; tx++) {
      code = tget(room, tx, ty); if (code === 0) continue;
      x = tx * 16; y = ty * 16;
      var up = tget(room, tx, ty - 1), dn = tget(room, tx, ty + 1), lf = tget(room, tx - 1, ty), rt = tget(room, tx + 1, ty);
      if (code === 1) {
        if (up === 0) dith(g, pal.floorDk, x, y, 16, 5, 5);
        if (lf === 0) dith(g, pal.floorDk, x, y, 4, 16, 5);
        if (rt === 0) dith(g, pal.floorDk, x + 12, y, 4, 16, 5);
        if (up === 2 || up === 3) { R(g, pal.floorDk, x, y, 16, 2); dith(g, pal.floorDk, x, y + 2, 16, 3, 4); }
        if (dn === 2 || dn === 3) { R(g, pal.floorDk, x, y + 14, 16, 2); }
        if (lf === 2 || lf === 3) R(g, pal.floorDk, x, y, 2, 16);
        if (rt === 2 || rt === 3) R(g, pal.floorDk, x + 14, y, 2, 16);
        if (up === 4) dith(g, pal.shallow.hi, x, y, 16, 2, 5);
      } else {
        var foam = pal.hazard.foam || '#eefcf6';
        if (up === 1) { R(g, foam, x, y, 16, 1); dith(g, foam, x, y + 1, 16, 2, 5); }
        if (dn === 1) R(g, foam, x, y + 15, 16, 1);
        if (lf === 1) { R(g, foam, x, y, 1, 16); dith(g, foam, x + 1, y, 2, 16, 5); }
        if (rt === 1) { R(g, foam, x + 15, y, 1, 16); dith(g, foam, x + 13, y, 2, 16, 5); }
      }
    }
    /* baked ground decals */
    for (i = 0; i < room.ground.length; i++) {
      var gd = room.ground[i], spr = T.decals[gd.t];
      if (spr) g.drawImage(spr[gd.v & 1], Math.round(gd.x), Math.round(gd.y));
    }
    /* carved stone steps into the cliff */
    for (i = 0; i < room.steps.length; i++) {
      var st = room.steps[i]; x = st.tx * 16; y = st.ty * 16;
      R(g, pal.wallFaceDk, x, y, st.w * 16, 16); R(g, pal.wallFace, x, y + 2, st.w * 16, 4); R(g, pal.wallFaceHi, x, y, st.w * 16, 1);
      R(g, OUT, x, y + 7, st.w * 16, 1); R(g, pal.wallFace, x, y + 9, st.w * 16, 4); R(g, pal.wallFaceHi, x, y + 8, st.w * 16, 1);
      R(g, OUT, x, y, st.w * 16, 1); R(g, OUT, x, y + 15, st.w * 16, 1); R(g, OUT, x, y, 1, 16); R(g, OUT, x + st.w * 16 - 1, y, 1, 16);
    }
    /* vault pedestal plate: ink frame, recessed shadow band, bevelled lip, carved plinth + brass X inlay */
    if (room.type === 'vault' && room.payoffPos) {
      var pp = room.payoffPos, cx = pp.x, cy = pp.y;
      R(g, OUT, cx - 19, cy - 7, 38, 21);
      dith(g, pal.floorDk, cx - 22, cy + 4, 44, 8, 6);
      R(g, pal.wallFaceDk, cx - 18, cy - 6, 36, 18);
      R(g, pal.wallFace, cx - 17, cy - 6, 34, 8); R(g, pal.wallFaceHi, cx - 16, cy - 6, 32, 2); R(g, pal.wallFaceHi, cx - 14, cy - 4, 28, 1);
      R(g, OUT, cx - 18, cy + 2, 36, 1); R(g, '#3a2a1e', cx - 17, cy + 3, 34, 1);
      R(g, pal.wallFaceDk, cx - 15, cy + 4, 30, 8); R(g, pal.wallFace, cx - 14, cy + 4, 28, 4); R(g, OUT, cx - 14, cy + 8, 28, 1); R(g, pal.wallFaceHi, cx - 13, cy + 4, 20, 1);
      R(g, pal.wallFaceDk, cx - 12, cy + 9, 24, 2); R(g, pal.wallFace, cx - 11, cy + 9, 22, 1);
      PX(g, OUT, cx - 16, cy + 5); PX(g, OUT, cx + 15, cy + 5); PX(g, BRASS_D, cx - 15, cy + 6); PX(g, BRASS_D, cx + 14, cy + 6);
      line(g, cx - 7, cy - 2, cx + 7, cy + 6, OUT, 3); line(g, cx + 7, cy - 2, cx - 7, cy + 6, OUT, 3);
      line(g, cx - 7, cy - 2, cx + 7, cy + 6, pal.brass, 2); line(g, cx + 7, cy - 2, cx - 7, cy + 6, pal.brass, 2);
      PX(g, pal.brassHi, cx - 5, cy - 2); PX(g, pal.brassHi, cx + 4, cy - 2); PX(g, pal.brassHi, cx, cy + 2);
    }
    /* recessed doorway throats: carved jambs, crisp lip highlight, ink reveals, brass threshold */
    if (room.doors.N !== undefined) {
      R(g, '#0b0908', 224, 0, 32, 18);
      for (i = 0; i < 4; i++) { R(g, pal.wallFaceDk, 226, i * 4, 28, 4); R(g, pal.wallFace, 227, i * 4, 26, 2); R(g, pal.wallFaceHi, 228, i * 4, 20, 1); R(g, OUT, 226, i * 4 + 3, 28, 1); }
      R(g, OUT, 224, 0, 2, 20); R(g, OUT, 254, 0, 2, 20); R(g, OUT, 224, 18, 32, 1);
      R(g, pal.wallFace, 226, 0, 2, 18); R(g, pal.wallFaceHi, 226, 0, 1, 17); R(g, pal.wallFace, 252, 0, 2, 18); R(g, pal.wallFaceHi, 253, 0, 1, 17);
      R(g, BRASS_D, 228, 19, 24, 1); R(g, pal.brassHi, 229, 19, 10, 1); dith(g, '#000000', 226, 0, 28, 3, 6);
    }
    if (room.doors.S !== undefined) {
      R(g, '#0b0908', 224, 304, 32, 16);
      R(g, OUT, 226, 304, 28, 16); R(g, pal.wallFace, 227, 305, 26, 4); R(g, pal.wallFaceHi, 228, 305, 22, 1); R(g, pal.wallFaceDk, 227, 309, 26, 1);
      R(g, pal.wallFace, 228, 311, 24, 4); R(g, pal.wallFaceHi, 229, 311, 18, 1); R(g, pal.wallFaceDk, 228, 315, 24, 1);
      R(g, OUT, 224, 304, 2, 16); R(g, OUT, 254, 304, 2, 16); R(g, pal.metalDk, 224, 302, 32, 2); R(g, pal.metalHi, 225, 302, 14, 1);
    }
    if (room.doors.W !== undefined) {
      R(g, '#0b0908', 0, 160, 15, 32); R(g, pal.wallFaceDk, 1, 162, 12, 28); R(g, pal.wallFace, 3, 163, 9, 26); R(g, pal.wallFaceHi, 3, 163, 6, 2);
      for (i = 0; i < 4; i++) { R(g, OUT, 1, 166 + i * 6, 12, 1); R(g, pal.wallFaceHi, 3, 167 + i * 6, 8, 1); R(g, pal.wallFaceDk, 3, 170 + i * 6, 8, 1); }
      R(g, OUT, 0, 160, 16, 1); R(g, OUT, 0, 191, 16, 1); R(g, OUT, 13, 160, 3, 32); R(g, BRASS_D, 13, 163, 1, 4); R(g, pal.brassHi, 13, 163, 1, 2); R(g, BRASS_D, 13, 185, 1, 4);
    }
    if (room.doors.E !== undefined) {
      R(g, '#0b0908', 465, 160, 15, 32); R(g, pal.wallFaceDk, 467, 162, 12, 28); R(g, pal.wallFace, 468, 163, 9, 26); R(g, pal.wallFaceHi, 471, 163, 5, 2);
      for (i = 0; i < 4; i++) { R(g, OUT, 467, 166 + i * 6, 12, 1); R(g, pal.wallFaceHi, 469, 167 + i * 6, 8, 1); R(g, pal.wallFaceDk, 469, 170 + i * 6, 8, 1); }
      R(g, OUT, 464, 160, 16, 1); R(g, OUT, 464, 191, 16, 1); R(g, OUT, 464, 160, 3, 32); R(g, BRASS_D, 466, 163, 1, 4); R(g, pal.brassHi, 466, 163, 1, 2); R(g, BRASS_D, 466, 185, 1, 4);
    }
    /* solid caps and side faces (front-facing facades join the Y-sorted queue) */
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      if (tget(room, tx, ty) !== 0) continue;
      if (isFaceTile(room, tx, ty)) continue;
      x = tx * 16; y = ty * 16;
      if (tx === 0 || tx === GW - 1) g.drawImage(T.side, x, y);
      else g.drawImage(T.cap[(tx * 5 + ty * 3 + room.id) % 3], x, y);
    }
    /* 1 px ink edges on solid tiles that touch open ground */
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      if (tget(room, tx, ty) !== 0) continue;
      x = tx * 16; y = ty * 16;
      if (tx > 0 && tget(room, tx - 1, ty) !== 0) R(g, OUT, x, y, 1, 16);
      if (tx < GW - 1 && tget(room, tx + 1, ty) !== 0) R(g, OUT, x + 15, y, 1, 16);
      if (ty > 0 && tget(room, tx, ty - 1) !== 0) R(g, OUT, x, y, 16, 1);
      if (!isFaceTile(room, tx, ty) && ty < GH - 1 && tget(room, tx, ty + 1) !== 0) R(g, OUT, x, y + 15, 16, 1);
    }
    return c;
  }
  function bakeRoomLight(room, pal) {
    var arch = ARCH[room.template] || {}, amb = arch.ambient !== undefined ? arch.ambient : (pal.ambient || 0.1);
    var lights = room.lights || [], i;
    if (!lights.length) { room.light = null; room.ambient = amb; return; }
    var dark = cv(W, H), dg = gc(dark);
    if (amb > 0.01) { dg.fillStyle = 'rgba(6,7,12,' + amb + ')'; dg.fillRect(0, 0, W, H); }
    var glow = cv(W, H), gg = gc(glow);
    var tmp = cv(W, H), tg = gc(tmp);
    for (i = 0; i < lights.length; i++) {
      var L = lights[i], col = L.col || pal.light || '#ffcf7a';
      tg.clearRect(0, 0, W, H);
      dithDiscA(tg, '#000', L.x, L.y, L.r, 4);
      dithDiscA(tg, '#000', L.x, L.y, Math.round(L.r * 0.78), 8);
      dithDiscA(tg, '#000', L.x, Math.round(L.y), Math.round(L.r * 0.55), 12);
      dithDiscA(tg, '#000', L.x, L.y, Math.round(L.r * 0.32), 16);
      dg.globalCompositeOperation = 'destination-out'; dg.drawImage(tmp, 0, 0); dg.globalCompositeOperation = 'source-over';
      /* stepped dithered light bands: five hard density tiers of solid tint (no soft radial alpha wash) */
      dithDiscA(gg, mix('#000000', col, 0.10), L.x, L.y, L.r, 3);
      dithDiscA(gg, mix('#000000', col, 0.17), L.x, L.y, Math.round(L.r * 0.86), 5);
      dithDiscA(gg, mix('#000000', col, 0.26), L.x, L.y, Math.round(L.r * 0.68), 8);
      dithDiscA(gg, mix('#000000', col, 0.38), L.x, L.y, Math.round(L.r * 0.46), 11);
      dithDiscA(gg, mix('#000000', col, 0.52), L.x, L.y, Math.round(L.r * 0.24), 14);
    }
    room.light = { dark: dark, glow: glow };
    room.ambient = amb;
  }

  /* ------------------------------------------------------------ room drawing helpers */
  /* Grounded contact shadow: integer-snapped dark-ink pool with a denser 1-tone inner core (no soft radial blur). */
  function shadow(g, x, y, rx, ry, core) {
    x = Math.round(x); y = Math.round(y);
    rx = Math.max(2, Math.round(rx)); ry = Math.max(1, Math.round(ry));
    var j, w;
    g.fillStyle = 'rgba(20,16,13,0.52)';
    for (j = -ry; j <= ry; j++) {
      w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01))));
      if (w > 0) g.fillRect(x - w, y + j, w * 2 + 1, 1);
    }
    if (core === false) return;
    g.fillStyle = 'rgba(20,16,13,0.84)';
    var crx = Math.max(1, rx - 3), cry = Math.max(0, ry - 1);
    for (j = -cry; j <= cry; j++) {
      w = Math.round(crx * Math.sqrt(Math.max(0, 1 - (j * j) / (cry * cry + 0.01))));
      if (w > 0) g.fillRect(x - w, y + j, w * 2 + 1, 1);
    }
  }
  /* Player contact shadow: flush under the boots; tightens and tucks under the rolled sprite during a dive-roll. */
  function playerShadow(P) {
    if (P.roll > 0) {
      var rk = clamp(P.roll / 0.30, 0, 1);
      return { x: Math.round(P.x), y: Math.round(P.y + 3), rx: Math.round(7 - rk), ry: 2 };
    }
    return { x: Math.round(P.x), y: Math.round(P.y), rx: 8, ry: 3 };
  }
  function drawFace(g, room, tx, ty) {
    var T = tiles();
    g.drawImage(T.face[(tx * 3 + ty * 5 + room.id) % 3], tx * 16, ty * 16);
  }
  function drawGate(g, room, dir, pal) {
    var gate = doorGate(room, dir); if (gate === 'none') return;
    var T = tiles(), pos = DOOR_GRATE[dir], vert = dir === 'W' || dir === 'E';
    if (gate === 'gates' || gate === 'locked') {
      var sp = vert ? T.grateV : T.grateH, k;
      if (vert) { for (k = pos.y; k < pos.y + pos.h; k += 16) g.drawImage(sp, pos.x, k); }
      else { for (k = pos.x; k < pos.x + pos.w; k += 16) g.drawImage(sp, k, pos.y); }
      if (!vert) { R(g, OUT, pos.x, dir === 'N' ? 29 : pos.y, pos.w, 2); R(g, pal.metalDk, pos.x, dir === 'N' ? 29 : pos.y, pos.w, 1); }
      else { R(g, OUT, dir === 'W' ? 13 : pos.x, pos.y, 2, pos.h); }
      if (gate === 'locked') {
        var lx = pos.x + pos.w / 2, ly = pos.y + pos.h / 2;
        if (dir === 'N') ly = pos.y + 22; else if (dir === 'S') ly = pos.y + 7; else if (dir === 'W') lx = pos.x + 7; else lx = pos.x + pos.w - 7;
        R(g, OUT, lx - 6, ly - 6, 12, 12); R(g, pal.brassDk, lx - 5, ly - 5, 10, 10); R(g, pal.brass, lx - 4, ly - 4, 8, 8); R(g, pal.brassHi, lx - 3, ly - 4, 5, 2);
        R(g, OUT, lx - 2, ly - 1, 4, 4); PX(g, '#1a1410', lx - 1, ly); PX(g, pal.brassHi, lx - 4, ly + 3);
      }
    } else {
      if (!vert) { R(g, pal.metalDk, pos.x, dir === 'N' ? 1 : pos.y + 1, pos.w, 2); R(g, pal.metalHi, pos.x, dir === 'N' ? 3 : pos.y + 3, pos.w, 1); }
      else { R(g, pal.metalDk, dir === 'W' ? 1 : pos.x + 1, pos.y, 2, pos.h); R(g, pal.metalHi, dir === 'W' ? 3 : pos.x + 3, pos.y, 1, pos.h); }
    }
  }
  function drawDecals(g, room) {
    var pal = BIOMES[S.biome] || BIOMES.ancient, i;
    if (!room.decals) return;
    for (i = 0; i < room.decals.length; i++) {
      var d = room.decals[i];
      if (d.t === 'casing') { R(g, pal.brassDk, d.x, d.y, 3, 1); PX(g, pal.brassHi, d.x, d.y); PX(g, pal.brass, d.x + 1, d.y); }
      else if (d.t === 'splinters') { R(g, pal.woodDk, d.x, d.y, 3, 1); PX(g, pal.woodHi, d.x + 1, d.y); PX(g, pal.wood, d.x + 2, d.y + 1); PX(g, pal.woodDk, d.x + 4, d.y + 2); }
      else if (d.t === 'impact') {
        if (d.v === 3) { R(g, OUT, d.x - 2, d.y - 1, 5, 3); R(g, pal.woodDk, d.x - 1, d.y - 1, 3, 1); PX(g, pal.woodHi, d.x, d.y - 1); PX(g, pal.woodDk, d.x + 2, d.y + 1); PX(g, pal.wood, d.x - 2, d.y + 1); }
        else if (d.v === 1) { R(g, OUT, d.x - 1, d.y - 1, 3, 3); PX(g, '#bfe8fb', d.x, d.y); PX(g, '#ffffff', d.x, d.y); PX(g, '#6fb4d8', d.x - 2, d.y + 1); PX(g, '#6fb4d8', d.x + 2, d.y - 1); PX(g, '#bfe8fb', d.x, d.y - 2); }
        else if (d.v === 2) { dithDiscA(g, OUT, d.x, d.y, 4, 7); PX(g, '#14100d', d.x, d.y); PX(g, '#3a2a24', d.x - 1, d.y); PX(g, '#ffd166', d.x + 2, d.y - 1); PX(g, '#8a7a62', d.x - 3, d.y + 1); PX(g, '#c8b89a', d.x + 1, d.y + 2); }
        else { dithDiscA(g, OUT, d.x, d.y, 3, 8); PX(g, '#14100d', d.x, d.y); PX(g, '#3a2a24', d.x - 1, d.y + 1); PX(g, '#8a7a62', d.x + 2, d.y); PX(g, '#ffd166', d.x - 2, d.y - 1); }
      }
      else if (d.t === 'scorch') {
        var r = d.v ? 12 : 15;
        dithDiscA(g, '#161210', d.x, d.y, r, 5); dithDiscA(g, '#161210', d.x, d.y, r - 4, 8); dithDiscA(g, '#3a2a24', d.x, d.y, r - 6, 3);
        PX(g, '#ff8a1c', d.x - 2, d.y); PX(g, '#c2451a', d.x + 3, d.y + 2); PX(g, '#1a1412', d.x + 1, d.y - 3);
      }
    }
  }
  function drawShrine(g, room, pal) {
    var sh = room.shrine; if (!sh) return;
    var bx0 = sh.x, by0 = sh.y;
    /* stone pedestal: 1 px ink frame, crisp top slab highlight, recessed plinth band, carved rune notches */
    R(g, OUT, bx0 - 12, by0 - 3, 24, 12);
    R(g, pal.wallFaceDk, bx0 - 11, by0 - 2, 22, 10); R(g, pal.wallFace, bx0 - 10, by0 - 3, 20, 5); R(g, pal.wallFaceHi, bx0 - 9, by0 - 3, 18, 1);
    R(g, OUT, bx0 - 11, by0 + 2, 22, 1); R(g, pal.wallFaceDk, bx0 - 10, by0 + 3, 20, 4); R(g, pal.wallFace, bx0 - 9, by0 + 3, 18, 2); R(g, OUT, bx0 - 10, by0 + 7, 20, 1);
    for (var i = -8; i <= 8; i += 4) { PX(g, OUT, bx0 + i, by0 + 4); PX(g, pal.wallFaceHi, bx0 + i + 1, by0 + 4); }
    line(g, bx0 - 7, by0 + 4, bx0 + 6, by0 - 3, OUT, 4); line(g, bx0 + 7, by0 + 4, bx0 - 6, by0 - 3, OUT, 4);
    line(g, bx0 - 7, by0 + 4, bx0 + 6, by0 - 3, pal.wood, 2); line(g, bx0 + 7, by0 + 4, bx0 - 6, by0 - 3, pal.woodHi, 2);
    if (!sh.used) {
      var fl = pal.flame, f2 = Math.floor(S.t * 9) % 3;
      R(g, fl[0], bx0 - 6, by0 - 12, 12, 10); R(g, fl[0], bx0 - 4, by0 - 17 - f2, 8, 7); R(g, fl[0], bx0 - 2, by0 - 21 - f2, 4, 5);
      PX(g, fl[0], bx0 - 8, by0 - 14); PX(g, fl[0], bx0 + 7, by0 - 13);
      R(g, fl[1], bx0 - 4, by0 - 12, 8, 8); R(g, fl[1], bx0 - 2, by0 - 17 - f2, 4, 7);
      R(g, fl[2], bx0 - 2, by0 - 10, 4, 6); R(g, fl[2], bx0 - 1, by0 - 15 - f2, 2, 5);
    } else { R(g, '#3a2a22', bx0 - 5, by0 - 4, 10, 3); PX(g, '#c1121f', bx0 - 3, by0 - 3); PX(g, '#c1121f', bx0 + 2, by0 - 2); }
  }
  function drawPayoff(g, room, pal) {
    var po = room.payoff; if (!po || !po.revealed) return;
    var gl = (Math.floor(S.t * 6) & 1), j;
    if (!po.claimed) {
      dithDiscA(g, BRASS, po.x, po.y - 2, 24 + gl * 3, 3); dithDiscA(g, BRASS_L, po.x, po.y - 2, 18 + gl * 2, 4); dithDiscA(g, '#fff6d8', po.x, po.y - 2, 11, 7);
      ring(g, po.x, po.y - 2, 18 + gl * 2, 16 + gl * 2, BRASS_L);
      ring(g, po.x, po.y - 2, 23 + gl * 2, 22 + gl * 2, BRASS_D);
    }
    if (S.quest === 'riddle' && !po.claimed) {
      var cy2 = po.y - 16;
      shadow(g, po.x, po.y - 6, 10, 3);
      disc(g, po.x, cy2, 10, OUT); disc(g, po.x, cy2, 9, BRASS_D); disc(g, po.x, cy2, 7, BRASS); disc(g, po.x, cy2, 4, BRASS_D);
      PX(g, BRASS_L, po.x - 5, cy2 - 5); PX(g, BRASS_L, po.x - 4, cy2 - 6); R(g, '#fff6d8', po.x - 1, cy2 - 1, 2, 2);
      for (j = 0; j < 4; j++) { var ra = j * Math.PI / 2 + S.t; PX(g, '#3a2a16', po.x + Math.round(Math.cos(ra) * 7), cy2 + Math.round(Math.sin(ra) * 7)); }
    } else {
      g.drawImage(po.claimed ? ART.chestOpen : ART.chest, po.x - 11, po.y - 22 + (po.claimed ? 0 : gl));
      if (!po.claimed && gl) { PX(g, '#fff6d8', po.x - 2, po.y - 18); PX(g, '#fff6d8', po.x + 4, po.y - 9); }
    }
  }
  function drawPickup(g, pk) {
    var bob = Math.round(Math.sin(S.t * 5 + pk.x) * 1.5), py = pk.y - 4 + bob;
    shadow(g, pk.x, pk.y + 3, pk.type === 'gun' ? 9 : 5, 2);
    if (pk.type === 'gun') {
      var gr = gunSkinRamp(pk.gun);
      dithDiscA(g, pk.dropped ? '#c8b89a' : BRASS, pk.x, py + 3, 13, 3);
      ring(g, pk.x, py + 3, 12, 11, pk.dropped ? '#c8b89a' : BRASS_L);
      R(g, OUT, pk.x - 12, py - 7, 24, 15); R(g, '#1c1510', pk.x - 11, py - 6, 22, 13);
      R(g, pk.dropped ? '#5a4a38' : BRASS_D, pk.x - 11, py - 6, 22, 1);
      if (window.GunVariants) GunVariants.draw(g, pk.gun, pk.x - 9, py - 5, 1, { ramp: [gr.l, gr.d, gr.b, gr.h] });
      if (!pk.dropped) { PX(g, '#fff6d8', pk.x - 13, py - 9); PX(g, BRASS_L, pk.x + 12, py - 9); }
      /* pickup card: family tag + compact 1-line mechanic summary */
      if (window.GunVariants) {
        var gvv = GunVariants.get(pk.gun);
        if (gvv) {
          var pline = GunVariants.familyTag(gvv) + ' ' + GunVariants.hudSummary(gvv), ptw = Art.textWidth(pline) + 8;
          var ptx = clamp(Math.round(pk.x - ptw / 2), 4, W - ptw - 4), pty0 = clamp(py - 25, 4, H - 14);
          R(g, 'rgba(12,9,7,0.84)', ptx, pty0, ptw, 12); R(g, BRASS, ptx, pty0, ptw, 1); R(g, OUT, ptx, pty0 + 12, ptw, 1);
          text(g, pline, ptx + 4, pty0 + 2, { color: 'gold', shadow: null });
        }
      }
      return;
    }
    if (pk.type === 'sword') {
      var sr = swordSkinRamp(pk.sword);
      dithDiscA(g, pk.dropped ? '#c8b89a' : BRASS, pk.x, py + 3, 13, 3);
      ring(g, pk.x, py + 3, 12, 11, pk.dropped ? '#c8b89a' : BRASS_L);
      R(g, OUT, pk.x - 12, py - 7, 24, 15); R(g, '#1c1510', pk.x - 11, py - 6, 22, 13);
      R(g, pk.dropped ? '#5a4a38' : BRASS_D, pk.x - 11, py - 6, 22, 1);
      if (window.SwordVariants) SwordVariants.draw(g, pk.sword, pk.x - 9, py - 5, 1, { ramp: [sr.l, sr.d, sr.b, sr.h] });
      if (!pk.dropped) { PX(g, '#fff6d8', pk.x - 13, py - 9); PX(g, BRASS_L, pk.x + 12, py - 9); }
      if (window.SwordVariants) {
        var svv = SwordVariants.get(pk.sword);
        if (svv) {
          var sline = SwordVariants.familyTag(svv) + ' ' + SwordVariants.hudSummary(svv), stw = Art.textWidth(sline) + 8;
          var stx = clamp(Math.round(pk.x - stw / 2), 4, W - stw - 4), sty0 = clamp(py - 25, 4, H - 14);
          R(g, 'rgba(12,9,7,0.84)', stx, sty0, stw, 12); R(g, BRASS, stx, sty0, stw, 1); R(g, OUT, stx, sty0 + 12, stw, 1);
          text(g, sline, stx + 4, sty0 + 2, { color: 'gold', shadow: null });
        }
      }
      return;
    }
    if (pk.type === 'coin') { R(g, OUT, pk.x - 4, py - 4, 8, 8); R(g, BRASS_D, pk.x - 3, py - 3, 6, 6); R(g, BRASS, pk.x - 2, py - 2, 4, 4); R(g, BRASS_L, pk.x - 2, py - 2, 2, 2); }
    else if (pk.type === 'ammo') { R(g, OUT, pk.x - 5, py - 4, 10, 8); R(g, '#4a525a', pk.x - 4, py - 3, 8, 6); R(g, '#9aa7b2', pk.x - 3, py - 2, 4, 2); R(g, BRASS, pk.x - 1, py, 3, 2); PX(g, BRASS_L, pk.x, py); }
    else { R(g, OUT, pk.x - 4, py - 4, 8, 8); R(g, '#c1121f', pk.x - 3, py - 3, 6, 6); R(g, '#e2443a', pk.x - 2, py - 2, 2, 2); R(g, '#6f9a4a', pk.x, py - 5, 2, 2); PX(g, '#ffd166', pk.x - 1, py - 3); }
  }
  function decorSprite(T, d, bf) {
    if (d.type === 'brazier') return T.brazier[bf];
    if (d.type === 'vent') return T.vent[bf];
    return T[d.type] || null;
  }
  function swayFrame(g, strip, x, y) {
    var f = strip[clamp(Math.round(1 + Math.sin(S.t * 1.7 + x * 0.05 + y * 0.03) * 1.25), 0, strip.length - 1)];
    return f || strip[0];
  }
  function drawDecorSprite(g, T, d, bf) {
    var spr = decorSprite(T, d, bf); if (!spr) return;
    if (Array.isArray(spr)) spr = swayFrame(g, spr, d.x, d.y);
    g.drawImage(spr, Math.round(d.x - spr.width / 2), Math.round(d.y - spr.height + 2));
  }
  /* Edge scenery draw: 3-frame strips sway with the wind (shared master box), 2-frame strips pulse a glint / ember.
     Hang items (vines, icicles) anchor at their top edge over a cliff or ruin face; the rest ground at their base. */
  function drawEdgeSprite(g, T, e) {
    var fr = T.edge && T.edge[e.t]; if (!fr) return;
    var f = fr[0];
    if (fr.length >= 3) f = fr[clamp(Math.round(1 + Math.sin(S.t * 1.7 + e.ph) * 1.25), 0, 2)];
    else if (fr.length === 2) f = fr[(Math.floor(S.t * 2.2 + e.ph) & 1)];
    if (e.hang) g.drawImage(f, Math.round(e.x - f.width / 2), Math.round(e.y));
    else g.drawImage(f, Math.round(e.x - f.width / 2), Math.round(e.y - f.height + 2));
  }
  function drawSolidSprite(g, T, s, bf) {
    var spr = s.type === 'brazier' ? T.brazier[bf] : s.type === 'vent' ? T.vent[bf] : T[s.type];
    if (Array.isArray(spr)) spr = swayFrame(g, spr, s.x, s.y);
    if (!spr || spr.getContext === undefined) spr = T.rock;
    g.drawImage(spr, Math.round(s.x - spr.width / 2), Math.round(s.y - spr.height + 2));
  }
  /* 360-degree reticle: brass ring + 4 ticks with a 1 px ink backing; auto-lock turns it red with brackets. */
  function drawReticle(g, x, y, lockOn) {
    x = Math.round(x); y = Math.round(y);
    var col = lockOn ? '#ff5a4a' : BRASS_L;
    ring(g, x, y, 8, 6, OUT); ring(g, x, y, 7, 6, col);
    R(g, OUT, x - 12, y - 1, 5, 3); R(g, OUT, x + 8, y - 1, 5, 3); R(g, OUT, x - 1, y - 12, 3, 5); R(g, OUT, x - 1, y + 8, 3, 5);
    R(g, col, x - 12, y, 4, 1); R(g, col, x + 9, y, 4, 1); R(g, col, x, y - 12, 1, 4); R(g, col, x, y + 9, 1, 4);
    R(g, OUT, x - 1, y - 1, 3, 3); PX(g, '#ffffff', x, y);
    if (lockOn) {
      var e = 11, l = 4;
      R(g, OUT, x - e - 1, y - e - 1, l + 2, 3); R(g, OUT, x - e - 1, y - e - 1, 3, l + 2);
      R(g, OUT, x + e - l - 1, y - e - 1, l + 2, 3); R(g, OUT, x + e - 2, y - e - 1, 3, l + 2);
      R(g, OUT, x - e - 1, y + e - 1, l + 2, 3); R(g, OUT, x - e - 1, y + e - l - 1, 3, l + 2);
      R(g, OUT, x + e - l - 1, y + e - 1, l + 2, 3); R(g, OUT, x + e - 2, y + e - l - 1, 3, l + 2);
      R(g, col, x - e, y - e, l, 1); R(g, col, x - e, y - e, 1, l);
      R(g, col, x + e - l, y - e, l, 1); R(g, col, x + e - 1, y - e, 1, l);
      R(g, col, x - e, y + e - 1, l, 1); R(g, col, x - e, y + e - l, 1, l);
      R(g, col, x + e - l, y + e - 1, l, 1); R(g, col, x + e - 1, y + e - l, 1, l);
    }
  }
  /* reticle target shared by the aim indicator and the Eye of Reach sightline readout */
  function aimPoint(room, P) {
    var rx, ry, lockOn = false;
    if (S.aim.hold && S.aim.drag && Math.hypot(S.aim.x, S.aim.y) > 0.2) {
      var dl = clamp(Math.hypot(S.aim.x, S.aim.y) * 0.22, 28, 84);
      rx = P.x + P.ax * dl; ry = (P.y - 4) + P.ay * dl;
    } else if (S.aim.hold && S.aim.auto) {
      var ne = nearestEnemy(room);
      if (ne) { rx = ne.x; ry = ne.y - 5; lockOn = true; } else { rx = P.x + P.ax * 36; ry = P.y - 4 + P.ay * 36; }
    } else if (S.aimMode === 'mouse' && S.mouse.ok) { rx = S.mouse.x; ry = S.mouse.y; }
    else { rx = P.x + P.ax * 36; ry = P.y - 4 + P.ay * 36; }
    return { x: clamp(rx, 10, W - 10), y: clamp(ry, 10, H - 10), lockOn: lockOn };
  }
  /* Eye of Reach only: subtle thin sightline telegraph along the aim ray (no zoom UI, no cone) */
  function sightline(room, P, rx, ry) {
    if (!P || S.phase !== 'play' || !gunSpec(S.gun).sight) return { on: false, len: 0 };
    var sx = rx - P.x, sy = ry - (P.y - 4), sl = Math.hypot(sx, sy);
    if (sl < 6) return { on: true, len: 0 };
    var ux = sx / sl, uy = sy / sl, mx0 = P.x + ux * 15, my0 = (P.y - 4) + uy * 15, len = 0;
    for (var k = 0; k < Math.min(sl, 200); k += 2) {
      var qx = mx0 + ux * k, qy = my0 + uy * k;
      if (qx < 4 || qx > W - 4 || qy < 4 || qy > H - 4 || pointWall(room, qx, qy)) break;
      len = k;
    }
    return { on: true, len: Math.round(len) };
  }
  /* aim tracer dots + reticle. Mouse aims at the cursor; touch drag aims along the drag vector; tap-hold locks. */
  function drawAimIndicator(g, room, P) {
    if (!P || S.phase !== 'play') return;
    var ap = aimPoint(room, P), rx = ap.x, ry = ap.y, lockOn = ap.lockOn;
    var px0 = P.x + P.ax * 12, py0 = (P.y - 4) + P.ay * 12, ang = Math.atan2(ry - (P.y - 4), rx - P.x), tlen = Math.hypot(rx - px0, ry - py0);
    for (var k = 0; k < tlen - 8; k += 6) {
      var tx = Math.round(px0 + Math.cos(ang) * k), ty = Math.round(py0 + Math.sin(ang) * k);
      R(g, OUT, tx - 1, ty - 1, 3, 3); PX(g, (k / 6) % 2 < 1 ? BRASS_L : '#efe3c6', tx, ty);
    }
    var sl = sightline(room, P, rx, ry);
    if (sl.on && sl.len > 6) {
      var sux = (rx - P.x) / (Math.hypot(rx - P.x, ry - (P.y - 4)) || 1), suy = (ry - (P.y - 4)) / (Math.hypot(rx - P.x, ry - (P.y - 4)) || 1);
      var smx = P.x + sux * 15, smy = (P.y - 4) + suy * 15;
      g.globalAlpha = 0.58;
      for (var sk = 4; sk < sl.len; sk += 7) PX(g, '#bfe8fb', Math.round(smx + sux * sk), Math.round(smy + suy * sk));
      g.globalAlpha = 1;
    }
    drawReticle(g, rx, ry, lockOn);
  }

  /* ------------------------------------------------------------ render the 480x320 room buffer */
  function renderRoom() {
    var g = gctx; if (!g) return;
    var room = S.room, P = S.P, pal = BIOMES[S.biome] || BIOMES.ancient, T = tiles(), i, j, tx, ty;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = pal.backdrop; g.fillRect(0, 0, W, H);
    if (!room || !P) return;
    var sx = 0, sy = 0;
    if (S.shake > 0.25) { sx = Math.round((Math.random() * 2 - 1) * S.shake); sy = Math.round((Math.random() * 2 - 1) * S.shake); }
    g.save(); g.translate(sx, sy);
    if (!room.bg) room.bg = bakeRoomBg(room, pal);
    if (room.light === null) bakeRoomLight(room, pal);
    g.drawImage(room.bg, 0, 0);
    /* animated hazard frames (3 frames) + shimmering shallows */
    var hf = Math.floor(S.t * 4.5) % 3, sf = Math.floor(S.t * 3) & 1;
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) {
      var c = tget(room, tx, ty);
      if (c === 2) g.drawImage(T.hazard[hf], tx * 16, ty * 16);
      else if (c === 4) g.drawImage(T.shallow[(sf + tx) & 1], tx * 16, ty * 16);
    }
    drawDecals(g, room);
    /* flat edge dressing (damp rim highlights, glowing magma fissures) sits over the floor */
    if (room.edge) for (i = 0; i < room.edge.length; i++) { var efl = room.edge[i]; if (efl.flat) drawEdgeSprite(g, T, efl); }
    var bf = (Math.floor(S.t * 7) & 1);
    /* grounded contact shadows (under everything): ink pool + 1-tone inner core, integer snapped, flush under feet */
    for (i = 0; i < room.solids.length; i++) { var s0 = room.solids[i]; shadow(g, s0.x, s0.y + 2, (s0.hw || 7) + 2, 3); }
    for (i = 0; i < room.decor.length; i++) { var d0 = room.decor[i]; if (d0.type === 'palm' || d0.type === 'pine') shadow(g, d0.x, d0.y + 3, 10, 3); else if (d0.type !== 'floe' && d0.type !== 'plank') shadow(g, d0.x, d0.y + 3, 7, 2); }
    if (room.edge) for (i = 0; i < room.edge.length; i++) { var e0s = room.edge[i]; if (e0s.shadow > 0) shadow(g, e0s.x, e0s.y + 3, e0s.shadow, e0s.shadow > 10 ? 3 : 2); }
    for (i = 0; i < room.props.length; i++) {
      var p0 = room.props[i]; if (p0.dead) continue;
      if (p0.cover) shadow(g, p0.x, p0.y + 4, p0.upright ? 10 : 12, p0.upright ? 3 : 2);
      else shadow(g, p0.x, p0.y + 4, p0.type === 'keg' ? 7 : 8, p0.type === 'keg' ? 2 : 3);
    }
    for (i = 0; i < room.pickups.length; i++) { var pk0 = room.pickups[i]; shadow(g, pk0.x, pk0.y + 2, pk0.type === 'gun' ? 8 : 4, pk0.type === 'gun' ? 2 : 1); }
    if (room.shrine) shadow(g, room.shrine.x, room.shrine.y + 6, 13, 3);
    if (room.payoff && room.payoff.revealed) shadow(g, room.payoff.x, room.payoff.y - 4, 11, 3);
    for (i = 0; i < room.enemies.length; i++) { var e0 = room.enemies[i]; if (!e0.dead && e0.spawnT <= 0) shadow(g, e0.x, e0.y + 2, e0.kind === 'captain' ? 11 : 8, 3); }
    var psh0 = playerShadow(P); shadow(g, psh0.x, psh0.y, psh0.rx, psh0.ry);
    /* Y-sorted draw queue: facades, solids, decor, props, pickups, shrine, payoff, enemies, player */
    var q = [];
    for (ty = 0; ty < GH; ty++) for (tx = 0; tx < GW; tx++) if (isFaceTile(room, tx, ty)) q.push({ y: (ty + 1) * 16, k: 0, a: tx, b: ty });
    for (i = 0; i < room.solids.length; i++) q.push({ y: room.solids[i].y, k: 1, a: room.solids[i] });
    for (i = 0; i < room.decor.length; i++) q.push({ y: room.decor[i].y, k: 2, a: room.decor[i] });
    if (room.edge) for (i = 0; i < room.edge.length; i++) { var ee0 = room.edge[i]; if (!ee0.flat) q.push({ y: ee0.sy, k: 2, e: 1, a: ee0 }); }
    for (i = 0; i < room.props.length; i++) if (!room.props[i].dead) q.push({ y: room.props[i].y, k: 3, a: room.props[i] });
    for (i = 0; i < room.pickups.length; i++) q.push({ y: room.pickups[i].y, k: 4, a: room.pickups[i] });
    if (room.shrine) q.push({ y: room.shrine.y + 4, k: 5, a: null });
    if (room.payoff && room.payoff.revealed) q.push({ y: room.payoff.y - 2, k: 6, a: room.payoff });
    for (i = 0; i < room.enemies.length; i++) q.push({ y: room.enemies[i].y, k: 7, a: room.enemies[i] });
    q.push({ y: P.y, k: 8, a: null });
    q.sort(function (a, b) { return a.y - b.y; });
    for (i = 0; i < q.length; i++) {
      var it = q[i], a = it.a;
      if (it.k === 0) drawFace(g, room, it.a, it.b);
      else if (it.k === 1) drawSolidSprite(g, T, a, bf);
      else if (it.k === 2) { if (it.e) drawEdgeSprite(g, T, a); else drawDecorSprite(g, T, a, bf); }
      else if (it.k === 3) {
        var p = a;
        if (p.cover) {
          var cspr = coverSprite(T, p);
          var cox = Math.round(p.x - cspr.width / 2), coy = Math.round(p.y - cspr.height + (p.upright ? 3 : 6));
          g.drawImage(cspr, cox, coy);
          if (p.hitT > 0) { R(g, OUT, cox + 3, coy + 3, cspr.width - 6, 3); R(g, '#fff6d8', cox + 4, coy + 4, cspr.width - 8, 1); }
          if (!p.upright) { /* flip hint chevron above knocked-over cover */
            var hv = (Math.floor(S.t * 4) & 1);
            PX(g, OUT, p.x - 1, p.y - cspr.height + 1 - hv); PX(g, BRASS_L, p.x, p.y - cspr.height + 2 - hv); PX(g, OUT, p.x + 1, p.y - cspr.height + 1 - hv);
          }
        } else {
          if (p.type === 'keg' && p.fuse > 0) {
            var pul = (Math.floor(S.t * 30) & 1);
            dithDiscA(g, '#ff7a1c', p.x, p.y - 2, 13 + pul * 2, 3); dithDiscA(g, '#fff2b0', p.x, p.y - 2, 10 + pul, 6);
          }
          var spr = propSprite(p.type);
          g.drawImage(spr, Math.round(p.x - 8 - (p.hitT > 0 ? 1 : 0)), Math.round(p.y - 14 - (p.hitT > 0 ? 1 : 0)));
          if (p.hitT > 0) { R(g, OUT, p.x - 6, p.y - 11, 10, 3); R(g, '#fff6d8', p.x - 5, p.y - 10, 8, 1); }
          if (p.type === 'keg' && p.fuse > 0) { PX(g, '#fff6d8', p.x + ((Math.floor(S.t * 40) & 3) - 2), p.y - 17); PX(g, '#ffd166', p.x, p.y - 19 - (Math.floor(S.t * 24) & 1)); }
        }
      }
      else if (it.k === 4) drawPickup(g, a);
      else if (it.k === 5) drawShrine(g, room, pal);
      else if (it.k === 6) drawPayoff(g, room, pal);
      else if (it.k === 7) drawEnemySprite(g, a, pal);
      else if (it.k === 8) drawPlayerSprite(g, P, T);
    }
    /* iron grates and brass locks at the doorways */
    for (i = 0; i < DIR_LIST.length; i++) { var gd = DIR_LIST[i]; if (room.doors[gd] !== undefined) drawGate(g, room, gd, pal); }
    /* enemy telegraph overlays: ink-backed crisp rays, advance chevrons, dotted aim lines and a muzzle glint */
    for (i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      var thx = Math.round(e.x), thy = Math.round(e.y);
      if (e.state === 'wind' || e.state === 'fan') {
        var tw = e.state === 'fan' ? 3 : 1;
        for (var fk = -tw; fk <= tw; fk += (tw > 1 ? 1 : 2)) {
          var fa = Math.atan2(e.ty, e.tx) + fk * 0.28;
          line(g, thx, thy - 20, thx + Math.cos(fa) * 26, thy - 20 + Math.sin(fa) * 26, OUT, 3);
          line(g, thx, thy - 20, thx + Math.cos(fa) * 26, thy - 20 + Math.sin(fa) * 26, fk === 0 ? '#ffd166' : '#ff9a3c', 1);
        }
        if (e.state === 'wind') {
          var cph = (Math.floor(S.t * 14) & 1);
          for (var cq = 0; cq < 2; cq++) {
            var cd2 = 24 + cq * 7 + cph * 2, ccx = Math.round(e.x + e.tx * cd2), ccy = Math.round(e.y - 4 + e.ty * cd2);
            line(g, ccx - e.ty * 4, ccy + e.tx * 4, ccx + e.tx * 2, ccy + e.ty * 2, OUT, 2);
            line(g, ccx + e.ty * 4, ccy - e.tx * 4, ccx + e.tx * 2, ccy + e.ty * 2, OUT, 2);
            PX(g, '#ffd166', ccx + Math.round(e.tx * 2), ccy + Math.round(e.ty * 2));
          }
        }
      }
      if ((e.kind === 'marksman' || e.kind === 'grunt' || e.kind === 'captain') && e.state === 'aim') {
        var acol = e.variant === 'shadow' ? '#c8a0ff' : e.kind === 'marksman' ? '#ff5a4a' : '#ffd166', startK = 12;
        for (var k = startK; k < 170; k += 6) {
          var lx = e.x + e.tx * k, ly = e.y - 4 + e.ty * k;
          if (lx < 4 || lx > W - 4 || ly < 4 || ly > H - 4 || pointWall(room, lx, ly)) break;
          R(g, OUT, lx - 2, ly - 2, 4, 4); PX(g, acol, lx - 1, ly - 1); PX(g, acol, lx, ly); PX(g, acol, lx + 1, ly + 1);
          if ((k / 6) % 4 === 0) { PX(g, '#fff6d8', lx - 1, ly); PX(g, '#fff6d8', lx, ly - 1); }
        }
        var mxx = Math.round(e.x + e.tx * 10), myy = Math.round(e.y - 4 + e.ty * 10);
        dithDiscA(g, acol, mxx, myy, 5, 4); dithDiscA(g, acol, mxx, myy, 3, 9);
        ring(g, mxx, myy, 4, 2, OUT); PX(g, '#ffffff', mxx, myy);
      }
      if (e.kind === 'runner' && e.fuse < 1.2) {
        var pulr = 8 + ((Math.floor(S.t * 18) & 1) ? 2 : 0);
        ring(g, e.x, e.y - 2, pulr + 1, pulr - 1, OUT); ring(g, e.x, e.y - 2, pulr, pulr - 2, e.fuse < 0.6 ? '#ff5a1a' : '#ffd166');
      }
    }
    /* bullets: long steel bolt for the Eye of Reach, small pellets for the Blunderbuss, round shot for the Flintlock */
    for (i = 0; i < S.pb.length; i++) {
      var b = S.pb[i], bxi = Math.round(b.x), byi = Math.round(b.y);
      if (b.gun === 'eye_of_reach') {
        line(g, bxi - b.vx * 0.018, byi - b.vy * 0.018, bxi, byi, OUT, 3);
        line(g, bxi - b.vx * 0.018, byi - b.vy * 0.018, bxi, byi, b.col || '#bfe8fb', 1);
        R(g, OUT, bxi - 2, byi - 2, 5, 5); R(g, '#fff6d8', bxi - 1, byi - 1, 3, 3);
      } else if (b.gun === 'blunderbuss') {
        R(g, OUT, bxi - 2, byi - 2, 4, 4); R(g, b.col || '#ffd166', bxi - 1, byi - 1, 2, 2); PX(g, '#fff6d8', bxi, byi);
      } else {
        var fhx = Math.round(bxi - b.vx * 0.02), fhy = Math.round(byi - b.vy * 0.02);
        dithDiscA(g, b.col || '#ffd166', fhx, fhy, 4, 3); dithDiscA(g, b.col || '#ffd166', fhx, fhy, 3, 7);
        R(g, OUT, bxi - 3, byi - 3, 6, 6); R(g, b.col || '#ffd166', bxi - 2, byi - 2, 4, 4); R(g, '#fff6d8', bxi - 1, byi - 1, 2, 2);
      }
    }
    /* enemy orbs: high-contrast balls with stepped dithered halo bands and a crisp 1 px #14100d rim */
    for (i = 0; i < S.eb.length; i++) {
      var eb = S.eb[i], bc = eb.col || '#fff2b0', bx0 = Math.round(eb.x), by0 = Math.round(eb.y);
      dithDiscA(g, bc, bx0, by0, 10, 2); dithDiscA(g, bc, bx0, by0, 8, 4); dithDiscA(g, bc, bx0, by0, 6, 8);
      disc(g, bx0, by0, 5, OUT);
      disc(g, bx0, by0, 4, bc);
      disc(g, bx0, by0, 2, '#ffffff');
      PX(g, '#ffffff', bx0 - 2, by0 - 2); PX(g, bc, bx0 - 3, by0 - 1);
    }
    /* muzzle flash: sized and shaped per firearm (flintlock star, Eye lance, Blunderbuss fan) */
    if (S.muzzle > 0) {
      var mg = gunSpec(S.muzzleGun || S.gun), ml2 = mg.id === 'eye_of_reach' ? 17 : mg.id === 'blunderbuss' ? 14 : 12;
      var mfrac = clamp(S.muzzle / Math.max(0.01, mg.muzzle), 0, 1), mboost = mfrac > 0.55 ? 1 : 0;
      var mx = Math.round(P.x + P.ax * ml2), my = Math.round(P.y - 4 + P.ay * ml2);
      if (mg.id === 'eye_of_reach') {
        line(g, mx - P.ax * 7, my - P.ay * 7, mx + P.ax * (10 + mboost * 3), my + P.ay * (10 + mboost * 3), OUT, 3);
        line(g, mx - P.ax * 7, my - P.ay * 7, mx + P.ax * (10 + mboost * 3), my + P.ay * (10 + mboost * 3), '#bfe8fb', 1);
        line(g, mx - P.ay * 5, my + P.ax * 5, mx + P.ay * 5, my - P.ax * 5, OUT, 3);
        line(g, mx - P.ay * 4, my + P.ax * 4, mx + P.ay * 4, my - P.ax * 4, '#bfe8fb', 1);
        disc(g, mx, my, 4, OUT); disc(g, mx, my, 3, '#bfe8fb'); disc(g, mx, my, 1, '#ffffff');
      } else if (mg.id === 'blunderbuss') {
        disc(g, mx, my, 8 + mboost, OUT); disc(g, mx, my, 6 + mboost, '#ffd166'); disc(g, mx, my, 4 + mboost, '#ff8a1c'); disc(g, mx, my, 2, '#fff6d8');
        var mbase = Math.atan2(P.ay, P.ax);
        for (var mf = -2; mf <= 2; mf++) {
          var ma = mbase + mf * 0.3; line(g, mx, my, mx + Math.cos(ma) * (11 + mboost * 2), my + Math.sin(ma) * (11 + mboost * 2), OUT, 2);
          PX(g, mf === 0 ? '#fff6d8' : '#ffd166', mx + Math.round(Math.cos(ma) * (10 + mboost * 2)), my + Math.round(Math.sin(ma) * (10 + mboost * 2)));
        }
      } else {
        disc(g, mx, my, 5 + mboost, OUT); disc(g, mx, my, 3 + mboost, '#ffd166'); disc(g, mx, my, 2, '#fff6d8');
        line(g, mx - P.ax * 5, my - P.ay * 5, mx + P.ax * (7 + mboost * 2), my + P.ay * (7 + mboost * 2), OUT, 3);
        line(g, mx - P.ax * 5, my - P.ay * 5, mx + P.ax * (7 + mboost * 2), my + P.ay * (7 + mboost * 2), '#fff6d8', 1);
        PX(g, '#ffd166', mx - Math.round(P.ay * (4 + mboost)), my + Math.round(P.ax * (4 + mboost)));
        PX(g, '#ffd166', mx + Math.round(P.ay * (4 + mboost)), my - Math.round(P.ax * (4 + mboost)));
      }
    }
    /* sword arcs */
    for (i = 0; i < S.slashes.length; i++) {
      var sl = S.slashes[i], sp2 = 1 - sl.t / sl.dur, ang = Math.atan2(sl.dy, sl.dx), R0 = (sl.reach || 44) - (1 - sp2) * 6, span = Math.max(0.6, Math.acos(clamp(sl.arc === undefined ? 0.32 : sl.arc, -1, 1))), a0 = ang - span + sp2 * 0.5, a1 = ang + span - sp2 * 0.5;
      for (var ri = 0; ri < 3; ri++) {
        var rr2 = R0 - ri * 6 - (1 - sp2) * 9;
        if (rr2 < 8) continue;
        var col = ri === 0 ? OUT : ri === 1 ? (sl.combo === 3 ? '#ffe28a' : '#fff6d8') : (sl.combo === 3 ? '#ffd166' : '#c5d0d8');
        for (var kk = 0; kk <= 12; kk++) {
          var aa = a0 + (a1 - a0) * kk / 12, ax = sl.x + Math.cos(aa) * rr2, ay = sl.y + Math.sin(aa) * rr2;
          if (ri === 0) R(g, OUT, ax - 2, ay - 2, 4, 4); else R(g, col, ax - 1, ay - 1, 2, 2);
        }
      }
    }
    /* particles */
    for (i = 0; i < S.parts.length; i++) {
      var pt = S.parts[i], ps = pt.l < pt.m * 0.35 ? 1 : pt.s;
      R(g, pt.c, Math.round(pt.x), Math.round(pt.y), ps, ps);
    }
    /* blast rings */
    for (i = 0; i < S.rings.length; i++) {
      var rg = S.rings[i], rk = rg.t / rg.dur, rad = Math.round(rg.r + (rg.max - rg.r) * rk);
      if (rad < 2) continue;
      ring(g, rg.x, rg.y, rad, Math.max(0, rad - 4), '#fff6d8');
      if (rad > 4) ring(g, rg.x, rg.y, rad - 1, Math.max(0, rad - 3), rg.col);
    }
    /* variant world fx: tar patches, arc jumps, rail beams */
    for (i = 0; i < S.gvFx.length; i++) {
      var gfx = S.gvFx[i];
      if (gfx.type === 'tar') {
        var ta = gfx.t / gfx.dur;
        ring(g, Math.round(gfx.x), Math.round(gfx.y), Math.round(gfx.r), Math.round(gfx.r - 3), OUT);
        ring(g, Math.round(gfx.x), Math.round(gfx.y), Math.max(2, Math.round(gfx.r - 2)), Math.max(1, Math.round(gfx.r - 4)), ta > 0.3 ? '#1a120e' : '#3a2d20');
      } else if (gfx.type === 'patch') {
        var pa = gfx.t / gfx.dur, pcol = gfx.kind === 'ember' ? '#ff8a1c' : gfx.kind === 'frost' ? '#bfe8fb' : '#3a2d20';
        var pcol2 = gfx.kind === 'ember' ? '#ffd166' : gfx.kind === 'frost' ? '#fff6d8' : '#1a120e';
        ring(g, Math.round(gfx.x), Math.round(gfx.y), Math.round(gfx.r), Math.round(gfx.r - 3), OUT);
        ring(g, Math.round(gfx.x), Math.round(gfx.y), Math.max(2, Math.round(gfx.r - 2)), Math.max(1, Math.round(gfx.r - 4)), pa > 0.3 ? pcol : pcol2);
        if (gfx.kind !== 'tar') for (var pd = 0; pd < 4; pd++) { var pdx = Math.round(gfx.x + Math.cos(pd * 1.7 + S.t * 3) * gfx.r * 0.45), pdy = Math.round(gfx.y + Math.sin(pd * 2.3 + S.t * 2) * gfx.r * 0.3); PX(g, pcol2, pdx, pdy); }
      } else if (gfx.type === 'arc') {
        line(g, gfx.x1, gfx.y1, gfx.x2, gfx.y2, OUT, 3); line(g, gfx.x1, gfx.y1, gfx.x2, gfx.y2, '#bfe8fb', 1);
        PX(g, '#fff6d8', Math.round((gfx.x1 + gfx.x2) / 2), Math.round((gfx.y1 + gfx.y2) / 2));
      } else if (gfx.type === 'beam') {
        line(g, gfx.x1, gfx.y1, gfx.x2, gfx.y2, OUT, (gfx.w || 5) + 2); line(g, gfx.x1, gfx.y1, gfx.x2, gfx.y2, gfx.col || '#bfe8fb', gfx.w || 5);
        line(g, gfx.x1, gfx.y1, gfx.x2, gfx.y2, '#fff6d8', 1);
      }
    }
    /* stepped dithered light bands (constant composite, no pulsing alpha wash) */
    if (room.light) {
      g.drawImage(room.light.dark, 0, 0);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(room.light.glow, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
    /* 360-degree reticle, tracer dots and auto-lock brackets stay above the dithered light pools */
    drawAimIndicator(g, room, P);
    /* screen flash */
    if (S.flash > 0) { g.fillStyle = 'rgba(255,246,224,' + Math.min(0.75, S.flash * 1.4) + ')'; g.fillRect(0, 0, W, H); }
    /* opening wipe bars */
    if (S.wipe > 0) {
      var ww = Math.round(W * (S.wipe / 0.12));
      R(g, '#14100d', 0, 0, Math.round(ww / 2), H); R(g, '#14100d', W - Math.round(ww / 2), 0, Math.round(ww / 2), H);
    }
  }
  function drawEnemySprite(g, en, pal) {
    var i;
    if (en.dead) {
      if (en.deadT > 0.32) return;
      var dspr = enemySpr(en.kind, en.variant, false);
      g.globalAlpha = Math.max(0, 1 - en.deadT / 0.32) * 0.7;
      g.drawImage(dspr, Math.round(en.x - dspr.width / 2), Math.round(en.y - dspr.height + 2 + en.deadT * 22));
      g.globalAlpha = 1;
      return;
    }
    if (en.spawnT > 0) {
      var tt = 1 - en.spawnT / 0.72; tt = clamp(tt, 0, 1);
      var rr = Math.round(4 + (1 - tt) * 9);
      ring(g, en.x, en.y, rr + 2, rr, OUT); ring(g, en.x, en.y, rr, rr - 2, en.variant === 'shadow' ? '#a97aca' : en.variant === 'gilded' ? '#ffd166' : '#d9b26a');
      dithDiscA(g, en.variant === 'shadow' ? '#6a3f8a' : '#d9b26a', en.x, en.y, 8, 4 + Math.floor(tt * 5));
      R(g, '#ded7be', en.x - 3, en.y - 1, 5, 2); R(g, '#9a927c', en.x + 1, en.y - 2, 4, 2);
      return;
    }
    var wind = en.state === 'wind' || en.state === 'fan' || (en.kind === 'runner' && en.fuse < 1.0) || (en.state === 'aim' && en.stT < 0.3);
    var flashing = (en.flashT || 0) > 0;
    var es = enemySpr(en.kind, en.variant, wind, flashing);
    var bob2 = Math.round(Math.sin(S.t * 6 + en.bob) * 1);
    var tilt = enemyTilt(en);
    var ex = Math.round(en.x - es.width / 2), ey = Math.round(en.y - es.height + 1 + bob2 - (en.hitT > 0 ? 1 : 0));
    if (en.state === 'lunge') ey += 1;
    drawTiltSprite(g, es, ex, ey, tilt);
    if (en.state === 'wind' || en.state === 'fan' || (en.state === 'aim' && en.stT < 0.45)) { R(g, OUT, en.x - 4, en.y - es.height - 12, 8, 13); R(g, '#ffd166', en.x - 2, en.y - es.height - 10, 4, 6); R(g, '#ffd166', en.x - 2, en.y - es.height - 3, 4, 3); }
    if (en.kind === 'runner' && en.fuse < 1.4) { PX(g, '#fff6d8', ex + 3 + ((Math.floor(S.t * 30) & 1)), ey + 2 - ((Math.floor(S.t * 22) & 1))); }
    if (en.maxHp > 2 && en.hp < en.maxHp) {
      var bw2 = en.kind === 'captain' ? 26 : 16, bx2 = Math.round(en.x - bw2 / 2), by2 = en.y - es.height - 5;
      R(g, OUT, bx2 - 1, by2 - 1, bw2 + 2, 4); R(g, '#3a1512', bx2, by2, bw2, 2); R(g, '#e2443a', bx2, by2, Math.max(1, Math.round(bw2 * en.hp / en.maxHp)), 2);
    }
  }
  /* Knockback lean: a strong sideways kick leans the body, a pure vertical hit gives a short recoil lean. */
  function enemyTilt(en) {
    var kx = en.kx || 0, ky = en.ky || 0, t = Math.round(kx * 0.018);
    if (Math.abs(kx) < 30 && Math.abs(ky) > 30) t += (ky > 0 ? 1 : -1) * 2;
    return clamp(t, -3, 3);
  }
  /* integer-sliced lean so knockback tilts the whole sprite without blurring the pixel grid */
  function drawTiltSprite(g, spr, x, y, tilt) {
    if (!tilt) { g.drawImage(spr, x, y); return; }
    var h = spr.height, bands = 6, b, y0, y1, f;
    for (b = 0; b < bands; b++) {
      y0 = Math.floor(b * h / bands); y1 = Math.floor((b + 1) * h / bands);
      f = 1 - b / (bands - 1);
      g.drawImage(spr, 0, y0, spr.width, y1 - y0, x + Math.round(tilt * f), y + y0, spr.width, y1 - y0);
    }
  }
  function drawPlayerSprite(g, P, T) {
    var i, rolling = P.roll > 0;
    /* ghosted afterimages during the dive-roll (i-frame tuck) */
    if (P.trail && P.trail.length) {
      for (i = 0; i < P.trail.length; i++) {
        var g0 = P.trail[i], ga = 0.08 + 0.30 * Math.max(0, g0.t / 0.26);
        g.globalAlpha = ga; g.drawImage(ART.roll, Math.round(g0.x - 7), Math.round(g0.y - 8)); g.globalAlpha = 1;
      }
    }
    var blink = P.inv > 0 && !rolling && (Math.floor(S.t * 22) & 1);
    if (blink) return;
    if (rolling) {
      var fl = (Math.floor(S.t * 44) & 1);
      if (fl) { dithDiscA(g, '#bfe8fb', P.x, P.y - 4, 12, 3); dithDiscA(g, '#ffffff', P.x, P.y - 4, 9, 5); }
      g.globalAlpha = fl ? 0.96 : 0.6;
      g.drawImage(ART.roll, Math.round(P.x - 7), Math.round(P.y - 8));
      g.globalAlpha = 1;
      ring(g, P.x, P.y - 4, 12, 10, fl ? '#efe3c6' : '#bfe8fb');
      return;
    }
    var hs = heroSpr(), hb = (moveVec().len && (Math.floor(S.t * 10) & 1)) ? 1 : 0;
    if (P.face < 0) { g.save(); g.translate(Math.round(P.x), 0); g.scale(-1, 1); g.drawImage(hs, -8, Math.round(P.y - 20 + hb)); g.restore(); }
    else g.drawImage(hs, Math.round(P.x - 8), Math.round(P.y - 20 + hb));
    drawHeroGun(g, P);
  }
  /* ------------------------------------------------------------ HUD, connected-graph minimap, result panel */
  function heartIcon(g, x, y, full) {
    var pat = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], j, i;
    for (j = 0; j < pat.length; j++) for (i = 0; i < pat[j].length; i++) {
      if (pat[j].charAt(i) !== '#') continue;
      R(g, full ? OUT : '#3a2a22', x + i - 1, y + j * 1.4 - 1, 1, 1);
    }
    for (j = 0; j < pat.length; j++) for (i = 0; i < pat[j].length; i++) {
      if (pat[j].charAt(i) !== '#') continue;
      R(g, full ? (j < 2 ? '#ff7a6a' : '#c1121f') : '#4a342c', x + i, y + Math.round(j * 1.4), 1, 1);
    }
    if (full) { PX(g, '#ffd0c0', x + 1, y + 1); PX(g, '#ffd0c0', x + 2, y + 1); }
  }
  function coinIcon(g, x, y) {
    R(g, OUT, x - 1, y - 1, 9, 9); R(g, BRASS_D, x, y, 7, 7); R(g, BRASS, x + 1, y + 1, 5, 5); R(g, BRASS_L, x + 1, y + 1, 3, 2); PX(g, '#fff6d8', x + 2, y + 1); PX(g, BRASS_D, x + 3, y + 3);
  }
  function drawMinimap(g) {
    var mx = MINIMAP.x, my = MINIMAP.y, mw = MINIMAP.w, mh = MINIMAP.h, i;
    R(g, OUT, mx - 2, my - 2, mw + 4, mh + 4);
    R(g, '#2b2119', mx, my, mw, mh);
    R(g, BRASS_D, mx, my, mw, 3); R(g, BRASS, mx, my, mw, 2); R(g, BRASS_L, mx + 2, my, 34, 1); R(g, '#fff6d8', mx + 40, my);
    R(g, OUT, mx, my + 3, mw, 1);
    R(g, BRASS_D, mx, my + mh - 4, mw, 1); R(g, '#5a4520', mx, my + mh - 3, mw, 2); R(g, OUT, mx, my + mh - 1, mw, 1);
    PX(g, BRASS_L, mx, my + mh - 4); PX(g, BRASS_L, mx + mw - 1, my + mh - 4);
    dith(g, '#3a2d20', mx + 1, my + 4, mw - 2, 8, 4);
    text(g, 'MAP', mx + 5, my + 4, { color: 'brass', shadow: 'dark' });
    text(g, countCleared() + '/' + (S.graph ? S.graph.count : 0), mx + mw - 5, my + 4, { color: 'bone', shadow: 'dark', align: 'right' });
    R(g, BRASS_D, mx + 3, my + 13, mw - 6, 1);
    var gr = S.graph; if (!gr) return;
    var vis = {}, minX = 99, maxX = -1, minY = 99, maxY = -1;
    for (i = 0; i < gr.nodes.length; i++) {
      if (!S.rooms[i].visited && i !== S.roomId) continue;
      vis[i] = 1;
      var n0 = gr.nodes[i];
      if (n0.gx < minX) minX = n0.gx; if (n0.gx > maxX) maxX = n0.gx;
      if (n0.gy < minY) minY = n0.gy; if (n0.gy > maxY) maxY = n0.gy;
    }
    if (maxX < 0) return;
    var gw = maxX - minX + 1, gh = maxY - minY + 1;
    var areaW = mw - 12, areaH = mh - 22;
    var cw = Math.min(19, Math.floor(areaW / Math.max(gw, 1))), ch = Math.min(16, Math.floor(areaH / Math.max(gh, 1)));
    if (cw < 10) cw = 10; if (ch < 10) ch = 10;
    var ox = mx + Math.round((mw - gw * cw) / 2) + Math.round(cw / 2);
    var oy = my + 17 + Math.round((areaH - gh * ch) / 2) + Math.round(ch / 2);
    function np(n) { return [ox + (n.gx - minX) * cw, oy + (n.gy - minY) * ch]; }
    /* corridor links between adjacent visited rooms (doorway glyphs + locks) */
    for (i = 0; i < gr.nodes.length; i++) {
      if (!vis[i]) continue;
      var na = gr.nodes[i], pa = np(na);
      for (var di = 0; di < DIR_LIST.length; di++) {
        var d = DIR_LIST[di], nid = na.doors[d];
        if (nid === undefined || nid < i || !vis[nid]) continue;
        var pb = np(gr.nodes[nid]);
        var ra = S.rooms[i], rb = S.rooms[nid];
        line(g, pa[0], pa[1], pb[0], pb[1], OUT, 5);
        line(g, pa[0], pa[1], pb[0], pb[1], '#c9b98c', 3);
        line(g, pa[0], pa[1], pb[0], pb[1], '#efe0b4', 1);
        /* door ticks at each end of the link */
        if (d === 'E' || d === 'W') {
          R(g, OUT, pa[0] - 1, pa[1] - 4, 3, 8); PX(g, '#efe3c6', pa[0], pa[1] - 3); PX(g, '#efe3c6', pa[0], pa[1] + 2);
          R(g, OUT, pb[0] - 1, pb[1] - 4, 3, 8); PX(g, '#efe3c6', pb[0], pb[1] - 3); PX(g, '#efe3c6', pb[0], pb[1] + 2);
        } else {
          R(g, OUT, pa[0] - 4, pa[1] - 1, 8, 3); PX(g, '#efe3c6', pa[0] - 3, pa[1]); PX(g, '#efe3c6', pa[0] + 2, pa[1]);
          R(g, OUT, pb[0] - 4, pb[1] - 1, 8, 3); PX(g, '#efe3c6', pb[0] - 3, pb[1]); PX(g, '#efe3c6', pb[0] + 2, pb[1]);
        }
        /* brass padlock on a still-locked doorway */
        if ((ra.lock && ra.lock[d] > S.clearedCount) || (rb.lock && rb.lock[DIRS[d].opp] > S.clearedCount)) {
          var lmx = Math.round((pa[0] + pb[0]) / 2), lmy = Math.round((pa[1] + pb[1]) / 2);
          R(g, OUT, lmx - 4, lmy - 5, 8, 10); R(g, BRASS_D, lmx - 3, lmy - 3, 6, 6); R(g, BRASS, lmx - 3, lmy - 3, 6, 2); R(g, BRASS_L, lmx - 2, lmy - 3, 3, 1);
          R(g, OUT, lmx - 1, lmy - 1, 2, 3); PX(g, '#1a1410', lmx - 1, lmy); PX(g, '#1a1410', lmx, lmy);
        }
      }
    }
    /* room capsules */
    for (i = 0; i < gr.nodes.length; i++) {
      if (!vis[i]) continue;
      var n = gr.nodes[i], rm = S.rooms[i], p = np(n);
      var x0 = p[0] - 6, y0 = p[1] - 5, cur = i === S.roomId;
      R(g, OUT, x0 - 1, y0 + 1, 14, 8); R(g, OUT, x0, y0 - 1, 12, 12); R(g, OUT, x0 + 1, y0 - 2, 10, 14);
      var fill = rm.cleared ? (cur ? '#f0d089' : '#d9bd82') : '#8f8a74';
      R(g, fill, x0, y0, 12, 10); R(g, rm.cleared ? '#f7e9bc' : '#aba58c', x0 + 1, y0 + 1, 10, 2);
      dith(g, '#8a6a3a', x0 + 1, y0 + 6, 10, 3, 4);
      /* door ticks on capsule edges for every doorway of this room */
      for (var dk in rm.doors) {
        if (!rm.doors.hasOwnProperty(dk)) continue;
        if (dk === 'N') { R(g, OUT, p[0] - 2, y0 - 4, 4, 4); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', p[0] - 1, y0 - 4); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', p[0], y0 - 4); }
        else if (dk === 'S') { R(g, OUT, p[0] - 2, y0 + 10, 4, 4); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', p[0] - 1, y0 + 13); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', p[0], y0 + 13); }
        else if (dk === 'W') { R(g, OUT, x0 - 4, p[1] - 2, 4, 4); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', x0 - 4, p[1] - 1); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', x0 - 4, p[1]); }
        else { R(g, OUT, x0 + 12, p[1] - 2, 4, 4); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', x0 + 15, p[1] - 1); PX(g, rm.cleared ? '#fff6d8' : '#d9d2ba', x0 + 15, p[1]); }
      }
      /* deep target sigil: skull for the bounty captain, red X otherwise */
      if (i === gr.targetId) {
        if (S.quest === 'bounty') {
          R(g, '#efe3c6', p[0] - 3, p[1] - 4, 7, 5); R(g, '#efe3c6', p[0] - 2, p[1] - 1, 5, 3);
          R(g, OUT, p[0] - 2, p[1] - 2, 2, 2); R(g, OUT, p[0] + 1, p[1] - 2, 2, 2); PX(g, OUT, p[0], p[1] + 1); PX(g, OUT, p[0] - 1, p[1] + 1);
          PX(g, BRASS, p[0], p[1] - 4);
        } else {
          line(g, p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4, OUT, 4); line(g, p[0] + 4, p[1] - 4, p[0] - 4, p[1] + 4, OUT, 4);
          line(g, p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3, rm.cleared ? '#7ab04a' : '#d43a2a', 2); line(g, p[0] + 3, p[1] - 3, p[0] - 3, p[1] + 3, rm.cleared ? '#7ab04a' : '#d43a2a', 2);
          if (rm.cleared) { R(g, '#fff6d8', p[0] - 1, p[1] - 1, 2, 2); }
        }
      } else if (rm.type === 'shrine') {
        R(g, '#ff8a1c', p[0] - 1, p[1] - 3, 3, 4); R(g, '#ffd166', p[0], p[1] - 2, 2, 2); R(g, '#8a5a30', p[0] - 2, p[1] + 1, 5, 1);
      } else if (rm.type === 'alcove') {
        R(g, OUT, p[0] - 4, p[1] - 3, 8, 7); R(g, BRASS_D, p[0] - 3, p[1] - 2, 6, 5); R(g, BRASS, p[0] - 3, p[1] - 2, 6, 2); PX(g, BRASS_L, p[0] - 1, p[1]);
      }
      /* current-room glow */
      if (cur) {
        var gph = (Math.floor(S.t * 5) & 1);
        ring(g, p[0], p[1], 10 + gph, 9 + gph, '#ffd166');
        ring(g, p[0], p[1], 11 + gph, 10 + gph, BRASS_L);
        R(g, OUT, p[0] - 2, p[1] - 2, 4, 4); R(g, '#c1121f', p[0] - 1, p[1] - 1, 2, 2); PX(g, '#ffb0a0', p[0] - 1, p[1] - 1);
      }
    }
  }
  function drawResultIn(g, w, h) {
    var r = S.result; if (!r) return;
    g.fillStyle = 'rgba(10,8,7,0.62)'; g.fillRect(0, 0, w, h);
    var tall = h > 420;
    var bw = tall ? 172 : 150, bh = tall ? 56 : 38, gap = 10;
    var pw = 316, ph = 128 + bh + 10, x = Math.round((w - pw) / 2), y = Math.round((h - ph) / 2) - (tall ? 40 : 6);
    R(g, OUT, x - 2, y - 2, pw + 4, ph + 4); R(g, '#2b2119', x, y, pw, ph);
    R(g, BRASS_D, x, y, pw, 2); R(g, BRASS, x, y + 2, pw, 1); R(g, BRASS_D, x, y + ph - 3, pw, 3);
    for (var sxp = x + 3; sxp < x + pw - 3; sxp += 12) { PX(g, BRASS_L, sxp, y + 4); PX(g, BRASS_D, sxp + 1, y + 5); }
    dith(g, '#3a2d20', x + 2, y + 6, pw - 4, 14, 5);
    text(g, r.title, w / 2, y + 12, { align: 'center', color: r.kind === 'complete' ? 'brass' : 'red', scale: 2, shadow: 'dark' });
    R(g, BRASS_D, x + 40, y + 36, pw - 80, 1); R(g, BRASS_L, x + 60, y + 37, pw - 120, 1);
    for (var i = 0; i < r.lines.length; i++) text(g, r.lines[i], w / 2, y + 46 + i * 15, { align: 'center', color: i === 0 ? (r.kind === 'complete' ? 'gold' : 'bone') : 'steel', shadow: 'dark' });
    if (r.kind === 'complete' && r.reward > 0) { coinIcon(g, w / 2 - 52, y + 96); text(g, 'REWARD  +' + r.reward + ' GOLD', w / 2 - 40, y + 96, { color: 'gold', shadow: 'dark' }); }
    var by = y + ph - bh - 10;
    if (r.kind === 'complete') {
      S.btnLeave = { x: w / 2 - bw / 2, y: by, w: bw, h: bh, label: 'LEAVE EXPEDITION' };
      drawBtn(g, S.btnLeave, true); S.btnRetry = null;
    } else {
      S.btnRetry = { x: w / 2 - bw - gap / 2, y: by, w: bw, h: bh, label: 'RETRY' };
      S.btnLeave = { x: w / 2 + gap / 2, y: by, w: bw, h: bh, label: 'LEAVE' };
      drawBtn(g, S.btnRetry, true); drawBtn(g, S.btnLeave, false);
    }
  }
  function drawBtn(g, b, primary) {
    R(g, OUT, b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    R(g, primary ? BRASS_D : '#4a525a', b.x, b.y, b.w, b.h);
    R(g, primary ? BRASS : '#7a8792', b.x, b.y, b.w, b.h - 4);
    R(g, primary ? BRASS_L : STEEL_L, b.x + 1, b.y + 1, b.w - 2, 2);
    dith(g, primary ? BRASS_D : '#3a444c', b.x, b.y + b.h - 8, b.w, 5, 6);
    R(g, primary ? '#6a4e18' : '#2f363c', b.x, b.y + b.h - 3, b.w, 3);
    PX(g, primary ? '#fff6d8' : STEEL_L, b.x + 3, b.y + 3); PX(g, primary ? '#fff6d8' : STEEL_L, b.x + b.w - 4, b.y + 3);
    var ty = b.y + Math.round((b.h - 10) / 2) - (b.h > 40 ? 1 : 0);
    text(g, b.label, b.x + b.w / 2, ty, { align: 'center', color: primary ? 'ink' : 'bone', shadow: primary ? null : 'dark' });
  }
  function renderHud() {
    var g = hctx2; if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    if (!S.open || !S.room || !S.P) return;
    var P = S.P, i, gun = gunSpec(S.gun), ramp = gunSkinRamp(S.gun), hx = HUD.x, hy = HUD.y, hw = HUD.w, hh = HUD.h;
    /* compact top-left panel: 1 px ink frame, brass top bevel, recessed divider band, crisp corner pins */
    R(g, OUT, hx, hy, hw, hh);
    R(g, '#2b2119', hx + 1, hy + 1, hw - 2, hh - 2);
    R(g, '#1c1510', hx + 1, hy + 1, hw - 2, 16);
    R(g, BRASS_D, hx + 1, hy + 1, hw - 2, 1); R(g, BRASS, hx + 1, hy + 2, hw - 2, 1); R(g, BRASS_L, hx + 2, hy + 2, 46, 1);
    R(g, '#5a4520', hx + 1, hy + hh - 2, hw - 2, 1);
    R(g, OUT, hx + 1, hy + 14, hw - 2, 1); R(g, '#3a2d20', hx + 1, hy + 15, hw - 2, 1);
    /* recessed row dividers: gun strip / gun footer / sword strip / sword cue + tandem footer */
    R(g, OUT, hx + 1, hy + 33, hw - 2, 1); R(g, '#3a2d20', hx + 1, hy + 34, hw - 2, 1);
    R(g, OUT, hx + 1, hy + 46, hw - 2, 1); R(g, '#3a2d20', hx + 1, hy + 47, hw - 2, 1);
    R(g, OUT, hx + 1, hy + 61, hw - 2, 1); R(g, '#3a2d20', hx + 1, hy + 62, hw - 2, 1);
    PX(g, BRASS_L, hx + 3, hy + 3); PX(g, BRASS_L, hx + hw - 4, hy + 3);
    PX(g, BRASS_D, hx + 3, hy + hh - 3); PX(g, BRASS_D, hx + hw - 4, hy + hh - 3);
    /* row 1: hearts + gold */
    for (i = 0; i < P.maxHp; i++) heartIcon(g, 13 + i * 13, 9, i < P.hearts);
    coinIcon(g, hx + 148, 9); text(g, 'x' + S.gold, hx + 158, 8, { color: 'gold', shadow: 'dark' });
    /* row 2: variant pixel icon (ramp + accent + ink outline) or base skin icon, compact badge, 1/2/3 selector, ammo */
    var gvar = !!gun.variant, gnameX = gvar ? hx + 36 : hx + 28;
    drawGunSprite(g, S.gun, ramp, hx + 5, hy + 18, false);
    if (gvar) {
      R(g, OUT, hx + 24, hy + 21, 8, 8); R(g, ramp.b, hx + 25, hy + 22, 6, 6);
      PX(g, ramp.h, hx + 25, hy + 22); PX(g, ramp.l, hx + 30, hy + 27); PX(g, ramp.accent || ramp.h, hx + 27, hy + 24);
    }
    var gname = gun.short || gun.name, gmax = hx + 102 - gnameX;
    if (window.Art && Art.textWidth) { var gcut = gname; while (gcut.length > 2 && Art.textWidth(gcut) > gmax) gcut = gcut.slice(0, -1); gname = gcut; }
    text(g, gname, gnameX, hy + 21, { color: P.gunFlash > 0 ? 'bone' : 'gold', shadow: 'dark' });
    for (i = 0; i < ARSENAL_ORDER.length; i++) {
      var gi = ARSENAL_ORDER[i], gs = gunSpec(gi), tx = hx + 104 + i * 17, on = gi === gun.id;
      R(g, OUT, tx, hy + 17, 15, 15);
      R(g, on ? BRASS : '#3a2d20', tx + 1, hy + 18, 13, 13);
      if (on) { R(g, BRASS_L, tx + 1, hy + 18, 13, 2); R(g, BRASS_D, tx + 1, hy + 29, 13, 2); R(g, '#fff6d8', tx + 2, hy + 18); }
      else { PX(g, '#5a4a38', tx + 2, hy + 19); PX(g, '#1e1712', tx + 12, hy + 30); }
      text(g, String(gs.num), tx + 7, hy + 22, { align: 'center', color: on ? 'ink' : 'steel', shadow: on ? null : 'dark' });
    }
    var low = P.ammo <= 2, blink = low && (Math.floor(S.t * 4) & 1);
    text(g, P.ammo + '/' + P.maxAmmo, hx + hw - 6, hy + 21, { align: 'right', color: low ? (blink ? 'red' : 'gold') : 'bone', shadow: 'dark' });
    /* variant footer: family tag + compact 1-line mechanic summary + live streak/heat meter */
    if (gun.variant && window.GunVariants) {
      var vv = GunVariants.get(gun.variant);
      if (vv) {
        var meter = '';
        if (vv.behavior && vv.behavior.streakStepDmg && S.gv) meter = 'STRK ' + (S.gv.streak || 0) + '/' + (vv.behavior.streakMaxTier || 0);
        else if (vv.behavior && vv.behavior.heatPerShot && S.gv) meter = S.gv.overheatT > 0 ? 'VENT ' + S.gv.overheatT.toFixed(1) : 'HEAT ' + Math.round((S.gv.heat || 0) * 100) + '%';
        var hline = GunVariants.familyTag(vv) + ' ' + GunVariants.hudSummary(vv);
        var maxW = hw - 12 - (meter ? Art.textWidth(meter) + 8 : 0);
        while (hline.length > 4 && Art.textWidth(hline) > maxW) hline = hline.slice(0, -1);
        text(g, hline, hx + 5, hy + 36, { color: 'teal', shadow: 'dark' });
        if (meter) text(g, meter, hx + hw - 5, hy + 36, { align: 'right', color: S.gv && S.gv.overheatT > 0 ? 'red' : 'gold', shadow: 'dark' });
      }
    }
    /* row 4: active sword variant strip - blade sprite, name badge, family tag */
    var swp = swordSpec(S.sword), swv = swordVariantNow(), swr = swordSkinRamp(S.sword), sw = S.sw || {};
    if (window.SwordVariants) SwordVariants.draw(g, S.sword, hx + 5, hy + 48, 1, { ramp: [swr.l, swr.d, swr.b, swr.h] });
    else { R(g, '#c5d0d8', hx + 5, hy + 52, 15, 2); R(g, BRASS, hx + 4, hy + 49, 2, 8); }
    var swname = swp.short || swp.name;
    if (window.Art && Art.textWidth) { while (swname.length > 2 && Art.textWidth(swname) > 92) swname = swname.slice(0, -1); }
    text(g, swname, hx + 28, hy + 50, { color: sw.riposteT > 0 ? 'bone' : 'gold', shadow: 'dark' });
    if (swv && window.SwordVariants) text(g, SwordVariants.familyTag(swv), hx + hw - 6, hy + 50, { align: 'right', color: 'teal', shadow: 'dark' });
    /* row 5: parry / combo cue (left) + tandem weave meter (right) */
    var scue = '', scol = 'teal';
    if (sw.cueT > 0 && sw.lastCue) { scue = sw.lastCue; scol = 'gold'; }
    else if (sw.riposteT > 0) { scue = 'RIPOSTE WINDOW'; scol = 'gold'; }
    else if (sw.quickT > 0) { scue = 'QUICK-DRAW'; scol = 'gold'; }
    else if (swv && window.SwordVariants) scue = swp.familyTag + ' ' + SwordVariants.hudSummary(swv);
    else scue = swp.name + ' READY';
    var tchip = 'TND ' + (sw.tandem || 0) + '/' + (sw.tandemMax || 4), tndCol = (sw.tandem || 0) > 0 ? 'gold' : 'steel';
    var scmax = hw - 12 - Art.textWidth(tchip) - 6;
    while (scue.length > 4 && Art.textWidth(scue) > scmax) scue = scue.slice(0, -1);
    text(g, scue, hx + 5, hy + 64, { color: scol, shadow: 'dark' });
    text(g, tchip, hx + hw - 5, hy + 64, { align: 'right', color: tndCol, shadow: 'dark' });
    drawMinimap(g);
    /* tiny top-corner room toast that fades out */
    if (S.toastT > 0 && S.toast) {
      var al = Math.min(1, S.toastT / 0.45), ty = HUD.y + HUD.h + 3, tw = S.toast.length * 6 + 14;
      g.globalAlpha = al; R(g, 'rgba(12,9,7,0.8)', 8, ty, tw, 15); R(g, BRASS_D, 8, ty, tw, 1); R(g, BRASS_D, 8, ty + 14, tw, 1); R(g, OUT, 8, ty + 15, tw, 1);
      text(g, S.toast, 15, ty + 3, { color: 'gold', shadow: 'dark' }); g.globalAlpha = 1;
    }
    if (S.msgT > 0 && S.msg) {
      var mal = Math.min(1, S.msgT / 0.35), mw = S.msg.length * 6 + 16, mty = S.toastT > 0 ? HUD.y + HUD.h + 21 : HUD.y + HUD.h + 3;
      g.globalAlpha = mal; R(g, 'rgba(12,9,7,0.8)', 8, mty, mw, 14); R(g, BRASS, 8, mty, 2, 14); R(g, OUT, 8, mty + 14, mw, 1);
      text(g, S.msg, 15, mty + 3, { color: 'bone', shadow: 'dark' }); g.globalAlpha = 1;
    }
    if ((S.phase === 'result' || S.phase === 'defeat') && S.mode !== 'portrait') drawResultIn(g, W, H);
  }
  function drawPrompt(ctx, rightX, y, label) {
    var lbl = '[B] ' + label, pw = lbl.length * 6 + 16, x = Math.round(rightX - pw);
    R(ctx, OUT, x - 2, y - 2, pw + 4, 17); R(ctx, '#2b2119', x - 1, y - 1, pw + 2, 15); R(ctx, BRASS, x - 1, y - 1, pw + 2, 1); R(ctx, '#5a4520', x - 1, y + 13, pw + 2, 1);
    text(ctx, lbl, x + pw / 2, y + 2, { align: 'center', color: 'gold', shadow: 'dark' });
  }

  /* ------------------------------------------------------------ outer framing: layouts, biome deck, controls */
  function layout() {
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    var L = { vw: vw, vh: vh, ox: 0, oy: 0, gs: 1, mode: 'desktop', stick: null, aimPad: null, roll: null, b: null, leave: null, view: null, deck: null };
    if (vw >= 640 && vh <= 500 && vw > vh) {
      /* landscape: 480x320 playfield flanked by two timber rails. Left rail = floating 360 stick;
         right rail = drag/tap aim-fire pad with [ROLL], [B] and LEAVE docked around it. */
      L.mode = 'rail';
      L.ox = Math.round((vw - W) / 2); L.oy = Math.max(0, Math.round((vh - H) / 2)); L.gs = 1;
      var lw = L.ox, rr = vw - (L.ox + W), rh = vh;
      L.view = { x: L.ox, y: L.oy, w: W, h: H };
      L.deck = { x: 0, y: 0, w: lw, h: rh };
      L.stick = { x: 0, y: 0, w: lw, h: rh, r: 38, ox: Math.round(lw / 2), oy: Math.round(rh / 2) };
      var rcx = L.ox + W;
      L.leave = { x: rcx + 6, y: 4, w: rr - 12, h: 38 };
      L.aimPad = { x: rcx + 5, y: 48, w: rr - 10, h: 116 };
      L.roll = { x: rcx + Math.round(rr / 2), y: 214, r: 25 };
      L.b = { x: rcx + Math.round(rr / 2), y: 280, r: 20 };
    } else if (vh > vw * 1.2) {
      /* portrait: zoomed 480x704 view (67.8% of 480x1039) with a timber deck strip below holding
         the floating stick, the aim-fire pad, [ROLL], [B] and LEAVE. */
      L.mode = 'portrait';
      var vH = 704;
      L.view = { x: 0, y: 0, w: vw, h: vH };
      L.deck = { x: 0, y: vH, w: vw, h: vh - vH };
      L.stick = { x: 0, y: vH + 4, w: 236, h: vh - vH - 8, r: 54, ox: 100, oy: vH + 168 };
      L.leave = { x: vw - 112, y: vH + 10, w: 104, h: 56 };
      L.aimPad = { x: 244, y: vH + 80, w: 228, h: 136 };
      L.roll = { x: vw - 76, y: vH + 272, r: 46 };
      L.b = { x: 300, y: vH + 280, r: 38 };
    } else {
      L.mode = 'desktop';
      L.gs = Math.min(vw / W, vh / H);
      L.ox = Math.round((vw - W * L.gs) / 2); L.oy = Math.round((vh - H * L.gs) / 2);
      L.view = { x: L.ox, y: L.oy, w: W * L.gs, h: H * L.gs };
    }
    return L;
  }
  function cssScaleNow() {
    try {
      var vw = (window.Viewport && Viewport.w) || W;
      var cn = document.getElementById('screen') || document.querySelector('canvas');
      if (!cn) return 1;
      var r = cn.getBoundingClientRect(); if (!r.width) return 1;
      return r.width / vw;
    } catch (e) { return 1; }
  }
  function drawTimberDeck(ctx, x, y, w, h, pal, seamEvery) {
    if (w <= 0 || h <= 0) return;
    var dk = pal.deck, i, px;
    R(ctx, dk[2], x, y, w, h);
    var ph = seamEvery || 24;
    for (i = 0; i < h; i += ph) {
      var row = (i / ph) | 0;
      R(ctx, row & 1 ? dk[1] : dk[0], x, y + i, w, ph - 2);
      R(ctx, dk[3], x, y + i, w, 2);
      R(ctx, OUT, x, y + i + ph - 2, w, 2);
      /* board butt joints + grain */
      for (px = ((row * 53) % 90); px < w; px += 104) {
        R(ctx, OUT, x + px, y + i, 2, ph - 2);
        R(ctx, dk[3], x + px + 2, y + i + 3, 1, ph - 8);
        PX(ctx, BRASS, x + px - 5, y + i + 5); PX(ctx, BRASS_D, x + px - 4, y + i + 6);
        PX(ctx, BRASS, x + px + 8, y + i + 5); PX(ctx, BRASS_D, x + px + 9, y + i + 6);
      }
      for (px = ((row * 37) % 60); px < w; px += 74) R(ctx, dk[3], x + px, y + i + 9 + (row & 1) * 4, 22, 1);
    }
    /* top lip + lower vignette */
    R(ctx, OUT, x, y, w, 2); R(ctx, BRASS_D, x, y + 2, w, 1);
    dith(ctx, OUT, x, y + h - 18, w, 18, 3); dith(ctx, OUT, x, y + h - 8, w, 8, 6);
    if (pal.hazard.kind === 'magma') {
      for (px = 14; px < w; px += 46) { R(ctx, '#c2451a', x + px, y + 6 + ((px * 7) % Math.max(8, h - 20)), 10, 2); PX(ctx, '#ffb347', x + px + 3, y + 6 + ((px * 7) % Math.max(8, h - 20))); }
    } else if (pal.kind === 'snow') {
      for (px = 8; px < w; px += 38) { R(ctx, '#dff2fb', x + px, y + 3, 16, 2); PX(ctx, '#ffffff', x + px + 4, y + 3); }
    } else if (pal.kind === 'sand') {
      for (px = 22; px < w; px += 60) { PX(ctx, '#d4c293', x + px, y + 5); PX(ctx, '#a89263', x + px + 3, y + 6); }
    }
  }
  /* Floating 360-degree thumbstick: base appears where the thumb lands, an 8-tick rim reads as analog,
     and the brass knob tracks the drag vector. */
  function drawStick(ctx, L) {
    var z = L.stick, st = S.stick, r = z.r, i = 0;
    var bx = st.active ? st.ox : z.ox, by = st.active ? st.oy : z.oy;
    ctx.save();
    disc(ctx, bx, by, r + 3, OUT);
    disc(ctx, bx, by, r, 'rgba(16,13,11,0.66)');
    ring(ctx, bx, by, r - 1, r - 3, 'rgba(138,106,34,0.9)');
    dithDiscA(ctx, 'rgba(212,168,79,0.34)', bx, by, r - 5, 3);
    for (i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, tx = bx + Math.cos(a) * (r - 7), ty = by + Math.sin(a) * (r - 7);
      R(ctx, OUT, Math.round(tx) - 1, Math.round(ty) - 1, 3, 3);
      R(ctx, i % 2 ? 'rgba(239,227,198,0.8)' : 'rgba(212,168,79,0.9)', Math.round(tx), Math.round(ty), 1, 1);
    }
    var kx = st.active ? st.tx : bx, ky = st.active ? st.ty : by, kr = Math.max(12, Math.round(r * 0.46));
    disc(ctx, kx, ky, kr + 2, OUT);
    disc(ctx, kx, ky, kr, st.active ? '#b8913f' : '#7a5f24');
    disc(ctx, kx - 1, ky - 1, kr - 3, st.active ? '#e6c470' : '#a48338');
    R(ctx, OUT, Math.round(kx) - 3, Math.round(ky) - 1, 6, 2); R(ctx, OUT, Math.round(kx) - 1, Math.round(ky) - 3, 2, 6);
    text(ctx, 'MOVE', z.x + Math.round(z.w / 2), z.y + z.h - 12, { align: 'center', color: st.active ? 'bone' : 'steel', shadow: 'dark' });
    ctx.restore();
  }
  /* 360-degree drag-to-aim / tap-to-auto-lock fire pad. */
  function drawAimPad(ctx, L) {
    var z = L.aimPad, x = z.x, y = z.y, w = z.w, h = z.h, cx = x + w / 2, cy = y + h / 2 - 8, active = S.aim.hold;
    var col = active ? BRASS_L : STEEL;
    ctx.save();
    R(ctx, OUT, x - 2, y - 2, w + 4, h + 4);
    R(ctx, 'rgba(16,13,11,0.58)', x, y, w, h);
    R(ctx, BRASS_D, x, y, w, 2); R(ctx, BRASS_D, x, y + h - 2, w, 2); R(ctx, BRASS_D, x, y, 2, h); R(ctx, BRASS_D, x + w - 2, y, 2, h);
    dith(ctx, 'rgba(138,106,34,0.32)', x + 3, y + 3, w - 6, 9, 3);
    ring(ctx, cx, cy, 14, 11, OUT); ring(ctx, cx, cy, 13, 11, col);
    R(ctx, OUT, cx - 22, cy - 1, 7, 3); R(ctx, OUT, cx + 15, cy - 1, 7, 3); R(ctx, OUT, cx - 1, cy - 22, 3, 7); R(ctx, OUT, cx - 1, cy + 15, 3, 7);
    R(ctx, col, cx - 22, cy, 6, 1); R(ctx, col, cx + 16, cy, 6, 1); R(ctx, col, cx, cy - 22, 1, 6); R(ctx, col, cx, cy + 16, 1, 6);
    R(ctx, OUT, cx - 1, cy - 1, 3, 3); PX(ctx, '#efe3c6', cx, cy);
    if (active && S.aim.drag) {
      var dl = Math.hypot(S.aim.x, S.aim.y) || 1;
      line(ctx, cx, cy, cx + S.aim.x / dl * 16, cy + S.aim.y / dl * 16, OUT, 3);
      line(ctx, cx, cy, cx + S.aim.x / dl * 16, cy + S.aim.y / dl * 16, BRASS_L, 1);
    }
    text(ctx, 'AIM', cx, y + h - 34, { align: 'center', color: active ? 'bone' : 'steel', shadow: 'dark' });
    text(ctx, S.aim.hold && S.aim.auto && !S.aim.drag ? 'AUTO-LOCK' : 'DRAG / TAP FIRE', cx, y + h - 18, { align: 'center', color: active ? 'gold' : 'steel', shadow: 'dark' });
    ctx.restore();
  }
  function drawControls(ctx, L) {
    if (S.phase === 'result' || S.phase === 'defeat') return;
    if (L.leave) btnPlate(ctx, L.leave, 'LEAVE', true, false);
    if (L.stick) drawStick(ctx, L);
    if (L.aimPad) drawAimPad(ctx, L);
    var cd = S.P ? S.P.rollCd > 0 : false;
    if (L.roll) circBtn(ctx, L.roll, 'ROLL', S.P && S.P.roll > 0, L.mode === 'portrait' ? 2 : 1, cd);
    if (L.b) {
      circBtn(ctx, L.b, 'B', S.touchBtn.b, 2, false);
      text(ctx, 'FLIP', L.b.x, L.b.y + L.b.r + (L.mode === 'portrait' ? 5 : 7), { align: 'center', color: 'steel', shadow: 'dark' });
    }
  }
  function btnPlate(ctx, r, label, primary, down) {
    var y = r.y + (down ? 1 : 0);
    R(ctx, OUT, r.x - 2, y - 2, r.w + 4, r.h + 4);
    R(ctx, primary ? BRASS_D : '#4a525a', r.x, y, r.w, r.h);
    R(ctx, primary ? BRASS : '#7a8792', r.x, y, r.w, r.h - 4);
    R(ctx, primary ? BRASS_L : STEEL_L, r.x + 1, y + 1, r.w - 2, 2);
    dith(ctx, primary ? BRASS_D : '#3a444c', r.x, y + r.h - 8, r.w, 5, 6);
    R(ctx, primary ? '#6a4e18' : '#2f363c', r.x, y + r.h - 3, r.w, 3);
    PX(ctx, primary ? '#fff6d8' : STEEL_L, r.x + 3, y + 3); PX(ctx, primary ? '#fff6d8' : STEEL_L, r.x + r.w - 4, y + 3);
    var sc = r.h >= 50 ? 2 : 1;
    text(ctx, label, r.x + r.w / 2, y + Math.round((r.h - 7 * sc) / 2) - 1, { align: 'center', color: primary ? 'ink' : 'bone', scale: sc, shadow: primary ? null : 'dark' });
  }
  function circBtn(ctx, b, label, down, sc, disabled) {
    var r = b.r, x = Math.round(b.x), y = Math.round(b.y + (down ? 1 : 0));
    ctx.save();
    disc(ctx, x, y, r + 2, OUT);
    ctx.globalAlpha = 0.9;
    disc(ctx, x, y, r, down ? '#4a1410' : '#5a1a14');
    disc(ctx, x, y, r - 2, down ? '#7a221a' : '#96301f');
    disc(ctx, x - 1, y - 2, r - 6, down ? '#93281c' : '#b2341f');
    ring(ctx, x, y, r - 4, r - 6, BRASS_D); ring(ctx, x, y, r - 9, r - 10, BRASS_D);
    R(ctx, BRASS_L, x - Math.round(r * 0.45), y - Math.round(r * 0.6), 3, 2);
    if (disabled) { ctx.globalAlpha = 0.4; disc(ctx, x, y, r - 1, '#14100d'); }
    ctx.restore();
    var s = sc || 2;
    text(ctx, label, x, y - (s === 2 ? 7 : 4), { align: 'center', color: 'bone', scale: s, shadow: 'dark' });
  }
  function drawOuter(ctx) {
    var L = layout(); S.mode = L.mode;
    var vw = L.vw, vh = L.vh, pal = BIOMES[S.biome] || BIOMES.ancient;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.backdrop; ctx.fillRect(0, 0, vw, vh);
    renderRoom();
    renderHud();
    var g = gbaCanvas(), hud = hudCanvas();
    if (L.mode === 'portrait') {
      drawTimberDeck(ctx, L.deck.x, L.deck.y, L.deck.w, L.deck.h, pal, 26);
      var view = viewCanvas(), v = vctx;
      v.setTransform(1, 0, 0, 1, 0, 0); v.imageSmoothingEnabled = false;
      v.fillStyle = OUT; v.fillRect(0, 0, 480, 704);
      var camX = clamp(Math.round(S.camX), 120, 360);
      if (S.room && S.P) v.drawImage(g, camX - 120, 0, 240, 320, 0, 32, 480, 640);
      /* letterbox bands read as ribbed biome timber rather than flat black */
      R(v, '#14100d', 0, 0, 480, 32); R(v, '#14100d', 0, 673, 480, 31);
      dith(v, pal.deck[1], 0, 2, 480, 26, 3); dith(v, pal.deck[3], 0, 28, 480, 3, 4);
      dith(v, pal.deck[1], 0, 676, 480, 24, 3); dith(v, pal.deck[3], 0, 673, 480, 3, 4);
      R(v, BRASS_D, 0, 31, 480, 1); R(v, BRASS_D, 0, 672, 480, 1);
      ctx.drawImage(view, 0, 0, 480, 704);
      if (S.open) ctx.drawImage(hud, 0, 0, 480, 320);
      /* brass keyline around the zoomed view */
      R(ctx, OUT, 0, 0, 480, 2); R(ctx, OUT, 0, 702, 480, 2);
      if (S.open && S.phase === 'play') {
        var it = interactTarget();
        if (it) drawPrompt(ctx, 472, 646, it.label);
      }
      if ((S.phase === 'result' || S.phase === 'defeat') && S.result) drawResultIn(ctx, 480, 704);
      drawControls(ctx, L);
      return;
    }
    var dx = Math.round(L.ox), dy = Math.round(L.oy), dw = Math.round(W * L.gs), dh = Math.round(H * L.gs);
    if (L.mode === 'rail') {
      /* both side rails become timber decks that match the biome (no dead voids) */
      drawTimberDeck(ctx, 0, 0, L.ox, vh, pal, 26);
      drawTimberDeck(ctx, L.ox + W, 0, vw - (L.ox + W), vh, pal, 26);
    }
    R(ctx, OUT, dx - 2, dy - 2, dw + 4, dh + 4);
    ctx.drawImage(g, 0, 0, W, H, dx, dy, dw, dh);
    if (S.open) ctx.drawImage(hud, 0, 0, W, H, dx, dy, dw, dh);
    R(ctx, BRASS_D, dx, dy, dw, 1);
    if (L.mode === 'rail' && S.open && S.phase === 'play') {
      var it2 = interactTarget();
      if (it2) drawPrompt(ctx, L.ox + W - 8, L.oy + H - 24, it2.label);
      text(ctx, 'EXPEDITION  TIER ' + S.tier, 6, 8, { color: 'brass', shadow: 'dark' });
      text(ctx, S.questName || '', 6, 20, { color: 'steel', shadow: 'dark' });
      text(ctx, 'ROOM ' + countCleared() + '/' + (S.graph ? S.graph.count : 0), 6, 32, { color: 'bone', shadow: 'dark' });
      text(ctx, 'GUN ' + (gunSpec(S.gun).short || gunSpec(S.gun).name), 6, 44, { color: 'gold', shadow: 'dark' });
      text(ctx, 'BLADE ' + (swordSpec(S.sword).short || swordSpec(S.sword).name), 6, 56, { color: 'gold', shadow: 'dark' });
    }
    drawControls(ctx, L);
  }

  /* ------------------------------------------------------------ input (capture-phase while open) */
  function evtPos(e) {
    var cn = document.getElementById('screen') || document.querySelector('canvas');
    var r = cn.getBoundingClientRect();
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    return { x: (e.clientX - r.left) / r.width * vw, y: (e.clientY - r.top) / r.height * vh };
  }
  function uiPoint(p, L) {
    if (L.mode === 'portrait') return { x: p.x, y: p.y };
    return { x: (p.x - L.ox) / L.gs, y: (p.y - L.oy) / L.gs };
  }
  function inBtn(p, b) {
    if (!b) return false;
    var L = layout(), q = uiPoint(p, L);
    return q.x >= b.x - 4 && q.x <= b.x + b.w + 4 && q.y >= b.y - 4 && q.y <= b.y + b.h + 4;
  }
  function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  /* HUD weapon strip splits into two thumb targets: left half cycles the gun, right half cycles the blade.
     Both rects stay >= 44x44 CSS px in every layout and never overlap each other. */
  var HUDTAP_GUN = { x: HUD.x - 4, y: HUD.y - 4, w: 96, h: HUD.h + 8 };
  var HUDTAP_SWORD = { x: HUD.x + 95, y: HUD.y - 4, w: HUD.w - 95 + 4, h: HUD.h + 8 };
  function hudBufRect(br, L) {
    if (L.mode === 'portrait') return { x: br.x, y: br.y, w: br.w, h: br.h };
    var gs = L.gs || 1;
    return { x: L.ox + br.x * gs, y: L.oy + br.y * gs, w: br.w * gs, h: br.h * gs };
  }
  function hudTapRect(L) { if (!L) L = layout(); return hudBufRect(HUDTAP_GUN, L); }
  function hudSwordTapRect(L) { if (!L) L = layout(); return hudBufRect(HUDTAP_SWORD, L); }
  function hudGunHit(p, L) {
    if (!S.open || S.phase !== 'play') return false;
    return inRect(p.x, p.y, hudTapRect(L));
  }
  function hudSwordHit(p, L) {
    if (!S.open || S.phase !== 'play') return false;
    return inRect(p.x, p.y, hudSwordTapRect(L));
  }
  /* Pointer position -> room-buffer world position (portrait view is a 2x zoom of a 240x320 slice). */
  function worldPoint(p, L) {
    if (L.mode === 'portrait') {
      if (p.x < 0 || p.x > 480 || p.y < 32 || p.y > 672) return null;
      var camX = clamp(Math.round(S.camX), 120, 360);
      return { x: camX - 120 + p.x / 2, y: (p.y - 32) / 2 };
    }
    var gs = L.gs || 1;
    if (p.x < L.view.x || p.x > L.view.x + L.view.w || p.y < L.view.y || p.y > L.view.y + L.view.h) return null;
    return { x: (p.x - L.view.x) / gs, y: (p.y - L.view.y) / gs };
  }
  function hitControl(x, y) {
    var L = layout();
    if (L.leave && inRect(x, y, L.leave)) return { type: 'leave' };
    if (L.roll && Math.hypot(x - L.roll.x, y - L.roll.y) <= L.roll.r + 4) return { type: 'roll' };
    if (L.b && Math.hypot(x - L.b.x, y - L.b.y) <= L.b.r + 4) return { type: 'b' };
    if (L.aimPad && inRect(x, y, L.aimPad)) return { type: 'aim' };
    if (L.stick && inRect(x, y, L.stick)) return { type: 'stick' };
    return null;
  }
  function isMouse(e) { return e.pointerType === 'mouse' || e.pointerType === 'pen'; }
  function onDown(e) {
    if (!S.open || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    e.stopPropagation(); e.preventDefault();
    var id = e.pointerId, p = evtPos(e), L = layout(), mouse = isMouse(e);
    if (mouse) {
      var wp0 = worldPoint(p, L);
      if (wp0) { S.mouse.x = wp0.x; S.mouse.y = wp0.y; S.mouse.ok = true; S.aimMode = 'mouse'; }
    }
    try { if (e.currentTarget && e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(id); } catch (er) { }
    S.ptr[id] = { x: p.x, y: p.y, role: 'idle', btn: null, mouse: mouse };
    if (S.phase === 'result' || S.phase === 'defeat') {
      if (S.btnLeave && inBtn(p, S.btnLeave)) S.ptr[id].btn = 'leave';
      else if (S.btnRetry && inBtn(p, S.btnRetry)) S.ptr[id].btn = 'retry';
      return;
    }
    if (S.phase !== 'play') return;
    if (mouse) {
      if (e.button === 2) { startRoll(moveVec()); S.ptr[id].role = 'roll'; return; }
      if (e.button === 0) { S.mouseFire = true; S.ptr[id].role = 'fire'; return; }
      S.ptr[id].role = 'none'; return;
    }
    var hit = hitControl(p.x, p.y);
    if (!hit) {
      if (hudSwordHit(p, L)) { S.ptr[id].role = 'sword'; cycleSword(1); }
      else if (hudGunHit(p, L)) { S.ptr[id].role = 'gun'; cycleGun(1); }
      else S.ptr[id].role = 'none';
      return;
    }
    if (hit.type === 'leave') { S.ptr[id].role = 'leave'; return; }
    if (hit.type === 'roll') { S.ptr[id].role = 'roll'; S.touchBtn.roll = true; startRoll(moveVec()); return; }
    if (hit.type === 'b') { S.ptr[id].role = 'b'; S.touchBtn.b = true; pressB(); return; }
    if (hit.type === 'stick') {
      var st = S.stick, z = L.stick, m = z.r + 3;
      S.ptr[id].role = 'stick';
      st.active = true; st.id = id; st.r = z.r;
      st.ox = clamp(p.x, z.x + m, z.x + z.w - m); st.oy = clamp(p.y, z.y + m, z.y + z.h - m);
      st.tx = st.ox; st.ty = st.oy; st.x = 0; st.y = 0;
      return;
    }
    if (hit.type === 'aim') {
      S.ptr[id].role = 'aim';
      S.aim.hold = true; S.aim.drag = false; S.aim.auto = true; S.aim.x = 0; S.aim.y = 0;
      S.aim.id = id; S.aim.ox = p.x; S.aim.oy = p.y; S.aimMode = 'touch';
      return;
    }
  }
  function onMove(e) {
    if (!S.open) return;
    var rec = S.ptr[e.pointerId], p = evtPos(e);
    if (isMouse(e)) {
      var Lm = layout(), wp = worldPoint(p, Lm);
      if (!wp) return;
      S.mouse.x = wp.x; S.mouse.y = wp.y; S.mouse.ok = true;
      if (!S.aim.hold) S.aimMode = 'mouse';
      if (rec) { rec.x = p.x; rec.y = p.y; }
      return;
    }
    if (!rec) return;
    e.stopPropagation(); e.preventDefault();
    rec.x = p.x; rec.y = p.y;
    if (rec.role === 'stick') {
      var st = S.stick, dx = p.x - st.ox, dy = p.y - st.oy, len = Math.hypot(dx, dy), R0 = st.r || 38;
      if (len > R0) { dx = dx / len * R0; dy = dy / len * R0; }
      st.tx = st.ox + dx; st.ty = st.oy + dy; st.x = dx / R0; st.y = dy / R0;
    } else if (rec.role === 'aim') {
      var ax = p.x - S.aim.ox, ay = p.y - S.aim.oy;
      if (Math.hypot(ax, ay) > 10) { S.aim.drag = true; S.aim.auto = false; S.aim.x = ax; S.aim.y = ay; }
    }
  }
  function onUp(e) {
    if (!S.open) return;
    var rec = S.ptr[e.pointerId]; if (!rec) return;
    var p = evtPos(e);
    e.stopPropagation(); e.preventDefault();
    delete S.ptr[e.pointerId];
    if (rec.role === 'fire') S.mouseFire = false;
    if (rec.mouse && e.button === 2) S.mouseFire = false;
    if (rec.role === 'stick' && S.stick.id === e.pointerId) { S.stick.active = false; S.stick.x = 0; S.stick.y = 0; S.stick.id = -1; }
    if (rec.role === 'aim' && S.aim.id === e.pointerId) { S.aim.hold = false; S.aim.drag = false; S.aim.auto = false; S.aim.x = 0; S.aim.y = 0; S.aim.id = -1; }
    if (rec.role === 'b') S.touchBtn.b = false;
    if (rec.role === 'roll') S.touchBtn.roll = false;
    if (rec.role === 'leave') { leaveToIsland(); return; }
    if (rec.btn === 'leave' && inBtn(p, S.btnLeave)) { leaveToIsland(); return; }
    if (rec.btn === 'retry' && inBtn(p, S.btnRetry)) { restartRun(); return; }
  }
  function onCtx(e) { if (S.open) { e.preventDefault(); e.stopPropagation(); } }
  function releaseInput() {
    if (!S.open) return;
    S.keys = {}; S.hnav = {}; S.ptr = {}; S.touchBtn = { a: false, b: false, roll: false };
    if (S.stick) { S.stick.active = false; S.stick.id = -1; S.stick.x = 0; S.stick.y = 0; }
    if (S.aim) { S.aim.hold = false; S.aim.drag = false; S.aim.auto = false; S.aim.id = -1; S.aim.x = 0; S.aim.y = 0; }
    S.fireKey = false; S.mouseFire = false;
  }
  function onKeyDown(e) {
    if (!S.open || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    var code = e.code;
    if (KEYDIR[code]) {
      e.preventDefault(); e.stopImmediatePropagation();
      S.keys[code] = true;
    } else if (code === 'Digit1' || code === 'Numpad1' || code === 'Digit2' || code === 'Numpad2' || code === 'Digit3' || code === 'Numpad3') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) { var nd = code.slice(-1); setGun(nd === '1' ? 'flintlock' : nd === '2' ? 'eye_of_reach' : 'blunderbuss'); }
    } else if (code === 'KeyQ') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) cycleGun(1);
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      /* [ROLL] desktop trigger: committed 360-degree dive-roll along the movement vector */
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) startRoll(moveVec());
    } else if (code === 'KeyR') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) cycleSword(1);
    } else if (code === 'KeyZ' || code === 'KeyJ') {
      e.preventDefault(); e.stopImmediatePropagation(); S.fireKey = true; if (!e.repeat) tryShoot();
    } else if (code === 'KeyC' || code === 'KeyK') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pressA();
    } else if (code === 'KeyX' || code === 'KeyE') {
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pressB();
    } else if (code === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation(); leaveToIsland();
    } else if (code === 'Enter') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (S.phase === 'defeat') restartRun(); else if (S.phase === 'result') leaveToIsland();
    }
  }
  function onKeyUp(e) {
    if (!S.open) return;
    if (KEYDIR[e.code]) { delete S.keys[e.code]; e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code === 'KeyZ' || e.code === 'KeyJ') S.fireKey = false;
  }
  /* [A] cutlass slash toward the aim vector (gamepad A / C key). */
  function pressA() {
    if (!S.open) return;
    if (S.phase === 'result' || S.phase === 'defeat') { leaveToIsland(); return; }
    if (S.phase !== 'play') return;
    var P = S.P; if (!P || P.roll > 0 || P.rec > 0) return;
    trySlash();
  }
  /* [B] interacts: flips knocked-over cover upright, rests at the shrine, claims the vault, else slashes. */
  function pressB() {
    if (!S.open) return;
    if (S.phase === 'result' || S.phase === 'defeat') return;
    if (S.phase !== 'play') return;
    var P = S.P; if (!P || P.roll > 0 || P.rec > 0) return;
    var it = interactTarget();
    if (it) { doInteract(it); return; }
    trySlash();
  }

  /* ------------------------------------------------------------ Extras mode registration & public API */
  var FR = {
    overWorld: false,
    open: function (opt) { startRun(opt || {}); },
    close: function () { cleanup(); setTimeout(restoreChromeNow, 0); },
    update: function (dt) { update(dt); },
    draw: function (ctx) { drawOuter(ctx); return []; },
    A: pressA, B: pressB,
    Aup: function () { S.touchBtn.a = false; }, Bup: function () { S.touchBtn.b = false; },
    back: leaveToIsland,
    nav: function (d) { if (S.open) S.hnav[d] = 0.22; }
  };
  if (window.Extras && Extras.register) Extras.register('dungeon', FR);

  function edgeInfo(r) {
    var kinds = {}, sway = 0, pulse = 0, shadows = 0, flat = 0, hang = 0, T = tiles();
    for (var i = 0; i < r.edge.length; i++) {
      var e = r.edge[i], fr = T.edge && T.edge[e.t];
      kinds[e.t] = (kinds[e.t] || 0) + 1;
      if (fr && fr.length >= 3) sway++; else if (fr && fr.length === 2) pulse++;
      if (e.shadow > 0) shadows++; if (e.flat) flat++; if (e.hang) hang++;
    }
    return { count: r.edge.length, kinds: kinds, sway: sway, pulse: pulse, anim: sway + pulse, shadows: shadows, flat: flat, hang: hang };
  }
  function edgeList() {
    return S.room && S.room.edge ? S.room.edge.map(function (e) { return { t: e.t, x: e.x, y: e.y, hang: !!e.hang, flat: !!e.flat, shadow: e.shadow || 0 }; }) : [];
  }
  function info() {
    if (!S.open) return null;
    var L = layout(), P = S.P, r = S.room;
    return {
      open: S.open, phase: S.phase, tier: S.tier, biome: S.biome, islandId: S.islandId, islandName: S.islandName, quest: S.quest, questName: S.questName, seed: S.seed, arenaOn: S.arenaOn || 0, arenaWin: S.arenaWin || 0,
      rooms: S.graph ? S.graph.count : 0, cleared: S.clearedCount, roomId: S.roomId, roomType: r ? r.type : '', roomTemplate: r ? r.template : '', roomTitle: r ? roomTitle(r) : '', gates: r ? !!r.gates : false,
      roomCleared: r ? !!r.cleared : false, enemies: r ? aliveEnemies(r) : 0, props: r ? r.props.filter(function (p) { return !p.dead; }).length : 0,
      kegs: r ? r.props.filter(function (p) { return !p.dead && p.type === 'keg'; }).length : 0, crates: r ? r.props.filter(function (p) { return !p.dead && p.type === 'crate'; }).length : 0,
      decals: r ? (r.decals ? r.decals.length : 0) : 0, lights: r ? (r.lights ? r.lights.length : 0) : 0, solids: r ? r.solids.length : 0,
      tileCounts: (function () {
        var o = { solid: 0, floor: 0, hazard: 0, bridge: 0, shallow: 0 };
        if (!r) return o;
        for (var i = 0; i < r.tiles.length; i++) { var c = r.tiles[i]; if (c === 0) o.solid++; else if (c === 1) o.floor++; else if (c === 2) o.hazard++; else if (c === 3) o.bridge++; else if (c === 4) o.shallow++; }
        return o;
      })(),
      hp: P ? P.hearts : 0, maxHp: P ? P.maxHp : 0, ammo: P ? P.ammo : 0, maxAmmo: P ? P.maxAmmo : 0, gold: S.gold, roll: P ? +P.roll.toFixed(2) : 0, inv: P ? +P.inv.toFixed(2) : 0, digT: P ? +P.digT.toFixed(2) : 0,
      gun: S.gun, gunBase: gunSpec(S.gun).id, gunVariant: gunSpec(S.gun).variant, gunName: gunSpec(S.gun).name, gunBadge: gunSpec(S.gun).short,
      gunFamily: gunSpec(S.gun).family, gunFamilyTag: gunSpec(S.gun).familyTag, gunMechanic: gunSpec(S.gun).mechanic,
      gunMods: gunSpec(S.gun).mods, gunBehavior: gunSpec(S.gun).behavior, gunBaseStats: gunSpec(S.gun).baseStats,
      gv: S.gv ? { heat: +(S.gv.heat || 0).toFixed(3), overheatT: +(S.gv.overheatT || 0).toFixed(3), streak: S.gv.streak || 0, streakMax: S.gv.streakMax || 0, burstLeft: S.gv.burst ? S.gv.burst.left : 0, refunded: !!S.gv.refunded, cleared: S.gv.cleared || 0, lastClear: S.gv.lastClear || null, bounces: S.gv.bounces || 0, pierceHits: S.gv.pierceHits || 0, burstShots: S.gv.burstShots || 0, rails: S.gv.rails || 0, overheatCount: S.gv.overheatCount || 0, refundCount: S.gv.refundCount || 0, stillT: +(S.gv.stillT || 0).toFixed(2), sinceShot: +((S.gv.sinceShot === undefined ? 99 : S.gv.sinceShot)).toFixed(2), crits: S.gv.crits || 0, fastDraws: S.gv.fastDraws || 0, charges: S.gv.charges || 0, weakSpots: S.gv.weakSpots || 0, douseCombos: S.gv.douseCombos || 0, wallSlams: S.gv.wallSlams || 0, shockwaves: S.gv.shockwaves || 0, pelletPatches: S.gv.pelletPatches || 0, coinBonus: S.gv.coinBonus || 0, tricks: S.gv.tricks || 0 } : null,
      gvFx: S.gvFx ? S.gvFx.map(function (f) { return { type: f.type, kind: f.kind || '', x: f.x === undefined ? 0 : Math.round(f.x), y: f.y === undefined ? 0 : Math.round(f.y), r: f.r || 0, t: +f.t.toFixed(2) }; }) : [],
      gvActive: (function () { var vv = gunVariantNow(); return vv ? { id: vv.id, family: vv.family, mechanic: vv.mechanic, hud: (window.GunVariants ? GunVariants.familyTag(vv) + ' ' + GunVariants.hudSummary(vv) : ''), mods: vv.mods, behavior: vv.behavior } : null; })(),
      lootPulled: S.lootPulled || 0,
      gunAccent: gunSkinRamp(S.gun).accent || '', ownedGunVariants: (window.GunVariants ? GunVariants.owned().slice() : []),
      gunPickups: r ? r.pickups.filter(function (p) { return p.type === 'gun'; }).map(function (p) { return { gun: p.gun, x: Math.round(p.x), y: Math.round(p.y), cd: +((p.cd || 0)).toFixed(2), armed: p.armed !== false, dropped: !!p.dropped, source: p.source || '' }; }) : [],
      lastDrop: S.lastDrop || null,
      sword: S.sword, swordBase: swordSpec(S.sword).id, swordVariant: swordSpec(S.sword).variant, swordName: swordSpec(S.sword).name, swordBadge: swordSpec(S.sword).short,
      swordFamily: swordSpec(S.sword).family, swordFamilyTag: swordSpec(S.sword).familyTag, swordMechanic: swordSpec(S.sword).mechanic,
      swordSpec: (function () { var ss = swordSpec(S.sword); return { id: ss.id, num: ss.num, dmg: ss.dmg, finDmg: ss.finDmg, reach: ss.reach, arc: ss.arc, cd: ss.cd, atkDur: ss.atkDur, kb: ss.kb, finKb: ss.finKb, parryWindow: ss.parryWindow, riposteWindow: ss.riposteWindow, riposteMult: ss.riposteMult, guardBreak: ss.guardBreak, propMult: ss.propMult, detonateMult: ss.detonateMult, cleaveTargets: ss.cleaveTargets, cleaveFalloff: ss.cleaveFalloff, lungeDist: ss.lungeDist || 0, lungePierce: ss.lungePierce || 0, finisherMult: ss.finisherMult || 1, comboWindow: ss.comboWindow || 0.58, parryShock: ss.parryShock || null, base: ss.baseStats }; })(),
      sw: S.sw ? { tandem: S.sw.tandem || 0, tandemMax: S.sw.tandemMax || 4, chain: S.sw.chain || 0, last: S.sw.last || '', parryT: +((S.P && S.P.parryT) || 0).toFixed(3), riposteT: +(S.sw.riposteT || 0).toFixed(3), quickT: +(S.sw.quickT || 0).toFixed(3), cue: S.sw.lastCue || '', cueT: +(S.sw.cueT || 0).toFixed(2), parries: S.sw.parries || 0, riposteHits: S.sw.riposteHits || 0, primes: S.sw.primes || 0, detonations: S.sw.detonations || 0, quickShots: S.sw.quickShots || 0, tandemFinishers: S.sw.tandemFinishers || 0, cleaveHits: S.sw.cleaveHits || 0, lungeHits: S.sw.lungeHits || 0, guardBreaks: S.sw.guardBreaks || 0, lastParry: S.sw.lastParry || null, combo: (S.P && S.P.combo) || 0 } : null,
      swordPickups: r ? r.pickups.filter(function (p) { return p.type === 'sword'; }).map(function (p) { return { sword: p.sword, x: Math.round(p.x), y: Math.round(p.y), cd: +((p.cd || 0)).toFixed(2), armed: p.armed !== false, dropped: !!p.dropped, source: p.source || '' }; }) : [],
      lastSwordDrop: S.lastSwordDrop || null, ownedSwordVariants: (window.SwordVariants ? SwordVariants.owned().slice() : []),
      swordRamp: (function () { var sr2 = swordSkinRamp(S.sword); return [sr2.l, sr2.d, sr2.b, sr2.h]; })(),
      gunSkin: gunSkinRamp(S.gun).skin, gunRamp: (function () { var rr2 = gunSkinRamp(S.gun); return [rr2.l, rr2.d, rr2.b, rr2.h]; })(),
      gunSpec: (function () { var gg = gunSpec(S.gun); return { id: gg.id, num: gg.num, cooldown: gg.cooldown, speed: gg.speed, dmg: gg.dmg, pellets: gg.pellets, spread: gg.spread, life: gg.life, kb: gg.kb, propDmg: gg.propDmg, sight: gg.sight, cost: gg.cost }; })(),
      shootCd: P ? +P.shootCd.toFixed(3) : 0, gunKick: P ? +P.gunKick.toFixed(3) : 0, gunFlash: P ? +P.gunFlash.toFixed(2) : 0,
      telegraph: (function () { if (!P || !r) return { on: false, len: 0 }; var ap = aimPoint(r, P); var sl = sightline(r, P, ap.x, ap.y); return { on: sl.on, len: sl.len }; })(),
      hud: { x: HUD.x, y: HUD.y, w: HUD.w, h: HUD.h }, hudTap: hudTapRect(L), hudSwordTap: hudSwordTapRect(L),
      player: P ? { x: Math.round(P.x), y: Math.round(P.y), fx: +P.fx.toFixed(3), fy: +P.fy.toFixed(3), kx: +P.kx.toFixed(1), ky: +P.ky.toFixed(1) } : null,
      aim: P ? { x: +P.ax.toFixed(3), y: +P.ay.toFixed(3), mode: S.aimMode, hold: !!S.aim.hold, auto: !!(S.aim.hold && S.aim.auto), drag: !!(S.aim.hold && S.aim.drag) } : null,
      iframe: P ? +P.iframe.toFixed(3) : 0, recover: P ? +P.rec.toFixed(3) : 0, rollCount: P ? P.rollCount : 0, iframeSaves: P ? P.iframeSaves : 0,
      shots: S.eb.map(function (b) { return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: +b.vx.toFixed(1), vy: +b.vy.toFixed(1) }; }),
      playerShots: S.pb.map(function (b) { return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), vx: +b.vx.toFixed(1), vy: +b.vy.toFixed(1), gun: b.gun || '', dmg: b.dmg || 0, life: +(b.life || 0).toFixed(2), kb: b.kb || 0, pdmg: b.pdmg || 0 }; }),
      covers: r ? r.props.map(function (p, i) { return p.cover ? { i: i, type: p.type, x: p.x, y: p.y, upright: !!p.upright, solid: !!p.solid, hp: p.hp, dead: !!p.dead } : null; }).filter(Boolean) : [],
      coverBlocks: S.coverBlocks,
      edge: r && r.edge ? edgeInfo(r) : null,
      camX: +S.camX.toFixed(1),
      shadow: P ? (function () { var sh = playerShadow(P); sh.roll = P.roll > 0; sh.core = true; return sh; })() : null,
      fx: { parts: S.parts.length, muzzleGun: S.muzzle > 0 ? (S.muzzleGun || S.gun) : '', impacts: r && r.decals ? r.decals.filter(function (d) { return d.t === 'impact'; }).length : 0 },
      enemyList: r ? r.enemies.filter(function (e) { return !e.dead && e.spawnT <= 0; }).map(function (e) { return { x: Math.round(e.x), y: Math.round(e.y), kind: e.kind, hp: e.hp, variant: e.variant, st: e.state, hitT: +e.hitT.toFixed(2), flash: (e.flashT || 0) > 0, tilt: enemyTilt(e), kx: Math.round(e.kx || 0), ky: Math.round(e.ky || 0), tx: +e.tx.toFixed(2), ty: +e.ty.toFixed(2) }; }) : [],
      tiles: r ? (function () { var s = ''; for (var ti = 0; ti < r.tiles.length; ti++) s += r.tiles[ti]; return s; })() : '',
      payoff: r && r.payoff ? { revealed: !!r.payoff.revealed, claimed: !!r.payoff.claimed, x: r.payoff.x, y: r.payoff.y } : null,
      shrine: r && r.shrine ? { used: !!r.shrine.used, x: r.shrine.x, y: r.shrine.y } : null,
      nodes: S.graph ? S.graph.nodes.map(function (n, i) {
        var rm = S.rooms[i];
        return { id: i, gx: n.gx, gy: n.gy, depth: n.depth, type: rm.type, doors: Object.keys(rm.doors), lock: rm.lock || null, visited: rm.visited, cleared: rm.cleared, template: rm.template, hazard: !!rm.hazard };
      }) : [],
      edges: S.graph ? S.graph.edges : [], targetId: S.graph ? S.graph.targetId : -1, maxDepth: S.graph ? S.graph.maxDepth : 0, path: S.graph ? S.graph.path : [],
      minimap: L.mode === 'portrait' ? { x: MINIMAP.x, y: MINIMAP.y, w: MINIMAP.w, h: MINIMAP.h } : { x: L.ox + MINIMAP.x * L.gs, y: L.oy + MINIMAP.y * L.gs, w: MINIMAP.w * L.gs, h: MINIMAP.h * L.gs },
      screen: L.mode === 'portrait' ? { x: 0, y: 0, w: L.view.w, h: L.view.h } : { x: L.ox, y: L.oy, w: W * L.gs, h: H * L.gs },
      layout: { mode: L.mode, vw: L.vw, vh: L.vh, ox: L.ox, oy: L.oy, gs: L.gs, stick: L.stick, aimPad: L.aimPad, roll: L.roll, b: L.b, leave: L.leave, view: L.view, deck: L.deck },
      result: S.result
    };
  }
  function warp(id, clear) {
    if (!S.open || !S.rooms || !S.rooms[id]) return false;
    if (clear) {
      for (var i = 0; i < S.rooms.length; i++) {
        var r = S.rooms[i];
        for (var j = 0; j < r.enemies.length; j++) r.enemies[j].dead = true;
        r.cleared = true; r.gates = false; r.lock = null; r.wasLocked = true;
        if (r.type === 'vault') ensurePayoff(r, false);
      }
      S.clearedCount = countCleared();
    }
    if (S.P) { S.P.hearts = S.P.maxHp; S.P.inv = 0; S.P.roll = 0; }
    enterRoom(id, null);
    return true;
  }
  function reveal() {
    if (!S.rooms) return false;
    for (var i = 0; i < S.rooms.length; i++) S.rooms[i].visited = true;
    return true;
  }
  /* Verification hook: land one non-lethal knockback hit on the nearest living enemy so a test can sample flash/tilt. */
  function poke(dmg, kb) {
    var room = S.room, P = S.P; if (!room || !P || S.phase !== 'play') return null;
    var best = null, bd = 1e9, i, e, d;
    for (i = 0; i < room.enemies.length; i++) {
      e = room.enemies[i]; if (e.dead || e.spawnT > 0) continue;
      d = dist(e.x, e.y, P.x, P.y); if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    best.hp = Math.max(best.hp, (dmg || 1) + 1);
    var dx = best.x - P.x, dy = (best.y - 4) - (P.y - 4), dl = Math.hypot(dx, dy) || 1;
    damageEnemy(best, dmg || 1, dx / dl, dy / dl, kb || 140);
    return { kind: best.kind, hp: best.hp, hitT: best.hitT, flash: (best.flashT || 0) > 0, kx: Math.round(best.kx), ky: Math.round(best.ky), dead: best.dead };
  }
  function slay() {
    var room = S.room; if (!room) return 0;
    var n = 0;
    for (var i = 0; i < room.enemies.length; i++) {
      var e = room.enemies[i]; if (e.dead) continue;
      e.spawnT = 0; e.state = 'idle'; e.hp = 1; damageEnemy(e, 99, 0, -1, 30); e.dead = true; n++;
    }
    checkRoomClear(room);
    return n;
  }
  function boom() {
    var room = S.room, P = S.P; if (!room || !P) return false;
    var best = null, bd = 1e9;
    for (var i = 0; i < room.props.length; i++) {
      var p = room.props[i]; if (p.dead || p.type !== 'keg') continue;
      var d = Math.hypot(p.x - P.x, p.y - P.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return false;
    /* keep the player out of the blast so the shot stays alive for the capture */
    if (bd < 52) { S.P.inv = 1.2; }
    explodeKeg(best, room);
    return true;
  }
  function leaveToIsland2() {
    if (window.Extras && Extras.active && Extras.active() && Extras.current && Extras.current() === 'dungeon') Extras.close('play');
    else { cleanup(); restoreChromeNow(); }
  }
  /* Verification hooks: enemyShot spawns one live enemy orb; seams measures the baked floor for periodic 16 px seams. */
  function enemyShot(x, y, vx, vy, col) {
    if (!S.open || S.phase !== 'play') return false;
    S.eb.push({ x: +x, y: +y, vx: +vx, vy: +vy, life: 3.2, col: col || '#ffd166' });
    return true;
  }
  function seams() {
    var room = S.room; if (!room) return null;
    if (!room.bg) room.bg = bakeRoomBg(room, BIOMES[S.biome] || BIOMES.ancient);
    var g = gc(room.bg), d = g.getImageData(0, 0, W, H).data;
    function luma(x, y) { var o = (y * W + x) * 4; return 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2]; }
    var hs = 0, hn = 0, hi = 0, hin = 0, vs = 0, vn = 0, vi = 0, vin = 0, x, y, tx, ty, c;
    for (ty = 2; ty <= 18; ty++) {
      var start = -1;
      for (tx = 1; tx <= 29; tx++) {
        c = tx <= 28 ? tget(room, tx, ty) : 0;
        if (c === 1) { if (start < 0) start = tx; }
        else {
          if (start >= 0 && tx - start >= 5) {
            var x0 = start * 16 + 3, x1 = tx * 16 - 4;
            for (y = ty * 16 + 2; y < ty * 16 + 14; y++) for (x = x0; x < x1; x++) {
              var dv = Math.abs(luma(x, y) - luma(x + 1, y));
              if (x % 16 === 15) { hs += dv; hn++; } else { hi += dv; hin++; }
            }
          }
          start = -1;
        }
      }
    }
    for (tx = 1; tx <= 28; tx++) {
      var st = -1;
      for (ty = 2; ty <= 19; ty++) {
        c = ty <= 18 ? tget(room, tx, ty) : 0;
        if (c === 1) { if (st < 0) st = ty; }
        else {
          if (st >= 0 && ty - st >= 5) {
            var y0 = st * 16 + 3, y1 = ty * 16 - 4;
            for (x = tx * 16 + 2; x < tx * 16 + 14; x++) for (y = y0; y < y1; y++) {
              var dv2 = Math.abs(luma(x, y) - luma(x, y + 1));
              if (y % 16 === 15) { vs += dv2; vn++; } else { vi += dv2; vin++; }
            }
          }
          st = -1;
        }
      }
    }
    var hSeam = hn ? hs / hn : 0, hInner = hin ? hi / hin : 0, vSeam = vn ? vs / vn : 0, vInner = vin ? vi / vin : 0;
    return {
      hSeam: +hSeam.toFixed(3), hInner: +hInner.toFixed(3), hRatio: hInner ? +(hSeam / hInner).toFixed(3) : 0, hN: hn,
      vSeam: +vSeam.toFixed(3), vInner: +vInner.toFixed(3), vRatio: vInner ? +(vSeam / vInner).toFixed(3) : 0, vN: vn
    };
  }
  function dropGun(id, x, y) {
    if (!S.open || !S.room || !S.P) return null;
    var eq = eqGunId(id);
    var pk = gunPickupAt(eq, x === undefined ? S.P.x + 6 : x, y === undefined ? S.P.y + 2 : y, { cd: 0, source: 'test' });
    return pk ? { gun: pk.gun, x: Math.round(pk.x), y: Math.round(pk.y) } : null;
  }
  window.Dungeon = {
    releaseInput: releaseInput,
    open: function (o) { if (window.Extras && Extras.open) Extras.open('dungeon', o || {}); else { startRun(o || {}); } },
    close: leaveToIsland2,
    active: function () { return !!S.open; },
    info: info, warp: warp, reveal: reveal, slay: slay, poke: poke, boom: boom, enemyShot: enemyShot, seams: seams, edge: edgeList,
    guns: function () { return ARSENAL_ORDER.map(function (id) { var g = ARSENAL[id]; return { id: g.id, name: g.name, num: g.num, slot: g.slot, cooldown: g.cooldown, speed: g.speed, dmg: g.dmg, pellets: g.pellets, spread: g.spread, life: g.life, kb: g.kb, propDmg: g.propDmg, sight: g.sight, cost: g.cost, desc: g.desc }; }); },
    gun: function () { return S.gun; }, setGun: setGun, dropGun: dropGun, dropFind: findDrop,
    variants: function () { return window.GunVariants ? GunVariants.VARIANTS.slice() : []; },
    ownedVariants: function () { return window.GunVariants ? GunVariants.owned().slice() : []; },
    /* co-primary blade API + verification hooks */
    setSword: setSword, cycleSword: cycleSword, dropSword: function (id, x, y) { if (!S.open || !S.room || !S.P) return null; var eq = eqSwordId(id); var pk = swordPickupAt(eq, x === undefined ? S.P.x + 6 : x, y === undefined ? S.P.y + 2 : y, { cd: 0, source: 'test' }); return pk ? { sword: pk.sword, x: Math.round(pk.x), y: Math.round(pk.y) } : null; },
    dropSwordFind: findSwordDrop,
    swords: function () { return SWORD_ORDER.map(function (id) { var s = swordSpec(id); return { id: s.id, name: s.name, num: s.num, role: s.role, dmg: s.dmg, reach: s.reach, arc: s.arc, cd: s.cd, parryWindow: s.parryWindow }; }); },
    swordVariants: function () { return window.SwordVariants ? SwordVariants.VARIANTS.slice() : []; },
    ownedSwordVariants: function () { return window.SwordVariants ? SwordVariants.owned().slice() : []; },
    swSlash: function () { if (S.phase !== 'play' || !S.P) return null; trySlash(); return S.sw ? { combo: S.P.combo, riposteT: +(S.sw.riposteT || 0).toFixed(2), quickT: +(S.sw.quickT || 0).toFixed(2) } : null; },
    swSetCombo: function (n) { if (!S.P) return 0; S.P.combo = Math.max(0, Math.min(2, (n | 0) - 1)); S.P.comboT = (n | 0) >= 2 ? 5 : 0; return S.P.combo; },
    swHit: function (i, dmg, fin) { var e = S.room && S.room.enemies[i]; if (!e || e.dead) return null; var sp = swordSpec(S.sword), b = e.hp; var real = swordHitEnemy(e, dmg === undefined ? sp.dmg : dmg, 0, -1, 90, sp, { fin: !!fin }); return { before: b, after: e.hp, dealt: +(b - e.hp).toFixed(3), dead: !!e.dead, real: +real.toFixed(3), detonations: S.sw.detonations, riposteHits: S.sw.riposteHits, guardBreaks: S.sw.guardBreaks, tandemFinishers: S.sw.tandemFinishers }; },
    swSetStatus: function (i, st) { var e = S.room && S.room.enemies[i]; if (!e) return false; st = st || {}; ['burnT', 'burnDps', 'chillT', 'chillSlow', 'soakedT', 'tarT', 'markT', 'markMult', 'dazeT', 'oilT', 'armorShred'].forEach(function (k) { if (st[k] !== undefined) e[k] = st[k]; }); return true; },
    swParryNow: function () { if (!S.P || !S.open) return null; if (S.sw) S.sw.parryRewarded = false; S.P.parryT = Math.max(S.P.parryT || 0, 0.2); var ok = doParry(S.P.x + 10, S.P.y, null, null); return { ok: ok, sw: info().sw }; },
    /* Verification hooks for variant mechanics (deterministic dummy targets and hit/fire probes). */
    gvEnemies: function () { var r = S.room; if (!r) return []; return r.enemies.map(function (e, i) { return { i: i, kind: e.kind, variant: e.variant, x: Math.round(e.x), y: Math.round(e.y), hp: e.hp, maxHp: e.maxHp, dead: !!e.dead, burnT: +(e.burnT || 0).toFixed(2), burnDps: e.burnDps || 0, chillT: +(e.chillT || 0).toFixed(2), chillSlow: e.chillSlow || 0, soakedT: +(e.soakedT || 0).toFixed(2), tarT: +(e.tarT || 0).toFixed(2), dazeT: +(e.dazeT || 0).toFixed(2), markT: +(e.markT || 0).toFixed(2), oilT: +(e.oilT || 0).toFixed(2), armorShred: +(e.armorShred || 0).toFixed(2), kx: Math.round(e.kx || 0), ky: Math.round(e.ky || 0) }; }).filter(function (o) { return !o.dead; }); },
    gvSpawn: function (x, y, hp, variant) { var r = S.room; if (!r) return -1; var e = makeEnemy('grunt', variant || 'normal', x, y, function () { return 0.5; }); e.spawnT = 0; e.state = 'idle'; e.hp = hp || 20; e.maxHp = hp || 20; r.enemies.push(e); return r.enemies.length - 1; },
    gvSetHp: function (i, hp) { var e = S.room && S.room.enemies[i]; if (!e) return false; e.hp = hp; return true; },
    gvHit: function (i, vid, dmg, kb) { var e = S.room && S.room.enemies[i], v = window.GunVariants ? GunVariants.get(vid) : null; if (!e || !v || e.dead) return null; var b = e.hp; hitEnemy(e, dmg === undefined ? 1 : dmg, 0, -1, kb === undefined ? 0 : kb, null, v); return { before: b, after: e.hp, dealt: +(b - e.hp).toFixed(3), dead: !!e.dead }; },
    gvKill: function (i) { var e = S.room && S.room.enemies[i]; if (!e || e.dead) return false; e.spawnT = 0; damageEnemy(e, 9999, 0, -1, 0); return !!e.dead; },
    gvHurt: function () { var P = S.P; if (!P) return false; P.inv = 0; P.iframe = 0; hurtPlayer(1, P.x + 12, P.y); return true; },
    gvFire: function (resetCd) { if (!S.P) return null; if (resetCd) S.P.shootCd = 0; tryShoot(); return { ammo: S.P.ammo, shootCd: +S.P.shootCd.toFixed(3) }; },
    gvAmmo: function (n) { if (S.P) S.P.ammo = n; },
    gvStill: function (sec) { if (!S.gv) resetGunState(); S.gv.stillT = sec === undefined ? 10 : sec; return S.gv.stillT; },
    gvPickup: function (type, x, y, val) { roomPickup(type, x, y, val); return S.room ? S.room.pickups.length : 0; },
    gvPickups: function () { var r = S.room; if (!r) return []; return r.pickups.map(function (p) { return { type: p.type, x: Math.round(p.x), y: Math.round(p.y) }; }); },
    testCaptainArena: function (variant) {
      if (!S.open || !S.room) return null;
      var r = S.room, v = variant === 'shadow' || variant === 'ashen' ? variant : 'gilded';
      r.cleared = false;
      var cap = { dead: false, kind: 'captain', variant: v, x: 240, y: 150, hp: 6, maxHp: 6 };
      r.enemies.push(cap);
      startCaptainArena(r, cap);
      return { arenaOn: S.arenaOn, room: S.roomId, variant: v };
    },
    configFor: function (id, o) { return islandConfig(id, o); },
    pilots: function () { return Object.keys(PILOTS); },
    archetypes: function () { return Object.keys(ARCH); }
  };

  function init() {
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('contextmenu', onCtx, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
