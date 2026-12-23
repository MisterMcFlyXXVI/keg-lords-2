/* Keg Lords — Fort Raid on-foot wave encounter.
   Fort Raid clouds no longer launch the ship-siege cannon fray. Engaging one boards its charted Skeleton Fort:
   three escalating skeleton waves end with the Fort Captain, then the vault handoff pays through Horizon.fortReward
   (60% personal / 40% crew hoard, tier 3 vault chest, guild XP, naval commendation, bestiary, recap, fort cooldown).
   The courtyard view fills the whole Viewport buffer in landscape and portrait; a docked ribbon replaces the HUD on
   clear or loss, and the DOM d-pad / A-B pads drive move, slash and jump on phones. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, sfx = U.sfx, clamp = U.clamp, rnd = U.rnd, ri = U.ri;
  var W = 480, H = 320;
  function S() { return Extras.S(); }
  function G() { return window.Game ? Game.g : null; }
  var WAVES = [
    { name: 'SKELETON CREW', count: 3, gold: -1, boss: false, x: [0.14, 0.28, 0.86] },
    { name: 'GOLD BRUTE AND CREW', count: 4, gold: 1, boss: false, x: [0.12, 0.26, 0.76, 0.9] },
    { name: 'FORT CAPTAIN', count: 2, gold: -1, boss: true, x: [0.5, 0.14, 0.86] }
  ];
  var INK = '#14100d', ST = ['#231f1c', '#2f2a25', '#3d3730', '#4d453b', '#635a4c'];
  var RUN = null, FR = { overWorld: false };
  var ART = {};
  function art(key, make) { return ART[key] || (ART[key] = make()); }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); var g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; }
  function hsh(x, y) { var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function dth(g, x, y, w, h, col, phase) {
    g.fillStyle = col;
    for (var yy = 0; yy < h; yy++) for (var xx = ((yy + (phase | 0)) & 1); xx < w; xx += 2) g.fillRect(Math.round(x + xx), Math.round(y + yy), 1, 1);
  }
  function bands2(g, y0, y1, cols, vw) {
    var n = cols.length, bh = (y1 - y0) / n;
    for (var i = 0; i < n; i++) {
      var ya = Math.round(y0 + i * bh), yb = Math.round(y0 + (i + 1) * bh);
      R(g, 0, ya, vw, Math.max(1, yb - ya), cols[i]);
      if (i > 0) { g.fillStyle = cols[i - 1]; for (var x = 0; x < vw; x += 2) { g.fillRect(x + (ya & 1), ya, 1, 1); g.fillRect(x + ((ya + 1) & 1), ya + 1, 1, 1); } }
    }
  }

  /* ------------------------------------------------------------ responsive courtyard layout
     The arena fills the whole buffer in every view: mobile landscape (844x390 -> 693x320), tall portrait
     (390x844 -> 480x1039, DOM pads own the bottom 234 px) and the 480x320 desktop buffer. */
  function layout() {
    var V = window.Viewport || {};
    var flag = function (k) { var q = V ? V[k] : false; return !!(typeof q === 'function' ? q() : q); };
    var mob = flag('mobile'), port = mob && flag('portrait'), land = mob && flag('landscape');
    var vw = Math.max(360, Math.round(V.w || W)), vh = Math.max(240, Math.round(V.h || H));
    var sc = port ? 2 : 1, ts = port ? 2 : 1;
    var foot = port ? clamp(Math.round(vh * 0.225), 200, 260) : 0, Hh = vh - foot;
    var topY = 8, hudH = port ? 40 : 30;
    var foeW = port ? Math.min(236, Math.round(vw * 0.52)) : Math.min(260, Math.round(vw * 0.5));
    var n = 3, pipW = port ? 12 : 11, pipStep = port ? 17 : 13, pipX0 = port ? 64 : 40;
    var lifeW = pipX0 + n * pipStep + 4, lifeX = vw - 8 - lifeW;
    var barW = port ? Math.min(vw - 96, 360) : (land ? Math.min(320, vw - 220) : 280), bx = Math.round((vw - barW) / 2);
    var barY = Hh - 22, promptY = barY - (port ? 28 : 24);
    var skyH = Math.round(clamp(Hh * 0.34, 100, port ? 240 : 118));
    var wallBand = Math.round(clamp(Hh * 0.24, 72, port ? 150 : 78));
    var floorY = skyH + wallBand, floorEnd = Hh - 46;
    var gy = floorY + Math.round((floorEnd - floorY) * (port ? 0.72 : 0.62));
    var pad = port ? 30 : 20;
    var cx = Math.round(vw / 2), tw = Math.round(clamp(vw * 0.22, 104, port ? 150 : 132));
    var towerTop = skyH - Math.round(wallBand * 0.5), merH = Math.max(8, Math.round(wallBand * 0.2));
    var braziers = [{ x: cx - Math.round(tw * 0.34), y: Math.round(skyH + wallBand * 0.6) }, { x: cx + Math.round(tw * 0.34), y: Math.round(skyH + wallBand * 0.6) }];
    return { m: mob, port: port, land: land, vw: vw, vh: vh, sc: sc, ts: ts, foot: foot, H: Hh, topY: topY, hudH: hudH, foeW: foeW, n: n, pipW: pipW, pipStep: pipStep, pipX0: pipX0, lifeW: lifeW, lifeX: lifeX,
      barW: barW, bx: bx, barY: barY, promptY: promptY, skyH: skyH, wallBand: wallBand, floorY: floorY, floorEnd: floorEnd, gy: gy, pad: pad, cx: cx, tw: tw,
      tx0: cx - Math.round(tw / 2), tx1: cx + Math.round(tw / 2), towerTop: towerTop, merH: merH, braziers: braziers, key: vw + 'x' + vh + (port ? 'p' : 'l') };
  }

  /* ------------------------------------------------------------ baked fort courtyard (masonry, gate, banners, stone floor) */
  function stoneFace(g, fx0, fx1, fy0, fy1, seed, L) {
    var fw = fx1 - fx0, fh = fy1 - fy0; if (fw < 2 || fh < 2) return;
    R(g, fx0 - 1, fy0 - 1, fw + 2, fh + 2, INK);
    var rows = Math.max(2, Math.round(fh / (L.port ? 16 : 11))), rowH = fh / rows;
    for (var r = 0; r < rows; r++) {
      var ya = Math.round(fy0 + r * rowH), yb = Math.round(fy0 + (r + 1) * rowH), bh = Math.max(2, yb - ya);
      var isP = r === rows - 1;
      var bw = Math.max(8, Math.round(fw / Math.max(1, Math.round(fw / (isP ? (L.port ? 34 : 24) : (L.port ? 26 : 17))))));
      var off = (r & 1) ? -Math.round(bw / 2) : 0;
      for (var bx = fx0 + off; bx < fx1; bx += bw) {
        var ax = Math.max(fx0, bx), ex = Math.min(fx1, bx + bw); if (ex - ax < 2) continue;
        var q = hsh(ax + seed * 13, r * 7 + seed);
        if (isP) R(g, ax, ya, ex - ax, bh, q < 0.4 ? '#1b2326' : q < 0.75 ? '#232b2d' : '#2b3333');
        else R(g, ax, ya, ex - ax, bh, ST[q < 0.2 ? 0 : q < 0.45 ? 1 : q < 0.72 ? 2 : q < 0.9 ? 3 : 4]);
        R(g, ex - 1, ya, 1, bh, INK);
        if (bx > fx0 + 1) R(g, bx, ya, 1, bh, 'rgba(18,14,11,.6)');
        R(g, ax, ya, ex - ax, 1, isP ? '#3a4a4c' : 'rgba(240,216,170,.12)');
        R(g, ax, yb - 1, ex - ax, 1, INK);
        if (q > 0.87 && bh > 6) { R(g, ax + 2, ya + 2, 3, 1, INK); R(g, ax + 2, ya + 2, 1, 3, INK); }
        if (q > 0.48 && q < 0.55 && bh > 6) { var mx = ax + Math.floor((ex - ax) / 2); R(g, mx, ya + 1, 1, bh - 3, '#1c1815'); R(g, mx + ((r & 1) ? 1 : -1), ya + Math.floor(bh / 2), 1, 2, '#1c1815'); }
      }
    }
    for (var mx2 = fx0 + 2; mx2 < fx1 - 3; mx2 += 4) { var mq = hsh(mx2, seed + 91); if (mq > 0.52) R(g, mx2, fy1 - Math.floor(mq * fh * 0.16) - 1, 2 + (mq > 0.82 ? 2 : 0), 1 + Math.floor(mq * 4), mq > 0.78 ? '#587a48' : '#3f5a3a'); }
  }
  function merlon(g, mx, my, mw, mh, seed) {
    R(g, mx - 1, my - 1, mw + 2, mh + 1, INK); R(g, mx, my, mw, mh, ST[2]);
    R(g, mx, my, mw, 3, ST[4]); R(g, mx, my + 1, mw, 1, ST[3]);
    R(g, mx + mw - 3, my + 3, 3, mh - 3, ST[1]); R(g, mx + 1, my + 4, 2, mh - 5, ST[3]);
    dth(g, mx + 4, my + 5, Math.max(1, mw - 8), Math.max(1, mh - 7), ST[1], seed & 1);
    for (var c = 0; c < mw; c += 6) R(g, mx + c + 1, my + 3, 1, mh - 4, 'rgba(18,14,11,.45)');
  }
  function banner(g, x, y, w, h) {
    R(g, x - 4, y - 5, w + 8, 5, INK); R(g, x - 3, y - 4, w + 6, 3, '#6a6f74'); R(g, x - 3, y - 4, w + 6, 1, '#9aa7b2');
    R(g, x - 5, y - 5, 3, 3, '#d4a84f'); R(g, x + w + 2, y - 5, 3, 3, '#d4a84f');
    var notch = Math.max(3, Math.round(w * 0.42));
    for (var i = 0; i < w; i++) {
      var cut = Math.round((1 - Math.abs(i - (w - 1) / 2) / ((w - 1) / 2 + 0.001)) * notch), ch = h - cut;
      R(g, x + i, y, 1, ch, i === 0 || i === w - 1 ? '#1b1410' : i < 3 ? '#8a2c24' : i > w - 4 ? '#4a1410' : '#6a1f1a');
      if (i > 0 && i < w - 1) { R(g, x + i, y + ch - 1, 1, 1, '#1b1410'); if (i % 2 === 0 && ch > 8) R(g, x + i, y + 4 + ((i * 3) % 5), 1, 1, '#4a1410'); }
    }
    R(g, x, y, w, 1, '#1b1410'); R(g, x, y + 1, w, 2, '#8a2c24');
    var cy = y + Math.round(h * 0.4), cx = x + Math.round(w / 2);
    R(g, cx - 3, cy - 3, 7, 7, '#1b1410'); R(g, cx - 2, cy - 2, 5, 5, '#d4a84f'); R(g, cx - 1, cy - 1, 3, 3, '#6a1f1a'); R(g, cx, cy, 1, 1, '#f0d089');
  }
  function bake(L) {
    var c = cv(L.vw, L.H), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var vw = L.vw, sky = L.skyH, fy = L.floorY, fe = L.floorEnd, port = L.port, cx = L.cx;
    /* storm sky + sheet glow on the horizon */
    bands2(g, 0, sky, ['#101a24', '#1a2633', '#283949', '#3b5068', '#57708a'], vw);
    for (var d = 0; d < 4; d++) dth(g, 0, Math.max(0, sky - 10 - d * 5), vw, 2, '#6f88a0', d);
    /* storm dusk behind the battlements: fills the gaps between merlons so no clear-colour void shows */
    R(g, 0, sky, vw, L.merH + 2, '#0f1720'); dth(g, 0, sky, vw, 2, '#1a2633', 0);
    for (var i = 0; i < 9; i++) {
      var hx = Math.round((i / 8) * vw + Math.sin(i * 2.3) * 16), rw2 = 36 + ((i * 29) % 28), ry2 = 8 + ((i * 13) % 8);
      for (var y = 0; y < ry2; y++) { var ww = Math.round(rw2 * Math.sqrt(Math.max(0, 1 - Math.pow((ry2 - y) / ry2, 2)))); R(g, Math.max(0, hx - ww), Math.max(0, sky + 4 - ry2 + y), Math.min(vw, ww * 2), 1, y < ry2 * 0.35 ? '#2e4056' : '#1b2736'); }
    }
    /* battlements: side walls, then the taller gatehouse tower */
    var per = port ? 44 : 32, mw = Math.round(per * 0.54);
    for (var mx = 2; mx < vw - mw - 2; mx += per) { if (mx + mw > L.tx0 - 2 && mx < L.tx1 + 2) continue; merlon(g, mx, sky, mw, L.merH, mx); }
    stoneFace(g, 0, L.tx0, sky + L.merH, fy, 3, L);
    stoneFace(g, L.tx1, vw, sky + L.merH, fy, 11, L);
    var tPer = port ? 38 : 27, tMw = Math.round(tPer * 0.54);
    for (var tm = L.tx0 + 2; tm < L.tx1 - tMw - 2; tm += tPer) merlon(g, tm, L.towerTop, tMw, L.merH, tm + 7);
    stoneFace(g, L.tx0, L.tx1, L.towerTop + L.merH + 1, fy, 23, L);
    /* dressed quoins down the tower corners */
    for (var qy = L.towerTop + L.merH + 5; qy < fy - 6; qy += port ? 24 : 16) {
      var q = hsh(qy, 77);
      [L.tx0, L.tx1 - 7].forEach(function (qx) { R(g, qx - 1, qy - 1, 9, port ? 13 : 9, INK); R(g, qx, qy, 7, port ? 11 : 7, ST[q > 0.6 ? 4 : q > 0.3 ? 3 : 2]); R(g, qx, qy, 7, 1, ST[4]); });
    }
    /* embrasures along the side walls */
    var pw = port ? 12 : 9, ph = port ? 9 : 6;
    [L.tx0 * 0.34, L.tx0 * 0.72, L.tx1 + (vw - L.tx1) * 0.28, L.tx1 + (vw - L.tx1) * 0.66].forEach(function (ex, k) {
      if (ex < 14 || ex > vw - 14 - pw) return;
      var ey = sky + L.merH + Math.round((fy - sky - L.merH) * 0.34);
      R(g, ex - 2, ey - 2, pw + 4, ph + 4, INK); R(g, ex - 1, ey - 1, pw + 2, ph + 2, ST[3]);
      R(g, ex, ey, pw, ph, '#070b0a'); R(g, ex, ey + ph - 2, pw, 2, '#1a2220');
      R(g, ex - 3, ey + ph + 1, pw + 6, 2, ST[4]); R(g, ex - 3, ey + ph + 3, pw + 6, 1, INK);
      if (k % 2 === 0) { R(g, ex + 2, ey + 2, 2, 1, '#c85a14'); R(g, ex + 2, ey + 1, 1, 1, '#ffb347'); }
    });
    /* arrow slits with the green ward glow */
    var slitW = Math.max(5, Math.round(L.tw * 0.085)), slitH = Math.round(L.wallBand * 0.3);
    [cx - Math.round(L.tw * 0.3), cx + Math.round(L.tw * 0.3)].forEach(function (sx, k) {
      var sy = L.towerTop + L.merH + Math.round(L.wallBand * 0.14);
      R(g, sx - 2, sy - 2, slitW + 4, slitH + 4, INK); R(g, sx - 1, sy - 1, slitW + 2, slitH + 2, ST[3]);
      R(g, sx, sy, slitW, slitH, '#070b0a'); R(g, sx, sy, slitW, 2, ST[4]);
      dth(g, sx + 1, sy + 3, slitW - 2, slitH - 6, '#1f6a2a', 0);
      R(g, sx + Math.floor(slitW / 2) - 1, sy + Math.round(slitH * 0.44), 2, Math.max(3, Math.round(slitH * 0.2)), '#bfffbf');
      R(g, sx + 1, sy + slitH - 4, slitW - 2, 2, '#7dff7d');
      for (var gy = 0; gy < Math.round(L.wallBand * 0.16); gy += 2) dth(g, sx - Math.floor(gy / 3), sy + slitH + 2 + gy, slitW + Math.floor(gy * 1.3), 1, 'rgba(125,255,125,.16)', gy);
    });
    /* arched sea gate with voussoirs and a portcullis */
    var gw = Math.round(L.tw * 0.36), gh = Math.round(L.wallBand * 0.52), gx0 = cx - Math.round(gw / 2), gyb = fy - 1, gyt = gyb - gh;
    R(g, gx0 - 6, gyt - 6, gw + 12, gh + 6, INK);
    for (var ar = 0; ar < gh; ar++) {
      var u = ar / Math.max(1, gh - 1), k = Math.max(0, (0.34 - u) / 0.34);
      var wRow = Math.round(gw * (0.72 + 0.28 * Math.sqrt(Math.max(0, 1 - k * k))));
      var ax0 = cx - Math.round(wRow / 2), ry = gyt + ar;
      R(g, ax0 - 4, ry, wRow + 8, 1, ar < 4 ? ST[4] : ST[3]);
      R(g, ax0 - 4, ry, 2, 1, ST[4]); R(g, ax0 + wRow + 2, ry, 2, 1, ST[2]);
      if (ar % 6 === 0) { R(g, ax0 - 3, ry, 1, 1, INK); R(g, ax0 + wRow + 2, ry, 1, 1, INK); R(g, cx, gyt + Math.max(0, ar - 2), 1, 2, INK); }
      R(g, ax0, ry, wRow, 1, ar < 3 ? ST[2] : '#070b0a');
      if (ar >= 3) dth(g, ax0 + 2, ry, Math.max(1, wRow - 4), 1, '#0d1a14', ar);
    }
    R(g, cx - 3, gyt - 5, 6, 4, INK); R(g, cx - 2, gyt - 4, 4, 3, ST[4]); R(g, cx - 2, gyt - 4, 4, 1, ST[3]);
    for (var pb = gx0 + 4; pb < gx0 + gw - 3; pb += 5) { R(g, pb, gyt + Math.round(gh * 0.3), 2, Math.round(gh * 0.68), '#1b1410'); R(g, pb, gyt + Math.round(gh * 0.3), 1, Math.round(gh * 0.68), '#5a6066'); R(g, pb, gyt + Math.round(gh * 0.3), 1, 1, '#9aa7b2'); }
    [0.46, 0.66, 0.86].forEach(function (v) { var ry2 = gyt + Math.round(gh * v); R(g, gx0 + 2, ry2, gw - 4, 2, '#1b1410'); R(g, gx0 + 2, ry2, gw - 4, 1, '#4a5056'); });
    for (var sp = gx0 + 4; sp < gx0 + gw - 3; sp += 5) R(g, sp, gyb - 3, 2, 2, '#0a0908');
    /* banners on the side walls + braziers on the tower flanks */
    var bw2 = port ? 26 : 18, bh2 = Math.round(L.wallBand * 0.62), by2 = sky + L.merH + 6;
    banner(g, Math.round(L.tx0 - vw * 0.1 - bw2 / 2), by2, bw2, bh2);
    banner(g, Math.round(L.tx1 + vw * 0.1 - bw2 / 2), by2, bw2, bh2);
    L.braziers.forEach(function (b, k) {
      dth(g, b.x - 13, b.y - 18, 26, 30, 'rgba(212,168,79,.22)', k);
      R(g, b.x - 7, b.y, 14, 2, INK); R(g, b.x - 6, b.y + 1, 12, 2, ST[4]); R(g, b.x - 4, b.y + 3, 8, 3, INK); R(g, b.x - 3, b.y + 3, 6, 2, ST[2]);
      R(g, b.x - 6, b.y - 2, 12, 2, INK); R(g, b.x - 5, b.y - 1, 10, 1, '#5a6066');
    });
    /* stone courtyard: perspective slab rows, wall base contact shadow, moss, puddles, torch pools */
    var span = fe - fy, fracs = [0.10, 0.13, 0.17, 0.23, 0.37], cols = ['#5a5042', '#4c4438', '#3f3930', '#34302a', '#2a2723'];
    R(g, 0, fy, vw, span, '#2c2823');
    var y2 = fy;
    for (var r2 = 0; r2 < fracs.length; r2++) {
      var rh2 = Math.max(4, Math.round(span * fracs[r2])), yb2 = Math.min(fe, y2 + rh2);
      var sw = Math.round((port ? 56 : 44) * (1 + r2 * 0.34)), off = (r2 % 2) ? -Math.round(sw / 2) : 0;
      for (var sx = off; sx < vw; sx += sw) {
        var ax = Math.max(0, sx), ex = Math.min(vw, sx + sw); if (ex - ax < 2) continue;
        var q = hsh(ax + r2 * 31, r2 * 17 + 5);
        R(g, ax, y2, ex - ax, yb2 - y2, cols[Math.min(4, r2 + (q > 0.6 ? 1 : 0))]);
        R(g, sx, y2, 1, yb2 - y2, '#15130f'); R(g, ax, yb2 - 1, ex - ax, 1, '#15130f');
        R(g, ax, y2, ex - ax, 1, 'rgba(240,216,170,.10)');
        if (q > 0.8) R(g, ax + 5, y2 + 2, 6, 1, '#1c1a16');
        if (q < 0.18) dth(g, ax + 2, y2 + 2, Math.max(1, ex - ax - 4), Math.max(1, yb2 - y2 - 4), 'rgba(20,18,14,.5)', r2);
      }
      dth(g, 0, y2, vw, 1, '#15130f', 0);
      y2 = yb2;
    }
    R(g, 0, fy, vw, 2, '#0c0b09'); dth(g, 0, fy + 2, vw, 4, 'rgba(8,8,6,.45)', 0);
    for (var mx3 = 6; mx3 < vw - 4; mx3 += 13) { var mq = hsh(mx3, 31); if (mq > 0.42) R(g, mx3, fy + 1, 2 + (mq > 0.8 ? 2 : 0), 1 + Math.floor(mq * 4), mq > 0.78 ? '#587a48' : '#3f5a3a'); }
    for (var pi = 0; pi < 3; pi++) {
      var px = Math.round(vw * (0.2 + pi * 0.3)), py = fy + Math.round(span * (0.52 + (pi % 2) * 0.22)), prx = (port ? 30 : 20) + pi * 3, pry = port ? 6 : 4;
      for (var yy3 = -pry; yy3 <= pry; yy3++) { var hw3 = Math.round(prx * Math.sqrt(Math.max(0, 1 - (yy3 * yy3) / (pry * pry + 0.3)))); R(g, px - hw3, py + yy3, hw3 * 2, 1, yy3 < -pry * 0.3 ? '#27424a' : '#14242a'); }
      R(g, px - Math.round(prx * 0.5), py - 1, 6, 1, '#9ab4bc'); R(g, px + 3, py + 1, 4, 1, '#5a7a84');
    }
    L.braziers.forEach(function (b, k) {
      var px = b.x, py = fy + Math.round(span * 0.2);
      [16, 10, 5].forEach(function (rx, j) { dth(g, px - rx, py - Math.round(rx * 0.34), rx * 2, Math.max(2, Math.round(rx * 0.68)), j === 2 ? 'rgba(240,208,137,.30)' : 'rgba(212,168,79,.20)', j + k); });
    });
    /* scattered rubble at the wall foot */
    [[0.08, 7, 4], [0.2, 5, 3], [0.74, 6, 4], [0.9, 8, 5], [0.36, 4, 3], [0.64, 5, 3]].forEach(function (b) {
      var rx = Math.round(vw * b[0]), ry2 = fy + 4 + (b[1] % 3);
      R(g, rx - 1, ry2 - 1, b[1] + 2, b[2] + 2, INK); R(g, rx, ry2, b[1], b[2], ST[2]); R(g, rx, ry2, b[1], 1, ST[4]);
    });
    /* dark apron under the prompt strip */
    R(g, 0, fe, vw, L.H - fe, '#12100e'); dth(g, 0, fe, vw, 3, '#0c0b09', 0); R(g, 0, L.H - 1, vw, 1, '#0a0908');
    return c;
  }
  /* ------------------------------------------------------------ live actors, HUD, docked ribbons */
  function stageArt() { return (window.Stages && Stages.art) ? Stages.art : null; }
  function drawShadow(ctx, x, y, s, a) {
    var A = stageArt(), sh = A ? A.shadow() : null;
    ctx.globalAlpha = a;
    if (sh) ctx.drawImage(sh, Math.round(x - 15 * s), Math.round(y - 6 * s), Math.round(30 * s), Math.round(8 * s));
    else R(ctx, x - 12 * s, y - 2 * s, 24 * s, 3 * s, '#0a0e10');
    ctx.globalAlpha = 1;
  }
  function drawPlayer(ctx, p, L, t) {
    var sc = L.sc, A = stageArt();
    if (p.atk > 0 && A) {
      var a = clamp(p.atk / 0.22, 0, 1), fr = a > 0.66 ? 2 : a > 0.33 ? 1 : 0;
      ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.scale(p.face * sc, sc);
      ctx.drawImage(A.slash(1, fr), -8, -38); ctx.restore(); ctx.globalAlpha = 1;
    }
    var frames = window.Art ? Art.pirate : null, dir = p.face > 0 ? 'right' : 'left', set = frames && (frames[dir] || frames.down);
    var f = (Math.abs(p.vx) > 6 && p.onGround) ? Math.floor(p.anim) % 4 : 0;
    if (p.inv > 0 && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.55;
    if (set && set[f]) ctx.drawImage(set[f], 0, 0, 48, 64, Math.round(p.x - 16 * sc), Math.round(p.y - 39 * sc), 32 * sc, 40 * sc);
    else {
      R(ctx, p.x - 8 * sc, p.y - 26 * sc, 16 * sc, 26 * sc, INK); R(ctx, p.x - 7 * sc, p.y - 25 * sc, 14 * sc, 24 * sc, '#a4161a');
      R(ctx, p.x - 5 * sc, p.y - 34 * sc, 10 * sc, 9 * sc, INK); R(ctx, p.x - 4 * sc, p.y - 33 * sc, 8 * sc, 7 * sc, '#e8d5a7');
    }
    ctx.globalAlpha = 1;
  }
  function drawEnemy(ctx, e, L, t) {
    var A = stageArt(), sc = L.sc, x = Math.round(e.x), y = Math.round(e.y);
    if (e.dead) {
      if (e.deadT > 0.9 || !A) return;
      ctx.globalAlpha = Math.max(0, 1 - e.deadT / 0.9);
      var bs = e.boss ? (L.port ? 3 : 2) : sc;
      ctx.drawImage(A.bones(e.gold), x - Math.round(15 * bs), y - Math.round(13 * bs), 30 * bs, 16 * bs);
      ctx.globalAlpha = 1; return;
    }
    var rise = e.spawnT > 0 ? Math.round((e.spawnT / 0.45) * 14 * sc) : 0;
    var boss = !!e.boss, es = boss ? (L.port ? 3 : 2) : sc, yy = y - rise;
    if (!A) { R(ctx, x - 8 * es, yy - 30 * es, 16 * es, 30 * es, '#e8e0cc'); return; }
    if (boss) {
      /* fort captain: crimson mantle, gold pauldrons and a tricorn over the gold skeleton */
      R(ctx, x - 11 * es, yy - 31 * es, 22 * es, 20 * es, INK); R(ctx, x - 10 * es, yy - 30 * es, 20 * es, 18 * es, '#6a1f1a');
      R(ctx, x - 10 * es, yy - 30 * es, 4 * es, 18 * es, '#8a2c24'); R(ctx, x + 7 * es, yy - 30 * es, 2 * es, 18 * es, '#4a1410');
      R(ctx, x - 12 * es, yy - 31 * es, 7 * es, 4 * es, INK); R(ctx, x + 5 * es, yy - 31 * es, 7 * es, 4 * es, INK);
      R(ctx, x - 11 * es, yy - 30 * es, 5 * es, 2 * es, '#d4a84f'); R(ctx, x + 6 * es, yy - 30 * es, 5 * es, 2 * es, '#d4a84f');
    }
    var fr = (e.hitT > 0 || e.stun > 0) ? 0 : (Math.abs(e.vx) > 4 ? (Math.floor(t * 6) % 4) : (Math.floor(t * 1.6 + e.seed) % 4));
    var img = A.skel(e.gold, fr);
    if (e.gold) {
      ctx.globalAlpha = (boss ? 0.34 : 0.28) + 0.1 * Math.sin(t * 4 + e.seed);
      ctx.drawImage(A.glow(44, 32, '#d4a84f'), x - Math.round(22 * es), yy - Math.round((boss ? 34 : 36) * es), 44 * es, 32 * es);
      ctx.globalAlpha = 1;
    }
    if (e.face > 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -17 * es, yy - 43 * es, 34 * es, 46 * es); ctx.restore(); }
    else ctx.drawImage(img, x - 17 * es, yy - 43 * es, 34 * es, 46 * es);
    if (e.hitT > 0) { ctx.globalAlpha = 0.55; ctx.drawImage(A.silhouette(img), x - 17 * es, yy - 43 * es, 34 * es, 46 * es); ctx.globalAlpha = 1; }
    if (boss) {
      /* tricorn hat and red plume over the skull */
      R(ctx, x - 11 * es, yy - 41 * es, 22 * es, 3 * es, INK); R(ctx, x - 12 * es, yy - 38 * es, 24 * es, 2 * es, INK);
      R(ctx, x - 10 * es, yy - 40 * es, 20 * es, 2 * es, '#241c18'); R(ctx, x - 11 * es, yy - 38 * es, 22 * es, 1 * es, '#d4a84f');
      R(ctx, x + 5 * es, yy - 44 * es, 2 * es, 4 * es, '#c1121f'); R(ctx, x + 6 * es, yy - 45 * es, 1 * es, 2 * es, '#e04a4a');
      R(ctx, x - 10 * es, yy - 36 * es, 3 * es, 1 * es, '#f0d089');
    } else if (e.gold && e.hp < e.maxHp) {
      /* brute health pip bar over the head */
      var bw = 18 * sc, bx = x - Math.round(bw / 2), by = yy - 49 * sc;
      R(ctx, bx - 1, by - 1, bw + 2, 5, INK); R(ctx, bx, by, bw, 3, '#0c141c');
      R(ctx, bx, by, Math.max(1, Math.round(bw * Math.max(0, e.hp) / e.maxHp)), 3, '#e85d04');
      R(ctx, bx, by, Math.max(1, Math.round(bw * Math.max(0, e.hp) / e.maxHp)), 1, '#ffb347');
    }
  }

  /* ------------------------------------------------------------ draw: baked courtyard + live weather, actors, HUD or ribbon */
  FR.draw = function (ctx, g, hot) {
    ctx.imageSmoothingEnabled = false;
    if (!RUN) return;
    var L = layout();
    if (!RUN.bg || RUN.bgKey !== L.key) { RUN.bg = art('bg' + L.key, function () { return bake(L); }); RUN.bgKey = L.key; }
    var t = RUN.t, A = window.Art;
    ctx.drawImage(RUN.bg, 0, 0);
    /* portrait: the strip under the arena (behind the DOM d-pad and A/B pads) is a dark apron, never the clear-colour void */
    if (L.vh > L.H) { R(ctx, 0, L.H, L.vw, L.vh - L.H, '#081420'); dth(ctx, 0, L.H, L.vw, 6, '#0c1a26', 0); }
    /* weather: sheet lightning behind the battlements and rain streaking over sky and wall */
    if ((t % 4.6) < 0.09) { ctx.globalAlpha = 0.12; R(ctx, 0, 0, L.vw, L.skyH, '#bfffd0'); ctx.globalAlpha = 1; }
    for (var r = 0; r < (L.port ? 34 : 26); r++) {
      var rx = ((r * 61 + t * (150 + (r % 3) * 30)) % (L.vw + 60)) - 30, ry = ((r * 47 + t * (240 + (r % 4) * 40)) % (L.skyH + L.wallBand + 10)) - 10;
      ctx.fillStyle = 'rgba(178,212,228,.28)'; ctx.fillRect(Math.round(rx), Math.round(ry), 1, L.port ? 7 : 5); ctx.fillRect(Math.round(rx) - 1, Math.round(ry) + 2, 1, 3);
    }
    var sx = RUN.shake > 0 ? Math.round(rnd(-RUN.shake, RUN.shake)) : 0;
    ctx.save(); ctx.translate(sx, 0);
    /* brazier flames, sparks and warm drip on the floor */
    L.braziers.forEach(function (b, i) {
      var fl = Math.round(Math.sin(t * 13 + i * 2.2) * 1.2), fx = b.x, fy = b.y - 2;
      R(ctx, fx - 5, fy - 4, 10, 4, '#a8480f'); dth(ctx, fx - 4 + fl, fy - 9, 8, 7, '#e86a14', i);
      R(ctx, fx - 3 + fl, fy - 8, 6, 7, '#f59a2e'); R(ctx, fx - 2 + fl, fy - 6, 4, 6, '#ffd166'); R(ctx, fx - 1 + fl, fy - 3, 2, 3, '#fff3b0');
      for (var e = 0; e < 3; e++) { var q = ((t * 0.8 + e / 3 + i * 0.4) % 1); R(ctx, fx + Math.round(Math.sin(q * 7 + e + i) * 5), Math.round(fy - 8 - q * (L.port ? 34 : 22)), 1, 1, q < 0.5 ? '#ffe08a' : '#ff9a2e'); }
    });
    /* spawn dust puffs */
    RUN.dust.forEach(function (d) {
      var q = 1 - d.t / 0.5;
      for (var k = 0; k < 5; k++) { var an = d.a + k * 1.3; R(ctx, Math.round(d.x + Math.cos(an) * (4 + q * 12 * L.sc)), Math.round(d.y - 1 + Math.sin(an) * 2 * L.sc - q * 6), 2, 1, k % 2 ? '#8a7f6a' : '#5a5246'); }
    });
    /* grounded contact shadows under every standing actor */
    RUN.enemies.forEach(function (e) { if (e.dead || e.spawnT > 0.3) return; drawShadow(ctx, e.x, e.boss ? L.gy + (L.port ? 3 : 2) : L.gy, 15 * L.sc * (e.boss ? 1.9 : (e.gold ? 1.15 : 1)), e.spawnT > 0 ? 0.4 : 0.9); });
    drawShadow(ctx, RUN.P.x, L.gy, 15 * L.sc, RUN.P.onGround ? 0.9 : 0.5);
    /* actors sorted by depth */
    var list = RUN.enemies.slice(); list.push(RUN.P);
    list.sort(function (a, b) { return (a.y - b.y) || (a === RUN.P ? 1 : -1); });
    list.forEach(function (e) { if (e === RUN.P) drawPlayer(ctx, e, L, t); else drawEnemy(ctx, e, L, t); });
    ctx.restore();
    if (RUN.ph === 'play' && RUN.flash > 0 && Math.floor(RUN.flash * 20) % 2) { ctx.globalAlpha = 0.22; R(ctx, 0, 0, L.vw, L.H, '#e85d04'); ctx.globalAlpha = 1; }
    /* docked result ribbon replaces the HUD on clear or loss */
    if (RUN.ph === 'win' || RUN.ph === 'lose') {
      var spec;
      if (RUN.ph === 'win') {
        var rw = RUN.reward || { gold: 0, hoard: 0 };
        spec = { title: 'FORT RAID BROKEN - FORT VAULT CLAIMED',
          line2: '+' + rw.gold + ' PERSONAL +' + rw.hoard + ' HOARD +350 GUILD XP FORT VAULT',
          portLines: ['+' + rw.gold + ' PERSONAL +' + rw.hoard + ' HOARD', '+350 GUILD XP FORT VAULT'],
          note: rw.curse ? Extras.curseName(rw.curse) + ' ON DECK!' : 'THE FORT VAULT CHEST IS LASHED TO THE DECK.', bad: !!rw.curse,
          buttons: [{ label: 'CONTINUE', primary: true, fn: function () { Extras.close('play'); } }] };
      } else {
        spec = { title: 'YOUR CREW DRAGGED YOU BACK TO THE BOAT',
          line2: 'THE FORT CAPTAIN STILL HOLDS THE GATE. THE CLOUD WAITS.', note: '',
          buttons: [{ label: 'RETRY', primary: true, fn: retry }, { label: 'WITHDRAW', primary: false, fn: function () { withdraw(); } }] };
      }
      RUN.rib = window.Horizon.ribbon(ctx, L, spec, hot);
      return;
    }
    /* HUD: fort + objective left, LIFE pips right, Fort Captain bar, wave banner, wave strip, prompt */
    var fit = function (s, px, sc) { return (window.Viewport && Viewport.fitText) ? Viewport.fitText(s, px, sc || 1) : s; };
    A.panel(ctx, 8, L.topY, L.foeW, L.hudH, 'dark');
    if (L.port) {
      A.text(ctx, 'FORT RAID', 16, L.topY + 5, { color: 'gold', align: 'left', scale: 2, shadow: 'dark' });
      A.text(ctx, fit(RUN.anchor, L.foeW - 24), 16, L.topY + 25, { color: 'white', align: 'left', scale: 1, shadow: 'dark' });
    } else {
      A.text(ctx, fit('FORT RAID - ' + RUN.anchor, L.foeW - 24), 16, L.topY + 5, { color: 'gold', align: 'left', scale: 1, shadow: 'dark' });
      A.text(ctx, fit(objective(), L.foeW - 24), 16, L.topY + 16, { color: 'white', align: 'left', scale: 1, shadow: 'dark' });
    }
    A.panel(ctx, L.lifeX, L.topY, L.lifeW, L.hudH, 'dark');
    A.text(ctx, 'LIFE', L.lifeX + 8, L.topY + (L.ts === 2 ? 13 : 11), { color: 'white', align: 'left', scale: L.ts, shadow: 'dark' });
    var pipY = L.topY + (L.ts === 2 ? 14 : 9), pipH = L.ts === 2 ? 12 : 11, P = RUN.P;
    for (var hh = 0; hh < L.n; hh++) {
      var ppx = L.lifeX + L.pipX0 + hh * L.pipStep;
      R(ctx, ppx - 1, pipY - 1, L.pipW + 2, pipH + 2, INK);
      R(ctx, ppx, pipY, L.pipW, pipH, hh < P.hp ? '#d4a84f' : '#3a1818');
      if (hh < P.hp) { R(ctx, ppx, pipY, L.pipW, 2, '#f0d089'); R(ctx, ppx, pipY + pipH - 3, L.pipW, 3, '#8a6a22'); }
      else R(ctx, ppx, pipY, L.pipW, 1, '#241010');
    }
    var boss = bossOf(), by = L.topY + L.hudH + 6;
    if (boss) {
      A.panel(ctx, 8, by, L.foeW, 22, 'dark');
      A.text(ctx, 'FORT CAPTAIN', 16, by + 4, { color: 'red', align: 'left', scale: 1, shadow: 'dark' });
      R(ctx, 16, by + 14, L.foeW - 24, 4, '#0c141c');
      var bw5 = Math.max(1, Math.round((L.foeW - 24) * Math.max(0, boss.hp) / boss.maxHp));
      R(ctx, 16, by + 14, bw5, 3, '#d4a84f'); R(ctx, 16, by + 14, bw5, 1, '#f0d089');
      by += 28;
    }
    if (RUN.waveMsgT > 0 && RUN.waveMsg) {
      var wmw = (A.textWidth ? Art.textWidth(RUN.waveMsg) : RUN.waveMsg.length * 6) + 24, bw3 = Math.min(L.vw - 16, wmw);
      A.panel(ctx, Math.round((L.vw - bw3) / 2), by, bw3, 18, 'hud');
      A.text(ctx, RUN.waveMsg, Math.round(L.vw / 2), by + 5, { color: 'gold', align: 'center', scale: 1, shadow: 'dark' });
    }
    var bx = L.bx, bw4 = L.barW;
    A.panel(ctx, bx - 8, L.barY, bw4 + 16, 20, 'dark');
    R(ctx, bx, L.barY + 6, bw4, 8, '#0c141c');
    var segW = Math.round((bw4 - 8) / 3);
    for (var w = 0; w < 3; w++) {
      var sxw = bx + 2 + w * (segW + 2), done = w < RUN.wave - 1, cur = w === RUN.wave - 1;
      var fillW = done ? segW : cur ? Math.round(segW * RUN.waveFrac) : 0;
      if (fillW > 0) { R(ctx, sxw, L.barY + 7, fillW, 6, done ? '#52b788' : '#e85d04'); R(ctx, sxw, L.barY + 7, fillW, 1, done ? '#8fe3b8' : '#ffb347'); }
    }
    var prH = L.port ? 22 : 16, prW = Math.min(L.vw - 24, L.port ? bw4 + 8 : 300), prX = Math.round((L.vw - prW) / 2);
    A.panel(ctx, prX, L.promptY, prW, prH, 'parch');
    var hint = (window.Viewport && Viewport.hint) ? Viewport.hint('LEFT/RIGHT: MOVE   [A]: SLASH   [B]: JUMP', 'PAD: MOVE  A: SLASH  B: JUMP') : 'LEFT/RIGHT: MOVE';
    var psc = L.port ? 2 : 1, ptxt = (RUN.msgT > 0 && RUN.msg) ? fit(RUN.msg, prW - 12, psc) : fit(hint, prW - 12, psc);
    A.text(ctx, ptxt, Math.round(L.vw / 2), L.promptY + (L.port ? 4 : 5), { color: 'ink', align: 'center', scale: psc, shadow: null });
    /* canvas touch zones (phones use the DOM pad; desktop mouse/touch can tap the arena) */
    var zy = L.floorY, zh = L.floorEnd - L.floorY;
    hot.push({ x: 0, y: zy, w: Math.round(L.vw * 0.34), h: zh, fn: function () { FR.nav('left'); } });
    hot.push({ x: Math.round(L.vw * 0.66), y: zy, w: L.vw - Math.round(L.vw * 0.66), h: zh, fn: function () { FR.nav('right'); } });
    hot.push({ x: Math.round(L.vw * 0.34), y: zy, w: Math.round(L.vw * 0.32), h: zh, fn: function () { FR.A(); } });
  };
  function objective() {
    if (RUN.wave >= 3) return 'CLEAR THE FORT CAPTAIN';
    return 'WAVE ' + Math.max(1, RUN.wave) + ' OF 3';
  }
  function bossOf() { for (var i = 0; i < RUN.enemies.length; i++) if (RUN.enemies[i].boss && !RUN.enemies[i].dead) return RUN.enemies[i]; return null; }
  /* ------------------------------------------------------------ run state, waves, combat, reward handoff */
  function makePlayer(L) {
    return { x: L.cx, y: L.gy, vy: 0, vx: 0, kb: 0, onGround: true, face: 1, anim: 0, hp: 3, maxHp: 3, inv: 0.8, atk: 0, atkCd: 0, atkHit: false, hurt: 0 };
  }
  function say(msg, t) { RUN.msg = msg; RUN.msgT = t || 1.2; }
  function beginWave(n, L) {
    var Wv = WAVES[n - 1], sc = L.sc, gx0 = L.pad + 18 * sc, gx1 = L.vw - L.pad - 18 * sc;
    RUN.wave = n; RUN.waveClear = false; RUN.waveGap = 0; RUN.enemies = []; RUN.rib = null;
    function add(xf, boss, gold, hp, spd) {
      var x = clamp(Math.round(L.vw * xf), gx0, gx1);
      RUN.enemies.push({ x: x, y: L.gy, vx: 0, face: -1, hp: hp, maxHp: hp, gold: !!gold, boss: !!boss, stun: 0, hitT: 0, dead: false, deadT: 0, spawnT: 0.45, seed: RUN.enemies.length * 7 + n * 3, spd: spd, touch: (boss ? 18 : 13) * sc, x0: gx0, x1: gx1 });
      RUN.dust.push({ x: x, y: L.gy, t: 0.5, a: RUN.enemies.length * 1.7 });
    }
    if (Wv.boss) {
      add(Wv.x[0], true, true, 10, 20 * sc);
      for (var k = 0; k < Wv.count; k++) add(Wv.x[k + 1], false, false, 2, 46 * sc);
    } else {
      for (var i = 0; i < Wv.count; i++) { var isGold = i === Wv.gold; add(Wv.x[i], false, isGold, isGold ? 4 : 2, (isGold ? 38 : 48) * sc); }
    }
    RUN.waveTotal = RUN.enemies.length; RUN.waveAlive = RUN.waveTotal; RUN.waveFrac = 1;
    RUN.waveMsg = 'WAVE ' + n + ' OF 3 - ' + Wv.name; RUN.waveMsgT = 1.9;
    sfx('error');
  }
  function slashHit(L) {
    var P = RUN.P, sc = L.sc, reach = 36 * sc, dmg = 2 + ((window.Game && Game.g && Game.g.upgrades && Game.g.upgrades.cutlass) ? 1 : 0);
    RUN.enemies.forEach(function (e) {
      if (e.dead || e.spawnT > 0) return;
      var front = (e.x - P.x) * P.face;
      if (front > -8 * sc && front < reach + (e.boss ? 12 * sc : 0) && Math.abs(e.y - P.y) < 28 * sc) damageEnemy(e, dmg, P.face);
    });
  }
  function damageEnemy(e, dmg, dir) {
    if (e.dead) return;
    e.hp -= dmg; e.stun = e.boss ? 0.44 : 0.3; e.hitT = 0.18; e.vx = (dir || 1) * (e.boss ? 40 : 110);
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; RUN.shake = 3; sfx('clunk');
      say(e.boss ? 'THE FORT CAPTAIN FALLS!' : (e.gold ? 'GOLD BRUTE BROKEN!' : 'SKELETON BROKEN!'), 1.1);
    } else sfx('sword');
  }
  function hurtPlayer(e) {
    var P = RUN.P;
    if (P.inv > 0 || RUN.ph !== 'play') return;
    if (window.Extras && Extras.fireImmune && Extras.fireImmune()) return;
    P.hp--; P.inv = 1.35; P.hurt = 0.4; P.kb = (P.x < e.x ? -1 : 1) * 170 * layout().sc;
    RUN.shake = 5; RUN.flash = 0.3; say('HIT!', 0.9); sfx('burn');
    if (P.hp <= 0) lose();
  }
  function lose() { RUN.ph = 'lose'; RUN.flash = 0; RUN.hold.left = RUN.hold.right = false; RUN.rib = null; sfx('error'); }
  function win() {
    if (RUN.ph === 'win') return;
    RUN.ph = 'win'; RUN.hold.left = RUN.hold.right = false; RUN.rib = null;
    RUN.reward = window.Horizon.fortReward(RUN.fort);
    /* fort raid clear can surface a hidden gun variant find into the history ledger */
    try { if (window.GunVariants && GunVariants.grantFind) { var gf = GunVariants.grantFind('raid', RUN.fort ? (RUN.fort.id || 1) : 1); if (gf) RUN.gunFind = gf.name; } } catch (e) { }
    /* co-primary blade parity: raid clears also surface a hidden sword variant find */
    try { if (window.SwordVariants && SwordVariants.grantFind) { var sf = SwordVariants.grantFind('raid', RUN.fort ? (RUN.fort.id || 1) : 1); if (sf) RUN.swordFind = sf.name; } } catch (e) { }
  }
  function retry() {
    if (!RUN || RUN.ph !== 'lose') return;
    var L = layout();
    RUN.ph = 'play'; RUN.P = makePlayer(L); RUN.t = 0; RUN.shake = 0; RUN.flash = 0; RUN.msg = ''; RUN.msgT = 0; RUN.rib = null; RUN.dust = [];
    beginWave(1, L);
  }
  function withdraw() {
    if (RUN && window.Horizon && Horizon.settleFortCloud) Horizon.settleFortCloud(RUN.fort);
    Extras.close('play');
  }

  FR.open = function (o) {
    var s = S(), e = s.we, L = layout();
    var fortId = (o && o.fort) || (e && e.kind === 'fort' && e.fort) || null;
    var isl = (window.Horizon && Horizon.findFort) ? Horizon.findFort(fortId) : null;
    if (!isl && fortId && window.World && World.islands) {
      /* legacy saves may carry a display name instead of the fort id: match it before falling back */
      for (var i = 0; i < World.islands.length; i++) { var it = World.islands[i]; if (it && !it.decor && it.kind === 'fort' && it.name === fortId) { isl = it; break; } }
    }
    if (!fortId && isl) fortId = isl.id;
    var anchor = (isl && isl.name) || (o && o.anchor) || (e && e.kind === 'fort' && e.anchor) || 'SKELETON FORT';
    RUN = { fort: fortId, anchor: String(anchor).toUpperCase(), t: 0, ph: 'play', wave: 0, waveClear: false, waveGap: 0, waveAlive: 0, waveTotal: 0, waveFrac: 1,
      waveMsg: '', waveMsgT: 0, msg: '', msgT: 0, shake: 0, flash: 0, reward: null, rib: null, hold: { left: false, right: false }, holdT: { left: 0, right: 0 },
      dust: [], enemies: [], bg: null, bgKey: '', P: makePlayer(L) };
    beginWave(1, L);
  };
  FR.close = function () {
    /* dismissal cleanup: a cloud left behind stays pinned to its fort; a won raid already cleared its cloud */
    if (RUN && RUN.ph === 'lose' && window.Horizon && Horizon.settleFortCloud) Horizon.settleFortCloud(RUN.fort);
    RUN = null;
  };
  FR.A = function () {
    if (!RUN) return;
    if (RUN.ph === 'win') { Extras.close('play'); return; }
    if (RUN.ph === 'lose') { retry(); return; }
    var P = RUN.P;
    if (!P || P.atkCd > 0) return;
    P.atk = 0.22; P.atkCd = 0.4; P.atkHit = false; sfx('sword');
  };
  FR.B = function () {
    if (!RUN) return;
    if (RUN.ph === 'win') { Extras.close('play'); return; }
    if (RUN.ph === 'lose') { withdraw(); return; }
    var P = RUN.P, L = layout();
    if (P && P.onGround) { P.vy = -320 * L.sc; P.onGround = false; sfx('step_wood'); }
  };
  FR.nav = function (d) {
    if (!RUN || RUN.ph !== 'play') return;
    if (d === 'left' || d === 'right') { RUN.hold[d] = true; RUN.holdT[d] = 0.3; }
    else if (d === 'up') FR.B();
  };
  FR.back = function () {
    if (!RUN) return;
    if (RUN.ph === 'play') { say('NO RETREAT! BREAK THE GARRISON FIRST.', 1.4); sfx('error'); }
    else if (RUN.ph === 'lose') withdraw();
    else Extras.close('play');
  };
  FR.update = function (dt) {
    if (!RUN) return;
    dt = Math.min(0.05, dt || 0.016);
    RUN.t += dt;
    RUN.shake = Math.max(0, RUN.shake - dt * 18); RUN.flash = Math.max(0, RUN.flash - dt);
    RUN.waveMsgT = Math.max(0, RUN.waveMsgT - dt); RUN.msgT = Math.max(0, RUN.msgT - dt);
    if (RUN.dust.length) { RUN.dust.forEach(function (d) { d.t -= dt; }); RUN.dust = RUN.dust.filter(function (d) { return d.t > 0; }); }
    if (RUN.ph !== 'play') return;
    var L = layout(), P = RUN.P, sc = L.sc;
    ['left', 'right'].forEach(function (d) { if (RUN.hold[d]) { RUN.holdT[d] -= dt; if (RUN.holdT[d] <= 0) RUN.hold[d] = false; } P['v' + d] = RUN.hold[d]; });
    var dir = (RUN.hold.right ? 1 : 0) - (RUN.hold.left ? 1 : 0);
    if (dir) { P.vx = dir * 86 * sc; P.face = dir; P.anim += dt * 9; } else { P.vx *= 0.65; P.anim = 0; }
    var kd = 520 * sc * dt;
    if (P.kb > 0) P.kb = Math.max(0, P.kb - kd); else if (P.kb < 0) P.kb = Math.min(0, P.kb + kd);
    P.x = clamp(P.x + (P.vx + P.kb) * dt, 14 * sc, L.vw - 14 * sc);
    P.inv = Math.max(0, P.inv - dt); P.hurt = Math.max(0, P.hurt - dt); P.atkCd = Math.max(0, P.atkCd - dt);
    if (P.atk > 0) { P.atk = Math.max(0, P.atk - dt); if (!P.atkHit) { P.atkHit = true; slashHit(L); } }
    if (!P.onGround) { P.vy += 900 * sc * dt; P.y += P.vy * dt; if (P.y >= L.gy) { P.y = L.gy; P.vy = 0; P.onGround = true; } }
    else P.y = L.gy;
    var alive = 0;
    RUN.enemies.forEach(function (e) {
      e.y = L.gy;
      if (e.dead) { e.deadT += dt; return; }
      alive++;   /* rising skeletons still count: a wave clears only when every enemy is dead */
      if (e.spawnT > 0) { e.spawnT = Math.max(0, e.spawnT - dt); return; }
      e.hitT = Math.max(0, e.hitT - dt); e.stun = Math.max(0, e.stun - dt);
      var dx = P.x - e.x;
      if (Math.abs(dx) > 2 * sc) { e.face = dx > 0 ? 1 : -1; if (e.stun <= 0) e.vx = e.face * e.spd; }
      if (e.stun > 0) e.vx *= 0.82;
      e.x = clamp(e.x + e.vx * dt, e.x0, e.x1);
      if (P.inv <= 0 && Math.abs(e.x - P.x) < e.touch + 4 * sc && Math.abs(e.y - P.y) < 30 * sc) hurtPlayer(e);
    });
    RUN.waveAlive = alive; RUN.waveFrac = RUN.waveClear ? 0 : clamp(alive / Math.max(1, RUN.waveTotal), 0, 1);
    if (alive === 0 && !RUN.waveClear) {
      RUN.waveClear = true; RUN.waveGap = RUN.wave >= 3 ? 0.75 : 1.05;
      if (RUN.wave >= 3) { RUN.waveMsg = 'THE FORT CAPTAIN FALLS!'; RUN.waveMsgT = 1.0; }
      else { RUN.waveMsg = 'WAVE ' + RUN.wave + ' CLEARED'; RUN.waveMsgT = 1.0; sfx('coin'); }
    }
    if (RUN.waveClear) {
      RUN.waveGap -= dt;
      if (RUN.waveGap <= 0) {
        if (RUN.wave >= 3) win();
        else if (RUN.wave === 2 && window.Minigame && Minigame.openBoss) startFortBoss();
        else { beginWave(RUN.wave + 1, L); P.hp = RUN.wave === 2 ? Math.min(P.maxHp, P.hp + 1) : P.maxHp; }
      }
    }
  };
  /* the fort captain steps out of the keep after wave 2: Gungeon-grade boss arena, then win or lose */
  function startFortBoss() {
    if (!RUN) return;
    RUN.boss = 1; RUN.bossWin = 0; RUN.hold.left = false; RUN.hold.right = false;
    try {
      Minigame.openBoss({
        variant: 'gilded', region: 'ancient', biome: 'ancient', name: 'THE FORT CAPTAIN', reward: 180,
        onWin: function () { RUN.bossWin = 1; return 180; },
        onLose: function () { RUN.bossWin = 0; },
        onClose: function () {
          if (!RUN) return;
          RUN.boss = 0;
          if (RUN.bossWin) { RUN.bossWin = 0; RUN.wave = 3; RUN.waveMsg = 'THE FORT CAPTAIN FALLS!'; RUN.waveMsgT = 1.0; win(); }
          else lose();
        }
      });
    } catch (e) { RUN.boss = 0; beginWave(3, layout()); }
  }
  function info() {
    if (!RUN) return null;
    var L = layout(), P = RUN.P, boss = bossOf();
    return { mode: 'fortwave', onFoot: true, kind: 'fort', ph: RUN.ph, wave: RUN.wave, waveMax: 3, waveAlive: RUN.waveAlive, waveTotal: RUN.waveTotal, t: RUN.t,
      hp: P.hp, hpMax: P.maxHp, fort: RUN.fort, anchor: RUN.anchor,
      player: { x: Math.round(P.x), y: Math.round(P.y), face: P.face, atk: +P.atk.toFixed(3), inv: +P.inv.toFixed(2), onGround: P.onGround },
      enemies: RUN.enemies.map(function (e) { return { x: Math.round(e.x), y: Math.round(e.y), hp: e.hp, maxHp: e.maxHp, dead: !!e.dead, gold: !!e.gold, boss: !!e.boss, spawnT: +(e.spawnT || 0).toFixed(2), touch: e.touch }; }),
      boss: boss ? { x: Math.round(boss.x), hp: boss.hp, maxHp: boss.maxHp } : null,
      reward: RUN.reward ? { gold: RUN.reward.gold, hoard: RUN.reward.hoard, curse: RUN.reward.curse, tier: RUN.reward.tier, vault: RUN.reward.vault } : null,
      vw: L.vw, vh: L.vh, port: L.port, land: L.land, skyH: L.skyH, wallBand: L.wallBand, floorY: L.floorY, floorEnd: L.floorEnd, gy: L.gy, sc: L.sc,
      hud: { foe: { x: 8, y: L.topY, w: L.foeW, h: L.hudH }, life: { x: L.lifeX, y: L.topY, w: L.lifeW, h: L.hudH, inScreen: L.lifeX >= 0 && L.lifeX + L.lifeW <= L.vw }, bar: { x: L.bx - 8, y: L.barY, w: L.barW + 16, h: 20 }, promptY: L.promptY },
      ribbon: RUN.rib || null, msg: RUN.msg, waveMsg: RUN.waveMsgT > 0 ? RUN.waveMsg : '' };
  }
  Extras.register('fortwave', FR);
  window.FortRaid = { info: info, open: function (o) { Extras.open('fortwave', o || {}); }, startBoss: function () { startFortBoss(); } };
})();
