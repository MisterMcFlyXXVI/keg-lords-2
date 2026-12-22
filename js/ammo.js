/* Keg Lords — specialised cannon ammo: iron, chainshot, firebombs, blunderbombs.
   Holds the loaded type, the stock, and the burn/bind timers. The battle module asks
   `Ammo.resolve(dmg, crit)` for the numbers and `Ammo.tick(dt)` for burn damage. */
(function () {
  'use strict';

  /* Every shot has a role, a guide speed (px/s), a drop factor for the lead-aim
     guide and the matching guide readout. Iron is consistent hull/jaw damage;
     Chainshot locks boss charges and pins tentacles; Firebomb burns a DoT that
     Ammo.reset() / Battle.open() always clears; Blunderbomb interrupts charges
     and knocks gunners off; the crow's-nest keg is a 250 AoE stagger burst. */
  var TYPES = [
    { id: 'iron', name: 'IRON SHOT', short: 'IRON', hull: 1.00, tick: 0, bind: 0, cool: '#cfd8dc', speed: 460, drop: 2.0, guide: 'HULL PIP', role: 'HULL / JAW', desc: 'STANDARD SHOT. CONSISTENT HULL AND JAW DAMAGE.' },
    { id: 'chain', name: 'CHAINSHOT', short: 'CHAIN', hull: 0.60, tick: 0, bind: 6, cool: '#9aa7b0', speed: 380, drop: 1.0, guide: 'MAST LOCK', role: 'LOCK / PIN', desc: 'SNAPS A MAST. LOCKS BOSS CHARGES AND PINS TENTACLES 6 S.' },
    { id: 'fire', name: 'FIREBOMB', short: 'FIRE', hull: 0.40, tick: 6, bind: 0, cool: '#f08a1c', speed: 310, drop: 9.0, guide: 'SCORCH 15', role: 'BURN DOT', desc: 'SETS THE DECK BURNING FOR 6 S. FIRE IS CLEARED WHEN THE BATTLE OPENS.' },
    { id: 'blunder', name: 'BLUNDERBOMB', short: 'BLUND', hull: 0.80, tick: 0, bind: 0, cool: '#ffd166', speed: 340, drop: 5.0, guide: 'BLAST 20', role: 'INTERRUPT', desc: 'SHOCKWAVE. INTERRUPTS A MEGALODON CHARGE AND KNOCKS GUNNERS OFF.' }
  ];
  var START = { chain: 8, fire: 6, blunder: 4 };
  var BURN_DPS = 3;

  var A = { cur: 0, stock: { iron: Infinity, chain: 8, fire: 6, blunder: 4 }, burn: 0, bound: 0, shots: 0 };

  function S() {
    if (!window.Extras || !Extras.S) return null;
    var s = Extras.S();
    if (!s.ammo) s.ammo = { cur: 'iron', stock: { chain: START.chain, fire: START.fire, blunder: START.blunder } };
    return s.ammo;
  }
  function save() { try { if (window.Extras) Extras.save(); } catch (e) { } }

  function load() {
    var s = S();
    if (!s) return;
    for (var i = 0; i < TYPES.length; i++) {
      var t = TYPES[i];
      if (t.id === 'iron') continue;
      if (typeof s.stock[t.id] !== 'number') s.stock[t.id] = START[t.id];
      A.stock[t.id] = s.stock[t.id];
    }
    for (var j = 0; j < TYPES.length; j++) if (TYPES[j].id === s.cur) A.cur = j;
  }
  function sync() {
    var s = S();
    if (!s) return;
    s.cur = TYPES[A.cur].id;
    s.stock.chain = A.stock.chain;
    s.stock.fire = A.stock.fire;
    s.stock.blunder = A.stock.blunder;
    save();
  }
  load();

  function type() { return TYPES[A.cur]; }
  function has(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return A.stock[id] === Infinity || (A.stock[id] | 0) > 0;
    return false;
  }
  function set(i) {
    i = ((i | 0) % TYPES.length + TYPES.length) % TYPES.length;
    /* skip an empty special so the gun is never loaded with nothing */
    for (var n = 0; n < TYPES.length; n++) {
      var t = TYPES[(i + n) % TYPES.length];
      if (has(t.id)) { A.cur = (i + n) % TYPES.length; sync(); return type(); }
    }
    A.cur = 0; sync(); return type();
  }
  function cycle(dir) { return set(A.cur + (dir || 1)); }

  function add(id, n) {
    if (typeof id === 'number') { n = id; id = null; }
    var pool = id ? [id] : ['chain', 'fire', 'blunder'];
    for (var i = 0; i < (n || 1); i++) {
      var pick = pool[(Math.random() * pool.length) | 0];
      if (pick === 'iron') continue;
      A.stock[pick] = (A.stock[pick] | 0) + 1;
    }
    sync();
    return A.stock;
  }

  /* clear battle-only timers and the loaded drum between fights; stock is kept */
  function reset() {
    A.cur = 0; A.burn = 0; A.bound = 0; A.acc = 0; A.shots = 0;
    A.stock.iron = Infinity;
    sync();
  }

  /* the numbers the battle applies. Iron returns null so the old path is untouched. */
  function resolve(dmg, crit) {
    var t = type();
    if (t.id === 'iron') return null;
    if (!has(t.id)) { set(0); return null; }
    if (t.id !== 'iron') { A.stock[t.id] = Math.max(0, (A.stock[t.id] | 0) - 1); A.shots++; sync(); }
    var out = {
      type: t.id, dmg: Math.max(1, Math.round(dmg * t.hull)), crit: !!crit,
      label: t.short + (t.id === 'chain' ? ' RIGGING' : t.id === 'fire' ? ' IGNITE' : ' BOOM'),
      bind: t.bind || 0, burn: t.tick || 0, interrupt: t.id === 'blunder',
      color: t.cool
    };
    if (out.burn) A.burn = Math.max(A.burn, out.burn);
    if (out.bind) A.bound = Math.max(A.bound, out.bind);
    if (!has(t.id)) set(A.cur + 1);   /* empty drum falls through to the next loaded type */
    return out;
  }

  /* burn damage over time; returns the damage to apply this frame (0 when not burning) */
  function tick(dt) {
    var dmg = 0;
    if (A.burn > 0) {
      A.burn = Math.max(0, A.burn - dt);
      A.acc = (A.acc || 0) + BURN_DPS * dt;
      if (A.acc >= 1) { dmg = A.acc | 0; A.acc -= dmg; }
      if (A.burn <= 0) A.acc = 0;
    } else A.acc = 0;
    if (A.bound > 0) A.bound = Math.max(0, A.bound - dt);
    return dmg;
  }
  function burning() { return A.burn > 0; }
  function bound() { return A.bound; }
  function burnLeft() { return A.burn; }

  /* compact HUD strip: current shot, then the three special drums with counts */
  function draw(ctx, x, y, hot) {
    x = x || 6; y = y || 72;
    var t = type();
    Art.panel(ctx, x, y, 168, 26, 'dark');
    /* loaded shot swatch with a 1px dark outline */
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + 5, y + 5, 12, 12);
    ctx.fillStyle = t.cool; ctx.fillRect(x + 6, y + 6, 10, 10);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 6, y + 6, 10, 1);
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + 9, y + 9, 4, 4);
    Art.text(ctx, t.name, x + 21, y + 6, { color: 'white', shadow: null });
    var sx = x + 21;
    for (var i = 1; i < TYPES.length; i++) {
      var q = TYPES[i];
      var n = A.stock[q.id] | 0;
      var sel = (A.cur === i);
      ctx.fillStyle = sel ? '#3a5a6a' : '#1b2a34';
      ctx.fillRect(sx + (i - 1) * 46, y + 15, 44, 9);
      Art.text(ctx, q.short + ' ' + n, sx + (i - 1) * 46 + 22, y + 16, { color: n > 0 ? (sel ? 'gold' : 'bone') : 'steel', align: 'center', shadow: null });
    }
    /* [C] chip: outlined slot with a 4px right-edge inset from the 168-wide panel (w = 168) */
    var cw = Art.textWidth ? Art.textWidth('[C]') : 17;
    var cEnd = x + 168 - 5;            /* exclusive right edge; last ink pixel sits 4px inside the rim */
    ctx.fillStyle = '#14100c'; ctx.fillRect(cEnd - cw - 5, y + 2, cw + 5, 10);
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(cEnd - cw - 4, y + 3, cw + 3, 1);
    Art.text(ctx, '[C]', cEnd - 2, y + 4, { color: 'teal', align: 'right', shadow: null });
    if (A.burn > 0) Art.text(ctx, 'BURNING ' + Math.ceil(A.burn) + 'S', x + 168, y + 30, { color: 'gold', shadow: 'dark' });
    if (A.bound > 0) Art.text(ctx, 'RIGGING TORN ' + Math.ceil(A.bound) + 'S', x + 250, y + 30, { color: 'teal', shadow: 'dark' });
    if (hot) {
      /* invisible hit pad enlarged to at least 44 CSS px tall on touch layouts */
      var hHit = 26;
      try {
        var scr = document.getElementById('screen'), rc = scr ? scr.getBoundingClientRect() : null;
        var cssY = (rc && rc.height && window.Viewport && Viewport.h) ? rc.height / Viewport.h : 1;
        if (cssY > 0) hHit = Math.max(26, Math.ceil(46 / cssY));
      } catch (e) { }
      hot.push({ x: x, y: Math.round(y - (hHit - 26) / 2), w: 168, h: hHit, act: 'ammo' });
    }
    return { x: x, y: y, w: 168, h: 26 };
  }

  /* guide readout for the station-anchored lead-aim overlay */
  function guide() {
    var t = type();
    return { id: t.id, short: t.short, hull: t.hull, speed: t.speed, drop: t.drop, guide: t.guide, role: t.role, cool: t.cool };
  }
  window.Ammo = {
    TYPES: TYPES, get: type, list: function () { return TYPES; },
    set: set, cycle: cycle, has: has, add: add, loot: add, reset: reset,
    resolve: resolve, tick: tick, draw: draw,
    burning: burning, burnLeft: burnLeft, bound: bound,
    stock: function (id) { return A.stock[id]; }, guide: guide,
    dbg: function () { return { cur: type().id, stock: A.stock, burn: A.burn, bound: A.bound, shots: A.shots, guide: guide() }; }
  };
})();
