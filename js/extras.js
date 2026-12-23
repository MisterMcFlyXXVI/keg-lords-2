/* Keg Lords — Extras core: route events, captain's log, guild levels, provisions, hub screens.
   Fishing/galley live in fishing.js, pets in pets.js, the Legend Voyage in legend.js.
   Everything here is original to Keg Lords and drawn with flat pixel rects (no gradients). */
(function () {
  'use strict';

  var W = 480, H = 320, KEY = 'keg_lords.extras.v1';

  /* ------------------------------------------------------------ persistent state */
  function fresh() {
    return {
      v: 1, ev: {}, recap: [], unseen: 0, mateDone: {},
      bag: [], dex: {},
      prov: null, absorb: 0,
      pets: { owned: {}, active: '' },
      xp: { hoarders: 0, souls: 0, merchant: 0, anglers: 0 },
      storm: 0, flotsamAt: 0,
      legend: { unlocked: false, runs: 0, done: false },
      flags: {},
      /* characters / world / trails / exploration pass */
      daily: { day: '', prog: {}, claimed: {}, bonus: 0, seed: 0, reroll: 0, ids: null }, letters: 0,
      we: null, weNext: 0, weDone: 0, weForts: {},
      trail: null, trailDone: 0, path: 0,
      field: { found: {}, taken: {}, stash: {}, tale: {}, firsts: {} },
      grog: 0, mateTune: 0, treasure: {},
      /* gun variant history ledger (ids from js/gunvariants.js) */
      ownedGunVariants: [], gunFindSeq: 0,
      /* sword variant history ledger (ids from js/swordvariants.js) */
      ownedSwordVariants: [], swordFindSeq: 0
    };
  }
  function merge(base, d) {
    Object.keys(base).forEach(function (k) {
      if (d[k] === undefined) return;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && d[k] && typeof d[k] === 'object') {
        Object.keys(d[k]).forEach(function (j) { base[k][j] = d[k][j]; });
      } else base[k] = d[k];
    });
    /* late-added maps (Cmd.cmd / Cmd.cd, bestiary, ...) are not in fresh(): keep them from the saved blob */
    Object.keys(d).forEach(function (k) { if (base[k] === undefined && d[k] !== undefined) base[k] = d[k]; });
    return base;
  }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return merge(fresh(), d); } catch (e) { }
    return fresh();
  }
  var S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    if (window.Account && Account.touch) { try { Account.touch(); } catch (e) { } }
  }

  /* ------------------------------------------------------------ helpers */
  function now() { return Date.now(); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ri(a, b) { return Math.floor(rnd(a, b + 1)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function T(ctx, s, x, y, col, al, sh) { return Art.text(ctx, s, x, y, { color: col || 'white', align: al, shadow: sh === undefined ? 'dark' : sh }); }
  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function G() { return window.Game ? Game.g : null; }
  function held() { return window.Game && Game.held ? Game.held() : { a: false, left: false, right: false, up: false, down: false }; }
  /* flat banded sky or sea: dithered 2-row seam between bands, no gradients */
  function bands(ctx, y0, y1, cols, w) {
    var bw = w || W, n = cols.length, bh = Math.ceil((y1 - y0) / n);
    for (var i = 0; i < n; i++) {
      var ya = y0 + i * bh, yb = Math.min(y1, ya + bh);
      R(ctx, 0, ya, bw, yb - ya, cols[i]);
      if (i > 0) for (var x = 0; x < bw; x += 2) { ctx.fillStyle = cols[i - 1]; ctx.fillRect(x + (Math.floor(ya) & 1), ya, 1, 1); ctx.fillRect(x + ((Math.floor(ya) + 1) & 1), ya + 1, 1, 1); }
    }
  }
  function disc(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    for (var y = -r; y <= r; y++) { var w = Math.floor(Math.sqrt(r * r - y * y + 0.4)); ctx.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1); }
  }
  function btn(hot, ctx, x, y, w, h, label, fn, o) {
    o = o || {};
    var on = o.enabled !== false;
    Art.panel(ctx, x, y, w, h, o.style || (on ? 'dark' : 'dark'));
    T(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), on ? (o.color || 'gold') : 'grey', 'center');
    if (on || o.always) hot.push({ x: x, y: y, w: w, h: h, fn: fn });
  }

  /* ------------------------------------------------------------ guilds */
  var GUILDS = [
    { id: 'hoarders', name: 'GOLD HOARDERS', col: 'gold' },
    { id: 'souls', name: 'ORDER OF SOULS', col: 'teal' },
    { id: 'merchant', name: 'MERCHANT ALLIANCE', col: 'white' },
    { id: 'anglers', name: "HUNTER'S CALL", col: 'green' }
  ];
  var MAXLV = 50;
  function need(L) { return Math.round(10500 * L * (L + 1) / 2550); }   /* cumulative xp to reach level L: lv50 = 10,500 */
  function levelOf(id) { var x = S.xp[id] | 0, L = 0; while (L < MAXLV && x >= need(L + 1)) L++; return L; }
  function guildName(id) { for (var i = 0; i < GUILDS.length; i++) if (GUILDS[i].id === id) return GUILDS[i].name; return id; }
  function guildXp(id, n) {
    if (S.xp[id] === undefined || n === undefined) return;
    var b = levelOf(id);
    S.xp[id] += Math.round(n || 0);
    var a = levelOf(id);
    if (a > b) { toast(guildName(id) + ' LEVEL ' + a, 'gold'); sfx('sell'); }
    /* also catches thresholds reached by a direct xp jump (Letter of Recommendation) */
    claimMilestones(id, -1, a);
    checkLegend();
    if (window.Cmd && Cmd.check) { try { Cmd.check(); } catch (e) { } }
    save();
  }
  function maxedGuilds() { var n = 0; GUILDS.forEach(function (g) { if (levelOf(g.id) >= MAXLV) n++; }); return n; }
  /* guild milestones: at 10, 25 and 50 each guild hands over a coat, a hat and a sail motif.
     25 also raises the guild payout 5%; 50 raises it 10% and counts toward Pirate Legend. */
  var MM = {
    hoarders: { 10: 'co_hoard10', 25: 'co_hoard25', 50: 'co_hoard50' },
    souls: { 10: 'co_soul10', 25: 'co_soul25', 50: 'co_soul50' },
    merchant: { 10: 'co_merch10', 25: 'co_merch25', 50: 'co_merch50' },
    anglers: { 10: 'co_fish10', 25: 'co_fish25', 50: 'co_fish50' }
  };
  /* a title with every milestone: earned by level, never sold */
  var TITLES = {
    hoarders: { 10: 'VAULT CLERK', 25: 'KEYWARDEN', 50: 'TREASURE LORD' },
    souls: { 10: 'ACOLYTE OF SOULS', 25: 'BONE PRIEST', 50: 'SPECTRAL ABBOT' },
    merchant: { 10: 'ALLIANCE CLERK', 25: 'FACTOR', 50: 'ALLIANCE LORD' },
    anglers: { 10: 'TIDE WALKER', 25: 'TIDEWARDEN', 50: 'GRAND HUNTSMAN' }
  };
  function guildTitle(id) {
    var lv = levelOf(id), t = TITLES[id] || {};
    return lv >= 50 ? t[50] : lv >= 25 ? t[25] : lv >= 10 ? t[10] : '';
  }
  function titleAt(id, L) { return (TITLES[id] || {})[L] || ''; }
  function captainTitle() {
    if (S.legend && S.legend.unlocked) return 'PIRATE LEGEND';
    var best = '', bl = 0;
    GUILDS.forEach(function (g) { var lv = levelOf(g.id); if (lv >= 10 && lv > bl) { bl = lv; best = guildTitle(g.id); } });
    return best;
  }
  function milestoneId(id, L) { var m = MM[id]; return m ? m[L] : null; }
  function milestoneRewards(id, L) {
    var cid = milestoneId(id, L); if (!cid) return [];
    var stem = cid.replace(/^co_/, '');
    return [cid, 'ha_' + stem, 'mo_' + stem];
  }
  function nextMilestone(id) {
    var lv = levelOf(id);
    var list = [10, 25, 50];
    for (var i = 0; i < list.length; i++) if (lv < list[i]) return list[i];
    return 0;
  }
  function guildPerk(id) { var lv = levelOf(id); return lv >= 50 ? 1.10 : lv >= 25 ? 1.05 : 1; }
  function grant(ids) {
    if (window.Cosmetics && Cosmetics.cos) { try { Cosmetics.cos(); } catch (e0) { } }
    var cos = window.Crew && Crew.S && Crew.S.cos;
    if (!cos || !cos.owned) return;
    ids.forEach(function (id) { cos.owned[id] = 1; });
    try { Crew.save(); } catch (e) { }
  }
  function claimMilestones(id, from, to) {
    [10, 25, 50].forEach(function (L) {
      if (to < L) return;
      var all = milestoneRewards(id, L); if (!all.length) return;
      var cos = window.Crew && Crew.S && Crew.S.cos;
      var owned = cos && cos.owned ? cos.owned : null;
      var ids = all.filter(function (cid) { return !owned || !owned[cid]; });
      if (!ids.length) return;
      grant(ids);
      var names = [];
      ids.forEach(function (cid) { try { var it = Cosmetics.find(cid); names.push(it ? it.name : cid); } catch (e) { names.push(cid); } });
      toast(guildName(id) + ' LV ' + L + ': ' + titleAt(id, L) + ' - ' + names.join(' + '), 'gold');
      try { Crew.logLine(guildName(id) + ' REACHED LEVEL ' + L + '. TITLE ' + titleAt(id, L) + '; ' + names.join(', ') + ' EARNED.'); } catch (e2) { }
    });
  }
  /* ------------------------------------------------------------ Syndicate cargo contracts */
  var CARGO = {
    rum: { name: 'CRATE OF RUM BOTTLES', base: 380, decay: 0.04, brief: 'RUM BOTTLES. THEY DO NOT LIKE SHOALS. FULL SAIL OVER A SHALLOW SMASHES A BOTTLE (-12%).' },
    plants: { name: 'LUSH ISLAND PLANTS', base: 420, decay: 0.06, brief: 'LIVE PLANTS. THEY DRY OUT AS YOU SAIL. PUT ASHORE ON ANY ISLAND TO WATER THEM AND RESET THE CLOCK.' },
    animals: { name: 'LIVE SNAKES AND PIGS', base: 500, decay: 0.09, brief: 'LIVE ANIMALS. THEY GET RESTLESS. PUT ASHORE ON ANY ISLAND TO FEED AND CALM THEM.' }
  };
  function cargoBase(k) { return CARGO[k] ? CARGO[k].base : 0; }
  function cargoName(k) { return CARGO[k] ? CARGO[k].name : 'CARGO'; }
  function cargoBrief(k) { return CARGO[k] ? CARGO[k].brief : 'CARGO.'; }
  function cargoTake(k) {
    if (!CARGO[k]) return null;
    S.contract = { kind: k, started: Date.now(), base: Math.round(CARGO[k].base * (1 + levelOf('merchant') * 0.02)), hits: 0 };
    save(); toast('CONTRACT SIGNED: ' + CARGO[k].name, 'teal'); return S.contract;
  }
  function cargoCond() {
    var c = S.contract; if (!c) return 0;
    var mins = (Date.now() - c.started) / 60000;
    var dmg = (CARGO[c.kind] ? CARGO[c.kind].decay : 0.15) * mins * 100;
    return Math.max(0, Math.min(100, 100 - dmg - (c.hits || 0) * 12));
  }
  function cargoPay() {
    var c = S.contract; if (!c) return 0;
    var mins = (Date.now() - c.started) / 60000;
    var speed = Math.max(0, 1 - mins / 30);
    return Math.round(c.base * (cargoCond() / 100) * (1 + 0.25 * speed));
  }
  function cargoHit(kind) { var c = S.contract; if (c && c.kind === (kind || 'rum')) { c.hits = (c.hits || 0) + 1; save(); } }
  /* A landing waters live plants and feeds live animals. Rum does not improve
     ashore; it only loses bottles to rough water and cannon hits. */
  function cargoRefresh() {
    var c = S.contract; if (!c) return;
    if (c.kind === 'rum') { toast('RUM STAYS CRATED. KEEP HER OFF THE SHOALS.', 'teal'); return; }
    c.started = Date.now(); if (c.kind === 'animals') c.hits = 0;
    c.lastCare = Date.now(); save();
    toast(c.kind === 'plants' ? 'PLANTS WATERED. THE CLOCK RESETS.' : 'ANIMALS FED AND CALMED.', 'green');
  }
  /* A hands-on care action while sailing, on a one-minute cooldown. */
  function cargoCare() {
    var c = S.contract; if (!c) return false;
    if (c.kind === 'rum') { toast('RUM NEEDS NO CARE. IT NEEDS CALM WATER.', 'grey'); return false; }
    if (Date.now() - (c.lastCare || 0) < 60000) { toast('THE CARGO IS CALM FOR NOW.', 'grey'); return false; }
    c.started = Date.now(); if (c.kind === 'animals') c.hits = 0;
    c.lastCare = Date.now(); save();
    toast(c.kind === 'plants' ? 'WATERED THE PLANTS. CONDITION RESET.' : 'PLAYED FOR THE ANIMALS. THEY CALM.', 'green');
    return true;
  }
  function cargoDrop() { S.contract = null; save(); }
  function cargoDeliver() {
    var c = S.contract; if (!c) return { pay: 0, personal: 0, hoard: 0 };
    var pay = cargoPay();
    var out = Crew.turnIn(pay, 1, 80, 'merchant');
    S.contract = null;
    if (window.Cmd && Cmd.bump) Cmd.bump('cargo', 1);
    save();
    guildXp('merchant', 260);
    if (window.Game && Game.ensureLead) Game.ensureLead('A TAVERN RUMOR');
    return { pay: pay, personal: out.personal, hoard: out.hoard };
  }

  function checkLegend() {
    if (S.legend.unlocked || maxedGuilds() < 3) return;
    S.legend.unlocked = true;
    grant(['co_royal']);
    toast('PIRATE LEGEND! ROYAL CAPTAIN COAT EARNED', 'gold');
    toast('A STAIRCASE OPENS BELOW THE K-11 TAVERN', 'teal');
    sfx('chest');
    try { Crew.logLine('A NEW PIRATE LEGEND IS CROWNED. THE K-11 STAIRCASE IS OPEN.'); } catch (e) { }
    save();
    if (window.Cmd && Cmd.check) { try { Cmd.check(); } catch (e2) { } }
  }

  /* ------------------------------------------------------------ captain's log recap */
  function recap(title, text, gold) {
    stat('event', 1);
    S.recap.unshift({ t: now(), title: title, text: text, gold: gold | 0 });
    if (S.recap.length > 40) S.recap.length = 40;
    S.unseen++;
    try { Crew.logLine(title + ': ' + text); } catch (e) { }
    save();
  }

  /* ------------------------------------------------------------ route events */
  var EV = [
    { id: 'flotsam', at: 0.25, name: 'DRIFTING FLOTSAM', delay: 2, key: 'A', verb: 'FIRE HARPOON' },
    { id: 'squall', at: 0.55, name: 'SQUALL LINE', delay: 3, key: 'A', verb: 'STEADY THE HELM' },
    { id: 'wreckage', at: 0.80, name: 'FLOATING WRECKAGE', delay: 3, key: 'A', verb: 'HAUL SALVAGE' }
  ];
  var LIVE_WINDOW = 15000;
  var L = { pending: null };           /* live event waiting for the player to press A */

  function delayVoyage(v, min) {
    if (!v || !min) return;
    v.arrivalAt += min * 60000;
    v.remainingMs = Math.max(0, v.arrivalAt - now());
    try { Crew.save(); Crew.syncNow(); } catch (e) { }
  }
  function addGold(n) { try { Crew.addPersonal(n); } catch (e) { } }

  function autoResolve(v, i, why) {
    var e = EV[i], st = S.ev[v.id];
    st.done[i] = 1;
    var g;
    if (e.id === 'flotsam') {
      g = ri(20, 35); addGold(g); guildXp('merchant', 8); if (Extras.giveCurseChest && Math.random() < 0.12) Extras.giveCurseChest();
      if (window.Ammo && Ammo.add) Ammo.add(1);
      var fk = !!(window.Arc && Arc.addKeg && Math.random() < 0.15);
      if (fk) Arc.addKeg(1);
      recap(e.name, 'THE CREW HAULED IN DRIFTING SUPPLIES: +' + g + 'g AND +1 SPECIAL SHOT.' + (fk ? ' A FLOATING KEG WAS HOOKED AND STOWED IN THE NEST.' : '') + ' THE DETOUR COST ' + e.delay + ' MIN.' + (why ? ' (' + why + ')' : ''), g);
    } else if (e.id === 'squall') {
      if (window.Cmd && Cmd.bump) {
        Cmd.bump('hazard', 1);
        if (window.Arc && Arc.kegs && Arc.kegs() > 0) Cmd.bump('storm', 1);
      }
      guildXp('souls', 8);
      recap(e.name, 'THE CREW WEATHERED THE SQUALL. NO CARGO LOST. THE STORM COST ' + e.delay + ' MIN.' + (why ? ' (' + why + ')' : ''), 0);
    } else {
      g = ri(45, 80); addGold(g); guildXp('hoarders', 8);
      if (window.Cmd && Cmd.bump) Cmd.bump('wreck', 1);
      if (window.Ammo && Ammo.add) Ammo.add(1);
      var wk = !!(window.Arc && Arc.addKeg && Math.random() < 0.25);
      if (wk) Arc.addKeg(1);
      recap(e.name, 'THE CREW HAULED SALVAGE FROM THE FLOATING WRECK: +' + g + 'g AND +1 SPECIAL SHOT.' + (wk ? ' A POWDER KEG WAS SALVAGED FROM THE HOLD.' : '') + ' THE STOP COST ' + e.delay + ' MIN.' + (why ? ' (' + why + ')' : ''), g);
    }
    delayVoyage(v, e.delay);
    if (e.id === 'flotsam') S.flotsamAt = now();
    if (document.hidden === false) toast(e.name + ' PASSED - SEE THE CAPTAIN\'S LOG', 'teal');
    save();
  }

  function watching(g) {
    if (!g || g.state !== 'deck' || document.hidden) return null;
    var b = window.Crew && Crew.boarding();
    if (b) { var f = Crew.friendById(b.owner); return f && f.voyage && f.voyage.status === 'sailing' ? { v: f.voyage, mate: true } : null; }
    var v = Crew.voyage();
    return v && v.status === 'sailing' ? { v: v, mate: false } : null;
  }

  function scheduleTick(g) {
    if (M.mode === 'live') return;
    var t = now();
    /* the captain's own route: every due event resolves automatically unless the deck view is open */
    var v = window.Crew ? Crew.voyage() : null;
    if (v && v.status === 'sailing') {
      var st = S.ev[v.id];
      if (!st) {
        st = S.ev[v.id] = { done: {}, at: t };
        var keys = Object.keys(S.ev); if (keys.length > 8) delete S.ev[keys[0]];
      }
      var dur = v.durationMs || (v.arrivalAt - v.startedAt);
      var w = watching(g);
      for (var i = 0; i < EV.length; i++) {
        if (st.done[i]) continue;
        if (t < v.startedAt + dur * EV[i].at) break;
        if (L.pending && L.pending.vid === v.id && L.pending.idx === i) {
          if (t > L.pending.until) { L.pending = null; autoResolve(v, i, 'MISSED'); }
        } else if (w && !w.mate && !L.pending && !M.mode) {
          L.pending = { vid: v.id, idx: i, until: t + LIVE_WINDOW, mate: false };
          sfx('ui'); toast(EV[i].name + '! PRESS [A]', 'gold');
        } else if (!L.pending) {
          autoResolve(v, i);
        }
        break;
      }
    }
    /* a First Mate watching the captain's deck can also play the live event (reward is theirs) */
    var w2 = watching(g);
    if (w2 && w2.mate && !L.pending && !M.mode) {
      var fv = w2.v, fd = fv.durationMs || (fv.arrivalAt - fv.startedAt);
      for (var j = 0; j < EV.length; j++) {
        var key = fv.id + ':' + j, at = fv.startedAt + fd * EV[j].at;
        if (S.mateDone[key] || t < at) continue;
        if (t - at > 90000) { S.mateDone[key] = 1; continue; }
        L.pending = { vid: fv.id, idx: j, until: t + LIVE_WINDOW, mate: true }; sfx('ui'); toast(EV[j].name + '! PRESS [A]', 'gold');
        break;
      }
    }
    if (L.pending && (!w2 || w2.v.id !== L.pending.vid) && !M.mode) {
      /* left the deck: the event resolves on its own */
      var pv = Crew.voyage();
      if (!L.pending.mate && pv && pv.id === L.pending.vid) autoResolve(pv, L.pending.idx, 'LEFT THE DECK');
      L.pending = null;
    }
  }

  /* ------------------------------------------------------------ provisions (cooked food buffs) */
  var PROV = {
    reef: { name: 'REEF FEAST', desc: '60% HP + OVERHEAL SHIELD IN SHORE STAGES' },
    fire: { name: 'CINDER PLATE', desc: '45S FIRE AND LAVA IMMUNITY IN THE CALDERA' },
    tempest: { name: 'STORM BANQUET', desc: 'FULL HP, DOUBLE OVERHEAL, +20% CANNON RELOAD IN SOS FIGHTS' },
    hearty: { name: 'SAILOR STEW', desc: '30% HP IN STAGES, 25% HULL IN SOS FIGHTS' }
  };
  function setProvision(kind, q) {
    if (!PROV[kind]) return;
    S.prov = { kind: kind, q: q, fire: 0 };
    toast('READY: ' + PROV[kind].name + (q < 1 ? ' (SEARED)' : ''), 'gold'); sfx('buy'); save();
    if (window.Frost) Frost.warm('A HOT MEAL WARMS YOU THROUGH');
  }
  function fireImmune() { return !!(S.prov && S.prov.kind === 'fire' && S.prov.fire > 0); }
  function onStageStart(region) {
    var p = S.prov; if (!p) return;
    if (p.kind === 'reef') {
      Stages.boost(0.6 * p.q, p.q >= 1 ? 1 : 0); toast('REEF FEAST: HEALED + SHIELD', 'green'); S.prov = null;
    } else if (p.kind === 'hearty') {
      Stages.boost(0.3 * p.q, 0); toast('SAILOR STEW: HEALED', 'green'); S.prov = null;
    } else if (p.kind === 'fire' && region === 'roar' && !p.fire) {
      p.fire = 45 * p.q + 0.01; toast('FIRE IMMUNITY 45 SECONDS', 'gold');
    }
    save();
  }
  function onBattleStart(v) {
    var p = S.prov; M.naval = null;
    if (!p || !v) return;
    if (p.kind === 'tempest') {
      Crew.repair(v.id, 9999); S.absorb = Math.round(40 * p.q); M.naval = { reload: p.q >= 1 ? 0.8 : 0.9 };
      toast('STORM BANQUET: FULL HULL + SHIELD', 'green'); S.prov = null;
    } else if (p.kind === 'hearty') {
      Crew.repair(v.id, Math.round(25 * p.q)); toast('SAILOR STEW: HULL MENDED', 'green'); S.prov = null;
    }
    save();
  }
  function onBattleEnd() { M.naval = null; S.absorb = 0; }
  function absorbHull(n) {
    if (S.absorb <= 0) return n;
    var a = Math.min(S.absorb, n); S.absorb -= a; return n - a;
  }
  function reloadMul() { return M.naval ? M.naval.reload : 1; }
  function onMonsterSlain(type) {
    if (type) { S.bestiary = S.bestiary || {}; S.bestiary[type] = (S.bestiary[type] | 0) + 1; save(); }
    var shots = type === 'kraken' ? 3 : type === 'megalodon' ? 2 : 1;
    if (window.Ammo && Ammo.add) {
      Ammo.add(shots);
      toast('SALVAGED ' + shots + ' SPECIAL SHOT' + (shots === 1 ? '' : 'S'), 'gold');
    }
    if (type !== 'megalodon' && type !== 'kraken') return;
    var id = type === 'kraken' ? 'steakK' : 'steakM';
    addItem({ kind: 'steak', id: id, val: type === 'kraken' ? 220 : 140, cook: 0 });
    toast('+1 ' + (type === 'kraken' ? 'KRAKEN' : 'MEGALODON') + ' STEAK', 'gold');
    Crew.logLine('A ' + type.toUpperCase() + ' STEAK WENT INTO THE HOLD.');
  }
  function addItem(e) {
    if (S.bag.length >= 48) { toast('THE HOLD IS FULL', 'red'); return false; }
    S.bag.push(e); save(); return true;
  }

  /* ------------------------------------------------------------ screen manager */
  var M = { mode: null, prev: 'play', hot: [], tab: 0, naval: null, t: 0, mods: {}, scroll: 0, sel: 0 };
  function register(name, mod) { M.mods[name] = mod; }
  function open(mode, opt) {
    var g = G(); if (!g) return;
    if (!M.mode) M.prev = g.state === 'extra' ? 'play' : g.state;
    M.mode = mode; M.t = 0; M.opt = opt || {};
    g.state = 'extra'; g.deckHold = false;
    if (mode === 'galley') markFlag('galley');
    var mod = M.mods[mode];
    if (mod && mod.open) mod.open(M.opt);
    sfx('ui');
  }
  function close(toState) {
    var g = G(); if (!g) return;
    if (arenaOn()) { try { Minigame.close(); } catch (e) { } }
    var mod = M.mods[M.mode]; if (mod && mod.close) mod.close();
    var wasDeck = M.prev === 'deck';
    M.mode = null; M.hot = [];
    g.state = toState || M.prev || 'play';
    if (g.state === 'extra') g.state = 'play';
    /* resume cleanly: real-time voyage math catches up from Date.now(), while the visual
       camera snaps back onto the sloop so a menu never strands the player on open water */
    if (window.Expedition && Expedition.tick) Expedition.tick(0);
    if (g.state === 'play' && g.mode === 'sail' && g.sloop && g.cam) {
      g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    }
    if (wasDeck) g.deckHold = false;
    sfx('ui');
  }
  function active() { return !!M.mode; }
  function mod() { return M.mods[M.mode]; }
  function overWorld() { var m = mod(); return !!(m && m.overWorld); }
  /* Menus opened while watching a voyage or sailing freeze the visual world and the
     wall-clock-driven sloop position. Timestamps stay Date.now()-based and catch up on close. */
  function freezesVoyage() {
    if (!M.mode) return false;
    if (M.prev === 'deck') return true;
    var g = G();
    return !!(g && M.prev === 'play' && g.mode === 'sail');
  }

  /* ---- hub: LOG / BAG / DEX / GUILDS / PETS ---- */
  var TABS = ['LOG', 'BAG', 'DEX', 'GUILDS', 'PETS', 'JOURNAL', 'STORY'];
  function openHub(tab) {
    M.tab = tab === undefined ? 0 : tab; M.scroll = 0; M.mguild = null;
    open('hub');
    if (M.tab === 0) S.unseen = 0;
  }
  function openRecap() { open('recap'); }
  function fmtAgo(t) {
    var s = Math.max(0, Math.round((now() - t) / 1000));
    if (s < 90) return s + 'S AGO';
    if (s < 5400) return Math.round(s / 60) + ' MIN AGO';
    return Math.round(s / 3600) + ' H AGO';
  }
  function wrapLines(txt, n) { return Art.wrap ? Art.wrap(txt, n) : [txt]; }

  /* Full-height mobile guild ledger: tabs, four guild cards, legend strip and a thumb CLOSE plate.
     Replaces the letterboxed 480x320 cabinet so the guild panel fills the phone screen. */
  function drawGuildMobile(ctx, g) {
    var hot = [], V = window.Viewport, vw = V.w, vh = V.h, port = V.portrait;
    var P = V.PAL;
    R(ctx, 0, 0, vw, vh, P.panel || '#101820');
    for (var gy = 0; gy < vh; gy += 12) R(ctx, 0, gy, vw, 1, '#151a1d');
    for (var gx = 0; gx < vw; gx += 48) R(ctx, gx, 0, 1, vh, '#151a1d');
    R(ctx, 0, 0, vw, 4, P.ink || '#0b1014'); R(ctx, 0, vh - 4, vw, 4, P.ink || '#0b1014');
    function gT(s, x, y, col, align, scale, shadow) {
      Art.text(ctx, s, x, y, { color: col || 'bone', align: align, scale: scale || 2, shadow: shadow === undefined ? 'dark' : shadow });
    }
    function gBtn(x, y, w, h, label, col, fn, on) {
      Art.panel(ctx, x, y, w, h, 'hud');
      if (on) {
        R(ctx, x + 1, y + 1, w - 2, 2, P.brass || '#d4a84f'); R(ctx, x + 1, y + h - 3, w - 2, 2, P.brass || '#d4a84f');
        R(ctx, x + 1, y + 1, 2, h - 2, P.brass || '#d4a84f'); R(ctx, x + w - 3, y + 1, 2, h - 2, P.brass || '#d4a84f');
      }
      var chars = Math.max(4, Math.floor((w - 14) / 12));
      gT(Viewport.clipText(label, chars), x + w / 2, y + Math.round((h - 14) / 2), col || (on ? 'brass' : 'bone'), 'center', 2);
      hot.push({ x: x, y: y, w: w, h: h, fn: fn });
    }
    /* tab strip: two rows on portrait, one row on landscape, all seven tabs reachable */
    var tabs = ['LOG', 'BAG', 'DEX', 'GUILDS', 'PETS', 'JOURNAL', 'STORY'];
    function tabBtn(i, x, y, w, h) {
      var on = i === M.tab;
      Art.panel(ctx, x, y, w, h, on ? 'parch' : 'hud');
      if (on) { R(ctx, x + 1, y + 1, w - 2, 2, P.brass || '#d4a84f'); R(ctx, x + 1, y + h - 3, w - 2, 2, P.brass || '#d4a84f'); }
      gT(Viewport.clipText(tabs[i] + (i === 0 && S.unseen ? ' ' + S.unseen : ''), Math.max(4, Math.floor((w - 10) / 12))), x + w / 2, y + Math.round((h - 14) / 2), on ? 'ink' : 'gold', 'center', 2, on ? null : 'dark');
      hot.push({ x: x, y: y, w: w, h: h, fn: function () { M.tab = i; M.scroll = 0; sfx('ui'); if (i === 0) S.unseen = 0; } });
    }
    var top;
    if (port) {
      var tw1 = Math.floor((vw - 16 - 18) / 4), tw2 = Math.floor((vw - 16 - 12) / 3);
      for (var t1 = 0; t1 < 4; t1++) tabBtn(t1, 8 + t1 * (tw1 + 6), 8, tw1, 34);
      for (var t2 = 0; t2 < 3; t2++) tabBtn(t2 + 4, 8 + t2 * (tw2 + 6), 46, tw2, 34);
      top = 90;
    } else {
      var twL = Math.floor((vw - 16 - 36) / 7);
      for (var tl = 0; tl < 7; tl++) tabBtn(tl, 8 + tl * (twL + 6), 6, twL, 32);
      top = 44;
    }
    function owns(id) { try { return !!(Crew.S.cos && Crew.S.cos.owned && Crew.S.cos.owned[id]); } catch (e) { return false; } }
    if (M.mguild) {
      /* milestone detail */
      var gd = GUILDS.filter(function (q) { return q.id === M.mguild; })[0] || GUILDS[0];
      var lv = levelOf(gd.id), xp = S.xp[gd.id] | 0;
      if (port) {
        Art.panel(ctx, 8, top, 464, 58, 'hud');
        gT(gd.name + ' MILESTONES', 240, top + 10, 'brass', 'center', 2);
        gT('LEVEL ' + lv + '   ' + xp + ' XP   PERK x' + guildPerk(gd.id).toFixed(2), 240, top + 34, 'steel', 'center', 2);
        var my = top + 70;
        [10, 25, 50].forEach(function (L) {
          var ids = milestoneRewards(gd.id, L), got = ids.length && owns(ids[0]);
          Art.panel(ctx, 8, my, 464, 142, got ? 'dark' : 'hud');
          gT('LEVEL ' + L + '  ' + titleAt(gd.id, L) + (got ? '  EARNED' : lv >= L ? '  READY' : '  LOCKED'), 20, my + 10, got ? 'green' : 'brass', 'left', 2);
          var names = ids.map(function (id) { try { return CosmeticItemName(id); } catch (e) { return id; } });
          wrapLines(names.join('  /  '), 34).slice(0, 2).forEach(function (ln, k) { gT(ln, 20, my + 38 + k * 22, got ? 'teal' : 'bone', 'left', 2); });
          gT(L === 50 ? 'ALSO +10% GUILD PAYOUT + LEGEND POINT' : L === 25 ? 'ALSO +5% GUILD PAYOUT' : 'COAT + HAT + SAIL MOTIF', 20, my + 104, 'steel', 'left', 2);
          my += 150;
        });
        if (window.Portraits) gBtn(8, vh - 76, 224, 66, 'TALK', 'brass', function () { Portraits.talkGuild(gd.id); });
        gBtn(240, vh - 76, 232, 66, 'BACK', 'bone', function () { M.mguild = null; sfx('ui'); });
      } else {
        Art.panel(ctx, 8, top, vw - 16, 38, 'hud');
        gT(gd.name + ' MILESTONES', 18, top + 11, 'brass', 'left', 2);
        gT('LV ' + lv + '  ' + xp + ' XP  PERK x' + guildPerk(gd.id).toFixed(2), vw - 18, top + 11, 'steel', 'right', 2);
        var cw = Math.floor((vw - 16 - 12) / 3), cy = top + 46;
        [10, 25, 50].forEach(function (L, ci) {
          var ids = milestoneRewards(gd.id, L), got = ids.length && owns(ids[0]);
          var cx = 8 + ci * (cw + 6);
          Art.panel(ctx, cx, cy, cw, 176, got ? 'dark' : 'hud');
          gT('LV ' + L + ' ' + titleAt(gd.id, L), cx + 10, cy + 10, got ? 'green' : 'brass', 'left', 2);
          gT(got ? 'EARNED' : lv >= L ? 'READY' : 'LOCKED', cx + cw - 10, cy + 10, got ? 'green' : 'steel', 'right', 2);
          var names = ids.map(function (id) { try { return CosmeticItemName(id); } catch (e) { return id; } });
          wrapLines(names.join('  /  '), Math.max(10, Math.floor((cw - 20) / 12))).slice(0, 3).forEach(function (ln, k) { gT(ln, cx + 10, cy + 38 + k * 22, got ? 'teal' : 'bone', 'left', 2); });
          gT(L === 50 ? '+10% PAYOUT + LEGEND' : L === 25 ? '+5% GUILD PAYOUT' : 'COAT + HAT + SAIL', cx + 10, cy + 140, 'steel', 'left', 2);
        });
        if (window.Portraits) gBtn(8, vh - 62, 180, 50, 'TALK', 'brass', function () { Portraits.talkGuild(gd.id); });
        gBtn(vw - 188, vh - 62, 180, 50, 'BACK', 'bone', function () { M.mguild = null; sfx('ui'); });
      }
      return hot;
    }
    /* guild list */
    if (port) {
      Art.panel(ctx, 8, top, 464, 34, 'hud');
      gT("ATHENA'S STANDING", 20, top + 10, 'brass', 'left', 2);
      gT('LV 50 = LEGEND', 460, top + 10, 'steel', 'right', 2);
      var y = top + 42;
      for (var i = 0; i < GUILDS.length; i++) {
        var gd2 = GUILDS[i], lv2 = levelOf(gd2.id), xp2 = S.xp[gd2.id] | 0;
        Art.panel(ctx, 8, y, 464, 160, 'hud');
        gT(gd2.name, 20, y + 12, gd2.col, 'left', 2);
        gT('LV ' + lv2 + (lv2 >= MAXLV ? ' MAX' : ''), 460, y + 12, lv2 >= MAXLV ? 'brass' : 'bone', 'right', 2);
        var lo = need(lv2), hi = lv2 >= MAXLV ? lo + 1 : need(lv2 + 1);
        var f = lv2 >= MAXLV ? 1 : (xp2 - lo) / (hi - lo);
        R(ctx, 20, y + 42, 440, 12, '#0c141c'); R(ctx, 22, y + 44, 436, 8, '#22303e');
        R(ctx, 22, y + 44, Math.max(2, Math.round(436 * clamp(f, 0, 1))), 8, lv2 >= MAXLV ? '#f9c74f' : '#52b788');
        for (var d = 1; d < 10; d++) R(ctx, 20 + Math.round(44 * d), y + 44, 1, 8, '#0c141c');
        gT(xp2 + ' XP' + (lv2 < MAXLV ? '   NEXT ' + hi : ''), 20, y + 62, 'steel', 'left', 2);
        var got2 = 0;
        [10, 25, 50].forEach(function (L) { var ids = milestoneRewards(gd2.id, L); if (ids.length && owns(ids[0])) got2++; });
        var nm2 = nextMilestone(gd2.id);
        (function (gid, got, nm) {
          if (window.Portraits) gBtn(20, y + 96, 150, 50, 'TALK', 'brass', function () { Portraits.talkGuild(gid); });
          gBtn(178, y + 96, 294, 50, 'REWARDS ' + got + '/3', nm && !got ? 'brass' : 'teal', function () { M.mguild = gid; sfx('ui'); });
        })(gd2.id, got2, nm2);
        y += 168;
      }
      var n2 = maxedGuilds();
      Art.panel(ctx, 8, y, 464, 112, S.legend.unlocked ? 'parch' : 'hud');
      if (S.legend.unlocked) {
        gT('PIRATE LEGEND - ROYAL COAT OWNED', 20, y + 12, 'ink', 'left', 2, null);
        gT('TAKE THE K-11 TAVERN STAIRS TO THE GROTTO', 20, y + 38, 'brown', 'left', 2, null);
        gT('LEGEND RUNS ' + S.legend.runs + '   PAYOUT x' + guildPerk('hoarders').toFixed(2), 20, y + 64, 'ink', 'left', 2, null);
      } else {
        gT('LEGEND ' + n2 + '/3 GUILDS AT LV 50', 20, y + 12, 'brass', 'left', 2);
        gT('LV 10/25/50: COAT, HAT, SAIL MOTIF', 20, y + 38, 'teal', 'left', 2);
        gT('LV 25 +5%   LV 50 +10% + LEGEND', 20, y + 64, 'steel', 'left', 2);
      }
      gBtn(8, vh - 76, 464, 66, 'CLOSE', 'brass', function () { close(); }, true);
    } else {
      var cw2 = Math.floor((vw - 16 - 8) / 2);
      for (var j = 0; j < GUILDS.length; j++) {
        var gdL = GUILDS[j], lvL = levelOf(gdL.id), xpL = S.xp[gdL.id] | 0;
        var cxL = 8 + (j % 2) * (cw2 + 8), cyL = top + Math.floor(j / 2) * 106;
        Art.panel(ctx, cxL, cyL, cw2, 100, 'hud');
        gT(gdL.name, cxL + 10, cyL + 8, gdL.col, 'left', 2);
        gT('LV ' + lvL + (lvL >= MAXLV ? ' MAX' : ''), cxL + cw2 - 10, cyL + 8, lvL >= MAXLV ? 'brass' : 'bone', 'right', 2);
        var loL = need(lvL), hiL = lvL >= MAXLV ? loL + 1 : need(lvL + 1);
        var fL = lvL >= MAXLV ? 1 : (xpL - loL) / (hiL - loL);
        R(ctx, cxL + 10, cyL + 30, cw2 - 20, 8, '#0c141c'); R(ctx, cxL + 11, cyL + 31, cw2 - 22, 6, '#22303e');
        R(ctx, cxL + 11, cyL + 31, Math.max(2, Math.round((cw2 - 22) * clamp(fL, 0, 1))), 6, lvL >= MAXLV ? '#f9c74f' : '#52b788');
        gT(xpL + ' XP' + (lvL < MAXLV ? '  NEXT ' + hiL : ''), cxL + 10, cyL + 42, 'steel', 'left', 2);
        var gotL = 0;
        [10, 25, 50].forEach(function (L) { var ids = milestoneRewards(gdL.id, L); if (ids.length && owns(ids[0])) gotL++; });
        var nmL = nextMilestone(gdL.id);
        (function (gid, got, nm, bx, by, bw) {
          if (window.Portraits) gBtn(bx, by, 96, 38, 'TALK', 'brass', function () { Portraits.talkGuild(gid); });
          gBtn(bx + 102, by, bw - 102, 38, 'REWARDS ' + got + '/3', nm && !got ? 'brass' : 'teal', function () { M.mguild = gid; sfx('ui'); });
        })(gdL.id, gotL, nmL, cxL + 10, cyL + 56, cw2 - 20);
      }
      var nL = maxedGuilds();
      Art.panel(ctx, 8, 252, vw - 16, 60, S.legend.unlocked ? 'parch' : 'hud');
      if (S.legend.unlocked) {
        gT('PIRATE LEGEND - ROYAL COAT OWNED', 18, 260, 'ink', 'left', 2, null);
        gT('LEGEND RUNS ' + S.legend.runs + '   PAYOUT x' + guildPerk('hoarders').toFixed(2), 18, 282, 'brown', 'left', 2, null);
      } else {
        gT('LEGEND ' + nL + '/3 GUILDS AT LV 50', 18, 260, 'brass', 'left', 2);
        gT('LV 25 +5%   LV 50 +10% + LEGEND', 18, 282, 'steel', 'left', 2);
      }
      gBtn(vw - 168, 256, 160, 52, 'CLOSE', 'brass', function () { close(); }, true);
    }
    return hot;
  }

  /* v254 native portrait hub tabs (BAG / DEX / PETS): full-width shell content with thumb-sized
     buttons instead of a clipped 480x320 tab body inside the phone window. */
  var bagPage = 0, dexPage = 0, petSel = 0;
  function hubBtn(ctx, hot, x, y, w, h, label, fn, opt) {
    opt = opt || {};
    var on = opt.enabled !== false;
    Art.panel(ctx, x, y, w, h, 'hud');
    if (opt.on) { R(ctx, x + 1, y + 1, w - 2, 2, '#d4a84f'); R(ctx, x + 1, y + h - 3, w - 2, 2, '#d4a84f'); }
    var chars = Math.max(4, Math.floor((w - 14) / 12));
    Art.text(ctx, Viewport.clipText(label, chars), x + w / 2, y + Math.round((h - 14) / 2), {
      color: on ? (opt.col || (opt.on ? 'brass' : 'bone')) : 'grey', align: 'center', scale: 2, shadow: 'dark'
    });
    if (on) hot.push({ x: x, y: y, w: w, h: h, fn: fn });
  }
  var BAG_COOK = ['RAW', 'SEARED', 'PERFECT', 'BURNT'], BAG_MUL = [1, 1.25, 1.75, 0.1];
  function bagItemValue(e) { return Math.round((e.val || 0) * BAG_MUL[e.cook | 0 || 0]); }
  function drawBagMobile(ctx, g, x, y, cw, bottom) {
    var hot = [], S = Extras.S(), list = S.bag, F = window.Fishing;
    var post = F && F.nearSeapost ? F.nearSeapost() : false;
    var totalV = 0; for (var tv = 0; tv < list.length; tv++) totalV += bagItemValue(list[tv]);
    var headH = 44, barH = 64;
    Art.panel(ctx, x, y, cw, headH - 4, 'hud');
    Art.text(ctx, Viewport.clipText('FISH BAG ' + list.length + '/48', Math.floor((cw * 0.45 - 12) / 12)), x + 10, y + 5, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, Viewport.clipText(post ? 'SEAPOST IN REACH' : 'NO SEAPOST NEARBY', 18), x + cw - 10, y + 5, { color: post ? 'green' : 'grey', align: 'right', scale: 2, shadow: 'dark' });
    var pv = S.prov, pvm = pv && Extras.PROV ? Extras.PROV[pv.kind] : null;
    Art.text(ctx, Viewport.clipText(pvm ? 'READY: ' + pvm.name : 'NO MEAL READY', 36), x + 10, y + 26, { color: pvm ? 'green' : 'steel', scale: 1, shadow: 'dark' });
    var rowsTop = y + headH, rowH = 78, gap = 4, barY = bottom - barH;
    var per = Math.max(1, Math.floor((barY - 6 - rowsTop) / (rowH + gap)));
    var maxStart = Math.max(0, Math.floor(Math.max(0, list.length - 1) / per) * per);
    var start = Math.max(0, Math.min(maxStart, Math.floor(bagPage / per) * per));
    bagPage = start;
    for (var i = start; i < Math.min(list.length, start + per); i++) {
      var e = list[i], ry = rowsTop + (i - start) * (rowH + gap), pk = F && F.provKind ? F.provKind(e) : null;
      Art.panel(ctx, x, ry, cw, rowH, 'dark');
      if (e.kind === 'fish' && F && F.BY && F.BY[e.id] && window.FishFx) FishFx.drawFish(ctx, x + 32, ry + Math.floor(rowH / 2), F.BY[e.id], e.tr, false, 0, 0.9);
      else { R(ctx, x + 20, ry + Math.floor(rowH / 2) - 10, 20, 20, '#14100c'); R(ctx, x + 22, ry + Math.floor(rowH / 2) - 8, 16, 16, e.kind === 'fruit' ? '#e85d04' : e.kind === 'bomb' ? '#2a2a33' : '#8a3f1f'); }
      var bw = 74, bh = 60, eatX = x + cw - bw - 6, sellX = eatX - bw - 6;
      var nameW = Math.max(60, sellX - (x + 64) - 8);
      var nm = (F && F.itemName) ? F.itemName(e) : (e.name || e.id || 'CATCH');
      Art.text(ctx, Viewport.clipText(nm, Math.max(6, Math.floor(nameW / 12))), x + 64, ry + 12, { color: e.tr ? 'gold' : 'bone', scale: 2, shadow: 'dark' });
      var line2 = BAG_COOK[e.cook | 0 || 0] + (e.size ? ' ' + e.size + 'CM' : '') + '  ' + bagItemValue(e) + 'G';
      Art.text(ctx, Viewport.clipText(line2, Math.max(8, Math.floor(nameW / 6))), x + 64, ry + 44, { color: e.cook === 2 ? 'green' : e.cook === 3 ? 'red' : 'steel', scale: 1, shadow: 'dark' });
      (function (en, pkind, canEat, sx, sy) {
        hubBtn(ctx, hot, sx, sy, bw, bh, 'SELL', function () {
          if (!F.nearSeapost()) { sfx('error'); toast('SAIL TO A SEAPOST TO SELL', 'red'); return; }
          F.sellEntries([en]);
        }, { enabled: post, col: 'gold' });
        hubBtn(ctx, hot, sx + bw + 6, sy, bw, bh, 'EAT', function () {
          if (!canEat) { sfx('error'); toast('COOK IT IN THE GALLEY FIRST', 'red'); return; }
          Extras.setProvision(pkind, en.cook === 2 ? 1 : 0.5);
          S.bag = S.bag.filter(function (q) { return q !== en; }); Extras.save();
        }, { enabled: canEat, col: 'green' });
      })(e, pk, !!pk && (e.cook | 0) >= 1 && e.cook !== 3, sellX, ry + Math.floor((rowH - bh) / 2));
    }
    if (!list.length) {
      Art.panel(ctx, x, rowsTop, cw, 86, 'hud');
      Art.text(ctx, 'THE HOLD IS EMPTY', x + 12, rowsTop + 16, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText('CAST A LINE FROM THE RAIL.', Math.floor((cw - 24) / 12)), x + 12, rowsTop + 46, { color: 'steel', scale: 2, shadow: 'dark' });
    }
    var pages = Math.max(1, Math.ceil(list.length / per)), pg = Math.floor(start / per);
    if (list.length) hubBtn(ctx, hot, x, barY, Math.max(140, cw - 190), barH, 'SELL ALL ' + totalV + 'G', function () {
      if (!F.nearSeapost()) { sfx('error'); toast('SAIL TO A SEAPOST TO SELL', 'red'); return; }
      F.sellEntries(S.bag.slice());
    }, { enabled: post && list.length > 0, col: 'gold' });
    if (pages > 1) {
      hubBtn(ctx, hot, x + cw - 184, barY, 88, barH, 'PREV', function () { bagPage = Math.max(0, (pg - 1) * per); sfx('ui'); }, { enabled: pg > 0 });
      hubBtn(ctx, hot, x + cw - 88, barY, 88, barH, 'NEXT', function () { bagPage = Math.min(list.length - 1, (pg + 1) * per); sfx('ui'); }, { enabled: pg < pages - 1 });
    }
    return hot;
  }
  function drawDexMobile(ctx, g, x, y, cw, bottom) {
    var hot = [], S = Extras.S(), F = window.Fishing, list = F && F.SPECIES ? F.SPECIES : [];
    var caught = 0; for (var q = 0; q < list.length; q++) if (S.dex[list[q].id]) caught++;
    var headH = 44, cols = 2, cg = 6;
    Art.panel(ctx, x, y, cw, headH - 4, 'hud');
    Art.text(ctx, Viewport.clipText("ANGLER'S JOURNAL " + caught + '/' + list.length, Math.floor((cw - 20 - 96) / 12)), x + 10, y + 5, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, '* TROPHY CAUGHT', x + cw - 10, y + 9, { color: 'gold', align: 'right', scale: 1, shadow: 'dark' });
    var rowsTop = y + headH, barH = 64, barY = bottom - barH;
    var cardW = Math.floor((cw - cg * (cols - 1)) / cols), cardH = 124;
    var rows = Math.max(1, Math.floor((barY - 6 - rowsTop + cg) / (cardH + cg))), per = rows * cols;
    var maxStart = Math.max(0, Math.floor(Math.max(0, list.length - 1) / per) * per);
    var start = Math.max(0, Math.min(maxStart, Math.floor(dexPage / per) * per));
    dexPage = start;
    for (var i = 0; i < per; i++) {
      var sp = list[start + i]; if (!sp) break;
      var cx = x + (i % cols) * (cardW + cg), cy = rowsTop + Math.floor(i / cols) * (cardH + cg), d = S.dex[sp.id];
      Art.panel(ctx, cx, cy, cardW, cardH, d ? 'dark' : 'hud');
      if (d) {
        if (window.FishFx) FishFx.drawFish(ctx, cx + Math.floor(cardW / 2), cy + Math.floor(cardH * 0.42), sp, false, false, Extras.util.M.t, 1);
        Art.text(ctx, Viewport.clipText(sp.name, Math.max(6, Math.floor((cardW - 12) / 12))), cx + 6, cy + cardH - 34, { color: 'bone', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.clipText('x' + d.n + (d.tr ? ' *' : '') + ' ' + ((F.REGION_NAME && F.REGION_NAME[sp.region]) || ''), Math.max(8, Math.floor((cardW - 12) / 6))), cx + 6, cy + cardH - 14, { color: 'steel', scale: 1, shadow: 'dark' });
      } else {
        if (window.FishFx) FishFx.drawFish(ctx, cx + Math.floor(cardW / 2), cy + Math.floor(cardH * 0.42), sp, false, false);
        R(ctx, cx + 1, cy + 1, cardW - 2, Math.floor(cardH * 0.64), 'rgba(20,30,42,.86)');
        Art.text(ctx, '???', cx + Math.floor(cardW / 2), cy + Math.floor(cardH * 0.24), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.clipText((F.REGION_NAME && F.REGION_NAME[sp.region]) || '', Math.max(6, Math.floor((cardW - 12) / 12))), cx + 6, cy + cardH - 34, { color: 'steel', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'NOT YET CAUGHT', cx + 6, cy + cardH - 14, { color: 'grey', scale: 1, shadow: 'dark' });
      }
    }
    var pages = Math.max(1, Math.ceil(list.length / per)), pg = Math.floor(start / per);
    if (pages > 1) {
      hubBtn(ctx, hot, x + cw - 184, barY, 88, barH, 'PREV', function () { dexPage = Math.max(0, (pg - 1) * per); sfx('ui'); }, { enabled: pg > 0 });
      hubBtn(ctx, hot, x + cw - 88, barY, 88, barH, 'NEXT', function () { dexPage = Math.min(list.length - 1, (pg + 1) * per); sfx('ui'); }, { enabled: pg < pages - 1 });
      Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages, x + 10, barY + Math.floor((barH - 14) / 2), { color: 'steel', scale: 2, shadow: 'dark' });
    }
    return hot;
  }
  function drawPetsMobile(ctx, g, x, y, cw, bottom) {
    var hot = [], S = Extras.S(), P = window.Pets, t = Extras.util.M.t;
    if (!P) return hot;
    var sps = P.SPECIES, VAR_PRICE = [0, 100, 200, 350];
    if (petSel >= sps.length) petSel = 0;
    var headH = 44, tabH = 60, gap = 6;
    Art.panel(ctx, x, y, cw, headH - 4, 'hud');
    Art.text(ctx, Viewport.clipText('SHIPBOARD PET EMPORIUM  ' + Crew.personal() + 'G', Math.floor((cw - 20) / 12)), x + 10, y + 5, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'PAID IN PERSONAL GOLD', x + 10, y + 26, { color: 'steel', scale: 1, shadow: 'dark' });
    var tabW = Math.floor((cw - gap * (sps.length - 1)) / sps.length), tabY = y + headH;
    for (var i = 0; i < sps.length; i++) {
      (function (ii) { hubBtn(ctx, hot, x + ii * (tabW + gap), tabY, tabW, tabH, sps[ii].name, function () { petSel = ii; sfx('ui'); }, { on: petSel === ii }); })(i);
    }
    var sp = sps[petSel], cols = 2, rows = 2, cg = 6;
    var areaTop = tabY + tabH + gap * 2, areaBot = bottom - 46;
    var cardW = Math.floor((cw - cg * (cols - 1)) / cols);
    var cardH = Math.min(200, Math.floor((areaBot - areaTop - cg * (rows - 1)) / rows));
    var gridH = cardH * rows + cg * (rows - 1), top0 = areaTop + Math.max(0, Math.floor((areaBot - areaTop - gridH) / 2) - 4);
    for (var v = 0; v < 4; v++) {
      var key = sp.id + ':' + v, cx = x + (v % cols) * (cardW + cg), cy = top0 + Math.floor(v / cols) * (cardH + cg);
      var has = !!S.pets.owned[key], act = S.pets.active === key, pr = sp.price + VAR_PRICE[v];
      Art.panel(ctx, cx, cy, cardW, cardH, act ? 'parch' : 'hud');
      ctx.save(); ctx.translate(cx + Math.floor(cardW / 2), cy + cardH - 116); ctx.scale(2, 2); P.draw(ctx, 0, 0, key, has || act ? 'dance' : 'sit', t + v, false); ctx.restore();
      Art.text(ctx, Viewport.clipText(sp.vars[v], Math.max(6, Math.floor((cardW - 12) / 12))), cx + Math.floor(cardW / 2), cy + cardH - 104, { color: act ? 'ink' : 'bone', align: 'center', scale: 2, shadow: act ? null : 'dark' });
      Art.text(ctx, has ? (act ? 'ON THE BOW' : 'OWNED') : pr + 'G', cx + Math.floor(cardW / 2), cy + cardH - 84, { color: act ? 'brown' : has ? 'green' : 'gold', align: 'center', scale: 2, shadow: act ? null : 'dark' });
      var bh = 60, by = cy + cardH - bh - 6, bw = cardW - 16;
      (function (kk, hh, aa, price) {
        hubBtn(ctx, hot, cx + 8, by, bw, bh, hh ? (aa ? 'REST ASHORE' : 'CHOOSE') : 'BUY', function () {
          if (hh) { S.pets.active = aa ? '' : kk; Extras.save(); sfx('ui'); toast(aa ? 'PET STAYS BELOW' : P.nameOf(kk) + ' IS YOUR SHIPMATE', 'gold'); }
          else {
            if (!Crew.spendPersonal(price)) { sfx('error'); toast('NOT ENOUGH PERSONAL GOLD', 'red'); return; }
            S.pets.owned[kk] = 1; S.pets.active = kk; Extras.save(); sfx('buy'); toast(P.nameOf(kk) + ' JOINS THE CREW', 'gold');
          }
        }, { col: hh ? 'green' : 'gold' });
      })(key, has, act, pr);
    }
    var cur = S.pets.active;
    Art.text(ctx, Viewport.clipText(cur ? 'SHIPMATE: ' + P.nameOf(cur) : 'NO SHIPMATE YET - PICK A CREW MATE ABOVE', Math.floor((cw - 16) / 6)), x + 8, areaBot + 14, { color: cur ? 'gold' : 'steel', scale: 1, shadow: 'dark' });
    return hot;
  }

  /* Phone shell for the Captain's Log hub: header with real numbers, tab buttons, one CLOSE.
     LOG / BAG / DEX / GUILDS / PETS / JOURNAL / STORY all draw native portrait pages. */
  function drawHubMobile(ctx, g) {
    var hot = [];
    var sh = Screens.shell(ctx, "CAPTAIN'S LOG", { tag: (S.unseen && M.tab !== 0) ? 'NEW ' + S.unseen : TABS[M.tab], tagCol: (S.unseen && M.tab !== 0) ? 'red' : 'steel', info: 'STORM-RUNNER REP ' + S.storm });
    sh.hot.forEach(function (h) { if (h.act === 'close') { h.fn = function () { close(); }; } hot.push(h); });
    var port = sh.port, x = sh.x, w = sh.w, y = sh.y;
    function pick(i) { return function () { M.tab = i; M.scroll = 0; sfx('ui'); if (i === 0) S.unseen = 0; }; }
    if (port) {
      var rows2 = [[0, 4], [4, 7]];
      rows2.forEach(function (r, ri) {
        var n = r[1] - r[0], tw = Math.floor((w - (n - 1) * 6) / n);
        for (var i = r[0]; i < r[1]; i++) {
          var tx = x + (i - r[0]) * (tw + 6), ty = y + ri * 64;
          Screens.btn(ctx, TABS[i], tx, ty, tw, 60, M.tab === i);
          hot.push({ x: tx, y: ty, w: tw, h: 60, fn: pick(i) });
        }
      });
      y += 132;
    } else {
      /* landscape rail: two columns so every tab clears 44 CSS px and stays clear of CLOSE.
         Left column fits the long labels (GUILDS / JOURNAL / STORY), right column the short ones. */
      var longTabs = [3, 5, 6], shortTabs = [0, 1, 2, 4], rx0 = sh.rail.x, ry0 = sh.rail.y;
      longTabs.forEach(function (ti2, ri2) {
        var ty2 = ry0 + ri2 * 40;
        Screens.btn(ctx, TABS[ti2], rx0, ty2, 100, 38, M.tab === ti2);
        hot.push({ x: rx0, y: ty2, w: 100, h: 38, fn: pick(ti2) });
      });
      shortTabs.forEach(function (ti3, ri3) {
        var ty3 = ry0 + ri3 * 40;
        Screens.btn(ctx, TABS[ti3], rx0 + 104, ty3, 64, 38, M.tab === ti3);
        hot.push({ x: rx0 + 104, y: ty3, w: 64, h: 38, fn: pick(ti3) });
      });
    }
    var bottom = sh.y + sh.h, cw = w;
    if (M.tab === 0) {
      var list = S.recap, P = Viewport.PAL, cpl = Math.floor((cw - 28) / 12);
      var ph = 56, per, cardH = port ? 104 : 72;
      per = Math.max(1, Math.floor((bottom - y - (list.length > 1 ? ph + 8 : 0) + 6) / (cardH + 6)));
      if (!list.length) {
        Art.panel(ctx, x, y, cw, 76, 'hud');
        Art.text(ctx, 'NOTHING YET', x + 14, y + 12, { color: 'brass', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'SAIL A CREW VOYAGE.', x + 14, y + 40, { color: 'steel', scale: 2, shadow: 'dark' });
      }
      M.scroll = Math.max(0, Math.min(M.scroll, Math.max(0, list.length - 1)));
      var start = Math.floor(M.scroll / per) * per;
      for (var i = start; i < Math.min(list.length, start + per); i++) {
        var e = list[i];
        Art.panel(ctx, x, y, cw, cardH, 'parch');
        Art.text(ctx, Viewport.clipText(String(e.title).toUpperCase(), cpl - 12), x + 14, y + 8, { color: 'red', scale: 2, shadow: null });
        Art.text(ctx, fmtAgo(e.t).replace(' AGO', ''), x + cw - 12, y + 8, { color: 'ink', align: 'right', scale: 2, shadow: null });
        var maxL = port ? 3 : 2;
        var tl = wrapLines(String(e.text).toUpperCase(), cpl);
        if (tl.length > maxL) tl = tl.slice(0, maxL - 1).concat([Viewport.fitText(tl.slice(maxL - 1).join(' '), cw - 28, 2)]);
        tl.forEach(function (ln, kk) {
          Art.text(ctx, ln, x + 14, y + 30 + kk * 18, { color: 'ink', scale: 2, shadow: null });
        });
        y += cardH + 6;
      }
      if (list.length > per) {
        var py = bottom - ph, bw = Math.floor((cw - 12) / 3), pages = Math.ceil(list.length / per), pg = Math.floor(start / per);
        Screens.btn(ctx, 'PREV', x, py, bw, ph, false);
        hot.push({ x: x, y: py, w: bw, h: ph, fn: function () { M.scroll = Math.max(0, (pg - 1) * per); sfx('ui'); } });
        Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages, x + cw / 2, py + Math.round((ph - 14) / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        Screens.btn(ctx, 'NEXT', x + cw - bw, py, bw, ph, false);
        hot.push({ x: x + cw - bw, y: py, w: bw, h: ph, fn: function () { M.scroll = Math.min(list.length - 1, (pg + 1) * per); sfx('ui'); } });
      }
    } else if (M.tab === 5 && M.mods && M.mods.explore && M.mods.explore.drawJournalMobile) {
      var jh = M.mods.explore.drawJournalMobile(ctx, g, x, y, cw, bottom, M) || [];
      for (var ji = 0; ji < jh.length; ji++) hot.push(jh[ji]);
    } else if (M.tab === 6 && window.Story && Story.drawLogMobile) {
      var shl = Story.drawLogMobile(ctx, g, x, y, cw, bottom, M) || [];
      for (var si = 0; si < shl.length; si++) hot.push(shl[si]);
    } else if (port && M.tab === 1 && window.Fishing) {
      var bh1 = drawBagMobile(ctx, g, x, y, cw, bottom) || [];
      for (var b1 = 0; b1 < bh1.length; b1++) hot.push(bh1[b1]);
    } else if (port && M.tab === 2 && window.Fishing) {
      var dh1 = drawDexMobile(ctx, g, x, y, cw, bottom) || [];
      for (var d1 = 0; d1 < dh1.length; d1++) hot.push(dh1[d1]);
    } else if (port && M.tab === 4 && window.Pets) {
      var ph1 = drawPetsMobile(ctx, g, x, y, cw, bottom) || [];
      for (var p1 = 0; p1 < ph1.length; p1++) hot.push(ph1[p1]);
    } else {
      /* legacy tab body in a clipped window; its hotspots are shifted to match */
      var ox = port ? 0 : x - 14, oy = port ? y - 38 : y - 44, bh = [];
      ctx.save();
      ctx.beginPath(); ctx.rect(port ? 0 : x, y, port ? W : cw, bottom - y); ctx.clip();
      ctx.translate(ox, oy);
      var fn = [HUB.log, HUB.bag, HUB.dex, HUB.guilds, HUB.pets, HUB.journal, HUB.story][M.tab];
      fn(ctx, g, bh);
      ctx.restore();
      bh.forEach(function (h) { hot.push({ x: h.x + ox, y: h.y + oy, w: h.w, h: h.h, fn: h.fn, act: h.act }); });
    }
    return hot;
  }

  var HUB = {
    overWorld: true, thumbClose: true,
    draw: function (ctx, g, hot) {
      ctx.fillStyle = 'rgba(6,10,16,.80)'; ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 10, 8, 460, 304, 'wood');
      for (var i = 0; i < TABS.length; i++) {
        var on = i === M.tab, x = 18 + i * 64;
        Art.panel(ctx, x, 14, 61, 16, on ? 'parch' : 'dark');
        T(ctx, TABS[i] + (i === 0 && S.unseen ? ' (' + S.unseen + ')' : ''), x + 30, 19, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
        (function (ii) { hot.push({ x: x, y: 14, w: 61, h: 16, fn: function () { M.tab = ii; M.scroll = 0; sfx('ui'); if (ii === 0) S.unseen = 0; } }); })(i);
      }
      R(ctx, 18, 34, 444, 1, '#a9743f');
      var fn = [HUB.log, HUB.bag, HUB.dex, HUB.guilds, HUB.pets, HUB.journal, HUB.story][M.tab];
      fn(ctx, g, hot);
      btn(hot, ctx, 330, 290, 56, 16, 'CLOSE', function () { close(); });
    },
    log: function (ctx, g, hot) {
      T(ctx, "CAPTAIN'S LOG  -  ROUTE EVENTS AT 25%, 55%, 80%", 20, 40, 'teal');
      var list = S.recap, y = 54;
      if (!list.length) { T(ctx, 'NOTHING YET. SAIL A CREW VOYAGE.', 24, y + 8, 'grey'); }
      var per = 4, start = M.scroll;
      for (var i = start; i < Math.min(list.length, start + per); i++) {
        var e = list[i];
        Art.panel(ctx, 20, y, 440, 54, 'parch');
        T(ctx, e.title, 28, y + 6, 'ink', 'left', null);
        T(ctx, fmtAgo(e.t), 452, y + 6, 'brown', 'right', null);
        wrapLines(e.text, 66).slice(0, 3).forEach(function (ln, k) { T(ctx, ln, 28, y + 19 + k * 10, 'ink', 'left', null); });
        y += 58;
      }
      if (list.length > per) {
        btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { M.scroll = Math.max(0, M.scroll - per); sfx('ui'); }, { enabled: M.scroll > 0 });
        btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { M.scroll = Math.min(list.length - 1, M.scroll + per); sfx('ui'); }, { enabled: M.scroll + per < list.length });
      }
      T(ctx, 'STORM-RUNNER REP ' + S.storm, 96, 276, 'gold', 'left');
    },
    bag: function (ctx, g, hot) { var f = M.mods.fish; if (f) f.drawBag(ctx, g, hot, M); },
    dex: function (ctx, g, hot) { var f = M.mods.fish; if (f) f.drawDex(ctx, g, hot, M); },
    story: function (ctx, g, hot) { if (window.Story) Story.drawLog(ctx, g, hot); },
    journal: function (ctx, g, hot) { var f = M.mods.explore; if (f) f.drawJournal(ctx, g, hot, M); },
    pets: function (ctx, g, hot) { var p = M.mods.pets; if (p) p.drawShop(ctx, g, hot, M); },
    guilds: function (ctx, g, hot) {
      function owns(id) { try { return !!(Crew.S.cos && Crew.S.cos.owned && Crew.S.cos.owned[id]); } catch (e) { return false; } }
      if (M.mguild) return guildDetail(ctx, g, hot, M.mguild);
      T(ctx, "ATHENA'S FORTUNE STANDING  -  THREE GUILDS AT LEVEL 50", 20, 38, 'teal');
      for (var i = 0; i < GUILDS.length; i++) {
        var gd = GUILDS[i], y = 50 + i * 45, lv = levelOf(gd.id), xp = S.xp[gd.id] | 0;
        Art.panel(ctx, 18, y, 444, 41, 'dark');
        T(ctx, gd.name, 28, y + 5, gd.col, 'left');
        T(ctx, 'LV ' + lv + (lv >= MAXLV ? ' MAX' : ''), 394, y + 5, lv >= MAXLV ? 'gold' : 'white', 'right');
        if (window.Portraits) (function (gid) { btn(hot, ctx, 402, y + 2, 54, 13, 'TALK', function () { Portraits.talkGuild(gid); }); })(gd.id);
        var lo = need(lv), hi = lv >= MAXLV ? lo + 1 : need(lv + 1);
        var f = lv >= MAXLV ? 1 : (xp - lo) / (hi - lo);
        R(ctx, 28, y + 17, 426, 7, '#0c141c'); R(ctx, 29, y + 18, 424, 5, '#22303e');
        R(ctx, 29, y + 18, Math.max(1, Math.round(424 * clamp(f, 0, 1))), 5, lv >= MAXLV ? '#f9c74f' : '#52b788');
        for (var d = 1; d < 10; d++) R(ctx, 28 + Math.round(42 * d), y + 18, 1, 5, '#0c141c');
        T(ctx, xp + ' XP' + (lv < MAXLV ? '  NEXT ' + hi : ''), 28, y + 28, 'grey', 'left');
        var got = 0;
        [10, 25, 50].forEach(function (L) { var ids = milestoneRewards(gd.id, L); if (ids.length && owns(ids[0])) got++; });
        var nm = nextMilestone(gd.id);
        (function (gid, got) {
          btn(hot, ctx, 330, y + 25, 126, 14, 'REWARDS ' + got + '/3', function () { M.mguild = gid; sfx('ui'); }, { color: nm && !got ? 'gold' : 'teal' });
        })(gd.id, got);
      }
      var n = maxedGuilds();
      Art.panel(ctx, 18, 232, 444, 46, S.legend.unlocked ? 'parch' : 'dark');
      if (S.legend.unlocked) {
        T(ctx, 'PIRATE LEGEND  -  ROYAL COAT OWNED', 28, 240, 'ink', 'left', null);
        T(ctx, 'TAKE THE K-11 TAVERN STAIRS TO THE SPECTRAL GROTTO.', 28, 254, 'brown', 'left', null);
        T(ctx, 'LEGEND VOYAGES RUN ' + S.legend.runs + '   GUILD PAYOUT x' + guildPerk('hoarders').toFixed(2), 28, 268, 'ink', 'left', null);
      } else {
        T(ctx, 'LEGEND PROGRESS  ' + n + ' OF 3 GUILDS AT LEVEL 50', 28, 240, 'gold', 'left');
        T(ctx, 'MILESTONES AT LV 10 / 25 / 50 GIVE COAT + HAT + SAIL MOTIF.', 28, 254, 'teal', 'left');
        T(ctx, 'LV 25 +5% GUILD PAYOUT. LV 50 +10% AND COUNTS TO LEGEND.', 28, 268, 'grey', 'left');
      }
    },
    back: function () { if (M.mguild) { M.mguild = null; sfx('ui'); } else close(); }
  };
  function guildDetail(ctx, g, hot, gid) {
    var gd = GUILDS.filter(function (q) { return q.id === gid; })[0] || GUILDS[0];
    var lv = levelOf(gd.id), xp = S.xp[gd.id] | 0;
    function owns(id) { try { return !!(Crew.S.cos && Crew.S.cos.owned && Crew.S.cos.owned[id]); } catch (e) { return false; } }
    Art.panel(ctx, 18, 38, 444, 240, 'parch');
    T(ctx, gd.name + ' MILESTONES', 240, 46, 'ink', 'center', null);
    T(ctx, 'LEVEL ' + lv + '   ' + xp + ' XP   PERK x' + guildPerk(gd.id).toFixed(2) + ' PAYOUT' + (guildTitle(gd.id) ? '   ' + guildTitle(gd.id) : ''), 240, 58, 'brown', 'center', null);
    [10, 25, 50].forEach(function (L, i) {
      var y = 72 + i * 62, ids = milestoneRewards(gd.id, L), got = ids.length && owns(ids[0]);
      Art.panel(ctx, 28, y, 424, 56, got ? 'dark' : 'wood');
      T(ctx, 'LEVEL ' + L + '  ' + titleAt(gd.id, L) + (got ? '  EARNED' : lv >= L ? '  READY' : '  LOCKED'), 38, y + 5, got ? 'green' : 'gold', 'left', got ? 'dark' : null);
      var names = ids.map(function (id) { try { var it = CosmeticItemName(id); return it; } catch (e) { return id; } });
      Art.wrap(names.join('  /  '), 66).slice(0, 2).forEach(function (ln, k) { T(ctx, ln, 38, y + 18 + k * 11, got ? 'teal' : 'white', 'left', got ? 'dark' : null); });
      T(ctx, L === 50 ? 'ALSO +10% GUILD PAYOUT + LEGEND POINT' : L === 25 ? 'ALSO +5% GUILD PAYOUT' : 'COAT + HAT + SAIL MOTIF', 38, y + 43, 'grey', 'left', got ? 'dark' : null);
    });
    if (window.Portraits) btn(hot, ctx, 40, 250, 110, 18, 'TALK', function () { Portraits.talkGuild(gd.id); });
    btn(hot, ctx, 340, 250, 112, 18, 'BACK', function () { M.mguild = null; sfx('ui'); });
  }
  function CosmeticItemName(id) {
    if (!window.Cosmetics) return id;
    var it = Cosmetics.find(id);
    return it ? it.name : id;
  }

  /* Captain's Log Recap: voyage status, weather, stern-line catches, then the events that fired
     while the sail was backgrounded. Everything on one parchment page with a thumb-sized button. */
  function recapVoyage() {
    return window.Crew ? (Crew.voyage() || null) : null;
  }
  function recapDone() { S.unseen = 0; S.away = 0; save(); close('play'); }
  var RECAP = {
    thumbClose: true,
    overWorld: true,
    draw: function (ctx, g, hot) {
      ctx.fillStyle = 'rgba(6,10,16,.82)'; ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 30, 12, 420, 296, 'parch');
      T(ctx, "CAPTAIN'S LOG RECAP", 240, 22, 'ink', 'center', null);
      T(ctx, 'WHILE YOU WERE AWAY...', 240, 34, 'brown', 'center', null);
      var v = recapVoyage(), y = 52;
      var catches = (v && v.passiveCatchLog) || [];
      if (v) {
        var status, detail;
        if (v.arrivalLog && v.status !== 'sailing') {
          status = 'ANCHOR DOWN AT ' + v.arrivalLog.toName;
          detail = v.arrivalLog.minutes + ' MIN AT SEA, ' + (v.arrivalLog.cells || 0).toFixed(1) + ' CHART CELLS';
        } else if (v.status === 'landfall' || v.status === 'done') {
          status = 'LANDFALL AT ' + v.toName; detail = 'THE CREW AWAITS YOUR ORDERS';
        } else if (v.status === 'under_attack') {
          status = 'CREW SOS NEAR ' + v.toName; detail = 'MAN THE CANNONS FROM THE VOYAGE TABLE';
        } else {
          status = 'STILL SAILING TO ' + v.toName; detail = 'ETA ' + Crew.fmtMs(Crew.timeLeft(v)) + ' ON THE REAL CLOCK';
        }
        T(ctx, Viewport.clipText ? Viewport.clipText(status, 64) : status, 46, y, 'ink', 'left', null);
        T(ctx, detail, 46, y + 11, 'brown', 'left', null);
        T(ctx, 'WEATHER  ' + (v.weather || 'FAIR WINDS'), 46, y + 26, 'brown', 'left', null);
        var cn = catches.slice(-3).map(function (c) { return c.name; }).join(', ');
        T(ctx, 'STERN LINE  ' + catches.length + ' CATCH' + (catches.length === 1 ? '' : 'ES') + (cn ? ': ' + cn : ''), 46, y + 38, 'brown', 'left', null);
        y += 58;
      } else {
        T(ctx, 'NO VOYAGE UNDERWAY. FAIR WEATHER AT THE PIER.', 46, y, 'brown', 'left', null);
        y += 20;
      }
      R(ctx, 46, y - 4, 388, 1, '#a9743f');
      var list = S.recap.slice(0, Math.max(1, Math.min(3, S.unseen || 3)));
      if (!S.recap.length || !S.unseen) {
        T(ctx, S.recap.length ? 'NO NEW EVENTS SINCE YOUR LAST LOOK.' : 'A QUIET SEA. NOTHING HAPPENED.', 240, y + 8, 'ink', 'center', null);
      } else {
        list.forEach(function (e) {
          T(ctx, e.title + (e.gold ? '   +' + e.gold + 'g' : ''), 46, y + 2, 'ink', 'left', null);
          wrapLines(e.text, 64).slice(0, 2).forEach(function (ln, k) { T(ctx, ln, 46, y + 13 + k * 10, 'brown', 'left', null); });
          y += 36;
        });
        if (S.unseen > list.length) T(ctx, '+' + (S.unseen - list.length) + ' MORE IN THE LOOT HOLD LOG', 240, y + 2, 'brown', 'center', null);
      }
      btn(hot, ctx, 140, 250, 200, 56, 'AYE, CAPTAIN', recapDone);
    },
    A: recapDone,
    back: recapDone
  };

  /* ------------------------------------------------------------ live route events */
  var LIVE = { overWorld: false, st: null };
  function startLive() {
    var p = L.pending; if (!p) return false;
    var e = EV[p.idx];
    L.pending = null;
    open('live', { idx: p.idx, vid: p.vid, mate: p.mate });
    return true;
  }
  function liveSkyCols() { var h = new Date().getHours(); return h >= 19 || h < 6 ? ['#0b1220', '#13203a', '#1d3557', '#2c4f7a'] : ['#48cae4', '#7fd8ee', '#a8e6f4', '#caf0f8']; }
  function seaCols() { var h = new Date().getHours(); return h >= 19 || h < 6 ? ['#0f2a44', '#0d2238', '#0a1b2e', '#081523'] : ['#1f6f8b', '#1b6a86', '#175f7a', '#124f66']; }
  function waveRow(ctx, t, y, col, sp, w) {
    var bw = w || W;
    for (var x = -8; x < bw; x += 24) {
      var wx = Math.round(x + ((t * sp) % 24)), wy = y + Math.round(Math.sin((x + t * 20) * 0.05) * 1);
      R(ctx, wx, wy, 10, 1, col); R(ctx, wx + 3, wy - 1, 4, 1, col);
    }
  }

  LIVE.open = function (o) {
    var e = EV[o.idx], s = LIVE.st = { idx: o.idx, vid: o.vid, mate: o.mate, t: 0, phase: 'intro', res: null, got: [] };
    if (e.id === 'flotsam') {
      s.rx = 300; s.ry = 190; s.limit = 14; s.shots = 0; s.harp = null; s.items = [];
      for (var i = 0; i < 6; i++) { var f = makeFloat(i); f.y = floatY(f); s.items.push(f); }
    } else if (e.id === 'squall') {
      s.needle = 0; s.v = 0; s.zone = 0; s.limit = 18; s.need = 8; s.gust = rnd(0, 6); s.flash = 0;
    } else {
      s.limit = 15; s.px = 214; s.py = 222; s.dir = 'right'; s.frame = 0; s.anim = 0; s.dig = 0; s.found = 0; s.pouch = false;
      s.spots = [
        { x: 150, y: 208, got: false, v: ri(30, 55) },
        { x: 236, y: 196, got: false, v: ri(30, 55) },
        { x: 322, y: 232, got: false, v: ri(30, 55) }
      ];
      s.pouchPos = { x: 268, y: 224, got: false, v: ri(80, 140) };
    }
  };
  function makeFloat(i) {
    var r = Math.random(), kind = r < 0.55 ? 'crate' : r < 0.82 ? 'bomb' : 'bottle';
    return { kind: kind, x: 240 + i * 75 + rnd(0, 30), d: ((i * 5) % 6 + Math.random()) / 6, y: 0, sp: rnd(20, 36), ph: rnd(0, 6), hit: false, sink: 0 };
  }
  /* a tall phone lifts the horizon so the sea, and the targets, fill the screen */
  function horizon() { var lv = liveView(); return lv.port ? 130 - clamp(lv.oy - 150, 0, 220) : 130; }
  function floatY(f) { var top = horizon() + 24; return Math.round(top + f.d * (252 - top)); }

  function resolveLive(win, info) {
    var s = LIVE.st, e = EV[s.idx], v = Crew.voyageById ? Crew.voyageById(s.vid) : null;
    var mine = !s.mate && v && Crew.voyage() && Crew.voyage().id === v.id;
    var st = mine ? S.ev[v.id] : null;
    var msg = '', g = 0, ammo = 0;
    if (e.id === 'flotsam') {
      var crates = 0, bombs = 0, bottles = 0;
      s.got.forEach(function (k) { if (k === 'crate') crates++; else if (k === 'bomb') bombs++; else bottles++; });
      g = crates * ri(40, 70);
      if (g) addGold(g);
      for (var i = 0; i < bombs; i++) addItem({ kind: 'bomb', id: 'firebomb', val: 90, cook: 0 });
      for (var j = 0; j < bottles; j++) { if (window.Game && Game.giveMap) Game.giveMap(); }
      if (window.Ammo && Ammo.add && crates > 0) { ammo = Math.min(3, crates); Ammo.add(ammo); }
      var fkeg = !!(crates > 0 && window.Arc && Arc.addKeg && Math.random() < 0.20);
      if (fkeg) Arc.addKeg(1);
      msg = 'HARPOONED ' + crates + ' CRATE' + (crates === 1 ? '' : 'S') + ' (+' + g + 'g)' + (bombs ? ', ' + bombs + ' FIREBOMB' : '') + (bottles ? ', A SEALED BOTTLE CHART' : '') + (ammo ? ', +' + ammo + ' SPECIAL SHOT' + (ammo === 1 ? '' : 'S') : '') + (fkeg ? ', A FLOATING KEG' : '') + '.';
      guildXp('merchant', 14 + s.got.length * 6);
      S.flotsamAt = now();
    } else if (e.id === 'squall') {
      if (win) {
        S.storm++;
        if (window.Cmd && Cmd.bump) {
          Cmd.bump('hazard', 1);
          if (window.Arc && Arc.kegs && Arc.kegs() > 0) Cmd.bump('storm', 1);
        }
        guildXp('souls', 24); msg = 'STEADIED THE HELM. THE STORM DELAY IS CANCELED. +1 STORM-RUNNER REP.';
      }
      else { guildXp('souls', 6); msg = 'THE SQUALL BEAT YOU BACK. +' + e.delay + ' MIN.'; }
    } else {
      g = 0;
      s.spots.forEach(function (sp) { if (sp.got) g += sp.v; });
      if (s.pouchPos.got) g += s.pouchPos.v;
      if (g) addGold(g);
      if (s.found >= 3) addItem({ kind: 'fruit', id: 'fruit', val: 25, cook: 0 });
      if (window.Ammo && Ammo.add && s.found >= 2) { ammo = Math.min(2, s.found - 1); Ammo.add(ammo); }
      var wkeg = !!(s.found >= 1 && window.Arc && Arc.addKeg && Math.random() < 0.30);
      if (wkeg) Arc.addKeg(1);
      msg = 'HAULED ' + s.found + ' SALVAGE PIECE' + (s.found === 1 ? '' : 'S') + ' (+' + g + 'g)' + (s.pouchPos.got ? ', INCLUDING THE LOCKBOX' : '') + (ammo ? ', +' + ammo + ' SPECIAL SHOT' + (ammo === 1 ? '' : 'S') : '') + (wkeg ? ', A SALVAGED KEG' : '') + '.';
      guildXp('hoarders', 12 + s.found * 6);
    }
    if (s.mate) { S.mateDone[s.vid + ':' + s.idx] = 1; msg += ' (AS FIRST MATE: REWARD IS YOURS)'; }
    else if (mine && st) {
      st.done[s.idx] = 1;
      if (!(e.id === 'squall' && win)) delayVoyage(v, e.delay);
    }
    recap(e.name + ' (LIVE)', msg, g);
    s.res = { win: win, msg: msg, g: g };
    s.phase = 'result';
    sfx(win || e.id !== 'squall' ? 'chest' : 'error');
    save();
  }

  LIVE.update = function (dt) {
    var s = LIVE.st; if (!s) return;
    var e = EV[s.idx], h = held();
    s.t += dt;
    if (s.phase === 'intro') { if (s.t > 1.6) { s.phase = 'play'; s.t = 0; } return; }
    if (s.phase === 'result') return;
    if (e.id === 'flotsam') {
      var sp = 90 * dt;
      if (h.left) s.rx -= sp; if (h.right) s.rx += sp; if (h.up) s.ry -= sp; if (h.down) s.ry += sp;
      s.rx = clamp(s.rx, 120, 470); s.ry = clamp(s.ry, horizon() + 5, 290);
      s.items.forEach(function (f) { f.x -= f.sp * dt; if (f.x < -20) { f.x = 490 + rnd(0, 100); f.d = Math.random(); f.hit = false; f.sink = 0; f.kind = makeFloat(0).kind; } if (f.hit) f.sink += dt * 2; f.y = floatY(f); });
      if (s.harp) {
        s.harp.t += dt;
        if (!s.harp.done && s.harp.t >= 0.22) {
          s.harp.done = true;
          var best = null, bestD = 0;
          for (var i = 0; i < s.items.length; i++) {
            var f = s.items[i];
            /* a fingertip-sized catch: 30px either way is over 44 CSS px on a 390-wide phone */
            var dist = Math.hypot(f.x - s.harp.x, f.y - s.harp.y);
            if (!f.hit && dist < 30 && (!best || dist < bestD)) { best = f; bestD = dist; }
          }
          if (best) { best.hit = true; s.harp.hit = true; s.got.push(best.kind); sfx('chest'); }
        }
        if (s.harp.t > 0.6) s.harp = null;
      }
      if (s.t >= s.limit) resolveLive(s.got.length > 0);
    } else if (e.id === 'squall') {
      s.gust += dt;
      var wind = -(1.1 + 0.7 * Math.sin(s.gust * 1.7) + 0.5 * Math.sin(s.gust * 4.3 + 1));
      var acc = wind + (h.a ? 3.1 : 0);
      s.v = (s.v + acc * dt) * 0.96; s.needle = clamp(s.needle + s.v * dt * 1.4, -1.2, 1.2);
      if (Math.abs(s.needle) > 1.1) s.v *= -0.3;
      if (Math.abs(s.needle) < 0.2) s.zone += dt;
      if (Math.random() < dt * 0.6) s.flash = 0.2;
      s.flash = Math.max(0, s.flash - dt);
      if (s.zone >= s.need) resolveLive(true);
      else if (s.t >= s.limit) resolveLive(false);
    } else {
      var spd = 64, dx = 0, dy = 0;
      if (h.left) dx = -1; if (h.right) dx = 1; if (h.up) dy = -1; if (h.down) dy = 1;
      if (dx || dy) {
        var nx = s.px + dx * spd * dt, ny = s.py + dy * spd * dt;
        if (inWreck(nx, ny)) { s.px = nx; s.py = ny; }
        s.dir = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down'; s.anim += dt * 8; s.frame = Math.floor(s.anim) % 4;
      }
      s.spots.forEach(function (p) { if (!p.got && Math.hypot(p.x - s.px, p.y - s.py) < 12) { p.got = true; s.found++; sfx('coin'); } });
      var pp = s.pouchPos;
      if (!pp.got && Math.hypot(pp.x - s.px, pp.y - s.py) < 14 && h.a) { s.dig += dt; if (s.dig > 0.6) { pp.got = true; s.found++; sfx('chest'); } } else s.dig = 0;
      if (s.t >= s.limit || (s.found >= 4)) resolveLive(s.found > 0);
    }
  };
  function inWreck(x, y) { var dx = (x - 240) / 160, dy = (y - 222) / 32; return dx * dx + dy * dy <= 1; }

  /* One view for every live route event: full-bleed animated sky and sea fill the viewport, and the
     480x320 playfield sits in the safe band above the touch pads (portrait) or centred in the wider
     buffer (landscape). Intro and result are compact top-docked ribbons, never centre cards. */
  function liveView() {
    var V = window.Viewport || {};
    var vw = V.w || W, vh = V.h || H, port = !!V.portrait, mob = !!V.mobile;
    var ox = 0, oy = 0;
    if (port) oy = Math.max(0, (V.h || 1039) - 238 - 320 + 4);
    else if (vw > W) ox = Math.round((vw - W) / 2);
    return { vw: vw, vh: vh, port: port, mob: mob, ox: ox, oy: oy };
  }
  LIVE.draw = function (ctx, g, hot) {
    var s = LIVE.st; if (!s) return;
    var e = EV[s.idx], t = M.t, lv = liveView();
    var vw = lv.vw, vh = lv.vh, ox = lv.ox, oy = lv.oy;
    var storm = e.id === 'squall';
    if (e.id === 'flotsam' && window.Harpoon) Harpoon.backdrop(ctx, lv, t, horizon());
    else {
    bands(ctx, 0, oy + 130, storm ? ['#1a2230', '#232e40', '#2e3c52', '#3d4f68'] : liveSkyCols(), vw);
    bands(ctx, oy + 130, vh, storm ? ['#17283a', '#132131', '#0f1a28', '#0b131e'] : seaCols(), vw);
    R(ctx, 0, oy + 130, vw, 1, storm ? '#0b131e' : '#caf0f8');
    var wrows = Math.ceil((vh - oy - 150) / 34) + 1;
    for (var wi = 0; wi < wrows; wi++) waveRow(ctx, t, oy + 150 + wi * 34, storm ? '#3d5a78' : '#7fd8ee', 8 + (wi % 5) * 4, vw);
    /* distant clouds */
    var cstep = oy ? Math.round((oy + 60) / 4) : 14, cspan = vw + 140;
    for (var c = 0; c < 4; c++) { var cx = ((t * (6 + c * 2) + c * 150) % cspan) - 70, cy = (oy ? 30 : 40) + c * cstep; R(ctx, cx, cy, 70, 8, storm ? '#0f1520' : '#fdf6e3'); R(ctx, cx + 10, cy - 6, 40, 8, storm ? '#0f1520' : '#fdf6e3'); }
    }
    ctx.save(); ctx.translate(ox, oy);
    if (e.id === 'flotsam') { if (window.Harpoon) Harpoon.draw(ctx, s, t, lv); }
    else if (e.id === 'squall') drawSquall(ctx, s, t);
    else drawWreckage(ctx, s, t);
    ctx.restore();
    if (s.phase === 'result') {
      var msgL = wrapLines(s.res.msg, lv.port ? 31 : 74);
      var rspec = {
        title: (s.res.win || e.id !== 'squall') ? 'WELL SAILED!' : 'ROUGH WEATHER',
        line2: msgL[0] || '',
        portLines: msgL.slice(0, 4),
        note: s.res.win ? 'REWARD PAID TO THE CREW.' : 'NO REWARD THIS TIME.',
        bad: !s.res.win && e.id === 'squall',
        buttons: [{ label: 'BACK ON DECK', primary: true, fn: closeLive }]
      };
      if (window.Horizon && Horizon.ribbon) Horizon.ribbon(ctx, { vw: vw, vh: vh, port: lv.port }, rspec, hot);
      return;
    }
    if (s.phase === 'intro') {
      var isub = ['TAP CARGO TO HARPOON IT!', 'HOLD THE HEADING STEADY!', 'BOARD THE WRECK AND HAUL THE SALVAGE!'][s.idx];
      var ispec = {
        title: e.name, line2: isub, portLines: [isub],
        buttons: [{ label: 'START', primary: true, fn: function () { if (LIVE.st) { LIVE.st.phase = 'play'; LIVE.st.t = 0; } } }]
      };
      if (window.Horizon && Horizon.ribbon) Horizon.ribbon(ctx, { vw: vw, vh: vh, port: lv.port }, ispec, hot);
      return;
    }
    /* HUD strip: 2x type on the tall phone, 1x on landscape and desktop */
    var left = Math.max(0, s.limit - s.t);
    var tally = e.id === 'flotsam' ? 'HIT ' + s.got.length : e.id === 'wreckage' ? 'FOUND ' + s.found : '';
    if (lv.port) {
      Art.panel(ctx, 6, 6, 340, 46, 'dark');
      Art.text(ctx, e.name + (s.mate ? ' (MATE)' : ''), 14, 12, { color: 'gold', scale: 2, shadow: 'dark' });
      Art.text(ctx, Math.ceil(left) + 'S', 338, 12, { color: 'white', align: 'right', scale: 2, shadow: 'dark' });
      var pSub = e.id === 'flotsam' ? 'TAP A TARGET TO FIRE' : e.id === 'squall' ? 'HOLD [A] STEADY THE HELM' : 'WALK + HOLD [A] TO DIG';
      Art.text(ctx, pSub, 14, 32, { color: 'teal', scale: 2, shadow: 'dark' });
      if (tally) { Art.panel(ctx, 352, 6, 122, 46, 'dark'); Art.text(ctx, tally, 413, 21, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' }); }
      if (e.id === 'squall') {
        var hd = Math.abs(s.needle) > 0.55;
        Art.panel(ctx, 6, 58, 300, 34, hd ? 'parch' : 'dark');
        Art.text(ctx, hd ? 'HOLD [A] NOW!' : 'STEADY ' + Math.floor(s.zone) + ' / ' + s.need + 'S', 16, 68, { color: hd ? 'red' : 'gold', scale: 2, shadow: hd ? null : 'dark' });
      }
      return;
    }
    Art.panel(ctx, 6, 6, 300, 30, 'dark');
    T(ctx, e.name + (s.mate ? '  (AS MATE)' : ''), 14, 11, 'gold');
    T(ctx, Math.ceil(left) + 'S LEFT', 298, 11, 'white', 'right');
    var prompt = e.id === 'flotsam' ? 'TAP A TARGET TO FIRE' :
      e.id === 'squall' ? 'HOLD [A] STEADY THE HELM' : 'D-PAD WALK THE WRECK   HOLD [A] ON THE LOCKBOX';
    T(ctx, prompt, 14, 24, 'teal');
    if (tally) T(ctx, tally, vw - 10, 42, 'gold', 'right');
  };
  function closeLive() { LIVE.st = null; close('deck'); }
  function drawSquall(ctx, s, t) {
    /* rain */
    for (var i = 0; i < 70; i++) { var rx = (i * 53 + Math.floor(t * 380)) % 500 - 10, ry = (i * 97 + Math.floor(t * 520)) % 330; R(ctx, rx, ry, 1, 5, '#7a97b8'); }
    /* helm wheel */
    var wx = 240, wy = 250;
    disc(ctx, wx, wy, 34, '#1b110c'); disc(ctx, wx, wy, 31, '#6b3f1d'); disc(ctx, wx, wy, 22, '#2a1c10');
    for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4 + s.needle * 1.2; R(ctx, wx + Math.cos(a) * 30 - 2, wy + Math.sin(a) * 30 - 2, 5, 5, '#c9a227'); R(ctx, wx + Math.cos(a) * 14, wy + Math.sin(a) * 14, 3, 3, '#8b5a2b'); }
    disc(ctx, wx, wy, 6, '#c9a227');
    /* compass */
    var cx = 240, cy = 120;
    Art.panel(ctx, cx - 100, cy - 28, 200, 60, 'dark');
    R(ctx, cx - 90, cy, 180, 2, '#37657a');
    R(ctx, cx - 18, cy - 8, 36, 18, '#1d3b34'); R(ctx, cx - 18, cy - 8, 36, 1, '#52b788'); R(ctx, cx - 18, cy + 9, 36, 1, '#52b788');
    var nx = Math.round(cx + s.needle * 84);
    R(ctx, nx - 1, cy - 12, 3, 26, Math.abs(s.needle) < 0.2 ? '#a7c957' : '#c1121f'); R(ctx, nx - 2, cy - 14, 5, 3, '#fdf6e3');
    T(ctx, 'STEADY ' + s.zone.toFixed(1) + ' / ' + s.need + 'S', cx, cy + 20, 'gold', 'center');
    if (s.flash > 0) { ctx.fillStyle = 'rgba(253,246,227,.28)'; ctx.fillRect(0, 0, W, H); }
  }
  function drawWreckage(ctx, s, t) {
    /* Floating wreck deck on open water: lashed planks, broken mast, barrels and a
       channel buoy. No shore, no sand island, no palms. */
    var i, y, half, yy;
    /* bobbing buoy marker off the port side */
    var bby = 204 + Math.round(Math.sin(t * 2.4 + 0.7) * 2);
    for (i = 42; i < 80; i += 4) R(ctx, i, bby + 15 + Math.round(Math.sin(i * 0.18 + t * 1.8)), 3, 1, '#5f9aa8');
    R(ctx, 34, bby - 1, 20, 5, '#1b110c'); R(ctx, 37, bby - 10, 14, 14, '#1b110c');
    R(ctx, 38, bby - 9, 12, 12, '#a4161a'); R(ctx, 38, bby - 3, 12, 3, '#e8d5a7');
    R(ctx, 38, bby - 9, 3, 12, '#c1121f'); R(ctx, 42, bby - 14, 4, 5, '#1b110c');
    R(ctx, 43, bby - 16, 2, 2, '#f9c74f');
    for (i = 0; i < 5; i++) R(ctx, 52 + i * 8, bby + 13 + (i & 1), 5, 1, '#caf0f8');
    /* floating barrel and crate in the wake */
    var b1 = Math.round(Math.sin(t * 1.9 + 1.2) * 2), b2 = Math.round(Math.sin(t * 2.2 + 2.6) * 2);
    R(ctx, 416, 236 + b1, 26, 18, '#1b110c'); R(ctx, 418, 237 + b1, 22, 16, '#8b5a2b');
    R(ctx, 418, 237 + b1, 22, 2, '#c08a4e'); R(ctx, 418, 246 + b1, 22, 3, '#6b3f1d');
    R(ctx, 422, 237 + b1, 2, 16, '#4a5366'); R(ctx, 436, 237 + b1, 2, 16, '#4a5366');
    R(ctx, 420, 254 + b1, 18, 1, '#7fd8ee');
    for (i = 0; i < 12; i++) { if (i % 3 === 0) continue; var ba = i / 12 * Math.PI * 2; R(ctx, 429 + Math.cos(ba) * 16, 255 + b1 + Math.sin(ba) * 3, 2, 1, i % 2 ? '#bfe8f3' : '#eafcf6'); }
    R(ctx, 64, 170 + b2, 24, 18, '#1b110c'); R(ctx, 66, 171 + b2, 20, 16, '#a9743f');
    R(ctx, 66, 171 + b2, 20, 2, '#c08a4e'); R(ctx, 72, 171 + b2, 2, 16, '#6b3f1d'); R(ctx, 78, 171 + b2, 2, 16, '#6b3f1d');
    R(ctx, 62, 188 + b2, 28, 1, '#7fd8ee');
    for (i = 0; i < 12; i++) { if (i % 3 === 0) continue; var ca = i / 12 * Math.PI * 2; R(ctx, 76 + Math.cos(ca) * 15, 189 + b2 + Math.sin(ca) * 3, 2, 1, i % 2 ? '#bfe8f3' : '#eafcf6'); }
    /* the wreck deck: a boat-shaped raft of planks bobbing on open sea */
    var cy = 222;
    for (y = -38; y <= 38; y++) {
      yy = cy + y;
      half = Math.round(176 * Math.sqrt(Math.max(0, 1 - (y / 39) * (y / 39))));
      if (half < 2) continue;
      R(ctx, 240 - half - 3, yy, half * 2 + 6, 1, '#1b110c');
      var plank = (y + 40) % 9;
      var col = plank < 2 ? '#6b3f1d' : plank === 4 ? '#a9743f' : '#8b5a2b';
      R(ctx, 240 - half, yy, half * 2, 1, col);
      for (i = 240 - half + 12; i < 240 + half - 4; i += 24) R(ctx, i, yy, 1, 1, '#5a3418');
    }
    /* outer hull rim and broken stern ribs */
    for (y = -38; y <= 38; y += 7) {
      half = Math.round(176 * Math.sqrt(Math.max(0, 1 - (y / 39) * (y / 39)))) - 2;
      R(ctx, 240 - half, cy + y, 4, 5, '#4a2c17'); R(ctx, 240 + half - 4, cy + y, 4, 5, '#4a2c17');
    }
    /* deck details: rope coils, broken mast stump, crate and lantern canvas */
    R(ctx, 295, cy - 9, 8, 14, '#1b110c'); R(ctx, 297, cy - 8, 4, 12, '#8b5a2b'); R(ctx, 292, cy - 6, 14, 3, '#5a3418');
    R(ctx, 300, cy - 23, 3, 15, '#1b110c'); R(ctx, 301, cy - 22, 1, 13, '#c08a4e');
    R(ctx, 293, cy - 20, 9, 2, '#1b110c'); R(ctx, 294, cy - 19, 7, 1, '#e8d5a7');
    R(ctx, 108, cy - 20, 18, 16, '#1b110c'); R(ctx, 110, cy - 18, 14, 12, '#6b3f1d'); R(ctx, 110, cy - 18, 14, 2, '#a9743f'); R(ctx, 117, cy - 18, 2, 12, '#4a2c17');
    var rope = [[150, cy + 12], [356, cy - 8]];
    rope.forEach(function (p) { R(ctx, p[0] - 7, p[1] - 3, 14, 6, '#1b110c'); R(ctx, p[0] - 6, p[1] - 2, 12, 4, '#c9a227'); R(ctx, p[0] - 3, p[1] - 1, 6, 2, '#4a2c17'); });
    /* waterline spray licking the hull */
    for (i = 0; i < 26; i++) {
      yy = 254 + (i % 3);
      R(ctx, 70 + i * 13 + Math.round(Math.sin(t * 2 + i) * 2), yy, 5 + (i % 4), 1, i % 2 ? '#caf0f8' : '#7fd8ee');
    }
    /* brass salvage pieces glinting on the planks */
    s.spots.forEach(function (p) {
      if (p.got) return;
      var tw = Math.floor(t * 4) % 2;
      R(ctx, p.x - 3, p.y - 3, 7, 7, '#1b110c');
      R(ctx, p.x - 2, p.y - 2, 5, 5, tw ? '#f9c74f' : '#efe3c6');
      R(ctx, p.x - 1, p.y - 1, 3, 3, tw ? '#fff3b0' : '#d4a84f');
      if (tw) { R(ctx, p.x - 6, p.y, 2, 1, '#efe3c6'); R(ctx, p.x + 5, p.y, 2, 1, '#efe3c6'); R(ctx, p.x, p.y - 6, 1, 2, '#efe3c6'); R(ctx, p.x, p.y + 5, 1, 2, '#efe3c6'); }
    });
    /* lockbox: hold A to pry it open */
    var pp = s.pouchPos;
    if (!pp.got) {
      R(ctx, pp.x - 8, pp.y - 7, 16, 13, '#1b110c');
      R(ctx, pp.x - 7, pp.y - 6, 14, 11, '#6b3f1d');
      R(ctx, pp.x - 7, pp.y - 6, 14, 3, '#c08a4e');
      R(ctx, pp.x - 1, pp.y - 5, 2, 9, '#d4a84f');
      R(ctx, pp.x - 7, pp.y - 1, 14, 2, '#d4a84f');
      R(ctx, pp.x - 2, pp.y + 1, 4, 3, '#1b110c');
      if (s.dig > 0) R(ctx, pp.x - 9, pp.y + 8, Math.max(1, Math.round(18 * s.dig / 0.6)), 3, '#f9c74f');
    }
    var psets = null;
    try { if (window.Cosmetics && Cosmetics.artFor) psets = Cosmetics.artFor(); } catch (e) { }
    if (!psets) psets = Art.pirate;
    var frames = psets[s.dir] || psets.down, img = frames[s.frame] || frames[0];
    R(ctx, Math.round(s.px - 6), Math.round(s.py - 2), 13, 3, 'rgba(10,20,27,.35)');
    ctx.drawImage(img, 0, 0, 48, 64, Math.round(s.px - 16), Math.round(s.py - 39), 32, 40);
  }
  LIVE.A = function () { var s = LIVE.st; if (!s) return;
    if (s.phase === 'play' && EV[s.idx].id === 'flotsam' && !s.harp) { s.harp = { x: s.rx, y: s.ry, t: 0, done: false }; sfx('cannon'); }
  };
  /* tap a target to fire at it; taps while the line is still out are ignored */
  LIVE.tap = function (x, y) {
    var s = LIVE.st; if (!s || s.phase !== 'play' || EV[s.idx].id !== 'flotsam' || s.harp) return;
    var lv = liveView(); s.rx = clamp(x - lv.ox, 120, 470); s.ry = clamp(y - lv.oy, horizon() + 5, 290);
    LIVE.A();
  };
  /* squall and wreckage are played with A and the D-pad; the harpoon is played by tapping */
  function liveNeedsPad() { var s = LIVE.st; return !!(s && s.phase === 'play' && EV[s.idx].id !== 'flotsam'); }
  LIVE.back = function () {
    var s = LIVE.st; if (!s) { close('deck'); return; }
    if (s.phase === 'result') closeLive();
    else if (s.phase === 'play') resolveLive(EV[s.idx].id === 'squall' ? false : (s.got.length > 0 || s.found > 0));
  };

  /* ------------------------------------------------------------ dispatch from the game loop */
  var frameAcc = 0, recapShown = false, recapOnOpen = true;
  function frame(dt, g) {
    M.t += dt;
    /* cooked fire immunity countdown + stage/lava start */
    var p = S.prov;
    if (p && p.kind === 'fire') {
      if (p.fire > 0) { p.fire -= dt; if (p.fire <= 0) { S.prov = null; toast('CINDER PLATE WORE OFF', 'grey'); save(); } }
    }
    if (M.mods.pets && M.mods.pets.frame) M.mods.pets.frame(dt, g);
    if (g.state !== 'title') eachW(function (m) { if (m.update) m.update(dt, g); });
    frameAcc += dt;
    if (frameAcc < 0.5) return;
    frameAcc = 0;
    if (window.Crew && g.state !== 'title') {
      scheduleTick(g);
      /* the recap waits out a fresh signing, a diorama walk, a live prompt and the arrival log: one page at a time */
      var calm = g.mode !== 'diorama' && !(g.signedAt && Date.now() - g.signedAt < 7000) && !(g.logClosedAt && Date.now() - g.logClosedAt < 4000) &&
        !(window.Expedition && Expedition.eventPrompt && Expedition.eventPrompt());
      if (recapOnOpen && calm && (S.unseen > 0 || recapAwayWorthy()) && g.state === 'play' && !document.hidden) { recapOnOpen = false; hiddenAt = 0; openRecap(); }
    }
  }
  var hiddenAt = 0;
  /* the arrival log already told the story of this return: mark it read instead of paging it again */
  function settleRecap() { recapOnOpen = false; hiddenAt = 0; }
  /* a quiet return still gets a page when the voyage moved on, caught something, or arrived while away */
  function recapAwayWorthy() {
    if (!hiddenAt || now() - hiddenAt < 45000) return false;
    var v = window.Crew ? Crew.voyage() : null;
    if (!v) return false;
    if (v.arrivalLog && v.arrivalLog.at > hiddenAt) return true;
    var pc = v.passiveCatchLog || [];
    return pc.some(function (c) { return c.at > hiddenAt; });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = now(); return; }
    recapOnOpen = true;
  });

  /* menus freeze the voyage world, but their own water, fish and sparkles run on this clock */
  function tickClock(dt) { M.t += dt; }
  /* the Gungeon-grade captain boss arena owns input/draw/update while an Extras host runs it */
  function arenaOn() {
    try { return !!(window.Minigame && Minigame.arenaActive && Minigame.arenaActive() && Minigame.state && Minigame.state().host === 'extras'); } catch (e) { return false; }
  }
  function update(dt) {
    if (arenaOn()) { Minigame.update(dt); return; }
    var m = mod(); if (!m) return;
    if (m.update) m.update(dt, G());
  }
  function draw(ctx, g) {
    if (arenaOn()) { Minigame.draw(ctx); M.hot = (window.BossArena && BossArena.aims()) || []; return M.hot; }
    var m = mod(), hot = [];
    if (!m) { M.hot = hot; return hot; }
    var V = window.Viewport, fr = typeof m.frame === 'function' ? m.frame() : m.frame;
    M.off = null;
    if (m === HUB && V && V.mobile && M.tab === 3) {
      hot = drawGuildMobile(ctx, g);
    } else if (m === HUB && V && V.mobile && window.Screens && Screens.shell) {
      hot = drawHubMobile(ctx, g);
    } else if (m.mobileDraw && V && V.mobile) {
      /* native full-bleed phone page (Group D overlays); hot rects already sit in buffer space */
      hot = m.mobileDraw(ctx, g, hot) || hot;
    } else if (fr && V && V.mobile && window.Screens && Screens.stage) {
      /* legacy 480x320 art boxes sit inside the phone cabinet: header, hint, a thumb-sized CLOSE plate */
      var o = { head: fr.head, hint: fr.hint, top: fr.top === undefined ? 170 : fr.top, walk: !!fr.walk };
      hot = Screens.stage(ctx, fr.title || 'MENU', function (c) { var h = []; if (m.draw) m.draw(c, g, h); return h; }, g, o);
      hot.forEach(function (h) { if (h.act === 'close' && !h.fn) h.fn = function () { back(); }; });
      M.off = Screens.stageOrigin ? Screens.stageOrigin(o) : null;
    } else {
      if (m.draw) m.draw(ctx, g, hot);
      if (m.thumbClose) thumbClose(ctx, hot);
    }
    M.hot = hot;
    return hot;
  }
  /* Phone ergonomics: menu screens drawn in the 480x320 art box get a full-size CLOSE plate in
     free screen space (portrait: bottom edge; landscape: right rail), pushed last so it wins. */
  function thumbClose(ctx, hot) {
    var V = window.Viewport; if (!V || !V.mobile) return;
    var x, y, w, h;
    if (V.portrait) { x = 8; w = 464; h = 72; y = V.h - h - 20; }
    else { x = 488; w = V.w - x - 8; h = 52; y = V.h - h - 8; if (w < 56) return; }
    Art.panel(ctx, x, y, w, h, 'hud');
    Art.text(ctx, 'CLOSE', x + w / 2, y + Math.round((h - 14) / 2), { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
    hot.push({ x: x, y: y, w: w, h: h, fn: function () { back(); } });
  }
  function pressA() { if (arenaOn()) { Minigame.a(); return; } var m = mod(); if (m && m.A) m.A(); }
  function releaseA() { if (arenaOn()) return; var m = mod(); if (m && m.Aup) m.Aup(); }
  function pressB() { if (arenaOn()) { Minigame.pressB(); return; } var m = mod(); if (m && m.B) m.B(); else if (m && m.back) m.back(); else close(); }
  function back() { if (arenaOn()) { Minigame.back(); return; } var m = mod(); if (m && m.back) m.back(); else close(); }
  function nav(dir) { var m = mod(); if (m && m.nav) m.nav(dir); }
  /* Small drawn buttons still own a >=44 CSS px touch target: an exact hit wins,
     otherwise the nearest expanded box within reach takes the tap. */
  function minTapUnits() {
    var c = document.getElementById('screen');
    var r = c ? c.getBoundingClientRect() : null;
    /* the glass maps the current buffer width (Viewport.w), not the legacy 480 art box */
    var vw = (window.Viewport && window.Viewport.w) || W;
    var s = r && r.width ? r.width / vw : 1;
    return Math.max(24, Math.min(72, Math.ceil(46 / Math.max(0.2, s))));
  }
  function tap(x, y) {
    var m = mod(), need = minTapUnits(), near = null, nearD = 1e9;
    for (var i = M.hot.length - 1; i >= 0; i--) {
      var h = M.hot[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { if (h.fn) h.fn(x, y); return; }
      var cx = h.x + h.w / 2, cy = h.y + h.h / 2;
      var w = Math.max(h.w, need), hh = Math.max(h.h, need);
      if (x >= cx - w / 2 && x <= cx + w / 2 && y >= cy - hh / 2 && y <= cy + hh / 2) {
        var d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d < nearD) { nearD = d; near = h; }
      }
    }
    if (near) { if (near.fn) near.fn(x, y); return; }
    if (arenaOn()) { Minigame.tap(x, y); return; }
    if (m && m.tap) m.tap(x - (M.off ? M.off.x : 0), y - (M.off ? M.off.y : 0));
  }

  /* the watch-voyage view asks first whether A should start a live event */
  function deckA() { if (L.pending) return startLive(); return false; }
  function pending() { return L.pending ? EV[L.pending.idx] : null; }

  /* ---- SHIP menu: the single place for secondary sailing actions on a phone ---- */
  function mobileActionDefs(g) {
    var list = [], v = window.Crew ? Crew.voyage() : null;
    function add(key, label, desc, col, fn, stay) {
      list.push({ key: key, label: label, desc: desc, col: col || 'gold', fn: fn, stay: !!stay });
    }
    if (v && v.status === 'under_attack') {
      add('sos', 'ANSWER CREW SOS', 'A SHIP CLOSES IN. MAN THE CANNONS.', 'red', function () { close(); if (window.Game && Game.openBattle) Game.openBattle(null); });
    } else if (v && v.status === 'sailing') {
      add('deck', 'WATCH DECK', 'WATCH VOYAGE, EVENTS AND DECK.', 'gold', function () { close(); if (window.Game && Game.openDeck) Game.openDeck(); });
    }
    if (g.mode === 'sail') add('fish', 'CAST LINE', 'FISH FROM THE RAIL. SELL ASHORE.', 'teal', function () { close(); open('fish'); });
    var dbg = debugQuery();
    for (var wi = 0; wi < WM.length; wi++) {
      if (!WM[wi].hud) continue;
      (function () {
        WM[wi].hud(function (label, act, col, fn) {
          var name = String(label).replace(/^\[|\]$/g, '');
          if (!dbg && /^(COAST LINES|LAUNCH)/i.test(name)) return;
          if (/^EXPLORE$/i.test(name)) return;   /* A already surveys the shore; no duplicate button */
          if (!fn) return;
          var desc = 'OPEN THIS ACTION.';
          if (/^PLAY$/i.test(name)) desc = 'PLAY WITH YOUR SHIP PETS.';
          else if (/^TRAIL$/i.test(name)) desc = 'OPEN YOUR TRAIL NOTES.';
          else if (/^EVENT$/i.test(name)) desc = 'OPEN THE CHART: LIVE EVENT.';
          else if (/^LAUNCH$/i.test(name)) desc = 'LAUNCH THE ROWBOAT AT SHORE.';
          var title = name === 'TRAIL' ? 'TRAIL SCROLL' : name === 'EVENT' ? 'WORLD EVENT' : name;
          add(name.toLowerCase(), title, desc, col, function () { close(); fn(); });
        }, g);
      })();
    }
    if (window.Expedition && Expedition.sailing && Expedition.sailing()) {
      if (v && v.divert && v.divert.phase === 'enroute') {
        add('divertresume', 'RESUME COURSE', 'CANCEL THE DIVERSION AND SAIL ON.', 'gold', function () { close(); Expedition.resumeCourse(); });
      } else if (v && !v.divert) {
        var nl = Expedition.nearbyIslands ? Expedition.nearbyIslands() : [];
        if (nl.length) add('divert', 'DIVERT: ' + nl[0].name, 'DROP ANCHOR AT THIS NEARBY ISLAND (' + nl[0].cells.toFixed(1) + ' CELLS).', 'teal', function () { close(); Expedition.divert(nl[0].id); });
      }
      add('cine', 'CINEMATIC SAIL', 'FOLLOW YOUR SLOOP FROM THE SEA.', 'gold', function () { close(); Expedition.setCinematic(true); });
      if (v && !v.tailwind) add('trim', 'TRIM SAILS -15%', 'CUT 15% OFF THIS VOYAGE.', 'gold', function () { close(); Expedition.trim(); });
    }
    add('commend', 'COMMENDATIONS', 'OPEN THE CAPTAIN LEDGER AND CLAIM REWARDS.', 'gold', function () { close(); if (window.Cmd && Cmd.open) Cmd.open(); });
    add('pack', 'LOOT HOLD' + (S.unseen ? ' ' + S.unseen : ''), 'CARGO, BAG, GUILDS AND JOURNAL.', S.unseen ? 'red' : 'bone', function () { close(); openHub(0); });
    add('music', g.music ? 'MUSIC: ON' : 'MUSIC: OFF', 'TOGGLE THE SEA SHANTY MUSIC.', 'steel', function () {
      g.music = !g.music;
      if (window.Chiptune) { try { Chiptune.setMusic(g.music); } catch (e) { } }
      var ml = document.getElementById('musicLabel'); if (ml) ml.textContent = g.music ? 'MUSIC' : 'MUTED';
      if (window.Game && Game.save) { try { Game.save(); } catch (e) { } }
    }, true);
    if (g.upgrades && g.upgrades.spy) add('spy', g.spyView ? 'SPYGLASS: ON' : 'SPYGLASS: OFF', 'TOGGLE THE ZOOMED-OUT SCOUT VIEW.', 'steel', function () {
      g.spyView = !g.spyView; sfx('ui');
    }, true);
    return list;
  }
  function actionRow(ctx, hot, e, x, y, w, h, compact) {
    var V = window.Viewport;
    Art.panel(ctx, x, y, w, h, 'hud');
    var col = V && V.color ? V.color(e.col || 'gold') : 'brass';
    var lc = Math.max(4, Math.floor((w - 20) / 12));
    var label = e.label.length > lc ? e.label.slice(0, Math.max(1, lc - 1)).replace(/\s+$/, '') + '.' : e.label;
    if (compact) {
      Art.text(ctx, label, x + 12, y + 7, { color: col, scale: 2, shadow: 'dark' });
      var dc = Math.max(8, Math.floor((w - 20) / 6));
      var desc = e.desc.length > dc ? e.desc.slice(0, Math.max(1, dc - 1)).replace(/\s+$/, '') + '.' : e.desc;
      Art.text(ctx, desc, x + 12, y + 24, { color: 'steel', scale: 1, shadow: 'dark' });
    } else {
      Art.text(ctx, label, x + 14, y + 11, { color: col, scale: 2, shadow: 'dark' });
      var dc2 = Math.max(8, Math.floor((w - 24) / 12));
      var desc2 = e.desc.length > dc2 ? e.desc.slice(0, Math.max(1, dc2 - 1)).replace(/\s+$/, '') + '.' : e.desc;
      Art.text(ctx, desc2, x + 14, y + 35, { color: 'steel', scale: 2, shadow: 'dark' });
    }
    hot.push({ x: x, y: y, w: w, h: h, fn: function () { e.fn(); } });
  }
  var ACTIONS = {
    overWorld: true,
    A: function () { close(); },
    B: function () { close(); },
    back: function () { close(); },
    draw: function (ctx, g, hot) {
      var V = window.Viewport, vw = V ? V.w : W, vh = V ? V.h : H, port = !!(V && V.portrait);
      var defs = mobileActionDefs(g);
      ctx.fillStyle = 'rgba(6,12,16,.80)';
      ctx.fillRect(0, 0, vw, vh);
      if (port) {
        var px = 8, py = 48, pw = vw - 16, ph = vh - 96;
        Art.panel(ctx, px, py, pw, ph, 'hud');
        Art.text(ctx, 'SHIP ACTIONS', Math.round(vw / 2), py + 16, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'CHOOSE WHAT TO DO WHILE AT SEA', Math.round(vw / 2), py + 38, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        var listY = py + 64, closeH = 56, closeY = py + ph - closeH - 12;
        var gap = 7, n = Math.max(1, defs.length);
        var avail = closeY - 10 - listY;
        var cols = 1, rows = n, rowH = Math.min(86, Math.floor((avail - gap * (rows - 1)) / rows));
        if (rowH < 54 && n > 1) {
          cols = 2; rows = Math.ceil(n / cols);
          rowH = Math.min(86, Math.floor((avail - gap * (rows - 1)) / rows));
        }
        var cw = Math.floor((pw - 24 - (cols - 1) * 8) / cols);
        for (var i = 0; i < defs.length; i++) {
          var cx0 = px + 12 + (i % cols) * (cw + 8);
          var cy0 = listY + Math.floor(i / cols) * (rowH + gap);
          actionRow(ctx, hot, defs[i], cx0, cy0, cw, rowH, cw < 330 || rowH < 58);
        }
        if (!defs.length) Art.text(ctx, 'NOTHING TO DO RIGHT NOW', Math.round(vw / 2), listY + 20, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        Art.panel(ctx, px + 12, closeY, pw - 24, closeH, 'hud');
        Art.text(ctx, 'CLOSE', Math.round(vw / 2), closeY + Math.round((closeH - 14) / 2), { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
        hot.push({ x: px + 12, y: closeY, w: pw - 24, h: closeH, fn: function () { close(); } });
        return;
      }
      /* landscape: two columns, close plate top right */
      var lpx = 8, lpy = 4, lpw = vw - 16, lph = vh - 8;
      Art.panel(ctx, lpx, lpy, lpw, lph, 'hud');
      Art.text(ctx, 'SHIP ACTIONS', lpx + 12, lpy + 10, { color: 'brass', scale: 2, shadow: 'dark' });
      var closeW = 112, closeH2 = 38, closeX = lpx + lpw - closeW - 10, closeY2 = lpy + 8;
      Art.panel(ctx, closeX, closeY2, closeW, closeH2, 'hud');
      Art.text(ctx, 'CLOSE', closeX + Math.round(closeW / 2), closeY2 + Math.round((closeH2 - 14) / 2), { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      hot.push({ x: closeX, y: closeY2, w: closeW, h: closeH2, fn: function () { close(); } });
      var lg = 5, ln = Math.max(1, defs.length), lcols = ln > 1 ? 2 : 1;
      var lrows = Math.ceil(ln / lcols);
      var lListY = lpy + 50, lAvail = lpy + lph - 8 - lListY;
      var lRowH = Math.min(52, Math.floor((lAvail - lg * (lrows - 1)) / lrows));
      if (lRowH < 37) lRowH = 37;
      var lCw = Math.floor((lpw - 24 - (lcols - 1) * 8) / lcols);
      for (var j = 0; j < defs.length; j++) {
        var lcx = lpx + 12 + (j % lcols) * (lCw + 8);
        var lcy = lListY + Math.floor(j / lcols) * (lRowH + lg);
        actionRow(ctx, hot, defs[j], lcx, lcy, lCw, lRowH, true);
      }
      if (!defs.length) Art.text(ctx, 'NOTHING TO DO RIGHT NOW', Math.round(vw / 2), lListY + 14, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    }
  };
  register('hub', HUB); register('recap', RECAP); register('live', LIVE); register('actions', ACTIONS);

  /* developer toggles only appear with an explicit ?debug=1 query flag */
  function debugQuery() {
    try { return new URLSearchParams(window.location.search || '').get('debug') === '1'; }
    catch (e) { return /[?&]debug=1(?:&|#|$)/.test(window.location.search || ''); }
  }
  /* Greedy 2x-text wrap for compact HUD buttons: whole words when possible, up to maxLines. */
  function labelLines(label, maxc, maxLines) {
    var words = String(label).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i]; if (!w) continue;
      while (w.length > maxc) {
        if (cur) { lines.push(cur); cur = ''; }
        lines.push(w.slice(0, maxc)); w = w.slice(maxc);
      }
      if (!w) continue;
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= maxc) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      lines[maxLines - 1] = (last.slice(0, Math.max(1, maxc - 2)) + '..').slice(0, maxc);
    }
    return lines;
  }

  /* HUD buttons (play state only). Phones get one SHIP menu button by the MAP button
     instead of an action grid over the sea; desktop keeps the stacked action column. */
  function hudSpots(ctx, g) {
    var V = window.Viewport, mobile = !!(V && V.mobile);
    var hot = [], v = window.Crew ? Crew.voyage() : null, y = 66;
    if (mobile) {
      for (var mi = 0; mi < WM.length; mi++) if (WM[mi].hudDraw) WM[mi].hudDraw(ctx, g);
      if (g) g.actionGrid = null;
      return hot;
    }
    var colX = 382, colW = 92;
    function b(label, act, col, fn) {
      if (!debugQuery() && /^\[(COAST LINES|LAUNCH)\]/i.test(String(label))) return;
      Art.panel(ctx, colX, y, colW, 16, 'hud');
      Art.text(ctx, label, colX + colW / 2, y + 5, { color: Viewport.color(col || 'gold'), align: 'center', shadow: 'dark' });
      var h = { x: colX, y: y, w: colW, h: 16, act: act }; if (fn) h.fn = fn; hot.push(h); y += 19;
    }
    if (v && v.status === 'sailing' && window.Expedition) {
      if (v.divert && v.divert.phase === 'enroute') b('[CANCEL DIVERT]', 'divertresume', 'gold', function () { Expedition.resumeCourse(); });
      else if (!v.divert) {
        var nl = Expedition.nearbyIslands ? Expedition.nearbyIslands() : [];
        if (nl.length) b('[DROP ANCHOR]', 'divert', 'teal', function () { Expedition.divert(nl[0].id); });
      }
    }
    if (v && (v.status === 'sailing' || v.status === 'under_attack')) b('[WATCH]', 'deck', L.pending ? 'red' : 'gold');
    if (g.mode === 'sail') b('[CAST LINE]', 'fish', 'teal');
    for (var wi = 0; wi < WM.length; wi++) { if (WM[wi].hudDraw) WM[wi].hudDraw(ctx, g); if (WM[wi].hud) WM[wi].hud(b, g); }
    if (g.mode === 'sail' && window.Expedition && Expedition.sailing && Expedition.sailing()) {
      b('[WATCH VOYAGE]', 'cinematic', 'gold');
      b('[TRIM SAILS -15%]', 'trim', 'teal', function () { Expedition.trim(); });
    }
    b('[LOOT HOLD]' + (S.unseen ? ' ' + S.unseen : ''), 'pack', S.unseen ? 'red' : 'white');
    if (g) g.actionGrid = null;
    return hot;
  }
  /* ---- world-layer plug-ins (actors, actions, horizon, chart overlays) ---- */
  var WM = [];
  function world(m) { WM.push(m); }
  function eachW(fn) { for (var i = 0; i < WM.length; i++) fn(WM[i]); }
  function firstW(name) { for (var i = 0; i < WM.length; i++) if (WM[i][name]) { var r = WM[i][name](); if (r) return r; } return null; }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function dailyRoll() { if (S.daily.day !== todayKey()) { S.daily = { day: todayKey(), prog: {}, claimed: {}, bonus: 0, seed: 0, reroll: 0, ids: null }; save(); } }
  function markFlag(k) { if (!k) return; if (!S.flags || typeof S.flags !== 'object') S.flags = {}; S.flags[k] = 1; save(); }
  function stat(name, n) { dailyRoll(); S.daily.prog[name] = (S.daily.prog[name] | 0) + (n === undefined ? 1 : n); save(); }
  function resetEpoch() {
    try { var n = parseInt(localStorage.getItem('kl_reset_epoch_v1') || '0', 10); return isFinite(n) && n > 0 ? n : 0; } catch (e) { return 0; }
  }
  function exportSave() { var c = JSON.parse(JSON.stringify(S)); c.ev = {}; c.resetEpoch = resetEpoch(); return c; }
  function importSave(d) {
    if (!d || d.v !== 1) return;
    var inc = Number(d.resetEpoch) || 0;
    if (inc < resetEpoch()) return;                 /* stale pre-reset copy: never resurrect */
    if (inc > resetEpoch()) { try { localStorage.setItem('kl_reset_epoch_v1', String(inc)); } catch (e) { } }
    S = merge(fresh(), d); delete S.resetEpoch; save();
  }
  function reset() { S = fresh(); save(); }

  window.Extras = {
    S: function () { return S; }, save: save, register: register, open: open, close: close, active: active, overWorld: overWorld,
    freezesVoyage: freezesVoyage, prev: function () { return M.prev; }, current: function () { return M.mode; }, labelLines: labelLines, liveNeedsPad: liveNeedsPad,
    frame: frame, update: update, draw: draw, pressA: pressA, releaseA: releaseA, pressB: pressB, back: back, nav: nav, tap: tap,
    world: world, stat: stat, flag: markFlag, todayKey: todayKey, dailyRoll: dailyRoll,
    fieldList: function (l, a, b, c, d) { eachW(function (m) { if (m.actors) m.actors(l, a, b, c, d); }); },
    fieldAction: function () { return firstW('action'); },
    sailAction: function () {
      var a = firstW('sail'); if (a) return a;
      var c = S.contract;
      if (c && c.kind !== 'rum' && Date.now() - (c.lastCare || 0) >= 60000) {
        return { label: c.kind === 'plants' ? '[A] WATER THE PLANTS' : '[A] PLAY FOR THE ANIMALS', run: cargoCare };
      }
      return null;
    },
    drawActor: function (ctx, a, t) { if (a.draw) a.draw(ctx, t, a); },
    postFx: function (ctx, cv, t) { eachW(function (m) { if (m.post) m.post(ctx, cv, t); }); },
    drawChartFx: function (ctx, g, x, y, sz, hot) { eachW(function (m) { if (m.chart) m.chart(ctx, g, x, y, sz, hot); }); },
    drawHorizon: function (ctx, g, o) { eachW(function (m) { if (m.horizon) m.horizon(ctx, g, o); }); },
    tickClock: tickClock, hudSpots: hudSpots, settleRecap: settleRecap, openHub: openHub, openRecap: openRecap, deckA: deckA, pending: pending, debugQuery: debugQuery,
    hot: function () { return (M.hot || []).slice(); }, tapNeedPx: minTapUnits,
    GUILDS: GUILDS, levelOf: levelOf, need: need, guildXp: guildXp, maxedGuilds: maxedGuilds, guildName: guildName,
    milestoneId: milestoneId, guildTitle: guildTitle, captainTitle: captainTitle, titleAt: titleAt, TITLES: TITLES, milestoneRewards: milestoneRewards, nextMilestone: nextMilestone, guildPerk: guildPerk, MILESTONE: MM,
    CARGO: CARGO, cargoBase: cargoBase, cargoName: cargoName, cargoBrief: cargoBrief, cargoTake: cargoTake,
    cargoCond: cargoCond, cargoPay: cargoPay, cargoHit: cargoHit, cargoRefresh: cargoRefresh, cargoCare: cargoCare,
    cargoDrop: cargoDrop, cargoDeliver: cargoDeliver,
    legendUnlocked: function () { return S.legend.unlocked; }, grant: grant, recap: recap, addItem: addItem,
    fireImmune: fireImmune, onStageStart: onStageStart, onBattleStart: onBattleStart, onBattleEnd: onBattleEnd,
    absorbHull: absorbHull, reloadMul: reloadMul, onMonsterSlain: onMonsterSlain, setProvision: setProvision, PROV: PROV,
    exportSave: exportSave, importSave: importSave, reset: reset,
    util: { R: R, T: T, disc: disc, bands: bands, btn: btn, rnd: rnd, ri: ri, clamp: clamp, sfx: sfx, toast: toast, held: held, G: G, waveRow: waveRow, liveSkyCols: liveSkyCols, seaCols: seaCols, wrapLines: wrapLines, M: M },
    debug: { live: function () { return LIVE.st; }, fire: function (i) { var v = Crew.voyage(); if (v) { var st = S.ev[v.id] || (S.ev[v.id] = { done: {}, at: now() }); L.pending = { vid: v.id, idx: i, until: now() + LIVE_WINDOW, mate: false }; } } }
  };
})();
