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
  function onIsle(g) {
    if (!g || g.mode !== 'diorama' || !window.IslandDiorama || !IslandDiorama.active()) return null;
    var id = IslandDiorama.islandId && IslandDiorama.islandId();
    return id && window.World && World.islandById ? World.islandById(id) : null;
  }
  function dioramaCtx() {
    if (!window.IslandDiorama || !IslandDiorama.active()) return null;
    var id = IslandDiorama.islandId && IslandDiorama.islandId();
    var st = IslandDiorama.state ? IslandDiorama.state() : null;
    return id && st && st.data ? { islandId: id, slug: st.slug, data: st.data } : null;
  }
  function landOk(islandId, x, y) {
    var R = window.RASTER_ISLANDS && RASTER_ISLANDS[islandId];
    if (!R || !R.mask || typeof atob !== 'function') return true;
    if (R._landBin === undefined) { try { R._landBin = atob(R.mask); } catch (e) { R._landBin = ''; } }
    if (!R._landBin) return true;
    var cw = Math.floor(x / 16), ch = Math.floor(y / 16);
    if (cw < 0 || ch < 0 || cw >= R.mw || ch >= R.mh) return false;
    var idx = ch * R.mw + cw, ci = idx >> 2, sh = (idx & 3) * 2;
    if (ci >= R._landBin.length) return true;
    return ((R._landBin.charCodeAt(ci) >> sh) & 3) === 2;
  }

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
  var MURAL_TEXT = [
    'A SERPENT COILS THROUGH PAINTED WAVES. ITS EYE WAS PAINTED LAST, AFTER THE CREW SWORE IT HAD MOVED.',
    'A LONG WAKE CUTS ACROSS A STAR-FIELD. SOMEONE COUNTED THE STARS AND LEFT A TRAIL OF PALE BLUE DOTS.',
    'SEVEN KEGS RISE AS A CROWN OF STARS OVER THE HORIZON. THE OLD BREWERS CALLED THIS THEIR TRUE NORTH.',
    'ANCHORS HANG IN THE DARK LIKE LANTERNS. EACH ONE CARRIES A SMALL FLAME AT ITS RING.',
    'A GHOST WHALE SWIMS THROUGH THE CAVE ROOF, RIBBED IN BONE-WHITE PAINT. THE PAINTER LEFT A HARPOON UNTHROWN.',
    'A BRASS GULL SPREADS ITS WINGS ACROSS THE GOLDEN STARS. ITS BEAK POINTS TO THE NEAREST FRESH WATER.'
  ];
  var MURAL2 = [
    { title: 'THE CROWN CONSTELLATION', art: 'crown', trinket: 'STAR-GLASS TRINKET', text: 'SEVEN STARS RING A CROWN OVER THE NORTHERN ICE. THE OLD PAINTERS KNEW WHO WOULD WEAR IT.' },
    { title: "THE KRAKEN'S TIDE", art: 'kraken', trinket: 'KRAKEN-BEAD TRINKET', text: 'COILS RISE FROM A GLOWING WAVE. THE EYE IN THE MURAL IS PAINTED WITH GROUND SHELL AND STILL SEEMS TO FOLLOW YOU.' },
    { title: 'THE LANTERN BEARER', art: 'lantern', trinket: 'LANTERN-SHARD TRINKET', text: 'A FIGURE HOLDS A LANTERN ABOVE A HUNGRY SEA. THE PAINT IS WARM TO THE TOUCH.' },
    { title: 'THE LEVIATHAN COIL', art: 'leviathan', trinket: 'LEVIATHAN-SCALE TRINKET', text: 'A LONG JAW CLOSES AROUND A HULL. THE CREW WHO PAINTED IT SWORE THE MONSTER BLINKED.' },
    { title: 'THE COMPASS ROSE STARS', art: 'compass', trinket: "CARTOGRAPHER'S BEAD", text: 'TRUE NORTH BURNS RED. THE OTHER THREE POINTS WERE LEFT TO THE MERCY OF THE TIDE.' },
    { title: 'THE DROWNED MOON', art: 'moon', trinket: 'MOON-TIDE TRINKET', text: 'A CRESCENT SUNK BENEATH THE HORIZON, RINGED BY SILVER FISH. THE TIDE PULLS TO IT STILL.' },
    { title: 'THE SERPENT OF SALT', art: 'serpent', trinket: 'SALT-SERPENT FANG', text: 'A WHITE SERPENT WEAVES THROUGH CRYSTAL WAVES. SALT GROWS ON ITS BACK LIKE ARMOR.' },
    { title: 'THE TWIN TIDES', art: 'twins', trinket: 'TWIN-TIDE TRINKET', text: 'TWO WAVES FACE EACH OTHER, ONE GOLD AND ONE TEAL. SAILORS SAY THEY ARGUE OVER THE WEATHER.' }
  ];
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
    { key: 'duck', title: 'THE RUBBER DUCK OF DESTINY', text: 'A YELLOW DUCK SITS ON A ROCK, WATCHING THE HORIZON WITH GREAT PURPOSE. YE FEEL JUDGED. YE FEEL BLESSED.' },
    { key: 'tankard', title: 'THE SUNKEN GOLDEN TANKARD', text: 'A GOLDEN TANKARD RESTS ON A CORAL ALTAR UNDER THE TIDE. BUBBLES RISE THROUGH THE LID. NOBODY HAS EVER DRAINED IT.' },
    { key: 'kegtower', title: "THE COOPER'S LAST TOWER", text: 'A SKELETON COOPER HOLDS FIVE KEGS IN A LEANING TOWER, GRINNING. THE TOP KEG HAS NEVER FALLEN. HE TAKES GREAT PRIDE IN THIS.' },
    { key: 'cannon', title: 'THE POLITE LITTLE CANNON', text: 'A MINIATURE BRASS CANNON SITS ON A BED OF SHELLS WITH A DAISY PLUGGED IN ITS MUZZLE. IT HAS NEVER FIRED AND WOULD PREFER NOT TO START.' },
    { key: 'compassrose', title: 'THE CARVED COMPASS ROSE', text: 'A STONE COMPASS ROSE THE WIDTH OF A SHIP\'S WHEEL IS CARVED INTO THE CLIFF. THE NEEDLE POINTS AT WHATEVER YOU NEED MOST.' },
    { key: 'mcflytribute', title: 'THE MCFLY XXVI TRIBUTE', text: 'A GILDED PLINTH HOLDS A TINY HOVERBOARD, A CRACKED PAIR OF SUNGLASSES AND A BANNER MARKED XXVI. A PLAQUE READS: STILL RIDING, STILL LATE.' },
    { key: 'parrots', title: 'THE THREE-PIECE PARROT BAND', text: 'THREE PARROTS PERCH ON A DRIFTWOOD MAST, ONE RED, ONE GREEN, ONE BLUE. THEY ARGUE ABOUT THE TUNE BUT NEVER THE TEMPO.' },
    { key: 'message', title: 'THE BOTTLE LIBRARY', text: 'A CRATE OF TINY MESSAGE BOTTLES, EACH LABELLED FOR "WHOEVER STILL BELIEVES". ONE IS WARM TO THE TOUCH. ONE SMELLS OF GROG.' }
  ];
  /* 10 new castaway and founder journals: short 3-line parchment logs */
  var JOURNALS2 = [
    { title: "VANE'S QUARTERMASTER LOG", lines: [
      'DAY 9. THE CAPTAIN CALLS IT A COMPASS. I CALL IT A WAY TO ROB A DEAD KING.',
      'THE MUTINEERS BURIED THE ASTROLABE AT SHIPWRECK BAY AND SWORE ON A SALT-STAINED KEG.',
      'IF THE BRASS SINGS AGAIN, LORD BRINEWAKE WILL WAKE BELOW ANCIENT GOLD. SAIL WARNED.' ] },
    { title: 'THE FIRST TALLY AT K-11', lines: [
      'WE HAD NO ROOF, NO GROG AND ONE BORROWED KEG. WE HAD A NAME: THE GLORIOUS SEA DOG.',
      'THE FOUNDERS CARVED IT OVER THE DOOR AND SWORE GLORY OUTLASTS GOLD.',
      'EVERY TANKARD RAISED IN THAT TAVERN SINCE IS A VOTE FOR THE OATH.' ] },
    { title: 'LOG OF THE ASHEN HELMSMAN', lines: [
      'THE ROAR BURNED OUR SAILS TO LACE AND OUR CHARTS TO ASH.',
      'WE SAILED BY THE GLOW OF THE VENTS UNTIL THE VENTS BECAME OUR LANTERNS.',
      'DO NOT DIG A VOLCANIC VENT UNLESS YOU ARE READY TO MEET WHAT SLEEPS IN THE HEAT.' ] },
    { title: 'THE FROSTBOUND CREW', lines: [
      'RIMEHOLD TOOK US IN WHEN THE PACK ICE CLOSED AROUND OUR KEEL.',
      'THE WARDEN SAYS THE CROWN UNDER GLACIER\'S MAW BELONGS TO NO LIVING CAPTAIN.',
      'WE LEFT A LANTERN AT THE WALL. THE ICE REMEMBERED IT.' ] },
    { title: "THE TOTEM CARVER'S NOTE", lines: [
      'I CARVE A FACE FOR EVERY WATCH THAT NEVER CAME BACK FROM THE WILDS.',
      'STAND BEFORE THE RIDGE, RAISE YOUR LANTERN, AND THE WOOD WILL ANSWER.',
      'A FACE WITH GLOWING EYES IS A WARNING, NOT A WELCOME.' ] },
    { title: "THE LANTERN WIDOW'S PRAYER", lines: [
      'WHEN THE MURAL DARKENS, DO NOT STRIKE A FLINT. BRING A LANTERN AND PATIENCE.',
      'THE OLD PAINTERS HID STARS IN THE STONE AND MONSTERS IN THE SHADOWS.',
      'LIGHT THEM BOTH AND THE CAVE GIVES UP A TRINKET.' ] },
    { title: 'LOG OF THE SUNKEN SOVEREIGN', lines: [
      'SHE WAS A GOLDEN GALLEON ONCE, CARRYING A COMPASS THAT POINTED TO WHAT A SAILOR FEARED.',
      'THE CREW MUTINIED. THE SEA TOOK HER. THE COMPASS STILL TURNS.',
      'THREE LEGS: THE ANCIENT ISLES, THE WILDS, AND THE SEA-CAVERN UNDER ANCIENT GOLD.' ] },
    { title: "THE CARTOGRAPHER'S LAST BEARING", lines: [
      'EVERY TRAIL IS A QUESTION ASKED OF THE SEA. THE SEA NEVER ANSWERS TWICE THE SAME WAY.',
      'I DREW EIGHT SCROLLS BEFORE THE INK RAN COLD: ARCHES, RIBS, TOTEMS, VENTS AND FROZEN WRECKS.',
      'FINISH ONE AND THE HOARDERS WILL STAMP YOUR NAME IN THE LEDGER.' ] },
    { title: "THE FOUNDERS' OATH AT K-11", lines: [
      'LET NO KEG RUN DRY WHILE A FRIEND STILL THIRSTS.',
      'LET NO CREW SAIL ALONE INTO THE DARK.',
      'LET THE DOOR OF THE GLORIOUS SEA DOG STAND OPEN TO EVERY HONEST ROOKIE.' ] },
    { title: 'THE CASTAWAY OF DRIFTICE', lines: [
      'MY SHIP IS FROZEN IN THE FLOE. I COUNT THE STARS TO STAY AWAKE.',
      'THERE IS A CROWN IN THE DEEP ICE. I HEARD IT SING WHEN THE AURORA BURNED.',
      'IF YOU FIND MY LANTERN, RAISE IT HIGH. SOMEONE ELSE WILL NEED THE WAY HOME.' ] }
  ];
  var DEFS = [];
  STORIES.forEach(function (st, s) { st.pages.forEach(function (p, i) { DEFS.push({ id: 'j' + s + i, type: 'journal', title: st.title + ' ' + (i + 1) + '/4', text: p }); }); });
  JOURNALS2.forEach(function (st, i) { DEFS.push({ id: 'jn' + i, type: 'journal', title: st.title + ' 1/3', text: st.lines.join(' '), lines: st.lines }); });
  MURALS.forEach(function (m, i) { DEFS.push({ id: 'm' + i, type: 'mural', title: 'MURAL: ' + m, serp: i % 2 === 0, art: i % 2 === 0 ? 'serpent' : 'stars', text: MURAL_TEXT[i] || '' }); });
  MURAL2.forEach(function (m, i) { DEFS.push({ id: 'm' + (6 + i), type: 'mural', title: 'MURAL: ' + m.title, serp: m.art === 'serpent', art: m.art, text: m.text, trinket: m.trinket }); });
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
    toast('FIELD JOURNAL ' + count() + '/' + DEFS.length + ': ' + d.title.slice(0, 26), 'gold'); sfx('chest'); Extras.save();
    if (window.Cmd && Cmd.check) Cmd.check();
    return true;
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
    if (!b || b.dead) return false;
    var B = BEAST[b.k]; sfx('sword');
    if (b.k === 'viper' && !b.charmed && Math.random() < 0.35) { bite(b); return true; }
    b.hp--; b.hit = 0.25; b.stun = 0.5; b.dir = b.dir === 1 ? -1 : 1;
    if (b.hp <= 0) slay(b);
    return true;
  }
  /* meat, XP and journal credit for a downed beast; false when the food bag has no room */
  function slay(b) {
    var B = BEAST[b.k];
    b.dead = true; S().field.taken[b.key] = now(); Extras.stat('hunt', 1); Extras.guildXp(B.xp, 45);
    var got = addFood('meat', B.item, b.k, B.val + ri(0, 15), B.prov);
    toast(got ? '+1 ' + B.item + ' (RAW)' : 'NO ROOM FOR ' + B.item, got ? 'gold' : 'red'); S().field.firsts[b.k] = 1; Extras.save();
    return got;
  }
  function bite(b) {
    var g = G(); if (g) g.shake = 3; sfx('error');
    var have = window.Crew && Crew.personal ? Crew.personal() : 0, l = Math.min(have, 20);
    if (l && window.Crew && Crew.addPersonal) Crew.addPersonal(-l);
    toast(b.k === 'viper' ? 'SNAKEBITE! -' + l + 'G. CHARM IT WITH AN INSTRUMENT [PLAY]' : 'GORED! -' + l + 'G', 'red'); b.stun = 1;
  }
  function aliveBeast(b) {
    if (!b) return false;
    if (b.dead && takenFresh(b.key, RESPAWN)) { b.dead = false; b.hp = BEAST[b.k].hp; b.hit = 0; b.stun = 0; b.charmed = 0; }
    if (!b.dead && !takenFresh(b.key, RESPAWN)) b.dead = true;
    return !b.dead;
  }
  function forageAt(islandId) {
    var isle = World.islandById ? World.islandById(islandId) : null; if (!isle) return false;
    var P = pop(isle), f = null;
    for (var i = 0; i < P.fl.length; i++) if (ripe(P.fl[i])) { f = P.fl[i]; break; }
    if (!f) { toast('NOTHING RIPE HERE YET', 'grey'); sfx('error'); return false; }
    pick(f); return true;
  }
  function huntAt(islandId) {
    var isle = World.islandById ? World.islandById(islandId) : null; if (!isle) return false;
    var P = pop(isle), b = null;
    for (var i = 0; i < P.bs.length; i++) if (aliveBeast(P.bs[i])) { b = P.bs[i]; break; }
    /* outposts, hideouts and hunted-out isles still offer a stray from the region */
    if (!b) {
      var list = BEAST_BY[isle.region] || BEAST_BY.sea, k = list[ri(0, list.length - 1)];
      b = { key: isle.id + ':stray', k: k, hp: BEAST[k].hp, dead: false };
    }
    if (!window.IslandDiorama || !IslandDiorama.hunt) { toast('NO PLACE TO HUNT HERE', 'grey'); sfx('error'); return false; }
    var B = BEAST[b.k], ok = IslandDiorama.hunt({
      region: isle.region, reward: B.val,
      hunt: { key: islandId, kind: b.k, name: B.name, hp: B.hp, prize: '+1 ' + B.item },
      onWin: function () { slay(b); return B.val; },
      onLose: function () { toast('THE ' + B.name + ' GOT AWAY', 'grey'); }
    });
    if (!ok) { toast('CANNOT HUNT RIGHT NOW', 'grey'); sfx('error'); }
    return ok;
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
        muralPattern(ctx, x, y, t, d.art || (d.serp ? 'serpent' : 'stars'), gl);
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
  /* lantern-lit mural patterns: constellations and sea-monsters, all flat pixels + dark outline */
  function muralPattern(ctx, x, y, t, art, gl) {
    function star(sx, sy, big) {
      var sz = big ? 3 : 2;
      R(ctx, sx - 1, sy - 1, sz + 2, sz + 2, '#14141a');
      R(ctx, sx, sy, sz, sz, '#fff275');
      R(ctx, sx, sy, 1, 1, '#ffffff');
      if (big) { R(ctx, sx - 2, sy, 1, 1, gl); R(ctx, sx + 3, sy + 1, 1, 1, gl); R(ctx, sx + 1, sy + 3, 1, 1, gl); }
    }
    function line(x0, y0, x1, y1) { var n = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (var i = 0; i <= n; i++) R(ctx, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1, gl); }
    if (art === 'serpent' || art === 'tide') {
      for (var s = 0; s < 18; s++) { var sx = x - 11 + s, sy = y - 22 + Math.round(Math.sin(s * 0.6 + t * 2) * 8); R(ctx, sx, sy - 1, 2, 4, '#14141a'); R(ctx, sx, sy, 2, 2, s % 3 ? gl : '#caffff'); }
      R(ctx, x + 8, y - 28, 6, 6, '#14141a'); R(ctx, x + 9, y - 27, 4, 4, '#fff275'); R(ctx, x + 10, y - 26, 2, 2, '#fff');
    } else if (art === 'kraken') {
      R(ctx, x - 4, y - 34, 12, 10, '#14141a'); R(ctx, x - 3, y - 33, 10, 8, gl); R(ctx, x - 2, y - 30, 3, 3, '#fff275'); R(ctx, x + 3, y - 30, 3, 3, '#fff275'); R(ctx, x - 1, y - 32, 1, 1, '#fff'); R(ctx, x + 4, y - 32, 1, 1, '#fff');
      R(ctx, x - 2, y - 26, 3, 4, '#14141a'); R(ctx, x + 3, y - 26, 3, 4, '#14141a');
      [[-8, 0, -1], [-2, 2, -1], [5, 2, 1], [10, 0, 1]].forEach(function (a) { for (var k = 0; k < 6; k++) { var ax = x + a[0] + a[2] * Math.round(Math.sin(k * 0.9) * 2), ay = y - 24 + k * 3; R(ctx, ax, ay, 3, 3, '#14141a'); R(ctx, ax + 1, ay + 1, 1, 1, k & 1 ? gl : '#caffff'); } });
    } else if (art === 'leviathan') {
      R(ctx, x - 12, y - 34, 24, 12, '#14141a'); R(ctx, x - 10, y - 32, 20, 8, '#1f5a6a'); R(ctx, x - 7, y - 30, 12, 2, gl); R(ctx, x + 3, y - 28, 4, 4, '#fff275'); R(ctx, x + 4, y - 27, 1, 1, '#fff');
      for (var tt = 0; tt < 6; tt++) { R(ctx, x - 9 + tt * 3, y - 22, 2, 3, '#14141a'); R(ctx, x - 9 + tt * 3, y - 22, 1, 2, '#e8f8ff'); }
      for (var c = 0; c < 18; c++) { var lx = x - 12 + Math.round(c * 1.4), ly = y - 18 + Math.round(Math.sin(c * 0.55 + t * 1.5) * 5); R(ctx, lx - 1, ly - 1, 4, 4, '#14141a'); R(ctx, lx, ly, 2, 2, c & 1 ? gl : '#caffff'); }
    } else if (art === 'crown') {
      [[-9, -30], [-5, -37], [0, -39], [5, -37], [9, -30], [6, -22], [-6, -22]].forEach(function (p) { star(x + p[0], y + p[1], true); });
      line(x - 9, y - 30, x - 5, y - 37); line(x - 5, y - 37, x, y - 39); line(x, y - 39, x + 5, y - 37); line(x + 5, y - 37, x + 9, y - 30); line(x + 9, y - 30, x + 6, y - 22); line(x + 6, y - 22, x - 6, y - 22); line(x - 6, y - 22, x - 9, y - 30);
    } else if (art === 'lantern') {
      R(ctx, x - 6, y - 28, 13, 14, '#14141a'); R(ctx, x - 4, y - 26, 9, 10, gl); R(ctx, x - 2, y - 24, 5, 6, '#fff275'); R(ctx, x - 1, y - 23, 3, 4, '#ffffff');
      R(ctx, x - 3, y - 32, 7, 3, '#14141a'); R(ctx, x - 2, y - 31, 5, 1, gl); R(ctx, x - 8, y - 20, 3, 2, '#14141a'); R(ctx, x + 6, y - 20, 3, 2, '#14141a');
      line(x - 10, y - 18, x - 15, y - 10); line(x + 10, y - 18, x + 15, y - 10);
      star(x - 10, y - 36, false); star(x + 9, y - 35, false);
    } else if (art === 'compass') {
      line(x - 10, y - 24, x + 10, y - 24); line(x, y - 36, x, y - 12);
      [[0, -34], [0, -14], [-10, -24], [10, -24]].forEach(function (p) { R(ctx, x + p[0] - 1, y + p[1] - 1, 3, 3, p[0] === 0 && p[1] < 0 ? '#e05252' : '#fff275'); });
      R(ctx, x - 5, y - 29, 11, 11, '#14141a'); R(ctx, x - 4, y - 28, 9, 9, '#2a3a4a'); R(ctx, x - 1, y - 27, 2, 8, '#fff275'); R(ctx, x - 3, y - 25, 6, 2, gl); R(ctx, x - 1, y - 24, 2, 2, '#ffffff');
    } else if (art === 'moon') {
      for (var ky = 0; ky < 14; ky++) for (var kx = 0; kx < 14; kx++) { var dd = Math.sqrt((kx - 7) * (kx - 7) + (ky - 7) * (ky - 7)); if (dd <= 8 && dd >= 4.5) { R(ctx, x - 8 + kx, y - 33 + ky, 1, 1, '#14141a'); if (kx + ky < 18) R(ctx, x - 8 + kx, y - 33 + ky, 1, 1, '#fff275'); else R(ctx, x - 8 + kx, y - 33 + ky, 1, 1, gl); } }
      star(x - 10, y - 36, false); star(x + 9, y - 14, false); star(x + 10, y - 35, false);
      for (var f = 0; f < 4; f++) R(ctx, x - 12 + f * 7, y - 14 + (f & 1), 4, 1, gl);
    } else if (art === 'twins') {
      for (var wv = 0; wv < 2; wv++) {
        var bx = x + (wv ? 6 : -6), col = wv ? gl : '#fff275';
        for (var k2 = 0; k2 < 7; k2++) { var wy = y - 24 + Math.round(Math.sin(k2 * 0.9 + t * 2 + wv * 3) * 3); R(ctx, bx - 5 + k2 * 2, wy, 2, 2, '#14141a'); R(ctx, bx - 5 + k2 * 2, wy, 2, 1, col); }
        star(bx, y - 33, true);
      }
      line(x - 2, y - 22, x + 3, y - 22);
    } else {
      [[-9, -33], [-1, -28], [7, -34], [9, -21], [-7, -16], [3, -12]].forEach(function (c2, n) { R(ctx, x + c2[0] - 1, y + c2[1] - 1, 5, 5, '#14141a'); R(ctx, x + c2[0], y + c2[1], 3, 3, n & 1 ? '#fff275' : '#ffd166'); R(ctx, x + c2[0], y + c2[1], 1, 1, '#fff'); });
      [[-8, -31, 8, 2], [-1, -26, 6, 2], [-6, -14, 10, 2]].forEach(function (c3) { R(ctx, x + c3[0], y + c3[1], c3[2], 1, gl); });
    }
  }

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
    } else if (k === 'tankard') {
      /* coral altar with a golden tankard sunk beneath the surf */
      R(ctx, x - 18, y - 4, 37, 5, OB[0]); R(ctx, x - 17, y - 3, 35, 3, '#6a6a76'); R(ctx, x - 17, y - 3, 35, 1, '#8a8a98');
      R(ctx, x - 12, y - 10, 25, 7, OB[0]); R(ctx, x - 11, y - 9, 23, 5, '#7a5a3a'); R(ctx, x - 11, y - 9, 23, 1, '#b07a46');
      R(ctx, x - 7, y - 26, 15, 16, OB[0]); R(ctx, x - 6, y - 25, 13, 14, '#f9c74f'); R(ctx, x - 6, y - 25, 13, 2, '#fff2b0'); R(ctx, x + 5, y - 23, 4, 10, OB[0]); R(ctx, x + 6, y - 22, 2, 8, '#e0a93a'); R(ctx, x - 6, y - 29, 13, 4, OB[0]); R(ctx, x - 5, y - 28, 11, 2, '#ffe08a');
      R(ctx, x - 3, y - 20, 7, 3, '#c0303a'); R(ctx, x - 2, y - 21, 2, 2, '#ffe08a'); R(ctx, x + 2, y - 19, 2, 2, '#ffe08a');
      [[-17, -8], [15, -7], [-14, -14], [16, -13]].forEach(function (cx2, i2) { R(ctx, x + cx2[0] - 1, y + cx2[1] - 1, 4, 6 + (i2 & 1), OB[0]); R(ctx, x + cx2[0], y + cx2[1], 2, 5, i2 & 1 ? '#e87a6a' : '#d8604a'); R(ctx, x + cx2[0], y + cx2[1], 1, 1, '#ffb0a0'); });
      for (var tb = 0; tb < 5; tb++) { var tq = (t * 0.7 + tb * 0.21) % 1; R(ctx, x - 8 + tb * 4 + Math.round(Math.sin(tq * 6 + tb) * 1), Math.round(y - 28 - tq * 12), 2, 2, tb & 1 ? '#caf0f8' : '#ffffff'); }
      ctx.globalAlpha = 0.14 + 0.05 * Math.sin(t * 4); R(ctx, x - 18, y - 32, 37, 32, '#7dffd1'); ctx.globalAlpha = 1;
    } else if (k === 'kegtower') {
      /* skeleton cooper beside a leaning tower of five strapped kegs */
      var lean = Math.round(Math.sin(t * 1.4) * 1);
      [[-2, 0], [2, -11], [-3, -22], [1, -33], [-1, -44]].forEach(function (ky, i2) {
        var kx = x + 8 + ky[0] + lean * (i2 > 2 ? 1 : 0), kyy = y - 12 + ky[1];
        R(ctx, kx - 7, kyy - 8, 15, 10, OB[0]); R(ctx, kx - 6, kyy - 7, 13, 8, i2 & 1 ? OB[2] : '#8a5a30'); R(ctx, kx - 6, kyy - 7, 13, 2, OB[3]); R(ctx, kx - 6, kyy - 2, 13, 1, OB[1]); R(ctx, kx - 4, kyy - 8, 9, 1, '#14100c'); R(ctx, kx - 4, kyy, 9, 1, '#14100c');
      });
      R(ctx, x - 16, y - 26, 8, 8, OB[0]); R(ctx, x - 15, y - 25, 6, 6, '#e8e0cc'); R(ctx, x - 15, y - 23, 2, 2, OB[0]); R(ctx, x - 12, y - 23, 2, 2, OB[0]); R(ctx, x - 14, y - 19, 4, 1, OB[0]);
      R(ctx, x - 15, y - 17, 7, 12, OB[0]); for (var rb = 0; rb < 3; rb++) R(ctx, x - 13, y - 16 + rb * 3, 4, 1, '#e8e0cc'); R(ctx, x - 14, y - 5, 8, 3, OB[0]);
      R(ctx, x - 8, y - 15, 7, 2, OB[0]); R(ctx, x - 9, y - 14, 2, 4, OB[0]); R(ctx, x - 18, y - 22, 3, 7, OB[0]); R(ctx, x - 18, y - 21, 1, 5, '#e8e0cc');
      R(ctx, x - 19, y - 30, 4, 3, '#b3202e'); R(ctx, x - 15, y - 29, 2, 4, '#7a1020');
      if (Math.floor(t * 2) % 3 === 0) { R(ctx, x - 20, y - 35, 2, 2, '#ffd166'); R(ctx, x - 19, y - 36, 1, 1, '#ffffff'); }
    } else if (k === 'cannon') {
      /* tiny brass cannon on shells with a daisy in the muzzle */
      R(ctx, x - 16, y - 5, 33, 6, OB[0]); R(ctx, x - 15, y - 4, 31, 4, '#b49a62'); R(ctx, x - 15, y - 4, 31, 1, '#d8c48a');
      [[-12, -5], [-6, -6], [2, -5], [10, -6]].forEach(function (sx2, i2) { R(ctx, x + sx2[0] - 1, y + sx2[1] - 7, 7, 7, OB[0]); R(ctx, x + sx2[0], y + sx2[1] - 6, 3, 5, i2 & 1 ? '#e8d8c0' : '#d8604a'); R(ctx, x + sx2[0] + 2, y + sx2[1] - 5, 2, 3, '#f4ecd8'); });
      R(ctx, x - 4, y - 8, 7, 3, OB[0]); R(ctx, x - 3, y - 7, 5, 1, '#8a5a30');
      R(ctx, x - 10, y - 20, 22, 11, OB[0]); R(ctx, x - 9, y - 19, 20, 9, '#c9a227'); R(ctx, x - 9, y - 19, 20, 2, '#ffe08a'); R(ctx, x - 9, y - 12, 20, 2, '#8a6414'); R(ctx, x + 9, y - 20, 4, 11, OB[0]); R(ctx, x + 10, y - 19, 2, 9, '#e8c04a'); R(ctx, x - 14, y - 16, 5, 7, OB[0]); R(ctx, x - 13, y - 15, 3, 5, '#a8761a');
      R(ctx, x - 5, y - 25, 2, 6, '#2f8f4e'); R(ctx, x - 9, y - 25, 3, 3, '#f4ecd8'); R(ctx, x - 3, y - 27, 3, 3, '#f4ecd8'); R(ctx, x - 7, y - 30, 3, 3, '#f4ecd8'); R(ctx, x - 5, y - 26, 2, 2, '#ffd166'); R(ctx, x - 6, y - 28, 1, 1, '#fff2b0');
    } else if (k === 'compassrose') {
      /* cliff-carved stone compass rose with a turning gold needle */
      rock(ctx, x - 24, y - 16, 49, 18); rock(ctx, x - 19, y - 24, 39, 10); rock(ctx, x - 13, y - 30, 27, 8);
      R(ctx, x - 13, y - 22, 27, 17, OB[0]);
      for (var cy2 = 0; cy2 < 15; cy2++) for (var cx3 = 0; cx3 < 25; cx3++) { var d3 = Math.sqrt((cx3 - 12) * (cx3 - 12) + (cy2 - 7) * (cy2 - 7)); if (d3 <= 7.5) R(ctx, x - 12 + cx3, y - 21 + cy2, 1, 1, d3 > 6.4 ? '#14100c' : d3 > 4 ? '#e3d5b8' : '#c9b99a'); }
      [[0, -6, 1], [0, 6, 1], [-7, 0, 1], [7, 0, 1]].forEach(function (p) { R(ctx, x + p[0], y - 14 + p[1], 1, 1, '#5a3a1e'); });
      R(ctx, x, y - 20, 2, 7, '#14100c'); R(ctx, x + 1, y - 19, 1, 5, '#f9c74f'); R(ctx, x, y - 14, 2, 5, '#14100c'); R(ctx, x, y - 13, 1, 3, '#8a8a98'); R(ctx, x, y - 15, 3, 3, '#14100c'); R(ctx, x + 1, y - 14, 1, 1, '#fff2b0');
      R(ctx, x - 15, y - 27, 5, 4, '#4a9a4a'); R(ctx, x + 11, y - 26, 4, 3, '#2f6a3a');
    } else if (k === 'mcflytribute') {
      /* gilded plinth, tiny hoverboard, cracked shades and the XXVI banner */
      R(ctx, x - 16, y - 6, 33, 7, OB[0]); R(ctx, x - 15, y - 5, 31, 5, '#6a6a76'); R(ctx, x - 15, y - 5, 31, 1, '#9aa3ab');
      R(ctx, x - 11, y - 26, 23, 21, OB[0]); R(ctx, x - 10, y - 25, 21, 19, '#c9a227'); R(ctx, x - 10, y - 25, 21, 3, '#ffe08a'); R(ctx, x - 10, y - 9, 21, 3, '#8a6414'); R(ctx, x - 7, y - 18, 15, 7, '#e3d5b8'); R(ctx, x - 6, y - 17, 13, 5, '#f4ecd8'); R(ctx, x - 4, y - 15, 3, 2, '#14100c'); R(ctx, x + 2, y - 15, 3, 2, '#14100c'); R(ctx, x - 1, y - 15, 2, 1, '#14100c');
      R(ctx, x - 12, y - 34, 25, 4, OB[0]); R(ctx, x - 11, y - 33, 23, 2, '#e8559a'); R(ctx, x - 11, y - 33, 23, 1, '#ff9ac8'); R(ctx, x - 14, y - 32, 3, 2, '#9ac8ff'); R(ctx, x + 12, y - 32, 3, 2, '#9ac8ff');
      R(ctx, x + 10, y - 44, 2, 12, OB[0]); R(ctx, x + 12, y - 43, 11, 8, OB[0]); R(ctx, x + 13, y - 42, 9, 6, '#b3202e'); R(ctx, x + 15, y - 41, 1, 4, '#f9c74f'); R(ctx, x + 17, y - 41, 1, 4, '#f9c74f'); R(ctx, x + 19, y - 41, 2, 1, '#f9c74f'); R(ctx, x + 19, y - 38, 2, 1, '#f9c74f');
      if (Math.floor(t * 2) & 1) { R(ctx, x + 14, y - 31, 2, 1, '#9ac8ff'); R(ctx, x + 16, y - 30, 2, 1, '#caf0f8'); }
    } else if (k === 'parrots') {
      /* three arguing parrots on a driftwood mast */
      R(ctx, x - 22, y - 12, 45, 4, OB[0]); R(ctx, x - 21, y - 11, 43, 2, OB[2]); R(ctx, x - 21, y - 11, 43, 1, OB[3]); R(ctx, x - 3, y - 24, 6, 13, OB[0]); R(ctx, x - 2, y - 23, 4, 11, OB[2]);
      [[-14, '#e63946', '#6a1018', 0], [-1, '#2f9a4a', '#124a22', 1], [12, '#3a7ad6', '#163a7a', 2]].forEach(function (pr, i2) {
        var bx2 = x + pr[0], by2 = y - 20 + Math.round(Math.sin(t * 3 + i2 * 2) * 1);
        R(ctx, bx2 - 6, by2 - 6, 13, 12, OB[0]); R(ctx, bx2 - 5, by2 - 5, 11, 10, pr[1]); R(ctx, bx2 - 5, by2 - 5, 11, 3, pr[2]); R(ctx, bx2 + 4, by2 - 7, 5, 5, OB[0]); R(ctx, bx2 + 5, by2 - 6, 3, 3, '#f9c74f'); R(ctx, bx2 + 6, by2 - 5, 1, 1, '#14100c'); R(ctx, bx2 - 6, by2 + 2, 4, 5, OB[0]); R(ctx, bx2 - 5, by2 + 2, 2, 4, pr[2]); R(ctx, bx2 - 2, by2 - 2, 2, 2, '#14100c'); R(ctx, bx2 - 1, by2 - 2, 1, 1, '#ffffff');
        if (Math.floor(t * 4 + i2) & 1) { R(ctx, bx2 + 9, by2 - 9, 2, 2, '#fff275'); }
      });
    } else if (k === 'message') {
      /* crate of tiny message bottles, corks and wax seals */
      R(ctx, x - 16, y - 12, 33, 13, OB[0]); R(ctx, x - 15, y - 11, 31, 11, OB[2]); R(ctx, x - 15, y - 11, 31, 2, OB[3]); R(ctx, x - 15, y - 6, 31, 1, OB[1]); R(ctx, x - 6, y - 11, 1, 11, OB[1]); R(ctx, x + 5, y - 11, 1, 11, OB[1]);
      for (var b = 0; b < 5; b++) {
        var bx3 = x - 11 + b * 5, col3 = ['#7dd6d0', '#e87a3a', '#8a6adf', '#7ad86a', '#f4ecd8'][b];
        R(ctx, bx3 - 2, y - 22, 5, 10, OB[0]); R(ctx, bx3 - 1, y - 20, 3, 7, col3); R(ctx, bx3 - 1, y - 20, 1, 3, '#ffffff'); R(ctx, bx3 - 1, y - 24, 3, 3, OB[0]); R(ctx, bx3, y - 23, 1, 2, '#c8a060'); R(ctx, bx3 - 1, y - 14, 3, 2, '#f4ecd8'); R(ctx, bx3, y - 14, 1, 1, b & 1 ? '#a4161a' : '#2a6a7a');
      }
      var glint = Math.floor(t * 3) % 5; R(ctx, x - 11 + glint * 5, y - 22, 2, 2, '#fff275');
      if (Math.floor(t * 0.8) & 1) { R(ctx, x + 16, y - 26, 7, 3, OB[0]); R(ctx, x + 17, y - 25, 5, 1, '#efe3c6'); }
    } else {
      R(ctx, x - 3, y - 36, 7, 36, OB[0]); R(ctx, x - 2, y - 36, 5, 36, OB[2]); R(ctx, x - 2, y - 36, 2, 36, OB[3]); R(ctx, x + 1, y - 36, 2, 36, OB[1]); R(ctx, x - 6, y - 4, 13, 4, OB[0]); R(ctx, x - 5, y - 3, 11, 2, OB[2]);
      ball(ctx, x, y - 46, 14, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x - 10, y - 40, 7, [GR[0], GR[1], GR[2], GR[3]]); ball(ctx, x + 10, y - 40, 7, [GR[0], GR[1], GR[2], GR[3]]);
      for (var b = 0; b < 8; b++) { var bx = x - 14 + b * 4, sw = Math.round(Math.sin(t * 1.5 + b) * 1), bl = 6 + (b * 3) % 5; R(ctx, bx + sw, y - 38, 1, bl, '#c8a060'); R(ctx, bx - 1 + sw, y - 38 + bl, 3, 7, OB[0]); R(ctx, bx + sw, y - 37 + bl, 1, 5, ['#7dd6d0', '#e87a3a', '#8a6adf', '#7ad86a'][b & 3]); R(ctx, bx + sw, y - 37 + bl, 1, 1, '#fff'); R(ctx, bx + sw, y - 38 + bl, 1, 1, '#c8a060'); }
    }
  }
  function secretForIsland(islandId) {
    var pl = place(); if (!pl) return null;
    for (var i = 0; i < pl.length; i++) if (pl[i].isl && pl[i].isl.id === islandId && !found(pl[i].d.id)) return pl[i];
    return null;
  }
  function lightMural(p) {
    if (!p) return false;
    p.litT = 4;
    if (!found(p.d.id)) {
      var isNew = p.d.trinket;
      var gold = isNew ? ri(170, 290) : ri(120, 220);
      if (window.Crew && Crew.addPersonal) Crew.addPersonal(gold);
      var tname = isNew ? p.d.trinket : 'GLYPH-STONE TRINKET';
      Extras.addItem({ kind: 'trinket', name: tname, id: isNew ? 'muralstash' : 'glyph', val: isNew ? 180 : 140, cook: 0 });
      toast('HIDDEN STASH: +' + gold + 'G AND A ' + tname, 'gold');
      discover(p.d);
    }
    LORE.t = p.d; Extras.open('lore');
    return true;
  }
  function secretAction(p, g) {
    if (!p) return null;
    var d = p.d, got = found(d.id);
    if (d.type === 'journal') return { label: '[A] READ CASTAWAY JOURNAL', run: function () { if (discover(d) || true) { LORE.t = d; Extras.open('lore'); } } };
    if (d.type === 'cairn') return got ? null : { label: '[A] DIG UNDER THE CAIRN', run: function () {
      p.hit = (p.hit | 0) + 1; sfx('dig'); if (g) g.shake = 2;
      if (p.hit >= 3) {
        var gold = ri(70, 160); if (window.Crew && Crew.addPersonal) Crew.addPersonal(gold);
        toast('+' + gold + 'G BURIED UNDER THE CAIRN', 'gold'); discover(d);
      } else toast('DIGGING... ' + p.hit + '/3', 'teal');
    } };
    if (d.type === 'mural') return got ? null : { label: '[A] RAISE LANTERN TO THE MURAL', run: function () { lightMural(p); } };
    var k = d.key, lab = { mcfly: '[A] PAY YER RESPECTS', onion: '[A] PAY YER RESPECTS', officer: '[A] SALUTE', cheez: '[A] PAY YER RESPECTS', sandcastle: '[A] ADMIRE THE CASTLE', duck: '[A] PAT THE DUCK', chess: '[A] WATCH THE GAME', crab: '[A] GREET THE CRAB', banjo: '[A] PLAY THE BANJO', shrine: '[A] RAISE A TOAST', turtle: '[A] PAT THE SHELL', bottletree: '[A] LISTEN TO A BOTTLE', tankard: '[A] SALUTE THE TANKARD', kegtower: '[A] STEADY THE KEGS', cannon: '[A] ADMIRE THE DAISY', compassrose: '[A] READ THE NEEDLE', mcflytribute: '[A] PAY YER RESPECTS', parrots: '[A] CONDUCT THE BAND', message: '[A] READ A MESSAGE' }[k] || '[A] INVESTIGATE';
    return { label: lab, run: function () {
      if (k === 'banjo') { p.fire = 6; p.flies = 1; if (window.Chiptune && Chiptune.note) ['D4', 'F4', 'A4', 'F4', 'D4', 'A3'].forEach(function (n, i) { setTimeout(function () { Chiptune.note(n, 'banjo', 0.2); }, i * 170); }); }
      if (k === 'shrine' && !got) Extras.guildXp('souls', 150);
      if (k === 'crab' || k === 'duck' || k === 'sandcastle' || k === 'cannon' || k === 'parrots') sfx('pickup');
      if (k === 'tankard' || k === 'message' || k === 'compassrose') sfx('coin');
      if (k === 'mcfly' || k === 'onion' || k === 'officer' || k === 'cheez' || k === 'mcflytribute') { if (!got) Extras.guildXp('souls', 120); sfx('chest'); }
      if (discover(d) || true) { LORE.t = d; Extras.open('lore'); }
    } };
  }

  /* lore reader */
  var LORE = { overWorld: false, t: null };
  LORE.open = function () { };
  LORE.A = function () { Extras.close(); }; LORE.back = function () { Extras.close(); };
  LORE.draw = function (ctx, g, hot) {
    var d = LORE.t; if (!d) return;
    ctx.fillStyle = 'rgba(6,10,16,.84)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 50, 40, 380, 230, 'parch');
    T(ctx, d.type === 'journal' ? 'CASTAWAY JOURNAL' : d.type === 'mural' ? 'CAVE MURAL' : d.type === 'egg' ? 'A CURIOUS SIGHT' : 'FIELD NOTE', 240, 50, 'brown', 'center', null);
    T(ctx, d.title, 240, 64, 'ink', 'center', null); R(ctx, 80, 76, 320, 1, '#a9743f');
    var txtLines = [];
    if (d.lines && d.lines.length) {
      d.lines.forEach(function (para) { wrapLines(para, 46).forEach(function (l) { txtLines.push(l); }); txtLines.push(''); });
    } else wrapLines(d.text || '', 46).forEach(function (l) { txtLines.push(l); });
    txtLines.slice(0, 11).forEach(function (l, i) { if (l) T(ctx, l, 240, 88 + i * 11, 'ink', 'center', null); });
    T(ctx, 'FIELD JOURNAL ' + count() + '/' + DEFS.length + '', 240, 232, 'brown', 'center', null);
    btn(hot, ctx, 190, 244, 100, 16, 'CLOSE', function () { Extras.close(); });
  };
  /* native full-bleed phone reader: 2x parchment page, paged only when the text overflows */
  LORE.mobileDraw = function (ctx, g, hot) {
    hot = hot || [];
    var d = LORE.t; if (!d) return hot;
    var Vp = PhoneUI.V(), port = Vp.port, vw = Vp.vw, vh = Vp.vh;
    PhoneUI.bg(ctx, 'wood');
    var ty = d.type === 'journal' ? 'CASTAWAY JOURNAL' : d.type === 'mural' ? 'CAVE MURAL' : d.type === 'egg' ? 'A CURIOUS SIGHT' : 'FIELD NOTE';
    var top = PhoneUI.header(ctx, ty, d.title);
    var P = port ? { x: 8, y: top + 2, w: vw - 16, h: vh - 12 - (top + 2) } : { x: 8, y: top, w: vw - 16, h: vh - 8 - top };
    Art.panel(ctx, P.x, P.y, P.w, P.h, 'parch');
    var cpl = Math.floor((P.w - 44) / 12), lh = 18, bh = port ? 58 : 40;
    var txt = [];
    if (d.lines && d.lines.length) {
      d.lines.forEach(function (para, pi) { PhoneUI.wrap(para, cpl).forEach(function (l) { txt.push(l); }); if (pi < d.lines.length - 1) txt.push(''); });
    } else PhoneUI.wrap(d.text || '', cpl).forEach(function (l) { txt.push(l); });
    var maxPages = 0, btnRows = 1;
    function layout() {
      var bx = P.x + 16, bw = P.w - 32, by = P.y + P.h - (port ? 16 : 10) - bh;
      var countY = by - 26;
      var pages = [], cur = [], room = Math.floor((countY - 8 - (P.y + 14)) / lh);
      if (room < 4) room = 4;
      txt.forEach(function (l) {
        if (cur.length >= room) { pages.push(cur); cur = []; }
        cur.push(l);
      });
      if (cur.length || !pages.length) pages.push(cur);
      return { bx: bx, bw: bw, by: by, countY: countY, pages: pages };
    }
    var L = layout();
    var maxPg = L.pages.length - 1;
    var pg = Math.max(0, Math.min(maxPg, LORE._pg | 0)); LORE._pg = pg;
    var shown = L.pages[pg], yy = P.y + 14;
    if (port) { var tH = shown.length * lh, aTop = P.y + 18, aBot = L.countY - 12; yy = aTop + Math.max(0, Math.floor((aBot - aTop - tH) / 2)); }
    shown.forEach(function (l) { if (l) Art.text(ctx, l, P.x + 22, yy, { color: 'ink', scale: 2, shadow: null }); yy += lh; });
    Art.text(ctx, 'FIELD JOURNAL ' + count() + '/' + DEFS.length + (maxPg ? '   PAGE ' + (pg + 1) + '/' + (maxPg + 1) : ''), P.x + P.w / 2, L.countY, { color: 'brown', align: 'center', scale: 2, shadow: null });
    if (port) {
      if (maxPg > 0) {
        var hw = Math.floor((L.bw - 10) / 2), ny = L.by - bh - 8;
        PhoneUI.btn(ctx, 'PREV', L.bx, ny, hw, bh, { hot: hot, disabled: pg <= 0, fn: function () { LORE._pg = Math.max(0, pg - 1); } });
        PhoneUI.btn(ctx, 'NEXT', L.bx + hw + 10, ny, hw, bh, { hot: hot, disabled: pg >= maxPg, fn: function () { LORE._pg = Math.min(maxPg, pg + 1); } });
      }
      PhoneUI.btn(ctx, 'CLOSE', L.bx, L.by, L.bw, bh, { fn: function () { Extras.close(); }, hot: hot });
    } else {
      if (maxPg > 0) {
        PhoneUI.btn(ctx, 'PREV', L.bx, L.by, 120, bh, { hot: hot, disabled: pg <= 0, fn: function () { LORE._pg = Math.max(0, pg - 1); } });
        PhoneUI.btn(ctx, 'NEXT', L.bx + 128, L.by, 120, bh, { hot: hot, disabled: pg >= maxPg, fn: function () { LORE._pg = Math.min(maxPg, pg + 1); } });
      }
      PhoneUI.btn(ctx, 'CLOSE', L.bx + L.bw - 170, L.by, 170, bh, { fn: function () { Extras.close(); }, hot: hot });
    }
    return hot;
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
      if (got && (d.type === 'journal' || d.type === 'egg' || d.type === 'mural')) hot.push({ x: 20, y: y, w: 440, h: 26, fn: (function (dd) { return function () { LORE.t = dd; Extras.open('lore'); }; })(d) });
      y += 29;
    }
    btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { M.scroll = Math.max(0, (M.scroll || 0) - per); }, { enabled: start > 0 });
    btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { M.scroll = Math.min(list.length - 1, (M.scroll || 0) + per); }, { enabled: start + per < list.length });
    T(ctx, 'TAP FOUND JOURNALS TO RE-READ', 204, 276, 'grey', 'left');
  }
  /* native phone Field Journal list for the Captain's Log tab: 2x rows, paged, found journals open LORE */
  function drawJournalMobile(ctx, g, x, y, w, bottom, M) {
    var hot = [], s = S(), pl = place(), n = count(), port = !!(window.Viewport && Viewport.portrait);
    var top = y + 2;
    Art.text(ctx, fitJ('FIELD JOURNAL  ' + n + '/' + DEFS.length + ' DISCOVERIES', w - 4), x + 2, top, { color: 'brass', scale: 2, shadow: 'dark' });
    PhoneUI.R(ctx, '#0c141c', x + 2, top + 24, w - 4, 10); PhoneUI.R(ctx, '#14100d', x + 1, top + 23, w - 2, 1);
    PhoneUI.R(ctx, '#52b788', x + 3, top + 26, Math.max(2, Math.round((w - 6) * n / DEFS.length)), 6);
    Art.text(ctx, fitJ('PATHFINDER ' + (s.path ? s.path + ' TRAILS' : 'NONE YET') + '   LETTERS ' + s.letters, w - 4), x + 2, top + 40, { color: 'steel', scale: 2, shadow: 'dark' });
    var list = []; JSORT.forEach(function (t) { DEFS.forEach(function (d) { if (d.type === t) list.push(d); }); });
    var pagerH = port ? 58 : 42, pagerY = bottom - pagerH, listTop = top + 66, gap = 4;
    var rowH = port ? 62 : 46;
    var per = Math.max(1, Math.floor((pagerY - 6 - listTop + gap) / (rowH + gap)));
    var start = Math.floor(Math.max(0, M.scroll | 0) / per) * per;
    if (start > Math.max(0, list.length - 1)) start = Math.max(0, Math.floor((list.length - 1) / per) * per);
    M.scroll = start;
    var cpl = Math.floor((w - 20) / 12);
    for (var i = start; i < Math.min(list.length, start + per); i++) {
      var d = list[i], got = found(d.id), p = pl && pl.filter(function (q) { return q.d.id === d.id; })[0];
      var ry = listTop + (i - start) * (rowH + gap);
      Art.panel(ctx, x, ry, w, rowH, got ? 'parch' : 'hud');
      var ty = port ? ry + 7 : ry + 4, sy = ry + (port ? 31 : 21);
      Art.text(ctx, JNAME[d.type], x + 10, ty, { color: got ? 'brown' : 'steel', scale: 2, shadow: got ? null : 'dark' });
      var isl = p ? (got ? p.isl.name : (World.REGION_NAME && World.REGION_NAME[p.isl.region] || '').toUpperCase()) : '';
      if (isl) Art.text(ctx, fitJ(isl, w - 130, 2), x + w - 10, ty, { color: got ? 'brown' : 'steel', align: 'right', scale: 2, shadow: got ? null : 'dark' });
      Art.text(ctx, fitJ(got ? d.title : '? ? ?  UNDISCOVERED', w - 20, 2), x + 10, sy, { color: got ? 'ink' : 'steel', scale: 2, shadow: got ? null : 'dark' });
      if (got && (d.type === 'journal' || d.type === 'egg' || d.type === 'mural')) hot.push({ x: x, y: ry, w: w, h: rowH, fn: (function (dd) { return function () { LORE.t = dd; LORE._pg = 0; Extras.open('lore'); }; })(d) });
    }
    if (list.length > per) {
      var bw = Math.floor((w - 24) / 4), pages = Math.ceil(list.length / per), pg = Math.floor(start / per);
      PhoneUI.btn(ctx, 'PREV', x, pagerY, bw, pagerH, { hot: hot, disabled: pg <= 0, fn: function () { M.scroll = Math.max(0, (pg - 1) * per); sfx('ui'); } });
      Art.panel(ctx, x + bw + 8, pagerY, w - 2 * bw - 16, pagerH, 'hud');
      Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages, x + w / 2, pagerY + Math.round((pagerH - 14) / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      PhoneUI.btn(ctx, 'NEXT', x + w - bw, pagerY, bw, pagerH, { hot: hot, disabled: pg >= pages - 1, fn: function () { M.scroll = Math.min(list.length - 1, (pg + 1) * per); sfx('ui'); } });
    } else {
      Art.panel(ctx, x, pagerY, w, pagerH, 'hud');
      Art.text(ctx, fitJ('TAP FOUND JOURNALS TO RE-READ', w - 20, 2), x + w / 2, pagerY + Math.round((pagerH - 14) / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    }
    return hot;
  }
  function fitJ(s, maxPx, sc) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, maxPx, sc) : s; }
  Extras.register('explore', { drawJournal: drawJournal, drawJournalMobile: drawJournalMobile });

  /* ------------------------------------------------------------ diorama pins */
  var PINPOS = {};
  function pinPositions(data, islandId) {
    var key = islandId + '|' + (data.w || 0) + 'x' + (data.h || 0) + '|' + ((data.hotspots || []).length) + '|' + ((data.secrets || []).length);
    if (PINPOS[key]) return PINPOS[key];
    var anchors = (data.secrets || []).concat(data.hotspots || []);
    if (!anchors.length) anchors = [{ x: (data.w || 480) / 2, y: (data.h || 320) / 2 }];
    var used = (data.hotspots || []).concat(data.secrets || []).slice();
    var offs = [[-44, -26], [44, -26], [-44, 26], [44, 26], [0, -50], [0, 52], [-62, 0], [62, 0], [-34, -48], [34, 48], [-70, -30], [70, 30]];
    var out = [];
    for (var slot = 0; slot < 3; slot++) {
      var pick = null;
      for (var rad = 58; rad >= 38 && !pick; rad -= 10) {
        for (var a = 0; a < anchors.length && !pick; a++) {
          var an = anchors[(a + slot) % anchors.length];
          for (var o = 0; o < offs.length; o++) {
            var x = Math.round(an.x + offs[o][0]), y = Math.round(an.y + offs[o][1]);
            if (x < 26 || y < 30 || x > (data.w || 480) - 26 || y > (data.h || 320) - 20) continue;
            if (!landOk(islandId, x, y)) continue;
            var ok = true;
            for (var u = 0; u < used.length; u++) if (Math.hypot(used[u].x - x, used[u].y - y) < rad) { ok = false; break; }
            if (ok) { pick = { x: x, y: y }; break; }
          }
        }
      }
      if (!pick) {
        var b = anchors[slot % anchors.length] || { x: (data.w || 480) / 2, y: (data.h || 320) / 2 };
        pick = { x: clamp(Math.round(b.x + (slot - 1) * 38), 26, Math.max(26, (data.w || 480) - 26)), y: clamp(Math.round(b.y + 24), 30, Math.max(30, (data.h || 320) - 20)) };
      }
      out.push(pick); used.push(pick);
    }
    PINPOS[key] = out; return out;
  }
  function explorePins(ctx) {
    if (!ctx || !ctx.islandId || !ctx.data || !window.World) return [];
    var isle = World.islandById ? World.islandById(ctx.islandId) : null; if (!isle) return [];
    var pos = pinPositions(ctx.data, ctx.islandId), out = [], P = pop(isle);
    var ripeN = 0, firstFl = null;
    P.fl.forEach(function (f) { if (ripe(f)) { ripeN++; if (!firstFl) firstFl = f; } });
    out.push({
      id: 'explore-forage', icon: 'crate', x: pos[0].x, y: pos[0].y,
      name: 'FORAGE THE SHORE', sub: 'WILD PLANTS: ' + ripeN + ' RIPE',
      blurb: 'BERRIES, PALMS AND MUSHROOMS GROW ON EVERY ISLE. PICK WHAT IS RIPE.',
      primary: firstFl ? 'FORAGE' : 'CHECK THE SHORE', action: 'explore',
      run: function () { forageAt(ctx.islandId); }
    });
    var target = null, aliveN = 0;
    P.bs.forEach(function (b) { if (aliveBeast(b)) { aliveN++; if (!target) target = b; } });
    out.push({
      id: 'explore-hunt', icon: 'skull', x: pos[1].x, y: pos[1].y,
      name: 'HUNT THE WILDS', sub: target ? 'NEAREST: ' + BEAST[target.k].name : 'FRESH TRACKS ON THE SHORE',
      blurb: 'WILD LIFE ROAMS EVERY ISLE. HUNT IT DOWN FOR PROVISIONS AND RENOWN.',
      primary: 'HUNT', action: 'explore',
      run: function () { huntAt(ctx.islandId); }
    });
    var jp = secretForIsland(ctx.islandId);
    if (jp) {
      var jd = jp.d, sa = secretAction(jp, G());
      var jname = { journal: 'CASTAWAY CAMP', mural: 'ANCIENT MURAL', cairn: 'STONE CAIRN', egg: 'CURIOUS SIGHT' }[jd.type] || 'FIELD NOTE';
      var jblurb = jd.type === 'journal' ? 'AN ABANDONED CAMP HOLDS A WEATHERED LOGBOOK.' : jd.type === 'mural' ? 'A LANTERN REVEALS THE CARVING BENEATH THE SOOT.' : jd.type === 'cairn' ? 'LOOSE STONES HIDE SOMETHING BURIED BENEATH.' : jd.title + '. SOMETHING CURIOUS WAITS ON THIS ISLE.';
      out.push({
        id: 'explore-journal', icon: 'quest', x: pos[2].x, y: pos[2].y,
        name: jname, sub: 'FIELD JOURNAL ' + count() + '/' + DEFS.length,
        blurb: jblurb,
        primary: sa && sa.label ? sa.label.replace(/^\[[AB]\]\s*/, '') : 'INVESTIGATE',
        action: 'explore', defId: jd.id,
        run: function () { var a = secretAction(jp, G()); if (a && a.run) a.run(); }
      });
    }
    return out;
  }
  if (window.IslandDiorama && IslandDiorama.registerPins) IslandDiorama.registerPins(explorePins);

  window.Explore = {
    drawSecret: drawSecret, DEFS: DEFS, count: count, place: place, FLORA: FLORA, BEAST: BEAST, pop: pop,
    discover: discover, plant: plant, beast: beast, secretAction: secretAction, secretForIsland: secretForIsland,
    forageAt: forageAt, huntAt: huntAt, lightMural: lightMural, onIsle: onIsle,
    pins: function () { var c = dioramaCtx(); return c ? explorePins(c) : []; },
    dbg: function () { return { PLACED: PLACED, POP: POP }; }
  };
})();
