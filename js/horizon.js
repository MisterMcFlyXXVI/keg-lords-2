/* Keg Lords — Horizon world events. Every ~45 minutes one cloud forms on the horizon:
   a Green-Eyed Skull Cloud (Fort Raid), a Galleon Cloud (Skeleton Fleet) or a Fiery Ember Tornado (Volcanic Boss).
   Lord Flameheart laughs down from the sky over the fleet and ember events. Engage with [A] when your sloop reaches the cloud. */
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
    return { x: Math.round(pick.parts[0].x), y: Math.round(pick.parts[0].y), fort: pick.id, anchor: pick.name };
  }
  function spawn(g) {
    if (introCalm()) return;
    var s = S(), wantFort = Math.random() < 0.5, p = wantFort ? fortSpot(g, s) : null, kind = p ? 'fort' : '';
    if (!p) {
      /* no eligible fort (or a fleet roll): open water 2-4 cells out; a roar spot always raises the ember tornado */
      p = pickSpot(g);
      kind = World.regionAt(p.x, p.y) === 'roar' ? 'ember' : (wantFort ? 'fort' : 'fleet');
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
       The kind, born time and remaining timer are kept. An open fray battle pins the cloud in place so a
       win still resolves the same event; otherwise a Fort Raid re-anchors on a charted fort (or the
       open-water fallback) so the engage prompt is always reachable. */
    if (s.we && !s.we.v && !(Extras.active() && Extras.current() === 'fray')) {
      var np = s.we.kind === 'fort' ? (fortSpot(g, s) || pickSpot(g)) : pickSpot(g);
      s.we.x = Math.round(np.x); s.we.y = Math.round(np.y);
      if (np.fort) {
        s.we.fort = np.fort; s.we.anchor = np.anchor;
        if (!s.weForts || typeof s.weForts !== 'object') s.weForts = {};
        s.weForts[np.fort] = s.we.born || now();
      } else { s.we.fort = null; s.we.anchor = null; }
      s.we.v = 2;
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
    /* the event plate and taunt sit on the visible chart frame, not the panned/zoomed world rect */
    var fr = (g.chartRect && g.chartRect.w) ? g.chartRect : { x: x, y: y, w: sz, h: sz };
    var sub = K.cloud.slice(0, 22) + '  ' + leftTxt(e);
    var lines = [K.name, sub];
    if (e.anchor) lines.push('OVER ' + String(e.anchor).slice(0, 26));
    var tw = 0; for (var li = 0; li < lines.length; li++) tw = Math.max(tw, Art.textWidth(lines[li]));
    var pw = Math.min(fr.w - 8, Math.max(128, tw + 12)), ph = lines.length * 9 + 4;
    R(ctx, fr.x + 4, fr.y + 4, pw, ph, 'rgba(8,14,22,.85)'); R(ctx, fr.x + 4, fr.y + 4, pw, 1, K.col);
    for (var lj = 0; lj < lines.length; lj++) T(ctx, lines[lj], fr.x + 8, fr.y + 8 + lj * 9, lj === 0 ? 'white' : (lj === 2 ? 'gold' : 'grey'), 'left');
    /* Flameheart's taunt stacks under the plate, so it never crosses the plate or leaves the visible frame */
    if (K.taunt && Math.floor(t * 2) % 2) {
      var tl = 'LORD FLAMEHEART LAUGHS', ty = fr.y + 4 + ph + 2;
      if (ty + 13 <= fr.y + fr.h - 2) { R(ctx, fr.x + 4, ty, Math.min(fr.w - 8, Math.max(128, Math.max(tw, Art.textWidth(tl)) + 12)), 13, 'rgba(8,14,22,.85)'); T(ctx, tl, fr.x + 8, ty + 3, 'red', 'left'); }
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
      var vw = o.w, hz = o.horizon || 100, sc2 = clamp(1.1 - d / (cell() * SCALE_R), 0.45, 0.95);
      var x2 = clamp((o.cx || vw / 2) + rel / (Math.PI / 2) * vw * 0.4, 70, vw - 70), y2 = Math.round(hz + (o.dy || 40) + Math.sin(t * 0.8) * 1);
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
    return { label: '[A] ENGAGE: ' + KINDS[e.kind].name, run: function () { Extras.open('fray', { kind: e.kind }); } };
  }

  /* ------------------------------------------------------------ the engagement: broadsides against the manifested foe */
  var F = null;
  var FRAY = { overWorld: false };
  FRAY.open = function (o) {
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
  FRAY.draw = function (ctx, g, hot) {
    if (!F) return;
    var t = F.t, K = F.K, sx = F.shake ? Math.round(rnd(-F.shake, F.shake)) : 0;
    ctx.save(); ctx.translate(sx, 0);
    var dark = F.k === 'ember';
    bands(ctx, 0, 118, dark ? ['#2a0f0a', '#4a1a0a', '#7a2a0c', '#a8480f'] : F.k === 'fleet' ? ['#10182a', '#1c2744', '#2c3a64', '#44558a'] : ['#16212b', '#22303c', '#33465a', '#4d6580']);
    bands(ctx, 118, H, dark ? ['#3a1408', '#2e1006', '#240c05', '#1a0903'] : ['#12303f', '#0f2834', '#0c202b', '#091822']);
    for (var i = 0; i < 4; i++) U.waveRow(ctx, t, 150 + i * 36, dark ? '#a8480f' : '#2f6f8a', 6 + i * 3);
    /* the foe */
    var jig = Math.round(Math.sin(t * 6) * (F.hitT > 0 ? 3 : 0.6));
    if (F.k === 'fort') {
      R(ctx, 60, 96, 360, 24, '#2a2420'); R(ctx, 60, 96, 360, 3, '#6a5a48'); for (var m = 0; m < 12; m++) R(ctx, 64 + m * 30, 88, 14, 10, '#2a2420'); R(ctx, 200, 60, 80, 44, '#3a342c'); R(ctx, 200, 60, 80, 4, '#7a6a54'); R(ctx, 214, 72, 10, 14, '#7dff7d'); R(ctx, 256, 72, 10, 14, '#7dff7d');
      drawCloud(ctx, 'fort', 240 + jig, 38, 1.5, t);
    } else if (F.k === 'fleet') {
      for (var s = 0; s < 3; s++) { var gx = 100 + s * 140 + Math.round(Math.sin(t + s) * 6); drawCloud(ctx, 'fleet', gx + jig, 88, 1.15, t + s); }
      if (!flameheartRaster(ctx, 208, 4, 64, 64)) ctx.drawImage(Portraits.BUST[Math.sin(t * 9) > 0.15 ? 'flameheart2' : 'flameheart'], 208, 4, 64, 64);
    } else {
      drawCloud(ctx, 'ember', 240 + jig, 64, 2.2, t);
      if (!flameheartRaster(ctx, 208, 0, 64, 64)) ctx.drawImage(Portraits.BUST[Math.sin(t * 9) > 0.15 ? 'flameheart2' : 'flameheart'], 208, 0, 64, 64);
    }
    /* telegraphed lanes */
    F.tele.forEach(function (tl) { var lx = 120 + tl.lane * 120, a = (Math.floor(tl.t * 10) % 2) ? '#ff5a2a' : '#ffd166'; R(ctx, lx - 18, 130, 36, 1, a); R(ctx, lx - 18, 130, 1, 130, a); R(ctx, lx + 17, 130, 1, 130, a); for (var q = 0; q < 8; q++) R(ctx, lx - 2, 134 + q * 14 + Math.floor((1 - tl.t) * 14), 4, 6, a); });
    F.balls.forEach(function (b) { var by = 240 - b.t * 150; R(ctx, b.x - 2, Math.round(by) - 2, 5, 5, '#14100c'); R(ctx, b.x - 1, Math.round(by) - 1, 2, 2, '#9aa3ab'); });
    F.splash.forEach(function (s) { for (var k = 0; k < 6; k++) R(ctx, s.x - 12 + k * 5, Math.round(100 - Math.sin(s.t * 6) * 8 - k % 2 * 3), 2, 2, '#caf0f8'); });
    if (F.flash > 0 && Math.floor(F.flash * 20) % 2) ctx.globalAlpha = 0.4;
    /* the captain's 3-layer 3/4 ship rides the chosen lane; procedural skiff only if the PNGs are not decoded */
    if (!frayShip(ctx, 120 + F.lane * 120, 250, t, F.lane)) drawShip(ctx, 120 + F.lane * 120, 250, t);
    ctx.globalAlpha = 1;
    ctx.restore();
    /* HUD: foe HP, hull, timing bar */
    Art.panel(ctx, 8, 6, 190, 30, 'dark'); T(ctx, K.name, 16, 12, 'gold', 'left');
    R(ctx, 16, 24, 174, 7, '#0c141c'); R(ctx, 17, 25, Math.round(172 * F.hp / K.hp), 5, '#e85d04');
    Art.panel(ctx, 8, 40, 110, 16, 'dark'); T(ctx, 'HULL', 14, 45, 'white', 'left'); for (var hh = 0; hh < K.hull; hh++) R(ctx, 48 + hh * 16, 44, 12, 8, hh < F.hull ? '#52b788' : '#3a1818');
    Art.panel(ctx, 100, 292, 280, 20, 'dark'); R(ctx, 108, 298, 264, 8, '#0c141c'); R(ctx, 108 + Math.round(264 * 0.33), 298, Math.round(264 * 0.34), 8, '#2a6a3a'); R(ctx, 108 + Math.round(264 * 0.5) - 1, 298, 2, 8, '#7dff7d');
    var mx = 108 + Math.round(mark() * 262); R(ctx, mx - 1, 294, 4, 16, '#fff3b0'); if (F.reload > 0) R(ctx, 108, 311, Math.round(264 * (1 - F.reload / 0.55)), 1, '#9aa3ab');
    if (F.ph === 'play') { Art.panel(ctx, 100, 266, 280, 16, 'parch'); T(ctx, F.msg, 240, 271, 'ink', 'center', null); }
    hot.push({ x: 150, y: 250, w: 100, h: 40, fn: function () { FRAY.nav('left'); } }); hot.push({ x: 262, y: 250, w: 100, h: 40, fn: function () { FRAY.nav('right'); } });
    hot.push({ x: 100, y: 288, w: 280, h: 28, fn: function () { FRAY.A(); } });
    if (F.ph === 'win' || F.ph === 'lose') {
      Art.panel(ctx, 90, 90, 300, 112, 'parch');
      T(ctx, F.ph === 'win' ? K.name + ' BROKEN!' : 'YOUR HULL IS SPLINTERED', 240, 100, 'ink', 'center', null);
      if (F.ph === 'win') { T(ctx, '+' + F.reward.gold + ' PERSONAL   +' + F.reward.hoard + ' HOARD', 240, 118, 'brown', 'center', null); T(ctx, '+350 GUILD XP' + (F.reward.vault ? '   FORT VAULT' : ''), 240, 130, 'brown', 'center', null); T(ctx, F.reward.curse ? Extras.curseName(F.reward.curse) + ' ON DECK!' : (F.reward.vault ? 'THE FORT VAULT CHEST IS LASHED TO THE DECK.' : 'A CHEST IS LASHED TO THE DECK.'), 240, 146, F.reward.curse ? 'red' : 'ink', 'center', null); }
      else T(ctx, 'THE CLOUD STILL HANGS ON THE HORIZON. TRY AGAIN.', 240, 124, 'brown', 'center', null);
      btn(hot, ctx, 190, 172, 100, 18, 'CONTINUE', function () { Extras.close('play'); });
    }
  };
  Extras.register('fray', FRAY);

  Extras.world({ update: update, chart: chart, horizon: horizon, hud: hud, hudDraw: hudDraw, sail: sail });
  window.Horizon = { KINDS: KINDS, CLOUD: CLOUD, drawCloud: drawCloud, omen: omen, spawn: function () { spawn(G()); }, compass: compass, banner: function () { banner = { t: 5, s: TAUNTS[0] }; } };
})();
