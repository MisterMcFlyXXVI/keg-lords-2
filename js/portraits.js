/* Keg Lords — original 32x32 GBA dialogue portraits and the people behind them.
   Captain Ramsey, Larinna, Old Merrick, Madame Olivia, Master Humphrey, Lord Flameheart.
   Busts are baked once from flat pixel rects (3-4 tone ramps, dithered seams, 1px dark outline). */
(function () {
  'use strict';
  var U = Extras.U || Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, ri = U.ri;
  var W = 480, H = 320, OUT = '#0b1020';

  /* ------------------------------------------------------------ bake helpers */
  function mk() { var c = document.createElement('canvas'); c.width = 32; c.height = 32; return c; }
  function outline(g) {
    var im = g.getImageData(0, 0, 32, 32), d = im.data, out = [];
    function a(x, y) { return x < 0 || y < 0 || x > 31 || y > 31 ? 0 : d[(y * 32 + x) * 4 + 3]; }
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push([x, y]);
    g.fillStyle = OUT; out.forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
  }
  function bake(fn, post) {
    var c = mk(), g = c.getContext('2d');
    var d = {
      r: function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); },
      m: function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillRect(32 - x - w, y, w, h); },
      oval: function (cx, cy, rx, ry, col) { g.fillStyle = col; for (var y = -ry; y <= ry; y++) { var w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.3))) + 0.5); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } },
      dith: function (x, y, w, h, c1, c2) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { g.fillStyle = (i + j) & 1 ? c2 : c1; g.fillRect(x + i, y + j, 1, 1); } }
    };
    fn(d);
    outline(g);
    if (post) post(g);
    return c;
  }
  /* shared head: ramp = [dark, shade, base, light] */
  function head(d, k, o) {
    o = o || {};
    d.oval(16, 14, 7, 8, k[1]); d.oval(15, 13, 6, 7, k[2]);
    d.dith(10, 8, 5, 3, k[2], k[3]); d.dith(20, 10, 2, 9, k[2], k[1]);
    d.r(11, 21, 10, 1, k[1]); d.r(16, 14, 2, 3, k[1]); d.r(16, 14, 1, 2, k[3]);
    d.r(8, 14, 1, 3, k[1]); d.r(24, 14, 1, 3, k[1]);
  }
  function eyes(d, col, pup) { d.r(12, 12, 3, 2, '#f4ecd8'); d.r(18, 12, 3, 2, '#f4ecd8'); d.r(13, 12, 2, 2, col || '#1b110c'); d.r(19, 12, 2, 2, col || '#1b110c'); if (pup) { d.r(13, 12, 1, 1, pup); d.r(19, 12, 1, 1, pup); } }

  /* ------------------------------------------------------------ the six busts */
  var BUST = {};

  /* Captain Ramsey: translucent teal-emerald ghost, plumed tricorn, gold-braided coat, glowing tankard */
  BUST.ramsey = bake(function (d) {
    var k = ['#0e3b3a', '#1f7a6e', '#4fc9a8', '#b8f5df'];
    /* coat + gold braid */
    d.r(4, 24, 24, 8, '#0f4a44'); d.r(5, 24, 22, 7, '#16665c'); d.dith(5, 24, 22, 2, '#16665c', '#0f4a44');
    d.r(15, 24, 2, 8, '#f9c74f'); d.r(10, 26, 1, 5, '#c9a227'); d.r(21, 26, 1, 5, '#c9a227');
    d.r(4, 24, 5, 3, '#f9c74f'); d.r(23, 24, 5, 3, '#f9c74f'); d.r(4, 26, 5, 1, '#9a7a14'); d.r(23, 26, 5, 1, '#9a7a14');
    for (var i = 0; i < 3; i++) { d.r(13, 27 + i * 2, 1, 1, '#ffe08a'); d.r(18, 27 + i * 2, 1, 1, '#ffe08a'); }
    head(d, k);
    d.r(10, 18, 12, 4, '#1f7a6e'); d.dith(10, 20, 12, 2, '#1f7a6e', '#0e3b3a'); d.r(14, 19, 4, 1, '#b8f5df');   /* gaunt beard */
    eyes(d, '#e8fff9', null);
    d.r(12, 12, 1, 2, '#0e3b3a'); d.r(20, 12, 1, 2, '#0e3b3a');
    d.r(11, 11, 4, 1, '#0e3b3a'); d.r(18, 11, 4, 1, '#0e3b3a');                                                   /* heavy brows */
    /* plumed tricorn */
    d.r(5, 7, 22, 3, '#0a2a30'); d.r(7, 3, 18, 5, '#12494f'); d.r(7, 3, 18, 1, '#1d6a72');
    d.r(5, 9, 22, 1, '#f9c74f'); d.r(7, 7, 18, 1, '#f9c74f'); d.r(15, 5, 2, 2, '#ffe08a');
    d.r(21, 1, 3, 3, '#b8f5df'); d.r(23, 0, 3, 2, '#4fc9a8'); d.r(25, 2, 3, 4, '#1f7a6e'); d.r(26, 5, 2, 3, '#b8f5df'); d.r(24, 4, 2, 2, '#4fc9a8');
    /* tankard */
    d.r(22, 22, 8, 9, '#6b4423'); d.r(23, 23, 6, 7, '#a8761a'); d.r(23, 23, 2, 7, '#e0a93a'); d.r(22, 21, 8, 2, '#fff3b0'); d.r(30, 24, 2, 4, '#6b4423'); d.r(26, 26, 1, 3, '#7a4a18');
  }, function (g) {   /* ghostly: wispy lower body, dithered holes */
    var im = g.getImageData(0, 0, 32, 32), px = im.data;
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) {
      var i = (y * 32 + x) * 4; if (!px[i + 3]) continue;
      var hole = (y >= 27 && ((x + y) & 1)) || (y >= 29 && (x & 1)) || ((x * 7 + y * 13) % 17 === 0 && y > 14 && y < 24);
      if (hole && !(x >= 22 && y >= 21)) px[i + 3] = 0;       /* the tankard stays solid */
      else if (!(x >= 22 && y >= 21)) px[i + 3] = 215;
    }
    g.putImageData(im, 0, 0);
  });

  /* Larinna: weathered explorer, dark coat, red bandana, scar */
  BUST.larinna = bake(function (d) {
    var k = ['#6b3f22', '#a56a3f', '#d49a68', '#f0c597'];
    d.r(4, 24, 24, 8, '#171b24'); d.r(5, 24, 22, 7, '#252c38'); d.dith(5, 24, 22, 2, '#252c38', '#171b24');
    d.r(4, 24, 5, 2, '#3a4556'); d.r(23, 24, 5, 2, '#3a4556');
    d.r(12, 22, 8, 3, '#171b24'); d.r(13, 24, 6, 1, k[1]);                                                        /* collar */
    for (var i = 0; i < 7; i++) d.r(7 + i * 2, 25 + i, 2, 1, '#6e4a2c');                                         /* strap */
    d.r(14, 29, 3, 3, '#c9a227'); d.r(15, 30, 1, 1, '#6e4a2c');
    d.r(7, 10, 3, 12, '#2a1a12'); d.r(22, 10, 3, 12, '#3a2418'); d.r(6, 18, 2, 7, '#2a1a12');                    /* hair + pony */
    head(d, k);
    eyes(d, '#2a1a12', null); d.r(12, 11, 3, 1, '#3a2418'); d.r(18, 11, 3, 1, '#3a2418');
    d.r(11, 16, 1, 1, k[1]); d.r(21, 16, 1, 1, k[1]); d.r(12, 17, 2, 1, k[1]);                                    /* weather lines */
    d.r(19, 11, 1, 1, '#f0c597'); d.r(20, 12, 1, 1, '#f0c597'); d.r(20, 13, 1, 1, '#f0c597'); d.r(21, 14, 1, 1, '#f0c597'); /* scar */
    d.r(14, 19, 5, 1, '#8a3f3f'); d.r(15, 20, 3, 1, k[1]);
    /* red bandana + knot */
    d.r(8, 5, 17, 5, '#7a1020'); d.r(9, 4, 15, 2, '#b3202e'); d.r(8, 9, 17, 1, '#e04a4a'); d.dith(9, 7, 15, 2, '#b3202e', '#7a1020');
    d.r(23, 8, 4, 3, '#b3202e'); d.r(26, 10, 3, 5, '#7a1020'); d.r(25, 12, 2, 4, '#b3202e'); d.r(11, 6, 2, 1, '#f08a8a'); d.r(16, 6, 2, 1, '#f08a8a');
  });

  /* Old Merrick: double peg-legged angler, scarred, wide-brimmed hat, brass speaking trumpet */
  BUST.merrick = bake(function (d) {
    var k = ['#5b3320', '#8e5636', '#c08458', '#e0aa7e'];
    d.r(0, 24, 32, 8, '#18222e'); d.r(1, 24, 30, 7, '#2b3b4d'); d.dith(1, 24, 30, 2, '#2b3b4d', '#18222e'); d.r(2, 24, 6, 2, '#41566e'); d.r(24, 24, 6, 2, '#41566e');
    for (var i = 0; i < 4; i++) d.r(15, 26 + i * 2, 2, 1, '#c9a227');
    d.r(1, 11, 3, 18, '#4a2f1b'); d.r(1, 11, 1, 18, '#8a5a30'); d.r(0, 14, 5, 1, '#9aa3ab'); d.r(0, 22, 5, 1, '#9aa3ab');   /* propped peg leg */
    head(d, k);
    d.r(10, 17, 12, 6, '#8a9096'); d.dith(10, 17, 12, 2, '#8a9096', '#c4c9ce'); d.r(10, 22, 12, 1, '#555a60'); d.r(13, 18, 6, 1, '#c4c9ce');   /* beard */
    d.r(12, 11, 3, 1, '#c4c9ce'); d.r(18, 11, 3, 1, '#c4c9ce');
    eyes(d, '#1b110c', null);
    d.r(11, 9, 1, 1, '#c24a4a'); d.r(12, 10, 1, 1, '#c24a4a'); d.r(13, 11, 1, 1, '#c24a4a'); d.r(14, 12, 1, 1, '#c24a4a'); d.r(15, 13, 1, 1, '#c24a4a');   /* scar */
    /* wide-brimmed hat */
    d.r(2, 7, 28, 3, '#2b1a0f'); d.r(3, 6, 26, 1, '#6e4a2c'); d.r(9, 1, 14, 6, '#4a2f1b'); d.r(9, 1, 14, 1, '#6e4a2c'); d.r(9, 5, 14, 2, '#1b110c'); d.r(15, 5, 2, 2, '#c9a227');
    d.dith(4, 9, 24, 1, '#2b1a0f', '#4a2f1b');
    /* brass speaking trumpet */
    d.r(19, 19, 4, 3, '#a8761a'); d.r(22, 17, 5, 5, '#e0a93a'); d.r(22, 17, 5, 1, '#ffe08a'); d.r(26, 14, 5, 11, '#e0a93a'); d.r(26, 14, 1, 11, '#ffe08a'); d.r(29, 15, 2, 9, '#5a3d0a'); d.r(30, 16, 1, 7, '#2a1a0a');
  });

  /* Madame Olivia: hooded violet-eyed seer, dark face paint */
  BUST.olivia = bake(function (d) {
    var h = ['#1a0f2e', '#2e1a4d', '#4b2a7a', '#6f45a8'];
    d.r(3, 23, 26, 9, h[1]); d.r(4, 23, 24, 8, h[2]); d.dith(4, 23, 24, 3, h[2], h[1]); d.r(4, 23, 3, 8, h[3]); d.r(10, 24, 12, 1, '#c9a227');
    for (var i = 0; i < 4; i++) d.r(8 + i * 5, 27 + (i & 1) * 2, 1, 1, '#f9c74f');
    d.oval(16, 13, 11, 12, h[1]); d.oval(16, 13, 10, 11, h[2]); d.dith(8, 3, 9, 3, h[2], h[3]);
    d.oval(16, 14, 6, 8, '#b8a6c9'); d.oval(16, 14, 5, 7, '#9a88b0'); d.dith(19, 9, 2, 10, '#9a88b0', '#7d6a8f'); d.dith(12, 8, 4, 2, '#b8a6c9', '#d7c9e3');
    d.r(12, 12, 3, 2, '#e8c9ff'); d.r(18, 12, 3, 2, '#e8c9ff'); d.r(13, 12, 2, 2, '#c24dff'); d.r(19, 12, 2, 2, '#c24dff');   /* glowing violet eyes */
    d.r(11, 11, 5, 1, '#7a2dd0'); d.r(17, 11, 5, 1, '#7a2dd0'); d.r(12, 14, 3, 1, '#7a2dd0'); d.r(18, 14, 3, 1, '#7a2dd0');
    d.r(12, 15, 1, 4, '#120a1f'); d.r(20, 15, 1, 4, '#120a1f'); d.r(16, 7, 1, 3, '#120a1f'); d.r(15, 19, 3, 1, '#120a1f'); d.r(16, 20, 1, 2, '#120a1f');   /* face paint */
    d.r(14, 17, 5, 1, '#5a2a6a');
    d.r(14, 22, 5, 2, '#c9a227'); d.r(16, 22, 1, 2, '#ffe08a');
  });

  /* Master Humphrey: greed-cursed merchant, tarnished gold plates on his cheek, ring of brass keys */
  BUST.humphrey = bake(function (d) {
    var k = ['#6b3b25', '#a5603c', '#d28d5c', '#f2b988'];
    d.r(3, 24, 26, 8, '#06301f'); d.r(4, 24, 24, 7, '#0d5a38'); d.dith(4, 24, 24, 2, '#0d5a38', '#06301f'); d.r(4, 24, 4, 7, '#1b8a56');
    d.r(14, 24, 4, 8, '#f9c74f'); d.r(14, 24, 1, 8, '#ffe08a'); d.r(5, 24, 6, 1, '#f9c74f'); d.r(21, 24, 6, 1, '#f9c74f');
    for (var i = 0; i < 3; i++) { d.r(8, 27 + i * 2, 2, 1, '#c9a227'); d.r(22, 27 + i * 2, 2, 1, '#c9a227'); }
    d.r(11, 22, 10, 3, '#f4ecd8'); d.r(13, 23, 6, 1, '#c9bda4');                                                    /* ruff */
    d.r(8, 8, 3, 7, '#8a9096'); d.r(22, 8, 3, 7, '#8a9096');
    head(d, k);
    d.r(11, 6, 11, 3, k[2]); d.dith(12, 5, 8, 2, k[3], k[2]); d.r(13, 5, 7, 1, '#6e6a60');                        /* thin comb-over */
    eyes(d, '#ffd24a', '#7a4a00'); d.r(12, 10, 3, 1, '#4a3a2a'); d.r(18, 10, 3, 1, '#4a3a2a');
    d.r(12, 18, 9, 3, '#f4ecd8'); d.r(12, 18, 9, 1, '#6b1018'); d.r(12, 20, 9, 1, '#6b1018'); for (var t = 0; t < 4; t++) d.r(13 + t * 2, 19, 1, 1, '#c9bda4'); d.r(11, 18, 1, 2, '#6b1018'); d.r(21, 18, 1, 2, '#6b1018');   /* greedy grin */
    /* tarnished gold fused to the cheek */
    d.r(8, 14, 5, 6, '#6b5a1f'); d.r(9, 15, 4, 4, '#a28a2d'); d.r(9, 15, 2, 1, '#d4b94a'); d.r(8, 17, 1, 1, '#3a3010'); d.r(12, 16, 1, 1, '#3a3010'); d.dith(13, 14, 2, 6, k[2], '#a28a2d');
    d.r(10, 18, 1, 1, '#d4b94a');
    /* ring of brass keys */
    d.r(22, 24, 8, 1, '#a8761a'); d.r(21, 25, 1, 5, '#a8761a'); d.r(30, 25, 1, 5, '#a8761a'); d.r(22, 30, 8, 1, '#a8761a'); d.r(22, 25, 8, 5, '#0d5a38');
    d.r(23, 26, 2, 5, '#e0a93a'); d.r(26, 27, 2, 5, '#c9a227'); d.r(29, 26, 2, 4, '#e0a93a'); d.r(23, 26, 2, 1, '#ffe08a'); d.r(26, 27, 2, 1, '#ffe08a'); d.r(23, 30, 1, 2, '#5a3d0a'); d.r(28, 31, 1, 1, '#5a3d0a');
  });

  /* Senior Factor Vance: Trade Syndicate clerk, navy coat, brass spectacles, ledger and pen */
  BUST.vance = bake(function (d) {
    var k = ['#6b4a3a', '#a5785e', '#d2a385', '#f0c8a8'];
    /* navy coat with a brass-ruled collar */
    d.r(3, 24, 26, 8, '#0a1428'); d.r(4, 24, 24, 7, '#14284a'); d.dith(4, 24, 24, 2, '#14284a', '#0a1428'); d.r(4, 24, 3, 7, '#2a4a8a');
    d.r(11, 24, 10, 2, '#f4ecd8'); d.r(12, 26, 8, 1, '#c9bda4');
    d.r(14, 26, 4, 6, '#e0a93a'); d.r(14, 26, 1, 6, '#ffe08a'); d.r(14, 28, 4, 1, '#5a3d0a');
    /* ledger on the left, pen nib on the right */
    d.r(3, 26, 9, 6, '#1b110c'); d.r(4, 27, 7, 4, '#e8d5a7'); d.r(5, 28, 5, 1, '#5a4630'); d.r(5, 30, 5, 1, '#5a4630');
    d.r(22, 24, 2, 8, '#3d2412'); d.r(23, 22, 2, 3, '#c9bda4'); d.r(24, 21, 1, 1, '#8a7a5a');
    head(d, k);
    d.r(11, 7, 11, 2, '#2a2a34'); d.dith(12, 6, 9, 2, '#3a3a44', '#2a2a34'); d.r(13, 6, 7, 1, '#4a4a56');   /* oiled hair */
    eyes(d, '#7a8a98', '#2a3038');
    /* brass spectacles */
    d.r(9, 11, 5, 1, '#e0a93a'); d.r(9, 15, 5, 1, '#e0a93a'); d.r(9, 11, 1, 5, '#e0a93a'); d.r(13, 11, 1, 5, '#e0a93a');
    d.r(18, 11, 5, 1, '#e0a93a'); d.r(18, 15, 5, 1, '#e0a93a'); d.r(18, 11, 1, 5, '#e0a93a'); d.r(22, 11, 1, 5, '#e0a93a');
    d.r(14, 12, 4, 1, '#c9a227');
    d.r(12, 18, 3, 1, '#4a3a2a'); d.r(18, 18, 3, 1, '#4a3a2a'); d.r(13, 20, 7, 1, '#8a5a48'); d.r(15, 19, 1, 1, k[2]);   /* thin mouth */
    d.r(8, 20, 1, 3, k[1]); d.r(23, 20, 1, 3, k[1]);
  });

  /* ---- outpost keepers ---- */
  BUST.hoarder = bake(function (d) {
    var k = ['#6b4a32', '#9c7050', '#c99a72', '#e8c09a'];
    d.r(2, 23, 28, 9, '#0b2f1a'); d.r(3, 23, 26, 8, '#14603a'); d.dith(3, 23, 26, 2, '#14603a', '#0b2f1a');
    d.r(4, 23, 24, 3, '#1f8a52'); d.r(12, 26, 8, 6, '#f2c14e'); d.r(13, 27, 6, 4, '#a8761a');   /* coin pouch */
    d.r(9, 26, 3, 3, '#ffe08a'); d.r(6, 29, 3, 3, '#e0a93a');
    head(d, k); d.r(10, 4, 12, 4, '#14351f'); d.r(9, 2, 14, 3, '#0d2416'); d.dith(10, 5, 12, 2, '#1f5a34', '#14351f');  /* green hood */
    eyes(d, '#ffd24a', '#7a4a00'); d.r(13, 20, 6, 1, '#5a2a1a'); d.r(15, 21, 1, 1, '#ffe08a');
    d.r(21, 14, 2, 1, '#c9a227');
  });
  BUST.wright = bake(function (d) {
    var k = ['#5a4030', '#8a6248', '#b98a68', '#dbaf8a'];
    d.r(3, 24, 26, 8, '#2a1c12'); d.r(4, 24, 24, 7, '#4a3220'); d.dith(4, 24, 24, 2, '#4a3220', '#2a1c12');   /* leather apron */
    d.r(11, 24, 10, 5, '#8a6a3a'); d.r(12, 25, 8, 3, '#6b5028');
    d.r(22, 22, 3, 10, '#5b3a1a'); d.r(21, 20, 5, 4, '#8a8f96'); d.r(21, 20, 5, 1, '#c8ccd2');   /* hammer */
    head(d, k); d.r(10, 6, 12, 2, '#a83a2a'); d.r(9, 7, 14, 1, '#7a2418');                    /* bandana */
    eyes(d, '#2a2a2a', '#0a0a0a'); d.r(8, 15, 3, 2, '#3a2a22'); d.r(20, 16, 2, 1, '#3a2a22');   /* soot */
    d.r(13, 19, 7, 2, '#4a2a1a'); for (var i = 0; i < 3; i++) d.r(14 + i * 2, 19, 1, 1, '#e8d5a7');
  });
  BUST.hunter = bake(function (d) {
    var k = ['#7a4a2a', '#a86a42', '#cf8f60', '#eeb588'];
    d.r(2, 23, 28, 9, '#16303a'); d.r(3, 23, 26, 8, '#22505c'); d.dith(3, 23, 26, 2, '#22505c', '#16303a');
    d.r(2, 22, 28, 3, '#5a4a32'); for (var f = 0; f < 9; f++) d.r(3 + f * 3, 21, 2, 2, f & 1 ? '#8a7050' : '#c8b088');   /* fur collar */
    head(d, k); d.r(9, 5, 14, 3, '#2a2018'); d.r(10, 4, 12, 1, '#3a3028');
    eyes(d, '#3ab0c0', '#123a44');
    d.r(9, 17, 14, 6, k[1]); d.r(9, 17, 14, 1, '#8a5a38'); d.r(12, 22, 8, 2, '#8a5a38'); d.r(13, 21, 6, 1, '#e8d5a7');   /* big beard */
    d.r(22, 24, 8, 3, '#7aa8b8'); d.r(30, 25, 2, 2, '#8ac0d0');   /* fish on the rail */
  });
  BUST.seadog = bake(function (d) {
    var k = ['#7a3a2a', '#a85a40', '#d08a64', '#f0b892'];
    d.r(3, 24, 26, 8, '#1a1a26'); d.r(4, 24, 24, 7, '#2c2c3e'); d.dith(4, 24, 24, 2, '#2c2c3e', '#1a1a26');
    d.r(4, 24, 24, 2, '#f2e6c8'); d.r(5, 26, 22, 1, '#c9bda4');
    d.r(22, 25, 7, 7, '#8a5e28'); d.r(23, 26, 5, 5, '#c9a227'); d.r(24, 27, 3, 3, '#f2e6c8');   /* tankard */
    head(d, k);
    d.r(7, 6, 18, 3, '#141420'); d.r(9, 3, 14, 3, '#14203a'); d.r(3, 6, 6, 2, '#141420'); d.r(23, 6, 6, 2, '#141420');   /* tricorn */
    d.r(14, 3, 4, 2, '#e8d5a7');
    eyes(d, '#f2c14e', '#7a4a00'); d.r(7, 11, 5, 4, '#1a1a26'); d.r(7, 12, 5, 1, '#3a3a4a');   /* eyepatch */
    d.r(8, 18, 16, 3, k[1]); d.r(8, 18, 16, 1, '#8a4a30'); d.r(10, 20, 4, 1, '#e8d5a7'); d.r(17, 20, 4, 1, '#e8d5a7');
    d.r(13, 18, 6, 2, '#5a2a1a');
  });
  BUST.tavern = bake(function (d) {
    var k = ['#7a4a30', '#b87a52', '#e0a276', '#f8cfae'];
    /* maroon coat, cream apron, brass buttons */
    d.r(2, 24, 28, 8, '#1a0f1e'); d.r(3, 24, 26, 7, '#4a2a3e'); d.dith(3, 24, 26, 2, '#6a3a52', '#4a2a3e');
    d.r(11, 24, 10, 8, '#e8d5a7'); d.r(12, 24, 8, 1, '#f7ecc8'); d.r(13, 27, 6, 1, '#c9bda4');
    d.r(12, 28, 2, 2, '#f9c74f'); d.r(18, 28, 2, 2, '#f9c74f');
    head(d, k);
    /* bald crown with a shine, side tufts */
    d.r(12, 5, 9, 2, k[3]); d.r(13, 4, 7, 1, '#ffe6cc'); d.r(9, 8, 2, 4, '#7a5238'); d.r(22, 8, 2, 4, '#7a5238');
    eyes(d, '#6ab04a', '#24401a'); d.r(11, 10, 4, 1, '#5a3a22'); d.r(18, 10, 4, 1, '#5a3a22');   /* brows */
    /* big cream moustache and a dark smile under it */
    d.r(7, 16, 18, 3, '#f7ecc8'); d.r(7, 18, 18, 1, '#c9bda4'); d.r(9, 15, 3, 2, '#f7ecc8'); d.r(20, 15, 3, 2, '#f7ecc8');
    d.r(14, 20, 5, 2, '#5a2a1a'); d.r(15, 20, 3, 1, '#2a0f10');
    /* clay pipe in the corner of the mouth */
    d.r(23, 20, 4, 1, '#8a5a32'); d.r(26, 19, 3, 3, '#a8761a'); d.r(27, 20, 1, 1, '#2a1206');
    if (false) { }
  });

  /* Lord Flameheart: a laughing skull of embers (two jaw frames for the laugh) */
  function flame(open) {
    return bake(function (d) {
      var k = ['#7a1b05', '#c4410a', '#f08a1c', '#ffd166'];
      d.oval(16, 12, 13, 11, k[0]); d.oval(16, 12, 12, 10, k[1]); d.oval(15, 11, 10, 8, k[2]); d.dith(8, 4, 10, 4, k[2], k[3]); d.r(10, 4, 6, 2, k[3]);
      d.dith(21, 8, 4, 10, k[2], k[1]);
      d.r(5, 12, 6, 6, '#2a0a02'); d.r(21, 12, 6, 6, '#2a0a02'); d.r(6, 13, 4, 4, '#5a1604'); d.r(22, 13, 4, 4, '#5a1604');
      d.r(7, 14, 2, 3, '#ffd166'); d.r(23, 14, 2, 3, '#ffd166'); d.r(8, 13, 1, 1, '#fff3b0'); d.r(24, 13, 1, 1, '#fff3b0');       /* flame pupils */
      d.r(5, 10, 6, 1, '#2a0a02'); d.r(21, 10, 6, 1, '#2a0a02'); d.r(11, 9, 1, 1, '#2a0a02'); d.r(20, 9, 1, 1, '#2a0a02');       /* wicked brows */
      d.r(14, 18, 4, 3, '#2a0a02'); d.r(15, 19, 2, 1, '#5a1604');
      var jy = open ? 24 : 22, jh = open ? 8 : 6;
      d.r(8, jy, 16, jh, k[0]); d.r(9, jy, 14, jh - 1, k[1]); d.dith(9, jy, 14, 2, k[2], k[1]);
      d.r(9, jy + 1, 14, 1, '#2a0a02');
      for (var i = 0; i < 7; i++) d.r(9 + i * 2, jy + 2, 1, 2, '#fff3b0');
      if (open) { d.r(10, jy + 3, 12, 4, '#2a0a02'); d.r(13, jy + 5, 6, 2, '#c4410a'); }
      d.r(9, 20, 14, 2, '#2a0a02'); for (var j = 0; j < 7; j++) d.r(10 + j * 2, 20, 1, 2, '#fff3b0');
      d.r(2, 3, 2, 2, '#ffd166'); d.r(28, 5, 2, 2, '#ffd166'); d.r(5, 0, 2, 3, '#f08a1c'); d.r(25, 1, 2, 3, '#f08a1c');
    });
  }
  BUST.flameheart = flame(false); BUST.flameheart2 = flame(true);

  var INFO = {
    ramsey: { name: 'CAPTAIN RAMSEY', bg: ['#0b2a30', '#12404a'], sub: 'SPECTRAL FOUNDER' },
    larinna: { name: 'LARINNA', bg: ['#141a2c', '#1d2a48'], sub: 'TAVERN ADVENTURER' },
    merrick: { name: 'OLD MERRICK', bg: ['#10243a', '#1a3a5a'], sub: 'SEAPOST ANGLER' },
    olivia: { name: 'MADAME OLIVIA', bg: ['#1a0f2e', '#2a1a4a'], sub: 'SKULL ORDER MYSTIC' },
    humphrey: { name: 'MASTER HUMPHREY', bg: ['#0a2a1c', '#103a28'], sub: 'TREASURE GUILD KEEPER' },
    flameheart: { name: 'LORD FLAMEHEART', bg: ['#2a0a02', '#4a1604'], sub: 'SKY TAUNT BOSS' }
  };

  INFO.vance = { bg: ['#0a1a2a', '#102438'], name: 'SENIOR FACTOR VANCE', sub: 'TRADE SYNDICATE' };
  INFO.hoarder = { bg: ['#0d2418', '#14351f'], name: 'GOLD HOARDER', sub: 'HOARDERS GUILD' };
  INFO.wright = { bg: ['#241410', '#33201a'], name: 'SHIPWRIGHT', sub: 'DOCKYARD' };
  INFO.hunter = { bg: ['#0f2a30', '#17404a'], name: "HUNTER'S CALL", sub: 'ANGLERS GUILD' };
  INFO.seadog = { bg: ['#141420', '#20203a'], name: 'SEA DOG KEEPER', sub: 'THE OLD ARENA, K-11' };
  INFO.tavern = { bg: ['#2a1420', '#3e1f30'], name: 'TAVERN KEEPER', sub: 'OUTPOST' };
  INFO.captain = { bg: ['#0e1a2a', '#16304a'], name: 'YOUR CAPTAIN', sub: 'KEG LORDS' };

  /* ------------------------------------------------------- the player captain's bust
     Baked from the equipped coat, hat and patch, then the costume set from js/costume.js
     is mirrored here at bust scale so the portrait matches the figure on deck. */
  var CAP = { key: '', c: null };
  function sh2(hex) {
    function mix(a, b, t) {
      var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
      var r = Math.round(((A >> 16 & 255) + ((B >> 16 & 255) - (A >> 16 & 255)) * t));
      var g = Math.round(((A >> 8 & 255) + ((B >> 8 & 255) - (A >> 8 & 255)) * t));
      var bl = Math.round(((A & 255) + ((B & 255) - (A & 255)) * t));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    }
    return { d: mix(hex, '#0a1024', 0.5), b: hex, m: mix(hex, '#fff6d8', 0.24), h: mix(hex, '#ffffff', 0.55) };
  }
  function capPal() {
    var p = {
      coat: '#a4161a', coat2: '#6a040f', hat: '#1b263b', hat2: '#0f1a26', trim: '#f9c74f',
      skin: '#e8bd94', skin2: '#bd9068', patch: '#0a141b', costume: ''
    };
    try {
      var c = window.Cosmetics ? Cosmetics.cos().pirate : null;
      var f = (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal(c) : {};
      for (var k in f) if (k !== 'name' && f[k]) p[k] = f[k];
      var pc = (window.Cosmetics && Cosmetics.PATCH && c) ? (Cosmetics.PATCH[c.patch] || {}) : {};
      if (pc.patch) p.patch = pc.patch;
      if (c && c.costume) p.costume = c.costume;
    } catch (e) { }
    return p;
  }
  function capKey() {
    try {
      var c = Cosmetics.cos().pirate;
      return [c.coat, c.hat, c.patch, c.blade, c.costume || ''].join('|');
    } catch (e) { return 'default'; }
  }
  function bakeCaptain(pal) {
    var OUT2 = '#141824';
    var coat = sh2(pal.coat), coat2 = sh2(pal.coat2 || pal.coat), hat = sh2(pal.hat), hat2 = sh2(pal.hat2 || pal.hat);
    var trim = sh2(pal.trim || '#f9c74f'), skin = sh2(pal.skin || '#e8bd94');
    var BONE = sh2('#e8e0cc'), TEAL = sh2('#8fe8d8'), AMBER = sh2('#f9a825'), GOLD = sh2('#e0a93a');
    var COPPER = sh2('#b87333'), MAGMA = sh2('#ff8a1c'), OBS = sh2('#241a30'), COBALT = sh2('#2f4f9a');
    var set = pal.costume || '';
    return bake(function (d) {
      /* shoulders and coat body */
      d.r(3, 25, 26, 7, OUT2); d.r(4, 25, 24, 6, coat.d); d.r(5, 25, 22, 5, coat.b);
      d.dith(5, 25, 22, 1, coat.b, coat.m);
      d.r(10, 26, 12, 5, coat.b); d.r(10, 26, 12, 1, coat.m);
      /* high collar, cravat and buttons */
      d.r(9, 22, 14, 3, coat2.d); d.r(10, 22, 12, 2, coat2.b); d.r(15, 22, 2, 3, trim.b);
      d.r(11, 27, 1, 4, coat2.d); d.r(20, 27, 1, 4, coat2.d);
      d.r(13, 28, 1, 1, trim.b); d.r(13, 30, 1, 1, trim.b); d.r(18, 28, 1, 1, trim.b); d.r(18, 30, 1, 1, trim.b);
      /* head and face */
      head(d, [skin.d, skin.d, skin.b, skin.h]);
      eyes(d, '#1b110c', null);
      d.r(14, 19, 4, 1, skin.d); d.r(12, 20, 8, 1, skin.d);
      /* hat: tricorn unless a costume replaces it */
      if (set !== 'kraken' && set !== 'ember' && set !== 'spectral' && set !== 'vault') {
        d.r(4, 6, 24, 3, OUT2); d.r(5, 5, 22, 2, hat.d); d.r(6, 3, 20, 3, hat.b); d.r(6, 3, 20, 1, hat.m);
        d.r(5, 8, 22, 1, trim.b); d.r(15, 4, 2, 1, trim.h);
      }
      /* eye patch over the right eye */
      if (set !== 'kraken' && set !== 'vault' && pal.patch) {
        d.r(17, 11, 5, 4, pal.patch); d.r(16, 11, 1, 1, '#2a1a10'); d.r(22, 12, 1, 2, '#2a1a10');
      }
      if (set === 'bone') {
        [-1, 1].forEach(function (s) {
          var x0 = s < 0 ? 2 : 21;
          d.r(x0, 25, 9, 6, OUT2); d.r(x0 + 1, 26, 7, 4, BONE.d); d.r(x0 + 1, 26, 7, 3, BONE.b);
          d.r(x0 + 2, 26, 3, 1, BONE.h);
          d.r(x0 + 1, 19, 2, 4, OUT2); d.r(x0 + 1, 19, 1, 3, BONE.b);
          d.r(x0 + 4, 18, 2, 5, OUT2); d.r(x0 + 4, 18, 1, 4, BONE.b);
          d.r(x0 + 7, 20, 2, 3, OUT2); d.r(x0 + 7, 20, 1, 2, BONE.b);
        });
        for (var i = 0; i < 3; i++) {
          d.r(9, 26 + i * 2, 14, 1, coat2.d);
          d.r(10, 26 + i * 2, 4, 1, BONE.b); d.r(18, 26 + i * 2, 4, 1, BONE.b);
        }
        d.r(15, 24, 2, 6, BONE.b); d.r(15, 24, 1, 3, BONE.h);
        /* horned skull crest on the crown */
        d.r(13, 0, 6, 4, OUT2); d.r(14, 0, 4, 3, BONE.d); d.r(14, 0, 3, 2, BONE.b);
        d.r(14, 2, 1, 1, '#0b1020'); d.r(16, 2, 1, 1, '#0b1020');
        d.r(11, 1, 2, 2, OUT2); d.r(11, 1, 1, 1, BONE.b); d.r(19, 1, 2, 2, OUT2); d.r(20, 1, 1, 1, BONE.b);
      } else if (set === 'ember') {
        [-1, 1].forEach(function (s) {
          var x0 = s < 0 ? 3 : 22;
          d.r(x0, 23, 8, 7, OUT2); d.r(x0 + 1, 24, 6, 5, OBS.b); d.r(x0 + 1, 24, 3, 2, OBS.m);
        });
        [[10, 30], [12, 31], [21, 30], [19, 31], [15, 30], [17, 31]].forEach(function (p, i) {
          d.r(p[0], p[1], 1, 1, i % 2 ? MAGMA.b : '#ffd166');
        });
        /* brimmed hat with a flame tongue on the crown */
        d.r(4, 5, 24, 2, OUT2); d.r(5, 4, 22, 2, OBS.d); d.r(6, 1, 20, 4, OUT2); d.r(7, 1, 18, 3, OBS.b);
        d.r(7, 1, 9, 1, OBS.m); d.r(5, 6, 22, 1, MAGMA.d);
        /* two flame tongues clear of the crown so the hat reads as burning */
        d.r(11, 0, 2, 2, '#ffd166'); d.r(11, 0, 1, 1, '#fff3b0');
        d.r(17, 0, 2, 2, MAGMA.d); d.r(18, 0, 1, 1, '#ffd166');
      } else if (set === 'kraken') {
        /* cephalopod hood with a dark face opening and amber eyes */
        d.r(2, 2, 28, 7, OUT2); d.r(3, 3, 26, 5, coat.d); d.r(5, 2, 22, 4, coat.b); d.r(8, 2, 10, 2, coat.m);
        d.r(2, 8, 28, 2, OUT2); d.r(3, 8, 26, 2, trim.d);
        d.r(11, 4, 10, 5, '#1c1024'); d.r(11, 4, 10, 1, coat.d);
        d.r(12, 5, 3, 2, AMBER.b); d.r(12, 5, 1, 1, '#fff3b0');
        d.r(17, 5, 3, 2, AMBER.b); d.r(17, 5, 1, 1, '#fff3b0');
        d.r(14, 8, 4, 1, AMBER.d);
        /* collar tentacles and cuffs */
        [[8, 21], [11, 22], [20, 21], [17, 22]].forEach(function (p, i) {
          d.r(p[0], p[1], 4, 3, OUT2); d.r(p[0], p[1], 3, 2, trim.b);
          d.r(p[0] + (i < 2 ? 1 : 0), p[1] + 2, 2, 2, trim.b); d.r(p[0] + 2, p[1] + 3, 1, 1, trim.d);
        });
        d.r(23, 28, 4, 3, OUT2); d.r(24, 28, 2, 2, trim.b);
        d.r(6, 27, 2, 1, BONE.d); d.r(26, 26, 1, 1, BONE.b);
      } else if (set === 'spectral') {
        for (var x2 = 5; x2 < 27; x2++) {
          var h2 = x2 % 3 === 0 ? 3 : x2 % 3 === 1 ? 1 : 2;
          d.r(x2, 30, 1, h2, OUT2); d.r(x2, 30, 1, h2 - 1, TEAL.b);
        }
        d.r(4, 25, 1, 6, TEAL.b); d.r(27, 25, 1, 6, TEAL.b); d.r(5, 24, 2, 1, TEAL.d); d.r(25, 24, 2, 1, TEAL.d);
        /* pierced phantom bicorne with an ectoplasm feather */
        d.r(2, 4, 28, 3, OUT2); d.r(3, 3, 26, 2, TEAL.d); d.r(5, 2, 22, 2, TEAL.b);
        d.r(4, 0, 3, 2, OUT2); d.r(25, 0, 3, 2, OUT2); d.r(5, 1, 1, 1, TEAL.b); d.r(26, 1, 1, 1, TEAL.b);
        d.r(15, 4, 1, 1, '#0d1a22'); d.r(19, 4, 1, 1, '#0d1a22');
        d.r(27, 1, 2, 4, OUT2); d.r(28, 1, 1, 3, TEAL.b); d.r(28, 2, 1, 1, TEAL.m);
      } else if (set === 'admiral') {
        [-1, 1].forEach(function (s) {
          var x0 = s < 0 ? 1 : 23;
          d.r(x0, 23, 8, 5, OUT2); d.r(x0 + 1, 24, 6, 2, GOLD.b); d.r(x0 + 1, 24, 4, 1, GOLD.h);
          for (var fx = x0 + 1; fx < x0 + 7; fx += 2) d.r(fx, 26, 1, 2, GOLD.b);
        });
        d.r(8, 21, 16, 2, coat2.d); d.r(9, 21, 14, 1, coat2.b);
        d.r(12, 27, 1, 1, GOLD.h); d.r(19, 27, 1, 1, GOLD.h);
        /* plumed bicorne */
        d.r(3, 5, 26, 2, OUT2); d.r(4, 4, 24, 2, hat.d); d.r(6, 2, 20, 3, hat.b); d.r(6, 2, 20, 1, hat.m);
        d.r(4, 7, 24, 1, GOLD.b);
        d.r(26, 1, 2, 5, '#f4ecd8'); d.r(27, 0, 2, 3, '#e3d5b8'); d.r(28, 3, 2, 3, '#f4ecd8');
      } else if (set === 'vault') {
        d.r(3, 23, 26, 8, OUT2); d.r(4, 24, 24, 6, COBALT.b); d.r(4, 24, 24, 1, COBALT.m);
        d.r(6, 27, 20, 1, GOLD.b); d.r(6, 29, 20, 1, GOLD.d);
        /* helmet and amber visor */
        d.r(5, 5, 22, 7, OUT2); d.r(6, 5, 20, 6, COBALT.d); d.r(7, 4, 18, 2, COBALT.b); d.r(7, 4, 18, 1, COBALT.m);
        d.r(8, 11, 16, 3, OUT2); d.r(9, 11, 14, 2, '#f0a020'); d.r(9, 11, 14, 1, '#ffcf6b');
        d.r(15, 11, 2, 1, '#fff3b0');
        /* wrist pip-pad */
        d.r(24, 27, 5, 4, OUT2); d.r(25, 28, 3, 2, '#1b3a22'); d.r(26, 28, 1, 1, '#7dff5a'); d.r(25, 29, 1, 1, '#4fbf35');
      } else if (set === 'still') {
        d.r(2, 23, 28, 9, OUT2); d.r(3, 24, 26, 7, '#5a3a1c');
        for (var sx = 4; sx < 28; sx += 3) { d.r(sx, 24, 1, 7, '#7a4a26'); d.r(sx, 24, 1, 1, '#a8761a'); }
        d.r(3, 26, 26, 1, '#b87333'); d.r(3, 29, 26, 1, '#8a5a24');
        /* copper still hat with a spout and a drip */
        d.r(6, 2, 20, 8, OUT2); d.r(7, 3, 18, 6, COPPER.b); d.r(9, 2, 14, 3, COPPER.m); d.r(7, 7, 18, 1, COPPER.d);
        d.r(24, 1, 5, 2, OUT2); d.r(25, 1, 4, 1, COPPER.b); d.r(26, 3, 1, 2, COPPER.d); d.r(26, 5, 1, 1, '#ffd166');
      }
    });
  }
  function ensureCaptain() {
    var k = capKey();
    if (CAP.key !== k || !CAP.c) { CAP.c = bakeCaptain(capPal()); CAP.key = k; }
    BUST.captain = CAP.c;
  }

  /* frame + live details: navy outline, mahogany bevel, dithered bust backdrop */
  function drawBust(ctx, key, x, y, t, sc) {
    sc = sc || 1; var s = 40 * sc;
    var inf = INFO[key]; if (!inf) return;
    R(ctx, x, y, s, s, '#0b1426'); R(ctx, x + sc, y + sc, s - 2 * sc, s - 2 * sc, '#5a2a1a'); R(ctx, x + sc, y + sc, s - 2 * sc, sc, '#8a4a2a'); R(ctx, x + sc, y + s - 2 * sc, s - 2 * sc, sc, '#3a1a0e');
    R(ctx, x + 2 * sc, y + 2 * sc, s - 4 * sc, s - 4 * sc, '#0b1426');
    var ix = x + 3 * sc, iy = y + 3 * sc, is = s - 6 * sc;
    R(ctx, ix, iy, is, is, inf.bg[0]);
    for (var j = 0; j < 17; j++) for (var i = 0; i < 17; i++) if ((i + j) & 1) R(ctx, ix + i * 2 * sc, iy + j * 2 * sc, 2 * sc, 2 * sc, inf.bg[1]);
    if (key === 'captain') ensureCaptain();
    var cv = BUST[key === 'flameheart' && Math.sin(t * 9) > 0.15 ? 'flameheart2' : key];
    var bob = key === 'flameheart' ? Math.round(Math.sin(t * 9) * 0.8) : 0;
    ctx.drawImage(cv, ix + 0.5 * sc * 2, iy + bob * sc, 32 * sc, 32 * sc);
    R(ctx, x + 2 * sc, y + 2 * sc, 2 * sc, 2 * sc, '#f9c74f'); R(ctx, x + s - 4 * sc, y + 2 * sc, 2 * sc, 2 * sc, '#f9c74f');
    R(ctx, x + 2 * sc, y + s - 4 * sc, 2 * sc, 2 * sc, '#f9c74f'); R(ctx, x + s - 4 * sc, y + s - 4 * sc, 2 * sc, 2 * sc, '#f9c74f');
    /* live details (all flat pixels) */
    var bx = ix + 1 * sc, by = iy;
    if (key === 'olivia') for (var p = 0; p < 9; p++) { var ph = (t * 0.45 + p / 9) % 1, a = ph * 7 + p; R(ctx, bx + Math.round((16 + Math.sin(a) * (4 + ph * 8)) * sc), by + Math.round((30 - ph * 28) * sc), 1 * sc + (p & 1) * sc, 1 * sc + (p & 1) * sc, ph < 0.5 ? '#c24dff' : '#7a2dd0'); }
    else if (key === 'flameheart') for (var e = 0; e < 8; e++) { var q = (t * 0.7 + e / 8) % 1; R(ctx, bx + Math.round((4 + e * 3.6 + Math.sin(q * 9 + e) * 2) * sc), by + Math.round((12 - q * 22) * sc), sc, sc, q < 0.4 ? '#ffd166' : q < 0.75 ? '#f08a1c' : '#5a3a30'); }
    else if (key === 'ramsey') { if (Math.sin(t * 4) > 0) R(ctx, bx + 26 * sc, by + 20 * sc, 2 * sc, sc, '#fff3b0'); for (var g2 = 0; g2 < 4; g2++) { var gg = (t * 0.5 + g2 / 4) % 1; R(ctx, bx + Math.round((23 + g2 * 2) * sc), by + Math.round((22 - gg * 14) * sc), sc, sc, '#ffe08a'); } }
    else if (key === 'humphrey') { if (Math.floor(t * 2) % 4 === 0) R(ctx, bx + 24 * sc, by + 26 * sc, 2 * sc, sc, '#fff3b0'); }
    else if (key === 'merrick') { var np = (t * 0.8) % 1; if (np < 0.9) R(ctx, bx + Math.round((30 + np * 4) * sc), by + Math.round((13 - np * 6) * sc), sc, 2 * sc, '#caf0f8'); }
    else if (key === 'captain') {
      var st = capPal().costume;
      if (st === 'ember') {
        var ef = Math.floor(t * 6) % 3;
        for (var q2 = 0; q2 < 3; q2++) R(ctx, bx + (14 + q2 * 2) * sc, by + (0 - (q2 === ef ? 1 : 0)) * sc, sc, (2 + (q2 === ef ? 1 : 0)) * sc, q2 === 1 ? '#ffd166' : '#f08a1c');
      } else if (st === 'spectral') {
        var ff = Math.floor(t * 3) % 2;
        R(ctx, bx + 28 * sc, by + (1 - ff) * sc, sc, 3 * sc, '#9ffcff');
      } else if (st === 'kraken') {
        if (Math.sin(t * 3) > 0.4) { R(ctx, bx + 12 * sc, by + 5 * sc, 2 * sc, sc, '#fff3b0'); R(ctx, bx + 17 * sc, by + 5 * sc, 2 * sc, sc, '#fff3b0'); }
      } else if (st === 'still') {
        if (Math.floor(t * 2) % 2) R(ctx, bx + 26 * sc, by + 5 * sc, sc, sc, '#ffd166');
      }
    }
  }

  /* ------------------------------------------------------------ dialogue screen */
  var Z = null;
  var TALK = { overWorld: true };
  function say(key, lines, menu, opt) {
    /* first visit to a keeper: one in-character line about what they sell, then the usual talk */
    if (window.Arc && Arc.tipLine) {
      var tip = Arc.tipLine(key);
      if (tip) lines = [tip].concat(lines || []);
    }
    Extras.open('talk', { key: key, lines: lines, menu: menu || null, opt: opt || {} });
  }
  function reply(lines, menu) { if (!Z) return; Z.lines = lines; Z.idx = 0; Z.chars = 0; if (menu !== undefined) Z.menu = menu; sfx('talk'); }
  TALK.open = function (o) { Z = { key: o.key, lines: o.lines, idx: 0, chars: 0, menu: o.menu, sel: 0, t: 0, opt: o.opt }; sfx('talk'); };
  TALK.close = function () { var f = Z && Z.opt && Z.opt.onClose; Z = null; if (f) f(); };
  TALK.update = function (dt) { if (!Z) return; Z.t += dt; Z.chars += dt * 48; if (((Z.chars | 0) % 3 === 0) && Z.chars < (Z.lines[Z.idx] || '').length && Math.random() < 0.3) sfx('talk'); };
  function lastLine() { return Z.idx >= Z.lines.length - 1; }
  function items() { return Z.menu && typeof Z.menu === 'function' ? Z.menu() : (Z.menu || []); }
  function advance() {
    if (!Z) return;
    var full = Z.lines[Z.idx] || '';
    if (Z.chars < full.length) { Z.chars = full.length; return; }
    if (!lastLine()) { Z.idx++; Z.chars = 0; sfx('talk'); return; }
    var it = items();
    if (it.length) { choose(it[clamp(Z.sel, 0, it.length - 1)]); return; }
    Extras.close();
  }
  function choose(m) { if (!m) return; sfx('ui'); if (m.fn) { var r = m.fn(); if (r === 'close') Extras.close(); } else Extras.close(); }
  TALK.A = advance;
  TALK.back = function () { Extras.close(); };
  TALK.nav = function (d) { if (!Z || !lastLine()) return; var n = items().length; if (!n) return; if (d === 'up') Z.sel = (Z.sel + n - 1) % n; else if (d === 'down') Z.sel = (Z.sel + 1) % n; sfx('ui'); };
  TALK.tap = function () { advance(); };
  TALK.draw = function (ctx, g, hot) {
    if (!Z) return;
    var y = 214, inf = INFO[Z.key];
    Art.panel(ctx, 10, y, 460, 96, 'parch');
    drawBust(ctx, Z.key, 18, y + 10, Z.t, 1);
    T(ctx, inf.name, 66, y + 10, 'ink', 'left'); T(ctx, inf.sub, 458, y + 10, 'brown', 'right');
    R(ctx, 66, y + 21, 392, 1, '#5a2a1a');
    var full = Z.lines[Z.idx] || '', shown = full.slice(0, Math.floor(Z.chars));
    Art.wrap(shown, 52).slice(0, 5).forEach(function (ln, i) { T(ctx, ln, 66, y + 28 + i * 11, 'ink', 'left'); });
    var done = Z.chars >= full.length;
    if (done && !lastLine() && Math.sin(Z.t * 6) > 0) T(ctx, '[A]', 454, y + 80, 'gold', 'right');
    if (done && lastLine()) {
      var it = items();
      if (it.length) {
        var mh = it.length * 17 + 8, my = y - mh - 4;
        Art.panel(ctx, 226, my, 244, mh, 'wood');
        it.forEach(function (m, i) {
          var yy = my + 5 + i * 17, on = i === Z.sel;
          Art.panel(ctx, 232, yy, 232, 15, on ? 'parch' : 'dark');
          T(ctx, (on ? '> ' : '') + m.label, 240, yy + 4, on ? 'ink' : (m.col || 'gold'), 'left', on ? null : 'dark');
          (function (mm, ii) { hot.push({ x: 232, y: yy, w: 232, h: 15, fn: function () { Z.sel = ii; choose(mm); } }); })(m, i);
        });
      } else if (Math.sin(Z.t * 6) > 0) T(ctx, '[A] CLOSE', 454, y + 80, 'gold', 'right');
    }
  };
  Extras.register('talk', TALK);

  /* ------------------------------------------------------------ daily bounties and letters */
  var POOL = [
    { id: 'fish', t: 'LAND {n} FISH', n: [3, 5], gold: 90, xp: 'anglers' },
    { id: 'chest', t: 'TURN IN {n} CHEST', n: [1, 2], gold: 140, xp: 'hoarders' },
    { id: 'forage', t: 'FORAGE {n} PLANTS', n: [4, 7], gold: 70, xp: 'merchant' },
    { id: 'hunt', t: 'HUNT {n} ISLAND BEASTS', n: [2, 3], gold: 100, xp: 'souls' },
    { id: 'event', t: 'RESOLVE {n} ROUTE EVENTS', n: [2, 3], gold: 90, xp: 'souls' },
    { id: 'cook', t: 'COOK {n} MEAL', n: [1, 2], gold: 80, xp: 'anglers' },
    { id: 'clue', t: 'SOLVE {n} TRAIL CLUE', n: [1, 1], gold: 160, xp: 'hoarders' },
    { id: 'journal', t: 'FIND {n} FIELD SECRET', n: [1, 2], gold: 110, xp: 'merchant' }
  ];
  function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function bounties() {
    Extras.dailyRoll();
    var S = Extras.S(), h = hashStr(S.daily.day + ':' + (S.daily.seed | 0)), idx = [], out = [];
    while (idx.length < 3) { h = (h * 1103515245 + 12345) >>> 0; var k = h % POOL.length; if (idx.indexOf(k) < 0) idx.push(k); }
    idx.forEach(function (k, i) { var p = POOL[k]; h = (h * 1103515245 + 12345) >>> 0; var n = p.n[0] + (h % (p.n[1] - p.n[0] + 1)); out.push({ i: i, p: p, n: n, got: Math.min(n, S.daily.prog[p.id] | 0), done: (S.daily.prog[p.id] | 0) >= n, claimed: !!S.daily.claimed[i] }); });
    return out;
  }
  function claim(b) {
    var S = Extras.S();
    S.daily.claimed[b.i] = 1; Crew.addPersonal(b.p.gold); Extras.guildXp(b.p.xp, 300);
    toast('BOUNTY DONE +' + b.p.gold + 'G  +300 ' + Extras.guildName(b.p.xp), 'gold'); sfx('sell');
    var all = bounties().every(function (x) { return x.claimed; });
    if (all && !S.daily.bonus) { S.daily.bonus = 1; S.letters++; toast('LETTER OF RECOMMENDATION EARNED', 'teal'); }
    Extras.save();
  }
  var LARINNA_OPEN = 'I need a very, very large drink.';
  function lrep(lines, menu) { reply([LARINNA_OPEN].concat(lines), menu); }
  function redeemMenu() {
    var S = Extras.S();
    var m = Extras.GUILDS.map(function (gd) {
      var lv = Extras.levelOf(gd.id);
      return { label: gd.name + '  LV ' + lv + (lv >= 50 ? ' MAX' : ' -> ' + (lv + 1)), col: lv >= 50 ? 'grey' : 'gold', fn: function () {
        if (S.letters < 1 || lv >= 50) { sfx('error'); return; }
        S.letters--; var lo = Extras.need(lv + 1); if ((S.xp[gd.id] | 0) < lo) S.xp[gd.id] = lo;
        toast(Extras.guildName(gd.id) + ' LEVEL ' + (lv + 1) + ' (LETTER)', 'gold'); sfx('chest'); Extras.guildXp(gd.id, 0); Extras.save();
        lrep(['LETTER STAMPED AND SEALED. ' + gd.name + ' RAISES YOU A FULL LEVEL.'], larinnaMenu);
      } };
    });
    m.push({ label: 'BACK', fn: function () { lrep(['ANYTHING ELSE, CAPTAIN?'], larinnaMenu); } });
    return m;
  }
  function larinnaMenu() {
    var S = Extras.S(), bs = bounties();
    var m = bs.map(function (b) {
      var lab = b.p.t.replace('{n}', b.n) + (b.claimed ? '  DONE' : '  ' + b.got + '/' + b.n);
      return { label: (b.done && !b.claimed ? 'CLAIM: ' : '') + lab, col: b.claimed ? 'grey' : b.done ? 'green' : 'gold', fn: function () {
        if (b.claimed) { lrep(['YOU ALREADY COLLECTED THAT ONE. COME BACK TOMORROW.'], larinnaMenu); return; }
        if (!b.done) { lrep(['NOT YET. ' + b.p.t.replace('{n}', b.n) + '. THE PAY IS ' + b.p.gold + ' GOLD AND GUILD XP.'], larinnaMenu); return; }
        claim(b); lrep(['CLEAN WORK. THE GOLD IS YOURS.'], larinnaMenu);
      } };
    });
    m.push({ label: 'REDEEM LETTER OF RECOMMENDATION (' + S.letters + ')', col: S.letters ? 'teal' : 'grey', fn: function () {
      if (!S.letters) { lrep(['NO LETTERS IN YOUR POCKET. CLEAR ALL THREE BOUNTIES OR FINISH A CARTOGRAPHER TRAIL.'], larinnaMenu); return; }
      lrep(['A LETTER GETS YOU A FULL GUILD LEVEL. PICK THE GUILD THAT WILL VOUCH FOR YOU.'], redeemMenu);
    } });
    var free = !S.daily.reroll;
    m.push({ label: 'REROLL BOUNTIES (' + (free ? 'FREE TODAY' : '100G') + ')', col: free ? 'teal' : 'gold', fn: function () {
      if (free) S.daily.reroll = 1;
      else if (!Crew.spendPersonal(100)) { lrep(['ONE HUNDRED GOLD FOR A NEW SHEET, CAPTAIN. YOU ARE SHORT.'], larinnaMenu); return; }
      S.daily.seed = (S.daily.seed | 0) + 1;
      S.daily.prog = {}; S.daily.claimed = {}; S.daily.bonus = 0; Extras.save(); sfx('map');
      lrep([free ? 'ONE FREE REROLL A DAY. HERE IS THE NEW SHEET.' : 'ONE HUNDRED GOLD WELL SPENT. NEW SHEET, SAME RULES.'], larinnaMenu);
    } });
    if (window.Arc && !Arc.sloopBought()) m.push({ label: 'BUY A SLOOP (2,000 G FROM THE POUCH)', col: 'gold', fn: function () {
      if (Arc.buySloop()) lrep(['SHE FLOATS AND SHE ANSWERS THE TILLER.', 'TAP [A] AT THE HELM TO RAISE SAIL.', 'SAIL EAST FOR K-11. THE CAMP IS STILL WARM.'], larinnaMenu);
      else lrep(['COME BACK WITH THE POUCH FULL, CAPTAIN.'], larinnaMenu);
    } });
    m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
    return m;
  }
  function talkLarinna() {
    say('larinna', [LARINNA_OPEN, 'NEW FACE ON THE DOCK, OR AN OLD ONE WITH NEW SCARS? EITHER WAY, I PAY FOR WORK DONE.', 'THREE BOUNTIES EVERY DAY. CLEAR THEM ALL AND I WRITE YOU A LETTER OF RECOMMENDATION.'], larinnaMenu);
  }

  /* ------------------------------------------------------------ the other keepers */
  function merrickMenu() {
    var S = Extras.S(), bag = S.bag.filter(function (e) { return e.kind === 'fish'; });
    var tot = bag.reduce(function (a, e) { return a + Math.round(e.val * [1, 1.25, 1.75, 0.1][e.cook | 0]); }, 0);
    return [
      { label: 'SELL ALL FISH (' + bag.length + ')  ' + tot + 'G', col: bag.length ? 'gold' : 'grey', fn: function () {
        if (!bag.length) { reply(['YOUR NETS ARE EMPTY. COME BACK WITH SCALES.'], merrickMenu); return; }
        Fishing.sellEntries(bag); reply(['HARR! GOOD HAUL. THE SEA OWES ME NOTHING AND YOU OWE ME LESS.'], merrickMenu);
      } },
      { label: 'TELL ME A TALL TALE', fn: function () { tale(); } },
      { label: 'LEAVE', fn: function () { return 'close'; } }
    ];
  }
  var TALES = [
    ['A KRAKEN ONCE SWALLOWED MY LEFT LEG. I ASKED FOR IT BACK. IT SENT A PEG.', 'THEN IT SWALLOWED THE OTHER, JUST TO SEE HOW I TOOK IT.'],
    ['THE MEGALODON IS BIGGER THAN YOUR SLOOP AND TWICE AS HUNGRY.', 'I HOLLERED THROUGH THIS TRUMPET AT IT FOR AN HOUR. IT TIPPED ME ONE HAKE.'],
    ['THERE IS A TEMPEST MARLIN OUT IN THE SQUALLS THAT FIGHTS LIKE A THUNDERCLAP.', 'LAND ONE AND I WILL EAT MY HAT. THE BRIM, ANYWAY.'],
    ['A WRECKFISH LIVES IN EVERY SUNKEN HULL. HULL-LURKER, I CALL THEM.', 'THEY ONLY BITE WHEN THE FLOTSAM IS NEAR. LISTEN FOR THE GULLS.']
  ];
  function tale() { var t = TALES[Math.floor(Math.random() * TALES.length)]; reply(t, merrickMenu); }
  function talkMerrick() { say('merrick', ['AHOY, LANDLUBBER! MIND THE PEGS, THEY BITE THE DECKBOARDS.', Fishing.nearSeapost() ? 'I BUY FISH. ALL SIZES, ALL SMELLS.' : 'FIND A SEAPOST AND I BUY YOUR FISH.'], merrickMenu); }

  function oliviaMenu() {
    var S = Extras.S();
    return [
      { label: 'READ THE HORIZON (FREE)', fn: function () { reply(window.Horizon ? Horizon.omen() : ['THE SEA IS QUIET.'], oliviaMenu); } },
      { label: 'OFFER 120G FOR A BLESSING', col: Crew.personal() >= 120 ? 'gold' : 'grey', fn: function () {
        if (Crew.personal() < 120) { sfx('error'); reply(['THE SPIRITS TAKE COIN, NOT PROMISES.'], oliviaMenu); return; }
        Crew.addPersonal(-120); Extras.guildXp('souls', 220); reply(['THE INCENSE TURNS. THE SKULL ORDER REMEMBERS YOU. +220 XP.'], oliviaMenu);
      } },
      { label: 'LEAVE', fn: function () { return 'close'; } }
    ];
  }
  function humphreyMenu() {
    return [
      { label: 'PAY 150G TITHE', col: Crew.personal() >= 150 ? 'gold' : 'grey', fn: function () {
        if (Crew.personal() < 150) { sfx('error'); reply(['HA! NO GOLD, NO GUILD. TRY AGAIN WITH A FATTER PURSE.'], humphreyMenu); return; }
        Crew.addPersonal(-150); Crew.addHoard(40); Extras.guildXp('hoarders', 200); reply(['EXQUISITE. THE GUILD LEDGER SHINES. +200 XP AND 40G TO THE HOARD.'], humphreyMenu);
      } },
      { label: 'ASK ABOUT THE GOLD ON HIS FACE', fn: function () { reply(['A MERE BLEMISH! I SIMPLY... KEPT A LITTLE TOO CLOSE TO A CURSED PLATE.', 'IT WARMS WHEN GOLD IS NEAR. GOLD IS ALWAYS NEAR.'], humphreyMenu); } },
      { label: 'LEAVE', fn: function () { return 'close'; } }
    ];
  }
  function talkGuild(id) {
    if (id === 'hoarders') say('humphrey', ['WELCOME TO THE TREASURE GUILD. EVERYTHING GLITTERS HERE.', 'THE KEYS ON MY RING OPEN NOTHING NOW. I KEEP THEM FOR COMFORT.'], humphreyMenu);
    else if (id === 'souls') say('olivia', ['THE SKULL ORDER KEEPS THE LOG OF THE LOST.', 'SIT. THE SMOKE WILL TELL US WHAT THE SEA WILL DO.'], oliviaMenu);
    else if (id === 'anglers') talkMerrick();
    else if (id === 'merchant') talkVance();
    else talkLarinna();
  }

  /* ------------------------------------------------------------ outpost keepers (portrait dialogue) */
  function outpostLines(kind, it) {
    var g = (window.Game && Game.g) || {}, S = Extras.S();
    var rank = (window.UI && UI.rankName) ? UI.rankName(g.rep || 0) : 'SWAB';
    var L;
    if (kind === 'hoarder') {
      L = ['GOLD, GOLD, GLORIOUS GOLD!', 'BRING ME CHESTS FROM THE ISLES AND I MAKE YOU RICH.'];
      L.push((g.gold | 0) >= 3500 ? 'THAT PURSE SINGS, ' + rank + '. THE GOOD SHELF IS OPEN TO YOU.' : 'YOU ARE A ' + rank + ' WITH ' + (g.gold | 0) + ' GOLD. BOTH CAN GROW.');
      if ((g.hullWear | 0) > 0) L.push('AND YOUR HULL IS SCARRED. THE WRIGHT FIXES THAT FOR 120.');
    } else if (kind === 'wright') {
      L = ['THE SEA BITES HARD OUT HERE. BUY A STRONGER HULL.', 'MY SAILS CATCH THE WIND LIKE A GULL.'];
      L.push((g.hullWear | 0) > 0 ? 'YOUR PLANKING IS CHEWED (-' + g.hullWear + ' HULL). REPAIR IT BEFORE THE SEA FINDS THE HOLE.' : 'THE HULL IS SOUND. GO AND RUIN IT.');
    } else if (kind === 'hunter') {
      L = ['FRESH FISH AND OLD RUM, THAT IS WHAT WE SELL.', 'SAILORS DROP NOTES IN BOTTLES ALL OVER THE SEA.'];
      L.push(S.contract ? 'AND THAT CARGO IN YOUR HOLD WILL NOT KEEP. PUT ASHORE AND SEE TO IT.' : 'TAKE A NOTE IN A BOTTLE. IT COSTS YOU NOTHING BUT A DIG.');
    } else if (kind === 'seadog') {
      L = ['THE OLD ARENA IS A HIDEOUT NOW. NO GAMES, JUST GROG.', 'THE GLORIOUS SEA DOG STILL POURS FOR ANY CAPTAIN.'];
      L.push('YOU SAIL AS A ' + rank + '. THIS ISLAND HAS SEEN WORSE THAN YOU.');
    } else {
      var reg = (it && it.region) || 'shore';
      L = reg === 'roar' ? ['MORROW\'S PEAK IS THE LAST WARM FIRE IN THE ROAR.', 'ASH FALLS LIKE SNOW AND THE LAVA NEVER SLEEPS.']
        : reg === 'wilds' ? ['THE WILDS ARE GREEN AND FULL OF TEETH.', 'KRAKEN\'S FALL IS A GOOD PLACE TO LOSE A SHIP.']
          : reg === 'shore' ? ['THE SHORES OF PLENTY ARE KIND TO NEW CREWS.', 'SANCTUARY OUTPOST HAS THE BEST GROG IN THE NORTH.']
            : ['THE DROWNED RAT POURS THE BEST GROG IN THE ISLES.', 'THEY SAY DEVIL\'S RIDGE GLOWS AT NIGHT.'];
      L.push((g.maps && g.maps.length) ? 'YOU CARRY ' + g.maps.length + ' MAP' + (g.maps.length > 1 ? 'S' : '') + '. DIG BEFORE THE RUM RUNS OUT.' : 'NO MAPS IN YOUR PACK. BUY ONE AND I POUR WHILE YOU DIG.');
    }
    return L;
  }
  function talkOutpost(kind, it) { say(kind, outpostLines(kind, it)); }

  /* ------------------------------------------------------------ Senior Factor Vance and the cargo contracts */
  function vanceMenu() {
    var S = Extras.S(), c = S.contract;
    var m = [];
    if (c) {
      var cd = Extras.cargoCond(), pay = Extras.cargoPay();
      m.push({ label: 'DELIVER: ' + Extras.cargoName(c.kind) + '  ' + Math.round(cd) + '%  +' + pay + ' G', col: cd > 40 ? 'green' : 'red', fn: function () {
        if (cd <= 0) { reply(['IT SPOILED ON THE WAY. NOBODY PAYS FOR A BURIED LEDGER.', 'DITCH IT AND TAKE A FRESH CONTRACT.'], vanceMenu); Extras.cargoDrop(); return; }
        var out = Extras.cargoDeliver();
        reply(['SIGNED, SEALED AND WEIGHED. ' + out.pay + ' GOLD, SPLIT ' + out.personal + ' TO YOU AND ' + out.hoard + ' TO THE HOARD.', 'THE SYNDICATE WILL REMEMBER THE NAME.'], vanceMenu);
      } });
    } else {
      ['rum', 'plants', 'animals'].forEach(function (kind) {
        var pay = Extras.cargoBase(kind);
        m.push({ label: 'TAKE: ' + Extras.cargoName(kind) + '  ' + pay + ' G', fn: function () {
          Extras.cargoTake(kind);
          reply([Extras.cargoBrief(kind)], vanceMenu);
        } });
      });
    }
    m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
    return m;
  }
  function talkVance() {
    var S = Extras.S(), lv = Extras.levelOf('merchant'), rank = (window.UI && UI.rankName ? UI.rankName(Game.g.rep) : 'SWAB');
    var lines = ['SENIOR FACTOR VANCE, TRADE SYNDICATE. I BUY CARGO, NOT STORIES.'
      , 'SYNDICATE STANDING: LEVEL ' + lv + '. YOUR RANK IS ' + rank + ', WHICH OPENS THE BIGGER LOADS.'
      , 'TAKE A CONTRACT. KEEP IT FRESH. DELIVER IT AT ANY SYNDICATE TENT.'];
    if (S.contract) lines.splice(2, 1, 'YOU ARE CARRYING ' + Extras.cargoName(S.contract.kind) + '. IT IS AT ' + Math.round(Extras.cargoCond()) + ' PERCENT. DELIVER IT BEFORE IT SPOILS.');
    say('vance', lines, vanceMenu);
  }
  function talkRamsey() {
    var S = Extras.S(), n = Extras.maxedGuilds();
    say('ramsey', ['YE CAME DOWN THE STAIRS. GOOD. MOST ONLY HEAR THE RUMOURS.', 'GLORY OUTLASTS GOLD, CAPTAIN. GOLD SINKS WITH THE SHIP. A NAME SAILS ON.',
      'YE HAVE MADE ' + n + ' OF THE GUILDS YOURS. ' + (S.legend.runs ? 'AND ' + S.legend.runs + ' LEGEND VOYAGES. THE GROTTO KNOWS YE.' : 'NOW GO EARN THE GROTTO.')],
    [{ label: 'THANK YOU, CAPTAIN', fn: function () { return 'close'; } }]);
  }
  function talkFlame(lines) {
    say('flameheart', lines || ['HAHAHA! LITTLE SLOOP, LITTLE SAILORS! I WILL WARM MY HANDS ON YOUR TIMBERS!', 'COME AND SEE WHAT BURNS BRIGHTEST, MORTAL!'], [{ label: 'WE ARE COMING', fn: function () { return 'close'; } }]);
  }

  /* ------------------------------------------------------------ world actors: Larinna by the tavern, Merrick at Seaposts */
  var ACT = null;
  function figure(ctx, x, y, t, sp) {
    var sway = Math.round(Math.sin(t * 2 + x) * 0.6);
    R(ctx, x - 6, y - 1, 13, 3, 'rgba(0,0,0,.28)');
    /* legs */
    if (sp.pegs) { R(ctx, x - 4, y - 12, 3, 12, '#4a2f1b'); R(ctx, x - 4, y - 12, 1, 12, '#8a5a30'); R(ctx, x - 5, y - 1, 5, 2, '#2b1a0f'); R(ctx, x + 2, y - 12, 3, 12, '#4a2f1b'); R(ctx, x + 2, y - 12, 1, 12, '#8a5a30'); R(ctx, x + 1, y - 1, 5, 2, '#2b1a0f'); R(ctx, x - 4, y - 8, 3, 1, '#9aa3ab'); R(ctx, x + 2, y - 8, 3, 1, '#9aa3ab'); }
    else { R(ctx, x - 4, y - 11, 3, 11, '#1b110c'); R(ctx, x + 2, y - 11, 3, 11, '#1b110c'); R(ctx, x - 5, y - 1, 5, 2, '#0b0b10'); R(ctx, x + 1, y - 1, 5, 2, '#0b0b10'); }
    /* body */
    R(ctx, x - 7, y - 24, 15, 13, sp.coat2); R(ctx, x - 6, y - 24, 13, 12, sp.coat); R(ctx, x - 6, y - 24, 3, 12, sp.coat3);
    R(ctx, x - 1, y - 24, 2, 12, sp.trim); R(ctx, x - 7, y - 14, 15, 1, '#14100c');
    /* head */
    R(ctx, x - 4, y - 33, 9, 9, '#14100c'); R(ctx, x - 3, y - 32, 7, 7, sp.skin); R(ctx, x + 2, y - 32, 2, 7, sp.skin2); R(ctx, x - 2, y - 30, 1, 2, '#1b110c'); R(ctx, x + 2, y - 30, 1, 2, '#1b110c');
    if (sp.beard) { R(ctx, x - 3, y - 28, 7, 4, sp.beard); R(ctx, x - 2, y - 28, 5, 1, '#c4c9ce'); }
    if (sp.hat === 'wide') { R(ctx, x - 9, y - 34, 19, 3, '#2b1a0f'); R(ctx, x - 5, y - 40, 11, 6, '#4a2f1b'); R(ctx, x - 5, y - 36, 11, 2, '#1b110c'); }
    else { R(ctx, x - 4, y - 36, 9, 5, '#b3202e'); R(ctx, x - 4, y - 33, 9, 1, '#7a1020'); R(ctx, x + 4, y - 34, 4, 2, '#b3202e'); R(ctx, x + 6 + sway, y - 33, 2, 5, '#7a1020'); }
    /* arms + props */
    R(ctx, x - 9, y - 23, 3, 9, sp.coat2); R(ctx, x + 7, y - 23, 3, 9, sp.coat2); R(ctx, x - 9, y - 15, 3, 2, sp.skin); R(ctx, x + 7, y - 15, 3, 2, sp.skin);
    if (sp.trumpet) { R(ctx, x + 8, y - 24, 3, 6, '#e0a93a'); R(ctx, x + 9, y - 30, 5, 7, '#e0a93a'); R(ctx, x + 12, y - 31, 2, 9, '#5a3d0a'); R(ctx, x + 9, y - 30, 1, 7, '#ffe08a'); }
    if (sp.rod) { R(ctx, x - 12, y - 40, 1, 28, '#6e4a2c'); R(ctx, x - 12, y - 40, 7, 1, '#6e4a2c'); R(ctx, x - 6, y - 40, 1, 7, '#caf0f8'); }
    /* exclamation */
    if (sp.mark && Math.sin(t * 4) > -0.2) { R(ctx, x - 1, y - 52 + sway, 3, 7, '#f9c74f'); R(ctx, x - 1, y - 43 + sway, 3, 2, '#f9c74f'); }
  }
  var SP = {
    larinna: { coat: '#252c38', coat2: '#171b24', coat3: '#3a4556', trim: '#6e4a2c', skin: '#d49a68', skin2: '#a56a3f', mark: true },
    humphrey: { coat: '#1f5a3a', coat2: '#123a24', coat3: '#2f8f4e', trim: '#e0a93a', skin: '#e0b088', skin2: '#b08058', beard: '#6a5a3a', hat: 'wide', mark: true },
    olivia: { coat: '#4a2670', coat2: '#2a1442', coat3: '#7a46b0', trim: '#b88ae6', skin: '#c89a78', skin2: '#9a6a48', hat: 'wide', mark: true },
    factor: { coat: '#8a6a22', coat2: '#5a4414', coat3: '#c9a227', trim: '#fdf6e3', skin: '#d49a68', skin2: '#a56a3f', mark: true },
    merrick: { coat: '#2b3b4d', coat2: '#18222e', coat3: '#41566e', trim: '#c9a227', skin: '#c08458', skin2: '#8e5636', beard: '#8a9096', hat: 'wide', pegs: true, trumpet: true, rod: true, mark: true }
  };
  function placeActors() {
    ACT = [];
    function spot(it, dx, dy) { var p = World.findWalkable(it.x + dx, it.y + dy, 70); return { x: p.x, y: p.y }; }
    var seen = {};
    World.interacts.forEach(function (it) {
      if (it.kind === 'rest' && it.island === 'seadog' && !seen.l) { seen.l = 1; var p = spot(it, 46, 6); ACT.push({ id: 'larinna', x: p.x, y: p.y, label: '[A] TALK TO LARINNA', run: talkLarinna, sp: SP.larinna }); }
    });
    /* outpost towns: Larinna holds the porch, each guild tent keeps its keeper */
    (World.landmarks || []).forEach(function (lm) {
      var qq;
      if (lm.type === 'tavern' && lm.npc === 'tavern' && lm.island !== 'seadog') { qq = spot(lm, 52, 30); ACT.push({ id: 'larinna@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO LARINNA', run: talkLarinna, sp: SP.larinna }); }
      if (lm.town === 'guild:hoarders') { qq = spot(lm, 34, 30); ACT.push({ id: 'humphrey@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO MASTER HUMPHREY', run: function () { talkGuild('hoarders'); }, sp: SP.humphrey }); }
      if (lm.town === 'guild:souls') { qq = spot(lm, 34, 30); ACT.push({ id: 'olivia@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO MADAME OLIVIA', run: function () { talkGuild('souls'); }, sp: SP.olivia }); }
      if (lm.town === 'guild:merchant') { qq = spot(lm, 34, 30); ACT.push({ id: 'syndic@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO THE SYNDICATE FACTOR', run: function () { talkGuild('merchant'); }, sp: SP.factor }); }
    });
    World.islands.forEach(function (is) {
      if (is.decor || is.kind !== 'seaport' || !is.parts || !is.parts[0]) return;
      var anchor = World.interacts.filter(function (it) { return it.island === is.id; })[0] || { x: is.parts[0].x, y: is.parts[0].y };
      var q = spot(anchor, 42, 12); ACT.push({ id: 'merrick@' + is.id, x: q.x, y: q.y, label: '[A] TALK TO OLD MERRICK', run: talkMerrick, sp: SP.merrick });
    });
  }
  Extras.world({
    actors: function (list, x0, y0, x1, y1) {
      if (!ACT) { if (!World.interacts || !World.interacts.length) return; placeActors(); }
      ACT.forEach(function (a) { if (a.x < x0 - 40 || a.x > x1 + 40 || a.y < y0 - 40 || a.y > y1 + 70) return; list.push({ type: 'field', x: a.x, y: a.y, a: { draw: function (ctx, t) { figure(ctx, Math.round(a.x), Math.round(a.y), t, a.sp); } } }); });
    },
    action: function () {
      if (!ACT || !window.Game || Game.g.mode !== 'foot') return null;
      var p = Game.g.player;
      for (var i = 0; i < ACT.length; i++) { var a = ACT[i]; if (Math.hypot(a.x - p.x, a.y - p.y) < 34) return { label: a.label, run: a.run }; }
      return null;
    }
  });

  window.Portraits = { figure: figure, SP: SP,
    BUST: BUST, INFO: INFO, drawBust: drawBust, say: say, reply: reply, talkGuild: talkGuild, talkLarinna: talkLarinna, talkMerrick: talkMerrick, talkVance: talkVance, talkOutpost: talkOutpost,
    talkRamsey: talkRamsey, talkFlame: talkFlame, bounties: bounties, actors: function () { return ACT; }
  };
})();
