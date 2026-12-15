/* Keg Lords — Outpost architecture pass. Every shop and guild structure has its own silhouette so it reads at a glance:
   crooked two-storey Anchor Hall (tavern), open-sided pier shipwright with a pulley crane, stone forge with a brick hearth,
   striped-canvas outfitter, scalloped-awning tailor, the timber Emporium loft with an exterior stair, and the three guild
   structures. Flat pixel rects, 4-tone ramps, dither, 1px dark outline (added by the baker). Props are registered as op_*. */
(function () {
  'use strict';
  var S = Storefront, H = S.h, K = S.ramps, WD = K.WD, ST = K.ST, RED = K.RED, TEAL = K.TEAL, PLUM = K.PLUM, GOLD = K.GOLD, GRN = K.GRN, CREAM = K.CREAM, SAND = K.SAND;
  var R = H.R, dith = H.dith, reg = H.reg, planks = H.planks, stones = H.stones, gable = H.gable, window2 = H.window2, barrel = H.barrel, crate = H.crate;
  var SHING = ['#241610', '#4e3220', '#7a5234', '#a87444'];      /* weathered cedar shingles */
  var SLATE = ['#1a1f2a', '#3a4456', '#5c6a82', '#8a9ab4'];
  var RUST = ['#3a1c10', '#7a3a1c', '#b35a28', '#e08a48'];
  var NAVY = ['#0a1430', '#1a2e66', '#2a4a9a', '#5a82d0'];
  var BRICK = ['#2a0e0c', '#6a2218', '#9a3a26', '#c4583a'];
  var DRIFT = ['#2a2420', '#5a5048', '#8a7e6e', '#bfb4a0'];      /* bleached driftwood */
  function P(g, c, x, y) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  function L(g, c, x0, y0, x1, y1, t) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (var i = 0; i <= n; i++) R(g, c, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t || 1, t || 1); }
  function driftPlanks(g, x, y, w, h) {
    R(g, DRIFT[2], x, y, w, h);
    for (var j = 0; j < h; j += 5) { R(g, DRIFT[1], x, y + j, w, 1); R(g, DRIFT[3], x + 1 + (j * 3 % 9), y + j + 1, 4, 1); }
    for (var i = 0; i < w; i += 11) R(g, DRIFT[1], x + i + (i % 3), y, 1, h);
    R(g, DRIFT[3], x, y, w, 1); dith(g, DRIFT[1], x, y + h - 4, w, 3, 0);
  }
  function plaster(g, x, y, w, h) {
    R(g, CREAM[2], x, y, w, h); dith(g, CREAM[1], x, y, w, h, 0);
    for (var i = 0; i < 6; i++) { R(g, CREAM[1], x + 3 + (i * 17 % (w - 6)), y + 3 + (i * 7 % (h - 6)), 3, 1); }
    R(g, CREAM[3], x, y, w, 1);
  }
  function timberFrame(g, x, y, w, h, post) {
    R(g, WD[1], x, y, w, 2); R(g, WD[1], x, y + h - 2, w, 2);
    for (var px = x; px <= x + w - 2; px += post) { R(g, WD[1], px, y, 2, h); R(g, WD[3], px, y, 1, h); }
    R(g, WD[1], x + w - 2, y, 2, h);
  }
  function chest(g, x, y, w, h) {
    R(g, '#14100c', x, y, w, h); R(g, WD[2], x + 1, y + 1, w - 2, h - 2); R(g, WD[3], x + 1, y + 1, w - 2, 1);
    R(g, '#4a4a56', x + 1, y + 3, w - 2, 1); R(g, '#9aa3ab', x + 1, y + 3, w - 2, 1); R(g, '#6c757d', x + 2, y, 2, h); R(g, '#6c757d', x + w - 4, y, 2, h);
    R(g, GOLD[3], x + (w >> 1) - 1, y + 3, 3, 3); R(g, '#14100c', x + (w >> 1), y + 4, 1, 1);
  }
  function mug(g, x, y, big) { var s = big ? 1 : 0; R(g, '#14100c', x, y, 6 + s, 7 + s); R(g, CREAM[1], x + 1, y + 1, 4 + s, 5 + s); R(g, CREAM[3], x + 1, y + 1, 1, 5 + s); R(g, '#fff', x, y - 1, 6 + s, 1); R(g, GOLD[2], x + 6 + s, y + 2, 2, 3); R(g, '#14100c', x + 8 + s, y + 3, 1, 1); }
  var GLASS_TEAL = ['#0a2a30', '#16665c', '#3aa88c', '#b8f5df'];
  var GLASS_AMBER = ['#3a2008', '#8a5a12', '#d99a2a', '#fff2b0'];
  /* leaded stained glass: dark stone reveal, coloured diagonal cells, lead bars and a sill */
  function stained(g, x, y, w, h, pal) {
    R(g, '#14100c', x - 1, y - 1, w + 2, h + 2);
    R(g, ST[1], x, y, w, h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var cell = ((i >> 1) + (j >> 1) + ((i + j) >> 3)) & 1;
      R(g, cell ? pal[2] : pal[1], x + i, y + j, 1, 1);
      if ((i + j * 3) % 11 === 0) R(g, pal[3], x + i, y + j, 1, 1);
    }
    dith(g, pal[3], x + 1, y + 1, w - 2, 2, 0);
    R(g, '#14100c', x + (w >> 1), y, 1, h); R(g, '#14100c', x, y + (h >> 1), w, 1);
    for (var b = 2; b < w - 2; b += 4) { P(g, '#14100c', x + b, y); P(g, '#14100c', x + b, y + h - 1); }
    R(g, ST[0], x - 2, y + h, w + 4, 2); R(g, ST[3], x - 1, y + h, w + 2, 1);
  }
  /* trophy alcove: dark arched niche in the timber wall, shelf and a small trophy */
  function alcove(g, x, y, w, h, kind) {
    R(g, '#14100c', x - 1, y - 2, w + 2, h + 3);
    R(g, WD[1], x, y, w, h); dith(g, WD[0], x, y, w, h, 0);
    R(g, WD[3], x, y, w, 1); R(g, WD[2], x + 1, y + 1, w - 2, 1);
    if (kind === 'wheel') {
      var cx2 = x + (w >> 1), cy2 = y + (h >> 1) - 1;
      for (var a = 0; a < 8; a++) { var an = a * Math.PI / 4, ex = cx2 + Math.round(Math.cos(an) * 4), ey = cy2 + Math.round(Math.sin(an) * 4); L(g, WD[2], cx2, cy2, ex, ey, 1); }
      L(g, GOLD[1], cx2 - 4, cy2 - 4, cx2 + 4, cy2 + 4, 1); L(g, GOLD[1], cx2 + 4, cy2 - 4, cx2 - 4, cy2 + 4, 1);
      R(g, '#14100c', cx2 - 1, cy2 - 1, 3, 3); R(g, GOLD[2], cx2, cy2, 1, 1);
    } else {
      var bx = x + (w >> 1) - 2, by = y + 3;
      R(g, '#14100c', bx - 1, by - 1, 7, 7); R(g, CREAM[1], bx, by, 5, 5); R(g, CREAM[3], bx, by, 5, 1);
      R(g, '#14100c', bx + 1, by + 2, 1, 1); R(g, '#14100c', bx + 3, by + 2, 1, 1); R(g, '#14100c', bx + 2, by + 4, 1, 1);
      R(g, GOLD[1], bx + 5, by + 1, 2, 1); R(g, GOLD[1], bx + 6, by + 2, 1, 2);
    }
    R(g, WD[0], x - 2, y + h, w + 4, 2); R(g, WD[2], x - 1, y + h, w + 2, 1);
  }

  /* ================================================================ THE TAVERN: Timber & Cobblestone Anchor Hall */
  reg('op_tavern', 132, 142, 66, 138, function (g) {
    H.ground(g, 132, 142, 136);
    g.save(); g.translate(0, 24);
    /* cobblestone footing and sunk hearth-stone path */
    stones(g, 8, 94, 116, 18);
    for (var c = 0; c < 116; c += 9) { R(g, ST[0], 8 + c, 94, 1, 1); }
    /* ground floor: driftwood boards below, plaster above */
    driftPlanks(g, 12, 80, 108, 14);
    plaster(g, 12, 56, 108, 26);
    timberFrame(g, 12, 56, 108, 38, 27);
    L(g, WD[1], 14, 80, 38, 58, 2); L(g, WD[1], 94, 58, 118, 80, 2);                     /* diagonal braces */
    /* second storey, slightly crooked: left half sits a pixel higher, jetties out over the porch */
    plaster(g, 8, 32, 58, 26); plaster(g, 66, 33, 60, 25);
    R(g, WD[1], 8, 32, 58, 2); R(g, WD[1], 66, 33, 60, 2); R(g, WD[0], 8, 57, 118, 2); R(g, WD[3], 8, 58, 118, 1);
    for (var q = 8; q <= 122; q += 28) { R(g, WD[1], q, q < 66 ? 32 : 33, 2, 26); R(g, WD[3], q, q < 66 ? 32 : 33, 1, 26); }
    L(g, WD[1], 10, 56, 34, 36, 2); L(g, WD[1], 98, 36, 122, 56, 2);
    /* steep shingled gable roof with a crooked ridge and an overhanging eave */
    gable(g, 65, -16, 62, 17, SHING, 6);
    R(g, SHING[0], 0, 36, 132, 2); dith(g, SHING[1], 0, 38, 132, 2, 0);
    for (var e = 0; e < 11; e++) R(g, SHING[3], 4 + e * 12, 37, 3, 1);
    R(g, WD[0], 63, -20, 4, 5); R(g, GOLD[2], 62, -21, 6, 1);
    /* dormer */
    gable(g, 36, 12, 14, 5, SHING, 4); R(g, WD[0], 27, 27, 20, 9); R(g, WD[1], 28, 28, 18, 8); window2(g, 31, 28, 12, 7, true);
    /* tall mossy stone chimney with a clay pot */
    stones(g, 94, -16, 14, 56); R(g, ST[0], 93, -16, 1, 56); R(g, ST[0], 108, -16, 1, 56);
    dith(g, GRN[2], 94, -16, 14, 8, 0); dith(g, GRN[1], 94, -8, 6, 12, 1); R(g, GRN[3], 96, -15, 3, 1); R(g, GRN[2], 103, 4, 4, 3);
    R(g, ST[0], 92, -18, 18, 3); R(g, ST[3], 93, -17, 16, 1); R(g, '#8a3a1c', 96, -21, 10, 3); R(g, '#c4583a', 97, -21, 8, 1);
    /* covered front porch */
    R(g, WD[0], 24, 70, 84, 3); for (var s2 = 0; s2 < 84; s2 += 5) R(g, (s2 / 5 | 0) & 1 ? SHING[2] : SHING[1], 24 + s2, 66, 5, 5);
    R(g, SHING[3], 24, 66, 84, 1); R(g, SHING[0], 24, 71, 84, 1);
    R(g, WD[0], 25, 72, 4, 24); R(g, WD[2], 26, 72, 2, 24); R(g, WD[0], 103, 72, 4, 24); R(g, WD[2], 104, 72, 2, 24);
    R(g, WD[0], 24, 96, 84, 4); planks(g, 25, 96, 82, 3);
    /* big double door with an arched head */
    R(g, '#14100c', 52, 74, 28, 22); R(g, WD[1], 53, 75, 26, 21); R(g, WD[2], 54, 76, 11, 20); R(g, WD[2], 67, 76, 11, 20);
    R(g, WD[3], 54, 76, 11, 1); R(g, WD[3], 67, 76, 11, 1); R(g, WD[0], 65, 75, 2, 21);
    R(g, WD[0], 58, 74, 16, 2); R(g, WD[1], 59, 75, 14, 1); R(g, GOLD[2], 62, 86, 2, 2); R(g, GOLD[2], 69, 86, 2, 2);
    for (var pl = 0; pl < 20; pl += 4) { R(g, WD[1], 55, 77 + pl, 9, 1); R(g, WD[1], 68, 77 + pl, 9, 1); }
    /* carved oak lintel over the door, scroll ends and a gold keyline */
    R(g, WD[0], 47, 70, 38, 3); R(g, WD[2], 48, 70, 36, 2); R(g, GOLD[1], 48, 72, 36, 1);
    R(g, WD[3], 49, 70, 7, 1); R(g, WD[3], 76, 70, 7, 1);
    L(g, WD[3], 45, 74, 51, 69, 1); L(g, WD[3], 80, 74, 86, 69, 1); P(g, GOLD[2], 45, 74); P(g, GOLD[2], 86, 74);
    /* Heeled glass: emerald panes in the sea-dog windows, amber in the centre */
    stained(g, 20, 40, 14, 12, GLASS_TEAL); stained(g, 98, 40, 14, 12, GLASS_TEAL);
    window2(g, 32, 76, 14, 14, true); window2(g, 86, 76, 14, 14, true);
    stained(g, 56, 38, 16, 14, GLASS_AMBER);
    /* trophy alcove beside the door and a horned skull plaque above the lintel */
    alcove(g, 13, 78, 10, 12, 'wheel');
    R(g, '#14100c', 58, 60, 16, 9); R(g, WD[1], 59, 61, 14, 7); dith(g, WD[0], 59, 61, 14, 7, 0); R(g, WD[3], 59, 61, 14, 1);
    R(g, '#14100c', 62, 62, 8, 7); R(g, CREAM[1], 63, 63, 6, 5); R(g, CREAM[3], 63, 63, 6, 1);
    R(g, '#14100c', 64, 65, 1, 1); R(g, '#14100c', 67, 65, 1, 1); R(g, '#14100c', 65, 67, 2, 1);
    L(g, CREAM[2], 63, 62, 59, 58, 1); L(g, CREAM[2], 68, 62, 72, 58, 1); L(g, CREAM[1], 61, 60, 59, 59, 1); L(g, CREAM[1], 70, 60, 72, 59, 1);
    /* roaring lean-to hearth at the right corner: stone arch, ember bed and dithered light */
    R(g, ST[0], 108, 76, 13, 18); R(g, ST[2], 109, 77, 11, 16); R(g, ST[3], 109, 77, 11, 1); dith(g, ST[1], 109, 82, 11, 11, 0);
    R(g, '#14100c', 110, 81, 9, 11); R(g, '#3a1408', 111, 86, 7, 6);
    R(g, '#7a2418', 111, 88, 7, 4); R(g, '#c4583a', 112, 87, 5, 4); R(g, '#e85d04', 113, 86, 3, 5); R(g, '#ffba08', 113, 88, 2, 2); P(g, '#fff2b0', 113, 88);
    dith(g, '#ff9a2a', 104, 94, 22, 3, 0); dith(g, '#ffd166', 108, 96, 14, 2, 0);
    for (var lg = 0; lg < 3; lg++) { R(g, WD[1], 120 + (lg & 1), 92 - lg * 3, 4, 2); R(g, WD[3], 120 + (lg & 1), 92 - lg * 3, 3, 1); }
    for (var wx = 0; wx < 3; wx++) { var xx = [20, 56, 98][wx]; R(g, WD[1], xx - 3, 52, 20, 2); R(g, '#c0392b', xx - 2, 53, 4, 2); R(g, GRN[2], xx + 5, 53, 3, 2); R(g, '#e8c040', xx + 11, 53, 3, 2); }  /* flower boxes */
    /* steps */
    R(g, ST[0], 50, 100, 32, 4); R(g, ST[2], 51, 100, 30, 3); R(g, ST[3], 51, 100, 30, 1);
    R(g, ST[0], 46, 104, 40, 4); R(g, ST[2], 47, 104, 38, 3); R(g, ST[3], 47, 104, 38, 1);
    R(g, ST[0], 42, 108, 48, 4); R(g, ST[1], 43, 108, 46, 3); R(g, ST[2], 43, 108, 46, 1);
    /* porch lanterns */
    H.lantern(g, 36, 76, true); H.lantern(g, 96, 76, true);
    /* hanging sign: crossed tankards over a stag, on an iron scroll bracket */
    R(g, '#14100c', 4, 66, 22, 3); R(g, '#3a3a46', 5, 67, 20, 1); R(g, '#14100c', 3, 66, 3, 24);
    R(g, '#14100c', 7, 69, 1, 5); R(g, '#14100c', 22, 69, 1, 5);
    R(g, '#14100c', 4, 74, 22, 20); R(g, WD[1], 5, 75, 20, 18); R(g, WD[2], 6, 76, 18, 16); R(g, GOLD[2], 5, 75, 20, 1); R(g, GOLD[1], 5, 92, 20, 1);
    /* stag head with antlers */
    R(g, WD[0], 13, 82, 6, 5); R(g, '#9a6a3a', 14, 83, 4, 3); R(g, '#14100c', 15, 87, 2, 2);
    L(g, '#e8dcc0', 14, 82, 10, 77); L(g, '#e8dcc0', 17, 82, 21, 77); L(g, '#e8dcc0', 12, 80, 9, 80); L(g, '#e8dcc0', 19, 80, 22, 80);
    /* crossed tankards */
    L(g, CREAM[3], 8, 92, 16, 82); L(g, CREAM[3], 23, 92, 15, 82); R(g, '#fff', 7, 90, 4, 2); R(g, '#fff', 20, 90, 4, 2); R(g, GOLD[2], 15, 85, 2, 2);
    g.restore();
  });
  /* night variant: all the windows blaze and a hearth-glow pours out of the door */
  (function () {
    var c2 = H.cv(132, 142), g = c2.getContext('2d'); g.translate(0, 24);
    function glowRect(x, y, w, h) { g.fillStyle = '#14100c'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = '#fff2b0'; g.fillRect(x, y, w, h); g.fillStyle = '#ffd166'; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j) & 1) === 0) g.fillRect(x + i, y + j, 1, 1); g.fillStyle = '#6a3a14'; g.fillRect(x + (w >> 1), y, 1, h); g.fillRect(x, y + (h >> 1), w, 1); }
    [[32, 76, 14, 14], [86, 76, 14, 14], [20, 40, 14, 12], [56, 38, 16, 14], [98, 40, 14, 12], [31, 28, 12, 7]].forEach(function (w) { glowRect.apply(null, w); });
    /* the emerald sea-dog panes burn cold green at night */
    [20, 98].forEach(function (gx) {
      g.fillStyle = '#0e3a44'; g.fillRect(gx, 40, 14, 12);
      g.fillStyle = '#1f7a6a'; for (var j = 0; j < 12; j++) for (var i = 0; i < 14; i++) if ((i + j) & 1) g.fillRect(gx + i, 40 + j, 1, 1);
      g.fillStyle = '#7dffd1'; for (var k2 = 0; k2 < 14; k2 += 4) g.fillRect(gx + k2 + 1, 41, 2, 1);
      g.fillStyle = '#14100c'; g.fillRect(gx + 7, 40, 1, 12); g.fillRect(gx, 46, 14, 1);
    });
    /* hearth firelight on the cobbles */
    for (var hf = 0; hf < 26; hf++) { g.fillStyle = hf & 1 ? '#ff9a2a' : '#ffd166'; g.fillRect(107 + (hf * 5) % 18, 95 + (hf % 3), 2, 1); }
    g.fillStyle = '#ffb23a'; g.fillRect(53, 77, 26, 19); g.fillStyle = '#ffe08a'; for (var j = 0; j < 19; j++) for (var i = 0; i < 26; i++) if (((i + j) & 1) === 0) g.fillRect(53 + i, 77 + j, 1, 1);
    g.fillStyle = '#6a3a14'; g.fillRect(65, 77, 2, 19); g.fillRect(53, 86, 26, 1);
    /* warm light spilling over the porch boards */
    for (var k = 0; k < 40; k++) { g.fillStyle = k & 1 ? '#ffd166' : '#ff9a2a'; g.fillRect(42 + (k * 7) % 48, 99 + (k % 3), 2, 1); }
    Art.PROP.op_tavern_glow = { c: c2, w: 132, h: 142, ax: 66, ay: 138 };
  })();

  /* ================================================================ GROG BARREL with a brass tap */
  reg('op_grog', 36, 44, 18, 42, function (g) {
    H.ground(g, 36, 44, 40);
    R(g, WD[0], 6, 8, 24, 32); R(g, WD[2], 7, 9, 22, 30); R(g, WD[3], 8, 9, 5, 30); R(g, WD[1], 22, 9, 6, 30); dith(g, WD[1], 13, 9, 3, 30, 0);
    for (var b = 0; b < 3; b++) { var by = 12 + b * 10; R(g, '#2a2a34', 6, by, 24, 3); R(g, '#7a7a88', 7, by, 22, 1); R(g, '#4a4a56', 7, by + 2, 22, 1); }
    R(g, WD[0], 8, 6, 20, 3); R(g, WD[3], 9, 6, 18, 1);
    R(g, GOLD[0], 14, 24, 8, 6); R(g, GOLD[2], 15, 25, 6, 3); R(g, GOLD[3], 15, 25, 6, 1); R(g, GOLD[0], 24, 25, 6, 3); R(g, GOLD[2], 25, 26, 4, 1); R(g, '#e8c06a', 17, 30, 2, 2); R(g, '#e8c06a', 17, 34, 1, 1);
    mug(g, 9, 0, false); R(g, '#7a4a1c', 10, 0, 4, 1);
    R(g, WD[0], 3, 34, 6, 4); R(g, WD[2], 4, 35, 4, 2);
  });

  /* ================================================================ THE SHIPWRIGHT: pier-end boatbuilder's shack */
  reg('op_yard', 144, 116, 72, 110, function (g) {
    /* pilings and the pier deck, water dither lapping the posts */
    for (var pl = 8; pl < 140; pl += 24) { R(g, WD[0], pl, 94, 6, 20); R(g, WD[2], pl + 1, 94, 4, 20); R(g, WD[1], pl + 3, 94, 2, 20); dith(g, GRN[1], pl, 106, 6, 6, 0); R(g, '#2a6a8a', pl - 2, 110, 10, 1); R(g, '#9fd8e6', pl - 1, 111, 8, 1); }
    R(g, WD[0], 2, 86, 140, 11); planks(g, 3, 87, 138, 9); R(g, WD[0], 2, 96, 140, 2);
    /* shed: four weathered posts and a dark open interior */
    R(g, '#16110d', 14, 46, 112, 40); dith(g, '#2a1c12', 14, 46, 112, 40, 0);
    var kx = 30;                                                      /* half-built hull: keel, stem and ribs */
    R(g, WD[1], 28, 80, 86, 3); R(g, WD[3], 28, 80, 86, 1); L(g, WD[2], 28, 80, 22, 60, 2); L(g, WD[2], 114, 80, 124, 58, 2);
    for (var rb = 0; rb < 8; rb++) { var rx = kx + rb * 11, top = 62 + Math.round(Math.abs(rb - 3.5) * 1.6); L(g, WD[3], rx, 80, rx + (rb < 4 ? -4 : 4), top, 1); L(g, WD[1], rx + 1, 80, rx + (rb < 4 ? -3 : 5), top, 1); }
    R(g, WD[3], 24, 64, 4, 1); for (var pl2 = 0; pl2 < 3; pl2++) R(g, WD[2], 30 + pl2 * 12, 70 + pl2 * 2, 10, 2);   /* first strakes going on */
    R(g, '#ffb23a', 66, 52, 3, 3); R(g, '#ffe08a', 67, 53, 1, 1);                                       /* work lantern */
    for (var po = 0; po < 4; po++) { var xx = [12, 48, 88, 122][po]; R(g, WD[0], xx, 34, 6, 54); R(g, WD[2], xx + 1, 34, 4, 54); R(g, WD[3], xx + 1, 34, 1, 54); R(g, WD[1], xx + 4, 34, 1, 54); }
    R(g, WD[0], 10, 44, 120, 4); R(g, WD[2], 11, 45, 118, 2);                                            /* tie beam */
    /* sloping corrugated roof (rust and verdigris) */
    for (var x = 4; x < 138; x++) {
      var y0 = 20 + Math.round((x - 4) * 0.1), col = ((x / 3) | 0) & 1 ? RUST[2] : RUST[1];
      R(g, col, x, y0, 1, 15); R(g, RUST[3], x, y0, 1, 1); R(g, RUST[0], x, y0 + 14, 1, 1);
      if ((x + y0) % 7 === 0) R(g, TEAL[2], x, y0 + 4, 1, 3);
      if (x % 14 === 2) { R(g, RUST[0], x, y0 + 3, 1, 1); R(g, RUST[0], x, y0 + 10, 1, 1); }
    }
    dith(g, RUST[0], 4, 30, 134, 4, 0);
    /* hanging rolled sails under the tie beam */
    for (var rs = 0; rs < 3; rs++) { var sx = 18 + rs * 12; R(g, WD[0], sx, 48, 1, 4); R(g, WD[0], sx + 7, 48, 1, 4); R(g, '#14100c', sx - 1, 52, 10, 26); R(g, CREAM[2], sx, 53, 8, 24); R(g, CREAM[3], sx, 53, 2, 24); R(g, CREAM[1], sx + 6, 53, 2, 24); R(g, CREAM[0], sx, 58, 8, 1); R(g, CREAM[0], sx, 70, 8, 1); R(g, '#8a2a2a', sx, 64, 8, 2); R(g, CREAM[0], sx + 2, 76, 4, 1); }
    /* coiled anchor chain and a big iron anchor */
    for (var ch = 0; ch < 4; ch++) for (var cl = 0; cl < 5; cl++) { var cx = 8 + cl * 5 + (ch & 1) * 2, cy = 90 - ch * 4; R(g, ST[0], cx, cy, 5, 4); R(g, ST[2], cx + 1, cy + 1, 3, 2); P(g, ST[3], cx + 1, cy + 1); }
    R(g, ST[0], 58, 54, 5, 32); R(g, ST[2], 59, 54, 2, 32); R(g, ST[0], 52, 58, 17, 4); R(g, ST[2], 53, 59, 15, 1); R(g, ST[0], 54, 50, 9, 6); R(g, ST[1], 56, 52, 5, 2);
    L(g, ST[0], 58, 84, 50, 76, 3); L(g, ST[0], 62, 84, 70, 76, 3); L(g, ST[2], 58, 83, 51, 76, 1); R(g, ST[0], 48, 74, 5, 4); R(g, ST[0], 68, 74, 5, 4);
    /* stacked cannon barrels and shot */
    [[96, 80], [108, 80], [102, 73]].forEach(function (c) { R(g, '#14141a', c[0], c[1], 14, 7); R(g, ST[1], c[0] + 1, c[1] + 1, 12, 5); R(g, ST[3], c[0] + 1, c[1] + 1, 12, 1); R(g, ST[0], c[0] + 10, c[1] + 1, 2, 5); R(g, '#e85d04', c[0] + 12, c[1] + 3, 1, 1); });
    for (var cb = 0; cb < 3; cb++) for (var cc = 0; cc <= cb; cc++) { R(g, '#14141a', 124 + cc * 5 - cb * 2, 80 + cb * 4, 5, 5); R(g, ST[2], 125 + cc * 5 - cb * 2, 81 + cb * 4, 3, 3); }
    /* wooden pulley crane with a hanging cask */
    R(g, WD[0], 126, 2, 8, 90); R(g, WD[2], 127, 2, 6, 90); R(g, WD[3], 127, 2, 1, 90);
    R(g, WD[0], 82, 6, 52, 5); R(g, WD[2], 83, 7, 50, 3); L(g, WD[0], 128, 38, 102, 10, 3); L(g, WD[2], 128, 37, 103, 10, 1);
    R(g, ST[0], 86, 10, 9, 9); R(g, ST[2], 87, 11, 7, 7); R(g, ST[0], 90, 14, 1, 1);
    R(g, '#c9b99a', 90, 18, 1, 46); R(g, '#8a7a5a', 91, 18, 1, 46); R(g, ST[0], 86, 64, 9, 4); R(g, ST[2], 87, 65, 7, 1);
    barrel(g, 84, 68, 13, 16, '#6c757d'); R(g, '#c9b99a', 90, 66, 1, 3);
    /* painted Anchor & Wheel sign on chains */
    R(g, '#14100c', 66, 34, 1, 8); R(g, '#14100c', 92, 34, 1, 8); R(g, '#14100c', 64, 42, 30, 22); R(g, TEAL[1], 65, 43, 28, 20); R(g, TEAL[2], 65, 43, 28, 2); R(g, GOLD[2], 65, 43, 28, 1); R(g, GOLD[1], 65, 62, 28, 1);
    R(g, CREAM[3], 70, 47, 2, 12); R(g, CREAM[3], 67, 49, 8, 1); L(g, CREAM[3], 68, 55, 71, 59, 1); L(g, CREAM[3], 75, 55, 72, 59, 1); R(g, CREAM[3], 69, 46, 4, 1);
    R(g, GOLD[3], 80, 48, 9, 9); R(g, TEAL[1], 82, 50, 5, 5); for (var sp = 0; sp < 4; sp++) { var a = sp * Math.PI / 4; L(g, GOLD[3], 84 + Math.round(Math.cos(a) * 5), 52 + Math.round(Math.sin(a) * 5), 84 - Math.round(Math.cos(a) * 5), 52 - Math.round(Math.sin(a) * 5), 1); }
  });

  /* ================================================================ WEAPONSMITH: timber & stone forge armory (2 frames: fire + sign) */
  function forge(g, f) {
    H.ground(g, 168, 112, 106);
    g.save(); g.translate(28, 0);
    /* stone body */
    stones(g, 36, 48, 84, 46);
    /* slate gable with a heavy ridge */
    gable(g, 78, 10, 50, 12, SLATE, 5); R(g, SLATE[0], 26, 46, 104, 3); dith(g, SLATE[1], 26, 49, 104, 2, 0); R(g, WD[0], 76, 8, 4, 4);
    /* chimney for the interior hearth */
    stones(g, 104, 0, 12, 36); R(g, ST[0], 103, 0, 1, 36); R(g, ST[0], 116, 0, 1, 36); R(g, ST[0], 102, 0, 16, 3); dith(g, '#14141a', 104, 2, 12, 5, 0);
    /* open front: dark interior with ember glow, weapon rack and shelf */
    R(g, '#14100c', 46, 58, 66, 36); R(g, '#2a1a14', 47, 59, 64, 34); dith(g, '#e85d04', 47, 82, 64, 11, 0); dith(g, '#ffb23a', 60, 86, 36, 7, 1);
    R(g, WD[0], 44, 56, 70, 4); R(g, WD[2], 45, 57, 68, 2);
    R(g, WD[0], 44, 56, 3, 40); R(g, WD[2], 45, 56, 1, 40); R(g, WD[0], 111, 56, 3, 40); R(g, WD[2], 112, 56, 1, 40);
    R(g, WD[0], 50, 64, 58, 3); R(g, WD[3], 50, 64, 58, 1);                                            /* rack rail */
    for (var c = 0; c < 5; c++) { var cx = 54 + c * 11; R(g, '#14100c', cx, 66, 4, 18); R(g, '#dbe6ea', cx + 1, 67, 2, 14); R(g, '#fff', cx + 1, 67, 1, 10); R(g, GOLD[2], cx - 1, 82, 6, 2); R(g, WD[1], cx + 1, 84, 2, 4); }   /* cutlasses */
    R(g, WD[0], 50, 76, 58, 2);
    for (var pi = 0; pi < 3; pi++) { var px = 58 + pi * 18; R(g, '#14100c', px, 72, 12, 6); R(g, ST[2], px + 1, 73, 9, 2); R(g, WD[2], px + 7, 74, 5, 4); R(g, '#14100c', px - 1, 73, 3, 2); }  /* flintlocks */
    /* open wooden shutter awning, propped on poles */
    for (var r = 0; r < 12; r++) { var sy = 40 + r; var sl = Math.round((11 - r) * 0.8); R(g, r & 1 ? WD[2] : WD[1], 38 + sl, sy, 80 - sl, 1); }
    R(g, WD[3], 38, 40, 80, 1); R(g, WD[0], 38, 51, 80, 2);
    for (var sb = 0; sb < 5; sb++) R(g, WD[0], 44 + sb * 16, 41, 1, 10);
    R(g, WD[0], 40, 52, 3, 42); R(g, WD[2], 41, 52, 1, 42); R(g, WD[0], 114, 52, 3, 42);
    /* brick hearth with an arched firebox, hood and flue */
    R(g, BRICK[0], 0, 62, 36, 34); for (var by = 0; by < 34; by += 4) for (var bx = -((by >> 2) & 1) * 4; bx < 36; bx += 8) { var bw = Math.min(7, 36 - Math.max(0, bx)); if (bw > 0 && bx + 7 > 0) { R(g, (bx + by) % 3 ? BRICK[2] : BRICK[1], Math.max(0, bx), 62 + by, Math.min(7, bx + 7 - Math.max(0, bx)), 3); R(g, BRICK[3], Math.max(0, bx), 62 + by, Math.min(7, bx + 7 - Math.max(0, bx)), 1); } }
    R(g, BRICK[0], 10, 36, 16, 28); R(g, BRICK[2], 11, 36, 14, 28); for (var fy = 38; fy < 62; fy += 4) R(g, BRICK[1], 11, fy, 14, 1);
    R(g, BRICK[0], 8, 32, 20, 5); R(g, BRICK[3], 9, 33, 18, 1);
    R(g, '#14100c', 7, 74, 22, 22); R(g, '#14100c', 9, 71, 18, 4);
    R(g, '#3a0e08', 8, 75, 20, 20);
    var fl = f ? [11, 16, 9, 14] : [14, 9, 15, 11];
    for (var fi = 0; fi < 4; fi++) { var fx = 10 + fi * 5; R(g, '#c4301a', fx, 92 - fl[fi], 5, fl[fi]); R(g, '#ff7a1a', fx + 1, 92 - fl[fi] + 3, 3, fl[fi] - 3); R(g, '#ffd166', fx + 1, 92 - Math.max(3, fl[fi] - 5), 3, Math.max(3, fl[fi] - 5)); }
    R(g, '#ffe08a', 12, 88, 14, 4); R(g, '#8a3a1c', 8, 92, 20, 3);
    P(g, '#ffd166', f ? 14 : 20, 64 - (f ? 3 : 0)); P(g, '#ff7a1a', f ? 22 : 13, 58 + (f ? 0 : 4));
    /* anvil on a stump, a glowing bar and tongs */
    R(g, WD[0], 58, 98, 18, 10); R(g, WD[2], 59, 98, 16, 9); R(g, WD[3], 59, 98, 16, 1); dith(g, WD[1], 60, 100, 14, 3, 0);
    R(g, '#14100c', 52, 90, 30, 8); R(g, '#3a3a46', 54, 91, 26, 6); R(g, '#8a8a98', 56, 91, 24, 2); R(g, '#14100c', 48, 90, 8, 4); R(g, '#3a3a46', 49, 91, 6, 2); R(g, '#14100c', 62, 96, 10, 3);
    R(g, '#ff7a1a', 62, 90, 12, 2); R(g, '#ffe08a', 64, 90, 6, 1);
    R(g, WD[0], 76, 84, 3, 14); L(g, '#9aa3ab', 80, 98, 90, 92, 1); R(g, ST[2], 86, 90, 5, 3);                                 /* hammer + tongs */
    /* target dummies */
    for (var d = 0; d < 1; d++) {
      R(g, WD[0], 122, 60, 5, 46); R(g, WD[2], 123, 60, 2, 46); R(g, WD[0], 112, 66, 24, 4); R(g, WD[2], 113, 66, 22, 2);
      R(g, '#14100c', 117, 70, 14, 20); R(g, '#c9a860', 118, 71, 12, 18); R(g, '#e8d090', 118, 71, 3, 18); for (var st = 0; st < 5; st++) R(g, '#8a6a30', 119 + st * 2, 74 + (st & 1) * 5, 1, 4);
      R(g, '#14100c', 118, 58, 12, 11); R(g, '#c9a860', 119, 59, 10, 9); R(g, '#8a2a2a', 121, 61, 6, 1);
      R(g, '#14100c', 117, 76, 14, 10); R(g, '#f0f0f0', 119, 77, 10, 8); R(g, '#b3302e', 121, 79, 6, 4); R(g, '#f0f0f0', 123, 80, 2, 2); L(g, '#c9b99a', 127, 74, 122, 79, 1); R(g, '#b3302e', 126, 73, 3, 2);
    }
    g.restore(); g.save(); g.translate(-8, 0);
    /* hanging iron sign: crossed cutlass & pistol */
    R(g, '#14100c', 30, 44, 3, 56); R(g, '#3a3a46', 31, 44, 1, 44); R(g, '#14100c', 14, 44, 18, 3); R(g, '#3a3a46', 15, 45, 16, 1);
    var sw = f ? 1 : 0;
    R(g, '#14100c', 16, 47, 1, 6 + sw); R(g, '#14100c', 29, 47, 1, 6 - sw);
    R(g, '#14100c', 12 + sw, 53, 22, 22); R(g, '#2a2a34', 13 + sw, 54, 20, 20); R(g, '#4a4a58', 13 + sw, 54, 20, 1); R(g, '#7a7a88', 14 + sw, 55, 18, 1);
    L(g, '#dbe6ea', 15 + sw, 71, 30 + sw, 57, 2); L(g, '#fff', 15 + sw, 70, 30 + sw, 56, 1); R(g, GOLD[2], 13 + sw, 70, 5, 3);
    R(g, '#14100c', 17 + sw, 58, 14, 5); R(g, ST[2], 18 + sw, 59, 11, 2); L(g, '#14100c', 28 + sw, 62, 28 + sw, 69, 2); R(g, '#c9a227', 17 + sw, 57, 3, 2);
    g.restore();
  }
  reg('op_forge', 168, 112, 98, 106, forge, 0);
  reg('op_forge2', 168, 112, 98, 106, forge, 1);

  /* ================================================================ EQUIPMENT OUTFITTER: striped sailcloth pavilion */
  reg('op_outfit', 132, 80, 66, 76, function (g) {
    H.ground(g, 132, 80, 74);
    /* back wall, counter and wares */
    driftPlanks(g, 12, 34, 108, 36);
    R(g, WD[0], 12, 60, 108, 14); driftPlanks(g, 13, 61, 106, 12); R(g, WD[3], 12, 60, 108, 2); R(g, WD[0], 12, 72, 108, 2);
    /* wall-hung instruments: banjo and concertina, a rope coil, a shovel */
    R(g, '#14100c', 22, 42, 10, 10); R(g, '#e8dcc0', 23, 43, 8, 8); R(g, '#c9b99a', 25, 45, 4, 4); L(g, WD[0], 28, 44, 38, 36, 2); R(g, WD[3], 36, 34, 4, 3);
    R(g, '#14100c', 86, 40, 14, 12); R(g, '#b3302e', 87, 41, 12, 10); for (var cc = 0; cc < 12; cc += 3) R(g, '#7a1f22', 87 + cc, 41, 1, 10); R(g, GOLD[2], 85, 43, 2, 6); R(g, GOLD[2], 99, 43, 2, 6);
    for (var rp = 0; rp < 4; rp++) { R(g, '#14100c', 100, 38 + rp * 3, 10, 3); R(g, CREAM[1], 101, 39 + rp * 3, 8, 1); } R(g, WD[0], 104, 34, 2, 4);
    L(g, WD[0], 44, 36, 48, 62, 2); R(g, ST[2], 42, 58, 8, 5); R(g, ST[3], 42, 58, 8, 1);
    /* counter wares: spyglasses, a coil, a small lantern */
    for (var sg = 0; sg < 2; sg++) { var gx = 56 + sg * 14; L(g, '#14100c', gx, 60, gx + 8, 52, 3); L(g, GOLD[2], gx, 60, gx + 8, 52, 1); R(g, '#8ae0ea', gx + 7, 51, 3, 3); }
    H.lantern(g, 84, 58, false);
    /* the striped canopy, patched and scalloped */
    for (var y = 4; y < 29; y++) {
      var hw = Math.round(30 + (y - 4) * 1.5); var yy = y;
      for (var x = -hw; x <= hw; x++) {
        var u = ((x + 66 + 55) / 11) | 0, ca = [TEAL, CREAM, RED, CREAM, GOLD][u % 5];
        var sh = y > 25 ? 1 : (x + 66) % 11 < 2 ? 3 : 2;
        R(g, ca[sh], 66 + x, yy, 1, 1);
      }
      R(g, WD[0], 66 - hw, yy, 1, 1); R(g, WD[0], 66 + hw, yy, 1, 1);
    }
    R(g, WD[0], 30, 3, 72, 2); R(g, WD[3], 31, 3, 70, 1);
    dith(g, '#14100c', 18, 27, 96, 3, 0);
    for (var sc = 0; sc < 66; sc += 11) { R(g, WD[0], 66 - 35 + sc * 1.0 - 4, 33, 1, 1); }
    /* patches on the cloth */
    R(g, '#14100c', 80, 12, 12, 10); R(g, RED[2], 81, 13, 10, 8); dith(g, CREAM[1], 81, 13, 10, 8, 0); R(g, WD[0], 81, 13, 10, 1); R(g, WD[0], 81, 20, 10, 1);
    R(g, '#14100c', 40, 17, 9, 8); R(g, TEAL[2], 41, 18, 7, 6); R(g, WD[0], 41, 18, 7, 1); R(g, WD[0], 41, 23, 7, 1);
    for (var sx = 0; sx < 26; sx++) { var hx = 1 + sx * 5, ca2 = [TEAL, CREAM, RED, CREAM, GOLD][(((hx + 55) / 11) | 0) % 5]; R(g, WD[0], hx, 29, 5, 4); R(g, ca2[2], hx + 1, 29, 3, 3); R(g, ca2[3], hx + 1, 29, 1, 2); R(g, WD[0], hx + 1, 32, 3, 1); }
    /* lashed oars and a spar hold it up */
    [[8, 4], [122, 4]].forEach(function (o, i) { R(g, WD[0], o[0], 8, 5, 66); R(g, WD[2], o[0] + 1, 8, 3, 66); R(g, WD[3], o[0] + 1, 8, 1, 66); R(g, CREAM[3], o[0] - 3, 0, 11, 14); R(g, WD[0], o[0] - 4, 0, 1, 14); R(g, WD[0], o[0] + 7, 0, 1, 14); R(g, i ? RED[2] : TEAL[2], o[0] - 2, 3, 9, 3); R(g, WD[0], o[0] - 3, 14, 11, 1); R(g, '#c9b99a', o[0] - 1, 20, 7, 2); R(g, '#c9b99a', o[0] - 1, 23, 7, 1); });
    L(g, '#c9b99a', 12, 22, 30, 4, 1); L(g, '#c9b99a', 12, 6, 30, 26, 1); L(g, '#c9b99a', 120, 22, 102, 4, 1); L(g, '#c9b99a', 120, 6, 102, 26, 1);
    /* hanging brass lanterns, spyglasses and coils from the hem */
    [24, 52, 76, 100].forEach(function (lx, i) { R(g, '#14100c', lx, 33, 1, 5 + (i & 1) * 3); H.lantern(g, lx, 41 + (i & 1) * 3, true); });
    R(g, '#14100c', 64, 36, 1, 4); L(g, '#14100c', 61, 44, 69, 40, 3); L(g, GOLD[2], 61, 44, 69, 40, 1);
    /* Spyglass & Lantern sign */
    R(g, '#14100c', 106, 32, 20, 24); R(g, '#14100c', 109, 28, 1, 5); R(g, '#14100c', 122, 28, 1, 5); R(g, WD[1], 107, 33, 18, 22); R(g, TEAL[1], 108, 34, 16, 20); R(g, GOLD[2], 107, 33, 18, 1);
    L(g, GOLD[3], 110, 50, 120, 38, 2); R(g, '#8ae0ea', 119, 36, 4, 4); R(g, GOLD[3], 112, 44, 5, 8); R(g, '#ffe08a', 113, 46, 3, 4); R(g, GOLD[3], 112, 42, 5, 2);
  });

  /* ================================================================ THE EMPORIUM: second-storey loft, exterior stair, parrot perch */
  reg('op_emporium', 180, 158, 76, 112, function (g) {
    var FL = 62;                                               /* loft floor; everything below is hidden behind the Outfitter canopy */
    /* stilts */
    for (var st = 0; st < 4; st++) { var sx = 32 + st * 30; R(g, WD[0], sx, FL, 6, 44); R(g, WD[2], sx + 1, FL, 4, 44); R(g, WD[3], sx + 1, FL, 1, 44); }
    /* plank deck */
    R(g, WD[0], 18, FL, 116, 8); planks(g, 19, FL + 1, 114, 6);
    /* walls: plum plaster in a gilded timber frame */
    R(g, PLUM[0], 28, 20, 96, 43); R(g, PLUM[1], 29, 21, 94, 41); dith(g, PLUM[2], 29, 21, 94, 41, 0); R(g, PLUM[2], 29, 21, 94, 1);
    for (var px = 28; px <= 122; px += 24) { R(g, WD[0], px, 20, 4, 43); R(g, GOLD[2], px + 1, 20, 1, 43); R(g, WD[2], px + 2, 20, 1, 43); }
    R(g, WD[0], 28, 36, 96, 3); R(g, GOLD[2], 29, 36, 94, 1);
    /* hipped plum-and-gold roof with a star finial */
    for (var r = 0; r < 9; r++) { var hw = 46 + r * 0 - 0; var w = Math.round(64 - (8 - r) * 2.6); for (var x = -w; x <= w; x++) R(g, ((((x + w) / 6) | 0) + r) & 1 ? PLUM[2] : PLUM[1], 76 + x, 2 + r * 2, 1, 2); R(g, GOLD[2], 76 - w, 2 + r * 2, w * 2 + 1, 1); }
    R(g, GOLD[1], 8, 20, 136, 2); R(g, GOLD[3], 8, 20, 136, 1); dith(g, PLUM[0], 8, 22, 136, 2, 0);
    R(g, WD[0], 75, -3, 3, 6); L(g, GOLD[3], 76, -8, 76, -3, 1); R(g, GOLD[3], 73, -6, 7, 1); R(g, GOLD[3], 75, -8, 3, 5);
    /* star-shaped stained glass window */
    R(g, '#14100c', 66, 24, 22, 22); R(g, PLUM[3], 67, 25, 20, 20); R(g, '#4ad8e8', 67, 25, 8, 8); R(g, '#f06a8a', 79, 25, 8, 8); R(g, '#8ae06a', 67, 37, 8, 8); R(g, '#e0a93a', 79, 37, 8, 8);
    var star = [[77, 27], [79, 35], [86, 35], [80, 39], [83, 44], [77, 41], [71, 44], [74, 39], [68, 35], [75, 35]];
    for (var si = 0; si < star.length; si++) { var a = star[si], b = star[(si + 1) % star.length]; L(g, '#fff3b0', a[0], a[1], b[0], b[1], 1); }
    R(g, '#fff', 76, 34, 3, 3); R(g, '#14100c', 76, 34, 1, 3); R(g, '#14100c', 66, 33, 22, 1); R(g, '#14100c', 76, 24, 1, 22);
    /* purple-and-gold tapestries */
    [[34, 0], [106, 1]].forEach(function (t) { var x = t[0]; R(g, WD[0], x - 1, 28, 14, 2); R(g, '#14100c', x, 30, 12, 28); R(g, PLUM[2], x + 1, 30, 10, 26); R(g, PLUM[3], x + 1, 30, 3, 26); R(g, GOLD[2], x + 1, 31, 10, 1); R(g, GOLD[2], x + 1, 53, 10, 1); R(g, GOLD[3], x + 5, 38, 2, 8); R(g, GOLD[3], x + 3, 41, 6, 2); for (var fr = 0; fr < 5; fr++) R(g, GOLD[2], x + 1 + fr * 2, 56, 1, 3); });
    /* arched door */
    R(g, '#14100c', 66, 48, 20, 15); R(g, PLUM[1], 67, 49, 18, 14); R(g, '#ffb23a', 70, 50, 12, 13); dith(g, '#ffe08a', 70, 50, 12, 13, 0); R(g, GOLD[2], 69, 49, 14, 1);
    /* balcony rail */
    for (var bp = 20; bp <= 128; bp += 9) { R(g, WD[0], bp, 52, 2, 10); R(g, GOLD[2], bp, 50, 2, 2); }
    R(g, WD[0], 20, 54, 112, 2); R(g, GOLD[2], 20, 54, 112, 1);
    /* perch pole with a scarlet macaw */
    R(g, WD[0], 4, 46, 28, 3); R(g, WD[2], 4, 46, 28, 1); R(g, WD[0], 12, 48, 2, 8); L(g, WD[0], 12, 56, 24, 52, 1);
    R(g, '#14100c', 8, 28, 14, 18); R(g, '#d62828', 9, 29, 12, 16); R(g, '#f06a5a', 9, 29, 3, 14);
    R(g, '#14100c', 14, 22, 10, 9); R(g, '#d62828', 15, 23, 8, 7); R(g, '#fdf6e3', 18, 24, 4, 4); R(g, '#14100c', 20, 25, 2, 2); R(g, GOLD[3], 22, 27, 4, 4); R(g, '#14100c', 24, 29, 2, 1);
    R(g, '#2a7ad8', 12, 34, 6, 10); R(g, '#f9c74f', 12, 38, 6, 3); R(g, '#2a9d8f', 12, 42, 6, 3);
    R(g, '#2a7ad8', 9, 45, 3, 12); R(g, '#f9c74f', 10, 52, 1, 5); R(g, '#d62828', 6, 52, 3, 6); R(g, '#14100c', 9, 44, 1, 14);
    R(g, '#14100c', 14, 44, 2, 3); R(g, '#14100c', 19, 44, 2, 3);
    /* Crown & Paw gilded sign */
    g.save(); g.translate(2, -14);
    R(g, '#14100c', 134, 24, 2, 4); R(g, '#14100c', 134, 24, 14, 2); R(g, '#14100c', 136, 28, 1, 6); R(g, '#14100c', 146, 28, 1, 6);
    R(g, '#14100c', 130, 34, 24, 26); R(g, GOLD[1], 131, 35, 22, 24); R(g, GOLD[2], 131, 35, 22, 2); R(g, GOLD[3], 131, 35, 22, 1); R(g, PLUM[1], 134, 38, 16, 18);
    R(g, GOLD[3], 136, 44, 12, 5); R(g, GOLD[3], 136, 40, 2, 5); R(g, GOLD[3], 141, 38, 2, 7); R(g, GOLD[3], 146, 40, 2, 5); R(g, '#e63946', 141, 46, 2, 2);          /* crown */
    R(g, GOLD[2], 137, 50, 5, 4); R(g, GOLD[2], 136, 48, 2, 2); R(g, GOLD[2], 139, 47, 2, 2); R(g, GOLD[2], 142, 47, 2, 2); R(g, GOLD[2], 145, 49, 2, 2);                 /* paw */
    g.restore();
    /* exterior staircase down to the outfitter yard, with a red-and-gold draped banister */
    var n = 12;
    for (var i = 0; i < n; i++) { var tx = 126 + i * 3, ty = FL + 6 + i * 6; R(g, WD[0], tx, ty, 14, 4); R(g, WD[3], tx + 1, ty, 12, 1); R(g, WD[2], tx + 1, ty + 1, 12, 2); R(g, WD[1], tx, ty + 4, 14, 2); }
    L(g, WD[0], 126, FL + 8, 164, FL + 82, 3); L(g, WD[2], 126, FL + 7, 164, FL + 81, 1);
    var posts = [0, 3, 6, 9, 12];
    for (var pi = 0; pi < posts.length; pi++) { var k = posts[pi], bx = 130 + k * 3, by = FL + 6 + k * 6; R(g, WD[0], bx, by - 22, 3, 22); R(g, GOLD[2], bx, by - 24, 3, 3); R(g, GOLD[3], bx, by - 24, 1, 1); }
    for (var q = 0; q < 12; q++) { var bx2 = 131 + q * 3, by2 = FL - 14 + q * 6; R(g, WD[0], bx2, by2 - 2, 5, 2); R(g, GOLD[2], bx2, by2 - 2, 5, 1); }
    for (var sw = 0; sw < posts.length - 1; sw++) {
      var ax = 131 + posts[sw] * 3, ay = FL - 14 + posts[sw] * 6, bx3 = 131 + posts[sw + 1] * 3, by3 = FL - 14 + posts[sw + 1] * 6;
      for (var t = 0; t <= 12; t++) { var f = t / 12, xx = Math.round(ax + (bx3 - ax) * f), yy = Math.round(ay + (by3 - ay) * f + Math.sin(f * Math.PI) * 7); R(g, '#14100c', xx, yy, 2, 4); R(g, f > 0.5 ? RED[2] : RED[3], xx, yy + 1, 2, 2); }
      R(g, GOLD[3], Math.round((ax + bx3) / 2), Math.round((ay + by3) / 2) + 8, 2, 4);
    }
    /* hanging lanterns at the loft eaves */
    H.lantern(g, 34, 28, true); H.lantern(g, 118, 28, true);
  });

  /* ================================================================ GENERAL CLOTHING: draped-awning tailor's cabin */
  reg('op_tailor', 116, 96, 56, 92, function (g) {
    H.ground(g, 116, 96, 90);
    /* plaster cabin in a teal timber frame */
    plaster(g, 14, 30, 84, 54); R(g, '#8a7a5a', 14, 74, 84, 10); dith(g, '#6a5a3a', 14, 74, 84, 10, 0);
    for (var px = 14; px <= 96; px += 28) { R(g, TEAL[0], px, 30, 3, 54); R(g, TEAL[2], px + 1, 30, 1, 54); }
    R(g, TEAL[0], 14, 30, 84, 3); R(g, TEAL[1], 14, 31, 84, 1); R(g, TEAL[0], 14, 82, 84, 3);
    L(g, TEAL[1], 16, 33, 40, 56, 2); L(g, TEAL[1], 96, 33, 72, 56, 2);
    /* pitched tile roof with a gable dormer */
    gable(g, 56, 0, 54, 10, TEAL, 4); R(g, TEAL[0], 0, 30, 114, 2); dith(g, TEAL[1], 0, 32, 114, 2, 0);
    R(g, WD[0], 50, 10, 12, 10); R(g, WD[1], 51, 11, 10, 8); window2(g, 53, 12, 6, 6, true);
    /* shop window and door */
    R(g, '#14100c', 20, 56, 32, 24); R(g, '#3a5a6a', 21, 57, 30, 22); dith(g, '#ffd166', 21, 57, 30, 22, 0);
    for (var b = 0; b < 4; b++) { R(g, [RED, GOLD, PLUM, TEAL][b][2], 23 + b * 7, 66, 6, 12); R(g, [RED, GOLD, PLUM, TEAL][b][3], 23 + b * 7, 66, 1, 12); }
    R(g, '#14100c', 36, 56, 1, 24); R(g, '#14100c', 20, 66, 32, 1);
    R(g, '#14100c', 66, 50, 22, 32); R(g, WD[1], 67, 51, 20, 31); R(g, WD[2], 68, 52, 8, 30); R(g, WD[2], 78, 52, 8, 30); R(g, '#ffb23a', 70, 54, 14, 5); R(g, GOLD[3], 76, 70, 2, 3);
    /* scalloped fabric awning */
    for (var x = 8; x < 106; x++) { var ci = (((x - 8) / 8) | 0) & 1 ? CREAM : RED; R(g, ci[2], x, 40, 1, 8); R(g, ci[3], x, 40, 1, 1); }
    for (var sc = 0; sc < 12; sc++) { var cx = 8 + sc * 8, ci2 = sc & 1 ? CREAM : RED; for (var yy = 0; yy < 5; yy++) { var ww = Math.round(Math.sqrt(16 - yy * yy)); R(g, yy ? ci2[2] : ci2[3], cx + 4 - ww, 48 + yy, ww * 2, 1); } R(g, WD[0], cx, 53, 8, 1); }
    R(g, WD[0], 8, 39, 98, 2);
    /* wooden dress-form mannequins */
    function mann(x, coat, plume) {
      R(g, WD[0], x + 6, 76, 2, 12); R(g, WD[0], x + 1, 87, 12, 3); R(g, WD[2], x + 2, 87, 10, 1);
      R(g, '#14100c', x + 1, 62, 12, 15); R(g, coat[2], x + 2, 63, 10, 13); R(g, coat[3], x + 2, 63, 3, 13); R(g, coat[1], x + 9, 63, 3, 13); R(g, GOLD[2], x + 6, 64, 2, 2); R(g, GOLD[2], x + 6, 68, 2, 2); R(g, GOLD[2], x + 6, 72, 2, 2);
      R(g, WD[3], x + 4, 55, 6, 8); R(g, WD[2], x + 8, 55, 2, 8);
      R(g, '#14100c', x - 1, 51, 16, 5); R(g, '#1b263b', x, 52, 14, 3); R(g, '#14100c', x + 2, 48, 10, 4); R(g, '#2a3a5a', x + 3, 49, 8, 2); R(g, GOLD[2], x + 3, 52, 8, 1);
      L(g, plume, x + 11, 50, x + 15, 42, 1); L(g, '#fff', x + 12, 49, x + 16, 43, 1); R(g, plume, x + 14, 42, 3, 3);
    }
    mann(2, RED, '#fdf6e3'); mann(96, TEAL, '#e63946');
    /* bolts of dyed cloth by the doorway */
    [[PLUM, 76], [GOLD, 80], [GRN, 84]].forEach(function (c, i) { var by = 72 + i * 6; R(g, '#14100c', 88 + (i & 1) * 2, by, 14, 7); R(g, c[0][2], 89 + (i & 1) * 2, by + 1, 12, 5); R(g, c[0][3], 89 + (i & 1) * 2, by + 1, 12, 1); R(g, CREAM[2], 99 + (i & 1) * 2, by + 1, 3, 5); R(g, c[0][1], 100 + (i & 1) * 2, by + 3, 1, 1); });
    /* Tricorn Hat & Coat sign on a bracket */
    R(g, '#14100c', 96, 24, 18, 3); R(g, WD[2], 97, 25, 16, 1); R(g, '#14100c', 100, 27, 1, 4); R(g, '#14100c', 110, 27, 1, 4); R(g, '#14100c', 96, 31, 18, 18); R(g, WD[1], 97, 32, 16, 16); R(g, TEAL[1], 98, 33, 14, 14); R(g, GOLD[2], 97, 32, 16, 1);
    R(g, '#14100c', 100, 34, 10, 4); R(g, '#1b263b', 101, 35, 8, 2); R(g, '#e63946', 108, 33, 3, 2); R(g, '#14100c', 100, 38, 10, 8); R(g, RED[2], 101, 39, 8, 6); R(g, GOLD[2], 104, 40, 1, 1); R(g, GOLD[2], 104, 43, 1, 1);
  });

  /* ================================================================ GUILD STRUCTURES */
  /* Gold Hoarders: gilded vault-keeper's pavilion */
  reg('op_tent_treasure', 124, 104, 62, 100, function (g) {
    H.ground(g, 124, 104, 98);
    /* big emerald canvas pavilion with a gold-trimmed peaked roof */
    for (var r = 0; r < 18; r++) { var w = Math.round(2 + r * 3.1), y = 14 + r * 3; for (var x = -w; x <= w; x++) { var stripe = ((x + w) / 8 | 0) & 1; R(g, stripe ? GRN[2] : GRN[1], 62 + x, y, 1, 3); } R(g, GOLD[3], 62 - w, y, w * 2 + 1, 1); R(g, GRN[0], 62 - w, y + 2, w * 2 + 1, 1); }
    for (var sc = 0; sc < 12; sc++) { var cx = 6 + sc * 9; R(g, GOLD[2], cx, 68, 9, 3); R(g, GOLD[3], cx, 68, 9, 1); R(g, GRN[0], cx + 3, 71, 3, 2); }
    R(g, GOLD[1], 4, 66, 116, 2);
    R(g, WD[0], 61, 4, 3, 12); R(g, GOLD[2], 56, 4, 14, 2); R(g, '#d62828', 64, 5, 12, 6); R(g, '#8a1a1a', 64, 8, 12, 3); R(g, GOLD[3], 66, 6, 3, 1);       /* pennant */
    /* dark oak frame around the entrance */
    R(g, '#14100c', 38, 40, 48, 60); R(g, '#241812', 42, 44, 40, 56); dith(g, '#4a3a1a', 42, 70, 40, 30, 0);
    for (var pi = 0; pi < 2; pi++) { var px = pi ? 80 : 36; R(g, WD[0], px, 38, 8, 64); R(g, WD[1], px + 1, 38, 6, 64); R(g, WD[3], px + 1, 38, 1, 64); R(g, ST[2], px, 52, 8, 2); R(g, ST[2], px, 84, 8, 2); }
    R(g, WD[0], 34, 36, 56, 8); R(g, WD[1], 35, 37, 54, 6); R(g, WD[3], 35, 37, 54, 1); for (var rv = 0; rv < 6; rv++) R(g, ST[3], 38 + rv * 9, 40, 2, 2);
    /* iron-bound chests stacked inside + gold glint */
    chest(g, 46, 80, 18, 14); chest(g, 62, 84, 16, 12); chest(g, 52, 68, 16, 12);
    R(g, GOLD[3], 58, 66, 3, 1); R(g, '#fff3b0', 70, 90, 1, 1);
    /* overflowing coin sacks */
    function coinSack(x, y) { R(g, '#14100c', x, y + 4, 14, 14); R(g, CREAM[1], x + 1, y + 5, 12, 12); R(g, CREAM[3], x + 1, y + 5, 3, 11); R(g, '#8a6a30', x + 3, y + 3, 8, 2); R(g, '#14100c', x + 2, y, 10, 4); for (var c = 0; c < 6; c++) R(g, c & 1 ? GOLD[3] : GOLD[2], x + 2 + c * 2, y + (c % 3 === 0 ? -1 : 0), 2, 2); R(g, GOLD[2], x + 5, y + 10, 4, 4); R(g, '#14100c', x + 6, y + 11, 2, 2); }
    coinSack(4, 76); coinSack(100, 78); R(g, GOLD[3], 18, 92, 2, 2); R(g, GOLD[2], 20, 94, 2, 2); R(g, GOLD[3], 96, 94, 2, 2);
    /* brass balance scale on a wooden table out front */
    R(g, WD[0], 88, 90, 28, 3); R(g, WD[2], 89, 90, 26, 1); R(g, WD[0], 90, 92, 3, 8); R(g, WD[0], 111, 92, 3, 8);
    R(g, GOLD[1], 100, 74, 3, 16); R(g, GOLD[3], 100, 74, 1, 16); R(g, GOLD[2], 94, 73, 15, 2); R(g, GOLD[2], 98, 72, 7, 1); R(g, GOLD[3], 101, 70, 2, 3);
    L(g, '#14100c', 95, 75, 93, 83, 1); L(g, '#14100c', 108, 75, 110, 85, 1); R(g, GOLD[2], 90, 83, 8, 2); R(g, GOLD[2], 106, 85, 8, 2); R(g, GOLD[3], 92, 82, 4, 1); R(g, GOLD[3], 108, 84, 4, 1);
    /* Skeleton Key & Chest hanging emblem */
    R(g, '#14100c', 6, 36, 2, 18); R(g, '#14100c', 6, 36, 16, 2); R(g, '#14100c', 10, 38, 1, 5); R(g, '#14100c', 18, 38, 1, 5);
    R(g, '#14100c', 4, 43, 22, 22); R(g, WD[1], 5, 44, 20, 20); R(g, GRN[1], 6, 45, 18, 18); R(g, GOLD[2], 5, 44, 20, 1);
    R(g, GOLD[2], 8, 54, 14, 8); R(g, GOLD[3], 8, 54, 14, 1); R(g, WD[0], 8, 57, 14, 1); R(g, '#14100c', 14, 58, 2, 2);
    R(g, CREAM[3], 14, 46, 4, 4); R(g, GRN[1], 15, 47, 2, 2); R(g, CREAM[3], 15, 50, 2, 8); R(g, CREAM[3], 17, 53, 3, 1); R(g, CREAM[3], 17, 56, 2, 1);
  });

  /* Order of Souls: lantern-lit witch-doctor stilt hut */
  reg('op_tent_skull', 120, 116, 60, 112, function (g) {
    H.ground(g, 120, 116, 110);
    /* low uneven stilts */
    [[14, 12], [40, 14], [78, 10], [102, 13]].forEach(function (p) { R(g, WD[0], p[0], 84, 5, p[1] + 14); R(g, '#3a2418', p[0] + 1, 84, 3, p[1] + 14); R(g, WD[1], p[0] + 3, 84, 1, p[1] + 14); });
    /* crooked dark-timber body, listing to the left */
    for (var y = 36; y < 88; y++) { var lean = Math.round((y - 36) * -0.07); R(g, y % 6 < 1 ? '#1a1018' : '#2a1a26', 18 + lean, y, 84, 1); if (y % 6 === 3) R(g, '#3a2638', 18 + lean, y, 84, 1); }
    for (var pb = 0; pb < 6; pb++) { var bx = 20 + pb * 15; R(g, '#14100c', bx, 36, 2, 52); R(g, '#4a3040', bx + 1, 36, 1, 52); }
    R(g, '#14100c', 14, 82, 92, 6); R(g, WD[1], 15, 83, 90, 4);
    /* crooked purple roof with a sagging ridge and trailing drapes */
    for (var r = 0; r < 12; r++) { var w = Math.round(4 + r * 4.8), y2 = 12 + r * 3, sag = Math.round(Math.sin(r * 0.5) * 1.3); for (var x = -w; x <= w; x++) R(g, (((x + w) >> 2) + r) & 1 ? PLUM[2] : PLUM[1], 58 + x + sag, y2, 1, 3); R(g, PLUM[3], 58 - w + sag, y2, w * 2 + 1, 1); R(g, PLUM[0], 58 - w + sag, y2 + 2, w * 2 + 1, 1); }
    for (var dr = 0; dr < 7; dr++) { var dx = 6 + dr * 16, dl = 12 + (dr * 7 % 9); R(g, PLUM[0], dx, 46, 7, dl); R(g, PLUM[2], dx + 1, 46, 5, dl - 1); R(g, PLUM[3], dx + 1, 46, 1, dl - 1); R(g, PLUM[1], dx + 5, 46, 1, dl - 1); }
    /* curtained door with a purple lantern glow */
    R(g, '#14100c', 44, 50, 28, 36); R(g, '#2a0a3a', 45, 51, 26, 35); dith(g, '#8a46e0', 45, 51, 26, 35, 0); R(g, PLUM[0], 44, 50, 4, 36); R(g, PLUM[2], 45, 51, 3, 34); R(g, PLUM[0], 68, 50, 4, 36); R(g, PLUM[2], 69, 51, 3, 34);
    R(g, '#d8f0ff', 55, 60, 6, 4); R(g, '#14100c', 57, 61, 2, 2);
    /* strings of glowing bottle-lanterns: violet, green and blue glass */
    [[10, 44, 112, 52, 0], [10, 58, 112, 66, 1]].forEach(function (s, si) {
      var n = 9; for (var i = 0; i <= n; i++) { var f = i / n, x = Math.round(s[0] + (s[2] - s[0]) * f), y = Math.round(s[1] + (s[3] - s[1]) * f + Math.sin(f * Math.PI) * 6);
        R(g, '#14100c', x, y, 2, 1);
        if (i % 1 === 0 && i > 0 && i < n) { var col = [['#6a2ae0', '#b88aff'], ['#2ae06a', '#a8ffb8'], ['#2a8ae0', '#a8e0ff']][(i + si) % 3]; R(g, '#14100c', x - 1, y + 1, 5, 9); R(g, col[0], x, y + 2, 3, 7); R(g, col[1], x, y + 2, 1, 6); R(g, '#fff', x + 1, y + 4, 1, 1); R(g, col[0], x, y, 3, 2); } }
    });
    /* skull totems on poles flanking the door */
    [[6, 1], [106, 0]].forEach(function (t) { var x = t[0]; R(g, WD[0], x + 4, 58, 4, 44); R(g, '#4a3040', x + 5, 58, 2, 44); for (var k = 0; k < 4; k++) R(g, PLUM[2], x + 3, 66 + k * 8, 6, 2);
      R(g, '#14100c', x, 44, 12, 14); R(g, CREAM[2], x + 1, 45, 10, 11); R(g, CREAM[3], x + 1, 45, 3, 8); R(g, '#14100c', x + 2, 49, 3, 3); R(g, '#14100c', x + 7, 49, 3, 3); R(g, t[1] ? '#8aff6a' : '#b88aff', x + 3, 50, 1, 1); R(g, t[1] ? '#8aff6a' : '#b88aff', x + 8, 50, 1, 1); R(g, '#14100c', x + 5, 53, 2, 2); R(g, CREAM[1], x + 3, 56, 6, 2); });
    /* brazier with violet incense (smoke drifts as an overlay) */
    R(g, '#14100c', 20, 92, 14, 3); R(g, ST[1], 21, 93, 12, 1); R(g, '#14100c', 22, 95, 3, 10); R(g, '#14100c', 29, 95, 3, 10); R(g, '#14100c', 20, 86, 14, 7); R(g, '#3a3a46', 21, 87, 12, 5); R(g, '#8a46e0', 23, 85, 8, 3); R(g, '#d8b0ff', 25, 85, 4, 1);
    /* Glowing Skull & Eye sign */
    R(g, '#14100c', 84, 90, 2, 16); R(g, '#14100c', 84, 90, 22, 2); R(g, '#14100c', 86, 92, 1, 4); R(g, '#14100c', 102, 92, 1, 4);
    R(g, '#14100c', 82, 96, 24, 20); R(g, '#2a0a3a', 83, 97, 22, 18); R(g, PLUM[2], 83, 97, 22, 1);
    R(g, CREAM[3], 88, 99, 12, 9); R(g, '#14100c', 90, 102, 3, 3); R(g, '#14100c', 96, 102, 3, 3); R(g, '#8aff6a', 91, 103, 1, 1); R(g, '#8aff6a', 97, 103, 1, 1); R(g, CREAM[1], 90, 108, 8, 3);
    R(g, '#14100c', 89, 111, 10, 3); R(g, '#b88aff', 90, 112, 8, 1); R(g, '#fff', 93, 112, 2, 1);
  });

  /* Merchant Alliance: the harbor master's cargo office */
  reg('op_tent_trade', 128, 100, 64, 96, function (g) {
    H.ground(g, 128, 100, 94);
    /* navy-and-white clerk's booth: horizontal siding, white trim */
    R(g, '#14100c', 22, 38, 84, 50); for (var y = 39; y < 87; y += 4) { R(g, (y / 4 | 0) & 1 ? NAVY[2] : NAVY[1], 23, y, 82, 3); R(g, NAVY[3], 23, y, 82, 1); R(g, NAVY[0], 23, y + 3, 82, 1); }
    for (var cp = 22; cp <= 104; cp += 41) { R(g, CREAM[3], cp, 38, 3, 50); R(g, CREAM[1], cp + 2, 38, 1, 50); }
    R(g, CREAM[3], 22, 38, 84, 2);
    /* low slate pitched roof with white bargeboards */
    gable(g, 64, 10, 54, 9, NAVY, 5); R(g, CREAM[3], 8, 36, 112, 3); R(g, CREAM[1], 8, 38, 112, 1); R(g, NAVY[0], 10, 39, 108, 1);
    R(g, WD[0], 62, 6, 4, 6); R(g, '#14100c', 66, 4, 12, 6); R(g, CREAM[3], 67, 5, 10, 4); R(g, NAVY[2], 69, 6, 6, 2);
    /* service window with a ledger desk and brass bell */
    R(g, '#14100c', 34, 52, 60, 28); R(g, '#241a10', 35, 53, 58, 26); dith(g, '#ffb23a', 35, 53, 58, 26, 0);
    R(g, WD[0], 30, 78, 68, 6); R(g, WD[2], 31, 78, 66, 3); R(g, WD[3], 31, 78, 66, 1);
    R(g, CREAM[2], 44, 70, 22, 9); R(g, CREAM[3], 44, 70, 22, 1); R(g, '#14100c', 54, 70, 1, 9); R(g, '#3a3a46', 46, 73, 6, 1); R(g, '#3a3a46', 57, 73, 7, 1); R(g, '#14100c', 68, 66, 1, 12); L(g, '#e8dcc0', 72, 78, 70, 68, 1); R(g, '#b3302e', 70, 66, 3, 2);
    R(g, GOLD[1], 82, 74, 10, 5); R(g, GOLD[3], 83, 71, 8, 4); R(g, GOLD[2], 84, 70, 6, 2); R(g, GOLD[3], 86, 68, 2, 2);                   /* brass service bell */
    /* striped awning over the window */
    for (var x = 24; x < 104; x++) { var ci = (((x - 24) / 8) | 0) & 1 ? NAVY : CREAM; R(g, ci[2], x, 42, 1, 9); R(g, ci[3], x, 42, 1, 1); R(g, ci[1], x, 50, 1, 1); }
    for (var sc = 0; sc < 10; sc++) { var cx = 24 + sc * 8, ci2 = sc & 1 ? CREAM : NAVY; R(g, ci2[2], cx, 51, 8, 2); R(g, ci2[1], cx + 2, 53, 4, 1); }
    R(g, WD[0], 22, 40, 84, 2);
    /* stacked tea/silk crates, rum casks, woven animal cages */
    crate(g, 4, 76, 14); crate(g, 4, 62, 14); R(g, RED[2], 7, 66, 8, 3); crate(g, 18, 80, 12); R(g, '#14100c', 5, 70, 12, 1);
    R(g, TEAL[2], 8, 79, 6, 4); R(g, CREAM[3], 9, 80, 4, 1);
    barrel(g, 108, 70, 14, 18, '#c0392b'); barrel(g, 98, 76, 12, 14, '#c0392b'); R(g, '#14100c', 111, 76, 1, 1); R(g, CREAM[3], 112, 74, 5, 2);
    function cage(x, y) { R(g, '#14100c', x, y, 18, 18); R(g, '#8a5a30', x + 1, y + 1, 16, 16); for (var i = 0; i < 16; i += 3) { R(g, '#c8935a', x + 1, y + 2 + i, 16, 1); R(g, '#5a3a1c', x + 2 + i, y + 1, 1, 16); } R(g, '#14100c', x + 4, y + 6, 10, 8); R(g, '#3a2a1a', x + 5, y + 7, 8, 6); R(g, '#ffd166', x + 6, y + 8, 1, 1); R(g, '#ffd166', x + 10, y + 8, 1, 1); R(g, '#14100c', x + 3, y - 2, 12, 3); }
    cage(90, 62); R(g, WD[0], 18, 84, 90, 2);
    /* Compass Rose & Scales sign */
    R(g, '#14100c', 4, 30, 2, 22); R(g, '#14100c', 4, 30, 20, 2); R(g, '#14100c', 8, 32, 1, 5); R(g, '#14100c', 20, 32, 1, 5);
    R(g, '#14100c', 2, 36, 24, 22); R(g, NAVY[1], 3, 37, 22, 20); R(g, CREAM[3], 3, 37, 22, 1);
    R(g, CREAM[3], 13, 39, 2, 16); R(g, CREAM[3], 6, 46, 16, 2); L(g, GOLD[2], 8, 41, 20, 53, 1); L(g, GOLD[2], 20, 41, 8, 53, 1); R(g, '#e63946', 13, 39, 2, 4); R(g, GOLD[3], 12, 45, 4, 4);
    R(g, CREAM[3], 6, 52, 6, 1); R(g, CREAM[3], 16, 52, 6, 1); R(g, CREAM[3], 8, 50, 1, 2); R(g, CREAM[3], 19, 50, 1, 2);
  });
})();
