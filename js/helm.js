/* Helm — one wheel per ship, shared live between the captain and whoever is aboard.
   The holder sends her position several times a second; everyone else follows it.
   Pressing sails takes a free helm; furled and untouched for a few seconds, it is free again. */
(function () {
  'use strict';
  var STALE = 2500, IDLE = 6000;
  var listeners = [];
  var room = null, key = '', mine = false, idleAt = 0, other = null, shore = 0, parkAt = 0, ashoreAt = 0, moved = false;

  function now() { return Date.now(); }
  function game() { return window.Game && Game.g; }
  function aboard() { return window.Crew && Crew.boarding ? Crew.boarding() : null; }
  function ownerId() {
    if (!window.Crew || !Crew.inWorld || !Crew.inWorld()) return null;
    var b = aboard();
    if (b) return b.owner;
    return Crew.guestsOf(Crew.me().id).length ? Crew.me().id : null;
  }
  function captain() { var b = aboard(); return b ? Crew.friendById(b.owner) : null; }
  function voyageOfShip() { var f = captain(); return f ? f.voyage : Crew.voyage(); }
  function underway() { var v = voyageOfShip(); return !!v && (v.status === 'sailing' || v.status === 'under_attack'); }
  function remote() { return other && now() - other.at < STALE && !underway() ? other : null; }

  function got(event, d) {
    if (!d) return;
    if (event.indexOf('f:') === 0) { listeners.forEach(function (fn) { fn(event, d); }); return; }
    if (!d.id || d.id === Crew.me().id) return;
    if (event === 'ashore') { if (aboard() && d.id === aboard().owner) shore = now(); return; }
    if (event === 'free') { if (other && other.id === d.id) other = null; return; }
    if (event !== 'helm' || !isFinite(d.x) || !isFinite(d.y)) return;
    /* two hands on the wheel at once: the captain keeps it, otherwise the lower id */
    if (mine || (!aboard() && holding())) {
      var owner = ownerId();
      if (Crew.me().id === owner || (d.id !== owner && Crew.me().id < d.id)) return;
      drop('');
    }
    other = { id: d.id, name: String(d.name || 'A CREWMATE').slice(0, 24), x: +d.x, y: +d.y, angle: +d.angle || 0, at: now() };
    moved = true;
  }

  /* the captain holds the wheel simply by sailing her */
  function holding() {
    var g = game();
    return !!g && g.mode === 'sail' && g.sloop.sail > 0;
  }

  /* why a crewmate cannot take the wheel right now ('' when they can) */
  function blocked() {
    var f = captain();
    if (!f) return 'NOT ABOARD A SHIP';
    if (f.locked) return 'THE CAPTAIN LOCKED THE COURSE';
    if (underway()) return 'SHE IS ON A CHARTED COURSE';
    if (remote()) return remote().name + ' HAS THE HELM';
    if (now() - shore < STALE) return 'THE CAPTAIN IS ASHORE';
    return '';
  }
  /* returns '' once the wheel is mine */
  function take() {
    if (mine) return '';
    var why = blocked();
    if (why) return why;
    mine = true; idleAt = now();
    return '';
  }
  function park() {
    var g = game(), f = captain();
    if (!g || !f || !f.away || !window.Cloud) return;
    var spot = { x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), angle: +(+g.sloop.angle || 0).toFixed(2), parked: now() };
    f.ship = spot;
    Cloud.rpc('kl_helm_park', { p_world: Crew.S.worldId, p_captain: f.id, p_x: spot.x, p_y: spot.y, p_angle: spot.angle }).catch(function () { });
  }
  function drop(say) {
    if (!mine) return;
    mine = false;
    var g = game();
    if (g) { g.sloop.sail = 0; g.sloop.speed = 0; }
    if (room) room.send('free', { id: Crew.me().id });
    park();
    if (say && window.Game && Game.toast) Game.toast(say, 'grey');
  }

  function tick() {
    if (!window.Crew || !window.Live) return;
    var owner = ownerId(), want = owner ? 'kl-ship-' + Crew.S.worldId + '-' + owner : '';
    if (want !== key) {
      if (room) room.close();
      room = null; key = want; other = null; shore = 0; mine = false; moved = false;
      if (want) room = Live.join(want, got);
    }
    var g = game();
    if (!room || !g) return;
    var me = Crew.me(), t = now();
    if (mine) {
      var f = captain(), h = window.Game && Game.held ? Game.held() : {};
      if (!f || f.locked) return drop(f ? 'THE CAPTAIN TOOK BACK THE HELM' : '');
      if (underway()) return drop('SHE IS ON A CHARTED COURSE');
      if (g.sloop.sail > 0 || h.left || h.right) idleAt = t;
      if (t - idleAt > IDLE) return drop('HELM IS FREE');
      if (t - parkAt > 5000) { parkAt = t; park(); }
    }
    var captainSide = !aboard();
    if (captainSide && g.mode !== 'sail' && t - ashoreAt > 900) { ashoreAt = t; room.send('ashore', { id: me.id }); }
    if (mine || (captainSide && holding() && !remote() && !underway())) {
      room.send('helm', { id: me.id, name: me.name, x: Math.round(g.sloop.x), y: Math.round(g.sloop.y), angle: +(+g.sloop.angle || 0).toFixed(3) });
    }
    /* the captain in a menu still has their ship carried along */
    if (captainSide && moved && g.state !== 'play') follow(g.sloop, 1);
  }
  /* ease the hull toward where the helmsman has her; false when nobody else is steering */
  function follow(s, k) {
    var r = remote();
    if (!r) { moved = false; return false; }
    if (!aboard() && game() && game().mode !== 'sail') return false;
    if (Math.hypot(r.x - s.x, r.y - s.y) > 600) k = 1;
    s.x += (r.x - s.x) * k; s.y += (r.y - s.y) * k;
    s.angle += Math.atan2(Math.sin(r.angle - s.angle), Math.cos(r.angle - s.angle)) * k;
    s.sail = 0; s.speed = 0;
    return true;
  }

  setInterval(tick, 160);
  window.Helm = {
    mine: function () { return mine; },
    holder: function () { var r = remote(); return r ? r.name : ''; },
    take: take, blocked: blocked, follow: follow,
    /* the same room carries co-op fights */
    crewed: function () { return !!ownerId(); },
    on: function (fn) { listeners.push(fn); },
    send: function (event, data) { if (!room) return false; data.id = data.id || Crew.me().id; return room.send(event, data); }
  };
})();
