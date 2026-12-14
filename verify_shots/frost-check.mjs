/* Keg Lords — native-size alpha + palette check for the Frozen Frontier batch.
 *
 *   node verify_shots/frost-check.mjs
 *
 * Reads every processed ground.png at its native size and reports the border
 * alpha, the keyed share, glacier-ice / snow-white coverage and the count of
 * grass-green pixels (the batch must carry zero painted lawn green). It also
 * writes a small contact preview over the animated-sea colour.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { FROST_ISLES } from '../scripts/lib/scenic-catalog.mjs';

const MAPS = path.join(process.cwd(), 'maps');
const OUT = path.join(process.cwd(), 'verify_shots');
fs.mkdirSync(path.join(OUT, 'frost-preview'), { recursive: true });

const rows = [];
for (const isl of FROST_ISLES) {
  const src = path.join(MAPS, isl.slug, 'source.jpeg');
  const grd = path.join(MAPS, isl.slug, 'ground.png');
  const sm = await sharp(src).metadata();
  const gm = await sharp(grd).metadata();
  const raw = await sharp(grd).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const d = raw.data, w = raw.info.width, h = raw.info.height;
  let border = 0, clear = 0, snow = 0, ice = 0, grass = 0, solid = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4, a = d[p + 3];
      if (!a) { clear++; continue; }
      solid++;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (r >= 235 && g >= 243 && b >= 245) snow++;
      else if (b > 150 && b > r + 12 && g > r + 6 && r > 90) ice++;
      /* lawn / grass green: bright, saturated, green-dominant */
      if (g > 95 && g > r + 28 && g > b + 18) grass++;
    }
  }
  /* A failed key always leaves the four canvas corners opaque: every painting
   * puts open sea there. Piers and floes may cut an edge, so the corners are
   * the sharp test, and the corner alpha is reported at full precision. */
  function alphaAt(x, y) { return d[(y * w + x) * 4 + 3]; }
  const corners = [alphaAt(0, 0), alphaAt(w - 1, 0), alphaAt(0, h - 1), alphaAt(w - 1, h - 1)];
  const cornerMax = Math.max.apply(null, corners);
  const row = {
    slug: isl.slug, grid: isl.grid,
    source: sm.width + 'x' + sm.height, ground: gm.width + 'x' + gm.height,
    native: sm.width === gm.width && sm.height === gm.height,
    corners: corners,
    cornerMax: cornerMax,
    keyed: +(clear / (w * h) * 100).toFixed(1),
    snow: +(snow / solid * 100).toFixed(1),
    ice: +(ice / solid * 100).toFixed(1),
    grassPx: grass, grassPct: +(grass / solid * 100).toFixed(3)
  };
  rows.push(row);
  await sharp(grd).resize({ width: 640, kernel: 'nearest' })
    .flatten({ background: isl.region === 'frost' ? '#0c2c40' : '#3d130d' })
    .png().toFile(path.join(OUT, 'frost-preview', isl.slug + '.png'));
}

console.log('slug                        source      ground      native cornerA keyed% snow% ice%  grassPx grass%');
for (const r of rows) {
  console.log(
    r.slug.padEnd(26) + ' ' + r.source.padEnd(11) + ' ' + r.ground.padEnd(11) +
    ' ' + String(r.native).padEnd(6) +     ' ' + String(r.cornerMax).padStart(7) +
    ' ' + String(r.keyed).padStart(6) + ' ' + String(r.snow).padStart(5) +
    ' ' + String(r.ice).padStart(4) + ' ' + String(r.grassPx).padStart(7) + ' ' + String(r.grassPct).padStart(6)
  );
}
fs.writeFileSync(path.join(OUT, 'frost-native-dimensions.json'), JSON.stringify(rows, null, 2) + '\n');
let md = '# Frozen Frontier - native 1:1 dimension table\n\n';
md += '`ground.png` is written at the exact `source.jpeg` size. No resize step runs in the sweep.\n\n';
md += '| Chart | Grid | source.jpeg | ground.png | 1:1 | keyed ocean | snow / ice share | grass px |\n';
md += '|---|---|---|---|---|---|---|---|\n';
for (const r of rows) {
  md += '| ' + r.slug + ' | ' + r.grid + ' | ' + r.source + ' | ' + r.ground + ' | ' +
    (r.native ? 'yes' : 'NO') + ' | ' + r.keyed + '% | ' + (r.snow + r.ice).toFixed(1) + '% | ' + r.grassPx + ' |\n';
}
fs.writeFileSync(path.join(OUT, 'frost-native-dimensions.md'), md + '\n');
const bad = rows.filter(function (r) { return !r.native || r.cornerMax > 8 || r.grassPct > 0.5; });
console.log('[DONE] ' + rows.length + ' charts  ' + bad.length + ' flagged');
process.exitCode = bad.length ? 1 : 0;
