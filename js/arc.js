/* Keg Lords — Gilded Sands opening arc, Trimmed Sails passive fishing and Crow's Nest kegs.
   480x320 rules: flat rects, 1px dark outlines, dithered ramps, 1-2px contact shadows. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var BK = '#14100c', GOLD = ['#7a5a1e', '#c9973f', '#f9c74f', '#fff3b0'];
  var RED = ['#5a0d10', '#8f1d10', '#c2351a', '#f08a1c'];
  var PARCH = ['#8a7448', '#c9b99a', '#e3d5b8', '#f4ecd8'];
  var IRON = ['#2a2a30', '#4a4a52', '#6e6e78'];

  function R(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function P(g, c, x, y) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function dith(g, c, x, y, w, h, ph) {
    g.fillStyle = c;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }
  /* ---- baked pixel-art sprite kit (cached canvases, warm ink outline, 4-tone ramps) ---- */
  var SPR = {};
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hxc(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function mixHex(a, b, t) {
    var A = hxc(a), B = hxc(b);
    function q(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }
    return '#' + q(A[0] + (B[0] - A[0]) * t) + q(A[1] + (B[1] - A[1]) * t) + q(A[2] + (B[2] - A[2]) * t);
  }
  function rampOf(base) {
    return { d: mixHex(base, '#100a06', 0.60), s: mixHex(base, '#100a06', 0.30), m: base, l: mixHex(base, '#fff0d0', 0.32), h: mixHex(base, '#fff8ec', 0.64) };
  }
  function outlineC(c, col) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 120 && (a(x - 1, y) > 120 || a(x + 1, y) > 120 || a(x, y - 1) > 120 || a(x, y + 1) > 120)) add.push(x, y);
    g.fillStyle = col || BK; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  function spr(key, w, h, fn, ol) {
    if (SPR[key]) return SPR[key];
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h);
    if (ol !== false) outlineC(c);
    SPR[key] = c; return c;
  }
  function shadeBox(g, x, y, w, h, pal, ph) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var light = (1 - i / Math.max(1, w - 1)) * 0.56 + (1 - j / Math.max(1, h - 1)) * 0.44, col;
      if (light > 0.72) col = pal.l; else if (light > 0.44) col = pal.m; else if (light > 0.20) col = pal.s; else col = pal.d;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.44) < 0.09) col = pal.l;
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.20) < 0.08) col = pal.m;
      P(g, col, x + i, y + j);
    }
  }
  function shadeEll(g, cx, cy, rx, ry, pal) {
    var cx0 = Math.round(cx), cy0 = Math.round(cy);
    for (var j = -ry; j <= ry; j++) {
      var half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))));
      for (var i = -half; i <= half; i++) {
        var u = i / Math.max(1, half), v = j / Math.max(1, ry), sh = u * 0.42 + v * 0.58, col;
        if (sh < -0.44) col = pal.h; else if (sh < -0.06) col = pal.l; else if (sh < 0.40) col = pal.m; else col = pal.s;
        if (((i + j) & 1) && Math.abs(sh + 0.06) < 0.10) col = pal.l;
        if (((i + j) & 1) && Math.abs(sh - 0.40) < 0.10) col = pal.m;
        P(g, col, cx0 + i, cy0 + j);
      }
    }
  }
  function shadowRow(g, cx, y, rx, ry, col) {
    for (var j = 0; j < ry; j++) {
      var half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      if (j & 1) dith(g, col, cx - half, y + j, half * 2 + 1, 1, 0); else R(g, col, cx - half, y + j, half * 2 + 1, 1);
    }
  }
  function G_() { return window.Game && Game.g ? Game.g : null; }
  var ARC_FLAGS = ['bottle', 'sloop', 'seadog', 'maiden', 'crew', 'xmap'];
  function isArcFlag(k) { return ARC_FLAGS.indexOf(k) >= 0 || /^tip_[a-z0-9_]+$/i.test(k); }
  function arcData() { try { return JSON.parse(localStorage.getItem('kl_arc_v1') || '{}') || {}; } catch (e) { return {}; } }
  function arcTimestamp(o) {
    var n = Number(o && o.updatedAt);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  function canonFlags(raw) {
    var flags = {}, keys = [], src = raw && typeof raw === 'object' ? (raw.flags && typeof raw.flags === 'object' ? raw.flags : raw) : {};
    for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k) && isArcFlag(k) && src[k]) keys.push(k);
    keys.sort();
    for (var i = 0; i < keys.length; i++) flags[keys[i]] = true;
    return flags;
  }
  function flagCount(flags) { var n = 0; for (var k in flags) if (Object.prototype.hasOwnProperty.call(flags, k) && flags[k]) n++; return n; }
  var RESET_KEY = 'kl_reset_epoch_v1';
  function resetEpoch() {
    try { var n = parseInt(localStorage.getItem(RESET_KEY) || '0', 10); return isFinite(n) && n > 0 ? n : 0; } catch (e) { return 0; }
  }
  function setResetEpoch(n) {
    try { if (n > resetEpoch()) localStorage.setItem(RESET_KEY, String(n)); } catch (e) { }
  }
  /* Canonical timestamped snapshot for cloud sync: only true one-time milestones and tips.
     resetEpoch is the tombstone that keeps pre-reset flags from coming back. */
  function exportSave() {
    var raw = arcData();
    var flags = canonFlags(raw);
    var ts = arcTimestamp(raw);
    if (!ts && flagCount(flags) > 0) {
      /* Migrate legacy kl_arc_v1 once so repeated collect() hashes stay stable. */
      ts = Date.now(); raw.updatedAt = ts;
      try { localStorage.setItem('kl_arc_v1', JSON.stringify(raw)); } catch (e) { }
    }
    return { v: 1, updatedAt: ts, resetEpoch: resetEpoch(), flags: flags };
  }
  function normalizeSave(input) {
    if (!input || typeof input !== 'object') return null;
    var flags = canonFlags(input);
    return { v: 1, updatedAt: arcTimestamp(input), resetEpoch: Number(input.resetEpoch) || 0, flags: flags };
  }
  /* Pure merge: the higher reset epoch wins and discards older flags; equal epochs union flags. */
  function mergeSave(a, b) {
    var A = normalizeSave(a) || { v: 1, updatedAt: 0, resetEpoch: 0, flags: {} };
    var B = normalizeSave(b) || { v: 1, updatedAt: 0, resetEpoch: 0, flags: {} };
    var ep = Math.max(A.resetEpoch || 0, B.resetEpoch || 0);
    var flags = {}, keys = [];
    function add(src) { for (var k in src) if (src[k] && keys.indexOf(k) < 0) keys.push(k); }
    if ((A.resetEpoch || 0) === ep) add(A.flags);
    if ((B.resetEpoch || 0) === ep) add(B.flags);
    keys.sort();
    for (var i = 0; i < keys.length; i++) flags[keys[i]] = true;
    var ts = Math.max(A.updatedAt, B.updatedAt);
    if (!ts && keys.length) ts = Date.now();
    return { v: 1, updatedAt: ts, resetEpoch: ep, flags: flags };
  }
  /* Restore/merge cloud story flags into kl_arc_v1; a higher reset epoch rewrites the store. */
  function importSave(payload) {
    var incoming = normalizeSave(payload);
    if (!incoming) return exportSave();
    var merged = mergeSave(exportSave(), incoming);
    setResetEpoch(merged.resetEpoch || 0);
    var raw = arcData();
    for (var rk in raw) if (isArcFlag(rk)) delete raw[rk];
    for (var k in merged.flags) if (merged.flags[k]) raw[k] = true;
    raw.updatedAt = merged.updatedAt || Date.now();
    try { localStorage.setItem('kl_arc_v1', JSON.stringify(raw)); } catch (e) { }
    S.sloopBought = !!merged.flags.sloop;
    if (S.bottle) S.bottle.done = !!merged.flags.bottle;
    if (S.chest) S.chest.done = !!merged.flags.crew;
    if (!S.sloopBought) S.scroll = null;
    return exportSave();
  }
  function resetLocal() {
    S.sloopBought = false;
    if (S.bottle) S.bottle.done = false;
    if (S.chest) S.chest.done = false;
    S.scroll = null;
    S.kegs = 0; S.warn = 0; S.warnCd = 0; S.stormT = 0; S.stormRode = false; S.fortHint = null;
    K.forts = {}; K.isles = {}; K.sea = []; saveKegs();
  }
  function store(k, v) {
    try {
      var o = arcData();
      if (v === undefined) return !!o[k];
      o[k] = v; o.updatedAt = Date.now();
      localStorage.setItem('kl_arc_v1', JSON.stringify(o));
    } catch (e) { }
    return false;
  }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }
  /* The opening sail from Golden Sands to K-11 is the calm learning run: no random
     encounters until the player reaches The Glorious Sea Dog or opens the old crew's chest. */
  function introCalm() { var a = arcData(); return !(a.seadog || a.maiden || a.crew); }
  function atSeadog(g) {
    if (!window.World || !World.islandAt || !g || g.mode !== 'sail') return false;
    var is = World.islandAt(g.sloop.x, g.sloop.y);
    if (is && is.id === 'seadog') return true;
    var nl = World.nearestLand ? World.nearestLand(g.sloop.x, g.sloop.y, 420) : null;
    if (nl) { var hit = World.islandAt(nl.x, nl.y); return !!(hit && hit.id === 'seadog'); }
    return false;
  }
  function endIntroCalm() {
    store('seadog', true);
    store('maiden', true);
    if (window.Extras) {
      var sx = Extras.S();
      if (!sx.we && (!sx.weNext || sx.weNext < Date.now() + 2 * 60000)) sx.weNext = Date.now() + 45 * 60000;
      Extras.save();
    }
  }

  var S = { bottle: null, chest: null, hold: [], kegs: 0, timer: 0, warn: 0, warnCd: 0, burned: 0, stormT: 0, stormRode: false, fortHint: null, scroll: null, sloopBought: false };
  var lastPrompt = null;

  /* ---------------------------------------------------------------- kegs: unlimited nest, fort cycles, sea/island finds */
  var KEG_KEY = 'kl_kegs_v1';
  var MAX_KEGS = 99999;                  /* practical ceiling only: the nest never fills */
  var FORT_KEGS = 5;                     /* each fort hides at most five kegs per cycle */
  var FORT_CYCLE = 15 * 60000;           /* fort kegs restock on this cycle */
  var ISLE_CD = 30 * 60000;              /* per-island cooldown between tucked keg finds */
  var SEA_CD = 40000;                    /* minimum gap between floating-keg clusters */
  var KEG_REACH = 58;                    /* sloop-to-keg pickup distance in world px */
  var KEG_SHOW = 240;                    /* hidden props draw only when this close */
  var K = { sea: [], seaAt: 0, seaNext: 1, forts: {}, isles: {} };
  function loadKegStore() {
    try {
      var d = JSON.parse(localStorage.getItem(KEG_KEY) || 'null');
      if (!d || typeof d !== 'object') return;
      if (d.kegs >= 0) S.kegs = Math.min(MAX_KEGS, d.kegs | 0);
      if (d.forts && typeof d.forts === 'object') K.forts = d.forts;
      if (d.isles && typeof d.isles === 'object') K.isles = d.isles;
      if (d.seaAt) K.seaAt = Number(d.seaAt) || 0;
    } catch (e) { }
  }
  function saveKegs() {
    try {
      localStorage.setItem(KEG_KEY, JSON.stringify({ kegs: S.kegs | 0, forts: K.forts, isles: K.isles, seaAt: K.seaAt || 0 }));
    } catch (e) { }
  }
  loadKegStore();
  function kegFmt(n) { n = Math.max(0, n | 0); return n > 999 ? '999+' : String(n); }

  /* ---------------------------------------------------------------- opening */
  function islandNamed(re) {
    var list = (World.islands || []);
    for (var i = 0; i < list.length; i++) {
      var is = list[i], nm = String(is.name || is.label || '');
      if (re.test(nm)) return is;
    }
    return null;
  }
  /* the opening moors the sloop in open water: search out from the beach for a sailable tile */
  function waterNear(x, y) {
    for (var r = 12; r <= 700; r += 10) {
      for (var i = 0; i < 28; i++) {
        var a = i / 28 * Math.PI * 2;
        var nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (!World.blocked(nx, ny, true)) return { x: nx, y: ny };
      }
    }
    return { x: x, y: y };
  }
  /* Moor at the pier head, not somewhere out in the bay: the captain can walk the boards and
     step aboard without swimming, even on a 4x island. */
  function moorNear(is, wx, wy) {
    if (!is || !is.docks || !is.docks.length) return waterNear(wx + 70, wy + 90);
    var d = null, bd = 1e9;
    for (var i = 0; i < is.docks.length; i++) {
      var q = is.docks[i], qx = q.x + q.w / 2, qy = q.y + q.h / 2;
      var dd = Math.hypot(qx - wx, qy - wy);
      if (dd < bd) { bd = dd; d = q; }
    }
    var cx = is.parts[0].x, cy = is.parts[0].y;
    var mx = d.x + d.w / 2, my = d.y + d.h / 2;
    var ox = mx, oy = my;
    if (d.h > d.w) oy = my > cy ? d.y + d.h + 72 : d.y - 72;
    else ox = mx > cx ? d.x + d.w + 72 : d.x - 72;
    return waterNear(ox, oy, 480);
  }

  function landmarkOn(is) {
    if (!is) return null;
    var own = is.landmarks || [];
    for (var j = 0; j < own.length; j++) if (own[j] && (own[j].type === 'tavern' || own[j].type === 'tent' || own[j].type === 'keep')) return own[j];
    if (own.length) return own[0];
    var lms = World.landmarks || [];
    for (var i = 0; i < lms.length; i++) if (lms[i].island === is.id && (lms[i].type === 'tavern' || lms[i].type === 'tent')) return lms[i];
    return null;
  }
  function begin() {
    var g = G_(); if (!g || !window.World) return;
    S.sloopBought = store('sloop');
    S.kegs = 0; S.hold = []; S.timer = 0; S.warn = 0; S.warnCd = 0; S.burned = 0; S.stormT = 0; S.stormRode = false; S.fortHint = null;
    K.forts = {}; K.isles = {}; K.sea = []; K.seaAt = Date.now();
    saveKegs();
    var is = islandNamed(/GOLDEN SANDS/i) || islandNamed(/GILDED SANDS/i) || islandNamed(/SANDS/i);
    if (is) {
      var lm = landmarkOn(is);
      if (lm && window.World && World.findWalkable) {
        var start = is.startPoint || { x: lm.x + 30, y: lm.y + 46 };
        var wk = World.findWalkable(start.x, start.y, 180);
        if (wk && wk.x) {
          var sp = moorNear(is, wk.x, wk.y);
          g.sloop.x = (is.sx || sp.x); g.sloop.y = (is.sy || sp.y);
          g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
          /* the diorama opening owns the beach; the sloop stays moored below */
          S.bottle = { x: wk.x + 22, y: wk.y + 30, done: store('bottle') };
          S.chest = null;
        }
      }
    }
    if (!S.bottle) { S.bottle = { x: g.sloop.x + 22, y: g.sloop.y + 30, done: store('bottle') }; }
    g.mode = 'sail';
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y; g.camLock = null;
    var sd = islandNamed(/SEA DOG|K-11|SPIRE/i);
    if (sd) {
      var sl = landmarkOn(sd);
      if (sl) S.chest = { x: sl.x - 44, y: sl.y + 28, done: store('crew') };
    }
    /* the starter pouch: enough for a sloop and a drink */
    if (window.Crew && Crew.S) { Crew.S.personal = Math.max(Crew.S.personal | 0, 2500); Crew.save(); }
  }

  /* ---------------------------------------------------------------- world props */
  function openingOwnsScreen() {
    try {
      if (window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState()) return true;
      if (window.Intro && Intro.castoffActive && Intro.castoffActive()) return true;
    } catch (e) { }
    return false;
  }
  function drawWorld(ctx, t) {
    var g = G_(); if (!g) return;
    /* the Golden Sands opening / cast-off owns its props: never float the legacy bottle near the sloop */
    if (S.bottle && !S.bottle.done && !openingOwnsScreen() && near(S.bottle, 120)) bottle(ctx, S.bottle, t);
    if (S.chest && !S.chest.done && near(S.chest, 150)) chest(ctx, S.chest, t);
    drawKegProps(ctx, g, t);
  }
  function foamRing(ctx, x, y, t, seed) {
    for (var a = 0; a < 14; a++) {
      if ((a + Math.floor(t * 2 + seed)) % 3 === 0) continue;
      var ang = a / 14 * Math.PI * 2;
      P(ctx, a % 3 === 0 ? '#ffffff' : '#9fe3f2', x + Math.cos(ang) * 14, y + 7 + Math.sin(ang) * 3.5);
    }
  }
  function kegProp(ctx, x, y, t, seed) {
    var bob = Math.round(Math.sin(t * 1.8 + seed) * 1), ky = Math.round(y) + bob;
    R(ctx, 'rgba(6,12,18,.30)', Math.round(x) - 7, ky + 2, 15, 3);
    ctx.drawImage(kegArt(seed, Math.floor(t * 8 + seed) % 2), Math.round(x) - 9, ky - 20);
    /* short glint so a tucked keg reads at world scale */
    var gl = (t * 0.5 + seed * 0.17) % 1;
    if (gl < 0.25) { P(ctx, '#fff3b0', Math.round(x) + 6, ky - 24 - Math.round(gl * 12)); }
  }
  function drawKegProps(ctx, g, t) {
    if (!window.World) return;
    var now = Date.now();
    /* fort coves: up to five hidden kegs per fort cycle, sunk into tucked coastal spots */
    var list = World.islands || [];
    for (var i = 0; i < list.length; i++) {
      var is = list[i];
      if (is.kind !== 'fort') continue;
      if (!nearPoint(is.cx, is.cy, Math.max(is.w, is.h) * 0.62 + KEG_SHOW)) continue;
      var spots = fortSpots(is), f = fortState(is.id, now);
      for (var k = 0; k < spots.length; k++) {
        if (f.found[k] || !near(spots[k], KEG_SHOW)) continue;
        kegProp(ctx, spots[k].x, spots[k].y, t, k + (is.cx | 0));
      }
    }
    /* floating flotsam clusters: planks, crate lid and 0-2 bobbing kegs */
    for (var s = 0; s < K.sea.length; s++) {
      var c = K.sea[s];
      if (!near(c, KEG_SHOW + 60)) continue;
      var bob = Math.round(Math.sin(t * 1.6 + c.seed) * 1), cx = Math.round(c.x), cy = Math.round(c.y) + bob;
      foamRing(ctx, cx, cy, t, c.seed);
      R(ctx, BK, cx - 20, cy + 3, 16, 3); R(ctx, '#6b4226', cx - 19, cy + 4, 14, 1); R(ctx, '#a9743f', cx - 17, cy + 4, 5, 1);
      R(ctx, BK, cx + 7, cy + 5, 13, 3); R(ctx, '#8a5a2b', cx + 8, cy + 6, 11, 1);
      P(ctx, '#c9d6e0', cx - 11, cy + 3); P(ctx, '#c9d6e0', cx + 14, cy + 5);
      for (var k2 = 0; k2 < c.kegs; k2++) {
        var kx = cx + (k2 === 0 ? -7 : 9), ky = cy - 4 + Math.round(Math.sin(t * 2.2 + k2 + c.seed) * 1);
        ctx.drawImage(kegArt(k2 + c.seed, Math.floor(t * 7 + k2 + c.seed) % 2), kx - 9, ky - 16);
      }
      if (c.kegs > 0) {
        var gsp = (t * 0.7 + c.seed * 0.1) % 1;
        if (gsp < 0.3) { P(ctx, '#fff3b0', cx - 3, cy - 22 - Math.round(gsp * 14)); P(ctx, '#efe3c6', cx + 11, cy - 20 - Math.round(gsp * 10)); }
      }
    }
  }
  function nearPoint(x, y, r) {
    var g = G_(); if (!g || !g.sloop) return false;
    return Math.abs(x - g.sloop.x) < r && Math.abs(y - g.sloop.y) < r;
  }
  function near(p, r) {
    var g = G_(); if (!g || !g.sloop) return false;
    return Math.abs(p.x - g.sloop.x) < r && Math.abs(p.y - g.sloop.y) < r;
  }
  function bottleOld(ctx, b, t) {
    ctx.fillStyle = 'rgba(10,20,27,.34)'; ctx.fillRect(Math.round(b.x - 4), Math.round(b.y + 4), 12, 2);
    R(ctx, BK, b.x - 1, b.y - 2, 12, 7);
    R(ctx, '#2f6a4a', b.x, b.y - 1, 9, 5);
    R(ctx, '#4f9a6a', b.x + 1, b.y - 1, 7, 1);
    P(ctx, '#e8f4d8', b.x + 2, b.y + 1); P(ctx, '#fffbe0', b.x + 7, b.y);
    R(ctx, '#8a5a30', b.x + 9, b.y + 1, 3, 3);
    ctx.fillStyle = 'rgba(255,246,200,' + (0.30 + 0.28 * Math.sin(t * 3)).toFixed(2) + ')';
    ctx.fillRect(Math.round(b.x + 3), Math.round(b.y - 4), 2, 2);
    dith(ctx, 'rgba(60,44,26,.34)', b.x - 5, b.y + 5, 16, 3, 0);
  }
  function chestOld(ctx, c, t) {
    ctx.fillStyle = 'rgba(10,20,27,.36)'; ctx.fillRect(Math.round(c.x - 2), Math.round(c.y + 26), 26, 3);
    R(ctx, BK, c.x - 1, c.y - 1, 24, 22);
    R(ctx, '#5a3a1c', c.x, c.y, 22, 20);
    R(ctx, '#7a5028', c.x, c.y, 22, 3);
    R(ctx, '#8a5a30', c.x + 1, c.y + 4, 20, 1);
    for (var i = 0; i < 4; i++) R(ctx, '#3a2416', c.x + 2 + i * 5, c.y + 6, 1, 14);
    R(ctx, GOLD[1], c.x, c.y + 8, 22, 2); R(ctx, GOLD[2], c.x, c.y + 9, 22, 1);
    R(ctx, GOLD[2], c.x + 9, c.y + 7, 4, 4); P(ctx, BK, c.x + 10, c.y + 8);
    /* the old crew's journal leaning on the lid */
    R(ctx, BK, c.x + 24, c.y + 8, 9, 12); R(ctx, PARCH[2], c.x + 25, c.y + 9, 7, 10);
    R(ctx, PARCH[1], c.x + 25, c.y + 9, 7, 1); P(ctx, '#6a5a3a', c.x + 27, c.y + 12); P(ctx, '#6a5a3a', c.x + 27, c.y + 14);
    ctx.fillStyle = 'rgba(255,209,102,' + (0.20 + 0.2 * Math.sin(t * 2.6)).toFixed(2) + ')';
    ctx.fillRect(Math.round(c.x + 5), Math.round(c.y + 15), 3, 2);
  }

  /* ---- opening arc sprites ---- */
  function bottleArt(f) {
    return spr('bottle' + f, 24, 22, function (g) {
      var gl = rampOf('#2f8a5e'), crk = rampOf('#b08a52');
      for (var j = 0; j < 11; j++) {
        var w = j < 2 ? 9 : j < 4 ? 7 : 13, x0 = j < 4 ? 7 : 4;
        for (var i = 0; i < w; i++) {
          var u = i / (w - 1), v = j / 10, sh = u * 0.4 + v * 0.6, col;
          if (sh < 0.22) col = gl.h; else if (sh < 0.46) col = gl.l; else if (sh < 0.76) col = gl.m; else col = gl.s;
          if (((i + j) & 1) && Math.abs(sh - 0.46) < 0.1) col = gl.m;
          P(g, col, x0 + i, 9 + j);
        }
      }
      R(g, gl.s, 8, 4, 7, 6); R(g, gl.l, 9, 4, 2, 5); R(g, gl.d, 14, 5, 1, 5);
      R(g, '#14100c', 9, 1, 5, 2); R(g, crk.m, 10, 2, 3, 3); R(g, crk.h, 10, 2, 3, 1);
      R(g, '#d8c49a', 7, 11, 7, 6); R(g, '#f4ecd8', 8, 12, 5, 4); R(g, '#8a7448', 8, 13, 5, 1); R(g, '#8a7448', 8, 15, 4, 1);
      P(g, gl.h, 5, 11); P(g, gl.h, 5, 12); P(g, '#e8f4d8', 6, 14);
      shadowRow(g, 11, 19 + (f ? 1 : 0), 8, 3, 'rgba(10,20,27,.45)');
      P(g, '#fffbe0', 5, 8 - (f ? 1 : 0)); P(g, '#fffbe0', 4, 7 - (f ? 1 : 0));
    });
  }
  function bottle(ctx, b, t) {
    var f = Math.sin(t * 2.2) > 0 ? 1 : 0;
    ctx.drawImage(bottleArt(f), Math.round(b.x - 2), Math.round(b.y - 4 + (f ? 1 : 0)));
    var sp = 0.30 + 0.28 * Math.sin(t * 3);
    if (sp > 0.4) { P(ctx, '#fff3b0', Math.round(b.x + 3), Math.round(b.y - 3)); P(ctx, '#fffbe0', Math.round(b.x + 4), Math.round(b.y - 4)); }
  }
  function chestArt(f) {
    return spr('chest' + f, 42, 42, function (g) {
      var wd = rampOf('#6a4224'), ir = rampOf('#5a5a66'), gd = rampOf('#d4a84f'), pap = rampOf('#e3d5b8');
      shadowRow(g, 20, 34, 19, 5, 'rgba(10,20,27,.50)');
      for (var j = 0; j < 10; j++) {
        var half = Math.round(16 * Math.sqrt(Math.max(0, 1 - ((9 - j) / 10) * ((9 - j) / 10))));
        for (var i = -half; i <= half; i++) {
          var u = (i + half) / Math.max(1, half * 2), v = j / 9, sh = u * 0.45 + v * 0.55, col;
          if (sh < 0.2) col = wd.l; else if (sh < 0.45) col = wd.m; else if (sh < 0.75) col = wd.s; else col = wd.d;
          if (((i + j) & 1) && Math.abs(sh - 0.45) < 0.12) col = wd.s;
          P(g, col, 20 + i, 8 + j);
        }
      }
      for (var p = 0; p < 3; p++) R(g, wd.d, 10 + p * 10, 10, 1, 8);
      R(g, ir.d, 6, 17, 28, 3); R(g, ir.m, 7, 18, 26, 1); R(g, gd.m, 6, 16, 28, 1);
      R(g, ir.d, 8, 7, 4, 10); R(g, ir.m, 9, 8, 2, 8); R(g, ir.d, 28, 7, 4, 10); R(g, ir.m, 29, 8, 2, 8);
      shadeBox(g, 6, 20, 28, 15, wd);
      for (var s2 = 0; s2 < 4; s2++) R(g, wd.d, 11 + s2 * 6, 21, 1, 13);
      R(g, ir.d, 6, 30, 28, 3); R(g, ir.m, 7, 30, 26, 1); R(g, wd.d, 6, 33, 28, 2);
      R(g, gd.m, 7, 28, 3, 5); R(g, gd.m, 30, 28, 3, 5); R(g, gd.l, 7, 28, 3, 1); R(g, gd.l, 30, 28, 3, 1);
      R(g, BK, 17, 23, 7, 8); R(g, gd.m, 18, 24, 5, 6); R(g, gd.h, 18, 24, 5, 1); R(g, BK, 20, 26, 2, 3);
      R(g, '#3a2412', 34, 16, 8, 13); R(g, pap.m, 34, 17, 6, 10); R(g, pap.l, 35, 17, 4, 1); R(g, pap.s, 39, 18, 1, 8);
      R(g, '#8a7448', 35, 20, 4, 1); R(g, '#8a7448', 35, 22, 3, 1); R(g, '#7a1f22', 36, 25, 2, 3);
      P(g, '#fff3b0', 9 + (f ? 1 : 0), 22); P(g, '#fffbe0', 10 + (f ? 1 : 0), 22); P(g, '#fff275', 6, 26 + f);
    });
  }
  function chest(ctx, c, t) {
    var f = Math.floor(t * 2.4) % 3 === 0 ? 1 : 0;
    ctx.drawImage(chestArt(f), Math.round(c.x - 3), Math.round(c.y - 8));
  }

  /* ---- scroll furniture ---- */
  function rollArt(side) {
    return spr('roll' + side, 22, 226, function (g) {
      var pap = ['#6a5330', '#a08354', '#c9b283', '#e3d5b8', '#f8f0d8'];
      for (var y = 3; y < 222; y++) for (var x = 0; x < 22; x++) {
        var u = x / 21, curve = Math.sin(u * Math.PI), shade = 0.2 + curve * 0.8, col;
        if (side === 0) col = shade > 0.86 ? pap[3] : shade > 0.62 ? pap[2] : shade > 0.40 ? pap[1] : pap[0];
        else col = shade > 0.9 ? pap[4] : shade > 0.66 ? pap[3] : shade > 0.42 ? pap[2] : pap[1];
        if (((x + y) & 3) === 0 && curve < 0.5) col = pap[Math.max(0, side === 0 ? 1 : 2)];
        P(g, col, x, y);
      }
      R(g, '#3a2a18', 0, 2, 22, 3); R(g, '#c9b283', 1, 3, 20, 1); R(g, '#efe3c6', 3, 3, 8, 1); P(g, '#3a2a18', 11, 3); P(g, '#3a2a18', 15, 3);
      R(g, '#3a2a18', 0, 221, 22, 3); R(g, '#a08354', 1, 222, 20, 1); R(g, '#c9b283', 3, 222, 10, 1); P(g, '#3a2a18', 14, 222);
      for (var s = 0; s < 3; s++) { P(g, '#3a2a18', 5 + s * 5, 224); P(g, '#3a2a18', 8 + s * 5, 224); }
      for (var c = 0; c < 3; c++) {
        var ry = 40 + c * 68;
        R(g, '#4a1010', 0, ry, 22, 5); R(g, '#a82a2a', 1, ry, 20, 3); R(g, '#e0594a', 1, ry, 20, 1); R(g, '#7a1f22', 16, ry, 6, 2);
        P(g, '#d4a84f', 10, ry + 1); P(g, '#fff3b0', 9, ry + 1);
      }
      for (var n = 0; n < 14; n++) { var ny = 12 + n * 15 + (n % 3) * 2, nx = side === 0 ? 20 : 0; if (n % 2) R(g, side === 0 ? '#d8c49a' : '#c9b283', nx, ny, 2, 3); }
    });
  }
  function waxSeal() {
    return spr('seal', 28, 28, function (g) {
      var rd = rampOf('#a82a2a'), gd = rampOf('#d4a84f');
      shadowRow(g, 13, 21, 12, 5, 'rgba(40,20,10,.35)');
      R(g, '#4a1010', 5, 16, 6, 11); R(g, '#8f1d10', 6, 16, 4, 9); R(g, '#4a1010', 17, 16, 6, 11); R(g, '#8f1d10', 18, 16, 4, 9);
      P(g, '#a82a2a', 6, 17); P(g, '#a82a2a', 18, 17);
      shadeEll(g, 13, 12, 11, 10, rd);
      P(g, rd.h, 6, 6); P(g, rd.h, 7, 5);
      R(g, '#3a0f10', 8, 8, 3, 3); R(g, '#3a0f10', 14, 8, 3, 3); R(g, '#3a0f10', 12, 11, 2, 3); R(g, '#3a0f10', 10, 15, 6, 4);
      P(g, '#3a0f10', 11, 16); P(g, '#3a0f10', 14, 16); P(g, '#3a0f10', 11, 18); P(g, '#3a0f10', 14, 18);
      P(g, gd.l, 9, 6); P(g, gd.l, 15, 15); P(g, rd.h, 5, 10);
    });
  }

  /* ---------------------------------------------------------------- prompt + keys */
  function prompt() {
    var g = G_(); if (!g) return null;
    if (S.bottle && !S.bottle.done && !openingOwnsScreen() && near(S.bottle, 26)) return { t: '[A] THE BOTTLE IN THE SAND', fn: openBottle };
    if (S.chest && !S.chest.done && near(S.chest, 30)) return { t: "[A] THE OLD CREW'S BELONGINGS", fn: openCrew };
    return null;
  }

  function openBottle() {
    S.scroll = 'bottle'; S.bottle.done = true; store('bottle', true);
    var g = G_(); if (g) g.state = 'arcscroll';
    sfx('map');
  }
  function openCrew() {
    S.scroll = 'crew'; S.chest.done = true; store('crew', true); endIntroCalm();
    var g = G_(); if (g) g.state = 'arcscroll';
    /* the starter X map: pinned under the chest lid, straight onto the chart */
    if (g && window.Game && Game.randomMap && !store('xmap')) {
      var m = Game.randomMap();
      if (m) {
        g.maps.push(m);
        store('xmap', true);
        toast('STARTER X MAP ADDED TO YOUR CHART', 'gold');
        try { if (window.Crew) Crew.logLine('THE OLD CREW LEFT A STARTER X MAP FOR ' + m.islandName + ' ' + m.label + '. IT IS ON YOUR CHART.'); } catch (e) { }
        if (window.Game && Game.save) Game.save();
      }
    }
    sfx('chest');
  }
  function close() {
    var g = G_(); if (!g) return;
    g.state = 'play'; S.scroll = null;
    if (window.Game && Game.save) Game.save();
  }

  var BOTTLE = [
    'FIND OUR CAMP AT SEA DOGS.',
    "WE'VE GONE TO MELT THE GOLD HOARDER.",
    'THE SEAS ARE YOURS NOW.',
    '',
    '-- MISTER McFLY XXVI'
  ];
  var CREW = [
    'THE FIRE IS STILL WARM. THE CREW LEFT IN A HURRY.',
    'AN OLD CHART IS PINNED UNDER THE CHEST LID:',
    'AN X MARKS A SHALLOW OFF THE WEST SHORE.',
    '',
    'THE HIDEOUT LEDGER IS IN THE TAVERN.',
    'RESTORE THE CAMP AND THE CREW WILL COME BACK.'
  ];
  function drawScroll(ctx, t) {
    var hot = [];
    ctx.fillStyle = 'rgba(6,10,14,.62)'; ctx.fillRect(0, 0, W, H);
    /* dithered drop shadow behind the sheet */
    dith(ctx, 'rgba(6,10,14,.55)', 56, 64, 380, 208, 0); R(ctx, 'rgba(6,10,14,.55)', 62, 270, 360, 4);
    /* aged parchment sheet with dither, edge toning and ruled lines */
    R(ctx, BK, 48, 56, 384, 208);
    R(ctx, PARCH[1], 50, 58, 380, 204);
    R(ctx, PARCH[2], 50, 58, 380, 196);
    dith(ctx, PARCH[3], 52, 60, 376, 190, 0);
    dith(ctx, PARCH[1], 52, 60, 376, 14, 1); dith(ctx, PARCH[1], 52, 234, 376, 16, 0);
    R(ctx, PARCH[1], 50, 236, 380, 12);
    for (var d = 0; d < 9; d++) { P(ctx, '#8a7448', 58 + d * 40, 242); P(ctx, '#8a7448', 74 + d * 40, 242); }
    /* ink stains and foxing specks */
    for (var st = 0; st < 12; st++) { var sx = 62 + (st * 73) % 330, sy = 68 + (st * 41) % 160; P(ctx, '#b8a070', sx, sy); P(ctx, '#cbb37c', sx + 1, sy + 1); }
    R(ctx, '#a8905e', 52, 61, 376, 1); R(ctx, '#a8905e', 52, 257, 376, 1);
    var lines = S.scroll === 'crew' ? CREW : BOTTLE;
    Art.text(ctx, S.scroll === 'crew' ? "THE OLD CREW'S JOURNAL" : 'A MESSAGE IN A BOTTLE', 240, 74, { color: 'ink', align: 'center', shadow: null });
    /* ink divider flourish */
    R(ctx, '#8a7448', 150, 86, 180, 1); R(ctx, '#5a4a2a', 150, 87, 180, 1); P(ctx, '#8a7448', 144, 86); P(ctx, '#8a7448', 336, 86);
    for (var i = 0; i < lines.length; i++) {
      Art.text(ctx, lines[i], 240, 104 + i * 16, { color: i === lines.length - 1 ? 'brown' : 'ink', align: 'center', shadow: null });
    }
    /* rolled parchment ends + wax seal */
    ctx.drawImage(rollArt(0), 40, 49);
    ctx.drawImage(rollArt(1), 418, 49);
    ctx.drawImage(waxSeal(), 384, 206);
    /* faint compass rose watermark bottom-left */
    for (var cr = 0; cr < 6; cr++) { P(ctx, '#c2ad7c', 74 + cr, 230 - cr); P(ctx, '#c2ad7c', 86 - cr, 230 - cr); P(ctx, '#c2ad7c', 74 + cr, 230 + cr); P(ctx, '#c2ad7c', 86 - cr, 230 + cr); }
    var blink = Math.sin(t * 4) > -0.4;
    Art.panel(ctx, 176, 274, 128, 18, 'dark');
    Art.text(ctx, '[A] ROLL IT UP', 240, 279, { color: blink ? 'gold' : 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: H, fn: close, act: 'arcclose' });
    return hot;
  }

  /* ---------------------------------------------------------------- trimmed sails */
  function sailName(n) { return ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL', 'TRIMMED SAILS'][n] || 'SAILS'; }

  function catchFish() {
    var g = G_(); if (!g) return null;
    if (!window.Fishing || !Fishing.SPECIES) return null;
    var reg = window.World ? World.regionAt(g.sloop.x, g.sloop.y) : 'shore';
    var pool = Fishing.SPECIES.filter(function (s) { return s.region === reg || s.region === 'all'; });
    if (!pool.length) pool = Fishing.SPECIES;
    var s = pool[Math.floor(Math.random() * pool.length)];
    S.hold.push({ name: s.name, val: s.base, t: Date.now() });
    if (S.hold.length > 12) S.hold.shift();
    toast('CAUGHT: ' + s.name + '!', 'teal');
    sfx('chest');
    return s;
  }

  /* ---------------------------------------------------------------- keg spots, sea drift, pickup */
  function fortState(id, now) {
    var cyc = Math.floor((now || Date.now()) / FORT_CYCLE);
    var f = K.forts[id];
    if (!f || f.cycle !== cyc) { f = K.forts[id] = { cycle: cyc, found: {} }; }
    if (!f.found) f.found = {};
    return f;
  }
  function fortFound(f) { var n = 0; for (var i = 0; i < FORT_KEGS; i++) if (f.found && f.found[i]) n++; return n; }
  function waterReach(x, y, rad) {
    if (!window.World) return null;
    for (var r = 12; r <= rad; r += 8) {
      for (var a = 0; a < 12; a++) {
        var ang = a / 12 * Math.PI * 2, px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        var t = World.at(px, py);
                  if ((t === World.T.DEEP || t === World.T.SHALLOW) && !World.blocked(px, py, true)) return { x: px, y: py };
      }
    }
    return null;
  }
  /* Five tucked keg spots per fort, chosen from the island's own painted land mask:
     coastal land cells near open water, away from the mooring and landmark pins, spread around the fort. */
  function fortSpots(is) {
    if (is._kegSpots) return is._kegSpots;
    var spots = [], cell = (window.RASTER_ISLAND_CELL || 16), mask = is._mask, mw = is.mw, mh = is.mh;
    var moorX = (is.moor && is.moor.x) || is.sx || is.cx, moorY = (is.moor && is.moor.y) || is.sy || is.cy;
    if (window.World && mask && mw && mh) {
      var avoid = [{ x: moorX, y: moorY }].concat(is.hotspots || []).concat(is.landmarks || []);
      var cands = [];
      /* coastal land cells: any neighbour that is not solid land (shallow ring or open water),
         kept clear of the mooring and landmark pins, with reachable open water alongside */
      function collect(minAvoid, reachRad) {
        for (var cy = 1; cy < mh - 1; cy++) for (var cx = 1; cx < mw - 1; cx++) {
          var ci = cy * mw + cx;
          if (mask[ci] !== 2) continue;
          var coast = false;
          for (var dy = -1; dy <= 1 && !coast; dy++) for (var dx = -1; dx <= 1; dx++) {
            if ((cy + dy) * mw + (cx + dx) === ci) continue;
            if (mask[(cy + dy) * mw + (cx + dx)] !== 2) { coast = true; break; }
          }
          if (!coast) continue;
          var wx = is.x0 + cx * cell + cell / 2, wy = is.y0 + cy * cell + cell / 2, near = 1e9;
          for (var a = 0; a < avoid.length; a++) {
            if (!avoid[a] || !isFinite(avoid[a].x) || !isFinite(avoid[a].y)) continue;
            var dd = Math.hypot(avoid[a].x - wx, avoid[a].y - wy); if (dd < near) near = dd;
          }
          if (near < minAvoid) continue;
          var dup = false;
          for (var q = 0; q < cands.length; q++) if (cands[q].cx === cx && cands[q].cy === cy) { dup = true; break; }
          if (dup) continue;
          var reach = waterReach(wx, wy, reachRad);
          if (!reach) continue;
          cands.push({ x: wx, y: wy, reach: reach, cx: cx, cy: cy });
        }
      }
      collect(70, 44);
      if (cands.length < FORT_KEGS) collect(44, 64);
      if (cands.length < FORT_KEGS) collect(24, 96);
      if (cands.length) {
        /* first spot: the one farthest from the mooring; then greedy farthest-point spreads the rest */
        var pick = 0, best = -1;
        for (var i = 0; i < cands.length; i++) {
          var dm = Math.hypot(cands[i].x - moorX, cands[i].y - moorY);
          if (dm > best) { best = dm; pick = i; }
        }
        spots.push(cands[pick]);
        while (spots.length < FORT_KEGS && spots.length < cands.length) {
          var bi = -1, bd = -1;
          for (var c = 0; c < cands.length; c++) {
            if (spots.indexOf(cands[c]) >= 0) continue;
            var md = 1e9;
            for (var s = 0; s < spots.length; s++) { var ds = Math.hypot(cands[c].x - spots[s].x, cands[c].y - spots[s].y); if (ds < md) md = ds; }
            if (md > bd) { bd = md; bi = c; }
          }
          if (bi < 0) break;
          spots.push(cands[bi]);
        }
      }
      /* deterministic land-cell fallback if the mask produced fewer than five tucked coves */
      if (spots.length < FORT_KEGS) {
        var lands = [];
        for (var li = 0; li < mask.length; li++) if (mask[li] === 2) lands.push(li);
        for (var f = spots.length; f < FORT_KEGS && lands.length; f++) {
          var lci = lands[Math.floor(lands.length * ((f + 0.5) / FORT_KEGS)) % lands.length];
          var lcx = lci % mw, lcy = Math.floor(lci / mw);
          var lx = is.x0 + lcx * cell + cell / 2, ly = is.y0 + lcy * cell + cell / 2;
          var lr = waterReach(lx, ly, 140);
          if (!lr) continue;
          var dup2 = false;
          for (var s2 = 0; s2 < spots.length; s2++) if (Math.hypot(spots[s2].x - lx, spots[s2].y - ly) < 40) { dup2 = true; break; }
          if (!dup2) spots.push({ x: lx, y: ly, reach: lr, cx: lcx, cy: lcy });
        }
      }
    }
    /* last-resort ring on land cells (never reached on the committed fort charts) */
    for (var k = spots.length; k < FORT_KEGS; k++) {
      var ang = (k / FORT_KEGS) * Math.PI * 2 - Math.PI / 2;
      var fx = Math.round(is.cx + Math.cos(ang) * (is.w * 0.30)), fy = Math.round(is.cy + Math.sin(ang) * (is.h * 0.30));
      spots.push({ x: fx, y: fy, reach: waterReach(fx, fy, 160) || { x: fx, y: fy } });
    }
    is._kegSpots = spots.slice(0, FORT_KEGS);
    return is._kegSpots;
  }
  function fortNear() {
    var g = G_(); if (!g || !window.World) return null;
    var list = World.islands || [], best = null, bd = 1e9;
    for (var i = 0; i < list.length; i++) {
      var is = list[i];
      if (is.kind !== 'fort') continue;
      var d = Math.hypot(is.cx - g.sloop.x, is.cy - g.sloop.y) - Math.max(is.w, is.h) * 0.38;
      if (d < 190 && d < bd) { bd = d; best = is; }
    }
    return best;
  }
  /* nearest uncollected keg prop (fort cove or floating cluster) inside pickup reach */
  function nearbyKeg(reach) {
    var g = G_(); if (!g || !g.sloop || !window.World) return null;
    reach = reach || KEG_REACH;
    var best = null, bd = 1e9, now = Date.now();
    var list = World.islands || [];
    for (var i = 0; i < list.length; i++) {
      var is = list[i];
      if (is.kind !== 'fort') continue;
      if (Math.abs(is.cx - g.sloop.x) > is.w / 2 + reach + 40 || Math.abs(is.cy - g.sloop.y) > is.h / 2 + reach + 40) continue;
      var spots = fortSpots(is), f = fortState(is.id, now);
      for (var k = 0; k < spots.length; k++) {
        if (f.found[k]) continue;
        var d = Math.hypot(spots[k].x - g.sloop.x, spots[k].y - g.sloop.y);
        if (d <= reach && d < bd) { bd = d; best = { kind: 'fort', fort: is, index: k, x: spots[k].x, y: spots[k].y, dist: d }; }
      }
    }
    for (var s = 0; s < K.sea.length; s++) {
      var c = K.sea[s];
      if (c.kegs <= 0) continue;
      var dc = Math.hypot(c.x - g.sloop.x, c.y - g.sloop.y);
      if (dc <= reach && dc < bd) { bd = dc; best = { kind: 'sea', cluster: c, index: s, x: c.x, y: c.y, dist: dc }; }
    }
    return best;
  }
  function addKeg(n, why) {
    n = Math.max(1, n | 0);
    S.kegs = Math.min(MAX_KEGS, Math.max(0, S.kegs | 0) + n);
    saveKegs();
    if (why) toast(why + ' (' + kegFmt(S.kegs) + ' IN THE NEST)', 'gold');
    return S.kegs;
  }
  function takeKegProp(prop) {
    if (!prop) return false;
    if (prop.kind === 'fort') {
      var f = fortState(prop.fort.id, Date.now());
      if (f.found[prop.index]) return false;
      if (fortFound(f) >= FORT_KEGS) { toast('THIS FORT IS PICKED CLEAN (5/5)', 'gold'); return false; }
      f.found[prop.index] = 1;
      saveKegs();
      addKeg(1);
      toast('HIDDEN KEG FOUND AT ' + prop.fort.name + ' (' + fortFound(f) + '/' + FORT_KEGS + ')', 'gold');
      sfx('pickup');
      return true;
    }
    if (prop.kind === 'sea') {
      var c = prop.cluster;
      if (!c || c.kegs <= 0) return false;
      c.kegs--;
      addKeg(1);
      toast('FLOATING KEG HAULED (' + kegFmt(S.kegs) + ' IN THE NEST)', 'gold');
      sfx('pickup');
      return true;
    }
    return false;
  }
  function kegUp() {
    var g = G_(); if (!g) return false;
    if (g.mode !== 'sail') return false;
    var prop = nearbyKeg();
    if (prop) return takeKegProp(prop);
    var fort = fortNear();
    if (fort) {
      var f = fortState(fort.id, Date.now()), left = FORT_KEGS - fortFound(f);
      if (left <= 0) { toast("THIS FORT'S KEGS ARE SPENT (5/5) - RETURN NEXT CYCLE", 'gold'); return false; }
      toast('SEARCH THE FORT COVES FOR HIDDEN KEGS (' + fortFound(f) + '/' + FORT_KEGS + ')', 'grey');
      return false;
    }
    toast('NO HIDDEN KEG WITHIN REACH', 'grey');
    return false;
  }
  function kegPrompt() {
    var g = G_(); if (!g || g.state !== 'play' || g.mode !== 'sail') return null;
    var prop = nearbyKeg();
    if (!prop) return null;
    var lab = (window.Viewport && Viewport.hint) ? Viewport.hint('[K] HOIST THE KEG', 'HOIST THE KEG') : '[K] HOIST THE KEG';
    return { t: lab, fn: function () { takeKegProp(nearbyKeg()); }, prop: prop };
  }
  function kegLabel() { var p = kegPrompt(); return p ? p.t : null; }
  function kegs() { return Math.max(0, S.kegs | 0); }
  function takeKeg() { if (S.kegs <= 0) return false; S.kegs--; saveKegs(); return true; }
  function hold() { return S.hold; }

  /* tucked keg on other islands: island.json anchor, deterministic chance per cycle, per-island cooldown */
  function isleRoll(id, now) {
    var cyc = Math.floor((now || Date.now()) / ISLE_CD), h = (2166136261 ^ Math.imul(cyc | 0, 2654435761)) >>> 0;
    for (var i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
    return ((h >>> 8) % 100) < 58;
  }
  function islandKegReady(id, now) {
    if (!id) return false;
    now = now || Date.now();
    var st = Number(K.isles[id]) || 0;
    if (st && (now - st < ISLE_CD || Math.floor(st / ISLE_CD) === Math.floor(now / ISLE_CD))) return false;
    return isleRoll(id, now);
  }
  function islandKegTake(id) {
    if (!islandKegReady(id)) return false;
    K.isles[id] = Date.now();
    addKeg(1);
    toast('TUCKED KEG FOUND (' + kegFmt(S.kegs) + ' IN THE NEST)', 'gold');
    sfx('chest');
    return true;
  }
  /* chance-based sea clusters: drifting flotsam with 0-2 floating kegs */
  function tickSea(dt) {
    var g = G_(); if (!g || !window.World) return;
    var now = Date.now();
    for (var i = K.sea.length - 1; i >= 0; i--) {
      var c = K.sea[i], age = now - c.at;
      if (age > c.ttl || Math.hypot(c.x - g.sloop.x, c.y - g.sloop.y) > 1500) { K.sea.splice(i, 1); continue; }
      var nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
      if (!World.blocked(nx, ny, true)) { c.x = nx; c.y = ny; }
    }
    if (K.sea.length >= 2 || g.mode !== 'sail' || openingOwnsScreen()) return;
    if (now - (K.seaAt || 0) < SEA_CD) return;
    if (Math.random() > dt * 0.02) return;             /* about one roll per 50 s on average */
    var ang = Math.random() * Math.PI * 2, rad = 160 + Math.random() * 110;
    var x = g.sloop.x + Math.cos(ang) * rad, y = g.sloop.y + Math.sin(ang) * rad;
    var t = World.at(x, y);
    if (t !== World.T.DEEP && t !== World.T.SHALLOW) return;
    if (World.blocked(x, y, true)) return;
    var kegs = Math.random() < 0.65 ? (Math.random() < 0.3 ? 2 : 1) : 0;
    K.seaAt = now;
    var cur = World.currentAt ? World.currentAt(x, y) : { a: 0, m: 0 };
    K.sea.push({
      id: K.seaNext++, x: x, y: y, at: now, ttl: 95000, kegs: kegs, seed: Math.floor(Math.random() * 97),
      vx: Math.cos(cur.a) * (cur.m || 0) * 10 + Math.cos(ang + 2.1) * 3, vy: Math.sin(cur.a) * (cur.m || 0) * 10 + Math.sin(ang + 2.1) * 3
    });
    saveKegs();
  }
  function tick(dt) {
    var g = G_(); if (!g) return;
    if (g.state !== 'play') return;
    /* passive fishing while trimmed */
    if (g.mode === 'sail' && g.sloop.sail === 3 && (g.sloop.speed | 0) > 8) {
      S.timer += dt;
      var wait = 20 + (Math.random() * 10);
      if (S.timer > wait) { S.timer = 0; catchFish(); }
    } else S.timer = Math.min(S.timer, 10);
    /* storm lightning warning + detonation while carrying kegs */
    var w = g.atmoW || [], stormy = (w[0] || 0) > 0.5, fast = g.mode === 'sail' && (g.sloop.speed | 0) > 20;
    if (S.warnCd > 0) S.warnCd -= dt;
    if (S.warn > 0) {
      if (S.kegs <= 0) S.warn = 0;
      else if (stormy && fast) {
        S.warn -= dt;
        if (S.warn <= 0) {
          S.warn = 0; S.warnCd = 5;
          var lost = S.kegs;
          S.kegs = 0; saveKegs();
          g.shake = 14; S.burned = 20; g.sloop.sail = 1;
          toast("LIGHTNING HIT THE CROW'S NEST - " + kegFmt(lost) + " KEGS BLEW!", 'red');
          sfx('boom');
          var vz = window.Crew && Crew.S ? Crew.S.voyage : null;
          if (vz && vz.boss && Crew.hullDamage) Crew.hullDamage(vz.id, 40);
          else if (g) g.hullWear = Math.min(100, (g.hullWear || 0) + 40);
        }
      } else { S.warn = 0; S.warnCd = 4; toast('THE FUSES STOP SIZZLING', 'teal'); }
    } else if (S.kegs > 0 && stormy && fast && S.warnCd <= 0 && Math.random() < dt * 0.08) {
      S.warn = 2.4; toast("THE KEGS ARE SIZZLING IN THE MAST! FURL SAILS OR RUN FROM THE STORM!", 'red');
    }
    /* Storm Chaser: ride out an open-sea storm with kegs aboard (once per storm) */
    if (stormy && S.kegs > 0) {
      S.stormT = (S.stormT || 0) + dt;
      if (S.stormT >= 20 && !S.stormRode) {
        S.stormRode = true;
        if (window.Cmd && Cmd.bump) Cmd.bump('storm', 1);
        toast('STORM RIDDEN OUT WITH KEGS ABOARD', 'teal');
      }
    } else if (!stormy) { S.stormT = 0; S.stormRode = false; }
    if (S.burned > 0) S.burned -= dt;
    if (introCalm() && atSeadog(g)) endIntroCalm();
    maidenCheck(g);
    /* first approach to a fort: nudge the captain to hunt its coves for hidden kegs */
    var fn = g.mode === 'sail' ? fortNear() : null;
    if (fn) {
      if (S.fortHint !== fn.id) {
        S.fortHint = fn.id;
        var ff = fortState(fn.id, Date.now());
        if (fortFound(ff) >= FORT_KEGS) toast(fn.name + ': KEGS SPENT (5/5)', 'steel');
        else toast(fn.name + ': ' + (FORT_KEGS - fortFound(ff)) + ' KEGS HIDDEN AROUND THE FORT', 'teal');
      }
    } else S.fortHint = null;
    tickSea(dt);
  }

  /* [A] on the bottle, [K] to hoist a keg, [K] in battle fires the nest keg */
  function onKey(code) {
    var g = G_(); if (!g) return false;
    if (g.state === 'arcscroll' && (code === 'KeyZ' || code === 'Space' || code === 'KeyX' || code === 'Escape')) { close(); return true; }
    if (code === 'KeyK') {
      if (g.state === 'battle') {
        if (window.Battle && Battle.isOpen && Battle.isOpen() && Battle.kegBlast) return !!Battle.kegBlast();
        return false;
      }
      if (g.state === 'play' && g.mode === 'sail') { kegUp(); return true; }
      return false;
    }
    if (g.state !== 'play') return false;
    if ((code === 'KeyZ' || code === 'Space') && prompt()) { prompt().fn(); return true; }
    return false;
  }

  /* tap / click hotspots over visible keg props (44 CSS px minimum target, scaled to the live canvas) */
  function camScale(g) {
    var base = (window.Viewport && Viewport.mobile) ? (Viewport.zoom || 1) : 1;
    if (g.camZoomFx && g.camZoomFx !== 1) return g.camZoomFx * base;
    var z = base;
    if (g.mode === 'sail') { if (g.spyView) z *= 0.5; if (g.sailZoom) z *= g.sailZoom; }
    return z;
  }
  function hitUnits() {
    var scr = document.getElementById('screen'), vw = (window.Viewport && Viewport.w) || W;
    var r = scr ? scr.getBoundingClientRect() : null, cw = (r && r.width) ? r.width : vw;
    return Math.max(56, Math.min(96, Math.ceil(46 / Math.max(0.2, cw / vw))));
  }
  function hotspots(g) {
    var out = [];
    if (!g || g.state !== 'play' || g.mode !== 'sail' || !g.sloop || !window.World) return out;
    if (openingOwnsScreen()) return out;
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    var z = camScale(g), hu = hitUnits(), now = Date.now();
    function add(wx, wy) {
      if (!nearPoint(wx, wy, KEG_SHOW + 20)) return;
      var sx = Math.round((wx - g.cam.x) * z + vw / 2), sy = Math.round((wy - g.cam.y) * z + vh / 2);
      if (sx < -hu || sy < -hu || sx > vw + hu || sy > vh + hu) return;
      var w = Math.max(hu, Math.round(34 * z)), h = Math.max(hu, Math.round(40 * z));
      out.push({
        x: Math.round(sx - w / 2), y: Math.round(sy - h / 2), w: w, h: h,
        fn: function () {
          var gg = G_(); if (!gg || !gg.sloop) return;
          if (Math.hypot(wx - gg.sloop.x, wy - gg.sloop.y) > KEG_REACH) { toast('SAIL CLOSER TO HOIST THE KEG', 'grey'); return; }
          var p = nearbyKeg(); if (p) takeKegProp(p);
        }
      });
    }
    var list = World.islands || [];
    for (var i = 0; i < list.length; i++) {
      var is = list[i];
      if (is.kind !== 'fort') continue;
      if (!nearPoint(is.cx, is.cy, Math.max(is.w, is.h) * 0.62 + KEG_SHOW)) continue;
      var spots = fortSpots(is), f = fortState(is.id, now);
      for (var k = 0; k < spots.length; k++) {
        if (f.found[k] || !near(spots[k], KEG_SHOW)) continue;
        add(spots[k].x, spots[k].y);
      }
    }
    for (var s = 0; s < K.sea.length; s++) {
      var c = K.sea[s];
      if (c.kegs <= 0 || !near(c, KEG_SHOW + 60)) continue;
      add(c.x, c.y);
    }
    return out;
  }
  function buySloop() {
    var g = G_(); if (!g) return false;
    if (S.sloopBought) { toast('YOUR SLOOP IS ALREADY AT THE PIER', 'grey'); return false; }
    if (window.Crew && Crew.S && (Crew.S.personal | 0) < 2000) { toast('THE POUCH IS SHORT: 2,000 G', 'red'); return false; }
    if (window.Crew && Crew.S) { Crew.S.personal -= 2000; Crew.save(); }
    S.sloopBought = true; store('sloop', true);
    /* the opening cast-off is live and owns the helm: no stale prompt toast there */
    if (!(window.IslandDiorama && IslandDiorama.introState && IslandDiorama.introState())) {
      toast('SLOOP BOUGHT. SET SAIL WITH [A] AT THE HELM', 'gold');
    }
    return true;
  }
  function sloopBought() { return S.sloopBought; }
  /* the diorama opening reads the bottle itself; retire the legacy sea prop everywhere */
  function markBottleDone() {
    if (S.bottle) S.bottle.done = true;
    store('bottle', true);
  }
  /* a New Voyage replays the beach opening: clear the one-shot bottle and sloop flags */
  function resetOpening() {
    S.sloopBought = false; S.bottle = null;
    try {
      var o = JSON.parse(localStorage.getItem('kl_arc_v1') || '{}');
      o.sloop = false; o.bottle = false; o.seadog = false; o.maiden = false; o.crew = false;
      o.updatedAt = Date.now();
      localStorage.setItem('kl_arc_v1', JSON.stringify(o));
    } catch (e) { }
  }

  /* ---- first-visit keeper tips ---- */
  var TIPS = {
    shipwright: 'I FIT HULLS AND SAILS. BUY THE NEXT CLASS AND YOUR SLOOP TAKES MORE PUNISHMENT.',
    merrick: 'I BUY FISH BY THE POUND. LAND THEM AT A SEAPOST AND I PAY IN GOLD.',
    hoarder: 'I TRADE TREASURE MAPS. DIG WHERE THE X SITS AND CARRY IT BACK TO ME.',
    hunter: 'I BUY SKELETON HEADS. BOUNTIES PAY BETTER WHEN THE ORDER IS ANGRY.',
    souls: 'THE ORDER BUYS BONES AND CURSED RELICS. CLEAR A BOUNTY AND I WRITE YOUR NAME DOWN.',
    merchant: 'CARGO CONTRACTS PAY ON DELIVERY. KEEP IT DRY AND KEEP IT ON TIME.',
    tailor: 'OUTFITS AND LIVERY. DRESS THE CAPTAIN FIRST, THEN PAINT THE SAILS.',
    outfitter: 'TOOLS, INSTRUMENTS AND A SHARPER SPYGLASS. CHECK THE RACK BEFORE YOU SAIL.',
    weaponsmith: 'EDGES AND POWDER. A CUTLASS THAT BITES IS WORTH THE GOLD.',
    tavern: 'ALE, RUMOURS AND A DRY BED. REST HERE AND THE VOYAGE SAVES.',
    seadog: 'THIS CAMP IS YOURS NOW. RESTORE IT AND THE CREW COMES BACK.'
  };
  function tipLine(key) {
    var k = String(key || '').toLowerCase();
    var line = TIPS[k];
    if (!line || store('tip_' + k)) return null;
    store('tip_' + k, true);
    return line;
  }

  /* ---- maiden voyage: one beginner skiff on the first sail from Golden Sands ---- */
  var maidenFrom = null;
  function maidenCheck(g) {
    if (!g || !sloopBought() || store('maiden') || introCalm()) return;
    if (g.mode !== 'sail' || (g.sloop.speed | 0) < 20) return;
    var v = window.Crew && Crew.voyage ? Crew.voyage() : null;
    if (!v || v.status !== 'sailing' || v.encounter) return;
    if (!maidenFrom) maidenFrom = { x: g.sloop.x, y: g.sloop.y };
    if (Math.hypot(g.sloop.x - maidenFrom.x, g.sloop.y - maidenFrom.y) < 520) return;
    store('maiden', true);
    v.encounter = { at: Date.now() + 1200, type: 'skelly_sloop', cleared: false, maiden: true };
    toast('A ROVING MARAUDER SKIFF! AIM WITH THE CANNONS, TRIM YOUR SAILS, PATCH THE HULL', 'red');
  }

  /* ---------------------------------------------------------------- crow's nest keg load + deck overlay art */
  /* Painted crow's nest anchors inside the 192x144 hull master cell (pivot 96,130): [mast centre x, nest rim top y].
     Measured from the hull rasters so the keg rack lands on the ship's own basket for every hull class. */
  var NEST_ANCHOR = {
    sloop: [98, 40], brigantine: [114, 39], galleon: [107.5, 27],
    'skeleton-sloop': [98, 40], 'skeleton-galleon': [109, 26], ghost: [107, 25]
  };
  var RACK_W = 38, RACK_H = 28, RACK_BASE = 26;   /* RACK_BASE: local y of the saddle that rests on the nest rim */
  /* A nest load of kegs: barrels lashed on their sides across small wooden legs that stand on a
     lashing saddle rail. The bottom row holds up to three legs-standing kegs; a fourth and fifth keg
     nest on top. One baked sprite per load (1..5) and fuse frame. */
  function rackArt(count, frame) {
    count = Math.max(1, Math.min(5, count | 0));
    return spr('kegrack' + count + '_' + frame, RACK_W, RACK_H, function (g) {
      var wd = rampOf('#8a5a30'), wx = rampOf('#a8763a');
      var bases = ['#9a2414', '#7a1a12', '#b0301c'];
      var bottom = count === 1 ? [19] : count === 2 ? [14, 24] : [9, 19, 29];
      var top = count === 4 ? [19] : count === 5 ? [14, 24] : [];
      var x0 = bottom[0] - 6, x1 = bottom[bottom.length - 1] + 6;
      /* saddle rail lashed across the painted nest rim */
      R(g, BK, x0 - 1, 24, x1 - x0 + 3, 4);
      R(g, wd.m, x0, 25, x1 - x0 + 1, 2); R(g, wd.h, x0 + 1, 25, x1 - x0 - 1, 1); R(g, wd.d, x0, 27, x1 - x0 + 1, 1);
      for (var lx = x0 + 3; lx < x1 - 2; lx += 10) { R(g, '#d8c49a', lx, 24, 3, 4); R(g, '#8a7448', lx + 2, 24, 1, 4); }
      function keg(cx, cy, vi, fuse) {
        var rd = rampOf(bases[vi % 3]), x = cx - 4;
        /* barrel body lying on its side: 9 wide, 8 tall, lit from the top-left */
        for (var j = 0; j < 8; j++) {
          var i0 = (j === 0 || j === 7) ? 1 : 0, i1 = (j === 0 || j === 7) ? 7 : 8;
          for (var i = i0; i <= i1; i++) {
            var col = j === 0 ? (i < 4 ? rd.h : rd.l) : j <= 2 ? (i < 5 ? rd.l : rd.m) : j <= 4 ? (i < 4 ? rd.m : rd.s) : (i < 5 ? rd.s : rd.d);
            if (i === 1 || i === 6) col = j === 1 ? '#8f96a3' : '#4c5261';                 /* iron hoops, lit on the top row */
            if (i === 8) col = (j === 3 || j === 4) ? '#d4a84f' : wx.m;                    /* end cap with brass bung */
            P(g, col, x + i, cy + j);
          }
        }
        R(g, BK, x + 1, cy - 1, 7, 1); R(g, BK, x + 1, cy + 8, 7, 1); R(g, BK, x - 1, cy + 1, 1, 6);
        R(g, rd.d, x + 4, cy + 1, 1, 6);                                                    /* stave seam */
        P(g, '#fff3b0', x + 3, cy + 4); P(g, '#fff3b0', x + 4, cy + 4);                    /* bone paint mark */
        if (fuse) { P(g, '#fff275', x + 8, cy - 2); P(g, '#ffba08', x + 9, cy - 3); P(g, '#ff7a1a', x + 9, cy - 1); }
        else { P(g, '#d8c49a', x + 8, cy - 1); P(g, '#8a7448', x + 9, cy - 2); }
      }
      /* top row first: the upper kegs settle between the bottom row */
      for (var ti = 0; ti < top.length; ti++) keg(top[ti], 3, ti + 1, frame === 1 && ti === top.length - 1);
      /* bottom row: small wooden trestle legs under each barrel, standing on the saddle rail */
      for (var bi = 0; bi < bottom.length; bi++) {
        var cx = bottom[bi];
        R(g, BK, cx - 4, 19, 3, 6); R(g, wd.m, cx - 3, 21, 1, 3); P(g, wd.h, cx - 3, 21);
        R(g, BK, cx + 2, 19, 3, 6); R(g, wd.m, cx + 3, 21, 1, 3); P(g, wd.h, cx + 3, 21);
        keg(cx, 12, bi, frame === 1 && top.length === 0 && bi === bottom.length - 1);
      }
    });
  }
  function kegArt(variant, fuse) {
    var v = variant % 3;
    return spr('keg' + v + '_' + fuse, 18, 24, function (g) {
      var base = ['#9a2414', '#7a1a12', '#b0301c'][v];
      var rd = rampOf(base), wd = rampOf('#7a5028'), ir = rampOf('#6e6e7a');
      /* staves: bulging barrel silhouette */
      for (var j = 0; j < 15; j++) {
        var half = 6 + Math.round(Math.sin((j + 1) / 16 * Math.PI) * 2.2);
        for (var i = -half; i <= half; i++) {
          var u = (i + half) / (half * 2), sh = (1 - u) * 0.52 + (1 - j / 14) * 0.36, col;
          if (sh > 0.66) col = rd.l; else if (sh > 0.42) col = rd.m; else if (sh > 0.2) col = rd.s; else col = rd.d;
          if (i === -half + 1) col = rd.h;
          P(g, col, 9 + i, 7 + j);
        }
      }
      /* wooden stave seams */
      for (var s = -3; s <= 3; s += 3) { R(g, rd.d, 9 + s, 8, 1, 13); P(g, rd.s, 9 + s + 1, 9); }
      /* iron hoops */
      [-5, 5].forEach(function (hy) { R(g, ir.d, 2, 10 + hy, 15, 2); R(g, ir.m, 3, 10 + hy, 13, 1); P(g, ir.h, 4, 10 + hy); });
      /* wooden lid and bung */
      R(g, BK, 3, 4, 13, 4); shadeBox(g, 4, 5, 11, 3, wd); R(g, '#d4a84f', 8, 6, 3, 2); P(g, '#fff3b0', 8, 6);
      /* fuse with spark on alternate frame */
      R(g, '#d8c49a', 11, 2, 2, 3); P(g, '#8a7448', 13, 2);
      if (fuse) { P(g, '#fff275', 14, 1); P(g, '#ffba08', 15, 0); P(g, '#fffbe0', 13, 0); P(g, '#ff7a1a', 16, 1); }
      else { P(g, '#d8c49a', 14, 2); P(g, '#8a7448', 15, 1); }
      /* red paint mark */
      R(g, '#fff3b0', 7, 13, 4, 2); P(g, '#fffbe0', 7, 13);
    });
  }
  function rodArt() {
    return spr('trailrod', 10, 22, function (g) {
      var wd = rampOf('#8a5a30'), ir = rampOf('#5a5a66'), gd = rampOf('#c9a227');
      R(g, BK, 3, 2, 3, 18); R(g, wd.m, 4, 3, 2, 16); R(g, wd.h, 4, 3, 1, 12); R(g, wd.d, 5, 5, 1, 14);
      shadeBox(g, 1, 3, 6, 6, ir); R(g, gd.m, 3, 5, 2, 2); P(g, gd.h, 3, 5);
      R(g, gd.d, 2, 12, 5, 2); R(g, gd.m, 2, 12, 4, 1);
      P(g, '#e8f4d8', 4, 1); R(g, '#d8c49a', 3, 19, 3, 2);
    });
  }
  function bobberArt(f) {
    return spr('bob' + f, 12, 14, function (g) {
      shadeEll(g, 6, 6, 4, 4, rampOf('#c2351a'));
      R(g, '#f4ecd8', 2, 7, 9, 3); R(g, '#fffbe0', 3, 7, 5, 1); R(g, '#b0a488', 2, 9, 9, 1);
      P(g, '#fffbe0', 4, 3); P(g, '#14100c', 6, 1); P(g, '#14100c', 6, 0);
      P(g, '#e8ffff', 9 + f, 11); P(g, '#9fd8e6', 10 - f, 12);
    });
  }
  /* Crow's nest keg load for any deck view. o = { spec, x, y, scale, drew, fallback, maxX }:
     drew: the 3/4 raster ship was drawn at (x,y,scale), so the load rides the ship's own painted nest;
     fallback: the first-person Px backdrop drew its mast nest at (240, 66). */
  function nest(ctx, G, o) {
    var g = G_() || G; if (!g) return;
    o = o || {};
    var t = g.time || 0, total = Math.max(0, S.kegs | 0);
    var nx, ny, k;
    if (o.drew) {
      var hull = (window.ShipRaster && ShipRaster.hullForSpec) ? ShipRaster.hullForSpec(o.spec) : 'sloop';
      var a = NEST_ANCHOR[hull] || NEST_ANCHOR.sloop;
      nx = o.x + (a[0] - 96) * o.scale;
      ny = o.y + (a[1] - 130) * o.scale;
      k = Math.max(1, Math.min(2, Math.round(o.scale || 1)));
    } else if (o.fallback) { nx = 240; ny = 66; k = 1; }
    else return;
    if (total <= 0) return;
    var shown = Math.min(total, 5);
    ctx.drawImage(rackArt(shown, Math.floor(t * 3) % 2), Math.round(nx - (RACK_W / 2) * k), Math.round(ny - RACK_BASE * k), RACK_W * k, RACK_H * k);
    var lbl = kegFmt(total) + ' KEG' + (total === 1 ? '' : 'S'), tw = Art.textWidth(lbl);
    var maxX = o.maxX || 476;
    var lx = Math.min(maxX - tw - 12, Math.round(nx + 20 * k + 4)), ly = Math.round(ny - 13 * k);
    Art.panel(ctx, lx, ly, tw + 10, 13, 'hud');
    Art.text(ctx, lbl, lx + 5, ly + 3, { color: 'brass', shadow: 'dark' });
  }
  function deck(ctx, G, o) {
    var g = G_() || G; if (!g) return;
    nest(ctx, g, o || { drew: true, spec: (window.Cosmetics && Cosmetics.shipSpec) ? Cosmetics.shipSpec() : null, x: 240, y: 216, scale: 1.08, maxX: 476 });
    /* trailing fishing line and float when trimmed sails are set (legacy deck view only) */
    if ((!o || o.line !== false) && g.sloop && g.sloop.sail === 3) {
      var rx = 300, ry = 268;
      ctx.drawImage(rodArt(), rx - 4, ry - 22);
      /* sagging line from the rod tip to the float */
      var wob = Math.round(Math.sin(t * 3) * 2), bx = rx + 23, by = ry - 28 + wob;
      for (var l = 0; l <= 16; l++) {
        var u = l / 16, lx = rx + 2 + (bx - rx - 2) * u, ly = ry - 21 + (by - ry + 21) * u + Math.sin(u * Math.PI) * 4;
        P(ctx, l % 3 === 2 ? '#9fd8e6' : '#e8f4ff', lx, ly);
      }
      /* dithered wake under the float */
      dith(ctx, 'rgba(202,240,248,.35)', bx - 6, by + 4, 13, 4, 0);
      dith(ctx, 'rgba(202,240,248,.20)', bx - 9, by + 6, 19, 3, 1);
      ctx.drawImage(bobberArt(Math.floor(t * 5) & 1), bx - 6, by - 6);
      if (Math.sin(t * 1.3) > 0.6) { P(ctx, '#e8ffff', bx + 9, by + 2); P(ctx, '#9fd8e6', bx + 12, by + 1); P(ctx, '#e8ffff', bx - 11, by + 3); }
    }
  }

  /* ---------------------------------------------------------------- install */
  function install() {
    window.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
      if (window.Game && Game.modalOpen && Game.modalOpen()) return;
      if (e.repeat) return;
      if (onKey(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    var realBegin = begin;
    /* new games call this from game.js */
    window.Arc = {
      begin: realBegin, tick: tick, drawWorld: drawWorld, drawScroll: drawScroll, prompt: prompt,
      close: close, sailName: sailName, kegUp: kegUp, kegs: kegs, hold: hold, buySloop: buySloop,
      sloopBought: sloopBought, markBottleDone: markBottleDone, resetOpening: resetOpening, introCalm: introCalm, atSeadog: atSeadog, note: function () { return BOTTLE.slice(); },
      exportSave: exportSave, importSave: importSave, mergeSave: mergeSave, resetLocal: resetLocal,
      deck: deck, nest: nest, catchFish: catchFish, fortNear: fortNear, takeKeg: takeKeg,
      addKeg: addKeg, kegPrompt: kegPrompt, kegLabel: kegLabel, kegFmt: kegFmt, hotspots: hotspots,
      islandKegReady: islandKegReady, islandKegTake: islandKegTake, fortSpots: fortSpots,
      tipLine: tipLine,
      bottlePos: function () { return S.bottle; },
      state: function () { return S; },
      debug: function () { return { K: K, S: S, fortSpots: fortSpots, fortState: fortState, nearbyKeg: nearbyKeg, tick: tick }; }
    };
  }
  install();
})();
