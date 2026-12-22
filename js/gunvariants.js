/* Keg Lords — Gun Variant catalog (js/gunvariants.js).
   Data-driven: 32 variants per base gun (flintlock, eye_of_reach, blunderbuss) = 96 total.
   Each base has 3 shop baseline variants (balanced / snap-reload / tight-bore, sold at the
   K-11 Hideout Armory and outpost Weaponsmiths) and 29 finds (chests, shrines, vaults, raids,
   commendations) split into concrete families:
     ricochet x4, pierce/rail x4, burst/slug x4, arc/shock x4, hazard/wash x4, utility x4, risk/oddball x5.
   Every variant carries explicit `family`, `mods` (ranged stat multipliers) and `behavior`
   (mechanic parameters) objects plus a 1-line `mechanic` summary and a family silhouette stamp.
   Sprites stay in an 18x10 nearest-neighbor pixel grid with 1px ink outline (#14100d).
   Unknown / legacy ids fall back to the flintlock base gun. */
(function () {
  'use strict';
  var INK = '#14100d';
  var BASES = ['flintlock', 'eye_of_reach', 'blunderbuss'];
  var BASE = {
    flintlock: { id: 'flintlock', name: 'FLINTLOCK', num: 1, slot: 'w_flint', noun: 'FLINTLOCK' },
    eye_of_reach: { id: 'eye_of_reach', name: 'EYE OF REACH', num: 2, slot: 'w_eye', noun: 'EYE OF REACH' },
    blunderbuss: { id: 'blunderbuss', name: 'BLUNDERBUSS', num: 3, slot: 'w_blunder', noun: 'BLUNDERBUSS' }
  };
  var ALIAS = {
    flint: 'flintlock', pistol: 'flintlock', w_flint: 'flintlock', flintlock: 'flintlock',
    eye: 'eye_of_reach', reach: 'eye_of_reach', w_eye: 'eye_of_reach', eye_of_reach: 'eye_of_reach', 'eye-of-reach': 'eye_of_reach', eyeofreach: 'eye_of_reach',
    blunder: 'blunderbuss', w_blunder: 'blunderbuss', blunderbuss: 'blunderbuss', blunderbus: 'blunderbuss'
  };
  /* 8 families with short UI tags and stamp labels */
  var FAMILY = {
    baseline: { key: 'baseline', tag: 'BASELINE', stamp: 'clean barrel' },
    ricochet: { key: 'ricochet', tag: 'RICOCHET', stamp: 'reflector fins' },
    pierce: { key: 'pierce', tag: 'PIERCE', stamp: 'lance rail' },
    burst_slug: { key: 'burst_slug', tag: 'BURST/SLUG', stamp: 'mortar bell' },
    arc_shock: { key: 'arc_shock', tag: 'ARC/SHOCK', stamp: 'copper coil' },
    hazard_wash: { key: 'hazard_wash', tag: 'HAZARD', stamp: 'ribbed nozzle' },
    utility_tech: { key: 'utility_tech', tag: 'UTILITY', stamp: 'hook saw' },
    risk_oddball: { key: 'risk_oddball', tag: 'RISK/ODD', stamp: 'vented crown' }
  };
  var FAMILY_KEYS = ['baseline', 'ricochet', 'pierce', 'burst_slug', 'arc_shock', 'hazard_wash', 'utility_tech', 'risk_oddball'];
  /* 4-tone ramps [dark, body, midtone, specular] + accent and accent glint */
  var PAL = [
    ['iron', 'BLACK IRON', ['#16181d', '#4a4e57', '#8a909b', '#d6dbe2'], '#e0a93a', '#fff2b0'],
    ['brass', 'BRASS', ['#3a2a0e', '#8a6a22', '#d4a84f', '#f6e2a4'], '#4a9ab8', '#cff4ff'],
    ['coral', 'CORAL', ['#3a1216', '#8a2a2c', '#e0594a', '#ffc2b0'], '#2fa4b8', '#c8f6ee'],
    ['oak', 'OAKWOOD', ['#24160c', '#4a2f1b', '#8a5a30', '#d2a26a'], '#d4a84f', '#fff2b0'],
    ['obsidian', 'OBSIDIAN', ['#12101a', '#2a2238', '#5a3a8a', '#b88ae6'], '#ff8a1c', '#fff2b0'],
    ['spectral', 'SPECTRAL', ['#0e2a34', '#1d6f8b', '#2fa4b8', '#8ae0ea'], '#e8ffff', '#8ae0ea'],
    ['ember', 'EMBER', ['#2a100a', '#7a2a12', '#e85d04', '#ffd166'], '#ffb347', '#fff2b0'],
    ['seadog', 'SEA DOG', ['#2e0f10', '#6a1a1e', '#b3302e', '#e8c2a0'], '#f9c74f', '#fff3b0'],
    ['kraken', 'KRAKENBONE', ['#0e2a2e', '#1d5f6b', '#3aa4a0', '#c8f6ee'], '#8ae0ea', '#ffffff'],
    ['gilded', 'GILDED', ['#3a2808', '#8a641a', '#e0a93a', '#ffe8a8'], '#fff3b0', '#ffffff'],
    ['ashen', 'ASHEN', ['#1a1210', '#4a3a32', '#8a6a58', '#d8cdb0'], '#ff8a1c', '#ffd166'],
    ['admiral', 'ADMIRAL', ['#0e1a30', '#24427a', '#4a7ac0', '#cfe0ff'], '#f9c74f', '#fff3b0']
  ];
  var PAL_BY = {}; PAL.forEach(function (p) { PAL_BY[p[0]] = p; });
  var PREFIX = { flintlock: 'flint', eye_of_reach: 'eye', blunderbuss: 'blunder' };
  /* 3 shop-purchasable baseline variants per base gun: [id, name, short badge, price, palette, pattern, blurb] */
  var SHOP = {
    flintlock: [
      ['deckhands_iron', "DECKHAND'S IRON", 'DECK IRON', 480, 'iron', 0, 'A ROUGH IRON DECKHAND PIECE - TRUE BORE, HONEST KICK.'],
      ['bilge_rat_patchlock', 'BILGE RAT PATCHLOCK', 'PATCHLOCK', 760, 'oak', 1, 'PATCHED IN THE BILGE, SWORN BY RATS AND BOSUNS.'],
      ['grand_admirals_service', "GRAND ADMIRAL'S SERVICE", 'ADMIRAL', 1400, 'admiral', 2, 'PARADE-GRADE SIDEARM OF THE GRAND ADMIRALTY.']
    ],
    eye_of_reach: [
      ['quartermasters_glass', "QUARTERMASTER'S GLASS", 'QTR GLASS', 620, 'brass', 0, 'A QUARTERMASTER LENS GROUND FOR LONG SIGHTLINES.'],
      ['driftwood_spy_rifle', 'DRIFTWOOD SPY RIFLE', 'DRIFTWOOD', 900, 'oak', 1, 'SALT-BLEACHED STOCK FROM A WRECKED SPY SLOOP.'],
      ['admirals_marksman', "ADMIRAL'S MARKSMAN", 'MARKSMAN', 1600, 'admiral', 2, 'THE ADMIRALTY MARKSMAN LOCK - CLEAN, COLD, EXACT.']
    ],
    blunderbuss: [
      ['deck_sweeper', 'DECK SWEEPER', 'SWEEPER', 560, 'iron', 0, 'SHORT IRON SWEEPER FOR CLOSE DECK FIGHTS.'],
      ['bilge_scrap_scatter', 'BILGE SCRAP SCATTER', 'SCRAPSCAT', 840, 'ashen', 1, 'PACKED WITH BILGE SCRAP AND BAD INTENTIONS.'],
      ['admirals_breach_buss', "ADMIRAL'S BREACH BUSS", 'BREACH', 1500, 'admiral', 2, 'THE BREACH BUSS OF THE ADMIRALTY BOARDING PARTY.']
    ]
  };
  /* 29 find names per base; ids are <prefix>_<slug>. Slot order sets the family quota. */
  var FIND_WORDS = ['BARNACLED', 'SALT-STAINED', 'CORAL-BOUND', 'OAKSWORN', 'OBSIDIAN', 'SPECTRAL', 'EMBERFORGE', 'SEA-DOG', 'KRAKENBONE', 'MOONWAKE', 'STORM-TOSSED', 'WRECK-HAUNTED', 'SHANTY-SUNG', 'GROGSWORN', 'IRONWOOD', 'BILGE-GILT', 'BRASS-ETCHED', 'POWDER-SCORCHED', 'CUTLASS-WORN', 'LANTERN-LIT', 'TIDE-CALLED', 'REEF-CUT', 'DECK-SWAB', 'GALE-BITTEN', 'BRINE-PITTED', 'FOG-BOUND', 'ANCHOR-SWORN', 'CROW-NEST', 'STAR-CHARTED'];
  /* base gun silhouettes facing right, 18x10: [colour index, x, y, w, h]
     0 ink, 1/2/3 ramp (dark / body / highlight), 4/5/6 wood, 7/8 brass, 9 lens, 10 iron, 11 steel highlight */
  var ICON = {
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
  /* accent pixel patterns (4 per base) in the same 18x10 icon grid: [x, y, w, h] */
  var ACCENT = {
    flintlock: [
      [[8, 2, 5, 1], [13, 1, 1, 1]],
      [[5, 2, 2, 2], [13, 1, 2, 1]],
      [[10, 3, 1, 2], [15, 2, 2, 1]],
      [[6, 0, 1, 2], [16, 2, 1, 2]]
    ],
    eye_of_reach: [
      [[11, 1, 2, 1], [13, 2, 1, 1]],
      [[7, 2, 6, 1], [12, 1, 1, 1]],
      [[12, 1, 1, 1], [9, 2, 2, 1]],
      [[6, 0, 1, 2], [14, 2, 2, 1]]
    ],
    blunderbuss: [
      [[12, 2, 5, 1], [14, 3, 1, 1]],
      [[6, 1, 2, 2], [14, 1, 3, 1]],
      [[13, 2, 1, 2], [8, 4, 2, 1]],
      [[15, 1, 2, 1], [10, 2, 2, 1]]
    ]
  };
  /* Family silhouette stamps in the 18x10 grid: [x, y, w, h]. Each stamp gets a 1px ink
     outline so it reads as part of the same nearest-neighbor sprite. Base offset keeps the
     stamp on the muzzle end of each silhouette. */
  var STAMP = {
    baseline: [[15, 3, 2, 4]],
    ricochet: [[14, 1, 2, 2], [15, 2, 1, 2], [14, 7, 2, 2], [15, 6, 1, 2]],
    pierce: [[15, 4, 2, 2], [14, 3, 2, 1], [14, 6, 2, 1]],
    burst_slug: [[14, 1, 2, 2], [14, 7, 2, 2], [15, 3, 2, 1], [15, 6, 2, 1]],
    arc_shock: [[15, 1, 1, 2], [14, 2, 1, 1], [16, 2, 1, 1], [15, 6, 1, 1], [14, 7, 1, 1]],
    hazard_wash: [[14, 2, 1, 6], [16, 2, 1, 6], [15, 3, 1, 1], [15, 6, 1, 1]],
    utility_tech: [[15, 1, 1, 2], [14, 2, 1, 1], [15, 3, 1, 3], [16, 4, 1, 1], [15, 6, 2, 1]],
    risk_oddball: [[14, 1, 1, 2], [16, 1, 1, 2], [15, 2, 1, 1], [15, 4, 1, 2], [14, 7, 2, 1]]
  };
  var STAMP_DX = { flintlock: 0, eye_of_reach: 0, blunderbuss: -1 };

  /* mild find-only handling tilts so finds feel different without breaking the reference stats */
  function tilt(i, bi) {
    var dm = [1.06, 0.96, 1.0, 1.1, 0.94, 1.04, 0.98, 1.08];
    var rm = [0.96, 1.0, 1.05, 0.92, 1.02, 0.98, 1.06, 0.94];
    var sm = [1.0, 1.08, 0.96, 1.04, 1.12, 0.94, 1.0, 1.06];
    var pm = [0.94, 1.02, 0.9, 1.0, 1.06, 0.96, 0.92, 1.02];
    var k = (bi * 5 + i * 3) % 8;
    return { dmgMult: dm[k], reloadMult: rm[(k + 2) % 8], speedMult: sm[(k + 4) % 8], spreadMult: pm[(k + 6) % 8] };
  }
  function statMods(i, bi) {
    var t = tilt(i, bi);
    return { dmgMult: t.dmgMult, reloadMult: t.reloadMult, speedMult: t.speedMult, spreadMult: t.spreadMult };
  }
  /* per-slot find effect: slot 0..28 -> family, behavior, mechanic line */
  function findEffect(i, bi) {
    var v = (i + bi) % 3, j = i % 4, mods = statMods(i, bi), behavior, mech, family;
    if (i < 4) {
      family = 'ricochet';
      var bounces = j + 1, bdm = [1.15, 1.2, 1.25, 1.35][j], snap = [64, 78, 92, 110][j];
      behavior = { bounces: bounces, bounceDmgMult: bdm, postBounceSnapRad: snap };
      mech = 'RICOCHET x' + bounces + ' - BOUNCE DMG ' + Math.round(bdm * 100) + '%, SNAP AIM';
    } else if (i < 8) {
      family = 'pierce';
      if (i < 6) {
        var pierce = 2 + (i - 4), fall = [0.85, 0.88][i - 4];
        behavior = { pierce: pierce, pierceFalloff: fall };
        mech = 'PIERCE x' + pierce + ' - ' + Math.round(fall * 100) + '% DMG PER PASS';
      } else {
        var w = 5 + (i - 6), rmul = [1.5, 1.75][i - 6], kmul = [1.3, 1.6][i - 6];
        behavior = { railBeam: { widthPx: w, rangeMult: rmul, knockbackMult: kmul }, pierce: 4, pierceFalloff: 0.9 };
        mech = 'RAIL BEAM ' + w + 'PX - RANGE x' + rmul + ', KB x' + kmul;
      }
    } else if (i < 12) {
      family = 'burst_slug';
      if (i < 10) {
        var cnt = 2 + (i - 8) % 2, iv = [0.075, 0.105][(i - 8) % 2];
        behavior = { burst: { count: cnt, intervalSec: iv } };
        mech = 'BURST x' + cnt + ' - ' + Math.round(iv * 1000) + 'MS SLAM-FIRE';
      } else if (i === 10) {
        behavior = { chokeFan: { pelletsAdd: 2 + (bi % 2), spreadMult: 1.18 } };
        mech = 'CHOKE FAN +' + (2 + (bi % 2)) + ' PELLETS - WIDER SPRAY';
      } else {
        behavior = { slugCollapse: { pellets: 1, dmgMult: 2.3, speedMult: 1.45 } };
        mech = 'SLUG COLLAPSE - ONE HEAVY x2.3 BOLT';
      }
    } else if (i < 16) {
      family = 'arc_shock';
      var jumps = 1 + ((i - 12) % 3), rad = 60 + (i - 12) * 8, ratio = [0.45, 0.5, 0.55, 0.6][i - 12], daze = [0.25, 0.3, 0.36, 0.45][i - 12];
      behavior = { chainArc: { jumps: jumps, radiusPx: rad, dmgRatio: ratio, dazeSec: daze } };
      mech = 'CHAIN ARC ' + jumps + ' JUMP - ' + rad + 'PX, DAZE ' + Math.round(daze * 100) / 100 + 'S';
    } else if (i < 20) {
      family = 'hazard_wash';
      var role = i - 16;
      if (role === 0) {
        behavior = { burnDps: 0.6 + bi * 0.1, burnSec: 2.2 + j * 0.2, popVsSlowed: 1.5 };
        mech = 'IGNITE OIL - BURN ' + (0.6 + bi * 0.1).toFixed(1) + ' DPS ' + (2.2 + j * 0.2).toFixed(1) + 'S, POP x1.5';
      } else if (role === 1) {
        behavior = { chillSlow: [0.6, 0.55, 0.5, 0.52][j], chillSec: 1.8 + j * 0.15 };
        mech = 'FROST CHILL - SLOW ' + Math.round([0.6, 0.55, 0.5, 0.52][j] * 100) + '% ' + (1.8 + j * 0.15).toFixed(2) + 'S';
      } else if (role === 2) {
        behavior = { soakedSec: 3.0 + bi * 0.2, clearsHazard: true, splashKb: 120 + j * 10 };
        mech = 'WASH SPLASH - SOAK ' + (3.0 + bi * 0.2).toFixed(1) + 'S, DOWSES BURN, KB';
      } else {
        var tr = 26 + j * 2, td = 2.2 + j * 0.15;
        behavior = { tarPatch: { radiusPx: tr, slow: 0.5, durSec: td }, tarSec: 1.6 };
        mech = 'TAR SLICK - ' + tr + 'PX SLOW PATCH ' + td.toFixed(2) + 'S';
      }
    } else if (i < 24) {
      family = 'utility_tech';
      var urole = i - 20;
      if (urole === 0) {
        var cr = 42 + j * 4;
        behavior = { clearsEnemyShotsRadius: cr };
        mech = 'SHOT CLEARER - PULSE ' + cr + 'PX CLEARS ORBS';
      } else if (urole === 1) {
        var lr = 80 + j * 8, ls = 120 + j * 10;
        behavior = { pullLootRadius: lr, pullStrength: ls };
        mech = 'LOOT MAGNET - ' + lr + 'PX PULL AT ' + ls;
      } else if (urole === 2) {
        var mm = [1.25, 1.3, 1.28, 1.32][j];
        behavior = { markMult: mm, markSec: 3 };
        mech = 'HUNTER MARK - x' + mm + ' DMG FOR 3S';
      } else {
        behavior = { armorShred: 0.4 + j * 0.05, armorBonus: 1.4 + j * 0.04 };
        mech = 'ARMOR BREAKER - +' + Math.round((1.4 + j * 0.04) * 100 - 100) + '% VS SHIELDED';
      }
    } else {
      family = 'risk_oddball';
      var rrole = i - 24;
      if (rrole === 0) {
        var step = [0.12, 0.14, 0.16, 0.18, 0.15][(bi + 1) % 5], mt = [3, 3, 4, 4, 3][bi];
        behavior = { streakStepDmg: step, streakMaxTier: mt, streakResetOnHit: true };
        mech = 'STREAK TIER ' + mt + ' - +' + Math.round(step * 100) + '% DMG/KILL, RESET ON HIT';
      } else if (rrole === 1) {
        var em = [1.8, 2.0, 2.2][bi];
        behavior = { lowHpThreshold: 0.35, executeMult: em };
        mech = 'FINISHER - x' + em.toFixed(1) + ' VS FOES UNDER 35% HP';
      } else if (rrole === 2) {
        var rc = [0.25, 0.3, 0.35][bi], rr = [0.08, 0.1, 0.12][bi];
        behavior = { refundChance: rc, onKillReloadReduceSec: rr };
        mech = 'AMMO REFUND - ' + Math.round(rc * 100) + '% FREE SHOT, KILLS VENT ' + rr + 'S';
      } else if (rrole === 3) {
        var hp = [0.36, 0.4, 0.34][bi], lock = [1.3, 1.5, 1.2][bi];
        behavior = { heatPerShot: hp, overheatLockSec: lock, ventRate: 0.35 };
        mech = 'OVERHEAT - ' + Math.ceil(1 / hp) + ' SHOTS LOCK ' + lock + 'S, VENT ON RELOAD';
      } else {
        var km2 = [1.9, 2.1, 2.2][bi], imp = [135, 150, 165][bi], ring = [36, 40, 44][bi];
        behavior = { knockbackMult: km2, selfImpulse: imp, blastRing: { radiusPx: ring, dmg: 1.5 + bi * 0.25 } };
        mech = 'KICK NOVA - KB x' + km2 + ', SELF HOP, ' + ring + 'PX RING';
      }
    }
    return { family: family, mods: mods, behavior: behavior, mechanic: mech };
  }

  var VARIANTS = [];
  var BY_ID = {};
  var BY_BASE = { flintlock: [], eye_of_reach: [], blunderbuss: [] };
  var SHOP_BY_BASE = { flintlock: [], eye_of_reach: [], blunderbuss: [] };
  var FINDS = [];
  var SHOP_MODS = [
    { dmgMult: 1.0, reloadMult: 1.0, speedMult: 1.0, spreadMult: 1.0 },
    { dmgMult: 1.0, reloadMult: 0.82, speedMult: 1.0, spreadMult: 1.08 },
    { dmgMult: 1.0, reloadMult: 1.0, speedMult: 1.22, spreadMult: 0.72 }
  ];
  var SHOP_BEHAVIOR = [{ baseline: 'A', balanced: true }, { baseline: 'B', snapReload: true }, { baseline: 'C', tightBore: true }];
  var SHOP_MECH = ['BASELINE A - BALANCED REFERENCE', 'BASELINE B - SNAP RELOAD x0.82, SPREAD x1.08', 'BASELINE C - TIGHT BORE, SPEED x1.22, SPREAD x0.72'];
  BASES.forEach(function (b, bi) {
    var info = BASE[b];
    SHOP[b].forEach(function (s, si) {
      var pal = PAL_BY[s[4]] || PAL[0];
      var v = {
        id: s[0], base: b, name: s[1], short: s[2], shop: true, find: false, price: s[3], source: 'shop',
        palette: pal[0], paletteName: pal[1], ramp: pal[2].slice(), accent: pal[3], accent2: pal[4], pattern: s[5] % 4,
        family: 'baseline', mods: SHOP_MODS[si], behavior: SHOP_BEHAVIOR[si], mechanic: SHOP_MECH[si],
        desc: s[6] + ' ' + SHOP_MECH[si] + '. SOLD AT THE K-11 HIDEOUT ARMORY AND OUTPOST WEAPONSMITHS.'
      };
      VARIANTS.push(v); BY_ID[v.id] = v; BY_BASE[b].push(v); SHOP_BY_BASE[b].push(v);
    });
    FIND_WORDS.forEach(function (w, i) {
      var slug = w.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      var pal = PAL[(bi * 5 + i * 3) % PAL.length];
      var id = PREFIX[b] + '_' + slug;
      var fx = findEffect(i, bi);
      var v = {
        id: id, base: b, name: w + ' ' + info.noun, short: w.length > 11 ? w.slice(0, 11) : w,
        shop: false, find: true, price: 0, source: 'find',
        palette: pal[0], paletteName: pal[1], ramp: pal[2].slice(), accent: pal[3], accent2: pal[4], pattern: (bi + i) % 4,
        family: fx.family, mods: fx.mods, behavior: fx.behavior, mechanic: fx.mechanic,
        desc: w + ' ' + info.noun + ' - ' + fx.mechanic + '. FOUND IN CHESTS, SHRINES, VAULTS, RAIDS OR COMMENDATIONS.'
      };
      VARIANTS.push(v); BY_ID[v.id] = v; BY_BASE[b].push(v); FINDS.push(v);
    });
  });
  function hash(s) {
    var h = 2166136261 >>> 0; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function resolve(v) {
    var id = String(v === undefined || v === null ? '' : v).toLowerCase().trim();
    if (BY_ID[id]) return { id: BY_ID[id].id, base: BY_ID[id].base, variant: BY_ID[id], fallback: false };
    if (ALIAS[id]) return { id: ALIAS[id], base: ALIAS[id], variant: null, fallback: false };
    return { id: 'flintlock', base: 'flintlock', variant: null, fallback: true };
  }
  function get(id) { return BY_ID[String(id || '').toLowerCase().trim()] || null; }
  function baseOf(id) { return resolve(id).base; }
  function norm(id) { var r = resolve(id); return r.variant ? r.variant.id : r.base; }
  function rng() { return Math.random(); }
  function familyOf(v) { var x = (v && v.family) || 'baseline'; return FAMILY[x] || FAMILY.baseline; }
  function summary(v) { return v ? (v.mechanic || '') : ''; }
  /* compact 1-line mechanic for HUD / rows / preview (short enough for the 194px HUD strip) */
  function hudSummary(v) {
    if (!v) return 'BASE GUN';
    var b = v.behavior || {}, f = v.family || 'baseline';
    if (f === 'baseline') return b.baseline === 'B' ? 'SNAP RELOAD x0.82' : b.baseline === 'C' ? 'TIGHT BORE SPD 1.22' : 'BALANCED BORE';
    if (b.bounces) return 'x' + b.bounces + ' BOUNCE ' + Math.round(b.bounceDmgMult * 100) + '% SNAP';
    if (b.railBeam) return 'RAIL ' + b.railBeam.widthPx + 'PX RANGE ' + b.railBeam.rangeMult;
    if (b.pierce) return 'PIERCE x' + b.pierce + ' ' + Math.round(b.pierceFalloff * 100) + '% PASS';
    if (b.burst) return 'BURST x' + b.burst.count + ' ' + Math.round(b.burst.intervalSec * 1000) + 'MS';
    if (b.chokeFan) return 'CHOKE +' + b.chokeFan.pelletsAdd + ' PELLETS';
    if (b.slugCollapse) return 'SLUG x2.3 ONE BOLT';
    if (b.chainArc) return 'ARC ' + b.chainArc.jumps + ' JUMP ' + b.chainArc.radiusPx + 'PX';
    if (b.burnDps) return 'BURN ' + b.burnDps.toFixed(1) + ' DPS ' + b.burnSec.toFixed(1) + 'S';
    if (b.chillSlow) return 'CHILL ' + Math.round(b.chillSlow * 100) + '% ' + b.chillSec.toFixed(1) + 'S';
    if (b.soakedSec) return 'SOAK ' + b.soakedSec.toFixed(1) + 'S DOWSE BURN';
    if (b.tarPatch) return 'TAR ' + b.tarPatch.radiusPx + 'PX SLOW ' + b.tarPatch.durSec.toFixed(1) + 'S';
    if (b.clearsEnemyShotsRadius) return 'CLEAR ORBS ' + b.clearsEnemyShotsRadius + 'PX';
    if (b.pullLootRadius) return 'LOOT PULL ' + b.pullLootRadius + 'PX';
    if (b.markMult) return 'MARK x' + b.markMult + ' ' + b.markSec + 'S';
    if (b.armorBonus !== undefined) return 'ARMOR +' + Math.round(b.armorBonus * 100 - 100) + '%';
    if (b.streakStepDmg) return 'STREAK x' + b.streakMaxTier + ' +' + Math.round(b.streakStepDmg * 100) + '%/KILL';
    if (b.lowHpThreshold) return 'EXECUTE x' + b.executeMult.toFixed(1) + ' <35%';
    if (b.refundChance !== undefined) return 'REFUND ' + Math.round(b.refundChance * 100) + '% VENT';
    if (b.heatPerShot) return 'HEAT ' + Math.ceil(1 / b.heatPerShot) + ' LOCK ' + b.overheatLockSec + 'S';
    if (b.blastRing) return 'KICK x' + b.knockbackMult + ' HOP RING';
    return v.mechanic || '';
  }
  function stampRects(id) {
    var r = resolve(id), v = r.variant || null, fam = v ? familyOf(v).key : 'baseline';
    var dx = STAMP_DX[r.base] || 0, list = STAMP[fam] || STAMP.baseline, out = [];
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      out.push([q[0] + dx, q[1], q[2], q[3], i % 2 ? (v ? v.accent : '#d4a84f') : (v ? v.accent2 : '#f0d089')]);
    }
    return out;
  }
  function draw(ctx, id, x, y, sc, opts) {
    opts = opts || {};
    var r = resolve(id), base = r.base, v = r.variant || null;
    var arr = v ? v.ramp : (opts.ramp || ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0']);
    var cols = [INK, arr[1], arr[2], arr[3], '#3a2416', '#7a5028', '#b27a3c', '#d4a84f', '#f0d089', '#8ae0ea', '#2b2119', '#c5d0d8'];
    sc = sc || 1; x = Math.round(x); y = Math.round(y); ctx.imageSmoothingEnabled = false;
    var list = ICON[base] || ICON.flintlock, i, q, rx;
    for (i = 0; i < list.length; i++) {
      q = list[i]; rx = opts.flip ? 18 - q[1] - q[3] : q[1];
      ctx.fillStyle = cols[q[0]] || INK;
      ctx.fillRect(x + Math.round(rx * sc), y + Math.round(q[2] * sc), Math.max(1, Math.round(q[3] * sc)), Math.max(1, Math.round(q[4] * sc)));
    }
    if (v) {
      /* explicit family silhouette stamp first (with 1px ink backing so it reads as part of the sprite) */
      var st = stampRects(v.id);
      for (i = 0; i < st.length; i++) {
        q = st[i]; rx = opts.flip ? 18 - q[0] - q[2] : q[0];
        ctx.fillStyle = INK;
        ctx.fillRect(x + Math.round((rx - 1) * sc), y + Math.round((q[1] - 1) * sc), Math.max(1, Math.round((q[2] + 2) * sc)), Math.max(1, Math.round((q[3] + 2) * sc)));
        ctx.fillStyle = i % 2 ? (v.accent || '#d4a84f') : (v.accent2 || '#f6e2a4');
        ctx.fillRect(x + Math.round(rx * sc), y + Math.round(q[1] * sc), Math.max(1, Math.round(q[2] * sc)), Math.max(1, Math.round(q[3] * sc)));
      }
      /* accent pattern last so accent glint pixels never get covered by a stamp */
      var pats = ACCENT[base][v.pattern % ACCENT[base].length] || [];
      for (i = 0; i < pats.length; i++) {
        q = pats[i]; rx = opts.flip ? 18 - q[0] - q[2] : q[0];
        ctx.fillStyle = i === 0 ? (v.accent2 || '#fff6d8') : v.accent;
        ctx.fillRect(x + Math.round(rx * sc), y + Math.round(q[1] * sc), Math.max(1, Math.round(q[2] * sc)), Math.max(1, Math.round(q[3] * sc)));
      }
    }
  }
  function iconRects(id) {
    var r = resolve(id), v = r.variant || null;
    return {
      base: r.base, variant: v ? v.id : '', rects: (ICON[r.base] || ICON.flintlock).slice(),
      accent: v ? (ACCENT[r.base][v.pattern % ACCENT[r.base].length] || []).slice() : [],
      stamp: v ? stampRects(v.id) : [],
      family: v ? familyOf(v).key : 'baseline', mechanic: v ? summary(v) : '',
      ramp: v ? v.ramp.slice() : [], accentCol: v ? v.accent : '', accentHi: v ? v.accent2 : ''
    };
  }
  function state() { try { return (window.Extras && Extras.S) ? Extras.S() : null; } catch (e) { return null; } }
  function save() { try { if (window.Extras && Extras.save) Extras.save(); } catch (e) { } }
  function owned() {
    var s = state(); if (!s) return [];
    if (!Array.isArray(s.ownedGunVariants)) s.ownedGunVariants = [];
    return s.ownedGunVariants;
  }
  function isOwned(id) { return owned().indexOf(String(id || '').toLowerCase().trim()) >= 0; }
  function addOwned(id) {
    var v = get(id); if (!v) return false;
    var o = owned();
    if (o.indexOf(v.id) < 0) { o.push(v.id); save(); }
    return true;
  }
  function poolFinds() { return FINDS; }
  function pickFind(source, avoid) {
    var pool = FINDS.filter(function (v) { return !isOwned(v.id) && !(avoid && avoid[v.id]); });
    if (!pool.length) return null;
    var s = state(), seq = (s && s.gunFindSeq) | 0;
    var idx = (hash(source || 'find') + seq * 37 + owned().length * 11) % pool.length;
    return pool[idx];
  }
  function noteFind() { var s = state(); if (s) s.gunFindSeq = ((s.gunFindSeq | 0) + 1); save(); }
  function grantFind(source, seed) {
    var pool = FINDS.filter(function (v) { return !isOwned(v.id); });
    if (!pool.length) return null;
    var idx = (hash(source || 'find') + (seed | 0) + owned().length * 13) % pool.length;
    var v = pool[idx];
    addOwned(v.id); noteFind();
    return v;
  }
  function context() {
    try {
      if (window.Extras && Extras.current) {
        var cur = Extras.current();
        if (cur === 'armory') return 'hideout';
        if (cur === 'shop') return 'outpost';
      }
    } catch (e) { }
    var g = window.Game ? Game.g : null;
    if (g && g.mode === 'diorama') {
      var iid = '';
      try { iid = (window.IslandDiorama && IslandDiorama.islandId) ? IslandDiorama.islandId() : ''; } catch (e2) { }
      return iid === 'seadog' ? 'hideout' : 'island';
    }
    return 'sea';
  }
  function canRecall(ctx) { return ctx === 'hideout'; }
  function tryRecall(id, ctx) {
    var r = resolve(id), target = r.variant ? r.variant.id : r.base;
    if (!canRecall(ctx)) return { ok: false, msg: 'RECALL ONLY AT THE K-11 HIDEOUT ARMORY RACK' };
    if (r.variant && !isOwned(r.variant.id)) return { ok: false, msg: 'YOU DO NOT OWN ' + r.variant.name };
    var s = state(); if (!s) return { ok: false, msg: 'NO SAVE' };
    if (!s.town) s.town = { owned: {}, eq: {} };
    if (!s.town.eq) s.town.eq = {};
    s.town.eq.gun = target; save();
    try { if (window.Dungeon && Dungeon.setGun) Dungeon.setGun(target, true); } catch (e) { }
    return { ok: true, msg: (r.variant ? r.variant.name : BASE[r.base].name) + ' EQUIPPED', gun: target, base: r.base };
  }
  window.GUN_VARIANTS = VARIANTS;
  window.GunVariants = {
    BASES: BASES.slice(), BASE: BASE, VARIANTS: VARIANTS, BY_ID: BY_ID, BY_BASE: BY_BASE, SHOP_BY_BASE: SHOP_BY_BASE, FINDS: FINDS,
    FAMILY: FAMILY, FAMILY_KEYS: FAMILY_KEYS.slice(), STAMP: STAMP,
    get: get, resolve: resolve, baseOf: baseOf, norm: norm, byBase: function (b) { return (BY_BASE[b] || []).slice(); },
    shopStock: function (b) { return (SHOP_BY_BASE[b] || []).slice(); }, draw: draw, iconRects: iconRects, stampRects: stampRects,
    familyOf: familyOf, familyTag: function (v) { return familyOf(v).tag; }, summary: summary, mech: summary, hudSummary: hudSummary,
    owned: owned, isOwned: isOwned, addOwned: addOwned, pickFind: pickFind, grantFind: grantFind, noteFind: noteFind,
    context: context, canRecall: canRecall, tryRecall: tryRecall, rnd: rng
  };
})();
