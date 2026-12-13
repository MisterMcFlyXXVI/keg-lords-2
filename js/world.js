/* Keg Lords — a true character-relative sea.
   12 px = 1 metre. One chart square is 50,000 px (~4.1 km), the whole 26x26 chart is 1,300,000 px.
   Terrain is never a dense world array: 256x256 px chunks are generated on demand and cached. */
(function () {
  'use strict';

  var TILE = 16, CELL = 50000, GRID = 26, SIZE = CELL * GRID, N = SIZE / TILE; // 81,250 tiles
  var CHUNK = 256, CT = CHUNK / TILE;   // 16x16 tiles per streamed chunk
  var T = {
    DEEP: 0, SHALLOW: 1, SANDBAR: 2, SAND: 3, GRASS: 4, HIGH: 5,
    PATH: 6, CLIFF: 7, DOCK: 8, BRIDGE: 9, STONE: 10, CAVE: 11, RAMP: 12, LAVA: 13, LIMESTONE: 14
  };
  var WALKABLE = {};
  WALKABLE[T.SHALLOW] = WALKABLE[T.SANDBAR] = WALKABLE[T.SAND] = WALKABLE[T.GRASS] =
    WALKABLE[T.HIGH] = WALKABLE[T.PATH] = WALKABLE[T.DOCK] = WALKABLE[T.BRIDGE] =
    WALKABLE[T.STONE] = WALKABLE[T.CAVE] = WALKABLE[T.RAMP] = true;
  /* lava can be stepped on, but the pirate is scorched and thrown back */
  WALKABLE[T.LAVA] = true;

  /* streamed terrain: only chunks near an island are ever allocated */
  var chunks = new Map(), chunkOrder = [], chunkGen = 0, chunkHit = 0, chunkMiss = 0;
  var solidBuckets = new Map();   /* 256px buckets of building/prop colliders */
  var OCEAN = { t: new Uint8Array(CT * CT), s: new Uint8Array(CT * CT), ocean: true };
  var islands = [], landmarks = [], interacts = [], treasures = [], props = [], geysers = [], lanterns = [];
  var propBands = [], chart = null, spawn = null;

  function hash2(x, y, s) {
    var h = x * 374761393 + y * 668265263 + s * 2246822519;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }
  function noise2(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  function fbm(x, y, s) { return noise2(x, y, s) * 0.65 + noise2(x * 2.1, y * 2.1, s + 9) * 0.35; }
  function mulberry(a) {
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function idx(tx, ty) { return ty * N + tx; }
  function cidx(tx, ty) { return (ty & 15) * CT + (tx & 15); }
  function chunkKey(cx, cy) { return cx + ',' + cy; }

  /* ---- island-local tile evaluation: the same silhouette rules as the old painter, but per tile ---- */
  function evalIslandTile(is, wx, wy) {
    var inside = false, bestP = 9;
    for (var k = 0; k < is.parts.length; k++) {
      var pt = is.parts[k], q = partP(pt, wx, wy);
      if (pt.op === 'sub') { if (q <= 1) inside = false; }
      else { if (q <= 1) inside = true; if (q < bestP) bestP = q; }
    }
    var t = T.DEEP;
    if (inside) {
      var jitter = fbm(wx / 900, wy / 900, is.seed) * 0.10;
      if (is.k11) {
        /* Sea Dogs is sheer limestone: every rock tile is unwalkable. Only docks, bridges,
           catwalks and the tavern decks are ever laid over it. */
        t = T.LIMESTONE;
      } else if (is.golden || is.sanctuary) {
        /* tropical cay: pale sand is the base; hand-cut inland grass patches keep a clean,
           readable silhouette instead of sprinkling noise across the entire beach */
        t = T.SAND;
        if (is.sanctuary) {
          if (is.stackPoly && sancInPoly(is.stackPoly, wx, wy)) t = T.LIMESTONE;
          else for (var sg = 0; sg < (is.grassPolys || []).length; sg++) {
            if (sancInPoly(is.grassPolys[sg], wx, wy)) { t = T.HIGH; break; }
          }
        }
        var gps = is.grassPatches || [];
        for (var gp = 0; gp < gps.length; gp++) {
          var pa = gps[gp];
          var pdx = (wx - pa.x) / pa.rx, pdy = (wy - pa.y) / pa.ry;
          var pd = Math.sqrt(pdx * pdx + pdy * pdy);
          pd *= 1 + 0.045 * Math.sin(Math.atan2(pdy, pdx) * 5 + pa.seed);
          if (pd <= 1) { t = T.HIGH; break; }
        }
      } else {
        t = bestP > 0.84 + jitter ? T.SAND : T.GRASS;
        if (t === T.GRASS && fbm(wx / 1400, wy / 1400, is.seed + 21) > 0.68 && bestP > 0.55) t = T.HIGH;
      }
      for (var h = 0; h < (is.highlands || []).length; h++) {
        var hl = is.highlands[h];
        var ph = Math.sqrt(Math.pow((wx - hl.x) / hl.rx, 2) + Math.pow((wy - hl.y) / hl.ry, 2));
        ph *= 1 + 0.10 * Math.sin(Math.atan2(wy - hl.y, wx - hl.x) * 4 + h);
        if (ph < 0.8) t = hl.type === 'rock' ? T.CLIFF : hl.type === 'stone' ? T.STONE : hl.type === 'limestone' ? T.LIMESTONE : T.HIGH;
        else if ((hl.type === 'rock' || hl.type === 'stone' || hl.type === 'limestone') && ph < 0.94) t = hl.type === 'stone' ? T.STONE : hl.type === 'limestone' ? T.LIMESTONE : T.CLIFF;
      }
      /* Sanctuary: every traced boulder polygon is sheer cliff. The test also looks half a tile
         outward, so no grass tile ever peeks past the drawn rock silhouette. */
      for (var cp = 0; cp < (is.cliffPolys || []).length; cp++) {
        var cpl = is.cliffPolys[cp];
        if (wx < cpl.x0 - 8 || wx > cpl.x1 + 8 || wy < cpl.y0 - 8 || wy > cpl.y1 + 8) continue;
        if (sancInPoly(cpl.pts, wx, wy) || sancInPoly(cpl.pts, wx - 7, wy) || sancInPoly(cpl.pts, wx + 7, wy)
          || sancInPoly(cpl.pts, wx, wy - 7) || sancInPoly(cpl.pts, wx, wy + 7)) { t = T.CLIFF; break; }
      }
    } else if (bestP < 1.22 + fbm(wx / 600, wy / 600, is.seed) * 0.10) t = T.SHALLOW;
    /* the inner lagoon is traced turquoise: the whole bay is shallow water */
    for (var lg = 0; lg < (is.lagoons || []).length; lg++) {
      var lgw = is.lagoons[lg];
      if ((t === T.DEEP || t === T.SHALLOW) && wx >= lgw.x0 && wx <= lgw.x1 && wy >= lgw.y0 && wy <= lgw.y1 && sancInPoly(lgw.pts, wx, wy)) t = T.SHALLOW;
    }
    /* sandbars */
    if (t === T.DEEP || t === T.SHALLOW) {
      for (var sb = 0; sb < (is.sandbars || []).length; sb++) {
        var b = is.sandbars[sb];
        if (Math.hypot(wx - b.x, wy - b.y) <= b.r) { t = T.SANDBAR; break; }
      }
    }
    /* built ground */
    for (var d = 0; d < (is.docks || []).length; d++) { var dk = is.docks[d]; if (wx >= dk.x && wx <= dk.x + dk.w && wy >= dk.y && wy <= dk.y + dk.h) t = T.DOCK; }
    for (var br = 0; br < (is.bridges || []).length; br++) { var bg = is.bridges[br]; if (wx >= bg.x && wx <= bg.x + bg.w && wy >= bg.y && wy <= bg.y + bg.h) t = T.BRIDGE; }
    for (var dp = 0; dp < (is.dockPaths || []).length; dp++) {
      var dpp = is.dockPaths[dp];
      var dvx = dpp[2] - dpp[0], dvy = dpp[3] - dpp[1], dl2 = dvx * dvx + dvy * dvy || 1;
      var dq = ((wx - dpp[0]) * dvx + (wy - dpp[1]) * dvy) / dl2;
      dq = Math.max(0, Math.min(1, dq));
      if (Math.hypot(wx - (dpp[0] + dvx * dq), wy - (dpp[1] + dvy * dq)) <= (dpp[4] || is.dockW || 64) * 0.5) t = T.DOCK;
    }
    for (var cv = 0; cv < (is.caves || []).length; cv++) { var c = is.caves[cv]; if (Math.pow((wx - c.x) / c.rx, 2) + Math.pow((wy - c.y) / c.ry, 2) <= 1) t = T.CAVE; }
    for (var lv = 0; lv < (is.lava || []).length; lv++) { var l = is.lava[lv]; if (Math.pow((wx - l[0]) / l[2], 2) + Math.pow((wy - l[1]) / l[3], 2) <= 1) t = T.LAVA; }
    for (var pz = 0; pz < (is.plaza || []).length; pz++) { var p = is.plaza[pz]; if (Math.hypot(wx - p[0], wy - p[1]) <= p[2]) t = T.STONE; }
    for (var rp = 0; rp < (is.ramps || []).length; rp++) { var r = is.ramps[rp]; if (Math.hypot(wx - r[0], wy - r[1]) <= r[2]) t = T.RAMP; }
    /* paths and carved town lanes */
    function nearLine(a, b, w) {
      var vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
      var q = ((wx - a[0]) * vx + (wy - a[1]) * vy) / l2;
      q = Math.max(0, Math.min(1, q));
      return Math.hypot(wx - (a[0] + vx * q), wy - (a[1] + vy * q)) <= w;
    }
    var pathTile = is.k11 ? T.BRIDGE : T.PATH;
    for (var pi = 1; pi < (is.paths || []).length; pi++) {
      if (nearLine(is.paths[pi - 1], is.paths[pi], is.pathW || 24)) { t = (t === T.DEEP || t === T.SHALLOW || t === T.SANDBAR) ? T.BRIDGE : pathTile; break; }
    }
    for (var ci = 0; ci < (is.carve || []).length; ci++) {
      var c2 = is.carve[ci];
      if (nearLine([c2[0], c2[1]], [c2[2], c2[3]], c2[4] || is.carveW || 24)) t = (t === T.DEEP || t === T.SHALLOW || t === T.SANDBAR) ? T.BRIDGE : pathTile;
    }
    /* freshwater ponds (Paradise Spring) */
    for (var po = 0; po < (is.ponds || []).length; po++) {
      var pd2 = is.ponds[po];
      if (Math.pow((wx - pd2[0]) / pd2[2], 2) + Math.pow((wy - pd2[1]) / pd2[3], 2) <= 1) t = T.SHALLOW;
    }
    /* building pads keep the door dry */
    for (var lm = 0; lm < (is.landmarks || []).length; lm++) {
      var l2 = is.landmarks[lm];
      if (!TOWN_FOOT[l2.type] || is.sanctuary) continue;
      if (!is.k11 && t !== T.DEEP && t !== T.SHALLOW && t !== T.SANDBAR && t !== T.DOCK && t !== T.BRIDGE
        && Math.hypot(wx - l2.x, wy - (l2.y + 8)) <= TOWN_FOOT[l2.type] * (l2.scale || TOWN_SCALE) * 1.15) t = T.SAND;
    }
    return t;
  }

  function islandAtWorld(wx, wy) {
    for (var i = 0; i < islands.length; i++) {
      var is = islands[i], b = is.wb;
      if (!b || is.decor) continue;
      if (wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1) return is;
    }
    return null;
  }

  function buildChunk(cx, cy) {
    var x0 = cx * CHUNK, y0 = cy * CHUNK;
    var t = new Uint8Array(CT * CT), s = new Uint8Array(CT * CT);
    var rects = solidBuckets.get(chunkKey(cx, cy)) || [];
    var near = [];
    for (var i = 0; i < islands.length; i++) {
      var is = islands[i], b = is.wb;
      if (!b || is.decor) continue;
      if (b.x1 < x0 || b.x0 > x0 + CHUNK || b.y1 < y0 || b.y0 > y0 + CHUNK) continue;
      near.push(is);
    }
    if (!near.length) return OCEAN;
    for (var ty = 0; ty < CT; ty++) {
      for (var tx = 0; tx < CT; tx++) {
        var wx = x0 + tx * TILE + 8, wy = y0 + ty * TILE + 8, val = T.DEEP, sol = 0;
        for (var n = 0; n < near.length; n++) {
          var is2 = near[n];
          var q = evalIslandTile(is2, wx, wy);
          if (q !== T.DEEP) { val = q; }
        }
        for (var l = 0; l < rects.length; l++) {
          var sr = rects[l];
          if (wx >= sr.x && wx <= sr.x + sr.w && wy >= sr.y && wy <= sr.y + sr.h) { sol |= 1; break; }
        }
        var ii = ty * CT + tx;
        t[ii] = val; s[ii] = sol;
      }
    }
    return { t: t, s: s, ocean: false };
  }

  function chunkFor(cx, cy) {
    if (cx < 0 || cy < 0 || cx * CHUNK >= SIZE || cy * CHUNK >= SIZE) return OCEAN;
    var k = chunkKey(cx, cy), c = chunks.get(k);
    if (c) { chunkHit++; return c; }
    chunkMiss++;
    c = buildChunk(cx, cy);
    if (!c.ocean) {
      chunks.set(k, c); chunkOrder.push(k);
      if (chunkOrder.length > 420) { var old = chunkOrder.shift(); chunks.delete(old); }
    }
    return c;
  }
  function tileAtWorld(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= SIZE || wy >= SIZE) return T.DEEP;
    var cx = Math.floor(wx / CHUNK), cy = Math.floor(wy / CHUNK);
    var c = chunkFor(cx, cy);
    return c.t[(Math.floor(wy / TILE) & 15) * CT + (Math.floor(wx / TILE) & 15)];
  }
  function solidAtWorld(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= SIZE || wy >= SIZE) return 1;
    var c = chunkFor(Math.floor(wx / CHUNK), Math.floor(wy / CHUNK));
    return c.s[(Math.floor(wy / TILE) & 15) * CT + (Math.floor(wx / TILE) & 15)];
  }

  function E(x, y, rx, ry, rot, wob, seed) { return { op: 'add', x: x, y: y, rx: rx, ry: ry, rot: rot || 0, wob: wob === undefined ? 0.09 : wob, seed: seed || 1 }; }
  function S(x, y, rx, ry, rot, wob, seed) { return { op: 'sub', x: x, y: y, rx: rx, ry: ry, rot: rot || 0, wob: wob === undefined ? 0.10 : wob, seed: seed || 3 }; }
  function B(x, y, rx, ry, thick, a0, a1) { return { op: 'band', x: x, y: y, rx: rx, ry: ry, rot: 0, wob: 0.06, seed: 5, thick: thick || 0.26, a0: a0, a1: a1 }; }

  function partP(pt, wx, wy) {
    if (pt.poly) {                     /* traced polygon footprint: inside = 0.5, outside grows with distance over the reef width */
      var plx = wx - pt.x, ply = wy - pt.y, rf = pt.reef || 400;
      if (plx < pt.bx0 - rf || plx > pt.bx1 + rf || ply < pt.by0 - rf || ply > pt.by1 + rf) return 9;
      var pts = pt.poly, pin = false, dmin = 1e18;
      for (var pi = 0, pj = pts.length - 1; pi < pts.length; pj = pi++) {
        var xi = pts[pi][0], yi = pts[pi][1], xj = pts[pj][0], yj = pts[pj][1];
        if (((yi > ply) !== (yj > ply)) && (plx < (xj - xi) * (ply - yi) / (yj - yi) + xi)) pin = !pin;
        var ex = xj - xi, ey = yj - yi, el = ex * ex + ey * ey || 1, eu = Math.max(0, Math.min(1, ((plx - xi) * ex + (ply - yi) * ey) / el));
        var ddx = plx - xi - ex * eu, ddy = ply - yi - ey * eu, dd = ddx * ddx + ddy * ddy; if (dd < dmin) dmin = dd;
      }
      return pin ? 0.5 : 1 + Math.sqrt(dmin) / rf;
    }
    var dx = wx - pt.x, dy = wy - pt.y;
    var ca = Math.cos(-pt.rot), sa = Math.sin(-pt.rot);
    var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
    var nx = lx / pt.rx, ny = ly / pt.ry;
    var p = Math.sqrt(nx * nx + ny * ny);
    var a = Math.atan2(ly, lx);
    if (pt.wob) p *= 1 + pt.wob * Math.sin(a * 3 + pt.seed * 1.7) + pt.wob * 0.55 * Math.sin(a * 5 - pt.seed * 2.3);
    /* fine coastal vertices: only hand-authored rough shores ask for this, so map islands
       keep their clean chart silhouettes */
    if (pt.wob >= 0.12) p *= 1 + 0.052 * Math.sin(a * 11 + pt.seed * 3.1) + 0.030 * Math.sin(a * 17 - pt.seed * 1.3);
    if (pt.op === 'band') {
      p = Math.abs(p - 1) / pt.thick;
      if (pt.a0 !== undefined) {
        var aa = a; if (aa < pt.a0 || aa > pt.a1) p = 9;
      }
    }
    return p;
  }

  /* real chart: columns A-Z, rows 1-26, one square is one CELL wide */
  function label(x, y) {
    var c = Math.max(0, Math.min(GRID - 1, Math.floor(x / CELL)));
    var r = Math.max(0, Math.min(GRID - 1, Math.floor(y / CELL)));
    return String.fromCharCode(65 + c) + '-' + (r + 1);
  }

  /* ============ ISLAND BLUEPRINTS ============ */
  function blueprint() {
    /* Real in-game coordinates: column letter c, row r, one square = CELL px */
    function gx(c) { return (c - 0.5) * CELL; }
    function gy(r) { return (r - 0.5) * CELL; }
    var PL = { x: gx(10), y: gy(18) };   /* Plunder Outpost      J-18 */
    var SP = { x: gx(17) - 60, y: gy(17) };   /* Ancient Spire Outpost Q-17 */
    var TH = { x: gx(12) + 90, y: gy(20) }; /* Thieves' Haven    L-20 */
    var CR = { x: gx(13), y: gy(16) };   /* Crook's Hollow       M-16 */
    var DE = { x: gx(16), y: gy(19) };   /* Devil's Ridge        P-19 */
    var DI = { x: gx(5), y: gy(17) };    /* Discovery Ridge      E-17 */
    var SB = { x: gx(8), y: gy(19) };    /* Shark Bait Cove      H-19 */
    var SN = { x: gx(11), y: gy(16) };   /* Snake Island         K-16 */
    var LO = { x: gx(9), y: gy(20) };    /* Lookout Point        I-20 */
    var BO = { x: gx(11) - 100, y: gy(20) }; /* Booty Isle       K-20 */
    var CA = { x: gx(11), y: gy(14) };   /* Castaway Isle        K-14 */
    var CU = { x: gx(13), y: gy(18) };   /* Cutlass Cay          M-18 */
    var FO = { x: gx(9), y: gy(14) };    /* Fools Lagoon         I-14 */
    var PA = { x: gx(12), y: gy(17) };   /* Paradise Spring      L-17 */

    return [
      {
        id: 'plunder', name: 'PLUNDER OUTPOST', kind: 'outpost',
        /* full green body, sandy north-west shelf, rocky spine west/north,
           sheltered bay cut into the south-east */
        parts: [
          E(PL.x, PL.y, 215, 200, 0.10, 0.10, 3),
          E(PL.x + 110, PL.y - 110, 115, 95, 0.20, 0.12, 8),
          E(PL.x - 40, PL.y + 175, 90, 72, 0, 0.14, 5),
          S(PL.x + 95, PL.y + 145, 120, 100, -0.30, 0.12, 4),
          S(PL.x - 195, PL.y + 15, 66, 78, 0.20, 0.14, 9)
        ],
        highlands: [
          { x: PL.x - 70, y: PL.y - 120, rx: 84, ry: 58, type: 'rock' },
          { x: PL.x - 150, y: PL.y - 75, rx: 46, ry: 72, type: 'rock' },
          { x: PL.x + 55, y: PL.y - 20, rx: 100, ry: 84, type: 'high' },
          { x: PL.x + 150, y: PL.y - 108, rx: 46, ry: 40, type: 'rock' }
        ],
        paths: [
          [PL.x + 150, PL.y + 25], [PL.x + 95, PL.y + 15], [PL.x + 55, PL.y - 30],
          [PL.x - 10, PL.y - 60], [PL.x - 90, PL.y - 40], [PL.x - 140, PL.y + 55],
          [PL.x - 95, PL.y + 95], [PL.x - 60, PL.y - 105], [PL.x - 80, PL.y - 150]
        ],
        docks: [
          { x: PL.x + 140, y: PL.y + 30, w: 36, h: 250 },
          { x: PL.x - 262, y: PL.y - 18, w: 120, h: 32 }
        ],
        bridges: [],
        scatter: { palm: 16, fern: 14, rock: 10, bush: 8, boulder: 4, barrel: 3, crate: 2 },
        landmarks: [
          { type: 'tavern', x: PL.x - 150, y: PL.y + 72, solid: true, name: 'DROWNED RAT TAVERN', talk: 'tavern' },
          { type: 'tent', x: PL.x + 68, y: PL.y + 18, solid: true, name: 'GOLD HOARDER TENT', sell: true, talk: 'hoarder' },
          { type: 'shipwright', x: PL.x + 152, y: PL.y + 14, solid: true, name: 'SHIPWRIGHT', shop: true, talk: 'shipwright' },
          { type: 'stone_arch', x: PL.x - 5, y: PL.y - 72, solid: true },
          { type: 'beacon', x: PL.x - 82, y: PL.y - 152 },
          { type: 'timber', x: PL.x + 128, y: PL.y + 34 },
          { type: 'barrel', x: PL.x + 120, y: PL.y + 62 }, { type: 'barrel', x: PL.x + 112, y: PL.y + 74 },
          { type: 'crate', x: PL.x + 160, y: PL.y + 48 }, { type: 'lantern', x: PL.x + 60, y: PL.y + 46, solid: true }
        ],
        treasure: [[PL.x - 20, PL.y - 190], [PL.x - 95, PL.y + 95], [PL.x + 55, PL.y + 40]],
        bottles: [[PL.x - 40, PL.y - 185]]
      },
      {
        id: 'spire', name: 'ANCIENT SPIRE OUTPOST', kind: 'outpost',
        /* round main mass under a stacked mesa, north islet with pier,
           long sandy tail east, cliffy south rim */
        parts: [
          E(SP.x, SP.y, 205, 175, -0.08, 0.08, 5),
          E(SP.x + 235, SP.y + 45, 130, 55, 0.18, 0.12, 9),
          E(SP.x - 25, SP.y - 235, 88, 68, 0, 0.12, 2)
        ],
        highlands: [
          { x: SP.x, y: SP.y - 10, rx: 150, ry: 130, type: 'high' },
          { x: SP.x - 15, y: SP.y - 25, rx: 92, ry: 78, type: 'high' },
          { x: SP.x - 25, y: SP.y - 40, rx: 46, ry: 36, type: 'rock' },
          { x: SP.x + 120, y: SP.y + 105, rx: 90, ry: 55, type: 'rock' }
        ],
        ramps: [[SP.x - 120, SP.y - 30, 22], [SP.x - 70, SP.y - 80, 22], [SP.x + 10, SP.y - 70, 22], [SP.x + 60, SP.y + 5, 22]],
        paths: [
          [SP.x - 20, SP.y + 130], [SP.x - 110, SP.y + 60], [SP.x - 145, SP.y - 10],
          [SP.x - 90, SP.y - 70], [SP.x - 10, SP.y - 90], [SP.x + 60, SP.y - 40],
          [SP.x + 40, SP.y + 20], [SP.x + 85, SP.y + 95], [SP.x + 240, SP.y + 45]
        ],
        docks: [
          { x: SP.x - 45, y: SP.y - 330, w: 36, h: 105 },
          { x: SP.x + 265, y: SP.y + 20, w: 120, h: 32 }
        ],
        bridges: [
          { x: SP.x - 10, y: SP.y + 90, w: 26, h: 80 },
          { x: SP.x + 120, y: SP.y - 55, w: 80, h: 22 },
          { x: SP.x - 58, y: SP.y - 250, w: 26, h: 110 }
        ],
        scatter: { palm: 20, fern: 16, rock: 12, bush: 8, boulder: 5, barrel: 2, crate: 2 },
        landmarks: [
          { type: 'unicorn', x: SP.x - 175, y: SP.y + 40, solid: true, name: 'UNICORN TAVERN', talk: 'tavern' },
          { type: 'tent', x: SP.x - 60, y: SP.y + 150, solid: true, name: 'GOLD HOARDER TENT', sell: true, talk: 'hoarder' },
          { type: 'shipwright', x: SP.x + 215, y: SP.y + 55, solid: true, name: 'SHIPWRIGHT', shop: true, talk: 'shipwright' },
          { type: 'tower', x: SP.x - 20, y: SP.y - 48, solid: true, name: 'SUMMIT LOOKOUT' },
          { type: 'lantern', x: SP.x - 92, y: SP.y - 6, solid: true },
          { type: 'lantern', x: SP.x + 70, y: SP.y + 36, solid: true },
          { type: 'crate', x: SP.x + 200, y: SP.y + 20 }, { type: 'barrel', x: SP.x + 186, y: SP.y + 38 }
        ],
        treasure: [[SP.x + 60, SP.y + 120], [SP.x - 90, SP.y + 95], [SP.x + 180, SP.y + 30]],
        bottles: [[SP.x - 62, SP.y - 222]]
      },
      {
        id: 'thieves', name: "THIEVES' HAVEN", kind: 'atoll',
        /* high ring around a deep lagoon: four cliff arcs leave a north,
           a western and a southern entrance */
        parts: [
          B(TH.x, TH.y, 245, 225, 0.30, -0.55, 0.85),
          B(TH.x, TH.y, 245, 225, 0.30, 1.05, 2.30),
          B(TH.x, TH.y, 245, 225, 0.30, 2.50, 3.70),
          B(TH.x, TH.y, 245, 225, 0.30, 3.90, 5.30),
          E(TH.x - 300, TH.y + 30, 100, 82, 0.1, 0.13, 6),
          E(TH.x, TH.y, 24, 20, 0, 0.14, 3)
        ],
        highlands: [
          { x: TH.x - 70, y: TH.y - 185, rx: 150, ry: 55, type: 'high' },
          { x: TH.x + 175, y: TH.y - 70, rx: 90, ry: 78, type: 'high' },
          { x: TH.x - 160, y: TH.y + 150, rx: 118, ry: 68, type: 'high' }
        ],
        paths: [
          [TH.x - 120, TH.y - 170], [TH.x, TH.y - 150], [TH.x + 120, TH.y - 120],
          [TH.x + 170, TH.y - 40], [TH.x + 120, TH.y + 80], [TH.x + 30, TH.y + 150],
          [TH.x - 100, TH.y + 140], [TH.x - 170, TH.y + 30], [TH.x - 380, TH.y + 50]
        ],
        docks: [
          { x: TH.x - 18, y: TH.y + 55, w: 36, h: 105 },
          { x: TH.x - 400, y: TH.y + 40, w: 130, h: 32 }
        ],
        bridges: [
          { x: TH.x - 13, y: TH.y + 44, w: 26, h: 130 }
        ],
        scatter: { palm: 34, fern: 24, rock: 14, bush: 10, boulder: 6, lantern: 4 },
        landmarks: [
          { type: 'wreck', x: TH.x + 8, y: TH.y + 6, solid: true },
          { type: 'ruinwall', x: TH.x + 128, y: TH.y - 128, solid: true },
          { type: 'pillar', x: TH.x - 60, y: TH.y + 130, solid: true },
          { type: 'pillar', x: TH.x + 60, y: TH.y + 130, solid: true },
          { type: 'painting', x: TH.x - 150, y: TH.y - 60 },
          { type: 'serpent_painting', x: TH.x - 250, y: TH.y + 120 },
          { type: 'lantern', x: TH.x - 20, y: TH.y + 60, solid: true },
          { type: 'lantern', x: TH.x + 40, y: TH.y + 30, solid: true },
          { type: 'campfire', x: TH.x - 110, y: TH.y + 20 },
          { type: 'crate', x: TH.x + 70, y: TH.y + 20 }
        ],
        treasure: [[TH.x - 120, TH.y - 180], [TH.x + 180, TH.y + 40], [TH.x - 330, TH.y + 40]],
        bottles: [[TH.x - 260, TH.y + 120], [TH.x + 200, TH.y + 160]]
      },
      {
        id: 'crook', name: "CROOK'S HOLLOW", kind: 'hollow',
        /* kidney body with a western bay, high south-east cliffs,
           a cave tunnel under the central ridge and an eastern waterfall */
        parts: [
          E(CR.x, CR.y, 215, 190, 0.05, 0.09, 7),
          S(CR.x - 190, CR.y - 5, 100, 92, 0, 0.13, 3),
          E(CR.x - 25, CR.y - 195, 68, 58, 0, 0.16, 5),
          E(CR.x + 80, CR.y + 185, 95, 65, 0.30, 0.14, 9)
        ],
        highlands: [
          { x: CR.x + 110, y: CR.y + 78, rx: 105, ry: 85, type: 'rock' },
          { x: CR.x + 40, y: CR.y + 30, rx: 75, ry: 60, type: 'high' },
          { x: CR.x - 60, y: CR.y - 105, rx: 60, ry: 45, type: 'high' }
        ],
        caves: [{ x: CR.x + 30, y: CR.y - 20, rx: 72, ry: 22, rot: 0.1 }],
        paths: [
          [CR.x - 175, CR.y - 5], [CR.x - 90, CR.y - 10], [CR.x + 20, CR.y - 15],
          [CR.x + 90, CR.y - 45], [CR.x + 60, CR.y + 70], [CR.x + 140, CR.y + 110],
          [CR.x + 95, CR.y + 175]
        ],
        docks: [{ x: CR.x - 300, y: CR.y - 20, w: 130, h: 34 }],
        bridges: [],
        scatter: { palm: 18, fern: 22, rock: 9, bush: 8, boulder: 4, log: 3 },
        landmarks: [
          { type: 'cavemouth', x: CR.x - 48, y: CR.y - 18, solid: false },
          { type: 'cavemouth', x: CR.x + 108, y: CR.y - 12, solid: false },
          { type: 'lantern', x: CR.x - 20, y: CR.y - 22, solid: true },
          { type: 'lantern', x: CR.x + 60, y: CR.y - 18, solid: true },
          { type: 'waterfall', x: CR.x + 178, y: CR.y + 40 },
          { type: 'pillar', x: CR.x + 152, y: CR.y + 120, solid: true },
          { type: 'ruinwall', x: CR.x - 110, y: CR.y + 112, solid: true },
          { type: 'log', x: CR.x - 135, y: CR.y + 55 },
          { type: 'campfire', x: CR.x - 150, y: CR.y + 130 }
        ],
        treasure: [[CR.x - 60, CR.y + 120], [CR.x + 150, CR.y - 60], [CR.x + 20, CR.y + 160]],
        bottles: [[CR.x - 230, CR.y + 40]]
      },
      {
        id: 'devil', name: "DEVIL'S RIDGE", kind: 'ridge',
        /* jagged crescent with a west bay and a long south-west sand tail,
           sheer twin peaks on the east */
        parts: [
          E(DE.x, DE.y, 195, 170, -0.15, 0.10, 6),
          E(DE.x + 80, DE.y - 105, 100, 78, 0.10, 0.12, 4),
          E(DE.x - 225, DE.y + 150, 115, 44, 0.50, 0.16, 8),
          S(DE.x - 150, DE.y + 20, 90, 78, 0.20, 0.14, 3)
        ],
        highlands: [
          { x: DE.x + 70, y: DE.y - 40, rx: 110, ry: 90, type: 'rock' },
          { x: DE.x + 10, y: DE.y + 70, rx: 85, ry: 65, type: 'high' },
          { x: DE.x - 40, y: DE.y - 90, rx: 55, ry: 40, type: 'high' }
        ],
        paths: [
          [DE.x - 225, DE.y + 150], [DE.x - 160, DE.y + 80], [DE.x - 90, DE.y + 40],
          [DE.x - 20, DE.y + 10], [DE.x + 50, DE.y - 20], [DE.x + 80, DE.y - 62]
        ],
        docks: [], bridges: [],
        scatter: { palm: 16, fern: 12, rock: 12, bush: 6, boulder: 7 },
        landmarks: [
          { type: 'altar', x: DE.x + 82, y: DE.y - 58, solid: true },
          { type: 'totem', x: DE.x + 40, y: DE.y - 30, solid: true },
          { type: 'totem', x: DE.x + 122, y: DE.y + 10, solid: true },
          { type: 'painting', x: DE.x + 105, y: DE.y - 15 },
          { type: 'serpent_painting', x: DE.x + 55, y: DE.y + 95 },
          { type: 'skull', x: DE.x + 20, y: DE.y - 60 }
        ],
        treasure: [[DE.x + 60, DE.y - 20], [DE.x - 150, DE.y + 100]],
        bottles: [[DE.x - 260, DE.y + 170]]
      },
      {
        id: 'discovery', name: 'DISCOVERY RIDGE', kind: 'spine',
        /* main ridge with a rocky north headland, a south tail and a
           chain of three small isles to the west */
        parts: [
          E(DI.x + 75, DI.y + 20, 150, 130, 0.10, 0.09, 2),
          E(DI.x + 40, DI.y - 115, 92, 70, 0.10, 0.13, 6),
          E(DI.x + 135, DI.y + 145, 88, 68, 0.30, 0.14, 8),
          E(DI.x - 45, DI.y - 60, 44, 38, 0, 0.16, 3),
          E(DI.x - 85, DI.y - 10, 28, 24, 0, 0.16, 5),
          E(DI.x - 40, DI.y + 70, 26, 22, 0, 0.16, 7)
        ],
        highlands: [
          { x: DI.x + 75, y: DI.y + 15, rx: 95, ry: 75, type: 'high' },
          { x: DI.x + 40, y: DI.y - 120, rx: 52, ry: 40, type: 'rock' }
        ],
        paths: [[DI.x + 15, DI.y + 90], [DI.x + 60, DI.y + 30], [DI.x + 95, DI.y - 20], [DI.x + 70, DI.y - 100], [DI.x + 130, DI.y - 60]],
        docks: [], bridges: [],
        scatter: { palm: 14, fern: 16, rock: 9, bush: 10, boulder: 5 },
        landmarks: [
          { type: 'monolith', x: DI.x + 30, y: DI.y + 40 },
          { type: 'monolith', x: DI.x + 65, y: DI.y + 70 },
          { type: 'monolith', x: DI.x + 95, y: DI.y + 35 },
          { type: 'wreck', x: DI.x + 175, y: DI.y + 170, solid: true },
          { type: 'boulder', x: DI.x + 120, y: DI.y + 110 }
        ],
        treasure: [[DI.x + 75, DI.y - 40], [DI.x + 150, DI.y + 130]],
        bottles: [[DI.x + 20, DI.y + 95]]
      },
      {
        id: 'sharkbait', name: 'SHARK BAIT COVE', kind: 'atoll',
        /* four crescent atolls in a ring, turquoise channels, a small
           rocky centre with shark totems and shrines */
        parts: [
          B(SB.x, SB.y, 225, 210, 0.30, -0.55, 0.85),
          B(SB.x, SB.y, 225, 210, 0.30, 1.05, 2.30),
          B(SB.x, SB.y, 225, 210, 0.30, 2.50, 3.70),
          B(SB.x, SB.y, 225, 210, 0.30, 3.90, 5.30),
          E(SB.x, SB.y, 56, 46, 0, 0.14, 3)
        ],
        highlands: [
          { x: SB.x, y: SB.y, rx: 46, ry: 38, type: 'rock' },
          { x: SB.x + 40, y: SB.y - 180, rx: 90, ry: 40, type: 'high' }
        ],
        paths: [[SB.x, SB.y - 30], [SB.x, SB.y + 30], [SB.x - 36, SB.y], [SB.x + 36, SB.y]],
        docks: [], bridges: [],
        scatter: { palm: 20, fern: 8, rock: 5, bush: 6, boulder: 2 },
        landmarks: [
          { type: 'shark', x: SB.x, y: SB.y - 44, rot: 0 },
          { type: 'shark', x: SB.x, y: SB.y + 44, rot: 2 },
          { type: 'shark', x: SB.x - 44, y: SB.y, rot: 3 },
          { type: 'shark', x: SB.x + 44, y: SB.y, rot: 1 },
          { type: 'campfire', x: SB.x - 30, y: SB.y + 20 },
          { type: 'crate', x: SB.x + 30, y: SB.y + 10 },
          { type: 'shrine', x: SB.x - 120, y: SB.y - 160 },
          { type: 'shrine', x: SB.x + 130, y: SB.y + 150 }
        ],
        treasure: [[SB.x - 150, SB.y - 150], [SB.x + 150, SB.y + 140]],
        bottles: [[SB.x - 255, SB.y + 40], [SB.x + 240, SB.y - 60]]
      },
      {
        id: 'snake', name: 'SNAKE ISLAND', kind: 'cluster',
        /* three isles in a row with shallow wading channels between */
        parts: [
          E(SN.x - 145, SN.y - 5, 62, 50, 0.10, 0.14, 3),
          E(SN.x, SN.y, 120, 72, -0.12, 0.10, 5),
          E(SN.x + 45, SN.y + 18, 72, 52, 0.20, 0.12, 8),
          E(SN.x + 165, SN.y - 12, 66, 54, 0, 0.14, 9)
        ],
        highlands: [
          { x: SN.x - 5, y: SN.y - 20, rx: 58, ry: 38, type: 'high' },
          { x: SN.x + 170, y: SN.y - 15, rx: 40, ry: 30, type: 'rock' },
          { x: SN.x - 145, y: SN.y - 10, rx: 30, ry: 22, type: 'high' }
        ],
        paths: [[SN.x - 180, SN.y], [SN.x - 100, SN.y], [SN.x, SN.y], [SN.x + 100, SN.y], [SN.x + 190, SN.y]],
        docks: [], bridges: [],
        scatter: { palm: 30, fern: 22, rock: 8, bush: 8, boulder: 3 },
        landmarks: [
          { type: 'serpent', x: SN.x - 60, y: SN.y - 30, rot: 0 },
          { type: 'serpent', x: SN.x + 80, y: SN.y + 10, rot: 1 },
          { type: 'serpent', x: SN.x - 150, y: SN.y + 25, rot: 2 },
          { type: 'totem', x: SN.x + 10, y: SN.y - 35 }
        ],
        treasure: [[SN.x - 10, SN.y + 15], [SN.x + 150, SN.y + 5]],
        bottles: [[SN.x - 190, SN.y + 40], [SN.x + 200, SN.y + 30]]
      },
      {
        id: 'lookout', name: 'LOOKOUT POINT', kind: 'bluff',
        /* low bluff with a rocky south rim, a north beach and an east spit */
        parts: [
          E(LO.x, LO.y, 195, 100, 0, 0.10, 2),
          E(LO.x + 165, LO.y + 15, 68, 38, 0, 0.16, 5),
          E(LO.x - 60, LO.y - 20, 80, 70, 0, 0.12, 7)
        ],
        highlands: [
          { x: LO.x - 30, y: LO.y + 35, rx: 120, ry: 50, type: 'rock' },
          { x: LO.x - 120, y: LO.y - 5, rx: 65, ry: 42, type: 'high' }
        ],
        paths: [[LO.x - 150, LO.y - 10], [LO.x - 80, LO.y - 20], [LO.x - 30, LO.y - 30], [LO.x + 80, LO.y - 10], [LO.x + 160, LO.y - 10]],
        docks: [], bridges: [],
        scatter: { palm: 8, fern: 12, rock: 6, bush: 5, boulder: 3 },
        landmarks: [
          { type: 'tower', x: LO.x - 30, y: LO.y - 32, solid: true },
          { type: 'lantern', x: LO.x - 100, y: LO.y - 5, solid: true }
        ],
        treasure: [[LO.x - 10, LO.y - 55], [LO.x + 120, LO.y + 10]],
        bottles: [[LO.x + 190, LO.y + 20]]
      },
      {
        id: 'booty', name: 'BOOTY ISLE', kind: 'islet',
        /* steep tooth: a broad palm crown, a narrow neck and a small south lobe */
        parts: [
          E(BO.x, BO.y - 35, 92, 86, 0.10, 0.13, 3),
          E(BO.x + 35, BO.y - 55, 50, 42, 0, 0.15, 6),
          E(BO.x, BO.y + 45, 24, 36, 0, 0.10, 7),
          E(BO.x - 5, BO.y + 115, 48, 42, 0, 0.16, 5)
        ],
        highlands: [
          { x: BO.x + 35, y: BO.y - 55, rx: 42, ry: 32, type: 'rock' },
          { x: BO.x - 20, y: BO.y - 20, rx: 40, ry: 30, type: 'high' }
        ],
        paths: [[BO.x, BO.y + 150], [BO.x, BO.y + 45], [BO.x - 10, BO.y - 20], [BO.x + 10, BO.y - 70]],
        docks: [], bridges: [],
        scatter: { palm: 4, fern: 4, rock: 6, boulder: 3 },
        landmarks: [
          { type: 'rock', x: BO.x + 55, y: BO.y - 20 },
          { type: 'skull', x: BO.x - 30, y: BO.y + 70 }
        ],
        treasure: [[BO.x - 10, BO.y - 20]],
        bottles: [[BO.x - 60, BO.y + 110]]
      },
      {
        id: 'castaway', name: 'CASTAWAY ISLE', kind: 'cay',
        /* low sandbar with crooked palms, barrels and a half-buried rowboat */
        parts: [E(CA.x, CA.y, 48, 108, 0, 0.10, 4)],
        highlands: [{ x: CA.x, y: CA.y, rx: 30, ry: 64, type: 'high' }],
        paths: [], docks: [], bridges: [],
        scatter: { palm: 6, fern: 3, rock: 2, barrel: 4, crate: 2, bush: 2 },
        landmarks: [
          { type: 'rowboat', x: CA.x + 38, y: CA.y + 70 },
          { type: 'barrel', x: CA.x - 24, y: CA.y + 10 },
          { type: 'barrel', x: CA.x - 14, y: CA.y + 28 },
          { type: 'skull', x: CA.x + 16, y: CA.y - 30 }
        ],
        treasure: [[CA.x, CA.y - 40]], bottles: [[CA.x - 20, CA.y + 96]]
      },
      {
        id: 'cutlass', name: 'CUTLASS CAY', kind: 'cay',
        /* long narrow reef with a sharp rock middle and a north islet */
        parts: [
          E(CU.x, CU.y - 135, 26, 20, 0, 0.20, 3),
          E(CU.x, CU.y, 44, 98, 0.05, 0.12, 5),
          E(CU.x - 12, CU.y + 112, 30, 26, 0, 0.16, 8)
        ],
        highlands: [{ x: CU.x, y: CU.y, rx: 24, ry: 40, type: 'rock' }],
        paths: [], docks: [], bridges: [],
        scatter: { palm: 6, fern: 3, rock: 8, boulder: 3 },
        landmarks: [
          { type: 'skull', x: CU.x + 14, y: CU.y + 40 },
          { type: 'boulder', x: CU.x + 20, y: CU.y - 60 }
        ],
        treasure: [[CU.x, CU.y + 20]], bottles: [[CU.x - 30, CU.y + 100]]
      },
      {
        id: 'fools', name: 'FOOLS LAGOON', kind: 'cay',
        /* crescent sand cay with a shallow tidal pool on its sheltered side */
        parts: [
          E(FO.x, FO.y, 150, 108, 0.15, 0.12, 4),
          S(FO.x + 55, FO.y + 20, 55, 42, 0, 0.14, 6)
        ],
        highlands: [{ x: FO.x - 55, y: FO.y - 25, rx: 58, ry: 38, type: 'high' }],
        paths: [[FO.x - 90, FO.y + 30], [FO.x - 20, FO.y + 10]], docks: [], bridges: [],
        scatter: { palm: 8, fern: 5, rock: 3, bush: 3 },
        landmarks: [{ type: 'lantern', x: FO.x - 60, y: FO.y + 40 }],
        treasure: [[FO.x - 40, FO.y + 30]], bottles: [[FO.x - 60, FO.y + 60]]
      },
      {
        id: 'paradise', name: 'PARADISE SPRING', kind: 'spring',
        /* lush green isle with a freshwater pond and small cascades */
        parts: [E(PA.x, PA.y, 155, 125, 0, 0.09, 6)],
        ponds: [[PA.x, PA.y, 52, 40]],
        highlands: [
          { x: PA.x - 45, y: PA.y - 55, rx: 58, ry: 36, type: 'high' },
          { x: PA.x + 62, y: PA.y - 32, rx: 40, ry: 28, type: 'high' }
        ],
        paths: [[PA.x - 90, PA.y + 90], [PA.x - 70, PA.y + 40], [PA.x - 66, PA.y - 5], [PA.x - 20, PA.y - 50]],
        docks: [], bridges: [],
        scatter: { palm: 18, fern: 16, rock: 8, bush: 6, boulder: 3 },
        landmarks: [
          { type: 'waterfall', x: PA.x - 58, y: PA.y - 5 },
          { type: 'lantern', x: PA.x + 60, y: PA.y + 40 }
        ],
        treasure: [[PA.x + 80, PA.y + 40]], bottles: [[PA.x - 90, PA.y + 60]]
      },
    ].concat(genAll());
  }

  /* ===================================================================
     REGION FIELD: island-weighted influence used for ocean colour,
     weather, hazards and the chart quadrants.
     =================================================================== */
  var REGION_NAME = {
    shore: 'SHORES OF PLENTY', ancient: 'THE ANCIENT ISLES',
    wilds: 'THE WILDS', roar: "THE DEVIL'S ROAR", frost: 'THE FROZEN FRONTIER', sea: "NO MAN'S SEA"
  };
  function buildRegionField() {
    var anchors = [[], [], [], [], []];
    islands.forEach(function (is) {
      if (is.decor) return;
      var rg = is.region === 'sea' ? (SEA_TERRAIN[is.id] || 'ancient') : is.region;
      var k = REGION_INDEX[rg];
      if (k === undefined) return;
      anchors[k].push([is.parts[0].x / CELL, is.parts[0].y / CELL]);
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
            for (var oy = -1; oy <= 1; oy++) {
              for (var ox = -1; ox <= 1; ox++) {
                var rr = Math.max(0, Math.min(GRID - 1, r2 + oy));
                var cc = Math.max(0, Math.min(GRID - 1, c2 + ox));
                acc += F[(rr * GRID + cc) * 5 + q2]; n++;
              }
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
    for (var dy = 0; dy < 2; dy++) {
      for (var dx = 0; dx < 2; dx++) {
        var c = Math.max(0, Math.min(GRID - 1, c0 + dx));
        var r = Math.max(0, Math.min(GRID - 1, r0 + dy));
        var wt = (dx ? fu : 1 - fu) * (dy ? fv : 1 - fv);
        for (var k = 0; k < 5; k++) out[k] += regionField[(r * GRID + c) * 5 + k] * wt;
      }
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

  /* ===================================================================
     EXPANSION: every region and island on the real 26x26 chart.
     =================================================================== */
  var TAVERN_NAME = {
    shore: 'THE SUNKEN SOT', ancient: 'THE DROWNED RAT',
    wilds: 'THE GILDED GOBLET', roar: 'THE ROARING GULL', frost: 'THE FROSTBITE FLAGON', sea: 'THE SEA DOG TAVERN'
  };
  var REGION_KEYS = ['shore', 'ancient', 'wilds', 'roar', 'frost'];
  var REGION_INDEX = { shore: 0, ancient: 1, wilds: 2, roar: 3, frost: 4 };
  /* central no-man's-sea islands borrow the nearest main biome for terrain */
  var SEA_TERRAIN = { seadog: 'shore', reapers: 'wilds', uncharted1: 'ancient', uncharted2: 'ancient' };
  var regionField = null;

  var SCATTER_BY_REGION = {
    shore: { palm: 14, fern: 8, rock: 5, bush: 6, boulder: 2, coral: 8, hibiscus: 6, crate: 2, barrel: 1 },
    ancient: { palm: 16, fern: 18, rock: 7, bush: 8, boulder: 4, barrel: 2 },
    wilds: { deadtree: 12, bramble: 9, rock: 12, boulder: 6, driftwood: 6, banner: 3, skull: 3, bones: 2, cage: 2, wreck: 1 },
    roar: { stump: 10, crystal: 6, rock: 13, boulder: 8, skull: 3, bones: 4, geyser: 3 },
    frost: { icespike: 10, snowpine: 12, rock: 8, snowmound: 9, boulder: 5, icechunk: 7, bones: 1 },
    sea: { palm: 8, fern: 6, rock: 8, bush: 5, boulder: 4 }
  };
  var SCENIC_BY_REGION = {
    shore: ['coral', 'campfire', 'cavemouth', 'tower', 'hibiscus'],
    ancient: ['pillar', 'ruinwall', 'totem', 'serpent_painting', 'stone_arch'],
    wilds: ['deadtree', 'wreck', 'bramble', 'ribcage', 'banner'],
    roar: ['crystal', 'stump', 'geyser', 'bones', 'cavemouth'],
    frost: ['icewreck', 'glaciarch', 'icespike', 'snowpine', 'campfire'],
    sea: ['wreck', 'ruinwall', 'pillar', 'campfire']
  };

  /* id, name, kind, column, row, region — real in-game squares */
  var ISLANDS = [
    ['sanctuary', 'SANCTUARY OUTPOST', 'outpost', 'F', 7, 'shore'],
    ['merrick', 'GOLDEN SANDS OUTPOST', 'outpost', 'D', 10, 'shore'],
    ['galleon', "GALLEON'S GRAVE OUTPOST", 'outpost', 'R', 8, 'wilds'],
    ['dagger', 'DAGGER TOOTH OUTPOST', 'outpost', 'M', 8, 'wilds'],
    ['morrow', "MORROW'S PEAK OUTPOST", 'outpost', 'V', 17, 'roar'],

    ['spoils', 'THE SPOILS OF PLENTY STORE', 'seaport', 'B', 7, 'shore'],
    ['northstar', 'THE NORTH STAR SEAPOST', 'seaport', 'H', 10, 'shore'],
    ['finest', 'THE FINEST TRADING POST', 'seaport', 'F', 17, 'ancient'],
    ['stephens', "STEPHEN'S SPOILS", 'seaport', 'L', 15, 'ancient'],
    ['wildstore', 'THE WILD TREASURES STORE', 'seaport', 'O', 4, 'wilds'],
    ['paceseast', 'THREE PACES EAST SEAPOST', 'seaport', 'S', 10, 'wilds'],
    ['brians', "BRIAN'S BAZAAR", 'seaport', 'Y', 12, 'roar'],
    ['roaringtraders', 'ROARING TRADERS', 'seaport', 'U', 20, 'roar'],

    ['keelhaul', 'KEEL HAUL FORT', 'fort', 'C', 6, 'shore'],
    ['hiddenkeep', 'HIDDEN SPRING KEEP', 'fort', 'I', 8, 'shore'],
    ['sailorsknot', "SAILOR'S KNOT STRONGHOLD", 'fort', 'E', 14, 'shore'],
    ['lostgold', 'LOST GOLD FORT', 'fort', 'H', 17, 'ancient'],
    ['damned', 'FORT OF THE DAMNED', 'fort', 'L', 14, 'ancient'],
    ['crowsnest', "THE CROW'S NEST FORTRESS", 'fort', 'O', 17, 'ancient'],
    ['skullkeep', 'SKULL KEEP', 'fort', 'P', 9, 'wilds'],
    ['krakenwatch', 'KRAKEN WATCHTOWER', 'fort', 'L', 6, 'wilds'],
    ['sharkfin', 'SHARK FIN CAMP', 'fort', 'P', 5, 'wilds'],
    ['molten', 'MOLTEN SANDS FORTRESS', 'fort', 'Z', 11, 'roar'],

    ['cannoncove', 'CANNON COVE', 'large', 'G', 10, 'shore'],
    ['crescent', 'CRESCENT ISLE', 'large', 'B', 9, 'shore'],
    ['lonecove', 'LONE COVE', 'large', 'H', 6, 'shore'],
    ['mermaids', "MERMAID'S HIDEAWAY", 'large', 'B', 13, 'shore'],
    ['sailorsbounty', "SAILOR'S BOUNTY", 'large', 'C', 4, 'shore'],
    ['smugglers', "SMUGGLERS' BAY", 'large', 'F', 3, 'shore'],
    ['wanderers', "WANDERER'S REFUGE", 'large', 'F', 12, 'shore'],
    ['plundervalley', 'PLUNDER VALLEY', 'large', 'G', 16, 'ancient'],
    ['krakensfall', "KRAKEN'S FALL", 'large', 'R', 12, 'wilds'],
    ['marauders', "MARAUDER'S ARCH", 'large', 'Q', 3, 'wilds'],
    ['oldfaithful', 'OLD FAITHFUL ISLE', 'large', 'M', 4, 'wilds'],
    ['shipwreckbay', 'SHIPWRECK BAY', 'large', 'M', 10, 'wilds'],
    ['crookedmasts', 'THE CROOKED MASTS', 'large', 'O', 11, 'wilds'],
    ['sunkengrove', 'THE SUNKEN GROVE', 'large', 'P', 7, 'wilds'],
    ['ashenreaches', 'ASHEN REACHES', 'large', 'V', 23, 'roar'],
    ['fetchers', "FETCHER'S REST", 'large', 'V', 12, 'roar'],
    ['flintlock', 'FLINTLOCK PENINSULA', 'large', 'W', 14, 'roar'],
    ['rubysfall', "RUBY'S FALL", 'large', 'Y', 16, 'roar'],
    ['devilsthirst', "THE DEVIL'S THIRST", 'large', 'W', 21, 'roar'],

    ['bouldercay', 'BOULDER CAY', 'small', 'G', 5, 'shore'],
    ['whispers', 'LAGOON OF WHISPERS', 'small', 'D', 12, 'shore'],
    ['lonelyisle', 'LONELY ISLE', 'small', 'G', 8, 'shore'],
    ['picaroon', 'PICAROON PALMS', 'small', 'I', 4, 'shore'],
    ['rapier', 'RAPIER CAY', 'small', 'D', 8, 'shore'],
    ['rumrunner', 'RUM RUNNER ISLE', 'small', 'H', 9, 'shore'],
    ['saltysands', 'SALTY SANDS', 'small', 'G', 3, 'shore'],
    ['sandyshallows', 'SANDY SHALLOWS', 'small', 'D', 5, 'shore'],
    ['seadogrest', "SEA DOG'S REST", 'small', 'C', 11, 'shore'],
    ['twingroves', 'TWIN GROVES', 'small', 'H', 11, 'shore'],
    ['barnacle', 'BARNACLE CAY', 'small', 'O', 15, 'ancient'],
    ['chicken', 'CHICKEN ISLE', 'small', 'I', 16, 'ancient'],
    ['mutineer', 'MUTINEER ROCK', 'small', 'N', 19, 'ancient'],
    ['oldsalts', 'OLD SALTS ATOLL', 'small', 'F', 18, 'ancient'],
    ['blacksand', 'BLACK SAND ATOLL', 'small', 'O', 3, 'wilds'],
    ['blackwater', 'BLACK WATER ENCLAVE', 'small', 'R', 5, 'wilds'],
    ['blindmans', "BLIND MAN'S LAGOON", 'small', 'N', 6, 'wilds'],
    ['lastwords', 'ISLE OF LAST WORDS', 'small', 'O', 9, 'wilds'],
    ['liarsbackbone', "LIAR'S BACKBONE", 'small', 'S', 11, 'wilds'],
    ['plight', "PLUNDERER'S PLIGHT", 'small', 'Q', 6, 'wilds'],
    ['scurvy', 'SCURVY ISLEY', 'small', 'K', 4, 'wilds'],
    ['sharktooth', 'SHARK TOOTH KEY', 'small', 'P', 13, 'wilds'],
    ['shiver', 'SHIVER RETREAT', 'small', 'Q', 11, 'wilds'],
    ['trirock', 'TRI-ROCK ISLE', 'small', 'R', 10, 'wilds'],
    ['brimstone', 'BRIMSTONE ROCK', 'small', 'X', 18, 'roar'],
    ['cinder', 'CINDER ISLET', 'small', 'U', 14, 'roar'],
    ['cursewater', 'CURSEWATER SHORES', 'small', 'Y', 13, 'roar'],
    ['flamesend', "FLAME'S END", 'small', 'V', 19, 'roar'],
    ['brink', 'THE FORSAKEN BRINK', 'small', 'U', 16, 'roar'],
    ['glowstone', 'GLOWSTONE CAY', 'small', 'Z', 18, 'roar'],
    ['magmatide', "MAGMA'S TIDE", 'small', 'Y', 20, 'roar'],
    ['roaringsands', 'ROARING SANDS', 'small', 'U', 21, 'roar'],
    ['scorched', 'SCORCHED PASS', 'small', 'X', 11, 'roar'],

    /* THE FROZEN FRONTIER: the south-west quadrant */
    ['rimehold', 'RIMEHOLD GLACIAL OUTPOST', 'outpost', 'C', 21, 'frost'],
    ['frostbite', 'FROSTBITE SEAPOST', 'seaport', 'E', 23, 'frost'],
    ['icebreaker', 'ICEBREAKER SEA FORT', 'fort', 'B', 18, 'frost'],
    ['glaciarch', 'THE GLACIER ARCH', 'large', 'H', 22, 'frost'],
    ['icebound', 'THE ICEBOUND GALLEON', 'large', 'A', 24, 'frost'],
    ['narwhal', 'NARWHAL REACH', 'large', 'G', 25, 'frost'],
    ['whitecap', 'WHITECAP CRAG', 'large', 'E', 20, 'frost'],
    ['rimecay', 'RIME CAY', 'small', 'A', 16, 'frost'],
    ['floeshelf', 'FLOE SHELF', 'small', 'C', 16, 'frost'],
    ['hoarfrost', 'HOARFROST ATOLL', 'small', 'D', 18, 'frost'],
    ['snowdrift', 'SNOWDRIFT KEY', 'small', 'G', 21, 'frost'],
    ['icicle', 'ICICLE ROCK', 'small', 'B', 21, 'frost'],
    ['blizzardbluff', 'BLIZZARD BLUFF', 'small', 'F', 22, 'frost'],
    ['shiverspire', 'SHIVERSPIRE', 'small', 'D', 26, 'frost'],
    ['aurorarest', 'AURORA REST', 'small', 'B', 26, 'frost'],
    ['crackedkeel', 'CRACKED KEEL ISLE', 'small', 'C', 23, 'frost'],

    ['seadog', 'THE GLORIOUS SEA DOG TAVERN (K-11)', 'hideout', 'K', 11, 'sea'],
    ['uncharted1', 'HOLLOW CAY', 'small', 'K', 9, 'sea'],
    ['uncharted2', 'THE WANDERING ROCK', 'small', 'N', 13, 'sea'],
    ['reapers', "THE REAPER'S HIDEOUT", 'large', 'I', 12, 'sea']
  ];

  function cellX(col) { return (col.charCodeAt(0) - 65 + 0.5) * CELL; }
  function cellY(row) { return (row - 0.5) * CELL; }
  /* the three Sea of Thieves size tiers: islets/cays, outposts and medium isles, great isles/hideout */
  function tierOf(is) {
    if (is.kind === 'small' || is.kind === 'seaport') return 1;
    if (is.kind === 'outpost' || is.kind === 'fort') return 2;
    return 3;
  }
  function tierScale(is) {
    /* uniform sea growth keeps every chart neighbour in its own water; the tier silhouette
       differences come from the hand-built shapes, not from inflating one isle into its neighbour. */
    return 1;
  }
  function nameSeed(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function genAll() {
    var out = [];
    for (var i = 0; i < ISLANDS.length; i++) out.push(genIsland(ISLANDS[i]));
    return out;
  }

  function genIsland(d) {
    var id = d[0], name = d[1], kind = d[2], col = d[3], row = d[4], region = d[5];
    var rnd = mulberry(nameSeed(id));
    var cx = cellX(col), cy = cellY(row);
    var big = kind === 'outpost' || kind === 'large' || kind === 'hideout';
    /* each of the outposts carries a whole harbour town, so its landmass is half again as wide
       as a broad isle: two arms round a cove, a beach shelf and a rocky headland */
    var base = kind === 'outpost' ? 252 + rnd() * 22
      : big ? 180 + rnd() * 30
        : kind === 'fort' ? 116 + rnd() * 14
          : kind === 'seaport' ? 60 + rnd() * 6
            : 66 + rnd() * 46;
    var RX = base * (0.94 + rnd() * 0.26), RY = base * (0.86 + rnd() * 0.24);
    var rot = (rnd() - 0.5) * 0.6, a0 = rnd() * Math.PI * 2;
    var seed = Math.floor(rnd() * 900) + 2;
    var is = {
      id: id, name: name, kind: kind, region: region, seed: seed,
      parts: [], highlands: [], paths: [], carve: [], docks: [], bridges: [],
      scatter: {}, landmarks: [], treasure: [], bottles: [], ponds: [], lava: [], plaza: []
    };

    /* --- silhouette --- */
    var ring = { oldsalts: 1, blackwater: 1, trirock: 1, magmatide: 1 }[id];
    if (ring) {
      for (var g = 0; g < 4; g++) {
        var st = -0.5 + g * 1.55 + rnd() * 0.2;
        is.parts.push(B(cx, cy, RX, RY, 0.28, st, st + 1.2));
      }
      is.parts.push(E(cx, cy, 42, 36, 0, 0.14, seed));
    } else if (kind === 'outpost') {
      /* harbour silhouette: a wide main mass, two arms running out to the water with the
         cove between them, a low beach shelf and the rocky headland across the bay */
      var hd = Math.floor(rnd() * 4);
      var ha = hd * Math.PI / 2;
      var hux = Math.cos(ha), huy = Math.sin(ha), qux = -huy, quy = hux;
      is.hd = hd;
      is.harbour = { x: cx + hux * RX * 0.92, y: cy + huy * RY * 0.92, dir: ha };
      is.parts.push(E(cx, cy, RX, RY, 0.05, 0.05, seed));
      is.parts.push(E(cx + hux * RX * 0.60, cy + huy * RY * 0.60, RX * 0.32, RY * 0.32, ha, 0.07, seed + 2));
      for (var arm = -1; arm <= 1; arm += 2) {
        is.parts.push(E(cx + hux * RX * 0.56 + qux * RX * 0.54 * arm,
          cy + huy * RY * 0.56 + quy * RY * 0.54 * arm,
          RX * 0.36, RY * 0.26, ha + arm * 0.62, 0.08, seed + 4 + arm));
      }
      is.parts.push(E(cx - hux * RX * 0.54 + qux * RX * 0.44,
        cy - huy * RY * 0.54 + quy * RY * 0.44,
        RX * 0.36, RY * 0.32, ha + 2.3, 0.09, seed + 7));
      /* the cove itself: a bite out of the harbour rim, the pier lands in it */
      is.parts.push(S(cx + hux * RX * 0.86, cy + huy * RY * 0.86, RX * 0.30, RY * 0.30, ha, 0.08, seed + 9));
    } else {
      var style = (kind === 'outpost' || kind === 'seaport' || kind === 'hideout') ? 0 : (nameSeed(id) >>> 4) % 6;
      if (id === 'glaciarch') style = 6; else if (id === 'icebound') style = 3; else if (id === 'whitecap') style = 5;
      var wob0 = 0.09 + rnd() * 0.04, ba = a0 + Math.PI;
      if (style === 1) {                                   /* crescent: a bite out of one flank */
        is.parts.push(E(cx, cy, RX * 1.05, RY * 0.9, rot, wob0, seed));
        is.parts.push(E(cx + Math.cos(a0) * RX * 0.72, cy + Math.sin(a0) * RY * 0.6, RX * 0.3, RY * 0.3, rot, 0.12, seed + 4));
        is.parts.push(S(cx + Math.cos(ba) * RX * 0.8, cy + Math.sin(ba) * RY * 0.8, RX * 0.46, RY * 0.4, ba, 0.12, seed + 11));
      } else if (style === 2) {                            /* chain: three beads along a spine */
        is.parts.push(E(cx, cy, RX * 0.72, RY * 0.72, rot, wob0, seed));
        for (var cb = -1; cb <= 1; cb += 2) is.parts.push(E(cx + Math.cos(rot) * RX * 0.88 * cb, cy + Math.sin(rot) * RY * 0.88 * cb, RX * 0.44, RY * 0.4, rot + cb * 0.3, 0.1, seed + 4 + cb * 3));
        is.parts.push(S(cx + Math.cos(rot + 1.57) * RX * 0.86, cy + Math.sin(rot + 1.57) * RY * 0.86, RX * 0.32, RY * 0.22, rot, 0.14, seed + 9));
      } else if (style === 3) {                            /* horn: long, narrow, with a curled tail */
        is.parts.push(E(cx, cy, RX * 1.3, RY * 0.62, rot, wob0, seed));
        is.parts.push(E(cx + Math.cos(rot) * RX * 1.1, cy + Math.sin(rot) * RY * 0.9 + RY * 0.35, RX * 0.3, RY * 0.4, rot + 0.7, 0.1, seed + 5));
        is.parts.push(S(cx - Math.cos(rot) * RX * 0.2, cy + RY * 0.62, RX * 0.3, RY * 0.14, rot, 0.14, seed + 12));
      } else if (style === 4) {                            /* twin lobes with a pinched neck */
        is.parts.push(E(cx, cy, RX * 0.8, RY * 0.8, rot, wob0, seed));
        is.parts.push(E(cx + Math.cos(a0) * RX * 0.95, cy + Math.sin(a0) * RY * 0.95, RX * 0.58, RY * 0.56, rot + 0.4, 0.1, seed + 4));
        is.parts.push(S(cx + Math.cos(a0 + 1.7) * RX * 0.8, cy + Math.sin(a0 + 1.7) * RY * 0.8, RX * 0.22, RY * 0.22, 0, 0.1, seed + 8));
      } else if (style === 5) {                            /* star: four arms and four coves */
        is.parts.push(E(cx, cy, RX * 0.7, RY * 0.7, rot, wob0, seed));
        for (var sa = 0; sa < 4; sa++) {
          var an2 = a0 + sa * Math.PI / 2;
          is.parts.push(E(cx + Math.cos(an2) * RX * 0.78, cy + Math.sin(an2) * RY * 0.78, RX * 0.34, RY * 0.3, an2, 0.1, seed + 3 + sa * 2));
          is.parts.push(S(cx + Math.cos(an2 + Math.PI / 4) * RX * 0.98, cy + Math.sin(an2 + Math.PI / 4) * RY * 0.98, RX * 0.2, RY * 0.2, 0, 0.1, seed + 20 + sa));
        }
      } else if (style === 6) {                            /* glacier arch: two pillars joined by a bridge over a lagoon */
        is.parts.push(E(cx - RX * 0.7, cy, RX * 0.42, RY * 0.8, rot, 0.1, seed));
        is.parts.push(E(cx + RX * 0.7, cy, RX * 0.42, RY * 0.8, rot, 0.1, seed + 3));
        is.parts.push(E(cx, cy - RY * 0.55, RX * 0.8, RY * 0.22, 0, 0.08, seed + 6));
        is.parts.push(E(cx, cy + RY * 0.5, RX * 0.55, RY * 0.3, 0, 0.1, seed + 8));
        is.parts.push(S(cx, cy + RY * 0.0, RX * 0.3, RY * 0.22, 0, 0.1, seed + 11));
      } else {
        is.parts.push(E(cx, cy, RX, RY, rot, wob0, seed));
        var lobes = kind === 'seaport' ? 1 : 2 + Math.floor(rnd() * 2);
        for (var l = 0; l < lobes; l++) {
          var la = a0 + l * (Math.PI * 2 / lobes) + rnd() * 0.6;
          is.parts.push(E(cx + Math.cos(la) * RX * 0.6, cy + Math.sin(la) * RY * 0.6,
            RX * (0.26 + rnd() * 0.16), RY * (0.24 + rnd() * 0.16), rot + rnd() * 0.8, 0.12, seed + 4 + l * 3));
        }
        is.parts.push(S(cx + Math.cos(ba) * RX * 0.96, cy + Math.sin(ba) * RY * 0.96,
          RX * 0.24, RY * 0.24, ba, 0.14, seed + 11));
      }
    }

    /* --- signature silhouettes: hand-shaped landmarks for the four story islands --- */
    if (id === 'sanctuary' || id === 'galleon' || id === 'merrick') {
      is.parts = []; is.hd = 1; hux = 0; huy = 1; qux = -1; quy = 0; ha = Math.PI / 2;
      is.harbour = { x: cx, y: cy + RY * 0.92, dir: ha };
      if (id === 'sanctuary') {                                  /* crescent sandbar round a turquoise lagoon, sea-arch on the north ridge */
        is.parts.push(E(cx, cy - RY * 0.1, RX * 0.8, RY * 0.62, 0, 0.06, seed));
        is.parts.push(E(cx - RX * 0.7, cy + RY * 0.42, RX * 0.3, RY * 0.5, -0.3, 0.07, seed + 3));
        is.parts.push(E(cx + RX * 0.7, cy + RY * 0.42, RX * 0.3, RY * 0.5, 0.3, 0.07, seed + 5));
        is.parts.push(E(cx, cy - RY * 0.72, RX * 0.62, RY * 0.2, 0, 0.06, seed + 7));
        is.parts.push(S(cx, cy + RY * 0.52, RX * 0.4, RY * 0.26, 0, 0.05, seed + 9));       /* the lagoon */
        is.parts.push(S(cx, cy - RY * 0.74, RX * 0.1, RY * 0.09, 0, 0.04, seed + 11));      /* arch window */
        is.highlands.push({ x: cx, y: cy - RY * 0.72, rx: RX * 0.5, ry: RY * 0.16, type: 'rock' });
        is.bridges.push({ x: cx - RX * 0.74, y: cy + RY * 0.3, w: RX * 0.4, h: 12 }, { x: cx + RX * 0.34, y: cy + RY * 0.3, w: RX * 0.4, h: 12 });
      } else if (id === 'galleon') {                             /* a wrecked galleon hull riding the central sea stack */
        is.parts.push(E(cx, cy + RY * 0.1, RX * 0.55, RY * 0.5, 0, 0.1, seed));
        is.parts.push(E(cx - RX * 0.1, cy - RY * 0.18, RX * 0.98, RY * 0.3, 0.2, 0.05, seed + 3));   /* hull */
        is.parts.push(E(cx + RX * 0.96, cy - RY * 0.4, RX * 0.22, RY * 0.12, 0.55, 0.06, seed + 5)); /* bow */
        is.parts.push(E(cx - RX * 0.98, cy - RY * 0.02, RX * 0.2, RY * 0.16, 0.2, 0.06, seed + 7));  /* stern castle */
        is.highlands.push({ x: cx, y: cy - RY * 0.12, rx: RX * 0.6, ry: RY * 0.26, type: 'rock' });
        is.bridges.push({ x: cx - RX * 0.5, y: cy + RY * 0.4, w: 14, h: RY * 0.5 }, { x: cx + RX * 0.36, y: cy + RY * 0.4, w: 14, h: RY * 0.5 });
      } else {                                                   /* Golden Sands: four-islet reference layout */
        var GR = RX;
        is.golden = true;
        /* four islets laid out 1:1 on the blueprint: NW bean top-left, SW teardrop bottom-left, round tavern hub centre, N-S kidney east */
        is.parts.push(E(cx - GR * 0.50, cy - GR * 0.21, GR * 0.19, GR * 0.24, -0.10, 0.10, seed));
        is.parts.push(E(cx - GR * 0.44, cy + GR * 0.35, GR * 0.16, GR * 0.19, 0.38, 0.10, seed + 3));
        is.parts.push(E(cx - GR * 0.03, cy + GR * 0.06, GR * 0.21, GR * 0.15, 0.02, 0.15, seed + 5));
        is.parts.push(E(cx + GR * 0.52, cy - GR * 0.04, GR * 0.13, GR * 0.27, 0.06, 0.17, seed + 7));
        /* the scattered sea stacks of the turquoise channels, where the blueprint puts them */
        is.parts.push(E(cx + GR * 0.05, cy - GR * 0.29, GR * 0.035, GR * 0.040, 0, 0.20, seed + 9));
        is.parts.push(E(cx + GR * 0.28, cy - GR * 0.32, GR * 0.030, GR * 0.036, 0.2, 0.20, seed + 11));
        is.parts.push(E(cx - GR * 0.19, cy - GR * 0.33, GR * 0.014, GR * 0.018, 0, 0.20, seed + 13));
        is.parts.push(E(cx - GR * 0.15, cy - GR * 0.31, GR * 0.012, GR * 0.016, 0, 0.20, seed + 15));
        is.parts.push(E(cx - GR * 0.11, cy + GR * 0.36, GR * 0.036, GR * 0.040, 0, 0.20, seed + 17));
        is.parts.push(E(cx + GR * 0.17, cy + GR * 0.28, GR * 0.026, GR * 0.030, 0, 0.20, seed + 19));
        is.parts.push(E(cx - GR * 0.12, cy + GR * 0.24, GR * 0.018, GR * 0.022, 0, 0.20, seed + 21));
        is.parts.push(E(cx - GR * 0.01, cy + GR * 0.23, GR * 0.020, GR * 0.022, 0, 0.20, seed + 23));
        /* Boulders are individual grounded prop clusters, not flat highland ellipses. */
        is.highlands = [];
        is.harbour = { x: cx - GR * 0.44, y: cy + GR * 0.55, dir: Math.PI / 2 };
      }
    }
    if (id === 'seadog') {
      /* K-11: a diagonal SW-to-NE main spine, four detached rock islets and a white limestone
         needle. The old single-blob hideout is replaced completely. */
      var SR = RX, sa = -0.70, sax = Math.cos(sa), say = Math.sin(sa);
      function sat(t, off) { return { x: cx + sax * t - say * off, y: cy + say * t + sax * off }; }
      is.k11 = true;
      is.parts = []; is.highlands = []; is.sandbars = [];
      /* 0 main spine: broad middle, SW tavern shelf, NE peak shelf */
      is.parts.push(E(cx, cy, SR * 0.78, SR * 0.42, sa, 0.13, seed));
      var sw0 = sat(-SR * 0.56, -SR * 0.04);
      is.parts.push(E(sw0.x, sw0.y, SR * 0.50, SR * 0.38, sa + 0.08, 0.12, seed + 3));
      var ne0 = sat(SR * 0.58, SR * 0.02);
      is.parts.push(E(ne0.x, ne0.y, SR * 0.54, SR * 0.40, sa - 0.05, 0.12, seed + 5));
      /* satellites placed from the blueprint, measured from the tavern shelf: west islet, south islet (open channel, no bridge),
         south-east islet, and the bare north-east needle standing EAST of the great peak */
      var tvG = sat(-SR * 0.55, -SR * 0.02);
      function rel(dx, dy) { return { x: tvG.x + dx * SR, y: tvG.y + dy * SR }; }
      var w0 = rel(-0.86, -0.25);
      is.parts.push(E(w0.x, w0.y, SR * 0.26, SR * 0.18, -0.35, 0.09, seed + 7));
      var s0 = rel(-0.22, 1.12);
      is.parts.push(E(s0.x, s0.y, SR * 0.20, SR * 0.38, 0.45, 0.09, seed + 9));
      var se0 = rel(1.75, 0.95);
      is.parts.push(E(se0.x, se0.y, SR * 0.30, SR * 0.19, -0.35, 0.09, seed + 11));
      var n0 = rel(2.25, -0.55);
      is.parts.push(E(n0.x, n0.y, SR * 0.15, SR * 0.26, 0.28, 0.08, seed + 13));
      is.highlands.push({ x: n0.x, y: n0.y, rx: SR * 0.13 * 0.78, ry: SR * 0.30 * 0.86, type: 'limestone' });
      /* the white limestone crown on the NE half */
      is.highlands.push({ x: ne0.x, y: ne0.y - SR * 0.40 * 0.10, rx: SR * 0.54 * 0.45, ry: SR * 0.40 * 0.60, type: 'limestone' });
      is.highlands.push({ x: ne0.x + SR * 0.54 * 0.16, y: ne0.y - SR * 0.40 * 0.34, rx: SR * 0.54 * 0.24, ry: SR * 0.40 * 0.32, type: 'limestone' });
      is.harbour = { x: sw0.x, y: sw0.y + SR * 0.42, dir: Math.PI / 2 };
      is.sd = { sa: sa, sax: sax, say: say };
    }

    /* --- highland and volcanic ground --- */
    if (kind === 'fort') {
      is.highlands.push({ x: cx, y: cy + RY * 0.08, rx: RX * 0.5, ry: RY * 0.46, type: 'high' });
    } else if (kind === 'outpost' && id !== 'merrick') {
      /* one low rise behind the town and the rocky headland over the bay: the harbour floor stays flat */
      var hb0 = is.harbour || { dir: a0 };
      var hbx = Math.cos(hb0.dir), hby = Math.sin(hb0.dir);
      is.highlands.push({
        x: cx - hbx * RX * 0.56 - hby * RX * 0.42, y: cy - hby * RY * 0.56 + hbx * RY * 0.42,
        rx: RX * 0.26, ry: RY * 0.24, type: 'rock'
      });
      is.highlands.push({
        x: cx - hbx * RX * 0.26 + hby * RX * 0.26, y: cy - hby * RY * 0.28 - hbx * RY * 0.24,
        rx: RX * 0.18, ry: RY * 0.14, type: 'high'
      });
    } else if (kind !== 'seaport' && id !== 'seadog') {
      var hn = kind === 'small' ? 1 : 2 + Math.floor(rnd() * 2);
      for (var h = 0; h < hn; h++) {
        var ha = a0 + h * 2.2 + rnd() * 0.9, hf = 0.16 + rnd() * 0.16;
        is.highlands.push({
          x: cx + Math.cos(ha) * RX * hf, y: cy + Math.sin(ha) * RY * hf,
          rx: RX * (kind === 'small' ? 0.16 : 0.28 + rnd() * 0.12), ry: RY * (kind === 'small' ? 0.15 : 0.24 + rnd() * 0.12), type: 'high'
        });
      }
    }
    if (region === 'roar' && kind !== 'seaport') {
      var nL = kind === 'large' ? 2 : 1;
      for (var lv = 0; lv < nL; lv++) {
        var la2 = a0 + 2.2 + lv * 2.4 + rnd() * 0.6;
        is.lava.push([cx + Math.cos(la2) * RX * 0.7, cy + Math.sin(la2) * RY * 0.7, 20 + rnd() * 16, 14 + rnd() * 10]);
      }
    }
    /* the big Roar islands carry a smoking caldera on the skyline */
    if (region === 'roar' && (kind === 'large' || kind === 'fort' || kind === 'outpost')) {
      is.landmarks.push({ type: 'volcano', x: cx + RX * 0.06, y: cy - RY * 0.12, name: 'CALDERA' });
    }

    var scKey = id === 'reapers' ? 'wilds' : region;
    var sc = SCATTER_BY_REGION[scKey] || SCATTER_BY_REGION.ancient;
    var sscale = kind === 'seaport' ? 0.35 : kind === 'small' ? 0.6 : 1;
    Object.keys(sc).forEach(function (k) { is.scatter[k] = Math.max(1, Math.round(sc[k] * sscale)); });

    /* --- pier wherever somebody lives --- */
    var dk = null, inner = null;
    if (kind === 'outpost' || kind === 'seaport' || kind === 'fort' || kind === 'hideout') {
      var dir = Math.floor(rnd() * 4), len = kind === 'seaport' ? 120 : 150;
      var off = kind === 'seaport' ? (rnd() > 0.5 ? 44 : -44) : (rnd() - 0.5) * RX * 0.34;
      var dw = 34;
      if (kind === 'outpost' && is.harbour) { dir = is.hd; len = 210; off = 0; dw = 44; }
      if (dir === 0) {
        dk = { x: cx + off - dw / 2, y: cy - RY - len + 52, w: dw, h: len };
        inner = { x: cx + off, y: cy - RY + 44 };
      } else if (dir === 1) {
        dk = { x: cx + RX - 52, y: cy + off - dw / 2, w: len, h: dw };
        inner = { x: cx + RX - 44, y: cy + off };
      } else if (dir === 2) {
        dk = { x: cx + off - 17, y: cy + RY - 52, w: 34, h: len };
        inner = { x: cx + off, y: cy + RY - 44 };
      } else {
        dk = { x: cx - RX - len + 52, y: cy + off - dw / 2, w: len, h: dw };
        inner = { x: cx - RX + 44, y: cy + off };
      }
      if (kind === 'outpost' && is.harbour) {
        /* the quay meets the town on the harbour axis, inside the cove */
        inner = { x: cx + hux * RX * 0.40, y: cy + huy * RY * 0.40 };
      }
      is.docks.push(dk);
    }
    if (is.id === 'merrick') {
      /* one long harbour pier into the lagoon, two low landing jetties at the palm cays */
      is.docks = [
        { x: cx - 34, y: cy - GR * 0.04, w: 68, h: GR * 0.52 },
        { x: cx - GR * 0.42 - 30, y: cy + GR * 0.989, w: 60, h: 34 },
        { x: cx + GR * 0.42 - 30, y: cy + GR * 0.989, w: 60, h: 34 }
      ];
      is.sx = cx; is.sy = cy + GR * 0.54;
    }

    function spot(angle, frac) {
      return { x: cx + Math.cos(angle) * RX * frac, y: cy + Math.sin(angle) * RY * frac };
    }
    function link(a, b) { is.carve.push([a.x, a.y, b.x, b.y]); }

    /* --- landmarks --- */
    if (kind === 'outpost') {
      /* the three districts sit on the harbour axis: pier head, cobble square, guild row on the rise */
      var hb = is.harbour, hxx = Math.cos(hb.dir), hyy = Math.sin(hb.dir), qxx = -hyy, qyy = hxx;
      var opp = function (fh, fp) {
        return { x: cx + hxx * RX * fh + qxx * RX * fp, y: cy + hyy * RY * fh + qyy * RY * fp };
      };
      var spS = opp(0.46, 0.30);                       /* pier head: shipwright shack */
      var spT = opp(0.04, 0.10);                       /* town square: tavern on the cobbles */
      var spH = opp(0.26, -0.34);                      /* market side: gold hoarder tent */
      is.landmarks.push({ type: 'tavern', x: spT.x, y: spT.y, talk: 'tavern', name: TAVERN_NAME[region] });
      is.landmarks.push({ type: 'tent', x: spH.x, y: spH.y, sell: true, talk: 'hoarder', name: 'GOLD HOARDER TENT' });
      is.landmarks.push({ type: 'shipwright', x: spS.x, y: spS.y, shop: true, talk: 'shipwright', name: 'SHIPWRIGHT' });
      var bc = opp(-0.50, 0.40);                       /* the headland overlook */
      is.landmarks.push({ type: 'beacon', x: bc.x, y: bc.y });
      var l1 = opp(-0.22, 0.04), l2 = opp(0.30, 0.02);
      is.landmarks.push({ type: 'lantern', x: l1.x, y: l1.y });
      is.landmarks.push({ type: 'lantern', x: l2.x, y: l2.y });
      is.landmarks.push({ type: 'crate', x: spS.x + 26, y: spS.y + 30 });
      is.landmarks.push({ type: 'barrel', x: spH.x - 26, y: spH.y + 28 });
      /* the signature centrepieces: the wreck rides the rise behind the square, the stone arch spans
         the north ridge over the lagoon, and the twin palm islets watch the harbour mouth */
      if (is.id === 'galleon') {
        /* the tavern IS the wreck: its landmark sits at the foot of the hull, and the hull art is
           the tavern art, so the taproom is the lit stern cabin with its own gangway to the square */
        var wrecker = null;
        for (var gt = 0; gt < is.landmarks.length; gt++) if (is.landmarks[gt].type === 'tavern') wrecker = is.landmarks[gt];
        if (wrecker) {
          wrecker.x = Math.round(spT.x + 40);
          wrecker.y = Math.round(spT.y - 104);
          wrecker.art = 'gal_tavern';
        }
      }
      if (is.id === 'sanctuary') is.landmarks.push({ type: 'sanct_arch', x: cx, y: cy - RY * 0.62, name: 'THE STONE SEA-ARCH' });
      if (is.id === 'merrick') {
        is.landmarks.push({ type: 'gold_palm', x: cx - RX * 0.96, y: cy + RY * 0.70, name: 'TWIN PALM ISLET' });
        is.landmarks.push({ type: 'gold_palm', x: cx + RX * 0.96, y: cy + RY * 0.70, name: 'TWIN PALM ISLET' });
      }
      is.plaza.push([spT.x, spT.y + 22, 96]);
      if (inner) { link(inner, spT); link(inner, spH); link(inner, spS); link(spT, bc); }
      if (is.id === 'merrick') {
        /* hand-built Golden Sands: no ring road, no spoke plaza. The buildings follow the crescent
           shore and the pier head, so every walk is a coastal boardwalk or a sandy trail. */
        is.plaza = []; is.carve = []; is.paths = []; is.bridges = [];
        var gx = cx, gy = cy;
        is.landmarks = [
          { type: 'tavern', x: gx - GR * 0.08, y: gy - GR * 0.54, talk: 'tavern', name: "THE CAPTAIN'S HEAD" },
          { type: 'shipwright', x: gx + GR * 0.17, y: gy - GR * 0.08, shop: true, talk: 'shipwright', name: 'SHIPWRIGHT' },
          { type: 'tent', x: gx - GR * 0.46, y: gy - GR * 0.30, sell: true, talk: 'hoarder', name: 'GOLD HOARDER TENT' },
          { type: 'tent_treasure', x: gx + GR * 0.30, y: gy - GR * 0.36, town: 'guild:hoarders', talk: 'hoarder', name: 'TREASURE GUILD' },
          { type: 'tent_skull', x: gx + GR * 0.55, y: gy - GR * 0.02, town: 'guild:souls', talk: 'souls', name: 'SKULL ORDER' },
          { type: 'tent_trade', x: gx - GR * 0.64, y: gy + GR * 0.02, town: 'guild:merchant', talk: 'merchant', name: 'TRADE SYNDICATE' },
          { type: 'beacon', x: gx + GR * 0.04, y: gy - GR * 0.78 },
          { type: 'gold_palm', x: gx - GR * 0.42, y: gy + GR * 1.00, name: 'WEST PALM CAY' },
          { type: 'gold_palm', x: gx + GR * 0.42, y: gy + GR * 1.00, name: 'EAST PALM CAY' },
          { type: 'lantern', x: gx - GR * 0.31, y: gy - GR * 0.18 },
          { type: 'lantern', x: gx + GR * 0.24, y: gy - GR * 0.16 },
          { type: 'lantern', x: gx - GR * 0.10, y: gy + GR * 0.06 },
          { type: 'lantern', x: gx + GR * 0.08, y: gy + GR * 0.06 },
          { type: 'grogbarrel', x: gx + GR * 0.10, y: gy - GR * 0.43, name: 'GROG BARREL' }
        ];
        is.startPoint = { x: gx + GR * 0.55, y: gy + GR * 0.60 };
        is.scatter = { palm: 180, fern: 150, bush: 90, hibiscus: 80, coral: 110, rock: 28, boulder: 18, driftwood: 44, lantern: 16, barrel: 8, crate: 10 };
      }
    } else if (kind === 'hideout') {
      var sdT = { x: cx - RX * 0.34, y: cy - RY * 0.12 };
      var sdH = { x: cx + RX * 0.36, y: cy - RY * 0.1 };
      var sdS = { x: cx + RX * 0.3, y: cy + RY * 0.36 };
      is.landmarks.push({ type: 'tavern', x: sdT.x, y: sdT.y, talk: 'seadog', home: true, name: 'THE GLORIOUS SEA DOG TAVERN (K-11)' });
      is.landmarks.push({ type: 'tent', x: sdH.x, y: sdH.y, sell: true, talk: 'hoarder', name: 'GOLD HOARDER TENT' });
      is.landmarks.push({ type: 'shipwright', x: sdS.x, y: sdS.y, shop: true, talk: 'shipwright', name: 'SHIPWRIGHT' });
      is.landmarks.push({ type: 'pillar', x: cx - RX * 0.24, y: cy + RY * 0.18 });
      is.landmarks.push({ type: 'pillar', x: cx + RX * 0.24, y: cy + RY * 0.18 });
      is.landmarks.push({ type: 'campfire', x: cx, y: cy + RY * 0.42 });
      is.landmarks.push({ type: 'skull', x: cx + RX * 0.3, y: cy - RY * 0.2 });
      /* the K-11 restoration quarter: museum, pet garden and the grotto mouth beside the terraced climb */
      if (is.id === 'seadog') {
        var sdM = { x: cx - RX * 0.10, y: cy + RY * 0.02 };
        var sdG = { x: cx + RX * 0.16, y: cy + RY * 0.22 };
        var sdC = { x: cx - RX * 0.36, y: cy + RY * 0.30 };
        is.landmarks.push({ type: 'hut', x: sdM.x, y: sdM.y, name: 'CURIOSITIES MUSEUM' });
        is.landmarks.push({ type: 'hut', x: sdG.x, y: sdG.y, name: 'PET GARDEN' });
        is.landmarks.push({ type: 'cave', x: sdC.x, y: sdC.y, name: 'SPECTRAL GROTTO' });
        is.landmarks.push({ type: 'kl_spire', x: cx, y: cy - RY * 0.44, name: 'THE TWIN SPIRES' });
        link(inner || { x: cx, y: cy }, sdM); link(inner || { x: cx, y: cy }, sdG);
        link(sdM, { x: cx, y: cy - RY * 0.44 }); link(sdG, sdC);
      }
      is.plaza.push([cx, cy + RY * 0.1, 78]);
      if (inner) { link(inner, sdT); link(inner, sdH); link(inner, sdS); link({ x: cx, y: cy }, inner); }
    } else if (kind === 'seaport') {
      is.landmarks.push({ type: 'hut', x: cx, y: cy + 4, talk: 'hunter', gift: true, name: "HUNTER'S CALL" });
      is.landmarks.push({ type: 'lantern', x: cx - 32, y: cy + 22 });
      is.landmarks.push({ type: 'barrel', x: cx + 28, y: cy + 14 });
      is.landmarks.push({ type: 'crate', x: cx + 22, y: cy + 28 });
      if (inner) link(inner, { x: cx, y: cy + 18 });
    } else if (kind === 'fort') {
      is.landmarks.push({ type: 'keep', x: cx, y: cy + RY * 0.05, vault: true, name: 'FORT VAULT' });
      is.landmarks.push({ type: 'ruinwall', x: cx - RX * 0.52, y: cy + RY * 0.36 });
      is.landmarks.push({ type: 'ruinwall', x: cx + RX * 0.5, y: cy + RY * 0.32 });
      is.landmarks.push({ type: 'cannon', x: cx - RX * 0.6, y: cy + RY * 0.04 });
      is.landmarks.push({ type: 'cannon', x: cx + RX * 0.6, y: cy + RY * 0.04 });
      is.landmarks.push({ type: 'skull', x: cx + 26, y: cy + RY * 0.44 });
      is.plaza.push([cx, cy + RY * 0.26, 36]);
      if (inner) { link(inner, { x: cx, y: cy + RY * 0.34 }); link({ x: cx, y: cy + RY * 0.34 }, { x: cx, y: cy + 26 }); }
    } else {
      var names = SCENIC_BY_REGION[region] || SCENIC_BY_REGION.ancient;
      var n = kind === 'small' ? 1 : 2;
      for (var q = 0; q < n; q++) {
        var pa2 = a0 + q * 2.6 + rnd(), pf = 0.3 + rnd() * 0.24;
        var lp = spot(pa2, pf);
        is.landmarks.push({ type: names[Math.floor(rnd() * names.length) % names.length], x: lp.x, y: lp.y });
      }
      var nf = spot(a0 + 0.6, 0.34);
      is.landmarks.push({ type: 'campfire', x: nf.x, y: nf.y });
    }

    /* --- treasure and bottles --- */
    var tn = kind === 'fort' ? 4 : kind === 'seaport' ? 1 : kind === 'small' ? 2 : 3;
    for (var t = 0; t < tn; t++) {
      var ta = a0 + 1.1 + t * 1.9 + rnd() * 0.5;
      var tp = spot(ta, 0.44 + rnd() * 0.26);
      is.treasure.push([tp.x, tp.y]);
    }
    var bn = kind === 'fort' ? 0 : kind === 'seaport' ? 1 : kind === 'small' ? 1 : 2;
    for (var b = 0; b < bn; b++) {
      var bp = spot(a0 + 0.4 + b * 2.7 + rnd() * 0.6, 0.6 + rnd() * 0.16);
      is.bottles.push([bp.x, bp.y]);
    }
    /* ---- canonical Sea of Thieves silhouettes: the wiki overhead maps, reduced to a few readable strokes ---- */
    if (id === 'smugglers') {
      /* deep northern cove between twin headlands, with the rock gate at its mouth */
      is.parts.push(S(cx, cy - RY * 0.72, RX * 0.42, RY * 0.34, 0, 0.08, seed + 31));
      is.parts.push(E(cx - RX * 0.62, cy - RY * 0.62, RX * 0.24, RY * 0.3, -0.4, 0.1, seed + 32));
      is.parts.push(E(cx + RX * 0.62, cy - RY * 0.62, RX * 0.24, RY * 0.3, 0.4, 0.1, seed + 33));
      is.landmarks.push({ type: 'stone_arch', x: cx, y: cy - RY * 0.42, solid: true, name: 'THE SMUGGLERS GATE' });
    } else if (id === 'plundervalley') {
      /* a canyon splits the island from south-east to south-west; the bird totem crowns the north peak */
      is.parts.push(S(cx + RX * 0.1, cy + RY * 0.05, RX * 0.16, RY * 0.82, 0.28, 0.1, seed + 34));
      is.highlands.push({ x: cx - RX * 0.38, y: cy - RY * 0.12, rx: RX * 0.3, ry: RY * 0.42, type: 'rock' });
      is.highlands.push({ x: cx + RX * 0.42, y: cy - RY * 0.1, rx: RX * 0.28, ry: RY * 0.4, type: 'rock' });
      is.landmarks.push({ type: 'totem', x: cx - RX * 0.1, y: cy - RY * 0.62, solid: true, name: 'THE BIRD TOTEM' });
    } else if (id === 'oldfaithful') {
      /* terraced fortress ruins step up the central hill */
      is.plaza.push([cx, cy, Math.round(RX * 0.52)]);
      is.plaza.push([cx, cy - RY * 0.18, Math.round(RX * 0.32)]);
      is.landmarks.push({ type: 'ruinwall', x: cx - RX * 0.24, y: cy - RY * 0.1, solid: true });
      is.landmarks.push({ type: 'ruinwall', x: cx + RX * 0.24, y: cy - RY * 0.1, solid: true });
      is.landmarks.push({ type: 'keep', x: cx, y: cy - RY * 0.3, solid: true, name: 'THE OLD KEEP' });
    } else if (id === 'marauders') {
      /* the massive central stone span is the island's whole reason to exist */
      is.landmarks.push({ type: 'stone_arch', x: cx, y: cy - RY * 0.1, solid: true, name: "MARAUDER'S ARCH" });
      is.highlands.push({ x: cx, y: cy - RY * 0.1, rx: RX * 0.5, ry: RY * 0.2, type: 'rock' });
    } else if (id === 'shipwreckbay') {
      /* the beached galleon lies across the bay, ribs open to the sky */
      is.landmarks.push({ type: 'gal_hull', x: cx, y: cy + RY * 0.05, solid: true, name: 'THE BEACHED GALLEON' });
      is.landmarks.push({ type: 'wreck', x: cx + RX * 0.5, y: cy + RY * 0.3, solid: true });
    } else if (id === 'wanderers') {
      /* twin halves joined by two stone arches over a narrow channel */
      is.parts = [E(cx - RX * 0.55, cy, RX * 0.55, RY * 0.82, -0.1, 0.08, seed), E(cx + RX * 0.55, cy, RX * 0.55, RY * 0.82, 0.1, 0.08, seed + 3)];
      is.bridges.push({ x: cx - RX * 0.12, y: cy - RY * 0.2, w: RX * 0.24, h: 18 }, { x: cx - RX * 0.12, y: cy + RY * 0.2, w: RX * 0.24, h: 18 });
      is.landmarks.push({ type: 'stone_arch', x: cx, y: cy - RY * 0.2, solid: true, name: 'THE TWIN ARCHES' });
    } else if (id === 'ashenreaches' || id === 'rubysfall') {
      /* split volcanic calderas and a lava channel down the east flank */
      is.lava.push([cx - RX * 0.2, cy - RY * 0.1, RX * 0.2, RY * 0.16], [cx + RX * 0.28, cy + RY * 0.18, RX * 0.14, RY * 0.12]);
      is.highlands.push({ x: cx - RX * 0.2, y: cy - RY * 0.1, rx: RX * 0.26, ry: RY * 0.22, type: 'rock' });
      is.highlands.push({ x: cx + RX * 0.28, y: cy + RY * 0.18, rx: RX * 0.2, ry: RY * 0.18, type: 'rock' });
    }
    return is;
  }

  function carveLine(ax, ay, bx, by, width) {
    var len = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(len / 6));
    for (var s = 0; s <= steps; s++) {
      var x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
      var tx0 = Math.floor((x - width) / TILE), tx1 = Math.floor((x + width) / TILE);
      var ty0 = Math.floor((y - width) / TILE), ty1 = Math.floor((y + width) / TILE);
      for (var ty = ty0; ty <= ty1; ty++) {
        for (var tx = tx0; tx <= tx1; tx++) {
          if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
          if (Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y) > width) continue;
          var ii = idx(tx, ty), cur = terrain[ii];
          if (cur === T.DEEP || cur === T.SHALLOW || cur === T.SANDBAR) continue;
          terrain[ii] = T.PATH; patch[ii] = 1;
        }
      }
    }
  }

  function paintIsland(is) {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (var i = 0; i < is.parts.length; i++) {
      var p = is.parts[i];
      minX = Math.min(minX, p.x - p.rx * 1.4); maxX = Math.max(maxX, p.x + p.rx * 1.4);
      minY = Math.min(minY, p.y - p.ry * 1.4); maxY = Math.max(maxY, p.y + p.ry * 1.4);
    }
    minX = Math.max(0, Math.floor(minX / TILE)); minY = Math.max(0, Math.floor(minY / TILE));
    maxX = Math.min(N - 1, Math.ceil(maxX / TILE)); maxY = Math.min(N - 1, Math.ceil(maxY / TILE));
    is.bounds = { x0: minX, y0: minY, x1: maxX, y1: maxY };
    var seed = is.name.length * 31 + is.parts.length * 7;

    for (var ty = minY; ty <= maxY; ty++) {
      for (var tx = minX; tx <= maxX; tx++) {
        var wx = tx * TILE + 8, wy = ty * TILE + 8;
        var inside = false, bestP = 9;
        for (var k = 0; k < is.parts.length; k++) {
          var pt = is.parts[k];
          var q = partP(pt, wx, wy);
          if (pt.op === 'sub') { if (q <= 1) inside = false; }
          else { if (q <= 1) inside = true; if (q < bestP) bestP = q; }
        }
        var id = idx(tx, ty);
        if (inside) {
          var jitter = fbm(wx / 90, wy / 90, seed) * 0.10;
          var sandEdge = 0.84 + jitter;
          var t = (bestP > sandEdge) ? T.SAND : T.GRASS;
          if (t === T.GRASS) {
            var gv = fbm(wx / 140, wy / 140, seed + 21);
            if (gv > 0.68 && bestP > 0.55) t = T.HIGH;
          }
          terrain[id] = t;
          /* highland tiers */
          for (var h = 0; h < (is.highlands || []).length; h++) {
            var hl = is.highlands[h];
            var ph = Math.sqrt(Math.pow((wx - hl.x) / hl.rx, 2) + Math.pow((wy - hl.y) / hl.ry, 2));
            ph *= 1 + 0.10 * Math.sin(Math.atan2(wy - hl.y, wx - hl.x) * 4 + h);
            if (ph < 0.84) terrain[id] = hl.type === 'rock' ? T.CLIFF : hl.type === 'stone' ? T.STONE : hl.type === 'limestone' ? T.LIMESTONE : T.HIGH;
            else if (ph < 1.0) terrain[id] = hl.type === 'stone' ? T.STONE : hl.type === 'limestone' ? T.LIMESTONE : T.CLIFF;
          }
        } else if (terrain[id] === T.DEEP && bestP < 1.22 + fbm(wx / 60, wy / 60, seed) * 0.10) {
          terrain[id] = T.SHALLOW;
        }
      }
    }
    /* sandbars / shallows around the island */
    if (!is.decor) {
      var r = mulberry(seed * 977 + 13);
      for (var s = 0; s < 6; s++) {
        var ang = r() * Math.PI * 2, rad = 1.0 + r() * 0.13;
        var cx = is.parts[0].x + Math.cos(ang) * is.parts[0].rx * rad;
        var cy = is.parts[0].y + Math.sin(ang) * is.parts[0].ry * rad;
        var rr = 16 + r() * 30;
        paintBlob(cx, cy, rr, T.SANDBAR, true);
      }
    }
  }

  function paintBlob(wx, wy, radius, id, onlyWater) {
    var tx0 = Math.max(0, Math.floor((wx - radius) / TILE)), tx1 = Math.min(N - 1, Math.ceil((wx + radius) / TILE));
    var ty0 = Math.max(0, Math.floor((wy - radius) / TILE)), ty1 = Math.min(N - 1, Math.ceil((wy + radius) / TILE));
    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        var dx = tx * TILE + 8 - wx, dy = ty * TILE + 8 - wy;
        if (dx * dx + dy * dy > radius * radius) continue;
        var id2 = idx(tx, ty);
        if (onlyWater && terrain[id2] !== T.SHALLOW && terrain[id2] !== T.DEEP) continue;
        if (!onlyWater && WALKABLE[terrain[id2]] === undefined) continue;
        terrain[id2] = id;
      }
    }
  }

  function paintRect(x0, y0, x1, y1, id, onlyWater) {
    var tx0 = Math.max(0, Math.floor(x0 / TILE)), tx1 = Math.min(N - 1, Math.floor(x1 / TILE));
    var ty0 = Math.max(0, Math.floor(y0 / TILE)), ty1 = Math.min(N - 1, Math.floor(y1 / TILE));
    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        var i = idx(tx, ty);
        if (onlyWater && terrain[i] !== T.SHALLOW && terrain[i] !== T.DEEP) continue;
        terrain[i] = id; patch[i] = 1;
      }
    }
  }

  function paintPolyline(pts, width, id) {
    for (var i = 0; i < pts.length - 1; i++) {
      var ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
      var len = Math.hypot(bx - ax, by - ay), steps = Math.max(1, Math.ceil(len / 8));
      for (var s = 0; s <= steps; s++) {
        var x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
        var tx0 = Math.floor((x - width) / TILE), tx1 = Math.floor((x + width) / TILE);
        var ty0 = Math.floor((y - width) / TILE), ty1 = Math.floor((y + width) / TILE);
        for (var ty = ty0; ty <= ty1; ty++) {
          for (var tx = tx0; tx <= tx1; tx++) {
            if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
            var d = Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y);
            if (d > width) continue;
            var ii = idx(tx, ty);
            var cur = terrain[ii];
            if (cur === T.DEEP || cur === T.SHALLOW || cur === T.SANDBAR) terrain[ii] = id === T.DOCK ? T.DOCK : T.BRIDGE;
            else if (cur !== T.CLIFF || id === T.RAMP) terrain[ii] = id;
            patch[ii] = 1;
          }
        }
      }
    }
  }

  /* a town building blocks the tiles its walls stand on, but never the tile under its doorway */
  function addSolidRect(x, y, w, h) {
    var r = { x: x, y: y, w: w, h: h };
    var cx0 = Math.floor(x / CHUNK), cx1 = Math.floor((x + w) / CHUNK);
    var cy0 = Math.floor(y / CHUNK), cy1 = Math.floor((y + h) / CHUNK);
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var k = chunkKey(cx, cy), arr = solidBuckets.get(k);
      if (!arr) { arr = []; solidBuckets.set(k, arr); }
      arr.push(r);
    }
  }
  function markSolidWall(wx, groundY, w, h) { addSolidRect(wx - w / 2, groundY - h, w, h); }
  function markSolid(wx, wy, w, h) { addSolidRect(wx - w / 2, wy - h / 2, w, h); }
  function clearSolid() { /* streamed chunks rebuild from the buckets; nothing to clear */ }

  /* A prop wedged between cliffs or water leaves a one-tile pocket that traps the player.
     Any solid prop with fewer than two open sides comes out of the map, on every island. */
  function pruneTrapProps() {
    var keep = ['post', 'lantern', 'bottle', 'tavern', 'unicorn', 'shipwright', 'weaponsmith', 'outfitter', 'emporium', 'clothier', 'tent', 'tent_treasure', 'tent_skull', 'tent_trade', 'grogbarrel', 'hut', 'keep', 'palm', 'fern', 'bush', 'hibiscus', 'coral', 'driftwood'];
    for (var i = props.length - 1; i >= 0; i--) {
      var p = props[i];
      if (!p.solidR || keep.indexOf(p.type) >= 0) continue;
      var onIsland = false;
      for (var k = 0; k < islands.length && !onIsland; k++) {
        var b = islands[k].bounds;
        onIsland = p.x > b.x0 * TILE && p.x < (b.x1 + 1) * TILE && p.y > b.y0 * TILE && p.y < (b.y1 + 1) * TILE;
      }
      if (!onIsland) continue;                       /* open-sea rocks stay */
      var rx = Math.max(8, p.solidR), ry = Math.max(6, Math.round(p.solidR * 0.7)), free = 0;
      if (isWalkable(p.x, p.y + ry + 2)) free++;
      if (isWalkable(p.x, p.y - ry * 2)) free++;
      if (isWalkable(p.x - rx - 2, p.y - 2)) free++;
      if (isWalkable(p.x + rx + 2, p.y - 2)) free++;
      if (free >= 2) continue;
      clearSolid(p.x, p.y - 4, p.solidR * 2, p.solidR * 1.4);
      props.splice(i, 1);
    }
  }

  /* decorative barrels, crates, timber and loose rock step out of every outpost promenade */
  function clearTownClutter(is) {
    if (!is || !is.landmarks || is.kind !== 'outpost') return;
    var builds = is.landmarks.filter(function (l) { return TOWN_FOOT[l.type]; });
    if (!builds.length) return;
    var clutter = ['barrel', 'crate', 'lantern', 'timber', 'rock', 'boulder', 'stump', 'driftwood'];
    is.landmarks = is.landmarks.filter(function (l) {
      if (TOWN_FOOT[l.type] || clutter.indexOf(l.type) < 0) return true;
      for (var i = 0; i < builds.length; i++) {
        var b = builds[i], f = TOWN_FOOT[b.type];
        if (Math.abs(l.x - b.x) < f * 0.45 * TOWN_SCALE + TOWN_GAP * TOWN_SCALE && Math.abs(l.y - (b.y + 18 * TOWN_SCALE)) < (TOWN_GAP + 26) * TOWN_SCALE) return false;
      }
      return true;
    });
  }

  var PROP_DEFS = {
    palm: { art: 'palm0', art2: 'palm1', solid: 8, scale: 1 },
    deadtree: { art: 'deadtree', solid: 8 }, driftwood: { art: 'driftwood', solid: 6 },
    bramble: { art: 'bramble', solid: 0 }, ribcage: { art: 'ribcage', solid: 14 },
    banner: { art: 'banner', solid: 4 }, cage: { art: 'cage', solid: 5 },
    stump: { art: 'stump', solid: 7 }, crystal: { art: 'crystal', solid: 7 },
    geyser: { art: 'geyser', solid: 6, geyser: true },
    volcano: { art: 'volcano', solid: 0 },
    coral: { art: 'coral', solid: 0 }, hibiscus: { art: 'hibiscus', solid: 0 },
    fern: { art: 'fern', solid: 0 }, bush: { art: 'bush', solid: 0 },
    rock: { art: 'rock', solid: 9 }, boulder: { art: 'boulder', solid: 14 },
    barrel: { art: 'barrel', solid: 7 }, crate: { art: 'crate', solid: 7 },
    post: { art: 'post', solid: 0 },
    log: { art: 'log', solid: 9 }, timber: { art: 'timber', solid: 10 },
    pillar: { art: 'pillar', solid: 9 }, ruinwall: { art: 'ruinwall', solid: 0 },
    monolith: { art: 'monolith', solid: 8 }, totem: { art: 'totem', solid: 9 },
    shark: { art: 'shark', solid: 10 }, serpent: { art: 'serpent', solid: 9 },
    altar: { art: 'altar', solid: 14 }, beacon: { art: 'beacon', solid: 6 },
    lantern: { art: 'lantern', solid: 0 }, bottle: { art: 'bottle', solid: 0 },
    skull: { art: 'skull', solid: 0 }, bones: { art: 'bones', solid: 0 },
    hole: { art: 'hole', solid: 0 }, sparkle: { art: 'sparkle', solid: 0 },
    cave: { art: 'cavemouth', solid: 0 }, stone_arch: { art: 'stone_arch', solid: 34 },
    /* signature landmark art: the beached galleon, the cove sea-arch, the twin palm islets and the K-11 spires */
    gal_hull: { art: 'gal_hull', solid: 0 }, sanct_arch: { art: 'sanct_arch', solid: 0 },
    gold_palm: { art: 'gold_palm', solid: 0 }, kl_spire: { art: 'kl_spire', solid: 0 },
    sd_peak: { art: 'sd_peak', solid: 0 }, sd_needle: { art: 'sd_needle', solid: 0 },
    sd_isle_w: { art: 'sd_isle_w', solid: 0 }, sd_isle_s: { art: 'sd_isle_s', solid: 0 }, sd_isle_se: { art: 'sd_isle_se', solid: 0 },
    tower: { art: 'tower', solid: 0 }, wreck: { art: 'wreck', solid: 0 },
    cavemouth: { art: 'cavemouth', solid: 0 }, rowboat: { art: 'rowboat', solid: 0 },
    painting: { art: 'painting', solid: 0 }, serpent_painting: { art: 'serpent_painting', solid: 0 },
    campfire: { art: 'campfire', solid: 0 }, cloth: { art: 'cloth', solid: 0 },
    shrine: { art: 'shrine', solid: 12 }, waterfall: { art: 'waterfall', solid: 0 },
    tavern: { art: 'op_tavern', solid: 0 }, unicorn: { art: 'unicorn', solid: 0 },
    shipwright: { art: 'op_yard', solid: 0 }, weaponsmith: { art: 'op_forge', art2: 'op_forge2', solid: 0 }, outfitter: { art: 'op_outfit', solid: 0 }, emporium: { art: 'op_emporium', solid: 0 }, clothier: { art: 'op_tailor', solid: 0 }, tent_treasure: { art: 'op_tent_treasure', solid: 0 }, tent_skull: { art: 'op_tent_skull', solid: 0 }, tent_trade: { art: 'op_tent_trade', solid: 0 }, grogbarrel: { art: 'op_grog', solid: 0 }, tent: { art: 'tent', solid: 0 },
    icespike: { art: 'icespike', solid: 7 }, snowpine: { art: 'snowpine', solid: 6 }, snowmound: { art: 'snowmound', solid: 0 }, icechunk: { art: 'icechunk', solid: 7 }, icewreck: { art: 'icewreck', solid: 20 }, glaciarch: { art: 'glaciarch', solid: 0 },
    hut: { art: 'hut', solid: 0 }, keep: { art: 'keep', solid: 0 }, cannon: { art: 'cannon', solid: 0 }
  };

  function addProp(type, x, y, opts) {
    opts = opts || {};
    var def = PROP_DEFS[type] || PROP_DEFS.rock;
    var p = {
      type: type, x: x, y: y, art: opts.art || def.art, art2: def.art2 || null,
      solidR: opts.solidR !== undefined ? opts.solidR : (def.solid || 0),
      scale: opts.scale || def.scale || 1, seed: (x * 7 + y * 13) | 0, name: opts.name || null,
      rot: opts.rot || 0, npc: opts.npc || null, region: opts.region || 'ancient'
    };
    props.push(p);
    if (p.solidR) markSolid(x, y - 4, p.solidR * 2 * p.scale, p.solidR * 1.4 * p.scale);
    if (def.geyser) geysers.push({ x: x, y: y, seed: (x * 3 + y * 5) % 97 });
    if (type === 'lantern' || type === 'beacon') lanterns.push({ x: x, y: y, region: opts.region || 'ancient' });
    return p;
  }

  function addNPC(kind, x, y) {
    props.push({ type: 'npc', npc: kind, x: x, y: y, art: null, solidR: 0, scale: 1, seed: 0 });
  }

  function buildProps() {
    islands.forEach(function (is) {
      if (is.decor || !is.wb) return;
      var b = is.wb, r = mulberry(is.name.length * 733 + 17);
      var area = (b.x1 - b.x0) * (b.y1 - b.y0);
      var factor = Math.max(1, Math.min(4, area / (5000 * 5000)));
      var sc = Object.keys(is.scatter || {});
      for (var s = 0; s < sc.length; s++) {
        var key = sc[s], count = Math.min(180, Math.ceil(is.scatter[key] * 1.7 * 3 * factor));
        for (var c = 0; c < count; c++) {
          var tries = 0, pick = null;
          while (tries++ < 24) {
            var wx = b.x0 + r() * (b.x1 - b.x0), wy = b.y0 + r() * (b.y1 - b.y0);
            var t = evalIslandTile(is, wx, wy);
            if (t !== T.SAND && t !== T.GRASS && t !== T.HIGH) continue;
            var near = false;
            for (var li = 0; li < landmarks.length; li++) {
              var lm = landmarks[li];
              if (lm.island !== is.id) continue;
              var town = is.kind === 'outpost';
              var rad = TOWN_FOOT[lm.type] ? (town ? 220 : 120) * TOWN_SCALE : lm.type === 'shipwright' || lm.type === 'tavern' || lm.type === 'unicorn' || lm.type === 'tent' || lm.type === 'keep' || lm.type === 'hut' ? 150 : 64;
              if (Math.hypot(lm.x - wx, lm.y - wy) < rad) { near = true; break; }
              if (TOWN_FOOT[lm.type]) { var dp = doorPoint(lm); if (Math.hypot(dp.x - wx, dp.y - wy) < (town ? 112 : 60) * TOWN_SCALE) { near = true; break; } }
            }
            if (near) continue;
            if (key === 'palm' && t === T.HIGH && r() > 0.4) continue;
            if (key === 'fern' && t === T.SAND && r() > 0.3) continue;
            if (key === 'rock' && t === T.SAND && r() > 0.5) continue;
            pick = [wx, wy]; break;
          }
          if (pick) addProp(key, pick[0], pick[1], { region: is.region });
        }
      }
    });
    /* decorative sea rocks, kept clear of every island */
    for (var i = 0; i < 260; i++) {
      var r2 = mulberry(i * 991 + 3);
      var x = 120 + r2() * (SIZE - 240), y = 120 + r2() * (SIZE - 240);
      if (islandAtWorld(x, y)) continue;
      addProp(r2() > 0.6 ? 'boulder' : 'rock', x, y);
    }
  }

  function isLandNear(x, y, radius) {
    for (var a = 0; a < 8; a++) {
      var t = tileAtWorld(x + Math.cos(a / 8 * 6.283) * radius, y + Math.sin(a / 8 * 6.283) * radius);
      if (t === T.SAND || t === T.GRASS || t === T.HIGH || t === T.CLIFF) return true;
    }
    return false;
  }

  function interactName(lm) {
    if (lm.type === 'hut') return "HUNTER'S CALL";
    if (lm.type === 'tent') return 'GOLD HOARDER';
    if (lm.type === 'shipwright') return 'SHIPWRIGHT';
    return 'TAVERN KEEPER';
  }

  /* ---- walkable outpost town: weaponsmith, outfitter (+ emporium loft), clothier and the three guild tents ---- */
  /* real half-widths of the baked outpost props (js/outpost.js), in world pixels */
  var TOWN_FOOT = {
    tavern: 74, unicorn: 74, shipwright: 80, weaponsmith: 68, outfitter: 68, emporium: 74, clothier: 62,
    tent: 62, tent_treasure: 66, tent_skull: 64, tent_trade: 66, grogbarrel: 22
  };
  /* every building keeps a full 3-4 tile (48-64px) open path around its walls and its doorway */
  var TOWN_GAP = 58, TOWN_SCALE = 2.5;
  /* the doorway of every outpost building, in world pixels (matches the baked art in js/outpost.js) */
  function doorPoint(l) {
    var s = TOWN_SCALE;
    return l.type === 'emporium' ? { x: l.x + 88 * s, y: l.y + 27 * s }
      : l.type === 'shipwright' ? { x: l.x + 6 * s, y: l.y + 8 * s }
        : { x: l.x, y: l.y + 16 * s };
  }
  /* Golden Sands is hand-laid: a coastal trail, a harbour spur and two angled timber bridges.
     None of it is generated from a centre spoke. Called after the island has been scaled. */
  function layoutGoldenSands(is) {
    var c = is.parts[0], g = c.rx, cx = c.x, cy = c.y;
    function P(x, y) { return [Math.round(cx + g * x), Math.round(cy + g * y)]; }
    var carve = [];
    function trail(pts) {
      for (var i = 1; i < pts.length; i++) carve.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]]);
    }
    function bridge(pts) {
      trail(pts);
      for (var i = 1; i < pts.length; i++) {
        var ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1];
        var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        for (var d = 40; d < len; d += 84) {
          var x = ax + dx * d / len, y = ay + dy * d / len;
          addProp('post', Math.round(x + nx * 38), Math.round(y + ny * 38), { scale: 1.8 });
          addProp('post', Math.round(x - nx * 38), Math.round(y - ny * 38), { scale: 1.8 });
        }
      }
    }
    /* one long C-shaped coastal boardwalk: it hugs the lagoon shore, then returns down both arms.
       Nothing radiates from a centre point. */
    trail([P(-0.72, 0.30), P(-0.63, 0.19), P(-0.55, 0.06), P(-0.41, -0.08), P(-0.25, -0.20),
      P(-0.08, -0.28), P(0.08, -0.30), P(0.24, -0.24), P(0.40, -0.12), P(0.52, 0.02),
      P(0.59, 0.18), P(0.64, 0.34), P(0.70, 0.50)]);
    /* short harbour spur from the boardwalk down to the pier head */
    trail([P(0.03, -0.18), P(0.05, -0.06), P(0.04, 0.05)]);
    /* south spur to the west footbridge */
    trail([P(-0.65, 0.28), P(-0.60, 0.40), P(-0.56, 0.48)]);
    /* the quiet south-east cove trail: bottle beach to the boardwalk and the east footbridge */
    trail([P(0.60, 0.60), P(0.61, 0.50), P(0.63, 0.38), P(0.60, 0.28), P(0.56, 0.48)]);
    /* two weathered timber bridges to the palm cays, set at natural diagonals */
    var wc = is.parts[7], ec = is.parts[8];
    bridge([P(-0.56, 0.48), P(-0.51, 0.68), [wc.x - 120, wc.y - wc.ry * 1.20], [wc.x, wc.y - wc.ry * 0.82]]);
    bridge([P(0.56, 0.48), P(0.51, 0.68), [ec.x + 120, ec.y - ec.ry * 1.20], [ec.x, ec.y - ec.ry * 0.82]]);
    /* palm-cay landing trails */
    trail([[wc.x, wc.y - wc.ry * 0.8], [wc.x - 60, wc.y - 20], [wc.x - 130, wc.y + 80]]);
    trail([[ec.x, ec.y - ec.ry * 0.8], [ec.x + 60, ec.y - 20], [ec.x + 130, ec.y + 80]]);
    is.carve = carve; is.paths = []; is.pathW = 64; is.carveW = 64;
    is.sx = cx; is.sy = cy + g * 0.54;
    is.startPoint = { x: cx + g * 0.60, y: cy + g * 0.60 };
    is.bottles = [[Math.round(cx + g * 0.615), Math.round(cy + g * 0.625)]];
    for (var dr0 = 0; dr0 < 8; dr0++) addProp('driftwood', Math.round(cx + g * (0.595 + dr0 * 0.004)), Math.round(cy + g * (0.58 + (dr0 % 3) * 0.022)), { scale: 3.2 });
    addProp('bottle', Math.round(cx + g * 0.604), Math.round(cy + g * 0.616), { scale: 8 });
    addProp('lantern', Math.round(cx + g * 0.62), Math.round(cy + g * 0.64), { scale: 2.2 });
    /* the pier is a slender finger into the lagoon, not a slab across it */
    if (is.docks[0]) { is.docks[0].x = cx - 110; is.docks[0].y = cy + g * 0.045; is.docks[0].w = 220; is.docks[0].h = g * 0.37; }
    if (is.docks[1] && is.parts[7]) { is.docks[1].x = is.parts[7].x - 80; is.docks[1].y = is.parts[7].y - 70; is.docks[1].w = 160; is.docks[1].h = 70; }
    if (is.docks[2] && is.parts[8]) { is.docks[2].x = is.parts[8].x - 80; is.docks[2].y = is.parts[8].y - 70; is.docks[2].w = 160; is.docks[2].h = 70; }
    function put(type, x, y) {
      var l = is.landmarks.filter(function (q) { return q.type === type; })[0];
      if (l) { l.x = cx + g * x; l.y = cy + g * y; }
    }
    put('tavern', -0.06, -0.22);
    put('shipwright', 0.13, 0.035);
    put('tent', -0.47, -0.25);          /* Gold Hoarder on the west ridge */
    put('tent_treasure', 0.31, -0.27);  /* Treasure Guild on the east ridge */
    put('tent_skull', 0.55, 0.035);     /* Skull Order at the east shore */
    put('tent_trade', -0.64, 0.13);     /* Trade Syndicate on the west arm */
    put('beacon', -0.10, -0.54);
    put('grogbarrel', 0.08, -0.29);
    var lamps = is.landmarks.filter(function (l) { return l.type === 'lantern'; });
    var lampSpots = [[-0.55, 0.06], [-0.25, -0.20], [0.08, -0.30], [0.40, -0.12], [0.59, 0.18], [0.70, 0.50]];
    lamps.forEach(function (l, i) { var s = lampSpots[i % lampSpots.length]; l.x = cx + g * s[0]; l.y = cy + g * s[1]; });
    /* pier furniture and warm path lanterns */
    addProp('barrel', Math.round(cx + g * 0.05), Math.round(cy - g * 0.02));
    addProp('crate', Math.round(cx + g * 0.10), Math.round(cy - g * 0.06));
    addProp('barrel', Math.round(cx + g * 0.52), Math.round(cy + g * 0.16));
    addProp('crate', Math.round(cx - g * 0.57), Math.round(cy + g * 0.14));
    addProp('lantern', Math.round(cx - g * 0.32), Math.round(cy - g * 0.35));
    addProp('lantern', Math.round(cx + g * 0.30), Math.round(cy - g * 0.30));
    addProp('lantern', Math.round(cx + g * 0.48), Math.round(cy + g * 0.30));
    addProp('lantern', Math.round(cx - g * 0.45), Math.round(cy + g * 0.36));
    addProp('post', Math.round(cx + g * 0.57), Math.round(cy + g * 0.28));
    addProp('post', Math.round(cx - g * 0.57), Math.round(cy + g * 0.28));
    /* deliberate groves: the random scatter is thinned by the town pads, so these keep the
       south cays, the bottle cove and the tavern ridge visibly lush at every zoom */
    function grove(type, gx0, gy0, rx0, ry0, n, seed0) {
      for (var i = 0; i < n; i++) {
        var a = i * 2.39996 + seed0, r = Math.sqrt((i + 0.5) / n);
        var x = gx0 + Math.cos(a) * rx0 * r, y = gy0 + Math.sin(a) * ry0 * r;
        var t = evalIslandTile(is, x, y);
        if (t === World.T.SAND || t === World.T.GRASS || t === World.T.HIGH) addProp(type, Math.round(x), Math.round(y));
      }
    }
    grove('palm', wc.x, wc.y, wc.rx * 0.9, wc.ry * 1.15, 34, 0.4);
    grove('palm', ec.x, ec.y, ec.rx * 0.9, ec.ry * 1.15, 34, 1.7);
    /* hero palms: unmistakable silhouettes at the harbour, the cays and the bottle cove */
    function heroPalm(x, y, sc) { var tt = evalIslandTile(is, x, y); if (tt === World.T.SAND || tt === World.T.GRASS || tt === World.T.HIGH) addProp('palm', Math.round(x), Math.round(y), { scale: sc }); }
    for (var hp = 0; hp < 18; hp++) {
      var ha = hp * 2.39996, hr = g * (0.34 + (hp % 3) * 0.05);
      heroPalm(cx + Math.cos(ha) * hr, cy - g * 0.20 + Math.sin(ha) * hr * 0.55, 3.1);
    }
    for (var ip = 0; ip < 10; ip++) {
      heroPalm(wc.x + Math.cos(ip * 2.4) * wc.rx * 0.55, wc.y + Math.sin(ip * 2.4) * wc.ry * 0.55, 2.4);
      heroPalm(ec.x + Math.cos(ip * 2.4) * ec.rx * 0.55, ec.y + Math.sin(ip * 2.4) * ec.ry * 0.55, 2.4);
    }
    for (var cp = 0; cp < 8; cp++) heroPalm(cx + g * (0.55 + cp * 0.025), cy + g * (0.53 + (cp % 3) * 0.025), 2.6);
    grove('fern', wc.x - 100, wc.y, wc.rx * 0.7, wc.ry * 0.8, 20, 2.2);
    grove('fern', ec.x + 100, ec.y, ec.rx * 0.7, ec.ry * 0.8, 20, 3.1);
    grove('hibiscus', wc.x + 80, wc.y - 60, wc.rx * 0.6, wc.ry * 0.7, 18, 4.0);
    grove('hibiscus', ec.x - 80, ec.y - 60, ec.rx * 0.6, ec.ry * 0.7, 18, 5.2);
    grove('palm', cx + g * 0.78, cy + g * 0.50, g * 0.20, g * 0.18, 28, 6.3);
    grove('palm', cx - g * 0.04, cy - g * 0.40, g * 0.22, g * 0.12, 20, 7.5);
    grove('bush', cx - g * 0.10, cy - g * 0.34, g * 0.30, g * 0.16, 24, 8.4);
    grove('hibiscus', cx + g * 0.06, cy - g * 0.34, g * 0.28, g * 0.14, 22, 9.0);
    grove('fern', cx - g * 0.22, cy - g * 0.12, g * 0.30, g * 0.15, 34, 10.2);
    grove('fern', cx + g * 0.22, cy - g * 0.12, g * 0.30, g * 0.15, 34, 11.0);
    grove('bush', cx - g * 0.48, cy + g * 0.06, g * 0.20, g * 0.20, 26, 12.1);
    grove('bush', cx + g * 0.48, cy + g * 0.06, g * 0.20, g * 0.20, 26, 13.3);
    grove('fern', cx + g * 0.70, cy + g * 0.44, g * 0.12, g * 0.12, 20, 14.4);
    grove('hibiscus', cx + g * 0.64, cy + g * 0.34, g * 0.10, g * 0.10, 12, 15.5);
    for (var dr = 0; dr < 10; dr++) addProp('driftwood', Math.round(cx + g * (0.86 + dr * 0.006)), Math.round(cy + g * (0.54 + (dr % 3) * 0.025)));
    addProp('barrel', Math.round(cx + 150), Math.round(cy + g * 0.07));
    addProp('crate', Math.round(cx + 190), Math.round(cy + g * 0.10));
    addProp('lantern', Math.round(cx - 80), Math.round(cy + g * 0.05), { scale: 1.8 });
    addProp('lantern', Math.round(cx + 80), Math.round(cy + g * 0.24), { scale: 1.8 });
    addProp('lantern', Math.round(cx - 110), Math.round(cy + g * 0.09), { scale: 1.8 });
    addProp('lantern', Math.round(cx + 110), Math.round(cy + g * 0.20), { scale: 1.8 });
    addProp('lantern', Math.round(cx + g * 0.08), Math.round(cy - g * 0.20), { scale: 1.6 });
  }

  /* Golden Sands, reference layout: four separate islets joined by four timber bridges, with two
     long harbour piers, a north-west shop pier and an east ocean pier. Called after scaling. */
  function layoutGoldenSandsV2(is) {
    var nw = is.parts[0], sw = is.parts[1], mid = is.parts[2], east = is.parts[3];
    /* Cohesive, hard-edged grass islands: two on the NW bean, two on the long east cay,
       plus a single sheltering patch behind the tavern and one on the harbour islet. */
    is.grassPatches = [
      { x: nw.x + nw.rx * 0.04, y: nw.y - nw.ry * 0.24, rx: nw.rx * 0.62, ry: nw.ry * 0.30, seed: 2.1 },
      { x: nw.x - nw.rx * 0.04, y: nw.y + nw.ry * 0.28, rx: nw.rx * 0.50, ry: nw.ry * 0.24, seed: 5.3 },
      { x: east.x, y: east.y - east.ry * 0.18, rx: east.rx * 0.62, ry: east.ry * 0.24, seed: 8.7 },
      { x: east.x, y: east.y + east.ry * 0.23, rx: east.rx * 0.50, ry: east.ry * 0.20, seed: 11.2 },
      { x: mid.x, y: mid.y - mid.ry * 0.12, rx: mid.rx * 0.68, ry: mid.ry * 0.52, seed: 3.4 },
      { x: sw.x + sw.rx * 0.08, y: sw.y, rx: sw.rx * 0.54, ry: sw.ry * 0.38, seed: 6.8 }
    ];
    var carve = [];
    function trail(pts) { for (var i = 1; i < pts.length; i++) carve.push([Math.round(pts[i - 1][0]), Math.round(pts[i - 1][1]), Math.round(pts[i][0]), Math.round(pts[i][1])]); }
    function bridge(pts) {
      trail(pts);
      for (var i = 1; i < pts.length; i++) {
        var ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1];
        var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        for (var d = 46; d < len - 20; d += 82) {
          var x = ax + dx * d / len, y = ay + dy * d / len;
          addProp('post', Math.round(x + nx * 42), Math.round(y + ny * 42), { scale: 1.8 });
          addProp('post', Math.round(x - nx * 42), Math.round(y - ny * 42), { scale: 1.8 });
        }
        addProp('lantern', Math.round(ax + dx * 0.05), Math.round(ay + dy * 0.05), { scale: 1.5 });
        addProp('lantern', Math.round(bx - dx * 0.05), Math.round(by - dy * 0.05), { scale: 1.5 });
      }
    }
    var nwb = [nw.x + nw.rx * 0.16, nw.y + nw.ry * 0.72];
    var swt = [sw.x + sw.rx * 0.10, sw.y - sw.ry * 0.68];
    var nwm = [nw.x + nw.rx * 0.85, nw.y + nw.ry * 0.05];
    var midn = [mid.x - mid.rx * 0.45, mid.y - mid.ry * 0.75];
    var swm = [sw.x + sw.rx * 0.55, sw.y + sw.ry * 0.19];
    var mids = [mid.x - mid.rx * 0.50, mid.y + mid.ry * 0.47];
    var mide = [mid.x + mid.rx * 0.84, mid.y - mid.ry * 0.13];
    var eastw = [east.x - east.rx * 0.55, east.y + east.ry * 0.45];
    /* Heel of the map: short NW-to-SW bridge, two diagonals into the tavern hub, and the long east span. */
    bridge([nwb, [(nwb[0] + swt[0]) / 2, (nwb[1] + swt[1]) / 2], swt]);
    bridge([nwm, [(nwm[0] + midn[0]) / 2 + 30, (nwm[1] + midn[1]) / 2], midn]);
    bridge([swm, [(swm[0] + mids[0]) / 2 - 20, (swm[1] + mids[1]) / 2], mids]);
    bridge([mide, [(mide[0] + eastw[0]) / 2, (mide[1] + eastw[1]) / 2], eastw]);
    /* Shops spine on the NW bean, shipwright spine on the SW teardrop, tavern paths and the east cove trail. */
    trail([[nw.x + nw.rx * 0.16, nw.y + nw.ry * 0.66], [nw.x + nw.rx * 0.08, nw.y + nw.ry * 0.28], [nw.x - nw.rx * 0.04, nw.y - nw.ry * 0.08],
      [nw.x - nw.rx * 0.24, nw.y - nw.ry * 0.34], [nw.x - nw.rx * 0.46, nw.y - nw.ry * 0.58], [nw.x - nw.rx * 0.50, nw.y - nw.ry * 0.76]]);
    trail([[nw.x + nw.rx * 0.05, nw.y + nw.ry * 0.25], [nw.x + nw.rx * 0.34, nw.y + nw.ry * 0.08]]);
    trail([[nw.x - nw.rx * 0.45, nw.y - nw.ry * 0.58], [nw.x - nw.rx * 0.12, nw.y - nw.ry * 0.70]]);
    trail([[sw.x + sw.rx * 0.10, sw.y - sw.ry * 0.58], [sw.x + sw.rx * 0.02, sw.y - sw.ry * 0.08], [sw.x - sw.rx * 0.16, sw.y + sw.ry * 0.22], [sw.x - sw.rx * 0.22, sw.y + sw.ry * 0.64]]);
    trail([[sw.x + sw.rx * 0.02, sw.y - sw.ry * 0.08], [sw.x + sw.rx * 0.58, sw.y + sw.ry * 0.06]]);
    trail([[mid.x - mid.rx * 0.64, mid.y - mid.ry * 0.34], [mid.x - mid.rx * 0.24, mid.y - mid.ry * 0.16], [mid.x + mid.rx * 0.10, mid.y - mid.ry * 0.02], [mid.x + mid.rx * 0.72, mid.y]]);
    trail([[mid.x - mid.rx * 0.36, mid.y + mid.ry * 0.42], [mid.x, mid.y + mid.ry * 0.22], [mid.x + mid.rx * 0.46, mid.y + mid.ry * 0.08]]);
    trail([[east.x - east.rx * 0.70, east.y - east.ry * 0.12], [east.x - east.rx * 0.10, east.y - east.ry * 0.02], [east.x + east.rx * 0.30, east.y + east.ry * 0.30], [east.x + east.rx * 0.12, east.y + east.ry * 0.62]]);
    trail([[east.x + east.rx * 0.02, east.y - east.ry * 0.05], [east.x + east.rx * 0.10, east.y - east.ry * 0.55]]);
    is.carve = carve; is.paths = []; is.plaza = []; is.bridges = [];
    is.pathW = 40; is.carveW = 40;
    /* Docks: 0 SW L-dock mooring arm, 1 its corner turn, 2 NW kiosk pier, 3 east pier, 4 east L extension (all 150px wide) */
    var gg = goldenScale(is) / 1.5, DW = 150;
    var lx = Math.round(sw.x - sw.rx * 1.0 - gg * 0.17), ly = Math.round(sw.y + sw.ry * 0.05);
    var ex = Math.round(east.x + east.rx * 0.85), ey = Math.round(east.y - gg * 0.10), eEnd = Math.round(gg * 0.22);
    is.docks = [
      { x: lx, y: ly, w: Math.round(gg * 0.17 + sw.rx * 0.3), h: DW },
      { x: lx, y: ly, w: DW, h: Math.round(gg * 0.20) },
      { x: Math.round(nw.x - nw.rx * 0.9 - gg * 0.22), y: Math.round(nw.y - nw.ry * 0.62), w: Math.round(gg * 0.24 + nw.rx * 0.2), h: DW },
      { x: ex, y: ey, w: eEnd, h: DW },
      { x: ex + eEnd - DW, y: ey, w: DW, h: Math.round(gg * 0.18) }
    ];
    is.harbour = { x: lx + DW / 2, y: ly + is.docks[1].h, dir: Math.PI / 2 };
    is.sx = lx + DW / 2; is.sy = ly + is.docks[1].h - 40;
    is.startPoint = { x: Math.round(east.x + east.rx * 0.10), y: Math.round(east.y + east.ry * 0.58) };
    is.bottles = [[is.startPoint.x + 34, is.startPoint.y + 40]];
    addProp('bottle', is.startPoint.x + 34, is.startPoint.y + 40, { scale: 7 });
    for (var dr0 = 0; dr0 < 9; dr0++) addProp('driftwood', is.startPoint.x + 50 + dr0 * 8, is.startPoint.y + 70 + (dr0 % 3) * 11, { scale: 2.8 });
    addProp('lantern', is.startPoint.x - 38, is.startPoint.y + 70, { scale: 2 });
    function set(type, x, y) { var l = is.landmarks.filter(function (q) { return q.type === type; })[0]; if (l) { l.x = Math.round(x); l.y = Math.round(y); } }
    set('tavern', mid.x, mid.y + mid.ry * 0.16);
    var tav = is.landmarks.filter(function (q) { return q.type === 'tavern'; })[0]; if (tav) { tav.art = 'gs_tavern'; tav.scale = 1.5; }
    set('shipwright', sw.x + sw.rx * 0.30, sw.y - sw.ry * 0.12);
    /* east islet: guild booths and storage huts along the winding trail */
    set('tent', east.x + east.rx * 0.10, east.y - east.ry * 0.60);
    set('tent_treasure', east.x - east.rx * 0.20, east.y - east.ry * 0.05);
    set('tent_skull', east.x + east.rx * 0.30, east.y + east.ry * 0.22);
    set('tent_trade', east.x - east.rx * 0.10, east.y + east.ry * 0.46);
    set('beacon', nw.x - nw.rx * 1.0 - goldenScale(is) * 0.20, nw.y - nw.ry * 0.62 + 70);   /* the kiosk at the tip of the NW pier */
    set('grogbarrel', mid.x + mid.rx * 0.30, mid.y + mid.ry * 0.40);
    is.landmarks.forEach(function (q) { if (q.type === 'tent' || q.type === 'tent_treasure' || q.type === 'tent_skull' || q.type === 'tent_trade') q.scale = 1.5; if (q.type === 'shipwright') q.scale = 1.6; if (q.type === 'grogbarrel') q.scale = 1.0; });
    /* NW islet: the three blueprint shops along the sand trail, each wired to its real counter; plus the east-islet outfitter booth */
    [
      { type: 'emporium', art: 'gs_shop_a', scale: 1.4, door: [0, 12], name: 'TRADING COMPANY', x: nw.x + nw.rx * 0.30, y: nw.y - nw.ry * 0.62 },
      { type: 'weaponsmith', art: 'gs_shop_b', scale: 1.3, name: 'WEAPONSMITH', x: nw.x - nw.rx * 0.42, y: nw.y - nw.ry * 0.02 },
      { type: 'clothier', art: 'gs_shop_c', scale: 1.3, name: 'CLOTHIER', x: nw.x + nw.rx * 0.12, y: nw.y + nw.ry * 0.52 },
      { type: 'outfitter', art: 'gs_booth', scale: 1.4, name: 'EQUIPMENT OUTFITTER', x: east.x - east.rx * 0.05, y: east.y + east.ry * 0.12 }
    ].forEach(function (q) { q.x = Math.round(q.x); q.y = Math.round(q.y); is.landmarks.push(q); });
    var goldPalms = is.landmarks.filter(function (l) { return l.type === 'gold_palm'; });
    if (goldPalms[0]) { goldPalms[0].x = east.x + east.rx * 0.16; goldPalms[0].y = east.y + east.ry * 0.30; goldPalms[0].name = 'EAST PALM GROVE'; }
    if (goldPalms[1]) { goldPalms[1].x = sw.x + sw.rx * 0.48; goldPalms[1].y = sw.y + sw.ry * 0.10; goldPalms[1].name = 'HARBOUR PALMS'; }
    var lamps = is.landmarks.filter(function (l) { return l.type === 'lantern'; });
    var lp = [[nw.x, nw.y + nw.ry * 0.2], [nw.x, nw.y - nw.ry * 0.4], [sw.x, sw.y - sw.ry * 0.3], [sw.x, sw.y + sw.ry * 0.35], [mid.x - mid.rx * 0.3, mid.y], [mid.x + mid.rx * 0.3, mid.y], [east.x, east.y]];
    lamps.forEach(function (l, i) { var s = lp[i % lp.length]; l.x = Math.round(s[0]); l.y = Math.round(s[1]); });
    function grove(type, gx, gy, rx, ry, n, seed0, sc) {
      for (var i = 0; i < n; i++) {
        var a = i * 2.39996 + seed0, r = Math.sqrt((i + 0.5) / n);
        var x = gx + Math.cos(a) * rx * r, y = gy + Math.sin(a) * ry * r, t = evalIslandTile(is, x, y);
        if (t === World.T.SAND || t === World.T.GRASS || t === World.T.HIGH) addProp(type, Math.round(x), Math.round(y), sc ? { scale: sc } : null);
      }
    }
    grove('palm', nw.x, nw.y, nw.rx * 0.86, nw.ry * 0.86, 35, 0.4, 1.5);
    grove('palm', sw.x, sw.y, sw.rx * 0.82, sw.ry * 0.82, 19, 1.7, 1.5);
    grove('palm', mid.x, mid.y, mid.rx * 0.74, mid.ry * 0.74, 10, 2.8, 1.5);
    grove('palm', east.x, east.y, east.rx * 0.76, east.ry * 0.76, 24, 3.4, 1.5);
    grove('fern', nw.x, nw.y, nw.rx * 0.76, nw.ry * 0.76, 17, 4.1);
    grove('fern', sw.x, sw.y, sw.rx * 0.76, sw.ry * 0.76, 12, 5.2);
    grove('fern', east.x, east.y, east.rx * 0.68, east.ry * 0.68, 14, 6.3);
    grove('bush', nw.x, nw.y, nw.rx * 0.86, nw.ry * 0.80, 14, 7.4);
    grove('bush', mid.x, mid.y, mid.rx * 0.76, mid.ry * 0.70, 8, 8.5);
    grove('hibiscus', nw.x, nw.y, nw.rx * 0.70, nw.ry * 0.70, 10, 9.0);
    grove('hibiscus', east.x, east.y, east.rx * 0.60, east.ry * 0.60, 7, 10.2);
    grove('boulder', nw.x + nw.rx * 0.4, nw.y - nw.ry * 0.2, nw.rx * 0.30, nw.ry * 0.26, 4, 11.0, 1.4);
    grove('boulder', sw.x - sw.rx * 0.2, sw.y + sw.ry * 0.1, sw.rx * 0.42, sw.ry * 0.38, 4, 12.0, 1.4);
    grove('boulder', mid.x + mid.rx * 0.3, mid.y + mid.ry * 0.2, mid.rx * 0.34, mid.ry * 0.30, 4, 13.0, 1.4);
    grove('boulder', east.x + east.rx * 0.2, east.y, east.rx * 0.34, east.ry * 0.40, 4, 14.0, 1.4);
    grove('driftwood', east.x, east.y + east.ry * 0.40, east.rx * 0.55, east.ry * 0.22, 5, 15.0);
    /* tan boulder clusters break every shoreline instead of leaving a clean oval rim */
    [[nw, 15], [sw, 11], [mid, 11], [east, 13]].forEach(function (pair, pi) {
      var isl = pair[0], n = pair[1];
      for (var bi = 0; bi < n; bi++) {
        var ba = bi * 2.39996 + pi * 0.8, br = 0.80 + ((bi * 7) % 5) * 0.035;
        var bx = isl.x + Math.cos(ba) * isl.rx * br, by = isl.y + Math.sin(ba) * isl.ry * br;
        var bt = evalIslandTile(is, bx, by);
        if (bt === World.T.SAND || bt === World.T.GRASS || bt === World.T.HIGH) addProp('boulder', Math.round(bx), Math.round(by), { scale: 2.1 + (bi % 3) * 0.25 });
      }
    });
    for (var hp2 = 0; hp2 < 12; hp2++) {
      var hh = hp2 * 2.39996;
      addProp('palm', Math.round(nw.x + Math.cos(hh) * nw.rx * 0.48), Math.round(nw.y + Math.sin(hh) * nw.ry * 0.55), { scale: 2.6 });
      addProp('palm', Math.round(east.x + Math.cos(hh) * east.rx * 0.42), Math.round(east.y + Math.sin(hh) * east.ry * 0.60), { scale: 2.5 });
    }
    addProp('barrel', Math.round(sw.x + 50), Math.round(sw.y + 20));
    addProp('crate', Math.round(sw.x + 90), Math.round(sw.y + 40));
    addProp('barrel', Math.round(mid.x + 60), Math.round(mid.y + 30));
    addProp('crate', Math.round(mid.x + 90), Math.round(mid.y + 55));
    addProp('barrel', Math.round(nw.x - 40), Math.round(nw.y + 80));
    addProp('lantern', Math.round(is.docks[0].x + 40), Math.round(is.docks[0].y + is.docks[0].h - 24), { scale: 1.8 });
  }
  /* Golden Sands raster layout: the four islets, three long bridges, three piers and the beach
     cove come from maps/d10-golden-sands-outpost/collision.json, in art pixels. The parts below
     sit under the painting so the tile layer cannot show outside the art. The island id stays
     `merrick`, so old saves, the chart and the opening arc keep working. */
  function layoutGoldenSandsRaster(is) {
    var AW = 1229, AH = 819, CX = 614, CY = 410;
    /* the old parts centre is the chart position of the outpost */
    var x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12;
    is.parts.forEach(function (p) {
      x0 = Math.min(x0, p.x - p.rx); x1 = Math.max(x1, p.x + p.rx);
      y0 = Math.min(y0, p.y - p.ry); y1 = Math.max(y1, p.y + p.ry);
    });
    var OX = Math.round((x0 + x1) / 2), OY = Math.round((y0 + y1) / 2);
    function tx(ax, ay) { return { x: Math.round(OX + ax - CX), y: Math.round(OY + ay - CY) }; }
    function polyPart(pic, reef) {
      var w = pic.map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; });
      var a = 1e12, b = 1e12, c = -1e12, d = -1e12;
      w.forEach(function (p) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); });
      var mx = (a + c) / 2, my = (b + d) / 2;
      return { op: 'add', x: mx, y: my, rx: (c - a) / 2, ry: (d - b) / 2, rot: 0, wob: 0, seed: 1, reef: reef || 90,
        poly: w.map(function (p) { return [p[0] - mx, p[1] - my]; }), bx0: a - mx, bx1: c - mx, by0: b - my, by1: d - my };
    }
    var NW = [[168, 108], [240, 98], [310, 108], [365, 138], [400, 180], [412, 235], [400, 300], [378, 355], [340, 405], [295, 432], [250, 425], [205, 400], [180, 350], [165, 290], [160, 220], [160, 160]];
    var SW = [[238, 470], [300, 462], [355, 480], [405, 525], [438, 585], [442, 650], [420, 710], [380, 755], [320, 775], [265, 760], [220, 730], [190, 685], [180, 620], [188, 550], [208, 505]];
    var HUB = [[480, 350], [520, 315], [575, 300], [630, 305], [685, 330], [725, 370], [750, 420], [755, 475], [740, 530], [705, 575], [655, 600], [600, 605], [550, 590], [505, 555], [475, 505], [460, 450], [462, 395]];
    var EAST = [[900, 205], [945, 175], [1000, 168], [1045, 190], [1070, 235], [1085, 295], [1092, 360], [1088, 425], [1078, 485], [1055, 535], [1015, 575], [965, 598], [915, 585], [888, 548], [872, 500], [868, 440], [872, 380], [878, 315], [888, 255]];
    is.parts = [polyPart(NW, 20), polyPart(SW, 20), polyPart(HUB, 20), polyPart(EAST, 20)];
    is.rasterOrigin = { x: OX, y: OY }; is.rasterSlug = 'd10-golden-sands-outpost';
    /* no traced tile buildings or scatter: the painting owns every pixel inside the art rect */
    is.carve = []; is.paths = []; is.plaza = []; is.bridges = []; is.dockPaths = [];
    is.grassPatches = []; is.scatter = {};
    is.sandbars = []; is.lagoons = []; is.treasure = []; is.bottles = [];
    is.docks = [
      { x: tx(60, 566).x, y: tx(60, 566).y, w: tx(215, 566).x - tx(60, 566).x, h: tx(60, 618).y - tx(60, 566).y },
      { x: tx(190, 584).x, y: tx(190, 584).y, w: tx(278, 584).x - tx(190, 584).x, h: tx(190, 704).y - tx(190, 584).y },
      { x: tx(112, 46).x, y: tx(112, 46).y, w: tx(240, 46).x - tx(112, 46).x, h: tx(112, 168).y - tx(112, 46).y },
      { x: tx(1030, 326).x, y: tx(1030, 326).y, w: tx(1218, 326).x - tx(1030, 326).x, h: tx(1030, 388).y - tx(1030, 326).y }
    ];
    is.harbour = { x: tx(225, 585).x, y: tx(225, 585).y, dir: Math.PI / 2 };
    is.startPoint = tx(958, 514); is.sx = tx(96, 668).x; is.sy = tx(96, 668).y;
    is.moor = { x: is.sx, y: is.sy };
    function L(type, ax, ay, extra) {
      var q = tx(ax, ay), o = { type: type, x: q.x, y: q.y, scale: 1.2 };
      for (var k in extra) o[k] = extra[k];
      return o;
    }
    is.landmarks = [
      L('tavern', 618, 500, { talk: 'tavern', name: "THE CAPTAIN'S HEAD", scale: 1.4 }),
      L('shipwright', 225, 570, { shop: true, talk: 'shipwright', name: 'SHIPWRIGHT', scale: 1.2 }),
      L('emporium', 340, 205, { town: 'shop', name: 'TRADING COMPANY', scale: 1 }),
      L('weaponsmith', 185, 228, { town: 'weapons', name: 'WEAPONSMITH', scale: 1 }),
      L('clothier', 228, 300, { town: 'cloth', name: 'CLOTHIER', scale: 1 }),
      L('outfitter', 310, 370, { town: 'outfit', name: 'EQUIPMENT OUTFITTER', scale: 1 }),
      L('tent_treasure', 960, 405, { town: 'guild:hoarders', name: 'TREASURE GUILD', scale: 1.1 }),
      L('tent_skull', 980, 440, { town: 'guild:souls', talk: 'souls', name: 'SKULL ORDER', scale: 1.1 }),
      L('tent_trade', 956, 264, { town: 'guild:merchant', talk: 'merchant', name: 'TRADE SYNDICATE', scale: 1.1 }),
      L('tent', 290, 706, { sell: true, talk: 'hoarder', name: 'GOLD HOARDER', scale: 1.1 }),
      L('beacon', 175, 95, { name: 'NW PIER KIOSK' })
    ];
  }

  /* J-18 Plunder Outpost: the whole outpost comes from its painted 1229x691 map. The art
     keeps the D-10 scale; one transform places it: world = origin + artPx - [614,346]. */
  function layoutPlunderRaster(is) {
    var AW = 1229, AH = 691, CX = 614, CY = 346;
    var x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12;
    is.parts.forEach(function (p) {
      x0 = Math.min(x0, p.x - p.rx); x1 = Math.max(x1, p.x + p.rx);
      y0 = Math.min(y0, p.y - p.ry); y1 = Math.max(y1, p.y + p.ry);
    });
    var OX = Math.round((x0 + x1) / 2), OY = Math.round((y0 + y1) / 2);
    function tx(ax, ay) { return { x: Math.round(OX + ax - CX), y: Math.round(OY + ay - CY) }; }
    function polyPart(pic, reef) {
      var w = pic.map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; });
      var a = 1e12, b = 1e12, c = -1e12, d = -1e12;
      w.forEach(function (p) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); });
      var mx = (a + c) / 2, my = (b + d) / 2;
      return { op: 'add', x: mx, y: my, rx: (c - a) / 2, ry: (d - b) / 2, rot: 0, wob: 0, seed: 1, reef: reef || 90,
        poly: w.map(function (p) { return [p[0] - mx, p[1] - my]; }), bx0: a - mx, bx1: c - mx, by0: b - my, by1: d - my };
    }
    var MAIN = [[140, 220], [180, 170], [240, 130], [320, 105], [410, 95], [500, 105], [580, 90], [650, 70], [720, 55], [790, 45], [860, 60], [930, 100], [990, 150], [1040, 210], [1080, 270], [1110, 330], [1120, 390], [1100, 440], [1070, 480], [1040, 520], [1010, 570], [980, 620], [940, 665], [890, 700], [830, 730], [760, 745], [690, 740], [630, 715], [580, 680], [540, 640], [505, 590], [470, 550], [430, 520], [380, 500], [330, 480], [280, 450], [235, 415], [200, 375], [165, 330], [145, 275]];
    var NWROCK = [[15, 140], [45, 115], [80, 125], [95, 160], [80, 200], [50, 215], [20, 190]];
    var NEROCK = [[1110, 260], [1135, 245], [1160, 265], [1150, 300], [1120, 310]];
    var SEROCK = [[1070, 520], [1100, 505], [1125, 530], [1110, 560], [1080, 555]];
    is.parts = [polyPart(MAIN, 20), polyPart(NWROCK, 20), polyPart(NEROCK, 20), polyPart(SEROCK, 20)];
    is.rasterOrigin = { x: OX, y: OY }; is.rasterSlug = 'j18-plunder-outpost';
    is.carve = []; is.paths = []; is.plaza = []; is.bridges = []; is.dockPaths = [];
    is.grassPatches = []; is.scatter = {}; is.sandbars = []; is.lagoons = []; is.treasure = []; is.bottles = [];
    is.docks = [
      { x: tx(150, 315).x, y: tx(150, 315).y, w: tx(310, 315).x - tx(150, 315).x, h: tx(150, 435).y - tx(150, 315).y },
      { x: tx(705, 30).x, y: tx(705, 30).y, w: tx(815, 30).x - tx(705, 30).x, h: tx(705, 110).y - tx(705, 30).y }
    ];
    is.harbour = { x: tx(230, 360).x, y: tx(230, 360).y, dir: Math.PI / 2 };
    is.startPoint = tx(320, 340); is.sx = tx(110, 430).x; is.sy = tx(110, 430).y;
    is.moor = { x: is.sx, y: is.sy };
    function L(type, ax, ay, extra) {
      var q = tx(ax, ay), o = { type: type, x: q.x, y: q.y, scale: 1.2 };
      for (var k in extra) o[k] = extra[k];
      return o;
    }
    is.landmarks = [
      L('tavern', 499, 330, { talk: 'tavern', name: 'THE DROWNED RAT', scale: 1.4 }),
      L('shipwright', 282, 350, { shop: true, talk: 'shipwright', name: 'SHIPWRIGHT', scale: 1.1 }),
      L('emporium', 281, 163, { town: 'shop', talk: 'merchant', name: 'TRADING COMPANY', scale: 1 }),
      L('weaponsmith', 463, 169, { town: 'weapons', talk: 'souls', name: 'WEAPONSMITH', scale: 1 }),
      L('clothier', 410, 180, { town: 'cloth', name: 'CLOTHIER', scale: 1 }),
      L('outfitter', 473, 220, { town: 'outfit', talk: 'hoarder', sell: true, name: 'EQUIPMENT OUTFITTER', scale: 1 })
    ];
  }

  /* K-11, reference layout: a diagonal SW-to-NE spine with four detached bare rock islets, a white
     limestone needle, one long main pier and the stacked galleon-hull tavern on the SW shelf. */
  /* K-11 is traced from the reference painting. Every coordinate below is a pixel in that 2304x1728 picture;
     tx() maps it into the world, so rock silhouettes, terrain, piers and buildings all share one grid. */
  var K11TRACE = window.K11TRACE = {
    C: [1130, 860], K: 0.8, SP: 2.5,
    /* terrain footprints (the whole silhouette is impassable limestone) */
    main: [[1310, 68], [1335, 100], [1350, 140], [1385, 200], [1400, 300], [1420, 400], [1460, 450], [1510, 500], [1550, 560], [1610, 600], [1720, 700], [1760, 760],
      [1810, 820], [1822, 850], [1800, 872], [1760, 892], [1700, 922], [1640, 950], [1580, 962], [1500, 962], [1460, 942], [1410, 902],
      [1400, 850], [1395, 800], [1385, 762], [1350, 745], [1312, 750], [1292, 772], [1280, 805], [1275, 860], [1268, 950], [1265, 1000], [1255, 1100],
      [1230, 1150], [1210, 1200], [1180, 1250], [1140, 1282], [1050, 1292], [980, 1292], [900, 1268], [862, 1232], [850, 1205],
      [820, 1170], [780, 1160], [700, 1150], [645, 1125], [632, 1060], [640, 1000], [662, 920], [700, 832], [712, 772], [740, 700], [760, 640], [830, 560],
      [900, 470], [960, 470], [1010, 560], [1080, 610], [1100, 560], [1115, 500], [1160, 400], [1220, 300], [1225, 232], [1278, 180], [1288, 140], [1295, 90]],
    tunnel: [[1300, 730], [1580, 470], [1660, 550], [1380, 810]],
    west: [[478, 536], [528, 552], [546, 584], [546, 650], [522, 716], [500, 744], [440, 752], [392, 742], [332, 722], [298, 708], [290, 680], [308, 642], [338, 622], [372, 620], [402, 600], [448, 570]],
    south: [[930, 1318], [958, 1342], [962, 1382], [932, 1440], [900, 1500], [860, 1562], [800, 1622], [758, 1648], [700, 1662], [662, 1656], [646, 1620], [640, 1560],
      [652, 1496], [690, 1466], [740, 1448], [792, 1432], [836, 1412], [872, 1364]],
    se: [[1590, 1066], [1640, 1070], [1700, 1110], [1760, 1150], [1830, 1170], [1890, 1168], [1940, 1176], [1980, 1206], [2010, 1250], [2032, 1290], [2010, 1306],
      [1962, 1300], [1900, 1290], [1840, 1284], [1780, 1290], [1720, 1296], [1690, 1270], [1694, 1220], [1660, 1160], [1620, 1110]],
    needle: [[1818, 228], [1832, 262], [1850, 380], [1872, 392], [1892, 452], [1882, 472], [1832, 482], [1732, 500], [1652, 482], [1630, 462], [1680, 410], [1730, 350], [1780, 280]],
    /* the main rock as drawn: the tavern stands in front of it, so its upper-left follows the rock behind the tower */
    rock: null,
    /* timber lanes cut through the rock sprite so the walkways laid over it stay visible */
    lanes: [[595, 1160, 640, 1195, 30], [640, 1195, 800, 1200, 30], [800, 1200, 985, 1105, 32], [1030, 1110, 1030, 985, 30]],
    laneRects: [[958, 1078, 1082, 1146]],
    /* sprite sort points (the y each sprite is depth-sorted at) */
    sort: { sd_peak: [1130, 985], sd_isle_w: [420, 752], sd_isle_s: [800, 1662], sd_isle_se: [1810, 1306], sd_needle: [1760, 500] },
    hall: [1030, 988]
  };
  K11TRACE.rock = K11TRACE.main.slice(0, K11TRACE.main.findIndex(function (p) { return p[0] === 712 && p[1] === 772; }) + 1).concat([[760, 762], [800, 790], [1000, 640], [1060, 600], [1100, 560], [1115, 500], [1160, 400], [1220, 300], [1225, 232], [1278, 180], [1288, 140], [1295, 90]]);

  /* =============================================================== SANCTUARY OUTPOST (F-7)
     Traced 1:1 from the Gemini GBA reference painting (watermarked_img_14654083041177094718.jpg).
     Every vertex below is a pixel in that 1536x1024 picture. tx() is the only transform:
     world = origin + (picture - C) * K. Terrain footprints and sprite silhouettes read the SAME
     polygons, so no sand leaks past a rock edge and no rock tile is walkable. */
  var SANCTUARY = window.SANCTUARYTRACE = {
    C: [768, 512], K: 0.8, SP: 2.5,
    /* --- land silhouettes (sand base) --- */
    main: [[126, 612], [136, 566], [168, 522], [216, 486], [274, 462], [330, 436], [390, 408], [448, 384], [502, 360],
      [556, 338], [606, 318], [650, 320], [676, 342], [694, 382], [716, 416], [752, 430], [792, 414], [836, 392],
      [880, 370], [928, 344], [978, 322], [1034, 310], [1086, 314], [1122, 338], [1136, 372], [1120, 408], [1086, 436],
      [1048, 462], [1016, 494], [988, 526], [960, 556], [934, 582], [902, 604], [864, 620], [818, 632], [772, 642],
      [724, 652], [676, 662], [628, 672], [578, 678], [528, 678], [478, 674], [430, 668], [382, 662], [334, 656],
      [286, 650], [238, 646], [190, 638], [148, 628]],
    north: [[366, 168], [386, 132], [426, 104], [478, 86], [534, 74], [590, 78], [642, 96], [680, 122], [696, 152],
      [688, 184], [660, 206], [620, 218], [578, 228], [548, 244], [520, 258], [486, 268], [452, 262], [418, 246],
      [392, 222], [370, 198]],
    se: [[1062, 832], [1076, 796], [1104, 770], [1144, 754], [1192, 748], [1240, 756], [1284, 776], [1316, 806],
      [1332, 842], [1326, 880], [1300, 908], [1262, 928], [1216, 940], [1168, 940], [1122, 928], [1090, 908], [1068, 882]],
    stack: [[1080, 104], [1102, 66], [1142, 44], [1188, 38], [1234, 50], [1270, 80], [1284, 116], [1268, 150],
      [1232, 174], [1186, 184], [1140, 174], [1102, 150]],
    /* --- inland grass (highland green, walkable) --- */
    grass: [
      [[168, 604], [190, 520], [242, 468], [320, 428], [420, 408], [520, 430], [580, 470], [612, 540], [592, 600], [520, 642], [420, 660], [320, 660], [230, 650]],
      [[588, 352], [650, 324], [724, 346], [772, 400], [762, 452], [700, 476], [640, 466], [600, 420]],
      [[790, 402], [832, 360], [892, 336], [962, 322], [1032, 322], [1102, 346], [1128, 392], [1110, 442], [1060, 472], [1000, 484], [930, 502], [870, 502], [820, 462]],
      [[678, 542], [750, 512], [832, 506], [902, 522], [950, 562], [950, 612], [900, 642], [820, 656], [740, 652], [690, 612]],
      [[268, 664], [360, 648], [452, 660], [526, 680], [604, 690], [660, 700], [620, 716], [520, 720], [420, 712], [330, 690]],
      [[398, 158], [430, 118], [482, 98], [540, 90], [598, 98], [648, 122], [674, 158], [654, 194], [600, 210], [540, 224], [480, 224], [432, 200]]
    ],
    /* --- limestone: one polygon per boulder, shared by the cliff terrain and the sprite --- */
    rocks: [
      { id: 'sanc_mtn_w', moss: 18, sort: [300, 588], poly: [[198, 470], [218, 424], [252, 392], [300, 372], [352, 368], [398, 386], [424, 420], [430, 466], [420, 510], [392, 548], [350, 574], [300, 586], [250, 578], [214, 552], [196, 516]] },
      { id: 'sanc_mtn_c', moss: 14, sort: [420, 550], poly: [[332, 404], [356, 368], [400, 346], [452, 340], [500, 352], [534, 382], [546, 424], [538, 470], [512, 510], [474, 538], [426, 548], [380, 538], [344, 510], [326, 470]] },
      { id: 'sanc_mtn_e', moss: 12, sort: [520, 476], poly: [[470, 398], [496, 366], [540, 352], [584, 360], [612, 388], [624, 428], [618, 470], [596, 510], [560, 540], [516, 546], [486, 526], [470, 492], [462, 446]] },
      { id: 'sanc_mtn_sw', moss: 20, sort: [262, 612], poly: [[190, 514], [212, 484], [250, 466], [292, 470], [322, 490], [334, 524], [326, 562], [302, 592], [266, 610], [226, 606], [200, 586], [186, 552]] },
      { id: 'sanc_ne_a', moss: 10, sort: [1006, 388], poly: [[952, 334], [972, 300], [1010, 284], [1048, 292], [1068, 318], [1064, 354], [1038, 378], [1000, 386], [966, 368]] },
      { id: 'sanc_ne_b', moss: 8, sort: [1052, 384], poly: [[1006, 330], [1026, 302], [1062, 296], [1088, 316], [1092, 348], [1072, 374], [1040, 382], [1016, 366]] },
      { id: 'sanc_se_a', moss: 12, sort: [1218, 908], poly: [[1150, 842], [1170, 808], [1212, 790], [1256, 798], [1284, 824], [1288, 860], [1262, 890], [1222, 906], [1180, 896], [1154, 872]] },
      { id: 'sanc_se_b', moss: 12, sort: [1148, 918], poly: [[1090, 872], [1110, 842], [1148, 830], [1184, 844], [1194, 874], [1178, 904], [1142, 916], [1106, 904]] },
      { id: 'sanc_se_c', moss: 8, sort: [1260, 944], poly: [[1198, 900], [1220, 878], [1262, 874], [1294, 892], [1304, 918], [1282, 940], [1244, 944], [1210, 928]] },
      { id: 'sanc_stack_a', foam: 1, moss: 0, sort: [1190, 184], poly: [[1084, 110], [1104, 72], [1142, 48], [1188, 40], [1234, 52], [1266, 80], [1276, 114], [1258, 146], [1222, 166], [1180, 172], [1136, 160], [1100, 138]] },
      { id: 'sanc_stack_b', foam: 1, moss: 0, sort: [1224, 184], poly: [[1160, 148], [1180, 120], [1214, 112], [1244, 128], [1250, 156], [1230, 178], [1198, 184], [1170, 170]] },
      { id: 'sanc_stack_c', foam: 1, moss: 0, sort: [1120, 186], poly: [[1090, 150], [1106, 130], [1134, 128], [1150, 148], [1146, 172], [1120, 186], [1096, 174]] },
      { id: 'sanc_sea_a', foam: 1, moss: 0, sort: [258, 262], poly: [[236, 240], [250, 222], [274, 216], [292, 230], [296, 250], [282, 264], [258, 266]] },
      { id: 'sanc_sea_b', foam: 1, moss: 0, sort: [668, 294], poly: [[646, 276], [660, 258], [682, 258], [696, 272], [694, 290], [676, 300], [654, 294]] },
      { id: 'sanc_sea_c', foam: 1, moss: 0, sort: [1076, 516], poly: [[1058, 498], [1072, 484], [1092, 490], [1100, 506], [1090, 522], [1068, 524]] }
    ],
    /* --- timber cut into the rock sprites so the stair cases and decks stay visible --- */
    cuts: [[586, 460, 700, 542], [644, 506, 708, 580], [386, 440, 470, 496], [328, 468, 408, 516], [220, 510, 304, 556], [298, 550, 360, 596]],
    cutWalks: [[[250, 690], [272, 640], [246, 604], [278, 560], [318, 524], [360, 498], [404, 470], 40], [[660, 520], [676, 566], [660, 606], [696, 626], 38]],
    /* --- decks and piers (picture rects: x0, y0, x1, y1) --- */
    decks: [
      [592, 470, 692, 536], [646, 510, 702, 574], [392, 446, 466, 492], [334, 474, 404, 512], [226, 516, 300, 552], [304, 556, 356, 592],
      [414, 640, 472, 902], [306, 800, 420, 888], [44, 598, 214, 644], [706, 108, 818, 150],
      [1122, 398, 1452, 438], [1392, 358, 1468, 496], [1352, 420, 1452, 500], [960, 806, 1086, 846], [1188, 700, 1244, 760], [604, 688, 664, 708]
    ],
    /* --- walk lines (picture points, final item = world width) --- */
    walks: [
      [[550, 236], [512, 362], 46],
      [[712, 696], [780, 708], [866, 724], 50],
      [[648, 518], [672, 560], [660, 604], [694, 624], 36],
      [[250, 690], [272, 640], [244, 604], [278, 560], [320, 524], [366, 496], [404, 470], 36],
      [[404, 470], [440, 468], 36]
    ],
    /* --- sandy town trails --- */
    trails: [
      [[444, 688], [520, 676], [580, 660], [640, 646], [700, 620], [742, 584]],
      [[742, 584], [790, 596], [840, 632], [872, 664]],
      [[742, 584], [800, 540], [860, 512], [920, 470], [980, 432], [1040, 402]],
      [[452, 610], [520, 596], [580, 584], [640, 586]],
      [[330, 850], [380, 830], [430, 806]]
    ],
    /* --- buildings and props, picture coordinates --- */
    buildings: [
      { type: 'tavern', art: 'sanc_tavern', block: [100, 34], x: 612, y: 522, talk: 'tavern', name: 'THE SUNKEN SOT' },
      { type: 'shipwright', art: 'sanc_yard', block: [62, 30], x: 352, y: 860, shop: true, talk: 'shipwright', name: 'SANCTUARY SHIPWRIGHT' },
      { type: 'tent_skull', art: 'sanc_skull', block: [46, 26], x: 952, y: 404, town: 'guild:souls', talk: 'souls', name: 'SKULL ORDER' },
      { type: 'weaponsmith', art: 'sanc_forge', block: [56, 28], x: 990, y: 470, town: 'weapons', name: 'WEAPONSMITH' },
      { type: 'tent_treasure', art: 'sanc_guild', block: [46, 26], x: 858, y: 486, town: 'guild:hoarders', talk: 'hoarder', name: 'TREASURE GUILD' },
      { type: 'outfitter', art: 'sanc_outfit', block: [46, 24], x: 795, y: 542, town: 'outfit', name: 'EQUIPMENT OUTFITTER' },
      { type: 'clothier', art: 'sanc_cloth', block: [46, 24], x: 1058, y: 396, town: 'cloth', name: 'GENERAL CLOTHING' },
      { type: 'tent', art: 'sanc_canopy', block: [60, 24], x: 904, y: 558, sell: true, talk: 'hoarder', name: 'GOLD HOARDER' },
      { type: 'tent_trade', art: 'sanc_cargo', block: [58, 26], x: 1404, y: 492, town: 'guild:merchant', talk: 'merchant', name: 'TRADE SYNDICATE' }
    ],
    palms: [[395, 150], [425, 110], [455, 160], [505, 120], [545, 95], [588, 120], [632, 145], [662, 175], [600, 180], [520, 175], [470, 135], [372, 186],
      [170, 594], [205, 562], [245, 622], [330, 650], [380, 622], [300, 600], [215, 524], [270, 500], [196, 640],
      [600, 352], [640, 360], [700, 392], [740, 422], [786, 442], [700, 330],
      [860, 382], [900, 352], [940, 362], [880, 422], [920, 432], [960, 424], [1000, 362], [1040, 392], [1072, 350],
      [760, 502], [790, 472], [822, 522], [852, 470], [884, 562], [934, 602], [700, 472],
      [1122, 300], [1100, 322], [330, 690], [560, 690], [626, 682],
      [1082, 800], [1112, 780], [1142, 770], [1232, 770], [1292, 792], [1322, 832], [1290, 900],
      [250, 700], [300, 706], [400, 650], [520, 646], [700, 556], [742, 496], [806, 470], [850, 406], [952, 428], [1006, 500], [1066, 462], [1120, 412], [1050, 560], [960, 570], [880, 600], [800, 620], [700, 630], [610, 640], [520, 660]],
    ferns: [[300, 690], [470, 660], [660, 622], [740, 520], [930, 540], [1010, 430], [1180, 430], [560, 356], [500, 186], [430, 200], [190, 620], [860, 660], [1250, 730],
      [260, 520], [330, 470], [400, 440], [470, 420], [540, 400], [620, 380], [690, 420], [760, 430], [830, 400], [1060, 390], [1090, 450],
      [420, 640], [560, 620], [640, 590], [720, 580], [780, 560], [860, 540], [980, 520], [1040, 560], [880, 620], [700, 660], [520, 680], [360, 640], [240, 680],
      [1110, 800], [1160, 780], [1270, 800], [1210, 860], [560, 120], [600, 200], [640, 160], [480, 220], [420, 150]],
    boulders: [[392, 678], [520, 700], [660, 664], [762, 620], [880, 560], [1006, 472], [1082, 384], [286, 646], [1140, 424], [590, 306], [430, 236], [690, 148], [1240, 780], [1150, 928]],
    barrels: [[482, 662], [500, 672], [930, 500], [420, 820], [438, 830]],
    crates: [[516, 660], [532, 668], [912, 516], [1382, 470], [1400, 480], [906, 610], [626, 650]],
    campfires: [[810, 520]],
    firepit: [610, 132],
    tents: [[576, 100, 'sanc_tent_a'], [482, 178, 'sanc_tent_b']],
    trestle: [[315, 660], [700, 660], [740, 730]],
    /* --- shallow lagoon, flag post, rowboat and story furniture --- */
    lagoons: [[[866, 706], [918, 664], [978, 640], [1046, 636], [1108, 660], [1146, 706], [1128, 772], [1078, 806], [1018, 812], [956, 792], [900, 760]]],
    flag: [1428, 356], rowboat: [846, 690],
    sandbars: [[748, 760, 26], [1006, 700, 30]],
    treasure: [[700, 600], [320, 650], [1072, 430]],
    bottles: [[560, 688], [1116, 420]],
    start: [444, 694],
    moor: [506, 872]
  };

  function sancInPoly(pts, x, y) {
    var c = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }



  function sancRoof(g, W, h, r0, r1, eave, c1, c2, c3) {
    for (var y = r0; y <= r1; y++) {
      var t = (y - r0) / Math.max(1, r1 - r0), hw = Math.round((W / 2 - eave) + eave * t);
      g.fillStyle = c1; g.fillRect(Math.round(W / 2 - hw), y, hw * 2, 1);
      g.fillStyle = c2; g.fillRect(Math.round(W / 2 - hw), y, 2, 1);
      if (((y - r0) % 3) === 0) { g.fillStyle = c3; g.fillRect(Math.round(W / 2 - hw) + 1, y, hw * 2 - 2, 1); }
    }
  }
  function sancShack(name, W, H, roof, roof2, wall, light, emblem) {
    sancArt(name, W, H, Math.round(W / 2), H - 1, function (g) {
      var wx = Math.round(W * 0.12), ww = W - wx * 2, wy = Math.round(H * 0.46), wh = H - wy - 1;
      g.fillStyle = wall; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = light; g.fillRect(wx, wy, 2, wh);
      g.fillStyle = '#3a2a1c';
      for (var y = wy + 3; y < wy + wh; y += 3) g.fillRect(wx + 1, y, ww - 2, 1);
      g.fillStyle = '#1a120c'; g.fillRect(Math.round(W / 2) - 3, wy + wh - 9, 6, 9);
      g.fillStyle = '#f2c14e'; g.fillRect(Math.round(W / 2) + 2, wy + wh - 5, 1, 1);
      sancRoof(g, W, H, Math.round(H * 0.10), wy, Math.round(W * 0.20), roof, roof2, '#5a2418');
      g.fillStyle = '#3a1e14'; g.fillRect(wx - 1, wy - 1, ww + 2, 1);
      if (emblem) { g.fillStyle = emblem; g.fillRect(wx + 2, wy + 3, 4, 3); g.fillStyle = '#2a1a10'; g.fillRect(wx + 3, wy + 4, 2, 1); }
    });
  }
  function sancArt(name, W, H, ax, ay, draw) {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    draw(g);
    Art.PROP[name] = { c: c, w: W, h: H, ax: ax, ay: ay };
    return Art.PROP[name];
  }

  function sancBakeBuildings() {
    /* the tavern: two storeys, steep red tile roof, timber frame, lit windows and a hanging sign */
    sancArt('sanc_tavern', 70, 62, 35, 60, function (g) {
      var W = 70;
      /* stone plinth and timber ground floor */
      g.fillStyle = '#6a6152'; g.fillRect(10, 49, 50, 9);
      g.fillStyle = '#8d836e'; g.fillRect(10, 49, 50, 2);
      g.fillStyle = '#8a6238'; g.fillRect(12, 31, 46, 20);
      g.fillStyle = '#c08a50'; g.fillRect(12, 31, 46, 2);
      g.fillStyle = '#3a2a1c'; for (var y = 35; y < 50; y += 4) g.fillRect(13, y, 44, 1);
      /* upper storey, slightly jettied */
      g.fillStyle = '#e2d2aa'; g.fillRect(8, 22, 54, 12);
      g.fillStyle = '#3a2a1c'; g.fillRect(8, 22, 54, 1); g.fillRect(8, 33, 54, 1);
      for (var bx = 8; bx < 62; bx += 9) g.fillRect(bx, 22, 1, 12);
      g.fillRect(8, 26, 54, 1);
      /* red tile roof, steep pitch with a ridge and a dormer */
      for (y = 0; y < 22; y++) {
        var t = y / 22, hw = Math.round(16 + t * 20);
        g.fillStyle = '#8e3324'; g.fillRect(35 - hw, y + 2, hw * 2, 1);
        g.fillStyle = '#b9502f'; g.fillRect(35 - hw, y + 2, 5, 1);
        if ((y & 1) === 0) { g.fillStyle = '#6a2418'; g.fillRect(35 - hw + 1, y + 2, hw * 2 - 2, 1); }
      }
      g.fillStyle = '#5a2014'; g.fillRect(22, 2, 26, 2);
      g.fillStyle = '#c8623c'; g.fillRect(24, 2, 22, 1);
      g.fillStyle = '#e2d2aa'; g.fillRect(44, 8, 6, 6); g.fillStyle = '#8e3324'; g.fillRect(43, 6, 8, 2);
      g.fillStyle = '#f2c14e'; g.fillRect(45, 9, 4, 3);
      /* chimney */
      g.fillStyle = '#7a7264'; g.fillRect(14, 4, 6, 12); g.fillStyle = '#9d9583'; g.fillRect(14, 4, 2, 12);
      g.fillStyle = '#4a4438'; g.fillRect(13, 3, 8, 2);
      /* ground floor windows and door */
      g.fillStyle = '#2a1a10'; g.fillRect(17, 37, 9, 7); g.fillRect(44, 37, 9, 7);
      g.fillStyle = '#f2c14e'; g.fillRect(18, 38, 7, 5); g.fillRect(45, 38, 7, 5);
      g.fillStyle = '#3a2a1c'; g.fillRect(18, 40, 7, 1); g.fillRect(45, 40, 7, 1);
      g.fillStyle = '#1a120c'; g.fillRect(31, 38, 9, 12);
      g.fillStyle = '#f2c14e'; g.fillRect(38, 44, 1, 1);
      g.fillStyle = '#6e4c2a'; g.fillRect(29, 36, 13, 2);
      /* porch posts and hanging sign */
      g.fillStyle = '#5a4630'; g.fillRect(27, 50, 2, 8); g.fillRect(43, 50, 2, 8);
      g.fillStyle = '#8a6238'; g.fillRect(55, 24, 8, 1); g.fillStyle = '#6e4c2a'; g.fillRect(62, 25, 1, 5);
      g.fillStyle = '#b8472c'; g.fillRect(56, 26, 6, 4); g.fillStyle = '#e8e2cf'; g.fillRect(57, 27, 4, 2);
      g.fillStyle = '#3a2a1c'; g.fillRect(58, 30, 2, 2);
    });
    sancShack('sanc_skull', 23, 22, '#8c3b2a', '#c2623c', '#8a6238', '#c08a50', '#e8e2cf');
    sancShack('sanc_forge', 27, 23, '#7d3324', '#b0533a', '#7a5632', '#a97c48', '#f2c14e');
    sancShack('sanc_guild', 23, 22, '#8c3b2a', '#c2623c', '#8a6238', '#c08a50', '#f2c14e');
    sancShack('sanc_cloth', 22, 21, '#2f6b45', '#4f9463', '#8a6238', '#c08a50', '#e8e2cf');
    sancShack('sanc_outfit', 22, 21, '#a8763a', '#d2a35e', '#8a6238', '#c08a50', '#e8e2cf');
    /* shipwright: shack on the piling platform with a slipway and a hull under repair */
    sancArt('sanc_yard', 33, 30, 17, 29, function (g) {
      g.fillStyle = '#6e4c2a'; g.fillRect(2, 20, 29, 2);
      g.fillStyle = '#8a6238'; for (var x = 3; x < 30; x += 3) g.fillRect(x, 21, 2, 1);
      g.fillStyle = '#8a6238'; g.fillRect(4, 12, 17, 9);
      g.fillStyle = '#3a2a1c'; for (var y = 14; y < 20; y += 3) g.fillRect(5, y, 15, 1);
      g.fillStyle = '#1a120c'; g.fillRect(15, 16, 5, 5);
      sancRoof(g, 24, 30, 6, 12, 4, '#8c3b2a', '#c2623c', '#5a2418');
      g.fillStyle = '#5a4630'; g.fillRect(22, 14, 2, 8); g.fillRect(29, 12, 2, 10);
      g.fillStyle = '#c9b088'; g.fillRect(23, 17, 8, 1);
      g.fillStyle = '#7a5632'; g.fillRect(23, 18, 8, 3);
      g.fillStyle = '#3a2a1c'; g.fillRect(24, 20, 6, 1);
      g.fillStyle = '#d8c8a0'; g.fillRect(25, 15, 4, 1);
    });
    /* big cream canvas canopy: the Gold Hoarder tent in the south clearing */
    sancArt('sanc_canopy', 38, 31, 19, 30, function (g) {
      g.fillStyle = '#5a4630'; g.fillRect(4, 12, 1, 18); g.fillRect(33, 12, 1, 18);
      g.fillStyle = '#c9b088'; g.fillRect(5, 4, 28, 2);
      for (var y = 6; y < 22; y++) {
        var edge = y < 14 ? 3 + (y - 6) : 11;
        g.fillStyle = ((y >> 1) & 1) ? '#f2e6c4' : '#e2d2a8'; g.fillRect(19 - edge, y, edge * 2, 1);
      }
      g.fillStyle = '#a8926c'; for (var x = 6; x < 32; x += 5) g.fillRect(x, 8, 1, 12);
      g.fillStyle = '#7a2f1e'; g.fillRect(5, 21, 28, 2);
      g.fillStyle = '#c9b088'; g.fillRect(8, 23, 9, 6); g.fillStyle = '#8a6238'; g.fillRect(9, 24, 7, 5);
      g.fillStyle = '#6e4c2a'; g.fillRect(18, 24, 8, 5); g.fillStyle = '#c9a24a'; g.fillRect(19, 24, 6, 1);
      g.fillStyle = '#3a2a1c'; g.fillRect(19, 25, 6, 4);
      g.fillStyle = '#e8dcc0'; g.fillRect(27, 24, 6, 4); g.fillStyle = '#b8a888'; g.fillRect(27, 27, 6, 1);
    });
    /* Trade Syndicate cargo stall: wide striped awning, counter, sacks and crates on the T-pier */
    sancArt('sanc_cargo', 38, 34, 19, 33, function (g) {
      g.fillStyle = '#6e4c2a'; g.fillRect(1, 12, 2, 21); g.fillRect(35, 12, 2, 21);
      g.fillStyle = '#4a3320'; g.fillRect(1, 32, 36, 2);
      g.fillStyle = '#b8472c'; g.fillRect(2, 3, 34, 4);
      g.fillStyle = '#f0dfb4'; for (var x = 4; x < 36; x += 6) g.fillRect(x, 7, 3, 3);
      g.fillStyle = '#7a2f1e'; g.fillRect(2, 10, 34, 2);
      g.fillStyle = '#8a6238'; g.fillRect(3, 19, 32, 3);
      g.fillStyle = '#c08a50'; g.fillRect(3, 19, 32, 1);
      g.fillStyle = '#5a4630'; g.fillRect(5, 23, 9, 9); g.fillRect(25, 22, 9, 10);
      g.fillStyle = '#3a2a1c'; g.fillRect(6, 24, 7, 8); g.fillRect(26, 23, 7, 9);
      g.fillStyle = '#b8a06a'; g.fillRect(15, 25, 7, 7);
      g.fillStyle = '#d8c8a0'; g.fillRect(16, 24, 5, 2);
      g.fillStyle = '#c9a24a'; g.fillRect(26, 27, 7, 2);
      g.fillStyle = '#3a2a1c'; g.fillRect(5, 30, 9, 1); g.fillRect(25, 30, 9, 1);
      g.fillStyle = '#e8dcc0'; g.fillRect(15, 12, 6, 4); g.fillStyle = '#8a3a24'; g.fillRect(16, 13, 4, 2);
    });
    /* two canvas tents for the north islet: rust and pale tan, A-frame with guy ropes */
    function sancTent(name, c1, c2, c3) {
      sancArt(name, 28, 22, 14, 21, function (g) {
        for (var y = 5; y < 21; y++) {
          var hw = Math.round(3 + (y - 5) * 0.72);
          g.fillStyle = c1; g.fillRect(14 - hw, y, hw * 2, 1);
          g.fillStyle = c2; g.fillRect(14, y, hw, 1);
          if ((y & 1) === 0) { g.fillStyle = c3; g.fillRect(14 - hw, y, 1, 1); }
        }
        g.fillStyle = c3; g.fillRect(13, 4, 2, 2);
        g.fillStyle = '#241812'; g.fillRect(12, 13, 4, 8);
        g.fillStyle = '#f2c14e'; g.fillRect(13, 15, 1, 2);
        g.fillStyle = '#5a4630'; g.fillRect(2, 19, 24, 1);
        g.fillStyle = '#8a6238'; g.fillRect(4, 8, 1, 9); g.fillRect(23, 9, 1, 8);
      });
    }
    sancTent('sanc_tent_a', '#a8452c', '#c8623c', '#e2a36e');
    sancTent('sanc_tent_b', '#d8c49a', '#efe1bc', '#f7efd8');
    /* the north islet fire-pit ring: twelve stones round a coal bed */
    sancArt('sanc_firepit', 15, 11, 7, 10, function (g) {
      var ring = [[2, 4], [4, 2], [7, 1], [10, 2], [12, 4], [12, 7], [10, 9], [7, 10], [4, 9], [2, 7]];
      ring.forEach(function (p, i) {
        g.fillStyle = i % 2 ? '#b8ae94' : '#8e866f'; g.fillRect(p[0], p[1], 2, 2);
        g.fillStyle = '#e0d8c0'; g.fillRect(p[0], p[1], 1, 1);
      });
      g.fillStyle = '#3a2a1c'; g.fillRect(5, 4, 5, 4);
      g.fillStyle = '#8a3a24'; g.fillRect(6, 5, 3, 2);
      g.fillStyle = '#f2c14e'; g.fillRect(7, 5, 1, 1);
      g.fillStyle = '#c9bfa4'; g.fillRect(3, 5, 1, 1); g.fillRect(11, 6, 1, 1);
    });
    /* flag post on the T-head */
    sancArt('sanc_flag', 6, 15, 3, 14, function (g) {
      g.fillStyle = '#4a3a24'; g.fillRect(2, 0, 1, 15);
      g.fillStyle = '#f2ecd8'; g.fillRect(3, 1, 3, 2); g.fillRect(3, 3, 2, 2);
      g.fillStyle = '#2a1a10'; g.fillRect(5, 1, 1, 1);
    });
  }

  /* Sanctuary is laid out from the trace above: one transform, one silhouette set for terrain and art. */
  /* Sanctuary is compiled from its traced blueprint (worldMap.json -> F-7.blueprint,
     with SANCTUARYTRACE as the offline fallback). No geometry is written here. */
  function layoutSanctuaryV2(is) {
    var O = { x: is.parts[0].x, y: is.parts[0].y };
    var plan = window.IslandCompiler ? IslandCompiler.build('F-7', O, SANCTUARY) : null;
    if (!plan) return;
    sancBakeBuildings();
    is.sanctuary = true;
    is.traceO = { x: O.x, y: O.y }; is.traceK = plan.K;
    /* the painted map bundle is authored in the same picture space: anchor it here */
    is.rasterOrigin = { x: O.x, y: O.y }; is.rasterSlug = 'f7-sanctuary-outpost';
    is.parts = plan.parts;
    is.stackPoly = plan.stackPoly;
    is.lagoons = plan.lagoons;
    is.grassPolys = plan.grassPolys;
    is.cliffPolys = plan.cliffPolys;
    is.highlands = []; is.harbour = null;
    is.docks = plan.docks; is.dockPaths = plan.dockPaths; is.paths = plan.paths;
    is.carve = []; is.plaza = []; is.bridges = plan.bridges; is.caves = [];
    is.landmarks = plan.landmarks; is.sandbars = plan.sandbars; is.lava = []; is.ponds = [];
    is.scatter = {}; is.pathW = 14;
    plan.landmarks.forEach(function (lm) {
      if (lm.art && lm.block) markSolidWall(lm.x, lm.y, lm.block[0], lm.block[1]);
    });
    /* traced rock sprites and the pre-baked GBA terrain layer (dither bands, outlines, shadows) */
    IslandCompiler.bake(plan, is);
    plan.rocks.forEach(function (rk) {
      addProp(rk.id === 'sanc_stack_a' ? 'boulder' : rk.id, rk.sort.x, rk.sort.y, { art: rk.id, scale: plan.SP * plan.K, solidR: 7, region: 'shore' });
    });
    plan.palms.forEach(function (q) { addProp('palm', q.x, q.y, { scale: 1.6, region: 'shore' }); });
    plan.boulders.forEach(function (q) { addProp('boulder', q.x, q.y, { scale: 1.5, region: 'shore' }); });
    plan.props.forEach(function (p) { addProp(p.type, p.x, p.y, p.opts); });
    plan.treasure.forEach(function (q) { is.treasure.push([q[0], q[1]]); });
    plan.bottles.forEach(function (q) { is.bottles.push([q[0], q[1]]); });
    is.startPoint = { x: plan.start.x, y: plan.start.y }; is.sx = plan.start.x; is.sy = plan.start.y;
    is.harbour = { x: plan.start.x, y: plan.start.y, dir: Math.PI / 2 };
    is.moor = { x: plan.moor.x, y: plan.moor.y };
  }

  function layoutSeaDogV2(is) {
    var TR = K11TRACE, O = { x: is.parts[0].x, y: is.parts[0].y }, KK = TR.K;
    /* the raster map bundle is authored in the same picture space: anchor it here */
    is.rasterOrigin = O; is.rasterK = KK; is.rasterSlug = 'k11-sea-dog-tavern';
    function tx(ox, oy) { return { x: Math.round(O.x + (ox - TR.C[0]) * KK), y: Math.round(O.y + (oy - TR.C[1]) * KK) }; }
    function polyPart(pts, op, reef) {
      var w = pts.map(function (p) { var q = tx(p[0], p[1]); return [q.x, q.y]; });
      var x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12;
      w.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      return { op: op || 'add', x: cx, y: cy, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2, rot: 0, wob: 0, seed: 1, reef: reef || 250,
        poly: w.map(function (p) { return [p[0] - cx, p[1] - cy]; }), bx0: x0 - cx, bx1: x1 - cx, by0: y0 - cy, by1: y1 - cy };
    }
    is.parts = [polyPart(TR.main), polyPart(TR.west), polyPart(TR.south), polyPart(TR.se), polyPart(TR.needle), polyPart(TR.tunnel, 'sub')];
    var bw = tx(235, 725); is.parts.push(E(bw.x, bw.y, 16, 12, 0, 0.06, 7));
    is.grassPatches = []; is.highlands = []; is.sandbars = [];
    is.docks = []; is.dockPaths = []; is.bridges = []; is.paths = []; is.plaza = []; is.carve = []; is.landmarks = []; is.caves = [];
    /* timber walks, in picture pixels: [x0, y0, x1, y1, width] */
    function walk(pts, wd) {
      for (var i = 1; i < pts.length; i++) {
        var a = tx(pts[i - 1][0], pts[i - 1][1]), b = tx(pts[i][0], pts[i][1]);
        is.dockPaths.push([a.x, a.y, b.x, b.y, Math.round(wd * KK)]);
      }
    }
    function deck(ox0, oy0, ox1, oy1) { var a = tx(ox0, oy0), b = tx(ox1, oy1); is.docks.push({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }); }
    walk([[240, 1085], [585, 1085]], 52);                                  /* long west pier */
    walk([[595, 995], [595, 1162], [640, 1195], [800, 1200]], 56);          /* landing and the curving lower boardwalk */
    walk([[800, 1200], [985, 1105]], 58);                                   /* climb along the rock to the stair landing */
    walk([[1030, 1112], [1030, 993], [1030, 700]], 50);                     /* stairs up the rock to the tavern balcony */
    walk([[1082, 1112], [1200, 950], [1290, 800]], 42);                     /* rock path up to the sea-arch ledge */
    walk([[810, 1195], [810, 1392]], 56);                                   /* south walkway to the south islet */
    walk([[810, 1390], [700, 1418], [612, 1450]], 50);                      /* catwalk along the islet's north face */
    walk([[605, 1445], [605, 1640]], 50); walk([[400, 1525], [605, 1525]], 50);   /* south islet L-pier */
    walk([[285, 742], [468, 808]], 46); walk([[345, 778], [255, 880]], 46);       /* west islet T-pier (boat landing) */
    walk([[1790, 1326], [1962, 1326]], 46); walk([[1815, 1326], [1815, 1488]], 46); /* south-east islet T-pier */
    deck(558, 980, 636, 1036);                                              /* awning landing */
    deck(470, 1010, 560, 1062);                                             /* museum wing landing off the pier */
    deck(350, 1112, 540, 1262);                                             /* dry-dock slip under the pier */
    deck(958, 1080, 1082, 1144);                                            /* stair landing */
    deck(640, 1212, 762, 1292);                                             /* pet garden terrace */
    deck(410, 1428, 562, 1500);                                             /* driftwood camp on the south pier */
    is.pathW = 64; is.carveW = 64; is.dockW = 120;
    function lmk(o, ox, oy) { var q = tx(ox, oy); o.x = q.x; o.y = q.y; is.landmarks.push(o); return o; }
    var SS = TR.SP * KK;
    lmk({ type: 'tavern', talk: 'seadog', home: true, art: 'sd_hall', scale: SS, name: 'THE GLORIOUS SEA DOG TAVERN (K-11)' }, TR.hall[0], TR.hall[1]);
    lmk({ type: 'shipwright', shop: true, talk: 'shipwright', scale: 1, name: 'SHIPWRIGHT DRY-DOCK' }, 445, 1236);
    lmk({ type: 'tent', scale: 1, name: 'DRIFTWOOD BEACH CAMP' }, 450, 1458);
    lmk({ type: 'campfire', scale: 1 }, 525, 1478);
    lmk({ type: 'hut', scale: 1, name: 'CURIOSITIES MUSEUM WING' }, 515, 1040);
    lmk({ type: 'hut', scale: 1, name: 'PET MONUMENT GARDEN' }, 700, 1246);
    lmk({ type: 'pillar', scale: 1 }, 668, 1262);
    lmk({ type: 'pillar', scale: 1 }, 732, 1262);
    lmk({ type: 'tower', scale: 1, name: 'LOOKOUT SCAFFOLDING' }, 598, 990);
    lmk({ type: 'grogbarrel', scale: 1, name: 'CREW HOARD VAULT' }, 760, 1186);
    lmk({ type: 'cave', scale: 1, name: 'SPECTRAL GROTTO' }, 1062, 1104);
    /* the traced rock sprites, each drawn at the painting's own size */
    Object.keys(TR.sort).forEach(function (k) { var q = tx(TR.sort[k][0], TR.sort[k][1]); addProp(k, q.x, q.y, { art: k, scale: SS }); });
    var hb = tx(1062, 1112); addProp('hole', hb.x, hb.y + 8, { scale: 1.0 });
    /* cargo, posts and lamps where the painting has them */
    function prop(type, ox, oy, sc) { var q = tx(ox, oy); addProp(type, q.x, q.y, { scale: sc }); }
    prop('crate', 578, 1004, 1); prop('barrel', 616, 1010, 1); prop('crate', 512, 1060, 1); prop('crate', 546, 1056, 1);
    prop('crate', 735, 1172, 1); prop('lantern', 690, 1176, 1); prop('crate', 590, 1468, 1); prop('crate', 625, 1468, 1);
    prop('crate', 1880, 1300, 1); prop('crate', 1910, 1296, 1); prop('barrel', 1940, 1302, 1);
    prop('barrel', 260, 1072, 1); prop('lantern', 1000, 1100, 1); prop('lantern', 1062, 1004, 1);
    prop('boulder', 235, 728, 1);
    is.scatter = {};
    var st = tx(255, 1085);
    is.startPoint = { x: st.x, y: st.y }; is.sx = st.x; is.sy = st.y;
    var bt = tx(330, 1090); is.bottles = [[bt.x, bt.y]];
  }

  /* keep every Golden Sands doorway, porch and trail clear of scatter: nothing but the building itself stands near it */
  function clearGoldenClutter(is) {
    var near = (is.landmarks || []).filter(function (l) { return l.art || TOWN_FOOT[l.type]; });
    var kill = { palm: 1, fern: 1, bush: 1, hibiscus: 1, boulder: 1, rock: 1, driftwood: 1, coral: 1, barrel: 1, crate: 1 };
    for (var i = props.length - 1; i >= 0; i--) {
      var q = props[i]; if (!kill[q.type]) continue;
      for (var j = 0; j < near.length; j++) {
        var l = near[j], sc = l.scale || 1.5;
        if (Math.abs(q.x - l.x) < 95 * sc && q.y > l.y - 110 * sc && q.y < l.y + 70 * sc) { props.splice(i, 1); break; }
      }
    }
  }
  function goldenScale(is) { return (is.parts[3].x - is.parts[0].x) * 1.47; }

  function layoutTown(is) {
    is.carve = is.carve || []; is.plaza = is.plaza || []; is.paths = is.paths || [];
    var lms = is.landmarks || [];
    function find(t) { return lms.filter(function (l) { return l.type === t; })[0]; }
    var tv = find('tavern') || find('unicorn'), tn = find('tent'), sh = find('shipwright');
    if (!tv || !tn || !sh) return;
    function foot(t) { return (TOWN_FOOT[t] || 34) * TOWN_SCALE; }
    function boxOf(t) { var f2 = foot(t); return { w: Math.round(f2 * 0.9), h: Math.round(f2 * 0.52) }; }
    function halfH(t) { return Math.round(foot(t) * 0.26); }
    /* the doorway of every shop, and the open ground in front of it */
    function doorOf(l) { return doorPoint(l); }
    /* the town is laid out on the harbour axis: h points out to the pier, q runs across the bay */
    var hb = is.harbour;
    var cx0 = is.parts[0].x, cy0 = is.parts[0].y;
    if (!hb) {
      var d0 = is.docks && is.docks[0];
      var ax = cx0, ay = cy0;
      if (d0) { ax = Math.max(d0.x, Math.min(cx0, d0.x + d0.w)); ay = Math.max(d0.y, Math.min(cy0, d0.y + d0.h)); }
      hb = { dir: Math.atan2(ay - cy0, ax - cx0), x: ax, y: ay };
    }
    var hx = Math.cos(hb.dir), hy = Math.sin(hb.dir), qx = -hy, qy = hx;
    var RX = is.parts[0].rx || 200, RY = is.parts[0].ry || 180;
    var cx = cx0, cy = cy0;
    function at(fh, fp) { return { x: Math.round(cx + hx * RX * fh + qx * RX * fp), y: Math.round(cy + hy * RY * fh + qy * RY * fp) }; }

    var boxes = [];
    function addBox(x, y, w, h) { boxes.push({ x: x, y: y, w: w, h: h }); }
    /* axis-aligned gap to the nearest wall or doorway: negative means something overlaps */
    function clearance(x, y, w, h, skip) {
      var best = 1e9;
      for (var j = 0; j < boxes.length; j++) {
        var b = boxes[j];
        if (b === skip) continue;
        var d = Math.max(Math.abs(x - b.x) - (w + b.w) / 2, Math.abs(y - b.y) - (h + b.h) / 2);
        if (d < best) best = d;
      }
      return best;
    }
    function onLand(x, y, r) {
      var w = Math.max(24, Math.round(r * 0.66)), bb = Math.round(r * 0.34);
      var pts = [[0, 0], [-w, 0], [w, 0], [0, bb], [0, -Math.round(r * 0.52)]];
      for (var i = 0; i < pts.length; i++) {
        var t = evalIslandTile(is, x + pts[i][0], y + pts[i][1]);
        if (!WALKABLE[t] || t === T.SHALLOW || t === T.SANDBAR) return false;
      }
      return true;
    }
    /* reserve a building: its walls, and the 2.5 tiles of path in front of its door */
    function book(l) {
      var b = boxOf(l.type), d = doorOf(l);
      addBox(l.x, l.y - halfH(l.type), b.w, b.h);
      addBox(d.x, d.y + 26 * TOWN_SCALE, 44 * TOWN_SCALE, 42 * TOWN_SCALE);
    }

    /* 1. the three hand-placed anchors are spread first, so the filler buildings have room between them */
    var trio = [tv, tn, sh];
    for (var pass = 0; pass < 8; pass++) {
      for (var i = 0; i < trio.length; i++) for (var j = i + 1; j < trio.length; j++) {
        var a = trio[i], b = trio[j];
        var dx = b.x - a.x, dy = (b.y - a.y) * 1.1, dd = Math.hypot(dx, dy);
        var need = Math.round(foot(a.type) * 0.94) + Math.round(foot(b.type) * 0.94) + TOWN_GAP * TOWN_SCALE;
        if (dd < 1 || dd >= need) continue;
        var ux = dx / dd, uy = dy / dd, push = Math.ceil((need - dd) / 2) + 1;
        b.x = Math.round(b.x + ux * push); b.y = Math.round(b.y + uy * push);
        a.x = Math.round(a.x - ux * push); a.y = Math.round(a.y - uy * push);
      }
    }
    lms.forEach(function (l) { if (TOWN_FOOT[l.type]) book(l); });

    /* 2. a new building needs walkable ground and a full open path on every side */
    function put(type, town, name, target) {
      var f2 = foot(type), body = boxOf(type), landR = Math.round(f2 * 0.66);
      var pick = null, best = null, bestScore = -1e9;
      for (var ring = 0; ring < 14 && !pick; ring++) {
        for (var a = 0; a < 20 && !pick; a++) {
          var ang = a * Math.PI / 16 + ring * 0.39, rr = 22 + ring * 20 * TOWN_SCALE;
          var x = Math.round(target.x + Math.cos(ang) * rr), y = Math.round(target.y + Math.sin(ang) * rr * 0.84);
          if (x < 40 || y < 40 || x > SIZE - 40 || y > SIZE - 40) continue;
          var cl = clearance(x, y - halfH(type), body.w, body.h);
          if (cl > bestScore) { bestScore = cl; best = { x: x, y: y }; }
          if (cl >= TOWN_GAP * TOWN_SCALE * 0.75) pick = { x: x, y: y };
        }
      }
      if (!pick) pick = best || { x: Math.round(target.x), y: Math.round(target.y) };
      var lm = { type: type, x: pick.x, y: pick.y, solid: true, name: name, town: town };
      lms.push(lm); book(lm);
      return lm;
    }
    /* harbour pier district: the shipwright keeps the pier head (hand-placed), the trade booth the dock base */
    put('tent_trade', 'guild:merchant', 'TRADE SYNDICATE', at(0.34, -0.44));
    /* town square: forge, tailors and the outfitter round the cobbles, each with a walk between */
    put('weaponsmith', 'weapons', 'WEAPONSMITH', at(-0.04, 0.48));
    var ow = put('outfitter', 'outfitter', 'EQUIPMENT OUTFITTER', at(-0.32, 0.18));
    var owBox = boxes[boxes.length - 2];            /* the outfitter's own walls: the loft may stand over them */
    /* the Emporium rides a timber loft above the outfitter: pick the offset that leaves the stair foot reachable */
    function walkAt(x, y) {
      var t = evalIslandTile(is, x, y);
      return WALKABLE[t] && t !== T.SHALLOW && t !== T.SANDBAR;
    }
    function nearWalk(x, y, maxR) {
      for (var rr = 0; rr <= maxR; rr += 8) for (var aa = 0; aa < 16; aa++) {
        var an = aa * Math.PI / 8, px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr;
        if (walkAt(px, py)) return { x: px, y: py };
      }
      return { x: x, y: y };
    }
    var emBest = null, emScore = -1e9;
    var loftW = boxOf('emporium').w, loftH = boxOf('emporium').h;
    [[30, -44], [0, -56], [64, -40], [88, -30], [104, -24], [30, -74], [72, -60], [0, -86],
      [44, -88], [16, -96], [76, -78], [0, -108], [120, -40]].forEach(function (c) {
      var ex = ow.x + c[0], ey = ow.y + c[1];
      /* the stair foot must stand on open ground, clear of the outfitter it stands over */
      var stair = clearance(ex + 88, ey + 27, 30, 30, owBox);
      var doorOK = walkAt(ex + 88, ey + 27) && stair >= 26;
      /* score on the real walls only: the door fans below are paths, not walls, and they flatten every gap */
      var wallGap = clearance(ex, ey - halfH('emporium'), loftW, loftH, owBox);
      lms.forEach(function (l0) {
        if (!TOWN_FOOT[l0.type] || l0 === ow || l0 === emBest) return;
        var b0 = boxOf(l0.type);
        var d0 = Math.max(Math.abs(ex - l0.x) - (loftW + b0.w) / 2,
          Math.abs((ey - halfH('emporium')) - (l0.y - halfH(l0.type))) - (loftH + b0.h) / 2);
        if (d0 < wallGap) wallGap = d0;
      });
      var gap = Math.min(wallGap, clearance(ex + 88, ey + 53, 44, 42));
      var sc = Math.min(gap, 60) * 4 + (doorOK ? 120 : -120) - Math.abs(c[0]) * 0.05;
      if (sc > emScore) { emScore = sc; emBest = { x: ex, y: ey, doorOK: doorOK }; }
    });
    var em = { type: 'emporium', x: emBest.x, y: emBest.y, name: 'THE EMPORIUM', town: 'emporium' };
    /* the stair foot must be standable: step the loft until it is, but never far off the outfitter */
    for (var st = 0; st < 6; st++) {
      if (walkAt(em.x + 88, em.y + 27) && walkAt(em.x + 88, em.y + 35) && walkAt(em.x + 88, em.y + 43)) break;
      var sf = nearWalk(em.x + 88, em.y + 27, 80);
      var sx2 = Math.round(sf.x - (em.x + 88)), sy2 = Math.round(sf.y - (em.y + 27));
      if (!sx2 && !sy2) break;
      if (Math.abs(sx2) > 56) sx2 = 56 * (sx2 < 0 ? -1 : 1);
      if (Math.abs(sy2) > 56) sy2 = 56 * (sy2 < 0 ? -1 : 1);
      em.x += sx2; em.y += sy2;
    }
    lms.push(em); book(em);
    put('clothier', 'clothier', 'GENERAL CLOTHING', at(-0.34, -0.30));
    /* guild row on the rise above the bay */
    put('tent_treasure', 'guild:hoarders', 'TREASURE GUILD', at(-0.40, 0.32));
    put('tent_skull', 'guild:souls', 'SKULL ORDER', at(-0.06, 0.56));

    /* 3. final pass: part any two walls that still sit closer than a full open path, and give every
       doorway walkable ground to open onto; the two repairs take turns */
    var ground = lms.filter(function (l) { return TOWN_FOOT[l.type] && l.type !== 'emporium'; });
    /* the loft overhangs nothing: step it sideways off any neighbour it leans over, never back onto one */
    for (var ls2 = 0; ls2 < 12; ls2++) {
      var nearGap = 1e9;
      function gapAt(ex, ey) {
        var m = 1e9;
        ground.forEach(function (l) {
          var b = boxOf(l.type);
          var g2 = Math.max(Math.abs(ex - l.x) - (loftW + b.w) / 2,
            Math.abs((ey - halfH('emporium')) - (l.y - halfH(l.type))) - (loftH + b.h) / 2);
          if (g2 < m) m = g2;
        });
        return m;
      }
      nearGap = gapAt(em.x, em.y);
      if (nearGap >= 24) break;
      var dirX = em.x >= ow.x ? 20 : -20;
      if (gapAt(em.x + dirX, em.y) > nearGap) em.x += dirX;
      else if (gapAt(em.x, em.y - 20) > nearGap) em.y -= 20;
      else break;
    }
    /* a building may not step onto another building's wall or into another building's doorway */
    function wallFree(mover, nx, ny) {
      var bm = boxOf(mover.type), my = ny - halfH(mover.type);
      for (var q = 0; q < ground.length; q++) {
        var o2 = ground[q];
        if (o2 === mover) continue;
        var bo = boxOf(o2.type);
        /* the tile grid rounds every wall out to 16px, so keep a tile of slack */
        if (Math.abs(nx - o2.x) < (bm.w + bo.w) / 2 + 4 && Math.abs(my - (o2.y - halfH(o2.type))) < (bm.h + bo.h) / 2 + 8) return false;
      }
      return true;
    }
    function doorFree(mover, nx, ny) {
      var bm = boxOf(mover.type), my = ny - halfH(mover.type);
      for (var q = 0; q < ground.length; q++) {
        var o2 = ground[q];
        if (o2 === mover) continue;
        var d2 = doorOf(o2);
        if (Math.abs(nx - d2.x) < bm.w / 2 + 23 && Math.abs(my - (d2.y + 26)) < bm.h / 2 + 22) return false;
      }
      return true;
    }
    function fits(mover, nx, ny) {
      return onLand(nx, ny, Math.round(foot(mover.type) * 0.6)) && wallFree(mover, nx, ny) && doorFree(mover, nx, ny);
    }
    function repair() {

    for (var it = 0; it < 24; it++) {
      var moved = false;
      for (var i2 = 0; i2 < ground.length; i2++) for (var j2 = i2 + 1; j2 < ground.length; j2++) {
        var A = ground[i2], B = ground[j2], ba = boxOf(A.type), bb2 = boxOf(B.type);
        var ay = A.y - halfH(A.type), by = B.y - halfH(B.type);
        var ddx = B.x - A.x, ddy = by - ay;
        var needX = (ba.w + bb2.w) / 2 + TOWN_GAP, needY = (ba.h + bb2.h) / 2 + TOWN_GAP;
        if (Math.abs(ddx) >= needX || Math.abs(ddy) >= needY) continue;
        var ox = needX - Math.abs(ddx), oy = needY - Math.abs(ddy), sx = ddx < 0 ? -1 : 1, sy = ddy < 0 ? -1 : 1;
        var pairs = ox <= oy
          ? [[B, sx * (ox / 2 + 1), 0], [A, -sx * (ox / 2 + 1), 0]]
          : [[B, 0, sy * (oy / 2 + 1)], [A, 0, -sy * (oy / 2 + 1)]];
        for (var pk = 0; pk < pairs.length; pk++) {
          var o = pairs[pk], tx = Math.round(o[0].x + o[1]), ty = Math.round(o[0].y + o[2]);
          /* walls come first: if a doorway-free spot is not available, still part the walls */
          if (!fits(o[0], tx, ty) && !(onLand(tx, ty, Math.round(foot(o[0].type) * 0.6)) && wallFree(o[0], tx, ty))) continue;
          o[0].x = tx; o[0].y = ty; moved = true;
          break;
        }
      }
      if (!moved) break;
    }
    /* barrels, crates and lanterns step out of every doorway */
    lms.forEach(function (l) {
      if (TOWN_FOOT[l.type]) return;
      var blocked = false;
      ground.forEach(function (g) {
        var d = doorOf(g);
        if (Math.abs(l.x - d.x) < 42 && Math.abs(l.y - (d.y + 26)) < 42) blocked = true;
      });
      var dp0 = doorPoint(em);
      if (Math.abs(l.x - dp0.x) < 42 && Math.abs(l.y - (dp0.y + 26)) < 42) blocked = true;
      if (!blocked) return;
      var ang = Math.atan2(l.y - cy, l.x - cx);
      l.x = Math.round(l.x + Math.cos(ang) * 48); l.y = Math.round(l.y + Math.sin(ang) * 48);
      var w = nearWalk(l.x, l.y, 70); l.x = Math.round(w.x); l.y = Math.round(w.y);
    });
    /* every doorway opens onto walkable ground: hop a building clear of the rock until it does */
    ground.forEach(function (l) {
      for (var t2 = 0; t2 < 6; t2++) {
        var d = doorOf(l);
        if (walkAt(d.x, d.y + 8) && walkAt(d.x, d.y + 24)) break;
        var p = nearWalk(d.x, d.y + 16, 90);
        var nx = Math.round(l.x + (p.x - d.x)), ny = Math.round(l.y + (p.y - d.y));
        if (nx === l.x && ny === l.y) ny = l.y - 20;
        if (!fits(l, nx, ny)) {
          /* straight back from the square, then the other way: the doorway needs open ground */
          var alt = [[0, -24], [24, 0], [-24, 0], [0, 24]];
          var movedOK = false;
          for (var q2 = 0; q2 < alt.length && !movedOK; q2++) {
            if (fits(l, l.x + alt[q2][0], l.y + alt[q2][1])) { nx = l.x + alt[q2][0]; ny = l.y + alt[q2][1]; movedOK = true; }
          }
          if (!movedOK) break;
        }
        l.x = nx; l.y = ny;
      }
    });
    }
    for (var round = 0; round < 3; round++) repair();
    /* a doorway may never open into a wall: step the neighbour off it, then settle the pairs again */
    for (var t4 = 0; t4 < 30; t4++) {
      var shifted = false;
      ground.forEach(function (l) {
        var d = doorOf(l);
        ground.forEach(function (o) {
          if (o === l) return;
          var b = boxOf(o.type);
          var g3 = Math.max(Math.abs(d.x - o.x) - b.w / 2, Math.abs((d.y + 26) - (o.y - halfH(o.type))) - b.h / 2);
          if (g3 >= 42) return;
          var ux = o.x - d.x, uy = (o.y - halfH(o.type)) - (d.y + 26);
          var dd = Math.hypot(ux, uy) || 1, step = 16;
          for (var k = 0; k < 4; k++) {
            var nx2 = Math.round(o.x + (ux / dd) * step), ny2 = Math.round(o.y + (uy / dd) * step);
            if (fits(o, nx2, ny2)) { o.x = nx2; o.y = ny2; shifted = true; break; }
            step += 16;
          }
        });
      });
      if (!shifted) break;
    }
    repair();

    /* 4. the grog barrel stands on the plaza clear of the tavern porch, never in a doorway:
       step out over the ring until it has a full open path to every wall, nearest spot first */
    boxes.length = 0;
    ground.forEach(function (l) { book(l); });
    var bScore = -1e9, bPick = null, bFull = null;
    for (var brr = 92; brr <= 168 && !bFull; brr += 8) {
      for (var bi = 0; bi < 16; bi++) {
        var bang = bi * Math.PI / 8 + 0.21;
        var bx2 = Math.round(tv.x + Math.cos(bang) * brr), by2 = Math.round(tv.y + Math.sin(bang) * brr * 0.86);
        if (!walkAt(bx2, by2)) continue;
        var bsc = clearance(bx2, by2 - 6, 30, 22);
        if (bsc >= 52) { bFull = { x: bx2, y: by2 }; break; }
        if (bsc > bScore) { bScore = bsc; bPick = { x: bx2, y: by2 }; }
      }
    }
    bPick = bFull || bPick;
    if (!bPick) bPick = { x: tv.x + 60, y: tv.y + 40 };
    if (!walkAt(bPick.x, bPick.y)) { var bp = nearWalk(bPick.x, bPick.y, 110); bPick = { x: bp.x, y: bp.y }; }
    lms.push({ type: 'grogbarrel', x: Math.round(bPick.x), y: Math.round(bPick.y), name: 'GROG BARREL', town: 'grog' });

    /* 4b. clearance polish: the loft and the barrel carry no building box, so sweep them last.
       Neither may come nearer than 44px to a wall, a doorway, the other one, or itself a doorway */
    var bg = lms[lms.length - 1];
    function gapTo(sx, sy, w, h, list) {
      var m = 1e9;
      for (var q3 = 0; q3 < list.length; q3++) {
        var b = list[q3];
        var dd = Math.max(Math.abs(sx - b.x) - (w + b.w) / 2, Math.abs(sy - b.y) - (h + b.h) / 2);
        if (dd < m) m = dd;
      }
      return m;
    }
    /* the loft stands over its own outfitter by design, so that one wall is not in its list */
    var wallAll = [], wallNoOut = [], fans = [];
    function bookSweep() {
      wallAll.length = 0; wallNoOut.length = 0; fans.length = 0;
      ground.forEach(function (l) {
        var b = boxOf(l.type), d = doorOf(l);
        var wb = { x: l.x, y: l.y - halfH(l.type), w: b.w, h: b.h };
        wallAll.push(wb);
        if (l !== ow) wallNoOut.push(wb);
        fans.push({ x: d.x, y: d.y + 26, w: 44, h: 42 });
      });
    }
    bookSweep();
    /* markSolidWall() runs after the layout, so a doorway must clear the blocked tile band of every wall
       right now: the same 44px band, across the same width, and never the tile under its own door */
    function tileBlocked(px, py) {
      var tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      for (var q5 = 0; q5 < ground.length; q5++) {
        var l5 = ground[q5], bw5 = boxOf(l5.type).w;
        var tx0 = Math.floor((l5.x - bw5 / 2) / TILE), tx1 = Math.floor((l5.x + bw5 / 2) / TILE);
        var ty0 = Math.floor((l5.y - 44) / TILE), ty1 = Math.ceil(l5.y / TILE) - 1;
        if (tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1) return true;
      }
      return false;
    }
    function loftDoorOK(lx2, ly2) {
      var dx5 = lx2 + 88;
      return walkAt(dx5, ly2 + 27) && walkAt(dx5, ly2 + 35) && walkAt(dx5, ly2 + 43)
        && !tileBlocked(dx5, ly2 + 27) && !tileBlocked(dx5, ly2 + 43);
    }
    function loftClear(lx2, ly2) {
      /* the loft walls and the landing in front of its door both need a full open path */
      return Math.min(gapTo(lx2, ly2 - halfH('emporium'), loftW, loftH, wallNoOut),
        gapTo(lx2 + 88, ly2 + 53, 44, 42, wallNoOut));
    }
    /* the loft lifts out of the forge's eaves and the tavern's gable, and a neighbour that still
       snuggles up to it steps back: three rounds settle every harbour */
    var emHome = { x: em.x, y: em.y }, loftB = { x: em.x, y: em.y - halfH('emporium'), w: loftW, h: loftH };
    var OFFS = [];
    for (var oy3 = -200; oy3 <= 60; oy3 += 8) {
      for (var ox3 = -160; ox3 <= 160; ox3 += 8) OFFS.push([ox3, oy3]);
    }
    OFFS.sort(function (a, b) { return Math.hypot(a[0], a[1] * 1.3) - Math.hypot(b[0], b[1] * 1.3); });
    for (var lt = 0; lt < 3; lt++) {
      if (loftClear(em.x, em.y) >= 44 && loftDoorOK(em.x, em.y)) break;
      /* 1. the loft takes the nearest berth that clears the whole town and keeps its stair reachable */
      var lgBest = loftClear(em.x, em.y), lgFound = null, lgFallback = null, doorNow = loftDoorOK(em.x, em.y);
      for (var oi = 0; oi < OFFS.length && !lgFound; oi++) {
        var o3 = OFFS[oi];
        var nx3 = emHome.x + o3[0], ny3 = emHome.y + o3[1];
        if (!loftDoorOK(nx3, ny3)) continue;              /* the stair foot and the doorway stay reachable */
        var g6 = loftClear(nx3, ny3);
        if (g6 >= 44) { lgFound = { x: nx3, y: ny3 }; break; }
        /* a blocked doorway outranks a tight wall gap: take a berth that opens the door */
        if (!doorNow && g6 > lgBest + 4) { lgBest = g6; lgFallback = { x: nx3, y: ny3 }; }
      }
      if (lgFound) em.x = lgFound.x, em.y = lgFound.y;
      else if (lgFallback) em.x = lgFallback.x, em.y = lgFallback.y;
      loftB = { x: em.x, y: em.y - halfH('emporium'), w: loftW, h: loftH };
      if (loftClear(em.x, em.y) >= 44 && loftDoorOK(em.x, em.y)) break;
      /* 2. the neighbour it leans on steps back, with its own open path kept on every side */
      for (var gi = 0; gi < ground.length; gi++) {
        var l = ground[gi];
        if (l === ow) continue;
        var b = boxOf(l.type);
        var lb = { x: l.x, y: l.y - halfH(l.type), w: b.w, h: b.h };
        if (gapTo(lb.x, lb.y, lb.w, lb.h, [loftB]) >= 44) continue;
        var away = Math.atan2(lb.y - loftB.y, lb.x - loftB.x), pulled = false;
        for (var ring8 = 0; ring8 < 4 && !pulled; ring8++) {
          for (var an8 = 0; an8 < 8 && !pulled; an8++) {
            var a8 = away + [0, 1, -1, 2, -2, 3, -3, 4][an8] * Math.PI / 4;
            var nx8 = Math.round(l.x + Math.cos(a8) * (20 + ring8 * 20));
            var ny8 = Math.round(l.y + Math.sin(a8) * (20 + ring8 * 20));
            if (!fits(l, nx8, ny8)) continue;
            var okAll = true;
            for (var gj = 0; gj < ground.length && okAll; gj++) {
              if (gj === gi) continue;
              if (gapTo(nx8, ny8 - halfH(l.type), b.w, b.h, [wallAll[gj]]) < 44) okAll = false;
            }
            if (gapTo(nx8, ny8 - halfH(l.type), b.w, b.h, [loftB]) < 44) okAll = false;
            if (!okAll) continue;
            l.x = nx8; l.y = ny8; pulled = true;
          }
        }
      }
      bookSweep();
    }
    /* the barrel rolls out of every doorway, the tavern porch and the loft stair until it clears 44px */
    function barrelClear(bx4, by4) {
      return Math.min(gapTo(bx4, by4 - 6, 30, 22, wallAll.concat([loftB])),
        gapTo(bx4, by4 - 6, 30, 22, fans));
    }
    if (barrelClear(bg.x, bg.y) < 52) {
      var bgBest2 = barrelClear(bg.x, bg.y), bgFound = null, bgPick = null;
      for (var br3 = 56; br3 <= 224 && !bgFound; br3 += 10) {
        for (var ba3 = 0; ba3 < 24 && !bgFound; ba3++) {
          var an3 = ba3 * Math.PI / 12 + 0.13;
          var bxx = Math.round(tv.x + Math.cos(an3) * br3), byy = Math.round(tv.y + Math.sin(an3) * br3);
          if (!walkAt(bxx, byy)) continue;
          var g7 = barrelClear(bxx, byy);
          if (g7 >= 52) { bgFound = { x: bxx, y: byy }; break; }
          if (g7 > bgBest2 + 0.5) { bgBest2 = g7; bgPick = { x: bxx, y: byy }; }
        }
      }
      bgPick = bgFound || bgPick;
      if (bgPick) { bg.x = bgPick.x; bg.y = bgPick.y; }
    }

    /* 5. cobbles on the square, worn tracks from it to every doorway and down to the quay */
    function front(l) { var d = doorOf(l); return [d.x, d.y + 14]; }
    var plaza = at(0.02, 0.08);
    is.plaza.push([Math.round(plaza.x), Math.round(plaza.y), 180]);
    is.carveW = 36;
    lms.forEach(function (l) {
      if (!TOWN_FOOT[l.type]) return;
      var f2 = front(l);
      is.carve.push([plaza.x, plaza.y, f2[0], f2[1]]);     /* 72px of open promenade to every door */
    });
    /* the main boardwalk: square to harbour to pier head, 72px of clear walk all the way */
    is.carve.push([plaza.x, plaza.y, hb.x, hb.y]);
    if (is.docks && is.docks[0]) {
      var dk0 = is.docks[0];
      is.carve.push([hb.x, hb.y, dk0.x + dk0.w / 2, dk0.y + dk0.h / 2]);
    }
  }

  var FROST_BLD = ['tavern', 'tent', 'shipwright', 'weaponsmith', 'outfitter', 'emporium', 'clothier', 'tent_treasure', 'tent_skull', 'tent_trade', 'grogbarrel', 'hut', 'keep', 'tower'];
  /* a prop that landed in the sea (odd silhouettes) hops to the nearest dry ground */
  function dry(o, gx, gy) {
    var t = tileAtWorld(o[gx], o[gy]);
    if (t === T.DEEP || t === T.SHALLOW || t === T.SANDBAR) { var p = findWalkable(o[gx], o[gy], 420); o[gx] = p.x; o[gy] = p.y; }
  }
  function placeLandmarks() {
    islands.forEach(function (is) {
      (is.landmarks || []).forEach(function (lm) {
        dry(lm, 'x', 'y');
        var tscale = lm.scale || (TOWN_FOOT[lm.type] ? 2.5 : 1);
        var entry = { island: is.id, type: lm.type, x: lm.x, y: lm.y, name: lm.name || '', rot: lm.rot || 0, region: is.region, scale: tscale };
        landmarks.push(entry);
        if (lm.door) entry.door = lm.door;
        if (lm.talk) entry.npc = lm.talk;
        if (lm.sell) entry.sell = true;
        if (lm.shop) entry.shop = true;
        var lp = addProp(lm.type, lm.x, lm.y, { name: lm.name, region: is.region, art: lm.art, scale: tscale });
        if (lm.art) lp.art2 = null;
        if (is.region === 'frost' && window.Frost && FROST_BLD.indexOf(lm.type) >= 0) {      /* snow-capped roofs + icicles */
          var sa = Frost.snow(lp.art); if (sa) lp.art = sa;
          if (lp.art2) { var sb = Frost.snow(lp.art2.replace(/_snow$/, '')); if (sb) lp.art2 = sb; }
        }
        /* push art-specific footprint for big buildings */
        if (lm.town) entry.town = lm.town;
                  if (['tavern', 'unicorn', 'tent', 'shipwright', 'hut', 'keep'].concat(['weaponsmith', 'outfitter', 'emporium', 'clothier', 'tent_treasure', 'tent_skull', 'tent_trade']).indexOf(lm.type) >= 0 && lm.type !== 'emporium' && !lm.art) {
          /* only the solid walls block: narrower than the roof and one tile shallower, so awnings,
             porches and roof overhangs are walk-under space instead of invisible air walls */
          var fw = TOWN_FOOT[lm.type] ? Math.round(TOWN_FOOT[lm.type] * 0.76) : lm.type === 'keep' ? 34 : lm.type === 'hut' ? 20 : lm.type === 'shipwright' ? 84 : 66;
          if (TOWN_FOOT[lm.type]) markSolidWall(lm.x, lm.y, fw * tscale, 30 * tscale);
          else markSolid(lm.x, lm.y - 14, fw, 40);
        }
        if (lm.talk) {
          addNPC(lm.talk, lm.x - 16 * tscale, lm.y + 16 * tscale);
          interacts.push({ kind: 'talk', npc: lm.talk, x: lm.x, y: lm.y + 22 * tscale, r: 46 * tscale, island: is.id, name: interactName(lm) });
        }
        if (lm.sell) interacts.push({ kind: 'sell', x: lm.x, y: lm.y + 30 * tscale, r: 64 * tscale, island: is.id, name: 'GOLD HOARDER' });
        if (lm.shop) interacts.push({ kind: 'shop', x: lm.x, y: lm.y + 30 * tscale, r: 58 * tscale, island: is.id, name: 'SHIPWRIGHT' });
        /* every trading outpost keeps a voyage table beside the hoarder */
        if (lm.sell) interacts.push({ kind: 'voyage', x: lm.x - 30 * tscale, y: lm.y + 26 * tscale, r: 46 * tscale, island: is.id, name: 'VOYAGE TABLE' });
        /* Gold Hoarder and Hunter's Call each hand out one map per island */
        if (lm.sell) interacts.push({ kind: 'mapgift', x: lm.x + 6 * tscale, y: lm.y + 26 * tscale, r: 40 * tscale, island: is.id, name: 'STACK OF MAPS' });
        if (lm.gift) interacts.push({ kind: 'mapgift', x: lm.x, y: lm.y + 24 * tscale, r: 46 * tscale, island: is.id, name: "HUNTER'S CALL" });
        if (lm.vault) interacts.push({ kind: 'vault', x: lm.x, y: lm.y + 26 * tscale, r: 58 * tscale, island: is.id, name: 'FORT VAULT' });
        if (lm.home) interacts.push({ kind: 'rest', x: lm.x, y: lm.y + 30 * tscale, r: 58 * tscale, island: is.id, name: 'THE GLORIOUS SEA DOG TAVERN (K-11)' });
      });
    });
  }

  function placeBottles() {
    islands.forEach(function (is) {
      (is.bottles || []).forEach(function (b, i) {
        dry(b, 0, 1);
        addProp('bottle', b[0], b[1]);
        interacts.push({ kind: 'bottle', x: b[0], y: b[1], r: 26, island: is.id, name: 'MESSAGE IN A BOTTLE', id: is.id + '_b' + i });
      });
    });
  }

  function findWalkable(wx, wy, maxR) {
    for (var r = 0; r <= (maxR || 128); r += 8) {
      for (var a = 0; a < 16; a++) {
        var ang = a * Math.PI / 8;
        var x = wx + Math.cos(ang) * r, y = wy + Math.sin(ang) * r;
        if (isWalkable(x, y) && tileAtWorld(x, y) !== T.LAVA) return { x: x, y: y };
      }
    }
    return { x: wx, y: wy };
  }

  /* K-11 stands in a reef of unwadeable shallows: on foot the only ground there is timber */
  var K11BOX = null;
  function reefLocked(wx, wy) { return !!K11BOX && wx >= K11BOX.x0 && wx <= K11BOX.x1 && wy >= K11BOX.y0 && wy <= K11BOX.y1; }
  function isWalkable(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= SIZE || wy >= SIZE) return false;
    var t = tileAtWorld(wx, wy);
    /* a raster map authors walkability from its own image-pixel polygons */
    if (window.RasterIsland) {
      var rb = RasterIsland.blocks(wx, wy, false);
      if (rb === true) return false;
      /* the map's own walk polys are the truth on a raster island */
      if (rb === false) return true;
    }
    if (!WALKABLE[t]) return false;
    if (t === T.SHALLOW && reefLocked(wx, wy)) return false;
    if (solidAtWorld(wx, wy) & 1) return false;
    return true;
  }

  /* Ocean currents: a smooth, deterministic flow field, so the same water always runs the
     same way. {a: heading in radians, m: strength 0..1}. Cheap enough to sample per frame. */
  function currentAt(wx, wy) {
    var a = Math.sin(wx * 0.0016 + 1.7) * 1.5 + Math.cos(wy * 0.0013 - 0.6) * 1.5;
    var m = Math.sin(wx * 0.0009 + wy * 0.0011) * 0.5 + 0.5;
    return { a: a, m: m };
  }

  function blocked(wx, wy, isShip) {
    if (wx < 4 || wy < 4 || wx >= SIZE - 4 || wy >= SIZE - 4) return true;
    if (window.RasterIsland) {
      var rb = RasterIsland.blocks(wx, wy, !!isShip);
      if (rb === true) return true;
      if (rb === false) return false;
    }
    var t = tileAtWorld(wx, wy), sol = solidAtWorld(wx, wy);
    if (t === T.CLIFF) return true;
    if (isShip) {
      if (t !== T.DEEP && t !== T.SHALLOW) return true;
      if (t === T.SHALLOW && sol & 1) return true;
    } else {
      if (!WALKABLE[t]) return true;
      if (t === T.SHALLOW && reefLocked(wx, wy)) return true;
      if (sol & 1) return true;
    }
    return false;
  }

  function surf(wx, wy) {
    var t = tileAtWorld(wx, wy);
    if (t === T.SAND || t === T.PATH) return 'sand';
    if (t === T.GRASS || t === T.HIGH) return 'grass';
    if (t === T.DOCK || t === T.BRIDGE || t === T.RAMP) return 'wood';
    if (t === T.STONE || t === T.CLIFF || t === T.LIMESTONE || t === T.LAVA) return 'stone';
    if (t === T.SHALLOW || t === T.SANDBAR) return 'water';
    return 'wood';
  }

  function buildShores() {
    shore = [];
    for (var ty = 0; ty < N; ty++) {
      for (var tx = 0; tx < N; tx++) {
        var t = terrain[idx(tx, ty)];
        if (!WALKABLE[t] || t === T.SHALLOW || t === T.SANDBAR) continue;
        var near = false;
        for (var d = 0; d < 4; d++) {
          var nx = tx + [0, 1, 0, -1][d], ny = ty + [-1, 0, 1, 0][d];
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          var nt = terrain[idx(nx, ny)];
          if (nt === T.SHALLOW || nt === T.DEEP) { near = true; break; }
        }
        if (!near) continue;
        var pt = { x: tx * TILE + 8, y: ty * TILE + 8, dock: t === T.DOCK };
        shore.push(pt);
        var key = Math.floor(pt.x / 256) + ',' + Math.floor(pt.y / 256);
        (shoreBuckets[key] = shoreBuckets[key] || []).push(pt);
      }
    }
  }

  function nearestShore(x, y, maxD) {
    maxD = maxD || 90;
    var best = null, bd = maxD * maxD;
    for (var r = 0; r <= maxD; r += 8) {
      for (var a = 0; a < 20; a++) {
        var ang = a / 20 * Math.PI * 2;
        var px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (!isWalkable(px, py)) continue;
        var t = tileAtWorld(px, py);
        if (t === T.SHALLOW || t === T.SANDBAR) continue;
        var wet = false;
        for (var d = 0; d < 4; d++) {
          var nx = px + [0, 16, 0, -16][d], ny = py + [-16, 0, 16, 0][d];
          var nt = tileAtWorld(nx, ny);
          if (nt === T.SHALLOW || nt === T.DEEP) { wet = true; break; }
        }
        if (!wet) continue;
        var dd = r * r;
        if (dd < bd) { bd = dd; best = { x: px, y: py, dock: t === T.DOCK }; }
      }
      if (best) break;
    }
    return best;
  }

  function nearestLand(x, y, maxD) {
    maxD = maxD || 96;
    var best = null, bd = maxD * maxD;
    for (var r = 0; r <= maxD; r += 8) {
      for (var a = 0; a < 24; a++) {
        var ang = a / 24 * Math.PI * 2;
        var px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
        if (!isWalkable(px, py)) continue;
        var t = tileAtWorld(px, py);
        if (t === T.SHALLOW || t === T.SANDBAR) continue;
        var dd = r * r;
        if (dd < bd) { bd = dd; best = { x: px, y: py }; }
      }
      if (best) break;
    }
    return best;
  }

  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function bakeChart() {
    var c = document.createElement('canvas');
    c.width = 550; c.height = 550;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    var img = g.createImageData(550, 550);
    var d = img.data;
    /* the chart is painted in the four biome palettes so its quadrants read at a glance */
    var REG_COL = [
      { sea: [38, 156, 208], shall: [107, 213, 232], sand: [255, 235, 176], grass: [154, 214, 88], high: [124, 192, 63], rock: [214, 205, 190], stone: [206, 212, 218], wood: [166, 116, 72], cave: [58, 58, 66], lava: [232, 93, 4] },
      { sea: [24, 78, 119], shall: [52, 140, 146], sand: [224, 159, 62], grass: [45, 106, 79], high: [36, 92, 67], rock: [95, 117, 104], stone: [124, 143, 131], wood: [160, 110, 70], cave: [36, 40, 51], lava: [232, 93, 4] },
      { sea: [43, 58, 74], shall: [61, 90, 91], sand: [138, 129, 124], grass: [74, 78, 54], high: [63, 68, 48], rock: [58, 63, 69], stone: [73, 80, 87], wood: [139, 90, 43], cave: [36, 40, 48], lava: [232, 93, 4] },
      { sea: [58, 26, 28], shall: [112, 54, 50], sand: [52, 50, 52], grass: [36, 38, 41], high: [43, 45, 50], rock: [34, 37, 42], stone: [43, 45, 66], wood: [139, 90, 43], cave: [18, 16, 20], lava: [232, 93, 4] },
      { sea: [14, 41, 61], shall: [41, 100, 130], sand: [228, 238, 248], grass: [196, 216, 230], high: [178, 202, 222], rock: [88, 120, 143], stone: [138, 160, 180], wood: [139, 90, 43], cave: [36, 52, 66], lava: [232, 93, 4] }
    ];
    function shade(col, f) {
      return [Math.min(255, Math.round(col[0] * f)), Math.min(255, Math.round(col[1] * f)), Math.min(255, Math.round(col[2] * f))];
    }
    function css(col) { return 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')'; }
    /* sea: one soft region colour per chart cell, with a sparse dither so the parchment reads as water */
    for (var py = 0; py < 550; py++) {
      for (var px = 0; px < 550; px++) {
        var wxr = px / 550 * SIZE, wyr = py / 550 * SIZE;
        var P0 = REG_COL[regionIndexAt(wxr, wyr)] || REG_COL[0];
        var col = P0.sea;
        if ((px * 7 + py * 5) % 29 === 0) col = shade(col, 1.16);
        var o = (py * 550 + px) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    /* islands are silhouettes from their blueprint parts, never a terrain sample */
    islands.forEach(function (is) {
      if (is.decor) return;
      var P0 = REG_COL[REGION_INDEX[is.region] || 0] || REG_COL[0];
      var sx = 550 / SIZE;
      function blob(p, col, k) {
        g.beginPath();
        g.ellipse(p.x * sx, p.y * sx, Math.max(0.6, p.rx * sx * k), Math.max(0.6, p.ry * sx * k), p.rot || 0, 0, Math.PI * 2);
        g.fillStyle = css(col); g.fill();
      }
      (is.parts || []).forEach(function (p) { if (p.op !== 'sub') blob(p, P0.sand, 1); });
      (is.parts || []).forEach(function (p) { if (p.op !== 'sub') blob(p, P0.grass, 0.82); });
      (is.parts || []).forEach(function (p) { if (p.op !== 'sub') blob(p, P0.high, 0.52); });
      g.strokeStyle = 'rgba(18,30,40,0.55)'; g.lineWidth = 0.7;
      (is.parts || []).forEach(function (p) {
        if (p.op === 'sub') return;
        g.beginPath(); g.ellipse(p.x * sx, p.y * sx, Math.max(0.6, p.rx * sx), Math.max(0.6, p.ry * sx), p.rot || 0, 0, Math.PI * 2); g.stroke();
      });
    });
    chart = c;
  }

  /* ============ CONNECTIVITY ============ */
  var components = null, compSizes = [];
  function labelComponents() {
    var comp = new Int32Array(N * N).fill(-1);
    var sizes = [], cid = 0, sx = [], sy = [];
    for (var ty = 0; ty < N; ty++) {
      for (var tx = 0; tx < N; tx++) {
        var i0 = ty * N + tx;
        if (comp[i0] !== -1 || !WALKABLE[terrain[i0]] || (solid[i0] & 1)) continue;
        comp[i0] = cid; sx.length = 0; sy.length = 0; sx.push(tx); sy.push(ty);
        var n = 0;
        while (sx.length) {
          var x = sx.pop(), y = sy.pop(); n++;
          if (x > 0) { var a1 = y * N + x - 1; if (comp[a1] === -1 && WALKABLE[terrain[a1]] && !(solid[a1] & 1)) { comp[a1] = cid; sx.push(x - 1); sy.push(y); } }
          if (x < N - 1) { var a2 = y * N + x + 1; if (comp[a2] === -1 && WALKABLE[terrain[a2]] && !(solid[a2] & 1)) { comp[a2] = cid; sx.push(x + 1); sy.push(y); } }
          if (y > 0) { var a3 = (y - 1) * N + x; if (comp[a3] === -1 && WALKABLE[terrain[a3]] && !(solid[a3] & 1)) { comp[a3] = cid; sx.push(x); sy.push(y - 1); } }
          if (y < N - 1) { var a4 = (y + 1) * N + x; if (comp[a4] === -1 && WALKABLE[terrain[a4]] && !(solid[a4] & 1)) { comp[a4] = cid; sx.push(x); sy.push(y + 1); } }
        }
        sizes.push(n); cid++;
      }
    }
    components = comp; compSizes = sizes;
    return comp;
  }

  function connectLand() {
    var comp = labelComponents();
    islands.forEach(function (is) {
      if (is.decor) return;
      var b = is.bounds, counts = {}, best = -1, bestN = -1;
      /* prefer the component with the most sea-shore tiles (so a landing always works) */
      shore.forEach(function (pt) {
        if (pt.x < b.x0 * TILE || pt.x > (b.x1 + 1) * TILE || pt.y < b.y0 * TILE || pt.y > (b.y1 + 1) * TILE) return;
        var c = comp[Math.floor(pt.y / TILE) * N + Math.floor(pt.x / TILE)];
        if (c < 0) return;
        counts[c] = (counts[c] || 0) + 1;
        if (counts[c] > bestN) { bestN = counts[c]; best = c; }
      });
      if (best < 0) {
        for (var ty = b.y0; ty <= b.y1; ty++) for (var tx = b.x0; tx <= b.x1; tx++) {
          var c2 = comp[ty * N + tx];
          if (c2 >= 0 && compSizes[c2] > bestN) { bestN = compSizes[c2]; best = c2; }
        }
      }
      if (best < 0) return;
      is.mainComp = best;
      function snap(obj) {
        var tx = Math.floor(obj.x / TILE), ty = Math.floor(obj.y / TILE);
        if (tx >= 0 && ty >= 0 && tx < N && ty < N && comp[ty * N + tx] === best) return;
        for (var r = 1; r <= 48; r++) {
          for (var a = 0; a < 20; a++) {
            var nx = tx + Math.round(Math.cos(a / 20 * 6.283) * r);
            var ny = ty + Math.round(Math.sin(a / 20 * 6.283) * r);
            if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
            if (comp[ny * N + nx] === best) {
              obj.x = nx * TILE + 8; obj.y = ny * TILE + 8;
              return;
            }
          }
        }
      }
      treasures.filter(function (t) { return t.island === is.id; }).forEach(snap);
      interacts.filter(function (it) { return it.island === is.id; }).forEach(snap);
    });
  }

  /* grow one hand-built island about its centre: the landmass changes, every building keeps its size */
  function scaleIsland(is, k) {
    var c = is.parts[0];
    function mx(o) { return { x: c.x + (o.x - c.x) * k, y: c.y + (o.y - c.y) * k }; }
    (is.parts || []).forEach(function (p) { var q = mx(p); p.x = q.x; p.y = q.y; p.rx *= k; p.ry *= k; });
    (is.highlands || []).forEach(function (p) { var q = mx(p); p.x = q.x; p.y = q.y; p.rx *= k; p.ry *= k; });
    (is.paths || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; });
    (is.carve || []).forEach(function (p) { var a = mx({ x: p[0], y: p[1] }), b = mx({ x: p[2], y: p[3] }); p[0] = a.x; p[1] = a.y; p[2] = b.x; p[3] = b.y; });
    (is.ramps || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; p[2] *= k; });
    (is.caves || []).forEach(function (p) { var q = mx(p); p.x = q.x; p.y = q.y; p.rx *= k; p.ry *= k; });
    (is.docks || []).forEach(function (d) { var q = mx({ x: d.x + d.w / 2, y: d.y + d.h / 2 }); d.w *= k; d.h *= k; d.x = q.x - d.w / 2; d.y = q.y - d.h / 2; });
    (is.bridges || []).forEach(function (d) { var q = mx({ x: d.x + d.w / 2, y: d.y + d.h / 2 }); d.w *= k; d.h *= k; d.x = q.x - d.w / 2; d.y = q.y - d.h / 2; });
    (is.landmarks || []).forEach(function (l) { var q = mx(l); l.x = q.x; l.y = q.y; });
    (is.treasure || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; });
    (is.bottles || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; });
    (is.lava || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; p[2] *= k; p[3] *= k; });
    (is.plaza || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; p[2] = Math.min(600, p[2] * k); });
    (is.ponds || []).forEach(function (p) { var q = mx({ x: p[0], y: p[1] }); p[0] = q.x; p[1] = q.y; p[2] *= k; p[3] *= k; });
    (is.sandbars || []).forEach(function (p) { var q = mx(p); p.x = q.x; p.y = q.y; p.r *= k; });
    return is;
  }

  function islandWidth(is) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    (is.parts || []).forEach(function (p) {
      x0 = Math.min(x0, p.x - p.rx); x1 = Math.max(x1, p.x + p.rx);
      y0 = Math.min(y0, p.y - p.ry); y1 = Math.max(y1, p.y + p.ry);
    });
    return Math.max(1, Math.max(x1 - x0, y1 - y0));
  }
  function computeBounds(is) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    (is.parts || []).forEach(function (p) {
      x0 = Math.min(x0, p.x - p.rx); x1 = Math.max(x1, p.x + p.rx);
      y0 = Math.min(y0, p.y - p.ry); y1 = Math.max(y1, p.y + p.ry);
    });
    (is.docks || []).forEach(function (d) { x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x + d.w); y0 = Math.min(y0, d.y); y1 = Math.max(y1, d.y + d.h); });
    (is.landmarks || []).forEach(function (l) { x0 = Math.min(x0, l.x - 80); x1 = Math.max(x1, l.x + 80); y0 = Math.min(y0, l.y - 80); y1 = Math.max(y1, l.y + 80); });
    x0 -= 240; x1 += 240; y0 -= 240; y1 += 240;
    is.wb = { x0: x0, y0: y0, x1: x1, y1: y1 };
    is.bounds = { x0: Math.max(0, Math.floor(x0 / TILE)), y0: Math.max(0, Math.floor(y0 / TILE)), x1: Math.min(N - 1, Math.ceil(x1 / TILE)), y1: Math.min(N - 1, Math.ceil(y1 / TILE)) };
  }

  /* the outposts are far wider than one chart cell: nudge any neighbouring isle that would touch
     one, so every port keeps a channel of open water on all sides and the chart dots stay apart */
  function spreadOutports(list) {
    function reach(is) {
      var m = 0;
      (is.parts || []).forEach(function (p) {
        var d = Math.hypot(p.x - is.parts[0].x, p.y - is.parts[0].y) + Math.max(p.rx, p.ry) * 1.16;
        if (d > m) m = d;
      });
      return m;
    }
    var ports = list.filter(function (i) { return i.kind === 'outpost'; });
    ports.forEach(function (p) { p._reach = reach(p); });
    /* every isle remembers where the sea chart grid put it: the total nudge stays under two thirds of a
       chart cell, so a neighbour never drifts away from its own grid square, and never touches a port */
    var CAP = Math.round(CELL * 0.6);
    list.forEach(function (is) { is._home = { x: is.parts[0].x, y: is.parts[0].y }; });
    for (var pass = 0; pass < 5; pass++) {
      var moved = 0;
      list.forEach(function (is) {
        if (is.kind === 'outpost' || is.decor) return;
        var r0 = reach(is);
        ports.forEach(function (p) {
          var dx = is.parts[0].x - p.parts[0].x, dy = is.parts[0].y - p.parts[0].y;
          var dd = Math.hypot(dx, dy) || 1, need = p._reach + r0 + 54;
          if (dd >= need) return;
          var used = Math.hypot(is.parts[0].x - is._home.x, is.parts[0].y - is._home.y);
          if (used >= CAP) return;
          var push = Math.min(64 * SCALE, need - dd, CAP - used);
          if (push < 2) return;
          var ux = dx / dd, uy = dy / dd;
          (is.parts || []).forEach(function (q) { q.x += ux * push; q.y += uy * push; });
          ['highlands', 'caves'].forEach(function (k) {
            (is[k] || []).forEach(function (o) { o.x += ux * push; o.y += uy * push; });
          });
          ['paths', 'treasure', 'bottles', 'lava', 'plaza', 'ramps'].forEach(function (k) {
            (is[k] || []).forEach(function (o) { o[0] += ux * push; o[1] += uy * push; });
          });
          (is.landmarks || []).forEach(function (l) { l.x += ux * push; l.y += uy * push; });
          ['docks', 'bridges'].forEach(function (k) {
            (is[k] || []).forEach(function (d) { d.x += ux * push; d.y += uy * push; });
          });
          (is.dockPaths || []).forEach(function (p) { p[0] += ux * push; p[1] += uy * push; p[2] += ux * push; p[3] += uy * push; });
          moved++;
        });
      });
      if (!moved) break;
    }
    ports.forEach(function (p) { delete p._reach; });
    list.forEach(function (is) { delete is._home; });
  }

  /* The chart is dense. After the sea grows, a handful of close neighbours can share a beach.
     Nudge only those pairs apart, a little at a time, so every isle keeps its own water. */
  function shiftIsland(is, dx, dy) {
    (is.parts || []).forEach(function (q) { q.x += dx; q.y += dy; });
    ['highlands', 'caves'].forEach(function (k) { (is[k] || []).forEach(function (o) { o.x += dx; o.y += dy; }); });
    ['paths', 'treasure', 'bottles', 'lava', 'plaza', 'ramps'].forEach(function (k) { (is[k] || []).forEach(function (o) { o[0] += dx; o[1] += dy; }); });
    (is.landmarks || []).forEach(function (l) { l.x += dx; l.y += dy; });
    ['docks', 'bridges'].forEach(function (k) { (is[k] || []).forEach(function (d) { d.x += dx; d.y += dy; }); });
    (is.dockPaths || []).forEach(function (p) { p[0] += dx; p[1] += dy; p[2] += dx; p[3] += dy; });
  }
  function spreadAll(list) {
    function reach(is) {
      var m = 0;
      (is.parts || []).forEach(function (p) {
        var d = Math.hypot(p.x - is.parts[0].x, p.y - is.parts[0].y) + Math.max(p.rx, p.ry) * 1.12;
        if (d > m) m = d;
      });
      return m;
    }
    list.forEach(function (is) { is._reach = reach(is); is._home = { x: is.parts[0].x, y: is.parts[0].y }; });
    for (var pass = 0; pass < 6; pass++) {
      var moved = 0;
      for (var i = 0; i < list.length; i++) {
        var a = list[i]; if (a.decor) continue;
        for (var j = i + 1; j < list.length; j++) {
          var b = list[j]; if (b.decor) continue;
          var dx = b.parts[0].x - a.parts[0].x, dy = b.parts[0].y - a.parts[0].y;
          var dd = Math.hypot(dx, dy) || 1, need = a._reach + b._reach + 96;
          if (dd >= need) continue;
          var push = Math.min(96, (need - dd) * 0.6);
          var ux = dx / dd, uy = dy / dd;
          /* an outpost holds its chart square; the neighbour gives way */
          var aPort = a.kind === 'outpost', bPort = b.kind === 'outpost';
          var am = aPort ? 0 : (bPort ? push : push / 2);
          var bm = bPort ? 0 : (aPort ? push : push / 2);
          var au = Math.hypot(a.parts[0].x - a._home.x, a.parts[0].y - a._home.y);
          var bu = Math.hypot(b.parts[0].x - b._home.x, b.parts[0].y - b._home.y);
          if (au + am > 640) am = Math.max(0, 640 - au);
          if (bu + bm > 640) bm = Math.max(0, 640 - bu);
          if (am > 0.5) { shiftIsland(a, -ux * am, -uy * am); moved++; }
          if (bm > 0.5) { shiftIsland(b, ux * bm, uy * bm); moved++; }
        }
      }
      if (!moved) break;
    }
    list.forEach(function (is) { delete is._reach; delete is._home; });
  }

  /* Tier 3 is a real expedition, not a bigger postcard. A long ridge and a lantern trail run
     away from the nearest neighbour, so the crossing takes a minute without swallowing the next isle. */
  function addGreatTrail(is, list) {
    if (is.tier !== 3 || is.decor || !is.parts || !is.parts.length) return;
    var c = is.parts[0], reach = 0;
    (is.parts || []).forEach(function (p) { reach = Math.max(reach, Math.hypot(p.x - c.x, p.y - c.y) + Math.max(p.rx, p.ry)); });
    var best = 0, bestClear = -1;
    for (var a = 0; a < 12; a++) {
      var ang = a / 12 * Math.PI * 2;
      var px = c.x + Math.cos(ang) * (reach + 420), py = c.y + Math.sin(ang) * (reach + 420);
      var clear = 1e9;
      list.forEach(function (o) {
        if (o === is || o.decor) return;
        var d = Math.hypot(o.parts[0].x - px, o.parts[0].y - py);
        if (d < clear) clear = d;
      });
      if (clear > bestClear) { bestClear = clear; best = ang; }
    }
    var len = Math.max(1200, Math.min(2600, bestClear * 0.8));
    var ux = Math.cos(best), uy = Math.sin(best);
    var steps = 3;
    var pts = [[c.x, c.y]];
    for (var s = 1; s <= steps; s++) {
      var d = reach * 0.55 + len * s / steps;
      var x = c.x + ux * d, y = c.y + uy * d;
      var r = 190 - s * 26;
      is.parts.push(E(x, y, r, r * 0.62, best, 0.12, 40 + s));
      pts.push([x, y]);
      if (s < steps) is.landmarks.push({ type: 'lantern', x: x, y: y + 18 });
    }
    pts.forEach(function (p) { is.paths.push(p); });
    is.treasure.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
    is.landmarks.push({ type: 'cavemouth', x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] - 20 });
    is.trail = { angle: best, len: Math.round(len) };
  }

  /* Jagged shore tiles snag the boot on a 1px point. Erode every one-tile land spur and fill every
     one-tile water hole, so the beach and cliff collide as one rounded contour instead of a saw
     edge. Docks, paths, ramps, caves, lava and built ground are never touched. */
  function smoothCoast() {
    var keep = [T.DOCK, T.BRIDGE, T.PATH, T.RAMP, T.STONE, T.CAVE, T.LAVA];
    function land(i) {
      var t = terrain[i];
      return WALKABLE[t] !== undefined && t !== T.SHALLOW && t !== T.SANDBAR;
    }
    islands.forEach(function (is) {
      if (is.decor || !is.bounds) return;
      var b = is.bounds, cut = [], fill = [];
      for (var ty = b.y0; ty <= b.y1; ty++) {
        for (var tx = b.x0; tx <= b.x1; tx++) {
          var i = idx(tx, ty), t = terrain[i];
          if (land(i)) {
            if (keep.indexOf(t) >= 0 || (solid[i] & 1)) continue;
            var n = 0;
            if (tx > 0 && land(idx(tx - 1, ty))) n++;
            if (tx < N - 1 && land(idx(tx + 1, ty))) n++;
            if (ty > 0 && land(idx(tx, ty - 1))) n++;
            if (ty < N - 1 && land(idx(tx, ty + 1))) n++;
            if (n <= 1) cut.push(i);
          } else if (t === T.SHALLOW || t === T.DEEP) {
            if (tx > 0 && tx < N - 1 && ty > 0 && ty < N - 1
              && land(idx(tx - 1, ty)) && land(idx(tx + 1, ty))
              && land(idx(tx, ty - 1)) && land(idx(tx, ty + 1))) fill.push(i);
          }
        }
      }
      cut.forEach(function (i) { terrain[i] = T.SHALLOW; });
      fill.forEach(function (i) { terrain[i] = T.GRASS; });
    });
  }

  /* ============ INIT ============ */
  function init() {
    terrain.fill(T.DEEP);
    solid.fill(0);
    patch.fill(0);
    var list = blueprint();
    /* the whole chart sea grows by SCALE; each island tier gets its own silhouette enlargement.
       Buildings keep their baked pixel size, so a bigger isle means wider walks, not giant pubs. */
    list.forEach(function (is) {
      is.tier = tierOf(is);
      if (!is.seed) is.seed = (is.id.length * 97 + is.name.length * 31) % 977 + 2;
      is.tierName = is.tier === 1 ? 'ISLET' : is.tier === 2 ? 'OUTPOST ISLE' : 'GREAT ISLE';
      var k = SCALE * tierScale(is);
      if (is.id === 'plunder' || is.id === 'spire') k *= 1.18;   /* the two hand-built story harbours */
      scaleIsland(is, k);
      if (is.id === 'seadog') layoutSeaDogV2(is);
    });
    spreadOutports(list);
    spreadAll(list);
    list.forEach(function (is) { if (is.id !== 'seadog') addGreatTrail(is, list); });
    var used = {};
    list.forEach(function (is) {
      /* chart label from the real position, never duplicated */
      if (is.decor) { is.label = ''; } else {
        var lab = label(is.parts[0].x, is.parts[0].y);
        if (used[lab]) {
          var col = Math.floor(is.parts[0].x / CELL), row = Math.floor(is.parts[0].y / CELL);
          var best = null, bd = 1e9;
          for (var c = 0; c < GRID; c++) {
            for (var r = 0; r < GRID; r++) {
              var L = String.fromCharCode(65 + c) + '-' + (r + 1);
              if (used[L]) continue;
              var dd = (c - col) * (c - col) + (r - row) * (r - row);
              if (dd < bd) { bd = dd; best = L; }
            }
          }
          if (best) lab = best;
        }
        used[lab] = true;
        is.label = lab;
      }
      if (!is.region) is.region = 'ancient';
      islands.push(is);
      paintIsland(is);
    });
    buildRegionField();
    smoothCoast();
    /* freshwater ponds (Paradise Spring) */
    list.forEach(function (is) {
      (is.ponds || []).forEach(function (p) {
        var rx = p[2], ry = p[3];
        for (var ty = Math.floor((p[1] - ry) / TILE); ty <= Math.floor((p[1] + ry) / TILE); ty++) {
          for (var tx = Math.floor((p[0] - rx) / TILE); tx <= Math.floor((p[0] + rx) / TILE); tx++) {
            if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
            var dx = (tx * TILE + 8 - p[0]) / rx, dy = (ty * TILE + 8 - p[1]) / ry;
            if (dx * dx + dy * dy > 1) continue;
            var i3 = idx(tx, ty);
            if (terrain[i3] === T.SAND || terrain[i3] === T.GRASS || terrain[i3] === T.HIGH) terrain[i3] = T.SHALLOW;
          }
        }
      });
    });
    /* docks, paths, volcanic ground and plazas */
    list.forEach(function (is) {
      (is.docks || []).forEach(function (d) {
        paintRect(d.x, d.y, d.x + d.w, d.y + d.h, T.DOCK, false);
      });
      (is.dockPaths || []).forEach(function (p) { paintPolyline(p, is.dockW || 64, T.DOCK); });
      (is.bridges || []).forEach(function (b) { paintRect(b.x, b.y, b.x + b.w, b.y + b.h, T.BRIDGE, false); });
      (is.caves || []).forEach(function (c) {
        var tx0 = Math.floor((c.x - c.rx) / TILE), tx1 = Math.floor((c.x + c.rx) / TILE);
        var ty0 = Math.floor((c.y - c.ry) / TILE), ty1 = Math.floor((c.y + c.ry) / TILE);
        for (var ty = ty0; ty <= ty1; ty++) {
          for (var tx = tx0; tx <= tx1; tx++) {
            if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
            var dx = (tx * TILE + 8 - c.x) / c.rx, dy = (ty * TILE + 8 - c.y) / c.ry;
            var nn = fbm(tx * 0.7, ty * 0.7, 71);
            if (Math.abs(dx) < 0.9 + nn * 0.18 && Math.abs(dy) < 0.75 + nn * 0.5) {
              terrain[idx(tx, ty)] = T.CAVE;
              patch[idx(tx, ty)] = 1;
            }
          }
        }
      });
      (is.paths || []).forEach(function (p) { paintPolyline(p, is.pathW || (is.kind === 'outpost' ? 24 : is.tier === 3 ? 18 : 12), T.PATH); });
      /* stairs across cliff bands for the big climbs */
      (is.ramps || []).forEach(function (r) { paintBlob(r[0], r[1], r[2] || 20, T.RAMP, false); });
      /* worn tracks from the pier to every building, cut through rock */
      (is.carve || []).forEach(function (c) { carveLine(c[0], c[1], c[2], c[3], is.carveW || (is.kind === 'outpost' ? 24 : 10)); });
      /* lava pools (Devil's Roar) */
      (is.lava || []).forEach(function (p) {
        for (var ty = Math.floor((p[1] - p[3]) / TILE); ty <= Math.floor((p[1] + p[3]) / TILE); ty++) {
          for (var tx = Math.floor((p[0] - p[2]) / TILE); tx <= Math.floor((p[0] + p[2]) / TILE); tx++) {
            if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
            var dx = (tx * TILE + 8 - p[0]) / p[2], dy = (ty * TILE + 8 - p[1]) / p[3];
            if (dx * dx + dy * dy > 1) continue;
            var li = idx(tx, ty);
            if (terrain[li] === T.SHALLOW || terrain[li] === T.DEEP) continue;
            terrain[li] = T.LAVA;
          }
        }
      });
      (is.plaza || []).forEach(function (s) { paintBlob(s[0], s[1], s[2], T.STONE, false); });
    });
    islands.forEach(function (is) { if (is.kind === 'outpost') layoutTown(is); });
    islands.forEach(function (is) { if (is.kind === 'outpost') clearTownClutter(is); });
    /* clear the pads around buildings so they do not sit on cliffs */
    islands.forEach(function (is) {
      (is.landmarks || []).forEach(function (lm) {
        if (['tavern', 'unicorn', 'tent', 'shipwright', 'tower', 'keep', 'hut'].concat(['weaponsmith', 'outfitter', 'emporium', 'clothier', 'tent_treasure', 'tent_skull', 'tent_trade']).indexOf(lm.type) < 0) return;
        paintBlob(lm.x, lm.y + 8, TOWN_FOOT[lm.type] ? 64 : lm.type === 'tower' ? 48 : lm.type === 'hut' ? 50 : 84, T.SAND, false);
      });
    });
    placeLandmarks();
    placeBottles();
    buildProps();
    pruneTrapProps();
    /* pier posts along every dock edge */
    list.forEach(function (is) {
      (is.docks || []).forEach(function (d) {
        var vertical = d.h > d.w;
        if (vertical) {
          for (var y = d.y; y < d.y + d.h; y += 52) {
            addProp('post', d.x - 2, y);
            addProp('post', d.x + d.w + 2, y);
          }
        } else {
          for (var x = d.x - 4; x < d.x + d.w + 4; x += 52) {
            addProp('post', x, d.y - 2);
            addProp('post', x, d.y + d.h + 2);
          }
        }
      });
    });
    /* treasures on walkable ground */
    islands.forEach(function (is) {
      (is.treasure || []).forEach(function (t, i) {
        var p = findWalkable(t[0], t[1], 120);
        treasures.push({ island: is.id, x: p.x, y: p.y, id: is.id + '_t' + i, islandName: is.name });
      });
    });
    buildShores();
    connectLand();
    /* sort props into y bands for fast drawing */
    props.sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < 20; i++) propBands.push([]);
    props.forEach(function (p) { propBands[Math.max(0, Math.min(19, Math.floor(p.y / (SIZE / 20))))].push(p); });
    bakeChart();
    /* raster maps bind once every prop and interaction exists */
    if (window.RasterIsland) RasterIsland.init();
    /* start at the Plunder Outpost pier */
    var plunder = null;
    for (var pi = 0; pi < islands.length; pi++) if (islands[pi].id === 'plunder') plunder = islands[pi];
    var pier = plunder && plunder.docks[0];
    spawn = { x: 3040, y: 5960, angle: -Math.PI / 2 };
    if (pier) {
      spawn.x = pier.x + pier.w / 2;
      spawn.y = pier.y + pier.h + 84;
    }
    spawn.walk = findWalkable(spawn.x, spawn.y - 150, 120);
    islands.forEach(function (is) { is.treasureSpots = (is.treasure || []).length; });
  }

  /* ============ INIT: 1.3M px sea, streamed chunks, true island tiers ============ */
  function init() {
    chunks.clear(); chunkOrder.length = 0; solidBuckets.clear();
    islands.length = 0; landmarks.length = 0; interacts.length = 0; treasures.length = 0;
    props.length = 0; geysers.length = 0; lanterns.length = 0; propBands.length = 0;
    var list = blueprint();
    list.forEach(function (is) {
      is.tier = tierOf(is);
      if (!is.seed) is.seed = (is.id.length * 97 + is.name.length * 31) % 977 + 2;
      is.tierName = is.tier === 1 ? 'ISLET' : is.tier === 2 ? 'OUTPOST ISLE' : 'GREAT ISLE';
      var target;
      if (is.id === 'merrick') target = 4200;
      else if (is.id === 'seadog') target = 8000;
      else if (is.kind === 'outpost' || is.kind === 'fort') target = 7000 + Math.random() * 3000;
      else if (is.tier === 1) target = 2500 + Math.random() * 1500;
      else target = 14000 + Math.random() * 6000;
      scaleIsland(is, target / islandWidth(is));
      is.pathW = is.kind === 'outpost' ? 40 : is.tier === 3 ? 32 : 24;
      is.carveW = is.kind === 'outpost' ? 40 : 24;
      if (is.id === 'sanctuary') layoutSanctuaryV2(is);
      if (is.id === 'seadog') {
        layoutSeaDogV2(is);
        var kx0 = 1e12, kx1 = -1e12, ky0 = 1e12, ky1 = -1e12;
        is.parts.forEach(function (q) { kx0 = Math.min(kx0, q.x - q.rx); kx1 = Math.max(kx1, q.x + q.rx); ky0 = Math.min(ky0, q.y - q.ry); ky1 = Math.max(ky1, q.y + q.ry); });
        K11BOX = { x0: kx0 - 1400, x1: kx1 + 1400, y0: ky0 - 1400, y1: ky1 + 1400 };
      }
      if (is.id !== 'merrick' && is.id !== 'seadog' && is.id !== 'sanctuary') addGreatTrail(is, list);
      computeBounds(is);
      if (!is.region) is.region = 'ancient';
      islands.push(is);
    });
    /* chart labels from the real position, never duplicated */
    var used = {};
    islands.forEach(function (is) {
      if (is.decor) { is.label = ''; return; }
      var lab = label(is.parts[0].x, is.parts[0].y);
      if (used[lab]) {
        var col = Math.floor(is.parts[0].x / CELL), row = Math.floor(is.parts[0].y / CELL);
        var best = null, bd = 1e9;
        for (var c = 0; c < GRID; c++) for (var r = 0; r < GRID; r++) {
          var L = String.fromCharCode(65 + c) + '-' + (r + 1);
          if (used[L]) continue;
          var dd = (c - col) * (c - col) + (r - row) * (r - row);
          if (dd < bd) { bd = dd; best = L; }
        }
        if (best) lab = best;
      }
      used[lab] = true; is.label = lab;
    });
    buildRegionField();
    /* Golden Sands is authored directly; the generic spoke town is never used there */
    islands.forEach(function (is) { if (is.id === 'merrick') { layoutGoldenSandsV2(is); layoutGoldenSandsRaster(is); clearGoldenClutter(is); } });
    /* towns first: their plazas and carved lanes become part of the streamed terrain */
    islands.forEach(function (is) { if (is.kind === 'outpost' && is.id !== 'merrick' && is.id !== 'sanctuary') layoutTown(is); });
    islands.forEach(function (is) { if (is.kind === 'outpost' && is.id !== 'merrick' && is.id !== 'sanctuary') clearTownClutter(is); });
    /* Plunder is authored from its painting, after the generic town has been laid out */
    islands.forEach(function (is) { if (is.id === 'plunder') layoutPlunderRaster(is); });
    islands.forEach(computeBounds);
    placeLandmarks();
    placeBottles();
    buildProps();
    /* pier posts along every dock edge */
    islands.forEach(function (is) {
      (is.docks || []).forEach(function (d) {
        var vertical = d.h > d.w;
        if (vertical) {
          for (var y = d.y; y < d.y + d.h; y += 52) { addProp('post', d.x - 2, y); addProp('post', d.x + d.w + 2, y); }
        } else {
          for (var x = d.x - 4; x < d.x + d.w + 4; x += 52) { addProp('post', x, d.y - 2); addProp('post', x, d.y + d.h + 2); }
        }
      });
    });
    /* treasures on walkable ground */
    islands.forEach(function (is) {
      (is.treasure || []).forEach(function (t, i) {
        var p = findWalkable(t[0], t[1], 420);
        treasures.push({ island: is.id, x: p.x, y: p.y, id: is.id + '_t' + i, islandName: is.name });
      });
    });
    props.sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < 20; i++) propBands.push([]);
    props.forEach(function (p) { propBands[Math.max(0, Math.min(19, Math.floor(p.y / (SIZE / 20))))].push(p); });
    bakeChart();
    /* raster map bundles bind last: every prop, landmark and interact point now exists */
    if (window.RasterIsland) RasterIsland.init();
    var plunder = islandById('plunder');
    var pier = plunder && plunder.docks[0];
    spawn = { x: 3040, y: 5960, angle: -Math.PI / 2 };
    if (pier) { spawn.x = pier.x + pier.w / 2; spawn.y = pier.y + pier.h * 0.5; }
    spawn.walk = findWalkable(spawn.x, spawn.y - 40, 420);
    islands.forEach(function (is) { is.treasureSpots = (is.treasure || []).length; });
  }

  function islandById(id) { for (var i = 0; i < islands.length; i++) if (islands[i].id === id) return islands[i]; return null; }

  /* ---------- 1px coastline pass, drawn in screen space ----------
     The terrain grid is 16px, so a per-tile fill leaves chunky stair-step water blocks.
     This pass draws the coast one screen pixel at a time: turquoise reef shallows in an
     ordered checkerboard, a crisp 1px dark edge with a per-pixel jitter, white surf foam
     on two animation frames, and a 2px cast shadow on the south and east faces. */
  var COAST_PAT = null;
  function coastPattern(ctx) {
    if (COAST_PAT) return COAST_PAT;
    function pat(col, phase) {
      var c = document.createElement('canvas'); c.width = 2; c.height = 2;
      var g = c.getContext('2d'); g.fillStyle = col;
      g.fillRect(phase & 1, 0, 1, 1); g.fillRect((phase & 1) ^ 1, 1, 1, 1);
      return ctx.createPattern(c, 'repeat');
    }
    COAST_PAT = { reef: pat('rgba(104,220,230,.85)', 0), reef2: pat('rgba(150,240,246,.55)', 1), shadow: pat('rgba(12,28,38,.34)', 1) };
    return COAST_PAT;
  }
  function coastJit(x, y) { var n = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263, 1274126177); return ((n >>> 0) % 3) - 1; }
  function coastBand(ctx, x0, y0, x1, y1, P, frame) {
    var k = P.k || 1;
    if (16 * k < 2) return;                         /* below 2px a tile the grid is already 1px */
    var tx0 = Math.max(0, Math.floor(x0 / 16) - 1), ty0 = Math.max(0, Math.floor(y0 / 16) - 1);
    var tx1 = Math.min(N - 1, Math.floor(x1 / 16) + 1), ty1 = Math.min(N - 1, Math.floor(y1 / 16) + 1);
    var pat = coastPattern(ctx), f = frame & 1;
    var EDGE = '#24333c', FOAM = f ? '#ffffff' : '#e8fbfe', FOAM2 = f ? '#cdeef6' : '#a9e4f2';
    var rb = k > 0.55 ? 6 : k > 0.3 ? 4 : k > 0.1 ? 3 : 1;
    var ch = Math.max(1, Math.round(3 * k));
    /* a 2px checker on a 3px tile is invisible and a pattern fill is slow: use flat tints below 6px */
    var big = 16 * k >= 6;
    var reefStyle = big ? pat.reef : 'rgba(110,222,232,.42)';
    var reefStyle2 = big ? pat.reef2 : 'rgba(150,240,246,.30)';
    var shadowStyle = big ? pat.shadow : 'rgba(12,28,38,.22)';
    /* one terrain read per tile, shared by its four neighbours: the chunk lookup is the
       expensive part of this pass and a naive 5-lookups-per-tile version halves the frame rate */
    var tw = tx1 - tx0 + 1, pad = new Uint8Array(tw + 2);
    var rowA = new Uint8Array(tw + 2), rowB = new Uint8Array(tw + 2), rowC = new Uint8Array(tw + 2);
    function fillRow(ty, arr) {
      arr[0] = arr[tw + 1] = 0;
      if (ty < 0 || ty >= N) { arr.fill(0); return; }
      for (var i = 0; i < tw; i++) {
        var tx = tx0 + i;
        if (tx < 0 || tx >= N) { arr[i + 1] = 0; continue; }
        var t = tileAtWorld(tx * 16 + 8, ty * 16 + 8);
        arr[i + 1] = (t !== T.DEEP && t !== T.SHALLOW && t !== T.SANDBAR) ? 1 : 0;
      }
    }
    fillRow(ty0 - 1, rowA); fillRow(ty0, rowB);
    for (var ty = ty0; ty <= ty1; ty++) {
      fillRow(ty + 1, rowC);
      for (var ix = 0; ix < tw; ix++) {
      var tx = tx0 + ix;
      var L = rowB[ix + 1], n = rowA[ix + 1], e = rowB[ix + 2], s = rowC[ix + 1], wl = rowB[ix];
      if (!L && !(n || e || s || wl)) continue;
      if (L && n && e && s && wl) continue;
      /* the raster map paints its own foam: no tile-step rim over it */
      if (window.RasterIsland && RasterIsland.hides(tx * 16 + 8, ty * 16 + 8)) continue;
      var X = Math.round(P.sx(tx * 16)), Y = Math.round(P.sy(ty * 16));
      var w = Math.max(1, Math.round(P.sx(tx * 16 + 16)) - X), h = Math.max(1, Math.round(P.sy(ty * 16 + 16)) - Y);
      var i, j;
      if (!L) {
        /* reef shallows and surf, seen from the water side */
        if (n) {
          ctx.fillStyle = FOAM; ctx.fillRect(X, Y, w, 1);                        /* 1px surf line */
          if (big) { ctx.fillStyle = FOAM2; ctx.fillRect(X, Y + 1, w, 1); }
          ctx.fillStyle = shadowStyle; ctx.fillRect(X, Y + 1, w, Math.min(2, h - 1));
          if (h > 3) { ctx.fillStyle = reefStyle; ctx.fillRect(X, Y + 3, w, Math.min(rb, h - 3)); }
        }
        if (s) {
          ctx.fillStyle = FOAM; ctx.fillRect(X, Y + h - 1, w, 1);
          if (big) { ctx.fillStyle = FOAM2; ctx.fillRect(X, Y + h - 2, w, 1); }
          if (h > 3) { ctx.fillStyle = reefStyle2; ctx.fillRect(X, Y + Math.max(0, h - 3 - rb), w, Math.min(rb, h - 3)); }
        }
        if (wl) {
          ctx.fillStyle = FOAM; ctx.fillRect(X, Y, 1, h);
          if (big) { ctx.fillStyle = FOAM2; ctx.fillRect(X + 1, Y, 1, h); }
          ctx.fillStyle = shadowStyle; ctx.fillRect(X + 1, Y, Math.min(2, w - 1), h);
          if (w > 3) { ctx.fillStyle = reefStyle; ctx.fillRect(X + 3, Y, Math.min(rb, w - 3), h); }
        }
        if (e) {
          ctx.fillStyle = FOAM; ctx.fillRect(X + w - 1, Y, 1, h);
          if (big) { ctx.fillStyle = FOAM2; ctx.fillRect(X + w - 2, Y, 1, h); }
          if (w > 3) { ctx.fillStyle = reefStyle2; ctx.fillRect(X + Math.max(0, w - 3 - rb), Y, Math.min(rb, w - 3), h); }
        }
        continue;
      }
      /* chamfer every outer corner: the block step becomes a short 1px dither diagonal */
      if (!s && !e) { ctx.fillStyle = reefStyle; ctx.fillRect(X + w - ch, Y + h - ch, ch, ch); ctx.fillStyle = FOAM; for (i = 0; i < ch; i++) ctx.fillRect(X + w - ch + i, Y + h - ch + i, 1, ch - i); }
      if (!s && !wl) { ctx.fillStyle = reefStyle; ctx.fillRect(X, Y + h - ch, ch, ch); ctx.fillStyle = FOAM; for (i = 0; i < ch; i++) ctx.fillRect(X + ch - 1 - i, Y + h - ch + i, i + 1, 1); }
      if (!n && !e) { ctx.fillStyle = reefStyle; ctx.fillRect(X + w - ch, Y, ch, ch); ctx.fillStyle = FOAM; for (i = 0; i < ch; i++) ctx.fillRect(X + w - ch + i, Y + i, 1, ch - i); }
      if (!n && !wl) { ctx.fillStyle = reefStyle; ctx.fillRect(X, Y, ch, ch); ctx.fillStyle = FOAM; for (i = 0; i < ch; i++) ctx.fillRect(X, Y + i, ch - i, 1); }
      /* land side: one crisp dark pixel per column/row, jittered so the tile step breaks up */
      var seg = Math.max(2, Math.round(4 * k));
      if (!s) for (i = 0; i < w; i += seg) {
        j = coastJit(tx * 31 + (i / seg | 0), ty);
        ctx.fillStyle = EDGE; ctx.fillRect(X + i, Y + h - 1 - (j > 0 ? 1 : 0), Math.min(seg, w - i), 1);
      }
      if (!n) { ctx.fillStyle = EDGE; ctx.fillRect(X, Y, w, 1); }
      if (!e) for (j = 0; j < h; j += seg) {
        var jj = coastJit(tx, ty * 31 + (j / seg | 0));
        ctx.fillStyle = EDGE; ctx.fillRect(X + w - 1 - (jj > 0 ? 1 : 0), Y + j, 1, Math.min(seg, h - j));
      }
      if (!wl) { ctx.fillStyle = EDGE; ctx.fillRect(X, Y, 1, h); }
      }
      var rot = rowA; rowA = rowB; rowB = rowC; rowC = rot;
    }
  }

  window.World = {
    TILE: TILE, SIZE: SIZE, N: N, T: T, CELL: CELL, GRID: GRID, REGION_NAME: REGION_NAME, currentAt: currentAt, TOWN_FOOT: TOWN_FOOT, TOWN_SCALE: TOWN_SCALE,
    REGION_KEYS: REGION_KEYS, regionField: function () { return regionField; },
    regionWeights: regionWeights, regionIndexAt: regionIndexAt, regionAt: regionAt,
    get geysers() { return geysers; },
    get lanterns() { return lanterns; },
    ISLAND_TABLE: ISLANDS, TAVERN_NAME: TAVERN_NAME,
    islands: islands, landmarks: landmarks,
    interacts: interacts, treasures: treasures, props: props, propBands: propBands,
    get chart() { return chart; },
    get spawn() { return spawn; },
    init: init, coastBand: coastBand,
    at: tileAtWorld,
    tileAt: tileAtWorld,
    chunkStats: function () { return { cached: chunks.size, generated: chunkMiss, hits: chunkHit, solids: solidBuckets.size }; },
    islandAt: function (wx, wy) {
      for (var i = 0; i < islands.length; i++) {
        var is = islands[i];
        if (is.decor) continue;
        var b = is.bounds;
        if (wx > b.x0 * TILE && wx < (b.x1 + 1) * TILE && wy > b.y0 * TILE && wy < (b.y1 + 1) * TILE) {
          if (isWalkable(wx, wy) || World.at(wx, wy) === T.SHALLOW) return is;
        }
      }
      return null;
    },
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
        if ((is.bounds.x1 + 1) * TILE < x0 || is.bounds.x0 * TILE > x1) continue;
        if ((is.bounds.y1 + 1) * TILE < y0 || is.bounds.y0 * TILE > y1) continue;
        out.push(is);
      }
      return out;
    },
    label: label,
    compOf: function (wx, wy) {
      var is = islandAtWorld(wx, wy);
      return is ? islands.indexOf(is) : -1;
    },
    getChart: function () { return chart; }
  };
})();
