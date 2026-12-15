/* Keg Lords — 3-layer modular 3/4 raster ship renderer.
   Layer 1 (hull):      assets/ships/hull-<sloop|brigantine|galleon|skeleton-sloop|skeleton-galleon|ghost>.png  192x144 master cell, waterline pivot (96,130)
   Layer 2 (equipment): assets/ships/{wheel,capstan,cannon}-<set>.png                                         28x28 station pieces (wheel aft, capstan midships, cannon forward)
   Layer 3 (sails):     assets/ships/sail-<set>-billow-0..2.png (52x60), sail-<set>-furled.png (52x24), figurehead-<set>.png (trimmed 16..19x18..20 quantized bow piece)
   Sets: sailor, sovereign, kraken, ashen-dragon, vault-13-pioneer, angels-share.
   Every layer is placed on the locked master pivot, so hull / gear / sails never jitter between frames. */
(function () {
  'use strict';
  var BASE = 'assets/ships/';
  var MASTER_W = 192, MASTER_H = 144, PIVOT_X = 96, PIVOT_Y = 130;
  var SET_KEYS = ['sailor', 'sovereign', 'kraken', 'ashen-dragon', 'vault-13-pioneer', 'angels-share'];
  var HULL_KEYS = ['sloop', 'brigantine', 'galleon', 'skeleton-sloop', 'skeleton-galleon', 'ghost'];
  /* station table in master-cell coordinates: sails = [mastX, yardY, scale], wheel/capstan/cannon = bottom-centre anchor,
     fig = stem contact point (bottom-right corner of the bow-left-facing figurehead art), crew = feet centre of the helmsman */
  var LAYOUT = {
    sloop: { sails: [[98, 48, 0.92]], fig: [51, 114], crew: [151, 101], wheel: [137, 103], capstan: [110, 109], cannon: [63, 105] },
    brigantine: { sails: [[114, 47, 0.95], [73, 58, 0.8]], fig: [48, 116], crew: [162, 98], wheel: [153, 101], capstan: [94, 112], cannon: [62, 109] },
    galleon: { sails: [[127, 52, 0.82], [107, 53, 0.98], [69, 63, 0.86]], fig: [31, 113], crew: [172, 96], wheel: [163, 97], capstan: [127, 104], cannon: [82, 111] }
  };
  LAYOUT['skeleton-sloop'] = { sails: [[99, 48, 0.92]], fig: [51, 114], crew: [151, 101], wheel: [137, 103], capstan: [110, 109], cannon: [63, 105] };
  LAYOUT['skeleton-galleon'] = { sails: LAYOUT.galleon.sails, fig: [31, 113], crew: [172, 96], wheel: [163, 97], capstan: [127, 104], cannon: [82, 111] };
  LAYOUT.ghost = { sails: LAYOUT.galleon.sails, fig: [31, 113], crew: [172, 96], wheel: [163, 97], capstan: [127, 104], cannon: [82, 111] };

  var SPR = {};
  function load(name) {
    if (Object.prototype.hasOwnProperty.call(SPR, name)) return SPR[name];
    if (typeof Image === 'undefined') { SPR[name] = null; return null; }
    var im = new Image();
    im.onload = function () { im._ok = true; };
    im.onerror = function () { im._ok = false; };
    im.src = BASE + name + '.png';
    SPR[name] = im;
    return im;
  }
  function img(name) { var im = load(name); return im && im._ok && im.naturalWidth ? im : null; }
  function preload() {
    HULL_KEYS.forEach(function (h) { load('hull-' + h); });
    SET_KEYS.forEach(function (s) {
      load('wheel-' + s); load('capstan-' + s); load('cannon-' + s); load('figurehead-' + s);
      load('sail-' + s + '-furled');
      for (var f = 0; f < 3; f++) load('sail-' + s + '-billow-' + f);
    });
  }
  function frame(t) { var n = Math.floor((t || 0) * 4); return ((n % 3) + 3) % 3; }

  /* ---------------- palette / ramp swaps for equipped hull liveries ---------------- */
  function hex(h) { h = String(h || '#a9743f').replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mulc(a, f) { return [Math.min(255, a[0] * f), Math.min(255, a[1] * f), Math.min(255, a[2] * f)]; }
  var RECOLOR = { 2: 1, 3: 1, 4: 1, 6: 1, 7: 1 };   /* crimson, ghostly teal, ashen char, krakenbone, emberforge */
  var RECACHE = {};
  function hullImage(hullName, liv) {
    var base = img('hull-' + hullName);
    if (!base) return null;
    if (!RECOLOR[liv] || !window.Art || !Art.LIVERIES) return base;
    var key = hullName + ':' + liv;
    if (RECACHE[key] !== undefined) return RECACHE[key];
    var L = Art.LIVERIES[liv] || Art.LIVERIES[0];
    var cv = document.createElement('canvas'); cv.width = MASTER_W; cv.height = MASTER_H;
    var c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(base, 0, 0, MASTER_W, MASTER_H);
    var id = c.getImageData(0, 0, MASTER_W, MASTER_H), d = id.data;
    var hullC = hex(L.hull), trimC = hex(L.trim || '#f4d58d');
    var darkC = mulc(hullC, 0.48), litC = mixc(hullC, trimC, 0.42);
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      /* only warm timber pixels are remapped: water spray, lanterns, glass and rope keep their own colour */
      if (!(r - b > 12 && r >= g - 8 && g >= b - 6)) continue;
      var lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 20) continue;
      var t = Math.max(0, Math.min(1, (lum - 32) / 142));
      var col = t < 0.5 ? mixc(darkC, hullC, t / 0.5) : mixc(hullC, litC, (t - 0.5) / 0.5);
      if (lum > 168) col = mixc(col, trimC, 0.5);
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
    }
    c.putImageData(id, 0, 0);
    RECACHE[key] = cv;
    return cv;
  }

  /* ---------------- cosmetics -> raster set slug ---------------- */
  function setForSpec(spec, opt) {
    if (opt && opt.set) return opt.set;
    spec = spec || {};
    var liv = (opt && opt.livery !== undefined) ? (opt.livery | 0) : (spec.livery | 0);
    var w = String(spec.wheel || ''), c = String(spec.capstan || ''), g = String(spec.cannon || '');
    var f = String(spec.figurehead || ''), m = String(spec.motif || ''), e = String(spec.emblem || '');
    if (w === 'vault' || c === 'vault' || g === 'vault' || m === 'vault') return 'vault-13-pioneer';
    if (w === 'still' || c === 'still' || g === 'still' || m === 'still' || f === 'stag') return 'angels-share';
    if (g === 'ember' || w === 'ember' || c === 'ember' || f === 'dragon' || m === 'ember' || liv === 4 || liv === 7) return 'ashen-dragon';
    if (g === 'obsidian' || g === 'ghost' || g === 'bone' || w === 'obsidian' || w === 'ghost' || c === 'ghost' || c === 'bone' || m === 'kraken' || liv === 3 || liv === 5 || liv === 6 || liv === 9) return 'kraken';
    if (w === 'gilded' || c === 'gilded' || c === 'brass' || g === 'gilded' || f === 'mermaid' || e === 'sun' || e === 'goldkey' || m === 'gilded' || liv === 1 || liv === 8) return 'sovereign';
    if (liv === 2) return 'ashen-dragon';
    return 'sailor';
  }
  function hullForSpec(spec, opt) {
    if (opt && opt.hull) return opt.hull;
    if (spec && spec.hullKey) return spec.hullKey;
    var klass = (spec && (spec.klass || spec['class'])) || 'sloop';
    if (klass !== 'brigantine' && klass !== 'galleon') klass = 'sloop';
    var liv = (opt && opt.livery !== undefined) ? (opt.livery | 0) : ((spec && spec.livery) | 0);
    if (liv === 5 || liv === 9) return 'ghost';
    return klass;
  }

  /* Station layers arrive in master-cell coordinates (0..192, 0..144); the context origin is the waterline
     pivot (96,130), so shift by -PIVOT before drawing or every layer lands 96 right / 130 low. */
  function layer(ctx, name, dx, dy, dw, dh) {
    var im = img(name);
    if (!im) return false;
    ctx.drawImage(im, Math.round(dx - PIVOT_X), Math.round(dy - PIVOT_Y), Math.round(dw), Math.round(dh));
    return true;
  }

  /* Draw the assembled 3-layer ship with its waterline pivot at (x, y) in the current canvas transform. */
  function draw(ctx, spec, x, y, scale, opt) {
    opt = opt || {}; spec = spec || {};
    scale = scale || 1;
    var liv = opt.livery !== undefined ? (opt.livery | 0) : (spec.livery | 0);
    var hullKey = hullForSpec(spec, opt);
    var setKey = setForSpec(spec, opt);
    if (SET_KEYS.indexOf(setKey) < 0) setKey = 'sailor';
    var lay = LAYOUT[hullKey] || LAYOUT.sloop;
    var hull = hullImage(hullKey, liv);
    if (!hull) return false;
    var moored = opt.mode === 'moored';
    var fr = ((opt.frame | 0) % 3 + 3) % 3;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opt.alpha !== undefined) ctx.globalAlpha = opt.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale * (opt.flip ? -1 : 1), scale);
    /* 1. HULL */
    ctx.drawImage(hull, -PIVOT_X, -PIVOT_Y, MASTER_W, MASTER_H);
    /* 1b. HELMSMAN: deck captain at true vessel proportion, feet planted on the stern deck; drawn before
       the equipment layer so the wheel rim overlaps his forward arm and the bulwark hides his lower legs. */
    if (opt.crew && window.Costume && Costume.deckCaptain) {
      var crewIm = Costume.deckCaptain(opt.crew);
      var cr = lay.crew || [151, 101];
      if (crewIm) ctx.drawImage(crewIm, Math.round(cr[0] - 7 - PIVOT_X), Math.round(cr[1] - crewIm.height - PIVOT_Y), crewIm.width, crewIm.height);
    }
    /* 2. EQUIPMENT: cannon forward, capstan midships, wheel aft */
    layer(ctx, 'cannon-' + setKey, lay.cannon[0] - 14, lay.cannon[1] - 27, 28, 28);
    layer(ctx, 'capstan-' + setKey, lay.capstan[0] - 14, lay.capstan[1] - 27, 28, 28);
    layer(ctx, 'wheel-' + setKey, lay.wheel[0] - 14, lay.wheel[1] - 27, 28, 28);
    /* 3. SAILS + FIGUREHEAD: natural-size quantized bow piece hung from the stem beneath the bowsprit,
       anchored by its bottom-right corner at lay.fig so the carved bust leans forward with the prow. */
    var fig = img('figurehead-' + setKey);
    if (fig) layer(ctx, 'figurehead-' + setKey, lay.fig[0] - fig.naturalWidth, lay.fig[1] - fig.naturalHeight, fig.naturalWidth, fig.naturalHeight);
    for (var i = 0; i < lay.sails.length; i++) {
      var s = lay.sails[i], sc = s[2];
      if (moored) {
        layer(ctx, 'sail-' + setKey + '-furled', s[0] - 26 * sc, s[1] + 2 * sc, 52 * sc, 24 * sc);
      } else {
        layer(ctx, 'sail-' + setKey + '-billow-' + fr, s[0] - 26 * sc, s[1] - 2 * sc, 52 * sc, 60 * sc);
      }
    }
    ctx.restore();
    return true;
  }

  /* Draw an NPC / enemy hull directly by hull key (skeleton-sloop, skeleton-galleon, ghost ...) */
  function drawHull(ctx, hullKey, setKey, x, y, scale, opt) {
    opt = opt || {};
    var o = { hull: hullKey, set: setKey, mode: opt.mode || 'sail', frame: opt.frame || 0, flip: !!opt.flip, alpha: opt.alpha, livery: 0 };
    return draw(ctx, { livery: 0 }, x, y, scale, o);
  }

  /* Flat GBA open-ocean backdrop shared by Watch Voyage, Hide HUD and 3/4 encounters.
     Returns the horizon line so callers can hang clouds and foes on it. */
  function seaScene(ctx, t, o) {
    o = o || {};
    var W = o.w || 480, H = o.h || 320, hor = o.horizon !== undefined ? o.horizon : 84;
    var sky, sea;
    if (o.storm === 'ember') { sky = ['#2a0f0a', '#4a1a0a', '#7a2a0c', '#a8480f']; sea = ['#2a1008', '#230d06', '#1b0a04', '#140702']; }
    else if (o.storm === 'fleet') { sky = ['#10182a', '#1c2744', '#2c3a64', '#44558a']; sea = ['#12303f', '#0f2834', '#0c202b', '#091822']; }
    else if (o.storm === 'storm' || o.storm === 'fog' || o.night) { sky = ['#16212b', '#22303c', '#33465a', '#4d6580']; sea = ['#12303f', '#0f2834', '#0c202b', '#091822']; }
    else if (o.dark) { sky = ['#1a2634', '#263a4c', '#355268', '#4d6e84']; sea = ['#14384a', '#10303f', '#0c2634', '#091c28']; }
    else { sky = ['#2f6f95', '#3f88ad', '#57a0c0', '#7ab9d0']; sea = ['#1d6784', '#1a5a74', '#154c63', '#113e52']; }
    var sb = hor / sky.length;
    for (var i = 0; i < sky.length; i++) { ctx.fillStyle = sky[i]; ctx.fillRect(0, Math.round(i * sb), W, Math.ceil(sb) + 1); }
    /* sun / moon: flat 2-tone disc on the horizon */
    if (o.night) {
      for (var st = 0; st < 26; st++) { ctx.fillStyle = st % 4 ? '#cfe0ff' : '#ffffff'; ctx.fillRect((st * 97 + 31) % W, (st * 53 + 11) % Math.max(1, hor - 8), 1, 1); }
      ctx.fillStyle = '#e8f0ff'; ctx.fillRect(Math.round(W * 0.78), Math.round(hor * 0.26), 12, 12);
      ctx.fillStyle = '#b8c8e0'; ctx.fillRect(Math.round(W * 0.78) + 3, Math.round(hor * 0.26) + 4, 4, 4);
    } else if (!o.storm) {
      var sx = Math.round(W * 0.82), sy = Math.round(hor * 0.34);
      ctx.fillStyle = '#f9d976'; ctx.fillRect(sx, sy, 14, 14); ctx.fillRect(sx - 2, sy + 2, 18, 10); ctx.fillRect(sx + 2, sy - 2, 10, 18);
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(sx + 2, sy + 1, 6, 6);
    }
    /* two flat cloud banks */
    var cl = o.night ? '#3a4a66' : '#cfe6f0';
    function cloud(cx, cy, w) {
      ctx.fillStyle = cl; ctx.fillRect(cx, cy, w, 5); ctx.fillRect(cx + 6, cy - 4, Math.round(w * 0.5), 4); ctx.fillRect(cx + Math.round(w * 0.45), cy - 2, Math.round(w * 0.4), 2);
      ctx.fillStyle = o.night ? '#4a5c7c' : '#eef7fb'; ctx.fillRect(cx + 2, cy, w - 6, 1);
    }
    cloud(((t * 4 + 30) % (W + 160)) - 120, Math.round(hor * 0.26), 62);
    cloud(((t * 2.5 + 280) % (W + 140)) - 100, Math.round(hor * 0.5), 44);
    /* sea bands from the horizon down */
    var sbh = (H - hor) / sea.length;
    for (var j = 0; j < sea.length; j++) { ctx.fillStyle = sea[j]; ctx.fillRect(0, Math.round(hor + j * sbh), W, Math.ceil(sbh) + 1); }
    /* horizon glint + rolling wave dashes (nearest-pixel, deterministic drift) */
    ctx.fillStyle = o.night ? 'rgba(160,190,230,.28)' : 'rgba(226,247,255,.38)';
    ctx.fillRect(0, hor, W, 1);
    for (var r = 0; r < 7; r++) {
      var wy = Math.round(hor + 10 + r * ((H - hor - 14) / 7));
      var step = 30 + r * 9, off = Math.floor((t * (5 + r * 2.2)) % step);
      ctx.fillStyle = r % 2 ? 'rgba(150,222,240,.42)' : 'rgba(10,48,66,.42)';
      for (var x2 = -step + off; x2 < W; x2 += step) ctx.fillRect(x2 + ((r * 7) % 11), wy + ((r * 5) % 3), Math.max(6, step - 16), 2);
      if (r === 1 || r === 3) {
        ctx.fillStyle = 'rgba(233,251,255,.5)';
        for (var x3 = -step + off + step / 2; x3 < W; x3 += step) ctx.fillRect(x3 + r * 3, wy - 3, 5, 1);
      }
    }
    return hor;
  }

  /* three-pixel gulls drifting across the sky */
  function gulls(ctx, t, hor, W) {
    W = W || 480;
    for (var i = 0; i < 3; i++) {
      var gx = ((t * (7 + i * 3) + i * 160) % (W + 80)) - 40;
      var gy = Math.max(8, hor * 0.45) + i * 13 + Math.sin(t * 1.7 + i) * 4;
      var fl = Math.sin(t * 7 + i) > 0 ? 1 : -1;
      ctx.fillStyle = '#f4ecd8';
      ctx.fillRect(Math.round(gx), Math.round(gy), 3, 1);
      ctx.fillRect(Math.round(gx) - 2, Math.round(gy) - fl, 2, 1);
      ctx.fillRect(Math.round(gx) + 3, Math.round(gy) - fl, 2, 1);
    }
  }

  preload();
  window.ShipRaster = {
    MASTER_W: MASTER_W, MASTER_H: MASTER_H, PIVOT_X: PIVOT_X, PIVOT_Y: PIVOT_Y,
    SET_KEYS: SET_KEYS, HULL_KEYS: HULL_KEYS, LAYOUT: LAYOUT,
    preload: preload, frame: frame, setForSpec: setForSpec, hullForSpec: hullForSpec,
    draw: draw, drawHull: drawHull, seaScene: seaScene, gulls: gulls, img: img
  };
})();
