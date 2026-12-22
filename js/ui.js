/* Ancient Isles — HUD, ship's chart, parchment maps, shop and dialogue */
(function () {
  'use strict';

  var W = 480, H = 320;
  function VW() { return window.Viewport ? Viewport.w : W; }
  function VH() { return window.Viewport ? Viewport.h : H; }
  var RANKS = [
    { xp: 0, name: 'SWAB', perk: 'STARTER SLOOP AND BASIC SHIPWRIGHT STOCK' },
    { xp: 120, name: 'DECKHAND', perk: 'DECKHAND SHOP SHELF AND STRONGER SHIP FITTINGS' },
    { xp: 320, name: 'BOSUN', perk: 'BRIGANTINE REFIT AND THE REAPER FLAG' },
    { xp: 700, name: 'MASTER MARINER', perk: 'GALLEON REFIT AND FACTION TIER II (+10% EMISSARY PAY)' },
    { xp: 1400, name: 'PIRATE LORD', perk: 'TOP SHOP SHELF AND FACTION TIER III (+20% EMISSARY PAY)' }
  ];
  var GATE_NAMES = ['SWAB', 'DECKHAND', 'BOSUN', 'MASTER MARINER', 'PIRATE LORD', 'PIRATE LEGEND'];
  function legendOn() { return !!(window.Extras && Extras.legendUnlocked && Extras.legendUnlocked()); }
  function rankIdx(xp) { if (legendOn()) return 5; var i = 0; for (var k = 0; k < RANKS.length; k++) if (xp >= RANKS[k].xp) i = k; return i; }
  function rankName(xp) { if (legendOn()) return 'PIRATE LEGEND'; return RANKS[rankIdx(xp)].name; }
  function rankGateName(i) { return GATE_NAMES[i] || GATE_NAMES[0]; }
  function rankPerk(i) { return i >= 5 ? 'LEGEND VOYAGES, SPECTRAL GROTTO AND LEGEND GEAR' : (RANKS[i] || RANKS[0]).perk; }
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
    if (legendOn()) return { rank: { xp: 1400, name: 'PIRATE LEGEND' }, next: null, idx: 5, legend: true };
    var i = rankIdx(xp);
    return { rank: RANKS[i], next: RANKS[i + 1] || null, idx: i };
  }

  /* ---------- title screen flourishes: ghost skulls, a gold-heaped chest, a one-eyed monkey ---------- */
  var SKULL_ROWS = [
    '....OOOOOOOO....', '..OOWWWWWWWWOO..', '.OWWWWWWWWWWWWSO', '.OWWWWWWWWWWWWSO', 'OWWWWWWWWWWWWWSO',
    'OWWEEEWWWWEEEWSO', 'OWEEEEEWWEEEEESO', 'OWEEEEEWWEEEEESO', 'OWWEEEWWWWEEEWSO', '.OWWWWWNNWWWWSO.',
    '.OWWWWWWWWWWWSO.', '..OWWWWWWWWWSO..', '...OWEWEWEWEWO..', '...OWWWWWWWWWO..', '....OOOOOOOOO...'];
  var SKULL_PAL = { O: '#1b110c', W: '#efe4c8', S: '#cbb789', E: '#171412', N: '#171412' };
  function spr(ctx, x, y, rows, pal) {
    for (var r = 0; r < rows.length; r++) for (var c = 0; c < rows[r].length; c++) {
      var col = pal[rows[r][c]];
      if (col) { ctx.fillStyle = col; ctx.fillRect(x + c, y + r, 1, 1); }
    }
  }
  function phash(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return (h ^ (h >>> 16)) >>> 0; }
  function sparkle(ctx, cx, cy, ph, t) {
    var v = Math.sin(t * 3 + ph);
    if (v < 0.55) return;
    ctx.fillStyle = v > 0.9 ? '#ffffff' : '#fff275';
    ctx.fillRect(cx, cy, 1, 1);
    if (v > 0.8) { ctx.fillRect(cx - 1, cy, 1, 1); ctx.fillRect(cx + 1, cy, 1, 1); ctx.fillRect(cx, cy - 1, 1, 1); ctx.fillRect(cx, cy + 1, 1, 1); }
  }
  /* bone skull with ghost-fire eyes: teal wisps keep flowing up out of the sockets */
  function drawGhostSkull(ctx, x, y, t) {
    spr(ctx, x, y, SKULL_ROWS, SKULL_PAL);
    [4, 11].forEach(function (ex, side) {
      var fl = (Math.floor(t * 9 + side) % 2) ? '#9ffcff' : '#6ee7f2';
      ctx.fillStyle = '#27c3d6'; ctx.fillRect(x + ex - 1, y + 6, 3, 2);
      ctx.fillStyle = fl; ctx.fillRect(x + ex, y + 6, 1, 2); ctx.fillRect(x + ex - 1, y + 7, 3, 1);
      for (var k = 0; k < 4; k++) {
        var ph = (t * 1.5 + k * 0.25 + side * 0.13) % 1;
        var wx = x + ex + Math.round(Math.sin(ph * 7 + k * 1.7 + side) * 2.2);
        var wy = y + 5 - Math.round(ph * 16);
        ctx.fillStyle = ph < 0.3 ? '#9ffcff' : ph < 0.6 ? '#4fd8e6' : ph < 0.85 ? '#1f8fa8' : '#175a72';
        ctx.fillRect(wx, wy, ph < 0.5 ? 2 : 1, ph < 0.5 ? 2 : 1);
      }
    });
  }
  /* open chest heaped with gold, a spinning coin and twinkles */
  function drawGoldChest(ctx, x, y, t) {
    function R(a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); }
    var GOLD = ['#f9c74f', '#ffd166', '#e8a317'];
    R(2, 0, 32, 10, '#1b110c'); R(3, 1, 30, 8, '#6b3f1d'); R(3, 1, 30, 2, '#8b5a2b');   /* open lid */
    R(8, 1, 3, 8, '#1e222b'); R(25, 1, 3, 8, '#1e222b'); R(9, 1, 1, 1, '#4a5366'); R(26, 1, 1, 1, '#4a5366');
    for (var r = 0; r < 6; r++) {                                                        /* heap */
      var ry = 9 - r * 3, rw = 32 - r * 5, rx = 18 - Math.floor(rw / 2);
      for (var cx = 0; cx < rw; cx += 4) {
        var h = phash(r, cx), c = GOLD[h % 3];
        R(rx + cx, ry, 4, 3, '#8a5a0a'); R(rx + cx + 1, ry, 2, 2, c);
        if (h % 5 === 0) R(rx + cx + 1, ry, 1, 1, '#fff3b0');
      }
    }
    R(0, 10, 36, 15, '#1b110c'); R(1, 11, 34, 13, '#8b5a2b');                            /* chest body */
    R(1, 11, 34, 2, '#a9713a'); R(1, 16, 34, 1, '#6b3f1d'); R(1, 20, 34, 1, '#6b3f1d'); R(1, 23, 34, 1, '#5a3418');
    R(4, 10, 3, 15, '#1e222b'); R(29, 10, 3, 15, '#1e222b'); R(5, 11, 1, 1, '#4a5366'); R(30, 11, 1, 1, '#4a5366');
    R(5, 18, 1, 1, '#4a5366'); R(30, 18, 1, 1, '#4a5366');
    R(15, 13, 6, 7, '#8a5a0a'); R(16, 14, 4, 5, '#f9c74f'); R(17, 15, 2, 2, '#1b110c'); R(16, 14, 4, 1, '#fff3b0');
    [[-8, 21], [-4, 23], [38, 22], [42, 24]].forEach(function (cn, i) {                  /* spilled coins */
      R(cn[0], cn[1], 4, 3, '#8a5a0a'); R(cn[0] + 1, cn[1], 2, 2, GOLD[i % 3]);
    });
    var sw = Math.round(Math.abs(Math.cos(t * 4)) * 4) + 1, by = -9 - Math.round(Math.abs(Math.sin(t * 2)) * 3);
    R(18 - Math.floor(sw / 2), by, sw, 6, '#8a5a0a'); R(18 - Math.floor(sw / 2) + (sw > 1 ? 1 : 0), by + 1, Math.max(1, sw - 2), 4, '#ffd166');
    [[6, -4, 0], [30, -3, 1.7], [18, -12, 3.1], [-2, 14, 4.2], [37, 12, 5.3]].forEach(function (sp) { sparkle(ctx, x + sp[0], y + sp[1], sp[2], t); });
  }
  /* a monkey in a red bandana with a black eye patch, waving, tail swaying, hugging a coin */
  function drawMonkey(ctx, x, y, t) {
    var F = '#6b3f1d', Fd = '#4a2a12', Tn = '#e0aa6e', Ts = '#b9824a', K = '#171412', Rd = '#c93b2b', Rs = '#8e2420', Wh = '#efe4c8', Gd = '#f9c74f';
    function R(a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); }
    var wave = Math.floor(t * 3) % 2, blink = (t % 3.4) > 3.25, flap = Math.floor(t * 5) % 2;
    R(-6, 27, 36, 14, '#1b110c'); R(-5, 28, 34, 12, '#8b5a2b'); R(-5, 28, 34, 2, '#a9713a');   /* crate */
    R(-5, 33, 34, 1, '#6b3f1d'); R(-5, 38, 34, 1, '#5a3418');
    for (var d = 0; d < 10; d++) { R(-4 + d * 3, 29 + d, 2, 1, '#6b3f1d'); R(25 - d * 3, 29 + d, 2, 1, '#6b3f1d'); }
    for (var i = 0; i < 11; i++) {                                                          /* tail */
      var tx = 19 + Math.round(i * 1.2), ty = 24 - Math.round(i * 1.7 + Math.sin(i * 0.6 + t * 3) * 1.5);
      R(tx, ty, 2, 2, i === 10 ? '#8b5a2b' : Fd);
    }
    R(5, 15, 14, 10, F); R(8, 16, 8, 8, Tn); R(8, 16, 8, 1, Ts);                           /* body, belly */
    R(4, 23, 6, 4, F); R(14, 23, 6, 4, F); R(3, 26, 8, 2, Tn); R(13, 26, 8, 2, Tn);        /* legs, feet */
    R(2, 16, 3, 8, F); R(1, 22, 4, 3, F); R(-1, 19, 4, 4, '#8a5a0a'); R(0, 19, 2, 3, Gd); R(0, 19, 1, 1, '#fff3b0');   /* arm hugging a coin */
    if (wave) { R(19, 9, 3, 9, F); R(19, 7, 3, 3, Tn); } else { R(19, 16, 3, 8, F); R(19, 22, 3, 3, Tn); }
    R(6, 2, 12, 1, F); R(5, 3, 14, 10, F); R(6, 13, 12, 1, F);                              /* head */
    R(2, 6, 3, 5, F); R(3, 7, 1, 3, Tn); R(19, 6, 3, 5, F); R(20, 7, 1, 3, Tn); R(2, 11, 1, 2, Gd);   /* ears, hoop */
    R(7, 6, 10, 8, Tn); R(9, 10, 6, 4, '#f0c892'); R(11, 11, 1, 1, K); R(13, 11, 1, 1, K);  /* face, muzzle */
    R(10, 13, 4, 1, K); R(11, 13, 2, 1, Wh);
    R(8, 6, 3, 1, Fd);
    if (blink) R(8, 8, 3, 1, K); else { R(8, 7, 3, 3, Wh); R(9, 8, 2, 2, K); }               /* open eye */
    R(13, 6, 4, 4, K); R(14, 6, 1, 1, '#4a5366');                                           /* eye patch */
    R(12, 5, 1, 1, K); R(11, 4, 1, 1, K); R(10, 3, 1, 1, K); R(17, 8, 1, 1, K); R(18, 9, 1, 1, K);   /* strap */
    R(5, 1, 14, 3, Rd); R(5, 3, 14, 1, Rs); R(8, 2, 1, 1, Wh); R(12, 2, 1, 1, Wh); R(16, 2, 1, 1, Wh);   /* bandana */
    R(19, 2, 3, 2, Rd); R(21, 4 + flap, 2, 3, Rd); R(19, 4, 2, 2 + flap, Rs);               /* knot and fluttering tails */
  }
  function drawTitleDecor(ctx, t) {
    drawGhostSkull(ctx, 88, 27, t);
    drawGhostSkull(ctx, 376, 27, t + 0.4);
    drawGoldChest(ctx, 112, 16, t);
    drawMonkey(ctx, 338, 0, t);
    [[24, 140, 0.5], [150, 150, 2.2], [330, 150, 3.4], [440, 140, 1.1], [30, 250, 4.6], [452, 250, 5.9], [200, 60, 2.9], [282, 100, 0.2]]
      .forEach(function (sp) { sparkle(ctx, sp[0], sp[1], sp[2], t); });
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
    var bx = 25, bt2 = CY - kegHalf(26);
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
    var w = VW(), h = VH();
    for (var y = 0; y < h; y += 16) {
      for (var x = 0; x < w; x += 16) ctx.drawImage(tile, x, y);
    }
  }

  var UI = {
    SHOP_ITEMS: SHOP_ITEMS,
    RANKS: RANKS,
    rankFor: rankFor,
    rankIdx: rankIdx,
    rankName: rankName,
    rankGateName: rankGateName,
    rankPerk: rankPerk,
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
      /* composite the coast over the parchment: putImageData would overwrite it with transparent pixels */
      var layer = document.createElement('canvas'); layer.width = 300; layer.height = 236;
      layer.getContext('2d').putImageData(img, 0, 0);
      g.drawImage(layer, 0, 0);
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
      Art.text(g, is.label + '   ' + TIER_NAME[map.tier], 150, 228, { color: 'dark', align: 'center', shadow: null });
      map.canvas = c;
      return c;
    },
    /* ---------- ship's chart ---------- */
    drawChart: function (ctx, g, x, y, size, opts) {
      opts = opts || {};
      var chart = World.getChart();
      if (chart) ctx.drawImage(chart, x, y, size, size);
      /* sea colour wash: one tint per regional sea, blended by the world field */
      if (World.regionWeights) {
        if (!UI._seas) {
          var WR = 104, sc = document.createElement('canvas');
          sc.width = WR; sc.height = WR;
          var sg = sc.getContext('2d');
          var SEA = [[72, 202, 228], [45, 138, 107], [61, 90, 91], [122, 42, 31], [60, 130, 176]];
          for (var sr = 0; sr < WR; sr++) {
            for (var scx = 0; scx < WR; scx++) {
              var sw = World.regionWeights((scx + 0.5) * World.SIZE / WR, (sr + 0.5) * World.SIZE / WR);
              var rr = 0, gg = 0, bb = 0;
              for (var si = 0; si < 5; si++) {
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
        ctx.globalAlpha = 0.07;
        ctx.drawImage(UI._seas, x, y, size, size);
        ctx.restore();
      }
      var GRID = World.GRID || 26;
      var cell = size / GRID;
      var baseSize = opts.baseSize || size;
      var zoom = opts.zoom || 1;
      var labelScale = opts.labelScale || 1;
      /* the visible chart window; at zoom > 1 the virtual chart is larger than the clip */
      var clip = opts.clip || { x: x, y: y, w: size, h: size };
      /* sparse wave flecks on open water; far calmer than a full-grid dither so labels and island art read cleanly */
      (function () {
        for (var ry = 0; ry < GRID; ry += 2) {
          for (var rx = ((ry / 2) & 1); rx < GRID; rx += 2) {
            if (World.at((rx + 0.5) * World.SIZE / GRID, (ry + 0.5) * World.SIZE / GRID) !== 0) continue;
            var ox2 = Math.round(x + rx * cell + cell * 0.3), oy2 = Math.round(y + ry * cell + cell * 0.45);
            if (ox2 < x + 3 || ox2 > x + size - 5 || oy2 < y + 3 || oy2 > y + size - 3) continue;
            ctx.fillStyle = 'rgba(239,227,198,.16)';
            ctx.fillRect(ox2, oy2, 2, 1);
            ctx.fillStyle = 'rgba(12,16,20,.14)';
            ctx.fillRect(ox2 + 3, oy2 + 2, 1, 1);
          }
        }
      })();
      /* fine chart grid, with a slightly stronger line every five squares */
      ctx.fillStyle = 'rgba(239,227,198,.10)';
      for (var i = 1; i < GRID; i++) {
        if (i % 5 === 0) continue;
        ctx.fillRect(x + Math.round(i * cell), y, 1, size);
        ctx.fillRect(x, y + Math.round(i * cell), size, 1);
      }
      ctx.fillStyle = 'rgba(239,227,198,.18)';
      for (var i5 = 5; i5 < GRID; i5 += 5) {
        ctx.fillRect(x + Math.round(i5 * cell), y, 1, size);
        ctx.fillRect(x, y + Math.round(i5 * cell), size, 1);
      }
      if (opts.letters === true && cell >= 18) {
        for (var k = 0; k < GRID; k += 2) {
          var lx = Math.round(x + k * cell) + 2;
          if (lx < x + size - 7) Art.text(ctx, String.fromCharCode(65 + k), lx, y + 2, { color: 'steel', shadow: 'dark' });
          var ly = Math.round(y + k * cell) + 2;
          if (ly < y + size - 9) Art.text(ctx, String(k + 1), x + 2, ly, { color: 'steel', shadow: 'dark' });
        }
      }
      /* actual island paintings: each charted isle renders its own ground.png master as a cached nearest-neighbour
         sprite. Far zoom uses compact artwork; zooming in widens the art with crisp 1px reef and ink rims. */
      var visible = [];
      World.islands.forEach(function (is) {
        if (is.decor) return;
        var cx = Math.round(x + (is.parts[0].x / World.SIZE) * size);
        var cy = Math.round(y + (is.parts[0].y / World.SIZE) * size);
        var d = chartArtDims(is, baseSize, zoom);
        if (cx + d.w < clip.x - 8 || cx - d.w > clip.x + clip.w + 8 || cy + d.h < clip.y - 8 || cy - d.h > clip.y + clip.h + 8) return;
        visible.push({ is: is, cx: cx, cy: cy, w: d.w, h: d.h, x: Math.round(cx - d.w / 2), y: Math.round(cy - d.h / 2), sprite: null });
      });
      /* large landmasses first, outposts and hideouts on top, then southern isles overlap northern ones */
      visible.sort(function (a, b) {
        var ra = (a.is.kind === 'outpost' || a.is.kind === 'hideout') ? 2 : (a.is.kind === 'fort' || a.is.tier >= 3) ? 1 : 0;
        var rb = (b.is.kind === 'outpost' || b.is.kind === 'hideout') ? 2 : (b.is.kind === 'fort' || b.is.tier >= 3) ? 1 : 0;
        return ra - rb || a.cy - b.cy || a.cx - b.cx;
      });
      var artDrawn = 0;
      visible.forEach(function (v) {
        var spr = World.chartSprite ? World.chartSprite(v.is, v.w, v.h) : null;
        if (!spr) { if (World.artRequest) World.artRequest(v.is); return; }
        v.sprite = spr;
        v.x = Math.round(v.cx - spr.w / 2); v.y = Math.round(v.cy - spr.h / 2);
        v.w = spr.w; v.h = spr.h;
        /* 1px aqua reef halo + ink seat keep every painting legible over bright or dark sea tints */
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.40;
        ctx.drawImage(spr.reef, v.x - 2, v.y + 1, spr.w + 4, spr.h + 2);
        ctx.globalAlpha = 0.72;
        ctx.drawImage(spr.ink, v.x + 1, v.y + 1, spr.w, spr.h);
        ctx.globalAlpha = 1;
        ctx.drawImage(spr.canvas, v.x, v.y, spr.w, spr.h);
        ctx.restore();
        artDrawn++;
      });
      if (!artDrawn && World.artStats && World.artStats().total === 0) {
        Art.text(ctx, 'CHARTING THE ISLES...', x + size / 2, y + size / 2 - 3, { color: 'bone', align: 'center', shadow: 'dark' });
      }
      /* island names with collision avoidance */
      var occupied = [], drawn = [];
      /* 2D bounding-box test. allowOwn lets a key port's plate cross its own artwork, never another isle. */
      function free(x0, y0, w, h, own, allowOwn, ignoreArt) {
        for (var q = 0; q < occupied.length; q++) {
          var r0 = occupied[q];
          if (allowOwn && own && r0.own === own) continue;
          if (ignoreArt && r0.art) continue;
          if (x0 < r0.x + r0.w && x0 + w > r0.x && y0 < r0.y + r0.h && y0 + h > r0.y) return false;
        }
        return true;
      }
      /* every visible island's actual artwork is reserved, so names never cover an isle */
      visible.forEach(function (v) {
        occupied.push({ x: v.x - 1, y: v.y - 1, w: v.w + 2, h: v.h + 2, own: v.is.id, art: true });
      });
      var ORDER = {
        below: ['below', 'above', 'right', 'left'], above: ['above', 'below', 'right', 'left'],
        left: ['left', 'right', 'below', 'above'], right: ['right', 'left', 'below', 'above']
      };
      var SIDE = {
        plunder: 'above', spire: 'above', thieves: 'below', crook: 'right', devil: 'right',
        discovery: 'left', sharkbait: 'left', snake: 'above', lookout: 'below', booty: 'right',
        castaway: 'right', cutlass: 'below', fools: 'above', paradise: 'right'
      };
      function wrapChartName(name) {
        if (name.length <= 15) return [name];
        var words = name.split(' ');
        if (words.length < 2) return [name];
        var best = 1, bestDiff = 1e9;
        for (var wi = 1; wi < words.length; wi++) {
          var aa = words.slice(0, wi).join(' '), bb = words.slice(wi).join(' ');
          var diff = Math.abs(aa.length - bb.length);
          if (diff < bestDiff) { bestDiff = diff; best = wi; }
        }
        return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
      }
      /* full canonical island name, tried on one line then on two balanced lines around the artwork */
      function put(v, nm, quest, side) {
        var name = cleanIslandName(nm);
        var cx = v.cx, cy = v.cy, hw = v.w / 2, hh = v.h / 2;
        var two = wrapChartName(name);
        var variants = [];
        /* portrait chart scale uses big readable type: one line keeps the plate short enough to fit */
        if (labelScale === 2 && zoom < 1.35) {
          variants.push({ rows: [name] });
        } else {
          if (two.length > 1 && (zoom < 1.6 || name.length > 20)) variants.push({ rows: two });
          variants.push({ rows: [name] });
          if (two.length > 1 && variants.length === 1) variants.push({ rows: two });
        }
        var posOrder = ORDER[side] || ORDER.below;
        var DIR = { below: [0, 1], above: [0, -1], right: [1, 0], left: [-1, 0] };
        var SLIDE = [0, -1, 1, -2, 2, -3, 3];
        function sweep(allowOwn, ignoreArt, onlyVariant) {
          for (var pi = 0; pi < posOrder.length; pi++) {
            var dir = DIR[posOrder[pi]];
            for (var vi = 0; vi < variants.length; vi++) {
              if (onlyVariant !== undefined && vi !== onlyVariant) continue;
              var rows = variants[vi].rows, tw = 0;
              for (var ri = 0; ri < rows.length; ri++) tw = Math.max(tw, Art.textWidth(rows[ri], labelScale));
              var plateW = Math.max(10, tw + 6 * labelScale), plateH = rows.length * 9 * labelScale + 3;
              for (var di = 0; di < 12; di++) {
                var gap = 3 + di * 7;
                for (var si = 0; si < SLIDE.length; si++) {
                  var k = SLIDE[si], lx, ly;
                  if (dir[1] > 0) { lx = cx - plateW / 2 + k * (plateW / 2 + 3); ly = cy + hh + gap; }
                  else if (dir[1] < 0) { lx = cx - plateW / 2 + k * (plateW / 2 + 3); ly = cy - hh - gap - plateH; }
                  else if (dir[0] > 0) { lx = cx + hw + gap; ly = cy - plateH / 2 + k * (plateH / 2 + 2); }
                  else { lx = cx - hw - gap - plateW; ly = cy - plateH / 2 + k * (plateH / 2 + 2); }
                  lx = Math.round(lx); ly = Math.round(ly);
                  /* never clip at the chart edge and never touch the frame or zoom keys */
                  if (lx < clip.x + 3 || lx + plateW > clip.x + clip.w - 3 || ly < clip.y + 3 || ly + plateH > clip.y + clip.h - 3) continue;
                  if (!free(lx, ly, plateW, plateH, v.is.id, allowOwn, ignoreArt)) continue;
                  return { rows: rows, lx: lx, ly: ly, w: plateW, h: plateH, allowOwn: allowOwn };
                }
              }
            }
          }
          return null;
        }
        var priority = v.is.kind === 'outpost' || v.is.kind === 'hideout' || quest || v.is.id === 'paradise';
        var hit = null;
        /* try each plate shape fully before falling back to a wider one-line plate */
        for (var vi2 = 0; vi2 < variants.length && !hit; vi2++) {
          hit = sweep(false, false, vi2);
          if (!hit && priority) hit = sweep(true, false, vi2);
          /* at chart scale a key port may cross a neighbour's painting rather than lose its name;
             the leader line keeps the plate tied to the right isle. Zoomed in, art stays sacred. */
          if (!hit && (priority || zoom >= 2.25)) hit = sweep(true, true, vi2);
        }
        if (!hit) return false;
        occupied.push({ x: hit.lx, y: hit.ly, w: hit.w, h: hit.h, own: v.is.id, label: true });
        drawn.push({ id: v.is.id, name: name, rows: hit.rows.slice(), x: hit.lx, y: hit.ly, w: hit.w, h: hit.h, overlapOwn: hit.allowOwn });
        /* dotted leader from the isle toward its name when they sit apart */
        var tx = Math.round(hit.lx + hit.w / 2), ty = Math.round(hit.ly + hit.h / 2);
        var ddx = tx - cx, ddy = ty - cy, dlen = Math.hypot(ddx, ddy);
        var reach = Math.max(v.w, v.h) * 0.5 + 2;
        if (dlen > reach + 8) {
          var ux = ddx / dlen, uy = ddy / dlen;
          var sx0 = cx + ux * Math.max(v.w, v.h) * 0.38, sy0 = cy + uy * Math.max(v.w, v.h) * 0.38;
          var segs = Math.max(2, Math.round((dlen - reach - 5) / 3));
          ctx.fillStyle = 'rgba(12,16,20,.72)';
          for (var li = 0; li < segs; li += 2) ctx.fillRect(Math.round(sx0 + ux * li * 3) + 1, Math.round(sy0 + uy * li * 3) + 1, 1, 1);
          ctx.fillStyle = quest ? '#d4a84f' : '#9aa7b2';
          for (var lj = 0; lj < segs; lj += 2) ctx.fillRect(Math.round(sx0 + ux * lj * 3), Math.round(sy0 + uy * lj * 3), 1, 1);
        }
        /* crisp GBA plate: ink pad, brass keyline, bone type */
        ctx.fillStyle = 'rgba(12,16,20,.86)';
        ctx.fillRect(hit.lx - 1, hit.ly - 1, hit.w + 2, hit.h + 2);
        ctx.fillStyle = 'rgba(212,168,79,.55)';
        ctx.fillRect(hit.lx - 1, hit.ly - 1, hit.w + 2, 1);
        ctx.fillRect(hit.lx - 1, hit.ly + hit.h, hit.w + 2, 1);
        ctx.fillRect(hit.lx - 1, hit.ly - 1, 1, hit.h + 2);
        ctx.fillRect(hit.lx + hit.w, hit.ly - 1, 1, hit.h + 2);
        for (var ri2 = 0; ri2 < hit.rows.length; ri2++) {
          Art.text(ctx, hit.rows[ri2], hit.lx + 3 * labelScale, hit.ly + 1 + ri2 * 9 * labelScale, { color: quest ? 'gold' : 'bone', scale: labelScale, shadow: 'dark' });
        }
        return true;
      }
      var sloopX = Math.round(x + (g.sloop.x / World.SIZE) * size), sloopY = Math.round(y + (g.sloop.y / World.SIZE) * size);
      occupied.push({ x: sloopX - 8, y: sloopY - 9, w: 16, h: 18, own: '_sloop' });
      var questIds = {};
      (g.maps || []).forEach(function (m) { if (!m.dug) questIds[m.island] = true; });
      /* keep names off the zoom keys when they are visible */
      if (!g.mapPopup) {
        var zbw0 = Math.max(15, Math.round(size / 11)), zbh0 = Math.max(14, Math.round(size / 12));
        var zbx0 = clip.x + clip.w - (zbw0 * 3 + 8), zby0 = clip.y + clip.h - zbh0 - 4;
        occupied.push({ x: zbx0, y: zby0, w: clip.x + clip.w - zbx0 - 2, h: zbh0 + 3, own: '_zoom' });
        occupied.push({ x: clip.x + 2, y: zby0 - 14, w: zbw0 * 2 + 14, h: zbh0 + 17, own: '_find' });
      }
      /* zoom-aware labels: ports first at chart scale, then great isles and forts, every isle once zoomed in */
      var selId = g.mapSel || g.mapPopup || null;
      var labelIsles = visible.filter(function (v) {
        var is = v.is;
        /* zoomed out the chart names only the Sea Dog Tavern; mugs mark the outposts. Names fill in as you zoom. */
        if (is.id === 'seadog' || is.id === selId) return true;
        if (questIds[is.id] || is.id === 'paradise' || is.kind === 'outpost' || is.kind === 'hideout') return zoom >= 2.7;
        if (zoom >= 3.4) return true;
        if (zoom >= 3.1) return is.tier >= 2 || is.kind === 'seaport' || is.kind === 'fort' || is.kind === 'large';
        if (zoom >= 2.9) return is.kind === 'large' || is.kind === 'fort' || is.kind === 'seaport' || is.tier >= 3;
        return false;
      });
      labelIsles.sort(function (a, b) {
        function pr(i) {
          if (i.kind === 'outpost' || i.kind === 'hideout') return 0;
          if (i.id === 'paradise') return 1;
          if (questIds[i.id]) return 2;
          if (i.kind === 'large' || i.kind === 'fort') return 3;
          if (i.kind === 'seaport') return 4;
          return 5;
        }
        return pr(a.is) - pr(b.is) || b.is.tier - a.is.tier || a.cx - b.cx || a.cy - b.cy;
      });
      labelIsles.forEach(function (v) {
        var is = v.is;
        var side = v.cx < clip.x + clip.w * 0.26 ? 'right' : v.cx > clip.x + clip.w * 0.74 ? 'left' : 'below';
        if (SIDE[is.id]) side = SIDE[is.id];
        if (side === 'right' && v.cx > clip.x + clip.w * 0.64) side = 'left';
        if (side === 'left' && v.cx < clip.x + clip.w * 0.36) side = 'right';
        put(v, is.name, !!questIds[is.id], side);
      });
      /* debug hook for the chart audit: every plate drawn, and every allowed isle that found no berth */
      window.__chartLabels = drawn;
      window.__chartMissing = labelIsles.filter(function (v) { return !drawn.some(function (d) { return d.id === v.is.id; }); }).map(function (v) { return v.is.id; });
      /* tavern mug marks every outpost and hideout whose name is not on the chart yet */
      var mugU = labelScale === 2 ? 2 : 1;
      function drawMug(mx, my) {
        var K = '#14100d', B = '#d4a84f', F = '#efe3c6', A = '#c9792a', u = mugU;
        function r(c, a, b, w, h) { ctx.fillStyle = c; ctx.fillRect(mx + a * u, my + b * u, w * u, h * u); }
        r(K, -1, -1, 9, 10); r(K, 7, 2, 4, 5);           /* ink rim and handle */
        r(B, 0, 1, 7, 7); r(B, 8, 3, 2, 3); r('#14100d', 9, 4, 1, 1);
        r(F, 0, 0, 7, 2);                                 /* foam */
        r(A, 1, 3, 5, 4);                                 /* ale */
        r(F, 1, 3, 1, 3);
      }
      var shownMug = {};
      visible.forEach(function (v) {
        var is = v.is;
        if (is.kind !== 'outpost' && is.kind !== 'hideout') return;
        if (drawn.some(function (d) { return d.id === is.id; })) return;
        var mx = Math.round(v.cx - 4 * mugU), my = Math.round(v.y - 11 * mugU - 1);
        if (mx < clip.x + 2 || mx + 11 * mugU > clip.x + clip.w - 2 || my < clip.y + 2 || my + 10 * mugU > clip.y + clip.h - 2) return;
        drawMug(mx, my);
      });
      /* small gold diamond on the shoulder of an active treasure-map target */
      visible.forEach(function (v) {
        if (!questIds[v.is.id]) return;
        var qx = v.cx + Math.round(v.w / 2) - 2, qy = v.cy - Math.round(v.h / 2) - 1;
        ctx.fillStyle = '#14100d'; ctx.fillRect(qx - 1, qy - 1, 7, 7);
        ctx.fillStyle = '#d4a84f'; ctx.fillRect(qx, qy, 5, 5);
        ctx.fillStyle = '#f0d089'; ctx.fillRect(qx, qy, 5, 2); ctx.fillRect(qx + 1, qy + 2, 3, 1);
        ctx.fillStyle = '#14100d'; ctx.fillRect(qx + 2, qy + 2, 1, 1);
      });
      /* clean chart frame: ink rim, crimson shroud line and brass corner ticks */
      if (opts.shroud !== false) drawChartFrame(ctx, x, y, size);
      /* sloop marker: the captain's 3-layer 3/4 ship, furled in port and billowing under way */
      var sx = Math.round(x + (g.sloop.x / World.SIZE) * size), sy = Math.round(y + (g.sloop.y / World.SIZE) * size);
      var pulse = (Math.sin(g.time * 4) > 0) ? 1 : 0;
      var drewMarker = false;
      if (window.ShipRaster && window.Cosmetics) {
        var mSpec = Cosmetics.shipSpec(), moving = (g.sloop.sail | 0) > 0;
        var mSc = size >= 380 ? 0.27 : size >= 220 ? 0.22 : 0.18;
        var mBob = Math.round(Math.sin(g.time * 2.2) * 1);
        /* 1px ink shadow + wake dashes under the hull */
        ctx.fillStyle = 'rgba(10,20,27,.45)';
        ctx.fillRect(sx - 14, sy + 8, 28, 2);
        if (moving) {
          ctx.fillStyle = 'rgba(202,240,248,.62)';
          for (var wk = 0; wk < 4; wk++) ctx.fillRect(sx - 15 - wk * 5, sy + 7 + (wk & 1), 3, 1);
        }
        drewMarker = ShipRaster.draw(ctx, mSpec, sx, sy + 5, mSc, {
          mode: moving ? 'sail' : 'moored', frame: ShipRaster.frame(g.time * 1.1),
          flip: Math.cos(g.sloop.angle || 0) >= 0
        });
      }
      if (!drewMarker) {
        ctx.fillStyle = '#0a141b';
        ctx.fillRect(sx - 3, sy - 6, 7, 11);
        ctx.fillStyle = window.Cosmetics ? Cosmetics.sailColor() : '#f9c74f';
        ctx.fillRect(sx - 2, sy - 5, 5, 9);
        ctx.fillStyle = '#fdf6e3';
        ctx.fillRect(sx, sy - 4, 1, 6);
        ctx.fillRect(sx - 2, sy + 3, 5, 1);
      }
      if (pulse) { ctx.fillStyle = '#caf0f8'; ctx.fillRect(sx + 10, sy - 11, 2, 2); }
    },
    /* ---------- overlays ---------- */
    drawMap: function (ctx, g) {
      if (window.Viewport && Viewport.mobile) return drawMapMobile(ctx, g);
      var hot = [];
      ctx.fillStyle = '#061019';
      ctx.fillRect(0, 0, W, H);
      pixelSea(ctx, g.time);
      ctx.fillStyle = 'rgba(6,16,25,.72)';
      ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 6, 4, 468, 312, 'wood');
      Art.text(ctx, "SHIP'S CHART  AND  QUESTS", 16, 13, { color: 'white', shadow: 'dark' });
      Art.text(ctx, 'PERSONAL ' + g.gold + '   HOARD ' + (g.hoard || 0), 440, 13, { color: 'gold', align: 'right', shadow: 'dark' });
      if (window.Emissary && Emissary.active && Emissary.active()) {
        Art.panel(ctx, 248, 6, 118, 14, 'dark');
        Art.text(ctx, 'EMISSARY ' + Emissary.roman(Emissary.grade()) + '  X' + Emissary.mult().toFixed(2), 307, 10, { color: 'gold', align: 'center', shadow: 'dark' });
      }
      /* main frame */
      Art.panel(ctx, 12, 28, 296, 278, 'parch');
      var sosList = window.Crew ? Crew.sosList() : [];
      if (g.mapTab === 0 && sosList.length) {
        var on = Math.sin(g.time * 8) > 0;
        ctx.fillStyle = on ? 'rgba(164,22,26,.9)' : 'rgba(106,4,15,.9)';
        ctx.fillRect(24, 34, 280, 12);
        Art.text(ctx, '[!] CREW SOS  [A] MAN CANNONS', 164, 36, { color: 'white', align: 'center', shadow: 'dark' });
      }
      if (g.mapTab === 0) {
        /* the ship's name on its carved board, above the live chart */
        if (window.ShipName && ShipName.plaque) ShipName.plaque(ctx, 100, 26, 128, ShipName.crest());
        drawChartView(ctx, g, 26, 40, 260, 260, hot);
        var sloopName = (g.currentIsland && cleanIslandName(g.currentIsland.name)) || 'AT SEA';
        Art.text(ctx, 'SLOOP ' + sloopName, 22, 303, { color: 'dark', shadow: null });
        var realm = 'OPEN SEA';
        var near = null, nd = 1e9;
        World.islands.forEach(function (is) {
          if (is.decor) return;
          var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
          if (dd < nd) { nd = dd; near = is; }
        });
        if (near && nd < 720) realm = (World.REGION_NAME && World.REGION_NAME[near.region]) || realm;
        Art.text(ctx, realm, 300, 303, { color: 'brown', align: 'right', shadow: null });
      } else {
        g.chartRect = null; g.chartMap = null; g.chartBtns = [];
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
          { label: 'VOYAGE TABLE', value: vtxt, act: 'voyage', y: 188 },
          { label: 'CREW ROSTER', value: (g.hoard || 0) + 'G HOARD', act: 'crew', y: 212 }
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
        if (window.Expedition) {
          if (g.mapPopup) {
            Art.text(ctx, 'ISLAND PREVIEW', 394, 238, { color: 'brass', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'SAIL TO OR CLOSE', 394, 248, { color: 'teal', align: 'center', shadow: 'dark' });
          } else {
            Art.text(ctx, 'TAP ISLE: PREVIEW', 394, 238, { color: 'teal', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'DRAG PAN  +/- ZOOM', 394, 248, { color: 'brown', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'SAIL TO IN PREVIEW', 394, 258, { color: 'brown', align: 'center', shadow: 'dark' });
          }
        }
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
        Art.text(ctx, cleanIslandName(m.islandName || 'UNCHARTED'), 328, y + 5, { color: s2 ? 'white' : 'teal', shadow: 'dark' });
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
      Art.text(ctx, Viewport.hint('[M] CLOSE    [<] [>] SWITCH     ARROWS / TAP', 'DRAG TO PAN   PINCH TO ZOOM'), 240, 312, { color: 'teal', align: 'center', shadow: 'dark' });
      var popIsl = g.mapTab === 0 && g.mapPopup ? World.islandById(g.mapPopup) : null;
      if (popIsl) { var popHot = []; drawIslandPopup(ctx, g, popIsl, popHot); return popHot; }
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
      if (window.Viewport && Viewport.portrait) return drawTitleMobile(ctx, g, true);
      if (window.Viewport && Viewport.landscape) return drawTitleMobile(ctx, g, false);
      var hot = [];
      pixelSea(ctx, g.time);
      ctx.fillStyle = 'rgba(10,12,15,.35)';
      ctx.fillRect(0, 0, W, H);
      /* logo plaque with the Keg Lords crest */
      Art.panel(ctx, 70, 42, 340, 88, 'hud');
      drawKeg(ctx, 80, 52, g.time, false);
      drawKeg(ctx, 340, 52, g.time + 0.5, true);
      drawTitleDecor(ctx, g.time);
      Art.text(ctx, 'KEG', 240, 54, { color: 'brass', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, 'LORDS', 240, 80, { color: 'bone', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, 'A PIXEL PIRATE ADVENTURE', 240, 108, { color: 'steel', align: 'center', shadow: 'dark' });
      /* sloop sailing by */
      var spr = Art.sloop.sets[0] && Art.sloop.sets[0][2];
      if (spr) {
        var bob = Math.sin(g.time * 1.4) * 2;
        var sw = 148 * 0.56, sh = 148 * 0.56;
        ctx.drawImage(spr, 240 - sw / 2, 136 + bob, sw, sh);
        ctx.fillStyle = 'rgba(239,227,198,.45)';
        ctx.fillRect(196, 216 + bob, 12, 1); ctx.fillRect(272, 218 + bob, 14, 1);
      }
      /* the rows are a real menu: titleSel is the d-pad focus, and every row is also a tap target */
      var y = g.hasSave ? 226 : 240;
      var rows = [];
      if (g.hasSave) { rows.push({ act: 'continue', label: 'CONTINUE VOYAGE', y: y, h: 24, panel: 'hud' }); y += 28; }
      rows.push({ act: 'new', label: 'NEW VOYAGE', y: y, h: 24, panel: 'hud' }); y += 28;
      rows.push({ act: 'account', label: 'ACCOUNT & CREW', y: y, h: 20, panel: 'hud' });
      if (g.titleSel === undefined || g.titleSel === null) g.titleSel = 0;
      if (g.titleSel < 0 || g.titleSel >= rows.length) g.titleSel = 0;
      for (var ri = 0; ri < rows.length; ri++) {
        var r = rows[ri], on = ri === g.titleSel;
        Art.panel(ctx, 150, r.y, 180, r.h, 'hud');
        if (on) {
          ctx.fillStyle = '#d4a84f';
          ctx.fillRect(150, r.y, 180, 1); ctx.fillRect(150, r.y + r.h - 1, 180, 1);
          ctx.fillRect(150, r.y, 1, r.h); ctx.fillRect(329, r.y, 1, r.h);
          Art.text(ctx, '>', 158, r.y + (r.h > 22 ? 8 : 6), { color: 'brass', shadow: 'dark' });
        }
        Art.text(ctx, r.label, 240, r.y + (r.h > 22 ? 8 : 6), { color: on ? 'brass' : 'bone', align: 'center', shadow: 'dark' });
        hot.push({ x: 150, y: r.y, w: 180, h: r.h, act: r.act });
      }
      g.titleRows = rows;
      var signed = window.Cloud && Cloud.signedIn();
      Art.text(ctx, signed ? 'BOUND: ' + Cloud.email().toUpperCase().slice(0, 28) : 'LOCAL PIRATE  -  SAVE STAYS ON THIS DEVICE', 240, 307, { color: signed ? 'green' : 'steel', align: 'center', shadow: 'dark' });
      return hot;
    },
    /* ---------- HUD ---------- */
    drawHUD: function (ctx, g) {
      g.nextTap = null; g.trimTap = null; g.spyExitTap = null; g.sosTap = null; g.nearTap = null;
      if (window.Viewport && Viewport.portrait) { drawHUDMobile(ctx, g, true); return; }
      if (window.Viewport && Viewport.landscape) { drawHUDMobile(ctx, g, false); return; }
      /* personal gold, rank and the crew hoard */
      Art.panel(ctx, 6, 6, 148, 58, 'hud');
      ctx.drawImage(Art.icons.coin, 12, 11);
      Art.text(ctx, String(g.gold), 28, 14, { color: 'brass', shadow: 'dark' });
      Art.text(ctx, 'PERSONAL', 148, 14, { color: 'steel', align: 'right', shadow: 'dark' });
      var rk = rankFor(g.rep);
      ctx.drawImage(Art.icons.star, 12, 28);
      Art.text(ctx, rk.rank.name, 28, 31, { color: 'bone', shadow: 'dark' });
      ctx.fillStyle = '#0c0f12'; ctx.fillRect(95, 32, 52, 5);
      ctx.fillStyle = '#343e45'; ctx.fillRect(96, 33, 50, 3);
      if (rk.next) {
        var prog = (g.rep - rk.rank.xp) / (rk.next.xp - rk.rank.xp);
        ctx.fillStyle = '#d4a84f'; ctx.fillRect(96, 33, Math.max(1, Math.round(50 * Math.min(1, prog))), 3);
        ctx.fillStyle = '#f0d089'; ctx.fillRect(96, 33, Math.max(1, Math.round(50 * Math.min(1, prog))), 1);
      } else {
        ctx.fillStyle = '#d4a84f'; ctx.fillRect(96, 33, 50, 3);
        ctx.fillStyle = '#f0d089'; ctx.fillRect(96, 33, 50, 1);
      }
      ctx.fillStyle = '#7ba86a';
      ctx.fillRect(12, 44, 6, 6);
      ctx.fillStyle = '#4c6b4a';
      ctx.fillRect(12, 47, 6, 3);
      Art.text(ctx, String(g.hoard || 0), 28, 44, { color: 'green', shadow: 'dark' });
      Art.text(ctx, 'HOARD', 148, 44, { color: 'green', align: 'right', shadow: 'dark' });
      if (window.Crew) {
        var voy = Crew.voyage();
        if (voy) {
          var sos = voy.status === 'under_attack';
          var vlbl = sos ? '[!] CREW SOS' : voy.status === 'landfall' ? 'LANDFALL'
            : voy.divert ? (voy.divert.phase === 'enroute'
              ? 'DIVERT ' + Math.max(0, Math.ceil((voy.divert.arriveAt - Date.now()) / 1000)) + 'S ' + cleanVoyageName(voy.divert.name)
              : 'LANDFALL ' + cleanVoyageName(voy.divert.name))
            : Crew.fmtMs(Crew.timeLeft(voy)) + ' ' + voy.toName;
          vlbl = Viewport.clipText(vlbl, Math.max(8, Math.floor((150 - 12) / 6)));
          var vw = Math.min(150, Art.textWidth(vlbl) + 12);
          Art.panel(ctx, 240 - vw / 2, 42, vw, 16, 'hud');
          Art.text(ctx, vlbl, 240, 46, { color: sos ? 'red' : (voy.status === 'landfall' || voy.divert) ? 'brass' : 'steel', align: 'center', shadow: 'dark' });
        }
        var sosNow = Crew.sosList();
        if (sosNow.length) {
          var on = Math.sin(g.time * 8) > 0;
          var sosTxt = '[!] CREW SOS  ' + sosNow[0].ownerName + '  [A] MAN THE CANNONS';
          Art.text(ctx, sosTxt, 240, 62, { color: on ? 'red' : 'bone', align: 'center', shadow: 'dark' });
          var sosW = Math.min(320, Art.textWidth(sosTxt) + 12);
          g.sosTap = { x: 240 - Math.round(sosW / 2), y: 56, w: sosW, h: 22, owner: sosNow[0].mine ? null : sosNow[0].owner };
        }
      }

      /* sail state + compass */
      if (g.mode === 'sail') {
        Art.panel(ctx, 184, 6, 112, 20, 'hud');
        ctx.drawImage(Art.icons.sail, 190, 9);
        Art.text(ctx, window.Arc ? Arc.sailName(g.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][g.sloop.sail], 240, 12, { color: g.sloop.sail === 3 ? 'steel' : g.sloop.sail === 2 ? 'brass' : 'bone', align: 'center', shadow: 'dark' });
      }
      /* current island label under compass */
      if (g.targetName) {
        Art.text(ctx, g.targetName, 240, 32, { color: 'steel', align: 'center', shadow: 'dark' });
      }
      /* toasts */
      var shown = 0;
      for (var ti = g.toasts.length - 1; ti >= 0 && shown < 2; ti--) {
        var t = g.toasts[ti];
        var a = Math.min(1, t.age < 0.2 ? t.age / 0.2 : Math.max(0, (2.2 - t.age) / 0.5));
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        Art.text(ctx, t.text, 240, 62 + shown * 12, { color: Viewport.color(t.color || 'white'), align: 'center', shadow: 'dark' });
        ctx.globalAlpha = 1;
        shown++;
      }
      /* always-active next goal: the loop never dead-ends. During the opening
         departure the banner stays locked to K-11 until Sea Dog is reached. */
      if (g.mode === 'sail' && g.state === 'play') {
        var gi = nextGoalInfo(g);
        /* keep the plaque in the left 342px zone so the right-hand action column (WATCH / TRIM / LOOT HOLD) never covers it */
        var label = 'NEXT: ' + gi.text + '  [TAP]';
        if (Art.textWidth(label) > 318) label = Viewport.clipText('NEXT: ' + gi.text, 52);
        var bw = Math.min(342, Math.max(292, Art.textWidth(label) + 24));
        var bxx = 8 + Math.round((342 - bw) / 2);
        Art.panel(ctx, bxx, 80, bw, 16, 'hud');
        Art.text(ctx, label, bxx + Math.round(bw / 2), 84, { color: 'brass', align: 'center', shadow: 'dark' });
        g.nextTap = { x: bxx, y: 80, w: bw, h: 16, islandId: gi.islandId || null, act: gi.act };
      }
      /* action banner */
      if (g.prompt) {
        var pw = Art.textWidth(g.prompt) + 22;
        var bob = (Math.sin(g.time * 5) * 1) | 0;
        Art.panel(ctx, 240 - pw / 2, 268 + bob, pw, 20, 'hud');
        Art.text(ctx, g.prompt, 240, 274 + bob, { color: 'bone', align: 'center', shadow: 'dark' });
      }
      /* spyglass vignette */
      if (g.spyView && g.mode === 'sail') {
        ctx.strokeStyle = 'rgba(8,17,24,.82)';
        ctx.lineWidth = 30;
        ctx.strokeRect(0, 0, VW(), VH());
        ctx.fillStyle = 'rgba(239,227,198,.35)';
        ctx.fillRect(12, Math.round(VH() / 2) - 2, 30, 1); ctx.fillRect(VW() - 42, Math.round(VH() / 2) - 2, 30, 1);
        ctx.fillRect(12, Math.round(VH() / 2) + 2, 30, 1); ctx.fillRect(VW() - 42, Math.round(VH() / 2) + 2, 30, 1);
        Art.text(ctx, 'SPYGLASS', VW() - 18, 52, { color: 'steel', align: 'right', shadow: 'dark' });
      }
      /* carried chest tag */
      if (g.carry) {
        Art.panel(ctx, 6, 64, 142, 22, 'hud');
        ctx.drawImage(Art.PROP['chest' + g.carry.tier].c, 10, 64, 22, 18);
        Art.text(ctx, TIER_NAME[g.carry.tier] + "'S CHEST", 36, 71, { color: 'brass', shadow: 'dark' });
      }
      if (g.mode === 'sail' && window.Arc && Arc.kegs && Arc.kegs() > 0) {
        var klbl = 'NEST ' + (Arc.kegFmt ? Arc.kegFmt(Arc.kegs()) : Arc.kegs()) + ' KEG' + (Arc.kegs() === 1 ? '' : 'S');
        var kw = Art.textWidth(klbl) + 12, kx = 474 - kw;
        Art.panel(ctx, kx, 48, kw, 16, 'hud');
        Art.text(ctx, klbl, kx + 6, 52, { color: 'brass', shadow: 'dark' });
      }
      /* chests on deck */
      if (g.mode === 'sail' && g.sloop.chests.length) {
        Art.text(ctx, 'DECK: ' + g.sloop.chests.length + ' CHEST' + (g.sloop.chests.length > 1 ? 'S' : ''), 474, 40, { color: 'brass', align: 'right', shadow: 'dark' });
      }
    },
    drawDialogue: function (ctx, g) {
      if (window.Viewport && Viewport.mobile) { drawDialogueMobile(ctx, g); return; }
      var d = g.dialog;
      if (!d) return;
      var y = 214;
      Art.panel(ctx, 10, y, 460, 96, 'parch');
      /* portrait: the seven painted GBA busts win over the 32px pixel fallback */
      var rkey = (window.Portraits && Portraits.rasterKeyForDialog) ? Portraits.rasterKeyForDialog(d) : null;
      var por = (d.portrait && Art.npc.portrait[d.portrait]) || null;
      var hasPor = false;
      if (rkey && window.Portraits && Portraits.drawRaster) hasPor = Portraits.drawRaster(ctx, rkey, 16, y + 8, 46, 48);
      if (!hasPor && por) {
        ctx.fillStyle = '#7a5a32'; ctx.fillRect(20, y + 12, 44, 44);
        ctx.drawImage(por, 24, y + 16);
        ctx.fillStyle = '#c9a227'; ctx.fillRect(20, y + 12, 44, 2);
        hasPor = true;
      }
      var tx = hasPor ? 74 : 26;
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

  /* Mobile title: full-bleed pixel sea, plated crest, real menu rows with >=44 CSS px targets. */
  function drawTitleMobile(ctx, g, portrait) {
    var vw = VW(), vh = VH(), hot = [], P = Viewport.PAL;
    pixelSea(ctx, g.time);
    ctx.fillStyle = 'rgba(10,12,15,.30)';
    ctx.fillRect(0, 0, vw, vh);
    var rows = [];
    if (g.titleConfirm && !g.hasSave) g.titleConfirm = false;
    if (g.titleConfirm) {
      rows.push({ act: 'newno', label: 'KEEP MY VOYAGE' });
      rows.push({ act: 'newyes', label: 'START NEW VOYAGE' });
    } else {
      if (g.hasSave) rows.push({ act: 'continue', label: 'CONTINUE VOYAGE' });
      rows.push({ act: 'new', label: 'NEW VOYAGE', second: !!g.hasSave });
      rows.push({ act: 'account', label: 'ACCOUNT & CREW' });
    }
    if (g.titleSel === undefined || g.titleSel === null) g.titleSel = 0;
    if (g.titleSel < 0 || g.titleSel >= rows.length) g.titleSel = 0;
    var spr = Art.sloop.sets[0] && Art.sloop.sets[0][2];
    var signed = window.Cloud && Cloud.signedIn();
    if (portrait) {
      /* crest plaque with 2x kegs and 4x wordmark */
      var px = 28, py = 88, pw = 424, ph = 188;
      Art.panel(ctx, px, py, pw, ph, 'hud');
      ctx.fillStyle = P.brass;
      ctx.fillRect(px + 8, py + 7, 4, 4); ctx.fillRect(px + pw - 12, py + 7, 4, 4);
      ctx.fillRect(px + 8, py + ph - 11, 4, 4); ctx.fillRect(px + pw - 12, py + ph - 11, 4, 4);
      ctx.save(); ctx.translate(px + 10, py + 26); ctx.scale(2, 2); drawKeg(ctx, 0, 0, g.time, false); ctx.restore();
      ctx.save(); ctx.translate(px + pw - 130, py + 26); ctx.scale(2, 2); drawKeg(ctx, 0, 0, g.time + 0.5, true); ctx.restore();
      Art.text(ctx, 'KEG', 240, py + 26, { color: 'brass', align: 'center', scale: 4, shadow: 'dark' });
      Art.text(ctx, 'LORDS', 240, py + 64, { color: 'bone', align: 'center', scale: 4, shadow: 'dark' });
      Art.text(ctx, 'A PIRATE ADVENTURE', 240, py + 148, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      /* sloop under full sail */
      var sy = py + ph + 24;
      if (vh >= 800 && !g.titleConfirm) {
        var bob = Math.sin(g.time * 1.4) * 3;
        var drewTitle = window.ShipRaster && ShipRaster.draw(ctx, { livery: 0, klass: 'sloop' }, 240, sy + 150 + bob, 1.25, { mode: 'sail', frame: ShipRaster.frame(g.time * 1.1), flip: false });
        if (!drewTitle && spr) ctx.drawImage(spr, 240 - 95, sy + bob, 190, 190);
        ctx.fillStyle = 'rgba(239,227,198,.42)';
        ctx.fillRect(126, sy + 136 + bob, 26, 2); ctx.fillRect(246, sy + 142 + bob, 30, 2); ctx.fillRect(312, sy + 128 + bob, 16, 2);
        ctx.fillStyle = 'rgba(154,167,178,.36)';
        ctx.fillRect(164, sy + 118 + bob, 18, 2); ctx.fillRect(288, sy + 112 + bob, 14, 2);
      }
      var rh = vh < 800 ? 54 : 64, step = vh < 800 ? 64 : 78, rw = vh < 800 ? 344 : 400;
      var total = rows.length * step - (step - rh);
      var ry = Math.max(py + ph + 220, Math.round(vh * 0.52));
      var maxY = vh - 250 - total;
      if (ry > maxY) ry = Math.max(py + ph + 12, maxY);
      var rx = Math.round((vw - rw) / 2);
      if (g.titleConfirm) {
        var cy0 = ry - 130;
        Art.panel(ctx, 28, cy0, 424, 118, 'hud');
        Art.text(ctx, 'REPLACE SAVED VOYAGE?', 240, cy0 + 14, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'A NEW VOYAGE ERASES', 240, cy0 + 46, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'THE CURRENT RUN', 240, cy0 + 68, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'ON THIS DEVICE', 240, cy0 + 90, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      }
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i], on = i === g.titleSel, by = ry + i * step;
        r.y = by; r.h = rh; r.x = rx; r.w = rw;
        Art.panel(ctx, rx, by, rw, rh, 'hud');
        if (on) {
          ctx.fillStyle = P.brass;
          ctx.fillRect(rx, by, rw, 2); ctx.fillRect(rx, by + rh - 2, rw, 2);
          ctx.fillRect(rx, by, 2, rh); ctx.fillRect(rx + rw - 2, by, 2, rh);
          Art.text(ctx, '>', rx + 18, by + Math.round((rh - 14) / 2), { color: 'brass', scale: 2, shadow: 'dark' });
        }
        Art.text(ctx, r.label, Math.round(vw / 2), by + Math.round((rh - 14) / 2), { color: on ? 'brass' : r.second ? 'steel' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
        hot.push({ x: rx, y: by, w: rw, h: rh, act: r.act });
      }
      var footY = Math.min(vh - 246, ry + total + 22);
      if (signed) {
        Art.text(ctx, Viewport.clipText('BOUND: ' + Cloud.email(), 34), 240, footY, { color: 'green', align: 'center', scale: 2, shadow: 'dark' });
      } else {
        Art.text(ctx, 'LOCAL PIRATE', 240, footY, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'SAVE STAYS ON THIS DEVICE', 240, footY + 24, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      }
    } else {
      /* landscape: crest centred up top, sloop at left, rows in the centre gap above the touch corners */
      var lpx = Math.round((vw - 344) / 2), lpy = 8, lpw = 344, lph = 114;
      Art.panel(ctx, lpx, lpy, lpw, lph, 'hud');
      drawKeg(ctx, lpx + 10, lpy + 28, g.time, false);
      drawKeg(ctx, lpx + lpw - 70, lpy + 28, g.time + 0.5, true);
      Art.text(ctx, 'KEG', vw / 2, lpy + 16, { color: 'brass', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, 'LORDS', vw / 2, lpy + 42, { color: 'bone', align: 'center', scale: 3, shadow: 'dark' });
      Art.text(ctx, g.titleConfirm ? 'REPLACE SAVED RUN?' : 'A PIRATE ADVENTURE', vw / 2, lpy + 84, { color: g.titleConfirm ? 'brass' : 'steel', align: 'center', scale: 2, shadow: 'dark' });
      var ltx = Math.max(8, lpx - 104), bobL = Math.sin(g.time * 1.4) * 2;
      var drewL = window.ShipRaster && ShipRaster.draw(ctx, { livery: 0, klass: 'sloop' }, ltx + 46, 26 + 66 + bobL, 0.5, { mode: 'sail', frame: ShipRaster.frame(g.time * 1.1), flip: false });
      if (!drewL && spr) { var s = 78; ctx.drawImage(spr, ltx, 26 + bobL, s, s); }
      ctx.fillStyle = 'rgba(239,227,198,.42)';
      ctx.fillRect(ltx + 6, 26 + 68 + bobL, 22, 2);
      var lrh = 40, lstep = 46, lrw = Math.min(340, vw - 96);
      var ltotal = rows.length * lstep - (lstep - lrh);
      var lry = Math.min(lpy + lph + 14, vh - 58 - ltotal);
      if (lry < lpy + lph + 6) lry = lpy + lph + 6;
      var lrx = Math.round((vw - lrw) / 2);
      for (var li = 0; li < rows.length; li++) {
        var lr = rows[li], lon = li === g.titleSel, lby = lry + li * lstep;
        lr.y = lby; lr.h = lrh; lr.x = lrx; lr.w = lrw;
        Art.panel(ctx, lrx, lby, lrw, lrh, 'hud');
        if (lon) {
          ctx.fillStyle = P.brass;
          ctx.fillRect(lrx, lby, lrw, 2); ctx.fillRect(lrx, lby + lrh - 2, lrw, 2);
          ctx.fillRect(lrx, lby, 2, lrh); ctx.fillRect(lrx + lrw - 2, lby, 2, lrh);
          Art.text(ctx, '>', lrx + 12, lby + 13, { color: 'brass', scale: 2, shadow: 'dark' });
        }
        Art.text(ctx, lr.label, Math.round(vw / 2), lby + 13, { color: lon ? 'brass' : lr.second ? 'steel' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
        hot.push({ x: lrx, y: lby, w: lrw, h: lrh, act: lr.act });
      }
      if (signed) Art.text(ctx, Viewport.clipText('BOUND: ' + Cloud.email(), 34), Math.round(vw / 2), vh - 16, { color: 'green', align: 'center', shadow: 'dark' });
      else Art.text(ctx, 'LOCAL PIRATE  -  SAVE STAYS ON THIS DEVICE', Math.round(vw / 2), vh - 16, { color: 'steel', align: 'center', shadow: 'dark' });
      g.titleRows = rows.map(function (r) { return { act: r.act, y: r.y, h: r.h }; });
      return hot;
    }
    g.titleRows = rows.map(function (r) { return { act: r.act, y: r.y, h: r.h }; });
    return hot;
  }

  /* Mobile sail chrome: keep the top of the glass for a single wallet/sail plate beside
     the DOM MAP / SHIP buttons, then one tappable course bar. No stacked banners. */
  function mobileTopMetrics() {
    var vw = VW(), vh = VH(), out = { y: 8, right: vw - 8 };
    var s = document.getElementById('screen'), tr = document.getElementById('topRight');
    if (!s) return out;
    var sr = s.getBoundingClientRect();
    if (!sr.height) return out;
    var scl = sr.height / vh;
    if (tr) {
      var r = tr.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        out.y = Math.max(4, Math.round((r.top - sr.top) / scl));
        out.right = Math.max(140, Math.floor((r.left - sr.left) / scl) - 6);
      }
    }
    return out;
  }
  function cleanVoyageName(n) {
    if (window.World && World.cleanName) return World.cleanName(n);
    return String(n || '').toUpperCase();
  }
  function courseBarName(n) {
    return cleanVoyageName(n).replace(/^THE GLORIOUS\s+/i, '');
  }
  function drawMobileStatus(ctx, g, x, y, w, h) {
    Art.panel(ctx, x, y, w, h, 'hud');
    var rk = rankFor(g.rep);
    var row1 = y + 8, row2 = y + 32, right = x + w - 10;
    ctx.drawImage(Art.icons.coin, x + 8, row1 - 1, 18, 18);
    var goldStr = String(g.gold);
    Art.text(ctx, goldStr, x + 30, row1, { color: 'brass', scale: 2, shadow: 'dark' });
    var hoardStr = String(g.hoard || 0);
    var hw = Art.textWidth(hoardStr, 2), hlw = Art.textWidth('HOARD', 2);
    Art.text(ctx, hoardStr, right, row1, { color: 'green', align: 'right', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'HOARD', right - hw - 6, row1, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    var rankX = x + 30 + Art.textWidth(goldStr, 2) + 12;
    var rankMax = Math.floor((right - hw - 6 - hlw - 6 - rankX) / 12);
    if (rankMax >= 4) Art.text(ctx, Viewport.clipText(rk.rank.name, rankMax), rankX, row1, { color: 'bone', scale: 2, shadow: 'dark' });
    var sailName = g.mode === 'sail'
      ? (window.Arc ? Arc.sailName(g.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][g.sloop.sail])
      : (g.mode === 'port' ? 'IN PORT' : 'ASHORE');
    ctx.drawImage(Art.icons.sail, x + 7, row2 - 1, 22, 18);
    var sailCol = g.mode !== 'sail' ? 'steel' : g.sloop.sail === 3 ? 'steel' : g.sloop.sail === 2 ? 'brass' : 'bone';
    Art.text(ctx, sailName, x + 32, row2, { color: sailCol, scale: 2, shadow: 'dark' });
    var wrel = windRelation(g);
    var windMax = w - 10 - (32 + Math.max(Art.textWidth(sailName, 2), 96) + 10);
    var windTxt = wrel.text;
    if (Art.textWidth(windTxt, 2) > windMax) windTxt = wrel.short;
    if (Art.textWidth(windTxt, 2) > windMax) windTxt = '';
    if (windTxt) Art.text(ctx, windTxt, right, row2, { color: Viewport.color(wrel.color), align: 'right', scale: 2, shadow: 'dark' });
  }
  function drawMobileCourse(ctx, g, x, y, w, h, portrait) {
    Art.panel(ctx, x, y, w, h, 'hud');
    var v = window.Crew ? Crew.voyage() : null;
    var gi = nextGoalInfo(g);
    var mode = 'next';
    var dv = v && v.divert && v.status === 'sailing' ? v.divert : null;
    if (v && v.status === 'under_attack') mode = 'sos';
    else if (dv) mode = 'divert';
    else if (v && v.status === 'sailing') mode = 'underway';
    else if (v && v.status === 'landfall') mode = 'landfall';
    var title, sub, hint;
    if (mode === 'sos') { title = 'CREW SOS'; sub = 'MAN THE CANNONS'; hint = 'FIGHT >'; }
    else if (mode === 'divert') {
      if (dv.phase === 'enroute') {
        title = 'DIVERTED'; hint = 'CANCEL >';
        sub = Math.max(0, Math.ceil((dv.arriveAt - Date.now()) / 1000)) + 'S  TO ' + courseBarName(dv.name);
      } else { title = 'LANDFALL'; hint = 'ASHORE'; sub = 'AT ' + courseBarName(dv.name); }
    }
    else if (mode === 'underway') {
      title = 'UNDERWAY'; hint = 'WATCH >';
      sub = Crew.fmtMs(Crew.timeLeft(v)) + '  TO ' + courseBarName(v.toName);
    } else if (mode === 'landfall') { title = 'LANDFALL'; hint = 'TAP >'; sub = 'AT ' + courseBarName(v.toName); }
    else {
      title = gi.act === 'battle' ? 'CREW SOS' : 'NEXT COURSE';
      hint = gi.act === 'course' ? 'SET >' : gi.act === 'battle' ? 'FIGHT >' : gi.act === 'deck' ? 'DECK >' : 'CHART >';
      sub = courseBarName(String(gi.text || '').replace(/^SAIL TO\s+/i, ''));
      if (!sub) sub = 'OPEN THE CHART';
    }
    var showTrim = portrait && mode === 'underway' && v && !v.tailwind && window.Expedition && Expedition.sailing && Expedition.sailing();
    var tw = 132, th = 56, trimX = 0, textW = w - 24;
    if (showTrim) { tw = Math.min(140, Math.max(116, Math.floor(w * 0.30))); trimX = x + w - tw - 6; textW = w - tw - 24; }
    var rightX = x + (showTrim ? w - tw - 12 : w - 12), leftX = x + 12;
    var showHint = hint && Art.textWidth(title, 2) + Art.textWidth(hint, 2) + 10 <= textW;
    var titleMax = Math.max(4, Math.floor((textW - (showHint ? Art.textWidth(hint, 2) + 10 : 0)) / 12));
    Art.text(ctx, title.length > titleMax ? title.slice(0, titleMax) : title, leftX, y + 9, { color: mode === 'sos' ? 'red' : mode === 'next' ? 'brass' : 'steel', scale: 2, shadow: 'dark' });
    if (showHint) Art.text(ctx, hint, rightX, y + 9, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
    var subTxt = Viewport.fitText(sub, textW - 2, 2);
    Art.text(ctx, subTxt, leftX, y + 31, { color: 'bone', scale: 2, shadow: 'dark' });
    var tapAct = mode === 'divert' ? (dv && dv.phase === 'enroute' ? 'divertresume' : 'deck') : mode === 'underway' ? 'deck' : gi.act;
    var tapIsland = (mode === 'underway' || mode === 'divert') ? null : (gi.islandId || null);
    if (showTrim) {
      Art.panel(ctx, trimX, y, tw, th, 'hud');
      Art.text(ctx, 'TRIM -15%', trimX + Math.round(tw / 2), y + 21, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      g.trimTap = { x: trimX, y: y, w: tw, h: th, fn: function () { if (window.Expedition && Expedition.trim) Expedition.trim(); } };
      g.nextTap = { x: x, y: y, w: trimX - x - 4, h: h, islandId: tapIsland, act: tapAct };
    } else {
      g.trimTap = null;
      g.nextTap = { x: x, y: y, w: w, h: h, islandId: tapIsland, act: tapAct };
    }
  }

  /* Mobile HUD (portrait 480x~1039 and full-width landscape ~693x320).
     Portrait uses 2x bitmap type so every label stays >= 10 CSS px at 1x DPR. */
  function drawHUDMobile(ctx, g, portrait) {
    var vw = VW(), vh = VH(), P = Viewport.PAL;
    var cx = Math.round(vw / 2);
    var rk = rankFor(g.rep);
    var voy = window.Crew ? Crew.voyage() : null;
    var sosList = window.Crew ? Crew.sosList() : [];
    /* landfall and the optional encounter prompt own the top of the screen with a docked ribbon, so
       the mobile HUD rows stand down while either is open (their hot rects live on the ribbon) */
    var hideTop = !!(window.Expedition && ((Expedition.landfallOpen && Expedition.landfallOpen()) || (Expedition.eventPrompt && Expedition.eventPrompt())));
    if (portrait) {
      var mt = mobileTopMetrics();
      g.hudRight = vw;
      var pPadTop = vh - 238, pDp = document.getElementById('dpad'), pScr = document.getElementById('screen');
      if (pDp && pScr && pDp.style.display !== 'none') {
        var pDr = pDp.getBoundingClientRect(), pSr = pScr.getBoundingClientRect();
        if (pDr.height && pSr.height) pPadTop = Math.round((pDr.top - pSr.top) / (pSr.height / vh)) - 6;
      }
      g.padTop = pPadTop; g.statusBottom = 0;
      if (hideTop) return;
      var topW = Math.max(220, mt.right - 8);
      drawMobileStatus(ctx, g, 8, mt.y, topW, 56);
      var courseY = mt.y + 62;
      drawMobileCourse(ctx, g, 8, courseY, vw - 16, 56, true);
      var cur = courseY + 64;
      if (g.carry) {
        Art.panel(ctx, 8, cur, 464, 46, 'hud');
        ctx.drawImage(Art.PROP['chest' + g.carry.tier].c, 16, cur + 4, 44, 36);
        Art.text(ctx, TIER_NAME[g.carry.tier] + "'S CHEST", 72, cur + 10, { color: 'brass', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'CARRY ABOARD', 460, cur + 18, { color: 'steel', align: 'right', shadow: 'dark' });
        cur += 54;
      }
      if (g.mode === 'sail' && g.sloop.chests.length) {
        var dl = 'DECK: ' + g.sloop.chests.length + ' CHEST' + (g.sloop.chests.length > 1 ? 'S' : '');
        Art.text(ctx, dl, 240, cur, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        cur += 26;
      }
      if (g.mode === 'sail' && window.Arc && Arc.kegs && Arc.kegs() > 0) {
        var kl = "CROW'S NEST: " + (Arc.kegFmt ? Arc.kegFmt(Arc.kegs()) : Arc.kegs()) + ' KEG' + (Arc.kegs() === 1 ? '' : 'S');
        Art.text(ctx, kl, 240, cur, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        cur += 26;
      }
      if (sosList.length) {
        var on = Math.sin(g.time * 8) > 0;
        var sl = Viewport.clipText('[!] CREW SOS  ' + sosList[0].ownerName, 34);
        Art.panel(ctx, 8, cur, 464, 44, 'hud');
        Art.text(ctx, sl, 240, cur + 15, { color: on ? 'red' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
        g.sosTap = { x: 8, y: cur - 6, w: 464, h: 56, owner: sosList[0].mine ? null : sosList[0].owner };
        cur += 52;
      }
      /* toasts: transient 2x lines over the water, never a permanent panel */
      var shown = 0;
      for (var ti = g.toasts.length - 1; ti >= 0 && shown < 2; ti--) {
        var t = g.toasts[ti];
        var a = Math.min(1, t.age < 0.2 ? t.age / 0.2 : Math.max(0, (2.2 - t.age) / 0.5));
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        Art.text(ctx, Viewport.fitText(t.text, 456, 2), 240, cur + shown * 20, { color: Viewport.color(t.color || 'white'), align: 'center', scale: 2, shadow: 'dark' });
        ctx.globalAlpha = 1;
        shown++;
      }
      if (shown) cur += shown * 20 + 8;
      if (window.Expedition && Expedition.drawStatusRow) {
        var srh = Expedition.drawStatusRow(ctx, g, 8, cur, vw - 16, true);
        if (srh) cur += srh + 6;
      }
      g.statusBottom = cur;
      /* one contextual prompt pill above the touch controls, shown only when A has a move */
      if (g.prompt) {
        var plines = Art.wrap(g.prompt, 34).slice(0, 2);
        var maxLw = 0;
        for (var pi = 0; pi < plines.length; pi++) maxLw = Math.max(maxLw, Art.textWidth(plines[pi], 2));
        var pw2 = Math.min(464, Math.max(200, maxLw + 28));
        var px2 = Math.round((vw - pw2) / 2);
        var ph2 = 14 + plines.length * 20;
        var py2 = Math.max(cur, pPadTop - ph2 - 8) + Math.round(Math.sin(g.time * 5) * 1);
        Art.panel(ctx, px2, py2, pw2, ph2, 'hud');
        for (var pj = 0; pj < plines.length; pj++) {
          Art.text(ctx, plines[pj], px2 + Math.round(pw2 / 2), py2 + 9 + pj * 20, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
        }
      }
      if (g.spyView && g.mode === 'sail') {
        ctx.strokeStyle = 'rgba(12,15,18,.82)';
        ctx.lineWidth = 30;
        ctx.strokeRect(0, 0, vw, vh);
        var my = Math.round(vh * 0.45);
        ctx.fillStyle = 'rgba(239,227,198,.35)';
        ctx.fillRect(14, my - 2, 34, 1); ctx.fillRect(vw - 48, my - 2, 34, 1);
        ctx.fillRect(14, my + 2, 34, 1); ctx.fillRect(vw - 48, my + 2, 34, 1);
        var sbw = Math.min(360, vw - 24), sbh = 44, sbx = Math.round((vw - sbw) / 2);
        var sby = Math.max(cur + 8, courseY + 64);
        if (sby + sbh > pPadTop - 12) sby = Math.max(sby, pPadTop - sbh - 12);
        Art.panel(ctx, sbx, sby, sbw, sbh, 'hud');
        Art.text(ctx, 'SPYGLASS ON  -  TAP TO EXIT', Math.round(vw / 2), sby + 15, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        g.spyExitTap = { x: sbx, y: sby, w: sbw, h: sbh, fn: function () { g.spyView = false; try { Chiptune.sfx('ui'); } catch (e) { } } };
      }
      return;
    }

    /* ---- mobile landscape: one compact top strip beside the DOM MAP / SHIP buttons ---- */
    var lmt = mobileTopMetrics();
    g.hudRight = lmt.right;
    var lPadTop = vh, lDp = document.getElementById('dpad'), lScr = document.getElementById('screen');
    if (lDp && lScr && lDp.style.display !== 'none') {
      var lDr = lDp.getBoundingClientRect(), lSr = lScr.getBoundingClientRect();
      if (lDr.height && lSr.height) lPadTop = Math.round((lDr.top - lSr.top) / (lSr.height / vh)) - 4;
    }
    g.padTop = lPadTop; g.statusBottom = 0;
    if (hideTop) return;
    var lsy = Math.max(6, lmt.y);
    var lsw = Math.min(300, Math.max(210, Math.floor((lmt.right - 8) * 0.52)));
    drawMobileStatus(ctx, g, 8, lsy, lsw, 56);
    var lbx = 8 + lsw + 6, lby = lsy, lbw = lmt.right - lbx;
    if (lbw < 176) { lbx = 8; lby = lsy + 62; lbw = vw - 16; }
    drawMobileCourse(ctx, g, lbx, lby, lbw, 56, false);
    var lcur = lby + 64;
    if (g.mode === 'sail' && g.sloop.chests.length) {
      Art.text(ctx, 'DECK: ' + g.sloop.chests.length + ' CHEST' + (g.sloop.chests.length > 1 ? 'S' : ''), 8, lcur, { color: 'brass', shadow: 'dark' });
      lcur += 16;
    }
    if (g.mode === 'sail' && window.Arc && Arc.kegs && Arc.kegs() > 0) {
      Art.text(ctx, "CROW'S NEST: " + (Arc.kegFmt ? Arc.kegFmt(Arc.kegs()) : Arc.kegs()) + ' KEG' + (Arc.kegs() === 1 ? '' : 'S'), 8, lcur, { color: 'brass', shadow: 'dark' });
      lcur += 14;
    }
    if (g.carry) {
      var lcw = Math.min(238, Math.max(170, Math.floor(vw * 0.34)));
      Art.panel(ctx, 8, lcur, lcw, 34, 'hud');
      ctx.drawImage(Art.PROP['chest' + g.carry.tier].c, 12, lcur + 4, 30, 26);
      Art.text(ctx, Viewport.clipText(TIER_NAME[g.carry.tier] + "'S CHEST", Math.floor((lcw - 52) / 12)), 46, lcur + 10, { color: 'brass', scale: 2, shadow: 'dark' });
      lcur += 38;
    }
    if (sosList.length) {
      var lon = Math.sin(g.time * 8) > 0;
      var lsosW = Math.min(300, lsw);
      Art.panel(ctx, 8, lcur, lsosW, 44, 'hud');
      Art.text(ctx, Viewport.clipText('[!] CREW SOS  ' + sosList[0].ownerName, Math.floor((lsosW - 20) / 12)), 8 + Math.round(lsosW / 2), lcur + 15, { color: lon ? 'red' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
      g.sosTap = { x: 8, y: lcur - 4, w: lsosW, h: 52, owner: sosList[0].mine ? null : sosList[0].owner };
      lcur += 48;
    }
    var lshown = 0;
    for (var lt = g.toasts.length - 1; lt >= 0 && lshown < 2; lt--) {
      var ltst = g.toasts[lt];
      var la = Math.min(1, ltst.age < 0.2 ? ltst.age / 0.2 : Math.max(0, (2.2 - ltst.age) / 0.5));
      if (la <= 0) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, la));
      Art.text(ctx, Viewport.fitText(ltst.text, vw - 200, 2), Math.round(vw / 2), lcur + lshown * 20, { color: Viewport.color(ltst.color || 'white'), align: 'center', scale: 2, shadow: 'dark' });
      ctx.globalAlpha = 1;
      lshown++;
    }
    if (lshown) lcur += lshown * 20 + 4;
    if (window.Expedition && Expedition.drawStatusRow) {
      var lsrh = Expedition.drawStatusRow(ctx, g, 8, lcur, Math.max(200, vw - 16 - 68), false);
      if (lsrh) lcur += lsrh + 4;
    }
    g.statusBottom = lcur;
    if (g.prompt) {
      /* prompt lives in the bottom gap between the D-pad and the A/B pad */
      var lGridL = vw - 8, lAb = document.getElementById('abtns');
      if (lAb && lScr) {
        var lAbr = lAb.getBoundingClientRect(), lSr2 = lScr.getBoundingClientRect();
        if (lAbr.width && lSr2.width) lGridL = Math.round((lAbr.left - lSr2.left) / (lSr2.width / vw)) - 4;
      }
      var padR = 8;
      if (lDp && lScr && lDp.style.display !== 'none') {
        var dpr2 = lDp.getBoundingClientRect(), scr2 = lScr.getBoundingClientRect();
        if (dpr2.width && scr2.width) padR = Math.round((dpr2.right - scr2.left) / (scr2.width / vw)) + 6;
      }
      var availW = Math.max(150, lGridL - 8 - padR);
      var lpw = Math.min(380, availW);
      var lpx = Math.max(8, padR + Math.floor((availW - lpw) / 2));
      var lpl = Art.wrap(g.prompt, Math.max(10, Math.floor((lpw - 24) / 12))).slice(0, 2);
      var lph = 14 + lpl.length * 20;
      var lpy = vh - 8 - lph + Math.round(Math.sin(g.time * 5) * 1);
      if (lpy < lcur) lpy = lcur;
      Art.panel(ctx, lpx, lpy, lpw, lph, 'hud');
      for (var lpi = 0; lpi < lpl.length; lpi++) {
        var lline = lpi === 1 && lpl.length === 2 ? Viewport.clipText(lpl[lpi], Math.max(10, Math.floor((lpw - 24) / 12))) : lpl[lpi];
        Art.text(ctx, lline, lpx + Math.round(lpw / 2), lpy + 8 + lpi * 20, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      }
    }
    if (g.spyView && g.mode === 'sail') {
      ctx.strokeStyle = 'rgba(12,15,18,.82)';
      ctx.lineWidth = 30;
      ctx.strokeRect(0, 0, vw, vh);
      ctx.fillStyle = 'rgba(239,227,198,.35)';
      ctx.fillRect(14, 158, 34, 1); ctx.fillRect(vw - 48, 158, 34, 1);
      ctx.fillRect(14, 162, 34, 1); ctx.fillRect(vw - 48, 162, 34, 1);
      var lsbw = Math.min(360, vw - 24), lsbh = 44, lsbx = Math.round((vw - lsbw) / 2);
      var lsby = Math.max(lcur + 8, lsy + 64);
      if (lsby + lsbh > lPadTop - 12) lsby = Math.max(lsy + 64, lPadTop - lsbh - 12);
      Art.panel(ctx, lsbx, lsby, lsbw, lsbh, 'hud');
      Art.text(ctx, 'SPYGLASS ON  -  TAP TO EXIT', Math.round(vw / 2), lsby + 15, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      g.spyExitTap = { x: lsbx, y: lsby, w: lsbw, h: lsbh, fn: function () { g.spyView = false; try { Chiptune.sfx('ui'); } catch (e) { } } };
    }
  }

  /* ---------------------------------------------------------------- mobile chart & dialogue */
  function uiMobBtn(ctx, label, x, y, w, h, on, col) {
    var P = Viewport.PAL;
    Art.panel(ctx, x, y, w, h, 'hud');
    if (on) {
      ctx.fillStyle = P.brass;
      ctx.fillRect(x + 1, y + 1, w - 2, 2); ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
      ctx.fillRect(x + 1, y + 1, 2, h - 2); ctx.fillRect(x + w - 3, y + 1, 2, h - 2);
    }
    var chars = Math.max(4, Math.floor((w - 16) / 12));
    Art.text(ctx, Viewport.clipText(label, chars), x + w / 2, y + Math.round((h - 14) / 2), {
      color: col || (on ? 'brass' : 'bone'), align: 'center', scale: 2, shadow: 'dark'
    });
  }
  /* Buffer pixels needed for a 48 CSS px touch target on the live canvas. */
  function bufTapPx(axis, css) {
    var s = 1;
    try {
      var r = document.getElementById('screen').getBoundingClientRect();
      if (r && r.width && r.height) s = axis === 'y' ? r.height / VH() : r.width / VW();
    } catch (e) { }
    return Math.ceil((css || 48) / Math.max(0.2, s));
  }
  function drawMapMobile(ctx, g) {
    var vw = VW(), vh = VH(), port = Viewport.portrait, hot = [], P = Viewport.PAL;
    pixelSea(ctx, g.time);
    ctx.fillStyle = 'rgba(6,12,16,.80)';
    ctx.fillRect(0, 0, vw, vh);
    var sosList = window.Crew ? Crew.sosList() : [];
    var vv = window.Crew ? Crew.voyage() : null;
    var sosN = sosList.length;
    var vtxt = sosN ? 'SOS ' + sosN : vv ? (vv.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(vv))) : 'SIGN VOYAGE';
    var saf = (Viewport.safe) || { top: 0, right: 0, bottom: 0, left: 0 };
    if (port) {
      var safeB = saf.bottom || 0;
      /* Footer controls anchor to the real buffer height minus the home-indicator inset;
         the close plate is also pinned to the top right so a way out always exists. */
      var closeH = Math.max(70, bufTapPx('y', 48)), closeY = vh - closeH - 10 - safeB;
      var topH = Math.min(64, Math.max(56, bufTapPx('y', 48))), topW = 84;
      uiMobBtn(ctx, 'CLOSE', vw - 8 - topW, 6, topW, topH, true);
      hot.push({ x: vw - 8 - topW, y: 6, w: topW, h: topH, act: 'close' });
      Art.panel(ctx, 8, 76, 464, 60, 'hud');
      Art.text(ctx, "SHIP'S CHART & QUESTS", 20, 82, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'GOLD ' + g.gold + '  HOARD ' + (g.hoard || 0), 20, 108, { color: 'steel', scale: 2, shadow: 'dark' });
      if (window.Emissary && Emissary.active && Emissary.active()) {
        Art.text(ctx, Viewport.clipText('EMISSARY ' + Emissary.roman(Emissary.grade()) + ' X' + Emissary.mult().toFixed(2), 32), 460, 108, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
      }
      var hasSos = g.mapTab === 0 && sosList.length > 0;
      var cy0 = hasSos ? 210 : 146;
      if (hasSos) {
        var on = Math.sin(g.time * 8) > 0;
        Art.panel(ctx, 8, 146, 464, 44, 'hud');
        ctx.fillStyle = on ? 'rgba(164,44,44,.55)' : 'rgba(90,20,20,.35)';
        ctx.fillRect(12, 150, 456, 36);
        Art.text(ctx, Viewport.clipText('CREW SOS  ' + sosList[0].ownerName, 34), 240, 161, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      }
      /* Short screens (V.h < 1040, e.g. 375x667 / 360x640): the chart scales down to fit
         between the top close plate and the bottom footer, and the optional NEXT GOAL card
         drops to its own page row instead of overlapping the tabs. */
      var compact = vh < 1040;
      var voyH = 78, voyY = closeY - 8 - voyH;
      var tabsH = Math.max(56, Math.min(66, bufTapPx('y', 48))), tabsY = voyY - 8 - tabsH;
      var infoH = g.mapTab === 0 ? 84 : 44;
      var maxChart = tabsY - cy0 - infoH - 24;
      var chartSize = Math.max(140, Math.min(456, maxChart));
      Art.panel(ctx, 8, cy0 - 8, 464, chartSize + 16, 'hud');
      if (g.mapTab === 0) {
        drawChartView(ctx, g, 12, cy0, 456, chartSize, hot);
        /* frame label + one compact hint line under the live chart */
        var sloopNameM = (g.currentIsland && cleanIslandName(g.currentIsland.name)) || 'AT SEA';
        var infoY = cy0 + chartSize + 16;
        var realm = 'OPEN SEA', near = null, nd = 1e9;
        World.islands.forEach(function (is) {
          if (is.decor) return;
          var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
          if (dd < nd) { nd = dd; near = is; }
        });
        if (near && nd < 720) realm = (World.REGION_NAME && World.REGION_NAME[near.region]) || realm;
        Art.panel(ctx, 8, infoY, 464, infoH, 'hud');
        Art.text(ctx, 'SLOOP ' + Viewport.clipText(sloopNameM, Math.max(6, Math.floor((440 - realm.length * 12 - 12) / 12) - 6)), 20, infoY + 10, { color: 'bone', scale: 2, shadow: 'dark' });
        Art.text(ctx, realm, 460, infoY + 10, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.hint('DRAG PAN  PINCH / +/- ZOOM', 'DRAG TO PAN   PINCH TO ZOOM'), 240, infoY + 46, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        /* spare height under the info card carries the next goal on tall screens;
           short screens hide it (no dead space, no overlap with the tab row). */
        if (!compact && tabsY - (infoY + infoH) >= 76) {
          var goalM = nextGoalInfo(g);
          var gy0 = infoY + infoH + 8;
          Art.panel(ctx, 8, gy0, 464, 60, 'hud');
          Art.text(ctx, 'NEXT GOAL', 20, gy0 + 9, { color: 'brass', scale: 2, shadow: 'dark' });
          Art.text(ctx, Viewport.fitText(goalM.text, 440, 2), 20, gy0 + 33, { color: 'bone', scale: 2, shadow: 'dark' });
        } else if (compact && tabsY - (infoY + infoH) >= 40) {
          var goalC = nextGoalInfo(g);
          Art.text(ctx, Viewport.fitText('NEXT: ' + goalC.text, 444, 2), 240, infoY + infoH + 12, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        }
      } else {
        g.chartRect = null; g.chartMap = null; g.chartBtns = [];
        var map = g.maps[g.mapTab - 1];
        if (map) {
          if (!map.canvas) UI.bakeMap(map);
          var mapH = Math.min(430, chartSize - 14), mapW = Math.min(456, Math.round(mapH * 456 / 430));
          if (map.canvas) ctx.drawImage(map.canvas, 12 + Math.floor((456 - mapW) / 2), cy0 + 8, mapW, mapH);
        } else {
          Art.text(ctx, 'NO MAP IN THIS SLOT', 240, cy0 + Math.round(chartSize / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        }
        if (map) {
          Art.panel(ctx, 8, cy0 + chartSize + 16, 464, 44, 'hud');
          Art.text(ctx, Viewport.fitText((map.islandName || 'UNCHARTED') + '  ' + (map.label || ''), 440, 2), 240, cy0 + chartSize + 30, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        }
      }
      var tabs = [{ idx: 0, label: 'CHART' }];
      for (var ti = 1; ti < g.maps.length + 1 && tabs.length < 4; ti++) tabs.push({ idx: ti, label: 'MAP ' + ti });
      var n = tabs.length, tw = Math.floor((464 - (n - 1) * 6) / n);
      for (var t = 0; t < n; t++) {
        var tx = 8 + t * (tw + 6), sel = g.mapTab === tabs[t].idx;
        uiMobBtn(ctx, tabs[t].label, tx, tabsY, tw, tabsH, sel);
        hot.push({ x: tx, y: tabsY, w: tw, h: tabsH, act: 'tab', index: tabs[t].idx });
      }
      Art.panel(ctx, 8, voyY, 464, voyH, 'hud');
      uiMobBtn(ctx, ((sosN || vv) ? 'VOYAGE ' + vtxt : 'SIGN VOYAGE'), 16, voyY + 6, 218, 66, false, 'brass');
      uiMobBtn(ctx, 'CREW ' + (g.hoard || 0) + 'G', 244, voyY + 6, 220, 66, false, 'brass');
      hot.push({ x: 16, y: voyY + 6, w: 218, h: 66, act: 'voyage' });
      hot.push({ x: 244, y: voyY + 6, w: 220, h: 66, act: 'crew' });
      uiMobBtn(ctx, 'CLOSE CHART', 8, closeY, 464, closeH, true);
      hot.push({ x: 8, y: closeY, w: 464, h: closeH, act: 'close' });
      var popM = g.mapTab === 0 && g.mapPopup ? World.islandById(g.mapPopup) : null;
      if (popM) { var popHotM = []; drawIslandPopup(ctx, g, popM, popHotM); return popHotM; }
      return hot;
    }
    /* landscape 693 x 320: chart on the left, tabs and actions on the right;
       the persistent top close plate lives in the free strip right of the header. */
    var safeBL = saf.bottom || 0;
    var closeLH = Math.max(40, Math.min(48, bufTapPx('y', 48)));
    var closeLY = vh - safeBL - 8 - closeLH;
    var topWL = 84, topHL = Math.max(40, Math.min(48, bufTapPx('y', 48)));
    var topXL = vw - 8 - topWL;
    Art.panel(ctx, 8, 4, Math.min(vw - 194, topXL - 16), 38, 'hud');
    Art.text(ctx, "SHIP'S CHART", 18, 14, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'GOLD ' + g.gold + '  HOARD ' + (g.hoard || 0), Math.min(vw - 204, topXL - 26), 14, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    uiMobBtn(ctx, 'CLOSE', topXL, 2, topWL, topHL, true);
    hot.push({ x: topXL, y: 2, w: topWL, h: topHL, act: 'close' });
    Art.panel(ctx, 8, 46, 268, 268, 'hud');
    if (sosList.length && g.mapTab === 0) {
      var onL = Math.sin(g.time * 8) > 0;
      Art.text(ctx, Viewport.clipText('SOS ' + sosList[0].ownerName, 18), 264, 52, { color: onL ? 'red' : 'brass', align: 'right', scale: 2, shadow: 'dark' });
    }
    if (g.mapTab === 0) {
      drawChartView(ctx, g, 14, 54, 256, 256, hot);
    } else {
      g.chartRect = null; g.chartMap = null; g.chartBtns = [];
      var mapL = g.maps[g.mapTab - 1];
      Art.panel(ctx, 12, 52, 260, 256, 'dark');
      if (mapL) {
        if (!mapL.canvas) UI.bakeMap(mapL);
        if (mapL.canvas) ctx.drawImage(mapL.canvas, 16, 60, 252, 238);
      } else Art.text(ctx, 'NO MAP', 240, 170, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    }
    var rx = 284, rw = vw - rx - 8;
    var tabsL = [{ idx: 0, label: 'CHART' }];
    for (var tiL = 1; tiL < g.maps.length + 1 && tabsL.length < 4; tiL++) tabsL.push({ idx: tiL, label: 'MAP ' + tiL });
    var nL = tabsL.length, twL = Math.floor((rw - (nL - 1) * 6) / nL);
    for (var tL = 0; tL < nL; tL++) {
      var txL = rx + tL * (twL + 6), selL = g.mapTab === tabsL[tL].idx;
      uiMobBtn(ctx, tabsL[tL].label, txL, 48, twL, 40, selL);
      hot.push({ x: txL, y: 48, w: twL, h: 40, act: 'tab', index: tabsL[tL].idx });
    }
    var b1w = Math.floor((rw - 6) / 2);
    var btnLY = closeLY - 6 - 44;
    var infoHL = Math.max(100, btnLY - 8 - 94);
    Art.panel(ctx, rx, 94, rw, infoHL, 'hud');
    if (g.mapTab === 0) {
      var realmL = 'OPEN SEA', nearL = null, ndL = 1e9;
      World.islands.forEach(function (is) {
        if (is.decor) return;
        var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
        if (dd < ndL) { ndL = dd; nearL = is; }
      });
      if (nearL && ndL < 720) realmL = (World.REGION_NAME && World.REGION_NAME[nearL.region]) || realmL;
      var sloopNameL = (g.currentIsland && cleanIslandName(g.currentIsland.name)) || 'AT SEA';
      /* the ship line gets whatever the realm name leaves free, so the two never touch */
      var shipMaxL = Math.max(6, Math.floor((rw - 24 - realmL.length * 12 - 12) / 12) - 5);
      Art.text(ctx, 'SLOOP ' + Viewport.clipText(sloopNameL, shipMaxL), rx + 12, 102, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, realmL, rx + rw - 12, 102, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'PERSONAL ' + g.gold, rx + 12, 126, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'HOARD ' + (g.hoard || 0), rx + rw - 12, 126, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'TAP ISLE: PREVIEW', rx + 12, 150, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'DRAG PAN  PINCH ZOOM', rx + 12, 174, { color: 'steel', scale: 2, shadow: 'dark' });
      if (sosN) Art.text(ctx, 'CREW SOS ' + sosN + ' - SEE VOYAGE', rx + 12, 198, { color: 'red', scale: 2, shadow: 'dark' });
      else Art.text(ctx, 'SAIL TO IN PREVIEW', rx + 12, 198, { color: 'brass', scale: 2, shadow: 'dark' });
    } else {
      var mL = g.maps[g.mapTab - 1];
      Art.text(ctx, Viewport.clipText(mL ? (mL.islandName || 'UNCHARTED') : 'NO MAP', 28), rx + 12, 104, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, mL ? ((mL.label || '') + '  ' + (TIER_NAME[mL.tier] || '')) : '', rx + 12, 132, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, mL ? (mL.dug ? 'DONE' : mL.found ? 'X FOUND' : 'DIG') : '', rx + 12, 162, { color: mL && mL.dug ? 'green' : mL && mL.found ? 'brass' : 'steel', scale: 2, shadow: 'dark' });
    }
    uiMobBtn(ctx, ((sosN || vv) ? 'VOYAGE ' + vtxt : 'SIGN VOYAGE'), rx, btnLY, b1w, 44, false, 'brass');
    uiMobBtn(ctx, 'CREW ' + (g.hoard || 0) + 'G', rx + b1w + 6, btnLY, rw - b1w - 6, 44, false, 'brass');
    hot.push({ x: rx, y: btnLY, w: b1w, h: 44, act: 'voyage' });
    hot.push({ x: rx + b1w + 6, y: btnLY, w: rw - b1w - 6, h: 44, act: 'crew' });
    uiMobBtn(ctx, 'CLOSE CHART', rx, closeLY, rw, closeLH, true);
    hot.push({ x: rx, y: closeLY, w: rw, h: closeLH, act: 'close' });
    var popL = g.mapTab === 0 && g.mapPopup ? World.islandById(g.mapPopup) : null;
    if (popL) { var popHotL = []; drawIslandPopup(ctx, g, popL, popHotL); return popHotL; }
    return hot;
  }
  function drawDialogueMobile(ctx, g) {
    var d = g.dialog; if (!d) return;
    var vw = VW(), vh = VH(), port = Viewport.portrait, P = Viewport.PAL;
    var rkey = (window.Portraits && Portraits.rasterKeyForDialog) ? Portraits.rasterKeyForDialog(d) : null;
    var por = (d.portrait && Art.npc.portrait[d.portrait]) || null;
    var hasRaster = !!(rkey && window.Portraits && Portraits.rasterImg && Portraits.rasterImg(rkey));
    var full = d.lines[d.idx] || '';
    var shown = full.slice(0, Math.floor(d.chars));
    var blink = Math.sin(g.time * 6) > 0;
    if (port) {
      var py = Math.round(vh - 456), ph = 206;
      Art.panel(ctx, 8, py, 464, ph, 'hud');
      var tx = 20, hasPic = false;
      if (hasRaster && Portraits.drawRaster(ctx, rkey, 16, py + 12, 100, 102)) { tx = 126; hasPic = true; }
      else if (por) {
        ctx.fillStyle = P.ink; ctx.fillRect(18, py + 14, 96, 96);
        ctx.fillStyle = P.brassDk; ctx.fillRect(20, py + 16, 92, 2);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(por, 24, py + 20, 84, 84);
        tx = 126; hasPic = true;
      }
      Art.text(ctx, Viewport.clipText(d.name || 'PIRATE', hasPic ? 26 : 34), tx, py + 12, { color: 'brass', scale: 2, shadow: 'dark' });
      ctx.fillStyle = P.brassDk; ctx.fillRect(tx, py + 34, 464 - tx - 16, 1);
      var chars = hasPic ? 26 : 34;
      var lines = Art.wrap(shown, chars);
      for (var i = 0; i < lines.length && i < 5; i++) {
        Art.text(ctx, lines[i], tx, py + 44 + i * 22, { color: 'bone', scale: 2, shadow: 'dark' });
      }
      if (d.chars >= full.length && blink) Art.text(ctx, '[A] CONTINUE', 458, py + ph - 28, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
    } else {
      var ly = vh - 116, lh = 108;
      Art.panel(ctx, 8, ly, vw - 16, lh, 'hud');
      var lx = 20;
      if (hasRaster && Portraits.drawRaster(ctx, rkey, 14, ly + 8, 84, 92)) lx = 104;
      else if (por) {
        ctx.fillStyle = P.ink; ctx.fillRect(18, ly + 14, 76, 76);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(por, 22, ly + 18, 68, 68);
        lx = 104;
      }
      Art.text(ctx, Viewport.clipText(d.name || 'PIRATE', 20), lx, ly + 8, { color: 'brass', scale: 2, shadow: 'dark' });
      var charsL = Math.floor((vw - lx - 26) / 12);
      var linesL = Art.wrap(shown, charsL);
      for (var j = 0; j < linesL.length && j < 3; j++) {
        Art.text(ctx, linesL[j], lx, ly + 32 + j * 21, { color: 'bone', scale: 2, shadow: 'dark' });
      }
      if (d.chars >= full.length && blink) Art.text(ctx, '[A]', vw - 18, ly + lh - 24, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
    }
  }

  /* ================================================================ v163 helpers: wind label, NEXT goal, chart viewport */
  function windRelation(g) {
    var rel = g && g.windRel ? g.windRel : 'crosswind';
    if (rel === 'tailwind') return { key: rel, text: g.tailwind ? 'TAILWIND +25%' : 'TAILWIND', short: 'TAILWIND', color: g.tailwind ? 'brass' : 'bone' };
    if (rel === 'headwind') return { key: rel, text: g.headwind ? 'HEADWIND -18%' : 'HEADWIND', short: 'HEADWIND', color: 'red' };
    return { key: 'crosswind', text: 'CROSSWIND', short: 'CROSSWIND', color: 'steel' };
  }
  /* One source of truth for the NEXT banner text and what tapping the banner does. */
  function nextGoalInfo(g) {
    var info = { text: '', act: 'map', islandId: null };
    var casting = window.Intro && Intro.castoffActive && Intro.castoffActive();
    var atSeadog = !!(window.Arc && Arc.atSeadog && Arc.atSeadog(g));
    var calmOpening = !window.Arc || !Arc.introCalm || Arc.introCalm();
    if (casting || (calmOpening && !atSeadog)) {
      info.text = 'SAIL TO THE GLORIOUS SEA DOG TAVERN'; info.act = 'chart'; info.islandId = 'seadog';
      return info;
    }
    var gv = window.Crew ? Crew.voyage() : null;
    if (gv) {
      if (gv.status === 'under_attack') { info.text = 'MAN THE CANNONS'; info.act = 'battle'; return info; }
      if (gv.status === 'landfall') { info.text = 'LAND AT ' + cleanIslandName(gv.toName); info.act = 'chart'; info.islandId = gv.voyageDest || gv.to; return info; }
      if (gv.status !== 'done') { info.text = 'WATCH THE DECK - ' + Crew.fmtMs(Crew.timeLeft(gv)); info.act = 'deck'; return info; }
    }
    var open = (g.maps || []).filter(function (m) { return !m.dug; })[0];
    if (open) { info.text = 'SAIL TO ' + cleanIslandName(open.islandName); info.act = 'course'; info.islandId = open.island; return info; }
    if (gv && gv.status === 'done') { info.text = 'ENTER A TAVERN - ASK FOR A RUMOR'; return info; }
    var rk = rankFor(g.rep);
    info.text = rk.next ? 'EARN ' + (rk.next.xp - g.rep) + ' REP FOR ' + rk.next.name : 'ENTER A TAVERN - ASK FOR A RUMOR';
    return info;
  }

  /* ================================================================ Find Isle search (DOM, so phones get a real keyboard) */
  function openIsleFind(g) {
    var box = document.getElementById('isleFind');
    if (!box) {
      box = document.createElement('div');
      box.id = 'isleFind';
      box.innerHTML = '<div class="ifbox" role="dialog" aria-modal="true" aria-label="Find an island">' +
        '<div class="ifhd"><span>FIND ISLE</span><button type="button" class="ifb" id="ifClose">CLOSE</button></div>' +
        '<div class="ifbd"><input id="ifInput" type="text" placeholder="TYPE AN ISLAND NAME" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="30">' +
        '<div id="ifList"></div></div></div>';
      document.body.appendChild(box);
      var inp = box.querySelector('#ifInput');
      inp.addEventListener('input', function () { renderIsleFind(); });
      box.querySelector('#ifClose').addEventListener('click', closeIsleFind);
      box.addEventListener('click', function (e) { if (e.target === box) closeIsleFind(); });
      box.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') closeIsleFind(); });
    }
    box._g = g;
    box.querySelector('#ifInput').value = '';
    box.classList.add('on');
    renderIsleFind();
    setTimeout(function () { var i = box.querySelector('#ifInput'); if (i && box.classList.contains('on')) i.focus(); }, 60);
  }
  function closeIsleFind() {
    var box = document.getElementById('isleFind');
    if (box) { box.classList.remove('on'); var i = box.querySelector('#ifInput'); if (i) i.blur(); }
  }
  function renderIsleFind() {
    var box = document.getElementById('isleFind');
    if (!box) return;
    var q = box.querySelector('#ifInput').value.trim().toUpperCase();
    var list = box.querySelector('#ifList');
    var all = (window.World ? World.islands : []).filter(function (is) { return !is.decor && is.parts && is.parts[0]; })
      .map(function (is) { return { id: is.id, name: cleanIslandName(is.name).toUpperCase(), kind: is.kind }; });
    var hits = all.filter(function (a) { return !q || a.name.indexOf(q) >= 0; });
    hits.sort(function (a, b) {
      var pa = a.name.indexOf(q) === 0 ? 0 : 1, pb = b.name.indexOf(q) === 0 ? 0 : 1;
      var oa = (a.kind === 'outpost' || a.kind === 'hideout') ? 0 : 1, ob = (b.kind === 'outpost' || b.kind === 'hideout') ? 0 : 1;
      return pa - pb || oa - ob || (a.name < b.name ? -1 : 1);
    });
    var total = hits.length;
    hits = hits.slice(0, 7);
    list.innerHTML = '';
    hits.forEach(function (h) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ifrow'; b.textContent = h.name + ((h.kind === 'outpost' || h.kind === 'hideout') ? '  (OUTPOST)' : '');
      b.addEventListener('click', function () {
        var gg = box._g || (window.Game && Game.g);
        closeIsleFind();
        if (gg) { gg._chartSnap = false; chartFocus(gg, h.id, 2.6); }
        if (window.Chiptune) Chiptune.sfx('ui');
      });
      list.appendChild(b);
    });
    var note = document.createElement('div');
    note.className = 'ifnote';
    note.textContent = total === 0 ? 'NO ISLAND BY THAT NAME' : total > hits.length ? 'SHOWING ' + hits.length + ' OF ' + total + ' - TYPE MORE LETTERS' : total + ' FOUND';
    list.appendChild(note);
  }

  function chartClamp(g) {
    var cv = g.chartView;
    if (!cv) {
      /* open the chart framed on the sloop's home waters, not a tiny whole-world overview */
      var sx = 0.5, sy = 0.5;
      if (g && g.sloop && window.World && World.SIZE) { sx = g.sloop.x / World.SIZE; sy = g.sloop.y / World.SIZE; }
      cv = g.chartView = { cx: sx, cy: sy, zoom: 1.75 };
    }
    cv.zoom = Math.max(1, Math.min(3.6, +cv.zoom || 1));
    /* The chart covers its whole frame at every zoom. On a wide frame the square world is scaled
       to the frame width (or height), so the clamp keeps the view inside the world on both axes. */
    var r = g && g.chartRect, base = (r && r.w && r.h) ? Math.max(r.w, r.h) : 0;
    var hx = base ? r.w / (2 * base * cv.zoom) : 0.5 / cv.zoom;
    var hy = base ? r.h / (2 * base * cv.zoom) : 0.5 / cv.zoom;
    cv.cx = hx >= 0.5 ? 0.5 : Math.max(hx, Math.min(1 - hx, +cv.cx || 0.5));
    cv.cy = hy >= 0.5 ? 0.5 : Math.max(hy, Math.min(1 - hy, +cv.cy || 0.5));
    return cv;
  }
  function chartFocus(g, islandId, zoom) {
    var cv = g.chartView || (g.chartView = { cx: 0.5, cy: 0.5, zoom: 1 });
    g.chartFollow = false;
    g.mapSel = islandId || null;
    g.mapPopup = islandId || null;
    var is = islandId && window.World ? World.islandById(islandId) : null;
    if (is && is.parts && is.parts[0]) {
      cv.zoom = Math.max(1, Math.min(3.6, zoom || 1.7));
      cv.cx = is.parts[0].x / World.SIZE; cv.cy = is.parts[0].y / World.SIZE;
      ensureIslandMeta(is);
    }
    chartClamp(g);
  }
  function chartPanBy(g, dx, dy) {
    var r = g.chartRect; if (!r || !r.w) return;
    g.chartFollow = false;
    var cv = chartClamp(g);
    var base = Math.max(r.w, r.h || r.w);
    cv.cx -= dx / (base * cv.zoom);
    cv.cy -= dy / (base * cv.zoom);
    chartClamp(g);
  }
  function chartZoomStep(g, factor, sx, sy) {
    var r = g.chartRect, cv = chartClamp(g);
    var oldZ = cv.zoom;
    var newZ = Math.max(1, Math.min(3.6, oldZ * (factor || 1)));
    if (Math.abs(newZ - oldZ) < 0.0001) return;
    if (r && sx !== undefined && sy !== undefined) {
      var base = Math.max(r.w, r.h || r.w);
      var ox = (sx - (r.x + r.w / 2)) / (base * oldZ);
      var oy = (sy - (r.y + r.h / 2)) / (base * oldZ);
      cv.cx = cv.cx + ox - ox * oldZ / newZ;
      cv.cy = cv.cy + oy - oy * oldZ / newZ;
    }
    cv.zoom = newZ;
    if (newZ <= 1.001) { cv.cx = 0.5; cv.cy = 0.5; cv.zoom = 1; }
    chartClamp(g);
  }
  function cleanIslandName(name) {
    if (window.World && World.cleanName) return World.cleanName(name);
    return String(name || 'ISLAND').replace(/\s*\([A-Z]-\d+\)\s*$/, '').trim();
  }
  /* Chart artwork is deliberately larger than true world scale so each painted isle reads at a glance.
     The size grows with chart zoom, but stays compact enough for clustered archipelagos. */
  function chartArtDims(is, baseSize, zoom) {
    var mapScale = (baseSize || 232) >= 360 ? 1.8 : 1.0;
    var z = Math.pow(Math.max(1, zoom || 1), 0.55);
    var base = (is.kind === 'outpost' || is.kind === 'hideout') ? 15
      : is.kind === 'fort' ? 13.5
      : is.tier >= 3 ? 14
      : is.kind === 'seaport' ? 11
      : is.tier === 2 ? 11.5 : 9.5;
    var w = Math.max(7, Math.round(base * mapScale * z));
    var h = Math.max(4, Math.round(w * (is.h || 1) / Math.max(1, is.w || 1)));
    return World.bucketArtDims ? World.bucketArtDims(w, h) : { w: w, h: h };
  }
  function chartIslandAt(mx, my) {
    var g = window.Game && Game.g; if (!g) return null;
    var m = g.chartMap; if (!m) return null;
    var best = null, bestScore = 1e9, near = null, nearScore = 1e9;
    /* 44 CSS px minimum tap target, measured from the live canvas rect */
    var cssScale = 1;
    try {
      var cv = document.getElementById('screen'), br = cv && cv.getBoundingClientRect();
      if (br && br.width) cssScale = br.width / Math.max(1, VW());
    } catch (e) { }
    var need = Math.max(18, Math.ceil(44 / Math.max(0.2, cssScale)));
    World.islands.forEach(function (is) {
      if (is.decor) return;
      var cx = m.vx + (is.parts[0].x / World.SIZE) * m.vs;
      var cy = m.vy + (is.parts[0].y / World.SIZE) * m.vs;
      if (cx < m.x - need || cx > m.x + m.w + need || cy < m.y - need || cy > m.y + m.h + need) return;
      var d = chartArtDims(is, m.baseSize || m.size, m.zoom || 1);
      var bias = is.kind === 'outpost' ? 2 : (is.kind === 'seaport' || is.kind === 'fort' || is.kind === 'hideout') ? 1 : 0;
      if (mx >= cx - d.w / 2 && mx <= cx + d.w / 2 && my >= cy - d.h / 2 && my <= cy + d.h / 2) {
        var score = Math.hypot(mx - cx, my - cy) - bias;
        if (score < bestScore) { bestScore = score; best = is; }
      }
      var tw = Math.max(d.w, need), th = Math.max(d.h, need);
      if (mx >= cx - tw / 2 && mx <= cx + tw / 2 && my >= cy - th / 2 && my <= cy + th / 2) {
        var score2 = Math.hypot(mx - cx, my - cy) - bias;
        if (score2 < nearScore) { nearScore = score2; near = is; }
      }
    });
    return best || near;
  }
  function confirmChartSel(g) {
    g = g || (window.Game && Game.g); if (!g || !g.mapSel) return false;
    var ok = !!(window.Expedition && Expedition.startCourse && Expedition.startCourse(g.mapSel));
    if (ok) { g.mapPopup = null; g.mapSel = null; }
    return ok;
  }
  function closeChartPopup(g) {
    g = g || (window.Game && Game.g); if (!g) return false;
    g.mapPopup = null; g.mapSel = null;
    return true;
  }
  /* Tap an island: select it and open its preview popup. Sail To lives in the popup. */
  function chartTap(mx, my, g) {
    g = g || (window.Game && Game.g); if (!g) return false;
    var isl = chartIslandAt(mx, my);
    if (!isl) {
      if (g.mapSel || g.mapPopup) { g.mapSel = null; g.mapPopup = null; if (window.Chiptune) Chiptune.sfx('ui'); }
      return false;
    }
    g.chartFollow = false;
    g.mapSel = isl.id; g.mapPopup = isl.id;
    ensureIslandMeta(isl);
    if (window.Chiptune) Chiptune.sfx('ui');
    return true;
  }
  function drawChartFrame(ctx, x, y, w, h) {
    if (h === undefined) h = w;
    ctx.save();
    ctx.fillStyle = 'rgba(20,16,13,.92)';
    ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
    ctx.fillStyle = 'rgba(164,44,44,.58)';
    ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
    ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
    ctx.fillStyle = '#d4a84f';
    [[x + 2, y + 2], [x + w - 8, y + 2], [x + 2, y + h - 8], [x + w - 8, y + h - 8]].forEach(function (c) {
      ctx.fillRect(c[0], c[1], 6, 2); ctx.fillRect(c[0], c[1], 2, 6);
    });
    ctx.restore();
  }
  function chartShroud(ctx, x, y, w, h) { drawChartFrame(ctx, x, y, w, h); }
  /* Smooth chart camera: chartView holds the target; the drawn camera eases toward it. */
  function chartMotionView(g, cv) {
    var now = (g && g.time) || 0;
    var m = g._chartMotion;
    if (!m || m.view !== cv) {
      m = g._chartMotion = { view: cv, cx: cv.cx, cy: cv.cy, zoom: cv.zoom, t: now };
      return m;
    }
    var dt = Math.max(0, Math.min(0.05, now - m.t));
    m.t = now;
    if (g._chartSnap) { m.cx = cv.cx; m.cy = cv.cy; m.zoom = cv.zoom; g._chartSnap = false; return m; }
    var k = 1 - Math.exp(-dt * 20);
    m.cx += (cv.cx - m.cx) * k;
    m.cy += (cv.cy - m.cy) * k;
    m.zoom += (cv.zoom - m.zoom) * k;
    if (Math.abs(cv.cx - m.cx) < 0.0004) m.cx = cv.cx;
    if (Math.abs(cv.cy - m.cy) < 0.0004) m.cy = cv.cy;
    if (Math.abs(cv.zoom - m.zoom) < 0.0004) m.zoom = cv.zoom;
    return m;
  }
  /* The live Sea Chart viewport: clip to the frame, draw the panned/zoomed chart through a virtual rect (so
     labels, route, sloop marker and trail fx all transform together), then selection trim and zoom keys. */
  /* Frame the live chart on the sailing sloop and its destination, and keep it in view while
     the voyage runs. Dragging the chart or tapping an island turns the follow off. */
  function chartStartFollow(g) {
    if (!g) return;
    var on = !!(window.Expedition && Expedition.sailing && Expedition.sailing());
    g.chartFollow = on;
    if (on && g.sloop && window.World && World.SIZE) {
      g.chartView = { cx: g.sloop.x / World.SIZE, cy: g.sloop.y / World.SIZE, zoom: 1.35 };
      g._chartSnap = true;
    }
  }
  function drawChartView(ctx, g, x, y, w, h, hot) {
    /* legacy square call: drawChartView(ctx, g, x, y, size, hot) */
    if (typeof h !== 'number') { hot = h; h = w; }
    var vf = (window.Expedition && Expedition.sailing && Expedition.sailing()) ? Crew.voyage() : null;
    if (vf && g.chartFollow) {
      var cf = g.chartView || (g.chartView = { cx: 0.5, cy: 0.5, zoom: 1.35 });
      var tx = g.sloop.x / World.SIZE, ty = g.sloop.y / World.SIZE;
      if (vf.destPoint) { tx = (tx + vf.destPoint.x / World.SIZE) / 2; ty = (ty + vf.destPoint.y / World.SIZE) / 2; }
      cf.cx = tx; cf.cy = ty;
    } else if (!vf && g.chartFollow) g.chartFollow = false;
    var cv = chartClamp(g);
    var mv = chartMotionView(g, cv);
    /* The live chart fills the whole frame rect: the square world is scaled to the longer side
       so the sea always reaches every edge, and the shorter side crops the view. */
    var dim = Math.min(w, h), base = Math.max(w, h);
    g.chartRect = { x: x, y: y, w: w, h: h };
    var vs = base * mv.zoom;
    var vx = x + w / 2 - mv.cx * vs, vy = y + h / 2 - mv.cy * vs;
    g.chartMap = { vx: vx, vy: vy, vs: vs, size: dim, baseSize: dim, zoom: mv.zoom, x: x, y: y, w: w, h: h };
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#071c2b'; ctx.fillRect(x, y, w, h);
    UI.drawChart(ctx, g, vx, vy, vs, { zoom: mv.zoom, baseSize: dim, letters: false, shroud: false, labelScale: (window.Viewport && Viewport.portrait && dim >= 380) ? 2 : 1, clip: { x: x, y: y, w: w, h: h } });
    if (window.Expedition) Expedition.drawRouteOnChart(ctx, g, vx, vy, vs);
    if (g.mapSel) {
      var isl = World.islandById(g.mapSel);
      if (isl) {
        var ix = Math.round(vx + (isl.parts[0].x / World.SIZE) * vs), iy = Math.round(vy + (isl.parts[0].y / World.SIZE) * vs);
        var ad = chartArtDims(isl, dim, mv.zoom);
        var halfW = Math.max(9, Math.round(ad.w / 2) + 4), halfH = Math.max(7, Math.round(ad.h / 2) + 4);
        var on = Math.sin((g.time || 0) * 6) > -0.2;
        ctx.fillStyle = 'rgba(12,16,20,.82)';
        ctx.fillRect(ix - halfW - 1, iy - halfH - 1, 7, 2); ctx.fillRect(ix - halfW - 1, iy - halfH - 1, 2, 7);
        ctx.fillRect(ix + halfW - 5, iy - halfH - 1, 7, 2); ctx.fillRect(ix + halfW, iy - halfH - 1, 2, 7);
        ctx.fillRect(ix - halfW - 1, iy + halfH, 7, 2); ctx.fillRect(ix - halfW - 1, iy + halfH - 5, 2, 7);
        ctx.fillRect(ix + halfW - 5, iy + halfH, 7, 2); ctx.fillRect(ix + halfW, iy + halfH - 5, 2, 7);
        ctx.fillStyle = on ? '#d4a84f' : '#f0d089';
        ctx.fillRect(ix - halfW, iy - halfH, 6, 1); ctx.fillRect(ix - halfW, iy - halfH, 1, 6);
        ctx.fillRect(ix + halfW - 5, iy - halfH, 6, 1); ctx.fillRect(ix + halfW, iy - halfH, 1, 6);
        ctx.fillRect(ix - halfW, iy + halfH, 6, 1); ctx.fillRect(ix - halfW, iy + halfH - 5, 1, 6);
        ctx.fillRect(ix + halfW - 5, iy + halfH, 6, 1); ctx.fillRect(ix + halfW, iy + halfH - 5, 1, 6);
      }
    }
    if (window.Crew && Crew.voyage() && Crew.voyage().status === 'sailing') {
      var sx0 = vx + (g.sloop.x / World.SIZE) * vs, sy0 = vy + (g.sloop.y / World.SIZE) * vs;
      /* the live ship marker is a thumb target too: at least 44 CSS px square */
      var shipNeed = 44;
      try {
        var shipCv = document.getElementById('screen'), shipR = shipCv && shipCv.getBoundingClientRect();
        if (shipR && shipR.width) shipNeed = Math.ceil(44 / Math.max(0.2, shipR.width / VW()));
      } catch (e) { }
      var hr = Math.max(dim >= 380 ? 26 : 15, Math.ceil(shipNeed / 2));
      if (sx0 > x - hr && sx0 < x + w + hr && sy0 > y - hr && sy0 < y + h + hr)
        hot.push({ x: Math.round(sx0 - hr), y: Math.round(sy0 - hr), w: hr * 2, h: hr * 2, act: 'deck', chartDeck: true });
    }
    if (window.Extras) {
      var fxHot = [];
      Extras.drawChartFx(ctx, g, vx, vy, vs, fxHot);
      for (var fi = 0; fi < fxHot.length; fi++) {
        var fh = fxHot[fi];
        if (fh.x + fh.w < x || fh.x > x + w || fh.y + fh.h < y || fh.y > y + h) continue;
        hot.push(fh);
      }
    }
    ctx.restore();
    drawChartFrame(ctx, x, y, w, h);
    g.chartBtns = [];
    if (g.mapPopup) return cv;
    var bw = dim >= 360 ? Math.max(36, Math.round(dim / 11)) : Math.max(18, Math.round(dim / 14));
    var bh = Math.max(14, Math.round(dim / 18));
    /* phones: FIT / - / + are real thumb targets (>= 44 CSS px each way), not 20px chips */
    if (window.Viewport && Viewport.mobile) {
      var cvs = document.getElementById('screen'), cr = cvs && cvs.getBoundingClientRect();
      var us = cr && cr.width ? cr.width / VW() : 1;
      var needU = Math.ceil(45 / Math.max(0.3, us));
      bw = Math.max(bw, needU); bh = Math.max(bh, needU);
    }
    var bx = x + w - bw - 3, by = y + h - bh - 3;
    var bs = dim >= 300 ? 2 : 1;
    [['+', 1.25], ['-', 0.8], ['FIT', 0]].forEach(function (b, bi) {
      var px = bx - bi * (bw + 2), py = by;
      Art.panel(ctx, px, py, bw, bh, 'dark');
      Art.text(ctx, b[0], px + Math.round(bw / 2), py + Math.round((bh - 7 * bs) / 2), { color: 'brass', align: 'center', scale: bs, shadow: 'dark' });
      var rect = { x: px, y: py, w: bw, h: bh, chartBtn: true, fn: function () {
        if (window.Chiptune) Chiptune.sfx('ui');
        if (b[1]) chartZoomStep(g, b[1]);
        else { g.chartView = { cx: 0.5, cy: 0.5, zoom: 1 }; chartClamp(g); }
      } };
      hot.push(rect);
      g.chartBtns.push(rect);
    });
    /* FIND: type a few letters of an island name and the chart flies to it */
    (function () {
      var fx = x + 3, fy = by, fw = Math.max(bw * 2, Art.textWidth('FIND ISLE', bs) + 16);
      Art.panel(ctx, fx, fy, fw, bh, 'dark');
      Art.text(ctx, 'FIND ISLE', fx + Math.round(fw / 2), fy + Math.round((bh - 7 * bs) / 2), { color: 'brass', align: 'center', scale: bs, shadow: 'dark' });
      var fr = { x: fx, y: fy, w: fw, h: bh, chartBtn: true, fn: function () { if (window.Chiptune) Chiptune.sfx('ui'); openIsleFind(g); } };
      hot.push(fr); g.chartBtns.push(fr);
    })();
    return cv;
  }
  /* ================================================================ Island Preview Popup */
  var ISLAND_META = {};
  function asciiText(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7E]/g, '?');
  }
  function ensureIslandMeta(is) {
    if (!is || !is.slug || !window.fetch) return;
    if (Object.prototype.hasOwnProperty.call(ISLAND_META, is.slug)) return;
    ISLAND_META[is.slug] = 'loading';
    fetch('maps/' + is.slug + '/island.json').then(function (r) {
      if (!r.ok) throw new Error('missing island meta');
      return r.json();
    }).then(function (j) { ISLAND_META[is.slug] = j; }).catch(function () { ISLAND_META[is.slug] = null; });
  }
  function islandMeta(is) {
    var m = is && ISLAND_META[is.slug];
    return m && m !== 'loading' ? m : null;
  }
  function kindLabel(kind) {
    return ({ outpost: 'OUTPOST', seaport: 'SEAPOST', fort: 'FORTRESS', hideout: 'HIDEOUT', large: 'GREAT ISLE', small: 'ISLET', atoll: 'ATOLL', hollow: 'HOLLOW', ridge: 'RIDGE', spine: 'RIDGE', cluster: 'ISLE', bluff: 'BLUFF', islet: 'ISLET', cay: 'CAY', spring: 'SPRING' })[kind] || 'ISLAND';
  }
  function islandLandmarks(is) {
    var list = [], meta = islandMeta(is), base = cleanIslandName(is.name).toUpperCase();
    if (meta && meta.hotspots) meta.hotspots.forEach(function (h) { if (h && h.name) list.push(h.name); });
    else if (is.hotspots) is.hotspots.forEach(function (h) { if (h && h.name) list.push(h.name); });
    var out = [];
    list.forEach(function (n) {
      n = asciiText(n).toUpperCase();
      if (n.indexOf(base + ' ') === 0) n = n.slice(base.length + 1);
      if (!n || n === 'MOORING' || out.indexOf(n) >= 0) return;
      out.push(n);
    });
    return out.slice(0, 3);
  }
  function islandSummary(is) {
    var meta = islandMeta(is);
    if (meta && meta.hotspots) {
      for (var i = 0; i < meta.hotspots.length; i++) {
        var b = meta.hotspots[i] && meta.hotspots[i].blurb;
        if (b) return asciiText(b);
      }
    }
    var reg = (World.REGION_NAME && World.REGION_NAME[is.region]) || 'OPEN SEA';
    return kindLabel(is.kind) + ' IN THE ' + reg + '. CHARTED FROM ITS PAINTED GROUND.';
  }
  function fmtEtaMs(ms) {
    var mins = Math.max(1, Math.round((ms || 0) / 60000));
    if (mins < 60) return mins + ' MIN';
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + 'H ' + (m < 10 ? '0' : '') + m + 'M';
  }
  function popupState(g, is) {
    var est = (window.Expedition && Expedition.estimate) ? Expedition.estimate(is.id) : null;
    var v = window.Crew ? Crew.voyage() : null;
    var sailing = !!(v && (v.status === 'sailing' || v.status === 'under_attack'));
    var landfallCargo = !!(v && v.status === 'landfall' && v.cargo && v.cargo.length);
    var same = !!(est && est.same);
    var canSail = !!(est && est.canSail);
    var reason = est ? est.reason : 'NO CHART COURSE';
    return {
      est: est, voyage: v, canSail: canSail, same: same, sailing: sailing, landfallCargo: landfallCargo,
      reason: reason, etaText: fmtEtaMs(est ? est.ms : 0),
      fromName: est ? est.fromName : 'OPEN SEA', cells: est ? est.cells : 0
    };
  }
  function trySailPopup(g, islandId) {
    g = g || (window.Game && Game.g);
    var is = islandId ? World.islandById(islandId) : (g && g.mapPopup ? World.islandById(g.mapPopup) : null);
    if (!g || !is) return false;
    var st = popupState(g, is);
    if (!st.canSail) {
      if (window.Chiptune) Chiptune.sfx('error');
      if (window.Game && Game.toast && st.reason) Game.toast(st.reason, 'gold');
      return false;
    }
    var ok = confirmChartSel(g);
    if (window.Chiptune) Chiptune.sfx(ok ? 'sail' : 'error');
    return ok;
  }
  function drawPopupButton(ctx, label, x, y, w, h, primary, disabled) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = '#14100d'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = disabled ? '#5f6b74' : '#9aa7b2'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1c2226'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = primary && !disabled ? '#d4a84f' : '#343e45';
    ctx.fillRect(x + 1, y + 1, w - 2, 2); ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
    ctx.fillRect(x + 1, y + 1, 2, h - 2); ctx.fillRect(x + w - 3, y + 1, 2, h - 2);
    if (primary && !disabled) { ctx.fillStyle = '#f0d089'; ctx.fillRect(x + 3, y + 3, w - 6, 1); }
    var sc = h >= 40 ? 2 : 1;
    Art.text(ctx, label, x + w / 2, y + Math.round((h - 7 * sc) / 2), {
      color: disabled ? 'steel' : primary ? 'brass' : 'bone', align: 'center', scale: sc, shadow: 'dark'
    });
  }
  function drawPopupClose(ctx, x, y, sz, hot, g) {
    x = Math.round(x); y = Math.round(y); sz = Math.round(sz);
    ctx.fillStyle = '#14100d'; ctx.fillRect(x - 2, y - 2, sz + 4, sz + 4);
    ctx.fillStyle = '#9aa7b2'; ctx.fillRect(x, y, sz, sz);
    ctx.fillStyle = '#1c2226'; ctx.fillRect(x + 1, y + 1, sz - 2, sz - 2);
    ctx.fillStyle = '#d4a84f'; ctx.fillRect(x + 2, y + 2, sz - 4, 1); ctx.fillRect(x + 2, y + sz - 3, sz - 4, 1);
    var pad = Math.round(sz * 0.28), len = sz - pad * 2;
    ctx.fillStyle = '#efe3c6';
    for (var i = 0; i < len; i++) {
      ctx.fillRect(x + pad + i, y + pad + i, 2, 2);
      ctx.fillRect(x + sz - pad - i - 2, y + pad + i, 2, 2);
    }
    hot.push({ x: x, y: y, w: sz, h: sz, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
  }
  function drawPopupArt(ctx, is, x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = '#0c0f12'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#9aa7b2'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#1c2226'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(154,167,178,.16)';
    for (var yy = y + 7; yy < y + h - 5; yy += 9) {
      for (var xx = x + 7 + (((yy - y) / 9) & 1) * 7; xx < x + w - 8; xx += 21) ctx.fillRect(xx, yy, 3, 1);
    }
    var master = World.artMaster ? World.artMaster(is) : null;
    if (master) {
      var maxW = w - 12, maxH = h - 12;
      var sc = Math.min(maxW / master.width, maxH / master.height);
      var dw = Math.max(1, Math.round(master.width * sc)), dh = Math.max(1, Math.round(master.height * sc));
      var dx = Math.round(x + (w - dw) / 2), dy = Math.round(y + (h - dh) / 2);
      ctx.fillStyle = 'rgba(12,16,20,.55)'; ctx.fillRect(dx - 2, dy + dh - 4, dw + 4, 5);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(master, dx, dy, dw, dh);
      ctx.fillStyle = 'rgba(212,168,79,.55)';
      ctx.fillRect(dx - 2, dy - 2, 5, 1); ctx.fillRect(dx - 2, dy - 2, 1, 5);
      ctx.fillRect(dx + dw - 3, dy + dh + 1, 5, 1); ctx.fillRect(dx + dw + 1, dy + dh - 3, 1, 5);
    } else {
      if (World.artRequest) World.artRequest(is);
      Art.text(ctx, 'CHARTING...', x + w / 2, y + h / 2 - 3, { color: 'steel', align: 'center', shadow: 'dark' });
    }
  }
  function drawPopupEta(ctx, st, x, y, w, big) {
    var s = big ? 2 : 1;
    Art.text(ctx, 'EST. VOYAGE', x, y, { color: 'steel', scale: s, shadow: 'dark' });
    Art.text(ctx, st.etaText, x + w, y, { color: 'brass', scale: 2, align: 'right', shadow: 'dark' });
    var yy = y + (big ? 24 : 16);
    Art.text(ctx, Viewport.clipText('FROM ' + st.fromName, Math.floor(w / (6 * s))), x, yy, { color: 'bone', scale: s, shadow: 'dark' });
    yy += big ? 22 : 11;
    Art.text(ctx, Viewport.clipText(st.cells.toFixed(1) + ' CELLS  -  LIVE ESTIMATE', Math.floor(w / (6 * s))), x, yy, { color: 'steel', scale: s, shadow: 'dark' });
    if (!st.canSail && st.reason) {
      yy += big ? 22 : 11;
      Art.text(ctx, Viewport.clipText(st.reason, Math.floor(w / (6 * s))), x, yy, { color: 'gold', scale: s, shadow: 'dark' });
    }
  }
  function drawPopupSummary(ctx, is, x, y, w, maxChars, s, maxLines) {
    var lm = islandLandmarks(is);
    Art.text(ctx, 'KEY SPOTS', x, y, { color: 'brass', scale: s, shadow: 'dark' });
    var spot = lm.length ? lm.join('  /  ') : 'NO LANDMARKS CHARTED';
    var spotLines = Art.wrap(asciiText(spot), maxChars).slice(0, 1);
    Art.text(ctx, spotLines[0] || '', x, y + 9 * s + 2, { color: 'bone', scale: s, shadow: 'dark' });
    var lines = Art.wrap(asciiText(islandSummary(is)), maxChars).slice(0, maxLines);
    for (var i = 0; i < lines.length; i++) {
      Art.text(ctx, lines[i], x, y + 9 * s + 2 + (i + 1) * 9 * s, { color: 'steel', scale: s, shadow: 'dark' });
    }
  }
  function drawIslandPopupDesktop(ctx, g, is, hot) {
    ensureIslandMeta(is);
    var st = popupState(g, is);
    ctx.fillStyle = 'rgba(12,16,20,.74)'; ctx.fillRect(0, 0, W, H);
    var px = 34, py = 14, pw = 412, ph = 292;
    Art.panel(ctx, px, py, pw, ph, 'hud');
    ctx.fillStyle = '#14100d'; ctx.fillRect(px + 2, py + 2, pw - 4, 48);
    Art.text(ctx, cleanIslandName(is.name), px + 14, py + 9, { color: 'brass', scale: 2, shadow: 'dark' });
    var sub = ((World.REGION_NAME && World.REGION_NAME[is.region]) || 'OPEN SEA') + '   GRID ' + is.label + '   ' + kindLabel(is.kind);
    Art.text(ctx, Viewport.clipText(sub, 62), px + 14, py + 30, { color: 'steel', scale: 1, shadow: 'dark' });
    drawPopupClose(ctx, px + pw - 38, py + 8, 24, hot, g);
    ctx.fillStyle = '#8a6a22'; ctx.fillRect(px + 10, py + 52, pw - 20, 1);
    var ax = px + 14, ay = py + 62, aw = 158, ah = 106;
    drawPopupArt(ctx, is, ax, ay, aw, ah);
    drawPopupEta(ctx, st, ax + aw + 14, ay, px + pw - 14 - (ax + aw + 14), false);
    var sy = ay + ah + 12;
    ctx.fillStyle = '#8a6a22'; ctx.fillRect(px + 14, sy - 4, pw - 28, 1);
    drawPopupSummary(ctx, is, px + 14, sy + 1, pw - 28, 62, 1, 2);
    var by = py + ph - 42, bh = 30;
    drawPopupButton(ctx, 'CLOSE', px + 14, by, 112, bh, false, false);
    hot.push({ x: px + 14, y: by, w: 112, h: bh, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
    var sx = px + pw - 14 - 154;
    drawPopupButton(ctx, st.canSail ? 'SAIL TO' : 'SAIL TO', sx, by, 154, bh, st.canSail, !st.canSail);
    hot.push({ x: sx, y: by, w: 154, h: bh, chartBtn: true, fn: function () { trySailPopup(g, is.id); } });
    hot.push({ x: 0, y: 0, w: W, h: H, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
  }
  function drawIslandPopupPortrait(ctx, g, is, hot) {
    ensureIslandMeta(is);
    var st = popupState(g, is), vw = VW(), vh = VH();
    ctx.fillStyle = 'rgba(12,16,20,.78)'; ctx.fillRect(0, 0, vw, vh);
    var pw = 456, ph = 540, px = 12, py = Math.max(90, Math.round((vh - ph) / 2));
    Art.panel(ctx, px, py, pw, ph, 'hud');
    ctx.fillStyle = '#14100d'; ctx.fillRect(px + 2, py + 2, pw - 4, 64);
    Art.text(ctx, cleanIslandName(is.name), px + 16, py + 14, { color: 'brass', scale: 2, shadow: 'dark' });
    var sub = ((World.REGION_NAME && World.REGION_NAME[is.region]) || 'OPEN SEA') + '  GRID ' + is.label + '  ' + kindLabel(is.kind);
    Art.text(ctx, Viewport.clipText(sub, 30), px + 16, py + 38, { color: 'steel', scale: 2, shadow: 'dark' });
    var popSz = Math.min(64, Math.max(44, bufTapPx('x', 48)));
    drawPopupClose(ctx, px + pw - 16 - popSz, py + 6, popSz, hot, g);
    ctx.fillStyle = '#8a6a22'; ctx.fillRect(px + 12, py + 70, pw - 24, 1);
    drawPopupArt(ctx, is, px + 16, py + 78, pw - 32, 190);
    drawPopupEta(ctx, st, px + 18, py + 282, pw - 36, true);
    ctx.fillStyle = '#8a6a22'; ctx.fillRect(px + 16, py + 368, pw - 32, 1);
    drawPopupSummary(ctx, is, px + 18, py + 376, pw - 36, 34, 2, 2);
    var bh = Math.max(56, Math.min(68, bufTapPx('y', 48)));
    var by = py + ph - bh - 14;
    drawPopupButton(ctx, 'CLOSE', px + 16, by, 150, bh, false, false);
    hot.push({ x: px + 16, y: by, w: 150, h: bh, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
    drawPopupButton(ctx, 'SAIL TO', px + 180, by, 260, bh, st.canSail, !st.canSail);
    hot.push({ x: px + 180, y: by, w: 260, h: bh, chartBtn: true, fn: function () { trySailPopup(g, is.id); } });
    hot.push({ x: 0, y: 0, w: vw, h: vh, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
  }
  function drawIslandPopupLandscape(ctx, g, is, hot) {
    ensureIslandMeta(is);
    var st = popupState(g, is), vw = VW(), vh = VH();
    ctx.fillStyle = 'rgba(12,16,20,.78)'; ctx.fillRect(0, 0, vw, vh);
    var pw = Math.min(560, vw - 60), ph = 300, px = Math.round((vw - pw) / 2), py = 10;
    Art.panel(ctx, px, py, pw, ph, 'hud');
    ctx.fillStyle = '#14100d'; ctx.fillRect(px + 2, py + 2, pw - 4, 54);
    Art.text(ctx, cleanIslandName(is.name), px + 16, py + 12, { color: 'brass', scale: 2, shadow: 'dark' });
    var sub = ((World.REGION_NAME && World.REGION_NAME[is.region]) || 'OPEN SEA') + '  GRID ' + is.label + '  ' + kindLabel(is.kind);
    Art.text(ctx, Viewport.clipText(sub, Math.floor((pw - 90) / 12)), px + 16, py + 34, { color: 'steel', scale: 2, shadow: 'dark' });
    drawPopupClose(ctx, px + pw - 56, py + 8, 44, hot, g);
    ctx.fillStyle = '#8a6a22'; ctx.fillRect(px + 12, py + 58, pw - 24, 1);
    drawPopupArt(ctx, is, px + 16, py + 68, 176, 126);
    drawPopupEta(ctx, st, px + 204, py + 68, pw - 220, true);
    drawPopupSummary(ctx, is, px + 16, py + 196, pw - 32, 64, 1, 2);
    var by = py + ph - 50, bh = 44;
    drawPopupButton(ctx, 'CLOSE', px + 16, by, 150, bh, false, false);
    hot.push({ x: px + 16, y: by, w: 150, h: bh, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
    drawPopupButton(ctx, 'SAIL TO', px + pw - 16 - 250, by, 250, bh, st.canSail, !st.canSail);
    hot.push({ x: px + pw - 16 - 250, y: by, w: 250, h: bh, chartBtn: true, fn: function () { trySailPopup(g, is.id); } });
    hot.push({ x: 0, y: 0, w: vw, h: vh, chartBtn: true, fn: function () { closeChartPopup(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
  }
  function drawIslandPopup(ctx, g, is, hot) {
    if (window.Viewport && Viewport.portrait) drawIslandPopupPortrait(ctx, g, is, hot);
    else if (window.Viewport && Viewport.landscape) drawIslandPopupLandscape(ctx, g, is, hot);
    else drawIslandPopupDesktop(ctx, g, is, hot);
  }

  UI.windRelation = windRelation;
  UI.nextGoalInfo = nextGoalInfo;
  UI.closeChartPopup = closeChartPopup;
  UI.trySailPopup = trySailPopup;
  UI.popupState = popupState;
  UI.drawChartView = drawChartView;
  UI.chartTap = chartTap;
  UI.confirmChartSel = confirmChartSel;
  UI.chartFocus = chartFocus;
  UI.chartPanBy = chartPanBy;
  UI.chartZoomStep = chartZoomStep;
  UI.chartIslandAt = chartIslandAt;
  UI.chartStartFollow = chartStartFollow;

  function hex(c) {
    var n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  window.UI = UI;
})();
