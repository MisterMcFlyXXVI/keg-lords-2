/* Keg Lords — island calibration audit.
 *
 *   node tools/audit-islands.js            report only
 *   node tools/audit-islands.js --fix      move floating pins to land, fill
 *                                          missing secrets and de-duplicate
 *                                          hotspot labels and journal entries
 *
 * A pin anchors at (x,y); its art rises above that point. A pin is valid when
 * the anchor sits on opaque land or pier pixels (alpha >= 180 in a 9x9 patch).
 * Secrets are surface cues, so they need the same footing.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var sharp = require('sharp');

var MAPS = path.join(__dirname, '..', 'maps');
var FIX = process.argv.indexOf('--fix') >= 0;

/* Slug prefix -> worldMap.json region, used for --fix journal fallback lines. */
var REGION = {
  a16: 'frost', a22: 'frost', b11: 'shore', b13: 'shore', b19: 'frost', b24: 'frost', b7: 'shore',
  b9: 'shore', c11: 'shore', c18: 'frost', c21: 'frost', c4: 'shore', c6: 'shore', d10: 'shore',
  d12: 'shore', d25: 'frost', d5: 'shore', d8: 'shore', e14: 'shore', e17: 'ancient', e20: 'frost',
  e23: 'frost', f17: 'ancient', f18: 'ancient', f19: 'ancient', f3: 'shore', f7: 'shore', g10: 'shore',
  g16: 'ancient', g3: 'shore', g5: 'shore', g8: 'shore', h10: 'shore', h11: 'shore', h12: 'shore',
  h17: 'ancient', h19: 'ancient', h6: 'shore', h9: 'shore', i12: 'sea', i14: 'ancient', i16: 'ancient',
  i20: 'ancient', i4: 'shore', i8: 'shore', j14: 'ancient', j18: 'shore', j6: 'shore', k11: 'sea',
  k16: 'ancient', k20: 'ancient', k21: 'ancient', k4: 'wilds', l14: 'ancient', l15: 'ancient', l17: 'ancient',
  l20: 'ancient', l6: 'wilds', m10: 'wilds', m16: 'ancient', m18: 'ancient', m4: 'wilds', m8: 'wilds',
  n19: 'ancient', n6: 'wilds', o11: 'wilds', o15: 'ancient', o17: 'ancient', o3: 'wilds', o4: 'wilds',
  o9: 'wilds', p13: 'wilds', p14: 'wilds', p19: 'ancient', p5: 'wilds', p7: 'wilds', p9: 'wilds',
  q11: 'wilds', q17: 'ancient', q3: 'wilds', q6: 'wilds', r10: 'wilds', r12: 'wilds', r5: 'wilds',
  r8: 'wilds', s11: 'wilds', s6: 'wilds', s9: 'wilds', u14: 'roar', u16: 'roar', u20: 'roar',
  u21: 'roar', v12: 'roar', v17: 'roar', v19: 'roar', v23: 'roar', w14: 'roar', w21: 'roar',
  x18: 'roar', x19: 'roar', y12: 'roar', y13: 'roar', y16: 'roar', y20: 'roar', z11: 'roar',
  z18: 'roar', seapost: 'shore'
};
var REGION_LINE = {
  shore: 'THE SHORES OF PLENTY KEEP THEIR SMALL SECRETS CLOSE.',
  ancient: 'THE ANCIENT ISLES REMEMBER EVERY CAPTAIN WHO PASSED.',
  wilds: 'THE WILDS GROW OVER WHAT THE OLD CREWS LEFT BEHIND.',
  roar: "THE DEVIL'S ROAR BURNS AWAY EVERY TRACE BUT GOLD.",
  frost: 'THE FROZEN FRONTIER HOLDS ITS SECRETS UNDER ICE.',
  sea: 'THE SEA DOG WATERS HAVE SEEN A THOUSAND CREWS COME AND GO.'
};

/* Four hand-written journal voices per cue, keyed by island name. */
var LORE = {
  glint: [
    { n: 'SILVER IN THE ROCKS', t: 'A SAILOR\'S SILVER BUTTON IS WEDGED IN THE ROCK ON {ISLE}. THE ENGRAVING READS "HOLD FAST".' },
    { n: 'THE CARPENTER\'S TOKEN', t: 'A BRASS CARPENTER\'S TOKEN CATCHES THE LIGHT ON {ISLE}. ONE SIDE BEARS A HAMMER, THE OTHER A PRAYER.' },
    { n: 'LOST SPYGLASS LENS', t: 'A CHIPPED SPYGLASS LENS GLINTS IN THE SAND ON {ISLE}. THE BRASS RIM IS STILL WARM FROM THE SUN.' },
    { n: 'GOLD TOOTH IN THE GRIT', t: 'A GOLD TOOTH SITS IN A CRACK ON {ISLE}. THE OWNER LEFT IN A HURRY, AND WITHOUT HIS SMILE.' }
  ],
  bottle: [
    { n: 'BOTTLE IN THE SURF', t: 'A BARNACLED BOTTLE ROLLS IN THE FOAM OF {ISLE}. A DRY NOTE INSIDE NAMES A REEF AND A PRAYER.' },
    { n: 'THE GREEN GLASS NOTE', t: 'GREEN GLASS WINKS UNDER THE SURF OF {ISLE}. THE CORK IS WAXED, AND THE NOTE INSIDE IS STILL DRY.' },
    { n: 'MESSAGE FROM THE DEEP', t: 'A BOTTLE TUMBLES ASHORE ON {ISLE}. THE HANDWRITING IS SHAKY: "DO NOT TRUST THE CALM WATER".' },
    { n: 'THE KEEPER\'S BOTTLE', t: 'A LIGHTHOUSE KEEPER\'S BOTTLE LIES IN THE WRACK OF {ISLE}. IT STILL SMELLS OF LAMP OIL.' }
  ],
  rune: [
    { n: 'RUNE ON THE HEADLAND', t: 'A VIOLET RUNE FLICKERS ON THE HEADLAND OF {ISLE}. THE OLD KEEPERS MARKED EVERY SAFE LANDING.' },
    { n: 'THE MOON-CUT SIGIL', t: 'A RUNE IS CUT INTO THE ROCK OF {ISLE}, COLD TO THE TOUCH. IT GLOWS ONLY WHEN THE MOON IS UP.' },
    { n: 'STORM-WARD MARK', t: 'A STORM-WARD RUNE STANDS ON {ISLE}. SALT HAS EATEN THE EDGES, BUT THE CENTRE STILL BURNS VIOLET.' },
    { n: 'THE FIRST LANDING MARK', t: 'THE FIRST LANDING MARK OF {ISLE} IS CARVED BELOW THE TIDE LINE. SOMEONE KEPT IT CLEAN FOR YEARS.' }
  ],
  crab: [
    { n: 'TRICORN CRAB', t: 'A TINY CRAB WEARS A SCRAP OF OLD TRICORN LEATHER ON {ISLE}. IT REFUSES TO GIVE IT BACK.' },
    { n: 'THE WRECKER CRAB', t: 'A RED CRAB GUARDS A PILE OF SEA GLASS ON {ISLE}. IT ACCEPTS A BOW, AND NOTHING ELSE, AS TRIBUTE.' },
    { n: 'CRAB OF THE OLD PIER', t: 'A CRAB HAS MADE A HOME UNDER THE OLD PIER OF {ISLE}. ITS SHELL IS PATCHED WITH A COIN.' },
    { n: 'THE CAPTAIN\'S CRAB', t: 'A CRAB CARRIES A TINY BRASS EYEPATCH ON {ISLE}. IT SIDLES AWAY LIKE IT OWES YOU MONEY.' }
  ]
};

function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function cleanName(j) {
  return String(j.name || j.slug).replace(/\s*\([A-Z]-\d+\)\s*$/, '').replace(/\s+OUTPOST$/, '').replace(/\s+SEAPOST$/, '').replace(/^THE\s+/, '').trim();
}
function regionOf(slug) {
  var m = /^([a-z]\d+)/.exec(slug);
  return REGION[m ? m[1] : ''] || 'shore';
}
function shade(v, a, b) { return Math.max(a, Math.min(b, v)); }

function snapshot(j, width, height, data) {
  var W = width, H = height;
  function alpha(x, y) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return 0;
    return data[(y * W + x) * 4 + 3];
  }
  function solid(x, y) {
    var n = 0, t = 0;
    for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { t++; if (alpha(x + dx, y + dy) >= 180) n++; }
    return n / t;
  }
  return { alpha: alpha, solid: solid, W: W, H: H };
}

function occupied(j, skip) {
  var list = [];
  (j.hotspots || []).forEach(function (h) { if (h !== skip) list.push({ x: h.x, y: h.y }); });
  (j.secrets || []).forEach(function (s) { if (s !== skip) list.push({ x: s.x, y: s.y }); });
  return list;
}

function snap(pic, x, y, avoid, near) {
  var best = null, bestD = 1e9;
  function consider(cx, cy) {
    if (cx < 8 || cy < 8 || cx > pic.W - 8 || cy > pic.H - 8) return;
    if (pic.solid(cx, cy) < 0.86) return;
    if (pic.alpha(cx, cy + 2) < 200) return;
    for (var i = 0; i < avoid.length; i++) {
      var a = avoid[i];
      if (Math.hypot(a.x - cx, a.y - cy) < 34) return;
    }
    var d = Math.hypot(cx - x, cy - y) + Math.hypot(cx - near.x, cy - near.y) * 0.15;
    if (d < bestD) { bestD = d; best = { x: Math.round(cx), y: Math.round(cy) }; }
  }
  for (var r = 0; r <= 260; r += 4) {
    if (r === 0) { consider(x, y); continue; }
    var steps = Math.max(12, Math.round(r * 0.5));
    for (var i = 0; i < steps; i++) {
      var ang = i / steps * Math.PI * 2;
      consider(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
    }
    if (best && r > 40) break;
  }
  return best;
}

(async function () {
  var dirs = fs.readdirSync(MAPS).filter(function (d) {
    return fs.existsSync(path.join(MAPS, d, 'island.json'));
  }).sort();
  var docs = {}, pics = {}, allNames = {}, allTexts = {}, allHotNames = {}, allBlurbs = {};

  for (var di = 0; di < dirs.length; di++) {
    var slug = dirs[di];
    var file = path.join(MAPS, slug, 'island.json');
    var j = JSON.parse(fs.readFileSync(file, 'utf8'));
    docs[slug] = { file: file, j: j };
    var art = path.join(MAPS, slug, j.art || 'ground.png');
    var buf = await sharp(art).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    pics[slug] = snapshot(j, buf.info.width, buf.info.height, buf.data);
    (j.secrets || []).forEach(function (s) {
      allNames[s.name] = (allNames[s.name] || 0) + 1;
      allTexts[s.text] = (allTexts[s.text] || 0) + 1;
    });
    (j.hotspots || []).forEach(function (h) {
      allHotNames[h.name] = (allHotNames[h.name] || 0) + 1;
      allBlurbs[h.blurb] = (allBlurbs[h.blurb] || 0) + 1;
    });
  }

  var report = { maps: dirs.length, pins: 0, moved: [], secretsAdded: [], relabelled: [], errors: [] };
  for (var d2 = 0; d2 < dirs.length; d2++) {
    var slug2 = dirs[d2], doc = docs[slug2], j2 = doc.j, pic = pics[slug2];
    var region = regionOf(slug2), isle = cleanName(j2), seed = hash(slug2);
    var changed = false;

    /* 1. every hotspot and secret must stand on land or a pier */
    var list = [];
    (j2.hotspots || []).forEach(function (h) { list.push({ kind: 'hot', o: h }); });
    (j2.secrets || []).forEach(function (s) { list.push({ kind: 'sec', o: s }); });
    report.pins += list.length;
    list.forEach(function (e, idx) {
      var o = e.o, ok = pic.solid(o.x, o.y) >= 0.8 && pic.alpha(o.x, o.y + 2) >= 200;
      if (ok) return;
      var near = (j2.spawn && j2.spawn.x != null) ? j2.spawn : { x: pic.W / 2, y: pic.H / 2 };
      var spot = snap(pic, o.x, o.y, occupied(j2, o), near);
      if (!spot) { report.errors.push(slug2 + ' ' + e.kind + ':' + o.id + ' has no land nearby'); return; }
      report.moved.push({ map: slug2, kind: e.kind, id: o.id, from: [o.x, o.y], to: [spot.x, spot.y] });
      if (FIX) { o.x = spot.x; o.y = spot.y; changed = true; }
    });

    /* 2. at least three journal secrets per chart, at most four */
    if ((j2.secrets || []).length < 3 && FIX) {
      var used = {};
      (j2.secrets || []).forEach(function (s) { used[s.cue] = 1; });
      var cue = !used.crab ? 'crab' : !used.rune ? 'rune' : !used.glint ? 'glint' : 'bottle';
      var anchor = (j2.ambience && j2.ambience[0]) || (j2.hotspots && j2.hotspots[0]) || { x: pic.W / 2, y: pic.H / 2 };
      var avoid = occupied(j2, null);
      var spot2 = null;
      for (var tries = 0; tries < 40 && !spot2; tries++) {
        var ang = (seed % 360 + tries * 61) * Math.PI / 180;
        var dist = 60 + (tries % 7) * 26;
        spot2 = snap(pic, anchor.x + Math.cos(ang) * dist, anchor.y + Math.sin(ang) * dist, avoid, anchor);
      }
      if (spot2) {
        var lore = LORE[cue][seed % 4];
        var sec = {
          id: cue + '-' + (j2.secrets.length + 1),
          cue: cue,
          name: lore.n + ' OF ' + isle,
          x: spot2.x, y: spot2.y,
          reward: cue === 'crab' ? 60 : cue === 'rune' ? 70 : 40,
          text: lore.t.replace(/\{ISLE\}/g, isle)
        };
        j2.secrets.push(sec);
        report.secretsAdded.push({ map: slug2, id: sec.id, name: sec.name, at: [sec.x, sec.y] });
        changed = true;
      }
    }
    if (j2.secrets.length > 4) j2.secrets.length = 4;

    /* 3. unique journal names and entries (keep the crafted one-offs) */
    (j2.secrets || []).forEach(function (s) {
      var dupName = (allNames[s.name] || 0) > 1, dupText = (allTexts[s.text] || 0) > 1;
      if (!dupName && !dupText) return;
      var pool = LORE[s.cue] || LORE.glint;
      var pick = pool[(seed + hash(s.id)) % pool.length];
      var old = s.name + ' / ' + s.text;
      s.name = pick.n + ' OF ' + isle;
      s.text = pick.t.replace(/\{ISLE\}/g, isle);
      report.relabelled.push({ map: slug2, id: s.id, name: s.name });
      changed = true;
    });

    /* 4. a distinct hotspot name and line for every chart */
    (j2.hotspots || []).forEach(function (h) {
      var dup = (allHotNames[h.name] || 0) > 1;
      if (dup) {
        var tag = h.id === 'vault' ? 'STRONGROOM' : h.id === 'raid' ? 'GARRISON' : h.id === 'cache' ? 'HIDDEN CACHE'
          : h.id === 'riddle' ? 'RIDDLE STONE' : h.id === 'captain' ? 'SKELETON CAPTAIN' : h.id === 'mooring' ? 'MOORING'
            : h.id.toUpperCase();
        h.name = (isle + ' ' + tag).slice(0, 34);
        changed = true;
      }
      if ((allBlurbs[h.blurb] || 0) > 1 || !h.blurb) {
        h.blurb = (isle + ': ' + (h.blurb || 'THE ISLAND KEEPS ITS OWN COUNSEL.')).slice(0, 96);
        changed = true;
      }
      if ((h.lines || []).every(function (l) { return (allTexts[l] || 0) > 1; })) {
        h.lines = [isle + ' HAS SEEN WORSE CREWS THAN YOURS.', REGION_LINE[region]];
        changed = true;
      }
    });

    if (FIX && changed) fs.writeFileSync(doc.file, JSON.stringify(j2, null, 2) + '\n');
  }


  /* 5. raster coverage audit: every World island must render from a committed ground.png
        and no legacy procedural island generator may remain in the bundle. */
  var vm = require('vm');
  var ROOT = path.join(__dirname, '..');
  function stubCanvas() {
    return { width: 0, height: 0, getContext: function () { return {
      imageSmoothingEnabled: false, fillStyle: '', fillRect: function () {},
      createImageData: function (w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
      putImageData: function () {}
    }; } };
  }
  var sb = { document: { createElement: function () { return stubCanvas(); } }, console: console, Buffer: Buffer,
    Image: function () { this.src = ''; } };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'raster-islands.js'), 'utf8'), sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'world.js'), 'utf8'), sb);
  sb.World.init();
  var Wd = sb.World;
  var rast = sb.RASTER_ISLANDS || {};
  var rasterErrors = [];
  var worldIds = {};
  Wd.islands.forEach(function (is) { worldIds[is.id] = is; });
  var nonTemplateMaps = dirs.filter(function (d) { return !/template/.test(d); });
  /* every committed map (non-template) must exist on the World chart */
  nonTemplateMaps.forEach(function (d) {
    var j = docs[d].j;
    if (!worldIds[j.saveId]) rasterErrors.push('map ' + d + ' (' + j.saveId + ') missing from World chart');
    if (!rast[j.saveId] || rast[j.saveId].slug !== d) rasterErrors.push('map ' + d + ' missing from raster manifest');
  });
  /* every World island must resolve to its committed ground.png */
  var missingArt = 0, picky = 0, moorBad = 0;
  Wd.islands.forEach(function (is) {
    var r = rast[is.id];
    if (!r) { missingArt++; rasterErrors.push('world island ' + is.id + ' has no raster manifest entry'); return; }
    var artPath = path.join(ROOT, r.art);
    if (!fs.existsSync(artPath)) { missingArt++; rasterErrors.push('world island ' + is.id + ' missing art ' + r.art); }
    if (is.proc || is.procedural || /fallback/i.test(String(is.art || ''))) { picky++; rasterErrors.push('island ' + is.id + ' has procedural marker'); }
    if (!is.artUrl || !/\.png$/.test(is.artUrl)) { missingArt++; rasterErrors.push('island ' + is.id + ' has no png artUrl'); }
    /* mooring: open water, hull-clear, survey trigger in range, islandAt resolves */
    var t = Wd.at(is.sx, is.sy);
    var shipBlocked = Wd.blocked(is.sx, is.sy, true);
    var nearLand = Wd.nearestLand(is.sx, is.sy, 150);
    var atIsle = Wd.islandAt(is.sx, is.sy);
    var clear = true;
    for (var a = 0; a < 16; a++) {
      var ang = a / 16 * Math.PI * 2;
      if (Wd.at(is.sx + Math.cos(ang) * 30, is.sy + Math.sin(ang) * 30) === Wd.T.SAND) { clear = false; break; }
    }
    if ((t !== Wd.T.DEEP && t !== Wd.T.SHALLOW) || shipBlocked || !nearLand || !atIsle || atIsle.id !== is.id || !clear) {
      moorBad++;
      rasterErrors.push('mooring misaligned ' + is.id + ' tile=' + t + ' blocked=' + shipBlocked + ' nearLand=' + !!nearLand + ' at=' + (atIsle && atIsle.id) + ' clear=' + clear);
    }
  });
  /* Golden Sands SW harbor pier calibration check */
  var mer = worldIds.merrick;
  if (mer) {
    var mArtX = Math.round(mer.sx - (mer.cx - mer.w / 2));
    var mArtY = Math.round(mer.sy - (mer.cy - mer.h / 2));
    var nl = Wd.nearestLand(mer.sx, mer.sy, 150);
    if (!nl) rasterErrors.push('merrick mooring has no painted pier/land within survey range');
    console.log('D-10 SW HARBOR  moor art=(' + mArtX + ',' + mArtY + ')  nearest painted land=' +
      (nl ? Math.round(Math.hypot(nl.x - mer.sx, nl.y - mer.sy)) + 'px' : 'none') + '  survey=' + (nl ? 'YES' : 'NO'));
  }
  /* legacy procedural island generators / fallbacks must be gone */
  var forbidden = [
    ['js/island-compiler.js', null],
    ['index.html', /island-compiler\.js/],
    ['sw.js', /island-compiler\.js/],
    ['js/world.js', /evalIslandTile|genIsland\(|paintIsland\(|layoutSanctuaryV2|IslandCompiler|coastBand/],
    ['js/game.js', /drawTilesHi|drawTilesLod|drawTilesLegacy|IslandCompiler|World\.coastBand|drawLandTile|drawDockEdge/],
    ['js/art.js', /mkSand\(|mkGrass\(|mkCliff\(|mkLimestone\(|mkDock\(|buildFoam\(|buildShore\(|buildFringe\(|mkHiShallow\(/],
    ['js/art.js', /buildLandmarks\(|sanct_arch|gold_palm|gal_hull|gal_tavern|kl_spire/],
    ['js/px.js', /bakeIsle|B\.isle|function\s+landmarks\b|landmarks\s*\(|drawFarSloop/],
    ['js/battle.js', /Px\.landmarks/],
    ['js/extras.js', /drawSandbar|inIsland|UNCHARTED SANDBAR|id:\s*'sandbar'/],
    ['js/island-diorama.js', /enterFallback|D\.proc\b/],
    ['js/ambient.js', /AM\.foam\.push|foamKey/]
  ];
  var fallbacks = 0;
  forbidden.forEach(function (f) {
    var p = path.join(ROOT, f[0]);
    if (f[1] === null) {
      if (fs.existsSync(p)) { fallbacks++; rasterErrors.push('legacy file still present: ' + f[0]); }
      return;
    }
    if (!fs.existsSync(p)) { fallbacks++; rasterErrors.push('missing file: ' + f[0]); return; }
    var src = fs.readFileSync(p, 'utf8');
    if (f[1].test(src)) { fallbacks++; rasterErrors.push('legacy procedural pattern in ' + f[0] + ': ' + f[1]); }
  });
  var idxHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  if (idxHtml.indexOf('js/raster-islands.js') < 0 || idxHtml.indexOf('js/raster-islands.js') > idxHtml.indexOf('js/world.js')) {
    fallbacks++; rasterErrors.push('index.html must load js/raster-islands.js before js/world.js');
  }
  var swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  if (swSrc.indexOf("'js/raster-islands.js'") < 0) { fallbacks++; rasterErrors.push('sw.js ASSETS missing js/raster-islands.js'); }
  var swVer = /keg-lords-v(\d+)/.exec(swSrc);
  if (!swVer || parseInt(swVer[1], 10) <= 150) { fallbacks++; rasterErrors.push('sw.js cache version not bumped past v150'); }
  var covered = Wd.islands.length - missingArt;
  console.log('RASTER COVERAGE ' + covered + '/' + Wd.islands.length + ' (' + Math.round(covered / Math.max(1, Wd.islands.length) * 100) + '%)  MAPS ' + nonTemplateMaps.length);
  console.log('MOORING ALIGNED ' + (Wd.islands.length - moorBad) + '/' + Wd.islands.length);
  console.log('PROCEDURAL FALLBACKS ' + (fallbacks + picky));
  if (rasterErrors.length) {
    report.errors = report.errors.concat(rasterErrors);
    report.errors.forEach(function (e) { if (rasterErrors.indexOf(e) >= 0) console.log('  raster: ' + e); });
  }

  console.log('MAPS ' + report.maps + '  PINS ' + report.pins);
  console.log('FLOATING ' + report.moved.length);
  report.moved.forEach(function (m) { console.log('  move ' + m.kind + ' ' + m.map + '/' + m.id + '  ' + m.from.join(',') + ' -> ' + m.to.join(',')); });
  console.log('SECRETS ADDED ' + report.secretsAdded.length);
  report.secretsAdded.forEach(function (s) { console.log('  add ' + s.map + '/' + s.id + '  ' + s.name); });
  console.log('JOURNAL ENTRIES UNIQUED ' + report.relabelled.length);
  report.relabelled.slice(0, 12).forEach(function (s) { console.log('  lore ' + s.map + '/' + s.id + '  ' + s.name); });
  if (report.errors.length) {
    console.log('ERRORS');
    report.errors.forEach(function (e) { console.log('  ' + e); });
    process.exitCode = 1;
  }
  console.log(FIX ? 'FIXED' : 'REPORT ONLY (run with --fix)');
})();
