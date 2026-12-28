/* Keg Lords — arena floor catalog (js/arena-floors.js).
   Pure data plus collision queries; js/boss-arena.js paints and plays whatever is listed here.
   All coordinates are local to the floor's top-left corner, in buffer pixels.
     w, h      floor bounds (the perimeter wall sits just outside)
     blocks    carved-out areas: kind 'wall' (raised masonry, stops shots) or 'pit' (shots fly over)
     boss/hero spawn points; props [type, x, y]; braziers [x, y]
     exit      where the doorway arches are painted along the top wall
     style     base floor: 'flag' stones, 'temple' tiles or ship 'planks'
     dress     flat set dressing baked into the floor, never collides:
                 { k: kind, x, y, w, h, r, n, lair: true (boss fights only) }
   'stack' and 'barrels' props are solid, breakable cover clusters; hunts keep them
   and the pillars (no kegs), so every floor needs at least 4 non-keg props.
   To add a shape, add an entry and check it with ArenaFloors.validate(id). */
(function () {
  'use strict';

  function corners(w, h, steps) {
    var out = [];
    for (var i = 0; i < steps.length; i++) {
      var sw = steps[i][0], sh = steps[i][1], y = steps[i][2];
      out.push({ x: 0, y: y, w: sw, h: sh, kind: 'pit' }, { x: w - sw, y: y, w: sw, h: sh, kind: 'pit' },
        { x: 0, y: h - y - sh, w: sw, h: sh, kind: 'pit' }, { x: w - sw, y: h - y - sh, w: sw, h: sh, kind: 'pit' });
    }
    return out;
  }

  var CATALOG = {
    vault: {
      name: 'VAULT HALL', w: 520, h: 360, blocks: [],
      boss: [260, 120], hero: [260, 270], exit: [130, 260, 390],
      braziers: [[12, 12], [508, 12], [12, 348], [508, 348]],
      props: [['pillar', 150, 130], ['pillar', 370, 130], ['keg', 322, 130], ['stack', 104, 248], ['barrels', 424, 236]],
      style: 'flag',
      dress: [
        { k: 'runner', x: 226, y: 14, w: 68, h: 332, lair: true },
        { k: 'coins', x: 44, y: 120, r: 26, n: 22, lair: true }, { k: 'coins', x: 486, y: 290, r: 30, n: 30, lair: true },
        { k: 'coins', x: 170, y: 338, r: 40, n: 14, lair: true }, { k: 'coins', x: 392, y: 34, r: 34, n: 12, lair: true },
        { k: 'table', x: 430, y: 92, lair: true }, { k: 'cracks', x: 96, y: 92, r: 30 }, { k: 'cracks', x: 392, y: 296, r: 34 },
        { k: 'cracks', x: 178, y: 206, r: 18 }, { k: 'rubble', x: 40, y: 320, r: 20, n: 9 }, { k: 'rubble', x: 478, y: 148, r: 14, n: 6 }
      ]
    },
    nave: {
      name: 'TWIN-AISLE NAVE', w: 520, h: 480, blocks: [],
      boss: [260, 190], hero: [260, 340], exit: [70, 260, 450],
      braziers: [[12, 12], [508, 12], [12, 468], [508, 468]],
      props: [['pillar', 140, 130], ['pillar', 380, 130], ['pillar', 140, 316], ['keg', 198, 192], ['stack', 396, 252], ['barrels', 88, 408]],
      style: 'temple',
      dress: [
        { k: 'drain', x: 86, y: 16, w: 12, h: 372 }, { k: 'drain', x: 422, y: 120, w: 12, h: 344 },
        { k: 'plinth', x: 382, y: 372 }, { k: 'plinth', x: 62, y: 236, lair: true }, { k: 'rubble', x: 408, y: 384, r: 26, n: 14 },
        { k: 'rubble', x: 44, y: 214, r: 18, n: 8 }, { k: 'web', x: 0, y: 0, r: 56 }, { k: 'web', x: 520, y: 0, r: 40 },
        { k: 'web', x: 520, y: 480, r: 52 }, { k: 'dust', x: 250, y: 420, r: 60 }, { k: 'dust', x: 470, y: 70, r: 44 },
        { k: 'cracks', x: 318, y: 268, r: 28 }, { k: 'cracks', x: 160, y: 66, r: 22 }, { k: 'bones', x: 470, y: 320 }
      ]
    },
    cove: {
      name: 'SMUGGLER COVE', w: 640, h: 420,
      blocks: [{ x: 0, y: 0, w: 208, h: 164, kind: 'wall' }, { x: 440, y: 268, w: 44, h: 152, kind: 'wall' }],
      boss: [372, 160], hero: [270, 298], exit: [300, 440, 570],
      braziers: [[220, 12], [628, 12], [12, 408], [628, 408], [12, 176]],
      props: [['pillar', 296, 104], ['keg', 314, 186], ['stack', 100, 278], ['barrels', 562, 112], ['stack', 384, 362]],
      style: 'planks',
      dress: [
        { k: 'surf', x: 0, y: 164, w: 46, h: 256, side: 'left' }, { k: 'surf', x: 0, y: 380, w: 440, h: 40, side: 'bottom' },
        { k: 'surf', x: 484, y: 380, w: 156, h: 40, side: 'bottom' },
        { k: 'sand', x: 230, y: 26, r: 54 }, { k: 'sand', x: 606, y: 340, r: 46 }, { k: 'sand', x: 66, y: 196, r: 36 },
        { k: 'net', x: 514, y: 176, w: 84, h: 60 }, { k: 'net', x: 130, y: 318, w: 62, h: 44 },
        { k: 'lantern', x: 222, y: 150 }, { k: 'lantern', x: 496, y: 262 }, { k: 'lantern', x: 608, y: 40 },
        { k: 'rubble', x: 452, y: 250, r: 22, n: 10 }, { k: 'bones', x: 580, y: 300 }, { k: 'cracks', x: 250, y: 236, r: 22 }
      ]
    },
    ring: {
      name: 'SUNKEN RING', w: 560, h: 440, blocks: corners(560, 440, [[128, 32, 0], [96, 32, 32], [64, 32, 64], [32, 32, 96]]),
      boss: [280, 150], hero: [280, 300], exit: [200, 280, 360],
      braziers: [[142, 14], [418, 14], [142, 426], [418, 426]],
      props: [['pillar', 180, 160], ['pillar', 380, 304], ['keg', 340, 180], ['stack', 164, 318], ['barrels', 448, 176]],
      style: 'flag', inlay: true,
      dress: [
        { k: 'scorch', x: 112, y: 150, r: 44 }, { k: 'scorch', x: 430, y: 268, r: 52 }, { k: 'scorch', x: 244, y: 384, r: 34 },
        { k: 'fissure', x: 70, y: 196, w: 96, h: 56 }, { k: 'fissure', x: 372, y: 62, w: 80, h: 44 }, { k: 'fissure', x: 392, y: 366, w: 92, h: -40 },
        { k: 'bones', x: 98, y: 290 }, { k: 'bones', x: 446, y: 118 }, { k: 'bones', x: 318, y: 398 },
        { k: 'rubble', x: 150, y: 80, r: 24, n: 12 }, { k: 'rubble', x: 470, y: 300, r: 18, n: 8 }, { k: 'cracks', x: 224, y: 232, r: 20 }
      ]
    }
  };
  var ORDER = ['vault', 'nave', 'cove', 'ring'];
  var BOSS_FLOOR = { gilded: 'vault', shadow: 'nave', ashen: 'ring' };

  function get(id) { return CATALOG[id] || CATALOG.vault; }
  function hashStr(s) {
    var n = 2166136261;
    for (var i = 0; i < s.length; i++) { n ^= s.charCodeAt(i); n = Math.imul(n, 16777619) >>> 0; }
    return n;
  }
  /* Bosses keep one room each; a hunt picks by island so the same isle always gives the same ground. */
  function pick(variant, hunt, forced) {
    if (forced && CATALOG[forced]) return forced;
    if (hunt) return ORDER[hashStr(String(hunt.key || hunt.name || '')) % ORDER.length];
    return BOSS_FLOOR[variant] || 'vault';
  }
  /* Is a footprint centred near (x,y) standing in a carved-out area? Margins keep sprites off the edges:
     more room is needed south of a block, where a figure's head would cross its front face. */
  function blockAt(def, x, y, side, above, below) {
    var list = def.blocks;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (x > b.x - side && x < b.x + b.w + side && y > b.y - above && y < b.y + b.h + below) return b;
    }
    return null;
  }
  /* Structural check on a 4px grid: spawns and props stand on floor, and all of it connects to the hero spawn. */
  function validate(id) {
    var d = get(id), errs = [], step = 4, cols = Math.floor(d.w / step) + 1;
    function open(x, y) { return x >= 10 && x <= d.w - 10 && y >= 18 && y <= d.h - 8 && !blockAt(d, x, y, 10, 8, 18); }
    var seen = {}, queue = [[Math.round(d.hero[0] / step), Math.round(d.hero[1] / step)]], count = 0;
    while (queue.length) {
      var c = queue.pop(), k = c[1] * cols + c[0];
      if (seen[k] || !open(c[0] * step, c[1] * step)) continue;
      seen[k] = 1; count++;
      queue.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
    var total = 0;
    for (var y = 0; y <= d.h; y += step) for (var x = 0; x <= d.w; x += step) if (open(x, y)) total++;
    if (count !== total) errs.push('unreachable floor cells: ' + (total - count));
    [['boss', d.boss], ['hero', d.hero]].forEach(function (s) { if (!open(s[1][0], s[1][1])) errs.push(s[0] + ' spawn blocked'); });
    d.props.forEach(function (p) { if (!open(p[1], p[2])) errs.push(p[0] + ' prop off the floor at ' + p[1] + ',' + p[2]); });
    return { id: id, ok: errs.length === 0, errors: errs, cells: count };
  }

  window.ArenaFloors = { CATALOG: CATALOG, ORDER: ORDER, get: get, pick: pick, blockAt: blockAt, validate: validate };
})();
