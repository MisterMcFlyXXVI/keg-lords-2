/* Keg Lords — Q-17 Ancient Spire scenic diorama ground.
   Reads maps/q17-ancient-spire-outpost/source.jpeg (Gemini painting, untouched).
   Flood-fills only the deep ocean connected to the image border, so blue roofs,
   sails and inland pools stay opaque. Writes ground.png with a 1px feathered coast
   and a 480px nearest-neighbour preview. No walkability, no foreground slicing. */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'q17-ancient-spire-outpost');
const SRC = path.join(DIR, 'source.jpeg');
const OUT = path.join(DIR, 'ground.png');
const PREVIEW = path.join(__dirname, 'q17-preview.png');

function isSea(r, g, b) {
  if (b <= 60) return false;
  if (b < r * 1.10) return false;
  if (b < g * 1.02) return false;
  /* keep the white surf rim: near-white foam is not deep ocean */
  if (r > 205 && g > 215 && b > 215) return false;
  return true;
}

(async () => {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const px = new Uint8Array(data);                 /* RGBA */
  const sea = new Uint8Array(N);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;

  function push(i) {
    if (sea[i]) return;
    const o = i * 4;
    if (!isSea(px[o], px[o + 1], px[o + 2])) return;
    sea[i] = 1; queue[qt++] = i;
  }
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % W, y = (i / W) | 0;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (y > 0) push(i - W);
    if (y < H - 1) push(i + W);
  }

  let keyed = 0, feathered = 0;
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    if (sea[i]) { px[o + 3] = 0; keyed++; continue; }
    const x = i % W, y = (i / W) | 0;
    const edge = (x > 0 && sea[i - 1]) || (x < W - 1 && sea[i + 1]) ||
      (y > 0 && sea[i - W]) || (y < H - 1 && sea[i + W]);
    if (edge) { px[o + 3] = 110; feathered++; }
  }

  await sharp(Buffer.from(px), { raw: { width: W, height: H, channels: 4 } }).png().toFile(OUT);
  await sharp(OUT).resize({ width: 480, kernel: 'nearest' }).png().toFile(PREVIEW);

  /* opaque bounding box */
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (px[(y * W + x) * 4 + 3] > 40) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  console.log(JSON.stringify({
    size: W + 'x' + H, keyed, feathered,
    keyedPct: +(keyed / N * 100).toFixed(1),
    bbox: [x0, y0, x1, y1]
  }));
})();
