/* Keg Lords — Scenic Island Dioramas
 * A non-traversable painting viewer for the five completed Gemini raster maps.
 * The captain does not walk here: the painting fills the 480x320 GBA buffer,
 * 16x16 hotspots open shops and dialogue, and tiny diegetic cues hide four
 * Field Journal secrets per island. No walkable polygons are read.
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
    secretFx: null, challenge: null, loading: true, msg: null, msgT: 0
  };
  var cache = {};
  var canvas = null, S = loadBook();

  /* The painting must not live in the 480x320 GBA buffer. In diorama mode the
   * canvas backing store grows to the CSS box at device resolution, so the art,
   * pins and HUD are rasterised at the real pixel size of the screen. */
  function fitBuffer() {
    var cv = canvas || document.getElementById('screen');
    if (!cv) return 1;
    var r = cv.getBoundingClientRect();
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var k = Math.max(1, Math.min(6, (r.width * dpr) / W));
    if (!(r.width > 0)) k = 1;
    var bw = Math.round(W * k), bh = Math.round(H * k);
    if (cv.width !== bw || cv.height !== bh) {
      cv.width = bw; cv.height = bh;
      var g = cv.getContext('2d');
      if (g) { g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); }
    }
    D.k = cv.width / W;
    return D.k;
  }
  function resetBuffer() {
    var cv = canvas; if (!cv) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var g = cv.getContext('2d');
    if (g) { g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); }
    cv.style.imageRendering = '';
    D.k = 1;
  }

  function G() { return window.Game && Game.g ? Game.g : null; }
  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function text(ctx, s, x, y, o) { if (window.Art) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art) Art.panel(ctx, x, y, w, h, k || 'dark'); }
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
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
  function fetchData(slug) {
    var rec = cache[slug];
    if (rec && (rec.state === 'ready' || rec.state === 'loading')) return rec;
    rec = cache[slug] = { slug: slug, state: 'loading', data: null, img: null, edge: [], bbox: null };
    fetch('maps/' + slug + '/island.json').then(function (r) {
      if (!r.ok) throw new Error('missing island.json');
      return r.json();
    }).then(function (data) {
      rec.data = data;
      var im = new Image();
      im.onload = function () {
        rec.img = im;
        buildMips(rec);
        buildEdge(rec);
        rec.state = 'ready';
      };
      im.onerror = function () { rec.state = 'error'; };
      im.src = 'maps/' + slug + '/' + (data.art || 'ground.png');
    }).catch(function (e) {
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

  function enter(slug, islandId) {
    if (!slug) return false;
    var g = G(); if (!g) return false;
    D.active = true; D.slug = slug; D.islandId = islandId || null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.secretFx = null;
    D.loading = true; D.t = 0; D.msg = null; D.zoom = 1; D.focus = null;
    g.mode = 'diorama'; g.state = 'play'; g.dialog = null;
    g.sloop.sail = 0; g.sloop.speed = 0; g.camLock = null; g.camZoomFx = 1;
    var rec = fetchData(slug);
    D.rec = rec; D.data = rec.data;
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = 'none';
    var k = canvas; if (!k) k = document.getElementById('screen');
    if (k) { k.style.imageRendering = 'auto'; }
    fitBuffer();
    if (rec.state === 'ready') startView(rec);
    sfx('anchor');
    toast('DIORAMA: DRAG TO LOOK, TAP A PIN', 'teal');
    if (window.Game && Game.save) Game.save();
    return true;
  }
  function enterForIsland(islandId) {
    var slug = forIsland(islandId);
    if (!slug) return false;
    return enter(slug, islandId);
  }
  function startView(rec) {
    if (!rec || !rec.data) return;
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
    /* pins: hit box follows the scaled icon, anchored at the entrance point */
    var v = view(), size = Math.round(18 * pinScale());
    for (var p = 0; p < (D.data ? D.data.hotspots.length : 0); p++) {
      var h = D.data.hotspots[p];
      var sx = (h.x - D.cx) * v + W / 2, sy = (h.y - D.cy) * v + H / 2;
      if (x >= sx - size / 2 - 4 && x <= sx + size / 2 + 4 && y >= sy - size - 9 && y <= sy + 7) { sheet(h); return; }
    }
    /* secrets: no icon, a small forgiving hit area */
    for (var s = 0; s < (D.data ? D.data.secrets.length : 0); s++) {
      var sec = D.data.secrets[s];
      var ex = (sec.x - D.cx) * v + W / 2, ey = (sec.y - D.cy) * v + H / 2;
      if (dist(x, y, ex, ey) <= 13) { triggerSecret(sec); return; }
    }
    if (D.sel) { D.sel = null; D.focus = null; }
  }

  function pressA() {
    if (!D.data) return;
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
    if (D.modal || D.book || D.challenge || D.dlg) { closeAll(); return; }
    if (D.sel) { D.sel = null; D.focus = null; sfx('ui'); return; }
    leave();
  }

  function leave() {
    var g = G(); if (!g) return;
    D.active = false; D.slug = null; D.data = null; D.rec = null;
    D.sel = null; D.modal = null; D.dlg = null; D.book = false; D.challenge = null; D.focus = null;
    g.mode = 'sail'; g.state = 'play';
    g.camLock = null; g.camZoomFx = 1;
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    resetBuffer();
    var dp = document.getElementById('dpad'); if (dp) dp.style.display = '';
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

  function update(dt) {
    D.t += dt;
    var rec = D.rec || (D.slug ? cache[D.slug] : null);
    if (rec && rec.state === 'ready' && (!D.data || D.loading)) { D.rec = rec; D.data = rec.data; startView(rec); }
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
    var dev = v * (D.k || 1);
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
    ctx.imageSmoothingEnabled = dev < s * 0.98;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img,
      x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s,
      Math.round(dx + x0 * v), Math.round(dy + y0 * v),
      Math.round((x1 - x0) * v), Math.round((y1 - y0) * v));
    ctx.imageSmoothingEnabled = false;
  }

  function ambience(ctx) {
    if (!D.data || !D.data.ambience) return;
    var v = view(), dx = W / 2 - D.cx * v, dy = H / 2 - D.cy * v;
    D.data.ambience.forEach(function (a, i) {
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
      }
    });
  }

  function cue(ctx, sec, sx, sy) {
    var on = (D.t + (sec.x % 7) * 0.31) % 2.6;
    if (on > 0.45 && sec.cue !== 'crab') return;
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
      D.buttons.push({ x: x, y: y, w: w, h: h, fn: fn });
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
      D.buttons.push({ x: x, y: 268, w: w, h: 24, fn: b.fn });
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
    var k = fitBuffer();
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    sea(ctx);
    if (!D.data || !D.rec || D.rec.state !== 'ready') {
      panel(ctx, 120, 140, 240, 40, 'wood');
      text(ctx, D.rec && D.rec.state === 'error' ? 'CHART MISSING' : 'CHARTING…', 240, 152, { color: 'gold', align: 'center', shadow: 'dark' });
      hud(ctx);
      ctx.restore();
      return [];
    }
    drawArt(ctx);
    ambience(ctx);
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
    active: function () { return D.active; },
    slug: function () { return D.slug; },
    state: function () { return D; },
    bookCount: foundCount
  };
})();
