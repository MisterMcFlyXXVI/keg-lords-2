/* Keg Lords — specialty cosmetic catalogue: twelve classic nautical sets plus two themed suites
   (VAULT-13 PIONEER and ANGEL'S SHARE barrelhouse), their sail emblems, figureheads, lights, gun/wheel/capstan finishes,
   gear skins, coats, a pet outfit each, and the outpost finishing touches (moored sloop at the pier, warm tavern windows).
   Everything is flat pixel rects with 4-tone ramps; palettes feed the existing bakers. */
(function () {
  'use strict';
  var C = Cosmetics, L = Art.LIVERIES;
  function night() { var h = new Date().getHours(); return h >= 17 || h < 6; }   /* dusk onward: the tavern windows blaze */
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }

  /* ---------------------------------------------------------- hull liveries (index continues after 9) */
  var HULLS = [
    ['CASTAWAY BILGE RAT', '#c9b99a', '#8a7a5a', '#6b5334', '#6b4a2a', '#a89878', 'PATCHED BURLAP CANVAS ON A SALT-BLEACHED HULL.', 1200],
    ['GRAND ADMIRAL', '#1d3a70', '#0e1a30', '#f9c74f', '#14284a', '#f9c74f', 'NAVY CANVAS, GOLD BRAID, ADMIRALTY OAK.', 3600],
    ['ROYAL SOVEREIGN', '#5a2aa0', '#2a1060', '#f9c74f', '#2a1060', '#f9c74f', 'ROYAL VIOLET WITH A GOLD CROWN STITCHED ON.', 4000],
    ['CRIMSON SEA DOG', '#b3302e', '#6a1a10', '#e8c2a0', '#3a0f10', '#e8c2a0', 'BLOOD-RED CANVAS, SOOT-DARK PLANKS.', 2400],
    ['DEEP-SEA KRAKEN', '#1d6f8b', '#0e2e36', '#8ae0ea', '#0e2e36', '#8ae0ea', 'HIDE-TEAL SAILS ABOVE A DROWNED HULL.', 3000],
    ['ABYSSAL OCEAN CRAWLER', '#103a44', '#061a22', '#7dffd1', '#06121a', '#7dffd1', 'ABYSS BLACK, BIOLUMINESCENT TRIM.', 3800],
    ['TROPICAL PARROT', '#52b788', '#2d6a4f', '#e63946', '#a9743f', '#f9c74f', 'JUNGLE GREEN, SCARLET EDGE, GOLD TRIM.', 2200],
    ['ASHEN DRAGON', '#4a1a10', '#2a0a06', '#e85d04', '#1a0a06', '#ffd166', 'SCORCHED CANVAS WITH A FURNACE EDGE.', 3400],
    ['DARK ADVENTURER', '#34344a', '#1a1a28', '#8a8aa0', '#14141e', '#a8a8c0', 'TWILIGHT GREY, STEEL TRIM, NO QUESTIONS.', 2600],
    ['GILDED PHOENIX', '#e0a93a', '#a8761a', '#e85d04', '#5a2a0a', '#ffe08a', 'GOLD CANVAS WITH AN EMBER EDGE.', 5200],
    ['OBSIDIAN NIGHTFALL', '#241a34', '#0a0810', '#7a4ab0', '#0a0810', '#b88ae6', 'BLACK GLASS HULL, VIOLET CANVAS.', 4600],
    ["ATHENA'S FORTUNE", '#8affc8', '#3aa890', '#f0fff8', '#3a6a68', '#d8fff0', 'MINT GHOST-CANVAS ON A MOONLIT HULL.', 6000],
    ['VAULT-13 PIONEER', '#1f4fa8', '#10306a', '#f9c61a', '#1f4fa8', '#f9c61a', 'COBALT RIVETED HULL, HAZARD-YELLOW TRIM.', 7200],
    ["ANGEL'S SHARE BARRELHOUSE", '#c8a060', '#8a6a38', '#e08a2a', '#2a1a10', '#b87333', 'ALLIGATOR-CHARRED OAK, BURLAP AND AMBER.', 7200]
  ];
  var base = L.length;
  HULLS.forEach(function (h, i) {
    L.push({ name: h[0], sail: h[1], shade: h[2], edge: h[3], hull: h[4], trim: h[5] });
    C.ITEMS.push({ id: 'hull_' + (base + i), cat: 'shipwright', slot: 'hull', val: String(base + i), name: h[0] + ' HULL', price: h[7], desc: h[6] });
  });
  function hid(i) { return base + i; }

  /* ---------------------------------------------------------- emblems (sail 544x104 canvas; centre 272,34) */
  function rects(g, ex, ey, list) { list.forEach(function (r) { R(g, r[0], ex + r[1], ey + r[2], r[3], r[4]); }); }
  var EM = {
    atom: function (g, ex, ey, Lv) {            /* cog ring with a lightning bolt */
      var y = '#f9c61a', d = '#10306a', ch = '#dfe8f0';
      for (var a = 0; a < 8; a++) { var an = a * Math.PI / 4; R(g, d, ex + Math.cos(an) * 11 - 3, ey + Math.sin(an) * 11 - 3, 6, 6); R(g, y, ex + Math.cos(an) * 11 - 2, ey + Math.sin(an) * 11 - 2, 4, 4); }
      for (var yy = -9; yy <= 9; yy++) { var hw = Math.round(Math.sqrt(81 - yy * yy)); R(g, d, ex - hw - 1, ey + yy, hw * 2 + 2, 1); }
      for (yy = -8; yy <= 8; yy++) { var h2 = Math.round(Math.sqrt(64 - yy * yy)); R(g, ch, ex - h2, ey + yy, h2 * 2, 1); }
      for (yy = -5; yy <= 5; yy++) { var h3 = Math.round(Math.sqrt(25 - yy * yy)); R(g, '#1f4fa8', ex - h3, ey + yy, h3 * 2, 1); }
      rects(g, ex, ey, [[y, 1, -6, 3, 3], [y, -1, -3, 3, 3], [y, 1, 0, 3, 3], [y, -1, 3, 3, 3], ['#fff3b0', 2, -6, 1, 3]]);
    },
    still: function (g, ex, ey, Lv) {           /* copper pot-still and a wheat sheaf */
      var o = '#2a1a10', c1 = '#b87333', c2 = '#e0a060', c3 = '#7a4a1c';
      rects(g, ex, ey, [[o, -14, -2, 17, 15], [c3, -13, -1, 15, 13], [c1, -12, 0, 13, 11], [c2, -11, 1, 3, 8], [o, -8, -8, 9, 7], [c1, -7, -7, 7, 6], [c2, -6, -7, 2, 5],
        [o, -2, -14, 4, 7], [c1, -1, -13, 2, 6], [o, 0, -14, 14, 3], [c1, 1, -13, 12, 1], [o, 11, -14, 3, 12], [c3, 12, -12, 1, 10], [c3, -9, 5, 7, 1]]);
      for (var i = 0; i < 4; i++) { R(g, o, ex + 14 + i * 2 - 1, ey - 4 + i, 3, 11 - i); R(g, '#f0c070', ex + 14 + i * 2, ey - 3 + i, 1, 9 - i); }
      rects(g, ex, ey, [[o, 13, 6, 9, 5], ['#b87333', 14, 7, 7, 2], [o, 17, 11, 2, 3]]);
    },
    crown: function (g, ex, ey, Lv) {
      var o = '#3a2a08', a = '#f9c74f', b = '#c9a227';
      rects(g, ex, ey, [[o, -12, -2, 25, 13], [a, -11, -1, 23, 11], [b, -11, 6, 23, 3], [o, -12, -10, 5, 9], [a, -11, -9, 3, 7], [o, -2, -13, 5, 12], [a, -1, -12, 3, 10], [o, 8, -10, 5, 9], [a, 9, -9, 3, 7],
        ['#e63946', -1, 1, 3, 3], ['#2a9d8f', -8, 2, 2, 2], ['#2a9d8f', 6, 2, 2, 2]]);
    },
    anchor: function (g, ex, ey, Lv) {
      var o = '#10141c', a = '#c9d6dc';
      rects(g, ex, ey, [[o, -2, -13, 5, 5], [a, -1, -12, 3, 3], [o, -9, -8, 19, 4], [a, -8, -7, 17, 2], [o, -2, -9, 5, 21], [a, -1, -9, 3, 19], [o, -12, 3, 6, 8], [a, -11, 4, 4, 5], [o, 7, 3, 6, 8], [a, 8, 4, 4, 5], [o, -10, 9, 21, 4], [a, -9, 10, 19, 2]]);
    },
    parrot: function (g, ex, ey, Lv) {
      var o = '#10241a';
      rects(g, ex, ey, [[o, -6, -11, 14, 22], ['#e63946', -5, -10, 12, 20], ['#f9c74f', -5, 0, 6, 8], ['#2a9d8f', 1, 2, 5, 9], [o, 4, -9, 8, 8], ['#e63946', 5, -8, 6, 6], ['#fdf6e3', 6, -8, 4, 3], ['#10141c', 8, -7, 2, 2], ['#f9c74f', 10, -5, 4, 3], ['#10141c', 12, -3, 2, 2], ['#f9c74f', -3, 10, 2, 5], ['#2a9d8f', -2, 11, 2, 6]]);
    },
    phoenix: function (g, ex, ey, Lv) {
      var o = '#3a1008';
      rects(g, ex, ey, [[o, -4, -4, 9, 16], ['#e85d04', -3, -3, 7, 14], ['#ffd166', -1, -1, 3, 9], [o, -14, -8, 11, 9], ['#e85d04', -13, -7, 9, 7], ['#ffd166', -11, -6, 5, 3], [o, 4, -8, 11, 9], ['#e85d04', 5, -7, 9, 7], ['#ffd166', 7, -6, 5, 3],
        [o, -2, -12, 5, 8], ['#ffd166', -1, -11, 3, 6], ['#e63946', 0, 12, 1, 4], ['#e85d04', -3, 12, 2, 3], ['#ffd166', 2, 12, 2, 4]]);
    }
  };
  var EMCOL = { atom: '#f9c61a', still: '#b87333', crown: '#f9c74f', anchor: '#c9d6dc', parrot: '#e63946', phoenix: '#e85d04' };
  var EMNAME = { atom: ['GEAR AND LIGHTNING', 'COG RING, CRACKLING BOLT.', 1300], still: ['POT-STILL AND WHEAT', 'COPPER STILL, WHEAT SHEAF.', 1300], crown: ['GOLDEN CROWN', 'A CROWN IN GOLD THREAD.', 900], anchor: ['STEEL ANCHOR', 'HONEST IRON.', 700], parrot: ['SCARLET PARROT', 'LOUD AND PROUD.', 800], phoenix: ['EMBER PHOENIX', 'RISES WITH THE ROAR.', 1400] };
  Object.keys(EM).forEach(function (k) {
    Px.EMB[k] = EM[k];
    Art.EMB[k] = function (g, ex, ey) { R(g, '#14100c', ex - 3, ey - 3, 7, 7); R(g, EMCOL[k], ex - 2, ey - 2, 5, 5); R(g, '#fdf6e3', ex - 1, ey - 1, 2, 2); };
    C.ITEMS.push({ id: 'em_' + k, cat: 'shipwright', slot: 'emblem', val: k, name: EMNAME[k][0], price: EMNAME[k][2], desc: EMNAME[k][1] });
  });

  /* ---------------------------------------------------------- classic sail crests: one distinct crest per set (12 in all) */
  function cP(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function cL(g, col, x0, y0, x1, y1, t) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); t = t || 1;
    for (var i = 0; i <= n; i++) R(g, col, Math.round(x0 + (x1 - x0) * i / n - (t - 1) / 2), Math.round(y0 + (y1 - y0) * i / n - (t - 1) / 2), t, t);
  }
  var CREST = {
    /* heraldic lion, claws out, on a gold mane */
    lion: function (g, ex, ey, L) {
      var k = '#241a0a', a = '#e0a93a', b = '#f9c74f', d = '#a8761a', hi = '#ffe08a';
      for (var i = 0; i < 14; i++) { var an = i / 14 * Math.PI * 2; R(g, k, ex + Math.cos(an) * 11 - 2, ey - 4 + Math.sin(an) * 11 - 2, 5, 5); }
      for (i = 0; i < 14; i++) { var a2 = i / 14 * Math.PI * 2; R(g, i & 1 ? a : d, ex + Math.cos(a2) * 10 - 2, ey - 4 + Math.sin(a2) * 10 - 2, 4, 4); }
      R(g, a, ex - 6, ey - 10, 13, 12); R(g, b, ex - 6, ey - 10, 13, 2); R(g, hi, ex - 4, ey - 9, 5, 2);
      R(g, k, ex - 3, ey - 6, 3, 3); R(g, k, ex + 1, ey - 6, 3, 3); cP(g, hi, ex - 2, ey - 5); cP(g, hi, ex + 2, ey - 5);
      R(g, k, ex - 1, ey - 2, 4, 2);
      R(g, d, ex - 4, ey + 2, 10, 9); R(g, a, ex - 3, ey + 3, 7, 7);
      R(g, a, ex + 4, ey + 1, 4, 3); R(g, b, ex + 6, ey - 2, 3, 3); R(g, hi, ex + 7, ey - 2, 1, 1);
      R(g, a, ex - 6, ey + 9, 3, 5); R(g, a, ex + 2, ey + 9, 3, 5); R(g, d, ex - 6, ey + 13, 3, 1); R(g, d, ex + 2, ey + 13, 3, 1);
      for (i = 0; i < 4; i++) R(g, d, ex - 12 + i, ey + 3 + i * 2, 2, 2);
    },
    /* a gold key, wards down */
    goldkey: function (g, ex, ey, L) {
      var k = '#2a1c04', a = '#f9c74f', b = '#e0a93a', hi = '#fff3b0';
      R(g, k, ex - 9, ey - 15, 14, 13); R(g, a, ex - 8, ey - 14, 12, 11); R(g, b, ex - 8, ey - 14, 12, 2);
      R(g, L.sail, ex - 5, ey - 11, 6, 5); R(g, b, ex - 5, ey - 11, 6, 1);
      R(g, k, ex - 3, ey - 3, 5, 17); R(g, a, ex - 2, ey - 2, 3, 15); R(g, hi, ex - 2, ey - 2, 1, 15);
      R(g, k, ex + 1, ey + 4, 6, 3); R(g, a, ex + 1, ey + 5, 5, 1); R(g, k, ex + 1, ey + 8, 5, 3); R(g, a, ex + 1, ey + 9, 4, 1);
      R(g, k, ex - 7, ey + 13, 9, 3); R(g, a, ex - 6, ey + 13, 8, 1);
    },
    /* skull over crossed bones */
    skullx: function (g, ex, ey, L) {
      var k = '#14100c', b = '#f4f7ff', d = '#c9c2b8';
      cL(g, k, ex - 13, ey + 7, ex + 11, ey - 11, 3); cL(g, k, ex + 13, ey + 7, ex - 11, ey - 11, 3);
      cL(g, b, ex - 12, ey + 6, ex + 10, ey - 10, 1); cL(g, b, ex + 12, ey + 6, ex - 10, ey - 10, 1);
      R(g, b, ex - 15, ey - 13, 4, 4); R(g, b, ex + 11, ey + 5, 4, 4); R(g, b, ex + 11, ey - 13, 4, 4); R(g, b, ex - 15, ey + 5, 4, 4);
      R(g, k, ex - 8, ey - 9, 17, 16); R(g, b, ex - 7, ey - 8, 15, 12); R(g, b, ex - 5, ey + 4, 11, 4); R(g, d, ex - 7, ey + 2, 15, 2);
      R(g, k, ex - 4, ey - 5, 4, 5); R(g, k, ex + 2, ey - 5, 4, 5); R(g, '#2fa4b8', ex - 3, ey - 4, 2, 2); R(g, '#2fa4b8', ex + 3, ey - 4, 2, 2);
      R(g, k, ex - 1, ey + 0, 3, 3);
      for (var t = 0; t < 4; t++) R(g, k, ex - 4 + t * 3, ey + 6, 1, 2);
    },
    /* a coiling tentacle with suckers */
    tentacle: function (g, ex, ey, L) {
      var k = '#06231c', a = '#1f6f66', b = '#2fa4b8', hi = '#7dffd1';
      var path = [[-2, -14], [5, -9], [8, -2], [4, 5], [-3, 9], [-2, 14]];
      for (var i = 0; i < path.length - 1; i++) {
        for (var t = 0; t <= 6; t++) {
          var f = t / 6, x = ex + path[i][0] + (path[i + 1][0] - path[i][0]) * f, y = ey + path[i][1] + (path[i + 1][1] - path[i][1]) * f;
          var rr = Math.round(7 - (i * 6 + t) * 0.16);
          R(g, k, x - rr, y - rr, rr * 2 + 1, rr * 2 + 1);
          R(g, a, x - rr + 1, y - rr + 1, rr * 2 - 1, rr * 2 - 1);
          R(g, b, x - rr + 1, y - rr + 1, Math.max(1, rr - 1), Math.max(1, rr - 1));
          if (rr > 3) cP(g, hi, x - rr + 1, y - rr + 1);
        }
      }
      var pk = [[-4, -6], [6, -4], [7, 2], [3, 9], [-1, 13]];
      pk.forEach(function (p) { R(g, k, ex + p[0] - 1, ey + p[1] - 1, 4, 4); R(g, '#e0d2c4', ex + p[0], ey + p[1], 2, 2); cP(g, '#8f7f7c', ex + p[0], ey + p[1]); });
    },
    /* red crab, claws raised */
    crab: function (g, ex, ey, L) {
      var k = '#14100c', r1 = '#b3302e', r2 = '#e0594a', hi = '#ffd6c8';
      R(g, k, ex - 10, ey - 9, 3, 7); R(g, k, ex + 5, ey - 9, 3, 7);
      R(g, '#fdf6e3', ex - 10, ey - 10, 3, 3); R(g, '#fdf6e3', ex + 5, ey - 10, 3, 3);
      R(g, k, ex - 9, ey + 1, 19, 13); R(g, r1, ex - 8, ey + 2, 17, 11); R(g, r2, ex - 8, ey + 2, 17, 3); R(g, hi, ex - 6, ey + 3, 6, 1);
      R(g, k, ex - 17, ey - 4, 8, 8); R(g, r1, ex - 16, ey - 3, 6, 6); R(g, r2, ex - 16, ey - 3, 6, 2);
      R(g, k, ex + 9, ey - 4, 8, 8); R(g, r1, ex + 10, ey - 3, 6, 6); R(g, r2, ex + 10, ey - 3, 6, 2);
      R(g, k, ex - 15, ey + 3, 3, 3); R(g, k, ex + 12, ey + 3, 3, 3);
      for (var i = 0; i < 4; i++) { R(g, k, ex - 8 + i * 5, ey + 12, 2, 3); cL(g, k, ex - 8 + i * 5, ey + 15, ex - 10 + i * 5, ey + 17, 1); }
    },
    /* two dragon fangs over a scaled jaw */
    dragonfang: function (g, ex, ey, L) {
      var k = '#14100c', a = '#f4f7ff', b = '#c9d6dc', sc = '#4a1a10', gum = '#8a1024';
      R(g, sc, ex - 14, ey - 14, 29, 9); R(g, '#6a2a14', ex - 14, ey - 14, 29, 2);
      for (var i = 0; i < 5; i++) R(g, '#e85d04', ex - 12 + i * 6, ey - 11, 1, 5);
      R(g, gum, ex - 14, ey - 6, 29, 4); R(g, '#c4303a', ex - 12, ey - 6, 25, 1);
      cL(g, k, ex - 9, ey - 3, ex - 6, ey + 15, 3); cL(g, a, ex - 9, ey - 3, ex - 6, ey + 13, 1);
      cL(g, k, ex + 8, ey - 3, ex + 5, ey + 15, 3); cL(g, a, ex + 8, ey - 3, ex + 5, ey + 13, 1);
      cL(g, b, ex - 8, ey - 1, ex - 7, ey + 10, 1); cL(g, b, ex + 7, ey - 1, ex + 6, ey + 10, 1);
    },
    /* eight-point compass star, north in red */
    compassstar: function (g, ex, ey, L) {
      var k = '#14100c', g1 = '#f9c74f', g2 = '#ffe08a', d = '#a8761a', r = '#c1121f';
      var pts = [[0, -16], [4, -4], [11, -11], [5, 0], [16, 0], [5, 3], [11, 11], [4, 5], [0, 16], [-4, 5], [-11, 11], [-5, 3], [-16, 0], [-5, 0], [-11, -11], [-4, -4]];
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], q = pts[(i + 1) % pts.length];
        var n = 16;
        for (var t = 0; t <= n; t++) {
          var f = t / n, ax = ex, ay = ey, bx = ex + p[0], by = ey + p[1], cx2 = ex + q[0], cy2 = ey + q[1];
          if (t === n) break;
          var u = t / n, x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
          R(g, i & 1 ? g2 : g1, x, y, 1, 1);
        }
        cL(g, d, ex, ey, ex + p[0], ey + p[1], 1);
      }
      R(g, r, ex - 1, ey - 16, 3, 6); R(g, '#fdf6e3', ex - 1, ey - 16, 1, 3);
      R(g, k, ex - 2, ey - 2, 5, 5); R(g, g2, ex - 1, ey - 1, 3, 3);
    },
    /* phoenix wing, swept up */
    phoenixwing: function (g, ex, ey, L) {
      var k = '#3a1008', a = '#e85d04', b = '#ffd166', c = '#e63946';
      for (var i = 0; i < 5; i++) {
        var w = 26 - i * 4, x = ex - 13 + i * 2, y = ey - 10 + i * 5;
        R(g, k, x - 1, y - 1, w + 2, 6); R(g, i & 1 ? a : b, x, y, w, 4); R(g, k, x, y + 3, w, 1);
        R(g, b, x, y, 2, 4);
      }
      R(g, k, ex + 8, ey - 14, 9, 9); R(g, c, ex + 9, ey - 13, 7, 7); R(g, b, ex + 11, ey - 11, 3, 3);
      R(g, a, ex - 4, ey + 14, 3, 3); R(g, b, ex + 1, ey + 15, 2, 2);
    },
    /* obsidian crystal cluster */
    obsidian: function (g, ex, ey, L) {
      var k = '#07060c', a = '#241a34', b = '#4a2a6a', hi = '#b88ae6';
      function shard(x, top, hw, h) {
        for (var y = 0; y < h; y++) {
          var ww = Math.max(1, Math.round(hw * Math.min(1, y / (h * 0.55))));
          R(g, k, x - ww - 1, top + y, ww * 2 + 2, 1);
          R(g, y < h * 0.5 ? b : a, x - ww, top + y, ww * 2, 1);
          R(g, hi, x - ww, top + y, 1, 1);
          if ((y & 3) === 2) cP(g, k, x + ww - 1, top + y);
        }
      }
      shard(ex - 8, ey - 8, 6, 21); shard(ex + 7, ey - 4, 5, 17); shard(ex, ey - 14, 5, 26);
      R(g, k, ex - 15, ey + 11, 31, 4); R(g, a, ex - 14, ey + 11, 29, 2); R(g, hi, ex - 12, ey + 11, 6, 1);
    },
    /* mystic eye with a slit pupil and rays */
    eye: function (g, ex, ey, L) {
      var k = '#14100c', w0 = '#fdf6e3', ir = '#2fa4b8', gl = '#8ef0ff', pu = '#0a141b';
      for (var i = -15; i <= 15; i++) { var hh = Math.round(9 * Math.sqrt(Math.max(0, 1 - (i / 15) * (i / 15)))); R(g, k, ex + i, ey - hh, 1, hh * 2 + 1); }
      for (i = -13; i <= 13; i++) { var h2 = Math.round(7 * Math.sqrt(Math.max(0, 1 - (i / 13) * (i / 13)))); R(g, w0, ex + i, ey - h2 + 1, 1, h2 * 2 - 1); }
      for (i = -5; i <= 5; i++) { var h3 = Math.round(5 * Math.sqrt(Math.max(0, 1 - (i / 5) * (i / 5)))); R(g, ir, ex + i, ey - h3, 1, h3 * 2 + 1); }
      R(g, gl, ex - 2, ey - 4, 2, 2); R(g, pu, ex - 1, ey - 5, 3, 11);
      R(g, k, ex - 2, ey + 1, 5, 2);
      for (i = 0; i < 6; i++) { var an = i / 6 * Math.PI * 2; R(g, k, ex + Math.cos(an) * 13 - 1, ey + Math.sin(an) * 12 - 1, 3, 3); R(g, gl, ex + Math.cos(an) * 13, ey + Math.sin(an) * 12, 1, 1); }
    }
  };
  var CRESTMETA = {
    lion: ['LION RAMPANT CREST', 1200, '#f9c74f', 'A GOLD LION WITH ITS CLAWS OUT.'],
    goldkey: ['GOLD KEY CREST', 1100, '#f9c74f', 'A HEAVY GILDED KEY, WARDS DOWN.'],
    skullx: ['SKULL AND CROSSBONES CREST', 1000, '#f4f7ff', 'BONES BEHIND, SKULL IN FRONT.'],
    tentacle: ['TENTACLE CREST', 1100, '#2fa4b8', 'ONE COILING ARM, SUCKERS SHOWING.'],
    crab: ['CRAB CLAW CREST', 900, '#e0594a', 'TWO CLAWS, ONE VERY BAD TEMPER.'],
    dragonfang: ['DRAGON FANG CREST', 1400, '#e85d04', 'TWO FANGS OVER A SCALED JAW.'],
    compassstar: ['COMPASS STAR CREST', 900, '#ffe08a', 'EIGHT POINTS. NORTH IS RED.'],
    phoenixwing: ['PHOENIX WING CREST', 1400, '#e85d04', 'A WING OF FIVE FEATHER BARS.'],
    obsidian: ['OBSIDIAN CRYSTAL CREST', 1500, '#b88ae6', 'BLACK GLASS SHARDS, VIOLET EDGE.'],
    eye: ['MYSTIC EYE CREST', 1500, '#2fa4b8', 'IT LOOKS BACK AT YOU.'],
    anchor: ['STEEL ANCHOR', 700, '#c9d6dc', 'HONEST IRON.'],
    parrot: ['SCARLET PARROT', 800, '#e63946', 'LOUD AND PROUD.']
  };
  Object.keys(CREST).forEach(function (k) {
    if (k === 'anchor' || k === 'parrot') return;          /* already sold as em_anchor / em_parrot */
    Px.EMB[k] = CREST[k];
    C.ITEMS.push({ id: 'em_' + k, cat: 'shipwright', slot: 'emblem', val: k, name: CRESTMETA[k][0], price: CRESTMETA[k][1], desc: CRESTMETA[k][3] });
  });

  /* ---------------------------------------------------------- classic figureheads: a carved bow piece per set */
  var FIGS = {
    anchor: function (g) {
      R(g, '#14100c', 54, -7, 8, 3); R(g, '#c9d6dc', 55, -7, 6, 1);
      R(g, '#14100c', 57, -4, 3, 10); R(g, '#c9d6dc', 58, -4, 1, 9);
      R(g, '#14100c', 52, 1, 11, 3); R(g, '#c9d6dc', 53, 2, 9, 1);
      R(g, '#14100c', 51, -1, 2, 6); R(g, '#14100c', 62, -1, 2, 6);
      R(g, '#c9d6dc', 52, 0, 1, 4); R(g, '#c9d6dc', 62, 0, 1, 4);
    },
    lion: function (g) {
      R(g, '#241a0a', 53, -5, 11, 9); R(g, '#e0a93a', 54, -4, 9, 7); R(g, '#f9c74f', 55, -4, 6, 2);
      R(g, '#241a0a', 56, -2, 2, 2); R(g, '#241a0a', 60, -2, 2, 2); R(g, '#241a0a', 58, 1, 2, 2);
      R(g, '#a8761a', 54, 3, 9, 2); R(g, '#f9c74f', 63, 0, 2, 3);
    },
    goldkey: function (g) {
      R(g, '#2a1c04', 54, -7, 7, 6); R(g, '#f9c74f', 55, -6, 5, 4); R(g, '#2a1c04', 56, -5, 3, 2);
      R(g, '#2a1c04', 56, -1, 4, 7); R(g, '#f9c74f', 57, -1, 2, 6);
      R(g, '#f9c74f', 59, 2, 3, 1); R(g, '#f9c74f', 59, 4, 2, 1);
    },
    skullx: function (g) {
      R(g, '#14100c', 51, -1, 12, 2); R(g, '#f4f7ff', 52, -1, 10, 1);
      R(g, '#14100c', 54, -6, 8, 7); R(g, '#f4f7ff', 55, -5, 6, 5); R(g, '#14100c', 56, -4, 2, 2); R(g, '#14100c', 59, -4, 2, 2); R(g, '#14100c', 57, -1, 2, 1);
    },
    tentacle: function (g) {
      var p = [[2, -6], [6, -5], [7, -1], [4, 3], [7, 5]];
      for (var i = 0; i < p.length; i++) { R(g, '#06231c', 53 + p[i][0] - 2, p[i][1] - 2, 5, 5); R(g, '#2fa4b8', 53 + p[i][0] - 1, p[i][1] - 1, 3, 3); R(g, '#7dffd1', 53 + p[i][0] - 1, p[i][1] - 1, 1, 1); }
      R(g, '#e0d2c4', 60, -3, 2, 2); R(g, '#e0d2c4', 59, 2, 2, 2);
    },
    crab: function (g) {
      R(g, '#14100c', 54, -1, 7, 5); R(g, '#b3302e', 55, 0, 5, 4); R(g, '#e0594a', 55, 0, 5, 1);
      R(g, '#14100c', 51, -5, 4, 4); R(g, '#e0594a', 52, -4, 2, 2); R(g, '#14100c', 62, -5, 4, 4); R(g, '#e0594a', 63, -4, 2, 2);
      R(g, '#fdf6e3', 55, -4, 2, 2); R(g, '#fdf6e3', 59, -4, 2, 2);
    },
    parrot: function (g) {
      R(g, '#14100c', 55, -5, 6, 9); R(g, '#e63946', 56, -4, 4, 8); R(g, '#2a9d8f', 56, 2, 4, 2);
      R(g, '#fdf6e3', 60, -3, 4, 3); R(g, '#14100c', 62, -2, 2, 2); R(g, '#f9c74f', 60, -1, 2, 2);
      R(g, '#e63946', 53, 3, 4, 2);
    },
    dragonfang: function (g) {
      R(g, '#4a1a10', 52, -6, 12, 5); R(g, '#6a2a14', 52, -6, 12, 1); R(g, '#e85d04', 54, -5, 1, 3); R(g, '#e85d04', 58, -5, 1, 3); R(g, '#8a1024', 52, -2, 12, 2);
      R(g, '#14100c', 55, 0, 3, 6); R(g, '#f4f7ff', 56, 0, 1, 5); R(g, '#14100c', 60, 0, 3, 5); R(g, '#f4f7ff', 61, 0, 1, 4);
    },
    compassstar: function (g) {
      var pts = [[0, -7], [2, -2], [7, -3], [3, 0], [6, 4], [1, 3], [0, 6], [-1, 3], [-6, 4], [-3, 0], [-7, -3], [-2, -2]];
      for (var i = 0; i < pts.length; i++) R(g, i & 1 ? '#ffe08a' : '#f9c74f', 58 + pts[i][0], pts[i][1], 1, 1);
      R(g, '#14100c', 57, -1, 3, 3); R(g, '#c1121f', 58, -7, 1, 3);
    },
    phoenixwing: function (g) {
      for (var i = 0; i < 4; i++) { R(g, '#3a1008', 53 + i, -5 + i * 3, 11 - i * 2, 3); R(g, i & 1 ? '#e85d04' : '#ffd166', 54 + i, -5 + i * 3, 9 - i * 2, 1); }
      R(g, '#e63946', 61, -6, 2, 3); R(g, '#ffd166', 62, -6, 1, 1);
    },
    obsidian: function (g) {
      for (var i = 0; i < 3; i++) { var x = 54 + i * 4, h = 6 + (i === 1 ? 3 : 0); R(g, '#07060c', x, -h, 4, h + 4); R(g, '#4a2a6a', x + 1, -h + 1, 2, h + 2); R(g, '#b88ae6', x + 1, -h + 1, 1, 2); }
      R(g, '#07060c', 52, 2, 14, 3); R(g, '#241a34', 53, 2, 12, 1);
    },
    eye: function (g) {
      R(g, '#14100c', 52, -4, 13, 6); R(g, '#fdf6e3', 53, -3, 11, 4); R(g, '#2fa4b8', 56, -3, 5, 4); R(g, '#0a141b', 58, -4, 1, 6); R(g, '#8ef0ff', 56, -2, 1, 1);
    }
  };
  var FIGMETA = {
    anchor: ['ANCHOR FIGUREHEAD', 1500], lion: ['LION FIGUREHEAD', 2000], goldkey: ['GOLD KEY FIGUREHEAD', 1900],
    skullx: ['SKULL AND CROSSBONES FIGUREHEAD', 1800], tentacle: ['TENTACLE FIGUREHEAD', 1900], crab: ['CRAB CLAW FIGUREHEAD', 1700],
    parrot: ['PARROT FIGUREHEAD', 1700], dragonfang: ['DRAGON FANG FIGUREHEAD', 2200], compassstar: ['COMPASS STAR FIGUREHEAD', 1800],
    phoenixwing: ['PHOENIX WING FIGUREHEAD', 2300], obsidian: ['OBSIDIAN CRYSTAL FIGUREHEAD', 2400], eye: ['MYSTIC EYE FIGUREHEAD', 2400]
  };
  Object.keys(FIGS).forEach(function (k) {
    Art.FIG[k] = FIGS[k];
    C.ITEMS.push({ id: 'fg_' + k, cat: 'shipwright', slot: 'figurehead', val: k, name: FIGMETA[k][0], price: FIGMETA[k][1], desc: 'A CARVED BOW PIECE FOR THE ' + k.toUpperCase() + ' SET.' });
  });

  /* ---------------------------------------------------------- a matching hat for every classic set */
  var HATSET = {
    bilgerag: ['CASTAWAY HEADRAG', '#8a7a5a', '#4a3f2a', '#c9b99a'],
    gadbicorn: ['GRAND ADMIRAL BICORN', '#14284a', '#0a1428', '#f9c74f'],
    sovcrown: ['ROYAL SOVEREIGN CROWN', '#5a2aa0', '#2a1060', '#f9c74f'],
    dogband: ['SEA DOG BANDANA', '#a4161a', '#6a040f', '#e8c2a0'],
    deephat: ['KRAKEN-HIDE TRICORN', '#1d6f8b', '#0e2e36', '#8ae0ea'],
    crawlerhood: ['ABYSSAL HOOD', '#103a44', '#061a22', '#7dffd1'],
    parrcap: ['PARROT FEATHER CAP', '#52b788', '#2d6a4f', '#e63946'],
    ashhelm: ['DRAGON-SCALE HELM', '#4a1a10', '#2a0a06', '#e85d04'],
    darkhood: ['TWILIGHT HOOD', '#34344a', '#1a1a28', '#8a8aa0'],
    phohat: ['PHOENIX PLUME HAT', '#e0a93a', '#a8761a', '#e85d04'],
    nightcrown: ['OBSIDIAN NIGHTFALL CROWN', '#241a34', '#0a0810', '#b88ae6'],
    spectralcirclet: ["ATHENA'S FORTUNE CIRCLET", '#4fa8b8', '#27707f', '#e8ffff'],
    vaulthelm: ['VAULT-13 REBREATHER HELM', '#1f4fa8', '#10306a', '#f9c61a'],
    stillcap: ["DISTILLER'S COPPER HELM", '#8a6a38', '#2a1a10', '#b87333']
  };
  Object.keys(HATSET).forEach(function (k) {
    var h = HATSET[k];
    C.HAT[k] = { name: h[0], hat: h[1], hat2: h[2], trim: h[3] };
    C.ITEMS.push({ id: 'ha_' + k, cat: 'clothier', slot: 'hat', val: k, name: h[0], price: 850, desc: 'THE MATCHING HAT FOR THE ' + h[0].replace(' HAT', '').replace(' CROWN', '').replace(' HOOD', '').replace(' CIRCLET', '').replace(' HELM', '').replace(' BICORN', '').replace(' BANDANA', '').replace(' HEADRAG', '').replace(' TRICORN', '').replace(' CAP', '') + ' SET.' });
  });
  var HATKEYS = Object.keys(HATSET), FIGKEYS = Object.keys(FIGS);

  /* ---------------------------------------------------------- figureheads (bow pixel art, 12px) */
  Art.FIG.atom = function (g) {
    R(g, '#14100c', 54, -4, 8, 8); R(g, '#dfe8f0', 55, -3, 6, 6); R(g, '#1f4fa8', 57, -1, 2, 2); R(g, '#f9c61a', 55, -5, 2, 1); R(g, '#f9c61a', 60, 3, 2, 1);
  };
  Art.FIG.stag = function (g) {
    R(g, '#14100c', 55, -2, 6, 5); R(g, '#7a4a1c', 56, -1, 4, 3); R(g, '#e0a060', 59, 0, 2, 1);
    R(g, '#14100c', 55, -6, 1, 4); R(g, '#e8dcc0', 56, -6, 1, 3); R(g, '#e8dcc0', 54, -7, 2, 1); R(g, '#14100c', 59, -6, 1, 4); R(g, '#e8dcc0', 59, -6, 1, 3); R(g, '#e8dcc0', 60, -7, 2, 1);
  };
  C.ITEMS.push({ id: 'fg_atom', cat: 'shipwright', slot: 'figurehead', val: 'atom', name: 'CHROME ATOM FIGUREHEAD', price: 2100, desc: 'A GLEAMING ATOM LEADS THE WAY.' });
  C.ITEMS.push({ id: 'fg_stag', cat: 'shipwright', slot: 'figurehead', val: 'stag', name: 'STAG & OAK CASK FIGUREHEAD', price: 2100, desc: 'A CARVED STAG ON A CASK STAVE.' });

  /* ---------------------------------------------------------- lanterns */
  Art.LANTERN_COL.radium = '#7dff5a'; Art.LANTERN_COL.still = '#ffb347';
  var lc0 = C.lanternColor;
  C.lanternColor = function () { var l = C.cos().ship.lantern; return l === 'radium' ? '#7dff5a' : l === 'still' ? '#ffb347' : lc0(); };
  C.ITEMS.push({ id: 'ln_radium', cat: 'shipwright', slot: 'lantern', val: 'radium', name: 'RADIUM LANTERNS', price: 1100, desc: 'GREEN GLOW, TICKING FAINTLY.' });
  C.ITEMS.push({ id: 'ln_still', cat: 'shipwright', slot: 'lantern', val: 'still', name: 'AMBER STILL-LAMPS', price: 1000, desc: 'WHISKEY-AMBER LIGHT IN COPPER CAGES.' });

  /* ---------------------------------------------------------- gun / capstan / wheel finishes */
  Art.SHIPPARTS.cannon.vault = ['#10306a', '#f9c61a']; Art.SHIPPARTS.cannon.still = ['#5a3a1c', '#e0a060'];
  Art.SHIPPARTS.capstan.vault = ['#f9c61a', '#10306a']; Art.SHIPPARTS.capstan.still = ['#b87333', '#2a1a10'];
  Art.SHIPPARTS.wheel.vault = ['#10306a', '#7dff5a']; Art.SHIPPARTS.wheel.still = ['#7a4a1c', '#b87333'];

  /* ---------------------------------------------------------- gear skins, coats, hats, blades */
  var WSK = Town.WSK, TSK = Town.TSK;
  WSK.push({ id: 'vault', n: 'VAULT-13', p: 1500, c: ['#0a1a3a', '#1f4fa8', '#f9c61a', '#e8f0ff'] });
  WSK.push({ id: 'charred', n: 'CHARRED-STAVE', p: 1500, c: ['#1a0e08', '#5a3a1c', '#b87333', '#f0c070'] });
  TSK.push({ id: 'vault', n: 'VAULT-13', p: 1000, c: ['#0a1a3a', '#1f4fa8', '#f9c61a', '#e8f0ff'] });
  TSK.push({ id: 'copper', n: 'COPPER POT-STILL', p: 1000, c: ['#2a1a10', '#7a4a1c', '#b87333', '#f0c070'] });
  C.BLADE.vault = { name: 'PLASMA-COIL CUTLASS', blade: '#7dffd1', hilt: '#f9c61a' };
  C.BLADE.charred = { name: 'CHARRED-STAVE CUTLASS', blade: '#3a2a20', hilt: '#b87333' };
  C.ITEMS.push({ id: 'bl_vault', cat: 'weapons', slot: 'blade', val: 'vault', name: 'PLASMA-COIL CUTLASS', price: 1500, desc: 'A GLOWING COIL WHERE THE EDGE SHOULD BE.' });
  C.ITEMS.push({ id: 'bl_charred', cat: 'weapons', slot: 'blade', val: 'charred', name: 'CHARRED-STAVE CUTLASS', price: 1500, desc: 'A BARREL STAVE, ALLIGATOR-CHARRED AND SHARPENED.' });

  var SETS = [
    ['bilge', 'CASTAWAY BILGE RAT SET', 'sloop', 'anchor', 'anchor', 'warm', 'iron', 'oak', 'oak', 'BURLAP CANVAS. A HULL HELD BY HOPE.', 3200, ['bilge', 'CASTAWAY COAT', '#8a7a5a', '#4a3f2a', '#c9b99a'], 'bilgerag', 'bone'],
    ['admiral2', 'GRAND ADMIRAL SET', 'galleon', 'lion', 'lion', 'warm', 'gilded', 'brass', 'gilded', 'THREE MASTS OF NAVY AND GOLD.', 9500, ['grandadm', 'GRAND ADMIRAL COAT', '#14284a', '#0a1428', '#f9c74f'], 'gadbicorn', 'gilded'],
    ['sovereign', 'ROYAL SOVEREIGN SET', 'galleon', 'goldkey', 'goldkey', 'warm', 'gilded', 'brass', 'gilded', 'VIOLET AND GOLD. KNEEL, PLEASE.', 9800, ['sovcoat', 'ROYAL SOVEREIGN COAT', '#5a2aa0', '#2a1060', '#f9c74f'], 'sovcrown', 'gilded'],
    ['crimson', 'CRIMSON SEA DOG SET', 'brigantine', 'skullx', 'skullx', 'ember', 'iron', 'iron', 'oak', 'BLOOD CANVAS, TWO MASTS, ONE GRUDGE.', 6200, ['crimcoat', 'SEA DOG CRIMSON COAT', '#a4161a', '#6a040f', '#e8c2a0'], 'dogband', 'ember'],
    ['deepkraken', 'DEEP-SEA KRAKEN SET', 'brigantine', 'tentacle', 'tentacle', 'ghost', 'obsidian', 'bone', 'bone', 'COLD HIDE-TEAL AND A SIGIL.', 7000, ['deepk', 'DEEP-SEA KRAKEN COAT', '#1d6f8b', '#0e2e36', '#8ae0ea'], 'deephat', 'kraken'],
    ['crawler', 'ABYSSAL OCEAN CRAWLER SET', 'brigantine', 'crab', 'crab', 'ghost', 'ghost', 'ghost', 'obsidian', 'BIOLUMINESCENT TRIM ON AN ABYSS HULL.', 8000, ['crawl', 'ABYSSAL CRAWLER COAT', '#103a44', '#061a22', '#7dffd1'], 'crawlerhood', 'kraken'],
    ['parrot', 'TROPICAL PARROT SET', 'sloop', 'parrot', 'parrot', 'warm', 'brass', 'brass', 'brass', 'JUNGLE GREEN, A LOUD SAIL.', 5200, ['parrcoat', 'TROPICAL PARROT COAT', '#52b788', '#2d6a4f', '#e63946'], 'parrcap', 'parrot'],
    ['ashdrag', 'ASHEN DRAGON SET', 'brigantine', 'dragonfang', 'dragonfang', 'ember', 'ember', 'ember', 'ember', 'SCORCHED CANVAS, DRAGON PROW.', 7400, ['ashdcoat', 'ASHEN DRAGON COAT', '#4a1a10', '#2a0a06', '#e85d04'], 'ashhelm', 'ember'],
    ['darkadv', 'DARK ADVENTURER SET', 'sloop', 'compassstar', 'compassstar', 'ghost', 'obsidian', 'iron', 'obsidian', 'TWILIGHT GREY. NO QUESTIONS ASKED.', 5600, ['darkcoat', 'DARK ADVENTURER COAT', '#34344a', '#1a1a28', '#8a8aa0'], 'darkhood', 'compass'],
    ['phoenix', 'GILDED PHOENIX SET', 'galleon', 'phoenixwing', 'phoenixwing', 'ember', 'gilded', 'brass', 'gilded', 'GOLD CANVAS, EMBER EDGE, THREE MASTS.', 11000, ['phoecoat', 'GILDED PHOENIX COAT', '#e0a93a', '#a8761a', '#e85d04'], 'phohat', 'gilded'],
    ['nightfall', 'OBSIDIAN NIGHTFALL SET', 'brigantine', 'obsidian', 'obsidian', 'ghost', 'obsidian', 'bone', 'obsidian', 'BLACK GLASS AND VIOLET THREAD.', 8600, ['nightcoat', 'OBSIDIAN NIGHTFALL COAT', '#241a34', '#0a0810', '#b88ae6'], 'nightcrown', 'spectral'],
    ['legend', "ATHENA'S FORTUNE SET", 'galleon', 'eye', 'eye', 'ghost', 'ghost', 'ghost', 'ghost', 'A GHOST FLEET IN ONE HULL.', 12500, ['legcoat', "ATHENA'S FORTUNE COAT", '#4fa8b8', '#27707f', '#e8ffff'], 'spectralcirclet', 'spectral'],
    ['vault13', 'VAULT-13 PIONEER SET', 'galleon', 'atom', 'atom', 'radium', 'vault', 'vault', 'vault', 'COBALT AND HAZARD-YELLOW RIVETED HULL. GEAR-AND-LIGHTNING SAILS. CHROME ATOM FIGUREHEAD. RADIUM LANTERNS.', 13500, ['vaultcoat', 'VAULT JUMPSUIT COAT', '#1f4fa8', '#10306a', '#f9c61a'], 'vaulthelm', 'vault'],
    ['angelshare', "ANGEL'S SHARE SET", 'galleon', 'still', 'stag', 'still', 'still', 'still', 'still', 'CHARRED OAK, IRON HOOPS, AMBER BURLAP. COPPER POT-STILL CANNONS.', 13500, ['distiller', "MASTER DISTILLER'S LEATHER APRON", '#7a4a26', '#3a2412', '#b87333'], 'stillcap', 'still']
  ];
  var X = {
    hulls: [], emblems: Object.keys(EM).map(function (k) { return 'em_' + k; }),
    figs: ['fg_atom', 'fg_stag'].concat(FIGKEYS.map(function (k) { return 'fg_' + k; })),
    lights: ['ln_radium', 'ln_still'], coats: ['co_vault', 'co_distiller'],
    hats: ['ha_visor', 'ha_vaulthelm', 'ha_stillcap'].concat(HATKEYS.map(function (k) { return 'ha_' + k; })),
    guns: { vault: ['VAULT RIVET-GUNS', 1400], still: ['COPPER POT-STILL CANNONS', 1400] },
    caps: { vault: ['VAULT CAPSTAN', 900], still: ['COPPER STILL CAPSTAN', 900] },
    wheels: { still: ['BARREL-HEAD HELM WHEEL', 1200], vault: ['REACTOR-DIAL WHEEL', 1200] }
  };
  for (var h = 0; h < HULLS.length; h++) X.hulls.push('hull_' + hid(h));
  X.shipParts = { hullset: [], sailset: [], figset: [], wheelset: [], capset: [], cannonset: [] };
  X.shipSets = [];
  C.COAT.vault = { name: 'VAULT JUMPSUIT COAT', coat: '#1f4fa8', coat2: '#10306a', trim: '#f9c61a' };
  C.COAT.distiller = { name: "MASTER DISTILLER'S LEATHER APRON", coat: '#7a4a26', coat2: '#3a2412', trim: '#b87333' };
  C.HAT.visor = { name: 'POWER-ARMOR VISOR', hat: '#7a8a98', hat2: '#3a4650', trim: '#7dffd1' };
  C.ITEMS.push({ id: 'co_vault', cat: 'clothier', slot: 'coat', val: 'vault', name: 'VAULT JUMPSUIT COAT', price: 1500, desc: 'COBALT JUMPSUIT, YELLOW STENCILLING.' });
  C.ITEMS.push({ id: 'co_distiller', cat: 'clothier', slot: 'coat', val: 'distiller', name: "MASTER DISTILLER'S LEATHER APRON", price: 1500, desc: 'BURNT LEATHER, COPPER RIVETS.' });
  C.ITEMS.push({ id: 'ha_visor', cat: 'clothier', slot: 'hat', val: 'visor', name: 'POWER-ARMOR VISOR', price: 1800, desc: 'A WELDER HELM WITH A GREEN GLASS EYE.' });
  var T = Town.SETS;
  SETS.forEach(function (s, i) {
    var hullIdx = hid({ bilge: 0, admiral2: 1, sovereign: 2, crimson: 3, deepkraken: 4, crawler: 5, parrot: 6, ashdrag: 7, darkadv: 8, phoenix: 9, nightfall: 10, legend: 11, vault13: 12, angelshare: 13 }[s[0]]);
    var cls = window.Cosmetics && Cosmetics.SHIPCLASS ? Cosmetics.SHIPCLASS[s[2]] : null;
    T.push({ id: 'set_' + s[0], name: s[1], price: s[10], hull: hullIdx, 'class': s[2], klass: s[2], emblem: s[3], figurehead: s[4], lantern: s[5], cannon: s[6], capstan: s[7], wheel: s[8], desc: s[9] + (cls ? ' ' + cls.name + ': ' + cls.trait + '.' : ''), hat: s[12], motif: s[13] || 'none' });
    var cd = s[11];
    if (cd[0] !== 'vaultcoat' && cd[0] !== 'distiller') {
      C.COAT[cd[0]] = { name: cd[1], coat: cd[2], coat2: cd[3], trim: cd[4] };
      C.ITEMS.push({ id: 'co_' + cd[0], cat: 'clothier', slot: 'coat', val: cd[0], name: cd[1], price: Math.round(s[10] / 8 / 10) * 10, desc: 'MATCHES THE ' + s[1] + '.' });
      X.coats.push('co_' + cd[0]);
    }
  });

  /* ---------------------------------------------------------- guild milestone coats (granted, never sold) */
  var GUILDCOAT = {
    hoarders: [['hoard10', "HOARDER'S SASH COAT", '#6b4a1a', '#3a2810', '#e0a93a'],
      ['hoard25', 'GILDED TREASURE COAT', '#c9a227', '#6b4a1a', '#fff3b0'],
      ['hoard50', 'TREASURE LORD COAT', '#ffe08a', '#8a6a20', '#fdf6e3']],
    souls: [['soul10', 'ORDER OF SOULS CASSOCK', '#2a3a44', '#141c22', '#7ad7d7'],
      ['soul25', 'BONE-SEWN CASSOCK', '#e8e0cc', '#8a7a5a', '#7ad7d7'],
      ['soul50', 'SPECTRAL ORDER ROBE', '#7ad7d7', '#2f7a88', '#e8ffff']],
    merchant: [['merch10', 'ALLIANCE CLERK COAT', '#2a4a8a', '#14284a', '#f4d58d'],
      ['merch25', "FACTOR'S GILT COAT", '#14284a', '#0a1428', '#e0a93a'],
      ['merch50', 'ALLIANCE LORD COAT', '#3a2a7a', '#1a1040', '#ffe08a']],
    anglers: [['fish10', "HUNTER'S CALL OILSKIN", '#3a5a3a', '#1a2a1a', '#a7c957'],
      ['fish25', 'TIDEWARDEN WADERS', '#1d6f8b', '#0e2e36', '#8ae0ea'],
      ['fish50', "HUNTER'S CALL GRAND COAT", '#52b788', '#1a4a34', '#fff3b0']]
  };
  var GMILESTONE = [];
  var GUILDHAT = {
    hoarders: ["HOARDER'S KNOT", 'GILDED TREASURE TRICORN', 'TREASURE LORD CROWN'],
    souls: ['CASSOCK HOOD', 'BONE-SEWN VEIL', 'SPECTRAL ORDER HALO'],
    merchant: ['ALLIANCE CLERK CAP', "FACTOR'S GILT BICORN", 'ALLIANCE LORD CROWN'],
    anglers: ["HUNTER'S CALL OILSKIN HAT", 'TIDEWARDEN HOOD', "HUNTER'S CALL GRAND HAT"]
  };
  var GUILDMOTIF = {
    hoarders: ["HOARDER'S KEY MOTIF", 'GILDED CHEST MOTIF', 'TREASURE LORD MOTIF'],
    souls: ['CASSOCK SKULL MOTIF', 'BONE-SEWN SKULL MOTIF', 'SPECTRAL ORDER MOTIF'],
    merchant: ['ALLIANCE COMPASS MOTIF', "FACTOR'S GILT COMPASS", 'ALLIANCE LORD COMPASS'],
    anglers: ["HUNTER'S CALL TRIDENT", 'TIDEWARDEN TRIDENT', "HUNTER'S CALL GRAND TRIDENT"]
  };
  var GMOTIF_KIND = { hoarders: 'hoard', souls: 'souls', merchant: 'merchant', anglers: 'anglers' };
  var GHATS = [];
  Object.keys(GUILDCOAT).forEach(function (gid) {
    GUILDCOAT[gid].forEach(function (c, i) {
      var lvl = [10, 25, 50][i];
      C.COAT[c[0]] = { name: c[1], coat: c[2], coat2: c[3], trim: c[4] };
      C.ITEMS.push({ id: 'co_' + c[0], cat: 'clothier', slot: 'coat', val: c[0], name: c[1], price: 0, earn: true, desc: 'A GUILD MILESTONE. EARN IT AT LEVEL ' + lvl + '.' });
      GMILESTONE.push('co_' + c[0]);
      X.coats.push('co_' + c[0]);
      var hn = (GUILDHAT[gid] || [])[i] || (c[1] + ' HAT');
      C.HAT[c[0]] = { name: hn, hat: c[2], hat2: c[3], trim: c[4] };
      C.ITEMS.push({ id: 'ha_' + c[0], cat: 'clothier', slot: 'hat', val: c[0], name: hn, price: 0, earn: true, desc: 'A GUILD MILESTONE HAT. EARN IT AT LEVEL ' + lvl + '.' });
      GHATS.push('ha_' + c[0]);
      var mn = (GUILDMOTIF[gid] || [])[i] || (c[1] + ' MOTIF');
      C.ITEMS.push({ id: 'mo_' + c[0], cat: 'shipwright', slot: 'motif', val: GMOTIF_KIND[gid] + lvl, name: mn, price: 0, earn: true, desc: 'A GUILD MILESTONE SAIL MOTIF. EARN IT AT LEVEL ' + lvl + '.' });
    });
  });
  X.hats = X.hats.concat(GHATS);

  /* ---------------------------------------------------------- v167: 18 themed 3-layer raster ship sets
     Every set registers a per-class hull, cloth sails, figurehead, wheel, capstan, cannons and a bundle set.
     IDs use the sh_ prefix so nothing collides with classic stock. Locks: rank + optional guild level + commendation. */
  var SHIP_SET_DEFS = [
    { key: 'castaway-bilge-rat', name: 'CASTAWAY BILGE RAT', price: 420, rank: 0, motif: 'compass', emblem: 'anchor', crest: 'CARVED DRIFTWOOD', desc: 'BURLAP CANVAS, TAR AND GOOD HOPE.' },
    { key: 'grand-admiral', name: 'GRAND ADMIRAL', price: 2200, rank: 2, motif: 'gilded', emblem: 'crown', crest: 'ADMIRALTY GILT', desc: 'NAVY CANVAS AND GOLD BRAID OVER ADMIRALTY OAK.' },
    { key: 'trade-syndicate', name: 'TRADE SYNDICATE', price: 1150, rank: 0, guild: { id: 'merchant', lv: 10 }, motif: 'merchant', emblem: 'goldkey', crest: 'SYNDICATE LEDGER', desc: 'TEAL LEDGER-STRIPED CANVAS WITH GOLD FITTINGS.' },
    { key: 'anglers-guild', name: "ANGLER'S GUILD", price: 950, rank: 0, guild: { id: 'anglers', lv: 10 }, motif: 'anglers', emblem: 'anchor', crest: 'TIDEWARDEN OAK', desc: 'OILSKIN CANVAS, ROPE AND A CARVED MAW.' },
    { key: 'ruffian-sea-dog', name: 'RUFFIAN SEA DOG', price: 1600, rank: 1, motif: 'compass', emblem: 'skullx', crest: 'RUFFIAN IRONWOOD', desc: 'SCARRED IRONWOOD AND PATCHED BLACK SAILCLOTH.' },
    { key: 'crimson-sea-dog', name: 'CRIMSON SEA DOG', price: 1900, rank: 2, motif: 'ember', emblem: 'phoenixwing', crest: 'CRIMSON BLOOD-OAK', desc: 'BLOOD-RED SAILS AND BRASS-BOUND GUNS.' },
    { key: 'treasure-guild', name: 'TREASURE GUILD', price: 4800, rank: 1, guild: { id: 'hoarders', lv: 10 }, motif: 'hoard', emblem: 'goldkey', crest: 'GILDED TREASURY', desc: 'GREEN-GOLD CANVAS WITH A KEY AND A CHEST.' },
    { key: 'skull-order', name: 'SKULL ORDER', price: 5600, rank: 2, guild: { id: 'souls', lv: 10 }, motif: 'souls', emblem: 'skullx', crest: 'BONE-BOUND ORDER', desc: 'VIOLET-SAILED ORDER SHIP WITH BONE FITTINGS.' },
    { key: 'ocean-crawler', name: 'OCEAN CRAWLER', price: 6400, rank: 3, motif: 'kraken', emblem: 'tentacle', crest: 'ABYSSAL SHELL', desc: 'CRAB-SHELL PLATING AND BIOLUMINESCENT TRIM.' },
    { key: 'parrot', name: 'PARROT', price: 3800, rank: 2, motif: 'parrot', emblem: 'parrot', crest: 'TROPICAL FEATHER', desc: 'JUNGLE CANVAS, SCARLET SAILS AND A GOLD BEAK.' },
    { key: 'wailing-barnacle', name: 'WAILING BARNACLE', price: 8500, rank: 3, commend: 'barnacle', motif: 'kraken', emblem: 'crab', crest: 'BARNACLE CRUST', desc: 'BARNACLE-CRUSTED HULL AND TATTERED TEAL SAILS.' },
    { key: 'forsaken-ashes', name: 'FORSAKEN ASHES', price: 11500, rank: 3, commend: 'devils_roar', motif: 'ember', emblem: 'dragonfang', crest: 'ASHEN BASALT', desc: 'SCORCHED TIMBER AND EMBER-SAILED CANVAS.' },
    { key: 'bone-crusher', name: 'BONE CRUSHER', price: 15000, rank: 4, commend: 'bonecrusher', motif: 'bone', emblem: 'skullx', crest: 'BONE CRUSHER', desc: 'BONE-PLATED OAK WITH A SKULL PROW.' },
    { key: 'reapers-bones', name: "REAPER'S BONES", price: 18000, rank: 4, commend: 'reaper', motif: 'souls', emblem: 'skullx', crest: 'REAPER CRIMSON', desc: 'CRIMSON AND BLACK, BUILT FROM THE RIBS OF AN OLD KILL.' },
    { key: 'dark-adventurer', name: 'DARK ADVENTURER', price: 22000, rank: 4, commend: 'goldhoard', motif: 'compass', emblem: 'compassstar', crest: 'TWILIGHT OBSIDIAN', desc: 'TWILIGHT STEEL AND VIOLET CANVAS.' },
    { key: 'gilded-phoenix', name: 'GILDED PHOENIX', price: 25000, rank: 5, commend: 'voyage10', motif: 'gilded', emblem: 'phoenixwing', crest: 'GILDED PHOENIX', desc: 'GOLD CANVAS, EMBER EDGE AND A PHOENIX PROW.' },
    { key: 'pirate-legend', name: "PIRATE LEGEND (ATHENA'S FORTUNE)", price: 35000, rank: 5, commend: 'legend', motif: 'spectral', emblem: 'eye', crest: 'ATHENA JADE', desc: "ATHENA'S FORTUNE: MINT-GREEN SAILS AND A GHOST-JADE HULL." },
    { key: 'sunken-sorrow', name: 'SUNKEN SORROW', price: 32000, rank: 5, guild: { id: 'any', lv: 50 }, commend: 'wrecks', motif: 'kraken', emblem: 'tentacle', crest: 'SUNKEN ABYSS', desc: 'DROWNED BLUE-PURPLE HULL AND A GLOWING FIGUREHEAD.' }
  ];
  var SHIP_PART_META = {
    hullset: ['HULL', 0.34, 'THE HULL AND TIMBER OF THE %N SET.'],
    sailset: ['SAILS', 0.22, 'THE CLOTH SAILS OF THE %N SET, BILLOWING OR FURLED.'],
    figset: ['FIGUREHEAD', 0.20, 'THE CARVED BOW PIECE OF THE %N SET.'],
    wheelset: ['WHEEL', 0.10, 'THE HELM WHEEL OF THE %N SET.'],
    capset: ['CAPSTAN', 0.08, 'THE CAPSTAN OF THE %N SET.'],
    cannonset: ['CANNONS', 0.14, 'THE DECK GUNS OF THE %N SET.']
  };
  SHIP_SET_DEFS.forEach(function (d) {
    Cosmetics.SHIP_META[d.key] = { key: d.key, name: d.name, price: d.price, rank: d.rank || 0, guild: d.guild || null, commend: d.commend || null, motif: d.motif, emblem: d.emblem, crestName: d.crest, desc: d.desc };
    Object.keys(SHIP_PART_META).forEach(function (slot) {
      var pm = SHIP_PART_META[slot], id = Cosmetics.shipPartId(slot, d.key);
      var price = Math.max(5, Math.round(d.price * pm[1] / 5) * 5);
      var it = { id: id, cat: 'shipwright', slot: slot, val: d.key, setKey: d.key, name: d.name + ' ' + pm[0], price: price, desc: pm[2].replace('%N', d.name), rank: d.rank || 0 };
      if (d.guild) it.guild = d.guild;
      if (d.commend) it.commend = d.commend;
      C.ITEMS.push(it);
      X.shipParts[slot].push(id);
    });
    var sid = 'sh_set_' + d.key;
    var sit = { id: sid, cat: 'shipwright', slot: 'shipset', val: d.key, setKey: d.key, name: d.name + ' SET', price: d.price, desc: d.desc + ' THE COMPLETE SET: HULL, SAILS, FIGUREHEAD, WHEEL, CAPSTAN AND CANNONS.', rank: d.rank || 0 };
    if (d.guild) sit.guild = d.guild;
    if (d.commend) sit.commend = d.commend;
    C.ITEMS.push(sit);
    X.shipSets.push(sid);
  });
  X.shipMeta = SHIP_SET_DEFS;

  /* ---------------------------------------------------------- post-build: rename, add pet outfits */
  X.extend = function (STORES, twItem) {
    /* the milestone coats sit in the coat tab, marked EARN IT until a guild hands one over */
    var ct = null; STORES.cloth.tabs.forEach(function (t) { if (t.id === 'coat') ct = t; });
    if (ct) GMILESTONE.forEach(function (id) {
      if (ct.items.some(function (x) { return x.id === id; })) return;
      var it = Cosmetics.find(id); if (!it) return;
      ct.items.push({ id: id, name: it.name, price: 0, desc: it.desc, pv: { look: 1, slot: 'coat', val: it.val }, req: 0,
        has: function () { return !!Cosmetics.cos().owned[id]; },
        worn: function () { return Cosmetics.cos().pirate.coat === it.val; },
        buy: function () { return { ok: false, msg: 'EARN IT FROM THE GUILD' }; },
        equip: function () { Cosmetics.equip(id); return true; } });
    });
    function rename(store, id, name, desc) { STORES[store].tabs.forEach(function (t) { t.items.forEach(function (it) { if (it.id === id) { it.name = name; if (desc) it.desc = desc; } }); }); }
    rename('weapons', 'w_flint_vault', 'LASER-EMITTER FLINTLOCK', 'A FLINTLOCK WITH A LENS WHERE THE FLINT WAS.');
    rename('weapons', 'w_blunder_vault', 'LASER-EMITTER BLUNDERBUSS');
    rename('weapons', 'w_eye_vault', 'GEIGER-TICK EYE-OF-REACH');
    rename('weapons', 'w_flint_charred', 'POT-STILL FLINTLOCK', 'COPPER BARREL, CHARRED STOCK.');
    rename('outfit', 't_compass_vault', 'GEIGER-TICK COMPASS', 'IT CLICKS FASTER NEAR TROUBLE.');
    rename('outfit', 't_lantern_vault', 'WRIST-COMPUTER LANTERN', 'GREEN GLASS AND A DOZEN TINY BUTTONS.');
    rename('outfit', 't_tankard_copper', 'GLENCAIRN SNIFTER TANKARD', 'A TULIP GLASS IN A COPPER SLEEVE.');
    var pet = (window.Extras && Extras.S().pets && Extras.S().pets.active) || 'dog:0';
    var o = STORES.emporium.tabs[1].items;
    o.push(twItem('pf_radmut', 'WASTELAND RAD-MUT DOG OUTFIT', 900, 'petstyle', 'radmut', 'A GLOWING DOG IN A TINY VAULT COLLAR.', { pet: 'dog:0', fit: 'petstyle', val: 'radmut' }));
    o.push(twItem('pf_cask', 'BARREL-CASK ST. BERNARD OUTFIT', 900, 'petcoat', 'cask', 'A WHISKEY CASK ON THE BACK. WARM AND LOYAL.', { pet: 'dog:0', fit: 'petcoat', val: 'cask' }));
  };

  /* ---------------------------------------------------------- outpost finishing: moored sloop + warm windows */
  function glow(ctx, x, y, w, h, t) {
    ctx.fillStyle = '#14100c'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#ffbe5a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillStyle = '#c9742a'; ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + (w >> 1), y, 1, h); ctx.fillRect(x, y + (h >> 1), w, 1);
    ctx.fillStyle = '#ffd166';
    for (var i = 0; i < 12; i++) { var px = x - 6 + ((i * 5) % (w + 12)), py = y - 5 + ((i * 3) % (h + 10)); if ((px + py + Math.floor(t * 4)) & 1) ctx.fillRect(px, py, 1, 1); }
  }
  /* pixel smoke rings: solid dither-pixel rings that widen, drift and thin as they climb */
  function smokeRings(ctx, cx, cy, t, seed) {
    for (var i = 0; i < 4; i++) {
      var f = ((t * 0.28 + i * 0.25 + (seed % 7) * 0.1) % 1), r = 2 + Math.round(f * 6), x = cx + Math.round(Math.sin(f * 4 + i) * 5 + f * 10), y = cy - Math.round(f * 40);
      var col = f < 0.5 ? '#d8d8e0' : f < 0.8 ? '#a8a8b8' : '#7a7a8a', n = 8 + r;
      for (var k = 0; k < n; k++) { if (f > 0.65 && (k & 1)) continue; var a = k / n * Math.PI * 2; ctx.fillStyle = k % 5 === 0 ? '#ffffff' : col; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.62), 1 + (f < 0.4 ? 1 : 0), 1); }
    }
  }
  function incense(ctx, x, y, t) {
    for (var i = 0; i < 14; i++) {
      var f = ((t * 0.35 + i / 14) % 1), px = x + Math.round(Math.sin(f * 9 + i) * (3 + f * 8)), py = y - Math.round(f * 46);
      ctx.fillStyle = f < 0.4 ? '#d8b0ff' : f < 0.75 ? '#9a5ae0' : '#5a2a9a'; ctx.fillRect(px, py, f < 0.5 ? 2 : 1, f < 0.5 ? 2 : 1);
    }
  }
  /* Outposts are painted at 1:1 from maps/<slug>/ground.png: their piers, tavern windows
     and braziers already carry every prop, so no extra world sprites are layered on top. */
  Extras.world({ actors: function () {} });

  window.Catalog = X;
})();
