/* Keg Lords — The Glorious Sea Dog Arena at K-11.
   A repeatable wave challenge built on the shared Legend arena engine.
   Flat pixel rects in brass, bone and steel; no gradients, no external art. */
(function () {
  'use strict';
  var U = Extras.util, R = U.R, T = U.T, sfx = U.sfx, toast = U.toast, clamp = U.clamp;
  var W = 480, H = 320;
  var BRASS = '#d4a84f', BONE = '#efe3c6', STEEL = '#9aa7b2', INK = '#14100d', DARK = '#24160e';
  var CHAMPS = [
    { name: 'THE DOCKYARD BRUISER', coat: '#5a3a1c', coat2: '#2a1a0c', skin: '#c98a5c', trim: BRASS },
    { name: 'THE RUM-SOAKED BRAWLER', coat: '#7a1f22', coat2: '#3a0f10', skin: '#a56a3f', trim: BONE },
    { name: 'THE TATTOOED CORSAIR', coat: '#1d6f8b', coat2: '#0e2e36', skin: '#d49a68', trim: BRASS },
    { name: 'THE SALT-STAINED VETERAN', coat: '#4a5366', coat2: '#222a36', skin: '#e0b088', trim: BONE },
    { name: 'THE GOLDEN SEA DOG', coat: '#c9973f', coat2: '#7a5a1e', skin: '#e0ac69', trim: '#fff3b0' }
  ];
  var A = null;
  var SEA = { overWorld: false };

  function lanes() { return (window.LegendArena && LegendArena.LANE_Y) || [150, 204, 258]; }
  function offset() {
    var V = window.Viewport;
    if (!V || !V.mobile) return { x: 0, y: 0 };
    return { x: Math.max(0, Math.round((V.w - W) / 2)), y: Math.max(0, Math.round((V.h - H) / 2)) };
  }
  function art(ctx, s, x, y, col, al, sc) {
    col = col || BONE;
    Art.text(ctx, s, x, y, {
      color: col, align: al || 'left', scale: sc || 1,
      shadow: (col === 'ink' || col === 'brown') ? null : 'dark'
    });
  }
  function button(ctx, hot, x, y, w, h, label, fn, col, kind) {
    Art.panel(ctx, x, y, w, h, kind || 'dark');
    art(ctx, label, x + Math.round(w / 2), y + Math.floor((h - 7) / 2), col || 'gold', 'center');
    var o = offset();
    hot.push({ x: x + o.x, y: y + o.y, w: w, h: h, fn: fn });
  }
  function rankFor(p) {
    return p >= 500 ? 'SEA DOG CHAMPION' : p >= 260 ? 'RING VETERAN' : p >= 100 ? 'SAND BRAWLER' : p >= 30 ? 'RING REGULAR' : 'FRESH CHALLENGER';
  }

  /* ------------------------------------------------------------ arena art */
  function backdrop(ctx, t) {
    R(ctx, 0, 0, W, H, INK);
    R(ctx, 0, 0, W, 122, DARK);
    for (var x = 0; x < W; x += 32) { R(ctx, x, 16, 1, 106, '#1a0f09'); R(ctx, x + 2, 16, 2, 106, '#3a2416'); }
    R(ctx, 0, 0, W, 10, '#0e0906'); R(ctx, 0, 10, W, 5, '#5a3a1c'); R(ctx, 0, 15, W, 2, '#2f1a0d');
    R(ctx, 72, 0, 8, 122, '#4a2f1a'); R(ctx, 400, 0, 8, 122, '#4a2f1a');
    /* hanging cloth banners with a bone-and-brass sea dog crest */
    var cols = ['#7a1f22', BRASS, '#2f5d6b', '#7a1f22', BRASS, '#2f5d6b'];
    for (var b = 0; b < 6; b++) {
      var bx = 22 + b * 76, by = 22, bw = 46, bh = 56;
      R(ctx, bx - 2, by - 2, bw + 4, bh + 4, '#0e0906');
      R(ctx, bx, by, bw, bh, cols[b]);
      R(ctx, bx, by, bw, 3, '#0e0906'); R(ctx, bx, by + bh - 6, bw, 2, '#0e0906');
      for (var n = 0; n < 4; n++) R(ctx, bx + n * 10 + 6, by + bh, 8, 3, cols[b]);
      var cx = bx + 23, cy = by + 24;
      R(ctx, cx - 9, cy - 8, 18, 14, INK); R(ctx, cx - 7, cy - 10, 14, 16, BONE);
      R(ctx, cx - 5, cy - 5, 4, 4, INK); R(ctx, cx + 1, cy - 5, 4, 4, INK);
      R(ctx, cx - 2, cy + 1, 4, 3, INK);
      R(ctx, cx + 8, cy - 4, 4, 9, BRASS); R(ctx, cx + 6, cy - 6, 3, 3, BRASS);
    }
    /* lantern row */
    for (var l = 0; l < 4; l++) {
      var lx = 78 + l * 108, ly = 20 + (l % 2) * 2;
      R(ctx, lx, ly - 10, 2, 8, '#0e0906');
      R(ctx, lx - 6, ly, 14, 16, '#0e0906'); R(ctx, lx - 4, ly + 2, 10, 12, '#ffcf6b');
      R(ctx, lx - 2, ly + 4, 6, 8, '#fff3b0'); R(ctx, lx - 6, ly + 16, 14, 3, BRASS);
      if (Math.sin(t * 3 + l) > 0.2) R(ctx, lx - 1, ly + 6, 2, 3, '#ffffff');
    }
    /* crowd silhouettes behind the ropes */
    for (var row = 0; row < 2; row++) {
      var cy2 = 88 + row * 16;
      for (var c = 0; c < 17; c++) {
        var hx = 6 + c * 29 + (row ? 13 : 0), hy = Math.round(cy2 + Math.sin(t * 2 + c * 0.9 + row) * 1.5);
        R(ctx, hx + 4, hy + 8, 16, 16, '#120c09');
        R(ctx, hx + 6, hy + 1, 12, 11, row ? '#3a2b26' : '#2c211d');
        R(ctx, hx + 9, hy + 4, 2, 2, '#0e0906'); R(ctx, hx + 14, hy + 4, 2, 2, '#0e0906');
        if ((c + row) % 4 === 0) R(ctx, hx + 12, hy + 9, 3, 2, '#6a5a50');
      }
    }
    /* ring apron, sand floor, lane grooves */
    R(ctx, 0, 120, W, 10, '#0e0906'); R(ctx, 0, 122, W, 3, BRASS);
    R(ctx, 0, 130, W, 168, '#6d4a24');
    R(ctx, 0, 130, W, 14, '#8a6332'); R(ctx, 0, 130, W, 2, BRASS);
    R(ctx, 10, 144, W - 20, 152, '#b08a4f');
    R(ctx, 10, 144, W - 20, 4, '#8a6332');
    for (var sy = 148; sy < 296; sy += 24) {
      R(ctx, 10, sy, W - 20, 12, '#a57f48');
      for (var sx = 14 + ((sy / 24) & 1) * 8; sx < W - 14; sx += 16) R(ctx, sx, sy + 5, 6, 2, '#96713f');
    }
    lanes().forEach(function (ly) {
      R(ctx, 28, ly + 28, W - 56, 2, '#6d4a24');
      for (var k = 0; k < 8; k++) R(ctx, 40 + k * 52, ly + 30, 22, 1, '#c9a35f');
      R(ctx, 14, ly - 22, 6, 46, '#3a2416'); R(ctx, 14, ly - 22, 2, 46, BRASS);
      R(ctx, W - 20, ly - 22, 6, 46, '#3a2416'); R(ctx, W - 20, ly - 22, 2, 46, BRASS);
    });
    /* corner posts, ropes and flat dither shadow */
    for (var px = 0; px < 2; px++) {
      var pxx = px ? W - 12 : 4;
      R(ctx, pxx, 132, 8, 164, '#3a2416'); R(ctx, pxx + 2, 132, 3, 164, '#6d4a24');
      R(ctx, pxx - 3, 128, 14, 8, INK); R(ctx, pxx - 1, 130, 10, 4, BRASS);
    }
    for (var yy = 0; yy < 16; yy++) for (var xx = 0; xx < 16 - yy; xx++) {
      R(ctx, xx * 2 + yy, 142 + yy * 2, 2, 2, '#8a6332');
      R(ctx, W - 2 - xx * 2 - yy, 142 + yy * 2, 2, 2, '#8a6332');
    }
    for (var rr = 0; rr < 44; rr++) {
      R(ctx, 22 + rr * 10, 130, 6, 1, rr % 2 ? '#c9a35f' : '#8a6332');
      R(ctx, 22 + rr * 10, 296, 6, 1, rr % 2 ? '#8a6332' : '#6d4a24');
    }
  }

  function heart(ctx, x, y, on) {
    var c1 = on ? '#c2351a' : '#3a2416', c2 = on ? '#ff6b5a' : '#24160e';
    R(ctx, x + 1, y, 2, 1, c1); R(ctx, x + 5, y, 2, 1, c1);
    R(ctx, x, y + 1, 8, 3, c1); R(ctx, x + 1, y + 4, 6, 2, c1);
    R(ctx, x + 2, y + 6, 4, 1, c1); R(ctx, x + 3, y + 7, 2, 1, c1);
    if (on) { R(ctx, x + 1, y + 1, 2, 2, c2); R(ctx, x + 5, y + 1, 1, 1, c2); }
  }

  function drawBoss(ctx, x, y, t, ch, stunned) {
    var bob = stunned ? 2 : Math.round(Math.sin(t * 2.2) * 2);
    var oy = y + bob;
    R(ctx, x - 26, y + 18, 52, 5, 'rgba(20,16,13,.35)');
    R(ctx, x - 22, oy - 6, 12, 26, INK); R(ctx, x - 20, oy - 6, 8, 24, ch.coat2);
    R(ctx, x + 10, oy - 6, 12, 26, INK); R(ctx, x + 12, oy - 6, 8, 24, ch.coat2);
    R(ctx, x - 24, oy - 40, 48, 38, INK); R(ctx, x - 22, oy - 38, 44, 34, stunned ? '#6c7c8a' : ch.coat);
    R(ctx, x - 22, oy - 38, 44, 5, ch.trim); R(ctx, x - 22, oy - 12, 44, 4, ch.coat2);
    R(ctx, x - 22, oy - 20, 44, 5, INK); R(ctx, x - 4, oy - 21, 8, 7, BRASS);
    R(ctx, x - 34, oy - 34, 12, 26, INK); R(ctx, x - 32, oy - 32, 8, 22, ch.coat2);
    R(ctx, x + 22, oy - 34, 12, 26, INK); R(ctx, x + 24, oy - 32, 8, 22, ch.coat2);
    R(ctx, x - 35, oy - 14, 13, 10, INK); R(ctx, x - 33, oy - 12, 9, 6, ch.skin);
    R(ctx, x + 22, oy - 14, 13, 10, INK); R(ctx, x + 24, oy - 12, 9, 6, ch.skin);
    R(ctx, x - 13, oy - 62, 26, 25, INK); R(ctx, x - 11, oy - 60, 22, 21, ch.skin);
    R(ctx, x - 11, oy - 60, 22, 6, stunned ? '#7a2a22' : ch.coat2);
    R(ctx, x - 11, oy - 55, 22, 2, ch.trim);
    R(ctx, x - 8, oy - 51, 5, 3, INK); R(ctx, x + 3, oy - 51, 5, 3, INK);
    R(ctx, x - 8, oy - 49, 2, 2, BONE); R(ctx, x + 4, oy - 49, 2, 2, BONE);
    R(ctx, x - 7, oy - 44, 14, 6, ch.coat2); R(ctx, x - 4, oy - 43, 8, 2, '#3a2416');
    if (!stunned) { R(ctx, x - 16, oy - 46, 6, 3, BRASS); R(ctx, x + 10, oy - 46, 6, 3, BRASS); }
    if (stunned) {
      for (var s = 0; s < 3; s++) {
        var a = t * 5 + s * 2.1, sx = x + Math.round(Math.cos(a) * 18), sy = oy - 68 + Math.round(Math.sin(a) * 4);
        R(ctx, sx - 2, sy - 1, 4, 2, BONE); R(ctx, sx - 1, sy - 2, 2, 4, BONE);
      }
    }
  }

  /* ------------------------------------------------------------ screens */
  function drawFight(ctx, hot) {
    backdrop(ctx, A.t);
    var ly = lanes();
    /* top band stays between the wave card (left) and the pause/mute buttons (right) */
    Art.panel(ctx, 6, 6, 206, 30, 'dark');
    art(ctx, 'WAVE ' + A.wave, 14, 11, 'gold');
    art(ctx, A.champ ? A.champ.name : 'ARENA BRAWLER', 14, 21, 'steel');
    for (var h = 0; h < 3; h++) heart(ctx, 222 + h * 13, 14, h < A.hp);
    art(ctx, 'BEST ' + Extras.seadog().best + '  PRESTIGE ' + Extras.seadog().prestige, 400, 15, 'bone', 'right');
    /* boss health sits below the top-right controls; the wave card already names the champion */
    Art.panel(ctx, 326, 44, 148, 14, 'dark');
    var maxB = A.maxBhp || 6;
    R(ctx, 332, 48, 136, 6, '#0c0a08');
    R(ctx, 333, 49, Math.max(0, Math.round(134 * Math.max(0, A.bhp) / maxB)), 4, A.state === 'stunned' ? '#ffcf6b' : '#c2351a');
    button(ctx, hot, 6, 42, 78, 18, 'RETIRE', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');

    if (A.warn) A.warn.forEach(function (w) {
      if (ly[w.lane] === undefined) return;
      ctx.globalAlpha = 0.55;
      R(ctx, 22, ly[w.lane] - 24, W - 44, 54, Math.floor(w.t * 12) % 2 ? '#c1121f' : '#7a0c14');
      ctx.globalAlpha = 1;
      art(ctx, '!', 240, ly[w.lane] - 14, '#fff3b0', 'center', 2);
    });
    if (A.hits) A.hits.forEach(function (hh) { if (ly[hh.lane] !== undefined) R(ctx, 22, ly[hh.lane] - 10, W - 44, 26, '#fff275'); });
    var laneY = ly[A.lane] === undefined ? ly[1] : ly[A.lane];
    R(ctx, 22, laneY + 26, W - 44, 4, 'rgba(212,168,79,.45)');
    R(ctx, 22, laneY + 26, 62, 4, BRASS);

    R(ctx, 74, laneY + 24, 34, 5, 'rgba(20,16,13,.30)');
    drawBoss(ctx, 392, 204, A.t, A.champ || CHAMPS[0], A.stun > 0 && A.state === 'stunned');

    var px = 88, py = laneY;
    if (A.inv <= 0 || Math.floor(A.t * 14) % 2) {
      var fr = Art.pirate.right || Art.pirate.down;
      ctx.drawImage(fr[Math.floor(A.t * 7) % 4] || fr[0], 0, 0, 48, 64, px - 16, py - 39, 32, 40);
    }
    if (A.swing > 0) {
      R(ctx, px + 14, py - 18, 30, 3, '#f1f3f5'); R(ctx, px + 40, py - 21, 8, 2, '#ffffff'); R(ctx, px + 22, py - 16, 18, 1, STEEL);
    }
    if (A.state === 'stunned' && A.stun > 0) {
      Art.panel(ctx, 318, 76, 132, 20, 'parch');
      art(ctx, '[A] STRIKE!', 384, 82, 'ink', 'center');
      R(ctx, 392, 136, 4, 10, BRASS); R(ctx, 388, 146, 12, 3, BRASS);
    }

    if (A.parts) A.parts.forEach(function (q) { R(ctx, Math.round(q.x), Math.round(q.y), q.t > q.life * 0.6 ? 1 : 2, q.t > q.life * 0.6 ? 1 : 2, q.c); });
    if (A.flashT > 0) { ctx.globalAlpha = 0.25; R(ctx, 0, 0, W, H, '#c2351a'); ctx.globalAlpha = 1; }
    /* compact hint between the touch d-pad and action buttons */
    Art.panel(ctx, 148, 276, 184, 34, 'dark');
    art(ctx, '[A] STRIKE WHEN STUNNED', 240, 282, 'bone', 'center');
    art(ctx, 'UP/DOWN OR TAP A LANE', 240, 292, 'steel', 'center');
    art(ctx, 'TO DODGE', 240, 302, 'steel', 'center');
  }

  function drawWaveClear(ctx, hot) {
    backdrop(ctx, A.t);
    Art.panel(ctx, 106, 62, 268, 192, 'parch');
    art(ctx, 'WAVE ' + A.wave + ' CLEARED', 240, 74, 'ink', 'center');
    art(ctx, (A.champ ? A.champ.name : 'BRAWLER') + ' IS DOWN', 240, 89, 'brown', 'center');
    R(ctx, 112, 108, 26, 16, '#8a6332'); R(ctx, 116, 104, 18, 18, BRASS); R(ctx, 120, 108, 10, 10, '#fff3b0'); R(ctx, 124, 112, 3, 3, '#8a6332');
    art(ctx, '+' + (A.purseWave || 0) + ' GOLD', 148, 106, 'ink');
    art(ctx, '+' + (A.prestigeWave || 0) + ' SEA DOG PRESTIGE', 148, 121, 'ink');
    if (A.commendWave) art(ctx, '+1 SEA DOG COMMENDATION', 148, 136, 'brown');
    else art(ctx, 'COMMENDATION TOKEN EVERY 3RD WAVE', 148, 136, 'brown');
    R(ctx, 112, 152, 256, 1, '#8a7448');
    art(ctx, 'RUN PURSE ' + A.runGold + ' G   CAREER BEST WAVE ' + Extras.seadog().best, 240, 160, 'brown', 'center');
    art(ctx, 'NEXT WAVE HEALS 1 HEART. FALL AND YOU KEEP WHAT YOU WON.', 240, 174, 'brown', 'center');
    button(ctx, hot, 140, 188, 200, 26, 'NEXT WAVE  (WAVE ' + (A.wave + 1) + ')', function () { nextWave(); }, 'gold', 'wood');
    button(ctx, hot, 170, 222, 140, 20, 'LEAVE THE RING', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');
  }

  function drawBust(ctx, hot) {
    backdrop(ctx, A.t);
    Art.panel(ctx, 112, 68, 256, 180, 'parch');
    art(ctx, 'KNOCKED FROM THE RING', 240, 82, 'ink', 'center');
    art(ctx, (A.champ ? A.champ.name : 'THE BRAWLER') + ' TAKES THE WAVE', 240, 97, 'brown', 'center');
    art(ctx, 'YOU REACHED WAVE ' + A.wave + ' - CAREER BEST ' + Extras.seadog().best, 240, 120, 'brown', 'center');
    art(ctx, 'YOU KEEP ' + A.runGold + ' GOLD FROM THIS RUN', 240, 138, 'ink', 'center');
    art(ctx, 'PRESTIGE AND COMMENDATIONS ARE ALREADY YOURS', 240, 154, 'brown', 'center');
    button(ctx, hot, 150, 180, 180, 24, 'REMATCH', function () { startRun(); }, 'gold', 'wood');
    button(ctx, hot, 170, 212, 140, 20, 'BACK TO THE RING', function () { A.stage = 'hub'; sfx('ui'); }, 'gold');
  }

  function drawHub(ctx, hot) {
    backdrop(ctx, A.t);
    Art.panel(ctx, 68, 50, 344, 236, 'parch');
    art(ctx, 'GLORIOUS SEA DOG ARENA', 240, 60, 'ink', 'center', 2);
    art(ctx, 'K-11  -  THE OLD RING UNDER THE TAVERN', 240, 82, 'brown', 'center');
    R(ctx, 84, 96, 312, 1, '#8a7448');
    var sd = Extras.seadog();
    var rows = [
      ['BEST WAVE', String(sd.best)],
      ['WAVES CLEARED', String(sd.wave)],
      ['SEA DOG PRESTIGE', String(sd.prestige)],
      ['COMMENDATIONS', String(sd.commend)],
      ['ARENA GOLD EARNED', String(sd.gold)],
      ['RING RANK', rankFor(sd.prestige)]
    ];
    rows.forEach(function (row, i) {
      var yy = 104 + i * 11;
      art(ctx, row[0], 92, yy, 'brown');
      art(ctx, row[1], 388, yy, 'ink', 'right');
    });
    R(ctx, 84, 174, 312, 1, '#8a7448');
    art(ctx, 'EVERY WAVE PAYS GOLD, COMMENDATIONS AND SEA DOG PRESTIGE.', 240, 182, 'brown', 'center');
    art(ctx, 'FALL AND YOU KEEP WHAT YOU WON. THE BELL RESETS EVERY RUN.', 240, 194, 'brown', 'center');
    button(ctx, hot, 150, 208, 180, 26, 'ENTER THE RING', function () { startRun(); }, 'gold', 'wood');
    button(ctx, hot, 190, 244, 100, 18, 'LEAVE', function () { Extras.close(); }, 'gold');
  }

  /* ------------------------------------------------------------ run flow */
  function startRun() {
    if (!A) A = { stage: 'hub', t: 0, hp: 3, lane: 1, wave: 0, runGold: 0, runCommend: 0, _arena: null };
    var sd = Extras.seadog();
    sd.runs += 1;
    A.stage = 'fight'; A.wave = 0; A.runGold = 0; A.runCommend = 0; A.hp = 3; A.lane = 1;
    A.purseWave = 0; A.prestigeWave = 0; A.commendWave = 0;
    Extras.save();
    startWave(1);
    sfx('ui');
  }
  function startWave(n) {
    var ch = CHAMPS[(n - 1) % CHAMPS.length];
    var bhp = Math.min(12, 4 + Math.floor((n - 1) * 0.8));
    var idle = Math.max(0.65, 1.15 - n * 0.045);
    var first = Math.max(0.9, 1.45 - n * 0.04);
    var warnT = Math.max(0.55, 0.9 - n * 0.025);
    var stunT = Math.max(1.05, 1.6 - n * 0.04);
    A.champ = ch; A.wave = n; A.t = 0;
    A.hp = Math.min(3, A.hp + (n > 1 ? 1 : 0));
    LegendArena.init(A, {
      hp: A.hp, bhp: bhp, idle: idle, first: first, warn: warnT, stun: stunT,
      dmgInv: 1.2, doubleAt: Math.max(3, Math.floor(bhp * 0.5)), doubleChance: 0.5,
      lane: A.lane === undefined ? 1 : A.lane
    });
    A.maxBhp = bhp;
    A.stage = 'fight';
  }
  function nextWave() {
    if (!A) return;
    sfx('sail');
    startWave(A.wave + 1);
  }
  function clearWave() {
    var sd = Extras.seadog();
    var gold = 85 + A.wave * 45 + (A.wave % 5 === 0 ? 150 : 0);
    var prestige = 12 + A.wave * 4;
    var commend = A.wave % 3 === 0 ? 1 : 0;
    A.purseWave = gold; A.prestigeWave = prestige; A.commendWave = commend;
    A.runGold += gold; A.runCommend += commend;
    sd.wave += 1;
    if (A.wave > sd.best) {
      sd.best = A.wave;
      if (A.wave > 1 && window.Crew && Crew.logLine) Crew.logLine('K-11 LOGBOOK: NEW SEA DOG ARENA BEST, WAVE ' + A.wave + '.');
    }
    sd.prestige += prestige;
    sd.gold += gold;
    sd.commend += commend;
    sd.wins += 1;
    if (window.Crew && Crew.payout) Crew.payout(gold, 'arena'); else if (window.Crew && Crew.addPersonal) Crew.addPersonal(gold);
    if (window.Extras && Extras.stat) Extras.stat('arena', 1);
    if (window.Cmd && Cmd.bump) Cmd.bump('arena', 1);
    Extras.save();
    A.stage = 'wave_clear';
    sfx('chest');
    toast('WAVE ' + A.wave + ' CLEARED  +' + gold + ' GOLD', 'gold');
    if (commend) toast('SEA DOG COMMENDATION +1', 'teal');
  }
  function bust() {
    if (!A || A.stage !== 'fight') return;
    A.stage = 'bust';
    sfx('error');
    if (window.Crew && Crew.logLine && A.wave > 0) Crew.logLine('K-11 LOGBOOK: FELL AT WAVE ' + A.wave + ' IN THE RING. RUN PURSE ' + A.runGold + 'G.');
    Extras.save();
  }

  /* ------------------------------------------------------------ Extras mod API */
  SEA.open = function () {
    A = { stage: 'hub', t: 0, wave: 0, runGold: 0, runCommend: 0, hp: 3, lane: 1, champ: CHAMPS[0], _arena: null };
  };
  /* tactile feedback: 45 ms hit-stop, quantized 1-3 px shake and a small pool of square sparks */
  function juice(kind) {
    var big = kind === 'kill' || kind === 'hurt';
    A.shakeF = big ? 10 : 6; A.shakeAmp = big ? 3 : 2; A.stopT = big ? 0.06 : 0.045;
    A.parts = A.parts || [];
    var n = kind === 'kill' ? 18 : kind === 'hurt' ? 10 : 8;
    var ox = kind === 'hurt' ? 88 : 380, oy = (lanes()[A.lane === undefined ? 1 : A.lane] || 204) - 14;
    for (var i = 0; i < n && A.parts.length < 48; i++) {
      var a = Math.random() * 6.283, sp = 40 + Math.random() * 90;
      A.parts.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, t: 0, life: 0.35 + Math.random() * 0.25, c: kind === 'hurt' ? '#c2351a' : (i % 2 ? BRASS : BONE) });
    }
    if (kind === 'hurt') A.flashT = 0.18;
  }
  SEA.update = function (dt) {
    if (!A) return;
    A.t += dt;
    if (A.shakeF > 0) A.shakeF--;
    if (A.flashT > 0) A.flashT -= dt;
    if (A.parts) {
      A.parts.forEach(function (q) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; });
      A.parts = A.parts.filter(function (q) { return q.t < q.life; });
    }
    if (A.stopT > 0) { A.stopT -= dt; return; }
    if (A.stage === 'fight') {
      var hp0 = A.hp;
      LegendArena.update(A, dt);
      if (A.hp < hp0) juice('hurt');
      if (A.hp <= 0) bust();
    }
  };
  SEA.draw = function (ctx, g, hot) {
    if (!A) SEA.open();
    var o = offset(), V = window.Viewport;
    if (V && V.mobile) R(ctx, 0, 0, V.w, V.h, '#0b0806');
    ctx.save(); ctx.translate(o.x, o.y);
    if (A.stage === 'fight' || A.stage === 'wave_clear') { var sh = A.shakeF > 0 ? (A.shakeF & 1 ? A.shakeAmp : -A.shakeAmp) : 0; if (sh) ctx.translate(sh, 0); }
    if (A.stage === 'fight') drawFight(ctx, hot);
    else if (A.stage === 'wave_clear') drawWaveClear(ctx, hot);
    else if (A.stage === 'bust') drawBust(ctx, hot);
    else drawHub(ctx, hot);
    ctx.restore();
  };
  SEA.A = function () {
    if (!A) return;
    if (A.stage === 'hub') { startRun(); return; }
    if (A.stage === 'wave_clear') { nextWave(); return; }
    if (A.stage === 'bust') { startRun(); return; }
    if (A.stage === 'fight') {
      var r = LegendArena.strike(A);
      if (r === 'hit') { sfx('clunk'); juice('hit'); }
      else if (r === 'kill') { sfx('clunk'); juice('kill'); clearWave(); }
      else LegendArena.whiff(A);
    }
  };
  SEA.back = function () {
    if (!A) { Extras.close(); return; }
    if (A.stage === 'fight' || A.stage === 'wave_clear' || A.stage === 'bust') { A.stage = 'hub'; sfx('ui'); }
    else Extras.close();
  };
  SEA.B = SEA.back;
  SEA.nav = function (d) {
    if (A && A.stage === 'fight' && (d === 'up' || d === 'down')) { LegendArena.move(A, d); sfx('ui'); }
  };
  SEA.tap = function (x, y) {
    if (!A || A.stage !== 'fight') return;
    var o = offset(); x -= o.x; y -= o.y;
    if (x < 330) {
      if (y > 140 && y < 292) { A.lane = LegendArena.laneFor(y); sfx('ui'); }
    } else SEA.A();
  };

  Extras.register('seadog_arena', SEA);
  window.SeaDogArena = {
    open: function () { Extras.open('seadog_arena'); },
    dbg: function () { return A; },
    CHAMPS: CHAMPS
  };
})();
