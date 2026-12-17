/* Keg Lords - the Golden Sands opening controller.
 *
 * Cutscene  the 5-beat Keg Lords intro plays first on the GBA pixel buffer using the
 *           paintings in assets/intro/. Each beat carries a parchment caption and a
 *           procedural chiptune cue (Chiptune.setCue). A GBA barn-door curtain closes
 *           between beats and swaps the painting and cue at full cover. Tap / A / Enter
 *           advance, B / SKIP / Esc leave for the wake-up; a 44 CSS px SKIP plate stays on top.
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
    cut: null,            /* 5-beat intro cutscene (owns the buffer until it ends or is skipped) */
    cast: null            /* live cast-off controller (runs in mode='sail') */
  };

  /* ------------------------------------------------------------ 5-beat intro cutscene
     The five committed GBA paintings in assets/intro/ (uppercase .PNG on disk).
     fx is the horizontal focus (0..1 of the source width) used by the wide cover crop. */
  var CUT_BEATS = [
    { img: 'assets/intro/scene-1-crags.PNG', cue: 'crags', dur: 6.5, fx: 0.62,
      title: 'CRAGS & SEA-STACKS', sub: 'AT THE HELM',
      caption: 'Fair winds through the jagged crags... a quiet crossing before the real hunt begins.' },
    { img: 'assets/intro/scene-2-storm-galleon.PNG', cue: 'storm', dur: 6.0, fx: 0.44,
      title: 'STORM & SKELETON GALLEON', sub: 'AT THE HELM',
      caption: 'Storms tear the sky and bones rise from the surf—hold the wheel, we\'re ambushed!' },
    { img: 'assets/intro/scene-3-sinking.PNG', cue: 'sinking', dur: 6.5, fx: 0.5,
      title: 'SINKING BENEATH THE WAVES', sub: 'AT THE HELM',
      caption: 'Cold water swallows the planks... the ship\'s going under and the deep claims the helm.' },
    { img: 'assets/intro/scene-4-ferry-door.PNG', cue: 'ferry', dur: 6.5, fx: 0.5,
      title: 'FERRY OF THE DAMNED', sub: 'DEEP BELL & OPEN DOOR',
      caption: 'A pale lantern, a ringing bell, and a heavy door standing wide... not the end of the road yet.' },
    { img: 'assets/intro/scene-5-golden-sands.PNG', cue: 'golden', dur: 6.0, fx: 0.5,
      title: 'GOLDEN SANDS BEACH', sub: 'THROUGH THE OPEN DOOR',
      caption: 'Step through the frame into warm sunlight and tavern song—Golden Sands awaits.' }
  ];
  var SEA_TONES = ['#0b1016', '#111a22', '#18262f', '#20363f'];
  var CUT_TRANS = 0.62;   /* GBA curtain between beats: 0.31 s close, 0.31 s open */
  var cutImgs = [];
  var cutChromeTimer = null;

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
  /* The Golden Sands wake-up that follows the 5-beat cutscene (or runs after a skip). */
  function startOpening(fade) {
    if (C.cast) { C.cast = null; setCastoffChrome(false); }
    if (!(fade > 0)) fade = FADE_SEC;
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
  function begin() {
    if (C.cast) { C.cast = null; setCastoffChrome(false); }
    var fade = C.pendingFade > 0 ? C.pendingFade : FADE_SEC;
    C.pendingFade = 0;
    C.fade = fade; C.fadeDur = fade;
    startCutscene();
  }
  function active() {
    var d = D();
    return !!(d && d.introState && d.introState());
  }
  function cutsceneActive() { return !!(C.cut && C.cut.active); }
  function castoffActive() { return !!(C.cast && C.cast.active); }
  function phase() {
    if (cutsceneActive()) return 'cutscene';
    var s = active() && D().introState ? D().introState() : null;
    if (s) return s.act;
    return castoffActive() ? 'castoff' : 'done';
  }
  function skip() {
    if (cutsceneActive()) { skipCut(); return; }
    if (castoffActive()) { skipCastoff(); return; }
    if (active() && D() && D().skipIntro) D().skipIntro();
  }
  function finish() {
    if (cutsceneActive()) { skipCut(); return; }
    if (castoffActive()) { skipCastoff(); return; }
    var d = D();
    if (active() && d) {
      if (d.finishIntro) d.finishIntro();
      else if (d.skipIntro) d.skipIntro();
    }
  }

  /* ------------------------------------------------------------ cutscene control */
  function cutImg(i) {
    if (!cutImgs[i]) {
      var im = new Image();
      im._ok = false; im._bad = false;
      im.onload = function () { im._ok = true; };
      im.onerror = function () { im._bad = true; };
      im.src = CUT_BEATS[i].img;
      cutImgs[i] = im;
    }
    return cutImgs[i];
  }
  function cutImgReady(i) {
    var im = cutImgs[i];
    return !!(im && (im._bad || (im._ok && im.naturalWidth > 0)));
  }
  /* The cutscene owns the screen: the DOM top bar, D-pad and A/B cluster stay hidden so
     nothing overlaps the parchment caption or the on-canvas SKIP plate. */
  function setCutChrome(on, holdTop) {
    var tr = document.getElementById('topRight');
    var dp = document.getElementById('dpad');
    var ab = document.getElementById('abtns');
    if (cutChromeTimer) { clearTimeout(cutChromeTimer); cutChromeTimer = null; }
    if (on) {
      if (tr) { tr.style.display = 'none'; tr.classList.add('ovl'); }
      if (dp) { dp.style.display = 'none'; Array.prototype.forEach.call(dp.querySelectorAll('.dbtn'), function (b) { b.classList.remove('on'); }); }
      if (ab) ab.style.display = 'none';
    } else {
      if (dp) dp.style.display = '';
      if (ab) ab.style.display = '';
      if (tr) {
        if (holdTop) {
          /* a tap on the drawn SKIP plate must not click the DOM MAP button that appears at the same spot */
          cutChromeTimer = setTimeout(function () { cutChromeTimer = null; if (tr.style.display === 'none') tr.style.display = ''; }, 320);
        } else tr.style.display = '';
      }
    }
  }
  function cutCue(beat) { try { if (window.Chiptune && Chiptune.setCue) Chiptune.setCue(CUT_BEATS[beat].cue); } catch (e) { } }
  function startCutscene() {
    for (var i = 0; i < CUT_BEATS.length; i++) cutImg(i);
    C.cut = { active: true, beat: 0, t: 0, tr: null };
    if (window.Game && Game.g) Game.g.state = 'title';
    setCutChrome(true);
    cutCue(0);
  }
  /* Every beat change runs through the curtain: the ink panels close over the old painting,
     the beat and its chiptune cue swap at full cover, then the panels open on the new one.
     to === CUT_BEATS.length closes into the Golden Sands wake-up instead. */
  function advanceCut(auto) {
    if (!cutsceneActive() || C.cut.tr) return;
    if (!auto) sfx('ui');
    C.cut.tr = { to: C.cut.beat + 1, t: 0, dur: CUT_TRANS, switched: false };
  }
  function skipCut() {
    if (!cutsceneActive()) return;
    sfx('ui');
    finishCut();
  }
  function finishCut() {
    if (!C.cut) return;
    var fade = C.fadeDur > 0 ? C.fadeDur : FADE_SEC;
    C.cut = null;
    try { if (window.Chiptune && Chiptune.setCue) Chiptune.setCue(null); } catch (e) { }
    setCutChrome(false, true);
    startOpening(fade);
  }
  function cutTap(x, y) {
    if (!cutsceneActive()) return false;
    var r = castoffSkipRect();
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { skipCut(); return true; }
    advanceCut(false);
    return true;
  }
  function updateCutscene(dt) {
    var c = C.cut; if (!c || !c.active) return;
    var tr = c.tr;
    if (tr) {
      var half = tr.dur / 2;
      if (!tr.switched) {
        tr.t += dt;
        if (tr.t >= half) {
          if (tr.to >= CUT_BEATS.length) { finishCut(); return; }
          if (!cutImgReady(tr.to)) { tr.t = half; return; }   /* hold the closed curtain until the next painting arrives */
          tr.switched = true;
          c.beat = tr.to; c.t = 0;
          cutCue(tr.to);
          try { if (window.Chiptune && Chiptune.cueProgress) Chiptune.cueProgress(0); } catch (e) { }
        }
      } else {
        tr.t += dt;
        if (tr.t >= tr.dur) c.tr = null;
      }
      if (c.tr) return;   /* the beat clock waits for the curtain to open */
    }
    var b = CUT_BEATS[c.beat];
    if (!cutImgReady(c.beat)) { c.t = 0; return; }   /* hold the beat until its painting arrives */
    c.t += dt;
    if (b.cue === 'sinking') { try { if (window.Chiptune && Chiptune.cueProgress) Chiptune.cueProgress(clamp(c.t / b.dur, 0, 1)); } catch (e) { } }
    if (c.t >= b.dur) advanceCut(true);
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
        Art.text(ctx, 'CLEAR WATER LANE', 78, 120, { color: 'steel', scale: 2, shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(78, 144, 48, 3);
        ctx.save(); ctx.translate(386, 100); ctx.scale(2, 2); drawSailIcon(ctx, 0, 0, g && g.sloop ? g.sloop.sail : 2); ctx.restore();
        hudBox(ctx, 8, 180, 464, 76);
        ctx.save(); ctx.translate(18, 196); ctx.scale(2, 2); drawWaypoint(ctx, 0, 0); ctx.restore();
        Art.text(ctx, 'NEXT: SAIL TO', 56, 190, { color: 'brass', scale: 2, shadow: null });
        Art.text(ctx, 'THE GLORIOUS SEA DOG TAVERN', 56, 218, { color: 'bone', scale: 2, shadow: null });
      } else if (V && V.landscape) {
        var lw2 = lw - 168;
        hudBox(ctx, 8, 8, lw2, 44);
        drawCompass(ctx, 16, 16);
        Art.text(ctx, 'GOLDEN SANDS  -  CASTING OFF', 52, 18, { color: 'bone', shadow: null });
        Art.text(ctx, 'CLEAR WATER LANE', 52, 31, { color: 'steel', shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(52, 42, 24, 2);
        drawSailIcon(ctx, lw2 - 32, 17, g && g.sloop ? g.sloop.sail : 2);
        hudBox(ctx, 8, 58, lw2, 20);
        drawWaypoint(ctx, 16, 63);
        Art.text(ctx, 'NEXT: SAIL TO THE GLORIOUS SEA DOG TAVERN', 32, 65, { color: 'brass', shadow: null });
      } else {
        /* top panel: port departure + sail trim */
        hudBox(ctx, 8, 8, 372, 44);
        drawCompass(ctx, 16, 16);
        Art.text(ctx, 'GOLDEN SANDS  -  CASTING OFF', 52, 18, { color: 'bone', shadow: null });
        Art.text(ctx, 'CLEAR WATER LANE', 52, 31, { color: 'steel', shadow: null });
        ctx.fillStyle = PAL.brass; ctx.fillRect(52, 42, 24, 2);
        drawSailIcon(ctx, 332, 17, g && g.sloop ? g.sloop.sail : 2);
        /* next-port strip: locked objective during the whole departure */
        hudBox(ctx, 8, 58, 372, 20);
        drawWaypoint(ctx, 16, 63);
        Art.text(ctx, 'NEXT: SAIL TO THE GLORIOUS SEA DOG TAVERN', 32, 65, { color: 'brass', shadow: null });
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

  /* ------------------------------------------------------------ cutscene drawing */
  function cutFont(s) { return String(s || '').replace(/\s*\u2014\s*/g, ' - '); }
  function cutSeaBackdrop(ctx, bw, bh, t) {
    /* 4-tone ordered-dither deep sea: hard bands, checker seams, drifting foam ticks. */
    var tones = SEA_TONES, bands = tones.length, i, j, r;
    for (i = 0; i < bands; i++) {
      var y0 = Math.floor(bh * i / bands), y1 = Math.floor(bh * (i + 1) / bands);
      ctx.fillStyle = tones[i]; ctx.fillRect(0, y0, bw, y1 - y0);
    }
    for (i = 1; i < bands; i++) {
      var sy = Math.floor(bh * i / bands);
      ctx.fillStyle = tones[i];
      for (r = 0; r < 2; r++) for (j = (r ? 2 : 0); j < bw; j += 4) ctx.fillRect(j, sy - 4 + r * 2, 2, 2);
    }
    var drift = Math.floor(t * 10);
    for (i = 0; i < 12; i++) {
      var ry = 18 + i * 26 + ((i * 7) % 9), ro = (i * 23 + drift * (i % 2 ? -1 : 1)) % (bw + 96), ri = ro < 0 ? ro + bw + 96 : ro;
      for (j = 0; j < 4; j++) {
        var fx = ri - 48 + j * 34 + ((i * 13 + j * 5) % 19);
        if (fx < 8 || fx > bw - 26 || ry > bh - 10) continue;
        ctx.fillStyle = (i + j) % 3 === 0 ? '#3d5f6c' : '#2a4753';
        ctx.fillRect(fx, ry, 10, 1); ctx.fillRect(fx + 3, ry - 1, 4, 1);
        if ((i + j) % 4 === 0) { ctx.fillStyle = '#5f818c'; ctx.fillRect(fx + 4, ry - 1, 2, 1); }
      }
    }
  }
  function cutPanelPips(ctx, x, y, active, total, big) {
    var w = big ? 10 : 8, h = big ? 6 : 4, st = w + 4;
    for (var i = 0; i < total; i++) {
      ctx.fillStyle = PAL.ink; ctx.fillRect(x + i * st - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = i === active ? PAL.brass : PAL.line; ctx.fillRect(x + i * st, y, w, h);
      if (i === active) { ctx.fillStyle = PAL.bone; ctx.fillRect(x + i * st, y, w, 1); }
    }
  }
  function cutTitlePlate(ctx, c, b, portrait) {
    var V = window.Viewport, mobile = !!(V && V.mobile);
    var tx = 12, ty = portrait ? 14 : 8;
    var lab1, th, tw, big = mobile;
    if (mobile) {
      var beatLab = 'BEAT ' + (c.beat + 1) + ' / ' + CUT_BEATS.length;
      lab1 = portrait ? beatLab : beatLab + '  ' + b.sub;
      th = 58;
      tw = Math.round(Math.max(Art.textWidth(lab1, 2), Art.textWidth(b.title, 2)) + 20);
    } else {
      lab1 = 'BEAT ' + (c.beat + 1) + ' / ' + CUT_BEATS.length + '  ' + b.sub;
      th = 38;
      tw = Math.round(Math.max(Art.textWidth(lab1, 1), Art.textWidth(b.title, 1)) + 16);
    }
    var sr = castoffSkipRect();
    tw = Math.min(tw, Math.max(120, sr.x - tx - 8));
    hudBox(ctx, tx, ty, tw, th);
    if (mobile) {
      Art.text(ctx, lab1, tx + 10, ty + 8, { color: 'brass', shadow: null, scale: 2 });
      cutPanelPips(ctx, tx + 10, ty + 27, c.beat, CUT_BEATS.length, true);
      Art.text(ctx, b.title, tx + 10, ty + 38, { color: 'bone', shadow: null, scale: 2 });
    } else {
      Art.text(ctx, lab1, tx + 8, ty + 5, { color: 'brass', shadow: null });
      Art.text(ctx, b.title, tx + 8, ty + 14, { color: 'bone', shadow: null });
      cutPanelPips(ctx, tx + 8, ty + 28, c.beat, CUT_BEATS.length, big);
    }
  }
  function cutCaptionMetrics(b, bw, bh, portrait) {
    var V = window.Viewport, mobile = !!(V && V.mobile);
    var sc = mobile ? 2 : 1;
    var boxW = Math.round(Math.min(bw - 16, portrait ? 464 : (mobile ? 600 : 456)));
    var padX = 12, topPad = mobile ? 11 : 6, lineH = mobile ? 20 : 11, gap = mobile ? 9 : 5;
    var innerW = boxW - padX * 2;
    var maxChars = Math.max(16, Math.floor(innerW / (6 * sc)));
    var text = cutFont(b.caption);
    var lines = (window.Art && Art.wrap ? Art.wrap(text, maxChars) : [text]).slice(0, 4);
    var glyphH = 7 * sc;
    var capH = (lines.length - 1) * lineH + glyphH;
    var boxH = topPad + capH + gap + glyphH + topPad;
    return {
      mobile: mobile, sc: sc, boxW: boxW, x: Math.round((bw - boxW) / 2), padX: padX, topPad: topPad,
      lineH: lineH, lines: lines, glyphH: glyphH, boxH: boxH, y: bh - (portrait ? 20 : 10) - boxH
    };
  }
  function drawCutCaption(ctx, cm, c, b, t, yTop) {
    var y = (yTop === null || yTop === undefined) ? cm.y : yTop;
    Art.panel(ctx, cm.x, y, cm.boxW, cm.boxH, 'parch');
    var ty = y + cm.topPad, i;
    for (i = 0; i < cm.lines.length; i++) {
      Art.text(ctx, cm.lines[i], cm.x + cm.padX, ty, { color: 'ink', shadow: null, scale: cm.sc });
      ty += cm.lineH;
    }
    var hy = y + cm.boxH - cm.topPad - cm.glyphH;
    var blink = (Math.floor(t * 2.5) % 2) === 0;
    Art.text(ctx, b.sub, cm.x + cm.padX, hy, { color: 'brown', shadow: null, scale: cm.sc });
    if (cm.mobile) {
      var next = c.beat >= CUT_BEATS.length - 1 ? 'TAP/[A] LAND' : 'TAP/[A] NEXT';
      Art.text(ctx, next + (blink ? ' >' : '  '), cm.x + cm.boxW - cm.padX, hy, { color: 'ink', align: 'right', shadow: null, scale: cm.sc });
    } else {
      var hint = c.beat >= CUT_BEATS.length - 1 ? 'TAP OR [A] TO STEP ASHORE' : 'TAP OR [A] TO CONTINUE';
      Art.text(ctx, hint + (blink ? ' >' : '  '), cm.x + cm.boxW - cm.padX, hy, { color: 'ink', align: 'right', shadow: null });
    }
  }
  function drawCutCurtain(ctx, tr, bw, bh) {
    /* GBA barn-door curtain: two deep-ink panels with a 4-tone dithered fringe and a
       brass seam close over the old painting, then open on the new one. */
    var half = tr.dur / 2;
    var p = tr.t < half ? (tr.t / half) : (1 - (tr.t - half) / half);
    p = clamp(p, 0, 1);
    if (p <= 0) return;
    var cover = Math.ceil((bw / 2 + 8) * p);
    var fringe = Math.min(20, cover);
    for (var side = 0; side < 2; side++) {
      var x0 = side === 0 ? 0 : bw - cover;
      ctx.fillStyle = SEA_TONES[0];
      ctx.fillRect(x0, 0, cover, bh);
      /* dithered fringe stepping through the 4 sea tones toward the seam */
      for (var i = 0; i < fringe; i += 2) {
        var fx = side === 0 ? x0 + cover - fringe + i : x0 + i;
        var tone = i < fringe * 0.34 ? SEA_TONES[1] : (i < fringe * 0.67 ? SEA_TONES[2] : SEA_TONES[3]);
        ctx.fillStyle = tone;
        for (var y = ((i / 2) & 1) ? 0 : 2; y < bh; y += 4) ctx.fillRect(fx, y, 2, 2);
      }
      /* 1px ink outline then a 2px brass seam on the leading edge */
      var bx = side === 0 ? x0 + cover - 2 : x0;
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(side === 0 ? x0 + cover : x0 - 1, 0, 1, bh);
      ctx.fillStyle = PAL.brass; ctx.fillRect(bx, 0, 2, bh);
      ctx.fillStyle = '#f0d089'; ctx.fillRect(side === 0 ? bx + 1 : bx, 0, 1, bh);
    }
  }
  function drawCutSkipPlate(ctx) {
    var r = castoffSkipRect();
    hudBox(ctx, r.x, r.y, r.w, r.h);
    ctx.fillStyle = PAL.brass;
    var ds = r.w >= 86 ? 3 : 2;
    var sx = r.x + (r.w >= 86 ? 10 : 7), sy = r.y + Math.round((r.h - ds * 5) / 2);
    ctx.fillRect(sx, sy, ds, ds); ctx.fillRect(sx + ds, sy + ds, ds, ds); ctx.fillRect(sx + ds * 2, sy + ds * 2, ds, ds);
    ctx.fillRect(sx + ds, sy + ds * 3, ds, ds); ctx.fillRect(sx, sy + ds * 4, ds, ds);
    ctx.fillRect(sx + ds * 2.5, sy, ds, ds); ctx.fillRect(sx + ds * 3.5, sy + ds, ds, ds); ctx.fillRect(sx + ds * 4.5, sy + ds * 2, ds, ds);
    ctx.fillRect(sx + ds * 3.5, sy + ds * 3, ds, ds); ctx.fillRect(sx + ds * 2.5, sy + ds * 4, ds, ds);
    Art.text(ctx, 'SKIP', r.x + r.w - (r.w >= 86 ? 8 : 6) - 46, r.y + Math.round((r.h - 14) / 2), { color: 'bone', shadow: null, scale: 2 });
  }
  function cutBeatFx(ctx, c, b, t, x, y, w, h) {
    var i, fx, fy, xx, yy;
    if (b.cue === 'storm') {
      /* lightning: two quick double flashes, hard stepped brightness */
      var fl = [1.15, 1.32, 3.55, 4.85];
      for (i = 0; i < fl.length; i++) if (Math.abs(t - fl[i]) < 0.06) { ctx.fillStyle = 'rgba(239,227,198,0.34)'; ctx.fillRect(x, y, w, h); }
    } else if (b.cue === 'sinking') {
      /* the tide rises in two dithered densities as the hull goes under */
      var k = clamp(t / b.dur, 0, 1);
      var rh = Math.round(h * (0.03 + 0.24 * k));
      var solid = Math.round(rh * 0.35), dyed = rh - solid;
      ctx.fillStyle = '#0e2a34';
      ctx.fillRect(x, y + h - solid, w, solid);
      for (yy = 0; yy < dyed; yy += 4) {
        var odd = ((yy / 4) & 1) === 0;
        for (xx = odd ? 0 : 2; xx < w; xx += 4) ctx.fillRect(x + xx, y + h - rh + yy, 2, 2);
      }
      ctx.fillStyle = '#5f818c'; ctx.fillRect(x, y + h - rh, w, 1);
      for (xx = (Math.floor(t * 14) % 16); xx < w; xx += 16) {
        ctx.fillStyle = '#9aa7b2'; ctx.fillRect(x + xx, y + h - rh, 5, 1);
        ctx.fillStyle = '#5f818c'; ctx.fillRect(x + xx + 7, y + h - rh, 3, 1);
      }
    } else if (b.cue === 'golden') {
      /* warm sunlight motes drifting up through the open door */
      for (i = 0; i < 16; i++) {
        fx = x + ((i * 97 + Math.round(t * (8 + (i % 3) * 4))) % w);
        fy = y + h - ((Math.round(t * (12 + (i % 4) * 5)) + i * 61) % h);
        ctx.fillStyle = i % 2 ? '#f0d089' : '#d4a84f';
        ctx.fillRect(fx, fy, 2, 2);
      }
    }
  }
  function cutLoading(ctx, x, y, w, h) {
    for (var i = 0; i < 5; i++) {
      var bx = Math.round(x + w / 2 - 45 + i * 19), by = Math.round(y + h / 2 - 4);
      ctx.fillStyle = PAL.ink; ctx.fillRect(bx - 1, by - 1, 12, 8);
      ctx.fillStyle = i === 0 ? PAL.brass : PAL.line; ctx.fillRect(bx, by, 10, 6);
    }
  }
  function drawCutscene(ctx) {
    var c = C.cut; if (!c || !c.active) return;
    var V = window.Viewport, bw = V ? V.w : 480, bh = V ? V.h : 320;
    var portrait = !!(V && V.portrait), mobile = !!(V && V.mobile);
    var b = CUT_BEATS[c.beat], t = c.t;
    var im = cutImgs[c.beat], ready = cutImgReady(c.beat), bad = !!(im && im._bad);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (portrait) {
      /* portrait buffer: full-width GBA frame with the parchment caption beneath it,
         dithered deep sea above and below; the whole painting stays visible. */
      cutSeaBackdrop(ctx, bw, bh, t);
      var cm = cutCaptionMetrics(b, bw, bh, true);
      var sfx0 = 8, sfw = bw - 16, sfh = 262;
      if (ready && !bad) sfh = Math.round(sfw * im.naturalHeight / im.naturalWidth);
      var blockH = sfh + 22 + cm.boxH;
      var sfy = clamp(Math.round((bh - blockH) / 2), 88, Math.max(88, bh - blockH - 20));
      ctx.fillStyle = PAL.ink; ctx.fillRect(sfx0 - 3, sfy - 3, sfw + 6, sfh + 6);
      ctx.fillStyle = PAL.brass; ctx.fillRect(sfx0 - 1, sfy - 1, sfw + 2, sfh + 2);
      if (ready && !bad) {
        ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, sfx0, sfy, sfw, sfh);
        cutBeatFx(ctx, c, b, t, sfx0, sfy, sfw, sfh);
      } else {
        ctx.fillStyle = SEA_TONES[0]; ctx.fillRect(sfx0, sfy, sfw, sfh);
        cutLoading(ctx, sfx0, sfy, sfw, sfh);
      }
      drawCutCaption(ctx, cm, c, b, t, sfy + sfh + 22);
    } else {
      if (ready && !bad) {
        /* wide buffer: cover crop centred on the beat focus, nearest-neighbour sampling */
        var iw = im.naturalWidth, ih = im.naturalHeight;
        var scl = Math.max(bw / iw, bh / ih);
        var sw = bw / scl, sh = bh / scl;
        var sx = clamp(iw * b.fx - sw / 2, 0, iw - sw), sy = clamp(ih * 0.5 - sh / 2, 0, ih - sh);
        ctx.drawImage(im, sx, sy, sw, sh, 0, 0, bw, bh);
        cutBeatFx(ctx, c, b, t, 0, 0, bw, bh);
      } else {
        cutSeaBackdrop(ctx, bw, bh, t);
        if (bad) cutLoading(ctx, 0, 0, bw, bh);
        else Art.text(ctx, 'UNROLLING THE CHART...', Math.round(bw / 2), Math.round(bh / 2 - 4), { color: 'bone', align: 'center', scale: mobile ? 2 : 1 });
      }
      drawCutCaption(ctx, cutCaptionMetrics(b, bw, bh, false), c, b, t, null);
    }
    /* curtain between beats (also covers the caption box, never the title plate or SKIP) */
    if (c.tr) drawCutCurtain(ctx, c.tr, bw, bh);
    /* stepped black fade-in (4 hard steps, never a smooth ramp) */
    if (t < 0.48) {
      var stepA = [0.75, 0.5, 0.25][Math.floor(t / 0.12)] || 0;
      if (stepA > 0) { ctx.fillStyle = 'rgba(8,10,14,' + stepA + ')'; ctx.fillRect(0, 0, bw, bh); }
    }
    cutTitlePlate(ctx, c, b, portrait);
    drawCutSkipPlate(ctx);
    ctx.restore();
  }

  function state() {
    var s = active() && D().introState ? D().introState() : null;
    var g = G();
    return {
      phase: phase(), act: phase(),
      cutscene: cutsceneActive(),
      cutBeat: cutsceneActive() ? C.cut.beat + 1 : 0,
      cutTransition: cutsceneActive() && C.cut.tr ? +(C.cut.tr.t / C.cut.tr.dur).toFixed(2) : 0,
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
      if (cutsceneActive()) cutTap(x, y);
      else if (active() && D()) D().pressA();
      else if (castoffActive()) castoffTap(x, y);
    },
    pressA: function () {
      if (cutsceneActive()) advanceCut(false);
      else if (active() && D()) D().pressA();
      else if (castoffActive()) skipCastoff();
    },
    skip: skip,
    finish: finish,
    quiet: function () { return cutsceneActive() || active() || castoffActive(); },
    state: state,
    bust: function () { return window.Portraits && Portraits.BUST ? Portraits.BUST.captain : null; },
    /* 5-beat intro cutscene surface used by Game and the visual gate */
    cutsceneActive: cutsceneActive,
    updateCutscene: updateCutscene,
    drawCutscene: drawCutscene,
    cutTap: cutTap,
    advanceCut: advanceCut,
    skipCut: skipCut,
    cutSkipRect: castoffSkipRect,
    cutState: function () {
      if (!cutsceneActive()) return null;
      var b = CUT_BEATS[C.cut.beat];
      return {
        beat: C.cut.beat + 1, total: CUT_BEATS.length, t: +C.cut.t.toFixed(2), dur: b.dur,
        title: b.title, sub: b.sub, caption: b.caption, cue: b.cue, img: b.img,
        imgReady: cutImgReady(C.cut.beat),
        transitioning: !!C.cut.tr, trans: C.cut.tr ? +(C.cut.tr.t / C.cut.tr.dur).toFixed(2) : 0
      };
    },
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
