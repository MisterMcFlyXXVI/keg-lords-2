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
        ctx.globalAlpha = 0.12;
        ctx.drawImage(UI._seas, x, y, size, size);
        ctx.restore();
      }
      var GRID = World.GRID || 26;
      var cell = size / GRID;
      /* wave troughs: 1px dither dashes over open water, laid on a per-cell checker so the sea reads as 16-bit pixel art */
      (function () {
        var cs = Math.max(2, Math.round(cell));
        for (var ry = 0; ry < GRID; ry++) {
          for (var rx = 0; rx < GRID; rx++) {
            if (MAP_COLORS[World.at((rx + 0.5) * World.SIZE / GRID, (ry + 0.5) * World.SIZE / GRID)]) continue;
            var ox2 = Math.round(x + rx * cell), oy2 = Math.round(y + ry * cell), ph = (ry * 7 + rx * 3) & 3;
            ctx.fillStyle = 'rgba(176,244,255,.22)';
            ctx.fillRect(ox2 + ((ph * 3) % cs), oy2 + ((ph * 5 + 1) % cs), 2, 1);
            ctx.fillRect(ox2 + ((ph * 5 + 2) % cs), oy2 + ((ph * 3 + 2) % cs), 1, 1);
            ctx.fillStyle = 'rgba(6,48,68,.20)';
            ctx.fillRect(ox2 + ((ph * 7 + 1) % cs), oy2 + ((ph * 2 + 4) % cs), 2, 1);
            ctx.fillRect(ox2 + ((ph * 2 + 3) % cs), oy2 + ((ph * 7 + 3) % cs), 1, 1);
          }
        }
      })();
      ctx.fillStyle = 'rgba(202,240,248,.16)';
      for (var i = 1; i < GRID; i++) {
        ctx.fillRect(x + Math.round(i * cell), y, 1, size);
        ctx.fillRect(x, y + Math.round(i * cell), size, 1);
      }
      ctx.fillStyle = 'rgba(202,240,248,.32)';
      ctx.fillRect(x, y, size, 1); ctx.fillRect(x, y + size - 1, size, 1);
      ctx.fillRect(x, y, 1, size); ctx.fillRect(x + size - 1, y, 1, size);
      if (opts.letters !== false) {
        for (var k = 0; k < GRID; k++) {
          if (k % 2) continue;   /* every other letter: 26 columns in 232px would touch */
          Art.text(ctx, String.fromCharCode(65 + k), x + k * cell + cell / 2, y - 9, { color: 'teal', align: 'center', shadow: 'dark' });
          Art.text(ctx, String(k + 1), x - 4, y + k * cell + cell / 2 - 3, { color: 'teal', align: 'right', shadow: 'dark' });
        }
      }
      /* island landmasses & coastlines: real silhouettes sampled from each ground.png alpha mask, blitted at a
         crisp integer pixel size that grows with chart zoom. Nothing is baked into the ocean canvas. */
      var landQ = Math.max(1, Math.min(6, Math.round(((opts.baseSize || size) / 232) * (opts.zoom || 1))));
      var REG_LAND = [
        { ink: '#162a34', sand: '#ffebb0', grass: '#9ad658', high: '#5c963e', shall: '#96e4f0' },
        { ink: '#16302c', sand: '#e09f3e', grass: '#2d6a4f', high: '#1c4e3c', shall: '#5fbeb4' },
        { ink: '#232a2c', sand: '#8a817c', grass: '#4a4e36', high: '#343a2a', shall: '#709894' },
        { ink: '#1a1010', sand: '#484240', grass: '#2a2a2c', high: '#141416', shall: '#96504a' },
        { ink: '#253a4e', sand: '#e4eef8', grass: '#c4d8e6', high: '#8cb0cc', shall: '#96d8ee' }
      ];
      var chartHost = (window.Game && Game.g) || g;
      var clipRect = chartHost && chartHost.chartRect;
      World.islands.forEach(function (is) {
        if (is.decor || !is.chartShape) return;
        var shp = is.chartShape, q = landQ, sw = shp.cols * q, sh = shp.rows * q;
        var cx = Math.round(x + (is.parts[0].x / World.SIZE) * size), cy = Math.round(y + (is.parts[0].y / World.SIZE) * size);
        if (clipRect && (cx + sw / 2 < clipRect.x - 6 || cx - sw / 2 > clipRect.x + clipRect.w + 6 || cy + sh / 2 < clipRect.y - 6 || cy - sh / 2 > clipRect.y + clipRect.h + 6)) return;
        var x0 = Math.round(cx - sw / 2), y0 = Math.round(cy - sh / 2);
        var ri = World.REGION_KEYS ? World.REGION_KEYS.indexOf(is.region) : 0;
        var pal = REG_LAND[ri >= 0 ? ri : 0];
        var codes = [null, pal.shall, pal.ink, pal.sand, pal.grass, pal.high];
        /* 2px ink seat shadow under the coast, then the landmass pixels */
        ctx.fillStyle = 'rgba(8,22,32,.38)';
        for (var ry = 0; ry < shp.rows; ry++) for (var rx = 0; rx < shp.cols; rx++) {
          if (shp.px[ry][rx] >= 2) ctx.fillRect(x0 + rx * q + q, y0 + ry * q + q, q, q);
        }
        for (var ry2 = 0; ry2 < shp.rows; ry2++) for (var rx2 = 0; rx2 < shp.cols; rx2++) {
          var code = shp.px[ry2][rx2];
          if (!code) continue;
          ctx.fillStyle = codes[code];
          ctx.fillRect(x0 + rx2 * q, y0 + ry2 * q, q, q);
        }
      });
      /* island names with collision avoidance */
      var occupied = [], drawn = [];
      /* a 2D bounding-box test: own = the island the name belongs to, whose own art it may cross when
         the sea around it is already full */
      function free(x0, y0, w, h, own, allowMinor) {
        for (var q = 0; q < occupied.length; q++) {
          var r0 = occupied[q];
          if (own && r0.own === own) continue;
          if (allowMinor && r0.minor) continue;
          if (x0 < r0.x + r0.w && x0 + w > r0.x && y0 < r0.y + r0.h && y0 + h > r0.y) return false;
        }
        return true;
      }
      /* every island marks its whole silhouette as taken, so names can never sit on island art */
      var extOf = {};
      World.islands.forEach(function (is0) {
        if (is0.decor) return;
        var cx0 = Math.round(x + (is0.parts[0].x / World.SIZE) * size), cy0 = Math.round(y + (is0.parts[0].y / World.SIZE) * size);
        var bx0 = cx0, by0 = cy0, bx1 = cx0, by1 = cy0;
        if (is0.bounds) {
          bx0 = Math.round(x + (is0.bounds.x0 * 16 / World.SIZE) * size) - 1;
          by0 = Math.round(y + (is0.bounds.y0 * 16 / World.SIZE) * size) - 1;
          bx1 = Math.round(x + ((is0.bounds.x1 + 1) * 16 / World.SIZE) * size) + 1;
          by1 = Math.round(y + ((is0.bounds.y1 + 1) * 16 / World.SIZE) * size) + 1;
        }
        var shW = is0.chartShape ? is0.chartShape.cols * landQ : 0, shH = is0.chartShape ? is0.chartShape.rows * landQ : 0;
        var hx0 = Math.round(cx0 - shW / 2), hy0 = Math.round(cy0 - shH / 2);
        extOf[is0.id] = Math.max(6, Math.ceil(Math.max(bx1 - bx0, by1 - by0, shW, shH) / 2) + 2);
        occupied.push({ x: Math.min(bx0, hx0), y: Math.min(by0, hy0), w: Math.max(9, bx1 - bx0, shW), h: Math.max(9, by1 - by0, shH), own: is0.id,
          minor: is0.kind !== 'outpost' && is0.kind !== 'hideout' });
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
      /* a name gets every anchor around its dot (above, below, left, right), slid sideways along the
         icon, and only then may it cross its own island art: so no two names can ever overlap */
      function put(cx, cy, nm, label, quest, side, ext, own) {
        var full = nm.replace(' OUTPOST', '');
        var words = full.split(' ');
        while (words.length > 1 && /^(THE|A|OF|OLD)$/i.test(words[0])) words.shift();
        var short = words[0].replace(/,$/, '');
        for (var wi = 1; wi < words.length && (short + ' ' + words[wi]).length <= 12; wi++) short += ' ' + words[wi];
        var off = Math.max(8, ext || 8);
        /* the same name may stack on two lines: that is how a long port keeps its whole name on a full sea */
        var two = null;
        if (words.length > 1) {
          var mid = Math.ceil(words.length / 2);
          two = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
        }
        var variants = [{ r: [full] }];
        if (two) variants.push({ r: two });
        variants.push({ r: [short] });
        var posOrder = ORDER[side] || ORDER.below;
        var DIR = { below: [0, 1], above: [0, -1], right: [1, 0], left: [-1, 0] };
        var SLIDE = [0, -1, 1, -2, 2];
        var spare = null;
        function place(rows, w, h, lx, ly, align, ownSkip, force, allowMinor) {
          lx = Math.round(lx); ly = Math.round(ly);
          /* stay inside the frame: never on the grid letters, never off the chart */
          if (lx < x + 2 || lx + w > x + size - 2 || ly < y + 3 || ly + h > y + size - 3) return false;
          if (!free(lx, ly, w, h, ownSkip, allowMinor)) {
            if (!force) { if (!spare) spare = { rows: rows, w: w, h: h, lx: lx, ly: ly, align: align }; return false; }
          }
          occupied.push({ x: lx, y: ly, w: w, h: h, own: own });
          drawn.push({ id: own, name: rows.join(' '), x: lx, y: ly, w: w, h: h, forced: !!force });
          if (!(window.Pins && Pins.loaded && Pins.loaded())) {
            ctx.fillStyle = quest ? '#f9c74f' : '#fdf6e3';
            ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3);
            ctx.fillStyle = '#0a141b';
            ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
          }
          ctx.fillStyle = 'rgba(6,22,34,.62)';
          ctx.fillRect(lx - 1, ly - 1, w, h - 1);
          for (var ri = 0; ri < rows.length; ri++) {
            if (!rows[ri]) continue;
            Art.text(ctx, rows[ri], align === 'center' ? lx + w / 2 : lx + 2, ly + ri * 8,
              { color: quest ? 'gold' : 'white', align: align, shadow: 'dark' });
          }
          return true;
        }
        function sweep(ownSkip, allowMinor) {
          for (var pi = 0; pi < posOrder.length; pi++) {
            var d2 = DIR[posOrder[pi]];
            for (var vi = 0; vi < variants.length; vi++) {
              var rows = variants[vi].r;
              var w = 4, h = rows.length === 2 ? 16 : 8;
              for (var ri2 = 0; ri2 < rows.length; ri2++) w = Math.max(w, Art.textWidth(rows[ri2]) + 4);
              for (var di = 0; di < 6; di++) {
                var dd2 = off + 1 + di * 10;
                for (var si = 0; si < SLIDE.length; si++) {
                  var k = SLIDE[si], lx, ly, align;
                  if (d2[1] > 0) { lx = cx - w / 2 + k * (w / 2 + 2); ly = cy + dd2; align = 'center'; }
                  else if (d2[1] < 0) { lx = cx - w / 2 + k * (w / 2 + 2); ly = cy - dd2 - h; align = 'center'; }
                  else if (d2[0] > 0) { lx = cx + dd2; ly = cy - 4 + k * 9; align = 'left'; }
                  else { lx = cx - w - dd2; ly = cy - 4 + k * 9; align = 'left'; }
                  if (place(rows, w, h, lx, ly, align, ownSkip, false, allowMinor)) return true;
                }
              }
            }
          }
          return false;
        }
        /* 1. a clear berth in open water, 2. clear of every other island but free to cross its own art */
        if (sweep(null)) return true;
        if (own && sweep(own)) return true;
        if (own && sweep(own, true)) return true;   /* a small isle's art gives way, never another port */
        /* 3. a crowded sea: the first in-frame berth, drawn anyway rather than lose the port name */
        if (spare) return place(spare.rows, spare.w, spare.h, spare.lx, spare.ly, spare.align, own, true, true);
        return false;
      }
      /* reserve the sloop marker so no name lands under it */
      if (g.sloop) occupied.push({ x: Math.round(x + (g.sloop.x / World.SIZE) * size) - 5, y: Math.round(y + (g.sloop.y / World.SIZE) * size) - 8, w: 11, h: 15 });
      var questIds = {};
      (g.maps || []).forEach(function (m) { if (!m.dug) questIds[m.island] = true; });
      var DOT = { outpost: '#f9c74f', hideout: '#a4161a', fort: '#e3d5b8', seaport: '#90e0ef' };
      /* every charted isle wears its 48x48 shield pin from assets/ui-pins.png (downsampled per chart size):
         outposts (crown), seaports (mooring oars), forts (harbour vault), hideouts (reapers), natural isles (voyage log) */
      var pinReady = !!(window.Pins && Pins.loaded && Pins.loaded());
      var pinSize = opts.baseSize || size;
      var pinBase = pinSize >= 380 ? 17 : pinSize >= 300 ? 15 : pinSize >= 220 ? 12 : 10;
      World.islands.forEach(function (is) {
        if (is.decor) return;
        var cx = Math.round(x + (is.parts[0].x / World.SIZE) * size);
        var cy = Math.round(y + (is.parts[0].y / World.SIZE) * size);
        var q = !!questIds[is.id];
        var pin = (window.World && World.pinForIsland) ? World.pinForIsland(is) : ((window.Pins && Pins.forKind) ? Pins.forKind(is.kind) : 'voyage');
        if (q) pin = 'dig';
        if (pinReady) {
          var notable = is.kind === 'outpost' ? 2 : (is.kind === 'seaport' || is.kind === 'fort' || is.kind === 'hideout') ? 1 : 0;
          var ps = Math.min(28, pinBase + notable + (q ? 2 : 0));
          /* 1px ink seat under the shield keeps it legible over bright shallows */
          ctx.fillStyle = 'rgba(10,20,27,.5)';
          ctx.fillRect(cx - Math.round(ps / 2) + 2, cy + Math.round(ps / 2) - 2, ps - 3, 2);
          Pins.drawAt(ctx, pin, cx, cy, ps, 0);
        } else {
          var s2 = q ? 3 : 2;
          ctx.fillStyle = '#0a141b';
          ctx.fillRect(cx - 1, cy - 1, s2 + 2, s2 + 2);
          ctx.fillStyle = q ? '#f9c74f' : (DOT[is.kind] || '#fdf6e3');
          ctx.fillRect(cx, cy, s2, s2);
        }
      });
      /* names would turn 93 islands into soup: the outposts and the hideout get one. The quest island is
         placed first so it always finds a berth, and the small hideouts keep silent on a tiny chart */
      var showMinor = size >= 200;
      var labelIsles = World.islands.filter(function (i) {
        if (i.decor) return false;
        if (i.kind === 'outpost') return true;
        return i.kind === 'hideout' && showMinor;
      });
      labelIsles.sort(function (a, b) {
        var qa = questIds[a.id] ? 0 : a.kind === 'outpost' ? 1 : 2;
        var qb = questIds[b.id] ? 0 : b.kind === 'outpost' ? 1 : 2;
        return qa - qb || a.parts[0].x - b.parts[0].x;
      });
      labelIsles.forEach(function (is) {
        var cx = x + (is.parts[0].x / World.SIZE) * size;
        var cy = y + (is.parts[0].y / World.SIZE) * size;
        var side = cx < x + size * 0.28 ? 'right' : cx > x + size * 0.72 ? 'left' : 'below';
        /* a shorter port name keeps the chart labels off each other and off the sea lanes */
        var named = is.kind === 'outpost' || is.kind === 'seaport' || is.kind === 'hideout' || is.kind === 'fort' || is.tier === 3 || !!questIds[is.id];
        if (!named) return;
        var shortName = is.kind === 'outpost' ? is.name.replace(' GLACIAL OUTPOST', ' GLACIAL').replace(' OUTPOST', '') : is.name;
        put(cx, cy, shortName, '', !!questIds[is.id], side, extOf[is.id], is.id);
      });
      /* debug hook for the chart audit: every box drawn, and every port that found no berth */
      window.__chartLabels = drawn;
      window.__chartMissing = labelIsles.filter(function (i) { return !drawn.some(function (d) { return d.id === i.id; }); }).map(function (i) { return i.id; });
      /* the Devil's Shroud: a red fog wall around the charted world (the live viewport draws its own when zoomed) */
      if (opts.shroud !== false) {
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
      }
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
      Art.panel(ctx, 12, 28, 296, 260, 'parch');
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
        drawChartView(ctx, g, 26, 44, 232, hot);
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
        if (g.mapSel) {
          var selI = World.islandById(g.mapSel);
          Art.panel(ctx, 30, 214, 224, 58, 'hud');
          if (selI) {
            Art.text(ctx, selI.label, 36, 218, { color: 'bone', shadow: 'dark' });
            var selReg = (World.REGION_NAME && World.REGION_NAME[selI.region]) || 'OPEN SEA';
            Art.text(ctx, Viewport.clipText(selReg + '  ' + (selI.kind || '').toUpperCase() + '  T' + (selI.tier || 1), 34), 36, 230, { color: 'steel', shadow: 'dark' });
            Art.text(ctx, 'TAP AGAIN', 250, 218, { color: 'brass', align: 'right', shadow: 'dark' });
          }
          Art.panel(ctx, 36, 246, 62, 20, 'dark');
          Art.text(ctx, 'CLEAR', 67, 252, { color: 'bone', align: 'center', shadow: 'dark' });
          hot.push({ x: 36, y: 246, w: 62, h: 20, chartBtn: true, fn: function () { g.mapSel = null; if (window.Chiptune) Chiptune.sfx('ui'); } });
          Art.panel(ctx, 152, 244, 96, 24, 'wood');
          Art.text(ctx, 'SET COURSE', 200, 252, { color: 'brass', align: 'center', shadow: 'dark' });
          hot.push({ x: 152, y: 244, w: 96, h: 24, chartBtn: true, fn: function () { confirmChartSel(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
        }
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
          if (g.mapSel) {
            Art.text(ctx, 'ISLE SELECTED', 394, 238, { color: 'brass', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'TAP AGAIN: SET COURSE', 394, 248, { color: 'teal', align: 'center', shadow: 'dark' });
          } else {
            Art.text(ctx, 'TAP ISLE: SELECT', 394, 238, { color: 'teal', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'DRAG PAN  +/- ZOOM', 394, 248, { color: 'brown', align: 'center', shadow: 'dark' });
            Art.text(ctx, 'TAP AGAIN: SET COURSE', 394, 258, { color: 'brown', align: 'center', shadow: 'dark' });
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
      g.nextTap = null;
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
          var vlbl = sos ? '[!] CREW SOS' : voy.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(voy)) + ' ' + voy.toName;
          var vw = Math.min(150, Art.textWidth(vlbl) + 12);
          Art.panel(ctx, 240 - vw / 2, 42, vw, 16, 'hud');
          Art.text(ctx, vlbl, 240, 46, { color: sos ? 'red' : voy.status === 'landfall' ? 'brass' : 'steel', align: 'center', shadow: 'dark' });
        }
        if (Crew.sosList().length) {
          var on = Math.sin(g.time * 8) > 0;
          Art.text(ctx, '[!] CREW SOS  ' + Crew.sosList()[0].ownerName + '  [A] MAN THE CANNONS', 240, 62, { color: on ? 'red' : 'bone', align: 'center', shadow: 'dark' });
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
        /* keep the plaque in the left 342px zone so the right-hand action column (WATCH / TRIM / PACK) never covers it */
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
    if (g.hasSave) rows.push({ act: 'continue', label: 'CONTINUE VOYAGE' });
    rows.push({ act: 'new', label: 'NEW VOYAGE' });
    rows.push({ act: 'account', label: 'ACCOUNT & CREW' });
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
      if (vh >= 800) {
        var bob = Math.sin(g.time * 1.4) * 3;
        var drewTitle = window.ShipRaster && ShipRaster.draw(ctx, { livery: 0, klass: 'sloop' }, 240, sy + 128 + bob, 1.0, { mode: 'sail', frame: ShipRaster.frame(g.time * 1.1), flip: false });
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
        Art.text(ctx, r.label, Math.round(vw / 2), by + Math.round((rh - 14) / 2), { color: on ? 'brass' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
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
      Art.text(ctx, 'A PIRATE ADVENTURE', vw / 2, lpy + 84, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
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
        Art.text(ctx, lr.label, Math.round(vw / 2), lby + 13, { color: lon ? 'brass' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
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

  /* Mobile HUD (portrait 480x~1039 and full-width landscape ~693x320).
     Portrait uses 2x bitmap type so every label stays >= 10 CSS px at 1x DPR. */
  function drawHUDMobile(ctx, g, portrait) {
    var vw = VW(), vh = VH(), P = Viewport.PAL;
    var cx = Math.round(vw / 2);
    var rk = rankFor(g.rep);
    var voy = window.Crew ? Crew.voyage() : null;
    var sosList = window.Crew ? Crew.sosList() : [];
    if (portrait) {
      /* wallet + rank + hoard */
      var px = 8, py = 66, pw = 464, ph = 92;
      Art.panel(ctx, px, py, pw, ph, 'hud');
      ctx.drawImage(Art.icons.coin, px + 10, py + 10, 24, 24);
      Art.text(ctx, String(g.gold), px + 42, py + 15, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'PERSONAL', px + pw - 12, py + 15, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
      ctx.drawImage(Art.icons.star, px + 10, py + 40, 24, 24);
      var rkName = rk.rank.name;
      if (rkName.length > 16) rkName = rkName.slice(0, 15) + '.';
      Art.text(ctx, rkName, px + 42, py + 45, { color: 'bone', scale: 2, shadow: 'dark' });
      var bx = px + pw - 134, bw2 = 122, by = py + 48;
      Art.panel(ctx, bx - 2, by - 2, bw2 + 4, 9, 'none');
      ctx.fillStyle = P.ink; ctx.fillRect(bx - 1, by - 1, bw2 + 2, 7);
      ctx.fillStyle = P.line; ctx.fillRect(bx, by, bw2, 5);
      var prog = rk.next ? (g.rep - rk.rank.xp) / (rk.next.xp - rk.rank.xp) : 1;
      var fillw = Math.max(2, Math.round(bw2 * Math.max(0, Math.min(1, prog))));
      ctx.fillStyle = P.brass; ctx.fillRect(bx, by, fillw, 5);
      ctx.fillStyle = P.brassLt; ctx.fillRect(bx, by, fillw, 1);
      ctx.fillStyle = P.green; ctx.fillRect(px + 10, py + 71, 12, 12);
      ctx.fillStyle = '#4c6b4a'; ctx.fillRect(px + 10, py + 77, 12, 6);
      Art.text(ctx, String(g.hoard || 0), px + 42, py + 69, { color: 'green', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'HOARD', px + pw - 12, py + 69, { color: 'green', align: 'right', scale: 2, shadow: 'dark' });
      /* sail + wind + target */
      var sy = py + ph + 8;
      Art.panel(ctx, 8, sy, 464, 80, 'hud');
      var sailName = window.Arc ? Arc.sailName(g.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][g.sloop.sail];
      if (g.mode === 'sail') {
        ctx.drawImage(Art.icons.sail, 20, sy + 8, 36, 26);
        Art.text(ctx, sailName, 64, sy + 12, { color: g.sloop.sail === 3 ? 'steel' : g.sloop.sail === 2 ? 'brass' : 'bone', scale: 2, shadow: 'dark' });
      } else {
        Art.text(ctx, g.mode === 'port' ? 'IN PORT' : 'ASHORE', 20, sy + 12, { color: 'steel', scale: 2, shadow: 'dark' });
      }
      var wrel = windRelation(g);
      Art.text(ctx, wrel.text, 460, sy + 12, { color: wrel.color, align: 'right', scale: 2, shadow: 'dark' });
      var tn = g.targetName ? Viewport.clipText(g.targetName, 34) : (window.Arc ? Viewport.clipText(Arc.heading ? Arc.heading(g) : '', 34) : '');
      if (tn) Art.text(ctx, tn, 240, sy + 46, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      var cur = sy + 80 + 10;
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
      if (voy) {
        var sos = voy.status === 'under_attack';
        var vlbl = sos ? '[!] CREW SOS' : voy.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(voy)) + ' ' + voy.toName;
        vlbl = Viewport.clipText(vlbl, 34);
        Art.panel(ctx, 8, cur, 464, 26, 'hud');
        Art.text(ctx, vlbl, 240, cur + 7, { color: sos ? 'red' : voy.status === 'landfall' ? 'brass' : 'steel', align: 'center', scale: 2, shadow: 'dark' });
        cur += 34;
      }
      if (sosList.length) {
        var on = Math.sin(g.time * 8) > 0;
        var sl = Viewport.clipText('[!] CREW SOS  ' + sosList[0].ownerName, 34);
        Art.panel(ctx, 8, cur, 464, 24, 'hud');
        Art.text(ctx, sl, 240, cur + 6, { color: on ? 'red' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
        cur += 32;
      }
      /* toasts: 2 lines of 2x text with a shadow for legibility over the sea */
      var shown = 0;
      for (var ti = g.toasts.length - 1; ti >= 0 && shown < 3; ti--) {
        var t = g.toasts[ti];
        var a = Math.min(1, t.age < 0.2 ? t.age / 0.2 : Math.max(0, (2.2 - t.age) / 0.5));
        if (a <= 0) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, a));
        Art.text(ctx, Viewport.clipText(t.text, 36), 240, cur + shown * 20, { color: Viewport.color(t.color || 'white'), align: 'center', scale: 2, shadow: 'dark' });
        ctx.globalAlpha = 1;
        shown++;
      }
      if (shown) cur += shown * 20 + 8;
      /* next goal banner: the whole plaque is a tap target (set course or focus the chart) */
      if (g.mode === 'sail' && g.state === 'play') {
        var pgi = nextGoalInfo(g);
        var glines = Art.wrap(pgi.text, 34);
        if (glines.length > 3) glines = glines.slice(0, 3);
        var gh = 34 + glines.length * 20;
        Art.panel(ctx, 8, cur, 464, gh, 'hud');
        Art.text(ctx, 'NEXT  -  TAP TO SET COURSE', 240, cur + 8, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
        var gy = cur + 28;
        for (var gi = 0; gi < glines.length; gi++) {
          var line = glines[gi];
          if (gi === glines.length - 1 && gi === 2) line = Viewport.clipText(line, 34);
          Art.text(ctx, line, 240, gy + gi * 20, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
        }
        g.nextTap = { x: 8, y: cur, w: 464, h: gh, islandId: pgi.islandId || null, act: pgi.act };
        cur += gh + 8;
      }
      /* action prompt above the DOM touch controls */
      if (g.prompt) {
        var plines = Art.wrap(g.prompt, 34).slice(0, 2);
        var ph2 = 14 + plines.length * 20;
        var py2 = vh - 238 - ph2 + Math.round(Math.sin(g.time * 5) * 1);
        Art.panel(ctx, 8, py2, 464, ph2, 'hud');
        for (var pi = 0; pi < plines.length; pi++) {
          Art.text(ctx, plines[pi], 240, py2 + 9 + pi * 20, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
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
        Art.panel(ctx, 132, 74, 216, 34, 'hud');
        Art.text(ctx, 'SPYGLASS', 240, 82, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      }
      return;
    }

    /* ---- mobile landscape: 2x top strip built around the DOM buttons ---- */
    var ccx = Math.round((vw - 220) / 2);
    var lx = 8, ly = 6;
    Art.panel(ctx, lx, ly, 172, 56, 'hud');
    ctx.drawImage(Art.icons.coin, lx + 6, ly + 4, 16, 16);
    Art.text(ctx, Viewport.clipText(String(g.gold), 6), lx + 26, ly + 4, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'PURSE', lx + 166, ly + 4, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    ctx.drawImage(Art.icons.star, lx + 6, ly + 20, 16, 16);
    Art.text(ctx, Viewport.clipText(rk.rank.name, 11), lx + 26, ly + 21, { color: 'bone', scale: 2, shadow: 'dark' });
    ctx.fillStyle = P.green; ctx.fillRect(lx + 8, ly + 39, 12, 12);
    ctx.fillStyle = '#4c6b4a'; ctx.fillRect(lx + 8, ly + 45, 12, 6);
    Art.text(ctx, Viewport.clipText(String(g.hoard || 0), 6), lx + 26, ly + 37, { color: 'green', scale: 2, shadow: 'dark' });
    Art.text(ctx, 'HOARD', lx + 166, ly + 37, { color: 'green', align: 'right', scale: 2, shadow: 'dark' });
    var sailX = 368, sailY = 6, sailW = 188, sailH = 36;
    Art.panel(ctx, sailX, sailY, sailW, sailH, 'hud');
    if (g.mode === 'sail') {
      ctx.drawImage(Art.icons.sail, sailX + 8, sailY + 10);
      var sln = window.Arc ? Arc.sailName(g.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][g.sloop.sail];
      Art.text(ctx, Viewport.clipText(sln, 12), sailX + 36, sailY + 11, { color: g.sloop.sail === 3 ? 'steel' : g.sloop.sail === 2 ? 'brass' : 'bone', scale: 2, shadow: 'dark' });
    } else {
      Art.text(ctx, g.mode === 'port' ? 'IN PORT' : 'ASHORE', sailX + sailW / 2, sailY + 11, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    }
    var lcur = 68;
    if (g.targetName) {
      Art.text(ctx, Viewport.clipText(g.targetName, 32), ccx, lcur, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      lcur += 20;
    }
    if (g.mode === 'sail' && g.sloop.chests.length) {
      Art.text(ctx, Viewport.clipText('DECK: ' + g.sloop.chests.length + ' CHEST' + (g.sloop.chests.length > 1 ? 'S' : ''), 30), ccx, lcur, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      lcur += 20;
    }
    if (g.carry) {
      Art.panel(ctx, 8, lcur, 214, 30, 'hud');
      ctx.drawImage(Art.PROP['chest' + g.carry.tier].c, 12, lcur + 3, 32, 25);
      Art.text(ctx, Viewport.clipText(TIER_NAME[g.carry.tier] + "'S CHEST", 13), 50, lcur + 8, { color: 'brass', scale: 2, shadow: 'dark' });
      lcur += 34;
    }
    if (voy) {
      var lsos = voy.status === 'under_attack';
      var lvl = lsos ? '[!] CREW SOS' : voy.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(voy)) + ' ' + voy.toName;
      var lvw = Math.min(360, Math.max(150, Math.min(Art.textWidth(lvl, 2) + 22, 360)));
      var lvc = Math.max(10, Math.floor((lvw - 16) / 12));
      Art.panel(ctx, ccx - Math.round(lvw / 2), lcur, lvw, 26, 'hud');
      Art.text(ctx, Viewport.clipText(lvl, lvc), ccx, lcur + 6, { color: lsos ? 'red' : voy.status === 'landfall' ? 'brass' : 'steel', align: 'center', scale: 2, shadow: 'dark' });
      lcur += 30;
    }
    if (sosList.length) {
      var lon = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 8, lcur, 436, 26, 'hud');
      Art.text(ctx, Viewport.clipText('[!] CREW SOS  ' + sosList[0].ownerName + '  [A] CANNONS', 34), 226, lcur + 6, { color: lon ? 'red' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
      lcur += 30;
    }
    var lshown = 0;
    for (var lt = g.toasts.length - 1; lt >= 0 && lshown < 2; lt--) {
      var ltst = g.toasts[lt];
      var la = Math.min(1, ltst.age < 0.2 ? ltst.age / 0.2 : Math.max(0, (2.2 - ltst.age) / 0.5));
      if (la <= 0) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, la));
      Art.text(ctx, Viewport.clipText(ltst.text, 30), ccx, lcur + lshown * 20, { color: Viewport.color(ltst.color || 'white'), align: 'center', scale: 2, shadow: 'dark' });
      ctx.globalAlpha = 1;
      lshown++;
    }
    if (lshown) lcur += lshown * 20 + 4;
    if (g.mode === 'sail' && g.state === 'play') {
      var lgi = nextGoalInfo(g);
      var lglines = Art.wrap('NEXT: ' + lgi.text + '  [TAP]', 30).slice(0, 2);
      var lbw = 380;
      var lbx2 = Math.max(8, ccx - Math.round(lbw / 2));
      if (lbx2 + lbw > 444) lbx2 = 444 - lbw;
      var lgh = 14 + lglines.length * 20;
      Art.panel(ctx, lbx2, lcur, lbw, lgh, 'hud');
      for (var lgj = 0; lgj < lglines.length; lgj++) {
        var lgt = lglines[lgj];
        if (lgj === lglines.length - 1 && lglines.length === 2) lgt = Viewport.clipText(lgt, 30);
        Art.text(ctx, lgt, lbx2 + Math.round(lbw / 2), lcur + 8 + lgj * 20, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      }
      g.nextTap = { x: lbx2, y: lcur, w: lbw, h: lgh, islandId: lgi.islandId || null, act: lgi.act };
    }
    if (g.prompt) {
      var lpw = Math.min(380, vw - 24);
      var lpl = Art.wrap(g.prompt, 30).slice(0, 2);
      var lph = 14 + lpl.length * 20;
      var lpx = Math.round((vw - lpw) / 2);
      var lpy = vh - 8 - lph + Math.round(Math.sin(g.time * 5) * 1);
      if (lpy < lcur) lpy = lcur;
      Art.panel(ctx, lpx, lpy, lpw, lph, 'hud');
      for (var lpi = 0; lpi < lpl.length; lpi++) {
        var lline = lpi === 1 && lpl.length === 2 ? Viewport.clipText(lpl[lpi], 30) : lpl[lpi];
        Art.text(ctx, lline, Math.round(vw / 2), lpy + 8 + lpi * 20, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      }
    }
    if (g.spyView && g.mode === 'sail') {
      ctx.strokeStyle = 'rgba(12,15,18,.82)';
      ctx.lineWidth = 30;
      ctx.strokeRect(0, 0, vw, vh);
      ctx.fillStyle = 'rgba(239,227,198,.35)';
      ctx.fillRect(14, 158, 34, 1); ctx.fillRect(vw - 48, 158, 34, 1);
      ctx.fillRect(14, 162, 34, 1); ctx.fillRect(vw - 48, 162, 34, 1);
      Art.text(ctx, 'SPYGLASS', vw - 18, 48, { color: 'brass', align: 'right', shadow: 'dark' });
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
  function drawMapMobile(ctx, g) {
    var vw = VW(), vh = VH(), port = Viewport.portrait, hot = [], P = Viewport.PAL;
    pixelSea(ctx, g.time);
    ctx.fillStyle = 'rgba(6,12,16,.80)';
    ctx.fillRect(0, 0, vw, vh);
    var sosList = window.Crew ? Crew.sosList() : [];
    var vv = window.Crew ? Crew.voyage() : null;
    var sosN = sosList.length;
    var vtxt = sosN ? 'SOS ' + sosN : vv ? (vv.status === 'landfall' ? 'LANDFALL' : Crew.fmtMs(Crew.timeLeft(vv))) : 'SIGN VOYAGE';
    if (port) {
      Art.panel(ctx, 8, 72, 464, 74, 'hud');
      Art.text(ctx, "SHIP'S CHART & QUESTS", 20, 80, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, 'GOLD ' + g.gold + '  HOARD ' + (g.hoard || 0), 20, 104, { color: 'steel', scale: 2, shadow: 'dark' });
      if (window.Emissary && Emissary.active && Emissary.active()) {
        Art.text(ctx, Viewport.clipText('EMISSARY ' + Emissary.roman(Emissary.grade()) + ' X' + Emissary.mult().toFixed(2), 32), 460, 104, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
      }
      var hasSos = g.mapTab === 0 && sosList.length > 0;
      var cy0 = hasSos ? 214 : 164;
      if (hasSos) {
        var on = Math.sin(g.time * 8) > 0;
        Art.panel(ctx, 8, 156, 464, 44, 'hud');
        ctx.fillStyle = on ? 'rgba(164,44,44,.55)' : 'rgba(90,20,20,.35)';
        ctx.fillRect(12, 160, 456, 36);
        Art.text(ctx, Viewport.clipText('CREW SOS  ' + sosList[0].ownerName, 34), 240, 171, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      }
      Art.panel(ctx, 8, cy0 - 14, 464, 452, 'hud');
      if (g.mapTab === 0) {
        drawChartView(ctx, g, 28, cy0, 420, hot);
        /* frame label under the live chart */
        Art.text(ctx, 'SLOOP ' + (g.sloopLabel || '--'), 20, 606, { color: 'steel', scale: 2, shadow: 'dark' });
        var realm = 'OPEN SEA', near = null, nd = 1e9;
        World.islands.forEach(function (is) {
          if (is.decor) return;
          var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
          if (dd < nd) { nd = dd; near = is; }
        });
        if (near && nd < 720) realm = (World.REGION_NAME && World.REGION_NAME[near.region]) || realm;
        Art.text(ctx, realm, 460, 606, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'DRAG PAN  PINCH / +/- ZOOM  TAP ISLE', 240, 632, { color: 'steel', align: 'center', shadow: 'dark' });
      } else {
        g.chartRect = null; g.chartMap = null; g.chartBtns = [];
        var map = g.maps[g.mapTab - 1];
        Art.panel(ctx, 12, cy0, 456, 420, 'dark');
        if (map) {
          if (!map.canvas) UI.bakeMap(map);
          if (map.canvas) ctx.drawImage(map.canvas, 24, cy0 + 12, 420, 396);
        } else {
          Art.text(ctx, 'NO MAP IN THIS SLOT', 240, cy0 + 200, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
        }
        if (map) Art.text(ctx, Viewport.clipText((map.islandName || 'UNCHARTED') + '  ' + (map.label || ''), 34), 240, 606, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      }
      /* tab row */
      var tabs = [{ idx: 0, label: 'CHART' }];
      for (var ti = 1; ti < g.maps.length + 1 && tabs.length < 4; ti++) tabs.push({ idx: ti, label: (g.maps[ti - 1].label || 'MAP ' + ti) });
      var n = tabs.length, tw = Math.floor((464 - (n - 1) * 6) / n);
      for (var t = 0; t < n; t++) {
        var tx = 8 + t * (tw + 6), sel = g.mapTab === tabs[t].idx;
        uiMobBtn(ctx, tabs[t].label, tx, 664, tw, 56, sel);
        hot.push({ x: tx, y: 664, w: tw, h: 56, act: 'tab', index: tabs[t].idx });
      }
      /* voyage + crew + close */
      Art.panel(ctx, 8, 724, 464, 86, 'hud');
      uiMobBtn(ctx, 'VOYAGE ' + vtxt, 16, 734, 218, 66, false, 'brass');
      uiMobBtn(ctx, 'CREW ' + (g.hoard || 0) + 'G', 244, 734, 220, 66, false, 'brass');
      hot.push({ x: 16, y: 734, w: 218, h: 66, act: 'voyage' });
      hot.push({ x: 244, y: 734, w: 220, h: 66, act: 'crew' });
      if (g.mapTab === 0 && g.mapSel) {
        var selM = World.islandById(g.mapSel);
        Art.panel(ctx, 8, 818, 464, 192, 'hud');
        if (selM) {
          Art.text(ctx, selM.label, 20, 828, { color: 'bone', scale: 2, shadow: 'dark' });
          var selLine = Viewport.clipText(((World.REGION_NAME && World.REGION_NAME[selM.region]) || 'OPEN SEA') + '  ' + (selM.kind || '').toUpperCase() + '  TIER ' + (selM.tier || 1), 34);
          Art.text(ctx, selLine, 20, 854, { color: 'steel', scale: 2, shadow: 'dark' });
        }
        Art.text(ctx, 'TAP AGAIN TO SAIL', 240, 872, { color: 'brass', align: 'center', shadow: 'dark' });
        uiMobBtn(ctx, 'SET COURSE', 12, 892, 284, 56, true, 'brass');
        hot.push({ x: 12, y: 892, w: 284, h: 56, chartBtn: true, fn: function () { confirmChartSel(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
        uiMobBtn(ctx, 'CLEAR', 304, 892, 168, 56, true);
        hot.push({ x: 304, y: 892, w: 168, h: 56, chartBtn: true, fn: function () { g.mapSel = null; if (window.Chiptune) Chiptune.sfx('ui'); } });
        uiMobBtn(ctx, 'CLOSE CHART', 8, 952, 464, 58, true);
        hot.push({ x: 8, y: 952, w: 464, h: 58, act: 'close' });
        return hot;
      }
      Art.panel(ctx, 8, 818, 464, 112, 'hud');
      Art.text(ctx, g.mapTab === 0 ? 'TAP AN ISLE TO SELECT' : 'TREASURE MAP', 20, 830, { color: 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, g.mapTab === 0 ? 'DRAG PAN  PINCH ZOOM' : 'TAP A TAB TO SWITCH', 20, 856, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, hasSos ? 'CANNONS READY FOR CREW SOS' : 'GOLD ' + g.gold + '  HOARD ' + (g.hoard || 0), 20, 882, { color: 'brass', scale: 2, shadow: 'dark' });
      uiMobBtn(ctx, 'CLOSE CHART', 8, 942, 464, 68, true);
      hot.push({ x: 8, y: 942, w: 464, h: 68, act: 'close' });
      return hot;
    }
    /* landscape 693 x 320: chart on the left, tabs and actions on the right */
    Art.panel(ctx, 8, 4, vw - 194, 38, 'hud');
    Art.text(ctx, "SHIP'S CHART", 18, 14, { color: 'brass', scale: 2, shadow: 'dark' });
    Art.panel(ctx, 8, 46, 254, 268, 'hud');
    if (sosList.length && g.mapTab === 0) {
      var onL = Math.sin(g.time * 8) > 0;
      Art.text(ctx, Viewport.clipText('SOS ' + sosList[0].ownerName, 18), 240, 52, { color: onL ? 'red' : 'brass', align: 'right', scale: 2, shadow: 'dark' });
    }
    if (g.mapTab === 0) {
      drawChartView(ctx, g, 16, 68, 236, hot);
    } else {
      g.chartRect = null; g.chartMap = null; g.chartBtns = [];
      var mapL = g.maps[g.mapTab - 1];
      Art.panel(ctx, 12, 52, 246, 250, 'dark');
      if (mapL) {
        if (!mapL.canvas) UI.bakeMap(mapL);
        if (mapL.canvas) ctx.drawImage(mapL.canvas, 16, 56, 238, 238);
      } else Art.text(ctx, 'NO MAP', 240, 170, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    }
    var rx = 270, rw = vw - rx - 8;
    var tabsL = [{ idx: 0, label: 'CHART' }];
    for (var tiL = 1; tiL < g.maps.length + 1 && tabsL.length < 4; tiL++) tabsL.push({ idx: tiL, label: (g.maps[tiL - 1].label || 'MAP ' + tiL) });
    var nL = tabsL.length, twL = Math.floor((rw - (nL - 1) * 6) / nL);
    for (var tL = 0; tL < nL; tL++) {
      var txL = rx + tL * (twL + 6), selL = g.mapTab === tabsL[tL].idx;
      uiMobBtn(ctx, tabsL[tL].label, txL, 48, twL, 40, selL);
      hot.push({ x: txL, y: 48, w: twL, h: 40, act: 'tab', index: tabsL[tL].idx });
    }
    Art.panel(ctx, rx, 94, rw, 138, 'hud');
    if (g.mapTab === 0) {
      if (g.mapSel) {
        var selL = World.islandById(g.mapSel);
        Art.text(ctx, selL ? selL.label : '', rx + 12, 104, { color: 'bone', scale: 2, shadow: 'dark' });
        var selLreg = selL ? Viewport.clipText(((World.REGION_NAME && World.REGION_NAME[selL.region]) || 'OPEN SEA') + ' ' + (selL.kind || '').toUpperCase(), 20) : '';
        Art.text(ctx, selLreg, rx + 12, 128, { color: 'steel', shadow: 'dark' });
        Art.text(ctx, 'TAP AGAIN TO SAIL', rx + 12, 144, { color: 'brass', shadow: 'dark' });
        uiMobBtn(ctx, 'SET COURSE', rx + 8, 164, 190, 46, true, 'brass');
        hot.push({ x: rx + 8, y: 164, w: 190, h: 46, chartBtn: true, fn: function () { confirmChartSel(g); if (window.Chiptune) Chiptune.sfx('ui'); } });
        uiMobBtn(ctx, 'CLEAR', rx + 206, 164, 130, 46, false);
        hot.push({ x: rx + 206, y: 164, w: 130, h: 46, chartBtn: true, fn: function () { g.mapSel = null; if (window.Chiptune) Chiptune.sfx('ui'); } });
      } else {
        var realmL = 'OPEN SEA', nearL = null, ndL = 1e9;
        World.islands.forEach(function (is) {
          if (is.decor) return;
          var dd = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
          if (dd < ndL) { ndL = dd; nearL = is; }
        });
        if (nearL && ndL < 720) realmL = (World.REGION_NAME && World.REGION_NAME[nearL.region]) || realmL;
        Art.text(ctx, 'SLOOP ' + (g.sloopLabel || '--'), rx + 12, 104, { color: 'brass', scale: 2, shadow: 'dark' });
        Art.text(ctx, realmL, rx + rw - 12, 104, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'PERSONAL ' + g.gold, rx + 12, 132, { color: 'steel', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'HOARD ' + (g.hoard || 0), rx + rw - 12, 132, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'TAP ISLE: SELECT', rx + 12, 162, { color: 'bone', scale: 2, shadow: 'dark' });
        Art.text(ctx, 'DRAG PAN  PINCH ZOOM', rx + 12, 188, { color: 'steel', scale: 2, shadow: 'dark' });
        if (sosN) Art.text(ctx, 'CREW SOS ' + sosN + ' - SEE VOYAGE', rx + 12, 210, { color: 'red', scale: 2, shadow: 'dark' });
        else Art.text(ctx, 'TAP AGAIN: SET COURSE', rx + 12, 210, { color: 'brass', scale: 2, shadow: 'dark' });
      }
    } else {
      var mL = g.maps[g.mapTab - 1];
      Art.text(ctx, Viewport.clipText(mL ? (mL.islandName || 'UNCHARTED') : 'NO MAP', 28), rx + 12, 104, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, mL ? ((mL.label || '') + '  ' + (TIER_NAME[mL.tier] || '')) : '', rx + 12, 132, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.text(ctx, mL ? (mL.dug ? 'DONE' : mL.found ? 'X FOUND' : 'DIG') : '', rx + 12, 162, { color: mL && mL.dug ? 'green' : mL && mL.found ? 'brass' : 'steel', scale: 2, shadow: 'dark' });
    }
    var b1w = Math.floor((rw - 6) / 2);
    uiMobBtn(ctx, 'VOYAGE ' + vtxt, rx, 238, b1w, 42, false, 'brass');
    uiMobBtn(ctx, 'CREW ' + (g.hoard || 0) + 'G', rx + b1w + 6, 238, rw - b1w - 6, 42, false, 'brass');
    hot.push({ x: rx, y: 238, w: b1w, h: 42, act: 'voyage' });
    hot.push({ x: rx + b1w + 6, y: 238, w: rw - b1w - 6, h: 42, act: 'crew' });
    uiMobBtn(ctx, 'CLOSE CHART', rx, 284, rw, 32, true);
    hot.push({ x: rx, y: 284, w: rw, h: 32, act: 'close' });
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
      info.text = 'SAIL TO K-11 (SEA DOG TAVERN)'; info.act = 'chart'; info.islandId = 'seadog';
      return info;
    }
    var gv = window.Crew ? Crew.voyage() : null;
    if (gv) {
      if (gv.status === 'under_attack') { info.text = 'MAN THE CANNONS'; info.act = 'battle'; return info; }
      if (gv.status === 'landfall') { info.text = 'LAND AT ' + gv.toName; info.act = 'chart'; info.islandId = gv.voyageDest || gv.to; return info; }
      info.text = 'WATCH THE DECK - ' + Crew.fmtMs(Crew.timeLeft(gv)); info.act = 'deck'; return info;
    }
    var open = (g.maps || []).filter(function (m) { return !m.dug; })[0];
    if (open) { info.text = 'SAIL TO ' + open.islandName + '  ' + open.label; info.act = 'course'; info.islandId = open.island; return info; }
    if (gv && gv.status === 'done') { info.text = 'ENTER A TAVERN - ASK FOR A RUMOR'; return info; }
    var rk = rankFor(g.rep);
    info.text = rk.next ? 'EARN ' + (rk.next.xp - g.rep) + ' REP FOR ' + rk.next.name : 'ENTER A TAVERN - ASK FOR A RUMOR';
    return info;
  }

  function chartClamp(g) {
    var cv = g.chartView || (g.chartView = { cx: 0.5, cy: 0.5, zoom: 1 });
    cv.zoom = Math.max(1, Math.min(3.6, +cv.zoom || 1));
    var half = 0.5 / cv.zoom;
    cv.cx = Math.max(half, Math.min(1 - half, +cv.cx || 0.5));
    cv.cy = Math.max(half, Math.min(1 - half, +cv.cy || 0.5));
    return cv;
  }
  function chartFocus(g, islandId, zoom) {
    var cv = g.chartView || (g.chartView = { cx: 0.5, cy: 0.5, zoom: 1 });
    g.mapSel = islandId || null;
    var is = islandId && window.World ? World.islandById(islandId) : null;
    if (is && is.parts && is.parts[0]) {
      cv.zoom = Math.max(1, Math.min(3.6, zoom || 1.7));
      cv.cx = is.parts[0].x / World.SIZE; cv.cy = is.parts[0].y / World.SIZE;
    }
    chartClamp(g);
  }
  function chartPanBy(g, dx, dy) {
    var r = g.chartRect; if (!r || !r.w) return;
    var cv = chartClamp(g);
    cv.cx -= dx / (r.w * cv.zoom);
    cv.cy -= dy / (r.w * cv.zoom);
    chartClamp(g);
  }
  function chartZoomStep(g, factor, sx, sy) {
    var r = g.chartRect, cv = chartClamp(g);
    var oldZ = cv.zoom;
    var newZ = Math.max(1, Math.min(3.6, oldZ * (factor || 1)));
    if (Math.abs(newZ - oldZ) < 0.0001) return;
    if (r && sx !== undefined && sy !== undefined) {
      var ox = (sx - (r.x + r.w / 2)) / (r.w * oldZ);
      var oy = (sy - (r.y + r.h / 2)) / (r.w * oldZ);
      cv.cx = cv.cx + ox - ox * oldZ / newZ;
      cv.cy = cv.cy + oy - oy * oldZ / newZ;
    }
    cv.zoom = newZ;
    if (newZ <= 1.001) { cv.cx = 0.5; cv.cy = 0.5; cv.zoom = 1; }
    chartClamp(g);
  }
  function chartIslandAt(mx, my) {
    var g = window.Game && Game.g; if (!g) return null;
    var m = g.chartMap; if (!m) return null;
    var best = null, bestScore = 1e9;
    World.islands.forEach(function (is) {
      if (is.decor) return;
      var cx = m.vx + (is.parts[0].x / World.SIZE) * m.vs;
      var cy = m.vy + (is.parts[0].y / World.SIZE) * m.vs;
      var d = Math.hypot(cx - mx, cy - my);
      if (d > 20) return;
      var bias = is.kind === 'outpost' ? 4 : (is.kind === 'seaport' || is.kind === 'fort' || is.kind === 'hideout') ? 2 : 0;
      var score = d - bias;
      if (score < bestScore) { bestScore = score; best = is; }
    });
    return best;
  }
  function confirmChartSel(g) {
    g = g || (window.Game && Game.g); if (!g || !g.mapSel) return false;
    if (window.Expedition && Expedition.startCourse) return !!Expedition.startCourse(g.mapSel);
    return false;
  }
  /* Tap: first tap selects an island, tapping the selected island again confirms and sets course. */
  function chartTap(mx, my, g) {
    g = g || (window.Game && Game.g); if (!g) return false;
    var isl = chartIslandAt(mx, my);
    if (!isl) {
      if (g.mapSel) { g.mapSel = null; if (window.Chiptune) Chiptune.sfx('ui'); }
      return false;
    }
    if (g.mapSel === isl.id) return confirmChartSel(g);
    g.mapSel = isl.id;
    if (window.Chiptune) Chiptune.sfx('ui');
    return true;
  }
  function chartShroud(ctx, x, y, size) {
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
  }
  /* The live Sea Chart viewport: clip to the frame, draw the panned/zoomed chart through a virtual rect (so
     labels, pins, route, sloop marker and trail fx all transform together), then selection trim and zoom keys. */
  function drawChartView(ctx, g, x, y, size, hot) {
    var cv = chartClamp(g);
    g.chartRect = { x: x, y: y, w: size, h: size };
    var vs = size * cv.zoom;
    var vx = x + size / 2 - cv.cx * vs, vy = y + size / 2 - cv.cy * vs;
    g.chartMap = { vx: vx, vy: vy, vs: vs, size: size, zoom: cv.zoom, x: x, y: y, w: size };
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
    ctx.fillStyle = '#071c2b'; ctx.fillRect(x, y, size, size);
    UI.drawChart(ctx, g, vx, vy, vs, { zoom: cv.zoom, baseSize: size, letters: cv.zoom <= 1.001, shroud: false });
    if (window.Expedition) Expedition.drawRouteOnChart(ctx, g, vx, vy, vs);
    if (g.mapSel) {
      var isl = World.islandById(g.mapSel);
      if (isl) {
        var ix = Math.round(vx + (isl.parts[0].x / World.SIZE) * vs), iy = Math.round(vy + (isl.parts[0].y / World.SIZE) * vs);
        var half = Math.max(10, Math.round(9 * (size / 232) * cv.zoom));
        var on = Math.sin((g.time || 0) * 6) > -0.2;
        ctx.fillStyle = on ? '#f9c74f' : '#ffe9a8';
        ctx.fillRect(ix - half, iy - half, 6, 1); ctx.fillRect(ix - half, iy - half, 1, 6);
        ctx.fillRect(ix + half - 5, iy - half, 6, 1); ctx.fillRect(ix + half, iy - half, 1, 6);
        ctx.fillRect(ix - half, iy + half, 6, 1); ctx.fillRect(ix - half, iy + half - 5, 1, 6);
        ctx.fillRect(ix + half - 5, iy + half, 6, 1); ctx.fillRect(ix + half, iy + half - 5, 1, 6);
      }
    }
    if (window.Crew && Crew.voyage() && Crew.voyage().status === 'sailing') {
      var sx0 = vx + (g.sloop.x / World.SIZE) * vs, sy0 = vy + (g.sloop.y / World.SIZE) * vs;
      var hr = size >= 380 ? 26 : 15;
      if (sx0 > x - hr && sx0 < x + size + hr && sy0 > y - hr && sy0 < y + size + hr)
        hot.push({ x: Math.round(sx0 - hr), y: Math.round(sy0 - hr), w: hr * 2, h: hr * 2, act: 'deck', chartDeck: true });
    }
    if (window.Extras) {
      var fxHot = [];
      Extras.drawChartFx(ctx, g, vx, vy, vs, fxHot);
      for (var fi = 0; fi < fxHot.length; fi++) {
        var fh = fxHot[fi];
        if (fh.x + fh.w < x || fh.x > x + size || fh.y + fh.h < y || fh.y > y + size) continue;
        hot.push(fh);
      }
    }
    ctx.restore();
    chartShroud(ctx, x, y, size);
    g.chartBtns = [];
    if (g.mapSel) return cv;
    var bw = Math.max(15, Math.round(size / 11)), bh = Math.max(14, Math.round(size / 12));
    var bx = x + size - bw - 3, by = y + size - bh - 3;
    var bs = size >= 300 ? 2 : 1;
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
    return cv;
  }
  UI.windRelation = windRelation;
  UI.nextGoalInfo = nextGoalInfo;
  UI.drawChartView = drawChartView;
  UI.chartTap = chartTap;
  UI.confirmChartSel = confirmChartSel;
  UI.chartFocus = chartFocus;
  UI.chartPanBy = chartPanBy;
  UI.chartZoomStep = chartZoomStep;
  UI.chartIslandAt = chartIslandAt;

  function hex(c) {
    var n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  window.UI = UI;
})();
