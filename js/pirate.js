/* Keg Lords — Infinite Pirate Generator carousel.
   Full-body 26x44 captains in starter rig (deckhand stripes, torn rags or bare chest and shorts),
   each idling on an instrument, a tankard, a cutlass or a flintlock. Names can be typed by hand.
   Flat rects, 4-tone ramps, 1px outline pass, dithered lantern light. */
(function () {
  'use strict';
  var W = 480, H = 320, BK = '#14100c';

  var SKIN = [['#5a3a24', '#8a5a34', '#b87a4a', '#d8a070'], ['#6a4a30', '#9a6a44', '#c89468', '#e0b48c'],
    ['#8a6440', '#b8875a', '#dcae80', '#f0cba4'], ['#a87a52', '#c89a6c', '#e8c19a', '#f8dcbc']];
  var HAIR = [['#1a1210', '#2b2118', '#3a2a1a', '#4a3120'], ['#3a2416', '#5a3a22', '#7a5028', '#9a6a3a'],
    ['#6a4a20', '#9a6a2a', '#c9973f', '#e8c060'], ['#8a8a90', '#b0b0b8', '#d0d0d8', '#f0f0f4']];
  var RAGS = [['#3a2a16', '#5a4322', '#7a5f32', '#9a7c46'], ['#2a2a30', '#454550', '#5f5f6c', '#7d7d8a'],
    ['#2a3a24', '#3f5232', '#55693f', '#6d824f']];
  var HATP = [['#1b263b', '#0f1a26'], ['#2b2118', '#15100b'], ['#5a0d10', '#3a0a0c'], ['#e3d5b8', '#c9b99a']];
  var ACTS = ['CONCERTINA', 'GROG', 'CUTLASS', 'FLINTLOCK'];

  function hash(a, b) { var h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >> 13)) * 1274126177; return (h ^ (h >> 16)) >>> 0; }
  function r(R, n) { return R % n; }

  var BUILDS = ['LEAN', 'BURLY', 'TALL', 'WEATHERED'];
  var NAMES = ['BLACKWATER', 'SALTMAW', 'GRIMSBY', 'TIDECALL', 'IRONBESS', 'REEK', 'HALF-HITCH', 'SEAWRACK',
    'CUTLASS KATE', 'BRINECAP', 'MOSSBEARD', 'DOG-EARED JACK', 'SQUALL', 'TIN EAR', 'MARROW', 'PEG MORGAN'];
  function roll(seed) {
    var R = seed | 0;
    var p = {
      seed: R,
      build: r(hash(R, 1), 4),
      skin: r(hash(R, 2), 4),
      hair: r(hash(R, 3), 4),
      hairStyle: r(hash(R, 4), 4),
      beard: r(hash(R, 5), 4),
      rig: r(hash(R, 6), 3),          /* 0 deckhand stripes, 1 torn rags, 2 bare chest and shorts */
      rag: r(hash(R, 7), 3),
      hat: r(hash(R, 8), 4),
      act: r(hash(R, 9), 4),
      patch: r(hash(R, 10), 3) === 0,
      hook: r(hash(R, 11), 4) === 0,
      peg: r(hash(R, 12), 4) === 0,
      scar: r(hash(R, 13), 3) === 0,
      teeth: r(hash(R, 14), 4) === 0
    };
    p.name = NAMES[r(hash(R, 15), NAMES.length)];
    return p;
  }

  /* ------------------------------------------------------------ full body, 26x44 */
  var cache = {};
  function figure(p, f) {
    var key = p.seed + ':' + f;
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas'); c.width = 26; c.height = 44;
    var g = c.getContext('2d');
    function px(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    var S = SKIN[p.skin], HR = HAIR[p.hair], RG = RAGS[p.rag], HT = HATP[p.hat], B = p.build;
    var wide = B === 1 ? 2 : B === 0 ? -1 : 0;
    var tall = B === 2 ? -2 : B === 3 ? 1 : 0;

    /* shadow under the feet, 2px, never a floating sprite */
    px(6, 42, 14, 2, 'rgba(8,14,20,.45)');

    /* legs: deckhand trousers, ragged lengths or bare with shorts */
    var legTop = 30 + tall;
    if (p.rig === 2) {
      px(9, legTop + 2, 8, 4, '#2a3a52');                 /* shorts */
      px(9, legTop + 2, 8, 1, '#3a4e6a');
      px(9, legTop + 6, 3, 8, S[2]); px(14, legTop + 6, 3, 8, S[2]);
      px(9, legTop + 13, 3, 1, S[1]); px(14, legTop + 13, 3, 1, S[1]);
    } else if (p.rig === 1) {
      px(9, legTop + 1, 3, 7 + (f & 1), RG[1]); px(14, legTop + 1, 3, 8 - (f & 1), RG[1]);
      px(9, legTop + 8, 3, 5, S[2]); px(14, legTop + 9, 3, 4, S[2]);
      px(8, legTop + 1, 4, 1, RG[0]); px(14, legTop + 1, 4, 1, RG[0]);
    } else {
      px(9, legTop, 3, 12, '#2a3a52'); px(14, legTop, 3, 12, '#2a3a52');
      px(9, legTop, 3, 1, '#3a4e6a'); px(14, legTop, 3, 1, '#3a4e6a');
      px(9, legTop + 11, 3, 1, '#1b2634'); px(14, legTop + 11, 3, 1, '#1b2634');
    }
    /* peg leg replaces the right shin */
    if (p.peg) {
      px(14, legTop + 4, 3, 8, BK); px(14, legTop + 4, 3, 8, '#7a5028'); px(14, legTop + 4, 3, 1, '#b27a3c');
      px(13, legTop + 12, 5, 2, '#6e6e78');
    }
    /* feet */
    if (!p.peg) { px(8, legTop + 13, 4, 2, '#3a2416'); px(14, legTop + 13, 4, 2, '#3a2416'); }
    else { px(8, legTop + 13, 4, 2, '#3a2416'); }

    /* torso */
    var tTop = 18 + tall, tH = legTop - tTop + 2, tW = 8 + wide * 2;
    var tX = 13 - (tW >> 1);
    px(tX, tTop, tW, tH, BK);
    if (p.rig === 2) {
      px(tX + 1, tTop + 1, tW - 2, tH - 2, S[2]);
      px(tX + 1, tTop + 1, tW - 2, 2, S[3]);
      px(tX + 1, tTop + tH - 3, tW - 2, 2, S[1]);
      px(12, tTop + 3, 2, tH - 6, S[1]);
      if (p.scar) px(10, tTop + 3, 1, 4, '#8a4a3a');
    } else if (p.rig === 1) {
      px(tX + 1, tTop + 1, tW - 2, tH - 2, RG[1]);
      px(tX + 1, tTop + 1, tW - 2, 2, RG[2]);
      px(tX + 1, tTop + tH - 4, tW - 2, 2, RG[0]);
      px(tX + 2, tTop + tH - 2, 2, 1, RG[0]); px(tX + tW - 4, tTop + tH - 2, 2, 1, RG[0]);
      px(12, tTop + 2, 2, tH - 6, S[1]);                  /* torn opening */
    } else {
      px(tX + 1, tTop + 1, tW - 2, tH - 2, '#e3d5b8');    /* deckhand shirt */
      px(tX + 1, tTop + 1, tW - 2, 1, '#f4ecd8');
      for (var st = 0; st < 3; st++) px(tX + 1, tTop + 3 + st * 3, tW - 2, 1, '#3d6a8a');
      px(tX + 1, tTop + tH - 4, tW - 2, 2, '#c9b99a');
      px(12, tTop + 1, 2, tH - 5, S[2]);                  /* open collar */
    }
    /* belt */
    px(tX, legTop - 1, tW, 2, '#3a2416'); px(12, legTop - 1, 2, 2, '#e0a93a');

    /* arms and props, animated in two frames */
    var armY = tTop + 3;
    if (p.act === 0) {                                    /* concertina: both hands on the bellows */
      px(4, armY, 3, 9, S[2]); px(19, armY, 3, 9, S[2]);
      var bw = (f & 1) ? 8 : 5;
      px(13 - (bw >> 1), armY + 7, bw, 5, BK);
      px(13 - (bw >> 1) + 1, armY + 8, bw - 2, 3, '#a4161a');
      px(13 - (bw >> 1) + 1, armY + 8, bw - 2, 1, '#c2351a');
      px(13 - (bw >> 1) + 2, armY + 9, 1, 2, '#f4ecd8');
    } else if (p.act === 1) {                             /* grog: raise the tankard, sip, lower */
      px(4, armY, 3, 9, S[2]);
      px(19, armY - (f & 1), 3, 8, S[2]);
      var ty = armY + 6 - (f & 1) * 4;
      px(19, ty, 6, 6, BK); px(20, ty + 1, 4, 4, '#c9973f'); px(20, ty + 1, 4, 1, '#fff3b0');
      px(25, ty + 1, 1, 3, '#a8761a');
    } else if (p.act === 2) {                             /* cutlass: shoulder, then a swing */
      px(19, armY, 3, 9, S[2]);
      px(4, armY + (f & 1) * 3, 3, 9, S[2]);
      if (f & 1) {
        px(1, armY + 8, 12, 2, '#dbe6ea'); px(2, armY + 7, 9, 1, '#f4f7ff');
        px(11, armY + 10, 3, 3, '#c9a227');
      } else {
        px(3, armY - 2, 2, 9, '#dbe6ea'); px(3, armY - 3, 1, 2, '#f4f7ff');
        px(2, armY + 6, 4, 2, '#c9a227');
      }
    } else {                                              /* flintlock: raise, flash tiny spark */
      px(4, armY, 3, 9, S[2]);
      px(19, armY - 2 - (f & 1), 3, 8, S[2]);
      var gy = armY + 2 - (f & 1);
      px(15, gy, 9, 2, BK); px(16, gy + 1, 6, 1, '#8a5a30');
      px(17, gy + 2, 2, 3, '#5a3a1c');
      px(22, gy - 1, 1, 1, (f & 1) ? '#ffd166' : '#6e6e78');
    }
    /* hook hand */
    if (p.hook) { px(4, armY + 7, 2, 2, '#9a9aa4'); px(3, armY + 9, 2, 3, '#6e6e78'); px(2, armY + 11, 2, 1, '#9a9aa4'); }

    /* head */
    var hTop = 4 + tall;
    px(8, hTop, 11, 13, BK);
    px(9, hTop + 1, 9, 11, S[2]);
    px(9, hTop + 1, 9, 2, S[3]);
    px(9, hTop + 9, 9, 3, S[1]);
    px(7, hTop + 4, 2, 3, S[1]); px(18, hTop + 4, 2, 3, S[1]);
    /* hair */
    if (p.hairStyle === 0) { px(8, hTop - 1, 11, 4, HR[1]); px(8, hTop - 1, 11, 1, HR[2]); }
    else if (p.hairStyle === 1) { px(8, hTop, 11, 3, HR[0]); px(6, hTop + 2, 2, 6, HR[1]); }
    else if (p.hairStyle === 2) { px(8, hTop + 1, 11, 2, HR[1]); px(6, hTop + 3, 2, 7, HR[0]); px(19, hTop + 3, 2, 7, HR[0]); }
    else { px(9, hTop, 9, 2, HR[3]); px(8, hTop + 2, 11, 1, HR[2]); }
    /* beard */
    if (p.beard === 1) { px(10, hTop + 9, 7, 3, HR[1]); px(11, hTop + 12, 5, 1, HR[0]); }
    else if (p.beard === 2) { px(10, hTop + 10, 7, 2, HR[1]); }
    else if (p.beard === 3) { px(9, hTop + 8, 9, 5, HR[2]); px(10, hTop + 13, 7, 1, HR[1]); }
    /* face */
    if (p.patch) { px(10, hTop + 5, 3, 2, BK); px(10, hTop + 4, 3, 1, '#2a1a10'); px(15, hTop + 5, 2, 1, BK); }
    else { px(10, hTop + 5, 2, 1, BK); px(15, hTop + 5, 2, 1, BK); px(10, hTop + 4, 2, 1, S[3]); }
    px(13, hTop + 6, 1, 2, S[1]);
    if (p.teeth) { px(11, hTop + 9, 5, 1, BK); px(12, hTop + 9, 1, 1, '#ffd166'); }
    else px(11, hTop + 9, 5, 1, '#7a3a2a');
    if (p.scar) px(16, hTop + 3, 1, 4, '#8a4a3a');
    px(19, hTop + 8, 1, 1, '#ffd166');
    /* hat */
    if (p.hat === 0) { px(7, hTop - 3, 13, 3, HT[0]); px(8, hTop - 5, 11, 3, HT[0]); px(8, hTop - 5, 11, 1, HT[1]); px(6, hTop - 2, 15, 1, HT[1]); }
    else if (p.hat === 1) { px(8, hTop - 4, 11, 4, HT[0]); px(8, hTop - 4, 11, 1, HT[1]); px(6, hTop - 1, 15, 2, HT[0]); }
    else if (p.hat === 2) { px(8, hTop - 2, 11, 3, HT[0]); px(12, hTop - 5, 3, 3, HT[0]); px(15, hTop - 3, 6, 2, HT[1]); }
    else { px(8, hTop - 1, 11, 2, HT[1]); }

    /* 1px outline pass */
    var im = g.getImageData(0, 0, 26, 44), d = im.data, edge = [];
    function a(x, y) { return x < 0 || y < 0 || x > 25 || y > 43 ? 0 : d[(y * 26 + x) * 4 + 3]; }
    for (var y = 0; y < 44; y++) for (var x = 0; x < 26; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push([x, y]);
    edge.forEach(function (e) { g.fillStyle = BK; g.fillRect(e[0], e[1], 1, 1); });
    cache[key] = c;
    return c;
  }

  /* ------------------------------------------------------------ state */
  var ST = { slots: [], fav: {}, sel: 0, smoke: [], edit: null, t: 0 };
  function open() {
    if (!ST.slots.length) regen(true);
    var g = window.Game && Game.g; if (g) g.state = 'pirates';
  }
  function regen(all) {
    var base = (Date.now() ^ (Math.random() * 1e9)) | 0;
    for (var i = 0; i < 8; i++) if (all || !ST.fav[i]) ST.slots[i] = roll(base + i * 7919);
  }
  function spin() { regen(false); puff(); }
  function puff() {
    for (var i = 0; i < 18; i++) ST.smoke.push({ x: 70 + Math.random() * 340, y: 150 + Math.random() * 80, vx: (Math.random() - 0.5) * 20, vy: -12 - Math.random() * 16, life: 1 });
  }
  function current() { return ST.slots[ST.sel]; }

  function tick() { try { if (window.Chiptune) Chiptune.sfx('ui'); } catch (e) { } }
  /* the on-screen d-pad, the arrow keys and the clickable lineup all land here */
  function nav(dir) {
    if (ST.edit) return false;
    if (dir === 'left' || dir === 'up') ST.sel = (ST.sel + 7) % 8;
    else if (dir === 'right' || dir === 'down') ST.sel = (ST.sel + 1) % 8;
    else return false;
    tick();
    return true;
  }
  function pressA() {
    if (ST.edit) return true;                /* while typing, [A] must not set sail */
    confirm();
    return true;
  }
  function back() {
    if (ST.edit) { endEdit(false); return true; }
    var g = window.Game && Game.g;
    if (g) g.state = 'title';
    tick();
    return true;
  }

  function confirm() {
    var p = current();
    if (!p) return;
    tick();
    try {
      if (window.Extras && Extras.S) { var S = Extras.S(); S.look = p; Extras.save(); }
      if (window.Crew && Crew.S && Crew.S.me) { Crew.S.me.look = p; if (Crew.save) Crew.save(); }
      localStorage.setItem('keg_lords.look', JSON.stringify(p));
    } catch (e) { }
    var g = window.Game && Game.g;
    /* the opening cutscene owns the new run now: it starts the game underneath, then wakes you
       on the Golden Sands beach in the captain you just picked */
    if (g) {
      g.state = 'title';
      /* fade from black over 0.5 s into the Golden Sands wake-up */
      if (window.Intro && Intro.fadeIn) Intro.fadeIn(0.5);
      if (window.Intro && Intro.begin) Intro.begin();
      else if (window.Game && Game.newGame) Game.newGame();
    }
    if (window.Game && Game.toast) Game.toast('YOU SAIL AS ' + p.name, 'gold');
  }

  function startEdit() {
    var p = current(); if (!p) return;
    ST.edit = { idx: ST.sel, text: p.name };
  }
  function endEdit(keep) {
    if (!ST.edit) return;
    var p = ST.slots[ST.edit.idx];
    if (p && keep) {
      var v = String(ST.edit.text).replace(/[^A-Za-z0-9 .'\-]/g, '').toUpperCase().trim().slice(0, 14);
      if (v) { p.name = v; p.custom = true; cache = {}; }
    }
    ST.edit = null;
  }

  /* ------------------------------------------------------------ draw */
  function draw(ctx, g) {
    var hot = [], t = g && g.time || 0;
    ST.t = t;
    ctx.fillStyle = '#0b1a24'; ctx.fillRect(0, 0, W, H);
    /* sky, stars, moored hulls on dark water, then the dock */
    for (var st = 0; st < 24; st++) { ctx.fillStyle = (st % 5 === 0) ? '#dfeaff' : '#3a5064'; ctx.fillRect(6 + (st * 73) % 464, 30 + (st * 37) % 88, 1, 1); }
    ctx.fillStyle = '#0d2230'; ctx.fillRect(0, 126, W, 44);
    ctx.fillStyle = '#16323f'; ctx.fillRect(0, 126, W, 2);
    for (var b = 0; b < 4; b++) {
      var bx = 44 + b * 118 + Math.round(Math.sin(b * 2.1) * 8);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx, 128, 46, 9);
      ctx.fillStyle = '#1b2c3a'; ctx.fillRect(bx + 1, 129, 44, 3);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx + 21, 92, 1, 37);
      ctx.fillStyle = '#22384a'; ctx.fillRect(bx + 12, 98, 10, 16);
      ctx.fillStyle = '#2f4a5e'; ctx.fillRect(bx + 12, 98, 10, 1);
    }
    ctx.fillStyle = '#0a1620'; ctx.fillRect(0, 168, W, 152);
    for (var p2 = 0; p2 < 16; p2++) { ctx.fillStyle = p2 & 1 ? '#5a3a22' : '#4a2f1b'; ctx.fillRect(p2 * 30, 172, 30, 148); ctx.fillStyle = '#2a1a10'; ctx.fillRect(p2 * 30, 172, 1, 148); }
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 168, W, 4);
    /* lantern strings */
    for (var L = 0; L < 6; L++) {
      var lx = 40 + L * 80, ly = 34 + Math.round(Math.sin(L * 1.3) * 6);
      var sw = Math.round(Math.sin(t * 1.6 + L) * 2);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(lx, 0, 1, ly - 8);
      ctx.fillStyle = BK; ctx.fillRect(lx - 4 + sw, ly - 6, 9, 11);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(lx - 3 + sw, ly - 5, 7, 9);
      ctx.fillStyle = Math.floor(t * 5 + L) % 11 === 0 ? '#fff3b0' : '#ffd166';
      ctx.fillRect(lx - 2 + sw, ly - 3, 5, 5);
      ctx.fillStyle = 'rgba(255,209,102,.06)';
      ctx.fillRect(lx - 9 + sw, ly - 1, 19, 30);
      ctx.fillStyle = 'rgba(255,209,102,.10)';
      ctx.fillRect(lx - 6 + sw, ly, 13, 16);
    }

    /* the lineup: feet on the barrel tops, centre one upright and larger */
    for (var i = 0; i < 8; i++) {
      var d = ((i - ST.sel) % 8 + 8) % 8;
      if (d > 4) d -= 8;
      if (Math.abs(d) > 2) continue;
      var p = ST.slots[i]; if (!p) continue;
      var ax = 240 + d * 78, sc = d === 0 ? 2.2 : 1.5;
      var by = 246;
      ctx.fillStyle = 'rgba(8,14,20,.42)'; ctx.fillRect(ax - 30, by + 40, 60, 5);
      ctx.fillStyle = BK; ctx.fillRect(ax - 26, by, 52, 42);
      ctx.fillStyle = '#5a3a1c'; ctx.fillRect(ax - 24, by + 2, 48, 38);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(ax - 24, by + 6, 48, 5);
      ctx.fillStyle = '#4a2f1b'; ctx.fillRect(ax - 24, by + 22, 48, 4);
      ctx.fillStyle = '#6e6e78'; ctx.fillRect(ax - 24, by + 10, 48, 2); ctx.fillRect(ax - 24, by + 30, 48, 2);
      var f = Math.floor(t * 3.2 + p.seed * 0.017) % 2;
      var img = figure(p, f);
      var iw = Math.round(26 * sc), ih = Math.round(44 * sc);
      ctx.drawImage(img, Math.round(ax - iw / 2), Math.round(by - ih - 2), iw, ih);
      if (ST.fav[i]) {
        ctx.fillStyle = BK; ctx.fillRect(ax - 26, by - ih - 14, 11, 11);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(ax - 25, by - ih - 13, 9, 9);
        ctx.fillStyle = '#8a5a1e'; ctx.fillRect(ax - 22, by - ih - 10, 3, 3);
      }
      if (i === ST.sel) {
        ctx.fillStyle = '#ffd166'; ctx.fillRect(ax - 34, by + 46, 68, 2);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(ax - 16, by + 50, 32, 1);
      }
      /* tap a side pirate to bring it to the middle, tap the middle one again to sail as him */
      hot.push({
        x: ax - 34, y: by - ih, w: 68, h: 96, fn: function (idx) {
          return function () {
            if (ST.edit) return;
            if (idx === ST.sel) { confirm(); return; }
            ST.sel = idx; tick();
          };
        }(i)
      });
    }

    for (var k = ST.smoke.length - 1; k >= 0; k--) {
      var s2 = ST.smoke[k];
      s2.x += s2.vx * 0.016; s2.y += s2.vy * 0.016; s2.life -= 0.012;
      if (s2.life <= 0) { ST.smoke.splice(k, 1); continue; }
      ctx.fillStyle = 'rgba(232,224,200,' + (0.5 * s2.life).toFixed(2) + ')';
      ctx.fillRect(Math.round(s2.x), Math.round(s2.y), 2, 2);
    }

    Art.panel(ctx, 6, 4, 468, 22, 'dark');
    Art.text(ctx, 'INFINITE PIRATE GENERATOR', 16, 9, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, '8 / POTENTIAL CAPTAINS', 466, 9, { color: 'teal', align: 'right', shadow: 'dark' });
    var cp = current();
    if (cp) {
      Art.panel(ctx, 128, 270, 224, 20, 'parch');
      var lab = cp.name + '  ' + BUILDS[cp.build] + '  ' + ACTS[cp.act];
      if (ST.edit) {
        lab = 'NAME: ' + (ST.edit.text || '') + (Math.sin(t * 8) > 0 ? '_' : '');
      }
      Art.text(ctx, lab, 240, 276, { color: 'ink', align: 'center', shadow: null });
    }
    Art.text(ctx, ST.edit ? 'TYPE A NAME   [ENTER] KEEP   [ESC] CANCEL' : '[<] [>] TURN   [N] NAME   [X] SPIN   [Y] FAVOUR',
      240, 296, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, ST.edit ? '' : '[A] SET SAIL AS THIS PIRATE', 240, 308, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 290, w: W, h: 30, fn: function () { if (!ST.edit) confirm(); }, act: 'pirateconfirm' });
    return hot;
  }

  function key(code, ev) {
    var g = window.Game && Game.g;
    if (!g || g.state !== 'pirates') return false;
    if (ST.edit) {
      if (code === 'Enter') { endEdit(true); return true; }
      if (code === 'Escape') { endEdit(false); return true; }
      if (code === 'Backspace') { ST.edit.text = ST.edit.text.slice(0, -1); return true; }
      var ch = ev && ev.key;
      if (ch && ch.length === 1 && /[A-Za-z0-9 .'\-]/.test(ch)) { if (ST.edit.text.length < 14) ST.edit.text += ch.toUpperCase(); return true; }
      return true;                                        /* swallow everything while typing */
    }
    if (code === 'ArrowLeft' || code === 'KeyA') { nav('left'); return true; }
    if (code === 'ArrowRight' || code === 'KeyD') { nav('right'); return true; }
    if (code === 'ArrowUp' || code === 'KeyW') { nav('up'); return true; }
    if (code === 'ArrowDown' || code === 'KeyS') { nav('down'); return true; }
    if (code === 'KeyB' || code === 'Escape') { back(); return true; }
    if (code === 'KeyN') { startEdit(); return true; }
    if (code === 'KeyX') { spin(); return true; }
    if (code === 'KeyY') { ST.fav[ST.sel] = !ST.fav[ST.sel]; return true; }
    if (code === 'KeyZ' || code === 'Space' || code === 'Enter') { confirm(); return true; }
    return false;
  }

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (key(e.code, e)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.Pirate = {
    open: open, draw: draw, spin: spin, confirm: confirm, current: current,
    nav: nav, pressA: pressA, back: back,
    startEdit: startEdit, endEdit: endEdit, slots: function () { return ST.slots; },
    state: function () { return ST; },
    look: function () { try { return JSON.parse(localStorage.getItem('keg_lords.look') || 'null'); } catch (e) { return null; } }
  };
})();
