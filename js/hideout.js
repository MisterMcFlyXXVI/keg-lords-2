/* Keg Lords — K-11 Hideout art: the three tiers of THE GLORIOUS SEA DOG (Driftwood Camp, Restored Shipwright Workshop,
   Grand Sea Dog Hall) and the four kit-out props (Grog & Shanty Stage, Cartographer's War Table, Galley Hearth &
   Smokehouse, Armory & Trophy Vault with the hidden Spectral Grotto stairs). Flat rects, 4-tone ramps, dither, 1px outline. */
(function () {
  'use strict';
  var PROP = Art.PROP;
  var WD = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];
  var DW = ['#2a2118', '#5a4a38', '#8a7458', '#b8a27c'];            /* bleached driftwood */
  var ST = ['#14141a', '#4a4a56', '#7a7a88', '#b0b0be'];
  var SL = ['#10182a', '#243350', '#3d5580', '#6a88b8'];            /* slate */
  var CV = ['#6a5530', '#a88a52', '#d8c48a', '#f0e2b0'];            /* canvas */
  var RD = ['#3a0f10', '#7a1f22', '#b3302e', '#e0594a'];
  var GD = ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'];
  var TL = ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'];
  var PM = ['#24102e', '#4a2670', '#7a46b0', '#b88ae6'];
  var GR = ['#10301c', '#1f6b3a', '#2f8f4e', '#7ad86a'];
  var IR = ['#14161c', '#3a3f4a', '#6a7280', '#a8b0be'];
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

  /* ---- shared pieces ---- */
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
  function roof(g, x, y, w, h, k, rows) {      /* sloped gable with shingle rows; apex at top-centre */
    for (var j = 0; j < h; j++) {
      var half = Math.round((w / 2) * (j + 1) / h), cx = x + w / 2;
      R(g, k[(j >> 2) & 1 ? 2 : 1], cx - half, y + j, half * 2, 1);
      if (j % 4 === 0) R(g, k[0], cx - half, y + j, half * 2, 1);
      else if (j % 4 === 3) dith(g, k[3], cx - half + 1, y + j, half * 2 - 2, 1, j);
      P(g, k[3], cx - half, y + j); P(g, k[0], cx + half - 1, y + j);
    }
  }
  function windowLit(g, x, y, w, h, tint) {
    R(g, '#14100c', x - 1, y - 1, w + 2, h + 2); R(g, tint || GLOW, x, y, w, h); dith(g, '#fff0b0', x, y, w, h, 1);
    R(g, WD[1], x + (w >> 1), y, 1, h); R(g, WD[1], x, y + (h >> 1), w, 1);
    R(g, WD[3], x - 1, y + h + 1, w + 2, 1);
  }
  function stained(g, x, y, w, h) {             /* leaded coloured glass cells */
    R(g, '#14100c', x - 1, y - 1, w + 2, h + 2);
    var cols = [RD[3], TL[3], GD[3], PM[3], GR[3], GD[2]], n = 0;
    for (var j = 0; j < h; j += 3) for (var i = 0; i < w; i += 3) { R(g, cols[(n++ + (j >> 1)) % cols.length], x + i, y + j, 2, 2); }
    R(g, IR[1], x, y + (h >> 1), w, 1); R(g, IR[1], x + (w >> 1), y, 1, h);
  }
  function barrel(g, x, y, w, h) {
    R(g, WD[1], x, y, w, h); R(g, WD[2], x + 1, y, w - 2, h); R(g, WD[3], x + 2, y + 1, 1, h - 2);
    R(g, IR[2], x, y + 2, w, 2); R(g, IR[2], x, y + h - 4, w, 2); R(g, WD[0], x, y, w, 1); R(g, WD[0], x, y + h - 1, w, 1);
  }
  function mug(g, x, y) { R(g, GD[2], x, y, 3, 4); R(g, '#f4f7ff', x, y - 1, 3, 1); P(g, GD[1], x + 3, y + 1); P(g, GD[1], x + 3, y + 2); }
  function lantern(g, x, y) { R(g, IR[1], x + 1, y, 2, 1); R(g, IR[1], x, y + 1, 4, 1); R(g, GLOW, x, y + 2, 4, 4); P(g, '#fff6c8', x + 1, y + 3); R(g, IR[1], x, y + 6, 4, 1); }
  function fish(g, x, y, col) { R(g, col[2], x, y, 8, 3); R(g, col[1], x + 1, y + 2, 6, 1); R(g, col[3], x + 2, y, 3, 1); R(g, col[2], x + 8, y - 1, 2, 5); P(g, '#14100c', x + 1, y + 1); }

  /* ================================================================ TIER 1 — DRIFTWOOD CAMP (110x76) */
  function bakeHall1(g, W, H) {
    /* left canvas tent (A-frame) */
    for (var j = 0; j < 46; j++) {
      var half = Math.round(24 * (j + 2) / 48), cx = 30;
      R(g, j > 3 ? CV[2] : CV[3], cx - half, 26 + j, half * 2, 1);
      R(g, CV[1], cx - half, 26 + j, Math.max(2, half >> 1), 1);                      /* shaded left slope */
      P(g, CV[0], cx - half, 26 + j); P(g, CV[0], cx + half - 1, 26 + j);
      if (j % 9 === 4) dith(g, CV[1], cx - half + 2, 26 + j, half * 2 - 4, 1, j);
    }
    R(g, WD[1], 28, 20, 4, 8); R(g, WD[3], 28, 20, 1, 8); R(g, WD[2], 22, 24, 16, 2);   /* ridge pole + cap */
    /* patches + door flap */
    R(g, RD[2], 38, 46, 6, 5); R(g, RD[1], 38, 50, 6, 1); dith(g, RD[3], 38, 46, 6, 1, 0);
    R(g, TL[1], 14, 56, 5, 4); R(g, TL[0], 14, 59, 5, 1);
    R(g, WD[0], 24, 52, 12, 20); R(g, '#241812', 25, 53, 10, 19);
    for (var f = 0; f < 5; f++) { P(g, CV[1], 24 + f * 3, 72); P(g, CV[0], 25 + f * 3, 73); }
    poly(g, [[24, 52], [30, 52], [24, 70]], CV[2]); poly(g, [[36, 52], [30, 52], [36, 70]], CV[1]);
    /* guy ropes + stakes */
    line(g, WD[3], 4, 44, 8, 74); line(g, WD[3], 58, 44, 54, 74); R(g, WD[1], 7, 72, 2, 4); R(g, WD[1], 53, 72, 2, 4);
    /* plank bar: counter on barrels */
    barrel(g, 64, 56, 12, 18); barrel(g, 96, 56, 12, 18);
    planks(g, 62, 48, 48, 10, DW); R(g, DW[3], 62, 48, 48, 1); R(g, WD[0], 62, 58, 48, 1);
    mug(g, 68, 44); mug(g, 76, 44); mug(g, 98, 44); R(g, GR[2], 88, 40, 4, 8); R(g, GR[3], 88, 40, 1, 8); R(g, GR[1], 89, 38, 2, 2);
    planks(g, 78, 60, 16, 14, DW);
    /* driftwood posts with tattered banner */
    R(g, DW[1], 66, 10, 3, 36); R(g, DW[3], 66, 10, 1, 36); R(g, DW[2], 62, 8, 14, 3);
    for (var b = 0; b < 22; b++) {
      var bw = 15 - (b > 14 ? (b - 14) * 2 : 0);
      R(g, RD[2], 69, 12 + b, bw, 1); if (b % 3 === 0) R(g, RD[1], 69, 12 + b, bw, 1); P(g, RD[3], 69, 12 + b);
    }
    for (var tr = 0; tr < 4; tr++) { R(g, RD[1], 70 + tr * 4, 33 + (tr & 1) * 3, 2, 4 + (tr % 3)); }    /* tattered hem */
    R(g, '#f4f7ff', 74, 17, 5, 5); R(g, '#14100c', 75, 19, 1, 1); R(g, '#14100c', 77, 19, 1, 1); R(g, '#f4f7ff', 75, 22, 3, 1);
    /* driftwood stack */
    R(g, DW[2], 44, 66, 16, 4); R(g, DW[3], 44, 66, 16, 1); R(g, DW[1], 48, 62, 12, 4); R(g, DW[3], 48, 62, 12, 1); R(g, DW[0], 44, 70, 16, 1);
  }
  function poly(g, pts, col) {
    var c = g.canvas, t = cv(c.width, c.height), tg = t.getContext('2d'); tg.fillStyle = col; tg.beginPath(); tg.moveTo(pts[0][0] + 0.5, pts[0][1] + 0.5);
    for (var i = 1; i < pts.length; i++) tg.lineTo(pts[i][0] + 0.5, pts[i][1] + 0.5); tg.closePath(); tg.fill();
    var id = tg.getImageData(0, 0, t.width, t.height), d = id.data; for (var k = 3; k < d.length; k += 4) d[k] = d[k] > 110 ? 255 : 0; tg.putImageData(id, 0, 0); g.drawImage(t, 0, 0);
  }

  /* ================================================================ TIER 2 — RESTORED SHIPWRIGHT WORKSHOP (150x104) */
  function bakeHall2(g, W, H) {
    /* tavern body: stone ground floor, timber upper */
    stones(g, 28, 64, 66, 36, ST);
    planks(g, 28, 40, 66, 24, WD); for (var bx = 28; bx < 94; bx += 22) R(g, WD[0], bx, 40, 2, 24);
    R(g, WD[0], 26, 62, 70, 3); R(g, WD[3], 26, 62, 70, 1);
    roof(g, 22, 8, 78, 34, SL); R(g, SL[0], 22, 41, 78, 1); R(g, WD[1], 20, 40, 82, 3); R(g, WD[3], 20, 40, 82, 1);
    R(g, ST[1], 78, 2, 8, 16); R(g, ST[2], 78, 2, 3, 16); R(g, ST[0], 77, 1, 10, 2);   /* chimney */
    dith(g, '#b0b0be', 79, -0, 6, 1, 0);
    windowLit(g, 36, 48, 10, 10); windowLit(g, 74, 48, 10, 10); windowLit(g, 36, 72, 9, 10); windowLit(g, 78, 72, 9, 10);
    windowLit(g, 55, 20, 10, 9);
    R(g, WD[0], 52, 68, 16, 32); R(g, WD[1], 53, 69, 14, 31); R(g, WD[2], 54, 70, 12, 30); R(g, WD[1], 59, 70, 1, 30);       /* door */
    R(g, GD[2], 64, 85, 2, 2);
    R(g, WD[0], 50, 66, 20, 3); R(g, GD[2], 52, 66, 16, 1);
    /* hanging sign */
    R(g, IR[1], 94, 52, 14, 2); R(g, IR[1], 94, 52, 2, 14); R(g, TL[1], 98, 56, 14, 12); R(g, TL[3], 98, 56, 14, 1); R(g, '#14100c', 98, 67, 14, 1);
    R(g, GD[3], 103, 59, 4, 3); R(g, GD[3], 101, 62, 8, 2); R(g, GD[2], 105, 64, 1, 3);
    /* dry-dock crane */
    R(g, WD[1], 116, 18, 6, 82); R(g, WD[3], 116, 18, 2, 82); R(g, WD[0], 121, 18, 1, 82);
    for (var br = 0; br < 5; br++) { line(g, WD[2], 116, 96 - br * 14, 108, 100 - br * 14); }
    R(g, WD[2], 90, 14, 52, 4); R(g, WD[3], 90, 14, 52, 1); R(g, WD[0], 90, 17, 52, 1);
    line(g, WD[1], 92, 28, 116, 14); line(g, WD[1], 140, 28, 122, 14);
    R(g, IR[2], 136, 18, 4, 5); R(g, IR[0], 137, 20, 2, 2);                                                                 /* pulley */
    for (var rp = 0; rp < 28; rp += 2) P(g, CV[2], 138, 22 + rp);
    R(g, IR[2], 135, 50, 6, 2); R(g, IR[1], 135, 52, 2, 4); R(g, IR[1], 139, 52, 2, 4);                                    /* hook */
    /* hanging hull rib */
    for (var rb = 0; rb < 3; rb++) { line(g, WD[3], 133 + rb * 3, 56, 130 + rb * 3, 68); line(g, WD[2], 134 + rb * 3, 56, 131 + rb * 3, 68); }
    /* repair bench + tools */
    planks(g, 2, 84, 40, 6, WD); R(g, WD[3], 2, 84, 40, 1);
    R(g, WD[1], 4, 90, 3, 12); R(g, WD[1], 36, 90, 3, 12); R(g, WD[0], 4, 100, 3, 1);
    R(g, WD[2], 6, 78, 24, 5); R(g, WD[3], 6, 78, 24, 1); R(g, WD[0], 6, 82, 24, 1);                                       /* plank on bench */
    R(g, IR[2], 32, 79, 2, 5); R(g, IR[3], 31, 78, 4, 2); R(g, WD[2], 33, 83, 1, 3);                                       /* hammer */
    line(g, IR[3], 36, 78, 40, 83); R(g, WD[2], 38, 82, 3, 2);                                                             /* saw */
    R(g, TL[1], 14, 74, 5, 4); R(g, TL[3], 14, 74, 5, 1);
    /* logbook board */
    R(g, WD[1], 2, 58, 3, 24); R(g, WD[1], 35, 58, 3, 24); R(g, WD[0], 0, 56, 40, 3); R(g, WD[3], 0, 56, 40, 1);
    R(g, WD[2], 5, 59, 30, 16); R(g, WD[1], 5, 59, 30, 1); R(g, WD[1], 5, 74, 30, 1);
    var pc = [[7, 61, CV[3]], [15, 62, CV[2]], [22, 61, CV[3]], [28, 63, CV[2]], [9, 67, CV[2]], [19, 68, CV[3]]];
    pc.forEach(function (n) { R(g, n[2], n[0], n[1], 6, 8); P(g, IR[1], n[0] + 2, n[1]); R(g, CV[0], n[0] + 1, n[1] + 3, 4, 1); R(g, CV[0], n[0] + 1, n[1] + 5, 3, 1); });
    R(g, RD[2], 31, 67, 3, 3);
  }

  /* ================================================================ TIER 3 — GRAND SEA DOG HALL (178x136) */
  function bakeHall3(g, W, H) {
    var cx = 89;
    /* ground floor: stone, central double doors */
    stones(g, 24, 86, 130, 46, ST);
    /* middle storey: timber with a gallery rail */
    planks(g, 30, 52, 118, 34, WD); for (var px = 30; px < 148; px += 20) R(g, WD[0], px, 52, 2, 34);
    R(g, WD[3], 24, 84, 130, 2); R(g, WD[0], 24, 86, 130, 1);
    for (var rl = 28; rl < 150; rl += 6) { R(g, WD[2], rl, 80, 2, 5); }
    R(g, WD[3], 26, 79, 126, 1);
    /* top storey + steep roof */
    planks(g, 52, 28, 74, 24, WD); R(g, WD[0], 50, 50, 78, 3);
    roof(g, 40, 2, 98, 30, SL); R(g, SL[0], 40, 31, 98, 1);
    roof(g, 10, 36, 58, 20, SL); roof(g, 110, 36, 58, 20, SL);                       /* side wing roofs */
    R(g, ST[2], 22, 40, 8, 14); R(g, ST[1], 22, 40, 3, 14); R(g, ST[0], 21, 39, 10, 2);  /* chimneys */
    R(g, ST[2], 150, 40, 8, 14); R(g, ST[1], 150, 40, 3, 14); R(g, ST[0], 149, 39, 10, 2);
    /* weathervane: gunpowder keg + fuse spark */
    R(g, IR[2], cx - 1, -0 + 0, 2, 6); R(g, GD[2], cx - 5, 0, 10, 1); R(g, GD[3], cx - 4, 0, 2, 1);
    /* stained-glass lanterns */
    stained(g, 36, 62, 10, 14); stained(g, 62, 62, 10, 14); stained(g, 106, 62, 10, 14); stained(g, 132, 62, 10, 14);
    stained(g, cx - 6, 36, 12, 12);
    windowLit(g, 38, 98, 10, 12, '#ffcf6a'); windowLit(g, 130, 98, 10, 12, '#ffcf6a');
    /* trophy wall (centre panel above the doors): shark jaw, kraken arm, trophy fish */
    R(g, WD[0], 68, 56, 42, 24); R(g, WD[1], 69, 57, 40, 22); R(g, '#1a2430', 70, 58, 38, 20); dith(g, '#243350', 70, 58, 38, 20, 0);
    R(g, '#f4f7ff', 74, 66, 14, 2); for (var tz = 0; tz < 7; tz++) { R(g, '#f4f7ff', 74 + tz * 2, 68, 1, 3); R(g, '#f4f7ff', 74 + tz * 2, 62, 1, 3); }   /* jaw */
    R(g, '#b4bedc', 74, 61, 14, 1); R(g, '#b4bedc', 74, 71, 14, 1); R(g, RD[1], 75, 67, 12, 1);
    for (var kt = 0; kt < 10; kt++) { P(g, TL[2], 93 + kt, 74 - Math.round(Math.sin(kt / 1.7) * 3)); P(g, TL[1], 93 + kt, 75 - Math.round(Math.sin(kt / 1.7) * 3)); P(g, CV[3], 93 + kt, 73 - Math.round(Math.sin(kt / 1.7) * 3)); }
    fish(g, 92, 62, GD);
    R(g, GD[2], 72, 59, 36, 1);
    /* grand double doors under a stone arch */
    R(g, ST[0], cx - 17, 98, 34, 34); R(g, ST[3], cx - 15, 100, 30, 32);
    R(g, WD[0], cx - 13, 102, 26, 30); R(g, WD[1], cx - 12, 103, 24, 29); R(g, WD[2], cx - 11, 104, 10, 28); R(g, WD[2], cx + 1, 104, 10, 28); R(g, WD[0], cx - 1, 103, 2, 29);
    R(g, IR[2], cx - 11, 112, 10, 2); R(g, IR[2], cx + 1, 112, 10, 2); R(g, IR[2], cx - 11, 124, 10, 2); R(g, IR[2], cx + 1, 124, 10, 2);
    R(g, GD[3], cx - 4, 116, 2, 3); R(g, GD[3], cx + 2, 116, 2, 3);
    for (var ar = 0; ar < 9; ar++) { R(g, ST[2 + (ar & 1)], cx - 14 + ar * 3, 96, 3, 4); }                       /* arch keystones */
    R(g, GD[2], cx - 6, 90, 12, 4); R(g, GD[3], cx - 6, 90, 12, 1);                                              /* name plate */
    /* twin ceremonial gunpowder keg statues */
    [4, 150].forEach(function (sx) {
      R(g, ST[0], sx - 1, 112, 26, 22); R(g, ST[2], sx, 113, 24, 20); R(g, ST[3], sx, 113, 24, 2); dith(g, ST[1], sx, 128, 24, 4, 0);
      barrel(g, sx + 3, 84, 18, 26); R(g, GD[2], sx + 3, 88, 18, 2); R(g, GD[2], sx + 3, 102, 18, 2); R(g, GD[3], sx + 4, 88, 1, 2);
      R(g, '#14100c', sx + 8, 94, 8, 6); R(g, '#f4f7ff', sx + 9, 95, 6, 4); P(g, '#14100c', sx + 10, 96); P(g, '#14100c', sx + 13, 96);   /* skull emblem */
      R(g, CV[2], sx + 11, 80, 2, 5); P(g, GD[3], sx + 11, 79);                                                                          /* fuse */
    });
    /* banner pennants */
    [[44, 20], [128, 20]].forEach(function (b) { R(g, WD[1], b[0], b[1], 2, 20); for (var pj = 0; pj < 16; pj++) R(g, pj % 4 === 0 ? RD[1] : RD[2], b[0] + 2, b[1] + 2 + pj, 10 - (pj > 10 ? (pj - 10) * 2 : 0), 1); });
  }

  /* ================================================================ KIT PROPS */
  function bakeStage(g) {                      /* Grog & Shanty Stage 72x46 */
    planks(g, 2, 26, 68, 14, WD); R(g, WD[3], 2, 26, 68, 1); R(g, WD[0], 2, 40, 68, 1);
    for (var i = 6; i < 68; i += 14) R(g, WD[0], i, 40, 3, 4);
    R(g, WD[1], 6, 4, 3, 24); R(g, WD[1], 63, 4, 3, 24); R(g, WD[3], 6, 4, 1, 24);
    R(g, WD[0], 4, 2, 66, 4); R(g, WD[3], 4, 2, 66, 1);
    for (var c = 0; c < 28; c++) {                                     /* curtains, swagged */
      var l = 9 + Math.round(Math.sin(c / 3) * 1), len = 14 - (c > 14 ? 0 : 0);
      R(g, RD[c % 6 < 3 ? 2 : 1], 9 + c, 6, 1, len + Math.round(Math.sin(c / 2) * 2)); R(g, RD[3], 9 + c * 1, 6, 1, 1);
    }
    for (var d = 0; d < 28; d++) { R(g, RD[d % 2 ? 1 : 2], 35 + d, 6, 1, 14 + Math.round(Math.cos(d / 2) * 2)); }
    R(g, '#1a2430', 28, 6, 8, 20); R(g, '#243350', 29, 7, 6, 19);
    lantern(g, 12, 6); lantern(g, 56, 6);
    barrel(g, 14, 20, 8, 8);                                            /* stool/keg */
    R(g, TL[1], 42, 18, 8, 9); R(g, TL[3], 42, 18, 8, 1); for (var k = 0; k < 4; k++) R(g, CV[3], 43 + k * 2, 20, 1, 6);    /* concertina */
    R(g, GD[2], 38, 22, 4, 5); R(g, GD[2], 50, 22, 4, 5);
  }
  function bakeWar(g) {                        /* Cartographer's War Table 52x34 */
    R(g, WD[1], 6, 18, 4, 14); R(g, WD[1], 42, 18, 4, 14); R(g, WD[3], 6, 18, 1, 14); R(g, WD[0], 5, 31, 6, 2); R(g, WD[0], 41, 31, 6, 2);
    R(g, WD[0], 2, 12, 48, 8); R(g, WD[2], 3, 12, 46, 6); R(g, WD[3], 3, 12, 46, 1);
    R(g, CV[3], 6, 6, 40, 8); R(g, CV[2], 6, 10, 40, 4); P(g, CV[1], 6, 6); P(g, CV[1], 45, 13);
    for (var r = 0; r < 8; r++) { P(g, TL[1], 8 + r * 4, 8 + (r & 1) * 2); P(g, TL[2], 9 + r * 4, 9 + (r & 1)); }
    R(g, GR[2], 12, 7, 8, 4); R(g, GR[1], 12, 10, 8, 1); R(g, SAND(), 26, 8, 6, 3);
    line(g, RD[3], 10, 12, 34, 7); R(g, RD[3], 34, 6, 2, 2); R(g, RD[2], 34, 6, 1, 1);       /* course line + red pin */
    R(g, GD[2], 38, 8, 5, 5); R(g, GD[3], 38, 8, 5, 1); R(g, '#14100c', 40, 10, 1, 1);        /* compass */
    R(g, GLOW, 3, 6, 3, 5); P(g, '#fff6c8', 4, 6); R(g, CV[3], 3, 11, 3, 2);                   /* candle */
    R(g, GD[1], 44, 4, 2, 8); R(g, IR[2], 43, 3, 4, 2);
  }
  function SAND() { return CV[1]; }
  function bakeHearth(g) {                     /* Galley Hearth & Smokehouse 76x56 */
    /* smokehouse hut on the right */
    planks(g, 44, 22, 30, 30, DW); for (var s = 0; s < 6; s++) R(g, DW[0], 44, 22 + s * 5, 30, 1);
    roof(g, 40, 6, 38, 18, WD); R(g, WD[0], 40, 23, 38, 1);
    R(g, '#14100c', 52, 30, 14, 22); R(g, '#241812', 53, 31, 12, 21);
    for (var f = 0; f < 3; f++) { R(g, CV[2], 54 + f * 4, 31, 1, 4); fish(g, 54 + f * 0, 34 + f * 5, [GD[0], GD[1], f % 2 ? TL[2] : GD[2], GD[3]]); }
    R(g, ST[1], 62, 0, 7, 10); R(g, ST[2], 62, 0, 2, 10);
    /* stone hearth on the left */
    stones(g, 2, 28, 38, 24, ST);
    R(g, '#14100c', 8, 34, 26, 18); R(g, '#241812', 9, 35, 24, 17);
    R(g, RD[1], 12, 46, 18, 5); R(g, '#f08a3a', 14, 44, 14, 6); R(g, '#ffd36b', 17, 42, 8, 6); R(g, '#fff6c8', 20, 44, 3, 3);
    R(g, IR[1], 6, 36, 30, 2); R(g, IR[2], 6, 36, 30, 1);                                           /* spit */
    R(g, IR[1], 14, 32, 14, 4); R(g, IR[2], 14, 32, 14, 1); R(g, IR[0], 26, 32, 8, 2);             /* skillet on a hook */
    R(g, ST[0], 0, 26, 42, 4); R(g, ST[3], 0, 26, 42, 1);
    barrel(g, 32, 44, 10, 10); R(g, WD[2], 3, 50, 6, 3);
  }
  function bakeVault(g) {                      /* Armory & Trophy Vault 70x62 */
    stones(g, 4, 18, 62, 42, ST);
    for (var i = 0; i < 8; i++) R(g, ST[i & 1 ? 3 : 2], 2 + i * 8, 14, 8, 6); R(g, ST[0], 2, 19, 66, 1);          /* crenel course */
    R(g, ST[0], 2, 12, 66, 2); for (var c = 0; c < 8; c++) R(g, ST[2], 3 + c * 8, 8, 6, 5);
    R(g, '#14100c', 24, 28, 22, 32); R(g, ST[3], 26, 30, 18, 30); R(g, IR[1], 28, 32, 14, 28);                      /* iron vault door */
    for (var b = 0; b < 3; b++) { R(g, IR[2], 28, 36 + b * 8, 14, 2); R(g, IR[0], 28, 38 + b * 8, 14, 1); }
    R(g, GD[2], 33, 44, 4, 4); R(g, GD[3], 33, 44, 4, 1); P(g, '#14100c', 35, 46);                                 /* lock */
    R(g, '#f4f7ff', 31, 24, 8, 6); P(g, '#14100c', 32, 26); P(g, '#14100c', 37, 26); R(g, '#f4f7ff', 33, 30, 4, 1);   /* skull plaque */
    /* crossed cutlasses + flintlock, left & right of the door */
    [[10, 1], [54, -1]].forEach(function (p) {
      line(g, IR[3], p[0], 26, p[0] + 10 * p[1], 44); line(g, IR[3], p[0] + 10 * p[1], 26, p[0], 44);
      R(g, GD[2], p[0] + 4 * p[1], 33, 2, 2);
    });
    R(g, WD[2], 8, 46, 12, 3); R(g, IR[2], 18, 45, 4, 2); R(g, WD[2], 50, 46, 12, 3); R(g, IR[2], 48, 45, 4, 2);
    lantern(g, 6, 22); lantern(g, 60, 22);
  }
  function bakeStairs(g) {                     /* Spectral Grotto staircase 44x30 (glow is animated at draw time) */
    R(g, ST[0], 2, 4, 40, 24); R(g, '#06101a', 4, 6, 36, 20);
    for (var i = 0; i < 6; i++) {
      var w = 34 - i * 4;
      R(g, i & 1 ? ST[2] : ST[3], 5 + i * 2, 7 + i * 3, w, 2); R(g, ST[1], 5 + i * 2, 9 + i * 3, w, 1);
    }
    R(g, ST[2], 0, 2, 4, 26); R(g, ST[2], 40, 2, 4, 26); R(g, ST[3], 0, 2, 4, 2); R(g, ST[3], 40, 2, 4, 2);
  }
  function bakeBanquet(g) {                    /* banquet table with cloth, goblets, roast 76x30 */
    R(g, WD[1], 6, 18, 4, 10); R(g, WD[1], 66, 18, 4, 10); R(g, WD[0], 5, 27, 6, 2); R(g, WD[0], 65, 27, 6, 2);
    R(g, WD[0], 2, 10, 72, 10); R(g, RD[2], 3, 10, 70, 8); R(g, RD[3], 3, 10, 70, 1);
    for (var f = 0; f < 18; f++) { R(g, f & 1 ? RD[1] : GD[2], 3 + f * 4, 18, 3, 3); }
    R(g, GD[2], 10, 4, 3, 6); R(g, GD[3], 10, 4, 3, 1); R(g, GD[2], 18, 5, 3, 5); R(g, GD[2], 52, 4, 3, 6); R(g, GD[2], 60, 5, 3, 5);
    R(g, '#8a4a22', 28, 3, 20, 7); R(g, '#c97a3a', 29, 3, 18, 4); dith(g, '#e0a35a', 30, 3, 14, 2, 0); R(g, '#f4f7ff', 27, 6, 3, 3); R(g, '#f4f7ff', 46, 6, 3, 3);
    R(g, GR[2], 40, 2, 6, 3); R(g, RD[3], 24, 7, 3, 3);
  }

  /* ================================================================ K-11 — GLORIOUS SEA DOG HALL
     A stacked, inverted galleon hull on X-braced stilts: crimson awnings, stained glass, a
     walkable door at the foot and a crew-hoard vault under the stern. */
  function bakeSeaDogHall(g, W, H) {
    var cx = 105, base = 188;
    /* contact shadow: two hard dithered tones, never a soft ellipse */
    dith(g, '#1a1008', 18, base - 4, 174, 4, 0);
    dith(g, '#2b1a0c', 28, base - 2, 154, 3, 1);
    /* X-braced timber stilts */
    [34, 66, 104, 142, 174].forEach(function (sx, si) {
      R(g, WD[0], sx - 3, 126, 7, 62); R(g, WD[2], sx - 2, 126, 4, 62); R(g, WD[3], sx - 2, 126, 1, 60);
      R(g, WD[0], sx - 5, base - 2, 11, 3);
      if (si < 4) {
        line(g, WD[1], sx + 2, 132, sx + 30, 180); line(g, WD[3], sx + 3, 132, sx + 31, 180);
        line(g, WD[1], sx + 30, 132, sx + 2, 180); line(g, WD[3], sx + 31, 132, sx + 3, 180);
        R(g, IR[1], sx + 14, 154, 4, 4);
      }
    });
    /* lower inverted hull: broad sheer, tapered keel, barnacled waterline */
    for (var y = 92; y <= 132; y++) {
      var u = (y - 92) / 40, half = Math.round(82 - u * 24);
      for (var x = cx - half; x <= cx + half; x++) {
        var v = (x - (cx - half)) / (half * 2);
        var c = v < 0.10 ? WD[3] : v < 0.34 ? WD[2] : v < 0.72 ? WD[1] : WD[0];
        if (y % 7 === 0) c = WD[0];
        if (y % 7 === 1) c = WD[2];
        if (y % 6 === 3) c = WD[1];
        if ((x * 5 + y * 3) % 37 === 0) c = WD[0];
        R(g, c, x, y, 1, 1);
      }
      R(g, WD[0], cx - half, y, 1, 1); R(g, WD[0], cx + half, y, 1, 1);
    }
    R(g, WD[0], cx - 82, 92, 164, 2); R(g, WD[3], cx - 80, 92, 160, 1);
    /* keel band and iron bolts */
    R(g, IR[1], cx - 58, 129, 116, 3); R(g, IR[2], cx - 56, 129, 112, 1);
    for (var b = 0; b < 9; b++) P(g, IR[3], cx - 52 + b * 13, 130);
    /* curved hull ribs, iron bands and gun ports: the lower storey reads as a ship, not a box */
    for (var hr = 0; hr < 7; hr++) {
      var hx = cx - 72 + hr * 24;
      line(g, WD[0], hx, 96, hx + (hr < 3 ? -6 : 6), 128);
      line(g, WD[3], hx + 1, 98, hx + (hr < 3 ? -5 : 7), 126);
    }
    R(g, IR[1], cx - 78, 108, 156, 2); R(g, IR[2], cx - 76, 108, 152, 1);
    [cx - 56, cx - 24, cx + 24, cx + 56].forEach(function (gx) {
      R(g, '#0c0805', gx - 5, 114, 11, 8); R(g, IR[1], gx - 4, 115, 9, 6); R(g, '#2b2b30', gx - 2, 117, 5, 3); P(g, IR[3], gx - 1, 117);
    });
    /* bowsprit, figurehead, stern gallery and stern lantern */
    line(g, WD[0], cx + 68, 66, cx + 128, 28); line(g, WD[3], cx + 68, 65, cx + 128, 27);
    line(g, CV[1], cx + 128, 28, cx + 96, 12); line(g, CV[1], cx + 128, 28, cx + 150, 54);
    R(g, WD[1], cx + 124, 24, 9, 5); R(g, WD[3], cx + 124, 24, 9, 1);
    R(g, GD[1], cx + 128, 22, 7, 7); R(g, GD[3], cx + 130, 24, 3, 3); P(g, '#14100c', cx + 132, 25);
    R(g, WD[0], cx - 94, 96, 24, 34); R(g, WD[2], cx - 92, 98, 20, 30);
    for (var sw = 0; sw < 3; sw++) { R(g, WD[0], cx - 88, 102 + sw * 9, 12, 7); R(g, GD[1], cx - 87, 103 + sw * 9, 10, 5); R(g, GD[3], cx - 86, 104 + sw * 9, 4, 2); }
    R(g, WD[3], cx - 94, 96, 24, 1); R(g, WD[0], cx - 94, 128, 24, 2);
    R(g, IR[1], cx - 92, 74, 2, 18); R(g, GD[1], cx - 96, 90, 10, 12); R(g, GD[3], cx - 94, 92, 6, 8);
    dith(g, '#4a2a0a', cx - 100, 88, 18, 16, 2);
    /* crimson awnings over the lower gun deck */
    [cx - 66, cx - 22, cx + 22, cx + 66].forEach(function (ax0) {
      for (var aj = 0; aj < 7; aj++) R(g, aj < 2 ? RD[3] : aj < 5 ? RD[2] : RD[1], ax0 - 14 + aj, 98 + aj, 28 - aj * 2, 1);
      R(g, RD[0], ax0 - 14, 105, 28, 1);
    });
    /* lower deck windows and the walk-in door */
    [42, 68, 142, 168].forEach(function (wx) {
      R(g, WD[0], wx - 1, 104, 16, 14); R(g, GD[1], wx, 105, 14, 12); R(g, GD[3], wx + 1, 106, 12, 4);
      R(g, WD[1], wx + 6, 105, 1, 12); R(g, WD[1], wx, 111, 14, 1);
    });
    R(g, WD[0], cx - 22, 112, 44, 78); R(g, WD[1], cx - 20, 114, 40, 76);
    R(g, '#241812', cx - 17, 116, 34, 74); R(g, WD[2], cx - 15, 118, 30, 72);
    R(g, WD[0], cx - 1, 118, 2, 72); R(g, GD[2], cx - 6, 146, 3, 3); R(g, GD[2], cx + 3, 146, 3, 3);
    R(g, WD[3], cx - 20, 112, 40, 2);
    /* middle storey: timber gallery with crimson awnings */
    planks(g, cx - 66, 58, 132, 34, WD);
    for (var px = cx - 66; px < cx + 66; px += 22) R(g, WD[0], px, 58, 2, 34);
    R(g, WD[0], cx - 70, 90, 140, 3); R(g, WD[3], cx - 68, 90, 136, 1);
    for (var rl = cx - 62; rl < cx + 62; rl += 8) R(g, WD[2], rl, 86, 2, 5);
    R(g, WD[3], cx - 64, 85, 128, 1);
    /* crimson awnings over the gallery */
    for (var aw = 0; aw < 4; aw++) {
      var ax0 = cx - 62 + aw * 32;
      for (var aj = 0; aj < 8; aj++) R(g, aj < 2 ? RD[3] : aj < 5 ? RD[2] : RD[1], ax0 + aj, 54 + aj, 28 - aj * 2, 1);
      R(g, RD[0], ax0, 62, 28, 1);
    }
    /* stained glass and lit windows */
    stained(g, cx - 50, 64, 12, 16); stained(g, cx + 38, 64, 12, 16);
    windowLit(g, cx - 22, 66, 12, 12, '#ffcf6a'); windowLit(g, cx + 10, 66, 12, 12, '#ffcf6a');
    /* upper storey: narrow wheelhouse with a steep roof */
    planks(g, cx - 42, 30, 84, 28, WD);
    for (var ux = cx - 42; ux < cx + 42; ux += 18) R(g, WD[0], ux, 30, 2, 28);
    R(g, WD[0], cx - 46, 56, 92, 3); R(g, WD[3], cx - 44, 56, 88, 1);
    roof(g, cx - 50, 8, 100, 24, SL); R(g, SL[0], cx - 50, 31, 100, 1);
    stained(g, cx - 7, 34, 14, 12);
    windowLit(g, cx - 32, 36, 10, 9); windowLit(g, cx + 22, 36, 10, 9);
    /* two masts, crossyards, rigging and crimson banners */
    R(g, WD[0], cx - 2, 0, 4, 34); R(g, WD[3], cx - 1, 0, 1, 34);
    R(g, WD[1], cx - 8, 4, 16, 3); R(g, WD[3], cx - 7, 4, 14, 1);
    R(g, WD[0], cx + 28, 8, 3, 26); R(g, WD[3], cx + 29, 8, 1, 26);
    R(g, WD[1], cx + 22, 12, 15, 2); R(g, WD[3], cx + 23, 12, 13, 1);
    line(g, CV[1], cx + 30, 10, cx + 68, 66); line(g, CV[1], cx + 30, 10, cx - 2, 0);
    line(g, CV[1], cx - 2, 0, cx - 94, 96); line(g, CV[1], cx + 30, 8, cx + 94, 92);
    /* ship's wheel on the upper gallery */
    R(g, WD[0], cx + 54, 46, 12, 2); R(g, WD[1], cx + 58, 40, 2, 12); R(g, WD[2], cx + 56, 42, 6, 1); R(g, WD[2], cx + 56, 49, 6, 1);
    for (var bn = 0; bn < 2; bn++) {
      var bx = bn ? cx + 46 : cx - 58;
      R(g, IR[1], bx, 12, 2, 34); R(g, IR[2], bx, 12, 1, 34);
      for (var bj = 0; bj < 24; bj++) R(g, bj % 5 === 0 ? RD[1] : RD[2], bx + 2, 14 + bj, 16 - (bj > 16 ? (bj - 16) : 0), 1);
      R(g, RD[3], bx + 2, 14, 16, 1); R(g, GD[2], bx + 7, 20, 5, 5); R(g, GD[3], bx + 8, 21, 3, 3);
    }
    /* hoist beam and hanging cargo */
    R(g, WD[0], cx + 58, 40, 34, 3); R(g, WD[3], cx + 58, 40, 34, 1);
    line(g, CV[1], cx + 88, 42, cx + 88, 70); R(g, IR[2], cx + 86, 68, 5, 4);
    R(g, WD[1], cx + 78, 72, 20, 14); R(g, WD[3], cx + 78, 72, 20, 1); R(g, IR[1], cx + 78, 78, 20, 2);
    /* a few gulls and a warm lantern */
    R(g, '#e8e4d0', 24, 18, 4, 1); R(g, '#e8e4d0', 29, 20, 3, 1);
    lantern(g, cx - 76, 72);
  }
  reg('sd_hall', 250, 190, 105, 190, bakeSeaDogHall);

  /* ================================================================ K-11 — PALE LIMESTONE PEAK
     A towering, faceted white rock with a navigable arch cut through its eastern foot. */
  function bakeSeaDogPeak(g, W, H) {
    var cx = 120, base = 296;
    var LS = ['#6e6858', '#a8a08c', '#d4ccb8', '#f0ead8'];
    dith(g, '#1a1814', 20, base - 5, 200, 5, 0);
    dith(g, '#2b2820', 34, base - 3, 172, 4, 1);
    /* broad base */
    for (var y = 236; y < base; y++) {
      var u = (y - 236) / (base - 236), half = Math.round(88 + u * 28);
      for (var x = cx - half; x <= cx + half; x++) {
        var v = (x - (cx - half)) / (half * 2);
        var c = v < 0.12 ? LS[3] : v < 0.42 ? LS[2] : v < 0.78 ? LS[1] : LS[0];
        if ((x * 7 + y * 5) % 41 === 0) c = LS[0];
        if (y % 17 === 0) c = LS[1];
        R(g, c, x, y, 1, 1);
      }
      R(g, LS[0], cx - half, y, 1, 1); R(g, LS[0], cx + half, y, 1, 1);
    }
    /* the spire: a jagged white needle with stepped facets */
    for (var yy = 18; yy < 250; yy++) {
      var t = (yy - 18) / 232;
      var hw = Math.round(10 + t * 58 + Math.sin(yy * 0.11) * 4);
      var lean = Math.round(Math.sin(yy * 0.045) * 7);
      for (var xx = -hw; xx <= hw; xx++) {
        var vv = (xx + hw) / (hw * 2);
        var cc = vv < 0.16 ? LS[3] : vv < 0.48 ? LS[2] : vv < 0.82 ? LS[1] : LS[0];
        if (yy % 19 === 0) cc = LS[1];
        if (yy % 19 === 1) cc = LS[3];
        if ((xx * 3 + yy * 7) % 53 === 0) cc = LS[0];
        R(g, cc, cx + xx + lean, yy, 1, 1);
      }
      R(g, LS[0], cx - hw + lean, yy, 1, 1); R(g, LS[0], cx + hw + lean, yy, 1, 1);
    }
    /* dark strata cracks and mossy ledges */
    for (var s = 0; s < 7; s++) {
      var sy = 48 + s * 27, sx = cx - 34 + (s % 3) * 18;
      line(g, LS[0], sx, sy, sx + 34, sy + 4); line(g, LS[1], sx + 2, sy + 1, sx + 30, sy + 4);
      if (s % 2 === 0) R(g, GR[1], sx + 8, sy + 5, 12, 2);
    }
    /* navigable arch through the eastern foot: a black throat with a pale rim */
    for (var ay = 238; ay < 292; ay++) {
      var ah = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((ay - 292) / 54, 2))) * 34);
      if (ah < 1) continue;
      for (var ax = cx + 48 - ah; ax <= cx + 48 + ah; ax++) {
        var edge = ah - Math.abs(ax - (cx + 48));
        R(g, edge < 3 ? LS[3] : (ay > 276 ? '#0a141b' : '#101820'), ax, ay, 1, 1);
      }
    }
    for (var ar = 0; ar < 10; ar++) R(g, LS[2], cx + 14 + ar * 7, 234, 7, 4);
    /* surf and wet band */
    for (var wx = 28; wx < 212; wx += 4) R(g, (wx & 4) ? '#a9e4f2' : '#7ac8dc', wx, base - 2 + (wx % 3), 3, 1);
    dith(g, '#7ac8dc', 30, base - 8, 180, 4, 2);
  }
  reg('sd_peak', 240, 300, 120, 300, bakeSeaDogPeak);

  /* the detached north-east rock needle: a sleek pale triangle, no pier */
  function bakeSeaDogNeedle(g, W, H) {
    var cx = 55, base = 184;
    var LS = ['#6e6858', '#a8a08c', '#d4ccb8', '#f0ead8'];
    dith(g, '#1a1814', 12, base - 4, 86, 4, 0);
    for (var y = 12; y < base; y++) {
      var t = (y - 12) / (base - 12);
      /* concave, stepped profile: broad sheer foot, narrow jagged crown */
      var half = Math.round(4 + Math.pow(t, 0.45) * 40 + Math.sin(y * 0.19) * 3);
      if (y % 27 < 3) half -= 4;
      var lean = Math.round(Math.sin(y * 0.05) * 3);
      for (var x = -half; x <= half; x++) {
        var v = (x + half) / (half * 2);
        var c = v < 0.12 ? LS[3] : v < 0.34 ? LS[2] : v < 0.66 ? LS[1] : LS[0];
        if (y % 31 === 0) c = LS[1];
        if (v > 0.66 && (x + y) % 7 === 0) c = '#5b5548';
        if (Math.abs(x - Math.round(half * 0.12)) < 1 && y > 40) c = LS[0];
        if (Math.abs(x + Math.round(half * 0.34)) < 1 && y > 60) c = LS[1];
        if ((x * 5 + y * 3) % 37 === 0) c = LS[0];
        if ((x * 3 + y * 5) % 31 === 0) c = LS[0];
        R(g, c, cx + x + lean, y, 1, 1);
      }
      R(g, LS[0], cx - half + lean, y, 1, 1); R(g, LS[0], cx + half + lean, y, 1, 1);
    }
    for (var s = 0; s < 4; s++) {
      var sy = 42 + s * 31, sx = cx - 18 + (s % 2) * 10;
      line(g, LS[0], sx, sy, sx + 22, sy + 3);
      if (s % 2 === 0) R(g, GR[1], sx + 5, sy + 4, 8, 2);
    }
    for (var wx = 12; wx < 100; wx += 4) R(g, (wx & 4) ? '#a9e4f2' : '#7ac8dc', wx, base - 2 + (wx % 3), 3, 1);
  }
  reg('sd_needle', 110, 190, 55, 190, bakeSeaDogNeedle);

  reg('hall1', 110, 76, 55, 76, bakeHall1);
  reg('hall2', 150, 104, 75, 104, bakeHall2);
  reg('hall3', 178, 136, 89, 136, bakeHall3);
  reg('kit_stage', 72, 46, 36, 46, bakeStage);
  reg('kit_war', 52, 34, 26, 34, bakeWar);
  reg('kit_hearth', 76, 56, 38, 56, bakeHearth);
  reg('kit_vault', 70, 62, 35, 62, bakeVault);
  reg('kit_stairs', 44, 30, 22, 30, bakeStairs);
  reg('banquet', 76, 30, 38, 30, bakeBanquet);

  window.Hideout = { poly: poly };

  /* ================================================================ WORLD INTEGRATION */
  var KITSPOT = {                                  /* offsets from the hall; findWalkable snaps them onto land */
    stage: { art: 'kit_stage', dx: -118, dy: 44 }, range: { art: 'kit_war', dx: 104, dy: 52 },
    kitchen: { art: 'kit_hearth', dx: -96, dy: 96 }, lanterns: { art: 'kit_vault', dx: 136, dy: 4 }
  };
  var cache = null;
  function hideoutLm() {
    var l = (window.World && World.landmarks) || [];
    for (var i = 0; i < l.length; i++) if (l[i].type === 'tavern' && l[i].island === 'seadog') return l[i];
    return null;
  }
  function layout(lm) {
    if (cache && cache.lm === lm) return cache;
    cache = { lm: lm, pos: {} };
    Object.keys(KITSPOT).forEach(function (k) { var q = KITSPOT[k]; var w = World.findWalkable(lm.x + q.dx, lm.y + q.dy, 60); cache.pos[k] = { x: w.x, y: w.y }; });
    var b = World.findWalkable(lm.x + 22, lm.y + 44, 30); cache.pos.banquet = { x: b.x, y: b.y };
    cache.pos.stairs = { x: cache.pos.lanterns.x + 8, y: cache.pos.lanterns.y + 28 };
    return cache;
  }
  function tierNow() { return Math.max(1, Math.min(3, (window.Crew && Crew.S && Crew.S.hoardTier) || 1)); }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function stairsGlow(ctx, x, y, t) {
    for (var i = 0; i < 5; i++) {
      var ph = (t * 0.7 + i * 0.2) % 1, gx = x - 14 + i * 7 + Math.round(Math.sin(t * 2 + i) * 2), gy = y - 6 - Math.round(ph * 18);
      ctx.fillStyle = ph < 0.5 ? '#8ae0ea' : '#7a46b0';
      ctx.fillRect(gx, gy, 1 + (i & 1), 1 + (i & 1));
    }
    ctx.fillStyle = '#8ae0ea';
    for (var j = 0; j < 20; j++) for (var k = 0; k < 6; k++) if (((j + k + Math.floor(t * 3)) & 3) === 0) ctx.fillRect(x - 10 + j, y - 20 + k * 2, 1, 1);
  }
  function steam(ctx, x, y, t) {
    for (var i = 0; i < 5; i++) {
      var ph = (t * 0.8 + i * 0.21) % 1, sx = x + Math.round(Math.sin(t * 2 + i * 1.7) * 3) + i - 2, sy = y - Math.round(ph * 24);
      ctx.fillStyle = ph < 0.6 ? '#f4f7ff' : '#b0b0be'; ctx.fillRect(sx, sy, 2, 1); if (ph < 0.4) ctx.fillRect(sx + 1, sy - 1, 1, 1);
    }
  }
  Extras.world({
    actors: function (list, x0, y0, x1, y1) {
      var lm = hideoutLm(); if (!lm || !World.props) return;
      var tier = tierNow(), kit = (window.Crew && Crew.S && Crew.S.kit) || {};
      /* swap the hideout tavern prop to match the tier */
      for (var i = 0; i < World.props.length; i++) { var p = World.props[i]; if (p.type === 'tavern' && Math.abs(p.x - lm.x) < 2 && Math.abs(p.y - lm.y) < 2) { p.art = (tier >= 3 || (window.Restoration && Restoration.stage && Restoration.stage() >= 4)) ? 'sd_hall' : 'hall' + tier; p.art2 = null; break; } }
      if (lm.x < x0 - 220 || lm.x > x1 + 220 || lm.y < y0 - 160 || lm.y > y1 + 160) return;
      var L = layout(lm);
      if (window.Restoration) Restoration.drawActors(list, x0, y0, x1, y1);   /* restored stages, stalls, decor */
      function add(key, art, anim) {
        var q = L.pos[key], a = PROP[art]; if (!q || !a) return;
        list.push({ type: 'field', x: q.x, y: q.y, a: { draw: function (ctx, t) {
          ctx.fillStyle = 'rgba(10,20,27,.22)'; ctx.fillRect(Math.round(q.x - a.ax + a.w * 0.12), Math.round(q.y - 3), Math.round(a.w * 0.76), 3);
          ctx.drawImage(a.c, Math.round(q.x - a.ax), Math.round(q.y - a.ay));
          if (anim) anim(ctx, Math.round(q.x), Math.round(q.y), t);
        } } });
      }
      if (tier >= 3) add('banquet', 'banquet');
      if (kit.stage) add('stage', 'kit_stage', function (ctx, x, y, t) {
        var f = Math.floor(t * 4) & 1; ctx.fillStyle = f ? '#ffd36b' : '#e0a93a';                  /* swaying lantern light + note puffs */
        ctx.fillRect(x - 24, y - 40, 2, 2); ctx.fillRect(x + 20, y - 40, 2, 2);
        var np = (t * 0.9) % 1; ctx.fillStyle = '#f4f7ff'; ctx.fillRect(x + 6 + Math.round(Math.sin(t * 5) * 3), y - 26 - Math.round(np * 20), 2, 2);
      });
      if (kit.range) add('range', 'kit_war', function (ctx, x, y, t) { ctx.fillStyle = Math.floor(t * 6) & 1 ? '#fff6c8' : '#ffd36b'; ctx.fillRect(x - 22, y - 28, 1, 2); });
      if (kit.kitchen) add('kitchen', 'kit_hearth', function (ctx, x, y, t) {
        steam(ctx, x - 22, y - 26, t); ctx.fillStyle = '#fff6c8'; if (Math.floor(t * 8) & 1) ctx.fillRect(x - 20 + (Math.floor(t * 8) % 5), y - 24, 1, 1);
        steam(ctx, x + 20, y - 40, t + 0.4);
      });
      if (kit.lanterns) { add('lanterns', 'kit_vault'); add('stairs', 'kit_stairs', function (ctx, x, y, t) { stairsGlow(ctx, x, y, t); }); }
    },
    action: function () {
      var lm = hideoutLm(); if (!lm || !window.Game || Game.g.mode !== 'foot') return null;
      if (window.Restoration) { var ra = Restoration.actions(); if (ra) return ra; }
      var kit = (window.Crew && Crew.S && Crew.S.kit) || {}; if (!kit.lanterns) return null;
      var L = layout(lm), q = L.pos.stairs, p = Game.g.player;
      if (Math.hypot(q.x - p.x, q.y - p.y) < 34) return { label: '[A] DESCEND THE SPECTRAL STAIRS', run: grotto };
      return null;
    }
  });
  /* The Spectral Grotto: a one-time haul + a ghostly cannon skin, then a lore line each visit. */
  function grotto() {
    var E = Extras.S(); E.town = E.town || { owned: {}, eq: {} };
    if (!E.town.grotto) {
      E.town.grotto = 1; E.town.owned.cn_ghost = 1;
      if (window.Crew) Crew.addPersonal(750);
      Extras.save();
      toast('SPECTRAL GROTTO: +750G AND GHOST-FIRE GUNS', 'gold');
    } else toast('THE DEAD KEEP THEIR HOARD HERE... NOTHING MORE TODAY', 'grey');
  }
  window.Hideout.layout = function () { var lm = hideoutLm(); return lm ? layout(lm) : null; };

})();
