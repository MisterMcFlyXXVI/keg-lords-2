/* Costume silhouettes for the Keg Lords captain.
   window.Costume.draw(ctx, dir, frame, pal) paints a set overlay on the baked 32x40 captain, keyed by
   pal.costume: bone, ember, kraken, spectral, admiral, vault, still. Crisp 1px pixels, 4-tone ramps,
   dark outline #141824, nothing outside 0..31 x 0..39, no soft halos and no scattered dots. */
(function () {
  'use strict';
  var OUT = '#141824';

  function R(c, col, x, y, w, h) {
    if (!col || w <= 0 || h <= 0) return;
    c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0);
  }
  /* 4-tone hue-shifted ramp: dark, base, mid, highlight */
  function sh(hex) {
    function mix(a, b, t) {
      var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
      var r = Math.round(((A >> 16 & 255) + ((B >> 16 & 255) - (A >> 16 & 255)) * t));
      var g = Math.round(((A >> 8 & 255) + ((B >> 8 & 255) - (A >> 8 & 255)) * t));
      var bl = Math.round(((A & 255) + ((B & 255) - (A & 255)) * t));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    }
    return { d: mix(hex, '#0a1024', 0.5), b: hex, m: mix(hex, '#fff6d8', 0.24), h: mix(hex, '#ffffff', 0.55) };
  }

  var CX = 16;
  var BONE = sh('#e8e0cc'), TEAL = sh('#8fe8d8'), VIOLET = sh('#5a2a8c'), AMBER = sh('#f9a825');
  var GOLD = sh('#e0a93a'), COPPER = sh('#b87333'), MAGMA = sh('#ff8a1c'), OBS = sh('#241a30');
  var COBALT = sh('#2f4f9a'), PIP = sh('#7dff5a');

  /* ---------------------------------------------------------------- bone */
  function bone(c, dir, f, pal) {
    var coat = sh(pal.coat2 || '#2a1a12'), rib = BONE;
    if (dir === 'down' || dir === 'up') {
      /* pauldrons, jagged and wide */
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 3 : 22;
        R(c, OUT, x0, 13, 8, 8);
        R(c, rib.d, x0 + 1, 14, 6, 6);
        R(c, rib.b, x0 + 1, 14, 6, 4);
        R(c, rib.h, x0 + 2, 14, 3, 1);
        /* three short spikes, kept below the hat brim */
        R(c, OUT, x0 + 1, 11, 2, 3); R(c, rib.b, x0 + 1, 11, 1, 2);
        R(c, OUT, x0 + 4, 10, 2, 4); R(c, rib.b, x0 + 4, 10, 1, 3);
        R(c, OUT, x0 + 6, 12, 2, 2); R(c, rib.b, x0 + 6, 12, 1, 2);
        R(c, OUT, s < 0 ? x0 - 2 : x0 + 6, 15, 3, 3); R(c, rib.b, s < 0 ? x0 - 1 : x0 + 7, 15, 2, 2);
      });
      /* ribcage on the chest */
      for (var i = 0; i < 3; i++) {
        R(c, coat.d, CX - 5, 15 + i * 2, 10, 1);
        R(c, rib.b, CX - 4, 15 + i * 2, 3, 1); R(c, rib.b, CX + 2, 15 + i * 2, 3, 1);
        R(c, rib.d, CX - 1, 15 + i * 2, 2, 1);
      }
      R(c, rib.b, CX - 1, 14, 2, 7); R(c, rib.h, CX - 1, 14, 1, 3);
    } else {
      /* profile: one pauldron forward */
      R(c, OUT, 20, 13, 8, 7); R(c, rib.d, 21, 14, 6, 5); R(c, rib.b, 21, 14, 6, 3);
      R(c, OUT, 21, 9, 2, 5); R(c, rib.b, 21, 10, 1, 4);
      R(c, OUT, 24, 10, 2, 4); R(c, rib.b, 24, 11, 1, 3);
      R(c, OUT, 8, 15, 6, 6); R(c, rib.d, 9, 16, 4, 4);
      for (var j = 0; j < 3; j++) { R(c, coat.d, 12, 16 + j * 2, 6, 1); }
    }
    /* horned skull crest, small and clean, sitting on the crown of the tricorn */
    R(c, OUT, CX - 3, 0, 6, 4);
    R(c, rib.d, CX - 2, 0, 4, 3);
    R(c, rib.b, CX - 2, 0, 3, 2);
    R(c, OUT, CX - 2, 2, 1, 1); R(c, OUT, CX + 1, 2, 1, 1);
    R(c, rib.d, CX - 1, 3, 2, 1);
    /* horns sweeping out and up */
    R(c, OUT, CX - 5, 1, 2, 2); R(c, rib.b, CX - 5, 1, 1, 1);
    R(c, OUT, CX + 3, 1, 2, 2); R(c, rib.b, CX + 4, 1, 1, 1);
  }

  /* ---------------------------------------------------------------- ember */
  function ember(c, dir, f, pal) {
    var plate = sh(pal.coat2 || '#241a30'), hot = MAGMA, spark = sh('#ffd166');
    if (dir === 'down' || dir === 'up') {
      /* plated shoulders with a hard edge */
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 5 : 21;
        R(c, OUT, x0, 14, 6, 7);
        R(c, plate.b, x0 + 1, 15, 4, 5);
        R(c, plate.m, x0 + 1, 15, 2, 2);
        R(c, OUT, x0 + 1, 18, 4, 1);
      });
      /* magma cracks down the coat hem */
      var crack = [[11, 26], [12, 27], [12, 28], [13, 29], [17, 26], [18, 27], [18, 28], [19, 29], [15, 27], [16, 28]];
      crack.forEach(function (p, i) { R(c, i % 3 ? hot.b : spark.b, p[0], p[1], 1, 1); });
      R(c, hot.d, CX - 4, 25, 3, 1); R(c, hot.d, CX + 2, 25, 3, 1);
      /* chest plate seam, with a hot crack running through it */
      R(c, plate.d, CX - 1, 15, 2, 7); R(c, plate.m, CX - 1, 15, 1, 3);
      R(c, plate.m, CX - 5, 16, 4, 1); R(c, plate.m, CX + 2, 16, 4, 1);
      R(c, hot.b, CX - 1, 17, 1, 1); R(c, spark.b, CX - 1, 18, 1, 1); R(c, hot.b, CX - 2, 19, 1, 1);
    } else {
      R(c, OUT, 20, 14, 7, 6); R(c, plate.b, 21, 15, 5, 4); R(c, plate.m, 21, 15, 2, 2);
      var k = [[13, 26], [14, 27], [15, 28], [18, 26], [19, 27], [20, 28]];
      k.forEach(function (p, i) { R(c, i % 2 ? hot.b : spark.b, p[0], p[1], 1, 1); });
    }
    /* brimmed hat with fire tongues licking off the crown */
    R(c, OUT, CX - 7, 4, 15, 2);
    R(c, plate.d, CX - 7, 3, 15, 2);
    R(c, OUT, CX - 5, 1, 11, 4);
    R(c, plate.b, CX - 4, 1, 9, 3);
    R(c, plate.m, CX - 3, 1, 4, 1);
    R(c, hot.d, CX - 8, 4, 17, 1);
    /* three-frame tongues: tall, split, low */
    var tall = (f % 3) === 0, split = (f % 3) === 1;
    R(c, hot.d, CX - 3, 0, 2, tall ? 4 : 3);
    R(c, spark.b, CX - 3, 0, 1, tall ? 3 : 2);
    if (split) { R(c, hot.d, CX - 4, 0, 1, 2); R(c, hot.d, CX - 1, 0, 1, 3); }
    R(c, hot.d, CX + 1, 1, 2, tall ? 4 : 2);
    R(c, spark.b, CX + 2, 1, 1, 2);
    if (tall) { R(c, '#fff3b0', CX - 2, 0, 1, 1); R(c, '#fff3b0', CX + 2, 1, 1, 1); }
  }

  /* ---------------------------------------------------------------- kraken */
  function kraken(c, dir, f, pal) {
    var hide = sh(pal.coat || '#3a2154'), tent = sh(pal.trim || '#9a6ae0');
    function sucker(x, y) { R(c, tent.d, x, y, 1, 1); }
    if (dir === 'down' || dir === 'up') {
      /* collar tentacles: four arms coiling round the neck */
      [[9, 13], [11, 14], [21, 13], [19, 14]].forEach(function (p, i) {
        R(c, OUT, p[0], p[1], 3, 2);
        R(c, tent.b, p[0], p[1], 2, 1);
        R(c, tent.b, p[0] + (i < 2 ? 1 : -1), p[1] + 1, 2, 2);
        sucker(p[0] + (i < 2 ? 1 : 0), p[1] + 2);
      });
      /* cuff tentacles on both wrists */
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 6 : 22;
        R(c, OUT, x0, 21, 5, 4);
        R(c, tent.b, x0 + 1, 21, 3, 2);
        sucker(x0 + 2, 23);
      });
      /* a few barnacle bumps, not a scatter */
      R(c, BONE.d, CX - 6, 19, 2, 1); R(c, BONE.b, CX + 4, 17, 1, 1); R(c, BONE.d, CX + 5, 20, 1, 1);
    } else {
      R(c, OUT, 19, 13, 5, 3); R(c, tent.b, 20, 13, 3, 2); sucker(20, 15);
      R(c, OUT, 8, 13, 4, 2); R(c, tent.b, 9, 13, 2, 1);
      R(c, BONE.d, 14, 20, 1, 1); R(c, BONE.b, 18, 18, 1, 1);
    }
    /* cephalopod hood: low dome, brim folded up, two amber eyes */
    R(c, OUT, CX - 8, 1, 17, 6);
    R(c, hide.d, CX - 7, 2, 15, 4);
    R(c, hide.b, CX - 5, 1, 10, 4);
    R(c, hide.m, CX - 3, 1, 5, 2);
    R(c, OUT, CX - 9, 5, 19, 2);
    R(c, tent.d, CX - 8, 6, 5, 1);
    R(c, tent.d, CX + 3, 6, 5, 1);
    if (dir !== 'up') {
      /* face opening under the hood, with two amber eyes inside it */
      R(c, '#1c1024', CX - 4, 3, 9, 4);
      R(c, hide.d, CX - 4, 3, 9, 1);
      R(c, AMBER.b, CX - 3, 4, 2, 2); R(c, '#fff3b0', CX - 3, 4, 1, 1);
      R(c, AMBER.b, CX + 2, 4, 2, 2); R(c, '#fff3b0', CX + 2, 4, 1, 1);
      R(c, AMBER.d, CX - 1, 6, 3, 1);
    }
  }

  /* ---------------------------------------------------------------- spectral */
  function spectral(c, dir, f, pal) {
    var cloth = sh(pal.coat || '#2f6f6a');
    if (dir === 'down' || dir === 'up') {
      /* tattered hem: alternating peaks and holes */
      for (var x = 8; x < 25; x++) {
        var h = (x % 3 === 0) ? 3 : (x % 3 === 1) ? 1 : 2;
        R(c, OUT, x, 29, 1, h);
        R(c, cloth.b, x, 29, 1, h - 1);
      }
      R(c, '#0d1a22', CX - 3, 28, 2, 2); R(c, '#0d1a22', CX + 3, 27, 2, 2);
      /* pale rim along the silhouette edge */
      R(c, TEAL.b, 7, 15, 1, 9); R(c, TEAL.b, 24, 15, 1, 9);
      R(c, TEAL.d, 8, 14, 2, 1); R(c, TEAL.d, 22, 14, 2, 1);
      R(c, TEAL.m, 9, 16, 1, 3); R(c, TEAL.m, 22, 16, 1, 3);
    } else {
      R(c, TEAL.b, 23, 15, 1, 8); R(c, TEAL.b, 8, 16, 1, 7);
      for (var x2 = 12; x2 < 22; x2++) { var h2 = x2 % 2 ? 2 : 3; R(c, OUT, x2, 29, 1, h2); R(c, cloth.b, x2, 29, 1, h2 - 1); }
    }
    /* pierced phantom bicorne with a floating ectoplasm feather */
    R(c, OUT, CX - 9, 3, 19, 3);
    R(c, cloth.d, CX - 8, 2, 17, 2);
    R(c, cloth.b, CX - 6, 1, 13, 2);
    R(c, OUT, CX - 6, 0, 3, 2); R(c, OUT, CX + 4, 0, 3, 2);
    R(c, TEAL.b, CX - 5, 1, 1, 1); R(c, TEAL.b, CX + 5, 1, 1, 1);
    /* holes through the brim */
    R(c, '#0d1a22', CX - 2, 3, 1, 1); R(c, '#0d1a22', CX + 2, 3, 1, 1);
    /* feather: floats one pixel up on frames 1 and 3 */
    var fy = (f % 3 === 1) ? -1 : 0;
    R(c, OUT, CX + 7, 1 + fy, 2, 4);
    R(c, TEAL.b, CX + 8, 1 + fy, 1, 3);
    R(c, TEAL.m, CX + 8, 2 + fy, 1, 1);
    if (f % 3 === 1) R(c, TEAL.b, CX + 9, 1 + fy, 1, 1);
  }

  /* ---------------------------------------------------------------- admiral */
  function admiral(c, dir, f, pal) {
    var navy = sh(pal.coat || '#1b2f5a'), gold = GOLD;
    if (dir === 'down' || dir === 'up') {
      /* gold-fringed epaulets past the shoulders */
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 5 : 21;
        R(c, OUT, x0, 13, 7, 5);
        R(c, gold.d, x0 + 1, 14, 5, 2);
        R(c, gold.b, x0 + 1, 14, 4, 1);
        R(c, gold.m, x0 + 2, 14, 2, 1);
        R(c, OUT, x0, 18, 7, 1);
        for (var i = 0; i < 4; i++) R(c, gold.d, x0 + 1 + i * 1.6 | 0, 18, 1, 2 + (i % 2));
      });
      /* high collar and brass buttons */
      R(c, OUT, CX - 6, 12, 12, 2);
      R(c, navy.b, CX - 5, 12, 10, 1);
      R(c, gold.b, CX + 3, 16, 1, 1); R(c, gold.b, CX + 3, 18, 1, 1); R(c, gold.b, CX + 3, 20, 1, 1);
    } else {
      R(c, OUT, 20, 13, 7, 5); R(c, gold.b, 21, 14, 5, 1); R(c, gold.d, 20, 18, 6, 2);
      R(c, OUT, CX - 6, 12, 12, 2); R(c, navy.b, CX - 5, 12, 10, 1);
    }
    /* plumed bicorne */
    R(c, OUT, CX - 9, 3, 19, 3);
    R(c, navy.d, CX - 8, 2, 17, 2);
    R(c, navy.b, CX - 6, 1, 13, 2);
    R(c, gold.b, CX - 8, 4, 17, 1);
    R(c, OUT, CX - 6, 0, 2, 2); R(c, OUT, CX + 4, 0, 2, 2);
    /* plume arcs off the left crown: cream quill with a gold base */
    var p = (f % 3);
    R(c, OUT, CX - 9, 0, 4, 5);
    R(c, '#f4ecd8', CX - 8, 1 + p, 2, 3);
    R(c, '#ffffff', CX - 8, 1 + p, 1, 1);
    R(c, gold.b, CX - 8, 4, 2, 1);
  }

  /* ---------------------------------------------------------------- vault */
  function vault(c, dir, f, pal) {
    var blue = sh('#2f4f9a'), gold = GOLD;
    /* cobalt helmet with amber visor band */
    R(c, OUT, CX - 7, 2, 15, 6);
    R(c, blue.d, CX - 6, 3, 13, 4);
    R(c, blue.b, CX - 5, 2, 11, 3);
    R(c, blue.m, CX - 4, 2, 4, 1);
    R(c, OUT, CX - 6, 7, 13, 1);
    if (dir !== 'up') {
      R(c, OUT, CX - 5, 8, 11, 3);
      R(c, AMBER.b, CX - 4, 8, 9, 2);
      R(c, AMBER.m, CX - 4, 8, 9, 1);
      R(c, '#fff3b0', CX - 3, 8, 2, 1);
      R(c, '#5a3a06', CX, 9, 1, 1);
    }
    /* armoured shoulders */
    [-1, 1].forEach(function (s) {
      var x0 = s < 0 ? 5 : 21;
      R(c, OUT, x0, 14, 6, 6);
      R(c, blue.b, x0 + 1, 15, 4, 4);
      R(c, gold.b, x0 + 1, 15, 4, 1);
      R(c, blue.m, x0 + 1, 16, 2, 2);
    });
    /* gold seams down the jumpsuit */
    R(c, gold.d, CX - 5, 15, 1, 7); R(c, gold.d, CX + 4, 15, 1, 7);
    R(c, blue.d, CX - 1, 15, 2, 8);
    if (dir === 'down' || dir === 'up') {
      /* wrist pip-pad, glowing green, on the right wrist */
      R(c, OUT, 22, 21, 5, 4);
      R(c, blue.d, 23, 22, 3, 2);
      R(c, PIP.b, 24, 22, 1, 1);
      R(c, '#baffa8', 23, 22, 1, 1);
      R(c, OUT, 6, 21, 5, 4); R(c, blue.d, 7, 22, 3, 2); R(c, gold.d, 8, 22, 1, 1);
    } else {
      R(c, OUT, 22, 21, 5, 4); R(c, blue.d, 23, 22, 3, 2);
      R(c, PIP.b, 24, 22, 2, 1); R(c, '#baffa8', 24, 22, 1, 1);
    }
  }

  /* ---------------------------------------------------------------- still */
  function still(c, dir, f, pal) {
    var char = sh('#3a2418'), cop = COPPER;
    if (dir === 'down' || dir === 'up') {
      /* barrel-stave pauldrons: two curved staves a side with copper bands */
      [-1, 1].forEach(function (s) {
        var x0 = s < 0 ? 4 : 21;
        R(c, OUT, x0, 13, 7, 7);
        R(c, char.b, x0 + 1, 14, 5, 5);
        R(c, char.m, x0 + 1, 14, 2, 5);
        R(c, cop.b, x0 + 1, 15, 5, 1);
        R(c, cop.b, x0 + 1, 17, 5, 1);
        R(c, OUT, x0 + 2, 12, 3, 2); R(c, char.b, x0 + 3, 12, 1, 1);
      });
      /* stave seams on the coat */
      R(c, char.d, CX - 5, 15, 1, 8); R(c, char.d, CX + 4, 15, 1, 8);
      R(c, cop.d, CX - 2, 22, 4, 1);
    } else {
      R(c, OUT, 20, 13, 7, 7); R(c, char.b, 21, 14, 5, 5); R(c, char.m, 21, 14, 2, 5);
      R(c, cop.b, 21, 15, 5, 1); R(c, cop.b, 21, 17, 5, 1);
    }
    /* copper pot-still hat with a spout and a drip */
    R(c, OUT, CX - 7, 2, 15, 5);
    R(c, cop.d, CX - 6, 3, 13, 3);
    R(c, cop.b, CX - 5, 2, 10, 3);
    R(c, cop.m, CX - 4, 2, 4, 1);
    R(c, cop.h, CX - 3, 2, 2, 1);
    /* spout leans off the crown */
    R(c, OUT, CX + 5, 1, 4, 3);
    R(c, cop.b, CX + 6, 1, 2, 2);
    R(c, cop.d, CX + 8, 2, 1, 1);
    var drip = (f % 3 === 0) ? 1 : 0;
    if (drip) R(c, cop.m, CX + 9, 3, 1, 1);
    /* rivets */
    R(c, cop.d, CX - 5, 4, 1, 1); R(c, cop.d, CX + 4, 4, 1, 1);
  }

  var DRAW = { bone: bone, ember: ember, kraken: kraken, spectral: spectral, admiral: admiral, vault: vault, still: still };

  window.Costume = {
    sets: Object.keys(DRAW),
    draw: function (ctx, dir, frame, pal) {
      if (!ctx || !pal || !pal.costume) return false;
      var fn = DRAW[pal.costume];
      if (!fn) return false;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      fn(ctx, dir || 'down', frame | 0, pal);
      ctx.restore();
      return true;
    }
  };
})();
