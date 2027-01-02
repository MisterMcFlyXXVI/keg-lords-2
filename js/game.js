/* Keg Lords — game loop, sailing, digging, trading, input, saves */
(function () {
  'use strict';

  var W = 480, H = 320, SAVE_KEY = 'keg_lords.save.v2';
  /* 2x Retina backing density: canvas backing is logical size x DENSITY, drawing stays logical. */
  var DENSITY = (window.Viewport && Viewport.DENSITY) || 2;
  var canvas, ctx;
  function VW() { return window.Viewport ? Viewport.w : W; }
  function VH() { return window.Viewport ? Viewport.h : H; }
  function vpMobile() { return !!(window.Viewport && Viewport.mobile); }
  var VALUE = [150, 350, 750, 1500];
  var REP = [30, 60, 120, 240];
  var TIER_NAME = ['CASTAWAY\'S', 'SEAFARER\'S', 'MARAUDER\'S', 'CAPTAIN\'S'];

  var G = {
    state: 'title', time: 0, mode: 'sail', hasSave: false,
    gold: 0, hoard: 0, rep: 0,
    upgrades: { speed: 0, turn: 0, shovel: 0, spy: false, livery: 0, hull: 0, cannon: 0, cutlass: 0 },
    shopCat: 0, shopSel: 0, shopScroll: 0, tally: null,
    deckConcertina: 0, deckHold: false, voyageTick: 0, sosBlink: 0, stageWas: false,
    maps: [], mapTab: 0, shopIndex: 0,
    sloop: { x: 1620, y: 3990, angle: -1.6, speed: 0, sail: 0, chests: [] },
    player: { x: 1564, y: 3930, dir: 'down', frame: 0, anim: 0, walking: false },
    carry: null, groundChest: null,
    dialog: null, prompt: '', toasts: [],
    digStrikes: 0, digCooldown: 0, digAnim: 0,
    cam: { x: 1620, y: 3990 }, shake: 0, camZoomFx: null,
    spyView: false, music: true, usedBottles: {}, gifts: {}, vaults: {}, home: false, purse: false,
    hotspots: [], titleSel: 0, titleRows: [], currentIsland: null, targetName: '', region: '', sloopRegion: '',
    atmoW: [0.25, 0.25, 0.25, 0.25, 0], weather: [], burnCd: 0, geyserCd: 0, burnFlash: 0, lastSafe: null,
    stepAcc: 0, wakeAcc: 0, saveTimer: 0, bobTime: 0,
    wind: 0.7, windTarget: 0.7, windTurnT: 14, windRel: 'crosswind', windInto: 1, headwind: false,
    tailwind: false, slipstream: false, headcurrent: false, shoalAhead: false, shoalWarnCd: 0, hullWear: 0, scrapeCd: 0,
    chartView: null, chartRect: null, chartMap: null, mapSel: null, mapPopup: null, nextTap: null,
    sailZoom: 1
  };
  /* G.gold / G.hoard used to be caches that went stale; they are now live views of the Crew wallets */
  ['gold', 'hoard'].forEach(function (k) {
    Object.defineProperty(G, k, {
      enumerable: true, configurable: true,
      get: function () { return window.Crew ? (k === 'gold' ? Crew.personal() : Crew.hoard()) : 0; },
      set: function () { /* wallets only change through Crew */ }
    });
  });
  var ATMO_TINT = [
    [255, 250, 220, 0.06], [180, 235, 190, 0.08],
    [25, 35, 48, 0.28], [65, 22, 12, 0.26], [190, 225, 255, 0.10]
  ];
  function chestName(c) { if (c.curse && window.Extras) return Extras.curseName(c.curse); return (c.ashen ? 'ASHEN ' : '') + TIER_NAME[c.tier] + ' CHEST'; }
  function chestGold(c) { return Math.round(VALUE[c.tier] * (c.ashen ? 1.5 : 1) * (c.curse ? 3 : 1)); }

  var keys = {}, dirs = { up: false, down: false, left: false, right: false };
  var audioReady = false;

  /* ---------------- helpers ---------------- */
  function rng(a) { return Math.random() * (a || 1); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function dist(a, b, c, d) { return Math.hypot(a - c, b - d); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function castoffNow() { return !!(window.Intro && Intro.castoffActive && Intro.castoffActive()); }
  function cutsceneNow() { return !!(window.Intro && Intro.cutsceneActive && Intro.cutsceneActive()); }
  function modalOpen() {
    try {
      if (window.Account && Account.isOpen && Account.isOpen()) return true;
      var um = document.getElementById('updModal');
      if (um && um.classList && (um.classList.contains('on') || um.getAttribute('aria-hidden') === 'false')) return true;
      var pm = document.getElementById('piratemodal');
      if (pm && pm.classList && pm.classList.contains('on')) return true;
    } catch (e) { }
    return false;
  }
  function clearInput() {
    keys = {};
    dirs.up = false; dirs.down = false; dirs.left = false; dirs.right = false;
    G.aHeld = false; G.deckHold = false;
    chartPtrs = {}; chartMoved = false; chartPinch = null;
    sailPtrs = {}; sailPinch = null; sailTap = null;
    ['BossArena', 'Dungeon', 'IslandDiorama'].forEach(function (n) { try { if (window[n] && window[n].releaseInput) window[n].releaseInput(); } catch (e) { } });
    try {
      Array.prototype.forEach.call(document.querySelectorAll('.dbtn.on, #btnA.on, #btnB.on'), function (b) { b.classList.remove('on'); });
    } catch (e) { }
    try { if (window.Extras && Extras.releaseA) Extras.releaseA(); } catch (e) { }
    try { if (G.state === 'stage' && window.Stages) { Stages.release('left'); Stages.release('right'); } } catch (e) { }
    try { if (G.state === 'battle' && window.Battle && Battle.pressBUp) Battle.pressBUp(); } catch (e) { }
    try { if (window.Minigame && Minigame.cancelPress) Minigame.cancelPress(); } catch (e) { }
  }

  function findWaterNear(x, y) {
    for (var r = 0; r < 900; r += 12) {
      for (var i = 0; i < 24; i++) {
        var a = i / 24 * Math.PI * 2;
        var nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (!World.blocked(nx, ny, true)) return { x: nx, y: ny };
      }
    }
    return { x: x, y: y };
  }

  function addToast(text, color) {
    G.toasts.push({ text: text, age: 0, color: color || 'white' });
    if (G.toasts.length > 4) G.toasts.shift();
  }

  function say(name, portrait, lines) {
    G.dialog = { name: name, portrait: portrait || null, lines: lines, idx: 0, chars: 0 };
    G.state = 'dialog';
    Chiptune.sfx('talk');
  }

  /* ---------------- map creation ---------------- */
  function newMap(islandId, tier) {
    var pool = World.treasures.filter(function (t) { return t.island === islandId; });
    if (!pool.length) return null;
    var used = {};
    G.maps.forEach(function (m) { used[m.spotId] = true; });
    var free = pool.filter(function (t) { return !used[t.id]; });
    var spot = (free.length ? free : pool)[Math.floor(Math.random() * (free.length ? free.length : pool.length))];
    var is = World.islandById(islandId);
    var m = {
      id: 'm' + Date.now() + Math.floor(Math.random() * 999),
      spotId: spot.id, island: islandId,
      islandName: is ? is.name : 'UNCHARTED',
      label: is ? is.label : '?-?',
      x: spot.x, y: spot.y, tier: tier,
      found: false, dug: false, strikes: 0, canvas: null
    };
    if (window.UI) UI.bakeMap(m);
    return m;
  }

  function randomTier() {
    var r = Math.random();
    if (r < 0.42) return 0;
    if (r < 0.72) return 1;
    if (r < 0.91) return 2;
    return 3;
  }

  function randomMap() {
    var list = World.islands.filter(function (i) { return !i.decor && i.id !== 'plunder' && i.id !== 'spire'; });
    var is = list[Math.floor(Math.random() * list.length)];
    return newMap(is.id, randomTier());
  }

  function giveMap(m, source) {
    if (!m) return;
    G.maps.push(m);
    addToast('NEW TREASURE MAP: ' + m.islandName, 'gold');
    Chiptune.sfx('map');
    save();
  }

  /* ---------------- save / load ---------------- */
  function save() {
    if (G.state === 'title') return;
    try {
      var data = {
        v: 2, savedAt: Date.now(), gold: G.gold, rep: G.rep, upgrades: G.upgrades, music: G.music, hullWear: G.hullWear || 0,
        sloop: { x: G.sloop.x, y: G.sloop.y, angle: G.sloop.angle, sail: G.sloop.sail,
          chests: G.sloop.chests.map(function (c) { return { tier: c.tier, ashen: !!c.ashen, curse: c.curse || null }; }) },
        player: { x: G.player.x, y: G.player.y, dir: G.player.dir },
        mode: G.mode, carry: G.carry ? { tier: G.carry.tier, ashen: !!G.carry.ashen, curse: G.carry.curse || null, calm: G.carry.calm || 0, heat: G.carry.heat || 0 } : null,
        groundChest: G.groundChest ? { x: G.groundChest.x, y: G.groundChest.y, tier: G.groundChest.tier, ashen: !!G.groundChest.ashen, curse: G.groundChest.curse || null } : null,
        usedBottles: G.usedBottles, gifts: G.gifts, vaults: G.vaults, home: G.home, purse: G.purse, spy: G.spyView,
        maps: G.maps.map(function (m) {
          return { id: m.id, spotId: m.spotId, island: m.island, islandName: m.islandName, label: m.label, x: m.x, y: m.y, tier: m.tier, found: m.found, dug: m.dug, strikes: m.strikes };
        })
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      if (window.Crew) Crew.save();
      G.hasSave = true;
      if (window.Account) Account.touch();
    } catch (e) { }
  }

  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d || d.v !== 2) return false;
      G.rep = d.rep || 0;
      G.upgrades = d.upgrades || G.upgrades;
      G.upgrades.hull = G.upgrades.hull || 0;
      G.upgrades.cannon = G.upgrades.cannon || 0;
      G.upgrades.cutlass = G.upgrades.cutlass || 0;
      if (d.music !== undefined) G.music = d.music;
      G.hullWear = Math.max(0, Math.min(100, Math.round(Number(d.hullWear) || 0)));
      d.sloop = d.sloop || {}; d.player = d.player || {};
      if (typeof d.sloop.x !== 'number' || typeof d.sloop.y !== 'number') return false;
      G.sloop.x = d.sloop.x; G.sloop.y = d.sloop.y; G.sloop.angle = d.sloop.angle;
      G.sloop.sail = d.sloop.sail || 0;
      G.sloop.chests = (d.sloop.chests || []).map(function (c) {
        return typeof c === 'number' ? { tier: c, ashen: false } : { tier: c.tier, ashen: !!c.ashen, curse: c.curse || null };
      });
      G.player.x = d.player.x || G.player.x; G.player.y = d.player.y || G.player.y; G.player.dir = d.player.dir || 'down';
      /* island walking is retired: every save resumes on deck */
      G.mode = 'sail';
      G.carry = d.carry === null || d.carry === undefined ? null
        : typeof d.carry === 'number' ? { tier: d.carry, ashen: false }
          : { tier: d.carry.tier, ashen: !!d.carry.ashen, curse: d.carry.curse || null, calm: d.carry.calm || 0, heat: d.carry.heat || 0 };
      G.groundChest = d.groundChest ? {
        x: d.groundChest.x, y: d.groundChest.y, tier: d.groundChest.tier, ashen: !!d.groundChest.ashen, curse: d.groundChest.curse || null
      } : null;
      G.usedBottles = d.usedBottles || {}; G.gifts = d.gifts || {};
      G.vaults = d.vaults || {}; G.home = !!d.home; G.purse = !!d.purse;
      G.spyView = !!d.spy;
      G.maps = (d.maps || []).map(function (m) {
        m.canvas = null;
        try { if (window.UI) UI.bakeMap(m); } catch (e) { }
        return m;
      });
      try { Art.bakeSloop(G.upgrades.livery || 0, window.Cosmetics ? Cosmetics.shipSpec() : null); } catch (e) { }
      G.hasSave = true;
      G.savedAt = Number(d.savedAt) || 0;
      /* a voyage that finished while the app was closed already moved the ship; the older game save must not undo it */
      try { G.arrivedWhileAway = !!(window.Expedition && Expedition.reconcile && Expedition.reconcile(G.savedAt)); } catch (e) { }
      return true;
    } catch (e) { return false; }
  }

  /* New Voyage resets the local RUN only (sloop, maps, cargo, voyage). Crew Hoard, tavern tier,
     cosmetics and the shared logbook belong to the crew / account and are never wiped here.
     A pirate bound to an account also keeps the synced wallet (gold, ship upgrades, faction XP). */
  function newGame() {
    var bound = !!(window.Cloud && Cloud.signedIn());
    if (!bound) {
      G.rep = 0;
      G.upgrades = { speed: 0, turn: 0, shovel: 0, spy: false, livery: 0, hull: 0, cannon: 0, cutlass: 0 };
      if (window.Crew) Crew.S.personal = 0;
    }
    if (window.Crew) { if (Crew.clearVoyageMirror) Crew.clearVoyageMirror(); Crew.S.voyage = null; Crew.S.boarding = null; Crew.save(); }
    G.maps = []; G.mapTab = 0; G.mapSel = null; G.mapPopup = null; G.chartView = null; G._chartMotion = null; G.carry = null; G.groundChest = null;
    G.usedBottles = {}; G.gifts = {}; G.vaults = {}; G.home = false; G.purse = false; G.spyView = false;
    G.sloop.chests = []; G.sloop.sail = 0; G.sloop.speed = 0;
    var sp = findWaterNear(World.spawn.x, World.spawn.y);
    G.sloop.x = sp.x; G.sloop.y = sp.y; G.sloop.angle = World.spawn.angle;
    var wk = World.findWalkable(World.spawn.walk.x, World.spawn.walk.y, 80);
    G.player.x = wk.x; G.player.y = wk.y;
    G.mode = 'sail';
    G.cam.x = G.sloop.x; G.cam.y = G.sloop.y; G.camLock = null;
    Art.bakeSloop(G.upgrades.livery || 0, window.Cosmetics ? Cosmetics.shipSpec() : null);
    var m1 = randomMap();
    if (m1) G.maps.push(m1);
    var m2 = randomMap();
    if (m2 && (!m1 || m2.spotId !== m1.spotId)) G.maps.push(m2);
    G.state = 'play';
    G.tally = null;
    if (window.Arc) Arc.begin();
    save();
    addToast('ANCHOR AND SAIL, CAPTAIN!', 'gold');
  }

  /* ---------------- input ---------------- */
  function bindInput() {
    function setKey(code, v) {
      keys[code] = v;
    }
    window.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
      if (modalOpen()) return;
      if (e.repeat) { if (['KeyM', 'Escape'].indexOf(e.code) >= 0) e.preventDefault(); return; }
      /* 5-beat intro cutscene: A / Enter / Space advance, B / X / Esc skip, arrows stay inert */
      if (cutsceneNow()) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].indexOf(e.code) >= 0) e.preventDefault();
        ensureAudio();
        if (e.code === 'KeyZ' || e.code === 'KeyA' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') Intro.advanceCut();
        else if (e.code === 'KeyX' || e.code === 'KeyB' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Escape') Intro.skipCut();
        return;
      }
      if (castoffNow()) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].indexOf(e.code) >= 0) e.preventDefault();
        if (e.code === 'Enter' || e.code === 'KeyZ' || e.code === 'Space' || e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          ensureAudio();
          if (window.Intro && Intro.skipCastoff) Intro.skipCastoff();
        }
        return;
      }
      setKey(e.code, true);
      if (e.code === 'KeyZ' || e.code === 'Space') G.aHeld = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
      /* the title menu and the pirate carousel take the arrows first, so a keyboard player
         never falls through to the world movement keys while a menu is open */
      var navKey = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down' }[e.code];
      if (navKey && (G.state === 'title' || G.state === 'pirates')) { e.preventDefault(); navMenu(navKey); return; }
      if (e.code === 'KeyF' && G.state === 'play') { openFishing(); }
      else if (G.state === 'extra' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].indexOf(e.code) >= 0) {
        Extras.nav({ ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code]);
      }
      else if (G.state === 'deck' && e.code === 'ArrowDown') { Extras.open('galley'); }
      else if (e.code === 'KeyZ' || e.code === 'Space') { pressA(); }
      else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { pressB(); }
      else if (e.code === 'KeyM') { toggleMap(); }
      else if (e.code === 'Escape') { closeOverlay(); }
      else if (G.state === 'battle') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') Battle.move('left');
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') Battle.move('right');
        else if (e.code === 'ArrowUp' || e.code === 'KeyW') Battle.move('up');
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') Battle.move('down');
      } else if (G.state === 'stage') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') Stages.move('left');
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') Stages.move('right');
      } else if (e.code === 'ArrowLeft' && (G.state === 'map') && !G.mapPopup) { G.mapTab = Math.max(0, G.mapTab - 1); Chiptune.sfx('ui'); }
      else if (e.code === 'ArrowRight' && (G.state === 'map') && !G.mapPopup) { G.mapTab = Math.min(G.maps.length + 2, G.mapTab + 1); Chiptune.sfx('ui'); }
    }, { passive: false });
    window.addEventListener('keyup', function (e) {
      setKey(e.code, false);
      if (e.code === 'KeyZ' || e.code === 'Space') { G.aHeld = false; if (G.state === 'extra') Extras.releaseA(); }
      if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (G.state === 'battle') Battle.pressBUp();
        if (G.state === 'deck') G.deckHold = false;
      }
      if (G.state === 'stage') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') Stages.release('left');
        if (e.code === 'ArrowRight' || e.code === 'KeyD') Stages.release('right');
      }
    });

    /* d-pad: menus get the press as a cursor move, the world gets it as a held direction */
    Array.prototype.forEach.call(document.querySelectorAll('.dbtn'), function (btn) {
      var dir = btn.getAttribute('data-dir');
      function down(e) {
        e.preventDefault(); if (modalOpen() || castoffNow() || cutsceneNow()) return; ensureAudio(); btn.classList.add('on');
        if (navMenu(dir)) return;
        dirs[dir] = true;
        if (G.state === 'battle') Battle.move(dir);
        else if (G.state === 'extra') Extras.nav(dir);
        else if (G.state === 'deck' && dir === 'down') Extras.open('galley');
        else if (G.state === 'stage' && (dir === 'left' || dir === 'right')) Stages.move(dir);
      }
      function up(e) {
        e.preventDefault(); dirs[dir] = false; btn.classList.remove('on');
        if (G.state === 'stage' && (dir === 'left' || dir === 'right')) Stages.release(dir);
      }
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    var ba = document.getElementById('btnA'), bb = document.getElementById('btnB');
    ba.addEventListener('pointerdown', function (e) { e.preventDefault(); if (modalOpen()) return; ba.classList.add('on'); G.aHeld = true; ensureAudio(); pressA(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { ba.addEventListener(ev, function () { ba.classList.remove('on'); G.aHeld = false; if (G.state === 'extra') Extras.releaseA(); }); });
    bb.addEventListener('pointerdown', function (e) { e.preventDefault(); if (modalOpen()) return; bb.classList.add('on'); ensureAudio(); pressB(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { bb.addEventListener(ev, function () { bb.classList.remove('on'); }); });
    document.getElementById('btnMap').addEventListener('click', function (e) { e.preventDefault(); if (modalOpen() || castoffNow() || cutsceneNow()) return; ensureAudio(); toggleMap(); });
    document.getElementById('btnMusic').addEventListener('click', function (e) {
      e.preventDefault(); if (modalOpen() || castoffNow() || cutsceneNow()) return; ensureAudio();
      G.music = !G.music;
      Chiptune.setMusic(G.music);
      document.getElementById('musicLabel').textContent = G.music ? 'MUSIC' : 'MUTED';
      save();
    });
    document.getElementById('btnSpy').addEventListener('click', function (e) {
      e.preventDefault(); if (modalOpen() || castoffNow() || cutsceneNow()) return;
      if (!G.upgrades.spy) { addToast('BUY A SPYGLASS AT THE SHIPWRIGHT', 'red'); return; }
      G.spyView = !G.spyView;
      Chiptune.sfx('ui');
    });
    document.getElementById('btnSpy').classList.add('hidden');
    var moreBtn = document.getElementById('btnMore');
    if (moreBtn) moreBtn.addEventListener('click', function (e) {
      e.preventDefault(); if (modalOpen() || castoffNow() || cutsceneNow()) return;
      ensureAudio();
      if (G.state === 'play' && G.mode === 'sail' && window.Extras && Extras.open) Extras.open('actions');
    });

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (modalOpen()) return;
      ensureAudio();
      var p = chartPointerPos(e);
      if (chartPointerDown(e, p)) return;
      if (sailPointerDown(e, p)) return;
      handleTap(p.x, p.y);
    });
    window.addEventListener('pointermove', function (e) { chartPointerMove(e); sailPointerMove(e); }, { passive: false });
    window.addEventListener('pointerup', function (e) { chartPointerUp(e); sailPointerUp(e, false); });
    window.addEventListener('pointercancel', function (e) { chartPointerUp(e); sailPointerUp(e, true); });
    canvas.addEventListener('wheel', function (e) {
      if (G.state === 'play' && G.mode === 'sail' && !modalOpen() && !castoffNow() && !cutsceneNow()) {
        e.preventDefault();
        var sf = Math.max(0.8, Math.min(1.25, Math.pow(1.0016, -e.deltaY)));
        if (window.Expedition && Expedition.zoomBy) Expedition.zoomBy(sf);
        return;
      }
      if (G.state !== 'map' || G.mapTab !== 0 || G.mapPopup) return;
      var r = chartRectNow(); if (!r) return;
      var p = chartPointerPos(e);
      if (p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return;
      e.preventDefault();
      var factor = Math.max(0.8, Math.min(1.25, Math.pow(1.0016, -e.deltaY)));
      if (window.UI && UI.chartZoomStep) UI.chartZoomStep(G, factor, p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('blur', clearInput);
    /* iOS suspends WebAudio when Safari is backgrounded: park the scheduler and clear held
       inputs, then wake audio and catch up the voyage when the player comes back. */
    window.addEventListener('pageshow', function (e) { if (e.persisted && audioReady) { try { Chiptune.resume(); } catch (er) { } } });
    window.addEventListener('pagehide', function () { clearInput(); save(); if (window.Crew) Crew.save(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearInput();
        save();
        try { Chiptune.pause(); } catch (e) { }
        if (window.Crew) Crew.save();
        return;
      }
      if (audioReady) { try { Chiptune.resume(); } catch (e) { } }
      if (window.Crew) Crew.tickVoyage();
      if (window.Expedition) Expedition.tick(0);
      save();
      if (window.Crew) Crew.save();
    });
  }

  function ensureAudio() {
    /* init is idempotent; retry it on every gesture so a context that failed before the
       first trusted tap (iOS Safari can refuse the first one) still unlocks later. */
    try { Chiptune.init(); } catch (e) { }
    try { Chiptune.unlock(); } catch (e) { }
    if (!audioReady) {
      audioReady = true;
      var ml = document.getElementById('musicLabel');
      if (ml) ml.textContent = G.music ? 'MUSIC' : 'MUTED';
    }
    /* a context that only started on the second gesture still gets its soundtrack */
    if (G.music && !Chiptune.musicOn()) Chiptune.setMusic(true);
  }

  /* Small drawn hotspots (map close, hub tabs, guild rows) still own a >=44 CSS px
     touch target: an exact hit wins, otherwise the nearest expanded box takes the tap. */
  function minTapUnits() {
    var r = canvas.getBoundingClientRect();
    var s = r && r.width ? r.width / VW() : 1;
    return Math.max(24, Math.min(80, Math.ceil(46 / Math.max(0.2, s))));
  }
  function hotspotAt(list, vx, vy) {
    if (!list || !list.length) return null;
    var need = minTapUnits(), near = null, nearD = 1e9;
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      if (vx >= h.x && vx <= h.x + h.w && vy >= h.y && vy <= h.y + h.h) return h;
      var cx = h.x + h.w / 2, cy = h.y + h.h / 2;
      var w = Math.max(h.w, need), hh = Math.max(h.h, need);
      if (vx >= cx - w / 2 && vx <= cx + w / 2 && vy >= cy - hh / 2 && vy <= cy + hh / 2) {
        var d = (vx - cx) * (vx - cx) + (vy - cy) * (vy - cy);
        if (d < nearD) { nearD = d; near = h; }
      }
    }
    return near;
  }

  /* ---------------- Sea Chart pointer pan / pinch / tap ---------------- */
  var chartPtrs = {}, chartMoved = false, chartPinch = null;
  function chartPointerPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / Math.max(1, r.width) * VW(), y: (e.clientY - r.top) / Math.max(1, r.height) * VH() };
  }
  function chartRectNow() {
    if (G.state !== 'map' || G.mapTab !== 0 || !G.chartRect || !G.chartRect.w) return null;
    return G.chartRect;
  }
  function chartPointerDown(e, p) {
    if (G.mapPopup) return false;
    var r = chartRectNow(); if (!r) return false;
    if (p.x < r.x || p.x > r.x + r.w || p.y < r.y || p.y > r.y + r.h) return false;
    chartPtrs[e.pointerId] = { x: p.x, y: p.y, ox: p.x, oy: p.y };
    var ids = Object.keys(chartPtrs);
    if (ids.length === 1) { chartMoved = false; chartPinch = null; }
    else if (ids.length === 2) {
      var a = chartPtrs[ids[0]], b = chartPtrs[ids[1]];
      chartPinch = { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom: (G.chartView && G.chartView.zoom) || 1 };
      chartMoved = true;
    }
    return true;
  }
  function chartPointerMove(e) {
    if (G.mapPopup || !chartPtrs[e.pointerId] || !chartRectNow()) return;
    var p = chartPointerPos(e), prev = chartPtrs[e.pointerId];
    var dx = p.x - prev.x, dy = p.y - prev.y;
    chartPtrs[e.pointerId].x = p.x; chartPtrs[e.pointerId].y = p.y;
    var ids = Object.keys(chartPtrs);
    if (ids.length >= 2) {
      var a = chartPtrs[ids[0]], b = chartPtrs[ids[1]];
      if (!chartPinch) chartPinch = { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom: (G.chartView && G.chartView.zoom) || 1 };
      var d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
      var z = Math.max(1, Math.min(3.6, chartPinch.zoom * d / chartPinch.d));
      if (window.UI && UI.chartZoomStep) UI.chartZoomStep(G, z / ((G.chartView && G.chartView.zoom) || 1), (a.x + b.x) / 2, (a.y + b.y) / 2);
      chartMoved = true;
      e.preventDefault();
      return;
    }
    if (ids.length === 1) {
      if (!chartMoved && Math.hypot(p.x - prev.ox, p.y - prev.oy) < 3) return;
      chartMoved = true;
      if (window.UI && UI.chartPanBy) UI.chartPanBy(G, dx, dy);
      e.preventDefault();
    }
  }
  function chartPointerUp(e) {
    if (!chartPtrs[e.pointerId]) return;
    var p = chartPointerPos(e);
    delete chartPtrs[e.pointerId];
    var ids = Object.keys(chartPtrs);
    if (!ids.length) {
      var moved = chartMoved; chartMoved = false; chartPinch = null;
      if (!moved && G.state === 'map' && G.mapTab === 0) {
        /* chart buttons and the sloop marker use exact rects (no 46px expansion eating island taps) */
        var h0 = null;
        for (var hi = 0; hi < (G.hotspots || []).length; hi++) {
          var hh = G.hotspots[hi];
          if (p.x >= hh.x && p.x <= hh.x + hh.w && p.y >= hh.y && p.y <= hh.y + hh.h) { h0 = hh; break; }
        }
        if (h0 && (h0.chartBtn || h0.act === 'deck')) { handleTap(p.x, p.y); return; }
        if (window.UI && UI.chartTap) UI.chartTap(p.x, p.y, G);
      }
    } else if (ids.length === 1) chartPinch = null;
  }

  /* ---------------- sailing pinch zoom and deferred tap ---------------- */
  var sailPtrs = {}, sailPinch = null, sailTap = null;
  function sailInput() {
    return G.state === 'play' && G.mode === 'sail' && !modalOpen() && !castoffNow() && !cutsceneNow();
  }
  function sailPointerDown(e, p) {
    if (!sailInput()) return false;
    if (typeof G.sailZoom !== 'number') G.sailZoom = 1;
    sailPtrs[e.pointerId] = { x: p.x, y: p.y, ox: p.x, oy: p.y };
    var ids = Object.keys(sailPtrs);
    if (ids.length === 1) { sailTap = { id: e.pointerId, x: p.x, y: p.y, ox: p.x, oy: p.y, moved: false }; sailPinch = null; }
    else if (ids.length === 2) {
      var a = sailPtrs[ids[0]], b = sailPtrs[ids[1]];
      sailPinch = { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom: G.sailZoom || 1 };
      if (sailTap) sailTap.moved = true;
    }
    return true;
  }
  function sailPointerMove(e) {
    if (!sailPtrs[e.pointerId]) return;
    var p = chartPointerPos(e), prev = sailPtrs[e.pointerId];
    sailPtrs[e.pointerId].x = p.x; sailPtrs[e.pointerId].y = p.y;
    var ids = Object.keys(sailPtrs);
    if (ids.length >= 2) {
      var a = sailPtrs[ids[0]], b = sailPtrs[ids[1]];
      if (!sailPinch) sailPinch = { d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom: G.sailZoom || 1 };
      var d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
      var z = Math.max(0.32, Math.min(1.6, sailPinch.zoom * d / sailPinch.d));
      if (window.Expedition && Expedition.setZoom) Expedition.setZoom(z);
      if (sailTap) sailTap.moved = true;
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (sailTap && !sailTap.moved && Math.hypot(p.x - sailTap.ox, p.y - sailTap.oy) > 8) sailTap.moved = true;
  }
  function sailPointerUp(e, cancelled) {
    if (!sailPtrs[e.pointerId]) return;
    delete sailPtrs[e.pointerId];
    var ids = Object.keys(sailPtrs);
    if (!ids.length) {
      var t = sailTap; sailTap = null; sailPinch = null;
      if (t && !cancelled && !t.moved && sailInput()) handleTap(t.x, t.y);
    } else if (ids.length === 1) sailPinch = null;
  }

  function snapWorldCam() {
    if (G.mode === 'sail' && G.sloop && G.cam) { G.cam.x = G.sloop.x; G.cam.y = G.sloop.y; }
  }
  function openChartFocus(islandId, zoom) {
    G.state = 'map'; G.mapTab = 0; G.mapFrom = 'play'; G.chartFollow = false;
    if (window.UI && UI.chartFocus) UI.chartFocus(G, islandId || null, zoom || 1.7);
    Chiptune.sfx('map');
  }
  /* Tapping the NEXT banner: set course directly, or open and focus the destination on the chart. */
  /* Closing the arrival log hands the captain straight to the next lead: one NEXT toast, and no
     second 'while you were away' page stacked on top of the log they just read. */
  function closeVoyageLog() {
    G.state = 'play'; G.logClosedAt = Date.now();
    Chiptune.sfx('ui');
    if (window.Extras && Extras.settleRecap) Extras.settleRecap();
    try {
      var gi = window.UI && UI.nextGoalInfo ? UI.nextGoalInfo(G) : null;
      if (gi && gi.text) addToast('NEXT: ' + gi.text, 'gold');
    } catch (e) { }
  }
  function nextGoalTap() {
    if (modalOpen()) return;
    if (G.state !== 'play' || G.mode !== 'sail' || !G.nextTap) return;
    var t = G.nextTap;
    if (t.act === 'battle') { openBattle(null); return; }
    if (t.act === 'divertresume') { if (window.Expedition && Expedition.resumeCourse) Expedition.resumeCourse(); return; }
    if (t.act === 'deck') { openDeck(); return; }
    if (t.islandId) {
      if (t.act === 'course' && window.Expedition && Expedition.startCourse(t.islandId)) { Chiptune.sfx('ui'); return; }
      openChartFocus(t.islandId, 1.7);
      return;
    }
    G.state = 'map'; G.mapTab = 0; G.mapFrom = 'play'; G.chartFollow = false; Chiptune.sfx('map');
  }

  function handleTap(vx, vy) {
    if (modalOpen()) return;
    if (cutsceneNow()) { Intro.cutTap(vx, vy); return; }
    if (castoffNow()) {
      if (window.Intro && Intro.castoffTap) Intro.castoffTap(vx, vy);
      return;
    }
    /* The diorama owns taps only while its chart is in play. Shops, taverns,
       guild halls, maps and dialogue overlays must receive the normal hotspots. */
    if (G.mode === 'diorama' && G.state === 'play' && window.IslandDiorama) { IslandDiorama.tap(vx, vy); return; }
    if (G.state === 'cinematic') {
      var hc = hotspotAt(G.hotspots, vx, vy);
      if (hc && hc.act === 'deck') { openDeck(); return; }
      if (hc && hc.fn) { hc.fn(); return; }
      if (window.Expedition) Expedition.setCinematic(false);
      return;
    }
    if (G.state === 'voyagelog') { closeVoyageLog(); return; }
    if (G.state === 'title') {
      var ht = hotspotAt(G.hotspots, vx, vy);
      if (!ht) return;
      Chiptune.sfx('ui');
      (G.titleRows || []).forEach(function (r, i) { if (r.act === ht.act) G.titleSel = i; });
      titleAct(ht.act);
      return;
    }
    if (G.state === 'pirates' && window.Pirate) {
      var hp = hotspotAt(G.hotspots, vx, vy);
      if (!hp) return;
      if (hp.fn) hp.fn(vx, vy);
      return;
    }
    if (G.state === 'battle') { Battle.handleTap(vx, vy); return; }
    if (G.state === 'stage') { Stages.handleTap(vx, vy); return; }
    if (G.state === 'extra') { Extras.tap(vx, vy); return; }
    if (G.state === 'dialog') { advanceDialog(); return; }
    if (G.state === 'play' && G.mode === 'sail' && window.Expedition && Expedition.tapPanel && Expedition.tapPanel(vx, vy)) return;
    var h = hotspotAt(G.hotspots, vx, vy);
    if (!h) return;
    if (h.fn) { h.fn(vx, vy); return; }
    switch (h.act) {
      case 'close': closeOverlay(); break;
      case 'voyage': case 'crew': G.state = h.act; Chiptune.sfx('ui'); break;
      case 'tab': G.mapTab = h.index; G.mapSel = null; G.mapPopup = null; Chiptune.sfx('ui'); break;
      case 'cat': G.shopCat = h.index | 0; G.shopSel = 0; G.shopScroll = 0; Chiptune.sfx('ui'); break;
      case 'scroll': {
        var list = Cosmetics.byCat(Screens.CATS ? ['shipwright', 'clothier', 'equipment'][G.shopCat] : 'shipwright');
        G.shopSel = clamp((G.shopSel | 0) + (h.index | 0), 0, list.length - 1);
        Chiptune.sfx('ui');
        break;
      }
      case 'buy': buyItem(h.id); break;
      case 'equip': equipItem(h.id); break;
      case 'account': if (window.Account) Account.open(); break;
      case 'worldcycle': Crew.cycleWorld(); Chiptune.sfx('ui'); break;
      case 'tier': tavernTier(); break;
      case 'kit': tavernKit(h.id); break;
      case 'donate': donate(h.index); break;
      case 'resetcrew': Screens.resetAct(h.index); break;
      case 'rest': tavernRest(); break;
      case 'sign': signVoyage(); break;
      case 'cancelcourse': cancelCourseTap(); break;
      case 'shiplock': Crew.setCourseLock(!Crew.courseLocked()); Chiptune.sfx('ui'); break;
      case 'guestcancel':
        if (!G.cancelArm || Date.now() - G.cancelArm > 4000) { G.cancelArm = Date.now(); addToast('TAP AGAIN TO CANCEL THE COURSE', 'gold'); break; }
        G.cancelArm = 0;
        Crew.guestCancel().then(function () { addToast('COURSE CANCELLED', 'gold'); }, function (e) { addToast(e.message, 'red'); });
        break;
      case 'battle': openBattle(h.owner || null); break;
      case 'battle2': openBattle(h.owner); break;
      case 'stage': openStage(); break;
      case 'deck': openDeck(); break;
      case 'cinematic': if (window.Expedition) Expedition.setCinematic(true); break;
      case 'cinemaoff': if (window.Expedition) Expedition.setCinematic(false); break;
      case 'logclose': closeVoyageLog(); break;
      case 'commendclose': G.state = 'play'; Chiptune.sfx('ui'); break;
      case 'courseAt': if (window.Expedition) { var isl = Expedition.chartIslandAt(vx, vy); if (isl) Expedition.startCourse(isl.id); else addToast('TAP AN ISLAND DOT', 'grey'); } break;
      case 'galley': Extras.open('galley'); break;
      case 'emissary': if (window.Emissary) Emissary.open(); break;
      case 'pick': if (window.Emissary && G.state === 'emissary') Emissary.act({ act: 'pick', index: h.index }); break;
      case 'raise': case 'lower': case 'vance': if (window.Emissary && G.state === 'emissary') Emissary.act({ act: h.act }); break;
      case 'fish': openFishing(); break;
      case 'spy': G.spyView = !G.spyView; G.state = 'play'; Chiptune.sfx('ui'); addToast(G.spyView ? 'SPYGLASS UP' : 'SPYGLASS DOWN', 'teal'); break;
      case 'mapdeck': G.mapFrom = 'deck'; G.deckHold = false; G.state = 'map'; G.mapTab = 0; G.mapPopup = null; G.mapSel = null; if (window.UI && UI.chartStartFollow) UI.chartStartFollow(G); Chiptune.sfx('map'); break;
      case 'commend': G.state = 'play'; if (window.Cmd && Cmd.open) Cmd.open(); break;
      case 'armory': if (window.Armory) Armory.open(); break;
      case 'pack': Extras.openHub(0); break;
      case 'pets': Extras.openHub(4); break;
      case 'stairs': if (Extras.legendUnlocked()) Legend.open(); else { Chiptune.sfx('error'); addToast('ONLY PIRATE LEGENDS KNOW THESE STAIRS', 'grey'); } break;
      case 'shipjoin': case 'shipleave': G.shipAsk = { act: h.act, owner: h.owner }; Chiptune.sfx('ui'); break;
      case 'shipno': G.shipAsk = null; Chiptune.sfx('ui'); break;
      case 'shipyes': confirmShip(); break;
      case 'barrel': if (Screens.deckBarrel(G)) { Chiptune.sfx('pickup'); addToast('SUPPLIES STOWED', 'gold'); } break;
    }
  }

  function toggleMap() {
    if (modalOpen()) return;
    if (castoffNow()) return;
    if (G.state === 'extra') { Extras.back(); return; }
    if (G.state === 'map') {
      var backDeck = G.mapFrom === 'deck' && window.Expedition && Expedition.sailing && Expedition.sailing();
      G.state = backDeck ? 'deck' : 'play';
      G.mapPopup = null; G.mapSel = null; G.mapFrom = null; G.chartFollow = false;
      if (backDeck) { G.deckConcertina = 0; G.deckHold = false; } else snapWorldCam();
    } else if (G.state === 'play' || G.state === 'dialog' || G.state === 'shop' || G.state === 'tavern' || G.state === 'tally' || G.state === 'deck' || G.state === 'voyage' || G.state === 'crew') {
      G.mapFrom = G.state === 'deck' ? 'deck' : 'play';
      G.state = 'map'; G.dialog = null; G.tally = null; G.deckHold = false; G.mapPopup = null; G.mapSel = null;
      if (window.UI && UI.chartStartFollow) UI.chartStartFollow(G);
      Chiptune.sfx('map');
    }
  }
  function closeOverlay() {
    G.shipAsk = null;
    if (modalOpen()) return;
    if (G.state === 'map' && G.mapPopup) { if (window.UI && UI.closeChartPopup) UI.closeChartPopup(G); Chiptune.sfx('ui'); return; }
    if (G.state === 'pirates') { if (window.Pirate) Pirate.back(); return; }
    if (G.state === 'extra') { Extras.back(); return; }
    if (G.state === 'commend') { G.state = 'play'; Chiptune.sfx('ui'); return; }
    if (G.state === 'emissary' && window.Emissary) { Emissary.close(); Chiptune.sfx('ui'); return; }
    if (G.state === 'battle') { return; }
    if (G.state === 'stage') { Stages.abandon(); return; }
    if (G.state === 'map' || G.state === 'shop' || G.state === 'tavern' || G.state === 'tally'
      || G.state === 'deck' || G.state === 'voyage' || G.state === 'crew' || G.state === 'voyagelog') {
      var cameDeck = G.state === 'map' && G.mapFrom === 'deck' && window.Expedition && Expedition.sailing && Expedition.sailing();
      G.state = cameDeck ? 'deck' : 'play';
      G.tally = null; G.deckConcertina = 0; G.deckHold = false; G.mapPopup = null; G.mapSel = null; G.mapFrom = null; G.chartFollow = false;
      if (!cameDeck && G.state === 'play') snapWorldCam();
      Chiptune.sfx('ui');
    } else if (G.state === 'dialog') { G.dialog = null; G.state = 'play'; }
    else if (G.state === 'tavernroom') { G.state = 'play'; Chiptune.sfx('ui'); }
    else if (G.state === 'restore') { G.state = 'tavern'; Chiptune.sfx('ui'); }
  }

  /* the opening menu: the d-pad moves the focus, [A] takes the focused row, a tap does both */
  function titleAct(act) {
    if (act === 'account') { if (window.Account) Account.open(); return; }
    if (act === 'newno') { G.titleConfirm = false; G.titleSel = 0; return; }
    if (act === 'new' && G.hasSave && vpMobile() && !G.titleConfirm) { G.titleConfirm = true; G.titleSel = 1; return; }
    if (act === 'new' || act === 'newyes') { G.titleConfirm = false; if (window.Pirate) Pirate.open(); else newGame(); return; }
    if (act === 'continue') {
      if (load()) {
        G.state = 'play';
        /* resume an active voyage straight into the live sea watch view on phones */
        if (window.Viewport && Viewport.mobile && window.Expedition && Expedition.sailing && Expedition.sailing()
          && !(Expedition.landfallPending && Expedition.landfallPending())) {
          G.state = 'deck'; G.deckConcertina = 0; G.deckHold = false; G.mapFrom = null; G.chartFollow = false;
        }
        /* a voyage that finished while the app was closed: show the Anchor Down log before anything else */
        if (G.arrivedWhileAway && window.Expedition && Expedition.LOG_STATE) { G.arrivedWhileAway = false; G.state = Expedition.LOG_STATE; G.deckConcertina = 0; G.deckHold = false; }
        addToast('WELCOME BACK, CAPTAIN', 'gold');
      } else {
        /* an unreadable game save must never cost the crew voyage that is still sailing */
        var keepV = window.Crew && Crew.S ? Crew.S.voyage : null, keepB = window.Crew && Crew.S ? Crew.S.boarding : null;
        newGame();
        if (keepV && window.Crew) { Crew.S.voyage = keepV; Crew.S.boarding = keepB; Crew.save(); }
      }
    }
  }
  function navMenu(dir) {
    if (G.state === 'title') {
      var rows = G.titleRows || [];
      if (!rows.length) return false;
      var i = clamp(G.titleSel | 0, 0, rows.length - 1);
      if (dir === 'up') i = (i - 1 + rows.length) % rows.length;
      else if (dir === 'down') i = (i + 1) % rows.length;
      else return false;
      if (i !== G.titleSel) { G.titleSel = i; Chiptune.sfx('ui'); }
      return true;
    }
    if (G.state === 'pirates' && window.Pirate) return Pirate.nav(dir);
    if (G.state === 'map' && (dir === 'left' || dir === 'right') && !G.mapPopup) {
      var tab = clamp((G.mapTab | 0) + (dir === 'left' ? -1 : 1), 0, G.maps.length + 2);
      if (tab !== G.mapTab) { G.mapTab = tab; G.mapSel = null; G.mapPopup = null; Chiptune.sfx('ui'); }
      return true;
    }
    return false;
  }

  function pressA() {
    if (modalOpen()) return;
    ensureAudio();
    if (cutsceneNow()) { Intro.advanceCut(); return; }
    if (window.Intro && Intro.castoffActive && Intro.castoffActive()) { Intro.skipCastoff(); return; }
    if (G.state === 'cinematic') { openDeck(); return; }
    if (G.state === 'voyagelog') { closeVoyageLog(); return; }
    if (G.state === 'tavernroom' && window.Restoration) { Restoration.roomA(); return; }
    if (G.state === 'play' && window.Expedition && Expedition.eventPrompt()) { Expedition.engageEvent(); return; }
    if (G.state === 'title') {
      var rows = G.titleRows || [];
      var row = rows[clamp(G.titleSel | 0, 0, Math.max(0, rows.length - 1))];
      Chiptune.sfx('ui');
      titleAct(row ? row.act : 'new');
      return;
    }
    if (G.state === 'pirates') { if (window.Pirate) Pirate.pressA(); return; }
    if (G.state === 'battle') { Battle.pressA(); return; }
    if (G.state === 'stage') { Stages.pressA(); return; }
    if (G.state === 'extra') { Extras.pressA(); return; }
    if (G.state === 'commend') { if (window.Cmd && Cmd.actSelected) Cmd.actSelected(); return; }
    if (G.state === 'tally') { G.state = 'play'; G.tally = null; Chiptune.sfx('ui'); return; }
    if (G.state === 'tavern') { tavernRest(); return; }
    if (G.state === 'deck') {
      if (window.Extras && Extras.deckA()) return;
      if (Screens.deckBarrel(G)) { Chiptune.sfx('pickup'); addToast('SUPPLIES STOWED', 'gold'); }
      return;
    }
    if (G.state === 'voyage' || G.state === 'crew') { closeOverlay(); return; }
    if (G.state === 'dialog') { advanceDialog(); return; }
    if (G.state === 'map') {
      if (G.mapPopup && window.UI && UI.trySailPopup) { UI.trySailPopup(G, G.mapPopup); return; }
      var sos = Crew.sosList();
      if (sos.length && (G.mapTab === G.maps.length + 1 || G.mapTab === G.maps.length + 2)) {
        openBattle(sos[0].mine ? null : sos[0].owner);
        return;
      }
      closeOverlay(); return;
    }
    if (G.state === 'shop') { closeOverlay(); return; }
    if (G.state !== 'play') return;
    if (G.mode === 'diorama' && window.IslandDiorama) { IslandDiorama.pressA(); return; }
    if (window.Expedition && Expedition.panelAction && Expedition.panelAction('a')) return;
    var myVoyage = Crew.voyage();
    if (myVoyage && myVoyage.status === 'under_attack') { openBattle(null); return; }
    doAction();
  }
  /* one helm to a ship: a crewmate takes it when free; the captain waits while a crewmate holds it */
  function helmRefused() {
    if (!window.Helm || G.state !== 'play' || G.mode !== 'sail') return false;
    var why = captainShip() ? Helm.take() : (Helm.holder() ? Helm.holder() + ' HAS THE HELM' : '');
    if (!why) { if (captainShip() && G.sloop.sail === 0) addToast('YOU HAVE THE HELM', 'gold'); return false; }
    Chiptune.sfx('error'); addToast(why, 'grey');
    return true;
  }
  function pressB() {
    if (helmRefused()) return;
    if (modalOpen()) return;
    ensureAudio();
    if (cutsceneNow()) { Intro.skipCut(); return; }
    if (window.Intro && Intro.castoffActive && Intro.castoffActive()) { Intro.skipCastoff(); return; }
    if (G.state === 'cinematic') { if (window.Expedition) Expedition.setCinematic(false); return; }
    if (G.state === 'voyagelog') { closeVoyageLog(); return; }
    if (G.state === 'tavernroom' || G.state === 'restore' || G.state === 'commend' || G.state === 'emissary') { closeOverlay(); return; }
    if (G.state === 'play' && window.Expedition && Expedition.eventPrompt()) { Expedition.passEvent(); return; }
    if (G.state === 'pirates') { if (window.Pirate) Pirate.back(); return; }
    if (G.state === 'battle') { Battle.pressB(); return; }
    if (G.state === 'stage') { Stages.pressB(); return; }
    if (G.state === 'extra') { Extras.pressB(); return; }
    if (G.state === 'deck') { G.deckHold = true; return; }
    if (G.state === 'map' || G.state === 'shop' || G.state === 'tavern' || G.state === 'tally' || G.state === 'voyage' || G.state === 'crew') { closeOverlay(); return; }
    if (G.state === 'dialog') { advanceDialog(); return; }
    if (G.state === 'title') return;
    if (G.state !== 'play') return;
    if (G.mode === 'diorama' && window.IslandDiorama) { IslandDiorama.pressB(); return; }
    if (window.Expedition && Expedition.panelAction && Expedition.panelAction('b')) return;
    /* sails: stopped -> half -> full -> stopped */
    G.sloop.sail = (G.sloop.sail + 1) % 4;
    G.sloop.anchored = false;
    Chiptune.sfx('sail');
    addToast(window.Arc ? Arc.sailName(G.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][G.sloop.sail], 'teal');
    if (G.sloop.sail === 3) addToast('LINE OVER THE STERN: FISH WILL COME', 'gold');
  }

  function advanceDialog() {
    var d = G.dialog;
    if (!d) { G.state = 'play'; return; }
    var full = d.lines[d.idx] || '';
    if (d.chars < full.length) { d.chars = full.length; Chiptune.sfx('ui'); return; }
    d.idx++;
    d.chars = 0;
    if (d.idx >= d.lines.length) {
      G.dialog = null;
      G.state = 'play';
      G.pendingSell = null;
    } else Chiptune.sfx('talk');
  }

  /* ---------------- interactions ---------------- */
  function currentIsland() {
    return World.islandAt(G.sloop.x, G.sloop.y);
  }

  function getAction() {
    if (G.mode === 'diorama') return { type: 'diorama', label: '[A] INSPECT THE LANDMARK' };
    var sfa = window.Extras ? Extras.sailAction() : null;
    if (sfa) return { type: 'field', fa: sfa, label: sfa.label };
    var sh = World.nearestLand(G.sloop.x, G.sloop.y, 150) || World.nearestShore(G.sloop.x, G.sloop.y, 155);
    if (sh) return { type: 'disembark', shore: sh, label: '[A] SURVEY ISLAND (DROP ANCHOR)' };
    return null;
  }

  function disembark(shore) {
    var sp = World.findWalkable(shore.x, shore.y, 80) || shore;
    var isle = World.islandAt(shore.x, shore.y) || (sp ? World.islandAt(sp.x, sp.y) : null);
    G.sloop.sail = 0; G.sloop.speed = 0;
    /* islands are non-traversable scenic dioramas now: no foot mode, no collision mesh */
    if (isle && window.IslandDiorama && IslandDiorama.enterForIsland(isle.id)) {
      G.currentIsland = isle;
      G.targetName = isle.name + '  ' + isle.label;
      if (window.Extras && Extras.cargoRefresh) Extras.cargoRefresh();
      save();
      return;
    }
    if (window.Extras && Extras.cargoRefresh) Extras.cargoRefresh();
    Chiptune.sfx('error');
    addToast('NO SAFE LANDING. SAIL TO A CHARTED OUTPOST.', 'grey');
    save();
  }
  function exploreShore() {
    if (G.mode !== 'sail' || G.state !== 'play') return;
    var sh = World.nearestLand(G.sloop.x, G.sloop.y, 150) || World.nearestShore(G.sloop.x, G.sloop.y, 155);
    if (sh) disembark(sh); else { Chiptune.sfx('error'); addToast('SAIL CLOSER TO LAND', 'grey'); }
  }
  function doAction() {
    var act = getAction();
    /* Arc's Message Bottle rides near the sloop: its own [A] prompt wins while close */
    if (window.Arc && Arc.prompt) {
      var ap = Arc.prompt();
      if (ap) { ap.fn(); return; }
    }
    /* hidden kegs and floating clusters within reach: [A] hoists the nearest one in sail mode */
    if (window.Arc && Arc.kegPrompt) {
      var kp = Arc.kegPrompt();
      if (kp) { kp.fn(); return; }
    }
    if (!act) { Chiptune.sfx('error'); return; }
    switch (act.type) {
      case 'field': act.fa.run(); break;
      case 'disembark': disembark(act.shore); break;
      case 'diorama': if (window.IslandDiorama) IslandDiorama.pressA(); break;
    }
  }

  /* Always-active next goal: finishing a starter map or a voyage always marks a fresh
     Tavern Rumor / Bottled Lead, even when other charts are still in the satchel, up to five fresh leads. */
  function freshMapCount() { var n = 0; G.maps.forEach(function (m) { if (!m.dug) n++; }); return n; }
  function requestLead(source) {
    var rm = randomMap();
    if (!rm) return null;
    G.maps.push(rm);
    addToast((source || 'A TAVERN RUMOR') + ' MARKS ' + rm.islandName + '  ' + rm.label, 'teal');
    save();
    return rm;
  }
  /* A dig won on an island closes the oldest open chart for it and always queues the next lead. */
  function completeMapAt(islandId) {
    var m = null;
    for (var i = 0; i < G.maps.length; i++) { if (!G.maps[i].dug && G.maps[i].island === islandId) { m = G.maps[i]; break; } }
    if (!m) return false;
    m.found = true; m.dug = true;
    if (window.Crew) Crew.logLine('DUG UP THE X AT ' + m.islandName + ' ' + m.label + '. THE CHART IS DONE.');
    addToast('CHART COMPLETE: ' + m.islandName, 'gold');
    ensureLead('A TAVERN RUMOR');
    save();
    return true;
  }
  function ensureLead(source) {
    if (freshMapCount() >= 5) return false;
    return !!requestLead(source);
  }

  function buyItem(id) {
    var res = Cosmetics.buy(id);
    if (res.ok) { Chiptune.sfx('buy'); addToast(res.msg, 'gold'); }
    else { Chiptune.sfx('error'); addToast(res.msg, 'grey'); }
  }
  function equipItem(id) {
    var it = Cosmetics.find(id);
    if (Cosmetics.equip(id)) {
      Chiptune.sfx('ui');
      addToast((it ? it.name : 'ITEM') + ' WORN', 'gold');
    } else { Chiptune.sfx('error'); addToast('NOT OWNED', 'grey'); }
  }

  /* ---------- crew hoard, voyage table, deck ---------- */
  function tavernRest() {
    G.home = true;
    G.state = 'play';
    if (!G.purse) {
      G.purse = true;
      Crew.addPersonal(300);
      addToast('+300 GOLD - OLD CREW PURSE', 'gold');
    }
    save();
    Chiptune.sfx('sell');
    addToast('HIDEOUT SET - VOYAGE SAVED', 'gold');
  }
  function tavernTier() {
    var r = Crew.unlockNextTier();
    if (r.ok) Chiptune.sfx('buy'); else Chiptune.sfx('error');
    addToast(r.msg, r.ok ? 'gold' : 'grey');
  }
  function tavernKit(id) {
    var r = Crew.buyKit(id);
    if (r.ok) Chiptune.sfx('buy'); else Chiptune.sfx('error');
    addToast(r.msg, r.ok ? 'gold' : 'grey');
  }
  function donate(n) {
    n = n | 0;
    if (Crew.personal() < n) { Chiptune.sfx('error'); addToast('NOT ENOUGH PERSONAL GOLD', 'red'); return; }
    Crew.spendPersonal(n);
    Crew.addHoard(n);
    Crew.logLine('DONATED ' + n + 'g TO THE CREW HOARD.');
    Chiptune.sfx('coin');
    addToast('+' + n + ' TO THE CREW HOARD', 'gold');
  }

  function signVoyage() {
    var isle = currentIsland() || World.islandById(World.spawn.island) || null;
    var fac = ['hoarders', 'souls', 'merchant'][G.maps.length % 3];
    /* an emissary flag locks the voyage board to its own faction until it is lowered */
    if (window.Emissary && Emissary.active && Emissary.active()) {
      var lock = Emissary.lockedTo();
      if (lock && !Emissary.allows(fac)) { Chiptune.sfx('error'); addToast('LOWER YOUR EMISSARY FLAG FIRST', 'red'); return; }
      if (lock) fac = lock === 'reaper' ? 'souls' : (Crew.FACTION[lock] ? lock : fac);
    }
    var v = Crew.startVoyage(isle ? isle.id : 'plunder', fac);
    if (!v) { Chiptune.sfx('error'); return; }
    if (Crew.dep && Crew.dep('shanty')) { Crew.setDep('shanty', false); Crew.logLine('THE K-11 SHANTY FILLED THE SAILS: THIS VOYAGE RUNS 5% SHORTER.'); }
    if (window.Extras && Extras.flag) Extras.flag('voyage');
    if (window.Expedition) Expedition.begin(v);
    G.mapTab = G.maps.length + 1;
    G.mapFrom = null; G.chartFollow = false;
    if (window.Viewport && Viewport.mobile) {
      G.state = 'deck'; G.deckConcertina = 0; G.deckHold = false;
    } else {
      G.state = 'play';
    }
    G.signedAt = Date.now();
    Chiptune.sfx('sail');
    addToast('VOYAGE SIGNED: ' + v.toName + '  ETA ' + Crew.fmtMs(Crew.timeLeft(v)), 'gold');
  }
  /* Cancel a sailing course from the Voyage Table. The first tap arms it, a second tap within 4s confirms;
     the sloop stays wherever the route clock says she is. Only valid on the voyage screen. */
  function cancelCourseTap() {
    if (G.state !== 'voyage' || !window.Expedition || !Expedition.cancelCourse) return;
    var v = Crew.voyage();
    if (!v || v.status !== 'sailing') { Chiptune.sfx('error'); G.cancelArm = 0; return; }
    if (!G.cancelArm || Date.now() - G.cancelArm >= 4000) {
      G.cancelArm = Date.now(); Chiptune.sfx('ui');
      addToast('TAP AGAIN TO CANCEL THE COURSE', 'gold');
      return;
    }
    G.cancelArm = 0;
    if (Expedition.cancelCourse()) { G.state = 'play'; Chiptune.sfx('ui'); }
    else { Chiptune.sfx('error'); addToast('TOO LATE, SHE IS ARRIVING', 'grey'); }
  }
  function openFishing() {
    if (G.state !== 'play' && G.state !== 'deck') return;
    if (G.mode !== 'sail') { Chiptune.sfx('error'); addToast('CAST FROM THE SLOOP RAIL - BOARD YOUR SLOOP', 'grey'); return; }
    /* Extras.open remembers 'play' or 'deck' as the return state: do not flatten it here */
    Extras.open('fish');
  }
  /* ---------------- sailing on a crewmate's ship ---------------- */
  function toSeaDog() {
    var p = window.Expedition && Expedition.anchorage(World.islandById('seadog'));
    if (!p) return;
    G.sloop.x = p.x; G.sloop.y = p.y; G.sloop.sail = 0; G.sloop.speed = 0;
    if (G.mode !== 'diorama') G.mode = 'sail';
    G.cam.x = p.x; G.cam.y = p.y; G.camLock = null;
    save();
  }
  function confirmShip() {
    var ask = G.shipAsk;
    if (!ask || ask.busy) return;
    ask.busy = true;
    var joining = ask.act === 'shipjoin';
    (joining ? Crew.joinShip(ask.owner) : Crew.leaveShip()).then(function () {
      G.shipAsk = null;
      if (joining) { toSeaDog(); G.mode = 'sail'; G.state = 'play'; addToast('ABOARD. PRESS SAILS TO TAKE A FREE HELM', 'gold'); }
      Chiptune.sfx('map');
    }, function (e) { G.shipAsk = null; Chiptune.sfx('error'); addToast(e.message, 'red'); });
  }
  /* While aboard, my view rides the captain's ship: along their charted route by the clock
     (so it keeps moving when they close the game), otherwise to their last reported spot. */
  function captainShip() {
    var b = window.Crew && Crew.boarding();
    return b ? Crew.friendById(b.owner) : null;
  }
  function followCaptain(dt) {
    var f = captainShip();
    if (!f) return false;
    var s = G.sloop, v = f.voyage, to = null;
    if (v && (v.status === 'sailing' || v.status === 'under_attack') && v.worldPath && window.Expedition) {
      /* under attack she heaves to where she met the enemy */
      var at = v.status === 'under_attack' && v.encounter ? v.encounter.at : Date.now();
      var p = (at - v.startedAt) / Math.max(1, v.arrivalAt - v.startedAt);
      to = Expedition.locate(v, Math.max(0, Math.min(1, p)));
    }
    /* an absent captain's last report is stale: trust the voyage, or where the crew last left her */
    var parked = f.ship && f.ship.parked && (!v || v.status === 'done') ? f.ship : null;
    if (!to) to = f.away ? (parked || (v && v.destPoint)) : (f.ship || (v && v.destPoint));
    if (to && typeof to.x === 'number') {
      var far = Math.hypot(to.x - s.x, to.y - s.y) > 600, k = far ? 1 : Math.min(1, dt * 3);
      var dx = (to.x - s.x) * k, dy = (to.y - s.y) * k;
      if (Math.hypot(dx, dy) > 0.5) s.angle = Math.atan2(dy, dx);
      s.x += dx; s.y += dy;
    }
    s.sail = 0; s.speed = 0;
    return true;
  }

  function openDeck() {
    if (window.Crew) Crew.tickVoyage();
    if (window.Extras && Extras.flag) Extras.flag('deck');
    G.mapFrom = null; G.chartFollow = false;
    G.state = 'deck';
    G.deckConcertina = 0;
    G.deckHold = false;
    Chiptune.sfx('ui');
  }
  function openBattle(ownerId) {
    var v = ownerId ? (Crew.friendById(ownerId) || {}).voyage : Crew.voyage();
    if (!v) return;
    if (!v.boss) {
      if (v.status !== 'under_attack') { Chiptune.sfx('error'); addToast('NO CREW SOS', 'grey'); return; }
      Crew.beginBattle(v);
    }
    if (Battle.open(v.id)) { G.state = 'battle'; Chiptune.sfx('sail'); if (window.Extras) Extras.onBattleStart(v); }
  }
  function openStage() {
    var v = Crew.voyage();
    if (!v || v.status !== 'landfall') { Chiptune.sfx('error'); addToast('NO LANDFALL TO PLAY YET', 'red'); return; }
    if (window.Emissary && Emissary.active && Emissary.active() && !Emissary.allows(v.faction)) { Chiptune.sfx('error'); addToast('LOWER YOUR EMISSARY FLAG FIRST', 'red'); return; }
    if (v.stageDone) { Chiptune.sfx('error'); addToast('THIS STAGE IS ALREADY CLEARED', 'grey'); return; }
    G.stageWas = false;
    G.state = 'stage';
    Stages.open(v.faction);
    if (window.Extras) Extras.onStageStart(G.region);
    Chiptune.sfx('sail');
  }
  function syncVoyage() {
    var v = Crew.voyage();
    if (!v || Crew.waitingForCrew()) return;
    if (v.status === 'landfall' && v.cargo && v.cargo.length && !v.stowed) {
      v.stowed = true;
      var n = v.cargo.length;
      v.cargo.forEach(function (c) { G.sloop.chests.push({ tier: c.tier, ashen: !!c.ashen }); });
      v.cargo = [];
      v.status = 'done';            /* the cargo is ashore: the table is open for a new course */
      addToast(n + ' CARGO ON THE DECK', 'gold');
      ensureLead('A TAVERN RUMOR');
      Crew.save();
      save();
    }
  }
  function updateDeck(dt) {
    if (!G.deckHold) { G.deckConcertina = 0; return; }
    var b = Crew.boarding();
    var v = b ? (Crew.friendById(b.owner) || {}).voyage : null;
    if (!v || v.status !== 'sailing') { G.deckConcertina = 0; return; }
    G.deckConcertina += dt;
    G.noteT = (G.noteT || 0) + dt;
    if (G.noteT > 0.42) { G.noteT = 0; Chiptune.sfx('talk'); }
    if (G.deckConcertina > 1.2 && Crew.applyTailwind(v.id)) {
      addToast('CONCERTINA TAILWIND  15% OFF THEIR RUN', 'gold');
      Chiptune.sfx('sell');
    }
  }
  function stageComplete(res) {
    var v = Crew.voyage();
    if (res.stageDone && window.Extras) Extras.guildXp(res.faction || (v && v.faction) || 'hoarders', 350);
    if (res.stageDone && window.Emissary) Emissary.addGrade(140, res.faction || (v && v.faction));
    if (v) {
      v.stageDone = !!res.stageDone;
      Crew.save();
    }
    var n = 0;
    (res.chests || []).forEach(function (c) {
      G.sloop.chests.push({ tier: c.tier | 0, ashen: !!c.ashen });
      n++;
    });
    if (n) {
      addToast('+' + n + ' CARGO STOWED ON DECK', 'gold');
      Chiptune.sfx('chest');
    }
    if (res.bonusChests) addToast('FIRST MATE BONUS: +' + res.bonusChests + ' CARGO', 'gold');
    if (res.stageDone) ensureLead('A TAVERN RUMOR');
    save();
  }

  function buy(index) { buyItem(index); }

  /* ---------------- particles ---------------- */
  var particles = [];
  function spawnParticle(x, y, vx, vy, color, size, life, grav) {
    if (particles.length > 260) particles.shift();
    particles.push({ x: x, y: y, vx: vx || 0, vy: vy || 0, color: color, size: size || 2, life: life || 0.5, max: life || 0.5, grav: grav === undefined ? 200 : grav });
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    /* the 5-beat intro cutscene owns the clock and the buffer until it ends or is skipped */
    if (cutsceneNow()) { Intro.updateCutscene(dt); return; }
    /* any menu over a watched voyage or live sail freezes the visual world; the
       real-time voyage clock resumes from Date.now() when the menu closes */
    if (window.Extras && Extras.freezesVoyage && Extras.freezesVoyage()) { if (Extras.tickClock) Extras.tickClock(dt); Extras.update(dt); return; }
    G.time += dt;
    if (window.Ambient) Ambient.frame(dt, G);
    if (window.Arc) Arc.tick(dt);
    if (window.Curse) Curse.tick(dt);
    G.sosBlink += dt;
    if (window.Extras) Extras.frame(dt, G);
    if (window.Expedition) Expedition.tick(dt);
    G.voyageTick += dt;
    if (G.voyageTick > 0.5) {
      G.voyageTick = 0;
      if (window.Crew) { Crew.tickVoyage(); syncVoyage(); }
    }
    G.digCooldown = Math.max(0, G.digCooldown - dt);
    G.digAnim = Math.max(0, G.digAnim - dt);
    if (window.Pets && Pets.tick) Pets.tick(dt);
    G.shake = Math.max(0, G.shake - dt * 40);
    G.toasts.forEach(function (t) { t.age += dt; });
    G.toasts = G.toasts.filter(function (t) { return t.age < 2.8; });

    if (G.dialog) {
      var full = G.dialog.lines[G.dialog.idx] || '';
      if (G.dialog.chars < full.length) {
        var before = Math.floor(G.dialog.chars);
        G.dialog.chars = Math.min(full.length, G.dialog.chars + dt * 46);
        if (Math.floor(G.dialog.chars) > before && before % 2 === 0) Chiptune.sfx('talk');
      }
    }

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
      if (p.grav > 0) p.vx *= 0.96;
    }

    if (G.mode === 'diorama' && window.IslandDiorama && IslandDiorama.chrome) IslandDiorama.chrome();
    if (G.state === 'battle') {
      Battle.update(dt);
      if (Battle.done) {
        Battle.close();
        if (window.Extras) Extras.onBattleEnd();
        var backDeck = !!(window.Viewport && Viewport.mobile && window.Expedition && Expedition.sailing && Expedition.sailing());
        G.state = backDeck ? 'deck' : 'play';
        G.deckConcertina = 0; G.deckHold = false;
        Crew.tickVoyage();
        addToast('BACK ON DECK', 'teal');
      }
      return;
    }
    if (G.state === 'stage') {
      Stages.update(dt);
      if (Stages.isOpen()) G.stageWas = true;
      if (G.stageWas && Stages.phase() === 'idle') { G.stageWas = false; G.state = 'play'; }
      return;
    }
    if (G.state === 'deck') { updateDeck(dt); return; }
    if (G.state === 'cinematic' || G.state === 'voyagelog') return;
    if (G.state === 'extra') { Extras.update(dt); return; }
    if (G.state !== 'play') {
      return;
    }
    if (G.mode === 'diorama' && window.IslandDiorama) { IslandDiorama.update(dt); return; }

    var up = keys['KeyW'] || keys['ArrowUp'] || dirs.up;
    var down = keys['KeyS'] || keys['ArrowDown'] || dirs.down;
    var left = keys['KeyA'] || keys['ArrowLeft'] || dirs.left;
    var right = keys['KeyD'] || keys['ArrowRight'] || dirs.right;

    /* the live cast-off owns the helm for its first few seconds: sail unfurls
       frame 0 -> 1 -> 2, the sloop glides out, and the camera pulls off the pier */
    var castoff = window.Intro && Intro.castoffInput ? Intro.castoffInput(dt, G) : false;
    if (castoff) { up = down = left = right = false; }
    if (!(window.Helm && Helm.follow(G.sloop, Math.min(1, dt * 8))) &&
        ((window.Helm && Helm.mine()) || !followCaptain(dt))) updateSail(dt, up, down, left, right);

    /* target island label + regional sea */
    var is = currentIsland();
    G.currentIsland = is;
    G.sloopRegion = World.regionAt(G.sloop.x, G.sloop.y);
    G.region = is ? (is.region || 'ancient') : G.sloopRegion;
    G.targetName = is ? is.name + '  ' + is.label : nearestIslandName();
    G.sloopLabel = World.label(G.sloop.x, G.sloop.y);
    G.prompt = '';
    var casting = castoffNow();
    if (!casting) {
      var act = getAction();
      if (act) G.prompt = act.label;
    }
    if (window.Arc && Arc.kegLabel) { var kegLbl = Arc.kegLabel(); if (kegLbl) G.prompt = kegLbl; }
    if (window.Expedition && Expedition.landfallOpen && Expedition.landfallOpen()) G.prompt = '';

    /* regional atmosphere eases in over ~2.5 s as the sea changes */
    var awx = G.sloop.x;
    var awy = G.sloop.y;
    var targetW = World.regionWeights(awx, awy);
    var ak = Math.min(1, 1 - Math.exp(-dt / 0.9));
    for (var wi = 0; wi < 5; wi++) G.atmoW[wi] += (targetW[wi] - G.atmoW[wi]) * ak;
    G.burnCd = Math.max(0, G.burnCd - dt);
    G.geyserCd = Math.max(0, G.geyserCd - dt);
    G.burnFlash = Math.max(0, G.burnFlash - dt * 2.4);
    updateWeather(dt);

    /* camera */
    var tx = G.sloop.x;
    var ty = G.sloop.y;
    var z = camZoom();
    var halfW = VW() / 2 / z, halfH = VH() / 2 / z;
    tx = clamp(tx, halfW, World.SIZE - halfW);
    ty = clamp(ty, halfH, World.SIZE - halfH);
    /* a timed voyage moves the sloop far faster than the glide can follow: lock the lens onto it */
    var camK = (G.mode === 'sail' && window.Expedition && Expedition.sailing && Expedition.sailing()) ? 1 : Math.min(1, dt * 6);
    G.cam.x = lerp(G.cam.x, tx, camK);
    G.cam.y = lerp(G.cam.y, ty, camK);
    if (G.camLock) { G.cam.x = G.camLock.x; G.cam.y = G.camLock.y; }

    /* autosave */
    G.saveTimer += dt;
    if (G.saveTimer > 8) { G.saveTimer = 0; save(); }
  }

  function nearestIslandName() {
    /* true painted coastline distance from the alpha mask, never the art bounding box */
    var nl = World.nearestLand ? World.nearestLand(G.sloop.x, G.sloop.y, 560) : null;
    if (nl) {
      var is = World.islandAt(nl.x, nl.y);
      if (is) return 'NEAR ' + is.name;
    }
    return 'OPEN SEA  ' + World.label(G.sloop.x, G.sloop.y);
  }

  function camZoom() {
    var base = (window.Viewport && Viewport.mobile) ? (Viewport.zoom || 1) : 1;
    if (G.camZoomFx && G.camZoomFx !== 1) return G.camZoomFx * base;   /* the opening push-in eases back; 1 is the resting value left after a shore visit */
    var z = base;
    if (G.mode === 'sail') {
      if (G.spyView) z *= 0.5;
      if (G.sailZoom) z *= G.sailZoom;            /* pinch / wheel / HUD zoom on the sea view */
    }
    return z;
  }

  /* ---------------- weather ---------------- */
  function weatherAdd(type, x, y, vx, vy, life, size) {
    if (G.weather.length > 280) G.weather.shift();
    G.weather.push({ type: type, x: x, y: y, vx: vx, vy: vy, life: life, max: life, size: size || 1 });
  }
  function updateWeather(dt) {
    var w = G.atmoW, vw = VW(), vh = VH();
    function chance(wt, rate) { return Math.random() < wt * rate * dt; }
    /* Shores: gulls overhead and sea spray */
    if (chance(w[0], 0.5)) weatherAdd('gull', vw + 12, 26 + Math.random() * (vh * 0.28), -24 - Math.random() * 14, 0, 24, 2);
    if (chance(w[0], 4)) weatherAdd('spray', Math.random() * vw, vh * 0.45 + Math.random() * vh * 0.5, 0, 0, 0.5 + Math.random() * 0.4, 1);
    /* Ancient Isles: golden pollen and leaf motes */
    if (chance(w[1], 10)) weatherAdd('pollen', Math.random() * vw, Math.random() * vh, 4 + Math.random() * 8, -3 + Math.random() * 6, 4 + Math.random() * 3, 1);
    if (chance(w[1], 2)) weatherAdd('leaf', Math.random() * vw, Math.random() * vh, 12 + Math.random() * 8, 5 + Math.random() * 6, 5, 2);
    /* Wilds: drizzle, wind mist and rarer heavy gusts */
    if (chance(w[2], 55)) weatherAdd('rain', Math.random() * (vw + 120), -8, -70 - Math.random() * 40, 260 + Math.random() * 80, 1.5, 4);
    if (chance(w[2], 5)) weatherAdd('mist', Math.random() * vw, Math.random() * vh, 22 + Math.random() * 16, 0, 3, 1);
    /* Devil's Roar: falling ash and rising embers */
    if (chance(w[3], 26)) weatherAdd('ash', Math.random() * vw, -6, -10 - Math.random() * 10, 22 + Math.random() * 18, 8 + Math.random() * 4, 1 + (Math.random() < 0.3 ? 1 : 0));
    if (chance(w[3], 12)) weatherAdd('ember', Math.random() * vw, vh + 6, (Math.random() * 16 - 8), -26 - Math.random() * 26, 3.5, 1);

    for (var i = G.weather.length - 1; i >= 0; i--) {
      var p = G.weather[i];
      p.life -= dt;
      if (p.life <= 0) { G.weather.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'gull' || p.type === 'rain') p.x += Math.sin(G.time * 3 + i) * 6 * dt;
      if (p.y < -20 || p.x < -30 || p.x > vw + 40 || p.y > vh + 20) G.weather.splice(i, 1);
    }
  }

  function updateSail(dt, up, down, left, right) {
    var s = G.sloop;
    var steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (window.Curse) steer += Curse.sway();
    /* the hull class sets the top speed and how hard she answers the wheel */
    /* at a crewmate's wheel she handles like their hull, not mine */
    var host = captainShip(), klass = host && host.cosmetics && host.cosmetics.ship && host.cosmetics.ship.klass;
    var CL = window.Cosmetics ? Cosmetics.shipClass(host ? klass || 'sloop' : null) : { speed: 1, accel: 1, turn: 1 };
    /* the breeze veers in slow, readable steps: a new heading every 20-32 s, easing at ~3 deg/s */
    if (typeof G.windTarget !== 'number') G.windTarget = G.wind || 0.7;
    if (typeof G.windTurnT !== 'number') G.windTurnT = 14;
    G.windTurnT -= dt;
    if (G.windTurnT <= 0) {
      var wturn = (Math.random() * 2 - 1) * 0.65;
      if (Math.abs(wturn) < 0.22) wturn = wturn < 0 ? -0.22 : 0.22;
      G.windTarget += wturn;
      G.windTurnT = 20 + Math.random() * 12;
    }
    var windGap = G.windTarget - G.wind, windStep = 0.055 * dt;
    if (Math.abs(windGap) > 0.001) G.wind += Math.max(-windStep, Math.min(windStep, windGap));
    var intoWind = Math.cos(s.angle - G.wind);
    G.windInto = intoWind;
    G.windRel = intoWind > 0.55 ? 'tailwind' : intoWind < -0.45 ? 'headwind' : 'crosswind';
    G.tailwind = s.sail === 2 && G.windRel === 'tailwind';
    G.headwind = s.sail > 0 && G.windRel === 'headwind';
    /* a current running with the bow gives a slipstream surge */
    var cur = World.currentAt(s.x, s.y);
    var withFlow = Math.cos(s.angle - cur.a);
    G.current = { a: cur.a, m: cur.m, withFlow: withFlow };
    G.slipstream = s.sail > 0 && cur.m > 0.3 && withFlow > 0.7;
    /* pointing against a strong current drags the hull back: trim or steer across it */
    G.headcurrent = s.sail > 0 && cur.m > 0.45 && withFlow < -0.55;
    var target = [0, 84, 170, 110][s.sail] * CL.speed * (G.tailwind ? 1.25 : 1) * (G.headwind ? 0.82 : 1) * (G.slipstream ? 1.15 : 1) * (G.headcurrent ? 0.88 : 1) * (1 + (G.upgrades.speed ? 0.25 : 0));
    if (s.sail === 0) target = 0;
    var accel = 70 * CL.accel;
    if (s.speed < target) s.speed = Math.min(target, s.speed + accel * dt);
    else s.speed = Math.max(target, s.speed - accel * 1.4 * dt);

    var t = World.at(s.x, s.y);
    var speedMul = t === World.T.SHALLOW ? 0.55 : 1;
    /* commendation counters: shallow tiles crossed and minutes under trimmed sails */
    if (s.sail > 0 && Math.abs(s.speed) > 8) {
      if (t === World.T.SHALLOW) {
        var shKey = Math.floor(s.x / 16) + ',' + Math.floor(s.y / 16);
        if (G.shallowTile !== shKey) { G.shallowTile = shKey; if (window.Cmd && Cmd.bump) Cmd.bump('shallow', 1); }
      } else G.shallowTile = null;
      if (s.sail === 3) {
        G.trimAcc = (G.trimAcc || 0) + dt;
        while (G.trimAcc >= 60) { G.trimAcc -= 60; if (window.Cmd && Cmd.bump) Cmd.bump('trim', 1); }
      }
    }
    /* look one hull-length ahead: a full-sail approach to a shoal gets a warning before the scrape */
    if (G.shoalWarnCd > 0) G.shoalWarnCd -= dt;
    var ahx = s.x + Math.cos(s.angle) * 46, ahy = s.y + Math.sin(s.angle) * 46;
    G.shoalAhead = t !== World.T.SHALLOW && s.sail >= 2 && World.at(ahx, ahy) === World.T.SHALLOW;
    if (G.shoalAhead && G.shoalWarnCd <= 0 && Math.abs(s.speed) > 70 && !castoffNow()) {
      G.shoalWarnCd = 3; addToast('SHOAL AHEAD - STEER OFF OR FURL SAILS', 'gold');
    }
    /* full sail over a shoal scrapes the hull: -5, with a crunch */
    if (G.scrapeCd > 0) G.scrapeCd -= dt;
    if (t === World.T.SHALLOW && s.sail === 2 && Math.abs(s.speed) > 120 && G.scrapeCd <= 0 && !castoffNow()) {
      G.scrapeCd = 2.5; G.hullWear = Math.min(60, (G.hullWear || 0) + 5); G.shake = 4;
      Chiptune.sfx('clunk'); addToast('SHOAL! HULL SCRAPED -5', 'red');
      if (window.Extras && Extras.cargoHit) Extras.cargoHit('rum');
    }
    var factor = clamp(Math.abs(s.speed) / 70, 0.15, 1);
    var turn = 1.55 * (0.35 + 0.65 * factor) * CL.turn * (1 + (G.upgrades.turn ? 0.38 : 0));
    s.angle += steer * turn * dt;
    if (Math.abs(s.angle) > Math.PI * 4) s.angle = s.angle % (Math.PI * 2);
    if (s.speed > 1) {
      var nx = s.x + Math.cos(s.angle) * s.speed * speedMul * dt + Math.cos(cur.a) * cur.m * 22 * dt;
      var ny = s.y + Math.sin(s.angle) * s.speed * speedMul * dt + Math.sin(cur.a) * cur.m * 22 * dt;
      var ahead = 30;
      var bx = nx + Math.cos(s.angle) * ahead, by = ny + Math.sin(s.angle) * ahead;
      if (World.blocked(bx, by, true) || World.blocked(nx, ny, true)) {
        s.speed *= (G.upgrades.turn ? -0.15 : -0.3);
        G.shake = 3;
        Chiptune.sfx('clunk');
        for (var i = 0; i < 6; i++) spawnParticle(bx, by, (Math.random() * 60 - 30), (Math.random() * 40 - 30), '#caf0f8', 2, 0.4, 60);
      } else {
        s.x = clamp(nx, 20, World.SIZE - 20);
        s.y = clamp(ny, 20, World.SIZE - 20);
      }
      /* wake */
      G.wakeAcc += dt;
      if (G.wakeAcc > 0.05 && Math.abs(s.speed) > 24) {
        G.wakeAcc = 0;
        var back = 36;
        var wx = s.x - Math.cos(s.angle) * back, wy = s.y - Math.sin(s.angle) * back;
        var side = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 10);
        spawnParticle(wx + Math.cos(s.angle + Math.PI / 2) * side, wy + Math.sin(s.angle + Math.PI / 2) * side,
          -Math.cos(s.angle) * 18 + (Math.random() * 10 - 5), -Math.sin(s.angle) * 18 + (Math.random() * 10 - 5),
          Math.random() > 0.5 ? '#caf0f8' : '#90e0ef', 3, 0.7, -6);
      }
    }
  }

  /* ---------------- render ---------------- */
  var lastTouchHide = null, lastTopHide = null, lastSailbar = null, lastACap = null, lastBCap = null;
  /* menu-style Extras screens that never read the D-pad or A/B for gameplay */
  var PAD_FREE_EXTRAS = { hub: 1, recap: 1, lore: 1, explore: 1, shop: 1, talk: 1, scroll: 1, galley: 1, pets: 1, live: 1, actions: 1, storypuzzle: 1, storyduel: 1, talltales: 1, dungeon: 1, armory: 1 };
  function syncTouchHud() {
    var xm = (G.state === 'extra' && window.Extras && Extras.current) ? Extras.current() : null;
    var cut = cutsceneNow();
    /* a boss arena draws its own thumb controls, whoever is hosting it */
    var hide = cut || castoffNow() || !!(window.BossArena && BossArena.active()) || G.mode === 'diorama' || G.state === 'title' || G.state === 'pirates' || G.state === 'shop' || G.state === 'tavern' ||
      G.state === 'map' || G.state === 'deck' || G.state === 'voyage' || G.state === 'crew' || G.state === 'tally' ||
      G.state === 'restore' || G.state === 'voyagelog' || G.state === 'dialog' ||
      G.state === 'commend' || G.state === 'emissary' || G.state === 'shipname' || G.state === 'arcscroll' ||
      !!(xm && PAD_FREE_EXTRAS[xm] && !(xm === 'live' && Extras.liveNeedsPad && Extras.liveNeedsPad()));
    /* SPY / MUSIC / MAP belong to the open-sea HUD only: every overlay owns the whole screen and
       its own close button, so the DOM cluster never sits on a tab row or steals a close tap.
       Landfall and the optional encounter prompt dock a ribbon across the top, so the cluster steps
       aside and never sits on the ribbon title. */
    var ribTop = !!(G.state === 'play' && window.Expedition && ((Expedition.landfallOpen && Expedition.landfallOpen()) || (Expedition.eventPrompt && Expedition.eventPrompt())));
    var topHide = cut || ribTop || (G.state !== 'play' && G.state !== 'title');
    /* the chart button has no use on the title; the phone title shows only MUSIC */
    var bm = document.getElementById('btnMap'), mapOff = G.state === 'title' && vpMobile();
    if (bm && bm.style.display !== (mapOff ? 'none' : '')) bm.style.display = mapOff ? 'none' : '';
    var sailbar = !topHide && !cut && !castoffNow() && G.state === 'play' && G.mode === 'sail' && vpMobile();
    if (topHide !== lastTopHide || sailbar !== lastSailbar) {
      lastTopHide = topHide; lastSailbar = sailbar;
      var tr = document.getElementById('topRight');
      if (tr) { tr.classList.toggle('ovl', topHide); tr.classList.toggle('sailbar', sailbar); }
    }
    /* a timed voyage steers itself: the D-pad has no use then, so it hides and the view is clear */
    var autoSail = !hide && G.state === 'play' && G.mode === 'sail' && !!(window.Expedition && Expedition.sailing && Expedition.sailing());
    var hideKey = (hide ? 1 : 0) + (autoSail ? 2 : 0);
    /* other modules (island view, intro) set these buttons' display directly, so re-check the real
       style every frame instead of trusting the cached key, or A/B can stay stuck over a menu */
    var dp = document.getElementById('dpad'), ab = document.getElementById('abtns');
    var v = hide ? 'none' : '', vDp = (hide || autoSail) ? 'none' : '';
    if (dp && dp.style.display !== vDp) dp.style.display = vDp;
    if (ab && ab.style.display !== v) ab.style.display = v;
    if (hideKey === lastTouchHide) return;
    lastTouchHide = hideKey;
    /* B says what it does at sea; A mirrors the contextual prompt / station */
    var aCap = 'ACT', bCap = 'SAIL/RUN';
    if (G.state === 'play' && G.mode === 'sail' && !hide) {
      bCap = 'SAILS';
      var pm = /^\[[AK]\]\s*([A-Z]+)/.exec(G.prompt || '') || /^(HOIST)\b/.exec(G.prompt || '');
      if (pm && pm[1]) aCap = pm[1].slice(0, 7);
      if (window.Expedition && Expedition.landfallOpen && Expedition.landfallOpen()) { aCap = 'ASHORE'; bCap = 'RESUME'; }
    } else if (G.state === 'battle' && !hide && window.Battle && Battle.B) {
      var bb = Battle.B;
      aCap = bb.station === 'center' ? (bb.captain === 'ashen' && bb.ashOpen > 0 ? 'COMBO' : 'REPAIR') : 'FIRE';
      bCap = bb.captain === 'gilded' ? 'WATER' : bb.captain === 'shadow' ? 'LAMP' : 'BRACE';
    } else if (G.state === 'stage' && !hide) {
      aCap = 'JUMP'; bCap = 'SLASH';
    }
    if (aCap !== lastACap || bCap !== lastBCap) {
      lastACap = aCap; lastBCap = bCap;
      var aSm = document.querySelector('#btnA small'), bSm = document.querySelector('#btnB small');
      if (aSm) aSm.textContent = aCap;
      if (bSm) bSm.textContent = bCap;
    }
  }
  function render() {
    syncTouchHud();
    var vw = VW(), vh = VH();
    ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = '#12242e';
    ctx.fillRect(0, 0, vw, vh);
    if (cutsceneNow()) {
      G.hotspots = []; G.nextTap = null; G.sosTap = null;
      Intro.drawCutscene(ctx);
      return;
    }
    if (G.state === 'title') {
      G.hotspots = UI.drawTitle(ctx, G);
      return;
    }
    if (G.state === 'pirates' && window.Pirate) { G.hotspots = Pirate.draw(ctx, G); return; }
    if (G.state === 'battle') { G.hotspots = Battle.draw(ctx); return; }
    if (G.state === 'stage') { G.hotspots = Stages.draw(ctx); return; }
    if (G.state === 'extra' && !Extras.overWorld()) { G.hotspots = Extras.draw(ctx, G); return; }
    if (G.state === 'cinematic' && window.Expedition) { G.hotspots = Expedition.drawCinematic(ctx, G); return; }
    /* menus opened from Watch Voyage (or the Concertina over a sailing ship) sit over a frozen
       snapshot of the ship and sea, never a blank or drifting-open-ocean cover */
    if (G.state === 'extra' && Extras.overWorld() && window.Screens && Screens.drawDeckBackdrop &&
      (Extras.prev() === 'deck' || (Extras.prev() === 'play' && G.mode === 'sail' && Extras.current && Extras.current() === 'play'))) {
      Screens.drawDeckBackdrop(ctx, G);
      G.hotspots = Extras.draw(ctx, G);
      return;
    }
    if (G.mode === 'diorama' && window.IslandDiorama && (G.state === 'play' || (G.state === 'extra' && Extras.overWorld()))) {
      G.hotspots = IslandDiorama.draw(ctx);
      if (G.state === 'extra') G.hotspots = Extras.draw(ctx, G);
      return;
    }
    drawWorld();
    drawAtmosphere();
    /* screen-space grade must not inherit a zoom/pan left by a world pass */
    ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (window.Life) Life.sky(ctx, G);
    if (window.Life && Life.night() && World.lanterns) drawNightGlow();
    if (G.state === 'voyagelog' && window.Expedition) { G.hotspots = Screens.stage(ctx, "CAPTAIN'S VOYAGE LOG", Expedition.drawLog, G, { head: 'ANCHOR DOWN', hint: 'TAP ANYWHERE TO CLOSE', top: 190, native: true }); return; }
    if (G.state === 'shipname' && window.ShipName) { G.hotspots = ShipName.draw(ctx, G); return; }
    if (G.state === 'commend' && window.Cmd) { G.hotspots = Screens.stage(ctx, 'COMMENDATIONS', Cmd.draw, G, { head: 'CAPTAIN LEDGER', hint: 'TAP A TAB. TAP CLOSE TO LEAVE', top: 190, native: true }); return; }
    if (G.state === 'emissary' && window.Emissary) { G.hotspots = Screens.stage(ctx, 'EMISSARY TABLE', Emissary.draw, G, { head: 'RAISE ONE FLAG', hint: 'TAP A FACTION, THEN RAISE IT', top: 190, native: true }); return; }
    if (G.state === 'arcscroll' && window.Arc) {
      G.hotspots = Arc.drawScroll(ctx, G.time);
    } else if (G.state === 'extra') {
      G.hotspots = Extras.draw(ctx, G);
    } else if (G.state === 'map') {
      G.hotspots = UI.drawMap(ctx, G);
    } else if (G.state === 'shop') {
      G.hotspots = Screens.drawShop(ctx, G);
    } else if (G.state === 'deck') {
      G.hotspots = Screens.drawDeck(ctx, G);
    } else if (G.state === 'voyage') {
      G.hotspots = Screens.drawVoyage(ctx, G);
    } else if (G.state === 'crew') {
      G.hotspots = Screens.drawCrew(ctx, G);
    } else if (G.state === 'tavern') {
      G.hotspots = Screens.drawTavern(ctx, G);
    } else if (G.state === 'restore' && window.Restoration) {
      G.hotspots = Screens.stage(ctx, 'K-11 RESTORATION', Restoration.drawScreen, G, { head: 'THE GLORIOUS SEA DOG', hint: 'TAP A STAGE TO BUILD IT', top: 170, native: true });
    } else if (G.state === 'tavernroom' && window.Restoration) {
      G.hotspots = Screens.stage(ctx, 'THE SALTY KEG', Restoration.drawRoom, G, { head: 'K-11 TAVERN', hint: 'WALK WITH THE PAD. A TO USE', walk: true, top: 170 });
    } else if (G.state === 'tally') {
      G.hotspots = Screens.drawTally(ctx, G);
    } else if (castoffNow()) {
      if (window.Intro && Intro.drawCastoffHud) Intro.drawCastoffHud(ctx, G);
      G.hotspots = [];
      G.nextTap = null; G.sosTap = null;
    } else {
      UI.drawHUD(ctx, G);
      G.hotspots = G.state === 'play' ? Extras.hudSpots(ctx, G) : [];
      if (G.state === 'play' && G.mode === 'sail' && G.nextTap) {
        G.nextTap.fn = function () { nextGoalTap(); };
        G.hotspots.push(G.nextTap);
      }
      if (G.state === 'play' && G.mode === 'sail' && G.trimTap) G.hotspots.push(G.trimTap);
      if (G.state === 'play' && G.mode === 'sail' && G.spyExitTap) G.hotspots.push(G.spyExitTap);
      if (G.state === 'play' && G.mode === 'sail' && G.nearTap) G.hotspots.push(G.nearTap);
      if (G.state === 'play' && G.mode === 'sail' && G.sosTap) {
        (function (t) { t.fn = function () { openBattle(t.owner || null); }; })(G.sosTap);
        G.hotspots.push(G.sosTap);
      }
      if (G.state === 'play' && G.mode === 'sail' && window.Arc && Arc.hotspots) G.hotspots = G.hotspots.concat(Arc.hotspots(G));
      if (G.state === 'play' && window.Expedition && Expedition.sailing()) drawExpeditionChips(ctx);
      if (G.state === 'play' && G.mode === 'sail' && window.Expedition && Expedition.drawChrome) Expedition.drawChrome(ctx, G);
      if (G.state === 'dialog') UI.drawDialogue(ctx, G);
    }
  }

  /* GBA lantern light after dark: a hard-edged dithered amber diamond, never a soft gradient. */
  function drawNightGlow() {
    var vw = VW(), vh = VH();
    var z = camZoom(), r = Math.max(5, Math.round(18 * Math.max(0.6, Math.min(1.4, z * 2.2))));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var flick = Math.floor(G.time * 3 + (World.lanterns.length || 0)) % 2;
    for (var i = 0; i < World.lanterns.length; i++) {
      var l = World.lanterns[i];
      var sx = Math.round((l.x - G.cam.x) * z + vw / 2), sy = Math.round((l.y - G.cam.y) * z + vh / 2 - 6);
      if (sx < -r || sy < -r || sx > vw + r || sy > vh + r) continue;
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        var q = Math.abs(dx) + Math.abs(dy);
        if (q > r || ((dx + dy + flick) & 1)) continue;
        ctx.fillStyle = q < r * 0.45 ? (flick ? 'rgba(255,196,96,.18)' : 'rgba(255,206,120,.13)') : (flick ? 'rgba(255,142,46,.09)' : 'rgba(255,166,60,.06)');
        ctx.fillRect(sx + dx, sy + dy, 1, 1);
      }
      ctx.fillStyle = flick ? '#ffe7a6' : '#ffd98a'; ctx.fillRect(sx - 1, sy - 1, 3, 3);
      ctx.fillStyle = 'rgba(255,190,80,.35)'; ctx.fillRect(sx - 3, sy + 1, 7, 1);
    }
    ctx.restore();
  }

  function drawWorld() {
    var vw = VW(), vh = VH();
    var z = camZoom();
    var shakeX = G.shake ? (Math.random() * G.shake - G.shake / 2) : 0;
    var shakeY = G.shake ? (Math.random() * G.shake - G.shake / 2) : 0;
    ctx.save();
    ctx.translate(vw / 2 + shakeX, vh / 2 + shakeY);
    ctx.scale(z, z);
    ctx.translate(-G.cam.x, -G.cam.y);

    var viewW = vw / z, viewH = vh / z;
    var x0 = G.cam.x - viewW / 2, y0 = G.cam.y - viewH / 2;
    var x1 = x0 + viewW, y1 = y0 + viewH;

    /* open sea + committed raster paintings only: no procedural island tiles, ever */
    drawOcean(x0, y0, x1, y1);
    drawRasterIslands(x0, y0, x1, y1);
    if (window.Life) Life.world(ctx, x0, y0, x1, y1, G);
    drawWindStreaks(x0, y0, x1, y1);
    drawCurrents(x0, y0, x1, y1);
    if (window.Frost) Frost.drawFloes(ctx, x0, y0, x1, y1, G);
    drawEntitiesAndProps(x0, y0, x1, y1);
    if (window.Life) Life.actors(ctx, x0, y0, x1, y1, G);
    if (window.Arc) Arc.drawWorld(ctx, G.time);
    if (window.Rewards) Rewards.world(ctx, G);
    if (window.Curse) Curse.draw(ctx, G);

    /* particles */
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      if (p.x < x0 - 20 || p.x > x1 + 20 || p.y < y0 - 20 || p.y > y1 + 20) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    /* the wind vane shares the top strip with the landfall / encounter ribbon: it stands down while one is docked */
    if (G.mode === 'sail' && !castoffNow() && !(window.Expedition && ((Expedition.landfallOpen && Expedition.landfallOpen()) || (Expedition.eventPrompt && Expedition.eventPrompt())))) drawWindVane();
  }

  /* Wind you can see: flat dashes sliding along G.wind over open water, longer and paler
     in a tailwind. 1px pixels, no gradients, and nothing drawn over land. */
  function drawWindStreaks(x0, y0, x1, y1) {
    var WT = World.T, water = (WT.WATER !== undefined ? WT.WATER : 0), shallow = WT.SHALLOW;
    var a = G.wind || 0, cx = Math.cos(a), cy = Math.sin(a);
    var span = 640, speed = G.tailwind ? 104 : 58;
    var drift = (G.time * speed) % span;
    /* a few low-contrast horizontal ripples: no diagonal streaks that read as stray
       'S' marks on the open sea. Wind direction stays in the wind vane and HUD. */
    for (var i = 0; i < 14; i++) {
      var wx = x0 + ((((i * 211.3) % span) + cx * drift) % span + span) % span;
      var wy = y0 + ((((i * 89.7) % span) + cy * drift) % span + span) % span;
      if (wx < x0 - 10 || wx > x1 || wy < y0 || wy > y1) continue;
      var t = World.at(wx, wy);
      if (t !== water && t !== shallow) continue;
      var len = G.tailwind ? 7 : 5;
      ctx.fillStyle = G.tailwind ? '#bfe6f0' : '#9ed4e4';
      ctx.fillRect(Math.round(wx), Math.round(wy), len, 1);
      ctx.fillStyle = G.tailwind ? '#8fc6d8' : '#7fb8cc';
      ctx.fillRect(Math.round(wx) + 2, Math.round(wy) + 1, Math.max(2, len - 4), 1);
    }
  }

  /* Current slipstreams: a quiet 1px arrow of five flecks laid on a coarse grid over water. */
  function drawCurrents(x0, y0, x1, y1) {
    var step = 190;
    var gx0 = Math.floor(x0 / step) * step, gy0 = Math.floor(y0 / step) * step;
    for (var gx = gx0; gx <= x1; gx += step) {
      for (var gy = gy0; gy <= y1; gy += step) {
        var c = World.currentAt(gx, gy);
        if (c.m < 0.2) continue;
        var t = World.at(gx, gy);
        if (t !== 0 && t !== World.T.SHALLOW) continue;
        ctx.fillStyle = c.m > 0.55 ? '#7fc9c0' : '#4f8ea3';
        for (var k = 0; k < 3; k++) ctx.fillRect(Math.round(gx + Math.cos(c.a) * k * 4), Math.round(gy + Math.sin(c.a) * k * 4), 1, 1);
        ctx.fillRect(Math.round(gx + Math.cos(c.a + 0.55) * 8), Math.round(gy + Math.sin(c.a + 0.55) * 8), 1, 1);
        ctx.fillRect(Math.round(gx + Math.cos(c.a - 0.55) * 8), Math.round(gy + Math.sin(c.a - 0.55) * 8), 1, 1);
      }
    }
  }

  /* Wind vane: a needle along the wind and a ribbon that flutters faster with a tailwind. */
  function drawWindVane() {
    if (window.Viewport && Viewport.portrait) return;
    var mobileWide = window.Viewport && Viewport.landscape;
    var x = mobileWide ? 186 : 350, y = mobileWide ? 6 : 4, w = mobileWide ? 176 : 124, h = mobileWide ? 56 : 36;
    var cx = x + (mobileWide ? 22 : 20), cy = y + (mobileWide ? 20 : 15);
    Art.panel(ctx, x, y, w, h, 'hud');
    var a = G.wind || 0;
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i >= 7 ? '#d4a84f' : i >= 4 ? '#efe3c6' : '#9aa7b2';
      ctx.fillRect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i * 0.75), 1, 1);
    }
    ctx.fillStyle = '#f0d089';
    ctx.fillRect(Math.round(cx + Math.cos(a) * 10) + 1, Math.round(cy + Math.sin(a) * 7.5), 1, 1);
    ctx.fillRect(Math.round(cx + Math.cos(a) * 10), Math.round(cy + Math.sin(a) * 7.5) + 1, 1, 1);
    var spd = G.tailwind ? 15 : 8;
    var streakX = mobileWide ? 50 : 48, streakW = mobileWide ? 22 : 6;
    for (var r = 0; r < 6; r++) {
      var off = Math.round(Math.sin(G.time * spd + r * 0.85) * 1.8);
      ctx.fillStyle = G.tailwind ? (r & 1 ? '#d4a84f' : '#f0d089') : G.headwind ? (r & 1 ? '#c1121f' : '#f4a3a3') : (r & 1 ? '#9aa7b2' : '#efe3c6');
      ctx.fillRect(x + streakX + r * 9, cy - 2 + off, streakW, 2);
    }
    var wr = (window.UI && UI.windRelation) ? UI.windRelation(G) : { key: G.tailwind ? 'tailwind' : G.headwind ? 'headwind' : 'crosswind', text: G.tailwind ? 'TAILWIND +25%' : G.headwind ? 'HEADWIND -18%' : 'CROSSWIND', short: G.tailwind ? 'TAILWIND' : G.headwind ? 'HEADWIND' : 'CROSSWIND', color: G.tailwind ? 'brass' : G.headwind ? 'red' : 'steel' };
    if (mobileWide) {
      Art.text(ctx, wr.short, x + 10, y + 36, { color: wr.color, scale: 2, shadow: 'dark' });
      return;
    }
    Art.text(ctx, wr.text, x + 6, y + 24, { color: wr.color, shadow: 'dark' });
  }

  /* WATCH VOYAGE and TRIM SAILS now live in Extras.hudSpots so they stack cleanly
     with the other action buttons; only timed voyage encounter prompts draw here. */
  function drawExpeditionChips(ctx) {
    if (window.Expedition) {
      if (Expedition.drawMarkers) Expedition.drawMarkers(ctx, G);
      var eh = Expedition.drawEventBanner(ctx);
      for (var ei = 0; ei < eh.length; ei++) G.hotspots.push(eh[ei]);
    }
  }

  /* hard-edged dithered diamond glow for the buffer: never a radial gradient */
  function atmoGlow(cx, cy, r, col, colCore, ph) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(1, Math.round(r));
    var core = r * 0.45;
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var q = Math.abs(dx) + Math.abs(dy);
      if (q > r || ((dx + dy + (ph || 0)) & 1)) continue;
      ctx.fillStyle = q <= core && colCore ? colCore : col;
      ctx.fillRect(cx + dx, cy + dy, 1, 1);
    }
  }
  function drawAtmosphere() {
    var vw = VW(), vh = VH();
    var w = G.atmoW, z = camZoom();
    /* Wilds: low cloud shadows sliding across the sea, three stepped dither bars */
    if (w[2] > 0.01) {
      for (var ci = 0; ci < 3; ci++) {
        var cx = ((G.time * 12 + ci * 190) % (vw + 300)) - 150;
        var cy = 110 + ci * 60;
        for (var cj = 0; cj < 3; cj++) {
          var cw = 132 - cj * 30;
          ctx.fillStyle = 'rgba(8,14,24,' + ((0.06 + 0.02 * cj) * w[2]).toFixed(3) + ')';
          for (var cxp = 0; cxp < cw; cxp += 4) {
            for (var cyp = 0; cyp < 6; cyp += 2) {
              if (((cxp >> 2) + (cyp >> 1) + cj + ci) & 1) continue;
              ctx.fillRect(Math.round(cx - cw / 2 + cxp), cy - 16 + cj * 8 + cyp, 4, 2);
            }
          }
        }
      }
    }
    /* Roar: caldera smoke rising on every volcanic island, blocky pixel puffs */
    if (w[3] > 0.01) {
      for (var ii = 0; ii < World.islands.length; ii++) {
        var is = World.islands[ii];
        if (is.decor || is.region !== 'roar') continue;
        var sx2 = vw / 2 + (is.parts[0].x - G.cam.x) * z;
        var sy2 = vh / 2 + (is.parts[0].y - G.cam.y) * z;
        if (sx2 < -160 || sx2 > vw + 160 || sy2 < -180 || sy2 > vh + 200) continue;
        for (var k = 0; k < 7; k++) {
          var rise = (G.time * 9 + k * 15 + ii * 5) % 105;
          var py = sy2 - 44 - rise;
          var px = sx2 + Math.sin(G.time * 0.6 + k * 1.3 + ii) * (5 + rise * 0.08);
          var rad = 3 + Math.round(rise * 0.06);
          ctx.fillStyle = 'rgba(78,80,86,' + ((0.22 - k * 0.024) * w[3]).toFixed(3) + ')';
          ctx.fillRect(Math.round(px - rad), Math.round(py - rad), rad * 2, rad);
          ctx.fillRect(Math.round(px - rad + 2), Math.round(py), Math.max(2, rad * 2 - 4), Math.max(2, rad));
          ctx.fillStyle = 'rgba(120,120,124,' + ((0.12 - k * 0.012) * w[3]).toFixed(3) + ')';
          ctx.fillRect(Math.round(px - rad + 2), Math.round(py - rad + 1), Math.max(2, rad), 2);
        }
      }
    }
    /* regional sunlight / gloom / volcanic haze */
    var r = 0, g = 0, b = 0, al = 0;
    for (var t = 0; t < 5; t++) { r += ATMO_TINT[t][0] * w[t]; g += ATMO_TINT[t][1] * w[t]; b += ATMO_TINT[t][2] * w[t]; al += ATMO_TINT[t][3] * w[t]; }
    ctx.fillStyle = 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + al.toFixed(3) + ')';
    ctx.fillRect(0, 0, vw, vh);
    if (window.Frost) Frost.drawFx(ctx, G, w[4]);
    /* weather particles */
    for (var i = 0; i < G.weather.length; i++) {
      var p = G.weather[i];
      var a = Math.min(1, p.life / (p.type === 'rain' ? 0.55 : p.max));
      if (p.type === 'gull') {
        var flap = Math.sin(G.time * 9 + i) * 2;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * a).toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - 3, p.y + flap); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 3, p.y + flap);
        ctx.stroke();
      } else if (p.type === 'rain') {
        ctx.fillStyle = 'rgba(190,212,224,' + (0.40 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 1, 6);
      } else if (p.type === 'mist') {
        ctx.fillStyle = 'rgba(150,168,178,' + (0.10 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 30, 2);
      } else if (p.type === 'ash') {
        ctx.fillStyle = 'rgba(198,198,194,' + (0.55 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      } else if (p.type === 'ember') {
        ctx.fillStyle = 'rgba(255,160,30,' + (0.9 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 1, 2);
        ctx.fillStyle = 'rgba(255,220,120,' + (0.5 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 1, 1);
      } else if (p.type === 'pollen') {
        ctx.fillStyle = 'rgba(255,225,130,' + (0.55 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 1, 1);
      } else if (p.type === 'leaf') {
        ctx.fillStyle = 'rgba(120,160,80,' + (0.6 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 2, 1);
      } else if (p.type === 'spray') {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.65 * a).toFixed(2) + ')';
        ctx.fillRect(p.x, p.y, 2, 1);
      }
    }
    /* Wilds: warm storm-lantern glow on docks, a dithered diamond pool */
    if (w[2] > 0.05 && World.lanterns) {
      var lr2 = Math.round(15 * Math.min(1.4, Math.max(0.6, z)));
      var lph = Math.floor(G.time * 3) % 2;
      ctx.globalCompositeOperation = 'lighter';
      for (var li = 0; li < World.lanterns.length; li++) {
        var lp = World.lanterns[li];
        var lx = W / 2 + (lp.x - G.cam.x) * z, ly = H / 2 + (lp.y - 14 - G.cam.y) * z;
        if (lx < -20 || lx > W + 20 || ly < -20 || ly > H + 20) continue;
        atmoGlow(lx, ly, lr2, 'rgba(255,170,70,0.12)', 'rgba(255,200,100,0.16)', lph);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    /* lava scorch flash */
    if (G.burnFlash > 0) {
      ctx.fillStyle = 'rgba(200,34,10,' + (G.burnFlash * 0.42).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* Open-sea pass: regional ocean colour + animated wave pattern only.
     Every island pixel comes from the island's committed ground.png blitted at 1:1. */
  var hiBuf = document.createElement('canvas'), hctx = null;
  var islandArt = {}, artOrder = [];
  var ART_MAX = 5;
  function drawOcean(x0, y0, x1, y1) {
    var z = camZoom(), wf = Math.floor(G.time * 3) % 4;
    if (z < 0.03) {
      ctx.fillStyle = '#184e77';
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      return;
    }
    var vw = VW(), vh = VH();
    var hbw = vw * DENSITY, hbh = vh * DENSITY;
    if (hiBuf.width !== hbw || hiBuf.height !== hbh) { hiBuf.width = hbw; hiBuf.height = hbh; hctx = null; }
    if (!hctx) { hctx = hiBuf.getContext('2d'); hctx.imageSmoothingEnabled = false; hctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0); }
    var camX = G.cam.x, camY = G.cam.y;
    function EX(wx) { return Math.round((wx - camX) * z + vw / 2); }
    function EY(wy) { return Math.round((wy - camY) * z + vh / 2); }
    hctx.fillStyle = '#1d6f8b';
    hctx.fillRect(0, 0, vw, vh);
    var tx0 = Math.max(0, Math.floor(x0 / 16) - 1), ty0 = Math.max(0, Math.floor(y0 / 16) - 1);
    var tx1 = Math.min(World.N - 1, Math.floor(x1 / 16) + 1), ty1 = Math.min(World.N - 1, Math.floor(y1 / 16) + 1);
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var px = tx * 16, py = ty * 16;
      var sx = EX(px), sy = EY(py), sx2 = EX(px + 16), sy2 = EY(py + 16);
      var w = Math.max(1, sx2 - sx), h = Math.max(1, sy2 - sy);
      if (sx > vw || sy > vh || sx + w < 0 || sy + h < 0) continue;
      var oc = Art.ocean(World.regionWeights(px + 8, py + 8));
      hctx.fillStyle = oc.deep;
      hctx.fillRect(sx, sy, w, h);
    }
    /* layered GBA open-sea waves: multi-tone troughs, rolling whitecaps and drifting foam.
       Anchored to world cells so the swell stays locked to the chart while panning. */
    var waveT = G.time || 0;
    var cellW = 46, cellH = 26;
    var wx0 = Math.floor(x0 / cellW) - 1, wx1 = Math.floor(x1 / cellW) + 1;
    var wy0 = Math.floor(y0 / cellH) - 1, wy1 = Math.floor(y1 / cellH) + 1;
    if ((wx1 - wx0) * (wy1 - wy0) < 900) {
      for (var cy = wy0; cy <= wy1; cy++) {
        for (var cx = wx0; cx <= wx1; cx++) {
          var hsh = ((Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263)) >>> 0);
          hsh = Math.imul(hsh ^ (hsh >>> 13), 1274126177) >>> 0;
          var rnd1 = ((hsh ^ (hsh >>> 16)) >>> 0) / 4294967296;
          var rnd2 = ((Math.imul(hsh, 2654435761) >>> 0) % 1000) / 1000;
          var wwx = (cx + 0.12 + rnd1 * 0.76) * cellW + Math.sin(waveT * 0.5 + cy * 1.3 + cx) * 5;
          var wwy = (cy + 0.2 + rnd2 * 0.6) * cellH + Math.sin(waveT * 0.9 + cx * 0.7) * 2;
          var wsx = EX(wwx), wsy = EY(wwy);
          if (wsx < -40 || wsx > vw + 40 || wsy < -20 || wsy > vh + 20) continue;
          var wl = Math.max(4, Math.round((10 + rnd1 * 14) * Math.max(0.5, z * 1.6)));
          var wh = Math.max(1, Math.round(Math.max(1, z * 2.2)));
          var phase = (waveT * (0.35 + rnd2 * 0.3) + rnd1) % 1;
          if (Math.sin(phase * Math.PI) < 0.25) continue;
          hctx.fillStyle = 'rgba(10,48,66,.34)';
          hctx.fillRect(wsx - wl, wsy + wh, wl * 2, wh);
          hctx.fillStyle = 'rgba(126,206,228,.30)';
          hctx.fillRect(wsx - wl + 2, wsy, Math.round(wl * 1.5), wh);
          if (rnd2 > 0.45) {
            hctx.fillStyle = 'rgba(233,251,255,.52)';
            hctx.fillRect(wsx - Math.round(wl * 0.4), wsy - wh, Math.round(wl * 0.7), wh);
            if (rnd2 > 0.78) hctx.fillRect(wsx + Math.round(wl * 0.2), wsy - wh * 2, Math.max(2, Math.round(wl * 0.25)), wh);
          }
        }
      }
    }
    ctx.save(); ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hiBuf, 0, 0, hiBuf.width, hiBuf.height, 0, 0, vw, vh);
    ctx.restore();
  }

  /* Lazy LRU loader for maps/<slug>/ground.png. Never substitutes procedural shapes:
     while an image streams in the cell is simply open water. */
  function touchArtOrder(id) {
    for (var i = 0; i < artOrder.length; i++) if (artOrder[i] === id) { artOrder.splice(i, 1); break; }
    artOrder.push(id);
    evictIslandArt();
  }
  function evictIslandArt() {
    var live = {};
    if (window.World && G && G.cam) {
      World.islandsInView(G.cam.x - 700, G.cam.y - 500, G.cam.x + 700, G.cam.y + 500).forEach(function (is) { live[is.id] = 1; });
    }
    while (artOrder.length > ART_MAX) {
      var drop = null;
      for (var i = 0; i < artOrder.length; i++) if (!live[artOrder[i]]) { drop = artOrder.splice(i, 1)[0]; break; }
      if (drop === null) break;
      var old = World.islandById(drop);
      if (old) old.img = null;
      delete islandArt[drop];
    }
  }
  function ensureIslandArt(is) {
    if (!is || !is.artUrl) return null;
    var e = islandArt[is.id];
    if (e) return e.state === 2 ? e.img : null;
    if (typeof Image === 'undefined') return null;
    var img = new Image();
    e = islandArt[is.id] = { img: img, state: 1 };
    img.onload = function () { e.state = 2; is.img = img; touchArtOrder(is.id); };
    img.onerror = function () { e.state = 3; is.img = null; };   /* no fallback: audit catches missing art */
    img.src = is.artUrl;
    return null;
  }
  function drawRasterIslands(x0, y0, x1, y1) {
    var near = World.islandsInView(x0 - 480, y0 - 360, x1 + 480, y1 + 360);
    for (var n = 0; n < near.length; n++) ensureIslandArt(near[n]);
    ctx.imageSmoothingEnabled = false;
    var visible = World.islandsInView(x0, y0, x1, y1);
    for (var i = 0; i < visible.length; i++) {
      var is = visible[i];
      var img = ensureIslandArt(is);
      if (!img || !img.width) continue;
      var sx = 0, sy = 0, sw = is.w, sh = is.h, dx = is.x0, dy = is.y0;
      if (dx < x0) { var cx0 = Math.floor(x0 - dx); sx += cx0; sw -= cx0; dx += cx0; }
      if (dy < y0) { var cy0 = Math.floor(y0 - dy); sy += cy0; sh -= cy0; dy += cy0; }
      if (dx + sw > x1) sw = Math.ceil(x1 - dx);
      if (dy + sh > y1) sh = Math.ceil(y1 - dy);
      if (sw <= 0 || sh <= 0) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, sw, sh);
    }
  }

  function drawEntitiesAndProps(x0, y0, x1, y1) {
    var list = [];
    /* living-world actors (sea trails, markers) + the captain's sloop; no island prop scatter */
    if (window.Extras) Extras.fieldList(list, x0, y0, x1, y1);
    /* one Y-sorted list: props, crew/NPCs and the sloop */
    var cap = G.mode === 'sail' ? captainShip() : null;
    if (cap) list.push({ y: G.sloop.y, mate: { name: cap.name, cosmetics: cap.cosmetics, ship: { x: G.sloop.x, y: G.sloop.y, angle: G.sloop.angle } } });
    else list.push({ y: G.sloop.y, sloop: 1 });
    /* crewmates from this world: last published ship position, drawn with their own hull and a name tag */
    if (G.mode === 'sail' && window.Crew && Crew.inWorld && Crew.inWorld()) {
      Crew.friends().forEach(function (f) {
        if (captainShip() === f) return;
        var sh = f && f.real && !f.aboard && f.ship;
        if (!sh || typeof sh.x !== 'number' || sh.x < x0 - 60 || sh.x > x1 + 60 || sh.y < y0 - 60 || sh.y > y1 + 60) return;
        list.push({ y: sh.y, mate: f });
      });
    }
    function drawEntity(e) {
      if (e.sloop) drawSloop();
      else if (e.mate) drawMate(e.mate);
      else drawProp(e);
    }
    list.sort(function (a, b) { return a.y - b.y; });
    for (var k = 0; k < list.length; k++) drawEntity(list[k]);
  }

  function drawProp(p) {
    if (p.rasterHide) return;
    if (p.type === 'field') { Extras.drawActor(ctx, p.a, G.time); return; }
    if (p.type === 'npc') {
      var frames = Art.npc[p.npc];
      if (!frames) return;
      var f = Math.abs(Math.floor(G.time * 1.4 + (p.x % 7))) % frames.length;
      var img = frames[f] || frames[0];
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(p.x - 6, p.y - 2, 13, 3);
      ctx.drawImage(img, Math.round(p.x - 16), Math.round(p.y - 39));
      return;
    }
    var art = Art.PROP[p.art];
    if (!art) return;
    if (p.type === 'crystal' && G.atmoW[3] > 0.25) {
      ctx.globalCompositeOperation = 'lighter';
      atmoGlow(p.x, p.y - 18, 13, 'rgba(255,110,20,0.11)', 'rgba(255,150,40,0.14)', Math.floor(G.time * 4) % 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    var img = art.c;
    if (p.art2 && Math.floor(G.time * 0.8 + (p.x % 5)) % 2 === 0) img = Art.PROP[p.art2].c;
    var veg = p.type === 'palm' || p.type === 'fern' || p.type === 'bush' || p.type === 'hibiscus' || p.type === 'coral';
    var sc = (p.scale || 1) * (veg && camZoom() < 0.08 ? 2.2 : 1);
    var ox = Math.round(p.x - art.ax * sc), oy = Math.round(p.y - art.ay * sc);
    /* wind: palm canopies, hanging signs and pier banners move one whole pixel */
    if (window.Ambient) ox += Ambient.sway(p, G);
    /* crisp contact shadow on the true ground point, 2px, no gradient */
    if (art.h > 6 && !art.noShadow) {
      var sw = Math.max(5, Math.round(art.w * 0.62 * sc));
      ctx.fillStyle = '#0f1a22';
      ctx.fillRect(Math.round(p.x - sw / 2), Math.round(p.y) - 2, sw, 2);
    }
    if (p.rot) {
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.scale(-sc, sc);
      ctx.drawImage(img, -art.ax, -art.ay);
      ctx.restore();
    } else if (sc !== 1) {
      ctx.drawImage(img, ox, oy, Math.round(art.w * sc), Math.round(art.h * sc));
    } else {
      ctx.drawImage(img, ox, oy);
    }
    if (window.Ambient) Ambient.prop(ctx, p, art, ox, oy, sc, G);
  }

  /* one hull scale for the open sea, crewmates and the moored berth: a sloop reads at about 2.5 rowboats long against the painted piers */
  var SEA_SHIP_SCALE = 1.2;
  function drawMate(f) {
    var sh = f.ship, bob = Math.sin(G.time * 2.0 + sh.x * 0.01) * 1.2;
    var sailing = f.voyage && (f.voyage.status === 'sailing' || f.voyage.status === 'under_attack');
    var flip = Math.cos(sh.angle || 0) >= 0, ok = false;
    try {
      if (window.ShipRaster) {
        var spec = (f.cosmetics && f.cosmetics.ship) || Cosmetics.shipSpec();
        ShipRaster.water(ctx, spec, sh.x, sh.y + 6 + bob, SEA_SHIP_SCALE, { flip: flip, wake: !!sailing });
        ok = ShipRaster.draw(ctx, spec, sh.x, sh.y + 6 + bob, SEA_SHIP_SCALE, { mode: sailing ? 'sail' : 'moored', frame: ShipRaster.frame(G.time * 1.35), time: G.time, flip: flip });
      }
    } catch (e) { ok = false; }
    if (!ok) { ctx.fillStyle = '#efe3c6'; ctx.fillRect(Math.round(sh.x - 6), Math.round(sh.y - 10 + bob), 12, 10); }
    var nm = String(f.name || 'PIRATE').toUpperCase().slice(0, 14), tw = Art.textWidth ? Art.textWidth(nm) : nm.length * 6;
    ctx.fillStyle = 'rgba(20,16,13,.7)'; ctx.fillRect(Math.round(sh.x - tw / 2 - 3), Math.round(sh.y - 64), tw + 6, 11);
    Art.text(ctx, nm, Math.round(sh.x), Math.round(sh.y - 62), { color: f.voyage && f.voyage.status === 'under_attack' ? 'red' : 'gold', align: 'center', shadow: 'dark' });
  }

  function drawSloop() {
    var s = G.sloop;
    var bob = Math.sin(G.time * 2.2) * 1.2;
    var moving = (s.sail | 0) > 0 && Math.abs(s.speed) > 2.5;
    var flip = Math.cos(s.angle) >= 0;
    var drewRaster = false;
    /* 3/4 Sea Chart / Open-Ocean view: the captain's 3-layer modular ship (hull + wheel/capstan/cannons + sails/figurehead).
       Furled sails at anchor and in port, 3-frame billowing sails under way. Whole pixels only. */
    if (window.ShipRaster && window.Cosmetics) {
      var spec = Cosmetics.shipSpec();
      var sc = SEA_SHIP_SCALE;
      /* per-hull waterline seat + foam wash, wake trailing behind the stern */
      ShipRaster.water(ctx, spec, s.x, s.y + 6 + bob, sc, { flip: flip, wake: moving });
      drewRaster = ShipRaster.draw(ctx, spec, s.x, s.y + 6 + bob, sc, {
        mode: moving ? 'sail' : 'moored',
        frame: ShipRaster.frame(G.time * 1.35),
        time: G.time,
        flip: flip,
        crew: Cosmetics.framePal ? Cosmetics.framePal() : null
      });
    }
    if (!drewRaster) {
      /* legacy procedural fallback until the raster sprites finish decoding */
      var idx = ((Math.round(s.angle / (Math.PI / 8)) % 16) + 16) % 16;
      var set = Art.sloop.sets[idx];
      if (!set) return;
      var sailFrame = [0, 1, 2][Math.min(2, Math.max(0, s.sail | 0))] || 0;
      var half = Art.sloop.size / 2;
      var px = Math.round(s.x - half), py = Math.round(s.y - half + bob);
      if (Math.abs(s.speed) < 4) {
        ctx.fillStyle = 'rgba(202,240,248,.20)';
        ctx.fillRect(Math.round(s.x - 46), Math.round(s.y - 2), 10, 2);
      }
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      var layerSet = Art.sloop.layers && Art.sloop.layers[idx] && Art.sloop.layers[idx][sailFrame];
      if (layerSet && layerSet.hull && layerSet.equipment && layerSet.sails) {
        ctx.drawImage(layerSet.hull, px, py, Art.sloop.size, Art.sloop.size);
        ctx.drawImage(layerSet.equipment, px, py, Art.sloop.size, Art.sloop.size);
        ctx.drawImage(layerSet.sails, px, py, Art.sloop.size, Art.sloop.size);
      } else {
        var img = set[sailFrame];
        if (img) ctx.drawImage(img, px, py);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    /* deck cargo */
    var chests = s.chests;
    for (var i = 0; i < chests.length && i < 4; i++) {
      var lx = -20 + (i % 2) * 12, ly = -7 + Math.floor(i / 2) * 11;
      var rx = lx * Math.cos(s.angle) - ly * Math.sin(s.angle);
      var ry = lx * Math.sin(s.angle) + ly * Math.cos(s.angle);
      var cargo = chests[i];
      var csc = Art.PROP[cargo && cargo.ashen ? 'chest_small_ashen' : 'chest_small'] || Art.PROP.chest_small;
      ctx.drawImage(csc.c, Math.round(s.x + rx - csc.ax), Math.round(s.y + ry - csc.ay + bob));
    }
    if (window.Pets) Pets.drawBow(ctx, s, bob, G.time);
    /* No loose badge above the rig: the furled sail and hull wash already read as moored,
       and the old floating anchor icon detached from the mast over sails during cast-off. */
    ctx.restore();
  }

  /* ---------------- boot ---------------- */
  /* Integer scale only: every art pixel maps to a whole number of device pixels, so GBA pixels stay
     crisp (no half-pixel shimmer on iPads and desktops). Below 1x the game letterboxes via CSS. */
  function resize() {
    var m = window.Viewport ? Viewport.measure() : { mobile: false, w: W, h: H };
    if (window.Viewport) Viewport.setBody();
    var vw = m.vw || window.innerWidth, vh = m.vh || window.innerHeight;
    if (m.mobile) {
      /* mobile: 2x retina backing buffer matches the logical glass aspect so the viewport fills edge to edge */
      if (canvas.width !== m.w * DENSITY || canvas.height !== m.h * DENSITY) { canvas.width = m.w * DENSITY; canvas.height = m.h * DENSITY; }
      canvas.style.width = vw + 'px';
      canvas.style.height = vh + 'px';
    } else {
      /* desktop: 2x backing at integer CSS scale, every logical art pixel maps to a whole pixel block */
      if (canvas.width !== W * DENSITY || canvas.height !== H * DENSITY) { canvas.width = W * DENSITY; canvas.height = H * DENSITY; }
      var fit = Math.min(vw / W, vh / H);
      if (fit >= 1) {
        var k = Math.max(1, Math.floor(fit));
        canvas.style.width = (W * k) + 'px';
        canvas.style.height = (H * k) + 'px';
      } else {
        canvas.style.width = Math.floor(W * fit) + 'px';
        canvas.style.height = Math.floor(H * fit) + 'px';
      }
    }
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.mozImageSmoothingEnabled = false;
      ctx.webkitImageSmoothingEnabled = false;
      ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    }
    if (window.IslandDiorama && IslandDiorama.onViewport) IslandDiorama.onViewport();
  }

  /* The next frame is booked first and each stage is guarded, so one thrown error can never freeze
     the game. Each distinct message is logged once. */
  var loopErrors = {};
  function guarded(stage, fn) {
    try { fn(); } catch (e) {
      var key = stage + ':' + (e && e.message);
      if (!loopErrors[key]) { loopErrors[key] = 1; console.error('[loop] ' + stage + ' failed: ' + (e && e.stack || e)); }
    }
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (ts - (loop.last || ts)) / 1000);
    loop.last = ts;
    G.bobTime += dt;
    guarded('update', function () { update(dt); });
    guarded('render', render);
    guarded('postFx', function () { if (window.Extras && Extras.postFx) Extras.postFx(ctx, canvas, G.time); });
  }

  function init() {
    canvas = document.getElementById('screen');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    ctx.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

    try { G.hasSave = !!localStorage.getItem(SAVE_KEY); } catch (e) { G.hasSave = false; }
    if (G.hasSave) load();
    /* a voyage still sailing keeps CONTINUE on the title even if the game save is missing */
    try { var cr = JSON.parse(localStorage.getItem('keg_lords.crew.v1') || 'null'); if (cr && cr.voyage) G.hasSave = true; } catch (e) { }

    bindInput();
    if (window.Crew) { Crew.onToast(addToast); Crew.onAshore(toSeaDog); }
    document.getElementById('btnSpy').classList.toggle('hidden', !G.upgrades.spy);
    document.getElementById('musicLabel').textContent = G.music ? 'MUSIC' : 'MUTED';

    /* preload the opening island art so casting off from the intro is seamless */
    if (World.islandById) { ensureIslandArt(World.islandById('merrick')); ensureIslandArt(World.islandById('plunder')); }
    /* place ship on valid water */
    if (!G.hasSave) {
      G.sloop.x = World.spawn.x; G.sloop.y = World.spawn.y; G.sloop.angle = World.spawn.angle;
      G.player.x = World.spawn.walk.x; G.player.y = World.spawn.walk.y;
    } else {
      G.sloop.angle = G.sloop.angle || World.spawn.angle;
    }
    var sp = findWaterNear(G.sloop.x, G.sloop.y);
    G.sloop.x = sp.x; G.sloop.y = sp.y;
    G.cam.x = G.sloop.x; G.cam.y = G.sloop.y;
    G.state = 'title';
    if (window.Expedition) { try { Expedition.resume(); } catch (e) { } }

    /* first gesture unlocks audio */
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, function () { ensureAudio(); }, { once: true, passive: true });
    });

    requestAnimationFrame(loop);
  }

  window.Game = {
    randomMap: randomMap,
    nextGoalTap: nextGoalTap, openChartFocus: openChartFocus,
    init: init, pressA: pressA, pressB: pressB, viewZoom: camZoom,
    modalOpen: modalOpen, clearInput: clearInput,
    save: save, load: load, newGame: newGame,
    ensureLead: ensureLead, requestLead: requestLead, completeMapAt: completeMapAt,
    stageComplete: stageComplete, openBattle: openBattle, openDeck: openDeck,
    signVoyage: signVoyage, cancelCourseTap: cancelCourseTap, buyItem: buyItem, equipItem: equipItem,
    donate: donate, equipItemById: equipItem, openStage: openStage,
    toast: addToast,
    exploreShore: exploreShore,
    held: function () { return { a: !!G.aHeld, left: !!(keys['KeyA'] || keys['ArrowLeft'] || dirs.left), right: !!(keys['KeyD'] || keys['ArrowRight'] || dirs.right), up: !!(keys['KeyW'] || keys['ArrowUp'] || dirs.up), down: !!(keys['KeyS'] || keys['ArrowDown'] || dirs.down) }; },
    giveMap: function () { var m = randomMap(); if (m) { G.maps.push(m); save(); addToast('A SEALED BOTTLE CHART WASHES ABOARD', 'gold'); } },
    nearSeapost: function () {
      for (var i = 0; i < World.islands.length; i++) { var is = World.islands[i]; if (is.kind === 'seaport' && is.parts && is.parts[0] && Math.hypot(is.parts[0].x - G.sloop.x, is.parts[0].y - G.sloop.y) < 300) return true; }
      return false;
    },
    /* the cloud profile just replaced keg_lords.save.v2 / the wallet: re-read it live */
    reloadFromStorage: function (wallet) {
      if (load()) {
        if (wallet && wallet.shipUpgrades) G.upgrades = wallet.shipUpgrades;
        if (wallet && wallet.factionXp && typeof wallet.factionXp.rep === 'number') G.rep = wallet.factionXp.rep;
        document.getElementById('btnSpy').classList.toggle('hidden', !G.upgrades.spy);
      } else if (wallet) {
        if (wallet.shipUpgrades) G.upgrades = wallet.shipUpgrades;
        if (wallet.factionXp && typeof wallet.factionXp.rep === 'number') G.rep = wallet.factionXp.rep;
      }
      G.hasSave = !!localStorage.getItem(SAVE_KEY);
      if (window.Cosmetics) { try { Art.bakeSloop(G.upgrades.livery || 0, Cosmetics.shipSpec()); } catch (e) { } }
    },
    get state() { return G.state; },
    g: G
  };
})();
