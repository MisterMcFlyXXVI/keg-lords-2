/* 32-bit GBA ambient layer: surf, wind sway, lantern flicker, smoke, crabs and gulls.
 * Everything is 1px, two or three frames, dithered, and drawn in world space so it
 * lands on the same 480x320 nearest-neighbour buffer as the tiles. */
(function () {
  'use strict';
  var AM = { t: 0, crabs: [], gulls: [], seeded: {}, foam: [], foamKey: '', foamAt: -1 };
  function T() { return window.World ? World.T : {}; }
  function rngOf(n) { var s = (n * 2654435761) >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function nearWater(x, y) {
    var W = World.T;
    for (var i = 0; i < 4; i++) {
      var t = World.at(x + [0, 26, 0, -26][i], y + [-26, 0, 26, 0][i]);
      if (t === W.DEEP || t === W.SHALLOW) return true;
    }
    return false;
  }
  function seedIsland(is, idx) {
    var rnd = rngOf(idx + 3), p = is.parts[0];
    if (!p) return;
    for (var n = 0, tries = 0; n < 4 && tries < 420; tries++) {
      var a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.78;
      var x = Math.round(p.x + Math.cos(a) * p.rx * r), y = Math.round(p.y + Math.sin(a) * p.ry * r);
      if (World.at(x, y) !== World.T.SAND || (tries < 220 && !nearWater(x, y))) continue;
      AM.crabs.push({ is: is.id || idx, x: x, y: y, hx: x, dir: rnd() < 0.5 ? -1 : 1, ph: rnd() * 6, sp: 5 + rnd() * 3 });
      n++;
    }
    var d = (is.docks || [])[0];
    if (d) {
      var gx = d.x + (rnd() < 0.5 ? 3 : d.w - 3), gy = d.y + (rnd() < 0.5 ? 3 : d.h - 3);
      AM.gulls.push({ is: is.id || idx, x: gx, y: gy, cx: p.x, cy: p.y, r: Math.max(60, p.rx * 0.7), a: rnd() * 6, perch: true });
      AM.gulls.push({ is: is.id || idx, x: gx + 9, y: gy + 2, cx: p.x, cy: p.y, r: Math.max(60, p.rx * 0.7), a: rnd() * 6, perch: true });
    }
    AM.gulls.push({ is: is.id || idx, x: p.x, y: p.y, cx: p.x, cy: p.y, r: Math.max(70, p.rx * 0.9), a: rnd() * 6, perch: false });
  }

  AM.sway = function (p, G) {
    if (!p) return 0;
    var flag = p.art === 'sanc_flag' || p.type === 'pennant' || p.type === 'sign';
    if (p.type !== 'palm' && !flag) return 0;
    var w = (G && G.wind) || 0, bias = Math.cos(w) > 0.15 ? 1 : Math.cos(w) < -0.15 ? -1 : 0;
    var s = Math.sin(AM.t * 1.5 + p.x * 0.021 + p.y * 0.013);
    if (s > 0.62) return 1;
    if (s < -0.62) return -1;
    return bias && s > 0.1 ? bias : 0;
  };

  /* ---- update ---- */
  AM.frame = function (dt, G) {
    AM.t += Math.min(0.1, dt || 0.016);
    if (!window.World || !G) return;
    var z = G.camZoomFx || 1;
    var vx = G.cam.x, vy = G.cam.y, rad = 900 / Math.max(0.2, z);
    for (var i = 0; i < World.islands.length; i++) {
      var is = World.islands[i], p = is.parts[0];
      if (!p || !is.landmarks || !is.landmarks.length) continue;
      if (Math.abs(p.x - vx) > rad + p.rx || Math.abs(p.y - vy) > rad + p.ry) continue;
      var key = is.id || is.name || i;
      if (!AM.seeded[key]) { AM.seeded[key] = 1; seedIsland(is, i); }
    }
    for (i = 0; i < AM.crabs.length; i++) {
      var c = AM.crabs[i];
      c.x += c.dir * c.sp * dt;
      if (Math.abs(c.x - c.hx) > 10) { c.dir *= -1; c.hx = c.x + c.dir * 10; }
      if (Math.random() < dt * 0.35) c.dir *= -1;
    }
    for (i = 0; i < AM.gulls.length; i++) {
      var g = AM.gulls[i];
      if (g.perch) continue;
      g.a += dt * 0.22;
      g.x = g.cx + Math.cos(g.a) * g.r;
      g.y = g.cy + Math.sin(g.a) * g.r * 0.52;
    }
  };

  /* ---- animated surf: 3-frame dithered foam on every coast ---- */
  AM.ground = function (ctx, x0, y0, x1, y1, G) {
    if (!window.World) return;
    var z = G.camZoomFx || 1;
    if (z < 0.22) return;
    var key = Math.round(x0 / 32) + ',' + Math.round(y0 / 32) + ',' + Math.round(x1 / 32) + ',' + Math.round(y1 / 32);
    if (key !== AM.foamKey || AM.t - AM.foamAt > 0.45) {
      AM.foamKey = key; AM.foamAt = AM.t; AM.foam.length = 0;
      var W = World.T, tx0 = Math.floor(x0 / 16), ty0 = Math.floor(y0 / 16), tx1 = Math.ceil(x1 / 16), ty1 = Math.ceil(y1 / 16);
      for (var ty = Math.max(0, ty0); ty <= Math.min(World.N - 1, ty1); ty++) for (var tx = Math.max(0, tx0); tx <= Math.min(World.N - 1, tx1); tx++) {
        var t = World.at(tx * 16 + 8, ty * 16 + 8);
        if (t !== W.SHALLOW && t !== W.DEEP && t !== W.SANDBAR) continue;
        var e = 0;
        function land(qx, qy) { var v = World.at(qx * 16 + 8, qy * 16 + 8); return v !== W.SHALLOW && v !== W.DEEP && v !== W.SANDBAR; }
        if (land(tx, ty - 1)) e |= 1; if (land(tx + 1, ty)) e |= 2; if (land(tx, ty + 1)) e |= 4; if (land(tx - 1, ty)) e |= 8;
        if (e && AM.foam.length < 900) AM.foam.push({ x: tx * 16, y: ty * 16, e: e, h: (tx * 37 + ty * 91) % 11 });
      }
    }
    var f = Math.floor(AM.t * 2.6) % 3, fill = f === 1 ? '#eafcff' : '#a9e6f2';
    for (var i = 0; i < AM.foam.length; i++) {
      var q = AM.foam[i], h = q.h + f * 3;
      ctx.fillStyle = fill;
      if (q.e & 1) for (var k = 0; k < 3; k++) ctx.fillRect(q.x + ((h + k * 4) % 13) + 1, q.y + 1 + (f === 2 ? 1 : 0), 2, 1);
      if (q.e & 4) for (k = 0; k < 2; k++) ctx.fillRect(q.x + ((h + k * 6) % 15) + 2, q.y + 14 - (f === 2 ? 1 : 0), 2, 1);
      if (q.e & 2) for (k = 0; k < 2; k++) ctx.fillRect(q.x + 14 - (f === 2 ? 1 : 0), q.y + ((h + k * 5) % 13) + 2, 1, 2);
      if (q.e & 8) for (k = 0; k < 2; k++) ctx.fillRect(q.x + 1 + (f === 2 ? 1 : 0), q.y + ((h + k * 7) % 13) + 1, 1, 2);
    }
  };

  /* ---- beach crabs and pier gulls ---- */
  AM.actors = function (ctx, x0, y0, x1, y1, G) {
    if (!window.World) return;
    var i, c, g, f = Math.floor(AM.t * 6) % 2;
    for (i = 0; i < AM.crabs.length; i++) {
      c = AM.crabs[i];
      if (c.x < x0 - 8 || c.x > x1 + 8 || c.y < y0 - 8 || c.y > y1 + 8) continue;
      var x = Math.round(c.x), y = Math.round(c.y);
      ctx.fillStyle = '#3a1b13';
      ctx.fillRect(x - 1, y - 3, 1, 1); ctx.fillRect(x + 2, y - 3, 1, 1);
      ctx.fillStyle = '#c8492b'; ctx.fillRect(x - 1, y - 2, 4, 3);
      ctx.fillStyle = '#f2845c'; ctx.fillRect(x, y - 2, 2, 1);
      ctx.fillStyle = '#8a2f1b';
      ctx.fillRect(x - 3, y - 1, 2, 1); ctx.fillRect(x + 3, y - 1, 2, 1);
      if (f) { ctx.fillRect(x - 3, y, 1, 1); ctx.fillRect(x + 4, y, 1, 1); }
      else { ctx.fillRect(x - 4, y + 1, 1, 1); ctx.fillRect(x + 5, y + 1, 1, 1); }
    }
    for (i = 0; i < AM.gulls.length; i++) {
      g = AM.gulls[i];
      if (g.x < x0 - 12 || g.x > x1 + 12 || g.y < y0 - 12 || g.y > y1 + 12) continue;
      var gx = Math.round(g.x), gy = Math.round(g.y);
      if (g.perch) {
        var bob = Math.floor(AM.t * 1.6 + g.a) % 2;
        ctx.fillStyle = '#2b2f33'; ctx.fillRect(gx, gy - (bob ? 0 : 1), 1, 2);   /* leg */
        ctx.fillStyle = '#f7f4ea'; ctx.fillRect(gx - 1, gy - 4 - bob, 5, 3);
        ctx.fillStyle = '#d7d2c4'; ctx.fillRect(gx + 2, gy - 3 - bob, 2, 2);
        ctx.fillStyle = '#f0a03a'; ctx.fillRect(gx + 4, gy - 3 - bob, 1, 1);
        ctx.fillStyle = '#2b2f33'; ctx.fillRect(gx + 4, gy - 4 - bob, 1, 1);
      } else if (f) {
        ctx.fillStyle = '#f7f4ea';
        ctx.fillRect(gx - 3, gy - 1, 2, 1); ctx.fillRect(gx, gy, 2, 1); ctx.fillRect(gx + 4, gy - 1, 2, 1);
        ctx.fillStyle = '#cfc9ba'; ctx.fillRect(gx - 1, gy, 1, 1); ctx.fillRect(gx + 2, gy + 1, 1, 1);
      } else {
        ctx.fillStyle = '#f7f4ea';
        ctx.fillRect(gx - 3, gy + 1, 2, 1); ctx.fillRect(gx, gy - 1, 2, 1); ctx.fillRect(gx + 4, gy + 1, 2, 1);
      }
    }
  };

  /* ---- lantern pools, tavern chimney smoke and campfire puffs ---- */
  AM.prop = function (ctx, p, art, ox, oy, sc, G) {
    if (!art) return;
    var a = art.ax !== undefined ? art.ax : 0, w = art.w || 8, h = art.h || 8;
    var cx = Math.round(p.x), by = Math.round(p.y);
    if (p.type === 'lantern' || p.type === 'beacon') {
      var night = window.Life && Life.night ? !!Life.night() : false;
      var f = Math.floor(AM.t * 4 + p.x) % 2, al = night ? 0.5 : 0.16;
      ctx.fillStyle = 'rgba(255,190,80,' + (al * (f ? 0.75 : 1)).toFixed(2) + ')';
      for (var dy = -1; dy <= 2; dy++) for (var dx = -4; dx <= 4; dx++) {
        if ((Math.abs(dx) + Math.abs(dy) * 2) > 5 || ((dx + dy + f) & 1)) continue;
        ctx.fillRect(cx + dx, by + dy, 1, 1);
      }
      ctx.fillStyle = f ? '#ffe8a8' : '#fff4cf'; ctx.fillRect(cx, by - 8, 1, 1);
    }
    if (p.type === 'tavern') {
      var sx = Math.round(ox + w * sc * 0.30), sy = Math.round(oy + h * sc * 0.04);
      for (var i = 0; i < 4; i++) {
        var ph = (AM.t * 0.5 + i * 0.25) % 1;
        var py = sy - ph * 26 * sc, px = sx + Math.round(Math.sin(AM.t * 1.1 + i) * 2 - ph * 4);
        ctx.fillStyle = i % 2 ? 'rgba(238,234,222,.85)' : 'rgba(188,184,172,.7)';
        var ww = ph > 0.45 ? 2 : 1;
        ctx.fillRect(Math.round(px), Math.round(py), ww, ph > 0.2 ? 2 : 1);
        if (ph > 0.6) ctx.fillRect(Math.round(px) - 1, Math.round(py) + 1, ww + 1, 1);
      }
    }
    if (p.type === 'campfire') {
      var f2 = Math.floor(AM.t * 7 + p.x) % 2;
      ctx.fillStyle = f2 ? '#ffd86a' : '#ff9a3c';
      ctx.fillRect(cx - 1, by - 6 - f2, 2, 2);
      ctx.fillStyle = '#fff2c4'; ctx.fillRect(cx, by - 7 - f2, 1, 1);
      var ph2 = (AM.t * 0.5 + (p.x % 3) * 0.2) % 1;
      ctx.fillStyle = 'rgba(220,216,204,.55)';
      ctx.fillRect(cx + Math.round(ph2 * 3) - 1, Math.round(by - 10 - ph2 * 12), ph2 > 0.45 ? 2 : 1, 1);
    }
  };

  window.Ambient = AM;
})();
