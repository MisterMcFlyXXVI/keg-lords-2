/* Keg Lords — slice the monster, sea-threat and horizon-cloud sheets.
   Sources (2688x1512 on #ff00ff, JPEG):
     assets/monsters/sea-threats.JPEG     -> assets/monsters/shark-{fin,breach,dive}.png  (144x80 cell)
                                          -> assets/monsters/kraken-head.png + kraken-tentacle-0..3.png (124x90 cell)
                                          -> assets/monsters/cloud-{fort,fleet,ember}.png
     assets/monsters/meg-<variant>.JPEG   -> assets/monsters/meg-<variant>-{fin,breach,dive}.png (112x112 cell)
   Every pose in an animation shares one master cell, scale and bottom waterline pivot so the
   frames never jitter. Parchment FIN/BREACH/DIVE plates are dropped. Magenta keys to alpha 0
   with despill; transparent pixels keep RGB 0,0,0.

     node scripts/slice-monsters.mjs
*/
import fs from 'node:fs';
import sharp from 'sharp';
import { loadRGB, components, extractComp, resizeCrisp, blank, blit, savePNG, countMagenta, rel } from './lib-raster.mjs';

const MEG_VARIANTS = ['shadowmaw', 'crested', 'ancient-terror', 'ashen-maw', 'hungering', 'shrouded-ghost'];
const POSES = ['fin', 'breach', 'dive'];
const MEG_SCALE = 0.092, MEG_W = 112, MEG_H = 112, MEG_PAD = 2;
const SHARK_SCALE = 0.16, SHARK_W = 144, SHARK_H = 80, SHARK_PAD = 2;
const KRAKEN_SCALE = 0.19, KRAKEN_W = 124, KRAKEN_H = 90, KRAKEN_PAD = 2;
const CLOUD_SCALE = 0.13, CLOUD_PAD = 2;

function isPlate(c) {
  /* warm parchment name plates live below the art */
  return c.y0 > 1000 && c.rm > 150 && c.rm - c.gm > 15 && c.gm - c.bm > 8;
}

function artComps(img, minArea = 3000) {
  return components(img.d, img.w, img.h, minArea).filter(c => !isPlate(c));
}

/* Place a set of sheet components into one fixed master cell with a shared scale and bottom pivot. */
async function composeCell(img, comps, cellW, cellH, scale, bottomPad) {
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (const c of comps) {
    X0 = Math.min(X0, c.x0 - 3); Y0 = Math.min(Y0, c.y0 - 3);
    X1 = Math.max(X1, c.x1 + 3); Y1 = Math.max(Y1, c.y1 + 3);
  }
  const uw = X1 - X0 + 1, uh = Y1 - Y0 + 1;
  const dw = Math.max(1, Math.round(uw * scale)), dh = Math.max(1, Math.round(uh * scale));
  const originX = Math.round((cellW - dw) / 2), originY = cellH - bottomPad - dh;
  const cell = blank(cellW, cellH);
  for (const c of comps) {
    const crop = extractComp(img, c, 3);
    const tw = Math.max(1, Math.round(crop.w * scale)), th = Math.max(1, Math.round(crop.h * scale));
    const small = await resizeCrisp(crop.buf, crop.w, crop.h, tw, th, 'fill', 104);
    blit(cell, cellW, cellH, small.buf, small.w, small.h,
      originX + Math.round((c.x0 - 3 - X0) * scale),
      originY + Math.round((c.y0 - 3 - Y0) * scale));
  }
  return cell;
}

async function sliceMegs() {
  for (const variant of MEG_VARIANTS) {
    const img = await loadRGB(rel('assets/monsters/meg-' + variant + '.JPEG'));
    const comps = artComps(img, 3000);
    const cols = [[], [], []];
    for (const c of comps) {
      const mid = (c.x0 + c.x1) / 2;
      cols[Math.max(0, Math.min(2, Math.floor(mid / (img.w / 3))))].push(c);
    }
    for (let i = 0; i < 3; i++) {
      if (!cols[i].length) throw new Error('meg-' + variant + ' missing ' + POSES[i]);
      const cell = await composeCell(img, cols[i], MEG_W, MEG_H, MEG_SCALE, MEG_PAD);
      const bad = countMagenta(cell, MEG_W, MEG_H);
      if (bad) throw new Error('magenta fringe in meg-' + variant + '-' + POSES[i] + ': ' + bad);
      await savePNG(cell, MEG_W, MEG_H, rel('assets/monsters/meg-' + variant + '-' + POSES[i] + '.png'));
    }
    console.log('meg-' + variant + ' -> fin/breach/dive (' + MEG_W + 'x' + MEG_H + ')');
  }
}

async function sliceSeaThreats() {
  const img = await loadRGB(rel('assets/monsters/sea-threats.JPEG'));
  const comps = artComps(img, 3000);
  const row1 = comps.filter(c => (c.y0 + c.y1) / 2 < 520).sort((a, b) => a.x0 - b.x0);
  const row2 = comps.filter(c => { const y = (c.y0 + c.y1) / 2; return y >= 520 && y < 1020; }).sort((a, b) => a.x0 - b.x0);
  const row3 = comps.filter(c => (c.y0 + c.y1) / 2 >= 1020).sort((a, b) => a.x0 - b.x0);
  if (row1.length !== 3) throw new Error('sea-threats shark poses: ' + row1.length);
  if (row2.length !== 5) throw new Error('sea-threats kraken pieces: ' + row2.length);
  if (row3.length !== 3) throw new Error('sea-threats clouds: ' + row3.length);

  for (let i = 0; i < 3; i++) {
    const cell = await composeCell(img, [row1[i]], SHARK_W, SHARK_H, SHARK_SCALE, SHARK_PAD);
    if (countMagenta(cell, SHARK_W, SHARK_H)) throw new Error('magenta fringe in shark-' + POSES[i]);
    await savePNG(cell, SHARK_W, SHARK_H, rel('assets/monsters/shark-' + POSES[i] + '.png'));
  }
  console.log('shark -> fin/breach/dive (' + SHARK_W + 'x' + SHARK_H + ')');

  const names = ['kraken-head', 'kraken-tentacle-0', 'kraken-tentacle-1', 'kraken-tentacle-2', 'kraken-tentacle-3'];
  for (let i = 0; i < 5; i++) {
    const cell = await composeCell(img, [row2[i]], KRAKEN_W, KRAKEN_H, KRAKEN_SCALE, KRAKEN_PAD);
    if (countMagenta(cell, KRAKEN_W, KRAKEN_H)) throw new Error('magenta fringe in ' + names[i]);
    await savePNG(cell, KRAKEN_W, KRAKEN_H, rel('assets/monsters/' + names[i] + '.png'));
  }
  console.log('kraken -> head + tentacles 0..3 (' + KRAKEN_W + 'x' + KRAKEN_H + ')');

  const cloudNames = ['cloud-fort', 'cloud-fleet', 'cloud-ember'];
  const cloudCells = {};
  for (let i = 0; i < 3; i++) {
    const c = row3[i];
    const crop = extractComp(img, c, 2);
    const tw = Math.max(1, Math.round(crop.w * CLOUD_SCALE)), th = Math.max(1, Math.round(crop.h * CLOUD_SCALE));
    const small = await resizeCrisp(crop.buf, crop.w, crop.h, tw, th, 'fill', 104);
    const W = tw + CLOUD_PAD * 2, H = th + CLOUD_PAD * 2;
    const cell = blank(W, H);
    blit(cell, W, H, small.buf, small.w, small.h, CLOUD_PAD, CLOUD_PAD);
    if (countMagenta(cell, W, H)) throw new Error('magenta fringe in ' + cloudNames[i]);
    await savePNG(cell, W, H, rel('assets/monsters/' + cloudNames[i] + '.png'));
    cloudCells[cloudNames[i]] = { w: W, h: H };
    console.log(cloudNames[i] + '.png -> ' + W + 'x' + H);
  }
}

/* Verify every generated PNG has zero RGB under alpha 0 and no magenta pixels. */
async function verifyOutputs() {
  const dir = rel('assets/monsters');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();
  for (const f of files) {
    const { data, info } = await sharp(dir + '/' + f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let dirty = 0, mag = 0;
    for (let i = 0; i < info.width * info.height; i++) {
      const o = i * 4, r = data[o], g = data[o + 1], b = data[o + 2], a = data[o + 3];
      if (a === 0 && (r || g || b)) dirty++;
      if (a > 0 && r > 205 && b > 205 && g < 95 && Math.abs(r - b) < 40) mag++;
    }
    if (dirty || mag) throw new Error(f + ': dirty transparent RGB=' + dirty + ', magenta=' + mag);
  }
  console.log('[OK] ' + files.length + ' monster PNGs: zero dirty transparent RGB, zero magenta pixels');
}

sliceMegs()
  .then(sliceSeaThreats)
  .then(verifyOutputs)
  .catch(e => { console.error(e); process.exit(1); });
