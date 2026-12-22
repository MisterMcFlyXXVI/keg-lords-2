/* Harpoon scene for the drifting-flotsam route event: canvas pixel art only, no image assets.
   extras.js owns the rules; this file owns the picture and its short-lived splash effects.
   Coordinates are the event's 480x320 playfield; `lv` says where that sits in the viewport.
   Art: 32-bit GBA look - 4-tone hue-shifted ramps, ordered (Bayer) dithering, 1px ink outlines,
   contact shadows, no gradients, no flat bands. */
(function () {
  'use strict';
  var INK = '#10141f', WINK = '#140d0a';
  var BRASS = '#d4a84f', BRASS_HI = '#f2d48a', BRASS_LO = '#8d6a2c', BRASS_DK = '#4f3518';
  var BONE = '#efe3c6', BONE_HI = '#fff6dc', BONE_LO = '#c1b08c';
  var STEEL = '#9aa7b2', STEEL_HI = '#cfd8de', STEEL_LO = '#56616d', STEEL_DK = '#2d3742';
  var WOOD = '#8a5530', WOOD_HI = '#b97f48', WOOD_LO = '#5c3620', WOOD_DK = '#3b2216', WOOD_DEEP = '#24140d';
  var BAY = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var PIVOT = { x: 96, y: 250 }, BARREL = 40;

  function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }
  function PX(c, col, x, y) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(c, col, x, y, w, h, lvl, ph) {
    c.fillStyle = col; x = Math.round(x); y = Math.round(y); lvl = lvl === undefined ? 8 : lvl; ph = ph || 0;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAY[(y + j + ph) & 3][(x + i) & 3] < lvl) c.fillRect(x + i, y + j, 1, 1);
  }
  function dithDisc(c, col, cx, cy, r, lvl, ph) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r); lvl = lvl === undefined ? 8 : lvl; ph = ph || 0;
    c.fillStyle = col;
    for (var y = -r; y <= r; y++) {
      var w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      for (var x = -w; x <= w; x++) if (BAY[(cy + y + ph) & 3][(cx + x) & 3] < lvl) c.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  /* scanline polygon: hard pixel edges, no anti-aliased fuzz */
  function poly(c, pts, col) {
    var i, y, lo = 1e9, hi = -1e9;
    for (i = 0; i < pts.length; i++) { lo = Math.min(lo, pts[i][1]); hi = Math.max(hi, pts[i][1]); }
    c.fillStyle = col;
    for (y = Math.floor(lo); y < Math.ceil(hi); y++) {
      var xs = [], m = y + 0.5;
      for (i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= m && b[1] > m) || (b[1] <= m && a[1] > m)) xs.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (p, q) { return p - q; });
      for (i = 0; i + 1 < xs.length; i += 2) c.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1);
    }
  }
  function disc(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (var y = -Math.round(ry); y <= Math.round(ry); y++) {
      var w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.6))));
      c.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
    }
  }
  function ellipseDash(c, cx, cy, rx, ry, col, dens, ph) {
    cx = Math.round(cx); cy = Math.round(cy); rx = Math.max(1, Math.round(rx)); ry = Math.max(1, Math.round(ry)); dens = dens === undefined ? 8 : dens;
    c.fillStyle = col;
    for (var y = -ry; y <= ry; y++) {
      var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.4))));
      for (var x = -w; x <= w; x++) {
        if (w > 0 && Math.abs(x) < w - 1) continue;
        if (BAY[(cy + y + (ph || 0)) & 3][(cx + x) & 3] < dens) c.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
  function line(c, x0, y0, x1, y1, col, th) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    c.fillStyle = col;
    for (var i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th || 1, th || 1);
  }
  /* ordered-dither vertical gradient: no flat bands, every row blends into the next with Bayer pixels */
  function grad(c, y0, y1, cols, vw) {
    y0 = Math.floor(y0); y1 = Math.floor(y1);
    var n = cols.length - 1, span = Math.max(1, y1 - y0);
    for (var y = y0; y < y1; y++) {
      var f = Math.max(0, Math.min(0.9999, (y - y0) / span)) * n;
      var i = Math.min(n - 1, Math.floor(f)), fr = f - i;
      R(c, 0, y, vw, 1, cols[i]);
      var th = Math.round(fr * 16);
      if (th <= 0) continue;
      c.fillStyle = cols[i + 1];
      for (var x = 0; x < vw; x++) if (BAY[y & 3][x & 3] < th) c.fillRect(x, y, 1, 1);
    }
  }
  function night() { var h = new Date().getHours(); return h >= 19 || h < 6; }

  /* ---------------- palettes (4-tone hue-shifted ramps) ---------------- */
  var SKY_N = ['#070b1a', '#0a1228', '#0e1b3a', '#142650', '#1d3563', '#2a4577', '#405186', '#6a5c8c', '#9c6f84'];
  var SKY_D = ['#1f4f7c', '#2c6692', '#3f80a4', '#5d9fb3', '#86bcbb', '#b9cfae', '#e6d29c', '#f4bb78', '#f49a60'];
  var SEA_N = ['#8c6c7e', '#4a4a72', '#2a3a64', '#1b2c56', '#122047', '#0c1837', '#08132a'];
  var SEA_D = ['#f2cd8c', '#a9c9b6', '#5f9fa9', '#3a8499', '#256d86', '#185670', '#0f425a'];
  var CREST_N = ['#5b6c96', '#6f87ac', '#88a3c0', '#a9c5d5'];
  var CREST_D = ['#bfd9cf', '#d6e8d6', '#eef0d2', '#fff8e0'];
  var BODY_N = ['#152646', '#111f3d', '#0d1a34', '#09142b'];
  var BODY_D = ['#2c6e88', '#22617c', '#195470', '#114560'];

  /* ---------------- sky furniture ---------------- */
  function stars(c, t, hz, vw) {
    for (var i = 0; i < 92; i++) {
      var x = (i * 137 + 41) % vw, y = (i * 79 + 11) % Math.max(24, hz - 22);
      var tw = Math.sin(t * (1.2 + (i % 5) * 0.35) + i * 1.7);
      if (i % 9 === 0) {
        R(c, x - 2, y, 5, 1, tw > 0 ? BONE : '#4c5a86'); R(c, x, y - 2, 1, 5, tw > 0 ? BONE : '#4c5a86');
        R(c, x, y, 1, 1, BONE_HI); R(c, x - 1, y, 1, 1, BONE_LO); R(c, x + 1, y, 1, 1, BONE_LO);
      } else {
        R(c, x, y, i % 11 === 0 ? 2 : 1, 1, tw > 0.55 ? BONE_HI : tw > -0.2 ? (i % 3 ? '#7f8db3' : '#a3aecb') : '#2d3c66');
      }
    }
  }
  function moon(c, sx, my, t) {
    /* layered ordered-dither halo */
    dithDisc(c, '#1b2e5c', sx, my, 44, 3);
    dithDisc(c, '#243a6a', sx, my, 36, 4);
    dithDisc(c, '#2f4a7e', sx, my, 28, 5);
    dithDisc(c, '#3f5c92', sx, my, 21, 5);
    disc(c, sx, my, 17, 17, WINK);
    disc(c, sx, my, 16, 16, BONE);
    dithDisc(c, BONE_LO, sx - 4, my + 3, 15, 5);
    dithDisc(c, '#8f8673', sx - 8, my + 4, 12, 3);
    dithDisc(c, BONE_HI, sx + 4, my - 4, 11, 5);
    /* craters */
    disc(c, sx + 4, my - 2, 3, 3, '#d6c8a6'); dith(c, BONE_LO, sx + 2, my - 4, 5, 5, 4);
    disc(c, sx - 5, my + 6, 2, 2, '#d6c8a6');
    disc(c, sx - 3, my - 7, 2, 2, '#d6c8a6'); PX(c, BONE_HI, sx - 4, my - 8);
  }
  function sun(c, sx, sy, t) {
    dithDisc(c, '#f4b46e', sx, sy, 52, 3, 1);
    dithDisc(c, '#f7c47c', sx, sy, 40, 4, 1);
    dithDisc(c, '#fad28c', sx, sy, 31, 5, 1);
    /* horizontal cloud streaks across the halo */
    for (var s = 0; s < 3; s++) {
      var sy2 = sy + 10 + s * 5, sw = 34 - s * 6;
      R(c, sx - sw, sy2, sw * 2, 1, '#f2b877'); R(c, sx - sw + 6, sy2 - 1, sw * 2 - 12, 1, '#f9d99c');
      R(c, sx - sw + 10, sy2 + 1, sw, 1, '#e9a463');
    }
    disc(c, sx, sy, 25, 25, WINK);
    disc(c, sx, sy, 24, 24, '#f7cf82');
    disc(c, sx, sy, 20, 20, '#fbe0a2');
    dithDisc(c, '#fff1c6', sx, sy, 16, 7);
    dithDisc(c, '#fbe0a2', sx - 5, sy + 6, 12, 5);
    /* corner glare pixels */
    var g = Math.floor(t * 2) % 2;
    PX(c, '#fff8dc', sx - 8, sy - 9 + g); PX(c, '#fff8dc', sx + 7, sy - 11 + g); PX(c, '#fff8dc', sx + 9, sy + 3);
  }
  function cloud(c, x, y, s, n, t) {
    var body = n ? '#27335a' : '#e9d3ad';
    var sh = n ? '#161f3d' : '#c29c76';
    var lit = n ? '#4b5884' : '#fbe9c2';
    var hi = n ? '#7b86ad' : '#fffbe8';
    var lobes = [[-26, 2, 15, 6], [-10, -3, 18, 9], [8, -6, 16, 10], [24, -1, 14, 7], [38, 3, 10, 5]], i, q;
    for (i = 0; i < lobes.length; i++) { q = lobes[i]; disc(c, x + q[0] * s, y + q[1] * s + 3 * s, q[2] * s, q[3] * s + 1, sh); }
    R(c, x - 34 * s, y + 4 * s, 76 * s, 6 * s, sh);
    dith(c, sh, x - 40 * s, y + 8 * s, 86 * s, 3 * s, 6);
    for (i = 0; i < lobes.length; i++) { q = lobes[i]; disc(c, x + q[0] * s - 1, y + q[1] * s - 1, q[2] * s - 1, q[3] * s - 2, body); }
    R(c, x - 30 * s, y + 2 * s, 68 * s, 4 * s, body);
    for (i = 0; i < lobes.length - 1; i++) { q = lobes[i]; disc(c, x + q[0] * s - 2, y + q[1] * s - 3, Math.max(1, q[2] * s - 5), Math.max(1, q[3] * s - 4), lit); }
    for (i = 1; i < 4; i++) { q = lobes[i]; disc(c, x + q[0] * s - 3, y + q[1] * s - 5, Math.max(1, q[2] * s * 0.45), Math.max(1, q[3] * s * 0.4), hi); }
    /* dithered underside + drifting wisps */
    for (i = 0; i < 46; i++) {
      var dx = x + (-32 + i * 1.55) * s;
      if (BAY[(Math.round(y + 8 * s) & 3)][i & 3] < 6) R(c, dx, y + (6 + (i % 3)) * s, Math.max(1, 2 * s), 1, sh);
      if (i % 9 === 0) R(c, dx + Math.sin(t + i) * 4, y + (8 + (i % 2)) * s, 3 * s, 1, body);
    }
  }
  function isle(c, x, y, w, n, far) {
    var col = n ? (far ? '#243356' : '#18243f') : (far ? '#6d97a4' : '#4c7a8a');
    var rim = n ? (far ? '#3c4f78' : '#2c3e64') : (far ? '#a6c8c2' : '#86aeaa');
    var dk = n ? '#101a30' : '#3a6374';
    var pts = [[x, y], [x + w * 0.14, y - w * 0.10], [x + w * 0.28, y - w * 0.20], [x + w * 0.38, y - w * 0.25],
      [x + w * 0.5, y - w * 0.16], [x + w * 0.64, y - w * 0.22], [x + w * 0.82, y - w * 0.09], [x + w, y]];
    poly(c, pts, col);
    /* lit ridge on the sun side, dithered base shadow */
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      line(c, a[0], a[1], b[0], b[1], rim, 1);
    }
    dith(c, dk, x, y - w * 0.06, w, w * 0.06, 7);
    dith(c, rim, x + w * 0.2, y - w * 0.2, w * 0.3, w * 0.05, 4);
    /* palms */
    function palm(px, py, len, lean) {
      var tx = px + lean, ty = py - len;
      line(c, px, py, tx, ty, WINK, 3); line(c, px, py, tx, ty, dk, 2); line(c, px, py, tx, ty, col, 1);
      R(c, px - 1, py - 1, 4, 2, WINK);
      var fr = [[-12, 5], [-9, -4], [-1, -8], [9, -5], [12, 3], [10, 9], [-6, 10]];
      for (var k = 0; k < fr.length; k++) {
        var ex = tx + fr[k][0], ey = ty + fr[k][1];
        line(c, tx, ty, ex, ey, WINK, 3);
        line(c, tx, ty, (tx + ex) / 2, (ty + ey) / 2 - 1, dk, 2);
        line(c, tx, ty, ex, ey, col, 1);
        PX(c, rim, ex, ey);
      }
    }
    palm(x + w * 0.30, y - w * 0.14, 14, 3);
    palm(x + w * 0.68, y - w * 0.15, 11, -2);
    if (n) { PX(c, BRASS_HI, x + w * 0.46, y - w * 0.11); R(c, x + w * 0.46 - 2, y - w * 0.11, 5, 1, '#2a3558'); PX(c, BRASS_HI, x + w * 0.76, y - w * 0.08); }
  }
  function stack(c, x, y, h, w, n, t) {
    var col = n ? '#1a2745' : '#4c7a8a', rim = n ? '#3a4d76' : '#9dc0bd', dk = n ? '#0e1730' : '#365d70';
    var ink = n ? WINK : '#20333f';
    poly(c, [[x - w, y], [x - w * 0.72, y - h * 0.45], [x - w * 0.4, y - h * 0.78], [x - w * 0.1, y - h], [x + w * 0.22, y - h * 0.84], [x + w * 0.55, y - h * 0.5], [x + w * 0.8, y - h * 0.22], [x + w, y]], ink);
    poly(c, [[x - w + 1, y], [x - w * 0.7, y - h * 0.45], [x - w * 0.4, y - h * 0.76], [x - w * 0.1, y - h + 1], [x + w * 0.2, y - h * 0.82], [x + w * 0.52, y - h * 0.5], [x + w * 0.76, y - h * 0.2], [x + w * 0.94, y]], col);
    dith(c, dk, x - w * 0.2, y - h * 0.8, w * 1.1, h * 0.8, 6);
    dith(c, rim, x - w * 0.72, y - h * 0.62, w * 0.5, h * 0.55, 5);
    line(c, x - w * 0.4, y - h * 0.76, x - w * 0.1, y - h + 1, rim, 1);
    /* surf collar at the base */
    ellipseDash(c, x, y + 1, w * 1.5 + Math.sin(t * 2 + x) * 2, 3, n ? BONE_LO : BONE_HI, 8);
    ellipseDash(c, x, y + 2, w * 1.15, 2, n ? '#a9c5d5' : BONE_HI, 9, 1);
  }
  function gull(c, x, y, f) {
    /* f: 0 wings up, 1 level, 2 down, 3 level */
    var lift = [-5, -1, 3, 0][f], mid = [-1, 0, 1, 0][f];
    line(c, x - 9, y + lift, x - 3, y + mid, INK, 3);
    line(c, x + 2, y + mid, x + 8, y + lift, INK, 3);
    line(c, x - 8, y + lift, x - 3, y + mid, STEEL_HI, 1);
    line(c, x + 2, y + mid, x + 7, y + lift, STEEL_HI, 1);
    R(c, x - 4, y - 1, 8, 4, INK); R(c, x - 3, y, 6, 2, BONE); R(c, x - 2, y - 1, 4, 1, BONE_HI);
    R(c, x - 6, y + 1, 2, 2, INK); R(c, x + 4, y, 2, 2, BRASS); PX(c, BONE_HI, x + 1, y - 2);
  }

  /* ---------------- sea: ordered gradient, light path, rolling swells ---------------- */
  function lightPath(c, t, hz, vh, vw, sx, n) {
    var hi = n ? BONE_HI : '#fff8dc', mid = n ? BONE : '#fbe0a2', lo = n ? STEEL : '#f2b877', dim = n ? '#4b5a86' : '#e09a5a';
    for (var y = hz + 2; y < vh; y += 2) {
      var d = (y - hz) / Math.max(1, vh - hz);
      var wob = Math.sin(t * 1.35 + y * 0.1) * (2 + d * 9);
      var hw = 2 + d * 34 * (0.3 + 0.7 * Math.abs(Math.sin(y * 0.065 + t * 0.8)));
      var cx = sx + wob;
      for (var x = Math.floor(cx - hw); x <= cx + hw; x++) {
        var q = Math.abs(x - cx) / Math.max(1, hw);
        var lvl = (1 - q) * (7 + 3 * d) * (0.55 + 0.45 * Math.sin(t * 2.2 + y * 0.21 + x * 0.09));
        if (BAY[(y + (Math.floor(t * 3) & 3)) & 3][x & 3] >= lvl) continue;
        R(c, x, y, 1, 1, q < 0.16 && d < 0.72 ? hi : q < 0.42 ? mid : q < 0.72 ? lo : dim);
      }
    }
  }
  function sea(c, t, hz, vh, vw, n, sx) {
    grad(c, hz, vh, n ? SEA_N : SEA_D, vw);
    /* horizon haze: bright 1px line + dithered falloff */
    R(c, 0, hz, vw, 1, n ? '#b08a86' : '#fff3cf');
    dith(c, n ? '#6a5c7c' : '#e8c98f', 0, hz + 1, vw, 3, 6);
    lightPath(c, t, hz, vh, vw, sx, n);
    /* distant sea stacks sit on the horizon before the swells */
    stack(c, Math.round(vw * 0.24), hz + 2, 20, 9, n, t);
    stack(c, Math.round(vw * 0.86), hz + 3, 30, 13, n, t);
    stack(c, Math.round(vw * 0.79), hz + 2, 14, 7, n, t);
    /* rolling multi-tone swells, back to front: continuous wavy crests with dithered bodies and foam caps */
    var rows = 16, hi = n ? BONE_HI : '#fffbe8', foam = n ? BONE : '#f5f1d6';
    for (var r = 0; r < rows; r++) {
      var fr = (r + 1) / rows;
      var y0 = hz + 4 + Math.pow(fr, 1.75) * (vh - hz - 8);
      var amp = 0.8 + fr * 4.8, wl = 58 + fr * 150;
      var ph = r * 1.37 + 0.4, sp = (0.5 + fr * 0.55) * (r % 2 ? 1 : -1);
      var ci = Math.min(3, Math.floor(fr * 4)), crest = (n ? CREST_N : CREST_D)[ci], body = (n ? BODY_N : BODY_D)[ci];
      var deep = n ? '#07122a' : '#0b3549', th = Math.round(2 + fr * 9);
      var step = fr > 0.72 ? 2 : fr > 0.45 ? 1 : 2;
      for (var x = -2; x < vw + 2; x += 1) {
        var s1 = Math.sin((x / wl) * 6.2832 + t * sp * 1.7 + ph);
        var s2 = Math.sin((x / (wl * 0.37)) * 6.2832 - t * sp * 2.3 + ph * 2.1);
        var wy = y0 + s1 * amp + s2 * amp * 0.36 + Math.sin((x / (wl * 1.9)) * 6.2832 + r) * amp * 0.4;
        var yi = Math.round(wy);
        /* wave body: ordered dither fading into the deep below the crest */
        if (fr > 0.22) dith(c, body, x, yi + 1, 1, th, 5 + ci, r);
        /* crest line + trough shadow for pixel volume */
        R(c, x, yi, 1, 1, crest);
        if (s1 > 0.55 && s2 > -0.35) R(c, x, yi + 1, 1, 1, n ? '#3d5a86' : '#2f7c94');
        else if (s2 < -0.7 && fr > 0.35) R(c, x, yi + 1, 1, 1, deep);
        /* breaking foam caps on the wave tops (chunky 2-4px, only on near waves) */
        if (fr > 0.3 && s1 > 0.86 && s2 > 0.05) {
          R(c, x, yi - 1, 1, 1, hi);
          if (s1 > 0.95) { R(c, x, yi - 2, 1, 1, foam); if ((x + r) % 3 === 0) PX(c, foam, x + 1, yi - 1); }
          if (fr > 0.6 && s1 > 0.9 && (x & 1) === 0) PX(c, deep, x, yi + 2);
        } else if (fr > 0.55 && ((x + r * 3 + Math.floor(t * 3)) % 7 === 0) && s1 < -0.4 && s2 > 0.3) {
          /* tiny whitecaps in the troughs */
          PX(c, foam, x, yi - 1); PX(c, crest, x + 1, yi - 1);
        }
      }
    }
  }

  /* ---------------- backdrop: sky, far shore, sea ---------------- */
  function backdrop(c, lv, t, horizon) {
    c.imageSmoothingEnabled = false;
    var vw = lv.vw, vh = lv.vh, hz = lv.oy + horizon, n = night();
    grad(c, 0, hz, n ? SKY_N : SKY_D, vw);
    if (n) stars(c, t, hz, vw);
    var sx = Math.round(vw * 0.68), my = Math.round(Math.max(46, hz * 0.40));
    if (n) moon(c, sx, my, t); else sun(c, sx, my, t);
    /* billowing clouds: low near the horizon, higher wisps above */
    var span = vw + 200;
    for (var i = 0; i < 5; i++) {
      var cx = Math.round(((t * (2.4 + i * 0.9) + i * 211) % span) - 100);
      var cy = Math.round(hz * (i < 3 ? 0.30 + i * 0.16 : 0.12 + (i - 3) * 0.17));
      cloud(c, cx, cy, i % 2 ? 0.78 : 1.05, n, t);
    }
    /* two layers of islands: hazy far shore then darker near shore with palms */
    isle(c, Math.round(-10 + Math.sin(t * 0.3) * 0), hz, 150, n, true);
    isle(c, vw - 128, hz, 104, n, true);
    isle(c, 16, hz, 122, n, false);
    isle(c, vw - 108, hz, 86, n, false);
    /* circling gulls with animated wing beats */
    for (var g = 0; g < 4; g++) {
      var gx = (vw * 0.5 + Math.cos(t * (0.42 + g * 0.11) + g * 1.9) * (vw * 0.34)) | 0;
      var gy = Math.round(hz * 0.42 - 12 + Math.sin(t * (0.7 + g * 0.13) + g * 2.4) * 14 - g * 5);
      gull(c, gx, gy, (Math.floor(t * 5 + g * 1.4) % 4 + 4) % 4);
    }
    sea(c, t, hz, vh, vw, n, sx);
  }

  /* ---------------- floating cargo, baked once ---------------- */
  var SPR = {};
  function bake(name, w, h, fn) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g); SPR[name] = cv; return cv;
  }
  function sprite(kind) {
    if (SPR[kind]) return SPR[kind];
    if (kind === 'crate') return bake('crate', 46, 40, function (c) {
      /* iron-strapped driftwood salvage crate in 3/4 view */
      poly(c, [[2, 12], [10, 3], [43, 3], [43, 27], [34, 38], [2, 38]], INK);
      /* top face */
      poly(c, [[4, 12], [11, 5], [41, 5], [34, 12]], WOOD_HI);
      dith(c, WOOD, 8, 6, 28, 5, 5);
      R(c, 12, 5, 27, 1, BONE_LO); dith(c, WOOD_HI, 26, 8, 12, 3, 4);
      /* front face with plank seams and grain */
      R(c, 4, 12, 30, 25, WOOD);
      dith(c, WOOD_HI, 4, 12, 30, 8, 5);
      dith(c, WOOD_LO, 4, 27, 30, 10, 5);
      R(c, 4, 16, 30, 1, WOOD_DK); R(c, 4, 21, 30, 1, WOOD_DK); R(c, 4, 26, 30, 1, WOOD_DK); R(c, 4, 31, 30, 1, WOOD_DK);
      [[6, 14, 5], [14, 18, 6], [21, 23, 5], [8, 28, 4], [17, 33, 7], [25, 13, 4], [22, 18, 3]].forEach(function (q) { R(c, q[0], q[1], q[2], 1, WOOD_DK); });
      R(c, 5, 16, 28, 1, WOOD_HI); R(c, 5, 21, 28, 1, '#9a6438');
      /* right side face */
      poly(c, [[34, 12], [41, 5], [41, 26], [34, 37]], WOOD_LO);
      dith(c, WOOD_DK, 35, 8, 6, 26, 6);
      poly(c, [[34, 12], [41, 5], [41, 7], [34, 14]], WOOD_HI);
      R(c, 34, 12, 1, 25, WINK);
      /* iron straps with rivets wrapping the lid */
      [10, 26].forEach(function (bx) {
        R(c, bx, 12, 4, 25, STEEL_LO);
        R(c, bx, 12, 1, 25, STEEL);
        R(c, bx + 3, 12, 1, 25, STEEL_DK);
        dith(c, STEEL_HI, bx, 12, 2, 7, 5);
        R(c, bx, 5, 1, 7, STEEL); R(c, bx + 1, 5, 3, 7, STEEL_LO); R(c, bx + 3, 5, 1, 7, STEEL_DK);
        [14, 20, 26, 32].forEach(function (ry2) { R(c, bx + 1, ry2, 2, 2, STEEL_DK); R(c, bx + 1, ry2, 1, 1, STEEL_HI); });
      });
      /* brass corner brackets */
      [[4, 12], [30, 12], [4, 33], [30, 33]].forEach(function (p) { R(c, p[0], p[1], 4, 4, BRASS_DK); R(c, p[0], p[1], 3, 3, BRASS); R(c, p[0], p[1], 1, 1, BRASS_HI); });
      /* stencilled bone anchor */
      R(c, 19, 18, 2, 9, BONE_LO); R(c, 16, 20, 8, 2, BONE_LO); R(c, 17, 27, 6, 2, BONE_LO); R(c, 18, 29, 4, 1, BONE_LO);
      R(c, 18, 17, 4, 1, BONE); PX(c, BONE_HI, 19, 18);
      /* moss creeping up the wet corner */
      dith(c, '#4d6a3a', 4, 34, 24, 4, 5); dith(c, '#7a9a4a', 6, 35, 18, 2, 3); PX(c, '#9fbf5a', 8, 35); PX(c, '#9fbf5a', 21, 36);
      R(c, 4, 37, 30, 1, '#0b1a28');
    });
    if (kind === 'bomb') return bake('bomb', 38, 46, function (c) {
      /* explosive red powder keg with iron hoops, skull brand and a glint */
      poly(c, [[11, 6], [27, 6], [33, 14], [35, 27], [29, 44], [9, 44], [3, 27], [5, 14]], INK);
      poly(c, [[12, 8], [26, 8], [31, 15], [33, 27], [27, 42], [11, 42], [5, 27], [7, 15]], '#a82c24');
      /* lit left staves / shaded right staves */
      poly(c, [[12, 8], [15, 8], [12, 42], [11, 42], [5, 27], [7, 15]], '#c4483a');
      dith(c, '#e8705a', 7, 12, 6, 26, 5);
      poly(c, [[23, 8], [26, 8], [31, 15], [33, 27], [27, 42], [24, 42], [29, 27], [27, 15]], '#7a1f1c');
      dith(c, '#5a1512', 27, 16, 5, 22, 5);
      [13, 18, 23, 28].forEach(function (sx) { R(c, sx, 11, 1, 29, '#6e1a17'); });
      R(c, 13, 11, 4, 29, '#b23629'); PX(c, '#e8705a', 13, 15); PX(c, '#e8705a', 13, 17);
      /* wooden rim top */
      R(c, 10, 6, 18, 3, WINK); R(c, 11, 6, 16, 2, WOOD_HI); R(c, 12, 7, 14, 1, WOOD_LO); PX(c, BONE_LO, 12, 6);
      /* iron hoops */
      R(c, 5, 13, 28, 4, INK); R(c, 6, 14, 26, 2, STEEL_LO); R(c, 7, 14, 10, 1, STEEL); PX(c, STEEL_HI, 8, 14);
      [8, 14, 20, 26, 31].forEach(function (rx) { R(c, rx, 15, 1, 1, STEEL_DK); });
      R(c, 5, 33, 28, 5, INK); R(c, 5, 34, 28, 3, STEEL_LO); R(c, 6, 34, 11, 1, STEEL); PX(c, STEEL_HI, 7, 34);
      [8, 14, 20, 26, 31].forEach(function (rx) { R(c, rx, 35, 1, 2, STEEL_DK); });
      /* red brand band + skull */
      R(c, 8, 20, 22, 12, '#8f241d'); dith(c, '#6e1a17', 8, 20, 22, 12, 5); R(c, 9, 20, 20, 1, '#c4483a');
      R(c, 14, 21, 10, 8, BONE); R(c, 16, 28, 6, 3, BONE); R(c, 15, 23, 2, 2, WINK); R(c, 21, 23, 2, 2, WINK);
      R(c, 18, 26, 2, 3, WINK); R(c, 17, 26, 4, 1, BONE_LO);
      R(c, 14, 29, 2, 1, BONE_LO); R(c, 18, 29, 2, 1, BONE_LO); R(c, 22, 29, 2, 1, BONE_LO);
      /* glint highlight on the shoulder */
      dith(c, '#f2a07e', 7, 10, 7, 9, 3); R(c, 8, 11, 2, 1, BONE_HI); R(c, 11, 18, 1, 3, BONE_HI);
      /* brass fuse holder and wick */
      R(c, 15, 2, 8, 5, WINK); R(c, 16, 3, 6, 3, BRASS); R(c, 16, 3, 2, 3, BRASS_HI); R(c, 19, 4, 3, 2, BRASS_LO);
      R(c, 18, 0, 2, 3, WINK);
      /* wet dark base dither */
      dith(c, '#3d0f0d', 9, 41, 20, 2, 6); R(c, 9, 43, 20, 1, '#0b1a28');
    });
    return bake('bottle', 28, 48, function (c) {
      /* mossy corked bottle with a sealed chart roll inside */
      poly(c, [[10, 2], [18, 2], [18, 12], [24, 20], [24, 42], [21, 46], [7, 46], [4, 42], [4, 20], [10, 12]], INK);
      poly(c, [[11, 11], [17, 11], [22, 20], [22, 42], [20, 44], [8, 44], [6, 42], [6, 20]], '#3f7a66');
      R(c, 10, 3, 8, 10, '#3f7a66');
      dith(c, '#5fa98a', 7, 16, 9, 27, 5); dith(c, '#2e5a4a', 16, 18, 7, 26, 5);
      R(c, 10, 3, 2, 10, '#5fa98a'); dith(c, '#74b896', 10, 3, 1, 10, 8);
      /* cork + wax seal */
      R(c, 10, 1, 8, 4, '#b98a4e'); R(c, 10, 1, 8, 1, '#e0b878'); R(c, 11, 2, 1, 3, '#7a5328'); R(c, 15, 3, 2, 2, '#8a6534');
      R(c, 9, 5, 10, 3, '#a82c24'); R(c, 9, 5, 10, 1, '#e8705a'); R(c, 13, 6, 2, 2, '#7a1f1c'); PX(c, '#f7c8b8', 10, 5);
      /* rope wrap on the neck */
      R(c, 10, 9, 8, 2, BRASS_LO); R(c, 10, 9, 8, 1, BRASS); R(c, 13, 9, 1, 2, BRASS_DK); PX(c, BRASS_HI, 11, 9);
      /* rolled chart + ribbon inside the glass */
      R(c, 10, 23, 9, 16, BONE); R(c, 10, 23, 9, 1, BONE_HI); R(c, 11, 26, 7, 1, '#8a7a58'); R(c, 11, 29, 7, 1, '#8a7a58'); R(c, 11, 32, 5, 1, '#8a7a58');
      R(c, 10, 36, 9, 1, BONE_LO); R(c, 17, 23, 2, 16, BONE_LO); R(c, 13, 34, 3, 5, BRASS); R(c, 13, 34, 1, 5, BRASS_HI); R(c, 15, 34, 1, 5, BRASS_DK);
      /* glass shine + dither over the paper edges */
      R(c, 8, 21, 2, 20, '#b8e6c8'); R(c, 9, 18, 1, 4, '#b8e6c8'); R(c, 7, 26, 1, 9, '#74b896'); PX(c, BONE_HI, 8, 22); PX(c, BONE_HI, 8, 23);
      dith(c, '#5fa98a', 5, 23, 3, 17, 3); dith(c, '#5fa98a', 19, 23, 4, 17, 3);
      dith(c, '#74b896', 9, 13, 3, 5, 4);
      /* moss and barnacles */
      dith(c, '#6f9a3a', 5, 33, 6, 7, 5); R(c, 4, 38, 2, 2, '#8fbf4a'); R(c, 8, 30, 2, 1, '#8fbf4a'); R(c, 7, 36, 2, 2, '#8fbf4a'); dith(c, '#4d6a2a', 4, 39, 8, 5, 6);
      R(c, 19, 37, 2, 2, STEEL_HI); R(c, 19, 37, 1, 1, STEEL_LO); R(c, 17, 40, 2, 2, STEEL_HI); PX(c, WINK, 20, 39);
      R(c, 8, 45, 12, 1, '#0b1a28');
    });
  }

  /* ---------------- splash rings / impact ---------------- */
  function splash(c, x, y, k, big) {
    /* k in 0..1: expanding dithered crown, foam ring, falling droplets */
    var rx = 7 + k * (big ? 26 : 18), ry = 2 + k * (big ? 9 : 6);
    ellipseDash(c, x, y, rx, ry, WINK, 4, 1);
    ellipseDash(c, x, y, rx - 2, ry - 1, BONE, 9, 1);
    ellipseDash(c, x, y, Math.max(2, rx - 7), Math.max(1, ry - 2), BONE_HI, 10);
    ellipseDash(c, x, y + 2, rx + 3, ry + 1, '#8fa7bd', 5, 2);
    if (k < 0.62) {
      var q = k / 0.62, n = big ? 7 : 5;
      for (var i = 0; i < n; i++) {
        var u = (i / (n - 1)) * 2 - 1, ang = u * 0.95;
        var bx = x + Math.sin(ang) * (rx * 0.45);
        var by = y - Math.sin(q * Math.PI) * (big ? 26 : 18) * (1 - Math.abs(u) * 0.45);
        R(c, bx - 1, by - 3, 3, 6, WINK); R(c, bx - 1, by - 2, 1, 4, BONE_HI); R(c, bx + 1, by - 1, 1, 3, BONE_LO);
        PX(c, BONE_HI, bx, by - 4 - Math.round(Math.sin(Math.PI * q) * 3));
      }
      var cn = big ? 11 : 7;
      for (var d = 0; d < cn; d++) {
        var dn = (d / (cn - 1)) * 2 - 1;
        var dx = x + dn * rx * 0.85, dy = y - Math.sin(q * Math.PI) * (big ? 16 : 11) * (1 - Math.abs(dn) * 0.3) + q * 6;
        PX(c, d % 3 === 0 ? BONE : d % 3 === 1 ? BONE_HI : STEEL_HI, dx, dy);
        if (big) PX(c, BONE_LO, dx + 1, dy + 1);
      }
    } else {
      /* falling droplets after the crown breaks */
      var f = (k - 0.62) / 0.38, m = big ? 9 : 6;
      for (var j = 0; j < m; j++) {
        var a = (j / m) * 2 - 1;
        var px2 = x + a * rx * 1.05, py2 = y - (1 - f) * (big ? 14 : 9) + f * 8 + Math.sin(j * 2.1) * 2;
        PX(c, j % 2 ? BONE_HI : BONE, px2, py2);
      }
    }
  }

  /* ---------------- cargo in the water ---------------- */
  function drawFloat(c, f, t) {
    var img = sprite(f.kind), bob = Math.sin(t * 2.1 + f.ph), x = Math.round(f.x), y0 = Math.round(f.y + bob * 2.5);
    /* nearer cargo draws larger */
    var z = 0.8 + 0.55 * f.d, iw = Math.round(img.width * z), ih = Math.round(img.height * z);
    var hw = iw / 2, hh = ih / 2, i;
    var sink = f.hit ? Math.min(1, f.sink) : 0, y = y0 + Math.round(sink * 16);
    var vis = Math.max(1, Math.round((ih - 5) * (1 - sink * 0.72)));
    var wl = y - hh + vis;
    if (f.hit) {
      /* splinters fly, the wreckage goes under */
      var k = sink;
      for (i = 0; i < 12; i++) {
        var a = i / 12 * Math.PI * 2 + f.ph, d = 8 + k * 32;
        if (k < 1) {
          var sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * 0.55 - Math.sin(k * Math.PI) * 16 + k * 12;
          R(c, sx - 2, sy - 2, 5 - (i % 3), 5 - (i % 3), WINK);
          R(c, sx - 1, sy - 1, 4 - (i % 3), 3 - (i % 3), i % 3 === 0 ? BONE : i % 3 === 1 ? WOOD_HI : WOOD_LO);
        }
      }
      if (k >= 1) return;
    }
    /* dark dithered contact shadow hugging the waterline (no smooth blobs) */
    for (var ey = -4; ey <= 5; ey++) {
      var half = Math.round((hw + 7) * Math.sqrt(Math.max(0, 1 - (ey * ey) / 27)));
      for (var ex = -half; ex <= half; ex++) if (BAY[(wl + ey + ey + (f.ph | 0)) & 3][(x + ex) & 3] < 6) PX(c, '#07141f', x + ex, wl + ey);
    }
    /* idle ripple rings spreading from the hull */
    var rp = (t * 0.5 + f.ph) % 1;
    ellipseDash(c, x, wl + 1, hw * (0.85 + rp * 1.0), 3 + rp * 3.5, rp < 0.4 ? '#c1b08c' : rp < 0.72 ? STEEL_LO : '#3f4c70', 40 - Math.round(rp * 26), 1);
    /* cargo sprite, clipped to the waterline */
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, img.width, Math.max(1, Math.round(vis / z)), x - hw, y - hh, iw, vis);
    /* chunky foam collar at the waterline: ink seam, bone crest, bright core, spray */
    R(c, x - hw - 3, wl, iw + 6, 1, '#0a1a2b');
    for (i = -1; i <= 1; i++) {
      var fx = x + i * Math.round(hw * 0.8) + Math.round(Math.sin(t * 3 + i * 1.7 + f.ph) * 2);
      R(c, fx - 5, wl, 11, 2, BONE); R(c, fx - 3, wl, 6, 2, BONE_HI); R(c, fx - 7, wl + 1, 3, 1, STEEL_HI); R(c, fx + 5, wl + 1, 2, 1, STEEL_HI);
      if (Math.sin(t * 4 + i + f.ph) > 0.4) PX(c, BONE_HI, fx + (i ? 4 : -5), wl - 1);
    }
    for (i = 0; i < 4; i++) {
      var sw = Math.sin(t * 2.4 + i * 1.3 + f.ph);
      PX(c, sw > 0 ? BONE : STEEL_HI, x - hw + (i + 0.5) * (iw / 4) + sw * 2, wl + 2 + (i & 1));
    }
    if (!f.hit && f.kind === 'bomb') {
      /* sputtering fuse spark: 3-frame star with glow pixels */
      var fl = Math.floor(t * 12 + f.ph) % 3;
      var sx2 = x + 1, sy2 = y - hh - 2 - fl;
      dithDisc(c, '#f08a2b', sx2, sy2, 5, 4, fl);
      R(c, sx2 - 2, sy2 - 1, 5, 3, WINK); R(c, sx2 - 1, sy2 - 2, 3, 5, WINK);
      R(c, sx2 - 1, sy2 - 1, 3, 3, fl === 0 ? '#ffe7a6' : fl === 1 ? BRASS_HI : '#f08a2b'); PX(c, BONE_HI, sx2, sy2);
      PX(c, '#f08a2b', sx2 + 3 - fl, sy2 - 3 + fl); PX(c, BRASS_HI, sx2 - 4 + fl, sy2 - 1);
    }
    if (!f.hit) {
      /* travelling metal/glass glint: a 4-point star that pulses */
      var gph = (t * 0.9 + f.ph) % 2;
      if (gph < 0.22) {
        var gk = gph / 0.22, gx = x - hw + iw * 0.28, gy = y - hh + ih * 0.24;
        var gr = 1 + Math.round(Math.sin(gk * Math.PI) * 3);
        R(c, gx - gr, gy, gr * 2 + 1, 1, BONE_HI); R(c, gx, gy - gr, 1, gr * 2 + 1, BONE_HI); R(c, gx - 1, gy - 1, 3, 3, '#fffbe8');
      }
    }
  }

  /* ---------------- the sloop's bow: bulwark, deck and fittings ---------------- */
  function railY(x) { return 284 + Math.round(Math.pow((x - 200) / 300, 2) * 6); }
  function lantern(c, x, y, t) {
    /* warm hanging dock lantern with a dithered flicker pool */
    var fl = Math.sin(t * 9.1) * 0.5 + Math.sin(t * 13.7 + 1) * 0.5;
    /* timber lamp post from the cap rail up to the bracket, iron-banded */
    R(c, x - 3, y - 24, 7, 76, WINK); R(c, x - 2, y - 23, 5, 74, WOOD_LO); R(c, x - 2, y - 23, 2, 74, WOOD_HI); dith(c, WOOD_DK, x, y - 23, 3, 74, 5); dith(c, WOOD, x - 2, y - 20, 2, 30, 5);
    R(c, x - 4, y + 10, 9, 4, WINK); R(c, x - 3, y + 11, 7, 2, STEEL_LO); R(c, x - 3, y + 11, 3, 1, STEEL);
    R(c, x - 4, y + 30, 9, 4, WINK); R(c, x - 3, y + 31, 7, 2, STEEL_LO); R(c, x - 3, y + 31, 3, 1, STEEL);
    R(c, x - 2, y - 28, 5, 5, WINK); R(c, x - 1, y - 27, 3, 3, BRASS); PX(c, BRASS_HI, x - 1, y - 27);
    /* bracket arm + cap + frame */
    R(c, x, y - 26, 9, 3, WINK); R(c, x, y - 25, 8, 1, BRASS_LO); R(c, x, y - 25, 4, 1, BRASS); PX(c, BRASS_HI, x, y - 25);
    R(c, x + 5, y - 25, 2, 8, WINK); R(c, x + 6, y - 24, 1, 6, BRASS_LO);
    R(c, x - 5, y - 12, 13, 4, WINK); R(c, x - 4, y - 11, 11, 2, BRASS_LO); R(c, x - 3, y - 12, 7, 1, BRASS); PX(c, BRASS_HI, x - 2, y - 11);
    R(c, x - 6, y + 8, 15, 4, WINK); R(c, x - 5, y + 9, 13, 2, BRASS_DK); R(c, x - 4, y + 9, 6, 1, BRASS_LO);
    /* glass with dithered candle light */
    R(c, x - 4, y - 8, 11, 16, WINK);
    R(c, x - 3, y - 7, 9, 14, '#f2a14c');
    dith(c, '#ffd27a', x - 3, y - 7 + (fl > 0.4 ? 1 : 0), 9, 8, 6);
    R(c, x - 1, y - 3 + Math.round(fl), 3, 7, '#fff3cf'); R(c, x, y - 1 + Math.round(fl), 1, 4, BONE_HI);
    R(c, x - 3, y - 7, 1, 14, '#b86a2a'); R(c, x + 5, y - 7, 1, 14, '#7a3f18');
    /* dithered glow pool around the lantern */
    dithDisc(c, '#ffbe5a', x, y, 26 + Math.round(fl * 2), 4, Math.floor(t * 5) & 1);
    dithDisc(c, '#ffe7a6', x, y, 15 + Math.round(fl * 1.5), 5, Math.floor(t * 5) & 1);
  }
  function cleat(c, x, y) {
    /* brass horn cleat with ink outline */
    R(c, x - 8, y + 5, 17, 2, WINK); R(c, x - 6, y + 5, 13, 1, BRASS_LO); R(c, x - 4, y + 5, 5, 1, BRASS);
    R(c, x - 3, y + 1, 7, 5, WINK); R(c, x - 2, y + 2, 5, 3, BRASS); R(c, x - 2, y + 2, 2, 3, BRASS_HI); R(c, x + 1, y + 3, 2, 2, BRASS_LO);
    R(c, x - 9, y - 1, 19, 4, WINK); R(c, x - 8, y, 17, 2, BRASS); R(c, x - 8, y, 9, 1, BRASS_HI); R(c, x - 7, y - 1, 15, 1, WINK); PX(c, BRASS_HI, x - 8, y - 1);
    R(c, x - 8, y, 1, 2, BRASS_LO); R(c, x + 8, y, 1, 2, BRASS_DK); PX(c, BRASS_HI, x - 6, y);
  }
  function coil(c, x, y, r) {
    /* coiled hawser on the rail: dithered rope rings, ink outline, loose tail */
    var i;
    disc(c, x, y + 2, r + 2, Math.round(r * 0.55) + 2, WINK);
    disc(c, x, y, r, Math.round(r * 0.5), WINK);
    disc(c, x, y - 1, r - 1, Math.round(r * 0.5) - 1, BRASS_LO);
    for (i = 0; i < 3; i++) {
      var rr = r - 2 - i * Math.max(2, Math.round(r * 0.22));
      ellipseDash(c, x, y - 1 - i, rr, Math.max(1, Math.round(rr * 0.42)), i === 0 ? BONE_LO : i === 1 ? BRASS_HI : BRASS, 9, i);
      ellipseDash(c, x, y - 1 - i, Math.max(1, rr - 2), Math.max(1, Math.round(rr * 0.3)), BRASS_DK, 4, i + 1);
    }
    dith(c, BRASS_HI, x - r * 0.5, y - r * 0.5, r, 2, 5);
    disc(c, x, y - 5, Math.max(2, Math.round(r * 0.18)), 1, WINK);
    line(c, x + r - 2, y, x + r + 6, y + 5, WINK, 3); line(c, x + r - 2, y, x + r + 6, y + 5, BONE_LO, 1);
  }
  function bucket(c, x, y) {
    /* staved bait bucket with rope handle and a silver tail */
    disc(c, x + 2, y + 24, 16, 5, WINK);
    poly(c, [[x - 12, y - 8], [x + 12, y - 8], [x + 9, y + 16], [x - 9, y + 16]], WINK);
    poly(c, [[x - 10, y - 6], [x + 10, y - 6], [x + 8, y + 14], [x - 8, y + 14]], WOOD_LO);
    R(c, x - 10, y - 6, 6, 20, WOOD); dith(c, WOOD_HI, x - 9, y - 5, 3, 16, 6); dith(c, WOOD_DK, x + 3, y - 4, 6, 17, 5); R(c, x - 1, y - 6, 2, 20, WOOD_DK);
    R(c, x - 12, y - 2, 24, 3, WINK); R(c, x - 11, y - 1, 22, 1, STEEL_LO); R(c, x - 11, y - 1, 9, 1, STEEL);
    R(c, x - 10, y + 9, 21, 2, WINK); R(c, x - 9, y + 9, 19, 1, STEEL_LO); R(c, x - 9, y + 9, 8, 1, STEEL);
    /* rim + handle */
    R(c, x - 13, y - 10, 26, 4, WINK); R(c, x - 11, y - 9, 22, 2, BRASS_LO); R(c, x - 11, y - 9, 14, 1, BRASS_HI);
    ellipseDash(c, x, y - 14, 10, 6, WINK, 13); ellipseDash(c, x, y - 14, 9, 5, BONE_LO, 10, 1);
    /* fish tail poking out */
    R(c, x - 3, y - 14, 6, 5, WINK); R(c, x - 2, y - 13, 4, 4, STEEL); R(c, x - 2, y - 13, 2, 2, STEEL_HI); PX(c, WINK, x, y - 11);
  }
  function hatch(c, x, y) {
    /* deck hatch with iron-banded planks and ring pull */
    R(c, x - 2, y - 2, 112, 62, WINK);
    R(c, x, y, 108, 58, WOOD_DK);
    for (var i = 0; i < 6; i++) {
      var px = x + 4 + i * 17;
      R(c, px, y + 3, 13, 52, i % 2 ? WOOD_LO : '#523019');
      dith(c, WOOD, px + 1, y + 4, 11, 8, 5); dith(c, WOOD_DEEP, px + 1, y + 40, 11, 14, 5);
      R(c, px, y + 3, 1, 52, WINK);
      [[px + 3, y + 8], [px + 9, y + 46]].forEach(function (p) { R(c, p[0], p[1], 2, 2, STEEL_DK); PX(c, STEEL_HI, p[0], p[1]); });
    }
    /* two cross battens + iron straps */
    [y + 12, y + 36].forEach(function (by) { R(c, x + 2, by, 104, 10, WINK); R(c, x + 3, by + 1, 102, 8, WOOD); R(c, x + 3, by + 1, 102, 1, WOOD_HI); dith(c, WOOD_DK, x + 4, by + 5, 100, 4, 5); });
    [x + 18, x + 82].forEach(function (bx) { R(c, bx, y - 2, 8, 62, WINK); R(c, bx + 1, y - 1, 6, 60, STEEL_LO); R(c, bx + 1, y - 1, 2, 60, STEEL); dith(c, STEEL_HI, bx + 2, y, 2, 10, 5); [[bx + 3, y + 6], [bx + 3, y + 26], [bx + 3, y + 48]].forEach(function (p) { R(c, p[0], p[1], 2, 2, STEEL_DK); PX(c, STEEL_HI, p[0], p[1]); }); });
    /* brass ring pull */
    ellipseDash(c, x + 56, y + 28, 7, 5, WINK, 14); ellipseDash(c, x + 56, y + 28, 6, 4, BRASS, 11, 1); PX(c, BRASS_HI, x + 52, y + 25); R(c, x + 52, y + 21, 8, 3, WINK); R(c, x + 53, y + 22, 6, 1, BRASS_LO);
  }
  function barrel(c, x, y) {
    /* staved powder cask with iron hoops and dithered stave shading */
    var i;
    dith(c, WINK, x - 26, y + 28, 58, 8, 6);
    poly(c, [[x - 16, y - 24], [x + 16, y - 24], [x + 22, y], [x + 16, y + 28], [x - 16, y + 28], [x - 22, y]], WINK);
    poly(c, [[x - 14, y - 22], [x + 14, y - 22], [x + 19, y], [x + 14, y + 26], [x - 14, y + 26], [x - 19, y]], WOOD_LO);
    for (i = 0; i < 5; i++) {
      var sx = x - 14 + i * 7;
      R(c, sx, y - 22, 1, 48, WOOD_DEEP);
      if (i < 2) dith(c, WOOD, sx + 1, y - 20, 6, 44, 4);
      if (i > 2) dith(c, WOOD_DEEP, sx + 1, y - 16, 6, 40, 5);
    }
    R(c, x - 13, y - 21, 4, 42, WOOD_HI); dith(c, WOOD_HI, x - 12, y - 20, 4, 20, 5); PX(c, BONE_LO, x - 12, y - 19);
    [y - 13, y + 12].forEach(function (hy2, hi2) {
      R(c, x - 22 + (hi2 ? -1 : 0), hy2, 44 + (hi2 ? 2 : 0), 5, WINK);
      R(c, x - 20 + (hi2 ? -1 : 0), hy2 + 1, 40 + (hi2 ? 2 : 0), 3, STEEL_LO);
      R(c, x - 18 + (hi2 ? -1 : 0), hy2 + 1, 16, 1, STEEL); PX(c, STEEL_HI, x - 16, hy2 + 1);
      [x - 12, x - 2, x + 8, x + 14].forEach(function (rx) { R(c, rx, hy2 + 2, 2, 2, STEEL_DK); PX(c, STEEL_HI, rx, hy2 + 2); });
    });
    /* lid */
    disc(c, x, y - 24, 18, 6, WINK); disc(c, x, y - 24, 15, 4, WOOD_LO); dith(c, WOOD_HI, x - 10, y - 26, 16, 3, 5); R(c, x - 12, y - 25, 8, 1, WOOD_HI);
    disc(c, x, y - 24, 3, 1, WINK); PX(c, BRASS_HI, x, y - 24);
  }
  function deck(c, lv, t) {
    var l = -lv.ox, r = lv.vw - lv.ox, bot = lv.vh - lv.oy, x, y;
    var deckTop = 320;
    /* bulwark face between the curved cap rail and the deck: vertical grain, dither, ink seams */
    for (var wx = Math.floor(l / 18) * 18; wx < r; wx += 18) {
      var ry = railY(wx + 9), top = ry + 5, hgt = Math.max(4, deckTop - top);
      R(c, wx, top, 17, hgt, (Math.floor(wx / 18) & 1) ? WOOD_LO : '#54321d');
      dith(c, WOOD, wx + 1, top + 2, 15, Math.min(10, hgt), 4);
      dith(c, WOOD_DEEP, wx + 1, top + hgt - 8, 15, 8, 6);
      R(c, wx, top, 1, hgt, WINK);
      R(c, wx + 1, top, 3, 1, WOOD_HI);
      /* grain ticks + treenails */
      for (var gy = top + 4; gy < Math.min(deckTop - 3, top + hgt - 3); gy += 7) {
        R(c, wx + 4 + ((gy + wx) % 7), gy, 4 + ((gy + wx) % 5), 1, WOOD_DK);
        PX(c, WOOD_HI, wx + 2 + ((gy * 3) % 10), gy + 2);
      }
      if ((Math.floor(wx / 18) & 1) === 0) { R(c, wx + 8, top + 4, 2, 2, STEEL_DK); PX(c, STEEL_HI, wx + 8, top + 4); }
      R(c, wx + 12, top + hgt - 6, 2, 2, STEEL_DK); PX(c, STEEL_HI, wx + 12, top + hgt - 6);
    }
    /* shadow cast under the cap rail onto the bulwark */
    for (x = l; x < r; x += 2) {
      var sy = railY(x) + 5;
      R(c, x, sy, 2, 2, WINK); dith(c, WINK, x, sy + 2, 2, 3, 6, x);
    }
    /* inner scuppers + iron knees */
    for (x = Math.floor(l / 88) * 88 + 52; x < r; x += 88) {
      var ky = railY(x) + 10;
      R(c, x, ky, 9, Math.min(14, deckTop - ky), WINK);
      R(c, x + 1, ky + 1, 7, Math.min(12, deckTop - ky - 2), STEEL_DK);
      R(c, x + 1, ky + 1, 2, Math.min(12, deckTop - ky - 2), STEEL_LO);
      R(c, x + 3, ky + 5, 2, 2, WINK);
    }
    /* cap rail follows the sheer line: ink cap, lit brass-brown top, dithered side, ink shadow */
    for (x = l; x < r; x += 2) {
      var yy = railY(x);
      R(c, x, yy - 2, 2, 2, WINK);
      R(c, x, yy, 2, 1, '#d8a468');
      R(c, x, yy + 1, 2, 2, WOOD_HI);
      R(c, x, yy + 3, 2, 4, WOOD);
      if (((x / 2) & 1) === 0) R(c, x, yy + 5, 2, 1, WOOD_LO);
      dith(c, WOOD_LO, x, yy + 6, 2, 2, 7, (x >> 1) & 1);
      R(c, x, yy + 8, 2, 2, WINK);
    }
    /* grain runs along the cap rail + brass bolts */
    for (x = Math.floor(l / 12) * 12; x < r; x += 12) { PX(c, WOOD_LO, x, railY(x) + 1); PX(c, '#d8a468', x + 4, railY(x) + 3); }
    for (x = Math.floor(l / 44) * 44 + 22; x < r; x += 44) {
      var ny = railY(x) + 1;
      R(c, x, ny, 4, 4, WINK); R(c, x + 1, ny + 1, 2, 2, BRASS); PX(c, BRASS_HI, x + 1, ny + 1);
    }
    /* brass horn cleats on the rail */
    cleat(c, Math.round(l + 78) < 30 ? 70 : 70, railY(70) - 3);
    cleat(c, 318, railY(318) - 3);
    cleat(c, 414, railY(414) - 3);
    if (r > 80) cleat(c, Math.round(r - 36), railY(r - 36) - 3);
    /* rope coils and a hanging lantern at the bow */
    coil(c, 148, railY(148) - 3, 13);
    lantern(c, 350, railY(350) - 40, t);
    if (bot > deckTop) {
      /* deck planks below the bulwark */
      var off = 0;
      for (y = deckTop; y < bot; y += 16, off++) {
        R(c, l, y, r - l, 1, WINK);
        R(c, l, y + 1, r - l, 14, off % 2 ? WOOD : '#7d4a28');
        dith(c, WOOD_HI, l, y + 2, r - l, 5, 4);
        dith(c, WOOD_LO, l, y + 10, r - l, 5, 5);
        for (x = Math.floor(l / 96) * 96 + ((off & 1) ? 30 : 0); x < r; x += 96) {
          R(c, x, y + 1, 1, 15, WINK); R(c, x + 1, y + 1, 1, 15, WOOD_DK);
          R(c, x - 6, y + 7, 2, 2, WINK); PX(c, STEEL_HI, x - 6, y + 7);
          R(c, x + 7, y + 7, 2, 2, WINK); PX(c, STEEL_HI, x + 7, y + 7);
        }
      }
      /* shadow of the bulwark across the deck */
      dith(c, WINK, l, deckTop, r - l, 10, 7);
      /* deck fittings */
      barrel(c, 404, 382); barrel(c, 442, 404);
      coil(c, 78, 402, 20);
      hatch(c, 176, 370);
      bucket(c, 318, 400);
    }
  }

  /* ---------------- gunner, harpoon gun and spear ---------------- */
  function gun(c, ang, kick, loaded) {
    var cos = Math.cos(ang), sin = Math.sin(ang), px = PIVOT.x - cos * kick, py = PIVOT.y - sin * kick;
    function P(u, v) { return [px + cos * u - sin * v, py + sin * u + cos * v]; }
    function part(u0, u1, h0, h1, col) { poly(c, [P(u0, -h0), P(u1, -h1), P(u1, h1), P(u0, h0)], col); }
    /* post, yoke and brass collar with rope wrap */
    R(c, PIVOT.x - 10, PIVOT.y, 20, 38, WINK);
    R(c, PIVOT.x - 7, PIVOT.y + 1, 14, 36, STEEL_LO); R(c, PIVOT.x - 7, PIVOT.y + 1, 4, 36, STEEL); dith(c, STEEL_DK, PIVOT.x + 1, PIVOT.y + 2, 6, 34, 5);
    R(c, PIVOT.x - 6, PIVOT.y + 10, 12, 2, WINK); R(c, PIVOT.x - 6, PIVOT.y + 10, 12, 1, BONE_LO); R(c, PIVOT.x - 6, PIVOT.y + 15, 12, 2, WINK); R(c, PIVOT.x - 6, PIVOT.y + 15, 12, 1, BRASS_LO);
    R(c, PIVOT.x - 16, PIVOT.y + 32, 32, 8, WINK); R(c, PIVOT.x - 14, PIVOT.y + 33, 28, 5, BRASS_LO); R(c, PIVOT.x - 14, PIVOT.y + 33, 14, 2, BRASS); R(c, PIVOT.x - 14, PIVOT.y + 33, 5, 1, BRASS_HI);
    /* barrel: 4-tone brass with dithered bands, ink outline, rivets, steel reinforce rings */
    part(-22, BARREL + 3, 12, 10, WINK);
    part(-20, BARREL, 10, 8, BRASS);
    /* lit top facet / shaded belly facets */
    poly(c, [P(-20, -10), P(BARREL, -8), P(BARREL, -4), P(-20, -5)], BRASS_HI);
    dith(c, BRASS_HI, -16 + PIVOT.x, PIVOT.y - 8, 40, 5, 4);
    poly(c, [P(-20, 4), P(BARREL, 4), P(BARREL, 8), P(-20, 10)], BRASS_LO);
    dith(c, BRASS_DK, -14 + PIVOT.x, PIVOT.y + 5, 40, 5, 5);
    dith(c, BRASS_DK, -10 + PIVOT.x, PIVOT.y - 2, 36, 5, 4);
    /* rivet line along the barrel */
    for (var i = 0; i < 6; i++) { var rv = P(-12 + i * 8, -5); R(c, rv[0], rv[1], 2, 2, BRASS_DK); PX(c, BONE_HI, rv[0], rv[1]); }
    /* steel breech ring, mid band and muzzle ring */
    part(-10, -4, 11, 11, WINK); part(-9, -5, 10, 10, STEEL_LO); part(-9, -8, 10, 10, STEEL);
    part(14, 20, 10, 10, WINK); part(15, 19, 9, 9, STEEL_LO);
    part(BARREL - 6, BARREL + 3, 10, 10, WINK); part(BARREL - 5, BARREL + 2, 9, 9, STEEL); poly(c, [P(BARREL - 5, -9), P(BARREL + 2, -9), P(BARREL + 2, -5), P(BARREL - 5, -5)], STEEL_HI);
    /* rear brace + crank handle */
    line(c, P(-20, 0)[0], P(-20, 0)[1], P(-32, 9)[0], P(-32, 9)[1], WINK, 5);
    line(c, P(-22, 1)[0], P(-22, 1)[1], P(-31, 8)[0], P(-31, 8)[1], STEEL_LO, 2);
    disc(c, P(-32, 9)[0], P(-32, 9)[1], 5, 5, WINK); disc(c, P(-32, 9)[0], P(-32, 9)[1], 4, 4, WOOD_HI); disc(c, P(-32, 9)[0] - 1, P(-32, 9)[1] - 1, 2, 2, BONE); dith(c, WOOD_LO, P(-32, 9)[0] + 1, P(-32, 9)[1], 3, 3, 5);
    /* trunnion pin */
    disc(c, PIVOT.x, PIVOT.y, 8, 8, WINK); disc(c, PIVOT.x, PIVOT.y, 6, 6, STEEL); disc(c, PIVOT.x - 1, PIVOT.y - 1, 3, 3, STEEL_HI); disc(c, PIVOT.x, PIVOT.y, 2, 2, STEEL_LO); PX(c, WINK, PIVOT.x, PIVOT.y);
    if (loaded) spear(c, P(BARREL + 13, 0)[0], P(BARREL + 13, 0)[1], ang);
  }
  /* the harpoon head: (x, y) is its tip */
  function spear(c, x, y, ang) {
    var cos = Math.cos(ang), sin = Math.sin(ang);
    function P(u, v) { return [x + cos * u - sin * v, y + sin * u + cos * v]; }
    /* shaft with wood grain + rope lashing */
    poly(c, [P(-24, -4), P(-6, -4), P(-6, 4), P(-24, 4)], WINK);
    poly(c, [P(-23, -2), P(-7, -2), P(-7, 2), P(-23, 2)], WOOD_HI);
    poly(c, [P(-23, 1), P(-7, 1), P(-7, 2), P(-23, 2)], WOOD_LO);
    PX(c, WOOD, P(-16, -2)[0], P(-16, -2)[1]);
    [[-19, BONE_LO], [-17, BRASS], [-15, BONE_LO]].forEach(function (q) { var p = P(q[0], 0); R(c, p[0] - 1, p[1] - 3, 3, 6, WINK); R(c, p[0] - 1, p[1] - 2, 2, 4, q[1]); });
    /* iron head: ink silhouette then 4-tone steel facets with a bright edge */
    poly(c, [P(5, 0), P(-5, -10), P(-11, -9), P(-8, 0), P(-11, 9), P(-5, 10)], WINK);
    poly(c, [P(3, 0), P(-5, -8), P(-9, -7), P(-6, 0)], STEEL_HI);
    poly(c, [P(3, 0), P(-6, 0), P(-9, 7), P(-5, 8)], STEEL);
    dith(c, STEEL_LO, P(-2, 0)[0] - 3, P(-2, 0)[1] - 1, 5, 4, 5);
    PX(c, BONE_HI, P(2, -1)[0], P(2, -1)[1]);
  }

  function aimAt(x, y) { return Math.max(-1.35, Math.min(0.3, Math.atan2(y - PIVOT.y, x - PIVOT.x))); }

  function draw(c, s, t, lv) {
    c.imageSmoothingEnabled = false;
    s.items.forEach(function (f) { if (f.x > -30 && f.x < 520) drawFloat(c, f, t); });
    var h = s.harp, ang = aimAt(h ? h.x : s.rx, h ? h.y : s.ry);
    var mx = PIVOT.x + Math.cos(ang) * (BARREL + 4), my = PIVOT.y + Math.sin(ang) * (BARREL + 4);
    deck(c, lv, t);
    /* gunner: pirate captain sprite with a dithered contact shadow */
    var pir = window.Art && Art.pirate;
    var fr = pir && pir.right && pir.right[0];
    dithDisc(c, WINK, 61, 291, 20, 5, 1);
    dithDisc(c, WINK, 61, 291, 13, 7, 1);
    if (fr) {
      c.drawImage(fr, 0, 0, fr.width, fr.height, 36, 228, 48, 64);
      /* warm lantern edge light on the gunner's right side */
      dith(c, 'rgba(255,205,120,.30)', 71, 240, 10, 34, 3);
    }
    gun(c, ang, h && h.t < 0.16 ? (0.16 - h.t) * 50 : 0, !h);
    if (h) {
      var k = Math.min(1, h.t / 0.22), back = h.t > 0.34 ? Math.min(1, (h.t - 0.34) / 0.2) : 0;
      var u = k * (1 - back), hx = mx + (h.x - mx) * u, hy = my + (h.y - my) * u;
      var sag = 16 * Math.sin(u * Math.PI) * (back ? 1.6 : 0.6), px = mx, py = my;
      /* rope line: ink underlay then bone core with a dithered shadow side */
      for (var i = 1; i <= 16; i++) {
        var q = i / 16, nx = mx + (hx - mx) * q, ny = my + (hy - my) * q + Math.sin(q * Math.PI) * sag;
        line(c, px, py + 1, nx, ny + 1, WINK, 2); line(c, px, py, nx, ny, BONE, 1); if (i & 1) PX(c, BONE_LO, nx, ny + 1);
        px = nx; py = ny;
      }
      spear(c, hx, hy, Math.atan2(h.y - my, h.x - mx));
      /* muzzle blast: dithered gold star + smoke puffs */
      if (h.t < 0.2) {
        var gk = h.t / 0.2, gr = 5 + gk * 10;
        for (var p = 0; p < 8; p++) {
          var pa = ang + (p - 3.5) * 0.22, pd = 6 + gk * 22;
          disc(c, mx + Math.cos(pa) * pd, my + Math.sin(pa) * pd, Math.max(1, Math.round(5 - gk * 4)), Math.max(1, Math.round(5 - gk * 4)), p % 2 ? BONE_HI : '#ffd27a');
        }
        dithDisc(c, '#ffd27a', mx + Math.cos(ang) * gr, my + Math.sin(ang) * gr, Math.round(9 - gk * 5), 6, 1);
        R(c, mx + Math.cos(ang) * 5 - 2, my + Math.sin(ang) * 5 - 2, 5, 5, BONE_HI);
      }
      /* impact: splash rings for hits and misses, splinters for hits */
      if (h.done) {
        var ik = Math.min(1, (h.t - 0.22) / 0.36);
        splash(c, h.x, h.y + 2, ik, !!h.hit);
        if (!h.hit && ik < 0.7) {
          /* harpoon skips off the water: white spray fan + shaft glint */
          var e = ik / 0.7;
          for (var d = -3; d <= 3; d++) R(c, h.x + d * (3 + e * 9), h.y - Math.sin(e * Math.PI) * (24 - Math.abs(d) * 5), 3, 5, d % 2 ? BONE_HI : STEEL_HI);
          for (var a = 0; a < 14; a++) { var an = a / 14 * Math.PI * 2; PX(c, a % 2 ? BONE : BONE_HI, h.x + Math.cos(an) * (8 + e * 22), h.y + 4 + Math.sin(an) * (2 + e * 6)); }
        } else if (h.hit && ik < 0.5) {
          for (var b = 0; b < 6; b++) { var ba = -Math.PI + b / 6 * Math.PI; R(c, h.x + Math.cos(ba) * 10, h.y - 4 + Math.sin(ba) * 8, 2, 2, b % 2 ? BONE_HI : BRASS_HI); }
        }
      }
    }
    /* reticle */
    if (s.phase === 'play') {
      var rx = Math.round(s.rx), ry = Math.round(s.ry), g = 14 + Math.round(Math.sin(t * 6));
      ellipseDash(c, rx, ry, g + 2, g + 2, WINK, 4, 1);
      ellipseDash(c, rx, ry, g + 1, g + 1, BRASS_LO, 3, 2);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        R(c, rx + q[0] * g - (q[0] > 0 ? 7 : 0) - 1, ry + q[1] * g - 2, 9, 4, WINK); R(c, rx + q[0] * g - 2, ry + q[1] * g - (q[1] > 0 ? 7 : 0) - 1, 4, 9, WINK);
        R(c, rx + q[0] * g - (q[0] > 0 ? 7 : 0), ry + q[1] * g - 1, 7, 2, BRASS); R(c, rx + q[0] * g - 1, ry + q[1] * g - (q[1] > 0 ? 7 : 0), 2, 7, BRASS);
        PX(c, BONE_HI, rx + q[0] * g - (q[0] > 0 ? 6 : 0), ry + q[1] * g - 1);
      });
      R(c, rx - 3, ry - 3, 6, 6, WINK); R(c, rx - 2, ry - 2, 4, 4, BONE); R(c, rx - 1, ry - 1, 2, 2, BRASS_HI); PX(c, WINK, rx, ry);
    }
  }

  window.Harpoon = { backdrop: backdrop, draw: draw };
})();
