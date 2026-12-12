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
  function shell(g, cx, yTop, h, halfTop, halfBot, k, seed) {        /* one curved galleon hull: wide rail, tapering belly, plank courses */
    for (var y = yTop; y < yTop + h; y++) {
      var u = (y - yTop) / h, half = Math.round(halfBot + (halfTop - halfBot) * Math.pow(Math.cos(u * Math.PI / 2), 0.7));
      for (var x = cx - half; x <= cx + half; x++) {
        var v = (x - (cx - half)) / (half * 2 || 1), c = v < 0.12 ? k[3] : v < 0.4 ? k[2] : v < 0.78 ? k[1] : k[0];
        var row = (y - yTop) % 6; if (row === 0) c = k[0]; else if (row === 1 && v < 0.78) c = k[3] === c ? c : k[2];
        if (((x * 7 + y * 3 + seed) % 41) === 0) c = k[0];
        if (u > 0.7 && ((x + y) & 1)) c = k[Math.max(0, k.indexOf(c) - 1)];
        P(g, c, x, y);
      }
      P(g, k[0], cx - half, y); P(g, k[0], cx + half, y);
    }
    R(g, k[0], cx - halfTop - 2, yTop - 1, halfTop * 2 + 5, 3); R(g, k[3], cx - halfTop, yTop - 1, halfTop * 2 + 1, 1);   /* gunwale */
  }
  function moss(g, x, y, w) { for (var i = 0; i < w; i += 2) { R(g, GR[1], x + i, y - 1 - ((i * 3) % 3), 2, 2 + ((i * 5) % 2)); P(g, GR[3], x + i, y - 2 - ((i * 3) % 3)); } }
  /* ================================================================ K-11 — THE GLORIOUS SEA DOG TAVERN
     A tall tower of stacked galleon hulls on X-braced stilts: lookout deck with mast and crimson pennants, a
     shingled dome cabin, a skirt roof, the porthole tier with crimson sail-awnings, the wrap balcony and the belly
     hull. Anchor = the balcony doorway at the top of the cliff stairs. */
  function drum(g, x0, y0, w, h, k) {                 /* round plank wall, lit from the left */
    for (var x = 0; x < w; x++) {
      var v = x / w, c = v < 0.16 ? k[3] : v < 0.55 ? k[2] : v < 0.86 ? k[1] : k[0];
      R(g, c, x0 + x, y0, 1, h);
      if (x % 4 === 0) R(g, v < 0.55 ? k[1] : k[0], x0 + x, y0, 1, h);
    }
    R(g, k[0], x0, y0 + h - 1, w, 1); R(g, k[3], x0, y0, w, 1);
  }
  function dome(g, cx, y0, rx, h, k) {                /* shingled dome roof */
    for (var j = 0; j < h; j++) {
      var f = (j + 1) / h, half = Math.round(rx * Math.sqrt(1 - (1 - f) * (1 - f)));
      for (var x = -half; x <= half; x++) {
        var v = (x + half) / (2 * half || 1), c = v < 0.3 ? k[3] : v < 0.66 ? k[2] : k[1];
        if (j % 3 === 0) c = k[0]; else if (((x + ((j / 3) | 0) * 2) & 3) === 0) c = k[1];
        P(g, c, cx + x, y0 + j);
      }
    }
  }
  function skirtRoof(g, x0t, x1t, x0b, x1b, y0, h, k) {
    for (var j = 0; j < h; j++) {
      var a = Math.round(x0t + (x0b - x0t) * j / h), b = Math.round(x1t + (x1b - x1t) * j / h);
      for (var x = a; x <= b; x++) {
        var v = (x - a) / (b - a || 1), c = v < 0.25 ? k[3] : v < 0.7 ? k[2] : k[1];
        if (j % 4 === 0) c = k[0]; else if (j % 4 === 3 && ((x + j) & 1)) c = k[1];
        P(g, c, x, y0 + j);
      }
    }
  }
  function fillPoly(g, pts, k) {                        /* crimson sail-cloth: lit left edge, shaded right, hem stripe */
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    for (var y = Math.floor(y0); y <= y1; y++) for (var x = Math.floor(x0); x <= x1; x++) {
      if (!inPoly(pts, x + 0.5, y + 0.5)) continue;
      var v = (x - x0) / (x1 - x0 || 1), c = v < 0.2 ? k[3] : v < 0.7 ? k[2] : k[1];
      if ((y - y0) % 7 === 5) c = k[1];
      if (v > 0.7 && ((x + y) & 1)) c = k[0];
      P(g, c, x, y);
    }
  }
  function bakeSeaDogHall(g, W, H) {
    /* mast, yard and pennants */
    R(g, WD[0], 94, 0, 7, 3); R(g, WD[0], 95, 2, 5, 92); R(g, WD[2], 96, 2, 3, 92); R(g, WD[3], 96, 2, 1, 90);
    R(g, WD[0], 78, 22, 38, 3); R(g, WD[3], 79, 22, 36, 1);
    fillPoly(g, [[101, 7], [128, 13], [101, 21]], RD);
    fillPoly(g, [[72, 25], [95, 26], [92, 42], [83, 35], [75, 44]], RD);
    line(g, WD[1], 80, 25, 60, 64); line(g, WD[1], 114, 25, 132, 64);
    /* lookout deck: a small hull with a rail, a deck house and a long brass-banded cannon */
    shell(g, 92, 74, 20, 42, 30, WD, 3);
    planks(g, 84, 56, 34, 14, WD); R(g, WD[0], 84, 55, 34, 2); windowLit(g, 104, 60, 6, 5);
    for (var rp = 52; rp < 134; rp += 5) { R(g, WD[1], rp, 66, 2, 8); R(g, WD[3], rp, 66, 1, 8); }
    R(g, WD[0], 50, 65, 86, 2); R(g, WD[3], 51, 65, 84, 1);
    R(g, IR[0], 36, 62, 30, 8); R(g, IR[1], 38, 63, 26, 6); R(g, IR[2], 40, 64, 22, 2); R(g, GD[2], 48, 63, 2, 6); R(g, GD[2], 58, 63, 2, 6); R(g, IR[0], 33, 61, 5, 10);
    barrel(g, 120, 58, 8, 11);
    /* spar with a hanging crimson banner */
    line(g, WD[0], 6, 103, 84, 98); line(g, WD[3], 6, 102, 84, 97); line(g, WD[0], 6, 104, 84, 99);
    fillPoly(g, [[11, 104], [27, 103], [27, 142], [19, 135], [11, 144]], RD);
    /* upper tier: plank drum under a shingled dome */
    drum(g, 50, 116, 84, 44, WD);
    dome(g, 92, 96, 45, 22, WD); R(g, WD[0], 46, 116, 92, 2);
    windowLit(g, 58, 128, 6, 10); windowLit(g, 74, 128, 6, 10); stained(g, 112, 126, 9, 12);
    R(g, WD[0], 91, 132, 12, 28); R(g, RD[1], 92, 134, 10, 26); R(g, RD[2], 93, 136, 4, 24); R(g, GD[2], 100, 146, 2, 2);
    /* side cabin on the cliff face */
    planks(g, 118, 132, 40, 42, WD); roof(g, 114, 118, 48, 15, WD, 3);
    windowLit(g, 126, 144, 6, 8); windowLit(g, 144, 144, 6, 8);
    /* ladder from the balcony to the lookout */
    line(g, WD[0], 104, 70, 106, 178); line(g, WD[0], 112, 70, 114, 178);
    for (var ld = 74; ld < 178; ld += 5) line(g, WD[3], 105, ld, 113, ld);
    /* skirt roof over the porthole tier */
    skirtRoof(g, 46, 140, 26, 160, 156, 20, WD);
    /* porthole tier, crimson sail-awnings and potted green */
    drum(g, 38, 176, 100, 34, WD);
    [52, 76, 100].forEach(function (px) { R(g, IR[0], px - 5, 185, 11, 11); R(g, GD[1], px - 4, 186, 9, 9); R(g, GLOW, px - 3, 187, 7, 7); dith(g, '#fff0b0', px - 3, 187, 7, 7, 1); R(g, WD[1], px, 187, 1, 7); });
    moss(g, 62, 188, 10); moss(g, 108, 186, 8); R(g, GR[1], 64, 188, 3, 14); R(g, GR[2], 65, 190, 1, 10);
    R(g, WD[0], 122, 184, 13, 26); R(g, '#8a4a22', 124, 186, 9, 24); dith(g, GD[2], 124, 186, 9, 10, 0); R(g, GD[2], 131, 198, 2, 2);
    fillPoly(g, [[22, 170], [58, 172], [53, 201], [41, 194], [30, 205]], RD);
    fillPoly(g, [[94, 172], [128, 170], [124, 201], [112, 194], [99, 203]], RD);
    /* wrap-around balcony */
    planks(g, 18, 208, 154, 9, WD);
    for (var bp = 20; bp < 170; bp += 6) { R(g, WD[1], bp, 201, 2, 7); R(g, WD[3], bp, 201, 1, 7); }
    R(g, WD[0], 17, 200, 156, 2); R(g, WD[3], 18, 200, 154, 1);
    lantern(g, 26, 190); lantern(g, 160, 190);
    /* belly hull with gunports */
    shell(g, 80, 218, 32, 56, 24, WD, 5);
    [52, 70, 90, 108].forEach(function (gx) { R(g, '#0c0805', gx - 4, 226, 8, 6); R(g, IR[1], gx - 3, 227, 6, 4); R(g, RD[1], gx - 4, 225, 8, 1); });
    R(g, IR[1], 30, 236, 100, 1);
    /* X-braced stilts down to the boardwalk */
    var posts = [66, 92, 118];
    posts.forEach(function (sx) { R(g, WD[0], sx - 3, 246, 7, 54); R(g, WD[2], sx - 2, 246, 4, 54); R(g, WD[3], sx - 2, 246, 1, 52); });
    [[66, 92], [92, 118]].forEach(function (pr) {
      for (var lv = 0; lv < 2; lv++) { var y0 = 250 + lv * 24, y1 = y0 + 22;
        line(g, WD[1], pr[0] + 3, y0, pr[1] - 3, y1); line(g, WD[3], pr[0] + 4, y0, pr[1] - 2, y1);
        line(g, WD[1], pr[1] - 3, y0, pr[0] + 3, y1); line(g, WD[3], pr[1] - 2, y0, pr[0] + 4, y1);
        R(g, WD[0], pr[0], y1, pr[1] - pr[0], 2); }
    });
    dith(g, '#1a1008', 58, 297, 68, 3, 0);
  }
  reg('sd_hall', 176, 300, 148, 219, bakeSeaDogHall);
  PROP.sd_hall.noShadow = true;

  /* the same tower before it is restored: mode 1 = derelict (stage 1), mode 2 = half-mended (stages 2-3).
     Bleached driftwood, faded crimson, dark or boarded openings, torn sails. */
  var FADE = ['#3a2422', '#5e3a34', '#80524a', '#a37466'];
  var HALL_OPEN = [[58, 128, 6, 10], [74, 128, 6, 10], [112, 126, 9, 12], [91, 132, 12, 28], [126, 144, 6, 8], [144, 144, 6, 8],
    [104, 60, 6, 5], [47, 185, 11, 11], [71, 185, 11, 11], [95, 185, 11, 11], [122, 184, 13, 26]];
  var HALL_SAILS = [[101, 7, 28, 15], [72, 25, 24, 20], [11, 103, 17, 42], [22, 170, 37, 36], [94, 170, 35, 34]];
  function hex(r, g2, b) { return '#' + ((1 << 24) | (r << 16) | (g2 << 8) | b).toString(16).slice(1); }
  function boardOver(g, x, y, w, h) {                  /* two nailed planks across an opening */
    var k = DW;
    for (var i = 0; i < 2; i++) {
      var by = y + Math.round(h * (i ? 0.62 : 0.22)) - 1;
      R(g, k[0], x - 2, by - 1, w + 4, 5); R(g, k[2], x - 1, by, w + 2, 3); R(g, k[3], x - 1, by, w + 2, 1);
      P(g, IR[2], x, by + 1); P(g, IR[2], x + w - 1, by + 1);
    }
    if (h > 14) { line(g, k[0], x, y + 1, x + w - 1, y + h - 2); line(g, k[2], x + 1, y + 1, x + w - 1, y + h - 3); }
  }
  function weatherHall(g, W, H, mode) {
    var img = g.getImageData(0, 0, W, H), d = img.data, map = {};
    if (mode === 1) { WD.forEach(function (c, i) { map[c] = DW[i]; }); RD.forEach(function (c, i) { map[c] = FADE[i]; }); }
    [GLOW, '#fff0b0', '#fff6c8', GD[2], GD[3]].forEach(function (c) { map[c] = mode === 1 ? '#241a14' : null; });
    for (var q = 0; q < d.length; q += 4) {
      if (d[q + 3] < 128) continue;
      var to = map[hex(d[q], d[q + 1], d[q + 2])]; if (!to) continue;
      d[q] = parseInt(to.substr(1, 2), 16); d[q + 1] = parseInt(to.substr(3, 2), 16); d[q + 2] = parseInt(to.substr(5, 2), 16);
    }
    g.putImageData(img, 0, 0);
    var r = 91; function rnd() { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }
    /* torn or patched sail-cloth */
    HALL_SAILS.forEach(function (sl) {
      for (var n = 0; n < (mode === 1 ? 9 : 3); n++) {
        var hx = sl[0] + Math.floor(rnd() * sl[2]), hy = sl[1] + Math.floor(sl[3] * (0.35 + rnd() * 0.65)), hw = 2 + Math.floor(rnd() * 4), hh = 2 + Math.floor(rnd() * 4);
        if (mode === 1) g.clearRect(hx, hy, hw, hh); else { R(g, CV[2], hx, hy, hw, hh); R(g, CV[1], hx, hy + hh - 1, hw, 1); }
      }
    });
    HALL_OPEN.forEach(function (o, i) { if (mode === 1 || i % 3 === 0) boardOver(g, o[0], o[1], o[2], o[3]); });
    if (mode === 1) {                                   /* barnacles and weed on the belly, a sprung plank on the balcony */
      moss(g, 40, 232, 16); moss(g, 96, 240, 14); moss(g, 70, 152, 8);
      R(g, DW[0], 60, 208, 10, 2); R(g, DW[0], 120, 210, 8, 3);
      for (var bn = 0; bn < 14; bn++) P(g, '#d8d1b5', 36 + Math.floor(rnd() * 90), 236 + Math.floor(rnd() * 12));
    }
  }
  reg('sd_hall_ruin', 176, 300, 148, 219, function (g, W, H) { bakeSeaDogHall(g, W, H); weatherHall(g, W, H, 1); });
  reg('sd_hall_mend', 176, 300, 148, 219, function (g, W, H) { bakeSeaDogHall(g, W, H); weatherHall(g, W, H, 2); });
  PROP.sd_hall_ruin.noShadow = true; PROP.sd_hall_mend.noShadow = true;

  /* any camp building before its unlock: weathered to grey driftwood with planks nailed across its face */
  function boarded(art) {
    var key = art + '_boarded', a = PROP[art];
    if (PROP[key] || !a) return PROP[key] ? key : art;
    var c = cv(a.w, a.h), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(a.c, 0, 0);
    var img = g.getImageData(0, 0, a.w, a.h), d = img.data;
    for (var q = 0; q < d.length; q += 4) {
      if (d[q + 3] < 128) continue;
      var lum = d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11, t = lum < 40 ? 0.35 : 0.72;
      var wr = lum * 0.86 + 18, wg = lum * 0.8 + 12, wb = lum * 0.68 + 6;
      /* quantise to four driftwood steps so it stays flat pixel art */
      wr = Math.round(wr / 24) * 24; wg = Math.round(wg / 24) * 24; wb = Math.round(wb / 24) * 24;
      d[q] = Math.min(255, Math.round(d[q] * (1 - t) + wr * t)); d[q + 1] = Math.min(255, Math.round(d[q + 1] * (1 - t) + wg * t)); d[q + 2] = Math.min(255, Math.round(d[q + 2] * (1 - t) + wb * t));
    }
    g.putImageData(img, 0, 0);
    var w = a.w, h = a.h, y0 = Math.round(h * 0.42), y1 = Math.round(h * 0.86), x0 = Math.round(w * 0.18), x1 = Math.round(w * 0.82);
    [[x0, y0, x1, y1], [x1, y0, x0, y1]].forEach(function (b) {
      for (var o = -1; o <= 1; o++) line(g, o ? DW[2] : DW[3], b[0], b[1] + o, b[2], b[3] + o);
      line(g, DW[0], b[0], b[1] + 2, b[2], b[3] + 2);
      P(g, IR[2], b[0] + (b[2] > b[0] ? 1 : -1), b[1]); P(g, IR[2], b[2] + (b[2] > b[0] ? -1 : 1), b[3]);
    });
    R(g, DW[0], x0 - 1, Math.round((y0 + y1) / 2) - 2, x1 - x0 + 2, 5); R(g, DW[2], x0, Math.round((y0 + y1) / 2) - 1, x1 - x0, 3); R(g, DW[3], x0, Math.round((y0 + y1) / 2) - 1, x1 - x0, 1);
    PROP[key] = { c: c, w: a.w, h: a.h, ax: a.ax, ay: a.ay };
    return key;
  }

  /* ================================================================ K-11 — TRACED LIMESTONE ROCKS
     Each rock is traced from the K-11 painting (window.K11TRACE, in picture pixels; one sprite pixel = SP picture
     pixels). Faceted planes in four cream tones, hard crevices, moss on the ledges and a surf line at the waterline. */
  var LS4 = ['#6f6a58', '#a39c84', '#d8d1b5', '#f7f2de'];
  function inPoly(pts, x, y) { var c = false; for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) { var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; }
  function facetRock(g, W, H, inside, seed, cell, shade) {
    var r = seed >>> 0; function rnd() { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }
    var gw = Math.ceil(W / cell) + 1, gh = Math.ceil(H / cell) + 1, n = gw * gh, sx = new Float32Array(n), sy = new Float32Array(n), sl = new Float32Array(n);
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) { var k = j * gw + i; sx[k] = (i + rnd()) * cell; sy[k] = (j + rnd()) * cell; }
    for (k = 0; k < n; k++) sl[k] = shade(sx[k], sy[k]) + (rnd() - 0.5) * 0.5;
    var id = new Int32Array(W * H).fill(-1), tone = new Int8Array(W * H).fill(-1);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      var ci = Math.floor(x / cell), cj = Math.floor(y / cell), best = 0, bd = 1e12;
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
        var ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue;
        var q = jj * gw + ii, dx = (x - sx[q]) * 1.5, dy = (y - sy[q]) * 0.62, dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = q; }
      }
      id[y * W + x] = best; tone[y * W + x] = Math.max(0, Math.min(3, Math.floor(sl[best] * 4)));
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var p = y * W + x; if (id[p] < 0) continue;
      var t = tone[p], rn = x + 1 < W ? p + 1 : -1, dn = y + 1 < H ? p + W : -1, ln = x > 0 ? p - 1 : -1, un = y > 0 ? p - W : -1;
      function edge(nq) { return nq >= 0 && id[nq] >= 0 && id[nq] !== id[p] && (tone[nq] !== tone[p] || ((id[p] * 7 + id[nq] * 13) % 3) === 0); }
      var crack = edge(rn) || edge(dn);
      var bevel = (ln >= 0 && id[ln] >= 0 && id[ln] !== id[p]) || (un >= 0 && id[un] >= 0 && id[un] !== id[p]);
      if (crack) t = Math.max(0, t - (t === 3 ? 2 : 1));                 /* crisp crevice on the shadow side of every plane */
      else if (bevel) t = Math.min(3, t + 1);                            /* lit bevel on the upper-left lip */
      if (t === 2 && ((x + y) & 1) && (id[p] % 5 === 0)) t = 1;
      P(g, LS4[t], x, y);
    }
  }
  function mossTufts(g, W, H, inside, seed, n) {
    var r = seed; function rnd() { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }
    for (var i = 0; i < n; i++) { var x = Math.floor(rnd() * W), y = Math.floor(rnd() * H * 0.95); if (inside(x, y) && inside(x, y - 3) && inside(x + 4, y)) { R(g, GR[1], x, y - 1, 4, 2); R(g, GR[2], x + 1, y - 2, 2, 1); P(g, GR[3], x + 1, y - 2); } }
  }
  function mossPatch(g, inside, cx, cy, w, h) {
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2); if (dx * dx + dy * dy > 1) continue;
      var px = Math.round(cx - w / 2 + x), py = Math.round(cy - h / 2 + y); if (!inside(px, py)) continue;
      P(g, dy < -0.3 ? GR[3] : ((px + py) & 1) ? GR[2] : GR[1], px, py);
    }
  }
  function stairBand(g, a, b, w) {                     /* timber stair painted on the rock face */
    var dx = b[0] - a[0], dy = b[1] - a[1], n = Math.max(1, Math.round(Math.hypot(dx, dy) * 2)), ux = dx / n, uy = dy / n, l = Math.hypot(ux, uy) || 1, px = -uy / l, py = ux / l;
    for (var i = 0; i <= n; i++) for (var j = -w / 2; j <= w / 2; j += 0.5) {
      var e = Math.abs(j) > w / 2 - 1, step = Math.floor(i / 6) % 2;
      P(g, e ? WD[0] : (i % 6 === 0 ? WD[0] : step ? WD[2] : WD[3]), a[0] + ux * i + px * j, a[1] + uy * i + py * j);
    }
  }
  function foamLine(c, inside, ok) {                    /* light surf where the rock meets the water */
    var g = c.getContext('2d'), W = c.width, H = c.height;
    for (var y = 1; y < H; y++) for (var x = 0; x < W; x++) {
      if (inside(x, y) || !inside(x, y - 1) || !ok(x, y)) continue;
      R(g, '#e8fbff', x, y, 1, 1);
      if (y + 1 < H && !inside(x, y + 1) && (x & 1)) R(g, '#a9e4f2', x, y + 1, 1, 1);
    }
  }
  var K11T = window.K11TRACE, SPX = K11T ? K11T.SP : 2.5;
  function traced(name, poly, o) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    poly.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var bx0 = x0 - 6, by0 = y0 - 6, W = Math.ceil((x1 + 8 - bx0) / SPX), H = Math.ceil((y1 + 8 - by0) / SPX);
    var pts = poly.map(function (p) { return [(p[0] - bx0) / SPX, (p[1] - by0) / SPX]; });
    function pic(x, y) { return [bx0 + (x + 0.5) * SPX, by0 + (y + 0.5) * SPX]; }
    function spr(ox, oy) { return [(ox - bx0) / SPX, (oy - by0) / SPX]; }
    function inside(x, y) { if (x < 0 || y < 0 || x >= W || y >= H || !inPoly(pts, x + 0.5, y + 0.5)) return false; if (o.cut) { var q = pic(x, y); if (o.cut(q[0], q[1])) return false; } return true; }
    var s = K11T.sort[name];
    reg(name, W, H, Math.round((s[0] - bx0) / SPX), Math.round((s[1] - by0) / SPX), function (g) {
      facetRock(g, W, H, inside, o.seed, o.cell, function (x, y) { var q = pic(x, y); return o.shade(q[0], q[1]); });
      mossTufts(g, W, H, inside, o.seed + 3, o.moss || 10);
      (o.patches || []).forEach(function (m) { var q = spr(m[0], m[1]); mossPatch(g, inside, q[0], q[1], m[2] / SPX, m[3] / SPX); });
      if (o.extra) o.extra(g, spr);
    });
    PROP[name].noShadow = true;
    foamLine(PROP[name].c, inside, function (x, y) { var q = pic(x, y); return !(o.noFoam && o.noFoam(q[0], q[1])); });
  }
  function segD(px, py, l) { var dx = l[2] - l[0], dy = l[3] - l[1], u = Math.max(0, Math.min(1, ((px - l[0]) * dx + (py - l[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - l[0] - dx * u, py - l[1] - dy * u); }
  function k11Cut(ox, oy) {
    for (var i = 0; i < K11T.lanes.length; i++) if (segD(ox, oy, K11T.lanes[i]) < K11T.lanes[i][4]) return true;
    for (i = 0; i < K11T.laneRects.length; i++) { var r = K11T.laneRects[i]; if (ox >= r[0] && ox <= r[2] && oy >= r[1] && oy <= r[3]) return true; }
    return false;
  }
  if (K11T) {
    /* the grand peak: tavern shoulder, the summit, the sea-arch and its eastern leg in one rock */
    traced('sd_peak', K11T.rock, {
      seed: 71, cell: 20, moss: 26, cut: k11Cut,
      shade: function (ox, oy) {
        var L = 0.68 + (1 - oy / 1300) * 0.06;
        if (ox > 1300 + (oy - 68) * 0.06 && !(ox > 1440 && oy > 640)) L -= 0.30;   /* east face of the summit turned from the light */
        if (ox > 1440 && oy > 640) L -= 0.12;                              /* the arch's outer leg, half lit */
        if (ox > 1250 && ox < 1420 && oy > 700 && oy < 1010) L -= 0.34;    /* shadowed mouth of the arch */
        if (oy > 1160) L -= 0.10;
        return L;
      },
      noFoam: function (ox, oy) { return k11Cut(ox, oy + 4) || (ox > 1262 && ox < 1416 && oy < 905); },
      patches: [[745, 782, 70, 26], [1268, 800, 26, 14], [1200, 1090, 40, 16], [1540, 700, 30, 12], [1690, 800, 26, 12], [1000, 1220, 50, 18]],
      extra: function (g, spr) {
        stairBand(g, spr(1068, 945), spr(1150, 848), 8); stairBand(g, spr(1150, 848), spr(1112, 792), 8);
        stairBand(g, spr(1112, 792), spr(1228, 735), 8); stairBand(g, spr(1228, 735), spr(1095, 655), 8);
      }
    });
    traced('sd_isle_w', K11T.west, { seed: 21, cell: 15, moss: 8, patches: [[350, 640, 36, 14], [420, 690, 30, 12]],
      shade: function (ox) { return 0.80 - Math.max(0, ox - 470) / 80 * 0.30; } });
    traced('sd_isle_s', K11T.south, { seed: 33, cell: 15, moss: 30, patches: [[830, 1400, 50, 18], [760, 1470, 40, 16], [700, 1540, 30, 14], [880, 1350, 30, 12]],
      shade: function (ox, oy) { return 0.80 - Math.max(0, ox - 880) / 90 * 0.26 - Math.max(0, oy - 1560) / 100 * 0.1; } });
    traced('sd_isle_se', K11T.se, { seed: 44, cell: 16, moss: 14, patches: [[1950, 1205, 40, 14], [1730, 1260, 30, 10]],
      shade: function (ox, oy) { return 0.82 - (oy - 1066) / 240 * 0.30; } });
    traced('sd_needle', K11T.needle, { seed: 55, cell: 14, moss: 3,
      shade: function (ox, oy) { return ox > 1818 + (oy - 228) * 0.1 ? 0.50 : 0.82; } });
  }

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
  /* K-11 camp dressing: the traced tower at every stage (derelict, mended, restored) and every camp building
     boarded up until its own unlock */
  var CAMP = null;
  function campDress(lm, tier) {
    var R0 = window.Restoration, st = (R0 && R0.stage) ? R0.stage() : 1;
    var deco = function (id) { return !!(R0 && R0.decorOwned && R0.decorOwned(id)); };
    if (!CAMP) {
      CAMP = [];
      var rules = {
        'LOOKOUT SCAFFOLDING': function (st, tier, deco) { return st >= 2 || tier >= 2; },
        'SHIPWRIGHT DRY-DOCK': function (st, tier, deco) { return st >= 3 || tier >= 2; },
        'CURIOSITIES MUSEUM WING': function (st, tier, deco) { return st >= 3 || tier >= 3; },
        'PET MONUMENT GARDEN': function (st, tier, deco) { return deco('pets'); },
        'CREW HOARD VAULT': function (st, tier, deco) { return deco('gold') || tier >= 3; },
        'SPECTRAL GROTTO': function (st, tier, deco) { return st >= 4 || tier >= 3; }
      };
      var pets = null;
      World.props.forEach(function (p) {
        if (p.type === 'tavern' && Math.abs(p.x - lm.x) < 2 && Math.abs(p.y - lm.y) < 2) CAMP.push({ p: p, hall: true });
        else if (p.name && rules[p.name] && Math.hypot(p.x - lm.x, p.y - lm.y) < 2400) { CAMP.push({ p: p, base: p.art, key: p.name }); if (p.name === 'PET MONUMENT GARDEN') pets = p; }
      });
      if (pets) World.props.forEach(function (p) { if (p.type === 'pillar' && Math.hypot(p.x - pets.x, p.y - pets.y) < 80) CAMP.push({ p: p, base: p.art, key: 'PET MONUMENT GARDEN' }); });
      CAMP.rules = rules;
    }
    CAMP.forEach(function (c) {
      if (c.hall) { c.p.art = (tier >= 3 || st >= 4) ? 'sd_hall' : (st >= 2 || tier >= 2) ? 'sd_hall_mend' : 'sd_hall_ruin'; c.p.art2 = null; return; }
      var open = CAMP.rules[c.key](st, tier, deco); c.p.art = open ? c.base : boarded(c.base); c.p.art2 = null;
    });
  }
  Extras.world({
    actors: function (list, x0, y0, x1, y1) {
      var lm = hideoutLm(); if (!lm || !World.props) return;
      var tier = tierNow(), kit = (window.Crew && Crew.S && Crew.S.kit) || {};
      /* swap the hideout tavern prop to match the tier */
      campDress(lm, tier);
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
