/* Coop — captain fights with the crew aboard the same ship, over the ship's live room.
   Whoever starts the fight runs the boss and sends her moves; each phone moves its own pirate
   and judges the hits on it. A downed pirate is revived by a crewmate standing by. */
(function () {
  'use strict';
  var JOIN_MS = 20000, LOST_MS = 5000, MAX = 4, REVIVE = 2, OUT = '#14100d';
  var host = null;    /* { fid, A, at, base, allies: {id: {...}}, targetAt, target } */
  var guest = null;   /* { fid, A, hostId, seen } */
  var invite = null, declined = {}, box = null, pending = null, beat = false;

  function now() { return Date.now(); }
  function me() { return Crew.me(); }
  function arena() { return window.BossArena; }
  function crewed() { return !!(window.Helm && Helm.crewed && Helm.crewed()); }
  function live(A) { return A && A.active && A.phase !== 'closed'; }
  function session() { return host || guest; }
  function allies() {
    var s = session(), out = [];
    if (s) for (var id in s.allies) out.push(s.allies[id]);
    return out;
  }
  function meAsAlly(A) {
    var h = A.hero;
    return { id: me().id, name: me().name, x: Math.round(h.x), y: Math.round(h.y), face: h.face, down: !!h.down, roll: h.roll > 0 };
  }

  /* ---------------- called by the arena ---------------- */
  /* every captain fight and beast hunt opened on a shared ship is open to the crew */
  function opened(A) {
    if (pending) { guest = pending; pending = null; guest.A = A; A.coop = 'guest'; return; }
    host = guest = null;
    if (crewed()) { host = { fid: me().id + ':' + now(), A: A, at: now(), base: 0, allies: {}, targetAt: 0, target: null }; A.coop = 'host'; }
  }
  /* whom the boss aims at: one standing pirate for a few seconds, then another */
  function target(A) {
    if (!host || host.A !== A) return A.hero;
    var standing = allies().filter(function (a) { return !a.down; }).map(function (a) { return a.id; });
    if (!A.hero.down) standing.push(me().id);
    if (now() > host.targetAt || standing.indexOf(host.target) < 0) {
      host.targetAt = now() + 3000;
      host.target = standing[Math.floor(Math.random() * standing.length)] || me().id;
    }
    return host.allies[host.target] || A.hero;
  }
  function hit(dmg, o) {
    if (guest) Helm.send('f:d', { fid: guest.fid, dmg: dmg, stag: o.stag, kb: o.kb || 0 });
  }
  /* true when going down is not yet the end of the fight */
  function fell(A) {
    if (!session() || session().A !== A) return false;
    var up = allies().some(function (a) { return !a.down; });
    if (host && !up) return false;
    A.hero.down = true; A.hero.revive = 0;
    return true;
  }

  /* ---------------- pay and progress ---------------- */
  var FIGHT_BONUS = 0.25;   /* on top of the reward, for pirates who fought together */
  function bonusOf(reward) { return Math.round(reward * FIGHT_BONUS); }
  /* the host is paid by whatever started the fight; the rest of the ship is paid here, once */
  function payCrew(A) {
    if (!host || host.A !== A || host.paid || !A.hit) return;
    host.paid = true;
    var reward = Math.max(0, Math.round(A.paid || A.reward || 0)), fought = Object.keys(host.allies);
    if (fought.length && bonusOf(reward) > 0) {
      Crew.addPersonal(bonusOf(reward));
      if (window.Game && Game.toast) Game.toast('CREW FIGHT BONUS +' + bonusOf(reward) + 'g', 'gold');
    }
    if (Crew.shareFight) Crew.shareFight(fought, reward);
  }
  /* a joiner's own story and guild move on only where they had reached that same fight */
  function credit(d) {
    try {
      if (window.Story && Story.coopCredit) Story.coopCredit(String(d.boss));
      if (d.boss === 'THE DUNGEON CAPTAIN' && window.Extras && Extras.guildXp) Extras.guildXp('souls', 80);
    } catch (e) { console.warn('[coop] credit failed', e); }
  }

  /* ---------------- incoming ---------------- */
  function onMessage(event, d) {
    var A = session() && session().A;
    if (event === 'f:invite') {
      if (!host && !guest && !declined[d.fid]) { invite = d; invite.at = now(); }
    } else if (event === 'f:p' && host && d.fid === host.fid && live(A)) {
      var a = host.allies[d.id];
      if (!a) {
        if (allies().length >= MAX - 1 || A.phase === 'done') return;
        /* each extra pirate adds 60% of her starting health */
        if (!host.base) host.base = A.boss.maxHp;
        var add = Math.round(host.base * 0.6);
        A.boss.maxHp += add; A.boss.hp += add;
        a = host.allies[d.id] = { id: d.id };
        if (window.Game && Game.toast) Game.toast(String(d.name) + ' JOINS THE FIGHT', 'gold');
      }
      a.name = String(d.name).slice(0, 24); place(a, +d.x, +d.y); a.face = d.face < 0 ? -1 : 1; a.down = !!d.down; a.roll = !!d.roll; a.seen = now();
    } else if (event === 'f:d' && host && d.fid === host.fid && host.allies[d.id] && live(A)) {
      arena().coop.damage(d.dmg, { stag: d.stag, kb: d.kb, x: host.allies[d.id].x, y: host.allies[d.id].y });
    } else if (event === 'f:s' && guest && d.fid === guest.fid && live(A)) {
      apply(A, d);
    } else if (event === 'f:s' && invite && d.fid === invite.fid && d.over) invite = null;
  }
  function apply(A, d) {
    guest.seen = now();
    var b = A.boss, s = d.b, phase = b.phase;
    b.tx = s.x; b.ty = s.y;
    ['hp', 'maxHp', 'state', 'atk', 'face', 'stun', 'stunMax', 'stagger', 'armor', 'armorMax', 'core', 'weakT', 'stT', 'teleDur'].forEach(function (k) { b[k] = s[k]; });
    b.charge = s.charge; b.orbs = s.orbs || [];
    if (s.phase > phase && A.phase === 'play') { arena().coop.phase(s.phase); b.state = s.state; }
    (d.tele || []).forEach(function (tl) { tl.t = 0; A.tele.push(tl); });
    /* powder kegs are wherever the host says they are */
    var kegs = d.kegs || [];
    A.props.forEach(function (p) { if (p.type === 'keg' && p.alive && !kegs.some(function (k) { return Math.abs(k[0] - p.x) < 2 && Math.abs(k[1] - p.y) < 2; })) p.alive = false; });
    kegs.forEach(function (k) {
      if (!A.props.some(function (p) { return p.type === 'keg' && Math.abs(k[0] - p.x) < 2 && Math.abs(k[1] - p.y) < 2; }))
        A.props.push({ type: 'keg', x: k[0], y: k[1], alive: true, solid: true, hp: 1, flash: 0, fuse: 0, fuseMax: 0.55, cracked: false, crackT: 0, absorbed: 0, hx: 7, hy: 5, w: 22, h: 30, shake: 0, fall: 0 });
    });
    var seen = {};
    (d.players || []).forEach(function (p) {
      if (p.id === me().id) return;
      seen[p.id] = 1;
      var a = guest.allies[p.id] = guest.allies[p.id] || { id: p.id };
      a.name = p.name; a.face = p.face; a.down = p.down; a.roll = p.roll; place(a, p.x, p.y);
    });
    for (var id in guest.allies) if (!seen[id]) delete guest.allies[id];
    if (d.over === 'win' && A.phase !== 'done') { b.hp = 0; arena().coop.win(); }
    else if (d.over === 'lose' && A.phase !== 'done') arena().coop.lose('THE CREW IS DOWN.');
  }

  /* a friend is drawn gliding toward their latest report */
  function place(a, x, y) { a.tx = x; a.ty = y; if (typeof a.x !== 'number') { a.x = x; a.y = y; } }

  /* ---------------- every frame of the fight ---------------- */
  function frame(A, dt) {
    var s = session();
    if (!s || s.A !== A || A.phase !== 'play') return;
    var h = A.hero, ease = Math.min(1, dt * 14);
    allies().forEach(function (a) { a.x += (a.tx - a.x) * ease; a.y += (a.ty - a.y) * ease; });
    if (h.down) {
      var near = allies().some(function (a) { return !a.down && Math.hypot(a.x - h.x, a.y - h.y) < 28; });
      h.revive = near ? h.revive + dt : 0;
      if (h.revive >= REVIVE) { h.down = false; h.hp = 3; h.inv = 1.8; if (window.Game && Game.toast) Game.toast('BACK ON YOUR FEET', 'gold'); }
    }
    if (guest) {
      var b = A.boss;
      if (typeof b.tx === 'number') { var k = Math.min(1, dt * 12); b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; }
      for (var i = 0; i < b.orbs.length; i++) { var o = b.orbs[i]; o.x = b.x + Math.cos(o.ang) * 46; o.y = b.y - 14 + Math.sin(o.ang) * 30; }
      /* the charge is judged here: a captain's carries an angle, a beast's a direction */
      if (b.state === 'charge' && !h.down && b.charge && Math.hypot(h.x - b.x, h.y - b.y) < (A.hunt ? 18 : 20))
        arena().coop.hurt(A.hunt ? 1 : 2, A.hunt ? Math.atan2(b.charge.y, b.charge.x) : b.charge.ang, 'CHARGE');
    }
  }
  function tick() {
    if (!window.Crew || !window.Helm || !arena()) return;
    var t = now();
    showInvite(t);
    var s = session();
    if (!s || !s.A) return;
    var A = arena().state();
    if (host && s.A.phase !== 'play' && s.A.hit) payCrew(s.A);
    if (A !== s.A || !live(A)) {
      if (host) Helm.send('f:s', { fid: host.fid, b: snapshot(s.A.boss), players: [], over: s.A.hit ? 'win' : 'lose' });
      host = guest = null;
      return;
    }
    /* with three or four aboard, report half as often to stay inside the free message allowance */
    if (allies().length >= 2 && (beat = !beat)) return;
    if (host) {
      for (var id in host.allies) if (t - host.allies[id].seen > LOST_MS) delete host.allies[id];
      /* the last one standing fell while the others were already down or gone */
      if (A.phase === 'play' && A.hero.down && !allies().some(function (a) { return !a.down; })) arena().coop.lose('THE CREW IS DOWN.');
      if (!crewed()) return;
      if (t - host.at < JOIN_MS && A.phase !== 'done' && t - (host.sentInvite || 0) > 900) {
        host.sentInvite = t;
        Helm.send('f:invite', { fid: host.fid, from: me().name, variant: A.variant, region: A.region, biome: A.biome, floorId: A.floorId, boss: A.boss.name, tier: A.tier, lord: A.lord, reward: A.reward, hunt: A.hunt });
      }
      if (allies().length) {
        var tele = A.tele.filter(function (tl) { return !tl.sent && !tl.second; });
        var msg = {
          fid: host.fid, b: snapshot(A.boss), tele: tele.map(function (tl) { var c = {}; for (var k in tl) c[k] = tl[k]; return c; }),
          kegs: A.props.filter(function (p) { return p.type === 'keg' && p.alive; }).map(function (p) { return [Math.round(p.x), Math.round(p.y)]; }),
          players: [meAsAlly(A)].concat(allies().map(function (a) { return { id: a.id, name: a.name, x: Math.round(a.tx), y: Math.round(a.ty), face: a.face, down: a.down, roll: a.roll }; })), over: A.phase === 'done' ? (A.hit ? 'win' : 'lose') : ''
        };
        if (Helm.send('f:s', msg)) tele.forEach(function (tl) { tl.sent = true; });
      }
    } else {
      if (t - guest.seen > LOST_MS && A.phase === 'play') return arena().coop.lose('THE LINK TO THE FIGHT DROPPED.');
      if (A.phase !== 'done') { var p = meAsAlly(A); p.fid = guest.fid; Helm.send('f:p', p); }
    }
  }
  function snapshot(b) {
    return {
      x: Math.round(b.x), y: Math.round(b.y), hp: b.hp, maxHp: b.maxHp, phase: b.phase, state: b.state, atk: b.atk, face: b.face,
      stun: b.stun, stunMax: b.stunMax, stagger: b.stagger, armor: b.armor, armorMax: b.armorMax, core: b.core, weakT: b.weakT,
      stT: b.stT, teleDur: b.teleDur, charge: b.charge, orbs: b.orbs
    };
  }

  /* ---------------- joining ---------------- */
  function free() {
    var g = window.Game && Game.g;
    if (!g || ['play', 'deck', 'crew', 'map', 'shop', 'tavern', 'voyage'].indexOf(g.state) < 0) return false;
    if (window.Minigame && Minigame.active && Minigame.active()) return false;
    return !(window.Dungeon && Dungeon.active && Dungeon.active());
  }
  function button(label, fill, ink, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.style.cssText = 'flex:1;min-height:48px;border:2px solid ' + OUT + ';border-radius:4px;font:bold 16px ui-monospace,monospace;background:' + fill + ';color:' + ink;
    b.addEventListener('click', fn);
    return b;
  }
  function showInvite(t) {
    if (invite && t - invite.at > 3000) invite = null;
    var want = !!invite && !session() && free();
    if (!want) { if (box) { box.remove(); box = null; } return; }
    if (box && box.dataset.fid === invite.fid) return;
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'coopInvite'; box.dataset.fid = invite.fid;
    box.style.cssText = 'position:fixed;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);z-index:60;width:min(360px,92vw);box-sizing:border-box;padding:12px;background:#1c2226;border:2px solid #d4a84f;border-radius:4px;color:#efe3c6;font:bold 15px/1.35 ui-monospace,monospace;text-align:center';
    var words = document.createElement('div');
    words.textContent = String(invite.from).slice(0, 24) + ' IS FIGHTING ' + String(invite.boss).slice(0, 40);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    row.appendChild(button('JOIN FIGHT', '#d4a84f', OUT, join));
    row.appendChild(button('NOT NOW', '#9aa7b2', OUT, function () { if (invite) declined[invite.fid] = 1; invite = null; showInvite(now()); }));
    box.appendChild(words); box.appendChild(row);
    document.body.appendChild(box);
  }
  function join() {
    if (!invite || !free() || !window.Extras) return;
    var d = invite; invite = null; showInvite(now());
    declined[d.fid] = 1;
    pending = { fid: d.fid, allies: {}, seen: now() };
    Extras.register('coop', {
      open: function () {
        var reward = Math.max(0, Math.min(400, d.reward | 0));
        Minigame.openBoss({
          variant: d.variant, region: d.region, biome: d.biome, floorId: d.floorId, name: d.boss, hunt: d.hunt || null, tier: d.tier, lord: d.lord, reward: reward,
          onWin: function () {
            var paid = reward + bonusOf(reward);
            Crew.addPersonal(paid);
            credit(d);
            return paid;
          },
          onLose: function () { },
          onClose: function () { Extras.close(); }
        });
      },
      back: function () { Extras.close(); }
    });
    Extras.open('coop');
    if (pending) { pending = null; Extras.close(); }
  }

  if (window.Helm && Helm.on) Helm.on(onMessage);
  setInterval(tick, 110);
  window.Coop = {
    opened: opened, target: target, hit: hit, fell: fell, frame: frame, allies: allies,
    role: function () { return host ? 'host' : guest ? 'guest' : ''; }
  };
})();
