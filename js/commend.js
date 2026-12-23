/* Keg Lords — Commendations ledger: 38 tracked milestones with unlocks.
   Progress reads data the game already keeps (bestiary, treasure, fish dex, field pages, hoard,
   trails) plus a small counter map in Extras.S().cd for events other systems report. */
(function () {
  'use strict';
  var W = 480, H = 320, BK = '#14100c';
  var PARCH = ['#8a7448', '#c9b99a', '#e3d5b8', '#f4ecd8'];

  var LIST = [
    { id: 'first_blood', g: 'combat', n: 'FIRST BLOOD', d: 'SLAIN YOUR FIRST BOSS.', c: 'boss', goal: 1, r: 'SALT-STAINED BANDANA' },
    { id: 'skiff', g: 'combat', n: 'SKIFF SCRAPPER', d: 'SINK 3 SKELETON SLOOPS.', c: 'skelly', goal: 3, r: 'CHARRED BOWSPRIT' },
    { id: 'powder', g: 'combat', n: 'POWDER MONKEY', d: "DETONATE 5 CROW'S NEST KEGS IN BATTLE.", c: 'keg', goal: 5, r: 'BLASTED FUSE COAT' },
    { id: 'deep', g: 'combat', n: 'BANE OF THE DEEP', d: 'SLAY THE KRAKEN AND THE MEGALODON.', c: 'deep', goal: 2, r: 'KRAKEN INK SAILS' },
    { id: 'storm', g: 'sailing', n: 'STORM CHASER', d: 'RIDE OUT 3 STORMS WITH KEGS ABOARD.', c: 'storm', goal: 3, r: 'STORM GLASS SAILS' },
    { id: 'sails', g: 'sailing', n: "TRIMMER'S PATIENCE", d: 'SAIL 20 MINUTES UNDER TRIMMED SAILS.', c: 'trim', goal: 20, r: 'GLACIER-SCALE SAILS' },
    { id: 'voyage10', g: 'sailing', n: 'OLD SALT', d: 'COMPLETE 10 VOYAGES.', c: 'voyage', goal: 10, r: 'STORM-GLASS COAT' },
    { id: 'lagoon', g: 'sailing', n: 'SHALLOW DRAUGHT', d: 'CROSS 25 SHALLOW TILES LANDFALL TO LANDFALL.', c: 'shallow', goal: 25, r: 'SANDBAR KEEL' },
    { id: 'fish5', g: 'fishing', n: 'FISHMONGER', d: 'LAND 5 SPECIES.', c: 'fish', goal: 5, r: 'BONE HOOK CHARM' },
    { id: 'gross', g: 'fishing', n: 'THE ONE THAT GOT AWAY', d: 'LAND A 90G FISH.', c: 'bigfish', goal: 1, r: 'GILDED HARPOONER CUTLASS' },
    { id: 'angler', g: 'fishing', n: 'MASTER ANGLER OF THE FIVE SEAS', d: 'CATCH EVERY REGION, INCLUDING A GLACIERFISH.', c: 'regions', goal: 5, r: 'GLACIER-SCALE SAILS' },
    { id: 'trophy', g: 'fishing', n: 'TROPHY WALL', d: 'LAND 3 TROPHY FISH.', c: 'trophy', goal: 3, r: 'STUFFED MARLIN HAT' },
    { id: 'treasure5', g: 'factions', n: 'TREASURE TALLY', d: 'TURN IN ALL FIVE TREASURE KINDS.', c: 'treasure', goal: 5, r: 'HOARDER LEDGER SATCHEL' },
    { id: 'order', g: 'factions', n: 'ORDER OF BONES', d: 'CLEAR 10 BOUNTIES.', c: 'bounty', goal: 10, r: 'ORDER OF SOULS MASK' },
    { id: 'trade', g: 'factions', n: 'CARGOMASTER', d: 'DELIVER 5 CARGO CONTRACTS.', c: 'cargo', goal: 5, r: 'MERCHANT ACCOUNTANT COAT' },
    { id: 'letter', g: 'factions', n: "LARINNA'S FAVOUR", d: 'REDEEM 3 LETTERS OF RECOMMENDATION.', c: 'letter', goal: 3, r: 'GILT DOCKMASTER TRICORN' },
    { id: 'hoard5', g: 'hoard', n: 'FULL POCKET', d: 'REACH A 5,000g CREW HOARD.', c: 'hoard', goal: 5000, r: 'GILDED TANKARD' },
    { id: 'hoard15', g: 'hoard', n: 'HOARD ARCHITECT', d: 'CONTRIBUTE 15,000g TO THE K-11 HOARD.', c: 'hoard', goal: 15000, r: 'SOVEREIGN GUILDMASTER TITLE' },
    { id: 'tier3', g: 'hoard', n: 'THE DRY-DOCK STANDS', d: 'RESTORE K-11 STAGE 3 (SHIPWRIGHT DRY-DOCK).', c: 'tier', goal: 3, r: 'SEA DOG CREST' },
    { id: 'restore', g: 'hoard', n: 'HOMECOMING', d: 'FINISH ALL FOUR K-11 RESTORATION STAGES.', c: 'stage', goal: 4, r: 'SPIRE BANNER SAILS' },
    { id: 'pages', g: 'explore', n: 'FIELD SCHOLAR', d: 'FIND 10 FIELD PAGES.', c: 'pages', goal: 10, r: 'GLACIER-SCALE COAT' },
    { id: 'trails', g: 'explore', n: 'PATHFINDER', d: 'FINISH 3 CARTOGRAPHER TRAILS.', c: 'trails', goal: 3, r: 'TRAILBLAZER COMPASS' },
    { id: 'wrecks', g: 'explore', n: 'DEPTHS DIVER', d: 'LOOT 10 SUNKEN WRECKS.', c: 'wreck', goal: 10, r: 'BARNACLE HULL COAT' },
    { id: 'commended', g: 'explore', n: 'COMMENDED', d: 'EARN 10 OTHER COMMENDATIONS.', c: 'cmd', goal: 10, r: 'GOLD-LEAF CAPTAIN COAT' },
    { id: 'seadog', g: 'hoard', n: 'GLORIOUS SEA DOG', d: 'BUILD ALL FOUR K-11 KIT-OUT PROPS.', c: 'kitout', goal: 4, r: 'SEA DOG HOUSE CREST' },
    /* v167: ship cosmetic set locks — every track reads real counters bumped by play */
    { id: 'bonecrusher', g: 'combat', n: 'BONE CRUSHER', d: 'SINK 3 SKELETON CAPTAINS.', c: 'skellycap', goal: 3, r: 'BONE CRUSHER CREST' },
    { id: 'reaper', g: 'combat', n: "REAPER'S MARK", d: 'WIN 5 NAVAL BATTLES.', c: 'naval', goal: 5, r: "REAPER'S BONES CREST" },
    { id: 'barnacle', g: 'sailing', n: 'BARNACLE-BITTEN', d: 'WEATHER 5 SEA HAZARDS: STORMS, KRAKEN OR ROAR FIRE.', c: 'hazard', goal: 5, r: 'WAILING BARNACLE CREST' },
    { id: 'devils_roar', g: 'sailing', n: "DEVIL'S ROAR", d: 'SURVIVE 3 ROAR FIRES OR ASHEN CAPTAIN BATTLES.', c: 'roar', goal: 3, r: 'FORSAKEN ASHES CREST' },
    { id: 'goldhoard', g: 'hoard', n: 'DARK FORTUNE', d: 'HOLD 10,000 PERSONAL GOLD.', c: 'gold', goal: 10000, r: 'DARK ADVENTURER CREST' },
    { id: 'guild50', g: 'factions', n: 'GUILD LEGEND', d: 'RAISE ANY GUILD TO LEVEL 50.', c: 'guild', goal: 50, r: 'GUILD LEGEND CREST' },
    { id: 'legend', g: 'explore', n: 'PIRATE LEGEND', d: 'BECOME A PIRATE LEGEND: MAX THREE GUILDS.', c: 'legend', goal: 1, r: "PIRATE LEGEND CREST" },
    /* lore and secret hunter commendations (v178) */
    { id: 'j_archivist', g: 'explore', n: 'KEEPER OF LOST LOGS', d: 'RECOVER ALL 10 NEW CASTAWAY AND FOUNDER JOURNALS.', c: 'journals_new', goal: 10, r: "ARCHIVIST'S SPECTACLES" },
    { id: 'mural_star', g: 'explore', n: 'STAR-READER OF THE DEEP', d: 'ILLUMINATE ALL 8 NEW CONSTELLATION AND SEA-MONSTER MURALS.', c: 'murals_new', goal: 8, r: 'STAR-CHART MURAL COAT' },
    { id: 'egg_curio', g: 'explore', n: 'CURIO COLLECTOR', d: 'FIND ALL 7 NEW ISLAND EASTER-EGG VIGNETTES.', c: 'eggs_new', goal: 7, r: 'TRICORN CRAB HAT' },
    { id: 'field50', g: 'explore', n: 'SECRET HUNTER', d: 'RECORD 50 FIELD JOURNAL DISCOVERIES.', c: 'pages', goal: 50, r: 'CHARTMASTER SAILS' },
    { id: 'tale_compass', g: 'explore', n: 'THE SUNKEN SOVEREIGN', d: "COMPLETE TALL TALE I: THE SUNKEN SOVEREIGN'S COMPASS.", c: 'tale1', goal: 1, r: "SOVEREIGN'S HEIR" },
    { id: 'tale_glacial', g: 'explore', n: 'CROWN OF THE GLACIAL ABYSS', d: 'COMPLETE TALL TALE II AND CLAIM THE FROSTBOUND RELIC.', c: 'tale2', goal: 1, r: 'FROSTBOUND CROWN FIGUREHEAD' }
  ];
  var GROUPS = [['combat', 'COMBAT'], ['sailing', 'SAILING'], ['fishing', 'FISHING'], ['factions', 'FACTIONS'], ['hoard', 'CREW HOARD'], ['explore', 'EXPLORATION']];

  function S() { var s = window.Extras ? Extras.S() : {}; if (!s.cd) s.cd = {}; if (!s.cmd) s.cmd = {}; return s; }
  function bump(key, n) {
    var s = S();
    s.cd[key] = (s.cd[key] | 0) + (n || 1);
    if (window.Extras) Extras.save();
    check();
  }
  function count(key) {
    var s = S(), b = s.bestiary || {}, t = s.treasure || {}, d = s.dex || {}, f = (s.field && s.field.found) || {};
    var C = window.Crew && Crew.S ? Crew.S : {};
    switch (key) {
      case 'boss': var nb = 0; for (var bk in b) if (b[bk]) nb++; return nb;
      case 'skelly': return b.skelly_sloop | 0;
      case 'deep': return (b.kraken ? 1 : 0) + (b.megalodon ? 1 : 0);
      case 'fish': return Object.keys(d).length;
      case 'treasure': return Object.keys(t).length;
      case 'pages': return Object.keys(f).length;
      case 'journals_new': return Object.keys(f).filter(function (k) { return /^jn\d+$/.test(k); }).length;
      case 'murals_new': return Object.keys(f).filter(function (k) { return /^m(?:[6-9]|1[0-3])$/.test(k); }).length;
      case 'eggs_new': return Object.keys(f).filter(function (k) { return /^e(?:1[2-8])$/.test(k); }).length;
      case 'tale1': return s.cd.tale1 | 0;
      case 'tale2': return s.cd.tale2 | 0;
      case 'trails': return s.trailDone | 0;
      case 'hoard': return Math.max(C.hoardBase | 0, C.hoard | 0);
      case 'tier': return C.hoardTier | 0;
      case 'stage': return window.Restoration && Restoration.stage ? Restoration.stage() : 1;
      case 'kitout': var kk = C.kit || {}, kn = 0; ['stage', 'range', 'kitchen', 'lanterns'].forEach(function (ki) { if (kk[ki]) kn++; }); return kn;
      case 'wrecks': return (s.cd.wreck | 0) || (s.cd.wrecks | 0);
      case 'cmd': return Object.keys(s.cmd).length;
      case 'gold': return (window.Crew && Crew.personal ? Crew.personal() : 0) | 0;
      case 'legend': return (window.Extras && Extras.legendUnlocked && Extras.legendUnlocked()) ? 1 : 0;
      case 'guild': var mx = 0; if (window.Extras && Extras.GUILDS) Extras.GUILDS.forEach(function (g) { mx = Math.max(mx, Extras.levelOf(g.id)); }); return mx;
      default: return (s.cd[key] | 0);
    }
  }
  function earned(c) { return count(c.c) >= c.goal; }
  function collected(c) { return !!(S().cmdOwned && S().cmdOwned[c.id]); }
  /* collecting a reward puts its name in the wardrobe and, for a complete set, sets the title */
  function collect(id) {
    var s = S(), c = null;
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) c = LIST[i];
    if (!c || !s.cmd[c.id]) return false;
    if (!s.cmdOwned) s.cmdOwned = {};
    if (s.cmdOwned[c.id]) { if (window.Game && Game.toast) Game.toast('ALREADY IN YOUR WARDROBE', 'grey'); return false; }
    s.cmdOwned[c.id] = Date.now();
    if (window.Rewards) Rewards.grant(c.id);
    /* some commendation rewards also surface a hidden gun variant find */
    if (window.GunVariants && GunVariants.grantFind) {
      var gf = GunVariants.grantFind('commendation', LIST.indexOf(c) + 1);
      if (gf && window.Game && Game.toast) Game.toast('GUN FIND: ' + gf.name, 'teal');
    }
    /* co-primary blade parity: commendations can also surface a hidden sword variant find */
    if (window.SwordVariants && SwordVariants.grantFind) {
      var sfnd = SwordVariants.grantFind('commendation', LIST.indexOf(c) + 1);
      if (sfnd && window.Game && Game.toast) Game.toast('BLADE FIND: ' + sfnd.name, 'teal');
    }
    if (window.Extras) Extras.save();
    if (window.Game && Game.toast) Game.toast('WARDROBE: ' + c.r, 'gold');
    if (window.Chiptune) try { Chiptune.sfx('coin'); } catch (e) { }
    return true;
  }
  function title() {
    var s = S();
    if (!s.cmdOwned) return null;
    var last = null, at = 0;
    for (var i = 0; i < LIST.length; i++) {
      var c = LIST[i];
      if (s.cmdOwned[c.id] && s.cmdOwned[c.id] > at) { at = s.cmdOwned[c.id]; last = c; }
    }
    return last ? last.r : null;
  }
  function unlockedList() { return LIST.filter(function (c) { return S().cmd[c.id]; }); }
  function has(id) { return !!(S().cmd && S().cmd[id]); }
  function def(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  /* One action for [A], Enter and a second tap on the selected row. */
  function activate(row) {
    if (!row) return false;
    if (collected(row)) { if (window.Rewards) Rewards.wear(row.id); return true; }
    return collect(row.id);
  }
  function actSelected() {
    var rows = LIST.filter(function (c) { return c.g === GROUPS[V.tab][0]; });
    if (V.sel >= rows.length) V.sel = 0;
    return activate(rows[V.sel]);
  }

  function check() {
    var s = S(), got = 0;
    for (var i = 0; i < LIST.length; i++) {
      var c = LIST[i];
      if (s.cmd[c.id]) { got++; continue; }
      if (earned(c)) {
        s.cmd[c.id] = Date.now();
        got++;
        if (window.Game && Game.toast) Game.toast('COMMENDATION: ' + c.n, 'gold');
        if (window.Chiptune) try { Chiptune.sfx('chest'); } catch (e) { }
      }
    }
    if (window.Extras) Extras.save();
  }

  /* ---------------------------------------------------------------- screen */
  var V = { tab: 0, sel: 0 };
  function open() {
    var g = window.Game && Game.g; if (g) g.state = 'commend';
    check();
  }
  function drawDesktop(ctx, g) {
    var hot = [], t = g && g.time || 0, s = S();
    var mob = !!(window.Viewport && Viewport.mobile);
    ctx.fillStyle = '#0b1420'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 6, 4, 468, 312, 'wood');
    Art.text(ctx, 'COMMENDATIONS', 18, 12, { color: 'gold', shadow: 'dark' });
    var got = 0; for (var q = 0; q < LIST.length; q++) if (s.cmd[LIST[q].id]) got++;
    Art.text(ctx, got + '/' + LIST.length + ' EARNED', 462, 12, { color: 'teal', align: 'right', shadow: 'dark' });

    /* tabs */
    var tx = 16;
    for (var gi = 0; gi < GROUPS.length; gi++) {
      var sel = V.tab === gi;
      var w = Art.textWidth(GROUPS[gi][1]) + 14;
      ctx.fillStyle = sel ? '#2a3a4a' : '#152430';
      ctx.fillRect(tx, 24, w, 16);
      Art.text(ctx, GROUPS[gi][1], tx + w / 2, 28, { color: sel ? 'gold' : 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: tx, y: 24, w: w, h: 16, fn: function (i) { return function () { V.tab = i; V.sel = 0; }; }(gi) });
      tx += w + 4;
    }
    /* rows for the current group, paged in fours so every commendation is reachable */
    var rows = LIST.filter(function (c) { return c.g === GROUPS[V.tab][0]; });
    var per = 4;
    if (V.sel >= rows.length) V.sel = 0;
    var first = Math.min(rows.length ? Math.floor(V.sel / per) * per : 0, Math.max(0, rows.length - 1));
    if (rows.length > per) Art.text(ctx, (first + 1) + '-' + Math.min(rows.length, first + per) + ' / ' + rows.length, 462, 28, { color: 'grey', align: 'right', shadow: 'dark' });
    /* on phones the right rail holds large page arrows; leave room so nothing overlaps */
    var rowW = mob ? 382 : 448, rowRight = 16 + rowW - 12;
    var barW = mob ? 200 : 260, unlockX = mob ? 236 : 296, rmax = mob ? 14 : 16;
    var y = 46;
    for (var i = first; i < rows.length && i < first + per; i++) {
      var c = rows[i], have = !!s.cmd[c.id], at = count(c.c), frac = Math.min(1, at / c.goal);
      var on = V.sel === i;
      ctx.fillStyle = on ? '#243444' : '#12202c';
      ctx.fillRect(16, y, rowW, 44);
      ctx.fillStyle = on ? '#ffd166' : '#2a3a4a'; ctx.fillRect(16, y, 3, 44);
      Art.text(ctx, (have ? '[X] ' : '[ ] ') + c.n, 26, y + 5, { color: have ? 'gold' : 'white', shadow: 'dark' });
      Art.text(ctx, c.d, 26, y + 17, { color: 'teal', shadow: 'dark' });
      var taken = collected(c);
      var wearing = have && window.Rewards && Rewards.worn() && Rewards.worn().name === c.r;
      if (mob && have) {
        Art.text(ctx, wearing ? 'WORN NOW' : taken ? '[A] WEAR' : '[A] TAKE', rowRight, y + 5,
          { color: wearing ? 'gold' : taken ? 'teal' : 'red', align: 'right', shadow: 'dark' });
      } else {
        Art.text(ctx, have ? 'EARNED' : at + ' / ' + c.goal, rowRight, y + 5, { color: have ? 'gold' : 'white', align: 'right', shadow: 'dark' });
      }
      ctx.fillStyle = '#0b1620'; ctx.fillRect(26, y + 30, barW, 6);
      ctx.fillStyle = have ? '#f9c74f' : frac > 0 ? '#48cae4' : '#243444';
      ctx.fillRect(26, y + 30, Math.round(barW * frac), 6);
      var rw = c.r.length > rmax ? c.r.slice(0, rmax - 1) + '..' : c.r;
      Art.text(ctx, 'UNLOCKS: ' + rw, unlockX, y + 30, { color: have ? 'gold' : 'grey', shadow: 'dark' });
      if (have && !mob) {
        Art.text(ctx, wearing ? 'WORN NOW' : taken ? '[A] WEAR' : '[A] TAKE', rowRight, y + 17,
          { color: wearing ? 'gold' : taken ? 'teal' : 'red', align: 'right', shadow: 'dark' });
      }
      hot.push({ x: 16, y: y, w: rowW, h: 46, fn: (function (idx, rowDef) {
        return function () {
          if (V.sel === idx) { activate(rowDef); }
          else { V.sel = idx; if (window.Chiptune) { try { Chiptune.sfx('ui'); } catch (e) { } } }
        };
      })(i, c) });
      y += 47;
    }
    if (mob) {
      var page = Math.floor(V.sel / per), lastPage = Math.max(0, Math.ceil(rows.length / per) - 1);
      function pageBtn(ay, label, enabled, act, fn) {
        Art.panel(ctx, 406, ay, 60, 62, 'hud');
        Art.text(ctx, label, 436, ay + 21, { color: enabled ? 'gold' : 'grey', align: 'center', scale: 2, shadow: 'dark' });
        if (enabled) hot.push({ x: 406, y: ay, w: 60, h: 62, act: act, fn: fn });
      }
      pageBtn(46, '^', page > 0, 'commendup', function () {
        V.sel = Math.max(0, (page - 1) * per);
        if (window.Chiptune) { try { Chiptune.sfx('ui'); } catch (e) { } }
      });
      pageBtn(169, 'v', page < lastPage, 'commenddown', function () {
        V.sel = Math.min(rows.length - 1, (page + 1) * per);
        if (window.Chiptune) { try { Chiptune.sfx('ui'); } catch (e) { } }
      });
    }
    /* next up: the nearest unfinished commendation, so the list always points forward */
    var next = null, best = 1e9;
    for (var n2 = 0; n2 < LIST.length; n2++) {
      var cc = LIST[n2];
      if (s.cmd[cc.id]) continue;
      var f2 = count(cc.c) / cc.goal;
      if (f2 > best) continue;
      best = f2; next = cc;
    }
    if (next) {
      Art.panel(ctx, 16, 246, 448, 34, 'parch');
      Art.text(ctx, 'NEXT UP: ' + next.n, 26, 252, { color: 'ink', shadow: null });
      Art.text(ctx, count(next.c) + ' / ' + next.goal + '   ' + next.d, 26, 264, { color: 'brown', shadow: null });
    }
    var tt = title();
    Art.text(ctx, (tt ? 'TITLE: ' + (tt.length > 16 ? tt.slice(0, 15) + '..' : tt) + '  ' : '') + Viewport.hint('[A]/2-TAP: TAKE OR WEAR  [B] CLOSE', 'TAP A ROW TWICE TO TAKE OR WEAR'),
      240, 293, { color: tt ? 'gold' : 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 292, w: W, h: 24, fn: function () { if (window.Game && Game.g) Game.g.state = 'play'; }, act: 'commendclose' });
    return hot;
  }


  /* Phone layout: native full-width rows at scale 2, tabs as buttons, a pager, and one CLOSE. */
  function drawMobile(ctx, g) {
    var s = S(), got = 0, hot;
    for (var q = 0; q < LIST.length; q++) if (s.cmd[LIST[q].id]) got++;
    var tt = title();
    var sh = Screens.shell(ctx, 'COMMENDATIONS', { tag: got + '/' + LIST.length, tagCol: 'brass', info: tt ? 'TITLE: ' + tt : 'EARN TITLES AT SEA' });
    hot = sh.hot;
    var port = sh.port, x = sh.x, w = sh.w, y = sh.y, bottom = sh.y + sh.h;
    var tabs = GROUPS.map(function (gr, i) {
      return { label: gr[1], on: V.tab === i, hot: { fn: (function (k) { return function () { V.tab = k; V.sel = 0; }; })(i) } };
    });
    if (port) {
      for (var ti = 0; ti < tabs.length; ti++) {
        var tx = x + (ti % 3) * 157, ty = y + Math.floor(ti / 3) * 64;
        Screens.btn(ctx, tabs[ti].label, tx, ty, 150, 60, tabs[ti].on);
        hot.push({ x: tx, y: ty, w: 150, h: 60, fn: tabs[ti].hot.fn });
      }
      y += 130;
    } else {
      Screens.actions(ctx, sh, tabs, 0, { bh: 38, gap: 2 });
    }
    var rows = LIST.filter(function (c) { return c.g === GROUPS[V.tab][0]; });
    if (V.sel >= rows.length) V.sel = 0;
    var rh = port ? 92 : 60, gap = port ? 6 : 4, pagerH = port ? 60 : 40;
    var nextH = port ? 70 : 0;
    var per = Math.max(1, Math.floor((bottom - y - pagerH - 8 - (nextH ? nextH + 8 : 0) + gap) / (rh + gap)));
    var first = Math.floor(V.sel / per) * per;
    var P = Viewport.PAL, cpl = Math.floor((w - 28) / 12);
    for (var i = first; i < rows.length && i < first + per; i++) {
      var c = rows[i], have = !!s.cmd[c.id], at = count(c.c), frac = Math.min(1, at / c.goal);
      var on = V.sel === i, taken = collected(c);
      Art.panel(ctx, x, y, w, rh, 'hud');
      if (on) { ctx.fillStyle = P.brass; ctx.fillRect(x, y, 4, rh); }
      var wearing = have && window.Rewards && Rewards.worn() && Rewards.worn().name === c.r;
      var status = have ? (wearing ? 'WORN' : 'EARNED') : (at + '/' + c.goal);
      var nameMax = port ? w - 28 - status.length * 12 - 10 : w - 28 - status.length * 12 - 10;
      Art.text(ctx, Viewport.fitText(c.n, nameMax, 2), x + 14, y + (port ? 8 : 4), { color: have ? 'brass' : 'bone', scale: 2, shadow: 'dark' });
      Art.text(ctx, status, x + w - 12, y + (port ? 8 : 4), { color: have ? 'brass' : 'steel', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.fitText(c.d, w - 28, 2), x + 14, y + (port ? 30 : 21), { color: 'steel', scale: 2, shadow: 'dark' });
      var tail = have ? (on ? (taken ? 'TAP AGAIN TO WEAR' : 'TAP AGAIN TO TAKE') : (taken ? 'OWNED' : 'READY TO TAKE')) : 'UNLOCKS ' + c.r;
      var tailCol = have ? (taken ? 'bone' : 'red') : 'steel';
      if (port) {
        var by = y + 56, bwid = w - 28;
        ctx.fillStyle = '#0b1218'; ctx.fillRect(x + 14, by, bwid, 8);
        ctx.fillStyle = have ? P.brass : frac > 0 ? '#9aa7b2' : '#2a3338'; ctx.fillRect(x + 14, by, Math.round(bwid * frac), 8);
        Art.text(ctx, Viewport.fitText(tail, w - 28, 2), x + 14, y + 70, { color: tailCol, scale: 2, shadow: 'dark' });
      } else {
        /* landscape: slim track under the description, then the unlock line on its own full-width row */
        var by2 = y + 38, bwid2 = w - 28;
        ctx.fillStyle = '#0b1218'; ctx.fillRect(x + 14, by2, bwid2, 5);
        ctx.fillStyle = have ? P.brass : frac > 0 ? '#9aa7b2' : '#2a3338'; ctx.fillRect(x + 14, by2, Math.round(bwid2 * frac), 5);
        Art.text(ctx, Viewport.fitText(tail, w - 28, 2), x + 14, y + 45, { color: tailCol, scale: 2, shadow: 'dark' });
      }
      hot.push({ x: x, y: y, w: w, h: rh, fn: (function (idx, rowDef) {
        return function () {
          if (V.sel === idx) { activate(rowDef); }
          else { V.sel = idx; if (window.Chiptune) { try { Chiptune.sfx('ui'); } catch (e) { } } }
        };
      })(i, c) });
      y += rh + gap;
    }
    /* pager pinned under the rows */
    var py = port ? bottom - nextH - 8 - pagerH : bottom - pagerH, pages = Math.max(1, Math.ceil(rows.length / per));
    var pg = Math.floor(V.sel / per);
    var pw = Math.floor((w - 12) / 3);
    Screens.btn(ctx, 'PREV', x, py, pw, pagerH, false);
    hot.push({ x: x, y: py, w: pw, h: pagerH, act: 'commendprev', label: 'PREV', fn: function () { if (pg > 0) V.sel = (pg - 1) * per; } });
    Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages, x + w / 2, py + Math.round((pagerH - 14) / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
    Screens.btn(ctx, 'NEXT', x + w - pw, py, pw, pagerH, false);
    hot.push({ x: x + w - pw, y: py, w: pw, h: pagerH, act: 'commendnext', label: 'NEXT', fn: function () { if (pg < pages - 1) V.sel = (pg + 1) * per; } });
    if (port) {
      var next = null, best = 1e9;
      for (var n2 = 0; n2 < LIST.length; n2++) {
        var cc = LIST[n2];
        if (s.cmd[cc.id]) continue;
        var f2 = count(cc.c) / cc.goal;
        if (f2 > best) continue;
        best = f2; next = cc;
      }
      Art.panel(ctx, x, bottom - nextH, w, nextH, 'hud');
      if (next) {
        Art.text(ctx, 'NEXT UP', x + 14, bottom - nextH + 8, { color: 'steel', scale: 2, shadow: 'dark' });
        Art.text(ctx, count(next.c) + '/' + next.goal, x + w - 14, bottom - nextH + 8, { color: 'steel', align: 'right', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.fitText(next.n, w - 28, 2), x + 14, bottom - nextH + 26, { color: 'brass', scale: 2, shadow: 'dark' });
        Art.text(ctx, Viewport.fitText(next.d, w - 28, 2), x + 14, bottom - nextH + 46, { color: 'steel', scale: 2, shadow: 'dark' });
      } else Art.text(ctx, 'EVERY COMMENDATION EARNED', x + 14, bottom - nextH + 10, { color: 'brass', scale: 2, shadow: 'dark' });
    }
    return hot;
  }
  function draw(ctx, g) { return (window.Viewport && Viewport.mobile && window.Screens && Screens.shell) ? drawMobile(ctx, g) : drawDesktop(ctx, g); }

  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;   /* typing in a text field is never a game key */
    if (window.Game && Game.modalOpen && Game.modalOpen()) return;
    if (e.repeat) return;
    var g = window.Game && Game.g; if (!g) return;
    if (e.code === 'KeyC' && g.state === 'play') { open(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (g.state !== 'commend') return;
    if (e.code === 'ArrowLeft') { V.tab = (V.tab + GROUPS.length - 1) % GROUPS.length; V.sel = 0; e.stopImmediatePropagation(); }
    else if (e.code === 'ArrowRight') { V.tab = (V.tab + 1) % GROUPS.length; V.sel = 0; e.stopImmediatePropagation(); }
    else if (e.code === 'ArrowUp') {
      var rUp = LIST.filter(function (c) { return c.g === GROUPS[V.tab][0]; });
      V.sel = (V.sel + rUp.length - 1) % Math.max(1, rUp.length); e.stopImmediatePropagation();
    }
    else if (e.code === 'ArrowDown') {
      var rDn = LIST.filter(function (c) { return c.g === GROUPS[V.tab][0]; });
      V.sel = (V.sel + 1) % Math.max(1, rDn.length); e.stopImmediatePropagation();
    }
    else if (e.code === 'KeyZ' || e.code === 'Space' || e.code === 'Enter') {
      actSelected();
      e.stopImmediatePropagation();
    }
    else if (e.code === 'KeyX' || e.code === 'Escape' || e.code === 'KeyB') { g.state = 'play'; e.stopImmediatePropagation(); }
  }, true);

  window.Cmd = {
    open: open, draw: draw, bump: bump, check: check, count: count, has: has, def: def,
    collect: collect, collected: collected, title: title, activate: activate, actSelected: actSelected,
    list: function () { return LIST; }, groups: function () { return GROUPS; },
    state: function () { return V; }
  };
})();
