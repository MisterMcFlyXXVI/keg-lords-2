/* Keg Lords — 48x48 GBA shield pins (18-icon atlas, 6x3 cells) for hotspots, NPCs and Sea Chart markers.
   Source art: assets/ui-pins-source.JPG, sliced at 48x48 per icon with 1px alpha edge erosion / de-fringe
   by scripts/slice-ui-pins.mjs -> assets/ui-pins.png. Rows: shops | factions + harbour vault | world & nav pins.
   Gameplay hotspots blit the 48x48 cells 1:1 so pins stay crisp when zoomed or viewed on high-DPI screens. */
(function () {
  'use strict';
  var IDS = [
    'tavern', 'shipwright', 'weaponsmith', 'outfitter', 'clothing', 'emporium',
    'treasure', 'skull', 'trade', 'anglers', 'reapers', 'vault',
    'larinna', 'grotto', 'naming', 'mooring', 'voyage', 'dig'
  ];
  var COLS = 6, ROWS = 3, CELL = 48;
  /* legacy 16px ids + semantic names resolve onto the 18 shields */
  var ALIAS = {
    /* old atlas */
    anchor: 'mooring', tankards: 'tavern', chest: 'treasure', crate: 'outfitter', cutlass: 'weaponsmith', banner: 'trade', quest: 'dig', key: 'vault',
    /* places & markers */
    ship: 'vault', fort: 'vault', keyhole: 'vault', port: 'mooring', harbour: 'mooring', harbor: 'mooring', seaport: 'mooring', dock: 'mooring', pier: 'mooring',
    outpost: 'emporium', town: 'emporium', hideout: 'reapers', reaper: 'reapers', pirate: 'reapers', island: 'voyage', isle: 'voyage', scroll: 'voyage',
    digspot: 'dig', treasure_dig: 'dig', grotto: 'grotto', grottohatch: 'grotto', name: 'naming', shipname: 'naming', journal: 'naming',
    shop: 'emporium', store: 'outfitter', general: 'outfitter', cloth: 'clothing', clothier: 'clothing', tailor: 'clothing', weapon: 'weaponsmith', weapons: 'weaponsmith', arms: 'weaponsmith',
    hoarder: 'treasure', hoarders: 'treasure', guild_hoarders: 'treasure', gold: 'treasure',
    souls: 'skull', guild_souls: 'skull', order: 'skull',
    merchant: 'trade', syndicate: 'trade', guild_merchant: 'trade', alliance: 'trade',
    angler: 'anglers', anglers: 'anglers', hunter: 'anglers', hunters: 'anglers', guild_anglers: 'anglers', fish: 'anglers',
    larinna: 'larinna'
  };
  /* fallback shield colours (used only before the raster atlas finishes loading) */
  var FB = {
    tavern: ['#7a3b1f', '#e8b04a'], shipwright: ['#2f4a5a', '#9aa7b2'], weaponsmith: ['#6a1f1f', '#e8d8c0'], outfitter: ['#24406a', '#e8b04a'],
    clothing: ['#4a2a5a', '#c9a227'], emporium: ['#3a1f5a', '#b26bff'], treasure: ['#24502e', '#e0a93a'], skull: ['#2a2438', '#7ad7d7'],
    trade: ['#20386a', '#f9c74f'], anglers: ['#1d4a4f', '#8ae0ea'], reapers: ['#3a1418', '#e8d8c0'], vault: ['#4a2f1b', '#f4d58d'],
    larinna: ['#2f2f36', '#c0392b'], grotto: ['#1d3f44', '#7ad7d7'], naming: ['#6a3f1f', '#f4d58d'], mooring: ['#1d5f7c', '#f4d58d'],
    voyage: ['#6a4a24', '#f4d58d'], dig: ['#2f2f36', '#c0392b']
  };
  function canonical(id) {
    if (!id) return 'voyage';
    id = String(id).toLowerCase();
    if (IDS.indexOf(id) >= 0) return id;
    return ALIAS[id] || 'voyage';
  }
  function idxOf(id) { return IDS.indexOf(canonical(id)); }
  /* which shield a diorama / world hotspot wears, by action + icon + name */
  function forHotspot(h) {
    if (!h) return 'voyage';
    var id = String(h.id || '').toLowerCase(), act = String(h.action || '').toLowerCase();
    var icon = String(h.icon || '').toLowerCase(), nm = String(h.name || '').toLowerCase(), talk = String(h.talk || '').toLowerCase();
    if (id === 'mooring' || id === 'eastpier' || (icon === 'anchor' && (act === 'talk' || act === 'voyage'))) return 'mooring';
    if (act === 'dig') return 'dig';
    if (act === 'lock') return 'vault';
    if (act === 'duel') return 'skull';
    if (act === 'journal') return 'naming';
    if (act === 'grotto') return 'grotto';
    if (act === 'tavern' || act === 'hall' || icon === 'tankards') return 'tavern';
    if (act === 'emissary') return 'trade';
    if (act === 'guild' || talk === 'hoarder' || talk === 'souls' || talk === 'merchant') {
      if (/skull|soul/.test(nm + ' ' + id + ' ' + talk)) return 'skull';
      if (/trade|merchant|alliance/.test(nm + ' ' + id + ' ' + talk)) return 'trade';
      if (/angler|hunter|fish/.test(nm + ' ' + id + ' ' + talk)) return 'anglers';
      if (/reaper/.test(nm + ' ' + id)) return 'reapers';
      return 'treasure';
    }
    if (act === 'shop') {
      if (icon === 'cutlass' || /weapon|arms/.test(nm + ' ' + id)) return 'weaponsmith';
      if (icon === 'anchor' || /shipwright|wright|mooring|yard/.test(nm + ' ' + id)) return 'shipwright';
      if (/cloth|tailor/.test(nm + ' ' + id)) return 'clothing';
      if (/outfit/.test(nm + ' ' + id)) return 'outfitter';
      if (/trader|trading|company|emporium/.test(nm + ' ' + id)) return 'emporium';
      if (/store/.test(nm + ' ' + id)) return 'outfitter';
      return 'emporium';
    }
    if (/larinna/.test(nm)) return 'larinna';
    if (icon === 'cutlass') return 'weaponsmith';
    if (icon === 'banner') return 'trade';
    if (icon === 'key') return 'vault';
    if (icon === 'skull') return 'reapers';
    if (icon === 'chest') return 'treasure';
    if (icon === 'crate') return 'outfitter';
    if (icon === 'tankards') return 'tavern';
    if (icon === 'anchor') return 'mooring';
    if (icon === 'quest') return 'voyage';
    return 'voyage';
  }
  /* which shield a whole island wears on the Sea Chart */
  function forKind(kind) {
    switch (String(kind || '').toLowerCase()) {
      case 'outpost': return 'emporium';
      case 'seaport': return 'mooring';
      case 'fort': return 'vault';
      case 'hideout': return 'reapers';
      case 'grotto': return 'grotto';
      default: return 'voyage';
    }
  }
  function hash(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 1023; return h; }

  /* one 288x144 atlas, eighteen 48x48 frames, no per-pixel drawing on the hot path */
  var sheet = null, loaded = false;
  if (typeof Image !== 'undefined') {
    sheet = new Image();
    sheet.onload = function () { loaded = true; };
    sheet.onerror = function () { loaded = false; };
    sheet.src = 'assets/ui-pins.png';
  }
  function fallback(ctx, idc, dx, dy, s) {
    var col = FB[idc] || FB.voyage, k = s / 24;
    function fr(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(dx + x * k), Math.round(dy + y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
    fr(5, 1, 14, 2, '#0e0b0a'); fr(3, 3, 18, 9, '#0e0b0a'); fr(3, 12, 16, 5, '#0e0b0a'); fr(6, 17, 12, 3, '#0e0b0a'); fr(9, 20, 6, 2, '#0e0b0a');
    fr(5, 3, 14, 8, col[0]); fr(5, 11, 12, 5, col[0]); fr(8, 16, 8, 2, col[0]);
    fr(10, 7, 4, 4, col[1]); fr(9, 15, 6, 2, col[1]);
    fr(5, 23, 14, 1, 'rgba(10,9,12,.35)');
  }
  /* legacy signature: 24x24 at (x,y) with a 2-frame bob; pass size=48 for a 1:1 crisp 48x48 blit */
  function draw(ctx, id, x, y, t, size) {
    var idc = canonical(id), idx = idxOf(idc);
    var s = Math.max(8, Math.round(size || 24));
    x = Math.round(x || 0); y = Math.round(y || 0);
    var bob = ((Math.floor((t || 0) * 2) + hash(idc)) % 2) ? 0 : -1;
    var top = y + bob;
    if (loaded && sheet && sheet.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet, (idx % COLS) * CELL, Math.floor(idx / COLS) * CELL, CELL, CELL, x, top, s, s);
      return;
    }
    fallback(ctx, idc, x, top, s);
  }
  /* centred, scaled shield for maps and markers: nearest-neighbour blit of the 48x48 cell */
  function drawAt(ctx, id, cx, cy, size, t, opt) {
    var idc = canonical(id), idx = idxOf(idc);
    var s = Math.max(8, Math.round(size || 24));
    var dx = Math.round(cx - s / 2), dy = Math.round(cy - s / 2);
    if (opt && opt.bob) dy += ((Math.floor((t || 0) * 2) + hash(idc)) % 2) ? 0 : -1;
    if (loaded && sheet && sheet.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet, (idx % COLS) * CELL, Math.floor(idx / COLS) * CELL, CELL, CELL, dx, dy, s, s);
      return true;
    }
    fallback(ctx, idc, dx, dy, s);
    return false;
  }
  window.Pins = {
    IDS: IDS, COLS: COLS, ROWS: ROWS, CELL: CELL, TIP: 45, W: COLS * CELL, H: ROWS * CELL,
    canonical: canonical, alias: canonical, iconFor: canonical, forHotspot: forHotspot, forKind: forKind,
    draw: draw, drawAt: drawAt, loaded: function () { return loaded; }, sheet: function () { return sheet; }
  };
})();
