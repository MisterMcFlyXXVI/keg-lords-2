/* Keg Lords - Golden Sands buildings, drawn to the blueprint: three compact red-roofed timber shops on the NW islet,
   a booth for the east islet and the tall red-tiled Captain's Head Tavern on the central hub.
   Flat pixel rects, 4-tone ramps, dither, 1px dark outline (added by the baker), grounded contact shadow. */
(function () {
  'use strict';
  var S = Storefront, H = S.h, K = S.ramps, WD = K.WD, ST = K.ST, RED = K.RED, CREAM = K.CREAM, GOLD = K.GOLD;
  var R = H.R, dith = H.dith, reg = H.reg, planks = H.planks, gable = H.gable, window2 = H.window2, barrel = H.barrel;
  function shadow(g, x, y, w) { R(g, 'rgba(10,20,27,.34)', x, y, w, 3); R(g, 'rgba(10,20,27,.2)', x + 3, y + 3, w - 6, 1); }
  function door(g, x, y, w, h) { R(g, WD[0], x - 1, y - 1, w + 2, h + 1); R(g, '#2a1a10', x, y, w, h); R(g, WD[1], x + (w >> 1), y, 1, h); R(g, WD[3], x, y, w, 1); R(g, GOLD[2], x + (w >> 1) - 2, y + (h >> 1), 1, 2); }
  function chimney(g, x, y) { R(g, ST[1], x, y, 7, 14); R(g, ST[2], x, y, 3, 14); R(g, ST[3], x, y, 7, 1); R(g, ST[0], x + 6, y, 1, 14); dith(g, ST[0], x + 1, y + 6, 5, 6, 0); }
  function sign(g, x, y, w, glyph) {
    R(g, WD[0], x + (w >> 1), y - 5, 1, 5); R(g, WD[0], x, y - 1, w, 1);
    R(g, WD[0], x - 1, y, w + 2, 10); R(g, WD[2], x, y + 1, w, 8); R(g, WD[3], x, y + 1, w, 1); R(g, WD[1], x, y + 8, w, 1);
    glyph(g, x + (w >> 1), y + 5);
  }
  var G = {
    coin: function (g, cx, cy) { R(g, GOLD[1], cx - 2, cy - 2, 5, 5); R(g, GOLD[3], cx - 1, cy - 1, 3, 3); R(g, GOLD[2], cx, cy, 2, 2); },
    blade: function (g, cx, cy) { R(g, '#c8d0d8', cx, cy - 3, 1, 5); R(g, GOLD[2], cx - 2, cy + 1, 5, 1); R(g, WD[0], cx, cy + 2, 1, 2); },
    coat: function (g, cx, cy) { R(g, '#7a1f22', cx - 3, cy - 2, 7, 5); R(g, '#e0594a', cx - 3, cy - 2, 7, 1); R(g, GOLD[3], cx, cy - 1, 1, 4); },
    compass: function (g, cx, cy) { R(g, GOLD[1], cx - 3, cy - 3, 7, 7); R(g, '#e8f4f8', cx - 2, cy - 2, 5, 5); R(g, '#b3302e', cx, cy - 2, 1, 3); R(g, '#243040', cx, cy + 1, 1, 2); }
  };
  /* a: tall two-storey trading house; b: open-fronted stall with a striped awning; c: low hut with a stove chimney */
  function shop(g, v, glyph) {
    var W = 76, hh = v === 'a' ? 86 : 72, gy = hh - 4;
    shadow(g, 4, gy, W - 8);
    var wallTop = v === 'a' ? 40 : 34;
    planks(g, 9, wallTop, W - 18, gy - wallTop, WD);
    if (v === 'a') { R(g, WD[1], 9, 58, W - 18, 2); R(g, WD[3], 9, 58, W - 18, 1); window2(g, 16, 46, 9, 9, true); window2(g, W - 25, 46, 9, 9, true); R(g, WD[1], 26, 60, 24, 2); }
    if (v === 'c') chimney(g, 52, 6);
    gable(g, W >> 1, v === 'a' ? 6 : 4, 36, v === 'a' ? 11 : 10, RED, 4);
    R(g, WD[0], 2, v === 'a' ? 37 : 32, W - 4, 1);
    if (v === 'b') {                                              /* awning stripes + counter */
      for (var i = 0; i < 8; i++) R(g, i & 1 ? '#f4ead0' : RED[2], 12 + i * 6, 34, 6, 7);
      R(g, WD[0], 12, 41, 48, 1); dith(g, RED[0], 12, 38, 48, 3, 0);
      R(g, WD[2], 12, 50, 52, 6); R(g, WD[3], 12, 50, 52, 1);
      barrel(g, 14, gy - 12, 10, 12, GOLD[2]);
    } else { door(g, (W >> 1) - 6, gy - 20, 12, 20); window2(g, 14, v === 'a' ? gy - 20 : 42, 10, 9, true); window2(g, W - 24, v === 'a' ? gy - 20 : 42, 10, 9, true); }
    sign(g, W - 20, wallTop + 4, 16, glyph);
    R(g, WD[1], 9, gy - 2, W - 18, 2); dith(g, WD[0], 9, gy - 5, W - 18, 3, 1);
  }
  reg('gs_shop_a', 76, 86, 38, 84, function (g) { shop(g, 'a', G.coin); });
  reg('gs_shop_b', 76, 72, 38, 70, function (g) { shop(g, 'b', G.blade); });
  reg('gs_shop_c', 76, 72, 38, 70, function (g) { shop(g, 'c', G.coat); });
  /* east-islet storage booth: low, open, tarp roof */
  reg('gs_booth', 60, 52, 30, 50, function (g) {
    shadow(g, 3, 46, 54);
    R(g, WD[1], 6, 18, 3, 30); R(g, WD[1], 51, 18, 3, 30); R(g, WD[3], 6, 18, 1, 30);
    R(g, WD[2], 8, 36, 44, 10); R(g, WD[3], 8, 36, 44, 1); R(g, WD[0], 8, 45, 44, 1);
    gable(g, 30, 6, 28, 5, RED, 4);
    barrel(g, 12, 30, 9, 11, GOLD[2]); R(g, WD[2], 38, 28, 10, 8); R(g, WD[3], 38, 28, 10, 1); R(g, WD[0], 38, 35, 10, 1);
    sign(g, 22, 12, 16, G.compass);
  });
  /* the Captain's Head Tavern: red-tiled three-storey hall */
  reg('gs_tavern', 156, 138, 78, 136, function (g) {
    shadow(g, 6, 132, 144);
    planks(g, 16, 82, 124, 50, WD);                                   /* ground floor */
    R(g, CREAM[2], 24, 52, 108, 30); dith(g, CREAM[1], 24, 52, 108, 30, 0);   /* plaster first floor, timber frame */
    for (var i = 0; i < 7; i++) R(g, WD[1], 24 + i * 18, 52, 2, 30); R(g, WD[1], 24, 52, 108, 2); R(g, WD[1], 24, 80, 108, 3); R(g, CREAM[3], 26, 54, 104, 1);
    window2(g, 34, 60, 11, 12, true); window2(g, 70, 60, 14, 12, true); window2(g, 110, 60, 11, 12, true);
    chimney(g, 108, 4); chimney(g, 36, 10);
    gable(g, 78, 6, 74, 15, RED, 5);                                  /* main tiled roof */
    gable(g, 36, 32, 20, 6, RED, 4); gable(g, 120, 32, 20, 6, RED, 4);  /* dormer gables */
    window2(g, 31, 40, 9, 8, true); window2(g, 116, 40, 9, 8, true);
    R(g, WD[0], 2, 51, 152, 1); R(g, WD[2], 12, 80, 132, 3); R(g, WD[3], 12, 80, 132, 1);
    window2(g, 26, 94, 14, 14, true); window2(g, 116, 94, 14, 14, true);
    door(g, 66, 98, 24, 34); R(g, WD[0], 64, 94, 28, 3); R(g, WD[3], 65, 95, 26, 1);   /* double doors under a lintel */
    R(g, GOLD[2], 70, 90, 16, 3);
    sign(g, 126, 84, 22, function (gg, cx, cy) { R(gg, '#e9e4d0', cx - 3, cy - 3, 7, 5); R(gg, '#10161c', cx - 2, cy - 2, 1, 2); R(gg, '#10161c', cx + 1, cy - 2, 1, 2); R(gg, '#a4161a', cx - 3, cy - 4, 7, 1); });
    R(g, WD[0], 58, 100, 1, 4); R(g, '#ffe08a', 57, 104, 3, 4); R(g, '#ffe08a', 96, 104, 3, 4); R(g, WD[0], 97, 100, 1, 4);
    barrel(g, 18, 118, 11, 14, GOLD[2]); barrel(g, 30, 122, 10, 12, GOLD[2]);
    R(g, WD[2], 104, 120, 14, 12); R(g, WD[3], 104, 120, 14, 1); R(g, WD[1], 104, 126, 14, 1);
    R(g, ST[2], 62, 130, 32, 3); R(g, ST[3], 62, 130, 32, 1);        /* stone step */
  });
})();
