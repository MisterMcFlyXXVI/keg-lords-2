/* Keg Lords — game loop, sailing, digging, trading, input, saves */
(function () {
  'use strict';

  var W = 480, H = 320, SAVE_KEY = 'keg_lords.save.v2';
  var canvas, ctx;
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
    wind: 0.7, tailwind: false, hullWear: 0, scrapeCd: 0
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
        v: 2, gold: G.gold, rep: G.rep, upgrades: G.upgrades, music: G.music,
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
      G.sloop.x = d.sloop.x; G.sloop.y = d.sloop.y; G.sloop.angle = d.sloop.angle;
      G.sloop.sail = d.sloop.sail || 0;
      G.sloop.chests = (d.sloop.chests || []).map(function (c) {
        return typeof c === 'number' ? { tier: c, ashen: false } : { tier: c.tier, ashen: !!c.ashen, curse: c.curse || null };
      });
      G.player.x = d.player.x; G.player.y = d.player.y; G.player.dir = d.player.dir || 'down';
      /* on-foot island walking is retired: every old save wakes on deck */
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
        if (window.UI) UI.bakeMap(m);
        return m;
      });
      Art.bakeSloop(G.upgrades.livery || 0, window.Cosmetics ? Cosmetics.shipSpec() : null);
      G.hasSave = true;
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
    if (window.Crew) { Crew.S.voyage = null; Crew.S.boarding = null; Crew.save(); }
    G.maps = []; G.mapTab = 0; G.carry = null; G.groundChest = null;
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
      if (e.repeat) { if (['KeyM', 'Escape'].indexOf(e.code) >= 0) e.preventDefault(); return; }
      setKey(e.code, true);
      if (e.code === 'KeyZ' || e.code === 'Space') G.aHeld = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
      /* the title menu and the pirate carousel take the arrows first, so a keyboard player
         never falls through to the world movement keys while a menu is open */
      var navKey = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down' }[e.code];
      if (navKey && (G.state === 'title' || G.state === 'pirates')) { e.preventDefault(); navMenu(navKey); return; }
      /* START skips the opening cutscene; START on the beach skips the wake-up beat */
      if (e.code === 'Enter' && (G.state === 'intro' || G.state === 'wake')) {
        e.preventDefault();
        if (window.Intro) { if (G.state === 'wake') Intro.finish(); else Intro.skip(); }
        return;
      }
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
      } else if (e.code === 'ArrowLeft' && (G.state === 'map')) { G.mapTab = Math.max(0, G.mapTab - 1); Chiptune.sfx('ui'); }
      else if (e.code === 'ArrowRight' && (G.state === 'map')) { G.mapTab = Math.min(G.maps.length + 2, G.mapTab + 1); Chiptune.sfx('ui'); }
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
        e.preventDefault(); ensureAudio(); btn.classList.add('on');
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
    ba.addEventListener('pointerdown', function (e) { e.preventDefault(); ba.classList.add('on'); G.aHeld = true; ensureAudio(); pressA(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { ba.addEventListener(ev, function () { ba.classList.remove('on'); G.aHeld = false; if (G.state === 'extra') Extras.releaseA(); }); });
    bb.addEventListener('pointerdown', function (e) { e.preventDefault(); bb.classList.add('on'); ensureAudio(); pressB(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { bb.addEventListener(ev, function () { bb.classList.remove('on'); }); });
    document.getElementById('btnMap').addEventListener('click', function (e) { e.preventDefault(); ensureAudio(); toggleMap(); });
    document.getElementById('btnMusic').addEventListener('click', function (e) {
      e.preventDefault(); ensureAudio();
      G.music = !G.music;
      Chiptune.setMusic(G.music);
      document.getElementById('musicLabel').textContent = G.music ? 'MUSIC' : 'MUTED';
      save();
    });
    document.getElementById('btnSpy').addEventListener('click', function (e) {
      e.preventDefault();
      if (!G.upgrades.spy) { addToast('BUY A SPYGLASS AT THE SHIPWRIGHT', 'red'); return; }
      G.spyView = !G.spyView;
      Chiptune.sfx('ui');
    });
    document.getElementById('btnSpy').classList.add('hidden');

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      ensureAudio();
      var r = canvas.getBoundingClientRect();
      var vx = (e.clientX - r.left) / r.width * W;
      var vy = (e.clientY - r.top) / r.height * H;
      handleTap(vx, vy);
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    /* iOS suspends WebAudio when Safari is backgrounded: park the scheduler, then wake the
       context and rebuild it when the player comes back (no tap needed). */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        save();
        try { Chiptune.pause(); } catch (e) { }
      } else if (audioReady) {
        try { Chiptune.resume(); } catch (e) { }
      }
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted && audioReady) { try { Chiptune.resume(); } catch (er) { } } });
    window.addEventListener('pagehide', function () { save(); if (window.Crew) Crew.save(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { save(); if (window.Crew) Crew.save(); return; }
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
    var s = r && r.width ? r.width / W : 1;
    return Math.max(24, Math.min(72, Math.ceil(46 / Math.max(0.2, s))));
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

  function handleTap(vx, vy) {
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
    if (G.state === 'voyagelog') { G.state = 'play'; Chiptune.sfx('ui'); return; }
    if ((G.state === 'intro' || G.state === 'wake') && window.Intro) { Intro.tap(vx, vy); return; }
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
    var h = hotspotAt(G.hotspots, vx, vy);
    if (!h) return;
    if (h.fn) { h.fn(vx, vy); return; }
    switch (h.act) {
      case 'close': closeOverlay(); break;
      case 'voyage': case 'crew': G.state = h.act; Chiptune.sfx('ui'); break;
      case 'tab': G.mapTab = h.index; Chiptune.sfx('ui'); break;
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
      case 'battle': openBattle(null); break;
      case 'battle2': openBattle(h.owner); break;
      case 'stage': openStage(); break;
      case 'deck': openDeck(); break;
      case 'cinematic': if (window.Expedition) Expedition.setCinematic(true); break;
      case 'cinemaoff': if (window.Expedition) Expedition.setCinematic(false); break;
      case 'logclose': G.state = 'play'; break;
      case 'courseAt': if (window.Expedition) { var isl = Expedition.chartIslandAt(vx, vy); if (isl) Expedition.startCourse(isl.id); else addToast('TAP AN ISLAND DOT', 'grey'); } break;
      case 'galley': Extras.open('galley'); break;
      case 'emissary': if (window.Emissary) Emissary.open(); break;
      case 'pick': if (window.Emissary && G.state === 'emissary') Emissary.act({ act: 'pick', index: h.index }); break;
      case 'raise': case 'lower': if (window.Emissary && G.state === 'emissary') Emissary.act({ act: h.act }); break;
      case 'fish': openFishing(); break;
      case 'spy': G.spyView = !G.spyView; G.state = 'play'; Chiptune.sfx('ui'); addToast(G.spyView ? 'SPYGLASS UP' : 'SPYGLASS DOWN', 'teal'); break;
      case 'mapdeck': G.state = 'map'; G.mapTab = 0; Chiptune.sfx('map'); break;
      case 'pack': Extras.openHub(0); break;
      case 'pets': Extras.openHub(4); break;
      case 'stairs': if (Extras.legendUnlocked()) Legend.open(); else { Chiptune.sfx('error'); addToast('ONLY PIRATE LEGENDS KNOW THESE STAIRS', 'grey'); } break;
      case 'mate': assignMate(); break;
      case 'board':
        if (Crew.boardAsMate(h.owner)) { addToast('ABOARD AS FIRST MATE', 'gold'); openDeck(); }
        break;
      case 'unboard': Crew.unboard(); addToast('BACK ON YOUR OWN DECK', 'teal'); break;
      case 'barrel': if (Screens.deckBarrel(G)) { Chiptune.sfx('pickup'); addToast('SUPPLIES STOWED', 'gold'); } break;
    }
  }

  function toggleMap() {
    if (G.state === 'extra') { Extras.back(); return; }
    if (G.state === 'map') { G.state = 'play'; }
    else if (G.state === 'play' || G.state === 'dialog' || G.state === 'shop' || G.state === 'tavern' || G.state === 'tally' || G.state === 'deck' || G.state === 'voyage' || G.state === 'crew') {
      G.state = 'map'; G.dialog = null; G.tally = null; G.deckHold = false; Chiptune.sfx('map');
    }
  }
  function closeOverlay() {
    if (G.state === 'intro') { if (window.Intro) Intro.skip(); return; }
    if (G.state === 'wake') { if (window.Intro) Intro.finish(); return; }
    if (G.state === 'pirates') { if (window.Pirate) Pirate.back(); return; }
    if (G.state === 'extra') { Extras.back(); return; }
    if (G.state === 'battle') { return; }
    if (G.state === 'stage') { Stages.abandon(); return; }
    if (G.state === 'map' || G.state === 'shop' || G.state === 'tavern' || G.state === 'tally'
      || G.state === 'deck' || G.state === 'voyage' || G.state === 'crew' || G.state === 'voyagelog') {
      G.state = 'play'; G.tally = null; G.deckHold = false; Chiptune.sfx('ui');
    } else if (G.state === 'dialog') { G.dialog = null; G.state = 'play'; }
  }

  /* the opening menu: the d-pad moves the focus, [A] takes the focused row, a tap does both */
  function titleAct(act) {
    if (act === 'account') { if (window.Account) Account.open(); return; }
    if (act === 'new') { if (window.Pirate) Pirate.open(); else newGame(); return; }
    if (act === 'continue') { if (load()) { G.state = 'play'; addToast('WELCOME BACK, CAPTAIN', 'gold'); } else newGame(); }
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
    if (G.state === 'map' && (dir === 'left' || dir === 'right')) {
      var tab = clamp((G.mapTab | 0) + (dir === 'left' ? -1 : 1), 0, G.maps.length + 2);
      if (tab !== G.mapTab) { G.mapTab = tab; Chiptune.sfx('ui'); }
      return true;
    }
    return false;
  }

  function pressA() {
    ensureAudio();
    if (G.state === 'cinematic') { openDeck(); return; }
    if (G.state === 'voyagelog') { G.state = 'play'; return; }
    if (G.state === 'play' && window.Expedition && Expedition.eventPrompt()) { Expedition.engageEvent(); return; }
    if (G.state === 'intro') { if (window.Intro) Intro.pressA(); return; }
    if (G.state === 'wake') { if (window.Intro) Intro.finish(); return; }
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
    var myVoyage = Crew.voyage();
    if (myVoyage && myVoyage.status === 'under_attack') { openBattle(null); return; }
    doAction();
  }
  function pressB() {
    ensureAudio();
    if (G.state === 'cinematic') { if (window.Expedition) Expedition.setCinematic(false); return; }
    if (G.state === 'voyagelog') { G.state = 'play'; return; }
    if (G.state === 'play' && window.Expedition && Expedition.eventPrompt()) { Expedition.passEvent(); return; }
    if (G.state === 'intro' || G.state === 'wake') { if (window.Intro) { if (G.state === 'wake') Intro.finish(); else Intro.skip(); } return; }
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
    if (G.mode === 'sail') {
      /* sails: stopped -> half -> full -> stopped */
      G.sloop.sail = (G.sloop.sail + 1) % 4;
      G.sloop.anchored = false;
      Chiptune.sfx('sail');
      addToast(window.Arc ? Arc.sailName(G.sloop.sail) : ['SAILS FURLED', 'HALF SAIL', 'FULL SAIL'][G.sloop.sail], 'teal');
      if (G.sloop.sail === 3) addToast('LINE OVER THE STERN: FISH WILL COME', 'gold');
    } else {
      G.player.sprint = !G.player.sprint;
      Chiptune.sfx('ui');
      addToast(G.player.sprint ? 'SPRINT ON' : 'SPRINT OFF', 'teal');
    }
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
    var px = G.mode === 'foot' ? G.player.x : G.sloop.x;
    var py = G.mode === 'foot' ? G.player.y : G.sloop.y;
    return World.islandAt(px, py);
  }

  function activeMap() {
    /* position based: the X itself is what matters, so a dig never soft-locks
       because the pirate stands on a neighbour tile */
    var reach = G.upgrades.shovel ? 40 : 30;
    var best = null, bd = 1e9;
    for (var i = 0; i < G.maps.length; i++) {
      var m = G.maps[i];
      if (m.dug) continue;
      var d = dist(G.player.x, G.player.y, m.x, m.y);
      if (d < reach && d < bd) { bd = d; best = m; }
    }
    return best;
  }

  function nearInteract(kinds) {
    var best = null, bd = 1e9;
    for (var i = 0; i < World.interacts.length; i++) {
      var it = World.interacts[i];
      if (kinds.indexOf(it.kind) < 0) continue;
      var d = dist(G.player.x, G.player.y, it.x, it.y);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }

  function actionLabel(ctx) {
    if (ctx.type === 'shop') return '[A] OPEN SHIPWRIGHT SHOP';
    if (ctx.type === 'bottle') return '[A] READ BOTTLE';
    if (ctx.type === 'gift') return '[A] TAKE TREASURE MAP';
    if (ctx.type === 'vault') return '[A] OPEN THE FORT VAULT';
    if (ctx.type === 'rest') return '[A] ENTER THE GLORIOUS SEA DOG';
    if (ctx.type === 'voyage') return '[A] VOYAGE TABLE';
    return '[A] TALK TO ' + (ctx.it.name || 'PIRATE');
  }

  function getAction() {
    if (G.mode === 'diorama') return { type: 'diorama', label: '[A] INSPECT THE LANDMARK' };
    if (G.mode === 'foot') {
      var sell = nearInteract(['sell']);
      if (G.carry && sell) return { type: 'sell', it: sell, label: '[A] SELL ' + chestName(G.carry) + ' +' + chestGold(G.carry) + 'G' };
      var shore = dist(G.player.x, G.player.y, G.sloop.x, G.sloop.y) < 92;
      if (G.carry && shore) return { type: 'load', label: '[A] LOAD CHEST ON DECK' };
      if (G.groundChest && dist(G.player.x, G.player.y, G.groundChest.x, G.groundChest.y) < 40)
        return { type: 'take', label: '[A] TAKE ' + chestName(G.groundChest) };
      /* the X wins over the sloop and over bottles, so a dig can never be blocked */
      var dm = G.carry ? null : activeMap();
      if (dm) return { type: 'dig', map: dm, label: '[A] DIG FOR TREASURE' };
      var fa = window.Extras ? Extras.fieldAction() : null;
      if (fa) return { type: 'field', fa: fa, label: fa.label };
      /* the closest thing wins: a bottle beside the shop must not block it */
      var ctx = null, cd = 1e9;
      function pick(it, type) {
        if (!it) return;
        var d = dist(G.player.x, G.player.y, it.x, it.y);
        if (d < cd) { cd = d; ctx = { type: type, it: it }; }
      }
      pick(nearInteract(['shop']), 'shop');
      pick(nearInteract(['voyage']), 'voyage');
      pick(nearInteract(['bottle']), 'bottle');
      pick(nearInteract(['vault']), 'vault');
      pick(nearInteract(['rest']), 'rest');
      if (!G.carry) {
        var gift = nearInteract(['mapgift']);
        if (gift && !G.gifts[gift.island]) pick(gift, 'gift');
        pick(nearInteract(['talk']), 'talk');
      }
      var sloopD = dist(G.player.x, G.player.y, G.sloop.x, G.sloop.y);
      if (ctx && (!shore || cd < sloopD)) return { type: ctx.type, it: ctx.it, label: actionLabel(ctx) };
      if (shore) {
        if (G.sloop.chests.length) return { type: 'unload', label: '[A] TAKE CHEST FROM DECK' };
        return { type: 'board', label: '[A] BOARD SLOOP' };
      }
      if (ctx) return { type: ctx.type, it: ctx.it, label: actionLabel(ctx) };
    } else {
      var sfa = window.Extras ? Extras.sailAction() : null;
      if (sfa) return { type: 'field', fa: sfa, label: sfa.label };
      var sh = World.nearestLand(G.sloop.x, G.sloop.y, 150) || World.nearestShore(G.sloop.x, G.sloop.y, 155);
      if (sh) return { type: 'disembark', shore: sh, label: '[A] SURVEY ISLAND (DROP ANCHOR)' };
    }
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
    /* Arc's Message Bottle sits in the sand at the captain's boots: its own [A] prompt wins
       unless the captain is standing at a shop counter */
    if (window.Arc && Arc.prompt) {
      var ap = Arc.prompt();
      if (ap && (!act || act.type !== 'shop')) { ap.fn(); return; }
    }
    if (!act) { Chiptune.sfx('error'); return; }
    switch (act.type) {
      case 'field': act.fa.run(); break;
      case 'disembark': disembark(act.shore); break;
      case 'board':
        G.mode = 'sail';
        G.sloop.sail = 0;
        Chiptune.sfx('sail');
        addToast('ON DECK - PRESS B TO SET SAIL', 'teal');
        save();
        break;
      case 'unload': {
        var carried = G.sloop.chests.pop();
        if (carried) {
          G.carry = { tier: carried.tier, ashen: !!carried.ashen, curse: carried.curse || null, calm: 0, heat: 0 };
          Chiptune.sfx('pickup');
          addToast('CARRYING ' + chestName(G.carry), 'gold');
          save();
        }
        break;
      }
      case 'take':
        G.carry = { tier: G.groundChest.tier, ashen: !!G.groundChest.ashen, curse: G.groundChest.curse || null, calm: 0, heat: 0 };
        G.groundChest = null;
        Chiptune.sfx('pickup');
        addToast('CARRYING ' + chestName(G.carry), 'gold');
        save();
        break;
      case 'load':
        G.sloop.chests.push({ tier: G.carry.tier, ashen: !!G.carry.ashen, curse: G.carry.curse || null });
        Chiptune.sfx('chest');
        addToast('CHEST STOWED ON DECK', 'gold');
        G.carry = null;
        save();
        break;
      case 'sell':
        if (window.Extras && Extras.curseBlock(G.carry)) { Chiptune.sfx('error'); break; }
        sellChest();
        break;
      case 'dig':
        digAt(act.map);
        break;
      case 'bottle':
        readBottle(act.it);
        break;
      case 'gift': {
        G.gifts[act.it.island] = true;
        var hunter = act.it.name === "HUNTER'S CALL";
        var gm = newMap(randomOtherIsland(act.it.island), randomTier());
        if (gm) giveMap(gm);
        if (hunter) say("HUNTER'S CALL", 'hunter', ['THE SEA GIVES UP ITS SECRETS TO THOSE WHO LOOK.', 'A NOTE FROM A FLOATING BARREL NAMES ' + (gm ? gm.label : 'A SPOT') + ' ON ' + (gm ? gm.islandName : 'THE ISLES') + '.', 'DIG IT UP AND SELL IT WHERE YOU LIKE.']);
        else say('GOLD HOARDER', 'hoarder', ['TAKE THIS CHART, PIRATE.', '"X" MARKS THE SPOT ON ' + (gm ? gm.islandName + ', ' + gm.label : 'THE ISLES') + '.', 'DIG DEEP AND BRING THE GOLD BACK HERE.']);
        save();
        break;
      }
      case 'vault': {
        var vid = act.it.island;
        if (G.vaults[vid]) {
          say('FORT VAULT', null, ['THE VAULT IS BARE NOW.', 'THE SKELETONS TOOK EVERYTHING BUT THE DUST.']);
          break;
        }
        G.vaults[vid] = true;
        var fm = newMap(vid, 3);
        if (fm) giveMap(fm);
        Chiptune.sfx('clunk');
        say('FORT VAULT', null, ['THE OLD DOOR GROANS OPEN.', 'A CHARTER IS INSIDE FOR ' + (fm ? fm.label : 'THIS FORT') + '.', 'DIG IT UP BEFORE THE SKELETONS COME BACK.']);
        save();
        break;
      }
      case 'rest':
        G.state = 'tavern';
        Chiptune.sfx('ui');
        break;
      case 'voyage':
        G.state = 'map';
        G.mapTab = G.maps.length + 1;
        Chiptune.sfx('map');
        break;
      case 'shop':
        G.state = 'shop'; G.shopIndex = 0; Chiptune.sfx('ui');
        break;
      case 'talk':
        talkTo(act.it);
        break;
      case 'diorama':
        if (window.IslandDiorama) IslandDiorama.pressA();
        break;
    }
  }

  function randomOtherIsland(exclude) {
    var list = World.islands.filter(function (i) { return !i.decor && i.id !== exclude && (i.treasure || []).length; });
    var pick = list[Math.floor(Math.random() * list.length)];
    return pick ? pick.id : 'crook';
  }

  function digAt(map) {
    if (G.digCooldown > 0) return;
    G.digCooldown = 0.42;
    G.digAnim = 0.38;
    var need = G.upgrades.shovel ? 2 : 4;
    map.strikes++;
    var px = G.player.x + (Math.random() * 20 - 10);
    var py = G.player.y + 2;
    for (var i = 0; i < 9; i++) {
      spawnParticle(px + (Math.random() * 12 - 6), py, (Math.random() * 60 - 30), -30 - Math.random() * 60, '#e09f3e', 2, 0.5, 220);
    }
    if (map.strikes >= need) {
      Chiptune.sfx('clunk');
      setTimeout(function () { Chiptune.sfx('chest'); }, 160);
      var isle = World.islandById(map.island);
      G.groundChest = { x: map.x, y: map.y, tier: map.tier, ashen: !!(isle && isle.region === 'roar'), curse: window.Extras ? Extras.rollCurse(0.08) : null };
      map.dug = true;
      G.digStrikes = 0;
      addToast('TREASURE FOUND!', 'gold');
      ensureLead('A BOTTLED LEAD');
      for (var k = 0; k < 18; k++) {
        spawnParticle(map.x + (Math.random() * 16 - 8), map.y, (Math.random() * 80 - 40), -40 - Math.random() * 90, Math.random() > 0.5 ? '#caf0f8' : '#ffd166', 2, 0.7, 240);
      }
      save();
    } else {
      if (map.strikes === need - 1) setTimeout(function () { Chiptune.sfx('clunk'); }, 120);
      Chiptune.sfx('dig');
    }
  }

  function readBottle(it) {
    if (G.usedBottles[it.id]) return;
    G.usedBottles[it.id] = true;
    World.props.forEach(function (p) { if (Math.abs(p.x - it.x) < 3 && Math.abs(p.y - it.y) < 3) p.hidden = true; });
    if (window.Extras && Extras.bottleTrail && Extras.bottleTrail()) {
      say('SODDEN NOTE', null, ['THE INK RUNS, BUT THE VERSE IS LEGIBLE.', 'THIS IS NO TREASURE MAP. IT IS A CARTOGRAPHER\'S RIDDLE.', 'OPEN [TRAIL] ON THE HUD AND DEDUCE THE DESTINATION.']);
      Chiptune.sfx('map'); save(); return;
    }
    var m = newMap(randomOtherIsland(it.island), randomTier());
    if (m) G.maps.push(m);
    say('SODDEN NOTE', null, ['THE INK RUNS BUT THE X IS CLEAR.', '"X" MARKS ' + (m ? m.islandName + ' AT ' + m.label : 'A HIDDEN SPOT') + '.', 'A NEW MAP IS IN YOUR SATCHEL.']);
    Chiptune.sfx('map');
    save();
  }

  function talkTo(it) {
    if (window.Portraits && Portraits.talkOutpost) {
      var kind = it.npc === 'shipwright' ? 'wright' : (it.npc || 'tavern');
      Portraits.talkOutpost(kind, it);
      return;
    }
    if (it.npc === 'hoarder') {
      say('GOLD HOARDER', 'hoarder', ['GOLD, GOLD, GLORIOUS GOLD!', 'BRING ME CHESTS FROM THE ISLES AND I MAKE YOU RICH.', 'WITH ' + G.gold + ' GOLD IN YOUR POCKET, YOU ARE ' + (UI.rankFor(G.rep).rank.name) + '.']);
    } else if (it.npc === 'shipwright') {
      say('SHIPWRIGHT', 'shipwright', ['THE SEA BITES HARD OUT HERE. BUY A STRONGER HULL.', 'MY SAILS CATCH THE WIND LIKE A GULL.', 'TAP AN ITEM AND I FIT IT BEFORE YOU BLINK.']);
    } else if (it.npc === 'hunter') {
      say("HUNTER'S CALL", 'hunter', ['FRESH FISH AND OLD RUM, THAT IS WHAT WE SELL.', 'SAILORS DROP NOTES IN BOTTLES ALL OVER THE SEA.', 'TAKE ONE. IT COSTS YOU NOTHING BUT A DIG.']);
    } else if (it.npc === 'seadog') {
      say('SEA DOG KEEPER', 'seadog', ['YOU FOUND THE OLD ARENA ISLAND.', 'THE GLORIOUS SEA DOG STILL POURS FOR ANY CAPTAIN.', 'REST HERE AND I MARK YOUR VOYAGE IN THE LOG.']);
    } else if (it.region === 'roar') {
      say('TAVERN KEEPER', 'tavern', ['MORROW\'S PEAK IS THE LAST WARM FIRE IN THE ROAR.', 'ASH FALLS LIKE SNOW AND THE LAVA NEVER SLEEPS.', 'SAIL SOUTH OF THE FORT IF YOU VALUE YOUR HULL.']);
    } else if (it.region === 'wilds') {
      say('TAVERN KEEPER', 'tavern', ['THE WILDS ARE GREEN AND FULL OF TEETH.', 'KRAKEN\'S FALL IS A GOOD PLACE TO LOSE A SHIP.', 'KEEP A MAP IN YOUR POCKET AND A SHOVEL IN YOUR HAND.']);
    } else if (it.region === 'shore') {
      say('TAVERN KEEPER', 'tavern', ['THE SHORES OF PLENTY ARE KIND TO NEW CREWS.', 'SANCTUARY OUTPOST HAS THE BEST GROG IN THE NORTH.', 'SAIL WEST AND YOU WILL FIND A HUNDRED SMALL ISLES.']);
    } else {
      say('TAVERN KEEPER', 'tavern', ['THE DROWNED RAT POURS THE BEST GROG IN THE ISLES.', 'THEY SAY DEVIL\'S RIDGE GLOWS AT NIGHT.', 'AND THIEVES\' HAVEN HAS TWO MOUTHS. BOTH BITE.']);
    }
  }

  /* ---------- dual economy: turn-in split + GBA tally ---------- */
  function sellChest() {
    var tier = G.carry.tier, ashen = !!G.carry.ashen;
    var base = chestGold(G.carry);
    var out = Crew.turnIn(base, tier, REP[tier]);
    G.rep += out.rep;
    /* a raised flag earns grade for its own faction */
    if (window.Emissary) Emissary.addGrade(80 + tier * 40);
    if (window.Extras) {
      Extras.guildXp((Crew.voyage() || {}).faction || 'hoarders', [100, 200, 320, 450][tier] * (G.carry && G.carry.curse ? 1.5 : 1)); Extras.stat('chest', 1);
      /* museum: every treasure kind the crew has brought up */
      var TR = Extras.S().treasure = Extras.S().treasure || {};
      TR['t' + (tier + 1)] = (TR['t' + (tier + 1)] | 0) + 1;
      if (ashen) TR.ashen = (TR.ashen | 0) + 1;
      if (G.carry && G.carry.curse) TR.curse = (TR.curse | 0) + 1;
      Extras.save();
    }
    G.carry = null;
    G.tally = {
      base: out.base, total: out.total, personal: out.personal, hoard: out.hoard,
      rep: out.rep, coOpPct: out.coOpPct, ashen: ashen, tier: tier,
      mateBonus: out.mateBonus, mateName: out.mateName
    };
    G.state = 'tally';
    Chiptune.sfx('sell');
    setTimeout(function () { Chiptune.sfx('coin'); }, 260);
    addToast('+' + out.personal + ' PERSONAL   +' + out.hoard + ' HOARD', 'gold');
    Crew.logLine('TURNED IN ' + (ashen ? 'ASHEN ' : '') + TIER_NAME[tier] + ' CHEST: +' + out.personal + 'g PERSONAL, +' + out.hoard + 'g HOARD.');
    ensureLead('A TAVERN RUMOR');
    save();
  }
  /* Always-active next goal: when every chart in the satchel is dug, a fresh
     Tavern Rumor / Bottled Lead is marked so the sea chart never dead-ends. */
  function ensureLead(source) {
    if (G.maps.some(function (m) { return !m.dug; })) return false;
    var rm = randomMap();
    if (!rm) return false;
    G.maps.push(rm);
    addToast((source || 'A TAVERN RUMOR') + ' MARKS ' + rm.islandName, 'teal');
    return true;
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
      addToast('+300 GOLD - OLD ARENA PURSE', 'gold');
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
    if (window.Expedition) Expedition.begin(v);
    G.mapTab = G.maps.length + 1;
    G.state = 'play';
    Chiptune.sfx('sail');
    addToast('VOYAGE SIGNED: ' + v.toName + '  ETA ' + Crew.fmtMs(Crew.timeLeft(v)), 'gold');
  }
  function assignMate() {
    var friends = Crew.friends();
    var v = Crew.voyage();
    if (!v) { Chiptune.sfx('error'); return; }
    var pick = null;
    for (var i = 0; i < friends.length; i++) {
      var contains = v.firstMate && v.firstMate.id === friends[i].id;
      if (!contains) { pick = friends[i]; break; }
    }
    if (!pick) { Chiptune.sfx('error'); return; }
    Crew.offerMate(pick.id);
    Chiptune.sfx('map');
    addToast(pick.name + ' JOINS AS FIRST MATE', 'gold');
  }
  function openFishing() {
    if (G.state !== 'play' && G.state !== 'deck') return;
    if (G.mode !== 'sail') { Chiptune.sfx('error'); addToast('CAST FROM THE SLOOP RAIL - BOARD YOUR SLOOP', 'grey'); return; }
    G.state = 'play';
    Extras.open('fish');
  }
  function openDeck() {
    if (window.Crew) Crew.tickVoyage();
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
    if (!v) return;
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
    if (res.stageDone && window.Emissary) Emissary.addGrade(140);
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
        G.state = 'play';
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
    if (G.state === 'intro' && window.Intro) { Intro.update(dt); return; }
    if (G.state === 'wake' && window.Intro) { Intro.update(dt); return; }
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

    updateSail(dt, up, down, left, right);

    /* target island label + regional sea */
    var is = currentIsland();
    G.currentIsland = is;
    G.sloopRegion = World.regionAt(G.sloop.x, G.sloop.y);
    G.region = is ? (is.region || 'ancient') : G.sloopRegion;
    G.targetName = is ? is.name + '  ' + is.label : (G.mode === 'sail' ? nearestIslandName() : '');
    G.sloopLabel = World.label(G.sloop.x, G.sloop.y);
    G.prompt = '';
    var act = getAction();
    if (act) G.prompt = act.label;

    /* map found flag */
    G.maps.forEach(function (m) {
      if (!m.found && m.island === (is && is.id) && dist(G.player.x, G.player.y, m.x, m.y) < 70) {
        m.found = true;
        addToast('YOU ARE CLOSE TO AN X', 'red');
      }
    });

    /* regional atmosphere eases in over ~2.5 s as the sea changes */
    var awx = G.mode === 'foot' ? G.player.x : G.sloop.x;
    var awy = G.mode === 'foot' ? G.player.y : G.sloop.y;
    var targetW = World.regionWeights(awx, awy);
    var ak = Math.min(1, 1 - Math.exp(-dt / 0.9));
    for (var wi = 0; wi < 5; wi++) G.atmoW[wi] += (targetW[wi] - G.atmoW[wi]) * ak;
    G.burnCd = Math.max(0, G.burnCd - dt);
    G.geyserCd = Math.max(0, G.geyserCd - dt);
    G.burnFlash = Math.max(0, G.burnFlash - dt * 2.4);
    updateWeather(dt);

    /* camera */
    var tx = G.mode === 'foot' ? G.player.x : G.sloop.x;
    var ty = G.mode === 'foot' ? G.player.y : G.sloop.y;
    var z = camZoom();
    var halfW = W / 2 / z, halfH = H / 2 / z;
    tx = clamp(tx, halfW, World.SIZE - halfW);
    ty = clamp(ty, halfH, World.SIZE - halfH);
    G.cam.x = lerp(G.cam.x, tx, Math.min(1, dt * 6));
    G.cam.y = lerp(G.cam.y, ty, Math.min(1, dt * 6));
    if (G.camLock) { G.cam.x = G.camLock.x; G.cam.y = G.camLock.y; }

    /* autosave */
    G.saveTimer += dt;
    if (G.saveTimer > 8) { G.saveTimer = 0; save(); }
  }

  function nearestIslandName() {
    /* a pier means the island is right there, even if a small cay is closer */
    var dockIsle = null, dockD = 1e9;
    World.islands.forEach(function (is) {
      if (is.decor) return;
      (is.docks || []).forEach(function (dk) {
        var d = dist(G.sloop.x, G.sloop.y, dk.x + dk.w / 2, dk.y + dk.h / 2);
        if (d < dockD) { dockD = d; dockIsle = is; }
      });
    });
    if (dockIsle && dockD < 340) return 'NEAR ' + dockIsle.name;
    var best = null, bd = 1e9;
    World.islands.forEach(function (is) {
      if (is.decor) return;
      var d = dist(G.sloop.x, G.sloop.y, is.parts[0].x, is.parts[0].y);
      if (d < bd) { bd = d; best = is; }
    });
    if (best && bd < 400) return 'NEAR ' + best.name;
    return 'OPEN SEA  ' + World.label(G.sloop.x, G.sloop.y);
  }

  function camZoom() {
    if (G.camZoomFx) return G.camZoomFx;          /* the wake-up pushes in, then eases back */
    if (G.mode === 'sail' && G.spyView) return 0.5;
    return 1;
  }

  function updateFoot(dt, up, down, left, right) {
    var p = G.player;
    var vx = (right ? 1 : 0) - (left ? 1 : 0);
    var vy = (down ? 1 : 0) - (up ? 1 : 0);
    var speed = (G.carry ? 58 : 88) * (p.sprint ? 1.32 : 1) * (G.chillMul || 1);
    var moving = false;
    if (vx || vy) {
      var len = Math.hypot(vx, vy);
      vx /= len; vy /= len;
      if (G.carry && G.carry.curse === 'grogs') { var st = Math.sin(G.time * 4.3) * 0.75 + Math.sin(G.time * 9.1) * 0.25; vx += -vy * st; vy += vx * st * 0.4; }
      var nx = p.x + vx * speed * dt;
      var ny = p.y + vy * speed * dt;
      if (!footMove(p, nx, ny)) {
        /* diagonal into a closed corner: take whichever single axis is open */
        if (!blockedFoot(nx, p.y)) p.x = nx;
        else if (!blockedFoot(p.x, ny)) p.y = ny;
      }
      moving = true;
      if (Math.abs(vx) > Math.abs(vy)) p.dir = vx > 0 ? 'right' : 'left';
      else p.dir = vy > 0 ? 'down' : 'up';
      p.anim += dt * (p.sprint ? 11 : 8);
      p.frame = Math.floor(p.anim) % 4;
      G.stepAcc += speed * dt;
      var stepLen = p.sprint ? 30 : 26;
      if (G.stepAcc > stepLen) {
        G.stepAcc = 0;
        var s = World.surf(p.x, p.y);
        if (s === 'water') Chiptune.sfx('splash');
        else if (s === 'sand') Chiptune.sfx('step_sand');
        else if (s === 'grass') Chiptune.sfx('step_grass');
        else if (s === 'stone') Chiptune.sfx('step_stone');
        else Chiptune.sfx('step_wood');
      }
    } else {
      p.frame = 0;
      p.anim = 0;
    }
    p.walking = moving;
    /* small world edge clamp */
    p.x = clamp(p.x, 8, World.SIZE - 8);
    p.y = clamp(p.y, 8, World.SIZE - 8);

    /* hazard: lava scorches and throws the pirate back */
    if (World.at(p.x, p.y) === World.T.LAVA) burnPirate();
    else G.lastSafe = { x: p.x, y: p.y };
    /* hazard: steam geysers erupt on a slow cycle */
    if (G.geyserCd <= 0) {
      var gs = World.geysers;
      for (var gi = 0; gi < gs.length; gi++) {
        var gg = gs[gi];
        if (dist(p.x, p.y, gg.x, gg.y) > 46) continue;
        var phase = (G.time * 0.9 + gg.seed * 0.13) % 5;
        if (phase > 0.55) continue;
        G.geyserCd = 1.3; G.shake = 5;
        Chiptune.sfx('geyser');
        var ang = Math.atan2(p.y - gg.y, p.x - gg.x) || -Math.PI / 2;
        p.x = clamp(p.x + Math.cos(ang) * 28, 8, World.SIZE - 8);
        p.y = clamp(p.y + Math.sin(ang) * 28 - 4, 8, World.SIZE - 8);
        for (var sp = 0; sp < 16; sp++) {
          spawnParticle(gg.x + (Math.random() * 16 - 8), gg.y - 6, (Math.random() * 50 - 25), -30 - Math.random() * 70,
            sp % 3 ? '#c2ccd1' : '#f1f3f5', 2, 0.8, -50);
        }
        addToast('GEYSER BLAST!', 'red');
        break;
      }
    }
  }

  function burnPirate() {
    if (G.burnCd > 0) return;
    if (window.Extras && Extras.fireImmune()) return;
    G.burnCd = 1.5; G.shake = 6; G.burnFlash = 0.9;
    Chiptune.sfx('burn');
    for (var i = 0; i < 14; i++) {
      spawnParticle(G.player.x + (Math.random() * 16 - 8), G.player.y + (Math.random() * 10 - 5),
        (Math.random() * 40 - 20), -20 - Math.random() * 50,
        i % 3 ? '#e85d04' : '#ffba08', 2, 0.7, -60);
    }
    var lost = Math.min(10, Crew.personal());
    if (lost > 0) Crew.spendPersonal(lost);      /* persisted wallet, so a refresh cannot undo the loss */
    var safe = G.lastSafe;
    if (safe) { G.player.x = safe.x; G.player.y = safe.y; }
    else G.player.y = Math.max(10, G.player.y - 18);
    addToast(lost ? 'LAVA SCORCHED YOU  -' + lost + ' GOLD' : 'LAVA SCORCHED YOU', 'red');
    save();
  }

  /* ---------------- weather ---------------- */
  function weatherAdd(type, x, y, vx, vy, life, size) {
    if (G.weather.length > 280) G.weather.shift();
    G.weather.push({ type: type, x: x, y: y, vx: vx, vy: vy, life: life, max: life, size: size || 1 });
  }
  function updateWeather(dt) {
    var w = G.atmoW;
    function chance(wt, rate) { return Math.random() < wt * rate * dt; }
    /* Shores: gulls overhead and sea spray */
    if (chance(w[0], 0.5)) weatherAdd('gull', W + 12, 26 + Math.random() * 110, -24 - Math.random() * 14, 0, 24, 2);
    if (chance(w[0], 4)) weatherAdd('spray', Math.random() * W, 150 + Math.random() * 165, 0, 0, 0.5 + Math.random() * 0.4, 1);
    /* Ancient Isles: golden pollen and leaf motes */
    if (chance(w[1], 10)) weatherAdd('pollen', Math.random() * W, Math.random() * H, 4 + Math.random() * 8, -3 + Math.random() * 6, 4 + Math.random() * 3, 1);
    if (chance(w[1], 2)) weatherAdd('leaf', Math.random() * W, Math.random() * H, 12 + Math.random() * 8, 5 + Math.random() * 6, 5, 2);
    /* Wilds: drizzle, wind mist and rarer heavy gusts */
    if (chance(w[2], 55)) weatherAdd('rain', Math.random() * (W + 120), -8, -70 - Math.random() * 40, 260 + Math.random() * 80, 1.5, 4);
    if (chance(w[2], 5)) weatherAdd('mist', Math.random() * W, Math.random() * H, 22 + Math.random() * 16, 0, 3, 1);
    /* Devil's Roar: falling ash and rising embers */
    if (chance(w[3], 26)) weatherAdd('ash', Math.random() * W, -6, -10 - Math.random() * 10, 22 + Math.random() * 18, 8 + Math.random() * 4, 1 + (Math.random() < 0.3 ? 1 : 0));
    if (chance(w[3], 12)) weatherAdd('ember', Math.random() * W, H + 6, (Math.random() * 16 - 8), -26 - Math.random() * 26, 3.5, 1);

    for (var i = G.weather.length - 1; i >= 0; i--) {
      var p = G.weather[i];
      p.life -= dt;
      if (p.life <= 0) { G.weather.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'gull' || p.type === 'rain') p.x += Math.sin(G.time * 3 + i) * 6 * dt;
      if (p.y < -20 || p.x < -30 || p.x > W + 40 || p.y > H + 20) G.weather.splice(i, 1);
    }
  }

  /* A tight 10x8 foot box centred on the boots: the hats, shoulders and hair never touch a wall.
     The four corners, the four edge midpoints and the centre all have to be clear, so a corner
     of a wall is the only thing the box can catch on. */
  function blockedFoot(x, y) {
    var hw = 5, hh = 4;
    return World.blocked(x - hw, y - hh) || World.blocked(x + hw, y - hh)
      || World.blocked(x - hw, y + hh) || World.blocked(x + hw, y + hh)
      || World.blocked(x - hw, y) || World.blocked(x + hw, y)
      || World.blocked(x, y - hh) || World.blocked(x, y + hh);
  }

  /* One foot step with automatic corner-sliding. When the step lands on the corner of a wall,
     a post or a cliff, the pirate sidesteps one pixel toward the opening and keeps walking,
     so he rounds the corner instead of stopping dead on a 1px snag. A flat wall face still stops him. */
  function footMove(p, nx, ny) {
    if (!blockedFoot(nx, ny)) { p.x = nx; p.y = ny; return true; }
    var horiz = Math.abs(nx - p.x) >= Math.abs(ny - p.y);
    for (var k = 0; k < 8; k++) {
      var s = (k >> 1) + 1, sg = (k & 1) ? 1 : -1;
      var sx = horiz ? 0 : s * sg, sy = horiz ? s * sg : 0;
      if (blockedFoot(p.x + sx, p.y + sy)) continue;      /* the side step itself must be open */
      if (blockedFoot(nx + sx, ny + sy)) continue;        /* and it must open the forward step */
      var mx = sx === 0 ? 0 : (sx > 0 ? 1 : -1);
      var my = sy === 0 ? 0 : (sy > 0 ? 1 : -1);
      if (!blockedFoot(p.x + mx, p.y + my)) { p.x += mx; p.y += my; }
      return true;
    }
    return false;
  }

  function updateSail(dt, up, down, left, right) {
    var s = G.sloop;
    var steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (window.Curse) steer += Curse.sway();
    /* the hull class sets the top speed and how hard she answers the wheel */
    var CL = window.Cosmetics ? Cosmetics.shipClass() : { speed: 1, accel: 1, turn: 1 };
    /* the wind drifts slowly; trim the sails into it for a tailwind surge */
    G.wind += Math.sin(G.time * 0.05) * dt * 0.25;
    var intoWind = Math.cos(s.angle - G.wind);
    G.tailwind = s.sail === 2 && intoWind > 0.82;
    /* a current running with the bow gives a slipstream surge */
    var cur = World.currentAt(s.x, s.y);
    var withFlow = Math.cos(s.angle - cur.a);
    G.slipstream = s.sail > 0 && cur.m > 0.3 && withFlow > 0.7;
    var target = [0, 84, 170, 110][s.sail] * CL.speed * (G.tailwind ? 1.25 : 1) * (G.slipstream ? 1.15 : 1) * (1 + (G.upgrades.speed ? 0.25 : 0));
    if (s.sail === 0) target = 0;
    var accel = 70 * CL.accel;
    if (s.speed < target) s.speed = Math.min(target, s.speed + accel * dt);
    else s.speed = Math.max(target, s.speed - accel * 1.4 * dt);

    var t = World.at(s.x, s.y);
    var speedMul = t === World.T.SHALLOW ? 0.55 : 1;
    /* full sail over a shoal scrapes the hull: -5, with a crunch */
    if (G.scrapeCd > 0) G.scrapeCd -= dt;
    if (t === World.T.SHALLOW && s.sail === 2 && Math.abs(s.speed) > 120 && G.scrapeCd <= 0) {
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
  function render() {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#184e77';
    ctx.fillRect(0, 0, W, H);
    if (G.state === 'title') {
      G.hotspots = UI.drawTitle(ctx, G);
      return;
    }
    if (G.state === 'intro' && window.Intro) { G.hotspots = Intro.draw(ctx, G); return; }
    if (G.state === 'pirates' && window.Pirate) { G.hotspots = Pirate.draw(ctx, G); return; }
    if (G.state === 'battle') { G.hotspots = Battle.draw(ctx); return; }
    if (G.state === 'stage') { G.hotspots = Stages.draw(ctx); return; }
    if (G.state === 'extra' && !Extras.overWorld()) { G.hotspots = Extras.draw(ctx, G); return; }
    if (G.state === 'cinematic' && window.Expedition) { G.hotspots = Expedition.drawCinematic(ctx, G); return; }
    if (G.mode === 'diorama' && G.state === 'play' && window.IslandDiorama) { G.hotspots = IslandDiorama.draw(ctx); return; }
    drawWorld();
    drawAtmosphere();
    /* screen-space grade must not inherit a zoom/pan left by a world pass */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (window.Life) Life.sky(ctx, G);
    if (window.Life && Life.night() && World.lanterns) drawNightGlow();
    if (G.state === 'voyagelog' && window.Expedition) { G.hotspots = Expedition.drawLog(ctx, G); return; }
    if (G.state === 'wake' && window.Intro) { G.hotspots = []; Intro.drawScreen(ctx, G); return; }
    if (G.state === 'shipname' && window.ShipName) { G.hotspots = ShipName.draw(ctx, G); return; }
    if (G.state === 'commend' && window.Cmd) { G.hotspots = Cmd.draw(ctx, G); return; }
    if (G.state === 'emissary' && window.Emissary) { G.hotspots = Emissary.draw(ctx, G); return; }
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
      G.hotspots = Restoration.drawScreen(ctx, G);
    } else if (G.state === 'tavernroom' && window.Restoration) {
      G.hotspots = Restoration.drawRoom(ctx, G);
    } else if (G.state === 'tally') {
      G.hotspots = Screens.drawTally(ctx, G);
    } else {
      UI.drawHUD(ctx, G);
      G.hotspots = G.state === 'play' ? Extras.hudSpots(ctx, G) : [];
      if (G.state === 'play' && window.Expedition && Expedition.sailing()) drawExpeditionChips(ctx);
      if (G.state === 'dialog') UI.drawDialogue(ctx, G);
    }
  }

  /* GBA lantern light after dark: a hard-edged dithered amber diamond, never a soft gradient. */
  function drawNightGlow() {
    var z = camZoom(), r = Math.max(5, Math.round(18 * Math.max(0.6, Math.min(1.4, z * 2.2))));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var flick = Math.floor(G.time * 3 + (World.lanterns.length || 0)) % 2;
    for (var i = 0; i < World.lanterns.length; i++) {
      var l = World.lanterns[i];
      var sx = Math.round((l.x - G.cam.x) * z + W / 2), sy = Math.round((l.y - G.cam.y) * z + H / 2 - 6);
      if (sx < -r || sy < -r || sx > W + r || sy > H + r) continue;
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
    var z = camZoom();
    var shakeX = G.shake ? (Math.random() * G.shake - G.shake / 2) : 0;
    var shakeY = G.shake ? (Math.random() * G.shake - G.shake / 2) : 0;
    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(z, z);
    ctx.translate(-G.cam.x, -G.cam.y);

    var viewW = W / z, viewH = H / z;
    var x0 = G.cam.x - viewW / 2, y0 = G.cam.y - viewH / 2;
    var x1 = x0 + viewW, y1 = y0 + viewH;

    drawTiles(x0, y0, x1, y1);
    /* compiled GBA terrain layer: dithered edges, 1px outlines, contact shadows */
    /* compiled terrain keeps the open sea, but never paints a traced cliff or dock
     * under a painted island: the map bundle owns every pixel inside its hide rect */
    if (window.IslandCompiler) IslandCompiler.drawLayers(ctx, x0, y0, x1, y1, z);

    if (window.Ambient) Ambient.ground(ctx, x0, y0, x1, y1, G);
    /* surface grain and tide lines sit under the props, so a barrel never floats on bare sand */
    if (window.Life) Life.world(ctx, x0, y0, x1, y1, G);
    drawWindStreaks(x0, y0, x1, y1);
    drawCurrents(x0, y0, x1, y1);
    if (window.Frost) Frost.drawFloes(ctx, x0, y0, x1, y1, G);
    drawEntitiesAndProps(x0, y0, x1, y1);
    if (window.Ambient) Ambient.actors(ctx, x0, y0, x1, y1, G);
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
    if (G.mode === 'sail') drawWindVane();
  }

  /* Wind you can see: flat dashes sliding along G.wind over open water, longer and paler
     in a tailwind. 1px pixels, no gradients, and nothing drawn over land. */
  function drawWindStreaks(x0, y0, x1, y1) {
    var WT = World.T, water = (WT.WATER !== undefined ? WT.WATER : 0), shallow = WT.SHALLOW;
    var a = G.wind || 0, cx = Math.cos(a), cy = Math.sin(a);
    var span = 640, speed = G.tailwind ? 104 : 58;
    var drift = (G.time * speed) % span;
    for (var i = 0; i < 54; i++) {
      var wx = x0 + ((((i * 137.5) % span) + cx * drift) % span + span) % span;
      var wy = y0 + ((((i * 71.3) % span) + cy * drift) % span + span) % span;
      if (wx < x0 || wx > x1 || wy < y0 || wy > y1) continue;
      var t = World.at(wx, wy);
      if (t !== water && t !== shallow) continue;
      var len = G.tailwind ? 11 : 8;
      for (var k = 0; k < len; k++) {
        ctx.fillStyle = k === 0 ? (G.tailwind ? '#e8fbff' : '#caf0f8') : (G.tailwind ? '#9fd8e8' : '#7fb8cc');
        ctx.fillRect(Math.round(wx - cx * k), Math.round(wy - cy * k), 1, 1);
      }
    }
  }

  /* Current slipstreams: five flat dots in an arrowhead, laid on a coarse grid over water. */
  function drawCurrents(x0, y0, x1, y1) {
    var step = 190;
    var gx0 = Math.floor(x0 / step) * step, gy0 = Math.floor(y0 / step) * step;
    for (var gx = gx0; gx <= x1; gx += step) {
      for (var gy = gy0; gy <= y1; gy += step) {
        var c = World.currentAt(gx, gy);
        if (c.m < 0.2) continue;
        var t = World.at(gx, gy);
        if (t !== 0 && t !== World.T.SHALLOW) continue;
        ctx.fillStyle = c.m > 0.55 ? '#9fe8d8' : '#5f9aa8';
        for (var k = 0; k < 3; k++) ctx.fillRect(Math.round(gx + Math.cos(c.a) * k * 5), Math.round(gy + Math.sin(c.a) * k * 5), 2, 2);
        ctx.fillRect(Math.round(gx + Math.cos(c.a + 0.55) * 11), Math.round(gy + Math.sin(c.a + 0.55) * 11), 2, 2);
        ctx.fillRect(Math.round(gx + Math.cos(c.a - 0.55) * 11), Math.round(gy + Math.sin(c.a - 0.55) * 11), 2, 2);
      }
    }
  }

  /* Wind vane: a needle along the wind and a ribbon that flutters faster with a tailwind. */
  function drawWindVane() {
    var x = 350, y = 4, w = 124, h = 36, cx = x + 20, cy = y + 15;
    Art.panel(ctx, x, y, w, h, 'dark');
    var a = G.wind || 0;
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i >= 7 ? '#ffd166' : i >= 4 ? '#caf0f8' : '#7fb8cc';
      ctx.fillRect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i * 0.75), 1, 1);
    }
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(Math.round(cx + Math.cos(a) * 10) + 1, Math.round(cy + Math.sin(a) * 7.5), 1, 1);
    ctx.fillRect(Math.round(cx + Math.cos(a) * 10), Math.round(cy + Math.sin(a) * 7.5) + 1, 1, 1);
    var spd = G.tailwind ? 15 : 8;
    for (var r = 0; r < 6; r++) {
      var off = Math.round(Math.sin(G.time * spd + r * 0.85) * 1.8);
      ctx.fillStyle = G.tailwind ? (r & 1 ? '#ffd166' : '#ffe08a') : (r & 1 ? '#8ec8e0' : '#caf0f8');
      ctx.fillRect(x + 48 + r * 9, cy - 2 + off, 6, 2);
    }
    var lab = G.slipstream ? 'SLIPSTREAM +15%' : G.tailwind ? 'TAILWIND +25%' : 'WIND ' + Math.round((G.wind || 0) * 57.3) % 360 + '\u00b0';
    Art.text(ctx, lab, x + 6, y + 24, { color: G.slipstream ? 'teal' : G.tailwind ? 'gold' : 'teal', shadow: 'dark' });
  }

  function drawExpeditionChips(ctx) {
    if (window.Expedition) {
      var eh = Expedition.drawEventBanner(ctx);
      for (var ei = 0; ei < eh.length; ei++) G.hotspots.push(eh[ei]);
    }
    Art.panel(ctx, 354, 84, 120, 16, 'dark');
    Art.text(ctx, '[CINEMATIC]', 414, 89, { color: 'gold', align: 'center', shadow: 'dark' });
    G.hotspots.push({ x: 354, y: 84, w: 120, h: 16, act: 'cinematic' });
    Art.panel(ctx, 354, 102, 120, 14, 'dark');
    Art.text(ctx, 'TRIM SAILS -15%', 414, 106, { color: 'teal', align: 'center', shadow: 'dark' });
    G.hotspots.push({ x: 354, y: 102, w: 120, h: 14, fn: function () { Expedition.trim(); } });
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
    var w = G.atmoW, z = camZoom();
    /* Wilds: low cloud shadows sliding across the sea, three stepped dither bars */
    if (w[2] > 0.01) {
      for (var ci = 0; ci < 3; ci++) {
        var cx = ((G.time * 12 + ci * 190) % (W + 300)) - 150;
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
    /* Roar: pulsing heat glow from lava in view, a dithered diamond pool */
    if (w[3] > 0.01) {
      var gx0 = Math.floor((G.cam.x - W / 2 / z) / 16) - 1;
      var gx1 = Math.floor((G.cam.x + W / 2 / z) / 16) + 1;
      var gy0 = Math.floor((G.cam.y - H / 2 / z) / 16) - 1;
      var gy1 = Math.floor((G.cam.y + H / 2 / z) / 16) + 1;
      var glowN = 0, lflick = Math.floor(G.time * 4) % 2;
      var gr = Math.round((22 + 6 * w[3]) * Math.min(1.4, Math.max(0.6, z)));
      ctx.globalCompositeOperation = 'lighter';
      for (var gy = gy0; gy <= gy1 && glowN < 10; gy += 3) {
        for (var gx = gx0; gx <= gx1 && glowN < 10; gx += 3) {
          if (gx < 0 || gy < 0 || gx >= World.N || gy >= World.N) continue;
          if (World.at(gx * 16 + 8, gy * 16 + 8) !== World.T.LAVA) continue;
          var sx = W / 2 + (gx * 16 + 8 - G.cam.x) * z;
          var sy = H / 2 + (gy * 16 + 8 - G.cam.y) * z;
          atmoGlow(sx, sy, gr, 'rgba(255,96,16,0.10)', 'rgba(255,150,40,0.14)', lflick);
          glowN++;
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    /* Roar: caldera smoke rising on every volcanic island, blocky pixel puffs */
    if (w[3] > 0.01) {
      for (var ii = 0; ii < World.islands.length; ii++) {
        var is = World.islands[ii];
        if (is.decor || is.region !== 'roar') continue;
        var sx2 = W / 2 + (is.parts[0].x - G.cam.x) * z;
        var sy2 = H / 2 + (is.parts[0].y - G.cam.y) * z;
        if (sx2 < -160 || sx2 > W + 160 || sy2 < -180 || sy2 > H + 200) continue;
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
    ctx.fillRect(0, 0, W, H);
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

  /* overview LOD: sample 48px blocks, then draw a two-tone dither and a dark coast lip. It stays
     pixel art instead of turning into flat coloured polygons; the full-res tiles take over at 0.05. */
  function drawTilesLod(x0, y0, x1, y1, step) {
    var T = World.T, COL = {}, ALT = {};
    COL[T.DEEP] = '#1d6f8b'; COL[T.SHALLOW] = '#5ac8d8'; COL[T.SANDBAR] = '#e8d08a';
    COL[T.SAND] = '#f2d38a'; COL[T.GRASS] = '#6ab04c'; COL[T.HIGH] = '#4f8a3d';
    COL[T.CLIFF] = '#8a8a7a'; COL[T.STONE] = '#b0b0b0'; COL[T.LIMESTONE] = '#f4edd4'; COL[T.PATH] = '#c9a66b';
    COL[T.DOCK] = '#8b5a2b'; COL[T.BRIDGE] = '#9a6a3a'; COL[T.CAVE] = '#3a3a42';
    COL[T.LAVA] = '#e85d04'; COL[T.RAMP] = '#a98a5a';
    ALT[T.DEEP] = '#246f86'; ALT[T.SHALLOW] = '#76d6e0'; ALT[T.SANDBAR] = '#d7bf7e';
    ALT[T.SAND] = '#dcc07c'; ALT[T.GRASS] = '#78b957'; ALT[T.HIGH] = '#62994b';
    ALT[T.CLIFF] = '#99998a'; ALT[T.STONE] = '#c0c0bb'; ALT[T.LIMESTONE] = '#dfd5b8'; ALT[T.PATH] = '#b8955f';
    ALT[T.DOCK] = '#9b6738'; ALT[T.BRIDGE] = '#ab7a48'; ALT[T.CAVE] = '#474750';
    ALT[T.LAVA] = '#ff7a14'; ALT[T.RAMP] = '#b99a67';
    var sx = Math.floor(x0 / step) * step, sy = Math.floor(y0 / step) * step;
    /* one flat deep-sea fill: no per-block water seams at overview zoom */
    ctx.fillStyle = COL[T.DEEP]; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (var y = sy; y < y1; y += step) for (var x = sx; x < x1; x += step) {
      var t = World.at(x + step / 2, y + step / 2);
      var hb = (((x / step) | 0) * 73856093 ^ ((y / step) | 0) * 19349663) >>> 0;
      if (t === T.DEEP) continue;
      if (t === T.SHALLOW || t === T.SANDBAR) { ctx.fillStyle = COL[t] || '#5ac8d8'; ctx.fillRect(x, y, step, step); continue; }
      ctx.fillStyle = t === T.LIMESTONE ? ((hb & 3) === 0 ? (ALT[t] || '#d6cfba') : (COL[t] || '#e8e2d0')) : ((hb & 7) === 0 ? (ALT[t] || '#246f86') : (COL[t] || '#1d6f8b'));
      ctx.fillRect(x, y, step, step);
      if (t === T.LIMESTONE) {
        /* directional limestone: one warm plane per block, a cool shadow face on the seaward
           south and east rims. No mosaic patchwork, no per-block crackle. */
        ctx.fillStyle = (hb & 3) === 0 ? '#dfd5b8' : '#f4edd4';
        ctx.fillRect(x, y, step, step);
        if ((hb & 7) === 0) { ctx.fillStyle = '#2b303a'; ctx.fillRect(x + (hb % step), y, 1, step); }
        /* sheer seaward faces: a dark drop on the south and east rim, a sunlit lip on the north and west */
        var rim = Math.max(7, Math.round(step * 0.45));
        var sWater = World.at(x + step / 2, y + step) === T.DEEP || World.at(x + step / 2, y + step) === T.SHALLOW;
        var eWater = World.at(x + step, y + step / 2) === T.DEEP || World.at(x + step, y + step / 2) === T.SHALLOW;
        if (sWater) {
          ctx.fillStyle = '#9a917c'; ctx.fillRect(x, y + step - rim, step, rim);
          ctx.fillStyle = '#5f594b'; ctx.fillRect(x, y + step - Math.max(3, rim * 0.5), step, Math.max(3, rim * 0.5));
          ctx.fillStyle = '#4c473c';
          for (var vx = x + 2; vx < x + step; vx += 3) ctx.fillRect(vx, y + step - rim, 1, rim);
        }
        if (eWater) {
          ctx.fillStyle = '#9a917c'; ctx.fillRect(x + step - rim, y, rim, step);
          ctx.fillStyle = '#5f594b'; ctx.fillRect(x + step - Math.max(3, rim * 0.5), y, Math.max(3, rim * 0.5), step);
          ctx.fillStyle = '#4c473c';
          for (var vy = y + 2; vy < y + step; vy += 3) ctx.fillRect(x + step - rim, vy, rim, 1);
        }
        if (World.at(x + step / 2, y) === T.DEEP || World.at(x + step / 2, y) === T.SHALLOW) {
          ctx.fillStyle = '#d8d0bc'; ctx.fillRect(x, y, step, Math.max(4, Math.round(rim * 0.45)));
          ctx.fillStyle = '#f6f1e2'; ctx.fillRect(x, y, step, Math.max(2, Math.round(step * 0.09)));
        }
        if (World.at(x, y + step / 2) === T.DEEP || World.at(x, y + step / 2) === T.SHALLOW) {
          ctx.fillStyle = '#d8d0bc'; ctx.fillRect(x, y, Math.max(4, Math.round(rim * 0.45)), step);
          ctx.fillStyle = '#f6f1e2'; ctx.fillRect(x, y, Math.max(2, Math.round(step * 0.09)), step);
        }
      }
      /* irregular 1px flecks on land only: open water stays flat, with no block grid */
      ctx.fillStyle = ALT[t] || '#246f86';
      for (var k = 0; k < 7; k++) {
        var fh = (hb + k * 2654435761) >>> 0;
        var fx = x + (fh % step), fy = y + ((fh >>> 8) % step);
        ctx.fillRect(fx, fy, 1, 1);
      }
      if (t !== T.DEEP && t !== T.SHALLOW && t !== T.SANDBAR) {
        ctx.fillStyle = '#21323a';
        if (World.at(x, y + step / 2) === T.DEEP || World.at(x, y + step / 2) === T.SHALLOW) ctx.fillRect(x, y, Math.max(2, step * 0.05), step);
        if (World.at(x + step, y + step / 2) === T.DEEP || World.at(x + step, y + step / 2) === T.SHALLOW) ctx.fillRect(x + step - Math.max(2, step * 0.05), y, Math.max(2, step * 0.05), step);
        if (World.at(x + step / 2, y) === T.DEEP || World.at(x + step / 2, y) === T.SHALLOW) ctx.fillRect(x, y, step, Math.max(2, step * 0.05));
        if (World.at(x + step / 2, y + step) === T.DEEP || World.at(x + step / 2, y + step) === T.SHALLOW) ctx.fillRect(x, y + step - Math.max(2, step * 0.05), step, Math.max(2, step * 0.05));
      }
    }
    /* a soft cast shadow on the shallows south and east of the limestone: the cliffs read as raised, not painted on */
    var sh = Math.max(5, Math.round(step * 0.3));
    for (var y2 = sy; y2 < y1; y2 += step) for (var x2 = sx; x2 < x1; x2 += step) {
      var t2 = World.at(x2 + step / 2, y2 + step / 2);
      if (t2 !== T.DEEP && t2 !== T.SHALLOW) continue;
      if (World.at(x2 + step / 2, y2 - step / 2) === T.LIMESTONE) { ctx.fillStyle = 'rgba(10,20,27,.28)'; ctx.fillRect(x2, y2, step, sh); }
      if (World.at(x2 - step / 2, y2 + step / 2) === T.LIMESTONE) { ctx.fillStyle = 'rgba(10,20,27,.28)'; ctx.fillRect(x2, y2, sh, step); }
    }
  }

  /* Hi-res pass: draw every visible tile into a 480x320 screen buffer at integer pixel edges.
     A single unscaled blit follows, so adjacent tiles never leave a fractional-scale seam. */
  var hiBuf = document.createElement('canvas'), hctx = null;
  function drawTilesHi(x0, y0, x1, y1) {
    if (hiBuf.width !== W || hiBuf.height !== H) { hiBuf.width = W; hiBuf.height = H; hctx = null; }
    if (!hctx) { hctx = hiBuf.getContext('2d'); hctx.imageSmoothingEnabled = false; }
    var T = World.T, z = camZoom(), wf = Math.floor(G.time * 3) % 4;
    var camX = G.cam.x, camY = G.cam.y;
    function EX(wx) { return Math.round((wx - camX) * z + W / 2); }
    function EY(wy) { return Math.round((wy - camY) * z + H / 2); }
    hctx.fillStyle = '#1d6f8b';
    hctx.fillRect(0, 0, W, H);
    var tx0 = Math.max(0, Math.floor(x0 / 16) - 1), ty0 = Math.max(0, Math.floor(y0 / 16) - 1);
    var tx1 = Math.min(World.N - 1, Math.floor(x1 / 16) + 1), ty1 = Math.min(World.N - 1, Math.floor(y1 / 16) + 1);
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var px = tx * 16, py = ty * 16;
      var sx = EX(px), sy = EY(py), sx2 = EX(px + 16), sy2 = EY(py + 16);
      var w = Math.max(1, sx2 - sx), h = Math.max(1, sy2 - sy);
      if (sx > W || sy > H || sx + w < 0 || sy + h < 0) continue;
      var t = World.at(px + 8, py + 8);
      var hash = (tx * 73 + ty * 151) % 97, variant = hash % 3;
      var rgName = World.REGION_KEYS[World.regionIndexAt(px + 8, py + 8)];
      var TS = Art.TILES_R[rgName] || Art.TILES;
      var img = null, base = '#1d6f8b';
      if (t === T.DEEP || t === T.SHALLOW || t === T.SANDBAR) {
        var oc = Art.ocean(World.regionWeights(px + 8, py + 8));
        base = t === T.DEEP ? oc.deep : t === T.SHALLOW ? oc.shallow : '#e8d08a';
        hctx.fillStyle = base; hctx.fillRect(sx, sy, w, h);
        /* Below one screen pixel per 16px tile the animated pattern aliases into a regular
           dark water grid. Keep the open sea flat and put the detail only on the coast. */
        if (z >= 0.075) {
          img = (t === T.DEEP ? Art.WATERPAT.deep : Art.WATERPAT.shallow)[(hash % 3) * 4 + wf];
          if (img) hctx.drawImage(img, 0, 0, 16, 16, sx, sy, w, h);
        }
        if (t === T.SANDBAR) { hctx.fillStyle = '#d7bf7e'; hctx.fillRect(sx, sy, w, h); }
      } else {
        base = landBase(t);
        hctx.fillStyle = base; hctx.fillRect(sx, sy, w, h);
        if (t === T.SAND) img = TS.sand[variant];
        else if (t === T.GRASS) img = TS.grass[variant];
        else if (t === T.HIGH) img = TS.high[variant];
        else if (t === T.PATH) img = TS.path[hash % 2];
        else if (t === T.DOCK) img = TS.dock[hash % 2];
        else if (t === T.BRIDGE) img = TS.bridge[0];
        else if (t === T.STONE) img = TS.stone[hash % 2];
        else if (t === T.LIMESTONE) img = (TS.limestone || TS.stone)[hash % 3];
        else if (t === T.CAVE) img = TS.cave[hash % 2];
        else if (t === T.RAMP) img = TS.ramp[0];
        else if (t === T.CLIFF) img = TS.cliff[hash % 4];
        else if (t === T.LAVA) img = TS.lava[hash % 3];
        /* below one pixel per tile the nearest-neighbour sample would pick the 1px umber tile
           border and turn a whole pier into a black slab: draw a flat deck with a lit top lip */
        if ((t === T.DOCK || t === T.BRIDGE) && (w <= 2 || h <= 2)) {
          hctx.fillStyle = t === T.BRIDGE ? '#9a6a3a' : '#a9743f'; hctx.fillRect(sx, sy, w, h);
          hctx.fillStyle = '#c8935a'; hctx.fillRect(sx, sy, w, 1);
          hctx.fillStyle = '#7a4a26'; hctx.fillRect(sx, sy + h - 1, w, 1);
          img = null;
        }
        if (img) hctx.drawImage(img, 0, 0, 16, 16, sx, sy, w, h);
        /* planks stay readable at any zoom: 1px umber seams on a fixed world pitch */
        if ((t === T.DOCK || t === T.BRIDGE) && img) {
          var pitch = Math.max(2, Math.round(5 * z)), off = Math.round((py % 5) * z);
          hctx.fillStyle = '#24150c';
          for (var pj2 = off; pj2 < h; pj2 += pitch) hctx.fillRect(sx, sy + pj2, w, 1);
          hctx.fillStyle = 'rgba(200,147,90,.55)';
          for (pj2 = off + 1; pj2 < h; pj2 += pitch) hctx.fillRect(sx, sy + pj2, w, 1);
        }
        /* map zoom: a plain 1px edge keeps the coast readable below 2px per tile */
        if (z < 0.125) {
          hctx.fillStyle = '#24333c';
          if (!isLand(tx, ty - 1)) hctx.fillRect(sx, sy, w, 1);
          if (!isLand(tx + 1, ty)) hctx.fillRect(sx + w - 1, sy, 1, h);
          if (!isLand(tx, ty + 1)) hctx.fillRect(sx, sy + h - 1, w, 1);
          if (!isLand(tx - 1, ty)) hctx.fillRect(sx, sy, 1, h);
        }
        /* limestone: sheer seaward faces get the cool slate planes, the inland lip stays sunlit */
        if (t === T.LIMESTONE) {
          var deepS = tileAt(tx, ty + 1) !== T.LIMESTONE, deepE = tileAt(tx + 1, ty) !== T.LIMESTONE;
          var sh2 = Math.max(1, Math.round(Math.min(h * 0.5, 6 * z)));
          var sw2 = Math.max(1, Math.round(Math.min(w * 0.5, 6 * z)));
          if (deepS) {
            hctx.fillStyle = '#a3acb5'; hctx.fillRect(sx, sy + h - sh2, w, sh2);
            hctx.fillStyle = '#7d8792'; hctx.fillRect(sx, sy + h - Math.max(1, sh2 >> 1), w, Math.max(1, sh2 >> 1));
            hctx.fillStyle = '#2b303a'; hctx.fillRect(sx, sy + h - 1, w, 1);
          } else {
            hctx.fillStyle = '#f4edd4'; hctx.fillRect(sx, sy, w, Math.max(1, Math.round(2 * z)));
          }
          if (deepE) {
            hctx.fillStyle = '#a3acb5'; hctx.fillRect(sx + w - sw2, sy, sw2, h);
            hctx.fillStyle = '#7d8792'; hctx.fillRect(sx + w - Math.max(1, sw2 >> 1), sy, Math.max(1, sw2 >> 1), h);
            hctx.fillStyle = '#2b303a'; hctx.fillRect(sx + w - 1, sy, 1, h);
          }
          if (tileAt(tx - 1, ty) !== T.LIMESTONE) { hctx.fillStyle = '#f4edd4'; hctx.fillRect(sx, sy, Math.max(1, Math.round(2 * z)), h); }
          if (tileAt(tx, ty - 1) !== T.LIMESTONE) { hctx.fillStyle = '#f4edd4'; hctx.fillRect(sx, sy, w, Math.max(1, Math.round(2 * z))); }
        }
      }
    }
    /* 1px dithered coast: reef shallows, surf foam and a jittered dark edge, at screen resolution */
    World.coastBand(hctx, x0, y0, x1, y1, {
      k: z, sx: function (wx) { return (wx - camX) * z + W / 2; }, sy: function (wy) { return (wy - camY) * z + H / 2; }
    }, wf);
    /* deck furniture: support pilings, railing posts and a foam ring on every pier tile that meets water */
    var dw = Math.max(2, Math.round(6 * z)), dh = Math.max(3, Math.round(7 * z));
    for (var dty = ty0; dty <= ty1; dty++) for (var dtx = tx0; dtx <= tx1; dtx++) {
      var dt = World.at(dtx * 16 + 8, dty * 16 + 8);
      if (dt !== T.DOCK && dt !== T.BRIDGE) continue;
      var sides = [[0, -1], [0, 1], [-1, 0], [1, 0]], any = false;
      for (var si = 0; si < 4; si++) {
        var nb = World.at((dtx + sides[si][0]) * 16 + 8, (dty + sides[si][1]) * 16 + 8);
        if (nb === T.DEEP || nb === T.SHALLOW) { any = true; break; }
      }
      if (!any) continue;
      var dx0 = EX(dtx * 16), dy0 = EY(dty * 16), dx1 = EX(dtx * 16 + 16), dy1 = EY(dty * 16 + 16);
      var dwd = Math.max(1, dx1 - dx0), dht = Math.max(1, dy1 - dy0);
      for (si = 0; si < 4; si++) {
        var ox = sides[si][0], oy = sides[si][1];
        var tn = World.at((dtx + ox) * 16 + 8, (dty + oy) * 16 + 8);
        if (tn !== T.DEEP && tn !== T.SHALLOW) continue;
        var horiz = oy !== 0, span = horiz ? dwd : dht, along = 0;
        for (var q = 2; q < span; q += Math.max(4, Math.round(8 * z)), along++) {
          var bx = horiz ? dx0 + q : (ox < 0 ? dx0 : dx1 - dw);
          var by = horiz ? (oy < 0 ? dy0 - dh : dy1) : dy0 + q;
          /* piling down into the water, with a white foam ring at the foot */
          hctx.fillStyle = '#2a1a10'; hctx.fillRect(bx, by, horiz ? dw : dw, dh);
          hctx.fillStyle = '#6b4224'; hctx.fillRect(bx, by, horiz ? 1 : dw, horiz ? dh : 1);
          hctx.fillStyle = '#3d2412'; hctx.fillRect(bx + (horiz ? dw - 1 : 0), by + (horiz ? 0 : dh - 1), horiz ? 1 : dw, 1);
          hctx.fillStyle = wf % 2 ? '#e8fbfe' : '#bde6ee';
          hctx.fillRect(bx - 1, by + dh - 1, (horiz ? dw : dw) + 2, 1);
          /* railing post standing on the deck edge */
          var rx = horiz ? dx0 + q + 1 : (ox < 0 ? dx0 : dx1 - 2), ry = horiz ? (oy < 0 ? dy0 : dy1 - Math.max(3, Math.round(6 * z))) : dy0 + q;
          var rh = Math.max(3, Math.round(6 * z));
          hctx.fillStyle = '#1b110c'; hctx.fillRect(rx, ry, 2, rh);
          hctx.fillStyle = '#7a5028'; hctx.fillRect(rx, ry, 1, rh - 1);
          hctx.fillStyle = '#b27a3c'; hctx.fillRect(rx, ry, 1, 1);
        }
      }
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hiBuf, 0, 0);
    /* low-zoom foliage readability pass: keep groves legible when a 64px palm
       would otherwise be a single screen pixel */
    if (z < 0.2) {
      var PROPS = window.Art && Art.PROP;
      if (PROPS) for (var pj = 0; pj < World.props.length; pj++) {
        var pp = World.props[pj];
        if (pp.hidden) continue;
        if (pp.x < x0 - 60 || pp.x > x1 + 60 || pp.y < y0 - 100 || pp.y > y1 + 60) continue;
        if (pp.type !== 'palm' && pp.type !== 'fern' && pp.type !== 'bush' && pp.type !== 'hibiscus' && pp.type !== 'driftwood' && pp.type !== 'bottle' && pp.type !== 'lantern') continue;
        var pa = PROPS[pp.art] || (pp.art2 ? PROPS[pp.art2] : null);
        if (!pa) continue;
        var big = pp.type === 'palm' ? 2.2 : pp.type === 'bottle' ? 2.5 : 1.35;
        var ps = (pp.scale || 1) * big;
        var ssx = Math.round((pp.x - camX) * z + W / 2), ssy = Math.round((pp.y - camY) * z + H / 2);
        ctx.globalAlpha = 1;
        ctx.drawImage(pa.c, ssx - pa.ax * ps * z, ssy - pa.ay * ps * z, pa.w * ps * z, pa.h * ps * z);
      }
    }
    ctx.restore();
  }

  function drawTiles(x0, y0, x1, y1) {
    var z = camZoom();
    if (z < 0.03) { drawTilesLod(x0, y0, x1, y1, 24); return; }
    drawTilesHi(x0, y0, x1, y1);
  }

  function drawTilesLegacy(x0, y0, x1, y1) {
    var T = World.T;
    var wf = Math.floor(G.time * 3) % 4;
    if (camZoom() < 0.05) { drawTilesLod(x0, y0, x1, y1, 48); return; }
    var tx0 = Math.floor(x0 / 16) - 1, ty0 = Math.floor(y0 / 16) - 1;
    var tx1 = Math.floor(x1 / 16) + 1, ty1 = Math.floor(y1 / 16) + 1;
    tx0 = Math.max(0, tx0); ty0 = Math.max(0, ty0);
    tx1 = Math.min(World.N - 1, tx1); ty1 = Math.min(World.N - 1, ty1);
    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        var px = tx * 16, py = ty * 16;
        var t = World.at(px + 8, py + 8);
        var hash = (tx * 73 + ty * 151) % 97;
        var variant = hash % 3;
        var wv = (hash % 3) * 4 + wf;
        if (t === T.DEEP || t === T.SHALLOW || t === T.SANDBAR) {
          /* ocean colour blends smoothly between the four regional seas */
          var oc = Art.ocean(World.regionWeights(px + 8, py + 8));
          var shallow = t !== T.DEEP;
          var rgName = World.REGION_KEYS[World.regionIndexAt(px + 8, py + 8)];
          ctx.fillStyle = shallow ? oc.shallow : oc.deep;
          ctx.fillRect(px, py, 17, 17);
          ctx.drawImage(shallow ? Art.WATERPAT.shallow[wv] : Art.WATERPAT.deep[wv], px, py, 17, 17);
          if (!shallow) {
            var dm = 0;
            if (isShallowAt(tx, ty - 1)) dm |= 1;
            if (isShallowAt(tx + 1, ty)) dm |= 2;
            if (isShallowAt(tx, ty + 1)) dm |= 4;
            if (isShallowAt(tx - 1, ty)) dm |= 8;
            if (dm) ctx.drawImage(Art.WATER_EDGE[wf & 1][dm], px, py);
          } else {
            if (t === T.SANDBAR && hash % 2 === 0) {
              ctx.globalAlpha = 0.55;
              ctx.drawImage((Art.TILES_R[rgName] || Art.TILES).sandbar[0], px, py);
              ctx.globalAlpha = 1;
            }
            var mask = 0;
            if (isLand(tx, ty - 1)) mask |= 1;
            if (isLand(tx + 1, ty)) mask |= 2;
            if (isLand(tx, ty + 1)) mask |= 4;
            if (isLand(tx - 1, ty)) mask |= 8;
            if (mask) {
              /* contour shadow: the sea darkens for 3px under the island so the land reads
                 as one mass instead of a row of loose tiles */
              ctx.fillStyle = 'rgba(4,12,18,.34)';
              if (mask & 1) ctx.fillRect(px, py, 16, 3);
              if (mask & 4) ctx.fillRect(px, py + 13, 16, 3);
              if (mask & 8) ctx.fillRect(px, py, 3, 16);
              if (mask & 2) ctx.fillRect(px + 13, py, 3, 16);
              ctx.drawImage((Art.FOAM_R[rgName] || Art.FOAM)[wf][mask], px, py);
            }
            else {
              ctx.globalAlpha = 0.16;
              ctx.fillStyle = oc.deep;
              ctx.fillRect(px, py, 16, 16);
              ctx.globalAlpha = 1;
            }
          }
        } else {
          ctx.fillStyle = landBase(t);
          ctx.fillRect(px, py, 17, 17);
          drawLandTile(t, px, py, variant, tx, ty);
          /* one dark lip on every coast, just like the 1px sprite outlines */
          ctx.fillStyle = '#21323a';
          if (!isLand(tx, ty - 1)) ctx.fillRect(px, py, 16, 1);
          if (!isLand(tx + 1, ty)) ctx.fillRect(px + 15, py, 1, 16);
          if (!isLand(tx, ty + 1)) ctx.fillRect(px, py + 15, 16, 1);
          if (!isLand(tx - 1, ty)) ctx.fillRect(px, py, 1, 16);
          /* cliff drop shadow */
          if ((t === T.CLIFF || t === T.LIMESTONE) && ty + 1 < World.N) {
            var below = World.at(px + 8, py + 24);
            if (below !== t) {
              ctx.fillStyle = 'rgba(10,20,27,.30)';
              ctx.fillRect(px, py + 14, 16, 6);
            }
          }
        }
      }
    }
  }

  /* A pier that ends over water gets what a real one has: a dark lip, a 1px foam ring and
     pilings every 8 px. Only the tiles that touch the sea are drawn, so long piers stay clean. */
  function drawDockEdge(px, py, tx, ty) {
    var T = World.T, wf = Math.floor(G.time * 3) % 4;
    var sides = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (var i = 0; i < 4; i++) {
      var dx = sides[i][0], dy = sides[i][1], t = tileAt(tx + dx, ty + dy);
      if (t !== T.DEEP && t !== T.SHALLOW) continue;
      /* hard shadow where the deck hangs over the sea */
      ctx.fillStyle = '#1b110c';
      if (dy) ctx.fillRect(px, dy < 0 ? py - 1 : py + 16, 16, dy < 0 ? 1 : 1);
      else ctx.fillRect(dx < 0 ? px - 1 : px + 16, py, 1, 16);
      /* foam ring, two frames, no gradient */
      ctx.fillStyle = wf < 2 ? '#e6fbff' : '#bcdfe8';
      if (dy) ctx.fillRect(px + 1, dy < 0 ? py - 2 : py + 17, 14, 1);
      else ctx.fillRect(dx < 0 ? px - 2 : px + 17, py + 1, 1, 14);
      /* pilings */
      for (var k = 3; k < 16; k += 8) {
        var bx, by;
        if (dy) { bx = px + k; by = dy < 0 ? py - 5 : py + 15; }
        else { bx = dx < 0 ? px - 4 : px + 15; by = py + k; }
        ctx.fillStyle = '#3d2412';
        ctx.fillRect(bx, by, dy ? 3 : 5, dy ? 5 : 3);
        ctx.fillStyle = dy < 0 ? '#7a4a26' : '#241811';
        ctx.fillRect(bx, dy ? by : by + 2, 3, 1);
        ctx.fillStyle = '#6b4224';
        ctx.fillRect(bx, dy ? by + 1 : by, dy ? 1 : 1, dy ? 3 : 1);
      }
    }
  }

  function isShallowAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= World.N || ty >= World.N) return false;
    var t = World.at(tx * 16 + 8, ty * 16 + 8);
    return t === World.T.SHALLOW || t === World.T.SANDBAR;
  }

  function isLand(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= World.N || ty >= World.N) return false;
    var t = World.at(tx * 16 + 8, ty * 16 + 8);
    return t !== World.T.DEEP && t !== World.T.SHALLOW && t !== World.T.SANDBAR;
  }

  function landBase(t) {
    var T = World.T;
    return t === T.SAND ? '#f2d38a' : t === T.GRASS ? '#6ab04c' : t === T.HIGH ? '#4f8a3d' :
      t === T.PATH ? '#c9a66b' : t === T.CLIFF ? '#8a8a7a' : t === T.LIMESTONE ? '#dfd5b8' : t === T.DOCK ? '#8b5a2b' :
        t === T.BRIDGE ? '#9a6a3a' : t === T.STONE ? '#b0b0b0' : t === T.CAVE ? '#3a3a42' :
          t === T.RAMP ? '#a98a5a' : t === T.LAVA ? '#e85d04' : '#f2d38a';
  }
  function blitTile(img, px, py) { ctx.drawImage(img, px, py, 17, 17); }
  function drawLandTile(t, px, py, variant, tx, ty) {
    var T = World.T;
    var rgName = World.REGION_KEYS[World.regionIndexAt(px + 8, py + 8)];
    var TS = Art.TILES_R[rgName] || Art.TILES;
    if (t === T.SAND) { blitTile(TS.sand[variant], px, py); drawShore(px, py, tx, ty); }
    else if (t === T.GRASS) { blitTile(TS.grass[variant], px, py); drawFringe(px, py, tx, ty); }
    else if (t === T.HIGH) { blitTile(TS.high[variant], px, py); drawFringe(px, py, tx, ty); }
    else if (t === T.PATH) blitTile(TS.path[hashVariant(tx, ty, 2)], px, py);
    else if (t === T.CLIFF) {
      var north = tileAt(tx, ty - 1), south = tileAt(tx, ty + 1);
      var walkNorth = north === T.HIGH || north === T.GRASS || north === T.STONE || north === T.PATH || north === T.RAMP || north === T.SAND;
      var walkSouth = south !== T.CLIFF && south !== T.DEEP && south !== T.SHALLOW;
      var cv = (tx * 7 + ty * 13) % 4;
      if (walkNorth) blitTile(TS.cliff[cv], px, py);
      else if (walkSouth) blitTile(TS.cliffFace[cv], px, py);
      else blitTile(TS.cliffBody[cv], px, py);
    }
    else if (t === T.DOCK) { blitTile(TS.dock[hashVariant(tx, ty, 2)], px, py); drawDockEdge(px, py, tx, ty); }
    else if (t === T.BRIDGE) blitTile(TS.bridge[0], px, py);
    else if (t === T.STONE) blitTile(TS.stone[hashVariant(tx, ty, 2)], px, py);
    else if (t === T.LIMESTONE) blitTile((TS.limestone || TS.stone)[hashVariant(tx, ty, 3)], px, py);
    else if (t === T.CAVE) blitTile(TS.cave[hashVariant(tx, ty, 2)], px, py);
    else if (t === T.RAMP) blitTile(TS.ramp[0], px, py);
    else if (t === T.LAVA) {
      ctx.drawImage(TS.lava[hashVariant(tx, ty, 3)], px, py);
      var pulse = 0.35 + 0.25 * Math.sin(G.time * 3.4 + tx * 1.7 + ty * 2.3);
      ctx.fillStyle = 'rgba(255,150,0,' + pulse.toFixed(2) + ')';
      ctx.fillRect(px + 3, py + 6, 3, 1);
      ctx.fillStyle = 'rgba(255,209,102,' + (pulse * 0.7).toFixed(2) + ')';
      ctx.fillRect(px + 9, py + 11, 2, 1);
    }
    else blitTile(TS.sand[variant], px, py);
  }
  function hashVariant(tx, ty, n) { return (tx * 7 + ty * 13) % n; }

  function tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= World.N || ty >= World.N) return World.T.DEEP;
    return World.at(tx * 16 + 8, ty * 16 + 8);
  }

  function drawShore(px, py, tx, ty) {
    var T = World.T, m = 0;
    if (isWater(tx, ty - 1)) m |= 1;
    if (isWater(tx + 1, ty)) m |= 2;
    if (isWater(tx, ty + 1)) m |= 4;
    if (isWater(tx - 1, ty)) m |= 8;
    if (m) {
      var rg = World.REGION_KEYS[World.regionIndexAt(px + 8, py + 8)];
      ctx.drawImage((Art.SHORE_R[rg] || Art.SHORE)[m], px, py);
    }
  }

  function isWater(tx, ty) {
    var t = tileAt(tx, ty);
    return t === World.T.SHALLOW || t === World.T.DEEP;
  }

  function drawFringe(px, py, tx, ty) {
    var T = World.T, m = 0;
    if (tileAt(tx, ty - 1) === T.SAND) m |= 1;
    if (tileAt(tx + 1, ty) === T.SAND) m |= 2;
    if (tileAt(tx, ty + 1) === T.SAND) m |= 4;
    if (tileAt(tx - 1, ty) === T.SAND) m |= 8;
    if (m) {
      var rg = World.REGION_KEYS[World.regionIndexAt(px + 8, py + 8)];
      ctx.drawImage((Art.FRINGE_R[rg] || Art.FRINGE)[m], px, py);
    }
  }

  function drawEntitiesAndProps(x0, y0, x1, y1) {
    var list = [];
    var bandSize = World.SIZE / 20;
    var b0 = Math.max(0, Math.floor(y0 / bandSize) - 1);
    var b1 = Math.min(19, Math.floor(y1 / bandSize) + 1);
    for (var b = b0; b <= b1; b++) {
      var arr = World.propBands[b];
      if (!arr) continue;
      for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        if (p.hidden) continue;
        var pa = Art.PROP[p.art];
        /* every sprite, large or small, culls on its full drawn box: a traced cliff half off-screen still draws */
        if (pa) { if (p.x + (pa.w - pa.ax) * p.scale < x0 - 16 || p.x - pa.ax * p.scale > x1 + 16 || p.y + (pa.h - pa.ay) * p.scale < y0 - 16 || p.y - pa.ay * p.scale > y1 + 16) continue; }
        else if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 130 || p.y > y1 + 60) continue;
        list.push(p);
      }
    }
    /* chest on ground */
    if (window.Extras) Extras.fieldList(list, x0, y0, x1, y1);
    if (G.groundChest) list.push({ type: 'groundchest', x: G.groundChest.x, y: G.groundChest.y, chest: G.groundChest, solidR: 0 });
    /* one Y-sorted list: props, crew/NPCs, the captain (his pet draws with him) and the sloop */
    list.push({ y: G.mode === 'foot' ? G.player.y : 1e9, player: 1 });
    list.push({ y: G.sloop.y, sloop: 1 });
    function drawEntity(e) {
      if (e.player) drawPlayer();
      else if (e.sloop) drawSloop();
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
    if (p.type === 'groundchest') {
      var ch = Art.PROP[p.chest.ashen ? 'chest_ashen' : 'chest' + p.chest.tier] || Art.PROP['chest' + p.chest.tier];
      var bob = Math.sin(G.time * 3) * 1;
      ctx.drawImage(Art.PROP.hole.c, Math.round(p.x - 10), Math.round(p.y - 6));
      ctx.drawImage(ch.c, Math.round(p.x - ch.ax), Math.round(p.y - ch.ay - 4 + bob));
      ctx.drawImage(Art.PROP.sparkle.c, Math.round(p.x + 8), Math.round(p.y - 20 + bob));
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

  function drawPlayer() {
    if (G.mode !== 'foot') return;
    if (G.state === 'wake') return;      /* the wake-up draws its own prone / kneeling captain */
    var p = G.player;
    var frames = Art.pirate[p.dir] || Art.pirate.down;
    var img = frames[p.frame] || frames[0];
    ctx.fillStyle = 'rgba(10,20,27,.26)';
    ctx.fillRect(Math.round(p.x - 6), Math.round(p.y - 2), 13, 3);
    var bob = G.digAnim > 0 ? Math.round(Math.sin(G.digAnim * 25) * 1) : 0;
    if (window.Pets) Pets.drawFoot(ctx, p, G.time, 1 / 60);
    ctx.drawImage(img, Math.round(p.x - 16), Math.round(p.y - 39 + bob));
    if (window.Town) Town.gear(ctx, p.x - 16, p.y - 39 + bob, p.dir, p.frame);
    if (G.carry) {
      var ch = Art.PROP[G.carry.ashen ? 'chest_ashen' : 'chest' + G.carry.tier] || Art.PROP['chest' + G.carry.tier];
      ctx.drawImage(ch.c, Math.round(p.x - ch.ax), Math.round(p.y - 40));
      if (G.carry.curse && window.Extras) Extras.drawCurse(ctx, G.carry, p.x, p.y - 40, G.time);
    }
    if (G.digAnim > 0) {
      /* shovel swing */
      var a = Math.sin(G.digAnim * 18) * 3;
      var sk = window.Town ? Town.skinCol('t_shovel') : null;
      ctx.fillStyle = sk ? sk[1] : '#8b5a2b';
      ctx.fillRect(Math.round(p.x + 7), Math.round(p.y - 12 + a), 2, 9);
      ctx.fillStyle = sk ? sk[3] : '#adb5bd';
      ctx.fillRect(Math.round(p.x + 6), Math.round(p.y - 4 + a), 4, 3);
    }
    /* dig spot cue */
    var m = activeMap();
    if (m) {
      var blink = Math.sin(G.time * 5) > 0;
      if (blink) {
        ctx.fillStyle = '#c1121f';
        ctx.fillRect(Math.round(m.x - 1), Math.round(m.y - 9), 2, 8);
        ctx.fillRect(Math.round(m.x - 5), Math.round(m.y - 5), 10, 2);
      }
    }
  }

  function drawSloop() {
    var s = G.sloop;
    var idx = ((Math.round(s.angle / (Math.PI / 8)) % 16) + 16) % 16;
    var set = Art.sloop.sets[idx];
    if (!set) return;
    var sailFrame = [0, 1, 2][s.sail];
    var img = set[sailFrame];
    var bob = Math.sin(G.time * 2.2) * 1.2;
    var half = Art.sloop.size / 2;
    var px = Math.round(s.x - half), py = Math.round(s.y - half + bob);
    /* wake behind anchored ship */
    if (Math.abs(s.speed) < 4) {
      ctx.fillStyle = 'rgba(202,240,248,.20)';
      ctx.fillRect(Math.round(s.x - 46), Math.round(s.y - 2), 10, 2);
    }
    ctx.drawImage(img, px, py);
    /* deck cargo */
    var chests = s.chests;
    for (var i = 0; i < chests.length && i < 4; i++) {
      var lx = -20 + (i % 2) * 12, ly = -7 + Math.floor(i / 2) * 11;
      var rx = lx * Math.cos(s.angle) - ly * Math.sin(s.angle);
      var ry = lx * Math.sin(s.angle) + ly * Math.cos(s.angle);
      var cargo = chests[i];
      var sc = Art.PROP[cargo && cargo.ashen ? 'chest_small_ashen' : 'chest_small'] || Art.PROP.chest_small;
      ctx.drawImage(sc.c, Math.round(s.x + rx - sc.ax), Math.round(s.y + ry - sc.ay + bob));
    }
    if (window.Pets) Pets.drawBow(ctx, s, bob, G.time);
    /* anchored marker */
    if (s.sail === 0 && Math.abs(s.speed) < 6 && G.mode === 'sail') {
      ctx.drawImage(Art.icons.anchor, Math.round(s.x - 6), Math.round(s.y - 40));
    }
  }

  /* ---------------- boot ---------------- */
  /* Integer scale only: every art pixel maps to a whole number of device pixels, so GBA pixels stay
     crisp (no half-pixel shimmer on iPads and desktops). Below 1x the game letterboxes via CSS. */
  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var fit = Math.min(vw / W, vh / H);
    if (fit >= 1) {
      var k = Math.max(1, Math.floor(fit));
      canvas.style.width = (W * k) + 'px';
      canvas.style.height = (H * k) + 'px';
    } else {
      /* a viewport smaller than 480x320 CSS px (small phones in portrait): shrink to fit, keep aspect */
      canvas.style.width = Math.floor(W * fit) + 'px';
      canvas.style.height = Math.floor(H * fit) + 'px';
    }
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - (loop.last || ts)) / 1000);
    loop.last = ts;
    G.bobTime += dt;
    update(dt);
    render();
    if (window.Extras && Extras.postFx) Extras.postFx(ctx, canvas, G.time);
    requestAnimationFrame(loop);
  }

  function init() {
    canvas = document.getElementById('screen');
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

    try { G.hasSave = !!localStorage.getItem(SAVE_KEY); } catch (e) { G.hasSave = false; }
    if (G.hasSave) load();

    bindInput();
    if (window.Crew) Crew.onToast(addToast);
    document.getElementById('btnSpy').classList.toggle('hidden', !G.upgrades.spy);
    document.getElementById('musicLabel').textContent = G.music ? 'MUSIC' : 'MUTED';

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
    init: init, pressA: pressA, pressB: pressB,
    save: save, load: load, newGame: newGame,
    stageComplete: stageComplete, openBattle: openBattle, openDeck: openDeck,
    signVoyage: signVoyage, buyItem: buyItem, equipItem: equipItem,
    donate: donate, equipItemById: equipItem, openStage: openStage,
    toast: addToast,
    exploreShore: exploreShore,
    held: function () { return { a: !!G.aHeld, left: !!(keys['KeyA'] || keys['ArrowLeft'] || dirs.left), right: !!(keys['KeyD'] || keys['ArrowRight'] || dirs.right), up: !!(keys['KeyW'] || keys['ArrowUp'] || dirs.up), down: !!(keys['KeyS'] || keys['ArrowDown'] || dirs.down) }; },
    giveMap: function () { var m = randomMap(); if (m) { G.maps.push(m); save(); addToast('A SEALED BOTTLE CHART WASHES ABOARD', 'gold'); } },
    nearSeapost: function () {
      var px = G.mode === 'foot' ? G.player.x : G.sloop.x, py = G.mode === 'foot' ? G.player.y : G.sloop.y;
      for (var i = 0; i < World.islands.length; i++) { var is = World.islands[i]; if (is.kind === 'seaport' && is.parts && is.parts[0] && Math.hypot(is.parts[0].x - px, is.parts[0].y - py) < 300) return true; }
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
