/* F-7 map intake: turn the painted Sanctuary Outpost into a game-ready raster bundle.
 *
 *   node tools/build-f7-map.js
 *
 * reads   maps/f7-sanctuary-outpost/source.jpeg   (the Gemini painting, untouched)
 * writes  maps/f7-sanctuary-outpost/ground.png    (deep ocean keyed to alpha 0)
 *         maps/f7-sanctuary-outpost/foreground.png (rails, roofs, palm canopies)
 *         maps/f7-sanctuary-outpost/collision.json (walk shapes in the same pixels)
 *         tools/preview-f7-grid.png            (corridor overlay for authoring)
 *
 * No terrain is drawn here. Every pixel that ends up on screen comes from source.jpeg.
 *
 * The painting is the same composition as SANCTUARYTRACE (js/world.js), at 1.625x the
 * traced 1536x1024 picture. The trace is laid out in world space with K = 0.8, so the
 * raster art is authored in TRACE PICTURE pixels times K:
 *     art px = t * 0.8                      (whole painting: 1229x819)
 *     world  = island.origin + (t - C) * 0.8 = island.origin - 0.8C + artPx
 * so transform.anchor = 0.8 * C = [614, 410] and every traced deck, building and
 * landmark lands exactly on the painted art. All shapes below are in art pixels.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'f7-sanctuary-outpost');
const SRC = path.join(DIR, 'source.jpeg');
const S = 1.625;                         /* painting px per traced picture px */
const K = 0.8;                           /* trace world px per traced picture px */
const ART = K / S;                       /* art px per painting px */
const PIC = { w: 2496, h: 1664 };
const TPIC = { w: 1536, h: 1024 };
const AW = Math.round(TPIC.w * K), AH = Math.round(TPIC.h * K);
const C = [768, 512];                    /* SANCTUARYTRACE.C */
const ANCHOR = [Math.round(C[0] * K), Math.round(C[1] * K)];

/* title / compass: this painting has none, but the corners stay clear anyway */
const ERASE = [];

/* foreground cutouts, in ART px. sortY = the art row where the band ends: anything
 * whose feet are above it draws behind the band. punch:false keeps a front railing or
 * a roof solid, so it draws over the boots of a body behind it. Palm canopies use
 * key:'green': the frond cluster stays, ground and water clear. */
const BANDS = [
  { name: 'tavernroof', x: 436, y: 298, w: 192, h: 108, sortY: 406 },
  { name: 'tavernrail', x: 556, y: 432, w: 96, h: 20, sortY: 452, punch: false },
  { name: 'tpierrail', x: 898, y: 334, w: 294, h: 18, sortY: 352, punch: false },
  { name: 'westpierrail', x: 6, y: 500, w: 112, h: 16, sortY: 516, punch: false },
  { name: 'shipyardrail', x: 232, y: 736, w: 92, h: 16, sortY: 752, punch: false },
  { name: 'sedockrail', x: 776, y: 632, w: 84, h: 16, sortY: 648, punch: false },
  { name: 'islepierrail', x: 566, y: 100, w: 82, h: 16, sortY: 117, punch: false },
  { name: 'palmwest', x: 140, y: 392, w: 80, h: 80, sortY: 476, key: 'green' },
  { name: 'palmse', x: 874, y: 560, w: 72, h: 62, sortY: 624, key: 'green' }
];

/* walkable corridors, in ART px, width in world px (= art px). Read off the painted
 * planks, decks, stairs and sand trails. Every vertex snaps to the nearest painted
 * sand / plank / grass pixel, so a corridor can never sit on water or a cliff. */
const WALKS = [
  /* north islet, footbridge and the ridge path round the rock */
  { name: 'north islet', pts: [[402, 186], [392, 170], [396, 154], [408, 140], [424, 130], [442, 122], [462, 116], [484, 112], [506, 114], [524, 122], [538, 134], [544, 148], [534, 160], [518, 168], [500, 172], [480, 170], [460, 164], [442, 158], [424, 156], [412, 166]], w: 38 },
  { name: 'islet pier', pts: [[544, 148], [556, 132], [566, 116], [584, 106], [610, 100], [640, 98]], w: 36 },
  { name: 'nw bridge', pts: [[402, 186], [398, 205], [394, 225], [392, 245], [396, 265], [402, 282]], w: 48 },
  { name: 'boulder ridge', pts: [[402, 282], [382, 288], [362, 296], [342, 304], [322, 312], [306, 320], [290, 328]], w: 32 },
  { name: 'west stair', pts: [[290, 328], [282, 344], [274, 360], [266, 378], [256, 396], [246, 414], [236, 432], [228, 450], [220, 468], [214, 486]], w: 30 },
  { name: 'west beach', pts: [[214, 486], [186, 488], [158, 490], [132, 492], [118, 496]], w: 40 },
  /* the long west pier and the main south beach */
  { name: 'west pier', pts: [[118, 496], [98, 498], [78, 500], [58, 501], [44, 502]], w: 40 },
  { name: 'south beach w', pts: [[118, 496], [146, 494], [174, 496], [202, 500], [230, 506], [258, 510], [286, 512], [312, 516], [326, 516]], w: 42 },
  { name: 'south beach mid', pts: [[326, 516], [360, 522], [396, 526], [432, 528], [468, 528], [504, 526], [536, 522], [558, 514], [572, 504], [580, 498]], w: 42 },
  /* tavern stairs and deck */
  { name: 'tavern deck', pts: [[580, 498], [580, 482], [578, 468], [572, 456], [570, 444], [578, 432], [590, 420], [602, 408]], w: 30 },
  /* south beach east, tent and lagoon walkway */
  /* the shore is blocked by a painted boulder, so the path swings north round the tent */
  { name: 'south beach e', pts: [[580, 498], [592, 480], [598, 462], [602, 446], [612, 436], [630, 430], [650, 430], [670, 436], [690, 444], [708, 452], [724, 462], [732, 476], [730, 492], [722, 504], [714, 508]], w: 34 },
  { name: 'lagoon dock', pts: [[596, 520], [610, 532], [628, 542], [646, 552], [662, 560]], w: 28 },
  { name: 'beach path', pts: [[714, 508], [736, 502], [758, 496], [780, 488], [802, 478], [820, 464], [836, 448], [850, 432], [860, 414], [868, 394], [872, 374], [876, 354], [884, 338], [896, 328], [906, 326]], w: 34 },
  { name: 't pier', pts: [[906, 326], [940, 324], [980, 324], [1020, 324], [1060, 324], [1100, 324], [1140, 324], [1172, 324]], w: 42 },
  /* main south pier, the ship landing */
  { name: 'south pier', pts: [[350, 530], [352, 560], [353, 590], [354, 620], [355, 650], [356, 680], [356, 700]], w: 44 },
  { name: 'pier head', pts: [[350, 530], [338, 522], [326, 516]], w: 40 },
  /* south east islet: west landing dock, sand path and the north stair pier */
  { name: 'se dock', pts: [[782, 632], [810, 634], [838, 636], [852, 640]], w: 38 },
  { name: 'se islet', pts: [[852, 640], [858, 626], [862, 612], [872, 606], [886, 600]], w: 34 },
  { name: 'se stair', pts: [[872, 606], [862, 596], [856, 584], [856, 570], [858, 558]], w: 28 }
];

/* cast marks, in ART px */
const SPAWN = [355, 660];                       /* on the main south pier, above the ship */
const CREW = [
  { npc: 'tavern', x: 612, y: 415 },            /* tavern keeper, on the painted gallery deck */
  { npc: 'shipwright', x: 352, y: 545 },           /* dry-dock keeper, on the south pier head */
  { npc: 'merchant', x: 1108, y: 324 }          /* trade syndicate, on the east T-pier */
];
const REST = { x: 606, y: 392 };                /* tavern door on the east deck */

const ANIM = {
  smoke: [[512, 312, 18], [556, 318, 16]],
  banners: [],
  lanterns: [[598, 448], [940, 340]],
  crabs: [[632, 552, 10]],
  gulls: [[720, 180, 32]]
};

/* ---------------------------------------------------------------- pixel tests */
/* deep ocean = saturated blue, clearly darker than the turquoise reef. The reef band,
 * the white surf and the sand are all too green or too pale to match. */
function isDeep(r, g, b) {
  return b > 118 && g < 152 && b > r + 45 && b > g + 18;
}
function isWater(r, g, b) { return b > 120 && g > 140 && b > r + 20; }
function isSand(r, g, b) { return r > 180 && g > 165 && b > 120 && r - b > 50 && g > b + 5; }
function isWood(r, g, b) { return r > 80 && r - b > 45 && g > b + 6 && r > g + 10; }
function isGrass(r, g, b) { return g > 120 && g > r + 8 && g > b + 18; }
/* painting px -> art px for a cutout crop */
const pxs = v => Math.round(v / ART);

function eraseRect(buf, w, x0, y0, ww, hh) {
  for (let y = Math.max(0, y0); y < y0 + hh; y++)
    for (let x = Math.max(0, x0); x < Math.min(ww + x0, w); x++)
      buf[(y * w + x) * 4 + 3] = 0;
}

(async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  if (W !== PIC.w || H !== PIC.h) throw new Error(`expected ${PIC.w}x${PIC.h}, got ${W}x${H}`);
  const px = Buffer.from(data);

  /* 1. clear the corner lettering, if any */
  ERASE.forEach(r => eraseRect(px, W, r.x, r.y, r.w, r.h));

  /* 2. key the deep ocean. Enclosed pockets (under the T-pier, inside the rock
   *    channels) match the same predicate and clear in the same pass. The reef,
   *    the surf, the sand and the limestone do not match. */
  let cleared = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (px[j + 3] === 0) { cleared++; continue; }
    if (isDeep(px[j], px[j + 1], px[j + 2])) { px[j + 3] = 0; cleared++; }
  }
  /* one soft rim where kept water pixels still sit against deep blue */
  const seed = [30, 108, 155];
  let feathered = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    if (px[i + 3] === 0) continue;
    const open = px[i - 4 + 3] === 0 || px[i + 4 + 3] === 0 || px[i - W * 4 + 3] === 0 || px[i + W * 4 + 3] === 0;
    if (!open) continue;
    const d = Math.hypot(px[i] - seed[0], px[i + 1] - seed[1], px[i + 2] - seed[2]);
    if (d < 58) { px[i + 3] = 96; feathered++; }
  }

  /* 3. ground.png: the whole painting at trace scale, no padding */
  const art = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .resize(AW, AH, { kernel: 'nearest' }).png().toBuffer();
  const artRaw = Buffer.from(await sharp(art).ensureAlpha().raw().toBuffer());
  await sharp({ create: { width: AW, height: AH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(DIR, 'ground.png'));

  /* 3b. painted-ground classifier: sand, planks and bright grass are walkable.
   *     Every corridor vertex snaps to the nearest such pixel. */
  const OK = new Uint8Array(AW * AH);
  let okCount = 0;
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const i = (y * AW + x) * 4;
    if (artRaw[i + 3] < 40) continue;
    const r = artRaw[i], g = artRaw[i + 1], b = artRaw[i + 2];
    if (isWater(r, g, b)) continue;
    if (isSand(r, g, b) || isWood(r, g, b) || isGrass(r, g, b)) { OK[y * AW + x] = 1; okCount++; }
  }
  const okAt = (x, y) => (x >= 0 && y >= 0 && x < AW && y < AH) ? OK[y * AW + x] : 0;
  function snap(p) {
    if (okAt(p[0], p[1])) return p;
    let best = null, bd = 1e9;
    for (let r = 1; r <= 26; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = p[0] + dx, y = p[1] + dy;
        if (!okAt(x, y)) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) return best;
    }
    return p;
  }

  /* 4. snap every corridor to the painted ground, densify it, then measure it.
   *   Interior points are only allowed 10 px from the authored line, so a dense path
   *   follows the planks and sand instead of cutting across palms or rock. */
  let snapMoved = 0;
  for (const s of WALKS) {
    const out = [];
    for (let i = 0; i < s.pts.length; i++) {
      const p = i === 0 || i === s.pts.length - 1 ? snap(s.pts[i]) : snap(s.pts[i]);
      if (p[0] !== s.pts[i][0] || p[1] !== s.pts[i][1]) snapMoved++;
      if (out.length) {
        const a = out[out.length - 1], len = Math.hypot(p[0] - a[0], p[1] - a[1]);
        const n = Math.floor(len / 26);
        for (let k = 1; k < n; k++) {
          const q = snap([Math.round(a[0] + (p[0] - a[0]) * k / n), Math.round(a[1] + (p[1] - a[1]) * k / n)]);
          out.push(q);
        }
      }
      out.push(p);
    }
    s.pts = out;
  }
  let ws = 0, wt = 0;
  for (const s of WALKS) {
    let c = 0, g2 = 0;
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; t <= len; t += 2) {
        const x = Math.round(a[0] + (b[0] - a[0]) * (t / len)), y = Math.round(a[1] + (b[1] - a[1]) * (t / len));
        c++; wt++; if (okAt(x, y)) { g2++; ws++; }
      }
    }
    const pct = Math.round(100 * g2 / c);
    if (pct < 96) console.log(`  walk ${s.name}: ${pct}% painted ground (check it)`);
  }
  console.log(`corridor painted-ground coverage ${Math.round(100 * ws / wt)}% (${snapMoved} vertices snapped); walkable art px ${okCount}`);

  /* 5. foreground atlas: exact 1:1 crops of the painting, with every walk capsule
   *    punched open so the captain can never be erased on a walkway */
  const caps = [];
  for (const s of WALKS) for (let i = 1; i < s.pts.length; i++) caps.push({
    x0: s.pts[i - 1][0], y0: s.pts[i - 1][1], x1: s.pts[i][0], y1: s.pts[i][1],
    r: Math.round(s.w * 0.5) + 12
  });
  const inCorridor = (x, y) => caps.some(c => {
    const dx = c.x1 - c.x0, dy = c.y1 - c.y0;
    const u = Math.max(0, Math.min(1, ((x - c.x0) * dx + (y - c.y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - c.x0 - dx * u, y - c.y0 - dy * u) <= c.r;
  });
  const bands = [];
  let atlasW = 0, atlasH = 0;
  for (const b of BANDS) {
    const sx0 = Math.max(0, pxs(b.x)), sy0 = Math.max(0, pxs(b.y));
    const sx1 = Math.min(W, pxs(b.x + b.w)), sy1 = Math.min(H, pxs(b.y + b.h));
    const crop = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: sx0, top: sy0, width: sx1 - sx0, height: sy1 - sy0 }).raw().toBuffer();
    const sw = b.w, sh = b.h;
    const scaled = await sharp(crop, { raw: { width: sx1 - sx0, height: sy1 - sy0, channels: 4 } })
      .resize(sw, sh, { kernel: 'nearest' }).raw().toBuffer();
    const dx = b.x, dy = b.y;
    let cut = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4, r = scaled[i], g = scaled[i + 1], bl = scaled[i + 2];
      if (b.key === 'green') {
        if (!(g > r + 10 && g > bl + 6)) { scaled[i + 3] = 0; cut++; }
        continue;
      }
      /* open water inside a cutout (gaps between pier posts) goes clear, so the
       * animated sea and a captain behind the rail stay visible */
      if (bl > 110 && g > r + 18 && bl > r + 25) { scaled[i + 3] = 0; cut++; }
    }
    if (b.punch !== false && b.key !== 'green') for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      if (!inCorridor(dx + x, dy + y)) continue;
      scaled[(y * sw + x) * 4 + 3] = 0; cut++;
    }
    bands.push({ name: b.name, buf: scaled, w: sw, h: sh, cut, sortY: b.sortY, dx, dy });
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
      if (Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]) < 1) continue;
      walk.push({
        name: s.name, kind: 'line',
        x: s.pts[i - 1][0], y: s.pts[i - 1][1],
        x2: s.pts[i][0], y2: s.pts[i][1],
        w: Math.round(s.w)
      });
    }
  }

  const col = {
    slug: 'f7-sanctuary-outpost',
    island: 'sanctuary',
    name: 'SANCTUARY OUTPOST (F-7)',
    source: { w: W, h: H, trace: TPIC, scale: ART, k: K, keyed: cleared, feathered, seed },
    image: {
      w: AW, h: AH,
      art: { x: 0, y: 0, w: AW, h: AH },
      ground: 'ground.png', foreground: 'foreground.png', fgW: atlasW, fgH: atlasH
    },
    transform: { anchor: ANCHOR },
    /* the painting owns the whole traced footprint: no tile cliff, pier or legacy
     * prop is drawn inside this rect (open ocean tiles still animate underneath) */
    hide: { x: -32, y: -32, w: AW + 64, h: AH + 64 },
    spawn: { x: SPAWN[0], y: SPAWN[1] },
    crew: CREW.map(c => ({ npc: c.npc, x: c.x, y: c.y })),
    rest: { x: REST.x, y: REST.y },
    /* the painted doorway owns these interact points (the trace door is off the deck) */
    cast: [
      { kind: 'shop', name: 'SHIPWRIGHT', x: 350, y: 548 }
    ],
    walk,
    foregroundBands: bands.map(b => ({ name: b.name, sx: 0, sy: b.sy, sw: b.w, sh: b.h, dx: b.dx, dy: b.dy, sortY: b.sortY })),
    landPolys: [], solid: [], tunnels: [], surf: [],
    animations: {
      smoke: ANIM.smoke,
      banners: ANIM.banners,
      lanterns: ANIM.lanterns,
      crabs: ANIM.crabs,
      gulls: ANIM.gulls
    },
    triggers: []
  };
  fs.writeFileSync(path.join(DIR, 'collision.json'), JSON.stringify(col));

  /* 6. authoring preview: corridors, band frames and cast marks on the art */
  const lines = [];
  for (const s of walk) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" stroke="#ffee00" stroke-opacity=".42" stroke-width="${s.w}" stroke-linecap="round"/>`);
  for (const s of walk) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" stroke="#ff3300" stroke-opacity=".8" stroke-width="1"/>`);
  for (const b of bands) lines.push(`<rect x="${b.dx}" y="${b.dy}" width="${b.w}" height="${b.h}" fill="none" stroke="#ff7700" stroke-width="2"/>`);
  for (let x = 0; x <= AW; x += 100) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${AH}" stroke="#ff00ff" stroke-opacity=".2" stroke-width="1"/>`);
  for (let y = 0; y <= AH; y += 100) lines.push(`<line x1="0" y1="${y}" x2="${AW}" y2="${y}" stroke="#ff00ff" stroke-opacity=".2" stroke-width="1"/>`);
  for (const c of col.crew) lines.push(`<circle cx="${c.x}" cy="${c.y}" r="7" fill="none" stroke="#00ccff" stroke-width="2"/>`);
  lines.push(`<circle cx="${col.spawn.x}" cy="${col.spawn.y}" r="8" fill="none" stroke="#00ff88" stroke-width="2"/>`);
  lines.push(`<circle cx="${col.rest.x}" cy="${col.rest.y}" r="6" fill="none" stroke="#ff66cc" stroke-width="2"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${AW}" height="${AH}">${lines.join('')}</svg>`;
  const seam = await sharp({ create: { width: AW, height: AH, channels: 4, background: { r: 255, g: 0, b: 255, alpha: 1 } } })
    .composite([{ input: path.join(DIR, 'ground.png') }]).png().toBuffer();
  await sharp(seam).composite([{ input: Buffer.from(svg) }]).png().toFile(path.join(__dirname, 'preview-f7-grid.png'));

  console.log(`source ${W}x${H} -> art ${AW}x${AH} (${ART.toFixed(4)}) anchor ${ANCHOR}; keyed ${cleared} px, feathered ${feathered}`);
  console.log(`foreground ${atlasW}x${atlasH}: ` + bands.map(b => `${b.name} ${b.w}x${b.h}@${b.dx},${b.dy} sortY ${b.sortY} cut ${b.cut}`).join(', '));
  console.log(`walks ${walk.length} segments; spawn ${col.spawn.x},${col.spawn.y}; crew ${JSON.stringify(col.crew)}`);
})().catch(e => { console.error(e); process.exit(1); });
