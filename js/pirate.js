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
  function roll(seed, baseId) {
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
    if (baseId) p.base = baseId;
    else {
      var baseOpts = BASE_BY_BUILD[p.build] || BASE_BY_BUILD[0];
      p.base = baseOpts[r(hash(R, 16), baseOpts.length)];
    }
    return p;
  }

  /* ------------------------------------------------------------ full-body raster sprites
     The 10-slot roster maps one-to-one onto the 10 sliced 48x64 starter bases (5 male, 5 female, uniform fit).
     Zero fillRect body parts: the carousel draws the same raster sheets used in play and on deck. */
  var ROSTER = 10;
  var BASE_BY_BUILD = [['tousled-deckhand', 'broad-cooper'], ['broad-cooper', 'greybeard-bosun'], ['blond-lookout', 'scarf-navigator'], ['eyepatch-marauder', 'braided-buccaneer', 'twinbraid-rigger']];
  var cache = {};
  function baseFor(p) {
    if (p && p.base) return p.base;
    var opts = BASE_BY_BUILD[p && p.build | 0] || BASE_BY_BUILD[0];
    return opts[hash(p && p.seed | 0, 16) % opts.length];
  }
  function figure(p, f) {
    if (p && !p.base) p.base = baseFor(p);
    return Costume.composeFrame({ base: baseFor(p), outfit: null }, 'down', f | 0);
  }

  /* ------------------------------------------------------------ state */
  var ST = { slots: [], fav: {}, sel: 0, smoke: [], edit: null, t: 0 };

  /* Mobile rename: a real DOM input so iOS/Android show their keyboard. */
  var DOM = { bound: false, open: false, idx: 0, sub: '' };
  function el(id) { return document.getElementById(id); }
  function cleanName(v) { return String(v == null ? '' : v).replace(/[^A-Za-z0-9 .'\-]/g, '').toUpperCase().trim().slice(0, 14); }
  function setSub(txt, err) { var s = el('pirateModalSub'); if (!s) return; s.textContent = txt || ''; s.className = 'shsub' + (err ? ' err' : ''); }
  function syncNameDom() { var inp = el('pirateNameInput'), c = el('pirateNameCount'); if (c) c.textContent = String(inp ? inp.value.length : 0) + ' / 14'; }
  function bindNameDom() {
    if (DOM.bound) return;
    var modal = el('piratemodal'); if (!modal) return;
    DOM.bound = true;
    var inp = el('pirateNameInput'), form = el('pirateNameForm'), cancel = el('pirateNameCancel');
    if (inp) {
      inp.addEventListener('input', function () {
        var raw = inp.value;
        var v = raw.replace(/[^A-Za-z0-9 .'\-]/g, '').toUpperCase().slice(0, 14);
        if (v !== raw) inp.value = v;
        setSub(DOM.sub, false);
        syncNameDom();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitName(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeNameModal(); }
      });
    }
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); submitName(); });
    if (cancel) cancel.addEventListener('click', function (e) { e.preventDefault(); closeNameModal(); });
  }
  function openNameModal() {
    var p = current(); if (!p) return false;
    bindNameDom();
    var modal = el('piratemodal'); if (!modal) return false;
    DOM.open = true; DOM.idx = ST.sel;
    DOM.sub = 'TYPE A CAPTAIN NAME. LETTERS AND NUMBERS ONLY, UP TO 14.';
    setSub(DOM.sub, false);
    var inp = el('pirateNameInput');
    if (inp) { inp.value = p.name || ''; inp.maxLength = 14; }
    syncNameDom();
    modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false');
    function focusInput() { if (!DOM.open) return; try { inp.focus(); inp.select(); } catch (e) { } }
    focusInput(); setTimeout(focusInput, 70);
    return true;
  }
  function closeNameModal() {
    if (!DOM.open) return;
    DOM.open = false;
    var modal = el('piratemodal'); if (modal) { modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); }
    var inp = el('pirateNameInput'); if (inp) { try { inp.blur(); } catch (e) { } }
  }
  function submitName() {
    if (!DOM.open) return;
    var inp = el('pirateNameInput');
    var v = cleanName(inp ? inp.value : '');
    if (!v) {
      DOM.sub = 'TYPE A NAME FIRST, OR TAP CANCEL.';
      setSub(DOM.sub, true);
      if (inp) { try { inp.focus(); } catch (e) { } }
      try { if (window.Chiptune) Chiptune.sfx('error'); } catch (e1) { }
      return;
    }
    var p = ST.slots[DOM.idx];
    if (p) { p.name = v; p.custom = true; cache = {}; }
    try { if (window.Chiptune) Chiptune.sfx('ui'); } catch (e2) { }
    closeNameModal();
  }

  function open() {
    if (!ST.slots.length) regen(true);
    var g = window.Game && Game.g; if (g) g.state = 'pirates';
  }
  function regen(all) {
    var base = (Date.now() ^ (Math.random() * 1e9)) | 0;
    var roster = (window.Costume && Costume.bases && Costume.bases.length) ? Costume.bases.map(function (b) { return b.id; }) : BASE_BY_BUILD[0];
    for (var i = 0; i < ROSTER; i++) {
      if (all || !ST.fav[i]) ST.slots[i] = roll(base + i * 7919, roster[i % roster.length]);
    }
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
    if (dir === 'left' || dir === 'up') ST.sel = (ST.sel + ROSTER - 1) % ROSTER;
    else if (dir === 'right' || dir === 'down') ST.sel = (ST.sel + 1) % ROSTER;
    else return false;
    tick();
    return true;
  }
  function pressA() {
    if (DOM.open || ST.edit) return true;   /* while typing, [A] must not set sail */
    confirm();
    return true;
  }
  function back() {
    if (DOM.open) { closeNameModal(); return true; }
    if (ST.edit) { endEdit(false); return true; }
    var g = window.Game && Game.g;
    if (g) g.state = 'title';
    tick();
    return true;
  }

  function confirm() {
    if (DOM.open) return;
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
    var V = window.Viewport, mob = !!(V && V.mobile);
    var vw = mob ? V.w : W, vh = mob ? V.h : H, port = !!(V && V.portrait);
    var cx = Math.round(vw / 2);
    var saf = (V && V.safe) || { top: 0, right: 0, bottom: 0, left: 0 };
    var sl = mob ? (saf.left || 0) : 0, sr = mob ? (saf.right || 0) : 0, stp = mob ? (saf.top || 0) : 0;
    var hdrY = stp + 4;
    ctx.fillStyle = '#0b1a24'; ctx.fillRect(0, 0, vw, vh);
    /* sky, stars, moored hulls on dark water, then the dock: all full-bleed on phone screens */
    for (var st = 0; st < 44; st++) {
      ctx.fillStyle = (st % 5 === 0) ? '#dfeaff' : '#3a5064';
      ctx.fillRect(6 + (st * 73) % Math.max(40, vw - 12), 26 + (st * 37) % Math.max(40, Math.round(vh * 0.26)), 1, 1);
    }
    if (port) {
      /* pixel moon with a dithered halo fills the tall night sky */
      var mx = vw - 78, my = 122;
      for (var yy = -34; yy <= 34; yy++) for (var xx = -34; xx <= 34; xx++) {
        var dd = Math.sqrt(xx * xx + yy * yy);
        if (dd <= 30 && dd > 21 && ((xx + yy) & 1)) { ctx.fillStyle = 'rgba(223,234,255,.32)'; ctx.fillRect(mx + xx, my + yy, 1, 1); }
      }
      for (var yy2 = -19; yy2 <= 19; yy2++) {
        var ww = Math.floor(Math.sqrt(19 * 19 - yy2 * yy2));
        ctx.fillStyle = '#dfeaff'; ctx.fillRect(mx - ww, my + yy2, ww * 2 + 1, 1);
      }
      ctx.fillStyle = '#b9c9e6'; ctx.fillRect(mx - 8, my - 6, 5, 4); ctx.fillRect(mx + 3, my + 2, 7, 5); ctx.fillRect(mx - 4, my + 9, 4, 3);
      ctx.fillStyle = '#f4f8ff'; ctx.fillRect(mx - 11, my - 9, 4, 2); ctx.fillRect(mx + 5, my - 8, 3, 2);
    }
    var wy = port ? Math.round(vh * 0.30) : 126, wh = port ? 78 : 44;
    var dy = port ? Math.round(vh * 0.44) : 168;
    ctx.fillStyle = '#0d2230'; ctx.fillRect(0, wy, vw, dy - wy);
    ctx.fillStyle = '#16323f'; ctx.fillRect(0, wy, vw, 2);
    var nh = Math.ceil(vw / 118) + 1;
    for (var b = 0; b < nh; b++) {
      var bx = 44 + b * 118 + Math.round(Math.sin(b * 2.1) * 8);
      if (bx > vw - 20) continue;
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx, wy + 2, 46, 9);
      ctx.fillStyle = '#1b2c3a'; ctx.fillRect(bx + 1, wy + 3, 44, 3);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx + 21, wy - 34, 1, 37);
      ctx.fillStyle = '#22384a'; ctx.fillRect(bx + 12, wy - 28, 10, 16);
      ctx.fillStyle = '#2f4a5e'; ctx.fillRect(bx + 12, wy - 28, 10, 1);
    }
    ctx.fillStyle = '#0a1620'; ctx.fillRect(0, dy, vw, vh - dy);
    var planks = Math.ceil(vw / 30);
    for (var p2 = 0; p2 < planks; p2++) {
      ctx.fillStyle = p2 & 1 ? '#5a3a22' : '#4a2f1b'; ctx.fillRect(p2 * 30, dy + 4, 30, vh - dy - 4);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(p2 * 30, dy + 4, 1, vh - dy - 4);
    }
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, dy, vw, 4);
    /* lantern strings */
    var nl = Math.ceil(vw / 80) + 1;
    for (var L = 0; L < nl; L++) {
      var lx = 40 + L * 80, ly = 34 + Math.round(Math.sin(L * 1.3) * 6);
      if (lx > vw - 10) continue;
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
    var by = port ? Math.round(vh * 0.54) : 246;
    /* thumb-sized turn arrows: below the lineup on portrait, beside it on landscape */
    var arrowW = 56, arrowH = 56, arrowY = 0, arrowLX = 0, arrowRX = 0;
    if (mob) {
      if (port) { arrowY = by + 52; arrowLX = sl + 2; arrowRX = vw - sr - 2 - arrowW; }
      else { arrowY = by - 62; arrowLX = sl + 6; arrowRX = vw - sr - 6 - arrowW; }
      hot.push({ x: arrowLX, y: arrowY, w: arrowW, h: arrowH, fn: function () { nav('left'); }, act: 'pirateprev' });
      hot.push({ x: arrowRX, y: arrowY, w: arrowW, h: arrowH, fn: function () { nav('right'); }, act: 'piratenext' });
    }
    for (var i = 0; i < ROSTER; i++) {
      var d = ((i - ST.sel) % ROSTER + ROSTER) % ROSTER;
      if (d > ROSTER / 2) d -= ROSTER;
      if (Math.abs(d) > 2) continue;
      var p = ST.slots[i]; if (!p) continue;
      var ax = cx + d * 78, sc = d === 0 ? 1.5 : 1.0;
      ctx.fillStyle = 'rgba(8,14,20,.42)'; ctx.fillRect(ax - 30, by + 40, 60, 5);
      ctx.fillStyle = BK; ctx.fillRect(ax - 26, by, 52, 42);
      ctx.fillStyle = '#5a3a1c'; ctx.fillRect(ax - 24, by + 2, 48, 38);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(ax - 24, by + 6, 48, 5);
      ctx.fillStyle = '#4a2f1b'; ctx.fillRect(ax - 24, by + 22, 48, 4);
      ctx.fillStyle = '#6e6e78'; ctx.fillRect(ax - 24, by + 10, 48, 2); ctx.fillRect(ax - 24, by + 30, 48, 2);
      var f = Math.floor(t * 3.2 + p.seed * 0.017) % 2;
      var img = figure(p, f);
      var iw = Math.round(48 * sc), ih = Math.round(64 * sc);
      ctx.drawImage(img, Math.round(ax - iw / 2), Math.round(by - ih + 2), iw, ih);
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
        x: ax - 36, y: by - ih - 4, w: 72, h: Math.max(96, ih + 20), fn: function (idx) {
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

    Art.panel(ctx, 6 + sl, hdrY, vw - 12 - sl - sr, 22, 'dark');
    Art.text(ctx, 'INFINITE PIRATE GENERATOR', 16 + sl, hdrY + 5, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, ROSTER + ' / POTENTIAL CAPTAINS', vw - 14 - sr, hdrY + 5, { color: 'teal', align: 'right', shadow: 'dark' });
    var cp = current();
    var nameY = port ? by + 68 : 270, nameH = port ? 30 : 20;
    var nameW = port ? Math.min(vw - 16, Math.max(220, vw - 16 - 2 * (arrowW + 6))) : 224;
    if (cp) {
      Art.panel(ctx, Math.round(cx - nameW / 2), nameY, nameW, nameH, 'parch');
      var lab = cp.name + '  ' + BUILDS[cp.build] + '  ' + ACTS[cp.act];
      if (ST.edit) {
        lab = 'NAME: ' + (ST.edit.text || '') + (Math.sin(t * 8) > 0 ? '_' : '');
      }
      Art.text(ctx, Viewport.clipText ? Viewport.clipText(lab, port ? 27 : 34) : lab, cx, nameY + (port ? 10 : 6), { color: 'ink', align: 'center', shadow: null, scale: port ? 2 : 1 });
      if (mob && port && !ST.edit) {
        /* the portrait name plaque is a 44 CSS px rename tap target */
        hot.push({ x: Math.round(cx - nameW / 2), y: nameY - 14, w: nameW, h: 56, fn: function () { openNameModal(); }, act: 'piraterename' });
      }
    }
    if (mob) {
      Art.panel(ctx, arrowLX, arrowY, arrowW, arrowH, 'hud');
      Art.text(ctx, '<', arrowLX + arrowW / 2, arrowY + 21, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      Art.panel(ctx, arrowRX, arrowY, arrowW, arrowH, 'hud');
      Art.text(ctx, '>', arrowRX + arrowW / 2, arrowY + 21, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      if (!port && !ST.edit) {
        /* landscape: RENAME plate sits beside the name plaque, clear of the turn arrows */
        var rbW = 104, rbH = 38, rbX = vw - sr - 6 - rbW, rbY = 262;
        Art.panel(ctx, rbX, rbY, rbW, rbH, 'hud');
        Art.text(ctx, 'RENAME', rbX + rbW / 2, rbY + 12, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
        hot.push({ x: rbX, y: rbY, w: rbW, h: rbH, fn: function () { openNameModal(); }, act: 'piraterename' });
      }
    }
    if (port) {
      var hintY = Math.max(nameY + nameH + 12, mob ? arrowY + arrowH + 2 : 0);
      Art.text(ctx, ST.edit ? 'TYPE A NAME  [ENTER] KEEP' : 'TAP < > OR A PIRATE TO PICK', cx, hintY, { color: 'white', align: 'center', shadow: 'dark', scale: 2 });
      Art.text(ctx, ST.edit ? '[ESC] CANCEL' : 'TAP RENAME TO CHANGE NAME', cx, hintY + 22, { color: 'white', align: 'center', shadow: 'dark', scale: 2 });
      var cyBtn = vh - 320;
      Art.panel(ctx, 8, cyBtn, vw - 16, 66, 'hud');
      Art.text(ctx, ST.edit ? 'ENTER TO KEEP' : 'SET SAIL AS THIS PIRATE', cx, cyBtn + 24, { color: 'gold', align: 'center', shadow: 'dark', scale: 2 });
      hot.push({ x: 8, y: cyBtn, w: vw - 16, h: 66, fn: function () { if (!ST.edit) confirm(); }, act: 'pirateconfirm' });
      var rnY = cyBtn + 78;
      Art.panel(ctx, 8, rnY, vw - 16, 56, 'hud');
      Art.text(ctx, ST.edit ? 'CANCEL NAME' : 'RENAME CAPTAIN', cx, rnY + 21, { color: 'gold', align: 'center', shadow: 'dark', scale: 2 });
      hot.push({ x: 8, y: rnY, w: vw - 16, h: 56, fn: function () { if (ST.edit) endEdit(false); else openNameModal(); }, act: 'piraterename' });
    } else {
      if (mob) {
        Art.text(ctx, ST.edit ? 'TYPE A NAME   [ENTER] KEEP   [ESC] CANCEL' : 'TAP A PIRATE TO PICK ONE', cx, 296, { color: 'white', align: 'center', shadow: 'dark' });
        Art.text(ctx, ST.edit ? '' : 'TAP HERE TO SET SAIL AS THIS PIRATE', cx, 308, { color: 'gold', align: 'center', shadow: 'dark' });
      } else {
        Art.text(ctx, ST.edit ? 'TYPE A NAME   [ENTER] KEEP   [ESC] CANCEL' : '[<] [>] TURN   [N] NAME   [X] SPIN   [Y] FAVOUR',
          cx, 296, { color: 'white', align: 'center', shadow: 'dark' });
        Art.text(ctx, ST.edit ? '' : '[A] SET SAIL AS THIS PIRATE', cx, 308, { color: 'gold', align: 'center', shadow: 'dark' });
      }
      hot.push({ x: 0, y: 290, w: vw, h: 30, fn: function () { if (!ST.edit) confirm(); }, act: 'pirateconfirm' });
    }
    return hot;
  }

  function key(code, ev) {
    var g = window.Game && Game.g;
    if (!g || g.state !== 'pirates') return false;
    if (DOM.open) { if (code === 'Escape') closeNameModal(); return true; }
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
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
    if (e.repeat || (window.Game && Game.modalOpen && Game.modalOpen())) return;
    if (key(e.code, e)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.Pirate = {
    open: open, draw: draw, spin: spin, confirm: confirm, current: current,
    nav: nav, pressA: pressA, back: back,
    startEdit: startEdit, endEdit: endEdit, openNameModal: openNameModal, closeNameModal: closeNameModal,
    slots: function () { return ST.slots; },
    state: function () { return ST; },
    look: function () { try { return JSON.parse(localStorage.getItem('keg_lords.look') || 'null'); } catch (e) { return null; } }
  };
})();
