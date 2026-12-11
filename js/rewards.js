/* Keg Lords — commendation rewards, made real.
   Every reward maps to something you can wear or hoist, with its own hand-placed pixels:
   fire embers, ink drips, ghost wisps, frost shards, gold sparks, storm arcs, barnacle crust,
   and sail/hull overlays drawn on the sloop. Flat 1px pixels, no gradients. */
(function () {
  'use strict';
  var BK = '#14100c';

  /* id -> reward look. aura = embers around the captain, sail = overlay on the ship */
  var R = {
    first_blood: { aura: 'ink', name: 'SALT-STAINED BANDANA' },
    skiff: { sail: 'char', name: 'CHARRED BOWSPRIT' },
    powder: { aura: 'fire', name: 'BLASTED FUSE COAT' },
    deep: { aura: 'ink', sail: 'ink', name: 'ABYSSAL JAWBONE' },
    storm: { aura: 'storm', sail: 'storm', name: 'LIGHTNING-ROD FIGUREHEAD' },
    sails: { sail: 'glacier', name: 'GLACIER-SCALE SAILS' },
    voyage10: { aura: 'gold', name: 'WEATHERED HELM' },
    lagoon: { sail: 'sand', name: 'SANDBAR KEEL' },
    fish5: { aura: 'barnacle', name: 'BONE HOOK CHARM' },
    gross: { aura: 'gold', name: 'GILDED HARPOONER CUTLASS' },
    angler: { sail: 'glacier', name: 'GLACIER-SCALE SAILS' },
    trophy: { aura: 'barnacle', name: 'STUFFED MARLIN HAT' },
    treasure5: { aura: 'gold', name: 'HOARDER LEDGER SATCHEL' },
    order: { aura: 'ghost', name: 'SKULL ORDER MASK' },
    trade: { aura: 'gold', name: 'MERCHANT ACCOUNTANT COAT' },
    letter: { aura: 'gold', name: 'DOCKMASTER TRICORN' },
    hoard5: { aura: 'gold', name: 'GILDED TANKARD' },
    hoard15: { aura: 'gold', name: 'SOVEREIGN GUILDMASTER' },
    tier3: { aura: 'gold', name: 'SEA DOG CREST' },
    restore: { sail: 'ember', name: 'SPIRE BANNER PENNANT' },
    pages: { aura: 'frost', name: "EXPLORER'S JOURNAL" },
    trails: { aura: 'gold', name: 'TRAILBLAZER COMPASS' },
    wrecks: { aura: 'barnacle', sail: 'barnacle', name: 'BARNACLE HULL' },
    commended: { aura: 'gold', name: 'GOLD-LEAF CAPTAIN COAT' }
  };

  function S() { if (!window.Extras) return {}; var s = Extras.S(); if (!s.wear) s.wear = null; if (!s.wearOwned) s.wearOwned = {}; return s; }
  function own(id) { var s = S(); s.wearOwned[id] = 1; if (window.Extras) Extras.save(); }
  function wear(id) {
    var s = S();
    if (!R[id]) return false;
    if (s.wear === id) { s.wear = null; if (window.Extras) Extras.save(); return false; }
    s.wear = id; s.wearOwned[id] = 1;
    if (window.Extras) Extras.save();
    if (window.Game && Game.toast) Game.toast('WEARING: ' + R[id].name, 'gold');
    return true;
  }
  function worn() { var s = S(); return s.wear && R[s.wear] ? R[s.wear] : null; }
  function has(id) { return !!S().wearOwned[id]; }

  /* ------------------------------------------------------------ captain auras */
  function aura(ctx, x, y, t, kind) {
    x = Math.round(x); y = Math.round(y);
    if (kind === 'fire') {
      for (var i = 0; i < 7; i++) {
        var ph = ((t * 1.2 + i * 0.37) % 1);
        var fx = x + Math.round(Math.sin(t * 3 + i * 1.7) * 7 + (i - 3) * 2);
        var fy = y - 6 - Math.round(ph * 20);
        ctx.fillStyle = ph > 0.6 ? 'rgba(255,209,102,.75)' : ph > 0.3 ? 'rgba(240,138,28,.85)' : 'rgba(194,53,26,.9)';
        ctx.fillRect(fx, fy, 1, 2);
        if (i % 2 === 0 && ph > 0.4) ctx.fillRect(fx + 1, fy + 1, 1, 1);
      }
      ctx.fillStyle = 'rgba(255,150,40,.10)'; ctx.fillRect(x - 10, y - 22, 20, 24);
    } else if (kind === 'ink') {
      for (var k = 0; k < 5; k++) {
        var dp = ((t * 0.5 + k * 0.23) % 1);
        var ix = x - 8 + k * 4, iy = y - 26 + dp * 24;
        ctx.fillStyle = dp > 0.8 ? 'rgba(40,20,60,0)' : 'rgba(40,24,64,.85)';
        ctx.fillRect(ix, Math.round(iy), 1, 2);
        if (dp > 0.5) ctx.fillRect(ix, Math.round(iy) + 2, 1, 1);
      }
      ctx.fillStyle = 'rgba(60,30,90,.12)'; ctx.fillRect(x - 9, y - 26, 18, 26);
    } else if (kind === 'ghost') {
      for (var g = 0; g < 5; g++) {
        var a = t * 0.8 + g * 1.26;
        var gx = x + Math.round(Math.cos(a) * 9), gy = y - 14 + Math.round(Math.sin(a * 1.4) * 8);
        ctx.fillStyle = 'rgba(200,240,240,' + (0.35 + 0.3 * Math.sin(a * 2)).toFixed(2) + ')';
        ctx.fillRect(gx, gy, 2, 2);
        ctx.fillStyle = 'rgba(160,220,230,.18)'; ctx.fillRect(gx - 1, gy + 2, 4, 1);
      }
    } else if (kind === 'frost') {
      for (var f = 0; f < 6; f++) {
        var fph = ((t * 0.6 + f * 0.19) % 1);
        var fx2 = x - 8 + f * 3, fy2 = y - 4 - fph * 18;
        ctx.fillStyle = fph > 0.7 ? '#e8f7ff' : '#9fd8e6';
        ctx.fillRect(fx2, Math.round(fy2), 1, 1);
      }
      ctx.fillStyle = 'rgba(200,236,248,.30)'; ctx.fillRect(x + 4, y - 18, 3, 1); ctx.fillRect(x + 5, y - 17, 2, 1);
    } else if (kind === 'gold') {
      for (var q = 0; q < 6; q++) {
        var gq = ((t * 0.9 + q * 0.31) % 1);
        var qx = x - 9 + q * 4 + Math.round(Math.sin(t * 2 + q) * 2), qy = y - 6 - gq * 22;
        ctx.fillStyle = gq > 0.6 ? '#fff3b0' : gq > 0.3 ? '#f9c74f' : '#c9973f';
        ctx.fillRect(qx, Math.round(qy), 1, 1);
      }
    } else if (kind === 'storm') {
      for (var s = 0; s < 3; s++) {
        var on = Math.sin(t * 6 + s * 2.1) > 0.55;
        if (!on) continue;
        var sx = x - 6 + s * 6, sy = y - 20 - s * 2;
        ctx.fillStyle = '#dfeaff'; ctx.fillRect(sx, sy, 1, 3);
        ctx.fillStyle = '#9fb6d8'; ctx.fillRect(sx + (s % 2 ? 1 : -1), sy + 3, 1, 2);
      }
    } else if (kind === 'barnacle') {
      for (var b = 0; b < 6; b++) {
        var bx = x - 7 + b * 3, by = y - 8 + (b % 2);
        ctx.fillStyle = '#c4bca6'; ctx.fillRect(bx, by, 1, 1);
        ctx.fillStyle = '#8a8272'; if (b % 3 === 0) ctx.fillRect(bx, by + 1, 1, 1);
      }
    }
  }

  /* ------------------------------------------------------------ sail overlays */
  function sails(ctx, x, y, t, kind) {
    if (kind === 'ink') {
      for (var i = 0; i < 4; i++) {
        var ph = ((t * 0.4 + i * 0.25) % 1);
        ctx.fillStyle = 'rgba(34,20,54,.85)';
        ctx.fillRect(x - 6 + i * 4, Math.round(y - 2 + ph * 10), 1, 3);
      }
      ctx.fillStyle = 'rgba(34,20,54,.35)'; ctx.fillRect(x - 8, y - 16, 17, 4);
    } else if (kind === 'glacier') {
      ctx.fillStyle = '#b6dcf0'; ctx.fillRect(x - 7, y - 10, 15, 1);
      ctx.fillStyle = '#e8f7ff'; ctx.fillRect(x - 5, y - 9, 11, 1);
      for (var k = 0; k < 3; k++) { ctx.fillStyle = '#6fa8c4'; ctx.fillRect(x - 6 + k * 5, y - 8, 1, 2 + (k & 1)); }
    } else if (kind === 'storm') {
      var flash = Math.sin(t * 3.2) > 0.8;
      if (flash) { ctx.fillStyle = 'rgba(223,234,255,.30)'; ctx.fillRect(x - 9, y - 18, 19, 9); }
      ctx.fillStyle = flash ? '#ffffff' : '#9fb6d8'; ctx.fillRect(x + 5, y - 22, 1, 3);
    } else if (kind === 'char') {
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(x - 12, y - 2, 4, 2);
      ctx.fillStyle = '#e85d04'; ctx.fillRect(x - 13, y - 1, 1, 1);
    } else if (kind === 'ember') {
      for (var e = 0; e < 3; e++) { var ep = ((t * 1.1 + e * 0.3) % 1); ctx.fillStyle = ep > 0.5 ? '#ffd166' : '#e85d04'; ctx.fillRect(x - 2 + (e - 1) * 5, Math.round(y - 18 - ep * 6), 1, 1); }
    } else if (kind === 'barnacle') {
      ctx.fillStyle = '#c4bca6'; ctx.fillRect(x - 8, y - 1, 2, 1); ctx.fillRect(x + 3, y, 2, 1); ctx.fillRect(x + 7, y - 2, 1, 1);
      ctx.fillStyle = '#8a8272'; ctx.fillRect(x - 5, y, 1, 1);
    } else if (kind === 'sand') {
      ctx.fillStyle = 'rgba(200,166,126,.55)'; ctx.fillRect(x - 9, y, 18, 1);
    }
  }

  /* a heavier pass: soft dithered halo plus three offset copies of the particles, so the
     effect reads at 1x on a small captain instead of vanishing into single pixels */
  var HALO = {
    fire: '255,150,40', ink: '70,36,110', ghost: '200,240,240', frost: '150,220,240',
    gold: '249,199,79', storm: '190,214,255', barnacle: '200,190,160'
  };
  function boost(ctx, x, y, t, kind) {
    if (!kind) return;
    var col = HALO[kind] || '255,255,255';
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(' + col + ',' + (0.13 - i * 0.03).toFixed(2) + ')';
      ctx.fillRect(x - 12 - i * 3, y - 32 - i * 3, 24 + i * 6, 34 + i * 6);
    }
    aura(ctx, x, y, t, kind);
    aura(ctx, x + 1, y, t + 0.7, kind);
    aura(ctx, x - 1, y - 1, t + 1.4, kind);
  }

  /* drawn in world space: captain embers and ship overlays together */
  function world(ctx, G) {
    var w = worn(); if (!w || !G) return;
    var t = G.time || 0;
    if (w.aura) {
      if (G.mode === 'foot' && G.player) boost(ctx, G.player.x, G.player.y, t, w.aura);
      else if (G.sloop) boost(ctx, G.sloop.x, G.sloop.y + 6, t, w.aura);
    }
    if (G.sloop && w.sail) {
      var bob = Math.round(Math.sin(t * 2.2) * 1);
      sails(ctx, Math.round(G.sloop.x), Math.round(G.sloop.y - 26 + bob), t, w.sail);
    }
  }

  window.Rewards = {
    all: function () { return R; }, wear: wear, worn: worn, own: own, has: has,
    world: world, aura: aura, boost: boost, sails: sails, name: function (id) { return R[id] ? R[id].name : null; }
  };
})();
