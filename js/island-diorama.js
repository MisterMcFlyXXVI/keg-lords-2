/* Keg Lords — Scenic Island Dioramas
 * Every island is a non-traversable painting. The captain does not walk here:
 * the painting fills the 480x320 GBA buffer, 16x16 pins open shops and dialogue,
 * and tiny diegetic cues hide Field Journal secrets. The Golden Sands opening
 * runs on this same camera: wake, bottle note, pan to Larinna outside the
 * Captain's Head Tavern, buy the sloop, walk the painted footbridges to the
 * SW pier, then cast off to K-11. No walkable polygons are read.
 */
(function () {
  'use strict';

  var W = 480, H = 320, KEY = 'keg_lords.diorama.v1';
  var DENSITY = (window.Viewport && Viewport.DENSITY) || 2;
  var SLUGS = {
    seadog: 'k11-sea-dog-tavern',
    sanctuary: 'f7-sanctuary-outpost',
    merrick: 'd10-golden-sands-outpost',
    plunder: 'j18-plunder-outpost',
    spire: 'q17-ancient-spire-outpost',
    dagger: 'm8-dagger-tooth-outpost',
    galleon: 'r8-galleons-grave-outpost',
    morrow: 'v17-morrows-peak-outpost',

    smugglers: 'f3-smugglers-bay',
    wanderers: 'h12-wanderers-refuge',
    cannoncove: 'g10-cannon-cove',
    crescent: 'b9-crescent-isle',
    mermaids: 'b13-mermaids-hideaway',
    lonecove: 'h6-lone-cove',
    sailorsbounty: 'c4-sailors-bounty',
    whispers: 'd12-lagoon-of-whispers',
    rapier: 'd8-rapier-cay',
    bouldercay: 'g5-boulder-cay',
    lonelyisle: 'g8-lonely-isle',
    sandyshallows: 'd5-sandy-shallows',
    rumrunner: 'h9-rum-runner-isle',
    twingroves: 'h11-twin-groves',
    reapers: 'i12-reapers-hideout',

    oldfaithful: 'm4-old-faithful-isle',
    marauders: 'q3-marauders-arch',
    krakensfall: 'r12-krakens-fall',
    shipwreckbay: 'm10-shipwreck-bay',
    crookedmasts: 'o11-crooked-masts',
    sunkengrove: 'p7-sunken-grove',
    blindmans: 'n6-blind-mans-lagoon',
    blackwater: 'r5-black-water-enclave',
    blacksand: 'o3-black-sand-atoll',
    scurvy: 'k4-scurvy-isley',
    lastwords: 'o9-isle-of-last-words',
    trirock: 'r10-tri-rock-isle',
    liarsbackbone: 's11-liars-backbone',
    shiver: 'q11-shiver-retreat',
    picaroon: 'i4-picaroon-palms',

    ashenreaches: 'v23-ashen-reaches',
    fetchers: 'v12-fetchers-rest',
    flintlock: 'w14-flintlock-peninsula',
    rubysfall: 'y16-rubys-fall',
    devilsthirst: 'w21-devils-thirst',
    brimstone: 'x18-brimstone-rock',
    cinder: 'u14-cinder-islet',
    cursewater: 'y13-cursewater-shores',
    brink: 'u16-forsaken-brink',
    glowstone: 'z18-glowstone-cay',
    magmatide: 'y20-magmas-tide',
    scorched: 'x19-scorched-pass',

    rimehold: 'c21-rimehold-outpost',
    frostbound: 'e20-frostbound-seapost',
    glaciersmaw: 'c18-glaciers-maw-fort',
    shatterglass: 'e23-shatterglass-reach',
    wraithwind: 'a22-wraithwind-spire',
    frostfang: 'b24-frostfang-caldera',
    driftice: 'b19-driftice-islet',
    shivering: 'd25-shivering-shoals',
    rimecay: 'a16-rime-cay',

    saltysands: 'g3-salty-sands',
    seadogrest: 'c11-sea-dogs-rest',
    oldsalts: 'f18-old-salts-atoll',
    plight: 'q6-plunderers-plight',
    sharktooth: 'p13-shark-tooth-key',
    flamesend: 'v19-flames-end',
    roaringsands: 'u21-roaring-sands',
    royalcrest: 'j6-royal-crest-fortress',
    imperialcrown: 'b11-imperial-crown-fortress',
    ancientgold: 'f19-ancient-gold-fortress',
    brinestone: 'k21-old-brinestone-fortress',
    traitorsfate: 's6-traitors-fate-fortress',
    mercysend: 'p14-mercys-end-fortress',

    thieves: 'l20-thieves-haven',
    plundervalley: 'g16-plunder-valley',
    devil: 'p19-devils-ridge',
    crook: 'm16-crooks-hollow',
    sharkbait: 'h19-shark-bait-cove',
    snake: 'k16-snake-island',
    discovery: 'e17-discovery-ridge',
    chicken: 'i16-chicken-isle',
    fools: 'i14-fools-lagoon',
    castaway: 'j14-castaway-isle',
    paradise: 'l17-paradise-spring',
    cutlass: 'm18-cutlass-cay',
    mutineer: 'n19-mutineer-rock',
    lookout: 'i20-lookout-point',
    booty: 'k20-booty-isle',
    barnacle: 'o15-barnacle-cay',

    hiddenkeep: 'i8-hidden-spring-keep',
    sailorsknot: 'e14-sailors-knot-stronghold',
    keelhaul: 'c6-keel-haul-fort',
    lostgold: 'h17-lost-gold-fort',
    crowsnest: 'o17-crows-nest-fortress',
    damned: 'l14-fort-of-the-damned',
    skullkeep: 'p9-skull-keep',
    krakenwatch: 'l6-kraken-watchtower',
    sharkfin: 'p5-shark-fin-camp',
    molten: 'z11-molten-sands-fortress',

    spoils: 'b7-spoils-of-plenty-store',
    northstar: 'h10-north-star-seapost',
    finest: 'f17-finest-trading-post',
    stephens: 'l15-stephens-spoils',
    wildstore: 'o4-wild-treasures-store',
    paceseast: 's9-three-paces-east-seapost',
    brians: 'y12-brians-bazaar',
    roaringtraders: 'u20-roaring-traders'
  };
  var D = {
    active: false, slug: null, data: null, rec: null, islandId: null,
    cx: 0, cy: 0, zoom: 1, focus: null, sel: null, modal: null, dlg: null,
    book: false, t: 0, buttons: [], pointers: {}, drag: null, pinch: null,
    secretFx: null, challenge: null, loading: true, msg: null, msgT: 0,
    intro: null, dev: 1
  };
  var cache = {}, cacheOrder = [], releasedCount = 0;
  var canvas = null, scenic = null, sctx = null, S = loadBook();
  var scenicSig = '', scenicTick = -1, MAX_SCENIC = 4600000;
  function VPM() { return window.Viewport || null; }
  function FRAME() {
    var p = VPM();
    if (!p || !p.mobile) return { x: 0, y: 0 };
    if (p.landscape) return { x: Math.round((p.w - W) / 2), y: 0 };
    return { x: 0, y: Math.round(p.h * 0.30) };
  }
  function BUFSIZE() {
    var p = VPM();
    return (p && p.mobile) ? { w: p.w, h: p.h } : { w: W, h: H };
  }

  /* One GBA buffer for the whole game. The CSS integer scale and the
   * image-rendering:pixelated rule keep the 480x320 art crisp on every screen. */
  function fitBuffer() {
    var cv = canvas || document.getElementById('screen');
    if (!cv) return 1;
    var bs = BUFSIZE();
    if (cv.width !== bs.w * DENSITY || cv.height !== bs.h * DENSITY) { cv.width = bs.w * DENSITY; cv.height = bs.h * DENSITY; }
    var g = cv.getContext('2d');
    if (g) { g.imageSmoothingEnabled = false; g.setTransform(DENSITY, 0, 0, DENSITY, 0, 0); }
    cv.style.imageRendering = 'pixelated';
    D.k = 1;
    try {
      var r = cv.getBoundingClientRect(), p = VPM(), f = FRAME();
      var fw = (p && p.mobile) ? (W / p.w) * r.width : r.width;
      D.dev = Math.max(1, fw * Math.max(1, Math.min(3, window.devicePixelRatio || 1)) / W);
    } catch (e) { D.dev = 1; }
    return 1;
  }
  function resetBuffer() {
    oceanSig = '';
    fitBuffer();
    showScenic(false);
    if (canvas && canvas.style.background) canvas.style.background = '';
  }

  /* The chart layer is its own canvas at device resolution. The 480x320 buffer
     keeps the pins, HUD and text native; the painting keeps its source detail. */
  function scenicCanvas() {
    if (!scenic) scenic = document.getElementById('scenic');
    return scenic;
  }
  function showScenic(on) {
    var cv = scenicCanvas(); if (!cv) return;
    var d = on ? 'block' : 'none';
    if (cv.style.display !== d) cv.style.display = d;
    if (canvas) {
      var bg = on ? 'transparent' : '';
      if (canvas.style.background !== bg) canvas.style.background = bg;
    }
  }
  function sizeScenic() {
    var cv = scenicCanvas(); if (!cv || !canvas) return null;
    var r = canvas.getBoundingClientRect();
    var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    var p = VPM(), f = FRAME();
    var left = r.left, top = r.top;
    var cssW = Math.max(1, r.width), cssH = Math.max(1, r.height);
    if (p && p.mobile) {
      /* full-bleed stage: the scenic canvas covers the whole viewport, not a letterboxed frame */
      left = r.left; top = r.top;
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
    }
    var bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
    var px = bw * bh;
    if (px > MAX_SCENIC) {
      var k = Math.sqrt(MAX_SCENIC / px);
      bw = Math.max(1, Math.round(bw * k)); bh = Math.max(1, Math.round(bh * k));
    }
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; sctx = null; }
    if (!sctx) {
      sctx = cv.getContext('2d');
      sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    }
    var st = cv.style;
    st.left = left + 'px'; st.top = top + 'px';
    st.width = cssW + 'px'; st.height = cssH + 'px';
    D.dev = (p && p.mobile) ? (cssW * dpr) / p.w : (cssW * dpr) / W;
    return cv;
  }

  function stageBounds() {
    var p = VPM();
    if (!(p && p.mobile)) return { x0: 0, y0: 0, x1: W, y1: H, w: W, h: H };
    var f = FRAME();
    /* keep the diorama HUD clear of the notch and home indicator; the top safe area is applied by #stage */
    var saf = (window.Viewport && Viewport.safe) || { top: 0, right: 0, bottom: 0, left: 0 };
    var x0 = -f.x + (saf.left || 0), y0 = -f.y;
    var x1 = p.w - f.x - (saf.right || 0), y1 = p.h - f.y - (saf.bottom || 0);
    if (x1 <= x0) x0 = x1 = 0;
    if (y1 <= y0) y0 = y1 = 0;
    return { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0, h: y1 - y0 };
  }
  function G() { return window.Game && Game.g ? Game.g : null; }
  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function text(ctx, s, x, y, o) { if (window.Art) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art) Art.panel(ctx, x, y, w, h, k || 'dark'); }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function RC(ctx, c, x, y, w, h) { R(ctx, x, y, w, h, c); }
  /* Checkerboard dither via a cached 2x2 canvas pattern: one fill per area instead of
     hundreds of thousands of 1px fillRects, so the cabinet and ocean stay responsive. */
  function dith(ctx, c, x, y, w, h, ph) {
    var parity = (ph || 0) & 1;
    var key = c + '|' + parity;
    var pats = ctx.__dithPats || (ctx.__dithPats = {});
    var pat = pats[key];
    if (!pat) {
      var t = document.createElement('canvas'); t.width = 2; t.height = 2;
      var g = t.getContext('2d'); g.fillStyle = c;
      if (parity === 0) { g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); }
      else { g.fillRect(1, 0, 1, 1); g.fillRect(0, 1, 1, 1); }
      pat = ctx.createPattern(t, 'repeat'); pats[key] = pat;
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, Math.round(w), Math.round(h));
    ctx.restore();
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b, c, d) { return Math.hypot(a - c, b - d); }
  var VALUE = [150, 350, 750, 1500];
  var REP = [30, 60, 120, 240];
  /* One difficulty ladder for every tactical hotspot. Shores are forgiving;
     the Frontier gives a narrow window, more lock dials and a faster needle. */
  var DIFF = {
    shore: { tier: 0, zone: 0.150, dials: 3, speed: 0.72 },
    ancient: { tier: 1, zone: 0.130, dials: 4, speed: 0.82 },
    wilds: { tier: 2, zone: 0.112, dials: 4, speed: 0.92 },
    roar: { tier: 3, zone: 0.096, dials: 5, speed: 1.02 },
    frost: { tier: 4, zone: 0.082, dials: 5, speed: 1.12 },
    sea: { tier: 2, zone: 0.105, dials: 4, speed: 0.94 }
  };
  function diffFor() {
    var id = D.islandId, isl = null;
    try { isl = window.World && World.islandById ? World.islandById(id) : null; } catch (e) { }
    return DIFF[(isl && isl.region) || 'shore'] || DIFF.shore;
  }
  function tierOf() { return diffFor().tier; }

  function loadBook() {
    var d = { v: 1, found: {} };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.v === 1 && raw.found) d.found = raw.found;
    } catch (e) { }
    return d;
  }
  function saveBook() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function foundFor(slug) { return S.found[slug] || (S.found[slug] = {}); }
  function foundCount(slug) {
    var d = foundFor(slug), n = 0;
    Object.keys(d).forEach(function (k) { if (d[k]) n++; });
    return n;
  }

  /* ------------------------------------------------------------ loading */
  /* Keep only the current chart and one previous chart decoded. Evicting the
   * pixels explicitly matters on iOS: a full island painting plus its mips is
   * roughly 20 MB, and a long voyage can visit every outpost. */
  function releaseRec(rec) {
    if (!rec || rec._released) return;
    rec._released = true; rec.evicted = true;
    var freed = false;
    try {
      if (rec.img) {
        if (typeof rec.img.close === 'function') rec.img.close();
        else rec.img.src = '';
        rec.img = null; freed = true;
      }
    } catch (e) { }
    try {
      (rec.mips || []).forEach(function (m) {
        var im = m && m.img; if (!im) return;
        if (typeof im.close === 'function') im.close();
        else if (im.getContext) { im.width = 0; im.height = 0; }
        else im.src = '';
        freed = true;
      });
    } catch (e) { }
    rec.mips = null; rec.edge = null; rec.bbox = null; rec.ocean = null; rec.fx = null; rec.data = null; rec.state = 'evicted';
    if (freed) releasedCount++;
  }
  function touchCache(slug) {
    var at = cacheOrder.indexOf(slug);
    if (at >= 0) cacheOrder.splice(at, 1);
    cacheOrder.push(slug);
    var keep = D.slug || slug;
    while (cacheOrder.length > 2) {
      var victim = null;
      for (var i = 0; i < cacheOrder.length; i++) {
        if (cacheOrder[i] !== keep) { victim = cacheOrder[i]; break; }
      }
      if (!victim) break;
      cacheOrder.splice(cacheOrder.indexOf(victim), 1);
      var old = cache[victim]; delete cache[victim];
      if (old) releaseRec(old);
    }
  }
  function fetchData(slug) {
    var rec = cache[slug];
    if (rec && (rec.state === 'ready' || rec.state === 'loading')) { touchCache(slug); return rec; }
    rec = cache[slug] = { slug: slug, state: 'loading', data: null, img: null, edge: [], bbox: null };
    touchCache(slug);
    fetch('maps/' + slug + '/island.json').then(function (r) {
      if (!r.ok) throw new Error('missing island.json');
      return r.json();
    }).then(function (data) {
      if (rec.evicted) return;
      rec.data = data;
      var im = new Image();
      im.onload = function () {
        if (rec.evicted) { try { im.src = ''; } catch (e) { } return; }
        rec.img = im;
        buildMips(rec);
        buildEdge(rec);
        buildOcean(rec);
        rec.state = 'ready';
      };
      im.onerror = function () { if (!rec.evicted) rec.state = 'error'; };
      im.src = 'maps/' + slug + '/' + (data.art || 'ground.png');
    }).catch(function (e) {
      if (rec.evicted) return;
      rec.state = 'error';
      rec.error = e && e.message;
    });
    return rec;
  }

  /* halve the painting a few times: the camera picks the mip that matches the
   * on-screen scale, so the overview stays clean and 1:1 stays native-sharp */
  function buildMips(rec) {
    var im = rec.img, list = [{ img: im, s: 1 }];
    var cur = im, cw = im.width, ch = im.height;
    while (cw > 360 && list.length < 6) {
      var nw = Math.max(1, Math.round(cw / 2)), nh = Math.max(1, Math.round(ch / 2));
      var c = document.createElement('canvas'); c.width = nw; c.height = nh;
      var g = c.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(cur, 0, 0, nw, nh);
      list.push({ img: c, s: nw / im.width });
      cur = c; cw = nw; ch = nh;
    }
    rec.mips = list;
  }
  function pickMip(rec, v) {
    var list = rec && rec.mips;
    if (!list || !list.length) return null;
    /* smallest source scale that still has at least one texel per screen texel:
     * the painting is only ever downscaled, never blown up from a tiny mip */
    var best = list[0];
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].s >= v - 0.0001) { best = list[i]; break; }
    }
    return best;
  }

  /* 1/4 scale alpha sample: shoreline points + opaque bounding box */
  function buildEdge(rec) {
    var im = rec.img, sw = Math.max(1, Math.ceil(im.width / 4)), sh = Math.max(1, Math.ceil(im.height / 4));
    var c = document.createElement('canvas'); c.width = sw; c.height = sh;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 0, 0, sw, sh);
    var d;
    try { d = g.getImageData(0, 0, sw, sh).data; } catch (e) { d = null; }
    if (!d) return;
    var x0 = sw, y0 = sh, x1 = 0, y1 = 0, pts = [];
    function a(x, y) {
      if (x < 0 || y < 0 || x >= sw || y >= sh) return 0;
      return d[(y * sw + x) * 4 + 3];
    }
    for (var y = 1; y < sh - 1; y += 2) {
      for (var x = 1; x < sw - 1; x += 2) {
        if (a(x, y) < 80) continue;
        if (x < x0) x0 = x; if (y < y0) y0 = y;
        if (x > x1) x1 = x; if (y > y1) y1 = y;
        var nx = 0, ny = 0;
        if (a(x - 1, y) < 40) nx = -1; else if (a(x + 1, y) < 40) nx = 1;
        else if (a(x, y - 1) < 40) ny = -1; else if (a(x, y + 1) < 40) ny = 1;
        else continue;
        pts.push({ x: x * 4, y: y * 4, nx: nx, ny: ny });
      }
    }
    /* thin the surf to a calm 900 points at most */
    var step = Math.ceil(pts.length / 900);
    rec.edge = step > 1 ? pts.filter(function (p, i) { return i % step === 0; }) : pts;
    rec.bbox = { x: x0 * 4, y: y0 * 4, x1: x1 * 4, y1: y1 * 4 };
    if (rec.data && !rec.data.spawn) rec.data.spawn = { x: (rec.bbox.x + rec.bbox.x1) / 2, y: (rec.bbox.y + rec.bbox.y1) / 2 };
  }

  /* ---- living ocean: shoreline depth field, ambient life, GBA pixel sea ----
     The ocean is rendered into a 480x320 offscreen buffer in painting coordinates, then
     scaled once behind the island art. Shallows, foam, waves, fish and shark wakes all
     share the chart camera, so they stay locked to the island while panning or zooming. */
  var OCEAN_HEX = ['#eafcf6', '#c8f1e6', '#76c893', '#38a3a5', '#1d6f8a', '#123554', '#0b2239'];
  var OCEAN_32 = null;
  var OCEAN_SIN = null;
  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var oceanCv = null, oceanCtx = null, oceanImg = null, ocean32 = null, oceanSig = '';

  function packCol(hex) {
    var n = parseInt(hex.slice(1), 16);
    return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  }
  function oceanSin() {
    if (!OCEAN_SIN) {
      OCEAN_SIN = new Float32Array(256);
      for (var i = 0; i < 256; i++) OCEAN_SIN[i] = Math.sin(i / 256 * Math.PI * 2);
    }
    return OCEAN_SIN;
  }
  function oceanHash(ix, iy, seed) {
    var h = (seed ^ Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function slugSeed(s) {
    var h = 2166136261; s = String(s || 'keg');
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  /* Seamless 64x64 value-noise tile for open-sea patches. Blurred and wrapped so the
     ocean field never shows tile edges, diagonal lattices or iso-line crosshatching. */
  var OCEAN_NOISE = null;
  function oceanNoiseTile() {
    if (OCEAN_NOISE) return OCEAN_NOISE;
    var S = 64, i, x, y, dx, dy, pass, sum;
    var t = new Float32Array(S * S), tmp = new Float32Array(S * S);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) t[y * S + x] = oceanHash(x, y, 0x5ea1);
    for (pass = 0; pass < 4; pass++) {
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
        sum = 0;
        for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) sum += t[((y + dy) & 63) * S + ((x + dx) & 63)];
        tmp[y * S + x] = sum / 9;
      }
      var sw = t; t = tmp; tmp = sw;
    }
    var mn = 1e9, mx = -1e9;
    for (i = 0; i < t.length; i++) { if (t[i] < mn) mn = t[i]; if (t[i] > mx) mx = t[i]; }
    var inv = 1 / Math.max(1e-6, mx - mn);
    for (i = 0; i < t.length; i++) t[i] = (t[i] - mn) * inv;
    OCEAN_NOISE = { S: S, t: t };
    return OCEAN_NOISE;
  }
  function oceanNoise(nx, ny) {
    var N = OCEAN_NOISE || oceanNoiseTile(), S = N.S, t = N.t;
    nx -= Math.floor(nx / S) * S; ny -= Math.floor(ny / S) * S;
    var ix = Math.floor(nx), iy = Math.floor(ny), fx = nx - ix, fy = ny - iy;
    var x0 = ix & 63, x1 = (ix + 1) & 63, y0 = (iy & 63) * S, y1 = ((iy + 1) & 63) * S;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = t[y0 + x0], b = t[y0 + x1], c = t[y1 + x0], d = t[y1 + x1];
    var top = a + (b - a) * ux, bot = c + (d - c) * ux;
    return top + (bot - top) * uy;
  }
  function oceanDepthAt(rec, x, y) {
    var o = rec && rec.ocean; if (!o) return 320;
    var gx = Math.floor(x / o.cell), gy = Math.floor(y / o.cell);
    gx += o.pad || 0; gy += o.pad || 0;
    if (gx < 0 || gy < 0 || gx >= o.gw || gy >= o.gh) return 320;
    return o.dist[gy * o.gw + gx];
  }
  function buildOcean(rec) {
    if (!rec || !rec.img) return;
    /* the coast distance field reaches PAD cells past the painting's edges, so the pale shallows keep fading
       out beyond the file border instead of stopping in a hard rectangle */
    var PAD = 44;
    var im = rec.img, gw0 = Math.max(1, Math.ceil(im.width / 4)), gh0 = Math.max(1, Math.ceil(im.height / 4));
    var gw = gw0 + PAD * 2, gh = gh0 + PAD * 2, n = gw * gh;
    var c = document.createElement('canvas'); c.width = gw0; c.height = gh0;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, gw0, gh0);
    var d = null;
    try { d = g.getImageData(0, 0, gw0, gh0).data; } catch (e) { }
    var dist = new Float32Array(n), i, x, y, q, m;
    for (i = 0; i < n; i++) dist[i] = 320;
    for (y = 0; y < gh0; y++) for (x = 0; x < gw0; x++) if (d && d[(y * gw0 + x) * 4 + 3] > 24) dist[(y + PAD) * gw + x + PAD] = 0;
    var orth = 4, diag = 5.6;
    /* two-pass chamfer distance to the painted coast, in source pixels */
    for (y = 0; y < gh; y++) {
      for (x = 0; x < gw; x++) {
        i = y * gw + x; m = dist[i]; if (m <= 0) continue;
        if (x > 0) { q = dist[i - 1] + orth; if (q < m) m = q; }
        if (y > 0) {
          q = dist[i - gw] + orth; if (q < m) m = q;
          if (x > 0) { q = dist[i - gw - 1] + diag; if (q < m) m = q; }
          if (x < gw - 1) { q = dist[i - gw + 1] + diag; if (q < m) m = q; }
        }
        dist[i] = m;
      }
    }
    for (y = gh - 1; y >= 0; y--) {
      for (x = gw - 1; x >= 0; x--) {
        i = y * gw + x; m = dist[i]; if (m <= 0) continue;
        if (x < gw - 1) { q = dist[i + 1] + orth; if (q < m) m = q; }
        if (y < gh - 1) {
          q = dist[i + gw] + orth; if (q < m) m = q;
          if (x < gw - 1) { q = dist[i + gw + 1] + diag; if (q < m) m = q; }
          if (x > 0) { q = dist[i + gw - 1] + diag; if (q < m) m = q; }
        }
        dist[i] = m;
      }
    }
    for (i = 0; i < n; i++) if (dist[i] > 320) dist[i] = 320;
    rec.ocean = { gw: gw, gh: gh, pad: PAD, cell: 4, dist: dist, seed: slugSeed(rec.slug || (rec.data && rec.data.slug) || 'keg') };
    buildOceanFx(rec);
  }
  function buildOceanFx(rec) {
    var edge = rec.edge || [], o = rec.ocean, seed = o.seed;
    var w = rec.img.width, h = rec.img.height, b = rec.bbox || { x: 0, y: 0, x1: w, y1: h };
    var cx = (b.x + b.x1) / 2, cy = (b.y + b.y1) / 2;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    var fx = { fish: [], debris: [], glints: [], shark: null };
    var edgeN = edge.length, fi, tries = 0, px, py, nx, ny;
    /* small reef fish dart beside the shoreline */
    while (fx.fish.length < 5 && tries++ < 220) {
      if (edgeN) {
        var p = edge[Math.floor(rnd() * edgeN)]; if (!p) continue;
        nx = p.nx || 0; ny = p.ny || 0;
        if (!nx && !ny) { nx = rnd() < 0.5 ? -1 : 1; ny = 0; }
        var off = 16 + rnd() * 42;
        px = p.x + nx * off; py = p.y + ny * off;
      } else { px = b.x + rnd() * (b.x1 - b.x); py = b.y + rnd() * (b.y1 - b.y); }
      var dp = oceanDepthAt(rec, px, py);
      if (dp < 3.5 || dp > 74 || px < 0 || py < 0 || px > w || py > h) continue;
      var near = false;
      for (fi = 0; fi < fx.fish.length; fi++) if (dist(px, py, fx.fish[fi].x, fx.fish[fi].y) < 110) { near = true; break; }
      if (near) continue;
      fx.fish.push({
        x: px, y: py, nx: nx, ny: ny, tx: rnd() < 0.5 ? -1 : 1,
        amp: 16 + rnd() * 22, speed: 1.25 + rnd() * 1.15,
        phase: rnd() * Math.PI * 2, size: 4 + Math.floor(rnd() * 3)
      });
    }
    if (fx.fish.length < 3) {
      for (var gy = 3; gy < o.gh - 3 && fx.fish.length < 4; gy += 6) {
        for (var gx = 3; gx < o.gw - 3 && fx.fish.length < 4; gx += 6) {
          var d0 = o.dist[gy * o.gw + gx];
          if (d0 < 7 || d0 > 50) continue;
          var wx = (gx - o.pad + 0.5) * o.cell, wy = (gy - o.pad + 0.5) * o.cell;
          near = false;
          for (fi = 0; fi < fx.fish.length; fi++) if (dist(wx, wy, fx.fish[fi].x, fx.fish[fi].y) < 150) { near = true; break; }
          if (near) continue;
          fx.fish.push({
            x: wx, y: wy, nx: 0, ny: 1, tx: rnd() < 0.5 ? -1 : 1,
            amp: 14 + rnd() * 16, speed: 1.2 + rnd() * 1.0,
            phase: rnd() * Math.PI * 2, size: 4 + Math.floor(rnd() * 3)
          });
        }
      }
    }
    function pickOpen(minD, maxD, minSpacing, list) {
      for (var t = 0; t < 200; t++) {
        var x = b.x - 120 + rnd() * (b.x1 - b.x + 240), y = b.y - 120 + rnd() * (b.y1 - b.y + 240);
        var d = oceanDepthAt(rec, x, y);
        if (d < minD || d > maxD) continue;
        var hit = false;
        for (var k = 0; k < list.length; k++) if (dist(x, y, list[k].x, list[k].y) < minSpacing) { hit = true; break; }
        if (!hit) return { x: x, y: y };
      }
      return null;
    }
    /* no open-sea debris/kelp confetti: the painted swell, one gliding shark fin and
       sparse sun glints near the shallows carry the life instead. */
    for (var gi = 0; gi < 6; gi++) {
      var gs = pickOpen(14, 120, 120, fx.glints);
      if (gs) fx.glints.push({ x: gs.x, y: gs.y, phase: rnd(), period: 3.4 + rnd() * 4.2 });
    }
    /* one slow shark patrols a rounded rectangle just outside the painted coast:
       every point is open deeper water and the loop stays on-screen at overview. */
    var m = 72, r = 44, x0 = b.x - m, y0 = b.y - m, x1 = b.x1 + m, y1 = b.y1 + m;
    var ym = (y0 + y1) / 2, up = ym - (y0 + r), sideW = (x1 - x0) - 2 * r, sideH = (y1 - y0) - 2 * r;
    var arc = Math.PI * r / 2, total = 2 * up + 2 * sideW + 2 * sideH + 4 * arc;
    fx.shark = { x0: x0, y0: y0, x1: x1, y1: y1, r: r, ym: ym, up: up, sideW: sideW, sideH: sideH, arc: arc, total: total, period: 86 + rnd() * 22 };
    rec.fx = fx;
  }

  function forIsland(id) { return SLUGS[id] || null; }
  function has(slug) { return Object.keys(SLUGS).some(function (k) { return SLUGS[k] === slug; }); }

  /* Explore and Cartographer's Trails contribute temporary island-life pins through this list. */
  var EXTRA_PINS = [];
  function extraPins() {
    if (!D.data) return [];
    var ctx = { islandId: D.islandId, slug: D.slug, data: D.data };
    var out = [];
    for (var i = 0; i < EXTRA_PINS.length; i++) {
      try {
        var list = EXTRA_PINS[i](ctx);
        if (list && list.length) for (var j = 0; j < list.length; j++) if (list[j] && isFinite(list[j].x) && isFinite(list[j].y)) out.push(list[j]);
      } catch (e) { }
    }
    return out;
  }
  function allPins() { return (!D.data ? [] : D.data.hotspots || []).concat(D.intro ? [] : extraPins()); }

  function enter(slug, islandId, opts) {
    if (!slug) return false;
    var g = G(); if (!g) return false;
    var intro = (opts && opts.intro) || null;
    D.active = true; D.slug = slug; D.islandId = islandId || null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.secretFx = null; D.kegFx = null;
    D.loading = true; D.t = 0; D.msg = null; D.zoom = 1; D.focus = null;
    oceanSig = '';
    D.intro = intro; D.petAlerted = false;
    g.mode = 'diorama'; g.state = 'play'; g.dialog = null;
    g.sloop.sail = 0; g.sloop.speed = 0; g.camLock = null; g.camZoomFx = 1;
    var rec = fetchData(slug);
    D.rec = rec; D.data = rec.data;
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = 'none';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = 'none';
    fitBuffer();
    if (rec.state === 'ready') startView(rec);
    if (!intro) {
      sfx('anchor');
      toast('DIORAMA: DRAG TO LOOK, TAP A PIN', 'teal');
      if (window.Game && Game.save) Game.save();
    }
    return true;
  }
  /* A painted chart is the ideal; every other isle still gets a non-traversable
     scenic diorama so no landing can ever fall back to walking. */
  function enterForIsland(islandId) {
    /* every charted island has a committed raster map; there is no procedural fallback */
    var slug = forIsland(islandId);
    if (slug) return enter(slug, islandId);
    return false;
  }
  function startView(rec) {
    if (!rec || !rec.data) return;
    if (D.intro && !D.intro.placed) {
      D.cx = D.intro.cam.x; D.cy = D.intro.cam.y; D.zoom = D.intro.zoom;
      D.intro.placed = true; D.focus = null; D.loading = false;
      clampCam();
      return;
    }
    var w = rec.data.w || rec.img.width, h = rec.data.h || rec.img.height;
    var b = rec.bbox || { x: 0, y: 0, x1: w, y1: h };
    D.cx = (b.x + b.x1) / 2; D.cy = (b.y + b.y1) / 2;
    D.zoom = 1; D.focus = null; D.loading = false;
    clampCam();
    petAlert();
  }
  /* the equipped pet smells uncollected secrets as the chart settles */
  function petAlert() {
    if (D.intro || D.petAlerted || !D.data) return;
    D.petAlerted = true;
    var key = '';
    try { key = (window.Extras && Extras.S().pets && Extras.S().pets.active) || ''; } catch (e) { }
    if (!key) return;
    var found = foundFor(D.slug), n = (D.data.secrets || []).filter(function (s) { return !found[s.id]; }).length;
    if (!n) return;
    var short = 'YOUR PET';
    try { short = window.Pets ? Pets.nameOf(key).split(' ')[0] : short; } catch (e2) { }
    toast(short + ' SCENTS ' + n + ' SECRET' + (n === 1 ? '' : 'S') + ' ASHORE', 'gold');
    sfx('map');
  }

  /* ------------------------------------------------------------ actions */
  /* every hotspot wears one of the 18 shield pins (assets/ui-pins.png) chosen by action, icon and name */
  function iconFor(h) {
    if (window.Pins && Pins.forHotspot) return Pins.forHotspot(h);
    return 'voyage';
  }
  function sheet(h) { D.sel = h; D.modal = null; D.dlg = null; D.focus = { x: h.x, y: h.y, z: 2.1 }; sfx('ui'); }
  function openBook() { D.book = true; D.bookPg = 0; D.modal = null; D.sel = null; sfx('map'); }
  function closeAll() {
    if (D.challenge && D.challenge.mg && window.Minigame) Minigame.close();
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; sfx('ui');
  }

  function runAction(h) {
    var g = G(); if (!g) return;
    var a = h.action || 'talk';
    D.sel = null;
    if (typeof h.run === 'function') {
      try { h.run(h); }
      catch (e) { console.warn('[diorama] ' + h.id + ' failed', e); toast('THAT DID NOT WORK. TRY AGAIN.', 'red'); sfx('error'); }
      syncChrome();
      return;
    }
    if (a === 'shop') {
      var storeKey = null, raw = String((h && (h.store || h.type || h.id)) || '');
      if (window.Town && Town.storeFor) storeKey = Town.storeFor(raw);
      if (!storeKey) {
        var hs = String((h && h.name) || '') + ' ' + raw + ' ' + String((h && h.sub) || '');
        hs = hs.toLowerCase();
        if (/weapon/.test(hs)) storeKey = 'weapons';
        else if (/outfitter|tool|instrument|equipment/.test(hs)) storeKey = 'outfit';
        else if (/clothier|tailor|clothing/.test(hs)) storeKey = 'cloth';
        else if (/emporium|pet/.test(hs)) storeKey = 'emporium';
        else if (/shipwright|wright/.test(hs)) storeKey = 'ship';
      }
      if (raw.toLowerCase() === 'trader' || raw.toLowerCase() === 'trading') {
        if (window.Portraits && Portraits.talkOutpost) {
          var isl = window.World && D.islandId ? World.islandById(D.islandId) : null;
          Portraits.talkOutpost('trader', { region: (isl && isl.region) || null, island: D.islandId, id: h.id, name: h.name, cat: h.cat, type: h.type, store: h.store });
          sfx('talk'); syncChrome(); return;
        }
      }
      if (storeKey && window.Town && Town.open) { Town.open(storeKey); sfx('ui'); syncChrome(); return; }
      g.shopCat = h.cat | 0; g.shopSel = 0; g.shopScroll = 0;
      g.state = 'shop'; sfx('ui');
    } else if (a === 'tavern') {
      g.state = 'tavern'; sfx('ui');
    } else if (a === 'guild') {
      if (window.Extras && Extras.openHub) Extras.openHub(3); else talk(h);
    } else if (a === 'journal') {
      if (window.Extras && Extras.openHub) Extras.openHub(5); else openBook();
    } else if (a === 'emissary') {
      if (window.Emissary) Emissary.open(); else talk(h);
    } else if (a === 'hall') {
      openHall();
    } else if (a === 'grotto') {
      openGrotto();
    } else if (a === 'servant') {
      openServant();
    } else if (a === 'voyage') {
      g.state = 'map'; g.mapTab = 0; sfx('map');
    } else if (a === 'dig' || a === 'duel' || a === 'lock') {
      startChallenge(h);
    } else {
      talk(h);
    }
    syncChrome();
  }

  function talk(h) {
    D.sel = null;
    var isl = window.World && D.islandId ? World.islandById(D.islandId) : null;
    if (window.Portraits && Portraits.talkDiorama) {
      var ctx = { islandId: D.islandId, slug: D.slug, region: (isl && isl.region) || null, name: D.data ? D.data.name : '' };
      if (Portraits.talkDiorama(h, ctx)) { sfx('talk'); return; }
    }
    D.dlg = { h: h, line: 0, lines: h.lines && h.lines.length ? h.lines : [h.blurb || 'THE ISLES KEEP THEIR SECRETS.', 'COME BACK WHEN THE TIDE TURNS.'] };
    sfx('talk');
  }

  /* ------------------------------------------------------------ K-11 and the Reaper */
  function hoardTier() { return window.Crew && Crew.S ? (Crew.S.hoardTier | 0) || 1 : 1; }
  function legendProgress() {
    try { if (window.Extras && Extras.maxedGuilds) return Extras.maxedGuilds(); } catch (e) { }
    return 0;
  }
  function legendOpen() {
    try { return !!(window.Extras && Extras.legendUnlocked && Extras.legendUnlocked()); } catch (e) { return false; }
  }
  function openHall() {
    D.sel = null; D.dlg = null; D.book = false;
    D.modal = { type: 'hall', t: 0, msg: '' };
    sfx('ui');
  }
  function openGrotto() {
    D.sel = null; D.dlg = null; D.book = false;
    D.modal = { type: 'grotto', t: 0, msg: '' };
    sfx('ui');
  }
  function openServant() {
    D.sel = null; D.dlg = null; D.book = false;
    D.modal = { type: 'servant', t: 0, msg: '' };
    sfx('ui');
  }
  function mBtn(ctx, x, y, w, h, label, kind, fn) {
    panel(ctx, x, y, w, h, kind || 'wood');
    text(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), { color: kind === 'parch' ? 'ink' : 'gold', align: 'center', shadow: kind === 'parch' ? null : 'dark' });
    var U = tapUnits(), hh = Math.max(h, U), hw = Math.max(w, U);
    D.buttons.push({ x: clamp(x + (w - hw) / 2, 0, W - hw), y: clamp(y + (h - hh) / 2, 0, H - hh), w: hw, h: hh, fn: fn, label: label });
  }
  function closeModal() { D.modal = null; sfx('ui'); }
  function hallAction() {
    if (!window.Crew || !Crew.unlockNextTier) { sfx('error'); return; }
    var m = D.modal; if (!m) return;
    var r = Crew.unlockNextTier();
    m.msg = r && r.msg ? r.msg : (r && r.ok ? 'THE HALL GROWS.' : 'THE HOARD IS SHORT.');
    sfx(r && r.ok ? 'chest' : 'error');
    if (r && r.ok && window.Game && Game.save) Game.save();
  }
  function drawHall(ctx) {
    var m = D.modal, tier = hoardTier(), next = (window.Crew && Crew.TIERS) ? Crew.TIERS[tier] : null;
    panel(ctx, 36, 22, 408, 276, 'parch');
    text(ctx, 'THE GRAND SEA DOG', 240, 30, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, 'CREW HOARD ' + (window.Crew ? Crew.hoard() : 0) + ' G   -   FOUR STAGES', 240, 50, { color: 'brown', align: 'center', shadow: null });
    var rows = [];
    (window.Crew && Crew.TIERS ? Crew.TIERS : []).forEach(function (t) {
      rows.push({ n: t.n, name: t.name, cost: t.cost, open: tier >= t.n, desc: t.desc });
    });
    rows.forEach(function (r, i) {
      var y = 66 + i * 42;
      R(ctx, 54, y, 372, 36, r.open ? '#cfe8d0' : r.n === tier + 1 ? '#f0e0b0' : '#e4d8bc');
      R(ctx, 54, y, 372, 1, '#8a7448'); R(ctx, 54, y + 35, 372, 1, '#8a7448');
      text(ctx, 'STAGE ' + r.n + '  ' + r.name, 62, y + 5, { color: r.open ? 'green' : 'ink', shadow: null });
      text(ctx, r.desc, 62, y + 16, { color: 'brown', shadow: null });
      text(ctx, r.open ? 'OPEN' : r.cost + ' G', 416, y + 10, { color: r.open ? 'green' : 'brown', align: 'right', shadow: null });
    });
    text(ctx, m.msg || (next ? 'THE NEXT STAGE WAITS FOR THE CREW HOARD.' : 'THE HALL IS WHOLE.'), 240, 248, { color: m.msg && /SHORT|NEEDS/.test(m.msg) ? 'red' : 'brown', align: 'center', shadow: null });
    if (next) {
      var can = (window.Crew ? Crew.hoard() : 0) >= next.cost;
      var label = can ? 'FUND STAGE ' + next.n + ' - ' + next.cost + ' G' : 'NEED ' + next.cost + ' G - STAGE ' + next.n;
      mBtn(ctx, 58, 268, 228, 24, label, can ? 'wood' : 'parch', hallAction);
    } else {
      mBtn(ctx, 58, 268, 228, 24, legendOpen() ? 'ENTER THE SPECTRAL GROTTO' : 'SPECTRAL GROTTO: ' + legendProgress() + '/3 GUILDS', legendOpen() ? 'wood' : 'parch', function () { if (legendOpen() && window.Legend) { closeAll(); Legend.open(); } });
    }
    mBtn(ctx, 300, 268, 126, 24, 'LEAVE', 'dark', closeModal);
  }
  function drawGrotto(ctx) {
    var m = D.modal, open = legendOpen(), n = legendProgress();
    panel(ctx, 40, 30, 400, 260, 'parch');
    text(ctx, 'THE SPECTRAL GROTTO', 240, 38, { color: 'ink', align: 'center', scale: 2, shadow: null });
    /* cold stair and ghost fire, flat pixel blocks */
    R(ctx, 200, 78, 80, 54, '#2a1f45'); R(ctx, 208, 78, 64, 44, '#3d2b5c');
    for (var s = 0; s < 5; s++) { R(ctx, 208 + s * 5, 78 + s * 8, 64 - s * 10, 8, s % 2 ? '#4a3470' : '#5a3f86'); }
    for (var f = 0; f < 8; f++) { var fx = 214 + (f * 17) % 58, fy = 120 - Math.round(Math.abs(Math.sin(D.t * 2 + f)) * 12); R(ctx, fx, fy, 2, 3, f % 2 ? '#9ffcff' : '#4fd8e6'); }
    text(ctx, open ? 'THE STAIRS ARE OPEN. RAMSEY WAITS BELOW.' : 'THE HATCH IS COLD. THE OLD CREW SEALED IT.', 240, 146, { color: open ? 'green' : 'brown', align: 'center', shadow: null });
    text(ctx, open ? "ATHENA'S FORTUNE VOYAGE: RELIC DIG, ARENA DUEL, CARGO RUN." : 'OPEN IT WITH THREE GUILDS AT LEVEL 50 (' + n + '/3).', 240, 162, { color: 'brown', align: 'center', shadow: null });
    text(ctx, m.msg || 'THE GROTTO REMEMBERS EVERY PIRATE LEGEND.', 240, 180, { color: 'brown', align: 'center', shadow: null });
    mBtn(ctx, open ? 64 : 104, 250, open ? 220 : 272, 26, open ? 'ENTER THE SPECTRAL GROTTO' : 'NOT YET A PIRATE LEGEND', open ? 'wood' : 'parch',
      function () { if (open && window.Legend) { closeAll(); Legend.open(); } else { D.modal.msg = 'THREE GUILDS AT LEVEL 50 OPEN THE HATCH.'; sfx('error'); } });
    mBtn(ctx, 310, 250, 116, 26, 'LEAVE', 'dark', closeModal);
  }
  function servantValue() {
    var g = G(); if (!g || !g.sloop || !g.sloop.chests) return 0;
    var reaper = window.Emissary && Emissary.active && Emissary.active() === 'reaper';
    return g.sloop.chests.reduce(function (n, c) { return n + Math.round(VALUE[c.tier | 0] * (c.ashen ? 1.5 : 1) * (reaper ? 1.25 : 1)); }, 0);
  }
  function drawServant(ctx) {
    var m = D.modal, g = G(), n = g && g.sloop && g.sloop.chests ? g.sloop.chests.length : 0;
    var reaper = window.Emissary && Emissary.active && Emissary.active() === 'reaper';
    panel(ctx, 40, 26, 400, 268, 'parch');
    text(ctx, 'THE SERVANT OF THE FLAME', 240, 34, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, "THE REAPER'S HIDEOUT  -  I-12", 240, 54, { color: 'brown', align: 'center', shadow: null });
    /* bone altar and crimson candle, flat pixels */
    R(ctx, 186, 78, 108, 34, '#3a0407'); R(ctx, 192, 82, 96, 8, '#7a0d12'); R(ctx, 198, 90, 84, 18, '#2a1410');
    for (var b = 0; b < 7; b++) { R(ctx, 200 + b * 12, 86, 3, 22, '#e8e0cc'); R(ctx, 199 + b * 12, 84, 5, 3, '#f4ecd8'); }
    R(ctx, 236, 70, 8, 10, '#c2351a'); R(ctx, 238, 64, 4, 7, Math.floor(D.t * 8) % 2 ? '#ffba08' : '#f08a1c');
    text(ctx, 'ALL LOOT IS TAKEN. THE FLAG DECIDES THE PRICE.', 240, 118, { color: 'ink', align: 'center', shadow: null });
    text(ctx, reaper ? 'REAPER FLAG  x' + Emissary.mult().toFixed(2) + '  + 25% SERVANT BONUS' : 'NO REAPER FLAG  -  NO BONUS', 240, 132, { color: reaper ? 'green' : 'red', align: 'center', shadow: null });
    text(ctx, 'HOLD ' + n + ' LOOT   VALUE ' + servantValue() + ' G', 240, 150, { color: 'brown', align: 'center', shadow: null });
    if (n) {
      var list = g.sloop.chests.slice(0, 4);
      list.forEach(function (c, i) { text(ctx, (c.ashen ? 'ASHEN ' : '') + ['CASTAWAY', 'SEAFARER', 'MARAUDER', 'CAPTAIN'][c.tier | 0] + ' CHEST', 78 + (i % 2) * 170, 168 + Math.floor(i / 2) * 12, { color: 'brown', shadow: null }); });
      if (n > 4) text(ctx, '+' + (n - 4) + ' MORE', 240, 192, { color: 'brown', align: 'center', shadow: null });
    }
    text(ctx, m.msg || (n ? 'THE SERVANT WAITS, PALM OPEN.' : 'THE SERVANT SEES NO LOOT ABOARD.'), 240, 208, { color: /NO LOOT|NO REAPER/.test(m.msg || '') ? 'red' : 'brown', align: 'center', shadow: null });
    if (n) mBtn(ctx, 54, 236, 236, 28, 'SELL ALL  +' + servantValue() + ' G', 'wood', sellAtServant);
    else mBtn(ctx, 54, 236, 236, 28, 'BRING LOOT NEXT TIME', 'parch', function () { sfx('error'); });
    mBtn(ctx, 304, 236, 122, 28, 'LEAVE', 'dark', closeModal);
  }
  function sellAtServant() {
    var g = G(); if (!g || !g.sloop || !g.sloop.chests || !g.sloop.chests.length) return;
    var reaper = window.Emissary && Emissary.active && Emissary.active() === 'reaper';
    var list = g.sloop.chests.splice(0), base = 0, personal = 0, hoard = 0, rep = 0;
    list.forEach(function (c) {
      var b = Math.round(VALUE[c.tier | 0] * (c.ashen ? 1.5 : 1) * (reaper ? 1.25 : 1));
      base += b;
      if (window.Crew && Crew.turnIn) {
        var out = Crew.turnIn(b, c.tier | 0, REP[c.tier | 0]);
        personal += out.personal; hoard += out.hoard; rep += out.rep;
      }
    });
    if (window.Emissary && Emissary.active && Emissary.active()) {
      Emissary.addGrade(80 + list.length * 40, 'souls');
      if (Emissary.active() === 'reaper') Emissary.addHeat(0.45);
    }
    if (window.Extras) {
      try {
        var sx = Extras.S(); sx.treasure = sx.treasure || {};
        list.forEach(function (c) { sx.treasure[(c.ashen ? 'ashen-' : '') + ['castaway', 'seafarer', 'marauder', 'captain'][c.tier | 0]] = 1; });
        Extras.guildXp('souls', 80 + list.length * 30); Extras.stat('chest', list.length);
        if (window.Cmd && Cmd.check) Cmd.check();
        Extras.save();
      } catch (e) { }
    }
    if (window.Game && Game.g) Game.g.rep += rep;
    if (window.Game && Game.ensureLead) Game.ensureLead('A TAVERN RUMOR');
    if (window.Crew) Crew.logLine('THE SERVANT OF THE FLAME TOOK ' + list.length + ' LOOT FOR ' + base + 'g' + (reaper ? ' UNDER THE REAPER FLAG.' : '.'));
    D.modal.msg = 'SOLD ' + list.length + ' LOOT. +' + personal + ' PERSONAL, +' + hoard + ' HOARD.' + (reaper ? ' THE FLAG PAID BONUS.' : '');
    sfx('chest'); setTimeout(function () { sfx('coin'); }, 140);
    toast(D.modal.msg, 'gold');
    if (window.Game && Game.save) Game.save();
  }
  function drawModal(ctx) {
    var m = D.modal; if (!m) return;
    if (m.type === 'found') return drawFound(ctx);
    if (m.type === 'hall') return drawHall(ctx);
    if (m.type === 'grotto') return drawGrotto(ctx);
    if (m.type === 'servant') return drawServant(ctx);
  }
  function modalTap(x, y) {
    for (var i = D.buttons.length - 1; i >= 0; i--) {
      var b = D.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; }
    }
    if (D.modal && D.modal.type === 'found') { D.modal = null; sfx('ui'); }
  }

  /* The Pass 1 minigame suite runs inside the shared GBA shell. The reward and
     the journal stay here, so every hotspot still pays through one path. */
  function activeCurseKind() {
    var g = G(); if (!g) return null;
    if (g.carry && g.carry.curse) return g.carry.curse;
    var list = g.sloop && g.sloop.chests ? g.sloop.chests : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].curse) return list[i].curse;
    return null;
  }
  function foeVariant(isl) {
    var region = (isl && isl.region) || 'shore';
    if (region === 'roar') return 'ashen';
    if (region === 'frost' || region === 'wilds') return 'shadow';
    var id = (D.islandId || '') + (D.slug || ''), n = 0;
    for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 7;
    return n < 2 ? 'shadow' : 'gilded';
  }
  function startChallenge(h) {
    var d = diffFor(), kind = h.action === 'lock' ? 'lock' : h.action === 'duel' ? 'duel' : 'dig';
    var reward = Math.round((h.reward || 60) * (1 + d.tier * 0.28));
    var c = { h: h, t: 0, kind: kind, marker: 0.12, dir: 1, phase: 'aim', hit: false,
      zone: d.zone, speed: d.speed, reward: reward, hits: 0, misses: 0, msg: '', shake: 0, flash: 0 };
    if (kind === 'lock') { c.dials = d.dials; c.dial = 0; c.picks = 3; }
    else if (kind === 'dig') { c.strikes = 3; c.hits = 0; }
    else { c.rounds = 3; c.hearts = 3; }
    D.challenge = c; D.sel = null;
    if (window.Minigame) {
      var isl = null;
      try { isl = window.World && World.islandById ? World.islandById(D.islandId) : null; } catch (e) { }
      var region = (isl && isl.region) || 'shore';
      var curse = kind === 'lock' ? activeCurseKind() : null;
      /* a cursed chest opens as a pin-tumbler lock plus the shanty soothe; a
         clean lock is an ancient vault in the ruins and a plain lock elsewhere */
      var mgKind = kind, seed = 0, key = (h.id || '') + (D.slug || '');
      for (var q = 0; q < key.length; q++) seed = (seed * 31 + key.charCodeAt(q)) % 11;
      if (kind === 'lock') mgKind = curse ? 'lock' : (region === 'ancient' || seed >= 6) ? 'vault' : 'lock';
      c.mg = true;
      Minigame.open({
        kind: mgKind, name: h.name || 'ISLAND CHALLENGE', tier: d.tier,
        region: region, reward: reward, curse: curse,
        riddle: (h.lines && h.lines[0]) || '',
        variant: kind === 'duel' ? foeVariant(isl) : 'gilded',
        lord: kind === 'duel' && d.tier >= 3,
        onWin: function (mg) { c.misses = mg.misses | 0; c.hits = 3; return challengeWin(c); },
        onLose: function () { challengeLose(c); },
        onClose: function () { closeAll(); }
      });
    }
    sfx('ui');
  }
  /* HUNT: the boss arena with a single beast, hosted like any other diorama challenge. */
  function hunt(o) {
    if (!activePlay() || D.intro || D.challenge || !window.Minigame || !Minigame.openBoss || !window.BossArena) return false;
    D.sel = null; D.drag = null; D.pinch = null; D.pointers = {};
    D.challenge = { mg: true, kind: 'hunt', phase: 'aim', shake: 0, flash: 0, t: 0 };
    try {
      Minigame.openBoss({
        host: 'diorama', variant: 'gilded', region: o.region, reward: o.reward, hunt: o.hunt,
        onWin: o.onWin, onLose: o.onLose, onClose: function () { closeAll(); }
      });
    } catch (e) { D.challenge = null; console.warn('[diorama] hunt failed', e); return false; }
    return true;
  }
  /* A hit is a stop in the gold band. Digging needs three firm strikes; a
     vault turns one dial per hit and breaks a pick on a miss; a duel needs
     three clean parries. The reward grows with the region tier and a clean run. */
  function challengeTap() {
    var c = D.challenge; if (!c) return;
    if (c.mg && window.Minigame && Minigame.active()) { Minigame.a(); return; }
    if (c.phase === 'done') { closeAll(); return; }
    var inZone = c.marker > 0.5 - c.zone && c.marker < 0.5 + c.zone;
    c.t = 0; c.marker = 0.12; c.dir = 1; c.flash = 0.22;
    if (inZone) {
      c.hits++; sfx(c.kind === 'lock' ? 'clunk' : 'dig');
      setTimeout(function () { sfx('coin'); }, 90);
      c.shake = 3;
      if (c.kind === 'lock') {
        c.dial++;
        if (c.dial >= c.dials) return challengeWin(c);
        c.msg = 'DIAL ' + (c.dial + 1) + ' OF ' + c.dials + ' - CLICK!';
      } else if (c.kind === 'dig') {
        c.strikes--;
        if (c.hits >= 3) return challengeWin(c);
        c.msg = c.strikes ? 'STRIKE ' + (c.hits + 1) + ' OF 3 - THE SAND GIVES WAY.' : 'THE HOLE IS EMPTY.';
        if (!c.strikes) return challengeLose(c);
      } else {
        c.rounds--;
        if (!c.rounds) return challengeWin(c);
        c.msg = 'PARRY! ' + c.rounds + ' MORE.';
      }
    } else {
      c.misses++; c.shake = 6; c.marker = 0.12;
      sfx('error');
      if (c.kind === 'lock') {
        c.picks--;
        if (c.picks <= 0) return challengeLose(c);
        c.msg = 'A PICK SNAPS. ' + c.picks + ' LEFT.';
      } else if (c.kind === 'dig') {
        c.strikes--;
        if (c.strikes <= 0) return challengeLose(c);
        c.msg = 'MISSED THE MARK. ' + c.strikes + ' STRIKES LEFT.';
      } else {
        c.hearts--;
        if (c.hearts <= 0) return challengeLose(c);
        c.msg = 'HIT! ' + c.hearts + ' HEARTS LEFT.';
      }
    }
  }
  function challengeWin(c) {
    c.phase = 'done'; c.hit = true; c.shake = 5;
    var clean = c.misses === 0, reward = Math.round(c.reward * (clean ? 1.25 : 1));
    c.paid = reward;
    sfx('chest'); setTimeout(function () { sfx('coin'); }, 150);
    if (window.Crew && Crew.addPersonal) { try { Crew.addPersonal(reward); } catch (e) { } }
    else if (window.Game && Game.g) Game.g.gold += reward;
    if (window.Extras) { try { Extras.guildXp(c.kind === 'duel' ? 'souls' : 'hoarders', 50 + tierOf() * 20); Extras.stat('journal', 1); } catch (e) { } }
    c.msg = (clean ? 'CLEAN ' : '') + (c.kind === 'lock' ? 'VAULT OPEN!' : c.kind === 'duel' ? 'DUEL WON!' : 'CHEST FOUND!') + '  +' + reward + ' GOLD';
    if (window.Ammo && Ammo.add && (c.kind === 'dig' || c.kind === 'lock')) { Ammo.add(1); c.msg += '  +1 SPECIAL SHOT'; }
    toast(c.msg, 'gold');
    if (c.kind === 'dig' && window.Game && Game.completeMapAt) { try { Game.completeMapAt(D.islandId); } catch (e) { } }
    return reward;
  }
  function challengeLose(c) {
    c.phase = 'done'; c.hit = false; c.shake = 7;
    sfx('error');
    c.msg = c.kind === 'lock' ? 'THE LAST PICK SNAPS. THE VAULT STAYS SHUT.' : c.kind === 'duel' ? 'THE CAPTAIN BEATS YOU BACK. TRY AGAIN.' : 'NOTHING BUT WET SAND. TRY AGAIN.';
    toast('MISSED: ' + c.msg, 'grey');
  }

  /* ------------------------------------------------------------ secrets */
  function triggerSecret(sec) {
    if (!sec) return;
    var book = foundFor(D.slug);
    D.secretFx = { sec: sec, t: 0, fresh: !book[sec.id], done: false };
    if (!book[sec.id]) {
      book[sec.id] = Date.now();
      saveBook();
      sfx('chest');
      setTimeout(function () { sfx('coin'); }, 180);
      var r = sec.reward || 40;
      if (window.Crew && Crew.addPersonal) { try { Crew.addPersonal(r); } catch (e) { } }
      if (window.Extras) { try { Extras.guildXp('merchant', 45); Extras.stat('journal', 1); } catch (e) { } }
      /* every chart secret is a Field Journal page, so FIELD SCHOLAR can be earned on the chart */
      try {
        var fj = Extras.S().field.found; fj['sec:' + D.slug + ':' + sec.id] = Date.now();
        toast('FIELD JOURNAL ' + Object.keys(fj).length + ': ' + String(sec.name || 'SECRET').slice(0, 24), 'gold');
        if (window.Extras.save) Extras.save();
        if (window.Cmd && Cmd.check) Cmd.check();
      } catch (e3) { }
    } else {
      sfx('ui');
    }
  }

  /* ------------------------------------------------------------ the opening arc */
  /* the bottle sits on the wet sand band above the painted shoreline (mound base on
     the wet sand, cork and glass tilted above); the captain wakes to the left */
  var INTRO_BOTTLE = { x: 2030, y: 1074 };
  var INTRO_CAP = { x: 1916, y: 1132 };
  /* Larinna waits on the front porch of the Captain's Head Tavern; the captain stands on the front steps. */
  var INTRO_LAR = { x: 1322, y: 966 };
  var INTRO_HARBOR_CAP = { x: 1248, y: 1002 };  /* captain on the tavern front steps before the walk */
  var INTRO_MOOR = { x: 260, y: 1450 };        /* moored furled sloop in clear water below the SW pier (World.GOLDEN_MOOR) */
  var INTRO_CAM = { x: 1962, y: 1108 };
  /* tavern framing: whole tavern door, Larinna and the captain above the offer box */
  var INTRO_LAR_CAM = { x: 1285, y: 982 };
  var INTRO_HARBOR_CAM = { x: 320, y: 1415 };
  var INTRO_ZOOM = 4.6;
  var INTRO_TAVERN_ZOOM = 4.0;
  var INTRO_WALK_ZOOM = 3.0;
  var INTRO_HARBOR_ZOOM = 4.55;
  /* Painted footbridge route: tavern door -> hub bridge -> SW islet -> pier -> sloop. */
  var INTRO_WALK_PATH = [
    { x: 1248, y: 1002 }, { x: 1160, y: 1010 }, { x: 1070, y: 1010 },
    { x: 1050, y: 980 }, { x: 900, y: 1125 }, { x: 754, y: 1280 },
    { x: 650, y: 1315 }, { x: 540, y: 1310 }, { x: 465, y: 1260 },
    { x: 425, y: 1238 }, { x: 404, y: 1290 }, { x: 365, y: 1340 },
    { x: 328, y: 1396 }, { x: 292, y: 1438 }, { x: 274, y: 1458 }
  ];
  var INTRO_WALK_SEC = 3.4;
  var INTRO_LINE = 'Huh? My ship… That ghostly ferry… Where am I?';
  function introBottleDone() {
    if (D.intro) D.intro.bottleDone = true;
    try { if (window.Arc && Arc.markBottleDone) Arc.markBottleDone(); } catch (e) { }
  }
  var INTRO_HARBOR_SLOOP = 176;
  var INTRO_HARBOR_ANGLE = 2;                 /* 45 degrees, same lane as openHeading at the mooring */
  var INTRO_PAN_TIME = 1.5;

  function introNote() {
    if (window.Arc && Arc.note) return Arc.note();
    return ['FIND OUR CAMP AT SEA DOGS.', "WE'VE GONE TO MELT THE GOLD HOARDER.", 'THE SEAS ARE YOURS NOW.', '', '-- MISTER McFLY XXVI'];
  }
  function introGold() { return (window.Crew && Crew.personal) ? Crew.personal() : (G() ? G().gold : 0); }
  function introPoint(p) {
    var v = view();
    return { x: (p.x - D.cx) * v + W / 2, y: (p.y - D.cy) * v + H / 2 };
  }
  function introBtn(ctx, x, y, w, h, label, kind, fn) {
    panel(ctx, x, y, w, h, kind || 'dark');
    text(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), {
      color: kind === 'parch' ? 'ink' : 'gold', align: 'center', shadow: kind === 'parch' ? null : 'dark'
    });
    var U = tapUnits(), hw = Math.max(w, U), hh = Math.max(h, U), S = stageBounds();
    D.buttons.push({
      x: clamp(x + (w - hw) / 2, S.x0, S.x1 - hw), y: clamp(y + (h - hh) / 2, S.y0, S.y1 - hh),
      w: hw, h: hh, fn: fn, label: label
    });
  }
  function retryChart() {
    if (!D.slug) return;
    D.data = null; D.loading = true; D.buttons = []; D.sel = null; D.modal = null; D.dlg = null;
    var rec = fetchData(D.slug);
    D.rec = rec; D.data = rec.data;
    if (rec.state === 'ready') startView(rec);
    sfx('ui'); toast('RETRYING CHART...', 'teal');
  }
  function exitIntroToSea() {
    if (!D.intro) { leave(); return; }
    /* The normal opening buys the sloop. Keep that result if the chart itself
       failed, so the error exit leaves a playable sea instead of a broken arc. */
    try {
      if (window.Arc && Arc.sloopBought && !Arc.sloopBought() && Arc.buySloop) Arc.buySloop();
    } catch (e) { }
    finishIntro();
  }
  function drawChartWait(ctx) {
    D.buttons = [];
    var err = D.rec && D.rec.state === 'error';
    panel(ctx, 88, 90, 304, 138, 'parch');
    text(ctx, err ? 'CHART MISSING' : 'CHARTING...', 240, 104, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, err ? 'THE GOLDEN SANDS CHART DID NOT LOAD.' : 'THE HARBOR CHART IS ON ITS WAY.', 240, 130, { color: 'brown', align: 'center', shadow: null });
    if (err) {
      introBtn(ctx, 94, 160, 140, 28, 'RETRY', 'parch', retryChart);
      introBtn(ctx, 246, 160, 140, 28, 'EXIT TO SEA', 'dark', exitIntroToSea);
    } else {
      introBtn(ctx, 150, 160, 180, 28, 'EXIT TO SEA', 'dark', exitIntroToSea);
    }
    text(ctx, 'EXIT TO SEA BUYS THE STARTER SLOOP FOR 2,000 G.', 240, 204, { color: 'brown', align: 'center', shadow: null });
  }
  function drawChartMissing(ctx) {
    D.buttons = [];
    var err = D.rec && D.rec.state === 'error';
    panel(ctx, 88, 90, 304, 138, 'parch');
    text(ctx, err ? 'CHART MISSING' : 'CHARTING...', 240, 104, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, err ? 'THE ISLAND CHART DID NOT LOAD.' : 'THE ISLAND CHART IS ON ITS WAY.', 240, 130, { color: 'brown', align: 'center', shadow: null });
    if (err) introBtn(ctx, 94, 160, 140, 28, 'RETRY', 'parch', retryChart);
    introBtn(ctx, 246, 160, 140, 28, 'BACK TO SEA', 'dark', leave);
    text(ctx, 'YOU CAN ALWAYS RETURN FROM THE CHART.', 240, 204, { color: 'brown', align: 'center', shadow: null });
  }
  function introTop(ctx, label) {
    var S = stageBounds();
    var tw = Math.min(S.w - 128, String(label).length * 6 + 18);
    panel(ctx, S.x0 + 6, S.y0 + 6, tw, 24, 'dark');
    RC(ctx, '#d4a84f', S.x0 + 11, S.y0 + 11, 2, 2);
    text(ctx, label, S.x0 + 17, S.y0 + 15, { color: 'bone', shadow: 'dark' });
    introBtn(ctx, S.x1 - 6 - 84, S.y0 + 6, 84, 24, 'SKIP >', 'dark', introSkip);
  }
  /* Crisp GBA speech-bubble indicator above Larinna: parchment fill, brass rim,
     1px dark outline and ink exclamation. Clear of her hat and face. */
  function introPin(ctx, x, y, t) {
    /* hover to the upper-right of her hat so the top harbour strip never covers it */
    var bx = Math.round(x) + 28, by = Math.round(y - 26 + Math.sin(t * 3.2) * 2);
    var pulse = (t * 1.15) % 1;
    for (var i = 0; i < 16; i++) {
      if (i % 2) continue;
      var a = i / 16 * Math.PI * 2, r = 15 + pulse * 7;
      RC(ctx, 'rgba(249,199,79,' + (0.55 * (1 - pulse)).toFixed(2) + ')', bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.85, 1, 1);
    }
    /* tail angled down-left toward her hat, behind the bubble body */
    RC(ctx, '#14100c', bx - 10, by + 9, 9, 3);
    RC(ctx, '#14100c', bx - 8, by + 12, 5, 3);
    RC(ctx, '#14100c', bx - 7, by + 15, 3, 1);
    RC(ctx, '#efe3c6', bx - 9, by + 9, 7, 2);
    RC(ctx, '#efe3c6', bx - 7, by + 11, 3, 2);
    RC(ctx, '#efe3c6', bx - 6, by + 13, 1, 1);
    /* rounded 1px dark outline */
    RC(ctx, '#14100c', bx - 7, by - 11, 15, 21);
    RC(ctx, '#14100c', bx - 9, by - 9, 19, 17);
    /* brass rim */
    RC(ctx, '#8a6a22', bx - 7, by - 10, 15, 19);
    RC(ctx, '#8a6a22', bx - 8, by - 8, 17, 15);
    /* parchment face with top highlight and lower shade */
    RC(ctx, '#efe3c6', bx - 6, by - 9, 13, 17);
    RC(ctx, '#efe3c6', bx - 7, by - 7, 15, 13);
    RC(ctx, '#fff6de', bx - 5, by - 8, 11, 1);
    RC(ctx, '#d4a84f', bx - 5, by + 6, 11, 1);
    /* ink exclamation */
    RC(ctx, '#14100c', bx - 1, by - 6, 3, 8);
    RC(ctx, '#5a4630', bx, by - 5, 1, 5);
    RC(ctx, '#14100c', bx - 1, by + 4, 3, 3);
    /* tiny sparkle cue */
    if (Math.sin(t * 5) > 0.2) { RC(ctx, '#fff3b0', bx + 11, by - 10, 2, 2); RC(ctx, '#f9c74f', bx + 12, by - 11, 1, 1); }
  }
  function introCaptain(ctx, x, y, dir, frame) {
    var sets = null;
    try { if (window.Cosmetics && Cosmetics.artFor) sets = Cosmetics.artFor(); } catch (e) { }
    var rows = sets || (window.Art && Art.pirate) || null;
    var frs = rows && rows[dir || 'down'];
    var img = frs && frs.length ? frs[(frame || 0) % frs.length] : (rows && rows.down && rows.down[0] ? rows.down[0] : null);
    /* grounded contact shadow: soft dithered spread, a tighter body pool, and a crisp heel line */
    x = Math.round(x); y = Math.round(y);
    dith(ctx, 'rgba(8,18,24,.24)', x - 14, y - 2, 29, 7, 0);
    RC(ctx, 'rgba(8,18,24,.36)', x - 10, y - 1, 21, 4);
    RC(ctx, 'rgba(4,10,14,.52)', x - 6, y + 1, 13, 2);
    /* 48x64 raster source drawn at the 32x40 world footprint, feet planted on the painting */
    if (img) ctx.drawImage(img, 0, 0, 48, 64, x - 16, y - 39, 32, 40);
  }
  /* Hand-placed shoreline bottle: a corked green glass message bottle lying tilted on the
     beach, its lower flank half buried under a wind-blown sand drift. 1px ink outline,
     4-tone glass, cork and sand ramps, a rolled note with a red seal inside the glass and
     a soft dithered shadow that fades into the painted sand. */
  function introBottleArt(ctx, x, y) {
    x = Math.round(x); y = Math.round(y);
    var baseX = -20, baseY = 7, dx = 0.82, dy = -0.57, nx = 0.57, ny = 0.82;
    var fills = {};
    function put(px, py, col) { if (col) fills[px + ',' + py] = col; }
    /* bottle silhouette: rounded base, straight body, curved shoulder, neck, lip ring, cork */
    for (var py = -27; py <= 20; py++) {
      for (var px = -36; px <= 30; px++) {
        var wx = px - baseX, wy = py - baseY;
        var al = wx * dx + wy * dy, ac = wx * nx + wy * ny;
        if (al < 0 || al > 50.5) continue;
        var r = 0, mat = '';
        if (al <= 24) {
          if (al < 2.2) {
            var bd = 2.2 - al;
            r = 4.4 + Math.sqrt(Math.max(0, 4.84 - bd * bd));
          } else r = 6.6;
          mat = 'glass';
        } else if (al <= 34) {
          var k = (al - 24) / 10;
          r = 2.7 + 3.9 * Math.pow(1 - k, 1.7);
          mat = 'glass';
        } else if (al <= 42) {
          r = 2.7; mat = 'glass';
        } else if (al <= 45) {
          r = 3.55; mat = 'glass';
        } else {
          r = 2.45 - ((al - 45) / 5.5) * 0.55;
          mat = 'cork';
        }
        if (!r) continue;
        if (mat === 'glass' && al > 42 && al <= 45) {
          var lk = Math.min(al - 42, 45 - al);
          if (lk < 1) r = 2.7 + 0.85 * Math.max(0, lk);
        }
        var edge = r - Math.abs(ac);
        if (edge < -0.1) continue;
        var col;
        if (mat === 'cork') {
          if (edge < 0.8) col = '#6f4524';
          else if (ac < -0.9) col = '#e0b277';
          else if (ac < 0.4) col = '#b98247';
          else col = '#8d5a2e';
          if (al > 49 && ac < -0.3) col = '#e9c38c';
        } else if (edge < 0.9) {
          col = '#173a2c';
        } else if (al < 4) {
          col = '#183d2f';
        } else if (al > 42 && al <= 45) {
          if (ac < -1.4) col = '#8fc3a0';
          else if (ac < 0.2) col = '#4e9170';
          else col = '#24513e';
        } else {
          var noteHalf = 1.85 * Math.sqrt(Math.max(0, 1 - Math.pow((al - 13.5) / 9.2, 2)));
          var inNote = false, nearNote = false, na = ac - 0.35;
          if (al >= 4.5 && al <= 23.5) {
            if (Math.abs(na) <= noteHalf) inNote = true;
            else if (Math.abs(na) <= noteHalf + 0.95) nearNote = true;
          }
          if (inNote && edge > 1.5) {
            if (al >= 11.8 && al <= 13.6) col = na < -0.3 ? '#c8483a' : '#9d2622';
            else if (na < -0.7) col = '#f6ebc8';
            else if (na < 0.5) col = '#e8d8ad';
            else col = '#c9b27e';
          } else if (nearNote && edge > 1.3) {
            col = '#1e4937';
          } else {
            if (ac < -3.3) col = '#559a77';
            else if (ac < -1.7) col = '#438668';
            else if (ac < 0.2) col = '#367659';
            else if (ac < 2.8) col = '#2b6049';
            else col = '#204b39';
            if (ac >= -3.3 && ac < -1.7 && ((px + py) & 1) && edge > 1.4) col = '#367659';
            if (ac >= 0.2 && ac < 2.8 && ((px + py) & 1) && edge > 1.4) col = '#275844';
            if (al > 7 && al < 36 && ac < -(r - 2.0) && ac > -(r - 3.4) && edge > 1.0) col = ((px + py) % 3) ? '#9bcdb0' : '#c6e4cf';
            if (al > 35 && al < 42 && ac < -1.0 && ac > -2.0 && edge > 1.0) col = ((px + py) & 1) ? '#9bcdb0' : '#6aa98a';
            if (al > 27 && al < 33 && ac < -1.1 && ac > -2.2) col = '#eef6e2';
            if (al < 6 && edge < 2.4) col = edge < 1.6 ? '#173a2c' : '#24503d';
          }
        }
        put(px, py, col);
      }
    }
    /* 1px ink outline around the whole bottle */
    var sprite = {}, key, sp;
    for (key in fills) if (Object.prototype.hasOwnProperty.call(fills, key)) sprite[key] = fills[key];
    for (key in fills) {
      if (!Object.prototype.hasOwnProperty.call(fills, key)) continue;
      sp = key.split(','); var qx = +sp[0], qy = +sp[1];
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        var nk = (qx + ox) + ',' + (qy + oy);
        if (!fills[nk] && !sprite[nk]) sprite[nk] = '#14100c';
      }
    }
    /* soft cast shadow under the bottle body and drift, dithered so it never reads as a hard blob */
    for (var sy = 5; sy <= 19; sy++) {
      for (var sx = -32; sx <= 12; sx++) {
        var ex = (sx + 10) / 22, ey = (sy - 12) / 6.2;
        if (ex * ex + ey * ey > 1) continue;
        if (((sx + sy) & 1) === 0) RC(ctx, 'rgba(88,62,30,.24)', x + sx, y + sy, 1, 1);
      }
    }
    for (key in sprite) {
      if (!Object.prototype.hasOwnProperty.call(sprite, key)) continue;
      sp = key.split(',');
      RC(ctx, sprite[key], x + (+sp[0]), y + (+sp[1]), 1, 1);
    }
    /* wind-blown drift hugging the lower flank; crest highlights, shaded lee side and a
       dithered fringe that dissolves into the painted beach instead of a closed mound */
    function driftHeight(px) {
      var main = 0;
      if (px >= -30 && px <= 4) {
        var t = (px + 30) / 34, c = 0.58;
        if (t < c) main = 9.6 * Math.pow(Math.sin((t / c) * Math.PI / 2), 1.35);
        else main = 9.6 * Math.pow(Math.cos(((t - c) / (1 - c)) * Math.PI / 2), 1.15);
      }
      var tail = 2.4 * Math.exp(-Math.pow((px + 26) / 6.5, 2));
      var ripple = 0.55 * Math.sin(px * 0.68 + 0.4) + 0.35 * Math.sin(px * 1.27 + 1.7);
      return main + tail + ripple;
    }
    for (var dpx = -34; dpx <= 10; dpx++) {
      var dh = driftHeight(dpx);
      if (dh < 0.9) continue;
      var top = 14.6 - dh;
      var fringe = dh < 2.2;
      var y1 = Math.max(Math.ceil(top), -12), y2 = 17;
      for (var dpy = y1; dpy <= y2; dpy++) {
        var row = dpy - top;
        if (dpy >= 16 && ((dpx + dpy) & 1)) continue;
        if (fringe && ((dpx + dpy) & 1)) continue;
        var sh = clamp((dpx + 8) / 26 + row / 17, 0, 1);
        var scol;
        if (row < 0.9) scol = ((dpx + dpy) & 1) ? '#f7e8ae' : '#f3dfa0';
        else if (row < 2.0) scol = ((dpx + dpy) & 1) ? '#eed595' : '#e9cf8e';
        else if (row < 3.8) scol = ((dpx + dpy) & 1) ? '#e4c988' : '#e1c483';
        else if (sh > 0.72) scol = ((dpx + dpy) & 1) ? '#d1b170' : '#d8b878';
        else if (sh > 0.5) scol = ((dpx + dpy) & 1) ? '#d8b878' : '#e1c483';
        else scol = ((dpx + dpy) & 1) ? '#e4c988' : '#e9cf8e';
        if (row < 0.9 && dh > 7.5 && ((dpx * 3 + dpy) % 5 === 0)) scol = '#fbf2b9';
        RC(ctx, scol, x + dpx, y + dpy, 1, 1);
      }
      /* thin contact shade on the glass right above the drift line */
      var cy2 = Math.floor(top) - 1;
      if (fills[dpx + ',' + cy2]) RC(ctx, 'rgba(12,24,18,.30)', x + dpx, y + cy2, 1, 1);
    }
    /* scattered grains and two small wet pebbles tie the drift into the beach */
    var grains = [[-29, 16, '#f8e9ae'], [-18, 19, '#c9a96b'], [-7, 21, '#b18e57'], [4, 19, '#fbf2b9'], [13, 16, '#f6e4ab'], [20, 17, '#c4a166'], [10, 21, '#d8b878'], [-25, 12, '#e9cf8f'], [24, 14, '#f3dfa0']];
    grains.forEach(function (q) { RC(ctx, q[2], x + q[0], y + q[1], 1, 1); });
    [[-27, 15], [17, 14]].forEach(function (p) {
      RC(ctx, '#8b7a61', x + p[0], y + p[1] + 1, 4, 1);
      RC(ctx, '#b6a17b', x + p[0] + 1, y + p[1], 3, 1);
      RC(ctx, '#d6c39c', x + p[0] + 1, y + p[1], 1, 1);
      RC(ctx, '#6f604c', x + p[0] + 2, y + p[1] + 2, 2, 1);
    });
  }
  /* Diegetic bobbing pixel chevron beacon above the half-buried bottle; clears after inspection. */
  function introBottleBeacon(ctx, x, y, t) {
    var cx = Math.round(x), top = Math.round(y - 33 + Math.sin(t * 3.6) * 2.4);
    var pulse = (t * 0.85) % 1;
    for (var i = 0; i < 12; i++) {
      if (i % 2) continue;
      var a = i / 12 * Math.PI * 2, r = 13 + pulse * 10;
      RC(ctx, 'rgba(249,199,79,' + (0.55 * (1 - pulse)).toFixed(2) + ')', cx + Math.cos(a) * r, y - 2 + Math.sin(a) * r * 0.5, 1, 1);
    }
    RC(ctx, '#10141f', cx - 7, top, 14, 3); RC(ctx, '#10141f', cx - 5, top + 3, 10, 3); RC(ctx, '#10141f', cx - 3, top + 6, 6, 3); RC(ctx, '#10141f', cx - 1, top + 9, 2, 2);
    RC(ctx, '#f9c74f', cx - 5, top + 1, 10, 2); RC(ctx, '#ffe08a', cx - 3, top + 4, 6, 2); RC(ctx, '#f9c74f', cx - 1, top + 7, 3, 1);
    if (Math.sin(t * 5) > 0.05) {
      RC(ctx, '#fff6d8', cx - 1, top - 8, 2, 5); RC(ctx, '#fff6d8', cx - 4, top - 6, 8, 2);
    }
  }
  /* Crisp GBA parchment dialogue strip with a typewriter reveal of the wake-up line. */
  function introTypeBox(ctx, I, S, full) {
    var line = I.typeLine || INTRO_LINE;
    var bx = S.x0 + 8, bw = S.w - 16;
    var maxChars = Math.max(16, Math.floor((bw - 30) / 12));
    var lines = (window.Art && Art.wrap) ? Art.wrap(line, maxChars) : [line];
    var lh = 22, padTop = 13, bh = padTop + lines.length * lh + 8;
    var by = S.y1 - 10 - bh;
    panel(ctx, bx, by, bw, bh, 'parch');
    /* crisp inner keyline, like a handheld dialogue frame */
    RC(ctx, '#c9b183', bx + 3, by + 3, bw - 6, 1); RC(ctx, '#f4ecd8', bx + 3, by + bh - 4, bw - 6, 1);
    var shown = full ? line.length : Math.min(line.length, Math.floor((I.typeT || 0) * 27));
    var left = shown;
    for (var i = 0; i < lines.length; i++) {
      var txt = lines[i], take = Math.max(0, Math.min(txt.length, left));
      left -= txt.length + 1;
      if (take > 0) text(ctx, txt.slice(0, take), bx + 16, by + padTop + i * lh, { color: 'ink', shadow: null });
    }
    if (shown >= line.length) {
      if (Math.sin((D.t || 0) * 6) > 0) {
        var ax = bx + bw - 18, ay = by + bh - 12;
        RC(ctx, '#5a4630', ax, ay, 7, 2); RC(ctx, '#5a4630', ax + 1, ay + 2, 5, 2); RC(ctx, '#5a4630', ax + 2, ay + 4, 3, 1);
      }
    } else if (Math.floor((D.t || 0) * 8) % 2) {
      var cx2 = bx + 16 + (shown % 1);
      var lastLine = Math.min(lines.length - 1, Math.floor(shown / Math.max(1, maxChars)));
      RC(ctx, '#5a4630', bx + 16 + (shown * 12) % Math.max(120, bw - 32), by + padTop + lastLine * lh + 10, 4, 1);
    }
  }
  function introGlint(ctx, x, y, t) {
    var f = Math.floor(t * 12) % 2;
    R(ctx, f ? '#ffffff' : '#ffe08a', x - 1, y - 8, 2, 5);
    R(ctx, f ? '#ffe08a' : '#ffffff', x - 5, y - 5, 9, 2);
    RC(ctx, '#fffbe0', x + 6, y - 2, 1, 1);
    RC(ctx, '#fffbe0', x - 7, y - 2, 1, 1);
  }
  function drawIntroNote(ctx, S) {
    S = S || stageBounds();
    dith(ctx, 'rgba(3,7,10,.55)', S.x0, S.y0, S.w, S.h, 0);
    var pw = 376, ph = 150;
    var px = Math.round(S.x0 + (S.w - pw) / 2), py = Math.round(S.y0 + (S.h - ph) / 2);
    panel(ctx, px, py, pw, ph, 'parch');
    RC(ctx, '#c9b183', px + 4, py + 4, pw - 8, 1); RC(ctx, '#f4ecd8', px + 4, py + ph - 5, pw - 8, 1);
    text(ctx, 'A MESSAGE IN A BOTTLE', px + pw / 2, py + 16, { color: 'ink', align: 'center', shadow: null });
    RC(ctx, '#8a7448', px + 100, py + 30, pw - 200, 1);
    var note = D.intro.note || introNote(), y = py + 48;
    note.forEach(function (l) {
      if (!l) { y += 6; return; }
      var lines = window.Art && Art.wrap ? Art.wrap(l, 56) : [l];
      lines.slice(0, 3).forEach(function (q) {
        text(ctx, q, px + pw / 2, y, { color: q === note[note.length - 1] ? 'brown' : 'ink', align: 'center', shadow: null });
        y += 11;
      });
      y += 3;
    });
    text(ctx, 'TAP TO ROLL IT UP', px + pw / 2, py + ph - 20, { color: 'brown', align: 'center', shadow: null });
  }
  function introEase(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function introPathPoint(k) {
    var p = INTRO_WALK_PATH, total = 0, i, d;
    for (i = 1; i < p.length; i++) total += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    var dist = clamp(k, 0, 1) * total;
    for (i = 1; i < p.length; i++) {
      d = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
      if (dist <= d || i === p.length - 1) {
        var a = p[i - 1], b = p[i], f = d > 0 ? clamp(dist / d, 0, 1) : 0;
        var dx = b.x - a.x, dy = b.y - a.y;
        var dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        return { x: a.x + dx * f, y: a.y + dy * f, dir: dir };
      }
      dist -= d;
    }
    return { x: p[p.length - 1].x, y: p[p.length - 1].y, dir: 'left' };
  }
  function introLarinnaFigure(ctx, l, withPin) {
    if (window.Portraits && Portraits.figure && Portraits.SP && Portraits.SP.larinna) {
      /* the intro carries its own speech-bubble prompt: hide the built-in mark so
         the two yellow symbols never stack over her hat */
      var lsp = Portraits.SP.larinna;
      if (lsp.mark) {
        lsp = {}; for (var lk in Portraits.SP.larinna) lsp[lk] = Portraits.SP.larinna[lk];
        lsp.mark = false;
      }
      Portraits.figure(ctx, Math.round(l.x), Math.round(l.y), D.t, lsp);
    } else introCaptain(ctx, l.x, l.y);
    if (withPin) introPin(ctx, l.x, l.y - 2, D.t);
  }
  /* the starter sloop rides moored at the SW pier with furled sails (3-layer 3/4 raster ship) */
  function introMooredSloop(ctx, I) {
    ctx.imageSmoothingEnabled = false;
    var m = introPoint(I.moor || INTRO_MOOR);
    var mx = Math.round(m.x), my = Math.round(m.y);
    var bob = Math.round(Math.sin(D.t * 1.9) * 2);
    var iSpec = window.Cosmetics && Cosmetics.shipSpec ? Cosmetics.shipSpec() : { livery: 0, klass: 'sloop' };
    var iSc = INTRO_HARBOR_SLOOP / 144;
    /* hull-footprint waterline seat and foam wash under the furled hull */
    if (window.ShipRaster && ShipRaster.water) ShipRaster.water(ctx, iSpec, mx, my + 14 + bob, iSc, { flip: false, wake: 0 });
    var iDrew = window.ShipRaster && ShipRaster.draw(ctx, iSpec, mx, my + 14 + bob, iSc, { mode: 'moored', flip: false });
    if (!iDrew) {
      if (window.Art && Art.drawSloopLayers) {
        Art.drawSloopLayers(ctx, INTRO_HARBOR_ANGLE, 0, mx, my + bob, INTRO_HARBOR_SLOOP);
      } else {
        var set = window.Art && Art.sloop && Art.sloop.sets && Art.sloop.sets[INTRO_HARBOR_ANGLE];
        if (set && set[0]) ctx.drawImage(set[0], mx - INTRO_HARBOR_SLOOP / 2, my - INTRO_HARBOR_SLOOP / 2 + bob, INTRO_HARBOR_SLOOP, INTRO_HARBOR_SLOOP);
      }
    }
  }
  /* Tavern exterior: Larinna stands outside the Captain's Head; the captain stands nearby. */
  function introTavernScene(ctx, I, withPin) {
    ctx.imageSmoothingEnabled = false;
    var c = introPoint(I.harborCaptain || INTRO_HARBOR_CAP);
    introCaptain(ctx, c.x, c.y);
    var l = introPoint(I.larinna);
    introLarinnaFigure(ctx, l, withPin);
  }
  /* Walk to the ship: the moored sloop waits at the SW pier while the captain crosses the bridges. */
  function introWalkScene(ctx, I) {
    ctx.imageSmoothingEnabled = false;
    introMooredSloop(ctx, I);
    var l = introPoint(I.larinna);
    if (l.x > -24 && l.x < W + 24 && l.y > -30 && l.y < H + 60) introLarinnaFigure(ctx, l, false);
    var wp = I.walkPos || INTRO_WALK_PATH[0];
    var c = introPoint(wp);
    introCaptain(ctx, c.x, c.y, I.walkDir || 'down', Math.floor((I.walkT || 0) * 9) % 4);
  }
  function drawIntroOffer(ctx, S) {
    S = S || stageBounds();
    /* compact bottom-aligned GBA parchment dialogue: 90 px tall, no full-screen modal */
    var px = Math.round(S.x0 + (S.w - 464) / 2), py = S.y1 - 10 - 92;
    panel(ctx, px, py, 464, 92, 'parch');
    RC(ctx, '#c9b183', px + 4, py + 4, 456, 1); RC(ctx, '#f4ecd8', px + 4, py + 86, 456, 1);
    if (!(window.Portraits && Portraits.drawRaster && Portraits.drawRaster(ctx, 'larinna', px + 8, py + 12, 40, 42))) {
      if (window.Portraits && Portraits.BUST && Portraits.BUST.larinna) {
        RC(ctx, '#1b1410', px + 10, py + 14, 36, 36);
        ctx.drawImage(Portraits.BUST.larinna, px + 12, py + 16);
      }
    }
    text(ctx, 'LARINNA', px + 54, py + 10, { color: 'ink', shadow: null });
    text(ctx, "SHIPWRIGHT - THE CAPTAIN'S HEAD", px + 54, py + 22, { color: 'brown', shadow: null });
    var gold = introGold();
    text(ctx, 'POUCH: ' + gold + ' G', px + 452, py + 10, { color: gold >= 2000 ? 'brown' : 'red', align: 'right', shadow: null });
    RC(ctx, '#8a7448', px + 54, py + 34, 398, 1);
    text(ctx, 'STARTER SLOOP', px + 54, py + 40, { color: 'ink', shadow: null });
    text(ctx, '2,000 G', px + 452, py + 40, { color: 'brown', align: 'right', shadow: null });
    text(ctx, 'SHE FLOATS. SHE ANSWERS THE TILLER.', px + 54, py + 52, { color: 'ink', shadow: null });
    if (D.intro.msg) text(ctx, D.intro.msg, px + 54, py + 68, { color: 'red', shadow: null });
    else text(ctx, 'MOORED AT THE SW PIER', px + 54, py + 68, { color: 'brown', shadow: null });
    var canBuy = gold >= 2000;
    introBtn(ctx, px + 280, py + 60, 174, 24, canBuy ? 'BUY SLOOP - 2,000 G' : 'NEED 2,000 G', canBuy ? 'dark' : 'wood',
      canBuy ? introBuy : function () { sfx('error'); D.intro.msg = 'THE POUCH IS SHORT: 2,000 G'; });
  }
  /* Quick eyelid blink wake-up: dithered letterbox lids flutter open into the scene. */
  function introFade(ctx, I) {
    if (!I || !I.placed) return;
    if (I.act !== 'wake') return;
    var wt = I.wakeT || 0;
    function sm(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
    var open;
    if (wt < 0.10) open = 0.02;
    else if (wt < 0.30) open = 0.02 + 0.64 * sm((wt - 0.10) / 0.20);
    else if (wt < 0.40) open = 0.66 - 0.44 * sm((wt - 0.30) / 0.10);
    else if (wt < 0.78) open = 0.22 + 0.78 * sm((wt - 0.40) / 0.38);
    else open = 1;
    if (open >= 0.999) return;
    var S = stageBounds();
    var lid = Math.round((S.h / 2) * (1 - open));
    if (lid <= 0) return;
    var ink = '#060b0e';
    /* solid lids with an ordered dither fringe that reads as eyelashes */
    var band = 9, solid = Math.max(0, lid - band);
    RC(ctx, ink, S.x0, S.y0, S.w, solid);
    RC(ctx, ink, S.x0, S.y1 - solid, S.w, solid);
    var top = S.y0 + solid, bot = S.y1 - solid - band;
    for (var r = 0; r < band; r++) {
      var dens = r / band;
      for (var x = S.x0; x < S.x1; x++) {
        var odd = ((x + r + (r < band / 2 ? 0 : 1)) & 1) === 0;
        if (odd && dens < 0.9) RC(ctx, ink, x, top + r, 1, 1);
        if (odd && dens < 0.9) RC(ctx, ink, x, bot + band - 1 - r, 1, 1);
      }
    }
    RC(ctx, '#1b2430', S.x0, top + band - 1, S.w, 1);
    RC(ctx, '#1b2430', S.x0, bot, S.w, 1);
  }
  function startIntroPan(I) {
    I.pan = { x: D.cx, y: D.cy, zoom: D.zoom };
    I.panT = 0;
  }
  function snapHarbor(I) {
    I.act = 'larinna'; I.t = 0;
    D.cx = INTRO_LAR_CAM.x; D.cy = INTRO_LAR_CAM.y; D.zoom = INTRO_TAVERN_ZOOM;
    clampCam();
  }
  function drawIntro(ctx) {
    var I = D.intro; if (!I) return;
    D.buttons = [];
    ctx.imageSmoothingEnabled = false;
    var S = stageBounds();
    if (I.act === 'note') {
      drawIntroNote(ctx, S);
    } else if (I.act === 'pan' || I.act === 'larinna' || I.act === 'offer') {
      introTavernScene(ctx, I, I.act === 'larinna');
      if (I.act === 'offer') {
        introTop(ctx, "LARINNA - THE CAPTAIN'S HEAD");
        drawIntroOffer(ctx, S);
      } else if (I.act === 'larinna') {
        introTop(ctx, "LARINNA - THE CAPTAIN'S HEAD");
        var lab = 'TAP LARINNA TO BUY A SLOOP';
        var pw = Math.min(S.w - 24, lab.length * 12 + 26);
        panel(ctx, Math.round(S.x0 + (S.w - pw) / 2), S.y1 - 40, pw, 28, 'dark');
        text(ctx, lab, S.x0 + S.w / 2, S.y1 - 30, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      } else {
        introTop(ctx, 'ACROSS THE FOOTBRIDGES TO THE TAVERN');
      }
    } else if (I.act === 'walk') {
      introWalkScene(ctx, I);
      introTop(ctx, 'WALKING TO THE SLOOP');
      var wlab = 'FOLLOW THE BRIDGES - TAP TO SKIP';
      var wpw = Math.min(S.w - 24, wlab.length * 12 + 26);
      panel(ctx, Math.round(S.x0 + (S.w - wpw) / 2), S.y1 - 40, wpw, 28, 'dark');
      text(ctx, wlab, S.x0 + S.w / 2, S.y1 - 30, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    } else {
      introTop(ctx, 'GOLDEN SANDS - DAWN');
      var c = introPoint(I.captain), b = introPoint(I.bottle);
      var wt = I.act === 'wake' ? (I.wakeT || 0) : 1;
      var rise = I.act === 'wake' ? clamp(1 - wt / 0.7, 0, 1) : 0;
      ctx.globalAlpha = 1 - rise * 0.4;
      introCaptain(ctx, c.x, c.y + rise * 4);
      ctx.globalAlpha = 1;
      introBottleArt(ctx, b.x, b.y);
      if (I.act === 'glint') {
        introGlint(ctx, b.x + 1, b.y - 5, I.t);
      } else if (I.act === 'wake' && wt > 0.24) {
        introBottleBeacon(ctx, b.x, b.y, I.t);
      }
      if (I.act === 'wake' || I.act === 'glint') {
        if (wt > 0.42 || I.act === 'glint') introTypeBox(ctx, I, S, I.act === 'glint');
      }
    }
    introFade(ctx, I);
  }

  function startIntroWalk() {
    var I = D.intro; if (!I) return;
    I.act = 'walk'; I.t = 0; I.walkT = 0; I.walkDur = INTRO_WALK_SEC;
    I.walkFrom = { x: D.cx, y: D.cy, zoom: D.zoom };
    var wp = introPathPoint(0);
    I.walkPos = { x: wp.x, y: wp.y }; I.walkDir = wp.dir;
    D.buttons = [];
    sfx('ui');
  }
  function introBuy() {
    var I = D.intro; if (!I) return;
    introBottleDone();
    var bought = false;
    if (window.Arc && Arc.buySloop) bought = Arc.buySloop();
    else if (window.Crew && Crew.spendPersonal && Crew.spendPersonal(2000)) bought = true;
    if (!bought && !(window.Arc && Arc.sloopBought && Arc.sloopBought())) {
      sfx('error'); I.msg = 'THE POUCH IS SHORT: 2,000 G'; return;
    }
    I.msg = null;
    sfx('chest');
    /* first christening happens outside the tavern, then the captain walks to the moored sloop */
    if (window.ShipName && ShipName.open && !ShipName.named()) {
      ShipName.open({
        inline: true, title: 'CHRISTEN YOUR SLOOP', text: '',
        onDone: function () { startIntroWalk(); },
        onCancel: function () { startIntroWalk(); }
      });
      return;
    }
    startIntroWalk();
  }
  function introSkip() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake' || I.act === 'glint' || I.act === 'note') {
      introBottleDone();
      I.act = 'pan'; I.t = 0; startIntroPan(I); D.buttons = []; sfx('ui');
    } else if (I.act === 'pan') {
      snapHarbor(I); sfx('ui');
    } else if (I.act === 'larinna') {
      I.act = 'offer'; I.t = 0; I.msg = null; sfx('ui');
    } else if (I.act === 'offer') {
      introBuy();
    } else if (I.act === 'walk') {
      sfx('ui'); finishIntro();
    }
  }
  function introTap(x, y) {
    var I = D.intro; if (!I) return;
    var R = tapUnits() / 2 + 2;
    if (I.act === 'wake') {
      var b = introPoint(I.bottle);
      if (dist(x, y, b.x, b.y - 4) < R + 6) { introBottleDone(); I.act = 'glint'; I.t = 0; sfx('map'); }
    } else if (I.act === 'note') {
      I.act = 'pan'; I.t = 0; startIntroPan(I); sfx('ui');
    }     else if (I.act === 'pan') introSkip();
    else if (I.act === 'larinna') {
      var l = introPoint(I.larinna);
      if (dist(x, y, l.x, l.y - 10) < R) { I.act = 'offer'; I.t = 0; I.msg = null; sfx('talk'); }
    } else if (I.act === 'walk') { sfx('ui'); finishIntro(); }
  }
  function introAction() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake') { introBottleDone(); I.act = 'glint'; I.t = 0; sfx('map'); }
    else if (I.act === 'note') { I.act = 'pan'; I.t = 0; startIntroPan(I); sfx('ui'); }
    else if (I.act === 'pan') introSkip();
    else if (I.act === 'larinna') { I.act = 'offer'; I.t = 0; I.msg = null; sfx('talk'); }
    else if (I.act === 'offer') introBuy();
    else if (I.act === 'walk') finishIntro();
  }
  function introBack() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake') { exitIntroToSea(); return; }
    if (I.act === 'note') { I.act = 'pan'; I.t = 0; startIntroPan(I); }
    else if (I.act === 'offer') { I.act = 'larinna'; I.t = 0; I.msg = null; sfx('ui'); }
    else if (I.act === 'pan') introSkip();
    else if (I.act === 'walk') finishIntro();
  }
  function introUpdate(dt) {
    var I = D.intro; if (!I) return;
    I.t += dt;
    if (I.act === 'wake') {
      I.wakeT = (I.wakeT || 0) + dt;
      if (I.wakeT > 0.62) I.typeT = (I.typeT || 0) + dt;
    }
    if (I.fade > 0 && I.placed) I.fade = Math.max(0, I.fade - dt);
    if (I.act === 'glint') {
      if (I.t > 0.6) { I.act = 'note'; I.t = 0; sfx('map'); }
    } else if (I.act === 'pan') {
      I.panT = (I.panT || 0) + dt;
      var k = clamp(I.panT / (I.panDur || INTRO_PAN_TIME), 0, 1);
      var e = k * k * (3 - 2 * k);
      var f = I.pan || { x: D.cx, y: D.cy, zoom: D.zoom };
      D.cx = f.x + (INTRO_LAR_CAM.x - f.x) * e;
      D.cy = f.y + (INTRO_LAR_CAM.y - f.y) * e;
      D.zoom = f.zoom + (INTRO_HARBOR_ZOOM - f.zoom) * e;
      clampCam();
      if (k >= 1) {
        D.cx = INTRO_LAR_CAM.x; D.cy = INTRO_LAR_CAM.y; D.zoom = INTRO_TAVERN_ZOOM;
        I.act = 'larinna'; I.t = 0; clampCam(); sfx('ui');
      }
    } else if (I.act === 'walk') {
      I.walkT = (I.walkT || 0) + dt;
      var dur = I.walkDur || INTRO_WALK_SEC;
      if (I.walkT >= dur) { finishIntro(); return; }
      var pk = clamp((I.walkT - 0.12) / (dur - 0.62), 0, 1);
      var wp = introPathPoint(pk);
      I.walkPos = { x: wp.x, y: wp.y }; I.walkDir = wp.dir;
      var v = fitZoom() * INTRO_WALK_ZOOM;
      var hw = (W / 2) / v, hh = (H / 2) / v;
      var tx = clamp(wp.x + 34, hw, Math.max(hw, D.data.w - hw));
      var ty = clamp(wp.y - 10, hh, Math.max(hh, D.data.h - hh));
      var tz = INTRO_WALK_ZOOM;
      var settle = dur - 0.85;
      if (I.walkT > settle) {
        var b = introEase((I.walkT - settle) / 0.85);
        tx += (INTRO_HARBOR_CAM.x - tx) * b;
        ty += (INTRO_HARBOR_CAM.y - ty) * b;
        tz += (INTRO_HARBOR_ZOOM - tz) * b;
      }
      var start = I.walkFrom || { x: INTRO_LAR_CAM.x, y: INTRO_LAR_CAM.y, zoom: INTRO_TAVERN_ZOOM };
      if (I.walkT < 0.75) {
        var a = introEase(I.walkT / 0.75);
        D.cx = start.x + (tx - start.x) * a;
        D.cy = start.y + (ty - start.y) * a;
        D.zoom = start.zoom + (tz - start.zoom) * a;
      } else {
        var kf = Math.min(1, dt * 3.8);
        D.cx += (tx - D.cx) * kf;
        D.cy += (ty - D.cy) * kf;
        D.zoom += (tz - D.zoom) * kf;
      }
      clampCam();
    }
  }
  function beginIntro(opts) {
    var g = G(); if (!g) return false;
    var fade = typeof opts === 'number' ? opts : (opts && opts.fade) || 0;
    D.intro = {
      act: 'wake', t: 0, wakeT: 0, typeT: 0, typeLine: INTRO_LINE, placed: false, fade: fade, fadeDur: fade > 0 ? fade : 0.5,
      cam: { x: INTRO_CAM.x, y: INTRO_CAM.y }, zoom: INTRO_ZOOM,
      bottle: { x: INTRO_BOTTLE.x, y: INTRO_BOTTLE.y }, captain: { x: INTRO_CAP.x, y: INTRO_CAP.y },
      harborCaptain: { x: INTRO_HARBOR_CAP.x, y: INTRO_HARBOR_CAP.y },
      moor: { x: INTRO_MOOR.x, y: INTRO_MOOR.y },
      larinna: { x: INTRO_LAR.x, y: INTRO_LAR.y }, note: introNote(), msg: null,
      walkT: 0, walkDur: INTRO_WALK_SEC, walkPos: null, walkDir: 'right'
    };
    if (!enter('d10-golden-sands-outpost', 'merrick', { intro: D.intro })) { D.intro = null; return false; }
    return true;
  }
  function finishIntro() {
    var g = G(); if (!g || !D.intro) return;
    introBottleDone();
    D.intro = null; D.active = false; D.slug = null; D.data = null; D.rec = null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.focus = null; D.secretFx = null;
    g.mode = 'sail'; g.state = 'play'; g.dialog = null; g.camLock = null; g.camZoomFx = null;
    /* furled at the SW pier: the live cast-off controller unfurls the sail and pulls the camera out */
    var moor = window.World && World.islandById ? World.islandById('merrick') : null;
    if (moor) { g.sloop.x = moor.sx; g.sloop.y = moor.sy; }
    g.sloop.sail = 0; g.sloop.speed = 0;
    g.player.x = g.sloop.x; g.player.y = g.sloop.y;
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = '';
    resetBuffer();
    syncChrome();
    if (window.Intro && Intro.castOff) {
      Intro.castOff();
    } else {
      if (window.World) {
        var k11 = World.islandById ? World.islandById('seadog') : null;
        var want = (k11 && k11.parts && k11.parts[0]) ? Math.atan2(k11.parts[0].y - g.sloop.y, k11.parts[0].x - g.sloop.x) : 0;
        g.sloop.angle = World.openHeading ? World.openHeading(g.sloop.x, g.sloop.y, want) : want;
      }
      g.sloop.sail = 1;
      sfx('sail');
      toast('CAST OFF! SET SAIL FOR K-11', 'gold');
    }
    if (window.Game && Game.save) Game.save();
  }

  /* ------------------------------------------------------------ input */
  function toViewport(e) {
    var r = canvas.getBoundingClientRect(), p = VPM();
    var bw = p ? p.w : W, bh = p ? p.h : H;
    return { x: (e.clientX - r.left) / r.width * bw, y: (e.clientY - r.top) / r.height * bh };
  }
  function toCanvas(e) {
    var v = toViewport(e), p = VPM();
    if (p && p.mobile) { var f = FRAME(); v.x -= f.x; v.y -= f.y; }
    return v;
  }
  function activePlay() { var g = G(); return D.active && g && g.mode === 'diorama' && g.state === 'play'; }

  function releaseInput() { D.drag = null; D.pinch = null; D.pointers = {}; }
  function onDown(e) {
    if (!activePlay() || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    e.preventDefault(); e.stopPropagation();
    try { Chiptune.unlock(); } catch (er) { }
    var p = toCanvas(e);
    if (D.challenge && D.challenge.mg && window.Minigame) { var pv = toViewport(e); Minigame.down(pv.x, pv.y); return; }
    D.pointers[e.pointerId] = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: 0, at: performance.now() };
    if (D.drag && !D.pointers[D.drag.id]) D.drag = null;   /* stale drag from a lost pointer */
    if (!D.drag && !D.pinch) D.drag = { id: e.pointerId, x: p.x, y: p.y, moved: 0 };
    var ids = Object.keys(D.pointers);
    if (ids.length === 2) {
      var a = D.pointers[ids[0]], b = D.pointers[ids[1]];
      D.pinch = {
        d: Math.max(8, dist(a.x, a.y, b.x, b.y)), zoom: D.zoom,
        cx: D.cx, cy: D.cy, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2
      };
      D.drag = null;
    }
  }
  function onMove(e) {
    if (!activePlay()) return;
    if (D.challenge && D.challenge.mg && window.Minigame) {
      e.preventDefault(); e.stopPropagation();
      var m = toViewport(e); Minigame.move(m.x, m.y); return;
    }
    if (!D.pointers[e.pointerId]) return;
    e.preventDefault(); e.stopPropagation();
    var p = toCanvas(e), o = D.pointers[e.pointerId];
    var dx = p.x - o.x, dy = p.y - o.y;
    o.x = p.x; o.y = p.y; o.moved += Math.abs(dx) + Math.abs(dy);
    var ids = Object.keys(D.pointers);
    if (ids.length >= 2 && D.pinch) {
      var a = D.pointers[ids[0]], b = D.pointers[ids[1]];
      var d = Math.max(8, dist(a.x, a.y, b.x, b.y));
      var z = clamp(D.pinch.zoom * d / D.pinch.d, 1, maxZoom());
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var v0 = fitZoom() * D.pinch.zoom, v1 = fitZoom() * z;
      D.cx = D.pinch.cx + (mx - W / 2) / v0 - (mx - W / 2) / v1;
      D.cy = D.pinch.cy + (my - H / 2) / v0 - (my - H / 2) / v1;
      D.zoom = z;
      clampCam();
      D.focus = null;
    } else if (D.drag && e.pointerId === D.drag.id) {
      var v = view();
      D.cx -= dx / v;
      D.cy -= dy / v;
      clampCam();
      D.drag.moved += Math.abs(dx) + Math.abs(dy);
      D.focus = null;
    }
  }
  function onUp(e) {
    if (D.challenge && D.challenge.mg && window.Minigame) {
      var u = toViewport(e); Minigame.up(u.x, u.y); return;
    }
    if (!D.pointers[e.pointerId]) return;
    var o = D.pointers[e.pointerId];
    delete D.pointers[e.pointerId];
    var ids = Object.keys(D.pointers);
    if (ids.length < 2) D.pinch = null;
    if (D.drag && e.pointerId === D.drag.id) {
      var moved = D.drag.moved;
      D.drag = null;
      if (moved < 8 && performance.now() - o.at < 700) tap(o.sx, o.sy);
    }
    if (ids.length === 1) { var q = D.pointers[ids[0]]; D.drag = { id: Number(ids[0]), x: q.x, y: q.y, moved: 0 }; }
  }
  function onWheel(e) {
    if (!activePlay()) return;
    e.preventDefault(); e.stopPropagation();
    var p = toCanvas(e);
    var z = clamp(D.zoom * (e.deltaY < 0 ? 1.12 : 0.89), 1, maxZoom());
    var v0 = view(), v1 = fitZoom() * z;
    D.cx += (p.x - W / 2) / v0 - (p.x - W / 2) / v1;
    D.cy += (p.y - H / 2) / v0 - (p.y - H / 2) / v1;
    D.zoom = z;
    clampCam();
    D.focus = null;
  }

  /* 16x16 pin art stays crisp, but the touch target never drops below 46 CSS px */
  var tapCache = { w: -1, u: 56 };
  function tapUnits() {
    var r = canvas.getBoundingClientRect();
    var w = r && r.width ? r.width : W;
    if (w !== tapCache.w) tapCache = { w: w, u: Math.max(56, Math.min(76, Math.ceil(46 / Math.max(0.2, w / W)))) };
    return tapCache.u;
  }

  function tap(x, y) {
    if (!activePlay()) return;
    if (D.intro) {
      for (var ib = 0; ib < D.buttons.length; ib++) {
        var b = D.buttons[ib];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; }
      }
      introTap(x, y); return;
    }
    /* The minigame shell owns every tap while a challenge runs, so the chart
       HUD buttons under it can never steal a swing. */
    if (D.challenge && D.challenge.mg && window.Minigame) { Minigame.tap(x, y); return; }
    /* HUD */
    for (var i = 0; i < D.buttons.length; i++) {
      var b = D.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; }
    }
    /* modal layers first */
    if (D.modal) {
      if (D.modal.type === 'found') { D.modal = null; sfx('ui'); return; }
      return;
    }
    if (D.book) { D.book = false; sfx('ui'); return; }
    if (D.challenge) {
      if (D.challenge.mg && window.Minigame) Minigame.tap(x, y);
      else challengeTap();
      return;
    }
    if (D.dlg) {
      D.dlg.line++;
      if (D.dlg.line >= D.dlg.lines.length) { D.dlg = null; sfx('ui'); } else sfx('talk');
      return;
    }
    if (D.sel) {
      /* outside the sheet closes it */
      if (y < 200 || x < 6 || x > 474) { D.sel = null; D.focus = null; sfx('ui'); return; }
      return; /* sheet buttons are handled in the HUD loop through D.buttons */
    }
    /* Pins use the crisp 48x48 art; the tap target stays >= 56 canvas px
       (44 CSS px at the 390 px phone viewport) and follows the pin body.
       Choose the nearest pin when large hit boxes touch, so a cluster never steals the lower pin. */
    var v = view(), HIT = tapUnits(), best = null, bestD = 1e9;
    var pinBody = Math.round(48 * pinScale());
    var pins = allPins();
    for (var p = 0; p < pins.length; p++) {
      var h = pins[p];
      var sx = (h.x - D.cx) * v + W / 2, sy = (h.y - D.cy) * v + H / 2;
      var hy = sy - 3 - pinBody / 2;
      if (Math.abs(x - sx) <= HIT / 2 && Math.abs(y - hy) <= HIT / 2) {
        var d = dist(x, y, sx, hy);
        if (d < bestD) { bestD = d; best = h; }
      }
    }
    /* Choose the closest target across pins and secrets. A large pin hit box
       must not steal a crab that sits beside a doorway at overview zoom. */
    var nearSecret = null, nearSecretD = 1e9;
    var SEC = Math.max(30, Math.round(HIT * 0.55));
    /* tucked island keg: same generous hit area as a secret cue; collects once per cooldown */
    var ks = kegSpot();
    if (ks) {
      var ksx = (ks.x - D.cx) * v + W / 2, ksy = (ks.y - D.cy) * v + H / 2;
      if (dist(x, y, ksx, ksy) <= SEC) { collectKeg(ks); return; }
    }
    for (var s = 0; s < (D.data ? D.data.secrets.length : 0); s++) {
      var sec = D.data.secrets[s];
      var ex = (sec.x - D.cx) * v + W / 2, ey = (sec.y - D.cy) * v + H / 2;
      var sd = dist(x, y, ex, ey);
      if (sd <= SEC && sd < nearSecretD) { nearSecretD = sd; nearSecret = sec; }
    }
    if (best && (!nearSecret || bestD <= nearSecretD)) { sheet(best); return; }
    if (nearSecret) { triggerSecret(nearSecret); return; }
    if (D.sel) { D.sel = null; D.focus = null; }
  }

  function modalA() {
    var m = D.modal; if (!m) return;
    if (m.type === 'hall') hallAction();
    else if (m.type === 'grotto') {
      if (legendOpen() && window.Legend) { closeAll(); Legend.open(); }
      else { m.msg = 'THREE GUILDS AT LEVEL 50 OPEN THE HATCH.'; sfx('error'); }
    } else if (m.type === 'servant') { if (window.Game && Game.g && Game.g.sloop.chests.length) sellAtServant(); else sfx('error'); }
  }
  function pressA() {
    if (!D.data) return;
    if (D.intro) { introAction(); return; }
    if (D.modal) { if (D.modal.type === 'found') D.modal = null; else modalA(); return; }
    if (D.book) { D.book = false; return; }
    if (D.challenge) { challengeTap(); return; }
    if (D.dlg) {
      D.dlg.line++;
      if (D.dlg.line >= D.dlg.lines.length) D.dlg = null; else sfx('talk');
      return;
    }
    if (D.sel) { runAction(D.sel); return; }
    /* keyboard: focus the nearest pin to the camera centre */
    var best = null, bd = 1e9;
    allPins().forEach(function (h) {
      var d = dist(h.x, h.y, D.cx, D.cy);
      if (d < bd) { bd = d; best = h; }
    });
    if (best) sheet(best);
  }
  function pressB() {
    if (D.intro) { introBack(); return; }
    if (D.modal || D.book || D.challenge || D.dlg) { closeAll(); return; }
    if (D.sel) { D.sel = null; D.focus = null; sfx('ui'); return; }
    leave();
  }

  function leave() {
    var g = G(); if (!g) return;
    if (D.intro) { finishIntro(); return; }
    D.active = false; D.slug = null; D.data = null; D.rec = null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.focus = null;
    g.mode = 'sail'; g.state = 'play';
    g.camLock = null; g.camZoomFx = 1;
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    resetBuffer();
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = '';
    syncChrome();
    sfx('sail'); toast('BACK ON DECK - PRESS B TO SET SAIL', 'teal');
    if (window.Game && Game.save) Game.save();
  }

  /* ------------------------------------------------------------ update */
  /* D.zoom is a multiple of the overview fit: 1 = whole island on screen,
   * 1/fit = one painting pixel per screen pixel (native 1:1). */
  function fitZoom() {
    var w = D.data ? (D.data.w || 1) : 1, h = D.data ? (D.data.h || 1) : 1;
    return Math.min((W - 28) / w, (H - 64) / h);
  }
  function maxZoom() {
    /* deepest zoom stays at native: about one painting px per device px, so
       the chart never blurs or blocks up when the captain leans in */
    var dev = D.dev || 1;
    var nat = 1 / Math.max(0.0001, fitZoom() * dev);
    return Math.max(1, nat * 1.15);
  }
  function view() { return fitZoom() * D.zoom; }
  function viewW() { return D.data ? D.data.w : 0; }
  function viewH() { return D.data ? D.data.h : 0; }
  function clampCam() {
    if (!D.data) return;
    var v = view(), hw = (W / 2) / v, hh = (H / 2) / v;
    var w = D.data.w, h = D.data.h;
    D.cx = hw * 2 >= w ? w / 2 : clamp(D.cx, hw, w - hw);
    D.cy = hh * 2 >= h ? h / 2 : clamp(D.cy, hh, h - hh);
  }
  function pinScale() {
    var span = maxZoom() - 1;
    var t = span > 0.001 ? (D.zoom - 1) / span : 1;
    return 0.8 + 0.2 * clamp(t, 0, 1);
  }

  function syncChrome() {
    var g = G(), on = !!(g && D.active);
    /* the chart HUD owns the top bar: hide the DOM SPY/MUSIC/MAP cluster so it can
       never sit on the JOURNAL button or steal a close tap in a tight window */
    var tr = document.getElementById('topRight');
    if (tr) {
      var wantTr = on ? 'none' : '';
      if (tr.style.display !== wantTr) tr.style.display = wantTr;
    }
    if (!on) return;
    var ab = document.getElementById('abtns');
    if (ab) {
      var want = (g.state === 'play' || (window.Dungeon && Dungeon.active && Dungeon.active())) ? 'none' : '';
      if (ab.style.display !== want) ab.style.display = want;
    }
  }
  /* the three pilot isles (small cay, medium island, large stronghold) launch the Dungeon Expedition */
  function expeditionConfig() {
    if (!D.islandId || D.intro || D.challenge || !window.Dungeon || !Dungeon.configFor) return null;
    if (Dungeon.pilots && Dungeon.pilots().indexOf(D.islandId) < 0) return null;
    try { return Dungeon.configFor(D.islandId); } catch (e) { return null; }
  }
  function launchExpedition() {
    if (!D.islandId || !window.Dungeon) return;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false;
    sfx('ui');
    Dungeon.open({ islandId: D.islandId });
  }
  function toggleMusic() {
    var g = G(); if (!g) return;
    g.music = !g.music;
    try { Chiptune.setMusic(g.music); } catch (e) { }
    var ml = document.getElementById('musicLabel');
    if (ml) ml.textContent = g.music ? 'MUSIC' : 'MUTED';
    sfx('ui');
    if (window.Game && Game.save) Game.save();
  }
  function openChartMap() {
    var g = G(); if (!g) return;
    D.sel = null; D.focus = null;
    g.state = 'map'; g.mapTab = 0;
    sfx('map');
    syncChrome();
  }

  function update(dt) {
    D.t += dt;
    syncChrome();
    var rec = D.rec || (D.slug ? cache[D.slug] : null);
    if (rec && rec.state === 'ready' && (!D.data || D.loading)) { D.rec = rec; D.data = rec.data; startView(rec); }
    if (D.intro) { introUpdate(dt); return; }
    if (D.modal) D.modal.t += dt;
    if (D.secretFx) {
      D.secretFx.t += dt;
      if (!D.modal && !D.secretFx.done && D.secretFx.t > 0.55) {
        D.modal = { type: 'found', sec: D.secretFx.sec, t: 0, again: !D.secretFx.fresh };
        D.secretFx.done = true;
      }
    }
    if (D.kegFx) { D.kegFx.t += dt; if (D.kegFx.t > 0.6) D.kegFx = null; }
    if (D.challenge) {
      var c = D.challenge;
      c.shake = Math.max(0, c.shake - dt * 22);
      c.flash = Math.max(0, c.flash - dt);
      if (c.mg && window.Minigame) { Minigame.update(dt); }
      else if (c.phase === 'aim') {
        c.marker += dt * c.speed * c.dir;
        if (c.marker > 1) { c.marker = 1; c.dir = -1; }
        if (c.marker < 0) { c.marker = 0; c.dir = 1; }
      }
    }
    if (D.focus && D.data) {
      var k = Math.min(1, dt * 5.5);
      D.cx += (D.focus.x - D.cx) * k;
      D.cy += (D.focus.y - D.cy) * k;
      D.zoom += (D.focus.z - D.zoom) * k;
      if (Math.abs(D.focus.x - D.cx) < 0.6 && Math.abs(D.focus.z - D.zoom) < 0.01) {
        D.cx = D.focus.x; D.cy = D.focus.y; D.zoom = D.focus.z;
      }
      clampCam();
    }
  }

  /* ------------------------------------------------------------ draw */
  function renderOcean(rec, cx, cy, v, t, sw, sh, ocx, ocy) {
    sw = Math.max(1, Math.round(sw || W)); sh = Math.max(1, Math.round(sh || H));
    ocx = ocx === undefined ? sw / 2 : ocx; ocy = ocy === undefined ? sh / 2 : ocy;
    var slug = (rec && rec.slug) || D.slug || '';
    var tick = Math.floor(t * 10);
    var sig = slug + '|' + (rec && rec.ocean ? 'o' : 'x') + '|' + tick + '|' + cx.toFixed(2) + '|' + cy.toFixed(2) + '|' + v.toFixed(5) + '|' + sw + 'x' + sh + '@' + ocx.toFixed(1) + ',' + ocy.toFixed(1);
    if (oceanCv && sig === oceanSig) return oceanCv;
    oceanSig = sig;
    if (!oceanCv || oceanCv.width !== sw || oceanCv.height !== sh) {
      oceanCv = document.createElement('canvas'); oceanCv.width = sw; oceanCv.height = sh;
      oceanCtx = oceanCv.getContext('2d');
      oceanImg = oceanCtx.createImageData(sw, sh);
      ocean32 = new Uint32Array(oceanImg.data.buffer);
    }
    if (!OCEAN_32) {
      OCEAN_32 = [];
      for (var pi = 0; pi < OCEAN_HEX.length; pi++) OCEAN_32.push(packCol(OCEAN_HEX[pi]));
    }
    if (!OCEAN_NOISE) oceanNoiseTile();
    var out = ocean32, o = rec && rec.ocean ? rec.ocean : null;
    var gw = o ? o.gw : 0, gh = o ? o.gh : 0, cell = 4, invCell = 0.25;
    var dist = o ? o.dist : null, padCells = o ? (o.pad || 0) : 0, padPx = padCells * cell, maxX = gw * cell - padPx, maxY = gh * cell - padPx;
    var invV = 1 / (v || 1);
    var wx0 = cx + (0.5 - ocx) * invV, wy0 = cy + (0.5 - ocy) * invV;
    var sin = oceanSin(), ramp = OCEAN_32, bayer = BAYER4;
    var seed = o ? o.seed : 17;
    var sx0 = seed * 0.173, sy0 = seed * 0.091, sx1 = seed * 0.311;
    var px, py, wx, wy, d, d2, p, idx, frac, bx, by, th, wob, sf, fp, yIn, gy, gx, rowBase, off;
    var nA, nB, swell, edgeK;
    for (py = 0; py < sh; py++) {
      wy = wy0 + py * invV;
      yIn = !!(o && wy >= -padPx && wy < maxY);
      gy = yIn ? Math.floor(wy * invCell) + padCells : 0;
      rowBase = yIn ? gy * gw : 0;
      off = py * sw;
      for (px = 0; px < sw; px++) {
        wx = wx0 + px * invV;
        d = 320;
        if (yIn && wx >= -padPx && wx < maxX) {
          gx = Math.floor(wx * invCell) + padCells;
          if (gx < gw) d = dist[rowBase + gx];
        }
        /* organic value-noise swell: two non-directional scales drift slowly, so the
           sea reads as soft stippled patches with no diagonal bands or lattice dots. */
        nA = oceanNoise(wx * 0.032 + sx0 + t * 0.045, wy * 0.060 + sy0 + t * 0.028);
        nB = oceanNoise(wx * 0.085 - t * 0.070 + sx1, wy * 0.135 + 17.3 + t * 0.030);
        wob = (nB - 0.5) * 16;
        d2 = d + wob; if (d2 < 0) d2 = 0;
        if (d2 < 10) p = 1.85 + d2 * 0.025;
        else if (d2 < 34) p = 2.10 + (d2 - 10) * 0.0375;
        else if (d2 < 66) p = 3.00 + (d2 - 34) * 0.03125;
        else if (d2 < 108) p = 4.00 + (d2 - 66) * 0.02381;
        else if (d2 < 165) p = 5.00 + (d2 - 108) * 0.01754;
        else p = 6.0;
        swell = (nA - 0.52) * 1.20 + (nB - 0.50) * 0.55;
        if (d2 > 52) {
          p -= swell;
          if (p > 5.97) p = 5.97;
          if (p < 4.15) p = 4.15;
        } else if (d2 > 30 && swell > 0) {
          edgeK = (d2 - 30) / 22;
          p -= swell * edgeK;
        }
        /* coastal foam ripple bands stay locked to the painted shore */
        if (d2 < 42) {
          sf = sin[Math.floor(d2 * 21 - t * 118 + wob * 2 + 64) & 255];
          if (d2 < 5.5) p = 0.75 + (nB > 0.5 ? 0.30 : 0.72);
          else if (sf > 0.70) {
            fp = 1.35 + (1 - sf) * 6.2;
            if (p > fp) p = fp;
          }
        }
        if (p < 0) p = 0; else if (p > 5.98) p = 5.98;
        idx = p | 0; frac = p - idx;
        bx = Math.floor(wx * v) & 3; by = Math.floor(wy * v) & 3;
        th = (bayer[(by << 2) | bx] + 0.5) * 0.0625;
        out[off + px] = frac > th ? ramp[idx + 1] : ramp[idx];
      }
    }
    oceanCtx.putImageData(oceanImg, 0, 0);
    var dxL = ocx - cx * v, dyL = ocy - cy * v;
    drawOceanWhitecaps(oceanCtx, rec, dxL, dyL, v, t, sw, sh);
    drawOceanLife(oceanCtx, rec, dxL, dyL, v, t, sw, sh);
    return oceanCv;
  }

  function drawOceanWhitecaps(ctx, rec, dx, dy, v, t, bw, bh) {
    bw = bw || W; bh = bh || H;
    var seed = rec && rec.ocean ? rec.ocean.seed : 17;
    var x0 = (0 - dx) / v, x1 = (bw - dx) / v, y0 = (0 - dy) / v, y1 = (bh - dy) / v;
    var gs = 340;
    var ix0 = Math.floor(x0 / gs), ix1 = Math.floor(x1 / gs), iy0 = Math.floor(y0 / gs), iy1 = Math.floor(y1 / gs);
    if ((ix1 - ix0 + 1) * (iy1 - iy0 + 1) > 260) return;
    for (var gy = iy0; gy <= iy1; gy++) {
      for (var gx = ix0; gx <= ix1; gx++) {
        var hr = oceanHash(gx, gy, seed);
        if (hr > 0.20) continue;
        var wcx = (gx + 0.18 + oceanHash(gx, gy, seed ^ 0x1234) * 0.64) * gs;
        var wcy = (gy + 0.18 + oceanHash(gx, gy, seed ^ 0x4321) * 0.64) * gs;
        if (rec && rec.ocean && oceanDepthAt(rec, wcx, wcy) < 70) continue;
        var period = 7.2 + oceanHash(gx, gy, seed ^ 0xabcd) * 4.6;
        var uu = ((t / period) + oceanHash(gx, gy, seed ^ 0x5555)) % 1;
        if (uu > 0.60) continue;
        var u = uu / 0.60;
        var fade = Math.sin(u * Math.PI);
        var wx = wcx + (u - 0.5) * 28, wy = wcy + Math.sin(u * Math.PI) * 4;
        var sx = Math.round(dx + wx * v), sy = Math.round(dy + wy * v);
        if (sx < -22 || sx > bw + 22 || sy < -12 || sy > bh + 12) continue;
        var wide = Math.round(5 + fade * (5 + oceanHash(gx, gy, seed ^ 0x9999) * 7));
        if (wide < 4) continue;
        var half = wide >> 1;
        R(ctx, sx - half, sy + 2, wide, 1, '#1d6f8a');
        R(ctx, sx - half + 1, sy + 1, Math.max(2, wide - 2), 1, '#9fe0d8');
        R(ctx, sx - half + 2, sy, Math.max(1, Math.floor(wide * 0.55)), 1, '#eafcf6');
        if (fade > 0.45 && wide > 7) {
          R(ctx, sx - half + 3, sy - 1, Math.max(1, Math.floor(wide * 0.35)), 1, '#eafcf6');
          R(ctx, sx + half - 2, sy - 1, 2, 1, '#c8f1e6');
          R(ctx, sx + half - 1, sy, 2, 2, '#bfeef4');
        }
        if (fade > 0.65 && wide > 10) {
          R(ctx, sx - half - 3, sy + 1, 3, 1, '#38a3a5');
          R(ctx, sx - half - 5, sy, 2, 1, '#76c893');
          R(ctx, sx + half + 2, sy + 1, 1, 1, '#9fe0d8');
          R(ctx, sx - half + 4, sy - 2, 2, 1, '#eafcf6');
        }
      }
    }
  }

  function sharkAt(sh, u) {
    var uu = u % 1; if (uu < 0) uu += 1;
    var s = uu * sh.total, r = sh.r, cx, cy, a;
    if (s < sh.up) return { x: sh.x0, y: sh.ym - s };
    s -= sh.up; cx = sh.x0 + r; cy = sh.y0 + r;
    if (s < sh.arc) { a = Math.PI + s / r; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }
    s -= sh.arc;
    if (s < sh.sideW) return { x: sh.x0 + r + s, y: sh.y0 };
    s -= sh.sideW; cx = sh.x1 - r; cy = sh.y0 + r;
    if (s < sh.arc) { a = Math.PI * 1.5 + s / r; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }
    s -= sh.arc;
    if (s < sh.sideH) return { x: sh.x1, y: sh.y0 + r + s };
    s -= sh.sideH; cx = sh.x1 - r; cy = sh.y1 - r;
    if (s < sh.arc) { a = s / r; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }
    s -= sh.arc;
    if (s < sh.sideW) return { x: sh.x1 - r - s, y: sh.y1 };
    s -= sh.sideW; cx = sh.x0 + r; cy = sh.y1 - r;
    if (s < sh.arc) { a = Math.PI * 0.5 + s / r; return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }
    s -= sh.arc;
    return { x: sh.x0, y: sh.y1 - r - s };
  }

  function drawOceanLife(ctx, rec, dx, dy, v, t, bw, bh) {
    bw = bw || W; bh = bh || H;
    if (!rec || !rec.fx) return;
    var fx = rec.fx, sx, sy, i, k;
    /* occasional sun glints */
    for (i = 0; i < fx.glints.length; i++) {
      var gl = fx.glints[i];
      var gp = ((t / gl.period) + gl.phase) % 1;
      if (gp > 0.13) continue;
      var ga = Math.sin(gp / 0.13 * Math.PI);
      sx = Math.round(dx + gl.x * v); sy = Math.round(dy + gl.y * v);
      if (sx < -4 || sx > bw + 4 || sy < -4 || sy > bh + 4) continue;
      if (ga > 0.55) {
        R(ctx, sx, sy, 1, 1, '#f4fffb');
        R(ctx, sx - 1, sy, 1, 1, '#c8f1e6'); R(ctx, sx + 1, sy, 1, 1, '#c8f1e6');
        R(ctx, sx, sy - 1, 1, 1, '#c8f1e6'); R(ctx, sx, sy + 1, 1, 1, '#c8f1e6');
      } else {
        R(ctx, sx, sy, 2, 1, '#c8f1e6');
        R(ctx, sx - 1, sy + 1, 1, 1, '#76c893');
      }
    }
    /* no floating debris or kelp squiggles in open water: cleaner sea backdrop */
    /* sparse darting reef fish in the shallows */
    var fs = v > 0.55 ? 2 : 1;
    for (i = 0; i < fx.fish.length; i++) {
      var f = fx.fish[i];
      var ph = t * f.speed + f.phase;
      var sw = Math.sin(ph);
      var fwx = f.x + f.tx * sw * f.amp;
      var fwy = f.y + Math.sin(ph * 1.7 + f.phase) * 4;
      sx = Math.round(dx + fwx * v); sy = Math.round(dy + fwy * v);
      if (sx < -14 || sx > bw + 14 || sy < -10 || sy > bh + 10) continue;
      var dir = f.tx * Math.cos(ph) >= 0 ? 1 : -1;
      var wlen = f.size * fs, hgt = fs * 2, x0 = sx - Math.round(wlen / 2), y0 = sy - fs;
      if (Math.abs(Math.cos(ph)) > 0.55) {
        var trX = dir > 0 ? x0 - 5 * fs : x0 + wlen + 2 * fs;
        R(ctx, trX, y0 + hgt, 3 * fs, fs, '#9fe0d8');
        R(ctx, trX - dir * fs, y0 + hgt + fs, 2 * fs, fs, '#38a3a5');
      }
      if (dir > 0) {
        R(ctx, x0 - fs, y0, fs, hgt, '#1d6f8a');
        R(ctx, x0 - 2 * fs, y0 - fs, 2 * fs, fs, '#1d6f8a');
        R(ctx, x0 - 2 * fs, y0 + hgt, 2 * fs, fs, '#1d6f8a');
        R(ctx, x0, y0, wlen, hgt, '#0c2838');
        R(ctx, x0 + fs, y0, Math.max(1, wlen - 2 * fs), fs, '#4f9aa8');
        R(ctx, x0 + wlen + fs, y0 + fs, fs, fs, '#eafcf6');
      } else {
        R(ctx, x0 + wlen, y0, fs, hgt, '#1d6f8a');
        R(ctx, x0 + wlen, y0 - fs, 2 * fs, fs, '#1d6f8a');
        R(ctx, x0 + wlen, y0 + hgt, 2 * fs, fs, '#1d6f8a');
        R(ctx, x0, y0, wlen, hgt, '#0c2838');
        R(ctx, x0 + fs, y0, Math.max(1, wlen - 2 * fs), fs, '#4f9aa8');
        R(ctx, x0 - fs, y0 + fs, fs, fs, '#eafcf6');
      }
    }
    /* one slow shark fin with a trailing wake in the deeper water */
    var sh = fx.shark;
    if (sh) {
      var u = (t / sh.period) % 1;
      var sp = sharkAt(sh, u);
      sx = Math.round(dx + sp.x * v); sy = Math.round(dy + sp.y * v);
      var sfs = v > 0.55 ? 2 : 1;
      if (sx > -30 && sx < bw + 30 && sy > -30 && sy < bh + 30) {
        var stepU = 6 * sfs / (v * sh.total);
        for (k = 1; k <= 3; k++) {
          var qp = sharkAt(sh, u - k * stepU);
          var qx = Math.round(dx + qp.x * v), qy = Math.round(dy + qp.y * v);
          if (qx < -16 || qx > bw + 16 || qy < -16 || qy > bh + 16) continue;
          var yy = qy + (1 + k) * sfs;
          if (k === 1) {
            R(ctx, qx - 3 * sfs, yy, 6 * sfs, sfs, '#9fe0d8');
            R(ctx, qx - sfs, yy, 2 * sfs, sfs, '#eafcf6');
            R(ctx, qx - 5 * sfs, yy + sfs, 3 * sfs, sfs, '#38a3a5');
            R(ctx, qx + 2 * sfs, yy + sfs, 3 * sfs, sfs, '#38a3a5');
          } else if (k === 2) {
            R(ctx, qx - 5 * sfs, yy, 4 * sfs, sfs, '#38a3a5');
            R(ctx, qx + sfs, yy, 4 * sfs, sfs, '#38a3a5');
            R(ctx, qx - 2 * sfs, yy, 3 * sfs, sfs, '#76c893');
          } else {
            R(ctx, qx - 7 * sfs, yy, 3 * sfs, sfs, '#1d6f8a');
            R(ctx, qx + 4 * sfs, yy, 3 * sfs, sfs, '#1d6f8a');
            R(ctx, qx - 3 * sfs, yy, 2 * sfs, sfs, '#38a3a5');
            R(ctx, qx + sfs, yy, 2 * sfs, sfs, '#38a3a5');
          }
        }
        R(ctx, sx - 6 * sfs, sy + 3 * sfs, 3 * sfs, sfs, '#c8f1e6');
        R(ctx, sx + 2 * sfs, sy + 3 * sfs, 3 * sfs, sfs, '#bfeef4');
        R(ctx, sx - 2 * sfs, sy + 4 * sfs, 4 * sfs, sfs, '#76c893');
        R(ctx, sx - 5 * sfs, sy + sfs, 11 * sfs, 2 * sfs, '#071620');
        R(ctx, sx - 3 * sfs, sy - sfs, 7 * sfs, 2 * sfs, '#071620');
        R(ctx, sx - sfs, sy - 3 * sfs, 4 * sfs, 2 * sfs, '#071620');
        R(ctx, sx, sy - 5 * sfs, 2 * sfs, 2 * sfs, '#071620');
        R(ctx, sx - 4 * sfs, sy + sfs, 9 * sfs, sfs, '#35707e');
        R(ctx, sx - 2 * sfs, sy - sfs, 5 * sfs, sfs, '#4b8b98');
        R(ctx, sx, sy - 3 * sfs, 2 * sfs, sfs, '#6fb0ba');
        R(ctx, sx - 3 * sfs, sy + sfs, sfs, sfs, '#bfe6e2');
        R(ctx, sx - sfs, sy - sfs, sfs, sfs, '#bfe6e2');
        R(ctx, sx, sy - 5 * sfs, sfs, sfs, '#8fd3d0');
      }
    }
  }

  function sea(ctx) {
    var hasData = !!(D.data && D.rec && D.rec.state === 'ready');
    var v = hasData ? view() : 0.16;
    var cx = hasData ? D.cx : 0, cy = hasData ? D.cy : 0;
    var p = VPM(), f = FRAME(), mobile = !!(p && p.mobile);
    var sw = mobile ? p.w : W, sh = mobile ? p.h : H;
    renderOcean(hasData ? D.rec : (D.rec && D.rec.ocean ? D.rec : null), cx, cy, v, D.t,
      sw, sh, mobile ? f.x + W / 2 : W / 2, mobile ? f.y + H / 2 : H / 2);
    if (oceanCv) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(oceanCv, mobile ? -f.x : 0, mobile ? -f.y : 0, sw, sh);
    } else {
      ctx.fillStyle = '#0b2239'; ctx.fillRect(mobile ? -f.x : 0, mobile ? -f.y : 0, sw, sh);
    }
  }

  /* Paint the chart on the device-resolution layer. Source pixels are only
     ever high-quality downscaled, exact at 1:1, and smoothly enlarged past
     native, so the art never breaks into buffer-sized blocks at any zoom. */
  function paintScenic() {
    var cv = sizeScenic();
    if (!cv || !sctx || !D.data || !D.rec || !D.rec.img) return false;
    var cw = cv.width, ch = cv.height;
    var p = VPM(), f = FRAME(), mobile = !!(p && p.mobile);
    var sw = mobile ? p.w : W, sh = mobile ? p.h : H;
    var v = view() * (cw / sw);                /* scenic px per painting px */
    var scx = ((mobile ? f.x : 0) + W / 2) * (cw / sw);
    var scy = ((mobile ? f.y : 0) + H / 2) * (ch / sh);
    var dx = scx - D.cx * v, dy = scy - D.cy * v;
    var sig = D.slug + '|' + cw + 'x' + ch + '|' + sw + 'x' + sh + '|' + Math.round(scx) + ',' + Math.round(scy) + '|' + v.toFixed(5) + '|' + D.cx.toFixed(2) + '|' + D.cy.toFixed(2);
    var tick = Math.floor(D.t * 10);
    if (sig === scenicSig && tick === scenicTick) return true;
    scenicSig = sig; scenicTick = tick;

    /* living ocean: GBA pixel field across the whole stage, nearest-scaled behind the painting */
    renderOcean(D.rec, D.cx, D.cy, view(), D.t, sw, sh, mobile ? f.x + W / 2 : W / 2, mobile ? f.y + H / 2 : H / 2);
    if (oceanCv) {
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(oceanCv, 0, 0, cw, ch);
    } else {
      sctx.fillStyle = '#0b2239'; sctx.fillRect(0, 0, cw, ch);
    }

    /* painting from the densest source that still covers the screen texels */
    var rec = D.rec, wd = D.data.w, ht = D.data.h;
    var mip = pickMip(rec, v) || { img: rec.img, s: 1 };
    var img = mip.img, s = mip.s;
    var x0 = Math.max(0, Math.floor(-dx / v)), y0 = Math.max(0, Math.floor(-dy / v));
    var x1 = Math.min(wd, Math.ceil((cw - dx) / v)), y1 = Math.min(ht, Math.ceil((ch - dy) / v));
    if (x1 > x0 && y1 > y0) {
      sctx.imageSmoothingEnabled = !(Math.abs(v - 1) < 0.02);
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(img,
        x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s,
        Math.round(dx + x0 * v), Math.round(dy + y0 * v),
        Math.round((x1 - x0) * v), Math.round((y1 - y0) * v));
    }

    /* 4-frame shoreline foam lapping along the painted coast and pilings */
    if (rec.edge) {
      var phase = Math.floor(D.t * 5) % 4;
      var dot = Math.max(1, Math.round(v * 2.2));
      for (var e = 0; e < rec.edge.length; e++) {
        var lp = (e * 3 + phase * 2) & 3;
        if (lp === 0) continue;
        var p = rec.edge[e];
        var stp = Math.max(1, Math.round(v * (1.2 + lp * 0.8)));
        var sx = Math.round(dx + p.x * v) + p.nx * stp;
        var sy = Math.round(dy + p.y * v) + p.ny * stp;
        if (sx < -8 || sy < -8 || sx > cw + 8 || sy > ch + 8) continue;
        sctx.fillStyle = lp === 3 ? '#e8fbff' : (e % 5 ? '#bfeef4' : '#9fe0d8');
        sctx.fillRect(sx, sy, dot + (lp === 3 ? 1 : 0), dot);
      }
    }
    return true;
  }

  function drawGull(ctx, x, y, i, perched) {
    x = Math.round(x); y = Math.round(y);
    var f = Math.floor(D.t * 5 + i * 1.7) % 3;
    if (!perched) y += Math.round(Math.sin(D.t * 2 + i) * 2);
    R(ctx, x - 1, y + 1, 3, 2, '#f4f1e8');
    R(ctx, x + 1, y, 2, 1, '#f4f1e8');
    R(ctx, x + 3, y, 2, 1, '#d9a441');
    R(ctx, x, y + 2, 1, 1, '#8f969c');
    if (perched) {
      R(ctx, x - 2, y + 1, 1, 1, '#2a3036'); R(ctx, x + 1, y + 1, 1, 1, '#2a3036');
      R(ctx, x - 2, y + 2, 1, 2, '#8a6a3a'); R(ctx, x + 1, y + 2, 1, 2, '#8a6a3a');
      if (f === 0) R(ctx, x - 2, y + 3, 1, 1, '#2a3036');
    } else if (f === 0) {
      R(ctx, x - 4, y - 1, 3, 1, '#e9e6dd'); R(ctx, x + 2, y - 1, 3, 1, '#e9e6dd');
    } else if (f === 1) {
      R(ctx, x - 4, y + 1, 3, 1, '#d8d5cc'); R(ctx, x + 2, y + 1, 3, 1, '#d8d5cc');
    } else {
      R(ctx, x - 4, y + 3, 3, 1, '#d8d5cc'); R(ctx, x + 2, y + 3, 3, 1, '#d8d5cc');
    }
  }
  function drawCrab(ctx, x, y, i) {
    var f = Math.floor(D.t * 6 + i * 1.4) % 3;
    x = Math.round(x) + (f === 0 ? -2 : f === 2 ? 2 : 0); y = Math.round(y);
    R(ctx, x - 2, y, 5, 2, '#c1121f');
    R(ctx, x - 1, y - 1, 3, 1, '#e85d04');
    R(ctx, x - 3, y - 1, 1, 1, '#c1121f'); R(ctx, x + 3, y - 1, 1, 1, '#c1121f');
    R(ctx, x - 3, y + 2, 1, 1, '#7a0c0f'); R(ctx, x + 3, y + 2, 1, 1, '#7a0c0f');
    R(ctx, x - 2, y + 2, 1, 1, '#5a0608'); R(ctx, x + 2, y + 2, 1, 1, '#5a0608');
    if (f === 1) { R(ctx, x - 1, y - 2, 1, 1, '#10141f'); R(ctx, x + 2, y - 2, 1, 1, '#10141f'); }
  }
  function drawWildlife(ctx, v, dx, dy) {
    var b = D.rec && D.rec.bbox; if (!b) return;
    var bw = b.x1 - b.x, bh = b.y1 - b.y; if (bw <= 0 || bh <= 0) return;
    var gulls = [
      { x: b.x + bw * 0.28, y: b.y + bh * 0.20, r: bw * 0.055, p: 0.00, s: 0.50 },
      { x: b.x + bw * 0.72, y: b.y + bh * 0.28, r: bw * 0.042, p: 2.10, s: -0.40 },
      { x: b.x + bw * 0.50, y: b.y + bh * 0.12, r: bw * 0.30, p: 1.20, s: 0.22 }
    ];
    for (var g = 0; g < gulls.length; g++) {
      var q = gulls[g], t = D.t * q.s + q.p;
      var gx = q.x + Math.cos(t) * q.r;
      var gy = q.y + Math.sin(t * 1.6) * q.r * 0.25;
      drawGull(ctx, dx + gx * v, dy + gy * v, g, false);
    }
    var perch = null;
    (D.data.ambience || []).some(function (a) {
      if (a.type === 'palm' || a.type === 'banner' || a.type === 'lantern') { perch = a; return true; }
      return false;
    });
    if (perch) drawGull(ctx, dx + perch.x * v, dy + (perch.y - 22) * v, 4, true);
    else drawGull(ctx, dx + (b.x + bw * 0.16) * v, dy + (b.y + bh * 0.24) * v, 4, true);
    var crabs = (D.data.secrets || []).filter(function (s) { return s.cue === 'crab'; }).slice(0, 2);
    if (!crabs.length) {
      crabs = [{ x: b.x + bw * 0.32, y: b.y + bh * 0.82 }, { x: b.x + bw * 0.68, y: b.y + bh * 0.78 }];
    }
    for (var c = 0; c < crabs.length; c++) {
      var s = crabs[c];
      drawCrab(ctx, dx + (s.x + (c ? 16 : -12)) * v, dy + (s.y + 6) * v, c + 5);
    }
  }

  function ambience(ctx) {
    if (!D.data) return;
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    (D.data.ambience || []).forEach(function (a, i) {
      var sx = dx + a.x * v, sy = dy + a.y * v;
      if (sx < -8 || sy < -8 || sx > W + 8 || sy > H + 8) return;
      if (a.type === 'smoke') {
        for (var p = 0; p < 3; p++) {
          var t = (D.t * 0.25 + p / 3 + i * 0.13) % 1;
          R(ctx, sx + Math.round(Math.sin(t * 6 + i) * 1.4), sy - 3 - Math.round(t * 13), 1, 1, p % 2 ? '#8a9aa2' : '#b8c4c8');
        }
      } else if (a.type === 'lantern') {
        var fl = (Math.floor(D.t * 5 + i) % 3) === 0;
        /* warm lantern glow pool: hard-edged dithered amber diamond, never a soft gradient */
        var gr = Math.max(4, Math.round(9 * Math.min(1.4, Math.max(0.6, v * 2.2))));
        for (var gd = -gr; gd <= gr; gd++) {
          for (var ge = -gr; ge <= gr; ge++) {
            var gq = Math.abs(gd) + Math.abs(ge);
            if (gq > gr || ((gd + ge + (fl ? 1 : 0)) & 1)) continue;
            R(ctx, sx + gd, sy + ge, 1, 1, gq < gr * 0.45 ? (fl ? 'rgba(255,196,96,.20)' : 'rgba(255,206,120,.14)') : (fl ? 'rgba(255,142,46,.10)' : 'rgba(255,166,60,.07)'));
          }
        }
        R(ctx, sx - 1, sy - 1, 3, 3, fl ? 'rgba(255,190,80,.28)' : 'rgba(255,170,60,.16)');
        R(ctx, sx, sy, 1, 1, fl ? '#ffe9a8' : '#f4b64a');
      } else if (a.type === 'palm') {
        var sw = Math.round(Math.sin(D.t * 1.2 + i) * 1);
        R(ctx, sx - 2 + sw, sy - 1, 1, 1, '#1f5c2e');
        R(ctx, sx + 1 + sw, sy, 1, 1, '#2f7d3e');
      } else if (a.type === 'banner') {
        var b = Math.round(Math.sin(D.t * 2.2 + i) * 1);
        R(ctx, sx + b, sy, 1, 2, '#a4161a');
      } else if (a.type === 'gull') {
        drawGull(ctx, sx, sy, i, false);
      } else if (a.type === 'crab') {
        drawCrab(ctx, sx, sy, i + 9);
      }
    });
    if (D.slug === 'k11-sea-dog-tavern') k11Chrome(ctx, v, dx, dy);
    drawWildlife(ctx, v, dx, dy);
  }

  /* K-11 grows in place: every Crew Hoard tier adds a banner and lantern row,
     and a Pirate Legend gets ghost-fire light in the sea-arch hatch. */
  function k11Chrome(ctx, v, dx, dy) {
    var row = 0, tier = hoardTier();
    (D.data.hotspots || []).forEach(function (h) { if (h.id === 'tavern') row = h; });
    if (!row) return;
    var bx = Math.round(dx + row.x * v), by = Math.round(dy + row.y * v);
    var cols = ['#a4161a', '#c2351a', '#f9c74f'], n = Math.min(3, Math.max(0, tier - 1));
    for (var i = 0; i < n; i++) {
      var bx2 = bx - 34 + i * 34, sway = Math.round(Math.sin(D.t * 2.1 + i) * 1);
      R(ctx, bx2 + sway, by - 52, 2, 18, '#3a2410');
      R(ctx, bx2 - 5 + sway, by - 50, 12, 8, cols[i]);
      R(ctx, bx2 - 3 + sway, by - 48, 8, 4, '#f4ecd8');
      R(ctx, bx2 + sway, by - 42, 2, 3, '#3a2410');
    }
    if (tier >= 2) {
      for (var l = 0; l < 4; l++) {
        var lx = bx - 42 + l * 28, ly = by - 24 + (l & 1) * 4;
        var fl = (Math.floor(D.t * 5 + l) % 3) === 0;
        R(ctx, lx - 2, ly - 2, 5, 5, fl ? 'rgba(255,190,80,.22)' : 'rgba(255,170,60,.12)');
        R(ctx, lx, ly, 1, 2, fl ? '#ffe9a8' : '#f4b64a');
      }
    }
    if (legendOpen()) {
      var gx = 0, gy = 0;
      (D.data.hotspots || []).forEach(function (h) { if (h.id === 'grotto') { gx = Math.round(dx + h.x * v); gy = Math.round(dy + h.y * v); } });
      if (gx) {
        for (var q = 0; q < 7; q++) {
          var a = D.t * 1.4 + q / 7 * Math.PI * 2;
          R(ctx, gx + Math.cos(a) * 13, gy - 8 + Math.sin(a) * 6, 1, 1, q % 2 ? '#9ffcff' : '#4fd8e6');
        }
        R(ctx, gx - 3, gy - 16, 6, 6, 'rgba(80,240,230,.18)');
      }
    }
  }

  function cue(ctx, sec, sx, sy) {
    var period = sec.cue === 'glint' ? 4.4 : 2.6;
    var on = (D.t + (sec.x % 7) * 0.31) % period;
    if (on > 0.5 && sec.cue !== 'crab') return;
    if (sec.cue === 'glint') {
      R(ctx, sx, sy, 2, 1, '#fff6d8'); R(ctx, sx + 1, sy - 1, 1, 1, '#ffffff');
    } else if (sec.cue === 'bottle') {
      var bob = Math.round(Math.sin(D.t * 2 + sec.x) * 1);
      R(ctx, sx, sy + bob, 2, 3, '#5a3418'); R(ctx, sx, sy + bob, 1, 1, '#90e0ef');
    } else if (sec.cue === 'rune') {
      var fl = (Math.floor(D.t * 3) % 2) ? '#b07cff' : '#6a3fb0';
      R(ctx, sx, sy, 1, 2, fl); R(ctx, sx + 1, sy + 1, 1, 1, fl);
    } else if (sec.cue === 'crab') {
      var step = Math.round(Math.sin(D.t * 1.4 + sec.x) * 2);
      R(ctx, sx + step, sy, 3, 1, '#c1121f'); R(ctx, sx + step + 1, sy - 1, 1, 1, '#f4d58d');
      R(ctx, sx + step - 1, sy + 1, 1, 1, '#7a0c0f'); R(ctx, sx + step + 3, sy + 1, 1, 1, '#7a0c0f');
    }
  }

    /* ---- tucked island keg: small findable prop, chance per cycle, per-island cooldown ---- */
  function kegSpot() {
    if (!D.data || !D.data.keg || D.intro || !window.Arc || !Arc.islandKegReady) return null;
    var id = D.islandId || D.slug; if (!id) return null;
    if (D.data.keg.x === undefined || D.data.keg.y === undefined) return null;
    return Arc.islandKegReady(id) ? { x: D.data.keg.x, y: D.data.keg.y, id: id } : null;
  }
  function collectKeg(k) {
    if (!k || !window.Arc || !Arc.islandKegTake) return false;
    if (Arc.islandKegTake(k.id)) {
      D.kegFx = { x: k.x, y: k.y, t: 0 };
      sfx('chest');
      return true;
    }
    sfx('ui');
    return false;
  }
  function drawIslandKeg(ctx) {
    var k = kegSpot();
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    if (k) {
      var sx = Math.round(dx + k.x * v), sy = Math.round(dy + k.y * v);
      if (sx >= -28 && sx <= W + 28 && sy >= -28 && sy <= H + 28) {
        var bob = Math.round(Math.sin(D.t * 2.1 + k.x) * 1);
        var sc = v > 1.6 ? 2 : 1;                    /* crisp 2x pixel block up close */
        var w = 10 * sc, h = 13 * sc, x0 = sx - Math.round(w / 2), y0 = sy - h + bob + 6;
        /* contact shadow + crimson keg body, brass hoops, bung and sparking fuse */
        R(ctx, sx - Math.round(w / 2), sy + bob + 6, w, Math.max(1, sc), 'rgba(6,12,18,.38)');
        R(ctx, x0 - 1, y0 - 1, w + 2, h + 2, '#14100c');
        R(ctx, x0, y0, w, h, '#a8281c'); R(ctx, x0, y0, w, Math.max(1, sc), '#d4482e');
        R(ctx, x0, y0 + Math.round(h * 0.28), w, Math.max(1, sc), '#d4a84f');
        R(ctx, x0, y0 + Math.round(h * 0.72), w, Math.max(1, sc), '#6e1a12');
        R(ctx, x0 + Math.round(w / 2) - Math.max(1, Math.round(sc / 2)), y0, Math.max(2, sc), h, '#7c1e14');
        R(ctx, x0 + 1, y0 - sc, Math.max(1, sc), sc, '#14100c');
        var fl = Math.floor(D.t * 8 + k.x) % 2;
        R(ctx, x0 + Math.round(w / 2), y0 - 2 * sc, Math.max(1, sc), Math.max(1, sc), fl ? '#ffd166' : '#ff7b1c');
        var gl = (D.t * 0.5 + k.y * 0.01) % 1;
        if (gl < 0.3) R(ctx, x0 + w + sc, y0 - 2 * sc - Math.round(gl * 5 * sc), Math.max(1, sc), Math.max(1, sc), '#fff6d8');
      }
    }
    if (D.kegFx) {
      var f = D.kegFx, fx = dx + f.x * v, fy = dy + f.y * v, r = Math.round(f.t * 26);
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        R(ctx, fx + Math.cos(a) * r, fy + Math.sin(a) * r * 0.6, 2, 2, i % 2 ? '#fff6d8' : '#ffd166');
      }
    }
  }

  function drawSecrets(ctx) {
    if (!D.data) return;
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    D.data.secrets.forEach(function (sec) {
      var sx = dx + sec.x * v, sy = dy + sec.y * v;
      if (sx < -10 || sy < -10 || sx > W + 10 || sy > H + 10) return;
      cue(ctx, sec, Math.round(sx), Math.round(sy));
    });
    if (D.secretFx) {
      var f = D.secretFx, t = f.t;
      if (t < 0.6) {
        var cx = dx + f.sec.x * v, cy = dy + f.sec.y * v;
        var r = Math.round(t * 20);
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2;
          R(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 1, 1, i % 2 ? '#fff6d8' : '#ffd166');
        }
      }
    }
  }

  /* one 48x48 sprite per icon and bob frame, so the crisp shield pin stays hard-edged at every zoom */
  var pinCache = {};
  function pinSprite(icon, phase) {
    var k = icon + phase;
    if (pinCache[k]) return pinCache[k];
    var c = document.createElement('canvas'); c.width = 48; c.height = 48;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    Pins.draw(g, icon, 0, 0, phase * 0.5, 48);
    pinCache[k] = c;
    return c;
  }

  function drawPins(ctx) {
    if (!D.data) return;
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    var sc = pinScale(), size = Math.round(48 * sc);
    var phase = Math.floor(D.t * 2) % 2;
    allPins().forEach(function (h) {
      var sx = dx + h.x * v, sy = dy + h.y * v;
      if (sx < -52 || sx > W + 52 || sy - size > H + 14 || sy < -20) return;
      sx = Math.round(sx); sy = Math.round(sy);
      /* tip sits on the doorway or pier entrance; the pin body rises above it */
      var bottom = sy - 3, top = bottom - size;
      R(ctx, sx, sy - 3, 1, 3, '#10141f');
      R(ctx, sx, sy, 1, 1, '#f9c74f');
      R(ctx, sx - 2, sy + 1, 5, 1, 'rgba(6,12,18,.45)');
      if (window.Pins) ctx.drawImage(pinSprite(iconFor(h), phase), Math.round(sx - size / 2), Math.round(top), size, size);
      else { R(ctx, sx - 3, sy - 13, 7, 7, '#f9c74f'); R(ctx, sx - 2, sy - 12, 5, 5, '#10141f'); }
    });
  }

  function hud(ctx) {
    D.buttons = [];
    /* the minigame shell paints over the whole chart HUD and owns every tap */
    if (D.challenge && D.challenge.mg && window.Minigame && Minigame.active()) return;
    var mob = !!(window.Viewport && Viewport.mobile);
    if (mob) {
      /* the HUD hugs the real screen edges of the full-bleed diorama */
      var S = stageBounds(), cxH = (S.x0 + S.x1) / 2, cyH = (S.y0 + S.y1) / 2;
      var topY = S.y0 + 4, botY = S.y1 - 46;
      function mbtn(x, y, w, h, label, col, fn) {
        panel(ctx, x, y, w, h, 'hud');
        var txt = Viewport.clipText(label, Math.max(4, Math.floor((w - 14) / 12)));
        text(ctx, txt, x + w / 2, y + Math.round((h - 14) / 2), { color: col || 'bone', align: 'center', scale: 2, shadow: 'dark' });
        var hh = tapUnits(), hy = y < cyH ? S.y0 : S.y1 - hh;
        D.buttons.push({ x: x, y: hy, w: w, h: hh, fn: fn, label: label });
      }
      mbtn(S.x0 + 4, topY, 92, 38, '< SHIP', 'steel', leave);
      var n = foundCount(D.slug), total = D.data ? D.data.secrets.length : 4;
      var jlab = 'JOURNAL ' + n + '/' + total;
      var jw = Math.max(106, jlab.length * 12 + 14);
      var nm = D.data ? String(D.data.name || '').replace(/\s*\([^)]*\)\s*$/, '') : 'CHARTING...';
      var nameX = S.x0 + 102, nameW = S.w - jw - 112;
      panel(ctx, nameX, topY, nameW, 38, 'hud');
      text(ctx, Viewport.clipText(nm, Math.max(8, Math.floor((nameW - 12) / 12))), nameX + nameW / 2, topY + 12, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      mbtn(S.x1 - 4 - jw, topY, jw, 38, jlab, n >= total ? 'brass' : 'bone', openBook);
      if (!D.sel && !D.modal && !D.book && !D.dlg && !D.challenge) {
        var g = G(), on = g ? !!g.music : true;
        if (expeditionConfig()) {
          mbtn(S.x0 + 4, botY, 132, 42, 'MUSIC ' + (on ? 'ON' : 'OFF'), on ? 'bone' : 'steel', toggleMusic);
          mbtn(S.x0 + 142, botY, S.w - 142 - 114, 42, 'ENTER EXPEDITION', 'brass', launchExpedition);
          mbtn(S.x1 - 4 - 104, botY, 104, 42, 'MAP', 'brass', openChartMap);
        } else {
          mbtn(S.x0 + 4, botY, 132, 42, 'MUSIC ' + (on ? 'ON' : 'OFF'), on ? 'bone' : 'steel', toggleMusic);
          var hintX = S.x0 + 142, hintW = S.w - 270;
          panel(ctx, hintX, botY, hintW, 42, 'hud');
          if (S.w >= 560) {
            text(ctx, 'DRAG TO PAN  OR  PINCH TO ZOOM', hintX + hintW / 2, botY + 14, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
          } else {
            text(ctx, 'DRAG TO PAN', hintX + hintW / 2, botY + 4, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
            text(ctx, 'OR PINCH TO ZOOM', hintX + hintW / 2, botY + 22, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
          }
          mbtn(S.x1 - 4 - 118, botY, 118, 42, 'MAP', 'brass', openChartMap);
        }
      }
      return;
    }
    function btn(x, y, w, h, label, col, fn) {
      panel(ctx, x, y, w, h, 'hud');
      text(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), { color: col || 'brass', align: 'center', shadow: 'dark' });
      var hh = tapUnits(), hy = y < H / 2 ? 0 : H - hh;
      D.buttons.push({ x: x, y: hy, w: w, h: hh, fn: fn, label: label });
    }
    btn(6, 6, 62, 15, '< SHIP', 'steel', leave);
    var nmd = D.data ? D.data.name : 'CHARTING...';
    panel(ctx, 72, 6, 290, 15, 'hud');
    text(ctx, nmd, 217, 10, { color: 'bone', align: 'center', shadow: 'dark' });
    var nd = foundCount(D.slug), totald = D.data ? D.data.secrets.length : 4;
    btn(368, 6, 106, 15, 'JOURNAL ' + nd + '/' + totald, nd >= totald ? 'brass' : 'steel', openBook);
    if (!D.sel && !D.modal && !D.book && !D.dlg && !D.challenge) {
      var gd = G(), ond = gd ? !!gd.music : true;
      if (expeditionConfig()) {
        btn(6, 298, 100, 16, 'MUSIC ' + (ond ? 'ON' : 'OFF'), ond ? 'bone' : 'steel', toggleMusic);
        btn(112, 298, 240, 16, 'ENTER EXPEDITION', 'brass', launchExpedition);
        btn(358, 298, 116, 16, 'MAP', 'brass', openChartMap);
      } else {
        btn(6, 298, 116, 16, 'MUSIC ' + (ond ? 'ON' : 'OFF'), ond ? 'bone' : 'steel', toggleMusic);
        panel(ctx, 128, 298, 224, 16, 'hud');
        text(ctx, 'DRAG TO PAN  OR  PINCH TO ZOOM', 240, 303, { color: 'steel', align: 'center', shadow: 'dark' });
        btn(358, 298, 116, 16, 'MAP', 'brass', openChartMap);
      }
    }
  }

  function buttons(ctx, list) {
    var x = 16;
    list.forEach(function (b) {
      var w = b.w || 120;
      panel(ctx, x, 268, w, 24, b.on ? 'parch' : 'wood');
      text(ctx, b.label, x + w / 2, 276, { color: b.on ? 'ink' : 'gold', align: 'center', shadow: b.on ? null : 'dark' });
      D.buttons.push({ x: x, y: 252, w: w, h: tapUnits(), fn: b.fn, label: b.label });
      x += w + 8;
    });
  }

  function drawSheet(ctx) {
    var h = D.sel; if (!h) return;
    panel(ctx, 8, 202, 464, 108, 'wood');
    if (window.Pins) Pins.draw(ctx, iconFor(h), 14, 208, D.t, 48);
    text(ctx, h.name, 70, 210, { color: 'gold', shadow: 'dark' });
    text(ctx, h.sub || '', 70, 221, { color: 'teal', shadow: 'dark' });
    var blurb = h.blurb || '';
    if (window.Art && Art.wrap) {
      var lines = Art.wrap(blurb, 58).slice(0, 2);
      lines.forEach(function (l, i) { text(ctx, l, 70, 236 + i * 9, { color: 'white', shadow: 'dark' }); });
    } else text(ctx, blurb.slice(0, 58), 70, 236, { color: 'white', shadow: 'dark' });
    var primary = h.primary || { shop: 'OPEN SHOP', tavern: 'ENTER TAVERN', guild: 'GUILD LEDGER', emissary: 'EMISSARY', hall: 'OPEN GRAND HALL', grotto: 'SPECTRAL GROTTO', servant: 'THE SERVANT', voyage: 'VOYAGE TABLE', journal: 'CREW JOURNAL', dig: 'DIG', duel: 'DUEL', lock: 'PICK LOCK' }[h.action] || 'TALK';
    var list = [{ label: primary, w: 148, on: true, fn: function () { runAction(h); } }];
    if (!h.run && h.action !== 'talk') list.push({ label: 'TALK', w: 104, fn: function () { talk(h); } });
    list.push({ label: 'CLOSE', w: 92, fn: function () { D.sel = null; D.focus = null; sfx('ui'); } });
    buttons(ctx, list);
  }

  function portrait(ctx, x, y, h) {
    R(ctx, x - 1, y - 1, 34, 34, '#10141f');
    R(ctx, x, y, 32, 32, '#1a2a36');
    var skin = '#e0ac69', shade = '#b07a47', dark = '#10141f';
    R(ctx, x + 10, y + 10, 13, 15, skin);
    R(ctx, x + 10, y + 20, 13, 2, shade);
    R(ctx, x + 13, y + 15, 2, 2, dark); R(ctx, x + 20, y + 15, 2, 2, dark);
    R(ctx, x + 15, y + 21, 4, 1, '#7a3b2a');
    if (h.icon === 'skull') { R(ctx, x + 9, y + 8, 15, 4, '#2b1a33'); }
    else if (h.icon === 'tankards' || h.icon === 'quest') { R(ctx, x + 8, y + 8, 17, 3, '#a4161a'); R(ctx, x + 20, y + 11, 5, 9, '#a4161a'); }
    else if (h.icon === 'cutlass' || h.icon === 'anchor') { R(ctx, x + 7, y + 7, 19, 3, '#0a141b'); R(ctx, x + 11, y + 5, 11, 2, '#0a141b'); }
    else { R(ctx, x + 8, y + 8, 17, 3, '#3d2412'); R(ctx, x + 9, y + 6, 15, 2, '#5a3418'); }
    R(ctx, x + 11, y + 25, 11, 4, '#2a3540');
  }

  function drawDialogue(ctx) {
    var d = D.dlg; if (!d) return;
    panel(ctx, 12, 214, 456, 92, 'wood');
    /* painted GBA bust when the speaker is one of the seven core NPCs; hand-drawn fallback otherwise */
    var rk = window.Portraits && Portraits.rasterKeyForHotspot ? Portraits.rasterKeyForHotspot(d.h) : null;
    if (!(rk && window.Portraits.drawRaster(ctx, rk, 18, 226, 42, 46))) portrait(ctx, 22, 232, d.h);
    text(ctx, d.h.name, 64, 220, { color: 'gold', shadow: 'dark' });
    var line = d.lines[Math.min(d.line, d.lines.length - 1)] || '';
    if (window.Art && Art.wrap) {
      Art.wrap(line, 46).slice(0, 3).forEach(function (l, i) { text(ctx, l, 64, 238 + i * 11, { color: 'white', shadow: 'dark' }); });
    } else text(ctx, line.slice(0, 46), 64, 238, { color: 'white', shadow: 'dark' });
    text(ctx, 'TAP TO CONTINUE', 458, 292, { color: 'teal', align: 'right', shadow: 'dark' });
  }

  /* native full-bleed phone Field Journal for the diorama book overlay (2x text, paged when needed) */
  function drawBookMobile(ctx, p) {
    var vw = p.w, vh = p.h, port = p.portrait, found = foundFor(D.slug), list = D.data ? D.data.secrets : [];
    D.buttons = [];
    PhoneUI.bg(ctx, 'wood');
    var P = { x: 8, y: 8, w: vw - 16, h: vh - 16 };
    Art.panel(ctx, P.x, P.y, P.w, P.h, 'parch');
    Art.text(ctx, 'FIELD JOURNAL', P.x + P.w / 2, P.y + 12, { color: 'ink', align: 'center', scale: 2, shadow: null });
    Art.text(ctx, (D.data ? D.data.name : '').toUpperCase(), P.x + P.w / 2, P.y + 34, { color: 'brown', align: 'center', scale: 2, shadow: null });
    R(ctx, '#a8905e', P.x + 24, P.y + 54, P.w - 48, 2);
    var cpl = Math.floor((P.w - 44) / 12), lh = port ? 20 : 17, gap = port ? 10 : 6;
    var btnH = port ? 58 : 40, btnY = P.y + P.h - (port ? 16 : 10) - btnH;
    var contentTop = P.y + 64, contentBottom = btnY - 10;
    var blocks = list.map(function (s, i) {
      var got = !!found[s.id], nm = (i + 1) + '. ' + (got ? s.name : 'UNDISCOVERED SECRET');
      var body = got ? (s.cue ? '[' + s.cue.toUpperCase() + '] ' : '') + (s.text || '') : 'FIND IT ON THIS CHART: ' + (s.cue || 'GLINT').toUpperCase();
      var nl = PhoneUI.wrap(nm, cpl), bl = PhoneUI.wrap(body, cpl);
      return { got: got, nl: nl, bl: bl, h: (nl.length + bl.length) * lh };
    });
    var pages = [], cur = [], hs = 0, avail = contentBottom - contentTop;
    blocks.forEach(function (b) {
      var g = cur.length ? gap : 0;
      if (cur.length && hs + g + b.h > avail) { pages.push(cur); cur = []; hs = 0; g = 0; }
      cur.push(b); hs += g + b.h;
    });
    if (cur.length || !pages.length) pages.push(cur);
    var pg = Math.max(0, Math.min(pages.length - 1, D.bookPg | 0)); D.bookPg = pg;
    var y = contentTop;
    pages[pg].forEach(function (b, bi) {
      if (bi) y += gap;
      b.nl.forEach(function (l) { Art.text(ctx, l, P.x + 22, y, { color: b.got ? 'ink' : 'steel', scale: 2, shadow: null }); y += lh; });
      b.bl.forEach(function (l) { Art.text(ctx, l, P.x + 22, y, { color: b.got ? 'brown' : 'steel', scale: 2, shadow: null }); y += lh; });
    });
    if (pages.length > 1) {
      var hot = [];
      PhoneUI.btn(ctx, 'PREV', P.x + 16, btnY, 130, btnH, { hot: hot, disabled: pg <= 0, fn: function () { D.bookPg = Math.max(0, pg - 1); sfx('ui'); } });
      Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages.length, P.x + P.w / 2, btnY + Math.round((btnH - 14) / 2), { color: 'brown', align: 'center', scale: 2, shadow: null });
      PhoneUI.btn(ctx, 'NEXT', P.x + P.w - 16 - 130, btnY, 130, btnH, { hot: hot, disabled: pg >= pages.length - 1, fn: function () { D.bookPg = Math.min(pages.length - 1, pg + 1); sfx('ui'); } });
      D.buttons = hot.concat([{ x: P.x + P.w - 16 - 120, y: P.y + 6, w: 120, h: 44, fn: function () { D.book = false; sfx('ui'); }, label: 'CLOSE' }]);
      PhoneUI.btn(ctx, 'CLOSE', P.x + P.w - 16 - 120, P.y + 6, 120, 44, { fn: function () { D.book = false; sfx('ui'); } });
    } else {
      Art.text(ctx, 'TAP TO CLOSE', P.x + P.w / 2, btnY + Math.round((btnH - 14) / 2), { color: 'brown', align: 'center', scale: 2, shadow: null });
    }
  }
  function drawBook(ctx) {
    if (window.Viewport && window.Viewport.mobile && window.PhoneUI) {
      var p = VPM(), f = FRAME();
      ctx.save(); ctx.translate(-f.x, -f.y); drawBookMobile(ctx, p); ctx.restore();
      return;
    }
    panel(ctx, 42, 32, 396, 256, 'parch');
    text(ctx, 'FIELD JOURNAL', 240, 40, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, D.data ? D.data.name : '', 240, 60, { color: 'brown', align: 'center', shadow: null });
    var y = 78, found = foundFor(D.slug), list = D.data ? D.data.secrets : [];
    list.forEach(function (s, i) {
      var got = !!found[s.id];
      var nm = (i + 1) + '. ' + (got ? s.name : 'UNDISCOVERED SECRET');
      text(ctx, nm.length > 46 ? nm.slice(0, 45) + '.' : nm, 58, y, { color: got ? 'ink' : 'grey', shadow: null });
      if (got) text(ctx, (s.cue || '').toUpperCase(), 420, y, { color: 'brown', align: 'right', shadow: null });
      if (got && s.text && window.Art && Art.wrap) {
        Art.wrap(s.text, 58).slice(0, 2).forEach(function (l, li) {
          text(ctx, l, 66, y + 9 + li * 9, { color: 'brown', shadow: null });
        });
      } else if (!got) text(ctx, 'FIND IT ON THIS CHART: ' + ((s.cue || 'GLINT').toUpperCase()), 66, y + 9, { color: 'grey', shadow: null });
      y += 40;
    });
    text(ctx, 'TAP TO CLOSE', 240, 264, { color: 'brown', align: 'center', shadow: null });
  }

  function drawFound(ctx) {
    var m = D.modal; if (!m || m.type !== 'found') return;
    var s = m.sec;
    panel(ctx, 54, 60, 372, 196, 'parch');
    text(ctx, m.again ? 'ALREADY IN THE JOURNAL' : 'NEW DISCOVERY', 240, 70, { color: 'brown', align: 'center', shadow: null });
    var long = (s.name || '').length > 22;
    var nmLines = long && window.Art && Art.wrap ? Art.wrap(s.name || '', 38).slice(0, 2) : [(s.name || '').slice(0, 44)];
    nmLines.forEach(function (l, i) { text(ctx, l, 240, 88 + i * 11, { color: 'ink', align: 'center', scale: long ? 1 : 2, shadow: null }); });
    var ty = long ? 88 + nmLines.length * 11 + 6 : 108;
    if (window.Art && Art.wrap) Art.wrap(s.text || '', 52).slice(0, 4).forEach(function (l, i) { text(ctx, l, 240, ty + i * 10, { color: 'brown', align: 'center', shadow: null }); });
    else text(ctx, (s.text || '').slice(0, 52), 240, ty, { color: 'brown', align: 'center', shadow: null });
    if (!m.again) text(ctx, '+' + (s.reward || 40) + ' GOLD  -  JOURNAL ' + foundCount(D.slug) + '/' + D.data.secrets.length, 240, 210, { color: 'gold', align: 'center', shadow: null });
    text(ctx, 'TAP TO CLOSE', 240, 236, { color: 'brown', align: 'center', shadow: null });
  }

  function drawChallenge(ctx) {
    var c = D.challenge; if (!c) return;
    if (c.mg && window.Minigame && Minigame.active()) { Minigame.draw(ctx); return; }
    var sx = Math.round(c.shake ? Math.sin(D.t * 70) * c.shake : 0);
    ctx.save(); ctx.translate(sx, 0);
    panel(ctx, 54, 74, 372, 182, 'wood');
    text(ctx, (c.h.name || 'CHALLENGE'), 240, 82, { color: 'gold', align: 'center', shadow: 'dark' });
    text(ctx, c.phase === 'done' ? (c.hit ? 'SUCCESS' : 'FAILED') : c.kind === 'lock' ? 'STOP EACH DIAL IN THE GOLD NOTCH' : c.kind === 'duel' ? 'PARRY THE BLOW IN THE GOLD BAND' : 'STOP THE MARKER IN THE GOLD BAND',
      240, 96, { color: c.phase === 'done' ? (c.hit ? 'green' : 'red') : 'white', align: 'center', shadow: 'dark' });
    /* the timing bar: zone shrinks with the region and widens by nothing else */
    R(ctx, 92, 116, 296, 18, '#10141f'); R(ctx, 94, 118, 292, 14, '#2a3540');
    R(ctx, 94 + 292 * (0.5 - c.zone), 118, Math.max(8, 292 * c.zone * 2), 14, '#7a5a1e');
    R(ctx, 94 + 292 * (0.5 - c.zone) + 1, 119, Math.max(6, 292 * c.zone * 2 - 2), 3, '#f9c74f');
    var mx = 94 + 292 * c.marker;
    R(ctx, mx - 2, 112, 4, 26, '#10141f'); R(ctx, mx - 1, 114, 2, 22, '#fff6d8'); R(ctx, mx - 1, 114, 2, 2, '#a4161a');
    if (c.flash > 0) { R(ctx, 92, 116, 296, 18, c.hit ? 'rgba(249,199,79,.32)' : 'rgba(164,22,26,.30)'); }
    /* pixel dials for a vault, pips for a dig or duel */
    if (c.kind === 'lock') {
      var total = c.dials * 30 - 6, x0 = 240 - total / 2;
      for (var i = 0; i < c.dials; i++) {
        var on = i === c.dial, done = i < c.dial, dx = x0 + i * 30;
        R(ctx, dx, 148, 24, 24, '#10141f'); R(ctx, dx + 2, 150, 20, 20, done ? '#2a7a4a' : on ? '#5a3a1f' : '#2a3540');
        R(ctx, dx + 11, 154, 2, 12, on ? '#f9c74f' : '#6a7a86');
        R(ctx, dx + 6, 159, 12, 2, on ? '#fff6d8' : '#4a5a66');
        if (done) R(ctx, dx + 8, 158, 8, 3, '#9ef0b8');
      }
      text(ctx, 'PICKS ' + c.picks + '   DIAL ' + Math.min(c.dials, c.dial + 1) + '/' + c.dials, 240, 180, { color: 'teal', align: 'center', shadow: 'dark' });
    } else {
      var pips = c.kind === 'duel' ? 3 : 3, left = c.kind === 'duel' ? c.hearts : c.strikes;
      for (var p = 0; p < pips; p++) R(ctx, 216 + p * 16, 152, 10, 10, p < left ? (c.kind === 'duel' ? '#c1121f' : '#f9c74f') : '#2a3540');
      text(ctx, c.kind === 'duel' ? 'HEARTS ' + c.hearts : 'STRIKES ' + c.strikes + '   DEPTH ' + c.hits + '/' + (c.kind === 'duel' ? 3 : 3), 240, 170, { color: 'teal', align: 'center', shadow: 'dark' });
    }
    if (c.msg) text(ctx, c.msg.slice(0, 52), 240, 198, { color: c.phase === 'done' ? 'gold' : 'white', align: 'center', shadow: 'dark' });
    text(ctx, c.phase === 'done' ? 'TAP TO CLOSE' : 'TAP TO STOP', 240, 218, { color: 'teal', align: 'center', shadow: 'dark' });
    ctx.restore();
    D.buttons.push({ x: 54, y: 74, w: 372, h: 182, fn: challengeTap });
  }

  function drawCabinet(ctx, p, f) {
    var pal = window.Viewport ? Viewport.PAL : null;
    if (!pal) return;
    var vw = p.w, vh = p.h;
    ctx.fillStyle = pal.panel; ctx.fillRect(0, 0, vw, vh);
    dith(ctx, pal.ink, 0, 0, vw, vh, 11);
    ctx.fillStyle = pal.line;
    for (var y = 8; y < vh - 8; y += 16) ctx.fillRect(0, y, vw, 1);
    if (p.portrait) {
      panel(ctx, 8, 70, 464, 96, 'hud');
      text(ctx, 'SCENIC CHART', 240, 82, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      var nm = D.data ? D.data.name : 'CHARTING...';
      text(ctx, Viewport.clipText(nm, 32), 240, 106, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      R(ctx, pal.ink, 0, f.y - 10, vw, 10); R(ctx, pal.brassDk, 0, f.y - 4, vw, 1);
      R(ctx, pal.ink, 0, f.y + H, vw, 12); R(ctx, pal.brassDk, 0, f.y + H + 5, vw, 1);
      panel(ctx, 8, 760, 464, 96, 'hud');
      text(ctx, 'DRAG TO PAN', 240, 774, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
      text(ctx, 'PINCH TO ZOOM - TAP PINS', 240, 798, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      panel(ctx, 8, 880, 464, 96, 'hud');
      text(ctx, 'TAP A PIN TO OPEN THE ISLE', 240, 894, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      text(ctx, '< SHIP AND MAP STAY ON THE FRAME', 240, 918, { color: 'bone', align: 'center', scale: 2, shadow: 'dark' });
    } else {
      var railL = f.x, railR = vw - (f.x + W);
      [railL, railR].forEach(function (rw, idx) {
        if (rw <= 0) return;
        var rx = idx === 0 ? 0 : f.x + W;
        ctx.fillStyle = pal.panel; ctx.fillRect(rx, 0, rw, vh);
        dith(ctx, pal.ink, rx, 0, rw, vh, 10);
        R(ctx, rx + (idx === 0 ? rw - 2 : 0), 0, 2, vh, pal.line);
        for (var yy = 30; yy < vh - 24; yy += 46) {
          R(ctx, rx + Math.round(rw / 2) - 4, yy, 8, 8, pal.brass);
          R(ctx, rx + Math.round(rw / 2) - 2, yy + 2, 4, 4, pal.ink);
          R(ctx, rx + 8, yy + 22, Math.max(4, rw - 16), 1, pal.brassDk);
        }
      });
    }
    ctx.fillStyle = pal.brassDk;
    ctx.fillRect(0, 2, vw, 1); ctx.fillRect(0, vh - 3, vw, 1);
  }
  /* Outpost / Seaport piers: the captain's 3-layer 3/4 ship is pinned to the island's world mooring point
     and rides the EXACT same pan (D.cx/D.cy) and zoom (view()) transform as ground.png and the pins,
     so it stays moored beside the painted pier, pans with the island and clips at the frame edges. */
  function mooredPlacement() {
    if (!D.data || !D.slug) return null;
    var isl = window.World && D.islandId ? World.islandById(D.islandId) : null;
    if (!isl || !isl.moor) return null;
    if (isl.kind !== 'outpost' && isl.kind !== 'seaport' && isl.id !== 'seadog') return null;   /* v167: K-11's Glorious Sea Dog also berths the captain's ship */
    var aw = D.data.w || isl.w || 1, ah = D.data.h || isl.h || 1;
    var mx = (isl.moor.x - isl.x0) * (aw / (isl.w || aw));
    var my = (isl.moor.y - isl.y0) * (ah / (isl.h || ah));
    var spec = window.Cosmetics && Cosmetics.shipSpec ? Cosmetics.shipSpec() : { livery: 0, klass: 'sloop', wheel: 'oak', capstan: 'oak', cannon: 'iron' };
    var hullKey = (window.ShipRaster && ShipRaster.hullForSpec) ? ShipRaster.hullForSpec(spec) : 'sloop';
    var lay = (window.ShipRaster && ShipRaster.LAYOUT && ShipRaster.LAYOUT[hullKey]) || { world: 0.78 };
    var v = view();
    var bob = Math.round(Math.sin(D.t * 1.7) * 2);
    var sc = v * (lay.world || 0.78) * 1.45;
    var sx = Math.round(W / 2 + (mx - D.cx) * v + Math.sin(D.t * 0.9) * 1);
    var sy = Math.round(H / 2 + (my + 20 - D.cy) * v) + bob;
    return { isl: isl, mx: mx, my: my, v: v, spec: spec, hullKey: hullKey, sc: sc, sx: sx, sy: sy, flip: false };
  }
  function drawMooredShip(ctx) {
    if (!window.ShipRaster) return;
    var p = mooredPlacement(); if (!p) return;
    /* cull off-screen: the moored ship clips with the island, it never floats over the screen */
    if (p.sx < -150 || p.sx > W + 150 || p.sy < -130 || p.sy > H + 130) return;
    ShipRaster.water(ctx, p.spec, p.sx, p.sy, p.sc, { flip: p.flip, wake: 0, hull: p.hullKey });
    ShipRaster.draw(ctx, p.spec, p.sx, p.sy, p.sc, {
      mode: 'moored', flip: p.flip, time: D.t,
      crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal() : null
    });
  }

  function draw(ctx) {
    fitBuffer();
    ctx.save();
    ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    var p = VPM(), mobile = !!(p && p.mobile);
    /* full-screen minigame owns the whole buffer */
    if (D.challenge && D.challenge.mg && window.Minigame && Minigame.active()) {
      showScenic(false);
      ctx.clearRect(0, 0, p ? p.w : W, p ? p.h : H);
      Minigame.draw(ctx);
      ctx.restore();
      return [];
    }
    var f = FRAME();
    if (mobile) {
      /* full-bleed stage: no cabinet, scanline bands or letterbox clip; overlays stay in the HUD frame */
      ctx.clearRect(0, 0, p.w, p.h);
      ctx.save();
      ctx.translate(f.x, f.y);
    } else {
      ctx.clearRect(0, 0, W, H);
    }
    if (!D.data || !D.rec || D.rec.state !== 'ready' || !D.rec.img) {
      showScenic(false);
      sea(ctx);
      if (D.intro) drawChartWait(ctx);
      else drawChartMissing(ctx);
      if (mobile) ctx.restore();
      ctx.restore();
      return [];
    }
    if (paintScenic()) {
      /* the buffer goes clear so the high-resolution chart shows through */
      ctx.clearRect(0, 0, W, H);
      showScenic(true);
    } else {
      showScenic(false);
      sea(ctx);
    }
    ambience(ctx);
    if (D.intro) { drawIntro(ctx); if (mobile) ctx.restore(); ctx.restore(); return []; }
    drawSecrets(ctx);
    drawIslandKeg(ctx);
    drawMooredShip(ctx);
    drawPins(ctx);
    hud(ctx);
    if (D.challenge) drawChallenge(ctx);
    else if (D.dlg) drawDialogue(ctx);
    else if (D.book) drawBook(ctx);
    else if (D.modal) drawModal(ctx);
    else if (D.sel) drawSheet(ctx);
    if (mobile) ctx.restore();
    ctx.restore();
    return [];
  }

  function init() {
    canvas = document.getElementById('screen');
    if (!canvas) return;
    window.addEventListener('resize', function () { if (D.active) fitBuffer(); });
    canvas.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    canvas.addEventListener('wheel', onWheel, { passive: false, capture: true });
  }

  /* test + debug hooks */
  function focusHotspot(id) {
    if (!D.data) return false;
    var h = allPins().filter(function (x) { return x.id === id; })[0];
    if (!h) return false;
    D.cx = h.x; D.cy = h.y; D.zoom = Math.min(maxZoom(), 3.2); D.focus = null; clampCam(); sheet(h);
    return true;
  }
  function revealSecret(id) {
    if (!D.data) return false;
    var s = D.data.secrets.filter(function (x) { return x.id === id; })[0];
    if (!s) return false;
    D.cx = s.x; D.cy = s.y; D.zoom = Math.min(maxZoom(), 3.4); D.focus = null; clampCam(); triggerSecret(s);
    return true;
  }

  window.IslandDiorama = {
    releaseInput: releaseInput, init: init, enter: enter, enterForIsland: enterForIsland, leave: leave,
    hunt: hunt, forIsland: forIsland, has: has, draw: draw, update: update, tap: tap,
    pressA: pressA, pressB: pressB, focusHotspot: focusHotspot, revealSecret: revealSecret, kegSpot: kegSpot,
    beginIntro: beginIntro, skipIntro: introSkip, finishIntro: finishIntro, introState: function () { return D.intro; },
    introPoints: function () {
      if (!D.intro || !D.data) return null;
      var b = introPoint(D.intro.bottle), l = introPoint(D.intro.larinna), wk = introPoint(D.intro.walkPos || INTRO_WALK_PATH[0]);
      return { bottle: { x: Math.round(b.x), y: Math.round(b.y - 2) }, larinna: { x: Math.round(l.x), y: Math.round(l.y - 10) }, walk: { x: Math.round(wk.x), y: Math.round(wk.y) }, buttons: D.buttons.map(function (q) { return { x: q.x, y: q.y, w: q.w, h: q.h }; }) };
    },
    active: function () { return D.active; },
    slug: function () { return D.slug; },
    islandId: function () { return D.islandId; },
    registerPins: function (fn) { if (typeof fn === 'function') EXTRA_PINS.push(fn); },
    extraPins: extraPins,
    pins: function () { return allPins().map(function (h) { return { id: h.id, name: h.name, kind: h.run ? 'extra' : 'base', x: h.x, y: h.y, primary: h.primary || null }; }); },
    state: function () { return D; },
    moorInfo: function () {
      var p = mooredPlacement(); if (!p) return null;
      return { mx: Math.round(p.mx), my: Math.round(p.my), sx: p.sx, sy: p.sy, scale: +p.sc.toFixed(3), flip: p.flip, slug: D.slug, kind: p.isl.kind, cx: D.cx, cy: D.cy, zoom: D.zoom, view: p.v, hull: p.hullKey, buf: [W, H] };
    },
    chrome: syncChrome,
    cacheInfo: function () {
      var islands = {};
      Object.keys(cache).forEach(function (k) {
        var r = cache[k];
        islands[k] = { state: r.state, hasImg: !!r.img, mips: r.mips ? r.mips.length : 0 };
      });
      return { count: Object.keys(cache).length, order: cacheOrder.slice(), released: releasedCount, islands: islands };
    },
    bookCount: foundCount
  };

  /* Dungeon Expedition pins: the three pilot isles get an active quest pin that launches js/dungeon.js.
     The pin sits as far as possible from existing hotspots and secrets, near the island middle. */
  function expeditionPins(ctx) {
    if (!ctx || !ctx.islandId || !window.Dungeon || !Dungeon.configFor) return [];
    if (Dungeon.pilots && Dungeon.pilots().indexOf(ctx.islandId) < 0) return [];
    var cfg = null; try { cfg = Dungeon.configFor(ctx.islandId); } catch (e) { cfg = null; }
    if (!cfg) return [];
    var data = ctx.data || {}, spots = (data.hotspots || []).concat(data.secrets || []);
    var w = data.w || 480, h = data.h || 360, best = { x: Math.round(w / 2), y: Math.round(h / 2) }, bestD = -1e9;
    for (var gy = 0; gy < 6; gy++) for (var gx = 0; gx < 8; gx++) {
      var x = Math.round(w * (0.16 + 0.68 * gx / 7)), y = Math.round(h * (0.18 + 0.64 * gy / 5)), md = 1e9;
      for (var i = 0; i < spots.length; i++) { var d = Math.hypot(spots[i].x - x, spots[i].y - y); if (d < md) md = d; }
      var score = md - Math.hypot(x - w / 2, y - h / 2) * 0.05;
      if (score > bestD) { bestD = score; best = { x: x, y: y }; }
    }
    return [{
      id: 'dungeon-expedition', icon: 'quest', x: best.x, y: best.y, name: 'DUNGEON EXPEDITION', sub: cfg.questName + ' - ' + cfg.sub,
      blurb: cfg.blurb, primary: 'ENTER EXPEDITION', action: 'talk', run: launchExpedition
    }];
  }
  if (window.IslandDiorama && IslandDiorama.registerPins) IslandDiorama.registerPins(expeditionPins);
})();
