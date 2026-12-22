/* Keg Lords — the open-sea world chart.
   Every island is a committed raster painting (maps/<slug>/ground.png or a shared seapost
   template). The World holds no procedural terrain: geometry, collision, shallow shelves,
   hotspots and the chart silhouette all come from the painting's own alpha mask in
   js/raster-islands.js. One art pixel is one world pixel. */
(function () {
  'use strict';

  var TILE = 16, CELL = 50000, GRID = 26, SIZE = CELL * GRID, N = SIZE / TILE;
  var MCELL = window.RASTER_ISLAND_CELL || 16;
  var T = {
    DEEP: 0, SHALLOW: 1, SANDBAR: 2, SAND: 3, GRASS: 4, HIGH: 5,
    PATH: 6, CLIFF: 7, DOCK: 8, BRIDGE: 9, STONE: 10, CAVE: 11, RAMP: 12, LAVA: 13, LIMESTONE: 14
  };
  var WALKABLE = {};
  WALKABLE[T.SHALLOW] = WALKABLE[T.SANDBAR] = WALKABLE[T.SAND] = WALKABLE[T.GRASS] =
    WALKABLE[T.HIGH] = WALKABLE[T.PATH] = WALKABLE[T.DOCK] = WALKABLE[T.BRIDGE] =
    WALKABLE[T.STONE] = WALKABLE[T.CAVE] = WALKABLE[T.RAMP] = true;
  WALKABLE[T.LAVA] = true;

  var RASTERS = window.RASTER_ISLANDS || {};
  var islands = [], landmarks = [], interacts = [], treasures = [], props = [];
  var geysers = [], lanterns = [], propBands = [], chart = null, spawn = null;
  var byId = {}, cellIndex = {};
  var regionField = null;
  /* chart artwork: one shared master per ground.png (192px wide) so the full chart never holds
     100+ full-resolution island bitmaps in memory. Scaled chart sprites are cached per size. */
  var ART_MASTER_W = 192, ART_MAX_LOADING = 6;
  var artCache = {}, artQueue = [], artActive = 0, spriteCache = {}, spriteCacheCount = 0;
  var SPRITE_CACHE_MAX = 1800;

  var TAVERN_NAME = {
    shore: 'THE SUNKEN SOT', ancient: 'THE DROWNED RAT',
    wilds: 'THE GILDED GOBLET', roar: 'THE ROARING GULL', frost: 'THE FROSTBITE FLAGON', sea: 'THE SEA DOG TAVERN'
  };
  var REGION_NAME = {
    shore: 'SHORES OF PLENTY', ancient: 'THE ANCIENT ISLES',
    wilds: 'THE WILDS', roar: "THE DEVIL'S ROAR", frost: 'THE FROZEN FRONTIER', sea: "NO MAN'S SEA"
  };
  var REGION_KEYS = ['shore', 'ancient', 'wilds', 'roar', 'frost'];
  var REGION_INDEX = { shore: 0, ancient: 1, wilds: 2, roar: 3, frost: 4 };
  /* central no-man's-sea islands borrow the nearest main biome for ocean colour */
  var SEA_TERRAIN = { seadog: 'shore', reapers: 'wilds' };
  var TOWN_FOOT = {
    tavern: 74, unicorn: 74, shipwright: 80, weaponsmith: 68, outfitter: 68, emporium: 74, clothier: 62,
    tent: 62, tent_treasure: 66, tent_skull: 64, tent_trade: 66, grogbarrel: 22
  };
  var TOWN_SCALE = 2.5;

  /* [id, name, kind, region, chart square, chart x, chart y] — every island has a raster map */
var ISLAND_DEFS = [
    ["plunder","PLUNDER OUTPOST","outpost","ancient","J-18",474742,875368],
    ["spire","ANCIENT SPIRE OUTPOST","outpost","ancient","Q-17",824940,825000],
    ["thieves","THIEVES' HAVEN","atoll","ancient","L-20",575090,975000],
    ["crook","CROOK'S HOLLOW","hollow","ancient","M-16",625000,775000],
    ["devil","DEVIL'S RIDGE","ridge","ancient","P-19",775000,925000],
    ["discovery","DISCOVERY RIDGE","spine","ancient","E-17",225075,825020],
    ["sharkbait","SHARK BAIT COVE","atoll","ancient","H-19",375000,925000],
    ["snake","SNAKE ISLAND","cluster","ancient","K-16",524855,774995],
    ["lookout","LOOKOUT POINT","bluff","ancient","I-20",425000,975000],
    ["booty","BOOTY ISLE","islet","ancient","K-20",524900,974965],
    ["castaway","CASTAWAY ISLE","cay","ancient","K-14",525000,675000],
    ["cutlass","CUTLASS CAY","cay","ancient","M-18",625000,874865],
    ["fools","FOOLS LAGOON","cay","ancient","I-14",425000,675000],
    ["paradise","PARADISE SPRING","spring","ancient","L-17",575000,825000],
    ["sanctuary","SANCTUARY OUTPOST","outpost","shore","F-7",275000,324976],
    ["merrick","GOLDEN SANDS OUTPOST","outpost","shore","D-10",176044,475599],
    ["galleon","GALLEON'S GRAVE OUTPOST","outpost","wilds","R-8",875000,375027],
    ["dagger","DAGGER TOOTH OUTPOST","outpost","wilds","M-8",625000,375000],
    ["morrow","MORROW'S PEAK OUTPOST","outpost","roar","V-17",1075000,825000],
    ["spoils","THE SPOILS OF PLENTY STORE","seaport","shore","B-7",75000,325000],
    ["northstar","THE NORTH STAR SEAPOST","seaport","shore","H-10",375000,475000],
    ["finest","THE FINEST TRADING POST","seaport","ancient","F-17",275000,825000],
    ["stephens","STEPHEN'S SPOILS","seaport","ancient","L-15",575000,725000],
    ["wildstore","THE WILD TREASURES STORE","seaport","wilds","O-4",725000,175000],
    ["paceseast","THREE PACES EAST SEAPOST","seaport","wilds","S-10",925000,475000],
    ["brians","BRIAN'S BAZAAR","seaport","roar","Y-12",1225000,575000],
    ["roaringtraders","ROARING TRADERS","seaport","roar","U-20",1025000,975000],
    ["keelhaul","KEEL HAUL FORT","fort","shore","C-6",125000,275000],
    ["hiddenkeep","HIDDEN SPRING KEEP","fort","shore","I-8",425000,375000],
    ["sailorsknot","SAILOR'S KNOT STRONGHOLD","fort","shore","E-14",225000,675000],
    ["lostgold","LOST GOLD FORT","fort","ancient","H-17",375000,825000],
    ["damned","FORT OF THE DAMNED","fort","ancient","L-14",575000,675000],
    ["crowsnest","THE CROW'S NEST FORTRESS","fort","ancient","O-17",725000,825000],
    ["skullkeep","SKULL KEEP","fort","wilds","P-9",775000,425000],
    ["krakenwatch","KRAKEN WATCHTOWER","fort","wilds","L-6",575000,275000],
    ["sharkfin","SHARK FIN CAMP","fort","wilds","P-5",775000,225000],
    ["molten","MOLTEN SANDS FORTRESS","fort","roar","Z-11",1275000,525000],
    ["royalcrest","ROYAL CREST FORTRESS","fort","shore","J-6",475000,275000],
    ["imperialcrown","IMPERIAL CROWN FORTRESS","fort","shore","B-11",75000,525000],
    ["ancientgold","ANCIENT GOLD FORTRESS","fort","ancient","F-19",275000,925000],
    ["brinestone","OLD BRINESTONE FORTRESS","fort","ancient","K-21",525000,1025000],
    ["traitorsfate","TRAITOR'S FATE FORTRESS","fort","wilds","S-6",925000,275000],
    ["mercysend","MERCY'S END FORTRESS","fort","wilds","P-14",775000,675000],
    ["cannoncove","CANNON COVE","large","shore","G-10",325000,475000],
    ["crescent","CRESCENT ISLE","large","shore","B-9",75000,425000],
    ["lonecove","LONE COVE","large","shore","H-6",375000,275000],
    ["mermaids","MERMAID'S HIDEAWAY","large","shore","B-13",75000,625000],
    ["sailorsbounty","SAILOR'S BOUNTY","large","shore","C-4",125000,175000],
    ["smugglers","SMUGGLERS' BAY","large","shore","F-3",275000,125000],
    ["wanderers","WANDERER'S REFUGE","large","shore","F-12",274872,575000],
    ["plundervalley","PLUNDER VALLEY","large","ancient","G-16",325000,775000],
    ["krakensfall","KRAKEN'S FALL","large","wilds","R-12",875000,575000],
    ["marauders","MARAUDER'S ARCH","large","wilds","Q-3",825000,125000],
    ["oldfaithful","OLD FAITHFUL ISLE","large","wilds","M-4",625000,175000],
    ["shipwreckbay","SHIPWRECK BAY","large","wilds","M-10",625000,475000],
    ["crookedmasts","THE CROOKED MASTS","large","wilds","O-11",725000,525000],
    ["sunkengrove","THE SUNKEN GROVE","large","wilds","P-7",775000,325000],
    ["ashenreaches","ASHEN REACHES","large","roar","V-23",1075000,1125000],
    ["fetchers","FETCHER'S REST","large","roar","V-12",1075000,575000],
    ["flintlock","FLINTLOCK PENINSULA","large","roar","W-14",1125000,675000],
    ["rubysfall","RUBY'S FALL","large","roar","Y-16",1225000,775000],
    ["devilsthirst","THE DEVIL'S THIRST","large","roar","W-21",1125000,1025000],
    ["bouldercay","BOULDER CAY","small","shore","G-5",325000,225000],
    ["whispers","LAGOON OF WHISPERS","small","shore","D-12",175000,575000],
    ["lonelyisle","LONELY ISLE","small","shore","G-8",325000,375000],
    ["picaroon","PICAROON PALMS","small","shore","I-4",425000,175000],
    ["rapier","RAPIER CAY","small","shore","D-8",175000,375000],
    ["rumrunner","RUM RUNNER ISLE","small","shore","H-9",375000,425000],
    ["saltysands","SALTY SANDS","small","shore","G-3",325000,125000],
    ["sandyshallows","SANDY SHALLOWS","small","shore","D-5",175000,225000],
    ["seadogrest","SEA DOG'S REST","small","shore","C-11",125000,525000],
    ["twingroves","TWIN GROVES","small","shore","H-11",375000,525000],
    ["barnacle","BARNACLE CAY","small","ancient","O-15",725000,725000],
    ["chicken","CHICKEN ISLE","small","ancient","I-16",425000,775000],
    ["mutineer","MUTINEER ROCK","small","ancient","N-19",675000,925000],
    ["oldsalts","OLD SALTS ATOLL","small","ancient","F-18",275000,875000],
    ["blacksand","BLACK SAND ATOLL","small","wilds","O-3",725000,125000],
    ["blackwater","BLACK WATER ENCLAVE","small","wilds","R-5",875000,225000],
    ["blindmans","BLIND MAN'S LAGOON","small","wilds","N-6",675000,275000],
    ["lastwords","ISLE OF LAST WORDS","small","wilds","O-9",725000,425000],
    ["liarsbackbone","LIAR'S BACKBONE","small","wilds","S-11",925000,525000],
    ["plight","PLUNDERER'S PLIGHT","small","wilds","Q-6",825000,275000],
    ["scurvy","SCURVY ISLEY","small","wilds","K-4",525000,175000],
    ["sharktooth","SHARK TOOTH KEY","small","wilds","P-13",775000,625000],
    ["shiver","SHIVER RETREAT","small","wilds","Q-11",825000,525000],
    ["trirock","TRI-ROCK ISLE","small","wilds","R-10",875000,475000],
    ["brimstone","BRIMSTONE ROCK","small","roar","X-18",1175000,875000],
    ["cinder","CINDER ISLET","small","roar","U-14",1025000,675000],
    ["cursewater","CURSEWATER SHORES","small","roar","Y-13",1225000,625000],
    ["flamesend","FLAME'S END","small","roar","V-19",1075000,925000],
    ["brink","THE FORSAKEN BRINK","small","roar","U-16",1025000,775000],
    ["glowstone","GLOWSTONE CAY","small","roar","Z-18",1275000,875000],
    ["magmatide","MAGMA'S TIDE","small","roar","Y-20",1225000,975000],
    ["roaringsands","ROARING SANDS","small","roar","U-21",1025000,1025000],
    ["scorched","SCORCHED PASS","small","roar","X-11",1175000,525000],
    ["rimehold","RIMEHOLD GLACIAL OUTPOST","outpost","frost","C-21",125000,1025000],
    ["frostbound","FROSTBOUND SEAPOST","seaport","frost","E-20",225000,975000],
    ["glaciersmaw","GLACIER'S MAW FORT","fort","frost","C-18",125000,875000],
    ["shatterglass","SHATTERGLASS REACH","large","frost","E-23",225000,1125000],
    ["wraithwind","WRAITHWIND SPIRE","large","frost","A-22",25000,1075000],
    ["frostfang","FROSTFANG CALDERA","large","frost","B-24",75000,1175000],
    ["driftice","DRIFTICE ISLET","small","frost","B-19",75000,925000],
    ["shivering","SHIVERING SHOALS","small","frost","D-25",175000,1225000],
    ["rimecay","RIME CAY","small","frost","A-16",25000,775000],
    ["seadog","THE GLORIOUS SEA DOG TAVERN","hideout","sea","K-11",525078,524856],
    ["reapers","THE REAPER'S HIDEOUT","large","sea","I-12",425000,575000],
  ];

  /* v254: moor in clear water below the painted SW pier (art px). The old (330,1372) sat on the pier's
     lower arm, so the sloop bow overlapped the boards. (260,1450) clears the pier/painted boat, keeps
     the survey trigger within 150 px of painted land, and holds the whole 176x68 hull on water. */
  var GOLDEN_MOOR = { ax: 260, ay: 1450 };   /* SW harbor pier mooring, art pixels (D-10 ground.png) */
  var GOLDEN_DOCK = { ax: 128, ay: 1150, aw: 332, ah: 275 }; /* painted SW L-pier */

  function cleanName(name) {
    return String(name || 'ISLAND').replace(/\s*\([A-Z]-\d+\)\s*$/, '').replace(/\s+/g, ' ').trim();
  }
  function cellX(col) { return (col.charCodeAt(0) - 65 + 0.5) * CELL; }
  function cellY(row) { return (row - 0.5) * CELL; }
  function gridCR(g) {
    var p = String(g || 'A-1').split('-');
    return { c: Math.max(0, Math.min(GRID - 1, (p[0] || 'A').charCodeAt(0) - 65)), r: Math.max(0, Math.min(GRID - 1, (parseInt(p[1], 10) || 1) - 1)) };
  }
  function label(x, y) {
    var c = Math.max(0, Math.min(GRID - 1, Math.floor(x / CELL)));
    var r = Math.max(0, Math.min(GRID - 1, Math.floor(y / CELL)));
    return String.fromCharCode(65 + c) + '-' + (r + 1);
  }
  function tierOf(is) {
    if (is.kind === 'small' || is.kind === 'seaport') return 1;
    if (is.kind === 'outpost' || is.kind === 'fort') return 2;
    return 3;
  }
  function islandById(id) { return byId[id] || null; }

  /* ---------------------------------------------------------------- chart artwork cache */
  function artEntry(url) {
    if (!url) return null;
    var e = artCache[url];
    if (!e) e = artCache[url] = { url: url, state: 0, master: null, queued: false };
    return e;
  }
  function pumpArt() {
    while (artActive < ART_MAX_LOADING && artQueue.length) {
      var url = artQueue.shift(), e = artEntry(url);
      if (!e || e.state) continue;
      e.queued = false; e.state = 1; artActive++;
      (function (entry) {
        var img = new Image();
        function finish(ok) {
          if (ok && entry.state === 1) {
            try {
              var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
              if (!iw || !ih) throw new Error('empty chart art');
              var mh = Math.max(1, Math.round(ih * ART_MASTER_W / iw));
              var c = document.createElement('canvas');
              c.width = ART_MASTER_W; c.height = mh;
              var cx = c.getContext('2d');
              cx.imageSmoothingEnabled = false;
              if (cx.mozImageSmoothingEnabled !== undefined) cx.mozImageSmoothingEnabled = false;
              if (cx.webkitImageSmoothingEnabled !== undefined) cx.webkitImageSmoothingEnabled = false;
              cx.drawImage(img, 0, 0, iw, ih, 0, 0, ART_MASTER_W, mh);
              entry.master = c; entry.state = 2;
            } catch (err) { entry.state = 3; }
          } else if (entry.state === 1) entry.state = 3;
          img.onload = img.onerror = null;
          img.src = '';
          artActive = Math.max(0, artActive - 1);
          pumpArt();
        }
        img.onload = function () { finish(true); };
        img.onerror = function () { finish(false); };
        img.decoding = 'async';
        img.src = entry.url;
      })(e);
    }
  }
  function requestArt(is) {
    var url = is && (is.artUrl || is.art);
    if (!url) return;
    var e = artEntry(url);
    if (!e || e.state || e.queued) return;
    e.queued = true; artQueue.push(url); pumpArt();
  }
  function artMaster(is) {
    var e = artEntry(is && (is.artUrl || is.art));
    if (!e) return null;
    if (e.state === 2) return e.master;
    if (!e.state && !e.queued) { e.queued = true; artQueue.push(e.url); }
    pumpArt();
    return null;
  }
  function bucketArtDims(w, h) {
    w = Math.max(4, Math.round(w)); h = Math.max(3, Math.round(h));
    var step = w <= 24 ? 1 : w <= 48 ? 2 : 4;
    return { w: Math.max(4, Math.round(w / step) * step), h: Math.max(3, Math.round(h / step) * step) };
  }
  function tintCanvas(src, col) {
    var c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  /* Cached nearest-neighbour scaled sprite from the island's real ground.png master. */
  function chartSprite(is, w, h) {
    var master = artMaster(is);
    if (!master) return null;
    var d = bucketArtDims(w, h), key = is.artUrl + '|' + d.w + 'x' + d.h;
    var hit = spriteCache[key];
    if (hit) return hit;
    var c = document.createElement('canvas'); c.width = d.w; c.height = d.h;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (g.mozImageSmoothingEnabled !== undefined) g.mozImageSmoothingEnabled = false;
    if (g.webkitImageSmoothingEnabled !== undefined) g.webkitImageSmoothingEnabled = false;
    g.drawImage(master, 0, 0, master.width, master.height, 0, 0, d.w, d.h);
    var ink = tintCanvas(c, '#0c0f12');
    var reef = tintCanvas(c, '#8fdbe6');
    var out = { canvas: c, ink: ink, reef: reef, w: d.w, h: d.h };
    if (spriteCacheCount > SPRITE_CACHE_MAX) { spriteCache = {}; spriteCacheCount = 0; }
    spriteCache[key] = out; spriteCacheCount++;
    return out;
  }
  function artStats() {
    var total = 0, loaded = 0, failed = 0, pending = 0;
    Object.keys(artCache).forEach(function (k) {
      var e = artCache[k]; total++;
      if (e.state === 2) loaded++; else if (e.state === 3) failed++; else pending++;
    });
    return { total: total, loaded: loaded, failed: failed, pending: pending, queue: artQueue.length, active: artActive };
  }

  /* ---------------------------------------------------------------- alpha masks */
  function decodeMask(mask) {
    var bin;
    if (typeof atob === 'function') bin = atob(mask);
    else if (typeof Buffer !== 'undefined') bin = Buffer.from(mask, 'base64').toString('binary');
    else return new Uint8Array(0);
    var n = bin.length, vals = new Uint8Array(n * 4);
    for (var i = 0; i < n; i++) {
      var b = bin.charCodeAt(i);
      vals[i * 4] = b & 3; vals[i * 4 + 1] = (b >> 2) & 3;
      vals[i * 4 + 2] = (b >> 4) & 3; vals[i * 4 + 3] = (b >> 6) & 3;
    }
    return vals;
  }
  function maskRaw(is, wx, wy) {
    var dx = Math.floor(wx - is.x0), dy = Math.floor(wy - is.y0);
    if (dx < 0 || dy < 0 || dx >= is.w || dy >= is.h) return 0;
    var cx = Math.floor(dx / MCELL), cy = Math.floor(dy / MCELL);
    if (cx >= is.mw) cx = is.mw - 1;
    if (cy >= is.mh) cy = is.mh - 1;
    return is._mask[cy * is.mw + cx];
  }
  function cellIsland(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= SIZE || wy >= SIZE) return null;
    var c = Math.floor(wx / CELL), r = Math.floor(wy / CELL);
    return cellIndex[r * GRID + c] || null;
  }
  function islandAtWorld(wx, wy) {
    var is = cellIsland(wx, wy);
    if (!is) return null;
    return maskRaw(is, wx, wy) === 2 ? is : null;
  }
  function tileAtWorld(wx, wy) {
    var is = cellIsland(wx, wy);
    if (!is) return T.DEEP;
    var m = maskRaw(is, wx, wy);
    return m === 2 ? T.SAND : m === 1 ? T.SHALLOW : T.DEEP;
  }

  function buildIndex() {
    byId = {}; cellIndex = {};
    for (var i = 0; i < islands.length; i++) {
      var is = islands[i];
      byId[is.id] = is;
      var cr = gridCR(is.label);
      cellIndex[cr.r * GRID + cr.c] = is;
    }
  }

  /* ---------------------------------------------------------------- region field */
  function buildRegionField() {
    var anchors = [[], [], [], [], []];
    islands.forEach(function (is) {
      if (is.decor) return;
      var rg = is.region === 'sea' ? (SEA_TERRAIN[is.id] || 'ancient') : is.region;
      var k = REGION_INDEX[rg];
      if (k === undefined) return;
      anchors[k].push([is.cx / CELL, is.cy / CELL]);
    });
    var F = new Float32Array(GRID * GRID * 5);
    for (var r = 0; r < GRID; r++) {
      for (var c = 0; c < GRID; c++) {
        var x = c + 0.5, y = r + 0.5, w = [0, 0, 0, 0, 0], sum = 0;
        for (var k = 0; k < 5; k++) {
          var best = 1e9;
          for (var i = 0; i < anchors[k].length; i++) {
            var d = Math.hypot(anchors[k][i][0] - x, anchors[k][i][1] - y);
            if (d < best) best = d;
          }
          w[k] = 1 / Math.pow(best + 0.55, 3);
          sum += w[k];
        }
        for (var q = 0; q < 5; q++) F[(r * GRID + c) * 5 + q] = w[q] / sum;
      }
    }
    for (var pass = 0; pass < 2; pass++) {
      var G2 = new Float32Array(F.length);
      for (var r2 = 0; r2 < GRID; r2++) {
        for (var c2 = 0; c2 < GRID; c2++) {
          for (var q2 = 0; q2 < 5; q2++) {
            var acc = 0, n = 0;
            for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
              var rr = Math.max(0, Math.min(GRID - 1, r2 + oy));
              var cc = Math.max(0, Math.min(GRID - 1, c2 + ox));
              acc += F[(rr * GRID + cc) * 5 + q2]; n++;
            }
            G2[(r2 * GRID + c2) * 5 + q2] = acc / n;
          }
        }
      }
      F = G2;
    }
    regionField = F;
  }
  function regionWeights(wx, wy) {
    if (!regionField) return [0, 1, 0, 0, 0];
    var u = wx / CELL - 0.5, v = wy / CELL - 0.5;
    var c0 = Math.floor(u), r0 = Math.floor(v), fu = u - c0, fv = v - r0;
    var out = [0, 0, 0, 0, 0];
    for (var dy = 0; dy < 2; dy++) for (var dx = 0; dx < 2; dx++) {
      var c = Math.max(0, Math.min(GRID - 1, c0 + dx));
      var r = Math.max(0, Math.min(GRID - 1, r0 + dy));
      var wt = (dx ? fu : 1 - fu) * (dy ? fv : 1 - fv);
      for (var k = 0; k < 5; k++) out[k] += regionField[(r * GRID + c) * 5 + k] * wt;
    }
    var sum = out[0] + out[1] + out[2] + out[3] + out[4] || 1;
    for (var q = 0; q < 5; q++) out[q] /= sum;
    return out;
  }
  function regionIndexAt(wx, wy) {
    var w = regionWeights(wx, wy), best = 0;
    for (var i = 1; i < 5; i++) if (w[i] > w[best]) best = i;
    return best;
  }
  function regionAt(wx, wy) { return REGION_KEYS[regionIndexAt(wx, wy)]; }

  /* Ocean currents: deterministic flow field. */
  function currentAt(wx, wy) {
    var a = Math.sin(wx * 0.0016 + 1.7) * 1.5 + Math.cos(wy * 0.0013 - 0.6) * 1.5;
    var m = Math.sin(wx * 0.0009 + wy * 0.0011) * 0.5 + 0.5;
    return { a: a, m: m };
  }

  /* ---------------------------------------------------------------- collision / probes */
  function isWalkable(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= SIZE || wy >= SIZE) return false;
    return WALKABLE[tileAtWorld(wx, wy)] === true;
  }
  function blocked(wx, wy, isShip) {
    if (wx < 4 || wy < 4 || wx >= SIZE - 4 || wy >= SIZE - 4) return true;
    var t = tileAtWorld(wx, wy);
    if (isShip) return t !== T.DEEP && t !== T.SHALLOW;
    return !WALKABLE[t];
  }
  function surf(wx, wy) {
    var t = tileAtWorld(wx, wy);
    if (t === T.SAND) return 'sand';
    if (t === T.SHALLOW) return 'water';
    return 'water';
  }
  function findWalkable(wx, wy, maxR) {
    maxR = maxR || 90;
    var t0 = tileAtWorld(wx, wy);
    if (t0 === T.SAND) return { x: Math.round(wx), y: Math.round(wy) };
    for (var r = 8; r <= maxR; r += 8) {
      for (var a = 0; a < 20; a++) {
        var ang = a / 20 * Math.PI * 2;
        var px = wx + Math.cos(ang) * r, py = wy + Math.sin(ang) * r;
        if (tileAtWorld(px, py) === T.SAND) return { x: Math.round(px), y: Math.round(py) };
      }
    }
    return { x: Math.round(wx), y: Math.round(wy) };
  }
  function nearestLand(x, y, maxD) {
    maxD = maxD || 96;
    for (var r = 0; r <= maxD; r += 8) {
      for (var a = 0; a < 24; a++) {
        var ang = a / 24 * Math.PI * 2;
        var px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (tileAtWorld(px, py) === T.SAND) return { x: Math.round(px), y: Math.round(py) };
      }
    }
    return null;
  }
  function nearestShore(x, y, maxD) {
    maxD = maxD || 90;
    for (var r = 0; r <= maxD; r += 8) {
      for (var a = 0; a < 24; a++) {
        var ang = a / 24 * Math.PI * 2;
        var px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (tileAtWorld(px, py) !== T.SAND) continue;
        if (tileAtWorld(px + 16, py) !== T.SAND || tileAtWorld(px - 16, py) !== T.SAND
          || tileAtWorld(px, py + 16) !== T.SAND || tileAtWorld(px, py - 16) !== T.SAND) {
          return { x: Math.round(px), y: Math.round(py) };
        }
      }
    }
    return null;
  }
  function islandAt(wx, wy) {
    var is = cellIsland(wx, wy);
    if (is) {
      var m = maskRaw(is, wx, wy);
      if (m >= 1) return is;
    }
    /* near the painted coast: scan short rings so labels and survey triggers hug the art */
    for (var r = 32; r <= 192; r += 32) {
      for (var a = 0; a < 16; a++) {
        var ang = a / 16 * Math.PI * 2;
        var px = wx + Math.cos(ang) * r, py = wy + Math.sin(ang) * r;
        var ni = cellIsland(px, py);
        if (ni && maskRaw(ni, px, py) === 2) return is || ni;
      }
    }
    return null;
  }
  function nearTown(sloop) {
    if (!sloop) return false;
    for (var i = 0; i < islands.length; i++) {
      var is = islands[i];
      if (is.kind !== 'outpost' && is.kind !== 'seaport' && is.kind !== 'hideout') continue;
      var dx = Math.max(is.x0 - sloop.x, 0, sloop.x - is.x1);
      var dy = Math.max(is.y0 - sloop.y, 0, sloop.y - is.y1);
      if (Math.hypot(dx, dy) < 620) return true;
    }
    return false;
  }
  /* A clear sailing heading near `prefer`: returns the closest direction with open water ahead. */
  function openHeading(x, y, prefer) {
    prefer = prefer || 0;
    for (var k = 0; k <= 12; k++) {
      for (var s = 0; s < 2; s++) {
        if (k === 0 && s) continue;
        var a = prefer + (s ? -1 : 1) * k * (Math.PI / 12);
        var ok = true;
        for (var d = 36; d <= 260; d += 28) {
          if (blocked(x + Math.cos(a) * d, y + Math.sin(a) * d, true)) { ok = false; break; }
        }
        if (ok) return a;
      }
    }
    return prefer;
  }

  /* ---------------------------------------------------------------- hotspot -> world anchors */
  function hostWorld(is, h) { return { x: is.x0 + h.x, y: is.y0 + h.y }; }
  function dockish(h) {
    return h.id === 'mooring' || h.id === 'dock' || h.id === 'shipwright'
      || h.id === 'eastpier' || h.id === 'trader' || h.icon === 'anchor';
  }
  function landmarkFor(is, h) {
    var w = hostWorld(is, h);
    var o = { island: is.id, x: w.x, y: w.y, name: h.name || h.id, ax: h.x, ay: h.y, id: h.id };
    if (h.id === 'tavern') { o.type = 'tavern'; o.talk = 'tavern'; o.npc = is.id === 'seadog' ? 'seadog' : 'tavern'; }
    else if (h.id === 'shipwright') { o.type = 'shipwright'; o.shop = true; o.talk = 'shipwright'; }
    else if (h.id === 'treasure') { o.type = 'tent_treasure'; o.town = 'guild:hoarders'; o.talk = 'hoarder'; }
    else if (h.id === 'skull') { o.type = 'tent_skull'; o.town = 'guild:souls'; o.talk = 'souls'; }
    else if (h.id === 'trade' || h.id === 'trading') { o.type = 'emporium'; o.talk = 'merchant'; if (h.action === 'guild') o.town = 'guild:merchant'; }
    else if (h.action === 'guild') { o.type = 'tent_trade'; o.town = 'guild:merchant'; }
    else if (h.action === 'emissary' || h.id === 'emissary') { o.type = 'emissary'; o.talk = 'emissary'; }
    else if (h.action === 'tavern') { o.type = 'tavern'; o.talk = 'tavern'; o.npc = 'tavern'; }
    else return null;
    return o;
  }
  /* Nearest clear-water spot beside a painted pier hotspot (hotspot already in world px). */
  function hullClear(px, py, rad) {
    for (var i = 0; i < 16; i++) {
      var a = i / 16 * Math.PI * 2;
      if (tileAtWorld(px + Math.cos(a) * rad, py + Math.sin(a) * rad) === T.SAND) return false;
    }
    return true;
  }
  function moorFor(is, h) {
    var w = { x: h.x, y: h.y };
    for (var r = 44; r <= 1200; r += 10) {
      for (var a = 0; a < 48; a++) {
        var ang = a / 48 * Math.PI * 2;
        var px = w.x + Math.cos(ang) * r, py = w.y + Math.sin(ang) * r;
        var t = tileAtWorld(px, py);
        if (t !== T.DEEP && t !== T.SHALLOW) continue;
        if (!hullClear(px, py, 26) || !hullClear(px, py, 34)) continue;
        if (!nearestLand(px, py, 150)) continue;
        return { x: Math.round(px), y: Math.round(py) };
      }
    }
    return null;
  }

  function buildIsland(def) {
    var id = def[0], name = cleanName(def[1]), kind = def[2], region = def[3], grid = def[4], cx = def[5], cy = def[6];
    var r = RASTERS[id];
    if (!r) return null;
    var w = r.w, h = r.h;
    var x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
    var is = {
      id: id, name: name, kind: kind, region: region, label: r.grid || grid,
      slug: r.slug, rasterSlug: r.slug, rasterOrigin: { x: cx, y: cy },
      art: r.art, artUrl: r.art, w: w, h: h,
      x: x0, y: y0, x0: x0, y0: y0, x1: x0 + w, y1: y0 + h,
      cx: cx, cy: cy, wb: { x: x0, y: y0, w: w, h: h },
      bounds: {
        x0: Math.floor(x0 / TILE), y0: Math.floor(y0 / TILE),
        x1: Math.floor((x0 + w - 1) / TILE), y1: Math.floor((y0 + h - 1) / TILE)
      },
      parts: [{ op: 'add', x: cx, y: cy, rx: w / 2, ry: h / 2, rot: 0, wob: 0, seed: 1 }],
      mw: r.mw, mh: r.mh, _mask: decodeMask(r.mask),
      hotspots: [], docks: [], landmarks: [], treasure: [], bottles: [],
      highlands: [], paths: [], plaza: [], bridges: [], dockPaths: [], carve: [],
      scatter: {}, sandbars: [], lagoons: [], lava: [], ponds: [], caves: [], ramps: [],
      decor: false, seed: 1, tier: 0, img: null, imgState: 0
    };
    is.tier = tierOf(is);
    is.tierName = is.tier === 1 ? 'SMALL' : is.tier === 2 ? 'MEDIUM' : 'LARGE';
    /* Sea Chart shield pin for the whole island (ui-pins atlas: outpost, seaport, fort, hideout, natural isle) */
    is.pin = (window.Pins && Pins.forKind) ? Pins.forKind(kind) : 'voyage';
    /* hotspots, landmarks and piers come straight from the island's own map data */
    (r.hotspots || []).forEach(function (h) {
      var hw = hostWorld(is, h);
      var hs = { id: h.id, name: h.name, sub: h.sub, action: h.action, icon: h.icon, cat: h.cat, ax: h.x, ay: h.y, x: hw.x, y: hw.y };
      hs.pin = (window.Pins && Pins.forHotspot) ? Pins.forHotspot(hs) : 'voyage';
      is.hotspots.push(hs);
      var lm = landmarkFor(is, h);
      if (lm) is.landmarks.push(lm);
      if (dockish(h)) is.docks.push({ x: hw.x - 24, y: hw.y - 24, w: 48, h: 48, ax: h.x, ay: h.y });
    });
    if (!is.docks.length && is.hotspots.length) {
      var h0 = is.hotspots[0];
      is.docks.push({ x: h0.x - 24, y: h0.y - 24, w: 48, h: 48, ax: h0.x, ay: h0.y });
    }
    /* hand-calibrated Golden Sands SW harbor pier + mooring on ground.png */
    if (id === 'merrick') {
      is.docks.unshift({
        x: x0 + GOLDEN_DOCK.ax, y: y0 + GOLDEN_DOCK.ay, w: GOLDEN_DOCK.aw, h: GOLDEN_DOCK.ah,
        ax: GOLDEN_DOCK.ax + GOLDEN_DOCK.aw / 2, ay: GOLDEN_DOCK.ay + GOLDEN_DOCK.ah / 2, sw: true
      });
      is.startPoint = { x: x0 + 320, y: y0 + 1260 };     /* SW islet walkway beside the pier */
    } else {
      var sp = is.docks.length ? is.docks[0] : null;
      if (sp) is.startPoint = { x: sp.x + sp.w / 2, y: sp.y + sp.h / 2 };
    }
    /* painterly treasure spots: every dig hotspot plus deterministic land-cell fallbacks */
    var digs = is.hotspots.filter(function (h) { return h.action === 'dig'; });
    digs.forEach(function (h) { is.treasure.push([h.x, h.y]); });
    if (is.treasure.length < 3) {
      var cells = [];
      for (var i = 0; i < is._mask.length && cells.length < 90; i += 7) if (is._mask[i] === 2) cells.push(i);
      for (var k = 0; cells.length && is.treasure.length < 3; k++) {
        var ci = cells[Math.floor(cells.length * (0.23 + k * 0.31)) % cells.length];
        var ccx = ci % is.mw, ccy = (ci / is.mw) | 0;
        var wx = is.x0 + ccx * MCELL + MCELL / 2, wy = is.y0 + ccy * MCELL + MCELL / 2;
        var dupe = is.treasure.some(function (t) { return Math.hypot(t[0] - wx, t[1] - wy) < 160; });
        if (!dupe) is.treasure.push([wx, wy]);
        if (k > 12) break;
      }
    }
    return is;
  }

  function init() {
    islands.length = 0; landmarks.length = 0; interacts.length = 0;
    treasures.length = 0; props.length = 0; geysers.length = 0; lanterns.length = 0;
    propBands = []; chart = null; spawn = null; byId = {}; cellIndex = {};
    ISLAND_DEFS.forEach(function (def) {
      var is = buildIsland(def);
      if (is) islands.push(is);
    });
    buildIndex();
    buildRegionField();
    /* Load the actual ground.png artwork for every charted island. Outposts and great isles
       decode first so the main names and ports appear as soon as the chart opens. */
    artQueue.length = 0;
    var loadOrder = islands.filter(function (is) { return !is.decor; }).slice().sort(function (a, b) {
      function rank(i) { return (i.kind === 'outpost' || i.kind === 'hideout') ? 0 : (i.kind === 'fort' || i.tier >= 3) ? 1 : i.kind === 'seaport' ? 2 : 3; }
      return rank(a) - rank(b);
    });
    loadOrder.forEach(function (is) { requestArt(is); });

    /* second pass: mooring points (needs every mask indexed for water probes) */
    islands.forEach(function (is) {
      if (is.id === 'merrick') {
        is.sx = is.x0 + GOLDEN_MOOR.ax; is.sy = is.y0 + GOLDEN_MOOR.ay;
        is.moor = { x: is.sx, y: is.sy };
        var swDock = is.docks[0];
        is.harbour = { x: is.sx, y: is.sy, dir: Math.PI / 2, dock: swDock };
      } else {
        var anchor = null, best = -1;
        is.hotspots.forEach(function (h) {
          var sc = h.id === 'mooring' ? 4 : h.id === 'shipwright' ? 3 : h.id === 'dock' ? 3 : h.id === 'eastpier' ? 2 : (h.icon === 'anchor' ? 2 : 0);
          if (sc > best) { best = sc; anchor = h; }
        });
        if (!anchor && is.hotspots.length) anchor = is.hotspots[0];
        var m = anchor ? moorFor(is, anchor) : null;
        if (!m) m = { x: is.cx, y: is.y1 + 80 };
        is.sx = m.x; is.sy = m.y; is.moor = { x: m.x, y: m.y };
        is.harbour = { x: m.x, y: m.y, dir: Math.PI / 2 };
      }
      is.landmarks.forEach(function (lm) {
        landmarks.push(lm);
        /* emissaries keep a reference on their outpost too */
        if (lm.type === 'emissary') is.emissary = lm;
      });
      is.treasure.forEach(function (t, ti) {
        treasures.push({ id: is.id + '_' + ti, island: is.id, x: t[0], y: t[1], tier: is.tier });
      });
      if (!is.startPoint) {
        var f = findWalkable(is.cx, is.cy, Math.max(is.w, is.h));
        is.startPoint = f;
      }
      /* seed optional props array stays empty: the painting owns every pixel */
      is.bottles = [];
    });
    /* prop band shells kept for legacy consumers */
    for (var b = 0; b < 20; b++) propBands.push([]);

    var pl = islandById('plunder') || islands[0];
    if (pl) {
      var walk = findWalkable(pl.sx + 40, pl.sy - 40, 420);
      var ang = openHeading(pl.sx, pl.sy, 0.4);
      spawn = {
        x: pl.sx, y: pl.sy, angle: ang,
        walk: { x: walk.x, y: walk.y },
        island: pl.id
      };
    }
    bakeChart();
  }

  /* ---------------------------------------------------------------- chart ocean */
  function bakeChart() {
    var c = document.createElement('canvas');
    c.width = 550; c.height = 550;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    var img = g.createImageData(550, 550);
    var d = img.data;
    /* GBA chart seas: readable regional tints, calm enough for bone labels and painted islands. */
    var REG_COL = [
      { sea: [32, 118, 158] },
      { sea: [24, 80, 114] },
      { sea: [45, 64, 78] },
      { sea: [78, 34, 32] },
      { sea: [22, 54, 78] }
    ];
    for (var py = 0; py < 550; py++) {
      for (var px = 0; px < 550; px++) {
        var wxr = px / 550 * SIZE, wyr = py / 550 * SIZE;
        var P0 = REG_COL[regionIndexAt(wxr, wyr)] || REG_COL[0];
        var col = P0.sea;
        /* sparse 1px wave flecks: enough texture to read as sea, never noisy under labels */
        if ((px * 7 + py * 5) % 37 === 0) col = [Math.min(255, col[0] + 12), Math.min(255, col[1] + 16), Math.min(255, col[2] + 18)];
        var o = (py * 550 + px) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    chart = c;
  }

  window.World = {
    TILE: TILE, SIZE: SIZE, N: N, T: T, CELL: CELL, GRID: GRID, REGION_NAME: REGION_NAME, REGION_KEYS: REGION_KEYS,
    cleanName: cleanName,
    artMaster: artMaster,
    chartSprite: chartSprite,
    bucketArtDims: bucketArtDims,
    artStats: artStats,
    artRequest: requestArt,
    chartManifest: function () {
      return islands.filter(function (is) { return !is.decor; }).map(function (is) {
        return { id: is.id, name: is.name, grid: is.label, slug: is.slug, artUrl: is.artUrl, region: is.region, kind: is.kind };
      });
    },
    TOWN_FOOT: TOWN_FOOT, TOWN_SCALE: TOWN_SCALE, TAVERN_NAME: TAVERN_NAME, ISLAND_TABLE: ISLAND_DEFS,
    regionField: function () { return regionField; },
    regionWeights: regionWeights, regionIndexAt: regionIndexAt, regionAt: regionAt,
    get geysers() { return geysers; },
    get lanterns() { return lanterns; },
    islands: islands, landmarks: landmarks, interacts: interacts, treasures: treasures,
    props: props, propBands: propBands,
    get chart() { return chart; },
    get spawn() { return spawn; },
    init: init,
    at: tileAtWorld,
    tileAt: tileAtWorld,
    chunkStats: function () { return { cached: islands.length, generated: 0, hits: 0, solids: 0 }; },
    islandAt: islandAt,
    islandNear: islandAt,
    isWalkable: isWalkable,
    blocked: blocked,
    surf: surf,
    findWalkable: findWalkable,
    nearestShore: nearestShore,
    nearestLand: nearestLand,
    islandById: islandById,
    tierOf: tierOf,
    islandsInView: function (x0, y0, x1, y1) {
      var out = [];
      for (var i = 0; i < islands.length; i++) {
        var is = islands[i];
        if (is.decor || !is.bounds) continue;
        if (is.x1 < x0 || is.x0 > x1 || is.y1 < y0 || is.y0 > y1) continue;
        out.push(is);
      }
      return out;
    },
    label: label,
    /* 24x24 shield pin ids for islands, hotspots and the Sea Chart legend */
    pinForKind: function (kind) { return (window.Pins && Pins.forKind) ? Pins.forKind(kind) : 'voyage'; },
    pinForIsland: function (is) { return (is && is.pin) || ((window.Pins && Pins.forKind) ? Pins.forKind(is && is.kind) : 'voyage'); },
    pinForHotspot: function (h) { return (h && h.pin) || ((window.Pins && Pins.forHotspot) ? Pins.forHotspot(h) : 'voyage'); },
    compOf: function (wx, wy) {
      var is = islandAtWorld(wx, wy);
      return is ? islands.indexOf(is) : -1;
    },
    nearTown: nearTown,
    openHeading: openHeading,
    currentAt: currentAt,
    getChart: function () { return chart; }
  };
})();
