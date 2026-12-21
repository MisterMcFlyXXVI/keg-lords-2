/* Keg Lords — outpost storefronts: the shop roster, collector ship sets, gear skins and pet outfits.
   Stores: Shipwright, Weaponsmith, Equipment Outfitter, General Clothing, The Emporium. Personal gold only. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp;
  var W = 480, H = 320;
  function S() { return Extras.S(); }
  function TW() { var s = S(); if (!s.town) s.town = { owned: {}, eq: {} }; return s.town; }
  function gold() { return Crew.personal(); }

  /* ------------------------------------------------------------ skins */
  var WSK = [
    { id: 'sailor', n: 'SAILOR', p: 0, c: ['#1b110c', '#6a5a48', '#a89878', '#d8cdb0'] },
    { id: 'admiral', n: 'ADMIRAL', p: 420, c: ['#0e1a30', '#2a4a8a', '#4a7ac0', '#cfe0ff'] },
    { id: 'sovereign', n: 'SOVEREIGN', p: 560, c: ['#2a1060', '#5a2aa0', '#8a5ae0', '#f9c74f'] },
    { id: 'seadog', n: 'SEA DOG', p: 340, c: ['#3a0f10', '#7a1f22', '#b3302e', '#e8c2a0'] },
    { id: 'kraken', n: 'KRAKEN', p: 640, c: ['#0e2e36', '#1d6f8b', '#2fa4b8', '#8ae0ea'] },
    { id: 'ashen', n: 'ASHEN FLAME', p: 720, c: ['#1a0a06', '#6a2a0a', '#e85d04', '#ffd166'] },
    { id: 'gilded', n: 'GOLD-PLATED', p: 1200, c: ['#5a3d0a', '#a8761a', '#e0a93a', '#ffe08a'] },
    { id: 'obsidian', n: 'OBSIDIAN', p: 900, c: ['#0a0810', '#241a34', '#4a2a6a', '#b88ae6'] },
    { id: 'spectral', n: 'SPECTRAL', p: 1400, c: ['#0e3a44', '#2f7a88', '#7ad7d7', '#e8ffff'] }
  ];
  var TSK = [
    { id: 'brass', n: 'BRASS', p: 0, c: ['#3a2a0a', '#a8761a', '#e0a93a', '#ffe08a'] },
    { id: 'ironwood', n: 'IRONWOOD', p: 300, c: ['#14100c', '#4a2f1b', '#7a5028', '#b27a3c'] },
    { id: 'coral', n: 'CORAL', p: 380, c: ['#4a1018', '#b3302e', '#f08a7a', '#ffd6c8'] },
    { id: 'gilded', n: 'GILDED', p: 700, c: ['#5a3d0a', '#c9a227', '#f9c74f', '#fff3b0'] },
    { id: 'spectral', n: 'SPECTRAL', p: 900, c: ['#0e3a44', '#2f7a88', '#7ad7d7', '#e8ffff'] }
  ];
  function skinOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }

  /* the existing sprite palettes learn the new looks */
  (function () {
    var C = Cosmetics;
    WSK.forEach(function (k) { C.BLADE[k.id] = { name: k.n + ' CUTLASS', blade: k.c[3], hilt: k.c[2] }; });
    C.HAT.seacap = { name: "SAILOR'S CAP", hat: '#2a4a8a', hat2: '#14284a', trim: '#f4ecd8' };
    C.HAT.bicorn = { name: "ADMIRAL'S BICORN", hat: '#0e1a30', hat2: '#060c18', trim: '#f9c74f' };
    C.HAT.krakenhat = { name: 'KRAKEN-HIDE HAT', hat: '#1d6f8b', hat2: '#0e2e36', trim: '#8ae0ea' };
    C.HAT.obsidian = { name: 'OBSIDIAN TRICORN', hat: '#241a34', hat2: '#0a0810', trim: '#b88ae6' };
    C.COAT.sailor = { name: "SAILOR'S JACKET", coat: '#2a4a8a', coat2: '#14284a', trim: '#f4ecd8' };
    C.COAT.admiral = { name: 'ADMIRAL COAT', coat: '#0e1a30', coat2: '#060c18', trim: '#f9c74f' };
    C.COAT.seadog = { name: 'SEA DOG COAT', coat: '#7a4a26', coat2: '#4a2a14', trim: '#e8c2a0' };
    C.COAT.kraken = { name: 'KRAKEN-HIDE COAT', coat: '#1d6f8b', coat2: '#0e2e36', trim: '#8ae0ea' };
    C.COAT.ember = { name: 'EMBER COAT', coat: '#b3302e', coat2: '#6a1a10', trim: '#ffd166' };
    C.PATCH.brown = { name: 'LEATHER PATCH', patch: '#4a2f1b' };
    C.PATCH.teal = { name: 'KRAKEN PATCH', patch: '#1d6f8b' };
    C.PATCH.ember = { name: 'EMBER PATCH', patch: '#e85d04' };
    C.PATCH.spectral = { name: 'SPECTRAL PATCH', patch: '#7ad7d7' };
    var ex = [
      ['bl_', 'blade', WSK, 'CUTLASS', 1],
      ['ha_seacap', 'hat', 'seacap', "SAILOR'S CAP", 180, 'A BLUE CAP FOR HONEST DECK WORK.'], ['ha_bicorn', 'hat', 'bicorn', "ADMIRAL'S BICORN", 900, 'GOLD TRIM, SHARP CORNERS.'],
      ['ha_krakenhat', 'hat', 'krakenhat', 'KRAKEN-HIDE HAT', 780, 'TEAL HIDE FROM A VERY LARGE SQUID.'], ['ha_obsidian', 'hat', 'obsidian', 'OBSIDIAN TRICORN', 860, 'BLACK GLASS, VIOLET EDGE.'],
      ['co_sailor', 'coat', 'sailor', "SAILOR'S JACKET", 300, 'BLUE WOOL AND BRASS BUTTONS.'], ['co_admiral', 'coat', 'admiral', 'ADMIRAL COAT', 1200, 'MIDNIGHT BLUE, GOLD CUFFS.'],
      ['co_seadog', 'coat', 'seadog', 'SEA DOG COAT', 450, 'SALT-STIFF BROWN LEATHER.'], ['co_kraken', 'coat', 'kraken', 'KRAKEN-HIDE COAT', 980, 'COLD, SLICK AND SUCKERED.'], ['co_ember', 'coat', 'ember', 'EMBER COAT', 820, 'GLOWS FAINTLY WHEN YE LIE.'],
      ['pa_brown', 'patch', 'brown', 'LEATHER PATCH', 120, 'WORN SOFT BY YEARS.'], ['pa_teal', 'patch', 'teal', 'KRAKEN PATCH', 380, 'TEAL HIDE, TINY SUCKERS.'], ['pa_ember', 'patch', 'ember', 'EMBER PATCH', 420, 'A SPARK UNDER THE LEATHER.'], ['pa_spectral', 'patch', 'spectral', 'SPECTRAL PATCH', 640, 'SEES WHAT THE DEAD SEE.']
    ];
    ex.forEach(function (e) {
      if (e[0] === 'bl_') { WSK.forEach(function (k, i) { C.ITEMS.push({ id: 'bl_' + k.id, cat: 'weapons', slot: 'blade', val: k.id, name: k.n + ' CUTLASS', price: Math.round(k.p / 10) * 10, desc: 'A ' + k.n + ' FINISH ON THE STANDARD BLADE.' }); }); return; }
      C.ITEMS.push({ id: e[0], cat: 'clothier', slot: e[1], val: e[2], name: e[3], price: e[4], desc: e[5] });
    });
    /* collector hulls */
    var L = Art.LIVERIES;
    if (L.length < 7) {
      L.push({ name: 'KRAKENBONE', sail: '#8ae0ea', shade: '#2f7a88', edge: '#e8ffff', hull: '#1d3a44', trim: '#8ae0ea' });
      L.push({ name: 'EMBERFORGE', sail: '#e85d04', shade: '#7a2a0a', edge: '#ffd166', hull: '#3a1008', trim: '#ffd166' });
      L.push({ name: "ADMIRAL'S GILT", sail: '#fdf6e3', shade: '#c9b99a', edge: '#e0a93a', hull: '#14284a', trim: '#f9c74f' });
      L.push({ name: 'MOONWAKE SPECTRE', sail: '#cfe0ff', shade: '#7a9ad0', edge: '#ffffff', hull: '#5a6a8a', trim: '#b8d8ff' });
    }
    [[6, 'KRAKENBONE HULL', 2600, 'PALE BONE PLANKING, TEAL CANVAS.'], [7, 'EMBERFORGE HULL', 2600, 'BLACKENED OAK, FURNACE-ORANGE CANVAS.'], [8, "ADMIRAL'S GILT HULL", 3200, 'NAVY OAK, GOLD CANVAS TRIM.'], [9, 'MOONWAKE SPECTRE HULL', 3800, 'MOONLIT SILVER HULL AND SAILS.']].forEach(function (h) {
      C.ITEMS.push({ id: 'hull_' + h[0], cat: 'shipwright', slot: 'hull', val: String(h[0]), name: h[1], price: h[2], desc: h[3] });
    });
  })();

  /* collector sets: hull + sail emblem + figurehead + glow + cannons + capstan + wheel in one purchase */
  var SETS = [
    { id: 'set_kraken', name: 'KRAKENBONE SET', price: 7200, hull: 6, emblem: 'kraken', figurehead: 'skull', lantern: 'ghost', cannon: 'obsidian', capstan: 'bone', wheel: 'bone', 'class': 'brigantine', klass: 'brigantine', hat: 'krakenhat', motif: 'kraken', desc: 'BONE-WHITE HULL, KRAKEN SIGIL, GHOST LIGHT, OBSIDIAN GUNS.' },
    { id: 'set_ember', name: 'EMBERFORGE SET', price: 6800, hull: 7, emblem: 'sun', figurehead: 'dragon', lantern: 'ember', cannon: 'ember', capstan: 'ember', wheel: 'ember', 'class': 'sloop', klass: 'sloop', hat: 'ashhelm', motif: 'ember', desc: 'FURNACE CANVAS, DRAGON PROW, EMBER LANTERNS AND GUNS.' },
    { id: 'set_admiral', name: "ADMIRAL'S GILT SET", price: 9000, hull: 8, emblem: 'cutlass', figurehead: 'mermaid', lantern: 'warm', cannon: 'gilded', capstan: 'brass', wheel: 'gilded', 'class': 'galleon', klass: 'galleon', hat: 'gadbicorn', motif: 'gilded', desc: 'NAVY AND GOLD. GILDED GUNS, BRASS CAPSTAN, GILT WHEEL.' },
    { id: 'set_spectre', name: 'MOONWAKE SPECTRE SET', price: 10500, hull: 9, emblem: 'skull', figurehead: 'skull', lantern: 'ghost', cannon: 'ghost', capstan: 'ghost', wheel: 'ghost', 'class': 'galleon', klass: 'galleon', hat: 'spectralcirclet', motif: 'spectral', desc: 'A SHIP THAT SAILS ON MOONLIGHT. GHOST GUNS AND WHEEL.' }
  ];

  /* rank gates: DECKHAND shelf, BOSUN brigantines, MASTER MARINER galleons, PIRATE LORD top shelf, PIRATE LEGEND prestige sets */
  var GATE = { 1: 'DECKHAND', 2: 'BOSUN', 3: 'MASTER MARINER', 4: 'PIRATE LORD', 5: 'PIRATE LEGEND' };
  function myRank() { try { return UI.rankIdx((window.Game && Game.g && Game.g.rep) || 0); } catch (e) { return 0; } }
  function gateFor(price, klass) {
    if (window.Cosmetics && Cosmetics.reqRank) return Cosmetics.reqRank({ price: price, klass: klass });
    var n = price >= 12500 ? 5 : price >= 10000 ? 4 : price >= 6500 ? 3 : price >= 3200 ? 2 : price >= 1200 ? 1 : 0;
    if (klass === 'galleon') n = Math.max(n, 3);
    else if (klass === 'brigantine') n = Math.max(n, 2);
    return n;
  }
  var GATE_XP = { 1: 120, 2: 320, 3: 700, 4: 1400 };
  function gateLabel(n) { return n >= 5 ? 'PIRATE LEGEND (3 GUILDS AT LV 50)' : (GATE[n] ? GATE[n] + ' (' + GATE_XP[n] + ' XP)' : ''); }
  function lockedBy(n) { return n > myRank(); }

  /* ------------------------------------------------------------ tiny pixel sprite lists: [col,x,y,w,h]; numbers index the skin ramp */
  var WD = ['#1b110c', '#4a2f1b', '#7a5028', '#b27a3c'];
  var SPR = {
    cutlass: [[0, 4, 24, 4, 4], [0, 6, 22, 4, 3], [0, 8, 20, 4, 3], [0, 10, 18, 4, 3], [0, 12, 15, 4, 4], [0, 14, 12, 4, 4], [0, 16, 9, 4, 4], [0, 18, 6, 4, 4], [0, 20, 4, 4, 3], [0, 22, 3, 3, 3],
      [3, 6, 23, 2, 2], [3, 8, 21, 2, 2], [3, 10, 19, 2, 2], [3, 12, 16, 2, 2], [3, 14, 13, 2, 2], [3, 16, 10, 2, 2], [3, 18, 7, 2, 2], [2, 20, 5, 2, 2], [3, 22, 4, 1, 1],
      [0, 2, 25, 3, 3], [WD[2], 3, 26, 1, 1], [0, 4, 21, 6, 3], [2, 5, 22, 4, 1], [1, 6, 23, 3, 1], [WD[1], 1, 27, 3, 3]],
    flintlock: [[0, 2, 12, 14, 7], [WD[2], 3, 13, 12, 5], [WD[3], 3, 13, 12, 1], [0, 14, 10, 14, 4], [2, 15, 11, 12, 2], [3, 15, 11, 12, 1], [1, 15, 13, 12, 1], [0, 8, 16, 6, 10], [WD[2], 9, 17, 4, 8], [WD[3], 9, 17, 1, 8], [0, 7, 24, 8, 3], [2, 8, 25, 6, 1], [0, 10, 8, 4, 5], [1, 11, 9, 2, 3], [2, 14, 15, 3, 3], [0, 26, 11, 2, 2]],
    blunderbuss: [[0, 2, 11, 12, 8], [WD[2], 3, 12, 10, 6], [WD[3], 3, 12, 10, 1], [0, 13, 12, 8, 4], [1, 14, 13, 6, 2], [0, 20, 8, 10, 12], [1, 21, 9, 8, 10], [2, 22, 10, 6, 7], [3, 22, 10, 6, 1], [0, 24, 11, 3, 5], [0, 7, 15, 6, 8], [WD[2], 8, 16, 4, 6], [0, 2, 17, 4, 6], [WD[1], 3, 18, 2, 4], [2, 14, 16, 4, 2], [3, 15, 16, 2, 1]],
    eye: [[0, 1, 13, 7, 7], [WD[2], 2, 14, 5, 5], [0, 7, 14, 14, 4], [1, 8, 15, 12, 2], [2, 8, 15, 12, 1], [0, 20, 12, 5, 8], [2, 21, 13, 3, 6], [3, 21, 13, 3, 1], [0, 24, 11, 6, 10], [2, 25, 12, 4, 8], [3, 25, 12, 4, 1], ['#8ae0ea', 28, 13, 1, 6], [0, 11, 18, 4, 7], [WD[2], 12, 19, 2, 5], [0, 3, 19, 4, 5], [3, 12, 14, 2, 1]],
    shovel: [[0, 11, 1, 10, 4], [WD[2], 12, 2, 8, 2], [0, 14, 4, 4, 17], [WD[2], 15, 4, 2, 17], [WD[3], 15, 4, 1, 17], [0, 12, 20, 8, 3], [2, 13, 21, 6, 1], [0, 8, 22, 16, 9], [2, 9, 23, 14, 7], [3, 9, 23, 14, 1], [3, 9, 23, 2, 6], [1, 20, 24, 3, 6], [1, 10, 29, 12, 1], [0, 11, 31, 10, 1]],
    lantern: [[0, 13, 1, 6, 4], ['#14100c', 14, 2, 4, 2], [0, 10, 5, 12, 4], [2, 11, 6, 10, 2], [3, 11, 6, 10, 1], [0, 9, 9, 14, 15], ['#ffe08a', 11, 10, 10, 12], ['#fff3b0', 13, 11, 4, 5], [1, 11, 10, 1, 12], [1, 20, 10, 1, 12], [2, 15, 10, 2, 12], [0, 8, 24, 16, 4], [2, 9, 25, 14, 2], [3, 9, 25, 14, 1], [0, 10, 28, 3, 2], [0, 19, 28, 3, 2]],
    spyglass: [[0, 1, 11, 6, 10], [2, 2, 12, 4, 8], [3, 2, 12, 4, 1], ['#8ae0ea', 2, 13, 2, 6], [0, 6, 12, 10, 8], [1, 7, 13, 8, 6], [2, 7, 13, 8, 2], [3, 7, 13, 8, 1], [0, 15, 13, 9, 6], [1, 16, 14, 7, 4], [2, 16, 14, 7, 2], [0, 23, 14, 8, 4], [2, 24, 15, 6, 2], [3, 24, 15, 6, 1], [WD[2], 8, 18, 6, 2], [2, 15, 13, 1, 6], [2, 6, 12, 1, 8]],
    compass: [[0, 6, 4, 20, 24], [2, 7, 5, 18, 22], [3, 8, 5, 16, 2], [1, 7, 24, 18, 3], [0, 9, 8, 14, 15], ['#fdf6e3', 10, 9, 12, 13], ['#e8dcc0', 10, 18, 12, 4], ['#b3302e', 15, 10, 2, 6], ['#1d6f8b', 15, 16, 2, 5], [0, 15, 14, 2, 2], [3, 14, 3, 4, 3], [0, 13, 1, 6, 3], [2, 14, 2, 4, 1], [0, 10, 14, 1, 1], [0, 21, 14, 1, 1]],
    tankard: [[0, 6, 6, 16, 3], ['#fdf6e3', 7, 4, 14, 4], ['#fff', 7, 4, 14, 1], [0, 6, 9, 16, 20], [2, 7, 10, 14, 18], [3, 7, 10, 3, 18], [1, 18, 10, 3, 18], [0, 6, 14, 16, 1], [0, 6, 22, 16, 1], [1, 7, 15, 14, 1], [1, 7, 23, 14, 1], [0, 21, 11, 7, 3], [0, 25, 11, 3, 12], [0, 21, 21, 7, 3], [2, 22, 12, 3, 1], [2, 26, 12, 1, 10]],
    bucket: [[0, 8, 3, 16, 3], [0, 7, 4, 3, 5], [0, 22, 4, 3, 5], [WD[2], 9, 4, 14, 1], [0, 6, 8, 20, 22], [2, 7, 9, 18, 20], [3, 7, 9, 3, 20], [1, 22, 9, 3, 20], [0, 6, 13, 20, 2], [3, 7, 13, 18, 1], [0, 6, 24, 20, 2], [3, 7, 24, 18, 1], [0, 7, 9, 18, 1], ['#2fa4b8', 8, 10, 16, 2], [1, 12, 9, 1, 20], [1, 17, 9, 1, 20]],
    rod: [[0, 4, 26, 5, 4], [WD[2], 5, 27, 3, 2], [0, 6, 22, 3, 6], [2, 7, 22, 1, 6], [0, 8, 19, 3, 4], [0, 10, 15, 3, 5], [0, 12, 11, 3, 5], [0, 14, 8, 3, 4], [0, 16, 5, 3, 4], [0, 18, 3, 8, 3], [2, 9, 20, 1, 2], [2, 11, 16, 1, 3], [2, 13, 12, 1, 3], [2, 15, 9, 1, 2], [2, 17, 6, 1, 2], [0, 6, 17, 8, 7], [1, 7, 18, 6, 5], [2, 7, 18, 6, 2], [3, 8, 18, 2, 1], [0, 24, 4, 1, 12], ['#caf0f8', 25, 5, 1, 10], [0, 23, 15, 3, 3], ['#e85d04', 23, 16, 3, 2]],
    concertina: [[0, 2, 7, 6, 18], [2, 3, 8, 4, 16], [3, 3, 8, 4, 1], [0, 24, 7, 6, 18], [2, 25, 8, 4, 16], [3, 25, 8, 4, 1], [0, 7, 9, 18, 14], ['#8a2a2a', 8, 10, 2, 12], ['#b3302e', 10, 10, 2, 12], ['#8a2a2a', 12, 10, 2, 12], ['#b3302e', 14, 10, 2, 12], ['#8a2a2a', 16, 10, 2, 12], ['#b3302e', 18, 10, 2, 12], ['#8a2a2a', 20, 10, 2, 12], ['#b3302e', 22, 10, 2, 12], [1, 3, 11, 3, 2], [1, 3, 15, 3, 2], [1, 3, 19, 3, 2], [3, 26, 11, 2, 2], [3, 26, 15, 2, 2], [3, 26, 19, 2, 2], [2, 2, 7, 6, 1]],
    hurdy: [[0, 2, 9, 10, 15], [2, 3, 10, 8, 13], [3, 3, 10, 8, 1], [0, 9, 12, 12, 13], [2, 10, 13, 10, 11], [3, 10, 13, 10, 1], [0, 8, 11, 5, 2], [0, 20, 10, 8, 5], [2, 21, 11, 6, 3], [1, 26, 13, 4, 6], [0, 27, 16, 4, 4], [WD[3], 28, 17, 2, 2], [0, 14, 7, 3, 7], [3, 15, 7, 1, 6], [0, 6, 14, 6, 2], [3, 7, 14, 1, 1], [3, 9, 14, 1, 1], [1, 6, 18, 8, 1], [1, 6, 20, 8, 1]],
    drum: [[0, 4, 7, 24, 5], [3, 5, 8, 22, 3], ['#fdf6e3', 5, 8, 22, 2], [0, 4, 11, 24, 16], [2, 5, 12, 22, 14], [3, 5, 12, 3, 14], [1, 24, 12, 3, 14], [0, 4, 25, 24, 3], [3, 5, 8, 22, 1], ['#e8dcc0', 8, 12, 2, 13], ['#c9b99a', 12, 12, 2, 13], ['#e8dcc0', 16, 12, 2, 13], ['#c9b99a', 20, 12, 2, 13], [WD[1], 8, 14, 16, 1], [WD[1], 10, 18, 12, 1], [0, 22, 2, 1, 7], [WD[3], 21, 1, 3, 2], [0, 10, 2, 1, 7], [WD[3], 9, 1, 3, 2]],
    banjo: [[0, 6, 14, 16, 16], [2, 7, 15, 14, 14], [3, 7, 15, 14, 1], ['#fdf6e3', 9, 17, 10, 10], ['#e8dcc0', 9, 22, 10, 5], [3, 9, 17, 10, 1], [0, 20, 17, 11, 4], [WD[2], 21, 18, 9, 2], [WD[3], 21, 18, 9, 1], [0, 29, 14, 3, 6], [3, 29, 15, 2, 2], ['#caf0f8', 14, 5, 1, 12], [0, 12, 26, 8, 3], ['#14100c', 12, 21, 6, 1]]
  };
  function seg(ctx, x0, y0, x1, y1, th, col, sc, ox, oy) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (var i = 0; i <= n; i++) { var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; ctx.fillStyle = col; ctx.fillRect(Math.round(ox + (x - th / 2) * sc), Math.round(oy + (y - th / 2) * sc), Math.max(1, Math.round(th * sc)), Math.max(1, Math.round(th * sc))); }
  }
  function drawCutlass(ctx, x, y, sc, k) {
    var pts = [[7, 23], [12, 18], [17, 12.5], [21, 8], [24.5, 5.5], [27.5, 5]];
    for (var i = 0; i < pts.length - 1; i++) seg(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 5, k[0], sc, x, y);
    for (var j = 0; j < pts.length - 1; j++) seg(ctx, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1], 3, k[2], sc, x, y);
    for (var m = 0; m < pts.length - 1; m++) seg(ctx, pts[m][0] + 0.2, pts[m][1] - 0.9, pts[m + 1][0] + 0.2, pts[m + 1][1] - 0.9, 1, k[3], sc, x, y);
    for (var q = 0; q < pts.length - 1; q++) seg(ctx, pts[q][0] - 0.4, pts[q][1] + 1.1, pts[q + 1][0] - 0.4, pts[q + 1][1] + 1.1, 1, k[1], sc, x, y);
    /* basket guard, grip, pommel */
    seg(ctx, 4.5, 20.5, 10, 26.5, 3, k[0], sc, x, y); seg(ctx, 5, 21, 9.5, 26, 1, k[3], sc, x, y);
    seg(ctx, 4, 28, 7, 24.5, 4, '#14100c', sc, x, y); seg(ctx, 4, 28, 7, 24.5, 2, WD[2], sc, x, y);
    ctx.fillStyle = '#14100c'; ctx.fillRect(Math.round(x + 0.5 * sc), Math.round(y + 27 * sc), Math.round(4 * sc), Math.round(4 * sc)); ctx.fillStyle = k[2]; ctx.fillRect(Math.round(x + 1.5 * sc), Math.round(y + 28 * sc), Math.round(2 * sc), Math.round(2 * sc));
  }
  function drawSpr(ctx, key, x, y, sc, ramp, flip) {
    if (key === 'cutlass') { drawCutlass(ctx, x, y, sc, ramp); return; }
    var L = SPR[key]; if (!L) return;
    L.forEach(function (r) {
      ctx.fillStyle = typeof r[0] === 'number' ? ramp[r[0]] : r[0];
      var rx = flip ? 32 - r[1] - r[3] : r[1];
      ctx.fillRect(Math.round(x + rx * sc), Math.round(y + r[2] * sc), Math.max(1, Math.round(r[3] * sc)), Math.max(1, Math.round(r[4] * sc)));
    });
  }

  /* ------------------------------------------------------------ worn gear drawn over the 32x40 pirate sprite */
  function gearOf(eq) { var t = TW().eq; return eq || t; }
  function gear(ctx, x, y, dir, frame, eq) {
    var e = gearOf(eq); x = Math.round(x); y = Math.round(y);
    var side = dir === 'left' || dir === 'right', fx = dir === 'left';
    function r(c, a, b, w, h) { var xx = fx ? 31 - a - w + 1 : a; ctx.fillStyle = c; ctx.fillRect(x + xx, y + b, w, h); }
    var step = frame === 1 || frame === 3 ? 1 : 0;
    if (e.belt) { var b = skinOf(WSK, e.belt).c; r(b[0], side ? 11 : 9, 21, side ? 11 : 14, 3); r(b[2], side ? 12 : 10, 22, side ? 9 : 12, 1); if (!side && dir === 'down') { r(b[0], 14, 21, 4, 3); r(b[3], 15, 22, 2, 1); } }
    if (e.boots) { var k = skinOf(WSK, e.boots).c; if (side) { r(k[0], 12, 32 + step, 9, 5 - step); r(k[2], 13, 33 + step, 7, 3 - step); r(k[3], 13, 33 + step, 7, 1); } else { r(k[0], 10, 32, 5, 5); r(k[2], 11, 33, 3, 3); r(k[3], 11, 33, 3, 1); r(k[0], 17, 32, 5, 5); r(k[2], 18, 33, 3, 3); r(k[3], 18, 33, 3, 1); } }
    if (e.gloves) { var q = skinOf(WSK, e.gloves).c; if (side) { r(q[0], 20, 24, 5, 5); r(q[2], 21, 25, 3, 3); r(q[3], 21, 25, 3, 1); } else { r(q[0], 5, 24, 5, 5); r(q[2], 6, 25, 3, 3); r(q[3], 6, 25, 3, 1); r(q[0], 22, 24, 5, 5); r(q[2], 23, 25, 3, 3); r(q[3], 23, 25, 3, 1); } }
    if (e.hook) { var h = skinOf(TSK, e.hook).c; var hx = side ? 22 : 23; r(h[0], hx, 24, 5, 3); r(h[2], hx + 1, 25, 3, 1); r(h[0], hx + 3, 26, 3, 5); r(h[3], hx + 4, 27, 1, 3); r(h[0], hx + 1, 30, 4, 2); r(h[2], hx + 2, 30, 2, 1); }
    if (e.peg) { var pg = skinOf(TSK, e.peg).c; var px = side ? 12 : 17; r(pg[0], px, 27, 5, 11); r(pg[2], px + 1, 28, 3, 9); r(pg[3], px + 1, 28, 1, 9); r(pg[0], px - 1, 36, 7, 2); r(pg[1], px, 37, 5, 1); }
  }
  function skinCol(slot) { var id = TW().eq[slot]; return id ? skinOf(TSK, id).c : null; }

  /* ------------------------------------------------------------ catalogue */
  function mk(o) { return o; }
  var STORES = {};
  function cosItem(id, pv) {
    var it = Cosmetics.find(id); if (!it) return null;
    var req = gateFor(it.price, it['class'] || it.klass || (it.slot === 'klass' ? it.val : ''));
    return { id: id, name: it.name, price: it.price, desc: it.desc, pv: pv || {}, req: req, ref: it,
      has: function () { return Cosmetics.owned(it) || (it.price === 0 && !it.earn && !it.legend); }, worn: function () { return Cosmetics.equipped(it); },
      buy: function () { return Cosmetics.buy(id); },
      equip: function () { if (!Cosmetics.equip(id)) return false; if (it.slot === 'upgrade') return; return true; }, up: it.slot === 'upgrade' };
  }
  /* v167 themed-set parts keep the legacy `pv.ship` preview flag and add their own raster layer key */
  function newShipItem(id) {
    var it = Cosmetics.find(id); if (!it) return null;
    var pv = { ship: 1 };
    if (it.slot === 'shipset') pv.shipSet = it.val;
    else if (Cosmetics.PART_FIELD && Cosmetics.PART_FIELD[it.slot]) pv[Cosmetics.PART_FIELD[it.slot]] = it.val;
    return cosItem(id, pv);
  }
  function twItem(id, name, price, slot, val, desc, pv) {
    var req = gateFor(price);
    return { id: id, name: name, price: price, desc: desc, pv: pv || {}, slot: slot, req: req,
      has: function () { return price === 0 || !!TW().owned[id]; }, worn: function () { return TW().eq[slot] === val; },
      buy: function () { if (lockedBy(req)) return { ok: false, msg: 'NEEDS ' + gateLabel(req) }; if (!Crew.spendPersonal(price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' }; TW().owned[id] = 1; this.equip(); return { ok: true, msg: name + ' BOUGHT' }; },
      equip: function () { TW().eq[slot] = val; if (slot === 'cannon' || slot === 'capstan' || slot === 'wheel') rebake(); Extras.save(); return true; } };
  }
  function rebake() { try { Art.bakeSloop(Cosmetics.cos().ship.livery, Cosmetics.shipSpec()); } catch (e) { } if (window.Game) Game.save(); }
  function setItem(s) {
    var comp = ['hull_' + s.hull];
    function has() { return !!Cosmetics.cos().owned['set:' + s.id] || (Cosmetics.cos().owned['hull_' + s.hull] && TW().owned[s.id]); }
    var req = gateFor(s.price, s['class'] || s.klass);
    return { id: s.id, name: s.name, price: s.price, desc: s.desc, pv: { set: s }, req: req,
      has: has,
      worn: function () { var c = Cosmetics.cos().ship, e = TW().eq; return String(c.livery) === String(s.hull) && c.emblem === s.emblem && c.figurehead === s.figurehead && c.lantern === s.lantern && (c.motif || 'none') === (s.motif || 'none') && (c.klass || 'sloop') === ((s['class'] || s.klass) || 'sloop') && e.cannon === s.cannon && e.capstan === s.capstan && e.wheel === s.wheel && (!s.hat || Cosmetics.cos().pirate.hat === s.hat); },
      buy: function () { if (lockedBy(req)) return { ok: false, msg: 'NEEDS ' + gateLabel(req) }; if (!Crew.spendPersonal(s.price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' }; Cosmetics.cos().owned['hull_' + s.hull] = 1; TW().owned[s.id] = 1; this.equip(); return { ok: true, msg: s.name + ' FITTED' }; },
      equip: function () { var c = Cosmetics.cos(); c.ship.livery = s.hull; c.ship.emblem = s.emblem; c.ship.figurehead = s.figurehead; c.ship.lantern = s.lantern; c.ship.motif = s.motif || 'none'; var me = Crew.S.me.ship; me.livery = s.hull; me.emblem = s.emblem; me.figurehead = s.figurehead; me.lantern = s.lantern; me.motif = c.ship.motif;
        /* a classic set clears any equipped themed raster slots so its own parts show */
        c.ship.hullSet = ''; c.ship.sailSet = ''; c.ship.figSet = ''; c.ship.wheelSet = ''; c.ship.capSet = ''; c.ship.cannonSet = ''; c.ship.crest = '';
        me.hullSet = ''; me.sailSet = ''; me.figSet = ''; me.wheelSet = ''; me.capSet = ''; me.cannonSet = ''; me.crest = '';
        c.ship.klass = s['class'] || s.klass || 'sloop'; me.klass = c.ship.klass; var e = TW().eq; e.cannon = s.cannon; e.capstan = s.capstan; e.wheel = s.wheel;
        /* the set ships with its own sail crest, figurehead, motif and matching hat */
        if (window.Cosmetics) {
          ['em_' + s.emblem, 'fg_' + s.figurehead].forEach(function (id) { var it = Cosmetics.find(id); if (it) Cosmetics.cos().owned[it.id] = 1; });
          if (s.motif && s.motif !== 'none') { var mi = Cosmetics.find('mo_' + s.motif); if (mi) Cosmetics.cos().owned[mi.id] = 1; }
          if (s.hat) { var hi = Cosmetics.find('ha_' + s.hat); if (hi) { Cosmetics.cos().owned[hi.id] = 1; Cosmetics.equip(hi.id); } }
        }
        Crew.save(); Extras.save(); rebake(); return true; } };
  }
  function ids(list) { return list.filter(Boolean); }

  function build() {
    var X = window.Catalog || {};
    /* ---- Shipwright: v167 shelves expose the 18 themed raster sets first, then classic stock ---- */
    var ship = [];
    var SP = X.shipParts || {};
    function newItems(list) { return ids((list || []).map(newShipItem)); }
    ship.push({ id: 'hull', name: 'HULLS', items: newItems(SP.hullset).concat(ids(['hull_0', 'hull_1', 'hull_2', 'hull_3', 'hull_4', 'hull_6', 'hull_7', 'hull_8', 'hull_9'].concat(X.hulls || []).map(function (i) { var it = cosItem(i, { ship: 1 }); if (it) it.pv.hull = parseInt(Cosmetics.find(i).val, 10); return it; }))) });
    ship.push({ id: 'sail', name: 'SAILS', items: newItems(SP.sailset).concat(ids(['em_none', 'em_skull', 'em_cutlass', 'em_kraken', 'em_sun'].concat(X.emblems || []).map(function (i) { var it = cosItem(i, { ship: 1 }); it.pv.emblem = Cosmetics.find(i).val; return it; }))) });
    ship.push({ id: 'fig', name: 'FIGUREHEADS', items: newItems(SP.figset).concat(ids(['fg_none', 'fg_mermaid', 'fg_dragon', 'fg_skull'].concat(X.figs || []).map(function (i) { var it = cosItem(i, { ship: 1 }); it.pv.figurehead = Cosmetics.find(i).val; return it; }))) });
    var whN = { oak: ['OAK WHEEL', 0], brass: ['BRASS WHEEL', 500], bone: ['BONE WHEEL', 650], obsidian: ['OBSIDIAN WHEEL', 850], ghost: ['GHOST WHEEL', 900], ember: ['EMBER WHEEL', 800], gilded: ['GILDED WHEEL', 1100] };
    var gk; for (gk in (X.wheels || {})) whN[gk] = X.wheels[gk];
    ship.push({ id: 'whl', name: 'WHEEL', items: newItems(SP.wheelset).concat(Object.keys(whN).map(function (k) { return twItem('wh_' + k, whN[k][0], whN[k][1], 'wheel', k, 'THE HELM WHEEL AT THE STERN.', { ship: 1, wheel: k }); })) });
    var capN = { oak: ['OAK CAPSTAN', 0], iron: ['IRON CAPSTAN', 400], brass: ['BRASS CAPSTAN', 600], bone: ['BONE CAPSTAN', 700], ghost: ['GHOST CAPSTAN', 900], ember: ['EMBER CAPSTAN', 800] };
    for (gk in (X.caps || {})) capN[gk] = X.caps[gk];
    ship.push({ id: 'cap', name: 'CAPSTAN', items: newItems(SP.capset).concat(Object.keys(capN).map(function (k) { return twItem('cp_' + k, capN[k][0], capN[k][1], 'capstan', k, 'THE ANCHOR WINCH ON THE AFT DECK.', { ship: 1, capstan: k }); })) });
    var gunN = { iron: ['IRON GUNS', 0], brass: ['BRASS GUNS', 700], coral: ['CORAL GUNS', 800], obsidian: ['OBSIDIAN GUNS', 1100], ghost: ['GHOST GUNS', 1300], ember: ['EMBER GUNS', 1000], gilded: ['GILDED GUNS', 1500] };
    for (gk in (X.guns || {})) gunN[gk] = X.guns[gk];
    ship.push({ id: 'gun', name: 'CANNONS', items: newItems(SP.cannonset).concat(Object.keys(gunN).map(function (k) { return twItem('cn_' + k, gunN[k][0], gunN[k][1], 'cannon', k, 'THE LOOK OF EVERY GUN ON YOUR DECK.', { ship: 1, cannon: k }); })) });
    ship.push({ id: 'set', name: 'FULL SETS', items: newItems(X.shipSets).concat(SETS.map(setItem)) });
    ship.push({ id: 'motif', name: 'MOTIFS', items: ids(Cosmetics.ITEMS.filter(function (it) { return it.slot === 'motif'; }).map(function (it) { return cosItem(it.id, { ship: 1 }); })) });
    ship.push({ id: 'glow', name: 'LIGHTS', items: ids(['ln_warm', 'ln_ghost', 'ln_ember'].concat(X.lights || []).map(function (i) { var it = cosItem(i, { ship: 1 }); it.pv.lantern = Cosmetics.find(i).val; return it; })) });
    ship.push({ id: 'class', name: 'CLASS', items: ids(['klass_sloop', 'klass_brigantine', 'klass_galleon'].map(function (i) { return cosItem(i, { ship: 1 }); })) });
    ship.push({ id: 'up', name: 'UPGRADE', items: ids(['up_sails', 'up_hull', 'up_cannon'].map(function (i) { return cosItem(i, { ship: 1 }); })).concat([
      { id: 'rep_hull', name: 'REPAIR HULL', price: 120, desc: 'PLUG THE SHOAL SCRAPES AND PATCH THE PLANKING.', pv: { ship: 1 }, req: 0,
        has: function () { return !(window.Game && Game.g && Game.g.hullWear); },
        worn: function () { return false; },
        buy: function () { if (!Crew.spendPersonal(120)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' }; if (window.Game) Game.g.hullWear = 0; return { ok: true, msg: 'HULL PATCHED' }; },
        equip: function () { return true; } }]) });
    /* name your ship: the same row shape as the other shipwright stock, opened as a text screen */
    ship.push({ id: 'name', name: 'NAME', items: [{
      id: 'ship_name', name: 'NAME YOUR SHIP', price: 0, desc: 'CARVE A NAME INTO THE STERN BOARD. THE FIRST NAME IS FREE, A RENAME COSTS 500 G.', pv: { ship: 1 }, req: 0,
      has: function () { return false; },
      worn: function () { return false; },
      buy: function () { if (window.ShipName) ShipName.open(); return { ok: true, msg: '' }; },
      equip: function () { if (window.ShipName) ShipName.open(); return true; }
    }, {
      id: 'ship_crest', name: 'CARVED CREST', price: 0, desc: 'THE CREST THAT FRAMES YOUR NAMEPLATE. EARNED FROM COMMENDATIONS.', pv: { ship: 1 }, req: 0,
      has: function () { return true; },
      worn: function () { return true; },
      buy: function () { return { ok: true, msg: 'CREST: ' + (window.ShipName ? ShipName.crest().name.toUpperCase() : 'CARVED OAK') }; },
      equip: function () { return true; }
    }] });
    STORES.ship = { title: 'THE SHIPWRIGHT', sub: 'PIER DOCKYARD', tabs: ship };

    /* ---- Weaponsmith ---- */
    var wp = [];
    /* firearms loadout: always available; equipped gun persists in town.eq.gun (old saves default to flintlock) */
    var gunDefs = (window.Dungeon && Dungeon.guns) ? Dungeon.guns() : [
      { id: 'flintlock', name: 'FLINTLOCK', num: 1, slot: 'w_flint', desc: 'BALANCED SIDEARM - SNAPPY RELOAD, CRISP KNOCKBACK' },
      { id: 'eye_of_reach', name: 'EYE OF REACH', num: 2, slot: 'w_eye', desc: 'LONG-RANGE PRECISION - HEAVY BOLT, SLOW RELOAD' },
      { id: 'blunderbuss', name: 'BLUNDERBUSS', num: 3, slot: 'w_blunder', desc: 'CLOSE SCATTER - SIX PELLETS, HEAVY KNOCKBACK, SHORT FALLOFF' }
    ];
    wp.push({ id: 'guns', name: 'GUNS', items: gunDefs.map(function (g) {
      var pwKey = g.id === 'eye_of_reach' ? 'eye' : g.id;
      return { id: 'gun_' + g.id, name: g.name, price: 0, desc: g.desc, pv: { weapon: pwKey, skin: TW().eq[g.slot] || 'sailor' }, slot: 'gun', val: g.id, req: 0,
        has: function () { return true; },
        worn: function () { return (TW().eq.gun || 'flintlock') === g.id; },
        buy: function () { this.equip(); return { ok: true, msg: g.name + ' EQUIPPED' }; },
        equip: function () { TW().eq.gun = g.id; Extras.save(); return true; } };
    }) });
    wp.push({ id: 'cut', name: 'CUTLASS', items: ids(['bl_steel', 'bl_gold', 'bl_flint', 'bl_bone'].concat(WSK.map(function (k) { return 'bl_' + k.id; })).map(function (i) { var it = cosItem(i, { weapon: 'cutlass' }); if (it) { var v = Cosmetics.find(i).val; it.pv.skin = skinOf(WSK, v).id === v ? v : v === 'gold' ? 'gilded' : v === 'bone' ? 'sailor' : 'sovereign'; if (v === 'steel') it.pv.skin = 'sailor'; } return it; })) });
    [['flint', 'FLINTLOCK', 'flintlock', 1.3], ['blunder', 'BLUNDERBUSS', 'blunderbuss', 1.6], ['eye', 'EYE-OF-REACH', 'eye', 1.4]].forEach(function (w) {
      wp.push({ id: w[0], name: w[1], items: WSK.map(function (k) { return twItem('w_' + w[0] + '_' + k.id, k.n + ' ' + w[1], Math.round(k.p * w[3] / 10) * 10, 'w_' + w[0], k.id, 'A ' + k.n + ' FINISH FOR YOUR ' + w[1] + '.', { weapon: w[2], skin: k.id }); }) });
    });
    STORES.weapons = { title: 'THE WEAPONSMITH', sub: 'ARMS AND SKINS', tabs: wp };

    /* ---- Equipment Outfitter ---- */
    function tools(list) { var out = []; list.forEach(function (t) { TSK.forEach(function (k) { out.push(twItem('t_' + t[0] + '_' + k.id, k.n + ' ' + t[1], Math.round(k.p * t[2] / 10) * 10, 't_' + t[0], k.id, 'A ' + k.n + ' FINISH FOR YOUR ' + t[1] + '.', { tool: t[0], skin: k.id })); }); }); return out; }
    STORES.outfit = { title: 'EQUIPMENT OUTFITTER', sub: 'TOOLS AND INSTRUMENTS', tabs: [
      { id: 'dig', name: 'TOOLS', items: tools([['shovel', 'SHOVEL', 1], ['lantern', 'LANTERN', 1.2], ['spyglass', 'SPYGLASS', 1.4], ['compass', 'COMPASS', 1.1]]) },
      { id: 'gal', name: 'GALLEY', items: tools([['tankard', 'TANKARD', 0.8], ['bucket', 'BUCKET', 0.7], ['rod', 'FISHING ROD', 1.2]]) },
      { id: 'ins', name: 'MUSIC', items: tools([['concertina', 'CONCERTINA', 1.6], ['hurdy', 'HURDY-GURDY', 1.6], ['drum', 'DRUM', 1.4], ['banjo', 'BANJO', 1.6]]) }] };

    /* ---- General Clothing ---- */
    function worn(slotName, label, mul) { return WSK.map(function (k) { return twItem('g_' + slotName + '_' + k.id, k.n + ' ' + label, Math.round(k.p * mul / 10) * 10, slotName, k.id, 'A ' + k.n + ' PAIR OF ' + label + '.', { gear: slotName, skin: k.id }); }); }
    function ghs(slotName, label, mul) { return TSK.map(function (k) { return twItem('g_' + slotName + '_' + k.id, k.n + ' ' + label, Math.round((k.p + 200) * mul / 10) * 10, slotName, k.id, 'A ' + k.n + ' ' + label + '. WORN IN THE FIELD.', { gear: slotName, skin: k.id }); }); }
    function cl(slot, vals) { return ids(vals.map(function (i) { var it = cosItem(i, { look: 1 }); if (it) it.pv.slot = Cosmetics.find(i).slot, it.pv.val = Cosmetics.find(i).val; return it; })); }
    STORES.cloth = { title: 'GENERAL CLOTHING', sub: 'OUTFITS AND TRIMMINGS', tabs: [
      { id: 'hat', name: 'HATS', items: cl('hat', ['ha_tricorn', 'ha_bandana', 'ha_plume', 'ha_crown', 'ha_seacap', 'ha_bicorn', 'ha_krakenhat', 'ha_obsidian'].concat(X.hats || [])) },
      { id: 'coat', name: 'COATS', items: cl('coat', ['co_crimson', 'co_emerald', 'co_teal', 'co_char', 'co_ivory', 'co_midnight', 'co_sailor', 'co_admiral', 'co_seadog', 'co_kraken', 'co_ember'].concat(X.coats || [])) },
      { id: 'boot', name: 'BOOTS', items: worn('boots', 'BOOTS', 1) },
      { id: 'glv', name: 'GLOVES', items: worn('gloves', 'GLOVES', 0.7) },
      { id: 'belt', name: 'BELTS', items: worn('belt', 'BELT', 0.6) },
      { id: 'eye', name: 'PATCHES', items: cl('patch', ['pa_black', 'pa_gold', 'pa_brown', 'pa_teal', 'pa_ember', 'pa_spectral']) },
      { id: 'hook', name: 'HOOKS', items: ghs('hook', 'HOOK', 1.2) },
      { id: 'peg', name: 'PEG LEGS', items: ghs('peg', 'PEG LEG', 1.0) }] };

    /* ---- Emporium ---- */
    var sp = [];
    var VP = [0, 100, 200, 350];
    window.Pets.SPECIES.forEach(function (s) { for (var v = 0; v < 4; v++) (function (sp2, vv) { var key = sp2.id + ':' + vv, price = sp2.price + VP[vv]; sp.push({ id: 'pet_' + key, name: sp2.vars[vv] + ' ' + sp2.name, price: price, desc: 'A SHIPMATE THAT RIDES THE BOW AND FOLLOWS YOU ASHORE.', pv: { pet: key }, group: sp2.id,
      has: function () { return !!S().pets.owned[key]; }, worn: function () { return S().pets.active === key; },
      buy: function () { if (!Crew.spendPersonal(price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' }; S().pets.owned[key] = 1; S().pets.active = key; Extras.save(); return { ok: true, msg: sp2.vars[vv] + ' ' + sp2.name + ' JOINS THE CREW' }; },
      equip: function () { S().pets.active = S().pets.active === key ? '' : key; Extras.save(); return true; } }); })(s, v); });
    var pf = [['pf_tri', 'TINY TRICORN', 120, 'pethat', 'tri', 'A PIRATE HAT, MINIATURE.'], ['pf_bic', 'TINY BICORN', 170, 'pethat', 'bic', 'AN ADMIRAL HAT FOR A SMALL ADMIRAL.'], ['pf_coat', 'MINIATURE COAT', 220, 'petcoat', 'navy', 'A NAVY COAT, FOUR TINY BUTTONS.'], ['pf_coatr', 'MINIATURE RED COAT', 220, 'petcoat', 'red', 'A CRIMSON COAT WITH GOLD CUFFS.'],
      ['pf_col', 'ROYAL COLLAR', 340, 'petcollar', 'royal', 'PURPLE VELVET AND A GOLD CLASP.'], ['pf_spec', 'SPECTRAL STYLE', 650, 'petstyle', 'spectral', 'A PALE TEAL GLOW AND DRIFTING SPARKS.'], ['pf_curse', 'CURSED STYLE', 780, 'petstyle', 'cursed', 'RED EYES, VIOLET FLAME, SOUR LOOKS.']];
    var po = pf.map(function (p) { return twItem(p[0], p[1], p[2], p[3], p[4], p[5], { pet: S().pets.active || 'parrot:0', fit: p[3], val: p[4] }); });
    po.unshift({ id: 'pf_none', name: 'STRIP OUTFIT', price: 0, desc: 'REMOVE ALL PET OUTFITS.', pv: { pet: S().pets.active || 'parrot:0' }, has: function () { return true; }, worn: function () { var e = TW().eq; return !e.pethat && !e.petcoat && !e.petcollar && !e.petstyle; }, buy: function () { return { ok: true, msg: '' }; }, equip: function () { var e = TW().eq; delete e.pethat; delete e.petcoat; delete e.petcollar; delete e.petstyle; Extras.save(); return true; } });
    STORES.emporium = { title: 'THE EMPORIUM', sub: 'SHIPBOARD PETS', tabs: [{ id: 'pets', name: 'PETS', items: sp }, { id: 'fit', name: 'OUTFITS', items: po }] };
    if (X.extend) X.extend(STORES, twItem);
  }

  /* ------------------------------------------------------------ live preview */
  var PV = { key: '', c: null };
  function sloopPreview(ov) {
    var real = Cosmetics.shipSpec(), cos = Cosmetics.cos(), spec = {};
    for (var k in real) spec[k] = real[k];
    var liv = cos.ship.livery;
    if (ov.set) { var s = ov.set; liv = s.hull; spec.emblem = s.emblem; spec.figurehead = s.figurehead; spec.lantern = s.lantern; spec.motif = s.motif || 'none'; spec.cannon = s.cannon; spec.capstan = s.capstan; spec.wheel = s.wheel; spec.klass = s['class'] || s.klass || 'sloop'; }
    if (ov.hull !== undefined) liv = ov.hull;
    ['emblem', 'figurehead', 'lantern', 'motif', 'cannon', 'capstan', 'wheel'].forEach(function (p) { if (ov[p]) spec[p] = ov[p]; });
    var key = liv + JSON.stringify(spec);
    if (PV.key === key) return PV.c;
    try {
      Art.bakeSloop(liv, spec);
      var src = Art.sloop.sets[0][2], c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
      Art.bakeSloop(cos.ship.livery, real); PV = { key: key, c: c };
    } catch (e) { try { Art.bakeSloop(cos.ship.livery, real); } catch (e2) { } }
    return PV.c;
  }
  /* merge a previewed item over the live cosmetics into one full ship spec for the 3/4 raster renderer */
  function shipPreviewSpec(ov) {
    ov = ov || {};
    var real = Cosmetics.shipSpec(), cos = Cosmetics.cos(), spec = {};
    for (var k in real) spec[k] = real[k];
    var liv = cos.ship.livery;
    if (ov.shipSet) {
      ['hullSet', 'sailSet', 'figSet', 'wheelSet', 'capSet', 'cannonSet'].forEach(function (sk) { spec[sk] = ov.shipSet; });
      spec.crest = ov.shipSet;
    }
    if (ov.set) {
      var s = ov.set; liv = s.hull; spec.emblem = s.emblem; spec.figurehead = s.figurehead; spec.lantern = s.lantern; spec.motif = s.motif || 'none'; spec.cannon = s.cannon; spec.capstan = s.capstan; spec.wheel = s.wheel; spec.klass = s['class'] || s.klass || 'sloop';
      spec.hullSet = ''; spec.sailSet = ''; spec.figSet = ''; spec.wheelSet = ''; spec.capSet = ''; spec.cannonSet = ''; spec.crest = '';
    }
    if (ov.hull !== undefined) liv = ov.hull;
    ['hullSet', 'sailSet', 'figSet', 'wheelSet', 'capSet', 'cannonSet', 'crest', 'emblem', 'figurehead', 'lantern', 'motif', 'cannon', 'capstan', 'wheel', 'klass'].forEach(function (p) { if (ov[p] !== undefined) spec[p] = ov[p]; });
    spec.livery = liv;
    return spec;
  }
  /* keepers who have a painted GBA bust answer from behind the counter */
  var SHOP_KEEPER = {
    ship: { key: 'larinna', talk: function () { if (window.Portraits && Portraits.talkLarinna) Portraits.talkLarinna(); } },
    outfit: { key: 'vance', talk: function () { if (window.Portraits && Portraits.talkVance) Portraits.talkVance(); } },
    emporium: { key: 'humphrey', talk: function () { if (window.Portraits && Portraits.talkGuild) Portraits.talkGuild('hoarders'); } }
  };
  function drawPreview(ctx, it, x, y, w, h, t) {
    Art.panel(ctx, x, y, w, h, 'dark');
    var pv = it.pv || {}, cx = x + w / 2;
    if (pv.ship) {
      /* the 3-layer 3/4 ship moored at the pier (furled sails) or showing off a fitted sail/emblem (billowing) */
      R(ctx, x + 4, y + 18, w - 8, h - 40, '#0e3a5a'); for (var i = 0; i < 9; i++) R(ctx, x + 6 + (i * 13 + Math.floor(t * 8)) % (w - 16), y + 28 + (i * 9) % (h - 60), 7, 1, '#2f6a8a');
      R(ctx, x + 4, y + h - 40, w - 8, 12, '#4a2f1b'); for (var pi = 0; pi < w - 8; pi += 9) R(ctx, x + 4 + pi, y + h - 40, 1, 12, '#1b110c'); R(ctx, x + 4, y + h - 40, w - 8, 1, '#b27a3c');
      var bobP = Math.round(Math.sin(t * 2) * 1), drewPv = false;
      if (window.ShipRaster) {
        var showSail = !!(pv.set || pv.shipSet || pv.sailSet || pv.emblem || pv.figurehead || pv.motif);
        var pvSpec = shipPreviewSpec(pv);
        var pvSc = Math.min((w - 6) / 192, (h - 16) / 150, 0.62);
        var pvY = Math.round(y + h - 46 + bobP);
        ShipRaster.water(ctx, pvSpec, Math.round(cx), pvY, pvSc, { flip: false, wake: showSail ? 0.5 : 0 });
        drewPv = ShipRaster.draw(ctx, pvSpec, Math.round(cx), pvY, pvSc, {
          mode: showSail ? 'sail' : 'moored', frame: ShipRaster.frame(t * 1.3),
          crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal() : null
        });
      }
      if (!drewPv) { var c = sloopPreview(pv); if (c) { var sc = Math.min((w - 8) / c.width, 0.92); ctx.drawImage(c, Math.round(cx - c.width * sc / 2), Math.round(y + 26 + bobP), Math.round(c.width * sc), Math.round(c.height * sc)); } }
      T(ctx, 'MOORED AT THE PIER', cx, y + 6, 'teal', 'center');
    } else if (pv.weapon) { R(ctx, x + 6, y + 18, w - 12, 80, '#14202a'); for (var j = 0; j < 4; j++) R(ctx, x + 6, y + 18 + j * 20, w - 12, 1, '#1f3040'); drawSpr(ctx, pv.weapon === 'cutlass' ? 'cutlass' : pv.weapon, cx - 48, y + 22, 3, skinOf(WSK, pv.skin).c); T(ctx, 'ON THE RACK', cx, y + 6, 'teal', 'center'); }
    else if (pv.tool) { R(ctx, x + 6, y + 18, w - 12, 80, '#1d1a14'); drawSpr(ctx, pv.tool === 'lantern' ? 'lantern' : pv.tool, cx - 48, y + 22, 3, skinOf(TSK, pv.skin).c); if (pv.tool === 'lantern') { ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 6); R(ctx, cx - 40, y + 26, 80, 70, '#ffb23a'); ctx.globalAlpha = 1; } T(ctx, 'ON THE COUNTER', cx, y + 6, 'teal', 'center'); }
    else if (pv.gear || pv.look) {
      R(ctx, x + 6, y + 18, w - 12, 100, '#2a1a1a'); R(ctx, x + 6, y + 112, w - 12, 8, '#4a2f1b');
      var look = { coat: Cosmetics.cos().pirate.coat, hat: Cosmetics.cos().pirate.hat, patch: Cosmetics.cos().pirate.patch, blade: Cosmetics.cos().pirate.blade };
      var eq = {}; for (var q in TW().eq) eq[q] = TW().eq[q];
      if (pv.look) look[pv.slot] = pv.val;
      if (pv.gear) eq[pv.gear] = pv.skin;
      var sets = Cosmetics.artFor(look) || Art.pirate, fr = sets.down && sets.down[0];
      ctx.save(); ctx.translate(Math.round(cx - 42), y + 21); ctx.scale(1.75, 1.75); if (fr) ctx.drawImage(fr, 0, 0, 48, 64); ctx.restore();
      T(ctx, 'TRY IT ON', cx, y + 6, 'teal', 'center');
    } else if (pv.pet) {
      R(ctx, x + 6, y + 18, w - 12, 100, '#241a30'); R(ctx, x + 6, y + 112, w - 12, 8, '#4a2f1b');
      var save = S().pets.active; ctx.save(); ctx.translate(cx, y + 106); ctx.scale(4, 4); window.Pets.draw(ctx, 0, 0, pv.pet, 'dance', t, false); petFx(ctx, 0, 0, 1, pv.pet.split(':')[0], t, 'dance', pv.fit ? (function () { var o = {}; for (var q2 in TW().eq) o[q2] = TW().eq[q2]; o[pv.fit] = pv.val; return o; })() : null); ctx.restore();
      T(ctx, 'ON THE BOW', cx, y + 6, 'teal', 'center');
    }
  }

  /* ------------------------------------------------------------ pet outfits (called from Pets.draw) */
  var HEAD = { parrot: [4, -17], monkey: [3, -18], cat: [9, -15], dog: [9, -16], fox: [10, -18] };
  function petFx(ctx, X, Y, f, sp, t, state, eqo) {
    var e = eqo || TW().eq; if (!e.pethat && !e.petcoat && !e.petcollar && !e.petstyle) return;
    var hd = HEAD[sp] || [1, -17], hx = X + f * hd[0], hy = Y + hd[1];
    function r(a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(X + (f > 0 ? a : -a - w), Y + b, w, h); }
    if (e.petstyle === 'spectral') { ctx.globalAlpha = 0.28; r(-8, -20, 17, 21, '#7ad7d7'); ctx.globalAlpha = 1; for (var i = 0; i < 3; i++) r(-7 + ((i * 7 + Math.floor(t * 6)) % 15), -22 - ((i * 5 + Math.floor(t * 9)) % 5), 1, 1, '#e8ffff'); }
    if (e.petstyle === 'cursed') { ctx.globalAlpha = 0.32; r(-8, -20, 17, 21, '#7a46b0'); ctx.globalAlpha = 1; for (var j = 0; j < 3; j++) r(-6 + ((j * 6 + Math.floor(t * 7)) % 13), -22 - ((j * 4 + Math.floor(t * 8)) % 6), 1, 2, j & 1 ? '#8aff6a' : '#b88ae6'); r(2, hd[1] + 3, 1, 1, '#ff3a3a'); r(4, hd[1] + 3, 1, 1, '#ff3a3a'); }
    if (e.petstyle === 'radmut') { for (var rm = 0; rm < 4; rm++) r(-7 + ((rm * 5 + Math.floor(t * 5)) % 14), -21 - ((rm * 3 + Math.floor(t * 8)) % 6), 1, 1, rm & 1 ? '#7dff5a' : '#d6ff4a'); r(-6, -3, 12, 1, '#2f7a1a'); r(2, hd[1] + 3, 1, 1, '#7dff5a'); r(4, hd[1] + 3, 1, 1, '#7dff5a'); r(-4, -10, 9, 3, '#14100c'); r(-3, -9, 7, 1, '#f9c61a'); r(-1, -9, 3, 1, '#14100c'); }
    if (e.petcoat === 'cask') { r(-5, -12, 11, 8, '#14100c'); r(-4, -11, 9, 6, '#5a3a1c'); r(-4, -11, 9, 1, '#b87333'); r(-4, -8, 9, 1, '#2a1a10'); r(-4, -6, 9, 1, '#b87333'); r(-1, -12, 3, 1, '#f0c070'); r(5, -9, 2, 3, '#b87333'); }
    if (e.petcoat && e.petcoat !== 'cask') { var cc = e.petcoat === 'red' ? ['#14100c', '#b3302e', '#e0594a'] : ['#14100c', '#2a4a8a', '#4a7ac0']; r(-4, -10, 9, 7, cc[0]); r(-3, -9, 7, 5, cc[1]); r(-3, -9, 7, 1, cc[2]); r(0, -9, 1, 5, '#f9c74f'); }
    if (e.petcollar) { r(-3, -9, 7, 2, '#14100c'); r(-2, -9, 5, 1, '#7a46b0'); r(0, -8, 1, 1, '#f9c74f'); }
    if (e.pethat === 'tri') { r(hd[0] - 3, hd[1] - 3, 7, 3, '#14100c'); r(hd[0] - 2, hd[1] - 2, 5, 1, '#1b263b'); r(hd[0] - 4, hd[1] - 1, 9, 1, '#14100c'); r(hd[0], hd[1] - 2, 1, 1, '#f9c74f'); }
    if (e.pethat === 'bic') { r(hd[0] - 4, hd[1] - 3, 9, 3, '#14100c'); r(hd[0] - 3, hd[1] - 2, 7, 2, '#0e1a30'); r(hd[0] - 3, hd[1] - 2, 7, 1, '#f9c74f'); r(hd[0] - 5, hd[1] - 4, 2, 2, '#14100c'); r(hd[0] + 4, hd[1] - 4, 2, 2, '#14100c'); }
  }

  /* ------------------------------------------------------------ shop screen */
  var SH = { store: 'weapons', tab: 0, sel: 0, scroll: 0, msg: '', msgT: 0, t: 0 };
  var SHOP = { overWorld: true };
  SHOP.frame = function () { var st = STORES[SH.store]; return { title: st ? st.title : 'OUTPOST COUNTER', head: 'OUTPOST COUNTER', hint: 'TAP A ROW. A TO BUY', top: 200 }; };
  SHOP.open = function (o) { if (!STORES.ship) build(); SH.store = o && o.store || 'weapons'; SH.tab = 0; SH.sel = 0; SH.scroll = 0; SH.msg = ''; };
  SHOP.close = function () { PV = { key: '', c: null }; rebake(); };
  SHOP.update = function (dt) { SH.t += dt; if (SH.msgT > 0) SH.msgT -= dt; };
  function cur() { var st = STORES[SH.store], tab = st.tabs[SH.tab]; return { st: st, tab: tab, items: tab.items, it: tab.items[clamp(SH.sel, 0, tab.items.length - 1)] }; }
  function act() {
    var c = cur(), it = c.it; if (!it) return;
    if (it.has()) { if (it.up) { toast('ALREADY FITTED', 'teal'); return; } it.equip(); sfx('ui'); say2(it.worn() ? it.name + (SH.store === 'emporium' && it.id.indexOf('pet_') === 0 ? ' RIDES THE BOW' : ' EQUIPPED') : it.name + ' PUT AWAY', 'gold'); }
    else { var r = it.buy(); if (r && r.ok) { sfx('buy'); say2(r.msg, 'gold'); } else { sfx('error'); say2(r ? r.msg : 'NOT AVAILABLE', 'red'); } }
  }
  function say2(m, col) { SH.msg = m; SH.col = col || 'gold'; SH.msgT = 2.2; toast(m, col || 'gold'); }
  SHOP.A = act; SHOP.back = function () { Extras.close(); };
  SHOP.nav = function (d) {
    var c = cur();
    if (d === 'up') SH.sel = clamp(SH.sel - 1, 0, c.items.length - 1); else if (d === 'down') SH.sel = clamp(SH.sel + 1, 0, c.items.length - 1);
    else if (d === 'left') { SH.tab = (SH.tab + c.st.tabs.length - 1) % c.st.tabs.length; SH.sel = 0; SH.scroll = 0; } else if (d === 'right') { SH.tab = (SH.tab + 1) % c.st.tabs.length; SH.sel = 0; SH.scroll = 0; }
    sfx('ui');
  };
  function fitStr(str, maxW) {
    str = String(str || '');
    if (!window.Art || !Art.textWidth) return str;
    if (Art.textWidth(str) <= maxW) return str;
    while (str.length > 3 && Art.textWidth(str) + Art.textWidth('..') > maxW) str = str.slice(0, -1);
    return str + '..';
  }
  function lockOf(m) {
    if (!m || m.has()) return null;
    var ci = m.ref || Cosmetics.find(m.id);
    return (ci && Cosmetics.lockInfo) ? Cosmetics.lockInfo(ci) : null;
  }
  SHOP.draw = function (ctx, g, hot) {
    var c = cur(), st = c.st, items = c.items, it = c.it;
    ctx.fillStyle = 'rgba(4,10,15,.88)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 8, 6, 464, 308, 'wood');
    T(ctx, st.title, 20, 14, 'white', 'left'); T(ctx, st.sub, 20, 24, 'grey', 'left');
    ctx.drawImage(Art.icons.coin, 236, 13); T(ctx, String(gold()) + ' G', 252, 16, 'gold', 'left');
    T(ctx, (SH.sel + 1) + '/' + items.length + ' ITEMS', 462, 24, 'grey', 'right');
    /* flowing multi-row tab bar: every shelf gets a readable brass-keyed plaque */
    var tx = 20, ty = 34, th = 12, tabGap = 2;
    st.tabs.forEach(function (tb, i) {
      var tw = Art.textWidth(tb.name) + 10;
      if (tx + tw > 460 && tx > 20) { tx = 20; ty += th + tabGap; }
      var on = i === SH.tab;
      R(ctx, tx, ty, tw, th, on ? 'rgba(72,202,228,.28)' : 'rgba(8,17,24,.6)'); R(ctx, tx, ty, tw, 1, on ? '#90e0ef' : '#37657a'); R(ctx, tx, ty + th - 1, tw, 1, on ? '#90e0ef' : '#37657a');
      T(ctx, tb.name, tx + tw / 2, ty + 3, on ? 'white' : 'teal', 'center');
      hot.push({ x: tx, y: ty, w: tw, h: th, fn: function () { SH.tab = i; SH.sel = 0; SH.scroll = 0; sfx('ui'); } });
      tx += tw + tabGap;
    });
    var listY = ty + th + 4, step = 22;
    var rows = Math.max(4, Math.min(8, Math.floor((236 - listY) / step)));
    var start = SH.scroll;
    if (SH.sel < start) start = SH.sel; if (SH.sel >= start + rows) start = SH.sel - rows + 1; SH.scroll = start = Math.max(0, start);
    var y = listY;
    for (var i = 0; i < rows; i++) {
      var ix = start + i, m = items[ix]; if (!m) break;
      var sel = ix === SH.sel, own = m.has(), eq = own && m.worn(), lk = lockOf(m);
      R(ctx, 20, y, 300, 20, sel ? '#7a2b1e' : '#1a2430'); if (sel) R(ctx, 21, y + 1, 298, 2, '#a8482c'); R(ctx, 20, y, 300, 1, 'rgba(255,255,255,.06)'); R(ctx, 20, y + 19, 300, 1, sel ? '#f9c74f' : '#3f6f80');
      var tag = eq ? 'WORN' : own ? 'OWN IT' : lk ? lk.tag : m.price > 0 ? m.price + ' G' : (m.earn ? 'EARN IT' : 'MILESTONE');
      var tcol = eq ? 'gold' : own ? 'green' : lk ? 'red' : m.price > 0 ? (gold() >= m.price ? 'gold' : 'red') : 'teal';
      var nw = Math.max(36, 312 - 28 - Art.textWidth(tag) - 6);
      T(ctx, fitStr(m.name, nw), 28, y + 6, eq ? 'gold' : own ? 'grey' : lk ? 'grey' : 'white', 'left');
      T(ctx, tag, 312, y + 6, tcol, 'right');
      (function (ixx) { hot.push({ x: 20, y: y, w: 300, h: 20, fn: function () { if (SH.sel === ixx) act(); else { SH.sel = ixx; sfx('ui'); } } }); })(ix);
      y += step;
    }
    if (items.length > rows) {
      var rb = listY + (rows - 1) * step;
      R(ctx, 324, listY, 12, 18, 'rgba(8,17,24,.8)'); R(ctx, 324, rb, 12, 18, 'rgba(8,17,24,.8)'); T(ctx, 'UP', 330, listY + 5, 'teal', 'center'); T(ctx, 'DN', 330, rb + 5, 'teal', 'center');
      hot.push({ x: 324, y: listY, w: 12, h: 18, fn: function () { SH.sel = clamp(SH.sel - 1, 0, items.length - 1); sfx('ui'); } }); hot.push({ x: 324, y: rb, w: 12, h: 18, fn: function () { SH.sel = clamp(SH.sel + 1, 0, items.length - 1); sfx('ui'); } });
    }
    if (it) {
      var pvH = 128;
      drawPreview(ctx, it, 340, listY, 124, pvH, SH.t);
      T(ctx, it.name, 402, listY + 132, 'gold', 'center');
      T(ctx, it.price ? it.price + ' G' : 'FREE', 402, listY + 142, 'white', 'center');
      var own2 = it.has(), lk2 = lockOf(it);
      var lab = own2 ? (it.up ? 'FITTED' : it.worn() ? 'TAKE OFF' : 'EQUIP') : lk2 ? 'LOCKED' : it.price > 0 ? 'BUY' : (it.earn ? 'EARN IT' : 'EQUIP');
      btn(hot, ctx, 346, listY + 153, 112, 16, lab, act, { color: own2 ? 'green' : lk2 ? 'red' : it.price > 0 ? (gold() >= it.price ? 'gold' : 'red') : 'teal' });
      Art.panel(ctx, 96, 238, 288, 42, 'parch');
      if (lk2) {
        Art.wrap(lk2.msg + ' - ' + lk2.how, 46).slice(0, 3).forEach(function (ln, k) { T(ctx, ln, 240, 243 + k * 11, 'red', 'center', null); });
      } else {
        Art.wrap(it.desc || '', 46).slice(0, 3).forEach(function (ln, k) { T(ctx, ln, 240, 243 + k * 11, 'ink', 'center', null); });
      }
    }
    /* shopkeeper bust beside the counter: Larinna (Shipwright), Vance (Outfitter) and Humphrey (Emporium) */
    var kp = SHOP_KEEPER[SH.store];
    if (kp && window.Portraits) {
      if (Portraits.drawRaster(ctx, kp.key, 22, 236, 56, 58)) hot.push({ x: 18, y: 232, w: 68, h: 70, fn: function () { kp.talk(); } });
    }
    if (SH.msgT > 0) T(ctx, SH.msg, 240, 284, SH.col || 'gold', 'center');
    T(ctx, 'PERSONAL GOLD ONLY   [B] LEAVE SHOP', 240, 298, 'teal', 'center');
    hot.push({ x: 0, y: 0, w: W, h: 6, fn: function () { Extras.close(); } });
  };
  Extras.register('shop', SHOP);

  /* ------------------------------------------------------------ town directory */
  var LABEL = { outfitter: 'EQUIPMENT OUTFITTER', weaponsmith: 'WEAPONSMITH', clothier: 'GENERAL CLOTHING', emporium: 'THE EMPORIUM', shipwright: 'THE SHIPWRIGHT', tavern: 'THE TAVERN', tent_treasure: 'GOLD HOARDERS', tent_skull: 'ORDER OF SOULS', tent_trade: 'MERCHANT ALLIANCE', tent: 'GOLD HOARDER', grogbarrel: 'GROG BARREL' };
  var ORDER = ['shipwright', 'weaponsmith', 'outfitter', 'emporium', 'clothier', 'tavern', 'grogbarrel', 'tent', 'tent_treasure', 'tent_skull', 'tent_trade'];
  function door(lm) { if (lm.door) return { x: lm.x + lm.door[0], y: lm.y + lm.door[1] }; return lm.type === 'emporium' ? { x: lm.x + 88, y: lm.y + 27 } : lm.type === 'shipwright' ? { x: lm.x + 6, y: lm.y + 8 } : { x: lm.x, y: lm.y + 16 }; }
  function townOf(g) {
    var best = null, bd = 520, x = g && g.sloop ? g.sloop.x : 0, y = g && g.sloop ? g.sloop.y : 0;
    (World.landmarks || []).forEach(function (lm) { if (lm.type !== 'shipwright' && lm.type !== 'tavern') return; var d = Math.hypot(lm.x - x, lm.y - y); if (d < bd) { bd = d; best = lm.island; } });
    return best;
  }
  function listOf(isl) {
    var out = [];
    (World.landmarks || []).forEach(function (lm) { if (lm.island === isl && LABEL[lm.type] && !(lm.type === 'tavern' && lm.npc !== 'tavern' && lm.npc !== 'seadog')) out.push(lm); });
    out.sort(function (a, b) { return ORDER.indexOf(a.type) - ORDER.indexOf(b.type); });
    return out;
  }
  function storeFor(type) {
    var k = String(type || '').toLowerCase().trim().replace(/[\s_-]+/g, '');
    return {
      shipwright: 'ship', ship: 'ship', wright: 'ship', shipyard: 'ship',
      weaponsmith: 'weapons', weapons: 'weapons', weapon: 'weapons', arms: 'weapons', armory: 'weapons', armoury: 'weapons',
      outfitter: 'outfit', equipment: 'outfit', tools: 'outfit', instruments: 'outfit', store: 'outfit',
      clothier: 'cloth', cloth: 'cloth', tailor: 'cloth', tailoring: 'cloth', clothing: 'cloth', general: 'cloth', generalstore: 'cloth',
      emporium: 'emporium', shop: 'emporium', trader: 'emporium', trade: 'emporium', trading: 'emporium', market: 'emporium'
    }[k] || null;
  }
  function openStore(s) {
    if (!STORES.ship) build();
    if (!s || !STORES[s]) s = 'ship';
    Extras.open('shop', { store: s });
  }
  window.Town = { gear: gear, skinCol: skinCol, petFx: petFx, build: build, STORES: STORES, SETS: SETS, WSK: WSK, TSK: TSK, drawSpr: drawSpr, SPR: SPR, townOf: townOf, listOf: listOf, storeFor: storeFor, open: openStore };
})();
