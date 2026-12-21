/* THE MYSTERY OF MISTER MCFLY XXVI - 4-chapter story arc layered on the Gilded Sands arc (kl_arc_v1). */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = function (c, t, x, y, col, al, sh) { return Art.text(c, t, x, y, { color: col || 'white', align: al, shadow: sh === undefined ? 'dark' : sh }); }, W = 480, H = 320;
  var SITES = {
    cove: { isl: 'sanctuary', cap: 'CAPTAIN BRINEBONE', place: 'SANCTUARY COVE (F-7)', dx: -64, dy: 52, col: '#4fa8b8',
      clue: 'WHERE THE SAND BENDS TO HOLD THE SEA, THE FIRST KEY SLEEPS UNDER AN ARCH OF STONE.',
      q: 'I FILL YOUR SAILS BUT HAVE NO HANDS. I MOVE THE SEA BUT HAVE NO FEET. WHAT AM I?', a: ['WIND', 'ANCHOR', 'TIDE'], ok: 0 },
    grave: { isl: 'galleon', cap: 'CAPTAIN HULLROT', place: "GALLEON'S GRAVE (R-8)", dx: 60, dy: 54, col: '#9a7b4f',
      clue: 'A SHIP THAT NEVER SAILS KEEPS THE SECOND KEY IN ITS STERN. THE DEAD STILL STAND WATCH.',
      q: 'THE MORE OF ME YOU TAKE, THE MORE YOU LEAVE BEHIND. WHAT AM I?', a: ['GOLD', 'FOOTSTEPS', 'RUM'], ok: 1 },
    rime: { isl: 'rimehold', cap: 'CAPTAIN RIMECLAW', place: 'RIMEHOLD, FROZEN FRONTIER', dx: -54, dy: 50, col: '#bfe3f0',
      clue: 'WHERE THE ICE BITES HARDEST, THE LAST KEY WAITS BESIDE A COLD, STILL HEARTH.',
      q: 'I COME ONCE IN A MINUTE, TWICE IN A MOMENT, NEVER IN A THOUSAND YEARS... SAY THE RIGHT PAIR.', a: ['SALT AND SAND', 'NIGHT AND DAY', 'FIRE AND ICE'], ok: 1 }
  };
  var KEYS = ['cove', 'grave', 'rime'], CH = ['', 'THE LEFT-BEHIND SLOOP', 'THREE KEYS OF THE GOLD HOARDER', 'THE K-11 SPECTRAL GROTTO', 'THE LEGACY CLAIMED'];
  var OUT = '#140d0a', OUT2 = '#10141f';
  function arc() { try { return JSON.parse(localStorage.getItem('kl_arc_v1') || '{}'); } catch (e) { return {}; } }
  function st() { var E = Extras.S(); return E.story || (E.story = { ch: 1, frag: {}, hatch: 0, won: 0, tales: {} }); }
  function toast(t, c) { if (window.Game && Game.toast) Game.toast(t, c || 'gold'); }
  function chapter() {
    var s = st(), a = arc();
    if (s.ch === 1 && a.bottle && a.sloop && a.maiden && a.crew) { s.ch = 2; Extras.save(); toast('CH.2: THREE KEYS OF THE GOLD HOARDER', 'gold'); }
    return s.ch;
  }
  function frags() { var s = st(), n = 0; KEYS.forEach(function (k) { if (s.frag[k]) n++; }); return n; }
  function lmOf(isl) { var l = (window.World && World.landmarks) || []; for (var i = 0; i < l.length; i++) if (l[i].type === 'tavern' && l[i].island === isl) return l[i]; return null; }
  var pos = {};
  function sitePos(k) {
    if (pos[k]) return pos[k];
    var lm = lmOf(SITES[k].isl); if (!lm) return null;
    var w = World.findWalkable(lm.x + SITES[k].dx, lm.y + SITES[k].dy, 60); return (pos[k] = { x: w.x, y: w.y });
  }
  function hatchPos() { var lm = lmOf('seadog'); if (!lm) return null; if (!pos.hatch) { var w = World.findWalkable(lm.x - 40, lm.y + 34, 40); pos.hatch = { x: w.x, y: w.y }; } return pos.hatch; }

  /* ================================================================ pixel kit */
  var BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function rct(g, col, x, y, w, h) { if (w <= 0 || h <= 0) return; g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function px(g, col, x, y) { rct(g, col, x, y, 1, 1); }
  function dith(g, col, x, y, w, h, lvl) { g.fillStyle = col; x = Math.round(x); y = Math.round(y); for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (BAY[(y + j) & 3][(x + i) & 3] < (lvl === undefined ? 6 : lvl)) g.fillRect(x + i, y + j, 1, 1); }
  function mix(a, b, t) {
    function h2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    return '#' + h2((A >> 16 & 255) + ((B >> 16 & 255) - (A >> 16 & 255)) * t) + h2((A >> 8 & 255) + ((B >> 8 & 255) - (A >> 8 & 255)) * t) + h2((A & 255) + ((B & 255) - (A & 255)) * t);
  }
  function ramp(b) { return [mix(b, '#0a0716', 0.5), b, mix(b, '#ffe9b8', 0.28), mix(b, '#fffdf0', 0.6)]; }
  function ln(g, x0, y0, x1, y1, col, th) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, er = dx - dy; th = th || 1;
    for (;;) { rct(g, col, x0 - (th >> 1), y0 - (th >> 1), th, th); if (x0 === x1 && y0 === y1) break; var e2 = 2 * er; if (e2 > -dy) { er -= dy; x0 += sx; } if (e2 < dx) { er += dx; y0 += sy; } }
  }
  function disc(g, cx, cy, r, col) { for (var y = -r; y <= r; y++) { var t = r * r - y * y; if (t < 0) continue; var w = Math.sqrt(t); rct(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1); } }
  function ring(g, cx, cy, ro, ri, col) { for (var y = -ro; y <= ro; y++) { var t = ro * ro - y * y; if (t < 0) continue; var w = Math.sqrt(t), ti = ri * ri - y * y, wi = ti > 0 ? Math.sqrt(ti) : 0; if (wi > 0) { rct(g, col, cx - Math.floor(w), cy + y, Math.ceil(w) - Math.floor(wi), 1); rct(g, col, cx + Math.floor(wi), cy + y, Math.ceil(w) - Math.floor(wi), 1); } else rct(g, col, cx - Math.floor(w), cy + y, Math.floor(w) * 2 + 1, 1); } }
  function hard(c) { var g = c.getContext('2d'), id = g.getImageData(0, 0, c.width, c.height), d = id.data; for (var i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0; g.putImageData(id, 0, 0); }
  function outline(c, col) {
    var g = c.getContext('2d'), w = c.width, h = c.height, id = g.getImageData(0, 0, w, h), d = id.data, add = [];
    function a(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128 || a(x - 1, y - 1) > 128 || a(x + 1, y + 1) > 128)) add.push(x, y);
    g.fillStyle = col || OUT2; for (var i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
  }
  /* a soft shadow is a solid core + a dithered fringe, never an alpha ellipse */
  function shadow(ctx, x, y, rx, ry) { rct(ctx, '#08050d', x - rx, y - (ry >> 1), rx * 2, ry); dith(ctx, '#151024', x - rx - 3, y + ry - 1, rx * 2 + 6, 2, 4); }
  function pool(ctx, cx, cy, rx, ry, lvl, col) { ctx.fillStyle = col; for (var y = -ry; y <= ry; y++) for (var x = -rx; x <= rx; x++) { var d = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (d > 1) continue; if (BAY[(cy + y) & 3][(cx + x) & 3] < lvl * (1 - d * 0.65)) ctx.fillRect(cx + x, cy + y, 1, 1); } }
  var A = {};

  /* ================================================================ skeleton captains 32x40 */
  var CAPV = {
    cove: { bone: '#e6e2d0', shade: '#b3ab90', deep: '#766e58', coat: '#1f5a63', coat2: '#123840', trim: '#5fd0c8', eye: '#6ff5e0', extra: 'barn' },
    grave: { bone: '#ded6bc', shade: '#a89d80', deep: '#6b6048', coat: '#5a3a24', coat2: '#3a2414', trim: '#c9a227', eye: '#ffb84a', extra: 'rot' },
    rime: { bone: '#e8f4f8', shade: '#b6d6e0', deep: '#7a9aa8', coat: '#2f5a72', coat2: '#1c3a4a', trim: '#bfe3f0', eye: '#bff8ff', extra: 'frost' }
  };
  function bakeSkelCap(v, f) {
    var vp = CAPV[v], c = cv(32, 40), g = c.getContext('2d');
    var sway = [0, 1, 0][f % 3], flap = [0, 1, 2][f % 3];
    var bn = vp.bone, sh = vp.shade, dp = vp.deep;
    /* tattered coat: dark silhouette, cloth panels, gold-trimmed hem */
    rct(g, vp.coat2, 6, 16 + sway, 20, 18);
    rct(g, vp.coat, 7, 17 + sway, 18, 16);
    rct(g, vp.coat2, 7, 17 + sway, 4, 15);
    dith(g, mix(vp.coat, '#000000', 0.25), 9, 21 + sway, 15, 10, 3);
    rct(g, vp.trim, 15, 17 + sway, 2, 14);
    rct(g, vp.trim, 7, 28 + sway, 8, 1);
    rct(g, vp.trim, 17, 28 + sway, 8, 1);
    /* split tails, one flapping */
    rct(g, vp.coat, 5, 31 + sway, 8, 4 + flap);
    rct(g, vp.coat2, 5, 33 + sway, 8, 2 + flap);
    rct(g, vp.coat, 19, 31 + sway, 8, 5 - (flap >> 1));
    rct(g, vp.coat2, 19, 33 + sway, 8, 3 - (flap >> 1));
    /* ribs showing through the open coat */
    rct(g, '#2a2018', 13, 18 + sway, 7, 9);
    for (var r = 0; r < 3; r++) { rct(g, bn, 13, 19 + r * 3 + sway, 7, 1); rct(g, sh, 13, 20 + r * 3 + sway, 7, 1); }
    rct(g, bn, 16, 18 + sway, 1, 9);
    /* skull: cranium, brow, jaw, glowing sockets */
    rct(g, bn, 10, 5 + sway, 12, 9);
    rct(g, sh, 10, 5 + sway, 12, 2);
    rct(g, bn, 9, 7 + sway, 14, 5);
    rct(g, sh, 9, 7 + sway, 2, 5);
    rct(g, dp, 11, 12 + sway, 10, 2);
    rct(g, bn, 12, 14 + sway, 8, 3);
    rct(g, '#1a1118', 12, 9 + sway, 3, 3);
    rct(g, '#1a1118', 18, 9 + sway, 3, 3);
    if (f % 2) { rct(g, vp.eye, 13, 10 + sway, 1, 1); rct(g, vp.eye, 19, 10 + sway, 1, 1); }
    rct(g, '#1a1118', 15, 12 + sway, 2, 2);
    rct(g, '#1a1118', 14, 15 + sway, 1, 1); rct(g, '#1a1118', 17, 15 + sway, 1, 1);
    /* tricorn hat with the site's signature */
    if (v === 'cove') {
      rct(g, '#0b2a2e', 6, 2 + sway, 20, 3);
      rct(g, '#14505a', 8, 0 + sway, 16, 3);
      rct(g, '#2c8a8a', 10, 0 + sway, 12, 1);
      for (var b = 0; b < 4; b++) { px(g, '#d8d2b0', 7 + b * 5, 1 + sway); px(g, '#8a8468', 9 + b * 5, 2 + sway); }
    } else if (v === 'grave') {
      rct(g, '#2a1a10', 5, 2 + sway, 22, 3);
      rct(g, '#4a3020', 7, 0 + sway, 18, 3);
      rct(g, '#6b4a2e', 9, 0 + sway, 14, 1);
      rct(g, vp.trim, 5, 4 + sway, 22, 1);
      px(g, '#1a1118', 20, 1 + sway); px(g, '#1a1118', 23, 2 + sway);
    } else {
      rct(g, '#1a3040', 6, 2 + sway, 20, 3);
      rct(g, '#2c5a72', 8, 0 + sway, 16, 3);
      rct(g, '#9fd8e8', 10, 0 + sway, 12, 1);
      for (var i = 0; i < 3; i++) { px(g, '#eaffff', 8 + i * 6, 0 + sway); rct(g, '#bfe3f0', 22 + i * 2, 1 + sway, 1, 2); }
    }
    rct(g, OUT, 9, 4 + sway, 14, 1);
    /* bandana tails / frost shards behind the collar */
    if (v === 'grave') { rct(g, '#7a2418', 22, 5 + sway, 3, 4); px(g, '#a83a2a', 24, 8 + sway); }
    if (v === 'rime') { rct(g, '#dff6ff', 5, 6 + sway, 2, 3); px(g, '#ffffff', 5, 5 + sway); }
    /* legs, boots and a rusty cutlass */
    rct(g, dp, 10, 34 + sway, 4, 5); rct(g, dp, 18, 34 + sway, 4, 5);
    rct(g, '#2b2118', 9, 37 + sway, 6, 2); rct(g, '#2b2118', 17, 37 + sway, 6, 2);
    rct(g, '#1a1118', 24, 18 + sway, 2, 3);
    rct(g, '#c8ccd2', 24, 21 + sway, 1, 1);
    ln(g, 24, 21 + sway, 27, 32, '#9aa4ac', 1);
    ln(g, 25, 22 + sway, 28, 32, '#6b737a', 1);
    rct(g, '#c9a227', 24, 25 + sway, 4, 1);
    /* dangling compass / bone charm */
    rct(g, '#c9a227', 8, 26 + sway, 3, 3);
    px(g, '#ffe08a', 9, 27 + sway);
    outline(c); return c;
  }
  function skelCap(v) { var key = 'sc' + v; if (!A[key]) { A[key] = []; for (var i = 0; i < 3; i++) A[key].push(bakeSkelCap(v, i)); } return A[key]; }

  /* ================================================================ captain duel stance 36x48 */
  function bakeStance(f) {
    var L = (window.Pirate && Pirate.look && Pirate.look()) || null, p = L && L.p || {};
    var skin = L && L.skin ? L.skin : ['#a86a48', '#c98a62', '#e8b98a', '#f8d8b0'];
    var hair = L && L.hair ? L.hair : ['#2b1a10', '#4a3020', '#6b4a2e', '#8a6a44'];
    var rag = L && L.rag ? L.rag : ['#5a2418', '#8a3a2a', '#b85a3a', '#e0a93a'];
    var hat = L && L.hat ? L.hat : ['#1b263b', '#2a3a52', '#3a4e6a', '#c9a227'];
    var coat = rag[1], coat2 = rag[2], trim = rag[3];
    var c = cv(36, 48), g = c.getContext('2d'), br = [0, 1][f % 2];
    /* wide dueling footwork: back leg planted, front knee bent */
    rct(g, '#1b263b', 8, 34, 8, 10); rct(g, '#2f4f6a', 9, 35, 6, 8);
    rct(g, '#1b263b', 21, 32 - br, 8, 12); rct(g, '#2f4f6a', 22, 33 - br, 6, 10);
    rct(g, '#2b2118', 5, 43, 12, 4); rct(g, '#4a3020', 6, 43, 10, 1);
    rct(g, '#2b2118', 22, 43, 12, 4); rct(g, '#4a3020', 23, 43, 10, 1);
    /* coat tails flare with the lunge */
    rct(g, coat, 6, 27, 11, 9); rct(g, coat2, 5, 33, 11, 4);
    rct(g, coat, 20, 27, 11, 9); rct(g, coat2, 21, 33, 11, 4);
    rct(g, trim, 6, 33, 10, 1); rct(g, trim, 21, 33, 10, 1);
    /* torso turned three-quarters */
    rct(g, coat, 9, 17 + br, 18, 13);
    rct(g, coat2, 9, 17 + br, 5, 12);
    rct(g, trim, 16, 18 + br, 2, 11);
    rct(g, trim, 9, 21 + br, 18, 1);
    rct(g, '#2b2118', 9, 26 + br, 18, 3);
    rct(g, '#e0a93a', 16, 26 + br, 4, 3); px(g, '#fff2b0', 17, 27 + br);
    dith(g, coat2, 12, 29 + br, 13, 3, 3);
    /* cutlass arm thrust forward, off hand guarding */
    rct(g, coat2, 25, 19 + br, 6, 4); rct(g, skin[2], 30, 21 + br, 4, 3);
    rct(g, skin[2], 5, 20 + br, 4, 7); rct(g, skin[1], 5, 26 + br, 4, 2);
    /* cutlass: curved blade, brass guard, ruby pommel */
    rct(g, '#c9a227', 30, 20 + br, 5, 2);
    px(g, '#e0483a', 31, 20 + br);
    ln(g, 34, 21 + br, 35, 34, '#c8ccd2', 2);
    ln(g, 33, 21 + br, 33, 32, '#f4f8ff', 1);
    ln(g, 35, 26 + br, 36, 34, '#8a949c', 1);
    rct(g, '#e0a93a', 33, 32 + br, 3, 2);
    /* head with the chosen skin, hair, hat, patch and scar */
    var hy = 4 + br;
    rct(g, skin[1], 12, hy + 4, 13, 11);
    rct(g, skin[2], 13, hy + 5, 11, 9);
    rct(g, skin[3], 14, hy + 6, 8, 2);
    rct(g, '#1b110c', 16, hy + 8, 2, 2); rct(g, '#1b110c', 21, hy + 8, 2, 2);
    rct(g, '#7a3a2a', 18, hy + 12, 4, 1);
    rct(g, skin[1], 11, hy + 6, 2, 5);
    rct(g, hair[1], 11, hy + 1, 15, 4); rct(g, hair[0], 11, hy + 2, 3, 6);
    rct(g, hair[1], 12, hy + 15, 10, 2);
    if ((p.beard | 0) >= 2) { rct(g, hair[1], 14, hy + 14, 8, 3); px(g, hair[2], 16, hy + 15); }
    if (p.scar) px(g, '#8a4a3a', 23, hy + 7);
    if (p.patch) { rct(g, '#0a141b', 16, hy + 7, 4, 3); rct(g, '#2a1a10', 15, hy + 7, 1, 3); }
    if ((p.hat | 0) === 0) { rct(g, OUT, 9, hy - 4, 19, 3); rct(g, hat[0], 10, hy - 3, 17, 2); rct(g, trim, 9, hy - 1, 20, 1); }
    else if ((p.hat | 0) === 1) { rct(g, OUT, 10, hy - 3, 18, 3); rct(g, hat[0], 11, hy - 2, 16, 2); rct(g, hat[1], 9, hy + 1, 20, 1); }
    else if ((p.hat | 0) === 2) { rct(g, hat[0], 12, hy - 1, 14, 3); rct(g, hat[0], 17, hy - 4, 4, 4); rct(g, hat[1], 20, hy, 6, 2); }
    else { rct(g, hat[1], 12, hy, 14, 2); }
    outline(c); return c;
  }
  function stance(f) { if (!A.st) A.st = [bakeStance(0), bakeStance(1)]; return A.st[f % 2]; }

  /* ================================================================ Gold Hoarder 64x64, 5 poses */
  function bakeHoarder(pose) {
    var c = cv(64, 64), g = c.getContext('2d');
    var BONE = ['#766e58', '#c8b894', '#efe6cf', '#fffdf0'];
    var GOLD = ['#6b4a10', '#a8761a', '#d9a82c', '#ffe08a'];
    var VEL = ['#3a0f2a', '#6a1a3a', '#8e2648', '#c04a64'];
    var PUR = ['#241034', '#3a1a50', '#552a6e', '#7a4a90'];
    var EM = ['#0d4a3a', '#1f8a5a', '#3dd6a0', '#a8ffe0'];
    var wind = pose === 2, strike = pose === 3, recoil = pose === 4;
    var bob = pose === 1 ? 1 : 0, lunge = strike ? -7 : wind ? 2 : recoil ? 4 : 0, sag = recoil ? 2 : 0;
    var cx = 32 + lunge;
    /* robe silhouette: shoulders, waist, ragged hem, royal velvet + purple lining */
    for (var y = 28; y < 60; y++) {
      var t = (y - 28) / 32, hw = Math.round(19 + t * 4 - (y > 50 ? (y - 50) * 0.6 : 0));
      rct(g, VEL[0], cx - hw - 1, y + bob + sag, hw * 2 + 2, 1);
      rct(g, y < 34 ? VEL[2] : VEL[1], cx - hw, y + bob + sag, hw * 2, 1);
      if (y < 36) rct(g, VEL[2], cx - hw, y + bob + sag, hw * 2, 1);
      rct(g, PUR[1], cx + 2, y + bob + sag, hw - 2, 1);
      if ((y + pose) % 4 === 0) dith(g, VEL[0], cx - hw + 2, y + bob + sag, hw * 2 - 6, 1, 6);
      if (y % 6 === 0) dith(g, PUR[2], cx + 3, y + bob + sag, hw - 5, 1, 4);
      /* gold embroidered edging */
      if (y > 40 && y % 5 === 0) { px(g, GOLD[2], cx - hw + 2, y + bob + sag); px(g, GOLD[3], cx + hw - 3, y + bob + sag); }
    }
    /* tattered hem notches and the purple lining flash */
    rct(g, VEL[0], cx - 22, 56 + bob + sag, 6, 4); rct(g, VEL[0], cx + 12, 57 + bob + sag, 8, 3);
    rct(g, PUR[1], cx - 16, 57 + bob + sag, 8, 3); rct(g, PUR[1], cx + 4, 56 + bob + sag, 9, 4);
    rct(g, GOLD[1], cx - 20, 55 + bob + sag, 40, 1);
    /* exposed ribcage fused with gold plates */
    rct(g, '#1a0f18', cx - 8, 34 + bob + sag, 16, 15);
    for (var r = 0; r < 4; r++) {
      rct(g, GOLD[1], cx - 8, 35 + r * 3 + bob + sag, 16, 1);
      rct(g, GOLD[3], cx - 7, 35 + r * 3 + bob + sag, 12, 1);
      px(g, GOLD[0], cx + 6, 36 + r * 3 + bob + sag);
    }
    rct(g, BONE[2], cx - 1, 34 + bob + sag, 3, 15);
    rct(g, EM[2], cx - 3, 40 + bob + sag, 2, 2); px(g, EM[3], cx - 3, 40 + bob + sag);
    rct(g, '#c0303a', cx + 2, 41 + bob + sag, 2, 2); px(g, '#ff8a90', cx + 2, 41 + bob + sag);
    /* pauldrons: melted gold plates with ruby studs and spikes */
    [[-1, cx - 20], [1, cx + 8]].forEach(function (s) {
      var px0 = s[1], dir = s[0];
      rct(g, GOLD[0], px0 - 1, 27 + bob + sag, 14, 8);
      rct(g, GOLD[1], px0, 28 + bob + sag, 12, 6);
      rct(g, GOLD[2], px0 + 1, 28 + bob + sag, 9, 2);
      rct(g, GOLD[3], px0 + 2, 28 + bob + sag, 4, 1);
      rct(g, GOLD[1], px0 - 2, 26 + bob + sag, 4, 4); rct(g, GOLD[2], px0 - 1, 26 + bob + sag, 2, 2);
      rct(g, GOLD[0], px0 + (dir < 0 ? 0 : 9), 24 + bob + sag, 3, 5); px(g, GOLD[3], px0 + (dir < 0 ? 1 : 10), 25 + bob + sag);
      px(g, '#c0303a', px0 + 5, 30 + bob + sag);
      dith(g, GOLD[0], px0 + 1, 31 + bob + sag, 11, 2, 5);
    });
    /* arms: left gold claw gauntlet, right sword arm */
    rct(g, '#2a1c30', cx - 24, 33 + bob + sag, 6, 17);
    rct(g, GOLD[1], cx - 25, 40 + bob + sag, 8, 8);
    rct(g, GOLD[2], cx - 24, 41 + bob + sag, 6, 3);
    for (var cl = 0; cl < 3; cl++) { ln(g, cx - 24 + cl * 3, 47 + bob + sag, cx - 26 + cl * 3, 52 + bob + sag, GOLD[2], 1); px(g, GOLD[3], cx - 26 + cl * 3, 52 + bob + sag); }
    rct(g, '#2a1c30', cx + 18, 33 + bob + sag, 6, 11);
    rct(g, VEL[2], cx + 18, 33 + bob + sag, 6, 3);
    /* broadsword: gem hilt, gold crossguard, wide blade with a bright edge */
    var hx, hy, tipx, tipy;
    if (wind) { hx = cx + 21; hy = 30 + bob; tipx = cx + 16; tipy = 1; }
    else if (strike) { hx = cx + 20; hy = 39; tipx = cx - 30; tipy = 49; }
    else if (recoil) { hx = cx + 21; hy = 42 + sag; tipx = cx + 30; tipy = 60; }
    else { hx = cx + 21; hy = 41 + bob; tipx = cx + 29; tipy = 13 + bob; }
    ln(g, hx, hy, tipx, tipy, GOLD[0], 5);
    ln(g, hx, hy, tipx, tipy, GOLD[2], 3);
    ln(g, hx - 1, hy, tipx - 1, tipy, GOLD[3], 1);
    px(g, GOLD[3], tipx, tipy);
    var gx = Math.round(hx), gy = Math.round(hy);
    rct(g, GOLD[1], gx - 5, gy - 1, 11, 2); px(g, GOLD[3], gx - 5, gy - 1); px(g, GOLD[3], gx + 5, gy - 1);
    rct(g, '#8a5a14', gx - 1, gy + 2, 3, 6);
    rct(g, '#c0303a', gx - 2, gy + 8, 5, 4); px(g, '#ff9aa0', gx - 1, gy + 8); px(g, '#7a1420', gx + 1, gy + 10);
    /* skull: bone with molten gold cheek/jaw plates, ruby eye, gold teeth */
    rct(g, BONE[2], cx - 8, 9 + bob + sag, 16, 12);
    rct(g, BONE[3], cx - 7, 9 + bob + sag, 12, 3);
    rct(g, BONE[1], cx + 3, 11 + bob + sag, 4, 9);
    rct(g, BONE[1], cx - 8, 17 + bob + sag, 16, 2);
    rct(g, GOLD[1], cx + 4, 14 + bob + sag, 4, 8); rct(g, GOLD[2], cx + 5, 15 + bob + sag, 2, 5);
    rct(g, GOLD[1], cx - 9, 17 + bob + sag, 4, 5); px(g, GOLD[3], cx - 8, 17 + bob + sag);
    rct(g, '#1a0d14', cx - 6, 12 + bob + sag, 4, 4); rct(g, '#1a0d14', cx + 1, 12 + bob + sag, 4, 4);
    var eye = wind ? '#ff2a2a' : EM[2];
    var eye2 = wind ? '#ffd0d0' : EM[3];
    if (recoil) { ln(g, cx - 6, 12 + bob + sag, cx - 3, 15 + bob + sag, '#5a2a2a', 1); ln(g, cx - 3, 12 + bob + sag, cx - 6, 15 + bob + sag, '#5a2a2a', 1); }
    else { rct(g, eye, cx - 5, 13 + bob + sag, 2, 1); rct(g, eye2, cx - 5, 13 + bob + sag, 1, 1); rct(g, eye, cx + 2, 13 + bob + sag, 2, 1); rct(g, eye2, cx + 2, 13 + bob + sag, 1, 1); }
    rct(g, GOLD[0], cx - 1, 16 + bob + sag, 2, 2);
    rct(g, '#2a1018', cx - 6, 19 + bob + sag, 12, 3);
    rct(g, BONE[3], cx - 6, 19 + bob + sag, 12, 1);
    for (var tt = 0; tt < 4; tt++) { rct(g, GOLD[2], cx - 6 + tt * 3, 20 + bob + sag, 2, 2); px(g, GOLD[3], cx - 6 + tt * 3, 20 + bob + sag); }
    /* dripping molten gold from jaw and ribs */
    var drip = (pose === 1 ? 1 : 0);
    [[cx + 3, 22, 4 + drip], [cx - 5, 23, 3], [cx + 8, 47, 4 + drip], [cx - 10, 50, 3]].forEach(function (d) {
      rct(g, GOLD[2], d[0], d[1] + bob + sag, 1, d[2]); px(g, GOLD[3], d[0], d[1] + bob + sag + d[2]);
    });
    /* crooked jeweled crown */
    rct(g, GOLD[1], cx - 12, 5 + bob + sag, 24, 4);
    rct(g, GOLD[2], cx - 11, 5 + bob + sag, 20, 2);
    rct(g, GOLD[3], cx - 10, 5 + bob + sag, 8, 1);
    var spikes = [-9, -3, 3, 9];
    spikes.forEach(function (sx, i) {
      var hh = [5, 8, 6, 4][i];
      rct(g, GOLD[0], cx + sx - 1, 2 + bob + sag, 3, hh);
      rct(g, GOLD[2], cx + sx, 3 + bob + sag, 1, hh - 1);
      px(g, i % 2 ? EM[2] : '#c0303a', cx + sx, 1 + bob + sag);
    });
    rct(g, GOLD[1], cx - 12, 8 + bob + sag, 24, 1);
    [['#c0303a', cx - 8], [EM[2], cx], ['#3a6ad6', cx + 8]].forEach(function (j) { rct(g, j[0], j[1] - 1, 6 + bob + sag, 2, 2); px(g, '#fff2c0', j[1] - 1, 6 + bob + sag); });
    hard(c); outline(c); return c;
  }
  function hoarder(pose) { if (!A.h) { A.h = []; for (var i = 0; i < 5; i++) A.h.push(bakeHoarder(i)); } return A.h[pose]; }
  function hoarderGlow(ctx, x, y, pose, t) {
    var ex = x + (pose === 2 ? 58 : pose === 3 ? 40 : pose === 4 ? 62 : 54), ey = y + 26;
    var col = pose === 2 ? '#ff3a3a' : '#3dd6a0';
    if (pose !== 4) { px(ctx, col, ex, ey); px(ctx, col, ex + 14, ey); if (Math.sin(t * 7) > 0) { px(ctx, col, ex, ey - 1); px(ctx, col, ex + 14, ey - 1); } }
    if (Math.sin(t * 4) > 0.6) px(ctx, '#fff2b0', x + 64, y + 8);
  }

  /* ================================================================ grotto arena 480x320 */
  function bakeGrotto() {
    var c = cv(W, H), g = c.getContext('2d');
    var ST = ['#241c34', '#332745', '#46365c', '#5f4c78', '#7d6a96'];
    var GOLD = ['#5a3c0c', '#8a6414', '#b88a1e', '#e8c04a', '#ffe9a0'];
    var EM = ['#0a332c', '#0f5a48', '#1f8a68', '#3dd6a0', '#a8ffe0'];
    rct(g, '#0a0713', 0, 0, W, H);
    /* cavern wall: staggered blocks, moss, curse veins */
    for (var y = -6; y < 238; y += 16) {
      var off = ((y / 16) | 0) % 2 ? 22 : 0;
      for (var x = -44 + off; x < W + 44; x += 44) {
        var tone = (x * 31 + y * 17) & 7;
        rct(g, tone < 2 ? ST[1] : ST[0], x, y, 42, 14);
        rct(g, '#1a1428', x, y + 13, 42, 1);
        dith(g, ST[2], x + 2, y + 2, 37, 8, 2);
        if (tone === 3) { rct(g, '#241a34', x + 5, y + 4, 12, 3); px(g, ST[2], x + 6, y + 5); }
        if (tone === 6) dith(g, '#1c3a2c', x + 6, y + 5, 24, 7, 3);
      }
    }
    /* ceiling teeth */
    for (var i = 0; i < 10; i++) {
      var sx = 14 + i * 49, sl = 10 + ((i * 13) % 22);
      for (var j = 0; j < sl; j++) { var ww = Math.max(1, 5 - Math.floor(j / 5)); rct(g, j < 3 ? ST[2] : ST[0], sx - (ww >> 1), j, ww, 1); }
      px(g, ST[3], sx, sl - 1);
    }
    /* curse crystal veins in the wall */
    function vein(x0, y0, x1, y1, seed) {
      var n = 12; for (var k = 0; k < n; k++) {
        var u = k / n, xx = x0 + (x1 - x0) * u + Math.sin(k * 1.7 + seed) * 3, yy = y0 + (y1 - y0) * u;
        px(g, EM[2], xx, yy); px(g, EM[1], xx + 1, yy);
        if (k % 3 === 0) px(g, EM[4], xx, yy - 1);
      }
      pool(g, (x0 + x1) / 2, (y0 + y1) / 2, 16, 20, 3, EM[1]);
    }
    vein(120, 40, 156, 190, 1); vein(348, 26, 330, 206, 2); vein(274, 54, 296, 168, 3);
    /* carved mossy stone pillars */
    function pillar(cx0) {
      var top = 44, bot = 242, wid = 34;
      rct(g, ST[0], cx0 - wid / 2 - 2, top, wid + 4, bot - top);
      rct(g, ST[1], cx0 - wid / 2, top + 2, wid, bot - top - 4);
      for (var yy = top + 2; yy < bot - 2; yy++) {
        var gr = (yy >> 2) & 1;
        rct(g, gr ? ST[2] : ST[1], cx0 - wid / 2 + 3, yy, 7, 1);
        rct(g, ST[0], cx0 - wid / 2 + 11, yy, 1, 1);
        rct(g, gr ? ST[3] : ST[2], cx0 + 1, yy, 6, 1);
        rct(g, ST[0], cx0 + 9, yy, 1, 1);
        if (yy % 9 === 0) dith(g, ST[1], cx0 - wid / 2 + 3, yy, wid - 6, 1, 6);
      }
      /* capital and base */
      rct(g, ST[0], cx0 - wid / 2 - 5, top - 10, wid + 10, 12); rct(g, ST[2], cx0 - wid / 2 - 4, top - 9, wid + 8, 9); rct(g, ST[3], cx0 - wid / 2 - 2, top - 9, wid + 4, 2);
      rct(g, ST[0], cx0 - wid / 2 - 6, top - 14, wid + 12, 5); rct(g, ST[1], cx0 - wid / 2 - 5, top - 13, wid + 10, 3);
      rct(g, ST[0], cx0 - wid / 2 - 6, bot - 12, wid + 12, 14); rct(g, ST[2], cx0 - wid / 2 - 5, bot - 11, wid + 10, 10); rct(g, ST[3], cx0 - wid / 2 - 4, bot - 11, wid + 8, 2);
      /* carved rune + moss */
      rct(g, EM[1], cx0 - 3, top + 34, 6, 9); rct(g, EM[2], cx0 - 2, top + 36, 4, 5); px(g, EM[4], cx0 - 1, top + 37);
      dith(g, '#2a5a38', cx0 - wid / 2, bot - 26, wid, 14, 4);
      dith(g, '#3d7a48', cx0 - wid / 2 + 2, bot - 20, 12, 6, 3);
      /* sconce bracket */
      rct(g, '#1a1118', cx0 + 12, top + 28, 10, 3); rct(g, '#2b2b32', cx0 + 19, top + 26, 4, 7);
    }
    pillar(46); pillar(240); pillar(434);
    /* distant vault door behind the dais */
    rct(g, '#100b1c', 300, 150, 120, 92);
    rct(g, ST[0], 304, 154, 112, 86);
    ring(g, 360, 196, 44, 36, ST[1]); ring(g, 360, 196, 36, 32, ST[2]); ring(g, 360, 196, 32, 30, EM[1]);
    for (var sp = 0; sp < 8; sp++) { var aa = sp * Math.PI / 4; ln(g, 360 + Math.cos(aa) * 18, 196 + Math.sin(aa) * 18, 360 + Math.cos(aa) * 30, 196 + Math.sin(aa) * 30, ST[1], 2); }
    rct(g, EM[2], 356, 192, 8, 8); px(g, EM[4], 358, 194);
    /* torch light pools wash the wall before props go down */
    pool(g, 80, 100, 72, 52, 8, '#8a4a1a'); pool(g, 80, 86, 34, 26, 3, '#c97a2a');
    pool(g, 400, 100, 62, 46, 7, '#7a3e18'); pool(g, 400, 86, 28, 22, 3, '#b86a22');
    /* treasure heaps, chalice, open chest */
    function heap(hx, hy, hw, hh) {
      for (var yy = 0; yy < hh; yy++) {
        var rw = Math.round(hw * (1 - yy / hh));
        for (var xx = -rw; xx < rw; xx += 3) {
          var tone = GOLD[(xx + yy + hx) % 4 < 0 ? 0 : (Math.abs(xx + yy + hx)) % 4];
          rct(g, tone, hx + xx, hy - yy, 3, 2);
          if ((xx + yy) % 4 === 0) px(g, GOLD[4], hx + xx, hy - yy);
        }
      }
      dith(g, GOLD[1], hx - hw, hy, hw * 2, 4, 6);
    }
    heap(70, 258, 66, 46); heap(158, 246, 30, 18); heap(430, 258, 62, 42); heap(330, 238, 26, 14); heap(238, 266, 20, 10);
    /* jeweled chalice */
    rct(g, GOLD[2], 148, 214, 16, 4); rct(g, GOLD[4], 150, 214, 10, 1);
    rct(g, GOLD[1], 153, 218, 6, 10); rct(g, GOLD[3], 151, 226, 10, 3);
    rct(g, '#c0303a', 152, 212, 2, 2); px(g, '#ff9aa0', 152, 212);
    px(g, EM[3], 158, 213); px(g, '#3a6ad6', 160, 212);
    /* ornate open chest spilling coins */
    rct(g, '#3a2414', 386, 224, 38, 24); rct(g, '#5a3a1e', 387, 225, 36, 22);
    rct(g, '#1a1118', 386, 220, 38, 5);
    rct(g, '#7a4a26', 388, 214, 34, 7); rct(g, '#a9743f', 389, 214, 32, 2);
    rct(g, '#c9a227', 392, 224, 4, 24); rct(g, '#c9a227', 414, 224, 4, 24);
    rct(g, '#ffe08a', 400, 228, 8, 4);
    for (var co = 0; co < 14; co++) px(g, co % 3 ? GOLD[3] : GOLD[4], 392 + (co * 7) % 26, 226 + (co * 5) % 16);
    /* emerald curse crystals growing from the heaps */
    [[116, 238], [204, 232], [454, 238]].forEach(function (cp, ci) {
      for (var k = 0; k < 5; k++) { var hh = 8 + k * 3; rct(g, EM[1], cp[0] + k * 2, cp[1] - hh, 2, hh); rct(g, EM[3], cp[0] + k * 2, cp[1] - hh + 2, 1, hh - 3); px(g, EM[4], cp[0] + k * 2, cp[1] - hh); }
      pool(g, cp[0] + 4, cp[1] - 8, 14, 10, 3, EM[1]);
    });
    /* stone floor: perspective flagstones, central runner, water seeps */
    rct(g, '#1a1424', 0, 240, W, 80);
    var rows = [240, 249, 260, 273, 288, 305, 320];
    for (var rr = 0; rr < rows.length - 1; rr++) {
      var y0 = rows[rr], y1 = rows[rr + 1], cw = 40 + rr * 10;
      for (var xx2 = -((rr * 13) % cw); xx2 < W; xx2 += cw) {
        var tone2 = ((xx2 / cw) | 0 + rr) & 1;
        rct(g, tone2 ? '#2a2136' : '#241c30', xx2, y0, cw - 1, y1 - y0 - 1);
        dith(g, '#332a44', xx2 + 1, y0 + 1, cw - 3, 2, 2);
        if (((xx2 * 7 + rr * 11) % 5) === 0) { rct(g, '#1a1428', xx2 + 8, y0 + 3, 7, 1); px(g, '#3d3452', xx2 + 9, y0 + 4); }
      }
      rct(g, '#140f20', 0, y1 - 1, W, 1);
    }
    /* crimson runner with gold edges down the duelling floor */
    for (var ry = 244; ry < 320; ry++) {
      var rw2 = 70 + (ry - 244) * 0.55;
      rct(g, '#3a1224', 240 - rw2, ry, rw2 * 2, 1);
      if (ry % 4 === 0) dith(g, '#521a30', 240 - rw2 + 3, ry, rw2 * 2 - 6, 1, 5);
      rct(g, '#8a6414', 240 - rw2 + 2, ry, 2, 1); rct(g, '#8a6414', 240 + rw2 - 4, ry, 2, 1);
    }
    dith(g, '#241a34', 0, 300, W, 20, 3);
    /* water seep at the left, with torch and crystal reflections */
    for (var wy = 288; wy < 320; wy++) { var wl = 12 + (wy - 288) * 2; rct(g, '#0c2a30', 18, wy, wl, 1); }
    dith(g, '#12505a', 20, 292, 60, 22, 5);
    for (var wr = 0; wr < 9; wr++) { px(g, wr % 2 ? '#7de8e0' : '#2f8a8a', 24 + (wr * 11) % 70, 294 + (wr * 7) % 22); }
    px(g, '#e8a84a', 70, 302); px(g, '#e8a84a', 66, 308);
    /* baked torch sconces */
    [[74, 76], [406, 76]].forEach(function (tp) {
      rct(g, '#1a1118', tp[0] - 3, tp[1] + 22, 8, 6); rct(g, '#3a3a42', tp[0] - 2, tp[1] + 23, 6, 3);
      rct(g, '#3a2414', tp[0], tp[1] + 10, 3, 14); rct(g, '#ff9e00', tp[0] - 1, tp[1] + 2, 5, 10);
      rct(g, '#ffd166', tp[0], tp[1] + 4, 3, 7); rct(g, '#fff6c0', tp[0] + 1, tp[1] + 6, 1, 4);
      px(g, '#ff7a1a', tp[0] - 2, tp[1] + 6); px(g, '#ff7a1a', tp[0] + 4, tp[1] + 4);
    });
    /* edge vignette */
    for (var vg = 0; vg < 10; vg++) { dith(g, '#08050d', 0, vg * 2, W, 1, 8 - vg); dith(g, '#08050d', 0, H - 1 - vg * 2, W, 1, 8 - vg); }
    dith(g, '#08050d', 0, 0, 8, H, 4); dith(g, '#08050d', W - 8, 0, 8, H, 4);
    return c;
  }
  function grotto() { if (!A.gr) A.gr = bakeGrotto(); return A.gr; }

  /* ================================================================ world props */
  function bakeChest(open) {
    var c = cv(28, 22), g = c.getContext('2d');
    var W1 = ['#2a1a10', '#4a2c17', '#6b4226', '#8a5a30', '#b07a46'];
    var IR = ['#14161c', '#2b3038', '#4a5058', '#6c747e'];
    rct(g, W1[0], 1, 8, 26, 13);
    rct(g, W1[2], 2, 9, 24, 11);
    rct(g, W1[4], 3, 9, 22, 1);
    rct(g, W1[1], 2, 17, 24, 3);
    dith(g, W1[1], 5, 12, 18, 5, 3);
    /* curved lid */
    if (open) { rct(g, W1[1], 3, 2, 22, 5); rct(g, W1[3], 4, 3, 20, 2); rct(g, '#ffe08a', 6, 9, 16, 2); dith(g, '#8a6414', 7, 10, 14, 2, 4); }
    else { rct(g, W1[0], 1, 0, 26, 9); rct(g, W1[3], 2, 1, 24, 7); rct(g, W1[4], 3, 1, 22, 1); rct(g, W1[1], 2, 7, 24, 2); }
    rct(g, IR[1], 5, 1, 4, 18); rct(g, IR[2], 6, 1, 1, 18);
    rct(g, IR[1], 19, 1, 4, 18); rct(g, IR[2], 20, 1, 1, 18);
    rct(g, IR[3], 5, 8, 18, 2);
    rct(g, IR[0], 12, 8, 5, 6); rct(g, '#c9a227', 13, 9, 3, 4); px(g, '#fff2b0', 14, 10);
    px(g, '#7a7a82', 3, 3); px(g, '#7a7a82', 24, 4);
    if (open) { for (var i = 0; i < 5; i++) { px(g, i % 2 ? '#ffe08a' : '#e8a84a', 5 + i * 4, 8 - (i % 2)); } }
    outline(c); return c;
  }
  function chest(open) { if (!A.ch) A.ch = [bakeChest(0), bakeChest(1)]; return A.ch[open ? 1 : 0]; }
  function bakeHatch(n, open) {
    var c = cv(44, 32), g = c.getContext('2d');
    var W1 = ['#241608', '#3a2414', '#5a3a1e', '#7a4a26', '#a9743f'];
    rct(g, W1[0], 2, 8, 40, 22); rct(g, W1[2], 3, 9, 38, 20);
    for (var b = 0; b < 5; b++) { rct(g, b % 2 ? W1[3] : W1[2], 4 + b * 8, 9, 7, 20); rct(g, W1[0], 11 + b * 8, 9, 1, 20); }
    dith(g, W1[1], 4, 14, 36, 12, 3);
    rct(g, '#14161c', 2, 7, 40, 3); rct(g, '#4a5058', 3, 7, 38, 1);
    rct(g, '#14161c', 2, 26, 40, 3); rct(g, '#4a5058', 3, 26, 38, 1);
    rct(g, '#14161c', 19, 9, 6, 20); rct(g, '#6c747e', 20, 10, 2, 18);
    ring(g, 22, 18, 6, 4, '#8a6414'); rct(g, '#e8c04a', 20, 16, 5, 5); px(g, '#fff2b0', 21, 17);
    if (open) { rct(g, '#0a2018', 6, 11, 32, 16); dith(g, '#1f8a68', 7, 12, 30, 14, 6); }
    else if (n >= 3) { for (var l = 0; l < 4; l++) { px(g, '#3dd6a0', 6 + l * 9, 24); px(g, '#a8ffe0', 7 + l * 9, 22); } }
    /* three key-fragment sockets */
    for (var k = 0; k < 3; k++) {
      var sx = 12 + k * 10, lit = k < n;
      rct(g, '#14161c', sx - 1, 11, 7, 6);
      rct(g, lit ? '#1f8a68' : '#2b3038', sx, 12, 5, 4);
      if (lit) { px(g, '#a8ffe0', sx + 1, 12); rct(g, '#3dd6a0', sx + 2, 13, 1, 2); }
      else px(g, '#4a5058', sx + 2, 13);
    }
    outline(c); return c;
  }
  function hatch(n, open) { var key = 'ht' + n + (open ? 'o' : ''); if (!A[key]) A[key] = bakeHatch(n, open); return A[key]; }

  function drawChest(ctx, x, y, t, got) {
    shadow(ctx, x, y, 13, 4);
    ctx.drawImage(chest(got), x - 14, y - 21);
    if (!got) {
      var glow = Math.sin(t * 3) > 0;
      for (var i = 0; i < 4; i++) { var ph = (t * 0.7 + i * 0.22) % 1; var yy = y - 12 - Math.round(ph * 20); px(ctx, glow && i === 0 ? '#c8fff0' : '#7de8d8', x - 7 + i * 4 + Math.round(Math.sin(ph * 6 + i) * 2), yy); if (ph > 0.5) px(ctx, '#2f8a7a', x - 7 + i * 4, yy + 2); }
      pool(ctx, x, y - 6, 16, 10, 3, '#0f3a30');
    }
  }
  function drawSkelCap(ctx, x, y, t, k, got) {
    var frames = skelCap(k), f = Math.floor(t * 3) % 3;
    shadow(ctx, x, y, 10, 3);
    var bob = Math.sin(t * 2.2 + (k.length)) > 0.6 ? -1 : 0;
    ctx.drawImage(frames[f], x - 16, y - 40 + bob);
    if (!got) { pool(ctx, x, y - 22, 12, 14, 4, '#0f3a34'); if (Math.sin(t * 6) > 0) { px(ctx, SITES[k].col, x - 3, y - 30 + bob); px(ctx, '#eafff8', x + 2, y - 30 + bob); } }
  }
  function hatchArt(ctx, x, y, t, open) {
    var n = frags();
    shadow(ctx, x, y + 2, 20, 5);
    ctx.drawImage(hatch(n, open), x - 22, y - 27);
    if (n >= 3 && !open) {
      for (var i = 0; i < 6; i++) { var ph = (t * 0.55 + i * 0.16) % 1; var yy = y - 24 - Math.round(ph * 26); px(ctx, ph > 0.5 ? '#2f8a7a' : '#7de8d8', x - 14 + (i % 5) * 6 + Math.round(Math.sin(ph * 5 + i) * 2), yy); }
      pool(ctx, x, y - 8, 26, 14, 4, '#0f3a34');
    }
  }

  /* ================================================================ riddle / cursed chest */
  function bakeRiddle(k) {
    var c = cv(W, H), g = c.getContext('2d');
    if (k === 'cove') {
      rct(g, '#0b1a24', 0, 0, W, H);
      for (var y = 0; y < 220; y += 5) dith(g, y < 100 ? '#12303c' : '#0f2632', 0, y, W, 5, 4);
      disc(g, 360, 62, 22, '#cfe8e0'); disc(g, 358, 60, 17, '#eaf8f0');
      for (var cl = 0; cl < 5; cl++) dith(g, '#244a58', 40 + cl * 90, 40 + (cl % 3) * 16, 70, 6, 4);
      /* ruined arch on a lagoon */
      for (var a = 0; a < 34; a++) {
        var ang = Math.PI + a * Math.PI / 34, ax = 240 + Math.cos(ang) * 130, ay = 190 + Math.sin(ang) * 76;
        rct(g, '#3a4a44', ax - 6, ay, 12, 14); rct(g, '#596a60', ax - 4, ay, 8, 12); rct(g, '#7a8a7c', ax - 3, ay, 5, 2);
        if (a % 4 === 0) dith(g, '#2a5a3a', ax - 5, ay + 4, 6, 8, 3);
      }
      for (var p = 0; p < 2; p++) { var pxx = p ? 372 : 108; rct(g, '#26342e', pxx - 12, 120, 24, 120); rct(g, '#3e5044', pxx - 9, 122, 18, 116); for (var s = 0; s < 5; s++) dith(g, '#2a5a3a', pxx - 8, 130 + s * 20, 16, 8, 3); rct(g, '#596a60', pxx - 14, 114, 28, 8); }
      for (var w = 0; w < 8; w++) { dith(g, '#1f7a8a', 0, 244 + w * 9, W, 9, 5 - (w >> 1)); for (var x2 = 0; x2 < W; x2 += 24) px(g, w % 2 ? '#8fe8e0' : '#4fa8b8', x2 + ((w * 17) % 24), 250 + w * 9); }
      for (var pb = 0; pb < 7; pb++) { var tx = 30 + pb * 70; rct(g, '#2b3a30', tx, 150, 2, 70); rct(g, '#3f6a4a', tx - 6, 146, 14, 3); rct(g, '#3f6a4a', tx - 5, 152, 12, 2); }
    } else if (k === 'grave') {
      rct(g, '#0d1018', 0, 0, W, H);
      for (var y3 = 0; y3 < 220; y3 += 4) dith(g, y3 < 90 ? '#161e2e' : '#111824', 0, y3, W, 4, 4);
      disc(g, 96, 58, 18, '#d8d8c0'); disc(g, 95, 57, 13, '#f0eede'); dith(g, '#8a8a7a', 88, 52, 8, 4, 4);
      /* tilted wrecked deck in perspective */
      var plane = [[0, 250], [W, 214], [W, 320], [0, 320]];
      for (var yy = 214; yy < 320; yy++) {
        var u = (yy - 214) / 106;
        for (var xx = 0; xx < W; xx += 34) {
          var sx = xx + Math.round(u * 30);
          rct(g, (xx / 34) % 2 ? '#3a2a1a' : '#2e2014', sx, yy, 33, 1);
          if ((xx / 34 + (yy >> 2)) % 2 === 0) rct(g, '#241608', sx, yy, 1, 1);
        }
      }
      for (var d = 0; d < 8; d++) ln(g, 0, 236 + d * 10, W, 220 + d * 10, '#1a1008', 1);
      /* broken mast and tattered sail */
      rct(g, '#241608', 332, 40, 16, 210); rct(g, '#4a3020', 335, 40, 10, 210); rct(g, '#6b4a2e', 337, 40, 2, 200);
      for (var sy = 0; sy < 30; sy++) { var sw = 60 - (sy % 7) * 5; rct(g, '#1f2a34', 348, 52 + sy * 4, sw, 4); dith(g, '#2f3f4e', 350, 52 + sy * 4, sw - 3, 3, 3); }
      rct(g, '#241608', 250, 150, 100, 6); rct(g, '#4a3020', 252, 151, 96, 3);
      /* lanterns and green deck rot */
      [[120, 180], [360, 176]].forEach(function (lp) { rct(g, '#1a1118', lp[0] - 2, lp[1], 6, 10); rct(g, '#ffb84a', lp[0], lp[1] + 2, 3, 6); px(g, '#fff2c0', lp[0] + 1, lp[1] + 3); pool(g, lp[0] + 1, lp[1] + 6, 26, 20, 3, '#6b3a16'); });
      for (var rt = 0; rt < 6; rt++) dith(g, '#1f4a3a', 30 + rt * 72, 262 + (rt % 3) * 12, 26, 8, 3);
    } else {
      rct(g, '#0a1420', 0, 0, W, H);
      for (var y4 = 0; y4 < 230; y4 += 4) dith(g, y4 < 90 ? '#101f30' : '#0d1a28', 0, y4, W, 4, 4);
      for (var au = 0; au < 3; au++) dith(g, au === 1 ? '#1f5a6a' : '#174a56', 60 + au * 40, 20 + au * 14, 260 - au * 60, 6, 3);
      /* ice cavern teeth, frozen ribs and snow */
      for (var ic = 0; ic < 12; ic++) { var ix = 12 + ic * 41, ih = 12 + ((ic * 17) % 30); rct(g, '#b6d6e0', ix, 0, 7, ih); rct(g, '#e8f8ff', ix + 2, 0, 2, ih - 3); px(g, '#ffffff', ix + 2, ih - 1); }
      for (var fr = 0; fr < 6; fr++) { var fx = 60 + fr * 70, fy = 160 + (fr % 3) * 18; for (var rb = 0; rb < 5; rb++) { ln(g, fx, fy, fx + 34, fy - 26 + rb * 12, '#8aaab8', 3); ln(g, fx, fy, fx + 34, fy - 26 + rb * 12, '#d8f2fa', 1); } }
      for (var sn = 0; sn < 9; sn++) { rct(g, '#2a4a5a', 0, 250 + sn * 8, W, 8); dith(g, '#dff6ff', 0, 250 + sn * 8, W, 2, 3); for (var x3 = 0; x3 < W; x3 += 30) px(g, '#8ac8e0', x3 + ((sn * 11) % 30), 254 + sn * 8); }
      for (var cr = 0; cr < 5; cr++) { var cx3 = 50 + cr * 95, ch = 18 + (cr % 3) * 12; for (var kk = 0; kk < 4; kk++) { rct(g, '#1f5a6a', cx3 + kk * 3, 236 - ch + kk * 4, 3, ch - kk * 4); px(g, '#bff8ff', cx3 + kk * 3, 236 - ch + kk * 4); } }
    }
    /* dark dither scrim so the parchment sits proud */
    dith(g, '#06040a', 0, 0, W, H, 7);
    return c;
  }
  function riddleBg(k) { var key = 'rd' + k; if (!A[key]) A[key] = bakeRiddle(k); return A[key]; }

  var PZ = { overWorld: false, k: 'cove', lives: 3, sel: 0, msg: '' };
  PZ.open = function (o) { PZ.k = o.k; PZ.lives = 3; PZ.sel = 0; PZ.msg = ''; };
  PZ.nav = function (d) { if (d === 'up') PZ.sel = (PZ.sel + 2) % 3; if (d === 'down') PZ.sel = (PZ.sel + 1) % 3; };
  PZ.back = function () { Extras.close(); };
  PZ.A = function () { PZ.pick(PZ.sel); };
  PZ.pick = function (i) {
    var S = SITES[PZ.k];
    if (i === S.ok) {
      st().frag[PZ.k] = 1; U.sfx('chest');
      var n = frags(); if (n >= 3) st().ch = 3;
      Extras.save(); toast('VAULT KEY FRAGMENT ' + n + '/3' + (n >= 3 ? ' - RETURN TO K-11' : ''), 'gold'); Extras.close();
    } else {
      PZ.lives--; U.sfx('hit'); if (window.Crew) Crew.spendPersonal && Crew.spendPersonal(30);
      if (PZ.lives <= 0) { if (window.Crew) Crew.spendPersonal && Crew.spendPersonal(60); toast('THE DEAD DRIVE YOU OFF. -60G', 'red'); Extras.close(); }
      else PZ.msg = 'WRONG! THE CURSE BITES (-30G). ' + PZ.lives + ' TRIES LEFT';
    }
  };
  function plaque(ctx, x, y, w, h, on) {
    var WD = on ? ['#8a6414', '#c9a227', '#ffe08a'] : ['#241608', '#3a2414', '#5a3a1e'];
    rct(ctx, '#140d0a', x - 2, y - 2, w + 4, h + 4);
    rct(ctx, WD[0], x - 1, y - 1, w + 2, h + 2);
    rct(ctx, WD[1], x, y, w, h);
    for (var py = y + 2; py < y + h - 1; py += 5) rct(ctx, WD[0], x + 1, py, w - 2, 1);
    dith(ctx, WD[2], x + 1, y + 1, w - 2, h - 2, on ? 4 : 2);
    rct(ctx, WD[2], x + 1, y + 1, w - 2, 1);
    rct(ctx, WD[0], x + 1, y + h - 2, w - 2, 1);
    [[x + 3, y + 3], [x + w - 5, y + 3], [x + 3, y + h - 5], [x + w - 5, y + h - 5]].forEach(function (q) { rct(ctx, '#140d0a', q[0] - 1, q[1] - 1, 3, 3); px(ctx, '#e8c04a', q[0], q[1]); });
  }
  function seal(ctx, x, y, lit) {
    disc(ctx, x, y, 5, '#5a0f1a'); disc(ctx, x, y, 4, lit ? '#a4161a' : '#7a1420'); disc(ctx, x - 1, y - 1, 2, lit ? '#c0303a' : '#8a1a26');
    rct(ctx, '#3a0810', x - 2, y - 1, 4, 2); px(ctx, '#e8a0a0', x - 1, y); rct(ctx, '#3a0810', x - 1, y + 2, 3, 1);
  }
  PZ.draw = function (ctx, g, hot) {
    var S = SITES[PZ.k], t = Date.now() / 1000;
    ctx.drawImage(riddleBg(PZ.k), 0, 0);
    Art.panel(ctx, 40, 24, 400, 272, 'parch');
    /* captain watching from the dark, framed in carved stone on the parchment */
    rct(ctx, '#140d0a', 52, 54, 90, 106);
    rct(ctx, '#2a2136', 54, 56, 86, 102);
    dith(ctx, '#332a44', 56, 58, 82, 98, 4);
    dith(ctx, '#46365c', 58, 60, 78, 26, 2);
    ctx.drawImage(skelCap(PZ.k)[Math.floor(t * 3) % 3], 65, 62, 64, 80);
    pool(ctx, 97, 128, 34, 22, 4, '#0f3a34');
    rct(ctx, '#140d0a', 56, 148, 82, 1);
    T(ctx, S.cap, 97, 143, 'gold', 'center', 'dark');
    seal(ctx, 56, 36, true); seal(ctx, 424, 36, false); seal(ctx, 424, 286, false);
    T(ctx, S.cap + ' GUARDS THE CHEST', 252, 34, 'brown', 'center', null);
    T(ctx, S.place, 252, 46, 'ink', 'center', null);
    rct(ctx, '#a8905e', 154, 58, 270, 1);
    U.wrapLines(S.q, 44).forEach(function (l, i) { T(ctx, l, 388, 68 + i * 11, 'ink', 'right', null); });
    /* answer plaques: carved oak, gold when chosen */
    for (var i = 0; i < 3; i++) (function (i) {
      var y = 166 + i * 26, on = PZ.sel === i;
      plaque(ctx, 110, y, 260, 20, on);
      T(ctx, S.a[i], 240, y + 6, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      hot.push({ x: 110, y: y, w: 260, h: 20, fn: function () { PZ.sel = i; PZ.pick(i); } });
    })(i);
    T(ctx, PZ.msg || 'ANSWER TRUE OR THE CURSE TAKES ITS TOLL', 240, 250, PZ.msg ? 'red' : 'brown', 'center', null);
    U.btn(hot, ctx, 190, 270, 100, 16, 'WALK AWAY', function () { Extras.close(); });
  };
  Extras.register('storypuzzle', PZ);

  /* ================================================================ Curse-Forged Gold Hoarder: timing duel */
  var D = { overWorld: false };
  D.open = function () { D.hp = 4; D.bhp = 10; D.m = 0; D.dir = 1; D.atk = 0; D.tel = 0; D.cd = 2; D.msg = 'STRIKE IN THE GOLD. BLOCK THE RED TELL.'; D.done = 0; D.flash = 0; D.blk = 0; D.press = 0; };
  D.back = function () { Extras.close(); };
  D.update = function (dt) {
    if (D.done) return;
    D.m += D.dir * dt * (0.9 + (10 - D.bhp) * 0.08); if (D.m > 1) { D.m = 1; D.dir = -1; } if (D.m < 0) { D.m = 0; D.dir = 1; }
    D.flash = Math.max(0, D.flash - dt); D.blk = Math.max(0, D.blk - dt); D.press = Math.max(0, D.press - dt);
    if (D.tel > 0) { D.tel -= dt; if (D.tel <= 0) { D.hp--; D.msg = 'THE HOARDER LANDS A BLOW!'; U.sfx('hit'); D.flash = 0.25; D.blk = 0; D.cd = 1.6; if (D.hp <= 0) { D.done = -1; D.msg = 'YOU FALL... THE HOARDER LAUGHS.'; } } }
    else { D.cd -= dt; if (D.cd <= 0) { D.tel = 0.55 + D.bhp * 0.03; D.msg = 'RED TELL! PRESS [B] TO BLOCK!'; } }
  };
  D.A = function () {
    if (D.done) { if (D.done > 0) win(); Extras.close(); return; }
    if (D.tel > 0) { D.msg = 'TOO LATE - BLOCK WITH [B]!'; return; }
    if (Math.abs(D.m - 0.5) < 0.14) { D.bhp -= 2; D.msg = 'CLEAN HIT!'; D.press = 0.22; U.sfx('pickup'); D.flash = 0.2; D.cd = 1.2; if (D.bhp <= 0) { D.done = 1; D.msg = 'THE CURSE SHATTERS! MCFLY\'S HOARD IS YOURS.'; } }
    else { D.msg = 'MISSED!'; D.cd = Math.max(0.3, D.cd - 0.3); }
  };
  D.B = function () { if (D.done) return; if (D.tel > 0) { D.tel = 0; D.cd = 1.4; D.msg = 'BLOCKED!'; D.blk = 0.28; U.sfx('ui'); } else D.msg = 'NOTHING TO BLOCK YET'; };
  D.nav = function () { };
  function spark(ctx, x, y, t, col) {
    var f = Math.floor(t * 22) & 3;
    for (var a = 0; a < 8; a++) {
      var an = a * Math.PI / 4, r = [7, 11, 8, 4][f] + (a % 2) * 3;
      px(ctx, a % 2 ? col : '#fff6c0', x + Math.round(Math.cos(an) * r), y + Math.round(Math.sin(an) * r));
      if (r > 8) px(ctx, '#e8c04a', x + Math.round(Math.cos(an) * (r - 3)), y + Math.round(Math.sin(an) * (r - 3)));
    }
    px(ctx, '#ffffff', x, y); px(ctx, col, x, y - 1); px(ctx, col, x, y + 1);
  }
  function slashArc(ctx, cx, cy, t, strong) {
    var f = Math.floor(t * 18) & 1;
    for (var a = 0; a < 46; a++) {
      var an = Math.PI * 1.08 + (a / 46) * Math.PI * 0.9, r = 40 + (a % 3) * 2 + f * 2;
      var x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r * 0.85;
      px(ctx, a % 3 ? '#ffe08a' : '#fffdf0', x, y);
      if (a % 2) px(ctx, '#e8a84a', x - 1, y + 1);
      if (strong && a % 4 === 0) px(ctx, '#fffdf0', x + Math.cos(an) * 4, y + Math.sin(an) * 3);
    }
    dith(ctx, '#c97a1a', cx - 52, cy - 46, 64, 60, 1);
  }
  function barFrame(ctx, x, y, w, h, pips, on, onCol, offCol) {
    rct(ctx, '#140d0a', x - 2, y - 2, w + 4, h + 4);
    rct(ctx, '#3a2414', x - 1, y - 1, w + 2, h + 2);
    rct(ctx, '#241608', x, y, w, h);
    for (var i = 0; i < pips; i++) {
      var px0 = x + 2 + Math.round(i * (w - 4) / pips), pw = Math.max(2, Math.round((w - 4) / pips) - 2);
      if (i < on) { rct(ctx, onCol[0], px0, y + 2, pw, h - 4); rct(ctx, onCol[1], px0, y + 2, pw, 2); px(ctx, onCol[2], px0, y + 2); }
      else { rct(ctx, offCol, px0, y + 2, pw, h - 4); dith(ctx, '#140d0a', px0, y + 2, pw, h - 4, 6); }
    }
    rct(ctx, '#c9a227', x, y + h - 2, w, 1);
    rct(ctx, '#8a6414', x - 1, y - 1, 2, h + 2); rct(ctx, '#8a6414', x + w - 1, y - 1, 2, h + 2);
    px(ctx, '#fff2b0', x - 1, y - 1); px(ctx, '#fff2b0', x + w, y - 1);
  }
  D.draw = function (ctx, g, hot) {
    var t = Date.now() / 1000;
    ctx.drawImage(grotto(), 0, 0);
    /* moving torch light and water shimmer over the baked vault */
    var fl = 0.65 + 0.35 * Math.sin(t * 6.3);
    pool(ctx, 78, 100, 56, 42, 3 + fl * 3, '#c97a2a'); pool(ctx, 402, 100, 50, 38, 3 + fl * 3, '#b86620');
    for (var tf = 0; tf < 5; tf++) { px(ctx, tf % 2 ? '#ffd166' : '#ff9e00', 72 + (tf * 3 + Math.floor(t * 9)) % 12, 82 + (tf * 5) % 8); }
    for (var ws = 0; ws < 7; ws++) { var wx = 26 + ((ws * 13 + t * 9) % 64), wy = 294 + ((ws * 7) % 20); px(ctx, ws % 2 ? '#7de8e0' : '#2f8a7a', wx, wy); }
    for (var cs = 0; cs < 5; cs++) { var ca = t * 1.7 + cs * 1.3; px(ctx, cs % 2 ? '#a8ffe0' : '#3dd6a0', 120 + Math.cos(ca) * 10, 226 + Math.sin(ca) * 5); }
    /* duel floor contact shadows */
    shadow(ctx, 132, 246, 22, 5); shadow(ctx, 352, 248, 40, 7);
    /* player captain in the chosen look */
    var pf = D.press > 0 ? 1 : Math.floor(t * 2) % 2;
    var pc = stance(pf), pShift = D.press > 0 ? 8 : 0;
    ctx.drawImage(pc, 100 + pShift, 200);
    if (D.blk > 0) spark(ctx, 142, 218, t, '#8ae0ea');
    if (D.press > 0) slashArc(ctx, 146, 216, t, Math.abs(D.m - 0.5) < 0.14);
    /* hoarder: 64x64 authored frames, drawn 2x for a towering silhouette */
    var pose = D.done > 0 ? 4 : D.done < 0 ? 4 : D.tel > 0 ? 2 : D.flash > 0 ? 3 : Math.floor(t * 1.7) % 2;
    if (D.done > 0 && Math.sin(t * 20) > 0) pose = 3;
    var bx = 288, by = 120;
    var bob = pose < 2 ? Math.round(Math.sin(t * 3.1)) : 0;
    ctx.drawImage(hoarder(pose), bx, by + bob, 128, 128);
    hoarderGlow(ctx, bx, by, pose, t);
    if (pose === 3) slashArc(ctx, 340, 212, t, false);
    if (D.tel > 0) {
      /* red tells: eyes, crown gems and a dithered floor warning crescent */
      dith(ctx, '#7a1420', 302, 238, 116, 6, 4);
      rct(ctx, '#c0303a', 306, 237, 108, 1);
      if (Math.sin(t * 16) > 0) { px(ctx, '#ff3a3a', 348, 146); px(ctx, '#ff3a3a', 370, 146); }
      for (var rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, 2 + rr, W - 8, 1, 6 - rr);
      for (rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, H - 3 - rr, W - 8, 1, 6 - rr);
    }
    /* title plaque */
    rct(ctx, '#140d0a', 118, 4, 244, 20);
    rct(ctx, '#241608', 119, 5, 242, 18);
    rct(ctx, '#c9a227', 119, 5, 242, 1);
    T(ctx, 'THE CURSE-FORGED GOLD HOARDER', 240, 9, 'gold', 'center', 'dark');
    T(ctx, 'YOU', 36, 34, 'gold', 'left', 'dark');
    barFrame(ctx, 36, 44, 104, 10, 4, D.hp, ['#a4161a', '#e04a3a', '#ff9a8a'], '#2a1418');
    T(ctx, 'CURSE', 292, 34, 'gold', 'left', 'dark');
    barFrame(ctx, 292, 44, 152, 10, 10, D.bhp, ['#8a6414', '#e8c04a', '#fff2b0'], '#2a2014');
    T(ctx, D.msg, 240, 272, D.tel > 0 ? 'red' : 'gold', 'center', 'dark');
    T(ctx, D.done ? '[A] CONTINUE' : '[A] STRIKE   [B] BLOCK', 240, 294, 'gold', 'center', 'dark');
    /* timing rail: carved brass target in the centre */
    rct(ctx, '#140d0a', 96, 244, 288, 18);
    rct(ctx, '#3a2414', 98, 246, 284, 14);
    rct(ctx, '#241608', 100, 248, 280, 10);
    dith(ctx, '#5a3a1e', 102, 249, 276, 8, 3);
    rct(ctx, '#e8a84a', 100 + 280 * 0.36, 249, 280 * 0.28, 8);
    dith(ctx, '#ffe08a', 100 + 280 * 0.36, 250, 280 * 0.28, 5, 5);
    rct(ctx, '#c9a227', 100, 248, 280, 1); rct(ctx, '#8a6414', 100, 256, 280, 1);
    for (var tk = 0; tk <= 10; tk++) px(ctx, tk % 5 ? '#8a6414' : '#fff2b0', 100 + tk * 28, 258);
    var mx0 = 100 + Math.round(D.m * 278);
    rct(ctx, '#140d0a', mx0 - 2, 242, 6, 22);
    rct(ctx, '#fffdf0', mx0 - 1, 244, 4, 18); rct(ctx, '#8ae0ea', mx0, 245, 2, 16);
    px(ctx, '#ffffff', mx0, 244);
    hot.push({ x: 0, y: 240, w: W, h: 40, fn: function () { D.A(); } }); hot.push({ x: 0, y: 284, w: 120, h: 30, fn: function () { D.B(); } });
  };
  Extras.register('storyduel', D);

  /* ================================================================ TALL TALES (post-Chapter 4) */
  var TALL = {
    compass: {
      id: 'compass', roman: 'TALL TALE I', name: "THE SUNKEN SOVEREIGN'S COMPASS",
      blurb: 'A MUTINOUS QUARTERMASTER BURIED HIS ASTROLABE. THREE LEGS ACROSS THE ANCIENT ISLES AND THE WILDS WILL RAISE IT AGAIN.',
      legs: [
        { type: 'riddle', isl: 'crook', place: "CROOK'S HOLLOW - THE ANCIENT ISLES",
          verse: ['LEG 1 - THE MUTINEER\'S CAMP.', 'WHERE CRAGS RING THE HOLLOW AND OLD VINES CLIMB STONE,', 'QUARTERMASTER VANE BURIED THE FIRST BEARING OF HIS STARLIGHT COMPASS.'],
          q: 'I HAVE NO HANDS YET I POINT THE WAY. I WATCH THE STARS AND NEVER BLINK. WHAT AM I?',
          a: ['A LANTERN', 'AN ASTROLABE', 'A CUTLASS'], ok: 1,
          win: 'THE QUARTERMASTER\'S NOTE NAMES A WRECK IN THE WILDS.' },
        { type: 'dig', isl: 'shipwreckbay', place: 'SHIPWRECK BAY - THE WILDS',
          verse: ['LEG 2 - THE BROKEN FLAGSHIP.', 'WHERE THE WILDS KEEP THEIR DEAD SHIPS AND BROKEN MASTS,', 'DIG AT THE STERN OF THE SUNKEN SOVEREIGN. THE ASTROLABE WAITS UNDER SALT.'],
          action: 'DIG THE STERN', hits: 2,
          win: 'THE BRASS ASTROLABE TURNS IN YOUR HAND. IT POINTS DOWN.' },
        { type: 'duel', isl: 'ancientgold', place: 'ANCIENT GOLD FORTRESS - SEA-CAVERN BELOW',
          verse: ['LEG 3 - THE DROWNED ADMIRAL.', 'THE ASTROLABE WAKES LORD BRINEWAKE, AN ELEMENTAL SKELETON LORD,', 'IN A SEA-CAVERN DUEL. STRIKE IN THE GOLD. BLOCK THE RED TELL.'],
          win: 'LORD BRINEWAKE CRUMBLES TO WET SAND. THE COMPASS IS YOURS.' }
      ],
      reward: 'THE SUNKEN SOVEREIGN\'S COMPASS IS MADE WHOLE.'
    },
    glacial: {
      id: 'glacial', roman: 'TALL TALE II', name: 'CROWN OF THE GLACIAL ABYSS',
      blurb: 'IN THE FROZEN FRONTIER, AN ANCIENT CROWN SLEEPS IN THE ICE. SAIL TO RIMEHOLD AND THE ICE-FLOES AND CLAIM IT.',
      legs: [
        { type: 'lantern', isl: 'rimehold', place: 'RIMEHOLD GLACIAL OUTPOST - FROZEN FRONTIER',
          verse: ['LEG 1 - THE FROST WARDEN\'S WALL.', 'BENEATH THE LAMPS OF RIMEHOLD AN OLD RIME-WALL REMEMBERS THE CROWN.', 'RAISE YOUR LANTERN AND READ THE ICE.'],
          action: 'RAISE LANTERN TO THE ICE', hits: 1,
          win: 'THE ICE SHOWS A PATH ACROSS THE FLOES.' },
        { type: 'riddle', isl: 'driftice', place: 'DRIFTICE ISLET - THE ICE-FLOES',
          verse: ['LEG 2 - THE DRIFTING KEY.', 'A FLOE DRIFTS PAST DRIFTICE WITH A FROZEN KEY IN ITS HEART.', 'ANSWER THE OLD RIME TO FREE IT.'],
          q: 'I GROW WHEN THE WATER SLEEPS AND DIE WHEN IT WAKES. WHAT AM I?',
          a: ['A WAVE', 'AN ICEBERG', 'A LANTERN'], ok: 1,
          win: 'THE KEY SHATTERS ITS RIME. GLACIER\'S MAW CALLS.' },
        { type: 'dig', isl: 'glaciersmaw', place: "GLACIER'S MAW FORT - THE DEEP ICE",
          verse: ['LEG 3 - THE GLACIAL CROWN.', 'UNDER THE FROZEN CANNON OF GLACIER\'S MAW THE RELIC HUMS.', 'PRY THE ANCIENT FROST-BOUND CROWN FROM THE ABYSS ICE.'],
          action: 'PRY THE CROWN FROM THE ICE', hits: 2,
          win: 'THE CROWN OF THE GLACIAL ABYSS IS YOURS.' }
      ],
      reward: 'EXCLUSIVE FIGUREHEAD + TITLE: FROSTBOUND SOVEREIGN.'
    }
  };
  var TALE_ORDER = ['compass', 'glacial'];
  function talesState() { var s = st(); if (!s.tales) s.tales = {}; return s.tales; }
  function taleRec(id) { var T = talesState(); if (!T[id]) T[id] = { leg: 0, done: 0, hit: 0 }; return T[id]; }
  function talesUnlocked() { return !!st().won; }
  function taleLeg(tid) { var def = TALL[tid], rec = taleRec(tid); return rec && !rec.done ? def.legs[rec.leg] : null; }

  /* elemental Skeleton Lord: Lord Brinewake, 48x58 baked sprite, 3 sway frames */
  function bakeElemental(f) {
    var c = cv(48, 58), g = c.getContext('2d'), sw = [0, 1, 0][f % 3];
    var BN = ['#6f93a0', '#b6dce6', '#e8f8ff', '#ffffff'], DP = ['#12343c', '#1f5a66', '#2f8a8a', '#7dffd1'], TR = '#d4a84f';
    rct(g, DP[0], 12, 22 + sw, 24, 28); rct(g, DP[1], 13, 23 + sw, 22, 26); rct(g, DP[0], 13, 23 + sw, 5, 24);
    dith(g, DP[2], 17, 27 + sw, 16, 18, 4);
    rct(g, BN[1], 23, 24 + sw, 3, 22);
    for (var r = 0; r < 4; r++) { rct(g, BN[2], 18, 26 + r * 4 + sw, 14, 1); rct(g, BN[0], 18, 27 + r * 4 + sw, 14, 1); }
    for (var h = 0; h < 4; h++) rct(g, DP[0], 11 + h * 6, 48 + sw, 5, 4 + (h & 1));
    rct(g, BN[2], 18, 8 + sw, 14, 11); rct(g, BN[3], 19, 8 + sw, 9, 3); rct(g, BN[0], 26, 11 + sw, 5, 7);
    rct(g, BN[2], 20, 16 + sw, 10, 3);
    rct(g, '#0a2028', 19, 12 + sw, 4, 4); rct(g, '#0a2028', 27, 12 + sw, 4, 4);
    var eye = f % 2 ? '#7dffd1' : '#eaffff';
    rct(g, eye, 20, 13 + sw, 2, 2); rct(g, eye, 28, 13 + sw, 2, 2);
    rct(g, '#0e2a30', 24, 16 + sw, 2, 3);
    for (var tt = 0; tt < 3; tt++) rct(g, BN[3], 21 + tt * 3, 19 + sw, 2, 2);
    rct(g, TR, 17, 4 + sw, 16, 4); rct(g, '#ffe08a', 18, 4 + sw, 12, 1);
    [[18, 0, 5], [23, -2, 7], [28, 0, 5]].forEach(function (s) { rct(g, DP[2], s[0], s[1] + 4 + sw, 3, s[2]); px(g, '#bff8ff', s[0] + 1, s[1] + 4 + sw); });
    rct(g, DP[0], 6, 22 + sw, 10, 8); rct(g, DP[2], 7, 23 + sw, 8, 5); px(g, '#bff8ff', 9, 24 + sw);
    rct(g, DP[0], 32, 22 + sw, 10, 8); rct(g, DP[2], 33, 23 + sw, 8, 5); px(g, '#bff8ff', 36, 24 + sw);
    rct(g, DP[1], 4, 28 + sw, 6, 15); rct(g, BN[1], 5, 41 + sw, 5, 4);
    rct(g, DP[1], 38, 28 + sw, 6, 14); rct(g, BN[1], 38, 41 + sw, 5, 4);
    rct(g, '#5a3c0c', 44, 10 + sw, 2, 44); rct(g, TR, 41, 9 + sw, 8, 2);
    [[41, 2], [44, 0], [47, 2]].forEach(function (p) { rct(g, '#bff8ff', p[0], p[1] + 8 + sw, 2, 5); px(g, '#ffffff', p[0], p[1] + 8 + sw); });
    for (var w = 0; w < 5; w++) px(g, w & 1 ? '#7dffd1' : '#bff8ff', 4 + (w * 9) % 40, 2 + (w * 13) % 50);
    hard(c); outline(c); return c;
  }
  function elemental(f) { if (!A.el) A.el = [bakeElemental(0), bakeElemental(1), bakeElemental(2)]; return A.el[f % 3]; }

  var TD = { on: false, hp: 4, bhp: 12, m: 0, dir: 1, tel: 0, cd: 2, done: 0, msg: '', flash: 0, blk: 0, press: 0 };
  TD.open = function () { TD.on = true; TD.hp = 4; TD.bhp = 12; TD.m = 0; TD.dir = 1; TD.tel = 0; TD.cd = 2; TD.done = 0; TD.msg = 'STRIKE IN THE GOLD. BLOCK THE RED TELL.'; TD.flash = 0; TD.blk = 0; TD.press = 0; };
  TD.update = function (dt) {
    if (TD.done) return;
    TD.m += TD.dir * dt * (0.9 + (12 - TD.bhp) * 0.06); if (TD.m > 1) { TD.m = 1; TD.dir = -1; } if (TD.m < 0) { TD.m = 0; TD.dir = 1; }
    TD.flash = Math.max(0, TD.flash - dt); TD.blk = Math.max(0, TD.blk - dt); TD.press = Math.max(0, TD.press - dt);
    if (TD.tel > 0) { TD.tel -= dt; if (TD.tel <= 0) { TD.hp--; TD.msg = 'LORD BRINEWAKE LANDS A BLOW!'; U.sfx('hit'); TD.flash = 0.25; TD.blk = 0; TD.cd = 1.6; if (TD.hp <= 0) { TD.done = -1; TD.msg = 'THE TIDE DRAGS YOU UNDER... [A] RETRY'; } } }
    else { TD.cd -= dt; if (TD.cd <= 0) { TD.tel = 0.55 + TD.bhp * 0.03; TD.msg = 'RED TELL! PRESS [B] TO BLOCK!'; } }
  };
  TD.A = function () {
    if (!TD.on) return;
    if (TD.done) { if (TD.done > 0) { TD.on = false; if (TT.duelWin) TT.duelWin(); } else { TD.open(); U.sfx('ui'); } return; }
    if (TD.tel > 0) { TD.msg = 'TOO LATE - BLOCK WITH [B]!'; return; }
    if (Math.abs(TD.m - 0.5) < 0.14) { TD.bhp -= 2; TD.msg = 'CLEAN HIT!'; TD.press = 0.22; U.sfx('pickup'); TD.flash = 0.2; TD.cd = 1.2; if (TD.bhp <= 0) { TD.done = 1; TD.msg = 'LORD BRINEWAKE IS BROKEN! [A] CLAIM THE COMPASS.'; } }
    else { TD.msg = 'MISSED!'; TD.cd = Math.max(0.3, TD.cd - 0.3); }
  };
  TD.B = function () { if (!TD.on || TD.done) return; if (TD.tel > 0) { TD.tel = 0; TD.cd = 1.4; TD.msg = 'BLOCKED!'; TD.blk = 0.28; U.sfx('ui'); } else TD.msg = 'NOTHING TO BLOCK YET'; };

  var TT = { overWorld: false, view: 'list', tale: null, msg: '', sel: 0, t: 0, endTale: null };
  TT.open = function (o) { TT.view = 'list'; TT.tale = (o && o.tale) || null; if (TT.tale) TT.view = 'detail'; TT.msg = ''; TT.sel = 0; TT.t = 0; TT.endTale = null; TD.on = false; };
  TT.back = function () {
    if (TT.view === 'duel') { TD.on = false; TT.view = 'detail'; return; }
    if (TT.view === 'list') { Extras.close(); return; }
    if (TT.view === 'end') { TT.view = 'list'; TT.tale = null; TT.endTale = null; return; }
    TT.view = 'detail'; TT.msg = '';
  };
  TT.nav = function (d) {
    if (TT.view !== 'riddle') return;
    var leg = taleLeg(TT.tale); if (!leg) return;
    if (d === 'up') TT.sel = ((TT.sel | 0) + 2) % 3;
    else if (d === 'down') TT.sel = ((TT.sel | 0) + 1) % 3;
  };
  TT.update = function (dt) { TT.t += dt; if (TT.view === 'duel') TD.update(dt); };
  TT.beginLeg = function () {
    var leg = taleLeg(TT.tale); if (!leg) return;
    TT.msg = ''; TT.sel = 0;
    if (leg.type === 'duel') { TD.open(); TT.view = 'duel'; return; }
    TT.view = leg.type === 'riddle' ? 'riddle' : leg.type === 'dig' ? 'dig' : 'lantern';
    U.sfx('map');
  };
  TT.duelWin = function () { taleLegDone(); };
  TT.laborAction = function () {
    var leg = taleLeg(TT.tale); if (!leg) return;
    var rec = taleRec(TT.tale), need = leg.hits || 1;
    rec.hit = (rec.hit | 0) + 1;
    U.sfx(leg.type === 'lantern' ? 'pickup' : 'dig'); var gg = window.Game ? Game.g : null; if (gg) gg.shake = 2;
    if (rec.hit >= need) { rec.hit = 0; taleLegDone(); }
    else { Extras.save(); TT.msg = (leg.type === 'lantern' ? 'LANTERN LIGHT SHOWS ' : 'STRIKE ') + rec.hit + '/' + need + '...'; }
  };
  TT.pick = function (i) {
    var leg = taleLeg(TT.tale); if (!leg) return;
    if (i === leg.ok) { U.sfx('chest'); taleLegDone(); }
    else { U.sfx('hit'); TT.msg = 'WRONG. THE OLD RIME BITES (-20G). TRY AGAIN.'; if (window.Crew && Crew.spendPersonal) Crew.spendPersonal(20); }
  };
  TT.A = function () {
    if (TT.view === 'duel') { TD.A(); return; }
    if (TT.view === 'dig' || TT.view === 'lantern') { TT.laborAction(); return; }
    if (TT.view === 'detail') { TT.beginLeg(); return; }
    if (TT.view === 'riddle') { TT.pick(TT.sel | 0); return; }
    if (TT.view === 'list' && talesUnlocked()) { TT.tale = TALE_ORDER[0]; TT.view = 'detail'; U.sfx('ui'); return; }
    if (TT.view === 'end') { TT.view = 'list'; TT.tale = null; TT.endTale = null; return; }
  };
  TT.B = function () { if (TT.view === 'duel') { TD.B(); return; } TT.back(); };
  function taleLegDone() {
    var tl = TALL[TT.tale], rec = taleRec(TT.tale), leg = tl.legs[rec.leg];
    if (!leg || rec.done) return;
    U.sfx('chest');
    if (rec.leg >= tl.legs.length - 1) {
      rec.done = 1; rec.leg = tl.legs.length; rec.hit = 0; Extras.save();
      finishTale(TT.tale);
      TT.endTale = TT.tale; TT.view = 'end'; TT.msg = '';
    } else {
      rec.leg++; rec.hit = 0; Extras.save();
      TT.msg = leg.win; TT.view = 'detail';
      toast(leg.win, 'gold');
    }
  }
  function finishTale(id) {
    if (id === 'compass') {
      if (window.Crew) { if (Crew.payout) Crew.payout(4400, 'tale'); }
      Extras.guildXp('souls', 600); Extras.guildXp('hoarders', 450);
      Extras.addItem({ kind: 'trinket', name: "SOVEREIGN'S ASTROLABE", id: 'astrolabe', val: 500, cook: 0 });
      if (window.Cmd) { Cmd.bump('tale1', 1); Cmd.check(); if (Cmd.collect) Cmd.collect('tale_compass'); }
      toast('TALL TALE I COMPLETE: THE SUNKEN SOVEREIGN\'S COMPASS', 'gold');
      try { if (window.Crew && Crew.logLine) Crew.logLine('TALL TALE I COMPLETE. THE SUNKEN SOVEREIGN\'S COMPASS IS MADE WHOLE.'); } catch (e) { }
    } else {
      if (window.Crew) { if (Crew.payout) Crew.payout(5800, 'tale'); }
      Extras.guildXp('hoarders', 700); Extras.guildXp('anglers', 500);
      regItems();
      if (window.Cosmetics) { var c = Cosmetics.cos(); if (c) c.owned.fg_glacialcrown = 1; }
      Extras.save();
      if (window.Cmd) { Cmd.bump('tale2', 1); Cmd.check(); if (Cmd.collect) Cmd.collect('tale_glacial'); }
      toast('CROWN OF THE GLACIAL ABYSS CLAIMED: FROSTBOUND FIGUREHEAD + TITLE', 'gold');
      try { if (window.Crew && Crew.logLine) Crew.logLine('TALL TALE II COMPLETE. THE FROSTBOUND CROWN IS CLAIMED.'); } catch (e) { }
    }
  }

  function drawTaleList(ctx, hot, t) {
    var unlocked = talesUnlocked();
    T(ctx, 'TALL TALES OF THE GLORIOUS SEA DOG', 240, 34, 'brown', 'center', null);
    rct(ctx, '#a8905e', 70, 46, 340, 1);
    if (!unlocked) {
      T(ctx, 'THE TALL TALE LEDGER IS SEALED.', 240, 92, 'ink', 'center', null);
      T(ctx, 'FINISH CHAPTER 4 - THE LEGACY CLAIMED - AT K-11.', 240, 110, 'brown', 'center', null);
      T(ctx, 'THEN RETURN TO THE WAR TABLE OR ASK LARINNA.', 240, 124, 'brown', 'center', null);
      U.btn(hot, ctx, 190, 266, 100, 18, 'CLOSE', function () { Extras.close(); });
      return;
    }
    TALE_ORDER.forEach(function (id, i) {
      var def = TALL[id], rec = taleRec(id), y = 64 + i * 94, done = !!rec.done;
      Art.panel(ctx, 56, y, 368, 86, done ? 'dark' : 'wood');
      T(ctx, def.roman + '  -  ' + def.name, 68, y + 8, done ? 'green' : 'gold', 'left', done ? 'dark' : null);
      U.wrapLines(def.blurb, 54).slice(0, 3).forEach(function (l, k) { T(ctx, l, 68, y + 22 + k * 11, done ? 'white' : 'gold', 'left', done ? 'dark' : null); });
      var legsTxt = done ? 'COMPLETE - REWARD CLAIMED' : 'LEG ' + Math.min(rec.leg + 1, 3) + ' OF 3: ' + def.legs[Math.min(rec.leg, 2)].place;
      T(ctx, legsTxt, 68, y + 64, done ? 'green' : 'teal', 'left', done ? 'dark' : null);
      hot.push({ x: 56, y: y, w: 368, h: 86, fn: function () { TT.tale = id; TT.view = 'detail'; TT.msg = ''; U.sfx('ui'); } });
    });
    U.btn(hot, ctx, 190, 266, 100, 18, 'CLOSE', function () { Extras.close(); });
  }
  function drawTaleDetail(ctx, hot, t) {
    var def = TALL[TT.tale]; if (!def) { TT.view = 'list'; return; }
    var rec = taleRec(TT.tale);
    var leg = rec.done ? def.legs[def.legs.length - 1] : def.legs[Math.min(rec.leg, 2)];
    T(ctx, def.roman + '  -  ' + def.name, 240, 34, 'brown', 'center', null);
    rct(ctx, '#a8905e', 60, 46, 360, 1);
    T(ctx, rec.done ? 'EXPEDITION COMPLETE' : 'LEG ' + (rec.leg + 1) + ' OF ' + def.legs.length, 240, 52, rec.done ? 'green' : 'ink', 'center', null);
    T(ctx, leg.place, 240, 64, 'brown', 'center', null);
    var y = 78;
    leg.verse.forEach(function (ln) { U.wrapLines(ln, 48).forEach(function (w) { T(ctx, w, 240, y, 'ink', 'center', null); y += 11; }); });
    y += 4;
    for (var i = 0; i < def.legs.length; i++) seal(ctx, 196 + i * 44, y + 6, rec.done || i < rec.leg);
    y += 20;
    if (rec.done) {
      U.wrapLines(def.reward, 48).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 11; });
      if (TT.msg) U.wrapLines(TT.msg, 48).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 11; });
    } else if (TT.msg) {
      U.wrapLines(TT.msg, 48).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 11; });
    } else {
      U.wrapLines('THE CHART MARKS ' + leg.place + '. OPEN THE LEG WHEN READY.', 50).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 11; });
    }
    if (!rec.done) {
      var lab = leg.type === 'riddle' ? 'SOLVE THE RIDDLE' : leg.type === 'dig' ? leg.action : leg.type === 'lantern' ? leg.action : 'ENTER THE SEA-CAVERN DUEL';
      U.btn(hot, ctx, 140, 236, 200, 20, lab, function () { TT.beginLeg(); });
    }
    U.btn(hot, ctx, 92, 266, 110, 18, 'BACK', function () { TT.view = 'list'; TT.tale = null; TT.msg = ''; });
    U.btn(hot, ctx, 278, 266, 110, 18, 'CLOSE', function () { Extras.close(); });
  }
  function drawTaleRiddle(ctx, hot, t) {
    var leg = taleLeg(TT.tale); if (!leg) { TT.view = 'detail'; return; }
    T(ctx, TALL[TT.tale].roman + '  -  LEG ' + (taleRec(TT.tale).leg + 1), 240, 34, 'brown', 'center', null);
    rct(ctx, '#a8905e', 60, 46, 360, 1);
    T(ctx, leg.place, 240, 52, 'ink', 'center', null);
    var y = 66;
    leg.verse.forEach(function (ln) { U.wrapLines(ln, 50).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 10; }); });
    y += 4;
    U.wrapLines(leg.q, 50).forEach(function (l, i) { T(ctx, l, 240, y + i * 11, 'ink', 'center', null); });
    for (var i = 0; i < leg.a.length; i++) (function (i) {
      var yy = 166 + i * 26, on = (TT.sel | 0) === i;
      plaque(ctx, 110, yy, 260, 20, on);
      T(ctx, leg.a[i], 240, yy + 6, on ? 'ink' : 'gold', 'center', on ? null : 'dark');
      hot.push({ x: 110, y: yy, w: 260, h: 20, fn: function () { TT.sel = i; TT.pick(i); } });
    })(i);
    T(ctx, TT.msg || 'CHOOSE TRUE OR FEEL THE OLD RIME BITE', 240, 250, TT.msg ? 'red' : 'brown', 'center', null);
    U.btn(hot, ctx, 190, 266, 100, 18, 'WALK AWAY', function () { TT.view = 'detail'; TT.msg = ''; });
  }
  function drawTaleLabor(ctx, hot, t) {
    var leg = taleLeg(TT.tale); if (!leg) { TT.view = 'detail'; return; }
    var rec = taleRec(TT.tale), need = leg.hits || 1;
    T(ctx, TALL[TT.tale].roman + '  -  LEG ' + (rec.leg + 1), 240, 34, 'brown', 'center', null);
    rct(ctx, '#a8905e', 60, 46, 360, 1);
    T(ctx, leg.place, 240, 52, 'ink', 'center', null);
    var y = 68;
    leg.verse.forEach(function (ln) { U.wrapLines(ln, 50).forEach(function (w) { T(ctx, w, 240, y, 'brown', 'center', null); y += 10; }); });
    var px0 = 240, py0 = 176;
    rct(ctx, '#140d0a', px0 - 56, py0 - 46, 112, 72);
    if (leg.type === 'lantern') {
      rct(ctx, '#1f4a5a', px0 - 54, py0 - 44, 108, 68);
      dith(ctx, '#bfe3f0', px0 - 50, py0 - 40, 100, 60, 4);
      for (var i = 0; i < 7; i++) rct(ctx, '#e8f8ff', px0 - 38 + i * 11, py0 - 28 + (i & 1) * 9, 3, 12);
      rct(ctx, '#14100c', px0 - 5, py0 - 12, 10, 14); rct(ctx, '#c9a227', px0 - 4, py0 - 11, 8, 12); px(ctx, '#fff2b0', px0, py0 - 6);
    } else {
      rct(ctx, '#2a2130', px0 - 54, py0 - 44, 108, 68);
      dith(ctx, '#5a4a3a', px0 - 50, py0 - 40, 100, 12, 4);
      for (var j = 0; j < 6; j++) rct(ctx, j & 1 ? '#c9a227' : '#8a5a30', px0 - 44 + j * 15, py0 - 24 + (j % 3) * 10, 12, 6);
      rct(ctx, '#14100c', px0 - 12, py0 - 42, 4, 36); rct(ctx, '#b07a46', px0 - 11, py0 - 42, 2, 36);
      rct(ctx, '#9aa7b2', px0 + 6, py0 - 38, 12, 8); rct(ctx, '#efe3c6', px0 + 8, py0 - 36, 8, 4);
    }
    for (var p = 0; p < need; p++) { rct(ctx, '#140d0a', 200 + p * 30 - 2, 212, 26, 12); rct(ctx, p < (rec.hit | 0) ? '#f9c74f' : '#3a2414', 200 + p * 30, 214, 22, 8); }
    T(ctx, TT.msg || (leg.type === 'lantern' ? 'RAISE THE LANTERN. LIGHT THE CARVING.' : 'STRIKE THE SPOT TO DIG IT FREE.'), 240, 242, 'brown', 'center', null);
    U.btn(hot, ctx, 56, 266, 86, 18, 'LEAVE', function () { TT.view = 'detail'; TT.msg = ''; });
    U.btn(hot, ctx, 154, 266, 220, 18, leg.action + '  [A]', function () { TT.laborAction(); });
  }
  function drawTaleDuel(ctx, hot, t) {
    ctx.drawImage(grotto(), 0, 0);
    var fl = 0.65 + 0.35 * Math.sin(t * 6.3);
    pool(ctx, 78, 100, 56, 42, 3 + fl * 3, '#2f8a9a'); pool(ctx, 402, 100, 50, 38, 3 + fl * 3, '#1f6a8a');
    for (var w = 0; w < 6; w++) dith(ctx, '#1f7a8a', 0, 292 + w * 4, W, 4, 5 - w);
    shadow(ctx, 132, 250, 22, 5); shadow(ctx, 360, 254, 42, 7);
    var pf = TD.press > 0 ? 1 : Math.floor(t * 2) % 2;
    ctx.drawImage(stance(pf), 100 + (TD.press > 0 ? 8 : 0), 204);
    if (TD.blk > 0) spark(ctx, 142, 222, t, '#8ae0ea');
    if (TD.press > 0) slashArc(ctx, 146, 220, t, Math.abs(TD.m - 0.5) < 0.14);
    var pose = TD.done > 0 ? 1 : TD.done < 0 ? 0 : TD.tel > 0 ? 2 : Math.floor(t * 1.6) % 2;
    var bob = Math.round(Math.sin(t * 2.8));
    ctx.drawImage(elemental(pose), 318, 132 + bob, 96, 116);
    if (TD.tel > 0) {
      dith(ctx, '#7a1420', 312, 244, 112, 6, 4); rct(ctx, '#c0303a', 316, 243, 104, 1);
      if (Math.sin(t * 16) > 0) { px(ctx, '#ff3a3a', 368, 166); px(ctx, '#ff3a3a', 388, 166); }
      for (var rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, 2 + rr, W - 8, 1, 6 - rr);
      for (rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, H - 3 - rr, W - 8, 1, 6 - rr);
    }
    rct(ctx, '#140d0a', 92, 4, 296, 20); rct(ctx, '#241608', 93, 5, 294, 18); rct(ctx, '#c9a227', 93, 5, 294, 1);
    T(ctx, 'LORD BRINEWAKE - ELEMENTAL SKELETON LORD', 240, 9, 'gold', 'center', 'dark');
    T(ctx, 'YOU', 36, 34, 'gold', 'left', 'dark'); barFrame(ctx, 36, 44, 104, 10, 4, Math.max(0, TD.hp), ['#a4161a', '#e04a3a', '#ff9a8a'], '#2a1418');
    T(ctx, 'BRINEWAKE', 292, 34, 'gold', 'left', 'dark'); barFrame(ctx, 292, 44, 152, 10, 12, Math.max(0, TD.bhp), ['#0f5a66', '#3dd6a0', '#a8ffe0'], '#14262a');
    T(ctx, TD.msg, 240, 270, TD.tel > 0 ? 'red' : 'gold', 'center', 'dark');
    T(ctx, TD.done ? '[A] CONTINUE   [B] BACK' : '[A] STRIKE   [B] BLOCK', 240, 292, 'gold', 'center', 'dark');
    rct(ctx, '#140d0a', 96, 244, 288, 18); rct(ctx, '#3a2414', 98, 246, 284, 14); rct(ctx, '#241608', 100, 248, 280, 10);
    dith(ctx, '#5a3a1e', 102, 249, 276, 8, 3);
    rct(ctx, '#e8a84a', 100 + 280 * 0.36, 249, 280 * 0.28, 8); dith(ctx, '#ffe08a', 100 + 280 * 0.36, 250, 280 * 0.28, 5, 5);
    rct(ctx, '#c9a227', 100, 248, 280, 1); rct(ctx, '#8a6414', 100, 256, 280, 1);
    for (var tk = 0; tk <= 10; tk++) px(ctx, tk % 5 ? '#8a6414' : '#fff2b0', 100 + tk * 28, 258);
    var mx0 = 100 + Math.round(TD.m * 278);
    rct(ctx, '#140d0a', mx0 - 2, 242, 6, 22); rct(ctx, '#fffdf0', mx0 - 1, 244, 4, 18); rct(ctx, '#8ae0ea', mx0, 245, 2, 16); px(ctx, '#ffffff', mx0, 244);
    hot.push({ x: 0, y: 240, w: W, h: 34, fn: function () { TD.A(); } });
    hot.push({ x: 0, y: 278, w: 130, h: 36, fn: function () { TD.B(); } });
  }
  function drawTaleEnd(ctx, hot, t) {
    var def = TALL[TT.endTale || TT.tale] || TALL.compass;
    T(ctx, 'TALL TALE COMPLETE', 240, 36, 'brown', 'center', null);
    T(ctx, def.roman + '  -  ' + def.name, 240, 52, 'ink', 'center', null);
    rct(ctx, '#a8905e', 70, 64, 340, 1);
    U.wrapLines(def.reward, 44).forEach(function (w, i) { T(ctx, w, 240, 84 + i * 12, 'brown', 'center', null); });
    var txt = def.id === 'compass'
      ? '+3200 PERSONAL GOLD, +1200 HOARD, SOVEREIGN\'S ASTROLABE TRINKET, AND THE TITLE SOVEREIGN\'S HEIR.'
      : '+4200 PERSONAL GOLD, +1600 HOARD, THE FROSTBOUND CROWN FIGUREHEAD IN YOUR WARDROBE, AND THE TITLE FROSTBOUND SOVEREIGN.';
    U.wrapLines(txt, 44).forEach(function (w, i) { T(ctx, w, 240, 128 + i * 12, 'ink', 'center', null); });
    seal(ctx, 240, 206, true);
    U.btn(hot, ctx, 96, 266, 130, 18, 'BACK TO TALES', function () { TT.view = 'list'; TT.tale = null; TT.endTale = null; });
    U.btn(hot, ctx, 254, 266, 130, 18, 'CLOSE', function () { Extras.close(); });
  }
  TT.draw = function (ctx, g, hot) {
    var t = TT.t || 0;
    if (TT.view === 'duel') { drawTaleDuel(ctx, hot, t); return; }
    rct(ctx, '#0a0f18', 0, 0, W, H);
    U.bands(ctx, 0, H, ['#0a0f18', '#0c1420', '#0f1a2a', '#0c1420']);
    Art.panel(ctx, 40, 22, 400, 276, 'parch');
    if (TT.view === 'list') drawTaleList(ctx, hot, t);
    else if (TT.view === 'detail') drawTaleDetail(ctx, hot, t);
    else if (TT.view === 'riddle') drawTaleRiddle(ctx, hot, t);
    else if (TT.view === 'end') drawTaleEnd(ctx, hot, t);
    else drawTaleLabor(ctx, hot, t);
  };
  Extras.register('talltales', TT);

  function win() {
    var s = st(); if (s.won) return;
    s.won = 1; s.ch = 4;
    regItems();
    if (window.Cosmetics) {
      var c = Cosmetics.cos();
      if (c && c.owned) { c.owned.co_mcfly = 1; c.owned.ha_mcfly = 1; c.owned.hull_relic = 1; }
    }
    try { if (window.Town && Town.STORES) delete Town.STORES.ship; } catch (e) { }
    if (window.Crew) { Crew.addHoard && Crew.addHoard(5000); Crew.addPersonal && Crew.addPersonal(1500); if (Crew.save) Crew.save(); }
    Extras.save(); toast("MCFLY'S LEGACY CLAIMED! +5000 CREW HOARD", 'gold');
    setTimeout(function () { toast('TALL TALES UNLOCKED: K-11 WAR TABLE + LARINNA', 'teal'); }, 900);
  }
  /* register legacy items and the Golden Relic Sails livery so the wardrobe can equip them */
  function regItems() {
    var C = window.Cosmetics; if (!C || !C.ITEMS) return;
    if (!C.ITEMS._mcfly) {
      C.ITEMS._mcfly = 1;
      C.COAT.mcfly = { name: "MCFLY'S LEGACY COAT", coat: '#e8c13a', coat2: '#8a5a12', trim: '#fff2b0' };
      C.HAT.mcfly = { name: "MCFLY'S LEGACY HAT", hat: '#3a1f5a', hat2: '#1f0f33', trim: '#f9c74f' };
      C.ITEMS.push({ id: 'co_mcfly', cat: 'clothier', slot: 'coat', val: 'mcfly', name: "MCFLY'S LEGACY COAT", price: 0, legend: true, desc: 'THE GOLD HOARDER\'S OWN. STORY REWARD.' });
      C.ITEMS.push({ id: 'ha_mcfly', cat: 'clothier', slot: 'hat', val: 'mcfly', name: "MCFLY'S LEGACY HAT", price: 0, legend: true, desc: 'WORN BY MISTER MCFLY XXVI.' });
      var hasCrown = false; for (var ci = 0; ci < C.ITEMS.length; ci++) if (C.ITEMS[ci] && C.ITEMS[ci].id === 'fg_glacialcrown') hasCrown = true;
      if (!hasCrown) C.ITEMS.push({ id: 'fg_glacialcrown', cat: 'shipwright', slot: 'figurehead', val: 'glacialcrown', name: 'FROSTBOUND CROWN FIGUREHEAD', price: 0, legend: true, desc: 'THE CROWN OF THE GLACIAL ABYSS. TALL TALE II REWARD.' });
    }
    if (window.Art && Art.LIVERIES) {
      var idx = -1;
      for (var li = 0; li < Art.LIVERIES.length; li++) {
        if (Art.LIVERIES[li] && Art.LIVERIES[li].name === 'GOLDEN RELIC SAILS') { idx = li; break; }
      }
      if (idx < 0) {
        Art.LIVERIES.push({ name: 'GOLDEN RELIC SAILS', sail: '#f2c94c', shade: '#b8861a', edge: '#fff2b0', hull: '#5a3a1e', trim: '#f9c74f' });
        idx = Art.LIVERIES.length - 1;
      }
      var it = C.find ? C.find('hull_relic') : null;
      if (!it) {
        C.ITEMS.push({ id: 'hull_relic', cat: 'shipwright', slot: 'hull', val: String(idx), name: 'GOLDEN RELIC SAILS', price: 0, legend: true, desc: 'STORY REWARD. THE GOLD HOARDER\'S OWN SAILS.' });
      } else {
        it.val = String(idx);
      }
    }
  }
  setTimeout(regItems, 0);

  /* ================================================================ Captain's Log tab */
  function bakeScroll() {
    var c = cv(444, 252), g = c.getContext('2d');
    var P = ['#8a6f42', '#b89a62', '#e2c98f', '#f4e3b8', '#fff6d8'];
    rct(g, '#140d0a', 0, 0, 444, 252);
    rct(g, '#5a4426', 2, 2, 440, 248);
    rct(g, P[2], 4, 4, 436, 244);
    dith(g, P[1], 6, 6, 432, 240, 3); dith(g, P[3], 10, 10, 424, 232, 2);
    /* rolled ends */
    rct(g, P[0], 4, 4, 8, 244); rct(g, P[2], 6, 4, 3, 244); rct(g, '#140d0a', 11, 4, 1, 244);
    rct(g, P[0], 432, 4, 8, 244); rct(g, P[2], 435, 4, 3, 244); rct(g, '#140d0a', 432, 4, 1, 244);
    /* stains, fibre flecks and burnt edge */
    for (var i = 0; i < 40; i++) { px(g, P[1], 16 + (i * 53) % 400, 12 + (i * 37) % 224); if (i % 3 === 0) px(g, P[4], 18 + (i * 29) % 396, 14 + (i * 41) % 220); }
    dith(g, '#9a7a48', 14, 226, 60, 20, 3); dith(g, '#c9a96a', 372, 20, 50, 26, 3);
    return c;
  }
  function bakeKeyIcon(lit) {
    var c = cv(12, 12), g = c.getContext('2d');
    var G = lit ? ['#8a6414', '#e8c04a', '#fff2b0'] : ['#3a3a44', '#5a5a66', '#8a8a96'];
    ring(g, 3, 4, 3, 1, G[0]); ring(g, 3, 4, 2, 1, G[1]); px(g, G[2], 2, 3);
    rct(g, G[1], 5, 4, 6, 2); rct(g, G[0], 5, 5, 6, 1);
    px(g, G[1], 9, 6); px(g, G[2], 7, 6);
    if (lit) px(g, '#ffffff', 3, 2);
    return c;
  }
  function drawLog(ctx, g, hot) {
    var s = st(), ch = chapter();
    hot = hot || [];
    if (!A.scroll) { A.scroll = bakeScroll(); A.keyOn = bakeKeyIcon(1); A.keyOff = bakeKeyIcon(0); }
    ctx.drawImage(A.scroll, 18, 30);
    /* Captain Ramsey's painted GBA bust marks the log; tap him for a word on the hunt */
    if (window.Portraits && Portraits.drawRaster) {
      if (Portraits.drawRaster(ctx, 'ramsey', 38, 36, 34, 36)) hot.push({ x: 32, y: 30, w: 46, h: 48, fn: function () { if (Portraits.talkRamsey) Portraits.talkRamsey(); } });
    }
    T(ctx, 'THE MYSTERY OF MISTER MCFLY XXVI', 240, 42, 'ink', 'center', null);
    rct(ctx, '#a8905e', 40, 50, 400, 1);
    T(ctx, s.won ? 'CASE CLOSED' : 'CHAPTER ' + ch + ': ' + CH[ch], 240, 55, 'brown', 'center', null);
    /* three vault key fragments as baked icons */
    for (var ki = 0; ki < 3; ki++) ctx.drawImage(ki < frags() ? A.keyOn : A.keyOff, 392 + ki * 13, 62);
    var a = arc(), y = 76, tx = 54;
    function line(done, txt) { seal(ctx, 48, y + 3, !!done); T(ctx, txt, tx, y, done ? 'brown' : 'ink', 'left', null); y += 13; }
    T(ctx, 'CH.1 - THE LEFT-BEHIND SLOOP', 44, y, 'brown', 'left', 'dark'); seal(ctx, 34, y + 4, !!a.sloop); y += 14;
    tx = 54;
    line(a.bottle, 'READ MCFLY\'S BOTTLE ON GOLDEN SANDS'); line(a.sloop, 'BUY THE SLOOP FROM LARINNA'); line(a.maiden, 'SAIL FROM GOLDEN SANDS TO K-11'); line(a.crew, 'INSPECT THE OLD CREW\'S CHEST AT K-11');
    y += 4; T(ctx, 'CH.2 - THREE KEYS OF THE GOLD HOARDER', 44, y, 'brown', 'left', 'dark'); seal(ctx, 34, y + 4, frags() >= 3); y += 14;
    if (ch < 2) { T(ctx, 'FINISH CHAPTER 1 TO LEARN THE RIDDLES.', 54, y, 'ink', 'left', null); y += 13; }
    else KEYS.forEach(function (k) { line(s.frag[k], SITES[k].place + ' - ' + (s.frag[k] ? 'KEY FOUND' : 'FIND ' + SITES[k].cap)); if (!s.frag[k]) { U.wrapLines('"' + SITES[k].clue + '"', 62).forEach(function (l) { T(ctx, l, 62, y, 'brown', 'left', null); y += 10; }); } });
    y += 4; T(ctx, 'CH.3 - THE K-11 SPECTRAL GROTTO', 44, y, 'brown', 'left', 'dark'); seal(ctx, 34, y + 4, !!s.won); y += 14;
    line(s.hatch, 'FIT ' + frags() + '/3 FRAGMENTS TO THE HATCH BENEATH THE K-11 TAVERN'); line(s.won, 'DEFEAT THE CURSE-FORGED GOLD HOARDER');
    if (s.won) T(ctx, "REWARD CLAIMED: MCFLY'S LEGACY COAT, HAT, GOLDEN RELIC SAILS", 54, y + 4, 'brown', 'left', null);
    var ty = s.won ? y + 16 : y + 6;
    seal(ctx, 34, ty + 4, talesUnlocked());
    T(ctx, 'TALL TALES OF THE GLORIOUS SEA DOG', 44, ty, 'brown', 'left', 'dark');
    if (!talesUnlocked()) T(ctx, 'FINISH CHAPTER 4 TO UNLOCK THEM AT THE K-11 WAR TABLE OR LARINNA.', 54, ty + 12, 'ink', 'left', null);
    else TALE_ORDER.forEach(function (id, i) {
      var def = TALL[id], rec = taleRec(id);
      T(ctx, def.roman + ': ' + def.name + (rec.done ? ' - COMPLETE' : ' (' + Math.min(rec.leg, 3) + '/3 LEGS)'), 54, ty + 12 + i * 11, rec.done ? 'brown' : 'ink', 'left', null);
    });
  }
  /* ================================================================ phone layouts (Group D) ================================================================ */
  function mobSeal(ctx, x, y, lit) {
    disc(ctx, x, y, 11, '#140d0a'); disc(ctx, x, y, 9, '#5a0f1a'); disc(ctx, x, y, 8, lit ? '#a4161a' : '#7a1420');
    disc(ctx, x - 2, y - 2, 4, lit ? '#c0303a' : '#8a1a26');
    rct(ctx, '#3a0810', x - 4, y - 2, 8, 4); px(ctx, '#e8a0a0', x - 2, y); rct(ctx, '#3a0810', x - 2, y + 2, 5, 2);
  }
  function mobP(port, top, vw, vh) {
    return port ? { x: 8, y: top + 2, w: vw - 16, h: vh - 12 - (top + 2) } : { x: 8, y: top, w: vw - 16, h: vh - 8 - top };
  }
  function mobSanitize(s) {
    return String(s || '').replace(/PRESS \[B\] TO BLOCK/g, 'TAP BLOCK!').replace(/BLOCK WITH \[B\]/g, 'TAP BLOCK!')
      .replace(/\[A\] CLAIM/g, 'TAP STRIKE TO CLAIM').replace(/\[A\] RETRY/g, 'TAP STRIKE TO RETRY')
      .replace(/\[A\] CONTINUE/g, 'TAP STRIKE TO CONTINUE').replace(/\[A\]/g, '').replace(/\[B\]/g, '').replace(/\s{2,}/g, ' ').trim();
  }
  function mobBar(ctx, x, y, w, h, pips, on, onCol, offCol) {
    ctx.save(); ctx.translate(x, y); ctx.scale(2, 2);
    barFrame(ctx, 0, 0, Math.round(w / 2), Math.round(h / 2), pips, on, onCol, offCol);
    ctx.restore();
  }
  function mobRail(ctx, x, y, w, h, m) {
    var R = PhoneUI.R;
    R(ctx, '#140d0a', x - 3, y - 3, w + 6, h + 6); R(ctx, '#3a2414', x - 2, y - 2, w + 4, h + 4);
    R(ctx, '#241608', x, y, w, h); dith(ctx, '#5a3a1e', x + 2, y + 2, w - 4, h - 4, 3);
    var zw = Math.round(w * 0.28), zx = x + Math.round(w * 0.36);
    R(ctx, '#e8a84a', zx, y + 2, zw, h - 4); dith(ctx, '#ffe08a', zx, y + 3, zw, Math.max(2, Math.floor((h - 4) * 0.6)), 5);
    R(ctx, '#c9a227', x, y, w, 2); R(ctx, '#8a6414', x, y + h - 2, w, 2);
    for (var tk = 0; tk <= 10; tk++) R(ctx, tk % 5 ? '#8a6414' : '#fff2b0', x + 2 + Math.round(tk * (w - 4) / 10), y + h - 4, 2, 3);
    var mx = x + 2 + Math.round(m * (w - 8));
    R(ctx, '#140d0a', mx - 5, y - 5, 11, h + 10); R(ctx, '#fffdf0', mx - 3, y - 3, 7, h + 6); R(ctx, '#8ae0ea', mx - 1, y - 2, 3, h + 4);
  }
  function mobCave(ctx, vw, vh, port, t) {
    var R = PhoneUI.R;
    R(ctx, '#0a0e12', 0, 0, vw, vh);
    for (var y = 0; y < vh; y += 16) { dith(ctx, '#141c22', 0, y, vw, 8, 4); dith(ctx, '#07090c', 0, y + 8, vw, 8, 5); }
    var floorY = port ? 706 : 196;
    R(ctx, '#1a1510', 0, floorY, vw, vh - floorY);
    for (var fy = floorY; fy < vh; fy += 14) {
      R(ctx, fy % 28 === floorY % 28 ? '#241c14' : '#1e1710', 0, fy, vw, 13);
      dith(ctx, '#2e2419', 0, fy + 1, vw, 10, 3); R(ctx, '#0a0706', 0, fy + 13, vw, 1);
      for (var fx = ((fy * 7) % 37); fx < vw; fx += 46) R(ctx, '#0a0706', fx, fy, 1, 13);
    }
    for (var sx = 0; sx < vw; sx += 34) {
      var hh = 10 + ((sx * 13) % 26);
      R(ctx, '#0b1014', sx, 0, 22, hh); R(ctx, '#0f151a', sx + 4, 0, 10, Math.max(2, hh - 5));
    }
    var fl = 0.65 + 0.35 * Math.sin(t * 6.3);
    [[Math.round(vw * 0.08), port ? 400 : 138], [Math.round(vw * 0.92), port ? 400 : 138]].forEach(function (p, i) {
      pool(ctx, p[0], p[1], port ? 74 : 56, port ? 64 : 46, 3 + fl * 3, i ? '#b86620' : '#c97a2a');
      R(ctx, '#2b2118', p[0] - 4, p[1] + 6, 8, 22); R(ctx, '#4a3020', p[0] - 2, p[1] + 8, 4, 18);
      R(ctx, '#ff9e00', p[0] - 4, p[1] - 10, 8, 12); R(ctx, '#ffd166', p[0] - 2, p[1] - 8, 4, 8); R(ctx, '#fff6d8', p[0] - 1, p[1] - 4, 2, 4);
      R(ctx, '#14100d', p[0] - 6, p[1] - 12, 12, 3);
    });
    dith(ctx, '#05070a', 0, 0, vw, 18, 6); dith(ctx, '#05070a', 0, vh - 18, vw, 18, 6);
  }
  function mobDuelDraw(ctx, hot, O) {
    var Vp = PhoneUI.V(), port = Vp.port, vw = Vp.vw, vh = Vp.vh, t = Date.now() / 1000, R = PhoneUI.R;
    hot = hot || [];
    mobCave(ctx, vw, vh, port, t);
    if (port) {
      Art.panel(ctx, 8, 8, vw - 16, 68, 'hud'); R(ctx, '#d4a84f', 9, 9, vw - 18, 1);
      Art.text(ctx, O.title, 22, 19, { color: 'brass', scale: 2, shadow: 'dark' });
      Art.text(ctx, O.sub, 22, 46, { color: 'steel', scale: 2, shadow: 'dark' });
      PhoneUI.btn(ctx, 'LEAVE', vw - 8 - 104, 12, 104, 60, { fn: O.onLeave, hot: hot });
    } else {
      PhoneUI.header(ctx, O.title, O.sub);
    }
    var hy = port ? 100 : 40;
    Art.text(ctx, 'YOU', 22, hy, { color: 'brass', scale: 2, shadow: 'dark' });
    if (port) mobBar(ctx, 22, hy + 24, 204, 16, O.youPips || 4, Math.max(0, O.hp), ['#a4161a', '#e04a3a', '#ff9a8a'], '#2a1418');
    else mobBar(ctx, 64, hy, 140, 14, O.youPips || 4, Math.max(0, O.hp), ['#a4161a', '#e04a3a', '#ff9a8a'], '#2a1418');
    var lw = Art.textWidth(O.foeLabel, 2);
    Art.text(ctx, O.foeLabel, vw - 22, hy, { color: 'brass', align: 'right', scale: 2, shadow: 'dark' });
    if (port) mobBar(ctx, vw - 22 - 240, hy + 24, 240, 16, O.foePips, Math.max(0, O.foe), O.foeCols, O.foeOff);
    else mobBar(ctx, vw - 22 - lw - 10 - 200, hy, 200, 14, O.foePips, Math.max(0, O.foe), O.foeCols, O.foeOff);
    var baseY = port ? 706 : 196;
    var hcx = port ? 132 : 150, fcx = port ? 340 : 520, hs = port ? 4 : 2;
    shadow(ctx, hcx, baseY + 4, port ? 34 : 22, port ? 9 : 5);
    shadow(ctx, fcx, baseY + 5, port ? 54 : 34, port ? 12 : 6);
    var pShift = O.press > 0 ? (port ? 10 : 6) : 0;
    ctx.drawImage(stance(O.press > 0 ? 1 : Math.floor(t * 2) % 2), hcx - 18 * hs + pShift, baseY - 48 * hs);
    var hsx = hcx - 18 * hs + pShift + 36 * hs - 10, hsy = baseY - 28 * hs;
    if (O.blk > 0) { ctx.save(); ctx.translate(hsx, hsy); ctx.scale(2, 2); spark(ctx, 0, 0, t, '#8ae0ea'); ctx.restore(); }
    if (O.press > 0) { ctx.save(); ctx.translate(hsx, hsy); ctx.scale(2, 2); slashArc(ctx, 4, 4, t, Math.abs(O.m - 0.5) < 0.14); ctx.restore(); }
    O.drawFoe(ctx, fcx, baseY, port ? 4 : 2, t);
    if (O.tel > 0) {
      dith(ctx, '#7a1420', fcx - (port ? 82 : 52), baseY - 10, port ? 164 : 104, 10, 4);
      R(ctx, '#c0303a', fcx - (port ? 76 : 48), baseY - 12, port ? 152 : 96, 2);
      var ty0 = port ? 84 : 44;
      for (var rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, (port ? 80 : 44) + 2 + rr, vw - 8, 2, 6 - rr);
      for (rr = 0; rr < 4; rr++) dith(ctx, '#ff2a2a', 4, vh - 4 - rr * 2, vw - 8, 2, 6 - rr);
    }
    if (O.done > 0) { ctx.save(); ctx.translate(fcx, baseY - (port ? 96 : 56)); ctx.scale(2, 2); spark(ctx, 0, 0, t, '#ffd166'); ctx.restore(); }
    var msg = mobSanitize(O.msg);
    if (port) {
      mobRail(ctx, 52, 844, 376, 24, O.m);
      Art.panel(ctx, 8, 884, vw - 16, 56, 'hud');
      var lines = PhoneUI.wrap(msg, 36).slice(0, 2);
      for (var i = 0; i < lines.length; i++) Art.text(ctx, lines[i], vw / 2, 894 + i * 18, { color: O.tel > 0 ? 'red' : 'gold', align: 'center', scale: 2, shadow: 'dark' });
      var by = vh - 12 - 76;
      PhoneUI.btn(ctx, O.done ? O.aDone : 'STRIKE', 8, by, 280, 76, { primary: true, fn: O.onA, hot: hot });
      PhoneUI.btn(ctx, 'BLOCK', 296, by, vw - 8 - 296, 76, { fn: O.onB, hot: hot, disabled: !!O.done });
    } else {
      mobRail(ctx, Math.round((vw - 360) / 2), 206, 360, 20, O.m);
      Art.panel(ctx, 8, 234, vw - 16, 34, 'hud');
      Art.text(ctx, fitTextSafe(msg, vw - 40, 2), vw / 2, 244, { color: O.tel > 0 ? 'red' : 'gold', align: 'center', scale: 2, shadow: 'dark' });
      PhoneUI.btn(ctx, O.done ? O.aDone : 'STRIKE', 8, 274, 280, 40, { primary: true, fn: O.onA, hot: hot });
      PhoneUI.btn(ctx, 'BLOCK', 296, 274, 190, 40, { fn: O.onB, hot: hot });
      PhoneUI.btn(ctx, 'LEAVE', 494, 274, vw - 8 - 494, 40, { fn: O.onLeave, hot: hot });
    }
    R(ctx, '#14100d', 0, 0, vw, 3); R(ctx, '#14100d', 0, vh - 3, vw, 3); R(ctx, '#14100d', 0, 0, 3, vh); R(ctx, '#14100d', vw - 3, 0, 3, vh);
    return hot;
  }
  PZ.mobileDraw = function (ctx, g, hot) {
    var Vp = PhoneUI.V(), port = Vp.port, vw = Vp.vw, vh = Vp.vh, S = SITES[PZ.k], t = Date.now() / 1000;
    hot = hot || [];
    PhoneUI.bg(ctx, 'sea');
    var top = PhoneUI.header(ctx, S.cap + ' GUARDS THE CHEST', S.place);
    var P = mobP(port, top, vw, vh);
    Art.panel(ctx, P.x, P.y, P.w, P.h, 'parch');
    var kx, ky, kf, kw, kh, tx, ty, mc, ans = [], wy, ay0, aw, ah;
    if (port) {
      kx = P.x + 18; ky = P.y + 16; kw = 116; kh = 152;
      tx = kx + kw + 16; ty = P.y + 18; mc = Math.floor((P.x + P.w - 24 - tx) / 12);
      wy = P.y + P.h - 16 - 58; aw = P.w - 32; ah = 58; ay0 = wy - 14 - (3 * ah + 16);
      /* centre the keeper block between the header and the answer rows */
      var qN = PhoneUI.wrap(S.q, mc).length, qH = qN * 19, blkH = Math.max(kh, qH), topA = P.y + 8, botA = ay0 - 46 - 10;
      ky = topA + Math.max(0, Math.floor((botA - topA - blkH) / 2));
      ty = ky + Math.max(0, Math.round((kh - qH) / 2));
    } else {
      kx = P.x + 16; ky = P.y + 10; kw = 92; kh = 112;
      tx = kx + kw + 14; ty = P.y + 12; mc = Math.floor((P.w - (tx - P.x) - 18) / 12);
      wy = P.y + P.h - 12 - 40; aw = Math.floor((P.w - 32 - 16) / 3); ah = 44; ay0 = wy - 8 - ah;
    }
    rct(ctx, '#140d0a', kx - 2, ky - 2, kw + 4, kh + 4); rct(ctx, '#2a2136', kx, ky, kw, kh);
    dith(ctx, '#332a44', kx + 2, ky + 2, kw - 4, kh - 4, 4); dith(ctx, '#46365c', kx + 4, ky + 4, kw - 8, 26, 2);
    ctx.drawImage(skelCap(PZ.k)[Math.floor(t * 3) % 3], kx + Math.round((kw - 64) / 2), ky + 12, 64, 80);
    pool(ctx, kx + Math.round(kw / 2), ky + kh - 18, 30, 14, 4, '#0f3a34');
    var qy = PhoneUI.lines(ctx, S.q, tx, ty, mc, { color: 'ink', lh: 19, shadow: null });
    var msg = PZ.msg || 'ANSWER TRUE OR THE CURSE TAKES ITS TOLL';
    if (port) {
      var ml = PhoneUI.wrap(msg, 34);
      for (var i = 0; i < Math.min(2, ml.length); i++) Art.text(ctx, ml[i], P.x + P.w / 2, ay0 - 46 + i * 18, { color: PZ.msg ? 'red' : 'brown', align: 'center', scale: 2, shadow: null });
      for (var a = 0; a < 3; a++) (function (a) {
        var yy = ay0 + a * (ah + 8), on = PZ.sel === a;
        plaque(ctx, P.x + 16, yy, aw, ah, on);
        Art.text(ctx, fitTextSafe(S.a[a], aw - 28, 2), P.x + P.w / 2, yy + 21, { color: on ? 'ink' : 'gold', align: 'center', scale: 2, shadow: on ? null : 'dark' });
        hot.push({ x: P.x + 16, y: yy, w: aw, h: ah, fn: function () { PZ.sel = a; PZ.pick(a); } });
      })(a);
    } else {
      for (var a2 = 0; a2 < 3; a2++) (function (a) {
        var xx = P.x + 16 + a * (aw + 8), on = PZ.sel === a;
        plaque(ctx, xx, ay0, aw, ah, on);
        Art.text(ctx, fitTextSafe(S.a[a], aw - 24, 2), xx + Math.round(aw / 2), ay0 + 15, { color: on ? 'ink' : 'gold', align: 'center', scale: 2, shadow: on ? null : 'dark' });
        hot.push({ x: xx, y: ay0, w: aw, h: ah, fn: function () { PZ.sel = a; PZ.pick(a); } });
      })(a2);
      Art.text(ctx, fitTextSafe(msg, P.w - (tx - P.x) - 24, 2), tx, qy + 14, { color: PZ.msg ? 'red' : 'brown', scale: 2, shadow: null });
    }
    PhoneUI.btn(ctx, 'WALK AWAY', port ? P.x + 16 : P.x + 16, wy, port ? aw : P.w - 32, port ? 58 : 40, { fn: function () { Extras.close(); }, hot: hot });
    return hot;
  };
  function mobCheck(ctx, x, y, done) {
    rct(ctx, '#140d0a', x - 2, y - 2, 16, 16); rct(ctx, done ? '#c9a227' : '#2a2118', x, y, 12, 12);
    if (done) { rct(ctx, '#fff6d8', x + 2, y + 5, 3, 3); rct(ctx, '#fff6d8', x + 5, y + 2, 4, 3); }
  }
  function drawLogMobile(ctx, g, x, y, w, bottom, M) {
    var hs = [], port = !!(window.Viewport && Viewport.portrait);
    var s = st(), ch = chapter(), a = arc();
    var pagerH = port ? 58 : 42, contentBottom = bottom - pagerH - 8, cpl = Math.floor((w - 34) / 12);
    var blocks = [];
    function head(t) { blocks.push({ k: 'head', t: t }); }
    function item(t, done) { blocks.push({ k: 'item', t: t, done: !!done }); }
    function note(t, col) { blocks.push({ k: 'note', t: t, col: col || 'steel' }); }
    head('THE MYSTERY OF MISTER MCFLY XXVI');
    note(s.won ? 'CASE CLOSED' : 'CHAPTER ' + ch + ': ' + CH[ch], 'brass');
    note('VAULT KEY FRAGMENTS ' + frags() + '/3   TALL TALES ' + (talesUnlocked() ? 'UNLOCKED' : 'SEALED'), 'steel');
    head('CH.1 - THE LEFT-BEHIND SLOOP');
    item("READ MCFLY'S BOTTLE ON GOLDEN SANDS", a.bottle);
    item('BUY THE SLOOP FROM LARINNA', a.sloop);
    item('SAIL FROM GOLDEN SANDS TO K-11', a.maiden);
    item("INSPECT THE OLD CREW'S CHEST AT K-11", a.crew);
    head('CH.2 - THREE KEYS OF THE GOLD HOARDER');
    if (ch < 2) note('FINISH CHAPTER 1 TO LEARN THE RIDDLES.', 'bone');
    else KEYS.forEach(function (k) {
      item(SITES[k].place + ' - ' + (s.frag[k] ? 'KEY FOUND' : 'FIND ' + SITES[k].cap), s.frag[k]);
      if (!s.frag[k]) note('"' + SITES[k].clue + '"', 'steel');
    });
    head('CH.3 - THE K-11 SPECTRAL GROTTO');
    item('FIT ' + frags() + '/3 FRAGMENTS TO THE HATCH BENEATH THE K-11 TAVERN', s.hatch);
    item('DEFEAT THE CURSE-FORGED GOLD HOARDER', s.won);
    if (s.won) note("REWARD CLAIMED: MCFLY'S LEGACY COAT, HAT, GOLDEN RELIC SAILS", 'brass');
    head('TALL TALES OF THE GLORIOUS SEA DOG');
    if (!talesUnlocked()) note('FINISH CHAPTER 4 TO UNLOCK THEM AT THE K-11 WAR TABLE OR LARINNA.', 'bone');
    else TALE_ORDER.forEach(function (id) {
      var def = TALL[id], rec = taleRec(id);
      item(def.roman + ': ' + def.name + (rec.done ? ' - COMPLETE' : ' (' + Math.min(rec.leg, 3) + '/3 LEGS)'), rec.done);
    });
    var pages = [], cur = [], hsum = 0, avail = contentBottom - y - 6;
    blocks.forEach(function (b) {
      var lines, bh;
      if (b.k === 'head') { lines = PhoneUI.wrap(b.t, cpl); bh = lines.length * 18 + 12; }
      else if (b.k === 'item') { lines = PhoneUI.wrap(b.t, cpl); bh = lines.length * 18 + 8; }
      else { lines = PhoneUI.wrap(b.t, cpl); bh = lines.length * 16 + 8; }
      var gap = cur.length ? 6 : 0;
      if (cur.length && hsum + gap + bh > avail) { pages.push(cur); cur = []; hsum = 0; gap = 0; }
      cur.push({ b: b, lines: lines, h: bh, gap: gap }); hsum += gap + bh;
    });
    if (cur.length) pages.push(cur);
    if (!pages.length) pages.push([]);
    var pg = Math.max(0, Math.min(pages.length - 1, M.scroll | 0));
    M.scroll = pg;
    var cy = y + 4;
    pages[pg].forEach(function (it) {
      cy += it.gap;
      if (it.b.k === 'head') {
        Art.panel(ctx, x, cy, w, it.h, 'hud');
        PhoneUI.lines(ctx, it.b.t, x + 12, cy + 7, cpl, { color: 'brass', lh: 18 });
      } else if (it.b.k === 'item') {
        mobCheck(ctx, x + 8, cy + 4, it.b.done);
        PhoneUI.lines(ctx, it.b.t, x + 30, cy + 2, cpl, { color: it.b.done ? 'bone' : 'steel', lh: 18 });
      } else {
        PhoneUI.lines(ctx, it.b.t, x + 12, cy + 2, cpl, { color: it.b.col || 'steel', lh: 16 });
      }
      cy += it.h;
    });
    var py = bottom - pagerH;
    if (pages.length > 1) {
      var bw = Math.floor((w - 24) / 4);
      PhoneUI.btn(ctx, 'PREV', x, py, bw, pagerH, { hot: hs, disabled: pg <= 0, fn: function () { M.scroll = Math.max(0, pg - 1); U.sfx('ui'); } });
      Art.panel(ctx, x + bw + 8, py, w - 2 * bw - 16, pagerH, 'hud');
      Art.text(ctx, 'PAGE ' + (pg + 1) + '/' + pages.length, x + w / 2, py + Math.round((pagerH - 14) / 2), { color: 'steel', align: 'center', scale: 2, shadow: 'dark' });
      PhoneUI.btn(ctx, 'NEXT', x + w - bw, py, bw, pagerH, { hot: hs, disabled: pg >= pages.length - 1, fn: function () { M.scroll = Math.min(pages.length - 1, pg + 1); U.sfx('ui'); } });
    }
    return hs;
  }
  function fitTextSafe(s, maxPx, sc) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, maxPx, sc) : s; }
  function ttMobRiddle(ctx, hot, P, port, vw) {
    var leg = taleLeg(TT.tale); if (!leg) { TT.view = 'detail'; return; }
    var msg = TT.msg || 'CHOOSE TRUE OR FEEL THE OLD RIME BITE', bh = port ? 58 : 44, ah = port ? 58 : 44;
    if (port) {
      var cpl = Math.floor((P.w - 40) / 12), wy = P.y + P.h - 16 - bh, ay0 = wy - 14 - (3 * ah + 16), pre = [];
      PhoneUI.wrap(leg.place, cpl).slice(0, 2).forEach(function (w) { pre.push({ t: w, col: 'ink', h: 20 }); });
      pre.push({ gap: 8 });
      leg.verse.forEach(function (ln) { PhoneUI.wrap(ln, cpl).forEach(function (w) { pre.push({ t: w, col: 'brown', h: 19 }); }); });
      pre.push({ gap: 8 });
      PhoneUI.wrap(leg.q, cpl).forEach(function (w) { pre.push({ t: w, col: 'ink', h: 19 }); });
      var th = 0; pre.forEach(function (it) { th += it.gap || it.h; });
      var y = P.y + 10 + Math.max(0, Math.floor((ay0 - 52 - (P.y + 10) - th) / 2));
      pre.forEach(function (it) {
        if (it.gap) { y += it.gap; return; }
        Art.text(ctx, it.t, P.x + P.w / 2, y, { color: it.col, align: 'center', scale: 2, shadow: null }); y += it.h;
      });
      for (var m = 0; m < Math.min(2, PhoneUI.wrap(msg, 34).length); m++) Art.text(ctx, PhoneUI.wrap(msg, 34)[m], P.x + P.w / 2, ay0 - 46 + m * 18, { color: TT.msg ? 'red' : 'brown', align: 'center', scale: 2, shadow: null });
      for (var a = 0; a < 3; a++) (function (a) {
        var yy = ay0 + a * (ah + 8), on = (TT.sel | 0) === a, aw = P.w - 32;
        plaque(ctx, P.x + 16, yy, aw, ah, on);
        Art.text(ctx, fitTextSafe(leg.a[a], aw - 28, 2), P.x + P.w / 2, yy + 21, { color: on ? 'ink' : 'gold', align: 'center', scale: 2, shadow: on ? null : 'dark' });
        hot.push({ x: P.x + 16, y: yy, w: aw, h: ah, fn: function () { TT.sel = a; TT.pick(a); } });
      })(a);
      PhoneUI.btn(ctx, 'WALK AWAY', P.x + 16, wy, P.w - 32, bh, { fn: function () { TT.view = 'detail'; TT.msg = ''; }, hot: hot });
    } else {
      var lx = P.x + 16, rw = P.w - 32, ax = P.x + Math.floor(P.w * 0.585), aw2 = P.x + P.w - 14 - ax, lc = Math.floor((ax - 16 - lx) / 12), y2 = P.y + 12;
      Art.text(ctx, fitTextSafe(leg.place, ax - 16 - lx, 2), lx, y2, { color: 'ink', scale: 2, shadow: null }); y2 += 24;
      leg.verse.forEach(function (ln) { PhoneUI.wrap(ln, lc).forEach(function (w) { Art.text(ctx, w, lx, y2, { color: 'brown', scale: 2, shadow: null }); y2 += 18; }); });
      y2 += 6;
      PhoneUI.wrap(leg.q, lc).forEach(function (w) { Art.text(ctx, w, lx, y2, { color: 'ink', scale: 2, shadow: null }); y2 += 18; });
      var a0 = P.y + 12;
      for (var b = 0; b < 3; b++) (function (b) {
        var yy = a0 + b * (ah + 6), on = (TT.sel | 0) === b;
        plaque(ctx, ax, yy, aw2, ah, on);
        Art.text(ctx, fitTextSafe(leg.a[b], aw2 - 22, 2), ax + Math.round(aw2 / 2), yy + 15, { color: on ? 'ink' : 'gold', align: 'center', scale: 2, shadow: on ? null : 'dark' });
        hot.push({ x: ax, y: yy, w: aw2, h: ah, fn: function () { TT.sel = b; TT.pick(b); } });
      })(b);
      PhoneUI.lines(ctx, msg, ax, a0 + 156, Math.floor(aw2 / 12), { color: TT.msg ? 'red' : 'brown', lh: 16, shadow: null, max: 2 });
      PhoneUI.btn(ctx, 'WALK AWAY', ax, P.y + P.h - 12 - 40, aw2, 40, { fn: function () { TT.view = 'detail'; TT.msg = ''; }, hot: hot });
    }
  }
  function ttMobLabor(ctx, hot, P, port, vw) {
    var leg = taleLeg(TT.tale); if (!leg) { TT.view = 'detail'; return; }
    var rec = taleRec(TT.tale), need = leg.hits || 1, cx = P.x + P.w / 2;
    var msg = TT.msg || (leg.type === 'lantern' ? 'RAISE THE LANTERN. LIGHT THE CARVING.' : 'STRIKE THE SPOT TO DIG IT FREE.');
    var art = laborArt(leg.type === 'lantern' ? 'lantern' : 'dig');
    var btnH = port ? 58 : 42, by = P.y + P.h - (port ? 16 : 10) - btnH;
    if (port) {
      var cpl = Math.floor((P.w - 48) / 12), vcount = 0, msgL = PhoneUI.wrap(msg, 34);
      leg.verse.forEach(function (ln) { vcount += PhoneUI.wrap(ln, cpl).length; });
      var bH = 26 + vcount * 19 + leg.verse.length * 4 + 10 + 158 + 34 + Math.min(2, msgL.length) * 18;
      var y = P.y + 14 + Math.max(0, Math.floor((by - 8 - (P.y + 14) - bH) / 2));
      Art.text(ctx, fitTextSafe(leg.place, P.w - 40, 2), cx, y, { color: 'ink', align: 'center', scale: 2, shadow: null }); y += 26;
      leg.verse.forEach(function (ln) { PhoneUI.wrap(ln, cpl).forEach(function (w) { Art.text(ctx, w, cx, y, { color: 'brown', align: 'center', scale: 2, shadow: null }); y += 19; }); y += 4; });
      y += 10;
      ctx.drawImage(art, cx - 112, y, 224, 144); y += 158;
      var pw = 34, pg2 = 8, tw = need * pw + (need - 1) * pg2, px0 = cx - Math.round(tw / 2);
      for (var p = 0; p < need; p++) { PhoneUI.R(ctx, '#140d0a', px0 + p * (pw + pg2) - 2, y - 2, pw + 4, 22); PhoneUI.R(ctx, p < (rec.hit | 0) ? '#f9c74f' : '#3a2414', px0 + p * (pw + pg2), y, pw, 18); }
      y += 34;
      for (var ml = 0; ml < Math.min(2, msgL.length); ml++) Art.text(ctx, msgL[ml], cx, y + ml * 18, { color: 'brown', align: 'center', scale: 2, shadow: null });
      PhoneUI.btn(ctx, 'LEAVE', P.x + 16, by, 110, btnH, { fn: function () { TT.view = 'detail'; TT.msg = ''; }, hot: hot });
      PhoneUI.btn(ctx, leg.action, P.x + 136, by, P.w - 32 - 120, btnH, { primary: true, fn: function () { TT.laborAction(); }, hot: hot });
    } else {
      var lc2 = Math.floor((P.w - 250 - 36) / 12), y2 = P.y + 12;
      Art.text(ctx, fitTextSafe(leg.place, P.w - 280, 2), P.x + 16, y2, { color: 'ink', scale: 2, shadow: null }); y2 += 24;
      leg.verse.forEach(function (ln) { PhoneUI.wrap(ln, lc2).forEach(function (w) { Art.text(ctx, w, P.x + 16, y2, { color: 'brown', scale: 2, shadow: null }); y2 += 18; }); });
      y2 += 6;
      PhoneUI.lines(ctx, msg, P.x + 16, y2, lc2, { color: 'brown', lh: 16, shadow: null, max: 2 });
      var ax = P.x + P.w - 14 - 224, ay = P.y + 10;
      ctx.drawImage(art, ax, ay, 224, 144);
      var pw2 = 40, tw2 = need * pw2 + (need - 1) * 8, px1 = ax + Math.round((224 - tw2) / 2);
      for (var p2 = 0; p2 < need; p2++) { PhoneUI.R(ctx, '#140d0a', px1 + p2 * (pw2 + 8) - 2, ay + 152, pw2 + 4, 20); PhoneUI.R(ctx, p2 < (rec.hit | 0) ? '#f9c74f' : '#3a2414', px1 + p2 * (pw2 + 8), ay + 154, pw2, 16); }
      PhoneUI.btn(ctx, 'LEAVE', P.x + 16, by, 140, btnH, { fn: function () { TT.view = 'detail'; TT.msg = ''; }, hot: hot });
      PhoneUI.btn(ctx, leg.action, P.x + 166, by, P.w - 32 - 150, btnH, { primary: true, fn: function () { TT.laborAction(); }, hot: hot });
    }
  }
  TT.mobileDraw = function (ctx, g, hot) {
    hot = hot || [];
    if (TT.view === 'duel') { TD.mobileDraw(ctx, hot); return hot; }
    var Vp = PhoneUI.V(), port = Vp.port, vw = Vp.vw, vh = Vp.vh, R = PhoneUI.R;
    PhoneUI.bg(ctx, 'sea');
    var def = TT.tale ? TALL[TT.tale] : null, title, sub;
    if (TT.view === 'list') { title = 'TALL TALES'; sub = 'THE GLORIOUS SEA DOG'; }
    else if (TT.view === 'end') { title = 'TALL TALE COMPLETE'; sub = def ? def.roman : ''; }
    else { title = def ? def.roman : 'TALL TALES'; sub = def ? def.name : ''; }
    var top = PhoneUI.header(ctx, title, sub);
    if (TT.view === 'list' && !port && talesUnlocked()) {
      Art.panel(ctx, 8, 3, vw - 16, 36, 'hud'); R(ctx, '#d4a84f', 9, 4, vw - 18, 1);
      Art.text(ctx, fitTextSafe('TALL TALES OF THE GLORIOUS SEA DOG', vw - 18 - 16 - 114, 2), 18, 14, { color: 'brass', scale: 2, shadow: 'dark' });
      PhoneUI.btn(ctx, 'CLOSE', vw - 8 - 114, 2, 114, 38, { fn: function () { Extras.close(); }, hot: hot });
      top = 43;
    }
    var P = mobP(port, top, vw, vh);
    Art.panel(ctx, P.x, P.y, P.w, P.h, 'parch');
    if (TT.view === 'list') ttMobList(ctx, hot, P, port, vw);
    else if (TT.view === 'detail') ttMobDetail(ctx, hot, P, port, vw);
    else if (TT.view === 'riddle') ttMobRiddle(ctx, hot, P, port, vw);
    else if (TT.view === 'end') ttMobEnd(ctx, hot, P, port, vw);
    else ttMobLabor(ctx, hot, P, port, vw);
    return hot;
  };
  function taleLegLabel(leg) {
    return leg.type === 'riddle' ? 'SOLVE THE RIDDLE' : leg.type === 'dig' ? leg.action : leg.type === 'lantern' ? leg.action : 'ENTER THE SEA-CAVERN DUEL';
  }
  function laborArt(type) {
    var key = 'lab' + type; if (A[key]) return A[key];
    var c = cv(112, 72), g = c.getContext('2d'), px0 = 56, py0 = 46;
    rct(g, '#140d0a', 0, 0, 112, 72);
    if (type === 'lantern') {
      rct(g, '#1f4a5a', 2, 2, 108, 68); dith(g, '#bfe3f0', 6, 6, 100, 60, 4);
      for (var i = 0; i < 7; i++) rct(g, '#e8f8ff', px0 - 38 + i * 11, py0 - 28 + (i & 1) * 9, 3, 12);
      rct(g, '#14100c', px0 - 5, py0 - 12, 10, 14); rct(g, '#c9a227', px0 - 4, py0 - 11, 8, 12); px(g, '#fff2b0', px0, py0 - 6);
    } else {
      rct(g, '#2a2130', 2, 2, 108, 68); dith(g, '#5a4a3a', 6, 6, 100, 12, 4);
      for (var j = 0; j < 6; j++) rct(g, j & 1 ? '#c9a227' : '#8a5a30', px0 - 44 + j * 15, py0 - 24 + (j % 3) * 10, 12, 6);
      rct(g, '#14100c', px0 - 12, py0 - 42, 4, 36); rct(g, '#b07a46', px0 - 11, py0 - 42, 2, 36);
      rct(g, '#9aa7b2', px0 + 6, py0 - 38, 12, 8); rct(g, '#efe3c6', px0 + 8, py0 - 36, 8, 4);
    }
    A[key] = c; return c;
  }
  function ttMobList(ctx, hot, P, port, vw) {
    var unlocked = talesUnlocked(), ah = 58;
    if (!unlocked) {
      Art.text(ctx, 'THE TALL TALE LEDGER IS SEALED.', P.x + 24, P.y + 44, { color: 'ink', scale: 2, shadow: null });
      PhoneUI.lines(ctx, 'FINISH CHAPTER 4 - THE LEGACY CLAIMED - AT K-11. THEN RETURN TO THE WAR TABLE OR ASK LARINNA.', P.x + 24, P.y + 80, Math.floor((P.w - 48) / 12), { color: 'brown', lh: 20, shadow: null });
      PhoneUI.btn(ctx, 'CLOSE', P.x + 16, P.y + P.h - 16 - ah, P.w - 32, ah, { fn: function () { Extras.close(); }, hot: hot });
      return;
    }
    var closeY = P.y + P.h - 16 - ah;
    if (port) {
      var cpl = Math.floor((P.w - 56) / 12), cards = [], total = 0;
      TALE_ORDER.forEach(function (id) {
        var def = TALL[id], rec = taleRec(id), nm = PhoneUI.wrap(def.roman + ' - ' + def.name, cpl), bl = PhoneUI.wrap(def.blurb, cpl).slice(0, 5);
        var h = 16 + nm.length * 20 + 8 + bl.length * 18 + 12 + 20 + 10;
        cards.push({ def: def, rec: rec, nm: nm, bl: bl, h: h }); total += h;
      });
      var gap = 16, y = P.y + Math.max(14, Math.round((closeY - P.y - total - gap) / 2));
      cards.forEach(function (c, idx) {
        var done = !!c.rec.done, x = P.x + 16, w = P.w - 32;
        Art.panel(ctx, x, y, w, c.h, done ? 'dark' : 'wood');
        var ty = y + 12;
        for (var i = 0; i < c.nm.length; i++) { Art.text(ctx, c.nm[i], x + 14, ty, { color: done ? 'green' : 'gold', scale: 2, shadow: 'dark' }); ty += 20; }
        ty += 6;
        for (var k = 0; k < c.bl.length; k++) { Art.text(ctx, c.bl[k], x + 14, ty, { color: done ? 'bone' : 'gold', scale: 2, shadow: 'dark' }); ty += 18; }
        var legsTxt = done ? 'COMPLETE - REWARD CLAIMED' : 'LEG ' + Math.min(c.rec.leg + 1, 3) + ' OF 3: ' + c.def.legs[Math.min(c.rec.leg, 2)].place;
        Art.text(ctx, fitTextSafe(legsTxt, w - 28, 2), x + 14, y + c.h - 28, { color: done ? 'green' : 'steel', scale: 2, shadow: 'dark' });
        (function (id) { hot.push({ x: x, y: y, w: w, h: c.h, fn: function () { TT.tale = id; TT.view = 'detail'; TT.msg = ''; U.sfx('ui'); } }); })(c.def.id);
        y += c.h + gap;
      });
      PhoneUI.btn(ctx, 'CLOSE', P.x + 16, closeY, P.w - 32, ah, { fn: function () { Extras.close(); }, hot: hot });
    } else {
      var cw = P.w - 24, ccpl = Math.floor((cw - 28) / 12), y0 = P.y + 10;
      TALE_ORDER.forEach(function (id, idx) {
        var def = TALL[id], rec = taleRec(id), done = !!rec.done, x = P.x + 12, yy = y0 + idx * 110;
        Art.panel(ctx, x, yy, cw, 102, done ? 'dark' : 'wood');
        Art.text(ctx, fitTextSafe(def.roman + ' - ' + def.name, cw - 28, 2), x + 14, yy + 10, { color: done ? 'green' : 'gold', scale: 2, shadow: 'dark' });
        var bl = PhoneUI.wrap(def.blurb, ccpl).slice(0, 3), by = yy + 30;
        for (var k = 0; k < bl.length; k++) { Art.text(ctx, bl[k], x + 14, by, { color: done ? 'bone' : 'gold', scale: 2, shadow: 'dark' }); by += 16; }
        var legsTxt = done ? 'COMPLETE - REWARD CLAIMED' : 'LEG ' + Math.min(rec.leg + 1, 3) + ' OF 3: ' + def.legs[Math.min(rec.leg, 2)].place;
        Art.text(ctx, fitTextSafe(legsTxt, cw - 28, 2), x + 14, yy + 82, { color: done ? 'green' : 'steel', scale: 2, shadow: 'dark' });
        hot.push({ x: x, y: yy, w: cw, h: 102, fn: function () { TT.tale = id; TT.view = 'detail'; TT.msg = ''; U.sfx('ui'); } });
      });
    }
  }
  function ttMobDetail(ctx, hot, P, port, vw) {
    var def = TALL[TT.tale]; if (!def) { TT.view = 'list'; return; }
    var rec = taleRec(TT.tale), leg = rec.done ? def.legs[def.legs.length - 1] : def.legs[Math.min(rec.leg, 2)];
    var cx = P.x + P.w / 2, bh = port ? 58 : 40, by2 = P.y + P.h - (port ? 16 : 10) - bh;
    if (port) {
      var cpl = Math.floor((P.w - 48) / 12), by1 = by2 - 8 - 58;
      var plL = PhoneUI.wrap(leg.place, cpl), vh2 = 0;
      leg.verse.forEach(function (ln) { vh2 += PhoneUI.wrap(ln, cpl).length * 20 + 4; });
      var tail = rec.done ? def.reward + (TT.msg ? ' ' + TT.msg : '') : TT.msg ? TT.msg : 'THE CHART MARKS ' + leg.place + '. OPEN THE LEG WHEN READY.';
      var tlN = PhoneUI.wrap(tail, cpl).length;
      var blkH = 26 + plL.length * 18 + 10 + vh2 + 8 + 34 + tlN * 20;
      var y = P.y + 12 + Math.max(0, Math.floor((by1 - 10 - (P.y + 12) - blkH) / 2));
      Art.text(ctx, rec.done ? 'EXPEDITION COMPLETE' : 'LEG ' + (rec.leg + 1) + ' OF ' + def.legs.length, cx, y, { color: rec.done ? 'green' : 'ink', align: 'center', scale: 2, shadow: null }); y += 26;
      for (var pl = 0; pl < plL.length; pl++) { Art.text(ctx, plL[pl], cx, y, { color: 'brown', align: 'center', scale: 2, shadow: null }); y += 18; }
      y += 10;
      leg.verse.forEach(function (ln) {
        PhoneUI.wrap(ln, cpl).forEach(function (w) { Art.text(ctx, w, cx, y, { color: 'ink', align: 'center', scale: 2, shadow: null }); y += 20; });
        y += 4;
      });
      y += 8;
      for (var s = 0; s < def.legs.length; s++) mobSeal(ctx, cx - (def.legs.length - 1) * 28 + s * 56, y + 10, rec.done || s < rec.leg);
      y += 34;
      PhoneUI.lines(ctx, tail, cx, y, cpl, { color: 'brown', align: 'center', lh: 20, shadow: null });
      if (!rec.done) PhoneUI.btn(ctx, taleLegLabel(leg), P.x + 16, by1, P.w - 32, 58, { primary: true, fn: function () { TT.beginLeg(); }, hot: hot });
      var hw = Math.floor((P.w - 32 - 10) / 2);
      PhoneUI.btn(ctx, 'BACK', P.x + 16, by2, hw, 58, { fn: function () { TT.view = 'list'; TT.tale = null; TT.msg = ''; }, hot: hot });
      PhoneUI.btn(ctx, 'CLOSE', P.x + 16 + hw + 10, by2, hw, 58, { fn: function () { Extras.close(); }, hot: hot });
    } else {
      var cc = Math.floor((P.w - 36) / 12), ly = P.y + 10;
      Art.text(ctx, rec.done ? 'EXPEDITION COMPLETE' : 'LEG ' + (rec.leg + 1) + ' OF ' + def.legs.length, P.x + 18, ly, { color: rec.done ? 'green' : 'ink', scale: 2, shadow: null });
      Art.text(ctx, fitTextSafe(leg.place, P.w - 36 - 140, 2), P.x + P.w - 18, ly, { color: 'brown', align: 'right', scale: 2, shadow: null });
      ly += 22;
      leg.verse.forEach(function (ln) { PhoneUI.wrap(ln, cc).forEach(function (w) { Art.text(ctx, w, P.x + 18, ly, { color: 'ink', scale: 2, shadow: null }); ly += 18; }); });
      ly += 4;
      for (var s2 = 0; s2 < def.legs.length; s2++) mobSeal(ctx, P.x + 28 + s2 * 40, ly + 8, rec.done || s2 < rec.leg);
      ly += 22;
      var tail2 = rec.done ? def.reward + (TT.msg ? ' ' + TT.msg : '') : TT.msg ? TT.msg : 'THE CHART MARKS ' + leg.place + '. OPEN THE LEG WHEN READY.';
      PhoneUI.lines(ctx, tail2, P.x + 18, ly, cc, { color: 'brown', lh: 16, shadow: null, max: 2 });
      var av = P.w - 32 - 16, pbw = rec.done ? 0 : av - 288;
      if (!rec.done) PhoneUI.btn(ctx, taleLegLabel(leg), P.x + 16, by2, pbw, 40, { primary: true, fn: function () { TT.beginLeg(); }, hot: hot });
      PhoneUI.btn(ctx, 'BACK', P.x + P.w - 16 - 280, by2, 136, 40, { fn: function () { TT.view = 'list'; TT.tale = null; TT.msg = ''; }, hot: hot });
      PhoneUI.btn(ctx, 'CLOSE', P.x + P.w - 16 - 136, by2, 136, 40, { fn: function () { Extras.close(); }, hot: hot });
    }
  }
  function ttMobEnd(ctx, hot, P, port, vw) {
    var def = TALL[TT.endTale || TT.tale] || TALL.compass;
    var txt = def.id === 'compass'
      ? '+3200 PERSONAL GOLD, +1200 HOARD, SOVEREIGN\'S ASTROLABE TRINKET, AND THE TITLE SOVEREIGN\'S HEIR.'
      : '+4200 PERSONAL GOLD, +1600 HOARD, THE FROSTBOUND CROWN FIGUREHEAD IN YOUR WARDROBE, AND THE TITLE FROSTBOUND SOVEREIGN.';
    var cx = P.x + P.w / 2, cpl = Math.floor((P.w - 48) / 12), bh = port ? 58 : 40;
    var by2 = P.y + P.h - (port ? 16 : 10) - bh;
    var tL = PhoneUI.wrap(def.roman + ' - ' + def.name, cpl), rL = PhoneUI.wrap(def.reward, cpl), xL = PhoneUI.wrap(txt, cpl);
    var lh2 = port ? 20 : 17, hT = port ? 22 : 19, lastBtnTop = port ? by2 - 8 - 58 : by2;
    var blockH = tL.length * hT + 8 + rL.length * lh2 + 6 + xL.length * lh2 + 26;
    var y = P.y + (port ? 14 : 8) + Math.max(0, Math.floor((lastBtnTop - 10 - (P.y + (port ? 14 : 8)) - blockH) / 2));
    tL.forEach(function (w) { Art.text(ctx, w, cx, y, { color: 'ink', align: 'center', scale: 2, shadow: null }); y += hT; });
    y += 8;
    rL.forEach(function (w) { Art.text(ctx, w, cx, y, { color: 'brown', align: 'center', scale: 2, shadow: null }); y += lh2; });
    y += 6;
    xL.forEach(function (w) { Art.text(ctx, w, cx, y, { color: 'ink', align: 'center', scale: 2, shadow: null }); y += lh2; });
    mobSeal(ctx, cx, y + 16, true);
    if (port) {
      var by1 = by2 - 8 - 58;
      PhoneUI.btn(ctx, 'BACK TO TALES', P.x + 16, by1, P.w - 32, 58, { primary: true, fn: function () { TT.view = 'list'; TT.tale = null; TT.endTale = null; }, hot: hot });
      PhoneUI.btn(ctx, 'CLOSE', P.x + 16, by2, P.w - 32, 58, { fn: function () { Extras.close(); }, hot: hot });
    } else {
      var sw = Math.floor((P.w - 32 - 10) / 2);
      PhoneUI.btn(ctx, 'BACK TO TALES', P.x + 16, by2, sw, 40, { primary: true, fn: function () { TT.view = 'list'; TT.tale = null; TT.endTale = null; }, hot: hot });
      PhoneUI.btn(ctx, 'CLOSE', P.x + 16 + sw + 10, by2, P.w - 32 - sw - 10, 40, { fn: function () { Extras.close(); }, hot: hot });
    }
  }
  D.mobileDraw = function (ctx, g, hot) {
    hot = hot || [];
    return mobDuelDraw(ctx, hot, {
      title: 'CURSE-FORGED GOLD HOARDER', sub: "MCFLY'S HOARDER DUEL", foeLabel: 'HOARDER',
      hp: D.hp, youPips: 4, foe: D.bhp, foePips: 10, foeCols: ['#8a6414', '#e8c04a', '#fff2b0'], foeOff: '#2a2014',
      m: D.m, tel: D.tel, done: D.done, msg: D.msg, press: D.press, blk: D.blk,
      drawFoe: function (c, cx, baseY, sc, t) {
        var pose = (D.done > 0 || D.done < 0) ? 4 : D.tel > 0 ? 2 : D.flash > 0 ? 3 : Math.floor(t * 1.7) % 2;
        if (D.done > 0 && Math.sin(t * 20) > 0) pose = 3;
        var bob = pose < 2 ? Math.round(Math.sin(Math.PI / 2 * t) * 2) : 0;
        c.drawImage(hoarder(pose), cx - 32 * sc, baseY - 64 * sc + bob);
      },
      onA: function () { D.A(); }, onB: function () { D.B(); }, onLeave: function () { D.back(); },
      aDone: D.done > 0 ? 'CONTINUE' : 'LEAVE'
    });
  };
  TD.mobileDraw = function (ctx, hot) {
    hot = hot || [];
    return mobDuelDraw(ctx, hot, {
      title: 'LORD BRINEWAKE', sub: 'ELEMENTAL SKELETON LORD', foeLabel: 'BRINEWAKE',
      hp: TD.hp, youPips: 4, foe: TD.bhp, foePips: 12, foeCols: ['#0f5a66', '#3dd6a0', '#a8ffe0'], foeOff: '#14262a',
      m: TD.m, tel: TD.tel, done: TD.done, msg: TD.msg, press: TD.press, blk: TD.blk,
      drawFoe: function (c, cx, baseY, sc, t) {
        var pose = TD.done > 0 ? 1 : TD.done < 0 ? 0 : TD.tel > 0 ? 2 : Math.floor(t * 1.6) % 2;
        var bob = Math.round(Math.sin(t * 2.8));
        c.drawImage(elemental(pose), cx - 24 * sc, baseY - 58 * sc + bob, 48 * sc, 58 * sc);
      },
      onA: function () { TD.A(); }, onB: function () { TD.B(); }, onLeave: function () { TT.back(); },
      aDone: TD.done > 0 ? 'CLAIM' : 'RETRY'
    });
  };
  window.Story = { drawLog: drawLog, drawLogMobile: drawLogMobile, st: st, chapter: chapter, frags: frags, openTales: function () { if (window.Extras) Extras.open('talltales'); }, talesUnlocked: talesUnlocked, TALL: TALL, taleRec: taleRec };
})();
