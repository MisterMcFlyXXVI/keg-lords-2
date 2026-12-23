/* Keg Lords — Sword Variant catalog (js/swordvariants.js).
   Data-driven co-primary melee catalog mirroring GunVariants:
     3 base sword classes (cutlass, saber, boarding cleaver) x 15 variants = 45 total.
     Each base has 3 shop baseline variants (balanced / fast-riposte / guard-break reach,
     sold at the K-11 Hideout Armory rack and outpost Weaponsmiths) and 12 finds
     (chests, shrines, vaults, fort raids, commendations) split into concrete families:
       cleave_arc x2, lunge_pierce x2, parry_shock x2, prime_detonate x2,
       knockback_keg x2, streak_finisher x2.
   Every variant carries explicit `family`, `mods` (dmgMult / speedMult / reachMult / parryMult)
   and `behavior` (mechanic parameters) plus a 1-line `mechanic` summary and a family silhouette
   stamp. Sprites stay in an 18x10 nearest-neighbor pixel grid with 1px ink outline (#14100d).
   Unknown / legacy ids fall back to the base cutlass. */
(function () {
  'use strict';
  var INK = '#14100d';
  var BASES = ['cutlass', 'saber', 'cleaver'];
  var BASE = {
    cutlass: { id: 'cutlass', name: 'CUTLASS', num: 1, noun: 'CUTLASS', role: 'BALANCED DECK BLADE' },
    saber: { id: 'saber', name: 'SABER', num: 2, noun: 'SABER', role: 'FAST RIPOSTE BLADE' },
    cleaver: { id: 'cleaver', name: 'BOARDING CLEAVER', num: 3, noun: 'CLEAVER', role: 'HEAVY GUARD-BREAK BLADE' }
  };
  var ALIAS = {
    cut: 'cutlass', cutlass: 'cutlass', blade: 'cutlass', sword: 'cutlass',
    sabre: 'saber', saber: 'saber', rapier: 'saber',
    cleave: 'cleaver', cleaver: 'cleaver', broadsword: 'cleaver'
  };
  /* 7 families with short UI tags and stamp labels */
  var FAMILY = {
    baseline: { key: 'baseline', tag: 'BASELINE', stamp: 'clean edge' },
    cleave_arc: { key: 'cleave_arc', tag: 'CLEAVE/ARC', stamp: 'wide guard' },
    lunge_pierce: { key: 'lunge_pierce', tag: 'LUNGE/PIERCE', stamp: 'pointed tip' },
    parry_shock: { key: 'parry_shock', tag: 'PARRY/SHOCK', stamp: 'bell guard' },
    prime_detonate: { key: 'prime_detonate', tag: 'PRIME/DETONATE', stamp: 'ember fuller' },
    knockback_keg: { key: 'knockback_keg', tag: 'KNOCK/KEG', stamp: 'weighted pommel' },
    streak_finisher: { key: 'streak_finisher', tag: 'STREAK/FINISH', stamp: 'notched spine' }
  };
  var FAMILY_KEYS = ['baseline', 'cleave_arc', 'lunge_pierce', 'parry_shock', 'prime_detonate', 'knockback_keg', 'streak_finisher'];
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
  var PREFIX = { cutlass: 'cut', saber: 'sab', cleaver: 'clv' };
  /* 3 shop-purchasable baseline variants per base sword: [id, name, short badge, price, palette, pattern, blurb] */
  var SHOP = {
    cutlass: [
      ['deckhands_iron_cutlass', "DECKHAND'S IRON CUTLASS", 'DECK IRON', 420, 'iron', 0, 'A ROUGH IRON DECKHAND BLADE - TRUE EDGE, HONEST WEIGHT.'],
      ['bosuns_riposte', "BOSUN'S RIPOSTE", 'RIPOSTE', 700, 'oak', 1, 'BALANCED AT THE HILT FOR A QUICK ANSWER TO A MISSED SHOT.'],
      ['masters_guardbreaker', "MASTER'S GUARD-BREAK", 'GUARD BRK', 1300, 'admiral', 2, 'A REACHING BLADE GROUND TO PRISE OPEN ARMOURED GUARDS.']
    ],
    saber: [
      ['quartermasters_saber', "QUARTERMASTER'S SABER", 'QTR SABER', 560, 'brass', 0, 'A LIGHT DUELING SABER KEPT FOR THE QUARTERDECK.'],
      ['duelists_riposte', "DUELIST'S RIPOSTE", 'RIPOSTE', 860, 'oak', 1, 'A WHIP-FAST BLADE BUILT AROUND THE PARRY WINDOW.'],
      ['admirals_guardbreaker', "ADMIRAL'S GUARD-BREAK", 'GUARD BRK', 1500, 'admiral', 2, 'THE ADMIRALTY DUELING SABER - LONG REACH, HARD GUARD.'],
    ],
    cleaver: [
      ['boarding_cleaver', 'BOARDING CLEAVER', 'BOARDING', 520, 'iron', 0, 'A SHORT HEAVY CLEAVER FOR DECK-TO-DECK BOARDING.'],
      ['breachers_riposte', "BREACHER'S RIPOSTE", 'RIPOSTE', 800, 'seadog', 1, 'A CLEAVER REBALANCED FOR A GUARD ANSWER AND A FAST SECOND CUT.'],
      ['admirals_breach_cleaver', "ADMIRAL'S BREACH CLEAVER", 'BREACH', 1480, 'admiral', 2, 'THE ADMIRALTY BREACH CLEAVER - WIDE ARC, CRUSHING GUARD-BREAK.']
    ]
  };
  /* 12 find spellings per base; ids are <prefix>_<slug>. Slot order sets the family quota. */
  var FIND_WORDS = ['BARNACLED', 'BRASS-HILTED', 'CORAL-EDGED', 'EMBERFORGED', 'FROST-RIMMED', 'GILDED', 'GROG-STAINED', 'IRONWOOD', 'KRAKEN-FANG', 'LANTERN-GLINT', 'OAKSWORN', 'WRECK-TAKEN'];
  /* base sword silhouettes facing right, 18x10: [colour index, x, y, w, h]
     0 ink, 1/2/3 ramp (dark / body / highlight), 4/5/6 leather grip, 7/8 brass guard, 9 unused, 10 iron, 11 steel highlight */
  var ICON = {
    cutlass: [
      [0, 0, 3, 2, 4], [7, 1, 3, 1, 3], [8, 1, 4, 1, 1],
      [0, 2, 4, 5, 3], [5, 3, 4, 3, 2], [6, 3, 4, 3, 1],
      [0, 6, 1, 3, 8], [7, 6, 2, 2, 6], [8, 6, 2, 1, 1],
      [0, 8, 2, 10, 6], [1, 8, 3, 10, 4], [2, 8, 4, 10, 2], [3, 8, 4, 10, 1],
      [0, 15, 2, 3, 5], [2, 15, 3, 3, 3], [3, 15, 3, 3, 1]
    ],
    saber: [
      [0, 0, 4, 2, 4], [7, 1, 4, 1, 2], [8, 1, 4, 1, 1],
      [0, 2, 5, 4, 3], [5, 3, 5, 2, 2], [6, 3, 5, 2, 1],
      [0, 6, 2, 2, 7], [7, 6, 3, 2, 5], [8, 6, 2, 2, 1], [7, 5, 7, 4, 2],
      [0, 8, 3, 11, 4], [1, 8, 4, 10, 2], [2, 8, 5, 8, 1], [3, 8, 4, 10, 1],
      [0, 16, 3, 2, 4], [3, 16, 4, 2, 1]
    ],
    cleaver: [
      [0, 0, 3, 2, 4], [7, 1, 3, 1, 3], [8, 1, 4, 1, 1],
      [0, 2, 4, 5, 3], [5, 3, 4, 3, 2], [6, 3, 4, 3, 1],
      [0, 6, 0, 3, 10], [7, 6, 1, 2, 9], [8, 6, 2, 2, 1],
      [0, 9, 1, 9, 8], [1, 9, 2, 9, 6], [2, 9, 3, 9, 4], [3, 9, 2, 9, 1],
      [10, 10, 5, 6, 2], [11, 15, 2, 2, 5], [7, 10, 4, 1, 1], [7, 10, 7, 1, 1]
    ]
  };
  /* accent pixel patterns (4 per base) in the same 18x10 icon grid: [x, y, w, h] */
  var ACCENT = {
    cutlass: [
      [[10, 3, 4, 1], [14, 5, 1, 1]],
      [[11, 4, 2, 1], [15, 4, 1, 1]],
      [[9, 4, 1, 2], [16, 3, 2, 1]],
      [[10, 3, 1, 1], [12, 5, 3, 1]]
    ],
    saber: [
      [[11, 4, 3, 1], [15, 4, 1, 1]],
      [[9, 4, 2, 1], [13, 4, 2, 1]],
      [[12, 4, 1, 1], [16, 4, 1, 1]],
      [[10, 4, 1, 1], [14, 4, 2, 1]]
    ],
    cleaver: [
      [[11, 3, 3, 1], [13, 6, 1, 1]],
      [[10, 2, 2, 2], [14, 4, 3, 1]],
      [[12, 5, 2, 1], [15, 3, 1, 2]],
      [[10, 5, 2, 1], [13, 2, 2, 1]]
    ]
  };
  /* Family silhouette stamps in the 18x10 grid: [x, y, w, h]. Each stamp gets a 1px ink backing. */
  var STAMP = {
    baseline: [[15, 6, 2, 1], [16, 7, 1, 2]],
    cleave_arc: [[15, 1, 1, 2], [15, 7, 1, 2], [16, 4, 1, 1]],
    lunge_pierce: [[16, 4, 1, 2], [15, 3, 1, 1], [15, 6, 1, 1]],
    parry_shock: [[14, 0, 1, 1], [16, 0, 1, 1], [15, 1, 1, 1], [15, 8, 1, 1]],
    prime_detonate: [[15, 1, 1, 1], [14, 3, 1, 1], [16, 3, 1, 1], [15, 5, 1, 1], [14, 7, 1, 1]],
    knockback_keg: [[15, 1, 2, 1], [16, 7, 1, 2]],
    streak_finisher: [[15, 2, 2, 1], [15, 4, 2, 1], [15, 6, 2, 1]]
  };
  var STAMP_DX = { cutlass: 0, saber: 0, cleaver: 0 };

  /* Every find is hand-authored per base sword: no shared ladder.
     m = [dmgMult, speedMult, reachMult, parryMult], b = behavior, t = 1-line mechanic. */
  function R2(n) { return +(+n).toFixed(2); }
  function M(dm, sm, rm, pm) { return { dmgMult: R2(dm), speedMult: R2(sm), reachMult: R2(rm), parryMult: R2(pm) }; }
  var FIND_SPECS = {
    /* CUTLASS — balanced all-rounder: wide cleaves, deck lunges, ringing parries, primed cuts, shoves and finishers */
    cutlass: [
      { f: 'cleave_arc', m: [1.04, 1.0, 1.0, 1.0], b: { cleaveTargets: 2, cleaveFalloff: 0.8, cleaveArc: 0.18 }, t: 'WIDE CLEAVE x2 - ARC 0.18, 80% ON SPLASH' },
      { f: 'cleave_arc', m: [1.0, 1.04, 1.02, 1.0], b: { cleaveTargets: 3, cleaveFalloff: 0.72, cleaveArc: 0.06 }, t: 'TIDAL SWEEP x3 - ARC 0.06, 72% ON SPLASH' },
      { f: 'lunge_pierce', m: [1.06, 0.98, 1.06, 1.0], b: { lungeDist: 30, lungePierce: 1 }, t: 'DECK LUNGE 30PX - PIERCE 1 ON FINISHER' },
      { f: 'lunge_pierce', m: [1.02, 0.96, 1.1, 1.0], b: { lungeDist: 40, lungePierce: 2 }, t: 'SALT RUSH 40PX - PIERCE 2 ON FINISHER' },
      { f: 'parry_shock', m: [1.0, 1.0, 1.0, 1.2], b: { parryShock: { radiusPx: 40, dmg: 1.2, dazeSec: 0.35 }, parryWindowSec: 0.26 }, t: 'RINGING PARRY - 40PX SHOCK, DAZE 0.35S' },
      { f: 'parry_shock', m: [1.0, 1.02, 1.0, 1.25], b: { parryShock: { radiusPx: 52, dmg: 1.6, dazeSec: 0.45 }, parryWindowSec: 0.28 }, t: 'BRASS BELL PARRY - 52PX SHOCK, DAZE 0.45S' },
      { f: 'prime_detonate', m: [1.04, 1.0, 1.0, 1.0], b: { primeMult: 1.7, primeRadius: 36 }, t: 'PRIME CUT x1.7 - 36PX DETONATION' },
      { f: 'prime_detonate', m: [1.06, 1.02, 1.0, 0.95], b: { primeMult: 2.0, primeRadius: 44, primeBurnSec: 2.0 }, t: 'KINDLED EDGE x2.0 - 44PX DETONATION' },
      { f: 'knockback_keg', m: [1.04, 1.0, 1.0, 1.0], b: { kbMult: 1.6, propMult: 1.5 }, t: 'SHOVE CUT - KNOCK x1.6, KEG TAP x1.5' },
      { f: 'knockback_keg', m: [1.08, 1.04, 0.98, 1.0], b: { kbMult: 1.9, propMult: 2.0 }, t: 'BREAKER SHOVE - KNOCK x1.9, KEG TAP x2.0' },
      { f: 'streak_finisher', m: [1.04, 1.0, 1.0, 1.0], b: { finisherMult: 1.35, comboWindowSec: 0.72 }, t: 'THIRD-CUT SPIRAL x1.35 - COMBO 0.72S' },
      { f: 'streak_finisher', m: [1.08, 1.0, 1.0, 1.0], b: { finisherMult: 1.6, comboWindowSec: 0.8, riposteMult: 2.0 }, t: "CAPTAIN'S FINISH x1.6 - RIPOSTE x2.0" }
    ],
    /* SABER — fast duelist: tight arcs, long lunges, generous parry windows, prime flicks, streak finishers */
    saber: [
      { f: 'cleave_arc', m: [1.0, 0.94, 1.02, 1.1], b: { cleaveTargets: 2, cleaveFalloff: 0.82, cleaveArc: 0.28 }, t: 'DUEL ARC x2 - 82% SPLASH, ARC 0.28' },
      { f: 'cleave_arc', m: [1.02, 0.92, 1.0, 1.1], b: { cleaveTargets: 2, cleaveFalloff: 0.74, cleaveArc: 0.2, finisherMult: 1.2 }, t: 'SLASH WEAVE x2 - 74% SPLASH, FINISHER x1.2' },
      { f: 'lunge_pierce', m: [1.02, 0.9, 1.04, 1.12], b: { lungeDist: 34, lungePierce: 1 }, t: 'PISTON LUNGE 34PX - PIERCE 1' },
      { f: 'lunge_pierce', m: [1.06, 0.92, 1.08, 1.15], b: { lungeDist: 46, lungePierce: 2, riposteMult: 2.1 }, t: 'SKEWER LUNGE 46PX - PIERCE 2, RIPOSTE x2.1' },
      { f: 'parry_shock', m: [1.0, 0.94, 1.0, 1.3], b: { parryShock: { radiusPx: 36, dmg: 1.4, dazeSec: 0.4 }, parryWindowSec: 0.32, riposteWindowSec: 1.2 }, t: 'NEEDLE PARRY - 36PX SHOCK, WINDOW 1.2S' },
      { f: 'parry_shock', m: [1.04, 0.96, 1.0, 1.35], b: { parryShock: { radiusPx: 44, dmg: 1.8, dazeSec: 0.5 }, parryWindowSec: 0.34 }, t: 'SINGING PARRY - 44PX SHOCK, DAZE 0.5S' },
      { f: 'prime_detonate', m: [1.0, 0.92, 1.0, 1.1], b: { primeMult: 1.6, primeRadius: 32, riposteWindowSec: 1.1 }, t: 'FLICK PRIME x1.6 - 32PX BURST' },
      { f: 'prime_detonate', m: [1.04, 0.94, 1.0, 1.05], b: { primeMult: 1.9, primeRadius: 40, primeBurnSec: 1.8 }, t: 'SCALDING FLICK x1.9 - 40PX BURST' },
      { f: 'knockback_keg', m: [1.0, 0.9, 1.02, 1.05], b: { kbMult: 1.45, propMult: 1.3 }, t: 'FENCING SHOVE - KNOCK x1.45, KEG TAP x1.3' },
      { f: 'knockback_keg', m: [1.04, 0.94, 1.0, 1.05], b: { kbMult: 1.75, propMult: 1.7, riposteMult: 1.9 }, t: 'TEMPEST SHOVE - KNOCK x1.75, KEG TAP x1.7' },
      { f: 'streak_finisher', m: [1.02, 0.9, 1.0, 1.1], b: { finisherMult: 1.4, comboWindowSec: 0.62 }, t: 'TRIPLE THRUST x1.4 - COMBO 0.62S' },
      { f: 'streak_finisher', m: [1.06, 0.9, 1.0, 1.12], b: { finisherMult: 1.65, comboWindowSec: 0.7, parryWindowSec: 0.3 }, t: 'QUICKSILVER FINISH x1.65 - COMBO 0.7S' }
    ],
    /* CLEAVER — heavy bruiser: huge arcs, ram lunges, quake parries, furnace primes, keg taps, gallows finishers */
    cleaver: [
      { f: 'cleave_arc', m: [1.06, 1.04, 1.0, 0.95], b: { cleaveTargets: 3, cleaveFalloff: 0.8, cleaveArc: 0.02 }, t: 'HULL CLEAVE x3 - ARC 0.02, 80% SPLASH' },
      { f: 'cleave_arc', m: [1.1, 1.08, 0.98, 0.9], b: { cleaveTargets: 4, cleaveFalloff: 0.7, cleaveArc: -0.05 }, t: 'KEELHAUL SWEEP x4 - ARC -0.05, 70% SPLASH' },
      { f: 'lunge_pierce', m: [1.08, 1.02, 1.02, 0.95], b: { lungeDist: 26, lungePierce: 2, guardBreak: 1.4 }, t: 'RAM LUNGE 26PX - PIERCE 2, GUARD x1.4' },
      { f: 'lunge_pierce', m: [1.12, 1.06, 1.04, 0.9], b: { lungeDist: 36, lungePierce: 3, guardBreak: 1.5 }, t: 'BATTERING RAM 36PX - PIERCE 3, GUARD x1.5' },
      { f: 'parry_shock', m: [1.06, 1.04, 1.0, 1.15], b: { parryShock: { radiusPx: 48, dmg: 1.8, dazeSec: 0.45 }, parryWindowSec: 0.2, guardBreak: 1.4 }, t: 'ANVIL PARRY - 48PX SHOCK, GUARD x1.4' },
      { f: 'parry_shock', m: [1.1, 1.06, 1.0, 1.2], b: { parryShock: { radiusPx: 58, dmg: 2.2, dazeSec: 0.55 }, parryWindowSec: 0.22, guardBreak: 1.5 }, t: 'QUAKE PARRY - 58PX SHOCK, DAZE 0.55S' },
      { f: 'prime_detonate', m: [1.08, 1.04, 1.0, 0.95], b: { primeMult: 1.8, primeRadius: 40, guardBreak: 1.35 }, t: 'MOLTEN EDGE x1.8 - 40PX BURST, GUARD x1.35' },
      { f: 'prime_detonate', m: [1.12, 1.08, 1.0, 0.9], b: { primeMult: 2.2, primeRadius: 50, primeBurnSec: 2.2, guardBreak: 1.4 }, t: 'FURNACE EDGE x2.2 - 50PX BURST, GUARD x1.4' },
      { f: 'knockback_keg', m: [1.08, 1.0, 1.0, 0.95], b: { kbMult: 1.8, propMult: 2.0 }, t: 'DECK SWEEPER - KNOCK x1.8, KEG TAP x2.0' },
      { f: 'knockback_keg', m: [1.12, 1.06, 0.98, 0.9], b: { kbMult: 2.1, propMult: 2.4 }, t: 'KEGBREAKER - KNOCK x2.1, KEG TAP x2.4' },
      { f: 'streak_finisher', m: [1.08, 1.02, 1.0, 0.95], b: { finisherMult: 1.5, comboWindowSec: 0.78, guardBreak: 1.4 }, t: 'CLEAVER FINISH x1.5 - COMBO 0.78S, GUARD x1.4' },
      { f: 'streak_finisher', m: [1.12, 1.06, 1.0, 0.9], b: { finisherMult: 1.8, comboWindowSec: 0.86, guardBreak: 1.6 }, t: 'GALLOWS FINISH x1.8 - COMBO 0.86S, GUARD x1.6' }
    ]
  };
  function findEffect(i, bi) {
    var base = BASES[bi], list = FIND_SPECS[base], s = list && list[i];
    if (!s) return { family: 'baseline', mods: M(1, 1, 1, 1), behavior: {}, mechanic: 'BALANCED BLADE' };
    return { family: s.f, mods: M(s.m[0], s.m[1], s.m[2], s.m[3]), behavior: s.b, mechanic: s.t };
  }

  var VARIANTS = [];
  var BY_ID = {};
  var BY_BASE = { cutlass: [], saber: [], cleaver: [] };
  var SHOP_BY_BASE = { cutlass: [], saber: [], cleaver: [] };
  var FINDS = [];
  var SHOP_MODS = [
    { dmgMult: 1.0, speedMult: 1.0, reachMult: 1.0, parryMult: 1.0 },
    { dmgMult: 1.0, speedMult: 0.82, reachMult: 1.0, parryMult: 1.25 },
    { dmgMult: 1.0, speedMult: 1.08, reachMult: 1.18, parryMult: 1.0 }
  ];
  var SHOP_BEHAVIOR = [{ baseline: 'A', balanced: true }, { baseline: 'B', fastRiposte: true }, { baseline: 'C', guardReach: true, guardBreak: 1.35 }];
  var SHOP_MECH = ['BASELINE A - BALANCED REFERENCE', 'BASELINE B - FAST RIPOSTE x0.82, PARRY x1.25', 'BASELINE C - GUARD-BREAK REACH x1.18, GUARD x1.35'];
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
      var pal = PAL[(bi * 4 + i * 5) % PAL.length];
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
    var id = String(v === undefined || v === null ? '' : v).toLowerCase().trim().replace(/^sword_/, '');
    if (BY_ID[id]) return { id: BY_ID[id].id, base: BY_ID[id].base, variant: BY_ID[id], fallback: false };
    if (ALIAS[id]) return { id: ALIAS[id], base: ALIAS[id], variant: null, fallback: false };
    return { id: 'cutlass', base: 'cutlass', variant: null, fallback: true };
  }
  function get(id) { return BY_ID[String(id || '').toLowerCase().trim().replace(/^sword_/, '')] || null; }
  function baseOf(id) { return resolve(id).base; }
  function norm(id) { var r = resolve(id); return r.variant ? r.variant.id : r.base; }
  function rng() { return Math.random(); }
  function familyOf(v) { var x = (v && v.family) || 'baseline'; return FAMILY[x] || FAMILY.baseline; }
  function summary(v) { return v ? (v.mechanic || '') : ''; }
  /* compact 1-line mechanic for HUD / rows / preview (short enough for the 194px HUD strip) */
  function hudSummary(v) {
    if (!v) return 'BASE BLADE';
    var b = v.behavior || {}, f = v.family || 'baseline';
    if (f === 'baseline') return b.baseline === 'B' ? 'FAST RIPOSTE SPD 0.82' : b.baseline === 'C' ? 'GUARD-BREAK REACH 1.18' : 'BALANCED BLADE';
    if (b.cleaveTargets) return 'CLEAVE x' + b.cleaveTargets + ' ARC ' + b.cleaveArc;
    if (b.lungeDist) return 'LUNGE ' + b.lungeDist + 'PX PIERCE ' + (b.lungePierce || 1);
    if (b.parryShock) return 'PARRY SHOCK ' + b.parryShock.radiusPx + 'PX';
    if (b.primeMult) return 'PRIME x' + b.primeMult + ' ' + (b.primeRadius || 36) + 'PX';
    if (b.kbMult) return 'KNOCK x' + b.kbMult + ' KEG x' + (b.propMult || 1);
    if (b.finisherMult) return 'FINISHER x' + b.finisherMult;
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
    var list = ICON[base] || ICON.cutlass, i, q, rx;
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
      base: r.base, variant: v ? v.id : '', rects: (ICON[r.base] || ICON.cutlass).slice(),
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
    if (!Array.isArray(s.ownedSwordVariants)) s.ownedSwordVariants = [];
    return s.ownedSwordVariants;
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
    var s = state(), seq = (s && s.swordFindSeq) | 0;
    var idx = (hash(source || 'find') + seq * 41 + owned().length * 13) % pool.length;
    return pool[idx];
  }
  function noteFind() { var s = state(); if (s) s.swordFindSeq = ((s.swordFindSeq | 0) + 1); save(); }
  function grantFind(source, seed) {
    var pool = FINDS.filter(function (v) { return !isOwned(v.id); });
    if (!pool.length) return null;
    var idx = (hash(source || 'find') + (seed | 0) + owned().length * 17) % pool.length;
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
    s.town.eq.sword = target; save();
    try { if (window.Dungeon && Dungeon.setSword) Dungeon.setSword(target, true); } catch (e) { }
    return { ok: true, msg: (r.variant ? r.variant.name : BASE[r.base].name) + ' EQUIPPED', sword: target, base: r.base };
  }
  window.SWORD_VARIANTS = VARIANTS;
  window.SwordVariants = {
    BASES: BASES.slice(), BASE: BASE, VARIANTS: VARIANTS, BY_ID: BY_ID, BY_BASE: BY_BASE, SHOP_BY_BASE: SHOP_BY_BASE, FINDS: FINDS,
    FAMILY: FAMILY, FAMILY_KEYS: FAMILY_KEYS.slice(), STAMP: STAMP,
    get: get, resolve: resolve, baseOf: baseOf, norm: norm, byBase: function (b) { return (BY_BASE[b] || []).slice(); },
    shopStock: function (b) { return (SHOP_BY_BASE[b] || []).slice(); }, draw: draw, iconRects: iconRects, stampRects: stampRects,
    familyOf: familyOf, familyTag: function (v) { return familyOf(v).tag; }, summary: summary, mech: summary, hudSummary: hudSummary,
    owned: owned, isOwned: isOwned, addOwned: addOwned, pickFind: pickFind, grantFind: grantFind, noteFind: noteFind,
    context: context, canRecall: canRecall, tryRecall: tryRecall, rnd: rng
  };
})();
