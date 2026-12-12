/* Screens — dual-economy UI: shops, tavern ledger, tally, voyage table, crew and deck */
(function () {
  'use strict';

  var W = 480, H = 320;
  var CATS = ['SHIPWRIGHT', 'CLOTHIER', 'EQUIPMENT'];
  var CATKEY = ['shipwright', 'clothier', 'equipment'];
  var TIER_NAME = ['CASTAWAY', 'SEAFARER', 'MARAUDER', 'CAPTAIN'];

  function gold() { return Crew.personal(); }
  function hoard() { return Crew.hoard(); }
  function me() { return Crew.me(); }

  function coin(ctx, x, y) {
    ctx.drawImage(Art.icons.coin, x, y);
  }
  function chip(ctx, x, y, text, col) {
    var w = Art.textWidth(text) + 10;
    ctx.fillStyle = 'rgba(8,17,24,.75)';
    ctx.fillRect(x, y, w, 13);
    ctx.fillStyle = col || '#90e0ef';
    ctx.fillRect(x, y, w, 1);
    Art.text(ctx, text, x + 5, y + 3, { color: col || 'teal', shadow: 'dark' });
    return w;
  }

  /* ================= SHOP ================= */
  function drawShop(ctx, g) {
    var hot = [];
    ctx.fillStyle = 'rgba(4,10,15,.86)';
    ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 8, 6, 464, 308, 'wood');
    Art.text(ctx, 'OUTPOST MARKET', 20, 14, { color: 'white', shadow: 'dark' });
    coin(ctx, 342, 13);
    Art.text(ctx, String(gold()), 358, 16, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, 'PERSONAL', 462, 16, { color: 'grey', align: 'right', shadow: 'dark' });

    /* category tabs */
    for (var c = 0; c < 3; c++) {
      var x = 20 + c * 108, on = g.shopCat === c;
      ctx.fillStyle = on ? 'rgba(72,202,228,.25)' : 'rgba(8,17,24,.6)';
      ctx.fillRect(x, 28, 102, 17);
      ctx.fillStyle = on ? '#90e0ef' : '#37657a';
      ctx.fillRect(x, 28, 102, 1); ctx.fillRect(x, 44, 102, 1);
      Art.text(ctx, CATS[c], x + 51, 33, { color: on ? 'white' : 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: x, y: 28, w: 102, h: 17, act: 'cat', index: c });
    }

    var items = Cosmetics.byCat(CATKEY[g.shopCat]);
    var rows = 7, start = Math.max(0, Math.min(items.length - rows, g.shopScroll || 0));
    if (g.shopSel < start) { start = g.shopSel; g.shopScroll = start; }
    if (g.shopSel >= start + rows) { start = g.shopSel - rows + 1; g.shopScroll = start; }
    var y = 50;
    for (var i = 0; i < rows; i++) {
      var idx = start + i;
      var it = items[idx];
      if (!it) break;
      var sel = idx === g.shopSel;
      var own = Cosmetics.owned(it);
      var eq = Cosmetics.equipped(it);
      ctx.fillStyle = sel ? '#7a2b1e' : '#1a2430';
      ctx.fillRect(20, y, 300, 22);
      if (sel) { ctx.fillStyle = '#a8482c'; ctx.fillRect(21, y + 1, 298, 2); }
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fillRect(20, y, 300, 1);
      ctx.fillStyle = sel ? '#f9c74f' : '#3f6f80';
      ctx.fillRect(20, y + 21, 300, 1);
      Art.text(ctx, it.name, 28, y + 7, { color: eq ? 'gold' : own ? 'grey' : 'white', shadow: 'dark' });
      var tag = eq ? 'WORN' : own ? 'OWN IT' : it.price + ' G';
      var col = eq ? 'gold' : own ? 'green' : (gold() >= it.price ? 'gold' : 'red');
      Art.text(ctx, tag, 312, y + 7, { color: col, align: 'right', shadow: 'dark' });
      hot.push({ x: 20, y: y, w: 300, h: 22, act: own ? 'equip' : 'buy', id: it.id });
      y += 24;
    }
    /* shipwright: name the ship, on the same shelf as the stock */
    if (CATKEY[g.shopCat] === 'shipwright' && window.ShipName) {
      var ny = 220;
      ctx.fillStyle = '#1a2430';
      ctx.fillRect(20, ny, 300, 22);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fillRect(20, ny, 300, 1);
      ctx.fillStyle = '#3f6f80';
      ctx.fillRect(20, ny + 21, 300, 1);
      Art.text(ctx, 'NAME YOUR SHIP: ' + ShipName.get(), 28, ny + 7, { color: 'gold', shadow: 'dark' });
      Art.text(ctx, String(ShipName.crest().id || ShipName.crest()).toUpperCase(), 312, ny + 7, { color: 'teal', align: 'right', shadow: 'dark' });
      hot.push({ x: 20, y: ny, w: 300, h: 22, fn: function () { ShipName.open(); } });
    }

    /* scroll arrows */
    if (items.length > rows) {
      ctx.fillStyle = 'rgba(8,17,24,.8)';
      ctx.fillRect(324, 50, 16, 22); ctx.fillRect(324, 74, 16, 160);
      Art.text(ctx, 'UP', 332, 56, { color: 'teal', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'DN', 332, 224, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 324, y: 50, w: 16, h: 22, act: 'scroll', index: -1 });
      hot.push({ x: 324, y: 74, w: 16, h: 160, act: 'scroll', index: 1 });
    }

    /* preview + description */
    var cur = items[g.shopSel] || items[0];
    Art.panel(ctx, 348, 50, 112, 160, 'dark');
    Art.text(ctx, 'PREVIEW', 404, 56, { color: 'teal', align: 'center', shadow: 'dark' });
    if (cur && (cur.slot === 'coat' || cur.slot === 'hat' || cur.slot === 'blade' || cur.slot === 'patch')) {
      var look = {
        coat: cur.slot === 'coat' ? cur.val : Cosmetics.cos().pirate.coat,
        hat: cur.slot === 'hat' ? cur.val : Cosmetics.cos().pirate.hat,
        patch: cur.slot === 'patch' ? cur.val : Cosmetics.cos().pirate.patch,
        blade: cur.slot === 'blade' ? cur.val : Cosmetics.cos().pirate.blade
      };
      var sets = Cosmetics.artFor(look) || Art.pirate;
      var fr = (sets.down && sets.down[0]) || (Art.pirate.down && Art.pirate.down[0]);
      if (fr) ctx.drawImage(fr, 404 - 32, 76, 64, 80);
    } else if (cur) {
      /* ship part swatch */
      var sw = cur.slot === 'hull' ? (Art.LIVERIES[parseInt(cur.val, 10)] || Art.LIVERIES[0]).sail : '#48cae4';
      ctx.fillStyle = sw;
      ctx.fillRect(380, 82, 48, 40);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(380, 82, 48, 7);
      Art.text(ctx, cur.slot === 'hull' ? 'SAIL' : cur.slot === 'emblem' ? 'EMBLEM' : cur.slot === 'lantern' ? 'LANTERN' : cur.slot === 'figurehead' ? 'FIGURE' : 'UPGRADE',
        404, 130, { color: 'white', align: 'center', shadow: 'dark' });
    }
    if (cur) {
      Art.text(ctx, cur.name, 404, 150, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.text(ctx, cur.price ? cur.price + ' G' : 'FREE', 404, 162, { color: 'white', align: 'center', shadow: 'dark' });
    }
    Art.panel(ctx, 20, 256, 440, 30, 'parch');
    var desc = cur ? cur.desc : '';
    Art.text(ctx, desc, 240, 265, { color: 'dark', align: 'center', shadow: null });
    Art.text(ctx, 'PERSONAL GOLD ONLY   [B] CLOSE', 240, 300, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: 6, act: 'close' });
    return hot;
  }

  /* ================= TAVERN / CREW HOARD ================= */
  function drawTavern(ctx, g) {
    var hot = [];
    ctx.fillStyle = 'rgba(6,10,16,.88)';
    ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 12, 8, 456, 240, 'wood');
    Art.text(ctx, 'THE GLORIOUS SEA DOG', 20, 16, { color: 'white', shadow: 'dark' });
    Art.text(ctx, 'CREW HOARD ' + hoard() + ' G', 460, 16, { color: 'gold', align: 'right', shadow: 'dark' });
    var wInfo = window.Crew && Crew.world ? Crew.world() : null;
    var multi = window.Crew && Crew.worlds && Crew.worlds().length > 1;
    Art.text(ctx, 'K-11 LEDGER' + (wInfo ? '  -  ' + String(wInfo.name).toUpperCase().slice(0, 18) + ' ' + wInfo.code : '  -  LOCAL CREW') + (multi ? '  [TAP: NEXT WORLD]' : ''),
      20, 28, { color: 'teal', shadow: 'dark' });
    if (multi) hot.push({ x: 16, y: 24, w: 300, h: 14, act: 'worldcycle' });
    var sosNow = window.Crew ? Crew.sosList() : [];
    if (sosNow.length) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.text(ctx, '[!] CREW SOS  ' + sosNow[0].ownerName, 460, 28, { color: blink ? 'red' : 'gold', align: 'right', shadow: 'dark' });
    }

    /* tiers */
    var y = 42;
    for (var i = 0; i < Crew.TIERS.length; i++) {
      var t = Crew.TIERS[i];
      var owned = Crew.S.hoardTier >= t.n;
      var next = Crew.S.hoardTier === t.n - 1;
      ctx.fillStyle = owned ? '#1d3b34' : next ? '#4a3a18' : '#1a2430';
      ctx.fillRect(20, y, 440, 24);
      ctx.fillStyle = owned ? '#52b788' : next ? '#f9c74f' : '#37657a';
      ctx.fillRect(20, y, 440, 1);
      Art.text(ctx, 'TIER ' + t.n + '  ' + t.name, 28, y + 4, { color: owned ? 'white' : next ? 'gold' : 'grey', shadow: 'dark' });
      if (t.desc) Art.text(ctx, t.desc, 28, y + 14, { color: owned ? 'green' : 'grey', shadow: 'dark' });
      Art.text(ctx, owned ? 'OPEN' : next ? t.cost + ' G' : 'LOCKED', 450, y + 9, { color: owned ? 'green' : next ? 'gold' : 'grey', align: 'right', shadow: 'dark' });
      if (next) hot.push({ x: 20, y: y, w: 440, h: 24, act: 'tier' });
      y += 27;
    }
    Art.text(ctx, 'HIDEOUT KIT-OUT (CREW HOARD)', 20, y + 2, { color: 'teal', shadow: 'dark' });
    y += 14;
    for (var k = 0; k < Crew.KIT.length; k++) {
      var it = Crew.KIT[k];
      var built = !!Crew.S.kit[it.id];
      var x = 20 + (k % 2) * 224, yy = y + Math.floor(k / 2) * 26;
      ctx.fillStyle = built ? '#1d3b34' : '#1a2430';
      ctx.fillRect(x, yy, 216, 22);
      ctx.fillStyle = built ? '#52b788' : '#37657a';
      ctx.fillRect(x, yy, 216, 1);
      Art.text(ctx, it.name, x + 6, yy + 7, { color: built ? 'grey' : 'white', shadow: 'dark' });
      Art.text(ctx, built ? 'BUILT' : it.cost + ' G', x + 210, yy + 7, { color: built ? 'green' : 'gold', align: 'right', shadow: 'dark' });
      if (!built) hot.push({ x: x, y: yy, w: 216, h: 22, act: 'kit', id: it.id });
    }
    Art.panel(ctx, 20, 248, 232, 58, 'parch');
    Art.text(ctx, 'DONATE TO THE HOARD', 136, 253, { color: 'dark', align: 'center', shadow: null });
    Art.text(ctx, 'PERSONAL GOLD MAKES TIERS.', 136, 264, { color: 'brown', align: 'center', shadow: null });
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(38, 276, 96, 18); ctx.fillRect(138, 276, 96, 18);
    Art.text(ctx, 'DONATE 100G', 86, 281, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'DONATE 1000G', 186, 281, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: 38, y: 276, w: 96, h: 18, act: 'donate', index: 100 });
    hot.push({ x: 138, y: 276, w: 96, h: 18, act: 'donate', index: 1000 });

    Art.panel(ctx, 260, 250, 200, 56, 'dark');
    Art.text(ctx, 'REST AND SAVE THE VOYAGE', 360, 257, { color: 'teal', align: 'center', shadow: 'dark' });
    ctx.fillStyle = 'rgba(72,202,228,.22)';
    ctx.fillRect(280, 272, 160, 24);
    Art.text(ctx, '[A] REST HERE', 360, 280, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: 280, y: 272, w: 160, h: 24, act: 'rest' });
    Art.text(ctx, '[B] CLOSE', 20, 309, { color: 'teal', shadow: 'dark' });
    if (window.Crew && Crew.isFounder && Crew.isFounder()) {
      ctx.fillStyle = '#14100c'; ctx.fillRect(339, 301, 122, 16); ctx.fillStyle = '#5a0d10'; ctx.fillRect(340, 302, 120, 14); ctx.fillStyle = '#8f1d10'; ctx.fillRect(340, 302, 120, 1);
      Art.text(ctx, '[RESET CREW]', 400, 306, { color: 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 340, y: 302, w: 120, h: 14, act: 'resetcrew', index: 1 });
    }
    resetModal(ctx, hot);
    Art.panel(ctx, 330, 300, 138, 18, 'parch');
    Art.text(ctx, 'ACCOUNT & CREW', 399, 305, { color: 'dark', align: 'center', shadow: null });
    hot.push({ x: 330, y: 300, w: 138, h: 18, act: 'account' });
    Art.panel(ctx, 262, 300, 62, 18, 'dark');
    Art.text(ctx, 'PETS', 293, 305, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 262, y: 300, w: 62, h: 18, act: 'pets' });
    /* K-11 restoration: four structural stages, the stalls and the museum */
    if (window.Restoration) {
      Art.panel(ctx, 326, 236, 130, 18, 'dark');
      Art.text(ctx, 'RESTORATION  >', 391, 241, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: 326, y: 236, w: 130, h: 18, fn: function () { Game.g.state = 'restore'; } });
    }
    if (window.Rituals) {
      var tb = function (x, w, label, fn) { Art.panel(ctx, x, 236, w, 18, 'dark'); Art.text(ctx, label, x + w / 2, 241, { color: 'gold', align: 'center', shadow: 'dark' }); hot.push({ x: x, y: 236, w: w, h: 18, fn: fn }); };
      tb(92, 82, 'GROG BARREL', function () { Rituals.drink(); });
      tb(178, 52, 'PLAY', function () { Extras.open('play'); });
      tb(234, 140, "CARTOGRAPHER'S TRAILS", function () { Trails.open(); });
      tb(378, 66, 'FIELD LOG', function () { Extras.openHub(5); });
    }
    if (window.Extras && Extras.legendUnlocked()) {
      var pulse = Math.floor(g.time * 3) % 2;
      Art.panel(ctx, 80, 300, 176, 18, 'dark');
      Art.text(ctx, 'HIDDEN STAIRS: SPECTRAL GROTTO', 168, 305, { color: pulse ? 'teal' : 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 80, y: 300, w: 176, h: 18, act: 'stairs' });
    }
    hot.push({ x: 0, y: 0, w: W, h: 6, act: 'close' });
    return hot;
  }

  /* ================= TURN-IN TALLY ================= */
  function drawTally(ctx, g) {
    var t = g.tally;
    var hot = [];
    ctx.fillStyle = 'rgba(4,10,15,.9)';
    ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 54, 18, 372, 284, 'parch');
    /* dark ink header band so the title always reads on parchment */
    Art.panel(ctx, 66, 24, 348, 26, 'dark');
    Art.text(ctx, 'VOYAGE TURN-IN', 240, 31, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    Art.text(ctx, t.ashen ? 'ASHEN CARGO   +50%' : 'OUTPOST HOARDER TALLY', 240, 54, { color: 'brown', align: 'center', shadow: null });
    var y = 70;
    function line(label, value, col) {
      Art.text(ctx, label, 74, y, { color: 'ink', shadow: null });
      Art.text(ctx, value, 344, y, { color: col || 'ink', align: 'right', shadow: null });
      ctx.fillStyle = '#cbb37c';
      ctx.fillRect(74, y + 9, 270, 1);
      ctx.fillStyle = '#dcc794';
      ctx.fillRect(74, y + 10, 270, 1);
      y += 16;
    }
    line('BASE LOOT', String(t.base) + ' G');
    if (t.coOpPct > 0) line('CO-OP CREW  +' + t.coOpPct + '%', '+' + (t.total - t.base) + ' G');
    else line('CO-OP CREW', 'SOLO', 'brown');
    y += 6;
    Art.panel(ctx, 68, y - 4, 284, 40, 'dark');
    Art.text(ctx, '+PERSONAL GOLD', 78, y + 2, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, '+' + t.personal + ' G', 344, y + 2, { color: 'gold', align: 'right', shadow: 'dark' });
    Art.text(ctx, '+CREW HOARD', 78, y + 16, { color: 'teal', shadow: 'dark' });
    Art.text(ctx, '+' + t.hoard + ' G', 344, y + 16, { color: 'green', align: 'right', shadow: 'dark' });
    y += 44;
    Art.text(ctx, 'FACTION REPUTATION', 74, y, { color: 'ink', shadow: null });
    Art.text(ctx, '+' + t.rep + ' XP', 344, y, { color: 'ink', align: 'right', shadow: null });
    y += 18;
    ctx.fillStyle = '#8a7346';
    ctx.fillRect(74, y, 270, 1);
    ctx.fillStyle = '#8a7346';
    ctx.fillRect(74, y + 1, 270, 1);
    y += 9;
    line('TOTAL PAYOUT', String(t.total) + ' G');
    if (t.mateBonus) {
      Art.text(ctx, 'FIRST MATE ' + t.mateName, 74, y, { color: 'ink', shadow: null });
      Art.text(ctx, '+' + t.mateBonus + ' G', 344, y, { color: 'ink', align: 'right', shadow: null });
      y += 12;
      Art.text(ctx, 'PAID AS BONUS GOLD, NOT TAKEN FROM YOU.', 240, y, { color: 'brown', align: 'center', shadow: null });
      y += 12;
    }
    Art.text(ctx, 'PERSONAL ' + gold() + '   HOARD ' + hoard(), 240, Math.min(240, y + 10), { color: 'ink', align: 'center', shadow: null });
    Art.panel(ctx, 148, 252, 184, 22, 'dark');
    Art.text(ctx, '[A] STOW THE TALLY', 240, 259, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: H, act: 'close' });
    return hot;
  }

  /* ================= VOYAGE TABLE ================= */
  function bar(ctx, x, y, w, h, frac, col, back) {
    ctx.fillStyle = back || 'rgba(10,22,30,.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col || '#f9c74f';
    ctx.fillRect(x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac)))), h);
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    ctx.fillRect(x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac)))), 1);
  }

  function shipSpecFor(f) {
    if (f && f.cosmetics && f.cosmetics.ship) return f.cosmetics.ship;
    return Cosmetics.shipSpec();
  }

  function drawVoyage(ctx, g) {
    var hot = [];
    var v = Crew.voyage();
    Art.panel(ctx, 332, 36, 128, 236, 'dark');
    Art.text(ctx, 'VOYAGE TABLE', 396, 42, { color: 'gold', align: 'center', shadow: 'dark' });
    var lbl = v ? (v.status === 'under_attack' ? 'UNDER ATTACK' : v.status === 'landfall' ? 'LANDFALL' : v.status === 'done' ? 'DONE' : 'SAILING') : 'NO VOYAGE';
    Art.text(ctx, lbl, 396, 56, { color: v && v.status === 'under_attack' ? 'red' : 'teal', align: 'center', shadow: 'dark' });
    if (window.Emissary && Emissary.active && Emissary.active()) {
      Art.text(ctx, 'G' + Emissary.grade(), 456, 56, { color: 'gold', align: 'right', shadow: 'dark' });
    }
    if (!v) {
      Art.text(ctx, 'SIGN A CREW VOYAGE', 396, 80, { color: 'white', align: 'center', shadow: 'dark' });
      Art.text(ctx, 'AND SPLIT THE LOOT', 396, 92, { color: 'grey', align: 'center', shadow: 'dark' });
      if (window.Emissary && Emissary.active && Emissary.active()) {
        Art.text(ctx, 'EMISSARY ' + Emissary.grade() + '  x' + Emissary.mult().toFixed(2), 396, 64, { color: 'gold', align: 'center', shadow: 'dark' });
        Art.text(ctx, 'JOBS LOCKED TO ' + Emissary.FACTIONS[Emissary.active()].short, 396, 76, { color: 'red', align: 'center', shadow: 'dark' });
      }
      Art.text(ctx, '60% PERSONAL', 396, 110, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.text(ctx, '40% HOARD', 396, 122, { color: 'green', align: 'center', shadow: 'dark' });
      ctx.fillStyle = 'rgba(72,202,228,.22)';
      ctx.fillRect(344, 140, 104, 22);
      Art.text(ctx, '[A] SIGN', 396, 148, { color: 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 344, y: 140, w: 104, h: 22, act: 'sign' });
      Art.text(ctx, CREW_HINT, 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
      return hot;
    }
    Art.text(ctx, 'TO ' + v.toName, 396, 68, { color: 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, Crew.FACTION[v.faction].name, 396, 78, { color: 'brown', align: 'center', shadow: 'dark' });
    bar(ctx, 344, 90, 104, 6, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? ' LIMP' : ''), 396, 100, { color: v.limping ? 'red' : 'white', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + '  SUPP ' + v.supplies, 396, 112, { color: 'grey', align: 'center', shadow: 'dark' });
    if (v.firstMate)     Art.text(ctx, v.firstMate.name, 396, 124, { color: 'teal', align: 'center', shadow: 'dark' });

    var y = 140;
    function btn(label, act, col) {
      var w = 104;
      ctx.fillStyle = 'rgba(72,202,228,.20)';
      ctx.fillRect(344, y, w, 19);
      ctx.fillStyle = col || '#90e0ef';
      ctx.fillRect(344, y, w, 1);
      Art.text(ctx, label, 396, y + 6, { color: 'white', align: 'center', shadow: 'dark' });
      hot.push({ x: 344, y: y, w: w, h: 19, act: act });
      y += 22;
    }
    if (v.status === 'under_attack') btn('MAN CANNONS', 'battle', '#c1121f');
    if (v.status === 'landfall' && !v.stageDone) btn('ISLAND STAGE', 'stage');
    btn('WATCH DECK', 'deck');
    if (!v.firstMate) btn('CALL FIRST MATE', 'mate');
    if (v.status === 'landfall') btn('NEW VOYAGE', 'sign');
    btn('CREW ROSTER', 'crew');
    hot.push({ x: 20, y: 36, w: 300, h: 12, act: 'close' });

    /* big left panel: crew SOS + logbook */
    Art.panel(ctx, 20, 36, 300, 236, 'parch');
    var sos = Crew.sosList();
    var ly = 44;
    if (sos.length) {
      Art.text(ctx, '[!] CREW SOS', 30, 44, { color: 'red', scale: 2, shadow: null });
      ly = 62;
      for (var i = 0; i < sos.length && i < 2; i++) {
        var s = sos[i];
        var bt = s.v.boss ? s.v.boss.type : (s.v.encounter || {}).type || 'skelly_sloop';
        Art.text(ctx, s.ownerName, 30, ly, { color: 'dark', shadow: null });
        Art.text(ctx, Crew.BOSSES[bt].short, 30, ly + 10, { color: 'red', shadow: null });
        ctx.fillStyle = 'rgba(164,22,26,.85)';
        ctx.fillRect(206, ly - 2, 104, 18);
        Art.text(ctx, 'MAN CANNONS', 258, ly + 3, { color: 'white', align: 'center', shadow: null });
        hot.push({ x: 206, y: ly - 2, w: 104, h: 18, act: 'battle2', owner: s.owner });
        ly += 26;
      }
      ly += 2;
    } else {
      Art.text(ctx, 'THE CREW IS QUIET.', 170, 46, { color: 'dark', align: 'center', shadow: null });
      Art.text(ctx, '35% OF VOYAGES MEET A MONSTER.', 170, 58, { color: 'brown', align: 'center', shadow: null });
      ly = 76;
    }
    Art.text(ctx, 'CREW LOGBOOK', 30, ly, { color: 'dark', shadow: null });
    ly += 11;
    var log = Crew.log();
    for (var j = 0; j < log.length && j < 7; j++) {
      var txt = log[j].text;
      if (txt.length > 40) txt = txt.slice(0, 39) + '.';
      Art.text(ctx, txt, 30, ly, { color: j === 0 ? 'dark' : 'brown', shadow: null });
      ly += 10;
    }
    Art.text(ctx, CREW_HINT, 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
    return hot;
  }
  var CREW_HINT = '[<] [>] SWITCH   [B] CLOSE   [A] OPEN';

  /* ================= CREW / FIRST MATE BOARDING ================= */
  function drawCrew(ctx, g) {
    var hot = [];
    Art.panel(ctx, 12, 36, 456, 240, 'parch');
    Art.text(ctx, 'CREW ROSTER  -  ' + Crew.S.crewName, 28, 44, { color: 'dark', shadow: null });
    Art.text(ctx, Crew.online() ? 'LIVE ' + (Crew.world().code) + '  ' + Crew.S.memberCount + '/4' + (Crew.netOk() ? '' : '  LINK DOWN') : 'OFFLINE - LOCAL CREW', 456, 44, { color: Crew.online() ? (Crew.netOk() ? 'green' : 'red') : 'brown', align: 'right', shadow: null });
    var y = 62;
    /* me */
    ctx.fillStyle = 'rgba(122,90,50,.18)';
    ctx.fillRect(24, y - 4, 432, 30);
    Art.text(ctx, me().name + ' (YOU)', 32, y, { color: 'dark', shadow: null });
    var v = Crew.voyage();
    Art.text(ctx, v ? 'TO ' + v.toName + '  ' + Crew.fmtMs(Crew.timeLeft(v)) : 'NO VOYAGE SIGNED', 32, y + 11, { color: 'brown', shadow: null });
    if (v && v.firstMate) Art.text(ctx, 'MATE ' + v.firstMate.name, 448, y + 11, { color: 'brown', align: 'right', shadow: null });
    y += 34;

    var fv = Crew.friendVoyages();
    for (var i = 0; i < fv.length; i++) {
      var f = fv[i].friend, fvoy = fv[i].v;
      var sos = fvoy.status === 'under_attack';
      ctx.fillStyle = sos ? 'rgba(164,22,26,.14)' : 'rgba(10,22,30,.10)';
      ctx.fillRect(24, y - 4, 432, 38);
      Art.text(ctx, f.name, 32, y, { color: 'dark', shadow: null });
      Art.text(ctx, sos ? '[!] CREW SOS' : fvoy.status === 'landfall' ? 'LANDFALL' : 'SAILING',
        448, y, { color: sos ? 'red' : 'brown', align: 'right', shadow: null });
      Art.text(ctx, 'TO ' + fvoy.toName + '   ' + Crew.fmtMs(Crew.timeLeft(fvoy)), 32, y + 11, { color: 'brown', shadow: null });
      var boarding = Crew.boarding() && Crew.boarding().owner === f.id;
      ctx.fillStyle = boarding ? 'rgba(42,157,143,.85)' : 'rgba(139,90,43,.85)';
      ctx.fillRect(320, y + 20, 128, 15);
      Art.text(ctx, boarding ? 'ON BOARD AS MATE' : '[A] BOARD AS MATE', 384, y + 24, { color: 'white', align: 'center', shadow: null });
      hot.push({ x: 320, y: y + 20, w: 128, h: 15, act: boarding ? 'unboard' : 'board', owner: f.id });
      y += 42;
      if (y > 190) break;
    }
    if (window.ShipName && ShipName.plaque) ShipName.plaque(ctx, 24, 220, 150, ShipName.crest());
    Art.text(ctx, 'TAP A CREWMATE TO HOP ABOARD AS FIRST MATE.', 240, 248, { color: 'brown', align: 'center', shadow: null });
    Art.text(ctx, 'YOUR MATE EARNS A 25% BONUS CUT ON TURN-IN.', 240, 260, { color: 'brown', align: 'center', shadow: null });
    Art.text(ctx, CREW_HINT, 240, 285, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 12, y: 36, w: 456, h: 10, act: 'close' });
    return hot;
  }

  /* ================= DECK CUTSCENE (behind the helm) ================= */
  function drawDeck(ctx, g) {
    var hot = [];
    var boarded = Crew.boarding();
    var friend = boarded ? Crew.friendById(boarded.owner) : null;
    var v = friend ? friend.voyage : Crew.voyage();
    if (!v) {
      Art.panel(ctx, 120, 130, 240, 60, 'parch');
      Art.text(ctx, 'NO VOYAGE TO WATCH', 240, 146, { color: 'ink', align: 'center', shadow: null });
      Art.text(ctx, 'SIGN A CREW VOYAGE AT AN OUTPOST', 240, 164, { color: 'brown', align: 'center', shadow: null });
      return hot;
    }
    var isMate = !!friend;
    var captain = isMate ? { name: friend.name, cosmetics: friend.cosmetics } : { name: me().name, cosmetics: me().cosmetics };
    var mate = isMate ? { name: me().name, cosmetics: me().cosmetics } : (v.firstMate || null);
    var spec = isMate ? shipSpecFor(friend) : Cosmetics.shipSpec();
    var L = Art.LIVERIES[spec.livery] || Art.LIVERIES[0];
    var playing = g.deckConcertina > 0;
    var atk = v.status === 'under_attack';

    /* sky, ocean, landmarks, deck, sail and helm, all pixel baked */
    /* barrels lashed to the deck: they sit behind the helm so they never hide it */
    var barrels = Math.max(0, 3 - (v.barrelsCollected || 0));
    var spots = [[152, 250], [300, 254], [188, 234]];
    Px.scene(ctx, {
      t: g.time, weather: Px.weatherFor(v), cam: 0,
      livery: L, spec: spec,
      cosmetics: captain.cosmetics,
      mate: mate, playing: playing, noBarrels: true,
      between: function (cx) {
        for (var b = 0; b < barrels; b++) {
          var bx = spots[b][0], by = spots[b][1] + Math.round(Math.sin(g.time * 2 + b) * 1);
          cx.drawImage(Px.B.barrel, bx, by);
          hot.push({ x: bx - 2, y: by - 2, w: 30, h: 34, act: 'barrel', index: b });
        }
      }
    });

    if (window.Extras) Extras.drawHorizon(ctx, g);
    if (window.Life) Life.deck(ctx, g, v);
    if (window.Arc) Arc.deck(ctx, g);
    /* voyage plaque, GBA parchment with ink type */
    Art.panel(ctx, 6, 6, 224, 40, 'parch');
    Art.text(ctx, isMate ? 'FIRST MATE OF ' + captain.name : 'YOUR SLOOP', 16, 12, { color: 'ink', shadow: null });
    Art.text(ctx, 'TO ' + v.toName, 16, 25, { color: 'brown', shadow: null });
    Art.text(ctx, Crew.FACTION[v.faction].name, 220, 25, { color: 'brown', align: 'right', shadow: null });
    Art.panel(ctx, 270, 6, 204, 40, 'dark');
    Art.text(ctx, Crew.fmtMs(Crew.timeLeft(v)) + (v.limping ? '  LIMP' : ''), 470, 12, { color: v.limping ? 'red' : 'white', align: 'right', shadow: 'dark' });
    bar(ctx, 278, 30, 188, 8, 1 - Crew.timeLeft(v) / Math.max(1, v.arrivalAt - v.startedAt), v.limping ? '#e85d04' : '#f9c74f');
    Art.text(ctx, 'HOLD ' + (v.cargo ? v.cargo.length : 0) + '   SUPP ' + v.supplies, 278, 16, { color: 'teal', shadow: 'dark' });

    if (atk) {
      var blink = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 150, 50, 200, 24, 'parch');
      Art.text(ctx, '[!] CREW SOS  MAN CANNONS', 250, 58, { color: blink ? 'red' : 'ink', align: 'center', shadow: null });
      hot.push({ x: 150, y: 50, w: 200, h: 24, act: 'battle' });
    }

    /* helm prompts on a parchment strip, dark ink so it always reads */
    Art.panel(ctx, 60, 288, 360, 26, 'parch');
    if (!isMate) {
      Art.text(ctx, mate ? 'HOLD [B] CONCERTINA (MATE ONLY)' : 'NO FIRST MATE ABOARD', 240, 293, { color: mate ? 'brown' : 'brown', align: 'center', shadow: null });
      Art.text(ctx, 'TAP BARRELS   [A] RESUPPLY   [B] BACK', 240, 303, { color: 'ink', align: 'center', shadow: null });
    } else {
      Art.text(ctx, 'HOLD [B] TO PLAY THE CONCERTINA', 240, 293, { color: 'ink', align: 'center', shadow: null });
      Art.text(ctx, 'TAP BARRELS FOR THEIR HOLD', 240, 303, { color: 'brown', align: 'center', shadow: null });
    }
    /* the ship's name on a carved board at the stern rail, beside the helm, clear of the crew and wheel */
    if (!isMate && window.ShipName && ShipName.plaque) ShipName.plaque(ctx, 372, 74, 96, ShipName.crest());
    if (window.Pets) Pets.drawDeck(ctx, g);
    var pe = window.Extras ? Extras.pending() : null;
    if (pe) {
      var bl = Math.sin(g.time * 8) > 0;
      Art.panel(ctx, 110, 78, 260, 34, 'parch');
      Art.text(ctx, '[!] ' + pe.name, 240, 84, { color: bl ? 'red' : 'ink', align: 'center', shadow: null });
      Art.text(ctx, '[A] ' + pe.verb, 240, 97, { color: 'brown', align: 'center', shadow: null });
    }
    Art.panel(ctx, 400, 54, 74, 16, 'dark');
    Art.text(ctx, '[DOWN] GALLEY', 437, 58, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 400, y: 54, w: 74, h: 16, act: 'galley' });
    if (v.tailwind) Art.text(ctx, 'TAILWIND USED', 474, 60, { color: 'gold', align: 'right', shadow: 'dark' });
    /* the emissary pennant at the mainmast head, and the desk chip beside the galley door */
    if (window.Emissary && Emissary.active && Emissary.active()) {
      Emissary.drawPennant(ctx, 247, 76, 1, g.time);
      Art.panel(ctx, 6, 52, 92, 16, 'dark');
      Art.text(ctx, 'EMISSARY ' + Emissary.roman(Emissary.grade()), 52, 56, { color: 'gold', align: 'center', shadow: 'dark' });
      hot.push({ x: 6, y: 52, w: 92, h: 16, act: 'emissary' });
    }
    hot.push({ x: 0, y: 0, w: 56, h: 28, act: 'close' });
    return hot;
  }

  function deckBarrel(g) {
    var boarded = Crew.boarding();
    var friend = boarded ? Crew.friendById(boarded.owner) : null;
    var v = friend ? friend.voyage : Crew.voyage();
    if (!v) return false;
    v.barrelsCollected = (v.barrelsCollected || 0) + 1;
    v.supplies = Math.min(8, (v.supplies || 0) + 1);
    Crew.logLine('A BARREL OF SUPPLIES CAME ABOARD (' + v.supplies + ' IN THE HOLD).');
    Crew.save();
    return true;
  }


  /* ---- creator-only triple-lock crew reset ---- */
  var RESET = { step: 0, at: 0, msg: '' };
  var RSTEPS = [null,
    { txt: '[ARE YOU SURE?]', x: 70, y: 214, w: 170, line: 'THIS WIPES THE CREW HOARD, K-11 UPGRADES AND THE STORY.' },
    { txt: '[REALLY SURE? - PERMANENTLY WIPE]', x: 220, y: 180, w: 240, line: 'THERE IS NO UNDO. EVERY CREWMATE LOSES THIS PROGRESS.' }];
  function resetModal(ctx, hot) {
    if (!RESET.step) return;
    if (Date.now() - RESET.at > 9000) { RESET.step = 0; return; }
    var st = RSTEPS[RESET.step];
    hot.length = 0;                                             /* nothing underneath can be tapped while it is open */
    ctx.fillStyle = 'rgba(30,0,0,.72)'; ctx.fillRect(0, 0, 480, 320);
    var blink = Math.floor(Date.now() / 260) % 2;
    ctx.fillStyle = '#14100c'; ctx.fillRect(36, 70, 408, 190);
    ctx.fillStyle = blink ? '#d62828' : '#8f1d10'; ctx.fillRect(38, 72, 404, 186);
    ctx.fillStyle = '#2a0608'; ctx.fillRect(42, 76, 396, 178);
    for (var i = 0; i < 396; i += 12) { ctx.fillStyle = '#f9c74f'; ctx.fillRect(42 + i, 76, 6, 3); ctx.fillStyle = '#14100c'; ctx.fillRect(48 + i, 76, 6, 3); }
    Art.text(ctx, 'DANGER: RESET CREW PROGRESS', 240, 90, { color: 'red', align: 'center', shadow: 'dark' });
    Art.text(ctx, 'STEP ' + RESET.step + ' OF 2', 240, 104, { color: 'gold', align: 'center', shadow: 'dark' });
    Art.text(ctx, st.line, 240, 124, { color: 'white', align: 'center', shadow: 'dark' });
    if (RESET.msg) Art.text(ctx, RESET.msg, 240, 140, { color: 'gold', align: 'center', shadow: 'dark' });
    ctx.fillStyle = '#14100c'; ctx.fillRect(st.x - 1, st.y - 1, st.w + 2, 22); ctx.fillStyle = '#b3141c'; ctx.fillRect(st.x, st.y, st.w, 20); ctx.fillStyle = '#e8453c'; ctx.fillRect(st.x, st.y, st.w, 1);
    Art.text(ctx, st.txt, st.x + st.w / 2, st.y + 6, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: st.x, y: st.y, w: st.w, h: 20, act: 'resetcrew', index: RESET.step + 1 });
    ctx.fillStyle = '#14100c'; ctx.fillRect(39, 229, 112, 22); ctx.fillStyle = '#1d3b34'; ctx.fillRect(40, 230, 110, 20);
    Art.text(ctx, '[B] KEEP MY CREW', 95, 236, { color: 'green', align: 'center', shadow: 'dark' });
    hot.push({ x: 40, y: 230, w: 110, h: 20, act: 'resetcrew', index: 0 });
  }
  function resetAct(n) {
    if (!window.Crew || !Crew.isFounder || !Crew.isFounder()) { RESET.step = 0; return; }
    if (n === 0) { RESET.step = 0; RESET.msg = ''; return; }
    if (n === 1) { RESET.step = 1; RESET.at = Date.now(); RESET.msg = ''; return; }
    if (n === 2 && RESET.step === 1) { RESET.step = 2; RESET.at = Date.now(); return; }
    if (n === 3 && RESET.step === 2) {
      RESET.step = 0;
      Crew.resetCrew(function (r) { if (window.Game && Game.toast) Game.toast(r.ok ? 'CREW PROGRESS RESET' : r.msg, r.ok ? 'gold' : 'red'); });
    }
  }

  window.Screens = {
    resetAct: resetAct, resetOpen: function () { return RESET.step > 0; },
    drawShop: drawShop, drawTavern: drawTavern, drawTally: drawTally,
    drawVoyage: drawVoyage, drawCrew: drawCrew, drawDeck: drawDeck,
    deckBarrel: deckBarrel, bar: bar, CATS: CATS
  };
})();
