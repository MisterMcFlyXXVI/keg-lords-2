/* Keg Lords — Signature shipboard rituals: three Cursed Chests, the Cannon Player Launch,
   Grog Barrels with the pixel-wave wobble, and instruments with a synchronized First Mate harmony. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, rnd = U.rnd, ri = U.ri;
  var W = 480, H = 320;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  function now() { return Date.now(); }

  /* ------------------------------------------------------------ cursed chests */
  var CURSE = { sorrow: 'CHEST OF SORROW', grogs: 'CHEST OF A THOUSAND GROGS', rage: 'CHEST OF RAGE' };
  var CHINT = {
    sorrow: 'IT WEEPS. BAIL IT WITH [B] OR PLAY A SHANTY BEFORE TURN-IN.',
    grogs: 'IT SLOSHES. YOU STUMBLE LEFT AND RIGHT WHILE CARRYING IT.',
    rage: 'IT HEATS UP. SPLASH IT WITH THE BUCKET [B] BEFORE IT BURSTS.'
  };
  Extras.curseName = function (k) { return CURSE[k] || 'CURSED CHEST'; };
  Extras.rollCurse = function (p) { if (Math.random() >= p) return null; return ['sorrow', 'grogs', 'rage'][ri(0, 2)]; };
  Extras.giveCurseChest = function (kind) {
    var g = G(); if (!g) return;
    kind = kind || Extras.rollCurse(1);
    g.sloop.chests.push({ tier: 2, ashen: false, curse: kind });
    toast(CURSE[kind] + ' LASHED TO THE DECK', 'red'); sfx('chest');
    try { Crew.logLine('A ' + CURSE[kind] + ' WAS HAULED ABOARD. IT PAYS TRIPLE.'); } catch (e) { }
  };
  Extras.curseBlock = function (c) {
    if (c && c.curse === 'sorrow' && (c.calm || 0) < 1) { toast('THE CHEST WEEPS: [B] BAIL OR [PLAY] A SHANTY', 'teal'); return true; }
    return false;
  };
  Extras.curseHint = function (k) { return CHINT[k] || ''; };

  var FX = [];   /* world-space flat pixel bits: splashes, tears, flames */
  function fx(x, y, vx, vy, col, life, grav) { FX.push({ x: x, y: y, vx: vx, vy: vy, c: col, l: life, m: life, g: grav || 0 }); }

  Extras.drawCurse = function (ctx, c, x, y, t) {
    var k = c.curse;
    if (k === 'sorrow') {
      var calmed = (c.calm || 0) >= 1;
      if (!calmed) for (var i = 0; i < 5; i++) { var ph = (t * 1.6 + i * 0.2) % 1; R(ctx, Math.round(x - 8 + i * 4), Math.round(y + 12 + ph * 16), 1, 2, ph < 0.5 ? '#7ec8ff' : '#caf0f8'); }
      R(ctx, Math.round(x - 11), Math.round(y - 5), 22, 3, '#0b1426'); R(ctx, Math.round(x - 10), Math.round(y - 4), Math.round(20 * (c.calm || 0)), 1, '#7ec8ff');
    } else if (k === 'grogs') {
      for (var j = 0; j < 4; j++) { var q = (t * 0.9 + j * 0.25) % 1; R(ctx, Math.round(x - 6 + j * 4 + Math.sin(q * 7 + j) * 2), Math.round(y + 2 - q * 14), 2, 2, q < 0.6 ? '#fff3b0' : '#e0a93a'); }
      R(ctx, Math.round(x - 9), Math.round(y + 14), 18, 2, '#8a6a22');
    } else if (k === 'rage') {
      var h = c.heat || 0;
      ctx.globalAlpha = 0.25 + h * 0.4; R(ctx, Math.round(x - 12), Math.round(y - 2), 24, 20, h > 0.7 ? '#ff5a1a' : '#e07418'); ctx.globalAlpha = 1;
      R(ctx, Math.round(x - 11), Math.round(y - 5), 22, 3, '#0b1426'); R(ctx, Math.round(x - 10), Math.round(y - 4), Math.round(20 * h), 1, h > 0.7 ? '#ff3a1a' : '#ffd166');
      var n = Math.round(2 + h * 7); for (var f = 0; f < n; f++) { var p2 = (t * 1.8 + f * 0.17) % 1; R(ctx, Math.round(x - 9 + (f * 5) % 19), Math.round(y + 2 - p2 * (8 + h * 12)), 2, 2, p2 < 0.4 ? '#ffd166' : '#e85d04'); }
    }
  };

  var LANT = { t: 0 }, PLAYT = 0;
  Extras.lantern = function () { return LANT.t; };
  Extras.playing = function () { return PLAYT > 0; };

  /* ------------------------------------------------------------ grog */
  var wobbleUntil = 0, tmp = null;
  function drink() {
    if (now() < wobbleUntil - 8000) return;   /* a short cooldown between sips */
    wobbleUntil = now() + 10000; S().grog++; Extras.save();
    toast('GLUG GLUG! THE WORLD SWAYS FOR 10 SECONDS', 'gold'); sfx('splash'); setTimeout(function () { sfx('coin'); }, 120);
  }
  function post(ctx, cv, t) {
    var left = wobbleUntil - now(); if (left <= 0) return;
    if (!tmp || tmp.width !== cv.width) { tmp = document.createElement('canvas'); tmp.width = cv.width; tmp.height = cv.height; }
    var tg = tmp.getContext('2d'); tg.imageSmoothingEnabled = false; tg.clearRect(0, 0, tmp.width, tmp.height); tg.drawImage(cv, 0, 0);
    var amp = 2 * clamp(left / 1800, 0, 1), sc = cv.width / W;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    for (var y = 0; y < H; y += 2) { var off = Math.round(Math.sin(t * 3.2 + y * 0.085) * amp) * sc; ctx.drawImage(tmp, 0, y * sc, cv.width, 2 * sc, off, y * sc, cv.width, 2 * sc); }
    ctx.restore();
  }

  /* ------------------------------------------------------------ instruments + First Mate harmony */
  var INST = [
    { id: 'concertina', name: 'CONCERTINA', v: 'conc', col: '#e0a93a' },
    { id: 'hurdy', name: 'HURDY-GURDY', v: 'hurdy', col: '#a8743c' },
    { id: 'drum', name: 'DRUM', v: 'drum', col: '#b3202e' },
    { id: 'banjo', name: 'BANJO', v: 'banjo', col: '#caf0f8' }
  ];
  var PADS = [{ n: 'D4', h: 'F4', d: 'left' }, { n: 'F4', h: 'A4', d: 'up' }, { n: 'A4', h: 'C5', d: 'right' }, { n: 'C5', h: 'E5', d: 'down' }];
  function mateAboard() { try { var v = Crew.voyage(); return !!((v && v.firstMate) || (Crew.boarding && Crew.boarding())); } catch (e) { return false; } }
  var PL = null, PLAY = { overWorld: true };
  PLAY.open = function () { PL = { i: S().inst | 0, t: 0, flash: -1, notes: [], step: 0 }; };
  PLAY.close = function () { PL = null; };
  function strike(pad) {
    var ins = INST[PL.i], m = mateAboard(), voice = ins.id === 'concertina' ? 'conc' : ins.id;
    var tone = pad === -1 ? 'D3' : PADS[pad].n;
    Chiptune.note(tone, ins.v === 'conc' ? 'conc' : ins.v, ins.id === 'drum' ? 0.15 : 0.32);
    if (m) {
      var mi = INST[(PL.i + 1) % 4], ht = pad === -1 ? 'A3' : PADS[pad].h;
      setTimeout(function () { Chiptune.note(ht, mi.v === 'conc' ? 'conc' : mi.v, 0.3); }, 70);
      if (PL.step % 4 === 0) setTimeout(function () { Chiptune.note('D2', 'hurdy', 0.4); }, 10);
    }
    PL.step++; PL.flash = pad; PL.fl = 0.18; PL.notes.push({ x: 150 + rnd(0, 180), y: 190, a: 0, c: ins.col });
    PLAYT = 1.6; S().mateTune += m ? 1 : 0;
    if (m && S().mateTune === 24) { toast('TWO-PART HARMONY! THE CREW CHEERS', 'gold'); Extras.guildXp('souls', 120); }
    Extras.stat('play', 1);
  }
  PLAY.update = function (dt) { if (!PL) return; PL.t += dt; PL.fl = Math.max(0, (PL.fl || 0) - dt); PL.notes.forEach(function (n) { n.a += dt; n.y -= dt * 60; }); PL.notes = PL.notes.filter(function (n) { return n.a < 1.2; }); };
  PLAY.A = function () { if (PL) strike(-1); };
  PLAY.nav = function (d) { if (!PL) return; for (var i = 0; i < 4; i++) if (PADS[i].d === d) strike(i); };
  PLAY.B = function () { if (!PL) return; PL.i = (PL.i + 1) % 4; S().inst = PL.i; sfx('ui'); };
  PLAY.back = function () { Extras.close(); };
  /* Portrait concertina: compact bottom sheet clear of the frozen ship backdrop, 2x2
     instrument tabs and big thumb pads (hot boxes >= 56 buffer px). */
  function drawPlayMobile(ctx, g, hot) {
    var vh = (window.Viewport && Viewport.h) || 1039;
    var ins = INST[PL.i], m = mateAboard();
    /* bottom sheet ending above the DOM D-pad/A/B controls; every control is 56 buffer px tall (45 CSS px) */
    var px = 8, pw = 464, ph = 424, py = vh - 202 - ph;
    function M(s, x, y, col, al, sh) {
      Art.text(ctx, s, x, y, { color: col || 'white', align: al, scale: 2, shadow: sh === undefined ? 'dark' : sh });
    }
    Art.panel(ctx, px, py, pw, ph, 'wood');
    M(Viewport.clipText(ins.name + (m ? ' + ' + INST[(PL.i + 1) % 4].name : ''), 34), 240, py + 10, 'gold', 'center');
    M(Viewport.clipText(m ? 'FIRST MATE ABOARD: 2-PART HARMONY' : 'PLAY ALONE - A MATE ADDS HARMONY', 34), 240, py + 28, m ? 'green' : 'steel', 'center');
    /* instrument tabs: 2x2 so long names (HURDY-GURDY, CONCERTINA) read at 2x */
    var tw = 218, th = 56;
    INST.forEach(function (it, i) {
      var on = i === PL.i, tx = px + 10 + (i % 2) * (tw + 8), ty = py + 46 + Math.floor(i / 2) * 58;
      Art.panel(ctx, tx, ty, tw, th, on ? 'parch' : 'dark');
      M(Viewport.clipText(it.name, 16), tx + tw / 2, ty + 21, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      (function (ii) { hot.push({ x: tx, y: ty, w: tw, h: th, fn: function () { PL.i = ii; S().inst = ii; sfx('ui'); } }); })(i);
    });
    /* four pads around ROOT: three rows of 108x56 buttons */
    var cw = 108, chh = 56, gx = 8, gy = 4, cx = 240, ty0 = py + 166;
    var cells = [
      { pad: 1, x: cx - cw / 2, y: ty0 },
      { pad: 0, x: cx - cw - gx - cw / 2, y: ty0 + chh + gy },
      { pad: -1, x: cx - cw / 2, y: ty0 + chh + gy },
      { pad: 2, x: cx + cw / 2 + gx, y: ty0 + chh + gy },
      { pad: 3, x: cx - cw / 2, y: ty0 + (chh + gy) * 2 }
    ];
    cells.forEach(function (c) {
      var on = PL.flash === c.pad && PL.fl > 0;
      R(ctx, c.x, c.y, cw, chh, '#0b1426');
      R(ctx, c.x + 1, c.y + 1, cw - 2, chh - 2, on ? ins.col : '#3a2a1a');
      R(ctx, c.x + 1, c.y + 1, cw - 2, 3, on ? '#fff3b0' : '#6e4a2c');
      R(ctx, c.x + 1, c.y + chh - 4, cw - 2, 3, on ? '#5a2418' : '#20140c');
      var lbl = c.pad === -1 ? 'ROOT' : PADS[c.pad].n.replace(/\d/, '');
      M(lbl, c.x + cw / 2, c.y + 21, on ? 'ink' : 'white', 'center', null);
      (function (pp) { hot.push({ x: c.x, y: c.y, w: cw, h: chh, fn: function () { strike(pp); } }); })(c.pad);
    });
    M(Viewport.clipText('TAP THE PADS  [A] ROOT  [B] NEXT', 34), 240, py + 350, 'steel', 'center');
    Art.panel(ctx, 140, py + 366, 200, 56, 'hud');
    M('DONE', 240, py + 387, 'gold', 'center');
    hot.push({ x: 140, y: py + 366, w: 200, h: 56, fn: function () { Extras.close(); } });
  }
  PLAY.draw = function (ctx, g, hot) {
    if (!PL) return;
    if (window.Viewport && Viewport.portrait) return drawPlayMobile(ctx, g, hot);
    var ins = INST[PL.i], m = mateAboard();
    var h0 = hot.length, ox = (window.Viewport && Viewport.mobile && !Viewport.portrait) ? Math.round((Viewport.w - 480) / 2) : 0;
    /* landscape: dock the panel right of the frozen ship and left of the DOM A/B pad */
    if (window.Viewport && Viewport.landscape) ox += 42;
    if (ox) { ctx.save(); ctx.translate(ox, 0); }
    Art.panel(ctx, 70, 128, 340, 176, 'wood');
    T(ctx, ins.name + (m ? '   +   FIRST MATE ' + INST[(PL.i + 1) % 4].name : ''), 240, 136, 'gold', 'center');
    T(ctx, m ? 'FIRST MATE ABOARD: 2-PART HARMONY' : 'PLAY ALONE. A FIRST MATE ADDS A HARMONY.', 240, 148, m ? 'green' : 'grey', 'center');
    INST.forEach(function (it, i) {
      var on = i === PL.i; Art.panel(ctx, 80 + i * 80, 160, 76, 16, on ? 'parch' : 'dark'); T(ctx, it.name, 118 + i * 80, 165, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      (function (ii) { hot.push({ x: 80 + i * 80, y: 160, w: 76, h: 16, fn: function () { PL.i = ii; S().inst = ii; sfx('ui'); } }); })(i);
    });
    var pos = [[216, 190], [216, 236], [166, 213], [266, 213]], map = { up: 0, down: 3, left: 1, right: 2 };
    var cells = [{ pad: 1, x: 216, y: 188 }, { pad: 3, x: 216, y: 240 }, { pad: 0, x: 164, y: 214 }, { pad: 2, x: 268, y: 214 }];
    cells.forEach(function (c) {
      var on = PL.flash === c.pad && PL.fl > 0;
      R(ctx, c.x, c.y, 48, 24, '#0b1426'); R(ctx, c.x + 1, c.y + 1, 46, 22, on ? ins.col : '#3a2a1a'); R(ctx, c.x + 1, c.y + 1, 46, 2, on ? '#fff3b0' : '#6e4a2c');
      T(ctx, PADS[c.pad].n.replace(/\d/, ''), c.x + 24, c.y + 8, on ? 'dark' : 'white', 'center', null);
      (function (pp) { hot.push({ x: c.x, y: c.y, w: 48, h: 24, fn: function () { strike(pp); } }); })(c.pad);
    });
    R(ctx, 216, 214, 48, 24, '#0b1426'); R(ctx, 217, 215, 46, 22, PL.flash === -1 && PL.fl > 0 ? ins.col : '#5a2a1a'); T(ctx, 'ROOT', 240, 222, 'white', 'center', null);
    hot.push({ x: 216, y: 214, w: 48, h: 24, fn: function () { strike(-1); } });
    PL.notes.forEach(function (n) { R(ctx, Math.round(n.x), Math.round(n.y), 3, 3, n.c); R(ctx, Math.round(n.x) + 2, Math.round(n.y) - 4, 1, 5, n.c); });
    T(ctx, 'D-PAD / TAP PADS   [A] ROOT   [B] NEXT INSTRUMENT', 240, 276, 'teal', 'center');
    btn(hot, ctx, 210, 286, 60, 14, 'DONE', function () { Extras.close(); });
    if (ox) { ctx.restore(); for (var hi = h0; hi < hot.length; hi++) hot[hi].x += ox; }
  };
  Extras.register('play', PLAY);

  /* ------------------------------------------------------------ cannon player launch */
  var LS = null, LAUNCH = { overWorld: true };
  function landingFor(g) {
    var sh = World.nearestLand(g.sloop.x, g.sloop.y, 330); if (!sh) return null;
    var p = World.findWalkable(sh.x, sh.y, 80); return { x: p.x, y: p.y };
  }
  LAUNCH.open = function () {
    var g = G(), L = landingFor(g);
    LS = { t: 0, ph: 'load', sx: g.sloop.x + Math.cos(g.sloop.angle) * 26, sy: g.sloop.y + Math.sin(g.sloop.angle) * 26 - 8, ex: L.x, ey: L.y, spin: 0, px: 0, py: 0, fired: false };
    var dx = LS.ex - LS.sx, dy = LS.ey - LS.sy, d = Math.hypot(dx, dy) || 1; LS.ux = dx / d; LS.uy = dy / d; LS.skid = 26;
    LS.px = LS.sx; LS.py = LS.sy; g.sloop.sail = 0; g.sloop.speed = 0;
  };
  LAUNCH.close = function () { LS = null; };
  LAUNCH.update = function (dt) {
    if (!LS) return; var g = G(); LS.t += dt;
    if (LS.t < 0.9) { LS.ph = 'load'; LS.px = LS.sx; LS.py = LS.sy; }
    else if (LS.t < 2.2) {
      if (!LS.fired) { LS.fired = true; sfx('clunk'); setTimeout(function () { sfx('burn'); }, 40); g.shake = 6; for (var i = 0; i < 16; i++) fx(LS.sx, LS.sy, rnd(-60, 60) + LS.ux * 40, rnd(-60, 20), i & 1 ? '#dcdcdc' : '#8a8a92', 0.9, -20); }
      LS.ph = 'fly'; var u = (LS.t - 0.9) / 1.3; LS.px = LS.sx + (LS.ex - LS.sx) * u; LS.py = LS.sy + (LS.ey - LS.sy) * u - Math.sin(u * Math.PI) * 96; LS.spin += dt * 14;
    } else if (LS.t < 2.8) {
      if (LS.ph !== 'skid') { LS.ph = 'skid'; sfx('step_sand'); }
      var s = (LS.t - 2.2) / 0.6; LS.px = LS.ex + LS.ux * LS.skid * s; LS.py = LS.ey + LS.uy * LS.skid * s;
      if (Math.random() < dt * 40) fx(LS.px, LS.py + 1, rnd(-20, 20) - LS.ux * 30, rnd(-30, -6), '#e8d29a', 0.4, 120);
    } else {
      var isle = World.islandAt(LS.px, LS.py);
      g.sloop.sail = 0; g.sloop.speed = 0;
      if (isle && window.IslandDiorama && IslandDiorama.enterForIsland(isle.id)) {
        toast('CANNONBALL LANDING! SCENIC CHART OPEN', 'gold'); Extras.stat('launch', 1); Extras.close('play'); return;
      }
      g.mode = 'sail'; g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
      toast('SPLASH DOWN - NO LANDING HERE', 'grey'); Extras.close('play'); return;
    }
    g.cam.x += (LS.px - g.cam.x) * Math.min(1, dt * 5); g.cam.y += (LS.py - g.cam.y) * Math.min(1, dt * 5);
  };
  LAUNCH.draw = function (ctx) {
    if (!LS) return;
    Art.panel(ctx, 110, 26, 260, 18, 'dark');
    T(ctx, LS.ph === 'load' ? 'LOADING THE PIRATE INTO THE CANNON...' : LS.ph === 'fly' ? 'FIRE! HOLD YOUR HAT!' : 'SAND SKID!', 240, 31, 'gold', 'center');
  };
  LAUNCH.back = function () { };
  LAUNCH.A = function () { if (LS && LS.ph === 'load') LS.t = 0.9; };
  Extras.register('launch', LAUNCH);
  function drawLaunchActor(ctx, t) {
    if (!LS) return;
    var x = Math.round(LS.px), y = Math.round(LS.py);
    if (LS.ph === 'load') {   /* cannon at the bow, pirate dropping in */
      var g = G(), a = g.sloop.angle, cx = Math.round(LS.sx), cy = Math.round(LS.sy);
      R(ctx, cx - 7, cy - 2, 14, 9, '#14100c'); R(ctx, cx - 6, cy - 1, 12, 7, '#3a3f48'); R(ctx, cx - 6, cy - 1, 12, 2, '#6a727e');
      R(ctx, cx + Math.round(Math.cos(a) * 8) - 2, cy + Math.round(Math.sin(a) * 8) - 5, 5, 5, '#2a2f38');
      var drop = Math.max(0, 1 - LS.t / 0.8); pirate(ctx, cx, Math.round(cy - 4 - drop * 24), 0);
      return;
    }
    if (LS.ph === 'fly') { R(ctx, x - 4, Math.round(LS.ey) + 2, 8, 2, 'rgba(0,0,0,.28)'); pirate(ctx, x, y, Math.floor(LS.spin) % 4); }
    else pirate(ctx, x, y, 4);
  }
  function pirate(ctx, x, y, pose) {
    var th = pose === 4 ? 0 : pose * Math.PI / 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(th);
    R(ctx, -4, -7, 8, 8, '#14100c'); R(ctx, -3, -6, 6, 6, '#c08458'); R(ctx, -4, -9, 8, 3, '#14100c'); R(ctx, -3, -8, 6, 2, '#b3202e');
    R(ctx, -4, 1, 8, 6, '#14100c'); R(ctx, -3, 1, 6, 5, '#2b4a66'); R(ctx, -3, 7, 2, 3, '#14100c'); R(ctx, 1, 7, 2, 3, '#14100c'); R(ctx, -2, -4, 1, 1, '#14100c');
    ctx.restore();
  }

  /* ------------------------------------------------------------ world module */
  function updateW(dt, g) {
    LANT.t = Math.max(0, LANT.t - dt); PLAYT = Math.max(0, PLAYT - dt);
    for (var i = 0; i < FX.length; i++) { var p = FX[i]; p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; } FX = FX.filter(function (p) { return p.l > 0; });
  }
  Extras.world({
    update: updateW, post: post,
    actors: function (list, x0, y0, x1, y1) {
      var g = G();
      if (FX.length) list.push({ type: 'field', x: g.cam.x, y: g.cam.y + 400, a: { draw: function (ctx) { FX.forEach(function (p) { ctx.globalAlpha = clamp(p.l / p.m * 1.6, 0, 1); R(ctx, Math.round(p.x), Math.round(p.y), 2, 2, p.c); }); ctx.globalAlpha = 1; } } });
      if (LS) list.push({ type: 'field', x: LS.px, y: LS.py + 3, a: { draw: drawLaunchActor } });
    },
    hud: function (b, g) {
      var dbg = !!(window.Extras && Extras.debugQuery && Extras.debugQuery());
      if (dbg && g.mode === 'sail' && window.World && World.nearestLand(g.sloop.x, g.sloop.y, 320)) b('[LAUNCH]', 'launch', 'gold', function () { if (landingFor(g)) Extras.open('launch'); });
      if (g.mode === 'sail' && World.nearestLand(g.sloop.x, g.sloop.y, 150)) b('[EXPLORE]', 'explore', 'green', function () { Game.exploreShore(); });
      b('[PLAY]', 'play', 'teal', function () { Extras.open('play'); });
    }
  });
  window.Rituals = { drink: drink, curse: CURSE, INST: INST, mateAboard: mateAboard, fx: fx };
})();
