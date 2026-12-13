/* J-18 map intake: turn the painted Plunder Outpost into a game-ready raster bundle.
 *
 *   node tools/build-j18-map.js
 *
 * reads   maps/j18-plunder-outpost/source.jpeg   (the Gemini painting, untouched)
 * writes  maps/j18-plunder-outpost/ground.png    (deep ocean keyed to alpha 0)
 *         maps/j18-plunder-outpost/foreground.png (rails, roofs, palm canopies)
 *         maps/j18-plunder-outpost/collision.json (walk shapes in the same pixels)
 *         tools/preview-j18-grid.png              (corridor overlay for authoring)
 *
 * No terrain is drawn here. Every pixel that ends up on screen comes from source.jpeg.
 *
 * The painting is 2688x1512 (16:9). At the F-7/D-10 pixel scale the map is 1229x691
 * world pixels and one transform places it:
 *     world = island.origin + artPx - anchor          anchor = [614, 346]
 * The internal island id stays `plunder`.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'j18-plunder-outpost');
const SRC = path.join(DIR, 'source.jpeg');
const PIC = { w: 2688, h: 1512 };
const AW = 1229, AH = 691;
const ANCHOR = [614, 346];

/* this painting carries no title or compass in its corners */
const ERASE = [];

/* foreground cutouts, in ART px. sortY is the art row where the band ends: a body whose
 * feet are above it draws behind the band. key:'wood' keeps only timber and drops water,
 * sand and foliage; key:'green' keeps only the frond cluster. Unkeyed bands keep the
 * structure but clear blue water. */
const BANDS = [
  { name: 'harborpier', x: 55, y: 308, w: 205, h: 139, sortY: 451, key: 'wood' },
  { name: 'harborhouse', x: 128, y: 272, w: 82, h: 62, sortY: 331 },
  { name: 'mkttable', x: 175, y: 111, w: 78, h: 52, sortY: 162 },
  { name: 'mktcabin', x: 252, y: 125, w: 88, h: 75, sortY: 197 },
  { name: 'mktawning', x: 338, y: 133, w: 82, h: 62, sortY: 193 },
  { name: 'mktstall', x: 414, y: 133, w: 50, h: 36, sortY: 168 },
  { name: 'mktoutfit', x: 418, y: 160, w: 58, h: 62, sortY: 222 },
  { name: 'tavern', x: 405, y: 232, w: 160, h: 105, sortY: 334 },
  { name: 'switchback', x: 612, y: 25, w: 138, h: 215, sortY: 246, key: 'wood' },
  { name: 'highpier', x: 722, y: 15, w: 128, h: 94, sortY: 113, key: 'wood' },
  { name: 'palmharbor', x: 250, y: 257, w: 55, h: 42, sortY: 304, key: 'green' },
  { name: 'palmmarket', x: 330, y: 97, w: 95, h: 51, sortY: 152, key: 'green' },
  { name: 'palmtavern', x: 395, y: 253, w: 55, h: 46, sortY: 304, key: 'green' },
  { name: 'palmwest', x: 290, y: 388, w: 65, h: 46, sortY: 439, key: 'green' },
  { name: 'palmsouth', x: 520, y: 380, w: 75, h: 55, sortY: 439, key: 'green' },
  { name: 'palmbeach', x: 800, y: 464, w: 90, h: 59, sortY: 527, key: 'green' },
  { name: 'cliffhut', x: 895, y: 295, w: 75, h: 67, sortY: 364 }
];

/* walkable corridors, in ART px. Width is the clear lane in world px. visW is the painted
 * deck width: the foreground punch clears visW + 2 px, so rails at the edge stay visible.
 * Land trails keep a 44-48 px lane; the painted switchback deck is 28 px wide. */
const WALKS = [
  /* western harbour: the shore root, the L pier and the dockhouse spur */
  { name: 'harbor shore', pts: [[320, 340], [310, 334], [300, 329], [292, 326]], w: 40 },
  { name: 'harbor top', pts: [[292, 326], [280, 328], [268, 331], [256, 334], [246, 338], [240, 342], [236, 346]], w: 38, visW: 30 },
  { name: 'harbor down', pts: [[236, 346], [230, 355], [222, 364], [214, 373], [206, 382], [198, 391], [190, 400], [182, 409], [174, 418], [166, 426]], w: 38, visW: 28 },
  { name: 'harbor landing', pts: [[264, 331], [270, 340], [276, 349], [282, 357]], w: 28, visW: 25 },
  /* beach climb to the north-west market terrace */
  { name: 'shore climb', pts: [[270, 342], [280, 328], [290, 312], [298, 296], [302, 279], [303, 262], [300, 247], [292, 234]], w: 46 },
  { name: 'market lane', pts: [[292, 234], [305, 224], [320, 213], [338, 204], [358, 196], [380, 187], [402, 179], [422, 171], [440, 166]], w: 44 },
  { name: 'market table', pts: [[338, 204], [315, 198], [295, 192], [275, 186], [255, 177], [238, 169], [222, 160]], w: 40 },
  { name: 'market north', pts: [[380, 187], [372, 173], [365, 160], [360, 148]], w: 32 },
  { name: 'market east', pts: [[440, 166], [452, 178], [462, 192], [468, 206], [473, 220]], w: 34 },
  /* tavern terrace on the lower-mid shelf: the lane runs down its west wall */
  { name: 'tavern approach', pts: [[402, 179], [400, 200], [399, 222], [402, 245], [408, 268], [414, 290], [418, 310], [422, 325], [432, 333], [446, 336], [462, 337], [478, 336]], w: 44 },
  { name: 'tavern door', pts: [[478, 336], [478, 340], [478, 344]], w: 30 },
  { name: 'tavern south', pts: [[478, 336], [488, 346], [498, 358], [508, 372], [518, 386], [528, 397], [540, 405]], w: 42 },
  /* southern grass shelf and the beach under the cliff */
  { name: 'south trail', pts: [[540, 405], [550, 420], [562, 436], [576, 452], [592, 466], [610, 478], [628, 489], [646, 499]], w: 44 },
  { name: 'south shelf', pts: [[646, 499], [666, 509], [686, 518], [706, 526], [726, 533]], w: 44 },
  { name: 'south beach', pts: [[726, 533], [760, 530], [800, 530], [840, 538], [880, 542], [920, 538], [960, 528], [1000, 518], [1040, 508]], w: 44 },
  { name: 'east beach', pts: [[1040, 508], [1080, 500], [1120, 498], [1150, 502]], w: 44 },
  /* market-to-bridge trail, north of the tavern, then the tall switchback */
  { name: 'bridge trail', pts: [[440, 166], [465, 173], [490, 184], [512, 196], [530, 207], [545, 218], [558, 226], [572, 228], [588, 229], [604, 229], [620, 226], [632, 221]], w: 44 },
  { name: 'switchback bridge', pts: [[632, 221], [644, 207], [656, 192], [668, 177], [680, 162], [691, 147], [701, 132], [710, 116], [718, 101], [725, 87], [730, 74], [733, 63]], w: 36, visW: 27 },
  { name: 'high pier', pts: [[736, 66], [742, 60], [750, 55], [760, 52], [772, 51], [785, 52], [798, 55], [808, 60], [814, 68]], w: 32, visW: 25 },
  { name: 'high pier arm', pts: [[814, 68], [818, 76], [820, 84]], w: 28, visW: 23 }
];

/* cast marks, in ART px (snapped to painted ground by the builder) */
const SPAWN = [266, 340];
const CREW = [
  { npc: 'tavern', name: 'TAVERN KEEPER', x: 478, y: 338 },
  { npc: 'shipwright', name: 'SHIPWRIGHT', x: 220, y: 350 },
  { npc: 'merchant', name: 'TRADING COMPANY', x: 219, y: 163 },
  { npc: 'souls', name: 'SKULL ORDER', x: 435, y: 170 },
  { npc: 'hoarder', name: 'GOLD HOARDER', x: 448, y: 226 }
];
const REST = { x: 478, y: 335 };

const ANIM = {
  smoke: [[443, 228, 16], [290, 132, 12], [170, 285, 10]],
  banners: [],
  lanterns: [[220, 340], [395, 172], [500, 300]],
  crabs: [[760, 610, 12]],
  gulls: [[700, 140, 34], [950, 200, 26]]
};

/* ---------------------------------------------------------------- pixel tests */
function isDeep(r, g, b) { return b > 110 && g < 150 && b > r + 45 && b > g + 16; }
function isWater(r, g, b) { return b > 120 && g > 140 && b > r + 20; }
function isSand(r, g, b) { return r > 205 && g > 180 && b > 120 && r - g < 48 && g - b > 30; }
function isWood(r, g, b) { return r > 80 && r < 210 && r - g > 22 && g - b > 4 && g - b < 60 && r - b > 42 && b < 150; }
function isGrass(r, g, b) { return g > 90 && g > r + 8 && g > b + 18; }
const ART_SCALE = AW / PIC.w;
const pxs = v => Math.round(v / ART_SCALE);
/* The painting is 16:9, but the authoring crops were read on a 1229x819 cover crop.
 * Cover cropped 113.5 source px from each side, so every x read on that grid maps to
 *     trueX = (readX + 113.5) * (1229/1456)
 * and every width scales the same way. Y was read on the same 0.5417 scale and is already
 * stored at the true 691 px height. */
const SX = 1229 / 1456;
const TX = x => Math.round((x + 113.5) * SX);
const TW = w => Math.round(w * SX);
BANDS.forEach(b => { b.x = TX(b.x); b.w = TW(b.w); });
WALKS.forEach(s => { s.pts = s.pts.map(p => [TX(p[0]), p[1]]); });
ANIM.smoke = ANIM.smoke.map(a => [TX(a[0]), a[1], a[2]]);
ANIM.lanterns = ANIM.lanterns.map(a => [TX(a[0]), a[1]]);
ANIM.crabs = ANIM.crabs.map(a => [TX(a[0]), a[1], a[2]]);
ANIM.gulls = ANIM.gulls.map(a => [TX(a[0]), a[1], a[2]]);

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

  ERASE.forEach(r => eraseRect(px, W, r.x, r.y, r.w, r.h));

  /* key the deep ocean; enclosed pockets under the bridges and piers clear in the same pass */
  let cleared = 0;
  for (let i = 0; i < W * H; i++) {
    const j = i * 4;
    if (px[j + 3] === 0) { cleared++; continue; }
    if (isDeep(px[j], px[j + 1], px[j + 2])) { px[j + 3] = 0; cleared++; }
  }
  const seed = [31, 108, 162];
  let feathered = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    if (px[i + 3] === 0) continue;
    const open = px[i - 4 + 3] === 0 || px[i + 4 + 3] === 0 || px[i - W * 4 + 3] === 0 || px[i + W * 4 + 3] === 0;
    if (!open) continue;
    const d = Math.hypot(px[i] - seed[0], px[i + 1] - seed[1], px[i + 2] - seed[2]);
    if (d < 60) { px[i + 3] = 96; feathered++; }
  }

  /* ground.png: the whole painting at art scale, no padding */
  const art = await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .resize(AW, AH, { kernel: 'nearest' }).png().toBuffer();
  const artRaw = Buffer.from(await sharp(art).ensureAlpha().raw().toBuffer());
  await sharp({ create: { width: AW, height: AH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(DIR, 'ground.png'));

  /* painted-ground classifier: sand, planks and bright grass are walkable */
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

  /* snap every corridor to the painted ground, densify it, then measure it */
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

  /* foreground atlas: exact 1:1 crops with the walk decks punched open */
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

  /* snap the captain and every keeper onto painted ground */
  /* the outfitter counter is a small painted terrace, wider than a trail: keep its
   * front walkable so the Gold Hoarder can stand at his own stall */
  walk.push({ name: 'outfitter front', kind: 'rect', x: TX(421), y: 218, w: TW(52), h: 16 });
  const sp = snap([TX(SPAWN[0]), SPAWN[1]]);
  const crew = CREW.map(c => { const q = snap([TX(c.x), c.y]); return { npc: c.npc, name: c.name, x: q[0], y: q[1] }; });
  const rest = snap([TX(REST.x), REST.y]);

  const col = {
    slug: 'j18-plunder-outpost',
    island: 'plunder',
    name: 'PLUNDER OUTPOST (J-18)',
    source: { w: W, h: H, trace: { w: AW, h: AH }, scale: ART_SCALE, k: 1, keyed: cleared, feathered, seed },
    image: {
      w: AW, h: AH,
      art: { x: 0, y: 0, w: AW, h: AH },
      ground: 'ground.png', foreground: 'foreground.png', fgW: atlasW, fgH: atlasH
    },
    transform: { anchor: ANCHOR },
    hide: { x: -32, y: -32, w: AW + 64, h: AH + 64 },
    spawn: { x: sp[0], y: sp[1] },
    moor: { x: 110, y: 430 },
    crew,
    rest: { x: rest[0], y: rest[1] },
    cast: [
      { kind: 'rest', x: rest[0], y: rest[1] },
      { kind: 'shop', name: 'SHIPWRIGHT', x: TX(220), y: 348 },
      { kind: 'shop', name: 'TRADING COMPANY', x: TX(219), y: 162 },
      { kind: 'shop', name: 'WEAPONSMITH', x: TX(436), y: 170 },
      { kind: 'shop', name: 'CLOTHIER', x: TX(375), y: 178 },
      { kind: 'shop', name: 'EQUIPMENT OUTFITTER', x: TX(448), y: 220 },
      { kind: 'talk', npc: 'tavern', x: crew[0].x, y: crew[0].y },
      { kind: 'talk', npc: 'shipwright', x: crew[1].x, y: crew[1].y },
      { kind: 'talk', npc: 'merchant', x: crew[2].x, y: crew[2].y },
      { kind: 'talk', npc: 'souls', x: crew[3].x, y: crew[3].y },
      { kind: 'talk', npc: 'hoarder', x: crew[4].x, y: crew[4].y },
      { kind: 'sell', x: TX(448), y: 224 },
      { kind: 'voyage', x: TX(440), y: 224 },
      { kind: 'mapgift', x: TX(455), y: 224 }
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
    triggers: [
      { type: 'rest', x: rest[0], y: rest[1], r: 40, name: 'THE DROWNED RAT' },
      { type: 'shop', x: TX(219), y: 162, r: 40, name: 'TRADING COMPANY' },
      { type: 'shop', x: TX(436), y: 170, r: 40, name: 'WEAPONSMITH' },
      { type: 'shop', x: TX(375), y: 178, r: 40, name: 'CLOTHIER' },
      { type: 'shop', x: TX(448), y: 220, r: 40, name: 'EQUIPMENT OUTFITTER' }
    ]
  };
  fs.writeFileSync(path.join(DIR, 'collision.json'), JSON.stringify(col));

  /* authoring preview: corridors, band frames and cast marks on the art */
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
  await sharp(seam).composite([{ input: Buffer.from(svg) }]).png().toFile(path.join(__dirname, 'preview-j18-grid.png'));

  console.log(`source ${W}x${H} -> art ${AW}x${AH}; keyed ${cleared} px, feathered ${feathered}`);
  console.log(`foreground ${atlasW}x${atlasH}: ` + bands.map(b => `${b.name} ${b.w}x${b.h}@${b.dx},${b.dy} sortY ${b.sortY} cut ${b.cut}`).join(', '));
  console.log(`walks ${walk.length} segments; spawn ${col.spawn.x},${col.spawn.y}; crew ${JSON.stringify(col.crew)}; rest ${col.rest.x},${col.rest.y}`);
})().catch(e => { console.error(e); process.exit(1); });
