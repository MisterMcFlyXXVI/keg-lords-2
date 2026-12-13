/* Keg Lords — Q-17 Ancient Spire scenic diorama ground.
   Reads maps/q17-ancient-spire-outpost/source.jpeg (Gemini painting, untouched),
   keys the connected ocean at native size with the shared keyer, then writes
   ground.png plus a 480px nearest-neighbour preview for inspection. */
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const DIR = path.join(__dirname, '..', 'maps', 'q17-ancient-spire-outpost');
const SRC = path.join(DIR, 'source.jpeg');
const OUT = path.join(DIR, 'ground.png');
const PREVIEW = path.join(__dirname, 'q17-preview.png');

(async () => {
  const { keyOcean } = await import('../scripts/lib/ocean-key.mjs');
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const px = new Uint8Array(data);
  const stat = keyOcean(px, W, H, { water: { r: 11, g: 46, b: 64 } });

  await sharp(px, { raw: { width: W, height: H, channels: 4 } })
    .png({ compressionLevel: 9, effort: 10, adaptiveFiltering: true })
    .toFile(OUT);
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
    size: W + 'x' + H, keyed: stat.keyed, feathered: stat.feathered, labels: stat.labels,
    keyedPct: +(stat.keyed / stat.total * 100).toFixed(1),
    bytes: fs.statSync(OUT).size,
    bbox: [x0, y0, x1, y1]
  }));
})();
