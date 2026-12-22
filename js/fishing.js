/* Keg Lords — rail fishing, the fish bag and Seapost sales, and the below-deck galley.
   Thirty-two original species baked as dithered 4-tone pixel sprites, plus a 20% trophy variant. */
(function () {
  'use strict';
  var W = 480, H = 320;
  var X = null;
  function u() { return X || (X = Extras.util); }
  var R, T, disc, bands, btn, rnd, ri, clamp, sfx, toast;
  function bind() { var q = u(); R = q.R; T = q.T; disc = q.disc; bands = q.bands; btn = q.btn; rnd = q.rnd; ri = q.ri; clamp = q.clamp; sfx = q.sfx; toast = q.toast; }

  /* ------------------------------------------------------------ species table */
  var PAL = {
    crimson: ['#5a1414', '#9c2320', '#c93b2b', '#f2a07b'], sunburst: ['#a85a00', '#e8a317', '#f9c74f', '#fff3b0'],
    midnight: ['#0d1b2a', '#1d3557', '#3a5a8c', '#90e0ef'], umber: ['#3a2412', '#6b4226', '#8b5a2b', '#cbb37c'],
    biolume: ['#0b2b2b', '#127a6e', '#52e6c0', '#d6fff2'],
    olive: ['#2b3a14', '#5a7a2a', '#8fb04a', '#dfe8a8'], amber: ['#7a3a08', '#c2701a', '#f2a23a', '#ffe0a0'],
    raincloud: ['#2a3340', '#4f6275', '#7f95a8', '#c9d6e0'], bone: ['#6b5f4a', '#a89c82', '#d8cfb8', '#f4efe2'],
    tideglass: ['#0e5a6b', '#2ab3c9', '#8ae8f2', '#e8ffff'],
    sand: ['#6b5430', '#a8895a', '#d4b87f', '#f2e6c4'], sapphire: ['#0f2a6b', '#1f55c2', '#4f8ae8', '#bcd8ff'],
    mist: ['#4a5560', '#7d8a96', '#b0bcc6', '#e6edf2'], relic: ['#3a3a2a', '#6b6a3a', '#a8a454', '#e0dca0'],
    starlight: ['#1a1040', '#4a2c8c', '#9b7be8', '#f0e6ff'],
    russet: ['#4a1f0f', '#8a3f1f', '#c26a3a', '#f0b890'], dune: ['#7a6a3a', '#b8a45a', '#e0d08a', '#f8f0c8'],
    coral: ['#8a1f3f', '#d63f6a', '#f78fa8', '#ffe0e8'], mire: ['#1f2a14', '#3f5a24', '#6f8f3a', '#c0d88a'],
    abyssal: ['#050a14', '#102a44', '#1f5a84', '#6fd0f0'],
    cinder: ['#1a1210', '#4a3a34', '#7a6a60', '#ff9e1b'], shell: ['#5a3a2a', '#a8704a', '#e0a878', '#fff0d8'],
    magma: ['#4a0f08', '#c2351a', '#ff7a1a', '#ffe06a'], forsaken: ['#1a1428', '#3a2c5a', '#6a4c9a', '#d0b0ff'],
    emberlight: ['#3a1408', '#e85d04', '#ffba08', '#fff8c8'],
    frostfin: ['#17344a', '#3b7a9c', '#8ad0e8', '#f0fcff'], rimescale: ['#2a3f55', '#6a8fae', '#b8d4e8', '#ffffff'],
    aurora: ['#10304a', '#22a58c', '#7a6ae0', '#b8ffd8'], permafrost: ['#1c2a38', '#46607a', '#7f9bb4', '#d4e4f0'],
    glacialking: ['#0a2038', '#1f6aa0', '#5ec8e8', '#fffbe0'],
    marlin: ['#0a2a4a', '#1d5a8c', '#4fa0d8', '#e8f4ff'], wreck: ['#2a2418', '#5a4a2a', '#8a7448', '#c8b480']
  };
  var FAMS = {
    fin: { name: 'FINBACK', L: 24, H: 12 }, reef: { name: 'REEFRUNNER', L: 26, H: 9 }, anc: { name: 'ANCESTOR', L: 26, H: 14 },
    thorn: { name: 'THORNBACK', L: 24, H: 12 }, brim: { name: 'BRIMFISH', L: 20, H: 15 }, marlin: { name: 'MARLIN', L: 38, H: 10 },
    wreck: { name: 'WRECKFISH', L: 28, H: 12 }, glac: { name: 'GLACIERFISH', L: 26, H: 12 }
  };
  var SPECIES = [];
  function grp(fam, region, mul, list, tags, glow) {
    list.forEach(function (n, i) {
      var id = n.toLowerCase().replace(/[^a-z]/g, '');
      SPECIES.push({
        id: fam + '_' + id, name: n + ' ' + ({ fin: 'FINBACK', reef: 'REEFRUNNER', anc: 'ANCESTOR', thorn: 'THORNBACK', brim: 'BRIMFISH' })[fam],
        fam: fam, region: region, rar: i + 1, base: Math.round([20, 32, 50, 90, 170][i] * mul), pal: PAL[id],
        tag: (tags && tags[i]) || '', glow: !!(glow && glow[i])
      });
    });
  }
  grp('fin', 'all', 1, ['Crimson', 'Sunburst', 'Midnight', 'Umber', 'Biolume'], ['', 'day', 'night', '', 'night'], [0, 0, 0, 0, 1]);
  grp('reef', 'shore', 1.1, ['Olive', 'Amber', 'Raincloud', 'Bone', 'Tideglass'], ['', '', 'rain', '', ''], [0, 0, 0, 0, 1]);
  grp('anc', 'ancient', 1.3, ['Sand', 'Sapphire', 'Mist', 'Relic', 'Starlight'], ['', '', 'rain', '', 'night'], [0, 0, 0, 0, 1]);
  grp('thorn', 'wilds', 1.5, ['Russet', 'Dune', 'Coral', 'Mire', 'Abyssal'], ['', 'day', '', '', 'night'], [0, 0, 0, 0, 0]);
  grp('brim', 'roar', 1.7, ['Cinder', 'Shell', 'Magma', 'Forsaken', 'Emberlight'], ['', '', '', '', 'night'], [0, 0, 1, 0, 1]);
  /* the Frozen Frontier: five Glacierfish variants (each also rolls as a 20% trophy) */
  [['frostfin', 'FROSTFIN GLACIERFISH', 1, 34, ''], ['rimescale', 'RIME-SCALE GLACIERFISH', 2, 52, 'day'], ['aurora', 'AURORA GLACIERFISH', 3, 84, 'night'],
   ['permafrost', 'PERMAFROST GLACIERFISH', 4, 150, ''], ['glacialking', 'GLACIAL KING', 5, 290, 'night']].forEach(function (g) {
    SPECIES.push({ id: 'glac_' + g[0], name: g[1], fam: 'glac', region: 'frost', rar: g[2], base: g[3], pal: PAL[g[0]], tag: g[4], glow: g[0] === 'aurora' || g[0] === 'glacialking' });
  });
  SPECIES.push({ id: 'marlin_tempest', name: 'TEMPEST MARLIN', fam: 'marlin', region: 'storm', rar: 5, base: 420, pal: PAL.marlin, tag: 'storm', glow: false });
  SPECIES.push({ id: 'wreck_hull', name: 'HULL-LURKER WRECKFISH', fam: 'wreck', region: 'wreck', rar: 4, base: 260, pal: PAL.wreck, tag: 'wreck', glow: false });
  var BY = {}; SPECIES.forEach(function (s) { BY[s.id] = s; });
  var REGION_NAME = { all: 'ALL WATERS', shore: 'CORAL SHALLOWS', ancient: 'EMERALD ISLES', wilds: 'CRAGGY WILDS', roar: 'VOLCANIC CALDERA', frost: 'GLACIAL SEA', storm: 'STORM SPECIAL', wreck: 'WRECK SPECIAL' };

  /* ------------------------------------------------------------ sprite baking */
  var cache = {};
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function prof(fam, t) {
    var s = Math.sin(Math.PI * clamp(t, 0, 1));
    switch (fam) {
      case 'fin': return Math.max(0.2, Math.pow(s, 0.8));
      case 'reef': return Math.max(0.22, 0.85 * Math.pow(s, 0.9));
      case 'anc': return Math.max(0.35, 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
      case 'thorn': return Math.max(0.2, 0.3 + 0.7 * Math.pow(t, 0.6)) * (t > 0.92 ? 0.7 : 1);
      case 'brim': return Math.max(0.1, Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))));
      case 'marlin': return Math.max(0.18, 0.9 * Math.pow(s, 1.1));
      default: return Math.max(0.3, 0.95 * Math.pow(s, 0.6));
    }
  }
  function bake(sp, trophy) {
    var key = sp.id + (trophy ? 'T' : '');
    if (cache[key]) return cache[key];
    var F = FAMS[sp.fam], k = trophy ? 1.4 : 1;
    var L = Math.round(F.L * k), HH = Math.round(F.H * k), pw = L + 16, ph = HH + 24, cy = Math.floor(ph / 2);
    var m = [], x, y;
    for (y = 0; y < ph; y++) { m.push([]); for (x = 0; x < pw; x++) m[y].push(0); }
    var tail = 8 + Math.round(2 * k), x0 = tail;
    for (x = 0; x < L; x++) {
      var t = x / (L - 1), half = Math.round(prof(sp.fam, t) * HH / 2);
      var bill = sp.fam === 'marlin' && t > 0.8;
      if (bill) half = Math.max(0, Math.round(1 + (1 - t) * 6));
      for (y = -half; y <= half; y++) {
        var r = half ? y / half : 0;
        var tone = r < -0.5 ? 1 : r < 0.1 ? 2 : r < 0.55 ? 3 : 4;
        var edge = [-0.5, 0.1, 0.55];
        for (var e = 0; e < 3; e++) if (Math.abs(r - edge[e]) < 0.16 && ((x + y) & 1)) tone = e + 2 > tone ? tone : (r > edge[e] ? e + 2 : e + 1);
        if (r < -0.8 && ((x + y) & 1)) tone = 1;
        m[cy + y][x0 + x] = tone;
      }
      /* family markings */
      var hh = hash(sp.id);
      if (sp.fam === 'reef' && x % 5 === 2 && t > 0.15 && t < 0.8) for (y = -half; y <= half; y++) if (y <= 0) m[cy + y][x0 + x] = Math.max(1, m[cy + y][x0 + x] - 1);
      if (sp.fam === 'fin' && (hh % 3 === 0) && x % 4 === 1 && t > 0.2 && t < 0.75) m[cy - half + 1][x0 + x] = 4;
      if (sp.fam === 'anc' && t > 0.55 && x % 4 === 0) for (y = -half + 1; y < half; y++) if (y % 2 === 0) m[cy + y][x0 + x] = 1;
      if (sp.fam === 'thorn' && x % 4 === 0 && t > 0.1) { m[cy - half - 1][x0 + x] = 2; if (t > 0.3) m[cy - half - 2][x0 + x] = 1; }
      if (sp.fam === 'wreck' && ((x * 7 + hh) % 9 === 0)) for (y = -half; y <= half; y += 2) m[cy + y][x0 + x] = 1;
      if (sp.fam === 'glac' && x % 3 === 1 && half > 2 && t > 0.15 && t < 0.85) { m[cy - 1][x0 + x] = 4; if (x % 6 === 1) m[cy + 1][x0 + x] = 3; }
      if (sp.fam === 'brim' && (x + hh) % 5 === 0 && half > 2) { m[cy][x0 + x] = 4; m[cy - 2][x0 + x] = 4; }
    }
    /* dorsal fin */
    var d0 = Math.round(L * 0.3), d1 = Math.round(L * (sp.fam === 'marlin' ? 0.62 : sp.fam === 'wreck' ? 0.8 : 0.62));
    var hgt = { fin: 5, reef: 4, anc: 3, thorn: 3, brim: 4, marlin: 6, wreck: 3, glac: 4 }[sp.fam] * (trophy ? 1.3 : 1);
    for (x = d0; x < d1; x++) {
      var tt = (x - d0) / (d1 - d0), top = cy - Math.round(prof(sp.fam, x / (L - 1)) * HH / 2);
      var fh = Math.round(hgt * (sp.fam === 'marlin' ? Math.sin(Math.PI * Math.min(1, tt * 0.7 + 0.1)) : 1 - tt * 0.9));
      for (var j = 1; j <= fh; j++) if (top - j > 0) m[top - j][x0 + x] = (j === fh ? 2 : 3);
    }
    /* pectoral + tail */
    var bot = cy + Math.round(prof(sp.fam, 0.5) * HH / 2);
    for (var pf = 0; pf < 4; pf++) if (bot + pf < ph - 1) { m[bot + pf][x0 + Math.round(L * 0.58) - pf] = 3; }
    var tl = Math.round(tail * 0.9);
    for (x = 0; x < tl; x++) {
      var tw = Math.round((1 - x / tl) * (HH * 0.6) + (x < 2 ? 0 : 1)); tw = Math.max(1, Math.min(tw, Math.round(HH * 0.7)));
      for (y = -tw; y <= tw; y++) { if (Math.abs(y) < 1 && x < tl - 3 && x > 1) continue; m[cy + y][x0 - 1 - x] = (Math.abs(y) > tw - 2 ? 2 : 3); }
    }
    /* outline then eye */
    var out = [];
    for (y = 0; y < ph; y++) { out.push(m[y].slice()); }
    for (y = 0; y < ph; y++) for (x = 0; x < pw; x++) {
      if (m[y][x]) continue;
      if ((y > 0 && m[y - 1][x]) || (y < ph - 1 && m[y + 1][x]) || (x > 0 && m[y][x - 1]) || (x < pw - 1 && m[y][x + 1])) out[y][x] = 9;
    }
    var hx = x0 + L - Math.max(4, Math.round(L * 0.15)), hy = cy - 1 - (sp.fam === 'marlin' ? 0 : 0);
    out[hy][hx] = 7; out[hy][hx + 1] = 8; out[hy + 1][hx] = 8;
    var cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    var c = cv.getContext('2d');
    var cols = { 1: sp.pal[0], 2: sp.pal[1], 3: sp.pal[2], 4: sp.pal[3], 9: '#1b110c', 7: '#fdf6e3', 8: '#0a0a12' };
    for (y = 0; y < ph; y++) for (x = 0; x < pw; x++) if (out[y][x]) { c.fillStyle = cols[out[y][x]]; c.fillRect(x, y, 1, 1); }
    cache[key] = { c: cv, w: pw, h: ph, cx: x0 + Math.round(L / 2), cy: cy };
    return cache[key];
  }
  function drawFish(ctx, x, y, sp, trophy, flip, t, scale) {
    var b = bake(sp, trophy), s = scale || 1;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(b.c, -b.cx * s, -b.cy * s, b.w * s, b.h * s);
    ctx.restore();
    if (sp.glow && t !== undefined) {
      for (var i = 0; i < 4; i++) {
        var a = Math.floor(t * 3 + i * 1.7) % 4;
        var gx = x + (flip ? -1 : 1) * (((i * 7 + a * 3) % Math.round(b.w * 0.5)) - b.w * 0.15) * s, gy = y + (((i * 5 + a * 2) % 8) - 4) * s;
        ctx.fillStyle = (i + a) % 2 ? sp.pal[3] : '#fff'; ctx.fillRect(Math.round(gx), Math.round(gy), 1, 1);
      }
    }
  }

  /* ------------------------------------------------------------ catch table */
  function context() {
    var g = Extras.util.G(), v = window.Crew ? Crew.voyage() : null;
    var h = new Date().getHours();
    var weather = window.Px ? Px.weatherFor(v) : 'clear';
    var region = g && g.sloopRegion ? g.sloopRegion : 'ancient';
    var S = Extras.S();
    var wreck = Date.now() - (S.flotsamAt || 0) < 10 * 60000;
    if (g && g.currentIsland) { /* nothing */ }
    return { region: region, night: h >= 19 || h < 6, storm: weather === 'storm', rain: weather === 'storm', wreck: wreck };
  }
  function weightFor(sp, c) {
    var w = [40, 28, 18, 10, 4][sp.rar - 1];
    if (sp.region === 'storm') return c.storm ? 7 : 0;
    if (sp.region === 'wreck') return c.wreck ? 9 : 0;
    if (sp.tag === 'night') w *= c.night ? 2.2 : 0.12;
    if (sp.tag === 'day') w *= c.night ? 0.12 : 2;
    if (sp.tag === 'rain') w *= c.rain ? 4 : 0.1;
    if (c.storm && sp.fam !== 'fin') w *= 1.2;
    return w;
  }
  function roll(c) {
    var pool = [], tot = 0;
    SPECIES.forEach(function (sp) {
      var w = weightFor(sp, c);
      if (sp.region === 'all') w *= 0.4; else if (sp.region === c.region) w *= 1; else if (sp.region === 'storm' || sp.region === 'wreck') w *= 1; else w = 0;
      if (w > 0) { pool.push([sp, w]); tot += w; }
    });
    var r = Math.random() * tot;
    for (var i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) return pool[i][0]; }
    return pool[0][0];
  }
  function sizeFor(sp, trophy) { return Math.round((18 + sp.rar * 11 + rnd(0, 14)) * (trophy ? 1.8 : 1) * (FAMS[sp.fam].L / 24)); }
  function valueFor(sp, trophy, size) { return Math.max(4, Math.round(sp.base * (trophy ? 3 : 1) * (0.8 + Math.min(0.5, size / 200)))); }

  /* ------------------------------------------------------------ bag helpers */
  var COOK = ['RAW', 'SEARED', 'PERFECT', 'BURNT'];
  var COOK_MUL = [1, 1.25, 1.75, 0.1];
  function itemName(e) {
    if (e.name) return e.name;
    var base = e.kind === 'fish' ? (BY[e.id] ? BY[e.id].name : 'FISH') + (e.tr ? ' (TROPHY)' : '')
      : e.kind === 'steak' ? (e.id === 'steakK' ? 'KRAKEN STEAK' : 'MEGALODON STEAK') + ' (TROPHY)' : e.kind === 'fruit' ? 'SEA FRUIT' : 'FIREBOMB';
    return base;
  }
  function itemValue(e) { return Math.round(e.val * COOK_MUL[e.cook | 0]); }
  function provKind(e) {
    if (e.prov) return e.prov;
    if (e.kind === 'steak') return 'tempest';
    if (e.kind === 'fruit') return 'hearty';
    if (e.kind !== 'fish') return null;
    var sp = BY[e.id]; if (!sp) return null;
    if (sp.fam === 'marlin') return 'tempest';
    if (sp.fam === 'brim') return 'fire';
    if (sp.fam === 'reef' || sp.fam === 'anc') return 'reef';
    return 'hearty';
  }
  function cookable(e) { return e.kind === 'fish' || e.kind === 'steak' || e.kind === 'fruit' || e.kind === 'meat'; }
  function nearSeapost() { return window.Game && Game.nearSeapost ? Game.nearSeapost() : false; }

  function sellEntries(list) {
    var S = Extras.S(), total = 0, n = 0;
    list.forEach(function (e) { total += itemValue(e); n++; });
    if (!n) return;
    S.bag = S.bag.filter(function (e) { return list.indexOf(e) < 0; });
    var pay = Crew.payout(total, 'fish'), personal = pay.personal, hoard = pay.hoard;
    var xp = Math.max(1, Math.round(total / 3));
    Extras.guildXp('anglers', xp);
    toast('SOLD ' + n + ': +' + personal + ' PERSONAL +' + hoard + ' HOARD +' + xp + ' ANGLER XP', 'gold');
    Crew.logLine('SOLD ' + n + ' CATCH AT THE SEAPOST: +' + personal + 'g PERSONAL, +' + hoard + 'g HOARD.');
    sfx('sell'); Extras.save();
  }

  /* hub tabs */
  var bagScroll = 0;
  function drawBag(ctx, g, hot, M) {
    var S = Extras.S(), list = S.bag, post = nearSeapost();
    T(ctx, 'FISH BAG ' + list.length + '/48  -  SELL AT A SEAPOST FOR GOLD, HOARD AND ANGLER XP', 20, 40, 'teal');
    var per = 8, y = 54;
    for (var i = bagScroll; i < Math.min(list.length, bagScroll + per); i++) {
      var e = list[i], pk = provKind(e);
      Art.panel(ctx, 20, y, 440, 24, 'dark');
      if (e.kind === 'fish' && BY[e.id]) drawFish(ctx, 52, y + 12, BY[e.id], e.tr, false, 0, 0.9);
      else { R(ctx, 40, y + 6, 12, 12, e.kind === 'fruit' ? '#e85d04' : e.kind === 'bomb' ? '#2a2a33' : '#8a3f1f'); }
      T(ctx, itemName(e), 90, y + 5, e.tr ? 'gold' : 'white', 'left');
      T(ctx, COOK[e.cook | 0] + (e.size ? '  ' + e.size + 'CM' : ''), 90, y + 14, e.cook === 2 ? 'green' : e.cook === 3 ? 'red' : 'grey', 'left');
      T(ctx, itemValue(e) + 'g', 298, y + 9, 'gold', 'right');
      (function (en, pkind) {
        btn(hot, ctx, 306, y + 4, 70, 16, 'SELL', function () { if (!nearSeapost()) { sfx('error'); toast('SAIL TO A SEAPOST TO SELL', 'red'); return; } sellEntries([en]); }, { enabled: post, color: 'gold' });
        btn(hot, ctx, 382, y + 4, 70, 16, 'EAT', function () {
          if ((en.cook | 0) < 1 || en.cook === 3) { sfx('error'); toast('COOK IT IN THE GALLEY FIRST', 'red'); return; }
          Extras.setProvision(pkind, en.cook === 2 ? 1 : 0.5);
          S.bag = S.bag.filter(function (x) { return x !== en; }); Extras.save();
        }, { enabled: !!pkind && e.cook >= 1 && e.cook !== 3, color: 'green' });
      })(e, pk);
      y += 26;
    }
    if (!list.length) T(ctx, 'THE HOLD IS EMPTY. CAST A LINE FROM THE RAIL.', 24, 70, 'grey');
    if (list.length > per) {
      btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { bagScroll = Math.max(0, bagScroll - per); }, { enabled: bagScroll > 0 });
      btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { bagScroll = Math.min(list.length - 1, bagScroll + per); }, { enabled: bagScroll + per < list.length });
    }
    var totalV = 0; list.forEach(function (e) { totalV += itemValue(e); });
    btn(hot, ctx, 204, 290, 120, 16, 'SELL ALL ' + totalV + 'g', function () { if (!nearSeapost()) { sfx('error'); toast('SAIL TO A SEAPOST TO SELL', 'red'); return; } sellEntries(S.bag.slice()); }, { enabled: post && list.length > 0 });
    T(ctx, post ? 'SEAPOST IN REACH' : 'NO SEAPOST NEARBY', 96, 276, post ? 'green' : 'grey', 'left');
    var pv = S.prov;
    T(ctx, pv ? 'READY: ' + Extras.PROV[pv.kind].name : '', 250, 276, 'gold', 'left');
  }
  var dexScroll = 0;
  function drawDex(ctx, g, hot) {
    var S = Extras.S(), caught = 0;
    SPECIES.forEach(function (sp) { if (S.dex[sp.id]) caught++; });
    T(ctx, 'ANGLER\'S JOURNAL  ' + caught + ' / ' + SPECIES.length + ' SPECIES', 20, 40, 'teal');
    var cols = 4, rows = 4, per = cols * rows;
    for (var i = 0; i < per; i++) {
      var sp = SPECIES[dexScroll + i]; if (!sp) break;
      var cx = 20 + (i % cols) * 111, cy = 54 + Math.floor(i / cols) * 58, d = S.dex[sp.id];
      Art.panel(ctx, cx, cy, 107, 54, 'dark');
      if (d) {
        drawFish(ctx, cx + 54, cy + 22, sp, false, false, Extras.util.M.t, 1);
        T(ctx, sp.name.length > 17 ? sp.name.slice(0, 17) : sp.name, cx + 4, cy + 41, 'white', 'left');
        T(ctx, 'x' + d.n + (d.tr ? ' *' : '') + ' ' + REGION_NAME[sp.region].slice(0, 8), cx + 4, cy + 46 - 2 + 4, 'grey', 'left');
      } else {
        drawFish(ctx, cx + 54, cy + 22, sp, false, false);
        ctx.fillStyle = '#1a2430'; ctx.globalAlpha = 0.93; ctx.fillRect(cx + 1, cy + 1, 105, 36); ctx.globalAlpha = 1;
        T(ctx, '???', cx + 54, cy + 15, 'grey', 'center');
        T(ctx, REGION_NAME[sp.region], cx + 4, cy + 42, 'grey', 'left');
      }
    }
    btn(hot, ctx, 96, 290, 50, 16, 'PREV', function () { dexScroll = Math.max(0, dexScroll - per); }, { enabled: dexScroll > 0 });
    btn(hot, ctx, 150, 290, 50, 16, 'NEXT', function () { dexScroll = Math.min(SPECIES.length - 1, dexScroll + per); }, { enabled: dexScroll + per < SPECIES.length });
    T(ctx, '* = TROPHY CAUGHT', 210, 294, 'gold', 'left');
  }

  /* ------------------------------------------------------------ rail fishing minigame */
  var F = null;
  /* native full-screen module: FISH.draw fills the phone itself (no 480x320 mobile cabinet and no
     empty grid below it), so the rail, rod and bobber run edge to edge on every screen shape */
  var FISH = { overWorld: false };
  FISH.open = function () {
    bind();
    F = { phase: 'ready', t: 0, meter: 0, meterT: 0, bx: 300, by: 190, bite: 0, wait: 0, ctx: context(), fish: null, tension: 0.35, prog: 0, pull: 1, pullT: 1, pullDur: 1, hard: false, snap: 0, slack: 0, grace: 0, fightT: 0, res: null, ring: 0, shadow: null };
  };
  /* leaving the rail drops the session state so no overlay/rod state leaks onto the deck or sea */
  FISH.close = function () { F = null; };
  /* layout preview for the catch card (used by the screenshot checks) */
  FISH.previewCatch = function () { if (!F) return; F.phase = 'result'; F.t = 0; F.res = { fish: { sp: SPECIES[0], tr: false, size: 37 }, val: 22, isNew: true, stored: true }; };
  FISH.update = function (dt) {
    if (!F) return;
    var h = Extras.util.held();
    F.t += dt;
    if (F.phase === 'ready') { F.meterT += dt * 1.6; F.meter = 0.5 + 0.5 * Math.sin(F.meterT * Math.PI - Math.PI / 2); }
    else if (F.phase === 'cast') { F.castT += dt; if (F.castT > 0.55) { F.phase = 'wait'; F.wait = rnd(1.8, 5.5); F.t = 0; sfx('ui'); } }
    else if (F.phase === 'wait') {
      F.wait -= dt; F.ring += dt;
      if (F.wait < 1.1 && !F.shadow) F.shadow = { x: F.bx + 90, y: F.by + 14 };
      if (F.shadow) { F.shadow.x += (F.bx - F.shadow.x) * Math.min(1, dt * 2.2); }
      if (F.wait <= 0) { F.phase = 'bite'; F.bite = 0.85; sfx('burn'); F.fish = pickFish(); }
    } else if (F.phase === 'bite') { F.bite -= dt; if (F.bite <= 0) { F.phase = 'ready'; F.shadow = null; toast('IT GOT AWAY', 'grey'); sfx('error'); F.meterT = 0; } }
    else if (F.phase === 'fight') {
      var f = F.fish, str = f.str;
      F.fightT += dt;
      F.pullT -= dt;
      if (F.pullT <= 0) {
        /* pulls get shorter and harder-pulling as the fight goes on, never frantic */
        F.pull = -F.pull;
        F.pullDur = Math.max(0.95, rnd(1.45, 2.35) - F.fightT * 0.045);
        F.pullT = F.pullDur;
        F.hard = Math.random() < Math.min(0.5, 0.18 + F.fightT * 0.015);
      }
      var T0 = F.tension, dT = -0.16 * dt;
      var counter = (F.pull > 0 && h.left) || (F.pull < 0 && h.right), withIt = (F.pull > 0 && h.right) || (F.pull < 0 && h.left);
      if (F.grace > 0) {
        /* hookup grace: the fish settles, the line bleeds tension, no snap/slack penalty */
        F.grace = Math.max(0, F.grace - dt);
        dT = -0.10 * dt;
        F.tension = clamp(T0 + dT, 0.18, 0.85);
        if (h.a) F.prog += 0.12 * dt; else F.prog -= 0.02 * dt;
        F.prog = clamp(F.prog, 0, 1);
        F.snap = 0; F.slack = 0;
      } else {
        if (h.a) dT += 0.34 * dt;
        if (F.hard) dT += 0.34 * str * dt;
        if (counter) dT -= 0.60 * dt;
        if (withIt) dT += 0.22 * dt;
        F.tension = clamp(T0 + dT, 0, 1);
        if (h.a && F.tension < 0.92) F.prog += (0.20 - str * 0.07) * dt; else F.prog -= 0.04 * dt;
        F.prog = clamp(F.prog, 0, 1);
        if (F.tension >= 0.99) { F.snap += dt; } else F.snap = Math.max(0, F.snap - dt);
        if (F.tension <= 0.07) { F.slack += dt; } else F.slack = Math.max(0, F.slack - dt * 2);
      }
      if (F.snap > 0.45) lose('THE LINE SNAPPED');
      else if (F.slack > 1.9) lose('IT SHOOK THE HOOK');
      else if (F.prog >= 1) land();
    }
  };
  function pickFish() {
    var sp = roll(F.ctx), tr = Math.random() < 0.2;
    return { sp: sp, tr: tr, str: 0.62 + sp.rar * 0.11 + (tr ? 0.22 : 0), size: sizeFor(sp, tr) };
  }
  function lose(msg) { F.phase = 'ready'; F.shadow = null; F.fish = null; toast(msg, 'red'); sfx('error'); F.meterT = 0; }
  function land() {
    var S = Extras.S(), f = F.fish, val = valueFor(f.sp, f.tr, f.size);
    var entry = { kind: 'fish', id: f.sp.id, tr: f.tr ? 1 : 0, size: f.size, val: val, cook: 0 };
    var isNew = !S.dex[f.sp.id];
    var d = S.dex[f.sp.id] || (S.dex[f.sp.id] = { n: 0, tr: 0, best: 0 });
    d.n++; if (f.tr) d.tr = 1; d.best = Math.max(d.best, f.size);
    var ok = Extras.addItem(entry);
    Extras.guildXp('anglers', 20 + f.sp.rar * 10 + (f.tr ? 40 : 0)); Extras.stat('fish', 1);
    if (window.Cmd) {
      if (val >= 90 && Cmd.bump) Cmd.bump('bigfish', 1);
      if (f.tr && Cmd.bump) Cmd.bump('trophy', 1);
      var cd = S.cd = S.cd || {}, rseen = cd.rseen = cd.rseen || {}, rg = f.sp.region;
      if (['shore', 'ancient', 'wilds', 'roar', 'frost'].indexOf(rg) >= 0 && !rseen[rg]) {
        rseen[rg] = 1;
        cd.regions = Object.keys(rseen).filter(function (k) { return ['shore', 'ancient', 'wilds', 'roar', 'frost'].indexOf(k) >= 0; }).length;
        if (Cmd.check) Cmd.check();
      }
    }
    F.res = { fish: f, val: val, isNew: isNew, stored: ok }; F.phase = 'result'; F.t = 0;
    sfx(f.tr ? 'chest' : 'coin'); Extras.save();
  }
  FISH.A = function () {
    if (!F) return;
    if (F.phase === 'ready') {
      F.cast = F.meter; F.bx = 170 + F.meter * 250; F.by = 176 + Math.round(F.meter * 22); F.phase = 'cast'; F.castT = 0; sfx('sail');
    } else if (F.phase === 'bite') { F.phase = 'fight'; F.tension = 0.4; F.prog = 0.12; F.pull = Math.random() < 0.5 ? 1 : -1; F.pullT = 1.1; F.pullDur = 1.1; F.hard = false; F.snap = 0; F.slack = 0; F.grace = 1.15; F.fightT = 0; sfx('burn'); }
    else if (F.phase === 'result') { F.phase = 'ready'; F.fish = null; F.res = null; F.shadow = null; F.meterT = 0; }
    else if (F.phase === 'wait' && F.wait > 1.4) { /* reeling in early */ F.phase = 'ready'; F.shadow = null; F.meterT = 0; }
  };
  FISH.B = function () { Extras.close(); };
  FISH.back = FISH.B;
  FISH.tap = function (x, y) { if (F && F.phase === 'result') FISH.A(); };


  /* ---- rail-fishing visual pass: ring ripples, darting fish shadows, a rod that flexes, trophy pose ---- */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function ring(ctx, cx, cy, rx, ry, col, lvl) {                 /* 1px dithered elliptical ripple (flat water ring) */
    ctx.fillStyle = col;
    for (var a = 0; a < 64; a++) {
      var an = a / 64 * Math.PI * 2, x = Math.round(cx + Math.cos(an) * rx), y = Math.round(cy + Math.sin(an) * ry);
      if (BAYER[(y & 3) * 4 + (x & 3)] < lvl) ctx.fillRect(x, y, 1, 1);
    }
  }
  function shadowFish(ctx, x, y, dir, t, len, col) {              /* dark darting silhouette with a wagging tail */
    var tail = Math.round(Math.sin(t * 9 + x * 0.1) * 2);
    for (var i = 0; i < len; i++) {
      var half = Math.round(Math.sin((i + 1) / (len + 1) * Math.PI) * (len / 5 + 1));
      ctx.fillStyle = col; ctx.fillRect(x + i * dir, y - half, 1, half * 2 + 1);
    }
    for (var k = 1; k < 5; k++) { ctx.fillRect(x - k * dir, y + Math.round(tail * k / 4) - k + 1, 1, k * 2 - 1); }
  }
  function darters(ctx, t, c) {
    var col = c.storm ? '#0b131e' : c.night ? '#08121e' : '#0f4a66';
    for (var i = 0; i < 4; i++) {
      var sp = 18 + i * 7, y = 176 + i * 30 + Math.round(Math.sin(t * 0.8 + i) * 3);
      var ph = (t * sp + i * 131) % 640 - 80, burst = Math.sin(t * 0.6 + i * 2) > 0.8 ? 3 : 1;
      var x = ((ph * burst) % 600 + 600) % 600 - 60, dir = i & 1 ? -1 : 1, px = dir > 0 ? x : 480 - x;
      ctx.globalAlpha = 0.8; shadowFish(ctx, Math.round(px), y, dir, t, 12 + (i % 3) * 4, col); ctx.globalAlpha = 1;
      ring(ctx, Math.round(px) + (dir > 0 ? 4 : -4), y, 5 + (t * 4 + i) % 5, 2, '#caf0f8', 3);
    }
  }
  /* bright reef schools, a leaping fish with a splash ring, and sun glints: all on the menu clock */
  function reefLife(ctx, t, c) {
    if (c.storm) return;
    var cols = c.night ? ['#4aa0c0', '#6ac8d8', '#8fe0ea'] : ['#ffb703', '#ff7b54', '#ffd166', '#e8f4ff'];
    for (var s = 0; s < 3; s++) {
      var base = 188 + s * 34, dir = s & 1 ? -1 : 1, sp = 11 + s * 6;
      var cx = (t * sp + s * 170) % 640 - 80, px = dir > 0 ? cx : 480 - cx;
      for (var k = 0; k < 5; k++) {
        var x = Math.round(px - dir * ((k % 3) * 8 + Math.sin(t * 1.3 + k) * 3)), y = Math.round(base + Math.sin(t * 2 + k * 1.7 + s) * 4 + ((k * 5) % 9) - 4);
        var col = cols[(s + k) % cols.length], tw = Math.floor(t * 8 + k) & 1;
        ctx.fillStyle = col; ctx.fillRect(x - 2, y, 5, 2); ctx.fillRect(x - 1, y - 1, 3, 1); ctx.fillRect(x - 1, y + 2, 3, 1);
        ctx.fillRect(x - dir * 3, y - 1 + tw, 1, 3); ctx.fillRect(x - dir * 4, y - 2 + tw, 1, 5);
        ctx.fillStyle = '#14100c'; ctx.fillRect(x + dir, y, 1, 1);
      }
    }
    var cyc = 6.5, ph = (t % cyc) / 0.9, n = Math.floor(t / cyc), jx = 210 + (n * 97) % 190, sy = 168;
    if (ph < 1) {
      var fy = sy - Math.sin(ph * Math.PI) * 30, fx = jx + ph * 26;
      ctx.fillStyle = '#e8f4ff'; ctx.fillRect(Math.round(fx) - 4, Math.round(fy), 9, 3); ctx.fillRect(Math.round(fx) - 2, Math.round(fy) - 1, 5, 1);
      ctx.fillStyle = '#9fd8e6'; ctx.fillRect(Math.round(fx) - 7, Math.round(fy) - 1, 3, 5);
      ctx.fillStyle = '#14100c'; ctx.fillRect(Math.round(fx) + 3, Math.round(fy), 1, 1);
    } else if (ph < 1.7) {
      var rq = (ph - 1) / 0.7; ring(ctx, jx + 26, sy + 3, 4 + rq * 14, 1 + rq * 4, '#eafcff', rq < 0.6 ? 10 : 4);
    }
    if (!c.night) for (var g = 0; g < 9; g++) {
      var gx = (g * 53 + 17) % 470, gy = 156 + (g * 37) % 120;
      if (Math.floor(t * 3 + g * 1.7) % 4 === 0) { ctx.fillStyle = '#fffbe0'; ctx.fillRect(gx, gy, 2, 1); ctx.fillRect(gx, gy - 1, 1, 3); }
    }
  }
  function bentRod(ctx, rx, ry, bend, t) {                        /* flexes: quadratic curve; returns the tip */
    var tx = 150 - bend * 0.35, ty = 160 + bend * 0.9, mx = (rx + tx) / 2 + 2, my = (ry + ty) / 2 + bend * 0.5 - 4;
    var px = rx, py = ry;
    for (var q = 0; q <= 90; q++) {
      var u = q / 90, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c2 = u * u;
      var x = Math.round(a * rx + b * mx + c2 * tx), y = Math.round(a * ry + b * my + c2 * ty);
      var th = u < 0.35 ? 4 : u < 0.7 ? 3 : 2;
      R(ctx, x, y + 1, th, th, '#2b1a0f'); R(ctx, x, y, th, Math.max(1, th - 1), u < 0.3 ? '#a9743f' : '#c9975a');
      if (q % 24 === 12) R(ctx, x, y - 1, 1, 1, '#e8c98a');
    }
    R(ctx, rx - 5, ry - 1, 8, 4, '#4a2c17'); R(ctx, rx - 5, ry - 1, 8, 1, '#8b5a2b');            /* cork grip */
    R(ctx, rx + 2, ry + 3, 5, 5, '#14100c'); R(ctx, rx + 3, ry + 4, 3, 3, '#caa24a');           /* reel */
    if (bend > 8 && Math.floor(t * 14) % 2) R(ctx, rx + 3, ry + 4, 1, 3, '#f9c74f');
    return { x: tx, y: ty };
  }
  function pirateSets() {
    try { if (window.Cosmetics && Cosmetics.artFor) return Cosmetics.artFor(); } catch (e) { }
    return Art.pirate;
  }
  function trophyPose(ctx, x, y, f, t) {                          /* pirate hoists the catch overhead */
    var sets = pirateSets(), fr = (sets && (sets.down || sets.right)) || Art.pirate.down || Art.pirate.right; var bob = Math.round(Math.sin(t * 5) * 1);
    /* 48x64 raster source at the 32x40 world footprint; no procedural arms or box body */
    ctx.drawImage(fr[0], 0, 0, 48, 64, x, y - 4 + bob, 32, 40);
    drawFish(ctx, x + 24, y - 10 + bob, f.sp, f.tr, false, t, 1);
    if (f.tr) for (var i = 0; i < 8; i++) {
      var an = t * 2 + i * 0.785, rr = 22 + Math.round(Math.sin(t * 6 + i) * 4), sx = Math.round(x + 16 + Math.cos(an) * rr), sy = Math.round(y - 14 + Math.sin(an) * rr * 0.7);
      if (Math.floor(t * 8 + i) % 3) { R(ctx, sx, sy, 1, 3, '#fff3b0'); R(ctx, sx - 1, sy + 1, 3, 1, '#fff3b0'); }
    }
  }

  function drawRailOld(ctx, t) {
    R(ctx, 0, 258, 170, 62, '#1b110c'); R(ctx, 0, 260, 168, 60, '#8b5a2b'); R(ctx, 0, 260, 168, 3, '#a9743f');
    for (var i = 8; i < 168; i += 20) R(ctx, i, 264, 1, 56, '#6b3f1d');
    R(ctx, 0, 244, 170, 5, '#1b110c'); R(ctx, 0, 245, 168, 3, '#a9743f');
    for (var p = 6; p < 168; p += 30) { R(ctx, p, 246, 5, 16, '#1b110c'); R(ctx, p + 1, 247, 3, 14, '#8b5a2b'); }
  }
  /* ---- GBA rail-fishing backdrop kit: Bayer-dithered sky/sea, clouds, islands, swells ---- */
  var BAY4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function bayAt(x, y) { return BAY4[y & 3][x & 3]; }
  function railPal(c) {
    if (c.storm) return {
      sky: ['#0b121c', '#131c2a', '#1c2838', '#263548', '#31445c', '#3e536e'],
      sea: ['#0d1a2a', '#122135', '#172a40', '#1e344c', '#28425e'],
      foam: '#6e8fae', halo: '#8fa9c4',
      cloud: ['#18243a', '#24344c', '#334a66', '#4b6686'],
      land: ['#09111e', '#101d30', '#1a2c46', '#2a4262']
    };
    if (c.night) return {
      sky: ['#050912', '#0a1122', '#101a33', '#172648', '#1f335c', '#294373'],
      sea: ['#0b2036', '#0e2740', '#122f4c', '#173858', '#1f4568'],
      foam: '#b8dcee', halo: '#a9c4e8',
      cloud: ['#1a2740', '#243553', '#33496c', '#4a6488'],
      land: ['#081120', '#0e1c32', '#162b49', '#223d63']
    };
    return {
      sky: ['#2a6f9e', '#3a86b2', '#55a0c4', '#7bbcd2', '#a6d6de', '#cdeee4'],
      sea: ['#135a78', '#186b8a', '#1e7d9c', '#2890ac', '#39a6bc'],
      foam: '#f0fbff', halo: '#fff3b0',
      cloud: ['#8fb9cd', '#b8dce8', '#e2f4f8', '#ffffff'],
      land: ['#0f2e40', '#184358', '#245a70', '#3a7e92']
    };
  }
  function hexRGB(s2) { return [parseInt(s2.substr(1, 2), 16), parseInt(s2.substr(3, 2), 16), parseInt(s2.substr(5, 2), 16)]; }
  function bakeRailBackdrop(w, h, horizon, pal) {
    var key = 'railbg_' + w + '_' + h + '_' + horizon + '_' + pal.sky[0];
    if (FA[key]) return FA[key];
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    var im = g.createImageData(w, h), d = im.data, skyRGB = pal.sky.map(hexRGB), seaRGB = pal.sea.map(hexRGB);
    for (var y = 0; y < h; y++) {
      var isSky = y < horizon;
      var arr = isSky ? skyRGB : seaRGB, span = Math.max(1, isSky ? horizon : h - horizon);
      var f = (isSky ? y / span : (y - horizon) / span) * (arr.length - 1);
      var i0 = Math.min(arr.length - 1, Math.floor(f)), i1 = Math.min(arr.length - 1, i0 + 1), fr = f - i0;
      for (var x = 0; x < w; x++) {
        var wob = Math.sin(x * 0.031 + y * 0.087) * 1.6 + Math.sin(x * 0.013 - y * 0.041) * 1.2;
        var thr = fr * 16 + wob * (isSky ? 1 : 0.6);
        var use2 = bayAt(x, y) < thr;
        var col = use2 ? arr[i1] : arr[i0];
        var o = (y * w + x) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    /* pale dithered mist line where sky meets sea */
    g.fillStyle = pal.foam;
    for (var hx = 0; hx < w; hx++) {
      if (bayAt(hx, horizon - 1) < 3) g.fillRect(hx, horizon - 1, 1, 1);
      if ((hx & 3) < 2 && bayAt(hx, horizon) < 5) g.fillRect(hx, horizon, 1, 1);
    }
    FA[key] = c; return c;
  }
  function drawRailMoon(ctx, cx, cy, rad, night, pal) {
    var tones = night ? ['#0c1528', '#c9c2a4', '#f1e8c8', '#fffbe6'] : ['#8a5a1e', '#ffd166', '#fff3b0', '#ffffff'];
    for (var dy = -rad * 2; dy <= rad * 2; dy++) for (var dx = -rad * 2; dx <= rad * 2; dx++) {
      var d = Math.sqrt(dx * dx + dy * dy); if (d > rad * 1.95) continue;
      if (d <= rad) {
        var cdx = dx - rad * 0.42, cdy = dy + rad * 0.30;
        if (Math.sqrt(cdx * cdx + cdy * cdy) <= rad * 0.84) continue;
        var lv = 1 - (dx * 0.3 + dy * 0.55) / (rad * 1.6);
        ctx.fillStyle = tones[lv > 0.72 ? 3 : lv > 0.42 ? 2 : 1];
        ctx.fillRect(cx + dx, cy + dy, 1, 1);
      } else if (bayAt(cx + dx, cy + dy) < Math.round((1 - d / (rad * 1.95)) * 9)) {
        ctx.fillStyle = pal.halo; ctx.fillRect(cx + dx, cy + dy, 1, 1);
      }
    }
    if (night) { /* moon craters on the lit limb */
      ctx.fillStyle = tones[1]; ctx.fillRect(cx - rad * 0.42, cy - rad * 0.1, 2, 2); ctx.fillRect(cx - rad * 0.26, cy + rad * 0.42, 3, 2); ctx.fillRect(cx - rad * 0.62, cy + rad * 0.34, 1, 1);
    }
  }
  function cloudSprite(k, pal) {
    var key = 'rcloud' + k + pal.cloud[0];
    return fBake(key, 96, 34, function (g) {
      var bumps = k === 1 ? [[20, 19, 16, 9], [40, 14, 22, 12], [62, 20, 17, 9], [30, 24, 26, 8], [54, 26, 22, 6]]
        : k === 2 ? [[24, 22, 15, 8], [46, 18, 19, 12], [66, 23, 14, 7], [38, 25, 24, 7], [58, 26, 18, 6]]
          : [[22, 20, 16, 10], [44, 15, 21, 12], [64, 21, 16, 8], [34, 24, 26, 8], [56, 25, 20, 7]];
      for (var j = 0; j < 34; j++) for (var i = 0; i < 96; i++) {
        var m = 0;
        for (var b = 0; b < bumps.length; b++) {
          var q = bumps[b], dx = (i - q[0]) / q[2], dy = (j - q[1]) / q[3], dd = dx * dx + dy * dy;
          if (dd <= 1) m = Math.max(m, 1 - dd * 0.4);
        }
        if (!m) continue;
        var light = (1 - j / 33) * 0.62 + m * 0.38 + (i < 34 ? 0.08 : 0), idx;
        if (light > 0.8) idx = 3; else if (light > 0.58) idx = 2; else if (light > 0.36) idx = 1; else idx = 0;
        if (((i + j) & 1) && Math.abs(light - 0.58) < 0.065) idx = 3;
        if (((i + j) & 1) && Math.abs(light - 0.36) < 0.055) idx = 1;
        fP(g, pal.cloud[idx], i, j);
      }
    });
  }
  function islandSprite(seed, pal) {
    var key = 'risl' + seed + pal.land[0], w = seed === 0 ? 100 : 132, h2 = 38;
    return fBake(key, w, h2, function (g) {
      var peaks = seed === 0 ? [[24, 17], [52, 9], [78, 15]] : [[20, 13], [44, 7], [64, 16], [92, 11], [114, 6]];
      for (var x = 0; x < w; x++) {
        var hgt = 0;
        peaks.forEach(function (pq) { var u = 1 - Math.abs(x - pq[0]) / (pq[1] * 3.4); if (u > 0) hgt = Math.max(hgt, u * pq[1]); });
        hgt = Math.round(hgt * (0.72 + 0.28 * Math.abs(Math.sin(x * 0.36 + seed * 1.9))));
        if (hgt < 1) continue;
        for (var j = 0; j < hgt; j++) {
          var lit = Math.sin(x * 0.21 + seed * 2.1) > 0.15;
          var idx = j >= hgt - 1 ? 3 : (lit && ((x + j) & 1) === 0 ? 2 : (j < hgt * 0.35 ? 1 : 0));
          fP(g, pal.land[idx], x, h2 - 2 - j);
        }
      }
      /* palms on the peaks: leaning trunk + 1px ink fronds */
      peaks.forEach(function (pq, pi) {
        var bx0 = pq[0] + (pi & 1 ? 3 : -3), by0 = h2 - 2 - Math.min(pq[1], 14), th2 = 9 + pi;
        for (var k2 = 0; k2 < th2; k2++) { var tx2 = bx0 + Math.round(Math.sin(k2 * 0.35 + pi) * 2) + (pi & 1 ? 1 : -1); fP(g, pal.land[1], tx2, by0 - k2); fP(g, pal.land[0], tx2 + 1, by0 - k2); }
        var tx3 = bx0 + Math.round(Math.sin((th2 - 1) * 0.35 + pi) * 2) + (pi & 1 ? 1 : -1), ty3 = by0 - th2 + 1;
        [[-7, 1], [-5, -1], [-3, -3], [3, -3], [5, -1], [7, 1], [-1, -4], [1, -4]].forEach(function (fq) {
          for (var q = 0; q < 5; q++) {
            var fx = tx3 + Math.round(fq[0] * (0.35 + q / 6)), fy = ty3 + Math.round(fq[1] * (0.35 + q / 6) + q * 0.55);
            fP(g, q < 2 ? pal.land[2] : pal.land[1], fx, fy);
          }
        });
      });
    });
  }
  function swellRows(ctx, x0, x1, yTop, yBot, t, night, storm) {
    var pal = storm ? ['#0b1520', '#15293f', '#21405f', '#35648c', '#a7c9e6'] : night ? ['#06121d', '#0f2942', '#1d4262', '#336691', '#b6dbf4'] : ['#0a3c58', '#156687', '#2290b3', '#48bcd6', '#f0fdff'];
    var y = 4, gap = 6, r = 0, span = Math.max(1, yBot - yTop);
    while (y < span) {
      var ry = yTop + y, depth = y / span, amp = 1.0 + depth * 4.4, freq = 0.058 - depth * 0.03, sp = 0.65 + depth * 1.05, seed = r * 1.7;
      var bodyH = Math.max(1, Math.round(1 + depth * 2.4));
      for (var x = x0; x < x1; x++) {
        var ph = x * freq + t * sp + seed, s = Math.sin(ph) + 0.45 * Math.sin(ph * 2.07 + seed * 2.3);
        var wy = ry + Math.round(s * amp);
        ctx.fillStyle = s > 0.42 ? pal[3] : s > -0.2 ? pal[2] : pal[1];
        ctx.fillRect(x, wy, 1, bodyH);
        if (s > 0.6) {
          ctx.fillStyle = pal[4]; ctx.fillRect(x, wy - 1, 1, 1);
          if (((x + r) & 3) === 0) { ctx.fillStyle = pal[4]; ctx.fillRect(x + 1, wy - 1, 2, 1); }
          ctx.fillStyle = pal[0]; ctx.fillRect(x, wy + bodyH, 1, 1);
        } else if (s < -0.55) {
          ctx.fillStyle = pal[0]; ctx.fillRect(x, wy + bodyH, 1, 1);
        }
      }
      y += gap; gap = Math.min(24, gap + 1.4); r++;
    }
  }
  function drawLanternReflection(ctx, t, night) {
    /* warm dithered reflection column from the dock lantern across the water right of the pier */
    for (var y = 256; y < 320; y += 2) {
      if (Math.sin(y * 0.5 + t * 2.1) < -0.55) continue;
      var spread = 3 + (y - 256) * 0.13, cxr = 192 + Math.sin(t * 1.7 + y * 0.33) * 4 + (y - 256) * 0.06;
      for (var x = Math.round(cxr - spread); x <= cxr + spread; x += 1) {
        if (bayAt(x, y) < Math.round((1 - ((y - 256) / 64)) * 9 + 4)) {
          ctx.fillStyle = y < 272 ? '#fff1c0' : (y < 294 ? '#ffc857' : '#e08a2a');
          ctx.fillRect(x, y, 2, 1);
        }
      }
      if ((y & 3) === 0) fP(ctx, '#fffbe6', Math.round(cxr), y);
    }
  }

  /* Rail fishing fills every viewport: sky and sea run edge to edge, and the 480x320 rail scene sits
     in the safe band above the touch pads (portrait) or centred in the wider buffer (landscape) so the
     rod, bobber and line never sit under the D-pad or A/B. The catch result is a top-docked ribbon. */
  FISH.draw = function (ctx, g, hot) {
    if (!F) return;
    var t = Extras.util.M.t, c = F.ctx;
    var V = window.Viewport || {};
    var vw = V.w || W, vh = V.h || H, port = !!V.portrait;
    var ox = 0, oy = 0;
    if (port) oy = Math.max(0, vh - 238 - 320 + 4);
    else if (vw > W) ox = Math.round((vw - W) / 2);
    var PX = function (v) { return ox + v; }, PY = function (v) { return oy + v; };
    var horizon = oy + 150, pal = railPal(c);
    ctx.drawImage(bakeRailBackdrop(vw, vh, horizon, pal), 0, 0);
    /* drifting GBA cumulus clouds with Bayer-dithered lobes and ink outline */
    var skyRoom = horizon - 46;
    for (var ci = 0; ci < (port ? 5 : 4); ci++) {
      var cs = cloudSprite(ci % 3, pal), cw2 = cs.width, spd2 = 4 + (ci % 2) * 3 + ci;
      var cx0 = ((t * spd2 + ci * 157) % (vw + cw2 + 60)) - cw2 - 30;
      var cy0 = (port ? 26 : 14) + ci * (port ? 62 : 30) + Math.round(Math.sin(t * 0.4 + ci) * 2);
      if (cy0 < skyRoom) ctx.drawImage(cs, Math.round(cx0), cy0);
    }
    /* horizon islands: silhouetted palms with moonlit rim dither */
    var islA = islandSprite(0, pal), islB = islandSprite(1, pal), islY = horizon - islA.height + 1;
    ctx.drawImage(islB, Math.round(ox + vw * 0.60), islY);
    ctx.drawImage(islA, Math.round(ox + vw * 0.24), horizon - islA.height + 4);
    /* stars (night) or sun; the moon is drawn with a dithered halo and carved crescent */
    var mx = vw - 64, my = port ? 96 : 44;
    if (c.night && !c.storm) {
      var starH = Math.max(60, Math.min(horizon - 8, port ? 440 : horizon - 6));
      for (var s = 0; s < 36; s++) {
        var sx0 = (s * 67 + 13) % (vw - 6) + 3, sy0 = (s * 29 + 7) % Math.max(40, starH) + 6;
        if (sy0 > horizon - 8 || (sx0 > mx - 26 && sx0 < mx + 26 && sy0 > my - 26 && sy0 < my + 26)) continue;
        var tw = (s + Math.floor(t * 2)) % 4;
        R(ctx, sx0, sy0, 1, 1, tw ? (s % 5 === 0 ? '#cfe8ff' : '#fdf6e3') : '#90e0ef');
        if (s % 7 === 0) { R(ctx, sx0 - 1, sy0, 3, 1, tw ? '#cfd6e4' : '#90e0ef'); R(ctx, sx0, sy0 - 1, 1, 3, tw ? '#cfd6e4' : '#90e0ef'); }
      }
    }
    drawRailMoon(ctx, mx, my, c.night ? 12 : 13, c.night, pal);
    /* layered rolling swells from the horizon to the bottom edge */
    swellRows(ctx, 0, vw, horizon + 1, vh, t, c.night, c.storm);
    /* moon/sun path: broken dithered shimmer dashes down the water, fading with depth */
    if (!c.storm) {
      var reflEnd = port ? Math.min(vh, oy + 452) : vh;
      for (var ry2 = horizon + 4; ry2 < reflEnd; ry2 += 4) {
        var rc = (ry2 - horizon) / Math.max(1, reflEnd - horizon);
        var wave = Math.sin(ry2 * 0.42 + t * 2.2) + Math.sin(ry2 * 0.17 - t * 1.3);
        if (wave < -0.15) continue;
        var rw = 2 + Math.round((1 - rc) * 3 + (wave + 1.15) * 1.4);
        var cxr2 = mx + Math.round(Math.sin(ry2 * 0.31 + t * 1.7) * 3) + Math.round(rc * 5);
        var colR = c.night ? (rc < 0.32 ? '#dbe7ff' : rc < 0.62 ? '#9bb6e2' : '#6d89b8') : (rc < 0.35 ? '#fffbe0' : rc < 0.65 ? '#ffe08a' : '#d9a95a');
        for (var rx2 = -rw; rx2 <= rw; rx2 += 2) {
          if (Math.abs(rx2) <= rw - 3 || ((rx2 + ry2) & 2) === 0) { ctx.fillStyle = colR; ctx.fillRect(cxr2 + rx2, ry2, 2, 1); }
        }
        if (rc < 0.22) fP(ctx, '#fffbe6', cxr2, ry2);
      }
    }
    ctx.save(); ctx.translate(ox, oy);
    drawLanternReflection(ctx, t, c.night);
    darters(ctx, t, c);
    reefLife(ctx, t, c);
    drawRail(ctx, t);
    /* the outfitted pirate with a rod, idling on the 4-frame strip (headBob = [0,-1,0,+1]) */
    var sets = pirateSets();
    var fr = (sets && (sets.right || sets.down)) || Art.pirate.right || Art.pirate.down;
    var walkIdx = Math.floor(t * 4) % 4;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    /* 48x64 raster source at the 32x40 world footprint at the rail; the rail line overlaps the boots */
    ctx.drawImage(fr[walkIdx] || fr[0], 0, 0, 48, 64, 40, 212, 32, 40);
    ctx.restore();
    var rx = 62, ry = 234;
    var bendAmt = F.phase === 'fight' ? 6 + F.tension * 16 + Math.sin(t * 10) * 1.5 : F.phase === 'bite' ? 7 + Math.sin(t * 22) * 3 : F.phase === 'cast' ? -5 + (F.castT / 0.55) * 9 : F.phase === 'wait' ? 1 + Math.sin(t * 2) : 0;
    var tp = bentRod(ctx, rx, ry, bendAmt, t), tipx = Math.round(tp.x), tipy = Math.round(tp.y);
    /* bobber + line */
    var bx = F.bx, by = F.by;
    if (F.phase === 'ready') { bx = tipx; by = tipy + 8; }
    else if (F.phase === 'cast') { var k = F.castT / 0.55; bx = tipx + (F.bx - tipx) * k; by = tipy + (F.by - tipy) * k - Math.sin(k * Math.PI) * 40; }
    else if (F.phase === 'bite') by = F.by + 4;
    else if (F.phase === 'fight') { bx = F.bx - (F.prog * (F.bx - 190)); by = F.by + Math.sin(t * 9) * 2; }
    for (var l = 0; l <= 24; l++) { var lu = l / 24; var lx = tipx + (bx - tipx) * lu, ly = tipy + (by - tipy) * lu + Math.sin(lu * Math.PI) * (F.phase === 'fight' ? 3 + F.tension * -3 : 6); R(ctx, lx, ly, 1, 1, F.tension > 0.85 && F.phase === 'fight' ? '#c1121f' : '#fdf6e3'); }
    /* flexing rod spray: droplets flick off the whipping tip and line while fighting */
    if (F.phase === 'fight') {
      var sprayN = 3 + Math.round(F.tension * 5);
      for (var qs = 0; qs < sprayN; qs++) {
        var qp = (t * (2.2 + F.tension * 2.2) + qs * 0.19) % 1;
        var sx2 = tipx + (bx - tipx) * qp, sy2 = tipy + (by - tipy) * qp - Math.sin(qp * Math.PI) * 9 + Math.round(Math.sin(t * 9 + qs) * 2);
        if (qs % 2) R(ctx, Math.round(sx2), Math.round(sy2), 2, 1, '#eafcff'); else R(ctx, Math.round(sx2), Math.round(sy2), 1, 1, '#9fd8e6');
        if (qs === 0 && F.tension > 0.82) R(ctx, Math.round(sx2) - 1, Math.round(sy2) - 1, 1, 1, '#fff1c9');
      }
    }
    if (F.phase !== 'ready') {
      ctx.drawImage(bobberSprite(Math.floor(t * 8) & 1, F.phase === 'fight' && F.tension > 0.6), Math.round(bx - 8), Math.round(by - 7));
      if (F.phase === 'wait' || F.phase === 'ready') for (var rg = 0; rg < 3; rg++) { var rr = ((F.ring || t) / 1.2 + rg / 3) % 1; ring(ctx, bx, by + 3, 3 + rr * 16, 1 + rr * 5, rr < 0.5 ? '#eafcff' : '#9fd8e6', rr < 0.7 ? 8 : 4); }
      if (F.phase === 'fight') for (var rf = 0; rf < 4; rf++) { var rq = (t * 1.6 + rf / 4) % 1; ring(ctx, bx, by + 3, 4 + rq * 22, 1 + rq * 7, '#eafcff', rq < 0.6 ? 10 : 5); }
      if (F.phase === 'bite') { var jj = Math.floor(t * 12) % 2; ctx.drawImage(splashSprite(jj), Math.round(bx - 15), Math.round(by - 9)); }
    }
    if (F.shadow && (F.phase === 'wait')) { ctx.drawImage(fishShadow(), Math.round(F.shadow.x - 15), Math.round(F.shadow.y - 2)); }
    if (F.phase === 'fight' && F.fish) {
      var fp = F.fish, fx = bx + 10, fy = by + 22 + Math.sin(t * 6) * 3;
      ctx.globalAlpha = 0.9; drawFish(ctx, fx, fy, fp.sp, fp.tr, F.pull < 0, t); ctx.globalAlpha = 1;
    }
    ctx.restore();
    /* catch result: compact top-docked ribbon (replaces the centred parchment card) */
    if (F.phase === 'result' && F.res) {
      var r = F.res, f = r.fish, nmL = f.sp.name + (f.tr ? ' *' : ''), subL = f.size + ' CM    WORTH ' + r.val + 'g' + (r.isNew ? '    NEW!' : '');
      var note = r.stored ? 'STOWED IN THE BAG. COOK IT BELOW DECK OR SELL AT A SEAPOST.' : 'THE HOLD IS FULL - THIS ONE WENT BACK.';
      var rspec;
      if (port) rspec = { title: f.tr ? 'TROPHY CATCH!' : 'YOU LANDED A', portLines: [nmL, subL].concat(Extras.util.wrapLines(note, 32)), buttons: [{ label: '[A] CAST AGAIN', primary: true, fn: function () { FISH.A(); } }, { label: '[B] BACK', fn: function () { FISH.B(); } }] };
      else rspec = { title: f.tr ? 'TROPHY CATCH!' : 'YOU LANDED A', line2: nmL + '  ' + subL, note: r.stored ? 'COOK IT BELOW DECK OR SELL AT A SEAPOST.' : 'HOLD FULL - THIS ONE WENT BACK.', buttons: [{ label: '[A] CAST AGAIN', primary: true, fn: function () { FISH.A(); } }, { label: '[B] BACK', fn: function () { FISH.B(); } }] };
      if (window.Horizon && Horizon.ribbon) Horizon.ribbon(ctx, { vw: vw, vh: vh, port: port }, rspec, hot);
      return;
    }
    /* HUD: title plaque top-left, weather + bag top-right, BACK plate under the title */
    Art.panel(ctx, 6, 6, 190, 28, 'dark');
    T(ctx, 'RAIL FISHING', 14, 11, 'gold');
    T(ctx, REGION_NAME[F.ctx.region] || 'OPEN SEA', 14, 22, 'teal');
    Art.panel(ctx, vw - 100, 6, 94, 28, 'dark');
    T(ctx, F.ctx.storm ? 'STORM' : F.ctx.night ? 'NIGHT' : 'DAYTIME', vw - 12, 11, F.ctx.storm ? 'red' : 'white', 'right');
    T(ctx, 'BAG ' + Extras.S().bag.length + '/48', vw - 12, 22, 'grey', 'right');
    btn(hot, ctx, 6, 40, port ? 64 : 58, port ? 26 : 22, 'BACK', function () { Extras.close(); });
    var msg = { ready: '[A] CAST THE LINE', cast: '', wait: 'WAITING FOR A BITE...', bite: '[A] NOW! HOOK IT!', fight: '' }[F.phase];
    var msgCol = F.phase === 'bite' ? 'red' : 'ink';
    if (msg) {
      if (port) { Art.panel(ctx, PX(8), PY(292), 464, 24, 'parch'); Art.text(ctx, Viewport.clipText(msg, 38), PX(240), PY(298), { color: msgCol, align: 'center', shadow: null, scale: 2 }); }
      else { Art.panel(ctx, PX(108), PY(288), 264, 18, 'parch'); T(ctx, msg, PX(240), PY(293), msgCol, 'center', null); }
    }
    if (F.phase === 'ready') {
      Art.panel(ctx, PX(170), PY(262), 140, 18, 'dark');
      R(ctx, PX(176), PY(268), 128, 6, '#0c141c'); R(ctx, PX(176) + Math.round(F.meter * 126) - 2, PY(266), 4, 10, '#f9c74f');
      T(ctx, 'CAST POWER', PX(240), PY(252), 'grey', 'center');
    }
    if (F.phase === 'fight') {
      /* ONE directional pull banner + the LINE/FISH gauge panel: no stacked repeat prompts */
      var hpAll = Extras.util.held(), ctr = (F.pull > 0 && hpAll.left) || (F.pull < 0 && hpAll.right), wrong = (F.pull > 0 && hpAll.right) || (F.pull < 0 && hpAll.left);
      var danger = F.tension > 0.82, slack = F.tension < 0.15, bl = Math.floor(t * 9) % 2;
      var holdWord = F.pull > 0 ? 'LEFT' : 'RIGHT';
      var banners = F.grace > 0 ? 'GET READY...' : F.hard ? 'HARD PULL - HOLD ' + holdWord : ctr ? 'HOLD ' + holdWord + ' - GOOD!' : 'HOLD ' + holdWord + ' + [A] TO REEL';
      var bCol = F.grace > 0 ? 'teal' : danger ? (bl ? 'white' : 'gold') : ctr ? 'green' : F.hard ? 'gold' : 'white';
      /* pixel arrow helper: points the way the fish pulls, pulsing on a hard pull */
      var arrow = function (tipX, tipY, dir, hot, k) {
        var shaftW = 16 * k, shaftH = 6 * k, headW = 12 * k, headH = 6 * k, sx = dir > 0 ? tipX - shaftW - headW + 2 : tipX + headW - 2;
        R(ctx, sx - 1, tipY - shaftH / 2 - 1, shaftW + 2, shaftH + 2, '#10141f');
        R(ctx, sx, tipY - shaftH / 2, shaftW, shaftH, hot ? '#fff1c9' : '#f9c74f');
        R(ctx, sx + 1, tipY + shaftH / 2 - 1, shaftW - 1, 1, '#8a4a12');
        for (var i = 0; i <= headW; i++) {
          var hw = Math.round(i * headH / headW);
          var hx = dir > 0 ? tipX - headW + i : tipX + headW - i;
          R(ctx, hx, tipY - hw - 1, 1, hw * 2 + 3, '#10141f');
        }
        for (var j = 1; j <= headW - 1; j++) {
          var hw2 = Math.round(j * headH / headW);
          var hx2 = dir > 0 ? tipX - headW + j : tipX + headW - j;
          R(ctx, hx2, tipY - hw2, 1, hw2 * 2 + 1, j > headW - 4 ? (hot ? '#fff1c9' : '#ffd166') : (hot ? '#fff1c9' : '#f9c74f'));
          R(ctx, hx2, tipY + hw2, 1, 1, '#8a4a12');
        }
        R(ctx, tipX, tipY, 1, 1, '#10141f');
      };
      if (port) {
        /* tall phone: 2x LINE/FISH gauge top-left, one full-width directional banner above the scene */
        Art.panel(ctx, 8, 72, 216, 66, 'dark');
        Art.text(ctx, 'LINE', 14, 75, { color: 'white', scale: 2, shadow: 'dark' });
        R(ctx, 76, 76, 138, 10, '#0c141c'); R(ctx, 78, 78, Math.max(1, Math.round(134 * F.tension)), 6, danger ? (bl ? '#ff3a2a' : '#c1121f') : slack ? '#adb5bd' : '#52b788');
        R(ctx, 78 + Math.round(134 * 0.82), 75, 1, 12, '#fff6d8');   /* snap threshold tick */
        Art.text(ctx, 'FISH', 14, 90, { color: 'white', scale: 2, shadow: 'dark' });
        R(ctx, 76, 91, 138, 10, '#0c141c'); R(ctx, 78, 93, Math.max(1, Math.round(134 * F.prog)), 6, '#f9c74f');
        if (F.grace > 0) R(ctx, 78, 104, Math.round(134 * (F.grace / 1.15)), 3, '#90e0ef');
        if (danger) {
          /* bright outlined SNAP RISK! chip: high contrast on dark slate, inside the panel padding */
          var cwD = Art.textWidth('SNAP RISK!', 2) + 12;
          R(ctx, 12, 108, cwD + 2, 20, bl ? '#fff1c9' : '#ff6a4a');
          R(ctx, 13, 109, cwD, 18, bl ? '#c1121f' : '#7a1410');
          R(ctx, 13, 109, cwD, 2, bl ? '#fff1c9' : '#ff8a5a');
          Art.text(ctx, 'SNAP RISK!', 19, 111, { color: bl ? '#fffbe6' : '#ffd166', scale: 2, shadow: 'dark' });
        } else {
          var cueP = F.grace > 0 ? 'SETTLING...' : slack ? 'SLACK - REEL!' : ctr ? 'GOOD COUNTER!' : wrong ? 'WRONG WAY!' : F.hard ? 'HARD PULL!' : 'HOLD STEADY';
          Art.text(ctx, cueP, 14, 111, { color: F.grace > 0 ? 'teal' : slack ? 'steel' : ctr ? 'green' : wrong ? 'gold' : 'white', scale: 2, shadow: 'dark' });
        }
        Art.panel(ctx, PX(8), PY(122), 464, 32, 'dark');
        R(ctx, PX(12), PY(126), 456, 1, bCol === 'white' ? '#f9c74f' : '#3a5a70');
        Art.text(ctx, banners, PX(232), PY(131), { color: bCol, align: 'center', scale: 2, shadow: 'dark' });
        arrow(F.pull > 0 ? PX(462) : PX(18), PY(138), F.pull > 0 ? 1 : -1, F.hard && bl, 2);
      } else {
        /* landscape: gauge panel top-centre, one banner under it with the pull arrow */
        var fx0 = PX(176), fy0 = PY(36);
        Art.panel(ctx, fx0, fy0, 128, 66, 'dark');
        T(ctx, 'LINE', fx0 + 7, fy0 + 6, 'white', 'left'); R(ctx, fx0 + 36, fy0 + 6, 84, 7, '#0c141c');
        R(ctx, fx0 + 37, fy0 + 7, Math.max(1, Math.round(82 * F.tension)), 5, danger ? (bl ? '#ff3a2a' : '#c1121f') : slack ? '#adb5bd' : '#52b788');
        R(ctx, fx0 + 37 + Math.round(82 * 0.82), fy0 + 5, 1, 9, '#fff6d8');
        T(ctx, 'FISH', fx0 + 7, fy0 + 20, 'white', 'left'); R(ctx, fx0 + 36, fy0 + 21, 84, 7, '#0c141c'); R(ctx, fx0 + 37, fy0 + 22, Math.max(1, Math.round(82 * F.prog)), 5, '#f9c74f');
        if (F.grace > 0) R(ctx, fx0 + 38, fy0 + 31, Math.round(80 * (F.grace / 1.15)), 2, '#90e0ef');
        if (danger) {
          var cwD2 = Art.textWidth('SNAP RISK!', 1) + 10;
          R(ctx, fx0 + 6, fy0 + 38, cwD2 + 2, 15, bl ? '#fff1c9' : '#ff6a4a'); R(ctx, fx0 + 7, fy0 + 39, cwD2, 13, bl ? '#c1121f' : '#7a1410');
          R(ctx, fx0 + 7, fy0 + 39, cwD2, 2, bl ? '#fff1c9' : '#ff8a5a');
          T(ctx, 'SNAP RISK!', fx0 + 12, fy0 + 42, bl ? 'white' : 'gold', 'left', 'dark');
        } else {
          var cueL = F.grace > 0 ? 'SETTLING...' : slack ? 'SLACK - REEL!' : ctr ? 'GOOD COUNTER!' : wrong ? 'WRONG WAY!' : F.hard ? 'HARD PULL!' : 'HOLD STEADY';
          T(ctx, cueL, fx0 + 7, fy0 + 42, F.grace > 0 ? 'teal' : slack ? 'steel' : ctr ? 'green' : wrong ? 'gold' : 'white', 'left');
        }
        Art.panel(ctx, PX(104), PY(126), 272, 22, 'dark');
        R(ctx, PX(108), PY(129), 264, 1, '#3a5a70');
        T(ctx, banners, PX(240), PY(133), bCol, 'center', 'dark');
        arrow(F.pull > 0 ? PX(372) : PX(108), PY(137), F.pull > 0 ? 1 : -1, F.hard && bl, 1);
      }
    }
  };

  /* ------------------------------------------------------------ baked pixel-art kit (Pass 1 revamp) */
  var FA = {};
  var FWD = ['#1f130b', '#4a2c17', '#7c4f27', '#b27a3c'];
  var FBP = ['#1b110c', '#3b2414', '#5f3c20', '#8a5a30'];
  function fP(g, c, x, y) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function fMix(a, b, t) {
    function h(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
    var A0 = h(a), B0 = h(b);
    function q(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }
    return '#' + q(A0[0] + (B0[0] - A0[0]) * t) + q(A0[1] + (B0[1] - A0[1]) * t) + q(A0[2] + (B0[2] - A0[2]) * t);
  }
  function fRamp(mid) { return [fMix(mid, '#0c0704', 0.66), fMix(mid, '#0c0704', 0.34), mid, fMix(mid, '#fff0c8', 0.38)]; }
  function fOutline(c) {
    var w = c.width, h2 = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, w, h2), d = im.data, col = [26, 19, 14];
    function solid(x, y) { return x >= 0 && y >= 0 && x < w && y < h2 && d[(y * w + x) * 4 + 3] > 24; }
    var out = [];
    for (var y = 0; y < h2; y++) for (var x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.push([x, y]);
    }
    for (var i = 0; i < out.length; i++) { var o = (out[i][1] * w + out[i][0]) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
    g.putImageData(im, 0, 0);
  }
  function fBake(key, w, h2, fn, ol) {
    if (FA[key]) return FA[key];
    var c = document.createElement('canvas'); c.width = w; c.height = h2;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    fn(g, w, h2);
    if (ol !== false) fOutline(c);
    FA[key] = c; return c;
  }
  function fBox(g, x, y, w, h2, pal, ph) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h2 = Math.round(h2);
    for (var j = 0; j < h2; j++) for (var i = 0; i < w; i++) {
      var light = (1 - i / Math.max(1, w - 1)) * 0.58 + (1 - j / Math.max(1, h2 - 1)) * 0.42, c2;
      if (light > 0.74) c2 = pal[3]; else if (light > 0.48) c2 = pal[2]; else if (light > 0.24) c2 = pal[1]; else c2 = pal[0];
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.48) < 0.08) c2 = pal[3];
      if (((i + j + (ph || 0)) & 1) && Math.abs(light - 0.24) < 0.07) c2 = pal[1];
      fP(g, c2, x + i, y + j);
    }
  }
  function fDith(g, col, x, y, w, h2, ph) {
    g.fillStyle = col;
    for (var j = 0; j < h2; j++) for (var i = ((j + (ph || 0)) & 1); i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
  }
  /* ------------------------------------------------------------ fishing scene: pier, bobber, splash */
  function pierSprite() {
    return fBake('pier', 180, 78, function (g) {
      /* deck: perspective planks, grain, nails, wet edge */
      var rows = [[20, 5], [25, 6], [31, 7], [38, 8], [46, 9], [55, 10], [65, 13]];
      rows.forEach(function (rw, r) {
        var y0 = rw[0], rh = rw[1], ex = 172 - (r & 1) * 3;
        fBox(g, 0, y0, ex, rh, FWD, r * 2);
        for (var k = 0; k < 7; k++) {
          var gx = (k * 29 + r * 17) % (ex - 12) + 2, gy = y0 + 1 + ((k * 3 + r) % Math.max(1, rh - 2));
          g.fillStyle = (k + r) % 2 ? FWD[1] : FWD[2]; g.fillRect(gx, gy, 6 + (k % 3) * 3, 1);
          g.fillStyle = FWD[3]; g.fillRect(gx + 2, gy + 1, 3, 1);
        }
        g.fillStyle = FWD[0]; g.fillRect(0, y0 + rh - 1, ex + 2, 1);
        g.fillStyle = FWD[3]; g.fillRect(0, y0, ex, 1);
        g.fillStyle = '#c9a35f'; g.fillRect(3, y0 + 1, 2, 1); g.fillRect(ex - 6, y0 + 1, 2, 1);
        g.fillStyle = FWD[0]; g.fillRect(4, y0 + 2, 1, 2); g.fillRect(ex - 5, y0 + 2, 1, 2);
        fDith(g, 'rgba(8,5,3,.30)', 0, y0 + rh - 2, ex, 1, r);
        /* right-hand end cap: dark timber thickness */
        g.fillStyle = FWD[0]; g.fillRect(ex, y0, 178 - ex, rh); g.fillStyle = FWD[1]; g.fillRect(ex + 1, y0 + 1, 2, rh - 2);
      });
      g.fillStyle = '#120b07'; g.fillRect(177, 20, 3, 58);
      /* water lapping over the bottom-right corner */
      fDith(g, '#16283c', 0, 72, 180, 6, 0); fDith(g, '#0e1b2c', 0, 74, 180, 4, 1);
      /* rail: heavy top beam, posts, rope swags */
      fBox(g, 0, 2, 178, 9, FBP, 1); g.fillStyle = FBP[3]; g.fillRect(0, 2, 178, 1); g.fillStyle = '#120b07'; g.fillRect(0, 10, 178, 2);
      for (var b = 0; b < 12; b++) { g.fillStyle = FBP[1]; g.fillRect(6 + b * 15, 5, 7, 1); g.fillStyle = FBP[3]; g.fillRect(8 + b * 15, 6, 4, 1); }
      [4, 48, 92, 136].forEach(function (px) {
        fBox(g, px, 2, 9, 24, FBP, px); g.fillStyle = FBP[0]; g.fillRect(px, 2, 1, 24); g.fillRect(px + 8, 2, 1, 24); g.fillStyle = FBP[3]; g.fillRect(px + 1, 3, 1, 20);
        fBox(g, px - 1, 1, 11, 4, FBP, 2); g.fillStyle = '#14100c'; g.fillRect(px, 23, 9, 2);
        g.fillStyle = '#8a8270'; g.fillRect(px + 4, 13, 2, 2); g.fillStyle = '#d8d0b8'; g.fillRect(px + 4, 13, 1, 1);
      });
      [[13, 48], [57, 92], [101, 136]].forEach(function (seg) {
        for (var x = seg[0]; x <= seg[1]; x++) {
          var u = (x - seg[0]) / (seg[1] - seg[0]), sy = 13 + Math.round(Math.sin(u * Math.PI) * 5);
          g.fillStyle = '#14100c'; g.fillRect(x, sy, 1, 3); g.fillStyle = (x + sy) % 3 === 0 ? '#e0c080' : '#c9a35f'; g.fillRect(x, sy, 1, 2);
          g.fillStyle = '#8a6a34'; g.fillRect(x, sy + 2, 1, 1);
        }
      });
      /* mooring bollard with rope coil */
      fBox(g, 154, 28, 14, 24, FBP, 2); g.fillStyle = FBP[0]; g.fillRect(154, 28, 1, 24); g.fillRect(167, 28, 1, 24); fBox(g, 151, 25, 20, 5, FBP, 1);
      for (var c2 = 0; c2 < 3; c2++) { g.fillStyle = '#14100c'; g.fillRect(150, 35 + c2 * 4, 22, 4); g.fillStyle = c2 % 2 ? '#c9a35f' : '#e0c080'; g.fillRect(151, 36 + c2 * 4, 20, 2); g.fillStyle = '#8a6a34'; g.fillRect(153, 38 + c2 * 4, 16, 1); }
      g.fillStyle = '#14100c'; g.fillRect(168, 44, 9, 3); g.fillStyle = '#c9a35f'; g.fillRect(168, 44, 8, 2); g.fillRect(171, 46, 3, 5); g.fillStyle = '#8a6a34'; g.fillRect(172, 50, 2, 1);
      /* bucket on the planks */
      fBox(g, 108, 56, 20, 16, ['#2a2a30', '#4a4a54', '#6e6e7c', '#a8a8b8'], 1); g.fillStyle = '#14100c'; g.fillRect(107, 55, 22, 2); g.fillStyle = '#8a8a9a'; g.fillRect(109, 55, 16, 1);
      g.fillStyle = '#3a3a44'; g.fillRect(108, 61, 20, 1); g.fillRect(108, 68, 20, 1); g.fillStyle = '#caf0f8'; g.fillRect(111, 57, 8, 2); g.fillStyle = '#9fd8e6'; g.fillRect(110, 58, 2, 1);
      g.fillStyle = '#14100c'; g.fillRect(114, 48, 1, 8); g.fillRect(115, 47, 6, 1); g.fillRect(121, 48, 1, 6);
      /* lantern hanging on the third post with warm halo */
      for (var gy2 = 0; gy2 < 26; gy2++) for (var gx2 = 0; gx2 < 26; gx2++) {
        var d = Math.hypot(gx2 - 13, gy2 - 12) / 13;
        if (d < 1 && ((gx2 + gy2) & 1) === 0) fP(g, d < 0.5 ? 'rgba(255,209,107,.42)' : 'rgba(255,150,60,.20)', 84 + gx2, 12 + gy2);
      }
      g.fillStyle = '#14100c'; g.fillRect(91, 11, 11, 18); g.fillStyle = '#3a2414'; g.fillRect(92, 12, 9, 4); g.fillStyle = '#f4ecd8'; g.fillRect(94, 16, 5, 9); g.fillStyle = '#ffd166'; g.fillRect(95, 17, 3, 7); g.fillStyle = '#fffbe0'; g.fillRect(96, 19, 1, 4);
      g.fillStyle = '#5f3c20'; g.fillRect(92, 26, 9, 3); g.fillStyle = '#8a5a30'; g.fillRect(93, 26, 5, 1); g.fillStyle = '#14100c'; g.fillRect(96, 9, 1, 3);
      /* fish crate with ice and a tail poking out */
      g.fillStyle = '#14100c'; g.fillRect(4, 26, 25, 21);
      fBox(g, 5, 27, 22, 18, FWD, 2);
      g.fillStyle = '#120b07'; g.fillRect(5, 34, 22, 1); g.fillRect(5, 41, 22, 1);
      fDith(g, 'rgba(6,4,2,.35)', 6, 39, 20, 5, 0);
      g.fillStyle = '#c9a35f'; g.fillRect(8, 30, 2, 2); g.fillRect(21, 28, 2, 5); fP(g, '#fff3b0', 8, 30);
      for (var ic = 0; ic < 4; ic++) { fP(g, '#caf0f8', 12 + ic * 3, 28 + (ic & 1)); fP(g, '#eafcff', 13 + ic * 3, 28); }
      g.fillStyle = '#d8c8a0'; g.fillRect(18, 20, 2, 6); g.fillStyle = '#8a7a5a'; g.fillRect(20, 19, 2, 5); g.fillStyle = '#14100c'; g.fillRect(17, 19, 6, 1);
      /* coiled dock rope */
      [0, 1, 2].forEach(function (rr) {
        for (var a2 = 0; a2 < 44; a2++) {
          var an = a2 / 44 * Math.PI * 2, qx = Math.round(80 + Math.cos(an) * (16 - rr * 4)), qy = Math.round(51 + Math.sin(an) * (6 - rr * 1.5) + rr);
          fP(g, '#14100c', qx + 1, qy + 1);
        }
        for (var a3 = 0; a3 < 44; a3++) {
          var an2 = a3 / 44 * Math.PI * 2, qx2 = Math.round(80 + Math.cos(an2) * (16 - rr * 4)), qy2 = Math.round(51 + Math.sin(an2) * (6 - rr * 1.5) + rr);
          fP(g, a3 % 5 < 2 ? '#e0c080' : '#c9a35f', qx2, qy2);
        }
      });
      g.fillStyle = '#14100c'; g.fillRect(95, 53, 9, 3); g.fillStyle = '#c9a35f'; g.fillRect(96, 53, 7, 2); fP(g, '#e0c080', 97, 53);
    });
  }
  function bobberSprite(f, tense) {
    var key = 'bob' + f + (tense ? 't' : '');
    return fBake(key, 16, 16, function (g) {
      var red = ['#5a1414', '#c1121f', '#f25c54', '#ffd0c0'], cream = ['#8a7a5a', '#d8c8a0', '#fdf6e3', '#ffffff'];
      for (var j = 2; j <= 11; j++) {
        var half = Math.round(4.6 * Math.sqrt(Math.max(0, 1 - Math.pow((j - 6.5) / 5.2, 2))));
        for (var i = -half; i <= half; i++) {
          var u = i / Math.max(1, half), light = (1 - Math.abs(u)) * 0.55 + (1 - Math.abs(j - 6.5) / 5.2) * 0.45, pal = j <= 6 ? red : cream, c2;
          if (light > 0.7) c2 = pal[3]; else if (light > 0.45) c2 = pal[2]; else if (light > 0.22) c2 = pal[1]; else c2 = pal[0];
          if (((i + j + f) & 1) && Math.abs(light - 0.45) < 0.09) c2 = pal[3];
          fP(g, c2, 8 + i, j);
        }
      }
      g.fillStyle = '#14100c'; g.fillRect(7, 1, 3, 4); g.fillStyle = '#fdf6e3'; g.fillRect(8, 1, 1, 3); g.fillStyle = '#c1121f'; g.fillRect(8, 0, 1, 1);
      fP(g, '#ffffff', f ? 7 : 6, 5); fP(g, cream[3], 6, 8);
      if (tense) { fP(g, '#caf0f8', 2, 11); fP(g, '#eafcff', 13, 11); fP(g, '#9fd8e6', 4, 9); fP(g, '#caf0f8', 12, 8); }
    });
  }
  function splashSprite(f) {
    return fBake('splash' + f, 30, 18, function (g) {
      var cols = ['#4a90a8', '#7fd8ee', '#caf0f8', '#ffffff'];
      for (var i = 0; i < 3; i++) {
        var cx = [5, 15, 25][i], hh = [7, 10, 6][i] + (f ? 2 : 0);
        for (var j = 0; j < hh; j++) {
          var v = j / hh, w = Math.max(1, Math.round((1 - v) * 3.4 * (0.6 + 0.4 * Math.sin(v * 3.14))));
          for (var k = -w; k <= w; k++) fP(g, v > 0.6 ? cols[1] : v > 0.32 ? cols[2] : cols[3], cx + k + (i - 1) * Math.round(v * 2), 16 - j);
        }
        fP(g, cols[2], cx + (i === 1 ? -5 : i === 0 ? 4 : 3), 16 - hh - 1 - (f && i === 1 ? 1 : 0));
      }
      for (var d = 0; d < 4; d++) { var dx = [3, 9, 20, 27][d], dy = 5 + ((d * 3 + f * 2) % 5); fP(g, cols[2], dx, dy); fP(g, cols[3], dx, dy - 1); }
      for (var x = 2; x < 28; x += 2) fP(g, (x + f) % 4 ? cols[2] : cols[1], x, 16 - ((x >> 2) & 1));
      for (var x2 = 4; x2 < 27; x2 += 3) fP(g, cols[1], x2, 15);
    });
  }
  function fishShadow() {
    return fBake('fishshadow', 30, 10, function (g) {
      for (var j = 0; j < 10; j++) {
        var v = (j - 4.5) / 4.5, w = Math.round(10 * Math.sqrt(Math.max(0, 1 - v * v)));
        for (var i = 8 - w; i <= 19 + w; i++) if (((i + j) & 1) === 0) fP(g, '#0a1b2e', i, j);
        if (w > 2) { for (var t = 0; t < w; t++) fP(g, '#0a1b2e', 4 - ((t * 3) >> 2) + (4 - j), j); fP(g, '#0a1b2e', 2 + Math.abs(j - 4), 4 - Math.abs(4 - j)); }
      }
    }, false);
  }
  function pilingsSprite() {
    return fBake('pilings', 112, 70, function (g) {
      /* diagonal cross brace behind the posts */
      for (var q = 0; q < 32; q++) { fP(g, FBP[0], 15 + q, 34 + Math.round(q * 0.6)); fP(g, FBP[1], 14 + q, 32 + Math.round(q * 0.6)); fP(g, FBP[2], 14 + q, 31 + Math.round(q * 0.6)); }
      var posts = [[6, 20, 8], [44, 34, 9], [82, 12, 8]]; /* x, top, w */
      posts.forEach(function (pt, pi) {
        fBox(g, pt[0], pt[1], pt[2], 70 - pt[1], FBP, pi + 1);
        g.fillStyle = FBP[3]; g.fillRect(pt[0] + 1, pt[1], 1, 70 - pt[1] - 2);
        g.fillStyle = FBP[0]; g.fillRect(pt[0] + pt[2] - 2, pt[1] + 1, 2, 70 - pt[1] - 2);
        /* lip cap, rope lashing, barnacles and moss */
        g.fillStyle = '#14100c'; g.fillRect(pt[0] - 1, pt[1], pt[2] + 2, 2); g.fillStyle = FBP[3]; g.fillRect(pt[0], pt[1] + 1, pt[2], 1);
        g.fillStyle = '#14100c'; g.fillRect(pt[0] - 1, pt[1] + 7, pt[2] + 2, 4); g.fillStyle = '#c9a35f'; g.fillRect(pt[0], pt[1] + 8, pt[2], 2); fP(g, '#e0c080', pt[0] + 1, pt[1] + 8);
        fP(g, '#8a8270', pt[0] + 2, pt[1] + 24 + pi * 3); fP(g, '#d8d0b8', pt[0] + 2, pt[1] + 23 + pi * 3);
        fP(g, '#2b3a34', pt[0] + 4, pt[1] + 36); fP(g, '#4a6a5a', pt[0] + 4, pt[1] + 37);
        fP(g, '#2b3a34', pt[0] + 3, pt[1] + 46 - pi * 2); fP(g, '#4a6a5a', pt[0] + 4, pt[1] + 46 - pi * 2);
      });
    });
  }
  function drawRail(ctx, t) {
    /* warm flickering lantern halo behind the pier (Bayer-dithered pool) */
    var lk = Math.floor(t * 7) % 2;
    for (var gy2 = 0; gy2 < 48; gy2++) for (var gx2 = 0; gx2 < 48; gx2++) {
      var dx2 = gx2 - 24, dy2 = gy2 - 22, dd2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
      if (dd2 > 23) continue;
      if (bayAt(94 + gx2, 234 + gy2) < Math.round((1 - dd2 / 23) * (lk ? 7 : 6))) {
        ctx.fillStyle = dd2 < 11 ? 'rgba(255,214,120,.36)' : 'rgba(255,158,40,.20)';
        ctx.fillRect(72 + gx2, 236 + gy2, 1, 1);
      }
    }
    ctx.drawImage(pierSprite(), 0, 242);
    ctx.drawImage(pilingsSprite(), 184, 252);
    /* shoreline surf foam: dithered wash along the pier edge */
    for (var wy = 296; wy < 320; wy += 2) {
      var wxs = 177 + Math.sin(t * 2.2 + wy * 0.37) * 4 + (wy - 296) * 0.08;
      R(ctx, Math.round(wxs), wy, 2 + ((wy >> 1) & 1), 1, (Math.floor(t * 3 + wy) & 1) ? '#eafcff' : '#9fd8e6');
      if ((wy & 3) === 0) R(ctx, Math.round(wxs) - 2, wy + 1, 2, 1, '#5fa8c8');
    }
    /* surf rings lapping around each piling base + dark waterline collar */
    [[194, 311], [232, 315], [270, 308]].forEach(function (pl, pi) {
      var lap = Math.round(Math.sin(t * 2.4 + pi * 1.9) * 1);
      R(ctx, pl[0] - 6, pl[1] + lap, 13, 2, '#0a1526');
      for (var k = 0; k < 26; k++) {
        var an = k / 26 * Math.PI * 2, qx = Math.round(pl[0] + Math.cos(an) * (9 + Math.sin(t * 2 + pi) * 1.5)), qy = Math.round(pl[1] + lap + 1 + Math.sin(an) * 2.4);
        if (bayAt(qx, qy) < 9) fP(ctx, k % 3 ? '#caf0f8' : '#fff6e0', qx, qy);
      }
      if ((Math.floor(t * 3 + pi) & 1)) fP(ctx, '#eafcff', pl[0] - 7 - pi, pl[1] + lap);
    });
    for (var i = 0; i < 9; i++) {
      var px = 2 + i * 19 + Math.round(Math.sin(t * 1.6 + i) * 3), py = 316 - (i & 1) * 2;
      fP(ctx, (Math.floor(t * 2.2) + i) & 1 ? '#caf0f8' : '#7fd8ee', px, py); fP(ctx, '#eafcff', px + 1, py);
    }
    fP(ctx, (Math.floor(t * 6) & 1) ? '#fff3b0' : '#ffd166', 96, 257); fP(ctx, '#ff9e1b', 95, 258); fP(ctx, '#ff9e1b', 97, 258); fP(ctx, '#fffbe0', 96, 256);
    fP(ctx, 'rgba(255,209,107,.5)', 92, 252); fP(ctx, 'rgba(255,209,107,.5)', 100, 253);
  }

  /* ------------------------------------------------------------ galley (below deck) */
  var Q = null;
  var GALLEY = { overWorld: false };
  var STAGE_AT = [0, 2.0, 4.0, 5.6];    /* raw, seared, golden, burnt start times */
  function stageOf(t) { return t >= STAGE_AT[3] ? 3 : t >= STAGE_AT[2] ? 2 : t >= STAGE_AT[1] ? 1 : 0; }
  GALLEY.open = function () { bind(); Q = { sel: 0, pan: null, t: 0, msg: '', msgT: 0, scroll: 0, smoke: [] }; };
  /* leaving the galley clears the skillet/smoke/pan state so the next deck screen starts clean */
  GALLEY.close = function () { Q = null; };
  function cooklist() { return Extras.S().bag.filter(function (e) { return cookable(e) && (e.cook | 0) === 0; }); }
  GALLEY.update = function (dt) {
    if (!Q) return;
    Q.t += dt; Q.msgT = Math.max(0, Q.msgT - dt);
    if (Q.pan) {
      Q.pan.t += dt;
      if (Q.pan.stage === undefined) Q.pan.stage = 0;
      var stgNow = stageOf(Q.pan.t);
      /* thickening smoke as the pan heats: a thin wisp raw, rolling seared/golden, black burnt */
      var smRate = stgNow === 0 ? 9 : stgNow === 3 ? 26 : 18;
      if (Math.random() < dt * smRate) Q.smoke.push({ x: 392 + rnd(-14, 14), y: 214, a: 0 });
      /* stage change cue: sound + message + a brief flash badge so every doneness step reads */
      if (stgNow !== Q.pan.stage) {
        Q.pan.stage = stgNow; Q.pan.flash = 0.45;
        if (stgNow === 1) { sfx('ui'); say('SEARED - KEEP IT MOVING'); }
        else if (stgNow === 2) { sfx('coin'); say('GOLDEN! PULL IT NOW!'); }
        else if (stgNow === 3) { sfx('error'); Q.pan.warned = true; say("IT'S BURNING - PULL IT!"); }
      }
      if (Q.pan.flash > 0) Q.pan.flash = Math.max(0, Q.pan.flash - dt);
    }
    Q.smoke.forEach(function (s) { s.y -= dt * 26; s.a += dt; }); Q.smoke = Q.smoke.filter(function (s) { return s.a < 1; });
  };
  GALLEY.nav = function (d) { var n = cooklist().length; if (!n) return; if (d === 'left') Q.sel = (Q.sel + n - 1) % n; else if (d === 'right') Q.sel = (Q.sel + 1) % n; };
  function say(m) { Q.msg = m; Q.msgT = 2.4; }
  GALLEY.A = function () {
    if (!Q) return;
    if (!Q.pan) {
      var l = cooklist(); if (!l.length) { sfx('error'); say('NOTHING RAW. FISH, STEAK OR FRUIT.'); return; }
      Q.pan = { e: l[clamp(Q.sel, 0, l.length - 1)], t: 0, stage: 0, flash: 0, warned: false }; sfx('burn'); say('SIZZLE... PULL IN THE GOLD WINDOW');
    } else {
      var st = stageOf(Q.pan.t), e = Q.pan.e;
      e.cook = st === 0 ? 0 : st; Q.pan = null; if (st > 0) Extras.stat('cook', 1);
      if (st === 2) { sfx('chest'); say('PERFECT! GOLDEN-BROWN. EAT IT.'); }
      else if (st === 1) { sfx('coin'); say('SEARED - HALF STRENGTH. NOT BAD.'); }
      else if (st === 3) { sfx('error'); say('BURNT TO A CINDER. GULL FOOD ONLY.'); }
      else { sfx('ui'); say('STILL RAW. BACK IN THE BAG.'); }
      Extras.save();
    }
  };
  GALLEY.B = function () { if (Q && Q.pan) { Q.pan.e.cook = 0; Q.pan = null; sfx('ui'); } else Extras.close('deck'); };
  GALLEY.back = function () { Extras.close('deck'); };
  GALLEY.tap = function () { };

  function drawFoodOld(ctx, x, y, e, st, t) {
    var cols = [['#e8b4a0', '#f5d2c4'], ['#c28a4a', '#e0b06a'], ['#d4a017', '#f9c74f'], ['#1b110c', '#2a2a2a']][st];
    for (var j = -4; j <= 4; j++) { var half = Math.round(11 * Math.sqrt(1 - (j * j) / 20)); R(ctx, x - half, y + j, half * 2, 1, j < 0 ? cols[1] : cols[0]); }
    if (st === 1) for (var m = -8; m < 9; m += 4) R(ctx, x + m, y - 3, 1, 6, '#6b3f1d');
    if (st === 2 && Math.floor(t * 6) % 2) { R(ctx, x - 6, y - 5, 1, 1, '#fff'); R(ctx, x + 5, y - 3, 1, 1, '#fff'); }
    if (e.kind === 'fish' && st < 3) R(ctx, x + 6, y - 1, 2, 2, '#1b110c');
  }
  /* Portrait galley: full-height cabin scene, large skillet, clear doneness gauge,
     raw-store picker and thumb-sized action buttons above the touch controls. */
  function drawGalleyMobileOld(ctx, g, hot) {
    var vw = (window.Viewport && Viewport.w) || W, vh = (window.Viewport && Viewport.h) || 1039;
    var t = Q.t;
    function MT(s, x, y, col, al, sh) {
      Art.text(ctx, s, x, y, { color: col || 'white', align: al, scale: 2, shadow: sh === undefined ? 'dark' : sh });
    }
    /* plank walls and beams */
    R(ctx, 0, 0, vw, vh, '#4a2c17');
    for (var y = 0; y < vh; y += 22) {
      R(ctx, 0, y, vw, 21, (y / 22) % 2 ? '#5a3a1f' : '#523219');
      R(ctx, 0, y + 21, vw, 1, '#2f1a0d');
      for (var x = (y / 22) % 2 ? 48 : 24; x < vw; x += 96) R(ctx, x, y, 1, 21, '#2f1a0d');
    }
    [0, 154, 314, 468].forEach(function (bx) { R(ctx, bx, 0, 12, vh, '#2f1a0d'); R(ctx, bx + 1, 0, 3, vh, '#6b3f1d'); R(ctx, bx + 11, 0, 1, vh, '#24150a'); });
    /* top header */
    Art.panel(ctx, 8, 72, 300, 64, 'dark');
    MT('BELOW DECK - GALLEY', 18, 82, 'gold', 'left', 'dark');
    var pv = Extras.S().prov, pmk = pv && Extras.PROV[pv.kind];
    var pl = pmk ? 'READY: ' + pmk.name + (pv.q < 1 ? ' (SEARED)' : '') : 'NO MEAL READY';
    MT(Viewport.clipText(pl, 22), 18, 104, pmk ? 'green' : 'grey', 'left', 'dark');
    var stNow = Q.pan ? stageOf(Q.pan.t) : -1, stNames = ['RAW', 'SEARED', 'GOLDEN', 'BURNT'];
    Art.panel(ctx, 316, 72, 156, 64, 'dark');
    MT('PAN', 328, 82, 'steel', 'left', 'dark');
    MT(Q.pan ? stNames[stNow] : 'EMPTY', 328, 104, Q.pan ? (stNow === 2 ? 'gold' : stNow === 3 ? 'red' : 'white') : 'grey', 'left', 'dark');
    /* porthole with rolling sea view */
    disc(ctx, 240, 190, 52, '#1b110c'); disc(ctx, 240, 190, 48, '#c9a227'); disc(ctx, 240, 190, 43, '#0b2a3f');
    for (var py = -40; py <= 40; py++) {
      var hw = Math.floor(Math.sqrt(40 * 40 - py * py));
      var wc = py < 4 ? '#63c7dd' : ((py + Math.floor(t * 7)) % 9 < 3 ? '#2a8fb0' : '#1f6f8b');
      R(ctx, 240 - hw, 190 + py, hw * 2 + 1, 1, wc);
    }
    disc(ctx, 224, 166, 5, '#caf0f8'); R(ctx, 214, 189, 52, 2, '#c9a227'); R(ctx, 239, 154, 2, 72, '#c9a227'); R(ctx, 241, 154, 1, 72, '#8a6a22');
    /* iron stove with glowing firebox */
    R(ctx, 104, 300, 272, 178, '#1b110c'); R(ctx, 108, 304, 264, 170, '#2a2f38'); R(ctx, 108, 304, 264, 4, '#4a5366');
    for (var sx2 = 0; sx2 < 264; sx2 += 24) R(ctx, 108 + sx2, 312, 1, 154, '#1e222b');
    R(ctx, 164, 418, 152, 42, '#0c0f14'); R(ctx, 172, 426, 136, 26, Math.floor(t * 6) % 2 ? '#e85d04' : '#c2351a');
    R(ctx, 190, 432, 100, 14, Math.floor(t * 9) % 2 ? '#ffba08' : '#ff9e1b'); R(ctx, 220, 437, 40, 4, '#fff275');
    /* cast-iron skillet */
    disc(ctx, 240, 388, 84, '#1b110c'); disc(ctx, 240, 388, 80, '#2a2f38'); disc(ctx, 240, 388, 68, '#0c0f14');
    var panBurn = Q.pan && stageOf(Q.pan.t) === 3;
    disc(ctx, 240, 388, 62, panBurn ? '#2a1a12' : '#1a1e24');
    R(ctx, 316, 378, 150, 18, '#1b110c'); R(ctx, 318, 381, 144, 12, '#2a2f38'); R(ctx, 318, 381, 144, 3, '#4a5366'); R(ctx, 430, 380, 44, 16, '#14100c');
    if (Q.pan) {
      var st = stageOf(Q.pan.t);
      ctx.save(); ctx.translate(240, 386); ctx.scale(3, 3); drawFood(ctx, 0, 0, Q.pan.e, st, t); ctx.restore();
      /* rising steam or dark smoke, flat dithered pixels */
      var burn = st === 3;
      for (var w = 0; w < 9; w++) {
        var ph = (t * 0.42 + w / 9) % 1;
        var wx = Math.round(240 + Math.sin(t * 1.8 + w * 1.3) * (22 + ph * 18) + (w % 3 - 1) * 22);
        var wy = Math.round(360 - ph * 120);
        var pc = burn ? (ph < 0.5 ? '#4a4f57' : '#2a2f38') : (ph < 0.4 ? '#f4f7ff' : ph < 0.75 ? '#c8dbe4' : '#8fa9b8');
        var sz = ph < 0.3 ? 4 : ph < 0.65 ? 6 : 8;
        for (var yy = 0; yy < sz; yy++) for (var xx = 0; xx < sz; xx++) {
          if (((xx + yy + w) & 1) === 0 || ph < 0.3) R(ctx, pc, wx + xx - (sz >> 1), wy + yy - (sz >> 1), 1, 1);
        }
      }
      /* sizzling oil sparks */
      for (var sp = 0; sp < 9; sp++) {
        var spp = (t * 2.2 + sp * 0.17) % 1;
        var spx = 240 + Math.round(Math.cos(sp * 2.3) * (36 + sp * 4) * spp) + Math.round(Math.sin(t * 5 + sp) * 4);
        var spy = 380 - Math.round(Math.sin(spp * Math.PI) * (26 + (sp % 3) * 10));
        if (sp % 2) R(ctx, spp < 0.5 ? '#fff275' : '#ff9e1b', spx, spy, 2, 2);
        else R(ctx, spp < 0.5 ? '#ffffff' : '#ffd166', spx, spy, 1, 1);
      }
    }
    /* doneness gauge */
    Art.panel(ctx, 8, 524, 464, 106, 'dark');
    MT('DONENESS', 20, 534, 'steel', 'left', 'dark');
    MT(Q.pan ? 'PULL IN THE GOLD WINDOW' : 'PLACE A RAW ITEM', 458, 534, Q.pan ? 'gold' : 'grey', 'right', 'dark');
    var total = 7.6, barX = 24, barW = 432, barY = 558, barH = 20;
    var names = ['RAW', 'SEARED', 'GOLDEN', 'BURNT'], cc = ['#e8b4a0', '#c28a4a', '#f9c74f', '#b2451a'];
    for (var s2 = 0; s2 < 4; s2++) {
      var a0 = STAGE_AT[s2] / total, a1 = (s2 < 3 ? STAGE_AT[s2 + 1] : total) / total;
      var x0 = barX + Math.round(barW * a0), x1 = barX + Math.round(barW * a1);
      R(ctx, x0, barY, Math.max(3, x1 - x0 - 1), barH, cc[s2]);
      R(ctx, x0, barY, Math.max(3, x1 - x0 - 1), 2, s2 === 2 ? '#fffbe0' : cc[Math.min(3, s2 + 1)]);
      if (s2 === 2) { R(ctx, x0, barY - 3, x1 - x0 - 1, 2, '#ffffff'); R(ctx, x0, barY + barH + 1, x1 - x0 - 1, 2, '#ffffff'); }
      MT(names[s2], Math.round((x0 + x1) / 2), barY + barH + 8, s2 === 2 ? 'gold' : 'steel', 'center', 'dark');
    }
    R(ctx, barX - 2, barY - 2, barW + 4, 2, '#10141f'); R(ctx, barX - 2, barY + barH, barW + 4, 2, '#10141f');
    R(ctx, barX - 2, barY, 2, barH, '#10141f'); R(ctx, barX + barW, barY, 2, barH, '#10141f');
    if (Q.pan) {
      var px2 = barX + Math.round(barW * Math.min(1, Q.pan.t / total));
      R(ctx, px2 - 2, barY - 6, 5, barH + 12, '#10141f'); R(ctx, px2 - 1, barY - 5, 3, barH + 10, '#ffffff');
    }
    if (Q.msgT > 0) MT(Viewport.clipText(Q.msg, 34), 240, 610, 'gold', 'center', 'dark');
    else MT(Q.pan ? (stNow === 2 ? 'NOW: PULL IT' : 'WAIT FOR GOLDEN') : 'TAP PLACE PAN TO COOK', 240, 610, 'steel', 'center', 'dark');
    /* raw stores picker */
    Art.panel(ctx, 8, 642, 464, 126, 'dark');
    MT('RAW STORES (L/R)', 20, 650, 'teal', 'left', 'dark');
    var l = cooklist();
    if (!l.length) {
      MT('NOTHING RAW TO COOK', 240, 700, 'grey', 'center', 'dark');
    } else {
      Q.sel = clamp(Q.sel, 0, l.length - 1);
      var e = l[Q.sel];
      R(ctx, 20, 674, 88, 80, '#10141f'); R(ctx, 22, 676, 84, 76, '#16222c'); R(ctx, 22, 676, 84, 2, '#2c4a5c');
      if (e.kind === 'fish' && BY[e.id]) drawFish(ctx, 64, 716, BY[e.id], e.tr, false, t, 2);
      else {
        R(ctx, 42, 694, 44, 48, e.kind === 'fruit' ? '#e85d04' : '#8a3f20');
        R(ctx, 48, 698, 12, 38, e.kind === 'fruit' ? '#ffb703' : '#c07040');
        R(ctx, 42, 694, 44, 4, e.kind === 'fruit' ? '#fff3b0' : '#e0a878');
        R(ctx, 50, 688, 8, 7, '#3a6a2a');
      }
      MT(Viewport.clipText(itemName(e), 17), 120, 676, e.tr ? 'gold' : 'white', 'left', 'dark');
      var pk = provKind(e);
      MT(Viewport.clipText(pk && Extras.PROV[pk] ? Extras.PROV[pk].name : '', 17), 120, 698, 'green', 'left', 'dark');
      MT('ITEM ' + (Q.sel + 1) + ' OF ' + l.length, 120, 720, 'steel', 'left', 'dark');
      Art.panel(ctx, 336, 704, 58, 56, 'hud'); MT('<', 365, 722, 'gold', 'center', 'dark');
      Art.panel(ctx, 400, 704, 58, 56, 'hud'); MT('>', 429, 722, 'gold', 'center', 'dark');
      hot.push({ x: 336, y: 704, w: 58, h: 56, fn: function () { GALLEY.nav('left'); } });
      hot.push({ x: 400, y: 704, w: 58, h: 56, fn: function () { GALLEY.nav('right'); } });
    }
    /* primary actions: 3 x 150x58 buttons above the DOM touch pads */
    var actions = [
      { label: Q.pan ? 'PULL PAN' : 'PLACE PAN', col: 'gold', fn: function () { GALLEY.A(); } },
      { label: 'PLAY', col: 'teal', fn: function () { Extras.open('play'); } },
      { label: 'BACK', col: 'bone', fn: function () { Extras.close('deck'); } }
    ];
    for (var bi = 0; bi < actions.length; bi++) {
      var bx2 = 12 + bi * 155, by2 = 780;
      Art.panel(ctx, bx2, by2, 150, 58, 'hud');
      MT(actions[bi].label, bx2 + 75, by2 + 22, actions[bi].col, 'center', 'dark');
      hot.push({ x: bx2, y: by2, w: 150, h: 58, fn: actions[bi].fn });
    }
  }
  GALLEY.drawOld = function (ctx, g, hot) {
    if (!Q) return;
    if (window.Viewport && Viewport.portrait) return drawGalleyMobile(ctx, g, hot);
    var t = Q.t;
    /* landscape mobile centres the 480x320 cabin in the wider buffer and fills the side walls */
    var land = window.Viewport && Viewport.landscape;
    var ox = land ? Math.round((Viewport.w - W) / 2) : 0, h0 = hot.length;
    if (land) {
      var vw = Viewport.w, vh = Viewport.h, yy0, fx0, bx0;
      R(ctx, 0, 0, vw, 220, '#4a2c17');
      for (yy0 = 0; yy0 < 220; yy0 += 14) {
        R(ctx, 0, yy0, vw, 13, (yy0 / 14) % 2 ? '#5a3a1f' : '#523219');
        R(ctx, 0, yy0 + 13, vw, 1, '#2f1a0d');
        for (bx0 = (yy0 / 14) % 2 ? 30 : 70; bx0 < vw; bx0 += 120) R(ctx, bx0, yy0, 1, 13, '#2f1a0d');
      }
      R(ctx, 0, 220, vw, 100, '#3a2412');
      for (fx0 = 0; fx0 < vw; fx0 += 40) R(ctx, fx0, 220, 1, 100, '#24150a');
      R(ctx, 0, 220, vw, 3, '#1b110c');
      ctx.save(); ctx.translate(ox, 0);
    }
    /* cabin walls and floor, flat wood tones */
    R(ctx, 0, 0, W, 220, '#4a2c17');
    for (var y = 0; y < 220; y += 14) { R(ctx, 0, y, W, 13, (y / 14) % 2 ? '#5a3a1f' : '#523219'); R(ctx, 0, y + 13, W, 1, '#2f1a0d'); for (var x = (y / 14) % 2 ? 30 : 70; x < W; x += 120) R(ctx, x, y, 1, 13, '#2f1a0d'); }
    R(ctx, 0, 220, W, 100, '#3a2412');
    for (var fx = 0; fx < W; fx += 40) R(ctx, fx, 220, 1, 100, '#24150a');
    R(ctx, 0, 220, W, 3, '#1b110c');
    /* beams */
    [0, 160, 320, 470].forEach(function (bx) { R(ctx, bx, 0, 12, 220, '#2f1a0d'); R(ctx, bx + 1, 0, 3, 220, '#6b3f1d'); });
    /* porthole */
    disc(ctx, 240, 70, 36, '#1b110c'); disc(ctx, 240, 70, 33, '#c9a227'); disc(ctx, 240, 70, 28, '#0b2a3f');
    for (var py = -26; py <= 26; py++) { var hw = Math.floor(Math.sqrt(28 * 28 - py * py)); var wc = py < 2 ? '#48cae4' : (py + Math.floor(t * 6)) % 6 < 2 ? '#2a8fb0' : '#1f6f8b'; R(ctx, 240 - hw, 70 + py, hw * 2 + 1, 1, wc); }
    disc(ctx, 228, 52, 3, '#caf0f8');
    R(ctx, 211, 69, 58, 2, '#c9a227'); R(ctx, 239, 41, 2, 58, '#c9a227');
    /* hanging lantern */
    var sw = Math.round(Math.sin(t * 1.4) * 3);
    R(ctx, 360 + sw, 0, 1, 30, '#1b110c'); R(ctx, 354 + sw, 30, 13, 16, '#1b110c'); R(ctx, 356 + sw, 32, 9, 12, Math.floor(t * 8) % 2 ? '#ffd166' : '#f9c74f'); R(ctx, 359 + sw, 36, 3, 5, '#fff3b0');
    /* map table (left) */
    R(ctx, 20, 168, 130, 14, '#1b110c'); R(ctx, 22, 170, 126, 11, '#8b5a2b'); R(ctx, 22, 170, 126, 2, '#a9743f');
    R(ctx, 30, 182, 8, 38, '#2f1a0d'); R(ctx, 132, 182, 8, 38, '#2f1a0d');
    R(ctx, 34, 158, 90, 12, '#1b110c'); R(ctx, 35, 159, 88, 10, '#e8d5a7'); R(ctx, 35, 159, 88, 2, '#f2e3bf');
    for (var rt = 0; rt < 8; rt++) R(ctx, 42 + rt * 9, 164 - (rt % 3), 4, 1, '#c1121f');
    R(ctx, 108, 161, 1, 1, '#241811'); disc(ctx, 112, 164, 3, '#c9a227');
    T(ctx, "SHIP'S MAP TABLE", 85, 190, 'grey', 'center');
    /* pet perch (middle) */
    R(ctx, 200, 196, 70, 24, '#1b110c'); R(ctx, 202, 198, 66, 20, '#6b3f1d'); R(ctx, 206, 192, 58, 10, '#a4161a'); R(ctx, 206, 192, 58, 2, '#c93b2b'); R(ctx, 204, 202, 62, 2, '#a9743f');
    T(ctx, 'PET PERCH', 235, 184, 'grey', 'center');
    if (Extras.S().pets.active && window.Pets) Pets.draw(ctx, 235, 196, Extras.S().pets.active, 'sleep', t, false);
    /* stove + skillet (right) */
    R(ctx, 330, 160, 130, 70, '#1b110c'); R(ctx, 332, 162, 126, 66, '#2a2f38'); R(ctx, 332, 162, 126, 3, '#4a5366');
    for (var ri2 = 0; ri2 < 126; ri2 += 18) R(ctx, 332 + ri2, 168, 1, 58, '#1e222b');
    R(ctx, 346, 196, 98, 26, '#0c0f14'); R(ctx, 350, 200, 90, 18, Math.floor(t * 6) % 2 ? '#e85d04' : '#c2351a'); R(ctx, 360, 204, 70, 10, Math.floor(t * 9) % 2 ? '#ffba08' : '#ff9e1b'); R(ctx, 380, 207, 30, 4, '#fff275');
    R(ctx, 440, 120, 10, 44, '#1e222b'); R(ctx, 438, 114, 14, 8, '#4a5366');
    /* cast-iron skillet */
    R(ctx, 360, 228 - 0, 0, 0, '#000');
    R(ctx, 364, 226, 66, 5, '#1b110c'); R(ctx, 366, 222, 62, 6, '#2a2f38'); R(ctx, 366, 222, 62, 2, '#4a5366');
    R(ctx, 428, 224, 40, 4, '#1b110c'); R(ctx, 428, 225, 38, 2, '#2a2f38');
    R(ctx, 370, 217, 54, 6, '#0c0f14');
    if (Q.pan) {
      var st = stageOf(Q.pan.t); drawFood(ctx, 397, 216, Q.pan.e, st, t);
    }
    /* rising steam: 3x3 dithered wisps that thin out; grey-black once the pan is burning */
    var burn = Q.pan && stageOf(Q.pan.t) === 3;
    Q.smoke.forEach(function (s, si) {
      var sx3 = Math.round(s.x + Math.sin(s.a * 6 + si) * 3), sy3 = Math.round(s.y), pc = burn ? (s.a < 0.5 ? '#4a4f57' : '#2a2f38') : (s.a < 0.5 ? '#f4f7ff' : '#b8d8e4');
      ctx.fillStyle = pc;
      var sz = s.a < 0.35 ? 2 : s.a < 0.7 ? 3 : 4;
      for (var yy = 0; yy < sz; yy++) for (var xx = 0; xx < sz; xx++) if (((xx + yy + si) & 1) === 0 || s.a < 0.3) ctx.fillRect(sx3 + xx, sy3 + yy, 1, 1);
    });
    if (Q.pan) {                                    /* oil sizzle: popping bubbles + hot sparks around the food */
      for (var bb = 0; bb < 7; bb++) {
        var bph = (t * 3 + bb * 0.37) % 1, bx2 = 372 + ((bb * 11 + Math.floor(t * 3 + bb)) % 50), by2 = 218 - Math.round(bph * 3);
        if (bph < 0.7) { R(ctx, bx2, by2, 2, 1, '#fff3b0'); if (bph > 0.5) R(ctx, bx2, by2 - 1, 1, 1, '#ffd166'); }
      }
      for (var sp = 0; sp < 5; sp++) {
        var spp = (t * 2.4 + sp * 0.23) % 1, spx = 397 + Math.round((sp - 2) * 9 * spp) + Math.round(Math.sin(sp * 3.1) * 4), spy = 214 - Math.round(Math.sin(spp * Math.PI) * 14);
        R(ctx, spx, spy, 1, 1, spp < 0.5 ? '#fff275' : '#ff9e1b');
      }
    }
    /* stage thermometer */
    Art.panel(ctx, 262, 228, 124, 68, 'dark');
    var names = ['RAW', 'SEAR', 'GOLD', 'BURN'], cc = ['#e8b4a0', '#c28a4a', '#f9c74f', '#3a2c24'];
    var total = 7.6, sx = 268, sw2 = 112;
    for (var s2 = 0; s2 < 4; s2++) {
      var a0 = STAGE_AT[s2] / total, a1 = (s2 < 3 ? STAGE_AT[s2 + 1] : total) / total;
      R(ctx, sx + Math.round(sw2 * a0), 250, Math.round(sw2 * (a1 - a0)) - 1, 10, cc[s2]);
      if (s2 === 2) { R(ctx, sx + Math.round(sw2 * a0), 247, Math.round(sw2 * (a1 - a0)) - 1, 1, '#fff'); R(ctx, sx + Math.round(sw2 * a0), 260, Math.round(sw2 * (a1 - a0)) - 1, 1, '#fff'); }
      T(ctx, names[s2], sx + Math.round(sw2 * (a0 + a1) / 2), 264, s2 === 2 ? 'gold' : 'grey', 'center');
    }
    if (Q.pan) { var px = sx + Math.round(sw2 * Math.min(1, Q.pan.t / total)); R(ctx, px - 1, 244, 3, 22, '#fff'); }
    T(ctx, Q.pan ? '[A] PULL IT' : '[A] PLACE IT', 324, 235, 'teal', 'center');
    /* item picker */
    Art.panel(ctx, 92, 228, 166, 68, 'dark');
    var l = cooklist();
    T(ctx, 'RAW STORES (L/R)', 98, 233, 'teal', 'left');
    if (!l.length) T(ctx, 'NOTHING RAW TO COOK', 98, 258, 'grey', 'left');
    else {
      Q.sel = clamp(Q.sel, 0, l.length - 1);
      var e = l[Q.sel];
      if (e.kind === 'fish' && BY[e.id]) drawFish(ctx, 118, 262, BY[e.id], e.tr, false, t, 1);
      else R(ctx, 108, 254, 20, 16, e.kind === 'fruit' ? '#e85d04' : '#8a3f1f');
      T(ctx, itemName(e).slice(0, 18), 98, 243, e.tr ? 'gold' : 'white', 'left');
      var pk = provKind(e);
      T(ctx, pk && Extras.PROV[pk] ? Extras.PROV[pk].name : '', 150, 255, 'green', 'left');
      T(ctx, (Q.sel + 1) + '/' + l.length, 150, 267, 'grey', 'left');
      btn(hot, ctx, 98, 279, 30, 12, '<', function () { GALLEY.nav('left'); });
      btn(hot, ctx, 132, 279, 30, 12, '>', function () { GALLEY.nav('right'); });
    }
    var pv = Extras.S().prov, pmk = pv && Extras.PROV[pv.kind];
    Art.panel(ctx, 6, 6, 250, 30, 'dark');
    T(ctx, 'BELOW DECK  -  GALLEY', 14, 11, 'gold', 'left');
    T(ctx, pmk ? 'READY: ' + pmk.name + (pv.q < 1 ? ' (SEARED)' : '') : 'NO MEAL READY', 14, 23, pmk ? 'green' : 'grey', 'left');
    btn(hot, ctx, 420, 44, 54, 16, 'BAG', function () { Extras.openHub(1); });
    btn(hot, ctx, 420, 64, 54, 16, 'BACK', function () { Extras.close('deck'); });
    btn(hot, ctx, 398, 84, 76, 16, 'GROG BARREL', function () { Rituals.drink(); });
    btn(hot, ctx, 420, 104, 54, 16, 'PLAY', function () { Extras.open('play'); });
    if (Q.msgT > 0) { Art.panel(ctx, 80, 112, 320, 18, 'parch'); T(ctx, Q.msg, 240, 117, 'ink', 'center', null); }
    hot.push({ x: 330, y: 160, w: 130, h: 70, fn: function () { GALLEY.A(); } });
    if (ox) { ctx.restore(); for (var hi = h0; hi < hot.length; hi++) hot[hi].x += ox; }
  };

  /* ------------------------------------------------------------ galley pixel art (baked timber cabin, porthole, stove, food) */
  function plankTile() {
    return fBake('plankTile', 48, 30, function (g) {
      for (var r = 0; r < 2; r++) {
        var y0 = r * 15;
        fBox(g, 0, y0, 48, 14, FWD, r * 3);
        for (var k = 0; k < 4; k++) {
          var gx = (k * 13 + r * 7) % 36 + 2, gy = y0 + 2 + ((k * 5 + r * 2) % 10);
          g.fillStyle = (k + r) % 2 ? FWD[1] : FWD[2]; g.fillRect(gx, gy, 5 + (k % 3) * 2, 1);
          g.fillStyle = FWD[3]; g.fillRect(gx + 2, gy + 1, 3, 1);
          if (k === 1) { g.fillStyle = FWD[1]; g.fillRect(gx + 4, gy + 3, 3, 1); g.fillRect(gx + 5, gy + 4, 2, 1); }
        }
        g.fillStyle = FWD[0]; g.fillRect(0, y0 + 14, 48, 1); g.fillStyle = FWD[3]; g.fillRect(0, y0, 48, 1);
        g.fillStyle = FWD[0]; g.fillRect(r ? 30 : 12, y0, 1, 14); g.fillStyle = FWD[1]; g.fillRect(r ? 31 : 13, y0 + 1, 1, 12);
        g.fillStyle = FWD[0]; g.fillRect((r ? 30 : 12) + 4, y0 + 2, 1, 2); g.fillRect(((r ? 30 : 12) - 2 + 48) % 48, y0 + 3, 1, 2);
        fDith(g, 'rgba(10,6,4,.22)', 0, y0 + 11, 48, 3, r);
      }
    }, false);
  }
  function beamVTile() {
    return fBake('beamV', 14, 64, function (g) {
      fBox(g, 0, 0, 14, 64, FBP, 2);
      g.fillStyle = FBP[0]; g.fillRect(0, 0, 2, 64); g.fillRect(12, 0, 2, 64); g.fillStyle = FBP[3]; g.fillRect(2, 0, 1, 64);
      for (var b = 0; b < 4; b++) { g.fillStyle = FBP[1]; g.fillRect(4, 5 + b * 16, 6, 1); g.fillStyle = FBP[3]; g.fillRect(5, 6 + b * 16, 3, 1); }
      g.fillStyle = '#c9a35f'; g.fillRect(6, 30, 2, 2); g.fillStyle = '#fff0c0'; g.fillRect(6, 30, 1, 1);
      fDith(g, 'rgba(8,5,3,.35)', 9, 0, 3, 64, 0);
    }, false);
  }
  function kCabin() {
    return fBake('kCabin', 480, 220, function (g) {
      var tile = plankTile();
      for (var ty = 0; ty < 220; ty += 30) for (var tx = ((ty / 30) & 1) * 24 - 48; tx < 480; tx += 48) g.drawImage(tile, tx, ty);
      fDith(g, 'rgba(8,5,3,.45)', 0, 0, 480, 16, 0); fDith(g, 'rgba(8,5,3,.25)', 0, 16, 480, 12, 1);
      /* overhead deck beam + carlings */
      fBox(g, 0, 0, 480, 9, FBP, 1); g.fillStyle = '#120b07'; g.fillRect(0, 8, 480, 2); g.fillStyle = FBP[3]; g.fillRect(0, 0, 480, 1);
      for (var b = 0; b < 16; b++) { g.fillStyle = '#c9a35f'; g.fillRect(10 + b * 30, 3, 2, 2); g.fillStyle = '#fff0c0'; g.fillRect(10 + b * 30, 3, 1, 1); }
      /* vertical frames and knee braces */
      [0, 160, 320, 466].forEach(function (bx) {
        fBox(g, bx, 9, 14, 205, FBP, bx); g.fillStyle = FBP[0]; g.fillRect(bx, 9, 2, 205); g.fillRect(bx + 12, 9, 2, 205); g.fillStyle = FBP[3]; g.fillRect(bx + 2, 9, 1, 205);
        fDith(g, 'rgba(8,5,3,.35)', bx + 9, 9, 3, 205, 0);
        g.fillStyle = '#c9a35f'; g.fillRect(bx + 6, 40, 2, 2); g.fillRect(bx + 6, 116, 2, 2); g.fillRect(bx + 6, 188, 2, 2);
        for (var k = 1; k < 6; k++) { g.fillStyle = FBP[0]; g.fillRect(bx + 14, 12 + k * 6, k, 1); g.fillStyle = FBP[2]; g.fillRect(bx + 14, 13 + k * 6, k - 1, 1); g.fillStyle = FBP[0]; g.fillRect(bx - k, 12 + k * 6, k + 1, 1); }
      });
      /* wainscot rail and skirting */
      fBox(g, 0, 132, 480, 6, FBP, 3); g.fillStyle = FBP[3]; g.fillRect(0, 132, 480, 1); g.fillStyle = '#120b07'; g.fillRect(0, 137, 480, 1);
      fDith(g, 'rgba(8,5,3,.30)', 0, 212, 480, 8, 0); g.fillStyle = '#1b110c'; g.fillRect(0, 217, 480, 3);
    }, false);
  }
  function kFloor() {
    return fBake('kFloor', 480, 100, function (g) {
      var rows = [[0, 8], [8, 10], [18, 12], [30, 14], [44, 16], [60, 18], [78, 22]];
      rows.forEach(function (rw, r) {
        var y0 = rw[0], rh = rw[1];
        for (var x = -((r * 41) % 90); x < 480; x += 94) {
          var x0 = Math.max(0, x), x1 = Math.min(480, x + 93);
          fBox(g, x0, y0, x1 - x0, rh - 1, FWD, r * 2 + (x >> 4));
          if (x > 0 && x < 480) { g.fillStyle = FWD[0]; g.fillRect(x, y0, 1, rh); g.fillStyle = FWD[3]; g.fillRect(x + 1, y0, 1, 2); }
          for (var k = 0; k < 4; k++) { var kx = x + 6 + k * 21 + (r * 5), ky = y0 + 2 + ((k * 3 + r) % Math.max(1, rh - 3)); g.fillStyle = (k + r) % 2 ? FWD[1] : FWD[2]; g.fillRect(kx, ky, 5 + (k % 3) * 3, 1); }
          g.fillStyle = '#c9a35f'; g.fillRect(x + 3, y0 + 1, 2, 1); g.fillRect(x + 88, y0 + 1, 2, 1);
        }
        g.fillStyle = FWD[0]; g.fillRect(0, y0 + rh - 1, 480, 1); g.fillStyle = FWD[3]; g.fillRect(0, y0, 480, 1);
        fDith(g, 'rgba(8,5,3,.28)', 0, y0 + rh - 3, 480, 2, r);
      });
      fDith(g, 'rgba(6,4,2,.50)', 0, 0, 480, 10, 0); fDith(g, 'rgba(6,4,2,.30)', 0, 10, 480, 10, 1);
      fDith(g, 'rgba(6,4,2,.35)', 0, 84, 480, 16, 0);
      g.fillStyle = '#1b110c'; g.fillRect(0, 0, 3, 100);
    }, false);
  }
  function kCabinMobile(vw, vh2) {
    var row = 30, key = 'kmob' + vw + 'x' + Math.floor(vh2 / 30);
    return fBake(key, vw, Math.ceil(vh2 / row) * row, function (g) {
      var tile = plankTile(), bt = beamVTile();
      for (var ty = 0; ty < vh2 + row; ty += row) for (var tx = ((ty / row) & 1) * 24 - 48; tx < vw; tx += 48) g.drawImage(tile, tx, ty);
      g.fillStyle = 'rgba(8,5,3,.45)'; for (var y = 0; y < 30; y += 2) for (var x = (y >> 1) & 1; x < vw; x += 2) g.fillRect(x, y, 1, 1);
      [0, 154, 314, vw - 16].forEach(function (bx) { for (var by = 0; by < vh2 + 64; by += 64) g.drawImage(bt, bx, by); });
      fBox(g, 0, 0, vw, 18, FBP, 1); g.fillStyle = '#120b07'; g.fillRect(0, 17, vw, 3); g.fillStyle = FBP[3]; g.fillRect(0, 0, vw, 1);
      for (var b = 0; b < Math.floor(vw / 40); b++) { g.fillStyle = '#c9a35f'; g.fillRect(12 + b * 40, 7, 3, 3); g.fillStyle = '#fff0c0'; g.fillRect(12 + b * 40, 7, 1, 1); }
      fBox(g, 0, 128, vw, 10, FBP, 3); g.fillStyle = FBP[3]; g.fillRect(0, 128, vw, 1); g.fillStyle = '#120b07'; g.fillRect(0, 137, vw, 2);
      fDith(g, 'rgba(8,5,3,.40)', 0, vh2 - 70, vw, 70, 0); fDith(g, 'rgba(8,5,3,.25)', 0, vh2 - 110, vw, 40, 1);
    }, false);
  }
  function phRing(ro) {
    var key = 'phring' + ro, sz = ro * 2 + 9;
    return fBake(key, sz, sz, function (g) {
      var c = ro + 4;
      for (var j = -ro; j <= ro; j++) for (var i = -ro; i <= ro; i++) {
        var d = Math.hypot(i, j), x = c + i, y = c + j;
        if (d > ro + 0.5 || d < ro - 6.5) continue;
        var ang = Math.atan2(j, i), light = (1 - (i + j) / (ro * 2.2)) * 0.55 + (Math.cos(ang * 2 + 0.8) * 0.5 + 0.5) * 0.45;
        var c2;
        if (d > ro - 1) c2 = '#3a2510'; else if (light > 0.74) c2 = '#ffe08a'; else if (light > 0.52) c2 = '#d4a84f'; else if (light > 0.3) c2 = '#8a5a2b'; else c2 = '#4a2c17';
        if (((i + j) & 1) && Math.abs(light - 0.52) < 0.07 && d < ro - 1.5) c2 = '#ffe08a';
        if (d < ro - 5.6) c2 = '#3a2510';
        fP(g, c2, x, y);
      }
      var rv = Math.max(4, Math.round(ro * 0.22));
      for (var k = 0; k < rv; k++) {
        var a = k / rv * Math.PI * 2 + 0.3, rx = Math.round(c + Math.cos(a) * (ro - 3.2)), ry = Math.round(c + Math.sin(a) * (ro - 3.2));
        fP(g, '#3a2510', rx, ry); fP(g, '#ffe08a', rx, ry - 1); fP(g, '#fffbe0', rx - 1, ry - 1);
      }
    });
  }
  function drawPorthole(ctx, cx, cy, r, t, storm) {
    /* rolling sea and sky seen through glass, dithered and animated */
    var sky0 = storm ? ['#3d4f68', '#7f95a8', '#c9d6e0'] : ['#48a8d8', '#8fd8ee', '#e8f8ff'];
    var sea = storm ? ['#0d1b2a', '#16283c', '#23405e'] : ['#17607a', '#1f6f8b', '#2a8fb0', '#48cae4'];
    for (var py = -r; py <= r; py++) {
      var hw = Math.floor(Math.sqrt(Math.max(0, r * r - py * py)));
      for (var i = -hw; i <= hw; i++) {
        var c2;
        if (py < -2) {
          var v = (py + r) / (r - 2);
          c2 = v < 0.4 ? sky0[0] : v < 0.72 ? sky0[1] : sky0[2];
          var cl = Math.sin((i + t * 5 + r) * 0.14) + Math.sin((py + 3) * 0.5);
          if (cl > 0.7 && (((i + py) & 1) === 0 || cl > 1.3)) c2 = storm ? '#b0bcc6' : '#ffffff';
          if (Math.hypot(i + r * 0.45, py + r * 0.55) < r * 0.18) c2 = storm ? '#e6edf2' : '#fffbe0';
        } else {
          var wv = (py + Math.floor(t * 9)) % 8;
          c2 = wv < 2 ? sea[3] : wv < 4 ? sea[2] : py > r * 0.55 ? sea[0] : sea[1];
          if (((i + py) & 1) && py > r * 0.4) c2 = sea[0];
          if (wv === 0 && ((i + Math.floor(t * 14)) % 9) < 4) c2 = '#eafcff';
        }
        fP(ctx, c2, cx + i, cy + py);
      }
    }
    /* glass reflections */
    for (var s = 0; s < Math.round(r * 0.6); s++) { fP(ctx, 'rgba(234,252,255,.75)', cx - Math.round(r * 0.62) + s, cy - Math.round(r * 0.66) + Math.round(s * 0.7)); if (s % 5 < 2) fP(ctx, 'rgba(255,255,255,.85)', cx - Math.round(r * 0.62) + s, cy - Math.round(r * 0.66) + Math.round(s * 0.7) + 1); }
    var ro = r + 6, ring = phRing(ro);
    ctx.drawImage(ring, cx - ro - 4, cy - ro - 4);
  }

  var IC = ['#0c0f14', '#252b36', '#3f4758', '#66748c'];
  function rivetRow(g, x, y, w, gap) { for (var i2 = 0; i2 < w; i2 += gap) { fP(g, IC[0], x + i2, y + 1); fP(g, IC[3], x + i2, y); fP(g, '#c9d2e0', x + i2, y); } }
  function stoveSprite() {
    return fBake('stove', 136, 86, function (g) {
      fDith(g, 'rgba(6,4,2,.45)', 2, 78, 132, 8, 0);
      /* legs */
      [8, 120].forEach(function (lx) { fBox(g, lx, 72, 8, 12, IC, lx); g.fillStyle = IC[0]; g.fillRect(lx, 72, 1, 12); g.fillRect(lx + 7, 72, 1, 12); });
      /* back splash */
      fBox(g, 4, 0, 128, 12, IC, 1); g.fillStyle = IC[3]; g.fillRect(4, 0, 128, 1); g.fillStyle = IC[0]; g.fillRect(4, 11, 128, 1); rivetRow(g, 8, 5, 120, 12);
      /* main body */
      fBox(g, 4, 12, 128, 62, IC, 2); g.fillStyle = IC[0]; g.fillRect(4, 12, 1, 62); g.fillRect(131, 12, 1, 62); g.fillStyle = IC[3]; g.fillRect(5, 13, 1, 56);
      fDith(g, 'rgba(6,4,2,.40)', 8, 62, 120, 10, 0);
      /* top plate with burners */
      fBox(g, 0, 10, 136, 8, IC, 3); g.fillStyle = IC[3]; g.fillRect(0, 10, 136, 2); g.fillStyle = '#0c0f14'; g.fillRect(0, 17, 136, 2); fP(g, '#e8eef8', 3, 11); fP(g, '#e8eef8', 131, 11);
      [22, 74].forEach(function (bx) { g.fillStyle = '#0a0d12'; g.fillRect(bx - 8, 9, 17, 2); g.fillStyle = IC[3]; g.fillRect(bx - 6, 8, 13, 1); });
      /* firebox opening + grate */
      g.fillStyle = '#07090c'; g.fillRect(12, 34, 54, 36); g.fillStyle = IC[0]; g.fillRect(10, 32, 58, 2); g.fillRect(10, 70, 58, 2); g.fillRect(10, 32, 2, 40); g.fillRect(66, 32, 2, 40);
      for (var b = 0; b < 7; b++) { g.fillStyle = IC[2]; g.fillRect(16 + b * 7, 36, 2, 32); g.fillStyle = IC[0]; g.fillRect(18 + b * 7, 36, 1, 32); }
      /* oven door with brass bar handle and hinges */
      fBox(g, 74, 26, 52, 36, IC, 4); g.fillStyle = IC[0]; g.fillRect(74, 26, 52, 1); g.fillRect(74, 26, 1, 36); g.fillStyle = IC[3]; g.fillRect(75, 27, 50, 1); g.fillRect(75, 27, 1, 34);
      fDith(g, 'rgba(6,4,2,.35)', 78, 44, 44, 14, 1);
      g.fillStyle = '#0a0d12'; g.fillRect(80, 34, 40, 5); g.fillStyle = '#8a5a2b'; g.fillRect(82, 35, 36, 3); g.fillStyle = '#d4a84f'; g.fillRect(82, 35, 36, 1); fP(g, '#fff3b0', 84, 35); fP(g, '#fff3b0', 98, 35);
      g.fillStyle = IC[0]; g.fillRect(76, 30, 3, 6); g.fillRect(76, 54, 3, 6); g.fillStyle = IC[3]; g.fillRect(76, 30, 1, 2); g.fillRect(76, 54, 1, 2);
      rivetRow(g, 80, 23, 44, 10);
      /* ash drawer */
      fBox(g, 74, 68, 52, 6, IC, 5); g.fillStyle = IC[0]; g.fillRect(74, 73, 52, 1); g.fillStyle = '#d4a84f'; g.fillRect(94, 70, 12, 2); fP(g, '#fff3b0', 95, 70);
      /* maker's plate */
      g.fillStyle = '#0a0d12'; g.fillRect(18, 20, 30, 6); g.fillStyle = '#c9a35f'; g.fillRect(19, 21, 28, 4); g.fillStyle = '#7a5a20'; g.fillRect(21, 22, 10, 1); g.fillRect(33, 22, 8, 1); fP(g, '#fff3b0', 20, 21);
    });
  }
  function stoveMob() {
    return fBake('stoveMob', 272, 140, function (g) {
      fDith(g, 'rgba(6,4,2,.45)', 4, 128, 264, 12, 0);
      [16, 244].forEach(function (lx) { fBox(g, lx, 118, 14, 20, IC, lx); g.fillStyle = IC[0]; g.fillRect(lx, 118, 2, 20); g.fillRect(lx + 12, 118, 2, 20); });
      fBox(g, 8, 0, 256, 22, IC, 1); g.fillStyle = IC[3]; g.fillRect(8, 0, 256, 2); g.fillStyle = IC[0]; g.fillRect(8, 21, 256, 2); rivetRow(g, 16, 9, 240, 22);
      fBox(g, 8, 22, 256, 104, IC, 2); g.fillStyle = IC[0]; g.fillRect(8, 22, 2, 104); g.fillRect(262, 22, 2, 104); g.fillStyle = IC[3]; g.fillRect(10, 24, 2, 96);
      fDith(g, 'rgba(6,4,2,.40)', 16, 104, 240, 20, 0);
      fBox(g, 0, 18, 272, 16, IC, 3); g.fillStyle = IC[3]; g.fillRect(0, 18, 272, 4); g.fillStyle = '#0c0f14'; g.fillRect(0, 32, 272, 4);
      [44, 148].forEach(function (bx) { g.fillStyle = '#0a0d12'; g.fillRect(bx - 16, 16, 34, 4); g.fillStyle = IC[3]; g.fillRect(bx - 12, 14, 26, 2); });
      /* firebox left */
      g.fillStyle = '#07090c'; g.fillRect(20, 64, 88, 62); g.fillStyle = IC[0]; g.fillRect(16, 60, 96, 4); g.fillRect(16, 124, 96, 4); g.fillRect(16, 60, 4, 68); g.fillRect(108, 60, 4, 68);
      for (var b = 0; b < 6; b++) { g.fillStyle = IC[2]; g.fillRect(28 + b * 14, 68, 4, 54); g.fillStyle = IC[0]; g.fillRect(32 + b * 14, 68, 2, 54); }
      /* oven door right */
      fBox(g, 140, 46, 108, 68, IC, 4); g.fillStyle = IC[0]; g.fillRect(140, 46, 108, 2); g.fillRect(140, 46, 2, 68); g.fillStyle = IC[3]; g.fillRect(142, 48, 104, 2); g.fillRect(142, 48, 2, 64);
      fDith(g, 'rgba(6,4,2,.35)', 148, 82, 92, 26, 1);
      g.fillStyle = '#0a0d12'; g.fillRect(152, 58, 84, 8); g.fillStyle = '#8a5a2b'; g.fillRect(156, 60, 76, 4); g.fillStyle = '#d4a84f'; g.fillRect(156, 60, 76, 2); fP(g, '#fff3b0', 160, 60); fP(g, '#fff3b0', 196, 60);
      g.fillStyle = IC[0]; g.fillRect(144, 52, 6, 12); g.fillRect(144, 96, 6, 12); g.fillStyle = IC[3]; g.fillRect(144, 52, 2, 4); g.fillRect(144, 96, 2, 4);
      fBox(g, 140, 118, 108, 10, IC, 5); g.fillStyle = '#d4a84f'; g.fillRect(180, 122, 28, 3); fP(g, '#fff3b0', 182, 122);
      g.fillStyle = '#0a0d12'; g.fillRect(34, 38, 56, 10); g.fillStyle = '#c9a35f'; g.fillRect(36, 40, 52, 6); g.fillStyle = '#7a5a20'; g.fillRect(40, 42, 18, 2); g.fillRect(62, 42, 14, 2);
    });
  }
  function stoveFire(f) {
    return fBake('stovefire' + f, 50, 34, function (g) {
      var cols = ['#7a1408', '#c2351a', '#e85d04', '#f9a03f', '#ffd166', '#fff3b0'];
      for (var k = 0; k < 5; k++) {
        var tx = 6 + k * 9, hh = [18, 26, 30, 24, 16][k] + Math.round(Math.sin((f + k) * 1.8) * 4), hw = 5 + (k === 2 ? 2 : 0);
        for (var j = 0; j < hh; j++) {
          var v = j / (hh - 1), w = Math.max(1, Math.round(hw * (1 - Math.pow(v, 1.5))));
          var off = Math.sin(f * 1.7 + k * 1.2) * 2 * v;
          for (var i = -w; i <= w; i++) {
            var u2 = Math.abs(i) / Math.max(1, w), depth = (1 - u2 * 0.8) * (1 - v * 0.4);
            var col = depth > 0.74 ? cols[5] : depth > 0.58 ? cols[4] : depth > 0.44 ? cols[3] : depth > 0.3 ? cols[2] : depth > 0.16 ? cols[1] : cols[0];
            if ((u2 > 0.85 && ((i + j + f) & 1)) || (v > 0.8 && ((i + j + f) & 1))) col = cols[0];
            fP(g, col, tx + i + Math.round(off), 33 - j);
          }
        }
      }
      /* log silhouette + embers */
      g.fillStyle = '#1b110c'; g.fillRect(6, 28, 38, 5); g.fillStyle = '#4a2c17'; g.fillRect(8, 29, 34, 3); g.fillStyle = '#7c4f27'; g.fillRect(9, 29, 28, 1);
      fP(g, cols[4], 12, 27); fP(g, cols[5], 28, 27); fP(g, cols[3], 40, 26); fP(g, cols[4], (8 + f * 9) % 42 + 4, 4 + f * 2); fP(g, cols[5], (14 + f * 13) % 40 + 4, 9 + f);
    });
  }
  function skilletSprite() {
    return fBake('skillet', 112, 34, function (g) {
      /* handle first */
      fBox(g, 66, 13, 46, 8, IC, 1); g.fillStyle = IC[0]; g.fillRect(66, 13, 46, 1); g.fillRect(66, 20, 46, 1); g.fillStyle = IC[3]; g.fillRect(68, 14, 36, 1);
      g.fillStyle = '#07090c'; g.fillRect(101, 15, 6, 4); g.fillStyle = '#1b110c'; for (var h = 0; h < 36; h += 2) fP(g, '#4a5264', 70 + h, 15 + ((h >> 1) & 1));
      /* pan body: outer rim, inner cooking surface, left helper tab */
      for (var j = -15; j <= 15; j++) for (var i = -33; i <= 33; i++) {
        var d = Math.hypot(i / 33, j / 15);
        if (d > 1) continue;
        var light = (1 - (i + j * 2 + 99) / 66) * 0.5 + (Math.cos(Math.atan2(j, i) * 2 + 0.6) * 0.5 + 0.5) * 0.5, c2;
        if (d < 0.74) c2 = '#12161c';
        else if (d < 0.8) c2 = '#07090c';
        else if (light > 0.72) c2 = IC[3]; else if (light > 0.48) c2 = IC[2]; else if (light > 0.26) c2 = IC[1]; else c2 = IC[0];
        if (d < 0.74 && ((i + j) & 1) && d > 0.6) c2 = '#0a0d12';
        fP(g, c2, 34 + i, 17 + j);
      }
      for (var s = 0; s < 12; s++) fP(g, '#c9d2e0', 20 + s, 8 + Math.round(s * 0.18));
      g.fillStyle = IC[0]; g.fillRect(0, 14, 4, 6); g.fillStyle = IC[2]; g.fillRect(1, 15, 2, 4); fP(g, '#66748c', 1, 15);
      g.fillStyle = '#07090c'; g.fillRect(58, 16, 10, 2);
    });
  }
  function skilletRound() {
    return fBake('skilletR', 216, 180, function (g) {
      fBox(g, 158, 76, 54, 24, IC, 1); g.fillStyle = IC[0]; g.fillRect(158, 76, 54, 2); g.fillRect(158, 98, 54, 2); g.fillStyle = IC[3]; g.fillRect(160, 78, 44, 3);
      g.fillStyle = '#07090c'; g.fillRect(196, 83, 10, 10); g.fillStyle = '#1b110c'; for (var h = 0; h < 38; h += 2) fP(g, '#4a5264', 162 + h, 84 + ((h >> 2) & 1) * 4);
      for (var j = -80; j <= 80; j++) for (var i = -80; i <= 80; i++) {
        var d = Math.hypot(i, j) / 80; if (d > 1) continue;
        var ang = Math.atan2(j, i), light = (1 - (i + j) / 150) * 0.5 + (Math.cos(ang * 2 + 0.7) * 0.5 + 0.5) * 0.5, c2;
        if (d < 0.74) c2 = '#12161c'; else if (d < 0.8) c2 = '#07090c';
        else if (light > 0.72) c2 = IC[3]; else if (light > 0.48) c2 = IC[2]; else if (light > 0.26) c2 = IC[1]; else c2 = IC[0];
        if (d < 0.74 && ((i + j) & 1) && d > 0.6) c2 = '#0a0d12';
        if (d >= 0.8 && d < 0.86 && ((i + j) & 1) && light > 0.4) c2 = '#8794ac';
        fP(g, c2, 88 + i, 90 + j);
      }
      for (var s = 0; s < 40; s++) { var a = Math.PI * 1.1 + s * 0.022; fP(g, '#c9d2e0', 88 + Math.cos(a) * 54, 90 + Math.sin(a) * 54); }
      g.fillStyle = IC[0]; g.fillRect(64, 84, 48, 12); g.fillStyle = IC[2]; g.fillRect(66, 86, 44, 8); g.fillStyle = IC[3]; g.fillRect(68, 86, 32, 2);
    });
  }
  /* per-ingredient x 4-stage food sprites (raw, seared, golden, burnt) */
  function foodMask(kind, i, j) {
    if (kind === 'fruit') {
      if (Math.hypot(i - 14, j - 11) <= 8) { var s = (i - 14) + (j - 11); return s < -5 ? 3 : s < 3 ? 2 : 1; }
      return 0;
    }
    if (kind === 'steak') {
      var dx = (i - 14) / 11, dy = (j - 10.5) / 6.5;
      if (dx * dx + dy * dy <= 1) { if (j <= 6) return 3; if (j >= 13) return 1; return (i + j) & 1 ? 3 : 2; }
      return 0;
    }
    if (kind === 'meat') {
      if (Math.hypot((i - 11) / 8, (j - 10) / 6.5) <= 1) { var s2 = (i - 11) + (j - 10); return s2 < -4 ? 3 : s2 < 3 ? 2 : 1; }
      if (i >= 18 && i <= 29 && j >= 9 && j <= 12) return (j === 9) ? 3 : 2;
      if (i >= 28 && i <= 30 && j >= 7 && j <= 14) return j < 10 ? 3 : 2;
      return 0;
    }
    /* fish fillet with tail */
    if (i >= 3 && i <= 24) {
      var u = (i - 3) / 21, th = 7.5 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.65), cy = 10.5 - (u - 0.5) * 1.6;
      if (Math.abs(j - cy) <= th) { var lv = (j - cy) / Math.max(1, th); return lv < -0.4 ? 3 : lv < 0.3 ? 2 : 1; }
      return 0;
    }
    if (i > 24 && i <= 30) { var tw = 1 + (i - 24) * 1.2; if (Math.abs(j - 10) <= tw && !(i >= 28 && Math.abs(j - 10) < 1)) return j < 10 ? 2 : 1; }
    return 0;
  }
  function foodArt(kind, st) {
    var key = 'food_' + kind + '_' + st;
    return fBake(key, 32, 20, function (g) {
      var pals = [
        ['#5a2418', '#a04a38', '#d98a74', '#f8d0c0'],
        ['#3a1c0c', '#7a4218', '#b8702a', '#e8b46a'],
        ['#5a3008', '#a86a10', '#e0a020', '#ffe07a'],
        ['#0c0806', '#1c1410', '#33261c', '#4a3626']
      ];
      var pal = pals[st];
      for (var j = 0; j < 20; j++) for (var i = 0; i < 32; i++) {
        var lv = foodMask(kind, i, j);
        if (!lv) continue;
        var c2 = pal[lv - 1];
        if (lv === 2 && ((i + j) & 1)) c2 = pal[2];
        if (lv === 1 && ((i + j) & 1)) c2 = pal[1];
        if (st === 1 && (i % 6) === 2 && lv >= 2) c2 = '#4a2210';
        if (st === 3 && ((i * 7 + j * 13) % 11) === 0) c2 = '#e85d04';
        if (st === 3 && ((i * 5 + j * 3) % 17) === 1) c2 = '#ff9e1b';
        if (st === 2 && lv === 3 && ((i * 3 + j) % 5) === 0) c2 = '#fffbe0';
        if (st === 0 && lv === 3 && ((i + j * 2) % 7) === 0) c2 = '#fff0e0';
        fP(g, c2, i, j);
      }
      if (kind === 'fruit') {
        g.fillStyle = '#3a2410'; g.fillRect(15, 1, 2, 5); g.fillStyle = '#7c4f27'; g.fillRect(15, 1, 1, 4);
        var leaf = ['#1f4a1a', '#3a7a2a', '#6ab04a', '#b8e07a'];
        for (var lj = 0; lj < 5; lj++) for (var li = 0; li < 10 - lj * 2; li++) fP(g, leaf[lj === 0 || li === 0 ? 1 : (li + lj) % 3 === 0 ? 3 : 2], 17 + li + lj, 2 + lj);
      }
      if (st === 2) { fP(g, '#fffbe0', 9, 5); fP(g, '#ffffff', 10, 4); fP(g, '#ffd166', 22, 14); }
      if (st === 3) { fP(g, '#ffba08', 12, 7); fP(g, '#fff3b0', 12, 6); fP(g, '#e85d04', 20, 13); }
    });
  }
  function drawFood(ctx, x, y, e, st, t) {
    var kind = e.kind === 'fruit' ? 'fruit' : e.kind === 'steak' ? 'steak' : e.kind === 'meat' ? 'meat' : 'fish';
    ctx.drawImage(foodArt(kind, st), Math.round(x) - 16, Math.round(y) - 10);
    if (st === 2) { var b = Math.floor(t * 5) & 1; fP(ctx, b ? '#fffbe0' : '#ffd166', Math.round(x) - 6 + b, Math.round(y) - 6); }
  }
  function iconSprite(e) {
    var kind = e.kind === 'fruit' ? 'fruit' : e.kind === 'steak' ? 'steak' : e.kind === 'meat' ? 'meat' : e.kind === 'bomb' ? 'bomb' : 'meat';
    return fBake('icon_' + kind, 24, 20, function (g) {
      if (kind === 'fruit') {
        var rp = ['#5a1a06', '#a83a0c', '#e85d04', '#ffb703'];
        for (var j = -7; j <= 7; j++) for (var i = -7; i <= 7; i++) {
          if (i * i + j * j > 49) continue;
          var s = i + j; fP(g, s < -5 ? rp[3] : s < 2 ? rp[2] : s < 6 ? rp[1] : rp[0], 11 + i, 12 + j);
        }
        fP(g, '#fffbe0', 8, 8); fP(g, '#fff3b0', 9, 8); g.fillStyle = '#3a2410'; g.fillRect(12, 2, 2, 4); g.fillStyle = '#7c4f27'; g.fillRect(12, 2, 1, 3);
        var lf = ['#1f4a1a', '#3a7a2a', '#6ab04a', '#b8e07a'];
        for (var lj = 0; lj < 5; lj++) for (var li = 0; li < 9 - lj * 2; li++) fP(g, lf[lj === 0 || li === 0 ? 1 : (li + lj) % 3 === 0 ? 3 : 2], 14 + li + lj, 3 + lj);
      } else if (kind === 'steak') {
        var sp = ['#3a1408', '#6e2e12', '#a04a24', '#e08a54'];
        for (var j2 = -6; j2 <= 6; j2++) for (var i2 = -9; i2 <= 9; i2++) {
          if ((i2 / 9) * (i2 / 9) + (j2 / 6) * (j2 / 6) > 1) continue;
          var c2 = j2 <= -4 ? '#f4e0c0' : j2 >= 4 ? sp[0] : (i2 + j2) & 1 ? sp[2] : sp[1];
          fP(g, c2, 11 + i2, 11 + j2);
        }
        for (var m = -5; m <= 5; m += 4) { fP(g, '#3a1408', 11 + m, 9); fP(g, '#3a1408', 11 + m + 1, 12); }
        fP(g, '#fffbe0', 6, 8);
      } else if (kind === 'bomb') {
        for (var j3 = -7; j3 <= 7; j3++) for (var i3 = -7; i3 <= 7; i3++) {
          if (i3 * i3 + j3 * j3 > 49) continue;
          var s3 = i3 + j3; fP(g, s3 < -5 ? '#66748c' : s3 < 2 ? '#3f4758' : '#14161c', 11 + i3, 12 + j3);
        }
        fP(g, '#c9d2e0', 7, 8); g.fillStyle = '#14161c'; g.fillRect(11, 2, 3, 4); g.fillStyle = '#c9a35f'; g.fillRect(12, 1, 2, 3); fP(g, '#e85d04', 15, 0); fP(g, '#ffd166', 16, 0);
      } else {
        var mp = ['#3a1a0c', '#7a3a1a', '#b8662a', '#f0a868'];
        for (var j4 = -6; j4 <= 6; j4++) for (var i4 = -8; i4 <= 8; i4++) {
          if (Math.hypot(i4 / 8, j4 / 6) > 1) continue;
          var s4 = i4 + j4; fP(g, s4 < -4 ? mp[3] : s4 < 3 ? mp[2] : s4 < 7 ? mp[1] : mp[0], 9 + i4, 10 + j4);
        }
        g.fillStyle = '#f4ecd8'; g.fillRect(16, 9, 7, 4); g.fillStyle = '#e0d0a4'; g.fillRect(16, 12, 7, 1); g.fillStyle = '#fffbe0'; g.fillRect(21, 8, 3, 6); fP(g, '#f4ecd8', 22, 9);
        fP(g, '#fff3b0', 5, 7);
      }
    });
  }

  function stoveGrate() {
    return fBake('grate', 58, 40, function (g) {
      var cols = [IC[0], IC[1], IC[2], IC[3]];
      g.fillStyle = cols[0]; g.fillRect(0, 0, 58, 4); g.fillRect(0, 36, 58, 4); g.fillRect(0, 0, 4, 40); g.fillRect(54, 0, 4, 40);
      g.fillStyle = cols[2]; g.fillRect(1, 1, 56, 1); g.fillRect(1, 1, 1, 38); g.fillStyle = cols[1]; g.fillRect(0, 37, 58, 2);
      for (var b = 0; b < 6; b++) {
        var x = 9 + b * 8;
        g.fillStyle = cols[1]; g.fillRect(x, 4, 4, 32); g.fillStyle = cols[0]; g.fillRect(x, 4, 1, 32); g.fillStyle = cols[2]; g.fillRect(x + 1, 4, 1, 32);
        for (var k = 4; k < 36; k += 10) { g.fillStyle = cols[3]; g.fillRect(x + 1, k, 2, 2); g.fillStyle = cols[0]; g.fillRect(x + 3, k + 1, 1, 1); }
      }
      g.fillStyle = cols[1]; g.fillRect(4, 18, 48, 3); g.fillStyle = cols[2]; g.fillRect(4, 18, 48, 1); g.fillStyle = cols[0]; g.fillRect(4, 20, 48, 1);
    }, false);
  }
  function pipeSprite() {
    return fBake('pipe', 34, 52, function (g) {
      fBox(g, 16, 6, 14, 44, IC, 2); g.fillStyle = IC[0]; g.fillRect(16, 6, 2, 44); g.fillStyle = IC[3]; g.fillRect(18, 8, 2, 38); fDith(g, 'rgba(6,4,2,.35)', 24, 12, 5, 36, 0);
      fBox(g, 2, 0, 26, 12, IC, 1); g.fillStyle = IC[3]; g.fillRect(4, 1, 20, 2); g.fillStyle = IC[0]; g.fillRect(2, 10, 26, 2);
      [14, 30, 44].forEach(function (y) { g.fillStyle = IC[0]; g.fillRect(15, y, 16, 3); g.fillStyle = '#c9a35f'; g.fillRect(16, y + 1, 14, 1); fP(g, '#fff3b0', 17, y + 1); fP(g, '#8a5a2b', 27, y + 1); });
      g.fillStyle = '#07090c'; g.fillRect(18, 48, 10, 4); g.fillStyle = IC[1]; g.fillRect(19, 48, 8, 2);
    });
  }
  function lanternSprite() {
    return fBake('lantern', 16, 26, function (g) {
      g.fillStyle = '#1b110c'; g.fillRect(5, 0, 6, 4); g.fillStyle = IC[2]; g.fillRect(6, 1, 4, 2); fP(g, IC[3], 6, 1);
      fBox(g, 2, 4, 12, 4, FBP, 1); g.fillStyle = '#120b07'; g.fillRect(2, 7, 12, 1);
      g.fillStyle = '#14100c'; g.fillRect(2, 8, 12, 13); g.fillStyle = '#f4ecd8'; g.fillRect(4, 9, 8, 11); g.fillStyle = '#ffe9a8'; g.fillRect(5, 10, 6, 9);
      g.fillStyle = '#ffba08'; g.fillRect(6, 12, 4, 7); g.fillStyle = '#fffbe0'; g.fillRect(7, 14, 2, 4); g.fillStyle = '#ff9e1b'; g.fillRect(7, 11, 2, 2);
      g.fillStyle = '#1b110c'; g.fillRect(2, 8, 1, 13); g.fillRect(13, 8, 1, 13);
      fBox(g, 2, 21, 12, 4, FBP, 2); g.fillStyle = '#120b07'; g.fillRect(4, 25, 8, 1);
    });
  }
  function mapTable() {
    return fBake('maptable', 140, 64, function (g) {
      fDith(g, 'rgba(6,4,2,.45)', 4, 54, 132, 10, 0);
      fBox(g, 14, 36, 8, 22, FBP, 1); fBox(g, 116, 36, 8, 22, FBP, 2); g.fillStyle = '#120b07'; g.fillRect(14, 57, 8, 2); g.fillRect(116, 57, 8, 2);
      fBox(g, 8, 30, 122, 8, FBP, 3); g.fillStyle = FBP[3]; g.fillRect(8, 30, 122, 1); g.fillStyle = '#120b07'; g.fillRect(8, 37, 122, 2);
      for (var d = 0; d < 4; d++) { g.fillStyle = FBP[2]; g.fillRect(24 + d * 28, 33, 14, 2); g.fillStyle = FBP[1]; g.fillRect(26 + d * 28, 35, 10, 1); fP(g, '#c9a35f', 25 + d * 28, 33); }
      /* table top slab */
      fBox(g, 2, 18, 134, 13, FBP, 4); g.fillStyle = FBP[3]; g.fillRect(2, 18, 134, 2); g.fillStyle = '#120b07'; g.fillRect(4, 29, 130, 2);
      for (var p = 0; p < 5; p++) { g.fillStyle = FBP[1]; g.fillRect(14 + p * 26, 22, 18, 1); g.fillStyle = FBP[2]; g.fillRect(20 + p * 26, 26, 12, 1); }
      /* parchment chart: curled corners, coast lines, route dots, compass rose */
      fBox(g, 24, 2, 92, 17, ['#8a7448', '#c9b27a', '#e8d5a7', '#fff3d4'], 1);
      g.fillStyle = '#8a7448'; g.fillRect(24, 18, 92, 1); g.fillStyle = '#fff3d4'; g.fillRect(25, 2, 90, 1); g.fillStyle = '#5a4a2a'; g.fillRect(23, 3, 1, 15); g.fillRect(116, 3, 1, 15);
      for (var c = 0; c < 26; c++) { var cx2 = 30 + c * 3, cy2 = 8 + Math.round(Math.sin(c * 0.6) * 2.2); fP(g, '#8a7448', cx2, cy2); fP(g, '#8a7448', cx2, cy2 + 1); if (c % 5 === 2) fP(g, '#b3302e', cx2, cy2 - 2); }
      g.fillStyle = '#6b5a34'; g.fillRect(66, 10, 14, 1); g.fillRect(73, 5, 1, 11); g.fillStyle = '#c9a35f'; g.fillRect(72, 8, 3, 3); fP(g, '#b3302e', 72, 8);
      var rtp = [[96, 6], [100, 10], [104, 7], [108, 12]]; rtp.forEach(function (q, k) { fP(g, '#b3302e', q[0], q[1]); fP(g, '#e0594a', q[0] + 1, q[1] - 1); if (k < 3) { fP(g, '#6b5a34', (q[0] + rtp[k + 1][0]) >> 1, (q[1] + rtp[k + 1][1]) >> 1); } });
      g.fillStyle = '#14100c'; g.fillRect(118, 0, 9, 12); g.fillStyle = '#16222c'; g.fillRect(119, 1, 7, 10); g.fillStyle = '#3a6a7a'; g.fillRect(120, 2, 5, 2); fP(g, '#caf0f8', 120, 2);
      for (var ql = 0; ql < 9; ql++) { fP(g, '#f4ecd8', 127 - ql, -1 + Math.round(ql * 0.9)); if (ql % 2) fP(g, '#d8cfb0', 128 - ql, Math.round(ql * 0.9)); }
      g.fillStyle = '#c9a35f'; g.fillRect(14, 6, 8, 3); g.fillStyle = '#fff3b0'; g.fillRect(14, 6, 8, 1); g.fillStyle = '#7a5a20'; g.fillRect(15, 8, 2, 2);
    });
  }
  function perchSprite() {
    return fBake('perch', 76, 36, function (g) {
      fDith(g, 'rgba(6,4,2,.40)', 4, 27, 68, 8, 0);
      fBox(g, 2, 20, 72, 12, FWD, 1); g.fillStyle = FWD[3]; g.fillRect(2, 20, 72, 1); g.fillStyle = '#120b07'; g.fillRect(2, 31, 72, 2);
      for (var n = 0; n < 5; n++) { fP(g, '#c9a35f', 8 + n * 15, 24); fP(g, '#fff3b0', 8 + n * 15, 23); }
      g.fillStyle = '#14100c'; g.fillRect(4, 3, 68, 20); fBox(g, 5, 4, 66, 18, ['#3a0f10', '#7a1f22', '#a82a2a', '#d4473c'], 2);
      g.fillStyle = '#e0594a'; g.fillRect(6, 5, 64, 2); fDith(g, 'rgba(30,6,6,.40)', 8, 14, 60, 7, 0);
      g.fillStyle = '#14100c'; g.fillRect(4, 2, 5, 4); g.fillRect(67, 2, 5, 4); g.fillStyle = '#d4a84f'; g.fillRect(5, 3, 3, 2); g.fillRect(68, 3, 3, 2);
      for (var t3 = 0; t3 < 4; t3++) { fP(g, '#fff3b0', 17 + t3 * 14, 11); fP(g, '#7a1f22', 17 + t3 * 14, 12); fP(g, '#7a1f22', 16 + t3 * 14, 11); fP(g, '#7a1f22', 18 + t3 * 14, 11); }
      g.fillStyle = '#c9a35f'; g.fillRect(36, 15, 4, 5); g.fillStyle = '#fff3b0'; g.fillRect(36, 15, 1, 4);
    });
  }
  function drawGalleyMobile(ctx, g, hot) {
    var vw = (window.Viewport && Viewport.w) || W, vh2 = (window.Viewport && Viewport.h) || 1039;
    var t = Q.t;
    function MT(s, x, y, col, al, sh) {
      Art.text(ctx, s, x, y, { color: col || 'white', align: al, scale: 2, shadow: sh === undefined ? 'dark' : sh });
    }
    ctx.drawImage(kCabinMobile(vw, vh2), 0, 0);
    /* header */
    Art.panel(ctx, 8, 72, 300, 64, 'dark');
    MT('BELOW DECK - GALLEY', 18, 82, 'gold', 'left', 'dark');
    var pv = Extras.S().prov, pmk = pv && Extras.PROV[pv.kind];
    var pl = pmk ? 'READY: ' + pmk.name + (pv.q < 1 ? ' (SEARED)' : '') : 'NO MEAL READY';
    MT(Viewport.clipText(pl, 22), 18, 104, pmk ? 'green' : 'grey', 'left', 'dark');
    var stNow = Q.pan ? stageOf(Q.pan.t) : -1, stNames = ['RAW', 'SEARED', 'GOLDEN', 'BURNT'];
    Art.panel(ctx, 316, 72, 156, 64, 'dark');
    MT('PAN', 328, 82, 'steel', 'left', 'dark');
    MT(Q.pan ? stNames[stNow] : 'EMPTY', 328, 104, Q.pan ? (stNow === 2 ? 'gold' : stNow === 3 ? 'red' : 'white') : 'grey', 'left', 'dark');
    /* brass porthole with rolling sea */
    drawPorthole(ctx, 240, 190, 47, t);
    /* iron range, firebox, skillet */
    ctx.drawImage(stoveMob(), 104, 292);
    var ff = Math.floor(t * 9) % 4;
    ctx.drawImage(stoveFire(ff), 122, 350, 100, 68);
    ctx.drawImage(stoveGrate(), 120, 352, 98, 68);
    /* ember glow: Bayer-dithered warm pool spilling from the firebox under the skillet */
    var stM = Q.pan ? stageOf(Q.pan.t) : 0, embM = Math.floor(t * 8) % 2;
    for (var eyq = 0; eyq < 120; eyq++) for (var exq = 0; exq < 190; exq++) {
      var edq = Math.sqrt((exq - 95) * (exq - 95) * 0.42 + (eyq - 56) * (eyq - 56)) / 58;
      if (edq > 1) continue;
      if (bayAt(96 + exq, 330 + eyq) < Math.round((1 - edq) * (stM >= 3 ? 8 : stM === 2 ? 7 : 6))) {
        ctx.fillStyle = edq < 0.4 ? (embM ? 'rgba(255,196,96,.32)' : 'rgba(255,150,50,.24)') : 'rgba(255,120,36,.15)';
        ctx.fillRect(90 + exq, 322 + eyq, 1, 1);
      }
    }
    var panBurn = Q.pan && stageOf(Q.pan.t) === 3;
    ctx.drawImage(skilletRound(), 166, 306);
    if (panBurn) { ctx.globalAlpha = 0.35; fBox(ctx, 212, 368, 84, 58, ['#1a0e08', '#2a1a12', '#3a2418', '#4a2f1e'], 1); ctx.globalAlpha = 1; }
    if (Q.pan) {
      var st = stageOf(Q.pan.t);
      ctx.save(); ctx.translate(254, 396); ctx.scale(3, 3); drawFood(ctx, 0, 0, Q.pan.e, st, t); ctx.restore();
      var burn = st === 3;
      for (var w = 0; w < 11; w++) {
        var ph = (t * 0.42 + w / 11) % 1;
        var wx = Math.round(254 + Math.sin(t * 1.8 + w * 1.3) * (22 + ph * 18) + (w % 3 - 1) * 22);
        var wy = Math.round(374 - ph * 110);
        var pc = burn ? (ph < 0.5 ? '#6a707a' : '#3a404a') : (ph < 0.4 ? '#f8fbff' : ph < 0.75 ? '#c8dbe4' : '#8fa9b8');
        var sz = ph < 0.3 ? 4 : ph < 0.65 ? 6 : 9;
        for (var yy = 0; yy < sz; yy++) for (var xx = 0; xx < sz; xx++) {
          if (((xx + yy + w) & 1) === 0 || ph < 0.3) R(ctx, pc, wx + xx - (sz >> 1), wy + yy - (sz >> 1), 1, 1);
        }
      }
      for (var sp = 0; sp < 12; sp++) {
        var spp = (t * 2.2 + sp * 0.17) % 1;
        var spx = 254 + Math.round(Math.cos(sp * 2.3) * (36 + sp * 4) * spp) + Math.round(Math.sin(t * 5 + sp) * 4);
        var spy = 394 - Math.round(Math.sin(spp * Math.PI) * (28 + (sp % 3) * 11));
        if (sp % 2) R(ctx, spp < 0.5 ? '#fffbe0' : '#ff9e1b', spx, spy, 2, 2);
        else R(ctx, spp < 0.5 ? '#ffffff' : '#ffd166', spx, spy, 1, 1);
      }
      /* firebox ember pops */
      for (var ef = 0; ef < 6; ef++) {
        var efp = (t * (1.5 + ef * 0.13) + ef * 0.29) % 1;
        var efx = 150 + ((ef * 23) % 110) + Math.round(Math.sin(t * 5 + ef) * 5), efy = 404 - Math.round(efp * 46);
        R(ctx, efx, efy, efp < 0.5 ? 2 : 1, efp < 0.5 ? 2 : 1, efp < 0.4 ? '#fffbe0' : efp < 0.75 ? '#ffd166' : '#ff7a1a');
      }
    }
    /* stage readout above the range: flashes on each doneness change and blinks in the golden/burnt window */
    if (Q.pan) {
      var fstM = stageOf(Q.pan.t), stCueM = ['RAW', 'SEARED', 'GOLDEN - PULL!', 'BURNT!'][fstM];
      if (Q.pan.flash > 0 || fstM >= 2) {
        var gcolM = fstM === 3 ? 'red' : (fstM === 2 && Math.floor(t * 8) % 2 ? 'white' : 'gold');
        var gwM = Art.textWidth(stCueM, 2) + 28;
        Art.panel(ctx, 240 - Math.round(gwM / 2), 254, gwM, 32, 'hud');
        MT(stCueM, 240, 263, gcolM, 'center', 'dark');
      }
    }
    /* doneness gauge */
    Art.panel(ctx, 8, 524, 464, 106, 'dark');
    MT('DONENESS', 20, 534, 'steel', 'left', 'dark');
    MT(Q.pan ? 'PULL IN THE GOLD WINDOW' : 'PLACE A RAW ITEM', 458, 534, Q.pan ? 'gold' : 'grey', 'right', 'dark');
    var total = 7.6, barX = 24, barW = 432, barY = 558, barH = 20;
    var names = ['RAW', 'SEARED', 'GOLDEN', 'BURNT'], cc = ['#e8b4a0', '#c28a4a', '#f9c74f', '#b2451a'];
    for (var s2 = 0; s2 < 4; s2++) {
      var a0 = STAGE_AT[s2] / total, a1 = (s2 < 3 ? STAGE_AT[s2 + 1] : total) / total;
      var x0 = barX + Math.round(barW * a0), x1 = barX + Math.round(barW * a1);
      R(ctx, x0, barY, Math.max(3, x1 - x0 - 1), barH, cc[s2]);
      R(ctx, x0, barY, Math.max(3, x1 - x0 - 1), 2, s2 === 2 ? '#fffbe0' : cc[Math.min(3, s2 + 1)]);
      R(ctx, x0, barY + barH - 3, Math.max(3, x1 - x0 - 1), 3, fMix(cc[s2], '#0c0704', 0.35));
      for (var dth = x0 + 1; dth < x1 - 1; dth += 2) R(ctx, fMix(cc[s2], '#fff0c8', 0.25), dth, barY + barH - 2, 3, 1);
      var curS = stNow === s2;
      if (s2 === 2) {
        var gp2 = curS && Math.floor(t * 8) % 2 === 0;
        R(ctx, x0, barY - 3, x1 - x0 - 1, 2, gp2 ? '#fff6d8' : '#ffffff'); R(ctx, x0, barY + barH + 1, x1 - x0 - 1, 2, gp2 ? '#fff6d8' : '#ffffff');
        if (gp2) { R(ctx, x0 - 2, barY - 3, 2, barH + 6, '#ffffff'); R(ctx, x1 - 1, barY - 3, 2, barH + 6, '#ffffff'); }
      }
      if (curS && s2 === 3) { R(ctx, x0, barY - 3, x1 - x0 - 1, 2, '#ff3a2a'); R(ctx, x0, barY + barH + 1, x1 - x0 - 1, 2, '#ff3a2a'); }
      MT(names[s2], Math.round((x0 + x1) / 2), barY + barH + 8, curS ? (s2 === 2 ? 'gold' : s2 === 3 ? 'red' : 'white') : (s2 === 2 ? 'gold' : 'steel'), 'center', 'dark');
    }
    R(ctx, barX - 2, barY - 2, barW + 4, 2, '#10141f'); R(ctx, barX - 2, barY + barH, barW + 4, 2, '#10141f');
    R(ctx, barX - 2, barY, 2, barH, '#10141f'); R(ctx, barX + barW, barY, 2, barH, '#10141f');
    if (Q.pan) {
      var px2 = barX + Math.round(barW * Math.min(1, Q.pan.t / total));
      R(ctx, px2 - 2, barY - 6, 5, barH + 12, '#10141f'); R(ctx, px2 - 1, barY - 5, 3, barH + 10, '#ffffff');
    }
    var msgColM = Q.msg && /BURN|CINDER|NOTHING RAW/.test(Q.msg) ? 'red' : 'gold';
    if (Q.msgT > 0) {
      if (/BURN/.test(Q.msg || '')) {
        var bmTxt = Viewport.clipText(Q.msg, 34), bwM = Math.min(440, Art.textWidth(bmTxt, 2) + 28), bxM = 240 - Math.round(bwM / 2), blM = Math.floor(t * 8) % 2;
        R(ctx, bxM - 2, 604, bwM + 4, 26, '#10141f');
        R(ctx, bxM, 606, bwM, 22, blM ? '#a3160f' : '#7a1410');
        R(ctx, bxM, 606, bwM, 2, blM ? '#ff8a5a' : '#ff5a3a'); R(ctx, bxM, 626, bwM, 1, '#3a0906');
        MT(bmTxt, 240, 610, blM ? 'white' : 'gold', 'center', 'dark');
      } else MT(Viewport.clipText(Q.msg, 34), 240, 610, msgColM, 'center', 'dark');
    } else if (stNow === 3 && Q.pan) {
      var blI = Math.floor(t * 6) % 2;
      MT('BURNT - PULL IT OUT', 240, 610, blI ? 'white' : 'gold', 'center', 'red');
    } else MT(Q.pan ? (stNow === 2 ? 'NOW: PULL IT' : stNow === 1 ? 'SEARING - WAIT FOR GOLD' : 'WAIT FOR GOLDEN') : 'TAP PLACE PAN TO COOK', 240, 610, stNow === 2 ? 'gold' : 'steel', 'center', 'dark');
    /* raw stores picker */
    Art.panel(ctx, 8, 642, 464, 126, 'dark');
    MT('RAW STORES (L/R)', 20, 650, 'teal', 'left', 'dark');
    var l = cooklist();
    if (!l.length) {
      MT('NOTHING RAW TO COOK', 240, 700, 'grey', 'center', 'dark');
    } else {
      Q.sel = clamp(Q.sel, 0, l.length - 1);
      var e = l[Q.sel];
      R(ctx, 20, 674, 88, 80, '#10141f'); R(ctx, 22, 676, 84, 76, '#16222c'); R(ctx, 22, 676, 84, 2, '#2c4a5c');
      for (var sb = 678; sb < 750; sb += 4) { R(ctx, 24, sb, 80, 1, 'rgba(44,74,92,.35)'); }
      if (e.kind === 'fish' && BY[e.id]) drawFish(ctx, 64, 716, BY[e.id], e.tr, false, t, 2);
      else ctx.drawImage(iconSprite(e), 40, 694, 48, 40);
      MT(Viewport.clipText(itemName(e), 17), 120, 676, e.tr ? 'gold' : 'white', 'left', 'dark');
      var pk = provKind(e);
      MT(Viewport.clipText(pk && Extras.PROV[pk] ? Extras.PROV[pk].name : '', 17), 120, 698, 'green', 'left', 'dark');
      MT('ITEM ' + (Q.sel + 1) + ' OF ' + l.length, 120, 720, 'steel', 'left', 'dark');
      Art.panel(ctx, 336, 704, 58, 56, 'hud'); MT('<', 365, 722, 'gold', 'center', 'dark');
      Art.panel(ctx, 400, 704, 58, 56, 'hud'); MT('>', 429, 722, 'gold', 'center', 'dark');
      hot.push({ x: 336, y: 704, w: 58, h: 56, fn: function () { GALLEY.nav('left'); } });
      hot.push({ x: 400, y: 704, w: 58, h: 56, fn: function () { GALLEY.nav('right'); } });
    }
    /* primary actions: 3 x 150x58 buttons above the DOM touch pads */
    var actions = [
      { label: Q.pan ? 'PULL PAN' : 'PLACE PAN', col: 'gold', fn: function () { GALLEY.A(); } },
      { label: 'PLAY', col: 'teal', fn: function () { Extras.open('play'); } },
      { label: 'BACK', col: 'bone', fn: function () { Extras.close('deck'); } }
    ];
    for (var bi = 0; bi < actions.length; bi++) {
            var bx2 = 12 + bi * 155, by2 = 774;
      Art.panel(ctx, bx2, by2, 150, 58, 'hud');
      MT(actions[bi].label, bx2 + 75, by2 + 22, actions[bi].col, 'center', 'dark');
      hot.push({ x: bx2, y: by2, w: 150, h: 58, fn: actions[bi].fn });
    }
  }

  GALLEY.draw = function (ctx, g, hot) {
    if (!Q) return;
    if (window.Viewport && Viewport.portrait) return drawGalleyMobile(ctx, g, hot);
    var t = Q.t;
    var land = window.Viewport && Viewport.landscape;
    var ox = land ? Math.round((Viewport.w - W) / 2) : 0, h0 = hot.length;
    if (land) {
      var vw = Viewport.w;
      ctx.drawImage(kCabinMobile(vw, 220), 0, 0);
      var fl = kFloor();
      for (var fx0 = 0; fx0 < vw; fx0 += 480) ctx.drawImage(fl, fx0, 220);
      ctx.save(); ctx.translate(ox, 0);
    }
    ctx.drawImage(kCabin(), 0, 0);
    ctx.drawImage(kFloor(), 0, 220);
    /* porthole with animated sea */
    drawPorthole(ctx, 240, 70, 32, t);
    /* hanging lantern on a chain with gentle sway */
    var sw = Math.round(Math.sin(t * 1.4) * 3);
    R(ctx, 360 + sw, 0, 1, 30, '#1b110c'); ctx.drawImage(lanternSprite(), 353 + sw, 28);
    for (var lg = 0; lg < 18; lg++) for (var lh = 0; lh < 18; lh++) {
      var ld = Math.hypot(lg - 9, lh - 9) / 9; if (ld < 1 && ((lg + lh + Math.floor(t * 6)) & 1) === 0 && ld > 0.45) fP(ctx, 'rgba(255,190,80,.22)', 352 + sw + lg, 42 + lh);
    }
    /* ship's map table */
    ctx.drawImage(mapTable(), 14, 146);
    T(ctx, "SHIP'S MAP TABLE", 85, 205, 'grey', 'center');
    /* pet perch */
    ctx.drawImage(perchSprite(), 197, 182);
    T(ctx, 'PET PERCH', 235, 166, 'grey', 'center');
    if (Extras.S().pets.active && window.Pets) Pets.draw(ctx, 235, 196, Extras.S().pets.active, 'sleep', t, false);
    /* stove, flue, firebox */
    ctx.drawImage(pipeSprite(), 428, 110);
    ctx.drawImage(stoveSprite(), 327, 152);
    var ff = Math.floor(t * 9) % 4;
    ctx.drawImage(stoveFire(ff), 339, 186);
    ctx.drawImage(stoveGrate(), 337, 184);
    /* ember glow: Bayer-dithered heat breathing out of the firebox and licking under the skillet */
    var stEg = Q.pan ? stageOf(Q.pan.t) : 0, emb = Math.floor(t * 8) % 2;
    for (var eyp = 0; eyp < 50; eyp++) for (var exp = 0; exp < 72; exp++) {
      var edp = Math.sqrt((exp - 36) * (exp - 36) * 0.4 + (eyp - 24) * (eyp - 24)) / 25;
      if (edp > 1) continue;
      if (bayAt(332 + exp, 180 + eyp) < Math.round((1 - edp) * (stEg >= 3 ? 8 : stEg === 2 ? 7 : 6))) {
        ctx.fillStyle = edp < 0.42 ? (emb ? 'rgba(255,196,96,.36)' : 'rgba(255,150,50,.28)') : 'rgba(255,120,36,.17)';
        ctx.fillRect(330 + exp, 178 + eyp, 1, 1);
      }
    }
    /* cast-iron skillet with simmering food */
    ctx.drawImage(skilletSprite(), 358, 206);
    if (Q.pan) {
      var st = stageOf(Q.pan.t); drawFood(ctx, 392, 220, Q.pan.e, st, t);
    }
    var burn = Q.pan && stageOf(Q.pan.t) === 3;
    Q.smoke.forEach(function (s, si) {
      var sx3 = Math.round(s.x + Math.sin(s.a * 6 + si) * 3), sy3 = Math.round(s.y), pc = burn ? (s.a < 0.5 ? '#4a4f57' : '#2a2f38') : (s.a < 0.5 ? '#f4f7ff' : '#b8d8e4');
      ctx.fillStyle = pc;
      var sz = s.a < 0.35 ? 2 : s.a < 0.7 ? 3 : 4;
      for (var yy = 0; yy < sz; yy++) for (var xx = 0; xx < sz; xx++) if (((xx + yy + si) & 1) === 0 || s.a < 0.3) ctx.fillRect(sx3 + xx, sy3 + yy, 1, 1);
    });
    if (Q.pan) {
      for (var bb = 0; bb < 7; bb++) {
        var bph = (t * 3 + bb * 0.37) % 1, bx2 = 368 + ((bb * 11 + Math.floor(t * 3 + bb)) % 48), by2 = 222 - Math.round(bph * 3);
        if (bph < 0.7) { R(ctx, bx2, by2, 2, 1, '#fff3b0'); if (bph > 0.5) R(ctx, bx2, by2 - 1, 1, 1, '#ffd166'); }
      }
      for (var sp = 0; sp < 6; sp++) {
        var spp = (t * 2.4 + sp * 0.23) % 1, spx = 392 + Math.round((sp - 2) * 9 * spp) + Math.round(Math.sin(sp * 3.1) * 4), spy = 214 - Math.round(Math.sin(spp * Math.PI) * (11 + (sp % 2) * 7));
        R(ctx, spx, spy, 1, 1, spp < 0.5 ? '#fffbe0' : '#ff9e1b');
        if (sp % 2 === 0) fP(ctx, spp < 0.5 ? '#ffd166' : '#ff7a1a', spx + 1, spy + 1);
      }
      /* rising pixel steam wisps: thicker and greyer as the pan heats to burnt */
      var stL = stageOf(Q.pan.t), boil = stL >= 3 ? 10 : stL === 2 ? 9 : stL === 1 ? 7 : 5;
      for (var sw2 = 0; sw2 < 7; sw2++) {
        var wph = (t * (0.34 + stL * 0.06) + sw2 / 7) % 1;
        var wxL = Math.round(388 + Math.sin(t * 1.7 + sw2 * 1.9) * (6 + wph * 14) + (sw2 % 3 - 1) * 8), wyL = Math.round(208 - wph * 54);
        var wc = stL >= 3 ? (wph < 0.45 ? '#6a707a' : '#3a404a') : (wph < 0.35 ? '#f4f7ff' : wph < 0.7 ? '#c8dbe4' : '#8fa9b8');
        var wsz = wph < 0.3 ? 2 : wph < 0.65 ? 3 : 4;
        for (var vy = 0; vy < wsz; vy++) for (var vx = 0; vx < wsz; vx++) if (((vx + vy + sw2) & 1) === 0 || wph < 0.3) R(ctx, wxL + vx - (wsz >> 1), wyL + vy - (wsz >> 1), 1, 1, wc);
      }
      for (var em2 = 0; em2 < boil; em2++) {
        var eph = (t * (1.7 + em2 * 0.11) + em2 * 0.23) % 1;
        var emx = Math.round(359 + ((em2 * 13) % 64) + Math.sin(t * 4 + em2) * 3), emy = Math.round(224 - eph * 24);
        R(ctx, emx, emy, 1, 1, eph < 0.4 ? '#fffbe0' : eph < 0.75 ? '#ffd166' : '#ff7a1a');
      }
    }
    /* stage readout badge by the stove: flashes on stage change, blinks on GOLDEN/BURNT */
    var stNowL = Q.pan ? stageOf(Q.pan.t) : -1;
    if (Q.pan && (Q.pan.flash > 0 || stNowL >= 2)) {
      var stCueL = ['RAW', 'SEARED', 'GOLDEN - PULL!', 'BURNT!'][stNowL];
      var hotL = stNowL === 2 && Math.floor(t * 8) % 2 === 0;
      var gcolL = stNowL === 3 ? 'red' : hotL ? 'white' : 'gold';
      var gwL = Art.textWidth(stCueL, 1) + 20, gcx = 408, gcy = 78;
      /* wall space above the stove, clear of the flue/pipe seam, the lantern and the message ribbon */
      Art.panel(ctx, gcx - Math.round(gwL / 2), gcy, gwL, 20, 'hud');
      T(ctx, stCueL, gcx, gcy + 4, gcolL, 'center', 'dark');
      /* little brass pointer chevrons down toward the stove */
      for (var pc2 = 0; pc2 < 3; pc2++) fP(ctx, pc2 === 1 ? '#fff6d8' : '#c9a227', gcx - 1 + pc2, gcy + 22 + pc2);
    }
    /* stage thermometer */
    /* stage thermometer (widened so RAW SEAR GOLD BURN keep inner padding) */
    Art.panel(ctx, 250, 228, 138, 68, 'dark');
    var names = ['RAW', 'SEAR', 'GOLD', 'BURN'], cc = ['#e8b4a0', '#c28a4a', '#f9c74f', '#3a2c24'];
    var total = 7.6, sx = 256, sw2 = 126;
    for (var s2 = 0; s2 < 4; s2++) {
      var a0 = STAGE_AT[s2] / total, a1 = (s2 < 3 ? STAGE_AT[s2 + 1] : total) / total;
      var x0 = sx + Math.round(sw2 * a0), x1 = sx + Math.round(sw2 * a1);
      R(ctx, x0, 250, Math.max(2, x1 - x0 - 1), 10, cc[s2]);
      R(ctx, x0, 250, Math.max(2, x1 - x0 - 1), 2, s2 === 2 ? '#fffbe0' : cc[Math.min(3, s2 + 1)]);
      R(ctx, x0, 258, Math.max(2, x1 - x0 - 1), 2, fMix(cc[s2], '#0c0704', 0.35));
      for (var dth2 = x0 + 1; dth2 < x1 - 1; dth2 += 2) R(ctx, fMix(cc[s2], '#fff0c8', 0.25), dth2, 257, 3, 1);
      if (s2 === 2) {
        var gl2 = stNowL === 2 && Math.floor(t * 8) % 2 === 0;
        R(ctx, x0, 247, Math.max(2, x1 - x0 - 1), 1, gl2 ? '#fff6d8' : '#fff'); R(ctx, x0, 260, Math.max(2, x1 - x0 - 1), 1, gl2 ? '#fff6d8' : '#fff');
        if (gl2) { R(ctx, x0 - 1, 246, 1, 16, '#fff'); R(ctx, x1 - 1, 246, 1, 16, '#fff'); }
      }
      if (stNowL === s2 && s2 === 3) { R(ctx, x0, 247, Math.max(2, x1 - x0 - 1), 1, '#ff3a2a'); R(ctx, x0, 260, Math.max(2, x1 - x0 - 1), 1, '#ff3a2a'); }
      T(ctx, names[s2], Math.round((x0 + x1) / 2), 265, stNowL === s2 ? (s2 === 2 ? 'gold' : s2 === 3 ? 'white' : 'white') : (s2 === 2 ? 'gold' : 'grey'), 'center');
    }
    if (Q.pan) { var px = sx + Math.round(sw2 * Math.min(1, Q.pan.t / total)); R(ctx, px - 1, 243, 3, 19, '#fff'); }
    T(ctx, Q.pan ? '[A] PULL IT' : '[A] PLACE IT', 324, 235, 'teal', 'center');
    /* item picker */
    Art.panel(ctx, 88, 228, 158, 68, 'dark');
    var l = cooklist();
    T(ctx, 'RAW STORES (L/R)', 98, 233, 'teal', 'left');
    if (!l.length) T(ctx, 'NOTHING RAW TO COOK', 98, 258, 'grey', 'left');
    else {
      Q.sel = clamp(Q.sel, 0, l.length - 1);
      var e = l[Q.sel];
      if (e.kind === 'fish' && BY[e.id]) drawFish(ctx, 114, 262, BY[e.id], e.tr, false, t, 1);
      else ctx.drawImage(iconSprite(e), 102, 252);
      T(ctx, itemName(e).slice(0, 18), 98, 243, e.tr ? 'gold' : 'white', 'left');
      var pk = provKind(e);
      T(ctx, pk && Extras.PROV[pk] ? Extras.PROV[pk].name : '', 150, 254, 'green', 'left');
      T(ctx, (Q.sel + 1) + '/' + l.length, 150, 264, 'grey', 'left');
      btn(hot, ctx, 98, 272, 36, 22, '<', function () { GALLEY.nav('left'); });
      btn(hot, ctx, 138, 272, 36, 22, '>', function () { GALLEY.nav('right'); });
    }
    var pv2 = Extras.S().prov, pmk2 = pv2 && Extras.PROV[pv2.kind];
    Art.panel(ctx, 6, 6, 250, 30, 'dark');
    T(ctx, 'BELOW DECK  -  GALLEY', 14, 11, 'gold', 'left');
    T(ctx, pmk2 ? 'READY: ' + pmk2.name + (pv2.q < 1 ? ' (SEARED)' : '') : 'NO MEAL READY', 14, 23, pmk2 ? 'green' : 'grey', 'left');
    /* four service plates docked 2x2 at the bottom right (clear of the thermometer and the stove) */
    btn(hot, ctx, 388, 230, 44, 32, 'BAG', function () { Extras.openHub(1); });
    btn(hot, ctx, 434, 230, 44, 32, 'BACK', function () { Extras.close('deck'); });
    btn(hot, ctx, 388, 266, 44, 32, 'GROG', function () { Rituals.drink(); });
    btn(hot, ctx, 434, 266, 44, 32, 'PLAY', function () { Extras.open('play'); });
    if (Q.msgT > 0) {
      if (/BURN/.test(Q.msg || '')) {
        /* bright high-contrast burn warning: dark-red chip, hot top edge, pulsing white/gold text */
        var bwP = Math.min(330, Art.textWidth(Q.msg, 1) + 24), bxP = 240 - Math.round(bwP / 2), blW = Math.floor(t * 8) % 2;
        R(ctx, bxP - 2, 110, bwP + 4, 22, '#10141f');
        R(ctx, bxP, 112, bwP, 18, blW ? '#a3160f' : '#7a1410');
        R(ctx, bxP, 112, bwP, 2, blW ? '#ff8a5a' : '#ff5a3a'); R(ctx, bxP, 127, bwP, 1, '#3a0906');
        for (var bd = 0; bd < bwP; bd += 4) fP(ctx, blW ? '#ffd166' : '#fff1c9', bxP + bd + 1, 129);
        T(ctx, Q.msg, 240, 117, blW ? 'white' : 'gold', 'center', 'dark');
      } else { Art.panel(ctx, 80, 112, 320, 18, 'parch'); T(ctx, Q.msg, 240, 117, 'ink', 'center', null); }
    }
    hot.push({ x: 330, y: 160, w: 130, h: 70, fn: function () { GALLEY.A(); } });
    if (ox) { ctx.restore(); for (var hi = h0; hi < hot.length; hi++) hot[hi].x += ox; }
  };

  bind();
  Extras.register('galley', GALLEY);
  window.Fishing = {
    SPECIES: SPECIES, BY: BY, drawFish: drawFish, bake: bake, roll: roll, context: context, itemName: itemName, REGION_NAME: REGION_NAME,
    dbg: function () { return { F: F, Q: Q }; },
    sellEntries: sellEntries, nearSeapost: nearSeapost, drawBag: drawBag, drawDex: drawDex, sizeFor: sizeFor, valueFor: valueFor, provKind: provKind
  };
  /* the hub looks the drawers up under 'fish' */
  Extras.register('fish', (function () { FISH.drawBag = drawBag; FISH.drawDex = drawDex; window.FishFx = { pose: trophyPose, rod: bentRod, ring: ring, darters: darters, drawFish: drawFish }; return FISH; })());
})();
