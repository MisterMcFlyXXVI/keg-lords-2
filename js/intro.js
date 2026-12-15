/* Keg Lords - the Golden Sands opening controller.
 *
 * Act 1  fade in from black on the Eastern Cove wake-up and tap the bottle.
 * Act 2  the note closes and the camera pans to the SW Harbor Pier, where the
 *        captain, Larinna and the moored starter sloop in its furled harbor rig
 *        stay on screen behind a compact bottom-aligned parchment dialogue.
 * Act 3  BUY SLOOP boards the captain and hands over to a 24-second live
 *        departure inside mode='sail': furled at the pier (0-0.8s), the
 *        3-layer sloop unfurls 0 -> 1 -> 2 while the camera eases 1.62 ->
 *        1.15 (0.8-2.2s), a clear-water course past D-10 (2.2-9s), zoom 1.0
 *        and the objective HUD fading in (9-16s), then a settled follow-cam
 *        at speed >= 110 until steering unlocks at 24s (16-24s). The on-canvas
 *        SKIP plate (at least 44x44 CSS px) and A/B/Enter skip the departure
 *        straight into normal sailing play.
 *
 * The painting, camera, pins and dialogue live in js/island-diorama.js; this
 * file owns the fade, the state bridge, the live departure beats and its HUD.
 */
(function () {
  'use strict';

  var FADE_SEC = 0.5;
  var CAST_DUR = 24;
  var CAST_PIER_ZOOM = 1.62;
  var CAST_MID_ZOOM = 1.15;
  var CAST_OPEN_ZOOM = 1;
  var CAST_UNFURL_AT = 0.8;
  var CAST_HALF_AT = 1.5;
  var CAST_CLEAR_AT = 2.2;
  var CAST_HUD_IN = 9;
  var CAST_HUD_FULL = 16;
  var CAST_ROUTE_BIAS = 35 * Math.PI / 180;   /* open lane south of the K-11 bearing */

  /* Intro HUD colours: strict brass / bone / steel tokens plus ink and derived shades. */
  var PAL = {
    ink: '#14100d',
    panel: '#1c2226',
    panelTop: '#252d33',
    line: '#343e45',
    brass: '#d4a84f',
    bone: '#efe3c6',
    steel: '#9aa7b2'
  };

  var C = {
    pendingFade: 0,       /* set by Pirate.confirm before the opening begins */
    fade: 0,
    fadeDur: FADE_SEC,
    cast: null            /* live cast-off controller (runs in mode='sail') */
  };

  function G() { return window.Game && Game.g ? Game.g : null; }
  function D() { return window.IslandDiorama || null; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }

  /* ------------------------------------------------------------ opening bridge */
  function fadeIn(sec) {
    C.pendingFade = sec > 0 ? sec : FADE_SEC;
    return C.pendingFade;
  }
  function begin() {
    if (C.cast) { C.cast = null; setCastoffChrome(false); }
    var fade = C.pendingFade > 0 ? C.pendingFade : FADE_SEC;
    C.pendingFade = 0;
    C.fade = fade; C.fadeDur = fade;
    if (window.Arc && Arc.resetOpening) Arc.resetOpening();
    if (window.Game && Game.newGame) Game.newGame();
    var g = G(); if (!g) return;
    var d = D();
    if (d && d.beginIntro && d.beginIntro({ fade: fade })) return;
    /* a missing chart must never leave the player stuck in a cutscene */
    g.state = 'play'; g.mode = 'sail';
    if (window.Game && Game.save) Game.save();
  }
  function active() {
    var d = D();
    return !!(d && d.introState && d.introState());
  }
  function castoffActive() { return !!(C.cast && C.cast.active); }
  function phase() {
    var s = active() && D().introState ? D().introState() : null;
    if (s) return s.act;
    return castoffActive() ? 'castoff' : 'done';
  }
  function skip() {
    if (castoffActive()) { skipCastoff(); return; }
    if (active() && D() && D().skipIntro) D().skipIntro();
  }
  function finish() {
    if (castoffActive()) { skipCastoff(); return; }
    var d = D();
    if (active() && d) {
      if (d.finishIntro) d.finishIntro();
      else if (d.skipIntro) d.skipIntro();
    }
  }

  /* ------------------------------------------------------------ departure curve */
  function sailAt(t) {
    if (t < CAST_UNFURL_AT) return 0;           /* furled at the SW pier */
    if (t < CAST_HALF_AT) return 1;             /* half unfurled */
    return 2;                                   /* full billowing sail */
  }
  function speedAt(t) {
    if (t < CAST_UNFURL_AT) return 0;
    if (t < CAST_CLEAR_AT) return 63 * smooth((t - CAST_UNFURL_AT) / (CAST_CLEAR_AT - CAST_UNFURL_AT));
    if (t < CAST_HUD_IN) return 63;             /* unhurried passage alongside D-10 */
    if (t < CAST_HUD_FULL) return 63 + 69 * smooth((t - CAST_HUD_IN) / (CAST_HUD_FULL - CAST_HUD_IN));
    return 132;                                 /* settled follow-cam speed >= 110 */
  }
  function zoomAt(t) {
    if (t < CAST_UNFURL_AT) return CAST_PIER_ZOOM;
    if (t < CAST_CLEAR_AT) {
      return CAST_PIER_ZOOM + (CAST_MID_ZOOM - CAST_PIER_ZOOM) * smooth((t - CAST_UNFURL_AT) / (CAST_CLEAR_AT - CAST_UNFURL_AT));
    }
    if (t < CAST_HUD_IN) {
      return CAST_MID_ZOOM + (CAST_OPEN_ZOOM - CAST_MID_ZOOM) * smooth((t - CAST_CLEAR_AT) / (CAST_HUD_IN - CAST_CLEAR_AT));
    }
    return CAST_OPEN_ZOOM;
  }
  function hudAlphaAt(t) {
    if (t <= CAST_HUD_IN) return 0;
    return smooth((t - CAST_HUD_IN) / (CAST_HUD_FULL - CAST_HUD_IN));
  }
  function leadAt(t) {
    if (t < CAST_UNFURL_AT) return 0;
    if (t < CAST_CLEAR_AT) return 42 * smooth((t - CAST_UNFURL_AT) / (CAST_CLEAR_AT - CAST_UNFURL_AT));
    if (t < CAST_HUD_IN) return 42;
    if (t < CAST_HUD_FULL) return 42 + (28 - 42) * smooth((t - CAST_HUD_IN) / (CAST_HUD_FULL - CAST_HUD_IN));
    return 28 * (1 - smooth((t - CAST_HUD_FULL) / (CAST_DUR - CAST_HUD_FULL)));
  }

  /* Keep the opening deck clean: the DOM top bar, D-pad and hotkeys stay blocked
     until the departure ends or is skipped; A/B remain live so either can skip. */
  var chromeTimer = null;
  function setCastoffChrome(on, holdTop) {
    var tr = document.getElementById('topRight');
    var dp = document.getElementById('dpad');
    var ab = document.getElementById('abtns');
    if (chromeTimer) { clearTimeout(chromeTimer); chromeTimer = null; }
    if (on) {
      if (tr) tr.style.display = 'none';
    } else if (holdTop && tr) {
      /* A tap on the drawn SKIP plate must not click the DOM MAP button that
         appears at the same spot when cast-off ends; hold the top bar briefly. */
      tr.style.display = 'none';
      chromeTimer = setTimeout(function () {
        chromeTimer = null;
        tr.style.display = '';
      }, 320);
    } else if (tr) tr.style.display = '';
    if (dp) {
      dp.style.display = on ? 'none' : '';
      if (on) Array.prototype.forEach.call(dp.querySelectorAll('.dbtn'), function (b) { b.classList.remove('on'); });
    }
    if (ab) ab.style.display = '';
  }

  /* ------------------------------------------------------------ live cast-off */
  /* Runs inside normal mode='sail' gameplay. Game.update asks castoffInput()
     for this frame's helm ownership; updateSail() still moves the sloop and
     lays the wake, so the ship is live from the very first frame. */
  function castOff() {
    var g = G(); if (!g || !window.World) return;
    var mer = World.islandById ? World.islandById('merrick') : null;
    if (mer) {
      /* always start moored at the painted SW harbor pier */
      g.sloop.x = mer.sx; g.sloop.y = mer.sy;
      g.player.x = mer.sx; g.player.y = mer.sy;
    }
    var k11 = World.islandById ? World.islandById('seadog') : null;
    var want = (k11 && k11.parts && k11.parts[0])
      ? Math.atan2(k11.parts[0].y - g.sloop.y, k11.parts[0].x - g.sloop.x) : 0.66;
    var ang = World.openHeading ? World.openHeading(g.sloop.x, g.sloop.y, want + CAST_ROUTE_BIAS) : (want + 0.6);
    g.sloop.angle = ang;
    g.sloop.sail = 0;             /* furled harbor frame 0 */
    g.sloop.speed = 0;
    g.sloop.anchored = false;
    g.camZoomFx = null;
    g.camLock = null;
    g.prompt = '';
    g.aHeld = false;
    var pierCam = {
      x: (mer ? mer.x0 : g.sloop.x) + 350,
      y: (mer ? mer.y0 : g.sloop.y) + 1345
    };
    C.cast = {
      active: true, t: 0, dur: CAST_DUR,
      angle: ang, want: want, pierCam: pierCam,
      zoom0: CAST_PIER_ZOOM, zoom1: CAST_MID_ZOOM, zoom2: CAST_OPEN_ZOOM,
      halfSfx: false, fullSfx: false, hudSfx: false
    };
    C.fade = 0;
    g.camLock = { x: pierCam.x, y: pierCam.y };
    g.camZoomFx = CAST_PIER_ZOOM;
    g.cam.x = pierCam.x; g.cam.y = pierCam.y;
    setCastoffChrome(true);
    if (window.Game && Game.save) Game.save();
  }
  function finishCastoff(g, natural) {
    var c = C.cast;
    if (!c) return;
    c.active = false; C.cast = null;
    setCastoffChrome(false, true);
    if (g) {
      g.camLock = null; g.camZoomFx = null;
      if (g.sloop) {
        g.sloop.sail = 2;                          /* billowing full sail */
        g.sloop.anchored = false;
        if (g.sloop.speed < 118) g.sloop.speed = 120;
        g.scrapeCd = 2.5;                          /* clear the harbor shoal shelf */
      }
      if (natural) { g.cam.x = g.sloop.x; g.cam.y = g.sloop.y; }
      if (window.Game && Game.save) Game.save();
    }
  }
  function skipCastoff() {
    if (!castoffActive()) return;
    finishCastoff(G(), false);
  }
  function castoffInput(dt, g) {
    if (!C.cast || !C.cast.active) return false;
    g = g || G(); if (!g) return false;
    var c = C.cast;
    c.t += dt;
    if (c.t >= c.dur) { c.t = c.dur; finishCastoff(g, true); return false; }
    var t = c.t;
    /* 3-frame unfurl: furled -> half sail -> full billowing sail */
    var sail = sailAt(t);
    g.sloop.sail = sail;
    if (sail === 1 && !c.halfSfx) { c.halfSfx = true; sfx('sail'); }
    if (sail === 2 && !c.fullSfx) { c.fullSfx = true; sfx('sail'); }
    if (t >= CAST_HUD_IN && !c.hudSfx) { c.hudSfx = true; sfx('ui'); }
    /* authored speed beat; updateSail still integrates the actual motion/wake */
    g.sloop.speed = speedAt(t);
    g.sloop.anchored = false;
    /* hold the open-water lane chosen at the pier */
    var da = c.angle - g.sloop.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    g.sloop.angle += da * Math.min(1, dt * 3.5);
    /* camera: pier close-up -> ease onto the sloop -> follow with lead -> settle */
    var z = zoomAt(t);
    var lead = leadAt(t);
    var fx = g.sloop.x + Math.cos(c.angle) * lead;
    var fy = g.sloop.y + Math.sin(c.angle) * lead;
    var cx, cy;
    if (t < CAST_UNFURL_AT) {
      cx = c.pierCam.x; cy = c.pierCam.y;
    } else if (t < CAST_CLEAR_AT) {
      var k1 = smooth((t - CAST_UNFURL_AT) / (CAST_CLEAR_AT - CAST_UNFURL_AT));
      cx = c.pierCam.x + (fx - c.pierCam.x) * k1;
      cy = c.pierCam.y + (fy - c.pierCam.y) * k1;
    } else {
      cx = fx; cy = fy;
    }
    g.camLock = { x: cx, y: cy };
    g.camZoomFx = z;
    g.cam.x = cx; g.cam.y = cy;
    return true;
  }

  /* ------------------------------------------------------------ cast-off HUD */
  function castoffSkipRect() {
    var V = window.Viewport;
    var lw = V ? V.w : 480, lh = V ? V.h : 320;
    var portrait = !!(V && V.portrait), landscape = !!(V && V.landscape);
    var scale = 1;
    try {
      var cv = document.getElementById('screen');
      var r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : null;
      if (r && r.width) scale = r.width / lw;
    } catch (e) { }
    /* >= 44 CSS px square in every mode (portrait 57 buffer px, landscape 44 buffer px) */
    var unit = Math.max(44, Math.ceil(46 / Math.max(0.2, scale)));
    if (portrait) {
      var pvw = 88, pvh = 56, pvx = lw - 8 - pvw, pvy = 10;
      var pw = Math.max(pvw, unit), ph = Math.max(pvh, unit);
      return { x: clamp(pvx + (pvw - pw) / 2, 0, lw - pw), y: pvy, w: pw, h: ph, vx: pvx, vy: pvy, vw: pvw, vh: pvh };
    }
    if (landscape) {
      var lvw = 88, lvh = 26, lvx = lw - 8 - lvw, lvy = 6;
      var lw2 = Math.max(lvw, unit), lh2 = Math.max(lvh, unit);
      return { x: clamp(lvx + (lvw - lw2) / 2, 0, lw - lw2), y: lvy, w: lw2, h: lh2, vx: lvx, vy: lvy, vw: lvw, vh: lvh };
    }
    var vw = 78, vh = 26, vx = 480 - 8 - vw, vy = 8;
    var w = Math.max(vw, unit), h = Math.max(vh, unit);
    var x = clamp(vx + (vw - w) / 2, 0, 480 - w);
    var y = clamp(vy + (vh - h) / 2, 0, 320 - h);
    return { x: x, y: y, w: w, h: h, vx: vx, vy: vy, vw: vw, vh: vh };
  }
  function castoffTap(x, y) {
    var r = castoffSkipRect();
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      skipCastoff();
      return true;
    }
    return false;
  }
  function hudBox(ctx, x, y, w, h) {
    ctx.fillStyle = PAL.ink; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = PAL.steel; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAL.panel; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PAL.panelTop; ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillStyle = PAL.line; ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillStyle = PAL.brass;
    ctx.fillRect(x + 2, y + 2, 2, 2); ctx.fillRect(x + w - 4, y + 2, 2, 2);
    ctx.fillRect(x + 2, y + h - 4, 2, 2); ctx.fillRect(x + w - 4, y + h - 4, 2, 2);
  }
  function drawCompass(ctx, x, y) {
    /* 28x28 crisp compass rose: ink frame, steel ring, brass cardinal arms. */
    ctx.fillStyle = PAL.ink; ctx.fillRect(x, y, 28, 28);
    ctx.fillStyle = PAL.steel; ctx.fillRect(x + 2, y + 2, 24, 24);
    ctx.fillStyle = PAL.panel; ctx.fillRect(x + 3, y + 3, 22, 22);
    var cx = x + 14, cy = y + 14, d;
    ctx.fillStyle = PAL.steel;
    for (d = 2; d <= 6; d++) {
      ctx.fillRect(cx - 1 - d, cy - 1 - d, 1, 1);
      ctx.fillRect(cx + d, cy - 1 - d, 1, 1);
      ctx.fillRect(cx - 1 - d, cy + d, 1, 1);
      ctx.fillRect(cx + d, cy + d, 1, 1);
    }
    ctx.fillStyle = PAL.brass;
    ctx.fillRect(cx - 1, cy - 8, 2, 16);
    ctx.fillRect(cx - 8, cy - 1, 16, 2);
    ctx.fillStyle = PAL.ink; ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillStyle = PAL.bone; ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }
  function drawWaypoint(ctx, x, y) {
    /* two crisp brass chevrons pointing toward the next port */
    ctx.fillStyle = PAL.brass;
    function dot(dx, dy) { ctx.fillRect(x + dx, y + dy, 2, 2); }
    dot(0, 0); dot(2, 2); dot(4, 4); dot(2, 6); dot(0, 8);
    dot(4, 0); dot(6, 2); dot(8, 4); dot(6, 6); dot(4, 8);
  }
  function drawSailIcon(ctx, x, y, sail) {
    /* 36x26 sloop icon: hull, mast and the current 0/1/2 sail trim. */
    var mastX = x + 24, r, w;
    if (sail <= 0) {
      ctx.fillStyle = PAL.ink; ctx.fillRect(x + 9, y + 11, 16, 6);
      ctx.fillStyle = PAL.bone; ctx.fillRect(x + 10, y + 12, 14, 2);
      ctx.fillStyle = PAL.steel; ctx.fillRect(x + 10, y + 15, 14, 1);
    } else if (sail === 1) {
      for (r = 0; r < 9; r++) {
        w = Math.max(2, Math.round((r + 1) / 9 * 13));
        ctx.fillStyle = PAL.ink; ctx.fillRect(mastX - w - 1, y + 6 + r, w + 1, 1);
        ctx.fillStyle = PAL.bone; ctx.fillRect(mastX - w, y + 6 + r, w, 1);
        if (r > 2) { ctx.fillStyle = PAL.steel; ctx.fillRect(mastX - 2, y + 6 + r, 1, 1); }
      }
    } else {
      for (r = 0; r < 15; r++) {
        w = Math.max(2, Math.round((r + 1) / 15 * 19));
        ctx.fillStyle = PAL.ink; ctx.fillRect(mastX - w - 1, y + 2 + r, w + 1, 1);
        ctx.fillStyle = PAL.bone; ctx.fillRect(mastX - w, y + 2 + r, w, 1);
        if (r > 3 && r % 3 === 1) { ctx.fillStyle = PAL.steel; ctx.fillRect(mastX - 2, y + 2 + r, 1, 1); }
        if (r === 0) { ctx.fillStyle = PAL.brass; ctx.fillRect(mastX - 3, y + 2, 3, 1); }
      }
    }
    /* boom, hull, then mast on top so every edge stays crisp */
    ctx.fillStyle = PAL.brass; ctx.fillRect(x + 4, y + 17, mastX - x - 5, 2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x + 3, y + 18, 32, 6);
    ctx.fillRect(x + 6, y + 24, 26, 2);
    ctx.fillStyle = PAL.steel; ctx.fillRect(x + 4, y + 19, 30, 5);
    ctx.fillStyle = PAL.bone; ctx.fillRect(x + 6, y + 19, 19, 1);
    ctx.fillStyle = PAL.brass; ctx.fillRect(x + 7, y + 21, 24, 1);
    ctx.fillStyle = PAL.ink; ctx.fillRect(mastX - 2, y, 4, 20);
    ctx.fillStyle = PAL.brass; ctx.fillRect(mastX - 1, y + 1, 2, 18);
    ctx.fillStyle = PAL.bone; ctx.fillRect(mastX - 1, y, 2, 2);
  }
  function drawCastoffHud(ctx, g) {
    if (!C.cast || !C.cast.active) return;
    var V = window.Viewport;
    var lw = V ? V.w : 480;
    var a = hudAlphaAt(C.cast.t);
    if (a > 0.001) {
      ctx.save();
      ctx.globalAlpha = a;
      if (V && V.portrait) {
        /* portrait: SKIP on top, then full-width 2x HUD plates */
        hudBox(ctx, 8, 76, 464, 96);
        ctx.save(); ctx.translate(16, 88); ctx.scale(2, 2); drawCompass(ctx, 0, 0); ctx.restore();
        Art.text(ctx, 'GOLDEN SANDS - CASTING OFF', 78, 92, { color: 'bone', scale: 2, shadow: null });
        Art.text(ctx, 'CLEAR WATER LANE - D-10', 78, 120, { color: 'steel', scale: 2, shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(78, 144, 48, 3);
        ctx.save(); ctx.translate(386, 100); ctx.scale(2, 2); drawSailIcon(ctx, 0, 0, g && g.sloop ? g.sloop.sail : 2); ctx.restore();
        hudBox(ctx, 8, 180, 464, 76);
        ctx.save(); ctx.translate(18, 196); ctx.scale(2, 2); drawWaypoint(ctx, 0, 0); ctx.restore();
        Art.text(ctx, 'NEXT: SAIL TO K-11', 56, 190, { color: 'brass', scale: 2, shadow: null });
        Art.text(ctx, '(THE GLORIOUS SEA DOG TAVERN)', 56, 218, { color: 'bone', scale: 2, shadow: null });
      } else if (V && V.landscape) {
        var lw2 = lw - 168;
        hudBox(ctx, 8, 8, lw2, 44);
        drawCompass(ctx, 16, 16);
        Art.text(ctx, 'GOLDEN SANDS  -  CASTING OFF', 52, 18, { color: 'bone', shadow: null });
        Art.text(ctx, 'CLEAR WATER LANE  -  D-10', 52, 31, { color: 'steel', shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(52, 42, 24, 2);
        drawSailIcon(ctx, lw2 - 32, 17, g && g.sloop ? g.sloop.sail : 2);
        hudBox(ctx, 8, 58, lw2, 20);
        drawWaypoint(ctx, 16, 63);
        Art.text(ctx, 'NEXT: SAIL TO K-11 (THE GLORIOUS SEA DOG TAVERN)', 32, 65, { color: 'brass', shadow: null });
      } else {
        /* top panel: port departure + sail trim */
        hudBox(ctx, 8, 8, 372, 44);
        drawCompass(ctx, 16, 16);
        Art.text(ctx, 'GOLDEN SANDS  -  CASTING OFF', 52, 18, { color: 'bone', shadow: null });
        Art.text(ctx, 'CLEAR WATER LANE  -  D-10', 52, 31, { color: 'steel', shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(52, 42, 24, 2);
        drawSailIcon(ctx, 332, 17, g && g.sloop ? g.sloop.sail : 2);
        /* next-port strip: locked objective during the whole departure */
        hudBox(ctx, 8, 58, 372, 20);
        drawWaypoint(ctx, 16, 63);
        Art.text(ctx, 'NEXT: SAIL TO K-11 (THE GLORIOUS SEA DOG TAVERN)', 32, 65, { color: 'brass', shadow: null });
      }
      ctx.restore();
    }
    /* SKIP plate stays fully opaque and tappable from the first frame */
    var r = castoffSkipRect();
    ctx.save();
    ctx.globalAlpha = 1;
    hudBox(ctx, r.vx, r.vy, r.vw, r.vh);
    ctx.fillStyle = PAL.brass;
    var big = r.vh >= 44;
    var sx = r.vx + (big ? 26 : 18), sy = r.vy + (big ? 16 : 8), ds = big ? 3 : 2;
    ctx.fillRect(sx, sy, ds, ds); ctx.fillRect(sx + ds, sy + ds, ds, ds); ctx.fillRect(sx + ds * 2, sy + ds * 2, ds, ds);
    ctx.fillRect(sx + ds, sy + ds * 3, ds, ds); ctx.fillRect(sx, sy + ds * 4, ds, ds);
    ctx.fillRect(sx + ds * 2.5, sy, ds, ds); ctx.fillRect(sx + ds * 3.5, sy + ds, ds, ds); ctx.fillRect(sx + ds * 4.5, sy + ds * 2, ds, ds);
    ctx.fillRect(sx + ds * 3.5, sy + ds * 3, ds, ds); ctx.fillRect(sx + ds * 2.5, sy + ds * 4, ds, ds);
    if (big) Art.text(ctx, 'SKIP', Math.round(r.vx + r.vw / 2), r.vy + 28, { color: 'bone', shadow: null, scale: 2, align: 'center' });
    else Art.text(ctx, 'SKIP', r.vx + 37, r.vy + 10, { color: 'bone', shadow: null });
    ctx.restore();
  }

  function state() {
    var s = active() && D().introState ? D().introState() : null;
    var g = G();
    return {
      phase: phase(), act: phase(),
      fade: s ? +(s.fade || 0).toFixed(3) : +(C.fade || 0).toFixed(3),
      fadeDur: s ? (s.fadeDur || FADE_SEC) : C.fadeDur,
      fadeAlpha: s && s.placed ? +(clamp((s.fade || 0) / (s.fadeDur || FADE_SEC), 0, 1)).toFixed(3) : 0,
      castoff: castoffActive(),
      castStep: C.cast ? +C.cast.t.toFixed(2) : null,
      castDur: C.cast ? C.cast.dur : null,
      zoom: g && g.camZoomFx ? +g.camZoomFx.toFixed(3) : 1,
      sail: g && g.sloop ? g.sloop.sail : 0,
      speed: g && g.sloop ? Math.round(g.sloop.speed) : 0,
      hudAlpha: castoffActive() && C.cast ? +hudAlphaAt(C.cast.t).toFixed(3) : 1
    };
  }

  window.Intro = {
    begin: begin,
    fadeIn: fadeIn,
    active: active,
    phase: phase,
    update: function () { },
    draw: function () { return []; },
    drawScreen: function () { },
    tap: function (x, y) {
      if (active() && D()) D().pressA();
      else if (castoffActive()) castoffTap(x, y);
    },
    pressA: function () {
      if (active() && D()) D().pressA();
      else if (castoffActive()) skipCastoff();
    },
    skip: skip,
    finish: finish,
    quiet: function () { return active() || castoffActive(); },
    state: state,
    bust: function () { return window.Portraits && Portraits.BUST ? Portraits.BUST.captain : null; },
    /* live cast-off surface used by Game and the visual gate */
    castOff: castOff,
    castoffInput: castoffInput,
    castoffActive: castoffActive,
    skipCastoff: skipCastoff,
    castoffTap: castoffTap,
    castoffSkipRect: castoffSkipRect,
    drawCastoffHud: drawCastoffHud,
    castoffHudAlpha: function () { return castoffActive() && C.cast ? hudAlphaAt(C.cast.t) : 1; }
  };
})();
