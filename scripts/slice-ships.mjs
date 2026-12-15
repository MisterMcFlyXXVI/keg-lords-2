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
/* Figureheads bake at ~50% of the old 36x36 cell, quantized to 10 graded tones (cool shadow, warm sun)
   with a 1px warm ink outline and a forward rake so they sit on the stempost facing the bow. */
const FIG_BOX = 18, FIG_PAD = 3, FIG_INK = [36, 26, 20];
function lum(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
function quantizeFigure(src, box) {
  // 1) mirror horizontally: source art faces right, the hull master bow points left
  const out = new Uint8ClampedArray(box * box * 4);
  for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
    const so = (y * box + (box - 1 - x)) * 4, dofs = (y * box + x) * 4;
    out[dofs] = src[so]; out[dofs + 1] = src[so + 1]; out[dofs + 2] = src[so + 2]; out[dofs + 3] = src[so + 3];
  }
  // 2) clean JPEG halo: dark / magenta boundary pixels become warm ink, isolated specks drop
  const snap = new Uint8ClampedArray(out);
  const op = (x, y) => x >= 0 && y >= 0 && x < box && y < box && snap[(y * box + x) * 4 + 3] > 0;
  for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
    const o = (y * box + x) * 4; if (!snap[o + 3]) continue;
    const r = snap[o], g = snap[o + 1], b = snap[o + 2];
    const n4 = (op(x - 1, y) ? 1 : 0) + (op(x + 1, y) ? 1 : 0) + (op(x, y - 1) ? 1 : 0) + (op(x, y + 1) ? 1 : 0);
    const n8 = n4 + (op(x - 1, y - 1) ? 1 : 0) + (op(x + 1, y - 1) ? 1 : 0) + (op(x - 1, y + 1) ? 1 : 0) + (op(x + 1, y + 1) ? 1 : 0);
    if (n8 <= 1) { out[o + 3] = 0; continue; }
    const mag = r - g > 34 && b - g > 26 && Math.min(r, b) > 70;
    if ((n4 < 4 && (lum(r, g, b) < 38 || mag)) || lum(r, g, b) < 14) { out[o] = FIG_INK[0]; out[o + 1] = FIG_INK[1]; out[o + 2] = FIG_INK[2]; }
  }
  // 3) quantize to <=10 tones and grade them to the hull lighting: cool slate shade / warm sun light
  const pts = [];
  for (let i = 0; i < box * box; i++) { const o = i * 4; if (out[o + 3]) pts.push([out[o], out[o + 1], out[o + 2]]); }
  pts.sort((a, b) => lum(a[0], a[1], a[2]) - lum(b[0], b[1], b[2]));
  const K = Math.min(10, Math.max(4, Math.floor(pts.length / 10)));
  let cent = [];
  for (let i = 0; i < K; i++) { const p = pts[Math.floor((i + 0.5) * pts.length / K)]; cent.push([p[0], p[1], p[2]]); }
  for (let it = 0; it < 8; it++) {
    const acc = cent.map(() => [0, 0, 0, 0]);
    for (const p of pts) {
      let bi = 0, bd = 1e9;
      for (let j = 0; j < K; j++) { const c = cent[j], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = j; } }
      acc[bi][0] += p[0]; acc[bi][1] += p[1]; acc[bi][2] += p[2]; acc[bi][3]++;
    }
    for (let j = 0; j < K; j++) if (acc[j][3]) cent[j] = [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]];
  }
  cent.sort((a, b) => lum(a[0], a[1], a[2]) - lum(b[0], b[1], b[2]));
  const cool = [19, 36, 44], warm = [255, 215, 154], umber = [42, 28, 22];
  const graded = cent.map((c, i) => {
    const t = i / (K - 1); let r = c[0], g = c[1], b = c[2];
    if (t < 0.35) { const m = 0.16 + (0.35 - t) * 0.25; r += (cool[0] - r) * m; g += (cool[1] - g) * m; b += (cool[2] - b) * m; r += (umber[0] - r) * 0.12; g += (umber[1] - g) * 0.12; b += (umber[2] - b) * 0.12; }
    else if (t > 0.7) { const m = 0.12 + (t - 0.7) * 0.35; r += (warm[0] - r) * m; g += (warm[1] - g) * m; b += (warm[2] - b) * m; }
    return [r, g, b];
  });
  for (let i = 0; i < box * box; i++) {
    const o = i * 4; if (!out[o + 3]) continue;
    let bi = 0, bd = 1e9;
    for (let j = 0; j < K; j++) { const c = cent[j], d = (out[o] - c[0]) ** 2 + (out[o + 1] - c[1]) ** 2 + (out[o + 2] - c[2]) ** 2; if (d < bd) { bd = d; bi = j; } }
    const c = graded[bi]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2];
  }
  // 4) 1px warm ink outline around the silhouette
  const ring = [];
  for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) {
    if (snap[(y * box + x) * 4 + 3] || out[(y * box + x) * 4 + 3]) continue;
    let edge = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= box || ny >= box) continue;
      if (out[(ny * box + nx) * 4 + 3]) { edge = true; break; }
    }
    if (edge) ring.push(x, y);
  }
  for (let i = 0; i < ring.length; i += 2) { const o = (ring[i + 1] * box + ring[i]) * 4; out[o] = FIG_INK[0]; out[o + 1] = FIG_INK[1]; out[o + 2] = FIG_INK[2]; out[o + 3] = 255; }
  // 5) forward rake: top rows lean up to 2px toward the bow (pixel-exact, no rotation blur)
  const raked = new Uint8ClampedArray(box * box * 4);
  for (let y = 0; y < box; y++) {
    const shift = Math.round((box - 1 - y) / (box - 1) * 2);
    for (let x = 0; x < box; x++) {
      const nx = x - shift; if (nx < 0) continue;
      const so = (y * box + x) * 4, dofs = (y * box + nx) * 4;
      raked[dofs] = out[so]; raked[dofs + 1] = out[so + 1]; raked[dofs + 2] = out[so + 2]; raked[dofs + 3] = out[so + 3];
    }
  }
  // 6) trim to the tight alpha box so the renderer anchors the stempost cleanly
  let x0 = box, x1 = -1, y0 = box, y1 = -1;
  for (let y = 0; y < box; y++) for (let x = 0; x < box; x++) if (raked[(y * box + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const tw = x1 - x0 + 1, th = y1 - y0 + 1, trim = new Uint8ClampedArray(tw * th * 4);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const so = (y * box + x) * 4, dofs = ((y - y0) * tw + (x - x0)) * 4;
    trim[dofs] = raked[so]; trim[dofs + 1] = raked[so + 1]; trim[dofs + 2] = raked[so + 2]; trim[dofs + 3] = raked[so + 3];
  }
  return { buf: trim, w: tw, h: th, colors: K };
}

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
      const small = await resizeCrisp(crop.buf, crop.w, crop.h, FIG_BOX, FIG_BOX, 'contain', 136);
      const P = FIG_BOX + FIG_PAD * 2 + 2;
      const padded = blank(P, P);
      blit(padded, P, P, small.buf, small.w, small.h, Math.floor((P - small.w) / 2), Math.floor((P - small.h) / 2));
      const sp = quantizeFigure(padded, P);
      const bad = await savePNG(sp.buf, sp.w, sp.h, rel('assets/ships/figurehead-' + SET_KEYS[set] + '.png'));
      if (bad) throw new Error('magenta fringe in figurehead ' + set);
      console.log('  figurehead-' + SET_KEYS[set] + '.png', sp.w + 'x' + sp.h, sp.colors + ' tones');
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
