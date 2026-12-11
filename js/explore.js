/* Keg Lords — free-roam island life: foraging, wildlife hunting, and the Field Journal
   (castaway journals, lantern-lit cave murals, cairns and playful easter eggs). Every island can be explored any time. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, rnd = U.rnd, ri = U.ri, wrapLines = U.wrapLines;
  var W = 480, H = 320, REGROW = 30 * 60000, RESPAWN = 20 * 60000;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  function now() { return Date.now(); }
  function night() { var h = new Date().getHours(); return h >= 19 || h < 6; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h; }
  function onIsle(g) { return g.mode === 'foot' ? World.islandAt(g.player.x, g.player.y) : null; }

  /* ------------------------------------------------------------ flora and fauna data */
  var FLORA = {
    banana: { name: 'BANANAS', val: 18, prov: 'hearty', col: '#ffd166' },
    coconut: { name: 'COCONUTS', val: 20, prov: 'hearty', col: '#8a5a30' },
    mango: { name: 'MANGOES', val: 24, prov: 'hearty', col: '#f08a1c' },
    pomegranate: { name: 'POMEGRANATES', val: 28, prov: 'reef', col: '#b3202e' },
    ember: { name: 'EMBER-PINEAPPLE', val: 40, prov: 'fire', col: '#ff7a1a' },
    mushroom: { name: 'STARLIGHT MUSHROOM', val: 90, prov: 'tempest', col: '#9ffcff', night: true }
  };
  var BY_REGION = { shore: ['banana', 'coconut', 'mango'], ancient: ['mango', 'pomegranate', 'coconut'], wilds: ['pomegranate', 'banana', 'coconut'], roar: ['ember', 'coconut'], sea: ['coconut', 'banana'], frost: ['pomegranate', 'pomegranate', 'mushroom'] };
  var BEAST = {
    boar: { name: 'WILD BOAR', hp: 3, sp: 34, item: 'WILD BOAR HAUNCH', val: 70, prov: 'reef', xp: 'souls' },
    fowl: { name: 'PLUMED FOWL', hp: 1, sp: 46, item: 'PLUMED FOWL LEG', val: 40, prov: 'hearty', xp: 'souls' },
    viper: { name: 'SAND VIPER', hp: 2, sp: 30, item: 'SAND VIPER FILLET', val: 60, prov: 'fire', xp: 'souls' },
    crab: { name: 'ARMORED CRAB', hp: 3, sp: 22, item: 'ARMORED CRAB CLAW', val: 55, prov: 'reef', xp: 'souls' }
  };
  var BEAST_BY = { shore: ['crab', 'fowl', 'viper'], ancient: ['boar', 'fowl', 'crab'], wilds: ['boar', 'boar', 'crab', 'fowl'], roar: ['viper', 'crab', 'viper'], sea: ['crab', 'fowl'], frost: ['boar', 'crab'] };

  /* ------------------------------------------------------------ sprites (flat rects, 4-tone, dark outline) */
  var D = '#14100c';
  /* shaded sphere: ramp = [outline, shade, base, light] */
  function ball(ctx, cx, cy, r, k) {
    for (var yy = -r - 1; yy <= r + 1; yy++) for (var xx = -r - 1; xx <= r + 1; xx++) {
      var d = Math.sqrt(xx * xx + yy * yy); if (d > r + 0.9) continue;
      var c = k[2]; if (d > r - 0.4) c = k[0]; else if (xx + yy > r * 0.5) c = (xx + yy) & 1 ? k[1] : k[2]; else if (xx + yy < -r * 0.6) c = (xx + yy) & 1 ? k[3] : k[2];
      R(ctx, cx + xx, cy + yy, 1, 1, c);
    }
  }
  /* a drooping leaf/frond: path of 2-3px strokes along an arc, ramp light on top */
  function frond(ctx, x, y, dir, len, lift, k, w) {
    var pts = [];
    for (var i = 0; i <= len; i++) pts.push([x + dir * i, Math.round(y - Math.sin(i / len * 1.9) * lift + i * i / (len * 1.4))]);
    pts.forEach(function (p) { R(ctx, p[0], p[1] - 1, 1, (w || 3) + 1, k[0]); });
    pts.forEach(function (p, i) { R(ctx, p[0], p[1], 1, 1, k[3]); R(ctx, p[0], p[1] + 1, 1, (w || 3) - 2 || 1, i & 1 ? k[2] : k[1]); if ((w || 3) > 2) R(ctx, p[0], p[1] + (w || 3) - 1, 1, 1, k[1]); });
  }
  var GR = ['#0e3a1c', '#1f6b3a', '#2f8f4e', '#7ad86a'];
  function plant(ctx, kind, x, y, t, ripe) {
    R(ctx, x - 8, y - 1, 17, 3, 'rgba(0,0,0,.25)');
    var sw = Math.round(Math.sin(t * 1.4 + x) * 1);
    if (kind === 'mushroom') {
      var g = Math.sin(t * 3) > 0 ? '#caffff' : '#9ffcff';
      [[-5, 1, 4], [1, -1, 5], [6, 2, 3]].forEach(function (m) { R(ctx, m[0] + x - 1, y + m[1] - 5, 3, 6, D); R(ctx, m[0] + x, y + m[1] - 5, 1, 5, '#6a7a88'); R(ctx, m[0] + x + 1, y + m[1] - 5, 1, 5, '#3a4a58'); R(ctx, x + m[0] - m[2] - 1, y + m[1] - 10, m[2] * 2 + 3, 5, D); R(ctx, x + m[0] - m[2], y + m[1] - 9, m[2] * 2 + 1, 4, ripe ? g : '#3a5a6a'); R(ctx, x + m[0] - m[2], y + m[1] - 9, m[2] * 2 + 1, 1, ripe ? '#fff' : '#5a7a8a'); if (ripe) { R(ctx, x + m[0] - 1, y + m[1] - 8, 1, 1, '#4fd8e6'); R(ctx, x + m[0] + 2, y + m[1] - 7, 1, 1, '#4fd8e6'); } });
      if (ripe) for (var i = 0; i < 5; i++) R(ctx, x - 9 + i * 4, y - 16 - ((t * 8 + i * 5) % 9), 1, 1, '#caffff');
      return;
    }
    if (kind === 'ember') {
      [[-9, -13, -1], [-6, -17, -1], [0, -19, 0], [6, -17, 1], [9, -13, 1]].forEach(function (l) { for (var i = 0; i < 10; i++) { var lx = x + Math.round(l[0] * i / 9 * 0.9) + l[2] * 0, ly = y - 8 - Math.round((-l[1]) * i / 9); R(ctx, x + Math.round(l[0] * (i / 9)), y - 10 + Math.round(l[1] * (i / 9) + 8), 3, 2, D); } });
      [[-9, -13], [-6, -17], [0, -19], [6, -17], [9, -13]].forEach(function (l) { for (var i = 0; i < 10; i++) R(ctx, x + Math.round(l[0] * (i / 9)), y - 10 + Math.round(l[1] * (i / 9) + 8), 2, 1, i > 7 ? '#ff7a1a' : i & 1 ? '#2f8f4e' : '#1f6b3a'); });
      R(ctx, x - 7, y - 12, 15, 13, D);
      for (var yy = 0; yy < 11; yy++) for (var xx = 0; xx < 13; xx++) { var cell = ((xx + yy) % 4 === 0) || ((xx - yy + 40) % 4 === 0); var base = ripe ? (cell ? '#8a2b08' : (xx + yy) & 1 ? '#ff9a2a' : '#e85d04') : (cell ? '#3a2a14' : '#6a4a22'); R(ctx, x - 6 + xx, y - 11 + yy, 1, 1, base); }
      if (ripe) { R(ctx, x - 5, y - 10, 2, 2, '#ffd166'); R(ctx, x + 1, y - 7, 2, 2, '#fff3b0'); ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t * 5); R(ctx, x - 11, y - 16, 23, 20, '#ff7a1a'); ctx.globalAlpha = 1; }
      return;
    }
    if (kind === 'pomegranate') {
      R(ctx, x - 12, y - 14, 25, 14, D); R(ctx, x - 11, y - 13, 23, 12, GR[1]); R(ctx, x - 10, y - 13, 21, 3, GR[2]); R(ctx, x - 9, y - 12, 8, 2, GR[3]); for (var q = 0; q < 12; q++) R(ctx, x - 10 + (q * 5) % 21, y - 8 + (q * 3) % 6, 2, 1, GR[0]);
      if (ripe) [[-8, -9], [-1, -11], [6, -8], [-4, -4], [3, -5]].forEach(function (o) { ball(ctx, x + o[0], y + o[1], 2, ['#3a0508', '#8a1018', '#d0222e', '#ff6a6a']); R(ctx, x + o[0] - 1, y + o[1] - 3, 3, 1, '#3a0508'); });
      return;
    }
    if (kind === 'banana') {
      R(ctx, x - 2, y - 16, 5, 16, D); R(ctx, x - 1, y - 16, 3, 16, '#9aa66a'); R(ctx, x - 1, y - 16, 1, 16, '#c8d28a'); R(ctx, x + 1, y - 16, 1, 16, '#6a7a44');
      [[-1, 12, 5], [1, 12, 5], [-1, 8, 4], [1, 8, 4], [-1, 5, 3]].forEach(function (f, i) { frond(ctx, x + (f[0] < 0 ? -1 : 2), y - 16 + (i > 3 ? -2 : 0), f[0], f[1], f[2] + sw * 0, GR, 4); });
      if (ripe) { R(ctx, x + 2, y - 14, 2, 3, '#6a2a5a'); for (var b = 0; b < 3; b++) for (var f2 = 0; f2 < 3; f2++) { R(ctx, x + 3 + f2 * 2, y - 12 + b * 3 + f2 % 2, 2, 3, D); R(ctx, x + 3 + f2 * 2, y - 12 + b * 3 + f2 % 2, 1, 2, '#ffe08a'); R(ctx, x + 4 + f2 * 2, y - 11 + b * 3 + f2 % 2, 1, 2, '#e0a93a'); } }
      return;
    }
    if (kind === 'coconut') {
      for (var tr = 0; tr < 24; tr++) { var tx = x + Math.round(Math.sin(tr / 24 * 1.6) * 5); R(ctx, tx - 2, y - tr, 5, 1, D); R(ctx, tx - 1, y - tr, 3, 1, tr % 4 < 2 ? '#8a5a30' : '#6a4424'); R(ctx, tx - 1, y - tr, 1, 1, '#b07a44'); }
      var tx2 = x + Math.round(Math.sin(1.6) * 5), ty = y - 24;
      [[-1, 9, 5], [1, 9, 5], [-1, 6, 7], [1, 6, 7], [-1, 4, 2], [1, 4, 2]].forEach(function (f, i) { frond(ctx, tx2, ty + (i > 3 ? -1 : 0), f[0], f[1] + 2, f[2], GR, 3); });
      R(ctx, tx2 - 2, ty, 5, 3, D); if (ripe) { ball(ctx, tx2 - 2, ty + 3, 2, ['#1b110c', '#4a2f1b', '#7a5028', '#a8743c']); ball(ctx, tx2 + 2, ty + 3, 2, ['#1b110c', '#4a2f1b', '#7a5028', '#a8743c']); ball(ctx, tx2, ty + 5, 2, ['#1b110c', '#4a2f1b', '#7a5028', '#a8743c']); }
      return;
    }
    /* mango: round shaded canopy on a short trunk */
    R(ctx, x - 2, y - 10, 5, 10, D); R(ctx, x - 1, y - 10, 3, 10, '#6a4424'); R(ctx, x - 1, y - 10, 1, 10, '#a06a34');
    ball(ctx, x, y - 19, 11, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x - 7, y - 14, 6, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x + 7, y - 14, 6, [GR[0], GR[1], GR[2], GR[3]]);
    for (var lf = 0; lf < 10; lf++) R(ctx, x - 9 + (lf * 7) % 18, y - 24 + (lf * 5) % 12, 2, 1, GR[3]);
    if (ripe) [[-7, -12], [1, -9], [8, -13], [-2, -15]].forEach(function (o) { R(ctx, x + o[0], y + o[1] - 2, 1, 2, '#5a3a1e'); ball(ctx, x + o[0], y + o[1] + 1, 2, ['#3a1004', '#d0541a', '#f08a1c', '#ffd166']); R(ctx, x + o[0] + 1, y + o[1], 1, 2, '#c4410a'); });
  }
  function beast(ctx, b, t) {
    var x = Math.round(b.x), y = Math.round(b.y), f = b.dir < 0 ? -1 : 1, leg = Math.floor(t * 8 + b.ph) & 1, k = b.k;
    function rx(ox, w) { return f > 0 ? x + ox : x - ox - w + 1; }
    R(ctx, x - 9, y - 1, 19, 3, 'rgba(0,0,0,.25)');
    if (k === 'boar') {
      /* hooves + legs */
      [[-8, leg], [-4, 1 - leg], [4, leg], [8, 1 - leg]].forEach(function (l) { R(ctx, rx(l[0] - 1, 3), y - 5 - l[1], 3, 5 + l[1], D); R(ctx, rx(l[0], 1), y - 5 - l[1], 1, 4, '#5a3a28'); R(ctx, rx(l[0] - 1, 3), y - 1 - l[1] + 1, 3, 1, '#14100c'); });
      /* body: dark back, mid flank, light belly */
      R(ctx, rx(-10, 22), y - 14, 22, 11, D); R(ctx, rx(-9, 20), y - 13, 20, 9, '#5a3a28'); R(ctx, rx(-9, 20), y - 13, 20, 3, '#3a2418'); R(ctx, rx(-8, 18), y - 10, 18, 3, '#7a5236'); R(ctx, rx(-8, 16), y - 6, 16, 2, '#a07850'); R(ctx, rx(-5, 6), y - 11, 6, 1, '#8a6240');
      for (var m = 0; m < 6; m++) R(ctx, rx(-9 + m * 3, 2), y - 16 + (m & 1), 2, 3, '#2a1a10');            /* bristle mane */
      /* head, snout, tusks, ear, eye */
      R(ctx, rx(9, 8), y - 13, 8, 9, D); R(ctx, rx(10, 6), y - 12, 6, 7, '#6a4630'); R(ctx, rx(14, 4), y - 9, 4, 5, D); R(ctx, rx(15, 3), y - 8, 3, 3, '#c08a78'); R(ctx, rx(16, 1), y - 7, 1, 1, '#14100c');
      R(ctx, rx(13, 1), y - 5, 1, 3, '#f4ecd8'); R(ctx, rx(15, 1), y - 5, 1, 3, '#f4ecd8'); R(ctx, rx(10, 3), y - 15, 3, 3, D); R(ctx, rx(11, 1), y - 14, 1, 2, '#c08a78'); R(ctx, rx(12, 2), y - 11, 2, 2, '#14100c'); R(ctx, rx(12, 1), y - 11, 1, 1, '#fff3b0');
      R(ctx, rx(-12, 2), y - 12, 2, 4, D); R(ctx, rx(-13, 1), y - 13, 1, 3, '#3a2418');                          /* tail */
      if (b.tele > 0 && Math.floor(t * 12) % 2) { R(ctx, x - 2, y - 26, 4, 7, '#ff3a1a'); R(ctx, x - 2, y - 17, 4, 2, '#ff3a1a'); }
    } else if (k === 'fowl') {
      R(ctx, rx(-1, 1), y - 5, 1, 4 + leg, D); R(ctx, rx(3, 1), y - 5, 1, 4 + (1 - leg), D); R(ctx, rx(-2, 3), y - 1 - leg, 3, 1, '#c9a227'); R(ctx, rx(2, 3), y - 1 - (1 - leg), 3, 1, '#c9a227');
      for (var pl = 0; pl < 4; pl++) { R(ctx, rx(-11 + pl, 4), y - 16 + pl * 2 + (Math.floor(t * 4 + pl) & 1), 5, 3, D); R(ctx, rx(-10 + pl, 3), y - 15 + pl * 2 + (Math.floor(t * 4 + pl) & 1), 4, 1, ['#e85d04', '#ffd166', '#1f9aa8', '#7ad86a'][pl]); }
      R(ctx, rx(-6, 13), y - 13, 13, 9, D); R(ctx, rx(-5, 11), y - 12, 11, 7, '#1f8a98'); R(ctx, rx(-5, 11), y - 12, 11, 2, '#5cd6e0'); R(ctx, rx(-3, 6), y - 9, 6, 3, '#e8c24a'); R(ctx, rx(0, 5), y - 10, 5, 1, '#2f6a78');
      R(ctx, rx(5, 6), y - 18, 6, 8, D); R(ctx, rx(6, 4), y - 17, 4, 6, '#2a9ab0'); R(ctx, rx(8, 3), y - 15, 3, 1, '#e04a4a'); R(ctx, rx(10, 3), y - 14, 3, 2, '#f9c74f'); R(ctx, rx(7, 1), y - 16, 1, 1, '#14100c');
      R(ctx, rx(6, 1), y - 21, 1, 3, '#e85d04'); R(ctx, rx(8, 1), y - 22, 1, 4, '#ffd166'); R(ctx, rx(10, 1), y - 21, 1, 3, '#e85d04');                                 /* crest */
    } else if (k === 'viper') {
      var N = 15, pts = [];
      for (var i = 0; i < N; i++) { var u = i / (N - 1); pts.push([-15 + u * 26, -3 + Math.round(Math.sin(u * 6.5 + t * (b.charmed ? 1.5 : 4)) * (b.charmed ? 2 : 3))]); }
      var up = b.charmed ? 11 + Math.round(Math.sin(t * 3) * 1) : 0;
      if (b.charmed) { for (var c = 0; c < 3; c++) { R(ctx, x - 8, y - 4 + c * 0, 17, 1, D); } R(ctx, x - 9, y - 5, 19, 5, D); R(ctx, x - 8, y - 4, 17, 3, '#8a6a2c'); R(ctx, x - 8, y - 4, 17, 1, '#c9a24a'); for (var d = 0; d < 6; d++) R(ctx, x - 7 + d * 3, y - 3, 2, 1, '#4a3a1a'); R(ctx, rx(2, 5), y - 5 - up, 5, up + 1, D); R(ctx, rx(3, 3), y - 5 - up, 3, up, '#c9a24a'); for (var dd = 0; dd < up; dd += 3) R(ctx, rx(3, 3), y - 5 - dd, 3, 1, '#6a4a1a'); }
      else pts.forEach(function (p, i) { R(ctx, rx(p[0] - 1, 4), y + p[1] - 1, 4, 5, D); });
      if (!b.charmed) pts.forEach(function (p, i) { var wd = i > 12 ? 2 : 3; R(ctx, rx(p[0], 3), y + p[1], 3, wd, i % 4 < 2 ? '#c9a24a' : '#8a6a2c'); R(ctx, rx(p[0], 3), y + p[1], 3, 1, i % 4 < 2 ? '#e8c870' : '#a88a3c'); if (i % 4 === 1) R(ctx, rx(p[0] + 1, 1), y + p[1] + 1, 1, 1, '#4a3a1a'); });
      var hx = b.charmed ? 3 : 10, hy = b.charmed ? -5 - up : -3 + pts[N - 1][1];
      R(ctx, rx(hx - 1, 8), y + hy - 2, 8, 6, D); R(ctx, rx(hx, 6), y + hy - 1, 6, 4, '#c9a24a'); R(ctx, rx(hx, 6), y + hy - 1, 6, 1, '#e8c870'); R(ctx, rx(hx + 4, 1), y + hy, 1, 1, '#e04a4a'); R(ctx, rx(hx + 2, 1), y + hy - 1, 1, 1, '#14100c');
      if (b.charmed) { R(ctx, rx(hx - 3, 12), y + hy + 1, 12, 3, D); R(ctx, rx(hx - 2, 10), y + hy + 2, 10, 1, '#8a6a2c'); }
      if (Math.floor(t * 4) & 1) { R(ctx, rx(hx + 6, 3), y + hy + 1, 3, 1, '#e04a4a'); R(ctx, rx(hx + 8, 1), y + hy, 1, 3, '#e04a4a'); }
      if (b.charmed) for (var n = 0; n < 4; n++) { var q = (t * 0.9 + n / 4) % 1; R(ctx, x - 9 + n * 6, Math.round(y - 22 - q * 10), 2, 3, n & 1 ? '#caf0f8' : '#9ffcff'); }
    } else {
      /* armored crab: segmented shell, big claws, stalk eyes, walking legs */
      for (var l = 0; l < 4; l++) { var lx = x - 8 + l * 5 + (l > 1 ? 1 : 0), lo = (l + leg) & 1; R(ctx, lx, y - 4, 1, 3 + lo, D); R(ctx, lx - 1 + (l < 2 ? -1 : 1), y - 5, 2, 1, D); }
      R(ctx, x - 9, y - 11, 19, 8, D); R(ctx, x - 8, y - 10, 17, 6, '#5a7388'); R(ctx, x - 8, y - 10, 17, 2, '#9ab6cc'); R(ctx, x - 8, y - 6, 17, 2, '#3a5266'); R(ctx, x - 5, y - 10, 1, 6, '#2a3e50'); R(ctx, x, y - 10, 1, 6, '#2a3e50'); R(ctx, x + 5, y - 10, 1, 6, '#2a3e50'); R(ctx, x - 6, y - 9, 3, 1, '#c8e0f0');
      R(ctx, x - 13, y - 15, 7, 6, D); R(ctx, x - 12, y - 14, 5, 4, '#c24a4a'); R(ctx, x - 12, y - 14, 5, 1, '#e87a7a'); R(ctx, x - 10, y - 11, 1, 1, D); R(ctx, x - 9, y - 10, 2, 3, D);
      R(ctx, x + 7, y - 15, 7, 6, D); R(ctx, x + 8, y - 14, 5, 4, '#c24a4a'); R(ctx, x + 8, y - 14, 5, 1, '#e87a7a'); R(ctx, x + 8, y - 11, 1, 1, D); R(ctx, x + 6, y - 10, 2, 3, D);
      R(ctx, x - 4, y - 14, 1, 4, D); R(ctx, x + 3, y - 14, 1, 4, D); R(ctx, x - 5, y - 16, 3, 3, D); R(ctx, x + 2, y - 16, 3, 3, D); R(ctx, x - 4, y - 15, 1, 1, '#fff3b0'); R(ctx, x + 3, y - 15, 1, 1, '#fff3b0');
    }
    if (b.hit > 0) { R(ctx, x - 3, y - 28, 7, 5, '#fff3b0'); R(ctx, x - 1, y - 30, 3, 9, '#fff3b0'); }
  }

  /* ------------------------------------------------------------ the 25 discoveries */
  var STORIES = [
    { title: 'LOG OF THE GRIM SALLY', pages: [
      'DAY 3. THE GRIM SALLY RIDES LOW WITH SALVAGED KEGS. THE CREW SINGS. I DO NOT TRUST A SONG THIS CHEERFUL.',
      'DAY 19. A CHART IN A BOTTLE SHOWS A CAVE WHERE THE WALLS WEEP LIGHT. MIDGE SAYS LIGHT IS NOT WET. MIDGE IS WRONG.',
      'DAY 31. WE RAISED A LANTERN BEFORE THE WALL AND THE SERPENT TURNED ITS HEAD. SOME MEN RAN. I STAYED AND COUNTED STARS.',
      'DAY 40. THE CACHE LIES BEHIND THE SERPENT EYE. THE TIDE TAKES THE LAST PAGE. IF YE READ THIS, DIG SOUTH OF THE RIBS.'] },
    { title: "THE TIDEWARDEN'S LETTERS", pages: [
      'TO WHOEVER KEEPS THE LIGHT AFTER ME: THE FLAME MUST NEVER GUTTER. THE FOUNDERS ASKED ONE THING OF US, AND IT WAS THIS.',
      'THE GRUMBLING KEG IN THE SHRINE IS NOT FOR DRINKING. IT IS FOR REMEMBERING. TOAST IT ONCE A YEAR AND KEEP THE CANDLES LIT.',
      'A SPECTRAL CAPTAIN SAILED PAST AT MIDNIGHT, TANKARD RAISED. HE CALLED OUT THAT GLORY OUTLASTS GOLD. THEN HE WAS MIST.',
      'MY LAST COIN IS BURIED BENEATH THE CAIRN. TAKE IT. RAISE A LANTERN. THE SEA REMEMBERS THOSE WHO ASK POLITELY.'] }
  ];
  var MURALS = ['THE DROWNED SERPENT', 'THE LONG WAKE', 'THE KEG STARS', 'THE ANCHOR LIGHTS', 'THE GHOST WHALE', 'THE BRASS GULL'];
  var EGGS = [
    { key: 'chess', title: 'THE ETERNAL GAME', text: 'TWO SKELETONS, ONE CLIFF, ONE CHESSBOARD. THE WHITE KING HAS NOT MOVED IN THREE CENTURIES. NEITHER HAS THE BLACK ONE. THEY ARE BOTH VERY POLITE ABOUT IT.' },
    { key: 'crab', title: 'THE TRICORN CRAB', text: 'A CRAB IN A TINY TRICORN TIPS ITS HAT TO YOU AND SCUTTLES OFF, CAPTAIN OF NOTHING AND PROUD OF IT.' },
    { key: 'banjo', title: 'FIREFLY BANJO', text: 'THE BANJO BY THE CAMPFIRE IS IN TUNE. WHEN YE PLAY, THE FIREFLIES COME OUT TO DANCE.' },
    { key: 'shrine', title: "FOUNDERS' BARREL SHRINE", text: 'A SMALL SHRINE, FOUR CANDLES AND ONE ANCIENT KEG. THE PLAQUE READS: FOR THOSE WHO SAILED BEFORE US.' },
    { key: 'turtle', title: 'THE SLEEPING ISLET', text: 'THE ISLET BREATHES. IT IS A TURTLE THE SIZE OF A CHAPEL, SLEEPING IN THE SUN. YE PAT ITS SHELL AND IT SIGHS.' },
    { key: 'bottletree', title: 'THE BOTTLE TREE', text: 'A PALM HUNG WITH A HUNDRED BOTTLES. PUT YER EAR TO ONE AND THE SEA WHISPERS: KEEP SAILING.' },
    { key: 'mcfly', title: 'HERE LIES MISTERMCFLYXXVI', text: 'A SKELETON IN A PUFFY VEST, A BUSTED HOVERBOARD AT HIS FEET. THE PLAQUE: HE SAID HE WOULD BE BACK IN A MINUTE. THAT WAS 88 YEARS AGO.' },
    { key: 'onion', title: 'HERE LIES REDALIUMCEPA', text: 'A SKELETON HUGGING A GREAT RED ONION AND WEEPING, THOUGH HE HAS NO EYES TO WEEP WITH. THE PLAQUE: HE HAD LAYERS. SO MANY LAYERS.' },
    { key: 'officer', title: 'HERE LIES OFFIZERWEENIE', text: 'A SKELETON IN A CONSTABLE CAP, ONE BONY HAND SALUTING, THE OTHER STILL GRIPPING A HOT SAUSAGE. THE PLAQUE: HE DIED ON DUTY. THE SAUSAGE DID NOT.' },
    { key: 'cheez', title: 'HERE LIES DOUBLEXCHEEZ', text: 'A SKELETON BURIED IN CHEESE UP TO THE RIBS, WITH A VERY SMUG MOUSE ON HIS HEAD. THE PLAQUE: DOUBLE THE CHEESE. HALF THE REGRETS.' },
    { key: 'sandcastle', title: 'THE LONELY SANDCASTLE', text: 'A PERFECT LITTLE SANDCASTLE, FLAG AND ALL. THE TIDE NEVER TAKES IT. NOBODY KNOWS WHO KEEPS BUILDING IT.' },
    { key: 'duck', title: 'THE RUBBER DUCK OF DESTINY', text: 'A YELLOW DUCK SITS ON A ROCK, WATCHING THE HORIZON WITH GREAT PURPOSE. YE FEEL JUDGED. YE FEEL BLESSED.' }
  ];
  var DEFS = [];
  STORIES.forEach(function (st, s) { st.pages.forEach(function (p, i) { DEFS.push({ id: 'j' + s + i, type: 'journal', title: st.title + ' ' + (i + 1) + '/4', text: p }); }); });
  MURALS.forEach(function (m, i) { DEFS.push({ id: 'm' + i, type: 'mural', title: 'MURAL: ' + m, serp: i % 2 === 0 }); });
  EGGS.forEach(function (e, i) { DEFS.push({ id: 'e' + i, type: 'egg', key: e.key, title: e.title, text: e.text }); });
  for (var ci = 0; ci < 5; ci++) DEFS.push({ id: 'c' + ci, type: 'cairn', title: 'STONE CAIRN ' + (ci + 1) });
  var PLACED = null;
  function place() {
    if (PLACED) return PLACED;
    if (!window.World || !World.islands || !World.islands.length) return null;
    var pool = World.islands.filter(function (i) { return !i.decor && i.parts && i.parts[0] && i.id !== 'seadog' && i.kind !== 'seaport'; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    var used = {}; PLACED = [];
    DEFS.forEach(function (d, n) {
      var k = (n * 7 + 3) % pool.length; while (used[k]) k = (k + 1) % pool.length; used[k] = 1;
      var is = pool[k], rng = mulberry(hash(d.id)), p = spotOn(is, rng);
      PLACED.push({ d: d, isl: is, x: p.x, y: p.y, litT: 0, hit: 0 });
    });
    return PLACED;
  }
  function spotOn(is, rng, notNear) {
    for (var i = 0; i < 30; i++) {
      var p = is.parts[Math.floor(rng() * is.parts.length)], x = p.x + (rng() * 2 - 1) * 110, y = p.y + (rng() * 2 - 1) * 80, w = World.findWalkable(x, y, 70), h = World.islandAt(w.x, w.y);
      if (h && h.id === is.id && World.surf(w.x, w.y) !== 'water' && !World.blocked(w.x, w.y)) return { x: Math.round(w.x), y: Math.round(w.y) };
    }
    var f = World.findWalkable(is.parts[0].x, is.parts[0].y, 90); return { x: Math.round(f.x), y: Math.round(f.y) };
  }
  function found(id) { return !!S().field.found[id]; }
  function count() { var n = 0; DEFS.forEach(function (d) { if (found(d.id)) n++; }); return n; }
  function discover(d) {
    if (found(d.id)) return false;
    S().field.found[d.id] = now(); Extras.stat('journal', 1); Extras.guildXp('merchant', 120);
    toast('FIELD JOURNAL ' + count() + '/' + DEFS.length + ': ' + d.title.slice(0, 26), 'gold'); sfx('chest'); Extras.save(); return true;
  }

  /* ------------------------------------------------------------ per-island population */
  var POP = {};
  function pop(is) {
    if (POP[is.id]) return POP[is.id];
    var rng = mulberry(hash('pop' + is.id)), fl = [], bs = [], list = BY_REGION[is.region] || BY_REGION.sea, bl = BEAST_BY[is.region] || BEAST_BY.sea;
    var town = is.kind === 'outpost' || is.kind === 'hideout', nf = town ? 2 : is.kind === 'large' || is.kind === 'fort' ? 12 : 7, nb = town ? 0 : is.kind === 'large' || is.kind === 'fort' ? 5 : 3;
    for (var i = 0; i < nf; i++) { var p = spotOn(is, rng), kind = rng() < 0.22 ? 'mushroom' : list[Math.floor(rng() * list.length)]; fl.push({ key: is.id + ':f' + i, k: kind, x: p.x, y: p.y }); }
    for (var j = 0; j < nb; j++) { var q = spotOn(is, rng), k = bl[Math.floor(rng() * bl.length)]; bs.push({ key: is.id + ':b' + j, k: k, hx: q.x, hy: q.y, x: q.x, y: q.y, tx: q.x, ty: q.y, dir: 1, ph: rng() * 6, hp: BEAST[k].hp, hit: 0, tele: 0, wait: 0, stun: 0, charmed: 0, dead: false }); }
    return (POP[is.id] = { fl: fl, bs: bs });
  }
  function takenFresh(key, span) { var ts = S().field.taken[key]; return !ts || now() - ts > span; }
  function ripe(f) { return takenFresh(f.key, REGROW) && (!FLORA[f.k].night || night()); }

  /* ------------------------------------------------------------ actions */
  function addFood(kind, name, id, val, prov) { if (Extras.addItem({ kind: kind, id: id, name: name, val: val, prov: prov, cook: 0 })) { sfx('pickup'); return true; } return false; }
  function pick(f) {
    var F = FLORA[f.k]; if (!addFood('fruit', F.name, f.k, F.val + ri(0, 6), F.prov)) return;
    S().field.taken[f.key] = now(); Extras.stat('forage', 1); Extras.guildXp('merchant', 30);
    if (!S().field.firsts[f.k]) { S().field.firsts[f.k] = 1; toast('FIRST ' + F.name + ' FOUND', 'teal'); }
    toast('+1 ' + F.name, 'green'); Extras.save();
  }
  function swing(b) {
    var g = G(), B = BEAST[b.k]; sfx('sword');
    if (b.k === 'viper' && !b.charmed && Math.random() < 0.35) { bite(b); return; }
    b.hp--; b.hit = 0.25; b.stun = 0.5; b.dir = g.player.x < b.x ? 1 : -1; b.x += (b.x - g.player.x) * 0.25;
    if (b.hp <= 0) {
      b.dead = true; S().field.taken[b.key] = now(); Extras.stat('hunt', 1); Extras.guildXp(B.xp, 45);
      addFood('meat', B.item, b.k, B.val + ri(0, 15), B.prov); toast('+1 ' + B.item + ' (RAW)', 'gold'); S().field.firsts[b.k] = 1; Extras.save();
    }
  }
  function bite(b) {
    var g = G(); g.shake = 3; sfx('error'); var l = Math.min(Crew.personal(), 20); if (l) Crew.addPersonal(-l);
    toast(b.k === 'viper' ? 'SNAKEBITE! -' + l + 'G. CHARM IT WITH AN INSTRUMENT [PLAY]' : 'GORED! -' + l + 'G', 'red'); b.stun = 1; g.player.x += (g.player.x - b.x) > 0 ? 14 : -14;
  }
  function updateBeasts(dt, g) {
    var isle = onIsle(g); if (!isle) return;
    var P = pop(isle), px = g.player.x, py = g.player.y;
    P.bs.forEach(function (b) {
      if (b.dead) return;
      if (!takenFresh(b.key, RESPAWN)) { b.dead = true; return; }
      b.hit = Math.max(0, b.hit - dt); b.stun = Math.max(0, b.stun - dt); b.wait -= dt;
      var d = Math.hypot(px - b.x, py - b.y), B = BEAST[b.k];
      if (b.k === 'viper') b.charmed = Extras.playing() && d < 80 ? 2 : Math.max(0, b.charmed - dt);
      if (b.stun > 0 || (b.k === 'viper' && b.charmed > 0)) return;
      var spd = B.sp;
      if (b.k === 'boar' && d < 80) { if (b.tele <= 0 && !b.dash) b.tele = 0.7; }
      if (b.tele > 0) { b.tele -= dt; if (b.tele <= 0) { b.dash = 0.5; b.tx = px; b.ty = py; } }
      else if (b.dash > 0) { b.dash -= dt; spd = 120; if (d < 14) { bite(b); b.dash = 0; } }
      else if (b.k === 'viper' && d < 36) { if (b.wait <= 0) { b.wait = 1.6; bite(b); } }
      else if (b.k === 'fowl' && d < 70) { b.tx = b.x + (b.x - px) * 2; b.ty = b.y + (b.y - py) * 2; spd = 70; }
      else if (b.wait <= 0 || Math.hypot(b.tx - b.x, b.ty - b.y) < 3) { b.tx = b.hx + rnd(-50, 50); b.ty = b.hy + rnd(-35, 35); b.wait = rnd(1.5, 4); if (Math.random() < 0.4) { b.tx = b.x; b.ty = b.y; } }
      var dx = b.tx - b.x, dy = b.ty - b.y, dd = Math.hypot(dx, dy);
      if (dd > 2) { var nx = b.x + dx / dd * spd * dt, ny = b.y + dy / dd * spd * dt; if (!World.blocked(nx, ny)) { b.x = nx; b.y = ny; b.dir = dx < 0 ? -1 : 1; } else b.tx = b.x; }
    });
  }

  /* ------------------------------------------------------------ secrets: actors and interaction */
  var ST = ['#14141a', '#3a3a46', '#5a5a68', '#8a8a98'];
  function rock(ctx, x, y, w, h) { R(ctx, x, y, w, h, ST[0]); R(ctx, x + 1, y + 1, w - 2, h - 2, ST[2]); R(ctx, x + 1, y + 1, w - 2, 1, ST[3]); R(ctx, x + 1, y + 1, 1, h - 2, ST[3]); R(ctx, x + 1, y + h - 2, w - 2, 1, ST[1]); R(ctx, x + w - 2, y + 1, 1, h - 2, ST[1]); }
  function drawSecret(ctx, p, t, g) {
    var x = p.x, y = p.y, d = p.d, got = found(d.id);
    R(ctx, x - 12, y - 1, 25, 3, 'rgba(0,0,0,.25)');
    if (d.type === 'journal') {
      /* abandoned camp: lean-to, cold fire ring, open book on a crate, bottle */
      R(ctx, x - 18, y - 18, 3, 18, '#14100c'); R(ctx, x - 17, y - 18, 1, 18, '#8a5a30'); R(ctx, x - 4, y - 14, 3, 14, '#14100c'); R(ctx, x - 3, y - 14, 1, 14, '#8a5a30');
      for (var i = 0; i < 14; i++) { R(ctx, x - 17 + i, y - 18 + Math.round(i * 0.4), 1, 6, '#14100c'); R(ctx, x - 17 + i, y - 17 + Math.round(i * 0.4), 1, 4, i % 4 < 2 ? '#7a6a4a' : '#5a4c32'); }
      R(ctx, x - 17, y - 13, 15, 1, '#3a3022');
      R(ctx, x + 6, y - 3, 12, 4, '#14100c'); R(ctx, x + 7, y - 2, 10, 2, '#4a4038'); [[8, -4], [11, -5], [14, -4]].forEach(function (o) { R(ctx, x + o[0], y + o[1], 3, 2, '#2a2420'); R(ctx, x + o[0], y + o[1], 3, 1, '#5a5048'); });
      R(ctx, x - 12, y - 10, 12, 10, '#14100c'); R(ctx, x - 11, y - 9, 10, 8, '#6a4624'); R(ctx, x - 11, y - 9, 10, 2, '#a06a34'); R(ctx, x - 6, y - 9, 1, 8, '#3a2412');
      R(ctx, x - 12, y - 14, 12, 5, '#14100c'); R(ctx, x - 11, y - 13, 5, 4, '#f4ecd8'); R(ctx, x - 5, y - 13, 5, 4, '#e8e0cc'); R(ctx, x - 6, y - 13, 1, 4, '#8a6a42'); for (var l = 0; l < 3; l++) { R(ctx, x - 10, y - 12 + l, 3, 1, '#8a7a5a'); R(ctx, x - 4, y - 12 + l, 3, 1, '#8a7a5a'); }
      if (!got && Math.floor(t * 2) % 2) { R(ctx, x - 7, y - 24, 3, 6, '#ffd166'); R(ctx, x - 7, y - 16, 3, 1, '#ffd166'); }
    } else if (d.type === 'mural') {
      var lit = p.litT > 0 || got && Extras.lantern() > 0, gl = Math.floor(t * 4) & 1 ? '#7dffd1' : '#4fd8e6';
      rock(ctx, x - 17, y - 44, 35, 45); R(ctx, x - 14, y - 41, 29, 38, ST[0]); R(ctx, x - 13, y - 40, 27, 36, ST[1]);
      R(ctx, x - 20, y - 4, 41, 5, ST[0]); R(ctx, x - 19, y - 3, 39, 3, ST[2]); R(ctx, x - 19, y - 3, 39, 1, ST[3]);
      for (var c = 0; c < 8; c++) { R(ctx, x - 12 + c * 3, y - 40, 2, 2, ST[3]); R(ctx, x - 12 + c * 3, y - 6, 2, 2, ST[2]); }   /* greek-key border */
      R(ctx, x - 8, y - 15, 1, 6, '#14141a'); R(ctx, x + 6, y - 38, 1, 5, '#14141a'); R(ctx, x + 7, y - 33, 1, 4, '#14141a'); R(ctx, x - 15, y - 12, 4, 6, '#2f6a3a'); R(ctx, x - 14, y - 14, 3, 3, '#4a9a4a'); R(ctx, x + 11, y - 42, 4, 3, '#2f6a3a');
      if (!lit) { for (var f = 0; f < 6; f++) R(ctx, x - 9 + (f * 5) % 20, y - 34 + (f * 7) % 24, 2, 1, ST[2]); }
      if (lit) {
        if (d.serp) { for (var s = 0; s < 18; s++) { var sx = x - 11 + s, sy = y - 22 + Math.round(Math.sin(s * 0.6 + t * 2) * 8); R(ctx, sx, sy - 1, 2, 4, '#14141a'); R(ctx, sx, sy, 2, 2, s % 3 ? gl : '#caffff'); } R(ctx, x + 8, y - 28, 6, 6, '#14141a'); R(ctx, x + 9, y - 27, 4, 4, '#fff275'); R(ctx, x + 10, y - 26, 2, 2, '#fff'); }
        else { [[-9, -33], [-1, -28], [7, -34], [9, -21], [-7, -16], [3, -12]].forEach(function (c2, n) { R(ctx, x + c2[0] - 1, y + c2[1] - 1, 5, 5, '#14141a'); R(ctx, x + c2[0], y + c2[1], 3, 3, n & 1 ? '#fff275' : '#ffd166'); R(ctx, x + c2[0], y + c2[1], 1, 1, '#fff'); }); [[-8, -31, 8, 2], [-1, -26, 6, 2], [-6, -14, 10, 2]].forEach(function (c3) { R(ctx, x + c3[0], y + c3[1], c3[2], 1, gl); }); }
        ctx.globalAlpha = 0.22; R(ctx, x - 21, y - 48, 43, 54, '#7dffd1'); ctx.globalAlpha = 1;
      }
    } else if (d.type === 'cairn') {
      rock(ctx, x - 12, y - 7, 25, 8); rock(ctx, x - 9, y - 13, 19, 7); rock(ctx, x - 6, y - 18, 13, 6); rock(ctx, x - 3, y - 22, 7, 5);
      R(ctx, x - 10, y - 5, 4, 1, ST[1]); R(ctx, x + 3, y - 11, 4, 1, ST[1]); R(ctx, x - 5, y - 16, 3, 1, ST[3]); R(ctx, x + 6, y - 5, 6, 3, '#2f6a3a'); R(ctx, x + 7, y - 6, 3, 1, '#4a9a4a'); R(ctx, x - 12, y - 1, 3, 2, ST[0]);
      R(ctx, x - 1, y - 25, 3, 3, '#14100c'); R(ctx, x - 1, y - 25, 3, 2, '#e8e0cc');
      if (!got && Math.floor(t * 3) % 3 === 0) { R(ctx, x, y - 31, 2, 5, '#fff275'); R(ctx, x - 1, y - 29, 4, 1, '#fff275'); }
    } else drawEgg(ctx, p, t);
  }
  var OB = ['#14100c', '#4a2f1b', '#7a5028', '#b27a3c'];

  /* seated/fallen skeleton with per-person props; plaque is a driftwood board with the handle written on it */
  function remains(ctx, x, y, t, who) {
    var B = '#e8e0cc', B2 = '#b0a488', O = D;
    function plaque(name) { R(ctx, x - 19, y - 14, 3, 14, O); R(ctx, x - 18, y - 14, 1, 14, OB[3]); R(ctx, x - 22, y - 11, 9, 3, O); R(ctx, x - 21, y - 10, 7, 1, OB[3]); Art.text(ctx, name, x, y - 48, { color: 'white', align: 'center', shadow: 'dark' }); }
    function mound() { R(ctx, x - 14, y - 4, 31, 5, O); R(ctx, x - 13, y - 3, 29, 3, '#b49a62'); R(ctx, x - 13, y - 3, 29, 1, '#d8c48a'); }
    function skull(sx, sy) { R(ctx, sx, sy, 10, 10, O); R(ctx, sx + 1, sy + 1, 8, 7, B); R(ctx, sx + 1, sy + 1, 8, 1, '#fff'); R(ctx, sx + 2, sy + 3, 2, 3, O); R(ctx, sx + 6, sy + 3, 2, 3, O); R(ctx, sx + 4, sy + 6, 2, 1, O); R(ctx, sx + 2, sy + 8, 6, 2, B2); for (var q = 0; q < 3; q++) R(ctx, sx + 3 + q * 2, sy + 8, 1, 2, O); }
    function torso(sx, sy, col) { R(ctx, sx, sy, 12, 11, O); R(ctx, sx + 1, sy + 1, 10, 9, col || 'rgba(0,0,0,0)'); for (var r = 0; r < 3; r++) { R(ctx, sx + 2, sy + 2 + r * 3, 8, 1, B); R(ctx, sx + 5, sy + 1, 2, 9, B2); } }
    mound();
    if (who === 'mcfly') {
      plaque('MISTERMCFLYXXVI');
      R(ctx, x - 12, y - 6, 28, 4, O); R(ctx, x - 11, y - 5, 26, 2, '#e8559a'); R(ctx, x - 11, y - 5, 26, 1, '#ff9ac8'); R(ctx, x - 14, y - 5, 3, 2, '#9ac8ff'); R(ctx, x + 14, y - 5, 3, 2, '#9ac8ff');   /* pink hoverboard */
      torso(x - 3, y - 17, '#d86a1a'); R(ctx, x - 3, y - 17, 12, 3, '#ff9a3a'); R(ctx, x + 2, y - 15, 1, 8, O);                                                                                  /* orange puffy vest */
      skull(x - 2, y - 28); R(ctx, x - 3, y - 29, 12, 2, '#c24a4a');                                                                                                                              /* bandana */
      R(ctx, x + 9, y - 14, 5, 2, O); R(ctx, x + 10, y - 14, 4, 1, B); R(ctx, x - 7, y - 14, 5, 2, O); R(ctx, x - 6, y - 14, 4, 1, B);
      if (Math.floor(t * 2) & 1) { R(ctx, x + 14, y - 8, 2, 1, '#9ac8ff'); R(ctx, x + 16, y - 7, 2, 1, '#caf0f8'); }
    } else if (who === 'onion') {
      plaque('REDALIUMCEPA');
      torso(x - 7, y - 16, 'rgba(0,0,0,0)'); skull(x - 6, y - 27); R(ctx, x - 6, y - 17, 12, 1, B);
      ball(ctx, x + 7, y - 12, 8, ['#14100c', '#6a1030', '#a8204a', '#e0508a']); R(ctx, x + 2, y - 13, 12, 1, '#6a1030'); R(ctx, x + 1, y - 10, 12, 1, '#6a1030'); R(ctx, x + 6, y - 22, 3, 5, O); R(ctx, x + 7, y - 21, 1, 4, '#8a6a3a');   /* big red onion */
      R(ctx, x - 6, y - 10, 5, 3, O); R(ctx, x - 5, y - 10, 4, 2, B);
      var d2 = (t * 1.5) % 1; R(ctx, x - 5, Math.round(y - 20 + d2 * 12), 1, 2, '#7dd6ff'); R(ctx, x + 1, Math.round(y - 20 + ((d2 + 0.5) % 1) * 12), 1, 2, '#7dd6ff');   /* tears */
    } else if (who === 'officer') {
      plaque('OFFIZERWEENIE');
      torso(x - 5, y - 17, '#1f3a6a'); R(ctx, x - 5, y - 17, 12, 3, '#3a5a9a'); R(ctx, x + 3, y - 14, 3, 3, '#f9c74f'); R(ctx, x + 4, y - 13, 1, 1, '#fff');   /* blue coat, badge */
      skull(x - 4, y - 28); R(ctx, x - 6, y - 31, 14, 3, O); R(ctx, x - 5, y - 30, 12, 1, '#1f3a6a'); R(ctx, x - 3, y - 36, 10, 6, O); R(ctx, x - 2, y - 35, 8, 4, '#1f3a6a'); R(ctx, x + 1, y - 34, 2, 2, '#f9c74f');   /* constable cap */
      R(ctx, x + 7, y - 24, 3, 6, O); R(ctx, x + 8, y - 24, 1, 6, B); R(ctx, x + 6, y - 32 - (Math.floor(t * 3) & 1), 6, 2, O);                                                                                 /* salute */
      R(ctx, x - 14, y - 11, 12, 5, O); R(ctx, x - 13, y - 10, 10, 3, '#c85a2a'); R(ctx, x - 13, y - 10, 10, 1, '#e88a4a'); R(ctx, x - 10, y - 9, 6, 1, '#f9c74f'); R(ctx, x - 12, y - 8, 8, 1, '#7a2a10');   /* hot sausage in a bun */
    } else {
      plaque('DOUBLEXCHEEZ');
      for (var i = 0; i < 2; i++) { var cx = x - 16 + i * 26; R(ctx, cx, y - 12, 12, 9, O); R(ctx, cx + 1, y - 11, 10, 7, '#f9c74f'); R(ctx, cx + 1, y - 11, 10, 2, '#ffe08a'); R(ctx, cx + 2, y - 8, 2, 2, '#c9a227'); R(ctx, cx + 7, y - 7, 2, 2, '#c9a227'); }
      torso(x - 7, y - 20, '#f9c74f'); R(ctx, x - 7, y - 11, 14, 8, O); R(ctx, x - 6, y - 10, 12, 6, '#f9c74f'); R(ctx, x - 6, y - 10, 12, 2, '#ffe08a'); R(ctx, x - 3, y - 8, 2, 2, '#c9a227'); R(ctx, x + 2, y - 7, 2, 2, '#c9a227');   /* cheese heap */
      skull(x - 6, y - 31); R(ctx, x - 5, y - 24, 8, 1, B);
      var mx = Math.round(Math.sin(t * 2) * 1); R(ctx, x - 2 + mx, y - 37, 6, 5, O); R(ctx, x - 1 + mx, y - 36, 4, 3, '#9a9aa8'); R(ctx, x + mx, y - 40, 2, 3, O); R(ctx, x + 3 + mx, y - 40, 2, 3, O); R(ctx, x + 4 + mx, y - 36, 1, 1, '#e04a4a'); R(ctx, x + 5 + mx, y - 34, 4, 1, '#e8a0a0');
    }
  }
  function drawEgg(ctx, p, t) {
    var x = p.x, y = p.y, k = p.d.key;
    if (k === 'mcfly' || k === 'onion' || k === 'officer' || k === 'cheez') remains(ctx, x, y, t, k);
    else if (k === 'sandcastle') {
      R(ctx, x - 16, y - 4, 33, 5, '#8a6a32'); R(ctx, x - 15, y - 3, 31, 3, '#d8c48a'); R(ctx, x - 15, y - 3, 31, 1, '#efe0a8');
      [[-14, 10], [10, 10], [-3, 16]].forEach(function (c, i) { R(ctx, x + c[0] - 1, y - 4 - c[1], 9 + (i === 2 ? 2 : 0), c[1], '#8a6a32'); R(ctx, x + c[0], y - 4 - c[1], 7 + (i === 2 ? 2 : 0), c[1] - 1, '#d8c48a'); R(ctx, x + c[0], y - 4 - c[1], 7 + (i === 2 ? 2 : 0), 1, '#efe0a8'); for (var m = 0; m < 3; m++) R(ctx, x + c[0] + m * 3, y - 6 - c[1], 2, 2, '#d8c48a'); R(ctx, x + c[0] + 3, y - 12 + (i === 2 ? -6 : 0), 2, 3, '#6a5a32'); });
      R(ctx, x - 1, y - 16, 5, 5, '#8a6a32'); R(ctx, x, y - 15, 3, 3, '#6a5a32'); R(ctx, x + 1, y - 30, 1, 14, D); R(ctx, x + 2, y - 30 + (Math.floor(t * 3) & 1), 7, 4, '#e04a4a'); R(ctx, x + 2, y - 30, 7, 1, '#ff8a8a');
      R(ctx, x - 20, y - 3, 4, 1, '#caf0f8'); R(ctx, x + 19, y - 2, 4, 1, '#caf0f8');
    } else if (k === 'duck') {
      rock(ctx, x - 14, y - 10, 29, 11); rock(ctx, x - 9, y - 15, 19, 7); var bb = Math.round(Math.sin(t * 2) * 1);
      ball(ctx, x, y - 22 + bb, 6, ['#8a5a00', '#e0a000', '#ffd21a', '#fff27a']); ball(ctx, x + 4, y - 31 + bb, 4, ['#8a5a00', '#e0a000', '#ffd21a', '#fff27a']);
      R(ctx, x + 8, y - 32 + bb, 5, 3, D); R(ctx, x + 8, y - 32 + bb, 4, 2, '#e8601a'); R(ctx, x + 5, y - 33 + bb, 1, 1, D); R(ctx, x - 6, y - 24 + bb, 3, 3, '#e0a000');
      R(ctx, x - 6, y - 36 + bb, 14, 2, '#14100c'); R(ctx, x - 3, y - 40 + bb, 8, 4, '#14100c'); R(ctx, x - 2, y - 39 + bb, 6, 2, '#b3202e');
    } else if (k === 'chess') {
      /* two skeletons seated at a checker board on a barrel; one's hand hovers over a piece */
      R(ctx, x - 12, y - 14, 25, 14, OB[0]); R(ctx, x - 11, y - 13, 23, 12, OB[2]); R(ctx, x - 11, y - 13, 5, 12, OB[3]); R(ctx, x + 6, y - 13, 5, 12, OB[1]); R(ctx, x - 12, y - 8, 25, 1, '#14100c');
      for (var i = 0; i < 6; i++) for (var j = 0; j < 2; j++) R(ctx, x - 9 + i * 3, y - 17 + j * 3, 3, 3, (i + j) & 1 ? '#2a2420' : '#e8e0cc');
      R(ctx, x - 10, y - 18, 20, 7, 'rgba(0,0,0,0)'); R(ctx, x - 4, y - 22, 3, 5, '#14100c'); R(ctx, x - 3, y - 21, 1, 4, '#fff'); R(ctx, x + 3, y - 20, 3, 3, '#14100c'); R(ctx, x + 4, y - 19, 1, 1, '#ffd166');
      [[-24, 1], [16, -1]].forEach(function (sk) { var sx = x + sk[0]; R(ctx, sx, y - 24, 9, 9, OB[0]); R(ctx, sx + 1, y - 23, 7, 7, '#e8e0cc'); R(ctx, sx + 1, y - 23, 7, 1, '#fff'); R(ctx, sx + 2, y - 21, 2, 2, OB[0]); R(ctx, sx + 5, y - 21, 2, 2, OB[0]); R(ctx, sx + 3, y - 17, 3, 1, OB[0]); R(ctx, sx + 2, y - 15, 5, 11, OB[0]); for (var rb = 0; rb < 3; rb++) R(ctx, sx + 3, y - 14 + rb * 3, 3, 1, '#e8e0cc'); R(ctx, sx + 1, y - 4, 7, 4, OB[0]); R(ctx, sx + 2, y - 3, 5, 2, '#c9bda4'); R(ctx, sx + (sk[1] > 0 ? 8 : -2), y - 14, 3, 6, OB[0]); R(ctx, sx + (sk[1] > 0 ? 9 : -1), y - 13, 1, 5, '#e8e0cc'); });
      R(ctx, x - 24, y - 26, 9, 3, '#b3202e'); R(ctx, x - 15, y - 25, 3, 4, '#7a1020');   /* one wears a bandana */
      if (Math.floor(t * 0.5) % 2) { R(ctx, x - 14, y - 32, 3, 3, '#ffd166'); R(ctx, x - 14, y - 33, 3, 1, '#fff'); }
    } else if (k === 'crab') {
      var cx = x + Math.round(Math.sin(t * 0.8) * 12), lg = Math.floor(t * 8) & 1;
      R(ctx, cx - 8, y - 5, 17, 4, 'rgba(0,0,0,0)'); for (var q = 0; q < 4; q++) { R(ctx, cx - 9 + q * 5, y - 4, 1, 3 + ((q + lg) & 1), OB[0]); }
      R(ctx, cx - 8, y - 10, 17, 7, OB[0]); R(ctx, cx - 7, y - 9, 15, 5, '#c24a4a'); R(ctx, cx - 7, y - 9, 15, 1, '#e87a7a'); R(ctx, cx - 7, y - 5, 15, 1, '#8a2a2a');
      R(ctx, cx - 13, y - 14, 6, 6, OB[0]); R(ctx, cx - 12, y - 13, 4, 4, '#c24a4a'); R(ctx, cx + 8, y - 14, 6, 6, OB[0]); R(ctx, cx + 9, y - 13, 4, 4, '#c24a4a'); R(ctx, cx - 9, y - 9, 2, 3, OB[0]); R(ctx, cx + 8, y - 9, 2, 3, OB[0]);
      /* the shell hat: a tiny tricorn with a skull badge + a gold coin shield */
      R(ctx, cx - 7, y - 14, 15, 3, OB[0]); R(ctx, cx - 6, y - 13, 13, 1, '#2b2f3a'); R(ctx, cx - 4, y - 18, 9, 5, OB[0]); R(ctx, cx - 3, y - 17, 7, 3, '#2b2f3a'); R(ctx, cx - 1, y - 17, 3, 3, '#e8e0cc'); R(ctx, cx - 1, y - 17, 1, 1, OB[0]); R(ctx, cx + 1, y - 17, 1, 1, OB[0]);
      R(ctx, cx - 3, y - 11, 1, 1, '#fff'); R(ctx, cx + 2, y - 11, 1, 1, '#fff');
    } else if (k === 'banjo') {
      var pl = Extras.playing();
      R(ctx, x - 16, y - 4, 33, 4, OB[0]); R(ctx, x - 15, y - 3, 31, 2, '#6a6a76'); R(ctx, x - 10, y - 8, 7, 5, OB[0]); R(ctx, x - 9, y - 7, 5, 3, '#3a3a44'); R(ctx, x + 3, y - 8, 7, 5, OB[0]); R(ctx, x + 4, y - 7, 5, 3, '#3a3a44');
      /* skeleton hand reaching for strings is implied: banjo propped on a stump */
      ball(ctx, x, y - 16, 7, [OB[0], pl ? '#c8681a' : '#8a4410', pl ? '#ff9a3a' : '#e85d04', pl ? '#ffe08a' : '#ffa850']); ball(ctx, x, y - 16, 4, ['#4a3a2a', '#e8e0cc', '#f4ecd8', '#fff']);
      for (var br = 0; br < 8; br++) { var an = br / 8 * 6.28; R(ctx, Math.round(x + Math.cos(an) * 5.5), Math.round(y - 16 + Math.sin(an) * 5.5), 1, 1, '#c9a227'); }
      R(ctx, x - 1, y - 38, 3, 17, OB[0]); R(ctx, x, y - 37, 1, 16, '#c8a060'); R(ctx, x + 1, y - 37, 1, 16, '#8a6a3a'); R(ctx, x - 3, y - 44, 7, 7, OB[0]); R(ctx, x - 2, y - 43, 5, 5, OB[2]); for (var pg = 0; pg < 3; pg++) R(ctx, x - 5, y - 43 + pg * 2, 2, 1, '#e8e0cc');
      for (var st = 0; st < 3; st++) R(ctx, x - 1 + st - 1, y - 36, 1, 14, 'rgba(255,255,255,.45)');
      var fire = (p.fire = Math.max(0, (p.fire || 0) - 0.016)); if (p.flies || fire > 0) for (var f = 0; f < 10; f++) { var a = t * 1.2 + f * 0.9; R(ctx, Math.round(x + Math.cos(a) * (14 + f * 3)), Math.round(y - 24 + Math.sin(a * 1.3) * 12 - f), 2, 2, Math.sin(t * 6 + f) > 0 ? '#fff275' : '#a8e63a'); }
      if (pl) for (var n = 0; n < 3; n++) { var qq = (t * 1.2 + n / 3) % 1; R(ctx, x + 12 + n * 4, Math.round(y - 30 - qq * 14), 2, 3, n & 1 ? '#ffd166' : '#fff'); R(ctx, x + 13 + n * 4, Math.round(y - 33 - qq * 14), 2, 1, '#ffd166'); }
    } else if (k === 'shrine') {
      R(ctx, x - 17, y - 4, 35, 5, OB[0]); R(ctx, x - 16, y - 3, 33, 3, '#6a6a76'); R(ctx, x - 16, y - 3, 33, 1, '#8a8a98');
      R(ctx, x - 12, y - 8, 25, 5, OB[0]); R(ctx, x - 11, y - 7, 23, 3, '#7a7a88');
      /* a stone chest-altar with a carved skull and gold trim */
      R(ctx, x - 9, y - 22, 19, 15, OB[0]); R(ctx, x - 8, y - 21, 17, 13, '#6a5a48'); R(ctx, x - 8, y - 21, 17, 3, '#8a7a64'); R(ctx, x - 8, y - 11, 17, 3, '#4a3e30'); R(ctx, x - 8, y - 17, 17, 1, '#c9a227'); R(ctx, x - 8, y - 12, 17, 1, '#c9a227');
      R(ctx, x - 3, y - 16, 7, 4, '#e8e0cc'); R(ctx, x - 2, y - 15, 2, 2, OB[0]); R(ctx, x + 1, y - 15, 2, 2, OB[0]); R(ctx, x - 2, y - 12, 5, 1, OB[0]);
      [-14, -11, 12, 15].forEach(function (cx, i) { var h = 5 + (i & 1) * 2; R(ctx, x + cx - 1, y - 4 - h, 4, h + 1, OB[0]); R(ctx, x + cx, y - 4 - h, 2, h, '#f4ecd8'); R(ctx, x + cx, y - 9 - h, 2, 3 + (Math.floor(t * 8 + i) & 1), '#ffd166'); R(ctx, x + cx, y - 8 - h, 2, 1, '#fff'); });
      ctx.globalAlpha = 0.15 + 0.05 * Math.sin(t * 6); R(ctx, x - 20, y - 30, 41, 32, '#ffd166'); ctx.globalAlpha = 1;
    } else if (k === 'turtle') {
      var br = Math.round(Math.sin(t * 1.2) * 1);
      R(ctx, x - 20, y - 4, 7, 5, OB[0]); R(ctx, x - 19, y - 3, 5, 3, '#4a7a4a'); R(ctx, x + 10, y - 4, 7, 5, OB[0]); R(ctx, x + 11, y - 3, 5, 3, '#4a7a4a');
      /* domed shell: a shaded hemisphere with hex plates, moss and a tiny palm growing on top */
      for (var yy = 0; yy < 22; yy++) { var hw = Math.round(28 * Math.sqrt(1 - Math.pow((21 - yy) / 22, 2))); if (hw < 1) continue; R(ctx, x - hw - 1, y - 4 - 21 + yy + br, hw * 2 + 2, 1, OB[0]); R(ctx, x - hw, y - 4 - 21 + yy + br, hw * 2, 1, yy < 4 ? '#7ab86a' : yy < 10 ? '#4a8a4a' : yy < 16 ? '#3a6b3a' : '#2a5a2a'); }
      for (var pr = 0; pr < 3; pr++) for (var pc = 0; pc < 5; pc++) { var hx = x - 20 + pc * 10 + (pr & 1) * 5, hy = y - 22 + pr * 6 + br; if (hy < y - 5 && Math.abs(hx - x) < 24) { R(ctx, hx, hy, 7, 1, '#1f4a1f'); R(ctx, hx - 1, hy + 1, 1, 4, '#1f4a1f'); R(ctx, hx + 7, hy + 1, 1, 4, '#1f4a1f'); R(ctx, hx, hy + 5, 7, 1, '#1f4a1f'); } }
      R(ctx, x - 8, y - 28 + br, 2, 6, OB[1]); R(ctx, x - 8, y - 29 + br, 6, 1, '#4a9a4a'); R(ctx, x - 10, y - 28 + br, 3, 1, '#4a9a4a'); R(ctx, x - 3, y - 29 + br, 5, 1, '#2f8f4e');
      R(ctx, x + 24, y - 18, 14, 15, OB[0]); R(ctx, x + 25, y - 17, 12, 13, '#7aaa6a'); R(ctx, x + 25, y - 17, 12, 3, '#9aca8a'); R(ctx, x + 31, y - 12, 1, 3, OB[0]); R(ctx, x + 33, y - 14, 3, 2, OB[0]); R(ctx, x + 34, y - 14, 1, 1, '#fff'); R(ctx, x + 26, y - 8, 9, 1, OB[0]);
      if (Math.floor(t * 0.6) % 3 === 0) { R(ctx, x + 40, y - 24, 3, 1, '#caf0f8'); R(ctx, x + 43, y - 28, 3, 1, '#caf0f8'); }
    } else {
      R(ctx, x - 3, y - 36, 7, 36, OB[0]); R(ctx, x - 2, y - 36, 5, 36, OB[2]); R(ctx, x - 2, y - 36, 2, 36, OB[3]); R(ctx, x + 1, y - 36, 2, 36, OB[1]); R(ctx, x - 6, y - 4, 13, 4, OB[0]); R(ctx, x - 5, y - 3, 11, 2, OB[2]);
      ball(ctx, x, y - 46, 14, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x - 10, y - 40, 7, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x + 10, y - 40, 7, [GR[0], GR[1], GR[2], GR[3]]);
      for (var b = 0; b < 8; b++) { var bx = x - 14 + b * 4, sw = Math.round(Math.sin(t * 1.5 + b) * 1), bl = 6 + (b * 3) % 5; R(ctx, bx + sw, y - 38, 1, bl, '#c8a060'); R(ctx, bx - 1 + sw, y - 38 + bl, 3, 7, OB[0]); R(ctx, bx + sw, y - 37 + bl, 1, 5, ['#7dd6d0', '#e87a3a', '#8a6adf', '#7ad86a'][b & 3]); R(ctx, bx + sw, y - 37 + bl, 1, 1, '#fff'); R(ctx, bx + sw, y - 38 + bl, 1, 1, '#c8a060'); }
    }
  }
  function secretAt(g, r) {
    var pl = place(); if (!pl) return null;
    var best = null, bd = 1e9; pl.forEach(function (p) { var d = Math.hypot(p.x - g.player.x, p.y - g.player.y); if (d < (r || 30) && d < bd) { bd = d; best = p; } }); return best;
  }
  function secretAction(p, g) {
    var d = p.d, got = found(d.id);
    if (d.type === 'journal') return { label: '[A] READ CASTAWAY JOURNAL', run: function () { discover(d); LORE.t = d; Extras.open('lore'); } };
    if (d.type === 'cairn') return got ? null : { label: '[A] DIG UNDER THE CAIRN', run: function () { p.hit = (p.hit | 0) + 1; sfx('dig'); g.shake = 2; if (p.hit >= 3) { var gold = ri(70, 160); Crew.addPersonal(gold); toast('+' + gold + 'G BURIED UNDER THE CAIRN', 'gold'); discover(d); } } };
    if (d.type === 'mural') return { label: got ? '[B] LANTERN: LIGHT THE MURAL' : '[B] RAISE LANTERN TO THE WALL', run: function () { toast('RAISE YOUR LANTERN [B] BESIDE THE WALL', 'teal'); } };
    var k = d.key, lab = { mcfly: '[A] PAY YER RESPECTS', onion: '[A] PAY YER RESPECTS', officer: '[A] SALUTE', cheez: '[A] PAY YER RESPECTS', sandcastle: '[A] ADMIRE THE CASTLE', duck: '[A] PAT THE DUCK', chess: '[A] WATCH THE GAME', crab: '[A] GREET THE CRAB', banjo: '[A] PLAY THE BANJO', shrine: '[A] RAISE A TOAST', turtle: '[A] PAT THE SHELL', bottletree: '[A] LISTEN TO A BOTTLE' }[k];
    return { label: lab, run: function () {
      if (k === 'banjo') { p.fire = 6; p.flies = 1; ['D4', 'F4', 'A4', 'F4', 'D4', 'A3'].forEach(function (n, i) { setTimeout(function () { Chiptune.note(n, 'banjo', 0.2); }, i * 170); }); }
      if (k === 'shrine' && !got) Extras.guildXp('souls', 150);
      if (k === 'crab' || k === 'duck' || k === 'sandcastle') sfx('pickup');
      if (k === 'mcfly' || k === 'onion' || k === 'officer' || k === 'cheez') { if (!got) Extras.guildXp('souls', 120); sfx('chest'); }
      if (discover(d) || true) { LORE.t = d; Extras.open('lore'); }
    } };
  }
  function lanternHook(px, py) {
    var claimed = false, pl = place(); if (!pl) return false;
    pl.forEach(function (p) {
      if (p.d.type !== 'mural' || Math.hypot(p.x - px, p.y - py) > 70) return;
      claimed = true; p.litT = 4;
      if (!found(p.d.id)) { var gold = ri(120, 220); Crew.addPersonal(gold); Extras.addItem({ kind: 'trinket', name: 'GLYPH-STONE TRINKET', id: 'glyph', val: 140, cook: 0 }); toast('HIDDEN STASH: +' + gold + 'G AND A GLYPH-STONE', 'gold'); discover(p.d); }
    });
    return claimed;
  }
  Extras.lanternHooks.push(lanternHook);

  /* lore reader */
  var LORE = { overWorld: false, t: null };
  LORE.open = function () { };
  LORE.A = function () { Extras.close(); }; LORE.back = function () { Extras.close(); };
  LORE.draw = function (ctx, g, hot) {
    var d = LORE.t; if (!d) return;
    ctx.fillStyle = 'rgba(6,10,16,.84)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 50, 40, 380, 230, 'parch');
    T(ctx, d.type === 'journal' ? 'CASTAWAY JOURNAL' : d.type === 'egg' ? 'A CURIOUS SIGHT' : 'FIELD NOTE', 240, 50, 'brown', 'center', null);
    T(ctx, d.title, 240, 64, 'ink', 'center', null); R(ctx, 80, 76, 320, 1, '#a9743f');
    wrapLines(d.text || '', 46).forEach(function (l, i) { T(ctx, l, 240, 88 + i * 12, 'ink', 'center', null); });
    T(ctx, 'FIELD JOURNAL ' + count() + '/' + DEFS.length + '', 240, 232, 'brown', 'center', null);
    btn(hot, ctx, 190, 244, 100, 16, 'CLOSE', function () { Extras.close(); });
  };
  Extras.register('lore', LORE);

  /* ------------------------------------------------------------ journal tab */
  var JSORT = ['journal', 'mural', 'egg', 'cairn'], JNAME = { journal: 'JOURNAL', mural: 'MURAL', egg: 'EASTER EGG', cairn: 'CAIRN' };
  function drawJournal(ctx, g, hot, M) {
    var s = S(), pl = place(); var n = count();
    T(ctx, 'FIELD JOURNAL  ' + n + '/' + DEFS.length + ' DISCOVERIES', 20, 40, 'teal');
    T(ctx, 'PATHFINDER ' + (s.path ? s.path + ' TRAILS' : 'NONE YET') + '   LETTERS ' + s.letters, 460, 40, 'gold', 'right');
    R(ctx, 20, 50, 440, 5, '#0c141c'); R(ctx, 21, 51, Math.round(438 * n / DEFS.length), 3, '#52b788');
    var list = []; JSORT.forEach(function (t) { DEFS.forEach(function (d) { if (d.type === t) list.push(d); }); });
    var per = 7, start = M.scroll || 0, y = 60;
    for (var i = start; i < Math.min(list.length, start + per); i++) {
      var d = list[i], got = found(d.id), p = pl && pl.filter(function (q) { return q.d.id === d.id; })[0];
      Art.panel(ctx, 20, y, 440, 26, got ? 'parch' : 'dark');
      T(ctx, JNAME[d.type], 28, y + 4, got ? 'brown' : 'grey', 'left', null);
      T(ctx, got ? d.title : '? ? ?  UNDISCOVERED', 28, y + 14, got ? 'ink' : 'grey', 'left', null);
      T(ctx, p ? (got ? p.isl.name : (World.REGION_NAME && World.REGION_NAME[p.isl.region] || '').toUpperCase()) : '', 452, y + 9, got ? 'brown' : 'grey', 'right', null);
      if (got && (d.type === 'journal' || d.type === 'egg')) hot.push({ x: 20, y: y, w: 440, h: 26, fn: (function (dd) { return function () { LORE.t = dd; Extras.open('lore'); }; })(d) });
      y += 29;
    }
    btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { M.scroll = Math.max(0, (M.scroll || 0) - per); }, { enabled: start > 0 });
    btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { M.scroll = Math.min(list.length - 1, (M.scroll || 0) + per); }, { enabled: start + per < list.length });
    T(ctx, 'TAP FOUND JOURNALS TO RE-READ', 204, 276, 'grey', 'left');
  }
  Extras.register('explore', { drawJournal: drawJournal });

  /* ------------------------------------------------------------ world module */
  Extras.world({
    update: function (dt, g) { if (g.state === 'play' && g.mode === 'foot') updateBeasts(dt, g); var pl = PLACED; if (pl) pl.forEach(function (p) { p.litT = Math.max(0, p.litT - dt); }); },
    actors: function (list, x0, y0, x1, y1) {
      var g = G(), pl = place(); if (!pl) return;
      function vis(x, y) { return x > x0 - 70 && x < x1 + 70 && y > y0 - 60 && y < y1 + 90; }
      pl.forEach(function (p) { if (vis(p.x, p.y)) list.push({ type: 'field', x: p.x, y: p.y, a: { draw: function (ctx, t) { drawSecret(ctx, p, t, g); } } }); });
      World.islands.forEach(function (is) {
        if (is.decor || !is.parts || !is.parts[0]) return;
        var c = is.parts[0], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        if (Math.hypot(c.x - cx, c.y - cy) > 560) return;
        var P = pop(is);
        P.fl.forEach(function (f) { if (vis(f.x, f.y) && (!FLORA[f.k].night || night())) list.push({ type: 'field', x: f.x, y: f.y, a: { draw: function (ctx, t) { plant(ctx, f.k, f.x, f.y, t, ripe(f)); } } }); });
        P.bs.forEach(function (b) { if (!b.dead && vis(b.x, b.y)) list.push({ type: 'field', x: b.x, y: b.y, a: { draw: function (ctx, t) { beast(ctx, b, t); } } }); });
      });
    },
    action: function () {
      var g = G(); if (g.mode !== 'foot' || g.carry) return null;
      var isle = onIsle(g), best = null, bd = 1e9;
      var sp = secretAt(g, 30); if (sp) { var a = secretAction(sp, g); if (a) return a; }
      if (!isle) return null;
      var P = pop(isle);
      P.bs.forEach(function (b) { if (b.dead) return; var d = Math.hypot(b.x - g.player.x, b.y - g.player.y); if (d < 32 && d < bd) { bd = d; best = { label: '[A] ' + (b.k === 'viper' && b.charmed ? 'TAKE THE CHARMED ' : 'SWING AT THE ') + BEAST[b.k].name, run: function () { swing(b); } }; } });
      if (best) return best;
      P.fl.forEach(function (f) { var d = Math.hypot(f.x - g.player.x, f.y - g.player.y); if (d < 26 && d < bd && ripe(f)) { bd = d; best = { label: '[A] PICK ' + FLORA[f.k].name, run: function () { pick(f); } }; } });
      return best;
    }
  });
  window.Explore = { drawSecret: drawSecret, DEFS: DEFS, count: count, place: place, FLORA: FLORA, BEAST: BEAST, pop: pop, discover: discover, plant: plant, beast: beast, dbg: function () { return { PLACED: PLACED, POP: POP }; } };
})();
