/* THE MYSTERY OF MISTER MCFLY XXVI - 4-chapter story arc layered on the Gilded Sands arc (kl_arc_v1). */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = function (c, t, x, y, col, al, sh) { return Art.text(c, t, x, y, { color: col || 'white', align: al, shadow: sh === undefined ? 'dark' : sh }); }, W = 480, H = 320;
  var SITES = {
    cove: { isl: 'sanctuary', cap: 'CAPTAIN BRINEBONE', place: 'SANCTUARY COVE (F-7)', dx: -64, dy: 52, col: '#4fa8b8',
      clue: 'WHERE THE SAND BENDS TO HOLD THE SEA, THE FIRST KEY SLEEPS UNDER AN ARCH OF STONE.',
      q: 'I FILL YOUR SAILS BUT HAVE NO HANDS. I MOVE THE SEA BUT HAVE NO FEET. WHAT AM I?', a: ['WIND', 'ANCHOR', 'TIDE'], ok: 0 },
    grave: { isl: 'galleon', cap: 'CAPTAIN HULLROT', place: "GALLEON'S GRAVE (R-8)", dx: 60, dy: 54, col: '#9a7b4f',
      clue: 'A SHIP THAT NEVER SAILS KEEPS THE SECOND KEY IN ITS STERN. THE DEAD STILL STAND WATCH.',
      q: 'THE MORE OF ME YOU TAKE, THE MORE YOU LEAVE BEHIND. WHAT AM I?', a: ['GOLD', 'FOOTSTEPS', 'RUM'], ok: 1 },
    rime: { isl: 'rimehold', cap: 'CAPTAIN RIMECLAW', place: 'RIMEHOLD, FROZEN FRONTIER', dx: -54, dy: 50, col: '#bfe3f0',
      clue: 'WHERE THE ICE BITES HARDEST, THE LAST KEY WAITS BESIDE A COLD, STILL HEARTH.',
      q: 'I COME ONCE IN A MINUTE, TWICE IN A MOMENT, NEVER IN A THOUSAND YEARS... SAY THE RIGHT PAIR.', a: ['SALT AND SAND', 'NIGHT AND DAY', 'FIRE AND ICE'], ok: 1 }
  };
  var KEYS = ['cove', 'grave', 'rime'], CH = ['', 'THE LEFT-BEHIND SLOOP', 'THREE KEYS OF THE GOLD HOARDER', 'THE K-11 SPECTRAL GROTTO', 'THE LEGACY CLAIMED'];
  function arc() { try { return JSON.parse(localStorage.getItem('kl_arc_v1') || '{}'); } catch (e) { return {}; } }
  function st() { var E = Extras.S(); return E.story || (E.story = { ch: 1, frag: {}, hatch: 0, won: 0 }); }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function chapter() {
    var s = st(), a = arc();
    if (s.ch === 1 && a.bottle && a.sloop && a.maiden && a.crew) { s.ch = 2; Extras.save(); toast('CH.2: THREE KEYS OF THE GOLD HOARDER', 'gold'); }
    return s.ch;
  }
  function frags() { var s = st(), n = 0; KEYS.forEach(function (k) { if (s.frag[k]) n++; }); return n; }
  function lmOf(isl) { var l = (window.World && World.landmarks) || []; for (var i = 0; i < l.length; i++) if (l[i].type === 'tavern' && l[i].island === isl) return l[i]; return null; }
  var pos = {};
  function sitePos(k) {
    if (pos[k]) return pos[k];
    var lm = lmOf(SITES[k].isl); if (!lm) return null;
    var w = World.findWalkable(lm.x + SITES[k].dx, lm.y + SITES[k].dy, 60); return (pos[k] = { x: w.x, y: w.y });
  }
  function hatchPos() { var lm = lmOf('seadog'); if (!lm) return null; if (!pos.hatch) { var w = World.findWalkable(lm.x - 40, lm.y + 34, 40); pos.hatch = { x: w.x, y: w.y }; } return pos.hatch; }

  /* ---- world art ---- */
  function drawCaptain(ctx, x, y, t, col, got) {
    ctx.fillStyle = 'rgba(10,20,27,.25)'; ctx.fillRect(x - 7, y - 2, 14, 3);
    var b = Math.floor(t * 2) & 1;
    R(ctx, x - 4, y - 18 - b, 8, 14, '#10161c'); R(ctx, x - 3, y - 17 - b, 6, 12, col);
    R(ctx, x - 4, y - 26 - b, 8, 8, '#10161c'); R(ctx, x - 3, y - 25 - b, 6, 6, '#e9e4d0'); R(ctx, x - 2, y - 23 - b, 1, 2, '#10161c'); R(ctx, x + 1, y - 23 - b, 1, 2, '#10161c');
    R(ctx, x - 5, y - 29 - b, 10, 3, '#10161c'); R(ctx, x - 4, y - 28 - b, 8, 1, '#a4161a');
    R(ctx, x + 6, y - 20, 1, 16, '#10161c'); R(ctx, x + 6, y - 20, 1, 10, '#c8ccd2');
    if (!got) { ctx.fillStyle = (Math.floor(t * 6) & 1) ? '#8ae0ea' : '#7a46b0'; ctx.fillRect(x - 2, y - 23 - b, 1, 2); ctx.fillRect(x + 1, y - 23 - b, 1, 2); }
  }
  function drawChest(ctx, x, y, t, got) {
    R(ctx, x - 8, y - 2, 16, 3, 'rgba(10,20,27,.25)');
    R(ctx, x - 8, y - 12, 16, 11, '#10161c'); R(ctx, x - 7, y - 11, 14, 9, '#7a4a26'); R(ctx, x - 7, y - 11, 14, 3, '#a9743f');
    R(ctx, x - 1, y - 9, 2, 4, '#f9c74f'); R(ctx, x - 7, y - 8, 14, 1, '#4a2d18');
    if (!got) { ctx.fillStyle = '#8ae0ea'; for (var i = 0; i < 4; i++) { var ph = (t * 0.8 + i * 0.25) % 1; ctx.fillRect(x - 6 + i * 4, y - 12 - Math.round(ph * 14), 1, 2); } }
  }
  function hatchArt(ctx, x, y, t, open) {
    R(ctx, x - 12, y - 4, 24, 8, '#10161c'); R(ctx, x - 11, y - 3, 22, 6, open ? '#1a0f2e' : '#5a3a1e'); R(ctx, x - 11, y - 3, 22, 1, '#a9743f');
    R(ctx, x - 1, y - 2, 2, 4, frags() >= 3 ? '#f9c74f' : '#6a6a72');
    if (frags() >= 3) { ctx.fillStyle = (Math.floor(t * 4) & 1) ? '#8ae0ea' : '#7a46b0'; for (var i = 0; i < 5; i++) { var ph = (t * 0.9 + i * 0.2) % 1; ctx.fillRect(x - 9 + i * 4, y - 4 - Math.round(ph * 22), 1 + (i & 1), 2); } }
  }
  Extras.world({
    actors: function (list, x0, y0, x1, y1) {
      if (!window.World || !World.landmarks) return;
      var s = st();
      if (chapter() >= 2 && !s.won) KEYS.forEach(function (k) {
        var p = sitePos(k); if (!p || p.x < x0 - 40 || p.x > x1 + 40 || p.y < y0 - 40 || p.y > y1 + 40) return;
        var got = s.frag[k];
        list.push({ type: 'field', x: p.x, y: p.y, a: { draw: function (ctx, t) { drawChest(ctx, p.x + 18, p.y, t, got); if (!got) drawCaptain(ctx, p.x, p.y, t, SITES[k].col, got); } } });
      });
      if (s.ch >= 2 && !s.won) { var h = hatchPos(); if (h && h.x > x0 - 40 && h.x < x1 + 40 && h.y > y0 - 40 && h.y < y1 + 40) list.push({ type: 'field', x: h.x, y: h.y - 6, a: { draw: function (ctx, t) { hatchArt(ctx, h.x, h.y, t, s.hatch); } } }); }
    },
    action: function () {
      if (!window.Game || Game.g.mode !== 'foot') return null;
      var s = st(), p = Game.g.player, ch = chapter();
      if (ch < 2) return null;
      for (var i = 0; i < 3; i++) { var k = KEYS[i], q = sitePos(k); if (!q || s.frag[k] || s.won) continue;
        if (Math.hypot(q.x - p.x, q.y - p.y) < 36) return { label: '[A] CHALLENGE ' + SITES[k].cap, run: function () { Extras.open('storypuzzle', { k: k }); } }; }
      var h = hatchPos();
      if (h && !s.won && Math.hypot(h.x - p.x, h.y - p.y) < 34) {
        if (frags() < 3) return { label: '[A] A SEALED HATCH (' + frags() + '/3 KEY FRAGMENTS)', run: function () { toast('THE HATCH NEEDS ALL 3 VAULT KEY FRAGMENTS', 'grey'); } };
        if (!s.hatch) return { label: '[A] FIT THE 3 VAULT KEY FRAGMENTS', run: function () { s.hatch = 1; s.ch = 3; Extras.save(); toast('THE HATCH GROANS OPEN...', 'gold'); } };
        return { label: '[A] DESCEND INTO THE SPECTRAL GROTTO', run: function () { Extras.open('storyduel'); } };
      }
      return null;
    }
  });

  /* ---- riddle / cursed chest ---- */
  var PZ = { overWorld: false, k: 'cove', lives: 3, sel: 0, msg: '' };
  PZ.open = function (o) { PZ.k = o.k; PZ.lives = 3; PZ.sel = 0; PZ.msg = ''; };
  PZ.nav = function (d) { if (d === 'up') PZ.sel = (PZ.sel + 2) % 3; if (d === 'down') PZ.sel = (PZ.sel + 1) % 3; };
  PZ.back = function () { Extras.close(); };
  PZ.A = function () { PZ.pick(PZ.sel); };
  PZ.pick = function (i) {
    var S = SITES[PZ.k];
    if (i === S.ok) {
      st().frag[PZ.k] = 1; U.sfx('chest');
      var n = frags(); if (n >= 3) st().ch = 3;
      Extras.save(); toast('VAULT KEY FRAGMENT ' + n + '/3' + (n >= 3 ? ' - RETURN TO K-11' : ''), 'gold'); Extras.close();
    } else {
      PZ.lives--; U.sfx('hit'); if (window.Crew) Crew.spendPersonal && Crew.spendPersonal(30);
      if (PZ.lives <= 0) { if (window.Crew) Crew.spendPersonal && Crew.spendPersonal(60); toast('THE DEAD DRIVE YOU OFF. -60G', 'red'); Extras.close(); }
      else PZ.msg = 'WRONG! THE CURSE BITES (-30G). ' + PZ.lives + ' TRIES LEFT';
    }
  };
  PZ.draw = function (ctx, g, hot) {
    var S = SITES[PZ.k];
    ctx.fillStyle = 'rgba(6,10,16,.88)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 40, 24, 400, 272, 'parch');
    T(ctx, S.cap + ' GUARDS THE CHEST', 240, 34, 'brown', 'center', null); T(ctx, S.place, 240, 46, 'ink', 'center', null); R(ctx, 70, 58, 340, 1, '#a9743f');
    drawCaptain(ctx, 240, 118, Date.now() / 1000, S.col, false);
    U.wrapLines(S.q, 52).forEach(function (l, i) { T(ctx, l, 240, 128 + i * 12, 'ink', 'center', null); });
    for (var i = 0; i < 3; i++) (function (i) {
      var y = 170 + i * 24, on = PZ.sel === i;
      Art.panel(ctx, 110, y, 260, 18, on ? 'gold' : 'wood'); T(ctx, S.a[i], 240, y + 5, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      hot.push({ x: 110, y: y, w: 260, h: 18, fn: function () { PZ.sel = i; PZ.pick(i); } });
    })(i);
    T(ctx, PZ.msg || 'ANSWER TRUE OR THE CURSE TAKES ITS TOLL', 240, 250, PZ.msg ? 'red' : 'brown', 'center', null);
    U.btn(hot, ctx, 190, 270, 100, 16, 'WALK AWAY', function () { Extras.close(); });
  };
  Extras.register('storypuzzle', PZ);

  /* ---- Curse-Forged Gold Hoarder: timing duel ---- */
  var D = { overWorld: false };
  D.open = function () { D.hp = 4; D.bhp = 10; D.m = 0; D.dir = 1; D.atk = 0; D.tel = 0; D.cd = 2; D.msg = 'STRIKE WHEN THE MARKER IS IN THE GOLD. BLOCK THE RED TELL.'; D.done = 0; D.flash = 0; };
  D.back = function () { if (!D.done) { Extras.close(); } else Extras.close(); };
  D.update = function (dt) {
    if (D.done) return;
    D.m += D.dir * dt * (0.9 + (10 - D.bhp) * 0.08); if (D.m > 1) { D.m = 1; D.dir = -1; } if (D.m < 0) { D.m = 0; D.dir = 1; }
    D.flash = Math.max(0, D.flash - dt);
    if (D.tel > 0) { D.tel -= dt; if (D.tel <= 0) { D.hp--; D.msg = 'THE HOARDER LANDS A BLOW!'; U.sfx('hit'); D.flash = 0.25; D.cd = 1.6; if (D.hp <= 0) { D.done = -1; D.msg = 'YOU FALL... THE HOARDER LAUGHS.'; } } }
    else { D.cd -= dt; if (D.cd <= 0) { D.tel = 0.55 + D.bhp * 0.03; D.msg = 'RED TELL! PRESS [B] TO BLOCK!'; } }
  };
  D.A = function () {
    if (D.done) { if (D.done > 0) win(); Extras.close(); return; }
    if (D.tel > 0) { D.msg = 'TOO LATE - BLOCK WITH [B]!'; return; }
    if (Math.abs(D.m - 0.5) < 0.14) { D.bhp -= 2; D.msg = 'CLEAN HIT!'; U.sfx('pickup'); D.flash = 0.2; D.cd = 1.2; if (D.bhp <= 0) { D.done = 1; D.msg = 'THE CURSE SHATTERS! MCFLY\'S HOARD IS YOURS.'; } }
    else { D.msg = 'MISSED!'; D.cd = Math.max(0.3, D.cd - 0.3); }
  };
  D.B = function () { if (D.done) return; if (D.tel > 0) { D.tel = 0; D.cd = 1.4; D.msg = 'BLOCKED!'; U.sfx('ui'); } else D.msg = 'NOTHING TO BLOCK YET'; };
  D.nav = function () { };
  D.draw = function (ctx, g, hot) {
    var t = Date.now() / 1000;
    R(ctx, 0, 0, W, H, '#0b0716');
    for (var i = 0; i < 40; i++) { R(ctx, (i * 53) % W, (i * 37) % 200, 1, 1, (i + Math.floor(t * 3)) % 3 ? '#4a2d7a' : '#8ae0ea'); }
    R(ctx, 0, 220, W, 100, '#1a0f2e'); R(ctx, 0, 220, W, 1, '#10161c');
    for (i = 0; i < W; i += 8) R(ctx, i, 221 + ((i >> 3) & 1) * 2, 8, 1, '#2a1a45');
    /* hoarder: gilded skeleton lord on a gold heap */
    var bx = 330, by = 214, sh = D.flash > 0 && D.tel <= 0 ? 2 : 0;
    for (i = 0; i < 18; i++) R(ctx, bx - 60 + i * 7, by - ((i * 5) % 9), 8, 4, i & 1 ? '#f9c74f' : '#c9961c');
    R(ctx, bx - 14 + sh, by - 74, 28, 14, '#10161c'); R(ctx, bx - 12 + sh, by - 72, 24, 10, '#e9e4d0'); R(ctx, bx - 9 + sh, by - 69, 5, 4, '#8ae0ea'); R(ctx, bx + 4 + sh, by - 69, 5, 4, '#8ae0ea');
    R(ctx, bx - 18 + sh, by - 80, 36, 6, '#10161c'); R(ctx, bx - 16 + sh, by - 79, 32, 3, '#f9c74f'); for (i = 0; i < 4; i++) R(ctx, bx - 14 + i * 9 + sh, by - 84, 3, 4, '#f9c74f');
    R(ctx, bx - 18, by - 60, 36, 40, '#10161c'); R(ctx, bx - 16, by - 58, 32, 36, '#6a1a4a'); R(ctx, bx - 16, by - 58, 32, 3, '#f9c74f'); R(ctx, bx - 2, by - 54, 4, 28, '#f9c74f');
    R(ctx, bx - 36, by - 56, 6, 30, '#10161c'); R(ctx, bx - 35, by - 55, 4, 28, D.tel > 0 ? '#ff2a2a' : '#c8ccd2');
    if (D.tel > 0 && (Math.floor(t * 12) & 1)) { R(ctx, bx - 44, by - 94, 88, 3, '#ff2a2a'); R(ctx, 0, 0, W, 2, '#ff2a2a'); R(ctx, 0, H - 2, W, 2, '#ff2a2a'); }
    /* player */
    R(ctx, 96, 196, 10, 18, '#10161c'); R(ctx, 97, 197, 8, 16, '#f9c74f'); R(ctx, 96, 184, 10, 11, '#10161c'); R(ctx, 97, 185, 8, 9, '#e8b98a'); R(ctx, 95, 181, 12, 4, '#10161c');
    R(ctx, 108, 190, 14, 2, '#c8ccd2'); if (D.tel > 0) R(ctx, 90, 188, 3, 22, '#8ae0ea');
    T(ctx, 'THE CURSE-FORGED GOLD HOARDER', 240, 12, 'gold', 'center', 'dark');
    for (i = 0; i < 10; i++) R(ctx, 280 + i * 8, 26, 7, 5, i < D.bhp ? '#a4161a' : '#3a1a1a');
    for (i = 0; i < 4; i++) R(ctx, 40 + i * 12, 26, 10, 5, i < D.hp ? '#2a9d8f' : '#1a2a2a');
    T(ctx, 'YOU', 40, 36, 'gold', 'left', 'dark'); 
    R(ctx, 100, 250, 280, 10, '#10161c'); R(ctx, 101, 251, 278, 8, '#2a1a45'); R(ctx, 100 + 280 * 0.36, 251, 280 * 0.28, 8, '#f9c74f');
    R(ctx, 100 + Math.round(D.m * 278), 247, 3, 16, '#fff');
    T(ctx, D.msg, 240, 274, D.tel > 0 ? 'red' : 'gold', 'center', 'dark');
    T(ctx, D.done ? '[A] CONTINUE' : '[A] STRIKE   [B] BLOCK', 240, 296, 'gold', 'center', 'dark');
    hot.push({ x: 0, y: 240, w: W, h: 40, fn: function () { D.A(); } }); hot.push({ x: 0, y: 284, w: 120, h: 30, fn: function () { D.B(); } });
  };
  Extras.register('storyduel', D);

  function win() {
    var s = st(); if (s.won) return;
    s.won = 1; s.ch = 4;
    regItems(); var o = (window.Crew && Crew.S && Crew.S.cos && Crew.S.cos.owned);
    if (o) { o.co_mcfly = 1; o.ha_mcfly = 1; }
    if (window.Art && Art.LIVERIES) for (var i = 0, f = 0; i < Art.LIVERIES.length; i++) if (Art.LIVERIES[i].name === 'GOLDEN RELIC SAILS') f = 1; 
    if (window.Art && Art.LIVERIES && !f) Art.LIVERIES.push({ name: 'GOLDEN RELIC SAILS', sail: '#f2c94c', shade: '#b8861a', edge: '#fff2b0', hull: '#5a3a1e', trim: '#f9c74f' });
    try { if (window.Town && Town.STORES) delete Town.STORES.ship; } catch (e) { }
    if (window.Crew) { Crew.addHoard && Crew.addHoard(5000); Crew.addPersonal && Crew.addPersonal(1500); }
    Extras.save(); toast("MCFLY'S LEGACY CLAIMED! +5000 CREW HOARD", 'gold');
  }
  /* register legacy items so the wardrobe can list them once owned */
  function regItems() {
    var C = window.Cosmetics; if (!C || !C.ITEMS || C.ITEMS._mcfly) return;
    C.ITEMS._mcfly = 1;
    C.COAT.mcfly = { name: "MCFLY'S LEGACY COAT", coat: '#e8c13a', coat2: '#8a5a12', trim: '#fff2b0' };
    C.HAT.mcfly = { name: "MCFLY'S LEGACY HAT", hat: '#3a1f5a', hat2: '#1f0f33', trim: '#f9c74f' };
    C.ITEMS.push({ id: 'co_mcfly', cat: 'clothier', slot: 'coat', val: 'mcfly', name: "MCFLY'S LEGACY COAT", price: 0, legend: true, desc: 'THE GOLD HOARDER\'S OWN. STORY REWARD.' });
    C.ITEMS.push({ id: 'ha_mcfly', cat: 'clothier', slot: 'hat', val: 'mcfly', name: "MCFLY'S LEGACY HAT", price: 0, legend: true, desc: 'WORN BY MISTER MCFLY XXVI.' });
  }
  setTimeout(regItems, 0);

  /* ---- Captain's Log tab ---- */
  function drawLog(ctx, g, hot) {
    var s = st(), ch = chapter();
    T(ctx, 'THE MYSTERY OF MISTER MCFLY XXVI', 240, 42, 'gold', 'center', 'dark');
    T(ctx, s.won ? 'CASE CLOSED' : 'CHAPTER ' + ch + ': ' + CH[ch], 240, 54, 'ink', 'center', null);
    var a = arc(), y = 72;
    function line(done, txt) { R(ctx, 30, y, 7, 7, '#10161c'); if (done) R(ctx, 31, y + 1, 5, 5, '#2a9d8f'); T(ctx, txt, 44, y, done ? 'brown' : 'ink', 'left', null); y += 13; }
    T(ctx, 'CH.1 - THE LEFT-BEHIND SLOOP', 30, y, 'gold', 'left', 'dark'); y += 14;
    line(a.bottle, 'READ MCFLY\'S BOTTLE ON GOLDEN SANDS'); line(a.sloop, 'BUY THE SLOOP FROM LARINNA'); line(a.maiden, 'SURVIVE THE MAIDEN-VOYAGE MARAUDER'); line(a.crew, 'INSPECT THE OLD CREW\'S CHEST AT K-11');
    y += 4; T(ctx, 'CH.2 - THREE KEYS OF THE GOLD HOARDER', 30, y, 'gold', 'left', 'dark'); y += 14;
    if (ch < 2) { T(ctx, 'FINISH CHAPTER 1 TO LEARN THE RIDDLES.', 44, y, 'brown', 'left', null); y += 13; }
    else KEYS.forEach(function (k) { line(s.frag[k], SITES[k].place + ' - ' + (s.frag[k] ? 'KEY FOUND' : 'FIND ' + SITES[k].cap)); if (!s.frag[k]) { U.wrapLines('"' + SITES[k].clue + '"', 62).forEach(function (l) { T(ctx, l, 52, y, 'brown', 'left', null); y += 10; }); } });
    y += 4; T(ctx, 'CH.3 - THE K-11 SPECTRAL GROTTO', 30, y, 'gold', 'left', 'dark'); y += 14;
    line(s.hatch, 'FIT ' + frags() + '/3 FRAGMENTS TO THE HATCH BENEATH THE K-11 TAVERN'); line(s.won, 'DEFEAT THE CURSE-FORGED GOLD HOARDER');
    if (s.won) T(ctx, "REWARD CLAIMED: MCFLY'S LEGACY COAT, HAT, GOLDEN RELIC SAILS", 30, y + 4, 'gold', 'left', 'dark');
  }
  window.Story = { drawLog: drawLog, st: st, chapter: chapter, frags: frags };
})();
