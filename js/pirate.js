/* Keg Lords — Infinite Pirate Generator carousel.
   8 procedural captains on barrel pedestals under lantern light. 32x32 busts baked from flat
   rects with 4-tone ramps, 1px dark outlines and dithered chiaroscuro. */
(function () {
  'use strict';
  var W = 480, H = 320, BK = '#14100c';

  var SKIN = [['#5a3a24', '#8a5a34', '#b87a4a', '#d8a070'], ['#6a4a30', '#9a6a44', '#c89468', '#e0b48c'],
    ['#8a6440', '#b8875a', '#dcae80', '#f0cba4'], ['#a87a52', '#c89a6c', '#e8c19a', '#f8dcbc']];
  var HAIR = [['#1a1210', '#2b2118', '#3a2a1a', '#4a3120'], ['#3a2416', '#5a3a22', '#7a5028', '#9a6a3a'],
    ['#6a4a20', '#9a6a2a', '#c9973f', '#e8c060'], ['#8a8a90', '#b0b0b8', '#d0d0d8', '#f0f0f4']];
  var COAT = [['#4a1010', '#7a1f22', '#a4161a', '#c2351a'], ['#10283a', '#1d4a63', '#1d6f8b', '#48cae4'],
    ['#1a3a24', '#2a5a34', '#3a7a44', '#6aab5a'], ['#2a1a34', '#4a2a5a', '#6a3a8a', '#a86ac8'],
    ['#3a2a14', '#5a3a1c', '#7a5028', '#b27a3c']];
  var HATP = [['#1b263b', '#0f1a26'], ['#2b2118', '#15100b'], ['#5a0d10', '#3a0a0c'], ['#e3d5b8', '#c9b99a']];

  function hash(a, b) { var h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >> 13)) * 1274126177; return (h ^ (h >> 16)) >>> 0; }
  function r(R, n) { return R % n; }

  var BUILDS = ['LEAN', 'BURLY', 'TALL', 'WEATHERED'];
  function roll(seed) {
    var R = seed | 0;
    var p = {
      seed: R,
      build: r(hash(R, 1), 4),
      skin: r(hash(R, 2), 4),
      hair: r(hash(R, 3), 4),
      hairStyle: r(hash(R, 4), 4),
      beard: r(hash(R, 5), 4),
      coat: r(hash(R, 6), 5),
      hat: r(hash(R, 7), 4),
      patch: r(hash(R, 8), 3) === 0,
      hook: r(hash(R, 9), 4) === 0,
      peg: r(hash(R, 10), 4) === 0,
      scar: r(hash(R, 11), 3) === 0,
      teeth: r(hash(R, 12), 4) === 0,
      tattoo: r(hash(R, 13), 3) === 0
    };
    var names = ['BLACKWATER', 'SALTMAW', 'GRIMSBY', 'TIDECALL', 'IRONBESS', 'REEK', 'HALF-HITCH', 'SEAWRACK', 'CUTLASS KATE', 'BRINECAP', 'MOSSBEARD', 'DOG-EARED JACK'];
    p.name = names[r(hash(R, 14), names.length)];
    return p;
  }

  /* ------------------------------------------------------------ 32x32 bust */
  var bustCache = {};
  function bust(p) {
    if (bustCache[p.seed]) return bustCache[p.seed];
    var c = document.createElement('canvas'); c.width = 32; c.height = 32;
    var g = c.getContext('2d');
    function px(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    var S = SKIN[p.skin], HR = HAIR[p.hair], CT = COAT[p.coat], HT = HATP[p.hat];
    var wide = p.build === 1 ? 2 : p.build === 0 ? -1 : 0;      /* burly / lean shoulders */
    var tall = p.build === 2 ? -1 : 0;

    /* shoulders and coat */
    px(4 - wide, 24 + tall, 24 + wide * 2, 8, BK);
    px(5 - wide, 25 + tall, 22 + wide * 2, 7, CT[1]);
    px(6 - wide, 25 + tall, 20 + wide * 2, 2, CT[2]);
    px(15 + (p.hook ? 2 : 0), 25 + tall, 2, 7, CT[0]);
    px(9, 23 + tall, 14, 2, '#f4ecd8');                          /* shirt line */
    px(10, 23 + tall, 12, 1, '#8a8272');
    if (p.tattoo) { px(7 - wide, 27 + tall, 1, 1, '#2a5a34'); px(8 - wide, 28 + tall, 2, 1, '#2a5a34'); }
    if (p.hook) { px(25 + wide, 25 + tall, 3, 2, '#9a9aa4'); px(26 + wide, 27 + tall, 2, 3, '#6e6e78'); px(27 + wide, 29 + tall, 1, 1, '#9a9aa4'); }

    /* head */
    px(9, 10 + tall, 14, 14, BK);
    px(10, 11 + tall, 12, 12, S[2]);
    px(10, 11 + tall, 12, 3, S[3]);
    px(10, 20 + tall, 12, 3, S[1]);
    px(12, 23 + tall, 8, 2, S[1]);
    /* ears */
    px(8, 15 + tall, 2, 3, S[1]); px(22, 15 + tall, 2, 3, S[1]);

    /* hair styles */
    if (p.hairStyle === 0) { px(9, 9 + tall, 14, 4, HR[1]); px(9, 9 + tall, 14, 1, HR[2]); px(8, 12 + tall, 2, 4, HR[1]); px(22, 12 + tall, 2, 4, HR[1]); }
    else if (p.hairStyle === 1) { px(9, 8 + tall, 14, 5, HR[0]); px(10, 8 + tall, 12, 1, HR[2]); px(7, 11 + tall, 3, 6, HR[1]); }
    else if (p.hairStyle === 2) { px(9, 10 + tall, 14, 3, HR[1]); px(7, 12 + tall, 2, 8, HR[0]); px(23, 12 + tall, 2, 8, HR[0]); }
    else { px(10, 9 + tall, 12, 3, HR[3]); px(9, 11 + tall, 14, 1, HR[2]); }

    /* beard */
    if (p.beard === 1) { px(11, 19 + tall, 10, 4, HR[1]); px(12, 23 + tall, 8, 2, HR[0]); }
    else if (p.beard === 2) { px(11, 20 + tall, 10, 3, HR[1]); px(12, 18 + tall, 2, 2, HR[1]); px(18, 18 + tall, 2, 2, HR[1]); }
    else if (p.beard === 3) { px(10, 18 + tall, 12, 6, HR[2]); px(11, 24 + tall, 10, 2, HR[1]); px(13, 17 + tall, 6, 2, HR[2]); }

    /* eyes, patch, scar */
    if (p.patch) { px(12, 14 + tall, 3, 3, BK); px(12, 13 + tall, 3, 1, '#2a1a10'); px(11, 13 + tall, 1, 4, '#2a1a10'); px(17, 15 + tall, 2, 1, BK); }
    else { px(12, 15 + tall, 2, 1, BK); px(17, 15 + tall, 2, 1, BK); px(12, 14 + tall, 2, 1, S[3]); }
    if (p.scar) { px(18, 13 + tall, 1, 5, '#8a4a3a'); px(17, 15 + tall, 1, 1, '#8a4a3a'); }
    /* nose and mouth */
    px(15, 16 + tall, 2, 3, S[1]); px(15, 18 + tall, 2, 1, S[0]);
    if (p.teeth) { px(13, 20 + tall, 6, 1, BK); px(14, 20 + tall, 1, 1, '#ffd166'); px(17, 20 + tall, 1, 1, '#ffd166'); }
    else px(13, 20 + tall, 6, 1, '#7a3a2a');

    /* hat */
    if (p.hat === 0) { px(7, 7 + tall, 18, 3, HT[0]); px(8, 5 + tall, 16, 3, HT[0]); px(8, 5 + tall, 16, 1, HT[1]); px(6, 8 + tall, 20, 1, HT[1]); }
    else if (p.hat === 1) { px(9, 6 + tall, 14, 4, HT[0]); px(9, 6 + tall, 14, 1, HT[1]); px(6, 9 + tall, 20, 2, HT[0]); px(6, 9 + tall, 20, 1, HT[1]); }
    else if (p.hat === 2) { px(8, 8 + tall, 16, 3, HT[0]); px(8, 8 + tall, 16, 1, HT[1]); px(14, 5 + tall, 4, 3, HT[0]); px(19, 7 + tall, 7, 2, HT[1]); }
    else { px(9, 9 + tall, 14, 2, HT[1]); px(10, 11 + tall, 12, 1, HT[0]); }
    /* gold earring */
    px(23, 18 + tall, 1, 1, '#ffd166');

    /* outline pass */
    var im = g.getImageData(0, 0, 32, 32), d = im.data, edge = [];
    function a(x, y) { return x < 0 || y < 0 || x > 31 || y > 31 ? 0 : d[(y * 32 + x) * 4 + 3]; }
    for (var y = 0; y < 32; y++) for (var x = 0; x < 32; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push([x, y]);
    edge.forEach(function (e) { g.fillStyle = BK; g.fillRect(e[0], e[1], 1, 1); });
    bustCache[p.seed] = c;
    return c;
  }

  /* ------------------------------------------------------------ state */
  var ST = { slots: [], fav: {}, rot: 0, sel: 0, t: 0, spin: 0, smoke: [], confirmed: false };
  function open() {
    if (!ST.slots.length) regen(true);
    var g = window.Game && Game.g; if (g) g.state = 'pirates';
    ST.confirmed = false;
  }
  function regen(all) {
    var base = (Date.now() ^ (Math.random() * 1e9)) | 0;
    for (var i = 0; i < 8; i++) if (all || !ST.fav[i]) ST.slots[i] = roll(base + i * 7919);
  }
  function spin() { regen(false); ST.spin = 1; puff(); }
  function puff() {
    for (var i = 0; i < 18; i++) ST.smoke.push({ x: 70 + Math.random() * 340, y: 150 + Math.random() * 80, vx: (Math.random() - 0.5) * 20, vy: -12 - Math.random() * 16, life: 1 });
  }
  function current() { return ST.slots[ST.sel]; }

  function confirm() {
    var p = current();
    if (!p) return;
    try {
      if (window.Extras && Extras.S) { var S = Extras.S(); S.look = p; Extras.save(); }
      if (window.Crew && Crew.S && Crew.S.me) { Crew.S.me.look = p; if (Crew.save) Crew.save(); }
      localStorage.setItem('keg_lords.look', JSON.stringify(p));
    } catch (e) { }
    ST.confirmed = true;
    var g = window.Game && Game.g;
    if (g) { g.state = 'title'; if (window.Game && Game.newGame) Game.newGame(); }
    if (window.Game && Game.toast) Game.toast('YOU SAIL AS ' + p.name, 'gold');
  }

  /* ------------------------------------------------------------ draw */
  function draw(ctx, g) {
    var hot = [], t = g && g.time || 0;
    ST.t = t;
    /* night dock backdrop */
    ctx.fillStyle = '#0b1a24'; ctx.fillRect(0, 0, W, H);
    for (var s = 0; s < 3; s++) { ctx.fillStyle = s & 1 ? '#122432' : '#0f1f2b'; ctx.fillRect(0, 60 + s * 34, W, 34); }
    ctx.fillStyle = '#0a1620'; ctx.fillRect(0, 168, W, 152);
    /* moored hulls on the dark water behind the dock */
    ctx.fillStyle = '#0d2230'; ctx.fillRect(0, 148, W, 20);
    ctx.fillStyle = '#16323f'; ctx.fillRect(0, 148, W, 2);
    for (var b = 0; b < 4; b++) {
      var bx = 50 + b * 118 + Math.round(Math.sin(b * 2.1) * 8);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx, 132, 46, 16);
      ctx.fillStyle = '#1b263b'; ctx.fillRect(bx + 2, 134, 42, 12);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx + 20, 96, 2, 38);
      ctx.fillStyle = '#e3d5b8'; ctx.fillRect(bx + 14, 104, 10, 12);
      ctx.fillStyle = '#c9b99a'; ctx.fillRect(bx + 14, 104, 10, 1);
      ctx.fillStyle = '#0a1620'; ctx.fillRect(bx + 22, 100, 12, 1);
    }
    for (var st = 0; st < 22; st++) {
      ctx.fillStyle = (st % 5 === 0) ? '#dfeaff' : '#4a6478';
      ctx.fillRect(6 + (st * 73) % 464, 12 + (st * 37) % 84, 1, 1);
    }
    for (var p2 = 0; p2 < 16; p2++) { ctx.fillStyle = p2 & 1 ? '#5a3a22' : '#4a2f1b'; ctx.fillRect(p2 * 30, 172, 30, 148); ctx.fillStyle = '#2a1a10'; ctx.fillRect(p2 * 30, 172, 1, 148); }
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, 168, W, 4);

    /* lantern strings */
    for (var L = 0; L < 6; L++) {
      var lx = 40 + L * 80, ly = 30 + Math.round(Math.sin(L * 1.3) * 6);
      var sw = Math.round(Math.sin(t * 1.6 + L) * 2);
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(lx, 0, 1, ly - 6);
      ctx.fillStyle = BK; ctx.fillRect(lx - 4 + sw, ly - 6, 9, 11);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(lx - 3 + sw, ly - 5, 7, 9);
      ctx.fillStyle = Math.floor(t * 5 + L) % 9 === 0 ? '#fff3b0' : '#ffd166';
      ctx.fillRect(lx - 2 + sw, ly - 3, 5, 5);
      ctx.fillStyle = 'rgba(255,209,102,.10)';
      ctx.fillRect(lx - 14 + sw, ly - 2, 29, 30);
    }

    /* the carousel: five slots across, centre one biggest */
    for (var i = 0; i < 8; i++) {
      var d = ((i - ST.sel) % 8 + 8) % 8;
      if (d > 4) d -= 8;                                   /* -3..4 */
      var ax = 240 + d * 78, sc = d === 0 ? 3 : 2;
      var hidden = Math.abs(d) > 2;
      if (hidden) continue;
      var p = ST.slots[i];
      if (!p) continue;
      /* barrel pedestal */
      var by = 236;
      ctx.fillStyle = 'rgba(8,14,20,.45)'; ctx.fillRect(ax - 34, by + 44, 68, 6);
      ctx.fillStyle = BK; ctx.fillRect(ax - 30, by, 60, 44);
      ctx.fillStyle = '#5a3a1c'; ctx.fillRect(ax - 28, by + 2, 56, 40);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(ax - 28, by + 6, 56, 5);
      ctx.fillStyle = '#4a2f1b'; ctx.fillRect(ax - 28, by + 22, 56, 4);
      ctx.fillStyle = '#6e6e78'; ctx.fillRect(ax - 28, by + 10, 56, 2); ctx.fillRect(ax - 28, by + 30, 56, 2);
      ctx.fillStyle = '#8a5a30'; ctx.fillRect(ax - 26, by + 4, 2, 36);

      /* bust, scaled, on a 3px shadow */
      var img = bust(p);
      ctx.drawImage(img, ax - 16 * sc, by - 32 * sc, 32 * sc, 32 * sc);
      /* favourite pin */
      if (ST.fav[i]) {
        ctx.fillStyle = BK; ctx.fillRect(ax - 30, by - 32 * sc - 12, 12, 12);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(ax - 29, by - 32 * sc - 11, 10, 10);
        ctx.fillStyle = '#8a5a1e'; ctx.fillRect(ax - 26, by - 32 * sc - 8, 4, 4);
      }
      if (i === ST.sel) {
        ctx.fillStyle = '#ffd166'; ctx.fillRect(ax - 40, by + 52, 80, 2);
        ctx.fillStyle = '#f9c74f'; ctx.fillRect(ax - 20, by + 56, 40, 1);
      }
      hot.push({ x: ax - 40, y: by - 32 * sc, w: 80, h: 130, fn: function (idx) { return function () { ST.sel = idx; }; }(i) });
    }

    /* smoke puffs from a spin */
    for (var k = ST.smoke.length - 1; k >= 0; k--) {
      var p3 = ST.smoke[k];
      p3.x += p3.vx * 0.016; p3.y += p3.vy * 0.016; p3.life -= 0.012;
      if (p3.life <= 0) { ST.smoke.splice(k, 1); continue; }
      ctx.fillStyle = 'rgba(232,224,200,' + (0.5 * p3.life).toFixed(2) + ')';
      ctx.fillRect(Math.round(p3.x), Math.round(p3.y), 2, 2);
    }

    /* header and name plate */
    Art.panel(ctx, 6, 4, 468, 22, 'dark');
    Art.text(ctx, 'INFINITE PIRATE GENERATOR', 16, 9, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, '8 ' + '/ ' + 'POTENTIAL CAPTAINS', 466, 9, { color: 'teal', align: 'right', shadow: 'dark' });
    var cp = current();
    if (cp) {
      Art.panel(ctx, 150, 276, 180, 20, 'parch');
      Art.text(ctx, cp.name + '  ' + BUILDS[cp.build], 240, 282, { color: 'ink', align: 'center', shadow: null });
    }
    Art.text(ctx, '[<] [>] TURN    [X] SPIN    [Y] FAVOUR', 240, 300, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, '[A] SET SAIL AS THIS PIRATE', 240, 312, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 294, w: W, h: 26, fn: confirm, act: 'pirateconfirm' });
    return hot;
  }

  function key(code) {
    var g = window.Game && Game.g;
    if (!g || g.state !== 'pirates') return false;
    if (code === 'ArrowLeft' || code === 'KeyA') { ST.sel = (ST.sel + 7) % 8; return true; }
    if (code === 'ArrowRight' || code === 'KeyD') { ST.sel = (ST.sel + 1) % 8; return true; }
    if (code === 'KeyX') { spin(); return true; }
    if (code === 'KeyY') { ST.fav[ST.sel] = !ST.fav[ST.sel]; if (window.Chiptune) try { Chiptune.sfx('ui'); } catch (e) { } return true; }
    if (code === 'KeyZ' || code === 'Space' || code === 'Enter') { confirm(); return true; }
    return false;
  }

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (key(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  window.Pirate = {
    open: open, draw: draw, spin: spin, confirm: confirm, current: current,
    slots: function () { return ST.slots; },
    state: function () { return ST; },
    look: function () { try { return JSON.parse(localStorage.getItem('keg_lords.look') || 'null'); } catch (e) { return null; } }
  };
})();
