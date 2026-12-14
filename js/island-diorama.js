/* Keg Lords — Scenic Island Dioramas
 * Every island is a non-traversable painting. The captain does not walk here:
 * the painting fills the 480x320 GBA buffer, 16x16 pins open shops and dialogue,
 * and tiny diegetic cues hide Field Journal secrets. The Golden Sands opening
 * runs on this same camera: wake, bottle note, pan to Larinna, buy the sloop,
 * then cast off to K-11. No walkable polygons are read.
 */
(function () {
  'use strict';

  var W = 480, H = 320, KEY = 'keg_lords.diorama.v1';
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
    intro: null, proc: false
  };
  var cache = {}, cacheOrder = [], releasedCount = 0;
  var canvas = null, S = loadBook();

  /* One GBA buffer for the whole game. The CSS integer scale and the
   * image-rendering:pixelated rule keep the 480x320 art crisp on every screen. */
  function fitBuffer() {
    var cv = canvas || document.getElementById('screen');
    if (!cv) return 1;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var g = cv.getContext('2d');
    if (g) { g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); }
    cv.style.imageRendering = 'pixelated';
    D.k = 1;
    return 1;
  }
  function resetBuffer() {
    var cv = canvas; if (!cv) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var g = cv.getContext('2d');
    if (g) { g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); }
    D.k = 1;
  }

  function G() { return window.Game && Game.g ? Game.g : null; }
  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function text(ctx, s, x, y, o) { if (window.Art) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art) Art.panel(ctx, x, y, w, h, k || 'dark'); }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function RC(ctx, c, x, y, w, h) { R(ctx, x, y, w, h, c); }
  function dith(ctx, c, x, y, w, h, ph) {
    ctx.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (((i + j + (ph || 0)) & 1) === 0) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
    }
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b, c, d) { return Math.hypot(a - c, b - d); }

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
    rec.mips = null; rec.edge = null; rec.bbox = null; rec.data = null; rec.state = 'evicted';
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

  function forIsland(id) { return SLUGS[id] || null; }
  function has(slug) { return Object.keys(SLUGS).some(function (k) { return SLUGS[k] === slug; }); }

  function enter(slug, islandId, opts) {
    if (!slug) return false;
    var g = G(); if (!g) return false;
    var intro = (opts && opts.intro) || null;
    D.active = true; D.slug = slug; D.islandId = islandId || null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.secretFx = null;
    D.loading = true; D.t = 0; D.msg = null; D.zoom = 1; D.focus = null;
    D.intro = intro; D.proc = false;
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
  function enterFallback(isle) {
    var g = G(); if (!g || !isle) return false;
    var AW = 960, AH = 640, cx = AW / 2, cy = AH / 2;
    var art = document.createElement('canvas');
    art.width = AW; art.height = AH;
    var c = art.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, AW, AH);
    var region = isle.region || 'shore';
    var SAND = region === 'roar' ? '#5a3a2a' : region === 'frost' ? '#e8f4f8' : region === 'wilds' ? '#c8a86a' : region === 'ancient' ? '#c8b890' : '#d9b878';
    var GRASS = region === 'roar' ? '#6a2a24' : region === 'frost' ? '#a8d8e8' : region === 'wilds' ? '#3c6a34' : region === 'ancient' ? '#6a7a40' : '#4f8a42';
    var TRUNK = region === 'frost' ? '#4a3a2a' : '#5a3418';
    var LEAF = region === 'roar' ? '#e85d04' : region === 'frost' ? '#2a5a4a' : region === 'wilds' ? '#2f5a28' : '#3e7a34';
    var edge = [];
    function inside(x, y) {
      var nx = (x - cx) / 235, ny = (y - cy) / 150;
      return nx * nx + ny * ny <= 1;
    }
    for (var y = 0; y < AH; y += 4) for (var x = 0; x < AW; x += 4) {
      if (!inside(x + 2, y + 2)) continue;
      var nx = (x + 2 - cx) / 235, ny = (y + 2 - cy) / 150;
      var d = nx * nx + ny * ny;
      c.fillStyle = d < 0.56 ? GRASS : SAND;
      c.fillRect(x, y, 4, 4);
      if (!inside(x - 2, y + 2) || !inside(x + 6, y + 2) || !inside(x + 2, y - 2) || !inside(x + 2, y + 6)) {
        c.fillStyle = '#2a1a0e';
        if (!inside(x - 2, y + 2)) c.fillRect(x, y, 1, 4);
        if (!inside(x + 6, y + 2)) c.fillRect(x + 3, y, 1, 4);
        if (!inside(x + 2, y - 2)) c.fillRect(x, y, 4, 1);
        if (!inside(x + 2, y + 6)) c.fillRect(x, y + 3, 4, 1);
        var ex = x + 2, ey = y + 2;
        if (!inside(x - 2, y + 2)) ex -= 4;
        if (!inside(x + 6, y + 2)) ex += 4;
        if (!inside(x + 2, y - 2)) ey -= 4;
        if (!inside(x + 2, y + 6)) ey += 4;
        edge.push({ x: ex, y: ey, nx: 0, ny: 0 });
      }
    }
    /* a sand path, a T-head pier and two huts give the scenic chart a readable outpost */
    c.fillStyle = '#c9a86a'; c.fillRect(cx - 10, cy + 70, 20, 82);
    c.fillStyle = '#2a1a0e'; c.fillRect(cx - 11, cy + 116, 22, 128);
    c.fillStyle = '#8a5a2b'; c.fillRect(cx - 8, cy + 116, 16, 128);
    for (var py = cy + 120; py < cy + 240; py += 8) { c.fillStyle = '#b27a3c'; c.fillRect(cx - 8, py, 16, 2); }
    c.fillStyle = '#2a1a0e'; c.fillRect(cx - 30, cy + 236, 60, 14);
    c.fillStyle = '#8a5a2b'; c.fillRect(cx - 27, cy + 238, 54, 10);
    for (var px = cx - 24; px < cx + 26; px += 10) { c.fillStyle = '#b27a3c'; c.fillRect(px, cy + 238, 6, 2); }
    c.fillStyle = '#2a1a0e'; c.fillRect(cx - 66, cy - 46, 68, 56);
    c.fillStyle = '#b45a3c'; c.fillRect(cx - 70, cy - 56, 76, 16);
    c.fillStyle = '#f0d08a'; c.fillRect(cx - 54, cy - 30, 14, 14);
    c.fillStyle = '#5a3418'; c.fillRect(cx - 36, cy - 12, 12, 22);
    c.fillStyle = '#2a1a0e'; c.fillRect(cx + 72, cy + 8, 52, 44);
    c.fillStyle = '#8a5a2b'; c.fillRect(cx + 75, cy + 11, 46, 38);
    c.fillStyle = '#b45a3c'; c.fillRect(cx + 71, cy - 2, 54, 14);
    c.fillStyle = '#f0d08a'; c.fillRect(cx + 90, cy + 22, 12, 12);
    var palms = [[cx - 150, cy - 20], [cx - 118, cy + 34], [cx + 104, cy - 42], [cx + 148, cy + 22], [cx + 40, cy + 70], [cx - 70, cy + 84], [cx + 182, cy - 8]];
    palms.forEach(function (p) {
      c.fillStyle = TRUNK; c.fillRect(p[0], p[1] - 18, 4, 20);
      c.fillStyle = '#2a1a0e'; c.fillRect(p[0] - 12, p[1] - 24, 28, 4);
      c.fillStyle = LEAF; c.fillRect(p[0] - 16, p[1] - 28, 12, 6); c.fillRect(p[0] + 8, p[1] - 28, 12, 6);
      c.fillStyle = '#7ec850'; c.fillRect(p[0] - 12, p[1] - 26, 8, 4); c.fillRect(p[0] + 8, p[1] - 26, 8, 4);
    });
    for (var r = 0; r < 6; r++) {
      var rx = cx - 180 + r * 62, ry = cy + 100 + (r % 2) * 20;
      c.fillStyle = '#2a1a0e'; c.fillRect(rx, ry, 14, 8);
      c.fillStyle = '#8f8268'; c.fillRect(rx + 2, ry + 1, 10, 6);
    }
    var data = {
      v: 1, slug: 'proc-' + isle.id, grid: isle.label || '',
      name: ((isle.name || 'UNCHARTED ISLE') + ' - SCENIC').toUpperCase(),
      w: AW, h: AH, water: '#123c53', spawn: { x: cx, y: cy },
      hotspots: [], secrets: [], ambience: []
    };
    var rec = { state: 'ready', img: art, data: data, bbox: { x: cx - 250, y: cy - 170, x1: cx + 250, y1: cy + 190 }, edge: edge };
    D.active = true; D.slug = data.slug; D.islandId = isle.id; D.proc = true;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.secretFx = null;
    D.loading = false; D.t = 0; D.msg = null; D.zoom = 1; D.focus = null; D.intro = null;
    D.rec = rec; D.data = data;
    g.mode = 'diorama'; g.state = 'play'; g.dialog = null;
    g.sloop.sail = 0; g.sloop.speed = 0; g.camLock = null; g.camZoomFx = 1;
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = 'none';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = 'none';
    fitBuffer(); startView(rec);
    sfx('anchor');
    toast('SCENIC CHART - DRAG TO LOOK, PINCH TO ZOOM', 'teal');
    if (window.Game && Game.save) Game.save();
    return true;
  }
  function enterForIsland(islandId) {
    var slug = forIsland(islandId);
    if (slug) return enter(slug, islandId);
    var isle = window.World && World.islandById ? World.islandById(islandId) : null;
    if (isle && !isle.decor) return enterFallback(isle);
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
  }

  /* ------------------------------------------------------------ actions */
  function iconFor(h) {
    var allowed = { anchor: 1, tankards: 1, chest: 1, skull: 1, crate: 1, cutlass: 1, banner: 1, quest: 1, key: 1 };
    return allowed[h.icon] ? h.icon : 'quest';
  }
  function sheet(h) { D.sel = h; D.modal = null; D.dlg = null; D.focus = { x: h.x, y: h.y, z: 2.1 }; sfx('ui'); }
  function openBook() { D.book = true; D.modal = null; D.sel = null; sfx('map'); }
  function closeAll() { D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; sfx('ui'); }

  function runAction(h) {
    var g = G(); if (!g) return;
    var a = h.action || 'talk';
    D.sel = null;
    if (a === 'shop') {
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
    D.dlg = { h: h, line: 0, lines: h.lines && h.lines.length ? h.lines : [h.blurb || 'THE ISLES KEEP THEIR SECRETS.', 'COME BACK WHEN THE TIDE TURNS.'] };
    sfx('talk');
  }

  /* a small tactile tap-timing challenge: digging, lockpicking, a duel */
  function startChallenge(h) {
    D.challenge = { h: h, t: 0, marker: 0, dir: 1, phase: 'aim', hit: false, cool: 0, reward: h.reward || 60 };
    D.sel = null; sfx('ui');
  }
  function challengeTap() {
    var c = D.challenge; if (!c) return;
    if (c.phase === 'done') { closeAll(); return; }
    var inZone = c.marker > 0.40 && c.marker < 0.60;
    c.phase = 'done'; c.hit = inZone;
    if (inZone) {
      sfx('chest'); setTimeout(function () { sfx('coin'); }, 140);
      if (window.Crew && Crew.addPersonal) { try { Crew.addPersonal(c.reward); } catch (e) { } }
      else if (window.Game && Game.g) Game.g.gold += c.reward;
      if (window.Extras) { try { Extras.guildXp('merchant', 50); Extras.stat('journal', 1); } catch (e) { } }
      toast('FOUND: +' + c.reward + ' GOLD', 'gold');
    } else { sfx('error'); toast('MISSED. TRY AGAIN.', 'grey'); }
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
    } else {
      sfx('ui');
    }
  }

  /* ------------------------------------------------------------ the opening arc */
  var INTRO_BOTTLE = { x: 2018, y: 1058 };
  var INTRO_CAP = { x: 1886, y: 1132 };
  var INTRO_LAR = { x: 416, y: 1203 };
  var INTRO_CAM = { x: 1930, y: 1136 };
  var INTRO_LAR_CAM = { x: 600, y: 1203 };
  var INTRO_ZOOM = 2.6;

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
    var hw = Math.max(w, 56), hh = Math.max(h, 56);
    D.buttons.push({
      x: clamp(x + (w - hw) / 2, 0, W - hw), y: clamp(y + (h - hh) / 2, 0, H - hh),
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
    panel(ctx, 6, 6, 300, 16, 'dark');
    text(ctx, label, 14, 11, { color: 'gold', shadow: 'dark' });
    introBtn(ctx, 384, 6, 90, 16, 'SKIP >', 'dark', introSkip);
  }
  function introPin(ctx, x, y, t) {
    var pulse = (t * 1.3) % 1;
    for (var i = 0; i < 24; i++) {
      var a = i / 24 * Math.PI * 2, r = 9 + pulse * 12;
      RC(ctx, 'rgba(249,199,79,' + (0.55 * (1 - pulse)).toFixed(2) + ')', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, 1, 1);
    }
    if (window.Pins) Pins.draw(ctx, 'anchor', x - 8, y - 22, t);
    else { RC(ctx, '#10141f', x - 5, y - 18, 10, 10); RC(ctx, '#f9c74f', x - 3, y - 16, 6, 6); }
  }
  function introCaptain(ctx, x, y) {
    var img = window.Art && Art.pirate && Art.pirate.down ? Art.pirate.down[0] : null;
    RC(ctx, 'rgba(10,20,27,.30)', x - 8, y - 1, 17, 3);
    if (img) ctx.drawImage(img, Math.round(x - 16), Math.round(y - 39));
    else {
      RC(ctx, '#141824', x - 8, y - 32, 16, 30);
      RC(ctx, '#a4161a', x - 7, y - 22, 14, 15);
      RC(ctx, '#f1c9a5', x - 5, y - 36, 10, 11);
      RC(ctx, '#1b263b', x - 8, y - 40, 16, 5);
    }
  }
  function introBottleArt(ctx, x, y) {
    RC(ctx, 'rgba(10,20,27,.34)', x - 8, y + 5, 18, 3);
    RC(ctx, '#14100c', x - 2, y - 5, 15, 10);
    RC(ctx, '#2f6a4a', x - 1, y - 4, 13, 8);
    RC(ctx, '#4f9a6a', x, y - 4, 10, 2);
    RC(ctx, '#8a5a30', x + 12, y - 3, 4, 4);
    RC(ctx, '#e8f4d8', x + 2, y - 1, 1, 2);
    RC(ctx, '#fffbe0', x + 9, y - 3, 1, 1);
    RC(ctx, '#1e5a3a', x + 1, y + 2, 9, 2);
  }
  function introGlint(ctx, x, y, t) {
    var f = Math.floor(t * 12) % 2;
    R(ctx, f ? '#ffffff' : '#ffe08a', x - 1, y - 8, 2, 5);
    R(ctx, f ? '#ffe08a' : '#ffffff', x - 5, y - 5, 9, 2);
    RC(ctx, '#fffbe0', x + 6, y - 2, 1, 1);
    RC(ctx, '#fffbe0', x - 7, y - 2, 1, 1);
  }
  function drawIntroNote(ctx) {
    dith(ctx, 'rgba(3,7,10,.55)', 0, 0, W, H, 0);
    panel(ctx, 52, 54, 376, 212, 'parch');
    text(ctx, 'A MESSAGE IN A BOTTLE', 240, 68, { color: 'ink', align: 'center', shadow: null });
    RC(ctx, '#8a7448', 150, 82, 180, 1);
    var note = D.intro.note || introNote(), y = 100;
    note.forEach(function (l) {
      if (!l) { y += 6; return; }
      var lines = window.Art && Art.wrap ? Art.wrap(l, 56) : [l];
      lines.slice(0, 3).forEach(function (q) {
        text(ctx, q, 240, y, { color: q === note[note.length - 1] ? 'brown' : 'ink', align: 'center', shadow: null });
        y += 11;
      });
      y += 3;
    });
    text(ctx, 'TAP TO ROLL IT UP', 240, 246, { color: 'brown', align: 'center', shadow: null });
  }
  function drawIntroOffer(ctx) {
    dith(ctx, 'rgba(3,7,10,.55)', 0, 0, W, H, 0);
    panel(ctx, 34, 34, 412, 244, 'parch');
    if (window.Portraits && Portraits.BUST && Portraits.BUST.larinna) {
      RC(ctx, '#10141f', 50, 50, 36, 36);
      ctx.drawImage(Portraits.BUST.larinna, 52, 52);
    }
    text(ctx, 'LARINNA', 96, 52, { color: 'ink', shadow: null });
    text(ctx, 'SHIPWRIGHT - SW HARBOR PIER', 96, 64, { color: 'brown', shadow: null });
    text(ctx, 'STARTER SLOOP', 240, 92, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, '2,000 G', 240, 116, { color: 'brown', align: 'center', scale: 2, shadow: null });
    var blurb = 'SHE FLOATS. SHE ANSWERS THE TILLER. SHE WILL CARRY YOU TO K-11.';
    (window.Art && Art.wrap ? Art.wrap(blurb, 50) : [blurb]).slice(0, 3).forEach(function (l, i) {
      text(ctx, l, 240, 140 + i * 11, { color: 'ink', align: 'center', shadow: null });
    });
    var gold = introGold();
    text(ctx, 'POUCH: ' + gold + ' G', 240, 182, { color: gold >= 2000 ? 'brown' : 'red', align: 'center', shadow: null });
    if (D.intro.msg) text(ctx, D.intro.msg, 240, 198, { color: 'red', align: 'center', shadow: null });
    introBtn(ctx, 54, 222, 236, 26, gold >= 2000 ? 'BUY SLOOP - 2,000 G' : 'NEED 2,000 G', gold >= 2000 ? 'parch' : 'wood', gold >= 2000 ? introBuy : function () { sfx('error'); D.intro.msg = 'THE POUCH IS SHORT: 2,000 G'; });
    introBtn(ctx, 298, 222, 130, 26, 'NOT YET', 'dark', function () { D.intro.act = 'larinna'; D.intro.msg = null; D.intro.t = 0; sfx('ui'); });
    text(ctx, 'TAP A BUTTON', 240, 266, { color: 'brown', align: 'center', shadow: null });
  }
  function drawIntroCastoff(ctx) {
    var I = D.intro, t = clamp(I.t / 3.2, 0, 1);
    sea(ctx);
    RC(ctx, 'rgba(249,199,79,.06)', 0, 0, W, 80);
    /* Golden Sands falls astern while the bought sloop heads for K-11 */
    if (D.rec && D.rec.img) {
      var img = D.rec.img, s = 0.18;
      ctx.globalAlpha = 0.82 - t * 0.22;
      ctx.drawImage(img, Math.round(-160 - t * 90), Math.round(-90 + t * 10), Math.round(img.width * s), Math.round(img.height * s));
      ctx.globalAlpha = 1;
      RC(ctx, 'rgba(9,48,68,.18)', 0, 0, W, H);
    }
    var sx = 104 + t * 300, sy = 224 - t * 50;
    var set = window.Art && Art.sloop && Art.sloop.sets && Art.sloop.sets[0];
    if (set) ctx.drawImage(set[2] || set[0], Math.round(sx - 74), Math.round(sy - 74));
    else {
      RC(ctx, '#14100c', sx - 26, sy - 7, 52, 14);
      RC(ctx, '#5a3418', sx - 23, sy - 5, 46, 10);
      RC(ctx, '#c8935a', sx - 20, sy - 3, 40, 6);
      RC(ctx, '#e8e0cc', sx - 2, sy - 34, 2, 28);
      RC(ctx, '#f4ecd8', sx + 1, sy - 32, 17, 19);
    }
    var cap = window.Art && Art.pirate && Art.pirate.right && Art.pirate.right[0];
    if (cap) ctx.drawImage(cap, Math.round(sx - 35), Math.round(sy - 25), 16, 20);
    for (var f = 0; f < 14; f++) {
      var wx = sx - 78 - f * 7, wy = sy + 6 + (f % 2) * 3;
      RC(ctx, f % 2 ? '#9fe8f2' : '#d8fbff', wx, wy, 5, 1);
      RC(ctx, 'rgba(216,251,255,.55)', wx + 2, wy + 3, 3, 1);
    }
    RC(ctx, '#d8fbff', sx + 68, sy + 2, 7, 2);
    panel(ctx, 98, 22, 284, 34, 'dark');
    text(ctx, 'CAST OFF FOR K-11', 240, 30, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    text(ctx, 'GOLDEN SANDS ASTERN', 240, 46, { color: 'teal', align: 'center', shadow: 'dark' });
    panel(ctx, 150, 286, 180, 20, 'dark');
    text(ctx, 'FULL SAIL TO SEA DOGS', 240, 293, { color: 'teal', align: 'center', shadow: 'dark' });
  }
  function drawIntro(ctx) {
    var I = D.intro; if (!I) return;
    D.buttons = [];
    if (I.act === 'note') { drawIntroNote(ctx); return; }
    if (I.act === 'offer') { drawIntroOffer(ctx); return; }
    if (I.act === 'castoff') { drawIntroCastoff(ctx); return; }
    if (I.act === 'larinna') {
      introTop(ctx, 'LARINNA - SW HARBOR PIER');
      var l = introPoint(I.larinna);
      if (window.Portraits && Portraits.figure) Portraits.figure(ctx, Math.round(l.x), Math.round(l.y), D.t, Portraits.SP.larinna);
      else introCaptain(ctx, l.x, l.y);
      introPin(ctx, l.x, l.y - 2, D.t);
      panel(ctx, 112, 286, 256, 22, 'dark');
      text(ctx, 'TAP LARINNA TO BUY A SLOOP', 240, 293, { color: 'gold', align: 'center', shadow: 'dark' });
      return;
    }
    if (I.act === 'pan') {
      introTop(ctx, 'ACROSS THE FOOTBRIDGES TO LARINNA');
      panel(ctx, 150, 286, 180, 20, 'dark');
      text(ctx, 'TO THE SHIPWRIGHT...', 240, 293, { color: 'teal', align: 'center', shadow: 'dark' });
      return;
    }
    if (I.act === 'bought') {
      introTop(ctx, 'GOLDEN SANDS - DAWN');
      panel(ctx, 128, 132, 224, 38, 'parch');
      text(ctx, 'SLOOP BOUGHT!', 240, 142, { color: 'ink', align: 'center', scale: 2, shadow: null });
      return;
    }
    introTop(ctx, 'GOLDEN SANDS - DAWN');
    var c = introPoint(I.captain), b = introPoint(I.bottle);
    var rise = I.act === 'wake' ? clamp(1 - I.t / 1.2, 0, 1) : 0;
    ctx.globalAlpha = 1 - rise * 0.45;
    introCaptain(ctx, c.x, c.y + rise * 8);
    ctx.globalAlpha = 1;
    introBottleArt(ctx, b.x, b.y);
    if (I.act === 'glint') introGlint(ctx, b.x, b.y, I.t);
    else if (I.act === 'wake') {
      var pulse = (I.t * 1.4) % 1;
      for (var i = 0; i < 18; i++) {
        var a = i / 18 * Math.PI * 2, r = 8 + pulse * 10;
        RC(ctx, 'rgba(249,199,79,' + (0.5 * (1 - pulse)).toFixed(2) + ')', b.x + Math.cos(a) * r, b.y + Math.sin(a) * r * 0.55, 1, 1);
      }
      if (Math.floor(I.t * 3) % 2) introGlint(ctx, b.x, b.y, I.t);
      /* a diegetic amber tap pin over the bottle, never invisible */
      var bob = Math.round(Math.sin(I.t * 4) * 2);
      RC(ctx, '#10141f', b.x - 5, b.y - 27 + bob, 11, 3);
      RC(ctx, '#7a5a1e', b.x - 4, b.y - 24 + bob, 9, 7);
      RC(ctx, '#f9c74f', b.x - 3, b.y - 23 + bob, 7, 5);
      RC(ctx, '#ffe08a', b.x - 2, b.y - 22 + bob, 3, 2);
      RC(ctx, '#7a5a1e', b.x - 1, b.y - 17 + bob, 3, 3);
      RC(ctx, '#10141f', b.x - 1, b.y - 14 + bob, 3, 1);
      panel(ctx, 150, 286, 180, 20, 'dark');
      text(ctx, 'TAP THE BOTTLE', 240, 293, { color: 'gold', align: 'center', shadow: 'dark' });
    } else if (I.act === 'glint') {
      panel(ctx, 164, 286, 152, 20, 'dark');
      text(ctx, 'THE NOTE...', 240, 293, { color: 'teal', align: 'center', shadow: 'dark' });
    }
  }

  function introBuy() {
    var I = D.intro; if (!I) return;
    var bought = false;
    if (window.Arc && Arc.buySloop) bought = Arc.buySloop();
    else if (window.Crew && Crew.spendPersonal && Crew.spendPersonal(2000)) bought = true;
    if (!bought && !(window.Arc && Arc.sloopBought && Arc.sloopBought())) {
      sfx('error'); I.msg = 'THE POUCH IS SHORT: 2,000 G'; return;
    }
    I.act = 'bought'; I.t = 0; I.msg = null; sfx('chest');
  }
  function introSkip() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake' || I.act === 'glint' || I.act === 'note') { I.act = 'pan'; I.t = 0; D.buttons = []; sfx('ui'); }
    else if (I.act === 'pan') { I.act = 'larinna'; I.t = 0; D.cx = INTRO_LAR_CAM.x; D.cy = INTRO_LAR_CAM.y; D.zoom = INTRO_ZOOM; clampCam(); sfx('ui'); }
    else if (I.act === 'larinna') { I.act = 'offer'; I.t = 0; sfx('ui'); }
    else if (I.act === 'castoff') finishIntro();
  }
  function introTap(x, y) {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake') {
      var b = introPoint(I.bottle);
      if (dist(x, y, b.x, b.y - 2) < 30) { I.act = 'glint'; I.t = 0; sfx('map'); }
    } else if (I.act === 'note') { I.act = 'pan'; I.t = 0; sfx('ui'); }
    else if (I.act === 'pan') introSkip();
    else if (I.act === 'larinna') {
      var l = introPoint(I.larinna);
      if (dist(x, y, l.x, l.y - 10) < 30) { I.act = 'offer'; I.t = 0; sfx('talk'); }
    } else if (I.act === 'castoff') finishIntro();
  }
  function introAction() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake') { I.act = 'glint'; I.t = 0; sfx('map'); }
    else if (I.act === 'note') { I.act = 'pan'; I.t = 0; sfx('ui'); }
    else if (I.act === 'pan') introSkip();
    else if (I.act === 'larinna') { I.act = 'offer'; I.t = 0; sfx('talk'); }
    else if (I.act === 'offer') introBuy();
    else if (I.act === 'bought') { I.act = 'castoff'; I.t = 0; }
    else if (I.act === 'castoff') finishIntro();
  }
  function introBack() {
    var I = D.intro; if (!I) return;
    if (I.act === 'wake') { exitIntroToSea(); return; }
    if (I.act === 'note') { I.act = 'pan'; I.t = 0; }
    else if (I.act === 'offer') { I.act = 'larinna'; I.t = 0; I.msg = null; }
    else if (I.act === 'pan') introSkip();
    else if (I.act === 'castoff') finishIntro();
  }
  function introUpdate(dt) {
    var I = D.intro; if (!I) return;
    I.t += dt;
    if (I.act === 'glint') {
      if (I.t > 0.6) { I.act = 'note'; I.t = 0; sfx('map'); }
    } else if (I.act === 'pan') {
      var k = Math.min(1, dt * 2.6);
      D.cx += (INTRO_LAR_CAM.x - D.cx) * k;
      D.cy += (INTRO_LAR_CAM.y - D.cy) * k;
      D.zoom += (INTRO_ZOOM - D.zoom) * k;
      clampCam();
      if (Math.abs(D.cx - INTRO_LAR_CAM.x) < 2 && Math.abs(D.cy - INTRO_LAR_CAM.y) < 2 && Math.abs(D.zoom - INTRO_ZOOM) < 0.03) {
        D.cx = INTRO_LAR_CAM.x; D.cy = INTRO_LAR_CAM.y; D.zoom = INTRO_ZOOM;
        I.act = 'larinna'; I.t = 0; clampCam(); sfx('ui');
      }
    } else if (I.act === 'bought') {
      if (I.t > 1.1) { I.act = 'castoff'; I.t = 0; sfx('sail'); }
    } else if (I.act === 'castoff') {
      if (I.t > 3.4) finishIntro();
    }
  }
  function beginIntro() {
    var g = G(); if (!g) return false;
    D.intro = {
      act: 'wake', t: 0, placed: false, cam: { x: INTRO_CAM.x, y: INTRO_CAM.y }, zoom: INTRO_ZOOM,
      bottle: { x: INTRO_BOTTLE.x, y: INTRO_BOTTLE.y }, captain: { x: INTRO_CAP.x, y: INTRO_CAP.y },
      larinna: { x: INTRO_LAR.x, y: INTRO_LAR.y }, note: introNote(), msg: null
    };
    if (!enter('d10-golden-sands-outpost', 'merrick', { intro: D.intro })) { D.intro = null; return false; }
    return true;
  }
  function finishIntro() {
    var g = G(); if (!g || !D.intro) return;
    D.intro = null; D.active = false; D.slug = null; D.data = null; D.rec = null; D.proc = false;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.focus = null; D.secretFx = null;
    g.mode = 'sail'; g.state = 'play'; g.dialog = null; g.camLock = null; g.camZoomFx = null;
    g.sloop.sail = 1; g.sloop.speed = 0;
    if (window.World) {
      var k11 = World.islandById ? World.islandById('seadog') : null;
      if (k11 && k11.parts && k11.parts[0]) g.sloop.angle = Math.atan2(k11.parts[0].y - g.sloop.y, k11.parts[0].x - g.sloop.x);
    }
    g.player.x = g.sloop.x; g.player.y = g.sloop.y;
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = '';
    resetBuffer();
    sfx('sail');
    toast('CAST OFF! SET SAIL FOR K-11', 'gold');
    if (window.Game && Game.save) Game.save();
  }

  /* ------------------------------------------------------------ input */
  function toCanvas(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function activePlay() { var g = G(); return D.active && g && g.mode === 'diorama' && g.state === 'play'; }

  function onDown(e) {
    if (!activePlay()) return;
    e.preventDefault(); e.stopPropagation();
    try { Chiptune.unlock(); } catch (er) { }
    var p = toCanvas(e);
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
    if (!activePlay() || !D.pointers[e.pointerId]) return;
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

  function tap(x, y) {
    if (!activePlay()) return;
    if (D.intro) {
      for (var ib = 0; ib < D.buttons.length; ib++) {
        var b = D.buttons[ib];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; }
      }
      introTap(x, y); return;
    }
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
    if (D.challenge) { challengeTap(); return; }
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
    /* Pins keep their crisp 16x16 art, but the tap target is 56 canvas px
       (44 CSS px at the 390 px phone viewport). Choose the nearest pin when
       large hit boxes touch, so a cluster never steals the lower pin. */
    var v = view(), HIT = 56, best = null, bestD = 1e9;
    for (var p = 0; p < (D.data ? D.data.hotspots.length : 0); p++) {
      var h = D.data.hotspots[p];
      var sx = (h.x - D.cx) * v + W / 2, sy = (h.y - D.cy) * v + H / 2;
      var hy = sy - 14;
      if (Math.abs(x - sx) <= HIT / 2 && Math.abs(y - hy) <= HIT / 2) {
        var d = dist(x, y, sx, hy);
        if (d < bestD) { bestD = d; best = h; }
      }
    }
    /* Choose the closest target across pins and secrets. A large pin hit box
       must not steal a crab that sits beside a doorway at overview zoom. */
    var nearSecret = null, nearSecretD = 1e9;
    for (var s = 0; s < (D.data ? D.data.secrets.length : 0); s++) {
      var sec = D.data.secrets[s];
      var ex = (sec.x - D.cx) * v + W / 2, ey = (sec.y - D.cy) * v + H / 2;
      var sd = dist(x, y, ex, ey);
      if (sd <= 28 && sd < nearSecretD) { nearSecretD = sd; nearSecret = sec; }
    }
    if (best && (!nearSecret || bestD <= nearSecretD)) { sheet(best); return; }
    if (nearSecret) { triggerSecret(nearSecret); return; }
    if (D.sel) { D.sel = null; D.focus = null; }
  }

  function pressA() {
    if (!D.data) return;
    if (D.intro) { introAction(); return; }
    if (D.modal) { D.modal = null; return; }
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
    D.data.hotspots.forEach(function (h) {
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
    D.active = false; D.slug = null; D.data = null; D.rec = null; D.proc = false;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.focus = null;
    g.mode = 'sail'; g.state = 'play';
    g.camLock = null; g.camZoomFx = 1;
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    resetBuffer();
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = '';
    var ab = document.getElementById('abtns'); if (ab) ab.style.display = '';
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
  function maxZoom() { return Math.max(1, 1 / fitZoom()); }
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
    var g = G(); if (!g || !D.active) return;
    var ab = document.getElementById('abtns');
    if (ab) {
      var want = g.state === 'play' ? 'none' : '';
      if (ab.style.display !== want) ab.style.display = want;
    }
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
    if (D.challenge) {
      var c = D.challenge;
      if (c.phase === 'aim') {
        c.marker += dt * 0.75 * c.dir;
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
  function sea(ctx) {
    var cols = (D.data && D.data.sea) || ['#071c2b', '#0a2537', '#0d2e43', '#10374f'];
    var bh = 80;
    for (var i = 0; i < 4; i++) {
      R(ctx, 0, i * bh, W, bh, cols[i]);
      if (i) for (var x = 0; x < W; x += 2) R(ctx, x + (i & 1), i * bh, 1, 1, cols[i - 1]);
    }
    for (var w = 0; w < 26; w++) {
      var wx = ((w * 73 + D.t * (6 + (w % 5) * 2)) % (W + 40)) - 20;
      var wy = 26 + (w * 37) % 270;
      R(ctx, wx, wy, 5 + (w % 4) * 3, 1, w % 3 ? '#1b526a' : '#2a7089');
    }
  }

  function drawArt(ctx) {
    if (!D.data) return;
    var v = view(), w = D.data.w, h = D.data.h;
    var dev = v;
    var dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    /* 3-frame shoreline surf on the keyed coast */
    var rec = D.rec, phase = Math.floor(D.t * 4) % 3;
    var dot = clamp(Math.round(v * 2.2), 1, 3);
    if (rec && rec.edge) {
      for (var i = 0; i < rec.edge.length; i++) {
        if ((i + phase) % 3) continue;
        var e = rec.edge[i];
        var sx = Math.round(dx + e.x * v) + e.nx, sy = Math.round(dy + e.y * v) + e.ny;
        if (sx < -4 || sy < -4 || sx > W + 4 || sy > H + 4) continue;
        R(ctx, sx, sy, dot + 1, dot, i % 5 ? '#bfeef4' : '#e8fbff');
      }
    }
    /* draw from the smallest mip that still covers the screen resolution: a
     * clean high-quality downscale for the overview, exact texels at 1:1, and
     * nearest only when the captain zooms past native for pixel-art detail */
    var mip = pickMip(rec, dev);
    var img = mip ? mip.img : rec.img;
    var s = mip ? mip.s : 1;
    /* blit only the visible slice: at 1:1 the GPU touches 480x320 logical px,
     * not the whole 2496x1664 painting */
    var x0 = Math.max(0, Math.floor(-dx / v)), y0 = Math.max(0, Math.floor(-dy / v));
    var x1 = Math.min(w, Math.ceil((W - dx) / v)), y1 = Math.min(h, Math.ceil((H - dy) / v));
    if (x1 <= x0 || y1 <= y0) return;
    ctx.imageSmoothingEnabled = D.proc ? false : dev < s * 0.98;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img,
      x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s,
      Math.round(dx + x0 * v), Math.round(dy + y0 * v),
      Math.round((x1 - x0) * v), Math.round((y1 - y0) * v));
    ctx.imageSmoothingEnabled = false;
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
      { x: b.x + bw * 0.72, y: b.y + bh * 0.28, r: bw * 0.042, p: 2.10, s: -0.40 }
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
    drawWildlife(ctx, v, dx, dy);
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

  /* one 18x18 sprite per icon and bob frame, so a scaled pin stays hard-edged */
  var pinCache = {};
  function pinSprite(icon, phase) {
    var k = icon + phase;
    if (pinCache[k]) return pinCache[k];
    var c = document.createElement('canvas'); c.width = 18; c.height = 18;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(1, 0);
    Pins.draw(g, icon, 0, 0, phase * 0.5);
    pinCache[k] = c;
    return c;
  }

  function drawPins(ctx) {
    if (!D.data) return;
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    var sc = pinScale(), size = Math.round(18 * sc);
    var phase = Math.floor(D.t * 2) % 2;
    D.data.hotspots.forEach(function (h) {
      var sx = dx + h.x * v, sy = dy + h.y * v;
      if (sx < -20 || sx > W + 20 || sy - size > H + 10 || sy < -20) return;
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
    function btn(x, y, w, h, label, col, fn) {
      panel(ctx, x, y, w, h, 'dark');
      text(ctx, label, x + w / 2, y + Math.floor((h - 7) / 2), { color: col || 'gold', align: 'center', shadow: 'dark' });
      D.buttons.push({ x: x, y: 0, w: w, h: Math.max(h, 56), fn: fn });
    }
    btn(6, 6, 58, 15, '< SHIP', 'teal', leave);
    var nm = D.data ? D.data.name : 'CHARTING...';
    panel(ctx, 70, 6, 292, 15, 'dark');
    text(ctx, nm, 216, 10, { color: 'white', align: 'center', shadow: 'dark' });
    var n = foundCount(D.slug), total = D.data ? D.data.secrets.length : 4;
    btn(368, 6, 106, 15, 'JOURNAL ' + n + '/' + total, n >= total ? 'gold' : 'teal', openBook);
    if (!D.sel && !D.modal && !D.book && !D.dlg && !D.challenge) {
      panel(ctx, 128, 298, 224, 16, 'dark');
      text(ctx, 'DRAG TO PAN  OR  PINCH TO ZOOM', 240, 303, { color: 'teal', align: 'center', shadow: 'dark' });
    }
  }

  function buttons(ctx, list) {
    var x = 16;
    list.forEach(function (b) {
      var w = b.w || 120;
      panel(ctx, x, 268, w, 24, b.on ? 'parch' : 'wood');
      text(ctx, b.label, x + w / 2, 276, { color: b.on ? 'ink' : 'gold', align: 'center', shadow: b.on ? null : 'dark' });
      D.buttons.push({ x: x, y: 252, w: w, h: 56, fn: b.fn, label: b.label });
      x += w + 8;
    });
  }

  function drawSheet(ctx) {
    var h = D.sel; if (!h) return;
    panel(ctx, 8, 202, 464, 108, 'wood');
    if (window.Pins) Pins.draw(ctx, iconFor(h), 18, 212, D.t);
    text(ctx, h.name, 42, 210, { color: 'gold', shadow: 'dark' });
    text(ctx, h.sub || '', 42, 221, { color: 'teal', shadow: 'dark' });
    var blurb = h.blurb || '';
    if (window.Art && Art.wrap) {
      var lines = Art.wrap(blurb, 58).slice(0, 2);
      lines.forEach(function (l, i) { text(ctx, l, 18, 236 + i * 9, { color: 'white', shadow: 'dark' }); });
    } else text(ctx, blurb.slice(0, 58), 18, 236, { color: 'white', shadow: 'dark' });
    var primary = { shop: 'OPEN SHOP', tavern: 'ENTER TAVERN', guild: 'GUILD LEDGER', emissary: 'EMISSARY', voyage: 'VOYAGE TABLE', journal: 'CREW JOURNAL', dig: 'DIG', duel: 'DUEL', lock: 'PICK LOCK' }[h.action] || 'TALK';
    var list = [{ label: primary, w: 148, on: true, fn: function () { runAction(h); } }];
    if (h.action !== 'talk') list.push({ label: 'TALK', w: 104, fn: function () { talk(h); } });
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
    portrait(ctx, 22, 232, d.h);
    text(ctx, d.h.name, 64, 220, { color: 'gold', shadow: 'dark' });
    var line = d.lines[Math.min(d.line, d.lines.length - 1)] || '';
    if (window.Art && Art.wrap) {
      Art.wrap(line, 46).slice(0, 3).forEach(function (l, i) { text(ctx, l, 64, 238 + i * 11, { color: 'white', shadow: 'dark' }); });
    } else text(ctx, line.slice(0, 46), 64, 238, { color: 'white', shadow: 'dark' });
    text(ctx, 'TAP TO CONTINUE', 458, 292, { color: 'teal', align: 'right', shadow: 'dark' });
  }

  function drawBook(ctx) {
    panel(ctx, 60, 44, 360, 232, 'parch');
    text(ctx, 'FIELD JOURNAL', 240, 54, { color: 'ink', align: 'center', scale: 2, shadow: null });
    text(ctx, D.data ? D.data.name : '', 240, 74, { color: 'brown', align: 'center', shadow: null });
    var y = 92, found = foundFor(D.slug);
    (D.data ? D.data.secrets : []).forEach(function (s, i) {
      var got = !!found[s.id];
      text(ctx, (i + 1) + '. ' + (got ? s.name : 'UNDISCOVERED'), 80, y, { color: got ? 'ink' : 'grey', shadow: null });
      if (got) text(ctx, s.cue ? s.cue.toUpperCase() : '', 396, y, { color: 'brown', align: 'right', shadow: null });
      y += 26;
    });
    text(ctx, 'TAP TO CLOSE', 240, 250, { color: 'brown', align: 'center', shadow: null });
  }

  function drawFound(ctx) {
    var m = D.modal; if (!m || m.type !== 'found') return;
    var s = m.sec;
    panel(ctx, 78, 84, 324, 148, 'parch');
    text(ctx, m.again ? 'ALREADY IN THE JOURNAL' : 'NEW DISCOVERY', 240, 94, { color: 'brown', align: 'center', shadow: null });
    text(ctx, s.name, 240, 110, { color: 'ink', align: 'center', scale: 2, shadow: null });
    if (window.Art && Art.wrap) Art.wrap(s.text || '', 46).slice(0, 3).forEach(function (l, i) { text(ctx, l, 240, 130 + i * 10, { color: 'brown', align: 'center', shadow: null }); });
    else text(ctx, (s.text || '').slice(0, 46), 240, 130, { color: 'brown', align: 'center', shadow: null });
    if (!m.again) text(ctx, '+' + (s.reward || 40) + ' GOLD  -  JOURNAL ' + foundCount(D.slug) + '/' + D.data.secrets.length, 240, 184, { color: 'gold', align: 'center', shadow: null });
    text(ctx, 'TAP TO CLOSE', 240, 212, { color: 'brown', align: 'center', shadow: null });
  }

  function drawChallenge(ctx) {
    var c = D.challenge; if (!c) return;
    panel(ctx, 70, 90, 340, 140, 'wood');
    text(ctx, (c.h.name || 'CHALLENGE'), 240, 100, { color: 'gold', align: 'center', shadow: 'dark' });
    text(ctx, c.phase === 'done' ? (c.hit ? 'GOOD HIT!' : 'MISSED') : 'STOP THE MARKER IN THE GOLD BAND', 240, 116, { color: 'white', align: 'center', shadow: 'dark' });
    R(ctx, 110, 144, 260, 14, '#10141f'); R(ctx, 112, 146, 256, 10, '#2a3540');
    R(ctx, 112 + 256 * 0.40, 146, 256 * 0.20, 10, '#c9a227');
    R(ctx, 112 + 256 * c.marker - 2, 140, 4, 22, '#fff6d8');
    R(ctx, 112 + 256 * c.marker - 1, 142, 2, 18, '#a4161a');
    text(ctx, c.phase === 'done' ? 'TAP TO CLOSE' : 'TAP TO STOP', 240, 176, { color: 'teal', align: 'center', shadow: 'dark' });
    D.buttons.push({ x: 70, y: 90, w: 340, h: 140, fn: challengeTap });
  }

  function draw(ctx) {
    fitBuffer();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    sea(ctx);
    if (!D.data || !D.rec || D.rec.state !== 'ready') {
      if (D.intro) drawChartWait(ctx);
      else drawChartMissing(ctx);
      ctx.restore();
      return [];
    }
    drawArt(ctx);
    ambience(ctx);
    if (D.intro) { drawIntro(ctx); ctx.restore(); return []; }
    drawSecrets(ctx);
    drawPins(ctx);
    hud(ctx);
    if (D.challenge) drawChallenge(ctx);
    else if (D.dlg) drawDialogue(ctx);
    else if (D.book) drawBook(ctx);
    else if (D.modal) drawFound(ctx);
    else if (D.sel) drawSheet(ctx);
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
    var h = D.data.hotspots.filter(function (x) { return x.id === id; })[0];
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
    init: init, enter: enter, enterForIsland: enterForIsland, leave: leave,
    forIsland: forIsland, has: has, draw: draw, update: update, tap: tap,
    pressA: pressA, pressB: pressB, focusHotspot: focusHotspot, revealSecret: revealSecret,
    beginIntro: beginIntro, skipIntro: introSkip, introState: function () { return D.intro; },
    introPoints: function () {
      if (!D.intro || !D.data) return null;
      var b = introPoint(D.intro.bottle), l = introPoint(D.intro.larinna);
      return { bottle: { x: Math.round(b.x), y: Math.round(b.y - 2) }, larinna: { x: Math.round(l.x), y: Math.round(l.y - 10) }, buttons: D.buttons.map(function (q) { return { x: q.x, y: q.y, w: q.w, h: q.h }; }) };
    },
    active: function () { return D.active; },
    slug: function () { return D.slug; },
    state: function () { return D; },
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
})();
