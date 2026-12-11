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

  function S() { if (!window.Extras) return {}; var s = Extras.S(); if (!s.wear) s.wear = null; if (!s.wearOwned) s.wearOwned = {}; if (!s.wearPrev) s.wearPrev = {}; return s; }

  /* ------------------------------------------------- real garments and sails
     Coats and hats are palette entries the captain baker already draws, so a reward here is a
     garment he can wear. Sails are livery entries in Art.LIVERIES, so a hull reward really repaints
     the sloop on the chart, the deck view and in battle. All of them are legend items: they never
     appear in a shop until the commendation hands them over. */
  var COAT_PAL = {
    fuse: { name: 'BLASTED FUSE COAT', coat: '#2b1d12', coat2: '#120b06', trim: '#ff8a1c' },
    ink: { name: 'KRAKEN-INK COAT', coat: '#3a2154', coat2: '#180c24', trim: '#9a6ae0' },
    goldleaf: { name: 'GOLD-LEAF CAPTAIN COAT', coat: '#c99a2a', coat2: '#7a5a10', trim: '#fff6c8' },
    barnacle: { name: 'BARNACLE HULL COAT', coat: '#55604f', coat2: '#2a322a', trim: '#d8d2ba' },
    frost: { name: 'GLACIER-SCALE COAT', coat: '#2f6f86', coat2: '#123c4a', trim: '#eafaff' },
    storm: { name: 'STORM-GLASS COAT', coat: '#42557c', coat2: '#1c2740', trim: '#e6f0ff' }
  };
  var HAT_PAL = {
    singed: { name: 'SINGED TRICORN', hat: '#2a2018', hat2: '#120c08', trim: '#e85d04' },
    marlin: { name: 'STUFFED MARLIN HAT', hat: '#3a5a7a', hat2: '#1f3348', trim: '#e8e2cf' },
    bone: { name: 'SKULL ORDER MASK', hat: '#e8e0cc', hat2: '#8a7a5a', trim: '#2a1a3c' },
    gilt: { name: 'GILT DOCKMASTER TRICORN', hat: '#1b3a34', hat2: '#0e1f1c', trim: '#f9c74f' }
  };

  /* reward -> the item it hands over */
  var GARMENT = {
    powder: { item: 'co_fuse', kind: 'coat', val: 'fuse' },
    deep: { item: 'hull_ink', kind: 'hull', val: 'ink' },
    storm: { item: 'hull_storm', kind: 'hull', val: 'storm' },
    sails: { item: 'hull_glacier', kind: 'hull', val: 'glacier' },
    angler: { item: 'hull_glacier', kind: 'hull', val: 'glacier' },
    wrecks: { item: 'co_barnacle', kind: 'coat', val: 'barnacle' },
    pages: { item: 'co_frost', kind: 'coat', val: 'frost' },
    commended: { item: 'co_goldleaf', kind: 'coat', val: 'goldleaf' },
    hoard15: { item: 'co_goldleaf', kind: 'coat', val: 'goldleaf' },
    restore: { item: 'hull_ember', kind: 'hull', val: 'ember' },
    first_blood: { item: 'ha_bone', kind: 'hat', val: 'bone' },
    skiff: { item: 'ha_singed', kind: 'hat', val: 'singed' },
    trophy: { item: 'ha_marlin', kind: 'hat', val: 'marlin' },
    trophy2: null,
    letter: { item: 'ha_gilt', kind: 'hat', val: 'gilt' },
    voyage10: { item: 'co_storm', kind: 'coat', val: 'storm' }
  };
  var REG = false;
  function register() {
    if (REG) return true;
    if (!window.Cosmetics || !window.Art || !Art.LIVERIES) return false;
    var C = Cosmetics;
    [['coat', COAT_PAL], ['hat', HAT_PAL]].forEach(function (pair) {
      var slot = pair[0], pal = pair[1];
      for (var k in pal) {
        C[slot === 'coat' ? 'COAT' : 'HAT'][k] = pal[k];
        var it = { id: (slot === 'coat' ? 'co_' : 'ha_') + k, cat: 'clothier', slot: slot, val: k, name: pal[k].name, price: 0, legend: true, desc: 'COMMENDATION REWARD. YOU EARNED THIS.' };
        if (!C.find(it.id)) C.ITEMS.push(it);
      }
    });
    var LIV = {
      ink: { name: 'KRAKEN INK', sail: '#4a3068', shade: '#2a1a3c', edge: '#b49ae8', hull: '#241a2c', trim: '#8a6ab8' },
      storm: { name: 'STORM GLASS', sail: '#c8d6ea', shade: '#7a8aa8', edge: '#ffffff', hull: '#2a3a52', trim: '#dfeaff' },
      glacier: { name: 'GLACIER SCALE', sail: '#dff2fb', shade: '#8fc4d8', edge: '#ffffff', hull: '#5e8a9a', trim: '#b6e6f5' },
      ember: { name: 'SPIRE BANNER', sail: '#c94a0a', shade: '#7a2a06', edge: '#ffd166', hull: '#3a1a10', trim: '#ffd166' }
    };
    for (var lk in LIV) {
      var id = 'hull_' + lk;
      if (C.find(id)) continue;
      var idx = Art.LIVERIES.length;
      Art.LIVERIES.push(LIV[lk]);
      C.ITEMS.push({ id: id, cat: 'shipwright', slot: 'hull', val: String(idx), name: LIV[lk].name + ' SAILS', price: 0, legend: true, desc: 'COMMENDATION REWARD. HOISTED BY YOUR OWN HAND.' });
    }
    REG = true;
    return true;
  }
  function garment(id) { register(); return GARMENT[id] || null; }
  function grant(id) {
    register();
    var g = garment(id), s = S();
    s.wearOwned[id] = 1;
    if (g && window.Cosmetics) { var c = Cosmetics.cos(); c.owned[g.item] = 1; }
    if (window.Extras) Extras.save();
    return true;
  }
  function own(id) { var s = S(); s.wearOwned[id] = 1; if (window.Extras) Extras.save(); }
  function wear(id) {
    var s = S();
    if (!R[id]) return false;
    register();
    if (s.wear === id) {
      /* put it away: hand back the outfit and the hull the captain had before */
      var pv = s.wearPrev[id];
      s.wear = null;
      if (pv && window.Cosmetics) {
        var c2 = Cosmetics.cos();
        try {
          if (pv.coat) c2.pirate.coat = pv.coat;
          if (pv.hat) c2.pirate.hat = pv.hat;
          if (Crew && Crew.S && Crew.S.me && Crew.S.me.cosmetics) { Crew.S.me.cosmetics.coat = c2.pirate.coat; Crew.S.me.cosmetics.hat = c2.pirate.hat; }
          if (Cosmetics.bakePirate) Cosmetics.bakePirate();
        } catch (e) { }
        try {
          if (pv.hull !== undefined && pv.hull !== null) {
            c2.ship.livery = pv.hull;
            if (Crew && Crew.S && Crew.S.me && Crew.S.me.ship) Crew.S.me.ship.livery = pv.hull;
            if (window.Art) Art.bakeSloop(pv.hull, Cosmetics.shipSpec());
          }
        } catch (e3) { }
      }
      if (window.Extras) Extras.save();
      if (window.Game && Game.toast) Game.toast('PUT AWAY: ' + R[id].name, 'grey');
      return false;
    }
    /* remember what he had on, then put the reward on for real */
    var c = window.Cosmetics ? Cosmetics.cos() : null;
    s.wearPrev[id] = c ? { coat: c.pirate.coat, hat: c.pirate.hat, hull: c.ship.livery } : {};
    s.wear = id; s.wearOwned[id] = 1;
    var g = GARMENT[id];
    if (g) {
      try { c.owned[g.item] = c.owned[g.item] || 1; } catch (e3) { }
      try { Cosmetics.equip(g.item); } catch (e4) { }
    }
    if (window.Extras) Extras.save();
    if (window.Game && Game.toast) Game.toast('WEARING: ' + R[id].name, 'gold');
    return true;
  }
  function worn() {
    var s = S();
    if (!s.wear || !R[s.wear]) return null;
    var out = {}; for (var k in R[s.wear]) out[k] = R[s.wear][k];
    out.__id = s.wear;
    return out;
  }
  function has(id) { return !!S().wearOwned[id]; }

  /* ------------------------------------------------------------ captain auras */
  function aura(ctx, x, y, t, kind) {
    x = Math.round(x); y = Math.round(y);
    if (kind === 'fire') {
      for (var i = 0; i < 11; i++) {
        var ph = ((t * 1.2 + i * 0.37) % 1);
        var fx = x + Math.round(Math.sin(t * 3 + i * 1.7) * 7 + (i - 3) * 2);
        var fy = y - 6 - Math.round(ph * 20);
        ctx.fillStyle = ph > 0.6 ? 'rgba(255,209,102,.75)' : ph > 0.3 ? 'rgba(240,138,28,.85)' : 'rgba(194,53,26,.9)';
        ctx.fillRect(fx, fy, 1, 2);
        if (i % 2 === 0 && ph > 0.4) ctx.fillRect(fx + 1, fy + 1, 1, 1);
      }
      ctx.fillStyle = 'rgba(255,150,40,.10)'; ctx.fillRect(x - 10, y - 22, 20, 24);
    } else if (kind === 'ink') {
      for (var k = 0; k < 9; k++) {
        var dp = ((t * 0.5 + k * 0.23) % 1);
        var ix = x - 8 + k * 4, iy = y - 26 + dp * 24;
        ctx.fillStyle = dp > 0.8 ? 'rgba(40,20,60,0)' : 'rgba(40,24,64,.85)';
        ctx.fillRect(ix, Math.round(iy), 1, 2);
        if (dp > 0.5) ctx.fillRect(ix, Math.round(iy) + 2, 1, 1);
      }
      ctx.fillStyle = 'rgba(60,30,90,.12)'; ctx.fillRect(x - 9, y - 26, 18, 26);
    } else if (kind === 'ghost') {
      for (var g = 0; g < 9; g++) {
        var a = t * 0.8 + g * 1.26;
        var gx = x + Math.round(Math.cos(a) * 9), gy = y - 14 + Math.round(Math.sin(a * 1.4) * 8);
        ctx.fillStyle = 'rgba(200,240,240,' + (0.35 + 0.3 * Math.sin(a * 2)).toFixed(2) + ')';
        ctx.fillRect(gx, gy, 2, 2);
        ctx.fillStyle = 'rgba(160,220,230,.18)'; ctx.fillRect(gx - 1, gy + 2, 4, 1);
      }
    } else if (kind === 'frost') {
      for (var f = 0; f < 10; f++) {
        var fph = ((t * 0.6 + f * 0.19) % 1);
        var fx2 = x - 8 + f * 3, fy2 = y - 4 - fph * 18;
        ctx.fillStyle = fph > 0.7 ? '#e8f7ff' : '#9fd8e6';
        ctx.fillRect(fx2, Math.round(fy2), 1, 1);
      }
      ctx.fillStyle = 'rgba(200,236,248,.30)'; ctx.fillRect(x + 4, y - 18, 3, 1); ctx.fillRect(x + 5, y - 17, 2, 1);
    } else if (kind === 'gold') {
      for (var q = 0; q < 10; q++) {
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
      for (var b = 0; b < 10; b++) {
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
    /* halo follows an oval body shape in 1px rows, so it never reads as a hard box */
    for (var row = 0; row < 30; row += 2) {
      var ry = y - 3 - row;
      var t2 = (row - 14) / 15;            /* -1 bottom .. 1 top */
      var wide = Math.round(13 * Math.sqrt(Math.max(0, 1 - t2 * t2)));
      if (wide <= 0) continue;
      ctx.fillStyle = 'rgba(' + col + ',0.24)';
      ctx.fillRect(x - wide, ry, wide * 2, 2);
      if (wide > 4) { ctx.fillStyle = 'rgba(' + col + ',0.11)'; ctx.fillRect(x - wide - 2, ry, 2, 2); ctx.fillRect(x + wide, ry, 2, 2); }
    }
    /* a bright 2px rim of motes, so the aura still reads when the captain is 20px tall */
    for (var m = 0; m < 16; m++) {
      var a2 = t * 1.1 + m * 0.63;
      var mx = x + Math.round(Math.cos(a2) * (8 + (m % 4)));
      var my = y - 16 + Math.round(Math.sin(a2 * 1.3) * 15);
      ctx.fillStyle = 'rgba(' + col + ',0.85)';
      ctx.fillRect(mx, my, 3, 3);
      if (m % 4 === 0) { ctx.fillStyle = 'rgba(' + col + ',0.45)'; ctx.fillRect(mx - 1, my + 2, 4, 2); }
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
    var g = w.__id ? GARMENT[w.__id] : null;
    if (G.sloop && w.sail && !(g && g.kind === 'hull')) {
      var bob = Math.round(Math.sin(t * 2.2) * 1);
      sails(ctx, Math.round(G.sloop.x), Math.round(G.sloop.y - 26 + bob), t, w.sail);
    }
  }

  try { register(); } catch (e) { }

  window.Rewards = {
    all: function () { return R; }, wear: wear, worn: worn, own: own, has: has,
    register: register, grant: grant, garment: garment,
    world: world, aura: aura, boost: boost, sails: sails, name: function (id) { return R[id] ? R[id].name : null; }
  };
})();
