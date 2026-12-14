/* Keg Lords — remove ocean haze from walkable-map foreground atlases.
 *
 * Each foreground band is a 1:1 crop of the painted map at collision scale.
 * Two kinds of sea survive in the atlas: deep ocean over a transparent ground
 * pixel, and pale shallow water that "green" bands kept as palm foliage. Both
 * draw as hard rectangles over the live sea, so drop every water-coloured
 * pixel from every band.
 *
 * Usage: node scripts/clean-foregrounds.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const SLUGS = [
  'd10-golden-sands-outpost',
  'f7-sanctuary-outpost',
  'j18-plunder-outpost',
  'k11-sea-dog-tavern'
];

for (const slug of SLUGS) {
  const dir = path.join(ROOT, 'maps', slug);
  const col = JSON.parse(fs.readFileSync(path.join(dir, 'collision.json'), 'utf8'));
  const w = col.image.w, h = col.image.h;
  const ground = await sharp(path.join(dir, 'ground.png'))
    .resize(w, h, { kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fg = await sharp(path.join(dir, 'foreground.png'))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fw = fg.info.width, fh = fg.info.height;
  let cut = 0;
  const sea = (r, g, b) => b > 120 && g > 140 && b > r + 20;
  for (const b of col.foregroundBands || []) {
    for (let y = 0; y < b.sh; y++) {
      for (let x = 0; x < b.sw; x++) {
        const i = ((b.sy + y) * fw + (b.sx + x)) * 4;
        if (fg.data[i + 3] === 0) continue;
        const gx = b.dx + x, gy = b.dy + y;
        const over = gx < 0 || gy < 0 || gx >= w || gy >= h;
        const dry = !over && ground.data[(gy * w + gx) * 4 + 3] >= 40;
        if (dry && !sea(fg.data[i], fg.data[i + 1], fg.data[i + 2])) continue;
        fg.data[i + 3] = 0;
        cut++;
      }
    }
  }
  await sharp(fg.data, { raw: { width: fw, height: fh, channels: 4 } })
    .png({ compressionLevel: 9 }).toFile(path.join(dir, 'foreground.png'));
  console.log(slug, 'foreground', fw + 'x' + fh, 'cleared', cut, 'px');
}
