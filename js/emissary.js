/* Keg Lords — Emissary flags, grades and their pennants.
   A captain raises one faction's flag at an Emissary Table, works only that faction's jobs,
   climbs Grade I..V for a rising payout, and lowers the flag for a retirement bonus.
   window.Emissary: raise/lower/sink/addGrade/mult/lockedTo/allows/hunterRisk/drawPennant/drawBadge.
   Self-contained apart from Extras/Crew/Game; no other file is touched. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var OUT = '#141824';
  var XP_PER_GRADE = 400;
  var BASE_MULT = [1, 1.33, 1.67, 2, 2.5];
  var REAPER_MULT = [1.5, 1.75, 2, 2.25, 2.5];
  var RETIRE = [0, 0, 500, 1500, 3000, 5000];      /* by grade: I pays nothing */
  var HUNTER = [0, 0, 0.15, 0.25, 0.40, 0.55];     /* by grade: I never hunts */

  var FACTIONS = {
    hoarders: {
      id: 'hoarders', name: 'GOLD HOARDERS', short: 'HOARDERS', xp: 'hoarders', unlock: null, order: 0,
      field: '#c9a227', deep: '#8a5f18', emblem: '#fff3b0', trim: '#f9c74f',
      work: 'X-MAPS, RIDDLES AND VAULTS', perk: 'GRADE V REVEALS A HIGH-VALUE VAULT ON THE CHART'
    },
    souls: {
      id: 'souls', name: 'ORDER OF SOULS', short: 'SOULS', xp: 'souls', unlock: null, order: 1,
      field: '#3a2154', deep: '#1e1030', emblem: '#e8e0cc', trim: '#9a6ae0',
      work: 'SKELETON CAPTAIN BOUNTIES', perk: 'GRADE V REVEALS A BOSS LAIR ON THE CHART'
    },
    merchant: {
      id: 'merchant', name: 'MERCHANT ALLIANCE', short: 'MERCHANT', xp: 'merchant', unlock: null, order: 2,
      field: '#1b3a5c', deep: '#0e2138', emblem: '#eafaff', trim: '#5aa8d8',
      work: 'FRAGILE AND LIVE CARGO RUNS', perk: 'GRADE V REVEALS A RICH CARGO PORT ON THE CHART'
    },
    anglers: {
      id: 'anglers', name: "HUNTER'S CALL", short: 'HUNTER', xp: 'anglers', unlock: null, order: 3,
      field: '#1f6a48', deep: '#0e3a26', emblem: '#b8f5d0', trim: '#38b06a',
      work: 'TROPHY FISHING CONTRACTS', perk: 'GRADE V REVEALS A TROPHY SHOAL ON THE CHART'
    },
    reaper: {
      id: 'reaper', name: "REAPER'S BONES", short: 'REAPER', xp: 'souls', unlock: 'bosun', order: 4,
      field: '#7a0d12', deep: '#3a0407', emblem: '#f4ecd8', trim: '#c2351a',
      work: 'FORT RAIDS, BOSS HUNTS AND SINKINGS', perk: 'GRADE V REVEALS EVERY EMISSARY SHIP ON THE CHART'
    }
  };
  var IDS = ['hoarders', 'souls', 'merchant', 'anglers', 'reaper'];

  /* --------------------------------------------------------------- state */
  function S() {
    var s = (window.Extras && window.Extras.S) ? window.Extras.S() : (window.__KLFALLBACK || (window.__KLFALLBACK = {}));
    if (!s.emissary) s.emissary = { faction: null, grade: 1, meter: 0, raisedAt: 0, lowered: 0, heat: 0 };
    var e = s.emissary;
    if (!e.faction) { e.faction = null; if (!e.grade) e.grade = 1; if (!e.meter) e.meter = 0; }
    if (e.heat === undefined) e.heat = 0;
    return e;
  }
  function save() { try { if (window.Extras && window.Extras.save) window.Extras.save(); } catch (err) { } }
  function toast(msg, col) {
    try { if (window.Game && window.Game.toast) { window.Game.toast(msg, col || 'gold'); return; } } catch (e) { }
    try { if (window.Extras && window.Extras.util && window.Extras.util.toast) window.Extras.util.toast(msg, col || 'gold'); } catch (e2) { }
  }
  function sfx(name) {
    try { if (window.Chiptune && window.Chiptune.sfx) window.Chiptune.sfx(name); } catch (e) { }
  }
  function logLine(t) { try { if (window.Crew && window.Crew.logLine) window.Crew.logLine(t); } catch (e) { } }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rep() {
    try { return (window.Game && window.Game.g && window.Game.g.rep) | 0; } catch (e) { return 0; }
  }
  function rankIdx() {
    if (window.UI && UI.rankIdx) { try { return UI.rankIdx(rep()); } catch (e) { } }
    if (window.Extras && window.Extras.legendUnlocked && window.Extras.legendUnlocked()) return 5;
    var x = rep();
    return x >= 1400 ? 4 : x >= 700 ? 3 : x >= 320 ? 2 : x >= 120 ? 1 : 0;
  }
  /* Faction tier rises with rank: II at Master Mariner, III at Pirate Lord, Legend at Pirate Legend.
     Each tier pays a real bonus on emissary turn-ins and retirement without moving the grade ladder. */
  var TIER_MUL = [1, 1, 1.10, 1.20, 1.25];
  var TIER_NAME = ['I', 'I', 'II', 'III', 'LEGEND'];
  var TIER_NEED = ['SWAB', 'SWAB', 'MASTER MARINER', 'PIRATE LORD', 'PIRATE LEGEND'];
  var TIER_REQ = ['', '', 'MASTER MARINER 700 XP', 'PIRATE LORD 1,400 XP', 'PIRATE LEGEND'];
  function tierIdx() {
    var r = rankIdx();
    if (r >= 5) return 4;
    if (r >= 4) return 3;
    if (r >= 3) return 2;
    return 1;
  }
  function factionTier() { return TIER_NAME[tierIdx()]; }
  function tierMul() { return TIER_MUL[tierIdx()]; }
  function unlocked(id) {
    var f = FACTIONS[id];
    if (!f) return false;
    if (!f.unlock) return true;
    if (f.unlock === 'bosun') {
      if (rankIdx() >= 2) return true;                      /* UI.RANKS: BOSUN at 320 rep */
      try { if (window.Extras && window.Extras.S && window.Extras.S().reaperShrine) return true; } catch (e) { }
      return false;
    }
    if (f.unlock === 'shrine') { try { return !!(window.Extras && window.Extras.S && window.Extras.S().reaperShrine); } catch (e) { return false; } }
    return true;
  }
  function rankName() {
    if (window.UI && UI.rankName) { try { return UI.rankName(rep()); } catch (e) { } }
    var x = rep();
    if (x >= 1400) return 'PIRATE LORD';
    if (x >= 700) return 'MASTER MARINER';
    if (x >= 320) return 'BOSUN';
    if (x >= 120) return 'DECKHAND';
    return 'SWAB';
  }

  function active() { var e = S(); return e.faction && FACTIONS[e.faction] ? e.faction : null; }
  function grade() { return clamp(S().grade | 0, 1, 5); }
  function meter() {
    var e = S(), g = grade();
    if (!e.faction) return 0;
    if (g >= 5) return 1;
    return clamp(e.meter || 0, 0, 1);
  }
  function mult() {
    var f = active(), g = grade();
    if (!f) return 1;
    var table = f === 'reaper' ? REAPER_MULT : BASE_MULT;
    return table[g - 1];
  }
  function turnInMult(gold) { return Math.round((gold || 0) * mult() * tierMul()); }
  function heat() { return S().heat || 0; }
  function lockedTo() { return active(); }
  function allows(faction) {
    var a = active();
    if (!a) return true;
    if (a === 'reaper') return faction === 'souls';
    return faction === a;
  }
  /* Selling loot at the Servant of the Flame marks the hold and draws company.
     heat decays by 0.05 on every quiet roll, and is spent when a hunter finds you. */
  function hunterRisk() {
    var a = active();
    if (!a) return 0;
    /* a Reaper's Bones flag is a bounty to every other reaper: it draws hunters from Grade I and always
       a notch more often than the other flags */
    var base = HUNTER[grade()] + (a === 'reaper' ? 0.10 : 0);
    return clamp(base + (S().heat || 0), 0, 0.75);
  }
  function hunterRoll() {
    var r = hunterRisk(), hit = r > 0 && Math.random() < r, e = S();
    if (hit) e.heat = 0;
    else if (e.heat > 0) e.heat = Math.max(0, e.heat - 0.05);
    save();
    return hit;
  }
  function addHeat(n) {
    var e = S(); e.heat = clamp((e.heat || 0) + (n || 0), 0, 0.75); save(); return e.heat;
  }

  function raise(id) {
    if (!FACTIONS[id]) return { ok: false, msg: 'NO SUCH FACTION' };
    var e = S(), cur = active();
    if (cur === id) return { ok: false, msg: 'THE ' + FACTIONS[id].short + ' FLAG ALREADY FLIES' };
    if (cur) return { ok: false, msg: 'LOWER THE ' + FACTIONS[cur].short + ' FLAG FIRST' };
    if (!unlocked(id)) {
      return { ok: false, msg: id === 'reaper' ? 'REACH BOSUN (320 XP) OR LIGHT THE REAPER SHRINE' : 'LOCKED' };
    }
    e.faction = id; e.grade = 1; e.meter = 0; e.raisedAt = Date.now();
    save();
    var f = FACTIONS[id];
    toast(f.short + ' FLAG RAISED - GRADE I', id === 'reaper' ? 'red' : 'gold');
    sfx('coin');
    logLine('EMISSARY FLAG RAISED FOR THE ' + f.name + '.');
    if (id === 'reaper') toast('YOUR SILHOUETTE IS ON EVERY CHART', 'red');
    return { ok: true, msg: f.name + ' FLAG RAISED', faction: id, grade: 1 };
  }

  function addGrade(xp, faction) {
    var e = S(), f = active();
    if (!f || !xp || (faction && !allows(faction))) return { grade: grade(), meter: meter(), up: false };
    if (grade() >= 5) { e.meter = 1; save(); return { grade: 5, meter: 1, up: false }; }
    var before = grade();
    e.meter = (e.meter || 0) + Math.max(0, xp) / XP_PER_GRADE;
    while (e.meter >= 1 && (e.grade | 0) < 5) { e.grade = (e.grade | 0) + 1; e.meter -= 1; }
    if ((e.grade | 0) >= 5) e.meter = 1;
    if (e.grade !== before) {
      toast(FACTIONS[f].short + ' EMISSARY GRADE ' + roman(e.grade), 'gold');
      sfx('sell');
      logLine('EMISSARY GRADE ' + roman(e.grade) + ' FOR THE ' + FACTIONS[f].name + '.');
      if (e.grade === 5) toast('GRADE V: ' + FACTIONS[f].perk, 'gold');
    }
    save();
    return { grade: e.grade, meter: e.meter, up: e.grade !== before };
  }

  function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V'][clamp(n | 0, 1, 5)]; }

  function lower() {
    var e = S(), f = active();
    if (!f) return { ok: false, msg: 'NO FLAG FLIES' };
    var g = grade(), gold = Math.round((RETIRE[g] || 0) * tierMul());
    var xp = g * (f === 'reaper' ? 200 : 150);
    /* the flag comes down and is saved BEFORE anything is paid: a second tap, a retry or a reload
       can only ever find 'no flag flies', so the retirement bonus is paid exactly once */
    e.faction = null; e.grade = 1; e.meter = 0; e.heat = 0; e.lowered = (e.lowered | 0) + 1;
    save();
    var pay = { personal: gold, hoard: 0 };
    try { if (window.Crew && window.Crew.payout) pay = window.Crew.payout(gold, 'flag retired'); } catch (err) { }
    var personal = pay.personal, hoard = pay.hoard;
    try { if (window.Extras && window.Extras.guildXp) window.Extras.guildXp(FACTIONS[f].xp, xp); } catch (err3) { }
    toast('FLAG LOWERED: +' + personal + 'G YOU, +' + hoard + 'G HOARD', gold > 0 ? 'gold' : 'grey');
    sfx('coin');
    logLine('EMISSARY FLAG LOWERED. RETIREMENT BONUS ' + gold + 'G: ' + personal + 'G PERSONAL, ' + hoard + 'G HOARD.');
    return { ok: true, gold: gold, personal: personal, hoard: hoard, xp: xp, faction: f, grade: g };
  }

  function sink(faction) {
    var e = S(), f = active();
    if (!f || (faction && !allows(faction))) return { ok: false };
    var g = grade();
    e.faction = null; e.grade = 1; e.meter = 0; e.heat = 0;     /* no phantom hunter heat or multiplier after a sinking */
    save();
    toast('THE ' + FACTIONS[f].short + ' FLAG SNAPS AND SINKS. GRADE LOST', 'red');
    logLine('THE EMISSARY FLAG WAS LOST WITH THE SHIP.');
    return { ok: true, lost: g, faction: f };
  }
  function reset() {
    var e = S(); e.faction = null; e.grade = 1; e.meter = 0; e.heat = 0; save();
  }

  /* --------------------------------------------------------------- drawing */
  function text(ctx, str, x, y, o) {
    o = o || {};
    if (window.Art && window.Art.text) { try { window.Art.text(ctx, str, x, y, o); return; } catch (e) { } }
    ctx.save();
    ctx.font = '8px monospace';
    ctx.textAlign = o.align === 'right' ? 'right' : o.align === 'center' ? 'center' : 'left';
    ctx.textBaseline = 'top';
    if (o.shadow) { ctx.fillStyle = '#14100c'; ctx.fillText(str, x + 1, y + 1); }
    ctx.fillStyle = o.color || '#f4ecd8';
    ctx.fillText(str, x, y);
    ctx.restore();
  }
  function panel(ctx, x, y, w, h, style) {
    if (window.Art && window.Art.panel) { try { window.Art.panel(ctx, x, y, w, h, style); return; } catch (e) { } }
    ctx.fillStyle = style === 'parch' ? '#c9b99a' : '#12202c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = OUT; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
  }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x | 0, y | 0, w | 0, h | 0); }

  /* the emblem glyph, 7x7 at 1x, drawn with flat rects and a dark outline pass */
  function emblem(ctx, id, x, y, s) {
    x = Math.round(x); y = Math.round(y); s = s || 1;
    var f = FACTIONS[id] || FACTIONS.hoarders, ink = f.emblem, dark = f.deep;
    function b(dx, dy, w, h, c) { R(ctx, x + dx * s, y + dy * s, w * s, h * s, c); }
    if (id === 'hoarders') {
      /* gilded key: bow, shaft, bit */
      b(1, 0, 3, 1, dark); b(0, 1, 1, 3, dark); b(4, 1, 1, 3, dark); b(1, 4, 3, 1, dark);
      b(1, 1, 3, 1, ink); b(1, 2, 1, 2, ink); b(3, 1, 1, 4, ink); b(3, 4, 3, 1, ink);
      b(5, 4, 1, 2, ink); b(5, 6, 2, 1, dark);
    } else if (id === 'souls') {
      /* violet skull */
      b(1, 0, 4, 1, dark); b(0, 1, 6, 3, dark); b(1, 4, 4, 2, dark);
      b(1, 1, 4, 2, ink); b(0, 2, 1, 2, ink); b(5, 2, 1, 2, ink);
      b(1, 4, 1, 2, ink); b(4, 4, 1, 2, ink);
      b(1, 2, 1, 1, dark); b(4, 2, 1, 1, dark); b(2, 3, 2, 1, dark);
    } else if (id === 'merchant') {
      /* navy compass rose */
      b(3, 0, 1, 7, dark); b(0, 3, 7, 1, dark);
      b(3, 1, 1, 2, ink); b(1, 3, 2, 1, ink); b(4, 3, 2, 1, ink); b(3, 4, 1, 2, ink);
      b(2, 2, 1, 1, dark); b(4, 4, 1, 1, dark);
    } else if (id === 'anglers') {
      /* emerald trident */
      b(3, 0, 1, 7, ink); b(1, 0, 1, 3, ink); b(5, 0, 1, 3, ink);
      b(1, 2, 5, 1, ink); b(2, 6, 3, 1, dark);
      b(3, 0, 1, 1, dark); b(2, 1, 1, 1, dark);
    } else {
      /* blood-red reaper skull with horns */
      b(0, 0, 2, 1, dark); b(5, 0, 2, 1, dark); b(1, 1, 5, 1, dark);
      b(1, 2, 5, 3, dark); b(2, 5, 3, 1, dark);
      b(1, 2, 5, 2, ink); b(1, 4, 1, 1, ink); b(5, 4, 1, 1, ink); b(2, 5, 3, 1, ink);
      b(1, 3, 1, 1, dark); b(4, 3, 1, 1, dark); b(3, 4, 1, 1, dark);
      b(0, 1, 1, 1, ink); b(6, 1, 1, 1, ink);
    }
  }

  /* pennant: pole, wavy swallowtail field, emblem and 1..5 gold tally stripes */
  function drawPennant(ctx, x, y, scale, t) {
    var id = active();
    if (!id) return false;
    var f = FACTIONS[id], s = Math.max(1, Math.round(scale || 1)), g = grade();
    var time = t || 0;
    x = Math.round(x); y = Math.round(y);
    /* pole with a brass cap */
    R(ctx, x, y - 1 * s, 1 * s, 14 * s, OUT);
    R(ctx, x, y - 1 * s, 1 * s, 1 * s, f.trim);
    var fw = 16 * s, fh = 10 * s;
    for (var row = 0; row < fh; row++) {
      /* two-wave sway, one pixel of travel per four rows */
      var off = Math.round(Math.sin(time * 3 + row * 0.7) * 0.8) * s;
      /* a true swallowtail: the last two rows step in, so the tail reads as a fork */
      var notch = row >= fh - 2 ? (row - (fh - 2) + 1) * 2 * s : 0;
      var w = Math.max(1, fw - notch);
      /* deep field so the pale emblem always reads, a bright trim band at the hoist */
      var col = row === 0 ? OUT : row === 1 ? f.trim : row === 3 ? f.field : f.deep;
      R(ctx, x + 1 * s + off, y + row, w, 1, col);
    }
    /* dark edge along the trailing fork */
    R(ctx, x + 1 * s + fw - 1, y, 1, 1, OUT);
    /* emblem near the hoist */
    emblem(ctx, id, x + 3 * s, y + 2 * s, s);
    /* grade tally stripes: gold, top to bottom */
    for (var i = 0; i < g; i++) R(ctx, x + 2 * s + i * 2 * s, y + (fh - 1) * s, 1 * s, 1 * s, i < g ? f.trim : f.deep);
    return true;
  }

  /* compact grade crest: roman numeral plus a meter ring, for the corner HUD */
  function drawBadge(ctx, x, y) {
    var id = active();
    if (!id) return false;
    var f = FACTIONS[id], g = grade(), m = meter();
    x = Math.round(x); y = Math.round(y);
    R(ctx, x, y, 30, 22, OUT);
    R(ctx, x + 1, y + 1, 28, 20, f.deep);
    R(ctx, x + 1, y + 1, 28, 1, f.trim);
    emblem(ctx, id, x + 3, y + 8, 1);
    text(ctx, roman(g), x + 20, y + 3, { color: 'white', align: 'center', shadow: 'dark' });
    /* meter bar along the bottom: filled part in gold, empty in slate */
    R(ctx, x + 2, y + 17, 26, 2, '#0b1420');
    R(ctx, x + 2, y + 17, Math.max(0, Math.round(26 * m)), 2, f.trim);
    R(ctx, x + 2, y + 18, Math.max(0, Math.round(26 * m)), 1, f.emblem);
    return true;
  }

  /* --------------------------------------------------------------- screen */
  var ST = { on: false, sel: 0, hot: [], back: 'play' };
  function isOpen() { return ST.on; }
  function open() {
    var g = window.Game && window.Game.g;
    ST.on = true; ST.sel = 0;
    ST.back = g ? g.state : 'play';
    if (g && g.state !== 'emissary') g.state = 'emissary';
  }
  function close() {
    var g = window.Game && window.Game.g;
    ST.on = false;
    if (g && g.state === 'emissary') g.state = ST.back && ST.back !== 'emissary' ? ST.back : 'play';
    return false;
  }

  function draw(ctx, g) {
    g = g || (window.Game && Game.g) || {};
    var e = S(), cur = active(), t = g.time || 0;
    ST.hot = [];
    R(ctx, 0, 0, W, H, '#0b1420');
    for (var yy = 0; yy < H; yy += 16) R(ctx, 0, yy, W, 15, yy % 32 ? '#12202c' : '#152430');
    text(ctx, 'EMISSARY TABLE', 240, 14, { color: 'gold', align: 'center', shadow: 'dark' });
    text(ctx, 'RAISE ONE FLAG. WORK ONE FACTION. LOWER IT TO CASH OUT.', 240, 27, { color: 'teal', align: 'center', shadow: 'dark' });

    /* faction rows */
    var i, y = 44;
    for (i = 0; i < IDS.length; i++) {
      var id = IDS[i], f = FACTIONS[id], sel = ST.sel === i, here = cur === id, can = unlocked(id);
      panel(ctx, 16, y, 292, 30, 'dark');
      if (sel) { R(ctx, 16, y, 292, 1, f.trim); R(ctx, 16, y + 29, 292, 1, f.trim); }
      else { R(ctx, 16, y, 292, 1, '#37657a'); }
      R(ctx, 21, y + 8, 14, 14, OUT);
      R(ctx, 22, y + 9, 12, 12, f.deep);
      emblem(ctx, id, 25, y + 12, 1);
      text(ctx, f.name, 42, y + 5, { color: can ? (sel ? 'white' : 'teal') : 'grey', shadow: 'dark' });
      text(ctx, can ? f.work : 'LOCKED: BOSUN, 320 XP, OR THE SHRINE', 42, y + 16, { color: can ? 'grey' : 'red', shadow: 'dark' });
      if (here) text(ctx, 'FLYING ' + roman(grade()), 300, y + 5, { color: 'gold', align: 'right', shadow: 'dark' });
      ST.hot.push({ x: 16, y: y, w: 292, h: 30, act: 'pick', index: i });
      y += 34;
    }

    /* right column: the raised flag, grade meter and the buttons */
    var f2 = cur ? FACTIONS[cur] : null;
    panel(ctx, 316, 44, 148, 168, 'dark');
    text(ctx, 'YOUR FLAG', 390, 50, { color: 'gold', align: 'center', shadow: 'dark' });
    if (f2) {
      drawPennant(ctx, 330, 66, 2, t);
      text(ctx, f2.short, 434, 64, { color: 'white', align: 'right', shadow: 'dark' });
      text(ctx, 'GRADE ' + roman(grade()), 434, 76, { color: 'white', align: 'right', shadow: 'dark' });
      /* grade ladder with the meter fill */
      var gy = 90;
      for (i = 1; i <= 5; i++) {
        var on = i <= grade();
        R(ctx, 326, gy, 16, 8, on ? (i === grade() ? '#f9c74f' : f2.trim) : '#12202c');
        R(ctx, 326, gy, 16, 1, OUT);
        text(ctx, roman(i), 334, gy + 1, { color: on ? 'ink' : 'grey', align: 'center', shadow: null });
        text(ctx, (cur === 'reaper' ? REAPER_MULT : BASE_MULT)[i - 1].toFixed(2) + 'x', 384, gy + 1, { color: on ? 'gold' : 'grey', shadow: 'dark' });
        R(ctx, 424, gy + 3, 30, 2, '#0b1420');
        R(ctx, 424, gy + 3, Math.round(30 * (i < grade() ? 1 : i === grade() ? meter() : 0)), 2, f2.trim);
        gy += 11;
      }
      text(ctx, 'NEXT GRADE ' + Math.round(meter() * 100) + '%', 390, gy + 2, { color: 'teal', align: 'center', shadow: 'dark' });
      text(ctx, 'RETIRES FOR ' + Math.round((RETIRE[grade()] || 0) * tierMul()) + 'G', 390, gy + 13, { color: RETIRE[grade()] ? 'gold' : 'grey', align: 'center', shadow: 'dark' });
      text(ctx, '60% YOU / 40% HOARD', 390, gy + 24, { color: 'grey', align: 'center', shadow: 'dark' });
      text(ctx, 'FACTION TIER ' + factionTier() + '  x' + tierMul().toFixed(2), 390, 190, { color: tierIdx() > 1 ? 'gold' : 'grey', align: 'center', shadow: 'dark' });
    } else {
      text(ctx, 'NO FLAG FLIES', 390, 70, { color: 'grey', align: 'center', shadow: 'dark' });
      text(ctx, 'PICK A FACTION', 390, 86, { color: 'teal', align: 'center', shadow: 'dark' });
      text(ctx, 'AND RAISE ITS', 390, 98, { color: 'teal', align: 'center', shadow: 'dark' });
      text(ctx, 'EMISSARY FLAG.', 390, 110, { color: 'teal', align: 'center', shadow: 'dark' });
      text(ctx, 'RANK: ' + rankName(), 390, 132, { color: 'brown', align: 'center', shadow: 'dark' });
      text(ctx, 'FACTION TIER ' + factionTier() + '  x' + tierMul().toFixed(2), 390, 146, { color: tierIdx() > 1 ? 'gold' : 'brown', align: 'center', shadow: 'dark' });
      text(ctx, 'NEXT TIER AT', 390, 160, { color: 'grey', align: 'center', shadow: 'dark' });
      text(ctx, tierIdx() >= 4 ? 'TOP TIER' : TIER_REQ[Math.min(4, tierIdx() + 1)], 390, 172, { color: 'gold', align: 'center', shadow: 'dark' });
    }

    /* buttons */
    function b(label, act, col, y2) {
      var w = 148, h = 20;
      R(ctx, 316, y2, w, h, OUT);
      R(ctx, 317, y2 + 1, w - 2, h - 2, '#12202c');
      R(ctx, 317, y2 + 1, w - 2, 1, col || '#f9c74f');
      text(ctx, label, 390, y2 + 6, { color: 'white', align: 'center', shadow: 'dark' });
      ST.hot.push({ x: 316, y: y2, w: w, h: h, act: act });
    }
    if (!cur) b('RAISE ' + FACTIONS[IDS[ST.sel]].short + ' FLAG', 'raise', '#f9c74f', 220);
    else b('LOWER FLAG  +' + Math.round((RETIRE[grade()] || 0) * tierMul()) + 'G', 'lower', '#c2351a', 220);
    b('CLOSE', 'close', '#90e0ef', 244);
    /* Senior Factor Vance keeps the ledger: painted GBA bust panel, tap for a word */
    if (window.Portraits) {
      panel(ctx, 16, 218, 292, 50, 'dark');
      if (Portraits.drawRaster(ctx, 'vance', 21, 220, 46, 46)) {
        ST.hot.push({ x: 16, y: 218, w: 292, h: 50, act: 'vance' });
      }
      text(ctx, 'SENIOR FACTOR VANCE', 74, 226, { color: 'gold', shadow: 'dark' });
      text(ctx, 'TRADE SYNDICATE LIAISON - TAP TO TALK', 74, 238, { color: 'teal', shadow: 'dark' });
      text(ctx, 'EVERY FLAG YOU RAISE PAYS HIS LEDGER FIRST.', 74, 250, { color: 'grey', shadow: 'dark' });
    }
    text(ctx, Viewport.hint('[<] [>] PICK   [A] CONFIRM   [B] CLOSE', 'TAP A FLAG, THEN RAISE IT'), 240, 300, { color: 'white', align: 'center', shadow: 'dark' });
    return ST.hot;
  }


  /* Phone layout: full-width faction rows, a flag/grade panel, real buttons, one CLOSE. */
  function drawMobile(ctx, g) {
    g = g || (window.Game && Game.g) || {};
    var cur = active(), t = g.time || 0, f2 = cur ? FACTIONS[cur] : null;
    var sh = Screens.shell(ctx, 'EMISSARY TABLE', {
      tag: f2 ? 'GRADE ' + roman(grade()) : 'NO FLAG', tagCol: f2 ? 'brass' : 'steel',
      info: 'RANK ' + rankName() + '  TIER ' + factionTier()
    });
    ST.hot = sh.hot;
    var port = sh.port, x = sh.x, w = sh.w, y = sh.y, bottom = sh.y + sh.h, P = Viewport.PAL;
    var rh = port ? 76 : 44, gap = port ? 6 : 3, cpl = Math.floor((w - 28) / 12), i;
    for (i = 0; i < IDS.length; i++) {
      var id = IDS[i], f = FACTIONS[id], sel = ST.sel === i, here = cur === id, can = unlocked(id);
      Art.panel(ctx, x, y, w, rh, 'hud');
      if (sel) { ctx.fillStyle = P.brass; ctx.fillRect(x, y, 4, rh); }
      var ex = x + 14, ey = y + Math.round((rh - 24) / 2);
      R(ctx, ex - 1, ey - 1, 26, 26, OUT); R(ctx, ex, ey, 24, 24, f.deep);
      emblem(ctx, id, ex + 2, ey + 2, 2);
      var tx = x + 50, avail = Math.floor((w - 64) / 12);
      var flying = here ? 'FLYING ' + roman(grade()) : '';
      text(ctx, Viewport.clipText(f.name, avail - (flying ? flying.length + 1 : 0)), tx, y + (port ? 12 : 6), { color: can ? (sel ? 'brass' : 'bone') : 'steel', scale: 2, shadow: 'dark' });
      if (flying) text(ctx, flying, x + w - 12, y + (port ? 12 : 6), { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
      text(ctx, Viewport.fitText(can ? f.work : 'LOCKED: BOSUN, 320 XP, OR SHRINE', w - 64, 2), tx, y + (port ? 40 : 24), { color: can ? 'steel' : 'red', scale: 2, shadow: 'dark' });
      sh.hot.push({ x: x, y: y, w: w, h: rh, act: 'pick', index: i });
      y += rh + gap;
    }
    var acts = [];
    if (!cur) acts.push({ label: port ? Viewport.clipText('RAISE ' + FACTIONS[IDS[ST.sel]].short + ' FLAG', 36) : 'RAISE FLAG', act: 'raise', on: true });
    else acts.push({ label: (port ? 'LOWER FLAG ' : 'LOWER ') + '+' + Math.round((RETIRE[grade()] || 0) * tierMul()) + 'G', act: 'lower', col: 'red', on: true });
    if (window.Portraits) acts.push({ label: port ? 'TALK TO VANCE' : 'VANCE', act: 'vance' });
    if (port) {
      if (f2 && bottom - y > 230) {
        var ph = 122;
        Art.panel(ctx, x, y, w, ph, 'hud');
        drawPennant(ctx, x + 14, y + 12, 2, t);
        text(ctx, 'GRADE LADDER', x + 14 + 70, y + 12, { color: 'brass', scale: 2, shadow: 'dark' });
        text(ctx, 'NEXT ' + Math.round(meter() * 100) + '%  X' + tierMul().toFixed(2), x + w - 12, y + 12, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
        var mult = cur === 'reaper' ? REAPER_MULT : BASE_MULT, cw = Math.floor((w - 28 - 4 * 6) / 5);
        for (i = 1; i <= 5; i++) {
          var cx = x + 14 + (i - 1) * (cw + 6), on = i <= grade();
          R(ctx, cx, y + 44, cw, 26, on ? (i === grade() ? '#f9c74f' : f2.trim) : '#12202c');
          R(ctx, cx, y + 44, cw, 2, OUT);
          text(ctx, roman(i), cx + cw / 2, y + 50, { color: on ? 'ink' : 'steel', align: 'center', scale: 2, shadow: null });
          text(ctx, mult[i - 1].toFixed(2) + 'X', cx + cw / 2, y + 76, { color: on ? 'brass' : 'steel', align: 'center', scale: 2, shadow: 'dark' });
        }
        text(ctx, '60% YOU  40% HOARD', x + 14, y + 98, { color: 'steel', scale: 2, shadow: 'dark' });
        y += ph + gap;
      }
      Screens.actions(ctx, sh, acts, y);
    } else {
      Screens.actions(ctx, sh, acts, 0);
    }
    return sh.hot;
  }
  function drawAny(ctx, g) { return (window.Viewport && Viewport.mobile && window.Screens && Screens.shell) ? drawMobile(ctx, g) : draw(ctx, g); }

  /* small plates still own a >=44 CSS px touch target: exact hits win, else nearest expanded box */
  function tap(x, y) {
    var c = document.getElementById('screen');
    var r = c ? c.getBoundingClientRect() : null;
    var s = r && r.width ? r.width / W : 1;
    var need = Math.max(24, Math.min(72, Math.ceil(46 / Math.max(0.2, s))));
    var near = null, nearD = 1e9;
    for (var i = 0; i < ST.hot.length; i++) {
      var h = ST.hot[i];
      if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) { act(h); return true; }
      var cx = h.x + h.w / 2, cy = h.y + h.h / 2;
      var w = Math.max(h.w, need), hh = Math.max(h.h, need);
      if (x >= cx - w / 2 && x <= cx + w / 2 && y >= cy - hh / 2 && y <= cy + hh / 2) {
        var d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < nearD) { nearD = d; near = h; }
      }
    }
    if (near) { act(near); return true; }
    return false;
  }
  function act(h) {
    if (!h) return false;
    if (h.act === 'pick') { ST.sel = h.index; return true; }
    if (h.act === 'close') return close();
    if (h.act === 'raise') {
      var r = raise(IDS[ST.sel]);
      toast(r.msg, r.ok ? 'gold' : 'red');
      if (r.ok) close();
      return r.ok;
    }
    if (h.act === 'lower') {
      var lo = lower();
      if (!lo.ok) toast(lo.msg, 'red'); else close();
      return lo.ok;
    }
    if (h.act === 'vance') { close(); if (window.Portraits && Portraits.talkVance) Portraits.talkVance(); return true; }
    return false;
  }

  /* --------------------------------------------------------------- hooks */

  function hudDraw(ctx, g) {
    if (isOpen()) { draw(ctx, g); return; }
    if (!active()) return;
    /* corner badge, under the HUD readout and clear of the LOOT HOLD chip column */
    drawBadge(ctx, 6, 62);
  }

  function chart(ctx, g, x, y, sz, hot) {
    if (!active() || !g || !g.sloop) return;
    var size = (window.World && window.World.SIZE) || 4000;
    var px = Math.round(x + (g.sloop.x / size) * sz);
    var py = Math.round(y + (g.sloop.y / size) * sz);
    /* shield pin under the flag: the Trade Syndicate scales mark the flagship on the Sea Chart */
    if (window.Pins) Pins.drawAt(ctx, 'trade', px, py + 2, 14, g.time || 0);
    else drawPennant(ctx, px + 6, py - 18, 1, g.time || 0);
    drawPennant(ctx, px + 6, py - 18, 1, g.time || 0);
  }

  /* [B] and arrows while the table is open, and a hunter check each voyage tick */
  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
    var g = window.Game && window.Game.g;
    if (!g || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    if (!isOpen()) return;
    if (e.code === 'Escape' || e.code === 'KeyB') { close(); e.stopImmediatePropagation(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { ST.sel = (ST.sel + IDS.length - 1) % IDS.length; e.stopImmediatePropagation(); return; }
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { ST.sel = (ST.sel + 1) % IDS.length; e.stopImmediatePropagation(); return; }
    if (e.code === 'KeyA' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      act(active() ? { act: 'lower' } : { act: 'raise' });
      e.stopImmediatePropagation(); return;
    }
  }, true);

  function register() {
    if (!window.Extras || !window.Extras.world) return false;
    window.Extras.world({ hudDraw: hudDraw, chart: chart });
    return true;
  }
  register();

  window.Emissary = {
    IDS: IDS, FACTIONS: FACTIONS,
    active: active, grade: grade, meter: meter, mult: mult, roman: roman,
    raise: raise, lower: lower, sink: sink, addGrade: addGrade, reset: reset,
    lockedTo: lockedTo, allows: allows, hunterRisk: hunterRisk, hunterRoll: hunterRoll,
    turnInMult: turnInMult, payMult: function () { return active() ? mult() * tierMul() : 1; }, heat: heat, addHeat: addHeat, retirement: function () { return Math.round((RETIRE[grade()] || 0) * tierMul()); },
    unlocked: unlocked, rankIdx: rankIdx, factionTier: factionTier, tierMul: tierMul, tierIdx: tierIdx, TIER_NEED: TIER_NEED,
    open: open, close: close, isOpen: isOpen, draw: drawAny, tap: tap, act: act,
    drawPennant: drawPennant, drawBadge: drawBadge, emblem: emblem,
    state: function () { return S(); }, sel: function () { return ST.sel; }
  };
})();
