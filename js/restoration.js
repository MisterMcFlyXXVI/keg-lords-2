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
  /* Museum wing: columns and a lit doorway */
  reg('rest_museum', 118, 78, 59, 78, function (g) {
    stones(g, 2, 10, 114, 66, ST);
    R(g, ST[0], 0, 4, 118, 8); for (var c = 0; c < 6; c++) R(g, ST[2], 4 + c * 19, 0, 15, 6);
    R(g, ST[0], 0, 8, 118, 2);
    for (var i = 0; i < 4; i++) {
      var x = 10 + i * 28;
      R(g, ST[3], x, 14, 8, 52); R(g, ST[2], x + 1, 14, 2, 52); R(g, ST[1], x + 6, 14, 2, 52);
      R(g, ST[3], x - 2, 12, 12, 4); R(g, ST[3], x - 2, 62, 12, 4);
    }
    /* lit doorway with pedestals inside */
    R(g, ST[0], 44, 22, 32, 46); R(g, GLOW, 46, 24, 28, 44); dith(g, '#fff0b0', 46, 24, 28, 44, 1);
    R(g, ST[1], 46, 50, 28, 2); R(g, ST[1], 59, 24, 2, 44);
    R(g, GD[2], 50, 40, 6, 4); R(g, GD[3], 50, 40, 6, 1); R(g, GD[2], 66, 40, 6, 4);
    R(g, ST[0], 0, 68, 118, 6); R(g, ST[3], 0, 68, 118, 1);
    R(g, GD[2], 4, 0, 110, 2);
  });

  /* ================================================================ DATA */
  var STAGES = [
    { n: 1, name: 'DRIFTWOOD BEACH CAMP', short: 'DRIFTWOOD CAMP', cost: 0, desc: 'TENTS, A FIREPIT, A PATCHED PIER.' },
    { n: 2, name: 'REINFORCED PIER & CLIFF LIFT', short: 'PIER + CLIFF LIFT', cost: 5000, desc: '+10% VOYAGE TURN-IN. STALLS UNLOCK.', tag: 'pier' },
    { n: 3, name: 'MID-CLIFF SHIPWRIGHT DRY-DOCK', short: 'SHIPWRIGHT DRY-DOCK', cost: 10000, desc: '+15% HULL ON EVERY HULL CLASS.', tag: 'drydock' },
    { n: 4, name: 'THE GRAND SUMMIT TAVERN', short: 'GRAND SUMMIT TAVERN', cost: 20000, desc: '+15% CREW HOARD PAYOUT. TAVERN OPENS.', tag: 'summit' }
  ];
  var SHOPS = [
    { id: 'ship', name: 'SHIPWRIGHT & ARMORY STALL', short: 'SHIPWRIGHT STALL', cost: 3500, art: 'rest_stall_ship', desc: 'HULLS, COSMETICS, WEAPONS.', screen: 'ship' },
    { id: 'tailor', name: 'OUTFITTER & TAILOR LOFT', short: 'OUTFITTER LOFT', cost: 3500, art: 'rest_stall_tailor', desc: 'COATS, HATS, INSTRUMENTS.', screen: 'outfit' },
    { id: 'galley', name: 'GALLEY HEARTH & SMOKEHOUSE', short: 'GALLEY HEARTH', cost: 3000, art: 'rest_galley', desc: 'FREE RATIONS EACH DEPARTURE.' },
    { id: 'envoy', name: 'GUILD ENVOY DESK', short: 'GUILD ENVOY DESK', cost: 6000, art: 'rest_stall_envoy', desc: 'TURN IN CHESTS AND FISH HERE.' }
  ];
  var DECOR = [
    { id: 'pets', name: 'PET MONUMENTS & SANCTUARY', short: 'PET MONUMENTS', cost: 2500, art: 'rest_pets', desc: 'STONE PETS ON BRASS NAMEPLATES.' },
    { id: 'gold', name: 'GOLD HOARD VAULT', short: 'GOLD HOARD VAULT', cost: 2000, art: 'rest_gold0', desc: 'PILES GROW WITH THE CREW HOARD.' },
    { id: 'bones', name: 'BONE & SKULL DETAILING', short: 'BONE DETAILING', cost: 3000, art: 'rest_bones', desc: 'TOTEMS, SCONCES AND A RIB ARCH.' },
    { id: 'jaw', name: 'MEGALODON JAWBONE ARCH', short: 'MEG JAW ARCH', cost: 2500, art: 'rest_jaw', desc: 'NEEDS A MEGALODON SLAIN.', boss: 'megalodon' },
    { id: 'kraken', name: 'KRAKEN TROPHY CASE', short: 'KRAKEN CASE', cost: 2500, art: 'rest_kraken', desc: 'NEEDS A KRAKEN SLAIN.', boss: 'kraken' },
    { id: 'museum', name: 'MARITIME MUSEUM WING', short: 'MUSEUM WING', cost: 7500, art: 'rest_museum', desc: 'A GALLERY FOR EVERY DISCOVERY.' }
  ];

  function S() {
    var E = Extras.S();
    E.restore = E.restore || { stage: 1, shops: {}, decor: {} };
    var r = E.restore;
    r.stage = r.stage || 1; r.shops = r.shops || {}; r.decor = r.decor || {};
    return r;
  }
  function stage() { return Math.max(1, Math.min(4, S().stage)); }
  function shopOwned(id) { return !!S().shops[id]; }
  function decorOwned(id) { return !!S().decor[id]; }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function hoard() { return window.Crew && Crew.S ? (Crew.S.hoard | 0) : 0; }
  function spend(n) {
    var C = window.Crew && Crew.S; if (!C) return false;
    if ((C.hoard | 0) < n) return false;
    C.hoard = (C.hoard | 0) - n;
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
    if (!spend(def.cost)) { toast('THE HOARD IS SHORT: ' + def.cost + ' G', 'red'); return false; }
    S().stage = n; save();
    toast('K-11 RESTORED: ' + def.name, 'gold');
    if (window.Chiptune) { try { Chiptune.sfx('chest'); } catch (e) { } }
    return true;
  }
  function buyShop(id) {
    var def = null; for (var i = 0; i < SHOPS.length; i++) if (SHOPS[i].id === id) def = SHOPS[i];
    if (!def || shopOwned(id)) return false;
    if (stage() < 2) { toast('RESTORE STAGE 2 FIRST', 'red'); return false; }
    if (!spend(def.cost)) { toast('THE HOARD IS SHORT: ' + def.cost + ' G', 'red'); return false; }
    S().shops[id] = 1; save(); toast('BUILT ON K-11: ' + def.name, 'gold');
    if (id === 'galley' && window.Crew && Crew.S && Crew.S.voyage) Crew.S.voyage.supplies = (Crew.S.voyage.supplies | 0) + 1;
    return true;
  }
  function buyDecor(id) {
    var def = null; for (var i = 0; i < DECOR.length; i++) if (DECOR[i].id === id) def = DECOR[i];
    if (!def || decorOwned(id)) return false;
    if (def.boss && !slain(def.boss)) { toast('SLAY THE ' + def.boss.toUpperCase() + ' FIRST', 'red'); return false; }
    if (!spend(def.cost)) { toast('THE HOARD IS SHORT: ' + def.cost + ' G', 'red'); return false; }
    S().decor[id] = 1; save(); toast('DISPLAYED: ' + def.name, 'gold');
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

  /* ---- museum entries: one pedestal per discovery ---- */
  /* --- what the crew has actually found: real save keys, no guesses --- */
  function dexCount() { var S = Extras.S(); return S.dex ? Object.keys(S.dex).length : 0; }
  function pageCount() { var S = Extras.S(); return S.field && S.field.found ? Object.keys(S.field.found).length : 0; }
  function beastCount() { var S = Extras.S(), n = 0; if (S.bestiary) for (var k in S.bestiary) if (S.bestiary[k]) n++; return n; }
  function treasureKinds() {
    var T = Extras.S().treasure || {}, n = 0;
    ['t1', 't2', 't3', 'ashen', 'curse'].forEach(function (k) { if (T[k]) n++; });
    return n;
  }
  function museumEntries() {
    var E = Extras.S(), out = [];
    out.push({ t: 'TREASURE TYPES', n: treasureKinds(), max: 5, lore: 'TIER ONE TO THREE, ASHEN AND CURSED, EACH IN ITS OWN CASE.' });
    out.push({ t: 'BESTIARY', n: beastCount(), max: 4, lore: 'SKELETON, CAPTAIN, MEGALODON AND KRAKEN, MOUNTED AND NAMED.' });
    out.push({ t: "ANGLER'S JOURNAL", n: dexCount(), max: 16, lore: 'EVERY SPECIES YOU HAVE LANDED, PRESSED AND LABELLED.' });
    out.push({ t: 'FIELD JOURNAL PAGES', n: pageCount(), max: 25, lore: 'CASTAWAY NOTES FROM THE CASTAWAY CAMPS OF THE ISLES.' });
    out.push({ t: 'CURIOS', n: treasureKinds() + beastCount() + pageCount(), max: 99, lore: 'ODDS AND ENDS THE CREW COULD NOT THROW AWAY.' });
    var sets = 0;
    if (window.Town && Town.SETS && E.town && E.town.owned) {
      for (var s = 0; s < Town.SETS.length; s++) if (E.town.owned[Town.SETS[s].id]) sets++;
    }
    out.push({ t: 'SHIPS IN BOTTLES', n: sets, max: window.Town && Town.SETS ? Town.SETS.length : 12, lore: 'EVERY HULL SET YOU OWN, BOTTLED.' });
    return out;
  }

  /* ================================================================ WORLD GLUE */
  var SPOTS = [
    { key: 'pier', art: 'rest_pier', dx: 10, dy: 120, stage: 2 },
    { key: 'lift', art: 'rest_lift', dx: -150, dy: 20, stage: 2 },
    { key: 'drydock', art: 'rest_dock', dx: 156, dy: 86, stage: 3 },
    { key: 'museum', art: 'rest_museum', dx: -186, dy: 106, decor: 'museum' },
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
    SPOTS.forEach(function (s) {
      var w = World.findWalkable(lm0.x + s.dx, lm0.y + s.dy, 70);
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
    var P0 = spot(L);
    SPOTS.forEach(function (s) {
      if (!visible(s)) return;
      var a = PROP[s.art], q = P0[s.key];
      if (!a || !q || q.x < x0 - 260 || q.x > x1 + 260 || q.y < y0 - 200 || q.y > y1 + 200) return;
      list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, t) {
        ctx.fillStyle = 'rgba(10,20,27,.26)';
        ctx.fillRect(Math.round(q.x - a.w * 0.34), Math.round(q.y - 2), Math.round(a.w * 0.68), 2);
        ctx.drawImage(a.c, Math.round(q.x - a.ax), Math.round(q.y - a.ay));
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
  /* [A] prompts at the stalls, the museum and the tavern door */
  function actions() {
    var L = lm(); if (!L || !window.Game || Game.g.mode !== 'foot') return null;
    var P0 = spot(L), p = Game.g.player, best = null, bd = 1e9;
    if (stage() >= 4 && Math.hypot(L.x - p.x, L.y - p.y) < 50) return { label: '[A] ENTER THE GRAND TAVERN', run: openRoom };
    function near(q, r) { var d = Math.hypot(q.x - p.x, q.y - p.y); return d < r ? d : -1; }
    SPOTS.forEach(function (s) {
      if (!visible(s)) return;
      var q = P0[s.key], d = near(q, 30); if (d < 0 || d > bd) return;
      var act = null;
      if (s.shop === 'ship') act = { label: '[A] OPEN HIDEOUT SHIPWRIGHT', run: function () { if (window.Town && Town.openStore) Town.openStore('ship'); } };
      if (s.shop === 'tailor') act = { label: '[A] OPEN HIDEOUT OUTFITTER', run: function () { if (window.Town && Town.openStore) Town.openStore('cloth'); } };
      if (s.shop === 'galley') act = { label: '[A] TAKE A HOT RATION', run: function () { if (Game.g.rations === undefined) Game.g.rations = 0; Game.g.rations++; toast('A HOT RATION IN YOUR PACK', 'green'); } };
      if (s.shop === 'envoy') act = { label: '[A] GUILD ENVOY: TURN IN', run: function () { if (window.Portraits) Portraits.talkGuild('merchant'); } };
      if (s.decor === 'museum') act = { label: '[A] ENTER THE MUSEUM', run: function () { if (window.RestorationUI) RestorationUI.open('museum'); } };
      if (act) { bd = d; best = act; }
    });
    return best;
  }

  /* ================================================================ FACE-ON ELEVATION */
  /* A side-on view of the spire, drawn in the ledger: every stage adds a layer. */
  function drawElevation(ctx, x, y, w, h, t) {
    var st = stage();
    /* sky wash + sea band, flat colours only */
    ctx.fillStyle = st >= 4 ? '#123049' : '#1a3a4a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0d2233'; ctx.fillRect(x, y + h - 14, w, 14);
    ctx.fillStyle = '#17455c'; ctx.fillRect(x, y + h - 14, w, 1);
    /* the rock spire: stepped silhouette */
    var cx = x + (w >> 1), base = y + h - 14;
    for (var i = 0; i < 48; i++) {
      var hw = 62 - i * 1.1;
      ctx.fillStyle = i % 7 === 0 ? '#3a3a46' : '#2e2e38';
      ctx.fillRect(Math.round(cx - hw), base - i * 2, Math.round(hw * 2), 2);
      ctx.fillStyle = '#1c1c24';
      ctx.fillRect(Math.round(cx - hw), base - i * 2, 2, 2);
      ctx.fillRect(Math.round(cx + hw - 2), base - i * 2, 2, 2);
    }
    /* stage 1: tents + campfire + patched pier */
    ctx.fillStyle = '#d8c48a'; ctx.fillRect(cx - 34, base - 10, 16, 10);
    ctx.fillStyle = '#a88a52'; ctx.fillRect(cx - 34, base - 6, 16, 2);
    ctx.fillStyle = '#7a1f22'; ctx.fillRect(cx - 26, base - 12, 3, 4);
    ctx.fillStyle = '#ff8a3a'; ctx.fillRect(cx - 8, base - 3, 3, 2);
    ctx.fillStyle = '#7a5028'; ctx.fillRect(cx + 20, base - 5, 22, 3);
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(cx + 22, base - 2, 2, 5); ctx.fillRect(cx + 38, base - 2, 2, 5);
    if (st >= 2) {
      /* heavy pier + hoist mast */
      ctx.fillStyle = '#9a6434'; ctx.fillRect(cx + 16, base - 6, 30, 3);
      ctx.fillStyle = '#6a3f1e'; for (var q = 0; q < 4; q++) ctx.fillRect(cx + 18 + q * 8, base - 3, 2, 6);
      ctx.fillStyle = '#4a2f1b'; ctx.fillRect(cx - 58, base - 34, 3, 34);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(cx - 58, base - 36, 18, 3);
      ctx.fillStyle = '#caf0f8'; ctx.fillRect(cx - 46, base - 33, 1, 26);
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 48, base - 8, 4, 5);
    }
    if (st >= 3) {
      /* dry-dock arch with a lit shop inside */
      ctx.fillStyle = '#7a7a88'; ctx.fillRect(cx - 62, base - 26, 22, 26); ctx.fillRect(cx + 40, base - 26, 22, 26);
      ctx.fillStyle = '#b0b0be'; ctx.fillRect(cx - 62, base - 28, 124, 3);
      ctx.fillStyle = '#b27a3c'; ctx.fillRect(cx - 40, base - 22, 80, 22);
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 16, base - 18, 32, 18);
      ctx.fillStyle = '#14100c'; for (var d = 0; d < 5; d++) ctx.fillRect(cx - 16, base - 18 + d * 4, 32, 1);
      ctx.fillStyle = '#4a2f1b'; ctx.fillRect(cx - 44, base - 40, 4, 18); ctx.fillRect(cx - 44, base - 40, 44, 3);
      ctx.fillStyle = '#a8b0be'; ctx.fillRect(cx - 8, base - 38, 1, 14);
    }
    if (st >= 4) {
      /* the Grand Summit Tavern: three storeys, amber glass, banners */
      ctx.fillStyle = '#8a7458'; ctx.fillRect(cx - 46, base - 96, 92, 34);
      ctx.fillStyle = '#b8a27c'; ctx.fillRect(cx - 46, base - 96, 92, 2);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(cx - 38, base - 62, 76, 26);
      ctx.fillStyle = '#4a2f1b'; for (var r = 0; r < 3; r++) ctx.fillRect(cx - 52, base - 96 + r * 12, 104, 2);
      ctx.fillStyle = '#ffd36b';
      for (var wx = 0; wx < 4; wx++) {
        ctx.fillRect(cx - 38 + wx * 20, base - 88, 10, 9);
        ctx.fillRect(cx - 34 + wx * 20, base - 56, 8, 8);
      }
      ctx.fillStyle = '#e0594a'; ctx.fillRect(cx - 30, base - 62, 6, 14);
      ctx.fillStyle = '#14100c'; ctx.fillRect(cx - 56, base - 114, 5, 18); ctx.fillRect(cx + 51, base - 114, 5, 18);
      ctx.fillStyle = '#c2351a';
      ctx.fillRect(cx - 54, base - 112, 11, 12); ctx.fillRect(cx + 43, base - 112, 11, 12);
      ctx.fillStyle = '#e0594a';
      ctx.fillRect(cx - 54, base - 112, 11, 1); ctx.fillRect(cx + 43, base - 112, 11, 1);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 51, base - 108, 3, 3); ctx.fillRect(cx + 46, base - 108, 3, 3);
    }
    /* lit windows twinkle */
    if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = '#fff0b0'; ctx.fillRect(cx - 34, base - 88, 2, 2); }
    /* glue: 1px dark outline on the whole silhouette + a hard ground shadow */
    ctx.fillStyle = '#14100c'; ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillStyle = 'rgba(10,20,27,.40)'; ctx.fillRect(cx - 66, base, 132, 3);
  }

  /* ================================================================ LEDGER SCREEN */
  var page = 'main';
  function card(ctx, hot, x, y, w, h, title, sub, right, col, fn) {
    Art.panel(ctx, x, y, w, h, 'dark');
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
    Art.text(ctx, 'STAGE ' + st + ' OF 4  -  ' + STAGES[st - 1].name, 18, 24, { color: 'teal', shadow: 'dark' });
    hot.push({ x: 340, y: 4, w: 122, h: 14, fn: function () { Game.g.state = 'tavern'; } });
    if (page === 'museum') {
      drawMuseum(ctx, hot, h);
      return hot;
    }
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
        po ? 'BUILT' : st >= 2 ? kshort(p.cost) : 'STAGE 2', po ? 'green' : st >= 2 ? 'gold' : 'grey',
        po ? null : function (id) { return function () { if (buyShop(id)) save(); }; }(p.id));
    }
    Art.text(ctx, 'DECOR, MONUMENTS & MUSEUM', 18, 242, { color: 'teal', shadow: 'dark' });
    var dy = 250;
    for (var k = 0; k < DECOR.length; k++) {
      var d = DECOR[k];
      var x = 18 + (k % 3) * 150, y = dy + Math.floor(k / 3) * 25;
      var own = decorOwned(d.id);
      card(ctx, hot, x, y, 144, 23, d.short, own ? null : (d.boss ? 'BEAT THE ' + d.boss.toUpperCase().slice(0, 5) : null),
        own ? (d.id === 'gold' ? 'LV ' + (goldLevel() + 1) : 'OWNED') : kshort(d.cost),
        own ? 'green' : 'gold', own ? null : function (id) { return function () { if (buyDecor(id)) save(); }; }(d.id));
    }
    card(ctx, hot, 18, 300, 150, 13, 'MUSEUM GALLERY', null, decorOwned('museum') ? 'OPEN' : 'LOCKED',
      decorOwned('museum') ? 'teal' : 'grey', decorOwned('museum') ? function () { page = 'museum'; } : null);
    card(ctx, hot, 300, 300, 150, 13, 'CLOSE', null, null, 'gold', function () { Game.g.state = 'play'; });
    return hot;
  }
  function drawMuseum(ctx, hot, h) {
    Art.text(ctx, 'MARITIME & CURIOSITIES MUSEUM', 240, 34, { color: 'gold', align: 'center', shadow: 'dark' });
    var list = museumEntries(), y = 48;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      card(ctx, hot, 30, y, 420, 42, e.t, e.lore, e.n + '/' + e.max, e.n > 0 ? 'green' : 'grey', function () { toast('A BRASS PLAQUE, DUSTY AND COLD.', 'grey'); });
      for (var p = 0; p < Math.min(10, e.max); p++) {
        var on = p < Math.min(10, Math.round(e.n / e.max * 10));
        ctx.fillStyle = on ? '#f9c74f' : '#3a3f4a';
        ctx.fillRect(34 + p * 9, y + 30, 6, 5);
      }
      y += 46;
    }
    Art.text(ctx, 'EACH PEDESTAL HOLDS WHAT THE CREW BROUGHT BACK.', 240, y + 4, { color: 'brown', align: 'center', shadow: 'dark' });
    card(ctx, hot, 170, 286, 140, 20, 'BACK', null, null, 'gold', function () { page = 'main'; });
  }

  /* ================================================================ WALKABLE GRAND TAVERN */
  var RM = { x: 240, y: 262, dir: 'up', frame: 0, t: 0, lastA: false };
  var SOLID = [
    { x: 78, y: 108, w: 176, h: 74 },     /* the bar */
    { x: 300, y: 96, w: 120, h: 86 },     /* hearth */
    { x: 428, y: 116, w: 44, h: 66 },     /* kraken case */
    { x: 26, y: 96, w: 52, h: 86 },       /* museum doorway */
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
  function openMuseum() { if (window.Game && Game.g) { Game.g.state = 'museumroom'; MS.x = 240; MS.y = 272; } }
  function roomInteract(what) {
    if (what === 'bar') { toast('THE KEEPER POURS. YOU REST AND THE VOYAGE IS SAVED.', 'gold'); if (window.Game && Game.save) Game.save(); return; }
    if (what === 'hearth') { toast('THE FIRE IS WARM AND THE JARS ARE FULL.', 'teal'); return; }
    if (what === 'museum') { openMuseum(); return; }
    if (what === 'jaw') { toast('A MEGALODON JAW. THE TEETH ARE STILL SHARP.', 'gold'); return; }
    if (what === 'kraken') { toast('COILED TENTACLE AND BEAK IN BRASS AND GLASS.', 'gold'); return; }
    if (what === 'shipwright' && shopOwned('ship')) { if (window.Town && Town.openStore) Town.openStore('ship'); return; }
    if (what === 'tailor' && shopOwned('tailor')) { if (window.Town && Town.openStore) Town.openStore('cloth'); return; }
  }
  function roomStep(dt) {
    var held = window.Game && Game.held ? Game.held() : { left: false, right: false, up: false, down: false, a: false };
    var vx = (held.right ? 1 : 0) - (held.left ? 1 : 0), vy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (vx || vy) {
      RM.t += dt; RM.frame = Math.floor(RM.t * 7) % 4;
      RM.dir = vy < 0 ? 'up' : vy > 0 ? 'down' : vx > 0 ? 'right' : 'left';
      var nx = RM.x + vx * 84 * dt, ny = RM.y + vy * 84 * dt;
      if (!solidAt(nx, RM.y) && nx > 56 && nx < 428) RM.x = nx;
      if (!solidAt(RM.x, ny) && ny > 206 && ny < 292) RM.y = ny;
    } else RM.frame = 0;
  }
  function drawRoom(ctx, g) {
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
    /* skull sconces when the bone track is owned */
    if (decorOwned('bones')) {
      [46, 190, 400, 440].forEach(function (x) {
        skull(ctx, x, 52, '#e8dfc0');
        ctx.fillStyle = Math.floor(t * 6 + x) % 2 ? '#ffd36b' : '#f0a63a';
        ctx.fillRect(x + 2, 48, 2, 4);
        ctx.fillStyle = '#ffd36b'; ctx.fillRect(x + 6, 49, 1, 3);
      });
    }
    /* crew banners */
    if (stage() >= 4) {
      [[120, '#c2351a'], [360, '#a8761a']].forEach(function (b) {
        ctx.fillStyle = '#14100c'; ctx.fillRect(b[0] - 1, 36, 20, 26);
        ctx.fillStyle = b[1]; ctx.fillRect(b[0], 37, 18, 22);
        ctx.fillStyle = '#f4ecd8'; ctx.fillRect(b[0] + 6, 42, 6, 6);
        for (var f = 0; f < 4; f++) { ctx.fillStyle = b[1]; ctx.fillRect(b[0] + f * 5, 59, 5 - (f & 1), 3); }
      });
    }
    /* hearth with a live fire, and the jaw arch above it */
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
    /* keeper behind the bar */
    ctx.fillStyle = '#14100c'; ctx.fillRect(150, 78, 22, 26);
    ctx.fillStyle = '#a83a2a'; ctx.fillRect(152, 80, 18, 22);
    ctx.fillStyle = '#e8c09a'; ctx.fillRect(155, 70, 12, 12);
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(154, 68, 14, 4);
    ctx.fillStyle = '#14100c'; ctx.fillRect(157, 74, 2, 2); ctx.fillRect(163, 74, 2, 2);
    /* shelves of bottles behind him */
    ctx.fillStyle = '#241608'; ctx.fillRect(140, 34, 44, 34);
    [['#7a1f22'], ['#1d6f8b'], ['#a8761a']].forEach(function (c, i) {
      for (var b = 0; b < 7; b++) { ctx.fillStyle = c[0]; ctx.fillRect(143 + b * 6, 40 + i * 10, 3, 6); }
    });
    /* gold piles at the bar foot, scaled by the hoard */

    /* museum doorway */
    ctx.fillStyle = '#14100c'; ctx.fillRect(26, 96, 52, 86);
    ctx.fillStyle = decorOwned('museum') ? '#2a2a36' : '#1a1a22'; ctx.fillRect(28, 98, 48, 82);
    if (decorOwned('museum')) {
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(34, 120, 36, 60);
      ctx.fillStyle = '#e0a93a'; for (var q = 0; q < 6; q++) ctx.fillRect(34, 122 + q * 10, 36, 1);
    }
    /* floor */
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(20, 156, 440, 150);
    for (var fy = 0; fy < 15; fy++) {
      ctx.fillStyle = fy & 1 ? '#63412a' : '#55351f';
      ctx.fillRect(20, 156 + fy * 10, 440, 9);
      ctx.fillStyle = '#3a2416'; ctx.fillRect(20, 165 + fy * 10, 440, 1);
    }
    ctx.fillStyle = '#2a1a0e'; ctx.fillRect(20, 156, 4, 150); ctx.fillRect(456, 156, 4, 150);
    /* long table with mugs */
    ctx.fillStyle = '#14100c'; ctx.fillRect(212, 214, 56, 34);
    ctx.fillStyle = '#7a5028'; ctx.fillRect(214, 216, 52, 30);
    ctx.fillStyle = '#b27a3c'; ctx.fillRect(210, 210, 60, 6);
    ctx.fillStyle = '#e0a93a'; ctx.fillRect(222, 204, 6, 6); ctx.fillRect(244, 204, 6, 6);
    /* pedestals along the back if the museum is open */
    if (decorOwned('museum')) {
      for (var pd = 0; pd < 3; pd++) {
        ctx.fillStyle = '#4a4a56'; ctx.fillRect(212 + pd * 20, 118, 12, 26);
        ctx.fillStyle = '#7a7a88'; ctx.fillRect(212 + pd * 20, 118, 12, 2);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(215 + pd * 20, 112, 6, 6);
      }
    }
    /* the captain */
    var frames = (window.Art && Art.pirate) ? (Art.pirate[RM.dir] || Art.pirate.down) : null;
    ctx.fillStyle = 'rgba(10,20,27,.30)'; ctx.fillRect(Math.round(RM.x - 6), Math.round(RM.y - 2), 13, 3);
    if (frames) ctx.drawImage(frames[RM.frame] || frames[0], Math.round(RM.x - 16), Math.round(RM.y - 39));
    /* gold piles and the trophy case stand on the floor, so they draw last */
    var gl = goldLevel();
    if (gl >= 0) {
      var gart = PROP['rest_gold' + gl];
      ctx.fillStyle = 'rgba(10,20,27,.35)'; ctx.fillRect(96, 236, 46, 2);
      ctx.drawImage(gart.c, 96 - gart.ax + 4, 238 - gart.ay);
    }
    if (decorOwned('kraken')) { var kk = PROP.rest_kraken; ctx.drawImage(kk.c, 408 - kk.ax, 274 - kk.ay); }
    /* prompts */
    function near(x, y, r) { return Math.hypot(x - RM.x, y - RM.y) < r; }
    var prompt = null;
    if (near(166, 196, 46)) prompt = { t: '[A] THE BAR', fn: function () { roomInteract('bar'); } };
    else if (near(360, 196, 52)) prompt = { t: '[A] THE HEARTH', fn: function () { roomInteract('hearth'); } };
    else if (near(52, 196, 44)) prompt = decorOwned('museum') ? { t: '[A] THE MUSEUM', fn: openMuseum } : { t: 'THE MUSEUM WING IS BARE', fn: null };
    else if (near(240, 250, 44)) prompt = { t: '[A] SIT AT THE LONG TABLE', fn: function () { toast('THE CREW DRINKS TO THE NEXT VOYAGE.', 'teal'); } };
    if (prompt) {
      Art.panel(ctx, 140, 292, 200, 18, 'parch');
      Art.text(ctx, prompt.t, 240, 297, { color: 'ink', align: 'center' });
      if (prompt.fn) hot.push({ x: 0, y: 288, w: 480, h: 26, fn: prompt.fn });
    }
    /* leave */
    Art.panel(ctx, 8, 4, 96, 16, 'dark');
    Art.text(ctx, '[B] LEAVE', 56, 8, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 8, y: 4, w: 96, h: 16, fn: function () { Game.g.state = 'play'; } });
    return hot;
  }

  /* ================================================================ WALKABLE MUSEUM WING */
  var MS = { x: 240, y: 272, dir: 'up', frame: 0, t: 0 };
  var CASES = [
    { id: 'treasure', x: 26, title: 'TREASURE', lore: 'CHESTS OF EVERY TIER, ASHEN AND CURSED. THE HOARD THAT BUILT THIS ROOM.' },
    { id: 'beast', x: 136, title: 'BESTIARY', lore: 'SKELETON, CAPTAIN, MEGALODON, KRAKEN. NONE OF THEM SAILED AGAIN.' },
    { id: 'fish', x: 246, title: "ANGLER'S JOURNAL", lore: 'EVERY SPECIES THE CREW LANDED, PRESSED ON A CARD AND NAMED.' },
    { id: 'page', x: 356, title: 'FIELD PAGES', lore: 'CASTAWAY NOTES, INK RUNNING, THE X STILL CLEAR.' }
  ];
  function museumCount(id) {
    if (id === 'treasure') return treasureKinds();
    if (id === 'beast') return Math.min(4, beastCount());
    if (id === 'fish') return dexCount();
    return pageCount();
  }
  function drawMuseumRoom(ctx, g) {
    var hot = [], t = g && g.time || 0;
    stepMuseum(1 / 60);
    ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, 480, 320);
    /* stone wall */
    ctx.fillStyle = '#2e323c'; ctx.fillRect(16, 26, 448, 110);
    for (var wy = 0; wy < 7; wy++) for (var wx = 0; wx < 22; wx++) {
      ctx.fillStyle = (wx + wy) & 1 ? '#353a45' : '#2e323c';
      ctx.fillRect(16 + wx * 21 + ((wy & 1) ? 10 : 0), 26 + wy * 15, 21, 15);
      ctx.fillStyle = '#22262e';
      ctx.fillRect(16 + wx * 21 + ((wy & 1) ? 10 : 0), 40 + wy * 15, 21, 1);
    }
    ctx.fillStyle = '#14100c'; ctx.fillRect(16, 26, 448, 4); ctx.fillRect(16, 132, 448, 6);
    /* floor first, so the cases stand on it and their plaques stay visible */
    ctx.fillStyle = '#3a342c'; ctx.fillRect(16, 138, 448, 168);
    for (var fy = 0; fy < 12; fy++) for (var fx2 = 0; fx2 < 15; fx2++) {
      ctx.fillStyle = (fx2 + fy) & 1 ? '#443e34' : '#3a342c';
      ctx.fillRect(16 + fx2 * 30, 138 + fy * 14, 30, 14);
      ctx.fillStyle = '#2a251e'; ctx.fillRect(16 + fx2 * 30, 151 + fy * 14, 30, 1);
    }
    ctx.fillStyle = '#241811'; ctx.fillRect(16, 138, 448, 2);
    /* the four cases */
    for (var i = 0; i < CASES.length; i++) {
      var c = CASES[i], n = museumCount(c.id), lit = n > 0;
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(c.x, 96, 96, 84);          /* case body */
      ctx.fillStyle = '#241811'; ctx.fillRect(c.x, 96, 96, 3);
      ctx.fillStyle = lit ? '#1d3448' : '#1a1d24'; ctx.fillRect(c.x + 6, 104, 84, 62);   /* glass */
      ctx.fillStyle = lit ? '#3d6f8a' : '#2a2f38'; ctx.fillRect(c.x + 6, 104, 84, 2);
      ctx.fillStyle = '#14100c'; ctx.fillRect(c.x + 6, 166, 84, 2);
      /* contents */
      if (c.id === 'treasure') {
        var T = Extras.S().treasure || {};
        var kinds = [['t1', '#a8761a'], ['t2', '#c9a227'], ['t3', '#e0a93a'], ['ashen', '#8a8a8a'], ['curse', '#8a4ae0']];
        for (var k = 0; k < 5; k++) {
          var on = !!T[kinds[k][0]], cx2 = c.x + 12 + k * 15;
          ctx.fillStyle = on ? kinds[k][1] : '#2a2f38';
          ctx.fillRect(cx2, on ? 128 : 134, 11, 9);
          ctx.fillStyle = on ? '#541' : '#232830'; ctx.fillRect(cx2, 126, 11, 3);
          ctx.fillStyle = '#14100c'; ctx.fillRect(cx2 + 5, 131, 1, 3);
        }
      } else if (c.id === 'beast') {
        var B = Extras.S().bestiary || {}, keys = ['skelly_sloop', 'cap_gilded', 'megalodon', 'kraken'];
        for (var b = 0; b < 4; b++) {
          var has = !!B[keys[b]], bx = c.x + 12 + b * 19;
          if (has) {
            if (keys[b] === 'megalodon') { ctx.fillStyle = '#c8ccd2'; for (var z = 0; z < 4; z++) ctx.fillRect(bx + z * 2, 136 - z, 2, 2); ctx.fillRect(bx, 140, 10, 4); }
            else if (keys[b] === 'kraken') { ctx.fillStyle = '#7a46b0'; for (var z2 = 0; z2 < 5; z2++) ctx.fillRect(bx + z2, 138 - z2 * 2, 3, 2); }
            else { skull(ctx, bx, 130, '#e8dfc0'); }
          } else { ctx.fillStyle = '#232830'; ctx.fillRect(bx, 132, 10, 12); }
        }
      } else if (c.id === 'fish') {
        var nf = Math.min(6, n);
        for (var f = 0; f < 6; f++) {
          var fx = c.x + 10 + f * 13, onf = f < nf;
          ctx.fillStyle = onf ? (f & 1 ? '#4fc9a8' : '#90e0ef') : '#232830';
          ctx.fillRect(fx, 132, 9, 5); ctx.fillRect(fx + 9, 133, 2, 3);
          if (onf) { ctx.fillStyle = '#14100c'; ctx.fillRect(fx + 2, 133, 1, 1); }
        }
      } else {
        var np = Math.min(5, Math.ceil(n / 5));
        for (var p = 0; p < 5; p++) {
          var px2 = c.x + 12 + p * 15, onp = p < np;
          ctx.fillStyle = onp ? '#e8d5a7' : '#232830'; ctx.fillRect(px2, 130, 10, 12);
          if (onp) { ctx.fillStyle = '#8a7346'; ctx.fillRect(px2 + 2, 133, 6, 1); ctx.fillRect(px2 + 2, 136, 5, 1); }
        }
      }
      /* brass plaque */
      ctx.fillStyle = '#a8761a'; ctx.fillRect(c.x + 20, 180, 56, 9);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(c.x + 20, 180, 56, 1);
      Art.text(ctx, c.id === 'beast' ? 'BESTIARY' : c.id === 'fish' ? 'ANGLERS' : c.id === 'page' ? 'PAGES' : 'TREASURE',
        c.x + 48, 182, { color: 'dark', align: 'center' });
      /* candle light on the case */
      var fl = Math.floor(t * 5 + i) % 3;
      ctx.fillStyle = fl === 0 ? '#ffd36b' : '#f0a63a';
      ctx.fillRect(c.x + 4, 92, 2, 4); ctx.fillRect(c.x + 90, 92, 2, 4);
    }
    /* velvet rope in front of the cases */
    ctx.fillStyle = '#a8761a'; ctx.fillRect(44, 206, 2, 12); ctx.fillRect(424, 206, 2, 12);
    ctx.fillStyle = '#7a1f22'; ctx.fillRect(44, 202, 382, 4);
    ctx.fillStyle = '#b3302e'; ctx.fillRect(44, 202, 382, 1);
    /* the captain */
    var fr = (window.Art && Art.pirate) ? (Art.pirate[MS.dir] || Art.pirate.down) : null;
    ctx.fillStyle = 'rgba(10,20,27,.30)'; ctx.fillRect(Math.round(MS.x - 6), Math.round(MS.y - 2), 13, 3);
    if (fr) ctx.drawImage(fr[MS.frame] || fr[0], Math.round(MS.x - 16), Math.round(MS.y - 39));
    /* plaque readout when close to a case */
    var near = null;
    for (var ci = 0; ci < CASES.length; ci++) {
      var cc = CASES[ci];
      if (Math.abs(MS.x - (cc.x + 48)) < 52 && MS.y < 236) { near = cc; break; }
    }
    if (near) {
      Art.panel(ctx, 40, 286, 400, 28, 'parch');
      Art.text(ctx, near.title + '  ' + museumCount(near.id) + ' ON DISPLAY', 240, 290, { color: 'ink', align: 'center' });
      Art.text(ctx, near.lore.slice(0, 62), 240, 300, { color: 'brown', align: 'center' });
    } else {
      Art.panel(ctx, 40, 292, 400, 20, 'parch');
      Art.text(ctx, 'WALK UP TO A CASE TO READ ITS PLAQUE', 240, 297, { color: 'ink', align: 'center' });
    }
    Art.panel(ctx, 8, 4, 96, 16, 'dark');
    Art.text(ctx, '[B] LEAVE', 56, 8, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 8, y: 4, w: 96, h: 16, fn: function () { Game.g.state = 'tavernroom'; } });
    return hot;
  }
  function stepMuseum(dt) {
    var held = window.Game && Game.held ? Game.held() : { left: false, right: false, up: false, down: false };
    var vx = (held.right ? 1 : 0) - (held.left ? 1 : 0), vy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (vx || vy) {
      MS.t += dt; MS.frame = Math.floor(MS.t * 7) % 4;
      MS.dir = vy < 0 ? 'up' : vy > 0 ? 'down' : vx > 0 ? 'right' : 'left';
      MS.x = Math.max(40, Math.min(432, MS.x + vx * 84 * dt));
      MS.y = Math.max(196, Math.min(278, MS.y + vy * 84 * dt));
    } else MS.frame = 0;
  }

  window.Restoration = {
    drawScreen: drawScreen, drawRoom: drawRoom, drawMuseumRoom: drawMuseumRoom, openMuseumRoom: function () { if (window.Game && Game.g) { Game.g.state = 'museumroom'; MS.x = 240; MS.y = 272; } },
    openRoom: openRoom, openMuseum: openMuseum,
    openScreen: function () { if (window.Game && Game.g) { Game.g.state = 'restore'; } },
    STAGES: STAGES, SHOPS: SHOPS, DECOR: DECOR,
    S: S, stage: stage, shopOwned: shopOwned, decorOwned: decorOwned,
    buyStage: buyStage, buyShop: buyShop, buyDecor: buyDecor,
    voyBonus: voyBonus, hullBonus: hullBonus, hoardBonus: hoardBonus, goldLevel: goldLevel,
    goldCost: 2000, hoard: hoard, slain: slain,
    drawActors: drawActors, actions: actions, drawElevation: drawElevation,
    museumEntries: museumEntries, toast: toast
  };
})();
