/* Keg Lords — K-11 Hideout Restoration.
   Four structural stages, four crew-funded stalls and a decor / monument track. Every purchase
   draws a new prop on the island and in the face-on elevation, and the bonuses it promises are
   read by crew.js, battle.js and portraits.js. Flat rects, 4-tone ramps, 1px outline, no gradients. */
(function () {
  'use strict';
  var PROP = Art.PROP;
  var WD = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];
  var OK = ['#2a1a0e', '#6a3f1e', '#9a6434', '#c98a4c'];          /* heavy oak */
  var ST = ['#14141a', '#4a4a56', '#7a7a88', '#b0b0be'];
  var IR = ['#14161c', '#3a3f4a', '#6a7280', '#a8b0be'];
  var GD = ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'];
  var CV = ['#6a5530', '#a88a52', '#d8c48a', '#f0e2b0'];
  var RD = ['#3a0f10', '#7a1f22', '#b3302e', '#e0594a'];
  var TL = ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'];
  var GR = ['#10301c', '#1f6b3a', '#2f8f4e', '#7ad86a'];
  var BN = ['#3a3428', '#6e644e', '#a89a78', '#e0d6b4'];          /* bone */
  var GLOW = '#ffd36b';

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, col, x, y, w, h, ph) { g.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); }
  function line(g, col, x0, y0, x1, y1) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (var i = 0; i <= n; i++) P(g, col, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); }
  function outline(c) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) add.push(x, y);
    g.fillStyle = '#14100c'; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function reg(name, w, h, ax, ay, draw) {
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    draw(g, w, h); outline(c);
    PROP[name] = { c: c, w: w, h: h, ax: ax, ay: ay };
  }
  function planks(g, x, y, w, h, k) {
    R(g, k[2], x, y, w, h);
    for (var i = 0; i < w; i += 5) R(g, k[1], x + i, y, 1, h);
    for (var j = 4; j < h; j += 9) R(g, k[1], x, y + j, w, 1);
    R(g, k[3], x, y, w, 1); dith(g, k[1], x, y + h - 4, w, 3, 0); R(g, k[0], x, y + h - 1, w, 1);
  }
  function stones(g, x, y, w, h, k) {
    R(g, k[2], x, y, w, h);
    for (var j = 0; j < h; j += 6) {
      R(g, k[1], x, y + j, w, 1);
      for (var i = ((j / 6) & 1) * 5; i < w; i += 10) R(g, k[1], x + i, y + j, 1, 6);
      for (var m = ((j / 6) & 1) * 5 + 2; m < w; m += 10) R(g, k[3], x + m, y + j + 2, 3, 1);
    }
    dith(g, k[1], x, y + h - 5, w, 4, 1); R(g, k[0], x, y + h - 1, w, 1);
  }
  function lantern(g, x, y) { R(g, IR[1], x + 1, y, 2, 1); R(g, IR[1], x, y + 1, 4, 1); R(g, GLOW, x, y + 2, 4, 4); P(g, '#fff6c8', x + 1, y + 3); R(g, IR[1], x, y + 6, 4, 1); }
  function barrel(g, x, y, w, h) {
    R(g, WD[1], x, y, w, h); R(g, WD[2], x + 1, y, w - 2, h); R(g, WD[3], x + 2, y + 1, 1, h - 2);
    R(g, IR[2], x, y + 2, w, 2); R(g, IR[2], x, y + h - 4, w, 2); R(g, WD[0], x, y, w, 1); R(g, WD[0], x, y + h - 1, w, 1);
  }
  function skull(g, x, y, col) {
    col = col || '#f4f7ff';
    R(g, col, x, y, 6, 5); R(g, col, x + 1, y + 5, 4, 2);
    P(g, '#14100c', x + 1, y + 2); P(g, col === '#f4f7ff' ? '#14100c' : '#241006', x + 4, y + 2); P(g, '#14100c', x + 2, y + 6); P(g, '#14100c', x + 3, y + 6);
  }

  /* ================================================================ STRUCTURE ART */
  /* Stage 2: heavy oak pier on deep pilings */
  reg('rest_pier', 104, 40, 52, 40, function (g) {
    planks(g, 0, 6, 104, 12, OK); R(g, OK[3], 0, 6, 104, 1);
    for (var x = 6; x < 100; x += 22) {
      R(g, OK[0], x, 18, 6, 22); R(g, OK[1], x + 1, 18, 3, 22); R(g, OK[3], x + 1, 18, 1, 20);
      R(g, OK[0], x - 1, 38, 8, 2);
    }
    /* bollards and coiled rope */
    R(g, OK[0], 12, 0, 4, 7); R(g, OK[2], 12, 0, 4, 1);
    R(g, OK[0], 88, 0, 4, 7); R(g, OK[2], 88, 0, 4, 1);
    R(g, CV[1], 30, 2, 8, 4); R(g, CV[2], 31, 2, 6, 1);
    barrel(g, 66, -4, 10, 12);
  });

  /* Stage 2: rope-and-pulley cliff hoist */
  reg('rest_lift', 58, 72, 29, 72, function (g) {
    stones(g, 2, 56, 54, 16, ST);                       /* footing */
    R(g, OK[0], 8, 4, 6, 54); R(g, OK[2], 9, 4, 2, 54);  /* mast */
    R(g, OK[0], 8, 2, 44, 5); R(g, OK[3], 8, 2, 44, 1);  /* jib */
    R(g, OK[1], 6, 40, 10, 4);
    line(g, CV[1], 48, 7, 48, 34); line(g, CV[1], 8, 7, 22, 12);   /* rope over the pulley */
    R(g, IR[2], 46, 7, 5, 5); R(g, IR[3], 47, 8, 3, 3);            /* pulley */
    R(g, IR[2], 45, 20, 7, 2);                                     /* block */
    R(g, OK[1], 32, 22, 26, 18); R(g, OK[2], 33, 23, 24, 16); dith(g, OK[1], 33, 30, 24, 8, 1);   /* crate */
    for (var i = 0; i < 3; i++) R(g, OK[0], 33, 26 + i * 5, 24, 1);
    R(g, IR[1], 32, 27, 26, 2);
    barrel(g, 12, 46, 10, 12);
  });

  /* Stage 3: shipwright dry-dock carved into the rock arch */
  reg('rest_dock', 128, 84, 64, 84, function (g) {
    /* rock arch */
    stones(g, 0, 10, 22, 74, ST); stones(g, 106, 10, 22, 74, ST);
    for (var i = 0; i < 10; i++) R(g, ST[i & 1 ? 3 : 2], 2 + i * 13, 2, 13, 9); R(g, ST[0], 0, 8, 128, 2);
    /* timber workshop inside the arch */
    planks(g, 22, 26, 84, 40, WD);
    R(g, WD[0], 22, 26, 84, 2);
    for (var b = 0; b < 4; b++) R(g, WD[1], 22, 26 + b * 10, 84, 1);
    R(g, WD[3], 22, 26, 84, 1);
    /* open doors with warm light */
    R(g, WD[0], 44, 40, 40, 44); R(g, GLOW, 46, 42, 36, 42); dith(g, '#fff0b0', 46, 42, 36, 42, 1);
    R(g, WD[1], 46, 62, 36, 2);
    /* gantry crane over the dock */
    R(g, OK[0], 30, 6, 5, 30); R(g, OK[2], 31, 6, 2, 30);
    R(g, OK[0], 30, 6, 52, 5); R(g, OK[3], 30, 6, 52, 1);
    line(g, IR[2], 30, 8, 82, 30); line(g, IR[2], 66, 11, 66, 34);
    R(g, IR[1], 64, 34, 5, 4); R(g, OK[1], 58, 38, 18, 10); R(g, OK[2], 59, 39, 16, 8);   /* hanging hull section */
    R(g, OK[0], 24, 66, 80, 6); R(g, OK[3], 24, 66, 80, 1);                                /* slipway */
    for (var s = 0; s < 4; s++) R(g, OK[1], 28 + s * 20, 72, 8, 6);
  });

  /* Stage 4: crew banners on the summit tavern */
  reg('rest_banner', 22, 34, 11, 34, function (g) {
    R(g, IR[1], 10, 0, 2, 34); R(g, IR[3], 10, 0, 1, 32); R(g, IR[2], 9, 0, 4, 2);
    R(g, RD[2], 2, 3, 17, 24); R(g, RD[1], 2, 3, 5, 24); R(g, RD[3], 2, 3, 17, 1);
    for (var t = 0; t < 4; t++) R(g, RD[0], 2 + t * 4, 27, 4 - (t & 1), 3);
    R(g, GD[2], 8, 9, 5, 5); R(g, GD[3], 9, 10, 3, 3); P(g, RD[0], 10, 11);
  });

  /* ================================================================ STALLS */
  function stall(name, tint) {
    reg(name, 84, 56, 42, 56, function (g) {
      planks(g, 4, 34, 76, 22, WD); R(g, WD[0], 4, 34, 76, 1);
      /* awning on two posts */
      R(g, WD[1], 6, 8, 4, 30); R(g, WD[1], 74, 8, 4, 30);
      for (var i = 0; i < 8; i++) R(g, i & 1 ? tint[2] : tint[1], 2 + i * 10, 6, 10, 9);
      R(g, tint[0], 2, 14, 80, 2); R(g, tint[3], 2, 6, 80, 1);
      for (var t = 0; t < 8; t++) R(g, tint[0], 3 + t * 10, 16, 8, 1);
      /* counter goods */
      R(g, WD[2], 10, 28, 22, 6); R(g, WD[3], 10, 28, 22, 1);
      R(g, WD[2], 50, 28, 24, 6); R(g, WD[3], 50, 28, 24, 1);
      R(g, tint[2], 14, 24, 5, 5); R(g, tint[3], 15, 25, 3, 3);
      R(g, GD[2], 54, 24, 5, 5); R(g, GD[3], 54, 24, 5, 1);
      R(g, IR[2], 64, 22, 6, 7); R(g, IR[3], 66, 20, 2, 3);
      lantern(g, 36, 18);
    });
  }
  stall('rest_stall_ship', TL);
  stall('rest_stall_tailor', RD);
  stall('rest_stall_envoy', GR);

  /* Galley hearth extension: ration barrel and stove (kitchen art already exists) */
  reg('rest_galley', 54, 40, 27, 40, function (g) {
    stones(g, 2, 22, 32, 18, ST);
    R(g, '#14100c', 8, 26, 20, 12); R(g, '#241812', 9, 27, 18, 10);
    R(g, '#f08a3a', 11, 33, 14, 5); R(g, '#ffd36b', 14, 31, 8, 5);
    R(g, IR[1], 4, 24, 28, 2);
    barrel(g, 38, 22, 12, 18);
    R(g, CV[2], 38, 20, 12, 3); R(g, CV[1], 38, 22, 12, 1);
  });

  /* ================================================================ DECOR ART */
  /* Pet sanctuary: three carved plinths with stone pets, bowls, perch */
  reg('rest_pets', 96, 58, 48, 58, function (g) {
    var plinth = [16, 46, 74], statues = ['parrot', 'cat', 'dog'];
    for (var i = 0; i < 3; i++) {
      var x = plinth[i];
      stones(g, x, 36, 22, 20, ST);
      R(g, ST[3], x, 36, 22, 1);
      if (statues[i] === 'parrot') {
        R(g, ST[2], x + 9, 22, 4, 14); R(g, ST[3], x + 9, 22, 1, 14);
        R(g, ST[1], x + 6, 16, 10, 8); R(g, ST[3], x + 6, 16, 10, 1);
        R(g, ST[1], x + 2, 18, 6, 4); R(g, ST[3], x + 2, 18, 6, 1);
      } else if (statues[i] === 'cat') {
        R(g, ST[2], x + 5, 26, 12, 10); R(g, ST[3], x + 5, 26, 12, 1);
        R(g, ST[1], x + 7, 18, 8, 8); R(g, ST[1], x + 7, 15, 2, 4); R(g, ST[1], x + 13, 15, 2, 4);
        P(g, '#14100c', x + 9, 21); P(g, '#14100c', x + 12, 21);
      } else {
        R(g, ST[2], x + 4, 27, 14, 9); R(g, ST[3], x + 4, 27, 14, 1);
        R(g, ST[1], x + 13, 18, 8, 9); R(g, ST[1], x + 13, 22, 3, 3);
        P(g, '#14100c', x + 16, 21);
      }
      R(g, IR[2], x + 3, 47, 6, 3); R(g, GD[2], x + 3, 47, 6, 1);   /* brass nameplate */
      R(g, ST[0], x + 15, 44, 6, 4); R(g, '#8a6236', x + 16, 45, 4, 1);   /* food bowl */
    }
    /* perch beam across the statues */
    R(g, OK[0], 8, 8, 80, 4); R(g, OK[3], 8, 8, 80, 1);
    R(g, OK[1], 8, 12, 4, 6); R(g, OK[1], 84, 12, 4, 6);
    R(g, OK[2], 40, 12, 16, 3);
  });

  /* Gold piles, four sizes */
  function goldPile(size) {
    reg('rest_gold' + size, 72, 30, 36, 30, function (g) {
      var w = [34, 46, 58, 68][size], h = [10, 14, 18, 22][size], x0 = 36 - (w >> 1), y0 = 28 - h;
      for (var j = 0; j < h; j++) {
        var half = Math.round((w / 2) * (j + 1) / h);
        R(g, GD[1], 36 - half, y0 + j, half * 2, 1);
        R(g, GD[2], 36 - half + 1, y0 + j, half * 2 - 2, 1);
        if (j % 3 === 0) R(g, GD[3], 36 - half + 2, y0 + j, half * 2 - 4, 1);
        if (j % 4 === 1) dith(g, GD[3], 36 - half + 1, y0 + j, half * 2 - 2, 1, j);
        P(g, GD[0], 36 - half, y0 + j); P(g, GD[0], 36 + half - 1, y0 + j);
      }
      R(g, GD[0], 36 - (w >> 1), 29, w, 1);
      if (size >= 1) {   /* jeweled chalice */
        R(g, GD[2], x0 + 4, y0 + 2, 5, 2); R(g, GD[3], x0 + 4, y0 + 2, 5, 1);
        R(g, GD[1], x0 + 5, y0 + 4, 3, 3); P(g, RD[3], x0 + 6, y0 + 1);
      }
      if (size >= 2) {   /* ruby crown */
        R(g, GD[2], 36 + 8, y0 + 1, 12, 5); R(g, GD[3], 36 + 8, y0 + 1, 12, 1);
        for (var c = 0; c < 4; c++) P(g, RD[3], 36 + 9 + c * 3, y0); P(g, RD[2], 36 + 9 + c * 3, y0 + 2);
      }
      if (size >= 3) {   /* iron-bound chest */
        R(g, WD[1], x0 + 2, y0 + h - 12, 18, 12); R(g, WD[2], x0 + 2, y0 + h - 12, 18, 2);
        R(g, IR[2], x0 + 2, y0 + h - 8, 18, 2); R(g, IR[2], x0 + 8, y0 + h - 12, 2, 12);
        R(g, GD[2], x0 + 9, y0 + h - 6, 3, 3);
        R(g, GD[3], x0 + 2, y0 + h - 13, 18, 1);
      }
    });
  }
  goldPile(0); goldPile(1); goldPile(2); goldPile(3);

  /* Bone detailing: totems, skull sconces and a ribcage arch */
  reg('rest_bones', 104, 52, 52, 52, function (g) {
    /* ribcage arch */
    for (var i = 0; i < 7; i++) {
      var x = 10 + i * 12;
      line(g, BN[2], x, 44, x + 3, 20 - Math.abs(i - 3) * 4); line(g, BN[3], x, 44, x + 3, 20 - Math.abs(i - 3) * 4);
      R(g, BN[1], x - 1, 43, 3, 3);
    }
    R(g, BN[2], 8, 14, 76, 5); R(g, BN[3], 8, 14, 76, 1); dith(g, BN[1], 8, 17, 76, 2, 0);
    /* charred driftwood totem left */
    R(g, '#241a12', 0, 24, 7, 28); R(g, '#3a281a', 1, 24, 2, 28);
    skull(g, 1, 16, '#cfc4a4'); R(g, BN[0], 3, 20, 2, 4);
    /* skull sconces with candles */
    [30, 62, 94].forEach(function (x) {
      skull(g, x, 24, '#e8dfc0');
      R(g, GLOW, x + 1, 20, 2, 3); P(g, '#fff6c8', x + 1, 20);
      R(g, GLOW, x + 4, 21, 1, 2);
    });
  });

  /* Megalodon jaw archway */
  reg('rest_jaw', 96, 46, 48, 46, function (g) {
    /* upper arc */
    for (var i = 0; i < 38; i++) {
      var a = Math.PI + (i / 37) * Math.PI;
      var x = 48 + Math.cos(a) * 44, y = 44 + Math.sin(a) * 40;
      R(g, BN[2], x, y, 3, 3); R(g, BN[3], x, y, 3, 1);
    }
    /* serrated teeth */
    for (var t = 0; t < 12; t++) {
      var tx = 8 + t * 7, ty = 24 + Math.round(Math.sin(t / 11 * Math.PI) * 8);
      R(g, '#f4f0dc', tx, ty, 3, 7); P(g, '#f4f0dc', tx + 1, ty + 7); P(g, BN[1], tx + 1, ty + 2);
    }
    /* lower jaw with teeth */
    R(g, BN[2], 6, 38, 84, 4); R(g, BN[3], 6, 38, 84, 1);
    for (var u = 0; u < 11; u++) { R(g, '#f4f0dc', 10 + u * 7, 33, 2, 5); P(g, BN[1], 10 + u * 7, 36); }
    R(g, BN[1], 6, 42, 84, 2);
  });

  /* Kraken tentacle and beak in a brass-and-glass case */
  var PMc = '#7a46b0', PMc2 = '#4a2670';
  reg('rest_kraken', 46, 56, 23, 56, function (g) {
    stones(g, 4, 40, 38, 16, ST);
    R(g, IR[1], 6, 6, 34, 36); R(g, '#8ae0ea', 8, 8, 30, 32); dith(g, '#c8f4ff', 8, 8, 30, 32, 1);
    /* coiled tentacle */
    var pts = [[14, 32], [18, 26], [24, 24], [28, 30], [22, 34], [16, 32], [18, 22], [26, 18], [30, 22]];
    for (var i = 0; i < pts.length - 1; i++) {
      line(g, PMc, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      line(g, PMc2, pts[i][0], pts[i][1] + 1, pts[i + 1][0], pts[i + 1][1] + 1);
    }
    for (var s = 0; s < 7; s++) P(g, '#c8a8e8', 16 + s * 2, 24 + (s & 1) * 6);   /* suckers */
    /* beak */
    R(g, '#2a2030', 18, 34, 8, 5); P(g, '#e0d6b4', 19, 35); P(g, '#e0d6b4', 24, 35);
    R(g, GD[2], 6, 4, 34, 3); R(g, GD[3], 6, 4, 34, 1);
    R(g, GD[2], 4, 0, 6, 8); R(g, GD[3], 4, 0, 6, 1); R(g, GD[1], 36, 0, 6, 8);
  });
  /* ================================================================ DATA */
  var STAGES = [
    { n: 1, name: 'DRIFTWOOD BEACH CAMP', short: 'DRIFTWOOD CAMP', cost: 0, desc: 'TENTS, A FIREPIT, A PATCHED PIER.' },
    { n: 2, name: 'REINFORCED PIER & CLIFF LIFT', short: 'PIER + CLIFF LIFT', cost: 8000, desc: '+10% VOYAGE TURN-IN. STALLS UNLOCK.', tag: 'pier' },
    { n: 3, name: 'MID-CLIFF SHIPWRIGHT DRY-DOCK', short: 'SHIPWRIGHT DRY-DOCK', cost: 18000, desc: '+15% HULL ON EVERY HULL CLASS.', tag: 'drydock' },
    { n: 4, name: 'THE GRAND SUMMIT TAVERN', short: 'GRAND SUMMIT TAVERN', cost: 35000, desc: '+15% CREW HOARD PAYOUT. TAVERN OPENS.', tag: 'summit' }
  ];
  var SHOPS = [
    { id: 'ship', name: 'SHIPWRIGHT & ARMORY STALL', short: 'SHIPWRIGHT STALL', cost: 3500, art: 'rest_stall_ship', desc: 'HULLS, SAILS, CANNONS.', store: 'ship' },
    { id: 'tailor', name: 'OUTFITTER & TAILOR LOFT', short: 'OUTFITTER LOFT', cost: 3500, art: 'rest_stall_tailor', desc: 'COATS, HATS AND HARNESS.', store: 'cloth' },
    { id: 'galley', name: 'TAVERN GALLEY & HEARTH', short: 'TAVERN GALLEY', cost: 3000, art: 'rest_galley', desc: '+1 FREE RATION EACH DEPARTURE.' },
    { id: 'envoy', name: 'GUILD ENVOY DESK', short: 'GUILD ENVOY DESK', cost: 6000, art: 'rest_stall_envoy', desc: 'TURN IN CHESTS AND FISH HERE.' }
  ];
  var DECOR = [
    { id: 'pets', name: 'PET MONUMENTS & SANCTUARY', short: 'PET MONUMENTS', cost: 2500, art: 'rest_pets', desc: 'STONE PETS ON BRASS NAMEPLATES.' },
    { id: 'gold', name: 'GOLD HOARD VAULT', short: 'GOLD HOARD VAULT', cost: 2000, art: 'rest_gold0', desc: 'PILES GROW WITH THE CREW HOARD.' },
    { id: 'bones', name: 'BONE & SKULL DETAILING', short: 'BONE DETAILING', cost: 3000, art: 'rest_bones', desc: 'TOTEMS, SCONCES AND A RIB ARCH.' },
    { id: 'jaw', name: 'MEGALODON JAWBONE ARCH', short: 'MEG JAW ARCH', cost: 2500, art: 'rest_jaw', desc: 'NEEDS A MEGALODON SLAIN.', boss: 'megalodon' },
    { id: 'kraken', name: 'KRAKEN TROPHY CASE', short: 'KRAKEN CASE', cost: 2500, art: 'rest_kraken', desc: 'NEEDS A KRAKEN SLAIN.', boss: 'kraken' }
  ];

  /* K-11 state lives in the crew kit (Crew.S.kit), the same jsonb the shared world stores,
     so a building bought on one device is there on every device and after a reload. */
  function K() {
    var C = window.Crew && Crew.S;
    if (!C) return {};
    C.kit = C.kit || {};
    var E = (window.Extras && Extras.S) ? Extras.S() : null;
    var r = (E && E.restore) || null;
    if (r) {
      /* migrate the retired Extras restoration record into Crew.S.kit once, then remove it */
      var st = r.stage | 0;
      if (st >= 2) C.kit.r2 = true; if (st >= 3) C.kit.r3 = true; if (st >= 4) C.kit.r4 = true;
      for (var s in (r.shops || {})) if (r.shops[s]) C.kit['s_' + s] = true;
      for (var d in (r.decor || {})) if (r.decor[d]) C.kit['d_' + d] = true;
      C.hoardTier = C.kit.r4 ? 4 : C.kit.r3 ? 3 : C.kit.r2 ? 2 : 1;
      delete E.restore;
      if (window.Crew && Crew.save) { try { Crew.save(); } catch (e0) { } }
      if (window.Extras && Extras.save) { try { Extras.save(); } catch (e1) { } }
    }
    return C.kit;
  }
  function stage() { var k = K(); return k.r4 ? 4 : k.r3 ? 3 : k.r2 ? 2 : 1; }
  function shopOwned(id) { return !!K()['s_' + id]; }
  function decorOwned(id) { return !!K()['d_' + id]; }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function hoard() { return window.Crew && Crew.S ? (Crew.S.hoard | 0) : 0; }
  /* one payment path: Crew.buyRestore queues the spend into the shared world, the server checks
     the price and deducts the hoard, and the kit key comes back on the next world read. */
  function pay(key, cost) {
    var C = window.Crew && Crew.S;
    if (!C) return false;
    if (Crew.buyRestore) {
      var r = Crew.buyRestore(key, cost);
      if (r && r.ok) return true;
      toast((r && r.msg) || 'THE HOARD COULD NOT PAY', 'red');
      return false;
    }
    if ((C.hoard | 0) < cost) return false;
    C.hoard = (C.hoard | 0) - cost; K()[key] = true;
    if (Crew.save) Crew.save();
    return true;
  }
  function save() { if (window.Extras) Extras.save(); }
  function slain(boss) {
    if (!window.Extras) return false;
    var E = Extras.S();
    if (E.bestiary && E.bestiary[boss]) return true;
    if (E.slain && E.slain[boss]) return true;
    if (E.stats) { if (E.stats[boss] || E.stats['slain_' + boss] || E.stats['boss_' + boss]) return true; }
    return !!(E.monsters && E.monsters[boss]);
  }

  function buyStage() {
    var n = stage() + 1; if (n > 4) return false;
    var def = STAGES[n - 1];
    if (!pay('r' + n, def.cost)) return false;
    if (window.Crew && Crew.S) Crew.S.hoardTier = stage();
    toast('K-11 RESTORED: ' + def.name, 'gold');
    if (window.Chiptune) { try { Chiptune.sfx('chest'); } catch (e) { } }
    return true;
  }
  function buyShop(id) {
    var def = null; for (var i = 0; i < SHOPS.length; i++) if (SHOPS[i].id === id) def = SHOPS[i];
    if (!def || shopOwned(id)) return false;
    if (stage() < 2) { toast('RESTORE STAGE 2 FIRST', 'red'); return false; }
    if (!pay('s_' + id, def.cost)) return false;
    toast('BUILT ON K-11: ' + def.name, 'gold');
    if (id === 'galley' && window.Crew && Crew.S && Crew.S.voyage) Crew.S.voyage.supplies = (Crew.S.voyage.supplies | 0) + 1;
    return true;
  }
  function buyDecor(id) {
    var def = null; for (var i = 0; i < DECOR.length; i++) if (DECOR[i].id === id) def = DECOR[i];
    if (!def || decorOwned(id)) return false;
    if (def.boss && !slain(def.boss)) { toast('SLAY THE ' + def.boss.toUpperCase() + ' FIRST', 'red'); return false; }
    if (!pay('d_' + id, def.cost)) return false;
    toast('DISPLAYED: ' + def.name, 'gold');
    return true;
  }

  /* ---- bonuses other modules read ---- */
  function voyBonus() { return stage() >= 2 ? 0.10 : 0; }        /* voyage turn-in / haul */
  function hullBonus() { return stage() >= 3 ? 0.15 : 0; }      /* every hull class */
  function hoardBonus() { return stage() >= 4 ? 0.15 : 0; }     /* crew hoard payout */
  function goldLevel() {
    if (!decorOwned('gold')) return -1;
    var h = hoard();
    return h >= 30000 ? 3 : h >= 15000 ? 2 : h >= 5000 ? 1 : 0;
  }


  /* ================================================================ WORLD GLUE */
  var SPOTS = [
    { key: 'pier', art: 'rest_pier', dx: 10, dy: 120, stage: 2 },
    { key: 'lift', art: 'rest_lift', dx: -150, dy: 20, stage: 2 },
    { key: 'drydock', art: 'rest_dock', dx: 156, dy: 86, stage: 3 },
    { key: 'pets', art: 'rest_pets', dx: -84, dy: 148, decor: 'pets' },
    { key: 'bones', art: 'rest_bones', dx: 96, dy: 148, decor: 'bones' },
    { key: 'jaw', art: 'rest_jaw', dx: 30, dy: 166, decor: 'jaw' },
    { key: 'kraken', art: 'rest_kraken', dx: -46, dy: 170, decor: 'kraken' },
    { key: 'ship', art: 'rest_stall_ship', dx: -206, dy: 44, shop: 'ship' },
    { key: 'tailor', art: 'rest_stall_tailor', dx: 212, dy: 40, shop: 'tailor' },
    { key: 'galley', art: 'rest_galley', dx: -176, dy: -18, shop: 'galley' },
    { key: 'envoy', art: 'rest_stall_envoy', dx: 8, dy: 196, shop: 'envoy' }
  ];
  var cache = null;
  function lm() {
    var l = (window.World && World.landmarks) || [];
    for (var i = 0; i < l.length; i++) if (l[i].type === 'tavern' && l[i].island === 'seadog') return l[i];
    return null;
  }
  function spot(lm0) {
    if (cache && cache.lm === lm0) return cache.pos;
    var pos = {};
    var k = (lm0.scale || 2.5) / 2.5;
    SPOTS.forEach(function (s) {
      var w = World.findWalkable(lm0.x + s.dx * k, lm0.y + s.dy * k, 90);
      pos[s.key] = { x: w.x, y: w.y };
    });
    cache = { lm: lm0, pos: pos };
    return pos;
  }
  function visible(s) {
    if (s.stage) return stage() >= s.stage;
    if (s.shop) return shopOwned(s.shop);
    if (s.decor) return decorOwned(s.decor);
    return false;
  }
  /* called from hideout.js so every purchase shows on the island */
  function drawActors(list, x0, y0, x1, y1) {
    var L = lm(); if (!L || !World.props) return;
    /* a raster map draws its own stage-gated dressing: skip the legacy hafted gear */
    var P0 = spot(L);
    SPOTS.forEach(function (s) {
      if (!visible(s)) return;
      var a = PROP[s.art], q = P0[s.key];
      if (!a || !q || q.x < x0 - 260 || q.x > x1 + 260 || q.y < y0 - 200 || q.y > y1 + 200) return;
      list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, t) {
        var ps = 2.2;
        ctx.fillStyle = 'rgba(10,20,27,.26)';
        ctx.fillRect(Math.round(q.x - a.w * ps * 0.34), Math.round(q.y - 2), Math.round(a.w * ps * 0.68), 2);
        ctx.drawImage(a.c, Math.round(q.x - a.ax * ps), Math.round(q.y - a.ay * ps), Math.round(a.w * ps), Math.round(a.h * ps));
        if (s.key === 'lift' || s.key === 'drydock') {
          var f = Math.floor(t * 2) & 1;
          ctx.fillStyle = f ? '#ffd36b' : '#e0a93a';
          ctx.fillRect(Math.round(q.x - 2), Math.round(q.y - 44), 2, 2);
        }
        if (s.key === 'pier' && Math.floor(t * 3) % 2 === 0) {
          ctx.fillStyle = '#caf0f8'; ctx.fillRect(Math.round(q.x - 40), Math.round(q.y - 1), 5, 1);
        }
      } } });
    });
    /* gold piles around the tavern treasury, sized by the hoard */
    var gl = goldLevel();
    if (gl >= 0) {
      var g = PROP['rest_gold' + gl];
      [-64, 66].forEach(function (dx) {
        var q = World.findWalkable(L.x + dx, L.y + 58, 40);
        list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, t) {
          ctx.fillStyle = 'rgba(10,20,27,.26)'; ctx.fillRect(q.x - 24, q.y - 2, 48, 2);
          ctx.drawImage(g.c, Math.round(q.x - g.ax), Math.round(q.y - g.ay));
          if (Math.floor(t * 3 + dx) % 5 === 0) { ctx.fillStyle = '#fff6c8'; ctx.fillRect(q.x - 8, q.y - 18, 1, 1); }
        } } });
      });
    }
    /* crew banners fly on the summit tavern at stage 4 */
    if (stage() >= 4) {
      var b = PROP.rest_banner;
      [[-40, -96], [42, -96]].forEach(function (o) {
        var q = { x: L.x + o[0], y: L.y + o[1] };
        list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, t) {
          var f = Math.sin(t * 3 + o[0]) > 0 ? 0 : 1;
          ctx.drawImage(b.c, Math.round(q.x - b.ax + f), Math.round(q.y - b.ay));
        } } });
      });
    }
  }
  /* ================================================================ FACE-ON ELEVATION */
  /* A side-on view of the spire, drawn in the ledger: every stage adds a layer. */
  /* K-11 as the painted chart shows it, framed tighter at every stage: the cove and patched pier, the lifted pier,
     the mid-cliff dry-dock, then the whole Grand Summit Tavern. The unfinished stages sit under a cool, dim wash
     that lifts as the crew restores the island, so the pane always shows the real island art. */
  var K11 = { img: null, state: 0, baked: {} };
  var K11_CROP = { 1: [330, 1180, 780, 500], 2: [200, 760, 1000, 640], 3: [330, 380, 1000, 640], 4: [260, 240, 1300, 832] };
  var K11_WASH = { 1: 0.46, 2: 0.30, 3: 0.14, 4: 0 };
  function k11Load() {
    if (K11.state) return;
    K11.state = 1;
    var im = new Image();
    im.onload = function () { K11.img = im; K11.state = 2; K11.baked = {}; };
    im.onerror = function () { K11.state = 3; };
    im.src = 'maps/k11-sea-dog-tavern/ground.png';
  }
  function k11Pane(st, w, h) {
    var key = st + ':' + w + 'x' + h;
    if (K11.baked[key]) return K11.baked[key];
    if (!K11.img) return null;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.fillStyle = '#0b2e40'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#10394f'; for (var yy = 4; yy < h; yy += 8) g.fillRect(0, yy, w, 1);
    var r = K11_CROP[st] || K11_CROP[4];
    /* v254: nearest-neighbour bake keeps the K-11 elevation preview crisp GBA pixels (no smoothing) */
    g.imageSmoothingEnabled = false;
    g.drawImage(K11.img, r[0], r[1], r[2], r[3], 0, 0, w, h);
    var wash = K11_WASH[st] || 0;
    if (wash) { g.fillStyle = 'rgba(8,16,28,' + wash + ')'; g.fillRect(0, 0, w, h); }
    K11.baked[key] = c;
    return c;
  }
  function drawElevation(ctx, x, y, w, h, t) {
    var st = stage();
    k11Load();
    ctx.fillStyle = '#14100c'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    var pane = k11Pane(st, w, h);
    ctx.imageSmoothingEnabled = false;
    if (pane) ctx.drawImage(pane, x, y);
    else { ctx.fillStyle = '#0b2e40'; ctx.fillRect(x, y, w, h); Art.text(ctx, 'CHARTING K-11', x + w / 2, y + h / 2 - 3, { color: 'steel', align: 'center', shadow: 'dark' }); }
    /* stage 1-3: a driftwood camp fire still burning on the cove */
    if (pane && st <= 3) {
      var f = Math.floor(t * 8) % 3, fx = x + (st === 1 ? 92 : st === 2 ? 40 : 30), fy = y + (st === 1 ? 92 : st === 2 ? 118 : 120);
      ctx.fillStyle = '#14100c'; ctx.fillRect(fx - 1, fy + 1, 7, 3);
      ctx.fillStyle = '#c2351a'; ctx.fillRect(fx, fy - 1, 5, 3);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(fx + 1, fy - 2 - (f & 1), 3, 2);
    }
    /* stage 4: lit windows twinkle on the grand hall */
    if (pane && st >= 4 && Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = '#fff0b0'; ctx.fillRect(x + 82, y + 56, 2, 2); ctx.fillRect(x + 104, y + 62, 2, 2); }
    /* brass frame and a stage plate that always fits the pane */
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y + h, w + 2, 1); ctx.fillRect(x - 1, y - 1, 1, h + 2); ctx.fillRect(x + w, y - 1, 1, h + 2);
    var cap = 'STAGE ' + st + ': ' + STAGES[st - 1].short;
    var cw = Math.min(w - 8, Art.textWidth(cap) + 10);
    Art.panel(ctx, x + Math.round((w - cw) / 2), y + h - 15, cw, 13, 'dark');
    Art.text(ctx, cap.length * 6 > w - 18 ? cap.slice(0, Math.floor((w - 18) / 6)) : cap, x + w / 2, y + h - 12, { color: 'gold', align: 'center', shadow: 'dark' });
  }

  /* ================================================================ LEDGER SCREEN */

  /* trim a label to a pixel width so it can never run past its frame */
  function fitText(str, maxW) {
    str = String(str);
    while (str.length > 1 && Art.textWidth(str) > maxW) str = str.slice(0, -1);
    return str;
  }
  function card(ctx, hot, x, y, w, h, title, sub, right, col, fn) {
    Art.panel(ctx, x, y, w, h, 'dark');
    var rw = right ? Art.textWidth(right) + 10 : 0;
    title = fitText(title, w - 12 - rw);
    if (sub) sub = fitText(sub, w - 12);
    Art.text(ctx, title, x + 6, y + 3, { color: col || 'white', shadow: 'dark' });
    if (right) Art.text(ctx, right, x + w - 6, y + 3, { color: col === 'grey' ? 'grey' : col === 'green' ? 'green' : 'gold', align: 'right', shadow: 'dark' });
    if (sub) Art.text(ctx, sub, x + 6, y + h - 11, { color: 'grey', shadow: 'dark' });
    if (fn) hot.push({ x: x, y: y, w: w, h: h, fn: fn });
  }
  /* short state badges so the name never runs into the price */
  function kshort(n) { return n >= 1000 ? Math.round(n / 100) / 10 + 'K G' : n + ' G'; }
  function drawScreen(ctx, g) {
    var hot = [], h = hoard(), st = stage();
    ctx.fillStyle = 'rgba(6,10,16,.94)'; ctx.fillRect(0, 0, 480, 320);
    Art.panel(ctx, 8, 6, 464, 308, 'wood');
    Art.text(ctx, 'K-11 RESTORATION', 18, 12, { color: 'white', shadow: 'dark', scale: 1 });
    Art.text(ctx, 'CREW HOARD ' + h + ' G', 462, 12, { color: 'gold', align: 'right', shadow: 'dark' });
    Art.text(ctx, fitText('STAGE ' + st + ' OF 4  -  ' + STAGES[st - 1].name, 440), 18, 24, { color: 'teal', shadow: 'dark' });
    hot.push({ x: 340, y: 4, w: 122, h: 14, fn: function () { Game.g.state = 'tavern'; } });
    drawElevation(ctx, 18, 34, 200, 128, g && g.time || 0);
    /* stage ladder */
    for (var i = 0; i < STAGES.length; i++) {
      var s = STAGES[i], owned = st >= s.n, next = st === s.n - 1;
      card(ctx, hot, 226, 34 + i * 30, 236, 28, 'STAGE ' + s.n + '  ' + s.short, s.desc,
        owned ? 'DONE' : next ? kshort(s.cost) : 'LOCKED', owned ? 'green' : next ? 'gold' : 'grey',
        next ? function () { if (buyStage()) save(); } : null);
    }
    Art.text(ctx, 'HIDEOUT STALLS (STAGE 2+)', 18, 168, { color: 'teal', shadow: 'dark' });
    for (var j = 0; j < SHOPS.length; j++) {
      var p = SHOPS[j], po = shopOwned(p.id);
      card(ctx, hot, 18 + (j % 2) * 224, 178 + Math.floor(j / 2) * 28, 216, 26, p.short, p.desc,
        po ? (p.store ? 'OPEN' : 'BUILT') : st >= 2 ? kshort(p.cost) : 'STAGE 2', po ? 'green' : st >= 2 ? 'gold' : 'grey',
        po ? (p.store && window.Town ? function (key) { return function () { Town.open(key); }; }(p.store) : null)
          : function (id) { return function () { if (buyShop(id)) save(); }; }(p.id));
    }
    Art.text(ctx, 'DECOR & MONUMENTS', 18, 242, { color: 'teal', shadow: 'dark' });
    var dy = 250;
    for (var k = 0; k < DECOR.length; k++) {
      var d = DECOR[k];
      var x = 18 + (k % 3) * 150, y = dy + Math.floor(k / 3) * 25;
      var own = decorOwned(d.id);
      card(ctx, hot, x, y, 144, 23, d.short, own ? null : (d.boss ? 'BEAT THE ' + d.boss.toUpperCase().slice(0, 5) : null),
        own ? (d.id === 'gold' ? 'LV ' + (goldLevel() + 1) : 'OWNED') : kshort(d.cost),
        own ? 'green' : 'gold', own ? null : function (id) { return function () { if (buyDecor(id)) save(); }; }(d.id));
    }
    card(ctx, hot, 300, 300, 150, 13, 'CLOSE', null, null, 'gold', function () { Game.g.state = 'play'; });
    return hot;
  }


  /* Phone layout: three tabs (stages, stalls, decor), full-width rows, one CLOSE. */
  var RT = { tab: 0 };
  function drawScreenMobile(ctx, g) {
    var h = hoard(), st = stage(), P = Viewport.PAL;
    var sh = Screens.shell(ctx, 'K-11 RESTORATION', { tag: 'STAGE ' + st + '/4', tagCol: 'brass', info: 'CREW HOARD ' + h + ' G' });
    var port = sh.port, x = sh.x, w = sh.w, y = sh.y, hot = sh.hot;
    var TABS = ['STAGES', 'STALLS', 'DECOR'];
    var tabs = TABS.map(function (t, i) { return { label: t, on: RT.tab === i, hot: { fn: function () { RT.tab = i; } } }; });
    if (port) {
      var tw = Math.floor((w - 12) / 3);
      for (var ti = 0; ti < 3; ti++) {
        Screens.btn(ctx, TABS[ti], x + ti * (tw + 6), y, tw, 60, RT.tab === ti);
        hot.push({ x: x + ti * (tw + 6), y: y, w: tw, h: 60, fn: tabs[ti].hot.fn });
      }
      y += 68;
    } else {
      tabs.push({ label: 'TAVERN', hot: { fn: function () { Game.g.state = 'tavern'; } } });
      Screens.actions(ctx, sh, tabs, 0, { bh: 38, gap: 4 });
    }
    var rows = [];
    if (RT.tab === 0) {
      STAGES.forEach(function (s) {
        var owned = st >= s.n, next = st === s.n - 1;
        rows.push({ t: 'STAGE ' + s.n + ' ' + s.short, sub: s.desc, r: owned ? 'DONE' : next ? kshort(s.cost) : 'LOCKED', col: owned ? 'green' : next ? 'brass' : 'steel',
          fn: next ? function () { if (buyStage()) save(); } : null });
      });
    } else if (RT.tab === 1) {
      SHOPS.forEach(function (p) {
        var po = shopOwned(p.id);
        rows.push({ t: p.short, sub: p.desc, r: po ? (p.id === 'ship' ? 'OPEN' : 'BUILT') : st >= 2 ? kshort(p.cost) : 'STAGE 2', col: po ? 'green' : st >= 2 ? 'brass' : 'steel',
          fn: po ? (p.id === 'ship' && window.Town ? function () { Town.open('ship'); } : null) : function () { if (buyShop(p.id)) save(); } });
      });
    } else {
      DECOR.forEach(function (d) {
        var own = decorOwned(d.id);
        rows.push({ t: d.short, sub: own ? d.desc : (d.boss ? 'BEAT THE ' + d.boss.toUpperCase() : d.desc), r: own ? (d.id === 'gold' ? 'LV ' + (goldLevel() + 1) : 'OWNED') : kshort(d.cost), col: own ? 'green' : 'brass',
          fn: own ? null : function () { if (buyDecor(d.id)) save(); } });
      });
    }
    var rh = port ? 84 : 56, gap = port ? 6 : 4, bottom = sh.y + sh.h;
    for (var i = 0; i < rows.length; i++) {
      if (y + rh > bottom + 1) break;
      var r = rows[i];
      Art.panel(ctx, x, y, w, rh, 'hud');
      Art.text(ctx, Viewport.fitText(r.t, w - 28 - Art.textWidth(r.r, 2) - 12, 2), x + 14, y + (port ? 12 : 8), { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, r.r, x + w - 12, y + (port ? 12 : 8), { color: r.col, align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.fitText(r.sub || '', w - 28, 2), x + 14, y + (port ? 44 : 30), { color: 'steel', scale: 2, shadow: 'dark' });
      if (r.fn) hot.push({ x: x, y: y, w: w, h: rh, fn: r.fn });
      y += rh + gap;
    }
    if (port) {
      Screens.actions(ctx, sh, [{ label: 'TO THE TAVERN', hot: { fn: function () { Game.g.state = 'tavern'; } } }], Math.max(y, bottom - 60));
    }
    return hot;
  }
  function drawScreenAny(ctx, g) { return (window.Viewport && Viewport.mobile && window.Screens && Screens.shell) ? drawScreenMobile(ctx, g) : drawScreen(ctx, g); }

  /* ================================================================ WALKABLE GRAND TAVERN */
  var RM = { x: 240, y: 262, dir: 'up', frame: 0, t: 0 };
  var SOLID = [
    { x: 78, y: 108, w: 176, h: 74 },     /* the bar */
    { x: 300, y: 96, w: 120, h: 86 },     /* hearth */
    { x: 428, y: 116, w: 44, h: 66 },     /* trophy case */
    { x: 26, y: 96, w: 52, h: 86 },       /* boarded alcove */
    { x: 212, y: 214, w: 56, h: 34 }      /* long table */
  ];
  function solidAt(x, y) {
    for (var i = 0; i < SOLID.length; i++) {
      var s = SOLID[i];
      if (x > s.x - 6 && x < s.x + s.w + 6 && y > s.y + 8 && y < s.y + s.h + 8) return true;
    }
    return false;
  }
  function openRoom() { if (window.Game && Game.g) { Game.g.state = 'tavernroom'; RM.x = 240; RM.y = 268; } }
  function roomInteract(what) {
    if (what === 'bar') {
      if (window.Game && Game.save) Game.save();
      if (window.Crew && Crew.dep && !Crew.dep('grog')) {
        if (Crew.spendPersonal && Crew.spendPersonal(30)) {
          Crew.setDep('grog', true);
          if (Crew.logLine) Crew.logLine('K-11 LOGBOOK: A GROG TOAST AT THE BAR FOR 30G. THE NEXT TURN-IN PAYS 8% MORE.');
          toast('GROG TOAST -30G. NEXT TURN-IN PAYS +8%', 'gold');
        } else toast('A GROG TOAST COSTS 30G. THE KEEPER POURS A FREE REST INSTEAD.', 'grey');
      } else toast('THE GROG TOAST IS ALREADY WORKING FOR YOU. VOYAGE SAVED.', 'teal');
      return;
    }
    if (what === 'shanty') {
      if (!(window.Crew && Crew.S && Crew.S.kit && Crew.S.kit.stage)) { toast('BUILD THE GROG & SHANTY STAGE TO LEAD A SHANTY', 'grey'); return; }
      if (Crew.dep('shanty')) { toast('THE SHANTY IS STILL IN THE SAILS. SET OUT.', 'teal'); return; }
      Crew.setDep('shanty', true);
      if (Crew.logLine) Crew.logLine('K-11 LOGBOOK: THE CREW SANG A DEPARTURE SHANTY. THE NEXT VOYAGE RUNS 5% SHORTER.');
      toast('SHANTY SUNG. NEXT VOYAGE 5% SHORTER', 'gold'); return;
    }
    if (what === 'war') {
      var gg = window.Game && Game.g, mp = gg && gg.maps ? gg.maps.filter(function (m) { return !m.dug; }) : [];
      if (!mp.length && window.Game && Game.ensureLead) { Game.ensureLead('A WAR TABLE LEAD'); mp = gg.maps.filter(function (m) { return !m.dug; }); }
      var m0 = mp[0], nm = m0 ? (m0.islandName || m0.island || 'AN ISLE') : '';
      toast(m0 ? 'WAR TABLE: ' + mp.length + ' X PINNED. NEAREST: ' + String(nm).toUpperCase() + (m0.label ? ' ' + m0.label : '') : 'WAR TABLE: NO FRESH CHARTS YET', 'gold');
      if (window.Story && Story.openTales) {
        if (Story.talesUnlocked && Story.talesUnlocked()) Story.openTales();
        else toast('TALL TALES UNLOCK AFTER CHAPTER 4', 'teal');
      }
      return;
    }
    if (what === 'hearth') { toast('THE FIRE IS WARM AND THE JARS ARE FULL.', 'teal'); return; }
    if (what === 'jaw') { toast('A MEGALODON JAW. THE TEETH ARE STILL SHARP.', 'gold'); return; }
    if (what === 'kraken') { toast('COILED TENTACLE AND BEAK IN BRASS AND GLASS.', 'gold'); return; }
  }
  function roomStep(dt) {
    var held = window.Game && Game.held ? Game.held() : { left: false, right: false, up: false, down: false };
    var vx = (held.right ? 1 : 0) - (held.left ? 1 : 0), vy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (vx || vy) {
      RM.t += dt; RM.frame = Math.floor(RM.t * 7) % 4;
      RM.dir = vy < 0 ? 'up' : vy > 0 ? 'down' : vx > 0 ? 'right' : 'left';
      var nx = RM.x + vx * 84 * dt, ny = RM.y + vy * 84 * dt;
      if (!solidAt(nx, RM.y) && nx > 56 && nx < 428) RM.x = nx;
      if (!solidAt(RM.x, ny) && ny > 206 && ny < 292) RM.y = ny;
    } else RM.frame = 0;
  }
  /* QUARANTINED (v254): uncalled legacy flat-box room renderer, superseded by drawRoomNew().
     Kept only for history; nothing calls it and drawRoom() routes to drawRoomNew(). */
  function _quarantinedDrawRoomOld(ctx, g) {
    var hot = [], t = g && g.time || 0;
    roomStep(1 / 60);
    ctx.fillStyle = '#0d0a08'; ctx.fillRect(0, 0, 480, 320);
    /* back wall: timber panels and cross beams */
    ctx.fillStyle = '#3a2416'; ctx.fillRect(20, 30, 440, 126);
    for (var i = 0; i < 44; i++) {
      ctx.fillStyle = i & 1 ? '#452c1b' : '#3a2416'; ctx.fillRect(20 + i * 10, 30, 10, 126);
      ctx.fillStyle = '#241608'; ctx.fillRect(20 + i * 10, 30, 1, 126);
    }
    ctx.fillStyle = '#241608'; ctx.fillRect(20, 30, 440, 5); ctx.fillRect(20, 150, 440, 6);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(20, 31, 440, 1); ctx.fillRect(20, 151, 440, 1);
    if (decorOwned('bones')) {
      [46, 190, 400, 440].forEach(function (x) {
        skull(ctx, x, 52, '#e8dfc0');
        ctx.fillStyle = Math.floor(t * 6 + x) % 2 ? '#ffd36b' : '#f0a63a';
        ctx.fillRect(x + 2, 48, 2, 4);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(x + 6, 49, 1, 3);
      });
    }
    if (stage() >= 4) {
      [[120, '#c2351a'], [360, '#a8761a']].forEach(function (b) {
        ctx.fillStyle = '#14100c'; ctx.fillRect(b[0] - 1, 36, 20, 26);
        ctx.fillStyle = b[1]; ctx.fillRect(b[0], 37, 18, 22);
        ctx.fillStyle = '#f4ecd8'; ctx.fillRect(b[0] + 6, 42, 6, 6);
        for (var f = 0; f < 4; f++) { ctx.fillStyle = b[1]; ctx.fillRect(b[0] + f * 5, 59, 5 - (f & 1), 3); }
      });
    }
    /* hearth */
    ctx.fillStyle = '#4a4a56'; ctx.fillRect(300, 96, 120, 86);
    for (var s = 0; s < 6; s++) { ctx.fillStyle = '#5a5a66'; ctx.fillRect(302, 98 + s * 14, 116, 1); }
    ctx.fillStyle = '#14100c'; ctx.fillRect(318, 118, 84, 64);
    ctx.fillStyle = '#2a1206'; ctx.fillRect(320, 120, 80, 62);
    var fl = Math.floor(t * 8) % 3;
    ctx.fillStyle = '#3a1a08'; ctx.fillRect(328, 168, 66, 8);
    ctx.fillStyle = '#c2351a'; ctx.fillRect(330, 156, 60, 14);
    ctx.fillStyle = '#f08a1c'; ctx.fillRect(336, 146, 48, 14);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(344 + fl * 2, 136 + fl, 26, 14);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(352, 142, 8, 8);
    if (decorOwned('jaw')) {
      ctx.fillStyle = '#e8dfc0';
      for (var j = 0; j < 14; j++) ctx.fillRect(316 + j * 6, 104 + (j % 2) * 3, 3, 7);
      ctx.fillStyle = '#cfc4a4'; ctx.fillRect(312, 100, 96, 4);
    }
    /* the bar */
    ctx.fillStyle = '#2a1a0e'; ctx.fillRect(78, 108, 176, 74);
    ctx.fillStyle = '#7a5028'; ctx.fillRect(80, 110, 172, 70);
    for (var p = 0; p < 12; p++) { ctx.fillStyle = '#6a4224'; ctx.fillRect(80 + p * 14, 110, 1, 70); }
    ctx.fillStyle = '#b27a3c'; ctx.fillRect(74, 100, 184, 10);
    ctx.fillStyle = '#14100c'; ctx.fillRect(74, 108, 184, 2);
    ctx.fillStyle = '#e0a93a'; for (var m = 0; m < 5; m++) ctx.fillRect(92 + m * 30, 94, 6, 6);
    ctx.fillStyle = '#f4f7ff'; ctx.fillRect(92, 92, 6, 2); ctx.fillRect(122, 92, 6, 2);
    ctx.fillStyle = '#14100c'; ctx.fillRect(150, 78, 22, 26);
    ctx.fillStyle = '#a83a2a'; ctx.fillRect(152, 80, 18, 22);
    ctx.fillStyle = '#e8c09a'; ctx.fillRect(155, 70, 12, 12);
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(154, 68, 14, 4);
    ctx.fillStyle = '#14100c'; ctx.fillRect(157, 74, 2, 2); ctx.fillRect(163, 74, 2, 2);
    ctx.fillStyle = '#241608'; ctx.fillRect(140, 34, 44, 34);
    [['#7a1f22'], ['#1d6f8b'], ['#a8761a']].forEach(function (c, i2) {
      for (var b2 = 0; b2 < 7; b2++) { ctx.fillStyle = c[0]; ctx.fillRect(143 + b2 * 6, 40 + i2 * 10, 3, 6); }
    });
    /* boarded alcove where the museum wing would be */
    ctx.fillStyle = '#241811'; ctx.fillRect(26, 96, 52, 86);
    ctx.fillStyle = '#3a2416'; ctx.fillRect(28, 98, 48, 82);
    for (var q = 0; q < 5; q++) { ctx.fillStyle = '#4a2f1b'; ctx.fillRect(28, 104 + q * 16, 48, 12); ctx.fillStyle = '#241811'; ctx.fillRect(28, 116 + q * 16, 48, 1); }
    /* floor */
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(20, 156, 440, 150);
    for (var fy = 0; fy < 15; fy++) {
      ctx.fillStyle = fy & 1 ? '#63412a' : '#55351f';
      ctx.fillRect(20, 156 + fy * 10, 440, 9);
      ctx.fillStyle = '#3a2416'; ctx.fillRect(20, 165 + fy * 10, 440, 1);
    }
    ctx.fillStyle = '#2a1a0e'; ctx.fillRect(20, 156, 4, 150); ctx.fillRect(456, 156, 4, 150);
    /* long table */
    ctx.fillStyle = '#14100c'; ctx.fillRect(212, 214, 56, 34);
    ctx.fillStyle = '#7a5028'; ctx.fillRect(214, 216, 52, 30);
    ctx.fillStyle = '#b27a3c'; ctx.fillRect(210, 210, 60, 6);
    ctx.fillStyle = '#e0a93a'; ctx.fillRect(222, 204, 6, 6); ctx.fillRect(244, 204, 6, 6);
    /* the Cartographer's War Table once the crew has built it: a chart under brass pins, one pin per fresh X */
    var warOn = !!(window.Crew && Crew.S && Crew.S.kit && Crew.S.kit.range);
    if (warOn) {
      ctx.fillStyle = '#14100c'; ctx.fillRect(34, 244, 52, 26);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(36, 246, 48, 22);
      ctx.fillStyle = '#efe3c6'; ctx.fillRect(40, 248, 40, 14);
      var pins = Math.min(5, window.Game && Game.g && Game.g.maps ? Game.g.maps.filter(function (m) { return !m.dug; }).length : 0);
      for (var pn = 0; pn < pins; pn++) { ctx.fillStyle = '#b3302e'; ctx.fillRect(44 + pn * 7, 251 + (pn % 2) * 4, 3, 3); }
      ctx.fillStyle = '#d4a84f'; ctx.fillRect(40, 262, 40, 1);
    }
    /* the Master Emissary Voting Table, carried in from the envoy desk */
    if (window.EmissaryTable) EmissaryTable.roomDraw(ctx, t);
    /* dust in the hearth light, sparks off the fire */
    if (window.Life) Life.room(ctx, t);
    /* the captain */
    var frames = (window.Art && Art.pirate) ? (Art.pirate[RM.dir] || Art.pirate.down) : null;
    ctx.fillStyle = 'rgba(10,20,27,.30)'; ctx.fillRect(Math.round(RM.x - 6), Math.round(RM.y - 2), 13, 3);
    if (frames) ctx.drawImage(frames[RM.frame] || frames[0], 0, 0, 48, 64, Math.round(RM.x - 16), Math.round(RM.y - 39), 32, 40);
    /* gold piles and the trophy case stand on the floor, so they draw last */
    var gl = goldLevel();
    if (gl >= 0) {
      var gart = PROP['rest_gold' + gl];
      ctx.fillStyle = 'rgba(10,20,27,.35)'; ctx.fillRect(96, 236, 46, 2);
      ctx.drawImage(gart.c, 96 - gart.ax + 4, 238 - gart.ay);
    }
    if (decorOwned('kraken')) { var kk = PROP.rest_kraken; ctx.drawImage(kk.c, 408 - kk.ax, 274 - kk.ay); }
    function near(x, y, r) { return Math.hypot(x - RM.x, y - RM.y) < r; }
    var prompt = null;
    if (near(166, 196, 46)) prompt = { t: '[A] THE BAR', fn: function () { roomInteract('bar'); } };
    else if (near(360, 196, 52)) prompt = { t: '[A] THE HEARTH', fn: function () { roomInteract('hearth'); } };
    else if (near(240, 250, 44)) prompt = { t: '[A] LEAD A SHANTY', fn: function () { roomInteract('shanty'); } };
    else if (warOn && near(62, 262, 40)) prompt = { t: '[A] WAR TABLE', fn: function () { roomInteract('war'); } };
    else if (window.EmissaryTable) {
      var et = EmissaryTable.roomAct(near);
      if (et) prompt = { t: et.label, fn: et.fn };
    }
    RM.act = prompt && prompt.fn ? prompt.fn : null;
    if (prompt) {
      Art.panel(ctx, 140, 292, 200, 18, 'parch');
      Art.text(ctx, prompt.t, 240, 297, { color: 'ink', align: 'center' });
      if (prompt.fn) hot.push({ x: 0, y: 288, w: 480, h: 26, fn: prompt.fn });
    }
    Art.panel(ctx, 8, 4, 96, 16, 'dark');
    Art.text(ctx, '[B] LEAVE', 56, 8, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 8, y: 4, w: 96, h: 16, fn: function () { Game.g.state = 'play'; } });
    /* the captain's earned title, painted on a small brass plate over the bar */
    if (window.Cmd && Cmd.title) {
      var ti = Cmd.title();
      if (ti) {
        var tw = Math.min(300, Art.textWidth(ti) + 20);
        Art.panel(ctx, 240 - tw / 2, 6, tw, 15, 'dark');
        ctx.fillStyle = '#c9973f'; ctx.fillRect(240 - tw / 2 + 2, 19, tw - 4, 1);
        Art.text(ctx, ti.length > 44 ? ti.slice(0, 43) + '..' : ti, 240, 10, { color: 'gold', align: 'center', shadow: 'dark' });
      }
      /* carved nameboard for the ship, hung by the tavern door; click it to christen the vessel */
      if (window.ShipName) {
        ShipName.plaque(ctx, 372, 44, 96, ShipName.crest());
        hot.push({ x: 372, y: 44, w: 96, h: 22, act: 'shipname', fn: function () { ShipName.open(); } });
      }
    }
    return hot;
  }

  /* ================================================================ GRAND TAVERN ROOM ART (baked sprites) */
  var RA = null;
  var WALLP = ['#241608', '#3a2c1f', '#5a4630', '#7e6744'];
  var BEAMP = ['#1b110c', '#3b2414', '#5f3c20', '#8a5a30'];
  var SKINP = ['#6a3a20', '#b06a40', '#d99262', '#f0c090'];
  var SHIRTP = ['#8a8270', '#c9c0a8', '#e8dfc6', '#fff8e8'];
  var VESTP = ['#3a0f10', '#7a1f22', '#a82a2a', '#d4473c'];
  var APRONP = ['#5a4a32', '#8a7654', '#b8a278', '#e0d0a4'];
  function roomBake(key, w, h, fn, ol) {
    if (!RA) RA = {};
    if (RA[key]) return RA[key];
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h);
    if (ol !== false) outline(c);
    RA[key] = c; return c;
  }
  function toneBox(g, x, y, w, h, pal, ph) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var light = (1 - i / Math.max(1, w - 1)) * 0.56 + (1 - j / Math.max(1, h - 1)) * 0.44, c2;
      if (light > 0.72) c2 = pal[3]; else if (light > 0.44) c2 = pal[2]; else if (light > 0.20) c2 = pal[1]; else c2 = pal[0];
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.44) < 0.09) c2 = pal[2];
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.20) < 0.08) c2 = pal[1];
      P(g, c2, x + i, y + j);
    }
  }
  function toneEll(g, cx, cy, rx, ry, pal) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var j = -ry; j <= ry; j++) {
      var half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
      for (var i = -half; i <= half; i++) {
        var u = i / Math.max(1, half), v = j / Math.max(1, ry), sh = u * 0.42 + v * 0.58, c2;
        if (sh < -0.44) c2 = pal[3]; else if (sh < -0.06) c2 = pal[2]; else if (sh < 0.40) c2 = pal[1]; else c2 = pal[0];
        if (((i + j) & 1) && Math.abs(sh + 0.06) < 0.10) c2 = pal[2];
        if (((i + j) & 1) && Math.abs(sh - 0.40) < 0.10) c2 = pal[1];
        P(g, c2, cx + i, cy + j);
      }
    }
  }
  function softShadow(g, cx, y, rx, ry, col) {
    for (var j = 0; j < ry; j++) {
      var half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      if (j & 1) dith(g, col, cx - half, y + j, half * 2 + 1, 1, 0); else R(g, col, cx - half, y + j, half * 2 + 1, 1);
    }
  }
  /* layered timber back wall: daub upper panels, chair rail, oak wainscot, beams */
  function roomWall() {
    return roomBake('wall', 440, 126, function (g) {
      for (var y = 0; y < 44; y++) for (var x = 0; x < 440; x++) {
        var n = (x * 7 + y * 13) % 23, c2 = WALLP[2];
        if (n < 3) c2 = WALLP[1]; else if (n > 19) c2 = WALLP[3];
        if (((x + y) & 1) && y > 30) c2 = WALLP[1];
        if (n === 0) c2 = WALLP[1];
        P(g, c2, x, y);
      }
      dith(g, 'rgba(10,6,4,.45)', 0, 0, 440, 10, 0); dith(g, 'rgba(10,6,4,.25)', 0, 10, 440, 8, 1);
      for (var px = 0; px < 440; px += 11) {
        var pw = 11, tone = ((px / 11) * 7) % 3;
        toneBox(g, px, 48, pw - 1, 76, WD, (px / 11) | 0);
        R(g, WD[0], px + pw - 1, 48, 1, 76); R(g, WD[1], px, 47, pw - 1, 1);
        for (var gy = 14; gy < 72; gy += 19) { R(g, tone === 0 ? WD[1] : WD[2], px + 2 + (gy % 3), 48 + gy, 5, 1); R(g, WD[1], px + 5 + (gy % 4), 48 + gy + 4, 3, 1); }
        R(g, WD[3], px + 1, 50, 1, 10); P(g, '#c9a35f', px + 3, 54); P(g, '#c9a35f', px + 3, 116);
      }
      toneBox(g, 0, 42, 440, 7, BEAMP, 1); R(g, BEAMP[3], 0, 41, 440, 1); R(g, BEAMP[0], 0, 48, 440, 1);
      toneBox(g, 0, 0, 440, 6, BEAMP, 2); R(g, BEAMP[3], 0, 0, 440, 1); R(g, BEAMP[0], 0, 5, 440, 1);
      toneBox(g, 0, 118, 440, 8, BEAMP, 3); R(g, BEAMP[3], 0, 118, 440, 1); R(g, '#120b07', 0, 124, 440, 2);
      [0, 108, 216, 324, 428].forEach(function (bx) {
        toneBox(g, bx, 0, 13, 126, BEAMP, bx); R(g, BEAMP[0], bx, 0, 1, 126); R(g, BEAMP[0], bx + 12, 0, 1, 126); R(g, BEAMP[3], bx + 1, 0, 1, 126);
        P(g, '#c9a35f', bx + 4, 12); P(g, '#c9a35f', bx + 4, 60); P(g, '#c9a35f', bx + 4, 110);
        dith(g, BEAMP[0], bx + 8, 6, 4, 116, 0);
      });
      dith(g, 'rgba(8,5,3,.35)', 0, 6, 440, 12, 1); dith(g, 'rgba(8,5,3,.30)', 0, 50, 440, 10, 0);
    }, false);
  }
  /* perspective oak plank floor with dither, seams, nails and wear */
  function roomFloor() {
    return roomBake('floor', 440, 150, function (g) {
      var rows = [0, 8, 17, 27, 38, 50, 63, 77, 92, 108, 126, 150];
      for (var r = 0; r < rows.length - 1; r++) {
        var y0 = rows[r], rh = rows[r + 1] - y0, tone = r % 3;
        for (var x = -((r * 37) % 80); x < 440; x += 84) {
          var x0 = Math.max(0, x), x1 = Math.min(440, x + 83);
          toneBox(g, x0, y0, x1 - x0, rh - 1, WD, r + (x >> 4));
          if (x > 0 && x < 440) { R(g, WD[0], x, y0, 1, rh); R(g, WD[3], x + 1, y0 + 1, 1, 2); }
          for (var k = 0; k < 5; k++) { var kx = x + 8 + k * 17 + (tone * 5), ky = y0 + 2 + ((k * 3 + r) % Math.max(1, rh - 3)); R(g, (k + r) % 2 ? WD[1] : WD[2], kx, ky, 4 + (k % 3) * 2, 1); }
          P(g, '#c9a35f', x + 4, y0 + 3); P(g, '#c9a35f', x + 79, y0 + 3);
        }
        R(g, WD[0], 0, y0 + rh - 1, 440, 1); R(g, WD[3], 0, y0, 440, 1);
        dith(g, 'rgba(14,8,4,.28)', 0, y0 + rh - 3, 440, 2, r);
      }
      for (var s = 0; s < 26; s++) { var sx = 14 + (s * 67) % 410, sy = 16 + (s * 43) % 126; P(g, '#b89a68', sx, sy); P(g, '#b89a68', sx + 1, sy); P(g, WD[1], sx, sy + 1); }
      dith(g, 'rgba(10,6,3,.45)', 0, 0, 440, 14, 0); dith(g, 'rgba(10,6,3,.28)', 0, 14, 440, 12, 1);
      dith(g, 'rgba(10,6,3,.35)', 0, 128, 440, 22, 0); dith(g, 'rgba(10,6,3,.50)', 0, 138, 440, 12, 1);
      R(g, '#120b07', 0, 0, 4, 150); R(g, '#120b07', 436, 0, 4, 150); R(g, BEAMP[2], 4, 0, 1, 150);
    }, false);
  }
  /* dithered corner vignette + warm pool under the hearth */
  function roomGlow() {
    return roomBake('glow', 200, 96, function (g) {
      for (var y = 0; y < 96; y++) for (var x = 0; x < 200; x++) {
        var d = Math.hypot((x - 104) / 96, (y - 12) / 72);
        if (d < 1 && ((x + y) & 1) === 0) P(g, d < 0.45 ? 'rgba(255,209,107,.34)' : d < 0.75 ? 'rgba(255,160,70,.20)' : 'rgba(255,140,50,.10)', x, y);
      }
    }, false);
  }

  function roomHearth() {
    return roomBake('hearth', 132, 100, function (g) {
      /* hearth slab + contact shadow */
      softShadow(g, 66, 92, 58, 8, 'rgba(10,6,3,.45)');
      toneBox(g, 16, 90, 100, 7, ST, 2); R(g, ST[3], 16, 90, 100, 1); R(g, ST[0], 16, 96, 100, 1);
      /* stacked stone surround with mortar and dither */
      for (var row = 0; row < 6; row++) {
        var sy = 14 + row * 13;
        for (var sx = (row & 1) ? -6 : 0; sx < 132; sx += 22) {
          var x0 = Math.max(2, sx + 2), x1 = Math.min(130, sx + 21);
          if (x1 <= x0) continue;
          toneBox(g, x0, sy, x1 - x0, 11, ST, row * 3 + (sx >> 3));
          R(g, ST[3], x0, sy, x1 - x0, 1); P(g, ST[0], x0, sy); P(g, ST[0], x1 - 1, sy + 10);
          if (((sx * 7 + row * 11) % 17) === 0) { P(g, ST[1], x0 + 5, sy + 4); P(g, ST[1], x0 + 6, sy + 5); }
        }
        R(g, '#14141a', 2, sy + 11, 128, 2);
      }
      dith(g, 'rgba(10,6,4,.35)', 2, 14, 128, 10, 0);
      /* firebox arch */
      for (var j = 0; j < 58; j++) {
        var yy = 36 + j, inset = j < 10 ? 10 - j : 0;
        R(g, '#14100c', 26 - inset, yy, 12 + inset, 1); R(g, '#14100c', 100, yy, 12 + inset, 1);
        for (var i = 0; i < 88; i++) {
          var bx = 38 + i + (j < 10 ? 0 : 0), bcol = ((i + j) & 7) === 0 ? '#1c0d06' : ((yy % 6) === 0 ? '#120805' : (i > 60 ? '#1e0d06' : '#341508'));
          P(g, bcol, bx, yy);
        }
      }
      for (var a = 0; a < 30; a++) { var an = Math.PI + a / 29 * Math.PI; P(g, ST[3], 70 + Math.cos(an) * 40, 40 + Math.sin(an) * 8); P(g, ST[2], 70 + Math.cos(an) * 42, 42 + Math.sin(an) * 8); }
      dith(g, 'rgba(8,5,4,.55)', 34, 34, 76, 18, 0); dith(g, 'rgba(8,5,4,.35)', 40, 30, 64, 8, 1);
      /* logs at the back of the firebox */
      toneBox(g, 44, 78, 54, 7, WD, 1); R(g, WD[3], 44, 78, 54, 1); R(g, WD[0], 44, 84, 54, 1);
      toneBox(g, 52, 72, 44, 7, WD, 3); R(g, WD[3], 52, 72, 44, 1); R(g, WD[0], 52, 78, 44, 1);
      R(g, '#c2351a', 56, 74, 4, 2); R(g, '#ffba08', 62, 76, 3, 2); R(g, '#e85d04', 86, 73, 4, 2);
      P(g, '#14100c', 48, 75); P(g, '#14100c', 92, 80);
      /* mantel shelf and brackets */
      toneBox(g, 0, 3, 132, 10, BEAMP, 2); R(g, BEAMP[3], 0, 3, 132, 1); R(g, '#120b07', 0, 12, 132, 2);
      [8, 112].forEach(function (bx) { toneBox(g, bx, 13, 10, 8, BEAMP, bx); R(g, BEAMP[0], bx, 19, 10, 2); });
      /* brass candlesticks on the mantel */
      [18, 104].forEach(function (cx) {
        R(g, '#14100c', cx, 0, 12, 4); R(g, GD[2], cx + 1, 1, 10, 2); R(g, GD[3], cx + 1, 1, 6, 1);
        R(g, GD[1], cx + 4, -2 + 2, 4, 3); R(g, '#f4ecd8', cx + 4, 0, 4, 4); P(g, '#fffbe0', cx + 5, 0);
      });
    });
  }
  function fireFrame(f) {
    if (!RA) RA = {};
    var key = 'fire' + f;
    if (RA[key]) return RA[key];
    var c = cv(64, 58), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var cols = ['#7a1408', '#c2351a', '#e85d04', '#f9a03f', '#ffd166', '#fff3b0'];
    var tongues = [[13, 26, 8], [23, 38, 10], [33, 46, 11], [43, 34, 9], [52, 24, 7]];
    for (var k = 0; k < tongues.length; k++) {
      var tx = tongues[k][0], hh = tongues[k][1] + Math.round(Math.sin((f + k) * 1.7) * 5) + (f === 2 && k === 2 ? 4 : 0), hw = tongues[k][2];
      var sway = Math.sin(f * 1.5 + k * 1.3) * 2.2;
      for (var j = 0; j < hh; j++) {
        var v = j / (hh - 1), w = Math.max(1, Math.round(hw * (1 - Math.pow(v, 1.4)) * (0.55 + 0.45 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2))));
        var off = sway * Math.pow(v, 1.6) + (k % 2 ? 1 : -1) * Math.sin(f * 2.1 + k) * v * 2;
        for (var i = -w; i <= w; i++) {
          var u2 = Math.abs(i) / Math.max(1, w), depth = (1 - u2 * 0.8) * (1 - v * 0.45), col;
          if (depth > 0.72) col = cols[5]; else if (depth > 0.58) col = cols[4]; else if (depth > 0.44) col = cols[3]; else if (depth > 0.3) col = cols[2]; else col = cols[1];
          if (depth < 0.16 || (u2 > 0.82 && ((i + j + f) & 1))) col = cols[0];
          if (v > 0.78 && ((i + j + f) & 1)) col = cols[k % 2 ? 0 : 1];
          P(g, col, tx + i + Math.round(off), 56 - j);
        }
      }
    }
    for (var s = 0; s < 6; s++) { var spx = 6 + ((s * 13 + f * 7) % 50), spy = 6 + ((s * 9 + f * 5) % 18); P(g, cols[4], spx, spy); P(g, cols[5], spx + 1, spy - 1); }
    RA[key] = c; return c;
  }
  function jawSconce() {
    return roomBake('jaw', 96, 24, function (g) {
      var bn = ['#3a3428', '#6e644e', '#a89a78', '#e0d6b4'];
      for (var j = 0; j < 6; j++) { var w = 92 - Math.abs(j - 2) * 6; toneBox(g, 48 - w / 2, 2 + j, w, 5, bn, j); }
      for (var t = 0; t < 12; t++) {
        var tx = 8 + t * 7, hh = 7 + (t % 3) * 2;
        R(g, '#14100c', tx - 1, 9, 5, hh + 2); R(g, '#f4f0dc', tx, 10, 3, hh); R(g, bonep(t), tx + 1, 10, 1, hh - 1); P(g, '#fffbe0', tx, 10);
      }
      R(g, bn[2], 4, 18, 88, 4); R(g, bn[3], 4, 18, 88, 1); R(g, bn[0], 4, 22, 88, 2);
    });
  }
  function bonep(t) { return t % 2 ? '#d8cfb0' : '#c2b696'; }
  function wallShelf() {
    return roomBake('shelf', 60, 38, function (g) {
      softShadow(g, 30, 33, 26, 4, 'rgba(8,5,3,.40)');
      toneBox(g, 2, 26, 56, 6, BEAMP, 4); R(g, BEAMP[3], 2, 26, 56, 1); R(g, '#120b07', 2, 31, 56, 2);
      toneBox(g, 6, 31, 5, 6, BEAMP, 1); toneBox(g, 49, 31, 5, 6, BEAMP, 2);
      /* bottles, jug and tankard on the shelf */
      [8, 20, 32].forEach(function (bx, i) {
        var pl = i === 0 ? ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'] : i === 1 ? ['#3a1a08', '#7a3a08', '#c2701a', '#ffe0a0'] : ['#10301c', '#1f6b3a', '#2f8f4e', '#7ad86a'];
        toneBox(g, bx, 11 + i, 8, 15 - i, pl, i); R(g, '#14100c', bx + 2, 8 + i, 4, 3); R(g, pl[3], bx + 1, 12 + i, 1, 7); P(g, '#fffbe0', bx + 1, 13 + i);
      });
      toneBox(g, 43, 14, 12, 12, WD, 1); R(g, WD[3], 43, 14, 12, 1); R(g, '#14100c', 45, 11, 8, 3); R(g, '#f4ecd8', 46, 12, 6, 2);
      R(g, '#14100c', 54, 17, 3, 6); R(g, GD[1], 55, 18, 1, 4);
    });
  }

  function tankard(g, x, y, w, h, froth) {
    toneBox(g, x, y, w, h, IR, 1); R(g, '#14100c', x - 1, y - 1, w + 2, 2); R(g, GD[1], x, y, w, 2); R(g, GD[2], x + 1, y, w - 2, 1);
    R(g, '#14100c', x + w, y + 2, 3, Math.max(2, h - 4)); R(g, IR[2], x + w, y + 3, 1, Math.max(1, h - 6));
    if (froth) { R(g, '#14100c', x, y - 3, w, 4); R(g, '#fffbe0', x + 1, y - 2, w - 2, 2); R(g, '#f4ecd8', x + 2, y, w - 3, 1); }
  }
  function kegMini(g, x, y, w, h) {
    for (var j = 0; j < h; j++) {
      var half = Math.round((w / 2) * (0.82 + 0.18 * Math.sin((j + 0.5) / h * Math.PI)));
      for (var i = -half; i <= half; i++) {
        var u = (i + half) / Math.max(1, half * 2), light = (1 - u) * 0.6 + (1 - j / h) * 0.4, c2;
        c2 = light > 0.7 ? WD[3] : light > 0.42 ? WD[2] : light > 0.2 ? WD[1] : WD[0];
        P(g, c2, x + w / 2 + i, y + j);
      }
    }
    [0.22, 0.76].forEach(function (v) { R(g, '#14100c', x - 1, y + Math.round(h * v), w + 2, 3); R(g, IR[2], x + 1, y + Math.round(h * v) + 1, w - 2, 1); P(g, IR[3], x + 2, y + Math.round(h * v) + 1); });
    R(g, '#14100c', x + 1, y - 2, w - 2, 3); R(g, WD[1], x + 2, y - 1, w - 4, 2); R(g, WD[3], x + 3, y - 1, w - 6, 1);
  }
  function roomBar() {
    return roomBake('bar', 190, 104, function (g) {
      softShadow(g, 95, 90, 90, 13, 'rgba(10,6,3,.45)');
      /* front panelling */
      toneBox(g, 6, 28, 178, 58, WD, 1);
      for (var p = 0; p < 5; p++) {
        var px = 12 + p * 34;
        toneBox(g, px, 34, 30, 34, WD, p + 2); dith(g, WD[1], px + 2, 46, 26, 20, p);
        R(g, WD[0], px, 34, 30, 1); R(g, WD[0], px, 34, 1, 34); R(g, WD[3], px + 1, 35, 28, 1); R(g, WD[3], px + 1, 35, 1, 32);
        R(g, WD[0], px, 67, 30, 1); R(g, WD[0], px + 29, 34, 1, 34); R(g, WD[1], px + 3, 37, 24, 1);
        P(g, '#c9a35f', px + 3, 37); P(g, '#c9a35f', px + 26, 64);
        for (var gy = 0; gy < 3; gy++) R(g, WD[1], px + 5 + gy * 6, 52 + (gy % 2) * 6, 5, 1);
      }
      /* brass foot rail with brackets */
      R(g, '#14100c', 6, 71, 178, 5); R(g, GD[1], 7, 72, 176, 3); R(g, GD[3], 7, 72, 176, 1); dith(g, GD[0], 8, 74, 174, 1, 0);
      for (var b = 0; b < 6; b++) { var bx = 12 + b * 33; R(g, '#14100c', bx, 70, 5, 9); R(g, GD[2], bx + 1, 71, 3, 7); P(g, GD[3], bx + 1, 71); }
      /* plinth and base shadow */
      toneBox(g, 6, 80, 178, 7, BEAMP, 3); R(g, '#120b07', 6, 86, 178, 2); dith(g, 'rgba(10,6,3,.40)', 8, 86, 174, 5, 1);
      /* counter top slab */
      toneBox(g, 0, 16, 190, 13, BEAMP, 2); R(g, BEAMP[3], 0, 16, 190, 2); R(g, BEAMP[0], 0, 27, 190, 2); R(g, '#120b07', 2, 28, 186, 2);
      P(g, '#fff0c0', 6, 17); P(g, '#fff0c0', 182, 17);
      for (var e = 0; e < 3; e++) { P(g, BEAMP[0], e * 2, 16 + e); P(g, BEAMP[0], 189 - e * 2, 16 + e); }
      /* items on the bar: keg, tankards, bottle, candle */
      kegMini(g, 8, 2, 22, 15);
      tankard(g, 40, 6, 9, 11, true); tankard(g, 60, 7, 8, 10, false); tankard(g, 138, 6, 9, 11, true);
      var bot = ['#3a1a08', '#7a3a08', '#c2701a', '#ffe0a0'];
      toneBox(g, 92, 4, 8, 13, bot, 1); R(g, '#14100c', 94, 1, 4, 4); R(g, bot[3], 93, 5, 1, 8); P(g, '#fffbe0', 93, 6);
      R(g, '#14100c', 112, 8, 10, 9); R(g, '#f4ecd8', 113, 8, 8, 7); R(g, '#fffbe0', 114, 4, 2, 4); P(g, '#ffd166', 114, 2); P(g, '#fff3b0', 114, 1);
      tankard(g, 156, 6, 9, 11, false); tankard(g, 172, 7, 8, 10, true);
    });
  }
  function roomKeeper(f) {
    return roomBake('keeper' + f, 36, 56, function (g) {
      /* torso: shirt, waistcoat, apron bib */
      toneBox(g, 6, 28, 24, 28, SHIRTP, 1); toneBox(g, 8, 30, 20, 26, VESTP, 2); R(g, VESTP[3], 9, 30, 2, 24);
      toneBox(g, 14, 34, 8, 22, APRONP, 3); R(g, APRONP[3], 15, 34, 1, 20); P(g, GD[3], 16, 42); P(g, GD[3], 19, 42);
      for (var b = 0; b < 3; b++) P(g, GD[2], 12, 36 + b * 6);
      /* neck + head */
      R(g, SKINP[0], 15, 24, 7, 6); toneEll(g, 18, 16, 10, 11, SKINP);
      dith(g, SKINP[0], 10, 20, 16, 6, 0); P(g, SKINP[3], 12, 8); P(g, SKINP[3], 13, 7);
      /* side hair */
      R(g, '#8a8270', 7, 12, 3, 8); R(g, '#c9c0a8', 8, 12, 1, 6); R(g, '#8a8270', 26, 12, 3, 8); R(g, '#c9c0a8', 26, 12, 1, 5);
      /* ears, brows, eyes, nose, moustache */
      R(g, SKINP[1], 7, 15, 2, 4); R(g, SKINP[1], 27, 15, 2, 4);
      R(g, '#5a3a24', 11, 12, 5, 2); R(g, '#5a3a24', 20, 12, 5, 2);
      R(g, '#fdf6e3', 12, 14, 4, 3); R(g, '#fdf6e3', 20, 14, 4, 3); R(g, '#14100c', 14, 15, 2, 2); R(g, '#14100c', 21, 15, 2, 2);
      R(g, SKINP[2], 17, 15, 3, 4); R(g, SKINP[3], 17, 15, 2, 2); P(g, SKINP[0], 18, 19);
      R(g, '#14100c', 10, 21, 16, 5); R(g, '#c9c0a8', 10, 20, 16, 4); R(g, '#e8dfc6', 11, 20, 13, 1); R(g, '#8a8270', 11, 23, 5, 2); R(g, '#8a8270', 20, 23, 5, 2);
      R(g, '#14100c', 15, 26, 6, 1); P(g, '#f4ecd8', 16, 27);
      /* arms + hands per frame */
      if (f === 0) {
        toneBox(g, 2, 34, 8, 16, SHIRTP, 0); toneBox(g, 26, 34, 8, 16, SHIRTP, 2);
        toneEll(g, 7, 48, 5, 4, SKINP); toneEll(g, 29, 48, 5, 4, SKINP);
        tankard(g, 12, 44, 11, 12, true); R(g, '#f4ecd8', 14, 43, 8, 3); R(g, '#fffbe0', 15, 43, 5, 1);
        P(g, '#fffbe0', 22, 47); P(g, '#e8dfc6', 23, 49);
      } else {
        toneBox(g, 2, 32, 8, 14, SHIRTP, 0); toneBox(g, 26, 36, 8, 18, SHIRTP, 2);
        toneEll(g, 6, 32, 5, 4, SKINP); toneEll(g, 30, 52, 5, 4, SKINP);
        tankard(g, 10, 20, 11, 12, true); R(g, '#f4ecd8', 12, 19, 8, 3); R(g, '#fffbe0', 13, 19, 5, 1);
      }
      /* apron hem */
      R(g, APRONP[1], 12, 52, 12, 4); R(g, APRONP[0], 12, 55, 12, 1);
    });
  }
  function roomPatron(f, coat, coat2, coatLight) {
    var cp = ['#1a0f08', coat2, coat, coatLight || mixHex(coat, '#fff0d0', 0.3)], tr = ['#14100c', '#4a2f1b', '#7a5028', '#b27a3c'];
    return roomBake('patron' + f + coat, 34, 48, function (g) {
      /* boots + trousers */
      toneBox(g, 8, 38, 7, 7, tr, 1); toneBox(g, 19, 38, 7, 7, tr, 2); R(g, '#14100c', 8, 44, 7, 2); R(g, '#14100c', 19, 44, 7, 2);
      toneBox(g, 9, 28, 6, 11, cp, 1); toneBox(g, 19, 28, 6, 11, cp, 2);
      /* coat + belt */
      toneBox(g, 5, 14, 24, 18, cp, 3); R(g, cp[3], 6, 14, 2, 16); dith(g, cp[0], 8, 24, 20, 7, 0);
      R(g, '#14100c', 5, 25, 24, 3); R(g, GD[1], 15, 25, 5, 3); R(g, GD[2], 16, 25, 3, 1);
      R(g, SHIRTP[2], 15, 14, 4, 8); P(g, GD[2], 16, 18);
      /* arms + tankard */
      toneBox(g, 1, 17, 6, 13, cp, 0); toneBox(g, 27, 17, 6, 13, cp, 2);
      toneEll(g, 4, 31, 4, 3, SKINP); toneEll(g, 30, 31, 4, 3, SKINP);
      var my = f === 0 ? 28 : 20;
      tankard(g, 25, my, 8, 10, true); toneEll(g, 28, my + 10, 4, 3, SKINP);
      /* head + hat */
      R(g, SKINP[0], 13, 12, 8, 4); toneEll(g, 17, 7, 8, 8, SKINP); dith(g, SKINP[0], 10, 10, 14, 5, 0);
      R(g, '#fdf6e3', 13, 6, 3, 2); R(g, '#fdf6e3', 19, 6, 3, 2); R(g, '#14100c', 14, 7, 1, 1); R(g, '#14100c', 20, 7, 1, 1);
      R(g, '#14100c', 15, 11, 5, 1); P(g, SKINP[2], 17, 9);
      R(g, '#14100c', 7, 1, 21, 4); R(g, cp[2], 8, 2, 18, 2); R(g, cp[3], 9, 2, 8, 1); R(g, '#14100c', 9, 4, 16, 2); R(g, VESTP[2], 10, 4, 14, 2);
      P(g, VESTP[3], 12, 4);
    });
  }

  function roomBanner(col, key) {
    var cl = [mixHex(col, '#120b07', 0.58), mixHex(col, '#120b07', 0.28), col, mixHex(col, '#fff0d0', 0.32)];
    return roomBake('banner_' + key, 26, 40, function (g) {
      /* iron rod with brass finials */
      R(g, '#14100c', 0, 3, 26, 4); R(g, IR[2], 1, 4, 24, 2); R(g, IR[3], 2, 4, 20, 1); R(g, GD[1], 0, 2, 4, 6); R(g, GD[3], 1, 3, 1, 2); R(g, GD[1], 22, 2, 4, 6); R(g, GD[3], 23, 3, 1, 2);
      /* cloth with vertical folds */
      for (var j = 0; j < 28; j++) for (var i = 0; i < 20; i++) {
        var u = i / 19, fold = Math.sin(u * Math.PI * 3 + j * 0.05) * 0.5 + 0.5, side = 1 - Math.abs(u - 0.4) * 1.1;
        var light = fold * 0.46 + side * 0.54 - j / 28 * 0.2, c2;
        if (light > 0.68) c2 = cl[3]; else if (light > 0.42) c2 = cl[2]; else if (light > 0.2) c2 = cl[1]; else c2 = cl[0];
        if (((i + j) & 1) && Math.abs(light - 0.42) < 0.07) c2 = cl[3];
        P(g, c2, 3 + i, 7 + j);
      }
      R(g, '#14100c', 3, 7, 20, 1); R(g, GD[1], 3, 32, 20, 2); R(g, GD[2], 4, 32, 18, 1);
      for (var t = 0; t < 3; t++) { var nw = 20 - t * 6; toneBox(g, 3 + (20 - nw) / 2, 35 + t * 2, nw, 2, cl, t); }
      /* brass sea-dog crest: bone skull over crossed bones */
      R(g, '#14100c', 8, 13, 10, 9); toneEll(g, 13, 16, 4, 4, BN); R(g, BN[2], 10, 19, 7, 4); R(g, BN[3], 10, 19, 7, 1);
      R(g, '#14100c', 10, 15, 2, 2); R(g, '#14100c', 14, 15, 2, 2); P(g, '#14100c', 12, 18); P(g, '#14100c', 11, 22); P(g, '#14100c', 13, 22); P(g, '#14100c', 15, 22);
      R(g, GD[2], 5, 24, 7, 2); R(g, GD[2], 14, 24, 7, 2); P(g, GD[3], 6, 24); P(g, GD[3], 15, 24);
    });
  }
  function roomSconce() {
    return roomBake('sconce', 18, 24, function (g) {
      /* iron bracket */
      R(g, '#14100c', 7, 14, 4, 9); R(g, IR[2], 8, 15, 2, 7); R(g, IR[3], 8, 15, 1, 4); R(g, '#14100c', 4, 21, 10, 3); R(g, IR[1], 5, 22, 8, 1);
      /* skull with bone ramp */
      toneEll(g, 9, 8, 6, 6, BN); R(g, BN[2], 6, 11, 7, 4); R(g, BN[3], 7, 11, 5, 1); R(g, BN[0], 8, 14, 3, 1);
      R(g, '#14100c', 6, 7, 3, 3); R(g, '#14100c', 11, 7, 3, 3); P(g, '#14100c', 9, 10); P(g, '#14100c', 8, 12); P(g, '#14100c', 10, 12);
      /* candle stub + drips + flame */
      R(g, '#14100c', 13, 1, 4, 6); R(g, '#f4ecd8', 14, 1, 2, 6); R(g, '#fffbe0', 14, 1, 1, 4); R(g, '#e8dfc6', 14, 6, 3, 2);
      P(g, '#ffd166', 15, -1 + 1); P(g, '#fff3b0', 15, 0); P(g, '#ff9e1b', 14, 1); P(g, '#ff9e1b', 16, 1);
    });
  }
  function roomAlcove() {
    return roomBake('alcove', 62, 94, function (g) {
      /* timber door frame */
      toneBox(g, 0, 0, 62, 8, BEAMP, 1); R(g, BEAMP[3], 0, 0, 62, 1); R(g, BEAMP[0], 0, 7, 62, 1);
      toneBox(g, 0, 8, 7, 86, BEAMP, 2); toneBox(g, 55, 8, 7, 86, BEAMP, 3);
      /* dark opening behind the boards */
      R(g, '#120b07', 7, 8, 48, 86); dith(g, '#241811', 8, 10, 46, 40, 0); dith(g, '#1a120e', 8, 50, 46, 40, 1);
      /* six nailed boards across the doorway, each slightly skewed */
      var off = [10, 20, 12, 22, 8, 16], skew = [2, -2, 1, -1, 2, -2], bh = 12;
      for (var i = 0; i < 6; i++) {
        var x0 = 9 + off[i], y0 = 10 + i * 13, bw = 46;
        for (var j = 0; j < bh; j++) {
          var sh = Math.round(skew[i] * (j / (bh - 1)));
          toneBox(g, x0 + sh, y0 + j, bw, 1, WD, i);
          if (j === 0) { R(g, WD[0], x0 + sh - 1, y0, bw + 2, 1); R(g, WD[3], x0 + sh, y0 + 1, bw, 1); }
          if (j === bh - 1) R(g, WD[0], x0 + sh, y0 + j, bw, 1);
          P(g, WD[0], x0 + sh, y0 + j); P(g, WD[0], x0 + sh + bw - 1, y0 + j);
        }
        var n0 = x0 + 3, n1 = x0 + bw - 6;
        P(g, '#8a8270', n0, y0 + 5); P(g, '#8a8270', n1, y0 + 6); P(g, '#d8d0b8', n0, y0 + 4); P(g, '#d8d0b8', n1, y0 + 5);
        R(g, WD[0], n0, y0 + 6, 1, 2); R(g, WD[0], n1, y0 + 7, 1, 2);
        if (i === 1 || i === 4) { R(g, WD[1], x0 + 12, y0 + 4, 12, 1); R(g, WD[3], x0 + 14, y0 + 5, 8, 1); R(g, WD[1], x0 + 28, y0 + 8, 9, 1); }
      }
      dith(g, 'rgba(10,6,3,.35)', 7, 8, 48, 10, 0);
      /* threshold shadow */
      dith(g, 'rgba(10,6,3,.45)', 7, 88, 48, 6, 0);
    });
  }
  function roomLongTable() {
    return roomBake('table', 76, 54, function (g) {
      softShadow(g, 38, 40, 36, 12, 'rgba(10,6,3,.48)');
      /* legs and benches */
      toneBox(g, 12, 30, 6, 18, BEAMP, 1); toneBox(g, 58, 30, 6, 18, BEAMP, 2);
      toneBox(g, 2, 36, 20, 5, WD, 3); toneBox(g, 54, 36, 20, 5, WD, 4); R(g, WD[3], 2, 36, 20, 1); R(g, WD[3], 54, 36, 20, 1); R(g, '#120b07', 2, 40, 20, 1); R(g, '#120b07', 54, 40, 20, 1);
      /* table top in perspective */
      for (var j = 0; j < 14; j++) {
        var half = Math.round(28 + j * 1.1), x0 = 38 - half;
        var row = j < 4 ? BEAMP[3] : j < 7 ? BEAMP[2] : j < 11 ? BEAMP[2] : BEAMP[1];
        R(g, '#14100c', x0 - 1, 16 + j, half * 2 + 2, 1); R(g, row, x0, 16 + j, half * 2, 1);
      }
      R(g, BEAMP[0], 10, 30, 56, 3); R(g, BEAMP[1], 12, 30, 52, 1); dith(g, BEAMP[0], 12, 33, 52, 3, 0);
      for (var p = 0; p < 5; p++) R(g, BEAMP[0], 12 + p * 12, 17, 1, 13);
      /* tankards, candle and loaf */
      tankard(g, 20, 12, 8, 9, true); tankard(g, 34, 13, 8, 9, false); tankard(g, 50, 12, 8, 9, true);
      toneBox(g, 42, 20, 10, 5, ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'], 1); R(g, '#ffe08a', 43, 20, 7, 1); P(g, '#fffbe0', 44, 20);
      R(g, '#14100c', 62, 8, 6, 10); R(g, '#f4ecd8', 63, 8, 4, 7); P(g, '#ffd166', 64, 5); P(g, '#fff3b0', 64, 4); P(g, '#ffd166', 64, 3);
      P(g, '#fffbe0', 64, 6);
    });
  }
  function roomWarTable() {
    return roomBake('war', 64, 42, function (g) {
      softShadow(g, 32, 31, 30, 9, 'rgba(10,6,3,.45)');
      toneBox(g, 6, 14, 5, 22, BEAMP, 1); toneBox(g, 53, 14, 5, 22, BEAMP, 2);
      toneBox(g, 2, 10, 60, 7, BEAMP, 3); R(g, BEAMP[3], 2, 10, 60, 1); R(g, BEAMP[0], 2, 16, 60, 2);
      /* chart parchment with dither, compass rose, red X pins */
      toneBox(g, 6, 4, 52, 9, CV, 1); R(g, '#f0e2b0', 7, 4, 50, 1); R(g, '#a88a52', 6, 12, 52, 1);
      for (var c = 0; c < 5; c++) { P(g, '#8a7448', 12 + c * 9, 7 + (c & 1)); P(g, '#8a7448', 13 + c * 9, 8 + (c & 1)); }
      P(g, '#b3302e', 16, 6); P(g, '#b3302e', 17, 7); P(g, '#b3302e', 16, 8); P(g, '#b3302e', 15, 7); P(g, '#e0594a', 15, 6);
      P(g, '#b3302e', 38, 8); P(g, '#b3302e', 39, 9); P(g, '#b3302e', 38, 10); P(g, '#b3302e', 37, 9); P(g, '#e0594a', 37, 8);
      P(g, '#b3302e', 46, 5); P(g, '#b3302e', 47, 6); P(g, '#b3302e', 46, 7); P(g, '#b3302e', 45, 6);
      R(g, '#14100c', 22, 12, 12, 5); R(g, '#d4a84f', 23, 13, 10, 3); R(g, '#fff3b0', 24, 13, 6, 1); R(g, '#8a5a2b', 13, 13, 8, 4); R(g, '#c9a35f', 14, 13, 6, 1);
      toneBox(g, 50, 13, 8, 5, ['#3a0f10', '#7a1f22', '#b3302e', '#e0594a'], 2); R(g, '#fffbe0', 52, 14, 4, 1);
    });
  }
  function roomTrophy() {
    return roomBake('trophy', 54, 80, function (g) {
      softShadow(g, 27, 72, 24, 8, 'rgba(10,6,3,.45)');
      /* cabinet body */
      toneBox(g, 3, 4, 48, 70, BEAMP, 1); R(g, BEAMP[3], 3, 4, 48, 2); R(g, '#120b07', 3, 72, 48, 3);
      /* glass front with shelf and reflections */
      R(g, '#14100c', 8, 10, 38, 54); R(g, '#16222c', 9, 11, 36, 52);
      for (var j = 0; j < 52; j += 2) for (var i = 0; i < 36; i += 2) if (((i + j) & 2) === 0) P(g, '#243a48', 9 + i, 11 + j);
      dith(g, '#0c141c', 9, 26, 36, 10, 0);
      R(g, '#7a5028', 10, 40, 34, 3); R(g, '#b27a3c', 10, 40, 34, 1); R(g, '#7a5028', 10, 60, 34, 3); R(g, '#b27a3c', 10, 60, 34, 1);
      /* golden goblet */
      R(g, '#14100c', 18, 24, 12, 16); R(g, GD[2], 19, 25, 10, 8); R(g, GD[3], 20, 26, 6, 3); R(g, GD[1], 22, 33, 4, 5); R(g, GD[2], 19, 38, 10, 2); P(g, '#fffbe0', 21, 27);
      /* kraken tooth / pearl */
      toneEll(g, 38, 35, 5, 5, CV); P(g, '#fffbe0', 36, 33); P(g, '#e0d0a4', 40, 37);
      /* bottom shelf: ship model and coins */
      R(g, '#14100c', 14, 51, 22, 9); R(g, '#7a5028', 15, 54, 20, 5); R(g, '#b27a3c', 15, 54, 20, 1); R(g, '#f4ecd8', 24, 44, 2, 12); R(g, '#f4ecd8', 18, 47, 14, 8); R(g, '#e8dfc6', 20, 49, 8, 2); R(g, '#14100c', 20, 53, 8, 1);
      for (var c = 0; c < 4; c++) { R(g, GD[1], 38 + c * 2, 56 - c, 4, 4); R(g, GD[2], 39 + c * 2, 56 - c, 3, 3); P(g, GD[3], 39 + c * 2, 56 - c); }
      /* glass diagonal highlights */
      for (var s = 0; s < 12; s++) { P(g, '#caf0f8', 14 + s, 16 + s); P(g, '#e8ffff', 26 + s, 13 + (s >> 1)); P(g, '#9fd8e6', 30 + s, 22 + (s >> 1)); }
      R(g, GD[2], 8, 10, 38, 1); R(g, GD[3], 8, 10, 20, 1); R(g, GD[1], 25, 4, 4, 6); R(g, GD[2], 26, 5, 2, 3);
      R(g, '#14100c', 46, 30, 3, 8); R(g, GD[2], 47, 31, 1, 6);
    });
  }
  function mixHex(a, b, t) {
    function h(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
    var A0 = h(a), B0 = h(b);
    function q(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }
    return '#' + q(A0[0] + (B0[0] - A0[0]) * t) + q(A0[1] + (B0[1] - A0[1]) * t) + q(A0[2] + (B0[2] - A0[2]) * t);
  }

  function roomVig() {
    return roomBake('vig', 480, 320, function (g) {
      for (var y = 0; y < 320; y++) for (var x = 0; x < 480; x++) {
        if (((x + y) & 1) !== 0) continue;
        var dx = Math.max(0, 46 - Math.min(x - 14, 466 - x)), dy = Math.max(0, 40 - Math.min(y - 24, 298 - y));
        var d = Math.max(dx, dy) / 46 + Math.min(dx, dy) / 92;
        if (d > 1.25) P(g, 'rgba(8,5,3,.55)', x, y); else if (d > 0.85) P(g, 'rgba(8,5,3,.32)', x, y); else if (d > 0.5) P(g, 'rgba(8,5,3,.16)', x, y);
      }
    }, false);
  }
  function drawRoomNew(ctx, g) {
    var hot = [], t = g && g.time || 0;
    roomStep(1 / 60);
    ctx.fillStyle = '#0d0a08'; ctx.fillRect(0, 0, 480, 320);
    /* layered timber shell */
    ctx.drawImage(roomWall(), 20, 30);
    ctx.drawImage(roomFloor(), 20, 156);
    /* wall dressing: shelves, banners, bone sconces */
    ctx.drawImage(wallShelf(), 192, 54);
    ctx.drawImage(roomBanner('#7a1f22', 'red'), 112, 30);
    ctx.drawImage(roomBanner('#1d6f8b', 'teal'), 352, 30);
    if (decorOwned('bones')) [40, 186, 396, 440].forEach(function (x) { ctx.drawImage(roomSconce(), x, 44); });
    /* stone hearth with animated 4-frame fire and glowing embers */
    var hx = 294, hy = 84;
    ctx.drawImage(roomHearth(), hx, hy);
    var ff = Math.floor(t * 10) % 4;
    ctx.drawImage(fireFrame(ff), hx + 34, hy + 34 + (ff === 1 ? 1 : 0));
    for (var e = 0; e < 10; e++) {
      var ph = (t * (0.5 + (e % 3) * 0.17) + e * 0.37) % 1;
      var ex = hx + 42 + ((e * 13) % 48) + Math.round(Math.sin(t * 3 + e) * 4), ey = hy + 72 - Math.round(ph * 60);
      if (ph < 0.88) { P(ctx, ph < 0.4 ? '#fff3b0' : ph < 0.7 ? '#ffd166' : '#e85d04', ex, ey); if (e % 3 === 0) P(ctx, '#ff9e1b', ex, ey + 1); }
    }
    if (decorOwned('jaw')) ctx.drawImage(jawSconce(), hx + 16, hy + 14);
    /* flickering warm pool on the floor and hearth stones */
    ctx.globalAlpha = 0.5 + 0.16 * Math.sin(t * 6.5);
    ctx.drawImage(roomGlow(), 262, 150);
    ctx.globalAlpha = 1;
    /* keeper behind the bar counter */
    /* NPCs are drawn at the captain's scale (40 px from boots to hat) so the whole room reads at one height */
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(roomKeeper(Math.floor(t * 0.7) % 2), 150, 56, 27, 42);
    ctx.drawImage(roomBar(), 71, 82);
    /* boarded alcove, long table, cartographer's war table */
    ctx.drawImage(roomAlcove(), 20, 90);
    ctx.drawImage(roomLongTable(), 202, 204);
    var warOn = !!(window.Crew && Crew.S && Crew.S.kit && Crew.S.kit.range);
    if (warOn) ctx.drawImage(roomWarTable(), 28, 240);
    /* patrons with grounded contact shadows */
    var pf = Math.floor(t * 0.9) % 2;
    softShadow(ctx, 314, 231, 13, 5, 'rgba(10,6,3,.45)');
    ctx.drawImage(roomPatron(pf, '#1d6f8b', '#0e2e36', '#4fb0c8'), 300, 192, 28, 40);
    softShadow(ctx, 152, 251, 13, 5, 'rgba(10,6,3,.45)');
    ctx.drawImage(roomPatron(1 - pf, '#7a1f22', '#3a0f10', '#c0453c'), 138, 212, 28, 40);
    /* Master Emissary Voting Table */
    if (window.EmissaryTable) EmissaryTable.roomDraw(ctx, t);
    /* dust in the hearth light */
    if (window.Life) Life.room(ctx, t);
    /* captain with dithered contact shadow */
    var frames = (window.Art && Art.pirate) ? (Art.pirate[RM.dir] || Art.pirate.down) : null;
    softShadow(ctx, Math.round(RM.x), Math.round(RM.y) - 3, 12, 5, 'rgba(10,6,3,.45)');
    if (frames) ctx.drawImage(frames[RM.frame] || frames[0], 0, 0, 48, 64, Math.round(RM.x - 16), Math.round(RM.y - 39), 32, 40);
    /* gold piles, trophy case and kraken stand on the floor */
    var gl = goldLevel();
    if (gl >= 0) {
      var gart = PROP['rest_gold' + gl];
      softShadow(ctx, 118, 240, 26, 6, 'rgba(8,5,3,.42)');
      ctx.drawImage(gart.c, 96 - gart.ax + 4, 238 - gart.ay);
    }
    ctx.drawImage(roomTrophy(), 421, 106);
    if (decorOwned('kraken')) { var kk = PROP.rest_kraken; softShadow(ctx, 431, 276, 18, 5, 'rgba(8,5,3,.42)'); ctx.drawImage(kk.c, 408 - kk.ax, 274 - kk.ay); }
    ctx.drawImage(roomVig(), 0, 0);
    function near(x, y, r) { return Math.hypot(x - RM.x, y - RM.y) < r; }
    var prompt = null;
    if (near(166, 196, 46)) prompt = { t: '[A] THE BAR', fn: function () { roomInteract('bar'); } };
    else if (near(360, 196, 52)) prompt = { t: '[A] THE HEARTH', fn: function () { roomInteract('hearth'); } };
    else if (near(240, 250, 44)) prompt = { t: '[A] LEAD A SHANTY', fn: function () { roomInteract('shanty'); } };
    else if (warOn && near(62, 262, 40)) prompt = { t: '[A] WAR TABLE', fn: function () { roomInteract('war'); } };
    else if (window.EmissaryTable) {
      var et = EmissaryTable.roomAct(near);
      if (et) prompt = { t: et.label, fn: et.fn };
    }
    /* v254: jaw/kraken trophies become reachable [A] prompts only when the crew owns them */
    if (!prompt && decorOwned('kraken') && near(410, 278, 22)) prompt = { t: '[A] KRAKEN CASE', fn: function () { roomInteract('kraken'); } };
    if (!prompt && decorOwned('jaw') && near(148, 250, 26)) prompt = { t: '[A] MEG JAW ARCH', fn: function () { roomInteract('jaw'); } };
    if (prompt) {
      Art.panel(ctx, 140, 292, 200, 18, 'parch');
      Art.text(ctx, prompt.t, 240, 297, { color: 'ink', align: 'center' });
      if (prompt.fn) hot.push({ x: 0, y: 288, w: 480, h: 26, fn: prompt.fn });
    }
    Art.panel(ctx, 8, 4, 96, 16, 'dark');
    Art.text(ctx, '[B] LEAVE', 56, 8, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 8, y: 4, w: 96, h: 16, fn: function () { Game.g.state = 'play'; } });
    if (window.Cmd && Cmd.title) {
      var ti = Cmd.title();
      if (ti) {
        var tw = Math.min(300, Art.textWidth(ti) + 20);
        Art.panel(ctx, 240 - tw / 2, 6, tw, 15, 'dark');
        ctx.fillStyle = '#c9973f'; ctx.fillRect(240 - tw / 2 + 2, 19, tw - 4, 1);
        Art.text(ctx, ti.length > 44 ? ti.slice(0, 43) + '..' : ti, 240, 10, { color: 'gold', align: 'center', shadow: 'dark' });
      }
      if (window.ShipName) {
        ShipName.plaque(ctx, 372, 44, 96, ShipName.crest());
        hot.push({ x: 372, y: 44, w: 96, h: 22, act: 'shipname', fn: function () { ShipName.open(); } });
      }
    }
    return hot;
  }
  function drawRoom(ctx, g) { return drawRoomNew(ctx, g); }

  window.Restoration = {
    drawScreen: drawScreenAny, drawRoom: drawRoom,
    openRoom: openRoom,
    openScreen: function () { if (window.Game && Game.g) { Game.g.state = 'restore'; } },
    STAGES: STAGES, SHOPS: SHOPS, DECOR: DECOR,
    kit: K, stage: stage, shopOwned: shopOwned, decorOwned: decorOwned,
    buyStage: buyStage, buyShop: buyShop, buyDecor: buyDecor,
    voyBonus: voyBonus, hullBonus: hullBonus, hoardBonus: hoardBonus, goldLevel: goldLevel,
    goldCost: 2000, hoard: hoard, slain: slain,
    drawActors: drawActors, drawElevation: drawElevation,
    toast: toast, interact: roomInteract, roomA: function () { if (RM.act) RM.act(); }
  };
})();
