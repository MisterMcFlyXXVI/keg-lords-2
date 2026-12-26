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
  var ATLAS = { img: null, ready: false, ok: false, duel: false };
  var CELL = 32, DCELL = 128, DCOLS = 4, DY0 = 256;
  var DSPR = {
    duel_hero_0: 0, duel_hero_1: 1, duel_hero_2: 2,
    duel_gilded_0: 3, duel_gilded_1: 4, duel_gilded_2: 5,
    duel_shadow_0: 6, duel_shadow_1: 7, duel_shadow_2: 8,
    duel_ashen_0: 9, duel_ashen_1: 10, duel_ashen_2: 11
  };
  var PAL = window.Viewport ? Viewport.PAL : {
    ink: '#14100d', panel: '#1c2226', panelTop: '#252d33', line: '#343e45',
    steel: '#9aa7b2', steelDk: '#5f6b74', steelLt: '#c5d0d8',
    brass: '#d4a84f', brassDk: '#8a6a22', brassLt: '#f0d089', bone: '#efe3c6', boneDk: '#b9ad94',
    red: '#b04a3c', green: '#7ba86a'
  };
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
    im.onload = function () {
      ATLAS.ready = true; ATLAS.ok = im.width >= 256 && im.height >= 256;
      ATLAS.duel = im.width >= 512 && im.height >= 640;
    };
    im.onerror = function () { ATLAS.ready = true; ATLAS.ok = false; ATLAS.duel = false; };
    im.src = 'assets/minigames.png';
    ATLAS.img = im;
  }
  function cell(name) { return SPR[name] === undefined ? -1 : SPR[name]; }
  /* 128x128 GBA Duel sprites live in rows y=256.. below the legacy 256px table */
  function duelSpr(g, name, x, y, scale) {
    var i = DSPR[name];
    if (i === undefined || !ATLAS.duel) return false;
    var s = scale || 1;
    var col = i % DCOLS, row = Math.floor(i / DCOLS);
    g.drawImage(ATLAS.img, col * DCELL, DY0 + row * DCELL, DCELL, DCELL,
      Math.round(x), Math.round(y), Math.round(DCELL * s), Math.round(DCELL * s));
    return true;
  }
  function duelFoeName(variant, f) {
    var v = variant === 'shadow' || variant === 'ashen' ? variant : 'gilded';
    return 'duel_' + v + '_' + (f | 0);
  }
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
    d: null, v: null, l: null, u: null, press: null,
    opts: null, host: 'self', arenaOn: false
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
    S.kind = opts.kind === 'lock' ? 'lock' : opts.kind === 'vault' ? 'vault' : (opts.kind === 'duel' || opts.kind === 'boss') ? 'duel' : 'dig';
    S.opts = opts; S.host = opts.host || 'self'; S.arenaOn = false;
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
    if (S.arenaOn && window.BossArena) { try { BossArena.close(); } catch (e) { } }
    S.arenaOn = false; S.host = 'self';
    S.open = false; S.phase = 'closed'; S.aims = []; S.parts = [];
    S.d = null; S.v = null; S.l = null; S.u = null;
  }
  function syncArena() {
    if (!window.BossArena) return;
    var st = BossArena.state(); if (!st) return;
    S.phase = st.phase; S.t = st.t; S.hit = !!st.hit; S.paid = st.paid || 0; S.msg = st.msg || '';
    if (st.hero && st.boss) {
      S.u = {
        hp: st.hero.hp, foe: st.boss.phase === 1 ? 3 : st.boss.phase === 2 ? 2 : 1,
        phase: st.boss.state, atk: st.boss.atk, stagger: st.boss.stun, hits: st.stats.dealt,
        parries: st.stats.parries, dodges: st.stats.rolls, whiffs: 0, call: '', callT: 0, callCol: 'brass'
      };
    }
  }
  function openBoss(opts) {
    var o = {}, k;
    opts = opts || {};
    for (k in opts) if (opts.hasOwnProperty(k)) o[k] = opts[k];
    o.kind = 'boss'; o.host = opts.host || 'extras';
    open(o);
  }
  function finishWin() {
    if (S.phase === 'done' || S.phase === 'out') return;
    S.phase = 'done'; S.hit = true;
    if (S.u) { S.u.call = ''; S.u.callT = 0; }
    /* 45 ms hit-stop, 2 px shake, a 2-frame gold flash across the field, then the reward burst */
    punch(2, 45); S.flash = 0.2;
    var DW = duelViewRect();
    emit(DW.x + DW.w / 2, DW.y + DW.h * 0.42, 34, { cols: ['#d4a84f', '#efe3c6', '#f0d089'], speed: 90, up: 40, g: 120, life: 0.9, big: true });
    var paid = 0;
    if (onWin) { try { paid = onWin(S); } catch (e) { } }
    S.paid = paid || S.reward;
  }
  function finishLose() {
    if (S.phase === 'done' || S.phase === 'out') return;
    S.phase = 'done'; S.hit = false;
    if (S.u) { S.u.call = ''; S.u.callT = 0; }
    punch(2, 45);
    var DWL = duelViewRect();
    emit(DWL.x + DWL.w / 2, DWL.y + DWL.h * 0.44, 14, { cols: ['#6b4a2e', '#14100d', '#8a9299'], speed: 55, up: 16, g: 180, life: 0.6 });
    if (onLose) { try { onLose(S); } catch (e) { } }
  }
  function dismiss() {
    if (S.phase === 'done') { S.phase = 'out'; S.t = 0; S.wipe = 0; S.wipeIn = false; sfx('ui'); }
  }

  /* ---------------------------------------------------------------- shell */
  function bezel(ctx) {
    var t = S.t;
    /* brass / bone / steel cabinet: dithered ink wash, steel bevel, brass keylines */
    ctx.globalAlpha = 1;
    dith(ctx, '#0c0f12', 0, 0, W, H, 14);
    dith(ctx, '#14100d', 0, 0, W, H, 7);
    R(ctx, OUT, 5, 5, W - 10, H - 10);
    R(ctx, PAL.steelDk, 7, 7, W - 14, H - 14);
    R(ctx, PAL.panel, 9, 9, W - 18, H - 18);
    dith(ctx, PAL.panelTop, 10, 10, W - 20, H - 20, 4);
    R(ctx, OUT, 13, 13, W - 26, H - 26);
    R(ctx, '#151a1d', 14, 14, W - 28, H - 28);
    /* brass keylines */
    R(ctx, PAL.brassDk, 16, 16, W - 32, 1); R(ctx, PAL.brass, 16, 17, W - 32, 1);
    R(ctx, PAL.brassDk, 16, H - 17, W - 32, 1); R(ctx, PAL.brass, 16, H - 18, W - 32, 1);
    /* corner studs */
    [[15, 15], [W - 19, 15], [15, H - 19], [W - 19, H - 19]].forEach(function (p) {
      R(ctx, OUT, p[0], p[1], 4, 4);
      R(ctx, PAL.brassDk, p[0] + 1, p[1] + 1, 2, 2);
      PX(ctx, PAL.brassLt, p[0] + 1, p[1] + 1);
    });
    panel(ctx, TITLE.x, TITLE.y, TITLE.w, TITLE.h, 'hud');
    panel(ctx, FOOT.x, FOOT.y, FOOT.w, FOOT.h, 'hud');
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
    text(ctx, S.name.length > 44 ? S.name.slice(0, 43) + '.' : S.name, 240, TITLE.y + 6,
      { color: 'brass', align: 'center', shadow: 'dark' });
    var tag = (S.kind === 'dig' ? 'DIG THE MARK' : S.kind === 'vault' ? 'RIDDLE VAULT' :
      S.kind === 'lock' ? (S.curse ? 'CURSED CHEST' : 'PIN TUMBLER') : 'CAPTAIN DUEL');
    text(ctx, tag, 240, TITLE.y + 17, { color: 'steel', align: 'center', shadow: 'dark' });
    text(ctx, '[B] LEAVE', TITLE.x + 7, TITLE.y + 8, { color: 'steel', shadow: 'dark' });
    var rk = S.region.toUpperCase();
    text(ctx, rk, TITLE.x + TITLE.w - 7, TITLE.y + 8, { color: 'steel', align: 'right', shadow: 'dark' });
  }
  function hintText() {
    if (S.arenaOn) return S.phase === 'done' ? 'TAP TO CLOSE' : 'STICK: MOVE. FIRE: SHOOT. SLASH: COUNTER. ROLL: DODGE.';
    if (S.phase === 'done') return 'TAP TO CLOSE';
    if (S.kind === 'dig') return 'TAP WHEN THE MARKER CROSSES THE GOLD SWEET SPOT';
    if (S.kind === 'vault') return 'TAP A RING. [A/D] PICKS, [Z] TURNS IT. SET EVERY RUNE NORTH.';
    if (S.kind === 'lock') return S.l && S.l.stage === 'shanty' ? 'TAP A LANE ON THE BEAT. [A/D] PICKS, [Z] PLAYS.' : 'TAP WHEN THE PIN REACHES THE GOLD SHEAR LINE';
    return (S.u && S.u.atk === 'overhead' && (S.u.phase === 'windup' || S.u.phase === 'window'))
      ? 'RED OVERHEAD: SWIPE LEFT OR RIGHT TO DODGE' : 'TAP IN THE GOLD WINDOW TO PARRY, THEN STRIKE';
  }
  function footerStrip(ctx) {
    text(ctx, hintText(), 240, FOOT.y + 8, { color: S.phase === 'done' ? 'brass' : 'bone', align: 'center', shadow: 'dark' });
  }

  /* ---------------------------------------------------------------- DIG */
  function openDig() {
    var th = themeOf(S.region);
    var zones = [0.5, 0.34, 0.66];
    S.d = {
      depth: 0, need: 3, shift: 0, strikes: 3, marker: 0.12, dir: 1, latched: null,
      zone: clamp(0.17 - S.tier * 0.008, 0.105, 0.17), center: 0.5,
      speed: 0.78 + S.tier * 0.1, swing: 0, dust: 0, shown: 0, tier: S.tier,
      theme: th, chest: S.tier >= 3 ? 'chest_legend' : S.tier >= 2 ? 'chest_captain' : 'chest_wood',
      empty: 0
    };
    S.d.centers = zones;
    if (S.curse) S.d.chest = 'chest_cursed';
  }
  function digTap() {
    var d = S.d; if (!d || d.latched || S.phase !== 'play') return;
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
        d.latched = 'win';                 /* the third strike decides it: ignore late taps */
        d.swing = 0;
        sfx('clunk'); punch(2, 50);
        emit(240, V.y + 168, 10, { cols: ['#fff6d8', '#f9c74f', '#c9d6da'], speed: 90, up: 20, g: 90, life: 0.6 });
        setTimeout(function () {
          if (!S.open || S.kind !== 'dig' || S.d !== d || S.phase !== 'play') return;
          finishWin();
        }, 380);
        d.shown = 3;
      } else d.shown = d.depth;
    } else {
      d.strikes--; d.swing = 0.14; d.marker = 0.12; d.dir = 1;
      S.misses++;
      punch(1, 30); sfx('error');
      emit(240, V.y + 150, 8, { cols: ['#6b4a2e', '#14100d'], speed: 40, up: 20, g: 180, life: 0.4 });
      if (d.strikes <= 0) {
        d.latched = 'lose';
        setTimeout(function () {
          if (!S.open || S.kind !== 'dig' || S.d !== d || S.phase !== 'play') return;
          finishLose();
        }, 180);
      }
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
    if (S.phase !== 'play' || d.latched) return;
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
    var sel = v.sel === undefined ? 0 : clamp(v.sel | 0, 0, v.rings.length - 1);
    v.rings.forEach(function (r, i) {
      var solved = r.step === 0;
      var a = -Math.PI / 2 + r.step * Math.PI / 4;
      ring(g, cx, cy, r.r + 2, r.r - 6, OUT);
      ring(g, cx, cy, r.r + 1, r.r - 5, solved ? '#8a6a22' : '#4a463c');
      ring(g, cx, cy, r.r, r.r - 2, solved ? '#c9a227' : '#6b6a62');
      dith(g, solved ? '#f9c74f' : '#3d3a33', cx - r.r, cy - r.r, r.r * 2, r.r * 2, 2);
      if (i === sel && !v.solved) {
        var groundSel = Math.floor(S.t * 6) % 2 ? '#fff6d8' : '#f9c74f';
        ring(g, cx, cy, r.r + 4, r.r + 3, OUT);
        ring(g, cx, cy, r.r + 2, r.r - 4, groundSel);
      }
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
    if (!v.solved) text(ctx, 'PICK ' + (sel + 1) + '/' + v.rings.length, V.x + 8, V.y + 20, { color: 'teal', shadow: 'dark' });
    if (S.riddle) text(ctx, String(S.riddle).slice(0, 58), 240, V.y + V.h - 12,
      { color: 'teal', align: 'center', shadow: 'dark' });
    /* tap rings: one 56 px box (>=44 CSS px) on each band */
    S.aimC = { x: cx, y: cy };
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
      stage: 'pick', pins: pins, active: 0, picks: 3, shown: 0, sel: 1,
      shanty: null, calm: 0, noteT: 0, hitNotes: 0, resists: 0, lock: false
    };
    if (S.curse) {
      S.l.shanty = { notes: [], spawn: 0, need: 6, lane: [0, 1, 2], hit: 0, resists: 0, line: 168, burst: [0, 0, 0] };
    }
  }
  function lockTap(x, laneIdx) {
    var l = S.l; if (!l || l.lock) return;   /* outcome already latched: ignore extra taps while the finish timer runs */
    if (l.stage === 'pick') {
      var p = l.pins[l.active]; if (!p) return;
      if (Math.abs(p.lift - p.target) < 0.1) {
        p.set = true; p.lift = p.target; l.active++;
        punch(1, 32); sfx('clunk');
        emit(V.x + 210 + 40, V.y + 70 + p.lift * 90, 5, { cols: ['#f9c74f', '#c9d6da'], speed: 40, g: 80, life: 0.35 });
        if (l.active >= l.pins.length) {
          l.lock = true;
          if (S.curse) { l.lock = false; l.stage = 'shanty'; sfx('map'); S.msg = 'THE CHEST WHISPERS. PLAY IT CALM.'; }
          else { sfx('chest'); punch(2, 45); setTimeout(function () { finishWin(); }, 320); }
        }
      } else {
        l.picks--; S.misses++;
        punch(2, 38); sfx('error');
        emit(V.x + 250, V.y + 120, 7, { cols: ['#c9d6da', '#8a6a22'], speed: 50, g: 160, life: 0.4 });
        if (l.picks <= 0) { l.lock = true; setTimeout(function () { finishLose(); }, 200); }
      }
    } else if (l.stage === 'shanty') {
      var lane = typeof laneIdx === 'number' ? clamp(laneIdx | 0, 0, 2) : (x < V.x + 154 ? 0 : x < V.x + 288 ? 1 : 2);
      l.sel = lane;
      var sh = l.shanty, best = null, bd = 1e9;
      for (var i = 0; i < sh.notes.length; i++) {
        var nn = sh.notes[i];
        if (nn.lane !== lane || nn.gone) continue;
        var dd = Math.abs(nn.y - sh.line);
        if (dd < bd) { bd = dd; best = nn; }
      }
      var vpS = window.Viewport, mobS = !!(vpS && vpS.mobile);
      var eXs, eYs;
      if (mobS) { eXs = ((vpS.w || 480) / 3) * (lane + 0.5); eYs = (vpS.portrait ? 140 : 90) + sh.line * (vpS.portrait ? 2 : 0.9); }
      else { eXs = V.x + 150 + lane * 118; eYs = V.y + sh.line; }
      if (best && bd <= 18) {
        best.gone = true; sh.hit++; l.calm = Math.min(1, l.calm + 1 / sh.need);
        if (!sh.burst) sh.burst = [0, 0, 0];
        sh.burst[lane] = 0.42;
        punch(1, 30); sfx('pickup');
        emit(eXs, eYs, 10, { cols: ['#fff6d8', '#8fe8d8', '#f9c74f'], speed: 52, g: 30, life: 0.42 });
        if (sh.hit >= sh.need && !l.won) {
          l.won = true; l.lock = true; sfx('chest'); punch(2, 45);
          calmCurse();
          setTimeout(function () { finishWin(); }, 360);
        }
      } else if (best && bd <= 44) {
        /* only a mistimed tap near the beat line breaks the calm; a stray tap far
           from every note (or a fast double tap) is ignored */
        sh.resists++; S.misses++;
        punch(1, 30); sfx('error');
        emit(eXs, eYs, 7, { cols: ['#a4161a', '#ff5a1a', '#3a2410'], speed: 40, g: 60, life: 0.35 });
        if (sh.resists >= 3 && !l.won) { l.won = true; l.lock = true; setTimeout(function () { finishLose(); }, 180); }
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
  /* ================================================================ SHANTY-SOOTHE vault art kit
     Museum-grade 32-bit GBA pixel kit for the cursed-chest tavern alcove: carved mossy stone
     arches, flickering wall sconces with ordered-dither light pools, hanging rigging + tattered
     banners, ornate brass-and-timber lane tracks, a chunky animated cursed chest and pixel music
     notes. Everything is deterministic from S.t and uses ordered dithering only (no gradients). */
  function hsh(a, b, c) {
    var n = Math.sin(a * 12.9898 + b * 78.233 + (c || 0) * 37.719) * 43758.5453;
    return n - Math.floor(n);
  }
  function stoneBlock(g, x, y, w, h, n, moss) {
    var tone = n < 0.3 ? '#3b2d21' : n < 0.55 ? '#45362a' : n < 0.8 ? '#33261d' : '#4c3c2d';
    R(g, tone, x + 1, y + 1, w - 2, h - 2);
    dith(g, mix(tone, '#c9a878', 0.34), x + 1, y + 1, w - 2, 2, 5);
    dith(g, mix(tone, '#c9a878', 0.2), x + 1, y + 3, w - 2, 2, 2);
    dith(g, '#120c08', x + 1, y + h - 4, w - 2, 3, 6);
    dith(g, '#120c08', x + w - 5, y + 2, 4, h - 3, 4);
    if (n > 0.6) { PX(g, '#1a130e', x + 2, y + 2); PX(g, '#1a130e', x + 3, y + 2); }
    if (n < 0.17) R(g, '#120c08', x + Math.round(w * 0.4), y + 4, 5, 1);
    R(g, '#120c08', x, y, w, 1); R(g, '#120c08', x, y, 1, h);
    if (moss > 0.35) {
      var mw = Math.max(3, Math.round(w * (0.25 + moss * 0.55)));
      dith(g, '#3f6a34', x + 2, y + 1, mw, 3, Math.round(4 + moss * 5));
      dith(g, '#6f9a4a', x + 2, y + 1, Math.max(2, Math.round(mw * 0.6)), 2, Math.round(3 + moss * 3));
      if (moss > 0.7) PX(g, '#9ac46a', x + 3 + Math.round(hsh(x, y, 3) * mw * 0.5), y + 1);
    }
  }
  function stoneWall(g, x0, y0, w, h, t, seed) {
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    R(g, '#1a130e', x0, y0, w, h);
    var bh = 18, bw = 36;
    var rows = Math.ceil(h / bh) + 1;
    for (var r = 0; r < rows; r++) {
      var off = (r & 1) ? 18 : 0;
      for (var bx = x0 - off; bx < x0 + w; bx += bw) {
        var n = hsh(r, Math.round((bx - x0) / bw), seed);
        stoneBlock(g, bx, y0 + r * bh, bw, bh, n, hsh(r * 3 + 1, Math.round((bx - x0) / bw), seed + 9));
      }
    }
    /* damp vignette top + bottom: ordered ink dither, no smooth gradient */
    dith(g, '#0b0705', x0, y0, w, Math.round(h * 0.30), 4);
    dith(g, '#0b0705', x0, y0, w, Math.round(h * 0.16), 6);
    dith(g, '#0b0705', x0, y0 + h - 26, w, 26, 3);
    g.restore();
  }
  function archFill(g, cx, springY, rx, ry, col) {
    for (var y = Math.round(springY - ry); y <= Math.round(springY); y++) {
      var dy = (springY - y) / ry; if (dy < -1) continue;
      var w2 = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
      if (col) R(g, col, cx - w2, y, w2 * 2 + 1, 1);
    }
  }
  function archWidth(rx, ry, springY, y) {
    var dy = (springY - y) / ry; if (Math.abs(dy) > 1) return -1;
    return Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy)));
  }
  /* carved voussoir arch framing a recessed, dithered lit niche */
  function stoneArch(g, cx, baseY, halfW, springY, archH, thick, seed, o) {
    o = o || {};
    var top = springY - archH;
    var R1 = ramp('#5a4a3a');
    var iR = Math.max(1, halfW - thick), iA = Math.max(1, archH - thick);
    /* dark recess fill first (so wedges read cleanly) */
    for (var y = Math.round(springY - iA); y <= baseY; y++) {
      var wi2 = y <= springY ? archWidth(iR, iA, springY, y) : iR;
      if (wi2 < 0) continue;
      var dp = (y - (springY - iA)) / Math.max(1, baseY - (springY - iA));
      var col = dp < 0.22 ? '#100b08' : dp < 0.5 ? '#1d1410' : dp < 0.8 ? '#2a1c15' : '#241812';
      R(g, col, cx - wi2, y, wi2 * 2 + 1, 1);
      if (dp >= 0.2 && dp < 0.28) dith(g, '#1d1410', cx - wi2, y, wi2 * 2 + 1, 1, 5);
      if (dp >= 0.48 && dp < 0.56) dith(g, '#2a1c15', cx - wi2, y, wi2 * 2 + 1, 1, 5);
      if (dp >= 0.78 && dp < 0.84) dith(g, '#241812', cx - wi2, y, wi2 * 2 + 1, 1, 5);
      /* subtle barrel-lit inner floor glow near the bottom of the niche */
      if (dp > 0.7) dith(g, '#4a2f1a', cx - wi2 + 1, y, wi2 * 2 - 1, 1, 4);
    }
    /* outer stone ring rows */
    for (var y2 = Math.round(top); y2 <= springY; y2++) {
      var wo = archWidth(halfW, archH, springY, y2);
      if (wo < 0) continue;
      var wi = archWidth(iR, iA, springY, y2);
      var lw = Math.max(0, wo - wi);
      if (lw <= 0) continue;
      R(g, R1.b, cx - wo, y2, lw, 1);
      R(g, R1.b, cx + wi + 1, y2, lw, 1);
      var rel = (y2 - top) / Math.max(1, archH);
      if (rel < 0.4) {
        dith(g, R1.m, cx - wo, y2, lw, 1, 6);
        dith(g, R1.d, cx + wi + 1, y2, lw, 1, 6);
        dith(g, R1.h, cx - wo + 1, y2, Math.max(1, Math.round(lw * 0.4)), 1, 4);
      } else {
        dith(g, R1.d, cx + wi + 1, y2, lw, 1, 5);
        dith(g, R1.d, cx - wo, y2, lw, 1, 3);
      }
    }
    /* radial ink joints + alternating voussoir tones */
    var N = 11;
    for (var k = 0; k <= N; k++) {
      var a = Math.PI * (k / N);
      var cs = Math.cos(a), sn = Math.sin(a);
      var x0 = cx + cs * iR, y0 = springY - sn * iA;
      var x1 = cx + cs * halfW, y1 = springY - sn * archH;
      if (k > 0 && k < N) line(g, x0, y0, x1, y1, OUT, 2);
      if (k < N) {
        var am = Math.PI * ((k + 0.5) / N);
        var tone = (k & 1) ? '#514234' : '#433528';
        for (var q = 1; q <= 7; q++) {
          var rr = halfW - thick * (q / 8), rh = archH - thick * (q / 8);
          var px2 = Math.round(cx + Math.cos(am) * rr), py2 = Math.round(springY - Math.sin(am) * rh);
          if (py2 < springY - 2) dith(g, tone, px2 - 1, py2 - 1, 3, 3, 4);
        }
      }
    }
    /* outer + inner ink contours */
    for (var y3 = Math.round(top); y3 <= springY; y3++) {
      var w2 = archWidth(halfW + 1, archH + 1, springY, y3);
      if (w2 >= 0) { PX(g, OUT, cx - w2, y3); PX(g, OUT, cx + w2, y3); }
      var w3 = archWidth(iR, iA, springY, y3);
      if (w3 >= 0) { PX(g, '#0a0705', cx - w3, y3); PX(g, '#0a0705', cx + w3, y3); }
    }
    for (var y4 = springY + 1; y4 <= baseY; y4++) {
      PX(g, '#0a0705', cx - iR, y4); PX(g, '#0a0705', cx + iR, y4);
    }
    /* moss drips on the arch stonework */
    if (o.moss !== false) {
      for (var m = 0; m < 6; m++) {
        var mm = hsh(m, seed, 4);
        var ang = 0.25 + mm * (Math.PI - 0.5);
        var mx2 = Math.round(cx - Math.cos(ang) * (halfW - thick * 0.5));
        var my2 = Math.round(springY - Math.sin(ang) * (archH - thick * 0.5));
        dith(g, mm > 0.5 ? '#3f6a34' : '#2f5230', mx2 - 2, my2 - 1, 6 + Math.round(mm * 6), 4, 6);
        PX(g, '#8fbe62', mx2, my2 - 1);
        if (mm > 0.6) R(g, '#3f6a34', mx2 + 2, my2 + 2, 1, 4 + Math.round(hh2(seed, m) * 4));
      }
    }
    /* carved plinth under the niche (unless the bay runs to the rail) */
    if (o.plinth !== false) {
      var pR = ramp('#5a4a3a');
      R(g, OUT, cx - halfW - 2, baseY, halfW * 2 + 5, 11);
      R(g, pR.d, cx - halfW, baseY + 1, halfW * 2 + 1, 9);
      R(g, pR.b, cx - halfW, baseY + 1, halfW * 2 + 1, 3);
      dith(g, pR.m, cx - halfW + 2, baseY + 1, halfW * 2 - 3, 3, 5);
      dith(g, '#000000', cx - halfW + 2, baseY + 7, halfW * 2 - 3, 3, 6);
      for (var d = 0; d < 4; d++) {
        var dx2 = cx - halfW + 5 + Math.round(hsh(d, seed, 11) * (halfW * 2 - 10));
        R(g, d & 1 ? '#3f6a34' : '#2f5230', dx2, baseY + 1, 2, 2 + Math.round(hsh(d, seed, 13) * 4));
      }
    }
  }
  function hh2(a, b) { return hsh(a * 7 + 1, b * 5 + 3, 9); }
  function stonePillar(g, cx, topY, botY, w, seed) {
    var hw = Math.round(w / 2) + 2;
    R(g, OUT, cx - hw - 1, topY, (hw + 1) * 2, botY - topY);
    for (var y = topY, bi = 0; y < botY; y += 16, bi++) {
      var n = hsh(bi, seed, 2);
      var tone = bi & 1 ? '#5a4a38' : '#6c5a44';
      R(g, tone, cx - hw + 1, y + 1, hw * 2 - 2, 15);
      dith(g, mix(tone, '#c9a878', 0.35), cx - hw + 2, y + 1, hw * 2 - 4, 3, 5);
      dith(g, '#120c08', cx - hw + 1, y + 12, hw * 2 - 2, 4, 5);
      dith(g, '#120c08', cx + Math.round(hw * 0.3), y + 1, Math.round(hw * 0.7), 15, 4);
      R(g, '#120c08', cx - hw, y, hw * 2, 1);
      if (n > 0.5) {
        dith(g, '#3f6a34', cx - hw + 2, y + 2, Math.round(hw * 1.1), 4, 5);
        if (n > 0.78) PX(g, '#8fbe62', cx - hw + 3, y + 2);
      }
      // fluting: two carved vertical grooves
      R(g, '#120c08', cx - Math.round(hw * 0.45), y + 2, 1, 13);
      PX(g, '#b09468', cx - Math.round(hw * 0.45) + 1, y + 2);
      PX(g, '#b09468', cx - Math.round(hw * 0.45) + 1, y + 7);
    }
    /* capital + base blocks */
    R(g, OUT, cx - hw - 3, topY - 4, (hw + 3) * 2, 8);
    R(g, '#8a7458', cx - hw - 2, topY - 3, (hw + 2) * 2, 6);
    R(g, '#c9ae84', cx - hw - 2, topY - 3, (hw + 2) * 2, 1);
    dith(g, '#3a2c1e', cx - hw - 2, topY + 1, (hw + 2) * 2, 2, 6);
    R(g, OUT, cx - hw - 3, botY - 5, (hw + 3) * 2, 9);
    R(g, '#6c5a44', cx - hw - 2, botY - 4, (hw + 2) * 2, 7);
    dith(g, '#c9ae84', cx - hw - 2, botY - 4, (hw + 2) * 2, 2, 5);
  }
  function shantySconce(g, x, y, t, seed) {
    var fl = Math.sin(t * 11 + seed * 2.3), fl2 = Math.sin(t * 17.7 + seed * 1.1);
    var rad = 26 + Math.round(fl * 3 + fl2 * 1);
    /* ordered dither light pool: stacked discs, no smooth canvas gradient */
    dithDisc(g, '#5a2c10', x, y + 4, rad + 14, 3);
    dithDisc(g, '#a5581c', x, y + 4, rad + 4, 4);
    dithDisc(g, '#e08a2a', x, y + 3, rad - 3, 5);
    dithDisc(g, '#ffb84a', x, y + 2, Math.round(rad * 0.6), 6);
    dithDisc(g, '#ffe7a6', x, y + 1, Math.round(rad * 0.3), 7);
    /* iron wall plate, bracket arm and torch cup */
    R(g, OUT, x - 9, y + 3, 18, 6);
    R(g, '#3b3b44', x - 8, y + 4, 16, 4);
    R(g, '#7c8794', x - 7, y + 4, 12, 1);
    PX(g, '#c5d0d8', x - 6, y + 4);
    R(g, OUT, x - 3, y + 8, 6, 9);
    R(g, '#2a2a32', x - 2, y + 9, 4, 7);
    PX(g, '#8a94a0', x - 2, y + 9); PX(g, '#8a94a0', x - 2, y + 13);
    R(g, OUT, x - 7, y - 2, 14, 7);
    R(g, '#6e4a18', x - 6, y - 1, 12, 5);
    R(g, '#c99a38', x - 6, y - 1, 12, 2);
    R(g, '#f0d089', x - 5, y - 1, 8, 1);
    PX(g, '#fff6d8', x - 4, y - 1);
    R(g, '#3b2410', x - 5, y + 1, 10, 2);
    /* layered flame: swaying rows, hot core, dark red rim embers */
    var rows = 15 + ((Math.floor(t * 9 + seed * 4) & 1) ? 2 : 0);
    for (var i = 0; i < rows; i++) {
      var yy = y - 2 - i, kk = i / rows;
      var ww = Math.max(1, Math.round((1 - kk) * 12 + Math.sin(t * 13 + i * 0.9 + seed) * 1.4));
      var dx = Math.round(Math.sin(t * 8.5 + i * 0.55 + seed * 2) * (0.4 + kk * 2.6));
      var col = i < 3 ? '#e85a1c' : i < 6 ? '#ff8a1c' : i < 9 ? '#ffc247' : i < 12 ? '#ffe7a6' : '#fffdf0';
      R(g, col, x - Math.round(ww / 2) + dx, yy, ww, 1);
      if (i < 7) { PX(g, '#ff5a1a', x - Math.round(ww / 2) - 1 + dx, yy); PX(g, '#ffb347', x + Math.round(ww / 2) + dx, yy); }
    }
    for (var e = 0; e < 3; e++) {
      var ph = (t * (0.5 + e * 0.17) + seed * 0.3 + e * 0.31) % 1;
      var ex = x + Math.round(Math.sin(t * 3 + e * 2 + seed) * 6);
      var ey = y - 10 - Math.round(ph * 26);
      R(g, e === 0 ? '#ffe08a' : '#ff8a1c', ex, ey, 1, 1);
    }
  }
  function ropeSwag(g, x0, y0, x1, y1, sag, t, seed) {
    var px = x0, py = y0;
    for (var i = 1; i <= 30; i++) {
      var k = i / 30;
      var xx = x0 + (x1 - x0) * k;
      var yy = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag + Math.sin(t * 1.6 + seed + k * 6) * 0.8;
      line(g, px, py, xx, yy, OUT, 3);
      line(g, px, py, xx, yy, '#a5854a', 1);
      if (i % 3 === 0) PX(g, '#e8c882', Math.round(xx), Math.round(yy));
      px = xx; py = yy;
    }
    /* hanging knots */
    for (var n = 1; n <= 2; n++) {
      var kx = Math.round(x0 + (x1 - x0) * (n / 3));
      var ky = Math.round(y0 + (y1 - y0) * (n / 3) + Math.sin((n / 3) * Math.PI) * sag);
      R(g, OUT, kx - 2, ky - 1, 5, 5);
      R(g, '#c9a878', kx - 1, ky, 3, 3);
      PX(g, '#fff0c8', kx - 1, ky);
    }
  }
  function tatterBanner(g, x, y, w, h, t, seed, colA, colB) {
    R(g, OUT, x - 3, y - 3, w + 6, 4);
    R(g, '#7a6a4a', x - 2, y - 2, w + 4, 2);
    var sway = Math.round(Math.sin(t * 1.7 + seed) * 1.2);
    for (var j = 0; j < h; j++) {
      var yy = y + j;
      var inset = Math.round(j * 0.07);
      var x0 = x + inset + sway, ww = w - inset * 2;
      if (j >= h - 9) {
        var cut = Math.round(((j - (h - 9)) / 9) * (ww / 2 - 2));
        R(g, OUT, x0 - 1, yy, cut + 2, 1);
        R(g, OUT, x0 + ww - cut - 1, yy, cut + 2, 1);
        R(g, colA, x0, yy, Math.max(0, cut), 1);
        R(g, colA, x0 + ww - cut, yy, Math.max(0, cut), 1);
        if (cut > 0) { R(g, OUT, x0 - 1, yy, 1, 1); R(g, OUT, x0 + ww, yy, 1, 1); }
        if (cut > 2) PX(g, colB, x0 + 1, yy);
        continue;
      }
      R(g, colA, x0, yy, ww, 1);
      for (var i = 0; i < ww; i++) {
        var fx = i / Math.max(1, ww - 1);
        var fold = Math.sin(fx * Math.PI * 3 + j * 0.09 + seed);
        if (fold > 0.55) { PX(g, colB, x0 + i, yy); if (((i + j) & 1) === 0) PX(g, mix(colB, '#fff6d8', 0.35), x0 + i, yy); }
        else if (fold < -0.4) { PX(g, '#0f0a08', x0 + i, yy); if (((i + j) & 1) === 0) PX(g, mix(colA, '#000000', 0.4), x0 + i, yy); }
      }
      R(g, OUT, x0 - 1, yy, 1, 1); R(g, OUT, x0 + ww, yy, 1, 1);
    }
    /* brass rod caps */
    R(g, OUT, x - 5, y - 4, 4, 6); R(g, '#c99a38', x - 4, y - 3, 2, 4); PX(g, '#fff6d8', x - 4, y - 3);
    R(g, OUT, x + w + 1, y - 4, 4, 6); R(g, '#c99a38', x + w + 2, y - 3, 2, 4); PX(g, '#fff6d8', x + w + 2, y - 3);
    /* sewn rune mark on the cloth */
    var ex = x + Math.round(w / 2) + sway, ey = y + Math.round(h * 0.34);
    R(g, OUT, ex - 3, ey - 3, 7, 7); R(g, '#d8ac44', ex - 2, ey - 2, 5, 5); R(g, '#fff6d8', ex - 1, ey - 2, 2, 2);
  }
  function laneTrack(g, cx, topY, lineY, lane, sel, t) {
    var colIdx = lane === 0 ? '#4a8fc0' : lane === 1 ? '#c04a3a' : '#5ab06a';
    var hiIdx = lane === 0 ? '#9fd8ff' : lane === 1 ? '#ff9a7a' : '#b0e8b0';
    var hw2 = 20;
    /* recessed timber trough with 1px ink borders */
    R(g, OUT, cx - hw2 - 2, topY, hw2 * 2 + 4, lineY - topY);
    R(g, '#3a2414', cx - hw2, topY, hw2 * 2, lineY - topY);
    dith(g, '#55351e', cx - hw2 + 2, topY, hw2 * 2 - 4, lineY - topY, 4);
    dith(g, '#1e120a', cx - hw2 + 6, topY, hw2 * 2 - 12, lineY - topY, 5);
    /* cross ties every 14px with lit top edge */
    for (var yy = topY + 8; yy < lineY - 4; yy += 14) {
      R(g, OUT, cx - hw2, yy, hw2 * 2, 3);
      R(g, '#6e4a2a', cx - hw2 + 1, yy + 1, hw2 * 2 - 2, 1);
      PX(g, '#b08044', cx - hw2 + 1, yy + 1);
    }
    /* twin brass guide rails */
    [-hw2 + 4, hw2 - 5].forEach(function (dx) {
      R(g, OUT, cx + dx - 1, topY, 4, lineY - topY);
      R(g, '#8a6a22', cx + dx, topY, 2, lineY - topY);
      R(g, '#d8ac44', cx + dx, topY, 1, lineY - topY);
      for (var ry2 = topY + 6; ry2 < lineY; ry2 += 22) {
        R(g, '#f6de8a', cx + dx, ry2, 1, 2);
        PX(g, '#fff8e0', cx + dx, ry2);
      }
    });
    /* lane colour ribbon down the centre with bead studs */
    R(g, OUT, cx - 3, topY, 4, lineY - topY);
    R(g, colIdx, cx - 2, topY, 2, lineY - topY);
    for (var by = topY + 4; by < lineY; by += 9) {
      PX(g, hiIdx, cx - 2, by); PX(g, '#fff6d8', cx - 2, by + 1);
    }
    /* top finial: brass plaque arch + coloured gem */
    R(g, OUT, cx - 14, topY - 10, 29, 14);
    R(g, '#8a6a22', cx - 12, topY - 8, 25, 10);
    R(g, '#d8ac44', cx - 12, topY - 8, 25, 2);
    R(g, '#f6de8a', cx - 10, topY - 8, 16, 1);
    R(g, OUT, cx - 5, topY - 7, 11, 8);
    R(g, colIdx, cx - 4, topY - 6, 9, 6);
    dith(g, hiIdx, cx - 4, topY - 6, 9, 3, 5);
    PX(g, '#fff6d8', cx - 3, topY - 5);
    /* keeper bead at the beat line (glows when lane selected) */
    var selGlow = sel && (Math.floor(t * 6) % 2 === 0);
    R(g, OUT, cx - 13, lineY - 8, 27, 16);
    R(g, sel ? (selGlow ? '#fff6d8' : '#f6de8a') : '#8a6a22', cx - 11, lineY - 6, 23, 12);
    R(g, sel ? '#d8ac44' : '#5a3f14', cx - 9, lineY - 4, 19, 8);
    R(g, OUT, cx - 6, lineY - 3, 13, 6);
    R(g, colIdx, cx - 5, lineY - 2, 11, 4);
    dith(g, hiIdx, cx - 5, lineY - 2, 11, 2, 5);
    PX(g, '#fff6d8', cx - 4, lineY - 2);
    if (sel) {
      /* pulsing selection brackets: chunky pixel chevrons, no hairlines */
      var br = Math.floor(t * 6) % 2 ? '#fff6d8' : '#f0d089';
      [[topY - 16, 0], [lineY + 10, 1]].forEach(function (b) {
        R(g, OUT, cx - 16, b[0] - 1, 33, 5);
        R(g, br, cx - 14, b[0], 29, 3);
        R(g, '#fff6d8', cx - 10, b[0], 12, 1);
        R(g, OUT, cx - 19, b[0], 3, 5); R(g, OUT, cx + 16, b[0], 3, 5);
        R(g, br, cx - 18, b[0] + 1, 1, 3); R(g, br, cx + 17, b[0] + 1, 1, 3);
      });
    }
  }
  function beatRail(g, x0, x1, y, t) {
    R(g, OUT, x0, y - 5, x1 - x0, 13);
    R(g, '#4a3018', x0 + 1, y - 4, x1 - x0 - 2, 11);
    dith(g, '#6e4a2a', x0 + 2, y - 4, x1 - x0 - 4, 4, 5);
    R(g, '#3b2410', x0 + 2, y + 4, x1 - x0 - 4, 3);
    R(g, '#8a6a22', x0 + 1, y, x1 - x0 - 2, 3);
    R(g, '#d8ac44', x0 + 1, y, x1 - x0 - 2, 2);
    R(g, '#f6de8a', x0 + 2, y, x1 - x0 - 4, 1);
    dith(g, '#fff8e0', x0 + 2, y, x1 - x0 - 4, 1, 5);
    for (var i = x0 + 9; i < x1 - 4; i += 18) {
      R(g, OUT, i - 1, y - 3, 3, 9);
      PX(g, '#fff6d8', i, y - 2); PX(g, '#fff6d8', i, y);
    }
  }
  function lanePlaque(g, cx, y, lane, sc) {
    var colTxt = lane === 0 ? 'teal' : lane === 1 ? 'red' : 'green';
    var gem = lane === 0 ? '#4a8fc0' : lane === 1 ? '#c04a3a' : '#5ab06a';
    var gemH = lane === 0 ? '#9fd8ff' : lane === 1 ? '#ff9a7a' : '#b0e8b0';
    var w = sc === 2 ? 106 : 70, h = sc === 2 ? 26 : 16;
    R(g, OUT, cx - w / 2 - 1, y - 1, w + 2, h + 2);
    R(g, '#3b2a16', cx - w / 2, y, w, h);
    R(g, '#8a6a22', cx - w / 2 + 1, y + 1, w - 2, sc === 2 ? 2 : 1);
    R(g, '#d8ac44', cx - w / 2 + 2, y + 1, w - 6, 1);
    R(g, '#241a10', cx - w / 2 + 2, y + (sc === 2 ? 4 : 2), w - 4, h - (sc === 2 ? 6 : 3));
    dith(g, '#4a3018', cx - w / 2 + 3, y + (sc === 2 ? 5 : 3), w - 6, h - (sc === 2 ? 8 : 5), 4);
    var gx2 = cx - w / 2 + (sc === 2 ? 13 : 9), gy2 = y + Math.round(h / 2);
    R(g, OUT, gx2 - 4, gy2 - 4, 8, 8);
    R(g, gem, gx2 - 3, gy2 - 3, 6, 6);
    R(g, gemH, gx2 - 2, gy2 - 3, 3, 2);
    PX(g, '#fff6d8', gx2 - 3, gy2 - 3);
    var rx3 = cx + w / 2 - (sc === 2 ? 10 : 7);
    R(g, OUT, rx3 - 1, gy2 - 2, 3, 3); PX(g, '#fff6d8', rx3 - 1, gy2 - 1);
    text(g, ['SORROW', 'RAGE', 'GROGS'][lane], cx + (sc === 2 ? 4 : 3), y + (sc === 2 ? 6 : 4), { color: colTxt, align: 'center', scale: sc, shadow: 'dark' });
  }
  function woodFloor(g, x0, y0, w, h, t, seed) {
    if (h <= 0) return;
    R(g, '#1e130c', x0, y0, w, h);
    var ph = 16;
    for (var r = 0, ry = y0; ry < y0 + h; ry += ph, r++) {
      for (var px = x0 - ((r & 1) ? 24 : 0); px < x0 + w; px += 56) {
        var n = hsh(r, Math.round(px / 56), seed || 2);
        var tone = n < 0.33 ? '#3a2414' : n < 0.66 ? '#4a2f1a' : '#56361e';
        var bx = Math.max(x0, px) + 1, bw = Math.min(55, x0 + w - px - 1);
        if (bw <= 0) continue;
        R(g, tone, bx, ry + 1, bw, ph - 2);
        dith(g, mix(tone, '#d8a870', 0.32), bx + 1, ry + 1, Math.min(bw - 2, 52), 2, 5);
        dith(g, '#241408', bx + 6 + Math.floor(n * 20), ry + 6 + (r & 1) * 3, 14, 1, 6);
        dith(g, '#7a5632', bx + 20, ry + 10, 9, 1, 4);
        R(g, OUT, bx + 3, ry + 4, 2, 2); PX(g, '#c9a878', bx + 3, ry + 4);
      }
      R(g, '#120b07', x0, ry, w, 1);
    }
    dith(g, '#0b0705', x0, y0, w, Math.min(14, Math.round(h * 0.4)), 6);
    dith(g, '#0b0705', x0, y0, w, Math.min(7, Math.round(h * 0.2)), 9);
    R(g, '#c9ae84', x0, y0, w, 1);
    R(g, '#120b07', x0, y0 + 1, w, 1);
  }
  function drawMusicNote(g, x, y, s, col, hi) {
    x = Math.round(x); y = Math.round(y); s = s || 1;
    function P2(c, dx, dy, w, h) { R(g, c, x + dx * s, y + dy * s, (w || 1) * s, (h || 1) * s); }
    /* ink footprint */
    P2(OUT, -1, 4, 5, 5); P2(OUT, 2, -1, 3, 7); P2(OUT, 4, -1, 3, 4);
    /* note head, stem, flag */
    P2(col, 0, 5, 4, 3); P2(hi, 0, 5, 2, 1); P2(mix(col, '#000000', 0.45), 1, 7, 3, 1);
    P2(col, 3, 0, 1, 6); P2(hi, 3, 0, 1, 2);
    P2(col, 4, 0, 2, 2); P2(hi, 4, 0, 1, 1);
  }
  function drawConcertina(g, cx, baseY, t, scale, riseMax, glowCol) {
    scale = scale || 1; riseMax = riseMax === undefined ? 40 : riseMax;
    var w = 32 * scale, h = 32 * scale;
    /* warm ordered-dither halo + grounded contact shadow */
    dithDisc(g, '#8a4a1c', cx, baseY - Math.round(h * 0.45), Math.round(w * 0.85), 3);
    dithDisc(g, glowCol || '#d8a040', cx, baseY - Math.round(h * 0.45), Math.round(w * 0.62), 4);
    dithEllipse(g, '#07090c', cx, baseY + 1, Math.round(w * 0.52), Math.max(2, Math.round(4 * scale)), 6);
    dithEllipse(g, '#000000', cx, baseY, Math.round(w * 0.4), Math.max(1, Math.round(2 * scale)), 10);
    var ok = spr(g, 'concertina', cx - w / 2, baseY - h, scale);
    if (!ok) {
      R(g, OUT, cx - 16 * scale, baseY - 24 * scale, 32 * scale, 22 * scale);
      R(g, '#8a3a2a', cx - 15 * scale, baseY - 23 * scale, 30 * scale, 20 * scale);
      R(g, '#d8ac44', cx - 15 * scale, baseY - 23 * scale, 30 * scale, 2 * scale);
      for (var i = 0; i < 4; i++) R(g, '#efe3c6', cx - 11 * scale + i * 6 * scale, baseY - 18 * scale, 2 * scale, 12 * scale);
    }
    /* floating pixel music notes rising from the bellows */
    for (var n = 0; n < 5; n++) {
      var ph = ((t * 0.32 + n * 0.21) % 1);
      var nx = cx + Math.round(Math.sin(t * 1.4 + n * 2.1) * (8 * scale + 3)) + Math.round((n - 2) * 6 * scale);
      var ny = baseY - h - 2 - Math.round(ph * riseMax);
      var cols = ['#f6de8a', '#8fe8d8', '#ffb08a', '#efe3c6', '#f6de8a'];
      var his = ['#fff8e0', '#e0fff8', '#ffe0cc', '#ffffff', '#fff8e0'];
      if (ph < 0.86) drawMusicNote(g, nx, ny, Math.max(1, Math.round(scale * 1.05)), cols[n % 5], his[n % 5]);
    }
  }
  var CHEST_IMG = {};
  function curseChestImg(curse) {
    var key = curse === 'rage' ? 'rage' : curse === 'grogs' ? 'grogs' : 'sorrow';
    if (CHEST_IMG[key]) return CHEST_IMG[key];
    var CW = 72, CH = 66;
    var img = outlined(CW, CH, function (g) {
      var cx = 36, base = 58;
      var isR = key === 'rage', isG = key === 'grogs';
      var wD = isR ? '#2a120c' : isG ? '#1f2818' : '#221a20';
      var wB = isR ? '#4e2414' : isG ? '#3a4a2a' : '#473848';
      var wM = isR ? '#7e3e1e' : isG ? '#61763e' : '#6c5a70';
      var wH = isR ? '#c0662c' : isG ? '#9db064' : '#a293ae';
      var wS = isR ? '#ffb060' : isG ? '#d8e8a0' : '#d4c8e0';
      var bD = isR ? '#5a2410' : isG ? '#2a3a22' : '#223a54';
      var bB = isR ? '#b0501c' : isG ? '#4a6a3a' : '#3f6a98';
      var bM = isR ? '#ff8a30' : isG ? '#8ab060' : '#72a8d8';
      var bH = isR ? '#ffd070' : isG ? '#c8e090' : '#b8e0ff';
      var bS = '#fff8e0';
      var y, kk, hw, x;
      /* lid dome rows 10..28 */
      for (y = 10; y <= 28; y++) {
        kk = (y - 10) / 18;
        hw = Math.round(19 + 12 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - kk, 2))));
        R(g, wB, cx - hw, y, hw * 2 + 1, 1);
        dith(g, wM, cx - hw + 1, y, Math.round(hw * 0.9), 1, 6);
        if (y < 15) dith(g, wH, cx - hw + 2, y, Math.round(hw * 0.5), 1, 6);
        dith(g, wD, cx + Math.round(hw * 0.25), y, Math.round(hw * 0.75), 1, 5);
        dith(g, wD, cx + Math.round(hw * 0.55), y, Math.round(hw * 0.45), 1, 7);
        if (y >= 26) dith(g, '#120a08', cx - hw, y, hw * 2 + 1, 1, 6);
      }
      /* curved plank seams on the dome */
      [-15, 0, 15].forEach(function (sx) {
        for (var yy = 11; yy <= 27; yy++) {
          var k2 = (yy - 10) / 18;
          var hw2 = Math.round(19 + 12 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - k2, 2))));
          var xx = cx + Math.round(sx * (hw2 / 31));
          R(g, wD, xx, yy, 1, 1);
          if (yy > 12) PX(g, wS, xx + 1, yy);
        }
      });
      /* specular glint dashes on the dome */
      R(g, wS, cx - 17, 14, 5, 1); PX(g, wS, cx - 19, 15); R(g, wH, cx - 12, 13, 4, 1);
      R(g, '#fff8f0', cx - 5, 12, 3, 1);
      /* body rows 30..58 */
      for (y = 30; y <= base; y++) {
        var kb = (y - 30) / (base - 30);
        var hwb = Math.round(31 - kb * 2);
        R(g, wB, cx - hwb, y, hwb * 2 + 1, 1);
        dith(g, wM, cx - hwb + 1, y, Math.round(hwb * 0.75), 1, 5);
        dith(g, wH, cx - hwb + 2, y, Math.round(hwb * 0.30), 1, 4);
        dith(g, wD, cx + Math.round(hwb * 0.35), y, Math.round(hwb * 0.65), 1, 5);
        dith(g, wD, cx + Math.round(hwb * 0.68), y, Math.round(hwb * 0.32), 1, 7);
        if (y < 34) dith(g, '#120a08', cx - hwb, y, hwb * 2 + 1, 1, 7);
        if (y >= base - 3) dith(g, '#0d0806', cx - hwb, y, hwb * 2 + 1, 1, 6);
      }
      /* body plank seams */
      [-16, 0, 16].forEach(function (sx, si) {
        for (var yy = 31; yy <= base; yy++) {
          var xx = cx + sx + Math.round(Math.sin(yy * 0.5 + si) * 0.7);
          R(g, wD, xx, yy, 1, 1);
          if (((yy + si) % 3) !== 0) PX(g, wS, xx + 1, yy);
        }
      });
      /* wood grain dashes */
      for (var gi = 0; gi < 16; gi++) {
        var gx = cx - 26 + Math.round(hsh(gi, 3, 1) * 52), gy = 34 + Math.round(hsh(gi, 5, 2) * 22);
        R(g, hsh(gi, 7, 3) > 0.5 ? wD : wH, gx, gy, 2 + Math.round(hsh(gi, 9, 4) * 3), 1);
      }
      /* vertical brass straps on the body + rivets */
      [-23, 17].forEach(function (bx) {
        for (var yy = 31; yy <= base; yy++) {
          R(g, bD, cx + bx, yy, 6, 1);
          R(g, bB, cx + bx + 1, yy, 4, 1);
          R(g, bM, cx + bx + 1, yy, 1, 1);
          if (((yy + bx) & 1) === 0) PX(g, bH, cx + bx + 2, yy);
        }
        [35, 45, 54].forEach(function (ry) {
          R(g, OUT, cx + bx + 2, ry, 2, 2); PX(g, bS, cx + bx + 2, ry);
        });
      });
      /* lid straps follow the dome */
      [-23, 17].forEach(function (bx) {
        for (var yy = 12; yy <= 29; yy++) {
          var k2 = (yy - 10) / 18;
          var hw2 = Math.round(19 + 12 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - k2, 2))));
          var x0 = cx + Math.round(bx * (hw2 / 31));
          R(g, bD, x0, yy, 6, 1);
          R(g, bB, x0 + 1, yy, 4, 1);
          R(g, bM, x0 + 1, yy, 1, 1);
          if (((yy + bx) & 1) === 0) PX(g, bH, x0 + 2, yy);
        }
      });
      /* horizontal rim band across lid bottom / body top */
      for (x = cx - 31; x <= cx + 31; x++) {
        R(g, bD, x, 27, 1, 5);
        R(g, bB, x, 28, 1, 3);
        PX(g, bM, x, 28);
        if ((x & 1) === 0) PX(g, bH, x, 29);
      }
      for (var rx2 = cx - 27; rx2 <= cx + 27; rx2 += 9) {
        R(g, OUT, rx2, 29, 2, 2); PX(g, bS, rx2, 29);
      }
      R(g, '#0a0606', cx - 30, 30, 61, 1);
      /* corner brackets */
      [[cx - 31, 31], [cx + 24, 31], [cx - 29, base - 6], [cx + 23, base - 6]].forEach(function (p) {
        R(g, OUT, p[0] - 1, p[1] - 1, 9, 8);
        R(g, bD, p[0], p[1], 7, 6);
        R(g, bB, p[0] + 1, p[1] + 1, 5, 4);
        PX(g, bH, p[0] + 1, p[1] + 1); PX(g, bS, p[0] + 2, p[1] + 1);
        R(g, OUT, p[0] + 2, p[1] + 2, 2, 2);
      });
      /* lock escutcheon */
      R(g, OUT, cx - 8, 34, 17, 19);
      R(g, bD, cx - 7, 35, 15, 17);
      R(g, bB, cx - 6, 36, 13, 15);
      R(g, bM, cx - 6, 36, 13, 2);
      R(g, bH, cx - 5, 36, 9, 1);
      R(g, bS, cx - 4, 36, 2, 1);
      if (isR) {
        R(g, '#5a1408', cx - 2, 39, 5, 5);
        R(g, '#ff7a1c', cx - 1, 40, 3, 3); PX(g, '#ffd070', cx, 41); PX(g, '#fff8e0', cx - 1, 40);
      } else if (isG) {
        R(g, '#1f2a14', cx - 3, 39, 7, 7);
        R(g, '#c8e090', cx - 2, 40, 5, 5);
        R(g, '#fff8e0', cx - 2, 40, 5, 2); PX(g, '#5a2a10', cx, 43); PX(g, '#5a2a10', cx + 1, 44);
      } else {
        R(g, '#102a44', cx - 3, 39, 7, 8);
        R(g, '#2a6aa8', cx - 2, 40, 5, 6);
        R(g, '#7ec8ff', cx - 1, 41, 3, 4);
        R(g, '#d4f0ff', cx - 1, 41, 2, 2);
        PX(g, '#ffffff', cx - 1, 41);
      }
      R(g, '#0d0806', cx - 4, 51, 9, 1);
      /* feet */
      [[cx - 27, base - 3], [cx + 17, base - 3]].forEach(function (f) {
        R(g, OUT, f[0] - 1, f[1], 12, 6);
        R(g, bD, f[0], f[1] + 1, 10, 4);
        R(g, bB, f[0] + 1, f[1] + 1, 8, 2);
        PX(g, bH, f[0] + 1, f[1] + 1);
      });
      /* curse details baked onto the vessel */
      if (isR) {
        [[[-24, 20], [-14, 22], [-8, 19], [-2, 23]], [[10, 22], [16, 19], [22, 23], [28, 20]], [[-26, 40], [-20, 44], [-24, 50], [-18, 54]], [[20, 36], [26, 40], [22, 46], [28, 50]]].forEach(function (pts) {
          var i;
          for (i = 1; i < pts.length; i++) line(g, cx + pts[i - 1][0], pts[i - 1][1], cx + pts[i][0], pts[i][1], '#7a2408', 2);
          for (i = 1; i < pts.length; i++) line(g, cx + pts[i - 1][0], pts[i - 1][1], cx + pts[i][0], pts[i][1], '#ff8a1c', 1);
        });
      } else if (isG) {
        for (var fi = 0; fi < 7; fi++) {
          var fx = cx - 26 + Math.round(hsh(fi, 21, 5) * 52), fy = 12 + Math.round(hsh(fi, 23, 6) * 42);
          R(g, '#c8e090', fx, fy, 4, 2); PX(g, '#fff8e0', fx + 1, fy - 1); PX(g, '#8ab060', fx + 2, fy + 2);
        }
      } else {
        for (var ti = 0; ti < 6; ti++) {
          var tx = cx - 26 + Math.round(hsh(ti, 31, 5) * 52);
          R(g, '#7ec8ff', tx, 28, 2, 3 + (ti & 1)); PX(g, '#d4f0ff', tx, 29);
        }
      }
    });
    CHEST_IMG[key] = img;
    return img;
  }
  function drawCurseChest(g, cx, baseY, curse, t, calm, scale) {
    scale = scale || 1;
    var key = curse === 'rage' ? 'rage' : curse === 'grogs' ? 'grogs' : 'sorrow';
    var img = curseChestImg(key);
    var bob = Math.round(Math.sin(t * 2.2) * 1.6 * Math.max(0.8, scale));
    var cxm = Math.round(cx);
    var aura = key === 'sorrow' ? '#3a86d0' : key === 'rage' ? '#e0601c' : '#6ea83c';
    var aura2 = key === 'sorrow' ? '#8fd0ff' : key === 'rage' ? '#ffb347' : '#c8e080';
    var aura3 = key === 'sorrow' ? '#d4f0ff' : key === 'rage' ? '#ffe7a6' : '#f0f6c8';
    var cy = baseY - Math.round(32 * scale) + bob;
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    var asc = Math.min(scale, 1.4);   /* cap the aura footprint so big phone chests do not wash the UI */
    /* ordered-dither curse aura: layered discs, no smooth canvas gradient */
    dithDisc(g, aura, cx, cy, Math.round((48 + pulse * 5) * asc), 2);
    dithDisc(g, aura, cx, cy, Math.round((40 + pulse * 4) * asc), 3);
    dithDisc(g, aura2, cx, cy, Math.round((31 + pulse * 3) * asc), 4);
    dithDisc(g, aura2, cx, cy, Math.round(23 * asc), 5);
    if (key === 'rage') dithDisc(g, aura3, cx, cy, Math.round((14 + pulse * 4) * asc), 5);
    /* 1-2px dark contact shadow grounding the chest */
    dithEllipse(g, '#07090c', cx, baseY + Math.round(3 * scale), Math.round(40 * scale), Math.round(6 * scale), 6);
    dithEllipse(g, '#050608', cx, baseY + Math.round(2 * scale), Math.round(32 * scale), Math.round(3 * scale), 10);
    dithEllipse(g, '#000000', cx, baseY + Math.round(1 * scale), Math.round(24 * scale), Math.round(2 * scale), 12);
    /* chest body */
    var dw = Math.round(72 * scale), dh = Math.round(66 * scale);
    var dx = cxm - Math.round(dw / 2), dy = Math.round(baseY - dh + bob + 2 * scale);
    g.drawImage(img, 0, 0, 72, 66, dx, dy, dw, dh);
    function LX(lx) { return Math.round(dx + lx * scale); }
    function LY(ly) { return Math.round(dy + ly * scale); }
    var i, ph, lx2, ly2, rr;
    if (key === 'sorrow') {
      /* weeping blue mist puffs drifting up from the lid */
      for (i = 0; i < 4; i++) {
        ph = (t * 0.24 + i * 0.25) % 1;
        lx2 = 10 + i * 16 + Math.sin(t * 1.2 + i * 2.1) * 5;
        ly2 = LY(8) - Math.round(ph * 20 * scale);
        rr = Math.max(1, Math.round((7 - ph * 4) * scale));
        dithDisc(g, aura2, LX(lx2), ly2, rr, 4);
        dithDisc(g, aura3, LX(lx2) - Math.round(rr * 0.3), ly2, Math.max(1, rr - Math.round(2 * scale)), 6);
      }
      /* tears beading along the lid seam and dripping off the chest */
      var TX = [12, 25, 40, 55];
      for (i = 0; i < 4; i++) {
        ph = (t * 0.55 + i * 0.27) % 1;
        lx2 = TX[i];
        ly2 = LY(29 + ph * 30);
        R(g, OUT, LX(lx2) - 1, ly2 - 1, 3 * Math.max(1, Math.round(scale)), 4 * Math.max(1, Math.round(scale)));
        R(g, '#7ec8ff', LX(lx2), ly2, 2 * Math.max(1, Math.round(scale * 0.8)), 2 * Math.max(1, Math.round(scale * 0.8)));
        PX(g, '#d4f0ff', LX(lx2), ly2);
        if (ph > 0.8) { PX(g, '#8fd0ff', LX(lx2 + (i & 1 ? 1 : -1)), LY(64) + Math.round((ph - 0.8) * 20 * scale)); }
      }
      /* calm beads shimmer along the frame */
      for (i = 0; i < 3; i++) {
        ph = (t * 0.7 + i * 0.33) % 1;
        PX(g, '#d4f0ff', LX(6 + i * 30), Math.round(baseY - ph * 8 * scale));
      }
    } else if (key === 'rage') {
      /* pulsing ember crack glow */
      var hot = (Math.floor(t * 7) & 1) ? '#ffd070' : '#ff8a1c';
      [[[-22, 18], [-10, 20], [0, 16], [10, 21], [22, 17]], [[-18, 34], [-8, 38], [-12, 46], [-2, 50]], [[8, 34], [18, 38], [14, 46], [24, 50]]].forEach(function (pts) {
        for (var q = 1; q < pts.length; q++) {
          var ax = LX(36 + pts[q - 1][0]), ay = LY(pts[q - 1][1]);
          var bx2 = LX(36 + pts[q][0]), by2 = LY(pts[q][1]);
          line(g, ax, ay, bx2, by2, '#7a2408', Math.max(2, Math.round(scale * 1.6)));
        }
        for (var q2 = 1; q2 < pts.length; q2++) {
          var ax2 = LX(36 + pts[q2 - 1][0]), ay2 = LY(pts[q2 - 1][1]);
          var bx3 = LX(36 + pts[q2][0]), by3 = LY(pts[q2][1]);
          line(g, ax2, ay2, bx3, by3, hot, Math.max(1, Math.round(scale * 0.8)));
        }
      });
      /* rising embers + dark smoke */
      for (i = 0; i < 6; i++) {
        ph = (t * (0.35 + (i % 3) * 0.1) + i * 0.19) % 1;
        lx2 = 12 + i * 9 + Math.sin(t * 2.4 + i * 1.7) * 4;
        ly2 = LY(12) - Math.round(ph * 22 * scale);
        var es = Math.max(1, Math.round(scale * (i & 1 ? 1 : 1.4)));
        R(g, OUT, LX(lx2) - 1, ly2 - 1, es + 2, es + 2);
        R(g, ph < 0.4 ? '#ffe7a6' : ph < 0.75 ? '#ffb347' : '#ff7a1c', LX(lx2), ly2, es, es);
        if ((i & 1) === 0) dithDisc(g, '#3a241c', LX(lx2) + Math.round(4 * scale), ly2 - Math.round(5 * scale), Math.max(2, Math.round(4 * scale)), 3);
      }
    } else {
      /* foaming ale aura: froth along the base and rising bubbles */
      for (i = 0; i < 5; i++) {
        ph = (t * 0.3 + i * 0.2) % 1;
        lx2 = 6 + i * 14 + Math.sin(t * 1.6 + i) * 3;
        ly2 = LY(58) - Math.round(ph * 12 * scale);
        rr = Math.max(2, Math.round((5 - ph * 2) * scale));
        dithDisc(g, '#e8dcb0', LX(lx2), ly2, rr + 1, 7);
        dithDisc(g, '#fff8e0', LX(lx2) - 1, ly2 - 1, Math.max(1, rr - 1), 7);
      }
      for (i = 0; i < 4; i++) {
        ph = (t * (0.4 + i * 0.08) + i * 0.23) % 1;
        lx2 = 10 + i * 16 + Math.sin(t * 2 + i * 2.2) * 4;
        ly2 = LY(58) - Math.round(ph * 26 * scale);
        rr = Math.max(1, Math.round((3.2 - ph * 1.8) * scale));
        ring(g, LX(lx2), ly2, rr + 1, rr, OUT);
        ring(g, LX(lx2), ly2, rr, Math.max(0, rr - 1), '#f0e4c0');
        PX(g, '#ffffff', LX(lx2) - Math.max(1, Math.round(rr * 0.4)), ly2 - Math.max(1, Math.round(rr * 0.4)));
      }
      /* green ale drips from the lid seam */
      for (i = 0; i < 3; i++) {
        ph = (t * 0.5 + i * 0.31) % 1;
        R(g, '#c8e090', LX(16 + i * 16), LY(27 + ph * 18), Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(3 * scale)));
        PX(g, '#fff8e0', LX(16 + i * 16), LY(27 + ph * 18));
      }
    }
    return { bob: bob };
  }
  function drawLaneBurst(g, cx, cy, k, col, sc) {
    sc = sc || 1;
    var r = Math.round((8 + k * 26) * sc);
    var thick = Math.max(1, Math.round((3 - k * 1.6) * sc));
    ring(g, cx, cy, r + thick + 1, Math.max(0, r - 1), OUT);
    ring(g, cx, cy, r + thick, r, k < 0.45 ? '#fff6d8' : col);
    if (k < 0.6) dithDisc(g, col, cx, cy, Math.round((16 - k * 9) * sc), 6);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + 0.3927;
      var r0 = r + thick + 2, r1 = r0 + Math.round((10 - k * 5) * sc);
      line(g, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.8, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.8, i & 1 ? '#fff6d8' : col, Math.max(1, Math.round(sc)));
    }
    if (k < 0.35) {
      var s2 = Math.max(1, Math.round(sc));
      R(g, '#fff6d8', cx - 2 * s2, cy - s2, 4 * s2 + 1, 2 * s2 + 1);
      R(g, '#fff6d8', cx - s2, cy - 3 * s2, 2 * s2 + 1, 6 * s2 + 1);
    }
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
      var selLane = l.sel === undefined ? 1 : clamp(l.sel | 0, 0, 2);
      var laneCs = [V.x + 150, V.x + 268, V.x + 386];
      var railY = V.y + sh.line;
      var ln, topY;
      /* cursed-chest tavern alcove: carved mossy stone wall full-bleed inside the field */
      stoneWall(g, V.x, V.y, V.w, V.h, S.t, 3);
      /* carved cornice */
      R(g, OUT, V.x, V.y, V.w, 14);
      R(g, '#6c5a44', V.x, V.y + 1, V.w, 12);
      R(g, '#c9ae84', V.x, V.y + 1, V.w, 1);
      dith(g, '#9a8260', V.x, V.y + 2, V.w, 3, 5);
      R(g, '#3b2d21', V.x, V.y + 11, V.w, 2);
      for (var dxx = V.x + 6; dxx < V.x + V.w - 8; dxx += 14) {
        R(g, OUT, dxx, V.y + 5, 7, 6); R(g, '#8a7458', dxx + 1, V.y + 6, 5, 4); PX(g, '#c9ae84', dxx + 1, V.y + 6);
      }
      /* chest alcove (left) and three lane bays */
      stoneArch(g, V.x + 58, V.y + 146, 46, V.y + 66, 40, 10, 5, { moss: true });
      for (ln = 0; ln < 3; ln++) stoneArch(g, laneCs[ln], railY, 43, V.y + 58, 32, 10, 11 + ln, { plinth: false, moss: ln !== 1 });
      /* carved pillars between bays */
      stonePillar(g, 229, V.y + 20, railY, 18, 3);
      stonePillar(g, 347, V.y + 20, railY, 18, 4);
      /* hanging rigging + tattered banners */
      ropeSwag(g, V.x + 4, V.y + 12, V.x + 216, V.y + 10, 8, S.t, 1);
      ropeSwag(g, V.x + 232, V.y + 10, V.x + V.w - 6, V.y + 12, 8, S.t, 2);
      tatterBanner(g, V.x + 124, V.y + 14, 18, 32, S.t, 1, '#2f5a7a', '#6aa8cc');
      tatterBanner(g, V.x + 402, V.y + 14, 18, 34, S.t, 2, '#7a2f2f', '#c05a4a');
      /* flickering wall sconces with dithered pools on the pillars */
      shantySconce(g, 229, V.y + 56, S.t, 1);
      shantySconce(g, 347, V.y + 56, S.t, 2);
      /* timber floor under the beat rail */
      woodFloor(g, V.x, railY + 10, V.w, V.y + V.h - (railY + 10), S.t, 4);
      var trackTop = V.y + 16;
      for (ln = 0; ln < 3; ln++) laneTrack(g, laneCs[ln], trackTop, railY, ln, ln === selLane, S.t);
      beatRail(g, V.x + 118, V.x + V.w - 2, railY, S.t);
      for (ln = 0; ln < 3; ln++) lanePlaque(g, laneCs[ln], railY + 14, ln, 1);
      /* the cursed chest on its stone plinth + the concertina player */
      drawCurseChest(g, V.x + 58, V.y + 146, S.curse, S.t, l.calm, 1.28);
      drawConcertina(g, V.x + 58, V.y + 212, S.t, 1.15, 24, S.curse === 'sorrow' ? '#7ec8ff' : S.curse === 'rage' ? '#ff8a1c' : '#c8e08a');
      /* lane notes falling on the beat rail */
      sh.notes.forEach(function (nn) {
        if (nn.gone) return;
        var lc = laneCs[nn.lane];
        dithDisc(g, nn.lane === 0 ? '#4a8fc0' : nn.lane === 1 ? '#c04a3a' : '#5ab06a', lc, V.y + nn.y, 20, 3);
        dithDisc(g, '#f9c74f', lc, V.y + nn.y, 12, 3);
        spr(g, nn.lane === 0 ? 'note_blue' : nn.lane === 1 ? 'note_red' : 'note_green', lc - 16, V.y + nn.y - 16, 1);
        if (Math.abs(nn.y - sh.line) < 10) PX(g, '#fff6d8', lc - 1, V.y + nn.y);
      });
      if (sh.burst) for (var bl = 0; bl < 3; bl++) {
        if (sh.burst[bl] > 0) drawLaneBurst(g, laneCs[bl], railY, 1 - sh.burst[bl] / 0.42, bl === 0 ? '#8fe8d8' : bl === 1 ? '#ff8a6a' : '#b0e8b0', 1);
      }
      /* calm gauge on the timber apron */
      var gx0 = V.x + 124, gy0 = V.y + V.h - 12, gw0 = V.w - 130;
      text(ctx, 'SOOTHE ' + Math.round(l.calm * 100) + '%', gx0, gy0 - 12, { color: 'teal', shadow: 'dark' });
      R(g, OUT, gx0 - 2, gy0 - 2, gw0 + 4, 12);
      R(g, '#241a12', gx0, gy0, gw0, 8);
      R(g, '#8fe8d8', gx0, gy0, Math.round(gw0 * l.calm), 8);
      R(g, '#d4f6ee', gx0, gy0, Math.round(gw0 * l.calm), 2);
      dith(g, '#fff6d8', gx0, gy0, Math.round(gw0 * l.calm), 3);
      for (var gn = gx0 + 6; gn < gx0 + gw0; gn += 12) PX(g, '#14100d', gn, gy0 + 7);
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
      if (sh.burst) for (var bi = 0; bi < 3; bi++) if (sh.burst[bi] > 0) sh.burst[bi] = Math.max(0, sh.burst[bi] - dt);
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
    if (window.BossArena) {
      S.arenaOn = true;
      var ao = S.opts || {};
      BossArena.open({
        variant: S.variant, region: S.region, biome: ao.biome || '', name: ao.name || '',
        lord: S.lord, tier: S.tier, reward: S.reward, host: S.host, hunt: ao.hunt || null, layout: ao.layout || ''
      }, {
        onWin: function () {
          var paid = 0;
          if (onWin) { try { paid = onWin(S); } catch (e) { } }
          S.paid = paid || S.reward; S.hit = true;
          return S.paid;
        },
        onLose: function () {
          S.hit = false;
          if (onLose) { try { onLose(S); } catch (e) { } }
        },
        onClose: function () {
          S.open = false; S.phase = 'closed'; S.arenaOn = false; S.u = null; S.aims = []; S.parts = [];
          var cb = onClose; onClose = null;
          if (cb) { try { cb(); } catch (e) { } }
        }
      });
      syncArena();
      return;
    }
    S.u = {
      hp: 3, foe: 3, phase: 'idle', t: 0, atk: 'slash', window: 0,
      stagger: 0, hits: 0, parries: 0, dodges: 0, whiffs: 0,
      frames: bakeFoe(S.variant, S.lord), lean: 0, flash: 0, wind: 0, cue: S.variant,
      call: '', callT: 0, callCol: 'brass'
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
      u.call = 'PARRY!'; u.callT = 0.55; u.callCol = 'bone';
      punch(2, 45); sfx('clunk');
      var DP1 = duelViewRect();
      emit(DP1.x + DP1.w * 0.66, DP1.y + DP1.h * (DP1.mobile ? 0.55 : 0.58), 12, { cols: ['#fff6d8', '#d4a84f', '#c9d6da'], speed: 90, g: 100, life: 0.5 });
    } else if (u.phase === 'stagger') {
      /* one heavy cut per stagger: three parries win the duel, not three taps */
      if (u.strike) return;
      u.strike = true; u.hits++; u.foe = Math.max(0, u.foe - 1); u.flash = 0.16; traceOf('cut');
      u.call = 'RIPOSTE!'; u.callT = 0.6; u.callCol = 'brass';
      punch(2, 34); sfx('sword');
      var DP2 = duelViewRect();
      emit(DP2.x + DP2.w * 0.68, DP2.y + DP2.h * (DP2.mobile ? 0.54 : 0.58), 10, { cols: ['#ffffff', '#d9e4e8', '#c2451a'], speed: 100, g: 120, life: 0.4, big: true });
      if (u.foe <= 0) { sfx('chest'); setTimeout(function () { finishWin(); }, 300); }
    } else if (u.phase === 'windup') {
      u.whiffs++;
      if (u.whiffs >= 2) { u.whiffs = 0; S.msg = 'TOO SOON. WAIT FOR THE GOLD.'; u.call = 'TOO SOON'; u.callT = 0.45; u.callCol = 'red'; sfx('error'); }
    }
  }
  function duelSwipe(dir) {
    var u = S.u;
    var dodgeable = u.atk === 'overhead' && (u.phase === 'window' || u.phase === 'windup');
    traceOf('swipe-' + (dodgeable ? 'hit' : 'miss'));
    if (dodgeable) {
      u.phase = 'stagger'; u.stagger = 1.3; u.dodges++; u.strike = false;
      u.lean = dir > 0 ? -1 : 1; u.flash = 0.2; u.t = 0;
      u.call = 'DODGE!'; u.callT = 0.5; u.callCol = 'teal';
      punch(1, 34); sfx('sail');
      var DS1 = duelViewRect();
      emit(DS1.x + DS1.w * 0.30, DS1.y + DS1.h * (DS1.mobile ? 0.62 : 0.62), 8, { cols: ['#9fd8e6', '#e8f4f8'], speed: 60, g: 40, life: 0.5 });
    }
  }
  function duelHurt(msg) {
    var u = S.u;
    u.hp--; S.misses++; u.flash = 0.3; traceOf('hurt');
    punch(2, 45); sfx('error');
    var DH1 = duelViewRect();
    emit(DH1.x + DH1.w * 0.28, DH1.y + DH1.h * (DH1.mobile ? 0.62 : 0.62), 12, { cols: ['#a4161a', '#ff5a1a', '#fff6d8'], speed: 70, g: 160, life: 0.5, big: true });
    S.msg = msg || 'HIT!';
    u.hp = Math.max(0, u.hp);
    u.call = 'HIT!'; u.callT = 0.5; u.callCol = 'red';
    if (u.hp <= 0) { u.phase = 'down'; setTimeout(function () { finishLose(); }, 320); }
    else { u.phase = 'idle'; u.t = 0; }
  }
  /* ================================================================ DUEL vignette v2
     Cached moonlit cavern + ship deck backdrop, 128px GBA sprites from the atlas,
     contact shadows and a brass / bone / steel HUD for desktop, landscape and portrait. */
  function duelViewRect() {
    var vp = window.Viewport;
    if (vp && vp.portrait) return { x: 0, y: 0, w: vp.w, h: vp.h, mobile: true, portrait: true };
    if (vp && vp.landscape) return { x: 0, y: 0, w: vp.w, h: vp.h, mobile: true, landscape: true };
    return { x: V.x, y: V.y, w: V.w, h: V.h, mobile: false };
  }
  function hsh(n) {
    n = Math.imul(n ^ (n >>> 15), 2246822519);
    n = Math.imul(n ^ (n >>> 13), 3266489917);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function dithEllipse(g, col, cx, cy, rx, ry, lvl) {
    g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -ry; y <= ry; y++) {
      var ww = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      for (var x = -ww; x <= ww; x++) {
        if (BAYER[(cy + y + 400) & 3][(cx + x + 400) & 3] < lvl) g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
  function polyFill(g, pts, col) {
    g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath(); g.fill();
  }
  function rockPoly(g, pts, rim, dithLvl, baseCol) {
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (var i = 0; i < pts.length; i++) {
      minX = Math.min(minX, pts[i][0]); maxX = Math.max(maxX, pts[i][0]);
      minY = Math.min(minY, pts[i][1]); maxY = Math.max(maxY, pts[i][1]);
    }
    g.save();
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (var j = 1; j < pts.length; j++) g.lineTo(pts[j][0], pts[j][1]);
    g.closePath(); g.fillStyle = baseCol || '#252d33'; g.fill(); g.clip();
    g.fillStyle = '#12171c';
    for (var y = Math.floor(minY); y < maxY; y++) for (var x = Math.floor(minX); x < maxX; x++) {
      var lv = (dithLvl === undefined ? 5 : dithLvl) + ((y - minY) / Math.max(1, maxY - minY)) * 5;
      if (BAYER[(y + 400) & 3][(x + 400) & 3] < lv) g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = '#3d4a55';
    for (var y2 = Math.floor(minY); y2 < maxY; y2++) for (var x2 = Math.floor(minX); x2 < maxX; x2++) {
      var u = (x2 - minX) / Math.max(1, maxX - minX), v = (y2 - minY) / Math.max(1, maxY - minY);
      if (u < 0.35 && v < 0.5 && BAYER[(y2) & 3][(x2) & 3] < 3) g.fillRect(x2, y2, 1, 1);
    }
    g.restore();
    if (rim && rim.length > 1) {
      g.strokeStyle = '#14100d'; g.lineWidth = 3; g.beginPath(); g.moveTo(rim[0][0], rim[0][1]);
      for (var r = 1; r < rim.length; r++) g.lineTo(rim[r][0], rim[r][1]); g.stroke();
      g.strokeStyle = '#5a6a78'; g.lineWidth = 1; g.beginPath(); g.moveTo(rim[0][0], rim[0][1]);
      for (var r2 = 1; r2 < rim.length; r2++) g.lineTo(rim[r2][0], rim[r2][1]); g.stroke();
    }
  }
  function paintLantern(g, cx, topY) {
    /* chain from the cavern roof, then a brass lantern with a warm glass core */
    R(g, '#14100d', cx, 0, 3, topY + 3);
    for (var cy = 0; cy < topY; cy += 4) R(g, cy % 8 ? '#5f6b74' : '#9aa7b2', cx + 1, cy, 1, 2);
    R(g, '#14100d', cx - 8, topY, 19, 27);
    R(g, '#8a6a22', cx - 6, topY + 2, 15, 5);
    R(g, '#d4a84f', cx - 5, topY + 2, 13, 2); R(g, '#f0d089', cx - 4, topY + 2, 4, 1);
    R(g, '#14100d', cx - 7, topY + 8, 17, 15);
    R(g, '#e0a93a', cx - 5, topY + 9, 13, 13);
    R(g, '#5a2f12', cx - 3, topY + 11, 9, 10);
    R(g, '#ffd166', cx - 2, topY + 12, 7, 7);
    R(g, '#fff6d8', cx - 1, topY + 13, 3, 4);
    R(g, '#14100d', cx - 1, topY + 9, 1, 13); R(g, '#14100d', cx + 4, topY + 9, 1, 13);
    R(g, '#14100d', cx - 7, topY + 22, 17, 3); R(g, '#8a6a22', cx - 5, topY + 23, 13, 1);
    R(g, '#14100d', cx - 2, topY - 3, 7, 4); R(g, '#9aa7b2', cx, topY - 2, 3, 2);
  }
  function paintBarrel(g, cx, baseY, rw, rh) {
    var topY = baseY - rh;
    for (var y = 0; y < rh; y++) {
      var t = y / Math.max(1, rh - 1);
      var half = Math.round(rw * (0.74 + 0.26 * Math.sin(Math.PI * t)));
      var col = t < 0.35 ? '#5d3c24' : t < 0.72 ? '#4a2f1c' : '#3a2415';
      R(g, col, cx - half, topY + y, half * 2, 1);
      if ((t * rh | 0) % 5 === 0) { checker(g, '#6f4a2b', cx - half, topY + y, half * 2, 1, (y >> 1) & 1); }
      R(g, '#14100d', cx - half, topY + y, 1, 1); R(g, '#14100d', cx + half - 1, topY + y, 1, 1);
    }
    for (var s = -2; s <= 2; s++) {
      for (var yy = 2; yy < rh - 2; yy++) {
        var tt = yy / rh, hw = rw * (0.74 + 0.26 * Math.sin(Math.PI * tt));
        if ((yy & 1) === 0) R(g, '#2a1a10', cx + Math.round(s * hw / 2.7), topY + yy, 1, 1);
      }
    }
    for (var b = 0; b < 2; b++) {
      var by = topY + Math.round(rh * (b ? 0.72 : 0.22));
      var hb = Math.round(rw * (0.74 + 0.26 * Math.sin(Math.PI * (b ? 0.72 : 0.22)))) + 1;
      R(g, '#14100d', cx - hb, by, hb * 2, 5);
      R(g, '#5f6b74', cx - hb + 1, by + 1, hb * 2 - 2, 3);
      R(g, '#9aa7b2', cx - hb + 2, by + 1, hb * 2 - 4, 1);
      R(g, '#c5d0d8', cx - hb + 4, by + 1, 3, 1);
    }
    dithEllipse(g, '#14100d', cx, topY + 1, rw, 5, 12);
    dithEllipse(g, '#6b4729', cx, topY, rw - 3, 4, 10);
    dithEllipse(g, '#8a5a30', cx - 4, topY - 1, rw - 8, 2, 6);
  }
  function paintCrate(g, x, baseY, cw, ch) {
    R(g, '#14100d', x - 2, baseY - ch - 2, cw + 4, ch + 4);
    R(g, '#3a2415', x, baseY - ch, cw, ch);
    var rows = Math.max(2, Math.round(ch / 14));
    for (var r = 0; r < rows; r++) {
      var ry = baseY - ch + Math.round(r * ch / rows), rh = Math.round(ch / rows);
      R(g, r % 2 ? '#5a3a22' : '#4c3020', x + 2, ry + 1, cw - 4, rh - 2);
      R(g, '#6f4a2b', x + 2, ry + 1, cw - 4, 1);
      R(g, '#14100d', x + 2, ry, cw - 4, 1);
      checker(g, '#3a2415', x + 3, ry + 2, cw - 6, rh - 3, r & 1);
    }
    R(g, '#14100d', x, baseY - ch, 3, ch); R(g, '#6f4a2b', x + 1, baseY - ch + 1, 1, ch - 2);
    R(g, '#14100d', x + cw - 3, baseY - ch, 3, ch); R(g, '#6f4a2b', x + cw - 2, baseY - ch + 1, 1, ch - 2);
    g.strokeStyle = '#14100d'; g.lineWidth = 4; g.beginPath();
    g.moveTo(x + 3, baseY - ch + 3); g.lineTo(x + cw - 3, baseY - 3); g.stroke();
    g.strokeStyle = '#6b4729'; g.lineWidth = 2; g.beginPath();
    g.moveTo(x + 3, baseY - ch + 3); g.lineTo(x + cw - 3, baseY - 3); g.stroke();
    [[x + 5, baseY - ch + 5], [x + cw - 6, baseY - ch + 5], [x + 5, baseY - 6], [x + cw - 6, baseY - 6]].forEach(function (p) {
      R(g, '#9aa7b2', p[0], p[1], 2, 2); R(g, '#efe3c6', p[0], p[1], 1, 1);
    });
    dith(g, '#14100d', x, baseY - 5, cw, 5, 6);
  }

  function paintDuelBackdrop(g, w, h, portrait) {
    var hz = Math.round(h * (portrait ? 0.32 : 0.35));
    var seaH = Math.round(h * (portrait ? 0.055 : 0.10));
    var dk = hz + seaH;
    var mx = Math.round(w * 0.71), my = Math.round(hz * (portrait ? 0.42 : 0.42)), mr = Math.round(portrait ? 30 : 19);
    /* sky: five dithered night bands */
    var sky = ['#090f1c', '#0d1829', '#13243a', '#1c334e', '#274764'];
    for (var i = 0; i < sky.length; i++) {
      var y0 = Math.round(hz * i / sky.length), y1 = Math.round(hz * (i + 1) / sky.length);
      R(g, sky[i], 0, y0, w, y1 - y0);
      if (i > 0) checker(g, sky[i - 1], 0, y0 - 1, w, 2, i & 1);
    }
    /* stars */
    for (var si = 0; si < 90; si++) {
      var sx = Math.round(hsh(si * 13 + 1) * w), sy = Math.round(hsh(si * 29 + 7) * hz * 0.82);
      var ddx = sx - mx, ddy = sy - my; if (ddx * ddx + ddy * ddy < (mr * 2.1) * (mr * 2.1)) continue;
      if (hsh(si * 5 + 3) < 0.28) continue;
      var sc = si % 9 === 0 ? '#efe3c6' : si % 4 === 0 ? '#c5d0d8' : '#6b7b8a';
      R(g, sc, sx, sy, 1, 1);
      if (si % 9 === 0) { R(g, '#9aa7b2', sx - 1, sy, 1, 1); R(g, '#9aa7b2', sx + 1, sy, 1, 1); R(g, '#9aa7b2', sx, sy - 1, 1, 1); R(g, '#9aa7b2', sx, sy + 1, 1, 1); }
    }
    /* thin cloud wisps */
    for (var ci = 0; ci < 4; ci++) {
      var ccy = Math.round(hz * (0.2 + ci * 0.17)), ccx = Math.round(w * (0.12 + hsh(ci * 17) * 0.65));
      dithEllipse(g, '#0a1524', ccx, ccy, Math.round(w * 0.2), portrait ? 6 : 4, 7);
      dithEllipse(g, '#22384f', ccx - Math.round(w * 0.08), ccy - 1, Math.round(w * 0.13), portrait ? 3 : 2, 5);
    }
    /* moon: four-tone dithered sphere with halo and craters */
    dithDisc(g, '#39566e', mx, my, mr * 2.6, 3);
    dithDisc(g, '#65849a', mx, my, mr * 1.85, 4);
    dithDisc(g, '#aebfc4', mx, my, mr * 1.28, 5);
    var mtones = ['#b3b7a4', '#d2cfb2', '#e8e4c8', '#fff6dc'];
    for (var myy = -mr; myy <= mr; myy++) for (var mxx = -mr; mxx <= mr; mxx++) {
      if (mxx * mxx + myy * myy > mr * mr) continue;
      var lum = 0.52 + (-(mxx / mr) * 0.42 - (myy / mr) * 0.5) * 0.6 + (1 - Math.sqrt((mxx * mxx + myy * myy) / (mr * mr))) * 0.08;
      var vv = clamp(lum, 0, 1) * 3 + ((BAYER[(my + myy + 400) & 3][(mx + mxx + 400) & 3] + 0.5) / 16 - 0.5) * 1.05;
      g.fillStyle = mtones[vv < 0.5 ? 0 : vv < 1.5 ? 1 : vv < 2.5 ? 2 : 3];
      g.fillRect(mx + mxx, my + myy, 1, 1);
    }
    var craters = [[-0.3, -0.15, 0.24], [0.22, 0.26, 0.2], [-0.05, 0.42, 0.14], [0.36, -0.3, 0.12]];
    craters.forEach(function (c) {
      var cxp = mx + Math.round(c[0] * mr), cyp = my + Math.round(c[1] * mr), cr = Math.max(2, Math.round(c[2] * mr));
      dithDisc(g, '#a9ad9c', cxp, cyp, cr, 8); dithDisc(g, '#f4f0d8', cxp + 1, cyp + 1, Math.max(1, cr - 1), 4);
    });
    dithEllipse(g, '#101b2c', mx - Math.round(w * 0.06), my + mr * 0.4, Math.round(w * 0.18), portrait ? 5 : 3, 9);

    /* far sea band + moon path + horizon line */
    for (var sy2 = hz; sy2 < dk; sy2 += 4) {
      var st = (sy2 - hz) / Math.max(1, dk - hz);
      R(g, st < 0.5 ? '#163a52' : '#1e4c66', 0, sy2, w, 4);
      checker(g, st < 0.5 ? '#255b76' : '#2f6f88', 0, sy2 + 3, w, 1, (sy2 >> 2) & 1);
    }
    R(g, '#86a7b6', 0, hz - 1, w, 1); R(g, '#4a7388', 0, hz, w, 1);
    for (var ry = hz + 2; ry < dk; ry += 3) {
      var rw2 = Math.round(mr * (0.5 + 1.3 * ((ry - hz) / Math.max(1, seaH))));
      var rjx = Math.round(Math.sin(ry * 0.7) * 3);
      R(g, ry % 6 === 0 ? '#efe3c6' : '#9fb6c0', mx - Math.round(rw2 / 2) + rjx, ry, rw2, 1);
    }
    /* distant pirate ship silhouette on the horizon */
    var shx = Math.round(w * (portrait ? 0.27 : 0.2)), shy = hz + Math.round(seaH * 0.42);
    var shw = Math.round(portrait ? 46 : 58);
    polyFill(g, [[shx - shw / 2, shy - 5], [shx + shw / 2, shy - 5], [shx + shw * 0.36, shy + 4], [shx - shw * 0.34, shy + 4]], '#0a1522');
    R(g, '#0a1522', shx - Math.round(shw * 0.3), shy - 6, Math.round(shw * 0.6), 2);
    R(g, '#0a1522', shx - 2, shy - Math.round(portrait ? 32 : 24), 2, Math.round(portrait ? 30 : 22));
    R(g, '#0a1522', shx + Math.round(shw * 0.2), shy - Math.round(portrait ? 26 : 19), 2, Math.round(portrait ? 22 : 16));
    polyFill(g, [[shx - 1, shy - 30], [shx + 14, shy - 25], [shx + 12, shy - 15], [shx - 1, shy - 17]], '#122235');
    polyFill(g, [[shx + 1, shy - 25], [shx - 13, shy - 20], [shx - 11, shy - 12], [shx + 1, shy - 14]], '#0e1c2d');
    dith(g, '#263c52', shx - 1, shy - 30, 13, 13, 5);
    R(g, '#d4a84f', shx + 13, shy - 8, 2, 2);

    /* cavern arch: rock ceiling, stalactites, side walls with lit inner rims */
    var rockBase = '#28313a';
    rockPoly(g, [[0, 0], [Math.round(w * 0.2), 0], [Math.round(w * 0.16), Math.round(hz * 0.4)], [Math.round(w * 0.1), Math.round(hz * 0.68)], [Math.round(w * 0.15), dk - 4], [0, dk + 6]],
      [[Math.round(w * 0.2), 0], [Math.round(w * 0.16), Math.round(hz * 0.4)], [Math.round(w * 0.1), Math.round(hz * 0.68)], [Math.round(w * 0.15), dk - 4]], 5, rockBase);
    rockPoly(g, [[w, 0], [Math.round(w * 0.86), 0], [Math.round(w * 0.9), Math.round(hz * 0.45)], [Math.round(w * 0.94), Math.round(hz * 0.72)], [Math.round(w * 0.88), dk - 2], [w, dk + 8]],
      [[Math.round(w * 0.86), 0], [Math.round(w * 0.9), Math.round(hz * 0.45)], [Math.round(w * 0.94), Math.round(hz * 0.72)], [Math.round(w * 0.88), dk - 2]], 5, rockBase);
    /* stalactites hanging into the opening */
    var stals = [[0.24, 0.34, 18], [0.36, 0.2, 26], [0.5, 0.12, 14], [0.62, 0.16, 20], [0.82, 0.26, 16]];
    stals.forEach(function (st, idx) {
      var sx = Math.round(w * st[0] * (portrait ? 1 : 0.96));
      var top = Math.round(hz * (st[1] - 0.12)), len = Math.round(hz * (st[1] * (portrait ? 0.75 : 0.62)));
      if (hsh(idx * 31) < 0.2) return;
      rockPoly(g, [[sx - 11, top], [sx + 11, top], [sx + 4, top + Math.round(len * 0.65)], [sx, top + len], [sx - 4, top + Math.round(len * 0.7)]],
        [[sx + 11, top], [sx + 4, top + Math.round(len * 0.65)], [sx, top + len]], 5, rockBase);
    });
    rockPoly(g, [[0, 0], [w, 0], [w, Math.round(hz * 0.1)], [Math.round(w * 0.82), Math.round(hz * 0.16)], [Math.round(w * 0.6), Math.round(hz * 0.07)], [Math.round(w * 0.38), Math.round(hz * 0.14)], [Math.round(w * 0.18), Math.round(hz * 0.08)], [0, Math.round(hz * 0.13)]],
      [[0, Math.round(hz * 0.13)], [Math.round(w * 0.18), Math.round(hz * 0.08)], [Math.round(w * 0.38), Math.round(hz * 0.14)], [Math.round(w * 0.6), Math.round(hz * 0.07)], [Math.round(w * 0.82), Math.round(hz * 0.16)], [w, Math.round(hz * 0.1)]], 6, '#222a32');

    /* fog bank between sea and deck */
    dith(g, '#9fb6c0', 0, hz + Math.round(seaH * 0.45), w, Math.round(seaH * 0.3), 2);

    /* deck planks radiating from the vanishing point */
    var vpx = Math.round(w * 0.5), vpy = hz - Math.round(h * 0.06);
    var wood = ['#4a2f1c', '#543620', '#5d3c24', '#472c1a'];
    var psc = portrait ? 8 : 7;
    for (var py = dk; py < h; py++) {
      var dyy = py - vpy;
      var ia = Math.floor((0 - vpx) / dyy * psc) - 1, ib = Math.ceil((w - vpx) / dyy * psc) + 1;
      for (var pi = ia; pi <= ib; pi++) {
        var xa = Math.round(vpx + (pi / psc) * dyy), xb = Math.round(vpx + ((pi + 1) / psc) * dyy);
        if (xb <= 0 || xa >= w) continue;
        var ll = Math.max(0, xa), rr = Math.min(w, xb);
        R(g, wood[((pi % 4) + 4) % 4], ll, py, rr - ll, 1);
        var sw = Math.max(1, Math.round((rr - ll) * 0.14));
        if (sw < (rr - ll) - 1) { R(g, '#1c110b', ll, py, sw, 1); R(g, '#7a5533', ll + sw, py, 1, 1); }
      }
      if ((py & 7) === 0) checker(g, '#3a2415', 0, py, w, 1, (py >> 3) & 1);
    }
    /* board joints + iron nails */
    for (var ji = 0; ji < 46; ji++) {
      var jy = dk + Math.round(Math.pow(hsh(ji * 5 + 3), 1.1) * Math.max(1, h - dk - 3));
      var jspan = jy - vpy;
      var ju = (hsh(ji * 7 + 1) - 0.5) * 2 * (w * 0.46) / jspan;
      var jx = Math.round(vpx + ju * jspan), jw = Math.round(jspan * 0.17);
      if (jx + jw > w - 2 || jx < 2) continue;
      R(g, '#1c120c', jx, jy, jw, 1); R(g, '#7a5533', jx, jy + 1, jw, 1);
      R(g, '#8f9ba6', jx + 2, jy - 1, 2, 2); R(g, '#8f9ba6', jx + jw - 4, jy - 1, 2, 2);
      R(g, '#d4a84f', jx + 2, jy - 1, 1, 1);
    }
    /* moon pool on the planks + warm lantern light cone */
    dithDisc(g, '#9aa7b2', mx, dk + Math.round((h - dk) * 0.36), Math.round(w * (portrait ? 0.24 : 0.22)), 3);
    dithDisc(g, '#efe3c6', mx - Math.round(w * 0.03), dk + Math.round((h - dk) * 0.34), Math.round(w * 0.11), 2);
    var lx = Math.round(w * (portrait ? 0.095 : 0.07)), ltop = Math.round(hz * 0.12), lty = ltop + 64;
    for (var cy2 = dk; cy2 < dk + Math.round((h - dk) * 0.78); cy2 += 2) {
      var ct = (cy2 - dk) / Math.max(1, (h - dk) * 0.78);
      var cw = Math.round(w * 0.1 + ct * w * 0.26);
      var shift = Math.round((lx + 8) + ct * w * 0.12);
      g.fillStyle = ct > 0.72 ? '#8a6a22' : '#d4a84f';
      var lvl = Math.round(4 * (1 - ct) + 1);
      for (var px2 = -cw; px2 <= cw; px2 += 1) {
        if (BAYER[(cy2 + 400) & 3][(shift + px2 + 400) & 3] < lvl) g.fillRect(shift + px2, cy2, 1, 1);
      }
    }
    /* red / cool rim light along the deck top edge + planks vignette */
    dith(g, '#0c0f12', 0, dk + Math.round((h - dk) * 0.7), w, Math.round((h - dk) * 0.3), 3);
    dith(g, '#0c0f12', 0, dk + Math.round((h - dk) * 0.86), w, Math.round((h - dk) * 0.14), 5);
    for (var vx = 0; vx < 16; vx++) {
      dith(g, '#0c0f12', vx * 3, dk, 3, h - dk, 2);
      dith(g, '#0c0f12', w - vx * 3 - 3, dk, 3, h - dk, 2);
    }

    /* gunwale rail + posts behind the duelists */
    var railH = portrait ? 14 : 9;
    R(g, '#14100d', 0, dk - railH, w, railH + 4);
    R(g, '#4a2f1c', 0, dk - railH + 2, w, railH);
    R(g, '#7a5533', 0, dk - railH + 2, w, 2);
    R(g, '#2a1a10', 0, dk + 1, w, 2);
    checker(g, '#3a2415', 0, dk - railH + 5, w, Math.max(1, railH - 4), 1);
    var postW = portrait ? 12 : 8, postUp = portrait ? 28 : 18;
    for (var kx = 0; kx < 5; kx++) {
      var px3 = Math.round((w - postW) * (kx / 4));
      if (kx === 0) px3 = 10; if (kx === 4) px3 = w - postW - 10;
      R(g, '#14100d', px3 - 1, dk - railH - postUp, postW + 2, postUp + railH);
      R(g, '#5a3a22', px3 + 1, dk - railH - postUp + 1, postW - 2, postUp + railH - 1);
      R(g, '#7a5533', px3 + 2, dk - railH - postUp + 2, 2, postUp + railH - 3);
      R(g, '#14100d', px3 - 1, dk - railH - postUp - 5, postW + 2, 6);
      R(g, '#d4a84f', px3 + 1, dk - railH - postUp - 4, postW - 2, 4);
      R(g, '#f0d089', px3 + 2, dk - railH - postUp - 4, postW - 4, 1);
    }
    /* rope swag between the posts */
    for (var rg = 0; rg < 4; rg++) {
      var rx0 = Math.round(w * (0.02 + rg * 0.24)), rx1 = Math.round(w * (0.26 + rg * 0.24));
      for (var rxp = rx0; rxp <= rx1; rxp++) {
        var rt = (rxp - rx0) / Math.max(1, rx1 - rx0);
        var ry2 = dk - railH - 3 + Math.round(Math.sin(rt * Math.PI) * (portrait ? 12 : 7));
        R(g, '#14100d', rxp, ry2 - 1, 1, 4); R(g, '#b08d57', rxp, ry2, 1, 2);
        if ((rxp & 3) === 0) R(g, '#8a6a3a', rxp, ry2 + 1, 1, 1);
      }
    }
    /* hanging lantern + warm halo behind it */
    dithDisc(g, '#8a6a22', lx + 8, ltop + 44, portrait ? 58 : 34, 3);
    dithDisc(g, '#d4a84f', lx + 8, ltop + 44, portrait ? 36 : 22, 4);
    paintLantern(g, lx, ltop);

    /* foreground props: barrel bottom-left, crates bottom-right */
    if (portrait) {
      paintBarrel(g, Math.round(w * 0.11), h - 168, Math.round(w * 0.085), 72);
      paintCrate(g, Math.round(w * 0.78), h - 168, 52, 44);
      paintCrate(g, Math.round(w * 0.875), h - 160, 46, 62);
    } else {
      paintBarrel(g, Math.round(w * 0.055), h - 42, 18, 38);
      paintCrate(g, Math.round(w * 0.9), h - 38, 30, 26);
    }
    /* final dotted vignette */
    dith(g, '#070a0e', 0, 0, w, Math.round(h * 0.035), 3);
  }

  var DUEL_BG = { key: '', c: null };
  function getDuelBackdrop(w, h, portrait) {
    var key = w + 'x' + h + (portrait ? 'p' : 'l');
    if (DUEL_BG.key === key && DUEL_BG.c) return DUEL_BG.c;
    var c = cv(w, h), g = gc(c);
    paintDuelBackdrop(g, w, h, portrait);
    DUEL_BG.key = key; DUEL_BG.c = c;
    return c;
  }

  function drawSlashArc(g, cx, cy, r, col, prog) {
    var a0 = -2.2, a1 = 0.55;
    for (var a = a0; a < a0 + (a1 - a0) * prog; a += 0.05) {
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.85;
      R(g, '#14100d', x - 2, y - 2, 5, 5);
      R(g, col, x - 1, y - 1, 3, 3);
      R(g, '#fff6d8', x, y, 1, 1);
    }
  }
  function drawLordCape(g, cx, baseY, sc, variant) {
    var col = variant === 'shadow' ? '#4a2c62' : variant === 'ashen' ? '#5a2014' : '#3a1420';
    var col2 = variant === 'shadow' ? '#8a5ac0' : variant === 'ashen' ? '#d9531e' : '#8a4a2a';
    var pts = [[cx - 26 * sc, baseY - 168 * sc], [cx - 48 * sc, baseY - 150 * sc], [cx - 62 * sc, baseY - 76 * sc], [cx - 50 * sc, baseY - 20 * sc], [cx - 20 * sc, baseY - 6 * sc], [cx + 30 * sc, baseY - 14 * sc], [cx + 58 * sc, baseY - 60 * sc], [cx + 44 * sc, baseY - 140 * sc]];
    polyFill(g, pts, '#14100d');
    var inner = [[cx - 22 * sc, baseY - 162 * sc], [cx - 42 * sc, baseY - 146 * sc], [cx - 54 * sc, baseY - 76 * sc], [cx - 44 * sc, baseY - 28 * sc], [cx - 20 * sc, baseY - 14 * sc], [cx + 26 * sc, baseY - 20 * sc], [cx + 50 * sc, baseY - 62 * sc], [cx + 38 * sc, baseY - 136 * sc]];
    polyFill(g, inner, col);
    g.save(); g.beginPath(); g.moveTo(inner[0][0], inner[0][1]);
    for (var i = 1; i < inner.length; i++) g.lineTo(inner[i][0], inner[i][1]); g.closePath(); g.clip();
    checker(g, col2, Math.round(cx - 64 * sc), Math.round(baseY - 170 * sc), Math.round(128 * sc), Math.round(170 * sc), 1);
    for (var yy = Math.round(baseY - 160 * sc); yy < baseY - 10 * sc; yy += 3) {
      dith(g, col, Math.round(cx - 64 * sc), yy, Math.round(128 * sc), 2, 5);
    }
    g.restore();
    R(g, col2, cx - 46 * sc, baseY - 120 * sc, 2 * sc, 70 * sc); R(g, '#f0d089', cx - 24 * sc, baseY - 150 * sc, 2 * sc, 70 * sc);
  }

  function drawDuelScene(ctx, rc, opts) {
    var u = S.u; if (!u) return;
    var w = rc.w, h = rc.h, ox = rc.x, oy = rc.y;
    var mobile = !!opts.mobile, portrait = !!opts.portrait, landscape = !!opts.landscape;
    var bg = getDuelBackdrop(w, h, portrait);
    ctx.drawImage(bg, ox, oy);
    /* live atmosphere: moon sparkle, lantern flicker, drifting embers */
    var hz = Math.round(h * (portrait ? 0.32 : 0.35)), seaH = Math.round(h * (portrait ? 0.055 : 0.10)), dk = hz + seaH;
    var mx = ox + Math.round(w * 0.71), my = oy + Math.round(hz * 0.42), mr = Math.round(portrait ? 30 : 19);
    var tw = (S.t * 3) | 0;
    for (var s = 0; s < 5; s++) {
      if ((tw + s) % 3 === 0) R(ctx, '#fff6dc', mx - mr + ((tw * 7 + s * 11) % (mr * 2)), my + Math.round(mr * 0.5) + s * 2, 2, 1);
    }
    var lx = ox + Math.round(w * (portrait ? 0.095 : 0.07)), lly = oy + Math.round(hz * 0.12) + 44;
    var fl = Math.sin(S.t * 9) > 0 ? 1 : 0;
    dithDisc(ctx, fl ? '#d4a84f' : '#8a6a22', lx + 8, lly, Math.round((portrait ? 42 : 24) + fl * 3), 3);
    var dustN = portrait ? 26 : 16;
    for (var di = 0; di < dustN; di++) {
      var dx = ox + Math.round((hsh(di * 19 + 5) * w + Math.sin(S.t * (0.4 + (di % 5) * 0.13) + di) * 18 + w) % w);
      var dy = oy + Math.round(dk + ((hsh(di * 23 + 9) * (h - dk) + S.t * (6 + (di % 4) * 3)) % Math.max(1, h - dk)));
      R(ctx, di % 5 === 0 ? '#f0d089' : di % 3 === 0 ? '#9aa7b2' : '#d4a84f', dx, dy, di % 6 === 0 ? 2 : 1, 1);
    }
    /* geometry: figure positions */
    var sc = mobile ? (portrait ? 2 : 1.75) : 1;
    var cell = Math.round(DCELL * sc);
    var baseY = mobile ? (portrait ? Math.round(h * 0.70) : Math.round(h * 0.88)) : (oy + 190);
    var heroCX = ox + (mobile ? Math.round(w * 0.27) : (portrait ? 0 : 128));
    var foeCX = ox + (mobile ? Math.round(w * 0.73) : 320);
    if (!mobile) { heroCX = ox + 128; foeCX = ox + 320; }
    var heroTop = baseY - Math.round(124 * sc), foeTop = heroTop;
    var heroFrame = u.phase === 'stagger' ? 1 : (u.phase === 'window' ? 2 : 0);
    var foeFrame = u.phase === 'stagger' ? 2 : (u.phase === 'windup' || u.phase === 'window') ? 1 : 0;
    var heroOff = (u.phase === 'stagger' && u.atk === 'overhead' ? (u.lean || 0) * 16 * sc : (u.phase === 'stagger' ? 4 * sc : 0));
    var foeOff = ((u.lean || 0) * 12 * sc) + (u.flash > 0 ? 3 * sc : 0);
    var foeShadowX = foeCX + foeOff * 0.5;
    /* grounded contact shadows (two-step dithered ellipses) */
    dithEllipse(ctx, '#070a0e', heroCX + heroOff * 0.5, baseY + Math.round(3 * sc), Math.round(42 * sc), Math.round(9 * sc), 6);
    dithEllipse(ctx, '#070a0e', heroCX + heroOff * 0.5, baseY + Math.round(2 * sc), Math.round(28 * sc), Math.round(6 * sc), 12);
    dithEllipse(ctx, '#070a0e', foeShadowX, baseY + Math.round(3 * sc), Math.round(46 * sc), Math.round(10 * sc), 6);
    dithEllipse(ctx, '#070a0e', foeShadowX, baseY + Math.round(2 * sc), Math.round(30 * sc), Math.round(6 * sc), 12);
    /* lord cloak behind the skeleton */
    if (S.lord) drawLordCape(ctx, foeCX + foeOff * 0.4, baseY - Math.round(2 * sc), sc, S.variant);
    /* sprites */
    var heroX = Math.round(heroCX - cell / 2 + heroOff), foeX = Math.round(foeCX - cell / 2 + foeOff);
    var drewHero = ATLAS.duel && duelSpr(ctx, 'duel_hero_' + heroFrame, heroX, heroTop, sc);
    if (!drewHero) {
      try {
        var hf = window.Cosmetics && Cosmetics.artFor ? Cosmetics.artFor() : null;
        var himg = hf && hf.up ? hf.up[(Math.floor(S.t * 2) % hf.up.length)] : (window.Art && Art.pirate && Art.pirate.up ? Art.pirate.up[0] : null);
        if (himg) ctx.drawImage(himg, 0, 0, 48, 64, heroCX - 40 * sc, baseY - 100 * sc, 80 * sc, 100 * sc);
      } catch (e) { }
    }
    var drewFoe = ATLAS.duel && duelSpr(ctx, duelFoeName(S.variant, foeFrame), foeX, foeTop, sc);
    if (!drewFoe && u.frames && u.frames[foeFrame]) {
      ctx.drawImage(u.frames[foeFrame], 0, 0, 60, 84, foeX, foeTop + Math.round(20 * sc), Math.round(60 * 2 * sc), Math.round(84 * 2 * sc));
    }
    /* parry / stagger spark between the blades */
    var midX = Math.round((heroCX + foeCX) / 2), midY = baseY - Math.round(96 * sc);
    if (u.phase === 'window') {
      var gp = (u.t * 5) % 1;
      spr(ctx, 'glint', foeX - Math.round(6 * sc), foeTop - Math.round(4 * sc), mobile ? 2 : 1);
      if (gp < 0.4) { R(ctx, '#ffffff', midX - 2, midY - 2, 4, 4); R(ctx, '#f0d089', midX - 6, midY, 4, 1); R(ctx, '#f0d089', midX + 3, midY, 4, 1); }
      if (u.atk === 'overhead') {
        for (var wv = 0; wv < 5; wv++) R(ctx, wv & 1 ? '#b04a3c' : '#efe3c6', midX - 18 + wv * 8, midY - Math.round(60 * sc) + (wv & 1) * 3, 4, 10);
      }
    }
    if (u.phase === 'stagger') {
      var prog = clamp(1 - (u.stagger || 0) / 1.1, 0.15, 1);
      drawSlashArc(ctx, foeCX, baseY - Math.round(92 * sc), Math.round(58 * sc), '#e8eef2', prog);
      drawSlashArc(ctx, foeCX, baseY - Math.round(92 * sc), Math.round(44 * sc), '#d4a84f', prog * 0.85);
    }
    if (u.flash > 0.05) {
      dithEllipse(ctx, '#fff6d8', foeShadowX, baseY - Math.round(80 * sc), Math.round(44 * sc), Math.round(56 * sc), 4);
    }
    /* readable action callout above the blade clash: PARRY! / RIPOSTE! / HIT! */
    if (u.callT > 0 && u.call && S.phase !== 'done') {
      var ck = clamp(u.callT / 0.5, 0, 1), csz = mobile ? 2 : 1;
      var cwid = (window.Art && Art.textWidth) ? Art.textWidth(u.call, csz) : u.call.length * 6 * csz;
      var ccx = Math.round((heroCX + foeCX) / 2);
      var cyy = baseY - Math.round(104 * sc) - Math.round((1 - ck) * 10);
      if (mobile) panel(ctx, ccx - Math.round(cwid / 2) - 10, cyy - 6, cwid + 20, 26, 'hud');
      text(ctx, u.call, ccx, cyy, { color: u.callCol || 'brass', align: 'center', scale: csz, shadow: 'dark' });
    }
    /* particles (shared emitter) */
    for (var i = 0; i < S.parts.length; i++) {
      var p = S.parts[i];
      R(ctx, p.c, p.x, p.y, p.s, p.s);
    }
  }

  function drawHeartIcon(g, x, y, s, on) {
    R(g, '#14100d', x, y, 13 * s, 12 * s);
    R(g, on ? '#a82c2c' : '#2a1a18', x + s, y + s, 11 * s, 10 * s);
    if (on) {
      R(g, '#5a1414', x + 6 * s, y + 8 * s, 5 * s, 2 * s);
      R(g, '#e05a44', x + 2 * s, y + 2 * s, 4 * s, 3 * s);
      R(g, '#efe3c6', x + 2 * s, y + 2 * s, 2 * s, 2 * s);
      R(g, '#14100d', x + 3 * s, y + 2 * s, 2 * s, 1 * s); R(g, '#14100d', x + 7 * s, y + 2 * s, 2 * s, 1 * s);
    }
  }
  function drawSkullPip(g, x, y, s, on) {
    R(g, '#14100d', x, y, 13 * s, 12 * s);
    R(g, on ? '#d9d2be' : '#3a352c', x + s, y + s, 11 * s, 10 * s);
    if (on) {
      R(g, '#14100d', x + 3 * s, y + 3 * s, 2 * s, 3 * s); R(g, '#14100d', x + 8 * s, y + 3 * s, 2 * s, 3 * s);
      R(g, '#14100d', x + 5 * s, y + 7 * s, 3 * s, 1 * s);
      R(g, '#9aa7b2', x + 2 * s, y + 8 * s, 9 * s, 2 * s);
    }
  }
  function drawDuelHud(g, rc, opts) {
    var u = S.u; if (!u) return;
    if (S.phase === 'done') return;   /* result ribbon replaces the HUD: no STRIKE! bar or pips behind it */
    var mobile = !!opts.mobile, portrait = !!opts.portrait;
    var s = mobile ? 2 : 1, tx = mobile ? 2 : 1;
    var w = rc.w, h = rc.h, ox = rc.x, oy = rc.y;
    /* hearts top-left, skull pips top-right */
    var hy = mobile ? (portrait ? oy + 164 : oy + 44) : oy + 8;
    var hx = mobile ? (portrait ? ox + 16 : ox + 14) : ox + 10;
    for (var hh = 0; hh < 3; hh++) drawHeartIcon(g, hx + hh * 15 * s, hy, s, hh < u.hp);
    var pw = 3 * 15 * s;
    var py = mobile ? (portrait ? oy + 164 : oy + 46) : oy + 8;
    var pxp = mobile ? (portrait ? ox + w - 16 - pw : ox + w - 16 - pw) : ox + w - 58;
    for (var fp = 0; fp < 3; fp++) drawSkullPip(g, pxp + fp * 15 * s, py, s, fp < u.foe);
    /* parry / stagger bar */
    if (u.phase === 'windup' || u.phase === 'window' || u.phase === 'stagger') {
      var bw = mobile ? Math.min(portrait ? 340 : 300, w - 100) : 112;
      var bh = mobile ? 8 : 6;
      var bx = Math.round(ox + w / 2 - bw / 2);
      var by = mobile ? (portrait ? oy + h - 200 : oy + h - 66) : oy + h - 28;
      var bh2 = mobile ? 4 : 2;
      R(g, '#14100d', bx - 3, by - 3, bw + 6, bh + 10);
      R(g, PAL.panel, bx, by, bw, bh + 4); R(g, PAL.line, bx, by, bw, bh);
      if (u.phase === 'stagger') {
        var fw = Math.round(bw * clamp(u.stagger / 1.3, 0, 1));
        R(g, PAL.brassDk, bx, by, fw, bh); R(g, PAL.brass, bx, by, fw, bh2); R(g, PAL.brassLt, bx, by, fw, 1);
        text(g, 'STRIKE!', bx + bw / 2, by - (mobile ? 24 : 14), { color: 'brass', align: 'center', scale: tx, shadow: 'dark' });
      } else {
        var prog2 = clamp(u.t / Math.max(0.01, u.wind), 0, 1);
        if (u.atk === 'overhead') {
          R(g, PAL.redDk, bx, by, bw, bh);
          R(g, PAL.red, bx + Math.round(bw * 0.08), by, Math.round(bw * 0.84), bh);
          R(g, '#e07a5f', bx + Math.round(bw * 0.08), by, Math.round(bw * 0.84), 1);
        } else {
          var sx0 = bx + Math.round(bw * 0.56);
          R(g, PAL.brassDk, sx0, by, bw - (sx0 - bx), bh);
          R(g, PAL.brass, sx0, by, bw - (sx0 - bx), bh2); R(g, PAL.brassLt, sx0, by, bw - (sx0 - bx), 1);
        }
        var curx = bx + Math.round(bw * prog2);
        R(g, '#14100d', curx - 2, by - 4, 5, bh + 9); R(g, '#fff6d8', curx - 1, by - 3, 3, bh + 7);
        R(g, PAL.bone, curx - 1, by - 2, 1, bh + 5);
      }
    }
    if (S.msg && !(mobile && !portrait)) {
      /* mobile landscape folds S.msg into the footer strip so it never overlaps the parry bar */
      var my2 = mobile ? (portrait ? oy + h - 160 : oy + h - 42) : oy + h - 16;
      var lbl = Viewport.clipText(S.msg, mobile ? (portrait ? 30 : 34) : 64);
      if (mobile) {
        var mw = Math.min(w - 40, Art.textWidth(lbl, 2) + 26);
        panel(g, Math.round(ox + w / 2 - mw / 2), my2 - 8, mw, 30, 'hud');
      }
      text(g, lbl, ox + w / 2, my2, { color: 'bone', align: 'center', scale: tx, shadow: 'dark' });
    }
  }
  function duelDraw(ctx) {
    if (S.arenaOn && window.BossArena) { BossArena.draw(ctx); S.aims = BossArena.aims(); return; }
    drawDuelScene(ctx, V, { mobile: false, portrait: false });
    drawDuelHud(ctx, V, { mobile: false, portrait: false });
    S.aims = [{ x: V.x + 40, y: V.y + 40, w: V.w - 80, h: V.h - 50 }];
  }

  function duelMobileTitle(ctx, portrait) {
    var vw = MV.vw;
    var tag = (S.kind === 'duel' ? 'CAPTAIN DUEL' : 'MINIGAME') + ' / ' + String(S.region || '').toUpperCase();
    if (portrait) {
      panel(ctx, 8, 78, 464, 64, 'hud');
      text(ctx, fitMob(S.name, 436, 2), 240, 86, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      text(ctx, fitMob(tag, 436, 2), 240, 112, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    } else {
      var pw = vw - 16;
      var tagMax = Math.min(24, Math.floor((pw * 0.46 - 12) / 12));
      var nameW = Math.max(12, pw - 24 - Math.min(Art.textWidth(tag, 2), tagMax * 12) - 12);
      panel(ctx, 8, 3, pw, 34, 'hud');
      text(ctx, fitMob(S.name, nameW, 2), 18, 8, { color: 'brass', scale: 2, shadow: 'dark' });
      text(ctx, fitMob(tag, tagMax * 12, 2), vw - 16, 8, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    }
  }
  function duelMobileFooter(ctx, portrait) {
    var vw = MV.vw, vh = MV.vh;
    if (portrait) {
      var fy = Math.round(vh - 90);
      panel(ctx, 8, fy, 464, 84, 'hud');
      var lines = Art.wrap(hintText(), 34).slice(0, 2);
      for (var i = 0; i < lines.length; i++) {
        text(ctx, lines[i], 240, fy + 18 + i * 22, { color: S.phase === 'done' ? 'brass' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
      }
    } else {
      /* lifted footer strip: the hint line keeps 8px bottom padding so it is never clipped at the edge */
      panel(ctx, 8, 284, vw - 16, 31, 'hud');
      R(ctx, PAL.brassDk, 14, 286, vw - 28, 1);
      var footTxt = S.msg ? S.msg : hintText();
      text(ctx, Viewport.clipText(footTxt, Math.floor((vw - 60) / 12)), vw / 2, 291, { color: S.msg || S.phase === 'done' ? 'brass' : 'bone', align: 'center', scale: 2, shadow: 'dark' });
    }
  }
  function drawDuelWipe(ctx, portrait) {
    if (S.phase === 'closed' || S.phase === 'play') return;
    var p = clamp(S.wipe, 0, 1);
    if (p >= 1) return;
    var k = Math.round(p * 12) / 12;
    var w = MV.vw, h = MV.vh;
    var edge = Math.round(w * k);
    if (k < 1) {
      if (S.wipeIn) R(ctx, '#14100d', edge, 0, w - edge, h); else R(ctx, '#14100d', 0, 0, edge, h);
      R(ctx, PAL.brass, S.wipeIn ? edge : edge - 2, 0, 2, h);
    }
  }
  /* Result ribbon: compact top strip in landscape, and in portrait one solid brass-framed card
     centred over the dimmed duel deck. Every line uses bright bone/white/gold on the dark plate
     with an ink shadow, so the outcome and the close button read clearly over the backdrop. */
  function drawDuelResultMobile(ctx, portrait) {
    if (S.phase !== 'done') return;
    var w = MV.vw, h = MV.vh, win = S.hit, hot = [];
    dith(ctx, '#05070a', 0, 0, w, h, 13);
    var msg = S.msg || 'THE CAPTAIN KEEPS THE DECK.';
    var reward = '+' + (S.paid || S.reward) + ' GOLD';
    if (!portrait) {
      var spec = { title: win ? 'DUEL WON!' : 'FAILED', bad: !win, line2: win ? reward : msg, note: regionTag(), buttons: [{ label: 'TAP TO CLOSE', primary: true, fn: dismiss }] };
      if (window.Horizon && Horizon.ribbon) { Horizon.ribbon(ctx, { vw: w, vh: h, port: false }, spec, hot); return; }
      panel(ctx, 8, 6, w - 16, 56, 'hud');
      text(ctx, spec.title, 20, 14, { color: win ? 'gold' : 'red', scale: 2, shadow: 'dark' });
      text(ctx, fitMob(win ? reward : msg, w - 160, 2), 20, 38, { color: 'white', scale: 2, shadow: 'dark' });
      panel(ctx, w - 132, 22, 116, 44, 'parch');
      text(ctx, 'CLOSE', w - 74, 37, { color: 'ink', align: 'center', scale: 2, shadow: null });
      return;
    }
    var cx = Math.round(w / 2), cardX = 20, cardW = w - 40, pad = 16;
    var subLines = win ? [reward] : Art.wrap(msg, 28).slice(0, 3);
    var tagLines = Art.wrap(regionTag(), 30).slice(0, 2);
    var bandH = 78, btnH = 64;
    var cardH = bandH + 18 + subLines.length * 30 + 14 + tagLines.length * 24 + 24 + btnH + 24;
    var cardY = Math.max(70, Math.round((h - cardH) / 2) - 24);
    panel(ctx, cardX, cardY, cardW, cardH, 'hud');
    R(ctx, PAL.brass, cardX + 2, cardY + 2, cardW - 4, 2);
    R(ctx, PAL.brass, cardX + 2, cardY + cardH - 4, cardW - 4, 2);
    /* title band: worn brass banner for a win, scorched red timber for a loss */
    var bx = cardX + 14, bw = cardW - 28, by = cardY + 14;
    R(ctx, OUT, bx - 2, by - 2, bw + 4, bandH + 4);
    R(ctx, win ? '#8a6a22' : '#6a1f1a', bx, by, bw, bandH);
    dith(ctx, win ? '#c9a227' : '#8f2a24', bx, by, bw, bandH, 4);
    dith(ctx, '#14100d', bx, by + bandH - 14, bw, 14, 6);
    R(ctx, win ? '#f0d089' : '#e07a5f', bx, by, bw, 2);
    R(ctx, '#14100d', bx, by + bandH - 1, bw, 1);
    [[bx + 4, by + 5], [bx + bw - 8, by + 5], [bx + 4, by + bandH - 9], [bx + bw - 8, by + bandH - 9]].forEach(function (p) {
      R(ctx, OUT, p[0] - 1, p[1] - 1, 6, 6); R(ctx, PAL.brass, p[0], p[1], 4, 4); PX(ctx, '#fff6d8', p[0], p[1]);
    });
    text(ctx, win ? 'DUEL WON!' : 'DUEL LOST', cx, by + 17, { color: 'white', align: 'center', scale: 3, shadow: 'dark' });
    var y = cardY + bandH + 30;
    for (var i = 0; i < subLines.length; i++) {
      text(ctx, fitMob(subLines[i], cardW - pad * 2, 2), cx, y, { color: win ? 'gold' : 'white', align: 'center', scale: 2, shadow: 'dark' });
      y += 30;
    }
    /* brass divider */
    y += 2;
    R(ctx, OUT, cardX + 34, y - 1, cardW - 68, 3);
    R(ctx, PAL.brassDk, cardX + 34, y, cardW - 68, 1); R(ctx, PAL.brass, cardX + 40, y + 1, cardW - 80, 1);
    y += 14;
    for (var j = 0; j < tagLines.length; j++) {
      text(ctx, fitMob(tagLines[j], cardW - pad * 2, 2), cx, y, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      y += 24;
    }
    /* close button: bone parchment plate with ink text, 64 buffer px tall */
    var btnX = cardX + 28, btnW = cardW - 56, btnY = cardY + cardH - btnH - 24;
    panel(ctx, btnX, btnY, btnW, btnH, 'parch');
    R(ctx, '#a8905e', btnX + 2, btnY + 2, btnW - 4, 1);
    R(ctx, '#fff6d8', btnX + 2, btnY + 4, btnW - 4, 1);
    text(ctx, 'TAP TO CLOSE', cx, btnY + Math.round((btnH - 14) / 2) - 1, { color: 'ink', align: 'center', scale: 2, shadow: null });
    if (Math.floor(S.t * 3) % 2) { R(ctx, PAL.brassDk, cx - 5, btnY + btnH + 8, 11, 2); PX(ctx, PAL.brassDk, cx - 1, btnY + btnH + 10); }
  }
  function drawDuelMobile(ctx) {
    if (S.arenaOn && window.BossArena) { BossArena.draw(ctx); S.aims = BossArena.aims(); return; }
    var portrait = MV.portrait, w = MV.vw, h = MV.vh;
    ctx.clearRect(0, 0, w, h);
    var rc = { x: 0, y: 0, w: w, h: h };
    if (S.phase !== 'closed') drawDuelScene(ctx, rc, { mobile: true, portrait: portrait, landscape: !portrait });
    if (S.phase !== 'closed' && S.phase !== 'in') {
      drawDuelHud(ctx, rc, { mobile: true, portrait: portrait, landscape: !portrait });
      if (S.phase !== 'done') {
        duelMobileTitle(ctx, portrait);
        duelMobileFooter(ctx, portrait);
      }
    } else if (S.phase === 'in') {
      duelMobileTitle(ctx, portrait);
      duelMobileFooter(ctx, portrait);
    }
    /* stepped gold win flash on the glass edge */
    if (S.flash > 0) {
      var fw = S.flash > 0.1 ? 5 : 2;
      R(ctx, '#efe3c6', 0, 0, w, fw); R(ctx, '#efe3c6', 0, h - fw, w, fw);
      R(ctx, '#efe3c6', 0, 0, fw, h); R(ctx, '#efe3c6', w - fw, 0, fw, h);
      dith(ctx, PAL.brass, fw, fw, w - fw * 2, 2, 6); dith(ctx, PAL.brass, fw, h - fw - 2, w - fw * 2, 2, 6);
    }
    drawDuelWipe(ctx, portrait);
    if (S.phase === 'done') {
      drawDuelResultMobile(ctx, portrait);
      S.aims = [{ x: 0, y: 0, w: w, h: h }];
    } else {
      /* the whole duelling deck is the parry / riposte tap zone: never a zero-height aim box */
      S.aims = [{ x: 0, y: 0, w: w, h: h }];
    }
    /* subtle outer ink frame so the glass edge stays crisp */
    R(ctx, '#14100d', 0, 0, w, 3); R(ctx, '#14100d', 0, h - 3, w, 3);
    R(ctx, '#14100d', 0, 0, 3, h); R(ctx, '#14100d', w - 3, 0, 3, h);
    R(ctx, PAL.brassDk, 3, 3, w - 6, 1); R(ctx, PAL.brassDk, 3, h - 4, w - 6, 1);
    R(ctx, PAL.brassDk, 3, 3, 1, h - 6); R(ctx, PAL.brassDk, w - 4, 3, 1, h - 6);
  }
  function duelUpdate(dt) {
    var u = S.u; if (!u) return;
    u.flash = Math.max(0, u.flash - dt);
    if (u.callT > 0) u.callT = Math.max(0, u.callT - dt);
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
    dith(ctx, '#07090c', V.x, V.y, V.w, V.h, 12);
    panel(ctx, V.x + 70, V.y + 40, V.w - 140, 140, 'hud');
    text(ctx, win ? (S.kind === 'dig' ? 'CHEST FOUND!' : S.kind === 'vault' ? 'VAULT OPEN!' :
      S.kind === 'lock' ? 'LOCK OPEN!' : 'DUEL WON!') : 'FAILED',
      240, V.y + 52, { color: win ? 'brass' : 'red', align: 'center', scale: 2, shadow: 'dark' });
    var chest = S.kind === 'dig' ? (S.d && S.d.chest) : S.kind === 'lock' ? (S.curse ? 'chest_cursed' : 'chest_captain') : null;
    if (chest) {
      spr(ctx, win ? chest + '_open' : chest, 240 - 32, V.y + 76, 2);
      if (!win) dith(ctx, '#000000', 240 - 34, V.y + 138, 68, 3, 10);
    } else {
      spr(ctx, win ? 'rune_star' : 'lock_broken', 240 - 16, V.y + 82, 1);
      if (S.kind === 'duel') { spr(ctx, win ? 'bone_pile' : 'cue_shadow', 240 - 16, V.y + 82, 1); }
    }
    if (win) text(ctx, '+' + (S.paid || S.reward) + ' GOLD', 240, V.y + 148, { color: 'brass', align: 'center', shadow: 'dark' });
    else text(ctx, S.msg || 'THE ISLE KEEPS ITS SECRET.', 240, V.y + 148, { color: 'bone', align: 'center', shadow: 'dark' });
    text(ctx, 'TAP TO CLOSE', 240, V.y + 164, { color: 'steel', align: 'center', shadow: 'dark' });
    S.aims = [{ x: V.x, y: V.y, w: V.w, h: V.h }];
  }

  /* ---------------------------------------------------------------- loop */
  function update(dt) {
    if (!S.open) return;
    if (S.arenaOn && window.BossArena) { BossArena.update(dt); syncArena(); return; }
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
  var MV = { mobile: false, portrait: false, landscape: false, vw: 480, vh: 320, ox: 0, oy: 0 };
  function metrics() {
    var vp = window.Viewport;
    MV.mobile = !!(vp && vp.mobile);
    MV.portrait = !!(vp && vp.portrait);
    MV.landscape = !!(vp && vp.landscape);
    MV.vw = vp ? vp.w : W; MV.vh = vp ? vp.h : H;
    MV.ox = 0; MV.oy = 0;
    return MV;
  }
  function mapPointer(x, y) {
    metrics();
    return { x: x, y: y };
  }
  function regionTag() {
    return (S.kind === 'dig' ? 'DIG THE MARK' : S.kind === 'vault' ? 'RIDDLE VAULT' :
      S.kind === 'lock' ? (S.curse ? 'CURSED CHEST' : 'PIN TUMBLER') : 'CAPTAIN DUEL') + ' / ' + String(S.region || '').toUpperCase();
  }
  function hintMobile() {
    if (S.phase === 'done') return 'TAP TO CLOSE';
    if (S.kind === 'dig') return 'TAP WHEN THE MARKER CROSSES THE GOLD SWEET SPOT';
    if (S.kind === 'vault') return 'TAP A RING TO TURN IT. SET EVERY RUNE NORTH.';
    if (S.kind === 'lock') return S.l && S.l.stage === 'shanty' ? 'TAP A LANE ON THE BEAT TO SOOTHE THE CHEST' : 'TAP WHEN THE PIN REACHES THE GOLD SHEAR LINE';
    return (S.u && S.u.atk === 'overhead' && (S.u.phase === 'windup' || S.u.phase === 'window'))
      ? 'RED OVERHEAD: SWIPE LEFT OR RIGHT TO DODGE' : 'TAP IN THE GOLD WINDOW TO PARRY, THEN STRIKE';
  }
  function fitMob(s, maxPx, sc) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, maxPx, sc) : s; }
  /* ---------------- phone-native minigame layouts (dig, vault, lock) ----------------
     Full-bleed scenes fill the whole phone buffer: no 480x320 cabinet, no side rails. */
  function ML() {
    var port = MV.portrait, vw = MV.vw, vh = MV.vh;
    return { port: port, vw: vw, vh: vh };
  }
  function miniFooterLines(L) {
    if (L.port) {
      if (S.kind === 'vault' && S.riddle && S.phase !== 'done') return Art.wrap(S.riddle, 34).slice(0, 2);
      return Art.wrap(hintMobile(), 34).slice(0, 3);
    }
    var t = (S.kind === 'vault' && S.riddle && S.phase !== 'done') ? S.riddle : hintMobile();
    return Art.wrap(t, Math.floor((L.vw - 44) / 12)).slice(0, 2);
  }
  function miniField(L) {
    if (L.port) { var fy = L.vh - 12 - 90; return { x: 8, y: 78, w: L.vw - 16, h: (fy - 8) - 78, fy: fy }; }
    var lines = miniFooterLines(L), fh = Math.max(32, 14 + lines.length * 18);
    var fy2 = L.vh - 4 - fh;
    return { x: 8, y: 43, w: L.vw - 16, h: (fy2 - 6) - 43, fy: fy2 };
  }
  function drawMiniHeader(ctx, L) {
    var vw = L.vw, tag = regionTag(), name = S.name || 'ISLAND CHALLENGE';
    if (L.port) {
      panel(ctx, 8, 8, vw - 16, 64, 'hud');
      R(ctx, PAL.brass, 9, 9, vw - 18, 1);
      text(ctx, fitMob(name, vw - 44, 2), vw / 2, 17, { color: 'brass', align: 'center', scale: 2, shadow: 'dark' });
      text(ctx, fitMob(tag, vw - 44, 2), vw / 2, 43, { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    } else {
      panel(ctx, 8, 3, vw - 16, 36, 'hud');
      R(ctx, PAL.brass, 9, 4, vw - 18, 1);
      var tagW = Math.min(Art.textWidth(tag, 2), Math.floor((vw - 36) * 0.46));
      text(ctx, fitMob(name, vw - 36 - tagW - 12, 2), 18, 13, { color: 'brass', scale: 2, shadow: 'dark' });
      text(ctx, fitMob(tag, tagW, 2), vw - 16, 13, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
    }
  }
  function drawMiniFooter(ctx, L) {
    if (S.phase !== 'play') return;
    var lines = miniFooterLines(L), vw = L.vw, vh = L.vh, F = miniField(L);
    var col = (S.kind === 'vault' && S.riddle) ? 'steel' : 'bone';
    if (L.port) {
      panel(ctx, 8, F.fy, vw - 16, 90, 'hud');
      var y0 = F.fy + Math.round((90 - lines.length * 22) / 2) + 4;
      for (var i = 0; i < lines.length; i++) text(ctx, fitMob(lines[i], vw - 44, 2), vw / 2, y0 + i * 22, { color: col, align: 'center', scale: 2, shadow: 'dark' });
    } else if (S.kind === 'lock' && S.l && S.l.stage === 'shanty') {
      var fh = vh - 4 - F.fy;
      panel(ctx, 8, F.fy, vw - 16, fh, 'hud');
      text(ctx, 'TAP A LANE ON THE BEAT', 18, F.fy + Math.round((fh - 14) / 2), { color: 'bone', scale: 2, shadow: 'dark' });
      text(ctx, 'SOOTHE ' + Math.round(S.l.calm * 100) + '%', 292, F.fy + Math.round((fh - 14) / 2), { color: 'teal', scale: 2, shadow: 'dark' });
      var gx2 = 452, gw2 = vw - 16 - gx2, gy2 = F.fy + 10, gh2 = 12;
      R(ctx, OUT, gx2 - 2, gy2 - 2, gw2 + 4, gh2 + 4); R(ctx, '#241a12', gx2, gy2, gw2, gh2);
      R(ctx, '#8fe8d8', gx2, gy2, Math.round(gw2 * S.l.calm), gh2); dith(ctx, '#fff6d8', gx2, gy2, Math.round(gw2 * S.l.calm), 4);
    } else {
      var fh2 = vh - 4 - F.fy, lh = 18;
      panel(ctx, 8, F.fy, vw - 16, fh2, 'hud');
      var y2 = F.fy + Math.round((fh2 - lines.length * lh) / 2) + 3;
      for (var k = 0; k < lines.length; k++) text(ctx, fitMob(lines[k], vw - 44, 2), vw / 2, y2 + k * lh, { color: col, align: 'center', scale: 2, shadow: 'dark' });
    }
  }
  function drawMiniResultRibbon(ctx, L) {
    if (S.phase !== 'done') return false;
    var win = S.hit, hot = [];
    dith(ctx, '#07090c', 0, 0, L.vw, L.vh, 10);
    var title = win ? (S.kind === 'dig' ? 'CHEST FOUND!' : S.kind === 'vault' ? 'VAULT OPEN!' : 'LOCK OPEN!') : 'FAILED';
    var sub = win ? '+' + (S.paid || S.reward) + ' GOLD' : (S.msg || 'THE ISLE KEEPS ITS SECRET.');
    var spec;
    if (L.port) spec = { title: title, bad: !win, portLines: [sub].concat(Art.wrap(regionTag(), 34)), buttons: [{ label: 'TAP TO CLOSE', primary: true, fn: dismiss }] };
    else spec = { title: title, bad: !win, line2: sub, note: regionTag(), buttons: [{ label: 'TAP TO CLOSE', primary: true, fn: dismiss }] };
    if (window.Horizon && Horizon.ribbon) { Horizon.ribbon(ctx, { vw: L.vw, vh: L.vh, port: L.port }, spec, hot); return true; }
    panel(ctx, 8, 6, L.vw - 16, 70, 'hud');
    text(ctx, title, 20, 14, { color: win ? 'brass' : 'red', scale: 2, shadow: 'dark' });
    text(ctx, fitMob(sub, L.vw - 56, L.port ? 2 : 1), 20, 38, { color: 'bone', scale: L.port ? 2 : 1, shadow: 'dark' });
    return true;
  }
  function miniShake() {
    if (!(S.shake > 0)) return { x: 0, y: 0 };
    var k = MV.portrait ? 2 : 1;
    return { x: Math.round(Math.sin(S.t * 92) * Math.min(2, S.shake) * k), y: Math.round(Math.cos(S.t * 71) * Math.min(2, S.shake) * k) };
  }
  function drawMiniMobile(ctx) {
    var L = ML(), vw = L.vw, vh = L.vh, sh = miniShake();
    ctx.clearRect(0, 0, vw, vh);
    R(ctx, '#0b0e12', 0, 0, vw, vh);
    if (S.phase !== 'closed' && S.phase !== 'out') {
      ctx.save(); ctx.translate(sh.x, sh.y);
      if (S.kind === 'dig') drawDigMobile(ctx, L);
      else if (S.kind === 'vault') drawVaultMobile(ctx, L);
      else drawLockMobile(ctx, L);
      for (var i = 0; i < S.parts.length; i++) { var p = S.parts[i]; R(ctx, p.c, p.x, p.y, p.s, p.s); }
      ctx.restore();
      if (S.phase !== 'done') drawMiniHeader(ctx, L);
      if (S.phase === 'play') drawMiniFooter(ctx, L);
      if (S.phase === 'done') drawMiniResultRibbon(ctx, L);
    }
    if (S.phase === 'in' || S.phase === 'out') {
      var k = Math.round(clamp(S.wipe, 0, 1) * 12) / 12;
      if (k < 1) { var edge = Math.round(vw * k); R(ctx, '#0b0e12', S.wipeIn ? edge : 0, 0, S.wipeIn ? vw - edge : edge, vh); R(ctx, PAL.brass, S.wipeIn ? edge : edge - 2, 0, 2, vh); }
    }
    R(ctx, '#14100d', 0, 0, vw, 3); R(ctx, '#14100d', 0, vh - 3, vw, 3); R(ctx, '#14100d', 0, 0, 3, vh); R(ctx, '#14100d', vw - 3, 0, 3, vh);
  }
  function miniRhythmBar(ctx, x, y, w, h, marker, zone, center) {
    R(ctx, OUT, x - 3, y - 3, w + 6, h + 6); R(ctx, '#10141f', x, y, w, h);
    dith(ctx, '#1b2937', x, y, w, h, 4);
    for (var tick = 1; tick < 8; tick++) R(ctx, '#2a3540', x + Math.round(w * tick / 8), y + 3, 1, h - 6);
    var zw = Math.max(30, w * zone * 2), zx = x + w * (center - zone);
    R(ctx, '#7a5a1e', zx, y, zw, h); R(ctx, '#c9a227', zx, y, zw, 4); dith(ctx, '#f9c74f', zx, y + 4, zw, h - 4, 6);
    var mx = x + w * marker;
    R(ctx, OUT, mx - 4, y - 6, 9, h + 12); R(ctx, '#fff6d8', mx - 2, y - 5, 4, h + 10);
    R(ctx, '#a4161a', mx - 1, y - 5, 2, 5);
  }
  function drawDigMobile(ctx, L) {
    var d = S.d; if (!d) return;
    var th = d.theme, g = ctx, vw = L.vw, vh = L.vh, port = L.port;
    var surface = port ? 300 : 118, cx = port ? 250 : Math.round(vw * 0.52);
    var pw = port ? 184 : 176, ph0 = cx - Math.round(pw / 2), ph1 = ph0 + pw;
    var bandH = port ? 88 : 48, pitBot = surface + bandH * 3;
    var sb = Math.ceil(surface / 4);
    for (var i = 0; i < 4; i++) R(g, th.sky[i], -6, i * sb, vw + 12, sb + 1);
    for (var b = 1; b < 4; b++) checker(g, th.sky[b], -6, b * sb - 1, vw + 12, 3, b & 1);
    dith(g, th.sky[3], -6, Math.round(surface * 0.84), vw + 12, Math.round(surface * 0.16), 6);
    var sunR = port ? 24 : 14, sx = Math.round(vw * 0.84), sy = port ? 138 : 70;
    disc(g, sx, sy, sunR, mix(th.ztone, '#ffffff', 0.35));
    dithDisc(g, mix(th.ztone, '#ffffff', 0.2), sx, sy, sunR + 14, 4);
    [[Math.round(vw * 0.20), port ? 128 : 62, port ? 2 : 1], [Math.round(vw * 0.56), port ? 108 : 56, port ? 1.5 : 1]].forEach(function (c) {
      var k = c[2]; disc(g, c[0], c[1] + 3 * k, 6 * k, '#cfe0e8'); disc(g, c[0] + 8 * k, c[1] + 1 * k, 8 * k, '#e8f4f8'); disc(g, c[0] + 18 * k, c[1] + 4 * k, 5 * k, '#cfe0e8');
      R(g, '#e8f4f8', c[0] - 6 * k, c[1] + 4 * k, 26 * k, 3 * k); dith(g, '#9fb8c4', c[0] - 6 * k, c[1] + 7 * k, 26 * k, 2 * k, 7);
    });
    for (var ix = 0; ix < (port ? 90 : 70); ix++) { var ih = 4 + Math.round((Math.sin(ix * 0.13) * 3 + Math.sin(ix * 0.37) * 2) * (port ? 1.8 : 1.2)); R(g, '#2b4f63', ph0 - 20 + ix, surface - 6 - ih, 1, ih); }
    dith(g, '#9fd8e6', ph0 - 20, surface - 8, port ? 90 : 70, 3, 6);
    R(g, th.earth, -6, surface, vw + 12, vh - surface + 12);
    dith(g, mix(th.earth, '#8a6a3a', 0.5), -6, surface, vw + 12, vh - surface + 12, 7);
    for (var wy = surface; wy < vh + 12; wy += 11) checker(g, mix(th.earth, '#c8935a', 0.35), -6, wy, vw + 12, 1, (wy / 11) & 1);
    R(g, OUT, ph0 - 4, surface - 4, pw + 8, vh - surface + 12);
    R(g, '#150f0c', ph0, surface, pw, vh - surface + 12);
    var off = Math.round(d.shift * (bandH / 62));
    ctx.save(); ctx.beginPath(); ctx.rect(ph0, surface, pw, vh - surface); ctx.clip();
    for (var Ly = 0; Ly < 5; Ly++) {
      var by = surface + Ly * bandH - off;
      if (by > pitBot + 10) break;
      var name = th.layers[Math.min(th.layers.length - 1, Ly)];
      for (var ty = by; ty < by + bandH; ty += 32) for (var tx = 0; tx < pw; tx += 32) spr(g, name, ph0 + tx, ty, 1);
      R(g, OUT, ph0, by + bandH, pw, 2);
    }
    ctx.restore();
    R(g, '#3b2a1c', ph0 - 8, surface, 5, vh - surface); R(g, '#6b4a2e', ph0 - 6, surface, 2, vh - surface);
    R(g, '#3b2a1c', ph1 + 3, surface, 5, vh - surface); R(g, '#6b4a2e', ph1 + 5, surface, 2, vh - surface);
    R(g, th.cap, -6, surface - 8, vw + 12, port ? 8 : 6); R(g, th.capHi, -6, surface - 9, vw + 12, 2);
    dith(g, mix(th.cap, '#000000', 0.35), -6, surface - 2, vw + 12, 4, 5);
    line(g, cx - 11, surface - 20, cx + 11, surface - 4, '#8a5a30', 4); line(g, cx + 11, surface - 20, cx - 11, surface - 4, '#8a5a30', 4);
    line(g, cx - 10, surface - 20, cx + 10, surface - 5, '#c8935a', 2); line(g, cx + 10, surface - 20, cx - 10, surface - 5, '#c8935a', 2);
    var swing = d.swing, ssc = port ? 3 : 2;
    var shx = ph0 - (port ? 100 : 84), shy = (port ? 148 : 60) + Math.round(swing > 0 ? Math.sin((0.2 - swing) * 26) * (port ? 12 : 8) : 0);
    dith(g, '#000000', shx + 6 * ssc, shy + 28 * ssc, 22 * ssc, 3, 6);
    if (!spr(g, swing > 0.05 ? 'shovel_strike' : 'shovel', shx, shy, ssc)) { R(g, '#8a5a30', shx + 10 * ssc, shy + 4 * ssc, 4 * ssc, 40 * ssc); R(g, '#c9d6da', shx + 2 * ssc, shy + 44 * ssc, 22 * ssc, 12 * ssc); }
    if (d.depth >= 2) {
      var chs = port ? 4 : 2, cw = 32 * chs, chx = cx - cw / 2, chy = port ? 404 : 182;
      dithDisc(g, '#000000', cx, chy + cw - 6, chs === 4 ? 60 : 34, 10);
      spr(g, d.chest, chx, chy, chs);
      if (d.depth < 3) { for (var my = 0; my < cw * 0.5; my++) dith(g, th.dust, chx, chy + cw * 0.45 + my, cw, 1, 10); }
      else { if (((S.t * 2) % 1) < 0.5) spr(g, 'glint', chx + cw - 20, chy + 8, port ? 2 : 1); dithDisc(g, th.ztone, cx, chy + cw / 2, cw * 0.4, 2); }
    }
    var railX = port ? 14 : 20, rRow = port ? 56 : 36, rY = surface + (port ? 34 : 22);
    for (var k = 0; k < 3; k++) {
      var ky = rY + k * rRow, done = d.depth > k;
      R(g, OUT, railX - 2, ky - 2, 30, 30); R(g, done ? '#7a5a1e' : '#241a12', railX, ky, 26, 26);
      R(g, done ? '#f0d089' : '#5f6b74', railX + 2, ky + 2, 22, 2);
      text(ctx, (k + 1) + '', railX + 13, ky + 6, { color: done ? 'ink' : 'steel', align: 'center', scale: 2, shadow: done ? null : 'dark' });
      text(ctx, fitMob(th.names[k].split(' ')[0], ph0 - 16 - (railX + 34), 2), railX + 34, ky + 6, { color: done ? 'gold' : 'steel', scale: 2, shadow: 'dark' });
    }
    var pipsX = vw - 16 - 78, pipsY = port ? 110 : 68;
    for (var s2 = 0; s2 < 3; s2++) {
      var on = s2 < d.strikes, px2 = pipsX + s2 * 30;
      R(g, OUT, px2 - 2, pipsY - 2, 28, 28); R(g, on ? '#7a5a1e' : '#241a12', px2, pipsY, 24, 24);
      R(g, on ? '#c9a227' : '#2a2118', px2 + 9, pipsY + 3, 6, 14); R(g, on ? '#fff6d8' : '#3b2a1c', px2 + 7, pipsY + 17, 10, 4);
    }
    text(ctx, 'DEPTH ' + d.depth + '/3', vw - 16, port ? 88 : 46, { color: 'gold', align: 'right', scale: 2, shadow: 'dark' });
    if (port) miniRhythmBar(ctx, 24, 768, vw - 48, 26, d.marker, d.zone, d.center);
    else miniRhythmBar(ctx, 130, 246, 440, 18, d.marker, d.zone, d.center);
    if (d.depth >= 3) text(ctx, 'METAL!', cx, port ? 366 : 164, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    S.aims = [{ x: 0, y: 0, w: vw, h: vh }];
  }
  function drawVaultMobile(ctx, L) {
    var v = S.v; if (!v) return;
    var g = ctx, vw = L.vw, vh = L.vh, port = L.port, F = miniField(L);
    R(g, '#1b1a18', 0, 0, vw, vh);
    for (var row = 0; row < Math.ceil(vh / 28); row++) {
      var by = row * 28, sx = (row & 1) ? -24 : 0;
      for (var bx = sx; bx < vw; bx += 48) {
        var w0 = Math.min(46, vw - bx); if (w0 <= 2) continue;
        R(g, '#2d2b26', bx, by, w0, 26); R(g, '#3d3a33', bx + 1, by + 1, w0 - 2, 22);
        dith(g, '#4a463c', bx + 2, by + 2, w0 - 4, 20, 4); dith(g, '#231f1a', bx + 2, by + 18, w0 - 4, 6, 5);
        R(g, OUT, bx, by + 26, w0, 1);
      }
    }
    dith(g, '#0b0906', 0, 0, vw, vh, 3);
    [[Math.round(vw * 0.11), port ? 400 : 150], [Math.round(vw * 0.89), port ? 400 : 150]].forEach(function (p) {
      dith(g, '#7a4a1a', p[0] - 24, p[1] - 16, 48, 38, 4);
      R(g, '#3b2a1c', p[0] - 4, p[1] + 4, 8, 18);
      spr(g, 'cue_fire', p[0] - (port ? 20 : 14), p[1] - (port ? 26 : 18), port ? 3 : 1);
    });
    var n = v.rings.length, dr = port ? 156 : 100;
    if (!port) { var lim = Math.floor(((F.fy - 8) - 44) / 2) - 6; if (dr > lim) dr = lim; }
    var cx = Math.round(vw / 2), cy = port ? 516 : Math.round((44 + (F.fy - 8)) / 2);
    var r0 = port ? 58 : 36, step = port ? 20 : 13;
    while (r0 + (n - 1) * step + 4 > dr) step--;
    disc(g, cx, cy, dr, '#241f1a');
    ring(g, cx, cy, dr, dr - 8, '#3d3a33');
    disc(g, cx - 2, cy - 2, dr - 12, '#2d2b26');
    dith(g, '#4a463c', cx - dr + 12, cy - dr + 12, (dr - 12) * 2, (dr - 12) * 2, 4);
    var dsc = port ? 4 : 3;
    spr(g, 'vault_door', cx - dsc * 16, cy - dsc * 16, dsc);
    var sel = v.sel === undefined ? 0 : clamp(v.sel | 0, 0, n - 1);
    S.aims = [];
    v.rings.forEach(function (r, i) {
      var rrad = r0 + i * step, solved = r.step === 0;
      var a = -Math.PI / 2 + r.step * Math.PI / 4;
      ring(g, cx, cy, rrad + 3, rrad - 7, OUT);
      ring(g, cx, cy, rrad + 2, rrad - 6, solved ? '#8a6a22' : '#4a463c');
      ring(g, cx, cy, rrad + 1, rrad - 4, solved ? '#c9a227' : '#6b6a62');
      dith(g, solved ? '#f9c74f' : '#3d3a33', cx - rrad, cy - rrad, rrad * 2, rrad * 2, 2);
      if (i === sel && !v.solved) {
        var gs = Math.floor(S.t * 6) % 2 ? '#fff6d8' : '#f9c74f';
        ring(g, cx, cy, rrad + 6, rrad + 4, OUT);
        ring(g, cx, cy, rrad + 4, rrad - 4, gs);
      }
      var nx = cx + Math.cos(a) * rrad, ny = cy + Math.sin(a) * rrad;
      R(g, OUT, nx - 9, ny - 9, 19, 19); R(g, solved ? '#c9a227' : '#4a463c', nx - 7, ny - 7, 15, 15);
      if (solved) R(g, '#fff6d8', nx - 3, ny - 3, 6, 6);
      var rxp = cx + Math.cos(a + Math.PI) * rrad - 8, ryp = cy + Math.sin(a + Math.PI) * rrad - 8;
      spr(g, r.rune, rxp, ryp, 1);
      if (r.flash > 0) ring(g, cx, cy, rrad + 6, rrad - 9, '#f9c74f');
      /* four 56x56 touch boxes ride every ring band so each rune is easy to hit */
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dv) {
        S.aims.push({ x: Math.round(cx + dv[0] * rrad - 28), y: Math.round(cy + dv[1] * rrad - 28), w: 56, h: 56, ring: rrad });
      });
    });
    S.aimC = { x: cx, y: cy };
    var ksolved = v.rings.every(function (q) { return q.step === 0; });
    R(g, OUT, cx - 13, cy - dr - 24, 26, 20); R(g, ksolved ? '#f9c74f' : '#7a5a1e', cx - 10, cy - dr - 21, 20, 14);
    line(g, cx, cy - dr - 4, cx, cy - dr + 12, '#8a6a22', 2);
    if (v.solved) {
      spr(g, 'constellation', cx - 64, cy - 30, 4);
      text(ctx, 'THE VAULT OPENS', cx, cy - 4, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    }
    if (S.phase === 'play') {
      text(ctx, 'RUNES ' + v.rings.filter(function (q) { return q.step === 0; }).length + '/' + v.rings.length, 20, port ? 92 : 46, { color: 'gold', scale: 2, shadow: 'dark' });
      if (!v.solved) text(ctx, 'PICK ' + (sel + 1) + '/' + v.rings.length, 20, port ? 116 : 68, { color: 'teal', scale: 2, shadow: 'dark' });
      spr(g, 'hourglass', vw - 84, port ? 86 : 42, 2);
      var frac = clamp(v.time / v.limit, 0, 1), tx2 = vw - 16 - 110, ty2 = port ? 154 : 104;
      R(g, OUT, tx2 - 3, ty2 - 3, 116, 18); R(g, '#241a12', tx2, ty2, 110, 12);
      R(g, frac < 0.3 ? '#ff5a1a' : '#f9c74f', tx2, ty2, Math.round(110 * frac), 12);
      dith(g, '#000000', tx2, ty2, Math.round(110 * frac), 12, 5);
    }
    S.aims.push({ x: cx - 28, y: cy - dr - 30, w: 56, h: 56 });
  }
  function drawLockMobile(ctx, L) {
    var l = S.l; if (!l) return;
    var g = ctx, vw = L.vw, vh = L.vh, port = L.port, F = miniField(L);
    R(g, '#11161a', 0, 0, vw, vh);
    for (var y2 = 0; y2 < vh; y2 += 16) { checker(g, '#1b232a', 0, y2, vw, 8, (y2 / 16) & 1); dith(g, '#0b0f12', 0, y2 + 8, vw, 8, 4); }
    var rock = ramp('#3a3a36'), shelf = ramp('#4a463c');
    if (l.stage === 'pick') {
      var ecx = port ? Math.round(vw * 0.67) : Math.round(vw * 0.74), ecy = port ? 480 : 160;
      var chx = port ? 46 : 96, chy = port ? 198 : 84, chs = 3;
      [[chx - 44, chy + 36, 34], [chx - 10, chy + 84, 24]].forEach(function (b) {
        disc(g, b[0], b[1], b[2], rock.d); disc(g, b[0] - 2, b[1] - 3, b[2] - 5, rock.b);
        dith(g, rock.m, b[0] - b[2], b[1] - b[2], b[2] * 2, b[2], 4); dith(g, '#000000', b[0] - b[2], b[1] + b[2] - 6, b[2] * 2, 6, 6);
      });
      disc(g, chx + 48, chy + 76, 64, OUT); disc(g, chx + 48, chy + 74, 61, shelf.d); disc(g, chx + 48, chy + 72, 56, shelf.b);
      dith(g, shelf.m, chx - 2, chy + 20, 100, 50, 3);
      R(g, shelf.h, chx + 6, chy + 66, 62, 1); dith(g, '#000000', chx - 4, chy + 60, 100, 3, 10);
      spr(g, S.curse ? 'chest_cursed' : 'chest_captain', chx, chy, chs);
      if (S.curse) {
        dithDisc(g, S.curse === 'sorrow' ? '#7ec8ff' : S.curse === 'rage' ? '#ff8a1c' : '#c8f08a', chx + 48, chy + 44, 44, 2);
        var chn = S.curse === 'sorrow' ? 'CHEST OF SORROW' : S.curse === 'rage' ? 'CHEST OF RAGE' : 'THOUSAND GROGS';
        text(ctx, chn, chx + 48, chy + 98, { color: 'red', align: 'center', scale: 2, shadow: 'dark' });
      }
      /* brass escutcheon drawn at 2x so the pin stack stays crisp and large */
      var brass = ramp('#a5812a');
      ctx.save(); ctx.translate(ecx, ecy); ctx.scale(2, 2);
      dithDisc(g, '#000000', 3, 4, 62, 8);
      disc(g, 0, 0, 62, OUT); disc(g, 0, 0, 60, brass.d); disc(g, 0, 0, 55, brass.b);
      dithDisc(g, brass.m, -2, -2, 52, 6); dithDisc(g, brass.d, 10, 12, 48, 4);
      ring(g, 0, 0, 60, 57, brass.m); ring(g, 0, 0, 45, 43, brass.d);
      for (var rv = 0; rv < 8; rv++) {
        var ra = rv * Math.PI / 4;
        R(g, OUT, Math.cos(ra) * 58 - 2, Math.sin(ra) * 58 - 2, 4, 4);
        PX(g, brass.h, Math.cos(ra) * 58 - 1, Math.sin(ra) * 58 - 1);
      }
      ring(g, 0, 0, 38, 37, brass.d);
      var winX = -18, winY = -56, winW = 36, winH = 112;
      R(g, OUT, winX - 2, winY - 2, winW + 4, winH + 4);
      R(g, '#2b2b28', winX, winY, winW, winH); dith(g, '#3d3a33', winX + 1, winY + 1, winW - 2, winH - 2, 4);
      var shearY = winY + Math.round(winH * 0.70);
      R(g, '#8a6a22', winX - 3, shearY - 1, winW + 6, 4); R(g, '#f9c74f', winX - 3, shearY + 1, winW + 6, 2);
      l.pins.forEach(function (p, i) {
        var ppx = winX + 3 + i * 6, bot = p.set ? shearY - 2 : shearY + 10 - p.lift * 22;
        for (var sp = 0; sp < 7; sp++) R(g, sp & 1 ? '#59636b' : '#8a9299', ppx - 1 + (sp & 1), bot - 40 + sp * 2, 6, 1);
        R(g, OUT, ppx - 1, bot - 30, 7, 30); R(g, p.set ? '#c9a227' : '#8a6a22', ppx, bot - 29, 5, 27);
        R(g, p.set ? '#fff6d8' : '#e0d8c0', ppx, bot - 5, 5, 4);
        if (p.set) R(g, '#f9c74f', ppx - 1, shearY - 3, 7, 3);
      });
      var act = l.pins[l.active];
      if (act) {
        var apx = winX + 3 + l.active * 6, abot = shearY + 10 - act.lift * 22;
        R(g, '#fff6d8', apx + 2, winY + 2, 1, shearY - winY - 4);
        spr(g, 'pick', apx - 9, abot - 10, 1);
        R(g, '#f9c74f', apx - 2, shearY - 4, 9, 1); PX(g, '#ffffff', apx + 2, shearY - 5);
      }
      ctx.restore();
      /* pick roll */
      var prx = 24, pry = port ? 786 : 224, prw = 184, prh = 52;
      R(g, '#2b2118', prx - 2, pry - 2, prw + 4, prh + 4); R(g, '#4a3020', prx, pry, prw, prh);
      dith(g, '#6b4a2e', prx + 2, pry + 2, prw - 4, prh - 4, 4);
      for (var pk = 0; pk < 3; pk++) {
        if (pk < l.picks) spr(g, 'pick', prx + 6 + pk * 56, pry - 14, 2);
        else R(g, '#241a12', prx + 22 + pk * 56, pry + 34, 18, 8);
      }
      if (S.phase === 'play') {
        text(ctx, 'PICKS ' + l.picks, prx + 4, pry - 30, { color: 'teal', scale: 2, shadow: 'dark' });
        text(ctx, 'PIN ' + Math.min(l.pins.length, l.active + 1) + '/' + l.pins.length, vw - 16, port ? 92 : 50, { color: 'gold', align: 'right', scale: 2, shadow: 'dark' });
      }
      S.aims = [{ x: 0, y: 0, w: vw, h: vh }];
    } else if (l.stage === 'shanty') {
      var sh = l.shanty;
      var port = L.port, k = port ? 2 : 0.9;
      var laneTop = port ? 140 : 90;
      var laneW = vw / 3;
      var laneCenters = [laneW * 0.5, laneW * 1.5, laneW * 2.5];
      var railY = Math.round(laneTop + sh.line * k);
      var selLane = l.sel === undefined ? 1 : clamp(l.sel | 0, 0, 2);
      var ln, halfW2, thick2, springY, archH2;
      /* full-bleed cursed-chest tavern vault */
      stoneWall(g, 0, 0, vw, vh, S.t, 3);
      if (port) {
        /* carved cornice under the header */
        R(g, OUT, 0, 72, vw, 13);
        R(g, '#6c5a44', 0, 73, vw, 11);
        R(g, '#c9ae84', 0, 73, vw, 1);
        dith(g, '#9a8260', 0, 74, vw, 3, 5);
        R(g, '#3b2d21', 0, 82, vw, 2);
        for (var cxx = 8; cxx < vw - 10; cxx += 16) { R(g, OUT, cxx, 77, 8, 6); R(g, '#8a7458', cxx + 1, 78, 6, 4); PX(g, '#c9ae84', cxx + 1, 78); }
        halfW2 = 64; thick2 = 12; springY = 170; archH2 = 86;
        for (ln = 0; ln < 3; ln++) stoneArch(g, laneCenters[ln], railY, halfW2, springY, archH2, thick2, 21 + ln, { plinth: false, moss: ln !== 1 });
        stonePillar(g, vw / 3, 96, railY, 20, 2);
        stonePillar(g, vw * 2 / 3, 96, railY, 20, 3);
        /* rigging swags, tattered banners, flickering sconces */
        ropeSwag(g, 4, 84, vw - 4, 84, 28, S.t, 2);
        tatterBanner(g, 5, 88, 18, 44, S.t, 1, '#2f5a7a', '#6aa8cc');
        tatterBanner(g, vw - 23, 88, 18, 44, S.t, 2, '#7a2f2f', '#c05a4a');
        shantySconce(g, vw / 3, 238, S.t, 1); shantySconce(g, vw * 2 / 3, 238, S.t, 2);
        shantySconce(g, vw / 3, 402, S.t, 3); shantySconce(g, vw * 2 / 3, 402, S.t, 4);
        shantySconce(g, vw / 3, 566, S.t, 7); shantySconce(g, vw * 2 / 3, 566, S.t, 8);
        for (ln = 0; ln < 3; ln++) laneTrack(g, Math.round(laneCenters[ln]), laneTop - 18, railY, ln, ln === selLane, S.t);
        beatRail(g, 6, vw - 6, railY, S.t);
        for (ln = 0; ln < 3; ln++) lanePlaque(g, Math.round(laneCenters[ln]), railY + 14, ln, 2);
        woodFloor(g, 0, 768, vw, vh - 768, S.t, 4);
        drawCurseChest(g, 132, 768, S.curse, S.t, l.calm, 2.0);
        drawConcertina(g, 352, 768, S.t, 2.3, 62, S.curse === 'sorrow' ? '#7ec8ff' : S.curse === 'rage' ? '#ff8a1c' : '#c8e08a');
      } else {
        halfW2 = 74; thick2 = 13; springY = 116; archH2 = 78;
        for (ln = 0; ln < 3; ln++) stoneArch(g, laneCenters[ln], railY, halfW2, springY, archH2, thick2, 31 + ln, { plinth: false, moss: ln !== 1 });
        stonePillar(g, vw / 3 + 0.5, 48, railY, 22, 2);
        stonePillar(g, vw * 2 / 3 + 0.5, 48, railY, 22, 3);
        ropeSwag(g, 2, 44, vw - 2, 44, 16, S.t, 2);
        tatterBanner(g, 3, 46, 15, 36, S.t, 1, '#2f5a7a', '#6aa8cc');
        tatterBanner(g, vw - 18, 46, 15, 36, S.t, 2, '#7a2f2f', '#c05a4a');
        shantySconce(g, vw / 3 + 0.5, 86, S.t, 5);
        shantySconce(g, vw * 2 / 3 + 0.5, 86, S.t, 6);
        for (ln = 0; ln < 3; ln++) laneTrack(g, Math.round(laneCenters[ln]), laneTop - 12, railY, ln, ln === selLane, S.t);
        beatRail(g, 6, vw - 6, railY, S.t);
        for (ln = 0; ln < 3; ln++) lanePlaque(g, Math.round(laneCenters[ln]), 41, ln, 1);
        woodFloor(g, 0, 254, vw, 12, S.t, 4);
        drawCurseChest(g, 46, 254, S.curse, S.t, l.calm, 1.0);
        drawConcertina(g, vw - 46, 254, S.t, 1.2, 30, S.curse === 'sorrow' ? '#7ec8ff' : S.curse === 'rage' ? '#ff8a1c' : '#c8e08a');
      }
      /* notes falling on the beat rail */
      sh.notes.forEach(function (nn) {
        if (nn.gone) return;
        var ns = 2, lc = Math.round(laneCenters[nn.lane]);
        var nc = Math.round(laneTop + nn.y * k), nx = lc - 16 * ns, ny = nc - 16 * ns;
        dithDisc(g, nn.lane === 0 ? '#4a8fc0' : nn.lane === 1 ? '#c04a3a' : '#5ab06a', lc, nc, port ? 30 : 20, 3);
        dithDisc(g, '#f9c74f', lc, nc, port ? 18 : 12, 3);
        spr(g, nn.lane === 0 ? 'note_blue' : nn.lane === 1 ? 'note_red' : 'note_green', nx, ny, ns);
        if (Math.abs(nn.y - sh.line) < 10) PX(g, '#fff6d8', lc - 1, nc);
      });
      if (sh.burst) for (var bl = 0; bl < 3; bl++) {
        if (sh.burst[bl] > 0) drawLaneBurst(g, Math.round(laneCenters[bl]), railY, 1 - sh.burst[bl] / 0.42, bl === 0 ? '#8fe8d8' : bl === 1 ? '#ff8a6a' : '#b0e8b0', port ? 1.5 : 1);
      }
      /* calm gauge: full-width bar above the footer in portrait; landscape folds it into the footer strip */
      if (port) {
        var cgx = 24, cgy = 854, cgw = vw - 48, cgh = 20;
        text(ctx, 'SOOTHE ' + Math.round(l.calm * 100) + '%', cgx, cgy - 32, { color: 'teal', scale: 2, shadow: 'dark' });
        R(g, OUT, cgx - 3, cgy - 3, cgw + 6, cgh + 6); R(g, '#241a12', cgx, cgy, cgw, cgh);
        R(g, '#8fe8d8', cgx, cgy, Math.round(cgw * l.calm), cgh); R(g, '#d4f6ee', cgx, cgy, Math.round(cgw * l.calm), 3); dith(g, '#fff6d8', cgx, cgy, Math.round(cgw * l.calm), 4);
        for (var gnn = cgx + 12; gnn < cgx + cgw; gnn += 24) R(g, '#14100d', gnn, cgy, 1, cgh);
      }
      S.aims = [{ x: 0, y: 0, w: vw, h: vh }];
    }
  }

  function drawLegacyFrame(ctx) {
    /* legacy 480x320 cabinet, drawn at the current transform origin */
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    R(ctx, PAL.ink, 0, 0, W, H);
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

  function draw(ctx) {
    if (!S.open) return;
    var den = (window.Viewport && window.Viewport.DENSITY) || 2;
    ctx.setTransform(den, 0, 0, den, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    metrics();
    if (S.arenaOn && window.BossArena) {
      ctx.clearRect(0, 0, MV.vw, MV.vh);
      BossArena.draw(ctx);
      S.aims = BossArena.aims();
      return;
    }
    if (MV.mobile) {
      if (S.kind === 'duel') drawDuelMobile(ctx);
      else drawMiniMobile(ctx);
      return;
    }
    ctx.clearRect(0, 0, W, H);
    drawLegacyFrame(ctx);
  }

  function tap(x, y) {
    var mp = mapPointer(x, y);
    return tapAt(mp.x, mp.y);
  }
  function tapAt(x, y) {
    if (!S.open) return false;
    if (S.arenaOn && window.BossArena) return BossArena.tap(x, y);
    if (S.phase === 'done') { dismiss(); return true; }
    if (S.phase !== 'play') return true;
    if (S.kind === 'dig') digTap();
    else if (S.kind === 'vault') {
      var best = -1, bd = 1e9;
      var vc = S.aimC || { x: 240, y: 150 };
      for (var i = 0; i < S.aims.length; i++) {
        var a = S.aims[i];
        if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
          var d = Math.abs(Math.hypot(x - vc.x, y - vc.y) - (a.ring || 42));
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best < 0) {
        var dd = Math.hypot(x - vc.x, y - vc.y);
        best = 0; bd = 1e9;
        S.v.rings.forEach(function (r, k) { var q = Math.abs(dd - r.r); if (q < bd) { bd = q; best = k; } });
      }
      var pick = Math.min(S.v.rings.length - 1, best);
      if (S.v) S.v.sel = pick;
      vaultRingTap(pick);
    } else if (S.kind === 'lock') {
      var laneIdx;
      if (S.l && S.l.stage === 'shanty' && MV.mobile) laneIdx = x < MV.vw / 3 ? 0 : x < MV.vw * 2 / 3 ? 1 : 2;
      lockTap(x, laneIdx);
    } else duelParry();
    return true;
  }
  function cyclePick(dir) {
    if (!S.open || S.phase !== 'play') return false;
    if (window.Game && Game.modalOpen && Game.modalOpen()) return false;
    if (S.kind === 'vault' && S.v && !S.v.solved && S.v.rings.length) {
      var n = S.v.rings.length;
      S.v.sel = (((S.v.sel | 0) + (dir < 0 ? -1 : 1)) % n + n) % n;
      sfx('ui'); return true;
    }
    if (S.kind === 'lock' && S.l && S.l.stage === 'shanty') {
      var ln = S.l.sel === undefined ? 1 : (S.l.sel | 0);
      S.l.sel = ((ln + (dir < 0 ? -1 : 1)) % 3 + 3) % 3;
      sfx('ui'); return true;
    }
    return false;
  }
  function a() {
    if (!S.open) return;
    if (S.arenaOn && window.BossArena) { BossArena.pressA(); return; }
    if (S.phase === 'done') { dismiss(); return; }
    if (S.phase !== 'play') return;
    if (S.kind === 'dig') digTap();
    else if (S.kind === 'vault') {
      var vi = S.v ? clamp(S.v.sel | 0, 0, S.v.rings.length - 1) : 0;
      if (S.v) S.v.sel = vi;
      vaultRingTap(vi);
    } else if (S.kind === 'lock') {
      if (S.l && S.l.stage === 'shanty') {
        var lane = clamp(S.l.sel === undefined ? 1 : S.l.sel | 0, 0, 2);
        S.l.sel = lane;
        lockTap(V.x + 150 + lane * 118, lane);
      } else lockTap(V.x + 240);
    } else duelParry();
  }
  window.addEventListener('keydown', function (e) {
    if (!S.open || S.phase !== 'play') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    if (e.repeat) return;
    if (window.Game && Game.modalOpen && Game.modalOpen()) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (cyclePick(-1)) { e.preventDefault(); e.stopImmediatePropagation(); }
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (cyclePick(1)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }
  }, true);
  function down(x, y) {
    if (S.arenaOn) return;
    var mp = mapPointer(x, y);
    S.press = { x: mp.x, y: mp.y, sx: mp.x, sy: mp.y, moved: 0, t: performance.now() };
  }
  function move(x, y) {
    if (S.arenaOn) return;
    if (!S.press) return;
    var mp = mapPointer(x, y), mxp = mp.x, myp = mp.y;
    S.press.moved += Math.abs(mxp - S.press.x) + Math.abs(myp - S.press.y);
    S.press.x = mxp; S.press.y = myp;
    if (S.kind === 'duel' && S.press.moved > 24 && !S.press.swiped) {
      S.press.swiped = 1;
      duelSwipe(mxp > S.press.sx ? 1 : -1);
    }
    /* hold to keep the shovel working at a steady rhythm */
    if (S.kind === 'dig' && S.press.moved < 6 && performance.now() - S.press.t > 520) {
      S.press.t = performance.now(); digTap();
    }
  }
  function up(x, y) {
    if (S.arenaOn) return true;
    if (!S.press) return true;
    var p = S.press; S.press = null;
    var mp = mapPointer(x, y);
    if (p.moved < 14 && performance.now() - p.t < 700) return tapAt(mp.x, mp.y);
    return true;
  }

  /* Layout assertion for small portrait phones (375x667, 360x640): pure math that mirrors
     Viewport.measure() (480-wide buffer, height from the CSS aspect) and checks the mobile duel
     header/footer band, the result card bounds and the >=44 CSS px close button. */
  function layoutAudit(wCss, hCss) {
    wCss = wCss || 390; hCss = hCss || 844;
    var vw = 480, vh = Math.max(640, Math.round(480 * hCss / wCss));
    var scale = wCss / vw, out = { view: wCss + 'x' + hCss, vw: vw, vh: vh, errors: [] };
    var footY = Math.round(vh - 90), footH = 84;
    if (footY < 160) out.errors.push('duel footer climbs into header: y=' + footY);
    if (footY + footH > vh - 4) out.errors.push('duel footer clipped: bottom=' + (footY + footH) + ' > ' + (vh - 4));
    var cardW = vw - 40, btnH = 64, bandH = 78;
    var maxCardH = bandH + 18 + 3 * 30 + 14 + 2 * 24 + 24 + btnH + 24;
    var cardY = Math.max(70, Math.round((vh - maxCardH) / 2) - 24);
    if (cardY < 8 || cardY + maxCardH > vh - 8) out.errors.push('duel result card clipped: ' + cardY + '..' + (cardY + maxCardH));
    var btnW = cardW - 56, btnCssH = btnH * scale, btnCssW = btnW * scale;
    if (btnCssH < 44 - 0.01) out.errors.push('close button under 44 CSS px tall: ' + btnCssH.toFixed(1));
    if (btnCssW < 44 - 0.01) out.errors.push('close button under 44 CSS px wide: ' + btnCssW.toFixed(1));
    out.footer = { y: footY, h: footH };
    out.resultCard = { y: cardY, h: maxCardH, btnCss: +btnCssW.toFixed(1) + 'x' + +btnCssH.toFixed(1) };
    return out;
  }

  loadAtlas();

  window.Minigame = {
    open: open, openBoss: openBoss, close: close, update: update, draw: draw,
    tap: tap, a: a, pressA: a, down: down, move: move, up: up,
    pressB: function () { if (S.arenaOn && window.BossArena) { BossArena.pressB(); return; } if (S.open && S.phase === 'done') dismiss(); },
    pressSlash: function () { if (S.arenaOn && window.BossArena) BossArena.pressSlash(); },
    back: function () { if (S.arenaOn && window.BossArena) { BossArena.leave(); return; } if (S.open) close(); },
    arenaActive: function () { return !!(S.arenaOn && window.BossArena && BossArena.active()); },
    arenaInfo: function () { return window.BossArena ? BossArena.info() : null; },
    arenaHit: function (n) { return window.BossArena ? BossArena.arenaHit(n) : null; },
    arenaKeg: function () { return window.BossArena ? BossArena.arenaKeg() : null; },
    arenaShot: function (k) { return window.BossArena ? BossArena.arenaShot(k) : null; },
    arenaStagger: function () { return window.BossArena ? BossArena.arenaStagger() : null; },
    arenaSetGun: function (id) { return window.BossArena ? BossArena.arenaSetGun(id) : null; },
    arenaRoll: function (dx, dy) { return window.BossArena ? BossArena.arenaRoll(dx, dy) : null; },
    arenaSlash: function () { return window.BossArena ? BossArena.arenaSlash() : null; },
    arenaBullet: function (x, y, a, sp) { return window.BossArena ? BossArena.arenaBullet(x, y, a, sp) : null; },
    bufToScene: function (x, y) { return window.BossArena ? BossArena.bufToScene(x, y) : { x: x, y: y }; },
    bufToFloor: function (x, y) { return window.BossArena ? BossArena.bufToFloor(x, y) : { x: x, y: y, inFloor: false }; },
    cycleSel: cyclePick, layoutAudit: layoutAudit, cancelPress: function () { S.press = null; },
    active: function () { return S.open; }, state: function () { return S; },
    atlasReady: atlasReady, sprites: SPR, view: V
  };
})();
