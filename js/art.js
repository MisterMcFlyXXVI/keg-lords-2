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
    '[': [0x0E, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0E], ']': [0x0E, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0E],
    '…': [0, 0, 0, 0, 0, 0, 0x15]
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
    /* kill every partial alpha pixel left by the 3x canvas antialiasing: GBA sprites
       are whole pixels or nothing, never a soft fringe */
    var id = o.getImageData(0, 0, w, h), d = id.data;
    for (var i = 3; i < d.length; i += 4) d[i] = d[i] > 96 ? 255 : 0;
    o.putImageData(id, 0, 0);
    return out;
  }
  function mixC(a, b, t) {
    function hx(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    var A = hx(a), B = hx(b);
    function q(v) { v = Math.max(0, Math.min(255, Math.round(v))); return ('0' + v.toString(16)).slice(-2); }
    return '#' + q(A[0] + (B[0] - A[0]) * t) + q(A[1] + (B[1] - A[1]) * t) + q(A[2] + (B[2] - A[2]) * t);
  }
  /* ============ 32-BIT LIMESTONE: FOUR DIRECTIONAL PLANES, NO ALL-OVER MOSAIC ============
     Sun sits high and to the upper left. 1 = sunlit cream, 2 = warm mid, 3 = cool slate,
     4 = deep slate. Every plane is a broad slab, never a per-pixel Voronoi cell. */
  var LS = ['#7d8792', '#a3acb5', '#dfd5b8', '#f4edd4'], LS_EDGE = '#2b303a';
  var MS = ['#183320', '#2d5a36', '#4b8b48', '#7bc462'];
  function hsh(n) {
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    n ^= n >>> 15;
    return (n >>> 0) / 4294967296;
  }
  /* broad bedding slabs + cross joints: two low-frequency planes instead of crackle cells */
  function slabRock(g, W, H, inside, shade, seed) {
    var n = W * H, tone = new Int8Array(n), dist = new Float32Array(n), minX = new Int32Array(H).fill(W), maxX = new Int32Array(H).fill(-1), x, y, p, INF = 1e6;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      p = y * W + x;
      if (!inside(x, y)) { dist[p] = 0; tone[p] = -1; continue; }
      dist[p] = INF;
      if (x < minX[y]) minX[y] = x;
      if (x > maxX[y]) maxX[y] = x;
    }
    /* chamfer distance to the silhouette: the mass reads as a rounded volume, not a flat plate */
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      p = y * W + x; if (tone[p] < 0) continue;
      var d = dist[p];
      if (x > 0) d = Math.min(d, dist[p - 1] + 1);
      if (y > 0) d = Math.min(d, dist[p - W] + 1);
      if (x > 0 && y > 0) d = Math.min(d, dist[p - W - 1] + 1.414);
      if (x + 1 < W && y > 0) d = Math.min(d, dist[p - W + 1] + 1.414);
      dist[p] = d;
    }
    for (y = H - 1; y >= 0; y--) for (x = W - 1; x >= 0; x--) {
      p = y * W + x; if (tone[p] < 0) continue;
      d = dist[p];
      if (x + 1 < W) d = Math.min(d, dist[p + 1] + 1);
      if (y + 1 < H) d = Math.min(d, dist[p + W] + 1);
      if (x + 1 < W && y + 1 < H) d = Math.min(d, dist[p + W + 1] + 1.414);
      if (x > 0 && y + 1 < H) d = Math.min(d, dist[p + W - 1] + 1.414);
      dist[p] = d;
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      p = y * W + x;
      if (tone[p] < 0) continue;
      var v = (x - minX[y]) / Math.max(1, maxX[y] - minX[y]);
      /* surface slope: the left and upper flanks face the sun, the right and lower flanks
         turn to slate. Broad 54/72px beds add angular facet breaks, never per-pixel cells. */
      var gx = (x + 1 < W ? dist[p + 1] : dist[p]) - (x > 0 ? dist[p - 1] : dist[p]);
      var gy = (y + 1 < H ? dist[p + W] : dist[p]) - (y > 0 ? dist[p - W] : dist[p]);
      var lum = 0.70 + gx * 0.15 + gy * 0.11 + (0.5 - v) * 0.10 + (shade(x + 0.5, y + 0.5) - 0.7) * 0.42;
      var fa = Math.floor((x - y * 0.55) / 54), fb = Math.floor((x * 0.35 + y * 0.94) / 72);
      lum += (hsh(fa * 73 + fb * 191 + seed) - 0.5) * 0.13;
      /* 0 = deep slate, 1 = cool slate, 2 = warm cream, 3 = sunlit cream */
      tone[p] = lum < 0.44 ? 0 : lum < 0.60 ? 1 : lum < 0.765 ? 2 : 3;
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      p = y * W + x;
      var t = tone[p];
      if (t < 0) continue;
      var l = x > 0 ? tone[p - 1] : -1, u = y > 0 ? tone[p - W] : -1;
      var drop = Math.min(l >= 0 ? t - l : 0, u >= 0 ? t - u : 0);       /* into shadow */
      var rise = Math.min(l >= 0 ? l - t : 0, u >= 0 ? u - t : 0);       /* into light */
      var c = LS[t];
      if (!inside(x - 1, y) || !inside(x, y - 1)) c = LS[3];             /* sunlit upper-left rim */
      else if (!inside(x + 1, y) || !inside(x, y + 1)) c = LS[0];         /* shaded lower-right rim */
      else if (drop >= 2) c = LS_EDGE;                                    /* crisp 1px ridge */
      else if (rise >= 2) c = LS[3];                                      /* lit lip on the other side */
      else if (rise >= 1 && ((x + y) & 1)) c = LS[Math.min(3, t + 1)];     /* 1px dither at a soft step */
      PX(g, c, x, y);
    }
  }
  /* 1-2px cast shadow on the water/ground south and east of a rock silhouette */
  function rockShadow(c, inside, len) {
    var g = gc(c), W = c.width, H = c.height;
    len = len || 2;
    for (var y = 1; y < H; y++) for (var x = 0; x < W - 1; x++) {
      if (inside(x, y)) continue;
      var hit = false;
      for (var d = 1; d <= len && !hit; d++) if (inside(x, y - d) || inside(x + d, y)) hit = true;
      if (!hit) continue;
      if (len > 1 && ((x + y) & 1)) continue;                            /* 50% checker, 4-tone flat */
      g.fillStyle = 'rgba(18,34,44,.5)';
      g.fillRect(x, y, 1, 1);
    }
  }
  /* lush moss cluster: 4 tones, 1px dark outline, sits flush on a ledge */
  function mossPatch(g, inside, cx, cy, w, h, seed) {
    var r = (seed || 7) >>> 0;
    function rnd() { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }
    var map = {}, x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
    var n = Math.max(5, Math.round(w * h / 20));
    for (var i = 0; i < n; i++) {
      var bx = x0 + Math.round(rnd() * w), by = y0 + Math.round(rnd() * h);
      var rx = 2 + Math.round(rnd() * 3), ry = 1 + Math.round(rnd() * 2);
      for (var yy = -ry; yy <= ry; yy++) for (var xx = -rx; xx <= rx; xx++) {
        if ((xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) > 1) continue;
        var px = bx + xx, py = by + yy;
        if (!inside(px, py)) continue;
        map[px + ',' + py] = yy < -ry * 0.35 ? MS[3] : yy > ry * 0.35 ? MS[1] : (((px + py) & 1) ? MS[2] : MS[1]);
      }
    }
    Object.keys(map).forEach(function (k) {
      var q = k.split(','), px = +q[0], py = +q[1];
      var edge = !map[(px - 1) + ',' + py] || !map[(px + 1) + ',' + py] || !map[px + ',' + (py - 1)] || !map[px + ',' + (py + 1)];
      PX(g, edge ? MS[0] : map[k], px, py);
    });
  }
  /* 1px dark outline around a baked sprite; interior holes are outlined too */
  function outlineSprite(c, col) {
    var w = c.width, h = c.height, g = gc(c), id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (a(x, y) > 96) continue;
      if (a(x - 1, y) > 96 || a(x + 1, y) > 96 || a(x, y - 1) > 96 || a(x, y + 1) > 96) add.push(x, y);
    }
    g.fillStyle = col || '#140d0a';
    for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function thresholdSprite(c) {
    var g = gc(c), id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    for (var i = 3; i < d.length; i += 4) d[i] = d[i] > 96 ? 255 : 0;
    g.putImageData(id, 0, 0);
  }
  function crispShip(big, w, h, s) {
    var out = crisp(big, w, h, s);
    outlineSprite(out, '#140d0a');
    return out;
  }
  /* crisp prop: alpha threshold, 1px outline, then an optional baked contact shadow */
  function addPropArt(name, w, h, fn, ax, ay, shadow) {
    var c = cv(w, h), g = gc(c);
    fn(g, w, h, c);
    thresholdSprite(c);
    outlineSprite(c, '#140d0a');
    if (shadow) shadow(g, w, h);
    PROP[name] = { c: c, w: w, h: h, ax: ax === undefined ? w / 2 : ax, ay: ay === undefined ? h : ay };
    return PROP[name];
  }

  /* ============ TILES ============ */
  var T = {};
  var WATERPAT = {};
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

  function buildPirateRasterFrames(dirs, pal, patchCol) {
    var CW = (window.Costume && Costume.CELL_W) || 48, CH = (window.Costume && Costume.CELL_H) || 64;
    var set = {};
    dirs.forEach(function (dir) {
      set[dir] = [];
      for (var f = 0; f < 4; f++) {
        var c = cv(CW, CH), g0 = gc(c);
        if (window.Costume && Costume.drawPirate) { try { Costume.drawPirate(g0, dir, f, pal); } catch (e) { } }
        set[dir].push(c);
      }
    });
    return set;
  }
  function buildCharacters() {
    var dirs = ['down', 'up', 'right', 'left'];
    var pset = buildPirateRasterFrames(dirs, PIR, null);
    dirs.forEach(function (d) { pirate[d].length = 0; pset[d].forEach(function (c) { pirate[d].push(c); }); });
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
  var SLOOP = { sets: [], layers: [], layerNames: ['hull', 'equipment', 'sails'], livery: 0, size: 148, spec: {} };
  var S = 3, SW = 148;
  var LANTERN_COL = { warm: '#ffbe5a', ghost: '#7ad7d7', ember: '#e85d04' };

  function bakeSloop(livery, spec) {
    var L = LIVERIES[livery] || LIVERIES[0];
    spec = spec || SLOOP.spec || {};
    SLOOP.spec = spec;
    var sets = [], layers = [];
    for (var a = 0; a < 16; a++) {
      sets.push([]);
      layers.push([]);
      for (var f = 0; f < 3; f++) {
        /* three modular layers baked from the same 3x hull frame:
           0 = bare hull + deck, 1 = equipped wheel/capstan/cannons, 2 = masts/sails/figurehead */
        var bigL = [cv(SW * S, SW * S), cv(SW * S, SW * S), cv(SW * S, SW * S)];
        var gL = [gc(bigL[0]), gc(bigL[1]), gc(bigL[2])];
        /* hull length by class: sloop, brigantine, galleon */
        var KL = spec.klass || 'sloop';
        var KX = KL === 'galleon' ? 1.18 : KL === 'brigantine' ? 1.09 : 1;
        for (var li = 0; li < 3; li++) {
          var gl = gL[li];
          gl.save();
          gl.translate(bigL[li].width / 2, bigL[li].height / 2);
          gl.rotate(a * Math.PI / 8);
          gl.scale(S * KX, S);
        }
        var g = gL[0];

        function poly(pts, col) {
          g.fillStyle = col;
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
          g.closePath(); g.fill();
        }
        /* integer Bresenham in the local hull frame: every rigging line lands on whole 3x pixels */
        function ln(x0, y0, x1, y1, col, th) {
          x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
          th = th || 1;
          var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
          g.fillStyle = col;
          for (;;) {
            g.fillRect(x0 - (th >> 1), y0 - (th >> 1), th, th);
            if (x0 === x1 && y0 === y1) break;
            var e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
          }
        }
        /* solid dithered ellipse shadow: no alpha, just two dark tones in a checker */
        (function (cx, cy, rx, ry) {
          for (var yy = -ry; yy <= ry; yy++) {
            var t = 1 - (yy * yy) / (ry * ry + 0.4);
            if (t < 0) continue;
            var ww = Math.round(rx * Math.sqrt(t));
            for (var xx = -ww; xx <= ww; xx++) {
              if (((xx + yy) & 1) === 0) g.fillRect(cx + xx, cy + yy, 1, 1);
            }
          }
        })(2, 3, 43, 10);

        /* hull silhouette */
        poly([[52, 0], [43, -8], [20, -13], [-26, -14], [-44, -10], [-50, -4], [-50, 4],
          [-44, 10], [-26, 14], [20, 13], [43, 8]], '#33200f');
        /* hull planking */
        poly([[49, 0], [40, -6.5], [19, -10.5], [-25, -11.5], [-42, -7.5], [-47, -3], [-47, 3],
          [-42, 7.5], [-25, 11.5], [19, 10.5], [40, 6.5]], L.hull);
        poly([[29, -10.5], [19, -11.5], [-25, -11.5], [-42, -7.5], [-25, -6.5], [19, -6.5]], mixC(L.hull, '#fff6d8', 0.26));
        /* hull outline as four integer segments, not a 1.8px antialiased stroke */
        ln(52, 0, 43, -8, '#1e1209', 2); ln(43, -8, 20, -13, '#1e1209', 2);
        ln(20, -13, -26, -14, '#1e1209', 2); ln(-26, -14, -44, -10, '#1e1209', 2);
        ln(-44, -10, -50, -4, '#1e1209', 2); ln(-50, -4, -50, 4, '#1e1209', 2);
        ln(-50, 4, -44, 10, '#1e1209', 2); ln(-44, 10, -26, 14, '#1e1209', 2);
        ln(-26, 14, 20, 13, '#1e1209', 2); ln(20, 13, 43, 8, '#1e1209', 2); ln(43, 8, 52, 0, '#1e1209', 2);
        poly([[29, 10.5], [19, 11.5], [-25, 11.5], [-42, 7.5], [-25, 9], [19, 9]], mixC(L.hull, '#120b06', 0.34));
        /* deck */
        poly([[45, 0], [37, -5], [17, -8], [-23, -9], [-39, -5.5], [-43, -2], [-43, 2],
          [-39, 5.5], [-23, 9], [17, 8], [37, 5]], '#c8935a');
        g.save();
        g.beginPath();
        g.moveTo(45, 0); g.lineTo(37, -5); g.lineTo(17, -8); g.lineTo(-23, -9);
        g.lineTo(-39, -5.5); g.lineTo(-43, -2); g.lineTo(-43, 2); g.lineTo(-39, 5.5);
        g.lineTo(-23, 9); g.lineTo(17, 8); g.lineTo(37, 5); g.closePath(); g.clip();
        for (var x = -44; x < 48; x += 5.5) ln(x, -12, x, 12, '#9a6738', 1);
        for (var x2 = -42; x2 < 46; x2 += 5.5) ln(x2 + 1.4, -12, x2 + 1.4, 12, mixC(L.hull, '#fff6d8', 0.22), 1);
        g.restore();
        /* deck rim + gunwale trim */
        ln(45, 0, 37, -5, '#2a1a0e', 1); ln(37, -5, 17, -8, '#2a1a0e', 1); ln(17, -8, -23, -9, '#2a1a0e', 1);
        ln(-23, -9, -39, -5.5, '#2a1a0e', 1); ln(-39, -5.5, -43, -2, '#2a1a0e', 1); ln(-43, -2, -43, 2, '#2a1a0e', 1);
        ln(-43, 2, -39, 5.5, '#2a1a0e', 1); ln(-39, 5.5, -23, 9, '#2a1a0e', 1); ln(-23, 9, 17, 8, '#2a1a0e', 1);
        ln(17, 8, 37, 5, '#2a1a0e', 1); ln(37, 5, 45, 0, '#2a1a0e', 1);
        ln(-45, -6, 18, -9.5, L.trim, 2); ln(18, -9.5, 37, -6, L.trim, 2);
        ln(-45, 6, 18, 9.5, L.trim, 2); ln(18, 9.5, 37, 6, L.trim, 2);
        /* bowsprit */
        ln(44, 0, 62, 0, '#5c3a21', 3);
        ln(48, 0, 58, 0, L.trim, 1);
        /* ---------- layer 2: equipment (cannons, capstan, wheel, hatch, flag) ---------- */
        g = gL[1];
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

        /* ---------- layer 3: sails and figurehead ---------- */
        g = gL[2];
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
          ell(g, '#4a2c17', mx - 1, 0, 4, fl);
          ell(g, '#c9b99a', mx - 2, 0, 3, fl - 2);
          ell(g, '#8f7d5e', mx - 4, 0, 1, fl - 3);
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
          /* sail shadow on the deck: two solid dithered tones */
          var srx = Math.min(Math.round(chord * 0.7), 12), sry = Math.min(Math.round(half * 0.64), 12);
          for (var sy2 = -sry; sy2 <= sry; sy2++) {
            var st2 = 1 - (sy2 * sy2) / (sry * sry + 0.4);
            if (st2 < 0) continue;
            var sw2 = Math.round(srx * Math.sqrt(st2));
            for (var sx2 = -sw2; sx2 <= sw2; sx2++) if (((sx2 + sy2) & 1) === 0) g.fillRect(mx + 5 + sx2, 2 + sy2, 1, 1);
          }
          /* canvas */
          sailShape(sx0, sx1, L.shade);
          sailShape(sx0 + 1, sx1 - 2, L.sail);
          /* painted sail emblem for the reward sets */
          if (window.SailMotif && spec.motif) { try { SailMotif.draw(g, mx, top, bot, chord, spec, L); } catch (e) { } }
          /* seams + reef band: solid mixed tones and integer rows, no translucent boxes */
          var SEAMC = mixC(L.sail, '#2a1a0e', 0.34), SHADC = mixC(L.shade, '#0a141b', 0.4), LITC = mixC(L.sail, '#fff6d8', 0.34);
          var seam = Math.max(3, Math.round(chord / 4));
          for (var sx = 0; sx < chord - 3; sx += seam) {
            g.fillStyle = SEAMC; g.fillRect(sx0 + 6 + sx, top + 4, 1, (bot - top) - 8);
          }
          g.fillStyle = SHADC; g.fillRect(sx0 + 1, top + 1, chord + bill - 2, 2);
          g.fillStyle = SHADC; g.fillRect(sx0 + 2, top + 9, chord + bill - 4, 2);
          g.fillRect(sx0 + 2, bot - 10, chord + bill - 4, 2);
          g.fillStyle = LITC; g.fillRect(sx0 + 2, top + 5, 3, (bot - top) - 10);
          /* bolt rope around the leech */
          ln(sx1 - 2, top + 6, sx1 - 2, bot - 6, '#2a1a0e', 1);
          /* brace ropes: short, dark and tied to the yard, so they never read as oars */
          ln(sx1 - 1, top + 6, mx - 9, top - 1, '#3a2818', 1);
          ln(sx1 - 1, bot - 6, mx - 9, bot + 1, '#3a2818', 1);
          /* yard, mast, caps */
          ln(mx - 12, top + 1, mx - 12, bot - 1, '#4a2c17', 3);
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
              ln(ex - 4, ey + 4, ex + 4, ey - 4, '#dbe6ea', 1);
              ln(ex + 4, ey + 4, ex - 4, ey - 4, '#dbe6ea', 1);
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
        /* lantern is ship equipment: mount it on the equipment layer */
        g = gL[1];
        var lc = LANTERN_COL[spec.lantern] || LANTERN_COL.warm;
        g.fillStyle = '#3d2412'; g.fillRect(-54, -11, 2, 4);
        g.fillStyle = lc; g.fillRect(-55, -9, 4, 3);
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-54, -8, 1, 1);

        for (var lr = 0; lr < 3; lr++) gL[lr].restore();
        /* composite all three layers at 3x before the crisp pass, so existing
           single-sprite consumers keep the exact baked silhouette */
        var bigAll = cv(SW * S, SW * S), ga = gc(bigAll);
        ga.drawImage(bigL[0], 0, 0); ga.drawImage(bigL[1], 0, 0); ga.drawImage(bigL[2], 0, 0);
        sets[a].push(crispShip(bigAll, SW, SW, S));
        var layerSet = {
          hull: crisp(bigL[0], SW, SW, S),
          equipment: crisp(bigL[1], SW, SW, S),
          sails: crisp(bigL[2], SW, SW, S)
        };
        outlineSprite(layerSet.hull, '#140d0a');
        layers[a].push(layerSet);
      }
    }
    SLOOP.sets = sets;
    SLOOP.layers = layers;
    SLOOP.livery = livery;
  }

  /* Draw a baked sloop as its modular layers in one crisp pass.
     frame 0 = furled harbor rig, 1 = half sail, 2 = full billowing sail. */
  function drawSloopLayers(ctx, idx, frame, x, y, size, opt) {
    opt = opt || {};
    idx = ((idx % 16) + 16) % 16;
    frame = Math.max(0, Math.min(2, frame | 0));
    var set = SLOOP.layers[idx] && SLOOP.layers[idx][frame];
    size = size || SLOOP.size;
    var half = size / 2;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (ctx.mozImageSmoothingEnabled !== undefined) ctx.mozImageSmoothingEnabled = false;
    if (ctx.webkitImageSmoothingEnabled !== undefined) ctx.webkitImageSmoothingEnabled = false;
    if (opt.alpha !== undefined) ctx.globalAlpha = opt.alpha;
    if (opt.rotate) { ctx.translate(x, y); ctx.rotate(opt.rotate); x = 0; y = 0; }
    var px = Math.round(x - half), py = Math.round(y - half);
    if (set && set.hull && set.equipment && set.sails) {
      ctx.drawImage(set.hull, px, py, size, size);
      ctx.drawImage(set.equipment, px, py, size, size);
      ctx.drawImage(set.sails, px, py, size, size);
    } else if (SLOOP.sets[idx] && SLOOP.sets[idx][frame]) {
      ctx.drawImage(SLOOP.sets[idx][frame], px, py, size, size);
    }
    ctx.restore();
  }

  /* ============ UI / FONT ============ */
  var FONT_COLORS = {
    white: '#fdf6e3', dark: '#0a141b', gold: '#f9c74f', red: '#c1121f',
    teal: '#90e0ef', green: '#a7c957', grey: '#adb5bd', brown: '#e09f3e', black: '#000000',
    ink: '#241811', gold2: '#f4b41b', parch: '#e8d5a7', navy: '#1b1410',
    brass: '#d4a84f', bone: '#efe3c6', steel: '#9aa7b2'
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
    if (style === 'hud') {
      /* brass / bone / steel HUD plate shared with the cast-off sequence */
      R(ctx, '#14100d', x - 2, y - 2, w + 4, h + 4);
      R(ctx, '#9aa7b2', x, y, w, h);
      R(ctx, '#1c2226', x + 1, y + 1, w - 2, h - 2);
      R(ctx, '#252d33', x + 1, y + 1, w - 2, 1);
      R(ctx, '#343e45', x + 1, y + h - 2, w - 2, 1);
      R(ctx, '#d4a84f', x + 2, y + 2, 2, 2); R(ctx, '#d4a84f', x + w - 4, y + 2, 2, 2);
      R(ctx, '#d4a84f', x + 2, y + h - 4, 2, 2); R(ctx, '#d4a84f', x + w - 4, y + h - 4, 2, 2);
      return;
    }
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
    return buildPirateVariantRaster(key, pal, patchCol);
  }
  function buildPirateVariantRaster(key, pal, patchCol) {
    var merged = {};
    for (var k in PIR) merged[k] = PIR[k];
    if (pal) for (var k2 in pal) if (k2 !== 'name') merged[k2] = pal[k2];
    if (patchCol) merged.patch = patchCol;
    var set = buildPirateRasterFrames(['down', 'up', 'right', 'left'], merged, patchCol);
    pirateVariants[key] = set;
    return set;
  }
  function onCostumeReady() {
    if (window.Costume && Costume.CELL_W === 48 && pirate && pirate.down && pirate.down.length) {
      var dirs = ['down', 'up', 'right', 'left'];
      var pset = buildPirateRasterFrames(dirs, PIR, null);
      dirs.forEach(function (d) {
        if (!pirate[d]) pirate[d] = [];
        pirate[d].length = 0; pset[d].forEach(function (c) { pirate[d].push(c); });
      });
    }
    pirateVariants = {};
    if (window.Cosmetics && Cosmetics.bakePirate) { try { Cosmetics.bakePirate(); } catch (e) { } }
    if (window.Portraits && Portraits.invalidateCaptain) { try { Portraits.invalidateCaptain(); } catch (e2) { } }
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
    P: P, EMB: {}, FIG: {}, LANTERN_COL: LANTERN_COL, LIVERIES: LIVERIES, SHIPPARTS: SHIPPARTS, PROP: PROP, TILES: T, pirate: pirate,
    npc: npcArt, sloop: SLOOP, icons: icons, font: FONTS,
    LS: LS, LS_EDGE: LS_EDGE, MS: MS, slabRock: slabRock, rockShadow: rockShadow, mossPatch: mossPatch,
    bakePirateVariant: bakePirateVariant, pirateFor: pirateFor, onCostumeReady: onCostumeReady, LANTERN_COL: LANTERN_COL,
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
      buildProps();
      buildCharacters();
      bakeSloop(0);
      buildFonts();
      buildIcons();
    },
    REGIONS: REGIONS,
    WATERPAT: WATERPAT,
    OCEAN: OCEAN,
    ocean: ocean,
    bakeSloop: bakeSloop,
    drawSloopLayers: drawSloopLayers,
    text: text, textWidth: textWidth, wrap: wrap, panel: panel,
    tone: function (col) { FONT_COLORS[col] = col; }
  };
})();
