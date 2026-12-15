/* minigame-shell.js — shared GBA minigame shell for the Pass 1 Island & Loot suite.
   One 480x320 buffer, imageSmoothingEnabled=false, 1 px #14100d outlines, 4-tone dithered
   ramps, 1-2 px contact shadows, no raw primitive boxes for props (atlas + baked sprites).
   Entrance/exit wipes, 30-50 ms hit-stop, quantized 1-2 px shake, pooled pixel particles,
   and tap / swipe / hold with 56 buffer px (>=44 CSS px) touch targets. */
(function () {
  'use strict';

  var W = 480, H = 320;
  var OUT = '#14100d';
  var V = { x: 20, y: 50, w: 440, h: 224 };          /* playfield */
  var TITLE = { x: 20, y: 18, w: 440, h: 28 };
  var FOOT = { x: 20, y: 278, w: 440, h: 24 };
  var BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  /* ---------------------------------------------------------------- pixels */
  function cv(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    return c;
  }
  function gc(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }
  function R(g, col, x, y, w, h) {
    if (!col || w <= 0 || h <= 0) return;
    g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function PX(g, col, x, y) { R(g, col, x, y, 1, 1); }
  function mix(a, b, t) {
    function h2(s) { return parseInt(s.slice(1), 16); }
    var A = h2(a), B = h2(b);
    var r = Math.round(((A >> 16) & 255) + (((B >> 16) & 255) - ((A >> 16) & 255)) * t);
    var gg = Math.round(((A >> 8) & 255) + (((B >> 8) & 255) - ((A >> 8) & 255)) * t);
    var bl = Math.round((A & 255) + ((B & 255) - (A & 255)) * t);
    return '#' + ((1 << 24) + (r << 16) + (gg << 8) + bl).toString(16).slice(1);
  }
  /* hue shifted 4-tone ramp: shadow -> base -> midtone -> specular */
  function ramp(base) {
    return {
      d: mix(base, '#1a0f08', 0.52), b: base,
      m: mix(base, '#fff6d8', 0.24), h: mix(base, '#ffffff', 0.62)
    };
  }
  function dith(g, col, x, y, w, h, lvl) {
    g.fillStyle = col;
    x = Math.round(x); y = Math.round(y);
    var lv = lvl === undefined ? 8 : lvl;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (BAYER[(y + j) & 3][(x + i) & 3] < lv) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function checker(g, col, x, y, w, h, ph) {
    g.fillStyle = col;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (((i + j + (ph || 0)) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
    }
  }
  function line(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    th = th || 1;
    for (;;) {
      R(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  function ring(g, cx, cy, rOut, rIn, col) {
    for (var y = -rOut; y <= rOut; y++) {
      var t = rOut * rOut - y * y; if (t < 0) continue;
      var w = Math.sqrt(t), ti = rIn * rIn - y * y, wi = ti > 0 ? Math.sqrt(ti) : 0;
      if (wi > 0) {
        R(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1);
        R(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1);
      } else R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  function disc(g, cx, cy, r, col) {
    for (var y = -r; y <= r; y++) {
      var t = r * r - y * y; if (t < 0) continue;
      var w = Math.sqrt(t);
      R(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1);
    }
  }
  /* a round dithered halo: no square edges around lights and glows */
  function dithDisc(g, col, cx, cy, r, lvl) {
    g.fillStyle = col;
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue;
      if (BAYER[(cy + y) & 3][(cx + x) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  function outlined(w, h, fn) {
    var inner = cv(w, h); fn(gc(inner), w, h);
    var sil = cv(w, h), s = gc(sil);
    s.drawImage(inner, 0, 0);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = OUT; s.fillRect(0, 0, w, h);
    var out = cv(w, h), o = gc(out);
    var d = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (var i = 0; i < d.length; i++) o.drawImage(sil, d[i][0], d[i][1]);
    o.drawImage(inner, 0, 0);
    return out;
  }
  function rnd(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------------------------------------------------------------- atlas */
  var ATLAS = { img: null, ready: false, ok: false };
  var CELL = 32;
  var SPR = {
    shovel: 0, shovel_strike: 1, soil_pile: 2, sand_pile: 3, ash_pile: 4, frost_pile: 5,
    rope_coil: 6, lantern: 7,
    strata_sand: 8, strata_soil: 9, strata_ash: 10, strata_frost: 11,
    strata_stone: 12, strata_basalt: 13, strata_peat: 14, strata_ice: 15,
    chest_wood: 16, chest_captain: 17, chest_cursed: 18, chest_legend: 19,
    chest_wood_open: 20, chest_captain_open: 21, chest_cursed_open: 22, chest_legend_open: 23,
    pin_brass: 24, pin_spring: 25, pick: 26, keyhole: 27,
    tumbler_plate: 28, shear_plate: 29, lock_broken: 30, padlock: 31,
    rune_sun: 32, rune_moon: 33, rune_star: 34, rune_wave: 35,
    constellation: 36, ring_stone: 37, ring_notch: 38, vault_door: 39,
    slash_arc: 40, slash_hit: 41, parry_spark: 42, glint: 43,
    cue_fire: 44, cue_frost: 45, cue_shadow: 46, cue_gilded: 47,
    note_blue: 48, note_red: 49, note_green: 50,
    concertina: 51, hourglass: 52, shanty_book: 53, dust: 54, bone_pile: 55
  };
  function loadAtlas() {
    var im = new Image();
    im.onload = function () { ATLAS.ready = true; ATLAS.ok = im.width >= 256 && im.height >= 256; };
    im.onerror = function () { ATLAS.ready = true; ATLAS.ok = false; };
    im.src = 'assets/minigames.png';
    ATLAS.img = im;
  }
  function cell(name) { return SPR[name] === undefined ? -1 : SPR[name]; }
  function spr(g, name, x, y, scale) {
    var i = cell(name);
    if (i < 0 || !ATLAS.ok) return false;
    var col = i % 8, row = Math.floor(i / 8);
    var s = scale || 1;
    g.drawImage(ATLAS.img, col * CELL, row * CELL, CELL, CELL,
      Math.round(x), Math.round(y), CELL * s, CELL * s);
    return true;
  }
  function atlasReady() { return ATLAS.ready; }

  /* ---------------------------------------------------------------- themes */
  var THEME = {
    shore: {
      sky: ['#1a3f6b', '#26598a', '#3d84b4', '#79c2d0'], sea: '#2f83ad',
      cap: '#5f8f3a', capHi: '#8fbf5a', earth: '#0d0b09',
      layers: ['strata_sand', 'strata_soil', 'strata_stone'],
      names: ['SAND', 'PACKED SOIL', 'OLD STONE'], dust: '#d9b26a', ztone: '#f9c74f'
    },
    ancient: {
      sky: ['#1b2a4a', '#2b4470', '#47688f', '#7fa6b8'], sea: '#26506a',
      cap: '#3f6b2f', capHi: '#6f9a4a', earth: '#0b0a09',
      layers: ['strata_soil', 'strata_peat', 'strata_stone'],
      names: ['LOAM', 'BLACK PEAT', 'RUIN STONE'], dust: '#8a6a3a', ztone: '#8fe8d8'
    },
    wilds: {
      sky: ['#173a2c', '#245a3f', '#3f7f54', '#8fc48a'], sea: '#2a6b5a',
      cap: '#3d6b2a', capHi: '#77a84a', earth: '#0a0b08',
      layers: ['strata_peat', 'strata_soil', 'strata_basalt'],
      names: ['PEAT', 'RED SOIL', 'BLACK ROCK'], dust: '#6b4a2e', ztone: '#c8f08a'
    },
    roar: {
      sky: ['#1a0d12', '#3a161a', '#7a2a1e', '#c2562a'], sea: '#5a2a22',
      cap: '#3a1c14', capHi: '#7a3a1e', earth: '#0c0908',
      layers: ['strata_ash', 'strata_basalt', 'strata_stone'],
      names: ['ASH', 'BASALT', 'BURNT STONE'], dust: '#6a5a56', ztone: '#ff9e00'
    },
    frost: {
      sky: ['#16283a', '#244458', '#4a7f94', '#9fd0de'], sea: '#2f6f8a',
      cap: '#cfe4ee', capHi: '#f4fbff', earth: '#0a0d10',
      layers: ['strata_frost', 'strata_ice', 'strata_basalt'],
      names: ['PACKED SNOW', 'GLACIER ICE', 'BLACK ROCK'], dust: '#e8f4ff', ztone: '#9ffcff'
    }
  };
  function themeOf(region) { return THEME[region] || THEME.shore; }

  /* ---------------------------------------------------------------- state */
  var S = {
    open: false, kind: 'dig', phase: 'closed', t: 0, stop: 0, shake: 0,
    wipe: 0, wipeIn: true, name: '', sub: '', tier: 0, region: 'shore',
    reward: 0, paid: 0, curse: null, variant: 'gilded', lord: false,
    misses: 0, hit: false, msg: '', aims: [], parts: [], resultCp: null, flash: 0,
    d: null, v: null, l: null, u: null, press: null
  };
  var onWin = null, onLose = null, onClose = null;

  function sfx(n) { try { Chiptune.sfx(n); } catch (e) { } }
  function text(ctx, s, x, y, o) { if (window.Art) Art.text(ctx, s, x, y, o || {}); }
  function panel(ctx, x, y, w, h, k) { if (window.Art) Art.panel(ctx, x, y, w, h, k || 'wood'); }

  /* 1-2 px quantized shake plus 30-50 ms hit-stop, counted in 60 Hz frames so a
     slow frame can never swallow the whole freeze */
  function punch(px, ms) {
    S.shake = Math.max(S.shake, px | 0);
    S.stop = Math.max(S.stop, Math.max(1, Math.min(3, Math.round((ms || 40) / 16.7))));
  }

  /* pooled pixel particles: 1-2 px flat bits with gravity */
  function emit(x, y, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      if (S.parts.length > 150) S.parts.splice(0, S.parts.length - 150);
      var a = (o.angle === undefined ? Math.random() * Math.PI * 2 : o.angle + (Math.random() - 0.5) * (o.spread || 1.4));
      var sp = (o.speed || 40) * (0.45 + Math.random());
      S.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        g: o.g === undefined ? 180 : o.g, l: (o.life || 0.5) * (0.7 + Math.random() * 0.6),
        m: 0, c: o.cols ? o.cols[(Math.random() * o.cols.length) | 0] : '#d9b26a',
        s: o.big ? 2 : 1
      });
      S.parts[S.parts.length - 1].m = S.parts[S.parts.length - 1].l;
    }
  }

  var REGION_KEYS = { shore: 1, ancient: 1, wilds: 1, roar: 1, frost: 1 };

  function open(opts) {
    opts = opts || {};
    S.open = true; S.phase = 'in'; S.t = 0; S.stop = 0; S.shake = 0;
    S.wipe = 0; S.wipeIn = true;
    S.kind = opts.kind === 'lock' ? 'lock' : opts.kind === 'vault' ? 'vault' : opts.kind === 'duel' ? 'duel' : 'dig';
    S.name = opts.name || 'ISLAND CHALLENGE';
    S.tier = clamp(opts.tier | 0, 0, 4);
    S.region = REGION_KEYS[opts.region] ? opts.region : 'shore';
    S.reward = opts.reward || 60;
    S.paid = 0;
    S.curse = opts.curse || null;
    S.riddle = opts.riddle || '';
    S.variant = opts.variant || 'gilded';
    S.lord = !!opts.lord || S.tier >= 3;
    S.misses = 0; S.hit = false; S.msg = ''; S.aims = []; S.parts = []; S.trace = []; S.flash = 0;
    S.d = null; S.v = null; S.l = null; S.u = null; S.press = null; S.resultCp = null;
    onWin = opts.onWin || null; onLose = opts.onLose || null; onClose = opts.onClose || null;
    if (S.kind === 'dig') openDig();
    else if (S.kind === 'vault') openVault();
    else if (S.kind === 'lock') openLock();
    else openDuel();
  }
  function close() {
    S.open = false; S.phase = 'closed'; S.aims = []; S.parts = [];
    S.d = null; S.v = null; S.l = null; S.u = null;
  }
  function finishWin() {
    if (S.phase === 'done' || S.phase === 'out') return;
    S.phase = 'done'; S.hit = true;
    /* 45 ms hit-stop, 2 px shake, a 2-frame gold flash across the field, then the reward burst */
    punch(2, 45); S.flash = 0.2;
    emit(V.x + V.w / 2, V.y + 96, 34, { cols: ['#f9c74f', '#fff6d8', '#ffe08a'], speed: 90, up: 40, g: 120, life: 0.9, big: true });
    var paid = 0;
    if (onWin) { try { paid = onWin(S); } catch (e) { } }
    S.paid = paid || S.reward;
  }
  function finishLose() {
    if (S.phase === 'done' || S.phase === 'out') return;
    S.phase = 'done'; S.hit = false;
    punch(2, 45);
    emit(V.x + V.w / 2, V.y + 120, 14, { cols: ['#6b4a2e', '#14100d', '#8a9299'], speed: 55, up: 16, g: 180, life: 0.6 });
    if (onLose) { try { onLose(S); } catch (e) { } }
  }
  function dismiss() {
    if (S.phase === 'done') { S.phase = 'out'; S.t = 0; S.wipe = 0; S.wipeIn = false; sfx('ui'); }
  }

  /* ---------------------------------------------------------------- shell */
  function bezel(ctx) {
    var t = S.t;
    /* a dithered wash over the chart, never a flat black plate */
    ctx.globalAlpha = 1;
    dith(ctx, '#07090c', 0, 0, W, H, 14);
    dith(ctx, '#0a0f14', 0, 0, W, H, 7);

    R(ctx, OUT, 5, 5, W - 10, H - 10);
    R(ctx, '#2a2118', 7, 7, W - 14, H - 14);
    R(ctx, '#3b2a1c', 9, 9, W - 18, H - 18);
    var wood = ramp('#4a3020');
    for (var x = 11; x < W - 11; x += 7) {
      R(ctx, (x / 7 | 0) % 3 === 0 ? wood.m : wood.b, x, 10, 5, H - 20);
    }
    dith(ctx, wood.d, 10, 10, W - 20, H - 20, 3);
    R(ctx, OUT, 13, 13, W - 26, H - 26);
    R(ctx, '#1b1410', 14, 14, W - 28, H - 28);
    /* brass keylines */
    R(ctx, '#8a6a22', 16, 16, W - 32, 1); R(ctx, '#c9a227', 16, 17, W - 32, 1);
    R(ctx, '#8a6a22', 16, H - 17, W - 32, 1); R(ctx, '#c9a227', 16, H - 18, W - 32, 1);
    /* rivets */
    [[15, 15], [W - 18, 15], [15, H - 18], [W - 18, H - 18]].forEach(function (p) {
      R(ctx, OUT, p[0], p[1], 4, 4);
      R(ctx, '#6c757d', p[0] + 1, p[1] + 1, 2, 2);
      PX(ctx, '#c9d6da', p[0] + 1, p[1] + 1);
    });

    /* title plate */
    R(ctx, OUT, TITLE.x - 1, TITLE.y - 1, TITLE.w + 2, TITLE.h + 2);
    R(ctx, '#120d0b', TITLE.x, TITLE.y, TITLE.w, TITLE.h);
    R(ctx, '#1e1712', TITLE.x + 1, TITLE.y + 1, TITLE.w - 2, TITLE.h - 2);
    dith(ctx, '#2b2118', TITLE.x + 2, TITLE.y + 2, TITLE.w - 4, TITLE.h - 4, 5);
    R(ctx, '#8a6a22', TITLE.x + 2, TITLE.y + TITLE.h - 2, TITLE.w - 4, 1);

    /* footer plate */
    R(ctx, OUT, FOOT.x - 1, FOOT.y - 1, FOOT.w + 2, FOOT.h + 2);
    R(ctx, '#120d0b', FOOT.x, FOOT.y, FOOT.w, FOOT.h);
    dith(ctx, '#1e1712', FOOT.x + 1, FOOT.y + 1, FOOT.w - 2, FOOT.h - 2, 6);
    R(ctx, '#8a6a22', FOOT.x + 2, FOOT.y + 1, FOOT.w - 4, 1);

    /* playfield backing and inner shadow */
    R(ctx, OUT, V.x - 1, V.y - 1, V.w + 2, V.h + 2);
    R(ctx, '#0b0f13', V.x, V.y, V.w, V.h);
    return t;
  }
  function innerShadow(ctx) {
    dith(ctx, '#000000', V.x, V.y, V.w, 3, 8);
    dith(ctx, '#000000', V.x, V.y + V.h - 3, V.w, 3, 8);
    dith(ctx, '#000000', V.x, V.y, 3, V.h, 8);
    dith(ctx, '#000000', V.x + V.w - 3, V.y, 3, V.h, 8);
  }
  function wipeMask(ctx) {
    if (S.phase === 'closed') return;
    var p = clamp(S.wipe, 0, 1);
    if (p >= 1 && S.phase === 'play') return;
    var k = Math.round(p * 12) / 12;             /* stepped, GBA wipe */
    var edge = V.x + Math.round(V.w * k);
    if (k < 1) {
      R(ctx, '#0b0f13', S.wipeIn ? edge : V.x, V.y, S.wipeIn ? V.x + V.w - edge : edge - V.x, V.h);
      if (S.wipeIn) dith(ctx, '#1b2937', edge, V.y, 4, V.h, 10);
      else dith(ctx, '#1b2937', edge - 4, V.y, 4, V.h, 10);
      R(ctx, '#c9a227', S.wipeIn ? edge : edge - 1, V.y, 1, V.h);
    }
  }
  function titleStrip(ctx) {
    text(ctx, S.name.length > 46 ? S.name.slice(0, 45) + '.' : S.name, 240, TITLE.y + 7,
      { color: 'gold', align: 'center', shadow: 'dark' });
    var tag = (S.kind === 'dig' ? 'DIG THE MARK' : S.kind === 'vault' ? 'RIDDLE VAULT' :
      S.kind === 'lock' ? (S.curse ? 'CURSED CHEST' : 'PIN TUMBLER') : 'CAPTAIN DUEL');
    text(ctx, tag, 240, TITLE.y + 17, { color: 'teal', align: 'center', shadow: 'dark' });
    text(ctx, '[B] LEAVE', TITLE.x + 6, TITLE.y + 7, { color: 'grey', shadow: 'dark' });
    var rk = S.region.toUpperCase();
    text(ctx, rk, TITLE.x + TITLE.w - 6, TITLE.y + 7, { color: 'brown', align: 'right', shadow: 'dark' });
  }
  function footerStrip(ctx) {
    var hint = '';
    if (S.phase === 'done') hint = 'TAP TO CLOSE';
    else if (S.kind === 'dig') hint = 'TAP WHEN THE MARKER CROSSES THE GOLD SWEET SPOT';
    else if (S.kind === 'vault') hint = 'TAP A STONE RING TO TURN IT. SET EVERY RUNE NORTH.';
    else if (S.kind === 'lock') hint = S.l && S.l.stage === 'shanty' ? 'TAP THE LANE AS THE NOTE CROSSES THE LINE' : 'TAP WHEN THE PIN REACHES THE GOLD SHEAR LINE';
    else hint = (S.u && S.u.atk === 'overhead' && (S.u.phase === 'windup' || S.u.phase === 'window'))
      ? 'RED OVERHEAD: SWIPE LEFT OR RIGHT TO DODGE' : 'TAP IN THE GOLD WINDOW TO PARRY, THEN STRIKE';
    text(ctx, hint, 240, FOOT.y + 8, { color: S.phase === 'done' ? 'gold' : 'teal', align: 'center', shadow: 'dark' });
  }

  /* ---------------------------------------------------------------- DIG */
  function openDig() {
    var th = themeOf(S.region);
    var zones = [0.5, 0.34, 0.66];
    S.d = {
      depth: 0, need: 3, shift: 0, strikes: 3, marker: 0.12, dir: 1,
      zone: clamp(0.17 - S.tier * 0.008, 0.105, 0.17), center: 0.5,
      speed: 0.78 + S.tier * 0.1, swing: 0, dust: 0, shown: 0, tier: S.tier,
      theme: th, chest: S.tier >= 3 ? 'chest_legend' : S.tier >= 2 ? 'chest_captain' : 'chest_wood',
      empty: 0
    };
    S.d.centers = zones;
    if (S.curse) S.d.chest = 'chest_cursed';
  }
  function digTap() {
    var d = S.d; if (!d) return;
    d.t = 0;
    if (Math.abs(d.marker - d.center) < d.zone) {
      d.depth++; d.swing = 0.2; d.dust = 0.4;
      /* the sweet spot walks along the bar on every strike */
      d.center = d.centers[d.depth] || 0.5;
      d.speed = Math.min(1.25, d.speed + 0.06);
      d.marker = 0.12; d.dir = 1;
      punch(2, 34); sfx('dig');
      var th = themeOf(S.region);
      var pal = d.depth >= 3 ? ['#f9c74f', th.dust, '#fff6d8'] : [th.dust, mix(th.dust, '#14100d', 0.4), th.ztone];
      emit(240, V.y + 132, 12, { cols: pal, speed: 70, up: 54, g: 220, life: 0.55, big: true });
      if (d.depth >= 3) {
        d.swing = 0;
        sfx('clunk'); punch(2, 50);
        emit(240, V.y + 168, 10, { cols: ['#fff6d8', '#f9c74f', '#c9d6da'], speed: 90, up: 20, g: 90, life: 0.6 });
        setTimeout(function () { finishWin(); }, 380);
        d.shown = 3;
      } else d.shown = d.depth;
    } else {
      d.strikes--; d.swing = 0.14; d.marker = 0.12; d.dir = 1;
      S.misses++;
      punch(1, 30); sfx('error');
      emit(240, V.y + 150, 8, { cols: ['#6b4a2e', '#14100d'], speed: 40, up: 20, g: 180, life: 0.4 });
      if (d.strikes <= 0) setTimeout(function () { finishLose(); }, 180);
    }
  }
  function digDraw(ctx) {
    var d = S.d, th = d.theme, g = ctx;
    var surface = V.y + 40;
    /* sky */
    for (var i = 0; i < 4; i++) R(g, th.sky[i], V.x, V.y + i * 10, V.w, 11);
    for (var b = 1; b < 4; b++) checker(g, th.sky[b], V.x, V.y + b * 10 - 1, V.w, 2, b & 1);
    dith(g, th.sky[3], V.x, V.y + 34, V.w, 8, 6);
    /* sun and two soft clouds */
    disc(g, V.x + 70, V.y + 14, 7, mix(th.ztone, '#ffffff', 0.35));
    dith(g, mix(th.ztone, '#ffffff', 0.2), V.x + 60, V.y + 6, 22, 18, 4);
    [[V.x + 300, V.y + 12, 26], [V.x + 200, V.y + 6, 16]].forEach(function (c) {
      disc(g, c[0], c[1] + 3, 6, '#cfe0e8'); disc(g, c[0] + 8, c[1] + 1, 8, '#e8f4f8');
      disc(g, c[0] + 18, c[1] + 4, 5, '#cfe0e8');
      R(g, '#e8f4f8', c[0] - 6, c[1] + 4, 26, 3);
      dith(g, '#9fb8c4', c[0] - 6, c[1] + 7, 26, 2, 7);
    });
    /* horizon isle */
    for (var ix = 0; ix < 60; ix++) {
      var ih = 4 + Math.round(Math.sin(ix * 0.13) * 3 + Math.sin(ix * 0.37) * 2);
      R(g, '#2b4f63', V.x + 130 + ix, surface - ih, 1, ih);
    }
    dith(g, '#9fd8e6', V.x + 130, surface - 1, 60, 2, 6);
    /* cut earth wall: dithered dirt with timber supports, no flat plates */
        R(g, th.earth, V.x, surface, V.w, V.y + V.h - surface);
    dith(g, mix(th.earth, '#8a6a3a', 0.5), V.x, surface, V.w, V.y + V.h - surface, 7);
    for (var wy = surface; wy < V.y + V.h; wy += 11) {
      checker(g, mix(th.earth, '#c8935a', 0.35), V.x, wy, V.w, 1, (wy / 11) & 1);
    }
    /* pit */
    var px0 = 196, px1 = 340, pitW = px1 - px0;
    R(g, OUT, px0 - 2, surface - 2, pitW + 4, V.y + V.h - surface + 2);
    R(g, '#150f0c', px0, surface, pitW, V.y + V.h - surface);
    var off = Math.round(d.shift);
    var bandH = 62;
    ctx.save();
    ctx.beginPath(); ctx.rect(px0, surface, pitW, V.y + V.h - surface); ctx.clip();
    for (var L = 0; L < 4; L++) {
      var by = surface + 6 + L * bandH - off;
      if (by > V.y + V.h) break;
      var name = th.layers[Math.min(th.layers.length - 1, L)];
      for (var tx = 0; tx < pitW; tx += 32) spr(g, name, px0 + tx, by, 1);
      if (by + 32 < V.y + V.h) {
        /* the next tone under the tile keeps layers continuous as the pit sinks */
        var nx = th.layers[Math.min(th.layers.length - 1, L + 1)];
        for (var tx2 = 0; tx2 < pitW; tx2 += 32) spr(g, nx, px0 + tx2, by + 32, 1);
      }
      R(g, OUT, px0, by + 32, pitW, 1);
    }
    ctx.restore();
    /* pit walls get a lit lip and a dark inner face */
    R(g, '#3b2a1c', px0 - 5, surface, 3, V.y + V.h - surface);
    R(g, '#6b4a2e', px0 - 4, surface, 1, V.y + V.h - surface);
    R(g, '#3b2a1c', px1 + 2, surface, 3, V.y + V.h - surface);
    R(g, '#6b4a2e', px1 + 3, surface, 1, V.y + V.h - surface);
    /* surface cap and the X marker */
    R(g, th.cap, V.x, surface - 4, V.w, 5);
    R(g, th.capHi, V.x, surface - 5, V.w, 1);
    dith(g, mix(th.cap, '#000000', 0.35), V.x, surface - 1, V.w, 3, 5);
    line(g, 234, surface - 10, 250, surface - 2, '#8a5a30', 3);
    line(g, 250, surface - 10, 234, surface - 2, '#8a5a30', 3);
    line(g, 235, surface - 10, 249, surface - 3, '#c8935a', 1);
    line(g, 249, surface - 10, 235, surface - 3, '#c8935a', 1);
    dith(g, '#3b2a1c', 232, surface - 8, 18, 6, 4);
    /* the shovel works the near lip of the pit */
    var swing = d.swing;
    var shx = 202, shy = 84 + Math.round(swing > 0 ? Math.sin((0.2 - swing) * 26) * 9 : 0);
    dith(g, '#000000', shx + 4, shy + 58, 26, 2, 6);
    if (!spr(g, swing > 0.05 ? 'shovel_strike' : 'shovel', shx, shy, 2)) {
      R(g, '#8a5a30', shx + 10, shy + 4, 4, 40); R(g, '#c9d6da', shx + 2, shy + 44, 22, 12);
    }
    /* the chest stays under the spoil until the second strike; the sprite is
       masked by the layer tone so it reads as half dug out, never a flat box */
    if (d.depth >= 2) {
      var chx = 240 - 32, chy = V.y + 152;
      dithDisc(g, '#000000', 240, chy + 60, 40, 10);
      spr(g, d.chest, chx, chy, 2);
      if (d.depth < 3) {
        for (var my = 0; my < 36; my++) dith(g, th.dust, chx - 2, chy + 28 + my, 68, 1, 10);
        dith(g, th.dust, chx - 2, chy + 30, 68, 34, 9);
      } else {
        var gl = (S.t * 2) % 1;
        if (gl < 0.5) spr(g, 'glint', chx + 44, chy + 4, 1);
        dithDisc(g, th.ztone, 240, chy + 30, 34, 2);
      }
    }
    /* depth rail on the left */
    var railX = 58;
    R(g, OUT, railX - 2, surface + 4, 22, 186);
    R(g, '#2b2118', railX, surface + 6, 18, 182);
    dith(g, '#3b2a1c', railX + 2, surface + 8, 14, 178, 5);
    for (var k = 0; k < 3; k++) {
      var ky = surface + 32 + k * 50;
      var done = d.depth > k;
      R(g, OUT, railX - 4, ky, 26, 15);
      R(g, done ? '#7a5a1e' : '#241a12', railX - 3, ky + 1, 24, 13);
      text(ctx, (k + 1) + '', railX + 3, ky + 4, { color: done ? 'gold' : 'grey', shadow: 'dark' });
      text(ctx, th.names[k].split(' ')[0], railX + 26, ky + 4, { color: done ? 'gold' : 'grey', shadow: 'dark' });
    }
    /* strike pips: a gold spade head, dimmed when the strike is spent */
    for (var s2 = 0; s2 < 3; s2++) {
      var on = s2 < d.strikes;
      R(g, OUT, V.x + 40 + s2 * 15, V.y + 6, 13, 13);
      R(g, on ? '#7a5a1e' : '#241a12', V.x + 41 + s2 * 15, V.y + 7, 11, 11);
      R(g, on ? '#c9a227' : '#2a2118', V.x + 45 + s2 * 15, V.y + 8, 3, 7);
      R(g, on ? '#fff6d8' : '#3b2a1c', V.x + 44 + s2 * 15, V.y + 15, 5, 2);
    }
    /* rhythm bar: sweet spot moves with each strike */
    var bx = V.x + 40, by = V.y + 190, bw = V.w - 80, bh = 14;
    R(g, OUT, bx - 2, by - 2, bw + 4, bh + 4);
    R(g, '#10141f', bx, by, bw, bh);
    dith(g, '#1b2937', bx, by, bw, bh, 4);
    for (var tick = 1; tick < 8; tick++) R(g, '#2a3540', bx + Math.round(bw * tick / 8), by + 2, 1, bh - 4);
    var zw = Math.max(18, bw * d.zone * 2);
    var zx = bx + bw * (d.center - d.zone);
    R(g, '#7a5a1e', zx, by, zw, bh);
    R(g, '#c9a227', zx, by, zw, 3);
    dith(g, '#f9c74f', zx, by + 3, zw, bh - 3, 6);
    var mxx = bx + bw * d.marker;
    R(g, OUT, mxx - 3, by - 5, 6, bh + 10);
    R(g, '#fff6d8', mxx - 1, by - 4, 2, bh + 8);
    R(g, '#a4161a', mxx - 1, by - 4, 2, 3);
    text(ctx, 'DEPTH ' + d.depth + '/3', V.x + V.w - 8, V.y + 8, { color: 'gold', align: 'right', shadow: 'dark' });
    if (d.depth >= 3) text(ctx, 'METAL!', 240, V.y + 118, { color: 'gold', align: 'center', shadow: 'dark' });
    S.aims = [{ x: V.x, y: V.y, w: V.w, h: V.h }];
  }
  function digUpdate(dt) {
    var d = S.d; if (!d) return;
    d.swing = Math.max(0, d.swing - dt);
    d.dust = Math.max(0, d.dust - dt);
    d.shift += (d.depth * 62 - d.shift) * Math.min(1, dt * 9);
    if (S.phase !== 'play') return;
    d.marker += dt * d.speed * d.dir;
    if (d.marker > 1) { d.marker = 1; d.dir = -1; }
    if (d.marker < 0) { d.marker = 0; d.dir = 1; }
  }

  /* ---------------------------------------------------------------- VAULT */
  function openVault() {
    var n = clamp(3 + (S.tier >= 2 ? 1 : 0) + (S.tier >= 4 ? 1 : 0), 3, 5);
    var runes = ['rune_sun', 'rune_moon', 'rune_star', 'rune_wave', 'rune_star'];
    var rings = [];
    for (var i = 0; i < n; i++) {
      var step = 1 + ((i * 3 + S.reward) % 7);
      rings.push({ step: step, need: 8, rune: runes[i], r: 42 + i * 17, solved: false, flash: 0 });
    }
    S.v = {
      rings: rings, sel: 0, time: 13 + n * 1.6, limit: 13 + n * 1.6,
      solved: false, ember: 0, turns: 0
    };
    S.sub = 'THE STARS TURN';
  }
  function vaultRingTap(idx) {
    var v = S.v; if (!v || v.solved) return;
    var r = v.rings[idx]; if (!r) return;
    r.step = (r.step + 1) % 8;
    r.flash = 0.2; v.turns++;
    punch(1, 30); sfx('clunk');
    emit(240 + Math.cos(-Math.PI / 2 + r.step * Math.PI / 4) * r.r, 150 + Math.sin(-Math.PI / 2 + r.step * Math.PI / 4) * r.r,
      4, { cols: ['#c9d6da', '#8a6a22'], speed: 30, g: 60, life: 0.3 });
    var all = true;
    v.rings.forEach(function (q) { q.solved = q.step === 0; if (!q.solved) all = false; });
    if (all) {
      v.solved = true;
      sfx('chest'); punch(2, 45);
      emit(240, 150, 30, { cols: ['#fff6d8', '#f9c74f', '#8fe8d8'], speed: 100, g: 40, life: 0.9, big: true });
      setTimeout(function () { finishWin(); }, 420);
    }
  }
  function vaultDraw(ctx) {
    var v = S.v, g = ctx;
    /* cut stone wall: staggered blocks with dithered faces */
    R(g, '#1b1a18', V.x, V.y, V.w, V.h);
    for (var row = 0; row < 8; row++) {
      var by = V.y + row * 28, sx = (row & 1) ? -24 : 0;
      for (var bx = sx; bx < V.w; bx += 48) {
        var x0 = V.x + bx, w0 = Math.min(46, V.x + V.w - x0);
        if (w0 <= 2) continue;
        R(g, '#2d2b26', x0, by, w0, 26);
        R(g, '#3d3a33', x0 + 1, by + 1, w0 - 2, 22);
        dith(g, '#4a463c', x0 + 2, by + 2, w0 - 4, 20, 4);
        dith(g, '#231f1a', x0 + 2, by + 18, w0 - 4, 6, 5);
        R(g, OUT, x0, by + 26, w0, 1);
      }
    }
    dith(g, '#0b0906', V.x, V.y, V.w, V.h, 3);
    /* torch pools on the wall */
    [[V.x + 54, V.y + 142], [V.x + V.w - 54, V.y + 142]].forEach(function (p) {
      dith(g, '#7a4a1a', p[0] - 16, p[1] - 10, 32, 26, 4);
      R(g, '#3b2a1c', p[0] - 2, p[1] + 4, 5, 12);
      spr(g, 'cue_fire', p[0] - 14, p[1] - 16, 1);
    });
    /* vault door */
    var cx = 240, cy = 150;
    var dr = ramp('#6b6a62');
    disc(g, cx, cy, 108, '#241f1a');
    ring(g, cx, cy, 108, 100, '#3d3a33');
    disc(g, cx - 2, cy - 2, 96, '#2d2b26');
    dith(g, '#4a463c', cx - 96, cy - 96, 192, 192, 4);
    spr(g, 'vault_door', cx - 64, cy - 64, 4);
    /* the rings: carved stone, with a notch and a rune at the notch */
    v.rings.forEach(function (r, i) {
      var solved = r.step === 0;
      var a = -Math.PI / 2 + r.step * Math.PI / 4;
      ring(g, cx, cy, r.r + 2, r.r - 6, OUT);
      ring(g, cx, cy, r.r + 1, r.r - 5, solved ? '#8a6a22' : '#4a463c');
      ring(g, cx, cy, r.r, r.r - 2, solved ? '#c9a227' : '#6b6a62');
      dith(g, solved ? '#f9c74f' : '#3d3a33', cx - r.r, cy - r.r, r.r * 2, r.r * 2, 2);
      var nx = cx + Math.cos(a) * r.r, ny = cy + Math.sin(a) * r.r;
      R(g, OUT, nx - 6, ny - 6, 13, 13);
      R(g, solved ? '#c9a227' : '#4a463c', nx - 5, ny - 5, 11, 11);
      if (solved) R(g, '#fff6d8', nx - 2, ny - 2, 4, 4);
      /* rune plate sits at the opposite side so it never hides the notch */
      var rxp = cx + Math.cos(a + Math.PI) * r.r - 8, ryp = cy + Math.sin(a + Math.PI) * r.r - 8;
      spr(g, r.rune, rxp, ryp, 1);
      if (r.flash > 0) ring(g, cx, cy, r.r + 4, r.r - 8, '#f9c74f');
    });
    /* north keeper */
    R(g, OUT, cx - 9, V.y + 3, 18, 14);
    R(g, v.rings.every(function (q) { return q.step === 0; }) ? '#f9c74f' : '#7a5a1e', cx - 7, V.y + 5, 14, 10);
    line(g, cx, V.y + 15, cx, V.y + 26, '#8a6a22', 1);
    /* constellation when every rune is home */
    if (v.solved) {
      spr(g, 'constellation', cx - 64, cy - 30, 4);
      text(ctx, 'THE VAULT OPENS', cx, cy - 4, { color: 'gold', align: 'center', shadow: 'dark' });
    }
    /* hourglass and clock rail */
    spr(g, 'hourglass', V.x + V.w - 44, V.y + 8, 1);
    var frac = clamp(v.time / v.limit, 0, 1);
    R(g, OUT, V.x + V.w - 46, V.y + 44, 34, 8);
    R(g, '#241a12', V.x + V.w - 45, V.y + 45, 32, 6);
    R(g, frac < 0.3 ? '#ff5a1a' : '#f9c74f', V.x + V.w - 45, V.y + 45, Math.round(32 * frac), 6);
    dith(g, '#000000', V.x + V.w - 45, V.y + 45, Math.round(32 * frac), 6, 5);
    text(ctx, 'RUNES ' + v.rings.filter(function (q) { return q.step === 0; }).length + '/' + v.rings.length,
      V.x + 8, V.y + 8, { color: 'gold', shadow: 'dark' });
    if (S.riddle) text(ctx, String(S.riddle).slice(0, 58), 240, V.y + V.h - 12,
      { color: 'teal', align: 'center', shadow: 'dark' });
    /* tap rings: one 56 px box (>=44 CSS px) on each band */
    S.aims = v.rings.map(function (r) {
      return { x: cx + r.r - 4 - 28, y: cy - 28, w: 56, h: 56, ring: r.r };
    });
    S.aims.push({ x: cx - 28, y: V.y + 28, w: 56, h: 56 });
  }
  function vaultUpdate(dt) {
    var v = S.v; if (!v) return;
    v.rings.forEach(function (r) { r.flash = Math.max(0, r.flash - dt); });
    if (S.phase !== 'play' || v.solved) return;
    v.time -= dt;
    if (v.time <= 0) { v.time = 0; finishLose(); }
  }

  /* ---------------------------------------------------------------- LOCK */
  function openLock() {
    var n = clamp(3 + (S.tier >= 2 ? 1 : 0) + (S.tier >= 3 ? 1 : 0), 3, 5);
    var pins = [];
    for (var i = 0; i < n; i++) {
      pins.push({ lift: 0.15 + i * 0.05, dir: 1, speed: 0.5 + S.tier * 0.1 + i * 0.04, set: false, target: 0.62 + (i % 3) * 0.08 });
    }
    S.l = {
      stage: 'pick', pins: pins, active: 0, picks: 3, shown: 0,
      shanty: null, calm: 0, noteT: 0, hitNotes: 0, resists: 0
    };
    if (S.curse) {
      S.l.shanty = { notes: [], spawn: 0, need: 6, lane: [0, 1, 2], hit: 0, resists: 0, line: 168 };
    }
  }
  function lockTap(x) {
    var l = S.l; if (!l) return;
    if (l.stage === 'pick') {
      var p = l.pins[l.active]; if (!p) return;
      if (Math.abs(p.lift - p.target) < 0.1) {
        p.set = true; p.lift = p.target; l.active++;
        punch(1, 32); sfx('clunk');
        emit(V.x + 210 + 40, V.y + 70 + p.lift * 90, 5, { cols: ['#f9c74f', '#c9d6da'], speed: 40, g: 80, life: 0.35 });
        if (l.active >= l.pins.length) {
          if (S.curse) { l.stage = 'shanty'; sfx('map'); S.msg = 'THE CHEST WHISPERS. PLAY IT CALM.'; }
          else { sfx('chest'); punch(2, 45); setTimeout(function () { finishWin(); }, 320); }
        }
      } else {
        l.picks--; S.misses++;
        punch(2, 38); sfx('error');
        emit(V.x + 250, V.y + 120, 7, { cols: ['#c9d6da', '#8a6a22'], speed: 50, g: 160, life: 0.4 });
        if (l.picks <= 0) setTimeout(function () { finishLose(); }, 200);
      }
    } else if (l.stage === 'shanty') {
      var lane = x < V.x + 154 ? 0 : x < V.x + 288 ? 1 : 2;
      var sh = l.shanty, best = null, bd = 1e9;
      for (var i = 0; i < sh.notes.length; i++) {
        var nn = sh.notes[i];
        if (nn.lane !== lane || nn.gone) continue;
        var dd = Math.abs(nn.y - sh.line);
        if (dd < bd) { bd = dd; best = nn; }
      }
      if (best && bd <= 18) {
        best.gone = true; sh.hit++; l.calm = Math.min(1, l.calm + 1 / sh.need);
        punch(1, 30); sfx('pickup');
        emit(V.x + 200 + lane * 120, V.y + sh.line, 5, { cols: ['#fff6d8', '#8fe8d8', '#f9c74f'], speed: 40, g: 40, life: 0.4 });
        if (sh.hit >= sh.need && !l.won) {
          l.won = true; sfx('chest'); punch(2, 45);
          calmCurse();
          setTimeout(function () { finishWin(); }, 360);
        }
      } else if (best && bd <= 44) {
        /* only a mistimed tap near the beat line breaks the calm; a stray tap far
           from every note (or a fast double tap) is ignored */
        sh.resists++; S.misses++;
        punch(1, 30); sfx('error');
        if (sh.resists >= 3 && !l.won) { l.won = true; setTimeout(function () { finishLose(); }, 180); }
      }
    }
  }
  function calmCurse() {
    try {
      if (!window.Game || !Game.g) return;
      var list = Game.g.sloop && Game.g.sloop.chests ? Game.g.sloop.chests : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].curse === S.curse) { list[i].calm = 1; list[i].heat = 0; break; }
      }
      if (Game.g.carry && Game.g.carry.curse === S.curse) { Game.g.carry.calm = 1; Game.g.carry.heat = 0; }
    } catch (e) { }
  }
  function lockDraw(ctx) {
    var l = S.l, g = ctx;
    /* sea cave backdrop: stone and a thin rim of water */
    R(g, '#11161a', V.x, V.y, V.w, V.h);
    for (var y2 = V.y; y2 < V.y + V.h; y2 += 16) {
      checker(g, '#1b232a', V.x, y2, V.w, 8, (y2 / 16) & 1);
      dith(g, '#0b0f12', V.x, y2 + 8, V.w, 8, 4);
    }
    /* side boulders: chunky pixels, not boxes */
    var rock = ramp('#3a3a36');
    [[V.x + 40, V.y + 150, 46], [V.x + 96, V.y + 190, 30]].forEach(function (b) {
      disc(g, b[0], b[1], b[2], rock.d);
      disc(g, b[0] - 2, b[1] - 3, b[2] - 5, rock.b);
      dith(g, rock.m, b[0] - b[2], b[1] - b[2], b[2] * 2, b[2], 4);
      dith(g, '#000000', b[0] - b[2], b[1] + b[2] - 6, b[2] * 2, 6, 6);
    });
    /* chest on a rounded rock shelf with a 2 px contact shadow */
    var chx = V.x + 54, chy = V.y + 96;
    var shelf = ramp('#4a463c');
    disc(g, chx + 48, chy + 74, 60, OUT);
    disc(g, chx + 48, chy + 72, 57, shelf.d);
    disc(g, chx + 48, chy + 70, 52, shelf.b);
    dith(g, shelf.m, chx - 2, chy + 20, 100, 50, 3);
    R(g, shelf.h, chx + 6, chy + 66, 62, 1);
    dith(g, '#000000', chx - 4, chy + 60, 100, 3, 10);
    var chestName = S.curse ? 'chest_cursed' : (l.stage === 'shanty' && l.won ? 'chest_captain_open' : 'chest_captain');
    spr(g, chestName, chx, chy, 3);
    if (S.curse) {
      var glow = l.calm;
      dithDisc(g, S.curse === 'sorrow' ? '#7ec8ff' : S.curse === 'rage' ? '#ff8a1c' : '#c8f08a',
        chx + 48, chy + 44, 44, glow > 0 ? 3 : 2);
      var ch = S.curse === 'sorrow' ? 'CHEST OF SORROW' : S.curse === 'rage' ? 'CHEST OF RAGE' : 'THOUSAND GROGS';
      text(ctx, ch, chx + 48, chy + 98, { color: 'red', align: 'center', shadow: 'dark' });
    }
    /* brass escutcheon: the pin stack sits in a cutaway window on the plate */
    var ecx = V.x + 306, ecy = V.y + 112;
    var brass = ramp('#a5812a');
    dithDisc(g, '#000000', ecx + 3, ecy + 4, 62, 8);
    disc(g, ecx, ecy, 62, OUT);
    disc(g, ecx, ecy, 60, brass.d);
    disc(g, ecx, ecy, 55, brass.b);
    dithDisc(g, brass.m, ecx - 2, ecy - 2, 52, 6);
    dithDisc(g, brass.d, ecx + 10, ecy + 12, 48, 4);
    ring(g, ecx, ecy, 60, 57, brass.m);
    ring(g, ecx, ecy, 45, 43, brass.d);
    for (var rv = 0; rv < 8; rv++) {
      var ra = rv * Math.PI / 4;
      R(g, OUT, ecx + Math.cos(ra) * 58 - 2, ecy + Math.sin(ra) * 58 - 2, 4, 4);
      PX(g, brass.h, ecx + Math.cos(ra) * 58 - 1, ecy + Math.sin(ra) * 58 - 1);
    }
    ring(g, ecx, ecy, 38, 37, brass.d);
    if (l.stage === 'pick') {
      var winX = ecx - 18, winY = ecy - 56, winW = 36, winH = 112;
      R(g, OUT, winX - 2, winY - 2, winW + 4, winH + 4);
      R(g, '#2b2b28', winX, winY, winW, winH);
      dith(g, '#3d3a33', winX + 1, winY + 1, winW - 2, winH - 2, 4);
      var shearY = winY + Math.round(winH * 0.70);
      R(g, '#8a6a22', winX - 3, shearY - 1, winW + 6, 4);
      R(g, '#f9c74f', winX - 3, shearY + 1, winW + 6, 2);
      l.pins.forEach(function (p, i) {
        var px = winX + 3 + i * 6;
        var bot = p.set ? shearY - 2 : shearY + 10 - p.lift * 22;
        for (var sp = 0; sp < 7; sp++) R(g, sp & 1 ? '#59636b' : '#8a9299', px - 1 + (sp & 1), bot - 40 + sp * 2, 6, 1);
        R(g, OUT, px - 1, bot - 30, 7, 30);
        R(g, p.set ? '#c9a227' : '#8a6a22', px, bot - 29, 5, 27);
        R(g, p.set ? '#fff6d8' : '#e0d8c0', px, bot - 5, 5, 4);
        if (p.set) R(g, '#f9c74f', px - 1, shearY - 3, 7, 3);
      });
      var act = l.pins[l.active];
      if (act) {
        var apx = winX + 3 + l.active * 6;
        var abot = shearY + 10 - act.lift * 22;
        R(g, '#fff6d8', apx + 2, winY + 2, 1, shearY - winY - 4);
        spr(g, 'pick', apx - 9, abot - 10, 1);
        R(g, '#f9c74f', apx - 2, shearY - 4, 9, 1);
        PX(g, '#ffffff', apx + 2, shearY - 5);
      }
      /* the pick roll sits on the sand at the bottom-right */
      var prx = V.x + V.w - 72;
      R(g, '#2b2118', prx, V.y + V.h - 30, 58, 24);
      R(g, '#4a3020', prx + 1, V.y + V.h - 29, 56, 22);
      dith(g, '#6b4a2e', prx + 2, V.y + V.h - 28, 54, 20, 4);
      for (var pk = 0; pk < 3; pk++) {
        if (pk < l.picks) spr(g, 'pick', prx + 2 + pk * 15, V.y + V.h - 38, 1);
        else R(g, '#241a12', prx + 8 + pk * 15, V.y + V.h - 20, 8, 4);
      }
      text(ctx, 'PICKS ' + l.picks, prx, V.y + V.h - 44, { color: 'teal', shadow: 'dark' });
      text(ctx, 'PIN ' + Math.min(l.pins.length, l.active + 1) + '/' + l.pins.length,
        V.x + V.w - 8, V.y + 14, { color: 'gold', align: 'right', shadow: 'dark' });
      S.aims = [{ x: V.x + 200, y: V.y, w: 200, h: V.h }];
    } else if (l.stage === 'shanty') {
      var sh = l.shanty;
      /* ship's hold: bulkhead planks, a lantern and the weeping chest */
      R(g, '#150f0c', V.x, V.y, V.w, V.h);
      for (var hy = V.y; hy < V.y + V.h; hy += 14) {
        R(g, hy % 28 ? '#2b1d13' : '#332217', V.x, hy, V.w, 13);
        dith(g, '#4a3020', V.x, hy + 1, V.w, 11, 4);
        for (var hx = V.x + ((hy * 7) % 23); hx < V.x + V.w; hx += 46) R(g, OUT, hx, hy, 1, 13);
        R(g, OUT, V.x, hy + 13, V.w, 1);
      }
      spr(g, 'lantern', V.x + 96, V.y + 4, 1);
      dithDisc(g, '#ffbe5a', V.x + 104, V.y + 18, 18, 3);
      R(g, OUT, V.x + 101, V.y + 2, 2, 4);
      spr(g, 'chest_cursed', V.x + 10, V.y + 72, 2);
      dithDisc(g, '#7ec8ff', V.x + 42, V.y + 104, 46, 3);
      for (var tp = 0; tp < 4; tp++) {
        var tp2 = (S.t * 0.9 + tp * 0.25) % 1;
        R(g, '#7ec8ff', V.x + 24 + tp * 9, V.y + 120 + tp2 * 16, 1, 2);
      }
      /* three shanty ropes with a bead keeper at the beat line */
      var lineY = V.y + sh.line;
      R(g, '#8a6a22', V.x, lineY, V.w, 2);
      R(g, '#c9a227', V.x, lineY, V.w, 1);
      for (var ln = 0; ln < 3; ln++) {
        var lx0 = V.x + 150 + ln * 118;
        R(g, OUT, lx0, V.y + 6, 3, sh.line - 6);
        R(g, ln === 0 ? '#4a7fb0' : ln === 1 ? '#9a3a3a' : '#4a8a4a', lx0 + 1, V.y + 7, 1, sh.line - 8);
        R(g, OUT, lx0 - 4, V.y + 5, 11, 5);
        R(g, '#2b2118', lx0 - 3, V.y + 6, 9, 3);
        R(g, OUT, lx0 - 3, lineY - 5, 9, 8);
        R(g, ln === 0 ? '#4a7fb0' : ln === 1 ? '#9a3a3a' : '#4a8a4a', lx0 - 2, lineY - 4, 7, 6);
        PX(g, '#fff6d8', lx0, lineY - 3);
        text(ctx, ['SORROW', 'RAGE', 'GROGS'][ln], lx0 + 2, V.y + 14,
          { color: ln === 0 ? 'teal' : ln === 1 ? 'red' : 'green', align: 'center', shadow: 'dark' });
      }
      sh.notes.forEach(function (nn) {
        if (nn.gone) return;
        var nx = V.x + 150 + nn.lane * 118 - 13;
        spr(g, nn.lane === 0 ? 'note_blue' : nn.lane === 1 ? 'note_red' : 'note_green', nx, V.y + nn.y - 16, 1);
        dithDisc(g, '#f9c74f', nx + 16, V.y + nn.y, 7, 3);
      });
      spr(g, 'concertina', V.x + V.w - 62, V.y + V.h - 62, 2);
      /* calm gauge */
      R(g, OUT, V.x + 8, V.y + V.h - 16, 172, 12);
      R(g, '#241a12', V.x + 9, V.y + V.h - 15, 170, 10);
      R(g, '#8fe8d8', V.x + 9, V.y + V.h - 15, Math.round(170 * l.calm), 10);
      dith(g, '#fff6d8', V.x + 9, V.y + V.h - 15, Math.round(170 * l.calm), 3);
      text(ctx, 'SOOTHE ' + Math.round(l.calm * 100) + '%', V.x + 9, V.y + V.h - 26, { color: 'teal', shadow: 'dark' });
      S.aims = [{ x: V.x + 130, y: V.y, w: 110, h: V.h, lane: 0 },
        { x: V.x + 248, y: V.y, w: 110, h: V.h, lane: 1 },
        { x: V.x + 366, y: V.y, w: 74, h: V.h, lane: 2 }];
    }
  }
  function lockUpdate(dt) {
    var l = S.l; if (!l) return;
    if (S.phase !== 'play') return;
    if (l.stage === 'pick') {
      var p = l.pins[l.active];
      if (p) {
        p.lift += dt * p.speed * p.dir;
        if (p.lift > 1) { p.lift = 1; p.dir = -1; }
        if (p.lift < 0) { p.lift = 0; p.dir = 1; }
      }
    } else if (l.stage === 'shanty') {
      var sh = l.shanty;
      sh.spawn -= dt;
      if (sh.spawn <= 0 && sh.notes.length < 4) {
        sh.spawn = 0.62 - Math.min(0.2, S.tier * 0.04);
        sh.notes.push({ lane: (Math.random() * 3) | 0, y: -8, gone: false });
      }
      sh.notes.forEach(function (nn) {
        nn.y += dt * 96;
        if (nn.y > sh.line + 22 && !nn.gone) {
          nn.gone = true; sh.resists++; S.misses++;
          sfx('error'); punch(1, 30);
          if (sh.resists >= 3 && !l.won) { l.won = true; setTimeout(function () { finishLose(); }, 160); }
        }
      });
      sh.notes = sh.notes.filter(function (nn) { return !nn.gone; });
    }
  }

  /* ---------------------------------------------------------------- DUEL */
  var FOE = {};
  function bakeFoe(variant, lord) {
    var key = variant + (lord ? '|lord' : '');
    if (FOE[key]) return FOE[key];
    var ACC = {
      gilded: { d: '#7a5a1e', b: '#e0a93a', m: '#ffd166', h: '#fff6d8' },
      shadow: { d: '#2a1738', b: '#6a3f8a', m: '#a97aca', h: '#e8d4ff' },
      ashen: { d: '#5a1c0e', b: '#c2451a', m: '#ff8a1c', h: '#ffd166' }
    }[variant] || { d: '#7a5a1e', b: '#e0a93a', m: '#ffd166', h: '#fff6d8' };
    var BONE = ramp('#ded7be'), STEEL = ramp('#b9c6cc'), CLOTH = ramp(lord ? '#3a2430' : '#2a3026');
    var frames = [];
    for (var f = 0; f < 3; f++) {
      frames.push(outlined(60, 84, function (g) {
        var lean = f === 2 ? 5 : f === 1 ? -2 : 0;
        var cx = 30 + lean, bladeUp = f === 1;
        /* cape behind a lord */
        if (lord) {
          for (var yy = 26; yy < 78; yy++) {
            var w = 10 + Math.round((yy - 26) * 0.5);
            R(g, CLOTH.d, cx - w, yy, w * 2, 1);
            if (yy % 4 === 0) dith(g, CLOTH.b, cx - w + 1, yy, w * 2 - 2, 1, 6);
          }
          R(g, OUT, cx - 21, 77, 42, 2);
        }
        /* legs and boots */
        R(g, BONE.d, cx - 9, 56, 4, 18); R(g, BONE.b, cx - 8, 57, 2, 16);
        R(g, BONE.d, cx + 5, 56, 4, 18); R(g, BONE.b, cx + 6, 57, 2, 16);
        R(g, OUT, cx - 11, 74, 8, 6); R(g, '#2b2118', cx - 10, 75, 6, 4);
        R(g, OUT, cx + 3, 74, 8, 6); R(g, '#2b2118', cx + 4, 75, 6, 4);
        /* pelvis + spine */
        R(g, OUT, cx - 9, 50, 18, 8); R(g, BONE.b, cx - 8, 51, 16, 6);
        R(g, BONE.d, cx - 1, 24, 3, 28); R(g, BONE.m, cx, 25, 1, 26);
        /* ribcage */
        for (var rb = 0; rb < 5; rb++) {
          var ry = 27 + rb * 5, rw = 13 - Math.abs(rb - 2) * 2;
          R(g, OUT, cx - rw - 1, ry, rw * 2 + 2, 4);
          R(g, BONE.b, cx - rw, ry + 1, rw * 2, 2);
          R(g, BONE.h, cx - rw + 2, ry + 1, 3, 1);
          R(g, BONE.d, cx - 1, ry + 1, 2, 2);
        }
        /* shoulder plates and tattered coat */
        [-1, 1].forEach(function (s) {
          var sx = cx + s * 15;
          R(g, OUT, sx - 4, 22, 9, 8);
          R(g, ACC.b, sx - 3, 23, 7, 6);
          R(g, ACC.m, sx - 3, 23, 3, 2);
          R(g, OUT, cx + s * 13 - (s > 0 ? 0 : 3), 30, 5, 16);
          R(g, CLOTH.b, cx + s * 13 - (s > 0 ? 0 : 2), 31, 3, 12);
          dith(g, CLOTH.d, cx + s * 13 - (s > 0 ? 0 : 2), 33, 3, 9, 5);
        });
        R(g, '#2b2118', cx - 10, 47, 20, 4);
        R(g, ACC.b, cx - 3, 47, 6, 4);
        /* skull, jaw, sockets */
        var hy = f === 2 ? 8 : 9;
        R(g, OUT, cx - 9, hy, 18, 17);
        R(g, BONE.b, cx - 8, hy + 1, 16, 14);
        R(g, BONE.m, cx - 7, hy + 1, 7, 5);
        R(g, BONE.h, cx - 6, hy + 2, 3, 2);
        R(g, '#141824', cx - 6, hy + 6, 4, 4); R(g, '#141824', cx + 2, hy + 6, 4, 4);
        R(g, ACC.m, cx - 5, hy + 7, 2, 2); R(g, ACC.m, cx + 3, hy + 7, 2, 2);
        R(g, OUT, cx - 1, hy + 9, 3, 3);
        R(g, BONE.d, cx - 6, hy + 13, 12, 3);
        for (var tt = 0; tt < 5; tt++) R(g, BONE.h, cx - 5 + tt * 2, hy + 13, 1, 2);
        /* hat: tricorn with the variant trim; taller crest for a lord */
        R(g, OUT, cx - 12, hy - 1, 25, 3);
        R(g, CLOTH.d, cx - 12, hy - 5, 24, 5);
        R(g, CLOTH.b, cx - 10, hy - 8, 20, 4);
        R(g, ACC.d, cx - 12, hy - 1, 24, 1);
        R(g, CLOTH.d, cx - 14, hy - 7, 3, 3);
        R(g, CLOTH.d, cx + 11, hy - 7, 3, 3);
        R(g, ACC.b, cx - 2, hy - 10, 4, 3);
        if (lord) { R(g, ACC.m, cx - 1, hy - 14, 2, 5); R(g, ACC.h, cx - 3, hy - 12, 6, 2); }
        /* cutlass arm */
        var ax = cx + 13, ay = 30;
        var hx = bladeUp ? ax + 4 : ax + 2, hy2 = bladeUp ? ay + 4 : ay + 16;
        R(g, OUT, ax - 1, ay, 6, 14); R(g, BONE.b, ax, ay + 1, 4, 12);
        R(g, OUT, hx - 1, hy2 - 1, 6, 5); R(g, BONE.b, hx, hy2, 4, 3);
        var bx = hx + 2, by = hy2 + 1, tx = bladeUp ? bx + 12 : bx + 14, ty = bladeUp ? by - 30 : by + 12;
        line(g, bx, by, tx, ty, OUT, 4);
        line(g, bx, by, tx, ty, '#d9e4e8', 2);
        line(g, bx, by, tx, ty, '#ffffff', 1);
        R(g, OUT, bx - 2, by - 2, 5, 5);
        R(g, ACC.b, bx - 1, by - 1, 3, 3);
        if (f === 1) {
          var gx = tx, gy = ty;
          R(g, '#fff6d8', gx - 4, gy, 9, 1);
          R(g, '#fff6d8', gx, gy - 4, 1, 9);
          PX(g, '#ffffff', gx, gy);
        }
      }));
    }
    FOE[key] = frames;
    return frames;
  }
  function openDuel() {
    S.u = {
      hp: 3, foe: 3, phase: 'idle', t: 0, atk: 'slash', window: 0,
      stagger: 0, hits: 0, parries: 0, dodges: 0, whiffs: 0,
      frames: bakeFoe(S.variant, S.lord), lean: 0, flash: 0, wind: 0, cue: S.variant
    };
  }
  function traceOf(ev) {
    if (!S.trace) S.trace = [];
    var u = S.u || {};
    S.trace.push(ev + ' ' + (u.phase || '') + ' ' + (u.atk || '') + ' hp' + (u.hp | 0) + ' foe' + (u.foe | 0) + ' p' + (u.parries | 0) + ' d' + (u.dodges | 0));
    if (S.trace.length > 60) S.trace.shift();
  }
  function duelWindup() {
    var u = S.u;
    u.n = (u.n | 0) + 1;
    u.atk = u.n % 3 === 0 ? 'overhead' : 'slash';
    u.phase = 'windup'; u.t = 0; traceOf('wind');
    u.wind = (S.variant === 'ashen' ? 0.72 : S.variant === 'shadow' ? 0.85 : 0.98) - Math.min(0.18, S.tier * 0.04);
    u.window = u.wind;
    sfx('sword');
  }
  function duelParry() {
    var u = S.u;
    if (u.phase === 'window') {
      if (u.atk === 'overhead') { duelHurt('BLOCKED THE OVERHEAD - TOO HEAVY'); return; }
      traceOf('parry');
      u.phase = 'stagger'; u.stagger = 1.05; u.parries++; u.strike = false;
      u.flash = 0.2; u.t = 0;
      punch(2, 45); sfx('clunk');
      emit(V.x + 300, V.y + 120, 12, { cols: ['#fff6d8', '#f9c74f', '#c9d6da'], speed: 90, g: 100, life: 0.5 });
    } else if (u.phase === 'stagger') {
      /* one heavy cut per stagger: three parries win the duel, not three taps */
      if (u.strike) return;
      u.strike = true; u.hits++; u.foe--; u.flash = 0.16; traceOf('cut');
      punch(2, 34); sfx('sword');
      emit(V.x + 310, V.y + 110, 10, { cols: ['#ffffff', '#d9e4e8', '#c2451a'], speed: 100, g: 120, life: 0.4, big: true });
      if (u.foe <= 0) { sfx('chest'); setTimeout(function () { finishWin(); }, 300); }
    } else if (u.phase === 'windup') {
      u.whiffs++;
      if (u.whiffs >= 2) { u.whiffs = 0; S.msg = 'TOO SOON. WAIT FOR THE GOLD.'; sfx('error'); }
    }
  }
  function duelSwipe(dir) {
    var u = S.u;
    var dodgeable = u.atk === 'overhead' && (u.phase === 'window' || u.phase === 'windup');
    traceOf('swipe-' + (dodgeable ? 'hit' : 'miss'));
    if (dodgeable) {
      u.phase = 'stagger'; u.stagger = 1.3; u.dodges++; u.strike = false;
      u.lean = dir > 0 ? -1 : 1; u.flash = 0.2; u.t = 0;
      punch(1, 34); sfx('sail');
      emit(V.x + 240, V.y + 150, 8, { cols: ['#9fd8e6', '#e8f4f8'], speed: 60, g: 40, life: 0.5 });
    }
  }
  function duelHurt(msg) {
    var u = S.u;
    u.hp--; S.misses++; u.flash = 0.3; traceOf('hurt');
    punch(2, 45); sfx('error');
    emit(V.x + 90, V.y + 150, 12, { cols: ['#a4161a', '#ff5a1a', '#fff6d8'], speed: 70, g: 160, life: 0.5, big: true });
    S.msg = msg || 'HIT!';
    if (u.hp <= 0) { u.phase = 'down'; setTimeout(function () { finishLose(); }, 320); }
    else { u.phase = 'idle'; u.t = 0; }
  }
  function duelDraw(ctx) {
    var u = S.u, g = ctx;
    /* sky, sea and the foe's ship on the horizon */
    var sky = ['#101a2e', '#1c2c48', '#2f4a6a', '#5d7d96'];
    for (var i = 0; i < 4; i++) R(g, sky[i], V.x, V.y + i * 16, V.w, 17);
    for (var b = 1; b < 4; b++) checker(g, sky[b], V.x, V.y + b * 16 - 1, V.w, 2, b & 1);
    dithDisc(g, '#f4f0d8', V.x + 356, V.y + 26, 20, 4);
    disc(g, V.x + 356, V.y + 26, 12, '#e8e4c8');
    R(g, '#e8e4c8', V.x + 348, V.y + 22, 18, 6);
    R(g, '#cfd8e0', V.x + 352, V.y + 26, 12, 3);
    R(g, '#cfd8e0', V.x + 350, V.y + 19, 4, 3);
    R(g, '#cfd8e0', V.x + 359, V.y + 29, 3, 2);
    /* far ship silhouette */
    for (var sx = 0; sx < 70; sx++) {
      var sy = V.y + 62 - Math.round(Math.sin((sx / 70) * Math.PI) * 5);
      R(g, '#1b2637', V.x + 300 + sx, sy, 1, 16);
    }
    R(g, '#1b2637', V.x + 330, V.y + 26, 2, 40);
    R(g, '#26364c', V.x + 316, V.y + 30, 30, 12);
    R(g, '#e0a93a', V.x + 324, V.y + 46, 2, 2);
    /* sea */
    for (var y3 = V.y + 62; y3 < V.y + 96; y3 += 6) {
      R(g, '#245a74', V.x, y3, V.w, 6);
      checker(g, '#357e95', V.x, y3 + 5, V.w, 1, (y3 / 6) & 1);
    }
    R(g, '#8fd0e0', V.x, V.y + 61, V.w, 1);
    /* deck planks fanning to the bow, dithered grain */
    var wood2 = ramp('#5a3a22');
    for (var py = V.y + 96; py < V.y + V.h; py++) {
      var k = (py - (V.y + 96)) / (V.y + V.h - (V.y + 96));
      var half = 60 + k * 260;
      R(g, wood2.b, 240 - half, py, half * 2, 1);
      for (var seam = -7; seam <= 7; seam++) {
        var sxp = Math.round(240 + seam * (half / 7));
        PX(g, OUT, sxp, py);
        if ((py + seam) % 7 === 0) PX(g, wood2.d, sxp + 1, py);
      }
      dith(g, wood2.d, 240 - half, py, half * 2, 1, 3);
      if (py % 23 === 0) R(g, wood2.m, 240 - half, py, half * 2, 1);
    }
    R(g, OUT, V.x, V.y + 95, V.w, 2);
    /* player captain from behind: baked 32x40 with the equipped costume.js gear */
    var frames = null;
    try { if (window.Cosmetics && Cosmetics.artFor) frames = Cosmetics.artFor(); } catch (e) { }
    if (!frames && window.Art) frames = Art.pirate;
    var img = frames && frames.up ? frames.up[(Math.floor(S.t * 2) % frames.up.length)] : null;
    var px = 132, py2 = V.y + V.h + 34;
    if (img) g.drawImage(img, 0, 0, 32, 40, px - 80, py2 - 200, 160, 200);
    /* cutlass arm on the near shoulder, swinging on a parry hit */
    var armSwing = u.phase === 'stagger' ? -8 : 0;
    R(g, OUT, px + 30, py2 - 130 + armSwing, 16, 50);
    R(g, '#a4161a', px + 31, py2 - 129 + armSwing, 14, 46);
    R(g, '#7d0f12', px + 31, py2 - 94 + armSwing, 14, 8);
    R(g, '#f9c74f', px + 31, py2 - 123 + armSwing, 3, 6);
    line(g, px + 44, py2 - 118 + armSwing, px + 108, py2 - 164 + armSwing, OUT, 4);
    line(g, px + 44, py2 - 118 + armSwing, px + 108, py2 - 164 + armSwing, '#d9e4e8', 2);
    line(g, px + 44, py2 - 118 + armSwing, px + 108, py2 - 164 + armSwing, '#ffffff', 1);
    R(g, '#8a6a22', px + 38, py2 - 121 + armSwing, 8, 4);
    /* foe */
    var fFrame = u.phase === 'stagger' ? 2 : (u.phase === 'windup' || u.phase === 'window') ? 1 : 0;
    var fx = 300 + u.lean * 6 + (u.flash > 0 ? 2 : 0), fy = V.y + 52;
    dith(g, '#000000', fx - 30, fy + 158, 92, 4, 10);
    if (u.frames && u.frames[fFrame]) g.drawImage(u.frames[fFrame], 0, 0, 60, 84, fx - 30, fy, 120, 168);
    /* weapon glint at the peak of the windup */
    if ((u.phase === 'windup' || u.phase === 'window') && u.t > u.wind * 0.5) {
      var gp = (u.t * 6) % 1;
      spr(g, 'glint', fx + 52, fy + 6, 1);
      if (gp < 0.5) R(g, '#ffffff', fx + 60, fy + 14, 2, 2);
    }
    /* the cut lands as one steel arc across the foe's chest */
    if (u.phase === 'stagger') {
      ctx.save();
      ctx.translate(fx + 26, fy + 74);
      ctx.rotate(-0.55);
      spr(ctx, 'slash_hit', -28, -20, 2);
      spr(ctx, 'parry_spark', 6, -6, 1);
      ctx.restore();
    }
    /* attack cue over the foe */
    if (u.phase === 'windup' || u.phase === 'window') {
      if (u.atk === 'overhead') {
        spr(g, 'cue_fire', fx - 8, fy - 26, 1);
        text(ctx, 'DODGE!', fx + 52, fy - 18, { color: 'red', align: 'center', shadow: 'dark' });
      } else text(ctx, 'PARRY!', fx + 52, fy - 18, { color: 'gold', align: 'center', shadow: 'dark' });
    }
    /* the gold parry window bar, next to the foe */
    if (u.phase === 'windup' || u.phase === 'window') {
      var ww = 112, wx = fx - 44, wy = V.y + V.h - 28;
      R(g, OUT, wx - 2, wy - 2, ww + 4, 10);
      R(g, '#10141f', wx, wy, ww, 6);
      var prog = clamp(u.t / u.wind, 0, 1);
      R(g, '#2a3540', wx, wy, ww, 6);
      R(g, '#7a5a1e', wx + ww * 0.56, wy, ww * 0.44, 6);
      R(g, '#f9c74f', wx + ww * 0.56, wy, ww * 0.44, 2);
      R(g, '#fff6d8', wx + ww * prog - 1, wy - 3, 3, 12);
    }
    /* stagger window */
    if (u.phase === 'stagger') {
      var sw = 112, sx2 = fx - 44, sy2 = V.y + V.h - 28;
      R(g, OUT, sx2 - 2, sy2 - 2, sw + 4, 10);
      R(g, '#241a12', sx2, sy2, sw, 6);
      R(g, '#f9c74f', sx2, sy2, Math.round(sw * clamp(u.stagger / 1.3, 0, 1)), 6);
      text(ctx, 'STRIKE!', sx2 + sw / 2, sy2 - 14, { color: 'gold', align: 'center', shadow: 'dark' });
    }
    /* hearts and foe pips */
    for (var hh = 0; hh < 3; hh++) {
      var onH = hh < u.hp, hx0 = V.x + 10 + hh * 15;
      R(g, OUT, hx0, V.y + 8, 13, 12);
      R(g, onH ? '#a4161a' : '#241a12', hx0 + 1, V.y + 9, 11, 10);
      if (onH) {
        R(g, '#141824', hx0 + 4, V.y + 9, 2, 1); R(g, '#141824', hx0 + 7, V.y + 9, 2, 1);
        R(g, '#ff5a1a', hx0 + 2, V.y + 10, 3, 2);
        R(g, '#fff6d8', hx0 + 2, V.y + 10, 1, 1);
      }
    }
    for (var fp = 0; fp < 3; fp++) {
      var pxp = V.x + V.w - 58 + fp * 15, pyp = V.y + 8;
      R(g, OUT, pxp, pyp, 13, 12);
      R(g, fp < u.foe ? '#e8e0cc' : '#3a352c', pxp + 1, pyp + 1, 11, 9);
      if (fp < u.foe) {
        R(g, '#141824', pxp + 3, pyp + 3, 2, 3); R(g, '#141824', pxp + 8, pyp + 3, 2, 3);
        R(g, '#141824', pxp + 5, pyp + 7, 3, 1);
        R(g, '#b9b09a', pxp + 2, pyp + 8, 9, 2);
      }
    }
    if (S.msg) text(ctx, S.msg, 240, V.y + V.h - 14, { color: 'gold', align: 'center', shadow: 'dark' });
    S.aims = [{ x: V.x + 40, y: V.y + 40, w: V.w - 80, h: V.h - 50 }];
  }
  function duelUpdate(dt) {
    var u = S.u; if (!u) return;
    u.flash = Math.max(0, u.flash - dt);
    if (S.phase !== 'play') return;
    u.t += dt;
    if (u.phase === 'idle' && u.t > 0.55) duelWindup();
    else if (u.phase === 'windup') {
      if (u.t > u.wind * 0.56) u.phase = 'window';
    } else if (u.phase === 'window') {
      if (u.t > u.wind) {
        if (u.atk === 'overhead') { duelHurt('THE OVERHEAD LANDS'); }
        else { duelHurt('THE CUTLASS LANDS'); }
      }
    } else if (u.phase === 'stagger') {
      u.stagger -= dt;
      if (u.stagger <= 0 && u.foe > 0) { u.phase = 'idle'; u.t = 0; }
    }
  }

  /* ---------------------------------------------------------------- result */
  function resultDraw(ctx) {
    if (S.phase !== 'done' && S.phase !== 'out') return;
    if (S.phase === 'out') return;
    var win = S.hit;
    dith(ctx, '#05070a', V.x, V.y, V.w, V.h, 12);
    panel(ctx, V.x + 70, V.y + 40, V.w - 140, 140, 'wood');
    text(ctx, win ? (S.kind === 'dig' ? 'CHEST FOUND!' : S.kind === 'vault' ? 'VAULT OPEN!' :
      S.kind === 'lock' ? 'LOCK OPEN!' : 'DUEL WON!') : 'FAILED',
      240, V.y + 52, { color: win ? 'gold' : 'red', align: 'center', scale: 2, shadow: 'dark' });
    var chest = S.kind === 'dig' ? (S.d && S.d.chest) : S.kind === 'lock' ? (S.curse ? 'chest_cursed' : 'chest_captain') : null;
    if (chest) {
      spr(ctx, win ? chest + '_open' : chest, 240 - 32, V.y + 76, 2);
      if (!win) dith(ctx, '#000000', 240 - 34, V.y + 138, 68, 3, 10);
    } else {
      spr(ctx, win ? 'rune_star' : 'lock_broken', 240 - 16, V.y + 82, 1);
      if (S.kind === 'duel') { spr(ctx, win ? 'bone_pile' : 'cue_shadow', 240 - 16, V.y + 82, 1); }
    }
    if (win) text(ctx, '+' + (S.paid || S.reward) + ' GOLD', 240, V.y + 148, { color: 'gold', align: 'center', shadow: 'dark' });
    else text(ctx, S.msg || 'THE ISLE KEEPS ITS SECRET.', 240, V.y + 148, { color: 'teal', align: 'center', shadow: 'dark' });
    text(ctx, 'TAP TO CLOSE', 240, V.y + 164, { color: 'white', align: 'center', shadow: 'dark' });
    S.aims = [{ x: V.x, y: V.y, w: V.w, h: V.h }];
  }

  /* ---------------------------------------------------------------- loop */
  function update(dt) {
    if (!S.open) return;
    /* a long frame must never skip a parry window or a falling note */
    if (dt > 0.05) dt = 0.05;
    /* hit-stop: 1-3 frozen frames with the shake peak held, then the game resumes */
    if (S.stop > 0) {
      S.stop--;
      return;
    }
    if (S.phase !== 'out' && S.phase !== 'closed') S.t += dt;
    S.shake = Math.max(0, S.shake - dt * 40);
    S.flash = Math.max(0, S.flash - dt);
    if (S.phase === 'in') {
      S.wipe += dt / 0.22;
      if (S.wipe >= 1) { S.wipe = 1; S.phase = 'play'; }
    } else if (S.phase === 'out') {
      S.wipe += dt / 0.18;
      if (S.wipe >= 1) {
        S.phase = 'closed';
        var cb = onClose;
        close();
        if (cb) { try { cb(); } catch (e) { } }
        return;
      }
    }
    if (S.phase !== 'play') return;
    for (var i = 0; i < S.parts.length; i++) {
      var p = S.parts[i];
      p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    }
    S.parts = S.parts.filter(function (q) { return q.l > 0; });
    if (S.kind === 'dig') digUpdate(dt);
    else if (S.kind === 'vault') vaultUpdate(dt);
    else if (S.kind === 'lock') lockUpdate(dt);
    else duelUpdate(dt);
  }
  function draw(ctx) {
    if (!S.open) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    bezel(ctx);
    var sx = S.shake > 0 ? Math.round(Math.sin(S.t * 92) * Math.min(2, S.shake)) : 0;
    var sy = S.shake > 0 ? Math.round(Math.cos(S.t * 71) * Math.min(2, S.shake)) : 0;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath(); ctx.rect(V.x, V.y, V.w, V.h); ctx.clip();
    if (S.kind === 'dig') digDraw(ctx);
    else if (S.kind === 'vault') vaultDraw(ctx);
    else if (S.kind === 'lock') lockDraw(ctx);
    else duelDraw(ctx);
    for (var i = 0; i < S.parts.length; i++) {
      var p = S.parts[i];
      R(ctx, p.c, p.x, p.y, p.s, p.s);
    }
    wipeMask(ctx);
    ctx.restore();
    resultDraw(ctx);
    /* win flash: a stepped gold frame, so the reward text stays crisp */
    if (S.flash > 0) {
      var fw = S.flash > 0.1 ? 3 : 1;
      R(ctx, '#fff6d8', V.x, V.y, V.w, fw);
      R(ctx, '#fff6d8', V.x, V.y + V.h - fw, V.w, fw);
      R(ctx, '#fff6d8', V.x, V.y, fw, V.h);
      R(ctx, '#fff6d8', V.x + V.w - fw, V.y, fw, V.h);
      dith(ctx, '#f9c74f', V.x + fw, V.y + fw, V.w - fw * 2, 2, 6);
    }
    innerShadow(ctx);
    titleStrip(ctx);
    footerStrip(ctx);
  }

  function tap(x, y) {
    if (!S.open) return false;
    if (S.phase === 'done') { dismiss(); return true; }
    if (S.phase !== 'play') return true;
    if (S.kind === 'dig') digTap();
    else if (S.kind === 'vault') {
      var best = -1, bd = 1e9;
      for (var i = 0; i < S.aims.length; i++) {
        var a = S.aims[i];
        if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
          var d = Math.abs(Math.hypot(x - 240, y - 150) - (a.ring || 42));
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best < 0) {
        var dd = Math.hypot(x - 240, y - 150);
        best = 0; bd = 1e9;
        S.v.rings.forEach(function (r, k) { var q = Math.abs(dd - r.r); if (q < bd) { bd = q; best = k; } });
      }
      vaultRingTap(Math.min(S.v.rings.length - 1, best));
    } else if (S.kind === 'lock') lockTap(x);
    else duelParry();
    return true;
  }
  function a() {
    if (!S.open) return;
    if (S.phase === 'done') { dismiss(); return; }
    if (S.phase !== 'play') return;
    if (S.kind === 'dig') digTap();
    else if (S.kind === 'vault') vaultRingTap(S.v ? 0 : 0);
    else if (S.kind === 'lock') lockTap(V.x + 240);
    else duelParry();
  }
  function down(x, y) {
    S.press = { x: x, y: y, sx: x, sy: y, moved: 0, t: performance.now() };
  }
  function move(x, y) {
    if (!S.press) return;
    S.press.moved += Math.abs(x - S.press.x) + Math.abs(y - S.press.y);
    S.press.x = x; S.press.y = y;
    if (S.kind === 'duel' && S.press.moved > 24 && !S.press.swiped) {
      S.press.swiped = 1;
      duelSwipe(x > S.press.sx ? 1 : -1);
    }
    /* hold to keep the shovel working at a steady rhythm */
    if (S.kind === 'dig' && S.press.moved < 6 && performance.now() - S.press.t > 520) {
      S.press.t = performance.now(); digTap();
    }
  }
  function up(x, y) {
    if (!S.press) return true;
    var p = S.press; S.press = null;
    if (p.moved < 14 && performance.now() - p.t < 700) return tap(x, y);
    return true;
  }

  loadAtlas();

  window.Minigame = {
    open: open, close: close, update: update, draw: draw,
    tap: tap, a: a, down: down, move: move, up: up,
    active: function () { return S.open; }, state: function () { return S; },
    atlasReady: atlasReady, sprites: SPR, view: V
  };
})();
