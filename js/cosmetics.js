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
    if (!c.ship) c.ship = { livery: 0, emblem: 'none', figurehead: 'none', lantern: 'warm', motif: 'none', klass: 'sloop' };
    if (!c.ship.motif) c.ship.motif = 'none';
    if (!c.ship.klass) c.ship.klass = 'sloop';
    if (!c.pirate) c.pirate = { coat: 'crimson', hat: 'tricorn', patch: 'black', blade: 'steel' };
    return c;
  }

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
  function owned(it) {
    if (!it) return false;
    if (it.slot === 'upgrade') return upgradeLevel(it.up) >= 1 && (it.up !== 'speed' || upgradeLevel('speed') >= 3);
    return !!cos().owned[it.id];
  }
  function equipped(it) {
    var c = cos();
    if (!it || !owned(it)) return false;
    if (it.slot === 'upgrade') return true;
    if (it.slot === 'hull') return String(c.ship.livery) === it.val;
    if (it.slot === 'klass') return (c.ship.klass || 'sloop') === it.val;
    if (it.slot === 'emblem' || it.slot === 'figurehead' || it.slot === 'lantern' || it.slot === 'motif') return c.ship[it.slot] === it.val;
    return c.pirate[it.slot] === it.val;
  }

  function buy(id) {
    var it = find(id);
    if (!it) return { ok: false, msg: 'NO SUCH ITEM' };
    if (it.legend) return { ok: false, msg: 'EARNED THROUGH THE LEGEND TRACK' };
    if (it.earn) return { ok: false, msg: 'EARN IT FROM THE GUILD' };
    if (rankLocked(it)) return { ok: false, msg: 'NEEDS ' + rankLabel(reqRank(it)) };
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
    if (!c.owned[it.id] && (it.price > 0 || it.earn || it.legend)) return false;
    if (it.slot === 'upgrade') return true;
    if (it.slot === 'hull') {
      c.ship.livery = parseInt(it.val, 10) || 0;
      Crew.S.me.ship.livery = c.ship.livery;
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    } else if (it.slot === 'klass') {
      c.ship.klass = it.val || 'sloop';
      Crew.S.me.ship.klass = c.ship.klass;
      if (window.Art) Art.bakeSloop(c.ship.livery, shipSpec());
    } else if (it.slot === 'emblem' || it.slot === 'figurehead' || it.slot === 'lantern' || it.slot === 'motif') {
      c.ship[it.slot] = it.val;
      Crew.S.me.ship[it.slot] = it.val;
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
    return { livery: c.ship.livery, emblem: c.ship.emblem, figurehead: c.ship.figurehead, lantern: c.ship.lantern, motif: c.ship.motif || 'none', klass: c.ship.klass || 'sloop', cannon: tw.cannon || 'iron', capstan: tw.capstan || 'oak', wheel: tw.wheel || 'oak' };
  }
  function lanternColor() {
    var l = cos().ship.lantern;
    return l === 'ghost' ? '#7ad7d7' : l === 'ember' ? '#e85d04' : '#ffbe5a';
  }
  function sailColor() {
    var L = window.Art && Art.LIVERIES ? Art.LIVERIES[cos().ship.livery] : null;
    return L ? L.sail : '#fdf6e3';
  }

  function init() { cos(); bakePirate(); }

  window.Cosmetics = {
    ITEMS: ITEMS, COAT: COAT, HAT: HAT, PATCH: PATCH, BLADE: BLADE,
    init: init, byCat: byCat, find: find, owned: owned, equipped: equipped,
    buy: buy, equip: equip, cos: cos, shipSpec: shipSpec, shipClass: shipClass, SHIPCLASS: SHIPCLASS,
    reqRank: reqRank, rankIdxNow: rankIdxNow, rankLabel: rankLabel, rankLocked: rankLocked,
    defaultOwned: defaultOwned,
    artFor: artFor, keyFor: keyFor, framePal: framePal, bakePirate: bakePirate,
    lanternColor: lanternColor, sailColor: sailColor
  };
})();
