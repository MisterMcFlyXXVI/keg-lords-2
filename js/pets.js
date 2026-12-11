/* Keg Lords — shipboard pets: five species, four colour variants each, drawn with flat pixel rects.
   They ride the bow rail, sleep by the galley stove, dance to the concertina and follow you ashore. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast;

  var SPECIES = [
    { id: 'parrot', name: 'PARROT', price: 500, vars: ['SCARLET', 'EMERALD', 'COCKATOO', 'BONE-FEATHER'] },
    { id: 'monkey', name: 'MONKEY', price: 650, vars: ['CAPUCHIN', 'MARMOSET', 'TAMARIN', 'CINDER-FUR'] },
    { id: 'cat', name: 'CAT', price: 400, vars: ['CALICO', 'WILDCAT', 'RAGDOLL', 'SHADOW'] },
    { id: 'dog', name: 'DOG', price: 450, vars: ['SHIBA', 'WHIPPET', 'HOUND', 'SCRUFFY SEA-MUT'] },
    { id: 'fox', name: 'FOX', price: 800, vars: ['RED', 'ARCTIC', 'SILVER', 'EMBER'] }
  ];
  var VAR_PRICE = [0, 100, 200, 350];
  /* palette per species/variant: m main, s shade, b belly/face, a accent, e eye */
  var PAL = {
    parrot: [{ m: '#d62828', s: '#9d0208', b: '#f77f00', a: '#ffd60a', e: '#1b110c' }, { m: '#2a9d4f', s: '#1b6b34', b: '#a7c957', a: '#f4a261', e: '#1b110c' },
      { m: '#f1f3f5', s: '#ced4da', b: '#ffffff', a: '#ffd60a', e: '#1b110c', beak: '#343a40' }, { m: '#e8dcc0', s: '#b9a98c', b: '#fdf6e3', a: '#6b5f4a', e: '#1b110c', ghost: 1 }],
    monkey: [{ m: '#7a4a22', s: '#4a2a12', b: '#e0aa6e', a: '#1b110c' }, { m: '#8a8a82', s: '#5a5a54', b: '#e8e0cc', a: '#1b110c' },
      { m: '#1a1a1a', s: '#000000', b: '#f5f5f5', a: '#1b110c' }, { m: '#3a2018', s: '#1a0e0a', b: '#ff7a1a', a: '#1b110c', ember: 1 }],
    cat: [{ m: '#f1ebe0', s: '#c9bfa8', b: '#fdf6e3', a: '#e08a2e', p2: '#2a2a2a', e: '#2a9d4f' }, { m: '#8a7a5a', s: '#4a3f2a', b: '#cbb98a', a: '#4a3f2a', e: '#ffd60a' },
      { m: '#f4ece0', s: '#8a6a50', b: '#fdf6e3', a: '#8a6a50', e: '#4f8ae8' }, { m: '#1a1a22', s: '#0a0a10', b: '#2a2a36', a: '#0a0a10', e: '#ffd60a' }],
    dog: [{ m: '#d9822b', s: '#a8601a', b: '#fdf6e3', a: '#1b110c' }, { m: '#b9b2a4', s: '#8a8478', b: '#e8e2d4', a: '#1b110c' },
      { m: '#8a5a32', s: '#4a2c14', b: '#d8b080', a: '#1b110c' }, { m: '#7a7a6a', s: '#4a4a40', b: '#b8b8a4', a: '#1b110c', weed: 1 }],
    fox: [{ m: '#d9561a', s: '#a83a0a', b: '#fdf6e3', a: '#1b110c' }, { m: '#f1f5f9', s: '#cdd6de', b: '#ffffff', a: '#1b110c' },
      { m: '#6b7280', s: '#3a3f48', b: '#e5e7eb', a: '#1b110c' }, { m: '#c2351a', s: '#7a1f0a', b: '#ffba08', a: '#1b110c', ember: 1 }]
  };
  function parse(key) { var p = String(key).split(':'); return { sp: p[0], v: parseInt(p[1], 10) || 0 }; }
  function nameOf(key) { var k = parse(key), s = SPECIES.filter(function (x) { return x.id === k.sp; })[0]; return s ? s.vars[k.v] + ' ' + s.name : '?'; }
  function priceOf(key) { var k = parse(key), s = SPECIES.filter(function (x) { return x.id === k.sp; })[0]; return s.price + VAR_PRICE[k.v]; }

  /* x,y = feet centre. state: sit | sleep | dance | walk. Faces right unless flip. */
  function drawRaw(ctx, x, y, key, state, t, flip) {
    var k = parse(key), p = PAL[k.sp] && PAL[k.sp][k.v]; if (!p) return;
    var bob = state === 'dance' ? -Math.abs(Math.round(Math.sin(t * 9) * 3)) : state === 'walk' ? -(Math.floor(t * 10) % 2) : 0;
    var f = flip ? -1 : 1, X = Math.round(x), Y = Math.round(y + bob);
    function r(a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(X + (f > 0 ? a : -a - w), Y + b, w, h); }
    var O = '#1b110c';
    if (k.sp === 'parrot') {
      var sway = state === 'dance' ? Math.round(Math.sin(t * 9) * 2) : 0;
      r(-4 + sway, -14, 9, 12, O); r(-3 + sway, -13, 7, 10, p.m); r(-3 + sway, -7, 7, 5, p.b);
      r(-1 + sway, -2, 1, 2, p.a); r(2 + sway, -2, 1, 2, p.a);
      r(-4, -10, 3, 8 + (Math.floor(t * 4) % 2), p.s); r(-5, -3, 2, 6, p.m); r(-4, 3 - 3, 1, 1, p.s);
      r(-2 + sway, -17, 7, 5, O); r(-1 + sway, -16, 5, 4, p.m);
      if (k.v === 2) { r(-1 + sway, -20, 1, 3, p.a); r(1 + sway, -21, 1, 4, p.a); r(3 + sway, -20, 1, 3, p.a); }
      r(3 + sway, -15, 4, 3, p.beak || p.a); r(3 + sway, -13, 3, 1, O);
      if (state === 'sleep') r(1 + sway, -15, 2, 1, O); else r(1 + sway, -15, 1, 1, p.e);
      if (p.ghost) { ctx.globalAlpha = 0.5; r(0, -9, 3, 2, '#90e0ef'); ctx.globalAlpha = 1; }
    } else if (k.sp === 'monkey') {
      var hop = state === 'dance' ? Math.round(Math.sin(t * 9) * 2) : 0;
      for (var i = 0; i < 6; i++) r(-7 - Math.round(i * 0.8), -4 - i * 2 + (Math.floor(t * 3 + i) % 2 === 0 ? 0 : 0), 2, 2, p.s);
      r(-5, -11, 11, 9, O); r(-4, -10, 9, 7, p.m); r(-2, -8, 5, 5, p.b);
      r(-5, -2, 4, 2, p.s); r(2, -2, 4, 2, p.s);
      r(-4, -19 + 0, 10, 9, O); r(-3, -18, 8, 7, p.m); r(-1, -16, 6, 5, p.b);
      r(-6, -17, 2, 4, p.m); r(6, -17, 2, 4, p.m);
      r(1, -16, 1, 1, p.a); r(3, -16, 1, 1, p.a); r(2, -13, 2, 1, p.a);
      if (p.ember) { r(-3, -21, 2, 2, '#ff7a1a'); r(2, -22, 2, 3, '#ffba08'); }
      if (k.v === 1) { r(-5, -20, 2, 2, '#e8e0cc'); r(5, -20, 2, 2, '#e8e0cc'); }
      if (k.v === 2) r(0, -13, 6, 1, '#f5f5f5');
      if (state === 'dance') r(-8, -18 - hop, 2, 5, p.m);
      if (state === 'sleep') r(1, -16, 2, 1, p.a);
    } else if (state === 'sleep') {
      r(-8, -6, 16, 6, O); r(-7, -5, 14, 4, p.m); r(-7, -2, 14, 2, p.s);
      r(4, -8, 6, 5, O); r(5, -7, 4, 3, p.m);
      if (k.sp !== 'dog') { r(4, -10, 2, 2, p.m); r(8, -10, 2, 2, p.m); } else r(4, -7, 2, 4, p.s);
      r(-9, -4, 4, 3, k.sp === 'fox' ? p.m : p.s);
      if (k.sp === 'fox') r(-12, -4, 3, 3, p.b);
      if (Math.floor(t * 1.5) % 2) { T(ctx, 'Z', X + 10, Y - 14, 'teal', 'left'); }
      T(ctx, 'Z', X + 15, Y - 19 - Math.floor(t * 2) % 3, 'teal', 'left');
    } else {
      var leg = state === 'walk' ? Math.floor(t * 10) % 2 : 0, wag = Math.floor(t * (state === 'dance' ? 14 : 5)) % 2;
      /* legs */
      r(-6, -3, 2, 3 - (leg ? 1 : 0), O); r(-3, -3, 2, 3 - (leg ? 0 : 1), O); r(2, -3, 2, 3 - (leg ? 1 : 0), O); r(5, -3, 2, 3 - (leg ? 0 : 1), O);
      r(-6, -4, 2, 2, p.s); r(-3, -4, 2, 2, p.m); r(2, -4, 2, 2, p.s); r(5, -4, 2, 2, p.m);
      /* body */
      r(-7, -10, 15, 8, O); r(-6, -9, 13, 6, p.m); r(-5, -5, 11, 3, p.b);
      if (k.sp === 'cat' && k.v === 0) { r(-4, -9, 4, 3, p.a); r(2, -8, 3, 3, p.p2); }
      if (k.sp === 'cat' && k.v === 1) { r(-4, -9, 1, 4, p.a); r(0, -9, 1, 4, p.a); r(4, -9, 1, 4, p.a); }
      if (k.sp === 'cat' && k.v === 2) r(-6, -9, 5, 6, p.s);
      if (k.sp === 'dog' && k.v === 2) { r(-4, -9, 4, 3, p.s); }
      /* head */
      r(5, -16, 8, 8, O); r(6, -15, 6, 6, p.m); r(8, -12, 4, 3, p.b); r(11, -12, 2, 2, p.a);
      r(8, -14, 1, 1, p.e || p.a);
      if (k.sp === 'cat') { r(6, -18, 2, 3, O); r(10, -18, 2, 3, O); r(7, -17, 1, 2, p.m); r(10, -17, 1, 2, p.m); r(-10, -16 - wag, 2, 8, O); r(-9, -15 - wag, 1, 7, p.s); }
      else if (k.sp === 'fox') { r(6, -19, 2, 4, O); r(10, -19, 2, 4, O); r(7, -18, 1, 3, p.m); r(10, -18, 1, 3, p.m); r(-13, -10, 7, 5, O); r(-12, -9, 6, 3, p.m); r(-13, -9, 2, 3, p.b); if (p.ember) { r(-14, -11 - wag, 2, 2, '#ffba08'); } }
      else { r(5, -15, 2, 6, O); r(6, -14, 1, 4, p.s); r(-9, -12 - wag * 2, 3, 3, O); r(-8, -11 - wag * 2, 2, 2, p.m); if (p.weed) { r(-2, -12, 1, 3, '#2a9d4f'); r(0, -13, 1, 3, '#1b6b34'); r(8, -17, 2, 2, '#2a9d4f'); } }
      if (state === 'dance') { r(-2, -12, 3, 1, '#f9c74f'); }
    }
  }

  /* ---- alerts: a pet that earns its berth ---- */
  var alertT = 0, bossWarned = {};
  function alertKey() { var S = Extras.S(); return (S.pets && S.pets.active) || ''; }
  /* A pet sniffs out a buried chest within 3 tiles (48 px) and warns 5 s before a sea encounter. */
  function tick(dt) {
    var key = alertKey(); if (!key) return;
    var g = window.Game && Game.g; if (!g) return;
    var short = nameOf(key).split(' ')[0];
    alertT = Math.max(0, alertT - dt);
    if (g.mode === 'foot' && g.maps && g.player) {
      for (var i = 0; i < g.maps.length; i++) {
        var m = g.maps[i]; if (m.dug || !m.x) continue;
        var dx = g.player.x - m.x, dy = g.player.y - m.y;
        if (dx * dx + dy * dy <= 48 * 48) {
          if (alertT <= 0) { alertT = 8; g.petAlert = 'CHEST ' + short + ' SMELLS BURIED GOLD'; toast(short + ' SMELLS BURIED GOLD', 'gold'); sfx('map'); }
          break;
        }
      }
    }
    if (window.Crew && Crew.voyage) {
      var v = Crew.voyage();
      if (v && v.encounter && !v.encounter.cleared && !v.boss && v.id && !bossWarned[v.id]) {
        var left = v.encounter.at - Date.now();
        if (left > 0 && left <= 5000) { bossWarned[v.id] = 1; g.petAlert = 'BOSS ' + short + ' IS GROWLING AT THE WATER'; toast(short.toUpperCase() + ' IS GROWLING AT THE WATER', 'red'); sfx('error'); }
      }
    }
  }

  /* ---- shop (hub tab) ---- */
  var sel = 0, varSel = 0;
  function drawShop(ctx, g, hot) {
    var S = Extras.S(), owned = S.pets.owned, t = U.M.t;
    T(ctx, 'SHIPBOARD PET EMPORIUM  -  PAID IN PERSONAL GOLD   ' + Crew.personal() + 'g', 20, 40, 'teal');
    for (var i = 0; i < SPECIES.length; i++) {
      var on = i === sel, x = 20 + i * 88;
      Art.panel(ctx, x, 54, 84, 18, on ? 'parch' : 'dark'); T(ctx, SPECIES[i].name, x + 42, 60, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      (function (ii) { hot.push({ x: x, y: 54, w: 84, h: 18, fn: function () { sel = ii; sfx('ui'); } }); })(i);
    }
    var sp = SPECIES[sel];
    for (var v = 0; v < 4; v++) {
      var key = sp.id + ':' + v, cx = 20 + v * 111, has = !!owned[key], act = S.pets.active === key;
      Art.panel(ctx, cx, 80, 107, 120, act ? 'parch' : 'dark');
      ctx.save(); ctx.translate(cx + 54, 150); ctx.scale(3, 3); draw(ctx, 0, 0, key, has || act ? 'dance' : 'sit', t + v, false); ctx.restore();
      T(ctx, sp.vars[v], cx + 54, 160, act ? 'ink' : 'white', 'center', act ? null : 'dark');
      T(ctx, has ? (act ? 'ON THE BOW' : 'OWNED') : priceOf(key) + 'g', cx + 54, 172, act ? 'brown' : has ? 'green' : 'gold', 'center', act ? null : 'dark');
      (function (kk, hh, aa) {
        btn(hot, ctx, cx + 8, 182, 91, 14, hh ? (aa ? 'REST ASHORE' : 'CHOOSE') : 'BUY', function () {
          if (hh) { S.pets.active = aa ? '' : kk; Extras.save(); sfx('ui'); toast(aa ? 'PET STAYS BELOW' : nameOf(kk) + ' IS YOUR SHIPMATE', 'gold'); }
          else { var pr = priceOf(kk); if (!Crew.spendPersonal(pr)) { sfx('error'); toast('NOT ENOUGH PERSONAL GOLD', 'red'); return; } S.pets.owned[kk] = 1; S.pets.active = kk; Extras.save(); sfx('buy'); toast(nameOf(kk) + ' JOINS THE CREW', 'gold'); }
        }, { color: hh ? 'green' : 'gold' });
      })(key, has, act);
    }
    T(ctx, 'RIDES THE BOW, SLEEPS BY THE STOVE, DANCES TO THE', 20, 206, 'grey', 'left');
    T(ctx, 'CONCERTINA AND FOLLOWS YOU ASHORE.', 20, 216, 'grey', 'left');
    var cur = S.pets.active; T(ctx, cur ? 'SHIPMATE: ' + nameOf(cur) : 'NO SHIPMATE YET', 20, 232, cur ? 'gold' : 'grey', 'left');
  }

  function draw(ctx, x, y, key, state, t, flip) {
    drawRaw(ctx, x, y, key, state, t, flip);
    if (window.Town && Town.petFx) { var k = parse(key); Town.petFx(ctx, Math.round(x), Math.round(y + (state === 'dance' ? -Math.abs(Math.round(Math.sin(t * 9) * 3)) : 0)), flip ? -1 : 1, k.sp, t, state); }
  }
  /* ---- placement hooks ---- */
  var trail = [], walkT = 0, lastP = null, st = { x: 0, y: 0, fx: 1 }, stageT = 0;
  function active() { var s = Extras.S(); return s.pets.active || ''; }
  /* world coordinates, called from Game.drawSloop */
  function drawBow(ctx, sloop, bob, t) {
    var key = active(); if (!key) return;
    var bx = sloop.x + Math.cos(sloop.angle) * 34, by = sloop.y + Math.sin(sloop.angle) * 34 + bob - 2;
    ctx.fillStyle = 'rgba(10,20,27,.25)'; ctx.fillRect(Math.round(bx - 5), Math.round(by), 11, 2);
    draw(ctx, bx, by, key, 'sit', t, Math.cos(sloop.angle) < 0);
  }
  /* on foot: follows ~14 samples behind the pirate */
  function drawFoot(ctx, p, t, dt) {
    var key = active(); if (!key) { trail.length = 0; return; }
    if (!lastP || Math.hypot(p.x - lastP.x, p.y - lastP.y) > 0.5) { trail.push({ x: p.x, y: p.y }); if (trail.length > 40) trail.shift(); walkT = 0.25; }
    lastP = { x: p.x, y: p.y };
    var tgt = trail.length > 14 ? trail[trail.length - 15] : { x: p.x - 14, y: p.y + 2 };
    var moving = walkT > 0; walkT = Math.max(0, walkT - dt);
    draw(ctx, tgt.x, tgt.y, key, moving ? 'walk' : 'sit', t, tgt.x > p.x + 2);
  }
  function drawStage(ctx, P, t) {
    var key = active(); if (!key) return;
    var dt = Math.max(0.001, Math.min(0.05, t - stageT)); stageT = t;
    if (!st.init || dt > 0.2) { st.x = P.x - 22; st.y = P.y; st.init = true; }
    var want = P.x - 22 * (P.face || 1);
    st.x += (want - st.x) * Math.min(1, dt * 5); st.y += (P.y - st.y) * Math.min(1, dt * 9);
    var mv = Math.abs(want - st.x) > 3;
    draw(ctx, st.x, st.y, key, mv ? 'walk' : 'sit', t, (P.face || 1) < 0);
  }
  function drawDeck(ctx, g) {
    var key = active(); if (!key) return;
    draw(ctx, 410, 266, key, g.deckConcertina > 0 ? 'dance' : 'sit', g.time, true);
  }
  function frame() { }

  window.Pets = { SPECIES: SPECIES, draw: draw, drawBow: drawBow, drawFoot: drawFoot, drawStage: drawStage, drawDeck: drawDeck, nameOf: nameOf, frame: frame, drawShop: drawShop, tick: tick };
  Extras.register('pets', window.Pets);
})();
