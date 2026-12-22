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

  /* Every find is hand-authored per base gun: no shared 29-slot ladder.
     m = [dmgMult, reloadMult, speedMult, spreadMult], b = behavior, t = 1-line mechanic. */
  function R2(n) { return +(+n).toFixed(2); }
  function M(dm, rm, sm, pm) { return { dmgMult: R2(dm), reloadMult: R2(rm), speedMult: R2(sm), spreadMult: R2(pm) }; }
  var FIND_SPECS = {
    /* FLINTLOCK — fast, mobile trick-shot: bank ricochets, fast-draw crits, oil/douse combos, coin magnet, finishers */
    flintlock: [
      { f: 'ricochet', m: [1.04, 0.96, 1.04, 0.94], b: { bounces: 2, bounceDmgMult: 1.2, postBounceSnapRad: 80, trickBankBonus: 0.15 }, t: 'TRICK BANK x2 - BOUNCE +20%, SNAP 80, BANK +15%' },
      { f: 'ricochet', m: [1.08, 0.92, 1.02, 0.98], b: { bounces: 1, bounceDmgMult: 1.35, postBounceSnapRad: 110, trickBankBonus: 0.25 }, t: 'DOUBLE-BACK x1 - BOUNCE +35%, LONG SNAP 110, BANK +25%' },
      { f: 'ricochet', m: [0.98, 1.0, 1.06, 0.9], b: { bounces: 3, bounceDmgMult: 1.1, postBounceSnapRad: 64, trickBankBonus: 0.08 }, t: 'CAROM CHAIN x3 - BOUNCE +10%, SNAP 64, BANK +8%' },
      { f: 'ricochet', m: [1.1, 0.94, 0.98, 1.0], b: { bounces: 2, bounceDmgMult: 1.4, postBounceSnapRad: 96, trickBankBonus: 0.3 }, t: 'RICOCHET ACE x2 - BOUNCE +40%, SNAP 96, BANK +30%' },
      { f: 'pierce', m: [1.06, 1.02, 1.0, 0.94], b: { pierce: 2, pierceFalloff: 0.85 }, t: 'TWIN PIERCE x2 - 85% DMG ON PASS' },
      { f: 'pierce', m: [1.0, 0.96, 1.06, 0.9], b: { pierce: 3, pierceFalloff: 0.82 }, t: 'GHOST NEEDLE x3 - 82% DMG ON PASS' },
      { f: 'pierce', m: [1.02, 0.98, 0.96, 0.92], b: { railBeam: { widthPx: 5, rangeMult: 1.6, knockbackMult: 1.3 }, pierce: 4, pierceFalloff: 0.9 }, t: 'TRICK RAIL 5PX - RANGE x1.6, KB x1.3' },
      { f: 'pierce', m: [1.08, 0.9, 1.0, 0.9], b: { railBeam: { widthPx: 7, rangeMult: 2.0, knockbackMult: 1.7 }, pierce: 4, pierceFalloff: 0.86 }, t: 'LONG TRICK RAIL 7PX - RANGE x2, KB x1.7' },
      { f: 'burst_slug', m: [1.0, 0.94, 1.04, 0.92], b: { burst: { count: 2, intervalSec: 0.06 } }, t: 'DOUBLE-TAP x2 - 60MS SLAM-FIRE' },
      { f: 'burst_slug', m: [0.96, 1.0, 1.08, 0.94], b: { burst: { count: 3, intervalSec: 0.11 } }, t: 'TRIPLE-TAP x3 - 110MS SLAM-FIRE' },
      { f: 'burst_slug', m: [1.12, 0.98, 0.96, 0.9], b: { slugCollapse: { pellets: 1, dmgMult: 2.1, speedMult: 1.5 } }, t: 'HEAVY SLUG - ONE x2.1 BOLT, SPEED x1.5' },
      { f: 'burst_slug', m: [0.94, 1.08, 1.02, 0.88], b: { chokeFan: { pelletsAdd: 2, spreadMult: 1.3 } }, t: 'SCATTER FAN +2 PELLETS - WIDER SPRAY' },
      { f: 'arc_shock', m: [1.0, 0.96, 1.02, 0.94], b: { chainArc: { jumps: 1, radiusPx: 64, dmgRatio: 0.45, dazeSec: 0.25 } }, t: 'QUICK SPARK 1 JUMP - 64PX, DAZE 0.25S' },
      { f: 'arc_shock', m: [1.04, 1.0, 0.98, 0.96], b: { chainArc: { jumps: 2, radiusPx: 72, dmgRatio: 0.5, dazeSec: 0.3 } }, t: 'STAGGER ARC 2 JUMPS - 72PX, DAZE 0.3S' },
      { f: 'arc_shock', m: [1.06, 0.94, 1.0, 0.92], b: { chainArc: { jumps: 2, radiusPx: 84, dmgRatio: 0.56, dazeSec: 0.34 }, chainWetBonus: 1.7 }, t: 'BRASS ARC 2 JUMPS - 84PX, WET POP x1.7' },
      { f: 'arc_shock', m: [1.0, 1.02, 1.06, 0.9], b: { chainArc: { jumps: 3, radiusPx: 76, dmgRatio: 0.48, dazeSec: 0.22 }, chainWetBonus: 1.6 }, t: 'CHAIN SPARK 3 JUMPS - 76PX, WET POP x1.6' },
      { f: 'hazard_wash', m: [1.04, 0.94, 0.98, 0.92], b: { burnDps: 0.7, burnSec: 2.4, popVsSlowed: 1.6, oilSec: 3.0 }, t: 'OIL IGNITE - BURN 0.7 DPS 2.4S, OIL POP x1.6' },
      { f: 'hazard_wash', m: [1.0, 0.98, 1.02, 0.9], b: { chillSlow: 0.58, chillSec: 2.0 }, t: 'POWDER FROST - SLOW 58% 2.0S' },
      { f: 'hazard_wash', m: [1.06, 1.0, 0.96, 0.94], b: { soakedSec: 3.2, clearsHazard: true, splashKb: 135, douseCombo: 1.6 }, t: 'DOUSE WASH - SOAK 3.2S, DOWSES BURN, STEAM x1.6' },
      { f: 'hazard_wash', m: [0.98, 1.04, 1.0, 0.9], b: { tarPatch: { radiusPx: 28, slow: 0.48, durSec: 2.3 }, tarSec: 1.7 }, t: 'OIL SLICK - 28PX SLOW 48%, 2.3S' },
      { f: 'utility_tech', m: [1.0, 0.94, 1.04, 0.9], b: { clearsEnemyShotsRadius: 44 }, t: 'PULSE CLEARER - 44PX ORB SWEEP' },
      { f: 'utility_tech', m: [1.02, 1.0, 1.02, 0.94], b: { pullLootRadius: 86, pullStrength: 130, coinBonus: 1 }, t: 'COIN MAGNET - 86PX PULL, +1 GOLD PER COIN' },
      { f: 'utility_tech', m: [1.06, 0.96, 0.98, 0.92], b: { markMult: 1.3, markSec: 3 }, t: 'DECK MARK - x1.3 DMG FOR 3S' },
      { f: 'utility_tech', m: [1.1, 0.92, 1.0, 0.9], b: { armorShred: 0.45, armorBonus: 1.45 }, t: 'ARMOR BREAKER - +45% VS SHIELDED, SHRED 0.45' },
      { f: 'risk_oddball', m: [1.04, 0.96, 1.02, 0.94], b: { streakStepDmg: 0.15, streakMaxTier: 4, streakResetOnHit: true, fastDrawCritChance: 0.25, fastDrawCritMult: 1.6, fastDrawWindowSec: 0.45 }, t: 'FAST-DRAW STREAK x4 - +15%/KILL, CRIT 25% x1.6' },
      { f: 'risk_oddball', m: [1.08, 0.98, 0.96, 0.92], b: { lowHpThreshold: 0.35, executeMult: 1.9 }, t: 'FINISHER ROUND - x1.9 VS FOES UNDER 35% HP' },
      { f: 'risk_oddball', m: [1.0, 0.92, 1.0, 0.94], b: { refundChance: 0.28, onKillReloadReduceSec: 0.09 }, t: 'AMMO REFUND - 28% FREE SHOT, KILLS VENT 0.09S' },
      { f: 'risk_oddball', m: [0.98, 0.94, 1.06, 0.92], b: { heatPerShot: 0.36, overheatLockSec: 1.3, ventRate: 0.35 }, t: 'OVERHEAT - 3 SHOTS LOCK 1.3S, VENT ON RELOAD' },
      { f: 'risk_oddball', m: [1.06, 0.98, 1.0, 0.9], b: { knockbackMult: 1.9, selfImpulse: 140, blastRing: { radiusPx: 40, dmg: 1.8 } }, t: 'KICK NOVA - KB x1.9, SELF HOP, 40PX RING' }
    ],
    /* EYE OF REACH — precision, charge, penetrating: scoped stillness charge, true rails, weak-spot marks, plate shredders */
    eye_of_reach: [
      { f: 'ricochet', m: [1.1, 0.94, 1.02, 0.86], b: { bounces: 1, bounceDmgMult: 1.3, postBounceSnapRad: 120, trickBankBonus: 0.2 }, t: 'LONG BANK x1 - BOUNCE +30%, SNAP 120, BANK +20%' },
      { f: 'ricochet', m: [1.06, 0.98, 1.0, 0.88], b: { bounces: 2, bounceDmgMult: 1.22, postBounceSnapRad: 105, trickBankBonus: 0.15 }, t: 'RICOCHET LINE x2 - BOUNCE +22%, SNAP 105, BANK +15%' },
      { f: 'ricochet', m: [1.04, 1.0, 0.98, 0.9], b: { bounces: 3, bounceDmgMult: 1.12, postBounceSnapRad: 92, trickBankBonus: 0.1 }, t: 'CAROM SIGHT x3 - BOUNCE +12%, SNAP 92, BANK +10%' },
      { f: 'ricochet', m: [1.12, 0.92, 1.04, 0.84], b: { bounces: 2, bounceDmgMult: 1.4, postBounceSnapRad: 130, trickBankBonus: 0.25 }, t: 'RICOCHET HUNTER x2 - BOUNCE +40%, SNAP 130, BANK +25%' },
      { f: 'pierce', m: [1.08, 1.02, 1.06, 0.82], b: { pierce: 4, pierceFalloff: 0.94 }, t: 'TRUE LINE x4 - 94% DMG ON PASS' },
      { f: 'pierce', m: [1.12, 0.98, 1.02, 0.84], b: { pierce: 3, pierceFalloff: 0.88, armorBonus: 1.65, armorShred: 0.65 }, t: 'ARMOR-SHRED SLUG - PIERCE x3, +65% VS SHIELDED, SHRED 0.65' },
      { f: 'pierce', m: [1.1, 1.04, 1.08, 0.8], b: { railBeam: { widthPx: 6, rangeMult: 1.9, knockbackMult: 1.4 }, pierce: 4, pierceFalloff: 0.92 }, t: 'LONG RAIL 6PX - RANGE x1.9, KB x1.4' },
      { f: 'pierce', m: [1.16, 0.96, 1.04, 0.78], b: { railBeam: { widthPx: 9, rangeMult: 2.3, knockbackMult: 2.0 }, pierce: 4, pierceFalloff: 0.95 }, t: 'HEAVY RAIL 9PX - RANGE x2.3, KB x2.0' },
      { f: 'burst_slug', m: [1.08, 1.06, 1.02, 0.82], b: { slugCollapse: { pellets: 1, dmgMult: 2.0, speedMult: 1.3 }, stillnessSec: 0.45, scopedChargeMult: 1.35 }, t: 'SCOPED CHARGE - STILL 0.45S x1.35, SLUG x2.0' },
      { f: 'burst_slug', m: [1.04, 0.96, 1.04, 0.84], b: { burst: { count: 2, intervalSec: 0.09 }, stillnessSec: 0.4, scopedChargeMult: 1.25 }, t: 'SCOPED DOUBLE - STILL 0.4S x1.25, BURST x2 90MS' },
      { f: 'burst_slug', m: [1.14, 1.0, 1.04, 0.8], b: { slugCollapse: { pellets: 1, dmgMult: 2.5, speedMult: 1.55 }, stillnessSec: 0.55, scopedChargeMult: 1.5 }, t: 'MARKSMAN CHARGE - STILL 0.55S x1.5, SLUG x2.5' },
      { f: 'burst_slug', m: [1.02, 0.94, 1.06, 0.86], b: { burst: { count: 2, intervalSec: 0.14 }, stillnessSec: 0.35, scopedChargeMult: 1.2 }, t: 'STEADY PAIR - STILL 0.35S x1.2, BURST x2 140MS' },
      { f: 'arc_shock', m: [1.04, 0.98, 1.04, 0.86], b: { chainArc: { jumps: 2, radiusPx: 120, dmgRatio: 0.55, dazeSec: 0.35 } }, t: 'LONG CONDUIT 2 JUMPS - 120PX, DAZE 0.35S' },
      { f: 'arc_shock', m: [1.06, 0.96, 1.02, 0.86], b: { chainArc: { jumps: 3, radiusPx: 140, dmgRatio: 0.6, dazeSec: 0.4 } }, t: 'STORM CONDUIT 3 JUMPS - 140PX, DAZE 0.4S' },
      { f: 'arc_shock', m: [1.08, 1.0, 1.06, 0.84], b: { chainArc: { jumps: 3, radiusPx: 160, dmgRatio: 0.66, dazeSec: 0.48 }, chainWetBonus: 2.0 }, t: 'TEMPEST CONDUIT 3 JUMPS - 160PX, WET POP x2.0' },
      { f: 'arc_shock', m: [1.1, 0.94, 1.04, 0.84], b: { chainArc: { jumps: 2, radiusPx: 132, dmgRatio: 0.72, dazeSec: 0.3 }, chainWetBonus: 1.8 }, t: 'ARC LANCE 2 JUMPS - 132PX, WET POP x1.8' },
      { f: 'hazard_wash', m: [1.06, 0.98, 1.0, 0.84], b: { burnDps: 0.85, burnSec: 2.8, popVsSlowed: 1.55, oilSec: 3.2 }, t: 'SCOPE IGNITE - BURN 0.85 DPS 2.8S, OIL POP x1.55' },
      { f: 'hazard_wash', m: [1.04, 1.0, 1.02, 0.84], b: { chillSlow: 0.62, chillSec: 2.2 }, t: 'FROST LENS - SLOW 62% 2.2S' },
      { f: 'hazard_wash', m: [1.06, 0.94, 1.02, 0.86], b: { soakedSec: 3.5, clearsHazard: true, splashKb: 150, douseCombo: 1.45 }, t: 'TIDE DOUSE - SOAK 3.5S, DOWSES BURN, STEAM x1.45' },
      { f: 'hazard_wash', m: [1.02, 1.0, 0.98, 0.84], b: { tarPatch: { radiusPx: 32, slow: 0.55, durSec: 2.6 }, tarSec: 1.8 }, t: 'PITCH LENS - 32PX SLOW 55%, 2.6S' },
      { f: 'utility_tech', m: [1.04, 0.96, 1.02, 0.84], b: { clearsEnemyShotsRadius: 52 }, t: 'LENS PULSE - 52PX ORB SWEEP' },
      { f: 'utility_tech', m: [1.04, 1.0, 1.0, 0.86], b: { pullLootRadius: 96, pullStrength: 150, coinBonus: 1 }, t: 'SCOUT MAGNET - 96PX LOOT PULL, +1 GOLD PER COIN' },
      { f: 'utility_tech', m: [1.1, 0.94, 1.02, 0.82], b: { markMult: 1.35, markSec: 3.5, weakSpotMult: 1.45, weakSpotMinHp: 8 }, t: 'WEAK-SPOT MARK - x1.35 FOR 3.5S, ELITE x1.45' },
      { f: 'utility_tech', m: [1.12, 0.96, 1.0, 0.82], b: { armorShred: 0.55, armorBonus: 1.6 }, t: 'PLATE SHREDDER - +60% VS SHIELDED, SHRED 0.55' },
      { f: 'risk_oddball', m: [1.08, 0.98, 1.04, 0.82], b: { streakStepDmg: 0.12, streakMaxTier: 5, streakResetOnHit: true, streakCritChance: 0.08, streakCritMult: 1.65 }, t: 'STEADY STREAK x5 - +12%/KILL, CRIT 8%/TIER x1.65' },
      { f: 'risk_oddball', m: [1.12, 0.94, 1.0, 0.8], b: { lowHpThreshold: 0.4, executeMult: 2.1 }, t: 'SNIPER FINISHER - x2.1 VS FOES UNDER 40% HP' },
      { f: 'risk_oddball', m: [1.04, 0.96, 1.02, 0.84], b: { refundChance: 0.2, onKillReloadReduceSec: 0.06 }, t: 'SCAVENGED AMMO - 20% FREE SHOT, KILLS VENT 0.06S' },
      { f: 'risk_oddball', m: [1.06, 0.94, 1.04, 0.82], b: { heatPerShot: 0.3, overheatLockSec: 1.5, ventRate: 0.28 }, t: 'LENS OVERHEAT - 4 SHOTS LOCK 1.5S, VENT ON RELOAD' },
      { f: 'risk_oddball', m: [1.1, 0.96, 1.02, 0.82], b: { knockbackMult: 2.2, selfImpulse: 160, blastRing: { radiusPx: 38, dmg: 1.6 } }, t: 'RECOIL KICK - KB x2.2, SELF HOP, 38PX RING' }
    ],
    /* BLUNDERBUSS — close chaos, knockback, area control: cone shaping, wall slams, pellet carpets, shockwaves, kick-novas */
    blunderbuss: [
      { f: 'ricochet', m: [1.06, 0.94, 1.0, 1.08], b: { bounces: 1, bounceDmgMult: 1.25, postBounceSnapRad: 72, trickBankBonus: 0.1 }, t: 'PELLET BANK x1 - BOUNCE +25%, SNAP 72, BANK +10%' },
      { f: 'ricochet', m: [1.04, 0.96, 0.98, 1.06], b: { bounces: 2, bounceDmgMult: 1.15, postBounceSnapRad: 66 }, t: 'SPRAY CAROM x2 - BOUNCE +15%, SNAP 66' },
      { f: 'ricochet', m: [1.08, 0.92, 1.02, 1.04], b: { bounces: 2, bounceDmgMult: 1.3, postBounceSnapRad: 84, trickBankBonus: 0.18 }, t: 'BUCK BANK x2 - BOUNCE +30%, SNAP 84, BANK +18%' },
      { f: 'ricochet', m: [1.0, 0.98, 1.04, 1.1], b: { bounces: 3, bounceDmgMult: 1.08, postBounceSnapRad: 58, trickBankBonus: 0.06 }, t: 'SCATTER CAROM x3 - BOUNCE +8%, SNAP 58, BANK +6%' },
      { f: 'pierce', m: [1.04, 0.98, 0.98, 1.08], b: { pierce: 2, pierceFalloff: 0.82, knockbackMult: 1.25 }, t: 'SHOVE PIERCE x2 - 82% PASS, KB x1.25' },
      { f: 'pierce', m: [1.08, 0.94, 1.0, 1.06], b: { pierce: 3, pierceFalloff: 0.78, knockbackMult: 1.3 }, t: 'BATTERING PIERCE x3 - 78% PASS, KB x1.3' },
      { f: 'pierce', m: [1.1, 0.92, 0.96, 1.04], b: { railBeam: { widthPx: 8, rangeMult: 1.5, knockbackMult: 1.9 }, pierce: 4, pierceFalloff: 0.88 }, t: 'IRON WALL RAIL 8PX - RANGE x1.5, KB x1.9' },
      { f: 'pierce', m: [1.06, 0.96, 1.02, 1.06], b: { pierce: 2, pierceFalloff: 0.86, knockbackMult: 1.45, wallSlamBonus: 1.35 }, t: 'WALL-SLAM PIERCE x2 - 86% PASS, SLAM +35%' },
      { f: 'burst_slug', m: [1.12, 0.94, 1.0, 0.9], b: { slugCollapse: { pellets: 1, dmgMult: 2.35, speedMult: 1.4 }, wallSlamBonus: 1.3 }, t: 'TIGHT SLUG - ONE x2.35 BOLT, WALL SLAM +30%' },
      { f: 'burst_slug', m: [0.94, 1.02, 0.98, 1.14], b: { chokeFan: { pelletsAdd: 3, spreadMult: 1.28 } }, t: 'WIDE FAN +3 PELLETS - SPREAD x1.28' },
      { f: 'burst_slug', m: [1.0, 0.9, 1.02, 1.08], b: { burst: { count: 3, intervalSec: 0.12 }, heatPerShot: 0.34, overheatLockSec: 1.4, ventRate: 0.32 }, t: 'SLAM-FIRE BURST x3 - 120MS, HEAT LOCKS 1.4S' },
      { f: 'burst_slug', m: [1.1, 0.96, 1.04, 0.92], b: { slugCollapse: { pellets: 1, dmgMult: 2.15, speedMult: 1.5 }, wallSlamBonus: 1.45 }, t: 'DECK SLUG - ONE x2.15 BOLT, WALL SLAM +45%' },
      { f: 'arc_shock', m: [1.04, 0.96, 1.02, 1.06], b: { chainArc: { jumps: 2, radiusPx: 58, dmgRatio: 0.42, dazeSec: 0.26 } }, t: 'CLOSE SPARK 2 JUMPS - 58PX, DAZE 0.26S' },
      { f: 'arc_shock', m: [1.06, 0.94, 1.0, 1.06], b: { chainArc: { jumps: 1, radiusPx: 72, dmgRatio: 0.6, dazeSec: 0.4 }, chainWetBonus: 1.8 }, t: 'HEAVY SPARK 1 JUMP - 72PX, WET POP x1.8' },
      { f: 'arc_shock', m: [1.0, 0.98, 1.04, 1.08], b: { chainArc: { jumps: 3, radiusPx: 54, dmgRatio: 0.36, dazeSec: 0.22 }, shockwaveKb: 140, shockwaveRadius: 40 }, t: 'STATIC BLAST 3 JUMPS - 54PX, 40PX SHOVE' },
      { f: 'arc_shock', m: [1.02, 1.0, 1.0, 1.06], b: { chainArc: { jumps: 2, radiusPx: 66, dmgRatio: 0.5, dazeSec: 0.34 } }, t: 'BUCK ARC 2 JUMPS - 66PX, DAZE 0.34S' },
      { f: 'hazard_wash', m: [1.06, 0.94, 1.0, 1.08], b: { burnDps: 0.75, burnSec: 2.6, popVsSlowed: 1.5, pelletPatch: { kind: 'ember', radiusPx: 22, durSec: 1.8, dps: 0.5, slow: 1 } }, t: 'EMBER CARPET - BURN 0.75 DPS 2.6S, 22PX EMBER PATCH' },
      { f: 'hazard_wash', m: [1.04, 0.98, 0.98, 1.06], b: { chillSlow: 0.6, chillSec: 2.0, pelletPatch: { kind: 'frost', radiusPx: 24, durSec: 2.0, slow: 0.6 } }, t: 'FROST CARPET - SLOW 60% 2.0S, 24PX FROST PATCH' },
      { f: 'hazard_wash', m: [1.0, 1.02, 1.02, 1.08], b: { tarPatch: { radiusPx: 30, slow: 0.52, durSec: 2.4 }, tarSec: 1.7, pelletPatch: { kind: 'tar', radiusPx: 20, durSec: 1.6, slow: 0.5 } }, t: 'TAR CARPET - 30PX TAR SLOW 52%, 20PX PATCH' },
      { f: 'hazard_wash', m: [1.08, 0.92, 1.0, 1.1], b: { soakedSec: 3.4, clearsHazard: true, splashKb: 170, douseCombo: 1.5, shockwaveKb: 120, shockwaveRadius: 44 }, t: 'WASH SHOCKWAVE - SOAK 3.4S, DOWSE x1.5, 44PX SHOVE' },
      { f: 'utility_tech', m: [1.04, 0.96, 1.0, 1.06], b: { clearsEnemyShotsRadius: 48, shockwaveKb: 150, shockwaveRadius: 46, shockwaveStun: 0.35 }, t: 'SHOCKWAVE CLEAR - 48PX ORB SWEEP, 46PX STUN SHOVE' },
      { f: 'utility_tech', m: [1.02, 1.0, 1.0, 1.06], b: { pullLootRadius: 92, pullStrength: 140, coinBonus: 1 }, t: 'SCRAP MAGNET - 92PX PULL, +1 GOLD PER COIN' },
      { f: 'utility_tech', m: [1.06, 0.94, 0.98, 1.04], b: { markMult: 1.3, markSec: 3, weakSpotMult: 1.2, weakSpotMinHp: 8 }, t: 'BUCK MARK - x1.3 FOR 3S, ELITE x1.2' },
      { f: 'utility_tech', m: [1.1, 0.92, 1.0, 1.04], b: { armorShred: 0.5, armorBonus: 1.55 }, t: 'HULL BREAKER - +55% VS SHIELDED, SHRED 0.5' },
      { f: 'risk_oddball', m: [1.04, 0.94, 1.0, 1.06], b: { streakStepDmg: 0.14, streakMaxTier: 3, streakResetOnHit: true, fastDrawCritChance: 0.18, fastDrawCritMult: 1.5, fastDrawWindowSec: 0.5 }, t: 'PUMP STREAK x3 - +14%/KILL, CRIT 18% x1.5' },
      { f: 'risk_oddball', m: [1.08, 0.96, 0.98, 1.04], b: { lowHpThreshold: 0.35, executeMult: 2.0, knockbackMult: 1.4 }, t: 'CLOSE FINISHER - x2.0 UNDER 35% HP, KB x1.4' },
      { f: 'risk_oddball', m: [1.0, 0.9, 1.0, 1.08], b: { refundChance: 0.3, onKillReloadReduceSec: 0.1 }, t: 'SCROUNGE REFUND - 30% FREE SHOT, KILLS VENT 0.1S' },
      { f: 'risk_oddball', m: [0.98, 0.94, 1.04, 1.06], b: { heatPerShot: 0.28, overheatLockSec: 1.2, ventRate: 0.4 }, t: 'BARREL OVERHEAT - 4 SHOTS LOCK 1.2S, FAST VENT' },
      { f: 'risk_oddball', m: [1.06, 0.96, 1.06, 1.06], b: { knockbackMult: 2.0, selfImpulse: 175, blastRing: { radiusPx: 46, dmg: 2.1 }, shockwaveKb: 130, shockwaveRadius: 42 }, t: 'KICK NOVA - KB x2.0, SELF HOP, 46PX RING, 42PX SHOVE' }
    ]
  };
  function findEffect(i, bi) {
    var base = BASES[bi], list = FIND_SPECS[base], s = list && list[i];
    if (!s) return { family: 'baseline', mods: M(1, 1, 1, 1), behavior: {}, mechanic: 'BALANCED BORE' };
    return { family: s.f, mods: M(s.m[0], s.m[1], s.m[2], s.m[3]), behavior: s.b, mechanic: s.t };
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
        family: 'baseline', mods: SHOP_MODS[si], behavior: SHOP_BEHAVIOR[si], mechanic: SHOP_MECH[si] + ' - ' + info.noun,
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
    if (b.slugCollapse) return 'SLUG x' + b.slugCollapse.dmgMult + ' ONE BOLT';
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
