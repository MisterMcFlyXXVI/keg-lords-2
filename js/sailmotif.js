/* Keg Lords — sail motifs and small bow figureheads for the top-down sloop.
   Called by art.js inside bakeSloop, right after the base canvas is painted, in the same
   translated space: the sail spans x = mx-6 .. mx-6+chord+bill, y = top .. bot (24px tall on a sloop).
   Everything here is 1-2px filled rects, no gradients, no scattered noise. */
(function () {
  'use strict';
  var INK = '#141824';

  function R(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }

  /* the motif box: keep art inside the canvas even when the sail is narrow */
  function box(mx, top, bot, chord) {
    var x0 = Math.round(mx - 3), x1 = Math.round(mx - 6 + chord - 2);
    var y0 = Math.round(top + 2), y1 = Math.round(bot - 2);
    return { x0: x0, x1: x1, y0: y0, y1: y1, cx: Math.round((x0 + x1) / 2), cy: Math.round((y0 + y1) / 2), w: x1 - x0, h: y1 - y0 };
  }

  /* every motif paints its own cloth panel first, so it reads on a pale or a dark sail alike */
  function panel(g, b, cloth, edge) {
    var w = Math.max(9, Math.min(b.w, 15)), h = Math.max(12, Math.min(b.h, 18));
    var x = b.cx - Math.round(w / 2), y = b.cy - Math.round(h / 2);
    R(g, INK, x - 1, y - 1, w + 2, h + 2);
    R(g, edge, x, y, w, h);
    R(g, cloth, x + 1, y + 1, w - 2, h - 2);
    /* corner stitches */
    R(g, edge, x, y, 2, 2); R(g, edge, x + w - 2, y, 2, 2);
    R(g, edge, x, y + h - 2, 2, 2); R(g, edge, x + w - 2, y + h - 2, 2, 2);
    return { x: x, y: y, w: w, h: h };
  }

  function kraken(g, b, L) {
    panel(g, b, '#2a1038', '#5a2a70');
    var P1 = '#6a3f9e', P2 = '#8f4bb8', CR = '#a4161a', AM = '#f9c74f', AH = '#fff3b0';
    var cx = b.cx, cy = b.cy;
    /* two coiled arms rising from the hem, kept to the sides so the eye stays clear */
    function arm(x, dir, len) {
      var ax = x, ay = b.y1 - 1;
      for (var i = 0; i < len; i++) {
        R(g, i % 3 === 2 ? CR : (i % 2 ? P2 : P1), ax, ay, 2, 2);
        ay -= 2;
        if (i === 1 || i === 3) ax += dir;
      }
      R(g, CR, ax, ay - 1, 2, 1);
    }
    arm(cx - 6, 1, 5);
    arm(cx + 4, -1, 5);
    /* abyssal eye: 10x8, amber iris, black slit, dark lid */
    var ex = cx - 5, ey = cy - 5;
    R(g, INK, ex, ey, 10, 8);
    R(g, P1, ex + 1, ey + 1, 8, 6);
    R(g, AM, ex + 2, ey + 2, 6, 4);
    R(g, AH, ex + 3, ey + 2, 4, 1);
    R(g, INK, ex + 4, ey + 2, 2, 4);
    R(g, CR, ex, ey - 1, 10, 1);
    R(g, '#c9973f', ex + 2, ey + 6, 6, 1);
  }

  function bone(g, b, L) {
    panel(g, b, '#332b22', '#6b5540');
    var B = '#e8e0cc', S = '#b0a488', D = '#7a4a26';
    /* stitched hide patchwork along the left and right edges */
    for (var y = b.y0 + 1; y < b.y1; y += 3) {
      R(g, D, b.x0, y, 2, 2);
      R(g, S, b.x1 - 1, y + 1, 2, 1);
    }
    /* crossed ribs */
    var cx = b.cx, cy = b.cy + 2;
    for (var i = 0; i < 6; i++) {
      R(g, B, cx - 6 + i, cy - 5 + i, 2, 2);
      R(g, B, cx + 4 - i, cy - 5 + i, 2, 2);
      R(g, S, cx - 6 + i, cy - 4 + i, 1, 1);
      R(g, S, cx + 5 - i, cy - 4 + i, 1, 1);
    }
    /* horned skull over the crossing */
    var sx = cx - 4, sy = b.y0 + 1;
    R(g, INK, sx - 1, sy - 1, 10, 10);
    R(g, B, sx, sy, 8, 7);
    R(g, S, sx, sy + 5, 8, 2);
    R(g, INK, sx + 1, sy + 2, 2, 2); R(g, INK, sx + 5, sy + 2, 2, 2);
    R(g, S, sx + 3, sy + 4, 2, 2);
    /* teeth */
    R(g, INK, sx + 1, sy + 7, 6, 1);
    for (var t = 0; t < 3; t++) R(g, B, sx + 1 + t * 2, sy + 7, 1, 1);
    /* horns */
    R(g, B, sx - 3, sy + 1, 2, 2); R(g, S, sx - 4, sy - 1, 2, 2);
    R(g, B, sx + 9, sy + 1, 2, 2); R(g, S, sx + 10, sy - 1, 2, 2);
  }

  function ember(g, b, L) {
    panel(g, b, '#120c0a', '#3a241a');
    var CH = '#241a14', CRK = '#e85d04', HOT = '#ffd166', GL = '#b3302e';
    /* ember cracks branching over the obsidian weave */
    R(g, CRK, b.cx - 2, b.cy, 2, 6); R(g, HOT, b.cx - 1, b.cy + 1, 1, 4);
    R(g, CRK, b.cx - 2, b.cy - 4, 2, 4);
    R(g, CRK, b.cx - 5, b.cy - 1, 3, 2); R(g, CRK, b.cx + 1, b.cy + 3, 4, 2);
    R(g, CRK, b.cx - 4, b.cy - 5, 3, 2); R(g, GL, b.cx + 2, b.cy - 6, 2, 2);
    R(g, HOT, b.cx + 3, b.cy - 4, 1, 2);
    /* scorched, jagged bottom edge: dark bites out of the canvas */
    for (var x = b.x0; x < b.x1; x += 4) {
      R(g, CH, x, b.y1 - 1, 3, 3);
      R(g, CH, x + 2, b.y1 - 2, 2, 2);
    }
    /* a few spark pixels rising, tight to the canvas */
    R(g, HOT, b.cx + 5, b.cy + 1, 1, 2);
    R(g, CRK, b.cx - 6, b.cy + 4, 1, 2);
    R(g, GL, b.cx + 1, b.cy - 7, 1, 1);
  }

  function spectral(g, b, L) {
    panel(g, b, '#0f3a40', '#2f8f8a');
    var GL = '#8ff0d8', HO = '#0b2a30', RN = '#e8ffff', RIM = '#c8fff6';
    /* torn cloth: three dark bites that read as holes through the canvas */
    R(g, HO, b.cx - 6, b.cy + 3, 4, 4);
    R(g, RIM, b.cx - 6, b.cy + 3, 4, 1);
    R(g, HO, b.cx + 2, b.cy - 6, 3, 3);
    R(g, RIM, b.cx + 2, b.cy - 6, 3, 1);
    R(g, HO, b.cx + 1, b.cy + 6, 3, 3);
    R(g, RIM, b.cx + 1, b.cy + 6, 3, 1);
    /* ragged hem */
    for (var x = b.x0; x < b.x1; x += 5) R(g, HO, x + ((x / 5) % 2 ? 1 : 3), b.y1 - 2, 2, 3);
    /* glowing runes down the centre */
    R(g, RN, b.cx - 1, b.cy - 6, 2, 12);
    R(g, GL, b.cx + 1, b.cy - 4, 1, 8);
    R(g, RN, b.cx - 4, b.cy - 1, 3, 2);
    R(g, RN, b.cx + 1, b.cy + 3, 3, 2);
    R(g, GL, b.cx - 2, b.cy + 8, 2, 2);
    /* soft rim along the leech */
    R(g, 'rgba(200,255,246,.35)', b.x1 - 2, b.y0 + 2, 1, b.h - 4);
  }

  function gilded(g, b, L) {
    panel(g, b, '#4a2a0e', '#a8761a');
    var G = '#f9c74f', GS = '#a8761a', GH = '#fff3b0';
    /* gilded key, diagonal, bow of the key up */
    R(g, GS, b.cx - 1, b.cy - 2, 2, 9);
    R(g, G, b.cx, b.cy - 1, 1, 7);
    R(g, G, b.cx - 3, b.cy - 6, 6, 5); R(g, GS, b.cx - 2, b.cy - 5, 4, 3);
    R(g, H2(g, GH), b.cx - 3, b.cy + 6, 5, 2); /* teeth */
    R(g, G, b.cx + 1, b.cy + 6, 1, 2);
    /* sun crest above */
    R(g, G, b.cx - 2, b.y0 + 1, 5, 4); R(g, GH, b.cx - 1, b.y0 + 2, 3, 2);
    R(g, G, b.cx - 5, b.y0 + 2, 2, 1); R(g, G, b.cx + 3, b.y0 + 2, 2, 1);
    R(g, G, b.cx - 3, b.y0 - 1, 1, 2); R(g, G, b.cx + 2, b.y0 - 1, 1, 2);
    /* scalloped gold tassel trim along the bottom hem */
    for (var x = b.x0; x < b.x1; x += 3) {
      R(g, GS, x, b.y1 - 1, 3, 1);
      R(g, G, x + 1, b.y1, 1, 2);
      R(g, GH, x + 1, b.y1, 1, 1);
    }
  }
  function H2(g, c) { return c; }

  function hoard(g, b, L) {
    panel(g, b, '#2a1c08', '#8a5a12');
    var G = '#f9c74f', GH = '#fff3b0', D = '#a8761a';
    /* gilded key and three coins: the Gold Hoarders mark */
    R(g, D, b.cx - 1, b.cy - 5, 2, 9); R(g, G, b.cx, b.cy - 4, 1, 7);
    R(g, G, b.cx - 4, b.cy - 8, 6, 5); R(g, D, b.cx - 3, b.cy - 7, 4, 3);
    R(g, GH, b.cx - 3, b.cy - 7, 2, 1);
    R(g, D, b.cx + 1, b.cy + 3, 4, 2); R(g, G, b.cx + 1, b.cy + 3, 3, 1);
    for (var i = 0; i < 3; i++) { var cx = b.cx - 5 + i * 5, cy = b.cy + 6; R(g, D, cx - 1, cy, 4, 3); R(g, G, cx, cy, 2, 1); }
  }
  function souls(g, b, L) {
    panel(g, b, '#1a1030', '#5a2a80');
    var B = '#e8e0cc', S = '#9a8aa8', V = '#9a5ae0';
    /* violet skull over crossed bone bars: the Order of Souls mark */
    R(g, V, b.cx - 5, b.cy - 6, 10, 8); R(g, B, b.cx - 4, b.cy - 5, 8, 6);
    R(g, '#1a1030', b.cx - 3, b.cy - 3, 2, 2); R(g, '#1a1030', b.cx + 1, b.cy - 3, 2, 2);
    R(g, S, b.cx - 2, b.cy + 1, 4, 1); R(g, B, b.cx - 4, b.cy + 5, 8, 1);
    R(g, V, b.cx - 6, b.cy + 7, 12, 1); R(g, S, b.cx - 1, b.cy + 6, 2, 2);
  }
  function merchant(g, b, L) {
    panel(g, b, '#0e2138', '#3a7ab0');
    var C = '#eafaff', T = '#5aa8d8', D = '#1b3a5c';
    /* compass rose: the Syndicate mark */
    R(g, C, b.cx, b.y0 + 2, 1, b.h - 4); R(g, C, b.cx - 5, b.cy, 11, 1);
    R(g, T, b.cx - 2, b.cy - 4, 5, 5); R(g, C, b.cx - 1, b.cy - 3, 3, 3);
    R(g, D, b.cx, b.cy - 1, 1, 1);
    R(g, T, b.cx - 4, b.cy + 4, 3, 1); R(g, T, b.cx + 2, b.cy + 4, 3, 1);
    R(g, C, b.cx, b.cy - 6, 1, 2);
  }
  function anglers(g, b, L) {
    panel(g, b, '#0e3a26', '#2f8f5a');
    var T = '#b8f5d0', G = '#38b06a', D = '#0a2a1a';
    /* trident over a wave: the Hunter's Call mark */
    R(g, T, b.cx, b.cy - 6, 1, 11); R(g, T, b.cx - 4, b.cy - 6, 1, 4); R(g, T, b.cx + 4, b.cy - 6, 1, 4);
    R(g, T, b.cx - 4, b.cy - 3, 9, 1);
    R(g, G, b.cx - 6, b.cy + 6, 4, 1); R(g, G, b.cx - 1, b.cy + 7, 4, 1); R(g, G, b.cx + 4, b.cy + 6, 3, 1);
    R(g, D, b.cx - 3, b.cy + 8, 5, 1);
  }
  function vault(g, b, L) {
    panel(g, b, '#0e2a5a', '#1f6ad0');
    var Y = '#f9c61a', W = '#dfe8f0', D = '#10306a';
    /* gear ring and lightning bolt: the Vault-13 mark */
    R(g, W, b.cx - 4, b.cy - 5, 8, 9); R(g, D, b.cx - 2, b.cy - 3, 4, 5);
    R(g, Y, b.cx - 1, b.cy - 7, 2, 4); R(g, Y, b.cx + 1, b.cy - 4, 2, 3); R(g, Y, b.cx - 2, b.cy - 1, 2, 3);
    R(g, Y, b.cx, b.cy + 1, 2, 5); R(g, W, b.cx - 5, b.cy - 1, 2, 2); R(g, W, b.cx + 3, b.cy - 1, 2, 2);
  }
  function still(g, b, L) {
    panel(g, b, '#2a1a10', '#8a5a2c');
    var C1 = '#b87333', C2 = '#e0a060', W = '#f0c070';
    /* copper pot-still and wheat: the Angel's Share mark */
    R(g, C1, b.cx - 5, b.cy - 2, 8, 8); R(g, C2, b.cx - 4, b.cy - 1, 3, 6);
    R(g, C1, b.cx - 3, b.cy - 6, 5, 4); R(g, W, b.cx - 2, b.cy - 6, 1, 3);
    R(g, C1, b.cx - 1, b.cy - 8, 2, 3); R(g, C1, b.cx + 1, b.cy - 7, 5, 1); R(g, C1, b.cx + 5, b.cy - 6, 2, 5);
    for (var i = 0; i < 3; i++) R(g, W, b.cx - 5 + i * 2, b.cy + 7, 1, 3);
  }
  function parrotMotif(g, b, L) {
    panel(g, b, '#123a24', '#479a3a');
    var R1 = '#e63946', G1 = '#f9c74f', T1 = '#52b788', K = '#10241a';
    R(g, T1, b.cx - 4, b.cy - 3, 6, 9); R(g, R1, b.cx - 3, b.cy - 4, 5, 7);
    R(g, G1, b.cx - 4, b.cy + 5, 4, 2); R(g, R1, b.cx + 1, b.cy - 6, 4, 4);
    R(g, K, b.cx + 3, b.cy - 5, 1, 1); R(g, G1, b.cx + 5, b.cy - 4, 2, 1);
    R(g, R1, b.cx - 5, b.cy, 2, 4);
  }
  function compass(g, b, L) {
    panel(g, b, '#22242f', '#6a7088');
    var C = '#c8d6ea', R1 = '#e05252', D = '#141824';
    R(g, C, b.cx, b.cy - 7, 1, 14); R(g, C, b.cx - 5, b.cy, 11, 1);
    R(g, R1, b.cx, b.cy - 6, 1, 3); R(g, D, b.cx - 2, b.cy - 2, 5, 5);
    R(g, C, b.cx, b.cy, 1, 1);
  }

  var DRAW = { kraken: kraken, bone: bone, ember: ember, spectral: spectral, gilded: gilded,
    hoard: hoard, souls: souls, merchant: merchant, anglers: anglers, vault: vault, still: still, parrot: parrotMotif, compass: compass };

  function draw(g, mx, top, bot, chord, spec, L) {
    var kind = spec && spec.motif;
    if (!kind || kind === 'none') return;
    var fn = DRAW[kind] || DRAW[String(kind).replace(/\d+$/, '')];
    if (!fn) return;
    var b = box(mx, top, bot, chord || 21);
    g.save();
    fn(g, b, L || {});
    g.restore();
  }

  /* small bow figureheads for the chart sprite; origin is the base of the figurehead */
  var FIG = {
    kraken: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#6a3f9e', x + 1, y - 5, 5, 5);
      R(g, '#8f4bb8', x + 2, y - 6, 3, 2);
      R(g, '#f9c74f', x + 2, y - 4, 1, 1); R(g, '#f9c74f', x + 4, y - 4, 1, 1);
      R(g, '#141824', x + 2, y - 1, 3, 1);
      R(g, '#a4161a', x, y - 3, 1, 2); R(g, '#a4161a', x + 6, y - 3, 1, 2);
    },
    dragon: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#a4161a', x + 1, y - 4, 5, 4);
      R(g, '#6a040f', x + 4, y - 6, 3, 3);
      R(g, '#f9c74f', x + 2, y - 3, 1, 1); R(g, '#fdf6e3', x + 5, y - 4, 1, 1);
      R(g, '#e09f3e', x, y - 6, 1, 2); R(g, '#e09f3e', x + 2, y - 6, 1, 2);
    },
    lion: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#f9c74f', x + 1, y - 5, 5, 5);
      R(g, '#c9973f', x + 1, y - 1, 5, 1);
      R(g, '#7a4a12', x + 2, y - 3, 1, 1); R(g, '#7a4a12', x + 4, y - 3, 1, 1);
      R(g, '#fff3b0', x + 3, y - 5, 1, 1);
      R(g, '#e09f3e', x, y - 6, 2, 2); R(g, '#e09f3e', x + 5, y - 6, 2, 2);
    },
    reaper: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#e8e0cc', x + 1, y - 5, 4, 4);
      R(g, '#141824', x + 1, y - 4, 1, 1); R(g, '#141824', x + 3, y - 4, 1, 1);
      R(g, '#b0a488', x + 1, y - 2, 4, 1);
      R(g, '#7ad7d7', x + 2, y - 1, 2, 1);
      R(g, '#2f7a88', x + 5, y - 3, 1, 3);
    },
    still: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#b87333', x + 1, y - 6, 4, 6);
      R(g, '#e0a060', x + 1, y - 5, 1, 4);
      R(g, '#5a3a1c', x + 2, y - 7, 2, 1);
      R(g, '#8a5a2b', x + 3, y - 8, 1, 2);
      R(g, '#ffd166', x + 1, y - 1, 4, 1);
    },
    gear: function (g, x, y) {
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#7a8aa8', x + 1, y - 5, 4, 5);
      R(g, '#c8d6ea', x + 2, y - 4, 2, 2);
      R(g, '#4a5a78', x, y - 4, 1, 3); R(g, '#4a5a78', x + 5, y - 3, 1, 2);
      R(g, '#dfeaff', x + 2, y - 1, 2, 1);
    },
    glacialcrown: function (g, x, y) {
      /* Tall Tale II reward: a frostbound crown on an ice-blue bow piece */
      R(g, '#4a2c17', x - 1, y, 6, 2);
      R(g, '#141824', x, y - 5, 7, 6);
      R(g, '#2f6f86', x + 1, y - 5, 5, 5);
      R(g, '#e8f8ff', x + 1, y - 6, 1, 3); R(g, '#e8f8ff', x + 3, y - 7, 1, 4); R(g, '#e8f8ff', x + 5, y - 6, 1, 3);
      R(g, '#f9c74f', x + 1, y - 4, 5, 1);
      R(g, '#7dffd1', x + 2, y - 3, 1, 1); R(g, '#ffffff', x + 4, y - 3, 1, 1);
      R(g, '#bfe3f0', x, y - 2, 1, 2); R(g, '#bfe3f0', x + 6, y - 2, 1, 2);
    }
  };

  function figurehead(g, x, y, kind) {
    var fn = FIG[kind];
    if (!fn) return false;
    g.save();
    fn(g, Math.round(x), Math.round(y));
    g.restore();
    return true;
  }

  window.SailMotif = { draw: draw, figurehead: figurehead, KIND: Object.keys(DRAW), FIGKIND: Object.keys(FIG) };
})();
