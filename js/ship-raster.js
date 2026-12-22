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
  /* v254 explicit 4-tone timber ramps for the two paid collector liveries. Every class hull (sloop /
     brigantine / galleon) is remapped onto its OWN class art with these ramps, so livery 8 never falls
     back to plain oak and livery 9 never borrows the fixed 192x144 'ghost' hull. */
  var LIVERY_RAMP = {
    8: { dark: '#0b1626', mid: '#14284a', lit: '#24457a', hi: '#f9c74f', trim: '#f9c74f' },   /* ADMIRAL'S GILT: navy hull, gold trim */
    9: { dark: '#2c3a54', mid: '#5a6a8a', lit: '#93a9cc', hi: '#e6f0ff', trim: '#b8d8ff' }    /* MOONWAKE SPECTRE: moonlit silver hull */
  };
  var RECACHE = {};
  /* v254: the painted hull masters ship a lavender/violet wash under the waterline that reads as a
     magenta wake patch over the teal sea. Rewrite those wash pixels onto the sea-foam ramp once per
     hull (cached), keeping warm timber, lanterns and glass untouched. */
  var CLEAN_HULL = {};
  var FOAM_RAMP = [[42, 106, 134], [63, 143, 168], [127, 196, 216], [200, 238, 248]];
  function cleanHull(im, name) {
    if (!im) return im;
    var key = name || '';
    if (CLEAN_HULL[key] !== undefined) return CLEAN_HULL[key];
    try {
      var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
      if (!w || !h) return im;
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(im, 0, 0, w, h);
      var id = x.getImageData(0, 0, w, h), d = id.data, changed = false;
      var band = Math.round(h * (116 / 144));   /* waterline wash band of the 144px master cell */
      for (var yy = band; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
        var i = (yy * w + xx) * 4; if (!d[i + 3]) continue;
        var r = d[i], g = d[i + 1], b = d[i + 2];
        if (!(b > r + 8 && r > g + 8 && b > g + 18)) continue;
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        var f = lum < 88 ? FOAM_RAMP[0] : lum < 138 ? FOAM_RAMP[1] : lum < 190 ? FOAM_RAMP[2] : FOAM_RAMP[3];
        d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; changed = true;
      }
      if (changed) x.putImageData(id, 0, 0);
      CLEAN_HULL[key] = changed ? c : im;
    } catch (e) { CLEAN_HULL[key] = im; }
    return CLEAN_HULL[key];
  }
  function hullImage(hullName, liv, hullSet) {
    /* v167: a themed hull set resolves its own per-class raster (lazy-loaded on first draw) */
    if (hullSet) {
      var hs = img('hull-' + hullSet + '-' + hullName);
      return (hs && hs.naturalWidth) ? cleanHull(hs, 'hull-' + hullSet + '-' + hullName) : null;
    }
    var base = cleanHull(img('hull-' + hullName), 'hull-' + hullName);
    if (!base) return null;
    if (!RECOLOR[liv] || !window.Art || !Art.LIVERIES) return base;
    var key = hullName + ':' + liv;
    if (RECACHE[key] !== undefined) return RECACHE[key];
    var L = Art.LIVERIES[liv] || Art.LIVERIES[0], ramp = LIVERY_RAMP[liv];
    var cv = document.createElement('canvas'); cv.width = MASTER_W; cv.height = MASTER_H;
    var c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(base, 0, 0, MASTER_W, MASTER_H);
    var id = c.getImageData(0, 0, MASTER_W, MASTER_H), d = id.data;
    var hullC = hex(ramp ? ramp.mid : L.hull), trimC = hex(ramp ? ramp.trim : (L.trim || '#f4d58d'));
    var darkC = ramp ? hex(ramp.dark) : mulc(hullC, 0.48), litC = ramp ? hex(ramp.lit) : mixc(hullC, trimC, 0.42);
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      /* only warm timber pixels are remapped: water spray, lanterns, glass and rope keep their own colour */
      if (!(r - b > 12 && r >= g - 8 && g >= b - 6)) continue;
      var lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 20) continue;
      var t = Math.max(0, Math.min(1, (lum - 32) / 142));
      var col = t < 0.5 ? mixc(darkC, hullC, t / 0.5) : mixc(hullC, litC, (t - 0.5) / 0.5);
      if (lum > 168) col = ramp ? mixc(hex(ramp.hi), trimC, 0.35) : mixc(col, trimC, 0.5);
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
    if (liv === 8) return 'sovereign';   /* ADMIRAL'S GILT fittings */
    if (liv === 9) return 'kraken';      /* MOONWAKE SPECTRE cold-light fittings */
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
  /* true when a livery uses one of the explicit collector timber ramps (8 = ADMIRAL'S GILT, 9 = MOONWAKE SPECTRE) */
  function hasLiveryRamp(liv) { return !!LIVERY_RAMP[liv | 0]; }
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
    /* 2px dark contact shadow under the hull, then an ordered-dither foam fringe along the waterline */
    ctx.fillStyle = 'rgba(8,28,40,.46)';
    ctx.fillRect(left, top, wW, wH);
    ctx.fillStyle = 'rgba(6,22,32,.28)';
    ctx.fillRect(left + 2, top + wH, Math.max(2, wW - 4), 1);
    var fr2 = Math.max(2, Math.round(2 * s));
    for (var fi = 0; fi < wW; fi += 2) {
      var fpx = left + fi, edge = (fi < 4 || fi > wW - 6);
      if (((fi >> 1) % 2) === 0 || edge) {
        ctx.fillStyle = edge ? 'rgba(233,251,255,.72)' : 'rgba(202,240,248,.42)';
        ctx.fillRect(fpx, Math.round(sy + (wy - 1) * s), 2, Math.max(1, Math.round(1 * s)));
      }
      if ((fi % 6) === 0) {
        ctx.fillStyle = 'rgba(202,240,248,.34)';
        ctx.fillRect(fpx + 1, top + wH + 1, 1, 1);
      }
    }
    /* churning foam arcs and dithered spray around the hull waterline */
    for (var fa = 0; fa < 4; fa++) {
      var fax = left - 4 + Math.round((fa / 3) * (wW + 8));
      var fay = top + wH + 1 + (fa & 1);
      var faw = 8 + ((fa + hullKey.length) % 3) * 4;
      ctx.fillStyle = fa & 1 ? 'rgba(225,248,255,.42)' : 'rgba(160,220,236,.34)';
      for (var faj = 0; faj < faw; faj += 2) {
        if ((((faj >> 1) + fa) & 1) === 0) ctx.fillRect(fax + faj, fay - (faj === 0 || faj >= faw - 2 ? 1 : 0), 2, 1);
      }
      if (fa % 2 === 0) { ctx.fillStyle = 'rgba(202,240,248,.30)'; ctx.fillRect(fax + 3, fay + 2, 3, 1); }
    }
    if (opt.wake) {
      var back = lay.bounds[2] - PIVOT_X;
      var wdir = opt.flip ? -1 : 1;
      /* v254: a soft fading foam trail (teal/bone dashes shrinking astern). No opaque dark bars, so the
         wake never reads as a strip of floating box debris across the open sea. */
      for (var wi = 0; wi < 8; wi++) {
        var wx = Math.round(sx + wdir * (back - 8 + wi * 8) * s);
        var ww2 = Math.max(2, Math.round((9 - (wi >> 1) * 2) * s));
        var wy2 = Math.round(sy + (wy - 1) * s + (wi & 1));
        var fade = 1 - wi / 9;
        ctx.fillStyle = 'rgba(160,220,236,' + (0.34 * fade).toFixed(2) + ')';
        ctx.fillRect(wx, wy2 + 1, Math.max(2, Math.round(ww2 * 0.8)), 1);
        ctx.fillStyle = wi < 3 ? 'rgba(233,251,255,.62)' : 'rgba(202,240,248,' + (0.5 * fade).toFixed(2) + ')';
        ctx.fillRect(wx, wy2, Math.max(2, Math.round(ww2 * fade)), Math.max(1, Math.round(fr2 * 0.4)));
        if (wi % 3 === 0) { ctx.fillStyle = 'rgba(202,240,248,.36)'; ctx.fillRect(wx + ww2 + 1, wy2 + (wi & 1), 2, 1); ctx.fillRect(wx - 3, wy2 + 1, 1, 1); }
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

  /* Layered 32-bit open-ocean backdrop shared by Watch Voyage, Hide HUD and 3/4 encounters.
     Pre-bakes the ordered-dither sky, sun/moon glow, horizon sea stacks and depth bands into a cached
     canvas per theme+size, then animates ordered-dither swell rows, drifting whitecaps, the sun/moon
     reflection path, churn foam arcs and storm/fog/ember lighting on top. Returns the horizon line. */
  var SBAY = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  var SEA_THEMES = {
    day: {
      sky: ['#1e5a86', '#2f7aa4', '#4c98bd', '#74b6d2', '#a9d8e2'],
      sea: ['#3a93ad', '#237691', '#1d6784', '#175772', '#10465c', '#0c3749'],
      hi: '#e8fbff', mid: '#a6e0ec', cloud: ['#93bccf', '#bcdbe7', '#dff1f7', '#f7fdff'], isle: ['#103c4e', '#1c566c', '#357a90'], ink: '#0a2531', moon: null, sun: '#ffe9a0'
    },
    dark: {
      sky: ['#132030', '#1c2e3e', '#284054', '#38566c', '#4d6e84'],
      sea: ['#1c4a60', '#153f52', '#113548', '#0d2c3c', '#0a2432', '#081c28'],
      hi: '#bfe4ee', mid: '#7fb4c8', cloud: ['#3a5066', '#4c647c', '#62809a', '#7e9cb4'], isle: ['#0a2331', '#123446', '#1f4b60'], ink: '#07161f', moon: '#dce8ff', sun: null
    },
    night: {
      sky: ['#0a1320', '#111d2e', '#1a2a40', '#263b55', '#37506c'],
      sea: ['#1b4058', '#143548', '#0f2a3b', '#0b2230', '#081a26', '#06131d'],
      hi: '#cfe0ff', mid: '#8fb2d8', cloud: ['#28374f', '#34486a', '#41597e', '#56749a'], isle: ['#081826', '#0d2436', '#173650'], ink: '#050f18', moon: '#eef4ff', sun: null
    },
    storm: {
      sky: ['#0d1620', '#16222e', '#22323f', '#324654', '#48606e'],
      sea: ['#1a4050', '#143440', '#0f2a34', '#0b222b', '#081b22', '#06141a'],
      hi: '#e6f4ff', mid: '#9fc0d0', cloud: ['#1a2530', '#283540', '#3a4a58', '#556a7c'], isle: ['#0a1a22', '#102630', '#1e3c4a'], ink: '#050d12', moon: null, sun: null
    },
    fleet: {
      sky: ['#080e1a', '#101a30', '#1a2848', '#2a3c68', '#44598c'],
      sea: ['#1d4a5e', '#173e50', '#123240', '#0e2836', '#0a1f2b', '#071722'],
      hi: '#dce8ff', mid: '#8fb2d8', cloud: ['#141e34', '#202e4c', '#2f4066', '#48608e'], isle: ['#081420', '#0e2034', '#193354'], ink: '#050a14', moon: '#dfe8ff', sun: null
    },
    ember: {
      sky: ['#1a0806', '#32100a', '#55190c', '#7e2810', '#b04516'],
      sea: ['#4a1a0c', '#3a140c', '#2c100a', '#200c07', '#170905', '#100604'],
      hi: '#ffd08a', mid: '#e8842c', cloud: ['#2a100c', '#42180e', '#602412', '#8c3618'], isle: ['#160806', '#261009', '#3e1a0e'], ink: '#0c0403', moon: null, sun: null
    },
    fog: {
      sky: ['#16222c', '#22323e', '#334855', '#4a606e', '#627a86'],
      sea: ['#224c5c', '#1c4252', '#173a48', '#12303c', '#0e2832', '#0b2028'],
      hi: '#e2f2f6', mid: '#a8c8d2', cloud: ['#33474f', '#465e68', '#5c7680', '#809aa4'], isle: ['#122a34', '#1a3a46', '#2a5262'], ink: '#0a1a20', moon: null, sun: null
    }
  };
  function seaTheme(o) {
    if (o.storm === 'ember') return 'ember';
    if (o.storm === 'fleet') return 'fleet';
    if (o.storm === 'storm') return 'storm';
    if (o.storm === 'fog') return 'fog';
    if (o.night) return 'night';
    if (o.dark) return 'dark';
    return 'day';
  }
  var SEA_CLOUDS = {};
  function bakeCloud(w, h, seed, th) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), id = g.createImageData(w, h), d = id.data;
    var lobes = [], n = 5 + (seed % 2), i, j, x, y;
    for (i = 0; i < n; i++) {
      var u = i / (n - 1), mid = Math.sin(Math.PI * u);
      var r = h * (0.2 + 0.24 * mid) * (0.86 + 0.14 * Math.sin(seed * 1.7 + i * 2.3));
      lobes.push({ x: w * (0.1 + 0.8 * u), y: h * 0.68 - r * 0.42, r: r });
      if (i > 0 && i < n - 1 && (i + seed) % 2 === 0) lobes.push({ x: w * (0.1 + 0.8 * (u - 0.5 / (n - 1))), y: h * 0.44, r: r * 0.62 });
    }
    function inside(x2, y2) {
      if (y2 > h * 0.64 && x2 > w * 0.05 && x2 < w * 0.95) return true;
      for (var k = 0; k < lobes.length; k++) { var l = lobes[k], dx = x2 - l.x, dy = y2 - l.y; if (dx * dx + dy * dy <= l.r * l.r) return true; }
      return false;
    }
    function colHex(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
    var tones = th.cloud.map(colHex), ink = colHex(th.ink);
    var mask = new Uint8Array(w * h);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (inside(x, y)) mask[y * w + x] = 1;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      var p = y / h; /* vertical tone ramp: highlight top, dark base */
      var f = Math.max(0, Math.min(0.999, (p - 0.14) / 0.74)) * 3;
      var i0 = 3 - Math.min(3, Math.floor(f)), fr = f - Math.floor(f);
      var idx = (SBAY[(y + seed) & 3][(x + seed * 3) & 3] + 0.5) / 16 < fr ? i0 - 1 : i0;
      if (idx < 0) idx = 0; if (idx > 3) idx = 3;
      var col = tones[idx];
      if (y + 1 < h && !mask[(y + 1) * w + x]) col = ink; /* 1px dark ink underside */
      else if (x + 1 < w && !mask[y * w + x + 1]) col = tones[Math.max(0, idx - 1)];
      var o = (y * w + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return c;
  }
  function cloudsFor(theme) {
    if (SEA_CLOUDS[theme]) return SEA_CLOUDS[theme];
    var th = SEA_THEMES[theme], specs = [[132, 40, 11], [88, 28, 23], [156, 48, 37], [66, 20, 51]], out = [];
    for (var i = 0; i < specs.length; i++) out.push(bakeCloud(specs[i][0], specs[i][1], specs[i][2], th));
    SEA_CLOUDS[theme] = out;
    return out;
  }
  var SEA_CACHE = {}, SEA_CACHE_N = 0;
  function bakeSeaBase(W, H, hor, theme) {
    var th = SEA_THEMES[theme];
    var c = document.createElement('canvas'); c.width = Math.max(1, W); c.height = Math.max(1, H);
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var sky = th.sky, sea = th.sea, n = sky.length, i, x, y, k;
    var hc = Math.max(0, Math.min(H, Math.round(hor)));
    /* sky: ordered-dither vertical ramp from night zenith down to the bright horizon band */
    for (y = 0; y < hc; y++) {
      var p = hc > 1 ? (y / (hc - 1)) * (n - 1) : 0;
      var i0 = Math.min(n - 2, Math.floor(p)), fr = p - i0, lvl = Math.round(fr * 16), rowT = SBAY[y & 3];
      g.fillStyle = sky[i0]; g.fillRect(0, y, W, 1);
      if (lvl > 0) { g.fillStyle = sky[i0 + 1]; for (x = 0; x < W; x++) if (rowT[x & 3] < lvl) g.fillRect(x, y, 1, 1); }
    }
    /* stars on night / fleet skies, dithered constellation dots */
    if (th.moon && (theme === 'night' || theme === 'fleet' || theme === 'dark')) {
      for (i = 0; i < 34; i++) {
        var sx = (i * 97 + 31) % W, sy = (i * 53 + 11) % Math.max(1, hc - 8);
        g.fillStyle = i % 4 ? '#cfe0ff' : '#ffffff';
        g.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, 1);
      }
    }
    /* distant sea stacks + low islands hugging the horizon: ink silhouette, dithered rim light, mist foot */
    if (hc >= 26) {
      var sc = Math.max(0.55, Math.min(1, hc / 110));
      var stacks = [[0.17, 46, 15], [0.52, 28, 9], [0.90, 38, 12], [0.70, 16, 6]];
      var profile = [0.34, 0.62, 0.8, 0.94, 1, 0.88, 0.96, 0.82, 0.66, 0.5];
      for (k = 0; k < stacks.length; k++) {
        var sw = Math.round(stacks[k][1] * sc), sh = Math.max(3, Math.round(stacks[k][2] * sc)), sx0 = Math.round(W * stacks[k][0]) - (sw >> 1);
        for (i = 0; i < sw; i++) {
          var u = i / Math.max(1, sw - 1), pp = Math.min(profile.length - 1, Math.floor(Math.abs(u - 0.5) * 2 * (profile.length - 1) + (k % 2 ? 0 : 0.5)));
          var ch = Math.max(1, Math.round(sh * profile[pp] * (0.82 + 0.18 * Math.sin(i * 1.9 + k))));
          var top = hc - ch;
          g.fillStyle = th.isle[1]; g.fillRect(sx0 + i, top, 1, ch);
          if (SBAY[top & 3][(sx0 + i) & 3] < 9) { g.fillStyle = th.isle[2]; g.fillRect(sx0 + i, top, 1, 1); }
          if (i < sw * 0.45 && SBAY[(top + 1) & 3][(sx0 + i) & 3] < 6) { g.fillStyle = th.isle[2]; g.fillRect(sx0 + i, top + 1, 1, 1); }
          if (((i + k) & 1) === 0) { g.fillStyle = th.isle[0]; g.fillRect(sx0 + i, top + Math.round(ch * 0.55), 1, Math.max(1, Math.round(ch * 0.3))); }
          if (SBAY[hc & 3][(sx0 + i) & 3] < 11) { g.fillStyle = th.isle[0]; g.fillRect(sx0 + i, hc - 1, 1, 1); }
        }
        /* dithered ink reflection smeared under the island */
        for (i = 0; i < sw; i += 2) {
          var rl = Math.max(1, Math.round(5 * sc - Math.abs(i / sw - 0.5) * 6));
          for (var rr = 0; rr < rl; rr++) if (hc + 1 + rr < H && SBAY[(hc + 1 + rr) & 3][(sx0 + i + rr) & 3] < 8 - rr) { g.fillStyle = th.isle[0]; g.fillRect(sx0 + i, hc + 1 + rr, 1, 1); }
          if (hc + 1 < H && SBAY[(hc + 1) & 3][(sx0 + i) & 3] < 12) { g.fillStyle = th.isle[1]; g.fillRect(sx0 + i, hc + 1, 1, 1); }
        }
      }
      /* horizon mist / haze strip: pale ordered dither just above the waterline */
      var mist = theme === 'fog' ? 6 : 2;
      for (i = 0; i < mist; i++) {
        g.fillStyle = theme === 'fog' ? th.cloud[3] : th.sky[n - 1];
        for (x = 0; x < W; x++) if (SBAY[(hc - 1 - i) & 3][x & 3] < (theme === 'fog' ? 9 : 5) - i) g.fillRect(x, hc - 1 - i, 1, 1);
      }
    }
    /* sun / moon with dithered glow halo, baked once */
    if (th.moon || th.sun) {
      var mx = Math.round(W * 0.80), my = Math.round(hc * 0.30), r = th.moon ? 7 : 8;
      var haloCol = th.moon ? '#7f9cc4' : '#f9d976', coreCol = th.moon ? th.moon : th.sun, shadeCol = th.moon ? '#a9bcd8' : '#fff6d0';
      for (var hy = -r - 9; hy <= r + 9; hy++) for (var hx = -r - 9; hx <= r + 9; hx++) {
        var dd = Math.sqrt(hx * hx + hy * hy); if (dd < r + 0.5 || dd > r + 8.5) continue;
        var lv = Math.round(8 - (dd - r) * (8 / 8.5));
        if (SBAY[(my + hy + 40) & 3][(mx + hx + 40) & 3] < lv) { g.fillStyle = haloCol; g.fillRect(mx + hx, my + hy, 1, 1); }
      }
      for (y = -r; y <= r; y++) for (x = -r; x <= r; x++) {
        if (x * x + y * y > r * r) continue;
        var lit = th.moon ? ((x + y) < r * 0.85) : ((x + y) < r * 0.9);
        g.fillStyle = lit ? coreCol : shadeCol;
        g.fillRect(mx + x, my + y, 1, 1);
      }
      if (th.moon) { g.fillStyle = shadeCol; g.fillRect(mx + 2, my - 2, 2, 1); g.fillRect(mx - 3, my + 2, 2, 1); g.fillRect(mx + 1, my + 3, 1, 1); }
      else { g.fillStyle = '#fff6d0'; g.fillRect(mx - 3, my - 3, 4, 4); }
    }
    /* sea: ordered-dither depth ramp from lit horizon water to the deep foreground */
    var sn = sea.length;
    for (y = hc; y < H; y++) {
      var sp = H - hc > 1 ? ((y - hc) / (H - hc - 1)) * (sn - 1) : 0;
      var si0 = Math.min(sn - 2, Math.floor(sp)), sfr = sp - si0, slvl = Math.round(sfr * 16), srow = SBAY[y & 3];
      g.fillStyle = sea[si0]; g.fillRect(0, y, W, 1);
      if (slvl > 0) { g.fillStyle = sea[si0 + 1]; for (x = 0; x < W; x++) if (srow[(x + ((y >> 1) & 3)) & 3] < slvl) g.fillRect(x, y, 1, 1); }
    }
    /* bright horizon seam: 1px sky light + dithered second row */
    if (hc > 0 && hc < H) {
      g.fillStyle = sky[n - 1]; g.fillRect(0, hc - 1, W, 1);
      g.fillStyle = sea[0]; for (x = 0; x < W; x++) if (SBAY[hc & 3][x & 3] < 8) g.fillRect(x, hc, 1, 1);
    }
    return c;
  }
  /* Tileable 240px-wide swell strips, baked once per theme+variant: transparent background, ordered-dither
     trough shadow, solid mid body, broken light crest and clustered foam caps so the sea reads as dense
     32-bit rolling swells instead of scattered tick marks. */
  var SEA_TILES = {}, SWELL_TW = 240;
  function bakeSwellTile(theme, variant) {
    var key = theme + '|' + variant;
    if (SEA_TILES[key]) return SEA_TILES[key];
    var th = SEA_THEMES[theme], sea = th.sea, sn = sea.length;
    var specs = [[7, 2.4, 2], [12, 4.0, 3], [17, 6.2, 4], [23, 8.6, 6]];
    var sp = specs[variant] || specs[0], TH = sp[0], amp = sp[1], bodyH = sp[2];
    var c = document.createElement('canvas'); c.width = SWELL_TW; c.height = TH;
    var g = c.getContext('2d'), id = g.createImageData(SWELL_TW, TH), d = id.data;
    function col(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
    function put(x, y, rgb) {
      if (x < 0 || y < 0 || x >= SWELL_TW || y >= TH) return;
      var o = (y * SWELL_TW + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
    }
    /* tones are chosen relative to the depth ramp under the row so the dark body and light crest always read */
    var DI = [0, 2, 3, 4], di = Math.min(sn - 1, DI[variant] || 0);
    var cCrest = col(sea[Math.max(0, di - 2)]), cBody = col(sea[Math.min(sn - 1, di + 1)]), cTrough = col(sea[Math.min(sn - 1, di + 2)]);
    var cMid = col(th.mid), cHi = col(th.hi);
    var baseY = Math.round(TH * 0.44), x, r, q;
    for (x = 0; x < SWELL_TW; x++) {
      var u = x / SWELL_TW * Math.PI * 2;
      var wv = Math.sin(u * 3 + variant * 1.9) * 0.6 + Math.sin(u * 5 + variant * 0.7 + 1.2) * 0.26 + Math.sin(u * 9 + variant * 2.1 + 0.4) * 0.14;
      var nw = Math.max(-1, Math.min(1, wv));
      var cy = Math.round(baseY - nw * amp * 0.55);
      if (cy < 1) cy = 1;
      if (cy > TH - bodyH - 3) cy = TH - bodyH - 3;
      /* trough: dithered dark shadow under the wave body, fading into the depth ramp */
      for (r = 0; r < 3; r++) {
        var yt = cy + 1 + bodyH + r;
        if (yt < TH && SBAY[(yt + 40) & 3][(x + 40) & 3] < (r === 0 ? 10 : r === 1 ? 6 : 3)) put(x, yt, cTrough);
      }
      /* body: solid mid band with a dithered bottom edge */
      for (r = 0; r < bodyH; r++) {
        var yb = cy + 1 + r;
        if (yb >= TH) break;
        if (r < bodyH - 1 || ((x + r) & 1) === 0) put(x, yb, cBody);
      }
      /* crest: continuous light top line where the swell rises; lit segments where it peaks */
      if (nw > -0.2) {
        put(x, cy, cCrest);
        if (nw > 0.42 && ((x + variant) & 3) !== 0) put(x, cy, cMid);
        /* sparse embroidered foam caps only on the highest peaks, with a dithered foam tail on near rows */
        var gate = Math.sin(u * 2 + variant * 0.6 + 0.8) * 0.5 + 0.5;
        if (nw > (variant < 2 ? 0.66 : 0.56) && gate > (variant < 2 ? 0.84 : 0.68)) {
          var fl = 2 + ((x + variant) % 3 === 0 ? 1 : 0) + (variant >= 2 ? 1 : 0);
          for (q = 0; q < fl; q++) put((x + q) % SWELL_TW, cy, cMid);
          put(x % SWELL_TW, cy - 1, cMid);
          if ((x & 3) === 0) put(x % SWELL_TW, cy, cHi);
          if (variant >= 2) {
            put((x + 1) % SWELL_TW, cy + 1, cMid);
            if (x % 3 === 0) put((x + 2) % SWELL_TW, cy + 2, cBody);
          }
        }
      } else if (nw > -0.85 && ((x + variant) & 3) === 0) {
        /* shallow dip between crests: broken glint row so troughs still carry light */
        put(x, cy + 1, cCrest);
      }
      if (nw > 0.86 && (x * 7 + variant * 3) % 11 < 2 && cy > 2) { put(x, cy - 1, cHi); put(x, cy - 2, cMid); }
    }
    g.putImageData(id, 0, 0);
    SEA_TILES[key] = c;
    return c;
  }
  function seaBaseFor(W, H, hor, theme) {
    var key = W + '|' + H + '|' + Math.round(hor) + '|' + theme;
    if (SEA_CACHE[key]) return SEA_CACHE[key];
    if (SEA_CACHE_N > 9) { SEA_CACHE = {}; SEA_CACHE_N = 0; }
    for (var sv = 0; sv < 4; sv++) bakeSwellTile(theme, sv);
    SEA_CACHE[key] = bakeSeaBase(W, H, hor, theme); SEA_CACHE_N++;
    return SEA_CACHE[key];
  }
  function seaScene(ctx, t, o) {
    o = o || {};
    var W = o.w || 480, H = o.h || 320, hor = o.horizon !== undefined ? o.horizon : 84;
    var theme = seaTheme(o), th = SEA_THEMES[theme];
    t = t || 0;
    var base = seaBaseFor(W, H, hor, theme);
    ctx.drawImage(base, 0, 0);
    var seaH = H - hor, sn = th.sea.length, i, x, y, k;
    if (seaH <= 0) return hor;
    /* drifting cloud banks: pre-baked 4-tone puffs with ink undersides, layered far then near */
    var cl = cloudsFor(theme), drift = theme === 'storm' || theme === 'fleet' ? 1.6 : 1;
    for (i = 0; i < cl.length; i++) {
      var cw = cl[i].width, spd = (2.2 + i * 1.4) * drift;
      var cx = ((t * spd + i * 173 + 40) % (W + cw + 60)) - cw - 20;
      var cy = Math.round(hor * (i % 2 ? 0.46 : 0.2)) + Math.round(Math.sin(t * 0.35 + i * 1.7) * 1);
      if (cy > -cl[i].height && cy < hor) ctx.drawImage(cl[i], Math.round(cx), cy);
    }
    /* night star twinkle */
    if (th.moon && hor > 24) {
      for (i = 0; i < 10; i++) {
        if ((i + Math.floor(t * 2.2)) % 4 !== 0) continue;
        var tx2 = (i * 89 + 47) % W, ty2 = (i * 61 + 13) % Math.max(1, hor - 14);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(tx2, ty2, 1, 1);
        if (i % 3 === 0) { ctx.fillStyle = '#cfe0ff'; ctx.fillRect(tx2 - 1, ty2, 1, 1); ctx.fillRect(tx2 + 1, ty2, 1, 1); ctx.fillRect(tx2, ty2 - 1, 1, 1); ctx.fillRect(tx2, ty2 + 1, 1, 1); }
      }
    }
    /* sun / moon reflection path: broken ordered-dither column shimmering under the disc */
    if (th.moon || th.sun) {
      var refX = Math.round(W * 0.80), refCol = th.moon ? th.hi : '#ffe9a0', refMid = th.mid;
      var refMax = Math.min(H, hor + Math.round(seaH * 0.62)); /* path dies out in the deep water */
      for (y = hor + 2; y < refMax; y += 4) {
        var dpt = (y - hor) / seaH;
        var fade = Math.max(0.25, 1 - dpt * 1.5);
        var half = 1 + dpt * (th.moon ? 7 : 13);
        var wob = Math.sin(t * (1.1 + dpt) + y * 0.41) * (1 + dpt * 3);
        var sw = Math.max(2, Math.round(half * fade * (0.5 + 0.5 * Math.abs(Math.sin(y * 1.3 + t * 0.9 + dpt)))));
        if (((y >> 2) + Math.floor(t * 2.5)) % 3 === 0) continue;
        var rx2 = Math.round(refX + wob - sw / 2);
        ctx.fillStyle = refMid; ctx.fillRect(rx2 + 1, y + 2, Math.max(1, sw - 2), 1);
        ctx.fillStyle = th.sea[Math.min(sn - 1, 3)]; ctx.fillRect(rx2 + (sw >> 1), y + 1, Math.max(1, sw >> 1), 1);
        ctx.fillStyle = refCol; ctx.fillRect(rx2, y, sw, 1);
        if (sw > 4 && dpt < 0.5) ctx.fillRect(rx2 + Math.round(sw * 0.35), y - 1, Math.max(1, Math.round(sw * 0.3)), 1);
      }
    }
    /* churning foam arcs drifting through the mid/far water */
    for (i = 0; i < 14; i++) {
      var fdp = 0.12 + (i % 5) * 0.18;
      var fy = Math.round(hor + seaH * fdp) + Math.round(Math.sin(t * 1.4 + i * 2.2) * (1 + fdp * 2));
      var fw = Math.round((12 + (i % 3) * 8) * (0.75 + fdp * 1.1)), fx = ((i * 149 + t * (6 + (i % 3) * 3.5 + fdp * 8) + 30) % (W + fw + 40)) - fw - 20;
      for (x = 0; x < fw; x += 2) {
        var ay2 = Math.round(fy + Math.pow((x - fw / 2) / (fw / 2), 2) * 2 - 2);
        if (((x >> 1) + i) % 2) { ctx.fillStyle = th.mid; ctx.fillRect(Math.round(fx + x), ay2, 1, 1); }
        if (x % 4 === 0) { ctx.fillStyle = th.hi; ctx.fillRect(Math.round(fx + x), ay2 - 1, 2, 1); }
        if (x % 6 === 0) { ctx.fillStyle = th.sea[Math.min(sn - 1, 4)]; ctx.fillRect(Math.round(fx + x), ay2 + 1, 2, 1); }
      }
    }
    /* dense rolling swell rows: perspective-spaced tiled strips, far thin crests thickening into near swells */
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    var rowY = hor + 1, rowI = 0;
    while (rowY < H + 16 && rowI < 96) {
      var rbd = Math.max(0, Math.min(1, (rowY - hor) / seaH));
      var rv = rbd < 0.2 ? 0 : rbd < 0.48 ? 1 : rbd < 0.76 ? 2 : 3;
      var tile = bakeSwellTile(theme, rv);
      var rspd = (theme === 'storm' || theme === 'fleet' ? 1.45 : 1) * (9 + rbd * 34) * (1 + rv * 0.1);
      var rdir = rowI % 2 ? -1 : 1;
      var roff = (t * rspd * rdir + rowI * 67 + rv * 29) % SWELL_TW;
      if (roff < 0) roff += SWELL_TW;
      var rdx = -Math.round(roff), rdy = Math.round(rowY - tile.height * 0.44);
      if (rdy > hor + 1) {
        for (var rtx = rdx; rtx < W; rtx += SWELL_TW) ctx.drawImage(tile, rtx, rdy);
      }
      rowI++;
      rowY += 6.2 + rbd * 12.8;
    }
    ctx.restore();
    /* broken whitecaps with dithered spray tails */
    for (i = 0; i < 14; i++) {
      var hx = ((i * 197 + Math.floor(t * (5 + (i % 5) * 1.6))) % (W + 70)) - 35;
      var hd = ((i * 53) % 97) / 97;
      var hy = hor + 9 + hd * (seaH - 16) + Math.sin(t * 1.3 + i * 2.1) * 2;
      var hw = Math.round((3 + (i % 4) * 2 + (hd > 0.6 ? 2 : 0)) * (0.7 + hd * 0.7));
      var hxi = Math.round(hx), hyi = Math.round(hy);
      ctx.fillStyle = th.sea[Math.min(sn - 1, 5)]; ctx.fillRect(hxi + 1, hyi + 2, hw, 1);
      ctx.fillStyle = th.hi; ctx.fillRect(hxi, hyi, hw, 1);
      ctx.fillStyle = th.mid; ctx.fillRect(hxi + 1, hyi - 1, Math.max(2, hw - 3), 1);
      if (i % 3 === 0) { ctx.fillStyle = th.mid; for (k = 0; k < 3; k++) ctx.fillRect(hxi - 2 - k * 2, hyi + 1 + (k & 1), 1, 1); }
      if (i % 5 === 0) { ctx.fillStyle = th.mid; ctx.fillRect(hxi + hw - 2, hyi - 2, 1, 1); ctx.fillRect(hxi + hw, hyi - 1, 1, 1); }
    }
    /* sparkle glints on the swell */
    for (i = 0; i < 12; i++) {
      var gx2 = ((i * 97 + t * (6 + (i % 3) * 2)) % (W + 20)) - 10;
      var gy2 = hor + 12 + ((i * 53) % Math.max(12, seaH - 18));
      if (Math.sin(t * 2.4 + i * 1.9) > 0.55) {
        ctx.fillStyle = th.hi; ctx.fillRect(Math.round(gx2), Math.round(gy2), 2, 1);
        ctx.fillStyle = th.mid; ctx.fillRect(Math.round(gx2) + 1, Math.round(gy2) - 1, 1, 1);
      }
    }
    /* dynamic battle lighting: sheet lightning + bolt on storm/fleet seas, ember glow on ember seas, rolling fog bands */
    if (theme === 'storm' || theme === 'fleet') {
      var cyc = (t * 0.21 + (theme === 'fleet' ? 0.37 : 0.11)) % 1;
      var fl = 0, bq = -1;
      if (cyc < 0.06) { var q = cyc / 0.06; fl = q < 0.2 ? q * 5 : (q < 0.45 ? 1 : Math.max(0, 1 - (q - 0.45) * 1.8)); bq = q; }
      if (fl > 0.02 && hor > 8) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.5, 0.34 * fl);
        ctx.fillStyle = '#d6e4ff';
        var off = Math.floor(t * 30) & 1;
        for (y = 0; y < hor; y += 2) ctx.fillRect(off, y, W, 1);
        ctx.restore();
        if (bq >= 0 && bq < 0.6) {
          var cycIdx = Math.floor(t * 0.21 + (theme === 'fleet' ? 0.37 : 0.11));
          var bx0 = 40 + ((cycIdx * 137 + 71) % Math.max(60, W - 140)), by0 = Math.max(2, Math.round(hor * 0.12));
          var px = bx0, py = by0, steps = Math.max(6, Math.round((hor - by0) / 8));
          for (k = 0; k < steps; k++) {
            var nx = bx0 + Math.round(Math.sin(k * 1.9 + cycIdx * 2.3) * 10);
            ctx.fillStyle = '#8fb2d8'; ctx.fillRect(px - 1, py, 3, 5);
            ctx.fillStyle = '#f4f8ff'; ctx.fillRect(px, py, 1, 5);
            if (k % 3 === 1) ctx.fillRect(px + 4, py + 1, 2, 1);
            px = nx; py += 8;
          }
        }
      }
    } else if (theme === 'ember') {
      var ep = 0.5 + 0.5 * Math.sin(t * 2.2);
      ctx.save(); ctx.globalAlpha = 0.16 + 0.1 * ep; ctx.fillStyle = '#ffb347';
      for (y = Math.max(0, hor - 10); y < hor; y += 2) { var eo = ((y >> 1) + Math.floor(t * 6)) & 1; for (x = eo; x < W; x += 2) ctx.fillRect(x, y, 1, 1); }
      ctx.restore();
      for (i = 0; i < 14; i++) {
        var ex2 = (i * 71 + 19) % W, ey2 = hor - 4 - ((t * (10 + (i % 4) * 3) + i * 17) % Math.max(10, hor * 0.52));
        ctx.fillStyle = i % 2 ? '#ffd08a' : '#ff8a1c'; ctx.fillRect(ex2 + Math.round(Math.sin(t * 2 + i) * 3), Math.round(ey2), 1, 2);
      }
    } else if (theme === 'fog' || theme === 'dark' || theme === 'night') {
      var ha = theme === 'fog' ? 0.34 : 0.16;
      ctx.save(); ctx.globalAlpha = ha; ctx.fillStyle = theme === 'fog' ? '#c2d6dc' : '#9fb8cc';
      for (k = 0; k < 3; k++) {
        var fy2 = Math.max(1, hor - 9 + k * 3), fo = Math.floor(t * (3 + k) + k * 5) & 3;
        for (x = fo; x < W; x += 4) { if (SBAY[(fy2 + k) & 3][(x + k) & 3] < 10 - k * 2) ctx.fillRect(x, fy2, 2, 1); }
      }
      ctx.restore();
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
    LIVERY_RAMP: LIVERY_RAMP, hasLiveryRamp: hasLiveryRamp,
    station: station, draw: draw, drawHull: drawHull, water: water, seaScene: seaScene, gulls: gulls, img: img
  };
})();
