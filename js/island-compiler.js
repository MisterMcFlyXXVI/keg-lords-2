/* GBA Island Compiler — one data-driven pipeline for every traced island.
 *
 * Blueprint schema (worldMap.json -> "<grid>".blueprint):
 *   transform   { C:[cx,cy], K, SP }        one linear transform, picture px -> world px
 *   sandPolys   { main, north, se, stack }  sand landmasses (picture px)
 *   barePolys   [poly]                      land that is bare limestone (sea stacks)
 *   turfPolys   [poly]                      inland grass (picture px)
 *   lagoonPolys [poly]                      shallow turquoise water (picture px)
 *   cliffTiers  [{ id, poly, sort, moss, foam, cuts, cutWalks }]
 *   piers       { decks:[[x0,y0,x1,y1]], walks:[[[x,y]..,width]] }
 *   bridges     { decks, walks }            same shape, painted as bridge planks
 *   buildings   [{ type, x, y, art, block:[w,h], talk, shop, sell, town, name }]
 *   boulders    [[x,y]]                     loose beach rocks
 *   palms       [[x,y]]
 *   props       { ferns, barrels, crates, campfires, firepit, tents, trestle }
 *   start, moor
 *
 * Compile -> runtime plan (parts, cliffs, docks, landmarks, props, rock sprites)
 *          + a pre-baked 480x320-friendly GBA terrain layer (1px outlines,
 *            dithered turf transition bands, 2px contact shadows).
 *
 * world = origin + (picture - C) * K. Nothing else transforms pixels.
 */
(function () {
  'use strict';
  var IC = {};

  /* ---- blueprint registry: filled from worldMap.json when the page is served over HTTP ---- */
  IC.MAP = {};
  IC.SCHEMA = ['transform', 'sandPolys', 'barePolys', 'turfPolys', 'lagoonPolys', 'cliffTiers', 'piers', 'bridges',
    'buildings', 'boulders', 'palms', 'props', 'start', 'moor'];
  function loadMap() {
    try {
      if (!window.XMLHttpRequest) return;
      var x = new XMLHttpRequest();
      x.open('GET', 'worldMap.json', false);
      x.send(null);
      if (x.status !== 200 && x.status !== 0) return;
      var doc = JSON.parse(x.responseText || '{}');
      Object.keys(doc).forEach(function (k) {
        if (doc[k] && doc[k].blueprint && doc[k].blueprint.transform) IC.MAP[k] = doc[k].blueprint;
      });
    } catch (e) { /* file:// or blocked fetch: the caller can pass a trace fallback */ }
  }
  loadMap();

  /* ---- geometry ---- */
  function inPoly(pts, x, y) {
    var c = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - dx * u, py - ay - dy * u);
  }
  function bboxOf(polys) {
    var x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12;
    polys.forEach(function (pts) {
      pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    });
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  /* ---- normalized blueprint from the older SANCTUARYTRACE shape ---- */
  function specFromTrace(TR) {
    return {
      transform: { C: TR.C, K: TR.K, SP: TR.SP },
      sandPolys: { main: TR.main, north: TR.north, se: TR.se, stack: TR.stack },
      barePolys: [TR.stack],
      turfPolys: TR.grass,
      lagoonPolys: TR.lagoons || [],
      cliffTiers: TR.rocks.map(function (rk) { return { id: rk.id, poly: rk.poly, sort: rk.sort, moss: rk.moss || 0, foam: rk.foam || 0, cuts: TR.cuts, cutWalks: TR.cutWalks }; }),
      piers: { decks: TR.decks, walks: TR.walks },
      bridges: { decks: [], walks: [] },
      trails: TR.trails,
      buildings: TR.buildings,
      boulders: TR.boulders || [],
      palms: TR.palms || [],
      props: { ferns: TR.ferns, barrels: TR.barrels, crates: TR.crates, campfires: TR.campfires, firepit: TR.firepit, tents: TR.tents, trestle: TR.trestle, flag: TR.flag, rowboat: TR.rowboat },
      sandbars: TR.sandbars, treasure: TR.treasure, bottles: TR.bottles,
      start: TR.start, moor: TR.moor
    };
  }

  function polyPart(w, reef) {
    var bb = bboxOf([w]);
    var cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    return {
      op: 'add', x: cx, y: cy, rx: (bb.x1 - bb.x0) / 2, ry: (bb.y1 - bb.y0) / 2, rot: 0, wob: 0, seed: 1, reef: reef || 90,
      poly: w.map(function (p) { return [p[0] - cx, p[1] - cy]; }),
      bx0: bb.x0 - cx, bx1: bb.x1 - cx, by0: bb.y0 - cy, by1: bb.y1 - cy
    };
  }
  function polyBox(pts) { var b = bboxOf([pts]); return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, pts: pts }; }

  /* ---- compile one blueprint into a world-space plan ---- */
  IC.build = function (key, origin, traceFallback) {
    var spec = IC.MAP[key] || (traceFallback ? specFromTrace(traceFallback) : null);
    if (!spec) return null;
    var T = spec.transform, K = T.K, ox = origin.x, oy = origin.y;
    function tx(ix, iy) { return { x: Math.round(ox + (ix - T.C[0]) * K), y: Math.round(oy + (iy - T.C[1]) * K) }; }
    function wp(pts) { return pts.map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; }); }
    var sand = spec.sandPolys || {};
    var parts = ['main', 'north', 'se', 'stack'].filter(function (k2) { return sand[k2] && sand[k2].length; }).map(function (k2, i) {
      return polyPart(wp(sand[k2]), i === 0 ? 110 : i === 3 ? 46 : 80);
    });
    var plan = {
      key: key, K: K, SP: T.SP || 2.5, origin: { x: ox, y: oy }, spec: spec, tx: tx,
      parts: parts,
      stackPoly: sand.stack ? wp(sand.stack) : null,
      grassPolys: (spec.turfPolys || []).map(wp),
      lagoons: (spec.lagoonPolys || []).map(function (p) { return polyBox(wp(p)); }),
      cliffPolys: [], rockPolys: [], rocks: [],
      docks: [], dockPaths: [], paths: [], bridges: [], landmarks: [], sandbars: [],
      palms: [], boulders: [], props: [], start: null, moor: null
    };
    /* cliffs: terrain footprint + sprite silhouette share one polygon */
    (spec.cliffTiers || []).forEach(function (tier) {
      var w = wp(tier.poly), bb = bboxOf([w]);
      plan.cliffPolys.push({ x0: bb.x0, y0: bb.y0, x1: bb.x1, y1: bb.y1, pts: w });
      plan.rockPolys.push(w);
      var sp = tier.sort ? tx(tier.sort[0], tier.sort[1]) : { x: (bb.x0 + bb.x1) / 2, y: bb.y1 };
      plan.rocks.push({ id: tier.id, pts: w, tex: tier.poly, sort: sp, sortPic: tier.sort, moss: tier.moss, foam: tier.foam,
        cuts: (tier.cuts || []).map(function (r) { return r.slice(); }),
        cutWalks: (tier.cutWalks || []).map(function (l) { return l.slice(); }) });
    });
    /* timber */
    function addTimber(src, isBridge) {
      if (!src) return;
      (src.decks || []).forEach(function (d) {
        var a = tx(d[0], d[1]), b = tx(d[2], d[3]);
        (isBridge ? plan.bridges : plan.docks).push({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
      });
      (src.walks || []).forEach(function (w) {
        var wd = Math.round(w[w.length - 1] * K);
        for (var i2 = 1; i2 < w.length - 1; i2++) {
          var a = tx(w[i2 - 1][0], w[i2 - 1][1]), b = tx(w[i2][0], w[i2][1]);
          plan.dockPaths.push([a.x, a.y, b.x, b.y, wd]);
        }
      });
    }
    addTimber(spec.piers, false);
    addTimber(spec.bridges, true);
    /* trails */
    (spec.trails || []).forEach(function (t) { plan.paths.push(wp(t)); });
    /* buildings */
    (spec.buildings || []).forEach(function (b) {
      var q = tx(b.x, b.y), lm = { type: b.type, x: q.x, y: q.y, scale: 1, name: b.name };
      if (b.art) lm.art = b.art;
      if (b.block) lm.block = b.block;
      if (b.talk) lm.talk = b.talk;
      if (b.shop) lm.shop = true;
      if (b.sell) lm.sell = true;
      if (b.town) lm.town = b.town;
      plan.landmarks.push(lm);
    });
    /* a prop-free ring round every building keeps trails and doorways open (picture px) */
    function clearOf(p, rad) {
      for (var i2 = 0; i2 < (spec.buildings || []).length; i2++) {
        var b = spec.buildings[i2];
        if (Math.hypot(p[0] - b.x, p[1] - b.y) < (b.type === 'tavern' ? 168 : rad)) return false;
      }
      return true;
    }
    var PR = spec.props || {};
    (spec.palms || []).forEach(function (p) { if (!clearOf(p, 108)) return; plan.palms.push(tx(p[0], p[1])); });
    (spec.boulders || []).forEach(function (p) { if (!clearOf(p, 96)) return; plan.boulders.push(tx(p[0], p[1])); });
    (PR.ferns || []).forEach(function (p) { if (!clearOf(p, 74)) return; var q = tx(p[0], p[1]); plan.props.push({ type: 'fern', x: q.x, y: q.y, opts: { scale: 1.4, region: 'shore' } }); });
    (PR.barrels || []).forEach(function (p) { var q = tx(p[0], p[1]); plan.props.push({ type: 'barrel', x: q.x, y: q.y, opts: { region: 'shore' } }); });
    (PR.crates || []).forEach(function (p) { var q = tx(p[0], p[1]); plan.props.push({ type: 'crate', x: q.x, y: q.y, opts: { region: 'shore' } }); });
    (PR.campfires || []).forEach(function (p) { var q = tx(p[0], p[1]); plan.props.push({ type: 'campfire', x: q.x, y: q.y, opts: { region: 'shore' } }); });
    if (PR.firepit) { var fp = tx(PR.firepit[0], PR.firepit[1]); plan.props.push({ type: 'campfire', x: fp.x, y: fp.y, opts: { art: 'sanc_firepit', scale: 2, solidR: 0, region: 'shore' } }); }
    (PR.tents || []).forEach(function (p) { var q = tx(p[0], p[1]); plan.props.push({ type: 'tent', x: q.x, y: q.y, opts: { art: p[2], scale: 2, solidR: 0, region: 'shore' } }); });
    (PR.trestle || []).forEach(function (p) { var q = tx(p[0], p[1]); plan.props.push({ type: 'timber', x: q.x, y: q.y, opts: { scale: 1 } }); });
    if (PR.flag) { var fl = tx(PR.flag[0], PR.flag[1]); plan.props.push({ type: 'post', x: fl.x, y: fl.y, opts: { art: 'sanc_flag', scale: 2, solidR: 0 } }); }
    if (PR.rowboat) { var rb = tx(PR.rowboat[0], PR.rowboat[1]); plan.props.push({ type: 'rowboat', x: rb.x, y: rb.y, opts: { scale: 1 } }); }
    (spec.sandbars || []).forEach(function (s) { var q = tx(s[0], s[1]); plan.sandbars.push({ x: q.x, y: q.y, r: s[2] }); });
    plan.treasure = (spec.treasure || []).map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; });
    plan.bottles = (spec.bottles || []).map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; });
    plan.start = spec.start ? tx(spec.start[0], spec.start[1]) : null;
    plan.moor = spec.moor ? tx(spec.moor[0], spec.moor[1]) : null;
    return plan;
  };

  /* ================================================================ ART
     Faceted limestone sprites baked from the same polygons the cliffs use.
     One picture pixel = SP sprite pixels; every sprite draws at an integer 2x. */
  var TONE = ['#6a6250', '#9a9178', '#cec3a3', '#f6f0d7'];
  function canvas(W, H) { var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function cutTest(rock) {
    return function (x, y) {
      for (var i = 0; i < rock.cuts.length; i++) { var r = rock.cuts[i]; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return true; }
      for (i = 0; i < rock.cutWalks.length; i++) {
        var w = rock.cutWalks[i], wd = w[w.length - 1];
        for (var k = 1; k < w.length - 1; k++) if (segDist(x, y, w[k - 1][0], w[k - 1][1], w[k][0], w[k][1]) < wd) return true;
      }
      return false;
    };
  }
  function bakeRock(rock, idx) {
    var SP = 2.5, pts = rock.tex, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var bx = x0 - 8, by = y0 - 8, W = Math.ceil((x1 + 10 - bx) / SP), H = Math.ceil((y1 + 12 - by) / SP);
    var sp = pts.map(function (p) { return [(p[0] - bx) / SP, (p[1] - by) / SP]; });
    var cut = cutTest({ cuts: rock.cuts, cutWalks: rock.cutWalks });
    function inside(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return false;
      if (!inPoly(sp, x + 0.5, y + 0.5)) return false;
      return !cut(bx + (x + 0.5) * SP, by + (y + 0.5) * SP);
    }
    var c = canvas(W, H), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var r = (idx * 977 + 13) >>> 0;
    function rnd() { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }
    var cell = Math.max(7, Math.round(W / 16)), gw = Math.ceil(W / cell) + 1, gh = Math.ceil(H / cell) + 1, n = gw * gh;
    var sx = new Float32Array(n), sy = new Float32Array(n), sl = new Float32Array(n);
    for (var j = 0; j < gh; j++) for (var i = 0; i < gw; i++) { var q = j * gw + i; sx[q] = (i + rnd()) * cell; sy[q] = (j + rnd()) * cell; }
    for (q = 0; q < n; q++) sl[q] = 0.60 - Math.max(0, (sx[q] - W * 0.45) / (W || 1)) * 0.36 - Math.max(0, (sy[q] - H * 0.55) / (H || 1)) * 0.24 + (rnd() - 0.5) * 0.22;
    var id = new Int32Array(W * H).fill(-1), tone = new Int8Array(W * H).fill(-1);
    var x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      var ci = Math.floor(x / cell), cj = Math.floor(y / cell), best = 0, bd = 1e12;
      for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
        var ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) continue;
        var qq = jj * gw + ii, ddx = (x - sx[qq]) * 1.45, ddy = (y - sy[qq]) * 0.62, dd = ddx * ddx + ddy * ddy;
        if (dd < bd) { bd = dd; best = qq; }
      }
      id[y * W + x] = best; tone[y * W + x] = Math.max(0, Math.min(3, Math.floor(sl[best] * 4)));
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var p = y * W + x; if (id[p] < 0) continue;
      var t = tone[p], rn = x + 1 < W ? p + 1 : -1, dn = y + 1 < H ? p + W : -1, ln = x > 0 ? p - 1 : -1, un = y > 0 ? p - W : -1;
      function edge(nq) { return nq >= 0 && id[nq] >= 0 && id[nq] !== id[p] && (tone[nq] !== tone[p] || ((id[p] * 7 + id[nq] * 13) % 3) === 0); }
      if (edge(rn) || edge(dn)) t = Math.max(0, t - (t === 3 ? 2 : 1));
      else if ((ln >= 0 && id[ln] >= 0 && id[ln] !== id[p]) || (un >= 0 && id[un] >= 0 && id[un] !== id[p])) t = Math.min(3, t + 1);
      if (t === 2 && ((x + y) & 1) && (id[p] % 5 === 0)) t = 1;
      g.fillStyle = TONE[t]; g.fillRect(x, y, 1, 1);
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x + 1, y) || !inside(x, y + 1) || (!inside(x, y + 2) && !inside(x + 1, y + 1))) { g.fillStyle = TONE[0]; g.fillRect(x, y, 1, 1); }
      else if (!inside(x - 1, y) || !inside(x, y - 1)) { g.fillStyle = TONE[3]; g.fillRect(x, y, 1, 1); }
    }
    var mr = idx * 31 + 7;
    for (var mi = 0; mi < (rock.moss || 0); mi++) {
      mr = (mr * 1664525 + 1013904223) >>> 0;
      var mx = Math.floor((mr / 4294967296) * W), my = Math.floor((((mr >>> 9) / 4194304) % 1) * H * 0.8);
      if (!inside(mx, my) || !inside(mx, my - 2) || !inside(mx + 3, my)) continue;
      g.fillStyle = '#4f7a35'; g.fillRect(mx, my - 1, 4, 2);
      g.fillStyle = '#7fae4b'; g.fillRect(mx + 1, my - 2, 2, 1);
      g.fillStyle = '#a9cf6a'; g.fillRect(mx + 1, my - 2, 1, 1);
    }
    if (rock.foam) {
      for (y = 1; y < H - 1; y++) for (x = 0; x < W; x++) {
        if (inside(x, y) || !inside(x, y - 1)) continue;
        g.fillStyle = '#e8fbff'; g.fillRect(x, y, 1, 1);
        if ((x & 1) && y + 1 < H) { g.fillStyle = '#a9e4f2'; g.fillRect(x, y + 1, 1, 1); }
      }
    }
    var sp0 = rock.sortPic || [(rock.pts[0] || [0, 0])[0], (rock.pts[0] || [0, 0])[1]];
    return { c: c, w: W, h: H, ax: Math.round((sp0[0] - bx) / SP), ay: Math.round((sp0[1] - by) / SP) };
  }

  /* ---- pre-baked GBA terrain overlay ---- */
  function bakeLayer(plan, is) {
    var polys = plan.grassPolys.concat(plan.rockPolys);
    if (!polys.length) return;
    var bb = bboxOf(polys);
    var px0 = Math.floor(bb.x0) - 10, py0 = Math.floor(bb.y0) - 10;
    var W = Math.ceil(bb.x1 - px0) + 12, H = Math.ceil(bb.y1 - py0) + 16;
    if (W < 2 || H < 2) return;
    var c = canvas(W, H), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    /* sand -> turf: 1px dark edge plus a 3px dithered band, drawn inside the turf polygon */
    plan.grassPolys.forEach(function (pts) {
      walkEdges(pts, function (x, y, nx, ny) {
        var inward = inPoly(pts, x + nx * 4, y + ny * 4);
        var dx = inward ? nx : -nx, dy = inward ? ny : -ny;
        for (var k = 0; k < 4; k++) {
          var qx = Math.round(x + dx * k) - px0, qy = Math.round(y + dy * k) - py0;
          if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          /* sand->turf dither only on dry land: never a stray band over water */
          if (window.World) {
            var wt = World.at(px0 + qx, py0 + qy), TT = World.T;
            if (wt === TT.DEEP || wt === TT.SHALLOW || wt === TT.SANDBAR) continue;
          }
          var c2 = k === 0 ? '#3d4a24' : ((qx + qy + k) & 1 ? '#6f9a3a' : (k === 2 ? '#8fae4b' : '#c9cf8a'));
          g.fillStyle = c2; g.fillRect(qx, qy, 1, 1);
        }
      });
    });
    is.gbaLayer = c;
    is.gbaBox = { x: px0, y: py0, w: W, h: H };
  }
  function walkEdges(pts, cb) {
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      var nx = dy / len, ny = -dx / len;
      var steps = Math.max(1, Math.round(len));
      for (var s = 0; s <= steps; s++) cb(ax + dx * s / steps, ay + dy * s / steps, nx, ny);
    }
  }

  /* ---- bake everything the plan needs (safe to call once per island) ---- */
  IC.bake = function (plan, is) {
    if (!window.Art || !Art.PROP) return;
    var SP = plan.SP;
    plan.rocks.forEach(function (rk, i) { Art.PROP[rk.id] = bakeRock(rk, i); });
    bakeLayer(plan, is);
  };

  IC.drawLayers = function (ctx, x0, y0, x1, y1, z) {
    if (!window.World || (z !== undefined && z < 0.3)) return;
    var list = World.islands;
    for (var i = 0; i < list.length; i++) {
      var is = list[i], L = is.gbaLayer, b = is.gbaBox;
      if (!L || !b) continue;
      if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) continue;
      var sx = Math.max(0, Math.floor(x0 - b.x)), sy = Math.max(0, Math.floor(y0 - b.y));
      var sw = Math.min(b.w - sx, Math.ceil(x1 - x0) + 2), sh = Math.min(b.h - sy, Math.ceil(y1 - y0) + 2);
      if (sw <= 0 || sh <= 0) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(L, sx, sy, sw, sh, b.x + sx, b.y + sy, sw, sh);
    }
  };

  IC.inPoly = inPoly;
  window.IslandCompiler = IC;
})();
