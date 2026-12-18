/* Keg Lords — 3-layer modular 3/4 raster ship renderer.
   Layer 1 (hull):      assets/ships/hull-<sloop|brigantine|galleon|skeleton-sloop|skeleton-galleon|ghost>.png  192x144 master cell, waterline pivot (96,130)
   Layer 2 (equipment): assets/ships/{wheel,capstan,cannon}-<set>.png                                         28x28 station pieces (helm wheel aft, capstan midships, one deck gun per hull gun station)
   Layer 3 (sails):     assets/ships/sail-<set>-billow-0..2.png (52x60), sail-<set>-furled.png (52x24), figurehead-<set>.png (trimmed 16..19x18..20 quantized bow piece)
   Sets: 6 classic (sailor, sovereign, kraken, ashen-dragon, vault-13-pioneer, angels-share) plus 18 themed sets
   (castaway-bilge-rat .. sunken-sorrow) whose hulls slice per class as hull-<set>-<sloop|brigantine|galleon>.png.
   v163: every part resolves its OWN raster set from its own cosmetic slot (a gilded wheel never repaints the sails),
   and every hull carries its own verified anchor table and scale factors. Horizontal flip mirrors the whole cell
   through the waterline pivot, so anchors, facing and the bow figurehead rake mirror in lockstep. */
(function () {
  'use strict';
  var BASE = 'assets/ships/';
  var MASTER_W = 192, MASTER_H = 144, PIVOT_X = 96, PIVOT_Y = 130;
  var SET_KEYS = ['sailor', 'sovereign', 'kraken', 'ashen-dragon', 'vault-13-pioneer', 'angels-share'];
  var NEW_SET_KEYS = [
    'castaway-bilge-rat', 'grand-admiral', 'trade-syndicate', 'anglers-guild', 'ruffian-sea-dog', 'crimson-sea-dog',
    'treasure-guild', 'skull-order', 'ocean-crawler', 'parrot', 'wailing-barnacle', 'forsaken-ashes',
    'bone-crusher', 'reapers-bones', 'dark-adventurer', 'gilded-phoenix', 'pirate-legend', 'sunken-sorrow'
  ];
  var HULL_KEYS = ['sloop', 'brigantine', 'galleon', 'skeleton-sloop', 'skeleton-galleon', 'ghost'];
  function validNewSet(s) { return NEW_SET_KEYS.indexOf(s) >= 0 ? s : null; }

  /* Per-hull geometry, verified against the 192x144 master cells (bow left when unflipped, waterline pivot 96,130):
     bounds    alpha bbox [x0,y0,x1,y1] of the hull art (used for the waterline / wake seat)
     waterline [x0,x1,y] hull footprint at the waterline (used for the contact shadow and foam wash)
     scale     explicit scale factors for every layer: gear (wheel/capstan), cannon (deck guns), sail, fig (bow piece), crew
     world     painting-space cell scale for the moored island diorama (matches the intro harbor sloop proportions)
     sails     [mastX, yardY, scale] per mast
     wheel / capstan   bottom-centre contact anchor where the fitting's wooden base meets the deck
     cannons   one bottom-centre deck anchor per gun station painted on the hull (forward gun + midship gun);
               the "cannon" key mirrors the first gun for the single-station ShipRaster.station() lookup
     fig       stem contact point (bottom-right corner of the bow-left-facing figurehead art; leans with the prow),
     crew      feet centre of the helmsman on the quarterdeck planks, inward of the stern rail. */
  /* v165 shipboard proportions: the raster helmsman renders at 0.38x (48x64 -> 18x24) behind the wheel,
     and the quantized bow ornament at 0.45x (55% smaller) sits on the prow stem directly below the bowsprit.
     v168 deck equipment: the 28x28 station pieces draw at deck scale (0.68x wheel/capstan, 0.62x guns) so each
     one sits on the planks, and the cannon layer repeats once per deck gun painted on the hull art. */
  var CREW_SCALE = 0.38, FIG_SCALE = 0.45, GEAR_SCALE = 0.68, CANNON_SCALE = 0.62;
  var LAYOUT = {
    sloop: {
      hull: 'sloop', bounds: [25, 22, 166, 137], waterline: [51, 135, 132],
      scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.74,
      sails: [[98, 48, 0.92]], fig: [46, 116], crew: [132, 108],
      wheel: [137, 104], capstan: [106, 115], cannon: [82, 112], cannons: [[82, 112], [98, 122]]
    },
    brigantine: {
      hull: 'brigantine', bounds: [17, 20, 174, 137], waterline: [46, 141, 132],
      scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.82,
      sails: [[114, 47, 0.95], [73, 58, 0.8]], fig: [48, 120], crew: [146, 106],
      wheel: [150, 102], capstan: [64, 115], cannon: [91, 111], cannons: [[91, 111], [97, 122]]
    },
    galleon: {
      hull: 'galleon', bounds: [9, 10, 182, 137], waterline: [42, 148, 132],
      scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.92,
      sails: [[127, 52, 0.82], [107, 53, 0.98], [69, 63, 0.86]], fig: [36, 118], crew: [158, 106],
      wheel: [162, 102], capstan: [86, 113], cannon: [101, 114], cannons: [[101, 114], [118, 111]]
    }
  };
  LAYOUT['skeleton-sloop'] = {
    hull: 'skeleton-sloop', bounds: [24, 23, 166, 137], waterline: [51, 135, 132],
    scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.74,
    sails: [[99, 48, 0.92]], fig: [46, 116], crew: [132, 108],
    wheel: [137, 104], capstan: [106, 115], cannon: [82, 112], cannons: [[82, 112], [98, 122]]
  };
  LAYOUT['skeleton-galleon'] = {
    hull: 'skeleton-galleon', bounds: [9, 10, 183, 137], waterline: [42, 148, 132],
    scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.92,
    sails: LAYOUT.galleon.sails, fig: [36, 118], crew: [158, 106],
    wheel: [162, 102], capstan: [86, 113], cannon: [101, 114], cannons: [[101, 114], [118, 111]]
  };
  LAYOUT.ghost = {
    hull: 'ghost', bounds: [8, 10, 183, 137], waterline: [42, 148, 132],
    scale: { gear: GEAR_SCALE, cannon: CANNON_SCALE, sail: 1, fig: FIG_SCALE, crew: CREW_SCALE }, world: 0.92,
    sails: LAYOUT.galleon.sails, fig: [36, 118], crew: [158, 106],
    wheel: [162, 102], capstan: [86, 113], cannon: [101, 114], cannons: [[101, 114], [118, 111]]
  };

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
  var RECOLOR = { 2: 1, 3: 1, 4: 1, 6: 1, 7: 1, 8: 1, 9: 1 };   /* crimson, ghostly teal, ashen char, krakenbone, emberforge, admiral gilt, moonwake spectre */
  var RECACHE = {};
  function hullImage(hullName, liv, hullSet) {
    /* v167: a themed hull set resolves its own per-class raster (lazy-loaded on first draw) */
    if (hullSet) {
      var hs = img('hull-' + hullSet + '-' + hullName);
      return (hs && hs.naturalWidth) ? hs : null;
    }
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

  /* ---------------- cosmetics -> per-part raster sets ----------------
     Each equipment slot maps to the raster set that holds that fitting's art; sail cloth comes from the
     motif/emblem/livery and the bow piece from the figurehead slot. Unset or plain parts fall back to the
     hull livery's theme set, so a themed hull still gets matching fittings when every slot is stock. */
  var PART_SET = {
    wheel: { oak: null, brass: 'sovereign', bone: 'kraken', obsidian: 'kraken', ghost: 'kraken', ember: 'ashen-dragon', gilded: 'sovereign', still: 'angels-share', vault: 'vault-13-pioneer' },
    capstan: { oak: null, iron: null, brass: 'sovereign', bone: 'kraken', ghost: 'kraken', ember: 'ashen-dragon', still: 'angels-share', vault: 'vault-13-pioneer' },
    cannon: { iron: null, brass: 'sovereign', coral: 'sovereign', obsidian: 'kraken', ghost: 'kraken', ember: 'ashen-dragon', gilded: 'sovereign', bone: 'kraken', still: 'angels-share', vault: 'vault-13-pioneer' },
    figurehead: {
      none: null, mermaid: 'sovereign', dragon: 'ashen-dragon', dragonfang: 'ashen-dragon', phoenixwing: 'ashen-dragon',
      skull: 'kraken', skullx: 'kraken', tentacle: 'kraken', crab: 'kraken', obsidian: 'kraken', eye: 'kraken',
      atom: 'vault-13-pioneer', stag: 'angels-share', lion: 'sovereign', goldkey: 'sovereign',
      anchor: 'sailor', parrot: 'sailor', compassstar: 'kraken'
    },
    motif: {
      none: null, bone: 'kraken', kraken: 'kraken', spectral: 'kraken', ember: 'ashen-dragon', gilded: 'sovereign',
      parrot: 'sailor', compass: 'kraken', still: 'angels-share', vault: 'vault-13-pioneer',
      hoard1: 'sovereign', hoard2: 'sovereign', hoard3: 'sovereign', hoard4: 'sovereign',
      souls1: 'kraken', souls2: 'kraken', souls3: 'kraken', souls4: 'kraken',
      merchant1: 'sovereign', merchant2: 'sovereign', merchant3: 'sovereign', merchant4: 'sovereign',
      anglers1: 'sovereign', anglers2: 'sovereign', anglers3: 'sovereign', anglers4: 'sovereign'
    },
    emblem: {
      none: null, skull: 'kraken', cutlass: 'sailor', kraken: 'kraken', sun: 'sovereign', still: 'angels-share',
      atom: 'vault-13-pioneer', crown: 'sovereign', anchor: 'sailor', parrot: 'sailor', phoenix: 'ashen-dragon',
      lion: 'sovereign', goldkey: 'sovereign', skullx: 'kraken', tentacle: 'kraken', crab: 'kraken',
      dragonfang: 'ashen-dragon', phoenixwing: 'ashen-dragon', obsidian: 'kraken', eye: 'kraken', compassstar: 'kraken'
    }
  };
  function validSet(s) { return (SET_KEYS.indexOf(s) >= 0 || NEW_SET_KEYS.indexOf(s) >= 0) ? s : null; }
  function themeForLivery(spec, opt) {
    if (opt && validSet(opt.theme)) return opt.theme;
    spec = spec || {};
    var liv = (opt && opt.livery !== undefined) ? (opt.livery | 0) : (spec.livery | 0);
    var L = (window.Art && Art.LIVERIES && Art.LIVERIES[liv]) || null;
    var name = String((L && L.name) || '').toUpperCase();
    if (/VAULT/.test(name)) return 'vault-13-pioneer';
    if (/ANGEL|DISTILL|BARRELHOUSE/.test(name)) return 'angels-share';
    if (/ASHEN|CRIMSON|EMBER|SEA DOG|PHOENIX/.test(name)) return 'ashen-dragon';
    if (/KRAKEN|GHOST|SPECTRE|ABYSSAL|OBSIDIAN|ATHENA|DARK ADVENTURER/.test(name)) return 'kraken';
    if (/SOVEREIGN|ADMIRAL|GILDED|GILT|ROYAL|RELIC/.test(name)) return 'sovereign';
    if (liv === 2 || liv === 4 || liv === 7) return 'ashen-dragon';
    if (liv === 3 || liv === 5 || liv === 6 || liv === 9) return 'kraken';
    if (liv === 1 || liv === 8) return 'sovereign';
    return 'sailor';
  }
  function pickSet(kind, val) {
    var v = String(val === undefined || val === null ? '' : val).toLowerCase();
    if (!v || v === 'none') return null;
    var m = PART_SET[kind];
    if (m && Object.prototype.hasOwnProperty.call(m, v)) return validSet(m[v]);
    return null;
  }
  function setsForSpec(spec, opt) {
    spec = spec || {}; opt = opt || {};
    var hull = hullForSpec(spec, opt);
    if (opt.set) {
      var forced = validSet(opt.set) || 'sailor';
      return { hull: hull, hullSet: null, wheel: forced, capstan: forced, cannon: forced, sails: forced, figurehead: forced, theme: forced };
    }
    var theme = themeForLivery(spec, opt);
    var themeName = validSet(theme) ? theme : 'sailor';
    var parts = opt.parts || {};
    /* v167: explicit themed-set slots win per layer; unset layers fall back to the legacy theme rules */
    var hullSet = validNewSet(spec.hullSet) || validNewSet(parts.hull);
    var wheelOv = validNewSet(spec.wheelSet) || validNewSet(parts.wheel);
    var capOv = validNewSet(spec.capSet) || validNewSet(parts.cap);
    var cannonOv = validNewSet(spec.cannonSet) || validNewSet(parts.cannon);
    var sailOv = validNewSet(spec.sailSet) || validNewSet(parts.sails);
    var figOv = validNewSet(spec.figSet) || validNewSet(parts.figurehead);
    /* an equipped themed hull set becomes the default for every unset themed slot */
    var baseSet = hullSet || themeName;
    var wheel = wheelOv || pickSet('wheel', spec.wheel) || baseSet;
    var capstan = capOv || pickSet('capstan', spec.capstan) || baseSet;
    var cannon = cannonOv || pickSet('cannon', spec.cannon) || baseSet;
    var motifSet = pickSet('motif', spec.motif);
    var emblemSet = pickSet('emblem', spec.emblem);
    var sails = sailOv || motifSet || emblemSet || baseSet;
    var figSet = figOv || pickSet('figurehead', spec.figurehead) || sails;
    var out = { hull: hull, hullSet: hullSet, wheel: wheel, capstan: capstan, cannon: cannon, sails: sails, figurehead: figSet, theme: themeName };
    if (opt.parts) {
      ['wheel', 'capstan', 'cannon', 'sails', 'figurehead'].forEach(function (k) {
        var ov = validSet(opt.parts[k]);
        if (ov) out[k] = ov;
      });
    }
    return out;
  }
  /* the legacy single-set view (the sail + bow theme) */
  function setForSpec(spec, opt) { return setsForSpec(spec, opt).sails; }
  function hullForSpec(spec, opt) {
    if (opt && opt.hull) return opt.hull;
    if (spec && spec.hullKey) return spec.hullKey;
    var klass = (spec && (spec.klass || spec['class'])) || 'sloop';
    if (klass !== 'brigantine' && klass !== 'galleon') klass = 'sloop';
    /* a themed hull set ships sloop/brigantine/galleon art only, so it always rides its class hull */
    if (spec && validNewSet(spec.hullSet)) return klass;
    var liv = (opt && opt.livery !== undefined) ? (opt.livery | 0) : ((spec && spec.livery) | 0);
    if (liv === 5) return 'ghost';
    return klass;
  }
  /* Master-cell station after an optional horizontal flip (mirrors about the cell centre; pivot stays 96,130). */
  function station(hullKey, key, flip, index) {
    var lay = LAYOUT[hullKey] || LAYOUT.sloop;
    var p;
    if (key === 'sail') { var s = lay.sails[index || 0] || lay.sails[0]; p = [s[0], s[1]]; }
    else p = lay[key] || [PIVOT_X, PIVOT_Y];
    return { x: flip ? MASTER_W - p[0] : p[0], y: p[1] };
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
    var sets = setsForSpec(spec, opt);
    var hullKey = sets.hull;
    var lay = LAYOUT[hullKey] || LAYOUT.sloop;
    var ps = lay.scale || { gear: 1, sail: 1, fig: 1, crew: 1 };
    var hull = hullImage(hullKey, liv, sets.hullSet);
    if (!hull) return false;
    var moored = opt.mode === 'moored';
    var fr = ((opt.frame | 0) % 3 + 3) % 3;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opt.alpha !== undefined) ctx.globalAlpha = opt.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale * (opt.flip ? -1 : 1), scale);
    if (opt.pitch) ctx.rotate(opt.pitch);
    /* 1. HULL */
    ctx.drawImage(hull, -PIVOT_X, -PIVOT_Y, MASTER_W, MASTER_H);
    /* 1b. HELMSMAN: raster captain at true shipboard scale (0.38x of 48x64 = 18x24), drawn before
       the equipment layer behind the helm wheel. Only the head/torso/upper legs are blitted so the
       lower legs tuck behind the aft bulwark instead of standing on top of the stern rail. */
    if (opt.crew && window.Costume && Costume.deckCaptain) {
      var cf = opt.time !== undefined ? Math.floor(opt.time * 3.2) % 4 : ((opt.frame | 0) % 4);
      if (cf < 0) cf += 4;
      var crewIm = Costume.deckCaptain(opt.crew, cf);
      var cr = lay.crew || [151, 100];
      var cs = ps.crew || CREW_SCALE;
      if (crewIm) {
        var iw = crewIm.width || 48, ih = crewIm.height || 64;
        var cw = Math.max(1, Math.round(iw * cs));
        var srcH = 46;                                  /* cut below the thigh: legs sit behind the bulwark */
        var ch = Math.max(1, Math.round(srcH * cs));
        ctx.drawImage(crewIm, 0, 0, iw, srcH,
          Math.round(cr[0] - cw / 2 - PIVOT_X), Math.round(cr[1] - ch - PIVOT_Y), cw, ch);
      }
    }
    /* 2. EQUIPMENT: one deck gun over every gun station painted on the hull, then the capstan midships
       and the helm wheel aft. Anchors are base-on-deck contact points; each layer uses its own slot's set. */
    var g = ps.gear || GEAR_SCALE, gc = ps.cannon || CANNON_SCALE;
    var guns = lay.cannons || [lay.cannon];
    for (var gi = 0; gi < guns.length; gi++) {
      layer(ctx, 'cannon-' + sets.cannon, guns[gi][0] - 14 * gc, guns[gi][1] - 25 * gc, 28 * gc, 28 * gc);
    }
    ['capstan', 'wheel'].forEach(function (k) {
      var a = lay[k];
      layer(ctx, k + '-' + sets[k], a[0] - 14 * g, a[1] - 25 * g, 28 * g, 28 * g);
    });
    /* 3. FIGUREHEAD: quantized bow piece mounted on the prow stem tip directly beneath the bowsprit,
       drawn at 0.45x (~55% smaller), snapped to whole hull texels and anchored by its bottom-right corner
       at lay.fig so the carved bust leans forward with the prow; flips with the hull. */
    var fig = img('figurehead-' + sets.figurehead);
    if (fig) {
      var fs = ps.fig || FIG_SCALE;
      var fw = Math.max(1, Math.round(fig.naturalWidth * fs)), fh = Math.max(1, Math.round(fig.naturalHeight * fs));
      layer(ctx, 'figurehead-' + sets.figurehead, Math.round(lay.fig[0] - fw), Math.round(lay.fig[1] - fh), fw, fh);
    }
    /* 4. SAILS: furled along the yards in port, 3-frame billowing sails under way. */
    var ss = ps.sail || 1;
    var sailSet = sets.sails;
    for (var i = 0; i < lay.sails.length; i++) {
      var s = lay.sails[i], sc = s[2] * ss;
      if (moored) {
        layer(ctx, 'sail-' + sailSet + '-furled', s[0] - 26 * sc, s[1] + 2 * sc, 52 * sc, 24 * sc);
      } else {
        /* v164: the billow frames are painted with the belly to the RIGHT, but the master hull points LEFT.
           Mirror each canvas around its own mast centre so the belly fills FORWARD toward the bow; the
           outer ctx.scale(-1) flip for a right-heading ship then carries the belly to the right. */
        var sIm = img('sail-' + sailSet + '-billow-' + fr);
        if (sIm) {
          var sw = Math.round(52 * sc), sh = Math.round(60 * sc);
          var sdx = Math.round(s[0] - 26 * sc) - PIVOT_X, sdy = Math.round(s[1] - 2 * sc) - PIVOT_Y;
          ctx.save();
          ctx.translate(sdx + sw, sdy);
          ctx.scale(-1, 1);
          ctx.drawImage(sIm, 0, 0, sw, sh);
          ctx.restore();
        }
      }
    }
    ctx.restore();
    if (opt.returnInfo) return { hullKey: hullKey, sets: sets, layout: lay };
    return true;
  }

  /* Waterline seat for any hull: 1px ink shadow, foam wash and optional stern wake, all sized from the hull
     art's real waterline footprint and mirrored with `flip` (flip true = bow to the right, wake trails left). */
  function water(ctx, spec, x, y, scale, opt) {
    opt = opt || {};
    var hullKey = opt.hull || hullForSpec(spec, opt);
    var lay = LAYOUT[hullKey] || LAYOUT.sloop;
    var s = scale || 1;
    var wl = lay.waterline, half = (wl[1] - wl[0]) / 2, mid = (wl[0] + wl[1]) / 2 - PIVOT_X;
    var wy = wl[2] - PIVOT_Y;
    var sx = Math.round(x), sy = Math.round(y);
    var left = Math.round(sx + (mid - half) * s), top = Math.round(sy + (wy - 1) * s);
    var wW = Math.max(4, Math.round(half * 2 * s)), wH = Math.max(2, Math.round(4 * s));
    ctx.fillStyle = 'rgba(10,34,48,.40)';
    ctx.fillRect(left, top, wW, wH);
    ctx.fillStyle = 'rgba(202,240,248,.28)';
    ctx.fillRect(left + Math.round(wW * 0.1), Math.round(sy + (wy + 3) * s), Math.round(wW * 0.8), Math.max(1, Math.round(2 * s)));
    if (opt.wake) {
      var back = lay.bounds[2] - PIVOT_X;
      var wdir = opt.flip ? -1 : 1;
      for (var wi = 0; wi < 5; wi++) {
        ctx.fillStyle = wi % 2 ? 'rgba(233,251,255,.55)' : 'rgba(202,240,248,.38)';
        var wx = Math.round(sx + wdir * (back - 8 + wi * 10) * s);
        ctx.fillRect(wx, Math.round(sy + (wy - 1) * s + (wi & 1)), Math.max(2, Math.round((8 - (wi >> 1) * 2) * s)), Math.max(1, Math.round(2 * s)));
      }
    }
    return { x: Math.round(sx + mid * s), y: Math.round(sy + wy * s), half: half * s, stern: (lay.bounds[2] - PIVOT_X) * s };
  }

  /* Warm the browser cache for one ship spec: themed hull per class + the five equipped station cloth/gear rasters. */
  function preloadSpec(spec) {
    if (!spec) return;
    var sets = setsForSpec(spec, {});
    if (sets.hullSet) load('hull-' + sets.hullSet + '-' + sets.hull);
    ['wheel', 'capstan', 'cannon'].forEach(function (k) { load(k + '-' + sets[k]); });
    load('figurehead-' + sets.figurehead);
    load('sail-' + sets.sails + '-furled');
    for (var f = 0; f < 3; f++) load('sail-' + sets.sails + '-billow-' + f);
  }

  /* Draw an NPC / enemy hull directly by hull key (skeleton-sloop, skeleton-galleon, ghost ...) */
  function drawHull(ctx, hullKey, setKey, x, y, scale, opt) {
    opt = opt || {};
    var o = { hull: hullKey, set: setKey, mode: opt.mode || 'sail', frame: opt.frame || 0, flip: !!opt.flip, alpha: opt.alpha, livery: 0, crew: opt.crew };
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
    /* horizon glint + rolling wave bands: continuous undulating crests, broken whitecaps, drifting foam */
    ctx.fillStyle = o.night ? 'rgba(160,190,230,.28)' : 'rgba(226,247,255,.38)';
    ctx.fillRect(0, hor, W, 1);
    var seaH = H - hor;
    for (var b = 0; b < 6; b++) {
      var bd = b / 5;
      var baseY = hor + 8 + bd * (seaH - 14);
      var amp = 1.5 + bd * 3.5;
      var freq = 0.018 + bd * 0.012;
      var spd = 0.5 + bd * 0.9;
      var phase = b * 1.7;
      var crestCol = b % 2 ? 'rgba(126,206,228,.30)' : 'rgba(96,182,210,.26)';
      var troughCol = b % 2 ? 'rgba(8,42,60,.30)' : 'rgba(12,54,74,.26)';
      for (var x = 0; x < W; x += 3) {
        var yy = baseY + Math.sin(x * freq + t * spd + phase) * amp + Math.sin(x * freq * 2.3 - t * spd * 0.7 + b) * (amp * 0.35);
        var seg = 3 + ((x * 7 + b * 13) % 5);
        ctx.fillStyle = troughCol;
        ctx.fillRect(x, Math.round(yy) + 2, seg, 2);
        ctx.fillStyle = crestCol;
        ctx.fillRect(x, Math.round(yy), seg, 1);
      }
    }
    /* broken whitecaps and drifting foam at irregular hash positions */
    for (var i = 0; i < 26; i++) {
      var hx = ((i * 197 + Math.floor(t * (4 + (i % 5) * 1.6))) % (W + 60)) - 30;
      var hd = ((i * 53) % 97) / 97;
      var hy = hor + 10 + hd * (seaH - 18) + Math.sin(t * 1.3 + i * 2.1) * 2;
      var hw = 4 + (i % 4) * 2;
      ctx.fillStyle = o.night ? 'rgba(200,220,245,.45)' : 'rgba(233,251,255,.55)';
      ctx.fillRect(Math.round(hx), Math.round(hy), hw, 1);
      ctx.fillRect(Math.round(hx) + 1, Math.round(hy) - 1, Math.max(2, hw - 3), 1);
      if (i % 3 === 0) {
        ctx.fillStyle = o.night ? 'rgba(170,200,235,.28)' : 'rgba(202,240,248,.32)';
        ctx.fillRect(Math.round(hx) - 4, Math.round(hy) + 2, hw + 8, 1);
      }
    }
    /* soft sun glints on the swell */
    for (var g2 = 0; g2 < 10; g2++) {
      var gx2 = ((g2 * 97 + t * (6 + (g2 % 3) * 2)) % (W + 20)) - 10;
      var gy2 = hor + 12 + ((g2 * 53) % Math.max(12, seaH - 18));
      if (Math.sin(t * 2.4 + g2 * 1.9) > 0.55) {
        ctx.fillStyle = o.night ? 'rgba(200,220,255,.5)' : 'rgba(244,255,251,.7)';
        ctx.fillRect(Math.round(gx2), Math.round(gy2), 2, 1);
        ctx.fillRect(Math.round(gx2) + 1, Math.round(gy2) - 1, 1, 1);
      }
    }
    return hor;
  }

  /* three-pixel gulls drifting across the sky */
  function gulls(ctx, t, hor, W, minY) {
    W = W || 480;
    var gy0 = minY !== undefined && minY !== null ? minY : Math.max(8, hor * 0.45);
    for (var i = 0; i < 3; i++) {
      var gx = ((t * (7 + i * 3) + i * 160) % (W + 80)) - 40;
      var gy = gy0 + i * 13 + Math.sin(t * 1.7 + i) * 4;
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
    SET_KEYS: SET_KEYS, NEW_SET_KEYS: NEW_SET_KEYS, HULL_KEYS: HULL_KEYS, LAYOUT: LAYOUT, PART_SET: PART_SET,
    preload: preload, preloadSpec: preloadSpec, frame: frame, setForSpec: setForSpec, setsForSpec: setsForSpec, hullForSpec: hullForSpec,
    station: station, draw: draw, drawHull: drawHull, water: water, seaScene: seaScene, gulls: gulls, img: img
  };
})();
