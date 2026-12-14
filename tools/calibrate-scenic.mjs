#!/usr/bin/env node
/* Keg Lords — calibrate the scenic diorama JSONs.
 *
 *   node tools/calibrate-scenic.mjs
 *
 * Every point is a native ground.png pixel. The analyser finds the painted
 * land, the longest pier, the fort mass, sand clearings and coastal cues, then
 * writes 3-4 primary 16x16 hotspots and 2-4 subtle secrets per island.
 * The eight seaposts share one painting and one calibrated point set.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SCENIC, ANCIENT_ISLES, WILDS_ISLES, ROAR_ISLES, FROST_ISLES, PASS1_ISLES, OUTPOSTS, SEAPOSTS, TEMPLATE, ROAR_TEMPLATE } from '../scripts/lib/scenic-catalog.mjs';

const ROOT = process.cwd();
const MAPS = path.join(ROOT, 'maps');
const DEBUG = process.env.CALIB_DEBUG === '1';
/* CALIB_ONLY=ancient rewrites only the Ancient Isles batch; a full run rewrites
 * every scenic charter, so never use it to add a new region. */
const ONLY = process.env.CALIB_ONLY || 'all';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function analyse(rgba, w, h, secretMax) {
  const wantSecrets = secretMax || 3;
  const land = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) land[i] = rgba[i * 4 + 3] > 128 ? 1 : 0;
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
  let best = null;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !land[s]) continue;
    let sp = 0, size = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    const pix = [];
    stack[sp++] = s; seen[s] = 1;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0;
      size++; pix.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      const add = function (j) {
        if (j < 0 || j >= w * h || seen[j] || !land[j]) return;
        seen[j] = 1; stack[sp++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    if (!best || size > best.size) best = { size, pix, x0, x1, y0, y1 };
  }
  if (!best) throw new Error('no land found');

  /* distance from water, over land only */
  const dist = new Int32Array(w * h).fill(0x7fffffff);
  const dq = new Int32Array(w * h);
  let dh = 0, dt = 0;
  for (let i = 0; i < w * h; i++) if (!land[i]) { dist[i] = 0; dq[dt++] = i; }
  while (dh < dt) {
    const i = dq[dh++], d = dist[i] + 1, x = i % w, y = (i / w) | 0;
    const add = function (j) {
      if (j < 0 || j >= w * h || dist[j] <= d || !land[j]) return;
      dist[j] = d; dq[dt++] = j;
    };
    if (x > 0) add(i - 1);
    if (x < w - 1) add(i + 1);
    if (y > 0) add(i - w);
    if (y < h - 1) add(i + w);
  }

  const mainland = new Uint8Array(w * h);
  for (const i of best.pix) mainland[i] = 1;
  const wood = new Uint8Array(w * h), sand = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!land[i]) continue;
    const p = i * 4, r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    if (r > 60 && r < 215 && r > g + 12 && g > b + 6 && r - b > 30) wood[i] = 1;
    if (r > 198 && g > 178 && b > 118 && r >= g - 6 && g >= b && r - b > 24 && r - b < 110) sand[i] = 1;
  }

  /* wood components: piers and buildings */
  const wseen = new Uint8Array(w * h);
  const comps = [];
  for (let s = 0; s < w * h; s++) {
    if (wseen[s] || !wood[s]) continue;
    let sp = 0, size = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, minD = 1e9, touchMain = false;
    const pix = [];
    stack[sp++] = s; wseen[s] = 1;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0;
      size++; pix.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (dist[i] < minD) minD = dist[i];
      if (!touchMain) {
        if ((x > 0 && mainland[i - 1]) || (x < w - 1 && mainland[i + 1]) || (y > 0 && mainland[i - w]) || (y < h - 1 && mainland[i + w])) touchMain = true;
      }
      const add = function (j) {
        if (j < 0 || j >= w * h || wseen[j] || !wood[j]) return;
        wseen[j] = 1; stack[sp++] = j;
      };
      if (x > 0) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y > 0) add(i - w);
      if (y < h - 1) add(i + w);
    }
    if (size < 18) continue;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    comps.push({ size, pix, x0, x1, y0, y1, minD, touchMain, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, elong: Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) });
  }
  comps.sort(function (a, b) { return b.size - a.size; });

  const cx = (best.x0 + best.x1) / 2, cy = (best.y0 + best.y1) / 2;
  const bw = best.x1 - best.x0 + 1, bh = best.y1 - best.y0 + 1;

  function nearEndOf(comp) {
    let bestP = comp.pix[0], bd = 1e9;
    for (const i of comp.pix) {
      const x = i % w, y = (i / w) | 0;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bd) { bd = d; bestP = i; }
    }
    return { x: bestP % w, y: (bestP / w) | 0 };
  }
  function coreOf(comp) {
    let bestP = comp.pix[0], bd = -1;
    for (const i of comp.pix) {
      if (dist[i] > bd) { bd = dist[i]; bestP = i; }
    }
    return { x: bestP % w, y: (bestP / w) | 0 };
  }

  /* the landing pin sits on the south beach: a pier, a jetty or a bare
     landfall, always inside the painted island and never on a moored boat */
  const dockComp = null;
  let low = best.pix[0];
  for (const i of best.pix) if (((i / w) | 0) > ((low / w) | 0)) low = i;
  const dock = { x: low % w, y: Math.max(best.y0 + 4, ((low / w) | 0) - 8) };

  const buildings = comps.filter(function (c) { return c !== dockComp && c.minD > 3 && c.size > 60; });
  const topBuildings = buildings.filter(function (c) { return c.cy < best.y0 + bh * 0.52; });
  const fortComp = topBuildings[0] || buildings[0] || comps.filter(function (c) { return c !== dockComp; })[0] || null;
  let fort;
  if (fortComp) fort = coreOf(fortComp);
  else {
    let top = best.pix[0];
    for (const i of best.pix) if (((i / w) | 0) < ((top / w) | 0)) top = i;
    fort = { x: top % w, y: ((top / w) | 0) + 6 };
  }

  function bestSand(yLo, yHi) {
    let bestP = -1, bd = -1;
    for (const i of best.pix) {
      if (!sand[i]) continue;
      const y = (i / w) | 0;
      if (y < yLo || y > yHi) continue;
      if (dist[i] > bd) { bd = dist[i]; bestP = i; }
    }
    return bestP >= 0 ? { x: bestP % w, y: (bestP / w) | 0 } : null;
  }
  let dig = bestSand(best.y0 + bh * 0.35, best.y1) || bestSand(best.y0, best.y1);
  if (!dig) {
    let bestP = best.pix[0], bd = -1;
    for (const i of best.pix) {
      const y = (i / w) | 0;
      if (y < best.y0 + bh * 0.35) continue;
      if (dist[i] > bd) { bd = dist[i]; bestP = i; }
    }
    dig = { x: bestP % w, y: (bestP / w) | 0 };
  }

  function coastFar(from, yLo, yHi) {
    let bestP = -1, bd = -1;
    for (const i of best.pix) {
      const x = i % w, y = (i / w) | 0;
      if (y < yLo || y > yHi) continue;
      if (dist[i] < 8 || dist[i] > 34) continue;
      const d = Math.hypot(x - from.x, y - from.y);
      if (d > bd) { bd = d; bestP = i; }
    }
    return bestP >= 0 ? { x: bestP % w, y: (bestP / w) | 0 } : dig;
  }
  const riddle = coastFar(dock, best.y0 + bh * 0.35, best.y1);

  function upperCore(avoid) {
    let bestP = -1, bd = -1;
    for (const i of best.pix) {
      const x = i % w, y = (i / w) | 0;
      if (y < best.y0 + bh * 0.10 || y > best.y0 + bh * 0.55) continue;
      if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < Math.min(bw, bh) * 0.16) continue;
      if (dist[i] > bd) { bd = dist[i]; bestP = i; }
    }
    return bestP >= 0 ? { x: bestP % w, y: (bestP / w) | 0 } : fort;
  }
  const captain = upperCore(dig);

  /* three subtle secrets: one per quadrant, on solid land, away from pins */
  const pins = [dock, dig, riddle, captain, fort];
  const secrets = [];
  const quads = [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (const q of quads) {
    if (secrets.length >= wantSecrets) break;
    let bestP = -1, bd = -1;
    for (const i of best.pix) {
      const x = i % w, y = (i / w) | 0;
      if ((x < cx) !== (q[0] === 0)) continue;
      if ((y < cy) !== (q[1] === 0)) continue;
      if (dist[i] < 6 || dist[i] > 40) continue;
      let near = false;
      for (const p of pins.concat(secrets)) if (Math.hypot(x - p.x, y - p.y) < Math.min(bw, bh) * 0.14) { near = true; break; }
      if (near) continue;
      const d = dist[i];
      if (d > bd) { bd = d; bestP = i; }
    }
    if (bestP >= 0) secrets.push({ x: bestP % w, y: (bestP / w) | 0 });
  }
  while (secrets.length < Math.min(2, wantSecrets)) {
    const i = best.pix[Math.floor(best.pix.length * (0.3 + secrets.length * 0.2))];
    secrets.push({ x: i % w, y: (i / w) | 0 });
  }

  const tavern = buildings[0] ? coreOf(buildings[0]) : fort;
  const guild = buildings[1] ? coreOf(buildings[1]) : dig;
  const outfitter = buildings[2] ? coreOf(buildings[2]) : riddle;
  const emissary = buildings[0] ? { x: clamp(tavern.x + Math.round(bw * 0.06), 2, w - 3), y: clamp(tavern.y + Math.round(bh * 0.05), 2, h - 3) } : captain;
  return { w, h, bbox: best, cx, cy, dock, fort, dig, riddle, captain, secrets, tavern, guild, outfitter, emissary };
}

function snapLand(px, w, h, p) {
  for (let r = 0; r <= 10; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = p.x + dx, y = p.y + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (px[(y * w + x) * 4 + 3] > 200) return { x, y };
      }
    }
  }
  return p;
}

function scalePoint(p, sx, sy, w, h) {
  return { x: clamp(Math.round(p.x * sx), 2, w - 3), y: clamp(Math.round(p.y * sy), 2, h - 3) };
}

function adventurePins(isl, p) {
  const name = isl.name;
  return [
    { id: 'mooring', icon: 'anchor', name: 'MOORING & LANDFALL', sub: name + ' SHORE', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: 'A painted landing on ' + name + '. The crew can take a line here.', lines: ['THE LANDING HOLDS.', 'THE ISLE IS YOURS TO READ.'] },
    { id: 'cache', icon: 'quest', name: 'BURIED CACHE', sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: 'A soft patch of sand with an old cut in the turf.', lines: ['THE SAND IS LOOSE HERE.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: 'RIDDLE STONE', sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 70, blurb: 'A weathered marker with three carved notches.', lines: ['THREE NOTCHES. THREE PACES.', 'THE OLD MARKER STILL KEEPS ITS WORD.'] },
    { id: 'captain', icon: 'skull', name: 'SKELETON CAPTAIN', sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 90, blurb: 'A bone captain keeps the high ground after dark.', lines: ['BONES RATTLE IN THE PALMS.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function fortPins(isl, p) {
  return [
    { id: 'mooring', icon: 'anchor', name: 'FORT MOORING', sub: isl.name + ' DOCK', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: 'The fort dock. The water below is deep and quiet.', lines: ['THE FORT DOCK IS EMPTY.', 'THAT WILL NOT LAST.'] },
    { id: 'raid', icon: 'skull', name: 'SKELETON FORT RAID', sub: 'GARRISON', x: p.fort.x, y: p.fort.y, action: 'duel', reward: 120, blurb: 'The skeleton garrison holds the fort. Break the captain and the gate opens.', lines: ['THE GARRISON HAS SEEN YOU.', 'BREAK THE CAPTAIN AND THE FORT IS YOURS.'] },
    { id: 'vault', icon: 'key', name: 'FORT VAULT', sub: 'STRONGROOM', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 100, blurb: 'A banded strongroom door behind the fort wall.', lines: ['THE LOCK IS OLD. THE GOLD IS OLDER.', 'A STEADY HAND OPENS BOTH.'] },
    { id: 'cache', icon: 'quest', name: 'GARRISON CACHE', sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: 'A supply cache buried inside the fort wall.', lines: ['THE GARRISON BURIED ITS SPARE POWDER HERE.', 'DIG CAREFULLY.'] }
  ];
}

function outpostPins(isl, p) {
  return [
    { id: 'shipwright', icon: 'anchor', name: 'SHIPWRIGHT', sub: isl.name + ' HARBOR', x: p.dock.x, y: p.dock.y, action: 'shop', cat: 0, blurb: 'The harbor yard at ' + isl.name + '. Hulls, sails and a dry berth.', lines: ['THE YARD IS OPEN.', 'A STRONGER HULL BEFORE THE NEXT SQUALL.'] },
    { id: 'tavern', icon: 'tankards', name: 'TAVERN', sub: 'OUTPOST HEARTH', x: p.tavern.x, y: p.tavern.y, action: 'tavern', blurb: 'A warm hearth and a full tankard at ' + isl.name + '.', lines: ['SIT. THE GROG IS WARM.', 'THE CREW WILL FIND YOU HERE.'] },
    { id: 'guild', icon: 'chest', name: 'TREASURE GUILD', sub: 'MARKET TERRACE', x: p.guild.x, y: p.guild.y, action: 'guild', blurb: 'The Gold Hoarders count chests in the shade.', lines: ['BRING A CHEST AND WE WILL TALK.'] },
    { id: 'outfitter', icon: 'crate', name: 'EQUIPMENT OUTFITTER', sub: 'MARKET TERRACE', x: p.outfitter.x, y: p.outfitter.y, action: 'shop', cat: 2, blurb: 'Rope, lanterns and every small thing a voyage eats.', lines: ['EVERYTHING A VOYAGE EATS, I SELL.'] },
    { id: 'emissary', icon: 'banner', name: 'EMISSARY TABLE', sub: 'OUTPOST TERRACE', x: p.emissary.x, y: p.emissary.y, action: 'emissary', blurb: 'A banner table for the guilds of the isles.', lines: ['RAISE A FLAG AND THE ISLES WILL ANSWER.'] }
  ];
}

/* ---- The Ancient Isles (south-west) ----
 * Every point is a native ground.png pixel from the analyser, so a 16x16 pin
 * never floats over the keyed ocean. Names carry the island name, so no two
 * charts share a hotspot label or a journal entry. */
const ANCIENT_CUES = [
  { cue: 'glint', n: 'SILVER IN THE ROCKS', t: 'A SAILOR\'S SILVER BUTTON IS WEDGED IN A ROCK ON {ISLE}. THE ENGRAVING READS "HOLD FAST".', r: 40 },
  { cue: 'bottle', n: 'BOTTLE IN THE SURF', t: 'A BARNACLED BOTTLE ROLLS IN THE FOAM OF {ISLE}. A DRY NOTE INSIDE NAMES A REEF AND A PRAYER.', r: 50 },
  { cue: 'rune', n: 'RUNE ON THE HEADLAND', t: 'A VIOLET RUNE FLICKERS ON THE HEADLAND OF {ISLE}. THE OLD KEEPERS MARKED EVERY SAFE LANDING.', r: 60 },
  { cue: 'crab', n: 'TRICORN CRAB', t: 'A TINY CRAB WEARS A SCRAP OF OLD TRICORN LEATHER ON {ISLE}. IT REFUSES TO GIVE IT BACK.', r: 70 }
];

function ancientPins(isl, p) {
  const N = isl.name;
  return [
    { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'SHORELINE LANDING', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': A painted landing on the south shore. The crew can take a line here.').slice(0, 96), lines: ['THE LANDING HOLDS.', 'THE ANCIENT ISLES KEEP THEIR OWN COUNSEL.'] },
    { id: 'cache', icon: 'quest', name: (N + ' BURIED CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: (N + ': A soft patch of sand with an old cut in the turf.').slice(0, 96), lines: ['THE SAND IS LOOSE HERE.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: (N + ' RIDDLE STONE').slice(0, 34), sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 70, blurb: (N + ': A weathered marker with three carved notches.').slice(0, 96), lines: ['THREE NOTCHES. THREE PACES.', 'THE OLD MARKER STILL KEEPS ITS WORD.'] },
    { id: 'captain', icon: 'skull', name: (N + ' SKELETON CAPTAIN').slice(0, 34), sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 90, blurb: (N + ': A bone captain keeps the high ground after dark.').slice(0, 96), lines: ['BONES RATTLE IN THE PALMS.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function ancientSecrets(isl, p, count) {
  let seed = 7;
  for (let i = 0; i < isl.slug.length; i++) seed = (seed * 31 + isl.slug.charCodeAt(i)) >>> 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = ANCIENT_CUES[(seed + i) % ANCIENT_CUES.length];
    const s = p.secrets[i % p.secrets.length];
    out.push({
      id: c.cue, cue: c.cue, name: (c.n + ' OF ' + isl.name).slice(0, 44),
      x: s.x, y: s.y, reward: c.r, text: c.t.replace(/\{ISLE\}/g, isl.name)
    });
  }
  return out;
}

/* ---- The Wilds (north-east) ----
 * Same native-pixel analyser. Names carry the island name so no two charts
 * share a hotspot label, and the four cues rotate by slug for 3-4 secrets. */
const WILDS_CUES = [
  { cue: 'glint', n: 'MURKY GLINT', t: 'A TARNISHED SILVER BUTTON GLINTS IN THE WRACK OF {ISLE}. THE WILDS HAVE TAKEN THE SHINE, BUT NOT THE CREW MARK.', r: 50 },
  { cue: 'bottle', n: 'BOTTLE IN THE BRINE', t: 'A GREEN BOTTLE ROLLS IN THE SURF OF {ISLE}. THE NOTE INSIDE SMELLS OF SALT AND OLD RUM.', r: 60 },
  { cue: 'rune', n: 'SALT-CUT RUNE', t: 'A SALT-CUT RUNE FLICKERS ON THE HEADLAND OF {ISLE}. THE WILDS MARK THE SAFE WATER IN COLD GREEN LIGHT.', r: 70 },
  { cue: 'crab', n: 'WRECKER CRAB', t: 'A RED CRAB DRAGS A SCRAP OF WRECK CANVAS ACROSS {ISLE}. IT GUARDS THE CLOTH LIKE TREASURE.', r: 80 }
];

function wildsPins(isl, p) {
  const N = isl.name, shore = isl.region === 'wilds' ? 'WILDS LANDFALL' : 'SHORELINE LANDING';
  return [
    { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: shore, x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': a painted landing on the shore. The crew can take a line here.').slice(0, 96), lines: ['THE LANDING HOLDS.', 'THE ISLE IS YOURS TO READ.'] },
    { id: 'cache', icon: 'quest', name: (N + ' BURIED CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: (N + ': dead leaves over a shallow cut in the sand.').slice(0, 96), lines: ['THE GROUND IS SOFT UNDER THE DEADWOOD.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: (N + ' RIDDLE STONE').slice(0, 34), sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 70, blurb: (N + ': a storm-eaten marker with three deep notches.').slice(0, 96), lines: ['THREE NOTCHES. THREE PACES.', 'THE WILDS DO NOT FORGET A BARGAIN.'] },
    { id: 'captain', icon: 'skull', name: (N + ' SKELETON CAPTAIN').slice(0, 34), sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 90, blurb: (N + ': a bone captain keeps the high ground above the shore.').slice(0, 96), lines: ['BONES RATTLE IN THE BRUSH.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function wildsSecrets(isl, p, count) {
  let seed = 11;
  for (let i = 0; i < isl.slug.length; i++) seed = (seed * 31 + isl.slug.charCodeAt(i)) >>> 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = WILDS_CUES[(seed + i) % WILDS_CUES.length];
    const s = p.secrets[i % p.secrets.length];
    out.push({
      id: c.cue, cue: c.cue, name: (c.n + ' OF ' + isl.name).slice(0, 44),
      x: s.x, y: s.y, reward: c.r, text: c.t.replace(/\{ISLE\}/g, isl.name)
    });
  }
  return out;
}

/* ---- The Devil's Roar (south-east) ----
 * The same native-pixel analyser. The cue ids stay glint/bottle/rune/crab so
 * the diorama can draw them; the names and journal text are volcanic. */
const ROAR_CUES = [
  { cue: 'glint', n: 'OBSIDIAN GLINT', t: 'A SHARD OF COOLING OBSIDIAN GLINTS IN THE ASH OF {ISLE}. THE GLASS IS BLACK, AND WARM UNDER THE THUMB.', r: 60 },
  { cue: 'bottle', n: 'ASHEN JOURNAL BOTTLE', t: 'A SCORCHED BOTTLE LIES IN THE WRACK OF {ISLE}. THE PAGE INSIDE READS: "THE MOUNTAIN BREATHES. DO NOT WAKE IT."', r: 70 },
  { cue: 'rune', n: 'MAGMA-CUT RUNE', t: 'A RUNE IS CUT INTO THE BASALT OF {ISLE}, AND THE GROOVE STILL GLOWS. THE OLD KEEPERS MARKED THE COOL GROUND.', r: 80 },
  { cue: 'crab', n: 'CINDER CRAB', t: 'A CRAB WITH A CINDER-BLACK SHELL SITS ON {ISLE}. ITS CLAW HOLDS A MELTED BRASS BUTTON.', r: 90 }
];

function roarPins(isl, p) {
  const N = isl.name;
  return [
    { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'HOT LANDFALL', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': a black-sand landing under the ash cloud. The crew can take a line here.').slice(0, 96), lines: ['THE LANDING HOLDS.', 'THE ROAR KEEPS ITS OWN COUNSEL.'] },
    { id: 'cache', icon: 'quest', name: (N + ' BURIED CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 100, blurb: (N + ': warm ash over a shallow cut in the black sand.').slice(0, 96), lines: ['THE ASH IS SOFT UNDER THE BOOT.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: (N + ' RIDDLE STONE').slice(0, 34), sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 90, blurb: (N + ': a cracked marker with three deep notches.').slice(0, 96), lines: ['THREE NOTCHES. THREE PACES.', 'THE ROAR DOES NOT FORGET A BARGAIN.'] },
    { id: 'captain', icon: 'skull', name: (N + ' ASHEN CAPTAIN').slice(0, 34), sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 120, blurb: (N + ': an ashen captain keeps the high ground above the lava.').slice(0, 96), lines: ['BONES RATTLE IN THE ASH.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function roarSecrets(isl, p, count) {
  let seed = 13;
  for (let i = 0; i < isl.slug.length; i++) seed = (seed * 31 + isl.slug.charCodeAt(i)) >>> 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = ROAR_CUES[(seed + i) % ROAR_CUES.length];
    const s = p.secrets[i % p.secrets.length];
    out.push({
      id: c.cue, cue: c.cue, name: (c.n + ' OF ' + isl.name).slice(0, 44),
      x: s.x, y: s.y, reward: c.r, text: c.t.replace(/\{ISLE\}/g, isl.name)
    });
  }
  return out;
}

function secretSet(p, count) {
  const cues = ['glint', 'bottle', 'rune', 'crab'];
  const names = ['GLINT ON THE SHORE', 'BOTTLE IN THE SURF', 'RUNE ON THE ROCKS', 'CRAB IN THE SAND'];
  const texts = [
    'A SAILOR\'S SILVER BUTTON CATCHES THE LIGHT. THE ENGRAVING READS "HOLD FAST".',
    'A BARNACLED BOTTLE ROLLS IN THE FOAM. A DRY NOTE INSIDE NAMES A REEF AND A PRAYER.',
    'A VIOLET RUNE FLICKERS ON THE ROCK. THE OLD KEEPERS MARKED EVERY SAFE LANDING.',
    'A TINY CRAB WEARS A BOTTLE CAP LIKE A CROWN. IT RULES A SMALL AND HAPPY KINGDOM.'
  ];
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = p.secrets[i % p.secrets.length];
    out.push({ id: cues[i], cue: cues[i], name: names[i], x: s.x, y: s.y, reward: 40 + i * 10, text: texts[i] });
  }
  return out;
}

/* ---- The Frozen Frontier (south-west) ----
 * Native-pixel analyser again. The cue ids stay glint/bottle/rune/crab so the
 * diorama draws them; every name and journal line is ice.
 * Zero green grass: the palette is snow-white, glacier ice, slate and frost-pine. */
const FROST_CUES = [
  { cue: 'glint', n: 'ICE-GLINT IN THE DRIFT', t: 'A SPLINTER OF BLUE ICE GLINTS IN THE DRIFT ON {ISLE}. IT IS COLD THROUGH A GLOVE, AND IT DOES NOT MELT.', r: 60 },
  { cue: 'bottle', n: 'FROZEN MESSAGE BOTTLE', t: 'A BOTTLE IS SET IN THE ICE OF {ISLE}, CORKED WITH WAX. THE NOTE INSIDE READS: "THE CROSSING TAKES ONE HOUR. TAKE TWO."', r: 70 },
  { cue: 'rune', n: 'RIME-CUT RUNE', t: 'A RUNE IS CUT INTO THE GLACIER OF {ISLE} AND FILLED WITH RIME. THE OLD KEEPERS MARKED THE SAFE LANE.', r: 80 },
  { cue: 'crab', n: 'SNOW CRAB', t: 'A WHITE CRAB SITS UNDER THE LEE OF {ISLE}. ITS SHELL IS BARNACLED WITH A TINY BRASS BELL.', r: 90 }
];

function frostPins(isl, p) {
  /* pin labels stay inside the 34-character plate, so the long chart names
   * use their short form and the journal entry keeps the full name */
  const N = isl.short || isl.name;
  if (isl.kind === 'outpost') {
    return [
      { id: 'shipwright', icon: 'anchor', name: (N + ' MOORING & YARD').slice(0, 34), sub: 'FROZEN HARBOR PIER', x: p.dock.x, y: p.dock.y, action: 'shop', cat: 0, blurb: (N + ': the harbor yard on the ice. Hulls, sails and a dry berth.').slice(0, 96), lines: ['THE YARD IS OPEN.', 'A STRONGER HULL BEFORE THE NEXT BLIZZARD.'] },
      { id: 'tavern', icon: 'tankards', name: (N + ' HEARTH TAVERN').slice(0, 34), sub: 'OUTPOST HEARTH', x: p.tavern.x, y: p.tavern.y, action: 'tavern', blurb: (N + ': a warm hearth and a full tankard above the frozen harbor.').slice(0, 96), lines: ['SIT. THE GROG IS WARM.', 'THE CREW WILL FIND YOU HERE.'] },
      { id: 'guild', icon: 'chest', name: (N + ' HOARDER TENT').slice(0, 34), sub: 'MARKET TERRACE', x: p.guild.x, y: p.guild.y, action: 'guild', blurb: (N + ': the Gold Hoarders count chests in the lee of the ice wall.').slice(0, 96), lines: ['BRING A CHEST AND WE WILL TALK.'] },
      { id: 'outfitter', icon: 'crate', name: (N + ' OUTFITTER').slice(0, 34), sub: 'MARKET TERRACE', x: p.outfitter.x, y: p.outfitter.y, action: 'shop', cat: 2, blurb: (N + ': rope, lamp oil and every small thing a cold voyage eats.').slice(0, 96), lines: ['EVERYTHING A COLD VOYAGE EATS, I SELL.'] },
      { id: 'emissary', icon: 'banner', name: (N + ' EMISSARY TABLE').slice(0, 34), sub: 'OUTPOST TERRACE', x: p.emissary.x, y: p.emissary.y, action: 'emissary', blurb: (N + ': a banner table for the guilds of the frozen sea.').slice(0, 96), lines: ['RAISE A FLAG AND THE ICE WILL ANSWER.'] }
    ];
  }
  if (isl.kind === 'fort') {
    return [
      { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'FORT DOCK', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': the fort dock under the ice cliff. The water below is deep and quiet.').slice(0, 96), lines: ['THE FORT DOCK IS EMPTY.', 'THAT WILL NOT LAST.'] },
      { id: 'raid', icon: 'skull', name: (N + ' CAPTAIN RAID').slice(0, 34), sub: 'FROZEN GARRISON', x: p.fort.x, y: p.fort.y, action: 'duel', reward: 140, blurb: (N + ': the frozen garrison holds the keep. Break the captain and the gate opens.').slice(0, 96), lines: ['THE GARRISON HAS SEEN YOU.', 'BREAK THE CAPTAIN AND THE FORT IS YOURS.'] },
      { id: 'vault', icon: 'key', name: (N + ' STRONGROOM').slice(0, 34), sub: 'STRONGROOM', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 110, blurb: (N + ': a banded strongroom door set in the glacier wall.').slice(0, 96), lines: ['THE LOCK IS OLD. THE GOLD IS OLDER.', 'A STEADY HAND OPENS BOTH.'] },
      { id: 'cache', icon: 'quest', name: (N + ' GARRISON CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 90, blurb: (N + ': a supply cache buried in the snow inside the fort wall.').slice(0, 96), lines: ['THE GARRISON BURIED ITS SPARE POWDER HERE.', 'DIG CAREFULLY.'] }
    ];
  }
  if (isl.kind === 'seaport') {
    return [
      { id: 'trader', icon: 'crate', name: (N + ' TRADER').slice(0, 34), sub: 'FLOATING TRADING POST', x: p.fort.x, y: p.fort.y, action: 'shop', cat: 2, blurb: (N + ': a trading stall on stilts above the ice water, with a warm lamp.').slice(0, 96), lines: ['GOODS IN, COIN OUT.', 'THE TIDE BRINGS EVERYTHING. EVENTUALLY.'] },
      { id: 'dock', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'LONG ICE PIER', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': a long timber pier with a rowboat frozen to the fender.').slice(0, 96), lines: ['THE PIER TAKES A LINE.', 'MIND THE ICE ON THE STEPS.'] }
    ];
  }
  return [
    { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'ICE LANDFALL', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': a painted landing on the snow shore. The crew can take a line here.').slice(0, 96), lines: ['THE LANDING HOLDS.', 'THE FRONTIER KEEPS ITS OWN COUNSEL.'] },
    { id: 'cache', icon: 'quest', name: (N + ' BURIED CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 90, blurb: (N + ': a soft patch of drift with an old cut in the snow.').slice(0, 96), lines: ['THE DRIFT IS LOOSE HERE.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: (N + ' RIDDLE STONE').slice(0, 34), sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 80, blurb: (N + ': a rime-caked marker with three carved notches.').slice(0, 96), lines: ['THREE NOTCHES. THREE PACES.', 'THE FRONTIER DOES NOT FORGET A BARGAIN.'] },
    { id: 'captain', icon: 'skull', name: (N + ' FROST CAPTAIN').slice(0, 34), sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 110, blurb: (N + ': a bone captain keeps the high ground above the ice shelf.').slice(0, 96), lines: ['BONES RATTLE IN THE COLD.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function frostSecrets(isl, p, count) {
  let seed = 17;
  for (let i = 0; i < isl.slug.length; i++) seed = (seed * 31 + isl.slug.charCodeAt(i)) >>> 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = FROST_CUES[(seed + i) % FROST_CUES.length];
    const s = p.secrets[i % p.secrets.length];
    out.push({
      id: c.cue + '-' + (i + 1), cue: c.cue, name: (c.n + ' OF ' + (isl.short || isl.name)).slice(0, 44),
      x: s.x, y: s.y, reward: c.r, text: c.t.replace(/\{ISLE\}/g, isl.name)
    });
  }
  return out;
}

/* ---- The Pass 1 Island & Loot batch (seven small islands, six Sea Forts) ----
 * Same native-pixel analyser. Small islands get mooring / cache / riddle /
 * captain; forts get dock / raid / vault / cache. Every label carries the
 * chart name, so no two charts share a pin or a journal line. */
const SHORE_CUES = [
  { cue: 'glint', n: 'SILVER GLINT', t: 'A SAILOR\'S SILVER BUTTON GLINTS IN THE SAND OF {ISLE}. THE ENGRAVING READS "HOLD FAST".', r: 40 },
  { cue: 'bottle', n: 'BOTTLE IN THE SURF', t: 'A BARNACLED BOTTLE ROLLS IN THE FOAM OF {ISLE}. A DRY NOTE INSIDE NAMES A REEF AND A PRAYER.', r: 50 },
  { cue: 'rune', n: 'RUNE ON THE HEADLAND', t: 'A VIOLET RUNE FLICKERS ON THE HEADLAND OF {ISLE}. THE OLD KEEPERS MARKED EVERY SAFE LANDING.', r: 60 },
  { cue: 'crab', n: 'TRICORN CRAB', t: 'A TINY CRAB WEARS A SCRAP OF OLD TRICORN LEATHER ON {ISLE}. IT REFUSES TO GIVE IT BACK.', r: 70 }
];

function pass1Pins(isl, p) {
  const N = isl.name;
  if (isl.kind === 'fort') {
    return [
      { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'FORT DOCK', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': the fort dock below the wall. The water is deep and quiet.').slice(0, 96), lines: ['THE FORT DOCK IS EMPTY.', 'THAT WILL NOT LAST.'] },
      { id: 'raid', icon: 'skull', name: (N + ' RAID').slice(0, 34), sub: 'GARRISON COURTYARD', x: p.fort.x, y: p.fort.y, action: 'duel', reward: 120, blurb: (N + ': the skeleton garrison holds the courtyard. Break the captain and the gate opens.').slice(0, 96), lines: ['THE GARRISON HAS SEEN YOU.', 'BREAK THE CAPTAIN AND THE FORT IS YOURS.'] },
      { id: 'vault', icon: 'key', name: (N + ' VAULT').slice(0, 34), sub: 'STRONGROOM', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 100, blurb: (N + ': a banded strongroom door behind the fort wall.').slice(0, 96), lines: ['THE LOCK IS OLD. THE GOLD IS OLDER.', 'A STEADY HAND OPENS BOTH.'] },
      { id: 'cache', icon: 'quest', name: (N + ' CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: (N + ': a supply cache buried inside the fort wall.').slice(0, 96), lines: ['THE GARRISON BURIED ITS SPARE POWDER HERE.', 'DIG CAREFULLY.'] }
    ];
  }
  return [
    { id: 'mooring', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'SHORELINE LANDING', x: p.dock.x, y: p.dock.y, action: 'talk', blurb: (N + ': a painted landing on the shore. The crew can take a line here.').slice(0, 96), lines: ['THE LANDING HOLDS.', 'THE ISLE IS YOURS TO READ.'] },
    { id: 'cache', icon: 'quest', name: (N + ' BURIED CACHE').slice(0, 34), sub: 'DIG SPOT', x: p.dig.x, y: p.dig.y, action: 'dig', reward: 80, blurb: (N + ': a soft patch of sand with an old cut in the turf.').slice(0, 96), lines: ['THE SAND IS LOOSE HERE.', 'SOMETHING METAL TURNS UNDER THE SHOVEL.'] },
    { id: 'riddle', icon: 'key', name: (N + ' RIDDLE STONE').slice(0, 34), sub: 'OLD MARKER', x: p.riddle.x, y: p.riddle.y, action: 'lock', reward: 70, blurb: (N + ': a weathered marker with three carved notches.').slice(0, 96), lines: ['THREE NOTCHES. THREE PACES.', 'THE OLD MARKER STILL KEEPS ITS WORD.'] },
    { id: 'captain', icon: 'skull', name: (N + ' CAPTAIN').slice(0, 34), sub: 'NIGHT WATCH', x: p.captain.x, y: p.captain.y, action: 'duel', reward: 90, blurb: (N + ': a bone captain keeps the high ground after dark.').slice(0, 96), lines: ['BONES RATTLE IN THE PALMS.', 'THE CAPTAIN DOES NOT OFFER PARLEY.'] }
  ];
}

function pass1Secrets(isl, p, count) {
  const table = isl.region === 'roar' ? ROAR_CUES : isl.region === 'wilds' ? WILDS_CUES
    : isl.region === 'ancient' ? ANCIENT_CUES : SHORE_CUES;
  let seed = 29;
  for (let i = 0; i < isl.slug.length; i++) seed = (seed * 31 + isl.slug.charCodeAt(i)) >>> 0;
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = table[(seed + i) % table.length];
    const s = p.secrets[i % p.secrets.length];
    out.push({
      id: c.cue + '-' + (i + 1), cue: c.cue, name: (c.n + ' OF ' + isl.name).slice(0, 44),
      x: s.x, y: s.y, reward: c.r, text: c.t.replace(/\{ISLE\}/g, isl.name)
    });
  }
  return out;
}

const SEA = {
  shore: ['#071c2b', '#0a2537', '#0d2e43', '#10374f'],
  frost: ['#071d2a', '#0c2c40', '#123c53', '#1e5b73'],
  ancient: ['#061c24', '#0a2a31', '#0d3740', '#10454d'],
  wilds: ['#082a2c', '#0d3b3a', '#124b46', '#176058'],
  roar: ['#2a0d0a', '#3d130d', '#521a12', '#6b2412']
};

async function loadSmall(file) {
  const meta = await sharp(file).metadata();
  const w = meta.width, h = meta.height;
  const sw = Math.min(720, w);
  const raw = await sharp(file).resize({ width: sw, kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w, h, sw: raw.info.width, sh: raw.info.height, px: new Uint8Array(raw.data) };
}

function debugOverlay(slug, small, p, sx, sy) {
  const pts = [
    ['DOCK', p.dock, '#ffd166'], ['FORT', p.fort, '#ff6b6b'], ['DIG', p.dig, '#8bd450'],
    ['RIDDLE', p.riddle, '#4cc9f0'], ['CAPTAIN', p.captain, '#c77dff']
  ];
  p.secrets.forEach(function (s, i) { pts.push(['S' + (i + 1), s, '#ffffff']); });
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + small.sw + '" height="' + small.sh + '">';
  for (const [label, q, col] of pts) {
    const x = q.x * sx, y = q.y * sy;
    svg += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="none" stroke="' + col + '" stroke-width="2"/>';
    svg += '<text x="' + (x + 7) + '" y="' + (y + 4) + '" font-family="monospace" font-size="11" fill="' + col + '" stroke="#000" stroke-width="2" paint-order="stroke">' + label + '</text>';
  }
  svg += '</svg>';
  return sharp(path.join(MAPS, slug, 'ground.png'))
    .resize({ width: small.sw, kernel: 'nearest' })
    .composite([{ input: Buffer.from(svg) }])
    .png().toFile('/tmp/calib/' + slug + '.png');
}

async function main() {
  if (DEBUG) fs.mkdirSync('/tmp/calib', { recursive: true });
  const report = [];

  if (ONLY === 'all' || ONLY === 'scenic')
  for (const isl of SCENIC) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const a = analyse(small.px, small.sw, small.sh);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      secrets: a.secrets.map(sp)
    };
    const isFort = isl.kind === 'fort';
    if (isFort) {
      const bw = a.bbox.x1 - a.bbox.x0, bh = a.bbox.y1 - a.bbox.y0;
      p.riddle = sp({ x: a.fort.x + Math.round(bw * 0.045), y: a.fort.y + Math.round(bh * 0.035) });
      p.dig = sp({ x: a.fort.x - Math.round(bw * 0.055), y: a.fort.y + Math.round(bh * 0.075) });
    }
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: isl.region === 'roar' ? '#2a0d0a' : '#0b2e40',
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: isFort ? fortPins(isl, p) : adventurePins(isl, p),
      secrets: secretSet(p, 3),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  if (ONLY === 'all' || ONLY === 'outposts')
  for (const isl of OUTPOSTS) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const a = analyse(small.px, small.sw, small.sh);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      tavern: sp(a.tavern), guild: sp(a.guild), outfitter: sp(a.outfitter), emissary: sp(a.emissary),
      secrets: a.secrets.map(sp)
    };
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: isl.region === 'roar' ? '#2a0d0a' : '#0b2e40',
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: outpostPins(isl, p),
      secrets: secretSet(p, 3),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  if (ONLY === 'all' || ONLY === 'ancient')
  for (const isl of ANCIENT_ISLES) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const secretCount = isl.kind === 'large' ? 4 : 3;
    const a = analyse(small.px, small.sw, small.sh, secretCount);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      secrets: a.secrets.map(sp)
    };
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: '#0b2e40',
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: ancientPins(isl, p),
      secrets: ancientSecrets(isl, p, secretCount),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  if (ONLY === 'all' || ONLY === 'wilds')
  for (const isl of WILDS_ISLES) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const secretCount = isl.kind === 'large' ? 4 : 3;
    const a = analyse(small.px, small.sw, small.sh, secretCount);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      secrets: a.secrets.map(sp)
    };
    const sea = SEA[isl.region] || SEA.wilds;
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: sea[1], sea: sea,
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: wildsPins(isl, p),
      secrets: wildsSecrets(isl, p, secretCount),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  if (ONLY === 'all' || ONLY === 'roar')
  for (const isl of ROAR_ISLES) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const secretCount = isl.kind === 'large' ? 4 : 3;
    const a = analyse(small.px, small.sw, small.sh, secretCount);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      secrets: a.secrets.map(sp)
    };
    const sea = SEA.roar;
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: sea[1], sea: sea,
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: roarPins(isl, p),
      secrets: roarSecrets(isl, p, secretCount),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  if (ONLY === 'all' || ONLY === 'pass1')
  for (const isl of PASS1_ISLES) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const secretCount = 3;
    const a = analyse(small.px, small.sw, small.sh, secretCount);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      secrets: a.secrets.map(sp)
    };
    if (isl.kind === 'fort') {
      const bw = a.bbox.x1 - a.bbox.x0, bh = a.bbox.y1 - a.bbox.y0;
      p.riddle = sp({ x: a.fort.x + Math.round(bw * 0.045), y: a.fort.y + Math.round(bh * 0.035) });
      p.dig = sp({ x: a.fort.x - Math.round(bw * 0.055), y: a.fort.y + Math.round(bh * 0.075) });
    }
    const sea = SEA[isl.region] || SEA.shore;
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: sea[1], sea: sea,
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: pass1Pins(isl, p),
      secrets: pass1Secrets(isl, p, secretCount),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  /* shared seapost painting: trader stall, long pier, rowboat and rock pool */
  if (ONLY === 'all' || ONLY === 'frost')
  for (const isl of FROST_ISLES) {
    const file = path.join(MAPS, isl.slug, 'ground.png');
    const small = await loadSmall(file);
    const secretCount = isl.kind === 'seaport' ? 2 : isl.kind === 'small' ? 3 : 4;
    const a = analyse(small.px, small.sw, small.sh, secretCount);
    const sx = small.w / small.sw, sy = small.h / small.sh;
    const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
    const p = {
      dock: sp(a.dock), fort: sp(a.fort), dig: sp(a.dig), riddle: sp(a.riddle), captain: sp(a.captain),
      tavern: sp(a.tavern), guild: sp(a.guild), outfitter: sp(a.outfitter), emissary: sp(a.emissary),
      secrets: a.secrets.map(sp)
    };
    if (isl.kind === 'fort') {
      const bw = a.bbox.x1 - a.bbox.x0, bh = a.bbox.y1 - a.bbox.y0;
      p.riddle = sp({ x: a.fort.x + Math.round(bw * 0.045), y: a.fort.y + Math.round(bh * 0.035) });
      p.dig = sp({ x: a.fort.x - Math.round(bw * 0.055), y: a.fort.y + Math.round(bh * 0.075) });
    }
    const sea = SEA.frost;
    const json = {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + ' (' + isl.grid + ')', saveId: isl.id,
      art: 'ground.png', w: small.w, h: small.h, water: sea[1], sea: sea,
      spawn: { x: Math.round(small.w / 2), y: Math.round(small.h / 2) },
      hotspots: frostPins(isl, p),
      secrets: frostSecrets(isl, p, secretCount),
      ambience: [
        { type: 'smoke', x: p.fort.x, y: p.fort.y },
        { type: 'lantern', x: p.dock.x, y: p.dock.y }
      ]
    };
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(json, null, 2) + '\n');
    if (DEBUG) await debugOverlay(isl.slug, small, p, 1 / sx, 1 / sy);
    report.push({ slug: isl.slug, pins: json.hotspots.length, secrets: json.secrets.length, dock: p.dock, fort: p.fort, dig: p.dig });
  }

  /* shared Devil's Roar seapost painting: two traders and two subtle cues */
  if (ONLY === 'all' || ONLY === 'roarseapost') {
  const meta = await sharp(path.join(MAPS, '_shared', 'roar-seapost-ground.png')).metadata();
  const rw = meta.width, rh = meta.height;
  const small = await loadSmall(path.join(MAPS, '_shared', 'roar-seapost-ground.png'));
  const a = analyse(small.px, small.sw, small.sh, 2);
  const sx = small.w / small.sw, sy = small.h / small.sh;
  const sp = function (q) { return scalePoint(snapLand(small.px, small.sw, small.sh, q), sx, sy, small.w, small.h); };
  const trader = sp(a.fort);
  /* the analyser returns the lowest land pixel; step onto the pier planks */
  const dock = sp({ x: a.dock.x, y: Math.max(8, a.dock.y - 14) });
  const cues = [sp(a.secrets[0]), sp(a.secrets[1] || a.secrets[0])];
  function roarSeapostJson(isl) {
    const N = isl.name;
    return {
      v: 1, slug: isl.slug, grid: isl.grid, name: N + (isl.grid ? ' (' + isl.grid + ')' : ''),
      saveId: isl.id || 'roar-seapost-template', art: '../_shared/roar-seapost-ground.png',
      w: rw, h: rh, water: SEA.roar[1], sea: SEA.roar,
      spawn: { x: Math.round(rw / 2), y: Math.round(rh / 2) },
      hotspots: [
        { id: 'trader', icon: 'crate', name: (N + ' TRADER').slice(0, 34), sub: 'ASHEN STALL', x: trader.x, y: trader.y, action: 'shop', cat: 2, blurb: (N + ': a charred trading stall on a basalt rock, lit by one brazier.').slice(0, 96), lines: ['GOODS IN, COIN OUT.', 'THE ROAR BURNS EVERYTHING BUT THE LEDGER.'] },
        { id: 'dock', icon: 'anchor', name: (N + ' MOORING').slice(0, 34), sub: 'BLACK PIER', x: dock.x, y: dock.y, action: 'talk', blurb: (N + ': a long pier over hot shallows, with a rowboat tied off.').slice(0, 96), lines: ['THE PIER TAKES A LINE.', 'THE WATER BELOW IS WARM. THAT IS NOT GOOD.'] }
      ],
      secrets: [
        { id: 'glint-1', cue: 'glint', name: ('OBSIDIAN GLINT OF ' + N).slice(0, 44), x: cues[0].x, y: cues[0].y, reward: 60, text: 'A SHARD OF COOLING OBSIDIAN GLINTS IN THE ASH OF ' + N + '. THE GLASS IS BLACK, AND WARM UNDER THE THUMB.' },
        { id: 'bottle-2', cue: 'bottle', name: ('SCORCHED BOTTLE OF ' + N).slice(0, 44), x: cues[1].x, y: cues[1].y, reward: 70, text: 'A SCORCHED BOTTLE LIES IN THE WRACK OF ' + N + '. THE PAGE INSIDE READS: "THE MOUNTAIN BREATHES. DO NOT WAKE IT."' }
      ],
      ambience: [
        { type: 'lantern', x: trader.x, y: trader.y - Math.round(rh * 0.04) },
        { type: 'smoke', x: trader.x, y: trader.y - Math.round(rh * 0.08) }
      ]
    };
  }
  for (const isl of SEAPOSTS.filter(function (e) { return e.shared === 'roar'; })) {
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(roarSeapostJson(isl), null, 2) + '\n');
    report.push({ slug: isl.slug, pins: 2, secrets: 2, dock: dock, fort: trader, dig: cues[0] });
  }
  fs.mkdirSync(path.join(MAPS, ROAR_TEMPLATE.slug), { recursive: true });
  fs.writeFileSync(path.join(MAPS, ROAR_TEMPLATE.slug, 'island.json'), JSON.stringify(roarSeapostJson(ROAR_TEMPLATE), null, 2) + '\n');
  report.push({ slug: ROAR_TEMPLATE.slug, pins: 2, secrets: 2, dock: dock, fort: trader, dig: cues[0] });
  }

  if (ONLY === 'all' || ONLY === 'seapost') {
  const seaMeta = await sharp(path.join(MAPS, '_shared', 'seapost-ground.png')).metadata();
  const sw = seaMeta.width, sh = seaMeta.height;
  const seaP = {
    trader: { x: Math.round(sw * 0.585), y: Math.round(sh * 0.425) },
    dock: { x: Math.round(sw * 0.355), y: Math.round(sh * 0.625) },
    secrets: [
      { x: Math.round(sw * 0.315), y: Math.round(sh * 0.835) },
      { x: Math.round(sw * 0.765), y: Math.round(sh * 0.625) }
    ]
  };
  function seapostJson(isl) {
    return {
      v: 1, slug: isl.slug, grid: isl.grid, name: isl.name + (isl.grid ? ' (' + isl.grid + ')' : ''),
      saveId: isl.id || 'seapost-template', art: '../_shared/seapost-ground.png',
      w: sw, h: sh, water: SEA[isl.region][1], sea: SEA[isl.region],
      spawn: { x: Math.round(sw / 2), y: Math.round(sh / 2) },
      hotspots: [
        { id: 'trader', icon: 'crate', name: 'SEAPOST TRADER', sub: isl.name, x: seaP.trader.x, y: seaP.trader.y, action: 'shop', cat: 2, blurb: 'A floating trading post with a lantern, a ledger and a long memory.', lines: ['GOODS IN, COIN OUT.', 'THE TIDE BRINGS EVERYTHING. EVENTUALLY.'] },
        { id: 'dock', icon: 'anchor', name: 'SEAPOST MOORING', sub: 'LONG PIER', x: seaP.dock.x, y: seaP.dock.y, action: 'talk', blurb: 'A long timber pier with a rowboat tied off.', lines: ['THE PIER TAKES A LINE.', 'MIND THE ROWBOAT. IT HAS OPINIONS.'] }
      ],
      secrets: [
        { id: 'bottle', cue: 'bottle', name: 'BOTTLE IN THE ROWBOAT', x: seaP.secrets[0].x, y: seaP.secrets[0].y, reward: 40, text: 'A BOTTLE IS WEDGED UNDER THE ROWBOAT SEAT. THE NOTE READS "TWO PACES EAST OF THE LANTERN".' },
        { id: 'glint', cue: 'glint', name: 'GLINT IN THE ROCK POOL', x: seaP.secrets[1].x, y: seaP.secrets[1].y, reward: 50, text: 'A COIN LIES IN THE SHALLOW ROCK POOL. THE TRADER SWEARS IT IS NOT HIS.' }
      ],
      ambience: [
        { type: 'lantern', x: seaP.trader.x, y: seaP.trader.y - Math.round(sh * 0.06) },
        { type: 'smoke', x: seaP.trader.x, y: seaP.trader.y - Math.round(sh * 0.10) }
      ]
    };
  }
  for (const isl of SEAPOSTS) {
    if (isl.shared === 'roar') continue;   /* their own volcanic painting */
    fs.mkdirSync(path.join(MAPS, isl.slug), { recursive: true });
    fs.writeFileSync(path.join(MAPS, isl.slug, 'island.json'), JSON.stringify(seapostJson(isl), null, 2) + '\n');
    report.push({ slug: isl.slug, pins: 2, secrets: 2, dock: seaP.dock, fort: seaP.trader, dig: seaP.secrets[0] });
  }
  fs.mkdirSync(path.join(MAPS, TEMPLATE.slug), { recursive: true });
  fs.writeFileSync(path.join(MAPS, TEMPLATE.slug, 'island.json'), JSON.stringify(seapostJson(TEMPLATE), null, 2) + '\n');
  report.push({ slug: TEMPLATE.slug, pins: 2, secrets: 2, dock: seaP.dock, fort: seaP.trader, dig: seaP.secrets[0] });
  }

  console.log(JSON.stringify(report, null, 1));
}

main().catch(function (e) { console.error(e); process.exit(1); });
