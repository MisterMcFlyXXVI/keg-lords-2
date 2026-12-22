/* Keg Lords — the cost of a cursed chest while it rides your deck.
   Sorrow floods the bilge (bail with [B]), Rage heats up and bursts into a ring of deck fire
   ([B] splashes it), Thousand Grogs makes the helm swim. One curse at a time, taken from the
   chest lashed in the sloop's hold. Nothing new is saved: bilge and heat live on the chest. */
(function () {
  'use strict';
  var W = 480, H = 320, CALM_TIME = 30;
  var FX = [], CD = 0, CHIME = 0, RING = 0, SEEN = {};

  function G_() { return window.Game && Game.g ? Game.g : null; }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'red'); }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }
  function C() { return window.Crew && Crew.S ? Crew.S : null; }

  /* the chest that is actually aboard: first curse in the hold, or the one under your arm on the pier */
  function carried(g) { return g && g.carry && g.carry.curse ? g.carry : null; }
  function aboard(g) {
    if (!g || !g.sloop || !g.sloop.chests) return null;
    for (var i = 0; i < g.sloop.chests.length; i++) {
      var c = g.sloop.chests[i];
      if (c && c.curse) return c;
    }
    return null;
  }
  function active(g) { return carried(g) || aboard(g); }
  function key(c) { return c ? (c.curse + '|' + (c.tier | 0) + '|' + (c.ashen ? 1 : 0)) : ''; }

  /* hull damage: the voyage hull if a voyage is running, else the sea hull wear */
  function hurt(g, n) {
    var v = C() && Crew.S.voyage ? Crew.S.voyage : null;
    if (v && typeof v.hull === 'number') v.hull = Math.max(0, v.hull - n);
    else g.hullWear = Math.min(100, (g.hullWear || 0) + n);
    g.shake = Math.max(g.shake || 0, 5);
  }

  function ember(x, y, vx, vy, col, life, grav) { FX.push({ x: x, y: y, vx: vx, vy: vy, c: col, l: life, m: life, g: grav || 0 }); }

  /* ---------------------------------------------------------------- tick */
  function tick(dt) {
    var g = G_(); if (!g) return;
    CD = Math.max(0, CD - dt); CHIME = Math.max(0, CHIME - dt);
    for (var i = 0; i < FX.length; i++) { var p = FX[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
    if (FX.length > 90) FX.splice(0, FX.length - 90);
    FX = FX.filter(function (q) { return q.l > 0; });
    if (RING > 0) RING = Math.max(0, RING - dt);

    var c = active(g);
    if (!c) { SEEN = {}; return; }
    var k = key(c);
    var sx = g.sloop ? g.sloop.x : 0;
    var sy = g.sloop ? g.sloop.y : 0;

    if (!SEEN[k]) {
      SEEN[k] = 1;
      toast(window.Extras && Extras.curseHint ? Extras.curseHint(c.curse) : 'A CURSED CHEST RIDES THE DECK', 'red');
    }

    /* calm is a 0..1 duration fraction set to 1 by a played shanty: for CALM_TIME seconds the
       curse stops accumulating (and slowly drains), then the fraction clears to 0 and it wakes. */
    var calm = (c.calm || 0) > 0;
    if (calm) {
      c.calm = Math.max(0, c.calm - dt / CALM_TIME);
      c.heat = Math.max(0, (c.heat || 0) - dt * 0.25);
      c.bilge = Math.max(0, (c.bilge || 0) - dt * 0.04);
      if (c.calm <= 0) { c.calm = 0; toast('THE CHEST STIRS AGAIN', 'red'); }
    }

    if (c.curse === 'sorrow') {
      if (!calm) {
        c.bilge = Math.min(1, (c.bilge || 0) + dt / 75);
        if (Math.random() < dt * 3) ember(sx - 6 + Math.random() * 12, sy - 4, 0, 14, Math.random() < 0.5 ? '#7ec8ff' : '#caf0f8', 0.7, 60);
        if (c.bilge >= 1) {
          c.bilge = 0.55;
          hurt(g, 30);
          toast('THE BILGE IS FULL! 30 HULL LOST', 'red');
          sfx('error');
        }
      }
    } else if (c.curse === 'rage') {
      if (!calm) {
        c.heat = Math.min(1, (c.heat || 0) + dt / 60);
        if (c.heat > 0.7 && CHIME <= 0) {
          CHIME = 2;
          sfx('error');
          toast('THE CHEST SIZZLES. SPLASH IT [B]', 'red');
          for (var n = 0; n < 6; n++) ember(sx + (Math.random() - 0.5) * 16, sy - 6, 0, -30 - Math.random() * 20, n & 1 ? '#ffd166' : '#e85d04', 0.6, 0);
        }
        if (Math.random() < dt * (2 + c.heat * 6)) ember(sx + (Math.random() - 0.5) * 18, sy - 8, 0, -24 - Math.random() * 26, '#ff8a1c', 0.5, 0);
        if (c.heat >= 1) {
          c.heat = 0.35; RING = 0.7;
          hurt(g, 25);
          for (var f = 0; f < 26; f++) {
            var a = (f / 26) * Math.PI * 2;
            ember(sx + Math.cos(a) * 6, sy + Math.sin(a) * 6, Math.cos(a) * 46, Math.sin(a) * 46, f & 1 ? '#ffd166' : '#e85d04', 0.8, 0);
          }
          toast('THE CHEST ERUPTS IN A RING OF FIRE! 25 HULL LOST', 'red');
          sfx('burn');
        }
      }
    } else if (c.curse === 'grogs') {
      if (!calm && Math.random() < dt * 2.5) ember(sx + (Math.random() - 0.5) * 14, sy - 4, 0, -16, '#fff3b0', 0.9, -8);
    }
  }

  /* ---------------------------------------------------------------- bail / splash */
  function bail() {
    var g = G_(); if (!g) return false;
    var c = active(g);
    if (!c || CD > 0) return false;
    if (c.curse === 'sorrow') {
      CD = 0.5;
      c.bilge = Math.max(0, (c.bilge || 0) - 0.25);
      var sy = g.sloop ? g.sloop.y : 0;
      for (var i = 0; i < 10; i++) ember((g.sloop ? g.sloop.x : 0) + (Math.random() - 0.5) * 14, sy, (Math.random() - 0.5) * 40, -20 - Math.random() * 30, i & 1 ? '#7ec8ff' : '#caf0f8', 0.6, 200);
      sfx('splash');
      toast('OVER THE RAIL: BILGE DOWN', 'teal');
      return true;
    }
    if (c.curse === 'rage') {
      CD = 0.5;
      c.heat = Math.max(0, (c.heat || 0) - 0.3);
      var sy2 = g.sloop ? g.sloop.y : 0;
      for (var j = 0; j < 12; j++) ember((g.sloop ? g.sloop.x : 0) + (Math.random() - 0.5) * 14, sy2 - 4, (Math.random() - 0.5) * 50, -30 - Math.random() * 30, j & 1 ? '#caf0f8' : '#e8dcc0', 0.6, 220);
      sfx('splash');
      toast('SEAWATER SPLASH: THE CHEST HISSES', 'teal');
      return true;
    }
    return false;
  }

  /* ---------------------------------------------------------------- draw */
  function draw(ctx, g) {
    if (!g) return;
    var c = active(g); if (!c) return;
    var x = g.sloop ? g.sloop.x : 0;
    var y = g.sloop ? g.sloop.y : 0;
    /* flat 1px particles in world space, under the HUD */
    for (var i = 0; i < FX.length; i++) {
      var p = FX[i];
      ctx.globalAlpha = Math.max(0.15, p.l / p.m);
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
    /* the bilge gauge rides the rail; the heat gauge glows on the lid */
    if (c.curse === 'sorrow' && (c.bilge || 0) > 0.02) {
      var bw = Math.round(20 * Math.min(1, c.bilge || 0));
      ctx.fillStyle = '#0b1426'; ctx.fillRect(Math.round(x - 10), Math.round(y + 12), 20, 3);
      ctx.fillStyle = '#7ec8ff'; ctx.fillRect(Math.round(x - 10), Math.round(y + 12), bw, 1);
    }
    if (c.curse === 'rage' && (c.heat || 0) > 0.05) {
      var hw = Math.round(18 * Math.min(1, c.heat || 0));
      ctx.fillStyle = '#0b1426'; ctx.fillRect(Math.round(x - 9), Math.round(y - 12), 18, 2);
      ctx.fillStyle = (c.heat || 0) > 0.7 ? '#ff3a1a' : '#ffd166';
      ctx.fillRect(Math.round(x - 9), Math.round(y - 12), hw, 1);
    }
    /* burst ring */
    if (RING > 0) {
      var r = Math.round((1 - RING / 0.7) * 34) + 4;
      ctx.fillStyle = RING > 0.35 ? '#ffd166' : '#e85d04';
      for (var a = 0; a < 20; a++) {
        var th = (a / 20) * Math.PI * 2;
        ctx.fillRect(Math.round(x + Math.cos(th) * r), Math.round(y + Math.sin(th) * r), 2, 2);
      }
    }
  }

  /* ---------------------------------------------------------------- sway */
  function sway() {
    var g = G_(); if (!g) return 0;
    var c = active(g); if (!c || c.curse !== 'grogs' || (c.calm || 0) > 0) return 0;
    return Math.sin(g.time * 3.1) * 0.22 + Math.sin(g.time * 7.7) * 0.08;
  }

  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
    if (window.Game && Game.modalOpen && Game.modalOpen()) return;
    if (e.repeat || (e.code !== 'KeyB' && e.code !== 'KeyX')) return;
    var g = G_(); if (!g || g.state !== 'play') return;
    if (e.code === 'KeyX') return;
    var c = active(g); if (!c) return;
    if (c.curse !== 'sorrow' && c.curse !== 'rage') return;
    if (bail()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.Curse = {
    tick: tick, draw: draw, sway: sway, bail: bail, active: active,
    state: function () {
      var g = G_(), c = active(g);
      return c ? { kind: c.curse, bilge: c.bilge || 0, heat: c.heat || 0, calm: c.calm || 0, calmSec: Math.max(0, (c.calm || 0) * CALM_TIME), calmTime: CALM_TIME, sway: sway(), aboard: !!aboard(g) } : null;
    }
  };
})();
