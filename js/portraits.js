/* Keg Lords — original 32x32 GBA dialogue portraits and the people behind them.
   Captain Ramsey, Larinna, Old Merrick, Madame Olivia, Master Humphrey, Lord Flameheart.
   Busts are baked once from flat pixel rects (3-4 tone ramps, dithered seams, 1px dark outline). */
(function () {
  'use strict';
  var U = Extras.U || Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, ri = U.ri;
  var W = 480, H = 320, OUT = '#0b1020';

  /* ------------------------------------------------------------ bake helpers */
  function mk() { var c = document.createElement('canvas'); c.width = 32; c.height = 32; return c; }
  function outline(g, ink) {
    var im = g.getImageData(0, 0, 32, 32), d = im.data, out = [];
    function a(x, y) { return x < 0 || y < 0 || x > 31 || y > 31 ? 0 : d[(y * 32 + x) * 4 + 3]; }
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push([x, y]);
    g.fillStyle = ink || OUT; out.forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
  }
  function bake(fn, post, ink) {
    var c = mk(), g = c.getContext('2d');
    var d = {
      r: function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); },
      m: function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillRect(32 - x - w, y, w, h); },
      oval: function (cx, cy, rx, ry, col) { g.fillStyle = col; for (var y = -ry; y <= ry; y++) { var w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.3))) + 0.5); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } },
      dith: function (x, y, w, h, c1, c2) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { g.fillStyle = (i + j) & 1 ? c2 : c1; g.fillRect(x + i, y + j, 1, 1); } }
    };
    fn(d);
    outline(g, ink);
    if (post) post(g);
    return c;
  }
  /* shared rounded head: ramp = [dark contour, shade, base, light]
     warm top-left sun, cool right shade, dithered seams, full face and tapered jaw, never a flat pancake */
  function head(d, k, o) {
    o = o || {};
    /* neck and deep under-chin shadow so the head sits on the collar */
    d.r(12, 21, 8, 4, k[0]); d.r(13, 22, 6, 3, k[1]); d.r(13, 22, 3, 1, k[2]);
    /* rounded silhouette: narrow crown, full cheeks, tapered jaw and chin */
    d.r(12, 6, 8, 1, k[1]); d.r(10, 7, 12, 1, k[1]); d.r(9, 8, 14, 1, k[1]);
    d.r(8, 9, 16, 2, k[1]); d.r(8, 11, 16, 7, k[1]); d.r(9, 18, 14, 2, k[1]);
    d.r(10, 20, 12, 1, k[1]); d.r(12, 21, 8, 1, k[1]);
    /* lit face plane inset from the contour */
    d.r(11, 7, 9, 1, k[2]); d.r(10, 8, 11, 1, k[2]); d.r(9, 9, 13, 2, k[2]); d.r(9, 11, 14, 6, k[2]);
    d.r(10, 17, 12, 2, k[2]); d.r(11, 19, 10, 1, k[2]);
    /* top-left sunlight on forehead and cheek, cool shade on the right, dithered seams */
    d.dith(10, 8, 6, 2, k[2], k[3]); d.r(11, 8, 4, 1, k[3]);
    d.dith(9, 12, 3, 3, k[2], k[3]); d.r(10, 12, 2, 2, k[3]);
    d.dith(19, 10, 4, 9, k[2], k[1]); d.r(22, 10, 2, 8, k[1]); d.r(21, 17, 2, 3, k[1]);
    d.dith(10, 18, 10, 2, k[2], k[1]); d.r(11, 20, 8, 1, k[1]);
    /* nose bridge shade, cheekbone highlight, ears */
    d.r(16, 14, 2, 3, k[1]); d.r(16, 14, 1, 2, k[3]);
    d.r(8, 13, 2, 4, k[1]); d.r(8, 13, 1, 2, k[2]); d.r(23, 13, 2, 4, k[1]);
  }
  function eyes(d, col, pup) { d.r(12, 12, 3, 2, '#f4ecd8'); d.r(18, 12, 3, 2, '#f4ecd8'); d.r(13, 12, 2, 2, col || '#1b110c'); d.r(19, 12, 2, 2, col || '#1b110c'); if (pup) { d.r(13, 12, 1, 1, pup); d.r(19, 12, 1, 1, pup); } }

  /* ------------------------------------------------------------ the six busts */
  var BUST = {};

  /* Captain Ramsey: spectral pirate lord, broad plumed tricorn, braided beard, turquoise phantom coat */
  BUST.ramsey = bake(function (d) {
    var k = ['#062e2b', '#0f5a4c', '#2fa183', '#a8f0d0'];
    /* ghost halo: ordered dither, solid pixels only */
    d.dith(1, 22, 30, 8, '#0b3a34', '#123f3a');
    d.dith(2, 20, 28, 2, '#0b3a34', '#123f3a');
    /* broad shoulders, phantom coat, gold epaulettes */
    d.r(0, 25, 32, 7, '#041b1a');
    d.r(1, 25, 30, 6, '#0d4a40'); d.r(2, 25, 28, 2, '#156354');
    d.dith(2, 27, 28, 3, '#0d4a40', '#0a382f');
    d.r(5, 25, 7, 4, '#1b7a62'); d.r(20, 25, 7, 4, '#1b7a62');
    d.r(0, 24, 7, 3, '#0a2a24'); d.r(1, 24, 5, 2, '#c9a227'); d.r(1, 24, 3, 1, '#ffe08a');
    d.r(25, 24, 7, 3, '#0a2a24'); d.r(26, 24, 5, 2, '#c9a227'); d.r(26, 24, 3, 1, '#ffe08a');
    d.r(15, 25, 2, 7, '#f2c14e'); d.r(15, 25, 1, 7, '#ffe9a8');
    d.r(4, 27, 1, 4, '#c9a227'); d.r(27, 27, 1, 4, '#c9a227');
    /* head, ghost shading, heavy brows, commanding eyes */
    head(d, k);
    d.dith(9, 8, 3, 4, k[2], k[3]);
    d.r(11, 11, 4, 1, k[0]); d.r(18, 11, 4, 1, k[0]);
    eyes(d, '#0a3a34', null); d.r(13, 12, 1, 1, '#eafff8'); d.r(19, 12, 1, 1, '#eafff8');
    d.r(16, 14, 2, 2, k[0]); d.r(16, 14, 1, 1, k[3]);
    /* broad grin above three heavy braided beard strands, gold beads */
    d.r(13, 17, 6, 1, '#062e2b'); d.r(14, 17, 2, 1, '#eafff8'); d.r(18, 17, 1, 1, '#c9a227');
    d.r(11, 18, 10, 1, k[1]); d.r(11, 19, 2, 1, k[2]); d.r(14, 19, 5, 1, k[2]); d.r(20, 19, 1, 1, k[2]);
    d.r(12, 20, 2, 5, k[1]); d.r(15, 20, 2, 6, k[1]); d.r(19, 20, 2, 5, k[1]);
    d.r(12, 25, 1, 1, k[2]); d.r(15, 26, 1, 1, k[2]); d.r(19, 25, 1, 1, k[2]);
    d.r(12, 22, 1, 1, '#c9a227'); d.r(15, 23, 1, 1, '#c9a227'); d.r(19, 22, 1, 1, '#c9a227');
    /* cutlass hilt low left, glowing tankard right (in front of the coat) */
    d.r(1, 29, 7, 2, '#3a2a12'); d.r(2, 28, 5, 1, '#8a5a1a'); d.r(4, 28, 3, 1, '#ffe08a'); d.r(6, 30, 1, 2, '#c9a227'); d.r(1, 30, 5, 1, '#c8ccd2');
    d.r(23, 24, 8, 7, '#1b0f0a'); d.r(24, 24, 6, 6, '#9a6a1e'); d.r(24, 24, 2, 5, '#e0a93a'); d.r(23, 24, 8, 1, '#fff3b0'); d.r(30, 25, 2, 2, '#9a6a1e'); d.r(28, 26, 1, 2, '#5a3a0a'); d.r(25, 25, 1, 1, '#ffe9a8'); d.r(24, 29, 6, 1, '#5a3a0a');
    /* upturned plumed tricorn: raised corners, dipped centre, big pale plume */
    d.r(0, 4, 6, 4, '#04191a'); d.r(26, 3, 6, 4, '#04191a');
    d.r(1, 6, 30, 3, '#04191a'); d.r(2, 6, 28, 1, '#0b3a38');
    d.r(6, 2, 20, 5, '#0a2f2f'); d.r(7, 3, 18, 3, '#14544c'); d.r(8, 3, 16, 1, '#2f8a72');
    d.r(1, 8, 30, 1, '#c9a227'); d.r(2, 8, 12, 1, '#ffe08a'); d.r(15, 4, 2, 1, '#c9a227');
    d.r(23, 0, 4, 1, '#a8f0d0'); d.r(25, 1, 4, 1, '#8fe0c8'); d.r(27, 2, 4, 2, '#4fc9a8'); d.r(29, 4, 3, 3, '#a8f0d0'); d.r(30, 7, 2, 2, '#4fc9a8'); d.r(23, 0, 3, 2, '#eafff8'); d.r(26, 3, 1, 1, '#2fa183'); d.r(28, 5, 1, 1, '#2fa183');
  }, function (g) {   /* ghostly: wispy body, dithered holes; metal props stay solid */
    var im = g.getImageData(0, 0, 32, 32), px = im.data;
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) {
      var i = (y * 32 + x) * 4; if (!px[i + 3]) continue;
      var solidProp = (x >= 22 && y >= 23) || (x <= 8 && y >= 27);
      var hole = !solidProp && ((y >= 28 && ((x + y) & 1)) || (y >= 30 && (x & 1)) || ((x * 7 + y * 13) % 19 === 0 && y > 15 && y < 25));
      if (hole) px[i + 3] = 0;
      else if (!solidProp) px[i + 3] = 222;
    }
    g.putImageData(im, 0, 0);
  });

  /* Larinna: weathered explorer, feathered tricorn, navy coat, brass-bound tankard */
  BUST.larinna = bake(function (d) {
    var k = ['#5a3320', '#8a5534', '#c98a5c', '#eeb98a'];
    /* navy expedition coat with leather baldric and gold buckles */
    d.r(2, 24, 28, 8, '#0d1119'); d.r(3, 24, 26, 7, '#1d2532'); d.dith(4, 26, 24, 4, '#1d2532', '#141a24');
    d.r(3, 24, 4, 2, '#3a4556'); d.r(25, 24, 4, 2, '#3a4556');
    d.r(7, 25, 6, 5, '#26303f'); d.r(19, 25, 6, 5, '#26303f');
    for (var i = 0; i < 7; i++) d.r(6 + i * 2, 25 + i, 2, 1, '#6e4a2c');
    d.r(14, 25, 2, 6, '#c9a227'); d.r(14, 25, 1, 6, '#ffe08a'); d.r(9, 28, 2, 2, '#c9a227');
    /* tankard in her left hand: brass bands, dark ale, foam head */
    d.r(2, 24, 7, 7, '#1b110c'); d.r(3, 25, 5, 5, '#8a5a24'); d.r(3, 25, 5, 1, '#c9a227'); d.r(3, 29, 5, 1, '#c9a227'); d.r(3, 26, 2, 3, '#e0a93a'); d.r(8, 25, 2, 3, '#8a5a24'); d.r(3, 24, 6, 1, '#fff3b0'); d.r(4, 23, 4, 1, '#fdf6e3');
    /* head and face: scar, weather lines, gold hoop, smirk */
    head(d, k); eyes(d, '#2a1a12', null);
    d.r(12, 11, 3, 1, '#3a2418'); d.r(18, 11, 3, 1, '#3a2418');
    d.r(19, 10, 1, 1, '#f0c597'); d.r(20, 11, 1, 1, '#f0c597'); d.r(20, 12, 1, 1, '#f0c597'); d.r(21, 13, 1, 1, '#f0c597');
    d.r(11, 16, 1, 1, k[1]); d.r(21, 16, 1, 1, k[1]); d.r(12, 17, 2, 1, k[1]);
    d.r(14, 19, 5, 1, '#7a2a2a'); d.r(15, 20, 4, 1, k[1]); d.r(18, 19, 1, 1, '#fdf6e3');
    d.r(23, 14, 1, 1, '#ffe08a'); d.r(23, 15, 1, 2, '#c9a227');  /* hoop earring */
    /* dark hair, high ponytail escaping the hat */
    d.r(7, 9, 3, 8, '#2a1a12'); d.r(22, 9, 3, 8, '#3a2418'); d.r(24, 12, 2, 7, '#2a1a12'); d.r(26, 15, 2, 5, '#3a2418');
    /* upturned feathered tricorn: raised corners, cream plume, red spine */
    d.r(1, 4, 6, 4, '#0a0d13'); d.r(25, 3, 6, 4, '#0a0d13');
    d.r(3, 6, 26, 3, '#0a0d13'); d.r(4, 5, 24, 2, '#1a2433'); d.r(6, 5, 20, 1, '#31435a');
    d.r(7, 2, 16, 4, '#16202e'); d.r(8, 3, 14, 2, '#25344a'); d.r(1, 8, 30, 1, '#b3202e');
    d.r(22, 0, 4, 2, '#fdf6e3'); d.r(24, 1, 4, 3, '#e3d5b8'); d.r(27, 3, 4, 3, '#fdf6e3'); d.r(29, 6, 2, 3, '#c9b99a');
    d.r(22, 0, 3, 2, '#ffffff'); d.r(24, 1, 2, 2, '#b3202e'); d.r(26, 3, 1, 3, '#b3202e'); d.r(28, 5, 1, 3, '#b3202e');
    d.r(4, 8, 10, 1, '#e0a93a');
  });

  /* Old Merrick: tattooed angler on twin pegs, grey beard, wide hat, fishing rod */
  BUST.merrick = bake(function (d) {
    var k = ['#4a2a1a', '#7a4a2e', '#b87850', '#dda376'];
    /* rod over the right shoulder, drawn first so it sits behind the hat */
    d.r(29, 2, 1, 24, '#4a2f1b'); d.r(29, 2, 1, 6, '#8a5a30'); d.r(29, 2, 3, 1, '#8a5a30'); d.r(31, 3, 1, 7, '#caf0f8'); d.r(30, 10, 2, 2, '#c24a4a'); d.r(31, 12, 1, 1, '#c8ccd2');
    d.r(1, 24, 30, 8, '#0b1520'); d.r(2, 24, 28, 7, '#1f2f42'); d.dith(3, 26, 26, 4, '#1f2f42', '#152233');
    /* tarred coat with rope belt and brass buckle */
    for (var i = 0; i < 4; i++) d.r(16, 26 + i * 2, 1, 1, '#c9a227');
    d.r(3, 29, 26, 1, '#6e4a2c'); d.r(14, 28, 4, 3, '#c9a227'); d.r(15, 29, 2, 2, '#5a3d0a');
    /* twin peg legs, iron bands and tips */
    d.r(0, 28, 6, 4, '#2b1a0f'); d.r(1, 27, 4, 4, '#4a2f1b'); d.r(1, 27, 1, 4, '#8a5a30'); d.r(1, 30, 4, 1, '#9aa3ab'); d.r(1, 31, 4, 1, '#555a60');
    d.r(9, 28, 6, 4, '#2b1a0f'); d.r(10, 27, 4, 4, '#4a2f1b'); d.r(10, 27, 1, 4, '#8a5a30'); d.r(10, 30, 4, 1, '#9aa3ab'); d.r(10, 31, 4, 1, '#555a60');
    /* head, grey beard, red scar, gold tooth */
    head(d, k);
    d.r(9, 16, 14, 7, '#8a9096'); d.dith(9, 16, 14, 2, '#8a9096', '#c4c9ce');
    d.r(9, 22, 14, 1, '#555a60'); d.r(13, 17, 6, 1, '#c4c9ce'); d.r(14, 20, 4, 1, '#e8e4d0');
    eyes(d, '#1b110c', null); d.r(12, 11, 3, 1, '#c4c9ce'); d.r(18, 11, 3, 1, '#c4c9ce');
    d.r(11, 9, 1, 1, '#c24a4a'); d.r(12, 10, 1, 1, '#c24a4a'); d.r(13, 11, 1, 1, '#c24a4a'); d.r(14, 12, 1, 1, '#c24a4a');
    d.r(15, 19, 1, 1, '#ffe08a');
    /* anchor tattoo on the cheek and a gull tattoo on the chest */
    d.r(21, 15, 1, 3, '#2a6a7a'); d.r(20, 16, 3, 1, '#2a6a7a'); d.r(20, 17, 1, 1, '#2a6a7a'); d.r(22, 17, 1, 1, '#2a6a7a');
    d.r(6, 26, 2, 1, '#2a6a7a'); d.r(5, 25, 1, 1, '#2a6a7a'); d.r(8, 25, 1, 1, '#2a6a7a'); d.r(7, 27, 1, 1, '#2a6a7a');
    /* wide-brimmed hat with a green gull feather */
    d.r(1, 7, 30, 3, '#1b110c'); d.r(2, 6, 28, 1, '#6e4a2c'); d.r(8, 1, 16, 6, '#3a2418'); d.r(8, 1, 16, 1, '#6e4a2c'); d.r(8, 5, 16, 2, '#1b110c');
    d.r(16, 5, 2, 2, '#c9a227'); d.r(25, 1, 4, 2, '#2a9d8f'); d.r(27, 2, 3, 3, '#4fd8c8');
  });

  /* Madame Olivia: hooded violet-eyed seer, mystic shawl, floating skull-lanterns */
  BUST.olivia = bake(function (d) {
    var h = ['#1a0f2e', '#2e1a4d', '#4b2a7a', '#8a5ac0'];
    /* mystic shawl: layered violet cloth, gold fringe, star stitch */
    d.r(1, 24, 30, 8, '#0f0820'); d.r(2, 24, 28, 7, h[2]); d.dith(3, 24, 26, 4, h[2], h[1]);
    d.r(2, 24, 4, 7, h[3]); d.r(26, 24, 4, 7, h[1]);
    for (var i = 0; i < 8; i++) d.r(2 + i * 4, 30, 3, 1, i & 1 ? '#c9a227' : '#8a6a1a');
    d.r(15, 25, 2, 7, '#c9a227'); d.r(15, 25, 1, 7, '#ffe08a');
    d.r(7, 27, 1, 1, '#e8c9ff'); d.r(23, 27, 1, 1, '#e8c9ff'); d.r(11, 29, 1, 1, '#c9a227'); d.r(20, 29, 1, 1, '#c9a227');
    /* hood */
    d.oval(16, 13, 12, 12, '#0f0820'); d.oval(16, 13, 11, 11, h[1]); d.oval(16, 12, 10, 10, h[2]);
    d.dith(7, 4, 9, 4, h[2], h[3]); d.dith(21, 7, 3, 10, h[2], h[1]);
    /* face */
    d.oval(16, 14, 6, 8, '#b8a6c9'); d.oval(16, 14, 5, 7, '#9a88b0'); d.dith(19, 9, 2, 10, '#9a88b0', '#7d6a8f');
    d.dith(12, 8, 4, 2, '#b8a6c9', '#d7c9e3');
    d.r(12, 12, 3, 2, '#e8c9ff'); d.r(18, 12, 3, 2, '#e8c9ff'); d.r(13, 12, 2, 2, '#c24dff'); d.r(19, 12, 2, 2, '#c24dff');
    d.r(13, 12, 1, 1, '#ffffff'); d.r(19, 12, 1, 1, '#ffffff');
    d.r(11, 11, 5, 1, '#7a2dd0'); d.r(17, 11, 5, 1, '#7a2dd0'); d.r(12, 14, 3, 1, '#7a2dd0'); d.r(18, 14, 3, 1, '#7a2dd0');
    d.r(12, 15, 1, 4, '#120a1f'); d.r(20, 15, 1, 4, '#120a1f'); d.r(16, 7, 1, 3, '#120a1f'); d.r(15, 19, 3, 1, '#4a2a5a');
    d.r(14, 17, 5, 1, '#5a2a6a'); d.r(15, 18, 1, 1, '#c24dff'); d.r(18, 18, 1, 1, '#c24dff');
    /* two violet skull-lanterns on chains, glowing sockets */
    d.r(1, 20, 6, 1, '#2a1a3a'); d.r(1, 21, 7, 7, '#0f0820'); d.r(2, 21, 5, 6, '#e8e0f0'); d.dith(3, 22, 3, 3, '#e8e0f0', '#b8a6c9');
    d.r(3, 23, 1, 2, '#c24dff'); d.r(5, 23, 1, 2, '#c24dff'); d.r(3, 25, 3, 1, '#120a1f'); d.r(4, 21, 2, 1, '#c9a227');
    d.r(25, 21, 6, 7, '#0f0820'); d.r(26, 21, 4, 6, '#e8e0f0'); d.r(26, 23, 1, 2, '#c24dff'); d.r(29, 23, 1, 2, '#c24dff'); d.r(26, 25, 3, 1, '#120a1f'); d.r(24, 21, 7, 1, '#c9a227');
  });

  /* Master Humphrey: greed-cursed merchant, gold-encrusted cheek and knuckles, jeweled rings,
     emerald velvet coat, brass monocle and a gold-toothed smirk */
  BUST.humphrey = bake(function (d) {
    var k = ['#4a2a1a', '#7a4a2c', '#a86a40', '#d49a6a'];
    var g1 = ['#5a4a12', '#8a6a1a', '#c9a227', '#ffe9a8'];
    /* emerald velvet coat: deep green, gold trim, jewel buttons */
    d.r(1, 24, 30, 8, '#04180f'); d.r(2, 24, 28, 7, '#0d4a2e'); d.dith(3, 26, 26, 4, '#0d4a2e', '#083020');
    d.r(2, 24, 5, 7, '#116b3f'); d.r(25, 24, 5, 7, '#0a3a24');
    d.r(1, 24, 7, 2, '#c9a227'); d.r(24, 24, 7, 2, '#c9a227'); d.r(2, 24, 4, 1, '#ffe9a8'); d.r(25, 24, 4, 1, '#ffe9a8');
    d.r(15, 24, 2, 8, '#c9a227'); d.r(15, 24, 1, 8, '#ffe9a8');
    d.r(5, 27, 2, 2, '#18a058'); d.r(6, 28, 1, 1, '#7dffb0'); d.r(25, 27, 2, 2, '#c0243a'); d.r(26, 28, 1, 1, '#ff8a9a');
    /* gold-encrusted cheek, temple plates and gold knuckles */
    d.r(7, 13, 5, 7, '#1b1206'); d.r(8, 14, 4, 5, g1[2]); d.r(8, 14, 3, 1, g1[3]); d.r(8, 17, 1, 1, g1[0]); d.r(11, 15, 1, 1, g1[0]); d.dith(12, 13, 2, 7, k[2], g1[2]);
    d.r(3, 26, 7, 3, '#2b1a0f'); d.r(4, 26, 5, 2, g1[2]); d.r(4, 26, 3, 1, g1[3]);
    /* jeweled rings: emerald and ruby */
    d.r(5, 25, 1, 1, '#18a058'); d.r(5, 24, 1, 1, '#7dffb0'); d.r(8, 25, 1, 1, '#c0243a');
    /* head + comb-over + greedy smirk with gold tooth */
    head(d, k);
    d.r(11, 6, 11, 3, k[2]); d.dith(12, 5, 8, 2, k[3], k[2]); d.r(13, 5, 7, 1, '#6e6a60');
    eyes(d, '#ffd24a', '#7a4a00');
    d.r(12, 10, 3, 1, '#4a3a2a'); d.r(18, 10, 3, 1, '#4a3a2a');
    d.r(12, 18, 9, 3, '#f4ecd8'); d.r(12, 18, 9, 1, '#6b1018'); d.r(12, 20, 9, 1, '#6b1018');
    for (var t = 0; t < 4; t++) d.r(13 + t * 2, 19, 1, 1, '#c9bda4');
    d.r(11, 18, 1, 2, '#6b1018'); d.r(21, 18, 1, 2, '#6b1018'); d.r(16, 19, 1, 1, '#ffe9a8');
    d.r(15, 21, 3, 1, k[1]);
    /* brass monocle over the left eye, chain looping to the coat */
    d.r(11, 10, 7, 1, '#e0a93a'); d.r(11, 15, 7, 1, '#e0a93a'); d.r(11, 10, 1, 6, '#e0a93a'); d.r(17, 10, 1, 6, '#e0a93a');
    d.r(12, 11, 5, 4, '#1b2a24'); d.r(12, 11, 5, 1, '#ffe9a8'); d.r(18, 16, 1, 2, '#c9a227'); d.r(19, 18, 1, 2, '#c9a227');
    /* brass keys on a ring at the collar */
    d.r(22, 25, 8, 1, '#a8761a'); d.r(21, 26, 1, 4, '#a8761a'); d.r(30, 26, 1, 4, '#a8761a'); d.r(22, 30, 8, 1, '#a8761a');
    d.r(23, 27, 2, 4, '#e0a93a'); d.r(26, 28, 2, 3, '#c9a227'); d.r(29, 27, 2, 4, '#e0a93a'); d.r(23, 27, 2, 1, '#ffe9a8');
  });

  /* Senior Factor Vance: Merchant Alliance clerk, navy coat, brass spectacles, ledger and spyglass */
  BUST.vance = bake(function (d) {
    var k = ['#5a3a2c', '#8a6250', '#c08a6a', '#e8b996'];
    /* navy syndicate coat, brass buttons, cream cravat */
    d.r(1, 24, 30, 8, '#060d1a'); d.r(2, 24, 28, 7, '#10223a'); d.dith(3, 26, 26, 4, '#10223a', '#0a1728');
    d.r(2, 24, 4, 7, '#1e3e6a'); d.r(26, 24, 4, 7, '#0a1728');
    d.r(11, 24, 10, 2, '#f4ecd8'); d.r(12, 26, 8, 1, '#c9bda4');
    d.r(15, 25, 2, 7, '#e0a93a'); d.r(15, 25, 1, 7, '#ffe9a8');
    d.r(5, 27, 1, 1, '#ffe9a8'); d.r(5, 29, 1, 1, '#ffe9a8'); d.r(26, 27, 1, 1, '#ffe9a8'); d.r(26, 29, 1, 1, '#ffe9a8');
    /* ledger with a wax seal and quill under the left arm */
    d.r(1, 26, 9, 6, '#1b110c'); d.r(2, 27, 7, 4, '#e8d5a7'); d.r(3, 28, 5, 1, '#5a4630'); d.r(3, 30, 5, 1, '#5a4630'); d.r(2, 26, 1, 4, '#8a5a30'); d.r(7, 29, 2, 2, '#a4161a'); d.r(8, 30, 1, 1, '#ffe08a');
    d.r(0, 23, 2, 4, '#e3d5b8'); d.r(0, 22, 1, 1, '#8a7a5a');
    /* brass spyglass raised in the right hand, three drawn tubes */
    d.r(23, 22, 8, 1, '#5a3d0a'); d.r(24, 21, 3, 3, '#5a3d0a'); d.r(25, 22, 3, 1, '#b8861a'); d.r(27, 21, 3, 3, '#5a3d0a'); d.r(28, 22, 3, 1, '#e0a93a'); d.r(28, 22, 1, 1, '#ffe9a8'); d.r(24, 21, 1, 1, '#ffe9a8');
    /* head, oiled hair, brass spectacles, thin mouth */
    head(d, k);
    d.r(11, 7, 11, 2, '#2a2a34'); d.dith(12, 6, 9, 2, '#3a3a44', '#2a2a34'); d.r(13, 6, 7, 1, '#4a4a56');
    eyes(d, '#7a8a98', '#2a3038');
    d.r(9, 11, 5, 1, '#e0a93a'); d.r(9, 15, 5, 1, '#e0a93a'); d.r(9, 11, 1, 5, '#e0a93a'); d.r(13, 11, 1, 5, '#e0a93a');
    d.r(18, 11, 5, 1, '#e0a93a'); d.r(18, 15, 5, 1, '#e0a93a'); d.r(18, 11, 1, 5, '#e0a93a'); d.r(22, 11, 1, 5, '#e0a93a');
    d.r(14, 12, 4, 1, '#c9a227');
    d.r(12, 18, 3, 1, '#4a3a2a'); d.r(18, 18, 3, 1, '#4a3a2a'); d.r(13, 20, 7, 1, '#8a5a48'); d.r(15, 19, 1, 1, k[2]);
    d.r(8, 20, 1, 3, k[1]); d.r(23, 20, 1, 3, k[1]);
  });

  /* ---- outpost keepers ---- */
  BUST.hoarder = bake(function (d) {
    var k = ['#5a3a20', '#8a5a34', '#bc8454', '#e0ad7e'];
    var g1 = ['#5a4a12', '#8a6a1a', '#c9a227', '#ffe9a8'];
    d.r(1, 23, 30, 9, '#04180f'); d.r(2, 23, 28, 8, '#0b4a2c'); d.dith(3, 25, 26, 5, '#0b4a2c', '#073a22');
    d.r(2, 23, 4, 8, '#126b42'); d.r(26, 23, 4, 8, '#073a22');
    d.r(2, 23, 28, 2, '#c9a227'); d.r(3, 23, 10, 1, '#ffe9a8');
    /* coin hoard at the collar + a fat pouch */
    d.r(12, 26, 8, 6, '#2b1a0f'); d.r(13, 26, 6, 5, '#8a6a1a'); d.r(13, 26, 3, 4, '#e0a93a'); d.r(14, 27, 1, 1, '#ffe9a8');
    d.r(9, 27, 3, 3, '#c9a227'); d.r(10, 28, 1, 1, '#ffe9a8'); d.r(20, 28, 3, 3, '#b8861a');
    /* gold-plated hand and jeweled rings */
    d.r(3, 26, 6, 3, '#2b1a0f'); d.r(4, 26, 4, 2, g1[2]); d.r(4, 26, 3, 1, g1[3]); d.r(5, 25, 1, 1, '#18a058'); d.r(7, 25, 1, 1, '#c0243a');
    /* head, hood, gold cheek, monocle, longer greedy grin */
    head(d, k);
    d.r(10, 4, 12, 4, '#0a2a18'); d.r(9, 2, 14, 3, '#061d10'); d.dith(10, 5, 12, 2, '#14703f', '#0a2a18');
    d.r(3, 12, 4, 8, '#061d10'); d.r(25, 12, 4, 8, '#061d10');
    eyes(d, '#ffd24a', '#7a4a00');
    d.r(13, 20, 7, 1, '#4a1a14'); d.r(15, 21, 1, 1, '#ffe9a8'); d.r(19, 20, 1, 1, '#ffe9a8');
    d.r(8, 14, 4, 6, g1[2]); d.r(8, 14, 3, 1, g1[3]); d.r(9, 17, 1, 1, g1[0]);
    d.r(19, 10, 7, 1, '#e0a93a'); d.r(19, 15, 7, 1, '#e0a93a'); d.r(19, 10, 1, 6, '#e0a93a'); d.r(25, 10, 1, 6, '#e0a93a'); d.r(20, 11, 5, 4, '#1b2a24');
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

  /* Lord Flameheart: spectral form and boss form. open jaw is the laugh frame.
     Boss: towering crimson-orange skull, ornate burning bicorne, spectral beard tendrils. */
  function flame(open, boss) {
    return bake(function (d) {
      var k = boss ? ['#5a0a02', '#a82008', '#e85d04', '#ffd166'] : ['#0a2a3a', '#1a5a66', '#2f9a9a', '#c8fff0'];
      var ember = boss ? '#ff9e00' : '#7dffd1', hot = boss ? '#fff3b0' : '#eafff8';
      /* shoulders: broad admiral coat with gold epaulettes */
      d.r(1, 27, 30, 5, '#0a0202'); d.r(2, 27, 28, 4, boss ? '#3a0a02' : '#0a2a30');
      d.r(1, 26, 7, 3, boss ? '#c4410a' : '#1a6a70'); d.r(24, 26, 7, 3, boss ? '#c4410a' : '#1a6a70');
      d.r(2, 27, 4, 3, '#f9c74f'); d.r(26, 27, 4, 3, '#f9c74f');
      d.r(15, 27, 2, 5, '#c9a227'); d.dith(3, 29, 26, 2, boss ? '#3a0a02' : '#0a2a30', boss ? '#200402' : '#061a20');
      /* burning bicorne with two tall horns of flame */
      d.r(1, 6, 30, 4, '#140201'); d.r(2, 5, 28, 2, boss ? '#5a1404' : '#0e3a40'); d.r(3, 5, 26, 1, ember);
      d.r(6, 2, 20, 4, '#140201'); d.r(7, 3, 18, 2, boss ? '#7a1b05' : '#14545a');
      d.r(2, 7, 28, 1, '#c9a227');
      d.r(4, 0, 3, 5, ember); d.r(5, 0, 1, 3, hot); d.r(25, 0, 3, 5, ember); d.r(26, 0, 1, 3, hot); d.r(8, 1, 2, 3, boss ? '#f08a1c' : '#4fd8c8'); d.r(22, 1, 2, 3, boss ? '#f08a1c' : '#4fd8c8');
      /* skull: broad cranium, deep sockets, jaw */
      d.oval(16, 13, 10, 9, k[1]); d.oval(16, 12, 9, 8, k[2]); d.dith(9, 5, 8, 5, k[2], k[3]); d.r(10, 4, 6, 2, k[3]);
      d.dith(21, 8, 3, 9, k[2], k[1]);
      d.r(2, 11, 6, 7, '#140201'); d.r(24, 11, 6, 7, '#140201');
      d.r(3, 12, 4, 5, '#2a0a02'); d.r(25, 12, 4, 5, '#2a0a02');
      d.r(4, 13, 2, 3, ember); d.r(4, 13, 1, 1, hot); d.r(26, 13, 2, 3, ember); d.r(26, 13, 1, 1, hot);
      d.r(1, 10, 6, 1, '#140201'); d.r(25, 10, 6, 1, '#140201');
      d.r(3, 9, 2, 1, ember); d.r(27, 9, 2, 1, ember);
      /* nose cavity + cheek cracks */
      d.r(14, 16, 4, 3, '#140201'); d.r(15, 16, 2, 2, '#2a0a02'); d.r(20, 16, 1, 3, '#140201'); d.r(10, 17, 1, 2, '#2a0a02');
      d.r(11, 8, 1, 3, ember); d.r(12, 10, 2, 1, ember); d.r(19, 7, 1, 2, ember);
      /* spectral beard tendrils, glowing tips */
      d.r(9, 20, 14, 2, '#140201'); for (var i = 0; i < 7; i++) d.r(9 + i * 2, 20, 1, 2, hot);
      var jy = open ? 23 : 21, jh = open ? 7 : 5;
      d.r(7, jy, 18, jh, '#140201'); d.r(8, jy, 16, jh - 1, k[1]); d.dith(8, jy, 16, 2, k[2], k[1]);
      d.r(8, jy + 1, 16, 1, '#2a0a02');
      for (var t = 0; t < 8; t++) d.r(8 + t * 2, jy + 2, 1, 2, hot);
      if (open) { d.r(9, jy + 3, 14, 3, '#2a0a02'); d.r(12, jy + 5, 8, 1, k[2]); }
      /* tendrils curling off the cheeks */
      d.r(5, 22, 3, 2, ember); d.r(4, 24, 2, 3, k[1]); d.r(4, 27, 2, 1, ember);
      d.r(24, 22, 3, 2, ember); d.r(26, 24, 2, 3, k[1]); d.r(26, 27, 2, 1, ember);
      /* ghost-fire motes around the crown */
      d.r(0, 3, 1, 1, hot); d.r(31, 4, 1, 1, hot); d.r(2, 1, 1, 1, ember); d.r(29, 2, 1, 1, ember);
    });
  }
  BUST.flameheart = flame(false, false); BUST.flameheart2 = flame(true, true);

  var INFO = {
    ramsey: { name: 'CAPTAIN RAMSEY', bg: ['#0b2a30', '#12404a'], sub: "ATHENA'S FORTUNE FOUNDER" },
    larinna: { name: 'LARINNA', bg: ['#141a2c', '#1d2a48'], sub: 'TAVERN ADVENTURER' },
    merrick: { name: 'OLD MERRICK', bg: ['#10243a', '#1a3a5a'], sub: 'SEAPOST ANGLER' },
    olivia: { name: 'MADAME OLIVIA', bg: ['#1a0f2e', '#2a1a4a'], sub: 'ORDER OF SOULS MYSTIC' },
    humphrey: { name: 'MASTER HUMPHREY', bg: ['#0a2a1c', '#103a28'], sub: 'GOLD HOARDERS KEEPER' },
    flameheart: { name: 'LORD FLAMEHEART', bg: ['#2a0a02', '#4a1604'], sub: 'SKY TAUNT BOSS' }
  };

  /* v254 canonical tavern / faction labels shared by every keeper screen */
  var FACTION_NAME = { hoarders: 'GOLD HOARDERS', souls: 'ORDER OF SOULS', merchant: 'MERCHANT ALLIANCE', anglers: "HUNTER'S CALL", reaper: "REAPER'S BONES" };
  var SEA_DOG_TAVERN = 'THE GLORIOUS SEA DOG TAVERN';
  INFO.vance = { bg: ['#0a1a2a', '#102438'], name: 'SENIOR FACTOR VANCE', sub: FACTION_NAME.merchant };
  INFO.hoarder = { bg: ['#0d2418', '#14351f'], name: FACTION_NAME.hoarders + ' KEEPER', sub: FACTION_NAME.hoarders };
  INFO.wright = { bg: ['#241410', '#33201a'], name: 'SHIPWRIGHT', sub: 'DOCKYARD' };
  INFO.hunter = { bg: ['#0f2a30', '#17404a'], name: FACTION_NAME.anglers, sub: 'TROPHY FISHING' };
  INFO.seadog = { bg: ['#141420', '#20203a'], name: 'SEA DOG TAVERN KEEPER', sub: SEA_DOG_TAVERN + ', K-11' };
  INFO.tavern = { bg: ['#2a1420', '#3e1f30'], name: 'TAVERN KEEPER', sub: 'OUTPOST TAVERN' };
  INFO.captain = { bg: ['#0e1a2a', '#16304a'], name: 'YOUR CAPTAIN', sub: 'KEG LORDS' };
  BUST.syndicate = BUST.vance;
  INFO.syndicate = { bg: ['#0a1a2a', '#102438'], name: FACTION_NAME.merchant + ' SYNDICATE DESK', sub: FACTION_NAME.merchant + ' EXCHANGE' };
  BUST.outfitter = BUST.wright; INFO.outfitter = { bg: ['#241410', '#33201a'], name: 'OUTFITTER', sub: 'TOOLS AND INSTRUMENTS' };
  BUST.weapons = BUST.hoarder; INFO.weapons = { bg: ['#2a1810', '#3a2216'], name: 'WEAPONSMITH', sub: 'ARMS AND SKINS' };
  BUST.trader = BUST.vance; INFO.trader = { bg: ['#0d2418', '#14351f'], name: FACTION_NAME.merchant + ' TRADER', sub: 'OUTPOST GOODS' };
  BUST.guild = BUST.humphrey; INFO.guild = { bg: ['#2a1420', '#3e1f30'], name: 'GUILD ENVOY', sub: FACTION_NAME.hoarders };

  /* ------------------------------------------------------- the player captain's bust
     Baked from the equipped coat, hat and patch, then the costume set from js/costume.js
     is mirrored here at bust scale so the portrait matches the figure on deck. */
  var CAP = { key: '', c: null };
  var CAP_INK = '#1a120e';                    /* warm umber ink, same as the modular sprites */
  function mixCol(a, b, t) {
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    var r = Math.round(((A >> 16 & 255) + ((B >> 16 & 255) - (A >> 16 & 255)) * t));
    var g = Math.round(((A >> 8 & 255) + ((B >> 8 & 255) - (A >> 8 & 255)) * t));
    var bl = Math.round(((A & 255) + ((B & 255) - (A & 255)) * t));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  function sh2(hex) {
    /* island-matched 4-tone ramp: cool slate/teal shadow, warm sun mid, warm highlight */
    return { d: mixCol(mixCol(hex, '#13242c', 0.52), '#20140f', 0.14), b: hex, m: mixCol(hex, '#ffd79a', 0.30), h: mixCol(hex, '#fff0c8', 0.58) };
  }
  function capPal() {
    var p = {
      coat: '#a4161a', coat2: '#6a040f', hat: '#1b263b', hat2: '#0f1a26', trim: '#f9c74f',
      skin: '#e8bd94', skin2: '#bd9068', patch: '#0a141b', costume: '', outfit: '', base: '', coatKey: 'crimson', hatKey: 'tricorn'
    };
    try {
      var c = window.Cosmetics ? Cosmetics.cos().pirate : null;
      var f = (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal(c) : {};
      for (var k in f) if (k !== 'name' && f[k]) p[k] = f[k];
      var pc = (window.Cosmetics && Cosmetics.PATCH && c) ? (Cosmetics.PATCH[c.patch] || {}) : {};
      if (pc.patch) p.patch = pc.patch;
      if (c && c.costume) p.costume = c.costume;
      if (c && c.outfit) p.outfit = c.outfit;
      if (window.Costume && Costume.baseForLook) p.base = c && c.base ? c.base : Costume.baseForLook();
      if (window.Costume && Costume.outfitFor && !p.outfit) p.outfit = Costume.outfitFor(p.coatKey, p.hatKey);
    } catch (e) { }
    return p;
  }
  function capKey() {
    try {
      var c = Cosmetics.cos().pirate;
      var b = (window.Costume && Costume.baseForLook) ? Costume.baseForLook() : '';
      return [c.coat, c.hat, c.patch, c.blade, c.costume || '', c.outfit || '', b].join('|');
    } catch (e) { return 'default'; }
  }
  /* Modular captain bust: mirrors the equipped boots/coat/hat outfit (from js/costume.js) at
     32x32 bust scale. Same ramps, warm top-left sun, cool slate shadows and #1a120e ink as the sprites. */
  function bakeCaptainModular(pal, look) {
    pal = pal || {};
    var base = (look && look.base) || { skin: pal.skin || '#e8bd94', hair: '#3c2a1c', hairStyle: 'short', beard: 'none' };
    var rags = !!(look && !look.outfit);
    var op = (window.Costume && Costume.paletteFor) ? Costume.paletteFor(look && look.outfit ? look.outfit : 'seadog:blood') : null;
    if (!op) op = { style: 'seadog', colorway: 'blood', coat: pal.coat || '#9c2226', trim: pal.trim || '#b58a3c', sash: '#3a2420', hat: pal.hat || '#4a2c1c', plume: '#f2e8cf', shirt: pal.coat2 || '#c8b68c', leather: '#6d5136', cloth: '#b4552a', brass: '#d2a84a', stud: '#f1d27e' };
    var style = rags ? 'rags' : (op.style || 'seadog');
    var coat = sh2(op.coat || pal.coat || '#9c2226');
    var coatD = sh2(mixCol(op.coat || '#9c2226', '#13242c', 0.46));
    var trim = sh2(op.trim || pal.trim || '#d4a84f');
    var gold = sh2(op.gold || op.trim || '#d4a84f');
    var hatC = sh2(op.hat || pal.hat || '#4a2c1c');
    var plume = sh2(op.plume || '#f2e8cf');
    var sash = sh2(op.sash || '#3a2420');
    var shirt = sh2(op.shirt || '#e8dcc0');
    var leather = sh2(op.leather || '#6d5136');
    var clothC = sh2(op.cloth || '#b4552a');
    var brass = sh2(op.brass || '#d2a84a');
    var stud = sh2(op.stud || '#f1d27e');
    var skin = sh2(base.skin || pal.skin || '#e8bd94');
    var hair = sh2(base.hair || '#3c2a1c');
    var skinK = [skin.d, mixCol(skin.b, skin.d, 0.42), skin.b, skin.m];
    var INKC = CAP_INK;
    var c = mk(), g = c.getContext('2d');
    function r(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    function dth(x, y, w, h, c1, c2) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { g.fillStyle = ((i + j) & 1) ? c2 : c1; g.fillRect(x + i, y + j, 1, 1); } }
    function ov(cx, cy, rx, ry, col) { g.fillStyle = col; for (var yy = -ry; yy <= ry; yy++) { var ww = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry + 0.3))) + 0.5); g.fillRect(cx - ww, cy + yy, ww * 2 + 1, 1); } }
    var d = { r: r, dith: dth, oval: ov };

    /* ---- coat collar & shoulders (mirrors the equipped coat layer; starter rags get plain linen) ---- */
    if (rags) {
      var linen = sh2('#c8b68c'), linen2 = sh2('#b3a078'), canvasR = sh2('#8a7554'), ropeR = sh2('#b08a52');
      r(2, 25, 28, 7, linen.b);
      r(2, 25, 25, 1, linen.m); r(2, 25, 9, 1, linen.h);
      r(28, 26, 2, 6, linen.d); dth(24, 26, 4, 5, linen.b, linen.d); r(2, 31, 28, 1, linen2.d);
      /* rough V collar with neck and linen ties */
      r(12, 25, 8, 2, linen.d); r(13, 25, 6, 1, skin.d); r(14, 26, 4, 2, skin.b); r(14, 26, 2, 1, skin.m);
      r(12, 26, 1, 5, canvasR.b); r(19, 26, 1, 5, canvasR.d); r(12, 26, 1, 2, canvasR.m);
      r(14, 27, 1, 1, ropeR.h); r(17, 27, 1, 1, ropeR.b);
      /* stitched canvas patch on the cool-side shoulder */
      r(21, 26, 5, 4, canvasR.b); r(21, 26, 4, 1, canvasR.m); r(21, 29, 5, 1, canvasR.d); r(24, 28, 1, 1, canvasR.d); r(25, 28, 1, 1, linen.h);
      /* small worn patch on the sunlit sleeve */
      r(5, 28, 3, 2, linen2.b); r(5, 28, 2, 1, linen2.m); r(7, 29, 1, 1, linen2.d);
      /* rope belt with knot and frayed tail */
      r(2, 30, 17, 2, ropeR.b); r(2, 30, 9, 1, ropeR.h); r(13, 31, 6, 1, ropeR.d);
      for (var rx = 4; rx < 19; rx += 3) r(rx, 30, 1, 1, ropeR.d);
      r(20, 30, 4, 2, ropeR.b); r(20, 30, 2, 1, ropeR.h); r(23, 31, 2, 1, ropeR.d); r(19, 28, 3, 2, ropeR.b); r(19, 28, 2, 1, ropeR.h); r(20, 29, 1, 1, ropeR.d);
      r(2, 25, 1, 6, INKC); r(29, 25, 1, 6, INKC);
    } else if (style === 'admiral') {
      r(2, 24, 28, 8, coat.b);
      r(2, 24, 26, 1, coat.m); r(2, 24, 8, 1, coat.h);
      r(28, 25, 2, 7, coat.d); dth(24, 26, 4, 5, coat.b, coat.d); r(2, 31, 28, 1, coat.d);
      /* waistcoat panel with brass buttons */
      var wc = op.colorway === 'ivory' ? trim : shirt;
      r(12, 25, 8, 6, wc.b); r(12, 25, 3, 1, wc.h); r(18, 26, 2, 5, wc.d); r(12, 31, 8, 1, wc.d);
      r(14, 27, 1, 1, brass.h); r(17, 27, 1, 1, brass.h); r(14, 29, 1, 1, brass.h); r(17, 29, 1, 1, brass.h);
      /* lapels with trim piping */
      r(10, 25, 2, 6, coatD.b); r(20, 25, 2, 6, coatD.b);
      r(10, 25, 1, 6, trim.b); r(11, 29, 1, 2, trim.d); r(21, 25, 1, 6, trim.d); r(20, 29, 1, 2, trim.d);
      r(8, 27, 1, 1, brass.h); r(8, 29, 1, 1, brass.h); r(23, 27, 1, 1, brass.h); r(23, 29, 1, 1, brass.h);
      /* high collar and cravat */
      r(9, 21, 14, 4, coatD.b); r(9, 21, 12, 1, coat.m); r(9, 24, 14, 1, trim.b); r(9, 24, 6, 1, trim.h);
      r(14, 23, 4, 2, shirt.h); r(15, 24, 2, 1, trim.b);
      /* gold-fringed epaulets */
      for (var ei = 0; ei < 2; ei++) {
        var ex = ei ? 23 : 1;
        r(ex, 23, 8, 1, INKC);
        r(ex, 24, 8, 2, gold.b); r(ex, 24, 5, 1, gold.h); r(ex + 5, 24, 2, 1, gold.m); r(ex, 25, 8, 1, gold.d);
        for (var fi = 0; fi < 4; fi++) {
          var fl = (fi % 2) ? 2 : 3;
          r(ex + 1 + fi * 2, 26, 1, fl, (fi % 2) ? gold.b : gold.d);
          r(ex + 1 + fi * 2, 26, 1, 1, gold.h);
        }
      }
    } else if (style === 'bilge') {
      /* ragged patched coat with rope sash */
      r(3, 25, 26, 7, coat.b);
      r(3, 25, 22, 1, coat.m); r(3, 25, 8, 1, coat.h);
      r(27, 26, 2, 6, coat.d); dth(24, 26, 3, 5, coat.b, coat.d); r(3, 31, 26, 1, coat.d);
      /* open front showing base linen shirt */
      r(13, 25, 1, 6, leather.b); r(18, 25, 1, 6, leather.d);
      r(14, 25, 1, 6, shirt.b); r(15, 25, 2, 6, shirt.b); r(15, 25, 1, 1, shirt.m); r(17, 25, 1, 6, shirt.d);
      r(4, 26, 4, 3, leather.b); r(4, 26, 3, 1, leather.m); r(4, 28, 4, 1, leather.d); r(4, 26, 1, 1, clothC.b); r(7, 28, 1, 1, clothC.b);
      r(21, 28, 4, 3, coat.m); r(21, 28, 3, 1, coat.h); r(21, 30, 4, 1, coat.d); r(21, 28, 1, 1, trim.b); r(24, 30, 1, 1, trim.b);
      /* diagonal rope sash, knot and tails */
      for (var ry = 25; ry <= 31; ry++) {
        var rt = (ry - 25) / 6, rx = 5 + Math.round(rt * 20);
        r(rx, ry, 2, 1, (ry & 1) ? '#b08a52' : '#7e6238'); r(rx + 2, ry, 1, 1, '#5a4528');
        if (ry % 2 === 0) r(rx, ry, 1, 1, '#d8b476');
      }
      r(23, 29, 4, 1, '#b08a52'); r(23, 30, 2, 2, '#8e6e3e'); r(26, 30, 1, 1, '#5a4528'); r(24, 31, 1, 1, '#b08a52');
      /* ragged collar */
      r(10, 23, 12, 2, leather.b); r(10, 23, 7, 1, leather.m); r(20, 24, 2, 1, leather.d); r(11, 24, 2, 1, leather.d); r(15, 23, 2, 1, clothC.b);
      r(2, 25, 1, 6, INKC); r(29, 25, 1, 6, INKC);
    } else {
      /* seadog: studded coat, raised collar, torn sash */
      r(2, 25, 28, 7, coat.b);
      r(2, 25, 24, 1, coat.m); r(2, 25, 8, 1, coat.h);
      r(28, 26, 2, 6, coat.d); dth(25, 26, 3, 5, coat.b, coat.d); r(2, 31, 28, 1, coat.d);
      r(13, 25, 1, 6, trim.b); r(18, 25, 1, 6, trim.d);
      r(14, 25, 4, 6, shirt.b); r(14, 25, 2, 1, shirt.m); r(16, 25, 2, 6, shirt.d); dth(14, 27, 3, 3, shirt.b, shirt.d);
      /* studs along lapels and hem */
      for (var sy = 27; sy <= 29; sy += 2) { r(13, sy, 1, 1, stud.h); r(18, sy, 1, 1, stud.h); }
      for (var hx = 4; hx <= 26; hx += 3) r(hx, 30, 1, 1, stud.b);
      /* torn sash diagonal */
      for (var ty = 25; ty <= 31; ty++) {
        var tt = (ty - 25) / 6, tx = 4 + Math.round(tt * 19);
        r(tx, ty, 4, 1, sash.b); r(tx, ty, 1, 1, sash.m); r(tx + 3, ty, 1, 1, sash.d);
        if (ty === 28) r(tx + 1, ty, 2, 1, coat.d);
      }
      r(22, 29, 2, 1, sash.m); r(23, 30, 2, 2, sash.b); r(24, 31, 1, 1, sash.d);
      r(24, 26, 1, 3, sash.b); r(24, 28, 1, 1, sash.d);
      /* raised collar with studs */
      r(9, 21, 14, 4, coatD.b); r(9, 21, 12, 1, coat.m); r(9, 24, 14, 1, coat.d);
      r(11, 22, 1, 1, stud.h); r(15, 22, 1, 1, stud.b); r(20, 22, 1, 1, stud.h);
      r(1, 25, 1, 6, INKC); r(30, 25, 1, 6, INKC);
    }

    /* ---- rounded shoulders, head, face and starter-base traits ---- */
    /* trim the top outer corners in two steps so the bust silhouette rounds off */
    g.clearRect(1, 25, 3, 1); g.clearRect(28, 25, 3, 1); g.clearRect(2, 26, 2, 1); g.clearRect(28, 26, 2, 1);
    head(d, skinK);
    /* neck shadow tucked under the chin so the head sits forward of the collar */
    r(12, 22, 8, 2, skinK[0]); r(13, 23, 6, 1, skinK[1]); r(13, 23, 2, 1, skinK[2]);
    /* hair volume: rounded side masses in 3 tones, temple taper and top crown */
    var hs = base.hairStyle || 'short';
    if (look && look.hideHair) { /* full hat / bicorne / helm / hood hides the procedural hair volume */ }
    else if (hs === 'balding') {
      dth(10, 7, 8, 2, skin.b, skin.m); r(12, 7, 4, 1, skin.h); r(8, 7, 2, 1, skin.m);
      r(7, 10, 3, 6, hair.b); r(7, 10, 2, 2, hair.m); r(7, 10, 1, 1, hair.h); r(8, 14, 2, 3, hair.d); r(9, 11, 1, 3, hair.d);
      r(22, 10, 3, 6, hair.b); r(22, 10, 1, 2, hair.m); r(23, 13, 2, 3, hair.d); r(24, 11, 1, 4, hair.d);
      r(10, 8, 1, 2, hair.b); r(21, 8, 1, 2, hair.d);
    } else if (hs === 'pony') {
      r(7, 8, 3, 8, hair.b); r(7, 8, 2, 3, hair.m); r(7, 8, 1, 1, hair.h); r(8, 13, 2, 4, hair.d); r(9, 9, 1, 4, hair.m);
      r(22, 8, 3, 7, hair.b); r(22, 9, 1, 4, hair.m); r(23, 12, 2, 4, hair.d); r(24, 9, 1, 3, hair.b);
      r(25, 12, 3, 4, hair.b); r(25, 12, 2, 2, hair.m); r(26, 14, 2, 3, hair.b); r(27, 16, 1, 3, hair.d); r(26, 19, 2, 2, hair.b); r(27, 21, 1, 1, hair.d);
      r(25, 12, 3, 1, '#b08a52'); r(26, 13, 1, 1, '#7e6238');
    } else if (hs === 'stubble') {
      r(7, 8, 3, 7, hair.b); r(7, 8, 2, 2, hair.m); r(8, 12, 2, 3, hair.d); r(9, 9, 1, 3, hair.d);
      r(22, 8, 3, 7, hair.b); r(22, 8, 1, 2, hair.m); r(23, 11, 2, 4, hair.d);
      r(10, 7, 12, 2, hair.b); dth(10, 7, 12, 2, hair.b, hair.d); r(11, 7, 4, 1, hair.m);
    } else {
      r(7, 8, 3, 7, hair.b); r(7, 8, 2, 3, hair.m); r(7, 8, 1, 2, hair.h); r(8, 12, 2, 3, hair.d); r(9, 10, 1, 3, hair.m);
      r(22, 8, 3, 7, hair.b); r(22, 9, 1, 3, hair.m); r(23, 11, 2, 4, hair.d);
      r(10, 7, 12, 2, hair.b); r(10, 7, 7, 1, hair.m); r(11, 7, 2, 1, hair.h); r(18, 8, 4, 1, hair.d); dth(17, 7, 4, 2, hair.b, hair.d);
      if (hs === 'messy') { r(7, 7, 3, 2, hair.b); r(7, 7, 2, 1, hair.m); r(22, 7, 3, 2, hair.b); r(23, 7, 1, 1, hair.h); r(10, 6, 2, 1, hair.b); r(15, 6, 2, 1, hair.m); r(20, 6, 2, 1, hair.b); }
    }
    /* brows, eyes, nose, mouth */
    r(11, 11, 4, 1, hair.d); r(18, 11, 4, 1, hair.d);
    r(12, 12, 3, 2, '#f4ecd8'); r(18, 12, 3, 2, '#f4ecd8');
    r(13, 12, 2, 2, '#2a1a12'); r(19, 12, 2, 2, '#2a1a12');
    r(13, 12, 1, 1, '#f6ecd0'); r(19, 12, 1, 1, '#f6ecd0');
    r(16, 14, 2, 3, skin.d); r(16, 14, 1, 2, skin.m); r(15, 16, 3, 1, skin.d);
    r(13, 18, 6, 1, '#5a2e22'); r(14, 19, 4, 1, skin.d);
    if (base.scar) { r(10, 14, 1, 3, '#8f4638'); r(11, 15, 1, 1, '#c97a5e'); }
    if (base.headband && rags) {
      var hbr = sh2(base.headband);
      r(8, 9, 16, 2, hbr.b); r(9, 9, 8, 1, hbr.m); r(20, 10, 4, 1, hbr.d);
      r(24, 10, 3, 2, hbr.b); r(24, 10, 2, 1, hbr.m); r(26, 12, 2, 4, hbr.b); r(27, 15, 1, 2, hbr.d); r(25, 12, 1, 2, hbr.m);
      r(26, 14, 2, 3, hbr.b); r(27, 16, 1, 2, hbr.d);
    }
    if (base.beard === 'full' || base.beard === 'grey') {
      var br = sh2(base.beardCol || base.hair);
      r(12, 17, 8, 1, br.b); r(12, 17, 3, 1, br.m); r(18, 17, 2, 1, br.d);
      r(10, 18, 12, 3, br.b); r(10, 18, 4, 1, br.m); dth(18, 19, 4, 2, br.b, br.d); r(11, 21, 10, 2, br.b); r(19, 21, 2, 2, br.d);
      if (base.beard === 'grey') { r(12, 23, 8, 2, br.b); r(19, 23, 1, 2, br.d); r(14, 25, 4, 1, br.b); r(15, 18, 2, 1, br.h); }
      else { r(12, 23, 2, 1, br.b); r(19, 23, 2, 1, br.b); }
      r(13, 18, 6, 1, '#4a2a20');
    } else if (base.beard === 'stubble') {
      dth(10, 18, 12, 3, skin.b, hair.d); r(13, 18, 6, 1, '#5a2e22');
    }
    if (pal.patch) {
      var pcol = (String(pal.patch).charAt(0) === '#') ? pal.patch : '#2b1c14';
      r(8, 11, 17, 1, '#1a120e'); r(17, 11, 5, 5, '#1a120e'); r(17, 11, 5, 4, pcol); r(17, 11, 2, 1, mixCol(pcol, '#fff0c8', 0.5)); r(20, 14, 1, 1, '#1a120e');
    }
    /* ---- equipped hat mirrored at bust scale (starter rags wear no hat) ---- */
    if (rags) {
      /* bare head: hair, headband, scar and beard stay fully visible */
    } else if (style === 'admiral') {
      /* plumed bicorne */
      r(9, 2, 14, 4, hatC.b); r(9, 2, 12, 1, hatC.m); r(9, 2, 5, 1, hatC.h); r(21, 4, 2, 2, hatC.d);
      r(5, 4, 22, 4, hatC.b); r(5, 4, 12, 1, hatC.m); r(5, 5, 22, 1, hatC.b); r(6, 7, 20, 1, hatC.d); r(8, 8, 16, 1, hatC.d);
      r(2, 2, 4, 4, hatC.b); r(2, 2, 3, 1, hatC.m); r(2, 2, 1, 1, hatC.h); r(5, 5, 1, 1, hatC.d);
      r(26, 2, 4, 4, hatC.b); r(26, 2, 1, 1, hatC.m); r(27, 4, 3, 2, hatC.d);
      r(3, 6, 26, 1, trim.b); r(3, 6, 8, 1, trim.h); r(24, 6, 5, 1, trim.d);
      /* cockade */
      r(14, 3, 4, 3, gold.b); r(14, 3, 3, 1, gold.h); r(16, 4, 2, 1, trim.b); r(17, 5, 1, 1, gold.d); r(15, 4, 1, 1, brass.h);
      /* sweeping plume on the right */
      r(21, 1, 4, 1, plume.h); r(24, 1, 2, 2, plume.m); r(26, 2, 3, 2, plume.b); r(28, 4, 3, 3, plume.b);
      r(22, 2, 3, 1, plume.m); r(25, 3, 2, 2, plume.b); r(27, 5, 2, 3, plume.d); r(29, 6, 2, 2, plume.d);
      r(20, 4, 3, 1, gold.b); r(20, 4, 2, 1, gold.h); r(21, 5, 1, 1, gold.d);
    } else if (style === 'seadog') {
      /* buckled leather tricorn */
      r(9, 2, 14, 4, hatC.b); r(9, 2, 12, 1, hatC.m); r(9, 2, 5, 1, hatC.h); r(21, 4, 2, 2, hatC.d);
      r(4, 4, 24, 3, hatC.b); r(4, 4, 13, 1, hatC.m); r(5, 5, 24, 1, hatC.b); r(6, 7, 20, 1, hatC.d); r(8, 8, 16, 1, hatC.d);
      r(1, 2, 5, 4, hatC.b); r(1, 2, 3, 1, hatC.m); r(1, 2, 1, 1, hatC.h); r(5, 5, 1, 2, hatC.d);
      r(26, 2, 5, 4, hatC.b); r(26, 2, 2, 1, hatC.m); r(27, 5, 4, 1, hatC.d);
      r(5, 5, 22, 1, trim.b); r(5, 5, 8, 1, trim.h); r(23, 5, 4, 1, trim.d);
      r(7, 4, 1, 1, stud.h); r(26, 4, 1, 1, stud.h); r(10, 5, 1, 1, stud.b); r(22, 5, 1, 1, stud.b);
      /* heavy centre buckle */
      r(12, 2, 8, 5, brass.b); r(12, 2, 5, 1, brass.h); r(12, 3, 1, 4, brass.m); r(19, 4, 1, 3, brass.d);
      r(14, 3, 4, 3, '#2a1a12'); r(14, 4, 4, 1, brass.b); r(16, 4, 1, 1, brass.h);
      r(25, 7, 1, 1, coatD.d);
    } else {
      /* ragged bandana tricorn */
      r(9, 2, 14, 4, hatC.b); r(9, 2, 12, 1, hatC.m); r(9, 2, 5, 1, hatC.h); r(21, 4, 2, 2, hatC.d);
      r(6, 4, 20, 3, hatC.b); r(6, 4, 11, 1, hatC.m); r(6, 5, 20, 1, hatC.b); r(7, 7, 18, 1, hatC.d); r(9, 8, 14, 1, hatC.d);
      r(3, 2, 4, 4, hatC.b); r(3, 2, 2, 1, hatC.m); r(3, 2, 1, 1, hatC.h); r(6, 5, 1, 1, hatC.d);
      r(25, 2, 4, 4, hatC.b); r(25, 2, 1, 1, hatC.m); r(26, 4, 3, 2, hatC.d);
      /* stitched patch on the crown */
      r(12, 3, 4, 3, leather.b); r(12, 3, 3, 1, leather.m); r(12, 5, 4, 1, leather.d); r(12, 3, 1, 1, clothC.b); r(15, 5, 1, 1, clothC.b);
      /* bandana band across the brow with knot and ragged tails */
      r(8, 8, 17, 2, clothC.b); r(8, 8, 8, 1, clothC.m); r(21, 9, 4, 1, clothC.d);
      r(25, 8, 3, 3, clothC.b); r(25, 8, 2, 1, clothC.m); r(26, 10, 2, 1, clothC.d);
      r(26, 11, 2, 5, clothC.b); r(27, 11, 1, 3, clothC.m); r(27, 15, 1, 2, clothC.d);
      r(24, 11, 2, 4, clothC.b); r(24, 11, 1, 2, clothC.d); r(25, 14, 1, 2, clothC.d);
    }
    outline(g, CAP_INK);
    return c;
  }
  var BUST_CACHE = {};
  function bustKey(pal, look) {
    return [pal.base || '', pal.outfit || '', pal.coatKey || pal.coat || '', pal.hatKey || pal.hat || '', pal.patch || '', pal.costume || '', look ? (look.outfit || 'none') : '', look ? look.baseId : ''].join('|');
  }
  function captainBust(opts) {
    opts = opts || {};
    var pal = {}, baseP = capPal();
    for (var k in baseP) pal[k] = baseP[k];
    if (opts.pal) for (var k2 in opts.pal) if (opts.pal[k2] !== undefined) pal[k2] = opts.pal[k2];
    if (opts.base !== undefined) pal.base = opts.base;
    if (opts.outfit !== undefined) pal.outfit = opts.outfit;
    if (opts.patch !== undefined) pal.patch = opts.patch;
    if (opts.costume !== undefined) pal.costume = opts.costume;
    if (window.Costume && Costume.resolveLook) {
      var lo = {};
      if (pal.base !== undefined) lo.base = pal.base;
      if (pal.outfit !== undefined && pal.outfit !== '') lo.outfit = pal.outfit;
      if (pal.patch !== undefined) lo.patch = pal.patch;
      if (opts.outfit === null) lo.outfit = null;
      var look = Costume.resolveLook(pal, lo);
      if (pal.base === undefined || pal.base === '') pal.base = look.baseId;
      if ((pal.outfit === undefined || pal.outfit === '') && look.outfit) pal.outfit = look.outfit;
      var key = bustKey(pal, look);
      if (BUST_CACHE[key]) return BUST_CACHE[key];
      var cc = null;
      /* reward / special costumes have no raster overlay sheet: use the in-repo baked bust artist */
      if (pal.costume && opts.legacy !== true) {
        cc = bakeCaptainLegacy(pal);
      } else if (Costume.composeBust && opts.legacy !== true) {
        cc = Costume.composeBust({ base: look.baseId, outfit: look.outfit, patch: look.patch || pal.patch });
      } else {
        cc = (pal.costume && pal.costume !== 'admiral') ? bakeCaptainLegacy(pal) : bakeCaptainModular(pal, look);
      }
      BUST_CACHE[key] = cc;
      return cc;
    }
    return bakeCaptainLegacy(pal);
  }
  function bakeCaptain(pal) {
    pal = pal || {};
    if (pal.costume) return bakeCaptainLegacy(pal);
    if (window.Costume && Costume.resolveLook) {
      var look = Costume.resolveLook(pal, { base: pal.base, outfit: pal.outfit, patch: pal.patch });
      if (Costume.composeBust) return Costume.composeBust({ base: look.baseId, outfit: look.outfit, patch: look.patch || pal.patch });
      return bakeCaptainModular(pal, look);
    }
    return bakeCaptainLegacy(pal);
  }
  function invalidateCaptain() {
    for (var k in BUST_CACHE) delete BUST_CACHE[k];
    CAP.key = ''; CAP.c = null;
  }
  function bakeCaptainLegacy(pal) {
    var OUT2 = CAP_INK;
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
    }, null, CAP_INK);
  }
  function ensureCaptain() {
    var k = capKey();
    if (CAP.key !== k || !CAP.c) { CAP.c = bakeCaptain(capPal()); CAP.key = k; }
    BUST.captain = CAP.c;
  }

  /* ------------------------------------------------------------ raster dialogue busts (assets/portraits/sliced)
     Seven core NPCs ship a painted GBA bust on the #0e1726 navy backing: Ramsey, Larinna, Merrick,
     Olivia, Humphrey, Flameheart, Vance. Loaded once; every talk panel, log and diorama reads them. */
  var RASTER_KEYS = ['ramsey', 'larinna', 'merrick', 'olivia', 'humphrey', 'flameheart', 'vance'];
  var RASTER_ALIAS = { syndicate: 'vance', trader: 'vance', merchant: 'vance', guild: 'humphrey', hoarder: 'humphrey', hunter: 'merrick', angler: 'merrick' };
  var RASTER_IMG = {};
  if (typeof Image !== 'undefined') RASTER_KEYS.forEach(function (k) {
    var im = new Image(); im._ok = false;
    im.onload = function () { im._ok = true; };
    im.onerror = function () { im._ok = false; };
    im.src = 'assets/portraits/sliced/' + k + '.png';
    RASTER_IMG[k] = im;
  });
  function rasterKey(key) {
    key = String(key || '').toLowerCase();
    if (RASTER_KEYS.indexOf(key) >= 0) return key;
    return RASTER_ALIAS[key] || null;
  }
  function rasterImg(key) {
    var k = rasterKey(key); if (!k) return null;
    var im = RASTER_IMG[k];
    return (im && im._ok && im.naturalWidth) ? im : null;
  }
  function rasterAliasKeys() { return RASTER_KEYS.concat(Object.keys(RASTER_ALIAS)); }
  /* v254: resolve RASTER_ALIAS keys (syndicate/trader/merchant -> vance, guild/hoarder -> humphrey, hunter/angler -> merrick) */
  function rasterKeyForDialog(d) {
    if (!d) return null;
    var direct = rasterKey(d.portrait || d.key || '');
    if (direct) return direct;
    var s = (String(d.name || '') + ' ' + String(d.portrait || '') + ' ' + String(d.key || '') + ' ' + String(d.id || '')).toLowerCase();
    var keys = rasterAliasKeys();
    for (var i = 0; i < keys.length; i++) if (s.indexOf(keys[i]) >= 0) return rasterKey(keys[i]);
    return null;
  }
  function rasterKeyForHotspot(h) {
    if (!h) return null;
    var direct = rasterKey(h.talk || h.id || '');
    if (direct) return direct;
    var s = (String(h.name || '') + ' ' + String(h.id || '') + ' ' + String(h.sub || '') + ' ' + String(h.talk || '')).toLowerCase();
    var keys = rasterAliasKeys();
    for (var i = 0; i < keys.length; i++) if (s.indexOf(keys[i]) >= 0) return rasterKey(keys[i]);
    return null;
  }
  /* Flat mahogany frame + brass corners around the painted bust; returns false until the PNG is decoded. */
  function drawRaster(ctx, key, x, y, w, h) {
    var im = rasterImg(key); if (!im) return false;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    R(ctx, x, y, w, h, '#0b1426');
    R(ctx, x + 1, y + 1, w - 2, h - 2, '#5a2a1a'); R(ctx, x + 1, y + 1, w - 2, 1, '#8a4a2a'); R(ctx, x + 1, y + h - 2, w - 2, 1, '#3a1a0e');
    R(ctx, x + 2, y + 2, w - 4, h - 4, '#0b1426');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, x + 3, y + 3, w - 6, h - 6);
    ctx.restore();
    R(ctx, x + 2, y + 2, 2, 2, '#f9c74f'); R(ctx, x + w - 4, y + 2, 2, 2, '#f9c74f');
    R(ctx, x + 2, y + h - 4, 2, 2, '#f9c74f'); R(ctx, x + w - 4, y + h - 4, 2, 2, '#f9c74f');
    return true;
  }

  /* frame + live details: navy outline, mahogany bevel, dithered bust backdrop */
  function drawBust(ctx, key, x, y, t, sc) {
    sc = sc || 1; var s = 40 * sc;
    var inf = INFO[key]; if (!inf) return;
    var rIm = rasterImg(key);
    if (rIm) {
      var rBob = key === 'flameheart' ? Math.round(Math.sin(t * 9) * 0.8 * sc) : 0;
      R(ctx, x, y, s, s, '#0b1426'); R(ctx, x + sc, y + sc, s - 2 * sc, s - 2 * sc, '#5a2a1a'); R(ctx, x + sc, y + sc, s - 2 * sc, sc, '#8a4a2a'); R(ctx, x + sc, y + s - 2 * sc, s - 2 * sc, sc, '#3a1a0e');
      R(ctx, x + 2 * sc, y + 2 * sc, s - 4 * sc, s - 4 * sc, '#0b1426');
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(rIm, x + 3 * sc, y + 3 * sc + rBob, s - 6 * sc, s - 6 * sc);
      ctx.restore();
      R(ctx, x + 2 * sc, y + 2 * sc, 2 * sc, 2 * sc, '#f9c74f'); R(ctx, x + s - 4 * sc, y + 2 * sc, 2 * sc, 2 * sc, '#f9c74f');
      R(ctx, x + 2 * sc, y + s - 4 * sc, 2 * sc, 2 * sc, '#f9c74f'); R(ctx, x + s - 4 * sc, y + s - 4 * sc, 2 * sc, 2 * sc, '#f9c74f');
      return;
    }
    R(ctx, x, y, s, s, '#0b1426'); R(ctx, x + sc, y + sc, s - 2 * sc, s - 2 * sc, '#5a2a1a'); R(ctx, x + sc, y + sc, s - 2 * sc, sc, '#8a4a2a'); R(ctx, x + sc, y + s - 2 * sc, s - 2 * sc, sc, '#3a1a0e');
    R(ctx, x + 2 * sc, y + 2 * sc, s - 4 * sc, s - 4 * sc, '#0b1426');
    var ix = x + 3 * sc, iy = y + 3 * sc, is = s - 6 * sc;
    R(ctx, ix, iy, is, is, inf.bg[0]);
    for (var j = 0; j < 17; j++) for (var i = 0; i < 17; i++) if ((i + j) & 1) R(ctx, ix + i * 2 * sc, iy + j * 2 * sc, 2 * sc, 2 * sc, inf.bg[1]);
    if (key === 'captain') ensureCaptain();
    var cv = BUST[key === 'flameheart' && Math.sin(t * 9) > 0.15 ? 'flameheart2' : key];
    var bob = key === 'flameheart' ? Math.round(Math.sin(t * 9) * 0.8) : 0;
    if (key === 'captain' && cv) {
      /* 48x48 raster bust: fit the whole portrait inside the frame at native aspect */
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cv, ix, iy + bob * sc, is, is);
      ctx.restore();
    } else {
      ctx.drawImage(cv, ix + 0.5 * sc * 2, iy + bob * sc, 32 * sc, 32 * sc);
    }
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
  /* v254: canonical keeper keys for first-visit tips (talkOutpost short names -> Arc.TIPS keys) */
  var TIP_KEY = { wright: 'shipwright', weapons: 'weaponsmith', clothier: 'tailor', trader: 'merchant', vance: 'merchant', olivia: 'souls', humphrey: 'hoarder', guild: 'hoarder' };
  function say(key, lines, menu, opt) {
    /* first visit to a keeper: one in-character line about what they sell, then the usual talk */
    if (window.Arc && Arc.tipLine) {
      var tip = Arc.tipLine(TIP_KEY[key] || key);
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
  /* Text size: phones default to BIG (2x font); the A+/A- button in the corner flips it and remembers the choice. */
  var TS_KEY = 'keg_lords.textsize';
  function bigText() {
    var v = null; try { v = localStorage.getItem(TS_KEY); } catch (e) { }
    if (v === 'big') return true;
    if (v === 'small') return false;
    return !!(window.Viewport && Viewport.mobile);
  }
  function flipText() { try { localStorage.setItem(TS_KEY, bigText() ? 'small' : 'big'); } catch (e) { } sfx('ui'); }
  TALK.draw = function (ctx, g, hot) {
    if (!Z) return;
    var inf = INFO[Z.key] || INFO.tavern, big = bigText();
    var full = Z.lines[Z.idx] || '', shown = full.slice(0, Math.floor(Z.chars));
    var done = Z.chars >= full.length, port = !!(window.Viewport && Viewport.portrait);
    var tx = big ? 90 : 66, y, ph;
    var hasRaster = !!(rasterImg(Z.key));
    if (hasRaster) tx = big ? 100 : 82;
    var cw = big ? 12 : 6, chars = Math.max(10, Math.floor((464 - tx) / cw));
    var nLines = Math.min(big ? 6 : 5, Art.wrap(full, chars).length);
    if (big) { ph = Math.max(104, 40 + nLines * 20 + 26); y = 310 - ph; } else { ph = 96; y = 214; }
    Art.panel(ctx, 10, y, 460, ph, 'parch');
    /* the seven painted busts get a taller frame; every other keeper keeps the pixel bust */
    var bw = big ? 70 : 58, bh = big ? 76 : 62;
    if (drawRaster(ctx, Z.key, 16, y + 4, bw, bh)) { /* painted */ }
    else drawBust(ctx, Z.key, 18, y + 10, Z.t, big ? 1.5 : 1);
    var subW = Art.textWidth(inf.sub || '', 1), nameX = tx;
    if (big) {
      Art.text(ctx, (window.Viewport && Viewport.clipText) ? window.Viewport.clipText(inf.name, Math.floor((410 - nameX) / 12)) : inf.name, nameX, y + 10, { color: 'ink', scale: 2, shadow: null });
    } else T(ctx, inf.name, nameX, y + 10, 'ink', 'left');
    /* A+/A- text size button (hit area at least 44x44 once expanded) */
    var bx = 424, by = y + 3, bww = 42, bhh = big ? 28 : 18;
    Art.panel(ctx, bx, by, bww, bhh, 'dark');
    Art.text(ctx, big ? 'A-' : 'A+', bx + bww / 2, by + (big ? 7 : 5), { color: 'gold', align: 'center', scale: big ? 2 : 1, shadow: null });
    hot.push({ x: bx - 2, y: by - 2, w: bww + 4, h: 44, fn: function () { flipText(); } });
    var subX = 418;
    if (big) { if (nameX + Math.min(inf.name.length, 18) * 12 + 10 + subW < subX) T(ctx, inf.sub, subX, y + 14, 'brown', 'right'); }
    else T(ctx, inf.sub, subX, y + 10, 'brown', 'right');
    R(ctx, tx, y + (big ? 32 : 21), 458 - tx, 1, '#5a2a1a');
    var lines = Art.wrap(shown, chars).slice(0, big ? 6 : 5);
    lines.forEach(function (ln, i) {
      if (big) Art.text(ctx, ln, tx, y + 40 + i * 20, { color: 'ink', scale: 2, shadow: null });
      else T(ctx, ln, tx, y + 28 + i * 11, 'ink', 'left');
    });
    var hintY = big ? y + ph - 22 : y + 80, hint = (done && !lastLine()) ? '[A]' : '[A] CLOSE';
    function drawHint(t) { if (big) Art.text(ctx, t, 458, hintY, { color: 'brown', align: 'right', scale: 2, shadow: null }); else T(ctx, t, 454, hintY, 'gold', 'right'); }
    if (done && !lastLine() && Math.sin(Z.t * 6) > 0) drawHint('[A]');
    if (done && lastLine()) {
      var it = items();
      if (it.length) {
        var rowH = big ? (port ? 44 : 32) : 17, mh = it.length * rowH + 8, my = y - mh - 4;
        var mx = big ? 10 : 226, mw = big ? 460 : 244;
        Art.panel(ctx, mx, my, mw, mh, 'wood');
        it.forEach(function (m, i) {
          var yy = my + 5 + i * rowH, on = i === Z.sel, rh = rowH - 2;
          Art.panel(ctx, mx + 6, yy, mw - 12, rh, on ? 'parch' : 'dark');
          var lab = (on ? '> ' : '') + m.label;
          if (big) Art.text(ctx, (window.Viewport && Viewport.clipText) ? window.Viewport.clipText(lab, Math.floor((mw - 28) / 12)) : lab, mx + 14, yy + Math.floor((rh - 14) / 2), { color: on ? 'ink' : (m.col || 'gold'), scale: 2, shadow: on ? null : 'dark' });
          else T(ctx, lab, 240, yy + 4, on ? 'ink' : (m.col || 'gold'), 'left', on ? null : 'dark');
          (function (mm, ii) { hot.push({ x: mx + 6, y: yy, w: mw - 12, h: rh, fn: function () { Z.sel = ii; choose(mm); } }); })(m, i);
        });
      } else if (Math.sin(Z.t * 6) > 0) drawHint('[A] CLOSE');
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
  function hasCookable() {
    try { return Extras.S().bag.some(function (e) { return e && (e.kind === 'food' || e.kind === 'fish'); }); } catch (e) { return false; }
  }
  /* Only offer work the captain can actually finish with current unlocks: no galley, trail
     or route-event chores before the first voyage/deck access, and no chest turn-ins without
     a chart or a chest in the hold. Basic shore and rail work carries new players. */
  function bountyEligible(p) {
    if (!p) return false;
    var S = Extras.S(), f = S.flags || {};
    var sloop = !!(window.Arc && Arc.sloopBought && Arc.sloopBought());
    if (p.id === 'fish' || p.id === 'forage' || p.id === 'hunt' || p.id === 'journal') return sloop;
    if (!sloop) return false;
    var voyaged = !!(f.voyage || f.deck || f.galley);
    try { if (window.Crew && Crew.voyage && Crew.voyage()) voyaged = true; } catch (e) { }
    if (p.id === 'chest') {
      var g = window.Game && Game.g, maps = g && g.maps ? g.maps.length : 0, hold = g && g.sloop && g.sloop.chests ? g.sloop.chests.length : 0;
      return maps > 0 || hold > 0 || ((S.daily.prog && S.daily.prog.chest) | 0) > 0;
    }
    if (p.id === 'cook') return voyaged || !!f.galley || hasCookable();
    if (p.id === 'clue') return voyaged || !!S.trail || (S.trailDone | 0) > 0;
    if (p.id === 'event') return voyaged || !!(S.ev && Object.keys(S.ev).length);
    return true;
  }
  function bounties() {
    Extras.dailyRoll();
    var S = Extras.S();
    var pool = POOL.filter(bountyEligible);
    if (pool.length < 3) pool = POOL.filter(function (p) { return p.id === 'forage' || p.id === 'hunt' || p.id === 'journal'; });
    var ids = S.daily.ids;
    var valid = Array.isArray(ids) && ids.length === 3 && ids.every(function (id) { return POOL.some(function (p) { return p.id === id; }); });
    if (!valid) {
      var h = hashStr(S.daily.day + ':' + (S.daily.seed | 0)), picked = [], guard = 0;
      while (picked.length < 3 && guard < 80) {
        h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
        var id = pool[h % pool.length].id;
        if (picked.indexOf(id) < 0) picked.push(id);
        guard++;
      }
      if (picked.length < 3) pool.forEach(function (p) { if (picked.length < 3 && picked.indexOf(p.id) < 0) picked.push(p.id); });
      S.daily.ids = picked; Extras.save();
    }
    var out = [];
    S.daily.ids.forEach(function (id, i) {
      var p = null;
      for (var q = 0; q < POOL.length; q++) if (POOL[q].id === id) { p = POOL[q]; break; }
      if (!p) return;
      var hn = hashStr(S.daily.day + ':' + (S.daily.seed | 0) + ':' + id);
      var n = p.n[0] + (hn % (p.n[1] - p.n[0] + 1));
      var got = Math.min(n, S.daily.prog[id] | 0);
      out.push({ i: i, id: id, p: p, n: n, got: got, done: got >= n, claimed: !!S.daily.claimed[i] });
    });
    return out;
  }
  function claim(b) {
    var S = Extras.S();
    S.daily.claimed[b.i] = 1; Crew.addPersonal(b.p.gold); Extras.guildXp(b.p.xp, 300);
    if (window.Cmd && Cmd.bump) Cmd.bump('bounty', 1);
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
        S.letters--;
        if (window.Cmd && Cmd.bump) Cmd.bump('letter', 1);
        var lo = Extras.need(lv + 1), cur = S.xp[gd.id] | 0;
        var add = Math.max(0, lo - cur);
        toast(Extras.guildName(gd.id) + ' LEVEL ' + (lv + 1) + ' (LETTER)', 'gold'); sfx('chest');
        Extras.guildXp(gd.id, add); Extras.save();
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
      S.daily.prog = {}; S.daily.claimed = {}; S.daily.bonus = 0; S.daily.ids = null; Extras.save(); sfx('map');
      lrep([free ? 'ONE FREE REROLL A DAY. HERE IS THE NEW SHEET.' : 'ONE HUNDRED GOLD WELL SPENT. NEW SHEET, SAME RULES.'], larinnaMenu);
    } });
    if (window.Arc && !Arc.sloopBought()) m.push({ label: 'BUY A SLOOP (2,000 G FROM THE POUCH)', col: 'gold', fn: function () {
      if (Arc.buySloop()) lrep(['SHE FLOATS AND SHE ANSWERS THE TILLER.', 'TAP [A] AT THE HELM TO RAISE SAIL.', 'SAIL EAST FOR K-11. THE CAMP IS STILL WARM.'], larinnaMenu);
      else lrep(['COME BACK WITH THE POUCH FULL, CAPTAIN.'], larinnaMenu);
    } });
    if (window.Story && Story.talesUnlocked && Story.talesUnlocked()) m.push({ label: 'TALL TALES OF THE GLORIOUS SEA DOG', col: 'teal', fn: function () { Story.openTales(); } });
    else if (window.Story && window.Arc && Arc.sloopBought && Arc.sloopBought()) m.push({ label: 'TALL TALES (FINISH CHAPTER 4 AT K-11)', col: 'grey', fn: function () { lrep(['FINISH THE MCFLY BUSINESS AT K-11 FIRST. THEN I WILL TELL YOU THE TALL TALES.'], larinnaMenu); } });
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
      { label: 'GUILD MILESTONES + REWARDS', fn: function () { reply(milestoneLines('anglers'), merrickMenu); } },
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
        Crew.addPersonal(-120); Extras.guildXp('souls', 220); reply(['THE INCENSE TURNS. THE ORDER OF SOULS REMEMBERS YOU. +220 XP.'], oliviaMenu);
      } },
      { label: 'GUILD MILESTONES + REWARDS', fn: function () { reply(milestoneLines('souls'), oliviaMenu); } },
      { label: 'LEAVE', fn: function () { return 'close'; } }
    ];
  }
  function humphreyMenu() {
    return [
      { label: 'PAY 150G TITHE', col: Crew.personal() >= 150 ? 'gold' : 'grey', fn: function () {
        if (Crew.personal() < 150) { sfx('error'); reply(['HA! NO GOLD, NO GUILD. TRY AGAIN WITH A FATTER PURSE.'], humphreyMenu); return; }
        Crew.addPersonal(-150); Crew.addHoard(40); Extras.guildXp('hoarders', 200); reply(['EXQUISITE. THE GUILD LEDGER SHINES. +200 XP AND 40G TO THE HOARD.'], humphreyMenu);
      } },
      { label: 'GUILD MILESTONES + REWARDS', fn: function () { reply(milestoneLines('hoarders'), humphreyMenu); } },
      { label: 'ASK ABOUT THE GOLD ON HIS FACE', fn: function () { reply(['A MERE BLEMISH! I SIMPLY... KEPT A LITTLE TOO CLOSE TO A CURSED PLATE.', 'IT WARMS WHEN GOLD IS NEAR. GOLD IS ALWAYS NEAR.'], humphreyMenu); } },
      { label: 'LEAVE', fn: function () { return 'close'; } }
    ];
  }
  /* ------------------------------------------------------------ Trade Syndicate keeper + cargo desk */
  function milestoneText(id, L) {
    try {
      return Extras.milestoneRewards(id, L).map(function (r) { var it = Cosmetics.find(r); return it ? it.name : r; }).join(', ');
    } catch (e) { return 'COAT, HAT, SAIL MOTIF'; }
  }
  function milestoneLines(id) {
    var lv = Extras.levelOf(id), next = Extras.nextMilestone ? Extras.nextMilestone(id) : 0;
    return [Extras.guildName(id) + ' STANDS AT LEVEL ' + lv + '. PAYOUT x' + Extras.guildPerk(id).toFixed(2) + '.',
      next ? 'NEXT MILESTONE: LEVEL ' + next + '. REWARDS: ' + milestoneText(id, next) + '.' : 'ALL MILESTONES EARNED AT LEVELS 10, 25 AND 50.',
      'LV 25 PAYS +5% GUILD PAYOUT. LV 50 PAYS +10% AND COUNTS TOWARD PIRATE LEGEND.'];
  }
  function syndicateStandingLines() {
    var lv = Extras.levelOf('merchant'), next = Extras.nextMilestone ? Extras.nextMilestone('merchant') : 0;
    var rank = (window.UI && UI.rankName) ? UI.rankName((Game.g && Game.g.rep) || 0) : 'SWAB';
    var lines = ['MERCHANT ALLIANCE STANDING: LEVEL ' + lv + '. GUILD PAYOUT x' + Extras.guildPerk('merchant').toFixed(2) + '.'];
    if (next) lines.push('NEXT SYNDICATE MILESTONE: LEVEL ' + next + '. REWARDS: ' + milestoneText('merchant', next) + '.');
    else lines.push('ALL SYNDICATE MILESTONES EARNED. THE LEVEL 50 LEDGER PAYS +10% ON ALLIANCE WORK.');
    lines.push('YOUR RANK IS ' + rank + '. THE SYNDICATE DESK RUNS CARGO CONTRACTS, NOT BOUNTY SHEETS.');
    return lines;
  }
  function syndicateCargoMenu() {
    var S = Extras.S(), c = S.contract, m = [];
    if (c) {
      var cd = Extras.cargoCond(), pay = Extras.cargoPay();
      m.push({ label: 'DELIVER: ' + Extras.cargoName(c.kind) + '  ' + Math.round(cd) + '%  +' + pay + ' G', col: cd > 40 ? 'green' : 'red', fn: function () {
        if (cd <= 0) { reply(['IT SPOILED ON THE WAY. NOBODY PAYS FOR A BURIED LEDGER.', 'DITCH IT AND TAKE A FRESH CONTRACT.'], syndicateCargoMenu); Extras.cargoDrop(); return; }
        var out = Extras.cargoDeliver();
        reply(['SIGNED, SEALED AND WEIGHED. ' + out.pay + ' GOLD, SPLIT ' + out.personal + ' TO YOU AND ' + out.hoard + ' TO THE HOARD.', 'THE TRADE SYNDICATE WILL REMEMBER THE NAME.'], syndicateMenu);
      } });
      m.push({ label: 'TEAR UP THE CARGO CONTRACT', col: 'red', fn: function () { Extras.cargoDrop(); reply(['CONTRACT TORN UP. THE LEDGER IS CLEAN AGAIN.'], syndicateMenu); } });
    } else {
      ['rum', 'plants', 'animals'].forEach(function (kind) {
        m.push({ label: 'TAKE: ' + Extras.cargoName(kind) + '  ' + Extras.cargoBase(kind) + ' G', fn: function () {
          Extras.cargoTake(kind);
          reply([Extras.cargoBrief(kind)], syndicateCargoMenu);
        } });
      });
    }
    m.push({ label: 'BACK TO THE SYNDICATE DESK', fn: function () { reply(['WHAT ELSE, CAPTAIN?'], syndicateMenu); } });
    return m;
  }
  function syndicateMenu() {
    var c = Extras.S().contract, m = [];
    m.push({ label: c ? ('CARGO DESK: DELIVER ' + Extras.cargoName(c.kind) + ' (' + Math.round(Extras.cargoCond()) + '%)') : 'CARGO DESK: TAKE A CONTRACT', col: 'gold', fn: function () {
      reply([c ? 'LET US WEIGH WHAT IS LEFT OF THAT LOAD.' : 'PICK A CARGO AND KEEP IT IN GOOD CONDITION.'], syndicateCargoMenu);
    } });
    m.push({ label: 'SYNDICATE STANDING + NEXT MILESTONE', fn: function () { reply(syndicateStandingLines(), syndicateMenu); } });
    m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
    return m;
  }
  function talkSyndicate() {
    var S = Extras.S(), lv = Extras.levelOf('merchant'), rank = (window.UI && UI.rankName) ? UI.rankName((Game.g && Game.g.rep) || 0) : 'SWAB';
    var lines = ['I KEEP THE TRADE SYNDICATE DESK. CARGO, WEIGHTS AND SEALS - NOT BOUNTY SHEETS.',
      'MERCHANT ALLIANCE STANDING: LEVEL ' + lv + '. YOUR RANK IS ' + rank + '.'];
    if (S.contract) lines[1] = 'YOUR HOLD CARRIES ' + Extras.cargoName(S.contract.kind) + ' AT ' + Math.round(Extras.cargoCond()) + ' PERCENT. DELIVER IT BEFORE IT SPOILS.';
    else lines.push('TAKE A SYNDICATE CARGO CONTRACT. KEEP IT FRESH AND DELIVER IT AT ANY ALLIANCE TENT.');
    var next = Extras.nextMilestone ? Extras.nextMilestone('merchant') : 0;
    lines.push(next ? 'NEXT MILESTONE: LEVEL ' + next + ' - ' + milestoneText('merchant', next) + '.' : 'ALL SYNDICATE MILESTONES EARNED.');
    say('vance', lines, syndicateMenu);
  }
  function talkGuild(id) {
    if (id === 'hoarders') say('humphrey', ['WELCOME TO THE GOLD HOARDERS. EVERYTHING GLITTERS HERE.', 'THE KEYS ON MY RING OPEN NOTHING NOW. I KEEP THEM FOR COMFORT.', 'MILESTONES AT LEVEL 10, 25 AND 50 HANG COATS, HATS AND SAIL MOTIFS ON THE WALL.'], humphreyMenu);
    else if (id === 'souls') say('olivia', ['THE ORDER OF SOULS KEEPS THE LOG OF THE LOST.', 'SIT. THE SMOKE WILL TELL US WHAT THE SEA WILL DO.', 'EARN OUR MILESTONES AND THE ORDER DRESSES YOUR SHIP IN GHOST CLOTH.'], oliviaMenu);
    else if (id === 'anglers') talkMerrick();
    else if (id === 'merchant') talkSyndicate();
    else talkOutpost('tavern');
  }

  /* ------------------------------------------------------------ outpost keepers: portrait TALK with varied lines and real menu actions */
  var outpostTalkN = 0;
  function outpostRegion(it) {
    if (it && it.region) return it.region;
    try { var isl = it && it.island && window.World && World.islandById ? World.islandById(it.island) : null; if (isl && isl.region) return isl.region; } catch (e) { }
    return 'shore';
  }
  function outpostLines(kind, it) {
    var g = (window.Game && Game.g) || {}, S = Extras.S(), turn = outpostTalkN++;
    var rank = (window.UI && UI.rankName) ? UI.rankName(g.rep || 0) : 'SWAB';
    var reg = outpostRegion(it), L;
    if (kind === 'hoarder') {
      var open = ['GOLD, GOLD, GLORIOUS GOLD! I CAN SMELL A FULL PURSE FROM THE PIER.', 'CHESTS IN, COIN OUT. THAT IS THE WHOLE LEDGER.', 'EVERY ISLAND HAS A SECRET AND MOST OF THEM SHINE.'];
      L = [open[turn % open.length], 'BRING ME CHESTS FROM THE ISLES AND I MAKE YOU RICH.'];
      L.push((g.gold | 0) >= 3500 ? 'THAT PURSE SINGS, ' + rank + '. THE GOOD SHELF IS OPEN TO YOU.' : 'YOU ARE A ' + rank + ' WITH ' + (g.gold | 0) + ' GOLD. BOTH CAN GROW.');
      if ((g.hullWear | 0) > 0) L.push('AND YOUR HULL IS SCARRED. THE WRIGHT FIXES THAT FOR 120.');
    } else if (kind === 'wright') {
      var wOpen = ['THE SEA BITES HARD OUT HERE. BUY A STRONGER HULL.', 'MY SAILS CATCH THE WIND LIKE A GULL. MY HAMMER CATCHES EVERYTHING ELSE.', 'A SLOOP IS A GOOD START. A BRIGANTINE OR GALLEON WINS ARGUMENTS.'];
      L = [wOpen[turn % wOpen.length], 'RANK OPENS THE BIGGER HULL CLASSES: BRIGANTINE AT BOSUN, GALLEON AT MASTER MARINER.'];
      L.push((g.hullWear | 0) > 0 ? 'YOUR PLANKING IS CHEWED (-' + g.hullWear + ' HULL). REPAIR IT BEFORE THE SEA FINDS THE HOLE.' : 'THE HULL IS SOUND. GO AND RUIN IT.');
    } else if (kind === 'hunter') {
      var hOpen = ['FRESH FISH AND OLD RUM, THAT IS WHAT WE SELL.', 'THE TIDE BRINGS FISH, AND FISH BRING GOLD.', 'A GOOD LINE AND A PATIENT HAND BEAT A BIGGER BOAT.'];
      L = [hOpen[turn % hOpen.length], 'SAILORS DROP NOTES IN BOTTLES ALL OVER THE SEA.'];
      L.push(S.contract ? 'AND THAT CARGO IN YOUR HOLD WILL NOT KEEP. PUT ASHORE AND SEE TO IT.' : 'TAKE A NOTE IN A BOTTLE. IT COSTS YOU NOTHING BUT A DIG.');
    } else     if (kind === 'seadog') {
      var sOpen = ['THE OLD HALL STANDS AGAIN. GROG ON THE BAR AND A SHANTY ON THE STAGE.', 'THE GLORIOUS SEA DOG POURS FOR ANY CAPTAIN WHO HELPS REBUILD HER.', 'MIND THE WET PLANK. THE CREW KEEPS THE HEARTH WARM AND THE LEDGER TRUE.'];
      L = [sOpen[turn % sOpen.length], 'EVERY LEGEND IN THE ISLES HAS HAD A MUG AT THIS BAR.'];
      L.push('THE CREW HOARD RAISES THIS STRONGHOLD. THE WAR TABLE MAPS YOUR NEXT VOYAGE. YOU SAIL AS A ' + rank + '.');
    } else if (kind === 'outfitter') {
      var oOpen = ['SHOVELS, SPYGLASSES AND LANTERNS. THE RIGHT TOOL SAVES A CREW.', 'A GOOD OUTFIT TELLS THE SEA YOU MEAN BUSINESS.', 'STEEL AND CANVAS. BRASS AND GLASS. I STOCK WHAT A VOYAGE NEEDS.'];
      L = [oOpen[turn % oOpen.length], 'EVERYTHING ON MY TAB IS BOUGHT WITH PERSONAL GOLD, CAPTAIN.'];
      L.push('YOU ARE A ' + rank + '. SOME OF THE FINER TOOLS WAIT FOR HIGHER RANK.');
    } else if (kind === 'weapons') {
      var wpOpen = ['A CUTLASS IS ONLY AS HONEST AS THE HAND THAT SWINGS IT.', 'STEEL FIRST. FINERY LATER. BUT I KEEP FINERY TOO.', 'KEEP YOUR BLADE DRY AND YOUR GRIP DRYER.'];
      L = [wpOpen[turn % wpOpen.length], 'CUTLASSES AND FINISHES FOR EVERY OUTFIT ON THE SHELF.'];
      L.push('YOUR RANK OPENS THE GILDED AND VAULT-MADE EDGES, ' + rank + '.');
    } else if (kind === 'trader') {
      var trOpen = ['FRESH STOCK FROM THE OUTPOST MARKET. BROWSER OR BUYER?', 'EVERY STORE HAS A KEEPER, AND EVERY KEEPER HAS A STORY.', 'SPOILS OF PLENTY, FROSTBOUND GOODS, NORTH STAR WARES - ALL UNDER ONE MARK.'];
      L = [trOpen[turn % trOpen.length], 'TAKE A LOOK AT THE SHOP. THE PRICES ARE HONEST AND THE TAX IS ONLY MY SMILE.'];
      L.push('GOOD DAY TO TRADE, ' + rank + '.');
    } else if (kind === 'clothier') {
      var clOpen = ['COATS, HATS AND EYE PATCHES. A CAPTAIN SHOULD CUT A FIGURE.', 'THE LOOM NEVER SLEEPS AND NEITHER DOES THE LEDGER.', 'WEAR YOUR COMMENDATIONS WHERE THE CREW CAN SEE THEM.'];
      L = [clOpen[turn % clOpen.length], 'EVERYTHING ON MY RACKS IS BOUGHT WITH PERSONAL GOLD, CAPTAIN.'];
      L.push('YOU ARE A ' + rank + '. THE FINER CLOTH WAITS FOR HIGHER RANK.');
    } else if (kind === 'emporium') {
      var emOpen = ['PETS, OUTFITS AND CURIOS FROM EVERY KNOWN SHORE.', 'A GOOD COMPANION MAKES A LONG VOYAGE SHORT.', 'PET, OUTFIT OR RARE FIND - THE EMPORIUM KEEPS IT ALL.'];
      L = [emOpen[turn % emOpen.length], 'BROWSE THE SHELVES. THE PRICES ARE HONEST AND THE TAX IS ONLY MY SMILE.'];
      L.push('GOOD DAY TO TRADE, ' + rank + '.');
    } else if (kind === 'guild') {
      var gOpen = ['THE GUILD LEDGER IS OPEN TO EVERY CAPTAIN WHO SAILS UNDER A FLAG.', 'FOUR GUILDS, ONE FORTUNE. THE STANDING BOARD KEEPS THE SCORE.', 'A NAME EARNED IN A GUILD OUTLASTS ANY SINGLE HAUL.'];
      L = [gOpen[turn % gOpen.length], 'MILESTONES AT LEVEL 10, 25 AND 50 DRESS YOUR CREW AND YOUR SAILS.'];
      L.push('YOUR OWN RANK IS ' + rank + '. THE LEDGER SHOWS WHERE EVERY GUILD STANDS.');
    } else {
      var tOpen = ['ALE FIRST, QUESTIONS SECOND. WHAT WILL IT BE, CAPTAIN?', 'THE FIRE IS HOT AND THE RUM IS NOT WATERED. MUCH.', 'SIT A WHILE. THE SEA CAN WAIT FOR ONE MORE STORY.', 'FRESH FROM THE DOCK? YOU HAVE THE LOOK OF SOMEONE WHO NEEDS A RUMOR.'];
      L = [tOpen[turn % tOpen.length]];
      L.push(reg === 'roar' ? 'MORROW\'S PEAK IS THE LAST WARM FIRE IN THE ROAR. ASH FALLS LIKE SNOW AND THE LAVA NEVER SLEEPS.'
        : reg === 'wilds' ? 'THE WILDS ARE GREEN AND FULL OF TEETH. KRAKEN\'S FALL IS A GOOD PLACE TO LOSE A SHIP.'
          : reg === 'shore' ? 'THE SHORES OF PLENTY ARE KIND TO NEW CREWS. SANCTUARY OUTPOST HAS THE BEST GROG IN THE NORTH.'
            : reg === 'frost' ? 'FROST OUT HERE BITES THROUGH WOOL. KEEP ONE HAND ON A WARM MUG AND ONE ON THE WHEEL.'
              : 'THE DROWNED RAT POURS THE BEST GROG IN THE ISLES. THEY SAY DEVIL\'S RIDGE GLOWS AT NIGHT.');
      L.push((g.maps && g.maps.length) ? 'YOU CARRY ' + g.maps.length + ' MAP' + (g.maps.length > 1 ? 'S' : '') + '. DIG BEFORE THE RUM RUNS OUT.' : 'NO MAPS IN YOUR LOOT HOLD. ASK ME FOR A RUMOR AND I WILL POINT YOU AT ONE.');
    }
    return L;
  }
  function askRumor(kind, it) {
    var rm = null;
    try { if (window.Game && Game.requestLead) rm = Game.requestLead('A TAVERN RUMOR'); else if (window.Game && Game.giveMap) { Game.giveMap(); rm = true; } } catch (e) { }
    if (rm && rm.islandName) reply(['A FRESH TAVERN RUMOR FOR YOUR SATCHEL.', '"X" MARKS ' + rm.islandName + ' AT ' + rm.label + '.', 'SAIL THERE AND DIG BEFORE SOMEONE ELSE DOES.'], outpostMenu(kind, it));
    else if (rm) reply(['A FRESH TAVERN RUMOR, DRAWN AND SEALED.', 'CHECK THE SHIP\'S CHART AND SAIL FOR THE X.'], outpostMenu(kind, it));
    else reply(['NO FRESH CHARTS LEFT ON MY SHELF. DIG UP THE ONES YOU CARRY.'], outpostMenu(kind, it));
  }
  function outpostMenu(kind, it) {
    var g = (window.Game && Game.g) || {};
    var m = [];
    function back() { return outpostMenu(kind, it); }
    if (kind === 'hoarder') {
      m.push({ label: 'BUY A SEALED CHART  (150 G)', col: Crew.personal() >= 150 ? 'gold' : 'grey', fn: function () {
        if (!Crew.spendPersonal(150)) { reply(['NOT ENOUGH GOLD FOR A SEALED CHART. COME BACK WITH 150.'], back); sfx('error'); return; }
        askRumor(kind, it);
      } });
      m.push({ label: 'GOLD HOARDERS STANDING + NEXT MILESTONE', fn: function () {
        var lv = Extras.levelOf('hoarders'), next = Extras.nextMilestone ? Extras.nextMilestone('hoarders') : 0;
        reply(['GOLD HOARDERS STANDING: LEVEL ' + lv + '. PAYOUT x' + Extras.guildPerk('hoarders').toFixed(2) + '.',
          next ? 'NEXT MILESTONE: LEVEL ' + next + ' - ' + milestoneText('hoarders', next) + '.' : 'ALL MILESTONES EARNED.'], back);
      } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    if (kind === 'wright') {
      m.push({ label: 'OPEN THE SHIPWRIGHT SHOP', fn: function () { if (window.Town && Town.open) { Extras.close(); Town.open('ship'); } } });
      m.push({ label: 'PATCH MY HULL  (120 G)', col: Crew.personal() >= 120 ? 'gold' : 'grey', fn: function () {
        if (!(g.hullWear > 0)) { reply(['YOUR HULL IS ALREADY SOUND. SAVE YOUR COIN.'], back); return; }
        if (!Crew.spendPersonal(120)) { reply(['ONE HUNDRED AND TWENTY GOLD FOR THE PATCH. YOU ARE SHORT.'], back); sfx('error'); return; }
        g.hullWear = 0; if (window.Game && Game.save) Game.save();
        reply(['HOLD HER STEADY. NEW PLANKS, NEW PITCH, SOUND AS A BELL.'], back);
      } });
      m.push({ label: 'WHAT DO THE HULL CLASSES NEED?', fn: function () {
        var rk = (window.UI && UI.rankFor) ? UI.rankFor(g.rep || 0) : { rank: { name: 'SWAB' }, next: { name: 'DECKHAND', xp: 120 } };
        reply(['BRIGANTINE REFIT NEEDS BOSUN. GALLEON REFIT NEEDS MASTER MARINER.', 'YOU ARE A ' + rk.rank.name + (rk.next ? ' - NEXT RANK: ' + rk.next.name + ' AT ' + rk.next.xp + ' REP.' : ' - TOP OF THE LADDER.'), 'SHIP CLASSES CHANGE SPEED, TURNING AND BATTLE HULL, NOT JUST THE PAINT.'], back);
      } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    if (kind === 'hunter') {
      m.push({ label: 'SELL ALL FISH', col: 'gold', fn: function () {
        var bag = Extras.S().bag.filter(function (e) { return e.kind === 'fish'; });
        if (!bag.length) { reply(['YOUR NETS ARE EMPTY. COME BACK WITH SCALES.'], back); return; }
        Fishing.sellEntries(bag); reply(['HARR! GOOD HAUL. THE SEA OWES ME NOTHING AND YOU OWE ME LESS.'], back);
      } });
      m.push({ label: 'ASK FOR A FISHING TIP', fn: function () { reply(outpostLines('hunter', it), back); } });
      m.push({ label: "ANGLERS' GUILD MILESTONES + REWARDS", fn: function () { reply(milestoneLines('anglers'), back); } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    if (kind === 'trader') {
      [['WEAPONSMITH - BLADES AND FINISHES', 'weapons'], ['EQUIPMENT OUTFITTER - TOOLS AND MUSIC', 'outfit'], ['GENERAL CLOTHING - COATS, HATS AND GEAR', 'cloth'], ['THE EMPORIUM - PETS AND OUTFITS', 'emporium']].forEach(function (row) {
        m.push({ label: row[0], col: 'gold', fn: function () { if (window.Town && Town.open) { Extras.close(); Town.open(row[1]); sfx('ui'); } } });
      });
      m.push({ label: 'WHAT DO YOU SELL?', fn: function () { reply(outpostLines(kind, it), back); } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    if (kind === 'outfitter' || kind === 'weapons' || kind === 'clothier' || kind === 'emporium') {
      function openShop() {
        var gg = window.Game && Game.g; if (!gg) return;
        var store = null;
        if (window.Town && Town.storeFor) store = Town.storeFor((it && (it.store || it.type || it.id)) || kind) || Town.storeFor(kind);
        if (store && window.Town && Town.open) { Extras.close(); Town.open(store); sfx('ui'); return; }
        var cat = (it && typeof it.cat === 'number') ? (it.cat | 0) : (kind === 'weapons' ? 0 : (kind === 'outfitter' || kind === 'trader') ? 2 : 0);
        Extras.close();
        gg.shopCat = cat; gg.shopSel = 0; gg.shopScroll = 0; gg.state = 'shop'; sfx('ui');
      }
      m.push({ label: 'OPEN THE SHOP', col: 'gold', fn: openShop });
      m.push({ label: 'WHAT DO YOU SELL?', fn: function () { reply(outpostLines(kind, it), back); } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    if (kind === 'guild') {
      m.push({ label: 'OPEN THE GUILD LEDGER', col: 'gold', fn: function () {
        Extras.close(); if (window.Extras && Extras.openHub) Extras.openHub(3);
      } });
      m.push({ label: 'GUILD MILESTONES + REWARDS', fn: function () {
        var lines = [];
        Extras.GUILDS.forEach(function (gd) {
          var lv = Extras.levelOf(gd.id), next = Extras.nextMilestone ? Extras.nextMilestone(gd.id) : 0;
          lines.push(gd.name + ' LV ' + lv + (next ? ' - NEXT LV ' + next + ': ' + milestoneText(gd.id, next) + '.' : ' - ALL MILESTONES EARNED.'));
        });
        reply(lines, back);
      } });
      m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
      return m;
    }
    /* tavern and Sea Dog keeper share the rumor desk but keep their own voice */
    m.push({ label: 'ASK FOR A TAVERN RUMOR', col: 'gold', fn: function () { askRumor(kind, it); } });
    m.push({ label: 'HEAR THE LOCAL GOSSIP', fn: function () { reply(outpostLines(kind, it), back); } });
    m.push({ label: 'LEAVE', fn: function () { return 'close'; } });
    return m;
  }
  function talkOutpost(kind, it) {
    kind = String(kind || '').toLowerCase();
    if (kind === 'souls' || kind === 'skull' || kind === 'guild:souls') { talkGuild('souls'); return; }
    if (kind === 'merchant' || kind === 'trade' || kind === 'trading' || kind === 'vance' || kind === 'syndicate' || kind === 'guild:merchant') { talkGuild('merchant'); return; }
    if (kind === 'hoarders' || kind === 'treasure' || kind === 'guild:hoarders') { talkGuild('hoarders'); return; }
    if (kind === 'hunter' || kind === 'angler' || kind === 'anglers' || kind === 'merrick') { talkMerrick(); return; }
    if (kind === 'shipwright' || kind === 'shop' || kind === 'wright' || kind === 'tailor') kind = kind === 'tailor' ? 'clothier' : 'wright';
    if (kind === 'weaponsmith') kind = 'weapons';
    if (kind === 'clothing' || kind === 'clothier') kind = 'clothier';
    if (['tavern', 'seadog', 'hoarder', 'wright', 'hunter', 'outfitter', 'weapons', 'trader', 'clothier', 'emporium', 'guild'].indexOf(kind) < 0) kind = 'tavern';
    say(kind, outpostLines(kind, it), outpostMenu(kind, it));
  }
  /* Diorama pins: taverns, trade tents, guild tents, shops and shipwrights route into the same portrait TALK. */
  function talkDiorama(h, ctx) {
    if (!h) return false;
    var id = String(h.id || '').toLowerCase(), act = String(h.action || '').toLowerCase(), talk = String(h.talk || '').toLowerCase();
    var nm = String(h.name || '').toLowerCase();
    var info = { region: (ctx && ctx.region) || null, island: ctx && ctx.islandId, id: h.id, name: h.name, cat: h.cat, type: h.type, store: h.store };
    if (id === 'eastpier') return false;                     /* non-NPC pier */
    /* the seven painted NPCs answer to their own name wherever they stand */
    if (/ramsey/.test(nm)) { talkRamsey(); return true; }
    if (/larinna/.test(nm)) { talkLarinna(); return true; }
    if (/merrick/.test(nm)) { talkMerrick(); return true; }
    if (/madame olivia|\bolivia\b/.test(nm)) { talkGuild('souls'); return true; }
    if (/humphrey/.test(nm)) { talkGuild('hoarders'); return true; }
    if (/flameheart/.test(nm)) { talkFlame(); return true; }
    if (/vance/.test(nm)) { talkVance(); return true; }
    if (talk === 'merchant' || id === 'trade' || id === 'trading') { talkGuild('merchant'); return true; }
    if (id === 'guild' || (act === 'guild' && /guild/.test(nm))) {
      if (/hoarder|treasure/.test(nm)) { talkGuild('hoarders'); return true; }
      if (/skull|soul/.test(nm)) { talkGuild('souls'); return true; }
      if (/trade|merchant|alliance/.test(nm)) { talkGuild('merchant'); return true; }
      if (/angler|hunter|fish/.test(nm)) { talkMerrick(); return true; }
      if (/reaper/.test(nm)) { talkGuild('souls'); return true; }
      talkGuild('hoarders'); return true;
    }
    if (talk === 'souls' || id === 'skull' || /skull|soul/.test(id)) { talkGuild('souls'); return true; }
    if (talk === 'hoarder' || id === 'treasure' || /treasure|hoard/.test(id)) { talkGuild('hoarders'); return true; }
    if (talk === 'hunter' || /hunter|angler/.test(id)) { talkMerrick(); return true; }
    if (act === 'tavern' || talk === 'tavern' || /tavern/.test(id)) {
      var seaDog = (ctx && (ctx.islandId === 'seadog' || /sea-dog|seadog/.test(ctx.slug || ''))) || /seadog|sea dog/.test(id) || /glorious sea dog/.test(nm);
      talkOutpost(seaDog ? 'seadog' : 'tavern', info); return true;
    }
    if (act === 'shop') {
      if (talk === 'shipwright' || /shipwright|wright/.test(id + ' ' + nm)) { talkOutpost('wright', info); return true; }
      if (id === 'outfitter' || /outfitter/.test(nm)) { talkOutpost('outfitter', info); return true; }
      if (id === 'weapons' || /weapon/.test(id + ' ' + nm)) { talkOutpost('weapons', info); return true; }
      if (id === 'tailor' || /clothier|tailor|clothing/.test(id + ' ' + nm)) { talkOutpost('clothier', info); return true; }
      if (id === 'emporium' || /emporium|pet shop/.test(id + ' ' + nm)) { talkOutpost('emporium', info); return true; }
      if (id === 'trader' || /trader|market/.test(id + ' ' + nm)) { talkOutpost('trader', info); return true; }
      if (h.store && window.Town && Town.open) { Extras.close(); Town.open(h.store); return true; }
    }
    return false;
  }

  /* Legacy entrance: Senior Factor Vance now runs the dedicated Trade Syndicate desk. */
  function vanceMenu() { return syndicateMenu(); }
  function talkVance() { talkSyndicate(); }
  function talkRamsey() {
    var S = Extras.S(), n = Extras.maxedGuilds();
    say('ramsey', ['YE CAME DOWN THE STAIRS. GOOD. MOST ONLY HEAR THE RUMOURS.', 'GLORY OUTLASTS GOLD, CAPTAIN. GOLD SINKS WITH THE SHIP. A NAME SAILS ON.',
      'YE HAVE MADE ' + n + ' OF THE GUILDS YOURS. ' + (S.legend.runs ? 'AND ' + S.legend.runs + ' LEGEND VOYAGES. THE GROTTO KNOWS YE.' : 'NOW GO EARN THE GROTTO.')],
    [{ label: 'THANK YOU, CAPTAIN', fn: function () { return 'close'; } }]);
  }
  function talkFlame(lines) {
    say('flameheart', lines || ['HAHAHA! LITTLE SLOOP, LITTLE SAILORS! I WILL WARM MY HANDS ON YOUR TIMBERS!', 'COME AND SEE WHAT BURNS BRIGHTEST, MORTAL!'], [{ label: 'WE ARE COMING', fn: function () { return 'close'; } }]);
  }

  /* ------------------------------------------------------------ world actors: Larinna by the tavern, Merrick at Seaposts.
     Overworld figures are baked once per NPC into a 32x40 sprite with a 1px dark outline,
     a dithered contact shadow and 3-frame idle sway. */
  var ACT = null, FIGC = {};
  function figShade(hex) {
    function mix(a, b, t) {
      var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
      var r = Math.round(((A >> 16 & 255) + ((B >> 16 & 255) - (A >> 16 & 255)) * t));
      var g = Math.round(((A >> 8 & 255) + ((B >> 8 & 255) - (A >> 8 & 255)) * t));
      var bl = Math.round(((A & 255) + ((B & 255) - (A & 255)) * t));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    }
    return { d: mix(hex, '#0a1024', 0.52), b: hex, m: mix(hex, '#fff6d8', 0.22), h: mix(hex, '#ffffff', 0.5) };
  }
  function figOutline(g) {
    var im = g.getImageData(0, 0, 32, 40), d = im.data, out = [];
    function a(x, y) { return x < 0 || y < 0 || x > 31 || y > 39 ? 0 : d[(y * 32 + x) * 4 + 3]; }
    for (var y = 0; y < 40; y++) for (var x = 0; x < 32; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push(x, y);
    g.fillStyle = '#140d0a'; for (var i = 0; i < out.length; i += 2) g.fillRect(out[i], out[i + 1], 1, 1);
  }
  function figCanvas(key, sp, f) {
    var c = document.createElement('canvas'); c.width = 32; c.height = 40;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    function R(x, y, w, h, col) { if (w <= 0 || h <= 0) return; g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
    var coat = figShade(sp.coat), coat2 = figShade(sp.coat2), trim = figShade(sp.trim || '#c9a227');
    var skin = figShade(sp.skin), skin2 = figShade(sp.skin2 || sp.skin), boot = figShade('#2b2118');
    var sway = [0, -1, 0][f], hx = 16 + sway;
    /* merrick's rod sits behind the shoulder */
    if (key === 'merrick') {
      R(28, 1, 1, 25, '#4a2f1b'); R(28, 1, 1, 7, '#8a5a30'); R(26, 1, 5, 1, '#8a5a30'); R(24, 2, 3, 1, '#6e4a2c');
      R(31, 2, 1, 8, '#caf0f8'); R(29, 10 + (f === 1 ? 1 : 0), 3, 3, '#c24a4a'); R(29, 9 + (f === 1 ? 1 : 0), 3, 1, '#f4ecd8');
    }
    /* legs: pegs for Merrick, sea boots for the rest */
    if (sp.pegs) {
      R(12, 27, 4, 10, '#2b1a0f'); R(13, 27, 2, 10, '#4a2f1b'); R(13, 27, 1, 10, '#8a5a30'); R(12, 32, 4, 1, '#9aa3ab'); R(12, 35, 4, 1, '#9aa3ab'); R(11, 36, 5, 2, '#1b110c');
      R(17, 28, 4, 7, '#1b110c'); R(18, 28, 3, 6, coat2.b); R(19, 28, 1, 6, coat2.m); R(16, 34, 6, 3, '#241812'); R(17, 34, 5, 2, boot.b);
    } else {
      R(12, 28, 4, 8, '#1b110c'); R(13, 28, 3, 7, coat2.b); R(17, 28, 4, 8, '#1b110c'); R(18, 28, 3, 7, coat2.b);
      R(11, 34, 6, 3, '#241812'); R(12, 34, 5, 2, boot.b); R(17, 34, 6, 3, '#241812'); R(18, 34, 5, 2, boot.b);
      R(12, 34, 2, 1, boot.m); R(18, 34, 2, 1, boot.m);
    }
    /* torso, coat tails, belt and braid */
    R(8, 17, 16, 12, '#140d0a'); R(9, 18, 14, 10, coat2.b); R(10, 18, 12, 9, coat.b);
    R(9, 18, 3, 9, coat.m); R(20, 18, 3, 9, coat.d); R(9, 17, 14, 2, coat2.m);
    R(15, 18, 2, 10, trim.b); R(15, 18, 1, 10, trim.h);
    R(8, 26, 16, 2, '#241812'); R(14, 26, 4, 2, trim.b); R(15, 26, 2, 1, trim.h);
    R(8, 28, 7, 5, '#140d0a'); R(9, 28, 5, 4, coat.d); R(17, 28, 7, 5, '#140d0a'); R(18, 28, 5, 4, coat.d);
    /* arms */
    R(6, 19, 3, 8, '#140d0a'); R(7, 19, 2, 7, coat.b); R(6, 26, 3, 1, trim.b);
    R(23, 19, 3, 8, '#140d0a'); R(23, 19, 2, 7, coat.b); R(23, 26, 3, 1, trim.b);
    R(6, 25, 2, 2, skin.b); R(24, 25, 2, 2, skin.b);
    /* head */
    R(11, 7, 10, 10, '#140d0a'); R(12, 8, 8, 9, skin.b); R(17, 9, 3, 8, skin2.b); R(12, 8, 2, 6, skin.m);
    R(13, 10, 1, 2, '#1b110c'); R(17, 10, 1, 2, '#1b110c');
    /* hats and heads by character */
    if (key === 'larinna') {
      R(6, 6, 20, 3, '#0a0d13'); R(7, 5, 18, 2, '#1a2433'); R(9, 2, 14, 4, '#16202e'); R(10, 3, 12, 2, '#25344a'); R(6, 8, 20, 1, '#b3202e');
      R(22, 0, 3, 2, '#fdf6e3'); R(24, 1, 3, 3, '#e3d5b8'); R(26, 3, 3, 3, '#fdf6e3'); R(28, 5, 2, 3, '#c9b99a'); R(23, 1, 2, 2, '#b3202e');
      R(22, 9, 3, 8, '#2a1a12'); R(24, 11, 2, 7, '#3a2418'); R(25, 16, 2, 3, '#2a1a12'); R(23, 13, 1, 1, '#ffe08a');
      R(13, 13, 1, 3, skin.m); R(16, 16, 3, 1, '#7a2a2a'); R(18, 15, 1, 1, '#fdf6e3');
      /* brass-bound tankard in the left hand */
      R(2, 23, 7, 7, '#1b110c'); R(3, 24, 5, 5, '#8a5a24'); R(3, 24, 5, 1, '#c9a227'); R(3, 28, 5, 1, '#c9a227'); R(3, 25, 2, 3, '#e0a93a'); R(8, 24, 2, 3, '#8a5a24'); R(3, 23, 5, 1, '#fdf6e3'); R(4, 22, 3, 1, '#ffffff');
    } else if (key === 'humphrey') {
      R(5, 6, 22, 3, '#1b110c'); R(6, 5, 20, 1, '#6e4a2c'); R(9, 1, 14, 5, '#3a2418'); R(9, 1, 14, 1, '#6e4a2c'); R(9, 5, 14, 1, '#1b110c'); R(15, 5, 2, 2, '#c9a227');
      R(12, 8, 8, 3, '#6a5a3a'); R(12, 8, 6, 1, '#8a7a5a');
      /* gold cheeks, monocle, emerald buttons, coin sack */
      R(8, 11, 3, 4, '#1b1206'); R(9, 12, 2, 2, '#c9a227'); R(9, 12, 1, 1, '#ffe9a8');
      R(12, 9, 4, 1, '#e0a93a'); R(12, 9, 1, 3, '#e0a93a'); R(15, 9, 1, 3, '#e0a93a'); R(16, 11, 1, 2, '#c9a227');
      R(12, 14, 6, 1, '#6b1018'); R(14, 15, 1, 1, '#ffe9a8');
      R(10, 20, 1, 1, '#18a058'); R(10, 23, 1, 1, '#c0243a'); R(19, 20, 1, 1, '#18a058'); R(19, 23, 1, 1, '#c0243a');
      R(23, 21, 7, 8, '#1b110c'); R(24, 22, 5, 6, '#8a6a1a'); R(24, 22, 3, 4, '#e0a93a'); R(25, 23, 1, 1, '#ffe9a8'); R(23, 20, 4, 2, '#6e4a2c'); R(26, 20, 2, 1, '#c9a227');
      R(25, 24, 1, 1, '#18a058'); R(27, 26, 1, 1, '#c0243a');
    } else if (key === 'olivia') {
      R(9, 2, 14, 3, '#0f0820'); R(8, 4, 16, 12, '#1a0f2e'); R(9, 5, 14, 10, '#2e1a4d'); R(10, 5, 12, 4, '#4b2a7a');
      R(12, 9, 8, 7, '#b8a6c9'); R(17, 10, 3, 6, '#9a88b0'); R(13, 10, 1, 2, '#c24dff'); R(17, 10, 1, 2, '#c24dff'); R(13, 15, 4, 1, '#5a2a6a'); R(11, 14, 1, 2, '#120a1f'); R(20, 14, 1, 2, '#120a1f');
      for (var sh = 0; sh < 7; sh++) R(9 + sh * 2, 28, 1, 3, sh & 1 ? '#c9a227' : '#8a6a1a');
      R(10, 20, 1, 1, '#e8c9ff'); R(20, 23, 1, 1, '#e8c9ff');
      /* floating violet skull-lantern */
      var lb = f === 1 ? 1 : 0;
      R(23, 15 + lb, 7, 8, '#0f0820'); R(24, 16 + lb, 5, 6, '#e8e0f0'); R(24, 16 + lb, 3, 1, '#b8a6c9'); R(25, 18 + lb, 1, 2, '#c24dff'); R(28, 18 + lb, 1, 2, '#c24dff'); R(25, 21 + lb, 3, 1, '#120a1f'); R(23, 14 + lb, 4, 1, '#2a1a3a');
    } else if (key === 'factor' || key === 'syndic') {
      R(7, 6, 19, 3, '#0c111b'); R(8, 5, 17, 1, '#25344a'); R(10, 2, 12, 4, '#16202e'); R(11, 3, 10, 2, '#25344a'); R(7, 8, 19, 1, '#c9a227'); R(15, 3, 2, 1, '#ffe9a8');
      R(11, 7, 10, 2, '#2a2a34'); R(11, 7, 7, 1, '#3a3a44');
      /* brass spectacles, thin mouth */
      R(12, 9, 4, 1, '#e0a93a'); R(12, 12, 4, 1, '#e0a93a'); R(12, 9, 1, 4, '#e0a93a'); R(15, 9, 1, 4, '#e0a93a'); R(17, 9, 4, 1, '#e0a93a'); R(17, 12, 4, 1, '#e0a93a'); R(17, 9, 1, 4, '#e0a93a'); R(20, 9, 1, 4, '#e0a93a'); R(16, 10, 1, 1, '#c9a227');
      R(13, 14, 5, 1, '#4a3a2a');
      /* ledger with wax seal + brass spyglass */
      R(1, 23, 8, 6, '#1b110c'); R(2, 24, 6, 4, '#e8d5a7'); R(3, 25, 4, 1, '#5a4630'); R(3, 27, 4, 1, '#5a4630'); R(6, 26, 2, 2, '#a4161a'); R(7, 27, 1, 1, '#ffe08a');
      R(23, 20, 8, 1, '#5a3d0a'); R(24, 19, 3, 3, '#5a3d0a'); R(25, 20, 2, 1, '#b8861a'); R(27, 19, 4, 3, '#5a3d0a'); R(28, 20, 3, 1, '#e0a93a'); R(28, 20, 1, 1, '#ffe9a8');
    } else if (key === 'merrick') {
      R(4, 6, 24, 3, '#1b110c'); R(5, 5, 22, 1, '#6e4a2c'); R(9, 1, 14, 5, '#3a2418'); R(9, 1, 14, 1, '#6e4a2c'); R(9, 5, 14, 1, '#1b110c'); R(16, 5, 2, 2, '#c9a227');
      R(10, 12, 12, 6, '#8a9096'); R(10, 12, 12, 1, '#c4c9ce'); R(11, 13, 10, 1, '#c4c9ce'); R(13, 16, 6, 2, '#e8e4d0'); R(10, 17, 12, 1, '#555a60');
      R(11, 8, 3, 1, '#c4c9ce'); R(18, 8, 3, 1, '#c4c9ce'); R(11, 7, 1, 1, '#c24a4a'); R(12, 8, 1, 1, '#c24a4a');
      R(19, 9, 2, 3, '#2a6a7a'); R(20, 10, 1, 1, '#2a6a7a');  /* anchor tattoo on the cheek */
      R(7, 21, 2, 1, '#2a6a7a'); R(6, 20, 1, 1, '#2a6a7a'); R(9, 20, 1, 1, '#2a6a7a'); R(8, 22, 1, 1, '#2a6a7a');
      R(21, 1, 3, 2, '#2a9d8f'); R(23, 2, 3, 3, '#4fd8c8');
    }
    figOutline(g);
    return c;
  }
  function figFrames(key, sp) {
    if (FIGC[key]) return FIGC[key];
    var fr = []; for (var f = 0; f < 3; f++) fr.push(figCanvas(key, sp, f));
    return (FIGC[key] = fr);
  }
  function figure(ctx, x, y, t, sp) {
    var key = sp.key || 'larinna', fr = figFrames(key, sp);
    x = Math.round(x); y = Math.round(y);
    /* 1-2px dithered contact shadow, no translucent box */
    for (var j = 0; j < 3; j++) for (var i = -8; i <= 8; i++) {
      if (((i + j) & 1) === 0 || j === 1) R(ctx, '#140d0a', x + i, y - 1 + j, 1, 1);
    }
    var f = ((Math.floor(t * 2.2 + x * 0.013) % 3) + 3) % 3;
    ctx.drawImage(fr[f], x - 16, y - 37);
    /* live details: solid pixels, 1-2px */
    if (key === 'olivia') {
      for (var p = 0; p < 3; p++) { var ph = (t * 0.55 + p / 3) % 1; R(ctx, p === 1 ? '#e8c9ff' : '#c24dff', x + 9 + p * 2, y - 24 - Math.round(ph * 7), 1, 1); }
    } else if (key === 'factor' || key === 'syndic') {
      if (Math.sin(t * 3) > 0.6) R(ctx, '#fff3b0', x + 12, y - 17, 1, 1);
    } else if (key === 'larinna') {
      if (Math.sin(t * 2.5) > 0.3) R(ctx, '#ffe9a8', x - 12, y - 12, 1, 1);
    } else if (key === 'humphrey') {
      if (Math.sin(t * 4) > 0.5) R(ctx, '#fff3b0', x + 10, y - 14, 1, 1);
    } else if (key === 'merrick') {
      if (Math.sin(t * 2) > 0.8) R(ctx, '#caf0f8', x + 14, y - 26, 1, 1);
    }
    if (sp.mark && Math.sin(t * 4) > -0.2) { R(ctx, '#f9c74f', x - 1, y - 50, 3, 7); R(ctx, '#f9c74f', x - 1, y - 41, 3, 2); R(ctx, '#140d0a', x - 2, y - 51, 5, 1); }
  }
  var SP = {
    larinna: { key: 'larinna', coat: '#252c38', coat2: '#171b24', coat3: '#3a4556', trim: '#c9a227', skin: '#d49a68', skin2: '#a56a3f', mark: true },
    humphrey: { key: 'humphrey', coat: '#1f5a3a', coat2: '#123a24', coat3: '#2f8f4e', trim: '#e0a93a', skin: '#e0b088', skin2: '#b08058', beard: '#6a5a3a', hat: 'wide', mark: true },
    olivia: { key: 'olivia', coat: '#4a2670', coat2: '#2a1442', coat3: '#7a46b0', trim: '#b88ae6', skin: '#c89a78', skin2: '#9a6a48', hat: 'wide', mark: true },
    factor: { key: 'factor', coat: '#1e3e6a', coat2: '#0a1728', coat3: '#c9a227', trim: '#fdf6e3', skin: '#d49a68', skin2: '#a56a3f', mark: true },
    syndic: { key: 'syndic', coat: '#183a5a', coat2: '#0a1c30', coat3: '#5aa8d8', trim: '#eafaff', skin: '#d49a68', skin2: '#a56a3f', mark: true },
    merrick: { key: 'merrick', coat: '#2b3b4d', coat2: '#18222e', coat3: '#41566e', trim: '#c9a227', skin: '#c08458', skin2: '#8e5636', beard: '#8a9096', hat: 'wide', pegs: true, rod: true, mark: true }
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
      if (lm.type === 'tavern' && lm.npc === 'tavern' && lm.island !== 'seadog') {
        /* Larinna keeps the tavern porch on every outpost, Golden Sands included. */
        qq = spot(lm, 8, 26);
        ACT.push({ id: 'larinna@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO LARINNA', run: talkLarinna, sp: SP.larinna });
      }
      if (lm.town === 'guild:hoarders') { qq = spot(lm, 34, 30); ACT.push({ id: 'humphrey@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO MASTER HUMPHREY', run: function () { talkGuild('hoarders'); }, sp: SP.humphrey }); }
      if (lm.town === 'guild:souls') { qq = spot(lm, 34, 30); ACT.push({ id: 'olivia@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO MADAME OLIVIA', run: function () { talkGuild('souls'); }, sp: SP.olivia }); }
      if (lm.town === 'guild:merchant') { qq = spot(lm, 34, 30); ACT.push({ id: 'syndic@' + lm.island, x: qq.x, y: qq.y, label: '[A] TALK TO THE TRADE SYNDICATE KEEPER', run: function () { talkGuild('merchant'); }, sp: SP.syndic }); }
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
    }
  });

  window.Portraits = { figure: figure, SP: SP,
    BUST: BUST, INFO: INFO, drawBust: drawBust, captainBust: captainBust, capPal: capPal, ensureCaptain: ensureCaptain, invalidateCaptain: invalidateCaptain, say: say, reply: reply, talkGuild: talkGuild, talkLarinna: talkLarinna, talkMerrick: talkMerrick, talkVance: talkVance, talkOutpost: talkOutpost,
    RASTER_KEYS: RASTER_KEYS, rasterKey: rasterKey, rasterImg: rasterImg, drawRaster: drawRaster, rasterKeyForDialog: rasterKeyForDialog, rasterKeyForHotspot: rasterKeyForHotspot,
    FACTION_NAME: FACTION_NAME, SEA_DOG_TAVERN: SEA_DOG_TAVERN, TIP_KEY: TIP_KEY,
    talkSyndicate: talkSyndicate, talkDiorama: talkDiorama, outpostMenu: outpostMenu,
    talkRamsey: talkRamsey, talkFlame: talkFlame, bounties: bounties, bountyEligible: bountyEligible, actors: function () { return ACT; }
  };
})();
