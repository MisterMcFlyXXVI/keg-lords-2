/* Keg Lords — slice the 3-layer modular 3/4 ship sheets.
   Sources (on #ff00ff):
     assets/hulls-base.JPG               -> assets/ships/hull-<hull>.png        (192x144 master cell, shared waterline pivot)
     assets/equipment-set-1.JPG          -> assets/ships/{wheel,capstan,cannon}-<set>.png  (28x28 cells)
     assets/sails-figureheads-set-1.JPG  -> assets/ships/sail-<set>-billow-0..2.png (52x60), sail-<set>-furled.png (52x24), figurehead-<set>.png (36x36)
   Flood-fills the magenta background (including enclosed rigging / wheel gaps) to alpha=0 and strips parchment name plates. */
import { loadRGB, components, isLabelComp, extractComp, resizeCrisp, blank, blit, savePNG, rel } from './lib-raster.mjs';

export const HULL_KEYS = ['sloop', 'brigantine', 'galleon', 'skeleton-sloop', 'skeleton-galleon', 'ghost'];
export const SET_KEYS = ['sailor', 'sovereign', 'kraken', 'ashen-dragon', 'vault-13-pioneer', 'angels-share'];

const HULL_W = 192, HULL_H = 144, HULL_SCALE = 0.21, HULL_BOTTOM = 138;
const EQ = 28, EQ_BOX = 24;
const SAIL_W = 52, SAIL_H = 60, SAIL_BOX_W = 48, SAIL_BOX_H = 56;
const FURL_W = 52, FURL_H = 24, FURL_BOX_W = 50, FURL_BOX_H = 22;
const FIG = 36, FIG_BOX = 32;

function artComps(img, minArea = 2500) {
  return components(img.d, img.w, img.h, minArea).filter(c => !isLabelComp(c));
}

async function sliceHulls() {
  const img = await loadRGB(rel('assets/hulls-base.JPG'));
  const comps = artComps(img, 50000).sort((a, b) => (a.y0 < 760 ? 0 : 1) - (b.y0 < 760 ? 0 : 1) || a.x0 - b.x0);
  if (comps.length !== 6) throw new Error('hull comps ' + comps.length);
  for (let i = 0; i < 6; i++) {
    const c = comps[i];
    const crop = extractComp(img, c, 3, true);
    const tw = Math.round(c.w * HULL_SCALE), th = Math.round(c.h * HULL_SCALE);
    const small = await resizeCrisp(crop.buf, crop.w, crop.h, tw, th, 'fill', 96);
    const cell = blank(HULL_W, HULL_H);
    const x = Math.round((HULL_W - tw) / 2), y = HULL_BOTTOM - th;
    blit(cell, HULL_W, HULL_H, small.buf, small.w, small.h, x, y);
    const bad = await savePNG(cell, HULL_W, HULL_H, rel('assets/ships/hull-' + HULL_KEYS[i] + '.png'));
    if (bad) throw new Error('magenta fringe in hull ' + HULL_KEYS[i]);
    console.log('hull-' + HULL_KEYS[i] + '.png', tw + 'x' + th, 'placed', x + ',' + y);
  }
}

async function sliceEquipment() {
  const img = await loadRGB(rel('assets/equipment-set-1.JPG'));
  const comps = artComps(img, 5000).sort((a, b) => (a.y0 < 760 ? 0 : 1) - (b.y0 < 760 ? 0 : 1) || a.x0 - b.x0);
  if (comps.length !== 18) throw new Error('equipment comps ' + comps.length);
  const parts = ['wheel', 'capstan', 'cannon'];
  for (let s = 0; s < 6; s++) {
    const row = comps.slice(s * 3, s * 3 + 3).sort((a, b) => a.x0 - b.x0);
    for (let k = 0; k < 3; k++) {
      const crop = extractComp(img, row[k], 2);
      const small = await resizeCrisp(crop.buf, crop.w, crop.h, EQ_BOX, EQ_BOX, 'contain', 104);
      const cell = blank(EQ, EQ);
      blit(cell, EQ, EQ, small.buf, small.w, small.h, 2, 2);
      const bad = await savePNG(cell, EQ, EQ, rel('assets/ships/' + parts[k] + '-' + SET_KEYS[s] + '.png'));
      if (bad) throw new Error('magenta fringe in ' + parts[k] + '-' + SET_KEYS[s]);
    }
    console.log('equipment set', SET_KEYS[s], 'wheel/capstan/cannon');
  }
}

async function sliceSails() {
  const img = await loadRGB(rel('assets/sails-figureheads-set-1.JPG'));
  const comps = artComps(img, 5000);
  if (comps.length !== 30) throw new Error('sail comps ' + comps.length);
  const billows = comps.filter(c => c.h > 330 && c.w < 320);
  const furled = comps.filter(c => c.w > 400 && c.h < 230);
  const figs = comps.filter(c => c.h > 230 && c.h < 300 && c.w < 320 && c.w > 150 && !(c.h > 330));
  // figureheads can be wider than 320 (e.g. 265) but never wider than 400
  if (billows.length !== 18 || furled.length !== 6 || figs.length !== 6) {
    throw new Error('sail split billow=' + billows.length + ' furled=' + furled.length + ' figs=' + figs.length);
  }
  const colOf = c => (c.x0 < 900 ? 0 : c.x0 < 1800 ? 1 : 2);
  const rowOf = c => (c.y0 < 760 ? 0 : 1);
  for (let set = 0; set < 6; set++) {
    const r = Math.floor(set / 3), col = set % 3;
    const bs = billows.filter(c => rowOf(c) === r && colOf(c) === col).sort((a, b) => a.x0 - b.x0);
    if (bs.length !== 3) throw new Error('billow frames for set ' + set + ': ' + bs.length);
    for (let f = 0; f < 3; f++) {
      const crop = extractComp(img, bs[f], 2);
      const small = await resizeCrisp(crop.buf, crop.w, crop.h, SAIL_BOX_W, SAIL_BOX_H, 'contain', 104);
      const cell = blank(SAIL_W, SAIL_H);
      blit(cell, SAIL_W, SAIL_H, small.buf, small.w, small.h, 2, 2);
      const bad = await savePNG(cell, SAIL_W, SAIL_H, rel('assets/ships/sail-' + SET_KEYS[set] + '-billow-' + f + '.png'));
      if (bad) throw new Error('magenta fringe in billow ' + set + '.' + f);
    }
    const fu = furled.find(c => rowOf(c) === r && colOf(c) === col);
    {
      const crop = extractComp(img, fu, 2);
      const small = await resizeCrisp(crop.buf, crop.w, crop.h, FURL_BOX_W, FURL_BOX_H, 'contain', 104);
      const cell = blank(FURL_W, FURL_H);
      blit(cell, FURL_W, FURL_H, small.buf, small.w, small.h, 1, 1);
      const bad = await savePNG(cell, FURL_W, FURL_H, rel('assets/ships/sail-' + SET_KEYS[set] + '-furled.png'));
      if (bad) throw new Error('magenta fringe in furled ' + set);
    }
    const fg = figs.find(c => rowOf(c) === r && colOf(c) === col);
    {
      const crop = extractComp(img, fg, 2);
      const small = await resizeCrisp(crop.buf, crop.w, crop.h, FIG_BOX, FIG_BOX, 'contain', 104);
      const cell = blank(FIG, FIG);
      blit(cell, FIG, FIG, small.buf, small.w, small.h, 2, 2);
      const bad = await savePNG(cell, FIG, FIG, rel('assets/ships/figurehead-' + SET_KEYS[set] + '.png'));
      if (bad) throw new Error('magenta fringe in figurehead ' + set);
    }
    console.log('sails+figurehead set', SET_KEYS[set]);
  }
}

async function main() {
  await sliceHulls();
  await sliceEquipment();
  await sliceSails();
}
main().catch(e => { console.error(e); process.exit(1); });
