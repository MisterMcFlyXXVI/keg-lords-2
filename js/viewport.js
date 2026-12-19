/* Keg Lords — responsive viewport + shared brass / bone / steel HUD kit.
 * One shared colour language for cast-off, sailing HUD, minigame chrome and the
 * DOM top / bottom bars. Mobile portrait uses a 480-wide tall buffer; mobile
 * landscape uses a full-width 320-tall buffer; desktop keeps the 480x320 GBA
 * buffer and integer scaling. Nearest-neighbour sampling stays on in every mode. */
(function () {
  'use strict';

  var PAL = {
    ink: '#14100d',
    ink2: '#0c0f12',
    panel: '#1c2226',
    panelTop: '#252d33',
    panelLow: '#151a1d',
    line: '#343e45',
    steel: '#9aa7b2',
    steelDk: '#5f6b74',
    steelLt: '#c5d0d8',
    brass: '#d4a84f',
    brassDk: '#8a6a22',
    brassLt: '#f0d089',
    bone: '#efe3c6',
    boneDk: '#b9ad94',
    red: '#b04a3c',
    redDk: '#6a1f1a',
    green: '#7ba86a'
  };

  /* 2x Retina GBA pixel density: every logical pixel maps to a 2x2 backing-pixel block while
     all game logic keeps using the 480-wide / 320-tall logical coordinate space. */
  var DENSITY = 2;
  var V = {
    vw: 480, vh: 320, w: 480, h: 320,
    mobile: false, portrait: false, landscape: false,
    zoom: 1, scaleX: 1, scaleY: 1, density: DENSITY
  };

  function readSafePx() {
    var o = { top: 0, right: 0, bottom: 0, left: 0 };
    try {
      if (typeof getComputedStyle !== 'function' || !document.documentElement) return o;
      var cs = getComputedStyle(document.documentElement);
      var keys = [['top', '--safeT'], ['right', '--safeR'], ['bottom', '--safeB'], ['left', '--safeL']];
      for (var i = 0; i < keys.length; i++) {
        var v = parseFloat(cs.getPropertyValue(keys[i][1]));
        if (isFinite(v) && v > 0) o[keys[i][0]] = v;
      }
    } catch (e) { }
    return o;
  }

  /* Classify the live window. Desktop keeps the historical 480x320 GBA
   * presentation; phones get a proportional buffer that fills the glass. */
  function measure() {
    var fullW = Math.max(1, window.innerWidth || 480);
    var fullH = Math.max(1, window.innerHeight || 320);
    var raw = readSafePx();
    try {
      /* the stage's used top is the resolved safe-area offset, even if env() stays opaque in JS */
      var stageEl = document.getElementById('stage');
      if (stageEl && typeof getComputedStyle === 'function') {
        var stTop = parseFloat(getComputedStyle(stageEl).top);
        if (isFinite(stTop) && stTop > raw.top) raw.top = stTop;
      }
    } catch (e) { }
    /* the shell starts below the top safe area (CSS), so the playable glass is shorter */
    var topCss = Math.min(raw.top, fullH - 1);
    var vw = fullW;
    var vh = Math.max(1, fullH - topCss);
    var portrait = vw <= 540 && vh > vw * 1.15;
    var landscape = !portrait && vh <= 500 && vw >= 600 && vw / vh >= 1.45;
    V.vw = vw; V.vh = vh;
    V.mobile = portrait || landscape;
    V.portrait = portrait; V.landscape = landscape;
    if (portrait) {
      V.w = 480;
      V.h = Math.max(640, Math.round(480 * vh / vw));
      V.zoom = 1.35;
    } else if (landscape) {
      V.h = 320;
      V.w = Math.max(480, Math.round(320 * vw / vh));
      V.zoom = 1;
    } else {
      V.w = 480; V.h = 320; V.zoom = 1;
    }
    V.scaleX = V.vw / V.w;
    V.scaleY = V.vh / V.h;
    /* side and bottom insets stay in buffer units; the top inset is already applied by #stage */
    V.safeCss = raw;
    V.safe = {
      top: 0,
      right: Math.ceil(raw.right / Math.max(0.01, V.scaleX)),
      bottom: Math.ceil(raw.bottom / Math.max(0.01, V.scaleY)),
      left: Math.ceil(raw.left / Math.max(0.01, V.scaleX))
    };
    /* mirror onto the public surface so Viewport.w/h/mobile/... work directly */
    var pub = window.Viewport;
    if (pub) {
      pub.vw = V.vw; pub.vh = V.vh; pub.w = V.w; pub.h = V.h;
      pub.mobile = V.mobile; pub.portrait = V.portrait; pub.landscape = V.landscape;
      pub.zoom = V.zoom; pub.scaleX = V.scaleX; pub.scaleY = V.scaleY; pub.density = DENSITY;
      pub.safe = V.safe; pub.safeCss = V.safeCss;
    }
    return V;
  }
  V.vw = 480; V.vh = 320; V.w = 480; V.h = 320;
  V.mobile = false; V.portrait = false; V.landscape = false; V.zoom = 1;
  V.scaleX = 1; V.scaleY = 1; V.density = DENSITY;
  V.safeCss = { top: 0, right: 0, bottom: 0, left: 0 };
  V.safe = { top: 0, right: 0, bottom: 0, left: 0 };

  /* Centered 480x320 legacy frame inside a wider landscape buffer. */
  function legacyOffset() {
    if (V.landscape) return { x: Math.round((V.w - 480) / 2), y: 0 };
    return { x: 0, y: 0 };
  }

  function setBody() {
    if (!document.body) return;
    var cl = document.body.classList;
    cl.toggle('vp-mobile', V.mobile);
    cl.toggle('vp-portrait', V.portrait);
    cl.toggle('vp-landscape', V.landscape);
  }

  /* Shared cast-off HUD plate: ink rim, steel keyline, steel-blue panel, brass corner studs. */
  function box(ctx, x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = PAL.ink; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = PAL.steel; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAL.panel; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PAL.panelTop; ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillStyle = PAL.line; ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillStyle = PAL.brass;
    ctx.fillRect(x + 2, y + 2, 2, 2); ctx.fillRect(x + w - 4, y + 2, 2, 2);
    ctx.fillRect(x + 2, y + h - 4, 2, 2); ctx.fillRect(x + w - 4, y + h - 4, 2, 2);
  }

  function divider(ctx, x, y, w, col) {
    ctx.fillStyle = col || PAL.line;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 1);
  }

  function bar(ctx, x, y, w, h, frac, col) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = PAL.ink; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = PAL.line; ctx.fillRect(x, y, w, h);
    var fw = Math.max(0, Math.min(1, frac || 0)) * w;
    if (fw > 0.5) {
      ctx.fillStyle = col || PAL.brass;
      ctx.fillRect(x, y, Math.round(fw), h);
      ctx.fillStyle = PAL.brassLt;
      ctx.fillRect(x, y, Math.round(fw), 1);
    }
  }

  /* Truncate a label to a character budget so 2x portrait type never leaves its plate. */
  function clipText(s, maxChars) {
    s = String(s === undefined || s === null ? '' : s).toUpperCase();
    if (maxChars && s.length > maxChars) return s.slice(0, Math.max(0, maxChars - 1)) + '.';
    return s;
  }

  /* True on phones/tablets (no hover, coarse pointer) or whenever the phone layout is active.
     Desktop keyboard players keep their [A]/[B] wording. */
  var coarse = null;
  function isTouch() {
    if (V.mobile) return true;
    if (coarse === null) {
      try { coarse = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches); } catch (e) { coarse = false; }
    }
    return coarse;
  }
  /* Keyboard-wording on desktop, touch-wording on phones. hint('[A] OPEN', 'TAP TO OPEN');
     with no touch text the [A]/[B]/[<]/[>] key tokens are simply dropped; '' hides the line. */
  function hint(kb, touch) {
    if (!isTouch()) return kb;
    if (touch !== undefined) return touch;
    return String(kb).replace(/\[[A-Z<>!]{1,2}\]\s*/g, '').replace(/\s{2,}/g, '  ').replace(/^\s+|\s+$/g, '');
  }
  /* Fit a label into maxPx of bitmap-font width: whole if it fits, else cut at a word and end in '..'.
     Never overprints and never leaves a dangling half word. */
  function fitText(s, maxPx, scale) {
    s = String(s === undefined || s === null ? '' : s).toUpperCase();
    var tw = function (t) { return window.Art && Art.textWidth ? Art.textWidth(t, scale || 1) : t.length * 6 * (scale || 1); };
    if (tw(s) <= maxPx) return s;
    var words = s.split(' '), out = '';
    for (var i = 0; i < words.length; i++) {
      var t = out ? out + ' ' + words[i] : words[i];
      if (tw(t + '..') > maxPx) break;
      out = t;
    }
    if (!out) { out = s; while (out.length > 1 && tw(out + '..') > maxPx) out = out.slice(0, -1); }
    return out + '..';
  }

  function wrap(s, maxChars) {
    if (window.Art && Art.wrap) return Art.wrap(String(s || ''), maxChars);
    var words = String(s || '').split(' '), out = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (t.length > maxChars && cur) { out.push(cur); cur = words[i]; }
      else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* HUD text with explicit palette token mapping (legacy names collapse to the new palette). */
  function color(c) {
    return ({
      gold: 'brass', white: 'bone', teal: 'steel', grey: 'steel', brown: 'steel',
      green: 'green', red: 'red', dark: 'dark', ink: 'dark'
    })[c] || c || 'bone';
  }

  function text(ctx, s, x, y, o) {
    if (!window.Art) return 0;
    o = o || {};
    var opt = { color: color(o.color), align: o.align, shadow: o.shadow === undefined ? 'dark' : o.shadow };
    if (o.scale) opt.scale = o.scale;
    return Art.text(ctx, s, x, y, opt);
  }

  window.Viewport = {
    PAL: PAL, V: V, DENSITY: DENSITY,
    measure: measure, setBody: setBody, legacyOffset: legacyOffset,
    box: box, divider: divider, bar: bar, clipText: clipText, fitText: fitText, hint: hint, isTouch: isTouch, wrap: wrap, color: color, text: text,
    portrait: function () { return V.portrait; },
    landscape: function () { return V.landscape; },
    mobile: function () { return V.mobile; }
  };
})();
