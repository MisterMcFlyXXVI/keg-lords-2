/* Keg Lords — boss visual overhaul: 112x72 Megalodon with a 3-frame jaw-unhinge breach, a 3-tentacle Kraken with
   5 articulated segments and suction-cup rows, and a 3/4-view cursed Skeleton Sloop. Replaces Px.meg / Px.skelly / Px.tentacle. */
(function () {
  'use strict';
  var OUT = '#0a0c18';
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, col, x, y, w, h, ph) { g.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1); }
  function outline(c, col) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) add.push(x, y);
    g.fillStyle = col || OUT; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function line(g, x0, y0, x1, y1, col, th) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); th = th || 1;
    for (var i = 0; i <= n; i++) { g.fillStyle = col; g.fillRect(Math.round(x0 + (x1 - x0) * i / n - (th - 1) / 2), Math.round(y0 + (y1 - y0) * i / n - (th - 1) / 2), th, th); }
  }
  function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0] + 0.5, pts[0][1] + 0.5); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0] + 0.5, pts[i][1] + 0.5); g.closePath(); g.fill(); }
  /* hard-edged polygon: fill then threshold the antialiasing away */
  function hard(c) { var g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), d = id.data; for (var i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0; g.putImageData(id, 0, 0); }
  /* organic ellipse dither: coverage falls off toward the rim so a monster shadow never reads as a box */
  function ellipseDith(ctx, cx, cy, rx, ry, col, lvl) {
    ctx.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var j = -ry; j <= ry; j++) for (var i = -rx; i <= rx; i++) {
      var q = (i * i) / (rx * rx) + (j * j) / (ry * ry);
      if (q > 1 || BAY[((cy + j) & 3) * 4 + ((cx + i) & 3)] >= lvl * (1 - q * 0.8)) continue;
      ctx.fillRect(cx + i, cy + j, 1, 1);
    }
  }

  /* ================================================================ RASTER PACK (assets/monsters)
     Painted sheets sliced by scripts/slice-monsters.mjs. Any missing or undecoded PNG falls
     back to the baked procedural art below, so encounters work offline or mid-load. */
  var MON = 'assets/monsters/';
  var IMGS = {};
  function loadMon(name) {
    if (Object.prototype.hasOwnProperty.call(IMGS, name)) return IMGS[name];
    if (typeof Image === 'undefined') { IMGS[name] = null; return null; }
    var im = new Image();
    im._ok = false;
    im.onload = function () { im._ok = true; };
    im.onerror = function () { im._ok = false; };
    im.src = MON + name + '.png';
    IMGS[name] = im;
    return im;
  }
  function monImg(name) { var im = loadMon(name); return (im && im._ok && im.naturalWidth) ? im : null; }
  var MEG_VARIANTS = ['shadowmaw', 'crested', 'ancient-terror', 'ashen-maw', 'hungering', 'shrouded-ghost', 'shark'];
  var MEG_NAME = {
    shadowmaw: 'SHADOWMAW', crested: 'CRESTED QUEEN', 'ancient-terror': 'ANCIENT TERROR',
    'ashen-maw': 'ASHEN MAW', hungering: 'HUNGERING ONE', 'shrouded-ghost': 'SHROUDED GHOST', shark: 'SHARK'
  };
  function megName(variant) { return MEG_NAME[variant] || 'MEGALODON'; }
  var MEG_POOL = {
    clear: ['shadowmaw', 'crested', 'shark', 'hungering'],
    storm: ['shrouded-ghost', 'ancient-terror', 'hungering'],
    roar: ['ashen-maw']
  };
  var MEG_POSE = { swim: 'fin', circle: 'fin', submerge: 'roar', charge: 'breach', breach: 'breach', roar: 'breach', stunned: 'dive' };
  function megVariant(v) {
    var wr = window.Px && Px.weatherFor ? Px.weatherFor(v) : 'clear';
    var pool = MEG_POOL[wr] || MEG_POOL.clear;
    var s = String((v && (v.id || v.toName || v.fromName)) || 'megalodon');
    var n = 0;
    for (var i = 0; i < s.length; i++) n = (n + s.charCodeAt(i) * (i + 3)) % 97;
    return pool[n % pool.length];
  }
  function megImg(variant, pose) {
    var key = MEG_POSE[pose] || 'fin';
    var v = MEG_VARIANTS.indexOf(variant) >= 0 ? variant : 'shadowmaw';
    return monImg(v === 'shark' ? 'shark-' + key : 'meg-' + v + '-' + key);
  }

  /* ================================================================ MEGALODON 112x72 */
  var BK = ['#111634', '#232b56', '#3e4a82', '#6678b4'];      /* deep-slate back */
  var BL = ['#7e8cb4', '#a8b4d4', '#cfd8ee', '#f4f7ff'];      /* pale belly */
  var GUM = ['#3a0a16', '#6a1424', '#9a2a38'];
  var SCAR = '#e8e4d0', BARN = ['#141018', '#b8b096', '#efe7cc'];
  var CY = 34;
  function bh(x) { return 17.5 * Math.pow(Math.sin(Math.PI * Math.min(1, (x + 7) / 98)), 0.75); }
  function megBody(jaw) {
    var c = cv(112, 72), g = c.getContext('2d'), HINGE = 40, drop = [0, 6, 14][jaw];
    for (var x = 0; x < 88; x++) {
      var half = bh(x), top = Math.round(CY - half * 0.98), bot = Math.round(CY + half * 0.84), mouth = Math.round(CY + 4 + (x < 8 ? -1 : 0));
      var jawPart = x < HINGE, d = jawPart ? Math.round(drop * (1 - x / HINGE)) : 0;
      for (var y = top; y <= bot; y++) {
        var yy = y, isJaw = jawPart && y > mouth;
        if (isJaw) yy = y + d;
        var v = (y - top) / Math.max(1, bot - top), col;
        if (v < 0.07) col = BK[3];
        else if (v < 0.20) col = (x & 1) ? BK[3] : BK[2];
        else if (v < 0.34) col = BK[2];
        else if (v < 0.42) col = ((x + y) & 1) ? BK[2] : BK[1];
        else if (v < 0.50) col = BK[1];
        else if (v < 0.56) col = ((x + y) & 1) ? BK[1] : BL[0];
        else if (v < 0.68) col = BL[0];
        else if (v < 0.76) col = ((x + y) & 1) ? BL[0] : BL[1];
        else if (v < 0.88) col = BL[1];
        else if (v < 0.96) col = BL[2];
        else col = BL[3];
        if (x % 11 === 3 && v > 0.12 && v < 0.34) col = BK[1];              /* lateral line pores */
        if (v > 0.46 && v < 0.50 && x % 3 === 1) col = BL[1];               /* pale flank seam */
        R(g, col, x, yy, 1, 1);
      }
      /* throat and gum ridge behind the open jaw */
      if (jawPart && d > 0) {
        for (var my = mouth + 1; my <= mouth + d; my++) {
          var depth = x / HINGE;
          R(g, depth > 0.7 ? '#2a0612' : ((x + my) & 1 ? '#5a0f20' : GUM[0]), x, my, 1, 1);
        }
        if (x % 7 === 2) R(g, '#7a1a2a', x, mouth + 1, 1, Math.max(1, d - 1));
      }
    }
    /* mouth: dark gum line, then two rows of irregular teeth */
    R(g, '#10132a', 1, CY + 2, 39, 1);
    R(g, GUM[1], 2, CY + 3, 37, 2); R(g, GUM[2], 2, CY + 3, 37, 1);
    for (var tx = 3; tx < 38; tx += 3) {
      var th = 2 + ((tx * 3) % 4), tw = ((tx + jaw) & 1) ? 2 : 3;
      R(g, '#10132a', tx - 1, CY + 4, tw + 2, th + 1);
      R(g, '#f4f7ff', tx, CY + 4, tw, th);
      R(g, '#c4cde4', tx + tw - 1, CY + 5, 1, Math.max(1, th - 1));
      R(g, '#ffffff', tx, CY + 4, 1, 1);
      if (jaw > 0) {
        var jy = CY + 4 + Math.round(drop * (1 - tx / HINGE)) + 1;
        R(g, '#10132a', tx, jy - th - 1, tw + 2, th + 2);
        R(g, '#e2e8f4', tx + 1, jy - th, tw - 1, th);
        R(g, '#ffffff', tx + 1, jy - th, 1, 1);
      }
    }
    if (jaw === 2) { R(g, '#8a1024', 18, CY + 13, 18, 3); R(g, '#c4303a', 20, CY + 13, 12, 1); }   /* tongue */
    /* five gill slits with a pale rim */
    for (var gi = 0; gi < 5; gi++) {
      line(g, '#0c0f26', 43 + gi * 3, CY - 11, 40 + gi * 3, CY + 2, 1);
      line(g, 44 + gi * 3, CY - 11, 41 + gi * 3, CY + 2, BK[3], 1);
    }
    /* battle scars: pale healed cuts with a shadowed edge */
    [[16, CY - 13, 33, CY - 4], [52, CY - 12, 67, CY - 1], [24, CY + 2, 35, CY + 8], [58, CY + 5, 66, CY + 11]].forEach(function (s2) {
      line(g, SCAR, s2[0], s2[1], s2[2], s2[3], 1);
      line(g, BK[0], s2[0] + 1, s2[1] + 1, s2[2] + 1, s2[3] + 1, 1);
      R(g, SCAR, s2[0] - 1, s2[1] + 1, 1, 1);
    });
    /* barnacle clusters along the ridge and the jaw hinge */
    [[63, CY - 15], [67, CY - 12], [72, CY - 15], [70, CY - 8], [77, CY - 10], [8, CY - 6], [11, CY - 4], [27, CY - 16], [30, CY - 14], [81, CY + 1]].forEach(function (b) {
      R(g, BARN[0], b[0] - 1, b[1] - 1, 4, 4);
      R(g, BARN[1], b[0], b[1], 3, 3);
      R(g, BARN[2], b[0], b[1], 2, 2);
      P(g, '#ffffff', b[0], b[1]);
      P(g, BARN[0], b[0] + 2, b[1] + 2);
    });
    /* notched dorsal fin */
    poly(g, [[44, CY - 17], [52, CY - 34], [64, CY - 17]], BK[2]); poly(g, [[48, CY - 18], [53, CY - 31], [58, CY - 18]], BK[3]); line(g, 52, CY - 33, 62, CY - 18, BK[1], 1); R(g, SCAR, 55, CY - 27, 1, 5);
    R(g, BK[0], 49, CY - 24, 3, 2); R(g, BK[0], 59, CY - 21, 2, 1);
    /* pectoral fin, swept back, with fin rays and a bitten trailing edge */
    poly(g, [[34, CY + 11], [52, CY + 12], [38, CY + 26]], BK[1]); poly(g, [[36, CY + 12], [48, CY + 12], [39, CY + 22]], BK[2]); line(g, 36, CY + 12, 39, CY + 24, BK[3], 1);
    for (var fr = 0; fr < 5; fr++) line(g, BK[0], 37 + fr * 3, CY + 13, 36 + fr * 2, CY + 21 + (fr & 1), 1);
    /* small dorsal 2 + anal fin near the tail */
    poly(g, [[70, CY - 7], [74, CY - 14], [80, CY - 5]], BK[2]); poly(g, [[68, CY + 8], [74, CY + 15], [78, CY + 6]], BK[1]);
    hard(c); outline(c); return c;
  }
  var MEGB = [], TAILB = null;
  function megTail() {
    var c = cv(32, 56), g = c.getContext('2d');
    poly(g, [[0, 26], [4, 22], [20, 2], [31, 0], [24, 22], [16, 28], [24, 34], [28, 44], [30, 55], [18, 46], [4, 30]], BK[2]);
    poly(g, [[4, 25], [20, 5], [26, 3], [20, 21], [12, 26]], BK[3]);
    poly(g, [[8, 30], [16, 29], [24, 38], [27, 48], [16, 42]], BK[1]);
    line(g, 3, 26, 28, 3, BK[3], 1); line(g, 4, 28, 26, 52, BK[1], 1); R(g, '#e8e4d0', 18, 12, 1, 5); R(g, '#e8e4d0', 19, 17, 1, 3);
    hard(c); outline(c); return c;
  }
  function megEyes(ctx, x, y, t, pose) {
    if (pose === 'stunned') { line(ctx, x - 3, y - 3, x + 3, y + 3, '#e8e4d0', 1); line(ctx, x + 3, y - 3, x - 3, y + 3, '#e8e4d0', 1); return; }
    var pulse = 0.7 + 0.3 * Math.sin(t * 7);
    R(ctx, '#0c0a18', x - 5, y - 4, 11, 9);                  /* sunken socket */
    R(ctx, '#5a2a00', x - 4, y - 3, 9, 7);                  /* amber rim */
    R(ctx, '#ffb000', x - 3, y - 3, 7, 6);
    R(ctx, '#ffd24a', x - 2, y - 2, 5, 4);
    R(ctx, pulse > 0.8 ? '#fff6c0' : '#ffe08a', x - 1, y - 2, 3, 2);
    R(ctx, '#1a0a00', x, y - 3, 1, 6);                      /* slit pupil */
    R(ctx, '#14183a', x - 5, y - 6, 11, 2);                 /* heavy brow ridge */
    R(ctx, '#3e4a82', x - 4, y - 6, 9, 1);
    glow(ctx, x, y, 11, '#ffb000', 0.45 * pulse);
  }
  /* four-frame churning surf foam along the waterline */
  function megFoam(ctx, x, wy, t, big) {
    var f = Math.floor(t * 8) & 3;
    for (var i = 0; i < 14; i++) {
      var fx = x + 2 + i * 8 + [0, 2, 4, 2][(f + i) & 3] - 2, fy = wy + [0, 1, 0, -1][(f + i * 2) & 3];
      var w = 5 + ((i + f) % 3) * 2;
      R(ctx, (i + f) & 1 ? '#e8fbff' : '#9fd8e6', fx, fy, w, 1); R(ctx, '#ffffff', fx + 1, fy - 1, w - 3, 1);
      if ((i + f) % 3 === 0) { R(ctx, '#e8fbff', fx + 2, fy - 3 - (big ? 2 : 0), 1, 1); R(ctx, '#9fd8e6', fx + 4, fy - 4 - (big ? 2 : 0), 1, 1); }
      if ((i + f) % 4 === 1) dith(ctx, '#7ac8dc', fx - 1, fy + 1, w + 2, 2, f);
    }
  }
  function meg(ctx, t, pose, x, y, variant) {
    /* painted Megalodon sheet first: fin = idle, breach = roar/charge, dive = stunned */
    var rimg = megImg(variant, pose);
    if (rimg) {
      var bobR = (pose === 'swim' || pose === 'circle') ? Math.round(Math.sin(t * 2.4) * 1) : pose === 'stunned' ? 2 : 0;
      var wyR = Math.round(rimg.height * 0.86);
      var bxR = Math.round(x - rimg.width / 2);
      /* submerge: only the churning back and fin break the surface; charge: full breach */
      var byR = Math.round(y + (pose === 'charge' || pose === 'breach' ? -4 : pose === 'submerge' ? 8 : 0) + bobR + 47 - wyR);
      /* soft ink shadow on the swell: dithered ellipse, never a rectangular dither box */
      ellipseDith(ctx, x, y + 48, 48, 9, '#0b2a3a', 7);
      ellipseDith(ctx, x, y + 50, 38, 6, '#123c50', 8);
      ctx.drawImage(rimg, bxR, byR);
      megFoam(ctx, bxR + 2, y + 48 + (pose === 'submerge' ? 8 : 0), t, pose === 'charge' || pose === 'breach');
      if (pose === 'charge') for (var kk = 0; kk < 6; kk++) { var kp = (t * 3 + kk * 0.37) % 1; R(ctx, '#e8fbff', bxR - 6 - Math.round(kp * 20), Math.round(y + 38 - kp * 16 + (kk % 2) * 6), 2, 2); }
      return;
    }
    if (!MEGB.length) { MEGB = [megBody(0), megBody(1), megBody(2)]; TAILB = megTail(); }
    var jaw = (pose === 'swim' || pose === 'circle') ? (Math.floor(t * 0.9) % 4 === 3 ? 1 : 0) : pose === 'stunned' ? 1 : pose === 'submerge' ? 0 : [2, 2, 1, 2, 0, 1][Math.floor(t * 5) % 6];
    var bob = (pose === 'swim' || pose === 'circle') ? Math.round(Math.sin(t * 2.4) * 1) : pose === 'stunned' ? 3 : pose === 'submerge' ? 5 : -2;
    var bx = Math.round(x - 8), by = Math.round(y + bob - (pose === 'charge' || pose === 'breach' ? 4 : 0));
    var wy = by + (pose === 'charge' ? 52 : 47);
    ellipseDith(ctx, bx + 52, wy, 48, 9, '#0b2a3a', 7); ellipseDith(ctx, bx + 52, wy + 2, 38, 6, '#123c50', 8);
    /* sweeping tail: sliced vertical shear so it flexes along its length */
    var sway = pose === 'stunned' ? 0 : 1;
    for (var s = 0; s < 32; s += 2) { var off = Math.round(Math.sin(t * 3.2 - s * 0.14) * (2 + s * 0.08) * sway); ctx.drawImage(TAILB, s, 0, 2, 56, bx + 80 + s, by + 6 + off, 2, 56); }
    ctx.drawImage(MEGB[jaw], bx, by);
    megEyes(ctx, bx + 14, by + CY - 6, t, pose);
    /* body submerged: organic water dither over the underside (no rectangular patch) */
    ellipseDith(ctx, bx + 52, wy + 3, 46, 6, '#123c50', 8); ellipseDith(ctx, bx + 52, wy + 7, 40, 5, '#0b2a3a', 7);
    megFoam(ctx, bx, wy, t, pose === 'charge');
    if (pose === 'charge') for (var k = 0; k < 6; k++) { var kk = (t * 3 + k * 0.37) % 1; R(ctx, '#e8fbff', bx - 6 - Math.round(kk * 20), Math.round(wy - 6 - kk * 16 + (k % 2) * 6), 2, 2); }
    if (pose === 'stunned') for (var q = 0; q < 3; q++) { var a = t * 4 + q * 2.1; R(ctx, '#ffd166', bx + 18 + Math.round(Math.cos(a) * 14), by + 6 + Math.round(Math.sin(a) * 4), 3, 3); }
  }

  /* ================================================================ KRAKEN: S-coiling, tapering tentacles */
  var KT = ['#06101a', '#10303c', '#1d5560', '#3d8a8a'];       /* ink-black teal hide */
  var KTD = ['#04080e', '#0a1c26', '#123640', '#1f5a5e'];      /* the same hide seen through deep water */
  function sdisc(ctx, cx, cy, r, col) {
    var ri = Math.max(1, Math.round(r)); ctx.fillStyle = col;
    for (var dy = -ri; dy <= ri; dy++) { var hw = Math.round(Math.sqrt(Math.max(0, ri * ri - dy * dy + 0.25))); ctx.fillRect(Math.round(cx) - hw, Math.round(cy) + dy, hw * 2 + 1, 1); }
  }
  /* opts: k = scale, len = full length, deep = haze ramp.  slamP: seconds into a slam (undefined = none). */
  var KRAKEN_POSE = ['kraken-tentacle-0', 'kraken-tentacle-1', 'kraken-tentacle-2', 'kraken-tentacle-3'];
  function tentacle(ctx, t, up, x, baseY, variant, slam, slamP, opts) {
    up = Math.max(0, Math.min(1, up)); if (up <= 0.02) return;
    opts = opts || {};
    var k = opts.k || 1;
    /* painted Kraken tentacle sheet first: four locked 124x90 poses, sliding up from the waterline */
    var poseIdx = Math.abs(Math.floor(variant || 0)) % KRAKEN_POSE.length;
    var rimg = monImg(KRAKEN_POSE[poseIdx]);
    if (rimg) {
      var sc = Math.max(0.55, Math.min(1.7, k * (opts.deep ? 1.05 : 1.32)));
      var rw = Math.round(rimg.width * sc), rh = Math.round(rimg.height * sc);
      var slide = (1 - up) * rh * 0.9;
      var swing = Math.sin(t * 1.6 + poseIdx * 1.3) * 0.05 * (opts.deep ? 0.5 : 1);
      if (slam && slamP !== undefined) swing += Math.sin(Math.min(1, slamP / 0.28) * Math.PI) * -0.22;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(baseY + 6 + slide));
      ctx.rotate(swing);
      ctx.drawImage(rimg, Math.round(-rw / 2), -rh + Math.round(rh * 0.08), rw, rh);
      ctx.restore();
      if (opts.foam) for (var rfx = -12; rfx <= 12; rfx += 3) { R(ctx, (rfx & 1) ? '#eafcff' : '#9fd8e6', x + rfx * sc - 1, baseY + 1 + ((rfx * 7) & 1), 3, 1); }
      if (slam && slamP !== undefined && slamP >= 0.28 && slamP < 0.75) {
        for (var rsp = 0; rsp < 9; rsp++) { var rf = (slamP - 0.28) / 0.47; R(ctx, rsp % 2 ? '#eafcff' : '#9fd8e6', x - 24 + rsp * 6, Math.round(baseY - rh * 0.55 - Math.sin(rf * 3 + rsp) * 14 * (1 - rf)), 2, 2); }
      }
      return;
    }
    var N = Math.max(30, Math.round(66 * k + 14)), ramp = opts.deep ? KTD : KT, L = (opts.len || 236) * k * (0.3 + 0.7 * up), step = L / N;
    var side = variant === 1 ? -1 : 1, ph = variant * 2.1 + 0.6 + (opts.ph || 0);
    var th0 = -Math.PI / 2 + (variant === 0 ? 0.34 : variant === 2 ? -0.34 : 0.06) + (opts.lean || 0);
    var tele = slam && slamP === undefined && up > 0.75;
    var pk = slamP === undefined ? 0 : Math.min(1, slamP / 0.28);
    pk = pk * pk * (3 - 2 * pk);
    var fold = variant === 2 ? -1 : 1;
    var pts = [], px = x, py = baseY, rad = [];
    for (var i = 0; i <= N; i++) {
      var s = i / N;
      var th = th0 + Math.sin(s * 5.4 + ph + t * 1.5) * (0.12 + 0.52 * Math.min(1, s * 1.6)) * (tele ? 0.45 : 1) * (1 - pk * 0.6);
      th += side * 3.1 * Math.pow(Math.max(0, (s - 0.78) / 0.22), 2) * (1 - pk);            /* the tip curls */
      if (tele) th += -fold * 0.9 * s * s;                                                  /* rears back to strike */
      if (pk) th += fold * pk * 2.9 * Math.pow(s, 1.15);                                     /* folds over and drops onto the rail */
      pts.push([px, py]);
      rad.push((13 * k) * Math.pow(1 - s, 0.85) + 2.2 * Math.max(0.6, k));
      px += Math.cos(th) * step; py += Math.sin(th) * step;
    }
    var i2;
    for (i2 = 0; i2 <= N; i2++) sdisc(ctx, pts[i2][0], pts[i2][1], rad[i2] + 1, ramp[0]);              /* 1px dark outline */
    for (i2 = 0; i2 <= N; i2++) sdisc(ctx, pts[i2][0], pts[i2][1], rad[i2], ramp[1]);
    for (i2 = 0; i2 <= N; i2++) { if (rad[i2] > 3) sdisc(ctx, pts[i2][0] - rad[i2] * 0.22, pts[i2][1] - rad[i2] * 0.26, rad[i2] * 0.66, ramp[2]); }
    for (i2 = 0; i2 <= N; i2 += 2) { if (rad[i2] > 5) sdisc(ctx, pts[i2][0] - rad[i2] * 0.36, pts[i2][1] - rad[i2] * 0.4, rad[i2] * 0.28, ramp[3]); }
    /* mottling: dithered dark flecks on the shaded flank */
    ctx.fillStyle = ramp[0];
    for (i2 = 3; i2 < N; i2 += 3) { if (rad[i2] > 4) { ctx.fillRect(Math.round(pts[i2][0] + rad[i2] * 0.45), Math.round(pts[i2][1] + (i2 % 2)), 1, 1); ctx.fillRect(Math.round(pts[i2][0] + rad[i2] * 0.2), Math.round(pts[i2][1] + rad[i2] * 0.5), 1, 1); } }
    /* pale suction cups in a row down the inner curve */
    if (k > 0.45) for (i2 = 6; i2 < N - 2; i2 += 5) {
      var a = pts[i2 - 1], b = pts[i2 + 1], dx = b[0] - a[0], dy = b[1] - a[1], ln = Math.max(0.01, Math.hypot(dx, dy)), nx = -dy / ln * side, ny = dx / ln * side;
      var cr = Math.max(1, Math.round(rad[i2] * 0.2)), cx = pts[i2][0] + nx * rad[i2] * 0.55, cy = pts[i2][1] + ny * rad[i2] * 0.55;
      sdisc(ctx, cx, cy, cr + 1, ramp[0]); sdisc(ctx, cx, cy, cr, opts.deep ? '#6a8a8c' : '#e0d2c4'); if (cr > 1) sdisc(ctx, cx, cy, cr - 1, opts.deep ? '#35504f' : '#8f7f7c');
    }
    var tip = pts[N];
    /* telegraph: the tip glows red where it will land */
    if (tele && Math.sin(t * 26) > 0) { R(ctx, '#ff3a3a', tip[0] - 4, tip[1] - 4, 9, 9); R(ctx, '#ffd0d0', tip[0] - 1, tip[1] - 1, 3, 3); }
    /* impact: pixel spray thrown off the rail */
    if (pk >= 1 && slamP < 0.75) for (var sp = 0; sp < 9; sp++) { var f = (slamP - 0.28) / 0.47; R(ctx, sp % 2 ? '#eafcff' : '#9fd8e6', tip[0] - 20 + sp * 5, tip[1] - Math.round(Math.sin(f * 3 + sp) * 14 * (1 - f)) - 2, 2, 2); }
    /* where it breaks the surface: a collar of foam */
    if (opts.foam) for (var fx = -14; fx <= 14; fx += 3) { R(ctx, (fx & 1) ? '#eafcff' : '#9fd8e6', x + fx * k - 1, baseY + 1 + ((fx * 7) & 1), 3, 1); }
  }
  /* Kraken ink pool: one organic dithered ellipse baked once. The texture is transparent outside its
     ragged rim, so no rectangular dither box can show behind the head, the arms or the SOS ribbon. */
  var KPOOL = null, KPOOL_RX = 144, KPOOL_RY = 44;
  function bakeKrakenPool() {
    var w = 340, h = 104, c = cv(w, h), g = c.getContext('2d');
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dx = (x - w / 2) / KPOOL_RX, dy = (y - h / 2) / KPOOL_RY;
      var ang = Math.atan2(dy, dx);
      /* three sine lobes on the rim: an irregular ink swell, never an oval or a box */
      var edge = Math.sqrt(dx * dx + dy * dy) + 0.07 * Math.sin(ang * 3 + 0.6) + 0.05 * Math.sin(ang * 5 - 1.3) + 0.03 * Math.sin(ang * 9 + 2.1);
      if (edge >= 1) continue;
      var b = BAY[(y & 3) * 4 + (x & 3)];
      if (b >= (1 - edge) * 12) continue;
      var col = '#0d0913';
      if (edge < 0.56 && b < (0.56 - edge) * 20) col = '#140d1c';
      if (edge < 0.28 && b < (0.28 - edge) * 24) col = '#1c1022';
      R(g, col, x, y, 1, 1);
    }
    return c;
  }
  function krakenPool(ctx, t, cx, cy) {
    if (!KPOOL) KPOOL = bakeKrakenPool();
    ctx.drawImage(KPOOL, Math.round(cx - KPOOL.width / 2), Math.round(cy - KPOOL.height / 2));
    /* slow ink swells sliding inside the pool (short solid dashes) */
    for (var i = 0; i < 8; i++) {
      var sx = Math.round(cx - 122 + ((i * 71) % 244) + Math.sin(t + i) * 10);
      var sy = Math.round(cy + 22 - ((i * 19) % 44));
      var w = 8 + (i % 3) * 4;
      R(ctx, i & 1 ? '#140d1c' : '#081017', sx, sy, w, 1);
      R(ctx, '#0d0913', sx + 2, sy + 1, w - 4, 1);
    }
  }
  /* bioluminescent ripples drifting only inside the ink pool (solid pixels, no alpha) */
  function krakenWater(ctx, t, cx) {
    var px = cx - 16;
    for (var i = 0; i < 12; i++) {
      var rx = px - 122 + ((i * 47 + t * 11) % 244), ry = 144 + ((i * 31) % 46), ph = (t * 1.3 + i * 0.7) % 3, rw = 6 + ph * 5;
      var ex = (rx - px) / 132, ey = (ry - 166) / 34;
      if (ph > 2.4 || ex * ex + ey * ey > 0.8) continue;
      var col = i & 1 ? '#7dffd1' : '#4fd8e6';
      if (ph < 1.4) { R(ctx, col, rx, ry, rw, 1); if (rw > 9) R(ctx, col, rx + 2, ry + 1, rw - 4, 1); }
      else { for (var d = 0; d < rw; d += 2) R(ctx, col, rx + d, ry + ((d >> 1) & 1), 1, 1); }
    }
  }

  /* ================================================================ SKELETON SLOOP: 3/4 view, 160x124 */
  var SK = null;
  function bakeSkelly() {
    var c = cv(160, 124), g = c.getContext('2d');
    var HULL = ['#0a1018', '#18242e', '#2a3c48', '#46606e'], EM = ['#06231c', '#0f4a38', '#1f7a5a', '#4ad6a0'], MID = ['#080e1c', '#141e38', '#243458', '#3a5080'], BN = ['#8a8470', '#b8b29a', '#d8d4bc', '#f4f0dc'];
    /* water shadow */
    dith(g, '#06101a', 10, 104, 140, 8, 0);
    /* hull: high stern castle, low bow, side planks visible, 3/4 deck above */
    for (var y = 74; y < 108; y++) {
      var u = (y - 74) / 34, x0 = Math.round(14 + u * 10), x1 = Math.round(146 - u * 28);
      for (var x = x0; x < x1; x++) {
        var col = HULL[2]; if (y < 78) col = HULL[3]; else if (y > 100) col = HULL[0]; else if (y > 94) col = HULL[1];
        if ((y - 74) % 6 === 5) col = HULL[0]; if (((x + (Math.floor((y - 74) / 6) * 9)) % 23) === 0) col = HULL[1];
        R(g, col, x, y, 1, 1);
      }
    }
    for (var pl = 0; pl < 8; pl++) { R(g, EM[1], 24 + pl * 14, 92 + (pl & 1) * 3, 6, 1); }
    /* barnacle/algae rot along the waterline */
    for (var br = 0; br < 12; br++) R(g, EM[(br & 1) + 1], 30 + br * 9, 101 + (br % 3), 4, 1);
    /* deck surface in perspective (parallelogram), rail */
    poly(g, [[16, 74], [144, 74], [150, 64], [22, 64]], '#3a2c1c'); poly(g, [[18, 74], [142, 74], [147, 66], [24, 66]], '#5a4630');
    for (var dp = 0; dp < 14; dp++) line(g, 24 + dp * 9, 66, 20 + dp * 9, 74, '#2a1e12', 1);
    R(g, HULL[3], 16, 72, 128, 2); R(g, HULL[0], 16, 74, 128, 1);
    /* low stern castle with a glowing captain's window */
    R(g, HULL[0], 12, 56, 36, 18); R(g, HULL[2], 13, 57, 34, 16); R(g, HULL[3], 13, 57, 34, 2); R(g, HULL[1], 13, 66, 34, 6);
    for (var sp2 = 0; sp2 < 8; sp2++) R(g, HULL[1], 14 + sp2 * 4, 59, 1, 13);
    R(g, HULL[0], 10, 54, 40, 4); R(g, HULL[3], 11, 55, 38, 1);
    [[18, 60], [34, 60]].forEach(function (w) { R(g, '#06231c', w[0], w[1], 9, 8); R(g, '#7dffd1', w[0] + 1, w[1] + 1, 7, 6); R(g, '#c8fff0', w[0] + 1, w[1] + 1, 7, 2); R(g, HULL[0], w[0] + 4, w[1] + 1, 1, 6); });
    /* gun ports with skeletal gunners */
    for (var gp = 0; gp < 4; gp++) {
      var px = 54 + gp * 20, py = 84;
      R(g, '#04100c', px - 1, py - 1, 14, 12); R(g, '#7dffd1', px, py, 12, 10); R(g, '#0f4a38', px, py + 6, 12, 4);
      R(g, BN[1], px + 2, py + 2, 6, 6); R(g, BN[3], px + 2, py + 2, 6, 1); R(g, '#04100c', px + 3, py + 4, 2, 2); R(g, '#04100c', px + 6, py + 4, 2, 2); R(g, '#04100c', px + 4, py + 7, 3, 1);
      R(g, '#14100c', px + 1, py + 8, 10, 3); R(g, '#2a3c48', px + 2, py + 8, 8, 2); R(g, HULL[0], px + 8, py + 8, 6, 3);
      R(g, BN[2], px + 9, py + 3, 2, 5);
    }
    /* masts first, so the sails hang in front */
    [[82, 2, 72], [124, 18, 56], [30, 36, 40]].forEach(function (m) { R(g, '#14100c', m[0] - 2, m[1], 5, m[2]); R(g, '#3a2c1c', m[0] - 1, m[1], 3, m[2]); R(g, '#5a4630', m[0] - 1, m[1], 1, m[2]); R(g, '#14100c', m[0] - 4, m[1] - 3, 9, 4); R(g, '#3a2c1c', m[0] - 3, m[1] - 2, 7, 2); });
    /* a billowing, tattered sail: curved leech, jagged hem, stitched emerald patch, sewn skull */
    function sail(cx, ytop, w, h, curve, patch, skull) {
      var TEETH = [0, 4, 1, 6, 2, 5, 0, 3, 7, 2, 5, 1, 4, 0, 6, 3];
      R(g, '#14100c', cx - w / 2 - 3, ytop - 1, w + 6, 4); R(g, '#5a4630', cx - w / 2 - 2, ytop, w + 4, 1); R(g, BN[1], cx - w / 2 - 5, ytop - 1, 3, 4); R(g, BN[1], cx + w / 2 + 2, ytop - 1, 3, 4);
      for (var r = 0; r < h; r++) {
        var u = r / (h - 1), bil = Math.sin(u * Math.PI), sh = Math.round(bil * curve);
        for (var sx = 0; sx < w; sx++) {
          var hem = h - 1 - TEETH[(sx + cx) % 16] * (r > h - 9 ? 1 : 0); if (r > hem) continue;
          if (r > 4 && r < h - 5 && sx > 3 && sx < w - 4 && ((sx * 7 + r * 13 + cx) % 53 === 0)) continue;
          var X = cx - w / 2 + sx + (sx > w / 2 ? sh : Math.round(sh * 0.4));
          var col = sx < 3 ? MID[3] : sx >= w - 4 ? MID[0] : r < 3 ? MID[3] : r > h - 7 ? ((sx + r) & 1 ? MID[0] : MID[1]) : (r % 9 === 8 ? MID[1] : (sx % 10 === 9 ? MID[1] : MID[2]));
          if (bil > 0.6 && sx > w * 0.55 && sx < w - 4) col = MID[1];
          R(g, col, X, ytop + 3 + r, 1, 1);
        }
      }
      if (patch) { var pxx = cx - w / 2 + patch[0] + Math.round(Math.sin(patch[1] / h * Math.PI) * curve * 0.4), pyy = ytop + 3 + patch[1]; R(g, EM[0], pxx - 1, pyy - 1, 13, 12); R(g, EM[2], pxx, pyy, 11, 10); R(g, EM[3], pxx, pyy, 11, 1); dith(g, EM[1], pxx, pyy + 7, 11, 3, 0); for (var st = 0; st < 5; st++) { P(g, EM[0], pxx + 1 + st * 2, pyy); P(g, EM[0], pxx + 1 + st * 2, pyy + 9); } }
      if (skull) { var kx = cx - 5 + Math.round(Math.sin(skull / h * Math.PI) * curve * 0.4), ky = ytop + 3 + skull; R(g, '#04100c', kx - 1, ky - 1, 13, 14); R(g, BN[3], kx, ky, 11, 9); R(g, BN[1], kx + 7, ky, 4, 9); R(g, '#04100c', kx + 2, ky + 3, 3, 3); R(g, '#04100c', kx + 6, ky + 3, 3, 3); R(g, '#7dffd1', kx + 3, ky + 4, 1, 1); R(g, '#7dffd1', kx + 7, ky + 4, 1, 1); R(g, '#04100c', kx + 5, ky + 6, 1, 2); R(g, BN[2], kx + 2, ky + 9, 7, 2); R(g, '#04100c', kx + 4, ky + 9, 1, 2); R(g, '#04100c', kx + 6, ky + 9, 1, 2); }
      /* shrouds from yard ends back to the deck */
      line(g, cx - w / 2 - 3, ytop + 3, cx - w / 2 - 12, 66, '#8a7a5a', 1); line(g, cx + w / 2 + 3, ytop + 3, cx + w / 2 + 12, 66, '#8a7a5a', 1);
    }
    sail(82, 5, 44, 24, 6, [6, 11], 0);
    sail(82, 34, 50, 28, 7, null, 6);
    sail(124, 21, 34, 28, 5, [14, 12], 0);
    sail(30, 38, 20, 14, 3, null, 0);
    /* tattered pirate flag atop the main mast */
    R(g, '#14100c', 83, -1, 22, 11); R(g, '#06231c', 84, 0, 20, 9); R(g, BN[3], 90, 1, 7, 5); R(g, '#06231c', 91, 3, 2, 2); R(g, '#06231c', 94, 3, 2, 2); R(g, BN[1], 91, 6, 5, 1); R(g, '#06231c', 103, 3, 3, 3); R(g, '#06231c', 102, 8, 3, 2);
    /* ribcage bowsprit: a bone spine with curved ribs arching under it */
    line(g, 132, 70, 158, 58, BN[1], 4); line(g, 132, 69, 158, 57, BN[3], 1); line(g, 132, 72, 158, 60, BN[0], 1);
    for (var rb = 0; rb < 6; rb++) { var rx = 134 + rb * 4, ry = 70 - rb * 2; for (var a = 0; a < 7; a++) { P(g, BN[2], rx + Math.round(Math.sin(a * 0.45) * 3), ry + 1 + a); P(g, BN[0], rx + 1 + Math.round(Math.sin(a * 0.45) * 3), ry + 1 + a); } }
    R(g, BN[2], 156, 52, 6, 8); R(g, BN[3], 156, 52, 6, 2); R(g, '#04100c', 157, 55, 2, 2); R(g, '#04100c', 160, 55, 1, 2);       /* skull at the tip */
    /* hanging lantern posts (glow is animated at draw time) */
    [[60, 62], [96, 60], [128, 58]].forEach(function (l) { R(g, '#14100c', l[0], l[1], 2, 12); R(g, '#14100c', l[0] - 3, l[1] - 6, 8, 7); R(g, '#7dffd1', l[0] - 2, l[1] - 5, 6, 5); R(g, '#c8fff0', l[0] - 1, l[1] - 5, 3, 2); R(g, '#14100c', l[0] - 3, l[1] - 7, 8, 2); });
    /* powder keg at the bow (the fuse lives in the fuse state) */
    R(g, '#14100c', 118, 60, 14, 14); R(g, '#4a6b2c', 119, 61, 12, 12); R(g, '#6ab04c', 120, 61, 10, 3); R(g, '#2b2118', 119, 66, 12, 2); R(g, '#8ae07a', 120, 62, 2, 8);
    hard(c); outline(c); return c;
  }
  var LANT = [[60, 62], [96, 60], [128, 58]];
  function skelly(ctx, t, x, y, state) {
    if (!SK) SK = bakeSkelly();
    var bob = Math.round(Math.sin(t * 1.6) * 1);
    ctx.drawImage(SK, Math.round(x), Math.round(y + bob));
    /* lantern glow, pulsing (dithered halos) */
    LANT.forEach(function (l, i) { var pl = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7); glow(ctx, Math.round(x + l[0] + 1), Math.round(y + bob + l[1] - 2), 12 + Math.round(pl * 3), '#7dffd1', 0.55); });
    for (var gp = 0; gp < 4; gp++) { if (Math.sin(t * 5 + gp * 2.1) > 0.4) glow(ctx, Math.round(x + 60 + gp * 20), Math.round(y + bob + 89), 9, '#7dffd1', 0.5); }
    /* sails stir */
    for (var s = 0; s < 6; s++) { var wv = Math.sin(t * 2 + s) * 1; R(ctx, '#243458', x + 58 + s * 6 + wv, y + bob + 36 + (s % 2) * 20, 2, 1); }
    if (state === 'fuse') {
      var on = Math.sin(t * 24) > 0;
      line(ctx, x + 126, y + bob + 60, x + 134, y + bob + 52, '#8a6a3a', 1);
      for (var i = 0; i < 4; i++) { R(ctx, on ? '#ffd166' : '#ff9e00', x + 134 + (i % 2) * 2 + Math.round(Math.sin(t * 40 + i) * 2), y + bob + 50 - i * 2, 2, 2); }
      R(ctx, '#ffffff', x + 134, y + bob + 51, 1, 1);
      glow(ctx, Math.round(x + 135), Math.round(y + bob + 50), 12, '#ffd166', 0.6);
    }
  }

  /* dithering helper compatible with Px's (kept local so the file has no hard dependency order) */
  function glowFn(ctx, cx, cy, r, col, a) {
    ctx.fillStyle = col; var prev = ctx.globalAlpha; ctx.globalAlpha = a === undefined ? 0.55 : a;
    for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { var d = Math.sqrt(i * i + j * j); if (d > r) continue; var lvl = 1 - d / r; if (BAY[((cy + j) & 3) * 4 + ((cx + i) & 3)] < lvl * 16) ctx.fillRect(Math.round(cx + i), Math.round(cy + j), 1, 1); }
    ctx.globalAlpha = prev;
  }
  var BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var glow = glowFn;
  function Px_dith(ctx, x, y, w, h, col, level) { ctx.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { if (BAY[(j & 3) * 4 + (i & 3)] < (level || 8)) ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); } }


  /* ================================================================ KRAKEN HEAD 136x92 */
  var KH = null;
  function bakeKHead() {
    var c = cv(136, 92), g = c.getContext('2d');
    var SK2 = ['#0a1620', '#17323f', '#28586a', '#4c8f9a'];
    /* mantle: pointed hood sweeping up to a crest, widest at the eye line */
    function half(y) { if (y < 2 || y > 74) return 0; var t = y < 44 ? (y - 2) / 42 : (74 - y) / 30; return Math.round(58 * Math.pow(Math.max(0, t), y < 44 ? 0.62 : 0.5)); }
    for (var y = 2; y <= 74; y++) {
      var h = half(y); if (h < 1) continue;
      for (var x = 68 - h; x < 68 + h; x++) {
        var lit = (x - (68 - h)) / (2 * h);           /* 0 left .. 1 right */
        var v = (1 - lit) * 0.7 + (y < 30 ? 0.15 : 0) - (y > 56 ? 0.25 : 0);
        var col = v > 0.62 ? SK2[3] : v > 0.4 ? SK2[2] : v > 0.18 ? SK2[1] : SK2[0];
        var edge = Math.abs(v - 0.62) < 0.04 || Math.abs(v - 0.4) < 0.04 || Math.abs(v - 0.18) < 0.04;
        if (edge && ((x + y) & 1)) col = v > 0.62 ? SK2[2] : v > 0.4 ? SK2[1] : v > 0.18 ? SK2[0] : SK2[1];
        R(g, col, x, y, 1, 1);
      }
    }
    /* mantle ribs and mottled warts */
    for (var r = 0; r < 5; r++) { var rx = 68 + (r - 2) * 11; for (var yy = 6; yy < 36; yy++) if ((yy + r) % 3) P(g, SK2[0], rx + Math.round(Math.sin(yy / 6 + r) * 1.5), yy + Math.round(Math.abs(r - 2) * 3)); }
    [[30, 44], [44, 52], [96, 50], [108, 42], [58, 20], [80, 24], [70, 34]].forEach(function (w) { R(g, SK2[3], w[0], w[1], 2, 2); P(g, SK2[0], w[0] + 1, w[1] + 2); });
    /* brow ridges and glowing eyes (the old geometry: sockets at x=44 / 92) */
    [44, 92].forEach(function (ex, i) {
      R(g, SK2[0], ex - 17, 24, 36, 5); R(g, SK2[2], ex - 15, 25, 32, 2);
      R(g, OUT, ex - 13, 30, 27, 18); R(g, '#3a1a10', ex - 12, 31, 25, 16);
      R(g, '#c8661a', ex - 10, 33, 21, 12); R(g, '#ffb347', ex - 9, 34, 19, 9); R(g, '#ffe07a', ex - 7, 35, 15, 4);
      dith(g, '#ff8a2a', ex - 11, 44, 23, 2, 0);
      R(g, '#0a0c18', ex - 2 + (i ? -1 : 1), 33, 4, 13);                 /* slit pupil */
      R(g, '#fff6c8', ex - 8, 35, 3, 2);
    });
    /* beak and maw */
    R(g, OUT, 55, 54, 26, 22);
    poly(g, [[57, 55], [79, 55], [76, 74], [68, 77], [60, 74]], '#1a0a12'); hard(c);
    poly(g, [[58, 55], [68, 70], [78, 55]], '#d8c8a0');
    poly(g, [[60, 55], [68, 66], [76, 55]], '#a8946c');
    R(g, '#f4ead0', 66, 55, 4, 8);
    for (var k = 0; k < 4; k++) { poly(g, [[58 + k * 6, 66], [60 + k * 6, 72], [62 + k * 6, 66]], '#e8f0f0'); }
    /* suckers + foam at the waterline */
    [[24, 72], [108, 70], [66, 80]].forEach(function (s) { R(g, '#d8c4b0', s[0] - 2, s[1] - 2, 5, 5); R(g, '#8c6a58', s[0] - 1, s[1] - 1, 3, 3); P(g, OUT, s[0], s[1]); });
    hard(c); outline(c);
    var g2 = c.getContext('2d');
    for (var fx = 6; fx < 130; fx += 4) { R(g2, '#eafcff', fx, 76 + (fx % 3), 3, 1); dith(g2, '#9fd8e6', fx, 78, 4, 3, 1); }
    return c;
  }

  /* painted Kraken head; baked head is the fallback */
  function drawKrakenHead(ctx, x, y, t) {
    var rimg = monImg('kraken-head');
    if (!rimg) return false;
    var bob = Math.round(Math.sin(t * 1.4) * 1);
    ctx.drawImage(rimg, Math.round(x - rimg.width / 2), Math.round(y - rimg.height / 2 + bob));
    return true;
  }

  /* install over Px */
  window.Bosses = { khead: function () { return monImg('kraken-head') || KH || (KH = bakeKHead()); }, drawKrakenHead: drawKrakenHead, megVariant: megVariant, megName: megName, megImg: function (variant, pose) { return megImg(variant, pose); }, meg: meg, skelly: skelly, tentacle: tentacle, krakenWater: krakenWater, krakenPool: krakenPool, bakeSkelly: function () { SK = SK || bakeSkelly(); return SK; }, megFrame: function (j) { if (!MEGB.length) { MEGB = [megBody(0), megBody(1), megBody(2)]; TAILB = megTail(); } return MEGB[j]; }, tail: function () { if (!TAILB) { MEGB = [megBody(0), megBody(1), megBody(2)]; TAILB = megTail(); } return TAILB; } };
  if (window.Px) { Px.meg = meg; Px.skelly = skelly; Px.tentacle = tentacle; }
})();
