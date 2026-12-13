/* K-11 map intake: turn the painted source into a game-ready raster bundle.
 *
 *   node tools/build-k11-map.js
 *
 * reads   maps/k11-sea-dog-tavern/source.png   (the artwork, untouched)
 * writes  maps/k11-sea-dog-tavern/ground.png   (deep ocean keyed to alpha 0)
 *         maps/k11-sea-dog-tavern/foreground.png (roof + sea-arch cutout atlas)
 *         maps/k11-sea-dog-tavern/collision.json (walk shapes in the same pixels)
 *         tools/preview-k11-grid.png           (coordinate grid for authoring)
 *
 * No terrain is drawn here. Every pixel that ends up on screen comes from source.png.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'k11-sea-dog-tavern');
const SRC = path.join(DIR, 'source.png');
const SCALE = 0.75;                 /* SW pier lands at ~42px next to the 16px captain */
const FEATHER_TOL = 104;            /* soft 1px rim so the cut does not alias */

/* The art canvas is padded out to the footprint of the old traced island, so no
 * tile cliff or pier is drawn anywhere near the painting. The tavern deck stays
 * on the island's world origin. */
const CANVAS = { w: 1640, h: 1420 };
const ART_ANCHOR = { x: 520, y: 370 };   /* tavern deck centre, art pixels after scale */
const PAD_ANCHOR = { x: 820, y: 700 };   /* same point on the padded canvas = island origin */
const OFF = { x: PAD_ANCHOR.x - ART_ANCHOR.x, y: PAD_ANCHOR.y - ART_ANCHOR.y };
const mx = v => Math.round(v * SCALE + OFF.x);
const my = v => Math.round(v * SCALE + OFF.y);

/* foreground cutouts, in SOURCE pixels. sortY is the pixel row where the band
 * ends: anything whose feet are above it draws behind the band. */
const BANDS = [
  { name: 'lowerroof', x: 468, y: 250, w: 348, h: 146, sortY: 396, holes: [] },
  { name: 'upperroof', x: 486, y: 92, w: 244, h: 162, sortY: 254, holes: [] },
  { name: 'archspan', x: 966, y: 168, w: 196, h: 106, sortY: 274, holes: [[1004, 236, 116, 38]] }
];

/* walkable corridors, in SOURCE pixels. Each polyline becomes one invisible
 * capsule per segment, so a corridor follows the painted planks. */
const WALKS = [
  { name: 'sw pier', pts: [[40, 638], [400, 518], [477, 489]], w: 54 },
  { name: 'sw pier head', pts: [[40, 638], [22, 625]], w: 58 },
  { name: 'stone stair', pts: [[477, 489], [524, 451], [557, 415]], w: 44 },
  { name: 'tavern deck', pts: [[557, 415], [650, 421], [757, 413]], w: 38 },
  { name: 'door landing', pts: [[706, 429], [706, 405]], w: 44 },
  { name: 'east stair', pts: [[827, 418], [867, 471], [907, 524]], w: 26 },
  { name: 'islet landing', pts: [[1000, 560], [1120, 587], [1240, 616]], w: 32 }
];

const ANIM = {
  smoke: [[604, 210, 34]],
  banners: [[600, 78, 22], [556, 96, 16]],
  lanterns: [[520, 404], [690, 396]],
  crabs: [[440, 604, 12]],
  gulls: [[700, 236, 44]]
};

/* deep ocean = strong blue, low green. turquoise reef keeps g well above 170 */
function deepWater(buf, i) {
  const r = buf[i], g = buf[i + 1], b = buf[i + 2];
  return b > 130 && b - r > 85 && g < 170;
}
function keyed(buf, w, h) {
  const out = Buffer.from(buf);
  const n = w * h;
  const seed = [buf[0], buf[1], buf[2]];
  const seen = new Uint8Array(n);
  const q = [];
  const push = (x, y) => {
    const i = y * w + x;
    if (seen[i] || !deepWater(buf, i * 4)) return;
    seen[i] = 1; q.push(i);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let head = 0, cleared = 0;
  while (head < q.length) {
    const i = q[head++], x = i % w, y = (i / w) | 0;
    out[i * 4 + 3] = 0; cleared++;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  /* one soft rim so the island does not show a hard 8-bit staircase on the surf */
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    if (out[i + 3] === 0) continue;
    if (out[i - 4 + 3] && out[i + 4 + 3] && out[i - w * 4 + 3] && out[i + w * 4 + 3]) continue;
    const d = Math.hypot(out[i] - seed[0], out[i + 1] - seed[1], out[i + 2] - seed[2]);
    if (d < FEATHER_TOL) out[i + 3] = 96;
  }
  return { out, cleared, seed };
}

function punch(buf, w, x0, y0, ww, hh) {
  for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) {
    const i = (y * w + x) * 4;
    buf[i + 3] = 0;
  }
}

(async function main() {
  const src = sharp(SRC).ensureAlpha();
  const { data, info } = await src.raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;

  const { out, cleared, seed } = keyed(data, W, H);
  const AW = Math.round(W * SCALE), AH = Math.round(H * SCALE);
  const art = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .resize(AW, AH, { kernel: 'nearest' }).png().toBuffer();

  await sharp({ create: { width: CANVAS.w, height: CANVAS.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: art, left: OFF.x, top: OFF.y }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(DIR, 'ground.png'));

  /* foreground atlas: source pixels, cut, then packed as a vertical strip */
  const caps = [];
  for (const s of WALKS) for (let i = 1; i < s.pts.length; i++) caps.push({
    x0: mx(s.pts[i - 1][0]), y0: my(s.pts[i - 1][1]), x1: mx(s.pts[i][0]), y1: my(s.pts[i][1]), r: Math.round(s.w * SCALE) / 2 + 10
  });
  const inCorridor = (x, y) => caps.some(c => {
    const dx = c.x1 - c.x0, dy = c.y1 - c.y0;
    const u = Math.max(0, Math.min(1, ((x - c.x0) * dx + (y - c.y0) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - c.x0 - dx * u, y - c.y0 - dy * u) <= c.r;
  });
  const bands = [];
  let atlasW = 0, atlasH = 0;
  for (const b of BANDS) {
    let crop = await sharp(SRC).ensureAlpha().extract({ left: b.x, top: b.y, width: b.w, height: b.h }).raw().toBuffer();
    for (const hh of b.holes) punch(crop, b.w, hh[0] - b.x, hh[1] - b.y, hh[2], hh[3]);
    /* the crop still carries painted ocean behind the roof: key every blue/cyan
     * pixel, the identical ground pixels are already underneath the band */
    for (let i = 0; i < crop.length; i += 4) {
      const r = crop[i], g = crop[i + 1], b = crop[i + 2];
      if (b > r + 40 && b > 110) crop[i + 3] = 0;
    }
    const sw = Math.round(b.w * SCALE), sh = Math.round(b.h * SCALE);
    const scaled = await sharp(crop, { raw: { width: b.w, height: b.h, channels: 4 } })
      .resize(sw, sh, { kernel: 'nearest' }).raw().toBuffer();
    const dx = mx(b.x), dy = my(b.y);
    /* open every walkable passage: the ground under the band is the same painting,
     * so the cut is invisible but the captain can never be erased inside a corridor */
    let cut = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      if (!inCorridor(dx + x, dy + y)) continue;
      scaled[(y * sw + x) * 4 + 3] = 0; cut++;
    }
    bands.push({ name: b.name, buf: scaled, w: sw, h: sh, cut, sortY: Math.round(b.sortY * SCALE + OFF.y), dx, dy });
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
    source: { w: W, h: H, scale: SCALE, keyed: cleared, seed: seed.map(v => Math.round(v)) },
    image: { w: CANVAS.w, h: CANVAS.h, art: { x: OFF.x, y: OFF.y, w: AW, h: AH }, ground: 'ground.png', foreground: 'foreground.png', fgW: atlasW, fgH: atlasH },
    transform: { anchor: [PAD_ANCHOR.x, PAD_ANCHOR.y] },
    /* the painted map owns the whole old island footprint: no tile cliff, pier or
     * legacy prop is drawn anywhere inside this rect */
    hide: { x: PAD_ANCHOR.x - 2000, y: PAD_ANCHOR.y - 1700, w: 4000, h: 3600 },
    walk,
    foregroundBands: bands.map(b => ({ name: b.name, sx: 0, sy: b.sy, sw: b.w, sh: b.h, dx: b.dx, dy: b.dy, sortY: b.sortY })),
    landPolys: [],
    solid: [],
    tunnels: [],
    surf: [],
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

  /* authoring preview: the final ground with a 40px grid and labels */
  const lines = [];
  for (let x = 0; x < CANVAS.w; x += 40) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${CANVAS.h}" stroke="#ff00aa" stroke-opacity=".4" stroke-width="1"/>`);
  for (let y = 0; y < CANVAS.h; y += 40) lines.push(`<line x1="0" y1="${y}" x2="${CANVAS.w}" y2="${y}" stroke="#00ffcc" stroke-opacity=".4" stroke-width="1"/>`);
  for (const s of walk) lines.push(`<line x1="${s.x}" y1="${s.y}" x2="${s.x2}" y2="${s.y2}" stroke="#ffee00" stroke-opacity=".9" stroke-width="${s.w}"/>`);
  for (const b of bands) lines.push(`<rect x="${b.dx}" y="${b.dy}" width="${b.w}" height="${b.h}" fill="none" stroke="#ff7700" stroke-width="2"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.w}" height="${CANVAS.h}">${lines.join('')}</svg>`;
  await sharp(path.join(DIR, 'ground.png')).composite([{ input: Buffer.from(svg) }]).png().toFile(path.join(__dirname, 'preview-k11-grid.png'));

  console.log(`source ${W}x${H} -> art ${AW}x${AH} at ${OFF.x},${OFF.y} on ${CANVAS.w}x${CANVAS.h}; keyed ${cleared} px`);
  console.log(`foreground ${atlasW}x${atlasH}: ` + bands.map(b => `${b.name} ${b.w}x${b.h}@${b.dx},${b.dy} sortY ${b.sortY}`).join(', '));
  console.log(`walks ${walk.length} segments`);
})();
