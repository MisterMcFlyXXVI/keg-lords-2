/* Ancient Isles — HUD, ship's chart, parchment maps, shop and dialogue */
(function () {
  'use strict';

  var W = 480, H = 320;
  var RANKS = [
    { xp: 0, name: 'ROGUE' }, { xp: 120, name: 'CORSAIR' }, { xp: 320, name: 'BUCCANEER' },
    { xp: 700, name: 'FREEBOOTER' }, { xp: 1400, name: 'PIRATE LORD' }
  ];
  var TIER_NAME = ['CASTAWAY', 'SEAFARER', 'MARAUDER', 'CAPTAIN'];
  var TIER_COLOR = ['brown', 'teal', 'gold', 'red'];

  var MAP_COLORS = {
    0: null, 1: '#d7c39a', 2: '#e0b45f', 3: '#b9b06a', 4: '#93a05c', 5: '#b9b06a',
    6: '#c9a86a', 7: '#8a7248', 8: '#a07b45', 9: '#a07b45', 10: '#a89a7a', 11: '#6a5a44', 12: '#a07b45'
  };

  var SHOP_ITEMS = [
    { kind: 'speed', name: 'SWIFT SAILS', price: 900, desc: 'FULL SAIL SPEED UP BY 25 PERCENT.' },
    { kind: 'turn', name: 'REINFORCED HULL', price: 600, desc: 'TIGHTER TURNS AND SOFTER BUMPS.' },
    { kind: 'shovel', name: 'MASTER SHOVEL', price: 450, desc: 'DIG IN 2 STRIKES. WIDER DIG SPOT.' },
    { kind: 'spy', name: 'SPYGLASS', price: 500, desc: 'ZOOM OUT AT SEA TO SCOUT AHEAD.' },
    { kind: 'livery', value: 1, name: 'SOVEREIGN SAILS', price: 750, desc: 'EMERALD CANVAS WITH GOLD TRIM.' },
    { kind: 'livery', value: 2, name: 'SEA DOG CRIMSON', price: 750, desc: 'BLOOD RED CANVAS, DARK HULL.' },
    { kind: 'livery', value: 3, name: 'GHOSTLY TEAL', price: 1200, desc: 'PALE TEAL CANVAS, GHOST LIGHT.' }
  ];

  function rankFor(xp) {
    var r = RANKS[0], next = null;
    for (var i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) { r = RANKS[i]; next = RANKS[i + 1] || null; }
    }
    return { rank: r, next: next };
  }

  /* Gunpowder keg crest: a sideways crimson-painted barrel in 3/4 view (60x52 px sprite).
     Bulged staves with curved seams, worn paint over wood, two riveted iron hoops, a nailed
     parchment label with a Jolly Roger, and a hemp fuse with a 2-frame spark. flip mirrors it. */
  var KEG = {
    out: '#1b110c', paint: ['#e66445', '#c93b2b', '#9c2320', '#5a1414'], seam: '#3a0d0d',
    wood: ['#8b5a2b', '#6b3f1d'], iron: '#1e222b', iron2: '#2a2f3a', spec: '#4a5366',
    parch: '#efe4c8', parchShade: '#cbb789', ink: '#171412', hemp: ['#b8975a', '#8a6a38'], spark: ['#ff9e1b', '#fff275']
  };
  var KEG_SKULL = ['.XXXXX.', 'XXXXXXX', 'X..X..X', 'XXX.XXX', '.XXXXX.', '.X.X.X.'];
  var KEG_BONES = ['XX.....XX', '.XX...XX.', '..XXXXX..', '.XX...XX.', 'XX.....XX'];
  function kegHalf(c) { var d = (c - 26) / 26; return Math.round(13 + 4 * (1 - d * d)); }
  function drawKeg(ctx, x, y, t, flip) {
    var TOTAL = 60, CY = 34;
    function px(lx, ly, w, h, col) {
      ctx.fillStyle = col;
      ctx.fillRect(flip ? x + TOTAL - lx - w : x + lx, y + ly, w, h);
    }
    function hash(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return (h ^ (h >>> 16)) >>> 0; }
    var P = KEG.paint, seams = [0.28, 0.52, 0.76], c, r;
    /* ground shadow */
    px(5, CY + 20, 52, 2, 'rgba(0,0,0,.28)');
    /* body: one column at a time so the staves bulge in the middle */
    for (c = 0; c <= 52; c++) {
      var h = kegHalf(c), top = CY - h, bot = CY + h, span = bot - top;
      for (r = top; r <= bot; r++) {
        var col;
        if (r === top || r === bot || c === 0 || c === 52) col = KEG.out;
        else {
          var u = (r - top) / span;
          col = u < 0.13 ? P[0] : u < 0.40 ? P[1] : u < 0.74 ? P[2] : P[3];
          for (var q = 0; q < 3; q++) if (r === Math.round(top + seams[q] * span)) col = u < 0.74 ? P[3] : KEG.seam;   /* curved stave seams */
          var g = hash(c, r);
          if (g % 19 === 0) col = KEG.wood[g % 2];                      /* worn paint: bare wood showing */
          else if (g % 41 === 1 && u > 0.13) col = u < 0.5 ? P[0] : P[1];  /* chalky flecks */
        }
        px(c, r, 1, 1, col);
      }
    }
    /* two riveted wrought-iron hoops */
    [11, 37].forEach(function (hc) {
      for (var cc = hc; cc < hc + 4; cc++) {
        var hh = kegHalf(cc), tp = CY - hh, bt = CY + hh;
        for (var rr = tp; rr <= bt; rr++) {
          var ic = (rr === tp || rr === bt) ? KEG.out : (cc === hc || cc === hc + 3) ? KEG.iron : KEG.iron2;
          px(cc, rr, 1, 1, ic);
        }
        px(cc, tp + 1, 1, 1, cc === hc + 1 ? KEG.spec : KEG.iron);          /* specular glint on the top edge */
      }
      px(hc + 1, CY - 6, 1, 1, KEG.spec); px(hc + 2, CY + 6, 1, 1, KEG.spec);  /* rivets */
      px(hc + 1, CY + 6, 1, 1, KEG.out); px(hc + 2, CY - 6, 1, 1, KEG.out);
    });
    /* flat end cap: a full ellipse disc seen at an angle (rim, wood face, two growth rings, bung dot) */
    var ry = kegHalf(52), ecx = 52, erx = 7;
    for (c = ecx - erx; c <= ecx + erx; c++) {
      for (r = CY - ry; r <= CY + ry; r++) {
        var ddx = (c - ecx) / erx, ddy = (r - CY) / ry, dd = ddx * ddx + ddy * ddy;
        if (dd > 1) continue;
        var ec = dd > 0.8 ? KEG.out : dd > 0.62 ? KEG.paint[2]
          : (dd > 0.3 && dd < 0.4) ? KEG.wood[1] : dd < 0.04 ? KEG.out : KEG.wood[0];
        if (dd <= 0.62 && ddy < -0.3 && ec === KEG.wood[0]) ec = '#a9713a';       /* top-lit face */
        px(c, r, 1, 1, ec);
      }
    }
    /* two stubby black legs */
    [8, 41].forEach(function (lc) {
      var lb = CY + kegHalf(lc + 1);
      px(lc, lb, 4, 3, '#171412'); px(lc, lb + 3, 5, 1, '#171412');
    });
    /* parchment label nailed to the belly */
    var lx = 19, ly = CY - 7;
    px(lx, ly, 14, 14, KEG.parch);
    px(lx, ly + 13, 14, 1, KEG.parchShade); px(lx + 13, ly, 1, 14, KEG.parchShade);
    px(lx + 1, ly + 12, 12, 1, KEG.parchShade);
    px(lx + 11, ly, 3, 1, P[2]); px(lx + 12, ly + 1, 2, 1, P[2]);      /* tattered top-right corner */
    px(lx, ly + 5, 1, 1, P[2]);                                        /* torn left edge */
    [[1, 1], [12, 1], [1, 12], [12, 12]].forEach(function (n) {
      px(lx + n[0], ly + n[1], 1, 1, KEG.iron);                         /* nail heads */
    });
    px(lx + 12, ly + 2, 1, 1, KEG.parchShade);
    var jx = lx + 2, jy = ly + 3, i, j;
    for (i = 0; i < KEG_BONES.length; i++) for (j = 0; j < 9; j++) if (KEG_BONES[i][j] === 'X') px(jx + j, jy + 4 + i, 1, 1, KEG.ink);
    for (i = 0; i < KEG_SKULL.length; i++) for (j = 0; j < 7; j++) {
      if (KEG_SKULL[i][j] === 'X') px(jx + 1 + j, jy + i, 1, 1, KEG.ink);
      else if (i >= 2 && i <= 3) px(jx + 1 + j, jy + i, 1, 1, KEG.parch);   /* eye sockets and nose cut clean */
    }
    /* bung hole and twisted hemp fuse */
    var bx = 45, bt2 = CY - kegHalf(45);
    px(bx - 1, bt2 + 1, 4, 2, KEG.out); px(bx, bt2 + 1, 2, 1, '#000');
    var fuse = [[1, 0], [2, -1], [2, -2], [3, -3], [3, -4], [4, -5]];
    fuse.forEach(function (f, k) { px(bx + f[0], bt2 + f[1], 1, 1, KEG.hemp[k % 2]); px(bx + f[0] - 1, bt2 + f[1], 1, 1, KEG.hemp[(k + 1) % 2]); });
    var fx = bx + 4, fy = bt2 - 6, fr = Math.floor(t * 8) % 2;
    if (fr === 0) {
      px(fx, fy, 1, 1, KEG.spark[1]); px(fx - 1, fy - 1, 1, 1, KEG.spark[0]); px(fx + 1, fy - 1, 1, 1, KEG.spark[0]);
      px(fx, fy - 2, 1, 1, KEG.spark[0]);
    } else {
      px(fx, fy, 1, 1, KEG.spark[0]); px(fx - 1, fy, 1, 1, KEG.spark[1]); px(fx + 1, fy, 1, 1, KEG.spark[1]);
      px(fx, fy - 1, 1, 1, KEG.spark[1]); px(fx - 1, fy - 2, 1, 1, KEG.spark[0]); px(fx + 1, fy - 2, 1, 1, KEG.spark[0]);
    }
  }
  function pixelSea(ctx, t) {
    var f = Math.floor(t / 260) % 4;
    var tile = Art.TILES.deep[f];
    for (var y = 0; y < H; y += 16) {
      for (var x = 0; x < W; x += 16) ctx.drawImage(tile, x, y);
    }
  }

  var UI = {
    SHOP_ITEMS: SHOP_ITEMS,
    RANKS: RANKS,
    rankFor: rankFor,
    TIER_NAME: TIER_NAME,
    init: function () { },
    /* ---------- treasure map parchment ---------- */
    bakeMap: function (map) {
      var is = World.islandById(map.island);
      if (!is) return null;
      var c = document.createElement('canvas');
      c.width = 300; c.height = 236;
      var g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.fillStyle = '#e8cf9a';
      g.fillRect(0, 0, 300, 236);
      /* ageing */
      for (var i = 0; i < 700; i++) {
        g.fillStyle = i % 3 ? 'rgba(160,120,60,.10)' : 'rgba(120,90,50,.12)';
        g.fillRect((i * 37) % 300, (i * 71) % 236, 1 + (i % 2), 1);
      }
      g.fillStyle = '#d9bd80';
      g.fillRect(0, 0, 300, 3); g.fillRect(0, 233, 300, 3);
      g.fillRect(0, 0, 3, 236); g.fillRect(297, 0, 3, 236);
      var b = is.bounds;
      var wx0 = b.x0 * 16, wx1 = (b.x1 + 1) * 16, wy0 = b.y0 * 16, wy1 = (b.y1 + 1) * 16;
      var pad = 12, titleH = 24, footH = 20;
      var availW = 300 - pad * 2, availH = 236 - titleH - footH;
      var s = Math.min(availW / (wx1 - wx0), availH / (wy1 - wy0));
      var ox = (300 - (wx1 - wx0) * s) / 2, oy = titleH + (availH - (wy1 - wy0) * s) / 2;
      var img = g.createImageData(300, 236);
      /* paint coast from terrain samples */
      for (var py = 0; py < 236; py++) {
        for (var px = 0; px < 300; px++) {
          if (px < 3 || px > 296 || py < 3 || py > 232) continue;
          var wx = wx0 + (px - ox) / s, wy = wy0 + (py - oy) / s;
          if (wx < wx0 || wx > wx1 || wy < wy0 || wy > wy1) continue;
          var t = World.at(wx, wy);
          var col = MAP_COLORS[t];
          if (!col) {
            /* parchment water with wave ticks */
            var hsh = (px * 13 + py * 7) % 23;
            if (hsh === 0) col = '#c9b184';
            else continue;
          }
          var o = (py * 300 + px) * 4;
          var rgb = hex(col);
          img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      /* ink coast outline */
      g.fillStyle = '#6b4b28';
      for (var py2 = 4; py2 < 232; py2++) {
        for (var px2 = 4; px2 < 296; px2++) {
          var a = World.at(wx0 + (px2 - ox) / s, wy0 + (py2 - oy) / s);
          if (!MAP_COLORS[a] || a === 0) continue;
          var n = World.at(wx0 + (px2 + 2 - ox) / s, wy0 + (py2 - oy) / s);
          var m = World.at(wx0 + (px2 - ox) / s, wy0 + (py2 + 2 - oy) / s);
          if (!n || !m) { g.fillRect(px2, py2, 1, 1); }
        }
      }
      /* cliff hatching */
      g.fillStyle = '#5d4526';
      for (var hy = 4; hy < 232; hy += 1) {
        for (var hx = 4; hx < 296; hx += 1) {
          var tt = World.at(wx0 + (hx - ox) / s, wy0 + (hy - oy) / s);
          if (tt === 7 && (hx + hy) % 4 === 0) g.fillRect(hx, hy, 1, 1);
        }
      }
      /* palm clusters */
      World.props.forEach(function (p) {
        if (p.type !== 'palm') return;
        var gx = ox + (p.x - wx0) * s, gy = oy + (p.y - wy0) * s;
        if (gx < 4 || gx > 294 || gy < 4 || gy > 230) return;
        g.fillStyle = '#5d6b34';
        g.fillRect(gx - 1, gy - 1, 2, 2);
        g.fillStyle = '#7d8a44';
        g.fillRect(gx, gy - 2, 1, 1);
      });
      /* X marks the spot */
      var X = ox + (map.x - wx0) * s, Y = oy + (map.y - wy0) * s;
      g.strokeStyle = '#7a1010';
      g.lineWidth = 1;
      for (var a = 0; a < 28; a++) {
        var ang = a / 28 * Math.PI * 2;
        g.fillStyle = '#7a1010';
        g.fillRect(Math.round(X + Math.cos(ang) * 13), Math.round(Y + Math.sin(ang) * 13), 1, 1);
      }
      g.fillStyle = '#a4161a';
      for (var d = -7; d <= 7; d++) {
        g.fillRect(Math.round(X + d), Math.round(Y + d), 3, 3);
        g.fillRect(Math.round(X + d), Math.round(Y - d), 3, 3);
      }
      g.fillStyle = '#6a040f';
      g.fillRect(Math.round(X - 1), Math.round(Y - 1), 2, 2);
      /* compass rose */
      var cx = 268, cy = 34;
      g.fillStyle = '#6b4b28';
      g.fillRect(cx - 1, cy - 10, 2, 20); g.fillRect(cx - 10, cy - 1, 20, 2);
      g.fillStyle = '#8a5a2b';
      for (var k = 1; k < 8; k++) g.fillRect(cx + k - 1, cy - k - 1, 1, 1), g.fillRect(cx - k, cy - k, 1, 1);
      g.fillStyle = '#a4161a';
      g.fillRect(cx - 1, cy - 8, 2, 4);
      g.fillStyle = '#6b4b28';
      g.fillRect(cx - 4, cy + 8, 8, 1);
      /* titles */
      Art.text(g, 'X MARKS THE SPOT', 150, 6, { color: 'dark', align: 'center', shadow: null });
      Art.text(g, is.name, 150, 218, { color: 'dark', align: 'center', shadow: null });
      Art.text(g, is.label + '   ' + TIER_NAME[map.tier], 150, 228, { color: 'brown', align: 'center', shadow: null });
      map.canvas = c;
      return c;
    },
    /* ---------- ship's chart ---------- */
    drawChart: function (ctx, g, x, y, size) {
      var chart = World.getChart();
      if (chart) ctx.drawImage(chart, x, y, size, size);
      /* sea colour wash: one tint per regional sea, blended by the world field */
      if (World.regionWeights) {
        if (!UI._seas) {
          var sc = document.createElement('canvas');
          sc.width = 26; sc.height = 26;
          var sg = sc.getContext('2d');
          var SEA = [[72, 202, 228], [45, 138, 107], [61, 90, 91], [122, 42, 31]];
          for (var sr = 0; sr < 26; sr++) {
            for (var scx = 0; scx < 26; scx++) {
              var sw = World.regionWeights((scx + 0.5) * World.CELL, (sr + 0.5) * World.CELL);
              var rr = 0, gg = 0, bb = 0;
              for (var si = 0; si < 4; si++) {
                rr += SEA[si][0] * sw[si]; gg += SEA[si][1] * sw[si]; bb += SEA[si][2] * sw[si];
              }
              sg.fillStyle = 'rgb(' + Math.round(rr) + ',' + Math.round(gg) + ',' + Math.round(bb) + ')';
              sg.fillRect(scx, sr, 1, 1);
            }
          }
          UI._seas = sc;
        }
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.12;
        ctx.drawImage(UI._seas, x, y, size, size);
        ctx.restore();
      }
      var GRID = World.GRID || 26;
      var cell = size / GRID;
      ctx.fillStyle = 'rgba(202,240,248,.16)';
      for (var i = 1; i < GRID; i++) {
        ctx.fillRect(x + Math.round(i * cell), y, 1, size);
        ctx.fillRect(x, y + Math.round(i * cell), size, 1);
      }
      ctx.fillStyle = 'rgba(202,240,248,.32)';
      ctx.fillRect(x, y, size, 1); ctx.fillRect(x, y + size - 1, size, 1);
      ctx.fillRect(x, y, 1, size); ctx.fillRect(x + size - 1, y, 1, size);
      for (var k = 0; k < GRID; k++) {
        Art.text(ctx, String.fromCharCode(65 + k), x + k * cell + cell / 2, y - 9, { color: 'teal', align: 'center', shadow: 'dark' });
        Art.text(ctx, String(k + 1), x - 4, y + k * cell + cell / 2 - 3, { color: 'teal', align: 'right', shadow: 'dark' });
      }
      /* island names with collision avoidance */
      var occupied = [];
      function free(x0, y0, w, h) {
        for (var q = 0; q < occupied.length; q++) {
          var r0 = occupied[q];
          if (x0 < r0.x + r0.w && x0 + w > r0.x && y0 < r0.y + r0.h && y0 + h > r0.y) return false;
        }
        return true;
      }
      var ORDER = {
        below: ['below', 'above', 'right', 'left'], above: ['above', 'below', 'right', 'left'],
        left: ['left', 'right', 'below', 'above'], right: ['right', 'left', 'below', 'above']
      };
      var SIDE = {
        plunder: 'above', spire: 'above', thieves: 'below', crook: 'right', devil: 'right',
        discovery: 'left', sharkbait: 'left', snake: 'above', lookout: 'below', booty: 'right',
        castaway: 'right', cutlass: 'below', fools: 'above', paradise: 'right'
      };
      function put(cx, cy, nm, label, quest, side) {
        var full = nm.replace(' OUTPOST', '');
        var short = full.split(' ')[0].replace(/,$/, '');
        var hasLab = !!label;
        var variants = [{ n: full, lab: hasLab }, { n: full, lab: 0 }, { n: short, lab: hasLab }, { n: short, lab: 0 }];
        var posOrder = ORDER[side] || ORDER.below;
        for (var pi = 0; pi < posOrder.length; pi++) {
          var pos = posOrder[pi];
          for (var vi = 0; vi < variants.length; vi++) {
            var v = variants[vi], name = v.n, withLabel = v.lab;
            var w = Math.max(Art.textWidth(name), withLabel ? Art.textWidth(label) : 0) + 4;
            var h = withLabel ? 16 : 8;
            var lx, ly, align;
            if (pos === 'below') { lx = cx - w / 2; ly = cy + 7; align = 'center'; }
            else if (pos === 'above') { lx = cx - w / 2; ly = cy - 6 - h; align = 'center'; }
            else if (pos === 'right') { lx = cx + 6; ly = cy - 3; align = 'left'; }
            else { lx = cx - w - 6; ly = cy - 3; align = 'left'; }
            if (lx < x + 1 || lx + w > x + size - 1 || ly < y - 2 || ly + h > y + size - 1) continue;
            if (!free(lx, ly, w, h)) continue;
            occupied.push({ x: lx, y: ly, w: w, h: h });
            ctx.fillStyle = quest ? '#f9c74f' : '#fdf6e3';
            ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3);
            ctx.fillStyle = '#0a141b';
            ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
            var col = quest ? 'gold' : 'white';
            var tx = align === 'center' ? cx : lx + 2;
            ctx.fillStyle = 'rgba(6,22,34,.62)';
            ctx.fillRect(lx - 1, ly - 1, w, h - 1);
            Art.text(ctx, name, tx, ly, { color: col, align: align, shadow: 'dark' });
            if (withLabel) Art.text(ctx, label, tx, ly + 8, { color: 'gold', align: align, shadow: 'dark' });
            return true;
          }
        }
        /* no free room: leave the dot unlabelled rather than print soup */
        return false;
      }
      var questIds = {};
      (g.maps || []).forEach(function (m) { if (!m.dug) questIds[m.island] = true; });
      var DOT = { outpost: '#f9c74f', hideout: '#a4161a', fort: '#e3d5b8', seaport: '#90e0ef' };
      /* every island is a dot, so the whole sea fits on one chart */
      World.islands.forEach(function (is) {
        if (is.decor) return;
        var cx = Math.round(x + (is.parts[0].x / World.SIZE) * size);
        var cy = Math.round(y + (is.parts[0].y / World.SIZE) * size);
        var q = !!questIds[is.id];
        var s2 = q ? 3 : 2;
        ctx.fillStyle = '#0a141b';
        ctx.fillRect(cx - 1, cy - 1, s2 + 2, s2 + 2);
        ctx.fillStyle = q ? '#f9c74f' : (DOT[is.kind] || '#fdf6e3');
        ctx.fillRect(cx, cy, s2, s2);
      });
      /* names would turn 93 islands into soup: only the outposts and the hideout get one */
      World.islands.filter(function (i) { return !i.decor && (i.kind === 'outpost' || i.kind === 'hideout'); })
        .forEach(function (is) {
          var cx = x + (is.parts[0].x / World.SIZE) * size;
          var cy = y + (is.parts[0].y / World.SIZE) * size;
          var side = cx < x + size * 0.28 ? 'right' : cx > x + size * 0.72 ? 'left' : 'below';
          put(cx, cy, is.name, '', !!questIds[is.id], side);
        });
      /* the Devil's Shroud: a red fog wall around the charted world */
      for (var sh = 0; sh < size; sh++) {
        var jag = 2 + Math.round(2 * Math.sin(sh * 1.7) + 2 * Math.cos(sh * 0.7));
        ctx.fillStyle = 'rgba(112,12,12,.55)';
        ctx.fillRect(x + sh, y, 1, 5 + jag);
        ctx.fillRect(x + sh, y + size - 5 - jag, 1, 5 + jag);
        ctx.fillRect(x, y + sh, 5 + jag, 1);
        ctx.fillRect(x + size - 5 - jag, y + sh, 5 + jag, 1);
        if ((sh * 7) % 5 === 0) {
          ctx.fillStyle = 'rgba(180,40,30,.35)';
          ctx.fillRect(x + sh, y + 1 + (sh * 3) % 4, 1, 1);
          ctx.fillRect(x + sh, y + size - 2 - (sh * 3) % 4, 1, 1);
          ctx.fillRect(x + 1 + (sh * 3) % 4, y + sh, 1, 1);
          ctx.fillRect(x + size - 2 - (sh * 3) % 4, y + sh, 1, 1);
        }
      }
      ctx.fillStyle = 'rgba(58,4,4,.34)';
      ctx.fillRect(x, y, size, 2); ctx.fillRect(x, y + size - 2, size, 2);
      ctx.fillRect(x, y, 2, size); ctx.fillRect(x + size - 2, y, 2, size);
      /* sloop marker: a small gold sail, never a red cross (that means treasure) */
      var sx = Math.round(x + (g.sloop.x / World.SIZE) * size), sy = Math.round(y + (g.sloop.y / World.SIZE) * size);
      var pulse = (Math.sin(g.time * 4) > 0) ? 1 : 0;
      ctx.fillStyle = '#0a141b';
      ctx.fillRect(sx - 3, sy - 6, 7, 11);
      ctx.fillStyle = window.Cosmetics ? Cosmetics.sailColor() : '#f9c74f';
      ctx.fillRect(sx - 2, sy - 5, 5, 9);
      ctx.fillStyle = '#fdf6e3';
      ctx.fillRect(sx, sy - 4, 1, 6);
      ctx.fillRect(sx - 2, sy + 3, 5, 1);
      if (pulse) { ctx.fillStyle = '#caf0f8'; ctx.fillRect(sx + 3, sy - 7, 1, 1); }
    },
    /* ---------- overlays ---------- */
    drawMap: function (ctx, g) {
      var hot = [];
      ctx.fillStyle = '#061019';
      ctx.fillRect(0, 0, W, H);
      pixelSea(ctx, g.time);
      ctx.fillStyle = 'rgba(6,16,25,.72)';
      ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 6, 4, 468, 312, 'wood');
      Art.text(ctx, "SHIP'S CHART  AND  QUESTS", 16, 13, { color: 'white', shadow: 'dark' });
      Art.text(ctx, 'PERSONAL ' + g.gold + '   HOARD ' + (g.hoard || 0), 440, 13, { color: 'gold', align: 'right', shadow: 'dark' });
      /* main frame */
      Art.panel(ctx, 12, 28, 296, 260, 'parch');
      var sosList = window.Crew ? Crew.sosList() : [];
      if (g.mapTab === 0 && sosList.length) {
        var on = Math.sin(g.time * 8) > 0;
        ctx.fillStyle = on ? 'rgba(164,22,26,.9)' : 'rgba(106,4,15,.9)';
        ctx.fillRect(24, 34, 280, 12);
        Art.text(ctx, '[!] CREW SOS  [A] MAN CANNONS', 164, 36, { color: 'white', align: 'center', shadow: 'dark' });
      }
      if (g.mapTab === 0) {
        UI.drawChart(ctx, g, 26, 44, 232);
        Art.text(ctx, 'SLOOP ' + (g.sloopLabel || '--'), 22, 279, { color: 'dark', shadow: null });
        var realm = 'OPEN SEA';
        var near = null, nd = 1e9;
        World.islands.forEach(function (is) {
          if (is.decor) return;
          var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
          if (dd < nd) { nd = dd; near = is; }
        });
        if (near && nd < 720) realm = (World.REGION_NAME && World.REGION_NAME[near.region]) || realm;
        Art.text(ctx, realm, 300, 279, { color: 'brown', align: 'right', shadow: null });
      } else {
        var map = g.maps[g.mapTab - 1];
        if (map) {
          if (!map.canvas) UI.bakeMap(map);
          if (map.canvas) ctx.drawImage(map.canvas, 18, 34);
        } else {
          ctx.fillStyle = '#7a5a32';
          for (var i = 0; i < 6; i++) Art.text(ctx, 'NO MAP IN THIS SLOT', 160, 110 + i * 12, { color: 'dark', align: 'center', shadow: null });
        }
      }
      /* right panel list */
      Art.panel(ctx, 316, 28, 156, 260, 'dark');
      Art.text(ctx, 'TREASURE MAPS', 394, 36, { color: 'gold', align: 'center', shadow: 'dark' });
      var rowY = 48;
      /* chart tab */
      var sel = g.mapTab === 0;
      ctx.fillStyle = sel ? 'rgba(72,202,228,.28)' : 'rgba(12,26,34,.75)';
      ctx.fillRect(322, rowY, 144, 22);
      ctx.fillStyle = sel ? '#90e0ef' : '#37657a';
      ctx.fillRect(322, rowY, 144, 1); ctx.fillRect(322, rowY + 21, 144, 1);
      Art.text(ctx, 'THE SHIP\'S CHART', 394, rowY + 8, { color: sel ? 'white' : 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 322, y: rowY, w: 144, h: 22, act: 'tab', index: 0 });
      rowY += 26;
      /* voyage table and crew roster doors */
      (function () {
        var vv = window.Crew ? Crew.voyage() : null;
        var sosN = window.Crew ? Crew.sosList().length : 0;
        var vtxt = sosN ? '[!] SOS ' + sosN
          : vv ? (vv.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(vv))) : 'SIGN VOYAGE';
        var rows = [
          { label: 'VOYAGE TABLE', value: vtxt, act: 'voyage', y: 200 },
          { label: 'CREW ROSTER', value: (g.hoard || 0) + 'G HOARD', act: 'crew', y: 226 }
        ];
        rows.forEach(function (r) {
          ctx.fillStyle = 'rgba(12,26,34,.85)';
          ctx.fillRect(322, r.y, 144, 24);
          ctx.fillStyle = '#37657a';
          ctx.fillRect(322, r.y, 144, 1);
          Art.text(ctx, r.label, 328, r.y + 5, { color: 'teal', shadow: 'dark' });
          Art.text(ctx, r.value, 460, r.y + 13, { color: sosN ? 'red' : 'gold', align: 'right', shadow: 'dark' });
          hot.push({ x: 322, y: r.y, w: 144, h: 24, act: r.act });
        });
      })();
      if (!g.maps.length) {
        Art.text(ctx, 'NO PARCHMENTS', 394, rowY + 6, { color: 'grey', align: 'center', shadow: 'dark' });
        Art.text(ctx, 'FIND BOTTLES OR', 394, rowY + 18, { color: 'grey', align: 'center', shadow: 'dark' });
        Art.text(ctx, 'VISIT A GOLD HOARDER', 394, rowY + 30, { color: 'grey', align: 'center', shadow: 'dark' });
      }
      g.maps.forEach(function (m, i) {
        var y = rowY + i * 30;
        if (y > 190) return;
        var s2 = g.mapTab === i + 1;
        ctx.fillStyle = s2 ? 'rgba(249,199,79,.22)' : 'rgba(12,26,34,.72)';
        ctx.fillRect(322, y, 144, 27);
        ctx.fillStyle = s2 ? '#f9c74f' : '#37657a';
        ctx.fillRect(322, y, 144, 1); ctx.fillRect(322, y + 26, 144, 1);
        Art.text(ctx, m.islandName || 'UNCHARTED', 328, y + 5, { color: s2 ? 'white' : 'teal', shadow: 'dark' });
        Art.text(ctx, (m.label || '') + '  ' + TIER_NAME[m.tier], 328, y + 15, { color: s2 ? 'gold' : 'grey', shadow: 'dark' });
        Art.text(ctx, m.dug ? 'DONE' : m.found ? 'X FOUND' : 'DIG', 460, y + 15, { color: m.dug ? 'green' : m.found ? 'gold' : 'brown', align: 'right', shadow: 'dark' });
        hot.push({ x: 322, y: y, w: 144, h: 27, act: 'tab', index: i + 1 });
      });
      /* close button */
      ctx.fillStyle = 'rgba(12,26,34,.9)';
      ctx.fillRect(448, 8, 14, 14);
      ctx.fillStyle = '#90e0ef';
      ctx.fillRect(452, 11, 6, 1); ctx.fillRect(452, 16, 6, 1);
      ctx.fillRect(452, 12, 1, 1); ctx.fillRect(457, 12, 1, 1);
      ctx.fillRect(452, 15, 1, 1); ctx.fillRect(457, 15, 1, 1);
      hot.push({ x: 446, y: 6, w: 18, h: 18, act: 'close' });
      Art.text(ctx, '[M] CLOSE    [<] [>] SWITCH     ARROWS / TAP', 240, 300, { color: 'teal', align: 'center', shadow: 'dark' });
      return hot;
    },
    drawShop: function (ctx, g) {
      var hot = [];
      ctx.fillStyle = 'rgba(4,10,15,.82)';
      ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 56, 26, 368, 268, 'wood');
      Art.text(ctx, 'SHIPWRIGHT SHOP', 240, 38, { color: 'white', align: 'center', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'GOLD: ' + g.gold, 406, 46, { color: 'gold', align: 'right', shadow: 'dark' });
      var y = 62;
      SHOP_ITEMS.forEach(function (it, i) {
        var owned = it.kind === 'livery' ? g.upgrades.livery === it.value
          : it.kind === 'spy' ? g.upgrades.spy
            : it.kind === 'shovel' ? g.upgrades.shovel > 0
              : g.upgrades[it.kind] > 0;
        var afford = g.gold >= it.price;
        var hover = g.shopIndex === i;
        ctx.fillStyle = hover ? 'rgba(72,202,228,.22)' : 'rgba(8,17,24,.55)';
        ctx.fillRect(68, y, 344, 24);
        ctx.fillStyle = hover ? '#90e0ef' : '#37657a';
        ctx.fillRect(68, y, 344, 1);
        Art.text(ctx, it.name, 76, y + 8, { color: owned ? 'grey' : 'white', shadow: 'dark' });
        Art.text(ctx, owned ? 'OWNED' : it.price + ' G', 404, y + 8, { color: owned ? 'green' : afford ? 'gold' : 'red', align: 'right', shadow: 'dark' });
        hot.push({ x: 68, y: y, w: 344, h: 24, act: 'buy', index: i });
        y += 26;
      });
      var selItem = SHOP_ITEMS[g.shopIndex] || SHOP_ITEMS[0];
      Art.panel(ctx, 68, 250, 344, 26, 'parch');
      Art.text(ctx, selItem.desc, 240, 259, { color: 'dark', align: 'center', shadow: null });
      Art.text(ctx, 'TAP AN ITEM TO BUY    [B] CLOSE', 240, 286, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 0, y: 0, w: W, h: 26, act: 'close' });
      return hot;
    },
    drawTitle: function (ctx, g) {
      var hot = [];
      pixelSea(ctx, g.time);
      ctx.fillStyle = 'rgba(6,16,25,.35)';
      ctx.fillRect(0, 0, W, H);
      /* logo plaque with the Keg Lords crest */
      Art.panel(ctx, 70, 42, 340, 88, 'wood');
      drawKeg(ctx, 80, 52, g.time, false);
      drawKeg(ctx, 340, 52, g.time + 0.5, true);
      Art.text(ctx, 'KEG', 240, 54, { color: 'gold', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, 'LORDS', 240, 80, { color: 'white', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, 'A PIXEL PIRATE ADVENTURE', 240, 108, { color: 'teal', align: 'center', shadow: 'dark' });
      /* sloop sailing by */
      var spr = Art.sloop.sets[0] && Art.sloop.sets[0][2];
      if (spr) {
        var bob = Math.sin(g.time * 1.4) * 2;
        var sw = 148 * 0.56, sh = 148 * 0.56;
        ctx.drawImage(spr, 240 - sw / 2, 136 + bob, sw, sh);
        ctx.fillStyle = 'rgba(202,240,248,.45)';
        ctx.fillRect(196, 216 + bob, 12, 1); ctx.fillRect(272, 218 + bob, 14, 1);
      }
      var y = g.hasSave ? 226 : 240;
      if (g.hasSave) {
        Art.panel(ctx, 150, y, 180, 24, 'parch');
        Art.text(ctx, 'CONTINUE VOYAGE', 240, y + 8, { color: 'dark', align: 'center', shadow: null });
        hot.push({ x: 150, y: y, w: 180, h: 24, act: 'continue' });
        y += 28;
      }
      Art.panel(ctx, 150, y, 180, 24, 'dark');
      Art.text(ctx, 'NEW VOYAGE', 240, y + 8, { color: 'gold', align: 'center', shadow: 'dark' });
      hot.push({ x: 150, y: y, w: 180, h: 24, act: 'new' });
      y += 28;
      var signed = window.Cloud && Cloud.signedIn();
      Art.panel(ctx, 150, y, 180, 20, 'parch');
      Art.text(ctx, 'ACCOUNT & CREW', 240, y + 6, { color: 'dark', align: 'center', shadow: null });
      hot.push({ x: 150, y: y, w: 180, h: 20, act: 'account' });
      Art.text(ctx, signed ? 'BOUND: ' + Cloud.email().toUpperCase().slice(0, 28) : 'LOCAL PIRATE  -  SAVE STAYS ON THIS DEVICE', 240, 307, { color: signed ? 'green' : 'grey', align: 'center', shadow: 'dark' });
      return hot;
    },
    /* ---------- HUD ---------- */
    drawHUD: function (ctx, g) {
      /* personal gold, rank and the crew hoard */
      Art.panel(ctx, 6, 6, 148, 58, 'dark');
      ctx.drawImage(Art.icons.coin, 12, 11);
      Art.text(ctx, String(g.gold), 28, 14, { color: 'gold', shadow: 'dark' });
      Art.text(ctx, 'PERSONAL', 148, 14, { color: 'brown', align: 'right', shadow: 'dark' });
      var rk = rankFor(g.rep);
      ctx.drawImage(Art.icons.star, 12, 28);
      Art.text(ctx, rk.rank.name, 28, 31, { color: 'white', shadow: 'dark' });
      if (rk.next) {
        var prog = (g.rep - rk.rank.xp) / (rk.next.xp - rk.rank.xp);
        ctx.fillStyle = '#173040'; ctx.fillRect(96, 33, 50, 3);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(96, 33, Math.max(1, Math.round(50 * Math.min(1, prog))), 3);
      } else {
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(96, 33, 50, 3);
      }
      ctx.fillStyle = '#52b788';
      ctx.fillRect(12, 44, 6, 6);
      ctx.fillStyle = '#1f6f66';
      ctx.fillRect(12, 47, 6, 3);
      Art.text(ctx, String(g.hoard || 0), 28, 44, { color: 'green', shadow: 'dark' });
      Art.text(ctx, 'HOARD', 148, 44, { color: 'green', align: 'right', shadow: 'dark' });
      if (window.Crew) {
        var voy = Crew.voyage();
        if (voy) {
          var sos = voy.status === 'under_attack';
          var vlbl = sos ? '[!] CREW SOS' : voy.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(voy)) + ' ' + voy.toName;
          var vw = Math.min(150, Art.textWidth(vlbl) + 12);
          Art.panel(ctx, 240 - vw / 2, 42, vw, 16, 'dark');
          Art.text(ctx, vlbl, 240, 46, { color: sos ? 'red' : voy.status === 'landfall' ? 'gold' : 'teal', align: 'center', shadow: 'dark' });
        }
        if (Crew.sosList().length) {
          var on = Math.sin(g.time * 8) > 0;
          Art.text(ctx, '[!] CREW SOS  ' + Crew.sosList()[0].ownerName + '  [A] MAN THE CANNONS', 240, 62, { color: on ? 'red' : 'white', align: 'center', shadow: 'dark' });
        }
      }

      /* sail state + compass */
      if (g.mode === 'sail') {
        Art.panel(ctx, 184, 6, 112, 20, 'dark');
        ctx.drawImage(Art.icons.sail, 190, 9);
        Art.text(ctx, ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][g.sloop.sail], 240, 12, { color: g.sloop.sail === 2 ? 'gold' : 'white', align: 'center', shadow: 'dark' });
      }
      /* current island label under compass */
      if (g.targetName) {
        Art.text(ctx, g.targetName, 240, 32, { color: 'teal', align: 'center', shadow: 'dark' });
      }
      /* toasts */
      var shown = 0;
      for (var ti = g.toasts.length - 1; ti >= 0 && shown < 2; ti--) {
        var t = g.toasts[ti];
        var a = Math.min(1, t.age < 0.2 ? t.age / 0.2 : Math.max(0, (2.2 - t.age) / 0.5));
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        Art.text(ctx, t.text, 240, 62 + shown * 12, { color: t.color || 'white', align: 'center', shadow: 'dark' });
        ctx.globalAlpha = 1;
        shown++;
      }
      /* action banner */
      if (g.prompt) {
        var pw = Art.textWidth(g.prompt) + 22;
        var bob = (Math.sin(g.time * 5) * 1) | 0;
        Art.panel(ctx, 240 - pw / 2, 268 + bob, pw, 20, 'dark');
        Art.text(ctx, g.prompt, 240, 274 + bob, { color: 'white', align: 'center', shadow: 'dark' });
      }
      /* spyglass vignette */
      if (g.spyView && g.mode === 'sail') {
        ctx.strokeStyle = 'rgba(8,17,24,.82)';
        ctx.lineWidth = 30;
        ctx.strokeRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(202,240,248,.35)';
        ctx.fillRect(12, 158, 30, 1); ctx.fillRect(438, 158, 30, 1);
        ctx.fillRect(12, 162, 30, 1); ctx.fillRect(438, 162, 30, 1);
        Art.text(ctx, 'SPYGLASS', 462, 52, { color: 'teal', align: 'right', shadow: 'dark' });
      }
      /* carried chest tag */
      if (g.carry) {
        Art.panel(ctx, 6, 64, 142, 22, 'dark');
        ctx.drawImage(Art.PROP['chest' + g.carry.tier].c, 10, 64, 22, 18);
        Art.text(ctx, TIER_NAME[g.carry.tier] + "'S CHEST", 36, 71, { color: 'gold', shadow: 'dark' });
      }
      /* chests on deck */
      if (g.mode === 'sail' && g.sloop.chests.length) {
        Art.text(ctx, 'DECK: ' + g.sloop.chests.length + ' CHEST' + (g.sloop.chests.length > 1 ? 'S' : ''), 474, 40, { color: 'gold', align: 'right', shadow: 'dark' });
      }
    },
    drawDialogue: function (ctx, g) {
      var d = g.dialog;
      if (!d) return;
      var y = 214;
      Art.panel(ctx, 10, y, 460, 96, 'parch');
      /* portrait */
      var por = (d.portrait && Art.npc.portrait[d.portrait]) || null;
      if (por) {
        ctx.fillStyle = '#7a5a32'; ctx.fillRect(20, y + 12, 44, 44);
        ctx.drawImage(por, 24, y + 16);
        ctx.fillStyle = '#c9a227'; ctx.fillRect(20, y + 12, 44, 2);
      }
      var tx = por ? 74 : 26;
      ctx.fillStyle = 'rgba(122,90,50,.22)';
      ctx.fillRect(tx - 6, y + 8, 386, 16);
      Art.text(ctx, d.name || 'PIRATE', tx, y + 13, { color: 'dark', shadow: null });
      var full = d.lines[d.idx] || '';
      var shown = full.slice(0, Math.floor(d.chars));
      var lines = Art.wrap(shown, 56);
      for (var i = 0; i < lines.length && i < 4; i++) {
        Art.text(ctx, lines[i], tx, y + 30 + i * 11, { color: 'dark', shadow: null });
      }
      if (d.chars >= full.length) {
        var blink = Math.sin(g.time * 6) > 0;
        if (blink) Art.text(ctx, '[A]', 448, y + 78, { color: 'brown', align: 'right', shadow: null });
      }
    }
  };

  function hex(c) {
    var n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  window.UI = UI;
})();
