/* Keg Lords — THE FROZEN FRONTIER: south-west glacial biome.
   Snow-capped props (ice spikes, snow pines, glacier arch, frozen galleon), snow-roofed town buildings with icicles,
   drifting pack-ice floes, animated snowfall, blizzards with a frost-rimmed vignette, night-sky aurora ribbons,
   and the Chilled / Frostbite hazard (cured by a hot galley meal or a fire / lantern). Flat rects, 4-tone ramps, dither, 1px outline. */
(function () {
  'use strict';
  var PROP = Art.PROP;
  var OUT = '#0e1822';
  var ICE = ['#12384f', '#2a7396', '#7cc4e0', '#f2fcff'];
  var SNOW = ['#7f9cb8', '#bcd2e4', '#e6f1fa', '#ffffff'];
  var RK = ['#16222e', '#3a526a', '#6e8ca6', '#b6d6ea'];
  var PINE = ['#0a2220', '#14463f', '#1f6b5c', '#3a9a82'];
  var TIM = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, col, x, y, w, h, ph) { g.fillStyle = col; for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); }
  function poly(g, pts, col) {
    var t = cv(g.canvas.width, g.canvas.height), tg = t.getContext('2d'); tg.fillStyle = col; tg.beginPath(); tg.moveTo(pts[0][0] + 0.5, pts[0][1] + 0.5);
    for (var i = 1; i < pts.length; i++) tg.lineTo(pts[i][0] + 0.5, pts[i][1] + 0.5); tg.closePath(); tg.fill();
    var id = tg.getImageData(0, 0, t.width, t.height), d = id.data; for (var k = 3; k < d.length; k += 4) d[k] = d[k] > 110 ? 255 : 0; tg.putImageData(id, 0, 0); g.drawImage(t, 0, 0);
  }
  function line(g, col, x0, y0, x1, y1) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (var i = 0; i <= n; i++) P(g, col, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); }
  function outline(c) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) add.push(x, y);
    g.fillStyle = OUT; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function reg(name, w, h, ax, ay, draw) {
    var c = cv(w, h), g = c.getContext('2d'); draw(g, w, h); outline(c);
    PROP[name] = { c: c, w: w, h: h, ax: ax, ay: ay };
  }
  /* shaded fill of a scanline span: left-lit 4-tone with dithered seams */
  function span(g, y, x0, x1, ramp, lit) {
    var w = x1 - x0; if (w < 1) return;
    for (var x = x0; x < x1; x++) {
      var u = (x - x0) / w, v = u * 0.8 + (lit || 0) - 0.1 + (y % 7 === 0 ? 0.08 : 0), tone;
      v = 1 - v; tone = v > 0.72 ? 3 : v > 0.45 ? 2 : v > 0.2 ? 1 : 0;
      var edge = [0.2, 0.45, 0.72]; for (var e = 0; e < 3; e++) if (Math.abs(v - edge[e]) < 0.05 && ((x + y) & 1)) tone = e + 1 > tone ? tone : e + 1;
      P(g, ramp[tone], x, y);
    }
  }

  /* ------------------------------------------------ props */
  function drawSpike(g, bx, by, h, w, ramp) {
    poly(g, [[bx - w / 2, by], [bx, by - h], [bx + w / 2, by]], ramp[1]);
    poly(g, [[bx - w / 2, by], [bx, by - h], [bx - 1, by]], ramp[2]);
    line(g, ramp[3], bx - 1, by - h + 2, bx - w / 2 + 2, by - 3); line(g, ramp[3], bx - 1, by - h + 1, bx - 1, by - h * 0.4);
    dith(g, ramp[0], bx + 1, by - h * 0.5, w / 2 - 1, h * 0.5 - 1, 0);
    P(g, SNOW[3], bx, by - h); P(g, SNOW[3], bx - 1, by - h + 1);
  }
  reg('icespike', 34, 52, 17, 50, function (g) {
    drawSpike(g, 24, 50, 30, 14, ICE); drawSpike(g, 11, 50, 40, 16, ICE); drawSpike(g, 18, 50, 22, 10, ICE);
    for (var x = 2; x < 32; x++) { var y = 49 - ((x * 7) % 3); P(g, SNOW[(x & 1) ? 3 : 2], x, y); P(g, SNOW[1], x, y + 1); }
    R(g, SNOW[2], 3, 48, 28, 1); dith(g, ICE[2], 4, 46, 26, 2, 0);
  });
  reg('snowpine', 34, 56, 17, 54, function (g) {
    R(g, TIM[1], 15, 42, 4, 12); R(g, TIM[3], 15, 42, 1, 12); R(g, TIM[0], 18, 42, 1, 12);
    for (var t = 0; t < 4; t++) {
      var top = 6 + t * 10, hw = 7 + t * 3, base = top + 14;
      poly(g, [[17 - hw, base], [17, top], [17 + hw, base]], PINE[1]);
      poly(g, [[17 - hw, base], [17, top], [16, base]], PINE[2]);
      dith(g, PINE[0], 18, top + 4, hw - 2, 10, 1);
      line(g, PINE[3], 17, top + 1, 17 - hw + 2, base - 2);
      /* snow load on each bough */
      poly(g, [[17 - hw * 0.8, top + (base - top) * 0.55], [17, top - 1], [17 + hw * 0.8, top + (base - top) * 0.55]], SNOW[2]);
      poly(g, [[17 - hw * 0.8, top + (base - top) * 0.55], [17, top - 1], [16, top + 6]], SNOW[3]);
      for (var i = -hw + 2; i < hw - 1; i += 3) { P(g, SNOW[1], 17 + i, top + (base - top) * 0.55 + 1); P(g, SNOW[2], 17 + i, base - 1); }
    }
  });
  reg('snowmound', 32, 16, 16, 15, function (g) {
    for (var y = 0; y < 14; y++) { var half = Math.round(15 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 14) / 14, 2)))); span(g, y + 1, 16 - half, 16 + half, SNOW, 0.05); }
    dith(g, SNOW[0], 6, 11, 20, 3, 1); P(g, ICE[2], 10, 7); P(g, ICE[2], 20, 9);
  });
  reg('icechunk', 28, 22, 14, 21, function (g) {
    poly(g, [[2, 20], [5, 8], [11, 2], [20, 4], [26, 12], [25, 20]], ICE[1]);
    poly(g, [[2, 20], [5, 8], [11, 2], [14, 4], [12, 20]], ICE[2]);
    line(g, ICE[3], 6, 9, 11, 3); line(g, ICE[3], 11, 3, 18, 5); dith(g, ICE[0], 15, 10, 10, 9, 1);
    poly(g, [[4, 9], [11, 2], [20, 4], [24, 9], [14, 8]], SNOW[3]); dith(g, SNOW[1], 6, 9, 16, 2, 0);
  });
  reg('glaciarch', 112, 78, 56, 76, function (g) {
    /* two shouldering ice pillars and a bridging arch */
    for (var y = 0; y < 76; y++) {
      var l0 = 6 + Math.round(Math.max(0, y - 52) * -0.1), l1 = 34 + Math.round(Math.sin(y / 9) * 2) - Math.round(Math.max(0, y - 20) * 0.04);
      var r0 = 74 + Math.round(Math.sin(y / 11 + 1) * 2), r1 = 106 - Math.round(Math.max(0, y - 52) * -0.1);
      if (y > 8) { span(g, y, l0, l1, y % 17 < 8 ? ICE : RK, 0.05); span(g, y, r0, r1, y % 13 < 6 ? ICE : RK, -0.1); }
    }
    for (var y2 = 2; y2 < 34; y2++) {                                          /* the arch: elliptical lintel */
      var t = (y2 - 2) / 32, half = Math.round(48 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - t, 1.6))));
      var hole = Math.round(30 * Math.sqrt(Math.max(0, 1 - Math.pow((y2 - 34) / 26, 2))));
      for (var x = 56 - half; x < 56 + half; x++) { if (y2 > 6 && Math.abs(x - 56) < hole && y2 < 34) continue; span(g, y2, x, x + 1, y2 < 14 ? ICE : (x < 56 ? ICE : RK), (x - 8) / 100); }
    }
    for (var i = 0; i < 9; i++) { var ix = 30 + i * 6; if (i & 1) { line(g, ICE[3], ix, 24 + (i % 3) * 2, ix, 30 + (i % 3) * 4); P(g, ICE[2], ix, 31 + (i % 3) * 4); } }   /* icicles under the lintel */
    for (var sx = 8; sx < 104; sx += 1) { var sy = 5 + Math.round(Math.sin(sx / 8) * 2) + (sx < 12 || sx > 100 ? 8 : 0); if (sx > 12 && sx < 100) { R(g, SNOW[(sx & 1) ? 3 : 2], sx, sy, 1, 2); P(g, SNOW[1], sx, sy + 2); } }
    R(g, SNOW[2], 6, 60, 30, 3); R(g, SNOW[2], 72, 60, 34, 3); dith(g, SNOW[1], 6, 63, 100, 3, 0);
    dith(g, ICE[3], 12, 40, 6, 12, 0); dith(g, ICE[3], 84, 44, 6, 10, 1);
  });
  reg('icewreck', 92, 70, 46, 68, function (g) {
    R(g, SNOW[1], 6, 58, 80, 8); R(g, SNOW[2], 8, 56, 76, 4); dith(g, SNOW[3], 10, 56, 70, 2, 0); dith(g, ICE[2], 8, 62, 74, 4, 1);
    /* hull listing out of the ice */
    poly(g, [[6, 38], [20, 54], [70, 58], [84, 34], [74, 36], [50, 44], [30, 40]], TIM[1]);
    poly(g, [[6, 38], [20, 54], [40, 56], [30, 40]], TIM[2]);
    for (var p = 0; p < 6; p++) line(g, TIM[0], 12 + p * 2, 40 + p * 3, 74 - p * 2, 36 + p * 3);
    dith(g, ICE[2], 26, 44, 40, 10, 0); dith(g, SNOW[3], 40, 38, 28, 4, 1);
    /* broken masts and a frozen sail */
    R(g, TIM[1], 40, 8, 4, 38); R(g, TIM[2], 40, 8, 1, 38); R(g, TIM[1], 64, 20, 3, 22); R(g, TIM[1], 33, 14, 20, 2); R(g, TIM[0], 33, 16, 20, 1);
    poly(g, [[34, 17], [52, 17], [50, 36], [44, 40], [38, 36]], ICE[3]);
    for (var k = 0; k < 6; k++) { P(g, ICE[1], 36 + k * 3, 24 + (k * 5) % 9); }
    dith(g, ICE[2], 36, 26, 14, 8, 0); poly(g, [[40, 38], [46, 38], [43, 46]], ICE[2]);
    R(g, SNOW[3], 40, 8, 4, 2); R(g, SNOW[3], 33, 13, 20, 1); R(g, SNOW[2], 64, 19, 3, 1);
    for (var ic = 0; ic < 8; ic++) line(g, ICE[3], 26 + ic * 6, 52 + (ic % 3), 26 + ic * 6, 56 + (ic % 3) * 2);
    /* rotted gunwale + bow carving */
    R(g, TIM[0], 6, 37, 14, 2); P(g, ICE[3], 84, 33); R(g, SNOW[3], 80, 33, 5, 2);
  });
  /* drifting floes in the open sea */
  var FLOE = [];
  (function () {
    for (var v = 0; v < 6; v++) {
      var w = 30 + v * 7, h = 18 + (v % 3) * 4, c = cv(w, h + 6), g = c.getContext('2d');
      var pts = [], n = 9;
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 + v, rr = 0.8 + 0.2 * Math.sin(a * 3 + v * 2); pts.push([w / 2 + Math.cos(a) * w / 2 * rr * 0.96, h / 2 + 2 + Math.sin(a) * h / 2 * rr * 0.9]); }
      poly(g, pts, ICE[2]);                                                      /* submerged turquoise rim */
      var top = pts.map(function (p) { return [p[0] * 0.92 + w * 0.04, p[1] * 0.78 + 1]; });
      poly(g, top, SNOW[2]);
      var id = g.getImageData(0, 0, w, h + 6), d = id.data;
      for (var y = 0; y < h + 6; y++) for (var x = 0; x < w; x++) {
        var o = (y * w + x) * 4; if (d[o + 3] < 128) continue;
        var isTop = d[o] > 200 && d[o + 1] > 200;                                    /* snow-coloured */
        var col;
        if (isTop) col = (x + y) % 5 === 0 ? SNOW[1] : (y < h * 0.3 ? SNOW[3] : x < w * 0.45 ? SNOW[3] : SNOW[2]);
        else col = ((x + y) & 1) ? '#2fa4b8' : ICE[2];
        d[o] = parseInt(col.substr(1, 2), 16); d[o + 1] = parseInt(col.substr(3, 2), 16); d[o + 2] = parseInt(col.substr(5, 2), 16);
      }
      g.putImageData(id, 0, 0); outline(c); FLOE.push(c);
    }
  })();

  /* ------------------------------------------------ snow-capped town buildings */
  var snowCache = {};
  function snow(name) {
    if (snowCache[name] !== undefined) return snowCache[name];
    var src = PROP[name]; if (!src) return (snowCache[name] = null);
    var w = src.w, h = src.h + 6, c = cv(w, h), g = c.getContext('2d');
    g.drawImage(src.c, 0, 0);
    var id = g.getImageData(0, 0, w, h), d = id.data, op = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3] > 128; }
    var caps = [], icicles = [];
    for (var x = 0; x < w; x++) for (var y = 0; y < h; y++) {
      if (!a(x, y)) continue;
      if (!a(x, y - 1) && a(x, y + 1)) caps.push([x, y]);                          /* a top edge (outline row) */
      if (!a(x, y + 1) && y < src.h * 0.86 && x % 5 === 2 && a(x - 1, y) && a(x + 1, y)) icicles.push([x, y]);
    }
    caps.forEach(function (p) {
      var depth = 3 + ((p[0] * 7) % 3 === 0 ? 1 : 0);
      for (var k = 1; k <= depth; k++) if (a(p[0], p[1] + k)) P(g, k === 1 ? SNOW[3] : k === depth && (p[0] & 1) ? SNOW[1] : SNOW[2], p[0], p[1] + k);
    });
    icicles.forEach(function (p) {
      var len = 2 + (p[0] % 3);
      for (var k = 1; k <= len; k++) { P(g, k === len ? ICE[3] : ICE[2], p[0], p[1] + k); P(g, OUT, p[0] - 1, p[1] + k); P(g, OUT, p[0] + 1, p[1] + k); }
      P(g, OUT, p[0], p[1] + len + 1);
    });
    var nm = name + '_snow';
    PROP[nm] = { c: c, w: w, h: h, ax: src.ax, ay: src.ay };
    return (snowCache[name] = nm);
  }

  /* ------------------------------------------------ fx: snowfall, blizzard, aurora, frost vignette */
  var flakes = [], blizz = 0, blizzT = 60 + Math.random() * 60, blizzLeft = 0;
  var chill = 0, warmUntil = 0, chillMsgAt = 0, nextBite = 8;
  var vig = null;
  function bakeVig(level) {
    var c = cv(480, 320), g = c.getContext('2d'), depth = [0, 22, 36, 54][level];
    for (var y = 0; y < 320; y++) for (var x = 0; x < 480; x++) {
      var d = Math.min(x, 479 - x, (y - 0) * 1.4, (319 - y) * 1.4);
      if (d >= depth) continue;
      var dens = (1 - d / depth) * 16 * (level === 3 ? 1.15 : 1);
      var ripple = Math.sin(x * 0.19 + y * 0.31) * 1.4 + Math.sin(x * 0.07 - y * 0.13) * 2;
      if (BAYER[(y & 3) * 4 + (x & 3)] < dens + ripple) { g.fillStyle = (x + y) % 3 === 0 ? '#9fd8e6' : (x * 5 + y) % 7 === 0 ? '#ffffff' : '#d8f0fa'; g.fillRect(x, y, 1, 1); }
    }
    /* frost crystals reaching in from the corners */
    [[0, 0, 1, 1], [479, 0, -1, 1], [0, 319, 1, -1], [479, 319, -1, -1]].forEach(function (k) {
      for (var s = 0; s < 6 + level * 4; s++) { var len = 12 + level * 8 + (s * 5) % 11, an = 0.1 + s * 0.2; line(g, s % 2 ? '#ffffff' : '#9fd8e6', k[0], k[1], k[0] + k[2] * Math.cos(an) * len, k[1] + k[3] * Math.sin(an) * len * 0.8); }
    });
    return c;
  }
  function isNight() { var h = new Date().getHours(); return h >= 19 || h < 6 || !!Frost.forceNight; }
  function G() { return Extras.util.G(); }
  function nearWarm(g) {
    var p = g.player;
    for (var i = 0; i < World.props.length; i++) {
      var q = World.props[i], t = q.type;
      if ((t === 'campfire' || t === 'lantern' || t === 'beacon' || t === 'tavern' || t === 'tent_treasure' || t === 'tent_skull' || t === 'tent_trade' || t === 'grogbarrel') && Math.abs(q.x - p.x) < 70 && Math.abs(q.y - p.y) < 70) return true;
    }
    return false;
  }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }

  function update(dt, g) {
    if (!g || g.state === 'title') return;
    var w = g.atmoW ? g.atmoW[4] : 0;
    /* blizzard cycle: 18-30s every minute or two while in the frost sea */
    if (w > 0.45) {
      if (blizzLeft > 0) { blizzLeft -= dt; if (blizzLeft <= 0) { blizzT = 70 + Math.random() * 80; } }
      else { blizzT -= dt; if (blizzT <= 0) { blizzLeft = 18 + Math.random() * 12; toast('A BLIZZARD ROLLS IN', 'teal'); } }
    } else { blizzLeft = Math.max(0, blizzLeft - dt * 2); }
    var tgt = blizzLeft > 0 ? 1 : 0; blizz += (tgt - blizz) * Math.min(1, dt * 0.9);
    /* snowfall: diagonal pixel flakes, more in a blizzard */
    var rate = (w * 38 + blizz * 160) * dt, n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    for (var i = 0; i < n && flakes.length < 420; i++) {
      var big = Math.random() < 0.15;
      flakes.push({ x: Math.random() * 560 - 40, y: -4, vx: -(22 + Math.random() * 26) - blizz * 70, vy: (big ? 54 : 34) + Math.random() * 30 + blizz * 40, big: big, ph: Math.random() * 6 });
    }
    for (var k = flakes.length - 1; k >= 0; k--) {
      var f = flakes[k]; f.x += (f.vx + Math.sin(g.time * 2 + f.ph) * 6) * dt; f.y += f.vy * dt;
      if (f.y > 324 || f.x < -30) flakes.splice(k, 1);
    }
    /* chilled / frostbite on snowy ground */
    var onSnow = g.mode === 'foot' && g.currentIsland && g.currentIsland.region === 'frost' && w > 0.3;
    var now = Date.now();
    if (onSnow && now > warmUntil) {
      if (nearWarm(g)) chill = Math.max(0, chill - dt * 14);
      else chill = Math.min(80, chill + dt * (1 + blizz * 1.2));
    } else chill = Math.max(0, chill - dt * (onSnow ? 20 : 6));
    g.chillMul = chill >= 30 ? (chill >= 60 ? 0.62 : 0.8) : 1;
    g.chillLevel = chill >= 60 ? 2 : chill >= 30 ? 1 : 0;
    if (chill >= 30 && now - chillMsgAt > 25000 && chill < 31) { chillMsgAt = now; toast('YOU ARE CHILLED. WARM UP BY A FIRE OR EAT A HOT MEAL', 'teal'); }
    if (chill >= 60) {
      nextBite -= dt;
      if (nextBite <= 0) {
        nextBite = 9; var lost = Math.min(8, Crew.personal());
        if (lost > 0) Crew.spendPersonal(lost);
        g.shake = 3; toast(lost ? 'FROSTBITE!  -' + lost + ' GOLD' : 'FROSTBITE BITES DEEP', 'red');
        if (window.Chiptune) Chiptune.sfx('hurt');
      }
    }
  }

  function drawAurora(ctx, t, strength) {
    var cols = [['#1f8a6a', '#2fe0a0', '#7be8c8'], ['#4a2c9a', '#8a5ae0', '#c8a0ff'], ['#1f8a6a', '#2fe0a0', '#a8ffe0']];
    for (var r = 0; r < 3; r++) {
      var base = 14 + r * 12, amp = 9 + r * 3, c = cols[r], lvl = Math.round(16 * strength);
      for (var x = 0; x < 480; x += 2) {
        var y = base + Math.sin(x * 0.018 + t * 0.5 + r * 2) * amp + Math.sin(x * 0.043 - t * 0.3 + r) * 5, hgt = 9 + Math.sin(x * 0.03 + t * 0.9 + r) * 4;
        var sh = (x >> 1) & 3;
        if (lvl > 5) {
          ctx.fillStyle = c[0]; ctx.fillRect(x, Math.round(y), 2, Math.round(hgt * 0.3));
          ctx.fillStyle = c[1]; ctx.fillRect(x, Math.round(y + hgt * 0.3), 2, Math.round(hgt * 0.4));
          ctx.fillStyle = c[2]; ctx.fillRect(x, Math.round(y + hgt * 0.7), 2, Math.max(1, Math.round(hgt * 0.15)));
          ctx.fillStyle = c[0]; ctx.fillRect(x + (sh & 1), Math.round(y + hgt * 0.85), 1, 1); ctx.fillRect(x + ((sh >> 1) & 1), Math.round(y - 1), 1, 1);
        }
      }
    }
  }
  function drawFx(ctx, g, w) {
    if (!w || w < 0.02) { if (!chill) return; }
    /* aurora ribbons (night, frost sea) */
    if (w > 0.15 && isNight()) drawAurora(ctx, g.time, Math.min(1, w * 1.4));
    /* snow */
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i], x = Math.round(f.x), y = Math.round(f.y);
      if (f.big) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 2, 2); ctx.fillStyle = '#cfe4f2'; ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1); }
      else { ctx.fillStyle = (i & 1) ? '#ffffff' : '#d8ecf8'; ctx.fillRect(x, y, 1, 1); if (blizz > 0.4) ctx.fillRect(x + 1, y - 1, 1, 1); }
    }
    /* frost-rimmed vignette: more rime in a blizzard or when chilled */
    var lv = Math.max(blizz > 0.65 ? 3 : blizz > 0.25 ? 2 : (w > 0.5 ? 1 : 0), chill >= 60 ? 3 : chill >= 30 ? 2 : 0);
    if (lv) { vig = vig || []; vig[lv] = vig[lv] || bakeVig(lv); ctx.drawImage(vig[lv], 0, 0); }
    if (blizz > 0.3) {                                                         /* wind streaks */
      ctx.fillStyle = '#e8f4fc';
      for (var s = 0; s < 14 * blizz; s++) { var sx = ((g.time * 380 + s * 97) % 620) - 70, sy = (s * 53) % 320; ctx.fillRect(Math.round(480 - sx), sy, 14 + (s % 3) * 6, 1); }
    }
  }
  function hudChip(ctx, g) {
    if (!g.chillLevel) return;
    Art.panel(ctx, 170, 4, 118, 22, 'dark');
    Art.text(ctx, g.chillLevel === 2 ? 'FROSTBITE' : 'CHILLED', 229, 7, { color: g.chillLevel === 2 ? 'red' : 'teal', align: 'center', shadow: 'dark' });
    ctx.fillStyle = '#0c141c'; ctx.fillRect(176, 18, 106, 5);
    ctx.fillStyle = g.chillLevel === 2 ? '#c1121f' : '#8ae0ea'; ctx.fillRect(177, 19, Math.round(104 * Math.min(1, chill / 80)), 3);
  }
  function drawFloes(ctx, x0, y0, x1, y1, g) {
    if (!g || !g.atmoW || g.atmoW[4] < 0.05) return;
    var CELLP = 112;
    for (var cy = Math.floor(y0 / CELLP) - 1; cy <= Math.floor(y1 / CELLP) + 1; cy++) for (var cx = Math.floor(x0 / CELLP) - 1; cx <= Math.floor(x1 / CELLP) + 1; cx++) {
      var hsh = (cx * 73856093) ^ (cy * 19349663); hsh = (hsh ^ (hsh >>> 13)) >>> 0; if (hsh % 100 > 42) continue;
      var px = cx * CELLP + (hsh % 80) + 16 + Math.sin(g.time * 0.15 + hsh) * 7, py = cy * CELLP + ((hsh >> 8) % 80) + 16 + Math.sin(g.time * 0.4 + hsh * 0.3) * 1.5;
      if (px < x0 - 60 || px > x1 + 60 || py < y0 - 40 || py > y1 + 40) continue;
      var rw = World.regionWeights(px, py); if (rw[4] < 0.4) continue;
      var t = World.at(px, py), T = World.T; if (t !== T.DEEP && t !== T.SHALLOW) continue;
      var tl = World.at(px - 22, py), tr = World.at(px + 22, py), tb = World.at(px, py + 14); if (tl !== t && (tl !== T.DEEP && tl !== T.SHALLOW)) continue; if (tr !== T.DEEP && tr !== T.SHALLOW) continue; if (tb !== T.DEEP && tb !== T.SHALLOW) continue;
      var im = FLOE[hsh % FLOE.length];
      ctx.drawImage(im, Math.round(px - im.width / 2), Math.round(py - im.height / 2));
      /* water-line ripples */
      ctx.fillStyle = '#9fd8e6'; var rr = Math.floor(g.time * 2 + hsh) % 3; ctx.fillRect(Math.round(px - im.width / 2) + 2 + rr, Math.round(py + im.height / 2 - 1), im.width - 6, 1);
    }
  }

  function warm(msg) { chill = 0; warmUntil = Date.now() + 90000; toast(msg || 'WARMED UP', 'gold'); }

  Extras.world({ update: update, hudDraw: hudChip });
  window.Frost = { snow: snow, drawFx: drawFx, drawFloes: drawFloes, warm: warm, FLOE: FLOE, chill: function () { return chill; }, setChill: function (v) { chill = v; }, setBlizz: function (v) { blizz = v; blizzLeft = v ? 30 : 0; }, forceNight: false, flakes: flakes };
})();
