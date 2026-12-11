/* Keg Lords — specialty cosmetic catalogue: twelve classic nautical sets plus two themed suites
   (VAULT-13 PIONEER and ANGEL'S SHARE barrelhouse), their sail emblems, figureheads, lights, gun/wheel/capstan finishes,
   gear skins, coats, a pet outfit each, and the outpost finishing touches (moored sloop at the pier, warm tavern windows).
   Everything is flat pixel rects with 4-tone ramps; palettes feed the existing bakers. */
(function () {
  'use strict';
  var C = Cosmetics, L = Art.LIVERIES;
  function night() { var h = new Date().getHours(); return h >= 19 || h < 6; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); }

  /* ---------------------------------------------------------- hull liveries (index continues after 9) */
  var HULLS = [
    ['CASTAWAY BILGE RAT', '#c9b99a', '#8a7a5a', '#6b5334', '#6b4a2a', '#a89878', 'PATCHED BURLAP CANVAS ON A SALT-BLEACHED HULL.', 1200],
    ['GRAND ADMIRAL', '#1d3a70', '#0e1a30', '#f9c74f', '#14284a', '#f9c74f', 'NAVY CANVAS, GOLD BRAID, ADMIRALTY OAK.', 3600],
    ['ROYAL SOVEREIGN', '#5a2aa0', '#2a1060', '#f9c74f', '#2a1060', '#f9c74f', 'ROYAL VIOLET WITH A GOLD CROWN STITCHED ON.', 4000],
    ['CRIMSON SEA DOG', '#b3302e', '#6a1a10', '#e8c2a0', '#3a0f10', '#e8c2a0', 'BLOOD-RED CANVAS, SOOT-DARK PLANKS.', 2400],
    ['DEEP-SEA KRAKEN', '#1d6f8b', '#0e2e36', '#8ae0ea', '#0e2e36', '#8ae0ea', 'HIDE-TEAL SAILS ABOVE A DROWNED HULL.', 3000],
    ['ABYSSAL OCEAN CRAWLER', '#103a44', '#061a22', '#7dffd1', '#06121a', '#7dffd1', 'ABYSS BLACK, BIOLUMINESCENT TRIM.', 3800],
    ['TROPICAL PARROT', '#52b788', '#2d6a4f', '#e63946', '#a9743f', '#f9c74f', 'JUNGLE GREEN, SCARLET EDGE, GOLD TRIM.', 2200],
    ['ASHEN DRAGON', '#4a1a10', '#2a0a06', '#e85d04', '#1a0a06', '#ffd166', 'SCORCHED CANVAS WITH A FURNACE EDGE.', 3400],
    ['DARK ADVENTURER', '#34344a', '#1a1a28', '#8a8aa0', '#14141e', '#a8a8c0', 'TWILIGHT GREY, STEEL TRIM, NO QUESTIONS.', 2600],
    ['GILDED PHOENIX', '#e0a93a', '#a8761a', '#e85d04', '#5a2a0a', '#ffe08a', 'GOLD CANVAS WITH AN EMBER EDGE.', 5200],
    ['OBSIDIAN NIGHTFALL', '#241a34', '#0a0810', '#7a4ab0', '#0a0810', '#b88ae6', 'BLACK GLASS HULL, VIOLET CANVAS.', 4600],
    ['SPECTRAL LEGEND', '#8affc8', '#3aa890', '#f0fff8', '#3a6a68', '#d8fff0', 'MINT GHOST-CANVAS ON A MOONLIT HULL.', 6000],
    ['VAULT-13 PIONEER', '#1f4fa8', '#10306a', '#f9c61a', '#1f4fa8', '#f9c61a', 'COBALT RIVETED HULL, HAZARD-YELLOW TRIM.', 7200],
    ["ANGEL'S SHARE BARRELHOUSE", '#c8a060', '#8a6a38', '#e08a2a', '#2a1a10', '#b87333', 'ALLIGATOR-CHARRED OAK, BURLAP AND AMBER.', 7200]
  ];
  var base = L.length;
  HULLS.forEach(function (h, i) {
    L.push({ name: h[0], sail: h[1], shade: h[2], edge: h[3], hull: h[4], trim: h[5] });
    C.ITEMS.push({ id: 'hull_' + (base + i), cat: 'shipwright', slot: 'hull', val: String(base + i), name: h[0] + ' HULL', price: h[7], desc: h[6] });
  });
  function hid(i) { return base + i; }

  /* ---------------------------------------------------------- emblems (sail 544x104 canvas; centre 272,34) */
  function rects(g, ex, ey, list) { list.forEach(function (r) { R(g, r[0], ex + r[1], ey + r[2], r[3], r[4]); }); }
  var EM = {
    atom: function (g, ex, ey, Lv) {            /* cog ring with a lightning bolt */
      var y = '#f9c61a', d = '#10306a', ch = '#dfe8f0';
      for (var a = 0; a < 8; a++) { var an = a * Math.PI / 4; R(g, d, ex + Math.cos(an) * 11 - 3, ey + Math.sin(an) * 11 - 3, 6, 6); R(g, y, ex + Math.cos(an) * 11 - 2, ey + Math.sin(an) * 11 - 2, 4, 4); }
      for (var yy = -9; yy <= 9; yy++) { var hw = Math.round(Math.sqrt(81 - yy * yy)); R(g, d, ex - hw - 1, ey + yy, hw * 2 + 2, 1); }
      for (yy = -8; yy <= 8; yy++) { var h2 = Math.round(Math.sqrt(64 - yy * yy)); R(g, ch, ex - h2, ey + yy, h2 * 2, 1); }
      for (yy = -5; yy <= 5; yy++) { var h3 = Math.round(Math.sqrt(25 - yy * yy)); R(g, '#1f4fa8', ex - h3, ey + yy, h3 * 2, 1); }
      rects(g, ex, ey, [[y, 1, -6, 3, 3], [y, -1, -3, 3, 3], [y, 1, 0, 3, 3], [y, -1, 3, 3, 3], ['#fff3b0', 2, -6, 1, 3]]);
    },
    still: function (g, ex, ey, Lv) {           /* copper pot-still and a wheat sheaf */
      var o = '#2a1a10', c1 = '#b87333', c2 = '#e0a060', c3 = '#7a4a1c';
      rects(g, ex, ey, [[o, -14, -2, 17, 15], [c3, -13, -1, 15, 13], [c1, -12, 0, 13, 11], [c2, -11, 1, 3, 8], [o, -8, -8, 9, 7], [c1, -7, -7, 7, 6], [c2, -6, -7, 2, 5],
        [o, -2, -14, 4, 7], [c1, -1, -13, 2, 6], [o, 0, -14, 14, 3], [c1, 1, -13, 12, 1], [o, 11, -14, 3, 12], [c3, 12, -12, 1, 10], [c3, -9, 5, 7, 1]]);
      for (var i = 0; i < 4; i++) { R(g, o, ex + 14 + i * 2 - 1, ey - 4 + i, 3, 11 - i); R(g, '#f0c070', ex + 14 + i * 2, ey - 3 + i, 1, 9 - i); }
      rects(g, ex, ey, [[o, 13, 6, 9, 5], ['#b87333', 14, 7, 7, 2], [o, 17, 11, 2, 3]]);
    },
    crown: function (g, ex, ey, Lv) {
      var o = '#3a2a08', a = '#f9c74f', b = '#c9a227';
      rects(g, ex, ey, [[o, -12, -2, 25, 13], [a, -11, -1, 23, 11], [b, -11, 6, 23, 3], [o, -12, -10, 5, 9], [a, -11, -9, 3, 7], [o, -2, -13, 5, 12], [a, -1, -12, 3, 10], [o, 8, -10, 5, 9], [a, 9, -9, 3, 7],
        ['#e63946', -1, 1, 3, 3], ['#2a9d8f', -8, 2, 2, 2], ['#2a9d8f', 6, 2, 2, 2]]);
    },
    anchor: function (g, ex, ey, Lv) {
      var o = '#10141c', a = '#c9d6dc';
      rects(g, ex, ey, [[o, -2, -13, 5, 5], [a, -1, -12, 3, 3], [o, -9, -8, 19, 4], [a, -8, -7, 17, 2], [o, -2, -9, 5, 21], [a, -1, -9, 3, 19], [o, -12, 3, 6, 8], [a, -11, 4, 4, 5], [o, 7, 3, 6, 8], [a, 8, 4, 4, 5], [o, -10, 9, 21, 4], [a, -9, 10, 19, 2]]);
    },
    parrot: function (g, ex, ey, Lv) {
      var o = '#10241a';
      rects(g, ex, ey, [[o, -6, -11, 14, 22], ['#e63946', -5, -10, 12, 20], ['#f9c74f', -5, 0, 6, 8], ['#2a9d8f', 1, 2, 5, 9], [o, 4, -9, 8, 8], ['#e63946', 5, -8, 6, 6], ['#fdf6e3', 6, -8, 4, 3], ['#10141c', 8, -7, 2, 2], ['#f9c74f', 10, -5, 4, 3], ['#10141c', 12, -3, 2, 2], ['#f9c74f', -3, 10, 2, 5], ['#2a9d8f', -2, 11, 2, 6]]);
    },
    phoenix: function (g, ex, ey, Lv) {
      var o = '#3a1008';
      rects(g, ex, ey, [[o, -4, -4, 9, 16], ['#e85d04', -3, -3, 7, 14], ['#ffd166', -1, -1, 3, 9], [o, -14, -8, 11, 9], ['#e85d04', -13, -7, 9, 7], ['#ffd166', -11, -6, 5, 3], [o, 4, -8, 11, 9], ['#e85d04', 5, -7, 9, 7], ['#ffd166', 7, -6, 5, 3],
        [o, -2, -12, 5, 8], ['#ffd166', -1, -11, 3, 6], ['#e63946', 0, 12, 1, 4], ['#e85d04', -3, 12, 2, 3], ['#ffd166', 2, 12, 2, 4]]);
    }
  };
  var EMCOL = { atom: '#f9c61a', still: '#b87333', crown: '#f9c74f', anchor: '#c9d6dc', parrot: '#e63946', phoenix: '#e85d04' };
  var EMNAME = { atom: ['GEAR AND LIGHTNING', 'COG RING, CRACKLING BOLT.', 1300], still: ['POT-STILL AND WHEAT', 'COPPER STILL, WHEAT SHEAF.', 1300], crown: ['GOLDEN CROWN', 'A CROWN IN GOLD THREAD.', 900], anchor: ['STEEL ANCHOR', 'HONEST IRON.', 700], parrot: ['SCARLET PARROT', 'LOUD AND PROUD.', 800], phoenix: ['EMBER PHOENIX', 'RISES WITH THE ROAR.', 1400] };
  Object.keys(EM).forEach(function (k) {
    Px.EMB[k] = EM[k];
    Art.EMB[k] = function (g, ex, ey) { R(g, '#14100c', ex - 3, ey - 3, 7, 7); R(g, EMCOL[k], ex - 2, ey - 2, 5, 5); R(g, '#fdf6e3', ex - 1, ey - 1, 2, 2); };
    C.ITEMS.push({ id: 'em_' + k, cat: 'shipwright', slot: 'emblem', val: k, name: EMNAME[k][0], price: EMNAME[k][2], desc: EMNAME[k][1] });
  });

  /* ---------------------------------------------------------- figureheads (bow pixel art, 12px) */
  Art.FIG.atom = function (g) {
    R(g, '#14100c', 54, -4, 8, 8); R(g, '#dfe8f0', 55, -3, 6, 6); R(g, '#1f4fa8', 57, -1, 2, 2); R(g, '#f9c61a', 55, -5, 2, 1); R(g, '#f9c61a', 60, 3, 2, 1);
  };
  Art.FIG.stag = function (g) {
    R(g, '#14100c', 55, -2, 6, 5); R(g, '#7a4a1c', 56, -1, 4, 3); R(g, '#e0a060', 59, 0, 2, 1);
    R(g, '#14100c', 55, -6, 1, 4); R(g, '#e8dcc0', 56, -6, 1, 3); R(g, '#e8dcc0', 54, -7, 2, 1); R(g, '#14100c', 59, -6, 1, 4); R(g, '#e8dcc0', 59, -6, 1, 3); R(g, '#e8dcc0', 60, -7, 2, 1);
  };
  C.ITEMS.push({ id: 'fg_atom', cat: 'shipwright', slot: 'figurehead', val: 'atom', name: 'CHROME ATOM FIGUREHEAD', price: 2100, desc: 'A GLEAMING ATOM LEADS THE WAY.' });
  C.ITEMS.push({ id: 'fg_stag', cat: 'shipwright', slot: 'figurehead', val: 'stag', name: 'STAG & OAK CASK FIGUREHEAD', price: 2100, desc: 'A CARVED STAG ON A CASK STAVE.' });

  /* ---------------------------------------------------------- lanterns */
  Art.LANTERN_COL.radium = '#7dff5a'; Art.LANTERN_COL.still = '#ffb347';
  var lc0 = C.lanternColor;
  C.lanternColor = function () { var l = C.cos().ship.lantern; return l === 'radium' ? '#7dff5a' : l === 'still' ? '#ffb347' : lc0(); };
  C.ITEMS.push({ id: 'ln_radium', cat: 'shipwright', slot: 'lantern', val: 'radium', name: 'RADIUM LANTERNS', price: 1100, desc: 'GREEN GLOW, TICKING FAINTLY.' });
  C.ITEMS.push({ id: 'ln_still', cat: 'shipwright', slot: 'lantern', val: 'still', name: 'AMBER STILL-LAMPS', price: 1000, desc: 'WHISKEY-AMBER LIGHT IN COPPER CAGES.' });

  /* ---------------------------------------------------------- gun / capstan / wheel finishes */
  Art.SHIPPARTS.cannon.vault = ['#10306a', '#f9c61a']; Art.SHIPPARTS.cannon.still = ['#5a3a1c', '#e0a060'];
  Art.SHIPPARTS.capstan.vault = ['#f9c61a', '#10306a']; Art.SHIPPARTS.capstan.still = ['#b87333', '#2a1a10'];
  Art.SHIPPARTS.wheel.vault = ['#10306a', '#7dff5a']; Art.SHIPPARTS.wheel.still = ['#7a4a1c', '#b87333'];

  /* ---------------------------------------------------------- gear skins, coats, hats, blades */
  var WSK = Town.WSK, TSK = Town.TSK;
  WSK.push({ id: 'vault', n: 'VAULT-13', p: 1500, c: ['#0a1a3a', '#1f4fa8', '#f9c61a', '#e8f0ff'] });
  WSK.push({ id: 'charred', n: 'CHARRED-STAVE', p: 1500, c: ['#1a0e08', '#5a3a1c', '#b87333', '#f0c070'] });
  TSK.push({ id: 'vault', n: 'VAULT-13', p: 1000, c: ['#0a1a3a', '#1f4fa8', '#f9c61a', '#e8f0ff'] });
  TSK.push({ id: 'copper', n: 'COPPER POT-STILL', p: 1000, c: ['#2a1a10', '#7a4a1c', '#b87333', '#f0c070'] });
  C.BLADE.vault = { name: 'PLASMA-COIL CUTLASS', blade: '#7dffd1', hilt: '#f9c61a' };
  C.BLADE.charred = { name: 'CHARRED-STAVE CUTLASS', blade: '#3a2a20', hilt: '#b87333' };
  C.ITEMS.push({ id: 'bl_vault', cat: 'weapons', slot: 'blade', val: 'vault', name: 'PLASMA-COIL CUTLASS', price: 1500, desc: 'A GLOWING COIL WHERE THE EDGE SHOULD BE.' });
  C.ITEMS.push({ id: 'bl_charred', cat: 'weapons', slot: 'blade', val: 'charred', name: 'CHARRED-STAVE CUTLASS', price: 1500, desc: 'A BARREL STAVE, ALLIGATOR-CHARRED AND SHARPENED.' });

  var SETS = [
    ['bilge', 'CASTAWAY BILGE RAT SET', 'sloop', 'none', 'none', 'warm', 'iron', 'oak', 'oak', 'BURLAP CANVAS. A HULL HELD BY HOPE.', 3200, ['bilge', 'CASTAWAY COAT', '#8a7a5a', '#4a3f2a', '#c9b99a']],
    ['admiral2', 'GRAND ADMIRAL SET', 'galleon', 'anchor', 'mermaid', 'warm', 'gilded', 'brass', 'gilded', 'THREE MASTS OF NAVY AND GOLD.', 9500, ['grandadm', 'GRAND ADMIRAL COAT', '#14284a', '#0a1428', '#f9c74f']],
    ['sovereign', 'ROYAL SOVEREIGN SET', 'galleon', 'crown', 'dragon', 'warm', 'gilded', 'brass', 'gilded', 'VIOLET AND GOLD. KNEEL, PLEASE.', 9800, ['sovcoat', 'ROYAL SOVEREIGN COAT', '#5a2aa0', '#2a1060', '#f9c74f']],
    ['crimson', 'CRIMSON SEA DOG SET', 'brigantine', 'skull', 'skull', 'ember', 'iron', 'iron', 'oak', 'BLOOD CANVAS, TWO MASTS, ONE GRUDGE.', 6200, ['crimcoat', 'SEA DOG CRIMSON COAT', '#a4161a', '#6a040f', '#e8c2a0']],
    ['deepkraken', 'DEEP-SEA KRAKEN SET', 'brigantine', 'kraken', 'skull', 'ghost', 'obsidian', 'bone', 'bone', 'COLD HIDE-TEAL AND A SIGIL.', 7000, ['deepk', 'DEEP-SEA KRAKEN COAT', '#1d6f8b', '#0e2e36', '#8ae0ea']],
    ['crawler', 'ABYSSAL OCEAN CRAWLER SET', 'brigantine', 'kraken', 'skull', 'ghost', 'ghost', 'ghost', 'obsidian', 'BIOLUMINESCENT TRIM ON AN ABYSS HULL.', 8000, ['crawl', 'ABYSSAL CRAWLER COAT', '#103a44', '#061a22', '#7dffd1']],
    ['parrot', 'TROPICAL PARROT SET', 'sloop', 'parrot', 'mermaid', 'warm', 'brass', 'brass', 'brass', 'JUNGLE GREEN, A LOUD SAIL.', 5200, ['parrcoat', 'TROPICAL PARROT COAT', '#52b788', '#2d6a4f', '#e63946']],
    ['ashdrag', 'ASHEN DRAGON SET', 'brigantine', 'sun', 'dragon', 'ember', 'ember', 'ember', 'ember', 'SCORCHED CANVAS, DRAGON PROW.', 7400, ['ashdcoat', 'ASHEN DRAGON COAT', '#4a1a10', '#2a0a06', '#e85d04']],
    ['darkadv', 'DARK ADVENTURER SET', 'sloop', 'cutlass', 'none', 'ghost', 'obsidian', 'iron', 'obsidian', 'TWILIGHT GREY. NO QUESTIONS ASKED.', 5600, ['darkcoat', 'DARK ADVENTURER COAT', '#34344a', '#1a1a28', '#8a8aa0']],
    ['phoenix', 'GILDED PHOENIX SET', 'galleon', 'phoenix', 'dragon', 'ember', 'gilded', 'brass', 'gilded', 'GOLD CANVAS, EMBER EDGE, THREE MASTS.', 11000, ['phoecoat', 'GILDED PHOENIX COAT', '#e0a93a', '#a8761a', '#e85d04']],
    ['nightfall', 'OBSIDIAN NIGHTFALL SET', 'brigantine', 'skull', 'skull', 'ghost', 'obsidian', 'bone', 'obsidian', 'BLACK GLASS AND VIOLET THREAD.', 8600, ['nightcoat', 'OBSIDIAN NIGHTFALL COAT', '#241a34', '#0a0810', '#b88ae6']],
    ['legend', 'SPECTRAL LEGEND SET', 'galleon', 'skull', 'skull', 'ghost', 'ghost', 'ghost', 'ghost', 'A GHOST FLEET IN ONE HULL.', 12500, ['legcoat', 'SPECTRAL LEGEND COAT', '#4fa8b8', '#27707f', '#e8ffff']],
    ['vault13', 'VAULT-13 PIONEER SET', 'galleon', 'atom', 'atom', 'radium', 'vault', 'vault', 'vault', 'COBALT AND HAZARD-YELLOW RIVETED HULL. GEAR-AND-LIGHTNING SAILS. CHROME ATOM FIGUREHEAD. RADIUM LANTERNS.', 13500, ['vaultcoat', 'VAULT JUMPSUIT COAT', '#1f4fa8', '#10306a', '#f9c61a']],
    ['angelshare', "ANGEL'S SHARE SET", 'galleon', 'still', 'stag', 'still', 'still', 'still', 'still', 'CHARRED OAK, IRON HOOPS, AMBER BURLAP. COPPER POT-STILL CANNONS.', 13500, ['distiller', "MASTER DISTILLER'S LEATHER APRON", '#7a4a26', '#3a2412', '#b87333']]
  ];
  var X = {
    hulls: [], emblems: Object.keys(EM).map(function (k) { return 'em_' + k; }),
    figs: ['fg_atom', 'fg_stag'], lights: ['ln_radium', 'ln_still'], coats: ['co_vault', 'co_distiller'], hats: ['ha_visor'],
    guns: { vault: ['VAULT RIVET-GUNS', 1400], still: ['COPPER POT-STILL CANNONS', 1400] },
    caps: { vault: ['VAULT CAPSTAN', 900], still: ['COPPER STILL CAPSTAN', 900] },
    wheels: { still: ['BARREL-HEAD HELM WHEEL', 1200], vault: ['REACTOR-DIAL WHEEL', 1200] }
  };
  for (var h = 0; h < HULLS.length; h++) X.hulls.push('hull_' + hid(h));
  C.COAT.vault = { name: 'VAULT JUMPSUIT COAT', coat: '#1f4fa8', coat2: '#10306a', trim: '#f9c61a' };
  C.COAT.distiller = { name: "MASTER DISTILLER'S LEATHER APRON", coat: '#7a4a26', coat2: '#3a2412', trim: '#b87333' };
  C.HAT.visor = { name: 'POWER-ARMOR VISOR', hat: '#7a8a98', hat2: '#3a4650', trim: '#7dffd1' };
  C.ITEMS.push({ id: 'co_vault', cat: 'clothier', slot: 'coat', val: 'vault', name: 'VAULT JUMPSUIT COAT', price: 1500, desc: 'COBALT JUMPSUIT, YELLOW STENCILLING.' });
  C.ITEMS.push({ id: 'co_distiller', cat: 'clothier', slot: 'coat', val: 'distiller', name: "MASTER DISTILLER'S LEATHER APRON", price: 1500, desc: 'BURNT LEATHER, COPPER RIVETS.' });
  C.ITEMS.push({ id: 'ha_visor', cat: 'clothier', slot: 'hat', val: 'visor', name: 'POWER-ARMOR VISOR', price: 1800, desc: 'A WELDER HELM WITH A GREEN GLASS EYE.' });
  var T = Town.SETS;
  SETS.forEach(function (s, i) {
    var hullIdx = hid({ bilge: 0, admiral2: 1, sovereign: 2, crimson: 3, deepkraken: 4, crawler: 5, parrot: 6, ashdrag: 7, darkadv: 8, phoenix: 9, nightfall: 10, legend: 11, vault13: 12, angelshare: 13 }[s[0]]);
    T.push({ id: 'set_' + s[0], name: s[1], price: s[10], hull: hullIdx, klass: s[2], emblem: s[3], figurehead: s[4], lantern: s[5], cannon: s[6], capstan: s[7], wheel: s[8], desc: s[9] });
    var cd = s[11];
    if (cd[0] !== 'vaultcoat' && cd[0] !== 'distiller') {
      C.COAT[cd[0]] = { name: cd[1], coat: cd[2], coat2: cd[3], trim: cd[4] };
      C.ITEMS.push({ id: 'co_' + cd[0], cat: 'clothier', slot: 'coat', val: cd[0], name: cd[1], price: Math.round(s[10] / 8 / 10) * 10, desc: 'MATCHES THE ' + s[1] + '.' });
      X.coats.push('co_' + cd[0]);
    }
  });

  /* ---------------------------------------------------------- post-build: rename, add pet outfits */
  X.extend = function (STORES, twItem) {
    function rename(store, id, name, desc) { STORES[store].tabs.forEach(function (t) { t.items.forEach(function (it) { if (it.id === id) { it.name = name; if (desc) it.desc = desc; } }); }); }
    rename('weapons', 'w_flint_vault', 'LASER-EMITTER FLINTLOCK', 'A FLINTLOCK WITH A LENS WHERE THE FLINT WAS.');
    rename('weapons', 'w_blunder_vault', 'LASER-EMITTER BLUNDERBUSS');
    rename('weapons', 'w_eye_vault', 'GEIGER-TICK EYE-OF-REACH');
    rename('weapons', 'w_flint_charred', 'POT-STILL FLINTLOCK', 'COPPER BARREL, CHARRED STOCK.');
    rename('outfit', 't_compass_vault', 'GEIGER-TICK COMPASS', 'IT CLICKS FASTER NEAR TROUBLE.');
    rename('outfit', 't_lantern_vault', 'WRIST-COMPUTER LANTERN', 'GREEN GLASS AND A DOZEN TINY BUTTONS.');
    rename('outfit', 't_tankard_copper', 'GLENCAIRN SNIFTER TANKARD', 'A TULIP GLASS IN A COPPER SLEEVE.');
    var pet = (window.Extras && Extras.S().pets && Extras.S().pets.active) || 'dog:0';
    var o = STORES.emporium.tabs[1].items;
    o.push(twItem('pf_radmut', 'WASTELAND RAD-MUT DOG OUTFIT', 900, 'petstyle', 'radmut', 'A GLOWING DOG IN A TINY VAULT COLLAR.', { pet: 'dog:0', fit: 'petstyle', val: 'radmut' }));
    o.push(twItem('pf_cask', 'BARREL-CASK ST. BERNARD OUTFIT', 900, 'petcoat', 'cask', 'A WHISKEY CASK ON THE BACK. WARM AND LOYAL.', { pet: 'dog:0', fit: 'petcoat', val: 'cask' }));
  };

  /* ---------------------------------------------------------- outpost finishing: moored sloop + warm windows */
  function glow(ctx, x, y, w, h, t) {
    ctx.fillStyle = '#14100c'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#ffbe5a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillStyle = '#c9742a'; ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillStyle = '#14100c'; ctx.fillRect(x + (w >> 1), y, 1, h); ctx.fillRect(x, y + (h >> 1), w, 1);
    ctx.fillStyle = '#ffd166';
    for (var i = 0; i < 12; i++) { var px = x - 6 + ((i * 5) % (w + 12)), py = y - 5 + ((i * 3) % (h + 10)); if ((px + py + Math.floor(t * 4)) & 1) ctx.fillRect(px, py, 1, 1); }
  }
  /* pixel smoke rings: solid dither-pixel rings that widen, drift and thin as they climb */
  function smokeRings(ctx, cx, cy, t, seed) {
    for (var i = 0; i < 4; i++) {
      var f = ((t * 0.28 + i * 0.25 + (seed % 7) * 0.1) % 1), r = 2 + Math.round(f * 6), x = cx + Math.round(Math.sin(f * 4 + i) * 5 + f * 10), y = cy - Math.round(f * 40);
      var col = f < 0.5 ? '#d8d8e0' : f < 0.8 ? '#a8a8b8' : '#7a7a8a', n = 8 + r;
      for (var k = 0; k < n; k++) { if (f > 0.65 && (k & 1)) continue; var a = k / n * Math.PI * 2; ctx.fillStyle = k % 5 === 0 ? '#ffffff' : col; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.62), 1 + (f < 0.4 ? 1 : 0), 1); }
    }
  }
  function incense(ctx, x, y, t) {
    for (var i = 0; i < 14; i++) {
      var f = ((t * 0.35 + i / 14) % 1), px = x + Math.round(Math.sin(f * 9 + i) * (3 + f * 8)), py = y - Math.round(f * 46);
      ctx.fillStyle = f < 0.4 ? '#d8b0ff' : f < 0.75 ? '#9a5ae0' : '#5a2a9a'; ctx.fillRect(px, py, f < 0.5 ? 2 : 1, f < 0.5 ? 2 : 1);
    }
  }
  Extras.world({
    actors: function (list, x0, y0, x1, y1) {
      if (!window.World || !World.islands) return;
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      World.islands.forEach(function (is) {
        if (is.decor || is.kind !== 'outpost' || !is.docks || !is.docks[0] || !is.parts || !is.parts[0]) return;
        var c = is.parts[0];
        if (Math.hypot(c.x - cx, c.y - cy) > 620) return;
        var dk = is.docks[0], horiz = dk.w > dk.h, dcx = dk.x + dk.w / 2, dcy = dk.y + dk.h / 2;
        var out = horiz ? (dcx > c.x ? 1 : -1) : (dcy > c.y ? 1 : -1);
        var tipX = horiz ? dcx + out * (dk.w / 2 - 36) : dcx + 60, tipY = horiz ? dcy + 60 : dcy + out * (dk.h / 2 - 36);
        var ang = horiz ? (out > 0 ? 0 : 8) : (out > 0 ? 4 : 12);
        list.push({ type: 'field', x: tipX, y: tipY + 8, a: { draw: function (ctx, t) {
          var set = Art.sloop && Art.sloop.sets && Art.sloop.sets[ang]; if (!set) return;
          var bob = Math.sin(t * 1.7 + c.x) * 1.4, half = Art.sloop.size / 2;
          ctx.drawImage(set[0], Math.round(tipX - half), Math.round(tipY - half + bob));
          /* mooring line to the pier and lapping foam at the hull */
          ctx.fillStyle = '#2b2118';
          for (var i = 0; i < 18; i++) ctx.fillRect(Math.round(tipX + (dcx - tipX) * i / 18), Math.round(tipY + (dcy - tipY) * i / 18 + Math.sin(i * 0.5) * 1.5), 2, 1);
          for (var f = 0; f < 6; f++) { ctx.fillStyle = f & 1 ? '#e8fbff' : '#9fd8e6'; ctx.fillRect(Math.round(tipX - 40 + f * 15 + Math.sin(t * 2 + f) * 2), Math.round(tipY + 12 + (f % 2) * 2 + bob), 5, 1); }
        } } });
      });
      /* tavern: windows blaze at night; a chimney puffs pixel smoke rings by day and night */
      (World.landmarks || []).forEach(function (lm) {
        if (lm.type !== 'tavern' || lm.x < x0 - 90 || lm.x > x1 + 90 || lm.y < y0 - 60 || lm.y > y1 + 200) return;
        list.push({ type: 'field', x: lm.x, y: lm.y + 1, a: { draw: function (ctx, t) {
          if (night()) { var gl = Art.PROP.op_tavern_glow; if (gl) ctx.drawImage(gl.c, Math.round(lm.x - gl.ax), Math.round(lm.y - gl.ay)); }
          smokeRings(ctx, lm.x + 35, lm.y - 133, t, lm.x);
        } } });
      });
      /* skull-order brazier: swirling violet incense */
      (World.landmarks || []).forEach(function (lm) {
        if (lm.type !== 'tent_skull' || lm.x < x0 - 90 || lm.x > x1 + 90 || lm.y < y0 - 60 || lm.y > y1 + 200) return;
        list.push({ type: 'field', x: lm.x, y: lm.y + 1, a: { draw: function (ctx, t) { incense(ctx, lm.x - 33, lm.y - 28, t); } } });
      });
    }
  });

  window.Catalog = X;
})();
