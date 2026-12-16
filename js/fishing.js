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
    var personal = Math.round(total * 0.6), hoard = total - personal;
    Crew.addPersonal(personal); Crew.addHoard(hoard);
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
  var FISH = { overWorld: false };
  FISH.open = function () {
    bind();
    F = { phase: 'ready', t: 0, meter: 0, meterT: 0, bx: 300, by: 190, bite: 0, wait: 0, ctx: context(), fish: null, tension: 0.35, prog: 0, pull: 1, pullT: 1, pullDur: 1, hard: false, snap: 0, slack: 0, grace: 0, fightT: 0, res: null, ring: 0, shadow: null };
  };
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

  function drawRail(ctx, t) {
    R(ctx, 0, 258, 170, 62, '#1b110c'); R(ctx, 0, 260, 168, 60, '#8b5a2b'); R(ctx, 0, 260, 168, 3, '#a9743f');
    for (var i = 8; i < 168; i += 20) R(ctx, i, 264, 1, 56, '#6b3f1d');
    R(ctx, 0, 244, 170, 5, '#1b110c'); R(ctx, 0, 245, 168, 3, '#a9743f');
    for (var p = 6; p < 168; p += 30) { R(ctx, p, 246, 5, 16, '#1b110c'); R(ctx, p + 1, 247, 3, 14, '#8b5a2b'); }
  }
  FISH.draw = function (ctx, g, hot) {
    if (!F) return;
    var t = Extras.util.M.t, c = F.ctx;
    var skyN = c.storm ? ['#1a2230', '#232e40', '#2e3c52', '#3d4f68'] : Extras.util.liveSkyCols();
    bands(ctx, 0, 150, skyN);
    bands(ctx, 150, H, c.storm ? ['#17283a', '#132131', '#0f1a28', '#0b131e'] : Extras.util.seaCols());
    R(ctx, 0, 150, W, 1, c.storm ? '#0b131e' : '#caf0f8');
    for (var i = 0; i < 6; i++) Extras.util.waveRow(ctx, t, 162 + i * 22, c.storm ? '#3d5a78' : '#7fd8ee', 6 + i * 3);
    darters(ctx, t, c);
    if (c.night) { for (var s = 0; s < 18; s++) R(ctx, (s * 67) % 470 + 4, (s * 29) % 90 + 8, 1, 1, (s + Math.floor(t * 2)) % 3 ? '#fdf6e3' : '#90e0ef'); disc(ctx, 410, 40, 12, '#fdf6e3'); disc(ctx, 415, 36, 10, '#13203a'); }
    else disc(ctx, 410, 44, 14, '#fff3b0');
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
    if (F.phase !== 'ready') {
      R(ctx, bx - 2, by - 3, 5, 4, '#fdf6e3'); R(ctx, bx - 2, by - 3, 5, 2, '#c1121f'); R(ctx, bx - 1, by + 1, 3, 1, '#1b110c');
      if (F.phase === 'wait' || F.phase === 'ready') for (var rg = 0; rg < 3; rg++) { var rr = ((F.ring || t) / 1.2 + rg / 3) % 1; ring(ctx, bx, by + 3, 3 + rr * 16, 1 + rr * 5, rr < 0.5 ? '#eafcff' : '#9fd8e6', rr < 0.7 ? 8 : 4); }
      if (F.phase === 'fight') for (var rf = 0; rf < 4; rf++) { var rq = (t * 1.6 + rf / 4) % 1; ring(ctx, bx, by + 3, 4 + rq * 22, 1 + rq * 7, '#eafcff', rq < 0.6 ? 10 : 5); }
      if (F.phase === 'bite') { var jj = Math.floor(t * 12) % 2; R(ctx, bx - 8, by + 2, 16, 2, '#caf0f8'); R(ctx, bx - 5, by - 4 - jj * 3, 2, 2, '#caf0f8'); R(ctx, bx + 4, by - 3 + jj * 2, 2, 2, '#caf0f8'); }
    }
    if (F.shadow && (F.phase === 'wait')) { ctx.globalAlpha = 0.5; R(ctx, F.shadow.x - 8, F.shadow.y, 16, 5, '#0a1b2e'); R(ctx, F.shadow.x + 8, F.shadow.y + 1, 4, 3, '#0a1b2e'); ctx.globalAlpha = 1; }
    if (F.phase === 'fight' && F.fish) {
      var fp = F.fish, fx = bx + 10, fy = by + 22 + Math.sin(t * 6) * 3;
      ctx.globalAlpha = 0.9; drawFish(ctx, fx, fy, fp.sp, fp.tr, F.pull < 0, t); ctx.globalAlpha = 1;
    }
    /* HUD */
    Art.panel(ctx, 6, 6, 190, 28, 'dark');
    T(ctx, 'RAIL FISHING', 14, 11, 'gold');
    T(ctx, REGION_NAME[F.ctx.region] || 'OPEN SEA', 14, 22, 'teal');
    Art.panel(ctx, 380, 40, 94, 28, 'dark');
    T(ctx, F.ctx.storm ? 'STORM' : F.ctx.night ? 'NIGHT' : 'DAYTIME', 468, 45, F.ctx.storm ? 'red' : 'white', 'right');
    T(ctx, 'BAG ' + Extras.S().bag.length + '/48', 468, 56, 'grey', 'right');
    var msg = { ready: '[A] CAST THE LINE', cast: '', wait: 'WAITING FOR A BITE...', bite: '[A] NOW! HOOK IT!', fight: 'HOLD [A] REEL + HOLD L/R AGAINST IT' }[F.phase];
    if (F.phase === 'fight') {
      var hh = Extras.util.held();
      if (F.grace > 0) msg = 'HOOKED! GET READY...';
      else {
        var counterNow = (F.pull > 0 && hh.left) || (F.pull < 0 && hh.right);
        msg = (F.hard ? 'HARD PULL! ' : '') + (F.pull > 0 ? 'HOLD LEFT' : 'HOLD RIGHT') + (counterNow ? ' - GOOD' : ' AGAINST IT') + ' + REEL';
      }
    }
    if (msg) { Art.panel(ctx, 108, 288, 264, 18, 'parch'); T(ctx, msg, 240, 293, F.phase === 'bite' || (F.phase === 'fight' && F.grace <= 0 && F.hard) ? 'red' : 'ink', 'center', null); }
    if (F.phase === 'ready') {
      Art.panel(ctx, 170, 262, 140, 18, 'dark');
      R(ctx, 176, 268, 128, 6, '#0c141c'); R(ctx, 176 + Math.round(F.meter * 126) - 2, 266, 4, 10, '#f9c74f');
      T(ctx, 'CAST POWER', 240, 252, 'grey', 'center');
    }
    if (F.phase === 'fight') {
      Art.panel(ctx, 180, 38, 120, 42, 'dark');
      T(ctx, 'LINE', 186, 43, 'white', 'left'); R(ctx, 214, 43, 78, 7, '#0c141c');
      R(ctx, 215, 44, Math.max(1, Math.round(76 * F.tension)), 5, F.tension > 0.82 ? '#c1121f' : F.tension < 0.15 ? '#adb5bd' : '#52b788');
      T(ctx, 'FISH', 186, 58, 'white', 'left'); R(ctx, 214, 58, 78, 7, '#0c141c'); R(ctx, 215, 59, Math.max(1, Math.round(76 * F.prog)), 5, '#f9c74f');
      T(ctx, F.ctx.region ? 'HOOKED' : 'RARITY ' + F.fish.sp.rar, 186, 69, 'grey', 'left');
      if (F.grace > 0) R(ctx, 216, 70, Math.round(74 * (F.grace / 1.15)), 2, '#90e0ef');
      /* big directional pull arrow + clear one-line counter instruction */
      var ax = F.pull > 0 ? 340 : 140, dir = F.pull > 0 ? 1 : -1;
      for (var a = 0; a < 4; a++) {
        var ah = 14 - a * 2;
        R(ctx, ax + dir * a * 4, 108 - Math.round(ah / 2), 3, ah, a === 0 ? '#f9c74f' : '#c1121f');
      }
      R(ctx, ax + dir * 18, 106, 14, 4, F.hard ? '#c1121f' : '#f9c74f');
      Art.panel(ctx, 114, 126, 252, 18, 'dark');
      var pTxt = F.grace > 0 ? 'SETTLING... HOLD [A] TO REEL' : (F.hard ? 'HARD PULL RIGHT' : (F.pull > 0 ? 'PULLS RIGHT' : 'PULLS LEFT'));
      if (F.grace <= 0) pTxt += F.pull > 0 ? ' - HOLD LEFT' : ' - HOLD RIGHT';
      T(ctx, pTxt, 240, 132, F.grace > 0 ? 'teal' : F.hard ? 'red' : 'gold', 'center');
      Art.panel(ctx, 114, 148, 252, 16, 'parch');
      T(ctx, 'HOLD [A] TO REEL - WATCH LINE AND FISH', 240, 153, 'ink', 'center', null);
    }
    if (F.phase === 'result' && F.res) {
      var r = F.res, f = r.fish;
      Art.panel(ctx, 100, 70, 280, 150, 'parch');
      T(ctx, f.tr ? 'TROPHY CATCH!' : 'YOU LANDED A', 240, 80, f.tr ? 'ink' : 'brown', 'center', null);
      drawFish(ctx, 262, 128, f.sp, f.tr, false, t, 2);
      trophyPose(ctx, 110, 128, f, t);
      T(ctx, f.sp.name + (f.tr ? ' *' : ''), 240, 166, 'ink', 'center', null);
      T(ctx, f.size + ' CM    WORTH ' + r.val + 'g' + (r.isNew ? '    NEW!' : ''), 240, 178, 'brown', 'center', null);
      T(ctx, r.stored ? 'STOWED IN THE BAG. COOK IT BELOW DECK OR SELL AT A SEAPOST.' : 'THE HOLD IS FULL - THIS ONE WENT BACK.', 240, 192, 'ink', 'center', null);
      T(ctx, '[A] CAST AGAIN   [B] BACK', 240, 206, 'brown', 'center', null);
    }
    btn(hot, ctx, 6, 40, 50, 14, 'BACK', function () { Extras.close(); });
    if (F.phase === 'fight') { /* nothing extra */ }
  };

  /* ------------------------------------------------------------ galley (below deck) */
  var Q = null;
  var GALLEY = { overWorld: false };
  var STAGE_AT = [0, 2.0, 4.0, 5.6];    /* raw, seared, golden, burnt start times */
  function stageOf(t) { return t >= STAGE_AT[3] ? 3 : t >= STAGE_AT[2] ? 2 : t >= STAGE_AT[1] ? 1 : 0; }
  GALLEY.open = function () { bind(); Q = { sel: 0, pan: null, t: 0, msg: '', msgT: 0, scroll: 0, smoke: [] }; };
  function cooklist() { return Extras.S().bag.filter(function (e) { return cookable(e) && (e.cook | 0) === 0; }); }
  GALLEY.update = function (dt) {
    if (!Q) return;
    Q.t += dt; Q.msgT = Math.max(0, Q.msgT - dt);
    if (Q.pan) { Q.pan.t += dt; if (Math.random() < dt * 18) Q.smoke.push({ x: 392 + rnd(-14, 14), y: 214, a: 0 }); }
    Q.smoke.forEach(function (s) { s.y -= dt * 26; s.a += dt; }); Q.smoke = Q.smoke.filter(function (s) { return s.a < 1; });
    if (Q.pan && Q.pan.t > STAGE_AT[3] + 0.0 && !Q.pan.warned) { Q.pan.warned = true; sfx('error'); }
  };
  GALLEY.nav = function (d) { var n = cooklist().length; if (!n) return; if (d === 'left') Q.sel = (Q.sel + n - 1) % n; else if (d === 'right') Q.sel = (Q.sel + 1) % n; };
  function say(m) { Q.msg = m; Q.msgT = 2.4; }
  GALLEY.A = function () {
    if (!Q) return;
    if (!Q.pan) {
      var l = cooklist(); if (!l.length) { sfx('error'); say('NOTHING RAW. FISH, STEAK OR FRUIT.'); return; }
      Q.pan = { e: l[clamp(Q.sel, 0, l.length - 1)], t: 0 }; sfx('burn'); say('SIZZLE... PULL IN THE GOLD WINDOW');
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

  function drawFood(ctx, x, y, e, st, t) {
    var cols = [['#e8b4a0', '#f5d2c4'], ['#c28a4a', '#e0b06a'], ['#d4a017', '#f9c74f'], ['#1b110c', '#2a2a2a']][st];
    for (var j = -4; j <= 4; j++) { var half = Math.round(11 * Math.sqrt(1 - (j * j) / 20)); R(ctx, x - half, y + j, half * 2, 1, j < 0 ? cols[1] : cols[0]); }
    if (st === 1) for (var m = -8; m < 9; m += 4) R(ctx, x + m, y - 3, 1, 6, '#6b3f1d');
    if (st === 2 && Math.floor(t * 6) % 2) { R(ctx, x - 6, y - 5, 1, 1, '#fff'); R(ctx, x + 5, y - 3, 1, 1, '#fff'); }
    if (e.kind === 'fish' && st < 3) R(ctx, x + 6, y - 1, 2, 2, '#1b110c');
  }
  /* Portrait galley: full-height cabin scene, large skillet, clear doneness gauge,
     raw-store picker and thumb-sized action buttons above the touch controls. */
  function drawGalleyMobile(ctx, g, hot) {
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
  GALLEY.draw = function (ctx, g, hot) {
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
