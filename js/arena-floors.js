/* Keg Lords — arena floor catalog (js/arena-floors.js).
   Pure data plus collision queries; js/boss-arena.js paints and plays whatever is listed here.
   All coordinates are local to the floor's top-left corner, in buffer pixels.
     w, h      floor bounds (the perimeter wall sits just outside)
     blocks    carved-out areas: kind 'wall' (raised masonry, stops shots) or 'pit' (shots fly over)
     boss/hero spawn points; props [type, x, y]; braziers [x, y]
     exit      where the doorway arches are painted along the top wall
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
      props: [['pillar', 150, 130], ['pillar', 370, 130], ['pillar', 150, 252], ['pillar', 370, 252],
        ['keg', 322, 130], ['barrel', 80, 196], ['crate', 440, 196]]
    },
    nave: {
      name: 'TWIN-AISLE NAVE', w: 520, h: 480, blocks: [],
      boss: [260, 190], hero: [260, 340], exit: [70, 260, 450],
      braziers: [[12, 12], [508, 12], [12, 468], [508, 468]],
      props: [['pillar', 140, 120], ['pillar', 380, 120], ['pillar', 140, 244], ['pillar', 380, 244],
        ['pillar', 140, 368], ['pillar', 380, 368], ['keg', 198, 192], ['crate', 62, 300], ['barrel', 460, 196]]
    },
    cove: {
      name: 'SMUGGLER COVE', w: 640, h: 420,
      blocks: [{ x: 0, y: 0, w: 208, h: 164, kind: 'wall' }, { x: 440, y: 268, w: 44, h: 152, kind: 'wall' }],
      boss: [372, 160], hero: [270, 298], exit: [300, 440, 570],
      braziers: [[220, 12], [628, 12], [12, 408], [628, 408], [12, 176]],
      props: [['pillar', 296, 104], ['pillar', 552, 250], ['keg', 314, 186], ['crate', 92, 280], ['barrel', 560, 96], ['crate', 384, 360]]
    },
    ring: {
      name: 'SUNKEN RING', w: 560, h: 440, blocks: corners(560, 440, [[128, 32, 0], [96, 32, 32], [64, 32, 64], [32, 32, 96]]),
      boss: [280, 150], hero: [280, 300], exit: [200, 280, 360],
      braziers: [[142, 14], [418, 14], [142, 426], [418, 426]],
      props: [['pillar', 180, 160], ['pillar', 380, 160], ['pillar', 180, 300], ['pillar', 380, 300],
        ['keg', 340, 180], ['barrel', 66, 220], ['crate', 494, 220]]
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
