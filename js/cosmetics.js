/* Cosmetics — personal gold shop stock, live ship dressing and pirate outfits */
(function () {
  'use strict';

  var COAT = {
    crimson: { name: 'CRIMSON COAT', coat: '#a4161a', coat2: '#6a040f', trim: '#f9c74f' },
    emerald: { name: 'EMERALD COAT', coat: '#2a9d8f', coat2: '#1f6f66', trim: '#f4d58d' },
    teal: { name: 'TEAL COAT', coat: '#1d6f8b', coat2: '#134f63', trim: '#caf0f8' },
    char: { name: 'ASHEN COAT', coat: '#4a4a4a', coat2: '#2a2a2a', trim: '#e85d04' },
    ivory: { name: 'IVORY COAT', coat: '#e3d5b8', coat2: '#c9b99a', trim: '#8b5a2b' },
    midnight: { name: 'MIDNIGHT COAT', coat: '#1d3557', coat2: '#0d1b2a', trim: '#90e0ef' },
    royal: { name: 'ROYAL CAPTAIN COAT', coat: '#5a2a8c', coat2: '#3a1766', trim: '#f9c74f' },
    spectral: { name: 'SPECTRAL COAT', coat: '#4fa8b8', coat2: '#27707f', trim: '#e8ffff' }
  };
  var HAT = {
    tricorn: { name: 'TRICORN', hat: '#1b263b', hat2: '#0f1a26', trim: '#f9c74f' },
    bandana: { name: 'HEAD BANDANA', hat: '#a4161a', hat2: '#6a040f', trim: '#f4d58d' },
    plume: { name: "CAPTAIN'S PLUME", hat: '#1b263b', hat2: '#0f1a26', trim: '#e85d04' },
    crown: { name: 'ASHEN CROWN', hat: '#2b2118', hat2: '#15100b', trim: '#e85d04' },
    spectral: { name: 'SPECTRAL TRICORN', hat: '#4fa8b8', hat2: '#27707f', trim: '#9ffcff' }
  };
  var PATCH = {
    black: { name: 'BLACK EYE PATCH', patch: '#0a141b' },
    gold: { name: 'GOLD EYE PATCH', patch: '#f9c74f' }
  };
  var BLADE = {
    steel: { name: 'STEEL CUTLASS', blade: '#dbe6ea', hilt: '#c9a227' },
    gold: { name: 'GILDED CUTLASS', blade: '#f9c74f', hilt: '#f4d58d' },
    flint: { name: 'FLINTLOCK SWORD', blade: '#c9c2b8', hilt: '#8b5a2b' },
    bone: { name: 'BONE CUTLASS', blade: '#f1f3f5', hilt: '#adb5bd' }
  };

  /* cat: which shop tab, slot: which cosmetic slot, val: palette key */
  var ITEMS = [
    /* --- shipwright: sloop equipment (personal gold) --- */
    { id: 'up_sails', cat: 'shipwright', slot: 'upgrade', up: 'speed', name: 'SWIFT SAILS', price: 900, max: 3, desc: 'EACH LEVEL CUTS VOYAGE TIME 15%. MAX 35%.' },
    { id: 'up_hull', cat: 'shipwright', slot: 'upgrade', up: 'hull', name: 'REINFORCED HULL', price: 1400, max: 1, desc: '+30 SLOOP HULL IN EVERY NAVAL FIGHT.' },
    { id: 'up_cannon', cat: 'shipwright', slot: 'upgrade', up: 'cannon', name: 'HEAVY CANNONS', price: 1800, max: 1, desc: 'FASTER RELOAD AND +4 CANNON DAMAGE.' },
    { id: 'up_shovel', cat: 'equipment', slot: 'upgrade', up: 'shovel', name: 'MASTER SHOVEL', price: 450, max: 1, desc: 'DIG IN 2 STRIKES. WIDER DIG SPOT.' },
    { id: 'up_cutlass', cat: 'equipment', slot: 'upgrade', up: 'cutlass', name: 'MASTER CUTLASS', price: 700, max: 1, desc: '+1 SWORD DAMAGE IN EVERY ISLAND STAGE.' },
    /* --- shipwright: hull liveries --- */
    { id: 'hull_0', cat: 'shipwright', slot: 'hull', val: '0', name: 'CLASSIC OAK', price: 0, desc: 'PLAIN OAK HULL, WHITE CANVAS.' },
    { id: 'hull_1', cat: 'shipwright', slot: 'hull', val: '1', name: 'SOVEREIGN EMERALD', price: 750, desc: 'EMERALD CANVAS WITH GOLD TRIM.' },
    { id: 'hull_2', cat: 'shipwright', slot: 'hull', val: '2', name: 'SEA DOG CRIMSON', price: 750, desc: 'BLOOD RED CANVAS, DARK HULL.' },
    { id: 'hull_3', cat: 'shipwright', slot: 'hull', val: '3', name: 'GHOSTLY TEAL', price: 1200, desc: 'PALE TEAL CANVAS, GHOST LIGHT.' },
    { id: 'co_royal', cat: 'clothier', slot: 'coat', val: 'royal', name: 'ROYAL CAPTAIN COAT', price: 0, legend: true, desc: 'ROYAL VIOLET AND GOLD. PIRATE LEGENDS ONLY.' },
    { id: 'co_spectral', cat: 'clothier', slot: 'coat', val: 'spectral', name: 'SPECTRAL COAT', price: 0, legend: true, desc: 'WOVEN FROM GROTTO MIST. LEGEND VOYAGE REWARD.' },
    { id: 'ha_spectral', cat: 'clothier', slot: 'hat', val: 'spectral', name: 'SPECTRAL TRICORN', price: 0, legend: true, desc: 'COLD FIRE ON THE BRIM. LEGEND VOYAGE REWARD.' },
    { id: 'hull_5', cat: 'shipwright', slot: 'hull', val: '5', name: 'SPECTRAL GHOST SHIP', price: 0, legend: true, desc: 'A PALE HULL THAT SAILS ON MOONLIGHT. LEGEND REWARD.' },
    { id: 'hull_4', cat: 'shipwright', slot: 'hull', val: '4', name: 'ASHEN CHAR', price: 1500, desc: 'BLACKENED HULL FROM THE ROAR.' },
    /* --- hull classes: rank-gated refits with real handling and battle hull changes --- */
    { id: 'klass_sloop', cat: 'shipwright', slot: 'klass', val: 'sloop', name: 'SLOOP', price: 0, desc: 'SMALL AND NIMBLE. FAST TO TURN, LIGHT HULL.' },
    { id: 'klass_brigantine', cat: 'shipwright', slot: 'klass', val: 'brigantine', name: 'BRIGANTINE REFIT', price: 2600, rank: 2, desc: 'MEDIUM AND FAST. +16% SPEED, +25% BATTLE HULL. NEEDS BOSUN.' },
    { id: 'klass_galleon', cat: 'shipwright', slot: 'klass', val: 'galleon', name: 'GALLEON REFIT', price: 5600, rank: 3, desc: 'BIG AND STRONG. +60% BATTLE HULL, HEAVY STEERING. NEEDS MASTER MARINER.' },
    /* --- sail motifs: the painted cloth panel from SailMotif --- */
    { id: 'mo_none', cat: 'shipwright', slot: 'motif', val: 'none', name: 'NO SAIL MOTIF', price: 0, desc: 'PLAIN CANVAS BEHIND THE SAIL EMBLEM.' },
    { id: 'mo_bone', cat: 'shipwright', slot: 'motif', val: 'bone', name: 'HORNED SKULL MOTIF', price: 1100, desc: 'HORNED SKULL AND CROSSED RIBS IN BONE CLOTH.' },
    { id: 'mo_kraken', cat: 'shipwright', slot: 'motif', val: 'kraken', name: 'ABYSSAL EYE MOTIF', price: 1200, desc: 'COILED ARMS AND AN AMBER EYE ON DARK CLOTH.' },
    { id: 'mo_ember', cat: 'shipwright', slot: 'motif', val: 'ember', name: 'EMBER CRACK MOTIF', price: 1300, desc: 'SCORCHED WEAVE WITH CRACKS OF FIRE.' },
    { id: 'mo_spectral', cat: 'shipwright', slot: 'motif', val: 'spectral', name: 'SPECTRAL RUNE MOTIF', price: 1500, desc: 'TORN GHOST CLOTH AND GLOWING RUNES.' },
    { id: 'mo_gilded', cat: 'shipwright', slot: 'motif', val: 'gilded', name: 'GILDED KEY MOTIF', price: 1700, desc: 'A GOLD KEY AND SUN CREST ON DEEP BROWN CLOTH.' },
    { id: 'mo_parrot', cat: 'shipwright', slot: 'motif', val: 'parrot', name: 'PARROT FEATHER MOTIF', price: 1000, desc: 'A SCARLET PARROT IN A GREEN CLOTH PANEL.' },
    { id: 'mo_compass', cat: 'shipwright', slot: 'motif', val: 'compass', name: 'COMPASS ROSE MOTIF', price: 1100, desc: 'A STEEL COMPASS ROSE STITCHED ON TWILIGHT CLOTH.' },
    { id: 'mo_still', cat: 'shipwright', slot: 'motif', val: 'still', name: 'COPPER STILL MOTIF', price: 1500, desc: 'A COPPER POT-STILL AND WHEAT ON CHARRED CLOTH.' },
    { id: 'mo_vault', cat: 'shipwright', slot: 'motif', val: 'vault', name: 'VAULT-13 GEAR MOTIF', price: 1600, desc: 'COBALT CLOTH WITH A GEAR RING AND LIGHTNING BOLT.' },
    /* --- sail emblems --- */
    { id: 'em_none', cat: 'shipwright', slot: 'emblem', val: 'none', name: 'PLAIN SAILS', price: 0, desc: 'NO MARK ON THE CANVAS.' },
    { id: 'em_skull', cat: 'shipwright', slot: 'emblem', val: 'skull', name: 'SKULL EMBLEM', price: 600, desc: 'A BONE WHITE SKULL ON THE SAIL.' },
    { id: 'em_cutlass', cat: 'shipwright', slot: 'emblem', val: 'cutlass', name: 'CROSSED CUTLASSES', price: 700, desc: 'TWO BLADES, ONE CREW.' },
    { id: 'em_kraken', cat: 'shipwright', slot: 'emblem', val: 'kraken', name: 'KRAKEN SIGIL', price: 1100, desc: 'TEAL TENTACLES ACROSS THE CANVAS.' },
    { id: 'em_sun', cat: 'shipwright', slot: 'emblem', val: 'sun', name: 'GOLDEN SUN', price: 950, desc: 'THE ROAR SUN IN GOLD THREAD.' },
    /* --- figureheads --- */
    { id: 'fg_none', cat: 'shipwright', slot: 'figurehead', val: 'none', name: 'NO FIGUREHEAD', price: 0, desc: 'A CLEAN BOW.' },
    { id: 'fg_mermaid', cat: 'shipwright', slot: 'figurehead', val: 'mermaid', name: 'MERMAID FIGUREHEAD', price: 1600, desc: 'A CARVED MERMAID AT THE BOW.' },
    { id: 'fg_dragon', cat: 'shipwright', slot: 'figurehead', val: 'dragon', name: 'DRAGON FIGUREHEAD', price: 1900, desc: 'A SCALED DRAGON HEAD.' },
    { id: 'fg_skull', cat: 'shipwright', slot: 'figurehead', val: 'skull', name: 'SKULL FIGUREHEAD', price: 1300, desc: 'IT WATCHES THE HORIZON.' },
    /* --- lanterns --- */
    { id: 'ln_warm', cat: 'shipwright', slot: 'lantern', val: 'warm', name: 'WARM LANTERNS', price: 0, desc: 'STANDARD OIL LIGHT.' },
    { id: 'ln_ghost', cat: 'shipwright', slot: 'lantern', val: 'ghost', name: 'GHOST LANTERNS', price: 800, desc: 'PALE TEAL FLAME, COLD LIGHT.' },
    { id: 'ln_ember', cat: 'shipwright', slot: 'lantern', val: 'ember', name: 'EMBER LANTERNS', price: 900, desc: 'ROAR EMBERS IN A GLASS JAR.' },
    /* --- clothier --- */
    { id: 'co_crimson', cat: 'clothier', slot: 'coat', val: 'crimson', name: 'CRIMSON COAT', price: 0, desc: 'THE CLASSIC PIRATE RED.' },
    { id: 'co_emerald', cat: 'clothier', slot: 'coat', val: 'emerald', name: 'EMERALD COAT', price: 420, desc: 'SOVEREIGN GREEN WITH GOLD TRIM.' },
    { id: 'co_teal', cat: 'clothier', slot: 'coat', val: 'teal', name: 'TEAL COAT', price: 380, desc: 'SALT WORN BLUE GREEN.' },
    { id: 'co_char', cat: 'clothier', slot: 'coat', val: 'char', name: 'ASHEN COAT', price: 560, desc: 'ROAR ASH AND ORANGE THREAD.' },
    { id: 'co_ivory', cat: 'clothier', slot: 'coat', val: 'ivory', name: 'IVORY COAT', price: 500, desc: 'FOR CAPTAINS WHO LIKE THE SUN.' },
    { id: 'co_midnight', cat: 'clothier', slot: 'coat', val: 'midnight', name: 'MIDNIGHT COAT', price: 700, desc: 'NIGHT BLUE, GHOST TEAL TRIM.' },
    { id: 'ha_tricorn', cat: 'clothier', slot: 'hat', val: 'tricorn', name: 'TRICORN', price: 0, desc: 'THE PIRATE STANDARD.' },
    { id: 'ha_bandana', cat: 'clothier', slot: 'hat', val: 'bandana', name: 'HEAD BANDANA', price: 260, desc: 'RED CLOTH, GOOD IN A GALE.' },
    { id: 'ha_plume', cat: 'clothier', slot: 'hat', val: 'plume', name: "CAPTAIN'S PLUME", price: 620, desc: 'A TALL ORANGE FEATHER.' },
    { id: 'ha_crown', cat: 'clothier', slot: 'hat', val: 'crown', name: 'ASHEN CROWN', price: 1100, desc: 'TAKEN FROM A BURNED FORT.' },
    { id: 'pa_black', cat: 'clothier', slot: 'patch', val: 'black', name: 'BLACK EYE PATCH', price: 0, desc: 'LEATHER AND A STRAP.' },
    { id: 'pa_gold', cat: 'clothier', slot: 'patch', val: 'gold', name: 'GOLD EYE PATCH', price: 340, desc: 'POLISHED GOLD FOR SHOW.' },
    /* --- equipment --- */
    { id: 'up_spy', cat: 'equipment', slot: 'upgrade', up: 'spy', name: 'SPYGLASS', price: 500, max: 1, desc: 'ZOOM OUT AT SEA TO SCOUT AHEAD.' },
    { id: 'bl_steel', cat: 'equipment', slot: 'blade', val: 'steel', name: 'STEEL CUTLASS', price: 0, desc: 'HONEST STEEL, HONEST WORK.' },
    { id: 'bl_gold', cat: 'equipment', slot: 'blade', val: 'gold', name: 'GILDED CUTLASS', price: 780, desc: 'HEAVY GOLD, SLOW BUT BRIGHT.' },
    { id: 'bl_flint', cat: 'equipment', slot: 'blade', val: 'flint', name: 'FLINTLOCK SWORD', price: 640, desc: 'A DAGGER MADE FROM A GUN.' },
    { id: 'bl_bone', cat: 'equipment', slot: 'blade', val: 'bone', name: 'BONE CUTLASS', price: 900, desc: 'SKELLY BONE, STILL SHARP.' }
  ];

  function defaultOwned() {
    return { co_crimson: 1, ha_tricorn: 1, pa_black: 1, bl_steel: 1, hull_0: 1, em_none: 1, fg_none: 1, ln_warm: 1, klass_sloop: 1, mo_none: 1 };
  }
  /* v167 themed-set slots: absent on older/cloud saves, filled lazily and safely for any ship record */
  var SET_FIELDS = ['hullSet', 'sailSet', 'figSet', 'wheelSet', 'capSet', 'cannonSet'];
  function normalizeShipRecord(sh) {
    if (!sh || typeof sh !== 'object') sh = {};
    if (sh.livery === undefined || sh.livery === null) sh.livery = 0;
    if (!sh.emblem) sh.emblem = 'none';
    if (!sh.figurehead) sh.figurehead = 'none';
    if (!sh.lantern) sh.lantern = 'warm';
    if (!sh.motif) sh.motif = 'none';
    if (!sh.klass) sh.klass = 'sloop';
    SET_FIELDS.concat(['crest']).forEach(function (k) { if (sh[k] === undefined || sh[k] === null) sh[k] = ''; });
    return sh;
  }
  /* the themed set whose six layers are ALL equipped, or '' when the layers are mixed */
  function fullSetKey(sh) {
    if (!sh) return '';
    var key = sh.hullSet || '';
    if (!key) return '';
    for (var i = 1; i < SET_FIELDS.length; i++) if (sh[SET_FIELDS[i]] !== key) return '';
    return key;
  }
  function syncCrest() {
    var c = cos(), key = fullSetKey(c.ship);
    if (key && !allPartsOwned(key)) key = '';
    c.ship.crest = key;
    if (window.Crew && Crew.S && Crew.S.me && Crew.S.me.ship) Crew.S.me.ship.crest = key;
    return key;
  }
  function cos() {
    if (!Crew.S.cos) {
      Crew.S.cos = {
        owned: defaultOwned(),
        ship: { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm', motif: 'none', klass: 'sloop' },
        pirate: { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' }
      };
    }
    var c = Crew.S.cos;
    if (!c.owned) c.owned = defaultOwned();
    if (!c.owned.klass_sloop) c.owned.klass_sloop = 1;
    if (!c.owned.mo_none) c.owned.mo_none = 1;
    normalizeShipRecord(c.ship);
    if (!c.pirate) c.pirate = { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' };
    if (window.Crew && Crew.S && Crew.S.me) {
      if (!Crew.S.me.ship) {
        Crew.S.me.ship = { livery: c.ship.livery, emblem: c.ship.emblem, figurehead: c.ship.figurehead, lantern: c.ship.lantern, motif: c.ship.motif, klass: c.ship.klass };
      }
      var meS = normalizeShipRecord(Crew.S.me.ship);
      SET_FIELDS.concat(['crest']).forEach(function (k) { if (meS[k] === '') meS[k] = c.ship[k] || ''; });
    }
    return c;
  }
  function meShip() {
    if (!Crew.S.me) Crew.S.me = {};
    if (!Crew.S.me.ship) Crew.S.me.ship = { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm', motif: 'none', klass: 'sloop' };
    return Crew.S.me.ship;
  }
  /* themed sets (populated by catalog.js): key -> { name, price, rank, guild, commend, motif, emblem, crestName } */
  var SHIP_META = {};
  var PART_PREFIX = { hullset: 'sh_hull_', sailset: 'sh_sail_', figset: 'sh_fig_', wheelset: 'sh_wheel_', capset: 'sh_cap_', cannonset: 'sh_cannon_' };
  var PART_FIELD = { hullset: 'hullSet', sailset: 'sailSet', figset: 'figSet', wheelset: 'wheelSet', capset: 'capSet', cannonset: 'cannonSet' };
  var PART_SLOTS = ['hullset', 'sailset', 'figset', 'wheelset', 'capset', 'cannonset'];
  function shipPartId(slot, key) { return (PART_PREFIX[slot] || 'sh_part_') + key; }
  function shipPartIds(key) { return PART_SLOTS.map(function (sl) { return shipPartId(sl, key); }); }

  /* Rank gate shared by the shipwright, clothier and catalogue. */
  function rankIdxNow() {
    if (window.UI && UI.rankIdx) { try { return UI.rankIdx((window.Game && Game.g && Game.g.rep) || 0); } catch (e) { } }
    var rep = (window.Game && Game.g && Game.g.rep) || 0;
    if (window.Extras && Extras.legendUnlocked && Extras.legendUnlocked()) return 5;
    return rep >= 1400 ? 4 : rep >= 700 ? 3 : rep >= 320 ? 2 : rep >= 120 ? 1 : 0;
  }
  function rankLabel(n) {
    if (window.UI && UI.rankGateName) { try { return UI.rankGateName(n); } catch (e) { } }
    return ['SWAB', 'DECKHAND', 'BOSUN', 'MASTER MARINER', 'PIRATE LORD', 'PIRATE LEGEND'][n] || 'SWAB';
  }
  function reqRank(it) {
    if (!it) return 0;
    if (typeof it.rank === 'number') return it.rank;
    var p = it.price || 0;
    var n = p >= 12500 ? 5 : p >= 10000 ? 4 : p >= 6500 ? 3 : p >= 3200 ? 2 : p >= 1200 ? 1 : 0;
    var klass = it['class'] || it.klass || (it.slot === 'klass' ? it.val : '');
    if (klass === 'galleon') n = Math.max(n, 3);
    else if (klass === 'brigantine') n = Math.max(n, 2);
    return n;
  }
  function rankLocked(it) { return reqRank(it) > rankIdxNow(); }
  function rankHow(n) {
    return ['', 'EARN 120 REPUTATION', 'EARN 320 REPUTATION', 'EARN 700 REPUTATION', 'EARN 1,400 REPUTATION', 'BECOME A PIRATE LEGEND'][n] || 'EARN MORE REPUTATION';
  }
  function guildLv(id) {
    if (!window.Extras) return 0;
    if (id === 'any') { var m = 0; (Extras.GUILDS || []).forEach(function (g) { m = Math.max(m, Extras.levelOf(g.id)); }); return m; }
    return Extras.levelOf(id);
  }
  function guildNameOf(id) { if (id === 'any') return 'ANY GUILD'; return window.Extras && Extras.guildName ? Extras.guildName(id) : String(id).toUpperCase(); }
  function cmdDef(id) {
    var l = window.Cmd && Cmd.def ? Cmd.list() : [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return null;
  }
  /* Single source of truth for ship cosmetic locks. Returns null when the captain has earned the right to buy. */
  function lockInfo(it) {
    if (!it) return null;
    var r = reqRank(it);
    if (r > rankIdxNow()) {
      var rn = rankLabel(r).toUpperCase();
      var rxp = [0, 120, 320, 700, 1400][r];
      return { kind: 'rank', name: rn, tag: rxp ? 'NEEDS ' + rn + ' ' + rxp + ' XP' : 'NEEDS ' + rn, mtag: rn, msg: 'REQUIRES ' + rn + ' RANK', how: rankHow(r) };
    }
    if (it.guild) {
      var gl = it.guild.lv | 0, cur = guildLv(it.guild.id), gn = guildNameOf(it.guild.id);
      if (cur < gl) {
        var gtag = 'REQUIRES GUILD LV. ' + gl;
        return {
          kind: 'guild', guild: it.guild.id, lv: gl, name: gn, tag: gtag, mtag: 'GUILD LV ' + gl,
          msg: gtag + (it.guild.id === 'any' ? '' : ' - ' + gn),
          how: (it.guild.id === 'any' ? 'BEST GUILD LEVEL ' : gn + ' LEVEL ') + cur + '/' + gl
        };
      }
    }
    if (it.commend) {
      var have = window.Cmd && Cmd.has ? Cmd.has(it.commend) : false;
      if (!have) {
        var cd = cmdDef(it.commend), at = 0, goal = 1;
        if (cd && window.Cmd && Cmd.count) { at = Math.min(cd.goal, Cmd.count(cd.c)); goal = cd.goal; }
        return {
          kind: 'commend', id: it.commend, name: cd ? cd.n : String(it.commend).toUpperCase(),
          tag: 'COMMENDATION LOCKED', mtag: 'COMMEND LOCK',
          msg: 'COMMENDATION LOCKED: ' + (cd ? cd.n : String(it.commend).toUpperCase()),
          how: (cd ? cd.d + ' ' : '') + '(' + at + '/' + goal + ')'
        };
      }
    }
    return null;
  }

  function find(id) {
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i];
    return null;
  }
  /* Strict market aisles (v163): each row belongs to exactly one tab, decided by its SLOT, so a mis-tagged
     coat or personal tool can never leak into the Shipwright shelf. Ship upgrades stay ship-only; the Master
     Shovel / Spyglass / Cutlass are personal equipment. */
  var SHIP_UPGRADES = { speed: 1, hull: 1, cannon: 1 };
  function aisleOf(it) {
    if (!it) return null;
    var slot = it.slot;
    if (slot === 'upgrade') return SHIP_UPGRADES[it.up] ? 'shipwright' : 'equipment';
    if (slot === 'hull' || slot === 'klass' || slot === 'emblem' || slot === 'figurehead' || slot === 'motif' || slot === 'lantern') return 'shipwright';
    if (slot === 'hullset' || slot === 'sailset' || slot === 'figset' || slot === 'wheelset' || slot === 'capset' || slot === 'cannonset' || slot === 'shipset') return 'shipwright';
    if (slot === 'coat' || slot === 'hat' || slot === 'patch') return 'clothier';
    if (slot === 'blade' || slot === 'tool' || slot === 'weapon') return 'equipment';
    return null;
  }
  function byCat(cat) {
    if (cat !== 'shipwright' && cat !== 'clothier' && cat !== 'equipment') return [];
    return ITEMS.filter(function (i) {
      if (aisleOf(i) !== cat) return false;
      if (i.cat !== cat) return false;
      if (i.legend && !cos().owned[i.id]) return false;
      return true;
    });
  }
  function upgradeLevel(up) {
    var u = window.Game && Game.g ? Game.g.upgrades : null;
    if (!u) return 0;
    if (up === 'spy') return u.spy ? 1 : 0;
    return u[up] || 0;
  }
  function allPartsOwned(key) {
    var ids = shipPartIds(key), own = cos().owned;
    for (var i = 0; i < ids.length; i++) if (!own[ids[i]]) return false;
    return true;
  }
  function owned(it) {
    if (!it) return false;
    if (it.slot === 'upgrade') return upgradeLevel(it.up) >= 1 && (it.up !== 'speed' || upgradeLevel('speed') >= 3);
    if (it.slot === 'shipset' && !cos().owned[it.id]) return allPartsOwned(it.val);
    return !!cos().owned[it.id];
  }
  function equipped(it) {
    var c = cos();
    if (!it || !owned(it)) return false;
    if (it.slot === 'upgrade') return true;
    if (it.slot === 'shipset') {
      return c.ship.hullSet === it.val && c.ship.sailSet === it.val && c.ship.figSet === it.val && c.ship.wheelSet === it.val && c.ship.capSet === it.val && c.ship.cannonSet === it.val;
    }
    if (PART_FIELD[it.slot]) return c.ship[PART_FIELD[it.slot]] === it.val;
    if (it.slot === 'hull') return String(c.ship.livery) === it.val;
    if (it.slot === 'klass') return (c.ship.klass || 'sloop') === it.val;
    if (it.slot === 'emblem' || it.slot === 'figurehead' || it.slot === 'lantern' || it.slot === 'motif') return c.ship[it.slot] === it.val;
    return c.pirate[it.slot] === it.val;
  }
  function applyPartSet(slot, key) {
    var c = cos(), field = PART_FIELD[slot]; if (!field) return;
    c.ship[field] = key;
    var me = meShip(); me[field] = key;
    me.motif = c.ship.motif; me.emblem = c.ship.emblem; me.lantern = c.ship.lantern; me.figurehead = c.ship.figurehead; me.livery = c.ship.livery; me.klass = c.ship.klass;
    /* matching sail motif + emblem from the set */
    var meta = SHIP_META[key];
    if (meta) {
      if (meta.motif) { c.ship.motif = meta.motif; me.motif = meta.motif; }
      if (meta.emblem) { c.ship.emblem = meta.emblem; me.emblem = meta.emblem; }
    }
    /* the carved nameboard crest follows a COMPLETE owned set only, never one mixed-in part */
    syncCrest();
  }
  function equipSet(key, silent) {
    var meta = SHIP_META[key]; if (!meta) return false;
    PART_SLOTS.forEach(function (sl) { applyPartSet(sl, key); });
    var c = cos();
    if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    if (window.ShipRaster && ShipRaster.preloadSpec) { try { ShipRaster.preloadSpec(shipSpec()); } catch (e) { } }
    if (!silent) { Crew.save(); if (window.Game) Game.save(); }
    return true;
  }

  function buy(id) {
    var it = find(id);
    if (!it) return { ok: false, msg: 'NO SUCH ITEM' };
    if (it.legend) return { ok: false, msg: 'EARNED THROUGH THE LEGEND TRACK' };
    if (it.earn) return { ok: false, msg: 'EARN IT FROM THE GUILD' };
    var lk = lockInfo(it);
    if (lk) return { ok: false, msg: lk.msg };
    if (it.slot === 'shipset') {
      if (owned(it)) return { ok: false, msg: 'ALREADY OWNED' };
      if (!Crew.spendPersonal(it.price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' };
      shipPartIds(it.val).forEach(function (pid) { cos().owned[pid] = 1; });
      cos().owned[it.id] = 1;
      equipSet(it.val);
      return { ok: true, msg: it.name + ' FITTED' };
    }
    if (PART_FIELD[it.slot]) {
      if (cos().owned[it.id]) return { ok: false, msg: 'ALREADY OWNED' };
      if (!Crew.spendPersonal(it.price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' };
      cos().owned[it.id] = 1;
      equip(id, true);
      return { ok: true, msg: it.name + ' BOUGHT' };
    }
    if (it.slot === 'upgrade') {
      if (it.up === 'speed') {
        var lvl = upgradeLevel('speed');
        if (lvl >= 3) return { ok: false, msg: 'SAILS ALREADY AT MAX' };
        if (!Crew.spendPersonal(it.price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' };
        Game.g.upgrades.speed = lvl + 1;
        Game.save();
        return { ok: true, msg: 'SWIFT SAILS LV ' + (lvl + 1) };
      }
      if (upgradeLevel(it.up) >= 1) return { ok: false, msg: 'ALREADY OWNED' };
      var p = it.price;
      if (it.up === 'hull') p = 1400;
      if (!Crew.spendPersonal(p)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' };
      Game.g.upgrades[it.up] = 1;
      if (it.up === 'spy') {
        var b = document.getElementById('btnSpy');
        if (b) b.classList.remove('hidden');
      }
      Game.save();
      return { ok: true, msg: it.name + ' FITTED' };
    }
    if (cos().owned[it.id]) return { ok: false, msg: 'ALREADY OWNED' };
    if (!Crew.spendPersonal(it.price)) return { ok: false, msg: 'NOT ENOUGH PERSONAL GOLD' };
    cos().owned[it.id] = 1;
    equip(id, true);
    return { ok: true, msg: it.name + ' BOUGHT' };
  }

  function equip(id, silent) {
    var it = find(id);
    if (!it) return false;
    var c = cos();
    if (!c.owned[it.id] && (it.price > 0 || it.earn || it.legend) && !(it.slot === 'shipset' && allPartsOwned(it.val))) return false;
    if (it.slot === 'upgrade') return true;
    if (it.slot === 'shipset') {
      return equipSet(it.val, true);
    } else if (PART_FIELD[it.slot]) {
      applyPartSet(it.slot, it.val);
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
      if (window.ShipRaster && ShipRaster.preloadSpec) { try { ShipRaster.preloadSpec(shipSpec()); } catch (e) { } }
    } else if (it.slot === 'hull') {
      c.ship.livery = parseInt(it.val, 10) || 0;
      meShip().livery = c.ship.livery;
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    } else if (it.slot === 'klass') {
      c.ship.klass = it.val || 'sloop';
      meShip().klass = c.ship.klass;
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    } else if (it.slot === 'emblem' || it.slot === 'figurehead' || it.slot === 'lantern' || it.slot === 'motif') {
      c.ship[it.slot] = it.val;
      meShip()[it.slot] = it.val;
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    } else {
      c.pirate[it.slot] = it.val;
      Crew.S.me.cosmetics[it.slot] = it.val;
      bakePirate();
    }
    if (window.Game) Game.save();
    Crew.save();
    return true;
  }

  function palFor(kind, val) {
    if (kind === 'coat') return COAT[val] || {};
    if (kind === 'hat') return HAT[val] || {};
    if (kind === 'patch') return PATCH[val] || {};
    if (kind === 'blade') return BLADE[val] || {};
    return {};
  }

  function framePal(p) {
    p = p || cos().pirate;
    var out = {};
    var parts = [palFor('coat', p.coat), palFor('hat', p.hat), palFor('blade', p.blade)];
    parts.forEach(function (q) {
      for (var k in q) if (k !== 'name') out[k] = q[k];
    });
    out.coatKey = p.coat || 'crimson';
    out.hatKey = p.hat || 'tricorn';
    out.patch = p.patch || 'black';
    if (window.Costume && Costume.outfitFor) out.outfit = p.outfit || Costume.outfitFor(out.coatKey, out.hatKey);
    if (window.Costume && Costume.baseForLook) out.base = p.base || Costume.baseForLook();
    return out;
  }
  function keyFor(p) {
    p = p || cos().pirate;
    var b = (window.Costume && Costume.baseForLook) ? Costume.baseForLook() : '';
    return (p.coat || 'crimson') + '|' + (p.hat || 'tricorn') + '|' + (p.patch || 'black') + '|' + (p.blade || 'steel') + '|' + (p.outfit || '') + '|' + (p.base || '') + '|' + b;
  }

  function bakePirate() {
    if (window.Art && Art.bakePirateVariant) Art.bakePirateVariant(keyFor(), framePal(), palFor('patch', cos().pirate.patch).patch);
    return keyFor();
  }

  /* the sprite set for any pirate's cosmetics (friends and first mates use theirs) */
  function artFor(p) {
    p = p || cos().pirate;
    var key = keyFor(p);
    if (window.Art && Art.bakePirateVariant) {
      Art.bakePirateVariant(key, framePal(p), palFor('patch', p.patch || 'black').patch);
    }
    return window.Art ? (Art.pirateFor ? Art.pirateFor(key) : Art.pirate) : null;
  }

  /* hull class: the size sets the handling, the top speed and the battle hull */
  var SHIPCLASS = {
    sloop: { name: 'SLOOP', trait: 'SMALL AND NIMBLE', speed: 1.00, accel: 1.25, turn: 1.28, hull: 1.00 },
    brigantine: { name: 'BRIGANTINE', trait: 'MEDIUM AND FAST', speed: 1.16, accel: 1.00, turn: 0.95, hull: 1.25 },
    galleon: { name: 'GALLEON', trait: 'BIG AND STRONG', speed: 0.86, accel: 0.70, turn: 0.70, hull: 1.60 }
  };
  function shipClass(k) {
    var key = k;
    if (!key) { try { key = cos().ship.klass; } catch (e) { key = 'sloop'; } }
    return SHIPCLASS[key] || SHIPCLASS.sloop;
  }

  function shipSpec() {
    var c = cos();
    var tw = window.Extras && Extras.S && Extras.S().town ? Extras.S().town.eq : {};
    return {
      livery: c.ship.livery, emblem: c.ship.emblem, figurehead: c.ship.figurehead, lantern: c.ship.lantern, motif: c.ship.motif || 'none', klass: c.ship.klass || 'sloop',
      cannon: tw.cannon || 'iron', capstan: tw.capstan || 'oak', wheel: tw.wheel || 'oak',
      hullSet: c.ship.hullSet || '', sailSet: c.ship.sailSet || '', figSet: c.ship.figSet || '',
      wheelSet: c.ship.wheelSet || '', capSet: c.ship.capSet || '', cannonSet: c.ship.cannonSet || '', crest: c.ship.crest || ''
    };
  }
  function shipCrest() {
    var c = cos(), key = fullSetKey(c.ship);
    return (key && allPartsOwned(key)) ? key : '';
  }
  function lanternColor() {
    var l = cos().ship.lantern;
    return l === 'ghost' ? '#7ad7d7' : l === 'ember' ? '#e85d04' : '#ffbe5a';
  }
  function sailColor() {
    var L = window.Art && Art.LIVERIES ? Art.LIVERIES[cos().ship.livery] : null;
    return L ? L.sail : '#fdf6e3';
  }

  /* Full creator reset: remove every reward-granted garment, livery, figurehead and motif,
     put purchased defaults back on, and leave shop purchases alone. */
  function resetRewards() {
    var c = cos(), defs = defaultOwned(), k;
    if (window.Rewards && Rewards.register) { try { Rewards.register(); } catch (e) { } }
    ITEMS.forEach(function (it) {
      if (!it || !c.owned[it.id]) return;
      if (it.legend || it.earn || it.id === 'hull_relic') delete c.owned[it.id];
    });
    ['co_mcfly', 'ha_mcfly', 'fg_glacialcrown', 'hull_relic'].forEach(function (id) { delete c.owned[id]; });
    for (k in defs) if (defs[k]) c.owned[k] = 1;
    function ownId(id) { return !!c.owned[id]; }
    if (!ownId('co_' + c.pirate.coat)) c.pirate.coat = 'crimson';
    if (!ownId('ha_' + c.pirate.hat)) c.pirate.hat = 'tricorn';
    if (!ownId('pa_' + c.pirate.patch)) c.pirate.patch = 'black';
    if (!ownId('bl_' + c.pirate.blade)) c.pirate.blade = 'steel';
    if (!ownId('hull_' + c.ship.livery)) c.ship.livery = 0;
    if (!ownId('em_' + c.ship.emblem)) c.ship.emblem = 'none';
    if (!ownId('fg_' + c.ship.figurehead)) c.ship.figurehead = 'none';
    if (!ownId('ln_' + c.ship.lantern)) c.ship.lantern = 'warm';
    if (!ownId('mo_' + c.ship.motif)) c.ship.motif = 'none';
    if (!ownId('klass_' + c.ship.klass)) c.ship.klass = 'sloop';
    PART_SLOTS.forEach(function (sl) {
      var f = PART_FIELD[sl], key = c.ship[f];
      if (key && !allPartsOwned(key)) { c.ship[f] = ''; }
    });
    syncCrest();
    if (window.Crew && Crew.S && Crew.S.me) {
      Crew.S.me.cosmetics = { coat: c.pirate.coat, hat: c.pirate.hat, patch: c.pirate.patch, blade: c.pirate.blade };
      Crew.S.me.ship = normalizeShipRecord({ livery: c.ship.livery, emblem: c.ship.emblem, figurehead: c.ship.figurehead, lantern: c.ship.lantern, motif: c.ship.motif, klass: c.ship.klass });
      SET_FIELDS.concat(['crest']).forEach(function (k) { Crew.S.me.ship[k] = c.ship[k] || ''; });
    }
  }

  function init() {
    cos(); bakePirate();
    if (window.ShipRaster && ShipRaster.preloadSpec) { try { ShipRaster.preloadSpec(shipSpec()); } catch (e) { } }
  }

  window.Cosmetics = {
    ITEMS: ITEMS, COAT: COAT, HAT: HAT, PATCH: PATCH, BLADE: BLADE, SHIP_META: SHIP_META,
    init: init, byCat: byCat, find: find, owned: owned, equipped: equipped,
    buy: buy, equip: equip, cos: cos, shipSpec: shipSpec, shipClass: shipClass, SHIPCLASS: SHIPCLASS,
    reqRank: reqRank, rankIdxNow: rankIdxNow, rankLabel: rankLabel, rankLocked: rankLocked,
    lockInfo: lockInfo, guildLv: guildLv, guildNameOf: guildNameOf, rankHow: rankHow,
    shipPartId: shipPartId, shipPartIds: shipPartIds, shipCrest: shipCrest, allPartsOwned: allPartsOwned,
    PART_SLOTS: PART_SLOTS, PART_FIELD: PART_FIELD, normalizeShip: normalizeShipRecord, fullSetKey: fullSetKey,
    defaultOwned: defaultOwned, resetRewards: resetRewards,
    artFor: artFor, keyFor: keyFor, framePal: framePal, bakePirate: bakePirate,
    lanternColor: lanternColor, sailColor: sailColor
  };
})();
