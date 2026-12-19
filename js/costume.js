/* Costume — raster modular pirate sprites (v165).
   Every body and outfit is sliced from the painted sheets into assets/sprites/sliced/:
     48x64 4-frame strips (192x64) and 48x48 dialogue busts, magenta keyed to alpha 0 + edge-defringed.
   A pirate is always a raster base strip with one optional modular outfit strip composited onto a
   cached offscreen strip (base + coat/hat overlay). No fillRect stick or box body parts remain.
   Public API: Costume.bases, Costume.styles, Costume.outfits, Costume.resolveLook, Costume.outfitFor,
   Costume.baseForLook, Costume.outfitMeta, Costume.paletteFor, Costume.drawPirate, Costume.drawLook,
   Costume.composeFrame, Costume.composeStrip, Costume.composeBust, Costume.baseStrip, Costume.layerStrip,
   Costume.deckCaptain, Costume.sets, Costume.draw (legacy no-op overlay hook). */
(function () {
  'use strict';
  var INK = '#1a120e', SHADOW = 'rgba(20,14,10,0.45)', BOUNCE = '#c9955f';
  var CW = 48, CH = 64, NF = 4, STRIP_W = CW * NF, BUST = 48;
  var HEAD_BOB = [0, -1, 0, 1];
  var ASSET_DIR = 'assets/sprites/sliced/';

  /* ------------------------------------------------------------ metadata */
  /* 10 painted starter bases (5 male, 5 female) share one uniform fit bucket so every outfit overlay lines up. */
  var BASES = [
    { id: 'tousled-deckhand', legacy: ['lean-deckhand', 'deckhand'], name: 'Tousled Deckhand', gender: 'male', fit: 'uniform', blurb: 'STARTER RAGS - MESSY BROWN HAIR + PLAIN LINEN' },
    { id: 'ponytail-brawler', legacy: [], name: 'Ponytail Brawler', gender: 'female', fit: 'uniform', blurb: 'STARTER RAGS - HIGH PONYTAIL + TAN LINEN' },
    { id: 'broad-cooper', legacy: ['burly-cooper', 'cooper'], name: 'Broad Cooper', gender: 'male', fit: 'uniform', blurb: 'STARTER RAGS - CURLY BEARD + WORK TUNIC' },
    { id: 'scarf-navigator', legacy: [], name: 'Scarf Navigator', gender: 'female', fit: 'uniform', blurb: 'STARTER RAGS - BLUE HEADSCARF + CANVAS' },
    { id: 'eyepatch-marauder', legacy: ['weathered-seadog', 'seadog'], name: 'Eyepatch Marauder', gender: 'male', fit: 'uniform', blurb: 'STARTER RAGS - DREADLOCKS + EYE PATCH' },
    { id: 'braided-buccaneer', legacy: [], name: 'Braided Buccaneer', gender: 'female', fit: 'uniform', blurb: 'STARTER RAGS - LONG BRAID + CANVAS TUNIC' },
    { id: 'blond-lookout', legacy: ['tall-lookout', 'lookout'], name: 'Blond Lookout', gender: 'male', fit: 'uniform', blurb: 'STARTER RAGS - BLOND HAIR + CHEEK SCAR' },
    { id: 'twinbraid-rigger', legacy: ['stout-rigger', 'rigger'], name: 'Twinbraid Rigger', gender: 'female', fit: 'uniform', blurb: 'STARTER RAGS - TWIN BRAIDS + WRAPPED ARMS' },
    { id: 'greybeard-bosun', legacy: [], name: 'Greybeard Bosun', gender: 'male', fit: 'uniform', blurb: 'STARTER RAGS - GREY BEARD + OLD SALT' },
    { id: 'wrapped-scout', legacy: ['scrappy-castaway', 'castaway'], name: 'Wrapped Scout', gender: 'female', fit: 'uniform', blurb: 'STARTER RAGS - CREAM HEAD WRAP + BRAID' }
  ];
  var OUTFITS = ['bilge-rat-rust', 'bilge-rat-moss', 'admiral-navy', 'admiral-ivory', 'trade-sapphire', 'seadog-crimson', 'seadog-midnight', 'bone-crusher', 'ashen-dragon', 'pirate-legend'];
  var SLOTS4 = ['boots', 'coat', 'hat', 'bust'];
  var PARTS3 = ['boots', 'coat', 'hat'];
  /* Every clothing row drives all four modular slots (boots, coat, hat, bust overlay) and declares hideHair. */
  var OUTFIT_DEFS = {
    'bilge-rat-rust': { legacy: 'bilge:driftwood', style: 'bilge', colorway: 'driftwood', styleName: 'Castaway Bilge Rat', colorwayName: 'Driftwood & Rust', hatId: 'ragged-bandana-tricorn', hatName: 'Ragged Bandana Tricorn', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#7a5a3c', trim: '#b4552a', hat: '#6f5538', cloth: '#b4552a', shirt: '#c8b68c', leather: '#6d5136', brass: '#b08a52', stud: '#d8b476' },
    'bilge-rat-moss': { legacy: 'bilge:saltmoss', style: 'bilge', colorway: 'saltmoss', styleName: 'Castaway Bilge Rat', colorwayName: 'Salt-Moss & Tar', hatId: 'ragged-bandana-tricorn', hatName: 'Ragged Bandana Tricorn', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#65703f', trim: '#34302a', hat: '#565c39', cloth: '#7f8c4c', shirt: '#c8b68c', leather: '#4c4a32', brass: '#a08a58', stud: '#cfc08a' },
    'admiral-navy': { legacy: 'admiral:navy', style: 'admiral', colorway: 'navy', styleName: 'Grand Admiral', colorwayName: 'Royal Navy & Gold', hatId: 'plumed-bicorne', hatName: 'Plumed Bicorne', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#223d70', trim: '#d4a84f', hat: '#1c3158', plume: '#f2e8cf', shirt: '#e9ddc0', cloth: '#223d70', leather: '#2a2018', brass: '#e0b45a', stud: '#f4d488' },
    'admiral-ivory': { legacy: 'admiral:ivory', style: 'admiral', colorway: 'ivory', styleName: 'Grand Admiral', colorwayName: 'Ivory & Crimson', hatId: 'plumed-bicorne', hatName: 'Plumed Bicorne', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#e0d2b2', trim: '#a4262c', hat: '#e6d8ba', plume: '#b02a2e', shirt: '#f5ecd6', cloth: '#a4262c', leather: '#5a3a24', brass: '#d4a84f', stud: '#f1d27e' },
    'trade-sapphire': { legacy: 'trade:sapphire', style: 'trade', colorway: 'sapphire', styleName: 'Trade Syndicate', colorwayName: 'Sapphire & Ivory', hatId: 'syndicate-bicorne', hatName: 'Syndicate Bicorne', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#1f4fa8', trim: '#e6d7b0', hat: '#1b3f8c', plume: '#e8dcc0', shirt: '#efe3c6', cloth: '#c9a24a', leather: '#4a3524', brass: '#d9b25e', stud: '#f2d78a' },
    'seadog-crimson': { legacy: 'seadog:blood', style: 'seadog', colorway: 'blood', styleName: 'Crimson Sea Dog', colorwayName: 'Blood & Brass', hatId: 'buckled-tricorn', hatName: 'Buckle Tricorn', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#9c2226', trim: '#b58a3c', hat: '#4a2c1c', shirt: '#c8b68c', cloth: '#8a1c20', leather: '#4a2f1c', brass: '#c69a46', stud: '#e6c070' },
    'seadog-midnight': { legacy: 'seadog:midnight', style: 'seadog', colorway: 'midnight', styleName: 'Crimson Sea Dog', colorwayName: 'Midnight & Pewter', hatId: 'buckled-tricorn', hatName: 'Buckle Tricorn', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#1d2a44', trim: '#9aa7b2', hat: '#1c2536', shirt: '#c8b68c', cloth: '#27354c', leather: '#1c1c24', brass: '#aebac4', stud: '#d6dee4' },
    'bone-crusher': { legacy: 'bone-crusher', style: 'bone', colorway: 'bone', styleName: 'Bone Crusher', colorwayName: 'Bone & Iron', hatId: 'horned-skull-helm', hatName: 'Horned Skull Helm', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#5a5148', trim: '#c9bfa8', hat: '#d6ccb6', cloth: '#8a3a2a', leather: '#3a2c22', brass: '#b09a70', stud: '#e2d8c0' },
    'ashen-dragon': { legacy: 'ashen-dragon', style: 'dragon', colorway: 'ember', styleName: 'Ashen Dragon', colorwayName: 'Ember & Scale', hatId: 'dragon-horn-helm', hatName: 'Dragon Horn Helm', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#3a2a26', trim: '#d96a24', hat: '#2e2422', cloak: '#5a1e16', shirt: '#c8b68c', cloth: '#c2451c', leather: '#2a1c18', brass: '#e07a2a', stud: '#f4a84a' },
    'pirate-legend': { legacy: 'pirate-legend', style: 'legend', colorway: 'ghost', styleName: 'Pirate Legend', colorwayName: 'Ghost & Spectre', hatId: 'spectral-hood', hatName: 'Spectral Hood', hideHair: true, parts: PARTS3, slots: SLOTS4, bustOverlay: true, coat: '#3f9aa8', trim: '#8fe0e8', hat: '#57c2cf', cloth: '#7fd8e0', shirt: '#c8f0f2', leather: '#2a5a64', brass: '#a8e8ee', stud: '#e0fbff' }
  };
  var STYLES = {
    bilge: { id: 'bilge', name: 'Castaway Bilge Rat', hat: { id: 'ragged-bandana-tricorn', name: 'Ragged Bandana Tricorn', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { driftwood: { id: 'driftwood', name: 'Driftwood & Rust', slug: 'bilge-rat-rust' }, saltmoss: { id: 'saltmoss', name: 'Salt-Moss & Tar', slug: 'bilge-rat-moss' } } },
    admiral: { id: 'admiral', name: 'Grand Admiral', hat: { id: 'plumed-bicorne', name: 'Plumed Bicorne', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { navy: { id: 'navy', name: 'Royal Navy & Gold', slug: 'admiral-navy' }, ivory: { id: 'ivory', name: 'Ivory & Crimson', slug: 'admiral-ivory' } } },
    trade: { id: 'trade', name: 'Trade Syndicate', hat: { id: 'syndicate-bicorne', name: 'Syndicate Bicorne', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { sapphire: { id: 'sapphire', name: 'Sapphire & Ivory', slug: 'trade-sapphire' } } },
    seadog: { id: 'seadog', name: 'Crimson Sea Dog', hat: { id: 'buckled-tricorn', name: 'Buckle Tricorn', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { blood: { id: 'blood', name: 'Blood & Brass', slug: 'seadog-crimson' }, midnight: { id: 'midnight', name: 'Midnight & Pewter', slug: 'seadog-midnight' } } },
    bone: { id: 'bone', name: 'Bone Crusher', hat: { id: 'horned-skull-helm', name: 'Horned Skull Helm', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { bone: { id: 'bone', name: 'Bone & Iron', slug: 'bone-crusher' } } },
    dragon: { id: 'dragon', name: 'Ashen Dragon', hat: { id: 'dragon-horn-helm', name: 'Dragon Horn Helm', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { ember: { id: 'ember', name: 'Ember & Scale', slug: 'ashen-dragon' } } },
    legend: { id: 'legend', name: 'Pirate Legend', hat: { id: 'spectral-hood', name: 'Spectral Hood', hideHair: true }, parts: SLOTS4, bustOverlay: true, cols: { ghost: { id: 'ghost', name: 'Ghost & Spectre', slug: 'pirate-legend' } } }
  };
  var STYLE_ORDER = ['bilge', 'admiral', 'trade', 'seadog', 'bone', 'dragon', 'legend'];

  var BASE_ALIAS = {};
  BASES.forEach(function (b) { BASE_ALIAS[b.id] = b.id; (b.legacy || []).forEach(function (l) { BASE_ALIAS[l] = b.id; }); });
  var BASE_BY_ID = {};
  BASES.forEach(function (b) { BASE_BY_ID[b.id] = b; });
  var OUTFIT_ALIAS = {};
  OUTFITS.forEach(function (id) {
    OUTFIT_ALIAS[id] = id;
    var d = OUTFIT_DEFS[id];
    [].concat(d.legacy || []).forEach(function (l) { OUTFIT_ALIAS[l] = id; });
  });
  /* legacy / storefront coat + hat keys always land on a valid raster outfit slug */
  OUTFIT_ALIAS.admiral = 'admiral-navy';
  OUTFIT_ALIAS.royal = 'trade-sapphire';
  OUTFIT_ALIAS.syndicate = 'trade-sapphire';
  OUTFIT_ALIAS.spectral = 'pirate-legend';
  OUTFIT_ALIAS.legend = 'pirate-legend';
  OUTFIT_ALIAS.ghost = 'pirate-legend';
  OUTFIT_ALIAS.bone = 'bone-crusher';
  OUTFIT_ALIAS.dragon = 'ashen-dragon';
  OUTFIT_ALIAS.ember = 'ashen-dragon';
  var OUTFIT_DEF = function (id) {
    var slug = OUTFIT_ALIAS[id];
    return slug ? OUTFIT_DEFS[slug] : null;
  };

  function normalizeBase(id) { return BASE_ALIAS[id] || null; }
  function normalizeOutfit(id) {
    if (id === null || id === undefined || id === false || id === '' || id === 'none') return null;
    if (OUTFIT_ALIAS[id]) return OUTFIT_ALIAS[id];
    return OUTFIT_ALIAS[outfitFor(id, '')] || null;
  }
  function outfitMeta(id) {
    var slug = OUTFIT_ALIAS[id] || (id ? OUTFIT_ALIAS[String(id).toLowerCase()] : null);
    if (!slug) slug = OUTFIT_ALIAS[outfitFor(id, '')];
    if (!slug) return null;
    var d = OUTFIT_DEFS[slug];
    if (!d) return null;
    return {
      id: slug, legacy: d.legacy, style: d.style, colorway: d.colorway,
      styleName: d.styleName, colorwayName: d.colorwayName,
      hatId: d.hatId, hatName: d.hatName, hideHair: !!d.hideHair,
      parts: (d.parts || PARTS3).slice(), slots: (d.slots || SLOTS4).slice(), bustOverlay: !!d.bustOverlay
    };
  }
  function paletteFor(id) {
    var m = outfitMeta(id) || outfitMeta('seadog-crimson');
    var d = OUTFIT_DEFS[m.id];
    return {
      id: m.id, style: m.style, colorway: m.colorway, styleName: m.styleName, colorwayName: m.colorwayName,
      hatId: m.hatId, hatName: m.hatName, hideHair: m.hideHair, parts: m.parts, slots: m.slots, bustOverlay: m.bustOverlay,
      coat: d.coat, trim: d.trim, hat: d.hat, cloth: d.cloth || d.coat, shirt: d.shirt || '#c8b68c',
      plume: d.plume || '#f2e8cf', leather: d.leather || '#6d5136', brass: d.brass || '#d2a84a', stud: d.stud || '#f1d27e'
    };
  }

  /* resolve the modular outfit from an explicit id / slug, or from equipped coat + hat cosmetic keys */
  function outfitFor(coat, hat) {
    var c = String(coat == null ? '' : coat), h = String(hat == null ? '' : hat);
    if (OUTFIT_ALIAS[c]) return OUTFIT_ALIAS[c];
    var cl = c.toLowerCase().trim(), hl = h.toLowerCase().trim();
    if (OUTFIT_ALIAS[cl]) return OUTFIT_ALIAS[cl];
    var coatHex = { '#a4161a': 'crimson', '#6a040f': 'crimson', '#2a9d8f': 'emerald', '#1d6f8b': 'teal', '#4a4a4a': 'char', '#e3d5b8': 'ivory', '#1d3557': 'midnight', '#5a2a8c': 'royal', '#4fa8b8': 'spectral' };
    var hatHex = { '#1b263b': 'tricorn', '#a4161a': 'bandana', '#2b2118': 'crown', '#4fa8b8': 'spectral' };
    if (coatHex[cl]) cl = coatHex[cl];
    if (hatHex[hl]) hl = hatHex[hl];
    var style = null, col = null;
    /* explicit coat keys first */
    if (cl === 'royal' || cl === 'sapphire' || cl === 'trade') { style = 'trade'; col = 'sapphire'; }
    else if (cl === 'spectral' || cl === 'ghost' || cl === 'legend') { style = 'legend'; col = 'ghost'; }
    else if (cl === 'bone') { style = 'bone'; col = 'bone'; }
    else if (cl === 'ember' || cl === 'dragon') { style = 'dragon'; col = 'ember'; }
    else if (cl === 'admiral' || cl === 'navy') { style = 'admiral'; col = 'navy'; }
    else if (cl === 'ivory') { style = 'admiral'; col = 'ivory'; }
    else if (cl === 'midnight') { style = 'seadog'; col = 'midnight'; }
    else if (cl === 'crimson' || cl === 'blood') { style = 'seadog'; col = 'blood'; }
    else if (cl === 'emerald' || cl === 'teal' || cl === 'saltmoss') { style = 'bilge'; col = 'saltmoss'; }
    else if (cl === 'char' || cl === 'driftwood') { style = 'bilge'; col = 'driftwood'; }
    /* otherwise infer from the equipped hat */
    if (!style || !STYLES[style]) {
      if (hl === 'spectral' || hl === 'hood') { style = 'legend'; col = 'ghost'; }
      else if (hl === 'plume' || hl === 'bicorne' || hl === 'seacap') { style = 'admiral'; col = 'navy'; }
      else if (hl === 'krakenhat' || hl === 'obsidian') { style = 'seadog'; col = 'midnight'; }
      else if (hl === 'skullhelm' || hl === 'bonehelm') { style = 'bone'; col = 'bone'; }
      else if (hl === 'dragonhelm' || hl === 'emberhelm') { style = 'dragon'; col = 'ember'; }
      else if (hl === 'syndicate' || hl === 'trade-bicorne') { style = 'trade'; col = 'sapphire'; }
      else if (hl === 'bandana' || hl === 'crown' || hl === 'tricorn') { style = 'bilge'; col = (cl === 'emerald' || cl === 'teal' || cl === 'saltmoss') ? 'saltmoss' : 'driftwood'; }
      else { style = 'seadog'; col = 'blood'; }
    }
    var st = STYLES[style] || STYLES.seadog;
    var colDef = st.cols[col] || st.cols[Object.keys(st.cols)[0]];
    return colDef.slug;
  }

  function savedLook() {
    var look = null;
    try { if (window.Crew && Crew.S && Crew.S.me && Crew.S.me.look) look = Crew.S.me.look; } catch (e) { }
    if (!look) { try { if (window.Extras && Extras.S) look = Extras.S().look; } catch (e2) { } }
    if (!look) { try { look = JSON.parse(localStorage.getItem('keg_lords.look') || 'null'); } catch (e3) { } }
    return look;
  }
  function baseForLook(pal) {
    if (pal && pal.base) {
      var explicit = normalizeBase(pal.base);
      if (explicit) return explicit;
    }
    var look = savedLook();
    if (look) {
      if (look.base) { var lb = normalizeBase(look.base); if (lb) return lb; }
      var b = look.build | 0;
      if (look.scar) return 'blond-lookout';
      if (b === 0) return 'tousled-deckhand';
      if (b === 1) return 'broad-cooper';
      if (b === 2) return 'blond-lookout';
      if (b === 3) return 'eyepatch-marauder';
      if (b === 4) return 'greybeard-bosun';
    }
    return 'tousled-deckhand';
  }
  function resolveLook(pal, opts) {
    pal = pal || {}; opts = opts || {};
    var baseId = null;
    if (opts.base !== undefined) baseId = normalizeBase(opts.base);
    if (!baseId && pal.base !== undefined) baseId = normalizeBase(pal.base);
    if (!baseId) baseId = baseForLook(pal);
    if (!baseId) baseId = BASES[0].id;
    var base = BASE_BY_ID[baseId] || BASES[0];
    var none = false, outfitId;
    if (opts.outfit !== undefined) outfitId = opts.outfit;
    else if (pal.outfit !== undefined) outfitId = pal.outfit;
    else if (pal.costume) outfitId = OUTFIT_ALIAS[pal.costume] || outfitFor(pal.costume, pal.hatKey || pal.hat || '');
    else outfitId = outfitFor(pal.coatKey || pal.coat, pal.hatKey || pal.hat);
    if (outfitId === null || outfitId === 'none' || outfitId === false) { none = true; outfitId = null; }
    var meta = none ? null : outfitMeta(outfitId);
    if (!none && !meta) meta = outfitMeta(outfitFor(outfitId, ''));
    if (!none && !meta) meta = outfitMeta('seadog-crimson');
    var patch = (opts.patch !== undefined ? opts.patch : (pal.patch || null));
    return {
      base: base, baseId: base.id, fit: base.fit,
      style: meta ? meta.style : null, colorway: meta ? meta.colorway : null, outfit: meta ? meta.id : null,
      styleName: meta ? meta.styleName : '', colorwayName: meta ? meta.colorwayName : '',
      hatId: meta ? meta.hatId : null, hatName: meta ? meta.hatName : '',
      hideHair: meta ? meta.hideHair : false,
      parts: meta ? meta.parts : [], slots: meta ? meta.slots : [], bustOverlay: meta ? meta.bustOverlay : false,
      patch: patch, pal: pal
    };
  }
  function lookKey(look) { return [look.baseId, look.outfit || 'rags', look.patch || 'none'].join('|'); }
  var PATCH_COL = { black: '#0a141b', gold: '#f9c74f' };
  function patchColor(p) {
    if (!p) return null;
    p = String(p);
    if (p.charAt(0) === '#') return p;
    return PATCH_COL[p] || null;
  }
  /* eye patch overlay drawn in integer raster pixels: diagonal strap + patch over the viewer-left eye (48x64 frame). */
  function drawEyePatch(g, patch, ox, oy, w, mirror) {
    var col = patchColor(patch); if (!col) return;
    function r(x, y, rw, rh) { g.fillStyle = col; g.fillRect(ox + (mirror ? w - x - rw : x), oy + y, rw, rh); }
    for (var sx = 11; sx <= 37; sx++) { var sy = 17 - Math.round((sx - 11) * 2 / 26); r(sx, sy, 1, 1); }
    r(16, 18, 6, 1); r(15, 19, 7, 3); r(16, 22, 5, 1); r(17, 23, 3, 1);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(ox + (mirror ? w - 17 - 1 : 17), oy + 19, 1, 1);
  }
  /* 48x48 dialogue bust eye patch: strap across the brow, patch over the viewer-left eye. */
  function drawBustPatch(g, patch) {
    var col = patchColor(patch); if (!col) return;
    g.fillStyle = col;
    for (var sx = 5; sx <= 37; sx++) { var sy = 19 - Math.round((sx - 5) * 2 / 32); g.fillRect(sx, sy, 1, 1); }
    g.fillRect(11, 20, 7, 1); g.fillRect(10, 21, 9, 4); g.fillRect(11, 25, 7, 1); g.fillRect(13, 26, 3, 1);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(11, 21, 1, 1);
  }

  /* ------------------------------------------------------------ raster assets + caches */
  var IMG = {};      /* tag: { strip, bust, img objects } */
  var READY_LISTENERS = [];
  var loadedCount = 0, totalCount = 0;
  function loadOne(slug, kind, suffix) {
    var im = new Image();
    im._ok = false;
    im.onload = function () { im._ok = true; loadedCount++; rasterReady(); };
    im.onerror = function () { im._err = true; };
    im.src = ASSET_DIR + slug + '-' + suffix + '.png';
    if (!IMG[slug]) IMG[slug] = { kind: kind };
    IMG[slug][suffix] = im;
    totalCount++;
  }
  var BASE_SLUGS = BASES.map(function (b) { return b.id; });
  BASE_SLUGS.forEach(function (s) { loadOne(s, 'base', 'strip'); loadOne(s, 'base', 'bust'); });
  OUTFITS.forEach(function (s) { loadOne(s, 'outfit', 'strip'); loadOne(s, 'outfit', 'bust'); });

  function stripImg(slug) { var r = IMG[slug]; return r && r.strip && r.strip._ok ? r.strip : null; }
  function bustImg(slug) { var r = IMG[slug]; return r && r.bust && r.bust._ok ? r.bust : null; }
  function ready() { return loadedCount >= totalCount; }
  function mkCanvas(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    return c;
  }
  function ctxOf(c) { var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; }

  var stripCache = {}, frameCache = {}, bustCache = {}, mirrorCache = {}, deckCache = {};
  function clearCaches() {
    stripCache = {}; frameCache = {}; bustCache = {}; mirrorCache = {}; deckCache = {};
  }
  function rasterReady() {
    clearCaches();
    if (window.Art && Art.onCostumeReady) { try { Art.onCostumeReady(); } catch (e) { } }
    if (window.Portraits && Portraits.invalidateCaptain) { try { Portraits.invalidateCaptain(); } catch (e2) { } }
    READY_LISTENERS.forEach(function (fn) { try { fn(); } catch (e3) { } });
  }
  function onReady(fn) {
    if (typeof fn !== 'function') return;
    READY_LISTENERS.push(fn);
    if (ready()) { try { fn(); } catch (e) { } }
  }

  function normDir(dir) { return dir === 'left' ? 'left' : dir === 'up' ? 'up' : dir === 'right' ? 'right' : 'down'; }
  function mirrored(img, dir) {
    if (dir !== 'left') return img;
    var key = img.src || 'strip';
    if (mirrorCache[key]) return mirrorCache[key];
    var c = mkCanvas(STRIP_W, CH), g = ctxOf(c);
    g.translate(STRIP_W, 0); g.scale(-1, 1);
    g.drawImage(img, 0, 0, STRIP_W, CH);
    mirrorCache[key] = c;
    return c;
  }
  /* directional source strip: source art faces the camera; left is mirrored so both facings read cleanly */
  function sourceStrip(slug, dir, kind) {
    var im = stripImg(slug); if (!im) return null;
    var key = slug + '|' + normDir(dir) + '|' + kind + '|' + (im.complete ? '1' : '0');
    if (stripCache[key]) return stripCache[key];
    if (dir === 'left' && !mirrorCache[key]) {
      var c = mkCanvas(STRIP_W, CH), g = ctxOf(c);
      g.translate(STRIP_W, 0); g.scale(-1, 1);
      g.drawImage(im, 0, 0, STRIP_W, CH);
      mirrorCache[key] = c;
    }
    return dir === 'left' ? mirrorCache[key] : im;
  }
  /* 192x64 base-only strip */
  function baseStrip(baseId, dir) {
    var b = normalizeBase(baseId) || baseId;
    if (typeof b === 'object' && b) b = b.id || b.baseId;
    b = normalizeBase(b) || BASES[0].id;
    var st = sourceStrip(b, normDir(dir || 'down'), 'base');
    if (st) return st;
    if (!stripCache['empty:' + b + '|' + normDir(dir)]) {
      var c = mkCanvas(STRIP_W, CH); stripCache['empty:' + b + '|' + normDir(dir)] = c;
    }
    return stripCache['empty:' + b + '|' + normDir(dir)];
  }
  /* 192x64 outfit overlay strip */
  function layerStrip(id, part, dir) {
    var slug = normalizeOutfit(typeof id === 'object' && id ? (id.outfit || id.id) : id);
    if (!slug) return null;
    return sourceStrip(slug, normDir(dir || 'down'), 'outfit');
  }

  /* composite base + outfit into a cached 192x64 strip (zero procedural pixels) */
  function composeStrip(opts, dir) {
    if (typeof opts === 'string') opts = { base: opts };
    opts = opts || {};
    var look = resolveLook(opts.pal || opts, { base: opts.base, outfit: opts.outfit, patch: opts.patch !== undefined ? opts.patch : (opts.pal && opts.pal.patch) });
    dir = normDir(dir || opts.dir || 'down');
    var key = lookKey(look) + '|' + dir;
    if (stripCache[key]) return stripCache[key];
    var c = mkCanvas(STRIP_W, CH), g = ctxOf(c);
    var bs = baseStrip(look.baseId, dir);
    if (bs) g.drawImage(bs, 0, 0, STRIP_W, CH);
    if (look.outfit) {
      var os = sourceStrip(look.outfit, dir, 'outfit');
      if (os) g.drawImage(os, 0, 0, STRIP_W, CH);
    }
    if (look.patch) for (var f = 0; f < NF; f++) drawEyePatch(g, look.patch, f * CW, 0, CW, dir === 'left');
    stripCache[key] = c;
    return c;
  }
  /* 48x64 single animation frame */
  function composeFrame(opts, dir, frame) {
    if (typeof opts === 'string') opts = { base: opts };
    opts = opts || {};
    var look = resolveLook(opts.pal || opts, { base: opts.base, outfit: opts.outfit, patch: opts.patch !== undefined ? opts.patch : (opts.pal && opts.pal.patch) });
    dir = normDir(dir || opts.dir || 'down');
    frame = ((frame | 0) % NF + NF) % NF;
    var key = lookKey(look) + '|' + dir + '|' + frame;
    if (frameCache[key]) return frameCache[key];
    var st = composeStrip({ base: look.baseId, outfit: look.outfit, patch: look.patch }, dir);
    var c = mkCanvas(CW, CH), g = ctxOf(c);
    g.drawImage(st, frame * CW, 0, CW, CH, 0, 0, CW, CH);
    frameCache[key] = c;
    return c;
  }
  /* 48x48 dialogue bust: raster base head + raster outfit hat/coat overlay from the matched row */
  function composeBust(opts) {
    if (typeof opts === 'string') opts = { base: opts };
    opts = opts || {};
    var look = resolveLook(opts.pal || opts, { base: opts.base, outfit: opts.outfit, patch: opts.patch !== undefined ? opts.patch : (opts.pal && opts.pal.patch) });
    var key = lookKey(look);
    if (bustCache[key]) return bustCache[key];
    var c = mkCanvas(BUST, BUST), g = ctxOf(c);
    var bi = bustImg(look.baseId);
    if (bi) g.drawImage(bi, 0, 0, BUST, BUST);
    if (look.outfit) { var oi = bustImg(look.outfit); if (oi) g.drawImage(oi, 0, 0, BUST, BUST); }
    if (look.patch) drawBustPatch(g, look.patch);
    bustCache[key] = c;
    return c;
  }

  /* ------------------------------------------------------------ draw helpers */
  function drawLook(ctx, look, dir, frame) {
    if (!ctx) return null;
    if (!look || !look.baseId) look = resolveLook(look || {}, {});
    var frameCv = composeFrame({ base: look.baseId, outfit: look.outfit, patch: look.patch }, dir || 'down', frame || 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameCv, 0, 0);
    return look;
  }
  /* draws the composite frame into ctx at 0,0 (the caller's canvas is 48x64); returns true so Art never falls back */
  function drawPirate(ctx, dir, f, pal) {
    if (!ctx) return false;
    var look = resolveLook(pal || {}, {});
    ctx.imageSmoothingEnabled = false;
    var frameCv = composeFrame({ base: look.baseId, outfit: look.outfit, patch: look.patch }, dir, f | 0);
    ctx.drawImage(frameCv, 0, 0);
    return true;
  }
  function drawLegacy() { return false; }

  /* shipboard helmsman: full 48x64 raster frame; js/ship-raster.js draws it at DECK_SCALE (~0.38x)
     behind the helm wheel with the lower legs tucked behind the aft bulwark. */
  var DECK_SCALE = 0.38;
  function deckCaptain(pal, frame) {
    pal = pal || {};
    var look = resolveLook(pal, {});
    frame = ((frame | 0) % NF + NF) % NF;
    var key = lookKey(look) + '|' + frame;
    if (deckCache[key]) return deckCache[key];
    var fr = composeFrame({ base: look.baseId, outfit: look.outfit, patch: look.patch }, 'down', frame);
    deckCache[key] = fr;
    return fr;
  }

  window.Costume = {
    version: 'raster-214',
    INK: INK, SHADOW: SHADOW, BOUNCE: BOUNCE, HEAD_BOB: HEAD_BOB.slice(),
    CELL_W: CW, CELL_H: CH, BUST_W: BUST, BUST_H: BUST, FRAMES: NF, STRIP_W: STRIP_W, DECK_SCALE: DECK_SCALE,
    bases: BASES, styles: STYLES, styleOrder: STYLE_ORDER, outfits: OUTFITS, parts: ['boots', 'coat', 'hat', 'bust'],
    sets: [],
    resolveLook: resolveLook, outfitFor: outfitFor, baseForLook: baseForLook, outfitMeta: outfitMeta, paletteFor: paletteFor,
    baseStrip: baseStrip, layerStrip: layerStrip,
    drawPirate: drawPirate, drawLook: drawLook, draw: drawLegacy,
    deckCaptain: deckCaptain,
    composeFrame: composeFrame, composeStrip: composeStrip, composeBust: composeBust, bustFor: composeBust,
    ready: ready, onReady: onReady,
    sourceStrip: function (slug, dir, kind) { return sourceStrip(slug, dir || 'down', kind || 'base'); },
    assetPath: function (slug, suffix) { return ASSET_DIR + slug + '-' + (suffix || 'strip') + '.png'; },
    cacheInfo: function () {
      var strips = 0, frames = 0, busts = 0;
      for (var k in stripCache) if (stripCache[k]) strips++;
      for (var k2 in frameCache) frames++;
      for (var k3 in bustCache) busts++;
      return { strips: strips, frames: frames, busts: busts, loaded: loadedCount, total: totalCount };
    }
  };
})();
