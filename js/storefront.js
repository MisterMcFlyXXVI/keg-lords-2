/* Keg Lords — outpost town art. Every storefront is baked from flat pixel rects with 4-tone ramps,
   dithered seams and a 1px dark outline pass. Registers Art.PROP entries (loaded right after art.js). */
(function () {
  'use strict';
  var PROP = Art.PROP;
  var OUT = '#14100c';
  var WD = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];            /* timber */
  var ST = ['#14141a', '#4a4a56', '#7a7a88', '#b0b0be'];            /* stone */
  var SAND = ['#6a5530', '#a88a52', '#d8c48a', '#f0e2b0'];
  var RED = ['#3a0f10', '#7a1f22', '#b3302e', '#e0594a'];
  var TEAL = ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'];
  var PLUM = ['#24102e', '#4a2670', '#7a46b0', '#b88ae6'];
  var GOLD = ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'];
  var GRN = ['#10301c', '#1f6b3a', '#2f8f4e', '#7ad86a'];
  var CREAM = ['#8a7a5a', '#c9b99a', '#e8dcc0', '#fdf6e3'];

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  function dith(g, col, x, y, w, h, ph) { g.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1); }
  function outline(c) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, out = new Uint8ClampedArray(d.length);
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      if (d[i + 3] < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) { out[i] = 20; out[i + 1] = 16; out[i + 2] = 12; out[i + 3] = 255; }
    }
    for (var k = 0; k < d.length; k++) if (out[k + 3] === 255 && k % 4 === 0) { d[k] = out[k]; d[k + 1] = out[k + 1]; d[k + 2] = out[k + 2]; d[k + 3] = 255; }
    g.putImageData(id, 0, 0);
  }
  function reg(name, w, h, ax, ay, draw, frame) {
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    draw(g, frame || 0, w, h); outline(c);
    PROP[name] = { c: c, w: w, h: h, ax: ax, ay: ay };
  }
  /* ---------- reusable pieces ---------- */
  function planks(g, x, y, w, h, k) {
    k = k || WD; R(g, k[2], x, y, w, h);
    for (var i = 0; i < w; i += 6) R(g, k[1], x + i, y, 1, h);
    for (var j = 0; j < h; j += 7) { R(g, k[1], x, y + j, w, 1); R(g, k[3], x + 2, y + j + 1, w - 4 > 0 ? Math.min(3, w) : 1, 1); }
    R(g, k[3], x, y, w, 1); dith(g, k[1], x, y + h - 4, w, 3, 0); R(g, k[0], x, y + h - 1, w, 1);
  }
  function stones(g, x, y, w, h) {
    R(g, ST[1], x, y, w, h);
    for (var j = 0, r = 0; j < h; j += 6, r++) for (var i = -(r & 1) * 5; i < w; i += 10) {
      var sx = Math.max(0, i), sw = Math.min(9, w - sx, i + 9 - sx); if (sw <= 0) continue;
      R(g, ST[2], x + sx, y + j, sw, 5); R(g, ST[3], x + sx, y + j, sw, 1); R(g, ST[1], x + sx, y + j + 4, sw, 1);
      if ((i + j) % 3 === 0) R(g, ST[0], x + sx + 2, y + j + 2, 2, 1);
    }
  }
  function gable(g, cx, top, hw, rows, k, tile) {
    for (var r = 0; r < rows; r++) {
      var w = Math.round(hw * (r + 1) / rows), y = top + r * 3;
      for (var x = -w; x <= w; x++) { var odd = (Math.floor((x + w) / (tile || 5)) + r) & 1; R(g, odd ? k[2] : k[1], cx + x, y, 1, 3); }
      R(g, k[3], cx - w, y, w * 2 + 1, 1); R(g, k[0], cx - w, y + 2, w * 2 + 1, 1);
    }
  }
  function shedRoof(g, x, y, w, rows, k) { for (var r = 0; r < rows; r++) { for (var i = 0; i < w; i += 5) R(g, ((i / 5 | 0) + r) & 1 ? k[2] : k[1], x + i, y + r * 3, Math.min(5, w - i), 3); R(g, k[3], x, y + r * 3, w, 1); R(g, k[0], x, y + r * 3 + 2, w, 1); } }
  function awning(g, x, y, w, h, a, b) {
    for (var i = 0; i < w; i += 6) { var c = (i / 6 | 0) & 1 ? b : a; R(g, c[2], x + i, y, Math.min(6, w - i), h); R(g, c[3], x + i, y, 1, h); R(g, c[1], x + i + 5, y, 1, h); R(g, c[2], x + i + 1, y + h, Math.min(4, w - i - 1), 2); R(g, c[1], x + i + 1, y + h + 2, Math.min(4, w - i - 1), 1); }
    R(g, a[3], x, y, w, 1); R(g, a[0], x, y + h - 1, w, 1);
  }
  function window2(g, x, y, w, h, glow) {
    R(g, WD[0], x - 1, y - 1, w + 2, h + 2); R(g, glow ? '#ffb23a' : '#2a4a5a', x, y, w, h); R(g, glow ? '#ffe08a' : '#4a7a8a', x, y, w, 2);
    if (glow) dith(g, '#ff8a1a', x, y + h - 3, w, 3, 1);
    R(g, WD[1], x + (w >> 1), y, 1, h); R(g, WD[1], x, y + (h >> 1), w, 1);
  }
  function lantern(g, x, y, glow) { R(g, WD[0], x, y - 3, 1, 3); R(g, GOLD[1], x - 2, y, 5, 1); R(g, '#ffe08a', x - 1, y + 1, 3, 4); R(g, glow ? '#ff9a2a' : GOLD[2], x - 1, y + 3, 3, 2); R(g, GOLD[1], x - 2, y + 5, 5, 1); R(g, GOLD[3], x, y + 1, 1, 1); }
  function barrel(g, x, y, w, h, band) {
    R(g, WD[0], x, y, w, h); R(g, WD[2], x + 1, y + 1, w - 2, h - 2); R(g, WD[3], x + 1, y + 1, 2, h - 2); R(g, WD[1], x + w - 3, y + 1, 2, h - 2);
    R(g, band || '#6c757d', x, y + 2, w, 1); R(g, band || '#6c757d', x, y + h - 3, w, 1); R(g, WD[3], x + 1, y, w - 2, 1);
  }
  function crate(g, x, y, s) { R(g, WD[0], x, y, s, s); R(g, WD[2], x + 1, y + 1, s - 2, s - 2); R(g, WD[3], x + 1, y + 1, s - 2, 1); R(g, WD[1], x + 1, y + (s >> 1), s - 2, 1); R(g, WD[1], x + (s >> 1), y + 1, 1, s - 2); }
  function cutlass(g, x, y, flip, len) { for (var i = 0; i < len; i++) { var yy = y + i, xx = x + (flip ? -1 : 1) * Math.round(i * 0.7); R(g, '#14100c', xx - 1, yy, 3, 1); R(g, i > len - 5 ? GOLD[2] : '#dbe6ea', xx, yy, 1, 1); } }
  function ground(g, w, h, y) { R(g, 'rgba(0,0,0,.28)', 3, y, w - 6, 4); }
  function sack(g, x, y) { R(g, WD[0], x, y + 2, 9, 8); R(g, CREAM[1], x + 1, y + 3, 7, 6); R(g, CREAM[3], x + 1, y + 3, 2, 5); R(g, WD[0], x + 2, y, 5, 3); R(g, CREAM[2], x + 3, y + 1, 3, 2); R(g, '#8a2a2a', x + 2, y + 3, 5, 1); }

  /* ===== The Shipwright: pier dockyard ===== */
  reg('dockyard', 104, 84, 52, 82, function (g) {
    ground(g, 104, 80, 79);
    /* plank pier */
    R(g, WD[0], 2, 66, 100, 14); planks(g, 3, 67, 98, 12);
    for (var p = 6; p < 100; p += 16) { R(g, WD[0], p, 78, 4, 4); R(g, WD[1], p + 1, 78, 2, 4); }
    /* shed with pitched roof */
    R(g, WD[0], 4, 34, 48, 34); planks(g, 5, 35, 46, 32);
    R(g, '#2a1a10', 14, 44, 28, 24); R(g, WD[1], 15, 45, 26, 22);
    R(g, WD[3], 15, 45, 26, 1); dith(g, WD[0], 15, 56, 26, 10, 0);
    [[16, 52], [30, 50]].forEach(function (s) { R(g, WD[3], s[0], s[1], 10, 2); R(g, WD[1], s[0], s[1] + 2, 10, 1); });  /* plank stacks */
    R(g, WD[1], 22, 38, 2, 8); R(g, '#9aa3ab', 21, 46, 4, 2);                                                         /* hoist hook */
    gable(g, 28, 14, 30, 7, RED, 5); R(g, WD[0], 26, 8, 4, 7); R(g, GOLD[2], 25, 6, 6, 2);
    R(g, WD[0], 4, 33, 48, 2);
    /* hanging sails on a spar */
    R(g, WD[0], 56, 14, 44, 3); R(g, WD[2], 57, 14, 42, 1);
    [[58, 12], [78, 15]].forEach(function (s, i) {
      var x = s[0], w = 18, h = 24 + i * 4;
      for (var j = 0; j < h; j++) { var sag = Math.round(Math.sin(j / h * 3.1) * 1.5); R(g, CREAM[2], x + sag, 16 + j, w, 1); R(g, CREAM[3], x + sag, 16 + j, 3, 1); R(g, CREAM[1], x + w - 4 + sag, 16 + j, 4, 1); }
      for (var q = 0; q < h; q += 6) R(g, CREAM[0], x, 18 + q, w, 1);
      R(g, i ? TEAL[2] : RED[2], x + 5, 24, 8, 8); R(g, '#fdf6e3', x + 8, 26, 2, 4);                                   /* painted patch */
      dith(g, CREAM[0], x, 16 + h - 4, w, 3, i);
    });
    R(g, WD[0], 62, 4, 4, 12); R(g, WD[2], 63, 4, 2, 12); R(g, '#c9a227', 61, 2, 6, 3); R(g, '#fff', 63, 3, 2, 1);
    /* stacked cannons */
    [[72, 60, 0], [84, 60, 0], [78, 54, 1]].forEach(function (c) { var x = c[0], y = c[1]; R(g, '#14141a', x, y, 14, 6); R(g, ST[1], x + 1, y + 1, 12, 4); R(g, ST[3], x + 1, y + 1, 12, 1); R(g, ST[0], x + 11, y + 1, 2, 4); R(g, '#e85d04', x + 12, y + 2, 1, 1); R(g, WD[2], x + 2, y + 5, 4, 2); });
    /* anchor + coiled rope + barrel */
    R(g, ST[0], 56, 56, 3, 14); R(g, ST[2], 57, 56, 1, 13); R(g, ST[0], 52, 58, 11, 3); R(g, ST[2], 53, 59, 9, 1); R(g, ST[0], 51, 66, 5, 3); R(g, ST[0], 59, 66, 5, 3); R(g, ST[2], 52, 67, 3, 1); R(g, ST[2], 60, 67, 3, 1); R(g, ST[0], 55, 54, 5, 3);
    for (var r = 0; r < 4; r++) { R(g, WD[0], 40 + r, 62 + r, 12 - r * 2, 2); R(g, CREAM[1], 41 + r, 62 + r, 10 - r * 2, 1); }
    barrel(g, 94, 60, 9, 12, '#6c757d'); barrel(g, 86, 66, 8, 10, '#6c757d');
    /* sign */
    R(g, WD[0], 40, 22, 14, 11); R(g, TEAL[1], 41, 23, 12, 9); R(g, TEAL[3], 41, 23, 12, 1);
    R(g, '#fdf6e3', 47, 24, 1, 6); R(g, '#fdf6e3', 45, 25, 5, 1); R(g, '#fdf6e3', 45, 29, 1, 1); R(g, '#fdf6e3', 49, 29, 1, 1); R(g, '#fdf6e3', 46, 30, 3, 1);
  });

  /* ===== Weaponsmith: timber-and-stone armory with a swinging crossed-blades sign (2 frames) ===== */
  function weaponsmith(g, f) {
    ground(g, 88, 78, 74);
    stones(g, 4, 46, 62, 28); R(g, ST[0], 4, 46, 62, 1);
    planks(g, 4, 24, 62, 22); for (var b = 10; b < 66; b += 16) { R(g, WD[1], b, 24, 3, 22); R(g, WD[3], b, 24, 1, 22); }
    R(g, WD[1], 4, 34, 62, 2); R(g, WD[3], 4, 34, 62, 1);
    gable(g, 35, 6, 34, 6, ST, 6); R(g, ST[0], 3, 23, 64, 2);
    /* chimney + smoke */
    R(g, ST[0], 54, 2, 9, 14); stonesMini(g, 55, 3, 7, 12); R(g, ST[3], 54, 2, 9, 1);
    var sm = f ? 2 : 0; [[57, -2], [60, -6]].forEach(function (s, i) { dith(g, i ? '#9aa3ab' : '#c8d0d6', s[0] + sm * (i + 1) * 0, s[1] + 4, 6, 3, i); });
    /* open shopfront with a weapon rack */
    R(g, '#1a1008', 12, 38, 34, 34); R(g, WD[0], 12, 36, 34, 3); R(g, WD[2], 12, 36, 34, 1);
    R(g, WD[1], 14, 40, 30, 3);
    for (var i = 0; i < 6; i++) { R(g, '#dbe6ea', 16 + i * 5, 42, 1, 14); R(g, GOLD[2], 15 + i * 5, 56, 3, 1); R(g, WD[0], 16 + i * 5, 57, 1, 3); }
    R(g, '#8a8a98', 16, 62, 26, 3); R(g, WD[0], 14, 64, 30, 3); R(g, WD[2], 14, 64, 30, 1);
    /* shield + anvil */
    R(g, WD[0], 48, 52, 14, 14); R(g, RED[2], 49, 53, 12, 12); R(g, RED[3], 49, 53, 12, 2); R(g, '#dbe6ea', 54, 54, 2, 10); R(g, '#dbe6ea', 50, 58, 10, 2);
    R(g, ST[0], 52, 64, 12, 3); R(g, ST[2], 53, 65, 10, 1); R(g, ST[0], 55, 67, 6, 5); R(g, ST[1], 56, 67, 4, 4);
    /* door + windows with glow */
    window2(g, 8, 28, 8, 6, true); window2(g, 56, 28, 8, 6, true);
    /* swinging sign on a bracket */
    R(g, WD[0], 66, 20, 18, 3); R(g, WD[2], 66, 20, 18, 1); R(g, WD[0], 66, 20, 3, 14);
    var sx = 71 + (f ? 1 : -1), sy = 24; R(g, WD[0], sx + 2, 23, 1, 3); R(g, WD[0], sx + 11, 23, 1, 3);
    R(g, WD[0], sx, sy + 2, 14, 16); R(g, WD[1], sx + 1, sy + 3, 12, 14); R(g, '#e8dcc0', sx + 2, sy + 4, 10, 12); R(g, '#fdf6e3', sx + 2, sy + 4, 10, 1);
    cutlass(g, sx + 3, sy + 5, false, 9); cutlass(g, sx + 10, sy + 5, true, 9);
    R(g, '#14100c', sx + 5, sy + 11, 4, 3); R(g, '#e0a93a', sx + 6, sy + 12, 2, 1);
    lantern(g, 4, 40, true);
  }
  function stonesMini(g, x, y, w, h) { R(g, ST[1], x, y, w, h); for (var j = 0; j < h; j += 4) { R(g, ST[2], x, y + j, w, 3); R(g, ST[0], x + 3, y + j, 1, 3); } }
  reg('weaponsmith', 88, 78, 40, 76, weaponsmith, 0);
  reg('weaponsmith2', 88, 78, 40, 76, weaponsmith, 1);

  /* ===== Equipment Outfitter: canvas-and-timber, brass lanterns, spyglasses and instruments ===== */
  reg('outfitter', 88, 62, 44, 60, function (g) {
    ground(g, 88, 58, 56);
    planks(g, 4, 20, 80, 38); R(g, WD[1], 4, 20, 80, 2);
    for (var p = 4; p < 84; p += 20) { R(g, WD[0], p, 20, 3, 38); R(g, WD[3], p + 1, 20, 1, 38); }
    /* flat timber deck roof (the Emporium loft sits on it) */
    R(g, WD[0], 0, 12, 88, 10); R(g, WD[2], 1, 13, 86, 7); R(g, WD[3], 1, 13, 86, 1); dith(g, WD[1], 1, 18, 86, 2, 0);
    for (var q = 0; q < 86; q += 8) R(g, WD[1], 1 + q, 14, 1, 6);
    /* canvas awning */
    awning(g, 8, 24, 72, 7, TEAL, CREAM);
    /* wide shop window + wares */
    R(g, WD[0], 12, 36, 64, 22); R(g, '#1a2a30', 13, 37, 62, 20); R(g, '#28444e', 13, 37, 62, 3);
    [[0, 'spy'], [1, 'compass'], [2, 'conc'], [3, 'drum'], [4, 'spy'], [5, 'lamp']].forEach(function (it, i) {
      var x = 16 + i * 10, y = 40;
      if (it[1] === 'spy') { R(g, WD[0], x, y + 6, 8, 3); R(g, GOLD[2], x + 1, y + 7, 6, 1); R(g, GOLD[1], x, y + 6, 2, 3); R(g, '#8ae0ea', x + 7, y + 6, 1, 3); R(g, GOLD[2], x + 3, y + 8, 2, 8); }
      else if (it[1] === 'compass') { R(g, GOLD[1], x, y + 4, 8, 8); R(g, '#fdf6e3', x + 1, y + 5, 6, 6); R(g, RED[2], x + 3, y + 6, 1, 3); R(g, '#1d6f8b', x + 3, y + 9, 1, 2); }
      else if (it[1] === 'conc') { R(g, WD[0], x - 1, y + 3, 10, 12); R(g, RED[2], x, y + 4, 8, 10); R(g, GOLD[2], x, y + 7, 8, 1); R(g, GOLD[2], x + 2, y + 10, 4, 1); R(g, '#14100c', x + 3, y + 5, 2, 1); }
      else if (it[1] === 'drum') { R(g, WD[0], x, y + 6, 9, 9); R(g, CREAM[2], x + 1, y + 7, 7, 3); R(g, RED[2], x + 1, y + 10, 7, 4); R(g, GOLD[2], x, y + 10, 9, 1); }
      else { lantern(g, x + 4, y + 2, false); R(g, GOLD[2], x + 2, y + 8, 5, 5); R(g, '#ffe08a', x + 3, y + 9, 3, 3); }
    });
    R(g, WD[1], 13, 56, 62, 2);
    /* hanging brass lanterns + a cluster of spyglasses by the door */
    lantern(g, 6, 33, true); lantern(g, 82, 33, true);
    R(g, WD[0], 42, 3, 3, 10);
    /* barrel + crates */
    barrel(g, 70, 48, 9, 11, GOLD[1]); crate(g, 60, 52, 7); crate(g, 2, 50, 8); crate(g, 7, 44, 7);
    /* sign board */
    R(g, WD[0], 28, 24, 32, 0); R(g, WD[0], 31, 0, 26, 12); R(g, TEAL[1], 32, 1, 24, 10); R(g, TEAL[3], 32, 1, 24, 1);
    R(g, '#fdf6e3', 36, 3, 1, 6); R(g, '#fdf6e3', 35, 2, 3, 1); R(g, GOLD[3], 41, 4, 12, 4); R(g, GOLD[1], 42, 5, 10, 2); R(g, '#8ae0ea', 52, 4, 2, 4);
  });

  /* ===== Emporium: ornate lantern-lit loft on stilts (sits above the Outfitter) ===== */
  reg('emporium', 92, 76, 46, 74, function (g) {
    ground(g, 92, 72, 70);
    /* stilts + stair */
    [[10, 54], [38, 54], [66, 54], [82, 54]].forEach(function (s) { R(g, WD[0], s[0], s[1], 4, 20); R(g, WD[2], s[0] + 1, s[1], 2, 20); R(g, WD[3], s[0] + 1, s[1], 1, 20); });
    R(g, WD[1], 10, 66, 76, 2);
    for (var s = 0; s < 8; s++) { R(g, WD[0], 82 + s, 46 + s * 3, 10 - s, 4); R(g, WD[3], 82 + s, 46 + s * 3, 10 - s, 1); R(g, WD[2], 83 + s, 47 + s * 3, 8 - s, 2); }
    /* loft floor + railing */
    R(g, WD[0], 2, 50, 86, 6); R(g, WD[2], 3, 51, 84, 4); R(g, WD[3], 3, 51, 84, 1); dith(g, WD[1], 3, 54, 84, 1, 0);
    for (var r = 4; r < 88; r += 8) { R(g, WD[0], r, 44, 2, 7); R(g, WD[3], r, 44, 1, 7); }
    R(g, WD[0], 2, 43, 86, 2); R(g, WD[3], 2, 43, 86, 1);
    /* ornate cabin: plum plaster, gilt trim */
    R(g, GOLD[0], 8, 18, 62, 26); R(g, PLUM[1], 9, 19, 60, 24); dith(g, PLUM[2], 9, 19, 60, 6, 0);
    for (var c = 12; c < 66; c += 10) { R(g, GOLD[2], c, 19, 1, 24); R(g, GOLD[3], c, 19, 1, 1); }
    R(g, GOLD[2], 9, 40, 60, 2); R(g, GOLD[1], 9, 42, 60, 1);
    /* arched lit windows with draped curtains */
    [[14, 24], [30, 24], [48, 24]].forEach(function (w, i) { R(g, GOLD[0], w[0] - 1, w[1] - 1, 14, 18); R(g, '#ffb23a', w[0], w[1], 12, 16); R(g, '#ffe08a', w[0], w[1], 12, 4); dith(g, '#ff8a1a', w[0], w[1] + 10, 12, 6, 1); R(g, PLUM[2], w[0], w[1], 3, 14); R(g, PLUM[3], w[0], w[1], 1, 14); R(g, PLUM[2], w[0] + 9, w[1], 3, 14); R(g, GOLD[2], w[0], w[1], 12, 1); R(g, '#14100c', w[0] + 5, w[1] + 8, 2, 5); });
    /* onion-dome-ish roof with finial */
    gable(g, 39, 2, 36, 5, PLUM, 4); for (var f = 0; f < 5; f++) R(g, GOLD[2], 39 - 36 + f * 16, 16, 4, 2);
    R(g, GOLD[0], 3, 16, 72, 3); R(g, GOLD[2], 4, 17, 70, 1);
    R(g, GOLD[1], 38, 0, 2, 4); R(g, GOLD[3], 38, 0, 2, 1); R(g, '#fff', 38, 0, 1, 1);
    /* hanging lantern chain and a parrot cage */
    for (var l = 0; l < 6; l++) lantern(g, 8 + l * 12, 46, l % 2 === 0);
    R(g, GOLD[1], 76, 22, 1, 5); R(g, GOLD[2], 72, 27, 9, 12); R(g, '#1a1008', 73, 28, 7, 10); for (var cb = 73; cb < 80; cb += 2) R(g, GOLD[3], cb, 28, 1, 10); R(g, RED[2], 75, 32, 3, 4); R(g, GRN[2], 75, 30, 3, 2); R(g, GOLD[3], 78, 31, 1, 1);
    /* sign: a paw and a feather */
    R(g, GOLD[0], 24, 3, 30, 11); R(g, PLUM[1], 25, 4, 28, 9); R(g, GOLD[3], 25, 4, 28, 1);
    R(g, '#fdf6e3', 28, 6, 6, 5); R(g, '#fdf6e3', 27, 5, 2, 2); R(g, '#fdf6e3', 31, 5, 2, 2); R(g, '#fdf6e3', 29, 4, 2, 2);
    R(g, RED[2], 40, 5, 3, 7); R(g, RED[3], 41, 4, 2, 7); R(g, GRN[2], 45, 6, 3, 5); R(g, GOLD[3], 46, 6, 1, 4);
  });

  /* ===== General Clothing Shop: boutique with draped coats, tricorn stands, striped awning ===== */
  reg('clothier', 84, 66, 42, 64, function (g) {
    ground(g, 84, 62, 60);
    planks(g, 4, 22, 76, 38, ['#2a1018', '#6a2a30', '#9a4a50', '#c87a80']);
    for (var p = 4; p < 80; p += 19) { R(g, WD[0], p, 22, 3, 38); R(g, WD[3], p + 1, 22, 1, 38); }
    gable(g, 42, 4, 42, 6, RED, 5); R(g, WD[0], 0, 21, 84, 2);
    awning(g, 8, 24, 68, 8, RED, CREAM);
    /* bow window with a tricorn on a stand */
    R(g, WD[0], 10, 36, 28, 22); R(g, '#e8dcc0', 11, 37, 26, 20); R(g, '#fdf6e3', 11, 37, 26, 3); dith(g, '#c9b99a', 11, 52, 26, 5, 0);
    R(g, WD[0], 23, 50, 2, 7); R(g, WD[2], 20, 56, 8, 1);
    R(g, '#14100c', 16, 41, 16, 8); R(g, '#1b263b', 17, 42, 14, 6); R(g, '#243a5a', 17, 42, 14, 2); R(g, GOLD[2], 17, 47, 14, 1); R(g, '#c9a227', 22, 43, 4, 3);
    /* coat rack */
    R(g, WD[0], 44, 36, 34, 3); R(g, WD[2], 44, 36, 34, 1);
    [[46, RED], [56, TEAL], [66, PLUM]].forEach(function (c) { R(g, '#14100c', c[0] - 1, 39, 10, 18); R(g, c[1][2], c[0], 40, 8, 16); R(g, c[1][3], c[0], 40, 2, 16); R(g, c[1][1], c[0] + 6, 40, 2, 16); R(g, GOLD[2], c[0] + 3, 42, 2, 1); R(g, GOLD[2], c[0] + 3, 46, 2, 1); R(g, c[1][1], c[0] + 3, 56, 2, 0); dith(g, c[1][1], c[0], 52, 8, 4, 0); });
    /* striped boot pair + barrel hats */
    R(g, '#14100c', 6, 58, 5, 4); R(g, '#4a2f1b', 6, 59, 4, 3); R(g, '#14100c', 12, 58, 5, 4); R(g, '#4a2f1b', 12, 59, 4, 3);
    lantern(g, 5, 36, true); lantern(g, 79, 36, true);
    /* hanging sign: a hat and a coat */
    R(g, WD[0], 30, 0, 24, 11); R(g, RED[1], 31, 1, 22, 9); R(g, RED[3], 31, 1, 22, 1);
    R(g, '#14100c', 34, 3, 8, 5); R(g, '#1b263b', 35, 4, 6, 3); R(g, GOLD[2], 35, 6, 6, 1); R(g, '#fdf6e3', 45, 3, 5, 6); R(g, TEAL[2], 45, 4, 5, 5);
  });

  /* ===== Guild tents ===== */
  function tent(name, a, b, crest, bannerCol) {
    reg(name, 76, 64, 38, 62, function (g) {
      ground(g, 76, 60, 58);
      R(g, a[0], 8, 24, 60, 36);
      for (var i = 0; i < 60; i += 12) { R(g, a[2], 9 + i, 24, 6, 36); R(g, b[2], 15 + i, 24, 6, 36); R(g, a[3], 9 + i, 24, 1, 36); R(g, b[1], 20 + i, 24, 1, 36); }
      dith(g, a[0], 9, 52, 58, 7, 0);
      /* pitched canvas with scalloped valance */
      for (var r = 0; r < 18; r++) { var w = 66 - r * 3, x = 5 + r * 1.5 | 0; for (var s = 0; s < w; s += 8) R(g, (s / 8 | 0) & 1 ? b[2] : a[2], x + s, 6 + r, Math.min(8, w - s), 1); R(g, a[3], x, 6 + r, w, 0); }
      R(g, a[3], 22, 6, 32, 1);
      for (var v = 5; v < 71; v += 6) { R(g, v & 1 ? b[2] : a[2], v, 23, 6, 4); R(g, b[0], v, 26, 6, 1); }
      R(g, WD[0], 36, 0, 4, 8); R(g, WD[2], 37, 0, 2, 8);
      R(g, bannerCol[2], 40, 0, 14, 7); R(g, bannerCol[3], 40, 0, 14, 1); R(g, bannerCol[1], 40, 6, 14, 1); R(g, bannerCol[2], 40, 6, 3, 3); R(g, bannerCol[2], 44, 6, 3, 2);
      /* doorway + crest board */
      R(g, '#14100c', 28, 34, 20, 26); R(g, '#2a1a10', 29, 35, 18, 25); dith(g, '#4a2f1b', 29, 35, 18, 6, 0);
      R(g, WD[0], 8, 28, 16, 14); R(g, WD[1], 9, 29, 14, 12); crest(g, 11, 31);
      R(g, WD[0], 52, 44, 2, 16); R(g, WD[2], 52, 44, 1, 16); lantern(g, 53, 40, true);
      crate(g, 56, 52, 8); barrel(g, 3, 50, 8, 10, GOLD[1]);
    });
  }
  tent('tent_treasure', TEAL, GOLD, function (g, x, y) { R(g, GOLD[2], x + 1, y + 3, 10, 6); R(g, GOLD[3], x + 1, y + 3, 10, 1); R(g, GOLD[1], x + 1, y + 5, 10, 1); R(g, '#14100c', x + 5, y + 5, 2, 2); R(g, GOLD[3], x + 3, y, 6, 3); }, GOLD);
  tent('tent_skull', ['#14101c', '#241a34', '#3a2a52', '#5a468a'], ['#14101c', '#2a1a40', '#4a2a6a', '#7a4ab0'], function (g, x, y) { R(g, '#e8e0cc', x + 3, y + 1, 8, 7); R(g, '#fff', x + 3, y + 1, 8, 1); R(g, '#14100c', x + 4, y + 3, 2, 2); R(g, '#14100c', x + 8, y + 3, 2, 2); R(g, '#7dffd1', x + 4, y + 4, 1, 1); R(g, '#7dffd1', x + 9, y + 4, 1, 1); R(g, '#14100c', x + 6, y + 6, 2, 1); R(g, '#e8e0cc', x + 4, y + 8, 6, 2); R(g, '#14100c', x + 5, y + 8, 1, 2); R(g, '#14100c', x + 8, y + 8, 1, 2); }, PLUM);
  tent('tent_trade', GRN, SAND, function (g, x, y) { R(g, GOLD[1], x + 6, y + 1, 2, 9); R(g, GOLD[2], x + 1, y + 2, 12, 1); R(g, GOLD[2], x, y + 3, 4, 3); R(g, GOLD[2], x + 10, y + 3, 4, 3); R(g, GOLD[3], x + 1, y + 3, 2, 1); R(g, GOLD[3], x + 11, y + 3, 2, 1); R(g, GOLD[2], x + 4, y + 9, 6, 1); }, GRN);

  /* ===== Exterior grog barrel by the tavern porch ===== */
  reg('grogbarrel', 30, 34, 15, 32, function (g) {
    ground(g, 30, 30, 29);
    R(g, WD[0], 4, 8, 22, 22); R(g, WD[2], 5, 9, 20, 20); R(g, WD[3], 5, 9, 5, 20); R(g, WD[1], 20, 9, 5, 20);
    R(g, '#8a8a98', 4, 12, 22, 2); R(g, '#8a8a98', 4, 24, 22, 2); R(g, WD[3], 6, 8, 18, 1);
    R(g, GOLD[1], 11, 16, 9, 6); R(g, GOLD[3], 12, 17, 7, 1); R(g, '#14100c', 13, 18, 1, 3); R(g, '#14100c', 16, 18, 1, 3);
    R(g, GOLD[2], 14, 22, 3, 4); R(g, GOLD[3], 14, 22, 1, 4);
    R(g, WD[0], 17, 25, 8, 4); R(g, '#e0a93a', 18, 24, 5, 5); R(g, '#fff', 19, 24, 3, 2); R(g, '#14100c', 24, 25, 2, 3);
    R(g, WD[0], 6, 2, 8, 7); R(g, CREAM[2], 7, 3, 6, 4); R(g, '#fff', 7, 3, 6, 1);
  });

  /* ===== warm window glow overlay for taverns (drawn by town.js on top) ===== */
  PROP.townReady = { c: cv(1, 1), w: 1, h: 1, ax: 0, ay: 0 };
  window.Storefront = { ramps: { WD: WD, ST: ST, SAND: SAND, RED: RED, TEAL: TEAL, PLUM: PLUM, GOLD: GOLD, GRN: GRN, CREAM: CREAM }, h: { reg: reg, R: R, dith: dith, cv: cv, planks: planks, stones: stones, gable: gable, shedRoof: shedRoof, awning: awning, window2: window2, lantern: lantern, barrel: barrel, crate: crate, ground: ground, sack: sack, cutlass: cutlass } };
})();
