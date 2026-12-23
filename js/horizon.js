/* Keg Lords — Horizon world events. Every ~45 minutes one cloud forms on the horizon:
   a Green-Eyed Skull Cloud (Fort Raid), a Galleon Cloud (Skeleton Fleet) or a Fiery Ember Tornado (Volcanic Boss).
   Lord Flameheart laughs down from the sky over the fleet and ember events. Engage with [A] when your sloop reaches the cloud.
   Fort Raids board their charted Skeleton Fort on foot (Extras mode 'fortwave', js/fortraid.js); the ship-siege fray below
   serves Skeleton Fleet and Volcanic Boss only. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, btn = U.btn, sfx = U.sfx, toast = U.toast, clamp = U.clamp, rnd = U.rnd, ri = U.ri, bands = U.bands;
  var W = 480, H = 320, MIN = 60000;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  function now() { return Date.now(); }
  function introCalm() {
    if (window.Arc && Arc.introCalm) { try { return !!Arc.introCalm(); } catch (e) { } }
    try { var a = JSON.parse(localStorage.getItem('kl_arc_v1') || '{}'); return !(a.seadog || a.maiden || a.crew); } catch (e) { return false; }
  }

  var KINDS = {
    fort: { name: 'FORT RAID', cloud: 'GREEN-EYED SKULL CLOUD', hp: 6, hull: 4, fire: 3.4, gold: 240, xp: 'hoarders', col: '#7dff7d', vault: true, boss: 'fort_raid' },
    fleet: { name: 'SKELETON FLEET', cloud: 'GALLEON CLOUD', hp: 8, hull: 4, fire: 2.9, gold: 300, xp: 'souls', col: '#c9a8ff', taunt: true, boss: 'skeleton_fleet' },
    ember: { name: 'VOLCANIC BOSS', cloud: 'FIERY EMBER TORNADO', hp: 10, hull: 4, fire: 2.4, gold: 460, xp: 'souls', col: '#ffb347', taunt: true, boss: 'ember_tornado' }
  };
  var TAUNTS = ['HAHAHA! SAIL CLOSER, LITTLE SLOOP!', 'I WILL WARM MY HANDS ON YOUR TIMBERS!', 'BURN, BURN, BURN! HAHAHA!', 'YOUR GOLD WILL MAKE LOVELY EMBERS!', 'FEED THE FIRE, MORTAL!'];

  /* ------------------------------------------------------------ painted cloud sheets (assets/monsters)
     The baked pixel clouds below stay as the fallback when a PNG is missing or undecoded. */
  var CLOUD_FILES = { fort: 'cloud-fort', fleet: 'cloud-fleet', ember: 'cloud-ember' };
  var CLOUD_IMGS = {};
  function cloudImg(kind) {
    if (typeof Image === 'undefined' || !CLOUD_FILES[kind]) return null;
    if (!Object.prototype.hasOwnProperty.call(CLOUD_IMGS, kind)) {
      var im = new Image();
      im._ok = false;
      im.onload = function () { im._ok = true; };
      im.onerror = function () { im._ok = false; };
      im.src = 'assets/monsters/' + CLOUD_FILES[kind] + '.png';
      CLOUD_IMGS[kind] = im;
    }
    var img = CLOUD_IMGS[kind];
    return img && img._ok && img.naturalWidth ? img : null;
  }
  /* ------------------------------------------------------------ cloud sprites (baked once, flat pixels) */
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function blob(g, cx, cy, rx, ry, base, hi, lo) {
    for (var y = -ry; y <= ry; y++) {
      var w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.3))) + 0.5);
      for (var x = -w; x <= w; x++) {
        var c = base;
        if (y < -ry * 0.35 && x < w * 0.3) c = (x + y) & 1 ? hi : base;
        else if (y > ry * 0.4) c = (x + y) & 1 ? lo : base;
        else if (x > w * 0.55) c = (x + y) & 1 ? lo : base;
        g.fillStyle = c; g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function outline(c, col) {
    var g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width, h = c.height, out = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push([x, y]);
    g.fillStyle = col; out.forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); });
  }
  var CLOUD = {};
  (function () {
    var K = ['#141b26', '#283446', '#465a74', '#8095b0'];
    var c = cv(60, 54), g = c.getContext('2d');
    /* cloud-wisps trailing off the cranium so it reads as storm-cloud */
    blob(g, 8, 20, 6, 5, K[2], K[3], K[1]); blob(g, 52, 20, 6, 5, K[2], K[3], K[1]); blob(g, 12, 9, 7, 5, K[2], K[3], K[1]); blob(g, 48, 9, 7, 5, K[2], K[3], K[1]);
    /* cranium, cheekbones, jaw */
    blob(g, 30, 19, 21, 17, K[2], K[3], K[1]);
    for (var cy = 30; cy < 42; cy++) { var hw = cy < 34 ? 16 - (cy - 30) : 12 - Math.floor((cy - 34) / 3); for (var cx = -hw; cx <= hw; cx++) { g.fillStyle = cx < -hw + 3 ? K[3] : cx > hw - 4 ? K[1] : (cx + cy) & 1 ? K[2] : K[3]; if (cy > 38) g.fillStyle = (cx + cy) & 1 ? K[1] : K[2]; g.fillRect(30 + cx, cy, 1, 1); } }
    /* eye sockets: heavy brow, deep dark, glowing green core */
    [[19, 1], [41, -1]].forEach(function (e) { var ex = e[0]; rect(g, ex - 7, 17, 14, 2, K[0]); rect(g, ex - 6, 19, 12, 9, '#05080c'); rect(g, ex - 5, 28, 10, 1, '#05080c'); rect(g, ex - 3, 21, 6, 5, '#1f6a2a'); rect(g, ex - 2, 22, 4, 3, '#7dff7d'); rect(g, ex - 1, 22, 1, 1, '#eaffea'); });
    /* nose cavity + cracks */
    rect(g, 28, 29, 5, 1, '#05080c'); rect(g, 27, 30, 7, 3, '#05080c'); rect(g, 29, 33, 3, 1, '#05080c');
    rect(g, 36, 6, 1, 3, K[0]); rect(g, 37, 9, 1, 3, K[0]); rect(g, 38, 12, 1, 2, K[0]); rect(g, 22, 7, 1, 2, K[0]); rect(g, 21, 9, 1, 3, K[0]);
    /* teeth: upper row and a clacking lower jaw */
    var open = 1;
    for (var th = 0; th < 7; th++) { rect(g, 22 + th * 3, 36, 2, 5, th & 1 ? '#c9d4e0' : '#9aa8b8'); rect(g, 22 + th * 3, 36, 2, 1, '#e8f0f8'); }
    rect(g, 22, 41, 20, 1, '#05080c');
    for (var lt = 0; lt < 6; lt++) rect(g, 23 + lt * 3, 42, 2, 3, lt & 1 ? '#9aa8b8' : '#7a8a9c');
    rect(g, 24, 45, 16, 2, K[1]); rect(g, 26, 47, 12, 1, K[0]);
    /* ragged dark vapour hanging below */
    blob(g, 22, 51, 5, 2, K[1], K[2], K[0]); blob(g, 38, 51, 6, 2, K[1], K[2], K[0]);
    outline(c, '#05080c'); CLOUD.fort = c;
    var P = ['#241a33', '#3b2a52', '#5a4478', '#8a74a8'];
    c = cv(64, 52); g = c.getContext('2d');
    /* hull: raked bow and stern, planked, with a gun-deck stripe */
    for (var hy = 0; hy < 8; hy++) { var inset = Math.round(hy * 1.3); rect(g, 6 + inset, 38 + hy, 52 - inset * 2 + (hy < 3 ? 0 : 0), 1, hy < 2 ? P[2] : hy < 6 ? P[1] : P[0]); }
    rect(g, 3, 35, 8, 3, P[2]); rect(g, 53, 33, 8, 5, P[2]); rect(g, 2, 33, 3, 3, P[1]); rect(g, 58, 31, 4, 2, P[3]);   /* bowsprit + stern castle */
    for (var gp = 0; gp < 6; gp++) rect(g, 12 + gp * 7, 41, 3, 2, '#7dffd1');                                              /* ghostly gunports */
    /* three masts, each with a square course and topsail: flat panels, tattered hems, no balloons */
    [[14, 9, 5], [32, 2, 7], [50, 11, 5]].forEach(function (m) {
      var mx = m[0], top = m[1], sw = m[2];
      rect(g, mx, top, 2, 36 - top + 2, P[0]);                                                                              /* mast */
      rect(g, mx - 1, top - 3, 4, 3, P[3]); rect(g, mx + 2, top - 3, 6, 2, '#7dffd1');                                       /* crow's nest + pennant */
      [[top + 3, 8], [top + 14, 9]].forEach(function (sl, i) {
        var y0 = sl[0], h = sl[1], w = sw * 2 - (i ? 0 : 2), x0 = mx + 1 - Math.floor(w / 2);
        rect(g, x0 - 2, y0 - 1, w + 4, 1, P[0]);                                                                            /* yardarm */
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
          var edge = yy > h - 3 && ((xx * 5 + yy * 3 + mx) % 4 === 0);                                                      /* tattered hem */
          if (edge) continue;
          var col = xx < 2 ? P[3] : xx > w - 3 ? P[1] : ((xx + yy) & 1 ? P[2] : P[3]);
          if (yy > h - 4) col = (xx + yy) & 1 ? P[1] : P[2];
          g.fillStyle = col; g.fillRect(x0 + xx, y0 + yy, 1, 1);
        }
        rect(g, x0 + Math.floor(w / 2), y0 + 2, 1, h - 5, P[1]); rect(g, x0 + 2, y0 + 3, 2, 2, P[0]); rect(g, x0 + w - 4, y0 + 3, 2, 2, P[0]);   /* seam + rips */
      });
      for (var rg = 0; rg < 14; rg++) { g.fillStyle = P[1]; g.fillRect(mx + 1 + (mx < 32 ? -rg : rg) , top + rg * 2, 1, 1); }                                /* shrouds down to the rail */
    });
    /* a few wisps of cloud under the keel so it reads as storm-cloud, not a model ship */
    blob(g, 14, 49, 8, 2, P[1], P[2], P[0]); blob(g, 32, 50, 12, 2, P[1], P[2], P[0]); blob(g, 50, 49, 8, 2, P[1], P[2], P[0]);
    outline(c, '#0a0714'); CLOUD.fleet = c;
    var E = ['#3a0a02', '#9a2a08', '#e86a14', '#ffd166'];
    c = cv(52, 62); g = c.getContext('2d');
    /* storm cap: layered dark smoke with lava lightning */
    blob(g, 26, 8, 24, 7, '#3a3a46', '#6a6a7c', '#1a1a22'); blob(g, 14, 12, 12, 6, '#2c2c36', '#5a5a6c', '#14141a'); blob(g, 38, 12, 12, 6, '#2c2c36', '#5a5a6c', '#14141a');
    rect(g, 10, 12, 1, 3, E[2]); rect(g, 11, 15, 1, 2, E[3]); rect(g, 40, 11, 1, 3, E[2]); rect(g, 39, 14, 1, 2, E[3]); rect(g, 26, 14, 1, 2, E[2]);
    /* funnel rows: width shrinks, centre sways; diagonal swirl bands, hot core, dark rim */
    for (var r = 0; r < 44; r++) {
      var u = r / 43, hw = Math.round(20 * Math.pow(1 - u, 0.8) + 2), cx = 26 + Math.round(Math.sin(u * 5.2) * (4 + 5 * u));
      for (var x = -hw; x <= hw; x++) {
        var rim = Math.abs(x) >= hw - 1, band = ((x * 2 + r * 3) % 12 + 12) % 12, core = Math.abs(x) < hw * 0.35;
        var col = rim ? E[0] : core ? (band < 5 ? E[3] : E[2]) : band < 4 ? E[3] : band < 8 ? E[2] : E[1];
        if (!rim && Math.abs(x) >= hw - 3 && (x + r) & 1) col = E[1];
        g.fillStyle = col; g.fillRect(cx + x, 14 + r, 1, 1);
      }
    }
    /* flung debris and sparks */
    [[4, 24], [46, 30], [8, 40], [44, 46], [12, 52]].forEach(function (d, i) { rect(g, d[0], d[1], 3, 2, E[0]); rect(g, d[0], d[1], 2, 1, i & 1 ? E[2] : E[1]); });
    rect(g, 24, 58, 5, 3, '#3a3a46'); rect(g, 22, 60, 9, 1, '#1a1a22');
    outline(c, '#1a0602'); CLOUD.ember = c;
  })();

  function cloudSize(kind) { var c = cloudImg(kind) || CLOUD[kind]; return { w: c.width, h: c.height }; }
  function drawCloud(ctx, kind, cx, cy, sc, t) {
    var raw = cloudImg(kind), c = raw || CLOUD[kind], w = Math.round(c.width * sc), h = Math.round(c.height * sc), x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
    ctx.drawImage(c, x, y, w, h);
    var K = KINDS[kind], pul = Math.sin(t * 3) > 0;
    if (kind === 'fort') {
      if (raw) return;   /* painted green-eyed skull already glows */
      var ec = pul ? '#bfffbf' : K.col; R(ctx, x + Math.round(19 * sc), y + Math.round(18 * sc), Math.max(1, Math.round(4 * sc)), Math.max(1, Math.round(4 * sc)), ec); R(ctx, x + Math.round(34 * sc), y + Math.round(18 * sc), Math.max(1, Math.round(4 * sc)), Math.max(1, Math.round(4 * sc)), ec);
    }
    else if (kind === 'fleet') { if (raw) return; if (Math.floor(t * 2) % 2) R(ctx, x + Math.round(34 * sc), y + Math.round(1 * sc), Math.max(1, Math.round(3 * sc)), Math.max(1, Math.round(3 * sc)), '#7dffd1'); }
    else for (var e = 0; e < 7; e++) {
      var q = (t * 0.6 + e / 7) % 1;
      var px = raw ? x + Math.round(w * (0.16 + e * 0.1) + Math.sin(q * 8 + e) * w * 0.05) : x + Math.round((8 + e * 5 + Math.sin(q * 8 + e) * 3) * sc);
      var py = raw ? y + Math.round(h * (0.86 - q * 0.8)) : y + Math.round((50 - q * 50) * sc);
      R(ctx, px, py, Math.max(1, Math.round(sc * 1.4)), Math.max(1, Math.round(sc * 1.4)), q < 0.5 ? '#ffd166' : '#e07418');
    }
  }

  /* ------------------------------------------------------------ spawning
     The ocean is 26 chart cells of World.CELL world px, so every cloud range is measured in
     chart cells. The cell is the unit the Sea Chart draws, so a cloud that spawns 2-4 cells
     out sits off the sloop's own island and reads as a separate destination on the chart. */
  function cell() { return (window.World && World.CELL) || 50000; }
  var SPAWN_LO = 2, SPAWN_HI = 4;       /* cells from the sloop: about 8-20 minutes under full sail */
  var ENGAGE_R = 0.6;                   /* cells: the [A] ENGAGE prompt shows when the cloud marker is under the sloop marker */
  var TALK_R = 0.8, TAUNT_R = 1.4;      /* cells: Flameheart taunts as the cloud comes into view */
  var SCALE_R = 4.7;                    /* cells: distance at which the sky cloud shrinks to its smallest size */
  var LAND_CLEAR = 2000;                /* world px of open water between the cloud and the nearest shore */
  var ISLE_GAP = 0.55;                  /* cells from every island centre: the chart cloud floats between isles, not over one */
  var FORT_MIN = 0.75, FORT_MAX = 5.5;  /* cells from the sloop: a raid fort is never on the sloop's own isle and is reachable in the cloud's 35 minutes */
  var FORT_COOLDOWN = 90 * MIN;         /* a raided fort is left alone for about two cloud cycles */
  function compass(dx, dy) { var a = Math.atan2(dy, dx), names = ['EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST', 'NORTH', 'NORTHEAST']; return names[(Math.round(a / (Math.PI / 4)) + 8) % 8]; }
  function openSea(x, y, C) {
    if (World.blocked(x, y, true) || World.nearestLand(x, y, LAND_CLEAR)) return false;
    var gap = C * ISLE_GAP;
    for (var i = 0; i < World.islands.length; i++) {
      var is = World.islands[i];
      if (is.decor || !is.parts || !is.parts[0]) continue;
      if (Math.hypot(x - is.parts[0].x, y - is.parts[0].y) < gap) return false;
    }
    return true;
  }
  function pickSpot(g) {
    var C = cell(), lo = C * SPAWN_LO, hi = C * SPAWN_HI, edge = Math.max(LAND_CLEAR + 240, Math.round(C * 0.3));
    for (var i = 0; i < 120; i++) {
      var a = rnd(0, Math.PI * 2), d = rnd(lo, hi), x = clamp(g.sloop.x + Math.cos(a) * d, edge, World.SIZE - edge), y = clamp(g.sloop.y + Math.sin(a) * d, edge, World.SIZE - edge);
      /* clamping at the world edge can pull the spot back toward the sloop: keep it off the current island */
      if (Math.hypot(x - g.sloop.x, y - g.sloop.y) < lo * 0.8) continue;
      if (openSea(x, y, C)) return { x: x, y: y };
    }
    /* fallback: rings of open-water probes 2-4 cells out, never on the sloop's own cell */
    for (var rr = SPAWN_LO; rr <= SPAWN_HI + 0.001; rr += 0.5) {
      for (var j = 0; j < 48; j++) {
        var b = j / 48 * Math.PI * 2, fx = clamp(g.sloop.x + Math.cos(b) * C * rr, edge, World.SIZE - edge), fy = clamp(g.sloop.y + Math.sin(b) * C * rr, edge, World.SIZE - edge);
        if (Math.hypot(fx - g.sloop.x, fy - g.sloop.y) >= lo * 0.8 && openSea(fx, fy, C)) return { x: fx, y: fy };
      }
    }
    return { x: clamp(g.sloop.x + C * 2, edge, World.SIZE - edge), y: clamp(g.sloop.y, edge, World.SIZE - edge) };
  }
  /* Fort Raids anchor on a charted Skeleton Fort: pick an eligible fort that is not the sloop's own isle,
     is inside sailing range, and was not raided in the last 90 minutes. Null means no fort is eligible,
     so the caller falls back to the 2-4 cell open-water search. */
  function fortSpot(g, s) {
    var C = cell(), lo = C * FORT_MIN, hi = C * FORT_MAX, lead = s && s.we;
    var log = (s && s.weForts && typeof s.weForts === 'object') ? s.weForts : {};
    var t = now(), pool = [];
    for (var k in log) if (t - log[k] >= FORT_COOLDOWN) delete log[k];
    for (var i = 0; i < World.islands.length; i++) {
      var is = World.islands[i];
      if (!is || is.decor || is.kind !== 'fort' || !is.parts || !is.parts[0]) continue;
      if (lead && lead.fort === is.id) continue;
      if (log[is.id] && t - log[is.id] < FORT_COOLDOWN) continue;
      var d = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
      if (d < lo || d > hi) continue;
      pool.push(is);
    }
    if (!pool.length) return null;
    var pick = pool[ri(0, pool.length - 1)];
    return fortAnchorOf(pick);
  }
  /* A Fort Raid cloud always pins to a charted Skeleton Fort: these helpers find the fort behind a cloud id,
     or the nearest charted fort when a save carries a stale id or no fort at all. */
  function fortAnchorOf(is) { return (is && is.parts && is.parts[0]) ? { x: Math.round(is.parts[0].x), y: Math.round(is.parts[0].y), fort: is.id, anchor: is.name } : null; }
  function findFort(id) {
    if (!id || !window.World || !World.islands) return null;
    for (var i = 0; i < World.islands.length; i++) { var is = World.islands[i]; if (is && !is.decor && is.kind === 'fort' && is.id === id && is.parts && is.parts[0]) return is; }
    return null;
  }
  function nearestFort(g) {
    if (!g || !g.sloop || !window.World || !World.islands) return null;
    var best = null, bd = Infinity;
    for (var i = 0; i < World.islands.length; i++) {
      var is = World.islands[i];
      if (!is || is.decor || is.kind !== 'fort' || !is.parts || !is.parts[0]) continue;
      var d = Math.hypot(is.parts[0].x - g.sloop.x, is.parts[0].y - g.sloop.y);
      if (d < 1 || d >= bd) continue;
      bd = d; best = is;
    }
    return fortAnchorOf(best);
  }
  function spawn(g) {
    if (introCalm()) return;
    var s = S(), wantFort = Math.random() < 0.5, p = wantFort ? (fortSpot(g, s) || nearestFort(g)) : null, kind = p ? 'fort' : '';
    if (!p) {
      /* no charted fort behind the roll (or a fleet roll): open water 2-4 cells out; a roar spot always raises the ember tornado */
      p = pickSpot(g);
      kind = World.regionAt(p.x, p.y) === 'roar' ? 'ember' : 'fleet';
    }
    s.we = { v: 2, kind: kind, x: Math.round(p.x), y: Math.round(p.y), fort: p.fort || null, anchor: p.anchor || null, born: now(), until: now() + 35 * MIN };
    if (p.fort) { if (!s.weForts || typeof s.weForts !== 'object') s.weForts = {}; s.weForts[p.fort] = s.we.born; }
    s.weNext = now() + 45 * MIN * rnd(0.9, 1.1);
    var K = KINDS[kind];
    toast(p.fort ? 'A ' + K.cloud + ' HANGS OVER ' + p.anchor : 'A ' + K.cloud + ' GATHERS ON THE HORIZON', K.taunt ? 'red' : 'teal'); sfx('error');
    try { Crew.logLine(p.fort ? 'A ' + K.name + ' CLOUD FORMS OVER ' + p.anchor + '.' : 'A ' + K.name + ' CLOUD FORMS ON THE HORIZON.'); } catch (e) { }
    Extras.save();
  }
  var tick = 0, tauntT = 0, banner = null;
  function update(dt, g) {
    if (!window.World || !World.islands || !World.islands.length || g.state === 'title') return;
    tick += dt; if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    if (tick < 1) return; tick = 0;
    var s = S(), n = now();
    Extras.dailyRoll();
    /* calm intro sail: no cloud hangs on the horizon until the sloop reaches Sea Dogs */
    if (introCalm()) {
      banner = null;
      if (s.we) { s.we = null; Extras.save(); }
      if (!s.weNext || s.weNext <= n) { s.weNext = n + 45 * MIN; Extras.save(); }
      return;
    }
    if (s.we && n >= s.we.until) { s.we = null; toast('THE HORIZON CLOUD BLOWS OVER', 'grey'); Extras.save(); }
    /* older clouds spawned on the sloop's own island (pre-cell scale): move them out to the horizon.
       The kind, born time and remaining timer are kept. An open fort wave or fray battle pins the cloud in place so a
       win still resolves the same event; otherwise a Fort Raid re-anchors on a charted fort (never an unanchored fort
       cloud) so the engage prompt is always reachable. */
    var pinned = Extras.active() && (Extras.current() === 'fray' || Extras.current() === 'fortwave');
    if (s.we && !s.we.v && !pinned) {
      var np = s.we.kind === 'fort' ? (fortSpot(g, s) || nearestFort(g) || pickSpot(g)) : pickSpot(g);
      if (s.we.kind === 'fort' && !np.fort) s.we.kind = 'fleet';
      s.we.x = Math.round(np.x); s.we.y = Math.round(np.y);
      if (np.fort) {
        s.we.fort = np.fort; s.we.anchor = np.anchor;
        if (!s.weForts || typeof s.weForts !== 'object') s.weForts = {};
        s.weForts[np.fort] = s.we.born || now();
      } else { s.we.fort = null; s.we.anchor = null; }
      s.we.v = 2;
      Extras.save();
    }
    /* an active Fort Raid cloud is always anchored to its charted Skeleton Fort: repair a missing or stale fort id */
    if (s.we && s.we.v && s.we.kind === 'fort' && !pinned && !findFort(s.we.fort)) {
      var af = fortSpot(g, s) || nearestFort(g);
      if (af) {
        s.we.x = af.x; s.we.y = af.y; s.we.fort = af.fort; s.we.anchor = af.anchor;
        if (!s.weForts || typeof s.weForts !== 'object') s.weForts = {};
        s.weForts[af.fort] = s.we.born || now();
      } else s.we.kind = 'fleet';
      Extras.save();
    }
    if (!s.we && n >= (s.weNext || 0)) spawn(g);
    if (s.we && g.state === 'play' && g.mode === 'sail') {
      var K = KINDS[s.we.kind], d = Math.hypot(s.we.x - g.sloop.x, s.we.y - g.sloop.y);
      if (K.taunt && d < cell() * TAUNT_R) { tauntT -= 1; if (tauntT <= 0) { tauntT = 24; banner = { t: 5, s: TAUNTS[ri(0, TAUNTS.length - 1)] }; sfx('error'); } }
      if (K.taunt && d < cell() * TALK_R && !s.we.talked) { s.we.talked = 1; Extras.save(); Portraits.talkFlame(); }
    }
  }
  function omen() {
    var g = G(), s = S();
    if (!s.we) { var m = Math.max(1, Math.round(((s.weNext || now()) - now()) / MIN)); return ['THE SMOKE LIES FLAT. NO STORM-CLOUD STIRS.', 'THE NEXT OMEN GATHERS IN ABOUT ' + m + ' MINUTES.']; }
    var e = s.we, K = KINDS[e.kind], d = Math.round(Math.hypot(e.x - g.sloop.x, e.y - g.sloop.y) / (cell() / 10)) / 10;
    var where = e.anchor ? 'IT HANGS OVER ' + e.anchor + ', ABOUT ' + d + ' CHART CELLS OFF.' : 'IT RISES ' + compass(e.x - g.sloop.x, e.y - g.sloop.y) + ' OF YOUR SLOOP, ABOUT ' + d + ' CHART CELLS OFF.';
    return ['THE SMOKE CURLS INTO A ' + K.cloud + '.', where, 'IT FADES IN ' + Math.max(1, Math.round((e.until - now()) / MIN)) + ' MINUTES. ' + K.name + ' AWAITS.'];
  }
  function leftTxt(e) { var m = Math.max(0, Math.round((e.until - now()) / 1000)); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }

  /* Lord Flameheart's painted GBA bust from assets/portraits/sliced; pixel twin is the fallback */
  function flameheartRaster(ctx, x, y, w, h) {
    return !!(window.Portraits && Portraits.drawRaster && Portraits.drawRaster(ctx, 'flameheart', x, y, w, h));
  }
  /* a 3/4 raster sloop for the fray lanes; the procedural skiff is the fallback */
  function frayShip(ctx, x, y, t, lane) {
    var bobF = Math.round(Math.sin(Math.PI * 2 * t / 1.6 + lane) * 2);
    if (window.ShipRaster && window.Cosmetics) {
      var specF = Cosmetics.shipSpec();
      ShipRaster.water(ctx, specF, x, y - 2 + bobF, 0.62, { flip: false, wake: 1 });
      if (window.ShipRaster.draw(ctx, specF, x, y - 2 + bobF, 0.62, { mode: 'sail', frame: ShipRaster.frame(t * 1.3), flip: false })) {
        return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------------ Sea Chart + 3/4 open-ocean horizon */
  function chart(ctx, g, x, y, sz) {
    var e = S().we; if (!e) return;
    var K = KINDS[e.kind], cx = Math.round(x + e.x / World.SIZE * sz), cy = Math.round(y + e.y / World.SIZE * sz), t = g.time;
    var r = 9 + Math.round(Math.abs(Math.sin(t * 2)) * 4);
    ctx.fillStyle = K.col; for (var a = 0; a < 16; a++) { var an = a / 16 * Math.PI * 2 + t * 0.6; ctx.fillRect(Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r), 1, 1); }
    drawCloud(ctx, e.kind, cx, cy, 0.42, t);
    if (K.taunt) { if (!flameheartRaster(ctx, cx - 9, cy - 27, 18, 18)) ctx.drawImage(Portraits.BUST.flameheart, cx - 7, cy - 24, 14, 14); }
    /* the event plate and taunt sit inside the visible chart frame with safe insets from the brass corners, red keyline and chart buttons */
    var fr = (g.chartRect && g.chartRect.w) ? g.chartRect : { x: x, y: y, w: sz, h: sz };
    var inset = 10, maxW = Math.max(64, fr.w - inset * 2), inner = Math.max(24, maxW - 8);
    var fit = function (q) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(q, inner, 1) : q; };
    var lines = [fit(K.name), fit(K.cloud + '  ' + leftTxt(e))];
    if (e.anchor) lines.push(fit('OVER ' + e.anchor));
    var tw = 0; for (var li = 0; li < lines.length; li++) tw = Math.max(tw, Art.textWidth(lines[li]));
    var pw = Math.min(maxW, Math.max(96, tw + 8)), ph = lines.length * 9 + 5;
    var px0 = fr.x + inset, py0 = fr.y + inset;
    R(ctx, px0, py0, pw, ph, 'rgba(8,14,22,.88)'); R(ctx, px0, py0, pw, 1, K.col); R(ctx, px0, py0 + ph - 1, pw, 1, 'rgba(212,168,79,.55)');
    for (var lj = 0; lj < lines.length; lj++) T(ctx, lines[lj], px0 + 4, py0 + 3 + lj * 9, lj === 0 ? 'white' : (lj === 2 ? 'gold' : 'grey'), 'left');
    /* Flameheart's taunt stacks under the plate, so it never crosses the plate or leaves the visible frame */
    if (K.taunt && Math.floor(t * 2) % 2) {
      var tl = fit('LORD FLAMEHEART LAUGHS'), ty = py0 + ph + 2, tlw = Math.min(maxW, Math.max(96, Art.textWidth(tl) + 8));
      if (ty + 13 <= fr.y + fr.h - inset) { R(ctx, px0, ty, tlw, 13, 'rgba(8,14,22,.88)'); R(ctx, px0, ty, tlw, 1, 'rgba(212,168,79,.55)'); T(ctx, tl, px0 + 4, ty + 3, 'red', 'left'); }
    }
  }
  function horizon(ctx, g, o) {
    var e = S().we, v = window.Crew ? Crew.voyage() : null;
    if (!e || !v) return;
    var K = KINDS[e.kind], dx = e.x - g.sloop.x, dy = e.y - g.sloop.y, d = Math.hypot(dx, dy);
    var rel = Math.atan2(dy, dx) - (g.sloop.angle || 0); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    var t = g.time;
    if (o && o.w) {
      /* mobile watch-voyage cuts: the cloud rides the sea horizon at the boat's own view width and
         slides across as the bow turns toward it, so the omen stays in view on phones */
      var vw = o.w, hz = o.horizon || 100, sc2 = clamp(1.1 - d / (cell() * SCALE_R), o.scMin || 0.45, o.scMax || 0.95);
      /* optional x0/x1 keep the cloud inside an uncovered sky window (landscape deck HUD inset) */
      var xlo = o.x0 !== undefined ? o.x0 : 70, xhi = o.x1 !== undefined ? o.x1 : vw - 70;
      var x2 = clamp((o.cx || vw / 2) + rel / (Math.PI / 2) * vw * 0.4, xlo, Math.max(xlo, xhi)), y2 = Math.round(hz + (o.dy || 40) + Math.sin(t * 0.8) * 1);
      vaporPuffs(ctx, e.kind, Math.round(x2), y2, sc2, t, 0.5);
      drawCloud(ctx, e.kind, Math.round(x2), y2, sc2, t);
      ctx.globalAlpha = 0.5; R(ctx, 0, hz - 1, vw, 1, K.col); ctx.globalAlpha = 1;
      return;
    }
    var x = clamp(240 + rel / (Math.PI / 2) * 230, 80, 400), sc = clamp(1.5 - d / (cell() * SCALE_R), 0.6, 1.2);
    var y = 128 + Math.round(Math.sin(t * 0.8) * 1);
    if (K.taunt) {
      var fx = Math.round(x - 32), fy = 50;
      if (!flameheartRaster(ctx, fx, fy, 64, 64)) ctx.drawImage(Portraits.BUST[Math.sin(t * 9) > 0.15 ? 'flameheart2' : 'flameheart'], fx, fy, 64, 64);
      var line = TAUNTS[Math.floor(t / 4) % TAUNTS.length], px = fx > 250 ? fx - 196 : fx + 68;
      Art.panel(ctx, px, fy + 22, 190, 16, 'dark'); T(ctx, line, px + 95, fy + 27, 'red', 'center');
    }
    vaporPuffs(ctx, e.kind, x, y, sc, t, 0.5);
    drawCloud(ctx, e.kind, x, y, sc, t);
    ctx.globalAlpha = 0.5; R(ctx, 0, 117, W, 1, K.col); ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------ HUD */
  function hud(b, g) {
    var e = S().we; if (!e) return;
    var K = KINDS[e.kind];
    b('[EVENT]', 'evt', K.taunt ? 'red' : 'teal', function () { g.state = 'map'; g.mapTab = 0; sfx('map'); });
  }
  function hudDraw(ctx, g) {
    if (banner && g.state === 'play') { Art.panel(ctx, 70, 28, 320, 22, 'dark'); if (!flameheartRaster(ctx, 74, 31, 18, 18)) { R(ctx, 74, 32, 14, 14, '#2a0a02'); ctx.drawImage(Portraits.BUST.flameheart, 74, 32, 14, 14); } T(ctx, 'FLAMEHEART: ' + banner.s, 98, 36, 'red', 'left'); }
  }
  function sail() {
    var g = G(), e = S().we; if (!e || g.mode !== 'sail' || introCalm()) return null;
    if (Math.hypot(e.x - g.sloop.x, e.y - g.sloop.y) > cell() * ENGAGE_R) return null;
    return { label: '[A] ENGAGE: ' + KINDS[e.kind].name, run: function () {
      /* Fort Raids storm the charted fort on foot; fleet and ember clouds stay ship frays */
      if (e.kind === 'fort') Extras.open('fortwave', { kind: 'fort', fort: e.fort, anchor: e.anchor });
      else Extras.open('fray', { kind: e.kind });
    } };
  }

  /* ------------------------------------------------------------ the engagement: broadsides against the manifested foe */
  var F = null;
  var FRAY = { overWorld: false };
  FRAY.open = function (o) {
    /* legacy callers and old saves must never start the ship-siege loop for a Fort Raid: hand it to the on-foot wave encounter */
    if (!o || o.kind === 'fort') { Extras.open('fortwave', { kind: 'fort', fort: o && o.fort, anchor: o && o.anchor }); return; }
    var K = KINDS[o.kind];
    F = { k: o.kind, K: K, hp: K.hp, hull: K.hull, lane: 1, t: 0, reload: 0, balls: [], tele: [], nextFire: 2.4, ph: 'play', shake: 0, msg: 'LEFT/RIGHT: DODGE   [A]: FIRE IN THE GREEN', flash: 0, hitT: 0, splash: [] };
  };
  FRAY.close = function () { F = null; };
  function mark() { return (Math.sin(F.t * 2.7) + 1) / 2; }
  FRAY.nav = function (d) { if (!F || F.ph !== 'play') return; if (d === 'left') F.lane = Math.max(0, F.lane - 1); else if (d === 'right') F.lane = Math.min(2, F.lane + 1); };
  FRAY.A = function () {
    if (!F) return;
    if (F.ph === 'win' || F.ph === 'lose') { Extras.close('play'); return; }
    if (F.reload > 0) return;
    F.reload = 0.55; sfx('sword');
    var good = Math.abs(mark() - 0.5) < 0.17;
    F.balls.push({ x: 120 + F.lane * 120, y: 240, hit: good, t: 0 });
  };
  FRAY.back = function () { if (F && F.ph === 'play') { F.msg = 'NO RETREAT! FIGHT ON, CAPTAIN'; sfx('error'); } else Extras.close('play'); };
  FRAY.update = function (dt) {
    if (!F) return;
    F.t += dt; F.reload = Math.max(0, F.reload - dt); F.shake = Math.max(0, F.shake - dt * 6); F.hitT = Math.max(0, F.hitT - dt);
    if (F.ph !== 'play') return;
    F.balls.forEach(function (b) { b.t += dt * 1.8; });
    F.balls = F.balls.filter(function (b) {
      if (b.t >= 1) { if (b.hit) { F.hp--; F.hitT = 0.3; F.shake = 2; sfx('clunk'); if (F.hp <= 0) win(); } else { F.splash.push({ x: b.x, y: 90, t: 0 }); sfx('splash'); } return false; }
      return true;
    });
    F.splash.forEach(function (s) { s.t += dt; }); F.splash = F.splash.filter(function (s) { return s.t < 0.5; });
    F.nextFire -= dt;
    if (F.nextFire <= 0) {
      var lanes = [ri(0, 2)]; if (F.k === 'ember' && F.hp <= F.K.hp / 2) { var l2 = ri(0, 2); if (l2 !== lanes[0]) lanes.push(l2); }
      lanes.forEach(function (l) { F.tele.push({ lane: l, t: 1.0 }); });
      F.nextFire = F.K.fire * rnd(0.8, 1.2); sfx('burn');
    }
    F.tele.forEach(function (tl) {
      tl.t -= dt;
      if (tl.t <= 0 && F.ph === 'play') {
        if (tl.lane === F.lane) { F.hull--; F.shake = 5; F.flash = 0.3; sfx('clunk'); F.msg = 'HIT!'; if (F.hull <= 0) { F.ph = 'lose'; sfx('error'); } }
        else { F.msg = 'DODGED!'; sfx('coin'); }
      }
    });
    F.tele = F.tele.filter(function (tl) { return tl.t > 0; });
    F.flash = Math.max(0, F.flash - dt);
  };
  function win() {
    if (F.ph === 'win') return;            /* two shells in one frame pay the kraken once */
    F.ph = 'win'; var K = F.K, s = S(), g = G(), ev = s.we;
    /* 60% personal / 40% crew hoard through the shared payout split; a Fort Raid breaks the fort vault (tier 3 chest) */
    var pay = Crew.payout(K.gold + Math.round(K.gold / 2), K.vault ? 'fort raid' : F.k);
    Extras.guildXp(K.xp, 350);
    var curse = Extras.rollCurse(0.4), tier = K.vault ? 3 : 2;
    g.sloop.chests.push({ tier: tier, ashen: F.k === 'ember', curse: curse });
    F.reward = { gold: pay.personal, hoard: pay.hoard, curse: curse, tier: tier, vault: !!K.vault };
    s.we = null; s.weDone++;
    /* commendation tracks: naval wins count every cloud battle, roar only the ember tornado */
    if (window.Cmd && Cmd.bump) { Cmd.bump('naval', 1); if (F.k === 'ember') Cmd.bump('roar', 1); }
    /* Field Journal bestiary + on-board counters; event recap bumps Extras.stat('event', 1) */
    Extras.onMonsterSlain(K.boss);
    var where = ev && ev.anchor ? ' OVER ' + ev.anchor : '', title = K.name + ' BROKEN' + (K.vault ? ' - FORT VAULT CLAIMED' : '');
    Extras.recap(title, 'THE ' + K.cloud + where + ' IS BROKEN. +' + pay.personal + 'g PERSONAL, +' + pay.hoard + 'g HOARD.' + (curse ? ' ' + Extras.curseName(curse) + ' ON DECK.' : ''), pay.personal);
    sfx('chest'); Extras.save();
  }
  function drawShip(ctx, x, y, t) {
    var b = Math.round(Math.sin(t * 3 + x) * 1);
    R(ctx, x - 20, y + 6 + b, 40, 8, '#2a160a'); R(ctx, x - 18, y + 3 + b, 36, 6, '#6e4a2c'); R(ctx, x - 18, y + 3 + b, 36, 1, '#a8743c');
    R(ctx, x - 14, y + 11 + b, 28, 1, '#9a6a35'); R(ctx, x - 1, y - 26 + b, 3, 30, '#4a2f1b');
    R(ctx, x + 2, y - 24 + b, 14, 20, '#e8e0cc'); R(ctx, x + 2, y - 24 + b, 14, 1, '#fff'); R(ctx, x + 10, y - 24 + b, 6, 20, '#c9bda4'); R(ctx, x + 2, y - 6 + b, 14, 2, '#b9ad94');
    R(ctx, x - 12, y - 4 + b, 12, 8, '#a4161a'); R(ctx, x - 12, y - 4 + b, 12, 1, '#e04a4a');
  }
  /* ------------------------------------------------------------ responsive fray arena + weather + masonry
     The arena fills the whole buffer in every view: wide landscape (844x390 -> 693x320), tall portrait
     (390x844 -> 480x1039) and the 480x320 desktop buffer. Sky, weather and foe share one layer so the
     skull cloud, fleet clouds and ember tornado sit in the storm instead of covering the HUD. */
  function frayLayout(K) {
    var V = window.Viewport || {};
    var flag = function (k) { var q = V ? V[k] : false; return !!(typeof q === 'function' ? q() : q); };
    var mob = flag('mobile'), port = mob && flag('portrait'), land = mob && flag('landscape');
    var vw = Math.max(360, Math.round(V.w || W)), vh = Math.max(240, Math.round(V.h || H));
    var ts = port ? 2 : 1;
    var foot = port ? clamp(Math.round(vh * 0.225), 200, 260) : 0;      /* DOM d-pad / A-B pad zone under the arena */
    var Hh = vh - foot;
    var sky = Math.round(clamp(Hh * 0.46, 132, port ? 330 : 156));
    var gap = port ? 122 : (land ? Math.min(158, Math.round(vw * 0.21)) : 120);
    var cx = Math.round(vw / 2), lanes = [cx - gap, cx, cx + gap];
    var topY = 8, hudH = port ? 40 : 30;
    var foeW = port ? Math.min(236, Math.round(vw * 0.52)) : Math.min(216, Math.round(vw * 0.42));
    var n = Math.max(1, (K && K.hull) | 0 || 4);
    var pipW = port ? 12 : 11, pipStep = port ? 17 : 13, pipX0 = port ? 64 : 40;
    var hullW = pipX0 + n * pipStep + 4, hullX = vw - 8 - hullW;
    var barW = port ? Math.min(vw - 96, 360) : (land ? Math.min(320, vw - 220) : 280);
    var bx = Math.round((vw - barW) / 2);
    var barY = Hh - 22, promptY = barY - 22, shipY = promptY - 26;
    var wallH = Math.round(clamp(Hh * 0.19, 56, port ? 96 : 74));
    var wallTop = sky - Math.round(wallH * 0.62), wallBase = sky + Math.round(wallH * 0.38);
    return { V: V, mob: mob, port: port, land: land, vw: vw, vh: vh, ts: ts, foot: foot, H: Hh, sky: sky, cx: cx, gap: gap, lanes: lanes,
      topY: topY, hudH: hudH, foeW: foeW, n: n, pipW: pipW, pipStep: pipStep, pipX0: pipX0, hullW: hullW, hullX: hullX,
      barW: barW, bx: bx, barY: barY, promptY: promptY, shipY: shipY, wallH: wallH, wallTop: wallTop, wallBase: wallBase };
  }
  function hsh(x, y) { var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function dth(ctx, x, y, w, h, col, phase) {
    ctx.fillStyle = col;
    for (var yy = 0; yy < h; yy++) for (var xx = ((yy + (phase | 0)) & 1); xx < w; xx += 2) ctx.fillRect(Math.round(x + xx), Math.round(y + yy), 1, 1);
  }
  function wrapTxt(s, maxc) {
    var words = String(s || '').split(' '), out = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (t.length > maxc && cur) { out.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) out.push(cur); return out;
  }
  function bands2(ctx, y0, y1, cols, vw) {
    var n = cols.length, bh = (y1 - y0) / n;
    for (var i = 0; i < n; i++) {
      var ya = Math.round(y0 + i * bh), yb = Math.round(y0 + (i + 1) * bh);
      R(ctx, 0, ya, vw, Math.max(1, yb - ya), cols[i]);
      if (i > 0) { ctx.fillStyle = cols[i - 1]; for (var x = 0; x < vw; x += 2) { ctx.fillRect(x + (ya & 1), ya, 1, 1); ctx.fillRect(x + ((ya + 1) & 1), ya + 1, 1, 1); } }
    }
  }
  function mound(ctx, cx, baseY, rx, ry, colA, colB, cap) {
    for (var y = 0; y < ry; y++) {
      var k = (ry - 1 - y) / ry, ww = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)));
      if (ww < 1) continue;
      R(ctx, cx - ww, baseY - ry + y, ww * 2, 1, y < (cap || 2) ? colB : colA);
    }
  }
  function bank2(ctx, cx, baseY, halfW, cols, t, drift) {
    /* four stepped storm banks: upper tiers lit, lower tiers deep; the top rows are dithered so the bank melts into the sky */
    var tiers = [[0.50, 0.30, 0.88], [0.82, 0.38, 0.92], [0.30, 0.22, 0.86], [1.0, 0.48, 1.0]];
    for (var i = 0; i < tiers.length; i++) {
      var u = tiers[i][0], w = halfW * tiers[i][1], hgt = Math.max(8, Math.round(halfW * tiers[i][2] * 0.34));
      var mx = Math.round(cx + (u - 0.5) * halfW * 1.8 + Math.sin(t * 0.22 + i * 1.7) * (drift || 2) * 3);
      var by = baseY - (i % 2) * Math.round(hgt * 0.3);
      mound(ctx, mx, by, Math.round(w + w * 0.35), hgt, cols[1 + (i % 2)], cols[2 + (i % 2)], 3);
      dth(ctx, mx - Math.round(w * 1.15), by - hgt, Math.round(w * 2.3), 3, cols[i % 2], i);
    }
  }
  function vaporPuffs(ctx, kind, cx, cy, sc, t, a) {
    var cols = kind === 'ember' ? ['#3a3a46', '#6a6a7c'] : kind === 'fleet' ? ['#3b2a52', '#5a4478'] : ['#283446', '#465a74'];
    if (a !== undefined) ctx.globalAlpha = a;
    for (var i = 0; i < 6; i++) {
      var ph = i / 5, w = Math.round((11 + 7 * Math.sin(i * 2.1 + 1)) * sc), h = Math.max(2, Math.round(4 * sc));
      var px = Math.round(cx + (ph - 0.5) * 104 * sc + Math.sin(t * 0.7 + i * 1.7) * 3 * sc);
      var py = Math.round(cy + (kind === 'ember' ? 26 : 20) * sc + Math.cos(t * 0.9 + i) * 1.5 * sc);
      for (var ry = 0; ry < h; ry++) {
        var ww = Math.round(w * (1 - Math.abs(ry - (h - 1) / 2) / (h / 2 + 0.6)));
        for (var xx = -ww; xx <= ww; xx++) { if (((xx + ry + i) & 1) && ry > 0) continue; R(ctx, px + xx, py + ry, 1, 1, ry === 0 ? cols[1] : cols[0]); }
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawFraySky(ctx, F, G, t) {
    var vw = G.vw, sky = G.sky, Hh = G.H, vh = G.vh, kind = F.k;
    var skyC = kind === 'ember' ? ['#2a0f0a', '#4a1a0a', '#7a2a0c', '#a8480f'] : kind === 'fleet' ? ['#10182a', '#1c2744', '#2c3a64', '#44558a'] : ['#16212b', '#22303c', '#33465a', '#4d6580'];
    var seaC = kind === 'ember' ? ['#3a1408', '#2e1006', '#240c05', '#1a0903'] : ['#12303f', '#0f2834', '#0c202b', '#091822'];
    bands2(ctx, 0, sky, skyC, vw);
    bands2(ctx, sky, Hh, seaC, vw);
    if (vh > Hh) { R(ctx, 0, Hh, vw, vh - Hh, '#081420'); dth(ctx, 0, Hh, vw, 6, seaC[3], 0); }
    /* horizon glint + rolling wave rows across the whole arena width */
    R(ctx, 0, sky, vw, 1, kind === 'ember' ? 'rgba(255,190,120,.30)' : (kind === 'fleet' ? 'rgba(170,190,240,.26)' : 'rgba(200,232,244,.30)'));
    var rows = 5, waveCol = kind === 'ember' ? '#a8480f' : (kind === 'fleet' ? '#2b4a72' : '#2f6f8a');
    for (var i = 0; i < rows; i++) {
      var yy = Math.round(sky + 16 + (i / (rows - 1)) * (Hh - sky - 34));
      R(ctx, 0, yy, vw, 1, 'rgba(8,24,34,.28)');
      for (var x = 0; x < vw; x += 24) {
        var wx = Math.round(x + ((t * (6 + i * 3) * (i % 2 ? -1 : 1)) % 24) + 24) % (vw + 24) - 12;
        R(ctx, wx, yy, 10, 1, waveCol); R(ctx, wx + 3, yy - 1, 4, 1, waveCol);
      }
    }
    /* broken whitecaps */
    for (var w = 0; w < 22; w++) {
      var hx = ((w * 197 + Math.floor(t * (5 + (w % 5) * 1.8))) % (vw + 60)) - 30;
      var hy = sky + 14 + ((w * 53) % Math.max(12, Hh - sky - 28)) + Math.round(Math.sin(t * 1.4 + w * 2.1) * 2);
      var hw = 4 + (w % 4) * 2;
      R(ctx, hx, hy, hw, 1, kind === 'ember' ? 'rgba(255,170,90,.42)' : 'rgba(233,251,255,.5)');
      if (w % 3 === 0) R(ctx, hx + 1, hy - 1, Math.max(2, hw - 3), 1, 'rgba(233,251,255,.35)');
    }
  }

  function drawFrayWeather(ctx, F, G, t) {
    var vw = G.vw, sky = G.sky, cx = G.cx, port = G.port, kind = F.k, broken = F.ph === 'win';
    var jig = Math.round(Math.sin(t * 6) * (F.hitT > 0 ? 3 : 0.6));
    if (kind === 'fort') {
      var halfW = Math.round(Math.min(vw * 0.42, port ? 210 : 250));
      var baseY = G.wallTop + Math.round(G.wallH * 0.22);
      /* distant storm bank along the horizon left and right of the keep */
      for (var i = 0; i < 7; i++) {
        var hx = Math.round((i / 6) * vw + Math.sin(i * 2.3) * 14), rw2 = 34 + ((i * 29) % 26), ry2 = 7 + ((i * 13) % 7);
        for (var y = 0; y < ry2; y++) { var ww = Math.round(rw2 * Math.sqrt(Math.max(0, 1 - Math.pow((ry2 - y) / ry2, 2)))); R(ctx, Math.max(0, hx - ww), G.wallTop + 14 - ry2 + y, Math.min(vw, ww * 2), 1, y < ry2 * 0.35 ? '#2a3a4e' : '#1b2736'); }
      }
      /* rolling vapor bank the skull cloud condenses out of */
      bank2(ctx, cx + jig, baseY - Math.round(6 * (port ? 1.6 : 1)), halfW, ['#1a2432', '#243244', '#33465c', '#465a74'], t, 0.5);
      /* rain curtains drifting through the sky, kept clear of the skull so it stays readable */
      for (var r = 0; r < 34; r++) {
        var rx = ((r * 61 + t * (150 + (r % 3) * 30)) % (vw + 60)) - 30;
        var ryy = ((r * 47 + t * (240 + (r % 4) * 40)) % (sky + 26)) - 12;
        if (rx > cx - halfW * 0.55 && rx < cx + halfW * 0.55 && ryy > baseY - 64 && ryy < baseY + 6) continue;
        ctx.fillStyle = 'rgba(178,212,228,.30)'; ctx.fillRect(Math.round(rx), Math.round(ryy), 1, 5); ctx.fillRect(Math.round(rx) - 1, Math.round(ryy) + 2, 1, 3);
      }
      /* green sheet-lightning pulse behind the bank */
      if ((t % 3.4) < 0.10) { ctx.globalAlpha = 0.14; R(ctx, 0, 0, vw, sky, '#bfffd0'); ctx.globalAlpha = 1; }
    } else if (kind === 'fleet') {
      /* violet galleon-cloud bank: low storm shelf behind the three ships */
      bank2(ctx, cx, G.sky - 2, Math.max(vw * 0.5, 240), ['#161f36', '#1c2744', '#27345a', '#2c3a64'], t, 0.4);
      /* sparse stars above the shelf */
      for (var s = 0; s < 26; s++) {
        var sx = Math.round(((s * 97 + 31) % (vw - 16)) + 8), sy = Math.round(((s * 53 + 11) % Math.max(10, G.sky - 96)) + G.topY + G.hudH + 6);
        if (Math.sin(t * 2 + s) > -0.6) R(ctx, sx, sy, 1, 1, s % 4 ? '#cfe0ff' : '#ffffff');
      }
      /* ghost-green lantern glints drifting between the ships */
      for (var q2 = 0; q2 < 8; q2++) {
        var gx2 = Math.round((q2 / 7) * (vw - 40) + 20 + Math.sin(t * 0.8 + q2 * 1.9) * 10);
        var gy2 = Math.round(G.sky - 30 + Math.cos(t * 1.1 + q2) * 14);
        if (Math.floor(t * 2 + q2) % 3) R(ctx, gx2, gy2, 2, 2, '#7dffd1');
      }
    } else {
      /* volcanic sky: heat glow behind the funnel, ash shelf at the top, embers rising and a red glow on the sea */
      var esc = G.port ? 3.0 : (G.land ? 2.15 : 1.8);
      var ecy = G.sky + 10 - Math.round((63 * esc) / 2);
      var gl = Math.round(63 * esc * 1.2);
      for (var gy = -gl; gy <= gl; gy += 2) {
        var gw = Math.round(gl * Math.sqrt(Math.max(0, 1 - (gy * gy) / (gl * gl))));
        if (gy % 4 === 0) dth(ctx, cx - gw, ecy + gy, gw * 2, 2, '#c85a14', 0);
        else if (gy % 4 === 2) dth(ctx, cx - Math.round(gw * 0.7), ecy + gy, Math.round(gw * 1.4), 1, '#ffb347', 1);
      }
      for (var a2 = 0; a2 < 6; a2++) {
        var ax2 = Math.round((a2 / 5) * vw + Math.sin(t * 0.3 + a2) * 8), arx = 40 + ((a2 * 31) % 26), ary = 9 + ((a2 * 17) % 7);
        for (var ay = 0; ay < ary; ay++) { var aw = Math.round(arx * Math.sqrt(Math.max(0, 1 - Math.pow((ary - ay) / ary, 2)))); R(ctx, Math.max(0, ax2 - aw), G.topY + G.hudH + 2 + ay, Math.min(vw, aw * 2), 1, ay < 3 ? '#3a1c14' : '#24100c'); }
      }
      for (var e2 = 0; e2 < 26; e2++) {
        var q = ((t * (0.25 + (e2 % 5) * 0.05) + e2 / 26) % 1);
        var ex2 = cx + Math.round(Math.sin(q * 7 + e2 * 2.3) * (18 + q * 60) + (hsh(e2, 3) - 0.5) * 30);
        var ey2 = Math.round(G.sky + 16 - q * (G.sky - G.topY - G.hudH + 2));
        if (ey2 > G.topY + G.hudH + 4) R(ctx, ex2, ey2, 2, 2, q < 0.35 ? '#ffe08a' : q < 0.7 ? '#ff9a2e' : '#c8441a');
      }
      var fw = Math.round(Math.min(vw * 0.34, 190));
      for (var ry3 = 0; ry3 < 10; ry3 += 2) dth(ctx, cx - fw + ry3 * 6, G.sky + 4 + ry3, (fw - ry3 * 6) * 2, 1, ry3 < 4 ? '#e86a14' : '#a8480f', ry3 & 2);
    }
  }
  function drawFortWall(ctx, F, G, t) {
    var vw = G.vw, wt = G.wallTop, wb = G.wallBase, wh = wb - wt, port = G.port;
    var broken = F.ph === 'win';
    var cx = G.cx + (F.hitT > 0 ? Math.round(Math.sin(F.hitT * 46) * 2) : 0);
    var x0 = Math.max(6, Math.round(vw * 0.03)), x1 = vw - x0;
    var tw = Math.round(clamp(vw * 0.19, 96, port ? 150 : 128));
    var tx0 = cx - Math.round(tw / 2), tx1 = tx0 + tw;
    var merH = Math.max(7, Math.round(wh * 0.22)), faceTop = wt + merH;
    var plinth = Math.max(6, Math.round(wh * 0.17));
    var INK = '#14100d', ST = ['#231f1c', '#2f2a25', '#3d3730', '#4d453b', '#635a4c'];
    var TMB = ['#1a110a', '#3a2515', '#5a3a1f', '#7c5228'];
    function face(fx0, fx1, fy0, fy1, seed) {
      var fw = fx1 - fx0, fh = fy1 - fy0; if (fw < 2 || fh < 2) return;
      R(ctx, fx0 - 1, fy0 - 1, fw + 2, fh + 2, INK);
      var rows = Math.max(2, Math.round(fh / (port ? 15 : 11))), rh = fh / rows;
      for (var r = 0; r < rows; r++) {
        var ya = Math.round(fy0 + r * rh), yb = Math.round(fy0 + (r + 1) * rh), bh = Math.max(2, yb - ya);
        var isP = r === rows - 1;
        var bw = isP ? Math.round(fw / Math.max(1, Math.round(fw / (port ? 34 : 24)))) : Math.round(fw / Math.max(1, Math.round(fw / (port ? 26 : 17))));
        bw = Math.max(8, bw);
        var off = (r & 1) ? -Math.round(bw / 2) : 0;
        for (var bx = fx0 + off; bx < fx1; bx += bw) {
          var ax = Math.max(fx0, bx), ex = Math.min(fx1, bx + bw); if (ex - ax < 2) continue;
          var q = hsh(ax + seed * 13, r * 7 + seed);
          if (isP) R(ctx, ax, ya, ex - ax, bh, q < 0.4 ? '#1b2326' : q < 0.75 ? '#232b2d' : '#2b3333');
          else R(ctx, ax, ya, ex - ax, bh, ST[q < 0.2 ? 0 : q < 0.45 ? 1 : q < 0.72 ? 2 : q < 0.9 ? 3 : 4]);
          R(ctx, ex - 1, ya, 1, bh, INK);
          if (bx > fx0 + 1) R(ctx, bx, ya, 1, bh, 'rgba(18,14,11,.6)');
          R(ctx, ax, ya, ex - ax, 1, isP ? '#3a4a4c' : 'rgba(240,216,170,.12)');
          R(ctx, ax, yb - 1, ex - ax, 1, INK);
          if (q > 0.87 && bh > 6) { R(ctx, ax + 2, ya + 2, 3, 1, INK); R(ctx, ax + 2, ya + 2, 1, 3, INK); }
          if (q > 0.48 && q < 0.55 && bh > 6) { var mx = ax + Math.floor((ex - ax) / 2); R(ctx, mx, ya + 1, 1, bh - 3, '#1c1815'); R(ctx, mx + ((r & 1) ? 1 : -1), ya + Math.floor(bh / 2), 1, 2, '#1c1815'); }
        }
      }
      /* wet dark band at the waterline + seaweed and moss creeping up the plinth */
      var wbH = Math.max(2, Math.round(plinth * 0.4));
      R(ctx, fx0, fy1 - wbH, fw, wbH, 'rgba(10,22,28,.55)');
      for (var mx2 = fx0 + 2; mx2 < fx1 - 3; mx2 += 4) {
        var mq = hsh(mx2, seed + 91);
        if (mq > 0.55) R(ctx, mx2, fy1 - 1 - Math.floor(mq * plinth * 0.7), 2 + (mq > 0.82 ? 2 : 0), 1 + Math.floor(mq * 3), mq > 0.78 ? '#587a48' : '#3f5a3a');
      }
    }
    function merlon(mx, my, mw, mh, seed) {
      R(ctx, mx - 1, my - 1, mw + 2, mh + 1, INK);
      R(ctx, mx, my, mw, mh, ST[2]);
      R(ctx, mx, my, mw, 3, ST[4]); R(ctx, mx, my + 1, mw, 1, ST[3]);
      R(ctx, mx + mw - 3, my + 3, 3, mh - 3, ST[1]);
      R(ctx, mx + 1, my + 4, 2, mh - 5, ST[3]);
      dth(ctx, mx + 4, my + 5, Math.max(1, mw - 8), Math.max(1, mh - 7), ST[1], seed & 1);
      for (var c = 0; c < mw; c += 6) R(ctx, mx + c + 1, my + 3, 1, mh - 4, 'rgba(18,14,11,.45)');
    }
    /* 1. side-wall battlements behind the wall face (skipping the tower span) */
    var per = port ? 42 : 30, mw = Math.round(per * 0.52);
    for (var mx = x0 + 3; mx < x1 - mw - 2; mx += per) {
      if (mx + mw > tx0 - 2 && mx < tx1 + 2) continue;
      if (broken && hsh(mx, 5) > 0.62) continue;
      merlon(mx, wt, mw, merH, mx);
    }
    /* 2. tower battlements, side faces, then the taller tower face in front */
    var towerTop = wt - Math.round(wh * 0.46), tPer = port ? 38 : 26, tMw = Math.round(tPer * 0.54);
    for (var tm = tx0 + 3; tm < tx1 - tMw - 2; tm += tPer) {
      if (broken && tm > tx1 - tMw * 2.6) continue;
      merlon(tm, towerTop, tMw, merH, tm + 7);
    }
    face(x0, tx0 + 1, faceTop, wb, 3);
    face(tx1 - 1, x1, faceTop, wb, 11);
    face(tx0, tx1, towerTop + merH, wb, 23);
    if (broken) { R(ctx, tx1 - Math.round(tMw * 2.6) - 1, towerTop + 5, Math.round(tMw * 2.4), merH - 4, ST[1]); R(ctx, tx1 - Math.round(tMw * 2.6) - 1, towerTop + 5 + merH - 5, Math.round(tMw * 2.4), 1, INK); }
    /* 3. embrasures (cannon ports) on the side walls */
    var portW = port ? 12 : 9, portH = port ? 8 : 6;
    [x0 + (tx0 - x0) * 0.34, x0 + (tx0 - x0) * 0.72, tx1 + (x1 - tx1) * 0.28, tx1 + (x1 - tx1) * 0.66].forEach(function (ex, i) {
      if (ex < x0 + 14 || ex > x1 - 14 - portW) return;
      var ey = faceTop + Math.round((wb - plinth - faceTop) * 0.32);
      R(ctx, ex - 1, ey - 1, portW + 2, portH + 2, INK); R(ctx, ex, ey, portW, portH, '#070b0a');
      R(ctx, ex, ey + portH - 2, portW, 2, '#1a2220'); R(ctx, ex - 2, ey + portH, portW + 4, 2, ST[4]); R(ctx, ex - 2, ey + portH + 2, portW + 4, 1, INK);
      if (i % 2 === 0 && !broken) R(ctx, ex + 2, ey + 2, 2, 1, '#2f8a64');
    });
    /* 4. tower: two arrow-slits with the green ward glow, and the arched sea gate with a portcullis */
    var slitW = Math.max(5, Math.round(tw * 0.085)), slitH = Math.round(wh * 0.34);
    [cx - Math.round(tw * 0.24) - Math.round(slitW / 2), cx + Math.round(tw * 0.24) - Math.round(slitW / 2)].forEach(function (sx, i) {
      var sy = towerTop + merH + Math.round(wh * 0.16);
      R(ctx, sx - 1, sy - 1, slitW + 2, slitH + 2, INK); R(ctx, sx, sy, slitW, slitH, '#070b0a');
      R(ctx, sx, sy, slitW, 2, ST[4]);
      if (!broken) {
        var lit = Math.sin(t * 4 + i * 1.5) > -0.2;
        dth(ctx, sx + 1, sy + 3, slitW - 2, slitH - 6, '#1f6a2a', 0);
        R(ctx, sx + Math.floor(slitW / 2) - 1, sy + Math.round(slitH * 0.42), 2, 4, lit ? '#bfffbf' : '#7dff7d');
        R(ctx, sx + 1, sy + Math.round(slitH * 0.75), slitW - 2, 2, '#7dff7d');
        for (var gy = 0; gy < Math.round(wh * 0.22); gy += 2) dth(ctx, sx - Math.floor(gy / 3), sy + slitH + 2 + gy, slitW + Math.floor(gy * 1.3), 1, 'rgba(125,255,125,.16)', gy);
      } else {
        R(ctx, sx + 1, sy + slitH - 4, slitW - 2, 3, '#c85a14'); dth(ctx, sx + 1, sy + 3, slitW - 2, slitH - 7, '#1a2a1c', 0);
      }
    });
    var gw = Math.round(tw * 0.36), gh = Math.round(wh * (broken ? 0.4 : 0.46)), gx = cx - Math.round(gw / 2), gyb = wb - 2, gyt = gyb - gh;
    R(ctx, gx - 2, gyt - 2, gw + 4, gh + 2, INK);
    for (var ar = 0; ar < gh; ar++) {
      var u = ar / Math.max(1, gh - 1), wRow = Math.round(gw * (0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 0.3 - u) / 0.3, 2)))));
      var ax0 = cx - Math.round(wRow / 2);
      R(ctx, ax0, gyb - gh + ar, wRow, 1, ar < 3 ? ST[3] : '#080d0c');
      if (ar >= 3) {
        if (!broken) {
          dth(ctx, ax0 + 2, gyb - gh + ar, Math.max(1, wRow - 4), 1, 'rgba(31,106,42,.75)', ar);
          if (u > 0.55) dth(ctx, ax0 + 3, gyb - gh + ar, Math.max(1, wRow - 6), 1, '#7dff7d', ar);
        } else dth(ctx, ax0 + 2, gyb - gh + ar, Math.max(1, wRow - 4), 1, '#3a2414', ar);
      }
    }
    if (!broken) {
      for (var pb = cx - Math.round(gw / 2) + 3; pb < cx + Math.round(gw / 2) - 2; pb += 5) R(ctx, pb, gyb - gh + 4, 1, Math.round(gh * 0.55), TMB[2]);
      R(ctx, cx - Math.round(gw / 2) + 2, gyb - gh + 5, gw - 4, 2, TMB[1]); R(ctx, cx - Math.round(gw / 2) + 3, gyb - gh + 4, gw - 6, 1, TMB[3]);
    } else { R(ctx, gx + 2, gyt + 8, 4, Math.round(gh * 0.5), TMB[1]); R(ctx, gx + 10, gyt + 12, 3, Math.round(gh * 0.34), TMB[2]); }
    /* 5. timber pilings standing in the water in front of the wall */
    var px0 = x0 + (port ? 40 : 30), pStep = port ? 78 : 54, pw = port ? 8 : 6, pTop = wb - Math.round(wh * 0.52), pBot = wb + Math.round(wh * 0.42);
    for (var px = px0; px < x1 - 20; px += pStep) {
      if (px > tx0 - 12 && px < tx1 + 12) continue;
      var psh = Math.round(Math.sin(t * 1.6 + px * 0.05) * 1);
      R(ctx, px - 1, pTop - 1, pw + 2, pBot - pTop + 2 + psh, INK);
      R(ctx, px, pTop, pw, pBot - pTop + psh, TMB[2]); R(ctx, px, pTop, 2, pBot - pTop + psh, TMB[1]); R(ctx, px + 1, pTop, 1, pBot - pTop + psh, TMB[3]);
      R(ctx, px - 2, pTop - 3, pw + 4, 3, TMB[3]); R(ctx, px - 2, pTop - 4, pw + 4, 1, INK); R(ctx, px - 3, pTop, pw + 6, 1, INK);
      for (var rb = 0; rb < pBot - pTop - 10; rb += 9) R(ctx, px - 1, pTop + 6 + rb, pw + 2, 1, 'rgba(18,14,11,.5)');
      R(ctx, px - 1, pTop + Math.round((pBot - pTop) * 0.46), pw + 2, 2, '#b99a5a'); R(ctx, px - 1, pTop + Math.round((pBot - pTop) * 0.46) + 2, pw + 2, 1, '#6a5326');
      var fy = pBot + psh;
      for (var fa = 0; fa < 2; fa++) {
        var fx = fa ? px + pw + 1 : px - 7 - Math.round(2 + Math.sin(t * 3 + px) * 1.5);
        R(ctx, fx, fy - 2, 7, 1, '#e8f8ff'); R(ctx, fx + 1, fy - 3, 4, 1, '#b9dcea'); R(ctx, fx + 2, fy, 6, 1, 'rgba(200,236,248,.6)');
      }
    }
    /* 6. waterline foam lapping the whole base of the wall */
    for (var fx2 = x0; fx2 < x1; fx2 += 3) {
      var ph2 = Math.sin(fx2 * 0.075 + t * 2.1), fy2 = wb + Math.round(ph2 * 1.6);
      if ((Math.floor(fx2 / 3) + Math.floor(t * 2.6)) % 4 === 0) R(ctx, fx2, fy2, 2 + (fx2 % 3), 1, '#dff4fb');
      if ((Math.floor(fx2 / 3) + Math.floor(t * 2.1) + 2) % 6 === 0) R(ctx, fx2, fy2 + 2, 3, 1, 'rgba(190,230,244,.55)');
      if ((fx2 / 3 | 0) % 2 === 0) R(ctx, fx2, fy2 + 3, 3, 1, 'rgba(8,22,30,.45)');
    }
    R(ctx, x0 - 1, wb - 1, x1 - x0 + 2, 1, 'rgba(20,16,13,.75)');
    /* 7. broken state: cracks, smoke columns and fallen blocks */
    if (broken) {
      for (var ck = 0; ck < 3; ck++) {
        var ckx = cx - Math.round(tw * 0.3) + ck * Math.round(tw * 0.3), cky = towerTop + merH + 4 + ck * 3;
        for (var cs = 0; cs < Math.round(wh * 0.62); cs += 3) { var ccx = ckx + Math.round(Math.sin(cs * 0.5 + ck) * 2); R(ctx, ccx, cky + cs, 2, 2, INK); R(ctx, ccx + 1, cky + cs, 1, 1, ST[4]); }
      }
      for (var sm = 0; sm < 26; sm++) {
        var q = ((t * 0.24 + sm / 26) % 1);
        var sx2 = cx + Math.round(Math.sin(q * 8 + sm) * (10 + q * 26) + (sm % 2 ? 16 : -16) * (0.5 + q));
        var sy2 = Math.round(towerTop + 6 - q * (port ? 120 : 76));
        if (sy2 < 3) continue;
        var sr = 2 + Math.round(q * (port ? 8 : 5));
        for (var yy2 = -sr; yy2 <= sr; yy2++) for (var xx2 = -sr; xx2 <= sr; xx2++) {
          if (xx2 * xx2 + yy2 * yy2 > sr * sr || ((xx2 + yy2 + sm) & 1) || sy2 + yy2 < 0) continue;
          R(ctx, sx2 + xx2, sy2 + yy2, 1, 1, q < 0.3 ? '#6a6662' : q < 0.7 ? '#4a4744' : '#2f2d2b');
        }
      }
      [[cx - tw * 0.6, wb + 2, 9, 5], [cx + tw * 0.55, wb + 4, 11, 6], [cx + tw * 0.2, wb + 7, 7, 4]].forEach(function (b) {
        R(ctx, b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2, INK); R(ctx, b[0], b[1], b[2], b[3], ST[2]); R(ctx, b[0], b[1], b[2], 1, ST[4]); R(ctx, b[0], b[1] + b[3] - 2, b[2], 2, 'rgba(10,22,28,.5)');
      });
    }
  }

  /* Dock a compact result ribbon at the top of the arena instead of a centred card that buries the fight.
     spec: { title, line2, portLines, note, bad, buttons: [{ label, fn, primary }] }. Portrait stacks wrapped text
     over full-width buttons; landscape and desktop sit wrapped text left and the buttons on the right. */
  function drawRibbon(ctx, G, spec, hot) {
    var ink = function (s, x, y, col, sc) { Art.text(ctx, s, x, y, { color: col, align: 'left', scale: sc || 1, shadow: 'dark' }); };
    var btns = spec.buttons || [];
    if (G.port) {
      var rx = 6, rw = G.vw - 12, pad = 12, cs = 2, maxc = Math.max(12, Math.floor((rw - pad * 2) / 12));
      var tL = wrapTxt(spec.title || '', maxc), l2L = [], nL = spec.note ? wrapTxt(spec.note, maxc) : [];
      (spec.portLines || (spec.line2 ? [spec.line2] : [])).forEach(function (ln) { l2L = l2L.concat(wrapTxt(ln, maxc)); });
      var btnH = 56, gapB = 8, nb = btns.length;
      var textH = tL.length * 20 + l2L.length * 18 + nL.length * 18 + (nL.length ? 2 : 0);
      var rh = 12 + textH + 12 + nb * btnH + Math.max(0, nb - 1) * gapB + 8;
      Art.panel(ctx, rx, 6, rw, rh, 'hud'); R(ctx, rx + 1, 7, rw - 2, 1, '#d4a84f');
      var y = 6 + 12;
      for (var i = 0; i < tL.length; i++) { ink(tL[i], rx + pad, y, 'gold', cs); y += 20; }
      for (var j = 0; j < l2L.length; j++) { ink(l2L[j], rx + pad, y, 'white', cs); y += 18; }
      for (var k = 0; k < nL.length; k++) { ink(nL[k], rx + pad, y, spec.bad ? 'red' : 'grey', cs); y += 18; }
      var rects = [], by = 6 + rh - 8 - nb * btnH - Math.max(0, nb - 1) * gapB;
      for (var b = 0; b < nb; b++) {
        var bx = rx + pad, bw = rw - pad * 2, bh = btnH;
        Art.panel(ctx, bx, by, bw, bh, btns[b].primary ? 'parch' : 'hud');
        Art.text(ctx, btns[b].label, Math.round(G.vw / 2), by + Math.round((bh - 14) / 2), { color: btns[b].primary ? 'ink' : 'gold', align: 'center', scale: 2, shadow: btns[b].primary ? null : 'dark' });
        rects.push({ x: bx, y: by, w: bw, h: bh, label: btns[b].label });
        hot.push({ x: bx, y: by, w: bw, h: bh, fn: btns[b].fn });
        by += bh + gapB;
      }
      return { x: rx, y: 6, w: rw, h: rh, btn: rects[0] || null, buttons: rects };
    }
    var rows = (spec.lines || (spec.line2 ? [spec.line2] : [])), rN = 1 + rows.length + (spec.note ? 1 : 0);
    var bw2 = 112, bh2 = 38, gap2 = 8, rw2 = G.vw - 12, ry2 = 6, pad2 = 12, rh2 = Math.max(30, rN * 11 + 13);
    var nb2 = btns.length, totalB = nb2 * bw2 + Math.max(0, nb2 - 1) * gap2;
    var allow = rw2 - totalB - pad2 * 3;
    var fit = function (s) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, allow, 1) : s; };
    var t1 = fit(spec.title || ''), lns = rows.map(fit), t3 = spec.note ? fit(spec.note) : '';
    var inner = Math.max(Art.textWidth(t1), Art.textWidth(t3), lns.reduce(function (m, s) { return Math.max(m, Art.textWidth(s)); }, 0));
    var rw3 = Math.min(rw2, Math.max(380, inner + totalB + pad2 * 3)), rx3 = Math.round((G.vw - rw3) / 2);
    Art.panel(ctx, rx3, ry2, rw3, rh2, 'hud'); R(ctx, rx3 + 1, ry2 + 1, rw3 - 2, 1, '#d4a84f');
    ink(t1, rx3 + pad2, ry2 + 6, 'gold', 1);
    for (var li = 0; li < lns.length && li < 2; li++) ink(lns[li], rx3 + pad2, ry2 + 17, 'white', 1);
    if (t3) ink(t3, rx3 + pad2, ry2 + (lns.length ? 28 : 17), spec.bad ? 'red' : 'grey', 1);
    var bx0 = rx3 + rw3 - totalB - 8, rects2 = [];
    for (var b2 = 0; b2 < nb2; b2++) {
      var bx3 = bx0 + b2 * (bw2 + gap2), by3 = ry2 + Math.round((rh2 - bh2) / 2);
      Art.panel(ctx, bx3, by3, bw2, bh2, btns[b2].primary ? 'parch' : 'hud');
      Art.text(ctx, btns[b2].label, bx3 + Math.round(bw2 / 2), by3 + Math.round((bh2 - 7) / 2), { color: btns[b2].primary ? 'ink' : 'gold', align: 'center', scale: 1, shadow: btns[b2].primary ? null : 'dark' });
      rects2.push({ x: bx3, y: by3, w: bw2, h: bh2, label: btns[b2].label });
      hot.push({ x: bx3, y: by3, w: bw2, h: bh2, fn: btns[b2].fn });
    }
    return { x: rx3, y: ry2, w: rw3, h: rh2, btn: rects2[0] || null, buttons: rects2 };
  }
  /* Fort Raid handoff, shared with the on-foot wave encounter (js/fortraid.js):
     60% personal / 40% crew hoard, tier 3 fort vault chest, guild XP, naval commendation, bestiary, recap,
     90 minute fort cooldown and cloud cleanup. */
  function fortReward(fortId) {
    var K = KINDS.fort, s = S(), g = G(), ev = s.we;
    var pay = Crew.payout(K.gold + Math.round(K.gold / 2), 'fort raid');
    Extras.guildXp(K.xp, 350);
    var curse = Extras.rollCurse(0.4), tier = 3;
    if (g && g.sloop && g.sloop.chests) g.sloop.chests.push({ tier: tier, ashen: false, curse: curse });
    var reward = { gold: pay.personal, hoard: pay.hoard, curse: curse, tier: tier, vault: true };
    s.we = null; s.weDone++;
    var fid = fortId || (ev && ev.fort) || 'fort';
    if (!s.weForts || typeof s.weForts !== 'object') s.weForts = {};
    s.weForts[fid] = now();
    if (window.Cmd && Cmd.bump) Cmd.bump('naval', 1);
    Extras.onMonsterSlain(K.boss);
    var where = (ev && ev.anchor) ? ' OVER ' + ev.anchor : '';
    Extras.recap('FORT RAID BROKEN - FORT VAULT CLAIMED', 'THE ' + K.cloud + where + ' IS BROKEN. +' + pay.personal + 'g PERSONAL, +' + pay.hoard + 'g HOARD.' + (curse ? ' ' + Extras.curseName(curse) + ' ON DECK.' : ''), pay.personal);
    try { Crew.logLine('FORT RAID: ' + (ev && ev.anchor ? ev.anchor.toUpperCase() + ' ' : '') + 'BROKEN. FORT VAULT CLAIMED.'); } catch (e) { }
    sfx('chest'); Extras.save();
    return reward;
  }
  /* Dismissal cleanup: a Fort Raid cloud that is left behind stays pinned to a charted fort; a cloud with no fort left is cleared */
  function settleFortCloud(fortId) {
    var s = S(), g = G(); if (!s.we || s.we.kind !== 'fort') return;
    if (!findFort(s.we.fort)) {
      var af = findFort(fortId) ? fortAnchorOf(findFort(fortId)) : (g ? nearestFort(g) : null);
      if (af) { s.we.x = af.x; s.we.y = af.y; s.we.fort = af.fort; s.we.anchor = af.anchor; }
      else { s.we = null; Extras.save(); return; }
    }
    s.we.v = 2; Extras.save();
  }
  function drawFrayRibbon(ctx, F, G, hot) {
    var K = F.K, spec;
    if (F.ph === 'win') {
      var r = F.reward || { gold: 0, hoard: 0 };
      spec = { title: K.name + ' BROKEN' + (r.vault ? ' - FORT VAULT CLAIMED' : ''),
        line2: '+' + r.gold + ' PERSONAL +' + r.hoard + ' HOARD +350 GUILD XP' + (r.vault ? ' FORT VAULT' : ''),
        /* keep the payout split and the XP line whole so small portrait type never strands single words */
        portLines: ['+' + r.gold + ' PERSONAL +' + r.hoard + ' HOARD', '+350 GUILD XP' + (r.vault ? ' FORT VAULT' : '')],
        note: r.curse ? Extras.curseName(r.curse) + ' ON DECK!' : (r.vault ? 'THE FORT VAULT CHEST IS LASHED TO THE DECK.' : 'A CHEST IS LASHED TO THE DECK.'),
        bad: !!r.curse, buttons: [{ label: 'CONTINUE', primary: true, fn: function () { Extras.close('play'); } }] };
    } else {
      spec = { title: 'YOUR HULL IS SPLINTERED', line2: 'THE CLOUD STILL HANGS ON THE HORIZON. TRY AGAIN.', note: '', buttons: [{ label: 'CONTINUE', primary: true, fn: function () { Extras.close('play'); } }] };
    }
    F.ribbon = drawRibbon(ctx, G, spec, hot);
  }
  FRAY.draw = function (ctx, g, hot) {
    if (!F) return;
    var t = F.t, K = F.K, G = frayLayout(K);
    var sx = F.shake ? Math.round(rnd(-F.shake, F.shake)) : 0;
    var broken = F.ph === 'win';
    drawFraySky(ctx, F, G, t);
    ctx.save(); ctx.translate(sx, 0);
    drawFrayWeather(ctx, F, G, t);
    /* the foes live in the weather layer: vapor bank behind, sprite in front, masonry over the skull cloud base */
    var jig = Math.round(Math.sin(t * 6) * (F.hitT > 0 ? 3 : 0.6));
    if (F.k === 'fort') {
      var fBot = G.wallTop + Math.round(G.wallH * 0.22);
      var maxHalf = Math.min(G.cx - (8 + G.foeW) - 6, G.hullX - G.cx - 6);
      var scV = (fBot - (G.topY + G.hudH + 6)) / 59, scW = maxHalf >= 54 ? maxHalf / 54 : 0;
      var fsc = clamp(scW > 0 ? Math.min(scW, 1.75) : scV, 0.95, G.port ? 2.5 : 1.75);
      var fcy = fBot - Math.round((59 * fsc) / 2);
      vaporPuffs(ctx, 'fort', G.cx + jig, fcy, fsc, t, 0.85);
      drawCloud(ctx, 'fort', G.cx + jig, fcy - (broken ? Math.round(5 * fsc) : 0), fsc, t);
      drawFortWall(ctx, F, G, t);
    } else if (F.k === 'fleet') {
      var lsc = G.port ? 1.22 : (G.land ? 1.22 : 1.0), lgap = G.port ? 150 : G.gap;
      for (var s = 0; s < 3; s++) {
        var gx = G.cx + (s - 1) * lgap + Math.round(Math.sin(t + s) * 6) + jig;
        var gyy = G.sky - 6 - Math.round((60 * lsc) / 2) + (broken ? 8 : 0);
        vaporPuffs(ctx, 'fleet', gx, gyy, lsc, t + s, 0.8);
        drawCloud(ctx, 'fleet', gx, gyy, lsc, t + s);
      }
      var bs = G.port ? 96 : 60, bx = G.vw - bs - 10, by = G.topY + G.hudH + (G.port ? 10 : 4);
      if (!flameheartRaster(ctx, bx, by, bs, bs)) ctx.drawImage(Portraits.BUST[Math.sin(t * 9) > 0.15 ? 'flameheart2' : 'flameheart'], bx, by, bs, bs);
    } else {
      var esc = G.port ? 3.0 : (G.land ? 2.15 : 1.8);
      var ecy = G.sky + 10 - Math.round((63 * esc) / 2) - (broken ? 8 : 0);
      vaporPuffs(ctx, 'ember', G.cx + jig, ecy, esc * 0.8, t, 0.7);
      drawCloud(ctx, 'ember', G.cx + jig, ecy, esc, t);
      var bsz = G.port ? 92 : 58, ebx = G.vw - bsz - 10, eby = G.topY + G.hudH + (G.port ? 10 : 4);
      if (!flameheartRaster(ctx, ebx, eby, bsz, bsz)) ctx.drawImage(Portraits.BUST[Math.sin(t * 9) > 0.15 ? 'flameheart2' : 'flameheart'], ebx, eby, bsz, bsz);
    }
    /* telegraphed dodge lanes */
    if (!broken) F.tele.forEach(function (tl) {
      var lx = G.lanes[tl.lane], top = G.sky + 8, bot = G.shipY + 10, a = (Math.floor(tl.t * 10) % 2) ? '#ff5a2a' : '#ffd166';
      R(ctx, lx - 16, top, 32, 1, a); R(ctx, lx - 16, top, 1, bot - top, a); R(ctx, lx + 15, top, 1, bot - top, a);
      for (var q = 0; q < 9; q++) { var yy = top + 6 + q * ((bot - top - 10) / 9) + Math.floor((1 - tl.t) * 14); R(ctx, lx - 2, yy, 4, 6, a); }
      R(ctx, lx - 10, bot - 1, 20, 2, a);
    });
    /* shells fly from the ship to the foe; misses splash on the waterline */
    var b0y = G.shipY - 28, b1y = G.sky - 22;
    if (!broken) F.balls.forEach(function (b) {
      var by2 = Math.round(b0y + (b1y - b0y) * b.t);
      R(ctx, b.x - 2, by2 - 2, 5, 5, '#14100c'); R(ctx, b.x - 1, by2 - 1, 2, 2, b.hit ? '#e8c95a' : '#9aa3ab');
      for (var k = 2; k >= 1; k--) { var py2 = Math.round(b0y + (b1y - b0y) * Math.max(0, b.t - k * 0.06)); R(ctx, b.x - k, py2, 2, 2, 'rgba(200,206,210,.5)'); }
    });
    var spY = F.k === 'fort' ? G.wallBase - 8 : G.sky + 4;
    if (!broken) F.splash.forEach(function (sp) { for (var k = 0; k < 6; k++) R(ctx, sp.x - 12 + k * 5, Math.round(spY - Math.sin(sp.t * 6) * 8 - (k % 2) * 3), 2, 2, '#caf0f8'); });
    if (F.flash > 0 && Math.floor(F.flash * 20) % 2) ctx.globalAlpha = 0.4;
    if (!frayShip(ctx, G.lanes[F.lane], G.shipY, t, F.lane)) drawShip(ctx, G.lanes[F.lane], G.shipY, t);
    ctx.globalAlpha = 1;
    ctx.restore();
    /* HUD or the docked victory / break ribbon */
    if (F.ph === 'win' || F.ph === 'lose') { drawFrayRibbon(ctx, F, G, hot); return; }
    Art.panel(ctx, 8, G.topY, G.foeW, G.hudH, 'dark');
    var nm = (window.Viewport && Viewport.clipText) ? Viewport.clipText(K.name, Math.floor((G.foeW - 24) / (6 * G.ts))) : K.name;
    Art.text(ctx, nm, 16, G.topY + (G.ts === 2 ? 8 : 6), { color: 'gold', align: 'left', scale: G.ts, shadow: 'dark' });
    var hpW = G.foeW - 24, hpY = G.topY + (G.ts === 2 ? 29 : 18);
    R(ctx, 16, hpY, hpW, 7, '#0c141c');
    var hpf = Math.max(0, Math.min(1, F.hp / K.hp));
    if (hpf > 0) { R(ctx, 17, hpY + 1, Math.max(1, Math.round((hpW - 2) * hpf)), 5, '#e85d04'); R(ctx, 17, hpY + 1, Math.max(1, Math.round((hpW - 2) * hpf)), 1, '#ffb347'); }
    /* hull pips are clamped inside their plate and the plate hugs the right screen edge */
    Art.panel(ctx, G.hullX, G.topY, G.hullW, G.hudH, 'dark');
    Art.text(ctx, 'HULL', G.hullX + 8, G.topY + (G.ts === 2 ? 13 : 11), { color: 'white', align: 'left', scale: G.ts, shadow: 'dark' });
    var pipY = G.topY + (G.ts === 2 ? 14 : 9), pipH = G.ts === 2 ? 12 : 11;
    for (var hh = 0; hh < G.n; hh++) {
      var ppx = G.hullX + G.pipX0 + hh * G.pipStep;
      R(ctx, ppx - 1, pipY - 1, G.pipW + 2, pipH + 2, '#14100d');
      R(ctx, ppx, pipY, G.pipW, pipH, hh < F.hull ? '#52b788' : '#3a1818');
      if (hh < F.hull) { R(ctx, ppx, pipY, G.pipW, 2, '#8fe3b8'); R(ctx, ppx, pipY + pipH - 3, G.pipW, 3, '#32926a'); }
      else R(ctx, ppx, pipY, G.pipW, 1, '#241010');
    }
    Art.panel(ctx, G.bx - 8, G.barY, G.barW + 16, 20, 'dark');
    var tbY = G.barY + 6;
    R(ctx, G.bx, tbY, G.barW, 8, '#0c141c');
    R(ctx, G.bx + Math.round(G.barW * 0.33), tbY, Math.round(G.barW * 0.34), 8, '#2a6a3a');
    R(ctx, G.bx + Math.round(G.barW * 0.33), tbY, Math.round(G.barW * 0.34), 1, '#52b788'); R(ctx, G.bx + Math.round(G.barW * 0.33), tbY + 7, Math.round(G.barW * 0.34), 1, '#1c4a28');
    var mx = G.bx + Math.round(mark() * (G.barW - 2));
    R(ctx, mx - 1, tbY - 4, 4, 16, '#fff3b0'); R(ctx, mx, tbY - 3, 2, 14, '#ffffff');
    if (F.reload > 0) R(ctx, G.bx, tbY + 10, Math.round(G.barW * (1 - F.reload / 0.55)), 1, '#9aa3ab');
    var prW = Math.min(G.vw - 24, G.port ? G.barW + 8 : 280), prX = Math.round((G.vw - prW) / 2);
    Art.panel(ctx, prX, G.promptY, prW, 16, 'parch');
    Art.text(ctx, F.msg, Math.round(G.vw / 2), G.promptY + 5, { color: 'ink', align: 'center', shadow: null });
    /* touch zones: left half dodges left, right half dodges right, the timing bar fires */
    hot.push({ x: 0, y: G.shipY - 76, w: Math.floor(G.vw / 2), h: 100, fn: function () { FRAY.nav('left'); } });
    hot.push({ x: Math.ceil(G.vw / 2), y: G.shipY - 76, w: Math.floor(G.vw / 2), h: 100, fn: function () { FRAY.nav('right'); } });
    hot.push({ x: G.bx - 8, y: G.barY - 8, w: G.barW + 16, h: 38, fn: function () { FRAY.A(); } });
  };
  function frayInfo() {
    if (!F) {
      /* the on-foot Fort Raid wave encounter reports through the same probe so legacy callers stay safe */
      if (Extras.active() && Extras.current() === 'fortwave' && window.FortRaid && FortRaid.info) return FortRaid.info();
      return null;
    }
    var G = frayLayout(F.K);
    return { mode: 'fray', onFoot: false, kind: F.k, ph: F.ph, hp: F.hp, hpMax: F.K.hp, hull: F.hull, hullMax: F.K.hull, lane: F.lane, reload: F.reload, t: F.t, msg: F.msg,
      tele: F.tele.map(function (tl) { return { lane: tl.lane, t: tl.t }; }),
      vw: G.vw, vh: G.vh, port: G.port, land: G.land, sky: G.sky, H: G.H, lanes: G.lanes.slice(), shipY: G.shipY, wallTop: G.wallTop, wallBase: G.wallBase,
      hullPanel: { x: G.hullX, y: G.topY, w: G.hullW, h: G.hudH, inScreen: G.hullX >= 0 && G.hullX + G.hullW <= G.vw },
      foePanel: { x: 8, y: G.topY, w: G.foeW, h: G.hudH },
      bar: { x: G.bx - 8, y: G.barY, w: G.barW + 16, h: 20, innerX: G.bx, innerW: G.barW },
      promptY: G.promptY, ribbon: F.ribbon || null };
  }
  Extras.register('fray', FRAY);

  Extras.world({ update: update, chart: chart, horizon: horizon, hud: hud, hudDraw: hudDraw, sail: sail });
  window.Horizon = { KINDS: KINDS, CLOUD: CLOUD, drawCloud: drawCloud, omen: omen, spawn: function () { spawn(G()); }, compass: compass, banner: function () { banner = { t: 5, s: TAUNTS[0] }; }, frayInfo: frayInfo,
    ribbon: drawRibbon, fortReward: fortReward, settleFortCloud: settleFortCloud, findFort: findFort, fortAnchorOf: fortAnchorOf };
})();
