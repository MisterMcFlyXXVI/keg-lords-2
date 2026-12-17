/* Keg Lords — long-haul expeditions.
   A plotted course is driven by wall-clock time, not by frame rate: close the tab, lock the phone,
   come back hours later and the sloop is at the harbour mouth with a Voyage Log and an anchor down.
   The Sea Chart stays the same 26x26 A-1..Z-26 chart; the water under it is inflated in world.js. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var STEP = 2000;                /* sea route grid: 2 km cells keep a 1.3M px ocean cheap */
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
  function islandPoint(is) {
    if (!is) return null;
    var d = is.docks && is.docks[0];
    if (d) {
      var cx = d.x + d.w / 2, cy = d.y + d.h / 2;
      var icx = is.parts[0].x, icy = is.parts[0].y;
      var ax = cx - icx, ay = cy - icy, len = Math.hypot(ax, ay) || 1;
      /* step past the far end of the pier, back into open water */
      var px = cx + ax / len * (Math.max(d.w, d.h) * 0.62 + 90);
      var py = cy + ay / len * (Math.max(d.w, d.h) * 0.62 + 90);
      return waterNear(px, py, 900);
    }
    var reach = 0;
    (is.parts || []).forEach(function (p) { reach = Math.max(reach, Math.hypot(p.x - is.parts[0].x, p.y - is.parts[0].y) + Math.max(p.rx, p.ry) * 1.1); });
    return waterNear(is.parts[0].x, is.parts[0].y, reach + 500);
  }

  /* ---- coarse sea route: A* over 192px water cells, then a line-of-sight simplification ---- */
  function clearLine(ax, ay, bx, by) {
    var len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.ceil(len / 200));
    for (var i = 1; i < n; i++) {
      var x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n;
      if (!water(x, y)) return false;
    }
    return true;
  }
  function simplify(pts) {
    if (pts.length < 3) return pts;
    var out = [pts[0]], i = 0;
    while (i < pts.length - 1) {
      var j = pts.length - 1;
      for (; j > i + 1; j--) if (clearLine(pts[i].x, pts[i].y, pts[j].x, pts[j].y)) break;
      out.push(pts[j]); i = j;
    }
    return out;
  }
  function planRoute(start, goal) {
    var pts = [start];
    var step = STEP;
    var minX = Math.min(start.x, goal.x) - step * 10, maxX = Math.max(start.x, goal.x) + step * 10;
    var minY = Math.min(start.y, goal.y) - step * 10, maxY = Math.max(start.y, goal.y) + step * 10;
    function node(x, y) { return { x: Math.round(x / step), y: Math.round(y / step) }; }
    var s = node(start.x, start.y), t = node(goal.x, goal.y);
    var open = [], seen = Object.create(null), best = Object.create(null), came = Object.create(null);
    function key(n) { return n.x + ',' + n.y; }
    function h(n) { return Math.hypot(n.x - t.x, n.y - t.y); }
    function push(n, f) { open.push({ n: n, f: f }); }
    function pop() {
      var bi = 0;
      for (var i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      return open.splice(bi, 1)[0];
    }
    function ok(n) {
      var wx = n.x * step, wy = n.y * step;
      if (wx < 0 || wy < 0 || wx > World.SIZE || wy > World.SIZE) return false;
      if (!water(wx, wy)) return false;
      /* keep a hull's width off a shore, not just the centre point */
      return water(wx + 56, wy) && water(wx - 56, wy) && water(wx, wy + 56) && water(wx, wy - 56);
    }
    if (!ok(s)) { var ss = waterNear(start.x, start.y, 600); s = node(ss.x, ss.y); }
    if (!ok(t)) { var tt = waterNear(goal.x, goal.y, 600); t = node(tt.x, tt.y); }
    var sk = key(s);
    best[sk] = 0; push(s, h(s)); seen[sk] = 1;
    var found = false, guard = 0;
    while (open.length && guard++ < 12000) {
      var cur = pop().n, ck = key(cur);
      if (cur.x === t.x && cur.y === t.y) { found = true; break; }
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var nb = { x: cur.x + dx, y: cur.y + dy }, nk = key(nb);
          if (!ok(nb)) continue;
          var cost = (dx && dy ? 1.414 : 1) + (World.at(nb.x * step, nb.y * step) === World.T.SHALLOW ? 0.4 : 0);
          var g = best[ck] + cost;
          if (best[nk] !== undefined && g >= best[nk]) continue;
          best[nk] = g; came[nk] = cur; push(nb, g + h(nb));
          if (!seen[nk]) seen[nk] = 1;
        }
      }
      if (open.length > 4000) open.splice(0, 1200);
    }
    if (found) {
      var rev = [], n = t;
      while (n) {
        rev.push({ x: n.x * step, y: n.y * step });
        n = came[key(n)];
        if (rev.length > 900) break;
      }
      rev.reverse();
      /* pin the true start and end, not the grid snap */
      rev[0] = { x: start.x, y: start.y };
      rev.push({ x: goal.x, y: goal.y });
      pts = rev;
    } else {
      /* no clean lane: a direct dash is still better than a frozen voyage */
      pts = [start, goal];
    }
    pts = simplify(pts);
    var len = 0;
    for (var i = 1; i < pts.length; i++) len += dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    return { pts: pts, len: len };
  }

  function locate(v, p) {
    var path = v.worldPath;
    if (!path || path.length < 2) return null;
    var target = clamp(p, 0, 1) * v.routeLen, acc = 0;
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

  function originIsland(v) { return World.islandById(v.voyageOrigin || v.from); }
  function destIsland(v) { return World.islandById(v.voyageDest || v.to); }

  /* Set the ship on the route and make the voyage the source of truth. */
  function begin(v) {
    var g = g_(); if (!g || !v) return false;
    var from = originIsland(v), to = destIsland(v);
    if (!from || !to) return false;
    var start = (water(g.sloop.x, g.sloop.y) && dist(g.sloop.x, g.sloop.y, from.parts[0].x, from.parts[0].y) < 2600)
      ? { x: g.sloop.x, y: g.sloop.y } : islandPoint(from);
    var goal = islandPoint(to);
    var route = planRoute(start, goal);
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
      g.sloop.angle = Math.atan2(goal.y - start.y, goal.x - start.x);
      g.sloop.sail = 2; g.cam.x = g.sloop.x; g.cam.y = g.sloop.y;
      if (window.Game && Game.toast) Game.toast('COURSE SET: ' + to.name + '  ETA ' + fmt(v.arrivalAt - Date.now()), 'gold');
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

  function arrive(v, g) {
    if (!v || v.arrivedLogged) return;
    v.arrivedLogged = true;
    var p = v.destPoint || islandPoint(destIsland(v)) || { x: g.sloop.x, y: g.sloop.y };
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
    if (g.state === 'play' || g.state === 'deck' || g.state === 'cinematic') g.state = LOG_STATE;
    if (window.Game && Game.toast) Game.toast('ANCHOR DOWN AT ' + v.toName, 'gold');
    if (window.Chiptune) try { Chiptune.sfx('anchor'); } catch (e) { }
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
    if (prompt || document.hidden) return;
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
  function drawEventBanner(ctx) {
    if (!prompt) return [];
    var hot = [];
    var left = Math.max(0, prompt.until - Date.now());
    var V = window.Viewport, mob = !!(V && V.mobile), port = !!(V && V.portrait);
    if (port) {
      /* portrait: full-width parchment prompt parked just above the action grid, 2x type */
      var g = window.Game && Game.g, h = 132;
      var gy = g && g.actionGrid ? g.actionGrid.y - h - 10 : ((V.h || 1039) - 238 - 68 - 118 - h - 10);
      Art.panel(ctx, 8, gy, 464, h, 'parch');
      Art.text(ctx, V.clipText(prompt.name, 32), 240, gy + 12, { color: 'ink', align: 'center', scale: 2, shadow: null });
      Art.text(ctx, 'OPTIONAL ENCOUNTER  ' + Math.ceil(left / 1000) + 'S', 240, gy + 34, { color: 'brown', align: 'center', scale: 2, shadow: null });
      Art.panel(ctx, 14, gy + 62, 222, 58, 'dark'); Art.text(ctx, '[A] ENGAGE', 125, gy + 84, { color: 'gold', align: 'center', scale: 2, shadow: 'dark' });
      Art.panel(ctx, 244, gy + 62, 222, 58, 'dark'); Art.text(ctx, '[B] SAIL PAST', 355, gy + 84, { color: 'teal', align: 'center', scale: 2, shadow: 'dark' });
      hot.push({ x: 14, y: gy + 62, w: 222, h: 58, fn: engageEvent });
      hot.push({ x: 244, y: gy + 62, w: 222, h: 58, fn: passEvent });
      return hot;
    }
    if (mob && V.landscape) {
      /* landscape: compact parchment card in the open water between the D-pad and the action grid */
      var bx = 136, by = 200, bw = 258, bh = 96;
      Art.panel(ctx, bx, by, bw, bh, 'parch');
      Art.text(ctx, V.clipText(prompt.name, 19), bx + bw / 2, by + 9, { color: 'ink', align: 'center', scale: 2, shadow: null });
      Art.text(ctx, 'OPTIONAL ENCOUNTER  ' + Math.ceil(left / 1000) + 'S', bx + bw / 2, by + 31, { color: 'brown', align: 'center', shadow: null });
      Art.panel(ctx, bx + 8, by + 44, 115, 44, 'dark'); Art.text(ctx, '[A] ENGAGE', bx + 65, by + 62, { color: 'gold', align: 'center', shadow: 'dark' });
      Art.panel(ctx, bx + 135, by + 44, 115, 44, 'dark'); Art.text(ctx, '[B] SAIL PAST', bx + 192, by + 62, { color: 'teal', align: 'center', shadow: 'dark' });
      hot.push({ x: bx + 8, y: by + 44, w: 115, h: 44, fn: engageEvent });
      hot.push({ x: bx + 135, y: by + 44, w: 115, h: 44, fn: passEvent });
      return hot;
    }
    var dx = mob ? Math.round(V.w / 2 - 240) : 0;
    Art.panel(ctx, 92 + dx, 116, 296, 40, 'parch');
    Art.text(ctx, prompt.name, 240 + dx, 123, { color: 'ink', align: 'center', shadow: null });
    Art.text(ctx, 'OPTIONAL ENCOUNTER  ' + Math.ceil(left / 1000) + 'S', 240 + dx, 134, { color: 'brown', align: 'center', shadow: null });
    Art.panel(ctx, 102 + dx, 144, 132, 12, 'dark'); Art.text(ctx, '[A] ENGAGE', 168 + dx, 146, { color: 'gold', align: 'center', shadow: 'dark' });
    Art.panel(ctx, 246 + dx, 144, 132, 12, 'dark'); Art.text(ctx, '[B] SAIL PAST', 312 + dx, 146, { color: 'teal', align: 'center', shadow: 'dark' });
    hot.push({ x: 102 + dx, y: 144, w: 132, h: 20, fn: engageEvent });
    hot.push({ x: 246 + dx, y: 144, w: 132, h: 20, fn: passEvent });
    return hot;
  }
  /* Any menu, dialog or overlay over a sailing voyage freezes the picture: the sloop and the
     camera stay where the player last saw them. Timestamps (startedAt/arrivalAt) are Date.now()
     based, so progress, catches and arrival keep running underneath and catch up on close. */
  var wasHeld = false;
  function camHeld(g) { return !!(g && g.mode === 'sail' && g.state !== 'play'); }
  function tick(dt) {
    var g = g_(); if (!g || !window.Crew) return;
    var v = crew(); if (!v) return;
    if (v.status === 'sailing' || v.status === 'under_attack' || v.status === 'landfall') {
      if (!v.worldPath || !v.routeLen) {
        if (v.status === 'sailing') begin(v);
        else if (v.status === 'landfall') arrive(v, g);
      }
    }
    if (v.status === 'sailing') {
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
    } else if (g.state === 'cinematic') g.state = 'play';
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

  function startCourse(toId) {
    var g = g_(); if (!g || !toId) return false;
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
    if (from.id === to.id) {
      if (window.Game && Game.toast) Game.toast('YOU ARE ALREADY AT ' + to.name, 'gold');
      return false;
    }
    var fac = ['hoarders', 'souls', 'merchant'][(g.maps ? g.maps.length : 0) % 3];
    var v2 = window.Crew.startVoyage(from.id, fac, to.id);
    if (!v2 || v2.voyageDest !== to.id) return false;
    begin(v2);
    g.state = 'play'; g.dialog = null; g.mapTab = 0;
    g.mapPopup = null; g.mapSel = null; g.hotspots = [];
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

  function drawLog(ctx, g) {
    var v = crew();
    var l = v && v.arrivalLog;
    var hot = [];
    ctx.fillStyle = 'rgba(6,10,16,.78)'; ctx.fillRect(0, 0, W, H);
    Art.panel(ctx, 44, 34, 392, 252, 'parch');
    Art.text(ctx, "CAPTAIN'S VOYAGE LOG", 240, 44, { color: 'ink', align: 'center', shadow: null });
    Art.text(ctx, 'ANCHOR DOWN AT ' + (v ? v.toName : 'PORT'), 240, 58, { color: 'brown', align: 'center', shadow: null });
    if (!l) {
      Art.text(ctx, 'THE LOG IS STILL WET. SAIL ON.', 240, 132, { color: 'ink', align: 'center', shadow: null });
    } else {
      var y = 80;
      function row(k, val) { Art.text(ctx, k, 66, y, { color: 'brown', shadow: null }); Art.text(ctx, val, 410, y, { color: 'ink', align: 'right', shadow: null }); y += 13; }
      row('FROM', l.fromName);
      row('CHART RUN', l.cells.toFixed(1) + ' CELLS');
      row('TIME AT SEA', l.minutes + ' MIN');
      row('SAIL TRIM', l.trim ? '-' + l.trim + '%' : 'NONE');
      row('WEATHER', l.weather || 'FAIR WINDS');
      y += 4;
      Art.text(ctx, 'STERN-LINE CATCHES', 66, y, { color: 'brown', shadow: null }); y += 12;
      if (!l.catches || !l.catches.length) { Art.text(ctx, 'A QUIET LINE. NO FISH.', 66, y, { color: 'ink', shadow: null }); y += 12; }
      else {
        for (var i = 0; i < l.catches.length && i < 6; i++) {
          Art.text(ctx, '- ' + l.catches[i].name, 72, y, { color: 'ink', shadow: null });
          y += 10;
        }
      }
      y += 4;
      Art.text(ctx, 'THE SLOOP IS ANCHORED OFF THE HARBOUR. CARGO WAITS ON DECK.', 240, y + 4, { color: 'brown', align: 'center', shadow: null });
    }
    Art.panel(ctx, 176, 264, 128, 18, 'dark');
    Art.text(ctx, '[A] CLOSE LOG', 240, 269, { color: 'gold', align: 'center', shadow: 'dark' });
    hot.push({ x: 0, y: 0, w: W, h: H, act: 'logclose' });
    return hot;
  }

  window.Expedition = {
    begin: begin, tick: tick, camHeld: function () { return camHeld(g_()); }, active: active, sailing: sailing,
    eventPrompt: eventPrompt, engageEvent: engageEvent, passEvent: passEvent, drawEventBanner: drawEventBanner,
    remaining: remaining, bearing: bearing, trim: trim,
    setCinematic: setCinematic, chartIslandAt: chartIslandAt, startCourse: startCourse,
    currentPort: currentPort, estimate: estimate,
    drawRouteOnChart: drawRouteOnChart, drawChartLegend: drawChartLegend,
    drawCinematic: drawCinematic, drawLog: drawLog, fmt: fmt,
    LOG_STATE: LOG_STATE,
    /* resume after a tab was closed: position is already implied by startedAt; just tick and save */
    resume: function () { var g = g_(); if (!g) return; tick(0); var v = crew(); if (v && v.status === 'sailing') begin(v); },
    sync: function (g) { if (sailing()) tick(0); }
  };
})();
