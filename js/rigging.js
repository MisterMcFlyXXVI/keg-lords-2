/* Keg Lords — ocean chop, bow wake, masts, ratlines, crow's nest and per-class sails for the Behind-the-Helm deck view,
   the Naval SOS backdrop and (chop only) the Sea Chart. Flat pixel rects, 4-tone ramps, dither, 1px dark outlines. */
(function () {
  'use strict';
  var HZ = 118;
  var SEA4 = ['#0b2a3a', '#145066', '#1f7a8c', '#5ec4cf'];
  var SEA_FROST = ['#0e293d', '#18425e', '#296482', '#6fb6d6'];
  function R(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); }

  /* layered perspective chop: nine troughs, each wider and taller toward the camera */
  var LAYERS = [[122, 0.30, 1, 7], [129, 0.22, 1, 9], [138, 0.17, 2, 11], [149, 0.13, 2, 14], [163, 0.10, 2, 17], [180, 0.075, 3, 22], [201, 0.06, 3, 28], [230, 0.045, 4, 36], [268, 0.035, 4, 48]];
  function chop(c, t, cam, frost) {
    var pal = frost ? SEA_FROST : SEA4;
    cam = cam || 0;
    for (var k = 0; k < LAYERS.length; k++) {
      var L = LAYERS[k], y0 = L[0], f = L[1], amp = L[2], sp = 0.6 + k * 0.28, step = 2 + (k >> 1);
      for (var x = -4; x < 484; x += step) {
        var ph = (x + cam * (0.2 + k * 0.05)) * f + t * sp + k * 1.7;
        var s = Math.sin(ph), s2 = Math.sin(ph * 0.5 + k);
        var yy = y0 + Math.round(s * amp * 0.9 + s2 * amp * 0.5);
        /* trough: a dark lip with a dithered mid band under it */
        R(c, pal[0], x, yy, step, 1);
        if (((x >> 1) + k) & 1) R(c, pal[1], x, yy + 1, step, 1);
        else R(c, pal[2], x, yy + 1, step, 1);
        if (k > 2 && ((x + yy) & 1)) R(c, pal[1], x, yy + 2, step, 1);
        /* breaking crest: foam on the peaks */
        if (s > 0.8) {
          R(c, '#e8fbff', x, yy - 1, step, 1);
          if (k > 3) { R(c, '#9fd8e6', x - 1, yy, step + 2, 1); if (s > 0.94) R(c, '#ffffff', x, yy - 2, 1, 1); }
        } else if (s > 0.62 && k > 1) R(c, pal[3], x, yy - 1, step, 1);
      }
    }
  }

  /* foam V trailing back along both sides of the hull, plus thrown spray */
  function wake(c, t, cam) {
    cam = cam || 0;
    for (var side = -1; side <= 1; side += 2) {
      for (var i = 0; i < 16; i++) {
        var f = (i / 16 + t * 0.55) % 1;
        var x = 240 + cam + side * (16 + f * 150);
        var y = 190 + f * 40;
        var w = 3 + Math.round(f * 12);
        R(c, f < 0.5 ? '#ffffff' : '#c9eef7', x - (side < 0 ? w : 0), y, w, 1);
        if (f > 0.35) R(c, '#6fb6d6', x - (side < 0 ? w : 0) + side * 2, y + 1, Math.max(1, w - 3), 1);
        if (i % 3 === 0) { R(c, '#e8fbff', x + side * (4 + f * 8), y - 3 - Math.round(Math.sin(t * 6 + i) * 2 + 2), 2, 2); }
      }
    }
  }

  /* ---------------------------------------------------------- masts */
  var WOOD = ['#1f140d', '#3d2412', '#5c3a21', '#8a5a30', '#b27a3c'];
  function mastShaft(c, x, y0, y1, w) {
    R(c, WOOD[0], x - 1, y0, w + 2, y1 - y0);
    R(c, WOOD[2], x, y0, w, y1 - y0);
    R(c, WOOD[1], x + w - 2, y0, 2, y1 - y0);
    R(c, WOOD[3], x, y0, 2, y1 - y0);
    for (var y = y0 + 3; y < y1; y += 5) { R(c, WOOD[1], x + 1 + ((y >> 2) & 1), y, 2, 1); R(c, WOOD[4], x, y + 2, 1, 1); }
  }
  function nest(c, x, y) {
    R(c, WOOD[0], x - 17, y, 35, 13);
    for (var i = 0; i < 8; i++) { R(c, i & 1 ? WOOD[2] : WOOD[3], x - 16 + i * 4, y + 1, 3, 11); }
    R(c, WOOD[1], x - 16, y + 7, 33, 1);
    R(c, '#7a7a88', x - 16, y + 3, 33, 1); R(c, '#7a7a88', x - 14, y + 10, 29, 1);
    R(c, WOOD[0], x - 19, y - 2, 39, 3); R(c, WOOD[3], x - 18, y - 1, 37, 1);
    for (var p = -16; p <= 16; p += 8) R(c, WOOD[0], x + p - 1, y - 7, 3, 6);
    R(c, WOOD[0], x - 17, y - 8, 35, 2); R(c, WOOD[2], x - 16, y - 7, 33, 1);
  }
  function ratlines(c, x, yTop, yBot, spread) {
    for (var s = -1; s <= 1; s += 2) {
      var xt = x + s * 8, xb = x + s * spread;
      for (var i = 0; i <= 52; i++) { var f = i / 52; R(c, WOOD[0], xt + (xb - xt) * f, yTop + (yBot - yTop) * f, 2, 1); }
      /* rungs */
      for (var r = 1; r < 12; r++) {
        var f2 = r / 12, rx = xt + (xb - xt) * f2, ry = yTop + (yBot - yTop) * f2, rw = Math.round(Math.abs(xb - xt) * 0.0 + 6 + f2 * 10);
        R(c, '#c9b99a', rx - (s < 0 ? 0 : rw), ry, rw, 1);
        R(c, WOOD[1], rx - (s < 0 ? 0 : rw), ry + 1, rw, 1);
      }
    }
  }
  function stays(c, x, yTop) {
    var tgt = [[x - 190, 140], [x + 190, 140], [x - 100, 108], [x + 100, 108]];
    tgt.forEach(function (tg) { for (var i = 0; i <= 60; i++) { var f = i / 60; R(c, WOOD[0], x + (tg[0] - x) * f, yTop + (tg[1] - yTop) * f, 1, 1); if (i % 12 === 6) R(c, '#c9b99a', x + (tg[0] - x) * f, yTop + (tg[1] - yTop) * f, 2, 2); } });
  }

  /* a smaller sail on a fore/mizzen mast, in the equipped livery */
  function miniSail(c, t, x, y, w, h, L, em, k, ph) {
    var bob = Math.round(Math.sin(t * 1.3 + ph) * 1);
    y += bob;
    var hh = Math.round(h * k);
    R(c, WOOD[0], x - w / 2 - 3, y - 2, w + 6, 4); R(c, WOOD[3], x - w / 2 - 2, y - 1, w + 4, 2);   /* yardarm */
    R(c, WOOD[0], x - w / 2 - 1, y + 2, w + 2, hh + 1);
    R(c, L.sail, x - w / 2, y + 2, w, hh);
    R(c, L.shade, x - w / 2, y + 2 + Math.round(hh * 0.55), w, Math.round(hh * 0.45));
    for (var yy = 0; yy < hh; yy += 2) for (var xx = 0; xx < w; xx += 2) if (((xx + yy) >> 1) & 1) R(c, L.shade, x - w / 2 + xx, y + 2 + yy, 1, 1);
    R(c, L.trim, x - w / 2, y + 2 + hh - 3, w, 2);
    for (var n = 0; n < w; n += 6) R(c, WOOD[0], x - w / 2 + n + 1, y + 2 + hh, 3, 1);        /* notched hem */
    if (em && hh > 14) { R(c, L.trim, x - 4, y + 2 + Math.round(hh * 0.3), 8, 8); R(c, L.shade, x - 3, y + 3 + Math.round(hh * 0.3), 6, 6); R(c, L.trim, x - 1, y + 4 + Math.round(hh * 0.3), 2, 4); }
  }

  var anim = { k: 1 };
  var KS = [0.16, 0.62, 1];
  function level(o) {
    if (o && o.sailLevel != null) return o.sailLevel;
    var g = window.Game && Game.g; return g && g.sloop && g.sloop.sail != null ? g.sloop.sail : 2;
  }
  function sailK(o, dt) {
    var tk = KS[Math.max(0, Math.min(2, level(o)))];
    anim.k += (tk - anim.k) * Math.min(1, (dt || 0.016) * 3);
    return anim.k;
  }

  function klass() { try { return (window.Cosmetics && Cosmetics.cos().ship.klass) || 'sloop'; } catch (e) { return 'sloop'; } }

  /* everything between the deck and the main sail: masts first (behind), then the crow's nest and rigging */
  var last = 0;
  function masts(c, t, o) {
    var dt = Math.min(0.1, Math.max(0, t - last)); last = t;
    var k = sailK(o, dt);
    var cam = (o && o.cam) || 0, cx = 240 + cam * 0.7;
    var L = (o && o.livery) || { sail: '#fdf6e3', shade: '#d9cbb0', trim: '#f4d58d' };
    var em = o && o.spec && o.spec.emblem && o.spec.emblem !== 'none';
    var kl = (o && o.spec && o.spec.klass) || klass();
    /* distant masts stand on the foredeck: smaller, hazier */
    if (kl === 'galleon' || kl === 'brigantine') {
      mastShaft(c, cx - 62 - 2, 92, 196, 4);
      miniSail(c, t, cx - 62, 98, 48, 52, L, em, k, 1.3);
    }
    if (kl === 'galleon') {
      mastShaft(c, cx + 64 - 2, 96, 196, 4);
      miniSail(c, t, cx + 64, 102, 44, 46, L, em, k, 2.6);
    }
    stays(c, cx, 74);
    mastShaft(c, cx - 5, 8, 240, 10);
    ratlines(c, cx, 86, 246, 112);
    nest(c, cx, 70);
    /* gold truck + pennant at the very top */
    R(c, WOOD[0], cx - 3, 0, 6, 4); R(c, '#e0a93a', cx - 2, 1, 4, 2);
    var fl = Math.round(Math.sin(t * 7) * 1);
    R(c, '#14100c', cx + 3, 3, 14, 5); R(c, L.trim, cx + 3, 4, 13 + fl, 3);
  }

  /* the main sail gets raised/lowered; px.js calls this in place of its plain drawImage */
  function drawSailImg(c, img, x, y, o) {
    var k = anim.k, w = img.width, h = img.height, yard = 10;
    c.drawImage(img, 0, 0, w, yard, x, y, w, yard);
    var bodyH = Math.max(6, Math.round((h - yard) * k));
    c.drawImage(img, 0, yard, w, h - yard, x, y + yard, w, bodyH);
    if (k < 0.4) {                       /* brailed up: a rolled bundle of canvas lashed under the yard */
      var L = (o && o.livery) || { sail: '#fdf6e3', shade: '#d9cbb0' };
      for (var i = 0; i < w - 60; i += 3) { R(c, i & 3 ? L.sail : L.shade, x + 30 + i, y + yard + bodyH, 3, 5); }
      R(c, '#141824', x + 30, y + yard + bodyH + 5, w - 60, 1);
      for (var q = 0; q < 9; q++) R(c, '#c9b99a', x + 40 + q * 56, y + yard + bodyH, 3, 6);
    }
  }

  window.Rigging = { chop: chop, wake: wake, masts: masts, drawSailImg: drawSailImg, sailK: sailK, level: level, SEA4: SEA4 };
})();
