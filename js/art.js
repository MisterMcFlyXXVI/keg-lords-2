/* Ancient Isles — procedural 32-bit GBA pixel art baker (zero assets) */
(function () {
  'use strict';

  var P = {
    deep: '#184e77', deep2: '#1e6091', deep3: '#123c5c', deepCrest: '#2f83ad',
    shallow: '#48cae4', shallow2: '#3fb6d2', shallow3: '#2f9dbb', shallowHi: '#8ee9f7',
    foam: '#90e0ef', foam2: '#caf0f8',
    sand: '#f4d58d', sand2: '#e8c479', sand3: '#e09f3e', sandDark: '#b3762c',
    grass: '#386641', grass2: '#6a994e', grass3: '#a7c957', grass4: '#2f5738',
    cliff: '#6c757d', cliff2: '#495057', cliff3: '#343a40', cliffHi: '#adb5bd',
    wood: '#8b5a2b', wood2: '#5c3a21', wood3: '#b07a45', wood4: '#a9743f',
    stone: '#8d99ae', stone2: '#6c757d', stone3: '#5a6472',
    gold: '#f9c74f', gold2: '#ffd166', gold3: '#e09f3e',
    white: '#fdf6e3', red: '#a4161a', red2: '#6a040f',
    ink: '#0a141b', sky: '#90e0ef', pad: '#1b263b', teal: '#2a9d8f',
    skin: '#f1c9a5', skin2: '#c99a72', dark: '#2b2118', high: '#4a7a4d',
    path: '#c79a5d', path2: '#a87c46', path3: '#b98d55',
    rock: '#6d675e', rockHi: '#807a6e', rockLow: '#585349',
    rockCrack: '#3d454d', rockCrackHi: '#48525a', rockMoss: '#2f4f33', rockMoss2: '#4d6b3f',
    shoreEdge: '#d9a95c', shoreEdge2: '#b3762c', fringe: '#f4d58d'
  };

  /* ============ REGIONAL BIOME PALETTES ============ */
  var REGIONS = ['shore', 'ancient', 'wilds', 'roar', 'frost'];
  var PALS = {
    shore: {
      deep: '#0077b6', deep2: '#0096c7', deep3: '#005f8f', deepCrest: '#48cae4',
      shallow: '#48cae4', shallow2: '#90e0ef', shallow3: '#0096c7', shallowHi: '#caf0f8',
      foam: '#ffffff', foam2: '#e8fbff',
      sand: '#fff3b0', sand2: '#f4e19a', sand3: '#f4d58d', sandDark: '#c9a86a',
      grass: '#70e000', grass2: '#38b000', grass3: '#a7ff4f', grass4: '#2d8f00', high: '#4fbf00',
      cliff: '#ced4da', cliff2: '#adb5bd', cliff3: '#8d99ae', cliffHi: '#f1f3f5',
      rock: '#d7cdbb', rockHi: '#f1f3f5', rockLow: '#b0a998', rockCrack: '#8a8272',
      rockCrackHi: '#a8a090', rockMoss: '#5c8a2a', rockMoss2: '#70a838',
      stone: '#ced4da', stone2: '#adb5bd', stone3: '#8d99ae',
      path: '#f4d58d', path2: '#e8c479', path3: '#d9a95c',
      shoreEdge: '#fff3b0', shoreEdge2: '#e8c479', fringe: '#fff3b0'
    },
    ancient: {
      deep: '#184e77', deep2: '#1e6091', deep3: '#123c5c', deepCrest: '#2f83ad',
      shallow: '#34a0a4', shallow2: '#52b69a', shallow3: '#2a7f83', shallowHi: '#9be4d8',
      foam: '#d8f3ec', foam2: '#eafcf5',
      sand: '#e09f3e', sand2: '#d99a3b', sand3: '#f4d58d', sandDark: '#b3762c',
      grass: '#2d6a4f', grass2: '#40916c', grass3: '#52b788', grass4: '#1f5138', high: '#245c43',
      cliff: '#52796f', cliff2: '#3f5f57', cliff3: '#354f52', cliffHi: '#84a98c',
      rock: '#5f7568', rockHi: '#7d9285', rockLow: '#4a5c52', rockCrack: '#354f52',
      rockCrackHi: '#43625a', rockMoss: '#386641', rockMoss2: '#52b788',
      stone: '#7c8f83', stone2: '#5c7266', stone3: '#354f52',
      path: '#c79a5d', path2: '#a87c46', path3: '#b98d55',
      shoreEdge: '#d9a95c', shoreEdge2: '#b3762c', fringe: '#f4d58d'
    },
    wilds: {
      deep: '#1b263b', deep2: '#2b3a4a', deep3: '#141c2b', deepCrest: '#3d5a5b',
      shallow: '#3d5a5b', shallow2: '#4e6b68', shallow3: '#2f4749', shallowHi: '#8fa9a4',
      foam: '#a9b6bd', foam2: '#c2ccd1',
      sand: '#8a817c', sand2: '#7a716b', sand3: '#6c6861', sandDark: '#4f4a45',
      grass: '#4a4e36', grass2: '#5c5346', grass3: '#6e6a4a', grass4: '#37392a', high: '#3f4430',
      cliff: '#343a40', cliff2: '#495057', cliff3: '#2b2d42', cliffHi: '#6c757d',
      rock: '#3a3f45', rockHi: '#525a61', rockLow: '#2b3036', rockCrack: '#1f2429',
      rockCrackHi: '#3d444a', rockMoss: '#464b3a', rockMoss2: '#5c5f47',
      stone: '#495057', stone2: '#343a40', stone3: '#2b2d42',
      path: '#6c6861', path2: '#585450', path3: '#7a716b',
      shoreEdge: '#6c6861', shoreEdge2: '#4f4a45', fringe: '#8a817c'
    },
    roar: {
      deep: '#1a1423', deep2: '#2b192e', deep3: '#120d18', deepCrest: '#e85d04',
      shallow: '#3a2022', shallow2: '#54282a', shallow3: '#2a1719', shallowHi: '#ffba08',
      foam: '#b0897a', foam2: '#d8a98f',
      sand: '#212529', sand2: '#2a2d31', sand3: '#343a40', sandDark: '#161a1d',
      grass: '#242629', grass2: '#343a40', grass3: '#4a3a2a', grass4: '#161a1d', high: '#2b2d32',
      cliff: '#161a1d', cliff2: '#2b2d42', cliff3: '#0d1013', cliffHi: '#3d4046',
      rock: '#22252a', rockHi: '#383c42', rockLow: '#15181b', rockCrack: '#d00000',
      rockCrackHi: '#e85d04', rockMoss: '#3a2a1e', rockMoss2: '#5c3a21',
      stone: '#2b2d42', stone2: '#1f212b', stone3: '#161a1d',
      path: '#343a40', path2: '#212529', path3: '#4a4f57',
      shoreEdge: '#212529', shoreEdge2: '#161a1d', fringe: '#343a40'
    }
  };

  /* the Frozen Frontier: glacial indigo-teal sea, packed snow, blue-grey rock, ice-rimed shores */
  PALS.frost = {
    deep: '#0e293d', deep2: '#18425e', deep3: '#0a1e2e', deepCrest: '#8ae0ea',
    shallow: '#296482', shallow2: '#4a96b0', shallow3: '#1c4c68', shallowHi: '#e8ffff',
    foam: '#ffffff', foam2: '#d8f4ff',
    sand: '#e4eef8', sand2: '#cfe0ee', sand3: '#f6fbff', sandDark: '#8aa6c0',
    grass: '#c4d8e6', grass2: '#a6c0d4', grass3: '#e0eef8', grass4: '#7c9bb4', high: '#b2cade',
    cliff: '#58788f', cliff2: '#425e74', cliff3: '#304658', cliffHi: '#bfe0f0',
    rock: '#6b8196', rockHi: '#a8c4d8', rockLow: '#4a6074', rockCrack: '#2e4254',
    rockCrackHi: '#8ab0c8', rockMoss: '#7aa8b0', rockMoss2: '#a0d0d4',
    stone: '#8aa0b4', stone2: '#6a8098', stone3: '#4a6076',
    path: '#a8bccc', path2: '#8aa0b4', path3: '#6a8098',
    shoreEdge: '#dff4ff', shoreEdge2: '#9fd8e6', fringe: '#f4fbff'
  };

  function withPal(pal, fn) {
    var old = {};
    Object.keys(pal).forEach(function (k) { old[k] = P[k]; P[k] = pal[k]; });
    try { fn(); } finally { Object.keys(old).forEach(function (k) { P[k] = old[k]; }); }
  }

  /* open-ocean colours, blended smoothly by region weight */
  var OCEAN = {
    shore: { deep: '#0077b6', deep2: '#0096c7', crest: '#48cae4', shallow: '#48cae4', shallow2: '#90e0ef' },
    ancient: { deep: '#184e77', deep2: '#1e6091', crest: '#34a0a4', shallow: '#34a0a4', shallow2: '#52b69a' },
    wilds: { deep: '#1b263b', deep2: '#2b3a4a', crest: '#3d5a5b', shallow: '#3d5a5b', shallow2: '#778da9' },
    roar: { deep: '#1a1423', deep2: '#2b192e', crest: '#e85d04', shallow: '#4a2427', shallow2: '#8a4a3a' },
    frost: { deep: '#0e293d', deep2: '#18425e', crest: '#8ae0ea', shallow: '#296482', shallow2: '#4a96b0' }
  };
  function hexRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  var OCEAN_RGB = {};
  REGIONS.forEach(function (rg) {
    OCEAN_RGB[rg] = {};
    Object.keys(OCEAN[rg]).forEach(function (k) { OCEAN_RGB[rg][k] = hexRgb(OCEAN[rg][k]); });
  });
  function ocean(weights) {
    var out = {}, keys = ['deep', 'deep2', 'crest', 'shallow', 'shallow2'];
    for (var q = 0; q < keys.length; q++) {
      var k = keys[q], r = 0, g = 0, b = 0;
      for (var i = 0; i < REGIONS.length; i++) {
        var c = OCEAN_RGB[REGIONS[i]][k], w = weights ? (weights[i] || 0) : (i === 1 ? 1 : 0);
        r += c[0] * w; g += c[1] * w; b += c[2] * w;
      }
      out[k] = 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
    }
    return out;
  }

  var FONT_W = 5, FONT_H = 7, SPACING = 6;
  var GLYPHS = {
    A: [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11], B: [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
    C: [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E], D: [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
    E: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F], F: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
    G: [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F], H: [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    I: [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E], J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C],
    K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
    M: [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
    O: [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], P: [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
    Q: [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D], R: [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
    S: [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E], T: [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
    U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
    W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11], X: [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
    Y: [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04], Z: [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
    '0': [0x0E, 0x13, 0x15, 0x15, 0x15, 0x19, 0x0E], '1': [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
    '2': [0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F], '3': [0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E],
    '4': [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02], '5': [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
    '6': [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E], '7': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
    '8': [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E], '9': [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
    ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 0x06, 0x06], ',': [0, 0, 0, 0, 0x06, 0x06, 0x08],
    '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04], '?': [0x0E, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
    ':': [0, 0x06, 0x06, 0, 0x06, 0x06, 0], ';': [0, 0x06, 0x06, 0, 0x06, 0x06, 0x08],
    "'": [0x04, 0x04, 0, 0, 0, 0, 0], '"': [0x0A, 0x0A, 0, 0, 0, 0, 0],
    '-': [0, 0, 0, 0x1F, 0, 0, 0], '+': [0, 0x04, 0x04, 0x1F, 0x04, 0x04, 0],
    '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10], '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
    ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08], '%': [0x19, 0x1A, 0x02, 0x04, 0x08, 0x0B, 0x13],
    '*': [0, 0x15, 0x0E, 0x1F, 0x0E, 0x15, 0], '#': [0x0A, 0x0A, 0x1F, 0x0A, 0x1F, 0x0A, 0x0A],
    '<': [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02], '>': [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
    '=': [0, 0, 0x1F, 0, 0x1F, 0, 0], '_': [0, 0, 0, 0, 0, 0, 0x1F], '&': [0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D],
    '$': [0x04, 0x0F, 0x14, 0x0E, 0x05, 0x1E, 0x04], 'x': [0, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0],
    '[': [0x0E, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0E], ']': [0x0E, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0E]
  };

  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return c;
  }
  function gc(c) { var x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x; }
  function R(c, col, x, y, w, h) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(c, col, x, y) { R(c, col, x, y, 1, 1); }
  function ell(c, col, cx, cy, rx, ry) {
    for (var y = -ry; y <= ry; y++) {
      var t = 1 - (y * y) / (ry * ry);
      if (t < 0) continue;
      var w = Math.round(rx * Math.sqrt(t));
      R(c, col, cx - w, cy + y, w * 2 + 1, 1);
    }
  }
  function ellOutline(c, col, cx, cy, rx, ry) {
    var prev = null;
    for (var y = -ry; y <= ry; y++) {
      var t = 1 - (y * y) / (ry * ry);
      if (t < 0) continue;
      var w = Math.round(rx * Math.sqrt(t));
      if (prev !== null && w > prev) R(c, col, cx - w, cy + y, prev - w, 1), R(c, col, cx + w - (prev - w) + 1, cy + y, prev - w - 1, 1);
      if (y === -ry || y === ry) R(c, col, cx - w, cy + y, w * 2 + 1, 1);
      prev = w;
    }
  }
  function dith(c, x, y, w, h, col, step, off) {
    c.fillStyle = col;
    step = step || 2; off = off || 0;
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) {
        if (((i + j + off) % step) === 0) c.fillRect(x + i, y + j, 1, 1);
      }
    }
  }
  function rnd(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function mirror(src) {
    var c = cv(src.width, src.height), x = gc(c);
    x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  }
  function outlineRect(c, x, y, w, h, col) {
    R(c, col, x, y, w, 1); R(c, col, x, y + h - 1, w, 1);
    R(c, col, x, y, 1, h); R(c, col, x + w - 1, y, 1, h);
  }
  function crisp(big, w, h, s) {
    var out = cv(w, h), o = gc(out);
    o.imageSmoothingEnabled = false;
    o.drawImage(big, 0, 0, big.width, big.height, 0, 0, w, h);
    return out;
  }

  /* ============ TILES ============ */
  var T = {};
  var WATERPAT = {};
  var TILES_R = {}, FOAM_R = {}, SHORE_R = {}, FRINGE_R = {};
  function mk(fn) { var c = cv(16, 16); fn(gc(c), c); return c; }

  function waterFrame(f, shallow, v) {
    var r = rnd(91 + v * 37 + (shallow ? 500 : 0));
    return mk(function (c) {
      var i, x, y, xx, yy;
      if (shallow) {
        R(c, P.shallow, 0, 0, 16, 16);
        for (i = 0; i < 3; i++) {
          yy = (i * 5 + f * 2 + Math.floor(r() * 3) + 1) % 14;
          xx = (i * 6 + f * 4 + Math.floor(r() * 4)) % 11;
          R(c, P.shallow2, xx, yy, 3, 1);
          R(c, P.shallowHi, xx + 1, yy, 1, 1);
        }
        R(c, P.shallow3, (f * 7 + Math.floor(r() * 9)) % 13, (f * 5 + Math.floor(r() * 9)) % 14, 3, 1);
        R(c, P.foam2, (f * 6 + Math.floor(r() * 10)) % 13, (f * 4 + Math.floor(r() * 10)) % 13, 1, 1);
      } else {
        R(c, P.deep, 0, 0, 16, 16);
        for (i = 0; i < 3; i++) {
          y = (i * 6 + f * 2 + Math.floor(r() * 3) + 1) % 14;
          x = (i * 5 + f * 3 + Math.floor(r() * 4)) % 11;
          R(c, P.deep2, x, y, 4, 1);
          R(c, P.deep2, x + 5, y + 1, 3, 1);
          R(c, P.deepCrest, x + 1, y, 2, 1);
          R(c, P.deep3, x, y + 1, 1, 1);
        }
        R(c, P.deep2, (f * 7 + Math.floor(r() * 12)) % 15, (f * 5 + Math.floor(r() * 12)) % 13, 1, 1);
        R(c, P.shallow, (f * 11 + Math.floor(r() * 12)) % 14, (f * 13 + Math.floor(r() * 12)) % 13, 1, 1);
      }
    });
  }
  function mkSand(v) {
    return mk(function (c) {
      R(c, P.sand, 0, 0, 16, 16);
      var r = rnd(900 + v * 31);
      dith(c, 0, 0, 16, 16, P.sand2, 5, v);
      for (var i = 0; i < 5; i++) {
        var x = Math.floor(r() * 15), y = Math.floor(r() * 15);
        PX(c, P.sand3, x, y);
        if (r() > 0.6) PX(c, P.sand2, x + 1, y);
      }
      if (v === 1) { R(c, P.white, 11, 4, 2, 1); R(c, P.sand3, 12, 5, 1, 1); }
      if (v === 2) { R(c, P.grass2, 3, 12, 1, 2); PX(c, P.grass3, 3, 11); }
      dith(c, 0, 15, 16, 1, P.sand2, 2, 1);
    });
  }
  function mkGrass(v, high) {
    return mk(function (c) {
      var base = high ? P.high : P.grass;
      R(c, base, 0, 0, 16, 16);
      dith(c, 0, 0, 16, 16, high ? P.grass2 : P.grass2, 4, v);
      var r = rnd(400 + v * 77 + (high ? 13 : 0));
      var blades = high ? 10 : 7;
      for (var i = 0; i < blades; i++) {
        var x = Math.floor(r() * 15), y = 2 + Math.floor(r() * 13);
        PX(c, high ? P.grass3 : P.grass2, x, y);
        if (r() > 0.45) PX(c, high ? P.grass3 : P.grass3, x, y - 1);
        if (r() > 0.8) PX(c, P.grass3, x, y - 2);
      }
      if (high) { R(c, 'rgba(202,240,248,.06)', 0, 0, 16, 2); }
      if (v === 2) { R(c, P.gold2, 12, 5, 1, 1); PX(c, P.white, 11, 6); }
      if (v === 1) { PX(c, P.white, 4, 9); PX(c, P.gold3, 5, 10); }
      if (v === 0 && !high) { R(c, P.grass2, 4, 10, 2, 1); }
    });
  }
  function mkPath(v) {
    return mk(function (c) {
      R(c, P.path, 0, 0, 16, 16);
      dith(c, 0, 0, 16, 16, P.path2, 3, v);
      var r = rnd(77 + v * 19);
      for (var i = 0; i < 6; i++) {
        var x = Math.floor(r() * 15), y = Math.floor(r() * 15);
        PX(c, P.sand, x, y);
        PX(c, P.sand2, x + 1, y);
      }
      if (v) { R(c, P.path3, 3, 7, 6, 2); R(c, P.path2, 3, 9, 6, 1); }
    });
  }
  function rockTile(c, v, rim) {
    var r = rnd(310 + v * 131);
    R(c, P.rock, 0, 0, 16, 16);
    for (var i = 0; i < 9; i++) {
      var bx = Math.floor(r() * 12), by = Math.floor(r() * 12);
      var bw = 2 + Math.floor(r() * 4), bh = 1 + Math.floor(r() * 3);
      R(c, i % 3 === 0 ? P.rockHi : P.rockLow, bx, by, bw, bh);
    }
    for (var k = 0; k < 3; k++) {
      var x = Math.floor(r() * 13), y = Math.floor(r() * 10);
      var len = 3 + Math.floor(r() * 4);
      for (var s = 0; s < len; s++) {
        PX(c, P.rockCrack, (x + (r() > 0.6 ? 1 : 0)) % 16, (y + s) % 16);
        if (r() > 0.65) PX(c, P.rockCrackHi, (x + 2) % 16, (y + s) % 16);
      }
    }
    for (var h = 0; h < 6; h++) PX(c, P.rockHi, Math.floor(r() * 16), Math.floor(r() * 14));
    R(c, 'rgba(10,20,27,.26)', 0, 14, 16, 2);
    if (rim) {
      R(c, P.rockMoss, 0, 0, 16, 3);
      dith(c, 0, 0, 16, 3, P.rockMoss2, 2, v);
      PX(c, P.grass3, 4 + v * 3, 1);
      R(c, 'rgba(10,20,27,.35)', 0, 3, 16, 2);
    }
    if (v % 2 === 0) { R(c, P.rockMoss, 11 + (v % 3), rim ? 4 : 1, 3, 2); PX(c, P.rockMoss2, 12, rim ? 4 : 1); }
  }
  function mkCliff(v) { return mk(function (c) { rockTile(c, v, true); }); }
  function mkCliffBody(v) { return mk(function (c) { rockTile(c, v, false); }); }
  function mkCliffFace(v) {
    return mk(function (c) {
      rockTile(c, v, false);
      R(c, P.rockLow, 0, 13, 16, 2);
      R(c, 'rgba(10,20,27,.45)', 0, 15, 16, 1);
      R(c, P.rockHi, 0, 0, 16, 1);
    });
  }
  function mkDock(v) {
    return mk(function (c) {
      /* broad deck planks, dark seams, no repeating side rails */
      R(c, '#8a5a30', 0, 0, 16, 16);
      var r = rnd(140 + v * 37);
      for (var y = 0; y < 16; y += 5) {
        R(c, (y / 5) % 2 ? '#a9743f' : '#9a6738', 0, y, 16, 4);
        R(c, '#7a4a26', 0, y + 4, 16, 1);
        R(c, '#c8935a', 0, y, 16, 1);
        /* butt joints and nails */
        var jx = Math.floor(r() * 12) + 2;
        R(c, '#5c3a21', jx, y, 1, 4);
        PX(c, '#3d2412', jx - 2, y + 2);
        PX(c, '#3d2412', jx + 2, y + 2);
        if (r() > 0.6) R(c, '#8a5a30', 1 + Math.floor(r() * 10), y + 2, 3, 1);
      }
      dith(c, 0, 0, 16, 16, '#7a4a26', 2);
      R(c, '#5c3a21', 0, 15, 16, 1);
      if (v === 1) { PX(c, '#c9a227', 4, 8); PX(c, '#c9a227', 4, 9); }
    });
  }
  function mkBridge() {
    return mk(function (c) {
      R(c, P.wood2, 0, 0, 16, 16);
      R(c, P.wood3, 2, 0, 12, 16);
      for (var y = 0; y < 16; y += 4) { R(c, P.wood, 2, y, 12, 3); R(c, P.wood2, 2, y + 3, 12, 1); }
      R(c, P.gold3, 0, 0, 1, 16); R(c, P.gold3, 15, 0, 1, 16);
      R(c, P.wood2, 0, 0, 1, 16); R(c, P.wood2, 15, 0, 1, 16);
    });
  }
  function mkStone(v) {
    return mk(function (c) {
      R(c, P.stone, 0, 0, 16, 16);
      dith(c, 0, 0, 16, 16, P.stone2, 4, v);
      R(c, P.stone2, 0, 0, 16, 1); R(c, P.stone2, 0, 8, 16, 1);
      R(c, P.stone2, 5, 1, 1, 7); R(c, P.stone2, 11, 9, 1, 7);
      R(c, P.stone3, 8, 12, 4, 1);
      if (v === 1) { R(c, P.grass2, 1, 1, 3, 2); PX(c, P.grass3, 2, 1); }
    });
  }
  function mkCave(v) {
    return mk(function (c) {
      R(c, '#262a33', 0, 0, 16, 16);
      dith(c, 0, 0, 16, 16, '#30353f', 3, v);
      var r = rnd(55 + v);
      for (var i = 0; i < 6; i++) {
        var x = Math.floor(r() * 14), y = Math.floor(r() * 14);
        PX(c, '#3a3f52', x, y);
        if (r() > 0.5) PX(c, '#1c1f27', x + 1, y + 1);
      }
      if (v % 2 === 0) {
        R(c, '#4a3a24', 2, 2, 5, 2);
        R(c, '#5c3a21', 3, 3, 3, 1);
      } else {
        R(c, '#3d2b1c', 9, 10, 5, 2);
        R(c, '#5c3a21', 10, 11, 3, 1);
      }
      R(c, 'rgba(202,240,248,.10)', 0, 0, 16, 2);
    });
  }
  function mkRamp() {
    return mk(function (c) {
      R(c, P.wood2, 0, 0, 16, 16);
      for (var y = 0; y < 16; y += 4) {
        R(c, y % 8 === 0 ? P.wood3 : P.wood4, 1, y, 14, 3);
        R(c, P.wood2, 1, y + 3, 14, 1);
      }
      R(c, P.gold3, 0, 0, 1, 16); R(c, P.gold3, 15, 0, 1, 16);
    });
  }
  function mkRockTile() {
    return mk(function (c) {
      R(c, P.cliff2, 0, 0, 16, 16);
      dith(c, 0, 0, 16, 16, P.cliff, 3, 1);
      ell(c, P.cliff, 8, 8, 7, 6);
      R(c, P.cliffHi, 4, 3, 5, 1);
      R(c, P.cliff3, 3, 12, 10, 2);
    });
  }
  function mkHiShallow() {
    return mk(function (c) {
      c.fillStyle = P.sand;
      c.globalAlpha = 0.36;
      for (var i = 0; i < 16; i++) for (var j = 0; j < 16; j++) {
        if ((i * 3 + j * 5) % 7 < 2) c.fillRect(i, j, 1, 1);
      }
      c.globalAlpha = 0.5; c.fillStyle = P.sand3;
      for (var k = 0; k < 5; k++) c.fillRect((k * 5 + 2) % 13, (k * 7 + 3) % 13, 3, 1);
      c.globalAlpha = 0.6; c.fillStyle = P.foam2;
      c.fillRect(4, 5, 2, 1); c.fillRect(11, 10, 2, 1);
      c.globalAlpha = 1;
    });
  }

  /* alpha-only water ripple, tinted at draw time so oceans blend between regions */
  function waterPattern(f, shallow, v) {
    var r = rnd(591 + v * 41 + (shallow ? 300 : 0));
    return mk(function (c) {
      var i, x, y;
      if (shallow) {
        for (i = 0; i < 4; i++) {
          y = (i * 4 + f * 2 + Math.floor(r() * 3) + 1) % 14;
          x = (i * 6 + f * 4 + Math.floor(r() * 4)) % 11;
          R(c, 'rgba(255,255,255,.30)', x, y, 3, 1);
          PX(c, 'rgba(255,255,255,.55)', x + 1, y);
          R(c, 'rgba(0,0,0,.07)', x, y + 2, 4, 1);
        }
        R(c, 'rgba(255,255,255,.42)', (f * 6 + Math.floor(r() * 10)) % 13, (f * 4 + Math.floor(r() * 10)) % 13, 1, 1);
      } else {
        for (i = 0; i < 3; i++) {
          y = (i * 6 + f * 2 + Math.floor(r() * 3) + 1) % 14;
          x = (i * 5 + f * 3 + Math.floor(r() * 4)) % 11;
          R(c, 'rgba(255,255,255,.16)', x, y, 4, 1);
          R(c, 'rgba(255,255,255,.30)', x + 1, y, 2, 1);
          R(c, 'rgba(0,0,0,.14)', x, y + 1, 1, 1);
        }
        PX(c, 'rgba(255,255,255,.26)', (f * 7 + Math.floor(r() * 12)) % 15, (f * 5 + Math.floor(r() * 12)) % 13);
      }
    });
  }

  var SHORE = [];
  function buildShore(target) {
    var arr = target || SHORE;
    arr.length = 0;
    for (var m = 0; m < 16; m++) {
      arr.push(mk(function (c) {
        var i;
        /* 1px dark shoreline outline on the water side, then a thick sand lip */
        if (m & 1) for (i = 0; i < 16; i++) {
          R(c, '#3a2a18', i, 0, 1, 1);
          R(c, P.shoreEdge, i, 1, 1, 2);
          if ((i + m) % 2 === 0) PX(c, P.shoreEdge2, i, 3);
          if ((i + m) % 5 === 0) PX(c, P.fringe, i, 1);
        }
        if (m & 4) for (i = 0; i < 16; i++) {
          R(c, '#3a2a18', i, 15, 1, 1);
          R(c, P.shoreEdge, i, 13, 1, 2);
          if ((i + m) % 2 === 1) PX(c, P.shoreEdge2, i, 12);
        }
        if (m & 2) for (i = 0; i < 16; i++) {
          R(c, '#3a2a18', 15, i, 1, 1);
          R(c, P.shoreEdge, 13, i, 2, 1);
          if ((i + m) % 2 === 0) PX(c, P.shoreEdge2, 12, i);
        }
        if (m & 8) for (i = 0; i < 16; i++) {
          R(c, '#3a2a18', 0, i, 1, 1);
          R(c, P.shoreEdge, 1, i, 2, 1);
          if ((i + m) % 2 === 1) PX(c, P.shoreEdge2, 3, i);
        }
      }));
    }
  }
  var FRINGE = [];
  function buildFringe(target) {
    var arr = target || FRINGE;
    arr.length = 0;
    for (var m = 0; m < 16; m++) {
      arr.push(mk(function (c) {
        var i, d;
        /* serrated grass lip with a cast pixel shadow onto the sand */
        if (m & 1) for (i = 0; i < 16; i++) {
          d = 2 + ((i + m) % 3 === 0 ? 1 : 0);
          R(c, P.grass, i, 0, 1, d);
          R(c, P.grass2, i, 0, 1, 1);
          PX(c, P.sandDark, i, d);
          if ((i + m) % 4 === 0) PX(c, P.grass3, i, 1);
        }
        if (m & 4) for (i = 0; i < 16; i++) {
          d = 2 + ((i + m) % 3 === 0 ? 1 : 0);
          R(c, P.grass, i, 16 - d, 1, d);
          R(c, P.grass2, i, 15, 1, 1);
          PX(c, P.sandDark, i, 15 - d);
          if ((i + m) % 4 === 0) PX(c, P.grass3, i, 14);
        }
        if (m & 2) for (i = 0; i < 16; i++) {
          d = 2 + ((i + m) % 3 === 0 ? 1 : 0);
          R(c, P.grass, 16 - d, i, d, 1);
          R(c, P.grass2, 15, i, 1, 1);
          PX(c, P.sandDark, 15 - d, i);
          if ((i + m) % 4 === 0) PX(c, P.grass3, 14, i);
        }
        if (m & 8) for (i = 0; i < 16; i++) {
          d = 2 + ((i + m) % 3 === 0 ? 1 : 0);
          R(c, P.grass, 0, i, d, 1);
          R(c, P.grass2, 0, i, 1, 1);
          PX(c, P.sandDark, d, i);
          if ((i + m) % 4 === 0) PX(c, P.grass3, 1, i);
        }
      }));
    }
  }
  /* foam overlay: 16 masks x 4 frames, mask bits N=1 E=2 S=4 W=8 */
  var FOAM = [];
  function buildFoam(target) {
    var out = target || FOAM;
    if (target) target.length = 0;
    for (var f = 0; f < 4; f++) {
      var row = [];
      for (var m = 0; m < 16; m++) {
        row.push(mk(function (c) {
          var j;
          if (m & 1) for (j = 0; j < 16; j++) {
            R(c, P.white, j, 0, 1, 2);
            R(c, P.foam2, j, 2, 1, 2);
            if ((j + f * 2) % 3 === 0) PX(c, P.foam, j, 4);
            if ((j + f) % 5 === 0) PX(c, P.foam, j, 5);
          }
          if (m & 4) for (j = 0; j < 16; j++) {
            R(c, P.white, j, 14, 1, 2);
            R(c, P.foam2, j, 12, 1, 2);
            if ((j + f) % 3 === 0) PX(c, P.foam, j, 11);
            if ((j + f * 2) % 5 === 0) PX(c, P.foam, j, 10);
          }
          if (m & 2) for (j = 0; j < 16; j++) {
            R(c, P.white, 14, j, 2, 1);
            R(c, P.foam2, 12, j, 2, 1);
            if ((j + f) % 3 === 0) PX(c, P.foam, 11, j);
            if ((j + f * 2) % 5 === 0) PX(c, P.foam, 10, j);
          }
          if (m & 8) for (j = 0; j < 16; j++) {
            R(c, P.white, 0, j, 2, 1);
            R(c, P.foam2, 2, j, 2, 1);
            if ((j + f * 2) % 3 === 0) PX(c, P.foam, 4, j);
            if ((j + f) % 5 === 0) PX(c, P.foam, 5, j);
          }
          if (m === 0 && f < 2) {
            R(c, P.foam2, (f * 6 + 3) % 14, (f * 5 + 6) % 14, 2, 1);
            PX(c, P.foam, (f * 8 + 9) % 14, (f * 7 + 2) % 14);
          }
        }));
      }
      out.push(row);
    }
  }

  /* water-depth edge: foam lip and shallowing gradient where deep water meets a sandbar.
     Drawn on the DEEP tile; mask bits N=1 E=2 S=4 W=8 mean that neighbour is shallow. */
  var WATER_EDGE = [];
  function buildWaterEdge() {
    for (var f = 0; f < 2; f++) {
      var row = [];
      for (var m = 0; m < 16; m++) {
        row.push(mk(function (c) {
          var i;
          if (m & 1) for (i = 0; i < 16; i++) {
            R(c, 'rgba(202,240,248,.42)', i, 0, 1, 1);
            if ((i + f) % 2 === 0) R(c, P.foam2, i, 0, 1, 1);
            if ((i + f * 2) % 2 === 0) PX(c, P.shallowHi, i, 1);
            if ((i + f) % 3 === 0) R(c, P.shallowHi, i, 2, 1, 1);
            if ((i + f * 3) % 4 === 0) R(c, P.shallow2, i, 3, 1, 1);
            if ((i + f) % 6 === 0) PX(c, P.foam, i, 1);
          }
          if (m & 4) for (i = 0; i < 16; i++) {
            R(c, 'rgba(202,240,248,.42)', i, 15, 1, 1);
            if ((i + f) % 2 === 0) R(c, P.foam2, i, 15, 1, 1);
            if ((i + f * 2) % 2 === 0) PX(c, P.shallowHi, i, 14);
            if ((i + f) % 3 === 0) R(c, P.shallowHi, i, 13, 1, 1);
            if ((i + f * 3) % 4 === 0) R(c, P.shallow2, i, 12, 1, 1);
            if ((i + f) % 6 === 0) PX(c, P.foam, i, 14);
          }
          if (m & 2) for (i = 0; i < 16; i++) {
            R(c, 'rgba(202,240,248,.42)', 15, i, 1, 1);
            if ((i + f) % 2 === 0) R(c, P.foam2, 15, i, 1, 1);
            if ((i + f * 2) % 2 === 0) PX(c, P.shallowHi, 14, i);
            if ((i + f) % 3 === 0) R(c, P.shallowHi, 13, i, 1, 1);
            if ((i + f * 3) % 4 === 0) R(c, P.shallow2, 12, i, 1, 1);
            if ((i + f) % 6 === 0) PX(c, P.foam, 14, i);
          }
          if (m & 8) for (i = 0; i < 16; i++) {
            R(c, 'rgba(202,240,248,.42)', 0, i, 1, 1);
            if ((i + f) % 2 === 0) R(c, P.foam2, 0, i, 1, 1);
            if ((i + f * 2) % 2 === 0) PX(c, P.shallowHi, 1, i);
            if ((i + f) % 3 === 0) R(c, P.shallowHi, 2, i, 1, 1);
            if ((i + f * 3) % 4 === 0) R(c, P.shallow2, 3, i, 1, 1);
            if ((i + f) % 6 === 0) PX(c, P.foam, 1, i);
          }
        }));
      }
      WATER_EDGE.push(row);
    }
  }

  function mkLava(v) {
    return mk(function (c) {
      var r = rnd(700 + v * 57);
      R(c, '#2b1108', 0, 0, 16, 16);
      for (var i = 0; i < 26; i++) PX(c, r() > 0.5 ? '#3d1a0c' : '#4d220e', Math.floor(r() * 16), Math.floor(r() * 16));
      for (var k = 0; k < 4; k++) {
        var x = Math.floor(r() * 12), y = Math.floor(r() * 12);
        R(c, '#241009', x, y, 3 + Math.floor(r() * 4), 2);
      }
      var cx2 = 2 + Math.floor(r() * 9), cy2 = 2 + Math.floor(r() * 9);
      for (var s = 0; s < 7; s++) {
        var yy = (cy2 + Math.floor(r() * 3)) % 15;
        R(c, '#c1440e', (cx2 + s + v) % 15, yy, 2, 1);
        PX(c, '#f77f00', (cx2 + s + v + 1) % 15, yy);
      }
      R(c, '#8a3208', (v * 5 + 3) % 12, (v * 7 + 4) % 13, 1, 1);
      R(c, 'rgba(10,8,6,.35)', 0, 14, 16, 2);
    });
  }

  /* ============ PROPS ============ */
  var PROP = {};
  function addProp(name, w, h, fn, ax, ay) {
    var c = cv(w, h);
    fn(gc(c), w, h, c);
    PROP[name] = { c: c, w: w, h: h, ax: ax === undefined ? w / 2 : ax, ay: ay === undefined ? h : ay };
    return PROP[name];
  }

  function palmSprite(sway) {
    return addProp('palm' + sway, 64, 68, function (c) {
      var bx = 26, by = 66;
      for (var i = 0; i < 35; i++) {
        var t = i / 34;
        var y = by - i;
        var x = bx + Math.round(Math.sin(t * 1.9) * 3 + t * t * 7) + (sway && i > 20 ? 2 : 0);
        R(c, P.wood2, x - 2, y, 6, 1);
        R(c, P.wood, x - 2, y, 3, 1);
        R(c, P.wood3, x + 3, y, 1, 1);
        if (i % 6 === 0) R(c, P.wood3, x - 1, y, 4, 1);
      }
      var tx = bx + Math.round(Math.sin(1.9) * 3 + 7);
      var ty = 29;
      ell(c, P.wood3, tx, ty + 1, 4, 2);
      var fr = [[-20, -3], [-16, -10], [-8, -17], [0, -18], [9, -15], [17, -9], [22, 0], [15, 7], [-4, 8], [-14, 4]];
      for (var k = 0; k < fr.length; k++) {
        var ex = tx + fr[k][0] + (sway ? 3 : 0), ey = ty + fr[k][1];
        var steps = 20;
        for (var s = 1; s <= steps; s++) {
          var x2 = Math.round(tx + (ex - tx) * s / steps);
          var y2 = Math.round(ty + (ey - ty) * s / steps + Math.sin(s / steps * Math.PI) * 4);
          R(c, k % 2 ? P.grass2 : P.grass, x2, y2, 2, 2);
          if (s % 2 === 0) { PX(c, P.grass3, x2, y2 - 1); PX(c, P.grass3, x2 + 2, y2); }
          if (s % 3 === 0) R(c, P.grass, x2, y2 + 2, 2, 1);
        }
        PX(c, P.grass3, ex, ey);
        PX(c, P.grass4, ex + 1, ey + 1);
      }
      R(c, P.dark, tx - 3, ty + 2, 3, 2);
      R(c, P.dark, tx + 3, ty + 3, 3, 2);
      R(c, P.wood2, tx + 1, ty + 1, 3, 3);
      R(c, P.wood2, bx - 3, 62, 8, 4);
      dith(c, bx - 3, 62, 8, 4, P.wood3, 2, 1);
    }, 32, 68);
  }

  function buildProps() {
    palmSprite(0); palmSprite(1);

    addProp('fern', 18, 14, function (c) {
      var arms = [[-8, -4], [-5, -9], [0, -10], [5, -9], [8, -4], [-6, 0], [6, 0]];
      for (var i = 0; i < arms.length; i++) {
        for (var s = 0; s < 5; s++) {
          var x = 9 + Math.round(arms[i][0] * s / 5), y = 13 + Math.round(arms[i][1] * s / 5);
          R(c, i % 2 ? P.grass : P.grass2, x, y, 1, 1);
          if (s > 1) R(c, P.grass3, x, y - 1, 1, 1);
        }
      }
      R(c, P.grass, 9, 11, 1, 3);
    }, 9, 14);

    addProp('bush', 20, 16, function (c) {
      ell(c, P.grass, 10, 9, 9, 6);
      ell(c, P.grass2, 10, 8, 7, 5);
      ell(c, P.grass3, 8, 5, 4, 2);
      R(c, P.grass4, 3, 12, 14, 2);
      if (Math.random() > 0.5) PX(c, P.gold2, 12, 7);
    }, 10, 16);

    addProp('barrel', 14, 16, function (c) {
      R(c, P.wood2, 2, 1, 10, 15);
      R(c, P.wood, 3, 2, 8, 13);
      R(c, P.wood3, 4, 2, 2, 13);
      R(c, P.wood2, 2, 5, 10, 2); R(c, P.wood2, 2, 11, 10, 2);
      ell(c, P.wood3, 7, 2, 4, 2);
      R(c, P.gold3, 6, 0, 2, 1);
    });

    addProp('crate', 14, 14, function (c) {
      R(c, P.wood2, 0, 0, 14, 14);
      R(c, P.wood, 1, 1, 12, 12);
      R(c, P.wood3, 1, 1, 12, 1);
      R(c, P.wood2, 1, 2, 1, 10); R(c, P.wood2, 12, 2, 1, 10);
      R(c, P.wood2, 1, 7, 12, 1);
      R(c, P.wood3, 2, 3, 3, 1);
    });

    addProp('timber', 26, 14, function (c) {
      for (var i = 0; i < 3; i++) {
        R(c, P.wood2, 1, 1 + i * 4, 24, 4);
        R(c, P.wood, 2, 1 + i * 4, 22, 2);
        R(c, P.wood3, 4, 2 + i * 4, 14, 1);
        R(c, P.wood3, 19, 1 + i * 4, 3, 2);
      }
    }, 13, 14);

    addProp('rock', 22, 16, function (c) {
      ell(c, P.cliff3, 11, 12, 10, 4);
      ell(c, P.cliff, 11, 9, 9, 6);
      ell(c, P.cliff2, 11, 10, 7, 4);
      R(c, P.cliffHi, 7, 4, 5, 2);
      R(c, P.cliffHi, 13, 5, 2, 1);
      R(c, P.grass2, 5, 7, 2, 1);
    }, 11, 16);

    addProp('boulder', 28, 22, function (c) {
      ell(c, P.cliff3, 14, 18, 13, 4);
      ell(c, P.cliff2, 14, 12, 12, 8);
      ell(c, P.cliff, 14, 11, 10, 6);
      R(c, P.cliffHi, 8, 5, 7, 2); R(c, P.cliffHi, 16, 6, 2, 1);
      R(c, P.cliff3, 10, 14, 8, 1);
      R(c, P.grass2, 6, 8, 3, 1); PX(c, P.grass3, 7, 7);
    }, 14, 22);

    addProp('log', 28, 14, function (c) {
      R(c, P.wood2, 0, 4, 28, 8);
      R(c, P.wood, 1, 5, 26, 6);
      R(c, P.wood3, 3, 6, 20, 2);
      ell(c, P.wood2, 3, 8, 3, 4);
      ell(c, P.wood3, 3, 8, 2, 3);
      R(c, P.grass2, 8, 6, 6, 1);
      PX(c, P.grass3, 10, 5);
    }, 14, 14);

    addProp('pillar', 18, 38, function (c) {
      R(c, P.cliff3, 2, 36, 14, 2);
      R(c, P.stone2, 3, 6, 12, 30);
      R(c, P.stone, 4, 7, 9, 28);
      R(c, P.stone2, 5, 10, 1, 22);
      R(c, P.stone3, 9, 12, 1, 3); R(c, P.stone3, 11, 20, 1, 4);
      R(c, P.grass2, 3, 6, 12, 3); PX(c, P.grass3, 5, 6); PX(c, P.grass, 12, 7);
      R(c, P.stone2, 3, 3, 12, 3); R(c, P.stone, 4, 4, 10, 1);
      R(c, P.grass2, 4, 4, 3, 1);
    }, 9, 38);

    addProp('ruinwall', 36, 24, function (c) {
      R(c, P.cliff3, 0, 22, 36, 2);
      R(c, P.stone2, 1, 8, 34, 15);
      R(c, P.stone, 2, 9, 32, 13);
      for (var i = 0; i < 4; i++) {
        R(c, P.stone2, 2 + i * 8, 9, 1, 12);
        R(c, P.stone2, 6 + i * 8, 16, 1, 5);
      }
      R(c, P.stone2, 2, 8, 32, 1);
      R(c, P.stone3, 10, 12, 5, 1);
      R(c, P.grass2, 1, 8, 34, 2); R(c, P.grass3, 6, 8, 4, 1);
      R(c, P.stone2, 24, 4, 8, 5); R(c, P.stone, 25, 5, 6, 3);
    }, 18, 24);

    addProp('monolith', 18, 42, function (c) {
      R(c, P.cliff3, 1, 40, 16, 2);
      R(c, P.stone2, 4, 4, 10, 36);
      R(c, P.stone, 5, 5, 7, 34);
      R(c, P.stone3, 6, 8, 1, 26);
      R(c, P.sky, 8, 12, 2, 1); R(c, P.sky, 9, 15, 2, 1); R(c, P.sky, 7, 20, 3, 1);
      R(c, P.sky, 9, 26, 2, 2); R(c, P.stone2, 7, 32, 4, 1);
      R(c, P.grass2, 4, 4, 10, 2);
      R(c, P.stone3, 8, 2, 2, 2);
    }, 9, 42);

    addProp('totem', 20, 34, function (c) {
      R(c, P.cliff3, 2, 32, 16, 2);
      R(c, P.wood2, 5, 4, 10, 28);
      R(c, P.wood, 6, 5, 8, 26);
      R(c, P.wood3, 7, 6, 2, 22);
      R(c, P.ink, 8, 9, 2, 2); R(c, P.ink, 12, 9, 2, 2);
      R(c, P.ink, 9, 13, 4, 2);
      R(c, P.gold3, 8, 13, 1, 1); R(c, P.gold3, 12, 13, 1, 1);
      R(c, P.red, 7, 17, 8, 2); R(c, P.gold2, 9, 18, 2, 1);
      R(c, P.sky, 8, 22, 1, 3); R(c, P.sky, 11, 22, 1, 3);
      R(c, P.wood2, 4, 1, 12, 4); R(c, P.wood3, 5, 2, 10, 2);
      R(c, P.grass2, 11, 2, 3, 1);
    }, 10, 34);

    addProp('shark', 24, 32, function (c) {
      R(c, P.cliff3, 2, 30, 20, 2);
      R(c, P.stone2, 3, 26, 18, 5); R(c, P.stone, 4, 27, 16, 3);
      R(c, P.stone2, 5, 6, 14, 21);
      R(c, P.stone, 6, 7, 12, 19);
      R(c, P.stone3, 7, 10, 3, 2); R(c, P.stone3, 14, 10, 3, 2);
      R(c, P.ink, 8, 13, 2, 2); R(c, P.ink, 14, 13, 2, 2);
      for (var i = 0; i < 5; i++) { R(c, P.white, 7 + i * 2, 20, 1, 3); R(c, P.stone3, 8 + i * 2, 20, 1, 3); }
      R(c, P.stone2, 4, 4, 16, 3); R(c, P.stone, 5, 5, 14, 1);
      R(c, P.stone2, 2, 8, 4, 10); R(c, P.stone2, 18, 8, 4, 10);
      R(c, P.grass2, 4, 4, 5, 1); PX(c, P.grass3, 6, 3);
      R(c, P.gold3, 11, 16, 2, 2);
    }, 12, 32);

    addProp('serpent', 20, 36, function (c) {
      R(c, P.cliff3, 1, 34, 18, 2);
      R(c, P.stone2, 6, 26, 10, 8);
      ell(c, P.stone2, 10, 24, 8, 7);
      ell(c, P.stone, 10, 23, 6, 5);
      R(c, P.stone2, 6, 18, 10, 6);
      ell(c, P.stone, 10, 19, 5, 3);
      R(c, P.ink, 8, 17, 2, 1); R(c, P.ink, 12, 17, 2, 1);
      R(c, P.red, 9, 21, 3, 1);
      R(c, P.stone2, 13, 24, 6, 2); R(c, P.stone, 15, 22, 5, 2);
      R(c, P.stone2, 4, 28, 5, 2);
      R(c, P.grass2, 5, 12, 3, 2); PX(c, P.grass3, 6, 11);
      R(c, P.sky, 6, 22, 1, 2); R(c, P.sky, 13, 22, 1, 2);
    }, 10, 36);

    addProp('altar', 30, 24, function (c) {
      R(c, P.cliff3, 1, 22, 28, 2);
      R(c, P.stone2, 3, 16, 24, 6);
      R(c, P.stone, 4, 8, 22, 8);
      R(c, P.stone2, 4, 14, 22, 2);
      R(c, P.stone3, 6, 10, 4, 1); R(c, P.stone3, 14, 12, 5, 1);
      R(c, P.sky, 8, 11, 1, 2); R(c, P.sky, 21, 10, 1, 3);
      R(c, P.gold3, 13, 6, 4, 2); R(c, P.gold2, 14, 5, 2, 1);
      R(c, P.grass2, 3, 8, 4, 1); PX(c, P.grass3, 5, 7);
      R(c, P.foam2, 14, 9, 2, 1);
    }, 15, 24);

    addProp('beacon', 16, 44, function (c) {
      R(c, P.wood2, 7, 12, 3, 31);
      R(c, P.wood3, 7, 12, 1, 31);
      R(c, P.wood2, 3, 42, 11, 2);
      R(c, P.wood2, 2, 20, 13, 2);
      R(c, P.wood2, 4, 12, 9, 2);
      R(c, P.gold3, 3, 6, 11, 7);
      R(c, P.gold2, 4, 7, 9, 5);
      R(c, P.white, 6, 8, 3, 3); R(c, P.gold2, 7, 9, 1, 1);
      R(c, P.red, 10, 1, 6, 4);
      R(c, P.red2, 10, 1, 6, 1);
      R(c, P.gold3, 12, 2, 2, 2);
    }, 8, 44);

    addProp('lantern', 12, 20, function (c) {
      R(c, P.wood2, 1, 0, 10, 2);
      R(c, P.wood2, 2, 2, 1, 5); R(c, P.wood2, 9, 2, 1, 5);
      R(c, P.gold3, 2, 7, 8, 8);
      R(c, P.gold2, 3, 8, 6, 6);
      R(c, P.white, 4, 9, 4, 4);
      R(c, P.gold2, 5, 10, 2, 2);
      R(c, P.gold3, 1, 15, 10, 2);
      R(c, P.wood2, 3, 17, 6, 1);
    }, 6, 20);

    addProp('bottle', 10, 12, function (c) {
      R(c, P.wood3, 4, 0, 2, 2);
      R(c, P.grass3, 3, 2, 4, 2);
      R(c, P.grass, 2, 4, 6, 7);
      R(c, P.grass3, 3, 5, 1, 5);
      R(c, P.white, 4, 6, 3, 3);
      R(c, P.red, 4, 7, 2, 1);
      R(c, P.foam2, 2, 10, 6, 1);
    }, 5, 12);

    addProp('skull', 12, 10, function (c) {
      ell(c, P.white, 6, 4, 4, 3);
      R(c, P.white, 3, 6, 6, 2);
      R(c, P.ink, 4, 4, 2, 2); R(c, P.ink, 7, 4, 2, 2);
      R(c, P.ink, 5, 7, 1, 1); PX(c, P.ink, 7, 7);
      R(c, P.white, 2, 8, 8, 1);
      R(c, P.sand2, 1, 9, 10, 1);
    }, 6, 10);

    addProp('bones', 16, 8, function (c) {
      R(c, P.white, 1, 4, 14, 2);
      R(c, P.white, 0, 3, 3, 4); R(c, P.white, 13, 3, 3, 4);
      R(c, P.sand2, 4, 6, 8, 1);
    }, 8, 8);

    addProp('hole', 20, 12, function (c) {
      ell(c, P.sandDark, 10, 6, 9, 4);
      ell(c, P.wood2, 10, 6, 6, 3);
      ell(c, P.cliff3, 10, 6, 4, 2);
      R(c, P.sand3, 2, 9, 6, 2);
      R(c, P.sand3, 12, 9, 5, 1);
    }, 10, 8);

    addProp('glow', 40, 40, function (c) {
      for (var r = 19; r >= 4; r -= 3) {
        var a = (20 - r) / 30;
        c.fillStyle = 'rgba(255,209,102,' + (0.07 + a * 0.3) + ')';
        for (var y = -r; y <= r; y += 2) {
          var t = 1 - (y * y) / (r * r);
          if (t < 0) continue;
          var w = Math.round(r * Math.sqrt(t));
          c.fillRect(20 - w, 20 + y, w * 2, 1);
        }
      }
    }, 20, 20);

    addProp('rowboat', 32, 18, function (c) {
      R(c, 'rgba(0,0,0,.2)', 1, 15, 30, 3);
      ell(c, P.wood2, 16, 9, 14, 7);
      ell(c, P.wood3, 16, 8, 12, 5);
      ell(c, P.wood4, 16, 8, 9, 3);
      R(c, P.wood2, 4, 5, 24, 2);
      R(c, P.wood2, 7, 4, 3, 10); R(c, P.wood2, 22, 4, 3, 10);
      R(c, P.sand2, 11, 7, 10, 2);
      R(c, P.wood2, 18, 2, 8, 2);
      R(c, P.sand3, 13, 9, 6, 1);
    }, 16, 18);

    addProp('shrine', 24, 28, function (c) {
      R(c, 'rgba(0,0,0,.22)', 2, 26, 20, 2);
      R(c, P.wood2, 3, 16, 18, 10);
      R(c, P.wood, 4, 17, 16, 8);
      R(c, P.wood2, 4, 12, 16, 4);
      R(c, P.wood3, 5, 13, 14, 2);
      R(c, P.wood2, 2, 8, 20, 4);
      R(c, P.wood3, 3, 9, 18, 2);
      R(c, P.wood2, 4, 3, 16, 5);
      R(c, P.wood4, 5, 4, 14, 3);
      R(c, P.gold2, 10, 4, 4, 2);
      R(c, P.teal, 7, 18, 4, 4);
      R(c, P.white, 8, 19, 2, 2);
      R(c, P.red, 14, 18, 3, 3);
      R(c, P.gold2, 15, 19, 1, 1);
    }, 12, 28);

    addProp('waterfall', 34, 40, function (c) {
      /* rocky sides */
      R(c, '#5b666d', 3, 2, 28, 34);
      dith(c, 3, 2, 28, 34, '#4d575e', 3, 2);
      R(c, '#6b7680', 5, 3, 24, 3);
      R(c, '#3f4750', 3, 34, 28, 2);
      /* cascade */
      R(c, P.shallow3, 12, 6, 9, 24);
      R(c, P.shallow, 13, 7, 7, 22);
      R(c, P.foam, 14, 8, 4, 20);
      dith(c, 13, 8, 7, 20, P.shallowHi, 3, 1);
      R(c, P.white, 15, 10, 1, 12);
      /* pool */
      ell(c, P.shallow3, 17, 32, 13, 5);
      ell(c, P.shallow, 17, 31, 10, 4);
      ell(c, P.foam, 16, 31, 5, 2);
      R(c, 'rgba(202,240,248,.45)', 8, 30, 3, 1); R(c, 'rgba(202,240,248,.35)', 23, 33, 3, 1);
      /* moss */
      R(c, P.grass2, 3, 3, 6, 3); PX(c, P.grass3, 6, 3);
      R(c, P.grass2, 24, 5, 6, 3); PX(c, P.grass3, 26, 4);
      R(c, P.grass, 6, 12, 2, 5); R(c, P.grass2, 27, 16, 2, 6);
    }, 17, 40);

    addProp('post', 10, 18, function (c) {
      R(c, 'rgba(10,20,27,.25)', 2, 16, 7, 2);
      R(c, P.wood2, 3, 1, 4, 16);
      R(c, P.wood, 4, 2, 2, 14);
      R(c, P.wood3, 4, 2, 1, 4);
      R(c, P.wood2, 2, 1, 6, 2);
      R(c, P.wood3, 2, 11, 6, 1);
      R(c, P.gold3, 3, 8, 4, 1);
    }, 5, 18);

    /* Hunter's Call seapost hut on stilts */
    addProp('hut', 52, 56, function (c) {
      R(c, 'rgba(0,0,0,.22)', 4, 52, 44, 3);
      R(c, P.wood2, 9, 34, 3, 20); R(c, P.wood2, 39, 34, 3, 20);
      R(c, P.wood3, 10, 34, 1, 18); R(c, P.wood3, 40, 34, 1, 18);
      R(c, P.wood2, 8, 42, 36, 3); R(c, P.wood, 9, 43, 34, 1);
      R(c, P.wood2, 5, 38, 42, 4); R(c, P.wood, 6, 39, 40, 2);
      /* walls */
      R(c, P.wood2, 9, 18, 34, 21);
      R(c, P.wood, 11, 20, 30, 17);
      for (var i = 0; i < 4; i++) R(c, P.wood3, 11, 24 + i * 3, 30, 1);
      R(c, P.wood2, 9, 18, 34, 2);
      /* thatch roof */
      for (var r = 0; r < 9; r++) {
        R(c, r % 2 ? '#8a6f2c' : '#a8893a', 4 + r, 6 + r * 1.6 | 0, 44 - r * 2, 2);
      }
      R(c, '#6a5320', 3, 16, 46, 3);
      /* door + window */
      R(c, P.wood2, 20, 26, 12, 13);
      R(c, '#3b2a1c', 21, 27, 10, 12);
      R(c, P.gold2, 24, 24, 4, 3);
      R(c, P.gold3, 34, 24, 6, 5);
      /* lantern + fish rack */
      R(c, P.wood2, 43, 30, 1, 6);
      R(c, P.gold2, 42, 35, 3, 3); R(c, P.white, 43, 36, 1, 1);
      R(c, P.wood2, 2, 27, 1, 10); R(c, P.wood2, 2, 32, 6, 1);
      R(c, P.teal, 4, 33, 3, 2); R(c, P.white, 5, 33, 1, 1);
    }, 26, 56);

    /* skeleton fort keep */
    addProp('keep', 76, 96, function (c) {
      R(c, 'rgba(0,0,0,.3)', 4, 90, 68, 5);
      R(c, P.cliff2, 6, 62, 64, 30);
      R(c, P.cliff, 7, 63, 62, 27);
      for (var b = 0; b < 7; b++) R(c, P.stone2, 10 + b * 9, 64, 1, 25);
      for (var b2 = 0; b2 < 4; b2++) R(c, P.cliff3, 8, 68 + b2 * 7, 60, 1);
      /* tower body */
      R(c, P.cliff2, 14, 20, 48, 44);
      R(c, P.cliff, 16, 22, 44, 40);
      R(c, P.cliffHi, 17, 23, 42, 2);
      R(c, P.cliff3, 16, 34, 44, 2); R(c, P.cliff3, 16, 50, 44, 2);
      for (var s = 0; s < 5; s++) R(c, P.stone2, 18 + s * 9, 24, 1, 38);
      /* battlements */
      for (var m = 0; m < 6; m++) R(c, P.cliff2, 12 + m * 8, 14, 5, 8);
      R(c, P.cliff, 13, 12, 5, 4);
      /* gate */
      R(c, P.ink, 29, 46, 18, 20);
      R(c, '#2b2118', 30, 47, 16, 19);
      for (var g = 0; g < 4; g++) R(c, P.wood2, 31 + g * 4, 48, 1, 17);
      R(c, P.wood3, 29, 45, 18, 2);
      /* skull banner */
      R(c, P.wood2, 58, 8, 2, 30);
      R(c, '#a4161a', 60, 10, 12, 18);
      R(c, '#6a040f', 60, 10, 2, 18);
      R(c, P.white, 63, 15, 7, 6);
      R(c, P.ink, 64, 17, 2, 2); R(c, P.ink, 68, 17, 2, 2);
      R(c, P.white, 64, 21, 5, 2);
      /* torch */
      R(c, P.wood2, 9, 40, 2, 12); R(c, P.gold2, 8, 37, 4, 4); R(c, P.white, 9, 38, 2, 2);
    }, 38, 96);

    addProp('cannon', 24, 18, function (c) {
      R(c, 'rgba(0,0,0,.2)', 2, 16, 20, 2);
      R(c, P.wood2, 4, 10, 16, 6);
      R(c, P.wood, 5, 11, 14, 3);
      R(c, '#3d454d', 2, 5, 20, 6);
      R(c, '#2a3138', 3, 6, 18, 4);
      R(c, '#59636b', 4, 6, 14, 1);
      R(c, '#11161a', 21, 6, 2, 4);
      R(c, P.wood2, 8, 4, 3, 2);
      R(c, '#2a3138', 5, 14, 4, 4); R(c, '#2a3138', 15, 14, 4, 4);
      R(c, '#59636b', 6, 15, 2, 1); R(c, '#59636b', 16, 15, 2, 1);
    }, 12, 18);

    /* buildings */
    addProp('tavern', 92, 80, function (c) {
      /* drop shadow */
      R(c, 'rgba(0,0,0,.28)', 6, 74, 80, 5);
      /* stone base */
      R(c, P.cliff2, 8, 58, 76, 18);
      R(c, P.cliff, 9, 59, 74, 15);
      for (var i = 0; i < 8; i++) R(c, P.stone2, 11 + i * 9, 60, 1, 13);
      R(c, P.cliff3, 8, 72, 76, 4);
      /* walls */
      R(c, P.wood2, 12, 26, 68, 34);
      R(c, '#e3d5b8', 14, 28, 64, 30);
      dith(c, 14, 28, 64, 30, '#d6c5a3', 3, 1);
      /* timber frame */
      R(c, P.wood2, 12, 26, 68, 3);
      R(c, P.wood2, 12, 26, 3, 34); R(c, P.wood2, 77, 26, 3, 34);
      R(c, P.wood2, 30, 28, 2, 32); R(c, P.wood2, 60, 28, 2, 32);
      R(c, P.wood2, 32, 40, 26, 2);
      R(c, P.wood, 13, 27, 1, 32);
      /* roof */
      for (var r = 0; r < 14; r++) {
        var w = 84 - r * 2, x = 4 + r;
        R(c, r % 2 ? '#5a371f' : '#6d4426', x, 12 + r, w, 2);
      }
      R(c, '#3a2415', 4, 24, 84, 3);
      R(c, '#7a4a26', 8, 13, 74, 2);
      R(c, P.cliff2, 64, 2, 12, 14);
      R(c, P.cliff, 65, 3, 10, 12);
      R(c, P.cliff3, 64, 2, 12, 2);
      R(c, P.stone2, 65, 7, 10, 1);
      /* windows */
      function win(x, y) {
        R(c, P.wood2, x - 2, y - 2, 18, 16);
        R(c, P.gold3, x - 1, y - 1, 16, 14);
        R(c, P.gold2, x, y, 14, 12);
        R(c, P.white, x + 2, y + 2, 5, 4);
        R(c, P.wood2, x + 6, y, 2, 12); R(c, P.wood2, x, y + 5, 14, 2);
        R(c, P.gold, x - 1, y + 12, 16, 1);
      }
      win(20, 41); win(52, 41);
      /* door */
      R(c, P.wood2, 36, 44, 22, 20);
      R(c, P.wood, 38, 45, 18, 19);
      R(c, P.wood2, 46, 45, 1, 19);
      R(c, P.gold2, 51, 55, 2, 2);
      R(c, P.gold3, 36, 42, 22, 2);
      /* porch lanterns */
      R(c, P.wood2, 31, 48, 1, 8); R(c, P.gold2, 29, 56, 5, 5);
      R(c, P.wood2, 62, 48, 1, 8); R(c, P.gold2, 60, 56, 5, 5);
      R(c, P.white, 30, 57, 3, 3); R(c, P.white, 61, 57, 3, 3);
      /* hanging sign */
      R(c, P.wood2, 72, 30, 2, 8);
      R(c, P.wood2, 68, 37, 20, 12);
      R(c, P.wood3, 69, 38, 18, 10);
      R(c, P.ink, 73, 41, 10, 5);
      R(c, P.ink, 82, 42, 4, 1); R(c, P.ink, 84, 39, 2, 2);
      R(c, P.gold2, 80, 42, 1, 1);
      R(c, P.wood2, 69, 40, 18, 1);
    }, 46, 80);

    addProp('unicorn', 88, 78, function (c) {
      R(c, 'rgba(0,0,0,.28)', 5, 72, 78, 5);
      R(c, P.cliff2, 8, 56, 72, 18);
      R(c, P.cliff, 9, 57, 70, 15);
      for (var i = 0; i < 7; i++) R(c, P.stone2, 11 + i * 10, 58, 1, 13);
      /* walls */
      R(c, P.wood2, 12, 26, 64, 32);
      R(c, '#cddde2', 14, 28, 60, 28);
      dith(c, 14, 28, 60, 28, '#b6c9d0', 3, 2);
      R(c, P.wood2, 12, 26, 64, 3);
      R(c, P.wood2, 12, 26, 3, 32); R(c, P.wood2, 73, 26, 3, 32);
      R(c, P.teal, 26, 30, 3, 26); R(c, P.teal, 58, 30, 3, 26);
      /* roof */
      for (var r = 0; r < 13; r++) {
        var w = 80 - r * 2, x = 4 + r;
        R(c, r % 2 ? '#2a4a58' : '#356075', x, 13 + r, w, 2);
      }
      R(c, '#1d3742', 4, 25, 80, 3);
      R(c, P.sky, 10, 14, 68, 1);
      /* windows */
      function win(x, y) {
        R(c, P.wood2, x - 2, y - 2, 16, 14);
        R(c, P.gold3, x - 1, y - 1, 14, 12);
        R(c, P.gold2, x, y, 12, 10);
        R(c, P.white, x + 2, y + 2, 4, 3);
        R(c, P.wood2, x + 5, y, 2, 10); R(c, P.wood2, x, y + 4, 12, 2);
      }
      win(19, 40); win(48, 40);
      R(c, P.wood2, 33, 44, 20, 18);
      R(c, P.wood, 35, 45, 16, 17);
      R(c, P.gold2, 48, 54, 2, 2);
      R(c, P.sky, 33, 42, 20, 2);
      /* unicorn sign: white head + horn */
      R(c, P.wood2, 76, 28, 2, 7);
      R(c, P.wood2, 66, 34, 20, 14);
      R(c, P.teal, 67, 35, 18, 12);
      R(c, P.white, 70, 38, 8, 6);
      R(c, P.white, 76, 41, 5, 4);
      R(c, P.white, 72, 34, 2, 4);
      R(c, P.gold2, 73, 31, 2, 4); R(c, P.gold2, 75, 30, 1, 2);
      R(c, P.ink, 72, 39, 1, 1);
      R(c, P.cliffHi, 68, 44, 13, 1);
    }, 44, 78);

    addProp('shipwright', 64, 58, function (c) {
      R(c, 'rgba(0,0,0,.25)', 4, 54, 56, 4);
      R(c, P.cliff2, 6, 44, 52, 12);
      R(c, P.cliff, 7, 45, 50, 9);
      /* open workshop */
      R(c, P.wood2, 6, 22, 52, 24);
      R(c, P.wood, 8, 24, 48, 20);
      R(c, P.ink, 12, 28, 40, 18);
      R(c, '#3b2a1c', 13, 29, 38, 16);
      /* roof */
      for (var r = 0; r < 10; r++) {
        R(c, r % 2 ? '#5a371f' : '#6d4426', 2 + r, 10 + r, 60 - r * 2, 2);
      }
      R(c, '#3a2415', 2, 20, 60, 3);
      R(c, P.wood2, 8, 22, 3, 22); R(c, P.wood2, 53, 22, 3, 22);
      /* workbench + saw */
      R(c, P.wood2, 16, 36, 30, 3);
      R(c, P.wood3, 17, 33, 28, 3);
      R(c, P.cliffHi, 20, 35, 10, 1);
      R(c, P.wood2, 18, 39, 2, 6); R(c, P.wood2, 42, 39, 2, 6);
      /* hanging planks */
      R(c, P.wood3, 12, 27, 4, 8); R(c, P.wood3, 18, 26, 3, 9);
      /* sign with anchor */
      R(c, P.wood2, 48, 24, 10, 8);
      R(c, P.teal, 49, 25, 8, 6);
      R(c, P.white, 52, 26, 1, 4); R(c, P.white, 51, 27, 3, 1); R(c, P.white, 51, 29, 3, 1);
      /* barrels */
      R(c, P.wood2, 50, 46, 9, 9); R(c, P.wood, 51, 47, 7, 7); R(c, P.wood2, 50, 49, 9, 1);
    }, 32, 58);

    addProp('tent', 76, 62, function (c) {
      R(c, 'rgba(0,0,0,.25)', 6, 58, 64, 4);
      /* back cloth */
      R(c, P.teal, 8, 18, 60, 40);
      for (var i = 0; i < 5; i++) {
        R(c, i % 2 ? P.gold2 : P.teal, 10 + i * 11, 18, 11, 38);
      }
      /* roof stripes */
      for (var r = 0; r < 16; r++) {
        var w = 64 - r * 2, x = 6 + r;
        R(c, r % 2 ? P.teal : P.gold2, x, 6 + r, w, 2);
      }
      R(c, '#c9a227', 6, 20, 64, 2);
      R(c, P.wood2, 36, 0, 3, 8);
      R(c, P.gold2, 39, 0, 7, 5); R(c, P.red, 41, 2, 3, 1);
      /* opening */
      R(c, P.ink, 26, 34, 24, 24);
      R(c, '#123b3b', 28, 36, 20, 22);
      R(c, P.gold3, 26, 32, 24, 2);
      /* gold piles */
      ell(c, P.gold, 14, 52, 7, 4);
      ell(c, P.gold2, 14, 51, 5, 3);
      PX(c, P.white, 12, 50); PX(c, P.gold3, 16, 53);
      ell(c, P.gold, 62, 54, 6, 3);
      ell(c, P.gold2, 62, 53, 4, 2);
      /* chests */
      R(c, P.wood2, 52, 42, 9, 8); R(c, P.wood, 53, 43, 7, 6);
      R(c, P.gold2, 52, 45, 9, 1); R(c, P.gold3, 55, 42, 3, 2);
      R(c, P.wood2, 8, 40, 9, 8); R(c, P.wood, 9, 41, 7, 6);
      R(c, P.gold2, 8, 43, 9, 1);
      /* banners */
      R(c, P.red, 16, 22, 2, 14); R(c, P.gold2, 17, 22, 1, 12);
    }, 38, 62);

    addProp('tower', 48, 64, function (c) {
      R(c, 'rgba(0,0,0,.25)', 4, 60, 40, 4);
      /* legs */
      R(c, P.wood2, 8, 24, 4, 36); R(c, P.wood2, 36, 24, 4, 36);
      R(c, P.wood, 9, 24, 1, 36); R(c, P.wood, 37, 24, 1, 36);
      /* braces */
      for (var i = 0; i < 3; i++) {
        var y = 30 + i * 10;
        R(c, P.wood2, 12, y, 24, 2);
        R(c, P.wood2, 12 + i * 6, y - 4, 2, 8);
      }
      /* platform */
      R(c, P.wood2, 2, 20, 44, 6);
      R(c, P.wood4, 3, 20, 42, 3);
      for (var p = 0; p < 10; p++) R(c, P.wood2, 4 + p * 4, 20, 1, 3);
      /* railing */
      R(c, P.wood2, 2, 12, 44, 2);
      R(c, P.wood2, 2, 14, 2, 7); R(c, P.wood2, 44, 14, 2, 7);
      R(c, P.wood2, 12, 14, 1, 6); R(c, P.wood2, 24, 14, 1, 6); R(c, P.wood2, 36, 14, 1, 6);
      /* roof */
      for (var r = 0; r < 7; r++) R(c, r % 2 ? '#5a371f' : '#6d4426', 2 + r, 0 + r, 44 - r * 2, 2);
      R(c, '#3a2415', 2, 7, 44, 2);
      /* ladder */
      R(c, P.wood3, 30, 26, 1, 22); R(c, P.wood3, 36, 26, 1, 22);
      for (var l = 0; l < 4; l++) R(c, P.wood2, 30, 28 + l * 5, 7, 1);
      /* lantern */
      R(c, P.gold2, 22, 9, 4, 4); R(c, P.white, 23, 10, 2, 2);
    }, 24, 64);

    addProp('wreck', 92, 54, function (c) {
      R(c, 'rgba(0,0,0,.24)', 6, 50, 80, 4);
      /* hull half */
      for (var i = 0; i < 30; i++) {
        var w = 70 - Math.abs(i - 15) * 3;
        R(c, i < 16 ? P.wood2 : P.wood, 12 + i, 20 + Math.round(w * 0.25), 2, w, 1);
      }
      R(c, P.wood2, 10, 22, 4, 24);
      /* planks */
      for (var k = 0; k < 5; k++) {
        R(c, P.wood, 16, 26 + k * 5, 46, 3);
        R(c, P.wood3, 18, 27 + k * 5, 40, 1);
        R(c, P.wood2, 16, 29 + k * 5, 46, 1);
      }
      /* ribs */
      for (var r = 0; r < 4; r++) {
        R(c, P.wood2, 20 + r * 11, 18, 3, 24);
        R(c, P.wood3, 20 + r * 11, 18, 1, 22);
      }
      R(c, P.wood2, 14, 18, 50, 3);
      /* broken mast */
      R(c, P.wood2, 60, 10, 4, 34);
      R(c, P.wood3, 61, 11, 1, 30);
      R(c, P.wood2, 56, 8, 16, 3);
      /* torn sail */
      R(c, '#d9cbb0', 66, 12, 16, 14);
      R(c, '#c2b294', 66, 22, 10, 4);
      R(c, '#d9cbb0', 76, 18, 6, 4);
      R(c, P.wood2, 72, 12, 1, 22);
      /* seaweed */
      R(c, P.grass2, 6, 40, 2, 8); R(c, P.grass, 12, 44, 2, 5);
      R(c, P.grass2, 82, 38, 2, 9);
    }, 46, 54);

    addProp('cavemouth', 64, 48, function (c) {
      R(c, 'rgba(0,0,0,.3)', 2, 44, 60, 4);
      /* rock arch */
      ell(c, P.cliff2, 32, 22, 30, 22);
      ell(c, P.cliff, 32, 20, 28, 20);
      R(c, P.cliff, 2, 20, 60, 22);
      dith(c, 2, 20, 60, 22, P.cliffHi, 5, 1);
      /* dark opening */
      ell(c, '#141821', 32, 30, 18, 16);
      R(c, '#141821', 14, 28, 36, 16);
      R(c, '#1e2230', 18, 26, 28, 16);
      ell(c, '#0d1018', 32, 32, 14, 12);
      /* scaffolds */
      R(c, P.wood2, 20, 32, 2, 12); R(c, P.wood2, 42, 30, 2, 14);
      R(c, P.wood2, 20, 36, 24, 2);
      R(c, P.wood3, 21, 38, 1, 6);
      R(c, P.gold2, 30, 34, 3, 3); R(c, P.white, 31, 35, 1, 1);
      /* moss + vines */
      R(c, P.grass2, 4, 20, 8, 2); R(c, P.grass3, 6, 19, 4, 1);
      R(c, P.grass2, 54, 26, 6, 2);
      R(c, P.grass, 14, 20, 1, 10); R(c, P.grass2, 49, 20, 1, 12);
      R(c, P.stone3, 10, 40, 8, 2);
    }, 32, 48);

    addProp('stone_arch', 72, 66, function (c) {
      R(c, 'rgba(0,0,0,.26)', 4, 62, 64, 4);
      R(c, P.stone2, 6, 20, 14, 44);
      R(c, P.stone, 7, 21, 11, 41);
      R(c, P.stone2, 52, 20, 14, 44);
      R(c, P.stone, 53, 21, 11, 41);
      R(c, P.stone2, 6, 8, 60, 14);
      R(c, P.stone, 7, 9, 58, 11);
      ell(c, P.ink, 36, 30, 14, 12);
      R(c, P.ink, 23, 26, 26, 16);
      R(c, P.sand2, 0, 26, 8, 2); R(c, P.sand2, 64, 26, 8, 2);
      for (var i = 0; i < 6; i++) R(c, P.stone2, 10 + i * 10, 8, 1, 11);
      R(c, P.grass2, 6, 8, 60, 2); R(c, P.grass3, 12, 8, 8, 1);
      R(c, P.grass2, 20, 4, 4, 5); R(c, P.grass3, 22, 4, 2, 2);
      R(c, P.stone3, 30, 40, 6, 2);
      R(c, P.grass, 50, 30, 1, 10);
    }, 36, 66);

    addProp('campfire', 20, 16, function (c) {
      ell(c, P.wood2, 10, 12, 9, 3);
      R(c, P.wood2, 3, 10, 14, 2);
      R(c, P.wood2, 5, 8, 10, 2);
      R(c, P.gold3, 7, 5, 6, 5);
      R(c, P.gold2, 8, 4, 4, 5);
      R(c, P.white, 9, 3, 2, 4);
      R(c, P.cliff3, 2, 13, 16, 2);
    }, 10, 16);

    addProp('cloth', 18, 10, function (c) {
      R(c, P.red, 1, 1, 16, 7);
      R(c, P.red2, 1, 6, 16, 2);
      R(c, P.gold2, 8, 1, 2, 7);
      R(c, P.white, 4, 3, 2, 2);
    }, 9, 10);

    addProp('crate_open', 16, 14, function (c) {
      R(c, P.wood2, 0, 3, 16, 10);
      R(c, P.wood, 1, 4, 14, 8);
      R(c, P.sand3, 2, 5, 12, 3);
      R(c, P.wood2, 0, 3, 16, 1);
    }, 8, 14);

    addProp('painting', 30, 22, function (c) {
      /* boar cliff painting */
      c.fillStyle = 'rgba(20,16,12,.18)';
      c.fillRect(0, 0, 30, 22);
      R(c, P.gold3, 4, 4, 14, 8);
      R(c, P.gold3, 18, 6, 6, 5);
      R(c, P.gold3, 23, 9, 3, 2);
      R(c, P.gold3, 6, 12, 2, 4); R(c, P.gold3, 14, 12, 2, 4);
      R(c, P.gold2, 8, 5, 3, 3);
      R(c, P.red, 9, 10, 6, 3);
      R(c, P.white, 16, 8, 2, 2);
      R(c, P.sand2, 4, 17, 22, 1);
      R(c, P.sand3, 10, 18, 12, 1);
    }, 15, 22);

    addProp('serpent_painting', 26, 20, function (c) {
      R(c, P.teal, 3, 6, 10, 2); R(c, P.teal, 10, 8, 3, 6); R(c, P.teal, 5, 13, 8, 2);
      R(c, P.teal, 12, 4, 5, 2);
      R(c, P.gold2, 16, 4, 1, 1); R(c, P.red, 14, 5, 2, 1);
      R(c, P.sand2, 3, 17, 20, 1);
    }, 13, 20);

    /* ---------- Wilds: withered, storm-battered flora ---------- */
    addProp('deadtree', 54, 66, function (c) {
      R(c, 'rgba(0,0,0,.24)', 14, 62, 28, 3);
      for (var i = 0; i < 32; i++) {
        var t = i / 31;
        var x = 27 + Math.round(Math.sin(t * 2.2) * 2 + t * t * 6);
        var y = 64 - i;
        R(c, '#2f2620', x - 2, y, 5, 1);
        R(c, '#4a3a2c', x - 2, y, 2, 1);
      }
      function br(x0, y0, x1, y1, w) {
        for (var s = 0; s <= 1.001; s += 0.03) {
          var bx = Math.round(x0 + (x1 - x0) * s), by = Math.round(y0 + (y1 - y0) * s);
          R(c, '#3b2f26', bx, by, w, 1);
        }
      }
      var tx = 32, ty = 31;
      br(tx, ty + 12, tx - 18, ty - 5, 2); br(tx - 18, ty - 5, tx - 25, ty - 14, 1);
      br(tx - 18, ty - 5, tx - 22, ty + 7, 1);
      br(tx, ty + 8, tx + 16, ty - 10, 2); br(tx + 16, ty - 10, tx + 25, ty - 17, 1);
      br(tx + 1, ty, tx - 8, ty - 21, 1); br(tx + 4, ty - 2, tx + 9, ty - 23, 1);
      R(c, '#241c16', 30, 45, 2, 3); PX(c, '#56463a', 34, 38);
      R(c, '#5c5f47', 24, ty - 13, 1, 8); R(c, '#464b3a', 43, ty - 11, 1, 6);
      PX(c, '#6e6a4a', 51, 56);
    }, 27, 66);

    addProp('driftwood', 34, 16, function (c) {
      R(c, 'rgba(0,0,0,.22)', 4, 13, 27, 2);
      R(c, '#6c6861', 2, 7, 30, 4);
      R(c, '#8a817c', 3, 8, 26, 2);
      R(c, '#4f4a45', 2, 11, 30, 1);
      R(c, '#6c6861', 8, 3, 3, 5); R(c, '#8a817c', 9, 4, 1, 3);
      R(c, '#6c6861', 22, 4, 2, 4);
      R(c, '#5c5346', 27, 5, 6, 2);
      PX(c, '#5c5f47', 12, 9);
    }, 17, 16);

    addProp('bramble', 24, 16, function (c) {
      var pts = [[2, 12], [7, 5], [13, 9], [18, 3], [22, 10], [16, 13], [9, 11], [5, 14]];
      for (var i = 0; i < pts.length; i++) {
        var q = pts[i];
        R(c, '#37392a', q[0], q[1], 2, 6);
        PX(c, '#5c5f47', q[0], q[1] - 1);
        PX(c, '#6e6a4a', q[0] + 1, q[1] + 2);
      }
      R(c, '#464b3a', 3, 10, 17, 2);
      R(c, '#8a817c', 11, 4, 1, 1); PX(c, '#8a817c', 18, 8);
      PX(c, '#a9b6bd', 7, 9);
    }, 12, 16);

    addProp('ribcage', 62, 34, function (c) {
      R(c, 'rgba(0,0,0,.24)', 5, 31, 52, 3);
      R(c, '#c2ccd1', 6, 27, 50, 3);
      for (var i = 0; i < 7; i++) {
        var x = 8 + i * 7, h = 22 - Math.abs(i - 3) * 3;
        for (var s = 0; s < h; s++) {
          var off = Math.round(Math.sin(s / h * Math.PI) * 7);
          PX(c, s < 2 ? '#e3eaec' : '#a9b6bd', x + off, 27 - s);
          PX(c, '#8a9499', x + off - 1, 28 - s);
        }
      }
      R(c, '#e3eaec', 6, 24, 48, 1);
      R(c, '#8a9499', 6, 27, 3, 4); R(c, '#8a9499', 53, 27, 3, 4);
      PX(c, '#5c5f47', 16, 28); PX(c, '#5c5f47', 44, 26);
    }, 31, 34);

    addProp('banner', 16, 48, function (c) {
      R(c, '#2b2118', 6, 2, 2, 44);
      R(c, '#4a3a2c', 6, 2, 1, 44);
      R(c, '#2b2d42', 8, 3, 7, 24);
      R(c, '#343a40', 8, 3, 7, 3);
      R(c, '#1f212b', 8, 20, 7, 2);
      R(c, '#343a40', 8, 24, 4, 6);
      R(c, '#1f212b', 13, 23, 2, 4);
      R(c, '#8a817c', 10, 9, 3, 3);
      PX(c, '#2b2d42', 11, 10);
      PX(c, '#0d1013', 6, 45);
    }, 8, 48);

    addProp('cage', 20, 26, function (c) {
      R(c, 'rgba(0,0,0,.25)', 3, 23, 14, 3);
      R(c, '#3b2f26', 2, 8, 16, 3); R(c, '#3b2f26', 2, 19, 16, 3);
      for (var i = 0; i < 5; i++) R(c, '#4a3a2c', 3 + i * 3, 8, 1, 14);
      R(c, '#3b2f26', 1, 24, 18, 1);
      ell(c, '#e3eaec', 10, 18, 3, 2);
      R(c, '#e3eaec', 7, 15, 6, 3);
      PX(c, '#0a141b', 8, 17); PX(c, '#0a141b', 11, 17);
      R(c, '#2b2d42', 3, 5, 14, 3);
      R(c, '#5c5f47', 3, 4, 2, 2);
    }, 10, 26);

    /* ---------- Devil's Roar: charred flora and volcanic rock ---------- */
    addProp('stump', 28, 24, function (c) {
      R(c, 'rgba(0,0,0,.28)', 4, 21, 20, 3);
      R(c, '#161a1d', 7, 8, 14, 14);
      R(c, '#242629', 8, 9, 11, 12);
      R(c, '#3a2a1e', 7, 8, 14, 3);
      R(c, '#4a3a2c', 9, 8, 9, 1);
      PX(c, '#e85d04', 12, 11); PX(c, '#d00000', 13, 12); PX(c, '#d00000', 16, 10);
      R(c, '#ffba08', 17, 14, 1, 1); PX(c, '#e85d04', 18, 15);
      R(c, '#161a1d', 3, 17, 8, 3); R(c, '#242629', 4, 18, 5, 1);
      R(c, '#161a1d', 18, 15, 8, 2);
      PX(c, '#e85d04', 22, 16);
      R(c, '#6c757d', 5, 22, 18, 1);
    }, 14, 24);

    addProp('crystal', 24, 32, function (c) {
      R(c, 'rgba(0,0,0,.26)', 4, 29, 16, 3);
      R(c, '#1f212b', 5, 24, 14, 5);
      function shard(x, y, h, w) {
        R(c, '#6c1a08', x, y - h, 1, h);
        R(c, '#d00000', x - w, y - h + 3, w * 2 + 1, h - 3);
        R(c, '#e85d04', x - w, y - h + 3, w + 1, h - 4);
        R(c, '#ffba08', x - 1, y - h + 4, 1, h - 6);
        PX(c, '#ffd166', x - 1, y - h + 3);
      }
      shard(9, 25, 17, 2); shard(15, 25, 22, 2); shard(19, 25, 13, 1);
      R(c, '#2b2d42', 6, 22, 12, 3);
      PX(c, '#ffba08', 7, 26);
      R(c, 'rgba(255,186,8,.20)', 2, 3, 20, 22);
    }, 12, 32);

    addProp('geyser', 26, 14, function (c) {
      R(c, '#161a1d', 3, 10, 20, 4);
      R(c, '#2b2d42', 5, 6, 16, 5);
      R(c, '#3a3a33', 6, 6, 14, 2);
      ell(c, '#0d1013', 13, 9, 5, 3);
      PX(c, '#e85d04', 11, 8); PX(c, '#ffba08', 14, 9); PX(c, '#d00000', 12, 10);
      R(c, '#6c757d', 4, 12, 6, 1); R(c, '#6c757d', 17, 12, 5, 1);
      PX(c, '#b0897a', 9, 5);
    }, 13, 14);

    addProp('volcano', 96, 76, function (c) {
      R(c, 'rgba(0,0,0,.30)', 6, 70, 84, 5);
      var cone = [[6, 72], [26, 28], [38, 10], [58, 10], [70, 28], [90, 72]];
      c.fillStyle = '#161a1d';
      c.beginPath(); c.moveTo(cone[0][0], cone[0][1]);
      for (var i = 1; i < cone.length; i++) c.lineTo(cone[i][0], cone[i][1]);
      c.closePath(); c.fill();
      c.fillStyle = '#242629';
      c.beginPath(); c.moveTo(18, 62); c.lineTo(32, 26); c.lineTo(48, 14); c.lineTo(48, 62); c.closePath(); c.fill();
      c.fillStyle = '#2b2d42';
      c.beginPath(); c.moveTo(50, 62); c.lineTo(50, 14); c.lineTo(64, 26); c.lineTo(78, 62); c.closePath(); c.fill();
      for (var s = 0; s < 12; s++) {
        var x = 22 + (s * 17) % 54, y = 20 + (s * 29) % 46;
        PX(c, '#3d4046', x, y);
      }
      R(c, '#0d1013', 34, 7, 28, 9);
      R(c, '#8a3208', 38, 9, 20, 5);
      R(c, '#d00000', 40, 10, 16, 3);
      R(c, '#e85d04', 42, 11, 12, 2);
      R(c, '#ffba08', 45, 12, 6, 1);
      R(c, '#e85d04', 47, 16, 2, 18);
      R(c, '#d00000', 49, 18, 1, 14);
      R(c, '#e85d04', 42, 24, 1, 10);
      PX(c, '#ffba08', 48, 21); PX(c, '#ffba08', 46, 30);
      R(c, '#3a2a1e', 30, 62, 6, 4); PX(c, '#e85d04', 33, 63);
      R(c, '#3a2a1e', 62, 56, 5, 3);
    }, 48, 76);

    /* ---------- Shores: coral tidepools and flowers ---------- */
    addProp('coral', 24, 16, function (c) {
      R(c, 'rgba(0,0,0,.20)', 3, 14, 18, 2);
      R(c, '#48cae4', 4, 8, 16, 4);
      R(c, '#90e0ef', 5, 9, 14, 2);
      var arms = [[6, 7], [10, 4], [14, 6], [17, 3]];
      for (var i = 0; i < arms.length; i++) {
        var a = arms[i];
        R(c, i % 2 ? '#ff6b6b' : '#ff8fab', a[0], a[1], 2, 5);
        PX(c, '#ffd166', a[0], a[1] - 1);
        PX(c, '#ff8fab', a[0] + 2, a[1] + 2);
      }
      PX(c, '#ffffff', 9, 9); PX(c, '#ffd166', 15, 8);
    }, 12, 16);

    addProp('hibiscus', 18, 14, function (c) {
      R(c, '#38b000', 3, 8, 12, 2);
      R(c, '#70e000', 5, 6, 3, 2); R(c, '#70e000', 12, 7, 3, 2);
      var fl = [[5, 4], [12, 5], [9, 8]];
      for (var i = 0; i < fl.length; i++) {
        ell(c, i === 1 ? '#ff8fab' : '#ff6b6b', fl[i][0], fl[i][1], 2, 2);
        PX(c, '#ffd166', fl[i][0], fl[i][1]);
      }
      PX(c, '#fff3b0', 6, 3);
    }, 9, 14);

    /* chests */
    function chest(name, body, body2, trim, gem) {
      addProp(name, 22, 18, function (c) {
        R(c, 'rgba(0,0,0,.24)', 2, 16, 20, 2);
        R(c, P.wood2, 1, 6, 20, 11);
        R(c, body, 2, 7, 18, 9);
        R(c, body2, 2, 12, 18, 4);
        R(c, P.wood2, 1, 4, 20, 4);
        R(c, body, 2, 5, 18, 3);
        R(c, trim, 2, 4, 18, 1);
        R(c, trim, 9, 5, 4, 10);
        R(c, trim, 2, 9, 18, 1);
        R(c, P.gold2, 9, 8, 4, 4);
        R(c, P.gold3, 10, 9, 2, 2);
        if (gem) { R(c, gem, 4, 6, 3, 2); R(c, P.white, 5, 6, 1, 1); }
      }, 11, 18);
    }
    chest('chest0', '#6d4426', '#4e2f19', '#8b5a2b', null);          // castaway
    addProp('chest_ashen', 22, 18, function (c) {
      R(c, 'rgba(0,0,0,.24)', 2, 16, 20, 2);
      R(c, '#0d1013', 1, 6, 20, 11);
      R(c, '#212529', 2, 7, 18, 9);
      R(c, '#161a1d', 2, 12, 18, 4);
      R(c, '#0d1013', 1, 4, 20, 4);
      R(c, '#343a40', 2, 5, 18, 3);
      R(c, '#4a4f57', 2, 4, 18, 1);
      R(c, '#3a2a1e', 9, 5, 4, 10);
      R(c, '#e85d04', 4, 8, 5, 1); R(c, '#d00000', 4, 9, 3, 1);
      R(c, '#e85d04', 14, 10, 4, 1); R(c, '#ffba08', 16, 11, 2, 1);
      R(c, '#6c1a08', 2, 13, 6, 1);
      R(c, '#8a3208', 9, 8, 4, 4);
      R(c, '#e85d04', 10, 9, 2, 2);
      R(c, '#ffba08', 10, 9, 1, 1);
      PX(c, '#ffba08', 13, 6);
    }, 11, 18);
    addProp('chest_small_ashen', 14, 11, function (c) {
      R(c, '#0d1013', 0, 3, 14, 7);
      R(c, '#212529', 1, 4, 12, 5);
      R(c, '#0d1013', 0, 1, 14, 3);
      R(c, '#343a40', 1, 2, 12, 1);
      R(c, '#e85d04', 4, 6, 5, 1);
      R(c, '#ffba08', 10, 4, 2, 1);
      R(c, '#3a2020', 6, 3, 2, 6);
    }, 7, 11);
    chest('chest1', '#7a4a26', '#5a371f', '#adb5bd', null);          // seafarer
    chest('chest2', '#7a4a26', '#5a371f', '#90e0ef', P.teal);        // marauder
    chest('chest3', '#5a371f', '#3d2512', '#f4d58d', P.red);         // captain
    addProp('chest_open', 22, 18, function (c) {
      R(c, 'rgba(0,0,0,.24)', 2, 16, 20, 2);
      R(c, P.wood2, 1, 5, 20, 12);
      R(c, P.wood, 2, 7, 18, 9);
      R(c, P.gold2, 3, 5, 16, 3);
      R(c, P.gold, 4, 4, 14, 2);
      R(c, P.gold2, 1, 1, 20, 4);
      R(c, P.gold3, 2, 2, 18, 1);
      R(c, P.wood2, 1, 12, 20, 2);
    }, 11, 18);

    addProp('chest_small', 14, 11, function (c) {
      R(c, P.wood2, 0, 3, 14, 7);
      R(c, P.wood4, 1, 4, 12, 5);
      R(c, P.wood2, 0, 1, 14, 3);
      R(c, P.gold3, 6, 3, 2, 6);
      R(c, P.gold2, 6, 2, 2, 1);
    }, 7, 11);

    addProp('sparkle', 8, 8, function (c) {
      R(c, P.white, 3, 0, 2, 8); R(c, P.white, 0, 3, 8, 2);
      R(c, P.foam2, 3, 3, 2, 2);
    }, 4, 4);

    addProp('sail_leaf', 6, 6, function (c) {
      R(c, '#fdf6e3', 0, 1, 6, 4); R(c, '#d9cbb0', 1, 4, 4, 1);
    }, 3, 3);
  }

  /* ============ CHARACTERS ============ */
  var PIR = {
    coat: '#a4161a', coat2: '#6a040f', hat: '#1b263b', hat2: '#0f1a26',
    trim: '#f9c74f', boot: '#2b2118', skin: '#f1c9a5', skin2: '#c99a72',
    hair: '#3a2318', beard: '#2b1d14', blade: '#dbe6ea', hilt: '#c9a227'
  };
  var pirate = { down: [], up: [], left: [], right: [] };
  var npcArt = {};

  /* 4-tone hue-shifted ramp helper for the GBA character sprites */
  function sh(hex) {
    function mx(a, b, t) {
      var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
      var r = Math.round((((A >> 16) & 255) + ((((B >> 16) & 255) - ((A >> 16) & 255)) * t)));
      var g = Math.round((((A >> 8) & 255) + ((((B >> 8) & 255) - ((A >> 8) & 255)) * t)));
      var bl = Math.round(((A & 255) + (((B & 255) - (A & 255)) * t)));
      return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
    }
    return { d: mx(hex, '#0a1024', 0.5), b: hex, m: mx(hex, '#fff6d8', 0.24), h: mx(hex, '#ffffff', 0.55) };
  }

  /* 32x40 GBA pirate: tricorn, coat folds, belt buckle, cutlass glint */
  function drawCaptain(c, dir, frame, pal) {
    var coat = sh(pal.coat), coat2 = sh(pal.coat2 || pal.coat);
    var hat = sh(pal.hat), hat2 = sh(pal.hat2 || pal.hat);
    var skin = sh(pal.skin), skin2 = sh(pal.skin2 || pal.skin);
    var boot = sh('#2b2118'), trim = sh(pal.trim);
    var blade = '#dfe9ec', hilt = '#c9a227';
    var bob = (frame === 1 || frame === 3) ? 1 : 0;
    var l1 = 0, l2 = 0;
    if (frame === 1) { l1 = -1; l2 = 1; }
    if (frame === 2) { l1 = 1; l2 = -1; }
    if (frame === 3) { l1 = 1; l2 = 1; }
    var cx = 16, cy = 37 - bob;
    var OUTP = '#141824';
    /* ground shadow */
    for (var sx = 0; sx < 16; sx++) R(c, sx % 2 ? 'rgba(10,20,27,.30)' : 'rgba(10,20,27,.16)', 8 + sx, 37, 1, 2);
    /* legs + boots */
    R(c, OUTP, cx - 5, 28, 5, 10);
    R(c, boot.b, cx - 4, 28, 3, 8);
    R(c, boot.m, cx - 4, 29, 1, 6);
    R(c, OUTP, cx + 1, 28, 5, 10);
    R(c, boot.b, cx + 2, 28, 3, 8);
    R(c, boot.m, cx + 2, 29, 1, 6);
    R(c, OUTP, cx - 6, 35 + l1, 7, 3);
    R(c, boot.d, cx - 5, 35 + l1, 6, 2);
    R(c, OUTP, cx + 1, 35 + l2, 7, 3);
    R(c, boot.d, cx + 2, 35 + l2, 6, 2);
    /* coat skirt with folds */
    R(c, OUTP, cx - 8, 18, 17, 12);
    R(c, coat.d, cx - 7, 19, 15, 10);
    R(c, coat.b, cx - 6, 19, 13, 9);
    R(c, coat.m, cx - 6, 20, 4, 7);
    R(c, coat.d, cx - 1, 20, 2, 8);
    for (var k = 0; k < 4; k++) PX(c, coat2.d, cx - 5 + k * 3, 25, 1);
    /* coat tail split */
    R(c, coat2.d, cx - 2, 28, 4, 3);
    /* torso */
    R(c, OUTP, cx - 7, 14, 15, 8);
    R(c, coat.b, cx - 6, 14, 13, 7);
    R(c, coat.m, cx - 6, 14, 4, 6);
    R(c, trim.d, cx - 6, 14, 3, 1);
    R(c, trim.b, cx + 3, 15, 3, 1);
    /* belt with a gold buckle */
    R(c, boot.d, cx - 7, 22, 15, 3);
    R(c, '#3a2c1e', cx - 6, 22, 13, 1);
    R(c, trim.b, cx - 1, 22, 3, 3);
    R(c, trim.h, cx, 22, 1, 1);
    /* buttons */
    PX(c, trim.b, cx + 3, 18); PX(c, trim.b, cx + 3, 20);
    /* arms */
    if (dir === 'down' || dir === 'up') {
      R(c, OUTP, cx - 10, 15, 4, 9);
      R(c, coat.d, cx - 9, 15, 2, 8);
      R(c, OUTP, cx + 7, 15, 4, 9);
      R(c, coat.d, cx + 8, 15, 2, 8);
      R(c, trim.b, cx - 10, 21, 3, 1);
      R(c, trim.b, cx + 8, 21, 3, 1);
      R(c, skin.b, cx - 9, 24, 3, 3);
      R(c, skin2.d, cx - 9, 26, 3, 1);
      R(c, skin.b, cx + 7, 24, 3, 3);
      R(c, skin2.d, cx + 7, 26, 3, 1);
    } else {
      R(c, OUTP, cx + 5, 15, 4, 9);
      R(c, coat.d, cx + 6, 15, 2, 8);
      R(c, trim.b, cx + 6, 21, 3, 1);
      R(c, skin.b, cx + 6, 24, 3, 3);
      R(c, skin2.d, cx + 6, 26, 3, 1);
    }
    /* head */
    R(c, OUTP, cx - 4, 6, 9, 11);
    R(c, skin2.d, cx - 3, 8, 7, 8);
    R(c, skin.b, cx - 3, 8, 6, 7);
    R(c, skin.m, cx - 3, 8, 2, 4);
    if (dir === 'up') {
      R(c, '#2b1a10', cx - 3, 8, 7, 7);
      R(c, '#4a3020', cx - 2, 8, 5, 4);
      dith(c, cx - 3, 10, 7, 4, '#1b120b', 6);
    } else if (dir === 'down') {
      R(c, '#2b1a10', cx - 3, 7, 7, 3);
      R(c, '#3a2318', cx - 3, 8, 2, 3);
      R(c, '#3a2318', cx + 2, 8, 2, 3);
      R(c, '#0a141b', cx - 2, 10, 2, 2);
      R(c, '#0a141b', cx + 1, 10, 2, 2);
      R(c, skin.m, cx - 1, 11, 2, 1);
      /* beard */
      R(c, '#2b1d14', cx - 2, 13, 5, 3);
      R(c, '#3a2a1a', cx - 1, 13, 3, 1);
      R(c, skin2.d, cx - 1, 12, 3, 1);
      /* eyepatch strap + patch */
      R(c, pal.patch || '#101018', cx - 3, 9, 7, 1);
      R(c, pal.patch || '#101018', cx + 1, 9, 3, 3);
      PX(c, '#0a141b', cx + 2, 10);
    } else {
      R(c, '#2b1a10', cx - 3, 7, 6, 3);
      R(c, '#3a2318', cx - 4, 8, 3, 4);
      R(c, '#0a141b', cx + 1, 10, 2, 2);
      R(c, '#2b1d14', cx + 1, 12, 3, 3);
      R(c, pal.patch || '#101018', cx + 1, 9, 3, 2);
    }
    /* tricorn: brim, upturned wings, crown, gold edging */
    R(c, OUTP, cx - 7, 5, 14, 2);
    R(c, hat.d, cx - 7, 3, 14, 3);
    R(c, hat.b, cx - 5, 1, 10, 3);
    R(c, hat.m, cx - 3, 1, 6, 2);
    R(c, hat2.d, cx - 7, 3, 3, 3);
    R(c, hat2.d, cx + 4, 3, 3, 3);
    R(c, OUTP, cx - 8, 5, 16, 1);
    R(c, trim.b, cx - 7, 4, 6, 1);
    R(c, trim.h, cx - 1, 4, 3, 1);
    PX(c, trim.b, cx + 4, 2);
    /* cutlass at the hip with a pixel glint */
    if (dir === 'down' || dir === 'right') {
      R(c, OUTP, cx + 8, 21, 3, 9);
      R(c, hilt, cx + 8, 21, 3, 2);
      R(c, blade, cx + 9, 23, 1, 5);
      PX(c, '#ffffff', cx + 9, 23);
      PX(c, '#8fa0a7', cx + 10, 27);
    }
  }

  var NPC_PALS = {
    captain: PIR,
    hoarder: { coat: '#2a9d8f', coat2: '#1f6f66', hat: '#1b3a34', hat2: '#102420', trim: '#f9c74f', boot: '#2b2118', skin: '#e8bd94', skin2: '#bd9068', hair: '#4a3120', beard: '#3a2a1a', blade: '#dbe6ea', hilt: '#c9a227' },
    shipwright: { coat: '#3d5a80', coat2: '#2b4160', hat: '#6a3d24', hat2: '#4a2a18', trim: '#e09f3e', boot: '#2b2118', skin: '#f1c9a5', skin2: '#c99a72', hair: '#8b5a2b', beard: '#8b5a2b', blade: '#dbe6ea', hilt: '#c9a227' },
    tavern: { coat: '#8b5a2b', coat2: '#5c3a21', hat: '#e3d5b8', hat2: '#c9b99a', trim: '#90e0ef', boot: '#2b2118', skin: '#f1c9a5', skin2: '#c99a72', hair: '#3a2318', beard: '#3a2318', blade: '#dbe6ea', hilt: '#c9a227' },
    hunter: { coat: '#386641', coat2: '#26452c', hat: '#6a994e', hat2: '#46692f', trim: '#dda15e', boot: '#2b2118', skin: '#e8bd94', skin2: '#bd9068', hair: '#4a3120', beard: '#4a3120', blade: '#dbe6ea', hilt: '#c9a227' },
    seadog: { coat: '#a4161a', coat2: '#6a040f', hat: '#e3d5b8', hat2: '#c9b99a', trim: '#f9c74f', boot: '#2b2118', skin: '#f1c9a5', skin2: '#c99a72', hair: '#2b2118', beard: '#2b2118', blade: '#f4d58d', hilt: '#f9c74f' }
  };

  function buildCharacters() {
    var dirs = ['down', 'up', 'right'];
    for (var d = 0; d < dirs.length; d++) {
      for (var f = 0; f < 4; f++) {
        var c = cv(32, 40);
        drawCaptain(gc(c), dirs[d], f, PIR);
        pirate[dirs[d]].push(c);
        if (dirs[d] === 'right') pirate.left.push(mirror(c));
      }
    }
    for (var k in NPC_PALS) {
      var arr = [];
      for (var f2 = 0; f2 < 2; f2++) {
        var cc = cv(32, 40);
        drawCaptain(gc(cc), 'down', f2, NPC_PALS[k]);
        arr.push(cc);
      }
      npcArt[k] = arr;
    }
    /* simple 32x32 portraits */
    npcArt.portrait = {};
    ['hoarder', 'shipwright', 'tavern', 'hunter', 'seadog'].forEach(function (key) {
      var c = cv(36, 36);
      var g = gc(c);
      var pal = NPC_PALS[key];
      R(g, '#0a141b', 0, 0, 36, 36);
      R(g, pal.coat2, 6, 22, 24, 14);
      R(g, pal.coat, 7, 23, 22, 10);
      R(g, pal.skin, 12, 10, 12, 14);
      R(g, pal.skin2, 12, 20, 12, 4);
      R(g, pal.hat2, 8, 5, 20, 5);
      R(g, pal.hat, 10, 3, 16, 4);
      R(g, pal.trim, 10, 9, 16, 2);
      R(g, P.ink, 15, 15, 2, 2); R(g, P.ink, 20, 15, 2, 2);
      R(g, pal.beard, 13, 18, 10, 5);
      R(g, pal.skin2, 16, 20, 5, 2);
      R(g, pal.trim, 18, 22, 2, 6);
      npcArt.portrait[key] = c;
    });
  }

  /* ============ SLOOP ============ */
  var LIVERIES = [
    { name: 'CLASSIC OAK', sail: '#fdf6e3', shade: '#d9cbb0', edge: '#b9a98c', hull: '#a9743f', trim: '#f4d58d' },
    { name: 'SOVEREIGN GOLD', sail: '#2a9d8f', shade: '#1f6f66', edge: '#f4d58d', hull: '#a9743f', trim: '#f9c74f' },
    { name: 'SEA DOG CRIMSON', sail: '#a4161a', shade: '#6a040f', edge: '#e3d5b8', hull: '#7a4a26', trim: '#f4d58d' },
    { name: 'GHOSTLY TEAL', sail: '#7ad7d7', shade: '#48cae4', edge: '#caf0f8', hull: '#b8c9c9', trim: '#caf0f8' },
    { name: 'ASHEN CHAR', sail: '#4a4a4a', shade: '#2a2a2a', edge: '#e85d04', hull: '#2b2118', trim: '#e85d04' },
    { name: 'SPECTRAL GHOST SHIP', sail: '#a8e6ee', shade: '#5fb8c8', edge: '#e8ffff', hull: '#6f8f9a', trim: '#9ffcff' }
  ];
  var SHIPPARTS = {
    cannon: { iron: ['#2b2118', '#6c757d'], brass: ['#6a4a12', '#e0a93a'], obsidian: ['#14101c', '#7a4ab0'], ghost: ['#4a7a88', '#caf0f8'], ember: ['#3a1008', '#e85d04'], gilded: ['#5a3d0a', '#ffe08a'], coral: ['#7a2a30', '#ff9a8a'] },
    capstan: { oak: ['#d9a066', '#6b3f1d'], iron: ['#7a7a88', '#2a2a34'], brass: ['#e0a93a', '#6a4a12'], bone: ['#e8e0cc', '#8a7a5a'], ghost: ['#9ffcff', '#2f7a88'], ember: ['#e85d04', '#3a1008'] },
    wheel: { oak: ['#7a5028', '#b27a3c'], brass: ['#e0a93a', '#a8761a'], bone: ['#e8e0cc', '#b0a488'], obsidian: ['#241a34', '#7a4ab0'], ghost: ['#9ffcff', '#5fb8c8'], ember: ['#3a1008', '#e85d04'], gilded: ['#ffe08a', '#a8761a'] }
  };
  var SLOOP = { sets: [], livery: 0, size: 148, spec: {} };
  var S = 3, SW = 148;
  var LANTERN_COL = { warm: '#ffbe5a', ghost: '#7ad7d7', ember: '#e85d04' };

  function bakeSloop(livery, spec) {
    var L = LIVERIES[livery] || LIVERIES[0];
    spec = spec || SLOOP.spec || {};
    SLOOP.spec = spec;
    var sets = [];
    for (var a = 0; a < 16; a++) {
      sets.push([]);
      for (var f = 0; f < 3; f++) {
        var big = cv(SW * S, SW * S);
        var g = gc(big);
        /* hull length by class: sloop, brigantine, galleon */
        var KL = spec.klass || 'sloop';
        var KX = KL === 'galleon' ? 1.18 : KL === 'brigantine' ? 1.09 : 1;
        g.save();
        g.translate(big.width / 2, big.height / 2);
        g.rotate(a * Math.PI / 8);
        g.scale(S * KX, S);

        function poly(pts, col) {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
          g.closePath(); g.fill();
        }

        /* water shadow */
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.beginPath(); g.ellipse(2, 3, 43, 10, 0, 0, Math.PI * 2); g.fill();

        /* hull silhouette */
        poly([[52, 0], [43, -8], [20, -13], [-26, -14], [-44, -10], [-50, -4], [-50, 4],
          [-44, 10], [-26, 14], [20, 13], [43, 8]], '#33200f');
        /* hull planking */
        poly([[49, 0], [40, -6.5], [19, -10.5], [-25, -11.5], [-42, -7.5], [-47, -3], [-47, 3],
          [-42, 7.5], [-25, 11.5], [19, 10.5], [40, 6.5]], L.hull);
        poly([[29, -10.5], [19, -11.5], [-25, -11.5], [-42, -7.5], [-25, -6.5], [19, -6.5]], 'rgba(255,255,255,.13)');
        g.strokeStyle = '#1e1209'; g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(52, 0); g.lineTo(43, -8); g.lineTo(20, -13); g.lineTo(-26, -14);
        g.lineTo(-44, -10); g.lineTo(-50, -4); g.lineTo(-50, 4); g.lineTo(-44, 10);
        g.lineTo(-26, 14); g.lineTo(20, 13); g.lineTo(43, 8); g.closePath(); g.stroke();
        poly([[29, 10.5], [19, 11.5], [-25, 11.5], [-42, 7.5], [-25, 9], [19, 9]], 'rgba(0,0,0,.18)');
        /* deck */
        poly([[45, 0], [37, -5], [17, -8], [-23, -9], [-39, -5.5], [-43, -2], [-43, 2],
          [-39, 5.5], [-23, 9], [17, 8], [37, 5]], '#c8935a');
        g.save();
        g.beginPath();
        g.moveTo(45, 0); g.lineTo(37, -5); g.lineTo(17, -8); g.lineTo(-23, -9);
        g.lineTo(-39, -5.5); g.lineTo(-43, -2); g.lineTo(-43, 2); g.lineTo(-39, 5.5);
        g.lineTo(-23, 9); g.lineTo(17, 8); g.lineTo(37, 5); g.closePath(); g.clip();
        g.strokeStyle = '#9a6738'; g.lineWidth = 1;
        for (var x = -44; x < 48; x += 5.5) {
          g.beginPath(); g.moveTo(x, -12); g.lineTo(x, 12); g.stroke();
        }
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 0.7;
        for (var x2 = -42; x2 < 46; x2 += 5.5) {
          g.beginPath(); g.moveTo(x2 + 1.4, -12); g.lineTo(x2 + 1.4, 12); g.stroke();
        }
        g.restore();
        /* deck rim + gunwale trim */
        g.strokeStyle = 'rgba(20,12,6,.35)'; g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(45, 0); g.lineTo(37, -5); g.lineTo(17, -8); g.lineTo(-23, -9);
        g.lineTo(-39, -5.5); g.lineTo(-43, -2); g.lineTo(-43, 2); g.lineTo(-39, 5.5);
        g.lineTo(-23, 9); g.lineTo(17, 8); g.lineTo(37, 5); g.closePath(); g.stroke();
        g.strokeStyle = L.trim; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-45, -6); g.lineTo(18, -9.5); g.lineTo(37, -6); g.stroke();
        g.beginPath(); g.moveTo(-45, 6); g.lineTo(18, 9.5); g.lineTo(37, 6); g.stroke();
        /* bowsprit */
        g.strokeStyle = '#5c3a21'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(44, 0); g.lineTo(62, 0); g.stroke();
        g.strokeStyle = L.trim; g.lineWidth = 1;
        g.beginPath(); g.moveTo(48, 0); g.lineTo(58, 0); g.stroke();
        /* cannons: a barrel in each gunport, muzzle ring pointing out over the water,
           carriage on the deck behind the port. More ports on the bigger hulls. */
        var CN = SHIPPARTS.cannon[spec.cannon] || SHIPPARTS.cannon.iron;
        /* two ports a side, set in the gaps between the sails so the barrels read */
        var GUNX = KL === 'galleon' ? [-13, 13] : KL === 'brigantine' ? [-26, 0] : [-20, 20];
        for (var gi = 0; gi < GUNX.length; gi++) {
          for (var gs = -1; gs <= 1; gs += 2) {
            var gx = GUNX[gi], gy = gs * 10;
            /* gunport notch cut into the gunwale */
            g.fillStyle = '#1e1209'; g.fillRect(gx - 2, gs < 0 ? gy - 3 : gy, 5, 3);
            /* carriage on the deck behind the port */
            g.fillStyle = '#5c3a21'; g.fillRect(gx - 3, gs < 0 ? gy + 1 : gy - 3, 6, 2);
            /* the gun sits inside the gunwale: a dark port, a barrel just inside it and a bright
               muzzle face. Nothing pokes out past the hull, so it can never read as an oar. */
            var by = gs < 0 ? gy - 8 : gy + 1;
            var my = gs < 0 ? gy - 6 : gy + 4;
            g.fillStyle = CN[0]; g.fillRect(gx - 2, by, 4, 8);
            g.fillStyle = CN[1]; g.fillRect(gx - 2, by, 4, 1);
            g.fillStyle = CN[1]; g.fillRect(gx - 2, my, 4, 2);
            g.fillStyle = '#14100c'; g.fillRect(gx - 1, my, 2, 1);
            g.fillStyle = '#1e1209'; g.fillRect(gx - 3, gs < 0 ? gy - 3 : gy + 1, 6, 2);
          }
        }
        /* capstan, hatch, barrels */
        var CP = SHIPPARTS.capstan[spec.capstan] || SHIPPARTS.capstan.oak;
        g.fillStyle = CP[0]; g.fillRect(-33, -3, 6, 6);
        g.fillStyle = CP[1]; g.fillRect(-31, -1, 2, 2);
        g.fillRect(-34, -1, 1, 2); g.fillRect(-27, -1, 1, 2);
        /* helm wheel at the stern */
        var WH = SHIPPARTS.wheel[spec.wheel] || SHIPPARTS.wheel.oak;
        g.fillStyle = WH[1]; g.fillRect(-41, -4, 1, 8); g.fillRect(-44, -1, 7, 2);
        g.fillStyle = WH[0]; g.fillRect(-42, -3, 3, 6); g.fillRect(-43, -2, 5, 4);
        g.fillStyle = '#14100c'; g.fillRect(-41, -1, 1, 2);
        g.fillStyle = L.trim; g.fillRect(-18, -5, 9, 10);
        g.fillStyle = '#3d2412'; g.fillRect(-17, -4, 7, 8);
        g.fillStyle = '#3d2412'; g.fillRect(-16, -3, 5, 1); g.fillRect(-16, 1, 5, 1);
        g.fillStyle = '#8b5a2b'; g.fillRect(22, 5, 5, 4);
        g.fillStyle = '#5c3a21'; g.fillRect(22, 6, 5, 1);
        /* stern flag */
        g.fillStyle = '#5c3a21'; g.fillRect(-51, -9, 2, 7);
        g.fillStyle = L.edge; g.fillRect(-49, -9, 7, 5);
        g.fillStyle = L.sail; g.fillRect(-49, -8, 5, 3);

        /* mast base */
        /* masts and canvas: one for a sloop, two for a brigantine, three for a galleon */
        var MASTS = KL === 'galleon'
          ? [[-30, 11, 26], [-4, 13, 34], [22, 10, 24]]
          : KL === 'brigantine'
            ? [[-14, 14, 32], [16, 11, 26]]
            : [[-1, 21, 42]];
        var MAIN = KL === 'galleon' ? 1 : 0;
        for (var mi = 0; mi < MASTS.length; mi++) {
          var mx = MASTS[mi][0], chord = MASTS[mi][1], half = MASTS[mi][2];
          var isMain = mi === MAIN;
          /* mast base */
          g.fillStyle = '#4a2c17'; g.fillRect(mx - 2, -3, 5, 6);
        if (f === 0) {
          /* furled canvas rolled along the yard */
          var fl = Math.round(half * 0.6) + 1;
          g.fillStyle = '#4a2c17';
          g.beginPath(); g.ellipse(mx - 1, 0, 3.6, fl, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#c9b99a';
          g.beginPath(); g.ellipse(mx - 2, 0, 2.6, fl - 2, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#8f7d5e';
          g.beginPath(); g.ellipse(mx - 4, 0, 1.4, fl - 3, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#7a4a26';
          for (var yy0 = -fl + 7; yy0 <= fl - 7; yy0 += 9) g.fillRect(mx - 6, yy0, 6, 1.4);
          g.fillStyle = L.trim; g.fillRect(mx - 8, -fl - 1, 1.6, fl * 2 + 2);
          g.fillStyle = '#5c3a21'; g.fillRect(mx - 5, -2, 8, 4);
        } else {
          var bill = f === 2 ? 5 : 2;
          /* the canvas must stay inside the hull beam: a sail wider than the ship reads as a slab,
             and its yard sticks out like an oar. Clamp the span to the beam. */
          var span = Math.min(half, KL === 'galleon' ? 14 : KL === 'brigantine' ? 13 : 12);
          var top = -span, bot = span;
          var sx0 = mx - 6, sx1 = mx - 6 + chord + bill;
          function sailShape(a0, a1, color) {
            g.fillStyle = color;
            var radius = Math.max(4, Math.round(chord * 0.3));
            for (var yy = top; yy <= bot; yy++) {
              var ins = 0;
              if (yy < top + radius) ins = Math.round((radius - (yy - top)) * 0.8);
              else if (yy > bot - radius) ins = Math.round((radius - (bot - yy)) * 0.8);
              var lx = a0 + ins, rx = a1 - ins;
              if (rx > lx) g.fillRect(lx, yy, rx - lx, 1);
            }
          }
          /* sail shadow on the deck */
          g.fillStyle = 'rgba(0,0,0,.16)';
          g.beginPath(); g.ellipse(mx + 5, 2, Math.min(Math.round(chord * 0.7), 12), Math.min(Math.round(half * 0.64), 12), 0, 0, Math.PI * 2); g.fill();
          /* canvas */
          sailShape(sx0, sx1, L.shade);
          sailShape(sx0 + 1, sx1 - 2, L.sail);
          /* painted sail emblem for the reward sets */
          if (window.SailMotif && spec.motif) { try { SailMotif.draw(g, mx, top, bot, chord, spec, L); } catch (e) { } }
          /* seams + reef band */
          g.fillStyle = 'rgba(60,40,20,.32)';
          var seam = Math.max(3, Math.round(chord / 4));
          for (var sx = 0; sx < chord - 3; sx += seam) {
            g.fillRect(sx0 + 6 + sx, top + 4, 1, (bot - top) - 8);
          }
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(sx0 + 1, top + 1, chord + bill - 2, 1.6);
          g.fillStyle = 'rgba(0,0,0,.15)';
          g.fillRect(sx0 + 2, top + 9, chord + bill - 4, 1.5);
          g.fillRect(sx0 + 2, bot - 10, chord + bill - 4, 1.5);
          g.fillStyle = 'rgba(255,255,255,.22)';
          g.fillRect(sx0 + 2, top + 5, 3, (bot - top) - 10);
          /* bolt rope around the leech */
          g.strokeStyle = 'rgba(0,0,0,.30)'; g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(sx1 - 2, top + 6); g.lineTo(sx1 - 2, bot - 6); g.stroke();
          /* brace ropes: short, dark and tied to the yard, so they never read as oars */
          g.strokeStyle = 'rgba(58,40,24,.55)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(sx1 - 1, top + 6); g.lineTo(mx - 9, top - 1); g.stroke();
          g.beginPath(); g.moveTo(sx1 - 1, bot - 6); g.lineTo(mx - 9, bot + 1); g.stroke();
          /* yard, mast, caps */
          g.strokeStyle = '#4a2c17'; g.lineWidth = 2.6;
          g.beginPath(); g.moveTo(mx - 12, top + 1); g.lineTo(mx - 12, bot - 1); g.stroke();
          g.fillStyle = '#5c3a21'; g.fillRect(mx - 5, -3, 8, 6);
          g.fillStyle = '#3d2412'; g.fillRect(mx - 15, top - 1, 4, 3); g.fillRect(mx - 15, bot - 2, 4, 3);
          g.fillStyle = '#3d2412';
          g.fillRect(mx - 14, top + 3, 3, 2); g.fillRect(mx - 14, -1, 3, 2); g.fillRect(mx - 14, bot - 5, 3, 2);
          /* no masthead pennant on the top-down sprite: it floated outside the hull and read as a stick */
          /* sail emblem, stitched cloth, on the main sail only */
          var em = spec.emblem || 'none';
          if (isMain && em !== 'none') {
            var ex = mx + 2, ey = -3;
            if (em === 'skull') {
              g.fillStyle = '#fdf6e3'; g.fillRect(ex - 3, ey - 3, 7, 5);
              g.fillRect(ex - 2, ey + 2, 5, 2);
              g.fillStyle = '#0a141b'; g.fillRect(ex - 2, ey - 2, 2, 2); g.fillRect(ex + 1, ey - 2, 2, 2);
              g.fillStyle = '#0a141b'; g.fillRect(ex - 1, ey + 2, 1, 1); g.fillRect(ex + 1, ey + 2, 1, 1);
            } else if (em === 'cutlass') {
              g.strokeStyle = '#dbe6ea'; g.lineWidth = 1.4;
              g.beginPath(); g.moveTo(ex - 4, ey + 4); g.lineTo(ex + 4, ey - 4); g.stroke();
              g.beginPath(); g.moveTo(ex + 4, ey + 4); g.lineTo(ex - 4, ey - 4); g.stroke();
              g.fillStyle = L.trim; g.fillRect(ex - 5, ey + 3, 2, 2); g.fillRect(ex + 3, ey + 3, 2, 2);
            } else if (em === 'kraken') {
              g.fillStyle = '#2a9d8f'; g.fillRect(ex - 2, ey - 4, 5, 4);
              g.fillStyle = '#52b788';
              g.fillRect(ex - 4, ey, 2, 4); g.fillRect(ex + 3, ey, 2, 4); g.fillRect(ex - 1, ey, 2, 5);
              g.fillStyle = '#0a141b'; g.fillRect(ex, ey - 2, 1, 1);
            } else if (window.Art && Art.EMB && Art.EMB[em]) {
              Art.EMB[em](g, ex, ey, L);
            } else if (em === 'sun') {
              g.fillStyle = '#f9c74f'; g.fillRect(ex - 2, ey - 2, 5, 5);
              g.fillStyle = '#e09f3e';
              g.fillRect(ex - 1, ey - 5, 1, 2); g.fillRect(ex - 1, ey + 4, 1, 2);
              g.fillRect(ex - 5, ey - 1, 2, 1); g.fillRect(ex + 4, ey - 1, 2, 1);
            }
            g.fillStyle = 'rgba(0,0,0,.20)';
            g.fillRect(ex - 6, ey + 6, 13, 1);
          }
        }
        }

        /* figurehead on the bow */
        var fg = spec.figurehead || 'none';
        if (fg !== 'none') {
          g.fillStyle = '#5c3a21'; g.fillRect(50, -1, 5, 2);
          if (fg === 'mermaid') {
            g.fillStyle = '#2a9d8f'; g.fillRect(55, -2, 4, 4);
            g.fillStyle = '#f1c9a5'; g.fillRect(56, -4, 3, 2);
            g.fillStyle = '#e09f3e'; g.fillRect(55, 2, 5, 1);
            g.fillStyle = '#f9c74f'; g.fillRect(58, -5, 1, 1);
          } else if (fg === 'dragon') {
            g.fillStyle = '#a4161a'; g.fillRect(55, -2, 5, 4);
            g.fillStyle = '#6a040f'; g.fillRect(59, -1, 2, 2);
            g.fillStyle = '#f9c74f'; g.fillRect(56, -3, 1, 2); g.fillRect(58, -3, 1, 2);
            g.fillStyle = '#fdf6e3'; g.fillRect(60, 0, 1, 1);
          } else if (window.SailMotif && SailMotif.figurehead && SailMotif.figurehead(g, 0, 0, spec.figurehead)) {
            /* custom bow piece drawn by the sail module */
          } else if (window.Art && Art.FIG && Art.FIG[fg]) {
            Art.FIG[fg](g, L);
          } else if (fg === 'skull') {
            g.fillStyle = '#fdf6e3'; g.fillRect(55, -3, 4, 4);
            g.fillStyle = '#0a141b'; g.fillRect(56, -2, 1, 1); g.fillRect(58, -2, 1, 1);
            g.fillStyle = '#adb5bd'; g.fillRect(55, 1, 4, 1);
          }
        }
        /* stern lantern in the crew colour */
        var lc = LANTERN_COL[spec.lantern] || LANTERN_COL.warm;
        g.fillStyle = '#3d2412'; g.fillRect(-54, -11, 2, 4);
        g.fillStyle = lc; g.fillRect(-55, -9, 4, 3);
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-54, -8, 1, 1);

        g.restore();
        sets[a].push(crisp(big, SW, SW, S));
      }
    }
    SLOOP.sets = sets;
    SLOOP.livery = livery;
  }

  /* ============ UI / FONT ============ */
  var FONT_COLORS = {
    white: '#fdf6e3', dark: '#0a141b', gold: '#f9c74f', red: '#c1121f',
    teal: '#90e0ef', green: '#a7c957', grey: '#adb5bd', brown: '#e09f3e', black: '#000000',
    ink: '#241811', gold2: '#f4b41b', parch: '#e8d5a7', navy: '#1b1410'
  };
  var FONTS = {};
  var fontChars = Object.keys(GLYPHS);

  function buildFonts() {
    Object.keys(FONT_COLORS).forEach(function (key) {
      var atl = cv(fontChars.length * SPACING + 2, FONT_H + 1);
      var c = gc(atl);
      for (var i = 0; i < fontChars.length; i++) {
        var g = GLYPHS[fontChars[i]];
        c.fillStyle = FONT_COLORS[key];
        for (var row = 0; row < FONT_H; row++) {
          var bits = g[row] || 0;
          for (var col = 0; col < FONT_W; col++) {
            if (bits & (1 << (FONT_W - 1 - col))) c.fillRect(i * SPACING + col, row, 1, 1);
          }
        }
      }
      FONTS[key] = atl;
    });
  }
  function text(ctx, str, x, y, opt) {
    opt = opt || {};
    var scale = opt.scale || 1;
    var color = opt.color || 'white';
    var atlas = FONTS[color] || FONTS.white;
    var shadow = opt.shadow === undefined ? 'dark' : opt.shadow;
    var s = String(str);
    var w = s.length * SPACING * scale - scale;
    if (opt.align === 'center') x -= Math.floor(w / 2);
    if (opt.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    for (var i = 0; i < s.length; i++) {
      var ch = s[i].toUpperCase();
      var idx = fontChars.indexOf(ch);
      if (idx < 0) idx = fontChars.indexOf('?');
      var sx = idx * SPACING;
      var dx = x + i * SPACING * scale;
      if (shadow) {
        ctx.drawImage(FONTS[shadow] || FONTS.dark, sx, 0, FONT_W, FONT_H, dx + scale, y + scale, FONT_W * scale, FONT_H * scale);
      }
      ctx.drawImage(atlas, sx, 0, FONT_W, FONT_H, dx, y, FONT_W * scale, FONT_H * scale);
    }
    return w;
  }
  function textWidth(str, scale) { scale = scale || 1; return String(str).length * SPACING * scale - scale; }
  function wrap(str, maxChars) {
    var words = String(str).split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (t.length > maxChars && cur) { lines.push(cur); cur = words[i]; }
      else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* GBA window frames: dark mahogany/navy border, inner keyline, dithered fill */
  function panel(ctx, x, y, w, h, style) {
    x = Math.round(x); y = Math.round(y);
    w = Math.round(w); h = Math.round(h);
    if (style === 'none') return;
    if (style === 'parch') {
      R(ctx, '#1b1410', x - 2, y - 2, w + 4, h + 4);
      R(ctx, '#3b2a1c', x - 1, y - 1, w + 2, h + 2);
      R(ctx, '#e8d5a7', x, y, w, h);
      dith(ctx, x + 2, y + 2, w - 4, h - 4, '#dcc794', 4);
      dith(ctx, x + 4, y + 4, w - 8, h - 8, '#f2e3bf', 2);
      R(ctx, '#cbb37c', x, y, w, 1); R(ctx, '#cbb37c', x, y + h - 1, w, 1);
      R(ctx, '#cbb37c', x, y, 1, h); R(ctx, '#cbb37c', x + w - 1, y, 1, h);
      R(ctx, '#a8905e', x + 1, y + 1, w - 2, 1);
      /* ink corner studs */
      [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]].forEach(function (p) {
        R(ctx, '#241811', p[0], p[1], 2, 2);
        PX(ctx, '#f4b41b', p[0], p[1]);
      });
    } else if (style === 'wood') {
      R(ctx, '#1b1410', x - 2, y - 2, w + 4, h + 4);
      R(ctx, '#4a2c17', x - 1, y - 1, w + 2, h + 2);
      R(ctx, '#6b4226', x, y, w, h);
      for (var py = y; py < y + h; py += 6) {
        R(ctx, (py / 6) % 2 ? '#7a4a26' : '#6b4226', x, py, w, 5);
        R(ctx, '#4a2c17', x, py + 5, w, 1);
      }
      dith(ctx, x, y, w, h, '#8a5a30', 3);
      R(ctx, '#a9743f', x + 1, y + 1, w - 2, 1);
      R(ctx, '#3d2412', x + 1, y + h - 2, w - 2, 1);
      R(ctx, '#cbb37c', x, y, 1, h); R(ctx, '#cbb37c', x + w - 1, y, 1, h);
      [[x + 2, y + 2], [x + w - 5, y + 2], [x + 2, y + h - 5], [x + w - 5, y + h - 5]].forEach(function (p) {
        R(ctx, '#1b1410', p[0] - 1, p[1] - 1, 5, 5);
        R(ctx, '#c9a227', p[0], p[1], 3, 3);
        PX(ctx, '#fff6d8', p[0], p[1]);
      });
    } else {
      R(ctx, '#1b1410', x - 1, y - 1, w + 2, h + 2);
      R(ctx, '#1a2430', x, y, w, h);
      dith(ctx, x + 1, y + 1, w - 2, h - 2, '#263646', 4);
      dith(ctx, x + 3, y + 3, w - 6, h - 6, '#22303e', 3);
      R(ctx, '#3f6f80', x, y, w, 1); R(ctx, '#3f6f80', x, y, 1, h);
      R(ctx, '#0c141c', x, y + h - 1, w, 1); R(ctx, '#0c141c', x + w - 1, y, 1, h);
      R(ctx, '#90e0ef', x + 2, y + 1, 2, 1); R(ctx, '#90e0ef', x + 1, y + 2, 1, 2);
      R(ctx, '#90e0ef', x + w - 4, y + h - 2, 2, 1); R(ctx, '#90e0ef', x + w - 2, y + h - 4, 1, 2);
    }
  }

  /* cosmetic pirate variants (coats, hats, patches, blades) */
  var pirateVariants = {};
  function bakePirateVariant(key, pal, patchCol) {
    if (!key) return pirate;
    if (pirateVariants[key]) return pirateVariants[key];
    var merged = {};
    for (var k in PIR) merged[k] = PIR[k];
    if (pal) for (var k2 in pal) if (k2 !== 'name') merged[k2] = pal[k2];
    if (patchCol) merged.patch = patchCol;
    var set = { down: [], up: [], left: [], right: [] };
    ['down', 'up', 'right'].forEach(function (dir) {
      for (var f = 0; f < 4; f++) {
        var c = cv(32, 40);
        var gg = gc(c);
        drawCaptain(gg, dir, f, merged);
        /* silhouette overlays for the reward sets (spiked pauldrons, tentacle hoods, plate, tatters) */
        if (window.Costume) { try { Costume.draw(gg, dir, f, merged); } catch (e) { } }
        set[dir].push(c);
        if (dir === 'right') set.left.push(mirror(c));
      }
    });
    pirateVariants[key] = set;
    return set;
  }
  function pirateFor(key) { return pirateVariants[key] || pirate; }

  var icons = {};
  function buildIcons() {
    icons.coin = cv(12, 12);
    (function (c) {
      ell(c, '#c9a227', 6, 6, 5, 5); ell(c, '#f9c74f', 6, 6, 4, 4);
      ell(c, '#ffd166', 6, 5, 2, 2); R(c, '#c9a227', 4, 4, 1, 1);
      R(c, '#e09f3e', 8, 8, 2, 1);
    })(gc(icons.coin));
    icons.chest = cv(14, 12);
    (function (c) {
      R(c, '#5c3a21', 0, 4, 14, 8); R(c, '#8b5a2b', 1, 5, 12, 6);
      R(c, '#5c3a21', 0, 1, 14, 4); R(c, '#a9743f', 1, 2, 12, 2);
      R(c, '#f9c74f', 1, 4, 12, 1); R(c, '#f9c74f', 6, 3, 2, 7);
    })(gc(icons.chest));
    icons.anchor = cv(12, 14);
    (function (c) {
      R(c, '#adb5bd', 5, 1, 2, 11); R(c, '#adb5bd', 3, 2, 6, 2);
      R(c, '#adb5bd', 1, 8, 2, 2); R(c, '#adb5bd', 9, 8, 2, 2);
      R(c, '#adb5bd', 2, 10, 8, 2); R(c, '#6c757d', 4, 12, 4, 1);
      R(c, '#caf0f8', 5, 1, 1, 3);
    })(gc(icons.anchor));
    icons.sail = cv(14, 14);
    (function (c) {
      R(c, '#5c3a21', 2, 1, 2, 13);
      R(c, '#fdf6e3', 4, 2, 9, 9); R(c, '#d9cbb0', 4, 8, 9, 3);
      R(c, '#caf0f8', 5, 3, 2, 5);
    })(gc(icons.sail));
    icons.map = cv(14, 12);
    (function (c) {
      R(c, '#f4d58d', 1, 1, 12, 10); R(c, '#c9a227', 1, 1, 12, 1);
      R(c, '#b3762c', 3, 4, 6, 1); R(c, '#b3762c', 3, 7, 8, 1);
      R(c, '#a4161a', 9, 6, 2, 2); R(c, '#a4161a', 8, 5, 1, 1); R(c, '#a4161a', 11, 8, 1, 1);
    })(gc(icons.map));
    icons.shovel = cv(12, 14);
    (function (c) {
      R(c, '#8b5a2b', 5, 1, 2, 8); R(c, '#5c3a21', 4, 0, 4, 2);
      R(c, '#adb5bd', 3, 8, 6, 4); R(c, '#6c757d', 3, 11, 6, 2);
      R(c, '#caf0f8', 4, 8, 1, 3);
    })(gc(icons.shovel));
    icons.skull = cv(12, 12);
    (function (c) {
      ell(c, '#fdf6e3', 6, 5, 4, 4); R(c, '#fdf6e3', 3, 7, 6, 3);
      R(c, '#0a141b', 4, 4, 2, 2); R(c, '#0a141b', 7, 4, 2, 2);
      R(c, '#0a141b', 5, 8, 1, 2); R(c, '#0a141b', 7, 8, 1, 2);
    })(gc(icons.skull));
    icons.spy = cv(16, 12);
    (function (c) {
      R(c, '#8b5a2b', 1, 4, 6, 4); R(c, '#b07a45', 2, 5, 4, 2);
      R(c, '#adb5bd', 7, 3, 8, 6); R(c, '#6c757d', 12, 2, 3, 8);
      R(c, '#caf0f8', 15, 4, 1, 4); R(c, '#0a141b', 13, 5, 1, 2);
    })(gc(icons.spy));
    icons.star = cv(10, 10);
    (function (c) {
      R(c, '#ffd166', 4, 0, 2, 10); R(c, '#ffd166', 0, 4, 10, 2);
      R(c, '#fdf6e3', 3, 3, 4, 4); R(c, '#ffd166', 2, 2, 6, 6);
      R(c, '#fdf6e3', 4, 4, 2, 2);
    })(gc(icons.star));
  }

  /* ============ API ============ */
  window.Art = {
    P: P, EMB: {}, FIG: {}, LANTERN_COL: LANTERN_COL, LIVERIES: LIVERIES, SHIPPARTS: SHIPPARTS, PROP: PROP, TILES: T, FOAM: FOAM, FRINGE: FRINGE, SHORE: SHORE, WATER_EDGE: WATER_EDGE, pirate: pirate,
    npc: npcArt, sloop: SLOOP, icons: icons, font: FONTS,
    bakePirateVariant: bakePirateVariant, pirateFor: pirateFor, LANTERN_COL: LANTERN_COL,
    init: function () {
      T.deep = []; T.shallow = [];
      WATERPAT.deep = []; WATERPAT.shallow = [];
      for (var v = 0; v < 3; v++) {
        for (var f = 0; f < 4; f++) {
          T.deep.push(waterFrame(f, false, v));
          T.shallow.push(waterFrame(f, true, v));
          WATERPAT.deep.push(waterPattern(f, false, v));
          WATERPAT.shallow.push(waterPattern(f, true, v));
        }
      }
      T.sand = [mkSand(0), mkSand(1), mkSand(2)];
      T.grass = [mkGrass(0), mkGrass(1), mkGrass(2)];
      T.high = [mkGrass(0, true), mkGrass(1, true), mkGrass(2, true)];
      T.path = [mkPath(0), mkPath(1)];
      T.cliff = [mkCliff(0), mkCliff(1), mkCliff(2), mkCliff(3)];
      T.cliffBody = [mkCliffBody(0), mkCliffBody(1), mkCliffBody(2), mkCliffBody(3)];
      T.cliffFace = [mkCliffFace(0), mkCliffFace(1), mkCliffFace(2), mkCliffFace(3)];
      T.dock = [mkDock(0), mkDock(1)];
      T.bridge = [mkBridge()];
      T.stone = [mkStone(0), mkStone(1)];
      T.cave = [mkCave(0), mkCave(1)];
      T.ramp = [mkRamp()];
      T.rock = [mkRockTile()];
      T.sandbar = [mkHiShallow()];
      T.lava = [mkLava(0), mkLava(1), mkLava(2)];
      /* four biome tilesets, plus their foam, shore lip and grass fringe */
      REGIONS.forEach(function (rg) {
        var set = { dock: T.dock, bridge: T.bridge, ramp: T.ramp, lava: T.lava, rock: T.rock, sandbar: T.sandbar };
        FOAM_R[rg] = []; SHORE_R[rg] = []; FRINGE_R[rg] = [];
        withPal(PALS[rg], function () {
          set.sand = [mkSand(0), mkSand(1), mkSand(2)];
          set.grass = [mkGrass(0), mkGrass(1), mkGrass(2)];
          set.high = [mkGrass(0, true), mkGrass(1, true), mkGrass(2, true)];
          set.path = [mkPath(0), mkPath(1)];
          set.cliff = [mkCliff(0), mkCliff(1), mkCliff(2), mkCliff(3)];
          set.cliffBody = [mkCliffBody(0), mkCliffBody(1), mkCliffBody(2), mkCliffBody(3)];
          set.cliffFace = [mkCliffFace(0), mkCliffFace(1), mkCliffFace(2), mkCliffFace(3)];
          set.stone = [mkStone(0), mkStone(1)];
          set.cave = [mkCave(0), mkCave(1)];
          set.sandbar = [mkHiShallow()];
          buildFoam(FOAM_R[rg]);
          buildShore(SHORE_R[rg]);
          buildFringe(FRINGE_R[rg]);
        });
        TILES_R[rg] = set;
      });
      buildFoam();
      buildWaterEdge();
      buildFringe();
      buildShore();
      buildProps();
      buildCharacters();
      bakeSloop(0);
      buildFonts();
      buildIcons();
    },
    REGIONS: REGIONS,
    PAL: PALS,
    TILES_R: TILES_R,
    FOAM_R: FOAM_R,
    SHORE_R: SHORE_R,
    FRINGE_R: FRINGE_R,
    WATERPAT: WATERPAT,
    OCEAN: OCEAN,
    ocean: ocean,
    bakeSloop: bakeSloop,
    text: text, textWidth: textWidth, wrap: wrap, panel: panel,
    tile: function (id, variant, frame) {
      var arr = T[id];
      if (!arr) arr = T.sand;
      return arr[(variant || 0) % arr.length] || arr[0];
    },
    tone: function (col) { FONT_COLORS[col] = col; }
  };
})();
