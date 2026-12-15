/* Keg Lords — the Golden Sands opening controller.
 *
 * Act 1  fade in from black on the Eastern Cove wake-up and tap the bottle.
 * Act 2  the note closes and the camera pans to the SW Harbor Pier, where the
 *        captain, Larinna and the moored starter sloop in its furled harbor rig
 *        stay on screen behind a compact bottom-aligned parchment dialogue.
 * Act 3  BUY SLOOP boards the captain and hands straight over to live sailing:
 *        no separate cast-off vignette. A live cast-off controller pulls the
 *        camera out from the pier while the 3-layer modular sloop (hull +
 *        equipment + sails/figurehead) unfurls frame 0 -> 1 -> 2 and glides
 *        into open water under the normal sailing update.
 *
 * The painting, camera, pins and dialogue live in js/island-diorama.js; this
 * file owns the fade, the state bridge and the live cast-off beats.
 */
(function () {
  'use strict';

  var FADE_SEC = 0.5;
  var C = {
    pendingFade: 0,       /* set by Pirate.confirm before the opening begins */
    fade: 0,
    fadeDur: FADE_SEC,
    cast: null            /* live cast-off controller (runs in mode='sail') */
  };

  function G() { return window.Game && Game.g ? Game.g : null; }
  function D() { return window.IslandDiorama || null; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sfx(n) { try { if (window.Chiptune) Chiptune.sfx(n); } catch (e) { } }

  /* ------------------------------------------------------------ opening bridge */
  function fadeIn(sec) {
    C.pendingFade = sec > 0 ? sec : FADE_SEC;
    return C.pendingFade;
  }
  function begin() {
    C.cast = null;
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

  /* ------------------------------------------------------------ live cast-off */
  /* Runs inside normal mode='sail' gameplay. Game.update asks castoffInput()
     for this frame's input ownership; updateSail() still moves the sloop and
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
    var want = (k11 && k11.parts && k11.parts[0]) ? Math.atan2(k11.parts[0].y - g.sloop.y, k11.parts[0].x - g.sloop.x) : 0.66;
    var ang = World.openHeading ? World.openHeading(g.sloop.x, g.sloop.y, want) : want;
    g.sloop.angle = ang;
    g.sloop.sail = 0;             /* furled harbor frame 0 */
    g.sloop.speed = 0;
    g.sloop.anchored = false;
    g.camZoomFx = null;
    g.camLock = null;
    var pierCam = {
      x: (mer ? mer.x0 : g.sloop.x) + 350,
      y: (mer ? mer.y0 : g.sloop.y) + 1345
    };
    C.cast = {
      active: true, t: 0, dur: 2.9,
      angle: ang, pierCam: pierCam,
      zoom0: 1.62, zoom1: 1,
      halfSfx: false, fullSfx: false
    };
    C.fade = 0;
    g.camLock = { x: pierCam.x, y: pierCam.y };
    g.camZoomFx = C.cast.zoom0;
    g.cam.x = pierCam.x; g.cam.y = pierCam.y;
    g.prompt = '';
    if (window.Game && Game.save) Game.save();
  }
  function finishCastoff(g) {
    if (!C.cast) return;
    C.cast.active = false; C.cast = null;
    if (g) {
      g.camLock = null; g.camZoomFx = null;
      if (g.sloop) {
        g.sloop.sail = 2;                          /* billowing full sail */
        if (g.sloop.speed < 90) g.sloop.speed = 110;
        g.scrapeCd = 2.5;                          /* clear the harbor shoal shelf */
      }
      if (window.Game && Game.save) Game.save();
    }
  }
  function skipCastoff() {
    if (!castoffActive()) return;
    finishCastoff(G());
  }
  /* Called once per live sailing frame before updateSail. Returns true while
     the cast-off owns the helm; Game.update zeroes the player's steering for
     that frame so the sloop follows the open-water lane on its own. */
  function castoffInput(dt, g) {
    if (!C.cast || !C.cast.active) return false;
    g = g || G(); if (!g) return false;
    var c = C.cast;
    c.t += dt;
    if (c.t >= c.dur) { finishCastoff(g); return false; }
    var t = c.t;
    /* 3-frame unfurl: furled -> half sail -> full billowing sail */
    var sail = t < 0.4 ? 0 : t < 1.0 ? 1 : 2;
    g.sloop.sail = sail;
    if (sail === 1 && !c.halfSfx) { c.halfSfx = true; sfx('sail'); }
    if (sail === 2 && !c.fullSfx) { c.fullSfx = true; sfx('sail'); }
    /* gentle lane hold: keep the bow in the open-water lane chosen at the pier */
    var da = c.angle - g.sloop.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    g.sloop.angle += da * Math.min(1, dt * 3.5);
    g.sloop.anchored = false;
    /* smooth camera pull-out: close on the pier, settling onto the sloop at open-sea zoom */
    var k = clamp(c.t / c.dur, 0, 1);
    var ease = k * k * (3 - 2 * k);
    var zk = 1 - Math.pow(1 - k, 2.1);
    var cx = c.pierCam.x + (g.sloop.x - c.pierCam.x) * ease;
    var cy = c.pierCam.y + (g.sloop.y - c.pierCam.y) * ease;
    var cz = c.zoom0 + (c.zoom1 - c.zoom0) * zk;
    g.camLock = { x: cx, y: cy };
    g.camZoomFx = cz;
    g.cam.x = cx; g.cam.y = cy;
    return true;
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
      sail: g && g.sloop ? g.sloop.sail : 0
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
    tap: function () {
      if (active() && D()) D().pressA();
      else if (castoffActive()) skipCastoff();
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
    /* live cast-off surface used by Game */
    castOff: castOff,
    castoffInput: castoffInput,
    castoffActive: castoffActive,
    skipCastoff: skipCastoff
  };
})();
