/* Crew — personal gold, crew hoard, voyages, SOS encounters and First Mates.
   Works offline from localStorage; syncs through Supabase when js/supabase-config.js
   holds a real project URL and anon key. */
(function () {
  'use strict';

  var KEY = 'seaoftheives.crew.v1';
  var GAME_KEY = 'seaoftheives.save.v2';
  var BASE_MS = 6 * 60 * 1000;          /* 6 real minutes for a voyage */
  var ENCOUNTER_CHANCE = 0.35;
  var MATE_CUT = 0.25;                  /* 25% generated bonus for the first mate */
  var PERSONAL_SHARE = 0.60;
  var HOARD_SHARE = 0.40;

  var TIERS = [
    { n: 1, name: 'BEACH CAMP', cost: 0 },
    { n: 2, name: 'SHIPWRIGHT WORKSHOP', cost: 10000 },
    { n: 3, name: 'RESTORED SEA DOG TAVERN', cost: 35000 }
  ];
  var KIT = [
    { id: 'lanterns', name: 'TAVERN LANTERNS', cost: 1500, desc: 'WARM LIGHTS ON THE HIDEOUT DECK.' },
    { id: 'stage', name: 'MUSIC STAGE', cost: 2500, desc: 'CREW CONCERTINA NIGHTS. +5% TAILWIND.' },
    { id: 'range', name: 'CANNON RANGE', cost: 3000, desc: 'PRACTICE TARGETS. +5% BOSS DAMAGE.' },
    { id: 'kitchen', name: 'SHIP GALLEY', cost: 2000, desc: 'SOUP AND BISCUITS. +10 SLOOP HULL.' }
  ];
  var BOSSES = {
    skelly_sloop: { name: 'SKELETON SLOOP', hp: 130, sloop: 100, short: 'SKELETON SLOOP' },
    megalodon: { name: 'MEGALODON', hp: 170, sloop: 100, short: 'MEGALODON' },
    kraken: { name: 'KRAKEN', hp: 210, sloop: 100, short: 'KRAKEN' }
  };
  var FACTION = {
    hoarders: { name: 'GOLD HOARDERS', stage: 'HOARDER' },
    souls: { name: 'ORDER OF SOULS', stage: 'SOULS' },
    merchant: { name: 'MERCHANT ALLIANCE', stage: 'MERCHANT' }
  };

  /* ------- Supabase transport (REST + 1.5 s polling) ------- */
  var CFG = window.SOFS_SUPABASE || {};
  var ONLINE = !!(CFG.url && CFG.key && !/YOUR-|example/i.test(CFG.url));
  var API = ONLINE ? String(CFG.url).replace(/\/+$/, '') + '/rest/v1/' : '';
  var lastSync = 0, syncTimer = null, listeners = [];

  function headers() {
    return { 'apikey': CFG.key, 'Authorization': 'Bearer ' + CFG.key, 'Content-Type': 'application/json' };
  }
  function remote(table, body, prefer) {
    if (!ONLINE) return Promise.resolve(null);
    var opt = { method: body ? 'POST' : 'GET', headers: headers() };
    if (body) {
      opt.body = JSON.stringify(body);
      if (prefer) opt.headers['Prefer'] = prefer;
    }
    return fetch(API + table, opt).then(function (r) {
      if (!r.ok) throw new Error(table + ' ' + r.status);
      var ct = r.headers.get('content-type') || '';
      return ct.indexOf('json') >= 0 ? r.json() : null;
    }).catch(function () { return null; });
  }

  var S = {
    v: 1, crewId: '', personal: 0, hoard: 0, hoardTier: 1, kit: {},
    me: { id: '', name: 'CAPTAIN', cosmetics: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' },
      ship: { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm' } },
    voyage: null, friends: [], log: [], events: [], seen: {},
    boarding: null, crewName: 'THE SALT CREW', lastDirty: 0, seenEid: 0,
    heroism: 0, mateEarnings: 0
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rid(p) { return p + Math.floor(Math.random() * 1e9).toString(36); }
  function now() { return Date.now(); }
  function fmtMs(ms) {
    ms = Math.max(0, ms | 0);
    var m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { } }); }

  /* ------- persistence ------- */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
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
  var FRIEND_NAMES = ['CAPT. REDFIN', 'MATE SALT', 'OLD BARNACLE', 'POLLY SHARPEYE'];
  var FRIEND_COS = [
    { coat: 'emerald', hat: 'plume', patch: 'gold', blade: 'gold', ship: { livery: 1, emblem: 'kraken', figurehead: 'mermaid', lantern: 'warm' } },
    { coat: 'teal', hat: 'tricorn', patch: 'black', blade: 'steel', ship: { livery: 3, emblem: 'skull', figurehead: 'none', lantern: 'ghost' } },
    { coat: 'char', hat: 'crown', patch: 'black', blade: 'flint', ship: { livery: 4, emblem: 'sun', figurehead: 'dragon', lantern: 'ember' } },
    { coat: 'crimson', hat: 'bandana', patch: 'gold', blade: 'cutlass', ship: { livery: 2, emblem: 'cutlass', figurehead: 'none', lantern: 'warm' } }
  ];

  function seedFriends() {
    if (S.friends.length) return;
    var isles = World.islands.filter(function (i) { return !i.decor && i.kind !== 'seaport'; });
    for (var i = 0; i < FRIEND_NAMES.length; i++) {
      var a = isles[(i * 7 + 3) % isles.length];
      var b = isles[(i * 11 + 19) % isles.length];
      S.friends.push({
        id: 'friend' + i, name: FRIEND_NAMES[i], cosmetics: FRIEND_COS[i],
        voyage: makeVoyage(a, b, ['hoarders', 'souls', 'merchant'][i % 3], i * 47000)
      });
    }
  }

  function makeVoyage(fromIsland, toIsland, faction, offsetMs) {
    var dur = BASE_MS;
    var started = now() - (offsetMs || 0);
    var enc = null;
    if (Math.random() < ENCOUNTER_CHANCE) {
      var frac = 0.45 + Math.random() * 0.25;
      var type = ['skelly_sloop', 'megalodon', 'kraken'][Math.floor(Math.random() * 3)];
      enc = { at: started + Math.round(dur * frac), type: type, cleared: false };
    }
    return {
      id: rid('v'), faction: faction || 'hoarders',
      from: fromIsland.id, fromName: fromIsland.name,
      to: toIsland.id, toName: toIsland.name,
      startedAt: started, durationMs: dur, arrivalAt: started + dur, remainingMs: dur,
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
  function voyageDuration() {
    var mul = 1 - speedBonus();
    if (S.kit.stage) mul *= 0.95;   /* Music Stage kit: crew tailwind */
    return Math.round(BASE_MS * mul);
  }

  function addPersonal(n) {
    S.personal = Math.max(0, S.personal + Math.round(n));
    save(); emit();
  }
  function addHoard(n) {
    n = Math.round(n);
    if (!n) return;
    S.hoard = Math.max(0, S.hoard + n);
    pushEvent({ kind: 'hoard', n: n, pid: S.me.id, name: S.me.name, voyage_id: S.voyage ? S.voyage.id : '' });
    save(); emit();
  }
  function spendPersonal(n) {
    if (S.personal < n) return false;
    S.personal -= n; save(); emit(); return true;
  }
  function spendHoard(n) {
    if (S.hoard < n) return false;
    S.hoard -= n;
    pushEvent({ kind: 'hoard', n: -n, pid: S.me.id, name: S.me.name, voyage_id: S.voyage ? S.voyage.id : '' });
    save(); emit(); return true;
  }

  /* Loot split shown on the GBA tally screen. */
  function turnIn(base, tier, rep) {
    base = Math.max(0, Math.round(base));
    var defenders = S.voyage && S.voyage.boss ? defendersOf(S.voyage.id).length : 0;
    var coop = 1 + Math.min(3, Math.max(0, defenders - 1)) * 0.10;
    if (S.kit.range) coop += 0.02;
    var total = Math.round(base * coop);
    var personal = Math.round(total * PERSONAL_SHARE);
    var hoard = total - personal;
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
      total: total, personal: personal, hoard: hoard, rep: xy,
      mateBonus: mateBonus, mateName: mateName
    };
  }

  function mateCredit(pid, amount) {
    for (var i = 0; i < S.friends.length; i++) {
      if (S.friends[i].id === pid) { S.friends[i].earned = (S.friends[i].earned || 0) + amount; }
    }
    if (pid === S.me.id) S.mateEarnings += amount;
    pushEvent({ kind: 'mate_cut', n: amount, pid: pid, name: S.me.name, voyage_id: S.voyage ? S.voyage.id : '' });
  }

  /* ------- event log (damage / hoard / rescues) ------- */
  function pushEvent(ev) {
    ev.eid = now() * 1000 + (S.events.length % 1000);
    ev.crew_id = S.crewId;
    ev.t = now();
    if (!ev.voyage_id) ev.voyage_id = '';
    S.events.push(ev);
    if (S.events.length > 240) S.events.shift();
    S.seen[ev.eid] = 1;
    S.seenEid = Math.max(S.seenEid, ev.eid);
    applyEvent(ev, true);
    if (ONLINE) remote('sofs_events', ev, 'return=minimal');
    return ev;
  }
  function applyEvent(ev, local) {
    if (!ev) return;
    if (ev.kind === 'hoard' && !local && ev.pid !== S.me.id) {
      S.hoard = Math.max(0, S.hoard + (ev.n | 0));
      logLine(ev.name + ' moved ' + (ev.n > 0 ? ev.n + 'g INTO' : (-ev.n) + 'g OUT OF') + ' THE HOARD.');
    }
    var v = voyageById(ev.voyage_id);
    if (!v || !v.boss) return;
    if (ev.kind === 'dmg') v.boss.hp = Math.max(0, v.boss.hp - (ev.n | 0));
    else if (ev.kind === 'repair') v.boss.sloopHp = Math.min(v.boss.maxSloopHp, v.boss.sloopHp + (ev.n | 0));
  }
  function poll() {
    if (!ONLINE) return;
    remote('sofs_events?crew_id=eq.' + encodeURIComponent(S.crewId) + '&eid=gt.' + S.seenEid + '&order=eid.asc&limit=200')
      .then(function (rows) {
        if (!rows || !rows.length) return;
        rows.forEach(function (ev) {
          if (S.seen[ev.eid]) return;
          S.seen[ev.eid] = 1;
          S.seenEid = Math.max(S.seenEid, ev.eid);
          S.events.push(ev);
          applyEvent(ev, false);
        });
        save(); emit();
      });
    remote('sofs_defenders?crew_id=eq.' + encodeURIComponent(S.crewId) + '&order=updated.desc&limit=40')
      .then(function (rows) {
        if (!rows || !rows.length) return;
        rows.forEach(function (r) { mergeDefender(r); });
        emit();
      });
  }

  /* ------- defenders & stations ------- */
  function defendersOf(voyageId) {
    var v = voyageById(voyageId);
    if (!v) return [];
    v.defenders = v.defenders || [];
    return v.defenders;
  }
  function mergeDefender(r) {
    var v = voyageById(r.voyage_id);
    if (!v) return;
    v.defenders = v.defenders || [];
    for (var i = 0; i < v.defenders.length; i++) {
      if (v.defenders[i].pid === r.pid) {
        v.defenders[i].station = r.station;
        v.defenders[i].last = r.updated || now();
        v.defenders[i].name = r.name || v.defenders[i].name;
        if (r.cosmetics) v.defenders[i].cosmetics = r.cosmetics;
        return;
      }
    }
    v.defenders.push({ pid: r.pid, name: r.name || 'PIRATE', cosmetics: r.cosmetics || null, station: r.station || 'port', last: r.updated || now() });
  }
  function setStation(station, voyageId) {
    var v = voyageId ? voyageById(voyageId) : (S.activeVoyageId ? voyageById(S.activeVoyageId) : S.voyage);
    if (!v) return;
    var list = defendersOf(v.id);
    var mine = null;
    for (var i = 0; i < list.length; i++) if (list[i].pid === S.me.id) mine = list[i];
    if (!mine) { mine = { pid: S.me.id, name: S.me.name, cosmetics: S.me.cosmetics, station: station, last: now() }; list.push(mine); }
    mine.station = station; mine.last = now();
    if (ONLINE) remote('sofs_defenders', {
      crew_id: S.crewId, voyage_id: v.id, pid: S.me.id, name: S.me.name,
      cosmetics: S.me.cosmetics, station: station, updated: now()
    }, 'resolution=merge-duplicates');
    save();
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
    if (v.firstMate && v.firstMate.id !== S.me.id) {
      var mateHas = false;
      for (var j = 0; j < v.defenders.length; j++) if (v.defenders[j].pid === v.firstMate.id) mateHas = true;
      if (!mateHas) v.defenders.push({ pid: v.firstMate.id, name: v.firstMate.name, cosmetics: v.firstMate.cosmetics, station: 'center', last: now(), ai: true });
    }
    save();
    return v;
  }
  function damage(voyageId, n) {
    pushEvent({ kind: 'dmg', n: Math.round(n), pid: S.me.id, name: S.me.name, voyage_id: voyageId });
    save();
  }
  function repair(voyageId, n) {
    pushEvent({ kind: 'repair', n: Math.round(n), pid: S.me.id, name: S.me.name, voyage_id: voyageId });
    save();
  }
  function hullDamage(voyageId, n) {
    pushEvent({ kind: 'repair', n: -Math.abs(Math.round(n)), pid: S.me.id, name: S.me.name, voyage_id: voyageId });
    save();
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

  function startVoyage(fromIslandId, faction) {
    if (S.voyage && S.voyage.status !== 'done') return S.voyage;
    var from = islandById(fromIslandId) || { id: 'plunder', name: 'PLUNDER OUTPOST' };
    var to = pickIsland(from.id);
    var v = makeVoyage(from, to, faction);
    v.durationMs = voyageDuration();
    v.arrivalAt = now() + v.durationMs;
    if (v.encounter) {
      var frac = 0.45 + Math.random() * 0.25;
      v.encounter.at = now() + Math.round(v.durationMs * frac);
    }
    S.voyage = v;
    logLine('VOYAGE SIGNED: ' + from.name + ' TO ' + to.name + ' FOR THE ' + FACTION[faction].name + '.');
    save(); emit();
    return v;
  }

  function bossFor(v) {
    var def = BOSSES[(v.encounter && v.encounter.type) || 'skelly_sloop'];
    var hull = def.sloop + (S.kit.kitchen ? 10 : 0);
    var up = window.Game && Game.g ? Game.g.upgrades : null;
    if (up && up.hull) hull += 30;
    return { type: (v.encounter && v.encounter.type) || 'skelly_sloop', hp: def.hp, maxHp: def.hp, sloopHp: hull, maxSloopHp: hull };
  }

  function beginBattle(v) {
    v.boss = v.boss || bossFor(v);
    v.remainingMs = Math.max(12000, v.arrivalAt - now());
    v.status = 'under_attack';
    S.boarding = null;
    joinBattle(v.id);
    logLine('[!] SOS: ' + BOSSES[v.boss.type].name + ' is on ' + v.toName + ' RUN. ' + S.me.name + ' called the crew.');
    save(); emit();
  }

  function deliverCargo(v) {
    v.status = 'landfall';
    var tier = v.faction === 'souls' ? 2 : v.faction === 'merchant' ? 1 : 2;
    var count = 1 + (v.stageDone ? 1 : 0) + (v.firstMate ? 1 : 0);
    v.cargo = v.cargo || [];
    var kinds = ['CHEST', 'CRATE', 'SKULL'];
    for (var i = 0; i < count; i++) {
      if (v.cargo.length >= 4) break;
      v.cargo.push({ tier: Math.min(3, tier + (i === count - 1 && count > 2 ? 1 : 0)), ashen: false, kind: kinds[(i + tier) % 3] });
    }
    logLine(v.toName + ' LANDFALL. ' + v.cargo.length + ' CARGO WAITS ON THE DECK.');
    emit();
  }

  function tickVoyage() {
    var t = now(), changed = false;
    if (S.voyage) {
      var v = S.voyage;
      if (v.status === 'sailing') {
        if (v.encounter && !v.encounter.cleared && t >= v.encounter.at) {
          beginBattle(v); changed = true;
        } else if (t >= v.arrivalAt) {
          deliverCargo(v); changed = true;
        }
      }
    }
    /* friends sail on their own clocks (asynchronous crew) */
    for (var i = 0; i < S.friends.length; i++) {
      var f = S.friends[i], fv = f.voyage;
      if (!fv) continue;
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
      if (f.voyage && f.voyage.status === 'under_attack') {
        list.push({ owner: f.id, ownerName: f.name, v: f.voyage, mine: false });
      }
    }
    return list;
  }

  /* Win/lose resolution. Never deletes the voyage. */
  function resolveBattle(v, win) {
    v.boss = v.boss || bossFor(v);
    if (win) {
      var bonusTier = v.boss.type === 'kraken' ? 3 : 2;
      v.cargo = v.cargo || [];
      v.cargo.push({ tier: bonusTier, ashen: false, kind: v.boss.type === 'megalodon' ? 'MEAT' : 'CAPTAIN' });
      v.encounter.cleared = true;
      v.status = 'sailing';
      var hero = 120 + bonusTier * 60;
      v.arrivalAt = now() + v.remainingMs;
      v.bossAt = 0;
      S.heroism += hero;
      addPersonal(hero);
      addHoard(Math.round(hero * 0.5));
      logLine('RESCUE: ' + BOSSES[v.boss.type].name + ' BEATEN. +' + hero + ' HEROISM, BONUS LOOT ABOARD.');
      v.boss = null;
    } else {
      v.cargo = v.cargo || [];
      if (v.cargo.length) v.cargo.pop();
      else if (v.supplies > 0) v.supplies--;
      v.stolen = (v.stolen || 0) + 1;
      v.encounter.cleared = true;
      v.limping = true;
      v.status = 'sailing';
      v.remainingMs = Math.round(v.remainingMs * 2);
      v.arrivalAt = now() + v.remainingMs;
      v.bossAt = 0;
      logLine('THE ' + BOSSES[v.boss.type].name + ' TOOK CARGO AND LEFT THE SLOOP LIMPING AT HALF SPEED.');
      v.boss = null;
    }
    save(); emit();
  }

  /* ------- first mate ------- */
  function friendVoyages() {
    return S.friends.map(function (f) { return { friend: f, v: f.voyage }; })
      .filter(function (x) { return x.v && (x.v.status === 'sailing' || x.v.status === 'landfall' || x.v.status === 'under_attack'); });
  }
  function boardAsMate(ownerId) {
    var f = friendById(ownerId);
    if (!f || !f.voyage) return null;
    S.boarding = { owner: f.id, name: f.name, voyage: f.voyage.id, at: now() };
    f.voyage.firstMate = { id: S.me.id, name: S.me.name, cosmetics: S.me.cosmetics };
    logLine('BOARDED ' + f.name + "'S SLOOP AS FIRST MATE.");
    save(); emit();
    return f.voyage;
  }
  function unboard() {
    if (!S.boarding) return;
    var f = friendById(S.boarding.owner);
    if (f && f.voyage && f.voyage.firstMate && f.voyage.firstMate.id === S.me.id) f.voyage.firstMate = null;
    S.boarding = null; save(); emit();
  }
  function offerMate(friendId) {
    var v = S.voyage, f = friendById(friendId);
    if (!v || !f) return false;
    v.firstMate = { id: f.id, name: f.name, cosmetics: f.cosmetics };
    logLine(f.name + ' JOINED AS YOUR ASSIGNED FIRST MATE.');
    save(); emit();
    return true;
  }
  function assignedMate() { return S.voyage && S.voyage.firstMate ? S.voyage.firstMate : null; }

  /* Tailwind: only a first mate can boost the captain's voyage. */
  function applyTailwind(voyageId) {
    var v = voyageById(voyageId);
    if (!v || v.tailwind || v.status !== 'sailing') return false;
    v.tailwind = true;
    var cut = Math.round(Math.max(0, v.arrivalAt - now()) * 0.15);
    v.arrivalAt -= cut;
    v.remainingMs = Math.max(0, v.remainingMs - cut);
    logLine('CONCERTINA TAILWIND: 15% OFF THE ' + v.toName + ' RUN.');
    save(); emit();
    return true;
  }

  /* ------- hoard tiers ------- */
  function unlockNextTier() {
    var next = TIERS[S.hoardTier] || null;
    if (!next) return { ok: false, msg: 'THE TAVERN IS FULLY RESTORED' };
    if (S.hoard < next.cost) return { ok: false, msg: 'THE HOARD NEEDS ' + (next.cost - S.hoard) + 'g MORE' };
    spendHoard(next.cost);
    S.hoardTier = next.n;
    logLine('CREW HOARD UNLOCKED ' + next.name + '.');
    save(); emit();
    return { ok: true, msg: next.name + ' OPEN' };
  }
  function buyKit(id) {
    var it = null;
    for (var i = 0; i < KIT.length; i++) if (KIT[i].id === id) it = KIT[i];
    if (!it || S.kit[id]) return { ok: false, msg: 'ALREADY BUILT' };
    if (S.hoardTier < 2) return { ok: false, msg: 'UNLOCK TIER 2 FIRST' };
    if (S.hoard < it.cost) return { ok: false, msg: 'THE HOARD NEEDS ' + (it.cost - S.hoard) + 'g MORE' };
    spendHoard(it.cost);
    S.kit[id] = true;
    logLine('HIDEOUT KIT BUILT: ' + it.name + '.');
    save(); emit();
    return { ok: true, msg: it.name + ' BUILT' };
  }

  /* ------- logbook ------- */
  function logLine(text) {
    S.log.unshift({ t: now(), text: text });
    if (S.log.length > 40) S.log.pop();
  }

  function init() {
    if (S.me.id) return;
    var fromSave = load();
    S.crewId = S.crewId || 'crew-' + Math.floor(Math.random() * 1e9).toString(36);
    S.me.id = S.me.id || 'p' + Math.floor(Math.random() * 1e9).toString(36);
    if (!fromSave) migrate();
    seedFriends();
    if (!S.log.length) logLine('THE CREW LOG IS OPEN. SIGN A VOYAGE AND SPLIT THE LOOT.');
    save();
    syncTimer = setInterval(function () { poll(); tickVoyage(); }, 1500);
    if (ONLINE) remote('sofs_crew', { id: S.crewId, name: S.crewName, data: { tier: S.hoardTier }, updated: now() }, 'resolution=merge-duplicates');
    tickVoyage();
  }

  window.Crew = {
    init: init, S: S, TIERS: TIERS, KIT: KIT, BOSSES: BOSSES, FACTION: FACTION,
    online: function () { return ONLINE; },
    personal: function () { return S.personal; },
    hoard: function () { return S.hoard; },
    me: function () { return S.me; },
    addPersonal: addPersonal, addHoard: addHoard,
    spendPersonal: spendPersonal, spendHoard: spendHoard,
    turnIn: turnIn, mateCut: MATE_CUT, personalShare: PERSONAL_SHARE, hoardShare: HOARD_SHARE,
    voyage: function () { return S.voyage; },
    startVoyage: startVoyage, tickVoyage: tickVoyage, voyageById: voyageById,
    beginBattle: beginBattle, resolveBattle: resolveBattle,
    joinBattle: joinBattle, defendersOf: defendersOf, setStation: setStation,
    damage: damage, repair: repair, hullDamage: hullDamage, applyEvent: applyEvent,
    sosList: sosList, speedBonus: speedBonus, voyageDuration: voyageDuration,
    friends: function () { return S.friends; }, friendVoyages: friendVoyages,
    boardAsMate: boardAsMate, unboard: unboard, boarding: function () { return S.boarding; },
    offerMate: offerMate, assignedMate: assignedMate, applyTailwind: applyTailwind,
    unlockNextTier: unlockNextTier, buyKit: buyKit,
    log: function () { return S.log; }, logLine: logLine,
    friendById: friendById, fmtMs: fmtMs, timeLeft: function (v) { return Math.max(0, v.arrivalAt - now()); },
    onTick: function (fn) { listeners.push(fn); },
    save: save
  };
})();
