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
  /* where the bulwarks actually are on a given screen row (sampled from the baked deck) */
  var edge = {};
  function deckEdges(y, cam) {
    var D = window.Px && Px.DECK; if (!D || !D.img) return [150, 330];
    var key = y;
    if (!edge[key]) {
      try {
        var iy = y - D.y0, w = D.img.width, d = D.img.getContext('2d').getImageData(0, iy, w, 1).data, lo = -1, hi = -1;
        for (var x = 0; x < w; x++) if (d[x * 4 + 3] > 128) { if (lo < 0) lo = x; hi = x; }
        edge[key] = [lo - 32, hi - 32];
      } catch (e) { edge[key] = [150, 330]; }
    }
    return edge[key];
  }
  /* shrouds: a rope ladder up each side from the rail to the crow's nest, rungs tied between two rope lines */
  function rope(c, x0, y0, x1, y1, col) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (var i = 0; i <= n; i++) R(c, col, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 2, 1); }
  function ratlines(c, x, yTop, yBot, cam) {
    var e = deckEdges(yBot, cam);
    for (var s = -1; s <= 1; s += 2) {
      var rail = s < 0 ? e[0] + 7 : e[1] - 7, inner = rail - s * 14;
      var xt0 = x + s * 7, xt1 = x + s * 14;
      rope(c, xt1, yTop, rail, yBot, WOOD[0]);          /* outer shroud */
      rope(c, xt0, yTop, inner, yBot, WOOD[0]);         /* inner shroud */
      for (var r = 1; r < 14; r++) {                    /* rungs, spaced evenly down the slant */
        var f = r / 14, ya = yTop + (yBot - yTop) * f, xa = xt0 + (inner - xt0) * f, xb = xt1 + (rail - xt1) * f;
        R(c, '#c9b99a', Math.min(xa, xb), ya, Math.abs(xb - xa), 1);
        R(c, WOOD[1], Math.min(xa, xb), ya + 1, Math.abs(xb - xa), 1);
      }
      /* deadeyes where the shrouds meet the rail */
      R(c, WOOD[0], rail - 2, yBot - 1, 6, 5); R(c, WOOD[3], rail - 1, yBot, 4, 3);
      R(c, WOOD[0], inner - 2, yBot - 1, 6, 5); R(c, WOOD[3], inner - 1, yBot, 4, 3);
    }
  }
  /* mast partner at the deck: a boot of planking, a belaying-pin rail and a coil of rope */
  function mastFoot(c, x, y) {
    R(c, WOOD[0], x - 14, y - 6, 28, 12); R(c, WOOD[2], x - 13, y - 5, 26, 10); R(c, WOOD[3], x - 13, y - 5, 26, 2); R(c, WOOD[1], x - 13, y + 3, 26, 2);
    R(c, '#7a7a88', x - 13, y - 1, 26, 1);
    for (var i = -10; i <= 10; i += 5) { R(c, WOOD[0], x + i - 1, y - 9, 3, 4); R(c, '#e8dcc0', x + i, y - 9, 1, 2); }
    for (var k = 0; k < 3; k++) { R(c, WOOD[0], x + 15 + k, y - 1 + k, 12 - k * 2, 3); R(c, '#c9b99a', x + 16 + k, y + k, 10 - k * 2, 1); }
  }

  /* a square sail hung from a yard on the foremast / spritsail (seen from astern, so a flat canvas panel) */
  function squareSail(c, t, x, y, w, h, L, em, k, ph) {
    var bob = Math.round(Math.sin(t * 1.3 + ph)), body = Math.round(h * k);
    y += bob;
    /* the yard: a spar with a lit top edge and trim caps on the arms, not a bare dark bar */
    R(c, WOOD[0], x - w / 2 - 4, y - 3, w + 8, 5);
    R(c, WOOD[2], x - w / 2 - 3, y - 2, w + 6, 2);
    R(c, WOOD[3], x - w / 2 - 3, y - 2, w + 6, 1);
    R(c, WOOD[1], x - w / 2 - 3, y + 1, w + 6, 1);
    R(c, L.trim, x - w / 2 - 5, y - 3, 3, 4); R(c, L.trim, x + w / 2 + 2, y - 3, 3, 4);
    if (k < 0.3) {                                       /* brailed up to the yard */
      R(c, WOOD[0], x - w / 2 + 2, y + 3, w - 4, 7);
      for (var i = 0; i < w - 6; i += 3) R(c, i & 3 ? L.sail : L.shade, x - w / 2 + 3 + i, y + 4, 3, 5);
      for (var q = 8; q < w - 4; q += 22) R(c, '#c9b99a', x - w / 2 + q, y + 3, 2, 7);
      return;
    }
    R(c, WOOD[0], x - w / 2, y + 3, w, body + 1);
    R(c, L.sail, x - w / 2 + 1, y + 3, w - 2, body - 1);
    for (var yy = 0; yy < body; yy++) {
      if (yy > body * 0.45) for (var xx = 0; xx < w - 2; xx += 2) if (((xx >> 1) + yy) & 1) R(c, L.shade, x - w / 2 + 1 + xx, y + 3 + yy, 1, 1);
      if (yy % 12 === 11) R(c, L.shade, x - w / 2 + 1, y + 3 + yy, w - 2, 1);
    }
    for (var s2 = 1; s2 < 5; s2++) R(c, L.shade, x - w / 2 + Math.round(w * s2 / 5), y + 3, 1, body - 1);
    R(c, L.trim, x - w / 2 + 1, y + 3 + body - 4, w - 2, 2);
    for (var n = 0; n < w - 8; n += 12) { R(c, '#14100c', x - w / 2 + 5 + n, y + 3 + body - 1, 5, 2); }   /* notched hem */
    if (em && body > 20) { var ey = y + 3 + Math.round(body * 0.3); R(c, WOOD[0], x - 7, ey - 1, 14, 14); R(c, L.trim, x - 6, ey, 12, 12); R(c, L.shade, x - 4, ey + 2, 8, 8); R(c, L.trim, x - 1, ey + 3, 2, 6); }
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

  /* everything between the deck and the main sail: foremast sails far ahead, then the main mast with its rigging */
  var last = 0;
  function masts(c, t, o) {
    var dt = Math.min(0.1, Math.max(0, t - last)); last = t;
    var k = sailK(o, dt);
    var cam = (o && o.cam) || 0, cx = 240 + cam * 0.7;
    var L = (o && o.livery) || { sail: '#fdf6e3', shade: '#d9cbb0', trim: '#f4d58d' };
    var em = o && o.spec && o.spec.emblem && o.spec.emblem !== 'none';
    var kl = (o && o.spec && o.spec.klass) || klass();
    /* the foremast stands on the foredeck, dead ahead on the centreline; the main mast hides its shaft, so only its sails show */
    if (kl === 'galleon' || kl === 'brigantine') {
      mastShaft(c, cx - 3, 82, 194, 6);
      squareSail(c, t, cx, 90, kl === 'galleon' ? 176 : 150, 58, L, em, k, 1.3);
    }
    if (kl === 'galleon') squareSail(c, t, cx, 166, 78, 22, L, false, k, 2.2);      /* spritsail under the bowsprit */
    /* main mast: planted in a boot on the deck, climbing past the crow's nest into the sail */
    mastShaft(c, cx - 6, 8, 236, 12);
    ratlines(c, cx, 84, 262, cam);
    nest(c, cx, 68);
    mastFoot(c, cx, 238);
    R(c, WOOD[0], cx - 4, 0, 8, 4); R(c, '#e0a93a', cx - 3, 1, 6, 2);
    var fl = Math.round(Math.sin(t * 7));
    R(c, '#14100c', cx + 4, 3, 16, 6); R(c, L.trim, cx + 4, 4, 15 + fl, 4);
  }

  /* the main sail gets raised/lowered; px.js calls this in place of its plain drawImage */
  function drawSailImg(c, img, x, y, o) {
    var k = anim.k, w = img.width, h = img.height, yard = 10;
    c.drawImage(img, 0, 0, w, yard, x, y, w, yard);
    if (k < 0.3) {                       /* furled: a rolled bundle of canvas lashed along the yard */
      var L = (o && o.livery) || { sail: '#fdf6e3', shade: '#d9cbb0' };
      R(c, WOOD[0], x + 70, y + yard - 1, w - 140, 11);
      for (var i = 0; i < w - 148; i += 4) { R(c, (i >> 2) & 1 ? L.sail : L.shade, x + 74 + i, y + yard, 4, 9); }
      R(c, L.shade, x + 74, y + yard + 6, w - 148, 3);
      for (var q = 0; q < 8; q++) { R(c, WOOD[0], x + 96 + q * 52, y + yard - 1, 4, 11); R(c, '#c9b99a', x + 97 + q * 52, y + yard, 2, 9); }
      return;
    }
    var bodyH = Math.max(6, Math.round((h - yard) * k));
    c.drawImage(img, 0, yard, w, h - yard, x, y + yard, w, bodyH);
  }

  window.Rigging = { chop: chop, wake: wake, masts: masts, drawSailImg: drawSailImg, sailK: sailK, level: level, SEA4: SEA4 };
})();
