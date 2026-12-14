/* Keg Lords — opening cutscene and the Golden Sands beach wake-up.
   Three 32-bit GBA panels (flat rects, 4-tone ramps, dithered seams, zero gradients), typewriter
   parchment captions, then a hand-drawn prone -> kneeling -> standing wake-up on the live beach,
   ending in the captain's own portrait monologue. */
(function () {
  'use strict';
  var W = 480, H = 320, OUT = '#14100c';

  /* the same ramps the pirate generator rolls from, so the cutscene captain is the chosen one */
  var SKIN = [['#5a3a24', '#8a5a34', '#b87a4a', '#d8a070'], ['#6a4a30', '#9a6a44', '#c89468', '#e0b48c'],
    ['#8a6440', '#b8875a', '#dcae80', '#f0cba4'], ['#a87a52', '#c89a6c', '#e8c19a', '#f8dcbc']];
  var HAIR = [['#1a1210', '#2b2118', '#3a2a1a', '#4a3120'], ['#3a2416', '#5a3a22', '#7a5028', '#9a6a3a'],
    ['#6a4a20', '#9a6a2a', '#c9973f', '#e8c060'], ['#8a8a90', '#b0b0b8', '#d0d0d8', '#f0f0f4']];
  var RAGS = [['#3a2a16', '#5a4322', '#7a5f32', '#9a7c46'], ['#2a2a30', '#454550', '#5f5f6c', '#7d7d8a'],
    ['#2a3a24', '#3f5232', '#55693f', '#6d824f']];
  var HATP = [['#1b263b', '#0f1a26'], ['#2b2118', '#15100b'], ['#5a0d10', '#3a0a0c'], ['#e3d5b8', '#c9b99a']];

  var CAPTIONS = [
    "Last night, the crew drank deep at Golden Sands... and swore an oath to melt the Gold Hoarder's curse before dawn.",
    "When the tide turned, their galleon was gone - leaving only a corked bottle in the surf and a pouch heavy enough to buy a sloop.",
    "Morning breaks over Golden Sands. The seas are yours now..."
  ];
  var HEADS = ['THE MIDNIGHT PACT', 'LEFT BEHIND', 'DAWN OVER GOLDEN SANDS'];
  var LINES = [
    "Ugh... my head feels like a powder keg. Where'd Mister McFly and the crew go?!",
    "Wait - what's that glinting in the sand beside me? Better check that bottle and see Larinna at the tavern."
  ];

  var S = {
    phase: 'idle', t: 0, panel: 0, chars: 0, fade: 0, next: null,
    look: null, wake: 0, talk: false, fadeT: 0, sfxT: 0, crab: 0, bolt: 0
  };
  var BUST = { key: '', c: null };

  function G() { return window.Game && Game.g; }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }
  function R(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function P(ctx, c, x, y) { R(ctx, c, x, y, 1, 1); }
  function dith(ctx, c, x, y, w, h, ph) {
    ctx.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }

  /* ------------------------------------------------------------ captain palette */
  function look() {
    var p = S.look;
    if (!p && window.Pirate) p = Pirate.look();
    if (!p) p = { skin: 2, hair: 1, hairStyle: 0, beard: 1, hat: 0, rig: 0, rag: 0, patch: false, scar: false };
    return {
      p: p,
      skin: SKIN[(p.skin | 0) % 4] || SKIN[2],
      hair: HAIR[(p.hair | 0) % 4] || HAIR[1],
      rag: RAGS[(p.rag | 0) % 3] || RAGS[0],
      hat: HATP[(p.hat | 0) % 4] || HATP[0]
    };
  }

  /* ------------------------------------------------------------ the captain's 32x32 bust */
  function lookKey(p) {
    return p ? [p.skin, p.hair, p.hairStyle, p.beard, p.hat, p.rig, p.rag, p.patch, p.scar, p.hook].join(':') : 'none';
  }
  function bakeBust() {
    var L = look(), p = L.p, k = lookKey(p);
    if (BUST.key === k && BUST.c) return BUST.c;
    var c = document.createElement('canvas'); c.width = 32; c.height = 32;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    function r(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    var S1 = L.skin, HR = L.hair, RG = L.rag, HT = L.hat;
    /* shoulders and coat */
    r(2, 25, 28, 7, OUT); r(3, 25, 26, 6, RG[1]); r(4, 25, 24, 4, RG[2]);
    for (var d = 0; d < 2; d++) r(6 + d * 2, 26, 1, 1, RG[3]);
    /* bare chest for the rags rig */
    if ((p.rig | 0) === 2) { r(11, 26, 10, 5, S1[2]); r(12, 27, 8, 1, S1[3]); }
    /* collar */
    r(10, 23, 12, 2, OUT); r(11, 23, 10, 1, RG[3]);
    /* head */
    r(8, 10, 16, 14, OUT); r(9, 11, 14, 12, S1[2]); r(10, 12, 12, 3, S1[3]);
    r(10, 20, 12, 3, S1[1]); r(12, 16, 2, 2, S1[1]); r(18, 16, 2, 2, S1[1]);
    /* ears */
    P(g, S1[1], 7, 16); P(g, S1[1], 24, 16);
    /* eyes: patch or open */
    if (p.patch) { r(10, 15, 5, 3, '#0a141b'); P(g, '#2a1a10', 9, 14); r(18, 15, 2, 1, '#1b110c'); }
    else { r(11, 15, 2, 1, '#1b110c'); r(18, 15, 2, 1, '#1b110c'); P(g, '#f4ecd8', 11, 14); }
    /* mouth and scar */
    r(13, 20, 6, 1, '#7a3a2a');
    if (p.scar) { P(g, '#8a4a3a', 20, 12); P(g, '#8a4a3a', 21, 13); P(g, '#8a4a3a', 21, 14); }
    /* hair and hat */
    if ((p.hairStyle | 0) === 0) { r(8, 9, 16, 4, HR[1]); r(8, 9, 16, 1, HR[2]); }
    else if ((p.hairStyle | 0) === 1) { r(8, 10, 16, 3, HR[0]); r(6, 12, 3, 7, HR[1]); }
    else if ((p.hairStyle | 0) === 2) { r(8, 11, 16, 2, HR[1]); r(6, 13, 3, 8, HR[0]); r(23, 13, 3, 8, HR[0]); }
    else { r(9, 9, 14, 2, HR[3]); r(8, 11, 16, 1, HR[2]); }
    if ((p.beard | 0) >= 2) { r(11, 18, 10, 4, HR[1]); r(12, 22, 8, 1, HR[0]); }
    var hatB = HT[0], hatD = HT[1];
    if ((p.hat | 0) === 0) { r(6, 6, 20, 3, OUT); r(7, 5, 18, 2, hatD); r(8, 3, 16, 3, hatB); r(8, 3, 16, 1, hatD); r(6, 8, 20, 1, '#c9a227'); }
    else if ((p.hat | 0) === 1) { r(7, 4, 18, 4, OUT); r(8, 5, 16, 2, hatB); r(6, 8, 20, 1, hatD); }
    else if ((p.hat | 0) === 2) { r(8, 6, 16, 3, hatB); r(14, 2, 4, 4, hatB); r(17, 5, 6, 2, hatD); r(8, 9, 16, 1, OUT); }
    else { r(8, 7, 16, 2, hatD); }
    /* 1px outline pass */
    var im = g.getImageData(0, 0, 32, 32), dd = im.data, edge = [];
    function a(x, y) { return x < 0 || y < 0 || x > 31 || y > 31 ? 0 : dd[(y * 32 + x) * 4 + 3]; }
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push([x, y]);
    g.fillStyle = OUT; edge.forEach(function (e) { g.fillRect(e[0], e[1], 1, 1); });
    BUST = { key: k, c: c };
    if (window.Portraits) {
      Portraits.BUST.capgen = c;
      Portraits.INFO.capgen = { bg: ['#0e1a2a', '#16304a'], name: (p.name || 'YOUR CAPTAIN'), sub: 'KEG LORDS' };
    }
    return c;
  }

  /* ------------------------------------------------------------ panel 1: the midnight pact */
  function panelStorm(ctx, t) {
    var sky = ['#071019', '#08151f', '#0a1b27', '#0b2330', '#0c2b35', '#103a3a', '#15483f', '#1c5842', '#266845', '#3a7a49'];
    for (var i = 0; i < sky.length; i++) R(ctx, sky[i], 0, i * 12, W, 12);
    for (var s = 1; s < sky.length; s++) dith(ctx, sky[s - 1], 0, s * 12 - 3, W, 4, s);
    /* gold storm glow on the horizon */
    for (var g2 = 0; g2 < 7; g2++) dith(ctx, g2 < 3 ? '#7a5a1e' : g2 < 5 ? '#c9973f' : '#f9c74f', 40 + g2 * 6, 86 + g2 * 3, 400 - g2 * 12, 4, g2);
    dith(ctx, '#ffe08a', 190, 100, 100, 3, 0);
    /* clouds: flat blocks with dithered bellies, sliding slowly for parallax */
    var drift = Math.round(t * 3) % 480;
    function cloud(x, y, w, h, col, deep) {
      R(ctx, col, x, y, w, h); R(ctx, deep, x + 6, y + h - 3, w - 12, 3);
      dith(ctx, deep, x + 2, y + h - 6, w - 4, 4, 1);
      R(ctx, col, x + 10, y - 4, Math.max(8, w - 34), 5);
    }
    cloud(((20 - drift + 480) % 560) - 40, 20, 150, 16, '#101f2b', '#0a1621');
    cloud(((250 - drift + 480) % 560) - 40, 38, 190, 14, '#122530', '#0b1a24');
    cloud(((430 - drift + 480) % 560) - 40, 12, 120, 12, '#0e1b26', '#08121b');
    /* lightning: a jagged bolt on a slow cycle, plus a dithered white flash */
    var cyc = (t * 0.45) % 4;
    if (cyc < 0.16) {
      var bx = 322, by = 44;
      S.bolt = [[0, 0], [-3, 12], [2, 12], [-4, 28], [1, 28], [-6, 46], [3, 44], [8, 24], [3, 24], [9, 10], [4, 10]];
      ctx.fillStyle = '#f4f7ff';
      var px = bx, py = by;
      for (var b = 0; b < S.bolt.length; b++) { px += S.bolt[b][0]; py += S.bolt[b][1]; ctx.fillRect(px, py, 2, 2); }
      dith(ctx, 'rgba(226,244,255,.20)', 0, 0, W, 130, 0);
    }
    /* sea */
    R(ctx, '#0d3a44', 0, 120, W, 78);
    R(ctx, '#124a52', 0, 120, W, 2);
    for (var w = 0; w < 9; w++) {
      var wy = 126 + w * 8, off = Math.round(Math.sin(t * 1.3 + w) * 3);
      dith(ctx, w > 5 ? '#1d6470' : '#164f5b', (off + w * 17) % 24, wy, W, 2, w);
      for (var q = 0; q < 14; q++) {
        var wx = ((q * 37 + w * 53 + Math.round(t * 8)) % 496) - 8;
        R(ctx, q % 3 ? '#2b7a82' : '#caf0f8', wx, wy + 3, q % 3 ? 4 : 2, 1);
      }
    }
    /* the departing galleon: a low black hull, three masts, gold-rimmed square sails */
    var bob = Math.round(Math.sin(t * 0.9) * 2);
    var gx = 250, gy = 176 + bob;      /* gy is the waterline */
    function sail(cx, sy, sw, sh, ph) {
      for (var i = 0; i < sh; i++) {
        var ww = sw - Math.round(i * 0.10);
        R(ctx, '#071119', cx - ww / 2, sy + i, ww, 1);
        R(ctx, '#0e2831', cx - ww / 2 + 1, sy + i, ww - 2, 1);
        if (i === 0) R(ctx, '#c9973f', cx - ww / 2 + 1, sy, ww - 2, 1);
        if (i > sh - 4) dith(ctx, '#2a6a5a', cx - ww / 2 + 1, sy + i, ww - 2, 1, ph);
      }
    }
    for (var hy = -10; hy <= 6; hy++) {
      var hw = hy < -6 ? 28 : hy < -2 ? 44 : hy < 2 ? 58 : hy < 5 ? 65 : 52;
      R(ctx, '#08131c', gx - hw, gy + hy, hw * 2, 1);
    }
    R(ctx, '#08131c', gx - 56, gy - 20, 24, 16);          /* stern castle */
    R(ctx, '#0d2028', gx - 52, gy - 17, 18, 2);
    R(ctx, '#08131c', gx + 40, gy - 12, 20, 10);          /* forecastle */
    R(ctx, '#08131c', gx + 56, gy - 18, 22, 2);           /* bowsprit */
    R(ctx, '#c9973f', gx - 54, gy - 5, 108, 1);           /* storm-lit gunwale */
    dith(ctx, '#08131c', gx - 46, gy + 7, 92, 6, 0);      /* reflection */
    for (var m = 0; m < 3; m++) {
      var mx = gx - 30 + m * 28, mh = m === 1 ? 88 : 70;
      R(ctx, '#071119', mx, gy - mh, 2, mh + 8);
      for (var sv = 0; sv < 3; sv++) {
        var sy2 = gy - mh + 8 + sv * 20, sw = (m === 1 ? 34 : 26) - sv * 2;
        sail(mx + 1, sy2, sw, 15, m + sv);
      }
      P(ctx, '#f9c74f', mx, gy - mh - 2);
    }
    R(ctx, '#071119', gx + 26, gy - 98, 1, 12);
    R(ctx, '#8a5a30', gx + 27, gy - 98, 11, 5);
    R(ctx, '#c9973f', gx + 27, gy - 98, 11, 1);
    /* the Golden Sands pier, storm-lit, with spray at the pilings */
    for (var d = 0; d < 7; d++) {
      var dx = 8 + d * 20;
      R(ctx, '#2a1a10', dx, 184 + (d & 1), 20, 6);
      R(ctx, '#4a2f1b', dx, 184 + (d & 1), 20, 2);
      R(ctx, '#2a1a10', dx + 4, 190, 3, 18);
      R(ctx, '#3a2416', dx + 4, 190, 1, 18);
      if (d % 2 === 0) {
        var foam = 2 + Math.round(Math.abs(Math.sin(t * 2 + d)) * 4);
        R(ctx, '#caf0f8', dx + 1, 204 - foam, 8, foam);
        dith(ctx, '#90e0ef', dx, 203 - foam, 12, 3, d);
      }
    }
    /* the beach and the dying campfire */
    R(ctx, '#8a6a3a', 0, 198, W, 38);
    R(ctx, '#a8874a', 0, 198, W, 2);
    dith(ctx, '#7a5a30', 0, 210, W, 26, 0);
    var ember = Math.floor(t * 6) % 2;
    R(ctx, '#2a1a10', 168, 226, 26, 4); R(ctx, '#3a2416', 170, 224, 22, 2);
    R(ctx, ember ? '#c2351a' : '#8f1d10', 176, 216, 10, 9);
    R(ctx, ember ? '#f08a1c' : '#c2351a', 178, 214 - ember, 6, 8);
    R(ctx, '#ffd166', 180, 212 - ember, 2, 5);
    for (var sp = 0; sp < 5; sp++) {
      var lp = (t * 0.8 + sp / 5) % 1;
      P(ctx, lp < 0.4 ? '#ffd166' : lp < 0.75 ? '#f08a1c' : '#5a3a30', 181 + Math.round(Math.sin(lp * 9 + sp) * 4), 208 - lp * 22);
    }
    /* a lone pirate passed out on the warm sand, in the chosen look */
    prone(ctx, 214, 228, t);
    /* rain */
    for (var rn = 0; rn < 34; rn++) {
      var rx = (rn * 41 + Math.round(t * 60)) % 500 - 10;
      var ry = (rn * 29 + Math.round(t * 190)) % 200;
      ctx.fillStyle = rn % 4 ? 'rgba(144,224,239,.55)' : 'rgba(244,236,216,.5)';
      ctx.fillRect(rx, ry, 1, 5);
    }
  }

  /* ------------------------------------------------------------ panel 2: the bottle and the pouch */
  function panelTide(ctx, t) {
    var sky = ['#1a2634', '#26333f', '#3a4450', '#4f565a', '#6a6a62'];
    for (var i = 0; i < sky.length; i++) R(ctx, sky[i], 0, i * 11, W, 11);
    dith(ctx, '#f4d58d', 0, 44, W, 8, 0);
    /* sea, horizon high, sun haze on the water */
    R(ctx, '#124a52', 0, 55, W, 96);
    R(ctx, '#1d6470', 0, 55, W, 2);
    for (var w = 0; w < 8; w++) {
      var wy = 62 + w * 11;
      for (var q = 0; q < 12; q++) R(ctx, q % 2 ? '#2b7a82' : '#4f9aa2', ((q * 43 + Math.round(t * 6) + w * 31) % 500) - 10, wy + (w & 1), 5, 1);
    }
    for (var sg = 0; sg < 10; sg++) R(ctx, sg % 2 ? '#f9c74f' : '#ffe08a', 298 + (sg * 29) % 112, 60 + sg * 4, 5, 1);
    /* wet sand foreground with tide lines */
    var tide = Math.round(Math.sin(t * 0.9) * 6);
    R(ctx, '#8a7448', 0, 148 + tide, W, 88);
    R(ctx, '#a08a58', 0, 148 + tide, W, 2);
    for (var l = 0; l < 7; l++) dith(ctx, '#7a6438', 0, 160 + tide + l * 11, W, 3, l);
    for (var p = 0; p < 40; p++) {
      var px = (p * 89) % 476, py = 162 + tide + (p * 37) % 66;
      P(ctx, p % 3 ? '#6a5a34' : '#b8a06a', px, py);
    }
    /* the morning tide: foam lines that advance and retreat */
    dith(ctx, '#caf0f8', 0, 146 + tide, W, 5, 0);
    dith(ctx, '#e8fbff', 0, 149 + tide, W, 2, 1);
    for (var f = 0; f < 12; f++) R(ctx, '#ffffff', f * 41 + Math.round(t * 5) % 20, 144 + tide, 6, 1);
    /* the corked green bottle, lying in the surf */
    var bx = 150, by = 162, bob = Math.round(Math.sin(t * 1.4) * 1);
    by += bob;
    R(ctx, 'rgba(10,20,27,.30)', bx - 4, by + 44, 96, 4);
    dith(ctx, '#6a5a34', bx - 6, by + 34, 100, 8, 0);
    /* the body, with a tapered shoulder so it reads as a bottle and not a canister */
    var bw = bx + 16;
    R(ctx, OUT, bw, by, 58, 36);
    R(ctx, '#1e5a3a', bw + 1, by + 1, 56, 34);
    R(ctx, '#2f8a58', bw + 3, by + 3, 52, 14);
    R(ctx, '#7ac48a', bw + 5, by + 4, 40, 3);
    R(ctx, '#164a30', bw + 3, by + 24, 52, 11);
    R(ctx, '#0e3a24', bw + 3, by + 32, 52, 3);
    R(ctx, OUT, bx + 6, by + 8, 12, 20);
    R(ctx, '#1e5a3a', bx + 7, by + 9, 10, 18);
    R(ctx, '#2f8a58', bx + 8, by + 10, 4, 6);
    /* rolled parchment inside the glass */
    R(ctx, '#8a7448', bx + 22, by + 10, 34, 15);
    R(ctx, '#e8d5a7', bx + 23, by + 11, 32, 12);
    R(ctx, '#c9b184', bx + 23, by + 20, 32, 2);
    for (var ln = 0; ln < 3; ln++) R(ctx, '#8a7448', bx + 26, by + 14 + ln * 3, 22 - ln * 4, 1);
    R(ctx, '#a4161a', bx + 30, by + 20, 6, 2);
    P(ctx, '#fff3b0', bx + 10, by + 7); P(ctx, '#fff3b0', bx + 11, by + 7); P(ctx, '#fffbe0', bx + 10, by + 8);
    /* cork */
    R(ctx, OUT, bx - 10, by + 8, 18, 16);
    R(ctx, '#a8761a', bx - 9, by + 9, 16, 14);
    R(ctx, '#c9973f', bx - 9, by + 9, 3, 14);
    dith(ctx, '#8a5a10', bx - 9, by + 20, 8, 3, 0);
    /* the heavy leather pouch, bulging with 2,500 gold coins */
    var qx = 258, qy = 166;
    R(ctx, 'rgba(10,20,27,.30)', qx - 6, qy + 46, 88, 4);
    function bag(y, w, col) { R(ctx, col, qx + 38 - w / 2, y, w, 1); }
    for (var bi = 0; bi < 32; bi++) {
      var w2 = bi < 4 ? 18 + bi * 3 : bi < 8 ? 30 + (bi - 4) * 5 : 50 + Math.round(Math.sin((bi - 8) / 24 * Math.PI) * 12);
      bag(qy + 8 + bi, w2, OUT);
      bag(qy + 9 + bi, w2 - 2, bi < 2 ? '#b87a4a' : '#9a6a3a');
    }
    for (var bj = 0; bj < 22; bj++) {
      var w3 = 30 + Math.round(Math.sin(bj / 22 * Math.PI) * 18);
      R(ctx, '#b87a4a', qx + 38 - w3 / 2 + 2, qy + 14 + bj, 5, 1);
      R(ctx, '#6b4423', qx + 38 + w3 / 2 - 5, qy + 14 + bj, 4, 1);
    }
    /* narrow rope collar and knot at the neck */
    R(ctx, OUT, qx + 26, qy + 4, 24, 7);
    R(ctx, '#6b4423', qx + 27, qy + 5, 22, 5);
    R(ctx, '#c9973f', qx + 27, qy + 7, 22, 2);
    R(ctx, '#a8761a', qx + 27, qy + 9, 22, 1);
    R(ctx, '#c9973f', qx + 35, qy + 10, 7, 3); R(ctx, '#8a5a10', qx + 38, qy + 10, 2, 3);
    /* leather seam and a stitched patch */
    R(ctx, '#6b4423', qx + 37, qy + 17, 1, 20);
    for (var st2 = 0; st2 < 4; st2++) P(ctx, '#c9973f', qx + 37, qy + 19 + st2 * 4);
    R(ctx, '#5a3a1c', qx + 22, qy + 28, 9, 8); R(ctx, '#8a6030', qx + 23, qy + 29, 7, 1);
    for (var st3 = 0; st3 < 3; st3++) P(ctx, '#c9973f', qx + 23 + st3 * 3, qy + 30);
    /* coins heaped in the open mouth and spilled on the sand */
    function coin(x, y) { R(ctx, '#8a5a0a', x, y, 6, 4); R(ctx, '#f9c74f', x + 1, y, 4, 3); P(ctx, '#fff3b0', x + 1, y); }
    coin(qx + 24, qy - 2); coin(qx + 32, qy - 4); coin(qx + 41, qy - 1); coin(qx + 49, qy + 1);
    coin(qx + 6, qy + 44); coin(qx + 22, qy + 48); coin(qx + 59, qy + 44);
    coin(qx - 8, qy + 42); coin(qx + 70, qy + 41); coin(qx + 44, qy + 47);
    /* the stray seagull, eyeing the glitter */
    var gx = 372, gy = 178 + Math.round(Math.sin(t * 1.2) * 1);
    R(ctx, 'rgba(10,20,27,.24)', gx - 12, gy + 26, 30, 3);
    R(ctx, OUT, gx - 2, gy + 6, 14, 20);
    R(ctx, '#f4f4f0', gx - 1, gy + 7, 12, 18);
    R(ctx, '#d8dce0', gx + 5, gy + 8, 6, 16);
    R(ctx, '#f4f4f0', gx - 6, gy + 10, 8, 12);
    R(ctx, '#d8dce0', gx - 6, gy + 18, 8, 4);
    R(ctx, OUT, gx + 8, gy - 4, 12, 12);
    R(ctx, '#f4f4f0', gx + 9, gy - 3, 10, 10);
    R(ctx, '#e0b040', gx + 16, gy + 2, 6, 3);
    P(ctx, '#1b110c', gx + 14, gy); P(ctx, '#1b110c', gx + 15, gy);
    P(ctx, '#e0b040', gx + 11, gy + 8);
    R(ctx, OUT, gx + 1, gy + 24, 3, 4); R(ctx, '#e0b040', gx + 1, gy + 24, 3, 1);
    R(ctx, OUT, gx + 8, gy + 24, 3, 4); R(ctx, '#e0b040', gx + 8, gy + 24, 3, 1);
    /* gull tracks and two wet footprints leading back up the beach */
    for (var tr = 0; tr < 6; tr++) { P(ctx, '#5a4a28', gx - 26 + tr * 5, gy + 28); P(ctx, '#5a4a28', gx - 24 + tr * 5, gy + 29); }
    R(ctx, '#6a5a34', 96, 190, 4, 7); R(ctx, '#6a5a34', 100, 198, 4, 7);
    R(ctx, '#6a5a34', 88, 208, 4, 7); R(ctx, '#6a5a34', 84, 216, 4, 7);
    /* warm glint on the glass and the gold, two-frame */
    if (Math.sin(t * 4) > 0.2) { P(ctx, '#ffffff', bx + 46, by + 5); P(ctx, '#fffbe0', bx + 47, by + 5); P(ctx, '#ffe08a', qx + 34, qy + 4); }
  }

  /* ------------------------------------------------------------ panel 3: dawn over Golden Sands */
  function panelDawn(ctx, t) {
    var sky = ['#2a3a52', '#3a4a60', '#5a5a68', '#8a6a58', '#b87a48', '#d8943c', '#eeae3f', '#f9c74f', '#ffe08a'];
    for (var i = 0; i < sky.length; i++) R(ctx, sky[i], 0, i * 14, W, 14);
    for (var s = 1; s < sky.length; s++) dith(ctx, sky[s - 1], 0, s * 14 - 3, W, 4, s);
    /* sun climbing out of the sea */
    var sy = 102 - Math.round(Math.sin(t * 0.3) * 2);
    dith(ctx, 'rgba(255,224,138,.30)', 272, sy - 4, 60, 12, 0);
    dith(ctx, '#ffe08a', 276, sy, 52, 8, 0);
    for (var ry = 0; ry < 18; ry++) {
      var w2 = Math.round(Math.sqrt(1 - Math.pow((ry - 9) / 18, 2)) * 30);
      R(ctx, ry < 4 ? '#fff3b0' : ry < 12 ? '#ffe08a' : '#f9c74f', 302 - w2, sy + ry, w2 * 2, 1);
    }
    dith(ctx, 'rgba(255,224,138,.30)', 0, 96, W, 40, 0);
    /* long flat cloud bars */
    R(ctx, '#8a6a58', 40, 58, 150, 5); R(ctx, '#b88058', 40, 58, 150, 1);
    R(ctx, '#7a5a50', 290, 40, 140, 6); R(ctx, '#c08050', 290, 40, 140, 1);
    R(ctx, '#8a6a58', 180, 78, 110, 4);
    /* sea with a sun road */
    R(ctx, '#1d5a68', 0, 126, W, 66);
    R(ctx, '#2f7a80', 0, 126, W, 2);
    for (var r = 0; r < 6; r++) {
      dith(ctx, r < 3 ? '#3a8a8a' : '#2a6a74', 0, 132 + r * 10, W, 3, r);
      var rw = 60 + r * 22;
      for (var k = 0; k < 5; k++) R(ctx, k & 1 ? '#fff3b0' : '#f9c74f', 302 - rw / 2 + k * (rw / 5), 134 + r * 10, 5, 1);
    }
    /* far headland and the harbour town */
    R(ctx, '#4a5a3a', 0, 118, 130, 10);
    dith(ctx, '#3a4a2a', 0, 120, 130, 8, 0);
    R(ctx, '#4a2a14', 40, 90, 68, 6); R(ctx, '#6b4423', 47, 86, 54, 6); R(ctx, '#8a5a30', 60, 82, 28, 6);
    R(ctx, '#5a3a1c', 44, 96, 60, 26);
    R(ctx, '#6b4423', 46, 98, 56, 22);
    R(ctx, '#8a5a30', 44, 94, 60, 4);
    /* hanging inn sign */
    R(ctx, '#2a1a10', 108, 98, 2, 7); R(ctx, '#3a2416', 102, 105, 13, 7); R(ctx, '#c9973f', 103, 106, 11, 5); P(ctx, '#f9c74f', 108, 108);
    R(ctx, '#2a1a10', 44, 94, 3, 28); R(ctx, '#2a1a10', 101, 94, 3, 28);
    R(ctx, '#f9c74f', 54, 104, 10, 8); R(ctx, '#ffd166', 55, 105, 8, 6);
    R(ctx, '#f9c74f', 82, 104, 10, 8); R(ctx, '#ffd166', 83, 105, 8, 6);
    R(ctx, '#3a2416', 66, 112, 8, 12);
    /* chimney smoke, pixel puffs rising and drifting */
    for (var sm = 0; sm < 6; sm++) {
      var ph = (t * 0.35 + sm / 6) % 1;
      P(ctx, ph < 0.4 ? '#e8e0cc' : ph < 0.75 ? '#c8c4b8' : '#a8a89c', 76 + Math.round(Math.sin(ph * 7 + sm) * 5) + Math.round(ph * 10), 92 - ph * 40);
      P(ctx, '#d8d4c8', 77 + Math.round(Math.sin(ph * 7 + sm) * 5) + Math.round(ph * 10), 93 - ph * 40);
    }
    R(ctx, '#3a2416', 74, 86, 4, 10);
    /* pier running out from the tavern shore, gently angling away */
    for (var d = 0; d < 10; d++) {
      var dx = 138 + d * 32, dy = 148 + d * 2;
      R(ctx, '#2a1a10', dx, dy, 34, 6); R(ctx, '#6b4423', dx, dy, 34, 4); R(ctx, '#8a5a30', dx, dy, 34, 1);
      R(ctx, '#2a1a10', dx + 4, dy + 6, 3, 16); R(ctx, '#3a2416', dx + 4, dy + 6, 1, 16);
      R(ctx, '#2a1a10', dx + 26, dy + 6, 3, 14);
      if (d % 2) R(ctx, '#caf0f8', dx + 8, dy + 18, 7, 1);
    }
    /* palms swaying at both edges */
    function palm(x, y, sway, sc) {
      R(ctx, '#3a2416', x, y, 4, 22 * sc);
      R(ctx, '#5a3a1c', x, y, 1, 22 * sc);
      for (var f = 0; f < 5; f++) {
        var a = -0.5 + f * 0.25, ex = x + 2 + Math.round(Math.sin(a + sway) * 16 * sc), ey = y - 4 + Math.round(Math.cos(a + sway) * 7 * sc);
        for (var q = 1; q <= 6; q++) R(ctx, q > 3 ? '#2f6a3a' : '#3f8a48', x + 2 + (ex - x - 2) * q / 6, y - 2 + (ey - y + 2) * q / 6, 2, 2);
      }
      R(ctx, '#7a5028', x + 1, y - 3, 2, 2);
    }
    palm(18, 150, Math.sin(t * 1.1) * 0.12, 1.4);
    palm(444, 168, Math.sin(t * 0.9 + 1) * 0.12, 1.6);
    /* beach foreground */
    R(ctx, '#c9973f', 0, 196, W, 40);
    R(ctx, '#e0b45f', 0, 196, W, 3);
    dith(ctx, '#a87a3a', 0, 212, W, 24, 1);
    R(ctx, '#f4d58d', 0, 192, W, 4);
    /* gulls wheeling */
    for (var g3 = 0; g3 < 4; g3++) {
      var gpx = 60 + g3 * 108 + Math.round(Math.sin(t * 0.7 + g3) * 16);
      var gpy = 24 + (g3 % 2) * 22 + Math.round(Math.cos(t * 1.1 + g3) * 4);
      var flap = Math.floor(t * 3 + g3) % 2;
      R(ctx, '#2a2a30', gpx, gpy, 2, 1);
      if (flap) { R(ctx, '#2a2a30', gpx - 3, gpy - 2, 4, 1); R(ctx, '#2a2a30', gpx + 2, gpy - 2, 4, 1); }
      else { R(ctx, '#2a2a30', gpx - 4, gpy + 1, 5, 1); R(ctx, '#2a2a30', gpx + 2, gpy + 1, 5, 1); }
      P(ctx, '#f4ecd8', gpx + 1, gpy);
    }
    /* light shafts, flat dithered wedges only */
    for (var sh = 0; sh < 4; sh++) dith(ctx, 'rgba(255,243,176,.13)', 240 + sh * 40, 40 + sh * 6, 16, 90, sh);
  }

  /* ------------------------------------------------------------ the captain on the sand (panel 1) */
  function prone(ctx, x, y, t) {
    var L = look(), p = L.p, S1 = L.skin, HR = L.hair, RG = L.rag, HT = L.hat;
    var br = Math.round(Math.sin(t * 1.6) * 1);
    /* pressed sand and a long shadow under the body */
    dith(ctx, 'rgba(10,20,27,.26)', x - 38, y + 1, 70, 4, 0);
    R(ctx, 'rgba(10,20,27,.16)', x - 34, y + 3, 64, 2);
    /* one flat silhouette, so the body reads as a body and not a stack of crates */
    R(ctx, OUT, x - 34, y - 16 + br, 15, 12);            /* head */
    R(ctx, OUT, x - 23, y - 14 + br, 10, 12);            /* neck + shoulder */
    R(ctx, OUT, x - 15, y - 14 + br, 17, 12);            /* chest */
    R(ctx, OUT, x + 1, y - 11 + br, 9, 9);               /* hip */
    R(ctx, OUT, x + 9, y - 9 + br, 11, 7);               /* legs */
    R(ctx, OUT, x + 19, y - 8 + br, 11, 7);              /* boots */
    R(ctx, OUT, x - 25, y - 4 + br, 9, 3);               /* arm on the sand */
    R(ctx, OUT, x - 27, y - 3 + br, 4, 2);               /* hand */
    R(ctx, S1[2], x - 33, y - 15 + br, 13, 10);          /* face */
    R(ctx, S1[3], x - 31, y - 14 + br, 9, 2);
    R(ctx, S1[1], x - 33, y - 7 + br, 13, 2);
    R(ctx, RG[1], x - 22, y - 13 + br, 23, 10);          /* the chosen coat */
    R(ctx, RG[2], x - 21, y - 13 + br, 21, 3);
    R(ctx, RG[0], x - 21, y - 6 + br, 21, 2);
    R(ctx, '#2a3a52', x + 2, y - 10 + br, 7, 7);         /* trousers */
    R(ctx, '#3a4e6a', x + 9, y - 8 + br, 10, 2);
    R(ctx, '#3a2416', x + 20, y - 7 + br, 9, 5);         /* boots */
    R(ctx, '#5a3a1c', x + 20, y - 7 + br, 9, 1);
    R(ctx, S1[2], x - 24, y - 3 + br, 7, 1);             /* arm */
    R(ctx, '#1b110c', x - 30, y - 11 + br, 3, 1);        /* shut eye */
    R(ctx, '#7a3a2a', x - 30, y - 8 + br, 4, 1);
    R(ctx, S1[1], x - 34, y - 9 + br, 1, 1);             /* nose */
    R(ctx, HR[1], x - 33, y - 16 + br, 13, 3);           /* hair */
    R(ctx, HR[0], x - 33, y - 16 + br, 3, 8);
    if ((p.beard | 0) >= 2) R(ctx, HR[1], x - 32, y - 8 + br, 9, 3);
    if (p.patch) R(ctx, '#0a141b', x - 31, y - 13 + br, 4, 3);
    if (p.scar) P(ctx, '#8a4a3a', x - 27, y - 13 + br);
    P(ctx, '#e0a93a', x - 3, y - 8 + br);                /* belt buckle */
    /* the hat, knocked off beside his head */
    R(ctx, OUT, x - 40, y - 2 + br, 16, 2); R(ctx, HT[1], x - 39, y - 2 + br, 14, 1);
    R(ctx, OUT, x - 36, y - 8 + br, 10, 7); R(ctx, HT[0], x - 35, y - 7 + br, 8, 5);
    R(ctx, '#c9a227', x - 35, y - 4 + br, 8, 1);
    /* a groggy pixel puff now and then */
    if (Math.floor(t * 2) % 2) { P(ctx, '#caf0f8', x - 36, y - 19 + br); P(ctx, '#caf0f8', x - 24, y - 23 + br); }
  }
  /* a compact standing / kneeling captain in the chosen look, used by the wake-up */
  function standCaptain(ctx, x, y, L, mode, k) {
    var S1 = L.skin, HR = L.hair, RG = L.rag, HT = L.hat, p = L.p;
    var coat = RG[1], coat2 = RG[2];
    var knee = mode === 'kneel' ? Math.round(4 * Math.min(1, k * 2)) : 0;
    var hipY = y - 12 + knee;
    R(ctx, 'rgba(10,20,27,.30)', x - 9, y + 2, 20, 3);
    if (mode === 'kneel') {
      /* one knee planted, one boot forward */
      R(ctx, OUT, x - 8, y - 10, 8, 12); R(ctx, '#2a3a52', x - 7, y - 9, 6, 10);
      R(ctx, OUT, x + 2, y - 12, 7, 8); R(ctx, '#2a3a52', x + 3, y - 11, 5, 6);
      R(ctx, OUT, x - 9, y - 2, 9, 4); R(ctx, '#3a2416', x - 8, y - 1, 8, 2);
      R(ctx, OUT, x + 1, y - 6, 8, 4); R(ctx, '#3a2416', x + 2, y - 5, 7, 2);
    } else {
      R(ctx, OUT, x - 7, hipY, 6, y - hipY + 1); R(ctx, '#2a3a52', x - 6, hipY + 1, 4, y - hipY - 1);
      R(ctx, OUT, x + 2, hipY, 6, y - hipY + 1); R(ctx, '#2a3a52', x + 3, hipY + 1, 4, y - hipY - 1);
      R(ctx, OUT, x - 8, y - 2, 7, 4); R(ctx, '#3a2416', x - 7, y - 1, 6, 2);
      R(ctx, OUT, x + 2, y - 2, 7, 4); R(ctx, '#3a2416', x + 3, y - 1, 6, 2);
    }
    /* torso */
    var ty = knee ? y - 24 : y - 26;
    R(ctx, OUT, x - 8, ty, 16, knee ? 15 : 15);
    R(ctx, coat, x - 7, ty + 1, 14, 12);
    R(ctx, coat2, x - 7, ty + 1, 14, 3);
    R(ctx, RG[3], x - 6, ty + 9, 12, 2);
    R(ctx, '#3a2416', x - 7, ty + 10, 14, 2);
    P(ctx, '#e0a93a', x - 1, ty + 10);
    /* arms: one braced, one brushing sand off the coat */
    R(ctx, OUT, x - 11, ty + 2, 4, 9); R(ctx, S1[2], x - 10, ty + 3, 2, 7);
    if (mode === 'brush') {
      var bx = x + 7 + Math.round(Math.sin(k * 18) * 3);
      R(ctx, OUT, bx, ty + 4, 4, 8); R(ctx, S1[2], bx + 1, ty + 5, 2, 5);
      for (var d = 0; d < 3; d++) P(ctx, '#c9973f', bx + Math.round(Math.sin(k * 9 + d) * 4), ty + 12 + d);
    } else if (mode === 'kneel') {
      R(ctx, OUT, x + 6, ty + 6, 4, 8); R(ctx, S1[2], x + 7, ty + 7, 2, 6);
    } else {
      R(ctx, OUT, x + 7, ty + 2, 4, 9); R(ctx, S1[2], x + 8, ty + 3, 2, 7);
    }
    /* head */
    var hy = ty - 12;
    R(ctx, OUT, x - 7, hy, 14, 13);
    R(ctx, S1[2], x - 6, hy + 1, 12, 11);
    R(ctx, S1[3], x - 5, hy + 2, 10, 2);
    P(ctx, '#1b110c', x - 4, hy + 5); P(ctx, '#1b110c', x + 2, hy + 5);
    R(ctx, '#7a3a2a', x - 3, hy + 9, 5, 1);
    R(ctx, HR[1], x - 7, hy - 1, 14, 3);
    if ((p.beard | 0) >= 2) R(ctx, HR[1], x - 5, hy + 9, 9, 3);
    if (p.scar) P(ctx, '#8a4a3a', x + 5, hy + 3);
    /* hat */
    if ((p.hat | 0) === 0) { R(ctx, OUT, x - 9, hy - 6, 18, 4); R(ctx, HT[0], x - 8, hy - 5, 16, 2); R(ctx, '#c9a227', x - 9, hy - 2, 18, 1); }
    else if ((p.hat | 0) === 1) { R(ctx, OUT, x - 8, hy - 5, 16, 4); R(ctx, HT[0], x - 7, hy - 4, 14, 2); R(ctx, HT[1], x - 9, hy - 1, 18, 1); }
    else if ((p.hat | 0) === 2) { R(ctx, HT[0], x - 7, hy - 3, 14, 3); R(ctx, HT[0], x - 1, hy - 7, 4, 4); R(ctx, HT[1], x + 2, hy - 2, 6, 2); }
    else { R(ctx, HT[1], x - 7, hy - 2, 14, 2); }
    if (p.patch) { R(ctx, '#0a141b', x - 1, hy + 4, 5, 3); R(ctx, '#2a1a10', x - 2, hy + 4, 1, 3); }
  }

  /* ------------------------------------------------------------ wake-up overlay (world space) */
  function wakeActor(ctx, t) {
    var g = G(); if (!g || !g.player) return;
    var p = g.player, L = look(), k = S.wake;
    var b = (window.Arc && Arc.bottlePos) ? Arc.bottlePos() : null;
    /* surf foam washing up to the boots, then draining back */
    var ph = (k * 0.42) % 1, reach = Math.round(Math.sin(Math.min(1, ph) * Math.PI) * 14);
    R(ctx, '#e8fbff', p.x - 34, p.y + 5 - reach, 68, 2);
    R(ctx, '#ffffff', p.x - 26, p.y + 4 - reach, 52, 1);
    dith(ctx, '#caf0f8', p.x - 40, p.y + 7 - reach, 80, 3, 1);
    for (var f = 0; f < 6; f++) R(ctx, '#ffffff', p.x - 32 + f * 13, p.y + 3 - reach, 7, 1);
    if (S.phase === 'wake') {
      if (k < 1.05) prone(ctx, p.x, p.y, t);
      else if (k < 1.95) {
        standCaptain(ctx, p.x, p.y, L, 'kneel', (k - 1.05) / 0.9);
        /* sweat drop and dizzy stars */
        var bob = Math.round(Math.sin(k * 9) * 2);
        R(ctx, '#90e0ef', p.x + 11, p.y - 36 + bob, 2, 3);
        P(ctx, '#e8fbff', p.x + 11, p.y - 36 + bob);
        var rot = k * 6;
        for (var q = 0; q < 3; q++) {
          var a = rot + q * 2.09;
          P(ctx, q === 1 ? '#ffd166' : '#fff3b0', p.x + Math.round(Math.cos(a) * 13), p.y - 44 + Math.round(Math.sin(a) * 5));
        }
      } else {
        standCaptain(ctx, p.x, p.y, L, 'brush', k - 1.95);
        /* sand puffs off the coat */
        for (var d = 0; d < 4; d++) {
          var pp = (k - 1.95) * 2 + d * 0.25;
          if (pp < 1) P(ctx, d & 1 ? '#c9973f' : '#e0b45f', p.x + 8 + Math.round(pp * 10), p.y - 14 - Math.round(pp * 6) + d * 3);
        }
      }
      /* the crab scuttles away from the camp */
      var cx = p.x + 16 + Math.round(k * 9), cy = p.y + 12 - Math.round(Math.sin(k * 3) * 1);
      R(ctx, '#c2351a', cx, cy, 7, 4); R(ctx, '#8f1d10', cx + 1, cy + 3, 5, 1);
      R(ctx, '#c2351a', cx - 2, cy + 1, 3, 2); R(ctx, '#c2351a', cx + 6, cy + 1, 4, 2);
      P(ctx, '#1b110c', cx + 6, cy); P(ctx, '#1b110c', cx + 7, cy + 1);
      var legs = Math.floor(k * 10) % 2;
      for (var l2 = 0; l2 < 3; l2++) { P(ctx, '#8f1d10', cx + 1 + l2 * 2, cy + 4 + legs); P(ctx, '#8f1d10', cx + 1 + l2 * 2, cy + 4 - legs); }
    }
    /* the pouch and the corked bottle beside the captain */
    if (b) {
      pouch(ctx, b.x + 12, b.y + 4);
      if (S.phase === 'wake' && k > 2.35 || S.phase === 'done' || S.phase === 'golden') {
        if (!b.done) {
          beacon(ctx, b.x + 4, b.y - 3, t);
          /* the same glint kisses the gold spilling out of the pouch */
          if (Math.sin(t * 5) > 0.1) {
            P(ctx, '#fff3b0', b.x + 18, b.y + 3); P(ctx, '#fffbe0', b.x + 19, b.y + 2); P(ctx, '#f9c74f', b.x + 20, b.y + 4);
          }
        }
      }
    }
  }
  function pouch(ctx, x, y) {
    R(ctx, 'rgba(10,20,27,.30)', x - 2, y + 4, 20, 3);
    R(ctx, OUT, x, y - 5, 17, 11);
    R(ctx, '#5a3a1c', x + 1, y - 4, 15, 9);
    R(ctx, '#7a5028', x + 3, y - 2, 11, 5);
    R(ctx, '#8a6030', x + 3, y - 3, 11, 2);
    R(ctx, '#c9973f', x + 5, y, 7, 1);
    R(ctx, '#3a2416', x + 8, y - 5, 2, 2);
    R(ctx, '#f9c74f', x - 1, y + 4, 3, 2); R(ctx, '#ffe08a', x + 13, y + 3, 3, 2);
  }
  function beacon(ctx, x, y, t) {
    var bob = Math.round(Math.sin(t * 4) * 2);
    var hot = Math.sin(t * 5) > 0;
    /* pulsing amber quest pin, tip on the bottle, never invisible */
    var bx = x - 4, by = y - 11 + bob;
    for (var r = 0; r < 7; r++) {
      var w = r < 4 ? 3 + r * 2 : 9 - (r - 3) * 2;
      R(ctx, '#7a5a1e', bx + (9 - w) / 2, by + r, w, 1);
      if (w > 2) R(ctx, (r < 2 || hot) ? '#ffe08a' : '#f9c74f', bx + (9 - w) / 2 + 1, by + r, w - 2, 1);
    }
    R(ctx, '#7a5a1e', bx + 3, by + 7, 3, 3);
    R(ctx, hot ? '#ffe08a' : '#f9c74f', bx + 4, by + 7, 1, 2);
    P(ctx, '#fffbe0', bx + 2, by + 1);
    dith(ctx, 'rgba(249,199,79,.30)', bx - 3, by + 2, 15, 10, hot ? 0 : 1);
  }

  /* ------------------------------------------------------------ flow */
  function begin() {
    if (window.Game && Game.newGame) Game.newGame();       /* the run exists underneath the cutscene */
    var g = G();
    if (!g) return;
    g.state = 'intro';
    S.phase = 'fadein'; S.t = 0; S.panel = 0; S.chars = 0; S.fade = 1; S.wake = 0;
    S.talk = false; S.sfxT = 0; S.crab = 0; S.look = (window.Pirate && Pirate.look) ? Pirate.look() : null;
    bakeBust();
    sfx('wave');
  }
  function startFade(next) {
    if (S.phase === 'fadeout') return;
    S.phase = 'fadeout'; S.next = next; S.t = 0;
  }
  function nextPanel() {
    if (S.panel >= 2) { startFade(startWake); return; }
    startFade(function () { S.panel++; S.chars = 0; S.phase = 'fadein'; S.fade = 1; });
  }
  function skip() {
    var g = G(); if (!g) return;
    if (S.phase === 'wake' || S.phase === 'done' || S.phase === 'idle') return;
    if (g.state === 'intro') { S.phase = 'fadeout'; S.next = startWake; S.fade = 0.7; sfx('ui'); }
  }
  function pressA() {
    if (S.phase === 'fadein') { S.fade = 0; S.phase = 'panel'; return; }
    if (S.phase !== 'panel') return;
    var full = CAPTIONS[S.panel] || '';
    if (S.chars < full.length) { S.chars = full.length; sfx('ui'); return; }
    nextPanel();
  }
  /* a strip of Golden Sands sand with the surf a step below it, nearest to the outpost spawn */
  function beachSpot() {
    if (!window.World) return null;
    var g = G(); if (!g || !g.player) return null;
    /* the painted map knows its own wake-up cove; use it instead of hunting tiles
     * under a canvas whose shoreline may sit at a different pixel */
    if (window.RasterIsland && RasterIsland.mapAt) {
      var rm = RasterIsland.mapAt(g.player.x, g.player.y);
      if (rm && rm.col && rm.col.spawn) return { x: rm.ox + rm.col.spawn.x, y: rm.oy + rm.col.spawn.y };
    }
    var T = World.T, is = World.islandAt(g.player.x, g.player.y);
    if (!is && World.islands) for (var i = 0; i < World.islands.length; i++) if (/GOLDEN SANDS/i.test(World.islands[i].name || '')) is = World.islands[i];
    if (!is || !is.bounds) return null;
    var bd = is.bounds, best = null, bestScore = 1e9;
    var props = World.props || [], inter = World.interacts || [];
    var stands = (window.EmissaryTable && EmissaryTable.spots) ? EmissaryTable.spots() : [];
    for (var ty = bd.y0 * 16; ty <= (bd.y1 + 1) * 16; ty += 8) {
      for (var tx = bd.x0 * 16; tx <= (bd.x1 + 1) * 16; tx += 8) {
        if (World.at(tx, ty) !== T.SAND) continue;
        var wet = 0;
        for (var d = 16; d <= 40; d += 8) {
          var below = World.at(tx, ty + d);
          if (below === T.SHALLOW || below === T.DEEP || below === T.SANDBAR) wet += (40 - d) / 8;
        }
        if (wet < 2) continue;
        /* keep the captain off the emissary tables and out of the doorway clutter */
        var pd = 1e9, id = 1e9, sd = 1e9;
        for (var pi = 0; pi < props.length; pi++) if (props[pi]) pd = Math.min(pd, Math.hypot(props[pi].x - tx, props[pi].y - ty));
        for (var ii = 0; ii < inter.length; ii++) if (inter[ii]) id = Math.min(id, Math.hypot(inter[ii].x - tx, inter[ii].y - ty));
        for (var si = 0; si < stands.length; si++) if (stands[si]) sd = Math.min(sd, Math.hypot(stands[si].x - tx, stands[si].y - ty));
        if (pd < 60 || id < 150 || sd < 40) continue;
        var score = Math.abs(tx - g.player.x) + Math.abs(ty - g.player.y) + Math.max(0, 100 - pd) * 2;
        if (score < bestScore) { bestScore = score; best = { x: tx, y: ty }; }
      }
    }
    return best;
  }
  function startWake() {
    var g = G(); if (!g) return;
    S.phase = 'wake'; S.wake = 0; S.fade = 1; S.talk = false;
    g.state = 'wake'; g.mode = 'foot'; g.dialog = null; g.deckHold = false;
    /* the captain comes to on the shoreline, not in the middle of the promenade */
    var spot = beachSpot();
    if (spot) {
      g.player.x = spot.x; g.player.y = spot.y;
      var b = (window.Arc && Arc.bottlePos) ? Arc.bottlePos() : null;
      if (b) {
        var T = window.World ? World.T : null;
        var off = [[20, 2], [-20, 2], [0, 10], [0, -10]], side = null;
        for (var oi = 0; oi < off.length; oi++) {
          if (!T || World.at(spot.x + off[oi][0], spot.y + off[oi][1]) === T.SAND) { side = off[oi]; break; }
        }
        b.x = spot.x + (side ? side[0] : 20); b.y = spot.y + (side ? side[1] : 2);
      }
    }
    g.player.dir = 'down';
    g.camZoomFx = 1.6; g.cam.x = g.player.x; g.cam.y = g.player.y - 10; g.camLock = null;
    sfx('wave');
  }
  function openTalk() {
    var g = G(); if (!g) return;
    S.phase = 'golden';
    g.camZoomFx = null; g.state = 'play';
    g.cam.x = g.player.x; g.cam.y = g.player.y;
    bakeBust();
    if (window.Portraits) {
      Portraits.say('capgen', LINES, null, {
        onClose: function () {
          S.phase = 'done';
          if (window.Game && Game.save) Game.save();
        }
      });
    }
  }
  function finishWake() {
    if (S.phase !== 'wake') return;
    S.wake = 2.9;
    openTalk();
  }
  function update(dt) {
    var g = G(); if (!g) return;
    S.t += dt;
    if (g.state === 'intro') {
      if (S.phase === 'fadein') {
        S.fade = Math.max(0, S.fade - dt / 0.5);
        if (S.fade <= 0) S.phase = 'panel';
      } else if (S.phase === 'panel') {
        S.chars = Math.min(CAPTIONS[S.panel].length, S.chars + dt * 46);
        S.sfxT += dt;
        if (S.sfxT > 2.6) {
          S.sfxT = 0;
          sfx(S.panel === 0 ? 'anchor' : 'wave');
        }
      } else if (S.phase === 'fadeout') {
        S.fade = Math.min(1, S.fade + dt / 0.3);
        if (S.fade >= 1) {
          var n = S.next; S.next = null;
          if (n) n();
        }
      }
    } else if (g.state === 'wake') {
      S.wake += dt;
      S.fade = Math.max(0, S.fade - dt / 0.75);
      g.cam.x = g.player.x;
      g.cam.y = g.player.y - 10;
      g.camZoomFx = 1.6 + Math.min(1, S.wake / 2.5) * 0.35;   /* a slow push in as he rises */
      S.crab += dt;
      if (S.wake > 2.75 && !S.talk) { S.talk = true; openTalk(); }
    }
  }

  /* ------------------------------------------------------------ drawing */
  function drawFade(ctx) {
    if (S.fade <= 0.001) return;
    dith(ctx, 'rgba(3,7,10,' + S.fade.toFixed(3) + ')', 0, 0, W, H, 0);
    dith(ctx, 'rgba(3,7,10,' + S.fade.toFixed(3) + ')', 0, 0, W, H, 1);
    if (S.fade > 0.98) R(ctx, '#03070a', 0, 0, W, H);
  }
  function draw(ctx) {
    var hot = [];
    if (S.phase === 'panel' || S.phase === 'fadein' || S.phase === 'fadeout') {
      if (S.panel === 0) panelStorm(ctx, S.t);
      else if (S.panel === 1) panelTide(ctx, S.t);
      else panelDawn(ctx, S.t);
      R(ctx, '#03070a', 0, 236, W, 2);
      /* caption parchment */
      Art.panel(ctx, 6, 240, 468, 74, 'parch');
      Art.text(ctx, HEADS[S.panel], 16, 246, { color: 'brown', shadow: null });
      var full = CAPTIONS[S.panel], shown = full.slice(0, Math.floor(S.chars));
      var lines = Art.wrap(shown, 72);
      for (var i = 0; i < Math.min(3, lines.length); i++) Art.text(ctx, lines[i], 16, 258 + i * 11, { color: 'ink', shadow: null });
      if (S.chars >= full.length) {
        Art.text(ctx, S.panel >= 2 ? '[A] WAKE UP' : '[A] NEXT', 464, 300, { color: 'brown', align: 'right', shadow: null });
      }
      /* panel marker and the skip button */
      Art.panel(ctx, 6, 6, 118, 18, 'dark');
      Art.text(ctx, (S.panel + 1) + ' / 3', 64, 11, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.panel(ctx, 380, 6, 94, 18, 'dark');
      Art.text(ctx, '[START] SKIP', 427, 11, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 380, y: 6, w: 94, h: 18, fn: skip });
      hot.push({ x: 0, y: 236, w: W, h: H - 236 });
      hot.push({ x: 0, y: 0, w: W, h: 236 });
      drawFade(ctx);
    }
    return hot;
  }
  function drawScreen(ctx) {
    if (S.phase === 'wake' || S.phase === 'golden') {
      /* golden-hour wash: flat dither at the edges, no gradient */
      dith(ctx, 'rgba(255,190,90,.14)', 0, 0, W, H, 0);
      dith(ctx, 'rgba(255,170,60,.10)', 0, 0, W, H, 1);
      for (var i = 0; i < 8; i++) {
        dith(ctx, 'rgba(249,199,79,' + (0.22 - i * 0.02).toFixed(2) + ')', 0, i * 4, W, 2, i);
        dith(ctx, 'rgba(249,199,79,' + (0.20 - i * 0.02).toFixed(2) + ')', 0, H - 6 - i * 4, W, 2, i);
      }
      Art.panel(ctx, 6, 6, 210, 18, 'dark');
      Art.text(ctx, S.phase === 'wake' ? 'GOLDEN SANDS - DAWN' : 'GOLDEN SANDS OUTPOST', 14, 11, { color: 'gold', shadow: 'dark' });
      if (S.phase === 'wake') {
        Art.panel(ctx, 6, 300, 150, 16, 'dark');
        Art.text(ctx, '[A] SKIP THE MOMENT', 14, 305, { color: 'teal', shadow: 'dark' });
      }
      if (S.fade > 0.001) drawFade(ctx);
    }
  }
  function tap(x, y) {
    var g = G(); if (!g) return;
    if (g.state === 'intro') {
      if (x >= 380 && x <= 474 && y >= 6 && y <= 24) { skip(); return; }
      pressA();
      return;
    }
    if (g.state === 'wake') { finishWake(); return; }
  }

  window.Intro = {
    begin: begin, update: update, draw: draw, drawScreen: drawScreen, tap: tap,
    pressA: pressA, skip: skip, finish: finishWake,
    /* emissary tables step out of the frame while the captain is face-down on their beach */
    quiet: function (x, y) {
      var g = G(); if (!g || !g.player) return false;
      var b = (window.Arc && Arc.bottlePos) ? Arc.bottlePos() : null;
      var reading = S.phase === 'done' && b && !b.done;
      if (S.phase !== 'wake' && S.phase !== 'golden' && !reading) return false;
      return Math.hypot(x - g.player.x, y - g.player.y) < 96;
    },
    state: function () { return S; }, bust: bakeBust
  };

  /* the amber bottle marker and the pouch live in the world layer */
  if (window.Extras && Extras.world) {
    Extras.world({
      actors: function (list, x0, y0, x1, y1) {
        var g = G();
        if (!g || (S.phase !== 'wake' && S.phase !== 'golden' && S.phase !== 'done')) return;
        if (!g.player) return;
        var p = g.player;
        if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) return;
        list.push({
          type: 'field', wake: true, x: p.x, y: p.y + 1,
          a: { draw: function (ctx, t) { wakeActor(ctx, t); } }
        });
      },
      post: function (ctx) {
        var g = G(); if (!g) return;
        if (S.phase === 'golden' || (S.phase === 'wake' && g.state === 'wake')) {
          dith(ctx, 'rgba(255,209,102,.08)', 0, 0, W, H, 0);
        }
      }
    });
  }
})();
