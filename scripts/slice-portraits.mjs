/* Keg Lords — slice the 7 core NPC dialogue busts.
   Source: assets/npcs-set-1.JPG (2688x1512, #0e1726 navy backing) -> assets/portraits/sliced/<key>.png (112x118). */
import sharp from 'sharp';
import { loadRGB, savePNG, rel } from './lib-raster.mjs';

export const PORTRAIT_KEYS = ['ramsey', 'larinna', 'merrick', 'olivia', 'humphrey', 'flameheart', 'vance'];
// Uniform 624x656 cells: frame + nameplate + glow kept intact on the navy backing.
const CELLS = [
  { key: 'ramsey', x: 72, y: 84, w: 624, h: 656 },
  { key: 'larinna', x: 712, y: 84, w: 624, h: 656 },
  { key: 'merrick', x: 1352, y: 84, w: 624, h: 656 },
  { key: 'olivia', x: 1992, y: 84, w: 624, h: 656 },
  { key: 'humphrey', x: 72, y: 776, w: 624, h: 656 },
  { key: 'flameheart', x: 712, y: 776, w: 624, h: 656 },
  { key: 'vance', x: 1352, y: 776, w: 624, h: 656 }
];
const OUT_W = 112, OUT_H = 118, NAVY = [14, 23, 38];

async function main() {
  const img = await loadRGB(rel('assets/npcs-set-1.JPG'));
  for (const c of CELLS) {
    const buf = Buffer.alloc(c.w * c.h * 4);
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const si = ((c.y + y) * img.w + c.x + x) * 3, o = (y * c.w + x) * 4;
      let r = img.d[si], g = img.d[si + 1], b = img.d[si + 2];
      // snap the sheet's outer backdrop to the specified #0e1726 navy (keeps glows / inner shadows untouched)
      if (Math.abs(r - 21) <= 5 && Math.abs(g - 27) <= 5 && Math.abs(b - 38) <= 6) { r = NAVY[0]; g = NAVY[1]; b = NAVY[2]; }
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = 255;
    }
    const out = await sharp(buf, { raw: { width: c.w, height: c.h, channels: 4 } })
      .resize(OUT_W, OUT_H, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
    await savePNGFromPng(out, rel('assets/portraits/sliced/' + c.key + '.png'));
    console.log('portraits/sliced/' + c.key + '.png', OUT_W + 'x' + OUT_H);
  }
}
async function savePNGFromPng(png, out) {
  // reuse the shared writer by decoding to raw RGBA (keeps directory creation + checks in one place)
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bad = await savePNG(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), info.width, info.height, out);
}
main().catch(e => { console.error(e); process.exit(1); });
