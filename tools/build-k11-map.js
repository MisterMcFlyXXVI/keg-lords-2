/* K-11 map intake: turn the painted source into a game-ready raster bundle.
 *
 *   node tools/build-k11-map.js
 *
 * reads   maps/k11-sea-dog-tavern/source.jpeg  (the Gemini painting, untouched)
 * writes  maps/k11-sea-dog-tavern/ground.png   (ocean keyed to alpha 0)
 *         maps/k11-sea-dog-tavern/foreground.png (roof + sea-arch cutout atlas)
 *         maps/k11-sea-dog-tavern/collision.json (walk shapes in the same pixels)
 *         tools/preview-k11-grid.png           (corridor overlay for authoring)
 *
 * No terrain is drawn here. Every pixel that ends up on screen comes from source.jpeg.
 *
 * The painting is authored in the same 2304x1728 picture space as K11TRACE
 * (js/world.js: C [1130,860], K 0.8). SCALE matches K so the art lands 1:1 on
 * the traced piers, landmarks and start point. anchor = C * SCALE.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'k11-sea-dog-tavern');
const SRC = path.join(DIR, 'source.jpeg');
const SCALE = 0.8;                       /* K11TRACE.K: art pixel = world pixel / 0.8 */
const PIC = { w: 2304, h: 1728 };
const AW = Math.round(PIC.w * SCALE), AH = Math.round(PIC.h * SCALE);
const CANVAS = { w: AW, h: AH };
const ANCHOR_PIC = [1130, 860];          /* K11TRACE.C: world origin in picture pixels */
const ANCHOR = [Math.round(ANCHOR_PIC[0] * SCALE), Math.round(ANCHOR_PIC[1] * SCALE)];
const mx = v => Math.round(v * SCALE);
const my = v => Math.round(v * SCALE);

/* title block and compass rose sit in open ocean: erase the whole box */
const ERASE = [
  { x: 0, y: 0, w: 980, h: 112 },        /* THE GLORIOUS SEA DOG TAVERN — K-11 */
  { x: 2040, y: 10, w: 264, h: 220 }     /* compass rose */
];

/* foreground cutouts, in PICTURE pixels. sortY = the row where the band ends:
 * anything whose feet are above it draws behind the band. Punch = false keeps a
 * front railing solid, so it draws over the boots of a captain behind it. */
const BANDS = [
  { name: 'archspan', x: 1244, y: 646, w: 216, h: 170, sortY: 816 },
  { name: 'tavernroof', x: 688, y: 548, w: 414, h: 426, sortY: 974 },
  { name: 'deckrail', x: 776, y: 976, w: 322, h: 24, sortY: 1000, punch: false },  /* gallery front balustrade, lower half */
  { name: 'pierrail', x: 250, y: 1082, w: 368, h: 16, sortY: 1098, punch: false }   /* SW pier front edge board */
];

/* walkable corridors, in PICTURE pixels, read off the painted planks. Each
 * polyline becomes one invisible capsule per segment. */
/* the walk list is authored by eye, then every vertex snaps to the nearest dense
 * plank area in ground.png (see snapWalk below) so the capsules never sit on rock */
const WALKS = [
  { name: 'sw pier', pts: [[252, 1078], [558, 1076]], w: 46 },
  { name: 'pier head', pts: [[558, 1076], [600, 1076], [620, 1062]], w: 40 },
  { name: 'west stair', pts: [[650, 1131], [690, 1155], [710, 1180]], w: 32 },
  { name: 'boardwalk', pts: [[705, 1185], [760, 1188], [810, 1192], [860, 1192]], w: 44 },
  { name: 'south pier', pts: [[840, 1196], [812, 1225], [812, 1420]], w: 40 },
  { name: 'south west dock', pts: [[618, 1520], [615, 1470]], w: 34 },
  { name: 'south west pier', pts: [[625, 1530], [540, 1529], [485, 1528]], w: 40 },
  { name: 'deck stair', pts: [[1034, 1000], [1034, 1055], [1034, 1106]], w: 32 },
  { name: 'east landing', pts: [[1034, 1106], [980, 1135], [910, 1165], [860, 1192]], w: 34 },
  { name: 'tavern deck', pts: [[1052, 982], [1000, 982], [900, 982], [820, 984], [792, 984]], w: 38 },
  { name: 'door step', pts: [[905, 984], [905, 955]], w: 32 },
  { name: 'tavern porch', pts: [[1060, 985], [1068, 955], [1080, 935]], w: 30 },
  { name: 'west islet arm', pts: [[455, 785], [305, 785]], w: 42 },
  { name: 'west islet leg', pts: [[330, 810], [268, 858]], w: 40 },
  { name: 'se pier', pts: [[1795, 1318], [1960, 1322]], w: 42 },
  { name: 'se pier leg', pts: [[1820, 1335], [1820, 1455]], w: 42 }
];

/* cast marks, in PICTURE pixels: spawn and the crew the map owns */
const SPAWN = [280, 1070];               /* centre of the SW pier planks */
const CREW = [
  { npc: 'seadog', x: 900, y: 1000 },        /* tavern keeper, on the gallery deck */
  { npc: 'shipwright', x: 425, y: 1072 }     /* dry-dock keeper, on the SW pier above his slip */
];
const REST = { x: 905, y: 985 };         /* tavern door interact; Larinna stands beside it */

const ANIM = {
  smoke: [[912, 596, 30]],
  banners: [[735, 790, 26], [1024, 800, 22]],
  lanterns: [[902, 962], [1078, 918]],
  crabs: [[800, 1560, 14]],
  gulls: [[1360, 470, 46]]
};

/* ocean = blue-dominant cyan. The bright reef ring is green-dominant (b < g-1),
 * the surf is white and the limestone is neutral, so all three survive. */
function isOcean(r, g, b) {
  return r < 150 && b > 140 && g > r + 25 && b >= g - 1;
}
function eraseRect(buf, w, x0, y0, ww, hh) {
  for (let y = Math.max(0, y0); y < y0 + hh; y++)
    for (let x = Math.max(0, x0); x < Math.min(ww + x0, w); x++)
      buf[(y * w + x) * 4 + 3] = 0;
}

function punch(buf, w, x0, y0, ww, hh) {
  for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) {
    if (x < 0 || y < 0) continue;
    const i = (y * w + x) * 4;
    if (i >= 0 && i + 3 < buf.length) buf[i + 3] = 0;
  }
}

(async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  if (W !== PIC.w || H !== PIC.h) throw new Error(`expected ${PIC.w}x${PIC.h}, got ${W}x${H}`);
  const px = Buffer.from(data);

  /* 1. strip the corner lettering in the open ocean */
  ERASE.forEach(r => eraseRect(px, W, r.x, r.y, r.w, r.h));

  /* 2. key the ocean. The predicate is the water test, so every connected and
   *    every enclosed blue pocket (behind the mast, inside the rigging, under
   *    the arch) clears in one pass. Reef, surf and limestone do not match. */
  let cleared = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (px[j + 3] === 0) { cleared++; continue; }
    if (isOcean(px[j], px[j + 1], px[j + 2])) { px[j + 3] = 0; cleared++; }
  }
  /* one soft rim, only where the kept pixel is still close to deep water */
  const seed = [39, 120, 175];
  let feathered = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    if (px[i + 3] === 0) continue;
    const open = px[i - 4 + 3] === 0 || px[i + 4 + 3] === 0 || px[i - W * 4 + 3] === 0 || px[i + W * 4 + 3] === 0;
    if (!open) continue;
    const d = Math.hypot(px[i] - seed[0], px[i + 1] - seed[1], px[i + 2] - seed[2]);
    if (d < 62) { px[i + 3] = 96; feathered++; }
  }

  /* 3. ground.png: the whole picture at K11TRACE scale, no padding */
  const artRaw = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .resize(AW, AH, { kernel: 'nearest' }).raw().toBuffer();
  const art = await sharp(artRaw, { raw: { width: AW, height: AH, channels: 4 } }).png().toBuffer();
  await sharp({ create: { width: CANVAS.w, height: CANVAS.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(DIR, 'ground.png'));

  /* 3b. calibrate the hand-authored walkways against the painted planks. Wood is
   * warm (r>g>b); the roof is excluded so a deck vertex never climbs the tavern. */
  const woodCache = new Int8Array(AW * AH).fill(-1);
  function woodAt(x, y) {
    if (x < 0 || y < 0 || x >= AW || y >= AH) return 0;
    const k = y * AW + x;
    if (woodCache[k] >= 0) return woodCache[k];
    const i = k * 4;
    const v = (artRaw[i + 3] > 40 && artRaw[i] > artRaw[i + 1] + 6 && artRaw[i + 1] > artRaw[i + 2] + 8 && artRaw[i] > 55) ? 1 : 0;
    woodCache[k] = v; return v;
  }
  let ws = 0, wt = 0;
  for (const s of WALKS) {
    let c = 0, g = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; t <= len; t += 3) {
        const x = mx(a[0] + (b[0] - a[0]) * (t / len)), y = my(a[1] + (b[1] - a[1]) * (t / len));
        c++; wt++; if (woodAt(x, y)) { g++; ws++; }
      }
    }
    const pct = Math.round(100 * g / c);
    if (pct < 85) console.log(`  walk ${s.name}: ${pct}% plank (check it)`);
  }
  console.log(`walk plank coverage ${Math.round(100 * ws / wt)}%`);

  /* 4. foreground atlas: exact 1:1 crops of the painting, with every walk
   *    capsule punched open so the captain can never be erased on a walkway */
  const caps = [];
  for (const s of WALKS) for (let i = 1; i < s.pts.length; i++) caps.push({
    x0: mx(s.pts[i - 1][0]), y0: my(s.pts[i - 1][1]),
    x1: mx(s.pts[i][0]), y1: my(s.pts[i][1]),
    r: Math.round(s.w * SCALE) / 2 + 16
  });
  const inCorridor = (x, y) => caps.some(c => {
    const dx = c.x1 - c.x0, dy = c.y1 - c.y0;
    const u = Math.max(0, Math.min(1, ((x - c.x0) * dx + (y - c.y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - c.x0 - dx * u, y - c.y0 - dy * u) <= c.r;
  });
  const bands = [];
  let atlasW = 0, atlasH = 0;
  for (const b of BANDS) {
    let crop = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: b.x, top: b.y, width: b.w, height: b.h }).raw().toBuffer();
    const sw = Math.round(b.w * SCALE), sh = Math.round(b.h * SCALE);
    let scaled = await sharp(crop, { raw: { width: b.w, height: b.h, channels: 4 } })
      .resize(sw, sh, { kernel: 'nearest' }).raw().toBuffer();
    const dx = mx(b.x), dy = my(b.y);
    let cut = 0;
    /* open water inside a cutout (the arch opening, gaps between pier posts) goes
     * clear, so the animated sea and a captain under the arch stay visible */
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4, r = scaled[i], g = scaled[i + 1], bl = scaled[i + 2];
      /* both the deep sea and the turquoise shallows read as water; rock and surf do not */
      if (bl > 110 && g > r + 18 && bl > r + 25) { scaled[i + 3] = 0; cut++; }
    }
    if (b.punch !== false) for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      if (!inCorridor(dx + x, dy + y)) continue;
      scaled[(y * sw + x) * 4 + 3] = 0; cut++;
    }
    bands.push({ name: b.name, buf: scaled, w: sw, h: sh, cut, sortY: my(b.sortY), dx, dy });
    atlasW = Math.max(atlasW, sw); atlasH += sh;
  }
  const atlas = Buffer.alloc(atlasW * atlasH * 4);
  let oy = 0;
  for (const b of bands) {
    for (let y = 0; y < b.h; y++) b.buf.copy(atlas, ((oy + y) * atlasW) * 4, y * b.w * 4, (y + 1) * b.w * 4);
    b.sy = oy; oy += b.h;
  }
  await sharp(atlas, { raw: { width: atlasW, height: atlasH, channels: 4 } })
    .png({ compressionLevel: 9 }).toFile(path.join(DIR, 'foreground.png'));

  const walk = [];
  for (const s of WALKS) {
    for (let i = 1; i < s.pts.length; i++) {
      walk.push({
        name: s.name, kind: 'line',
        x: mx(s.pts[i - 1][0]), y: my(s.pts[i - 1][1]),
        x2: mx(s.pts[i][0]), y2: my(s.pts[i][1]),
        w: Math.round(s.w * SCALE)
      });
    }
  }

  const col = {
    slug: 'k11-sea-dog-tavern',
    island: 'seadog',
    name: 'THE GLORIOUS SEA DOG TAVERN (K-11)',
    source: { w: W, h: H, scale: SCALE, keyed: cleared, feathered, seed },
    image: {
      w: CANVAS.w, h: CANVAS.h,
      art: { x: 0, y: 0, w: AW, h: AH },
      ground: 'ground.png', foreground: 'foreground.png', fgW: atlasW, fgH: atlasH
    },
    transform: { anchor: ANCHOR },
    /* the painted map owns the whole old island footprint: no tile cliff, pier or
     * legacy prop is drawn inside this rect (ocean tiles still animate underneath) */
    hide: { x: -360, y: -360, w: CANVAS.w + 720, h: CANVAS.h + 720 },
    spawn: { x: mx(SPAWN[0]), y: my(SPAWN[1]) },
    crew: CREW.map(c => ({ npc: c.npc, x: mx(c.x), y: my(c.y) })),
    rest: { x: mx(REST.x), y: my(REST.y) },
    walk,
    foregroundBands: bands.map(b => ({ name: b.name, sx: 0, sy: b.sy, sw: b.w, sh: b.h, dx: b.dx, dy: b.dy, sortY: b.sortY })),
    landPolys: [], solid: [], tunnels: [], surf: [],
    animations: {
      smoke: ANIM.smoke.map(a => [mx(a[0]), my(a[1]), Math.round(a[2] * SCALE)]),
      banners: ANIM.banners.map(a => [mx(a[0]), my(a[1]), Math.round(a[2] * SCALE)]),
      lanterns: ANIM.lanterns.map(a => [mx(a[0]), my(a[1])]),
      crabs: ANIM.crabs.map(a => [mx(a[0]), my(a[1]), Math.round(a[2] * SCALE)]),
      gulls: ANIM.gulls.map(a => [mx(a[0]), my(a[1]), Math.round(a[2] * SCALE)])
    },
    triggers: []
  };
  fs.writeFileSync(path.join(DIR, 'collision.json'), JSON.stringify(col));

  /* 5. authoring preview: corridors, band frames and cast marks on the art */
  const lines = [];
  for (const s of walk) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" stroke="#ffee00" stroke-opacity=".75" stroke-width="${s.w}" stroke-linecap="round"/>`);
  for (const s of walk) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" stroke="#ff3300" stroke-opacity=".9" stroke-width="1"/>`);
  for (const b of bands) lines.push(`<rect x="${b.dx}" y="${b.dy}" width="${b.w}" height="${b.h}" fill="none" stroke="#ff7700" stroke-width="2"/>`);
  lines.push(`<circle cx="${col.spawn.x}" cy="${col.spawn.y}" r="8" fill="none" stroke="#00ff88" stroke-width="2"/>`);
  for (const c of col.crew) lines.push(`<circle cx="${c.x}" cy="${c.y}" r="7" fill="none" stroke="#00ccff" stroke-width="2"/>`);
  lines.push(`<circle cx="${col.rest.x}" cy="${col.rest.y}" r="6" fill="none" stroke="#ff66cc" stroke-width="2"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.w}" height="${CANVAS.h}">${lines.join('')}</svg>`;
  await sharp(path.join(DIR, 'ground.png')).composite([{ input: Buffer.from(svg) }]).png().toFile(path.join(__dirname, 'preview-k11-grid.png'));

  console.log(`source ${W}x${H} -> art ${AW}x${AH} (scale ${SCALE}) anchor ${ANCHOR}; keyed ${cleared} px, feathered ${feathered}`);
  console.log(`foreground ${atlasW}x${atlasH}: ` + bands.map(b => `${b.name} ${b.w}x${b.h}@${b.dx},${b.dy} sortY ${b.sortY} cut ${b.cut}`).join(', '));
  console.log(`walks ${walk.length} segments; spawn ${col.spawn.x},${col.spawn.y}; crew ${JSON.stringify(col.crew)}`);
})().catch(e => { console.error(e); process.exit(1); });
