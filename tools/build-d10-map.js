/* D-10 map intake: turn the painted Golden Sands Outpost into a game-ready raster bundle.
 *
 *   node tools/build-d10-map.js
 *
 * reads   maps/d10-golden-sands-outpost/source.jpeg   (the Gemini painting, untouched)
 * writes  maps/d10-golden-sands-outpost/ground.png    (deep ocean keyed to alpha 0)
 *         maps/d10-golden-sands-outpost/foreground.png (rails, roofs, palm canopies)
 *         maps/d10-golden-sands-outpost/collision.json (walk shapes in the same pixels)
 *         tools/preview-d10-grid.png              (corridor overlay for authoring)
 *
 * No terrain is drawn here. Every pixel that ends up on screen comes from source.jpeg.
 *
 * The painting is 2496x1664. The art keeps the F-7 scale (0.4923), so the whole map is
 * 1229x819 world pixels and one transform places it:
 *     world = island.origin + artPx - anchor          anchor = [614, 410]
 * The internal island id stays `merrick`, so old saves keep working.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'd10-golden-sands-outpost');
const SRC = path.join(DIR, 'source.jpeg');
const PIC = { w: 2496, h: 1664 };
const AW = 1229, AH = 819;
const ANCHOR = [614, 410];

/* the outpost corners carry no title or compass in this painting */
const ERASE = [];

/* foreground cutouts, in ART px. sortY is the art row where the band ends: a body whose
 * feet are above it draws behind the band. key:'wood' keeps only timber (rails, posts,
 * planks) and drops water, sand and palms; key:'green' keeps only the frond cluster.
 * punch:false keeps roofs and solid fronts in front of a body behind them. */
const BANDS = [
  { name: 'nwpier', x: 108, y: 40, w: 140, h: 132, sortY: 172, key: 'wood' },
  { name: 'nwshopnorth', x: 305, y: 160, w: 74, h: 78, sortY: 240 },
  { name: 'nwstall', x: 150, y: 192, w: 68, h: 66, sortY: 260 },
  { name: 'nwcabin', x: 196, y: 265, w: 68, h: 64, sortY: 330 },
  { name: 'nwshopsouth', x: 278, y: 335, w: 74, h: 68, sortY: 405 },
  { name: 'nwswbridge', x: 195, y: 380, w: 96, h: 116, sortY: 496, key: 'wood' },
  { name: 'swpier', x: 50, y: 515, w: 245, h: 198, sortY: 713, key: 'wood' },
  { name: 'swshelter', x: 258, y: 682, w: 62, h: 52, sortY: 734 },
  { name: 'swhubbridge', x: 348, y: 462, w: 198, h: 198, sortY: 660, key: 'wood' },
  { name: 'hubtavern', x: 548, y: 368, w: 160, h: 96, sortY: 464 },
  { name: 'nwhubbridge', x: 330, y: 228, w: 272, h: 176, sortY: 404, key: 'wood' },
  { name: 'hubeastbridge', x: 750, y: 428, w: 208, h: 74, sortY: 502, key: 'wood' },
  { name: 'eastpier', x: 1022, y: 314, w: 198, h: 82, sortY: 396, key: 'wood' },
  { name: 'eastpierstem', x: 1070, y: 354, w: 48, h: 128, sortY: 482, key: 'wood' },
  { name: 'palmnwnorth', x: 288, y: 84, w: 98, h: 58, sortY: 142, key: 'green' },
  { name: 'palmnwwest', x: 162, y: 98, w: 48, h: 42, sortY: 140, key: 'green' },
  { name: 'palmnwmid', x: 318, y: 232, w: 94, h: 74, sortY: 306, key: 'green' },
  { name: 'palmhubwest', x: 452, y: 352, w: 58, h: 62, sortY: 414, key: 'green' },
  { name: 'palmhubeast', x: 682, y: 345, w: 74, h: 72, sortY: 417, key: 'green' },
  { name: 'palmeastnorth', x: 866, y: 162, w: 100, h: 78, sortY: 240, key: 'green' },
  { name: 'palmeastmid', x: 946, y: 276, w: 94, h: 68, sortY: 344, key: 'green' },
  { name: 'palmeastcove', x: 872, y: 452, w: 112, h: 78, sortY: 530, key: 'green' },
  { name: 'palmeasthaven', x: 982, y: 496, w: 88, h: 58, sortY: 554, key: 'green' }
];

/* walkable corridors, in ART px. Width is the clear lane in world px. visW is the painted
 * deck width: the foreground punch clears visW + 2 px, so rails at the edge stay visible.
 * The three long timber footbridges keep a 48 px lane. */
const WALKS = [
  /* north-west: covered pier, shop trail and the landing of the short south bridge */
  { name: 'nw pier', pts: [[128, 62], [160, 78], [195, 108], [220, 138], [235, 160]], w: 36, visW: 28 },
  { name: 'nw top path', pts: [[235, 160], [255, 175], [275, 190], [300, 202], [325, 212], [340, 226]], w: 34 },
  { name: 'nw stall path', pts: [[275, 190], [250, 202], [225, 215], [200, 226]], w: 32 },
  { name: 'nw cabin path', pts: [[200, 226], [200, 250], [212, 272], [228, 290], [248, 303]], w: 32 },
  { name: 'nw lower path', pts: [[248, 303], [266, 320], [286, 338], [305, 356]], w: 32 },
  { name: 'nw east path', pts: [[305, 356], [325, 332], [338, 306], [344, 280], [345, 252]], w: 34 },
  { name: 'nw loop', pts: [[340, 226], [352, 248], [348, 274], [340, 300], [334, 326], [326, 348], [317, 370]], w: 30 },
  { name: 'nw south landing', pts: [[305, 356], [288, 372], [268, 388], [248, 400], [233, 407]], w: 32 },
  { name: 'nw-sw bridge', pts: [[233, 407], [232, 435], [232, 462], [234, 490]], w: 48, visW: 26 },

  /* south-west: harbour trail, L pier, canvas shelter and the diagonal bridge */
  { name: 'sw landing', pts: [[238, 492], [248, 520], [244, 545], [235, 565], [226, 572]], w: 36 },
  { name: 'sw dock arm', pts: [[226, 572], [207, 581], [175, 578], [140, 585], [110, 596], [85, 606], [72, 616]], w: 38, visW: 30 },
  { name: 'sw dock south', pts: [[201, 590], [210, 610], [224, 636], [240, 660], [253, 680]], w: 36, visW: 28 },
  { name: 'sw east path', pts: [[226, 570], [255, 588], [285, 606], [315, 622], [344, 636], [360, 645]], w: 34 },
  { name: 'sw shelter', pts: [[315, 622], [305, 650], [294, 676], [286, 700]], w: 30 },
  { name: 'sw bridge landing', pts: [[360, 645], [372, 660], [380, 674]], w: 34 },
  { name: 'sw-hub bridge', pts: [[365, 648], [390, 625], [420, 595], [450, 565], [480, 535], [510, 505], [535, 480]], w: 48, visW: 26 },

  /* central hub: tavern loop, north stair and the three bridge heads */
  { name: 'hub west', pts: [[520, 350], [505, 376], [498, 408], [498, 440], [505, 465], [518, 482], [535, 480]], w: 30 },
  { name: 'hub north', pts: [[520, 350], [550, 352], [580, 355], [610, 360], [630, 356], [640, 345]], w: 32 },
  { name: 'hub stair', pts: [[640, 360], [643, 348], [645, 336]], w: 28 },
  { name: 'hub east', pts: [[740, 465], [735, 450], [742, 440], [750, 448]], w: 32 },
  { name: 'hub tavern south', pts: [[535, 480], [560, 500], [590, 512], [620, 520], [650, 518], [680, 510], [705, 500], [725, 485], [740, 465]], w: 34 },
  { name: 'nw-hub bridge', pts: [[345, 245], [380, 265], [415, 288], [450, 310], [485, 330], [510, 342], [520, 350]], w: 48, visW: 26 },
  { name: 'hub-east bridge', pts: [[750, 448], [786, 456], [828, 464], [870, 472], [912, 481], [943, 488]], w: 48, visW: 26 },

  /* eastern long islet: stalls, north trail, Starting Beach Cove and the T pier */
  { name: 'east landing', pts: [[943, 488], [948, 465], [948, 442], [944, 420]], w: 36 },
  { name: 'east stall path', pts: [[944, 420], [970, 415], [996, 404], [1016, 390], [1035, 372]], w: 34 },
  { name: 'east north path', pts: [[944, 420], [958, 400], [972, 380], [982, 356], [983, 330], [972, 304], [954, 278], [938, 252], [930, 228]], w: 30 },
  { name: 'east cove', pts: [[948, 490], [955, 510], [970, 525], [990, 532], [1010, 525], [1024, 514]], w: 36 },
  { name: 'east cove tip', pts: [[955, 530], [968, 552], [980, 570]], w: 30 },
  { name: 'east pier', pts: [[1040, 379], [1060, 377], [1100, 371], [1120, 367], [1140, 362], [1160, 358], [1180, 353], [1215, 347]], w: 40, visW: 32 },
  { name: 'east pier stem', pts: [[1090, 366], [1096, 400], [1101, 432], [1105, 462]], w: 34, visW: 28 }
];

/* cast marks, in ART px */
const SPAWN = [958, 514];                       /* wake up on the Starting Beach Cove sand */
const CREW = [
  { npc: 'tavern', x: 616, y: 510 },            /* tavern keeper, at the Captain's Head door */
  { npc: 'shipwright', x: 205, y: 588 },        /* shipwright, on the SW harbour pier corner */
  { npc: 'merchant', x: 956, y: 264 },          /* Trade Syndicate, at the north-east kiosk */
  { npc: 'souls', x: 975, y: 428 },             /* Skull Order, at the east stall */
  { npc: 'hoarder', x: 290, y: 706 }            /* Gold Hoarder, by the canvas shelter */
];
const REST = { x: 611, y: 505 };                /* the tavern door */

const ANIM = {
  smoke: [[337, 158, 16], [596, 380, 20], [642, 390, 18]],
  banners: [],
  lanterns: [[600, 512], [200, 588], [956, 266]],
  crabs: [[930, 528, 12]],
  gulls: [[780, 210, 34], [1030, 220, 26]]
};

/* ---------------------------------------------------------------- pixel tests */
function isDeep(r, g, b) { return b > 118 && g < 152 && b > r + 45 && b > g + 18; }
function isWater(r, g, b) { return b > 120 && g > 140 && b > r + 20; }
/* bright beach sand; the tan boulders are darker (r < 215) */
function isSand(r, g, b) { return r > 215 && g > 188 && b > 128 && r - g < 46 && g - b > 32; }
/* saturated timber; the brown boulders are brighter (r > 208) or less red (r-g < 24) */
function isWood(r, g, b) { return r > 85 && r < 208 && r - g > 24 && g - b > 4 && g - b < 56 && r - b > 45 && b < 145; }
function isGrass(r, g, b) { return g > 95 && g > r + 10 && g > b + 20; }
const pxs = v => Math.round(v / (AW / PIC.w));
const ART_SCALE = AW / PIC.w;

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

  /* 2. key the deep ocean. Enclosed pockets under the bridges and piers match the same
   *    predicate and clear in the same pass. Reef, surf, sand and limestone do not. */
  let cleared = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (px[j + 3] === 0) { cleared++; continue; }
    if (isDeep(px[j], px[j + 1], px[j + 2])) { px[j + 3] = 0; cleared++; }
  }
  const seed = [38, 106, 181];
  let feathered = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    if (px[i + 3] === 0) continue;
    const open = px[i - 4 + 3] === 0 || px[i + 4 + 3] === 0 || px[i - W * 4 + 3] === 0 || px[i + W * 4 + 3] === 0;
    if (!open) continue;
    const d = Math.hypot(px[i] - seed[0], px[i + 1] - seed[1], px[i + 2] - seed[2]);
    if (d < 64) { px[i + 3] = 96; feathered++; }
  }

  /* 3. ground.png: the whole painting at art scale, no padding */
  const art = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .resize(AW, AH, { kernel: 'nearest' }).png().toBuffer();
  const artRaw = Buffer.from(await sharp(art).ensureAlpha().raw().toBuffer());
  await sharp({ create: { width: AW, height: AH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(DIR, 'ground.png'));

  /* 3b. painted-ground classifier: sand, planks and bright grass are walkable */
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

  /* 4. snap every corridor to the painted ground, densify it, then measure it */
  let snapMoved = 0;
  for (const s of WALKS) {
    const out = [];
    for (let i = 0; i < s.pts.length; i++) {
      const p = snap(s.pts[i]);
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
      if (!len) continue;
      for (let t = 0; t <= len; t += 2) {
        const x = Math.round(a[0] + (b[0] - a[0]) * (t / len)), y = Math.round(a[1] + (b[1] - a[1]) * (t / len));
        c++; wt++; if (okAt(x, y)) { g2++; ws++; }
      }
    }
    const pct = Math.round(100 * g2 / c);
    if (pct < 96) console.log(`  walk ${s.name}: ${pct}% painted ground (check it)`);
  }
  console.log(`corridor painted-ground coverage ${Math.round(100 * ws / wt)}% (${snapMoved} vertices snapped); walkable art px ${okCount}`);

  /* 5. foreground atlas: exact 1:1 crops with the walk decks punched open, so the
   *    captain, NPCs and crew walk cleanly behind the rails while the planks stay clear */
  const caps = [];
  for (const s of WALKS) for (let i = 1; i < s.pts.length; i++) caps.push({
    x0: s.pts[i - 1][0], y0: s.pts[i - 1][1], x1: s.pts[i][0], y1: s.pts[i][1],
    r: Math.round((s.visW || s.w) * 0.5) + 3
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
      if (b.key === 'wood') {
        /* timber, dark rail shadow and iron nails stay; water, sand, grass and limestone go */
        const wood = isWood(r, g, bl) || (r < 92 && g < 78 && bl < 66);
        if (!wood) { scaled[i + 3] = 0; cut++; }
        continue;
      }
      if (bl > 110 && g > r + 18 && bl > r + 25) { scaled[i + 3] = 0; cut++; }
    }
    if (b.key === 'wood') for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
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
    slug: 'd10-golden-sands-outpost',
    island: 'merrick',
    name: 'GOLDEN SANDS OUTPOST (D-10)',
    source: { w: W, h: H, trace: { w: AW, h: AH }, scale: ART_SCALE, k: 1, keyed: cleared, feathered, seed },
    image: {
      w: AW, h: AH,
      art: { x: 0, y: 0, w: AW, h: AH },
      ground: 'ground.png', foreground: 'foreground.png', fgW: atlasW, fgH: atlasH
    },
    transform: { anchor: ANCHOR },
    /* the painting owns the whole island footprint: no tile pier, prop or trace art draws here */
    hide: { x: -32, y: -32, w: AW + 64, h: AH + 64 },
    spawn: { x: SPAWN[0], y: SPAWN[1] },
    crew: CREW.map(c => ({ npc: c.npc, x: c.x, y: c.y })),
    rest: { x: REST.x, y: REST.y },
    /* painted doorways and counters own the old traced interact points */
    cast: [
      { kind: 'rest', x: 611, y: 505 },
      { kind: 'shop', name: 'SHIPWRIGHT', x: 205, y: 592 },
      { kind: 'talk', npc: 'tavern', x: 616, y: 510 },
      { kind: 'talk', npc: 'shipwright', x: 205, y: 588 },
      { kind: 'talk', npc: 'hoarder', x: 290, y: 706 },
      { kind: 'talk', npc: 'souls', x: 975, y: 428 },
      { kind: 'talk', npc: 'merchant', x: 956, y: 264 },
      { kind: 'sell', x: 290, y: 712 },
      { kind: 'voyage', x: 262, y: 702 },
      { kind: 'mapgift', x: 296, y: 702 }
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
  await sharp(seam).composite([{ input: Buffer.from(svg) }]).png().toFile(path.join(__dirname, 'preview-d10-grid.png'));

  console.log(`source ${W}x${H} -> art ${AW}x${AH}; keyed ${cleared} px, feathered ${feathered}`);
  console.log(`foreground ${atlasW}x${atlasH}: ` + bands.map(b => `${b.name} ${b.w}x${b.h}@${b.dx},${b.dy} sortY ${b.sortY} cut ${b.cut}`).join(', '));
  console.log(`walks ${walk.length} segments; spawn ${col.spawn.x},${col.spawn.y}; crew ${JSON.stringify(col.crew)}`);
})().catch(e => { console.error(e); process.exit(1); });
