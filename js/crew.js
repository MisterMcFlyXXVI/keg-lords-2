/* Crew — personal gold, crew hoard, voyages, SOS encounters, First Mates and shared worlds.
   Offline: everything runs from localStorage, sailing solo.
   Online (Supabase configured + signed in + a world joined): the world row, crew members,
   active battles and events are the source of truth and this module just mirrors them. */
(function () {
  'use strict';

  var KEY = 'keg_lords.crew.v1';
  var GAME_KEY = 'keg_lords.save.v2';
  var MIN_MS = 2 * 60 * 1000;           /* shortest hop, full sail */
  var MAX_MS = 90 * 60 * 1000;          /* longest cross-sea expedition, full sail */
  var RESET_KEY = 'kl_reset_epoch_v1';
  var ENCOUNTER_CHANCE = 0.35;
  var MATE_CUT = 0.25;                  /* 25% generated bonus for the first mate */
  var PERSONAL_SHARE = 0.60;           /* every payout: 60% personal gold, 40% Crew Hoard */
  var HOARD_SHARE = 0.40;
  var MAX_CREW = 4;
  var POLL_MS = 1500;
  var PROCESSED_CAP = 600;

  /* Four canonical K-11 restoration stages; the stage bonus lives only in Restoration (voyBonus / hullBonus / hoardBonus). */
  var TIERS = [
    { n: 1, name: 'DRIFTWOOD BEACH CAMP', cost: 0, desc: 'TENTS, A FIREPIT, A PATCHED PIER.' },
    { n: 2, name: 'REINFORCED PIER & CLIFF LIFT', cost: 8000, desc: '+10% VOYAGE TURN-IN. STALLS UNLOCK.' },
    { n: 3, name: 'MID-CLIFF SHIPWRIGHT DRY-DOCK', cost: 18000, desc: '+15% HULL ON EVERY HULL CLASS.' },
    { n: 4, name: 'THE GRAND SUMMIT TAVERN', cost: 35000, desc: '+15% CREW HOARD PAYOUT. TAVERN OPENS.' }
  ];
  /* ids stay as the server's price list knows them (supabase kl_hoard_spend); the names are the hideout props */
  var KIT = [
    { id: 'stage', name: 'GROG & SHANTY STAGE', cost: 1600, desc: 'CONCERTINA NIGHTS. +5% TAILWIND.' },
    { id: 'range', name: "CARTOGRAPHER'S WAR TABLE", cost: 2800, desc: 'PLAN THE ATTACK. +5% BOSS DAMAGE.' },
    { id: 'kitchen', name: 'PROVISION SMOKEHOUSE', cost: 3600, desc: 'SMOKED RATIONS. +10 SLOOP HULL.' },
    { id: 'lanterns', name: 'ARMORY & TROPHY VAULT', cost: 5200, desc: 'HIDDEN SPECTRAL GROTTO STAIRS.' }
  ];

  /* Order of Souls elemental captains: same hull as a skeleton sloop, one counter each */
  var CAPTAINS = {
    gilded: { name: 'THE GILDED CAPTAIN', hp: 150, short: 'GILDED CAPTAIN', col: '#f9c74f', tell: 'GOLD PLATING BLUNTS EVERY SHOT. LURE THE POWDER KEG INTO HIS LANE TO CRACK IT.' },
    shadow: { name: 'THE SHADOW CAPTAIN', hp: 160, short: 'SHADOW CAPTAIN', col: '#8a4ae0', tell: 'HE SINKS INTO SHADOW. FIRE ONLY WHEN THE MOONLIGHT CATCHES HIM.' },
    ashen: { name: 'THE ASHEN CAPTAIN', hp: 140, short: 'ASHEN CAPTAIN', col: '#f08a1c', tell: 'HE SETS YOUR DECK ALIGHT. LEAVE THE GUNS AND DOUSE THE FIRE AT THE CENTRE STATION.' }
  };
  var BOSSES = {
    skelly_sloop: { name: 'SKELETON SLOOP', hp: 130, sloop: 100, short: 'SKELETON SLOOP' },
    cap_gilded: { name: 'THE GILDED CAPTAIN', hp: 150, sloop: 100, short: 'GILDED CAPTAIN', captain: 'gilded' },
    cap_shadow: { name: 'THE SHADOW CAPTAIN', hp: 160, sloop: 100, short: 'SHADOW CAPTAIN', captain: 'shadow' },
    cap_ashen: { name: 'THE ASHEN CAPTAIN', hp: 140, sloop: 100, short: 'ASHEN CAPTAIN', captain: 'ashen' },
    megalodon: { name: 'MEGALODON', hp: 170, sloop: 100, short: 'MEGALODON' },
    kraken: { name: 'KRAKEN', hp: 210, sloop: 100, short: 'KRAKEN' }
  };
  var FACTION = {
    hoarders: { name: 'GOLD HOARDERS', stage: 'HOARDER' },
    souls: { name: 'ORDER OF SOULS', stage: 'SOULS' },
    merchant: { name: 'MERCHANT ALLIANCE', stage: 'MERCHANT' }
  };

  var S = {
    v: 2, crewId: '', personal: 0, hoard: 0, hoardBase: 0, hoardTier: 1, kit: {},
    me: { id: '', name: 'CAPTAIN', cosmetics: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' },
      ship: { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm' } },
    voyage: null, friends: [], log: [], events: [],
    /* shared worlds */
    worldId: '', worldName: '', inviteCode: '', worlds: [], memberCount: 1, solo: null,
    cursor: 0, processed: {}, outbox: [], paid: {}, tw: {}, worldEpochs: {},
    boarding: null, crewName: 'THE SALT CREW', heroism: 0, mateEarnings: 0
  };

  /* volatile (never saved) */
  var NET = { ok: true, polling: false, lastPub: '', lastPubAt: 0, lastOutboxAt: 0, mutSeq: 0, pollSeq: 0 };
  var PEND = {};          /* voyage id -> {boss, sloop} HP deltas not yet acknowledged by the server */
  var INFL = {};          /* deltas currently in flight */
  var listeners = [], toastFns = [], syncTimer = null, ashoreFns = [];
  var AWAY_MS = 45000, SLIP_MS = 10 * 60 * 1000, BOOT = Date.now();
  var CHEST_VALUE = [150, 350, 750, 1500];   /* the Gold Hoarder servant's prices by tier */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rid(p) { return p + Math.floor(Math.random() * 1e9).toString(36); }
  function now() { return Date.now(); }
  function fmtMs(ms) {
    ms = Math.max(0, ms | 0);
    var m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { } }); }
  function notify(msg, color) { toastFns.forEach(function (f) { try { f(msg, color || 'gold'); } catch (e) { } }); }
  function inWorld() { return !!(window.Cloud && Cloud.signedIn() && S.worldId); }
  function myId() { return S.me.id; }

  /* ------- persistence ------- */
  /* Safety net: a sailing voyage is also mirrored to its own key. If the crew save is ever lost or
     rewritten without the voyage (an interrupted update, a stale second tab), the mirror brings it back.
     Every deliberate end of a voyage (cancel, new voyage, crew reset) clears the mirror first. */
  var VBAK = 'keg_lords.voyage.bak';
  function mirrorVoyage() {
    try {
      var v = S.voyage;
      if (v && (v.status === 'sailing' || v.status === 'under_attack')) localStorage.setItem(VBAK, JSON.stringify({ at: Date.now(), me: S.me && S.me.id, voyage: v }));
      else if (v) localStorage.removeItem(VBAK);        /* delivered or landed: never resurrect a finished voyage */
    } catch (e) { }
  }
  function clearVoyageMirror() { try { localStorage.removeItem(VBAK); } catch (e) { } }
  function restoreVoyageMirror() {
    try {
      if (S.voyage) return false;
      var raw = localStorage.getItem(VBAK);
      if (!raw) return false;
      var b = JSON.parse(raw);
      if (!b || !b.voyage || (b.me && S.me && S.me.id && b.me !== S.me.id)) return false;
      if (Date.now() - (b.at || 0) > 3 * 24 * 3600 * 1000) { clearVoyageMirror(); return false; }
      S.voyage = b.voyage;
      logLine('YOUR VOYAGE WAS RESTORED AFTER THE CREW LEDGER WAS REWRITTEN.');
      return true;
    } catch (e) { return false; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    mirrorVoyage();
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      for (var k in d) if (d[k] !== undefined) S[k] = d[k];
      if (!S.me || !S.me.id) return false;
      S.friends = S.friends || [];
      S.events = S.events || [];
      S.log = S.log || [];
      S.processed = S.processed || {};
      S.outbox = S.outbox || [];
      S.paid = S.paid || {};
      S.tw = S.tw || {};
      S.worlds = S.worlds || [];
      S.worldEpochs = S.worldEpochs || {};
      if (typeof S.hoardBase !== 'number') S.hoardBase = S.hoard | 0;
      refreshHoard();
      delete S.seen; delete S.seenEid; delete S.lastDirty;
      return true;
    } catch (e) { return false; }
  }
  function migrate() {
    /* an old single-wallet save becomes Personal Gold */
    if (S.personal || S.hoard) return;
    try {
      var raw = localStorage.getItem(GAME_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && d.gold) S.personal = d.gold | 0;
    } catch (e) { }
  }

  /* ------- identities ------- */
  /* Saves from before v267 carry four made-up crewmates (ids friend0-3). Only real players sail now. */
  function dropPlaceholderCrew() {
    function fake(id) { return /^friend\d$/.test(String(id || '')); }
    S.friends = (S.friends || []).filter(function (f) { return f && !fake(f.id); });
    if (S.boarding && fake(S.boarding.owner)) S.boarding = null;
    if (fake(S.activeVoyageId)) S.activeVoyageId = null;
    var v = S.voyage;
    if (!v) return;
    if (v.firstMate && fake(v.firstMate.id)) v.firstMate = null;
    if (v.defenders) v.defenders = v.defenders.filter(function (d) { return !fake(d.pid); });
  }

  function chartCells(a, b) {
    if (!a || !b || !a.parts || !b.parts) return 8;
    var cx = Math.abs(a.parts[0].x - b.parts[0].x) / (window.World ? World.CELL : 320);
    var cy = Math.abs(a.parts[0].y - b.parts[0].y) / (window.World ? World.CELL : 320);
    return Math.hypot(cx, cy);
  }
  /* Early chart hops are short: 2.5 min for one cell, 4 min for two. Longer runs add
     4.5 min per cell beyond the second and cap at MAX_MS. Every route, including the
     opening D-10 to K-11 run, uses this same chart pace so auto-sail keeps the same
     visual speed as manual sailing. Upgrades, a tailwind and a crew trim shorten the
     ETA, never lengthen it. */
  /* departure buffs set at K-11: a toast at the bar (+8% on the next turn-in) and a shanty at the long table (-5% next voyage) */
  function dep(k) { try { return !!(window.Extras && Extras.S().flags['dep_' + k]); } catch (e) { return false; } }
  function setDep(k, on) { try { var f = Extras.S().flags; if (on) f['dep_' + k] = 1; else delete f['dep_' + k]; Extras.save(); } catch (e) { } }
  function voyageDuration(from, to) {
    var d = Math.max(1, chartCells(from, to));
    var base;
    if (d <= 2) {
      base = (2.5 + (d - 1) * 1.5) * 60000;
    } else {
      base = Math.min(MAX_MS, (4 + (d - 2) * 4.5) * 60000);
    }
    base = Math.max(MIN_MS, Math.min(MAX_MS, base));
    var mul = 1 - speedBonus();
    if (S.kit.stage) mul *= 0.95;
    if (dep('shanty')) mul *= 0.95;   /* a shanty at the K-11 long table: next voyage 5% shorter */
    return Math.round(base * mul);
  }

  function makeVoyage(fromIsland, toIsland, faction, offsetMs) {
    var dur = voyageDuration(fromIsland, toIsland);
    var started = now() - (offsetMs || 0);
    var enc = null;
    if (Math.random() < ENCOUNTER_CHANCE) {
      var frac = 0.45 + Math.random() * 0.25;
      var type = ['skelly_sloop', 'megalodon', 'kraken'][Math.floor(Math.random() * 3)];
      if (faction === 'souls' && Math.random() < 0.5) type = ['cap_gilded', 'cap_shadow', 'cap_ashen'][Math.floor(Math.random() * 3)];
      enc = { at: started + Math.round(dur * frac), type: type, cleared: false };
    }
    return {
      id: rid('v'), faction: faction || 'hoarders',
      from: fromIsland.id, fromName: fromIsland.name,
      to: toIsland.id, toName: toIsland.name,
      startedAt: started, durationMs: dur, arrivalAt: started + dur, remainingMs: dur,
      voyageOrigin: fromIsland.id, voyageDest: toIsland.id, voyageStartMs: started, voyageEtaMs: started + dur,
      chartCells: +chartCells(fromIsland, toIsland).toFixed(2), sailTrim: 0, passiveCatchLog: [], autoAnchor: true,
      status: 'sailing', limping: false, supplies: 3,
      encounter: enc, boss: null, cargo: [], stageDone: false,
      firstMate: null, tailwind: false, stolen: 0
    };
  }

  function islandById(id) {
    for (var i = 0; i < World.islands.length; i++) if (World.islands[i].id === id) return World.islands[i];
    return null;
  }
  function pickIsland(exclude, seed) {
    var list = World.islands.filter(function (i) { return !i.decor && i.id !== exclude && i.kind !== 'seaport'; });
    if (!list.length) return { id: 'crook', name: 'CROOKS HOLLOW' };
    return list[(seed === undefined ? Math.floor(Math.random() * list.length) : seed) % list.length];
  }

  /* ------- economy ------- */
  function speedBonus() {
    var up = window.Game && Game.g ? Game.g.upgrades : null;
    var lvl = up ? (up.speed || 0) : 0;
    return Math.min(0.35, lvl * 0.15);
  }


  function addPersonal(n) {
    S.personal = Math.max(0, S.personal + Math.round(n));
    save(); emit();
    if (window.Cmd && Cmd.check) { try { Cmd.check(); } catch (e) { } }
  }
  function spendPersonal(n) {
    n = Math.round(n);
    if (S.personal < n) return false;
    S.personal -= n; save(); emit(); return true;
  }

  /* The displayed hoard = what the world row says + what is still queued for the server. */
  function pendingHoard() {
    var sum = 0;
    for (var i = 0; i < S.outbox.length; i++) {
      var o = S.outbox[i];
      if (o.world !== S.worldId) continue;
      if (o.op === 'hoard_add') sum += o.n;
      else if (o.op === 'spend') sum -= o.cost;
    }
    return sum;
  }
  /* Legacy 3-tier saves map onto the four restoration stages stored in S.kit (r2/r3/r4). */
  function syncStage() {
    S.kit = S.kit || {};
    var legacy = S.hoardTier | 0;
    if (legacy >= 2 && !S.kit.r2) S.kit.r2 = true;
    if (legacy >= 3 && !S.kit.r3) S.kit.r3 = true;
    if (legacy >= 4 && !S.kit.r4) S.kit.r4 = true;
    if (S.kit.r4) S.hoardTier = 4; else if (S.kit.r3) S.hoardTier = 3; else if (S.kit.r2) S.hoardTier = 2; else S.hoardTier = 1;
    return S.hoardTier;
  }
  function refreshHoard() { S.hoard = Math.max(0, (S.hoardBase | 0) + (inWorld() ? pendingHoard() : 0)); syncStage(); }

  function addHoard(n, key) {
    n = Math.round(n);
    if (n <= 0) return;
    if (inWorld()) queue({ op: 'hoard_add', world: S.worldId, n: n, key: key || Cloud.uuid() });
    else S.hoardBase = (S.hoardBase | 0) + n;
    refreshHoard();
    save(); emit();
  }
  function spendHoardLocal(n) {
    if (S.hoard < n) return false;
    S.hoardBase -= n; refreshHoard(); save(); emit();
    return true;
  }

  /* Loot split shown on the GBA tally screen. */
  function turnIn(base, tier, rep, faction) {
    base = Math.max(0, Math.round(base));
    var defenders = S.voyage && S.voyage.boss ? defendersOf(S.voyage.id).length : 0;
    var coop = 1 + Math.min(3, Math.max(0, defenders - 1)) * 0.10;
    if (S.kit.range) coop += 0.02;
    var total = Math.round(base * coop);
    /* a guild at level 25 pays that faction 5% more, and 10% at level 50 */
    if (window.Extras && Extras.guildPerk) total = Math.round(total * Extras.guildPerk(faction || (S.voyage && S.voyage.faction) || 'hoarders'));
    /* Stage 2 pier + cliff lift: +10% voyage turn-in (the same bonus the K-11 card promises). */
    if (window.Restoration) total = Math.round(total * (1 + Restoration.voyBonus()));
    /* a raised emissary flag multiplies the payout by its grade (only while a flag flies) */
    if (window.Emissary && Emissary.payMult) total = Math.round(total * Emissary.payMult());
    if (dep('grog')) { total = Math.round(total * 1.08); setDep('grog', false); logLine('THE GROG TOAST PAID OFF: +8% ON THAT TURN-IN.'); }
    var personal = Math.round(total * PERSONAL_SHARE);
    var hoard = total - personal;
    if (window.Restoration) hoard = Math.round(hoard * (1 + Restoration.hoardBonus()));   /* summit tavern +15% */
    var aboard = myGuests(), share = 0;
    /* sailing together pays what sailing alone pays: everyone aboard gets the full cut, the hoard its share once */
    if (aboard.length) {
      share = personal;
      if (share > 0) postEvent('share', { to: aboard.map(function (f) { return f.id; }), each: share, key: Cloud.uuid() });
    }
    addPersonal(personal);
    addHoard(hoard);
    var mateBonus = 0, mateName = '';
    var v = S.voyage;
    if (v && v.firstMate && v.stageDone) {
      mateBonus = Math.round(base * MATE_CUT);
      mateName = v.firstMate.name;
      mateCredit(v.firstMate.id, mateBonus);
    }
    var xy = Math.round((rep || 0) * coop);
    return {
      base: base, baseTier: tier, coop: coop, coOpPct: Math.round((coop - 1) * 100),
      total: total, personal: personal, hoard: hoard, rep: xy, share: share, guests: aboard.length,
      mateBonus: mateBonus, mateName: mateName
    };
  }

  /* an island fight pays everyone aboard, whether they fought or not; `fought` were paid on the spot */
  function shareFight(fought, each) {
    var owner = S.boarding ? S.boarding.owner : S.me.id;
    if (!inWorld() || each <= 0) return;
    var to = [owner].concat(guestsOf(owner).map(function (f) { return f.id; }))
      .filter(function (id, i, all) { return id !== S.me.id && fought.indexOf(id) < 0 && all.indexOf(id) === i; });
    if (to.length) postEvent('share', { to: to, each: each, key: Cloud.uuid() });
  }

  /* One 60 / 40 payout for every non-voyage turn-in (trails, secrets, fish, tales, legend, flag retirement).
     Personal gets the rounded 60%, the Crew Hoard gets the exact remainder, so the two always sum to the total. */
  function payout(total, why) {
    total = Math.round(total); if (!isFinite(total) || total < 0) total = 0;
    var personal = Math.round(total * PERSONAL_SHARE), hoard = total - personal;
    if (personal > 0) addPersonal(personal);
    if (hoard > 0) addHoard(hoard);
    return { total: total, personal: personal, hoard: hoard, why: why || '' };
  }

  function mateCredit(pid, amount) {
    for (var i = 0; i < S.friends.length; i++) {
      if (S.friends[i].id === pid) { S.friends[i].earned = (S.friends[i].earned || 0) + amount; }
    }
    if (pid === S.me.id) S.mateEarnings += amount;
  }

  /* ------- offline-safe outbox (every op is idempotent on the server) ------- */
  function queue(op) {
    S.outbox.push(op);
    save();
    setTimeout(poll, 30);
  }
  function isTransient(e) { return !e || !e.status || e.status >= 500 || e.status === 401 || e.status === 408 || e.status === 429; }
  function dropOp(op) {
    var i = S.outbox.indexOf(op);
    if (i >= 0) S.outbox.splice(i, 1);
  }
  function runOp(op) {
    if (op.op === 'hoard_add') {
      return Cloud.rpc('kl_hoard_add', { p_world: op.world, p_n: op.n, p_key: op.key, p_who: S.me.name })
        .then(function (r) { if (r && r.world) setWorld(r.world); });
    }
    if (op.op === 'spend') {
      return Cloud.rpc('kl_hoard_spend', { p_world: op.world, p_action: op.action, p_arg: String(op.arg), p_key: op.key, p_who: S.me.name })
        .then(function (r) {
          if (r && r.world) setWorld(r.world);
          if (r && r.ok === false) notify(r.msg || 'THE HOARD COULD NOT PAY', 'red');
        });
    }
    if (op.op === 'resolve') {
      return Cloud.rpc('kl_resolve_battle', { p_battle: op.battle, p_win: op.win, p_boss_delta: op.bd | 0, p_sloop_delta: op.sd | 0 })
        .then(function (row) { if (row) applyBattleRow(row); });
    }
    if (op.op === 'event') {
      return Cloud.insert('kl_world_events', op.row).catch(function (e) {
        if (e && e.status === 409) return null;     /* already stored: unique (world_id, client_uid) */
        throw e;
      });
    }
    return Promise.resolve();
  }
  function flushOutbox() {
    if (!inWorld() || !S.outbox.length) return Promise.resolve();
    var chain = Promise.resolve();
    S.outbox.slice().forEach(function (op) {
      chain = chain.then(function () {
        return runOp(op).then(function () { dropOp(op); }, function (e) {
          if (isTransient(e)) throw e;
          dropOp(op);
          /* a refused spend must not leave a building standing that the server never charged for */
          if (op.op === 'spend' && S.kit && op.arg) { delete S.kit[String(op.arg)]; refreshHoard(); save(); emit(); }
          var why = String((e && e.message) || 'ERROR');
          if (/BAD_KIT/.test(why)) why = 'THE SERVER PRICE LIST IS OUT OF DATE';
          notify('CREW SYNC REFUSED: ' + why.slice(0, 40).toUpperCase(), 'red');
        });
      });
    });
    return chain.then(function () { refreshHoard(); save(); }, function () { /* transient: keep the rest queued */ });
  }

  /* ------- event stream (server ids + processed set; no watermark loss) ------- */
  function markProcessed(key) {
    S.processed[key] = 1;
    var keys = Object.keys(S.processed);
    if (keys.length > PROCESSED_CAP) {
      keys.sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
      for (var i = 0; i < keys.length - PROCESSED_CAP; i++) delete S.processed[keys[i]];
    }
  }
  function postEvent(kind, payload, voyageId, n) {
    if (!inWorld()) return;
    var uid = Cloud.uuid();
    markProcessed('u:' + uid);          /* our own echo is ignored when the poll returns it */
    queue({
      op: 'event', world: S.worldId,
      row: { world_id: S.worldId, client_uid: uid, user_id: Cloud.userId(), kind: kind, n: n | 0,
        name: S.me.name, voyage_id: voyageId || null, payload: payload || {} }
    });
  }

  function processEvent(ev) {
    if (!ev) return;
    var idKey = String(ev.id);
    if (S.processed[idKey] || S.processed['u:' + ev.client_uid]) { S.processed[idKey] = 1; return; }
    markProcessed(idKey);
    markProcessed('u:' + ev.client_uid);
    var p = ev.payload || {}, mine = ev.user_id === Cloud.userId();
    if (ev.kind === 'log') {
      if (p.text) logLine(p.text);
    } else if (ev.kind === 'hoard') {
      if (!mine) logLine((ev.name || 'A PIRATE') + ' MOVED ' + (ev.n > 0 ? ev.n + 'g INTO' : (-ev.n) + 'g OUT OF') + ' THE HOARD.');
    } else if (ev.kind === 'share') {
      if (!mine && p.to && p.to.indexOf(S.me.id) >= 0 && !S.paid['share:' + p.key]) {
        S.paid['share:' + p.key] = 1;
        addPersonal(p.each | 0);
        logLine('YOUR SHARE OF ' + (ev.name || 'THE CAPTAIN') + "'S HAUL: " + (p.each | 0) + 'g.');
        notify('YOUR SHARE: +' + (p.each | 0) + 'g', 'gold');
      }
    } else if (ev.kind === 'haul') {
      var cut = p.captain === S.me.id ? p.captain_each : (p.to && p.to.indexOf(S.me.id) >= 0 ? p.each : null);
      if (cut !== null && !S.paid['haul:' + p.voyage]) {
        S.paid['haul:' + p.voyage] = 1;
        addPersonal(cut | 0);
        logLine('THE CREW BANKED THE HAUL AT ' + (p.where || 'PORT') + '. YOUR SHARE: ' + (cut | 0) + 'g.');
        notify('HAUL BANKED: +' + (cut | 0) + 'g', 'gold');
      }
      if (p.captain === S.me.id && S.voyage && S.voyage.id === p.voyage) { clearVoyageMirror(); S.voyage = null; }
    } else if (ev.kind === 'course') {
      if (p.captain === S.me.id && p.voyage && (!S.voyage || S.voyage.status === 'done' || S.voyage.id === p.voyage.id)) {
        S.voyage = p.voyage;
        notify('YOUR CREW SET SAIL FOR ' + S.voyage.toName, 'gold');
      }
    } else if (ev.kind === 'cancel') {
      if (p.captain === S.me.id && S.voyage && S.voyage.id === p.voyage && S.voyage.status === 'sailing') {
        clearVoyageMirror(); S.voyage = null;
        /* furl her, or the captain's set sails would keep the wheel in their hands */
        if (window.Game && Game.g) { Game.g.sloop.sail = 0; Game.g.sloop.speed = 0; }
        notify('YOUR CREW CANCELLED THE COURSE', 'gold');
      }
    } else if (ev.kind === 'parked') {
      /* a crewmate sailed her while I was away: she is where they left her */
      if (p.captain === S.me.id && (!S.voyage || S.voyage.status === 'done') && window.Game && Game.g) {
        Game.g.sloop.x = p.x; Game.g.sloop.y = p.y; Game.g.sloop.angle = +p.angle || 0;
        if (Game.g.cam) { Game.g.cam.x = p.x; Game.g.cam.y = p.y; }
      }
    } else if (ev.kind === 'mate_board') {
      var v = S.voyage;
      if (p.owner === S.me.id && v && v.id === p.voyage_id && p.mate && (!v.firstMate || v.firstMate.id === p.mate.id)) {
        v.firstMate = { id: p.mate.id, name: p.mate.name, cosmetics: p.mate.cosmetics };
        logLine(p.mate.name + ' BOARDED YOUR SLOOP AS FIRST MATE.');
        notify(p.mate.name + ' BOARDED AS FIRST MATE', 'gold');
        publish(true);
      }
    } else if (ev.kind === 'mate_leave') {
      var v2 = S.voyage;
      if (p.owner === S.me.id && v2 && v2.id === p.voyage_id && v2.firstMate && v2.firstMate.id === p.mate_id) {
        v2.firstMate = null;
        logLine('YOUR FIRST MATE LEFT THE DECK.');
        publish(true);
      }
    } else if (ev.kind === 'tailwind') {
      applyTailwindCut(voyageById(p.voyage_id), p.cut | 0);
    }
  }

  /* ------- world state mirror ------- */
  /* A world row from a poll that began before one of our own hoard writes landed, or while a spend is still queued,
     is older than what we already know: it must not roll the hoard, tier or kit back. Replies to our own RPCs
     (stale = false) are always the newest word. */
  function setWorld(w, stale) {
    if (!w || w.id !== S.worldId) return;
    applyWorldReset(w);
    if (!stale) NET.mutSeq = (NET.mutSeq | 0) + 1;
    var pendingSpend = S.outbox.some(function (o) { return o.op === 'spend'; });
    if (!(stale && pendingSpend) && !(stale && NET.mutSeq !== NET.pollSeq)) {
      S.hoardBase = w.hoard | 0;
      S.hoardTier = w.hoard_tier || 1;
      S.kit = w.kit || {};
      syncStage();
    }
    S.founderId = w.founder_id || S.founderId || '';
    S.worldName = w.name; S.inviteCode = w.invite_code; S.crewName = String(w.name || '').toUpperCase();
    refreshHoard();
  }

  function publicCos() {
    var c = {};
    for (var k in S.me.cosmetics) c[k] = S.me.cosmetics[k];
    c.ship = S.me.ship;
    return c;
  }
  /* what turnIn adds for this pirate, apart from crew size and one-off toasts */
  function payBonus(faction) {
    var m = S.kit.range ? 1.02 : 1;
    try {
      if (window.Extras && Extras.guildPerk) m *= Extras.guildPerk(faction || 'hoarders');
      if (window.Restoration) m *= 1 + Restoration.voyBonus();
      if (window.Emissary && Emissary.payMult) m *= Emissary.payMult();
    } catch (e) { }
    return +m.toFixed(3);
  }
  function snapshotOf(v) {
    var o = {};
    for (var k in v) if (k !== 'boss' && k !== 'defenders' && k !== 'battle' && k !== 'stowed') o[k] = v[k];
    o.payMult = payBonus(v.faction);
    return o;
  }
  /* one snapshot upload at a time: a slow older PATCH can never land after a newer one */
  function publish(force) {
    if (!inWorld() || waitingForCrew()) return;
    if (NET.pubBusy) { NET.pubAgain = true; return; }
    var snap = S.voyage ? snapshotOf(S.voyage) : null;
    var sj = JSON.stringify(snap);
    var t = now();
    if (!force && sj === NET.lastPub && t - NET.lastPubAt < 8000) return;
    NET.lastPub = sj; NET.lastPubAt = t;
    var ship = null;
    try {
      var g = Game.g.sloop, vv = S.voyage;
      ship = {
        x: Math.round(g.x), y: Math.round(g.y), angle: +(+g.angle).toFixed(2),
        voyageOrigin: vv ? vv.voyageOrigin : null, voyageDest: vv ? vv.voyageDest : null,
        payMult: payBonus('hoarders'),
        voyageStartMs: vv ? vv.voyageStartMs : null, voyageEtaMs: vv ? vv.voyageEtaMs : null,
        sailTrim: vv ? (vv.sailTrim || 0) : 0, passiveCatchLog: vv ? (vv.passiveCatchLog || []) : []
      };
    } catch (e) { }
    if (S.boarding) ship = null;
    NET.pubBusy = true;
    var row = { voyage: snap, ship: ship, cosmetics: publicCos(), pirate_name: S.me.name, updated_at: new Date().toISOString() };
    /* only sent once used, so a crew without the helm update keeps publishing */
    if (typeof S.courseLock === 'boolean') row.course_lock = S.courseLock;
    Cloud.patch('kl_world_members?world_id=eq.' + S.worldId + '&user_id=eq.' + Cloud.userId(), row).catch(function () { NET.lastPub = ''; }).then(function () {
      NET.pubBusy = false;
      if (NET.pubAgain) { NET.pubAgain = false; publish(true); }
    });
  }

  function applyMembers(members, serverNow) {
    var me = Cloud.userId(), out = [];
    S.memberCount = members.length;
    var mine = null;
    members.forEach(function (m) {
      if (m.user_id === me) { mine = m; return; }
      var f = friendById(m.user_id) || { id: m.user_id };
      f.real = true; f.name = m.name || 'PIRATE'; f.cosmetics = m.cosmetics || {}; f.ship = m.ship || null;
      f.aboard = m.aboard || null;
      f.locked = !!m.locked;
      var seen = Date.parse(m.updated_at);
      f.away = !!(serverNow && seen && serverNow - seen > AWAY_MS);
      var snap = m.voyage;
      if (snap && snap.id) {
        var cur = f.voyage && f.voyage.id === snap.id ? f.voyage : null;
        if (cur) {
          var keep = { boss: cur.boss, defenders: cur.defenders, battle: cur.battle, barrelsCollected: cur.barrelsCollected };
          var optimisticMate = cur.firstMate;
          for (var k in snap) cur[k] = snap[k];
          cur.boss = keep.boss; cur.defenders = keep.defenders; cur.battle = keep.battle;
          if (keep.barrelsCollected && !snap.barrelsCollected) cur.barrelsCollected = keep.barrelsCollected;
          if (!snap.firstMate && optimisticMate && S.boarding && S.boarding.voyage === snap.id && now() - S.boarding.at < 10000) {
            cur.firstMate = optimisticMate;
          }
        } else f.voyage = snap;
      } else f.voyage = null;
      out.push(f);
    });
    S.friends = out;
    /* a poll that started before my own join or leave is stale about my berth */
    if (NET.mutSeq === NET.pollSeq) applyBerth(mine && mine.aboard);
    crewTheShip();
  }

  /* ------- joining a crewmate's ship ------- */
  /* A guest may have banked or re-charted my voyage while I was away: for a few seconds after
     opening, hear the crew before delivering or publishing my own copy. Offline, carry on. */
  function waitingForCrew() { return inWorld() && !NET.synced && now() - BOOT < 12000; }

  /* The captain's game is closed and the ship has arrived: bank the haul for everyone aboard. */
  function haulValue(v) {
    var tier = v.faction === 'merchant' ? 1 : 2, count = 2 + (v.stageDone ? 1 : 0);   /* the guest aboard counts as mate */
    var chests = (v.cargo || []).map(function (c) { return c.tier | 0; });
    if (v.status === 'sailing') for (var i = 0; i < count; i++) chests.push(Math.min(3, tier + (i === count - 1 && count > 2 ? 1 : 0)));
    var base = chests.slice(0, 5).reduce(function (sum, t) { return sum + CHEST_VALUE[Math.max(0, Math.min(3, t))]; }, 0);
    return Math.round(base * clamp(+v.payMult || 1, 1, 2));
  }
  function bankForCaptain() {
    var f = S.boarding && friendById(S.boarding.owner), v = f && f.voyage;
    if (!f || !f.away || !v || v.status === 'done' || NET.banking) return;
    var held = v.encounter && !v.encounter.cleared ? SLIP_MS : 0;
    if (v.status !== 'landfall' && now() < v.arrivalAt + held) return;
    NET.banking = true;
    Cloud.rpc('kl_finish_voyage', { p_world: S.worldId, p_captain: f.id, p_voyage: v.id, p_value: haulValue(v) })
      .then(function () { NET.banking = false; poll(); }, function () { NET.banking = false; });
  }
  /* why a guest cannot set the next course right now; '' when they can */
  function guestCourseBlock() {
    var f = S.boarding && friendById(S.boarding.owner);
    if (!f) return 'NOT ABOARD A SHIP';
    if (f.locked) return 'THE CAPTAIN LOCKED THE COURSE';
    if (window.Helm && Helm.holder()) return Helm.holder() + ' HAS THE HELM';
    if (f.voyage && f.voyage.status !== 'done') return 'SHE IS STILL UNDERWAY';
    return '';
  }
  function guestCancel() {
    var f = S.boarding && friendById(S.boarding.owner), v = f && f.voyage;
    if (!v || v.status !== 'sailing') return Promise.reject(new Error('NO COURSE TO CANCEL'));
    return Cloud.rpc('kl_guest_cancel', { p_world: S.worldId, p_captain: f.id, p_voyage: v.id }).then(function () {
      f.voyage = null;
      logLine('YOU CANCELLED THE COURSE TO ' + v.toName + '.');
      save(); emit(); poll();
    }, function (e) { throw new Error(shipError(e)); });
  }
  /* the captain's lock: nobody else sets or cancels the course, or takes the wheel */
  function courseLocked() { return !!S.courseLock; }
  function setCourseLock(on) {
    S.courseLock = !!on;
    logLine(on ? 'COURSE LOCKED: ONLY YOU SAIL HER.' : 'COURSE UNLOCKED: THE CREW MAY SAIL HER.');
    save(); emit(); publish(true);
  }
  /* `chart` plots the water route (Expedition owns the map) */
  function guestCourse(fromId, toId, chart) {
    var f = S.boarding && friendById(S.boarding.owner);
    var from = islandById(fromId), to = islandById(toId);
    if (guestCourseBlock() || !from || !to) return Promise.reject(new Error(guestCourseBlock() || 'NO SUCH ISLAND'));
    var v = makeVoyage(from, to, ['hoarders', 'souls', 'merchant'][(S.log.length) % 3]);
    v.durationMs = voyageDuration(from, to);
    v.arrivalAt = now() + v.durationMs; v.voyageEtaMs = v.arrivalAt; v.voyageStartMs = v.startedAt;
    v.voyageOrigin = from.id; v.voyageDest = to.id;
    v.payMult = (f.ship && +f.ship.payMult) || 1;     /* the captain's own bonuses, as they last sent them */
    if (!chart(v)) return Promise.reject(new Error('NO CLEAR WATER COURSE TO ' + to.name));
    return Cloud.rpc('kl_guest_course', { p_world: S.worldId, p_captain: f.id, p_voyage: v }).then(function () {
      f.voyage = v;
      logLine('YOU CHARTED A COURSE TO ' + to.name + '.');
      save(); emit(); poll();
    }, function (e) {
      throw new Error(/UNDERWAY/.test(String(e && e.message)) ? 'A CREWMATE ALREADY SET THE COURSE' : shipError(e));
    });
  }
  function applyBerth(captainId) {
    var was = S.boarding && S.boarding.owner;
    if (captainId) {
      var f = friendById(captainId);
      if (!f) return;
      S.boarding = { owner: f.id, name: f.name, voyage: f.voyage ? f.voyage.id : null, at: was === f.id ? S.boarding.at : now() };
    } else if (was) {
      S.boarding = null;
      notify('YOU ARE BACK ON YOUR OWN SLOOP', 'teal');
      ashoreFns.forEach(function (fn) { try { fn(); } catch (e) { } });
    }
  }
  function onAshore(fn) { ashoreFns.push(fn); }
  function berthsFor(cosmetics) {
    var k = cosmetics && cosmetics.ship && cosmetics.ship.klass;
    return k === 'galleon' ? 3 : k === 'brigantine' ? 2 : 1;
  }
  function guestsOf(captainId) {
    var out = S.friends.filter(function (f) { return f.aboard === captainId; });
    if (captainId !== S.me.id && S.boarding && S.boarding.owner === captainId) out.push(S.me);
    return out;
  }
  function myGuests() { return inWorld() ? guestsOf(S.me.id) : []; }
  /* the first guest stands as first mate on whatever voyage I am sailing */
  function crewTheShip() {
    var v = S.voyage;
    if (!v) return;
    var g = myGuests();
    if (v.firstMate && !g.some(function (f) { return f.id === v.firstMate.id; })) v.firstMate = null;
    if (!v.firstMate && g.length) v.firstMate = { id: g[0].id, name: g[0].name, cosmetics: g[0].cosmetics };
  }
  function shipError(e) {
    var why = String((e && e.message) || '');
    if (/SHIP_FULL/.test(why)) return 'THAT SHIP IS FULL';
    if (/CAPTAIN_IS_A_GUEST/.test(why)) return 'THEY ARE ABOARD ANOTHER SHIP';
    if (/COURSE_LOCKED/.test(why)) return 'THE CAPTAIN LOCKED THE COURSE';
    if (/kl_board_ship|kl_leave_ship|schema cache|HTTP 404/i.test(why)) return 'SHIP JOINING IS NOT SWITCHED ON YET';
    return 'COULD NOT REACH THE CREW. TRY AGAIN';
  }
  /* cancels whatever I was sailing: the caller warns first */
  function joinShip(captainId) {
    if (!inWorld() || !friendById(captainId)) return Promise.reject(new Error('NO SHIP'));
    return Cloud.rpc('kl_board_ship', { p_world: S.worldId, p_captain: captainId }).then(function () {
      NET.mutSeq++;
      clearVoyageMirror();
      S.voyage = null; PEND = {}; INFL = {};
      S.friends.forEach(function (f) { if (f.aboard === S.me.id) f.aboard = null; });
      applyBerth(captainId);
      logLine('CAME ABOARD ' + S.boarding.name + "'S SHIP.");
      save(); emit(); publish(true); poll();
    }, function (e) { throw new Error(shipError(e)); });
  }
  function leaveShip() {
    if (!S.boarding) return Promise.resolve();
    return Cloud.rpc('kl_leave_ship', { p_world: S.worldId }).then(function () {
      NET.mutSeq++;
      applyBerth(null);
      save(); emit(); publish(true); poll();
    }, function (e) { throw new Error(shipError(e)); });
  }

  function mergeRowDefenders(v, row) {
    var old = v.defenders || [], out = [], t = now(), seen = {};
    (row.active_defenders || []).forEach(function (d) {
      var prev = null;
      for (var i = 0; i < old.length; i++) if (old[i].pid === d.pid) prev = old[i];
      var changed = !prev || prev.srv !== d.last;
      var entry = {
        pid: d.pid, name: d.name, cosmetics: d.cosmetics, srv: d.last,
        station: (d.pid === S.me.id && prev) ? prev.station : d.station,
        last: changed || d.pid === S.me.id ? t : prev.last
      };
      if (d.pid !== S.me.id && t - entry.last > 30000) return;     /* missed heartbeats: gone */
      seen[d.pid] = 1;
      out.push(entry);
    });
    /* keep my local entry and the local AI first mate until the row says otherwise */
    old.forEach(function (d) { if (!seen[d.pid] && (d.ai || d.pid === S.me.id)) out.push(d); });
    v.defenders = out;
  }

  function applyBattleRow(row) {
    if (!row || !row.voyage_id) return;
    var v = voyageById(row.voyage_id);
    if (!v) return;
    v.battle = v.battle || {};
    v.battle.id = row.id; v.battle.status = row.status; v.battle.type = row.encounter_type; v.battle.result = row.result;
    if (row.status === 'active') {
      var pend = PEND[v.id] || { boss: 0, sloop: 0 }, fl = INFL[v.id] || { boss: 0, sloop: 0 };
      v.boss = v.boss || { type: row.encounter_type };
      v.boss.type = row.encounter_type;
      /* a helper's phone first learns of the fight from this row: a captain must still look like one */
      v.boss.captain = (BOSSES[row.encounter_type] || {}).captain || null;
      if (!v.boss.name || row.encounter_type === 'megalodon') v.boss.name = bossLabel(v, row.encounter_type);
      v.boss.maxHp = row.max_boss_hp; v.boss.maxSloopHp = row.max_sloop_hp;
      v.boss.hp = clamp(row.boss_hp + pend.boss + fl.boss, 0, row.max_boss_hp);
      v.boss.sloopHp = clamp(row.sloop_hp + pend.sloop + fl.sloop, 0, row.max_sloop_hp);
      mergeRowDefenders(v, row);
      if (v.battle.needStation && S.activeVoyageId === v.id) { v.battle.needStation = false; sendStation(v); }
    } else {
      onBattleResolved(v, row);
    }
  }

  function rewardFor(type) { return 120 + (type === 'kraken' ? 3 : 2) * 60; }

  /* Runs once per battle per device, whoever resolved it. */
  function onBattleResolved(v, row) {
    var win = row.result === 'win';
    var firstTime = !v.battle.applied;
    v.battle.applied = true;
    /* 1. every defender is paid their Personal Gold exactly once */
    if (win && !S.paid[row.id]) {
      var defended = (row.active_defenders || []).some(function (d) { return d.pid === S.me.id; });
      if (defended) {
        S.paid[row.id] = 1;
        var hero = rewardFor(row.encounter_type);
        S.heroism += hero;
        S.personal += hero;
        logLine('RESCUE: ' + bossLabel(v, row.encounter_type) + ' BEATEN. +' + hero + ' PERSONAL GOLD AND HEROISM.');
      }
    }
    /* 2. the voyage owner moves their own sloop on (cargo, cleared, back to sailing) */
    if (S.voyage && S.voyage.id === v.id) {
      if (firstTime || (v.encounter && !v.encounter.cleared)) applyResolutionToVoyage(v, win, row.encounter_type);
    } else {
      v.boss = null;
    }
    /* 3. an open battle screen on this voyage ends the same way */
    if (window.Battle && Battle.syncResolved) { try { Battle.syncResolved(v.id, win); } catch (e) { } }
    save(); emit();
  }

  function applyState(st) {
    if (!st) return;
    if (!st.world) {
      /* no longer a member of this world */
      notify('YOU ARE NO LONGER IN ' + (S.worldName || 'THAT WORLD'), 'red');
      leaveLocal();
      return;
    }
    setWorld(st.world, true);
    applyMembers(st.members || [], st.server_now);
    (st.battles || []).forEach(applyBattleRow);
    var maxId = S.cursor;
    (st.events || []).forEach(function (ev) {
      processEvent(ev);
      if (ev.id > maxId) maxId = ev.id;
    });
    S.cursor = maxId;
    NET.synced = true;
    standIn();
    save(); emit();
    bankForCaptain();
  }

  function flushBattle() {
    if (!inWorld()) return Promise.resolve();
    var jobs = [];
    Object.keys(PEND).forEach(function (vid) {
      var p = PEND[vid], v = voyageById(vid);
      if (!v || !v.battle || v.battle.status === 'resolved') { delete PEND[vid]; return; }
      if (!v.battle.id || (!p.boss && !p.sloop)) return;
      var d = { boss: p.boss, sloop: p.sloop };
      p.boss = 0; p.sloop = 0;
      INFL[vid] = d;
      jobs.push(Cloud.rpc('kl_battle_delta', { p_battle: v.battle.id, p_boss_delta: d.boss, p_sloop_delta: d.sloop })
        .then(function (row) { delete INFL[vid]; applyBattleRow(row); }, function () {
          delete INFL[vid]; p.boss += d.boss; p.sloop += d.sloop;     /* network blip: try again next tick */
        }));
    });
    return Promise.all(jobs);
  }

  function poll() {
    if (!inWorld() || NET.polling) return;
    NET.polling = true;
    /* an SOS raised while offline registers itself as soon as the network is back */
    if (S.voyage && S.voyage.status === 'under_attack') registerBattle(S.voyage);
    flushOutbox().then(flushBattle).then(function () {
      NET.pollSeq = NET.mutSeq | 0;
      return Cloud.rpc('kl_world_state', { p_world: S.worldId, p_since: Math.max(0, S.cursor - 100) });
    }).then(function (st) { NET.ok = true; applyState(st); })
      .catch(function () { NET.ok = false; })
      .then(function () { NET.polling = false; publish(false); });
  }

  /* ------- defenders & stations ------- */
  function defendersOf(voyageId) {
    var v = voyageById(voyageId);
    if (!v) return [];
    v.defenders = v.defenders || [];
    return v.defenders;
  }
  function sendStation(v) {
    if (!inWorld() || !v.battle || !v.battle.id) { if (v.battle) v.battle.needStation = true; return; }
    var mine = null, list = defendersOf(v.id);
    for (var i = 0; i < list.length; i++) if (list[i].pid === S.me.id) mine = list[i];
    Cloud.rpc('kl_battle_station', {
      p_battle: v.battle.id, p_station: mine ? mine.station : 'port', p_name: S.me.name, p_cosmetics: S.me.cosmetics
    }).then(function (row) { if (row) applyBattleRow(row); }).catch(function () { });
  }
  function setStation(station, voyageId) {
    var v = voyageId ? voyageById(voyageId) : (S.activeVoyageId ? voyageById(S.activeVoyageId) : S.voyage);
    if (!v) return;
    var list = defendersOf(v.id);
    var mine = null;
    for (var i = 0; i < list.length; i++) if (list[i].pid === S.me.id) mine = list[i];
    if (!mine) { mine = { pid: S.me.id, name: S.me.name, cosmetics: S.me.cosmetics, station: station, last: now() }; list.push(mine); }
    mine.station = station; mine.last = now();
    sendStation(v);
    save();
  }
  /* keeps this pirate's gun listed on every other phone while the fight lasts */
  function heartbeatStation() {
    var v = S.activeVoyageId ? voyageById(S.activeVoyageId) : null;
    if (v && v.battle && v.battle.status === 'active' && window.Battle && Battle.isOpen && Battle.isOpen()) sendStation(v);
  }
  function joinBattle(voyageId) {
    var v = voyageById(voyageId);
    if (!v) return null;
    S.activeVoyageId = voyageId;
    v.defenders = v.defenders || [];
    var has = false;
    for (var i = 0; i < v.defenders.length; i++) if (v.defenders[i].pid === S.me.id) has = true;
    if (!has) {
      v.defenders.push({ pid: S.me.id, name: S.me.name, cosmetics: S.me.cosmetics, station: 'port', last: now() });
      logLine(S.me.name + ' manned the cannons aboard ' + v.toName + ' RUN.');
    }
    sendStation(v);
    save();
    return v;
  }

  function addPending(v, boss, sloop) {
    if (!inWorld() || !v.battle || v.battle.status === 'resolved') return;
    var p = PEND[v.id] = PEND[v.id] || { boss: 0, sloop: 0 };
    p.boss += boss; p.sloop += sloop;
  }
  function damage(voyageId, n) {
    var v = voyageById(voyageId);
    if (!v || !v.boss) return;
    var d = Math.min(Math.round(n), v.boss.hp);
    v.boss.hp -= d;
    addPending(v, -d, 0);
  }
  function repair(voyageId, n) {
    var v = voyageById(voyageId);
    if (!v || !v.boss) return;
    var before = v.boss.sloopHp;
    v.boss.sloopHp = clamp(before + Math.round(n), 0, v.boss.maxSloopHp);   /* sender-side clamp */
    addPending(v, 0, v.boss.sloopHp - before);
  }
  function hullDamage(voyageId, n) {
    n = Math.abs(Math.round(n));
    if (window.Extras) n = Extras.absorbHull(n);
    if (n > 0) repair(voyageId, -n);
  }

  /* ------- voyages ------- */
  function voyageById(id) {
    if (!id) return null;
    if (S.voyage && S.voyage.id === id) return S.voyage;
    if (S.boarding) {
      var f = friendById(S.boarding.owner);
      if (f && f.voyage && f.voyage.id === id) return f.voyage;
    }
    for (var i = 0; i < S.friends.length; i++) {
      if (S.friends[i].voyage && S.friends[i].voyage.id === id) return S.friends[i].voyage;
    }
    return null;
  }
  function friendById(id) {
    for (var i = 0; i < S.friends.length; i++) if (S.friends[i].id === id) return S.friends[i];
    return null;
  }
  function ownerIdOf(v) {
    if (S.voyage && S.voyage.id === v.id) return S.me.id;
    for (var i = 0; i < S.friends.length; i++) if (S.friends[i].voyage && S.friends[i].voyage.id === v.id) return S.friends[i].id;
    return '';
  }

  function startVoyage(fromIslandId, faction, toIslandId) {
    if (S.boarding) { notify('YOU ARE ABOARD ANOTHER SHIP', 'grey'); return null; }
    if (S.voyage && S.voyage.status !== 'done') return S.voyage;
    var from = islandById(fromIslandId) || { id: 'plunder', name: 'PLUNDER OUTPOST' };
    var to = toIslandId ? islandById(toIslandId) : null;
    if (!to || to.id === from.id) {
      /* a normal run is a neighbouring hop, not the far side of the chart */
      var pool = World.islands.filter(function (i) {
        if (i.decor || i.id === from.id || i.kind === 'seaport') return false;
        var d = chartCells(from, i);
        return d >= 1 && d <= 7;
      });
      if (!pool.length) pool = World.islands.filter(function (i) { return !i.decor && i.id !== from.id && i.kind !== 'seaport'; });
      to = pool[Math.floor(Math.random() * pool.length)] || { id: 'crook', name: 'CROOKS HOLLOW' };
    }
    var v = makeVoyage(from, to, faction);
    if (window.Arc && Arc.introCalm && Arc.introCalm()) v.encounter = null;   /* calm Golden Sands -> K-11 intro sail */
    if (window.Restoration && Restoration.shopOwned('galley')) v.supplies = (v.supplies | 0) + 1;   /* hot ration at home */
    v.durationMs = voyageDuration(from, to);
    v.arrivalAt = now() + v.durationMs;
    v.voyageEtaMs = v.arrivalAt;
    if (v.encounter) {
      var frac = 0.45 + Math.random() * 0.25;
      v.encounter.at = now() + Math.round(v.durationMs * frac);
    }
    /* a raised flag draws the attention of the Crimson Reapers */
    if (!(window.Arc && Arc.introCalm && Arc.introCalm()) && window.Emissary && Emissary.hunterRoll && Emissary.hunterRoll()) {
        v.encounter = { at: now() + Math.round(v.durationMs * 0.55), type: 'skelly_sloop', cleared: false, hunter: true };
      notify('A CRIMSON REAPER HUNTER SAILS FOR YOU', 'red');
    }
    S.voyage = v;
    crewTheShip();
    logLine('VOYAGE SIGNED: ' + from.name + ' TO ' + to.name + ' FOR THE ' + FACTION[faction].name + '.');
    save(); emit();
    publish(true);
    return v;
  }

  /* Display name for an encounter: Megalodon variants use their own name (Shrouded Ghost, Shadowmaw ...) */
  function bossLabel(v, type) {
    type = type || (v && v.boss && v.boss.type) || (v && v.encounter && v.encounter.type) || 'skelly_sloop';
    if (type === 'megalodon' && window.Bosses && Bosses.megName) return Bosses.megName(Bosses.megVariant(v));
    return (BOSSES[type] || { name: 'MONSTER' }).name;
  }

  function bossFor(v) {
    var def = BOSSES[(v.encounter && v.encounter.type) || 'skelly_sloop'];
    var btype = (v.encounter && v.encounter.type) || 'skelly_sloop';
    var bname = btype === 'megalodon' ? bossLabel(v, btype) : (def.short || def.name);
    var hull = def.sloop + (S.kit.kitchen ? 10 : 0);
    var up = window.Game && Game.g ? Game.g.upgrades : null;
    if (up && up.hull) hull += 30;
    /* a galleon can take a beating, a sloop cannot */
    if (window.Cosmetics && Cosmetics.shipClass) hull = Math.round(hull * Cosmetics.shipClass().hull);
    if (window.Restoration) hull = Math.round(hull * (1 + Restoration.hullBonus()));   /* dry-dock */
    var wear = (window.Game && Game.g && Game.g.hullWear) || 0;
    hull = Math.max(30, hull - wear);   /* shoal scrapes come out of the battle hull until repaired */
    /* a captain sails a skeleton sloop hull, so the boarding fight is the same fight */
    var cap = def.captain || null;
    return { type: btype, captain: cap, name: bname,
      hp: def.hp, maxHp: def.hp, sloopHp: hull, maxSloopHp: hull };
  }

  /* Registers the SOS on the world's active battle row (idempotent per voyage). */
  function registerBattle(v) {
    if (!inWorld() || (v.battle && v.battle.id) || !v.boss) return;
    var owner = ownerIdOf(v);
    if (!owner) return;
    v.battle = v.battle || { status: 'active' };
    if (now() - (v.battle.reg || 0) < 5000) return;      /* a request is already on its way */
    v.battle.reg = now();
    Cloud.rpc('kl_begin_battle', {
      p_world: S.worldId, p_voyage: v.id, p_owner: owner, p_type: v.boss.type,
      p_boss_hp: v.boss.maxHp, p_sloop_hp: v.boss.maxSloopHp
    }).then(function (row) { if (v.battle) v.battle.reg = 0; applyBattleRow(row); }).catch(function (e) {
      if (v.battle) { v.battle.reg = 0; v.battle.fail = (v.battle.fail || 0) + 1; }
      if (!v.battle || v.battle.fail <= 1 || v.battle.fail % 8 === 1) notify('SOS REGISTRATION FAILED - RETRYING', 'red');
      NET.ok = false;
      if (window.console && console.warn) { try { console.warn('kl_begin_battle failed', e && e.message ? e.message : e); } catch (e2) { } }
    });
  }

  function beginBattle(v) {
    v.boss = v.boss || bossFor(v);
    var mineV = S.voyage && S.voyage.id === v.id;
    if (mineV) {
      var met = v.encounter && v.encounter.at ? v.encounter.at : now();
      v.remainingMs = Math.max(12000, v.arrivalAt - met);
      v.bossAt = met;
      v.status = 'under_attack';
      S.boarding = null;
    }
    v.battle = v.battle || { status: 'active' };
    registerBattle(v);
    if (mineV) logLine('[!] SOS: ' + bossLabel(v) + ' is on ' + v.toName + ' RUN. ' + S.me.name + ' called the crew.');
    save(); emit();
    if (mineV) publish(true);
  }

  /* Cancel a sailing voyage at sea. No cargo, no payout, no encounter. The caller (Expedition.cancelCourse)
     has already parked the sloop where the route clock says she is. */
  function cancelVoyage() {
    var v = S.voyage;
    if (!v || v.status !== 'sailing') return false;
    var to = v.toName;
    clearVoyageMirror();
    S.voyage = null;
    PEND = {}; INFL = {};
    logLine('COURSE TO ' + to + ' CANCELLED AT SEA. THE SLOOP HOLDS HER WATER.');
    save(); emit();
    publish(true);
    return true;
  }

  function deliverCargo(v) {
    v.status = 'landfall';
    var tier = v.faction === 'souls' ? 2 : v.faction === 'merchant' ? 1 : 2;
    var count = 1 + (v.stageDone ? 1 : 0) + (v.firstMate ? 1 : 0);
    v.cargo = v.cargo || [];
    var kinds = ['CHEST', 'CRATE', 'SKULL'];
    for (var i = 0; i < count; i++) {
      if (v.cargo.length >= 5) break;
      v.cargo.push({ tier: Math.min(3, tier + (i === count - 1 && count > 2 ? 1 : 0)), ashen: false, kind: kinds[(i + tier) % 3] });
    }
    logLine(v.toName + ' LANDFALL. ' + v.cargo.length + ' CARGO WAITS ON THE DECK.');
    /* v167: count completed captain voyages for the OLD SALT commendation (one per voyage) */
    if (v === S.voyage && !v.cmdVoy && window.Cmd && Cmd.bump) { v.cmdVoy = 1; Cmd.bump('voyage', 1); }
    emit();
  }

  /* ------- unanswered attacks ------- */
  /* anyone at a station in the last minute, here or on another phone */
  function manned(v) {
    if (window.Battle && Battle.isOpen && Battle.isOpen() && S.activeVoyageId === v.id) return true;
    var t = now();
    return (v.defenders || []).some(function (d) { return !d.ai && t - (d.last || 0) < 60000; });
  }
  /* ten minutes with nobody at the guns: she slips away, nothing won or lost, and sails on */
  function slipAway(v, remaining) {
    var met = v.encounter.at;
    v.encounter.cleared = true;
    v.status = 'sailing'; v.boss = null; v.battle = null; v.bossAt = 0; v.defenders = [];
    v.arrivalAt = met + SLIP_MS + remaining; v.voyageEtaMs = v.arrivalAt;
    logLine('NOBODY MANNED THE GUNS. SHE SLIPPED AWAY ON THE ' + v.toName + ' RUN.');
    if (inWorld()) Cloud.rpc('kl_slip_battle', { p_world: S.worldId, p_voyage: v.id }).catch(function () { });
    publish(true);
  }
  /* the captain is ashore: the crew aboard raises the attack that is due on their voyage */
  function standIn() {
    var f = S.boarding && friendById(S.boarding.owner), v = f && f.voyage;
    if (!v || v.status === 'done') return;
    var e = v.encounter, t = now();
    var due = !!(f.away && e && !e.cleared && t >= e.at && t < e.at + SLIP_MS);
    if (due) {
      v.status = 'under_attack'; v.bossAt = e.at; v.boss = v.boss || bossFor(v);
      registerBattle(v);
    } else if (f.away && v.status === 'under_attack' && e && t >= e.at + SLIP_MS && !manned(v)) {
      v.status = 'sailing'; v.boss = null; v.battle = null;
      Cloud.rpc('kl_slip_battle', { p_world: S.worldId, p_voyage: v.id }).catch(function () { });
    }
    if (v.status === 'under_attack' && S.alerted !== v.id) {
      S.alerted = v.id;
      notify('ALL HANDS: ' + bossLabel(v) + '! ANSWER THE SOS', 'red');
    }
  }
  /* how many pirates sail this ship, captain included */
  function crewAboard(v) {
    var owner = v && ownerIdOf(v);
    return owner ? 1 + guestsOf(owner).length : 1;
  }

  function tickVoyage() {
    var t = now(), changed = false;
    if (S.voyage && !waitingForCrew()) {
      var v = S.voyage;
      if (v.status === 'sailing') {
        if (v.encounter && !v.encounter.cleared && t >= v.encounter.at) {
          if (t >= v.encounter.at + SLIP_MS && !(v.battle && v.battle.status === 'active' && manned(v))) slipAway(v, Math.max(12000, v.arrivalAt - v.encounter.at));
          else beginBattle(v);
          changed = true;
        } else if (t >= v.arrivalAt) {
          deliverCargo(v); changed = true;
          publish(true);
        }
      } else if (v.status === 'under_attack' && v.encounter && t >= (v.bossAt || v.encounter.at) + SLIP_MS && !manned(v)) {
        slipAway(v, v.remainingMs || 12000);
        changed = true;
      }
    }
    /* simulated friends sail on their own clocks; real crewmates are driven by their own phones */
    for (var i = 0; i < S.friends.length; i++) {
      var f = S.friends[i], fv = f.voyage;
      if (!fv || f.real) continue;
      if (fv.status === 'sailing') {
        if (fv.encounter && !fv.encounter.cleared && t >= fv.encounter.at) {
          fv.boss = fv.boss || bossFor(fv);
          fv.remainingMs = Math.max(12000, fv.arrivalAt - t);
          fv.status = 'under_attack';
          logLine(f.name + ' SENT A CREW SOS FROM THE ' + fv.toName + ' RUN.');
          changed = true;
        } else if (t >= fv.arrivalAt) {
          deliverCargo(fv); changed = true;
        }
      } else if (fv.status === 'under_attack') {
        /* unassisted friends fight on their own after a while */
        if (t - (fv.bossAt || (fv.bossAt = t)) > 150000) {
          resolveBattle(fv, Math.random() > 0.25);
          changed = true;
        }
      } else if (fv.status === 'landfall' && t > fv.arrivalAt + 240000) {
        /* their next voyage begins */
        var from = islandById(fv.to) || pickIsland();
        f.voyage = makeVoyage(from, pickIsland(from.id), ['hoarders', 'souls', 'merchant'][i % 3]);
        f.voyage.arrivalAt = now() + f.voyage.durationMs;
        changed = true;
      }
    }
    if (changed) { save(); emit(); }
  }

  function sosList() {
    var list = [];
    if (S.voyage && S.voyage.status === 'under_attack') {
      list.push({ owner: S.me.id, ownerName: S.me.name, v: S.voyage, mine: true });
    }
    for (var i = 0; i < S.friends.length; i++) {
      var f = S.friends[i];
      if (f.voyage && f.voyage.status === 'under_attack' && !(f.voyage.battle && f.voyage.battle.status === 'resolved')) {
        list.push({ owner: f.id, ownerName: f.name, v: f.voyage, mine: false });
      }
    }
    return list;
  }

  /* The owner's sloop moves on once the encounter is settled. Idempotent. */
  function applyResolutionToVoyage(v, win, type) {
    if (!v.encounter || v.encounter.cleared) return false;
    type = type || (v.boss && v.boss.type) || v.encounter.type || 'skelly_sloop';
    v.cargo = v.cargo || [];
    v.encounter.cleared = true;
    v.status = 'sailing';
    v.bossAt = 0;
    if (win) {
      var bonusTier = type === 'kraken' ? 3 : 2;
      v.cargo.push({ tier: bonusTier, ashen: false, kind: type === 'megalodon' ? 'MEAT' : 'CAPTAIN' });
      v.arrivalAt = now() + v.remainingMs;
      logLine('BONUS LOOT ABOARD AFTER THE ' + bossLabel(v, type) + '.');
    } else {
      if (v.cargo.length) v.cargo.pop();
      else if (v.supplies > 0) v.supplies--;
      v.stolen = (v.stolen || 0) + 1;
      v.limping = true;
      v.remainingMs = Math.round(v.remainingMs * 2);
      v.arrivalAt = now() + v.remainingMs;
      logLine('THE ' + bossLabel(v, type) + ' TOOK CARGO AND LEFT THE SLOOP LIMPING AT HALF SPEED.');
    }
    v.boss = null;
    publish(true);
    return true;
  }

  /* Win/lose resolution. Never deletes the voyage, and runs at most once per battle:
     - in a world, every defender just queues the same server RPC (first caller resolves,
       the Crew Hoard is credited inside that one transaction) and the result row drives
       the payout;
     - offline, a status flag on the voyage's battle makes the local resolution idempotent. */
  function resolveBattle(v, win) {
    v.battle = v.battle || { status: 'active' };
    if (v.battle.status === 'resolved' || v.battle.applied) return;     /* idempotent: never re-run */
    v.boss = v.boss || bossFor(v);
    if (inWorld() && v.battle.id) {
      var p = PEND[v.id] || { boss: 0, sloop: 0 };
      var bd = p.boss, sd = p.sloop;
      delete PEND[v.id];
      for (var i = 0; i < S.outbox.length; i++) if (S.outbox[i].op === 'resolve' && S.outbox[i].battle === v.battle.id) return;
      queue({ op: 'resolve', world: S.worldId, battle: v.battle.id, win: !!win, bd: bd, sd: sd });
      return;
    }
    /* local / simulated crew */
    v.battle.status = 'resolved'; v.battle.applied = true;
    var type = v.boss.type;
    var mine = S.voyage && S.voyage.id === v.id;
    var defended = mine || (v.defenders || []).some(function (d) { return d.pid === S.me.id && !d.ai; });
    if (win) {
      var hero = rewardFor(type);
      var key = 'local:' + v.id;
      if (!S.paid[key]) {
        S.paid[key] = 1;
        if (defended) { S.heroism += hero; S.personal += hero; }
        addHoard(Math.round(hero * 0.5), key);
        logLine('RESCUE: ' + bossLabel(v, type) + ' BEATEN. ' + (defended ? '+' + hero + ' HEROISM, ' : '') + 'BONUS LOOT ABOARD.');
      }
    }
    applyResolutionToVoyage(v, win, type);
    save(); emit();
  }

  /* ------- first mate ------- */
  function friendVoyages() {
    return S.friends.map(function (f) { return { friend: f, v: f.voyage }; })
      .filter(function (x) { return x.v && (x.v.status === 'sailing' || x.v.status === 'landfall' || x.v.status === 'under_attack'); });
  }
  function matePayload(v, mate) { return { owner: ownerIdOf(v) || S.me.id, voyage_id: v.id, mate: mate }; }
  function assignedMate() { return S.voyage && S.voyage.firstMate ? S.voyage.firstMate : null; }

  /* Tailwind: only a first mate can boost the captain's voyage. The cut is computed once by the
     mate and carried in the event, so the captain and every crewmate move arrival_at identically. */
  function applyTailwindCut(v, cut) {
    if (!v || v.tailwind || v.status !== 'sailing' || cut <= 0) return false;
    cut = Math.min(cut, Math.max(0, v.arrivalAt - now()));
    v.tailwind = true;
    v.arrivalAt -= cut;
    v.voyageEtaMs = v.arrivalAt;
    v.sailTrim = Math.min(30, (v.sailTrim || 0) + 15);
    v.remainingMs = Math.max(0, v.remainingMs - cut);
    logLine('CONCERTINA TAILWIND: ' + fmtMs(cut) + ' OFF THE ' + v.toName + ' RUN.');
    if (S.voyage && S.voyage.id === v.id) publish(true);
    save(); emit();
    return true;
  }
  function applyTailwind(voyageId) {
    var v = voyageById(voyageId);
    if (!v || v.tailwind || v.status !== 'sailing' || S.tw[voyageId]) return false;
    var cut = Math.round(Math.max(0, v.arrivalAt - now()) * 0.15);
    if (!applyTailwindCut(v, cut)) return false;
    S.tw[voyageId] = 1;
    postEvent('tailwind', { voyage_id: voyageId, cut: cut }, voyageId, cut);
    return true;
  }

  /* ------- hoard tiers (server owns the price list online) ------- */
  function unlockNextTier() {
    var st = syncStage();
    var next = TIERS[st] || null;
    if (!next) return { ok: false, msg: 'THE HALL IS WHOLLY RESTORED' };
    if (S.hoard < next.cost) return { ok: false, msg: 'THE HOARD NEEDS ' + (next.cost - S.hoard) + 'g MORE' };
    if (window.Restoration && Restoration.buyStage) {
      if (!Restoration.buyStage()) return { ok: false, msg: 'THE HOARD COULD NOT PAY' };
      syncStage(); refreshHoard(); save(); emit();
      return { ok: true, msg: next.name + ' OPEN' };
    }
    if (inWorld()) {
      queue({ op: 'spend', world: S.worldId, action: 'tier', arg: next.n, cost: next.cost, key: Cloud.uuid() });
      S.kit['r' + next.n] = true; S.hoardTier = next.n;
      refreshHoard();
    } else {
      spendHoardLocal(next.cost);
      S.kit['r' + next.n] = true; S.hoardTier = next.n;
    }
    logLine('K-11 RESTORED: ' + next.name + '.');
    save(); emit();
    return { ok: true, msg: next.name + ' OPEN' };
  }
  function buyKit(id) {
    var it = null;
    for (var i = 0; i < KIT.length; i++) if (KIT[i].id === id) it = KIT[i];
    if (!it || S.kit[id]) return { ok: false, msg: 'ALREADY BUILT' };
    if (syncStage() < 2) return { ok: false, msg: 'RESTORE STAGE 2 FIRST' };
    if (S.hoard < it.cost) return { ok: false, msg: 'THE HOARD NEEDS ' + (it.cost - S.hoard) + 'g MORE' };
    if (inWorld()) {
      queue({ op: 'spend', world: S.worldId, action: 'kit', arg: id, cost: it.cost, key: Cloud.uuid() });
      S.kit[id] = true;
      refreshHoard();
    } else {
      spendHoardLocal(it.cost);
      S.kit[id] = true;
    }
    logLine('HIDEOUT KIT BUILT: ' + it.name + '.');
    save(); emit();
    return { ok: true, msg: it.name + ' BUILT' };
  }

  /* K-11 restoration. Same path as the hideout kit: the spend is queued into the shared world, the
     server owns the price list (kl_hoard_spend, p_action = 'restore') and returns the new world,
     so the deducted hoard and the finished building come back from the server. */
  function buyRestore(key, cost) {
    key = String(key || ''); cost = cost | 0;
    if (!key) return { ok: false, msg: 'NOTHING TO BUILD' };
    S.kit = S.kit || {};
    if (S.kit[key]) return { ok: false, msg: 'ALREADY BUILT' };
    if ((S.hoard | 0) < cost) return { ok: false, msg: 'THE HOARD NEEDS ' + (cost - (S.hoard | 0)) + 'g MORE' };
    if (inWorld()) {
      queue({ op: 'spend', world: S.worldId, action: 'restore', arg: key, cost: cost, key: Cloud.uuid() });
      S.kit[key] = true;
      refreshHoard();
    } else {
      if (!spendHoardLocal(cost)) return { ok: false, msg: 'THE HOARD NEEDS ' + (cost - (S.hoard | 0)) + 'g MORE' };
      S.kit[key] = true;
    }
    logLine('K-11 WORKS PAID FROM THE CREW HOARD: ' + key.toUpperCase() + ' (' + cost + 'g).');
    save(); emit();
    return { ok: true, msg: 'PAID ' + cost + 'g FROM THE CREW HOARD' };
  }

  /* ------- logbook ------- */
  function logLine(text) {
    S.log.unshift({ t: now(), text: text });
    if (S.log.length > 40) S.log.pop();
  }

  /* ------- shared worlds ------- */
  function resetWorldMirror() {
    S.cursor = 0; S.processed = {}; S.friends = []; S.events = []; S.memberCount = 1;
    PEND = {}; INFL = {}; NET.lastPub = '';
    S.boarding = null;
    if (S.voyage) { S.voyage.defenders = []; S.voyage.battle = null; if (S.voyage.status === 'under_attack' && S.voyage.boss) S.voyage.boss = null; }
  }
  function enterWorld(w, seededFromSolo) {
    if (!S.worldId) S.solo = seededFromSolo ? null : { hoard: S.hoardBase | 0, tier: S.hoardTier, kit: S.kit };
    S.worldId = w.id;
    resetWorldMirror();
    S.me.id = Cloud.userId();
    S.worldEpochs = S.worldEpochs || {};
    if (S.worldEpochs[w.id] === undefined) S.worldEpochs[w.id] = Number(w.reset_epoch) || 0;
    setWorld(w);
    logLine('SAILING IN ' + String(w.name).toUpperCase() + '. INVITE CODE ' + w.invite_code + '.');
    save(); emit();
    publish(true);
    poll();
    return w;
  }
  /* back to the offline simulation (sign-out, or last world left) */
  function leaveLocal() {
    var solo = S.solo;
    S.worldId = ''; S.worldName = ''; S.inviteCode = ''; S.worlds = [];
    S.hoardBase = solo ? solo.hoard : 0; S.hoardTier = solo ? solo.tier : 1; S.kit = solo ? solo.kit : {};
    S.solo = null; S.crewName = 'THE SALT CREW'; S.outbox = [];
    var rode = !!S.boarding;
    resetWorldMirror();
    refreshHoard();
    save(); emit();
    if (rode) ashoreFns.forEach(function (fn) { try { fn(); } catch (e) { } });
  }
  function ident() { return { p_pirate: S.me.name, p_cosmetics: publicCos() }; }

  function refreshWorlds() {
    if (!window.Cloud || !Cloud.signedIn()) { S.worlds = []; return Promise.resolve([]); }
    return Cloud.rpc('kl_my_worlds', {}).then(function (list) {
      S.worlds = list || [];
      if (S.worldId && !S.worlds.some(function (w) { return w.id === S.worldId; })) {
        if (S.worlds.length) switchWorld(S.worlds[0].id); else leaveLocal();
      }
      save(); emit();
      return S.worlds;
    });
  }
  function createWorld(name) {
    var seed = !S.worldId;
    return Cloud.rpc('kl_create_world', {
      p_name: name || 'Keg Lords', p_pirate: S.me.name, p_cosmetics: publicCos(),
      p_hoard: seed ? (S.hoardBase | 0) : 0, p_tier: seed ? S.hoardTier : 1, p_kit: seed ? S.kit : {}
    }).then(function (w) {
      enterWorld(w, seed);
      return refreshWorlds().then(function () { return w; });
    });
  }
  function joinWorld(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) return Promise.reject(new Error('INVITE CODES ARE 6 LETTERS OR DIGITS'));
    return Cloud.rpc('kl_join_world', { p_code: code, p_pirate: S.me.name, p_cosmetics: publicCos() }).then(function (w) {
      if (w.id !== S.worldId) enterWorld(w, false);
      return refreshWorlds().then(function () { return w; });
    });
  }
  function switchWorld(id) {
    var w = null;
    S.worlds.forEach(function (x) { if (x.id === id) w = x; });
    if (!w || w.id === S.worldId) return Promise.resolve();
    S.worldId = w.id;
    resetWorldMirror();
    S.worldEpochs = S.worldEpochs || {};
    if (S.worldEpochs[w.id] === undefined) S.worldEpochs[w.id] = Number(w.reset_epoch) || 0;
    setWorld(w);
    notify('NOW SAILING IN ' + String(w.name).toUpperCase(), 'gold');
    save(); emit(); publish(true); poll();
    return Promise.resolve();
  }
  function leaveWorld(id) {
    return Cloud.rpc('kl_leave_world', { p_world: id }).then(function () {
      if (id === S.worldId) { S.worldId = ''; }
      return refreshWorlds().then(function (list) {
        if (!S.worldId) { if (list.length) return switchWorld(list[0].id); leaveLocal(); }
      });
    });
  }
  function signedInChanged() {
    if (!window.Cloud) return Promise.resolve();
    if (!Cloud.signedIn()) { if (S.worldId) leaveLocal(); return Promise.resolve(); }
    S.me.id = Cloud.userId();
    return refreshWorlds().then(function (list) {
      if (!S.worldId && list.length) {
        var w = list[0];
        S.worldId = w.id; resetWorldMirror();
        S.worldEpochs = S.worldEpochs || {};
        if (S.worldEpochs[w.id] === undefined) S.worldEpochs[w.id] = Number(w.reset_epoch) || 0;
        setWorld(w);
        S.solo = S.solo || { hoard: S.hoardBase | 0, tier: S.hoardTier, kit: S.kit };
        save(); emit(); publish(true); poll();
      }
    }).catch(function () { });
  }
  function rename(name) {
    name = String(name || '').replace(/[^A-Za-z0-9 .'\-]/g, '').toUpperCase().slice(0, 14).trim();
    if (!name) return false;
    S.me.name = name; save(); emit(); publish(true);
    return true;
  }

  /* ------- cloud profile (wallet) bridge ------- */
  function readResetEpoch() {
    try { var n = parseInt(localStorage.getItem(RESET_KEY) || '0', 10); return isFinite(n) && n > 0 ? n : 0; } catch (e) { return 0; }
  }
  function bumpResetEpoch() {
    var old = readResetEpoch(), ep = Math.max(now(), old + 1);
    try { localStorage.setItem(RESET_KEY, String(ep)); } catch (e) { }
    return ep;
  }
  function exportWallet() {
    return {
      personalGold: S.personal, resetEpoch: readResetEpoch(), name: S.me.name, cosmetics: S.me.cosmetics, ship: S.me.ship,
      cos: S.cos || null, heroism: S.heroism, mateEarnings: S.mateEarnings
    };
  }
  function importWallet(w) {
    if (!w) return;
    /* a pre-reset wallet copy must never restore old gold, identity, cosmetics or ship dressing */
    if ((Number(w.resetEpoch) || 0) < readResetEpoch()) return;
    if (typeof w.personalGold === 'number') S.personal = Math.max(0, w.personalGold | 0);
    if (w.name) S.me.name = w.name;
    if (w.cosmetics) S.me.cosmetics = w.cosmetics;
    if (w.ship) S.me.ship = w.ship;
    if (w.cos) S.cos = w.cos;
    if (typeof w.heroism === 'number') S.heroism = w.heroism;
    if (typeof w.mateEarnings === 'number') S.mateEarnings = w.mateEarnings;
    save(); emit();
  }

  function init() {
    if (S.me.id) return;
    var fromSave = load();
    S.crewId = S.crewId || 'crew-' + Math.floor(Math.random() * 1e9).toString(36);
    S.me.id = S.me.id || 'p' + Math.floor(Math.random() * 1e9).toString(36);
    if (!fromSave) migrate();
    restoreVoyageMirror();
    if (S.worldId && !(window.Cloud && Cloud.signedIn())) {
      S.worldId = ''; S.friends = []; S.outbox = []; S.boarding = null;
      if (S.solo) { S.hoardBase = S.solo.hoard; S.hoardTier = S.solo.tier; S.kit = S.solo.kit; S.solo = null; }
    }
    if (S.worldId) S.me.id = Cloud.userId();
    dropPlaceholderCrew();
    refreshHoard();
    if (!S.log.length) logLine('THE CREW LOG IS OPEN. SIGN A VOYAGE AND SPLIT THE LOOT.');
    save();
    syncTimer = setInterval(function () { poll(); tickVoyage(); }, POLL_MS);
    setInterval(heartbeatStation, 8000);
    if (window.Cloud) Cloud.onAuth(function () { signedInChanged(); });
    tickVoyage();
    if (S.worldId) poll();
  }

  /* ---- creator-only crew reset: wipes the shared Hoard, K-11 tiers/kit and the story arc ---- */
  function isFounder() {
    if (inWorld()) return !!(S.me && S.me.id && S.founderId && S.founderId === S.me.id);
    return true;                                  /* an offline crew is your own: you are its founder */
  }
  function clearArcFlags() {
    try {
      var o = JSON.parse(localStorage.getItem('kl_arc_v1') || '{}') || {};
      Object.keys(o).forEach(function (k) {
        if (k === 'bottle' || k === 'sloop' || k === 'seadog' || k === 'maiden' || k === 'crew' || k === 'xmap' || /^tip_[a-z0-9_]+$/i.test(k)) delete o[k];
      });
      o.updatedAt = Date.now();
      localStorage.setItem('kl_arc_v1', JSON.stringify(o));
    } catch (e) { }
  }
  function wipeProgress() {
    S.hoardBase = 0; S.hoard = 0; S.hoardTier = 1; S.kit = {};
    clearVoyageMirror();
    S.voyage = null; S.boarding = null; S.paid = {};
    PEND = {}; INFL = {};
    try { if (window.Extras && Extras.reset) Extras.reset(); } catch (e) { }
    clearArcFlags();
    if (window.Arc && Arc.resetLocal) { try { Arc.resetLocal(); } catch (e) { } }
    if (window.Cosmetics && Cosmetics.resetRewards) { try { Cosmetics.resetRewards(); } catch (e) { } }
    var c = S.cos;
    if (c) {
      if (c.ship) {
        c.ship.livery = 0; c.ship.emblem = 'none'; c.ship.figurehead = 'none'; c.ship.lantern = 'warm';
        c.ship.motif = 'none'; c.ship.klass = 'sloop';
        ['hullSet', 'sailSet', 'figSet', 'wheelSet', 'capSet', 'cannonSet', 'crest'].forEach(function (k) { c.ship[k] = ''; });
      }
      if (c.pirate) { c.pirate.coat = 'crimson'; c.pirate.hat = 'tricorn'; c.pirate.patch = 'black'; c.pirate.blade = 'steel'; }
    }
    S.me.cosmetics = { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' };
    S.me.ship = { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm', motif: 'none', klass: 'sloop' };
    refreshHoard();
    if (window.Cosmetics) { try { Cosmetics.bakePirate(); } catch (e) { } }
    if (window.Art) { try { Art.bakeSloop(0, window.Cosmetics ? Cosmetics.shipSpec() : null); } catch (e) { } }
  }
  function wipeLocalCrew() {
    bumpResetEpoch();
    wipeProgress();
    logLine('THE CREW STARTS AGAIN FROM NOTHING. PROGRESS WIPED.');
    save(); emit();
    if (window.Account && Account.touch) { try { Account.touch(); } catch (e) { } }
  }
  function applyWorldReset(w) {
    if (!w || !w.id) return false;
    var n = Number(w.reset_epoch) || 0;
    S.worldEpochs = S.worldEpochs || {};
    var seen = S.worldEpochs[w.id];
    if (seen === undefined) { S.worldEpochs[w.id] = n; return false; }
    if (n <= seen) return false;
    S.worldEpochs[w.id] = n;
    bumpResetEpoch();
    S.outbox = (S.outbox || []).filter(function (o) { return o.world !== w.id || (o.op !== 'hoard_add' && o.op !== 'spend'); });
    wipeProgress();
    logLine('THE CREW CREATOR RESET THE WORLD. CREW PROGRESS WIPED.');
    save(); emit();
    if (window.Account && Account.touch) { try { Account.touch(); } catch (e) { } }
    return true;
  }
  function resetCrew(cb) {
    if (!isFounder()) { if (cb) cb({ ok: false, msg: 'ONLY THE CREW CREATOR CAN DO THIS' }); return; }
    if (!inWorld()) { wipeLocalCrew(); if (cb) cb({ ok: true }); return; }
    Cloud.rpc('kl_reset_world', { p_world: S.worldId }).then(function (r) {
      var applied = false;
      S.outbox = (S.outbox || []).filter(function (o) { return o.op !== 'hoard_add' && o.op !== 'spend'; });
      if (r && r.world) {
        applied = applyWorldReset(r.world);
        setWorld(r.world);
      }
      if (!applied) wipeLocalCrew();
      if (cb) cb({ ok: true });
    }).catch(function () { if (cb) cb({ ok: false, msg: 'COULD NOT RESET: CHECK YOUR CONNECTION' }); });
  }

  window.Crew = {
    bossLabel: bossLabel,
    isFounder: isFounder, resetCrew: resetCrew,
    init: init, clearVoyageMirror: clearVoyageMirror, S: S, TIERS: TIERS, KIT: KIT,     BOSSES: BOSSES, CAPTAINS: CAPTAINS, FACTION: FACTION, MAX_CREW: MAX_CREW,
    online: function () { return inWorld(); },
    inWorld: inWorld, applyState: applyState,
    netOk: function () { return NET.ok; },
    pending: function () { return S.outbox.length; },
    flushOutbox: flushOutbox,
    personal: function () { return S.personal; },
    hoard: function () { return S.hoard; },
    me: function () { return S.me; },
    addPersonal: addPersonal, addHoard: addHoard,
    spendPersonal: spendPersonal,
    turnIn: turnIn, payout: payout, dep: dep, setDep: setDep, mateCut: MATE_CUT, personalShare: PERSONAL_SHARE, hoardShare: HOARD_SHARE,
    voyage: function () { return S.voyage; },
    chartCells: chartCells, durationFor: voyageDuration,
    startVoyage: startVoyage, cancelVoyage: cancelVoyage, tickVoyage: tickVoyage, voyageById: voyageById,
    beginBattle: beginBattle, resolveBattle: resolveBattle,
    joinBattle: joinBattle, defendersOf: defendersOf, setStation: setStation,
    damage: damage, repair: repair, hullDamage: hullDamage,
    sosList: sosList, speedBonus: speedBonus, voyageDuration: voyageDuration,
    friends: function () { return S.friends; }, friendVoyages: friendVoyages,
    joinShip: joinShip, crewAboard: crewAboard, shareFight: shareFight, guestCancel: guestCancel, courseLocked: courseLocked, setCourseLock: setCourseLock, leaveShip: leaveShip, guestCourse: guestCourse, guestCourseBlock: guestCourseBlock, waitingForCrew: waitingForCrew, berthsFor: berthsFor, guestsOf: guestsOf, onAshore: onAshore, boarding: function () { return S.boarding; },
    assignedMate: assignedMate, applyTailwind: applyTailwind,
    unlockNextTier: unlockNextTier, buyKit: buyKit, buyRestore: buyRestore,
    log: function () { return S.log; }, logLine: logLine,
    friendById: friendById, fmtMs: fmtMs, timeLeft: function (v) { return Math.max(0, v.arrivalAt - now()); },
    onTick: function (fn) { listeners.push(fn); },
    onToast: function (fn) { toastFns.push(fn); },
    /* worlds */
    worlds: function () { return S.worlds; },
    world: function () { return S.worldId ? { id: S.worldId, name: S.worldName, code: S.inviteCode, members: S.memberCount } : null; },
    refreshWorlds: refreshWorlds, createWorld: createWorld, joinWorld: joinWorld,
    switchWorld: switchWorld, leaveWorld: leaveWorld, signedInChanged: signedInChanged,
    cycleWorld: function () {
      if (S.worlds.length < 2) return;
      var i = 0;
      S.worlds.forEach(function (w, n) { if (w.id === S.worldId) i = n; });
      switchWorld(S.worlds[(i + 1) % S.worlds.length].id);
    },
    rename: rename, exportWallet: exportWallet, importWallet: importWallet,
    reloadFromStorage: function () {
      var keep = S.me.id;
      if (load()) { if (!S.me.id) S.me.id = keep; }
      refreshHoard(); emit();
    },
    syncNow: function () { poll(); publish(true); },
    save: save
  };
})();
