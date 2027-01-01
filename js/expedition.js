/* Keg Lords — long-haul expeditions.
   A plotted course is driven by wall-clock time, not by frame rate: close the tab, lock the phone,
   come back hours later and the sloop is at the harbour mouth with a Voyage Log and an anchor down.
   The Sea Chart stays the same 26x26 A-1..Z-26 chart; the water under it is inflated in world.js. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var LOG_STATE = 'voyagelog';

  function g_() { return window.Game && Game.g ? Game.g : null; }
  function crew() { return window.Crew ? Crew.voyage() : null; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fmt(ms) {
    ms = Math.max(0, ms | 0);
    var h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    return h ? h + 'H ' + (m < 10 ? '0' : '') + m + 'M' : m + 'M ' + (s < 10 ? '0' : '') + s + 'S';
  }
  function water(x, y) { return !World.blocked(x, y, true); }
  function deep(x, y) { return World.at(x, y) === World.T.DEEP && !World.blocked(x, y, true); }
  function dist(a, b, c, d) { return Math.hypot(a - c, b - d); }

  /* A harbour approach that no reef or pier blocks. */
  function waterNear(x, y, maxR) {
    if (water(x, y)) return { x: x, y: y };
    for (var r = 48; r <= (maxR || 900); r += 48) {
      for (var i = 0; i < 32; i++) {
        var a = i / 32 * Math.PI * 2;
        var nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (water(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x: x, y: y };
  }
  function pointClear(x, y, r) {
    if (!water(x, y)) return false;
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      if (!water(x + Math.cos(a) * r, y + Math.sin(a) * r)) return false;
    }
    return true;
  }
  /* Open-water arrival point on the pier side, outside the painted island box so the
     sloop anchors in the sea, never in a sealed lagoon inside the coast. */
  function islandPoint(is) {
    if (!is) return null;
    var cx = is.parts[0].x, cy = is.parts[0].y;
    var d = is.docks && is.docks[0];
    var dx = 0, dy = 1;
    if (d) {
      var pcx = d.x + d.w / 2, pcy = d.y + d.h / 2;
      dx = pcx - cx; dy = pcy - cy;
    }
    var len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    var tX = 1e9, tY = 1e9;
    if (dx > 1e-6) tX = (is.x1 + 40 - cx) / dx;
    else if (dx < -1e-6) tX = (is.x0 - 40 - cx) / dx;
    if (dy > 1e-6) tY = (is.y1 + 40 - cy) / dy;
    else if (dy < -1e-6) tY = (is.y0 - 40 - cy) / dy;
    var tOut = Math.min(tX, tY) + 20;
    var tx = cx + dx * tOut, ty = cy + dy * tOut;
    for (var r = 0; r <= 1200; r += 60) {
      var n = r === 0 ? 1 : 16;
      for (var i = 0; i < n; i++) {
        var a = i / n * Math.PI * 2;
        var qx = tx + Math.cos(a) * r, qy = ty + Math.sin(a) * r;
        if (qx < 100 || qy < 100 || qx > World.SIZE - 100 || qy > World.SIZE - 100) continue;
        if (qx > is.x0 && qx < is.x1 && qy > is.y0 && qy < is.y1) continue;
        if (pointClear(qx, qy, 40)) return { x: qx, y: qy };
      }
    }
    return waterNear(tx, ty, 900);
  }

  /* ---- sea route: A* over 500px water cells, then a clear-line pass ----
     Every leg is checked every 2px against the painted land mask where it passes an island,
     and every open-water leg keeps the hull width (32px each side) off the shore. Harbour
     mouths use a short ray out to clear water first, so a moored ship never starts on land. */
  var ROUTE_STEP = 500;
  var HULL_CLEAR = 32;
  var NODE_CLEAR = 40;
  /* Clip a segment to an island's padded box; returns the [t0,t1] slice or null. */
  function segRange(ax, ay, bx, by, minx, miny, maxx, maxy) {
    var t0 = 0, t1 = 1, dx = bx - ax, dy = by - ay, a, b, tmp;
    if (Math.abs(dx) < 1e-9) { if (ax < minx || ax > maxx) return null; }
    else { a = (minx - ax) / dx; b = (maxx - ax) / dx; if (a > b) { tmp = a; a = b; b = tmp; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (Math.abs(dy) < 1e-9) { if (ay < miny || ay > maxy) return null; }
    else { a = (miny - ay) / dy; b = (maxy - ay) / dy; if (a > b) { tmp = a; a = b; b = tmp; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    return t0 > t1 ? null : [t0, t1];
  }
  /* True when the segment stays on water. Open sea is skipped in one box test per island;
     only the slice beside an island is sampled (every 2px), with hull width checked both sides. */
  function segClear(ax, ay, bx, by, margin) {
    var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    if (len < 0.5) return water(ax, ay);
    if (!water(ax, ay) || !water(bx, by)) return false;
    var m = margin || 0, pad = m + 8;
    var minx = Math.min(ax, bx) - pad, maxx = Math.max(ax, bx) + pad;
    var miny = Math.min(ay, by) - pad, maxy = Math.max(ay, by) + pad;
    var nx = -dy / len, ny = dx / len;
    var list = World.islands || [];
    for (var k = 0; k < list.length; k++) {
      var is = list[k];
      if (is.x1 + pad < minx || is.x0 - pad > maxx || is.y1 + pad < miny || is.y0 - pad > maxy) continue;
      var box = segRange(ax, ay, bx, by, is.x0 - pad, is.y0 - pad, is.x1 + pad, is.y1 + pad);
      if (!box) continue;
      var ta = box[0], tb = box[1], n = Math.max(1, Math.ceil((tb - ta) * len / 2));
      for (var i = 0; i <= n; i++) {
        var t = ta + (tb - ta) * i / n, x = ax + dx * t, y = ay + dy * t;
        if (!water(x, y)) return false;
        if (m > 0 && i % 3 === 0 && (!water(x + nx * m, y + ny * m) || !water(x - nx * m, y - ny * m))) return false;
      }
    }
    return true;
  }
  /* First clear-water waypoint outside a harbour mouth, along the nearest open heading to `prefer`. */
  function harborExit(x, y, prefer) {
    for (var k = 0; k <= 24; k++) {
      for (var s = 0; s < (k ? 2 : 1); s++) {
        var a = prefer + (s ? -1 : 1) * k * Math.PI / 12;
        var cs = Math.cos(a), sn = Math.sin(a);
        for (var d = 180; d <= 840; d += 60) {
          var px = x + cs * d, py = y + sn * d;
          if (!pointClear(px, py, NODE_CLEAR)) continue;
          if (segClear(x, y, px, py, 0)) return { x: px, y: py };
        }
      }
    }
    return { x: x, y: y };
  }
  function compressRev(pts) {
    if (pts.length < 3) return pts;
    var out = [pts[0]], px = pts[0].x, py = pts[0].y;
    for (var i = 1; i < pts.length - 1; i++) {
      var ax = pts[i].x - px, ay = pts[i].y - py;
      var bx = pts[i + 1].x - pts[i].x, by = pts[i + 1].y - pts[i].y;
      if (Math.abs(ax * by - ay * bx) < 1e-3 && ax * bx + ay * by > 0) continue;
      out.push(pts[i]); px = pts[i].x; py = pts[i].y;
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  function simplifyRange(pts, i0, i1) {
    if (i1 <= i0 + 1) return pts;
    var out = pts.slice(0, i0), i = i0;
    while (i < i1) {
      var j = i1;
      for (; j > i + 1; j--) {
        if (segClear(pts[i].x, pts[i].y, pts[j].x, pts[j].y, HULL_CLEAR)) break;
      }
      out.push(pts[i]); i = j;
    }
    out.push(pts[i1]);
    return out.concat(pts.slice(i1 + 1));
  }
  function planGrid(start, goal, step) {
    var depart = harborExit(start.x, start.y, Math.atan2(goal.y - start.y, goal.x - start.x));
    var approach = harborExit(goal.x, goal.y, Math.atan2(depart.y - goal.y, depart.x - goal.x));
    var okCache = Object.create(null);
    function key(ix, iy) { return ix * 8192 + iy; }
    function decode(k) { var ix = Math.floor(k / 8192); return { ix: ix, iy: k - ix * 8192 }; }
    function ok(ix, iy) {
      if (ix < 0 || iy < 0 || ix > 6000 || iy > 6000) return false;
      var k = key(ix, iy), c = okCache[k];
      if (c !== undefined) return c;
      var wx = ix * step, wy = iy * step, good = false;
      if (wx >= 80 && wy >= 80 && wx <= World.SIZE - 80 && wy <= World.SIZE - 80) {
        /* a small hull-width buffer: a route node never sits hard against a shore */
        good = pointClear(wx, wy, NODE_CLEAR);
      }
      okCache[k] = good;
      return good;
    }
    function snap(px, py) {
      var bx = Math.round(px / step), by = Math.round(py / step);
      for (var r = 0; r <= 10; r++) {
        var bestNode = null, bd = 1e18;
        for (var dy = -r; dy <= r; dy++) {
          for (var dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            var ix = bx + dx, iy = by + dy;
            if (!ok(ix, iy)) continue;
            var wx = ix * step, wy = iy * step;
            if (!segClear(px, py, wx, wy, 0)) continue;
            var dd = Math.hypot(wx - px, wy - py);
            if (dd < bd) { bd = dd; bestNode = { ix: ix, iy: iy, x: wx, y: wy }; }
          }
        }
        if (bestNode) return bestNode;
      }
      return null;
    }
    var sNode = snap(depart.x, depart.y), tNode = snap(approach.x, approach.y);
    if (!sNode || !tNode) return null;
    var tK = key(tNode.ix, tNode.iy);
    function hf(ix, iy) {
      var dx = Math.abs(ix - tNode.ix), dy = Math.abs(iy - tNode.iy);
      return (Math.max(dx, dy) + 0.41421356 * Math.min(dx, dy)) * step * 1.2;
    }
    var heap = [];
    function hpush(n) {
      heap.push(n); var i = heap.length - 1;
      while (i > 0) {
        var p = (i - 1) >> 1;
        if (heap[p].f <= heap[i].f) break;
        var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p;
      }
    }
    function hpop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        var i = 0;
        for (;;) {
          var l = i * 2 + 1, r = l + 1, m = i;
          if (l < heap.length && heap[l].f < heap[m].f) m = l;
          if (r < heap.length && heap[r].f < heap[m].f) m = r;
          if (m === i) break;
          var tmp = heap[i]; heap[i] = heap[m]; heap[m] = tmp; i = m;
        }
      }
      return top;
    }
    var best = new Map(), came = new Map();
    var sk = key(sNode.ix, sNode.iy);
    best.set(sk, 0);
    hpush({ ix: sNode.ix, iy: sNode.iy, g: 0, f: hf(sNode.ix, sNode.iy) });
    /* weighted A* dives toward the target; this cap stops a dead-end grid from stalling the chart */
    var cellSpan = hf(sNode.ix, sNode.iy) / (step * 1.2);
    var maxPop = Math.min(60000, Math.max(6000, Math.ceil(cellSpan * 4) + 2000));
    var found = false, guard = 0;
    while (heap.length && guard++ < maxPop) {
      var cur = hpop(), ck = key(cur.ix, cur.iy);
      if (cur.g > best.get(ck) + 0.001) continue;
      if (ck === tK) { found = true; break; }
      var ax = cur.ix * step, ay = cur.iy * step;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var nix = cur.ix + dx, niy = cur.iy + dy;
          if (!ok(nix, niy)) continue;
          var nx = nix * step, ny = niy * step;
          if (!segClear(ax, ay, nx, ny, HULL_CLEAR)) continue;
          var cost = (dx && dy ? 1.41421356 : 1) * step * (World.at(nx, ny) === World.T.SHALLOW ? 1.1 : 1);
          var ng = cur.g + cost, nk = key(nix, niy), old = best.get(nk);
          if (old !== undefined && ng >= old - 0.001) continue;
          best.set(nk, ng); came.set(nk, ck);
          hpush({ ix: nix, iy: niy, g: ng, f: ng + hf(nix, niy) });
        }
      }
    }
    if (!found) return null;
    var rev = [], k = tK;
    while (k !== undefined && rev.length < 4000) {
      var c = decode(k);
      rev.push({ x: c.ix * step, y: c.iy * step });
      if (k === sk) break;
      k = came.get(k);
    }
    rev.reverse();
    rev = compressRev(rev);
    var pts = [{ x: start.x, y: start.y }];
    function addPoint(p) {
      var l = pts[pts.length - 1];
      if (l && Math.hypot(p.x - l.x, p.y - l.y) <= 0.5) return pts.length - 1;
      pts.push({ x: p.x, y: p.y });
      return pts.length - 1;
    }
    var departIdx = addPoint(depart);
    for (var ri = 0; ri < rev.length; ri++) addPoint(rev[ri]);
    var approachIdx = addPoint(approach);
    addPoint(goal);
    pts = simplifyRange(pts, departIdx, approachIdx);
    var len = 0;
    for (var pi = 1; pi < pts.length; pi++) len += dist(pts[pi - 1].x, pts[pi - 1].y, pts[pi].x, pts[pi].y);
    return { pts: pts, len: len };
  }
  function planRoute(start, goal) {
    /* 500px handles most coasts; 250px threads tight gaps and 1000px is a fast last resort */
    var steps = [ROUTE_STEP, 250, 1000];
    for (var i = 0; i < steps.length; i++) {
      var r = planGrid(start, goal, steps[i]);
      if (r && r.pts && r.pts.length >= 2) return r;
    }
    return null;
  }

  function locateOn(path, routeLen, p) {
    if (!path || path.length < 2) return null;
    var target = clamp(p, 0, 1) * routeLen, acc = 0;
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i], seg = dist(a.x, a.y, b.x, b.y);
      if (acc + seg >= target || i === path.length - 1) {
        var t = seg > 0 ? clamp((target - acc) / seg, 0, 1) : 0;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: Math.atan2(b.y - a.y, b.x - a.x) };
      }
      acc += seg;
    }
    return { x: path[path.length - 1].x, y: path[path.length - 1].y, a: 0 };
  }
  function locate(v, p) { return locateOn(v.worldPath, v.routeLen, p); }

  /* ---- nearby islands, divert legs and the sea-view zoom ----
     A divert is a short leg to an island beside the current passage. While the sloop is away
     from the booked course its clocks are shifted forward every tick, so the contract ETA,
     encounter and arrival wait at the same remaining time, online or after the tab is closed. */
  var DIVERT_RANGE = 60000;      /* 1.2 chart cells: the nearest islands you can drop anchor at */
  var DIVERT_PACE = 3000;        /* world px per second on a divert leg */
  var ZOOM_MIN = 0.32, ZOOM_MAX = 1.6;
  var panelBtns = [];

  function dioramaSlug(is) {
    return !!(window.IslandDiorama && IslandDiorama.forIsland && IslandDiorama.forIsland(is.id));
  }
  function nearbyIslands() {
    var g = g_(), v = crew();
    if (!g || !v || v.status !== 'sailing' || v.divert) return [];
    var out = [], cx = g.sloop.x, cy = g.sloop.y;
    (World.islands || []).forEach(function (is) {
      if (!is || is.decor || !is.parts || !is.parts[0] || !dioramaSlug(is)) return;
      if (is.id === v.voyageDest || is.id === v.to || is.id === v.voyageOrigin || is.id === v.from) return;
      var d = dist(cx, cy, is.parts[0].x, is.parts[0].y);
      if (d < 4000 || d > DIVERT_RANGE) return;
      out.push({ id: is.id, name: is.name, dist: d, cells: d / (World.CELL || 50000), island: is });
    });
    out.sort(function (a, b) { return a.dist - b.dist; });
    return out;
  }
  function divertLegMs(len) { return clamp(Math.round(len / DIVERT_PACE * 1000), 7000, 24000); }
  function setZoom(z) {
    var g = g_(); if (!g) return;
    var n = Number(z); if (!isFinite(n)) return;
    g.sailZoom = Math.round(clamp(n, ZOOM_MIN, ZOOM_MAX) * 100) / 100;
  }
  function zoomBy(factor) {
    var g = g_(); if (!g) return;
    setZoom((typeof g.sailZoom === 'number' ? g.sailZoom : 1) * factor);
    if (window.Chiptune) try { Chiptune.sfx('ui'); } catch (e) { }
  }
  function tapNeed() {
    var c = document.getElementById('screen'), r = c ? c.getBoundingClientRect() : null;
    var s = r && r.width ? r.width / ((window.Viewport && Viewport.w) || W) : 1;
    return Math.max(24, Math.min(80, Math.ceil(46 / Math.max(0.2, s))));
  }
  function addPanelBtn(x, y, w, h, fn) { panelBtns.push({ x: x, y: y, w: w, h: h, fn: fn }); }

  function divert(islandId) {
    var g = g_(), v = crew();
    if (!g || !v || v.status !== 'sailing') return false;
    if (v.divert) { if (window.Game && Game.toast) Game.toast('ALREADY DIVERTED', 'grey'); return false; }
    var is = World.islandById(islandId); if (!is || is.decor || !dioramaSlug(is)) return false;
    var cand = nearbyIslands(), ok = false;
    for (var i = 0; i < cand.length; i++) if (cand[i].id === islandId) { ok = true; break; }
    if (!ok) { if (window.Game && Game.toast) Game.toast('THAT ISLAND IS NOT NEARBY', 'grey'); return false; }
    var now = Date.now();
    var start = { x: g.sloop.x, y: g.sloop.y };
    if (!water(start.x, start.y)) start = waterNear(start.x, start.y, 900);
    var goal = islandPoint(is);
    if (!goal) return false;
    var route = planRoute(start, goal);
    if (!route || !route.pts || route.pts.length < 2) {
      if (window.Game && Game.toast) Game.toast('NO CLEAR WATER COURSE TO ' + is.name, 'red');
      return false;
    }
    /* the optional-encounter card never sits on top of a diversion */
    if (prompt) {
      if (!v.eventDone) v.eventDone = {};
      v.eventDone[prompt.i] = 1;
      prompt = null;
    }
    var leg = divertLegMs(route.len);
    v.divert = {
      islandId: is.id, name: is.name, phase: 'enroute',
      startedAt: now, arriveAt: now + leg, legMs: leg, lastTick: now,
      route: route.pts, routeLen: Math.max(1, route.len),
      elapsed: Math.max(0, now - (v.startedAt || now))
    };
    g.sloop.x = start.x; g.sloop.y = start.y;
    var first = route.pts[1] || goal;
    g.sloop.angle = Math.atan2(first.y - start.y, first.x - start.x);
    g.sloop.sail = 2;
    g.sloop.speed = Math.max(1, route.len / (leg / 1000));
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    g.mode = 'sail'; g.state = 'play';
    g.deckConcertina = 0; g.deckHold = false; g.hotspots = [];
    if (window.Crew) Crew.save();
    if (window.Game && Game.save) Game.save();
    if (window.Game && Game.toast) Game.toast('DIVERTING TO ' + is.name + '  ' + Math.ceil(leg / 1000) + 'S', 'gold');
    if (window.Chiptune) try { Chiptune.sfx('sail'); } catch (e) { }
    return true;
  }

  function resumeCourse() {
    var g = g_(), v = crew();
    if (!g || !v || !v.divert) return false;
    tick(0);
    var d = v.divert, now = Date.now();
    var to = destIsland(v);
    var goal = to ? islandPoint(to) : v.destPoint;
    var start = { x: g.sloop.x, y: g.sloop.y };
    if (!water(start.x, start.y)) start = waterNear(start.x, start.y, 900);
    var route = goal ? planRoute(start, goal) : null;
    if (!route || !route.pts || route.pts.length < 2) {
      if (window.Game && Game.toast) Game.toast('NO CLEAR WATER COURSE TO ' + (to ? to.name : 'PORT'), 'red');
      return false;
    }
    var remain = Math.max(1000, v.arrivalAt - now);
    v.worldPath = route.pts; v.routeLen = Math.max(1, route.len); v.destPoint = goal;
    v.startedAt = now; v.arrivalAt = now + remain;
    v.voyageStartMs = now; v.voyageEtaMs = v.arrivalAt;
    if (d.elapsed && v.nextCatchMs) v.nextCatchMs = Math.max(1000, v.nextCatchMs - d.elapsed);
    v.divert = null;
    g.mode = 'sail'; g.state = 'play'; g.deckConcertina = 0; g.deckHold = false; g.hotspots = [];
    g.sloop.x = start.x; g.sloop.y = start.y; g.sloop.sail = 2;
    var first = route.pts[1] || goal;
    g.sloop.angle = Math.atan2(first.y - start.y, first.x - start.x);
    g.sloop.speed = Math.min(80, Math.max(1, route.len / Math.max(1, remain / 1000)));
    g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
    if (window.Crew) Crew.save();
    if (window.Game && Game.save) Game.save();
    if (window.Game && Game.toast) Game.toast('COURSE RESUMED TO ' + v.toName, 'gold');
    if (window.Chiptune) try { Chiptune.sfx('sail'); } catch (e) { }
    return true;
  }

  function goAshore() {
    var g = g_(), v = crew();
    if (!g || !v || !v.divert) return false;
    var d = v.divert;
    if (d.phase !== 'landfall' && d.phase !== 'ashore') return false;
    if (!window.IslandDiorama || !IslandDiorama.enterForIsland(d.islandId)) {
      if (window.Game && Game.toast) Game.toast('NO LANDING AT ' + d.name, 'grey');
      return false;
    }
    d.phase = 'ashore';
    if (window.Crew) Crew.save();
    if (window.Game && Game.save) Game.save();
    return true;
  }

  function landfallPending() {
    var v = crew();
    return !!(v && v.divert && (v.divert.phase === 'landfall' || v.divert.phase === 'ashore'));
  }
  function landfallOpen() {
    var g = g_(), v = crew();
    if (!g || !v || !v.divert || g.state !== 'play' || g.mode !== 'sail') return false;
    return v.divert.phase === 'landfall' || v.divert.phase === 'ashore';
  }
  function tapPanel(vx, vy) {
    if (!landfallOpen()) return false;
    var need = tapNeed(), near = null, nearD = 1e9;
    for (var i = 0; i < panelBtns.length; i++) {
      var b = panelBtns[i];
      if (vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h) { b.fn(); return true; }
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      var w = Math.max(b.w, need), hh = Math.max(b.h, need);
      if (vx >= cx - w / 2 && vx <= cx + w / 2 && vy >= cy - hh / 2 && vy <= cy + hh / 2) {
        var d = (vx - cx) * (vx - cx) + (vy - cy) * (vy - cy);
        if (d < nearD) { nearD = d; near = b; }
      }
    }
    if (near) near.fn();
    return true;
  }
  function panelAction(key) {
    if (!landfallOpen()) return false;
    if (key === 'a') { goAshore(); return true; }
    if (key === 'b') { resumeCourse(); return true; }
    return false;
  }

  function originIsland(v) { return World.islandById(v.voyageOrigin || v.from); }
  function destIsland(v) { return World.islandById(v.voyageDest || v.to); }

  /* Set the ship on the route and make the voyage the source of truth. */
  function begin(v, keepPos) {
    var g = g_(); if (!g || !v) return false;
    var from = originIsland(v), to = destIsland(v);
    if (!from || !to) return false;
    /* keepPos: the course starts from open water (a cancelled course), so the sloop stays where she floats */
    var start = (water(g.sloop.x, g.sloop.y) && (keepPos || dist(g.sloop.x, g.sloop.y, from.parts[0].x, from.parts[0].y) < 2600))
      ? { x: g.sloop.x, y: g.sloop.y } : islandPoint(from);
    var goal = islandPoint(to);
    var route = planRoute(start, goal);
    if (!route || !route.pts || route.pts.length < 2) return false;
    v.worldPath = route.pts; v.routeLen = Math.max(1, route.len);
    v.originPoint = start; v.destPoint = goal;
    v.voyageStartMs = v.startedAt; v.voyageEtaMs = v.arrivalAt;
    v.voyageOrigin = from.id; v.voyageDest = to.id;
    v.autoAnchor = true;
    if (!v.passiveCatchLog) v.passiveCatchLog = [];
    if (v.nextCatchMs === undefined) v.nextCatchMs = 6 * 60 * 1000;
    if (window.Crew) Crew.save();
    if (v.status === 'sailing') {
      g.mode = 'sail';
      g.sloop.x = start.x; g.sloop.y = start.y;
      var firstLeg = v.worldPath[1] || goal;
      g.sloop.angle = Math.atan2(firstLeg.y - start.y, firstLeg.x - start.x);
      g.sloop.sail = 2; g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
      if (window.Game && Game.toast) { Game.toast('COURSE SET: ' + String(to.name || '').replace(/^THE GLORIOUS\s+/i, ''), 'gold'); Game.toast('ETA ' + fmt(v.arrivalAt - Date.now()), 'steel'); }
    }
    tick(0);
    return true;
  }

  function catches(v, elapsed) {
    if (!v.passiveCatchLog) v.passiveCatchLog = [];
    var next = v.nextCatchMs || (6 * 60 * 1000);
    var n = 0;
    while (elapsed >= next && v.passiveCatchLog.length < 9) {
      var pool = window.Fishing && Fishing.SPECIES ? Fishing.SPECIES : null;
      var name = 'STERN-LINE FISH';
      if (pool && pool.length) {
        var reg = World.regionAt(v.destPoint ? v.destPoint.x : 0, v.destPoint ? v.destPoint.y : 0);
        var p2 = pool.filter(function (s) { return s.region === reg || s.region === 'all'; });
        if (!p2.length) p2 = pool;
        name = p2[Math.floor(Math.random() * p2.length)].name;
      }
      v.passiveCatchLog.push({ name: name, at: Date.now() - (elapsed - next) });
      next += 6 * 60 * 1000; n++;
    }
    v.nextCatchMs = next;
    if (n && window.Game && Game.toast) Game.toast('STERN LINE: ' + v.passiveCatchLog[v.passiveCatchLog.length - 1].name, 'teal');
  }

  /* The route ends outside the island's bounds, which can be too far out for [A] to land.
     Ease in toward the island until the shore is comfortably in reach. */
  function anchorage(p, is) {
    if (!p || !is || !is.parts) return p;
    var tx = is.parts[0].x, ty = is.parts[0].y, d = Math.hypot(tx - p.x, ty - p.y);
    var q = p;
    for (var s = 0; s <= d; s += 8) {
      var x = p.x + (tx - p.x) * (s / (d || 1)), y = p.y + (ty - p.y) * (s / (d || 1));
      if (!water(x, y)) break;
      q = { x: x, y: y };
      if (World.nearestLand(x, y, 110) || World.nearestShore(x, y, 115)) break;
    }
    return q;
  }
  function arrive(v, g) {
    if (!v || v.arrivedLogged) return;
    v.arrivedLogged = true;
    prompt = null;   /* a sea event left unanswered does not follow her into port */
    var p = anchorage(v.destPoint || islandPoint(destIsland(v)), destIsland(v)) || { x: g.sloop.x, y: g.sloop.y };
    v.destPoint = p;
    g.sloop.x = p.x; g.sloop.y = p.y; g.sloop.sail = 0; g.sloop.speed = 0;
    g.mode = 'sail'; g.cam.x = p.x; g.cam.y = p.y;
    v.voyageEtaMs = v.arrivalAt;
    v.arrivalLog = {
      fromName: v.fromName, toName: v.toName, cells: v.chartCells || 0,
      minutes: Math.round((v.arrivalAt - v.startedAt) / 60000),
      catches: (v.passiveCatchLog || []).slice(), trim: v.sailTrim || 0,
      weather: v.weather || 'FAIR WINDS', at: Date.now()
    };
    if (window.Crew) { Crew.save(); }
    if (window.Game && Game.save) Game.save();
    if (g.state === 'play' || g.state === 'deck' || g.state === 'cinematic' || g.state === 'map') g.state = LOG_STATE;
    if (window.Game && Game.toast) Game.toast('ANCHOR DOWN AT ' + v.toName, 'gold');
    if (window.Chiptune) try { Chiptune.sfx('anchor'); } catch (e) { }
  }

  /* The game save is only written once play starts, so a voyage that arrived while the app was closed
     is applied to the ship at boot but never saved. Loading the older save must not put her back. */
  function reconcile(savedAt) {
    var g = g_(), v = crew();
    if (!g || !v) return;
    if ((v.status === 'landfall' || v.status === 'done') && v.arrivedLogged && v.arrivalLog && (v.arrivalLog.at || 0) > (savedAt || 0)) {
      var p = v.destPoint || (destIsland(v) ? islandPoint(destIsland(v)) : null);
      if (p) { g.sloop.x = p.x; g.sloop.y = p.y; g.sloop.sail = 0; g.sloop.speed = 0; g.mode = 'sail'; if (g.cam) { g.cam.x = p.x; g.cam.y = p.y; } }
      return true;
    }
    return false;
  }

  var lastSave = 0;
  var prompt = null;
  var ENCOUNTERS = [
    { name: 'DRIFTING FLOTSAM', idx: 0, at: 0.30 },
    { name: 'GULLS OVER A WRECK', idx: 0, at: 0.52 },
    { name: 'ROAMING SKELETON SLOOP', idx: 1, at: 0.68 },
    { name: 'MEGALODON FIN', idx: 1, at: 0.82 },
    { name: 'SUDDEN SQUALL', idx: 2, at: 0.44 }
  ];
  function scheduleEvent(v) {
    if (prompt || document.hidden || (v && v.divert)) return;
    var g = g_(); if (!g || (g.state !== 'play' && g.state !== 'deck')) return;
    if (!v.eventDone) v.eventDone = {};
    var p = (Date.now() - v.startedAt) / Math.max(1, v.arrivalAt - v.startedAt);
    for (var i = 0; i < ENCOUNTERS.length; i++) {
      var e = ENCOUNTERS[i];
      if (v.eventDone[i] || p < e.at) continue;
      prompt = { i: i, idx: e.idx, name: e.name, until: Date.now() + 15000 };
      if (window.Game && Game.toast) Game.toast(e.name + '! [A] ENGAGE  [B] SAIL PAST', 'gold');
      return;
    }
  }
  function eventPrompt() { return prompt; }
  function engageEvent() {
    var v = crew(), p = prompt; if (!v || !p) return false;
    prompt = null;
    if (v.status !== 'sailing') return false;
    if (!v.eventDone) v.eventDone = {};
    v.eventDone[p.i] = 1;
    if (window.Crew) Crew.save();
    if (window.Extras && Extras.open) {
      Extras.open('live', { idx: p.idx, vid: v.id, mate: false });
      return true;
    }
    return false;
  }
  function passEvent() {
    var v = crew(), p = prompt; if (!v || !p) return false;
    prompt = null;
    if (!v.eventDone) v.eventDone = {};
    v.eventDone[p.i] = 1;
    if (window.Crew) Crew.save();
    if (window.Game && Game.toast) Game.toast('HELD COURSE PAST THE ' + p.name, 'teal');
    return true;
  }
  /* Top-docked ribbon in the shared Horizon grammar: compact at the top of the screen, never a centre card.
     Mobile landscape keeps the ribbon left of the DOM top-right keys; portrait runs the full width. */
  function topRibbon(ctx, g, spec, hot) {
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H, port = !!(V && V.portrait), mob = !!(V && V.mobile);
    var lim = port ? vw : (mob ? Math.min(vw, (g && g.hudRight) || vw) : Math.min(vw, 540));
    if (window.Horizon && Horizon.ribbon) return Horizon.ribbon(ctx, { vw: lim, vh: vh, port: port }, spec, hot);
    /* fallback (Horizon not loaded): one small top plate with tappable buttons */
    Art.panel(ctx, 8, 6, lim - 16, 40, 'hud');
    Art.text(ctx, spec.title || '', 18, 12, { color: 'gold', shadow: 'dark' });
    Art.text(ctx, spec.line2 || '', 18, 26, { color: 'white', shadow: 'dark' });
    var bx = lim - 126;
    for (var i = 0; i < (spec.buttons || []).length; i++) {
      var b = spec.buttons[i];
      Art.panel(ctx, bx, 10, 112, 32, b.primary ? 'parch' : 'hud');
      Art.text(ctx, b.label, bx + 56, 22, { color: b.primary ? 'ink' : 'gold', align: 'center', shadow: b.primary ? null : 'dark' });
      hot.push({ x: bx, y: 10, w: 112, h: 32, fn: b.fn });
      bx -= 118;
    }
    return { x: 8, y: 6, w: lim - 16, h: 40 };
  }
  function drawEventBanner(ctx) {
    if (!prompt) return [];
    var hot = [];
    var g = g_() || {};
    var V = window.Viewport, mob = !!(V && V.mobile);
    var left = Math.max(0, prompt.until - Date.now());
    var line = 'OPTIONAL ENCOUNTER  ' + Math.ceil(left / 1000) + 'S';
    var spec = {
      title: '[!] ' + prompt.name,
      line2: line,
      portLines: [line],
      buttons: [{ label: '[A] ENGAGE', primary: true, fn: engageEvent }, { label: '[B] SAIL PAST', fn: passEvent }]
    };
    if (!mob && V) { ctx.fillStyle = 'rgba(6,10,16,.34)'; ctx.fillRect(0, 0, V.w, V.h); }
    topRibbon(ctx, g, spec, hot);
    return hot;
  }
  /* Any menu, dialog or overlay over a sailing voyage freezes the picture: the sloop and the
     camera stay where the player last saw them. Timestamps (startedAt/arrivalAt) are Date.now()
     based, so progress, catches and arrival keep running underneath and catch up on close. */
  var wasHeld = false;
  /* Watch views (deck, live chart, cinematic) keep the sloop moving along its route.
     Only menus and dialogs hold the visual world; timestamps catch up when they close. */
  function camHeld(g) {
    if (!g || g.mode !== 'sail') return false;
    return g.state !== 'play' && g.state !== 'deck' && g.state !== 'map' && g.state !== 'cinematic';
  }
  function tickDivert(v, g) {
    var d = v.divert, now = Date.now();
    /* hold the booked voyage at the same remaining time while the sloop is away */
    var shift = Math.max(0, now - (d.lastTick || now));
    if (shift) {
      v.startedAt = (v.startedAt || 0) + shift;
      v.arrivalAt = (v.arrivalAt || 0) + shift;
      if (typeof v.voyageStartMs === 'number') v.voyageStartMs += shift;
      v.voyageEtaMs = v.arrivalAt;
      if (v.encounter && !v.encounter.cleared && v.encounter.at) v.encounter.at += shift;
    }
    d.lastTick = now;
    if ((d.phase === 'landfall' || d.phase === 'ashore') && g.state === 'deck') {
      g.state = 'play'; g.deckConcertina = 0; g.deckHold = false;
    }
    var held = camHeld(g);
    if (d.phase === 'enroute') {
      var p = clamp((now - d.startedAt) / Math.max(1, d.arriveAt - d.startedAt), 0, 1);
      var q = locateOn(d.route, d.routeLen, p);
      if (q && !held) {
        g.sloop.x = q.x; g.sloop.y = q.y; g.sloop.angle = q.a;
        g.sloop.speed = Math.min(80, Math.max(1, d.routeLen / Math.max(1, d.legMs / 1000)));
        g.sloop.sail = 2;
        /* a divert leg runs much faster than a manual sail: keep the lens on the sloop */
        if (g.cam) { g.cam.x = q.x; g.cam.y = q.y; }
      }
      wasHeld = held;
      if (now >= d.arriveAt) {
        var end = d.route[d.route.length - 1];
        d.phase = 'landfall';
        g.sloop.x = end.x; g.sloop.y = end.y; g.sloop.speed = 0; g.sloop.sail = 0;
        if (g.state === 'deck') { g.state = 'play'; g.deckConcertina = 0; g.deckHold = false; }
        if (window.Game && Game.toast) Game.toast('LANDFALL: ' + d.name, 'gold');
        if (window.Chiptune) try { Chiptune.sfx('anchor'); } catch (e) { }
        if (window.Crew) Crew.save();
        if (window.Game && Game.save) Game.save();
      }
    } else if (d.phase === 'ashore') {
      wasHeld = held;
      if (g.sloop) { g.sloop.speed = 0; g.sloop.sail = 0; }
    } else {
      wasHeld = held;
    }
    if (now - lastSave > 8000) { lastSave = now; if (window.Crew) Crew.save(); }
  }
  function tick(dt) {
    var g = g_(); if (!g || !window.Crew) return;
    var v = crew(); if (!v) return;
    if (v.status === 'sailing' || v.status === 'under_attack' || v.status === 'landfall') {
      if (!v.divert && (!v.worldPath || !v.routeLen)) {
        if (v.status === 'sailing') begin(v);
        else if (v.status === 'landfall') arrive(v, g);
      }
    }
    if (v.divert && v.status === 'sailing') {
      tickDivert(v, g);
    } else if (v.status === 'sailing') {
      var now = Date.now();
      var elapsed = now - (v.startedAt || v.voyageStartMs || now);
      var dur = Math.max(1, (v.arrivalAt - v.startedAt) || v.durationMs || 1);
      var p = clamp(elapsed / dur, 0, 1);
      var q = locate(v, p);
      var held = camHeld(g);
      if (q && !held) {
        g.sloop.x = q.x; g.sloop.y = q.y; g.sloop.angle = q.a;
        /* a long voyage is a slow, visible drift; the clock is the real engine */
        g.sloop.speed = Math.min(80, Math.max(1, v.routeLen / Math.max(1, dur / 1000)));
        g.sloop.sail = 2;
        /* a menu just closed: the wall clock moved the route on while the picture stood still,
           so the lens jumps straight onto the sloop instead of gliding across open water */
        if (wasHeld && g.cam) { g.cam.x = q.x; g.cam.y = q.y; }
      }
      wasHeld = held;
      catches(v, elapsed);
      scheduleEvent(v);
      if (prompt && Date.now() > prompt.until) passEvent();
      if (now >= v.arrivalAt) {
        Crew.tickVoyage();
        syncVoyageState();
        var v2 = crew();
        if (v2 && v2.status === 'landfall') arrive(v2, g);
      }
      if (now - lastSave > 8000) { lastSave = now; if (window.Crew) Crew.save(); }
    } else if (v.status === 'landfall' && !v.arrivedLogged) {
      arrive(v, g);
    }
    if (v.status === 'under_attack' && !v.attackToasted) {
      v.attackToasted = true;
      if (window.Game && Game.toast) Game.toast('CREW SOS: A SHIP CLOSES ON YOUR COURSE', 'red');
    }
    if (v.status === 'sailing') v.attackToasted = false;
  }

  /* Crew.tickVoyage only delivers cargo when the clock passes; this lets the chart show the
     new state at once after a simulated or offline jump. */
  function syncVoyageState() {
    try { if (window.Game && Game.g) { var v = crew(); if (v && v.status === 'landfall' && v.cargo && v.cargo.length) { /* cargo is synced by game.syncVoyage */ } } } catch (e) { }
  }

  /* The HUD/chart helpers. */
  function active() { var v = crew(); return !!(v && (v.status === 'sailing' || v.status === 'under_attack' || v.status === 'landfall')); }
  function sailing() { var v = crew(); return !!(v && v.status === 'sailing'); }
  function remaining(v) { return v ? Math.max(0, v.arrivalAt - Date.now()) : 0; }
  function bearing(v) {
    if (!v || !v.destPoint) return 'N';
    var g = g_(); if (!g) return 'N';
    var a = Math.atan2(v.destPoint.y - g.sloop.y, v.destPoint.x - g.sloop.x);
    var d = ((a * 180 / Math.PI) + 90 + 360) % 360;
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  }

  function trim() {
    var v = crew(); if (!v || v.status !== 'sailing') return false;
    if (window.Crew && Crew.applyTailwind && Crew.applyTailwind(v.id)) {
      if (window.Game && Game.toast) Game.toast('SAILS TRIMMED: ETA -15%', 'gold');
      return true;
    }
    return false;
  }

  function setCinematic(on) {
    var g = g_(); if (!g) return;
    if (on) {
      if (!sailing()) { if (window.Game && Game.toast) Game.toast('NO EXPEDITION UNDERWAY', 'grey'); return; }
      g.state = 'cinematic';
      g.hotspots = [];
    } else if (g.state === 'cinematic') {
      g.state = 'play';
      if (g.sloop && g.cam) { g.cam.x = g.sloop.x; g.cam.y = g.sloop.y; }
    }
  }

  function chartIslandAt(mx, my) {
    if (window.UI && UI.chartIslandAt) return UI.chartIslandAt(mx, my);
    var g = g_(), m = g && g.chartMap;
    if (!m) return null;
    var best = null, bd = 18;
    World.islands.forEach(function (is) {
      if (is.decor) return;
      var cx = m.vx + (is.parts[0].x / World.SIZE) * m.vs, cy = m.vy + (is.parts[0].y / World.SIZE) * m.vs;
      var d = Math.hypot(cx - mx, cy - my);
      if (d < bd) { bd = d; best = is; }
    });
    return best;
  }

  /* Nearest charted port to the live ship position; Sail To and the preview ETA share it. */
  function currentPort() {
    var g = g_(); if (!g || !g.sloop) return null;
    var from = (g.currentIsland && g.currentIsland) || World.islandAt(g.sloop.x, g.sloop.y);
    if (!from) {
      var bd = 1e9;
      World.islands.forEach(function (is) {
        if (is.decor) return;
        var d = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
        if (d < bd) { bd = d; from = is; }
      });
    }
    return from;
  }
  /* Live voyage estimate shown in the Island Preview Popup. Uses the same Crew.durationFor
     pace as startCourse(), so the preview ETA and the timed voyage agree. */
  function estimate(toId) {
    var g = g_(), to = World.islandById(toId);
    if (!g || !to) return null;
    var v = crew(), from = currentPort();
    var sailing = !!(v && (v.status === 'sailing' || v.status === 'under_attack'));
    var landfallCargo = !!(v && v.status === 'landfall' && v.cargo && v.cargo.length);
    var same = !!(from && from.id === to.id);
    var dur = 0, cells = 0;
    if (window.Crew && Crew.durationFor && from) {
      dur = Crew.durationFor(from, to);
      cells = Crew.chartCells ? Crew.chartCells(from, to) : 0;
    }
    return {
      fromId: from ? from.id : null, fromName: from ? from.name : 'OPEN SEA',
      toId: to.id, toName: to.name, ms: dur, cells: +Number(cells || 0).toFixed(1),
      sailing: sailing, underwayTo: sailing && v ? v.toName : '',
      landfallCargo: landfallCargo, same: same,
      underwayToThis: !!(sailing && v && (v.voyageDest === to.id || v.to === to.id)),
      canSail: !!(from && !same && !sailing && !landfallCargo),
      reason: sailing ? 'UNDERWAY TO ' + (v.toName || 'PORT') : same ? 'YOU ARE HERE' : landfallCargo ? 'STOW LANDFALL CARGO FIRST' : ''
    };
  }

  /* aboard with the captain ashore: chart from where the ship lies and hand the course to the crew */
  function guestStart(g, toId) {
    var say = function (m, c) { if (window.Game && Game.toast) Game.toast(m, c); };
    var why = Crew.guestCourseBlock();
    if (why) { say(why, 'grey'); return false; }
    var to = World.islandById(toId), f = Crew.friendById(Crew.boarding().owner), last = f.voyage;
    var from = (last && World.islandById(last.voyageDest || last.to)) || currentPort();
    if (!to || !from || to.id === from.id) { say('SHE IS ALREADY THERE', 'gold'); return false; }
    Crew.guestCourse(from.id, to.id, function (v) {
      var start = { x: g.sloop.x, y: g.sloop.y }, goal = islandPoint(to);
      var route = planRoute(water(start.x, start.y) ? start : islandPoint(from), goal);
      if (!route || !route.pts || route.pts.length < 2) return false;
      v.worldPath = route.pts; v.routeLen = Math.max(1, route.len);
      v.originPoint = route.pts[0]; v.destPoint = goal; v.autoAnchor = true; v.passiveCatchLog = [];
      return true;
    }).then(function () { say('COURSE SET: ' + to.name, 'gold'); }, function (e) { say(e.message, 'red'); });
    g.dialog = null; g.mapTab = 0; g.mapPopup = null; g.mapSel = null; g.hotspots = [];
    g.mapFrom = null; g.chartFollow = false; g.state = 'play';
    return true;
  }

  function startCourse(toId) {
    var g = g_(); if (!g || !toId) return false;
    if (window.Crew && Crew.boarding()) return guestStart(g, toId);
    var v = crew();
    if (v && (v.status === 'sailing' || v.status === 'under_attack')) {
      if (window.Game && Game.toast) Game.toast('ALREADY UNDERWAY TO ' + v.toName, 'gold');
      return false;
    }
    if (v && v.status === 'landfall' && v.cargo && v.cargo.length) {
      if (window.Game && Game.toast) Game.toast('STOW THE LANDFALL CARGO FIRST', 'red');
      return false;
    }
    if (v && v.status === 'landfall') { v.status = 'done'; if (window.Crew) Crew.save(); }
    var from = currentPort();
    if (!from) return false;
    var to = World.islandById(toId); if (!to) return false;
    var openWater = !World.islandAt(g.sloop.x, g.sloop.y);
    /* arrival anchors the sloop just off the shore, which reads as open water: she is still there */
    var berth = islandPoint(to);
    if (berth && dist(g.sloop.x, g.sloop.y, berth.x, berth.y) < 400) {
      if (window.Game && Game.toast) Game.toast('YOU ARE ALREADY AT ' + to.name, 'gold');
      return false;
    }
    if (openWater && from.id === to.id) {
      /* adrift nearest the target (a cancelled course): sail on from the next nearest charted island */
      var alt = null, bd = 1e9;
      World.islands.forEach(function (is) {
        if (is.decor || is.id === to.id || !is.parts || !is.parts[0]) return;
        var d = dist(g.sloop.x, g.sloop.y, is.parts[0].x, is.parts[0].y);
        if (d < bd) { bd = d; alt = is; }
      });
      if (alt) from = alt;
    }
    if (from.id === to.id) {
      if (window.Game && Game.toast) Game.toast('YOU ARE ALREADY AT ' + to.name, 'gold');
      return false;
    }
    var fac = ['hoarders', 'souls', 'merchant'][(g.maps ? g.maps.length : 0) % 3];
    var prev = v;
    var v2 = window.Crew.startVoyage(from.id, fac, to.id);
    if (!v2 || v2.voyageDest !== to.id) return false;
    if (!begin(v2, openWater)) {
      if (window.Crew && Crew.S) { Crew.S.voyage = prev || null; Crew.save(); }
      if (window.Game && Game.toast) Game.toast('NO CLEAR WATER COURSE TO ' + to.name, 'red');
      return false;
    }
    g.dialog = null; g.mapTab = 0;
    g.mapPopup = null; g.mapSel = null; g.hotspots = [];
    g.mapFrom = null; g.chartFollow = false;
    /* phones open the live 3/4 sea watch view while the course runs; desktop keeps the helm view */
    if (window.Viewport && Viewport.mobile) {
      g.state = 'deck'; g.deckConcertina = 0; g.deckHold = false;
    } else {
      g.state = 'play';
    }
    return true;
  }

  /* Cancel a sailing course. Menus freeze the sloop's picture while the clock keeps running, so the ship
     is placed on the route at the position the clock says she has reached, then left right there. */
  function cancelCourse() {
    var g = g_(); if (!g || !window.Crew || !Crew.cancelVoyage) return false;
    var v = crew();
    if (!v || v.status !== 'sailing' || Date.now() >= v.arrivalAt) return false;
    var dur = Math.max(1, (v.arrivalAt - v.startedAt) || v.durationMs || 1);
    var p = clamp((Date.now() - (v.startedAt || v.voyageStartMs || Date.now())) / dur, 0, 1);
    var q = locate(v, p);
    if (q) { g.sloop.x = q.x; g.sloop.y = q.y; g.sloop.angle = q.a; if (g.cam) { g.cam.x = q.x; g.cam.y = q.y; } }
    g.sloop.sail = 0; g.sloop.speed = 0;
    wasHeld = false; prompt = null;
    if (!Crew.cancelVoyage()) return false;
    if (window.Game && Game.save) Game.save();
    if (window.Game && Game.toast) Game.toast('COURSE CANCELLED. HOLDING HER WATER', 'gold');
    return true;
  }

  /* ---- drawing ---- */
  function drawRouteOnChart(ctx, g, x, y, size) {
    var v = crew(); if (!v || !v.worldPath || !v.worldPath.length) return;
    if (v.status !== 'sailing' && v.status !== 'under_attack' && v.status !== 'landfall') return;
    ctx.fillStyle = 'rgba(249,199,79,.78)';
    for (var i = 1; i < v.worldPath.length; i++) {
      var ax = x + (v.worldPath[i - 1].x / World.SIZE) * size, ay = y + (v.worldPath[i - 1].y / World.SIZE) * size;
      var bx = x + (v.worldPath[i].x / World.SIZE) * size, by = y + (v.worldPath[i].y / World.SIZE) * size;
      var n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (var k = 0; k < n; k++) {
        if ((k + i) % 2) continue;
        ctx.fillRect(Math.round(ax + (bx - ax) * k / n), Math.round(ay + (by - ay) * k / n), 1, 1);
      }
    }
    if (v.destPoint) {
      var dx = x + (v.destPoint.x / World.SIZE) * size, dy = y + (v.destPoint.y / World.SIZE) * size;
      ctx.fillStyle = '#14100c'; ctx.fillRect(Math.round(dx) - 3, Math.round(dy) - 3, 7, 7);
      ctx.fillStyle = '#f9c74f'; ctx.fillRect(Math.round(dx) - 2, Math.round(dy) - 2, 5, 1); ctx.fillRect(Math.round(dx) - 2, Math.round(dy) + 2, 5, 1); ctx.fillRect(Math.round(dx) - 2, Math.round(dy) - 2, 1, 5); ctx.fillRect(Math.round(dx) + 2, Math.round(dy) - 2, 1, 5);
    }
  }

  function drawChartLegend(ctx, g) {
    var v = crew();
    if (v && v.status === 'sailing') {
      Art.text(ctx, 'COURSE TO ' + v.toName + '  ' + fmt(remaining(v)) + '  BEARING ' + bearing(v), 168, 292, { color: 'gold', align: 'center', shadow: 'dark' });
    } else {
      Art.text(ctx, 'TAP AN ISLAND TO PREVIEW   T1 ISLET  T2 PORT  T3 GREAT ISLE', 168, 292, { color: 'teal', align: 'center', shadow: 'dark' });
    }
  }

  function oceanTint(g) {
    var h = new Date().getHours();
    if (h >= 19 || h < 6) return 'rgba(8,14,38,.38)';
    if (h >= 17) return 'rgba(255,120,52,.12)';
    if (h < 8) return 'rgba(255,196,120,.07)';
    return null;
  }

  function drawCinematic(ctx, g) {
    var v = crew();
    var hot = [];
    if (!v) { return hot; }
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || H;
    var ox = Math.max(0, Math.round((vw - W) / 2)), oy = Math.max(0, Math.round((vh - H) / 2));
    var hour = new Date().getHours(), nightC = hour >= 19 || hour < 6;
    var drewCine = false;
    /* 3/4 OPEN-OCEAN SAILING: the first-person helm cutaway is retired. Flat GBA sea fills the whole
       viewport and the captain's 3-layer 3/4 ship runs before the wind with cycling billow frames. */
    if (window.ShipRaster && ShipRaster.seaScene) {
      ShipRaster.seaScene(ctx, g.time, { w: vw, h: vh, horizon: oy + 96, night: nightC, storm: null });
      ctx.save();
      ctx.translate(ox, oy);
      ShipRaster.gulls(ctx, g.time, 96, W);
      var specC = Cosmetics.shipSpec(), bobC = Math.round(Math.sin(g.time * 2.1) * 1);
      /* per-hull waterline seat, foam wash and wake trailing off the stern */
      ShipRaster.water(ctx, specC, 240, 230 + bobC, 1.15, { flip: false, wake: 1 });
      drewCine = ShipRaster.draw(ctx, specC, 240, 230 + bobC, 1.15, { mode: 'sail', frame: ShipRaster.frame(g.time * 1.25), flip: false, crew: (window.Cosmetics && Cosmetics.framePal) ? Cosmetics.framePal() : null });
      ctx.restore();
    } else if (window.Px && Px.ready && Px.ready()) {
      /* legacy fallback until the raster sprites decode */
      Px.scene(ctx, {
        t: g.time, weather: Px.weatherFor(v), cam: 0,
        livery: (Cosmetics.LIVERIES && Art.LIVERIES[Cosmetics.shipSpec().livery]) || Art.LIVERIES[0],
        spec: Cosmetics.shipSpec(), cosmetics: Crew.me ? Crew.me().cosmetics : {},
        mate: v.firstMate || null, noBarrels: true
      });
    } else {
      ctx.fillStyle = '#184e77'; ctx.fillRect(0, 0, vw, vh);
    }
    var tint = oceanTint(g);
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, vw, vh); }
    if (nightC) {
      for (var s = 0; s < 26; s++) {
        ctx.fillStyle = s % 4 ? 'rgba(244,236,216,.60)' : 'rgba(202,240,248,.9)';
        ctx.fillRect((s * 97 + 31) % vw, oy + (s * 53 + 11) % 90, 1, 1);
      }
    }
    ctx.save();
    ctx.translate(ox, oy);
    /* watermark: ETA and bearing, never controls */
    Art.panel(ctx, 130, 8, 220, 25, 'dark');
    Art.text(ctx, 'ETA ' + fmt(remaining(v)) + '   BEARING ' + bearing(v) + '   ' + (v.chartCells || 0).toFixed(1) + ' CELLS', 240, 14, { color: 'gold', align: 'center', shadow: 'dark' });
    Art.text(ctx, v.fromName + '  >  ' + v.toName, 240, 26, { color: 'white', align: 'center', shadow: 'dark' });
    if (v.passiveCatchLog && v.passiveCatchLog.length) Art.text(ctx, 'CATCH ' + v.passiveCatchLog.length, 458, 92, { color: 'teal', align: 'right', shadow: 'dark' });
    Art.text(ctx, '[TAP] RESTORE CONTROLS', 240, 294, { color: 'teal', align: 'center', shadow: 'dark' });
    Art.panel(ctx, 12, 274, 82, 16, 'dark'); Art.text(ctx, 'WATCH', 53, 279, { color: 'white', align: 'center', shadow: 'dark' });
    hot.push({ x: ox + 12, y: oy + 274, w: 82, h: 16, act: 'deck' });
    Art.panel(ctx, 386, 274, 82, 16, 'dark'); Art.text(ctx, 'TRIM', 427, 279, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: ox + 386, y: oy + 274, w: 82, h: 16, fn: function () { trim(); } });
    ctx.restore();
    hot.push({ x: 0, y: 0, w: vw, h: vh, act: 'cinemaoff' });
    return hot;
  }

  /* CAPTAIN'S VOYAGE LOG: on phones the ledger fills the screen (header plaque, full parchment
     sheet, bottom CLOSE plate) instead of a 480x320 cabinet with empty grid below it. */
  function drawLog(ctx, g) {
    var v = crew();
    var l = v && v.arrivalLog;
    var hot = [];
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H;
    var mob = !!(V && V.mobile), port = !!(V && V.portrait);
    var clip = function (s, n) { return window.Viewport && Viewport.clipText ? Viewport.clipText(String(s === undefined || s === null ? '' : s), n) : String(s === undefined || s === null ? '' : s); };
    if (!mob) {
      ctx.fillStyle = 'rgba(6,10,16,.78)'; ctx.fillRect(0, 0, vw, vh);
      Art.panel(ctx, 44, 34, 392, 252, 'parch');
      Art.text(ctx, "CAPTAIN'S VOYAGE LOG", 240, 44, { color: 'ink', align: 'center', shadow: null });
      Art.text(ctx, 'ANCHOR DOWN AT ' + (v ? v.toName : 'PORT'), 240, 58, { color: 'brown', align: 'center', shadow: null });
      if (!l) {
        Art.text(ctx, 'THE LOG IS STILL WET. SAIL ON.', 240, 132, { color: 'ink', align: 'center', shadow: null });
      } else {
        var y0 = 80;
        var row0 = function (k, val) { Art.text(ctx, k, 66, y0, { color: 'brown', shadow: null }); Art.text(ctx, val, 410, y0, { color: 'ink', align: 'right', shadow: null }); y0 += 13; };
        row0('FROM', l.fromName);
        row0('CHART RUN', l.cells.toFixed(1) + ' CELLS');
        row0('TIME AT SEA', l.minutes + ' MIN');
        row0('SAIL TRIM', l.trim ? '-' + l.trim + '%' : 'NONE');
        row0('WEATHER', l.weather || 'FAIR WINDS');
        y0 += 4;
        Art.text(ctx, 'STERN-LINE CATCHES', 66, y0, { color: 'brown', shadow: null }); y0 += 12;
        if (!l.catches || !l.catches.length) { Art.text(ctx, 'A QUIET LINE. NO FISH.', 66, y0, { color: 'ink', shadow: null }); y0 += 12; }
        else {
          for (var i = 0; i < l.catches.length && i < 6; i++) {
            Art.text(ctx, '- ' + l.catches[i].name, 72, y0, { color: 'ink', shadow: null });
            y0 += 10;
          }
        }
        y0 += 4;
        Art.text(ctx, 'THE SLOOP IS ANCHORED OFF THE HARBOUR. CARGO WAITS ON DECK.', 240, y0 + 4, { color: 'brown', align: 'center', shadow: null });
      }
      Art.panel(ctx, 176, 264, 128, 18, 'dark');
      Art.text(ctx, '[A] CLOSE LOG', 240, 269, { color: 'gold', align: 'center', shadow: 'dark' });
      hot.push({ x: 0, y: 0, w: W, h: H, act: 'logclose' });
      return hot;
    }
    var catches = (l && l.catches) || [];
    ctx.fillStyle = 'rgba(6,10,16,.88)'; ctx.fillRect(0, 0, vw, vh);
    if (port) {
      var sx = 8, sy = 150, sw = vw - 16, sh = Math.max(220, vh - sy - 104);
      Art.panel(ctx, 8, 70, vw - 16, 72, 'hud');
      Art.text(ctx, "CAPTAIN'S VOYAGE LOG", 22, 84, { color: 'gold', scale: 2, shadow: 'dark' });
      Art.text(ctx, clip('ANCHOR DOWN AT ' + (v ? v.toName : 'PORT'), 34), 22, 110, { color: 'steel', scale: 2, shadow: 'dark' });
      Art.panel(ctx, sx, sy, sw, sh, 'parch');
      if (!l) {
        Art.text(ctx, 'THE LOG IS STILL WET.', vw / 2, sy + Math.round(sh / 2) - 20, { color: 'ink', align: 'center', scale: 2, shadow: null });
        Art.text(ctx, 'SAIL ON.', vw / 2, sy + Math.round(sh / 2) + 6, { color: 'brown', align: 'center', scale: 2, shadow: null });
      } else {
        var y = sy + 20, rowH = 30, lx = sx + 18, rx = sx + sw - 18;
        var prow = function (k, val) {
          Art.text(ctx, k, lx, y, { color: 'brown', scale: 2, shadow: null });
          Art.text(ctx, clip(val, 24), rx, y, { color: 'ink', align: 'right', scale: 2, shadow: null });
          y += rowH;
        };
        prow('FROM', l.fromName);
        prow('CHART RUN', l.cells.toFixed(1) + ' CELLS');
        prow('TIME AT SEA', l.minutes + ' MIN');
        prow('SAIL TRIM', l.trim ? '-' + l.trim + '%' : 'NONE');
        prow('WEATHER', l.weather || 'FAIR WINDS');
        ctx.fillStyle = '#a9743f'; ctx.fillRect(lx, y - 4, sw - 36, 1);
        y += 6;
        Art.text(ctx, 'STERN-LINE CATCHES  ' + catches.length, lx, y, { color: 'brown', scale: 2, shadow: null });
        y += 26;
        var footLines = Art.wrap('THE SLOOP IS ANCHORED OFF THE HARBOUR. CARGO WAITS ON DECK.', 34).slice(0, 2);
        var footH = footLines.length * 18 + 10;
        var avail = (sy + sh - 14 - footH) - y;
        var maxRows = Math.max(1, Math.floor(avail / 20));
        if (!catches.length) { Art.text(ctx, 'A QUIET LINE. NO FISH.', lx + 8, y, { color: 'ink', scale: 2, shadow: null }); }
        else {
          var show = Math.min(catches.length, maxRows > 1 ? maxRows - 1 : maxRows);
          if (catches.length <= maxRows) show = catches.length;
          for (var ci = 0; ci < show; ci++) { Art.text(ctx, clip('- ' + catches[ci].name, 34), lx + 8, y + ci * 20, { color: 'ink', scale: 2, shadow: null }); }
          if (catches.length > show) Art.text(ctx, '+' + (catches.length - show) + ' MORE IN THE HOLD LOG', lx + 8, y + show * 20, { color: 'brown', scale: 2, shadow: null });
        }
        for (var fi = 0; fi < footLines.length; fi++) Art.text(ctx, footLines[fi], vw / 2, sy + sh - 12 - footH + 8 + fi * 18, { color: 'brown', align: 'center', scale: 2, shadow: null });
      }
      Art.panel(ctx, 8, vh - 92, vw - 16, 72, 'hud');
      Art.text(ctx, 'CLOSE LOG', vw / 2, vh - 92 + 29, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      hot.push({ x: 8, y: vh - 92, w: vw - 16, h: 72, act: 'logclose' });
      return hot;
    }
    /* landscape phone: header strip with CLOSE on the right, two-column parchment ledger below */
    Art.panel(ctx, 8, 6, vw - 16, 56, 'hud');
    Art.text(ctx, "CAPTAIN'S VOYAGE LOG", 20, 13, { color: 'gold', scale: 2, shadow: 'dark' });
    Art.text(ctx, clip('ANCHOR DOWN AT ' + (v ? v.toName : 'PORT'), 34), 20, 35, { color: 'steel', scale: 2, shadow: 'dark' });
    Art.panel(ctx, vw - 124, 15, 104, 38, 'dark');
    Art.text(ctx, 'CLOSE', vw - 72, 27, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
    hot.push({ x: vw - 124, y: 15, w: 104, h: 38, act: 'logclose' });
    var ly = 70, lh = vh - ly - 8, mid = 8 + Math.floor((vw - 16) / 2);
    Art.panel(ctx, 8, ly, vw - 16, lh, 'parch');
    if (!l) {
      Art.text(ctx, 'THE LOG IS STILL WET. SAIL ON.', vw / 2, ly + Math.round(lh / 2) - 8, { color: 'ink', align: 'center', scale: 2, shadow: null });
    } else {
      ctx.fillStyle = '#a9743f'; ctx.fillRect(mid, ly + 10, 1, lh - 20);
      var ry = ly + 16, rlh = 30;
      var lrow = function (k, val) {
        Art.text(ctx, k, 20, ry, { color: 'brown', scale: 2, shadow: null });
        Art.text(ctx, clip(val, 16), mid - 14, ry, { color: 'ink', align: 'right', scale: 2, shadow: null });
        ry += rlh;
      };
      lrow('FROM', l.fromName);
      lrow('CHART RUN', l.cells.toFixed(1) + ' CELLS');
      lrow('TIME AT SEA', l.minutes + ' MIN');
      lrow('SAIL TRIM', l.trim ? '-' + l.trim + '%' : 'NONE');
      lrow('WEATHER', l.weather || 'FAIR WINDS');
      var cx0 = mid + 14, cy0 = ly + 16;
      Art.text(ctx, 'STERN-LINE CATCHES  ' + catches.length, cx0, cy0, { color: 'brown', scale: 2, shadow: null });
      cy0 += 28;
      var footL = Art.wrap('THE SLOOP IS ANCHORED OFF THE HARBOUR. CARGO WAITS ON DECK.', 30).slice(0, 2);
      var footH2 = footL.length * 11 + 8;
      var maxR = Math.max(1, Math.floor(((ly + lh - 10 - footH2) - cy0) / 22));
      if (!catches.length) Art.text(ctx, 'A QUIET LINE. NO FISH.', cx0 + 6, cy0, { color: 'ink', scale: 2, shadow: null });
      else {
        var showR = Math.min(catches.length, maxR > 1 ? maxR - 1 : maxR);
        if (catches.length <= maxR) showR = catches.length;
        for (var cj = 0; cj < showR; cj++) Art.text(ctx, clip('- ' + catches[cj].name, 22), cx0 + 6, cy0 + cj * 22, { color: 'ink', scale: 2, shadow: null });
        if (catches.length > showR) Art.text(ctx, '+' + (catches.length - showR) + ' MORE IN THE HOLD LOG', cx0 + 6, cy0 + showR * 22, { color: 'brown', scale: 2, shadow: null });
      }
      for (var fk = 0; fk < footL.length; fk++) Art.text(ctx, footL[fk], cx0 + Math.round((vw - 20 - cx0) / 2), ly + lh - 10 - footH2 + 6 + fk * 11, { color: 'brown', align: 'center', shadow: null });
    }
    return hot;
  }

  /* ---- sea-view chrome: nearby chip row, island markers, zoom and the landfall panel ---- */
  function drawStatusRow(ctx, g, x, y, w, mobile) {
    if (!g || g.state !== 'play' || g.mode !== 'sail') return 0;
    var v = crew(); if (!v || v.status !== 'sailing') return 0;
    var h = mobile ? 54 : 44;
    if (v.divert) {
      var d = v.divert; if (d.phase !== 'enroute') return 0;
      var sec = Math.max(0, Math.ceil((d.arriveAt - Date.now()) / 1000));
      Art.panel(ctx, x, y, w, h, 'hud');
      var right = 'CANCEL >';
      var max1 = Math.max(8, Math.floor((w - 24 - Art.textWidth(right, 2)) / 12));
      Art.text(ctx, Viewport.clipText('DIVERTED: ' + d.name, max1), x + 10, y + 8, { color: 'gold', scale: 2, shadow: 'dark' });
      Art.text(ctx, right, x + w - 10, y + 8, { color: 'white', align: 'right', scale: 2, shadow: 'dark' });
      Art.text(ctx, Viewport.clipText('ARRIVING IN ' + sec + 'S - TAP TO CANCEL', Math.max(10, Math.floor((w - 20) / 6))), x + 10, y + 30, { color: 'steel', shadow: 'dark' });
      g.nearTap = { x: x, y: y, w: w, h: h, fn: function () { resumeCourse(); } };
      return h;
    }
    var near = nearbyIslands(); if (!near.length) return 0;
    var n = near[0];
    Art.panel(ctx, x, y, w, h, 'hud');
    var right2 = 'DIVERT >';
    var max2 = Math.max(8, Math.floor((w - 24 - Art.textWidth(right2, 2)) / 12));
    Art.text(ctx, Viewport.clipText('NEARBY: ' + n.name, max2), x + 10, y + 8, { color: 'gold', scale: 2, shadow: 'dark' });
    Art.text(ctx, right2, x + w - 10, y + 8, { color: 'teal', align: 'right', scale: 2, shadow: 'dark' });
    var sub = (near.length > 1 ? '+' + (near.length - 1) + ' MORE  ' : '') + n.cells.toFixed(1) + ' CELLS - TAP TO DROP ANCHOR';
    Art.text(ctx, Viewport.clipText(sub, Math.max(10, Math.floor((w - 20) / 6))), x + 10, y + 30, { color: 'steel', shadow: 'dark' });
    g.nearTap = { x: x, y: y, w: w, h: h, fn: function () { divert(n.id); } };
    return h;
  }

  function drawMarkers(ctx, g) {
    var v = crew(); if (!v || v.status !== 'sailing' || landfallOpen() || eventPrompt()) return;
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H;
    var mob = !!(V && V.mobile), port = !!(V && V.portrait);
    var z = (window.Game && Game.viewZoom) ? Game.viewZoom() : ((mob ? (V.zoom || 1) : 1) * ((g.spyView ? 0.5 : 1) * (g.sailZoom || 1)));
    if (!z || z < 0.05) return;
    var near = {}, list = nearbyIslands();
    for (var i = 0; i < list.length; i++) near[list[i].id] = 1;
    var diverting = v.divert && v.divert.phase === 'enroute' ? v.divert.islandId : null;
    var pla = mob ? (port ? 224 : 122) : 100;
    if (g.statusBottom) pla = Math.max(pla, g.statusBottom + 6);
    var padTop = g.padTop || vh;
    var plb = mob ? (port ? Math.min(vh - 230, padTop - 16) : Math.min(vh - 118, padTop - 12)) : vh - 52;
    if (plb < pla + 26) plb = pla + 26;
    var maxRight = mob ? (port ? vw - 76 : Math.min(vw - 76, Math.max(200, (g.hudRight || vw) - 8))) : 374;
    /* islands that crowd together nudge down into the next free row instead of overprinting */
    var placed = [];
    /* Returns the y a plate should sit at, or -1 when the lane is full (landscape keeps a single
       row under the status strip): plates never overprint each other or the HUD rows. */
    function placeY(px, py, pw, ph) {
      var y0 = pla, y1 = plb - ph;
      if (y1 < y0) return -1;
      var y = clamp(Math.round(py), y0, y1);
      function hitAt(yy) {
        for (var q = 0; q < placed.length; q++) { var r = placed[q]; if (px < r.x + r.w && px + pw > r.x && yy < r.y + r.h && yy + ph > r.y) return r; }
        return null;
      }
      var hit = hitAt(y);
      while (hit) {
        var ny = hit.y + hit.h + 3;
        if (ny > y1) return -1;
        y = ny; hit = hitAt(y);
      }
      placed.push({ x: px, y: y, w: pw, h: ph });
      return y;
    }
    var seen = {};
    var islands = World.islands || [];
    for (var k = 0; k < islands.length; k++) {
      var is = islands[k]; if (!is || is.decor || !is.parts || !is.parts[0]) continue;
      var cx = vw / 2 + (is.cx - g.cam.x) * z, cy = vh / 2 + (is.cy - g.cam.y) * z;
      var hw = (is.w / 2) * z, hh = (is.h / 2) * z;
      if (cx + hw < 0 || cx - hw > vw || cy + hh < 0 || cy - hh > vh) continue;
      seen[is.id] = 1;
      var here = diverting === is.id;
      var canTap = !!(near[is.id] && !v.divert);
      var label = mob ? Viewport.clipText(is.name, 26) : is.name;
      var hint = here ? 'DIVERTING HERE' : canTap ? 'TAP TO DIVERT >' : '';
      var pw, ph, full = label, m1 = label, m2 = hint;
      if (mob && !port) {
        /* landscape phone: one compact 2x line so plates never collide with the chip row or touch pads */
        full = Viewport.clipText(label, 16) + (here ? '  HERE' : canTap ? '  DIVERT >' : '');
        pw = Math.min(Math.max(140, maxRight - 8), Art.textWidth(full, 2) + 20);
        ph = 26; m1 = full; m2 = '';
      } else if (mob) {
        var wName = Art.textWidth(label, 2), wHint = hint ? Art.textWidth(hint, 2) : 0;
        pw = Math.min(Math.max(120, maxRight - 8), Math.max(wName, wHint) + 24);
        ph = hint ? 52 : 34;
      } else {
        full = label + (here ? '  DIVERTING' : canTap ? '  [DIVERT]' : '');
        if (full.length > 44) full = full.slice(0, 43) + '.';
        pw = Math.min(vw - 16, Art.textWidth(full) + 16);
        ph = 16;
      }
      var topY = vh / 2 + (is.y0 - g.cam.y) * z - ph - 6;
      var px = clamp(Math.round(cx - pw / 2), 8, Math.max(8, maxRight - pw));
      var py = placeY(px, topY, pw, ph);
      if (py < 0) continue;
      Art.panel(ctx, px, py, pw, ph, 'hud');
      if (mob) {
        Art.text(ctx, m1, px + 10, py + (ph > 28 ? 8 : 6), { color: (here || canTap) ? 'gold' : 'white', scale: 2, shadow: 'dark' });
        if (m2) Art.text(ctx, m2, px + 10, py + 30, { color: canTap ? 'teal' : 'steel', scale: 2, shadow: 'dark' });
      } else {
        Art.text(ctx, full, px + 8, py + 5, { color: (here || canTap) ? 'gold' : 'white', shadow: 'dark' });
      }
      if (canTap) {
        (function (iid) {
          g.hotspots.push({ x: px, y: py, w: pw, h: ph, fn: function () { divert(iid); } });
        })(is.id);
      }
    }
    /* nearby islands that sit off screen get an edge plate pointing the way */
    if (v.divert) return;
    for (var n = 0; n < list.length; n++) {
      var it = list[n], ni = it.island;
      if (!ni || seen[ni.id]) continue;
      var nx = vw / 2 + (ni.cx - g.cam.x) * z, ny = vh / 2 + (ni.cy - g.cam.y) * z;
      var elabel = mob ? Viewport.clipText(ni.name, port ? 24 : 15) : ni.name;
      var ehint = mob ? it.cells.toFixed(1) + ' CELLS  DIVERT >' : it.cells.toFixed(1) + ' CELLS  [DIVERT]';
      var epw, eph, efull = elabel + '  ' + ehint, e1 = elabel, e2 = ehint;
      if (mob && !port) {
        efull = elabel + '  ' + it.cells.toFixed(1) + 'C  DIVERT >';
        epw = Math.min(Math.max(140, maxRight - 8), Art.textWidth(efull, 2) + 20);
        eph = 26; e1 = efull; e2 = '';
      } else if (mob) {
        epw = Math.min(Math.max(120, maxRight - 8), Math.max(Art.textWidth(elabel, 2), Art.textWidth(ehint, 2)) + 24);
        eph = 52;
      } else {
        if (efull.length > 44) efull = efull.slice(0, 43) + '.';
        epw = Math.min(vw - 16, Art.textWidth(efull) + 16); eph = 16;
      }
      var ex = clamp(Math.round(nx - epw / 2), 8, Math.max(8, maxRight - epw));
      var ey = placeY(ex, ny - eph / 2, epw, eph);
      if (ey < 0) continue;
      Art.panel(ctx, ex, ey, epw, eph, 'hud');
      if (mob) {
        Art.text(ctx, e1, ex + 10, ey + (eph > 28 ? 7 : 6), { color: 'gold', scale: 2, shadow: 'dark' });
        if (e2) Art.text(ctx, e2, ex + 10, ey + 29, { color: 'teal', scale: 2, shadow: 'dark' });
      } else {
        Art.text(ctx, efull, ex + 8, ey + 5, { color: 'gold', shadow: 'dark' });
      }
      (function (iid) {
        g.hotspots.push({ x: ex, y: ey, w: epw, h: eph, fn: function () { divert(iid); } });
      })(ni.id);
    }
  }

  function drawZoomButtons(ctx, g) {
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H;
    function zb(x, y, w, h, label, factor) {
      Art.panel(ctx, x, y, w, h, 'hud');
      Art.text(ctx, label, x + Math.round(w / 2), y + Math.round((h - 14) / 2), { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      g.hotspots.push({ x: x, y: y, w: w, h: h, fn: function () { zoomBy(factor); } });
    }
    if (V && V.portrait) {
      var s = 56, x = vw - 8 - s, y0 = Math.round(vh * 0.34);
      zb(x, y0, s, s, '-', 0.65);
      zb(x, y0 + s + 6, s, s, '+', 1.55);
    } else if (V && V.landscape) {
      var ls = 54, lx = vw - 8 - ls, ly = 78;
      zb(lx, ly, ls, ls, '-', 0.65);
      zb(lx, ly + ls + 6, ls, ls, '+', 1.55);
    } else {
      zb(382, 288, 44, 24, '-', 0.65);
      zb(430, 288, 44, 24, '+', 1.55);
    }
  }

  /* LANDFALL: a compact top-docked ribbon over a light veil. The ships and the island stay in view
     at 844x390 and 390x844; GO ASHORE / RESUME COURSE are ribbon buttons (>=44 CSS px tall). */
  function drawLandfall(ctx, g) {
    var v = crew(); if (!v || !v.divert) return;
    var d = v.divert; if (d.phase !== 'landfall' && d.phase !== 'ashore') return;
    var V = window.Viewport, vw = (V && V.w) || W, vh = (V && V.h) || H;
    var port = !!(V && V.portrait);
    var hot = [];
    ctx.fillStyle = 'rgba(6,10,16,.30)';
    ctx.fillRect(0, 0, vw, vh);
    var nm = Viewport.clipText(String(d.name || ''), port ? 22 : 44);
    var spec = {
      title: 'LANDFALL - ' + nm,
      line2: 'EXPLORE, DIG AND DUEL SKELETONS ASHORE.',
      portLines: ['EXPLORE, DIG AND DUEL SKELETONS.', 'THE VOYAGE WAITS.'],
      note: d.phase === 'ashore' ? 'ASHORE ON THE ISLAND.' : 'THE SLOOP IS ANCHORED OFF THE HARBOUR.',
      buttons: [
        { label: 'GO ASHORE', primary: true, fn: goAshore },
        { label: port ? 'RESUME COURSE' : 'RESUME', fn: resumeCourse }
      ]
    };
    topRibbon(ctx, g, spec, hot);
    for (var i = 0; i < hot.length; i++) addPanelBtn(hot[i].x, hot[i].y, hot[i].w, hot[i].h, hot[i].fn);
  }

  function drawChrome(ctx, g) {
    panelBtns = [];
    if (!g || g.state !== 'play' || g.mode !== 'sail') return;
    drawZoomButtons(ctx, g);
    drawLandfall(ctx, g);
  }

  window.Expedition = {
    begin: begin, tick: tick, locate: locate, anchorage: function (is) { return anchorage(islandPoint(is), is); }, camHeld: function () { return camHeld(g_()); }, active: active, sailing: sailing,
    reconcile: reconcile, nearbyIslands: nearbyIslands, divert: divert, resumeCourse: resumeCourse, goAshore: goAshore,
    tapPanel: tapPanel, panelAction: panelAction, landfallOpen: landfallOpen, landfallPending: landfallPending,
    setZoom: setZoom, zoomBy: zoomBy,
    drawStatusRow: drawStatusRow, drawMarkers: drawMarkers, drawChrome: drawChrome,
    eventPrompt: eventPrompt, engageEvent: engageEvent, passEvent: passEvent, drawEventBanner: drawEventBanner,
    remaining: remaining, bearing: bearing, trim: trim,
    setCinematic: setCinematic, chartIslandAt: chartIslandAt, startCourse: startCourse, cancelCourse: cancelCourse,
    currentPort: currentPort, estimate: estimate,
    drawRouteOnChart: drawRouteOnChart, drawChartLegend: drawChartLegend,
    drawCinematic: drawCinematic, drawLog: drawLog, fmt: fmt,
    LOG_STATE: LOG_STATE,
    /* resume after a tab was closed: position is already implied by startedAt; just tick and save */
    resume: function () { var g = g_(); if (!g) return; tick(0); var v = crew(); if (v && v.status === 'sailing' && !v.divert) begin(v); },
    sync: function (g) { if (sailing()) tick(0); }
  };
})();
